'use strict';
// Ranglijsttaak (M2-09; ontwerp 01 §11 "Ranglijst", advies 01-spel/08 §3.4, 03-ui/08 H, 02-database §3.5). Elke 5 minuten.
//
// Vier lijsten van spelers, alle vier uit wat de server zelf telde, plus dezelfde vier met alleen gratis spelers:
//   seizoen   XP dit seizoen = tegoed.xp − xp aan het begin van het seizoen (rang_seizoen)
//   altijd    tegoed.xp
//   week      buit uit klussen sinds maandag 05:00 (rang_week, bijgehouden uit het grootboek)
//   vermogen  tegoed.vermogen (deze taak rekent het uit: contant, kluis, bank, spaarrekening, deposito's, beleggingen,
//             zaken, panden en auto's, met de waardering van lib/belasting.js)
// De vijfde lijst, Families, is de stand van server/taken/familie-periode.js (tabel familie).
//
// Alleen echte spelers: geen computerrivalen (die staan apart, routes/ranglijst.js), geen verbannen, verdachte of
// verborgen accounts (tegoed.zichtbaar, accounts.status, verdacht, ranglijst_uit). Bij gelijke stand staat het oudere
// account hoger.
//
// De momentopname staat in `ranglijst` (soort, plek): bladeren gaat op plek (WHERE soort = ? AND plek > ? LIMIT 50),
// nooit met OFFSET. Elke lijst wordt in één transactie vervangen; wie leest, ziet de oude of de nieuwe, nooit een half.
// Alles wordt eerst gewoon gelezen (zonder slot) en daarna geschreven, zodat deze taak nooit op het tegoed van een speler
// wacht of een speler laat wachten.

const TIJD = require('../../gedeeld/tijd');
const belasting = require('../lib/belasting');
const { rijen, getal } = require('../lib/boek');
const { tx } = require('../db/tx');

const DAG = 864e5, WEEK = 7 * DAG;
const LIJSTEN = ['seizoen', 'altijd', 'week', 'vermogen', 'aanzien'];   // aanzien: uitgegeven aan statusbezit dit seizoen (A2-9)
const SCHRIJF_STUK = 1000;
const VERMOGEN_STUK = 400;        // spelers per run; bij 10.000 spelers is iedereen binnen ±2 uur opnieuw gewaardeerd
const WEEK_ACHTER_MS = 2 * 60 * 1000;   // boekingen pas tellen als ze 2 minuten oud zijn (lopende transacties)

function pool(db) { return db.pool || db; }

// ---------------------------------------------------------------- seizoen

// Seizoen: 8 weken, vaste data vooraf bekend (FEITEN §1). Zolang gedeeld/tijd.js geen seizoen heeft, telt dit anker:
// maandag 5 januari 2026 05:00 Amsterdam is het begin van seizoen 0.
const SEIZOEN_WEKEN = 8;
const ANKER = { j: 2026, m: 1, d: 5 };
function seizoen(ms) {
  if (typeof TIJD.seizoen === 'function') return TIJD.seizoen(ms);
  const anker = TIJD.opWandklok(ANKER.j, ANKER.m, ANKER.d, TIJD.WISSEL_UUR);
  const weken = Math.round((TIJD.weekBegin(ms) - anker) / WEEK);
  const nr = Math.floor(weken / SEIZOEN_WEKEN);
  const begin = n => TIJD.opWandklok(ANKER.j, ANKER.m, ANKER.d + n * SEIZOEN_WEKEN * 7, TIJD.WISSEL_UUR);
  return { nr, start: begin(nr), eind: begin(nr + 1) };
}
const weekDatum = ms => TIJD.dag(TIJD.weekBegin(ms));

// ---------------------------------------------------------------- bijhouden

// XP aan het begin van het seizoen vastleggen voor wie nog geen rij heeft
async function seizoenStart(db, nu) {
  const s = seizoen(nu);
  let n = 0;
  for (;;) {
    const nieuw = await rijen(db, `SELECT t.account_id, t.xp FROM tegoed t LEFT JOIN rang_seizoen r ON r.seizoen = ? AND r.account_id = t.account_id
      WHERE r.account_id IS NULL ORDER BY t.account_id LIMIT 2000`, [s.nr]);
    if (!nieuw.length) break;
    const ids = nieuw.map(x => Number(x.account_id));
    const som = await rijen(db, `SELECT account_id, SUM(bedrag) AS s FROM grootboek WHERE account_id IN (?) AND munt = 'xp' AND t >= ?
      GROUP BY account_id`, [ids, new Date(s.start)]);
    const sinds = new Map(som.map(x => [Number(x.account_id), getal(x.s)]));
    const waarden = nieuw.map(x => [Number(x.account_id), s.nr, Math.max(0, getal(x.xp) - (sinds.get(Number(x.account_id)) || 0))]);
    await rijen(db, 'INSERT IGNORE INTO rang_seizoen (account_id, seizoen, xp_start) VALUES ?', [waarden]);
    n += waarden.length;
    if (nieuw.length < 2000) break;
  }
  await rijen(db, 'DELETE FROM rang_seizoen WHERE seizoen < ? LIMIT 20000', [Math.max(0, s.nr - 1)]);
  return n;
}

async function kvLees(db, k) {
  const r = await rijen(db, 'SELECT v FROM server_kv WHERE k = ?', [k]);
  if (!r.length) return null;
  return typeof r[0].v === 'string' ? JSON.parse(r[0].v) : r[0].v;
}
async function kvZet(c, k, v, nu) {
  await rijen(c, `INSERT INTO server_kv (k, v, bijgewerkt_op) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE v = VALUES(v), bijgewerkt_op = VALUES(bijgewerkt_op)`,
    [k, JSON.stringify(v), new Date(nu)]);
}

// buit uit klussen per week: van de vorige stand (server_kv) tot 2 minuten geleden, per week apart
async function weekBuit(db, nu) {
  const tot = nu - WEEK_ACHTER_MS;
  const v = await kvLees(db, 'ranglijst:week');
  let van = v && Number.isFinite(v.t) ? v.t : TIJD.weekBegin(tot);
  if (van < TIJD.weekBegin(tot) - WEEK) van = TIJD.weekBegin(tot) - WEEK;
  let n = 0;
  while (van < tot) {
    const grens = Math.min(tot, nextWeek(van));
    const week = weekDatum(van);
    const r = await rijen(db, `SELECT account_id, SUM(bedrag) AS s FROM grootboek WHERE soort = 'klus' AND t >= ? AND t < ? AND munt = 'zwart'
      AND bedrag > 0 GROUP BY account_id`, [new Date(van), new Date(grens)]);
    await tx(pool(db), async c => {
      for (let i = 0; i < r.length; i += SCHRIJF_STUK) {
        const w = r.slice(i, i + SCHRIJF_STUK).map(x => [Number(x.account_id), week, getal(x.s)]);
        await rijen(c, 'INSERT INTO rang_week (account_id, week, buit) VALUES ? ON DUPLICATE KEY UPDATE buit = buit + VALUES(buit)', [w]);
      }
      await kvZet(c, 'ranglijst:week', { t: grens }, nu);
    });
    n += r.length;
    van = grens;
  }
  await rijen(db, 'DELETE FROM rang_week WHERE week < ? LIMIT 20000', [TIJD.dag(TIJD.weekBegin(nu) - 8 * WEEK)]);
  return n;
}
// begin van de volgende week na ms (klokwissel meegerekend)
function nextWeek(ms) { return TIJD.weekBegin(TIJD.weekBegin(ms) + WEEK + 12 * 3600e3); }

// vermogen opnieuw waarderen voor een deel van de spelers (rondgaand)
async function vermogen(db, nu, stuk = VERMOGEN_STUK) {
  const v = await kvLees(db, 'ranglijst:vermogen');
  const na = v && Number.isFinite(v.id) ? v.id : 0;
  const r = await rijen(db, `SELECT t.account_id, t.zwart, t.kluis, t.bank, COALESCE(b.spaar, 0) AS spaar FROM tegoed t
    LEFT JOIN bank_rekening b ON b.account_id = t.account_id WHERE t.account_id > ? ORDER BY t.account_id LIMIT ?`, [na, stuk]);
  for (const x of r) {
    const id = Number(x.account_id);
    const w = await belasting.vermogen(db, id, nu, getal(x.bank));
    const totaal = Math.min(1e15, w.totaal + getal(x.zwart) + getal(x.kluis) + getal(x.spaar));
    await rijen(db, 'UPDATE tegoed SET vermogen = ? WHERE account_id = ?', [totaal, id]);
  }
  await kvZet(db, 'ranglijst:vermogen', { id: r.length < stuk ? 0 : Number(r[r.length - 1].account_id) }, nu);
  return r.length;
}

// ---------------------------------------------------------------- momentopname

async function momentopname(db, nu) {
  const s = seizoen(nu);
  const week = weekDatum(nu);
  const r = await rijen(db, `SELECT t.account_id, t.xp, t.vermogen, t.rang, a.tier, rs.xp_start, rw.buit
    FROM tegoed t JOIN accounts a ON a.id = t.account_id
    LEFT JOIN rang_seizoen rs ON rs.seizoen = ? AND rs.account_id = t.account_id
    LEFT JOIN rang_week rw ON rw.week = ? AND rw.account_id = t.account_id
    WHERE t.zichtbaar = 1 AND a.status = 'actief' AND a.verdacht = 0 AND a.ranglijst_uit = 0`, [s.nr, week]);
  // aanzien: wat je dit seizoen aan statusbezit uitgaf (soort 'status' in het grootboek, gedeeld/data/status.js)
  const az = new Map((await rijen(db, `SELECT account_id, -SUM(bedrag) AS s FROM grootboek WHERE soort = 'status' AND t >= ? GROUP BY account_id`,
    [new Date(s.start)])).map(x => [Number(x.account_id), getal(x.s)]));
  const spelers = r.map(x => {
    const xp = getal(x.xp);
    return { id: Number(x.account_id), rang: Number(x.rang), tier: Number(x.tier),
      altijd: xp, seizoen: Math.max(0, xp - (x.xp_start == null ? xp : getal(x.xp_start))), week: x.buit == null ? 0 : getal(x.buit),
      vermogen: getal(x.vermogen), aanzien: az.get(Number(x.account_id)) || 0 };
  });
  const tellingen = {};
  for (const lijst of LIJSTEN) {
    const alle = spelers.slice().sort((a, b) => (b[lijst] - a[lijst]) || (a.id - b.id));
    for (const [soort, rij] of [[lijst, alle], [lijst + '_g', alle.filter(x => x.tier === 0)]]) {
      await tx(pool(db), async c => {
        await rijen(c, 'DELETE FROM ranglijst WHERE soort = ?', [soort]);
        for (let i = 0; i < rij.length; i += SCHRIJF_STUK) {
          const w = rij.slice(i, i + SCHRIJF_STUK).map((x, k) => [soort, i + k + 1, x.id, x[lijst], x.rang, x.tier, new Date(nu)]);
          await rijen(c, 'INSERT INTO ranglijst (soort, plek, account_id, waarde, rang, tier, t) VALUES ?', [w]);
        }
      });
      tellingen[soort] = rij.length;
    }
  }
  await kvZet(db, 'ranglijst:t', { t: nu, seizoen: s.nr, week }, nu);
  return tellingen;
}

async function doe(ctx, nu, opt = {}) {
  const db = ctx.db;
  const seizoenNieuw = await seizoenStart(db, nu);
  const week = await weekBuit(db, nu);
  const verm = opt.vermogen === false ? 0 : await vermogen(db, nu, opt.vermogenStuk);
  const lijsten = await momentopname(db, nu);
  return { seizoen: seizoen(nu).nr, seizoenNieuw, week, vermogen: verm, lijsten };
}

module.exports = { naam: 'ranglijst', elkeMs: 5 * 60 * 1000, doe, seizoen, weekDatum, seizoenStart, weekBuit, vermogen, momentopname, LIJSTEN };
