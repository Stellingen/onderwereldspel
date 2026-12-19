'use strict';
// M1-25: de keuzes die bij justitie nog ontbraken (ontwerp 01 §7.1): onderduiken, en meewerken of omkopen bij een
// controle. De route draait in een eigen kleine app op poort 3266 met een eigen tijdelijke database (ow_juk_...). De klok
// van de server en de dobbelsteen (ctx.worp) zijn in deze test getallen die de test zelf zet.

const LID = require('../../gedeeld/regels/lid');
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const E = require('../../gedeeld/regels/eenheden');
const T = require('../../gedeeld/regels/tijden');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const { geefLid } = require('../hulp/lid');
const justitie = require('../../server/routes/justitie');
const opdracht = require('../../server/lib/opdracht');
const tegoed = require('../../server/lib/tegoed');
const bron = require('../../server/lib/bron');

const POORT = 3266;
const URL = `http://127.0.0.1:${POORT}`;
const S = 1000, MIN = 60 * S;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

let tdb, db, server, nr = 0;
let klok = Date.UTC(2026, 11, 10, 20, 0, 0);
let worp = 0.5;
const ctx = { log: maakLog({ stil: true }), klok: () => klok, worp: () => worp, config: { productie: false } };
const koekje = new Map();

async function account(tier = 0) {
  nr++;
  const naam = `jk_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren: '2000-03-01', voorwaarden_versie: 1, tier, gemaakt_op: new Date(klok - 7 * 24 * 3600 * S) }]);
  const id = r.insertId;
  await geefLid(db, id, tier);                            // lidmaatschap uit lid_periode (lib/lid.js)
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  await db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [sid, id]);
  await db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
  koekje.set(id, 'ow=' + token);
  // bron- en justitierij aanmaken
  await server_(id, async o => bron.bewaar(o.c, id, await bron.laad(o.c, id, o.nu), o.nu));
  return id;
}

const server_ = (id, fn) => opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/justitie', nu: klok }, fn);
const geef = (id, munt, bedrag) => server_(id, o => o.boek(munt, bedrag, 'start'));
const hitte = (id, h) => db.q('UPDATE bron SET hitte_w = ?, hitte_t = ? WHERE account_id = ?', [h, new Date(klok), id]);
const controle = id => server_(id, o => justitie.zetControle(o.c, id, o.nu));
const regels = (id, soort) => db.q('SELECT bedrag FROM grootboek WHERE account_id = ? AND soort = ?', [id, soort]);

async function vraag(pad, { id, body } = {}) {
  const headers = {};
  if (id) headers.cookie = koekje.get(id);
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(URL + pad, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, json: await r.json() };
}
const duik = (id, minuten, sleutel = ulid()) => vraag('/api/justitie/onderduiken', { id, body: { minuten, opdracht: sleutel } });
const kies = (id, keuze, sleutel = ulid()) => vraag('/api/justitie/controle', { id, body: { keuze, opdracht: sleutel } });

test.before(async () => {
  tdb = await tijdelijkeDb('juk');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 6 });
  ctx.db = db;
  const app = express();
  justitie(app, ctx);
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(ctx.log));
  await new Promise((ja, nee) => { server = app.listen(POORT, '127.0.0.1', ja).on('error', nee); });
});
test.after(async () => {
  if (server) await new Promise(r => server.close(r));
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

test('het overzicht noemt wat elke keuze nu kost, zodat de browser niets zelf uitrekent', async () => {
  const id = await account(1);                              // VIP
  await geef(id, 'zwart', 200000);
  await hitte(id, 70);                                      // ★★★
  const g = await vraag('/api/justitie', { id });
  assert.equal(g.status, 200);
  const j = g.json.justitie;
  assert.equal(j.cel_tot, null);
  assert.equal(j.ondergedoken, null);
  assert.equal(j.controle, null);
  assert.deepEqual(j.lid, { tier: 'vip', L: LID.L.vip });   // ÷ 1,2 (de lijn, L1)
  assert.equal(j.keuzes.hitteMinS, T.duur('hitte', 'vip'));
  assert.deepEqual(j.keuzes.onderduiken.map(x => x.minuten), [15, 30, 60, 120]);
  assert.deepEqual(j.keuzes.onderduiken[0], { minuten: 15, prijs: E.centen(15 * 0.2 * E.W(0)), hitte: Math.round(2 * 15 * 1.25) });
  assert.equal(j.keuzes.onderduiken[3].hitte, 70, 'nooit meer hitte eraf dan er is');
  assert.deepEqual(j.keuzes.omkopen, { prijs: 3 * E.W(0) * 9, kans: 1, sterren: 3 });
  assert.deepEqual(j.keuzes.meewerken, { boete: 10000, hitte: -10 });
});

test('onderduiken: zwart eraf, hitte eraf naar lidmaatschap, eindtijd in wacht; één opdracht is één boeking', async () => {
  const id = await account(2);                              // High roller: hitte −2 × 1,5 per minuut
  await geef(id, 'zwart', 100000);
  await hitte(id, 80);
  const sleutel = ulid();
  const a = await duik(id, 15, sleutel);
  const b = await duik(id, 15, sleutel);
  assert.equal(a.status, 200, JSON.stringify(a.json));
  assert.deepEqual(b.json, a.json);
  assert.deepEqual(a.json.betaald, { rekening: 'zwart', bedrag: 3000 });
  assert.deepEqual(a.json.ondergedoken, { tot: klok + 15 * MIN, minuten: 15, hitte: 45 });
  assert.equal(a.json.bronnen.hitte, 35);
  assert.equal(a.json.justitie.ondergedoken, klok + 15 * MIN);
  assert.equal(a.json.wacht.onderduiken, klok + 15 * MIN);
  assert.equal(a.json.tegoed.zwart, 97000);
  assert.equal((await regels(id, 'onderduiken')).length, 1);
  assert.equal(await justitie.ondergedoken(db, id, klok), klok + 15 * MIN);

  // al ondergedoken: 409 met de eindtijd; na afloop mag het weer
  const c = await duik(id, 30);
  assert.deepEqual([c.status, c.json.code, c.json.tot], [409, 'al_ondergedoken', klok + 15 * MIN]);
  klok += 15 * MIN;
  assert.equal(await justitie.ondergedoken(db, id, klok), 0);
  assert.equal((await vraag('/api/justitie', { id })).json.justitie.ondergedoken, null);
  assert.ok((await tegoed.afstem(db, id)).ok);
});

test('onderduiken weigert: zonder hitte, in de cel, zonder geld, met een vreemde duur', async () => {
  const id = await account(0);
  const geen = await duik(id, 15);
  assert.deepEqual([geen.status, geen.json.code], [409, 'geen_hitte']);
  await hitte(id, 30);
  const arm = await duik(id, 15);
  assert.deepEqual([arm.status, arm.json.code], [409, 'te_weinig']);
  const raar = await duik(id, 45);
  assert.deepEqual([raar.status, raar.json.code], [400, 'ongeldig']);
  await geef(id, 'zwart', 100000);
  await server_(id, async o => {
    const st = await bron.laad(o.c, id, o.nu);
    await bron.zetCel(o, st, { straf: 4, reden: 'test', beslag: false });
    await bron.bewaar(o.c, id, st, o.nu);
  });
  const cel = await duik(id, 15);
  assert.deepEqual([cel.status, cel.json.code], [409, 'in_cel']);
  assert.equal((await regels(id, 'onderduiken')).length, 0);
});

test('controle meewerken: 5% van het zwart in je zak, hitte −10, controle dicht', async () => {
  const id = await account(0);
  await geef(id, 'zwart', 123400);
  await geef(id, 'bank', 50000);
  await hitte(id, 45);
  const zonder = await kies(id, 'meewerken');
  assert.deepEqual([zonder.status, zonder.json.code], [409, 'geen_controle']);
  await controle(id);
  const g = await vraag('/api/justitie', { id });
  assert.deepEqual(g.json.justitie.controle, { tot: klok + 10 * MIN, sterren: 2 });
  const a = await kies(id, 'meewerken');
  assert.equal(a.status, 200, JSON.stringify(a.json));
  assert.deepEqual(a.json.controle, { keuze: 'meewerken', gelukt: true, betaald: 6170, hitte: -10, cel: null });
  assert.equal(a.json.tegoed.zwart, 123400 - 6170);
  assert.equal(a.json.tegoed.bank, 50000, 'de bank blijft buiten schot');
  assert.equal(a.json.bronnen.hitte, 35);
  assert.equal(a.json.justitie.controle, null);
  const nog = await kies(id, 'omkopen');
  assert.deepEqual([nog.status, nog.json.code], [409, 'geen_controle']);
});

test('omkopen tot drie sterren werkt altijd; daarboven 70%, mislukt is het geld weg en ga je mee', async () => {
  const id = await account(0);
  await geef(id, 'zwart', 1000000);
  await hitte(id, 65);                                      // ★★★
  await controle(id);
  worp = 0.99;                                              // de dobbelsteen doet er tot ★★★ niet toe
  const a = await kies(id, 'omkopen');
  assert.equal(a.status, 200, JSON.stringify(a.json));
  assert.deepEqual(a.json.controle, { keuze: 'omkopen', gelukt: true, betaald: 27000, kans: 1, hitte: 0, cel: null });
  assert.equal(a.json.bronnen.cel, null);

  await hitte(id, 85);                                      // ★★★★: 3 × W × 16, 70%
  await controle(id);
  worp = 0.5;
  const b = await kies(id, 'omkopen');
  assert.deepEqual(b.json.controle, { keuze: 'omkopen', gelukt: true, betaald: 48000, kans: 0.7, hitte: 0, cel: null });

  await hitte(id, 85);
  await controle(id);
  worp = 0.7;                                               // 0,7 is niet onder 0,7: mislukt
  const zwartVoor = (await tegoed.lees(db, id)).zwart;
  const c = await kies(id, 'omkopen');
  assert.equal(c.status, 200);
  assert.equal(c.json.controle.gelukt, false);
  assert.equal(c.json.controle.betaald, 48000);
  assert.ok(c.json.controle.cel && c.json.controle.cel.tot > klok, 'je gaat mee');
  assert.equal(c.json.controle.cel.beslag, Math.floor((zwartVoor - 48000) * 0.05));
  assert.equal(c.json.bronnen.cel.tot, c.json.controle.cel.tot);
  assert.equal(c.json.justitie.cel_tot, c.json.controle.cel.tot);
  assert.ok(c.json.justitie.arrestatie === klok);
  assert.equal((await regels(id, 'omkoop')).length, 3);
  assert.ok((await tegoed.afstem(db, id)).ok);
});

test('omkopen zonder genoeg zwart: 409, de controle blijft open', async () => {
  const id = await account(0);
  await geef(id, 'zwart', 1000);
  await hitte(id, 25);
  await controle(id);
  const a = await kies(id, 'omkopen');
  assert.deepEqual([a.status, a.json.code], [409, 'te_weinig']);
  assert.ok((await vraag('/api/justitie', { id })).json.justitie.controle);
  const r = await kies(id, 'vluchten');
  assert.deepEqual([r.status, r.json.code], [400, 'ongeldig']);
});

test('in de cel: het overzicht geeft het begin van de straf en de borg in dezelfde vorm als de opstart', async () => {
  const id = await account(0);
  await geef(id, 'bank', 100000);
  await server_(id, async o => {
    const st = await bron.laad(o.c, id, o.nu);
    await bron.zetCel(o, st, { straf: 10, reden: 'test', beslag: false });
    await bron.bewaar(o.c, id, st, o.nu);
  });
  klok += 2 * MIN;
  const g = await vraag('/api/justitie', { id });
  assert.equal(g.json.bronnen.cel.sinds, klok - 2 * MIN);
  assert.equal(g.json.justitie.cel_sinds, klok - 2 * MIN);
  assert.equal(g.json.justitie.cel_tot, g.json.bronnen.cel.tot);
  assert.equal(g.json.justitie.borg, g.json.bronnen.cel.borg.bank);
  assert.equal(g.json.justitie.arrestatie, klok - 2 * MIN);
});
