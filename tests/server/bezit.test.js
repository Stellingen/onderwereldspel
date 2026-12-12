'use strict';
// M2-03: bezit op de server (routes/bezit.js, gedeeld/data/{zaken,panden,woningen,autos}.js).
// Eigen kleine app op poort 3281 met een eigen tijdelijke database (ow_bezit_...). De klok van de server is een getal dat
// de test verzet; wat de browser over tijd meestuurt, telt niet. Na elke test klopt het grootboek tot op de cent met het
// tegoed (tegoed.afstem).

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const E = require('../../gedeeld/regels/eenheden');
const RANG = require('../../gedeeld/regels/rangen');
const LID = require('../../gedeeld/regels/lid');
const T = require('../../gedeeld/regels/tijden');
const ZAKEN = require('../../gedeeld/data/zaken');
const PANDEN = require('../../gedeeld/data/panden');
const WONINGEN = require('../../gedeeld/data/woningen');
const AUTOS = require('../../gedeeld/data/autos');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const bezit = require('../../server/routes/bezit');
const opdracht = require('../../server/lib/opdracht');
const tegoed = require('../../server/lib/tegoed');

const POORT = 3281;
const URL = `http://127.0.0.1:${POORT}`;
const S = 1000, MIN = 60 * S, UUR = 60 * MIN, DAG = 24 * UUR;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

let tdb, db, server, nr = 0;
const BEGIN = Date.UTC(2026, 11, 10, 6, 0, 0);     // 10 december 2026, 07:00 Amsterdam
let klok = BEGIN;
let worp = 0.99;
const ctx = { log: maakLog({ stil: true }), klok: () => klok, worp: () => worp, config: { productie: false, test: true } };
const koekje = new Map();
const TIER = { gratis: 0, vip: 1, hr: 2 };

const geef = (id, munt, bedrag) => opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/bezit', nu: klok }, o => o.boek(munt, bedrag, 'start'));

async function account({ tier = 'gratis', rang = 19, bank = 1e12, zwart = 0 } = {}) {
  nr++;
  const naam = `bz_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren: '1990-03-01', voorwaarden_versie: 1, tier: TIER[tier], gemaakt_op: new Date(klok - 30 * DAG) }]);
  const id = r.insertId;
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  await db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [sid, id]);
  await db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
  koekje.set(id, 'ow=' + token);
  if (rang) await geef(id, 'xp', RANG.RANGEN[rang].xp);
  if (bank) await geef(id, 'bank', bank);
  if (zwart) await geef(id, 'zwart', zwart);
  return id;
}

async function vraag(pad, { id, body, kop = {} } = {}) {
  const headers = Object.assign({}, kop);
  if (id) headers.cookie = koekje.get(id);
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(URL + pad, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, json: await r.json() };
}
const post = (pad, id, body = {}) => vraag(pad, { id, body: Object.assign({ opdracht: ulid() }, body) });
const regels = (id, soort) => db.q('SELECT munt, bedrag FROM grootboek WHERE account_id = ? AND soort = ? ORDER BY id', [id, soort]);
const som = async (id, soort) => (await regels(id, soort)).reduce((s, r) => s + Number(r.bedrag), 0);
const bank = async id => (await tegoed.lees(db, id)).bank;

test.before(async () => {
  tdb = await tijdelijkeDb('bezit');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 6 });
  ctx.db = db;
  const app = express();
  bezit(app, ctx);
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(ctx.log));
  await new Promise((ja, nee) => { server = app.listen(POORT, '127.0.0.1', ja).on('error', nee); });
});
test.afterEach(async () => {
  // grootboek tot op de cent gelijk aan het tegoed, voor alle accounts
  const a = await tegoed.afstem(db);
  assert.ok(a.ok, JSON.stringify(a.verschillen));
  klok = BEGIN;
  worp = 0.99;
});
test.after(async () => {
  if (server) await new Promise(r => server.close(r));
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

// ontwerp 01 §9.8, de tabel: prijs en netto van niveau 1 tot 3, afgerond op twee cijfers (dus binnen 5%)
const TABEL = {
  fietsenmaker: [34000, 4200, 51000, 6300, 101000, 8500], kapper: [42000, 5300, 63000, 7900, 127000, 11000],
  snackbar: [51000, 6300, 76000, 9500, 152000, 13000], wasserette: [74000, 7700, 111000, 12000, 223000, 15000],
  belwinkel: [93000, 9700, 139000, 15000, 278000, 19000], nagelstudio: [111000, 12000, 167000, 17000, 334000, 23000],
  autowas: [163000, 15000, 245000, 22000, 489000, 29000], cafe: [204000, 18000, 306000, 27000, 612000, 36000],
  kleding: [245000, 22000, 367000, 33000, 734000, 44000], nachtclub: [358000, 28000, 538000, 42000, 1075000, 56000],
  garage: [448000, 35000, 672000, 53000, 1344000, 70000], bouw: [538000, 42000, 806000, 63000, 1613000, 84000],
  transport: [787000, 55000, 1181000, 82000, 2362000, 109000], hotel: [984000, 68000, 1477000, 103000, 2953000, 137000],
  jachthaven: [1181000, 82000, 1772000, 123000, 3544000, 164000], overslag: [1730000, 108000, 2595000, 162000, 5190000, 216000],
  casino: [2163000, 135000, 3244000, 203000, 6488000, 270000], rederij: [2595000, 162000, 3893000, 243000, 7785000, 324000]
};

test('alle 18 zaken verdienen zich terug binnen TERUG_EERST tot TERUG_LAATST dagen (M2-25: 16 tot 32) en volgen de prijzen van ontwerp 01', () => {
  assert.equal(ZAKEN.ZAKEN.length, 18);
  assert.equal(ZAKEN.Z.MAX, 9);
  const rangVanRij = [2, 5, 8, 11, 14, 17];
  for (const z of ZAKEN.ZAKEN) {
    const factor = [1, 1.25, 1.5][ZAKEN.ZAKEN.filter(x => x.rij === z.rij).indexOf(z)];
    assert.equal(z.rang, rangVanRij[z.rij - 1], z.id);
    assert.equal(z.prijs, Math.round(2 * E.I(z.rang) * factor), z.id);
    const n1 = ZAKEN.netto(z, 1);
    assert.ok(Number.isSafeInteger(z.prijs) && Number.isSafeInteger(n1), z.id);
    const terug = z.prijs / n1;
    const Z = ZAKEN.Z, stapD = (Z.TERUG_LAATST - Z.TERUG_EERST) / 5;
    assert.ok(terug >= Z.TERUG_EERST - 1e-3 && terug <= Z.TERUG_LAATST + 1e-3, `${z.id}: ${terug} dagen`);
    // rij 1 precies TERUG_EERST, rij 6 precies TERUG_LAATST, daartussen oplopend
    assert.ok(Math.abs(terug - (Z.TERUG_EERST + stapD * (z.rij - 1))) < 0.01, `${z.id}: ${terug}`);
    const t = TABEL[z.id];
    const dicht = (ex, ont, wat) => assert.ok(Math.abs(ex / 100 - ont) / ont <= 0.05, `${z.id} ${wat}: ${ex / 100} tegen ${ont}`);
    // de prijs volgt ontwerp 01; netto en verbouwen zijn in M2-25 bijgesteld (balanspoort, FEITEN §13)
    dicht(z.prijs, t[0], 'prijs'); dicht(n1, t[1] * 8 / Z.TERUG_EERST * (8 + 1.6 * (z.rij - 1)) / 8 * Z.TERUG_EERST / (Z.TERUG_EERST + stapD * (z.rij - 1)), 'netto 1');
    assert.equal(ZAKEN.verbouwPrijs(z, 2), Math.round(z.prijs * Z.VERBOUW_PRIJS[1]), 'prijs 2');
    assert.equal(ZAKEN.verbouwPrijs(z, 3), Math.round(z.prijs * Z.VERBOUW_PRIJS[2]), 'prijs 3');
    assert.ok(Math.abs(ZAKEN.netto(z, 2) - n1 * Z.NETTO_NIVEAU[1]) <= 1 && Math.abs(ZAKEN.netto(z, 3) - n1 * Z.NETTO_NIVEAU[2]) <= 1, 'netto 2 en 3');
    assert.equal(ZAKEN.witwasCapaciteit(z, 1), Math.floor(1.5 * n1));
  }
  // de andere tabellen: 8 panden met max 5, 8 woningen plus penthouse, 6 autoklassen
  assert.equal(PANDEN.PANDEN.length, 8);
  assert.equal(PANDEN.P.MAX, 5);
  assert.equal(PANDEN.nettoPerDag(1000000), 5600);
  assert.equal(WONINGEN.WONINGEN.filter(w => !w.tier).length, 8);
  assert.equal(AUTOS.KLASSEN.length, 6);
});

test('opbrengst loopt op de klok van de server: een dag weg is precies gelijk aan elk uur ophalen, voor elk lidmaatschap', async () => {
  const elkUur = await account();
  const weg = await account();
  const vip = await account({ tier: 'vip' });
  const hr = await account({ tier: 'hr' });
  for (const id of [elkUur, weg, vip, hr]) {
    const k = await post('/api/bezit/zaak/koop', id, { zaak: 'snackbar' });
    assert.equal(k.status, 200, JSON.stringify(k.json));
  }
  const z = ZAKEN.zaak('snackbar');
  // de browser beweert dat het een week later is: dat telt nergens
  const vals = { 'x-ow-tijd': String(klok + 7 * DAG) };
  const g = await vraag('/api/bezit', { id: weg, kop: vals });
  assert.equal(g.json.zaken.lijst.find(x => x.id === 'snackbar').kas, 0);

  for (let u = 1; u <= 24; u++) {
    klok = BEGIN + u * UUR;
    const h = await post('/api/bezit/ophalen', elkUur);
    assert.equal(h.status, 200);
  }
  klok = BEGIN + DAG;
  for (const id of [weg, vip, hr]) assert.equal((await post('/api/bezit/ophalen', id)).status, 200);
  const netto = ZAKEN.netto(z, 1);
  assert.equal(await som(elkUur, 'zaak_kas'), netto);
  assert.equal(await som(weg, 'zaak_kas'), netto);
  assert.equal(await som(vip, 'zaak_kas'), netto);
  assert.equal(await som(hr, 'zaak_kas'), netto);
  assert.equal((await regels(elkUur, 'zaak_kas')).length, 24);
  // nog eens ophalen op hetzelfde moment geeft niets
  await post('/api/bezit/ophalen', weg);
  assert.equal(await som(weg, 'zaak_kas'), netto);
  // drie dagen weg: drie keer het netto; kas vol is alleen een melding
  klok = BEGIN + 4 * DAG;
  const b = await vraag('/api/bezit', { id: weg });
  const s = b.json.zaken.lijst.find(x => x.id === 'snackbar');
  assert.equal(s.kas, 3 * netto);
  assert.equal(s.kasVol, true);
  assert.equal(b.json.zaken.kasVolUur, LID.kasVolUur.gratis);
});

test('een tiende zaak wordt geweigerd; elke zaak één keer; rang en geld worden gecontroleerd', async () => {
  const id = await account();
  const ids = ZAKEN.ZAKEN.map(z => z.id);
  for (const z of ids.slice(0, 9)) assert.equal((await post('/api/bezit/zaak/koop', id, { zaak: z })).status, 200, z);
  const tiende = await post('/api/bezit/zaak/koop', id, { zaak: ids[9] });
  assert.deepEqual([tiende.status, tiende.json.code], [409, 'max']);
  const dubbel = await post('/api/bezit/zaak/koop', id, { zaak: ids[0] });
  assert.deepEqual([dubbel.status, dubbel.json.code], [409, 'al_van_jou']);
  assert.equal((await db.q("SELECT COUNT(*) AS n FROM bezit WHERE account_id = ? AND soort = 'zaak'", [id]))[0].n, 9);
  // ook voor High roller is 9 het maximum
  const hr = await account({ tier: 'hr' });
  for (const z of ids.slice(0, 9)) await post('/api/bezit/zaak/koop', hr, { zaak: z });
  assert.equal((await post('/api/bezit/zaak/koop', hr, { zaak: ids[17] })).json.code, 'max');

  const laag = await account({ rang: 4 });
  assert.equal((await post('/api/bezit/zaak/koop', laag, { zaak: 'wasserette' })).json.code, 'rang_te_laag');
  assert.equal((await post('/api/bezit/zaak/koop', laag, { zaak: 'fietsenmaker' })).status, 200);
  const arm = await account({ bank: 1000 });
  assert.equal((await post('/api/bezit/zaak/koop', arm, { zaak: 'fietsenmaker' })).json.code, 'te_weinig');
  assert.equal((await post('/api/bezit/zaak/koop', arm, { zaak: 'onbekend' })).status, 400);
  // zelfde opdracht twee keer: één aankoop
  const sleutel = ulid();
  const a = await vraag('/api/bezit/zaak/koop', { id: laag, body: { zaak: 'kapper', opdracht: sleutel } });
  const b = await vraag('/api/bezit/zaak/koop', { id: laag, body: { zaak: 'kapper', opdracht: sleutel } });
  assert.equal(a.status, 200);
  assert.deepEqual(b.json, a.json);
  assert.equal((await regels(laag, 'zaak_koop')).length, 2);
});

test('verbouwen telt pas na de bouwtijd; verkopen geeft de kas en 60% van de inleg', async () => {
  const id = await account();
  const z = ZAKEN.zaak('fietsenmaker');
  await post('/api/bezit/zaak/koop', id, { zaak: z.id });
  const v = await post('/api/bezit/zaak/verbouw', id, { zaak: z.id });
  assert.equal(v.status, 200, JSON.stringify(v.json));
  const bouw = T.duur('zaakBouwen2', 'gratis') * S;
  assert.equal(v.json.verbouw.klaar, BEGIN + bouw);
  assert.equal((await post('/api/bezit/zaak/verbouw', id, { zaak: z.id })).json.code, 'bezig');
  klok = BEGIN + DAG;
  const verwacht = ZAKEN.opbrengst(ZAKEN.netto(z, 1), BEGIN, BEGIN + bouw) + ZAKEN.opbrengst(ZAKEN.netto(z, 2), BEGIN + bouw, BEGIN + DAG);
  const g = await vraag('/api/bezit', { id });
  const s = g.json.zaken.lijst.find(x => x.id === z.id);
  assert.equal(s.niveau, 2);
  assert.equal(s.kas, verwacht);
  const inleg = z.prijs + ZAKEN.verbouwPrijs(z, 2);
  const verkoop = await post('/api/bezit/zaak/verkoop', id, { zaak: z.id });
  assert.equal(verkoop.status, 200);
  assert.deepEqual(verkoop.json.verkocht, { zaak: z.id, kas: verwacht, terug: Math.floor(inleg * 0.6) });
  assert.equal(await som(id, 'zaak_kas'), verwacht);
});

test('panden: 4% overdracht, huur op de klok, verkopen pas na 72 uur, hooguit 5', async () => {
  const id = await account();
  const p = PANDEN.pand('garagebox');
  const b0 = await bank(id);
  const k = await post('/api/bezit/pand/koop', id, { pand: p.id });
  assert.equal(k.status, 200, JSON.stringify(k.json));
  assert.equal(b0 - await bank(id), p.basis + Math.ceil(p.basis * 0.04));
  const pid = k.json.gekocht && k.json.panden.van[0].id;
  assert.equal((await post('/api/bezit/pand/verkoop', id, { id: pid })).json.code, 'te_vroeg');
  klok = BEGIN + 3 * DAG;
  const v = await post('/api/bezit/pand/verkoop', id, { id: pid });
  assert.equal(v.status, 200, JSON.stringify(v.json));
  assert.equal(v.json.verkocht.huur, 3 * PANDEN.nettoPerDag(p.basis));
  assert.equal(v.json.verkocht.terug, p.basis - Math.ceil(p.basis * 0.01));
  for (let i = 0; i < 5; i++) assert.equal((await post('/api/bezit/pand/koop', id, { pand: 'studio' })).status, 200);
  assert.equal((await post('/api/bezit/pand/koop', id, { pand: 'studio' })).json.code, 'max');
  const laag = await account({ rang: 5 });
  assert.equal((await post('/api/bezit/pand/koop', laag, { pand: 'garagebox' })).json.code, 'rang_te_laag');
});

test('woning huren en kopen, auto kopen en verkopen', async () => {
  const id = await account();
  const w = WONINGEN.woning('appartement');
  const b0 = await bank(id);
  assert.equal((await post('/api/bezit/woning', id, { woning: w.id, wijze: 'huur' })).status, 200);
  assert.equal(b0 - await bank(id), w.huur);
  assert.equal((await post('/api/bezit/woning', id, { woning: 'penthouse', wijze: 'koop' })).json.code, 'lid');
  const k = await post('/api/bezit/woning', id, { woning: 'villa', wijze: 'koop' });
  assert.equal(k.status, 200);
  assert.deepEqual(await bezit.woningEffect(db, id), WONINGEN.effect('villa'));
  // verhuizen uit een koopwoning: 95% terug
  const b1 = await bank(id);
  await post('/api/bezit/woning', id, { woning: 'brug' });
  assert.equal(await bank(id) - b1, WONINGEN.terug(WONINGEN.woning('villa')));

  const a = await post('/api/bezit/auto/koop', id, { klasse: 'sport' });
  assert.equal(a.status, 200);
  const auto = a.json.autos.van[0];
  assert.equal(auto.waarde, AUTOS.KLASSEN.find(x => x.id === 'sport').basis);
  klok = BEGIN + 10 * DAG;
  const z0 = (await tegoed.lees(db, id)).zwart;
  const h = await post('/api/bezit/auto/verkoop', id, { id: auto.id, via: 'heler' });
  assert.equal(h.status, 200);
  const waarde = Math.floor(AUTOS.KLASSEN.find(x => x.id === 'sport').basis * Math.pow(0.998, 10));
  assert.deepEqual(h.json.verkocht, { id: auto.id, via: 'heler', munt: 'zwart', bedrag: Math.floor(waarde * 0.7) });
  assert.equal((await tegoed.lees(db, id)).zwart - z0, Math.floor(waarde * 0.7));
  // garage vol: 4 voor gratis
  for (let i = 0; i < 4; i++) await post('/api/bezit/auto/koop', id, { klasse: 'brik' });
  assert.equal((await post('/api/bezit/auto/koop', id, { klasse: 'brik' })).json.code, 'garage_vol');
});

test('zonder sessie 401, zonder sleutel 400', async () => {
  assert.equal((await vraag('/api/bezit')).status, 401);
  const id = await account();
  const z = await vraag('/api/bezit/zaak/koop', { id, body: { zaak: 'snackbar' } });
  assert.deepEqual([z.status, z.json.code], [400, 'opdracht_ontbreekt']);
});
