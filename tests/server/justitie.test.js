'use strict';
// M1-06: de route justitie (GET /api/justitie, POST /api/justitie/borg en /ziekenhuis) over HTTP. De route draait in een
// eigen kleine app op poort 3261 met een eigen tijdelijke database (ow_jus_...). Accounts en sessies maakt de test zelf
// rechtstreeks in de database (sha256 van het cookietoken, zoals mw/sessie.js); de route leest ze met mw/sessie.js. De
// klok van de server is in deze test een getal dat de test zelf verzet; wat de browser over tijd meestuurt, telt niet.

const LID = require('../../gedeeld/regels/lid');
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const E = require('../../gedeeld/regels/eenheden');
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

const POORT = 3261;
const URL = `http://127.0.0.1:${POORT}`;
const S = 1000, MIN = 60 * S;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

let tdb, db, server, nr = 0;
let klok = Date.UTC(2026, 11, 10, 20, 0, 0);
const ctx = { log: maakLog({ stil: true }), klok: () => klok, config: { productie: false } };

async function account(tier = 0) {
  nr++;
  const naam = `ju_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren: '2000-03-01', voorwaarden_versie: 1, tier, gemaakt_op: new Date(klok - 7 * 24 * 3600 * S) }]);
  const id = r.insertId;
  await geefLid(db, id, tier);                            // lidmaatschap uit lid_periode (lib/lid.js)
  // sessie van soort 'spel' en dit apparaat actief, zoals inloggen dat doet
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  await db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [sid, id]);
  await db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
  koekje.set(id, 'ow=' + token);
  return id;
}
const koekje = new Map();

// iets doen als de server zelf (startgeld, arrestatie), met de klok van de test
const server_ = (id, fn) => opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/justitie', nu: klok }, fn);
const geef = (id, munt, bedrag) => server_(id, o => o.boek(munt, bedrag, 'start'));
const opsluiten = (id, straf) => server_(id, async o => {
  const st = await bron.laad(o.c, id, o.nu);
  const uit = await bron.zetCel(o, st, { straf, reden: 'test', beslag: false });
  await bron.bewaar(o.c, id, st, o.nu);
  return uit;
});

async function vraag(pad, { id, body, kop = {} } = {}) {
  const headers = Object.assign({}, kop);
  if (id) headers.cookie = koekje.get(id);
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(URL + pad, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, kop: r.headers, json: await r.json() };
}

const regels = (id, soort) => db.q('SELECT bedrag, soort FROM grootboek WHERE account_id = ? AND soort = ?', [id, soort]);

test.before(async () => {
  tdb = await tijdelijkeDb('jus');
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

test('zonder account 401; zonder geldige opdrachtsleutel 400', async () => {
  assert.equal((await vraag('/api/justitie')).status, 401);
  const p = await vraag('/api/justitie/borg', { body: { opdracht: ulid() } });
  assert.equal(p.status, 401);
  assert.equal(p.json.code, 'niet_ingelogd');
  const id = await account();
  const z = await vraag('/api/justitie/borg', { id, body: {} });
  assert.deepEqual([z.status, z.json.code], [400, 'opdracht_ontbreekt']);
  const k = await vraag('/api/justitie/borg', { id, body: { opdracht: ulid(), rekening: 'kluis' } });
  assert.deepEqual([k.status, k.json.code], [400, 'ongeldig']);
});

test('energie vult aan met de klok van de server; de klok van de browser doet niets', async () => {
  const id = await account(0);
  await server_(id, async o => bron.bewaar(o.c, id, await bron.laad(o.c, id, o.nu), o.nu));
  await db.q('UPDATE bron SET energie_w = 0, energie_t = ? WHERE account_id = ?', [new Date(klok - 10 * MIN), id]);

  const morgen = klok + 24 * 3600 * S;
  const valsKop = { 'X-OW-Tijd': String(morgen), 'X-OW-Klok': String(morgen), Date: new Date(morgen).toUTCString() };
  const a = await vraag(`/api/justitie?nu=${morgen}&t=${morgen}`, { id, kop: valsKop });
  assert.equal(a.status, 200);
  assert.equal(a.json.nu, klok);
  assert.equal(a.kop.get('x-ow-tijd'), String(klok));
  assert.equal(a.json.bronnen.energie, 10, 'tien minuten Gratis is 10 energie');
  assert.equal(a.json.bronnen.tank, 180);
  assert.equal(a.json.bronnen.energiePerPuntS, 60);
  assert.equal(a.json.bronnen.gezondheid, 100);
  assert.equal(a.json.bronnen.cel, null);

  // een POST met een tijd in het verzoek verandert de energie ook niet
  await vraag('/api/justitie/borg', { id, body: { opdracht: ulid(), nu: morgen, energie_t: 0 } });
  assert.equal((await vraag('/api/justitie', { id })).json.bronnen.energie, 10);

  // de server zelf een uur verder: 60 erbij
  klok += 60 * MIN;
  assert.equal((await vraag('/api/justitie', { id })).json.bronnen.energie, 70);
});

test('borg: drie keer dezelfde opdracht is één boeking; vrij, hitte −20, grootboek klopt', async () => {
  const id = await account(0);
  await geef(id, 'bank', 50000);
  const cel = (await opsluiten(id, 20)).antwoord;
  assert.equal(cel.celTot, klok + 20 * MIN);
  await db.q('UPDATE bron SET hitte_w = 50, hitte_t = ? WHERE account_id = ?', [new Date(klok), id]);

  const g = await vraag('/api/justitie', { id });
  assert.equal(g.json.bronnen.cel.tot, klok + 20 * MIN);
  assert.deepEqual(g.json.bronnen.cel.borg, { bank: 20 * E.W(0), zwart: 30 * E.W(0) });
  assert.equal(g.json.bronnen.energiePerPuntS, 120, 'in de cel half zo snel');

  const sleutel = ulid();
  const uit = [];
  for (let i = 0; i < 3; i++) uit.push(await vraag('/api/justitie/borg', { id, body: { opdracht: sleutel, rekening: 'bank' } }));
  assert.deepEqual(uit.map(u => u.status), [200, 200, 200]);
  assert.deepEqual(uit[1].json, uit[0].json);
  assert.deepEqual(uit[2].json, uit[0].json);
  assert.deepEqual(uit[0].json.betaald, { rekening: 'bank', bedrag: 20000 });
  assert.equal(uit[0].json.bronnen.cel, null);
  assert.equal(uit[0].json.bronnen.hitte, 30);
  assert.equal(uit[0].json.tegoed.bank, 30000);
  assert.equal((await regels(id, 'borg')).length, 1);
  assert.equal((await tegoed.lees(db, id)).bank, 30000);

  // dezelfde sleutel voor iets anders: 409
  const anders = await vraag('/api/justitie/borg', { id, body: { opdracht: sleutel, rekening: 'zwart' } });
  assert.deepEqual([anders.status, anders.json.code], [409, 'id_anders']);
  // niet in de cel: 409
  const niet = await vraag('/api/justitie/borg', { id, body: { opdracht: ulid() } });
  assert.deepEqual([niet.status, niet.json.code], [409, 'niet_in_cel']);
  assert.ok((await tegoed.afstem(db, id)).ok);
});

test('borg zonder genoeg geld: 409, je blijft zitten; zwart via de advocaat ×1,5', async () => {
  const id = await account(0);
  await geef(id, 'bank', 100);
  await geef(id, 'zwart', 100000);
  await opsluiten(id, 10);
  const nee = await vraag('/api/justitie/borg', { id, body: { opdracht: ulid() } });
  assert.deepEqual([nee.status, nee.json.code], [409, 'te_weinig']);
  assert.equal(nee.json.fout, 'Daar heb je niet genoeg geld voor.');
  assert.ok((await vraag('/api/justitie', { id })).json.bronnen.cel);
  assert.equal((await tegoed.lees(db, id)).bank, 100);

  klok += 4 * MIN;                      // nog 6 minuten
  const ja = await vraag('/api/justitie/borg', { id, body: { opdracht: ulid(), rekening: 'zwart' } });
  assert.equal(ja.status, 200);
  assert.deepEqual(ja.json.betaald, { rekening: 'zwart', bedrag: 6 * E.W(0) * 1.5 });
  assert.equal(ja.json.tegoed.zwart, 100000 - 9000);
  assert.equal((await regels(id, 'advocaat')).length, 1);
  assert.ok((await tegoed.afstem(db, id)).ok);
});

test('ziekenhuis: direct ontslag voor 60 × W(r) van de bank, daarna gezondheid 50', async () => {
  const id = await account(1);
  await geef(id, 'bank', 100000);
  const z = (await server_(id, async o => {
    const st = await bron.laad(o.c, id, o.nu);
    const uit = await bron.schade(o, st, 100);
    await bron.bewaar(o.c, id, st, o.nu);
    return uit;
  })).antwoord;
  assert.equal(z.ziekenhuis.tot, klok + Math.round(20 * MIN * LID.L.vip), 'VIP: 20 minuten ÷ 1,2 (de lijn)');
  assert.equal(z.ziekenhuis.eigenRisico, 30 * E.W(0));

  const g = await vraag('/api/justitie', { id });
  assert.deepEqual(g.json.bronnen.ziekenhuis, { tot: klok + Math.round(20 * MIN * LID.L.vip), ontslag: 60 * E.W(0) });
  assert.equal(g.json.bronnen.gezondheid, 0);

  const sleutel = ulid();
  const a = await vraag('/api/justitie/ziekenhuis', { id, body: { opdracht: sleutel } });
  const b = await vraag('/api/justitie/ziekenhuis', { id, body: { opdracht: sleutel } });
  assert.equal(a.status, 200);
  assert.deepEqual(b.json, a.json);
  assert.deepEqual(a.json.betaald, { rekening: 'bank', bedrag: 60000 });
  assert.equal(a.json.bronnen.ziekenhuis, null);
  assert.equal(a.json.bronnen.gezondheid, 50);
  assert.equal(a.json.tegoed.bank, 100000 - 30000 - 60000);
  assert.equal((await regels(id, 'ontslag')).length, 1);
  const weer = await vraag('/api/justitie/ziekenhuis', { id, body: { opdracht: ulid() } });
  assert.deepEqual([weer.status, weer.json.code], [409, 'niet_in_ziekenhuis']);
  assert.ok((await tegoed.afstem(db, id)).ok);
});
