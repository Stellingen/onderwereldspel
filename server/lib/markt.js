'use strict';
// De markt op de server (M2-01, ontwerp 01 §9.4 tot §9.6, 02 §6.4, advies 01-spel/05, FEITEN §1 en §4, D36, D90).
//
// Eén markt voor iedereen. De taak server/taken/markt-tik.js roept tik() elke MARKT_TIK_S seconden aan; tik() neemt
// GET_LOCK('ow_markt'), rekent per product één stap per gemiste tik (hooguit 7 dagen inhalen) en schrijft in één
// transactie de geheime toestand (markt_staat), de koersen (markt_koers: 1m 48 uur, 15m 30 dagen, 1d altijd) en het
// nieuws (markt_nieuws). Daarna keert hij dividend uit (per speler een eigen opdracht).
//
// Toeval: crypto.randomBytes, geen zaad; de toekomst bestaat nergens. Alleen een test mag via opt.toeval een eigen bron
// meegeven ({g(): gauss, u(): uniform [0,1)}).
// Wat nooit naar de browser gaat: params van markt_fonds (lot en begin van een memecoin), markt_staat (f, d, v, regime,
// geruchten die nog lopen), koersen of nieuws met een tijd na nu. overzicht() en koersen() geven alleen verleden en heden.
//
// Handelen (handel()) loopt binnen lib/opdracht.js: tegoed vergrendeld, dan de rij van het product in markt_staat met een
// gedeeld slot (zo ziet een order altijd de laatste tik, ook na een splitsing), dan markt_positie FOR UPDATE.
// Kosten zitten in het verschil tussen koop en verkoop: koop tegen P × (1 + k), verkoop tegen P × (1 − k).
// Bedragen in hele centen; stukken als BigInt in 1e-8 (DECIMAL(28,8)); koersen als BigInt in 1e-4 euro (DECIMAL(20,4)).

const crypto = require('crypto');
const F = require('../../gedeeld/data/fondsen');
const E = require('../../gedeeld/regels/eenheden');
const LID = require('../../gedeeld/regels/lid');
const TIJD = require('../../gedeeld/tijd');
const R = require('../../gedeeld/bronnen');
const { tx } = require('../db/tx');
const { SpelFout, rijen } = require('./boek');
const opdracht = require('./opdracht');
const bron = require('./bron');

const M = F.M;
const LN2 = Math.log(2);
const DAG = 864e5, UUR = 36e5, KWARTIER = 9e5;
const KV = 'markt';

function tikMs() { return require('../taken/markt-tik').MARKT_TIK_S * 1000; }

const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());
function leesJson(x) {
  if (x == null) return null;
  if (typeof x === 'object' && !Buffer.isBuffer(x)) return x;
  try { return JSON.parse(String(x)); } catch (e) { return null; }
}

// ---------------------------------------------------------------- toeval

// Echt toeval uit crypto.randomBytes, in blokken van 4 KB. u() in [0, 1) met 53 bits, g() standaardnormaal (Box-Muller).
function maakToeval() {
  let buf = Buffer.alloc(0), i = 0, reserve = null;
  function bytes(n) {
    if (i + n > buf.length) { buf = crypto.randomBytes(4096); i = 0; }
    const b = buf.subarray(i, i + n); i += n; return b;
  }
  function u() {
    const b = bytes(7);
    const hoog = ((b[0] << 13) | (b[1] << 5) | (b[2] >> 3)) >>> 0;      // 21 bits
    const laag = ((b[3] << 24) | (b[4] << 16) | (b[5] << 8) | b[6]) >>> 0; // 32 bits
    return (hoog * 4294967296 + laag) / 9007199254740992;
  }
  function g() {
    if (reserve !== null) { const r = reserve; reserve = null; return r; }
    let a; do { a = u(); } while (a <= 0);
    const b = u();
    const r = Math.sqrt(-2 * Math.log(a));
    reserve = r * Math.sin(2 * Math.PI * b);
    return r * Math.cos(2 * Math.PI * b);
  }
  return { u, g };
}
const TOEVAL = maakToeval();

// ---------------------------------------------------------------- het model (zuiver, zonder database)

function nieuweStaat(f) {
  const s = { f: 0, d: 0, v: 1, sp: 0, g: [] };
  if (f.model && f.model.regimes) s.r = 'rustig';
  return s;
}

// Prijs uit de staat: P0 · e^(f + d), op 4 decimalen, nooit onder 0,0001.
function prijsVan(f, s) {
  const p = f.model.P0 * Math.exp(s.f + s.d);
  return Math.max(0.0001, Math.round(p * 1e4) / 1e4);
}

// Sprong: j = gauss × js − js²/2 (gemiddeld geen effect op de verwachte prijs)
const sprong = (Z, js) => Z.g() * js - js * js / 2;

/*
 * Eén stap van een gewoon product (alles behalve memecoins). Wijzigt s; geeft de gebeurtenissen van deze stap:
 *   { soort: 'sprong', j, blijvend } · { soort: 'gerucht', j } · { soort: 'uitslag', j, waar } · { soort: 'regime', r }
 * em = marktfactor van deze stap (voor alle producten gelijk), ts = tijd van de stap (ms), geruchten alleen als f.handel.
 */
function stap(f, s, dt, Z, em, ts) {
  const x = f.model;
  const uit = [];
  let jf = 0, jd = 0;
  if (x.lam > 0 && Z.u() < x.lam * dt) {
    const j = sprong(Z, x.js);
    if (Z.u() < M.BLIJVEND) jf = j; else jd = j;
    s.v += 1;
    uit.push({ soort: 'sprong', j, blijvend: jf !== 0 });
  }
  if (f.handel && ts != null) {
    // geruchten die nu uitkomen
    if (s.g && s.g.length) {
      const blijft = [];
      for (const g of s.g) {
        if (g.t > ts) { blijft.push(g); continue; }
        if (g.w) { jf += g.j; s.v += 1; }
        uit.push({ soort: 'uitslag', j: g.j, waar: !!g.w });
      }
      s.g = blijft;
    }
    if (Z.u() < M.GERUCHT_LAM * dt) {
      const j = sprong(Z, x.js);
      const [lo, hi] = M.GERUCHT_DAGEN;
      const g = { t: Math.round(ts + (lo + (hi - lo) * Z.u()) * DAG), j, w: Z.u() < M.GERUCHT_WAAR };
      (s.g = s.g || []).push(g);
      jd += j * M.GERUCHT_DEEL;
      uit.push({ soort: 'gerucht', j });
    }
  }
  s.v = 1 + (s.v - 1) * Math.exp(-dt * LN2 / M.ONRUST_HL);
  let mu, sf;
  if (x.regimes) {
    const naar = x.wissel[s.r] || {};
    for (const r of Object.keys(naar)) {
      if (Z.u() < naar[r] * dt) { s.r = r; uit.push({ soort: 'regime', r }); break; }
    }
    [mu, sf] = x.regimes[s.r];
  } else { mu = x.mu; sf = x.sf; }
  const wortel = Math.sqrt(dt);
  // De correctie gebruikt sf·v (01 schrijft sf²): zo groeit de verwachte waarde ook in onrustige tijden met mu.
  // In rust (v = 1) is het precies de formule van 01 §9.4.
  const sv = sf * s.v;
  s.f += (mu - (sv * sv + Math.pow(x.b * M.SM, 2)) / 2) * dt + sv * wortel * Z.g() + x.b * em + jf;
  s.d = s.d * Math.exp(-dt * LN2 / x.hl) + x.sd * s.v * wortel * Z.g() + jd;
  if (s.d > M.D_MAX) s.d = M.D_MAX;
  if (s.d < -M.D_MAX) s.d = -M.D_MAX;
  return uit;
}

// Eén stap van een memecoin. lot = { lot: 'oplichting'|'echt', t0 } uit params (geheim). Geeft gebeurtenissen.
function stapMeme(lot, s, dt, Z, ts) {
  if (s.dicht) return [];
  const uren = dt * 24;
  const g = Z.g();
  if (lot.lot === 'oplichting') {
    const O = F.MEME.oplichting;
    s.f += (O.g - O.s * O.s / 2) * uren + O.s * Math.sqrt(uren) * g;
    const h = Math.max(0.01, O.h0 + O.h1 * s.f);
    if (Z.u() < h * uren) {
      const k = O.crash[0] + (O.crash[1] - O.crash[0]) * Z.u();
      s.f += Math.log(k);
      s.dicht = true;
      return [{ soort: 'crash', j: Math.log(k) }];
    }
    return [];
  }
  const X = F.MEME.echt;
  if (ts - lot.t0 < X.uren * UUR) s.f += (X.g - X.s * X.s / 2) * uren + X.s * Math.sqrt(uren) * g;
  else s.f += (X.mu - X.sf * X.sf / 2) * dt + X.sf * Math.sqrt(dt) * g;
  return [];
}

// Een memecoin als product (zelfde vorm als een rij uit gedeeld/data/fondsen.js)
function memeFonds(rij) {
  return { id: rij.id, naam: rij.naam, soort: 'memecoin', sector: 'meme', handel: true, kosten: F.MEME.kosten, dividend: 0,
    vanafRang: F.MEME.vanafRang, model: { P0: F.MEME.P0 } };
}
function product(rij) { return rij.soort === 'memecoin' ? memeFonds(rij) : F.fonds(rij.id); }

// ---------------------------------------------------------------- database: opzetten

async function zaai(c, nu) {
  const er = await rijen(c, 'SELECT id FROM markt_fonds');
  const al = new Set(er.map(r => r.id));
  for (const f of F.FONDSEN) {
    if (al.has(f.id)) continue;
    await rijen(c, `INSERT IGNORE INTO markt_fonds (id, naam, soort, sector, params, actief, gestart_op) VALUES (?, ?, ?, ?, ?, 1, ?)`,
      [f.id, f.naam, F.dbSoort(f), f.sector, JSON.stringify({}), new Date(nu)]);
    const s = nieuweStaat(f);
    await rijen(c, 'INSERT IGNORE INTO markt_staat (fonds_id, staat, prijs, t) VALUES (?, ?, ?, ?)',
      [f.id, JSON.stringify(s), prijsVan(f, s).toFixed(4), new Date(nu)]);
  }
}

async function leesKv(q) {
  const r = await rijen(q, 'SELECT v FROM server_kv WHERE k = ?', [KV]);
  return r.length ? leesJson(r[0].v) : null;
}
async function schrijfKv(q, v, nu) {
  await rijen(q, `INSERT INTO server_kv (k, v, bijgewerkt_op) VALUES (?, ?, ?)
    ON DUPLICATE KEY UPDATE v = VALUES(v), bijgewerkt_op = VALUES(bijgewerkt_op)`, [KV, JSON.stringify(v), new Date(nu)]);
}

async function voegKoersenToe(c, lijst) {
  for (let i = 0; i < lijst.length; i += 1000) {
    const stuk = lijst.slice(i, i + 1000);
    await rijen(c, `INSERT IGNORE INTO markt_koers (fonds_id, res, t, prijs) VALUES ${stuk.map(() => '(?, ?, ?, ?)').join(',')}`,
      stuk.flatMap(k => [k[0], k[1], new Date(k[2]), k[3]]));
  }
}

// ---------------------------------------------------------------- de tik

/*
 * Laat de markt bijlopen tot nu. opt = { toeval (alleen tests), log, stappenMax }.
 * Geeft { gedraaid, stappen, nieuws, dividend } (klein, voor server_kv taak:markt-tik).
 */
async function tik(db, nu, opt = {}) {
  const pool = db.pool || db;
  const Z = opt.toeval || TOEVAL;
  const TIK = tikMs();
  const dt = TIK / DAG;
  const c = await pool.getConnection();
  let uit = { gedraaid: false, stappen: 0, nieuws: 0, dividend: 0 };
  let wissels = [];
  try {
    const [l] = await c.query("SELECT GET_LOCK('ow_markt', 0) AS ok");
    if (Number(l[0].ok) !== 1) return Object.assign(uit, { reden: 'slot' });
    try {
      await zaai(c, nu);
      const res = await tx(pool, async t => {
        const kv = (await leesKv(t)) || null;
        const staten = await rijen(t, `SELECT f.id, f.naam, f.soort, f.sector, f.params, f.actief, f.gestart_op, s.staat, s.prijs
          FROM markt_fonds f JOIN markt_staat s ON s.fonds_id = f.id WHERE f.actief = 1 ORDER BY f.id FOR UPDATE`);
        if (!kv) {
          const t0 = Math.floor(nu / TIK) * TIK;
          await voegKoersenToe(t, staten.map(r => [r.id, '1m', t0, String(r.prijs)]));
          await schrijfKv(t, { t: t0, meme: t0 - F.MEME.ELKE_MS, nr: 0, n: 0 }, nu);
          return { stappen: 0, nieuws: 0, wissels: [] };
        }
        let n = Math.floor((nu - kv.t) / TIK);
        if (n <= 0) return { stappen: 0, nieuws: 0, wissels: [] };
        const max = Math.floor(M.INHALEN_MAX_MS / TIK);
        if (opt.stappenMax) n = Math.min(n, opt.stappenMax);
        if (n > max) { kv.t += (n - max) * TIK; n = max; }

        const lijst = staten.map(r => {
          const f = product(r);
          return { rij: r, f, s: leesJson(r.staat) || nieuweStaat(f), lot: r.soort === 'memecoin' ? leesJson(r.params) : null, P: Number(r.prijs), dicht: false };
        }).filter(x => x.f);
        const schokken = await rijen(t, `SELECT id, fonds_id, sector, schok_bp, soort, zichtbaar_op FROM markt_nieuws
          WHERE toegepast = 0 AND zichtbaar_op <= ? ORDER BY zichtbaar_op, id FOR UPDATE`, [new Date(nu)]);
        const koersen = [];
        const nieuws = [];
        const splitsingen = [];
        const nieuweMemes = [];
        const grens1m = nu - M.BEWAAR_1M_MS;
        let volgendeWissel = TIJD.volgendeWissel(kv.t);
        const wis = [];

        for (let i = 1; i <= n; i++) {
          const ts = kv.t + i * TIK;
          let em = Z.g() * M.SM * Math.sqrt(dt);
          if (Z.u() < M.MARKT_LAM * dt) {
            const j = sprong(Z, M.MARKT_JS);
            em += j;
            nieuws.push({ fonds: null, sector: null, kop: F.kop(null, j, Math.floor(Z.u() * 6)), bp: Math.round(j * 1e4), soort: 'feit', t: ts });
          }
          // schokken van beheer of een gebeurtenis die nu zichtbaar worden
          const extra = new Map();
          let emExtra = 0;
          for (const sk of schokken) {
            if (sk.klaar || ms(sk.zichtbaar_op) > ts) continue;
            sk.klaar = true;
            const j = Number(sk.schok_bp) / 1e4;
            if (!sk.fonds_id && !sk.sector) emExtra += j;
            for (const x of lijst) {
              if (x.f.soort === 'memecoin') continue;
              if (sk.fonds_id === x.f.id || (!sk.fonds_id && sk.sector && sk.sector === x.f.sector)) {
                extra.set(x.f.id, { j, blijvend: sk.soort !== 'gerucht' });
              }
            }
          }
          for (const x of lijst) {
            if (x.dicht) continue;
            let ev;
            if (x.f.soort === 'memecoin') {
              ev = stapMeme(x.lot, x.s, dt, Z, ts);
              if (!x.s.dicht && x.lot.lot === 'echt' && ts - x.lot.t0 >= F.MEME.LOOPTIJD_DAGEN * DAG) { x.s.dicht = true; ev.push({ soort: 'van_de_beurs' }); }
            } else {
              ev = stap(x.f, x.s, dt, Z, em + emExtra * x.f.model.b, ts);
              const e = extra.get(x.f.id);
              if (e) { if (e.blijvend) x.s.f += e.j; else x.s.d += e.j; x.s.v += 1; }
            }
            for (const e of ev) {
              if (e.soort === 'sprong') nieuws.push({ fonds: x.f.id, sector: x.f.sector, kop: F.kop(x.f, e.j, Math.floor(Z.u() * 6)), bp: Math.round(e.j * 1e4), soort: 'feit', t: ts });
              else if (e.soort === 'gerucht') nieuws.push({ fonds: x.f.id, sector: x.f.sector, kop: 'Gerucht: ' + F.kop(x.f, e.j, Math.floor(Z.u() * 6)), bp: Math.round(e.j * M.GERUCHT_DEEL * 1e4), soort: 'gerucht', t: ts });
              else if (e.soort === 'uitslag') nieuws.push({ fonds: x.f.id, sector: x.f.sector, kop: x.f.naam + (e.waar ? ': het gerucht klopt' : ': het gerucht klopt niet'), bp: e.waar ? Math.round(e.j * 1e4) : 0, soort: 'feit', t: ts });
              else if (e.soort === 'crash') nieuws.push({ fonds: x.f.id, sector: 'meme', kop: F.kop(x.f, -1, Math.floor(Z.u() * 6)), bp: Math.round(e.j * 1e4), soort: 'feit', t: ts });
              else if (e.soort === 'van_de_beurs') nieuws.push({ fonds: x.f.id, sector: 'meme', kop: x.f.naam + ' gaat van de beurs, maar verkopen kan nog', bp: 0, soort: 'feit', t: ts });
            }
            x.P = prijsVan(x.f, x.s);
            // splitsing 10:1 als de prijs 10× de start haalt
            if (x.f.soort !== 'memecoin' && x.P >= x.f.model.P0 * M.SPLITS) {
              x.s.f -= Math.log(M.SPLITS);
              x.s.sp = (x.s.sp || 0) + 1;
              x.P = prijsVan(x.f, x.s);
              splitsingen.push(x.f.id);
              nieuws.push({ fonds: x.f.id, sector: x.f.sector, kop: x.f.naam + ': elk stuk wordt tien stukken', bp: 0, soort: 'feit', t: ts });
            }
            if (x.s.dicht) x.dicht = true;
            const ps = x.P.toFixed(4);
            if (ts > grens1m) koersen.push([x.f.id, '1m', ts, ps]);
            if (ts % KWARTIER === 0) koersen.push([x.f.id, '15m', ts, ps]);
          }
          if (ts >= volgendeWissel) {
            for (const x of lijst) koersen.push([x.f.id, '1d', volgendeWissel, x.P.toFixed(4)]);
            wis.push({ t: volgendeWissel, dag: TIJD.dag(volgendeWissel), prijzen: Object.fromEntries(lijst.map(x => [x.f.id, x.P])) });
            volgendeWissel = TIJD.volgendeWissel(volgendeWissel);
          }
          // elke 6 uur een nieuwe memecoin
          if (ts - kv.meme >= F.MEME.ELKE_MS) {
            kv.meme = ts;
            kv.nr = (kv.nr || 0) + 1;
            const basis = F.MEME.NAMEN[(kv.nr - 1) % F.MEME.NAMEN.length];
            const ronde = Math.floor((kv.nr - 1) / F.MEME.NAMEN.length);
            const rij = { id: 'MEME' + kv.nr, naam: basis + 'munt' + (ronde ? ' ' + (ronde + 1) : ''), soort: 'memecoin', sector: 'meme' };
            const lot = { lot: Z.u() < F.MEME.OPLICHTING ? 'oplichting' : 'echt', t0: ts };
            const f = memeFonds(rij);
            const s = { f: 0, d: 0, v: 1, sp: 0 };
            const x = { rij, f, s, lot, P: prijsVan(f, s), dicht: false, nieuw: true };
            lijst.push(x);
            nieuweMemes.push(x);
            koersen.push([f.id, '1m', ts, x.P.toFixed(4)]);
            nieuws.push({ fonds: f.id, sector: 'meme', kop: 'Nieuwe munt op de beurs: ' + f.naam, bp: 0, soort: 'feit', t: ts });
          }
        }

        // wegschrijven
        for (const x of nieuweMemes) {
          await rijen(t, `INSERT INTO markt_fonds (id, naam, soort, sector, params, actief, gestart_op) VALUES (?, ?, 'memecoin', 'meme', ?, 1, ?)`,
            [x.f.id, x.f.naam, JSON.stringify(x.lot), new Date(x.lot.t0)]);
          await rijen(t, 'INSERT INTO markt_staat (fonds_id, staat, prijs, t) VALUES (?, ?, ?, ?)', [x.f.id, JSON.stringify(x.s), x.P.toFixed(4), new Date(kv.t + n * TIK)]);
        }
        const tEind = kv.t + n * TIK;
        for (const x of lijst) {
          if (x.nieuw) { await rijen(t, 'UPDATE markt_staat SET staat = ?, prijs = ?, t = ? WHERE fonds_id = ?', [JSON.stringify(x.s), x.P.toFixed(4), new Date(tEind), x.f.id]); continue; }
          await rijen(t, 'UPDATE markt_staat SET staat = ?, prijs = ?, t = ? WHERE fonds_id = ?', [JSON.stringify(x.s), x.P.toFixed(4), new Date(tEind), x.f.id]);
          if (x.dicht) await rijen(t, 'UPDATE markt_fonds SET actief = 0, gesloten_op = ? WHERE id = ?', [new Date(tEind), x.f.id]);
        }
        for (const id of splitsingen) {
          await rijen(t, 'UPDATE markt_positie SET aantal = aantal * ?, bijgewerkt_op = ? WHERE fonds_id = ?', [M.SPLITS, new Date(tEind), id]);
        }
        for (const sk of schokken) if (sk.klaar) await rijen(t, 'UPDATE markt_nieuws SET toegepast = 1 WHERE id = ?', [sk.id]);
        for (const b of nieuws) {
          await rijen(t, `INSERT INTO markt_nieuws (fonds_id, sector, kop, schok_bp, soort, bron, vast_op, zichtbaar_op, uitsmeren_min, toegepast)
            VALUES (?, ?, ?, ?, ?, 'taak', ?, ?, 0, 1)`, [b.fonds, b.sector, b.kop.slice(0, 160), b.bp, b.soort, new Date(b.t), new Date(b.t)]);
        }
        await voegKoersenToe(t, koersen);
        kv.t = tEind;
        kv.n = (kv.n || 0) + n;
        await schrijfKv(t, kv, nu);
        return { stappen: n, nieuws: nieuws.length, wissels: wis };
      });
      wissels = res.wissels;
      uit = { gedraaid: true, stappen: res.stappen, nieuws: res.nieuws, dividend: 0 };
      // oude koersen opruimen (in stukken; na een lange stilstand kan het meer zijn)
      for (let r = 0; r < 20; r++) {
        const [weg] = await c.query("DELETE FROM markt_koers WHERE res = '1m' AND t < ? LIMIT 20000", [new Date(nu - M.BEWAAR_1M_MS)]);
        if (weg.affectedRows < 20000) break;
      }
      await c.query("DELETE FROM markt_koers WHERE res = '15m' AND t < ? LIMIT 20000", [new Date(nu - M.BEWAAR_15M_MS)]);
    } finally {
      await c.query("SELECT RELEASE_LOCK('ow_markt')");
    }
  } finally {
    c.release();
  }
  for (const w of wissels) uit.dividend += await keerDividendUit(db, w, nu, opt.log);
  return uit;
}

/*
 * Dividend van één dagwissel: per speler één boeking op de bank (soort 'dividend', ref 'div:<dag>'), netto na 20%
 * bronheffing, als geld en nooit als stukken (01 §9.5). Een tweede keer voor dezelfde dag boekt niets.
 */
async function keerDividendUit(db, w, nu, log) {
  const met = F.FONDSEN.filter(f => f.dividend > 0).map(f => f.id);
  const pos = await rijen(db.pool || db, `SELECT account_id, fonds_id, aantal FROM markt_positie WHERE fonds_id IN (${met.map(() => '?').join(',')}) AND aantal > 0`, met);
  const per = new Map();
  for (const p of pos) {
    const f = F.fonds(p.fonds_id);
    const waarde = Number(waardeCent(e8(p.aantal), p4(w.prijzen[f.id] != null ? w.prijzen[f.id].toFixed(4) : '0')));
    const bedrag = Math.floor(waarde * f.dividend * (1 - M.BRONHEFFING));
    if (bedrag <= 0) continue;
    const id = Number(p.account_id);
    if (!per.has(id)) per.set(id, { bedrag: 0, fondsen: {} });
    per.get(id).bedrag += bedrag;
    per.get(id).fondsen[f.id] = bedrag;
  }
  let n = 0;
  const ref = 'div:' + w.dag;
  for (const [id, x] of per) {
    try {
      await opdracht.voer(db, { accountId: id, sleutel: null, herkomst: 'server', route: 'markt/dividend', nu }, async o => {
        const al = await rijen(o.c, "SELECT 1 FROM grootboek WHERE account_id = ? AND soort = 'dividend' AND ref = ? LIMIT 1", [id, ref]);
        if (al.length) return null;
        await o.boek('bank', x.bedrag, 'dividend', { ref, detail: { dividend: x.fondsen, dag: w.dag, bronheffing: M.BRONHEFFING } });
        n++;
        return null;
      });
    } catch (e) { if (log) log.fout('dividend mislukt', { account: id, fout: e }); }
  }
  return n;
}

// ---------------------------------------------------------------- getallen: stukken en koersen exact

// '12.34560000' → 1234560000n (1e-8)
function e8(x) {
  const s = String(x).trim();
  const m = /^(\d+)(?:\.(\d{0,8})\d*)?$/.exec(s);
  if (!m) throw new Error('geen aantal: ' + s);
  return BigInt(m[1]) * 100000000n + BigInt((m[2] || '').padEnd(8, '0'));
}
// '123.4500' of 123.45 → 1234500n (1e-4 euro)
function p4(x) {
  const s = typeof x === 'number' ? x.toFixed(4) : String(x).trim();
  const m = /^(\d+)(?:\.(\d{0,4})\d*)?$/.exec(s);
  if (!m) throw new Error('geen koers: ' + s);
  return BigInt(m[1]) * 10000n + BigInt((m[2] || '').padEnd(4, '0'));
}
function e8Tekst(a) {
  const s = a.toString().padStart(9, '0');
  return s.slice(0, -8) + '.' + s.slice(-8);
}
// waarde in centen (naar beneden): aantal (1e-8) × koers (1e-4 euro) × 100 cent
function waardeCent(a, p) { return (a * p) / 10000000000n; }

// ---------------------------------------------------------------- lezen (alleen verleden en heden)

async function huidig(q) {
  return rijen(q, `SELECT f.id, f.naam, f.soort, f.sector, f.actief, f.gesloten_op, s.prijs, s.t
    FROM markt_fonds f JOIN markt_staat s ON s.fonds_id = f.id
    ORDER BY f.soort = 'memecoin', f.id`);
}

/*
 * Het overzicht voor iedereen gelijk: { nu, fondsen: [{id, naam, soort, sector, handel, prijs, d24, kosten, dividend,
 * vanafRang, gesloten, verlies7}], nieuws: [{id, t, fonds, sector, kop, soort}], volgende_tik }.
 * Alleen koersen en nieuws met een tijd tot en met nu.
 */
// Eén antwoord per tik voor iedereen: hooguit één berekening per minuut per database, ook met duizend spelers.
const OVERZICHT = new WeakMap();
async function overzicht(q, nu) {
  const kv = await leesKv(q);
  const vak = (kv ? kv.t : 0) + ':' + Math.floor(nu / tikMs());
  const oud = OVERZICHT.get(q);
  if (oud && oud.vak === vak) return Object.assign({}, await oud.p, { nu });
  const p = maakOverzicht(q, nu);
  OVERZICHT.set(q, { vak, p });
  try { return Object.assign({}, await p, { nu }); } catch (e) { OVERZICHT.delete(q); throw e; }
}

async function maakOverzicht(q, nu) {
  const TIK = tikMs();
  const rijenNu = (await huidig(q)).filter(r => Number(r.actief) === 1 || ms(r.gesloten_op) >= nu - DAG);
  const gisteren = await rijen(q, `SELECT k.fonds_id, k.prijs FROM markt_koers k
    JOIN (SELECT fonds_id, MAX(t) AS t FROM markt_koers WHERE res = '1m' AND t <= ? GROUP BY fonds_id) m
      ON m.fonds_id = k.fonds_id AND m.t = k.t AND k.res = '1m'`, [new Date(nu - DAG)]);
  const g = new Map(gisteren.map(r => [r.fonds_id, Number(r.prijs)]));
  const fondsen = [];
  for (const r of rijenNu) {
    if (ms(r.t) > nu) continue;
    const f = product(r);
    if (!f) continue;
    const prijs = Number(r.prijs);
    const oud = g.get(r.id);
    fondsen.push({
      id: f.id, naam: f.naam, soort: f.soort, sector: f.sector, handel: f.handel, prijs,
      d24: oud ? Math.round((prijs / oud - 1) * 1e4) / 1e4 : null,
      kosten: f.kosten, dividend: f.dividend, vanafRang: f.vanafRang, gesloten: Number(r.actief) !== 1,
      verlies7: f.soort === 'memecoin' ? null : Math.round(F.kansVerlies(f, 7) * 100) / 100
    });
  }
  const nieuws = (await rijen(q, `SELECT id, fonds_id, sector, kop, soort, zichtbaar_op FROM markt_nieuws
    WHERE zichtbaar_op <= ? ORDER BY zichtbaar_op DESC, id DESC LIMIT 30`, [new Date(nu)]))
    .map(n => ({ id: Number(n.id), t: ms(n.zichtbaar_op), fonds: n.fonds_id, sector: n.sector, kop: n.kop, soort: n.soort }));
  const kv = await leesKv(q);
  const laatst = kv ? Math.min(kv.t, nu) : null;
  return { nu, fondsen, nieuws, volgende_tik: laatst == null ? null : laatst + TIK };
}

const RES = { '1m': 1, '15m': 1, '1d': 1 };
// Koersen van één product: [[t, prijs], …] van `van` tot en met nu, oudste eerst.
async function koersen(q, id, res, van, nu) {
  if (!RES[res]) throw new SpelFout(400, 'ongeldig', 'Deze stapgrootte ken ik niet.');
  const r = await rijen(q, `SELECT t, prijs FROM markt_koers WHERE fonds_id = ? AND res = ? AND t >= ? AND t <= ? ORDER BY t LIMIT 5000`,
    [id, res, new Date(van), new Date(nu)]);
  return r.map(x => [ms(x.t), Number(x.prijs)]);
}

// Index van een product: huidige koers / startkoers (voor panden en auto's; 1 als er nog niets is).
async function index(q, id) {
  const f = F.fonds(id);
  if (!f) return 1;
  const r = await rijen(q, 'SELECT prijs FROM markt_staat WHERE fonds_id = ?', [id]);
  return r.length ? Number(r[0].prijs) / f.model.P0 : 1;
}

/*
 * Nieuws met een schok dat de eerstvolgende tik na `zichtbaar` toepast (beheer, kleine gebeurtenissen als beurspaniek of
 * havenstaking). o = { fonds | sector | geen van beide (hele markt), bp (schok in 1/10.000), kop, soort 'feit'|'gerucht',
 * zichtbaar (ms), bron 'beheer'|'taak' }. Tot dat moment komt het bericht nergens naar buiten.
 */
async function schok(q, o) {
  const t = new Date(o.zichtbaar);
  const r = await rijen(q, `INSERT INTO markt_nieuws (fonds_id, sector, kop, schok_bp, soort, bron, vast_op, zichtbaar_op, uitsmeren_min, toegepast)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0)`, [o.fonds || null, o.sector || null, String(o.kop).slice(0, 160), Math.round(o.bp) | 0,
    o.soort === 'gerucht' ? 'gerucht' : 'feit', o.bron === 'taak' ? 'taak' : 'beheer', new Date(o.vast || Date.now()), t]);
  return Number(r.insertId);
}

// ---------------------------------------------------------------- posities en handelen

// Alle posities van een speler met de huidige koers. Geeft [{fonds, naam, aantal (tekst), a (BigInt), kostprijs, waarde, prijs}]
async function posities(q, accountId) {
  const r = await rijen(q, `SELECT p.fonds_id, p.aantal, p.kostprijs, s.prijs, f.naam, f.soort FROM markt_positie p
    JOIN markt_staat s ON s.fonds_id = p.fonds_id JOIN markt_fonds f ON f.id = p.fonds_id WHERE p.account_id = ?`, [accountId]);
  return r.map(x => {
    const a = e8(x.aantal);
    return { fonds: x.fonds_id, naam: x.naam, soort: x.soort === 'memecoin' ? 'memecoin' : (F.fonds(x.fonds_id) || {}).soort,
      a, aantal: e8Tekst(a), kostprijs: Number(x.kostprijs), prijs: Number(x.prijs), waarde: Number(waardeCent(a, p4(x.prijs))) };
  });
}

function voorBrowserPositie(p) {
  return { fonds: p.fonds, naam: p.naam, soort: p.soort, aantal: p.aantal, kostprijs: p.kostprijs, prijs: p.prijs, waarde: p.waarde, winst: p.waarde - p.kostprijs };
}

// Plafonds in hele centen voor rang r (gelijk voor iedereen)
function plafonds(rang) {
  const I = E.I(rang);
  return { totaal: E.centen(M.PLAFOND_TOTAAL_I * I), product: E.centen(M.PLAFOND_PRODUCT_I * I), meme: E.centen(M.PLAFOND_MEME_I * I) };
}

/*
 * Eén order binnen opdracht.voer (o = ctx van de opdracht). body = { fonds, kant: 'koop'|'verkoop', bedrag (centen) |
 * aantal ('1.5') | alles: true, prijs_gezien }. Wit geld van de bank. Gooit SpelFout bij elke weigering; bij een koers
 * die meer dan 2% van prijs_gezien afwijkt 409 'koers_veranderd' met de nieuwe prijs (de speler kan opnieuw bevestigen).
 */
async function handel(o, body) {
  const id = o.accountId;
  const fondsId = typeof body.fonds === 'string' ? body.fonds : '';
  const kant = body.kant;
  if (!/^[A-Z0-9_]{1,12}$/.test(fondsId)) throw new SpelFout(400, 'ongeldig', 'Dit product ken ik niet.');
  if (kant !== 'koop' && kant !== 'verkoop') throw new SpelFout(400, 'ongeldig', 'Kies kopen of verkopen.');
  const gezien = Number(body.prijs_gezien);
  if (!(gezien > 0) || !isFinite(gezien)) throw new SpelFout(400, 'ongeldig', 'De koers die je zag ontbreekt.');

  const st = await bron.bekijk(o.c, id, o.nu);
  const bezet = R.bezet(st, o.nu);
  if (bezet === 'in_cel') throw new SpelFout(409, 'in_cel', 'In de cel kun je niet handelen.', { tot: st.cel.tot });
  if (bezet === 'in_ziekenhuis') throw new SpelFout(409, 'in_ziekenhuis', 'In het ziekenhuis kun je niet handelen.', { tot: st.ziekenhuis });

  // gedeeld slot op de rij van het product: een order wacht op een lopende tik en ziet daarna de nieuwe koers
  const fr = await rijen(o.c, `SELECT f.id, f.naam, f.soort, f.sector, f.actief, s.prijs FROM markt_fonds f JOIN markt_staat s ON s.fonds_id = f.id
    WHERE f.id = ? LOCK IN SHARE MODE`, [fondsId]);
  if (!fr.length) throw new SpelFout(404, 'onbekend', 'Dit product ken ik niet.');
  const f = product(fr[0]);
  if (!f || !f.handel) throw new SpelFout(400, 'geen_handel', 'Dit is een index. Daar kun je niet in handelen.');
  if (o.tegoed.rang < f.vanafRang) throw new SpelFout(403, 'rang_te_laag', 'Dit kun je pas op een hogere rang kopen.', { rang: f.vanafRang });
  const open = Number(fr[0].actief) === 1;
  if (!open && kant === 'koop') throw new SpelFout(409, 'gesloten', 'Dit product is van de beurs. Kopen kan niet meer.');

  const prijs = Number(fr[0].prijs);
  const P = p4(fr[0].prijs);
  if (Math.abs(prijs - gezien) / gezien > M.AFWIJKING) {
    throw new SpelFout(409, 'koers_veranderd', 'De koers is veranderd. Nog een keer?', { prijs, fonds: f.id });
  }
  const kbp = BigInt(Math.round(f.kosten * 10000));

  const pr = await rijen(o.c, 'SELECT aantal, kostprijs FROM markt_positie WHERE account_id = ? AND fonds_id = ? FOR UPDATE', [id, f.id]);
  const had = pr.length ? e8(pr[0].aantal) : 0n;
  const kp = pr.length ? Number(pr[0].kostprijs) : 0;

  let A, bedrag, kosten;
  if (kant === 'koop') {
    if (body.bedrag !== undefined) {
      if (!Number.isSafeInteger(body.bedrag) || body.bedrag <= 0) throw new SpelFout(400, 'ongeldig', 'Kies een bedrag.');
      bedrag = body.bedrag;
      A = (BigInt(bedrag) * 10000000000n * 10000n) / (P * (10000n + kbp));
    } else {
      A = leesAantal(body.aantal);
      bedrag = Number(ceilDiv(A * P * (10000n + kbp), 10000000000n * 10000n));
    }
    if (A <= 0n) throw new SpelFout(400, 'te_klein', 'Dat is te weinig voor één stukje.');
    const midden = Number(waardeCent(A, P));
    kosten = bedrag - midden;
    // plafonds op de waarde van wat je hebt plus de aankoop (01 §9.5)
    const pl = plafonds(o.tegoed.rang);
    const alles = await posities(o.c, id);
    const totaal = alles.reduce((s, p) => s + p.waarde, 0);
    const hier = Number(waardeCent(had, P));
    const perProduct = f.soort === 'memecoin' ? pl.meme : pl.product;
    if (hier + bedrag > perProduct) throw new SpelFout(409, 'plafond_product', 'Meer mag je niet in dit product steken.', { plafond: perProduct, belegd: hier });
    if (totaal + bedrag > pl.totaal) throw new SpelFout(409, 'plafond_totaal', 'Meer mag je op jouw rang niet beleggen.', { plafond: pl.totaal, belegd: totaal });
    if (bedrag > o.tegoed.bank) throw new SpelFout(409, 'te_weinig', 'Daar heb je niet genoeg geld voor op de bank.', { munt: 'bank', saldo: o.tegoed.bank, nodig: bedrag });
    await o.boek('bank', -bedrag, 'markt_koop', { ref: f.id, detail: { aantal: e8Tekst(A), prijs, kosten } });
    o.tegoed.bank -= bedrag;
    const nieuw = had + A;
    await rijen(o.c, `INSERT INTO markt_positie (account_id, fonds_id, aantal, kostprijs, bijgewerkt_op) VALUES (?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE aantal = VALUES(aantal), kostprijs = VALUES(kostprijs), bijgewerkt_op = VALUES(bijgewerkt_op)`,
    [id, f.id, e8Tekst(nieuw), kp + bedrag, new Date(o.nu)]);
  } else {
    if (body.alles === true) A = had;
    else if (body.aantal !== undefined) A = leesAantal(body.aantal);
    else if (body.bedrag !== undefined) {
      if (!Number.isSafeInteger(body.bedrag) || body.bedrag <= 0) throw new SpelFout(400, 'ongeldig', 'Kies een bedrag.');
      A = ceilDiv(BigInt(body.bedrag) * 10000000000n * 10000n, P * (10000n - kbp));
      if (A > had) A = had;
    } else throw new SpelFout(400, 'ongeldig', 'Kies hoeveel je verkoopt.');
    if (A <= 0n) throw new SpelFout(400, 'te_klein', 'Je hebt niets om te verkopen.');
    if (A > had) throw new SpelFout(409, 'te_weinig_stukken', 'Zoveel heb je er niet.', { aantal: e8Tekst(had) });
    bedrag = Number((A * P * (10000n - kbp)) / (10000000000n * 10000n));
    kosten = Number(waardeCent(A, P)) - bedrag;
    if (bedrag > 0) {
      await o.boek('bank', bedrag, 'markt_verkoop', { ref: f.id, detail: { aantal: e8Tekst(A), prijs, kosten } });
      o.tegoed.bank += bedrag;
    }
    const rest = had - A;
    const kpRest = rest === 0n ? 0 : Number((BigInt(kp) * rest) / had);
    if (rest === 0n) await rijen(o.c, 'DELETE FROM markt_positie WHERE account_id = ? AND fonds_id = ?', [id, f.id]);
    else await rijen(o.c, 'UPDATE markt_positie SET aantal = ?, kostprijs = ?, bijgewerkt_op = ? WHERE account_id = ? AND fonds_id = ?', [e8Tekst(rest), kpRest, new Date(o.nu), id, f.id]);
  }
  await rijen(o.c, `INSERT INTO markt_handel (account_id, fonds_id, kant, aantal, prijs, kosten, opdracht, t) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, f.id, kant, e8Tekst(A), fr[0].prijs, Math.max(0, kosten), o.sleutel || '', new Date(o.nu)]);
  const mijn = (await posities(o.c, id)).map(voorBrowserPositie);
  return {
    handel: { fonds: f.id, kant, aantal: e8Tekst(A), prijs, bedrag, kosten: Math.max(0, kosten), t: o.nu },
    posities: mijn, tegoed: { zwart: o.tegoed.zwart, kluis: o.tegoed.kluis, bank: o.tegoed.bank, xp: o.tegoed.xp, rang: o.tegoed.rang }
  };
}

function ceilDiv(a, b) { return (a + b - 1n) / b; }
function leesAantal(x) {
  if (typeof x === 'number' && isFinite(x) && x > 0) x = x.toFixed(8);
  if (typeof x !== 'string' || !/^\d{1,18}(\.\d{1,8})?$/.test(x)) throw new SpelFout(400, 'ongeldig', 'Kies een aantal.');
  return e8(x);
}

// Terugkijken per lidmaatschap (FEITEN §3.2), in ms
function terugkijkenMs(tier) { return M.TERUGKIJKEN_DAGEN[LID.tier(tier)] * DAG; }

module.exports = {
  maakToeval, TOEVAL, nieuweStaat, prijsVan, stap, stapMeme, memeFonds, product,
  tik, keerDividendUit, overzicht, koersen, index, schok, posities, voorBrowserPositie, plafonds, handel,
  e8, p4, e8Tekst, waardeCent, terugkijkenMs, tikMs
};
