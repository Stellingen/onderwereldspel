'use strict';
// M2-01: de markt op de server (server/lib/markt.js, server/taken/markt-tik.js, server/routes/markt.js,
// gedeeld/data/fondsen.js). Eigen kleine app op poort 3291 met een eigen tijdelijke database (ow_markt_...).
//
// Wat hier gecontroleerd wordt (BOUWPLAN M2-01 en M2, 02 §10 "Markt"):
//   - één tik met Z = 0 en zonder sprong is precies de formule; het echte toeval heeft gemiddelde 0 en variantie 1
//   - 1.000 gesimuleerde marktdagen op een vast testzaad: het gemiddelde rendement per product blijft binnen 4
//     standaardfouten van het model, en het model zelf binnen de ladder van 01 §9 (veilig < risico < lenen)
//   - twee spelers zien dezelfde koers; geen antwoord bevat geheime of toekomstige staat
//   - een order op een verouderde koers geeft 409 met de nieuwe prijs; dezelfde order twee keer geeft één boeking
//   - kosten in het verschil tussen koop en verkoop, plafonds, cel, dividend, memecoins, splitsing en afstemmen

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const F = require('../../gedeeld/data/fondsen');
const E = require('../../gedeeld/regels/eenheden');
const TIJD = require('../../gedeeld/tijd');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const markt = require('../../server/lib/markt');
const marktRoutes = require('../../server/routes/markt');
const taak = require('../../server/taken/markt-tik');
const planner = require('../../server/taken/planner');
const opdracht = require('../../server/lib/opdracht');
const tegoed = require('../../server/lib/tegoed');
const bron = require('../../server/lib/bron');
const tekst = require('../../gedeeld/teksten/regels');

const POORT = 3291;
const URL = `http://127.0.0.1:${POORT}`;
const S = 1000, MIN = 60 * S, UUR = 60 * MIN, DAG = 24 * UUR;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

// vast testzaad (alleen in deze test; de server gebruikt crypto.randomBytes)
function zaadToeval(zaad) {
  let a = zaad >>> 0, reserve = null;
  function u() {           // mulberry32
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function g() {
    if (reserve !== null) { const r = reserve; reserve = null; return r; }
    let x; do { x = u(); } while (x <= 0);
    const y = u(), r = Math.sqrt(-2 * Math.log(x));
    reserve = r * Math.sin(2 * Math.PI * y);
    return r * Math.cos(2 * Math.PI * y);
  }
  return { u, g };
}

let tdb, db, server, nr = 0;
let klok = Date.UTC(2026, 11, 10, 6, 0, 0);        // 07:00 in Amsterdam
const ctx = { log: maakLog({ stil: true }), klok: () => klok, config: { productie: false, test: true }, marktToeval: zaadToeval(7) };
const koekje = new Map();

const INBREKER_XP = require('../../gedeeld/regels/rangen').RANGEN[5].xp;   // rang 5 (M2-25: 7.000 XP)
async function account({ xp = INBREKER_XP, bank = 0 } = {}) {
  nr++;
  const naam = `mk_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren: '2000-03-01', voorwaarden_versie: 1, tier: 0, gemaakt_op: new Date(klok - 7 * DAG) }]);
  const id = r.insertId;
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  await db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [sid, id]);
  await db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
  koekje.set(id, 'ow=' + token);
  if (xp) await geef(id, 'xp', xp);
  if (bank) await geef(id, 'bank', bank);
  return id;
}
const geef = (id, munt, bedrag) => opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/markt', nu: klok }, o => o.boek(munt, bedrag, 'start'));

async function vraag(pad, { id, body, kop = {} } = {}) {
  const headers = Object.assign({}, kop);
  if (id) headers.cookie = koekje.get(id);
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(URL + pad, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text();
  return { status: r.status, json: t ? JSON.parse(t) : null, tekst: t };
}
const handel = (id, body) => vraag('/api/markt/handel', { id, body: Object.assign({ opdracht: ulid() }, body) });
const prijsNu = async id => Object.fromEntries((await vraag('/api/markt', { id })).json.fondsen.map(f => [f.id, f.prijs]));
const tik = () => markt.tik(db, klok, { toeval: ctx.marktToeval });

test.before(async () => {
  tdb = await tijdelijkeDb('markt');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 6 });
  ctx.db = db;
  const app = express();
  marktRoutes(app, ctx);
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(ctx.log));
  await new Promise((ja, nee) => { server = app.listen(POORT, '127.0.0.1', ja).on('error', nee); });
});
test.after(async () => {
  if (server) await new Promise(r => server.close(r));
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

// ---------------------------------------------------------------- het model zonder database

test('één tik met Z = 0 en zonder sprong is precies de formule van 01 §9.4', () => {
  const nul = { g: () => 0, u: () => 0.999999 };
  const dt = 60 / 86400;
  for (const f of F.FONDSEN) {
    const s = markt.nieuweStaat(f);
    s.f = 0.1; s.d = 0.05;
    markt.stap(f, s, dt, nul, 0, null);
    const x = f.model;
    const [mu, sf] = x.regimes ? x.regimes.rustig : [x.mu, x.sf];
    const fVerwacht = 0.1 + (mu - (sf * sf + Math.pow(x.b * F.M.SM, 2)) / 2) * dt;
    const dVerwacht = 0.05 * Math.exp(-dt * Math.LN2 / x.hl);
    assert.ok(Math.abs(s.f - fVerwacht) < 1e-15, f.id + ' f');
    assert.ok(Math.abs(s.d - dVerwacht) < 1e-15, f.id + ' d');
    assert.equal(s.v, 1);
    assert.equal(markt.prijsVan(f, s), Math.round(x.P0 * Math.exp(s.f + s.d) * 1e4) / 1e4);
  }
});

test('het echte toeval: 100.000 trekkingen met gemiddelde < 0,013 en variantie 1 ± 0,02; u in [0, 1)', () => {
  const Z = markt.maakToeval();
  let som = 0, kw = 0, umin = 1, umax = 0;
  const N = 100000;
  for (let i = 0; i < N; i++) { const g = Z.g(); som += g; kw += g * g; const u = Z.u(); umin = Math.min(umin, u); umax = Math.max(umax, u); }
  const gem = som / N, vari = kw / N - gem * gem;
  assert.ok(Math.abs(gem) < 0.013, 'gemiddelde ' + gem);
  assert.ok(Math.abs(vari - 1) < 0.02, 'variantie ' + vari);
  assert.ok(umin >= 0 && umax < 1);
});

test('de ladder van 01 §9: veilig levert minder dan risico, alles minder dan lenen', () => {
  const r = id => F.rendement(F.fonds(id));
  // obligatie 0,25% per dag (mu plus coupon)
  assert.ok(Math.abs(r('OBL') - 0.0025) < 1e-12);
  const aandelen = ['GVF', 'WBG', 'LLE', 'MOS', 'PLV', 'NEO', 'CDT'];
  for (const a of aandelen) assert.ok(r(a) >= 0.0030 - 1e-12 && r(a) <= 0.0060 + 1e-12, a + ' ' + r(a));
  const gemAandeel = aandelen.reduce((s, a) => s + r(a), 0) / aandelen.length;
  const sparen = 0.0010, depositoMax = 0.0035, leen = 0.0070;
  assert.ok(sparen < r('OBL') && r('OBL') < gemAandeel, 'sparen < obligatie < aandelen');
  assert.ok(depositoMax < gemAandeel, 'deposito < gemiddeld aandeel');
  for (const f of F.FONDSEN) if (f.handel) assert.ok(F.rendement(f) < leen, f.id + ' onder de leenrente');
  // risico: kans op verlies na een week loopt op van obligatie naar aandeel naar munt
  assert.ok(F.kansVerlies(F.fonds('OBL')) < F.kansVerlies(F.fonds('GVF')));
  assert.ok(F.kansVerlies(F.fonds('GVF')) < F.kansVerlies(F.fonds('CDT')));
  assert.ok(F.kansVerlies(F.fonds('CDT')) < F.kansVerlies(F.fonds('ODC')));
});

test('1.000 marktdagen op een vast testzaad: gemiddeld rendement per product binnen de band van het model', () => {
  // tik van 300 s (02 §10: 60 s en 300 s geven dezelfde verdeling); de stap is die van de server
  const Z = zaadToeval(20261210);
  const dt = 300 / 86400, perDag = 288, dagen = 1000;
  const lijst = F.FONDSEN.map(f => ({ f, s: markt.nieuweStaat(f), r: [], vorig: 0, laagst: Infinity }));
  let ts = 0;
  for (let d = 0; d < dagen; d++) {
    for (let i = 0; i < perDag; i++) {
      ts += 300 * S;
      let em = Z.g() * F.M.SM * Math.sqrt(dt);
      if (Z.u() < F.M.MARKT_LAM * dt) em += Z.g() * F.M.MARKT_JS - F.M.MARKT_JS * F.M.MARKT_JS / 2;
      for (const x of lijst) {
        markt.stap(x.f, x.s, dt, Z, em, ts);
        x.laagst = Math.min(x.laagst, markt.prijsVan(x.f, x.s));
      }
    }
    // rendement van de waarde (f); de afwijking d trekt terug naar nul en levert op lange termijn niets op
    for (const x of lijst) { x.r.push(Math.exp(x.s.f - x.vorig) - 1); x.vorig = x.s.f; }
  }
  for (const x of lijst) {
    const n = x.r.length;
    const gem = x.r.reduce((a, b) => a + b, 0) / n;
    const sd = Math.sqrt(x.r.reduce((a, b) => a + (b - gem) * (b - gem), 0) / (n - 1));
    const se = sd / Math.sqrt(n);
    const model = x.f.model.regimes ? F.rendement(x.f) : x.f.model.mu;
    assert.ok(Math.abs(gem - model) <= 4 * se, `${x.f.id}: gemiddeld ${(gem * 100).toFixed(3)}% per dag, model ${(model * 100).toFixed(3)}%, 4 SE ${(4 * se * 100).toFixed(3)}%`);
    assert.ok(x.laagst > 0, x.f.id + ' nooit nul of negatief');
    assert.ok(Math.abs(x.s.d) <= F.M.D_MAX);
    // binnen de band van de ladder (01 §9): aandelen 0,30 tot 0,60, obligatie 0,25, met de onzekerheid van 1.000 dagen
    const totaal = gem + x.f.dividend;
    if (x.f.soort === 'aandeel') assert.ok(totaal >= 0.0030 - 4 * se && totaal <= 0.0060 + 4 * se, x.f.id + ' in de band van aandelen');
    if (x.f.soort === 'obligatie') assert.ok(Math.abs(totaal - 0.0025) <= 4 * se, 'OBL in de band van obligaties');
  }
});

test('memecoins: een uur vasthouden kost gemiddeld geld; de naam zegt niets over het lot', () => {
  const Z = zaadToeval(99);
  const dt = 60 / 86400;
  let som = 0, n = 0;
  for (let k = 0; k < 4000; k++) {
    const lot = { lot: Z.u() < F.MEME.OPLICHTING ? 'oplichting' : 'echt', t0: 0 };
    const s = { f: 0, d: 0, v: 1 };
    // koop op een willekeurig moment in de eerste 12 uur, verkoop een uur later
    const koop = Math.floor(Z.u() * 720);
    let pKoop = null;
    for (let m = 0; m <= koop + 60; m++) {
      if (m === koop) { if (s.dicht) break; pKoop = Math.exp(s.f); }
      markt.stapMeme(lot, s, dt, Z, m * MIN);
    }
    if (pKoop === null) continue;
    som += Math.exp(s.f) / pKoop - 1; n++;
  }
  assert.ok(n > 500);
  assert.ok(som / n < 0, 'verwacht rendement van een uur memecoin ' + (som / n));
  const namen = new Set(F.MEME.NAMEN);
  assert.equal(namen.size, F.MEME.NAMEN.length);
});

test('nieuwskoppen volgen de tekstregels', () => {
  const koppen = [];
  for (const f of F.FONDSEN.concat([null])) for (let n = 0; n < 4; n++) for (const j of [0.01, -0.05, 0.12]) koppen.push(F.kop(f, j, n));
  koppen.push(F.kop(markt.memeFonds({ id: 'MEME1', naam: 'Pindakaasmunt' }), -1, 0));
  for (const k of koppen) {
    const v = tekst.controleer(k, { soort: 'spel', melding: true }).filter(x => x.soort === 'fout');
    assert.deepEqual(v, [], k);
  }
});

// ---------------------------------------------------------------- de markt in de database

// Alle tijden in een antwoord (sleutels t, start, eind, volgende_tik zijn verleden of de volgende tik; punten [t, prijs])
function tijden(x, uit = []) {
  if (Array.isArray(x)) {
    if (x.length === 2 && typeof x[0] === 'number' && x[0] > 1e12) uit.push(x[0]);
    else for (const y of x) tijden(y, uit);
  } else if (x && typeof x === 'object') {
    for (const [k, v] of Object.entries(x)) {
      if ((k === 't' || k === 'zichtbaar') && typeof v === 'number') uit.push(v);
      else tijden(v, uit);
    }
  }
  return uit;
}
const GEHEIM = ['"params"', '"staat":', '"regime"', '"lot"', 'oplichting', '"f":', '"d":', '"v":', '"g":', '"mu"', '"sf"', '"sd"', '"js"', '"lam"', 'zaad', 'seed', '"t0"', 'vast_op', 'toegepast'];
function zoekGeheim(tekst_) {
  for (const w of GEHEIM) assert.ok(!tekst_.includes(w), `antwoord bevat ${w}`);
}

test('de tik: eerst de start, daarna één stap per minuut op de klok van de server; de taak staat in de planner', async () => {
  assert.equal(taak.MARKT_TIK_S, 60);
  assert.equal(taak.elkeMs, 60 * S);
  assert.ok(planner.laadTaken().some(t => t.naam === 'markt-tik'));
  const a = await tik();
  assert.equal(a.gedraaid, true);
  assert.equal(a.stappen, 0);
  const st = await db.q('SELECT COUNT(*) AS n FROM markt_staat');
  assert.equal(Number(st[0].n), F.FONDSEN.length);
  klok += 5 * MIN;
  const b = await tik();
  assert.equal(b.stappen, 5);
  const c = await tik();                     // zelfde moment: niets
  assert.equal(c.stappen, 0);
  const k = await db.q("SELECT COUNT(*) AS n FROM markt_koers WHERE res = '1m' AND fonds_id = 'OBL'");
  assert.equal(Number(k[0].n), 6);
  // via de planner, zoals de server het doet (met het slot van de taak)
  klok += MIN;
  const p = planner.maak(ctx, { taken: [taak] });
  const r = await p.draai('markt-tik');
  assert.equal(r.gedraaid, true);
  assert.equal(r.uit.stappen, 1);
});

test('twee spelers zien op hetzelfde moment dezelfde koers; zonder sessie 401', async () => {
  assert.equal((await vraag('/api/markt')).status, 401);
  const a = await account(), b = await account();
  klok += 3 * MIN;
  await tik();
  const x = await vraag('/api/markt', { id: a }), y = await vraag('/api/markt', { id: b });
  assert.equal(x.status, 200);
  assert.deepEqual(x.json.fondsen, y.json.fondsen);
  assert.deepEqual(x.json.nieuws, y.json.nieuws);
  assert.equal(x.json.volgende_tik, klok + MIN);
  const rij = await db.q("SELECT prijs FROM markt_staat WHERE fonds_id = 'CDT'");
  assert.equal(x.json.fondsen.find(f => f.id === 'CDT').prijs, Number(rij[0].prijs));
  for (const f of F.FONDSEN) assert.ok(x.json.fondsen.some(g => g.id === f.id), f.id);
});

test('geen antwoord bevat geheime of toekomstige staat (ook geen nieuws of koers die nog moet komen)', async () => {
  const id = await account({ bank: 5e7 });
  // een bericht van beheer voor over een uur, en een koers in de toekomst die er niet hoort te staan
  await markt.schok(db, { fonds: 'MOS', bp: -500, kop: 'Havenstaking aangekondigd voor morgen', zichtbaar: klok + UUR, vast: klok });
  await db.q("INSERT INTO markt_koers (fonds_id, res, t, prijs) VALUES ('MOS', '1m', ?, 1.0000)", [new Date(klok + 10 * MIN)]);
  // genoeg tijd voor een memecoin met een geheim lot
  klok += 6 * UUR + MIN;
  await tik();
  const meme = await db.q("SELECT id, params FROM markt_fonds WHERE soort = 'memecoin'");
  assert.ok(meme.length >= 1, 'er is een memecoin');
  assert.ok(String(meme[0].params).includes('lot'));
  // nu het bericht van beheer weer in de toekomst
  await markt.schok(db, { sector: 'haven', bp: -300, kop: 'Geheime staking komt eraan', zichtbaar: klok + 2 * UUR, vast: klok });
  await db.q("INSERT INTO markt_koers (fonds_id, res, t, prijs) VALUES ('CDT', '1m', ?, 1.0000)", [new Date(klok + 10 * MIN)]);

  const antwoorden = [];
  const o = await vraag('/api/markt', { id });
  antwoorden.push(o);
  for (const f of o.json.fondsen) antwoorden.push(await vraag('/api/markt/' + f.id + '?res=1m', { id }));
  antwoorden.push(await vraag('/api/markt/CDT?res=15m', { id }));
  antwoorden.push(await vraag('/api/markt/MOS?res=1d', { id }));
  antwoorden.push(await vraag('/api/markt/mijn', { id }));
  const p = o.json.fondsen.find(f => f.id === 'OBL').prijs;
  antwoorden.push(await handel(id, { fonds: 'OBL', kant: 'koop', bedrag: 100000, prijs_gezien: p }));
  antwoorden.push(await handel(id, { fonds: 'OBL', kant: 'koop', bedrag: 100000, prijs_gezien: p * 1.1 }));
  for (const a of antwoorden) {
    assert.ok(a.status === 200 || a.status === 409, a.tekst);
    zoekGeheim(a.tekst);
    assert.ok(!a.tekst.includes('Geheime staking'), 'nieuws uit de toekomst');
    for (const t of tijden(a.json)) assert.ok(t <= klok, `tijd ${t} ligt na nu ${klok}`);
  }
  assert.ok(o.json.fondsen.some(f => f.soort === 'memecoin'), 'de memecoin staat in de lijst');
  assert.ok(!o.json.nieuws.some(n => n.kop.includes('Havenstaking aangekondigd') && n.t > klok));
  // het bericht van beheer werkt pas op zijn moment, en staat dan wel in het nieuws
  klok += 2 * UUR + MIN;
  await tik();
  const later = await vraag('/api/markt', { id });
  assert.ok(later.json.nieuws.some(n => n.kop === 'Geheime staking komt eraan'));
  const toegepast = await db.q('SELECT COUNT(*) AS n FROM markt_nieuws WHERE toegepast = 0');
  assert.equal(Number(toegepast[0].n), 0);
});

test('handelen: zelfde order twee keer is één boeking; verouderde koers geeft 409 met de nieuwe prijs en daarna lukt het', async () => {
  const id = await account({ bank: 2e7 });
  klok += MIN; await tik();
  const p = (await prijsNu(id)).WBG;
  const sleutel = ulid();
  const body = { fonds: 'WBG', kant: 'koop', bedrag: 500000, prijs_gezien: p, opdracht: sleutel };
  const a = await vraag('/api/markt/handel', { id, body });
  const b = await vraag('/api/markt/handel', { id, body });
  assert.equal(a.status, 200, a.tekst);
  assert.deepEqual(a.json, b.json);
  assert.equal(a.json.handel.bedrag, 500000);
  assert.ok(a.json.handel.kosten > 0 && a.json.handel.kosten <= Math.ceil(500000 * 0.005) + 1);
  const gb = await db.q("SELECT bedrag FROM grootboek WHERE account_id = ? AND soort = 'markt_koop'", [id]);
  assert.deepEqual(gb.map(r => Number(r.bedrag)), [-500000]);
  const mh = await db.q('SELECT COUNT(*) AS n FROM markt_handel WHERE account_id = ?', [id]);
  assert.equal(Number(mh[0].n), 1);
  // andere inhoud onder dezelfde sleutel: 409
  const c = await vraag('/api/markt/handel', { id, body: Object.assign({}, body, { bedrag: 600000 }) });
  assert.deepEqual([c.status, c.json.code], [409, 'id_anders']);

  // koers verouderd: meer dan 2% verschil
  const oud = await handel(id, { fonds: 'WBG', kant: 'koop', bedrag: 100000, prijs_gezien: Math.round(p * 1.03 * 1e4) / 1e4 });
  assert.deepEqual([oud.status, oud.json.code], [409, 'koers_veranderd']);
  assert.equal(oud.json.prijs, p);
  assert.equal(Number((await db.q('SELECT COUNT(*) AS n FROM markt_handel WHERE account_id = ?', [id]))[0].n), 1);
  // binnen 2% telt de koers van nu, niet die van de speler
  const goed = await handel(id, { fonds: 'WBG', kant: 'koop', bedrag: 100000, prijs_gezien: Math.round(p * 1.015 * 1e4) / 1e4 });
  assert.equal(goed.status, 200, goed.tekst);
  assert.equal(goed.json.handel.prijs, p);

  // na een tik: opnieuw aanbieden met de prijs uit de 409
  klok += 30 * MIN; await tik();
  const nieuw = (await prijsNu(id)).WBG;
  const r1 = await handel(id, { fonds: 'WBG', kant: 'verkoop', alles: true, prijs_gezien: p });
  if (Math.abs(nieuw - p) / p > 0.02) {
    assert.deepEqual([r1.status, r1.json.code, r1.json.prijs], [409, 'koers_veranderd', nieuw]);
    const r2 = await handel(id, { fonds: 'WBG', kant: 'verkoop', alles: true, prijs_gezien: r1.json.prijs });
    assert.equal(r2.status, 200, r2.tekst);
  } else assert.equal(r1.status, 200, r1.tekst);
  assert.equal((await vraag('/api/markt/mijn', { id })).json.posities.length, 0);
  assert.deepEqual((await tegoed.afstem(db, id)).verschillen, []);
});

test('kosten zitten in het verschil: meteen terugverkopen levert minder op; aandelen 0,5% en munten 1% per kant', async () => {
  const id = await account({ bank: 2e7 });
  for (const [fonds, k] of [['CDT', 0.005], ['ODC', 0.01]]) {
    const p = (await prijsNu(id))[fonds];
    const koop = await handel(id, { fonds, kant: 'koop', bedrag: 1000000, prijs_gezien: p });
    assert.equal(koop.status, 200, koop.tekst);
    const verkoop = await handel(id, { fonds, kant: 'verkoop', aantal: koop.json.handel.aantal, prijs_gezien: p });
    assert.equal(verkoop.status, 200, verkoop.tekst);
    const verlies = 1000000 - verkoop.json.handel.bedrag;
    const verwacht = 1000000 * (1 - (1 - k) / (1 + k));
    assert.ok(Math.abs(verlies - verwacht) <= 2, `${fonds}: verlies ${verlies}, verwacht ${verwacht}`);
  }
  // geen handel in een index of zonder geld
  const vg = await handel(id, { fonds: 'VG_MAAS', kant: 'koop', bedrag: 100000, prijs_gezien: (await prijsNu(id)).VG_MAAS });
  assert.deepEqual([vg.status, vg.json.code], [400, 'geen_handel']);
  const arm = await account({ bank: 1000 });
  const te = await handel(arm, { fonds: 'OBL', kant: 'koop', bedrag: 100000, prijs_gezien: (await prijsNu(arm)).OBL });
  assert.deepEqual([te.status, te.json.code], [409, 'te_weinig']);
});

test('plafonds per rang gelijk voor iedereen; rang te laag; dicht in de cel', async () => {
  const id = await account({ xp: INBREKER_XP, bank: 5e8 });  // Inbreker: rang 5
  const I = E.I(5);
  const p = await prijsNu(id);
  const teVeel = await handel(id, { fonds: 'OBL', kant: 'koop', bedrag: Math.round(5 * I) + 100, prijs_gezien: p.OBL });
  assert.deepEqual([teVeel.status, teVeel.json.code], [409, 'plafond_product']);
  for (const f of ['OBL', 'WBG', 'LLE', 'MOS']) {
    const r = await handel(id, { fonds: f, kant: 'koop', bedrag: Math.floor(4.9 * I), prijs_gezien: p[f] });
    assert.equal(r.status, 200, r.tekst);
  }
  const totaal = await handel(id, { fonds: 'CDT', kant: 'koop', bedrag: Math.floor(1 * I), prijs_gezien: p.CDT });
  assert.deepEqual([totaal.status, totaal.json.code], [409, 'plafond_totaal']);
  // GVF (vastgoed) pas vanaf Boef
  const gvf = await handel(id, { fonds: 'GVF', kant: 'koop', bedrag: 100000, prijs_gezien: p.GVF });
  assert.deepEqual([gvf.status, gvf.json.code], [403, 'rang_te_laag']);
  // in de cel kan het niet
  const cel = await account({ bank: 1e7 });
  await opdracht.voer(db, { accountId: cel, sleutel: null, route: 'test/cel', nu: klok }, async o => {
    const st = await bron.laad(o.c, cel, o.nu);
    st.cel = { tot: klok + UUR, sinds: klok, reden: 'test' };
    await bron.bewaar(o.c, cel, st, o.nu);
  });
  const c = await handel(cel, { fonds: 'OBL', kant: 'koop', bedrag: 100000, prijs_gezien: p.OBL });
  assert.deepEqual([c.status, c.json.code], [409, 'in_cel']);
});

test('dividend als geld naar de bank na 20% bronheffing, één keer per dag; splitsing houdt de waarde gelijk', async () => {
  const id = await account({ bank: 2e7 });
  const p = await prijsNu(id);
  const r = await handel(id, { fonds: 'OBL', kant: 'koop', bedrag: 1000000, prijs_gezien: p.OBL });
  assert.equal(r.status, 200, r.tekst);
  const wissel = TIJD.volgendeWissel(klok);
  klok = wissel + 5 * MIN;
  const t = await tik();
  assert.ok(t.dividend >= 1);
  const div = await db.q("SELECT bedrag, ref FROM grootboek WHERE account_id = ? AND soort = 'dividend'", [id]);
  assert.equal(div.length, 1);
  assert.equal(div[0].ref, 'div:' + TIJD.dag(wissel));
  const waarde = Number(markt.waardeCent(markt.e8(r.json.handel.aantal), markt.p4((await db.q(
    "SELECT prijs FROM markt_koers WHERE fonds_id = 'OBL' AND res = '1d' AND t = ?", [new Date(wissel)]))[0].prijs)));
  assert.equal(Number(div[0].bedrag), Math.floor(waarde * 0.001 * 0.8));
  // nog een keer dezelfde dag uitkeren doet niets
  await markt.keerDividendUit(db, { dag: TIJD.dag(wissel), prijzen: { OBL: 100 } }, klok);
  assert.equal((await db.q("SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ? AND soort = 'dividend'", [id]))[0].n, 1);

  // splitsing: zet CDT net onder 10× de start; de volgende tik splitst 10:1 (stukken × 10, prijs ÷ 10)
  const koop = await handel(id, { fonds: 'CDT', kant: 'koop', bedrag: 500000, prijs_gezien: (await prijsNu(id)).CDT });
  assert.equal(koop.status, 200, koop.tekst);
  const voor = (await vraag('/api/markt/mijn', { id })).json.posities.find(x => x.fonds === 'CDT');
  const st = JSON.parse((await db.q("SELECT staat FROM markt_staat WHERE fonds_id = 'CDT'"))[0].staat);
  const doel = Math.log(10.5) - st.d;
  const factor = Math.exp(doel - st.f);
  st.f = doel;
  await db.q("UPDATE markt_staat SET staat = ?, prijs = ? WHERE fonds_id = 'CDT'", [JSON.stringify(st), (60 * 10.5).toFixed(4)]);
  // de positie met de verhoogde koers als uitgangspunt
  klok += MIN; await tik();
  const na = (await vraag('/api/markt/mijn', { id })).json.posities.find(x => x.fonds === 'CDT');
  assert.equal(markt.e8(na.aantal), markt.e8(voor.aantal) * 10n);
  assert.ok(na.prijs < 60 * 2, 'prijs na splitsing ' + na.prijs);
  assert.ok(Math.abs(na.waarde / (voor.waarde * factor) - 1) < 0.1, 'waarde blijft (op de beweging van één tik na) gelijk');
  const bericht = await vraag('/api/markt', { id });
  assert.ok(bericht.json.nieuws.some(n => n.fonds === 'CDT' && n.kop.includes('tien stukken')));
  assert.deepEqual((await tegoed.afstem(db, id)).verschillen, []);
});

test('rem: hooguit 30 orders per minuut per speler', async () => {
  const id = await account({ bank: 1e6 });
  let rem = 0;
  for (let i = 0; i < 32; i++) {
    const r = await handel(id, { fonds: 'XXX', kant: 'koop', bedrag: 100, prijs_gezien: 1 });
    if (r.status === 429) rem++;
  }
  assert.equal(rem, 2);
});

test('index voor panden en auto’s; stilstand inhalen tot 7 dagen; koersen terugkijken 1 dag voor gratis', async () => {
  const i = await markt.index(db, 'VG_MAAS');
  assert.ok(i > 0.5 && i < 2, 'index ' + i);
  assert.equal(await markt.index(db, 'BESTAATNIET'), 1);
  klok += 9 * DAG;
  const t = await markt.tik(db, klok, { toeval: zaadToeval(3) });
  assert.equal(t.stappen, 7 * 24 * 60);
  const id = await account();
  const k = await vraag('/api/markt/OBL?res=15m', { id });
  assert.equal(k.status, 200);
  assert.ok(k.json.punten.length > 0);
  assert.ok(k.json.punten[0][0] >= klok - DAG, 'gratis kijkt 1 dag terug');
  const oud = await db.q("SELECT COUNT(*) AS n, MIN(t) AS t FROM markt_koers WHERE res = '1m' AND t < ?", [new Date(klok - 48 * UUR - MIN)]);
  assert.equal(Number(oud[0].n), 0, '1m-koersen ouder dan 48 uur zijn weg ' + oud[0].t + ' ' + new Date(klok).toISOString());
});
