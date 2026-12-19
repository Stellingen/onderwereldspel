'use strict';
// M2-10 auto's stelen: rang, wachttijd ×L, dagplafond voor iedereen gelijk, garage, kans en cel, een gestolen auto als
// bezit-rij die de heler van server/routes/bezit.js gewoon verkoopt, één boeking per opdracht en niets via een ander
// account. Eigen app op poort 3423 met een eigen tijdelijke database. Na elke test klopt het grootboek.

const LID = require('../../gedeeld/regels/lid');
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const E = require('../../gedeeld/regels/eenheden');
const RANG = require('../../gedeeld/regels/rangen');
const AUTOS = require('../../gedeeld/data/autos');
const MG = require('../../gedeeld/mg/tabel');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const { geefLid } = require('../hulp/lid');
const autos = require('../../server/routes/autos');
const bezit = require('../../server/routes/bezit');
const opdracht = require('../../server/lib/opdracht');
const tegoed = require('../../server/lib/tegoed');
const bron = require('../../server/lib/bron');

const { AUTO } = autos;
const POORT = Number(process.env.OW_AUTOS_POORT) || 3423;
const URL = `http://127.0.0.1:${POORT}`;
const S = 1000, MIN = 60 * S, UUR = 60 * MIN;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

let tdb, db, server, nr = 0;
let klok = Date.UTC(2026, 11, 10, 6, 0, 0);            // 07:00 in Amsterdam
const worpen = [];
const zaad = MG.rng(3);
const ctx = { log: maakLog({ stil: true }), klok: () => klok, config: { productie: false, test: true },
  worp: () => (worpen.length ? worpen.shift() : zaad()) };
const koekje = new Map();

async function account({ tier = 0, rang = 3, zwart = 0 } = {}) {
  nr++;
  const naam = `au_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren: '2000-03-01', voorwaarden_versie: 1, tier, gemaakt_op: new Date(klok - 7 * 24 * UUR) }]);
  const id = r.insertId;
  await geefLid(db, id, tier);                            // lidmaatschap uit lid_periode (lib/lid.js)
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  await db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [sid, id]);
  await db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
  koekje.set(id, 'ow=' + token);
  if (rang > 0) await server_(id, o => o.boek('xp', RANG.RANGEN[rang].xp, 'start'));
  if (zwart > 0) await server_(id, o => o.boek('zwart', zwart, 'start'));
  return id;
}
const server_ = (id, fn) => opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/autos', nu: klok }, fn);

async function vraag(pad, { id, body } = {}) {
  const headers = {};
  if (id) headers.cookie = koekje.get(id);
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(URL + pad, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, json: await r.json() };
}
const stelen = (id, extra = {}) => vraag('/api/autos/stelen', { id, body: Object.assign({ opdracht: ulid() }, extra) });
const autosVan = id => db.q("SELECT * FROM bezit WHERE account_id = ? AND soort = 'auto'", [id]);
const leesData = x => (typeof x === 'string' ? JSON.parse(x) : x);

test.before(async () => {
  tdb = await tijdelijkeDb('autos');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 6 });
  ctx.db = db;
  const app = express();
  autos(app, ctx);
  bezit(app, ctx);
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(ctx.log));
  await new Promise((ja, nee) => { server = app.listen(POORT, '127.0.0.1', ja).on('error', nee); });
});
test.afterEach(async () => {
  worpen.length = 0;
  const a = await tegoed.afstem(db);
  assert.equal(a.ok, true, 'grootboek en tegoed kloppen: ' + JSON.stringify(a.verschillen));
});
test.after(async () => {
  if (server) await new Promise(r => server.close(r));
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

test('pas vanaf rang 3; zonder account 401; zonder sleutel 400', async () => {
  assert.equal((await vraag('/api/autos')).status, 401);
  const laag = await account({ rang: 2 });
  const r = await stelen(laag);
  assert.deepEqual([r.status, r.json.code], [403, 'rang_te_laag']);
  const id = await account();
  const z = await vraag('/api/autos/stelen', { id, body: {} });
  assert.deepEqual([z.status, z.json.code], [400, 'opdracht_ontbreekt']);
  assert.equal(Number((await db.q('SELECT COUNT(*) AS n FROM auto_poging'))[0].n), 0);
});

test('geslaagd: een gestolen auto in bezit, geen energie, wachttijd ×L; de heler van bezit verkoopt hem', async () => {
  const id = await account({ rang: 5 });
  const voor = await bron.bekijk(db, id, klok);
  worpen.push(0.01, 0.0, 0.5);                         // gelukt, hoogste open klasse, midden van de spreiding
  const a = await stelen(id);
  assert.equal(a.status, 200);
  const u = a.json.uitslag;
  assert.equal(u.gelukt, true);
  assert.equal(u.auto.klasse, 'midden');
  const doel = AUTO.DOEL_W * E.W(5) / AUTOS.A.HELER;
  assert.ok(u.auto.waarde <= doel && u.auto.waarde > doel * 0.99, `waarde ${u.auto.waarde} rond ${doel}`);
  assert.equal(u.wachtTot, klok + 5 * MIN);
  assert.equal((await bron.bekijk(db, id, klok)).energie.w, voor.energie.w, 'geen energie');
  const rij = (await autosVan(id))[0];
  assert.equal(rij.ref, 'midden');
  assert.equal(Number(rij.inleg), AUTOS.klasse('midden').basis);
  const d = leesData(rij.data);
  assert.equal(d.gestolen, true);
  assert.equal(d.staat, u.auto.staat);
  // binnen de wachttijd: 429, geen poging geteld
  klok += 5 * MIN - 1;
  assert.deepEqual([(await stelen(id)).status], [429]);
  assert.equal(a.json.vandaag, 1);
  // particulier mag niet (geen papieren), de heler wel: 70% zwart
  const p = await vraag('/api/bezit/auto/verkoop', { id, body: { id: Number(rij.id), via: 'particulier', opdracht: ulid() } });
  assert.equal(p.json.code, 'witwassen');
  const h = await vraag('/api/bezit/auto/verkoop', { id, body: { id: Number(rij.id), via: 'heler', opdracht: ulid() } });
  assert.equal(h.status, 200);
  const zw = (await tegoed.lees(db, id)).zwart;
  assert.equal(zw, h.json.verkocht.bedrag);
  assert.ok(Math.abs(zw - AUTOS.afzet(u.auto.waarde, 'heler')) <= 2, 'heler 70% van de waarde (5 minuten afschrijving)');
  // High roller wacht ÷ 1,4 (de lijn, L1)
  klok += 10 * MIN;
  const hr = await account({ tier: 2, rang: 3 });
  worpen.push(0.01, 0.0, 0.5);
  const b = await stelen(hr);
  assert.equal(b.json.uitslag.wachtTot, klok + Math.round(5 * MIN * LID.L.hr));
});

test('de waarde blijft binnen het doel, ook met Rijden 25, op elke rang', () => {
  const r = MG.rng(9);
  for (let rang = 3; rang < 20; rang++) {
    for (let i = 0; i < 200; i++) {
      const rijden = Math.floor(r() * 26);
      const idx = 0.7 + r() * 0.6;
      const a = autos.trek(rang, rijden, () => idx, r);
      const max = AUTO.DOEL_W * E.W(rang) / AUTOS.A.HELER * AUTO.SPREIDING[1] * (1 + AUTO.RIJDEN_WAARDE * 25);
      assert.ok(a.waarde <= max + 1, `rang ${rang}: ${a.waarde} > ${max}`);
      assert.ok(a.klasse.rang <= rang);
      assert.ok(a.staat > 0 && a.staat <= 1);
    }
  }
});

test('mislukt en opgepakt: hitte, cel en beslag; daarna in de cel geen poging', async () => {
  klok = Date.UTC(2026, 11, 11, 6, 0, 0);
  const id = await account({ rang: 4, zwart: 10000 });
  worpen.push(0.99, 0.01);                             // mislukt, opgepakt
  const a = await stelen(id);
  assert.equal(a.json.uitslag.gelukt, false);
  assert.equal(a.json.uitslag.opgepakt, true);
  assert.equal(a.json.uitslag.cel.beslag, 500);
  assert.equal((await autosVan(id)).length, 0);
  assert.equal(Math.round((await bron.bekijk(db, id, klok)).hitte.w), AUTO.HITTE_MISLUKT);
  klok += 5 * MIN;
  const b = await stelen(id);
  assert.deepEqual([b.status, b.json.code], [409, 'in_cel']);
});

test('hooguit 12 pogingen per speldag, voor gratis en High roller gelijk; volle garage telt niet', async () => {
  klok = Date.UTC(2026, 11, 12, 4, 0, 0);              // 05:00
  for (const tier of [0, 2]) {
    const id = await account({ tier, rang: 3 });
    let t = klok;
    for (let i = 0; i < AUTO.PER_DAG; i++) {
      worpen.push(0.99, 0.99);                         // mislukt, niet opgepakt
      const r = await vraag('/api/autos/stelen', { id, body: { opdracht: ulid() } });
      assert.equal(r.status, 200, `poging ${i + 1}`);
      klok += 6 * MIN;
    }
    const te = await stelen(id);
    assert.deepEqual([te.status, te.json.code], [409, 'plafond']);
    klok = t;
  }
  // garage vol (gratis 4): geweigerd zonder dat de poging telt
  klok = Date.UTC(2026, 11, 13, 4, 0, 0);
  const g = await account({ rang: 3 });
  for (let i = 0; i < 4; i++) {
    await db.q("INSERT INTO bezit (account_id, soort, ref, inleg, sinds, data) VALUES (?, 'auto', 'brik', 200000, ?, ?)",
      [g, new Date(klok), JSON.stringify({ staat: 1, gestolen: false })]);
  }
  const v = await stelen(g);
  assert.deepEqual([v.status, v.json.code], [409, 'garage_vol']);
  assert.equal((await vraag('/api/autos', { id: g })).json.vandaag, 0);
});

test('dezelfde opdracht twee keer: één poging; niets via een ander account', async () => {
  klok = Date.UTC(2026, 11, 14, 6, 0, 0);
  const a = await account({ rang: 3 });
  const b = await account({ rang: 3 });
  const body = { opdracht: ulid() };
  worpen.push(0.01, 0.0, 0.5);
  const r = await Promise.all([vraag('/api/autos/stelen', { id: a, body }), vraag('/api/autos/stelen', { id: a, body })]);
  assert.deepEqual(r[0].json, r[1].json);
  assert.equal((await autosVan(a)).length, 1);
  assert.equal(Number((await db.q('SELECT COUNT(*) AS n FROM auto_poging WHERE account_id = ?', [a]))[0].n), 1);
  // b kan de auto van a niet verkopen, en velden die b noemen doen niets
  const car = (await autosVan(a))[0];
  const h = await vraag('/api/bezit/auto/verkoop', { id: b, body: { id: Number(car.id), via: 'heler', opdracht: ulid() } });
  assert.equal(h.status, 404);
  klok += 6 * MIN;
  worpen.push(0.01, 0.0, 0.5);
  const v = await stelen(a, { naar: b, account: b, voor: b });
  assert.deepEqual([v.status, v.json.code], [400, 'onbekend_veld'], 'een veld dat de route niet kent: 400 (lib/velden.js)');
  assert.equal((await autosVan(b)).length, 0);
  assert.equal((await autosVan(a)).length, 1);
  assert.equal(Number((await db.q('SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ? AND soort <> ?', [b, 'start']))[0].n), 0);
});
