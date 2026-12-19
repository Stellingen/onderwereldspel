'use strict';
// M1-26: training en opkikkers op de server (routes/training.js).
// De route draait in een eigen kleine app op poort 3273 met een eigen tijdelijke database (ow_training_...). Accounts en
// sessies maakt de test zelf in de database, zoals tests/server/klus.test.js. De klok van de server is een getal dat de
// test verzet; wat de browser over tijd meestuurt (kop of veld), mag niets uitmaken.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const V = require('../../gedeeld/regels/vaardigheid');
const E = require('../../gedeeld/regels/eenheden');
const R = require('../../gedeeld/bronnen');
const LID = require('../../gedeeld/regels/lid');
const T = require('../../gedeeld/regels/tijden');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const { geefLid } = require('../hulp/lid');
const training = require('../../server/routes/training');
const opdracht = require('../../server/lib/opdracht');
const tegoed = require('../../server/lib/tegoed');

const POORT = 3273;
const URL = `http://127.0.0.1:${POORT}`;
const S = 1000, MIN = 60 * S, UUR = 60 * MIN;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

let tdb, db, server, nr = 0;
// 10 december 2026, 07:00 in Amsterdam: ruim na de dagwissel van 05:00
let klok = Date.UTC(2026, 11, 10, 6, 0, 0);
const ctx = { log: maakLog({ stil: true }), klok: () => klok, config: { productie: false, test: true } };
const koekje = new Map();
const TIER = { gratis: 0, vip: 1, hr: 2 };

async function account({ tier = 'gratis', xp = 200, zwart = 10000000 } = {}) {
  nr++;
  const naam = `tr_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren: '2000-03-01', voorwaarden_versie: 1, tier: TIER[tier], gemaakt_op: new Date(klok - 7 * 24 * UUR) }]);
  const id = r.insertId;
  await geefLid(db, id, TIER[tier]);                      // lidmaatschap uit lid_periode (lib/lid.js)
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  await db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [sid, id]);
  await db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
  koekje.set(id, 'ow=' + token);
  if (xp) await geef(id, 'xp', xp);
  if (zwart) await geef(id, 'zwart', zwart);
  return id;
}

const geef = (id, munt, bedrag) => opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/training', nu: klok }, o => o.boek(munt, bedrag, 'start'));

async function vraag(pad, { id, body, kop = {} } = {}) {
  const headers = Object.assign({}, kop);
  if (id) headers.cookie = koekje.get(id);
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(URL + pad, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, json: await r.json() };
}

const train = (id, v, extra = {}) => vraag('/api/training/start', { id, body: Object.assign({ vaardigheid: v, opdracht: ulid() }, extra) });
const kikker = (id, soort, extra = {}) => vraag('/api/training/opkikker', { id, body: Object.assign({ soort, opdracht: ulid() }, extra) });
const regels = (id, soort) => db.q('SELECT bedrag FROM grootboek WHERE account_id = ? AND soort = ?', [id, soort]);
const niveau = async (id, v) => {
  const r = await db.q("SELECT niveau FROM vaardigheid WHERE account_id = ? AND soort = 'training' AND sleutel = ?", [id, v]);
  return r.length ? Number(r[0].niveau) : 0;
};

test.before(async () => {
  tdb = await tijdelijkeDb('training');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 6 });
  ctx.db = db;
  const app = express();
  training(app, ctx);
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(ctx.log));
  await new Promise((ja, nee) => { server = app.listen(POORT, '127.0.0.1', ja).on('error', nee); });
});
test.after(async () => {
  if (server) await new Promise(r => server.close(r));
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

test('zonder account 401; zonder sleutel 400; onbekende vaardigheid 400; Groentje mag nog niet trainen', async () => {
  assert.equal((await vraag('/api/training')).status, 401);
  const id = await account();
  const z = await vraag('/api/training/start', { id, body: { vaardigheid: 'kracht' } });
  assert.deepEqual([z.status, z.json.code], [400, 'opdracht_ontbreekt']);
  const o = await train(id, 'hacken');
  assert.deepEqual([o.status, o.json.code], [400, 'ongeldig']);
  const groen = await account({ xp: 0 });
  const g = await train(groen, 'kracht');
  assert.deepEqual([g.status, g.json.code], [403, 'rang_te_laag']);
  assert.equal((await regels(groen, 'training')).length, 0);
  // de overzichtspagina kent de sleutels die de klusroute leest
  const ov = await vraag('/api/training', { id });
  assert.equal(ov.status, 200);
  assert.deepEqual(ov.json.vaardigheden.map(v => v.id), V.VAARDIGHEDEN);
  for (const v of ['kracht', 'behendigheid', 'techniek', 'charisma', 'rijden', 'schieten']) assert.ok(ov.json.vaardigheden.some(x => x.id === v));
});

test('een training duurt de tijd uit de tabel op de klok van de server; de klok van de browser versnelt niets', async () => {
  const id = await account();
  const begin = klok;
  const zwart0 = (await tegoed.lees(db, id)).zwart;
  // de browser beweert dat het morgen is, in een kop en in het verzoek
  const morgen = klok + 24 * UUR;
  const vals = { 'x-ow-tijd': String(morgen), date: new Date(morgen).toUTCString() };
  const a0 = await vraag('/api/training/start', { id, kop: vals, body: { vaardigheid: 'kracht', opdracht: ulid(), nu: morgen, klaar: morgen } });
  assert.deepEqual([a0.status, a0.json.code], [400, 'onbekend_veld'], 'een tijd in het verzoek: geweigerd (lib/velden.js)');
  const a = await vraag('/api/training/start', { id, kop: vals, body: { vaardigheid: 'kracht', opdracht: ulid() } });
  assert.equal(a.status, 200, JSON.stringify(a.json));
  const duur = T.duur('training', 'gratis', { niveau: 0 }) * S;
  assert.equal(duur, 10 * MIN);
  assert.deepEqual(a.json.besteld, { vaardigheid: 'kracht', naar: 1, plek: 1, prijs: V.prijs(0), start: begin, klaar: begin + duur });
  assert.equal((await tegoed.lees(db, id)).zwart, zwart0 - V.prijs(0));
  assert.deepEqual((await regels(id, 'training')).map(r => Number(r.bedrag)), [-V.prijs(0)]);

  // net niet klaar: ook niet als de browser een latere tijd meestuurt
  klok = begin + duur - S;
  const b = await vraag('/api/training', { id, kop: vals });
  assert.equal(b.json.plekken[0].bezig.klaar, begin + duur);
  assert.equal(await niveau(id, 'kracht'), 0);
  assert.equal((await regels(id, 'training_xp')).length, 0);

  // op de klok van de server klaar: level erbij, XP zonder energie (10 × X(r))
  klok = begin + duur;
  const c = await vraag('/api/training', { id });
  assert.equal(c.status, 200);
  assert.deepEqual(c.json.afgerond.map(x => [x.vaardigheid, x.niveau, x.klaar]), [['kracht', 1, begin + duur]]);
  assert.equal(await niveau(id, 'kracht'), 1);
  assert.equal(c.json.plekken[0].bezig, null);
  assert.deepEqual((await regels(id, 'training_xp')).map(r => Number(r.bedrag)), [Math.round(V.xp(1))]);
  // nog eens vragen boekt niets dubbel
  await vraag('/api/training', { id });
  assert.equal((await regels(id, 'training_xp')).length, 1);

  // het volgende level duurt langer (10 × (1 + 1/4) min) en kost meer (× 1,35)
  const d = await train(id, 'kracht');
  assert.equal(d.json.besteld.klaar - d.json.besteld.start, 12.5 * MIN);
  assert.equal(d.json.besteld.prijs, V.prijs(1));
  assert.ok((await tegoed.afstem(db, id)).ok);
  klok = begin;
});

test('VIP en High roller trainen sneller (×L: gedeeld door de lijn 1,2 en 1,4)', async () => {
  for (const [tier, f] of [['vip', 1 / 1.2], ['hr', 1 / 1.4]]) {
    const id = await account({ tier });
    const a = await train(id, 'techniek');
    assert.equal(a.json.besteld.klaar - a.json.besteld.start, Math.round(10 * MIN * f), tier);
  }
});

test('plekken en wachtrij volgen het lidmaatschap: 1/0, 2/1, 3/2; de wachtrij start vanzelf', async () => {
  const v = ['kracht', 'behendigheid', 'techniek', 'charisma', 'rijden', 'schieten', 'conditie', 'handel', 'kracht', 'techniek'];
  for (const tier of LID.tiers) {
    const id = await account({ tier });
    const ruimte = LID.trainingPlekken[tier] * (1 + LID.trainingWachtrij[tier]);
    assert.equal(ruimte, { gratis: 1, vip: 4, hr: 9 }[tier]);
    for (let i = 0; i < ruimte; i++) {
      const r = await train(id, v[i]);
      assert.equal(r.status, 200, `${tier} bestelling ${i + 1}: ${JSON.stringify(r.json)}`);
    }
    const vol = await train(id, v[ruimte]);
    assert.deepEqual([vol.status, vol.json.code], [409, 'vol'], tier);
    assert.equal((await regels(id, 'training')).length, ruimte, `${tier}: alleen de geplaatste bestellingen betaald`);
    const ov = await vraag('/api/training', { id });
    assert.deepEqual(ov.json.max, { plekken: LID.trainingPlekken[tier], wachtrij: LID.trainingWachtrij[tier] });
    assert.equal(ov.json.plekken.filter(p => p.bezig).length, LID.trainingPlekken[tier]);
    for (const p of ov.json.plekken) assert.equal(p.wachtrij.length, LID.trainingWachtrij[tier]);
  }

  // VIP: plek 1 kracht, plek 2 behendigheid, wachtrij plek 1 techniek. Techniek start als kracht klaar is.
  const id = await account({ tier: 'vip' });
  const begin = klok;
  const a = await train(id, 'kracht');
  await train(id, 'behendigheid');
  const c = await train(id, 'techniek');
  assert.deepEqual([a.json.besteld.plek, c.json.besteld.plek, c.json.besteld.start], [1, 1, null]);
  const d1 = T.duur('training', 'vip', { niveau: 0 }) * S;
  klok = begin + d1 + 5 * MIN;                     // de speler kijkt pas later
  const ov = await vraag('/api/training', { id });
  assert.deepEqual(ov.json.afgerond.map(x => x.vaardigheid).sort(), ['behendigheid', 'kracht']);
  const p1 = ov.json.plekken[0];
  assert.equal(p1.bezig.vaardigheid, 'techniek');
  assert.equal(p1.bezig.start, begin + d1, 'de wachtrij start op het moment dat de vorige klaar was');
  assert.equal(p1.bezig.klaar, begin + 2 * d1);
  klok = begin + 2 * d1;
  await vraag('/api/training', { id });
  assert.equal(await niveau(id, 'techniek'), 1);
  klok = begin;
  assert.ok((await tegoed.afstem(db, id)).ok);
});

test('dezelfde opdracht twee keer geeft één boeking en hetzelfde antwoord', async () => {
  const id = await account();
  const body = { vaardigheid: 'rijden', opdracht: ulid() };
  const [a, b] = await Promise.all([
    vraag('/api/training/start', { id, body }), vraag('/api/training/start', { id, body })
  ]);
  assert.equal(a.status, 200);
  assert.deepEqual(b.json, a.json);
  assert.equal((await regels(id, 'training')).length, 1);
  assert.equal(Number((await db.q('SELECT COUNT(*) AS n FROM training WHERE account_id = ?', [id]))[0].n), 1);

  const k = { soort: 'koffie', opdracht: ulid() };
  const x = await vraag('/api/training/opkikker', { id, body: k });
  const y = await vraag('/api/training/opkikker', { id, body: k });
  assert.equal(x.status, 200);
  assert.deepEqual(y.json, x.json);
  assert.equal((await regels(id, 'opkikker')).length, 1);
  // zelfde sleutel voor een ander verzoek: 409
  const z = await vraag('/api/training/opkikker', { id, body: { soort: 'sauna', opdracht: k.opdracht } });
  assert.deepEqual([z.status, z.json.code], [409, 'id_anders']);
  assert.ok((await tegoed.afstem(db, id)).ok);
});

test('opkikkers: energie en prijs uit de tabel, wachttijd per soort, samen hooguit 180 per dag; daarboven geweigerd', async () => {
  const begin = klok;
  const id = await account({ xp: 1000 });   // Sjacheraar
  const rang = 3;
  const e0 = (await vraag('/api/training', { id })).json.bronnen.energie;
  const zwart0 = (await tegoed.lees(db, id)).zwart;

  const s = await kikker(id, 'sauna');
  assert.equal(s.status, 200, JSON.stringify(s.json));
  assert.equal(s.json.genomen.energie, 60);
  assert.equal(s.json.genomen.prijs, E.centen(60 * 0.5 * E.W(rang)));
  assert.equal(s.json.bronnen.energie, e0 + 60, 'boven de tank blijft staan');
  assert.equal(s.json.genomen.wachtTot, begin + 12 * UUR);

  // de wachttijd per soort (koffie 1 uur), ook met een browserklok die later zegt
  assert.equal((await kikker(id, 'koffie')).status, 200);
  const w = await vraag('/api/training/opkikker', { id, kop: { 'x-ow-tijd': String(begin + 2 * UUR) }, body: { soort: 'koffie', opdracht: ulid() } });
  assert.deepEqual([w.status, w.json.code], [429, 'wacht']);

  assert.equal((await kikker(id, 'broodje')).status, 200);
  klok = begin + UUR; assert.equal((await kikker(id, 'koffie')).status, 200);
  klok = begin + 2 * UUR; assert.equal((await kikker(id, 'koffie')).status, 200);
  klok = begin + 3 * UUR;
  assert.equal((await kikker(id, 'koffie')).status, 200);       // koffie 4 × 15 = 60
  const br = await kikker(id, 'broodje');                       // broodje 2 × 30 = 60, samen 180
  assert.equal(br.status, 200);
  assert.equal(br.json.opkikkers.vandaag, 180);

  // boven het dagmaximum: geweigerd, niets betaald, geen energie
  const zwartNu = (await tegoed.lees(db, id)).zwart;
  const th = await kikker(id, 'thuis');
  assert.deepEqual([th.status, th.json.code], [409, 'dag_max']);
  klok = begin + 4 * UUR;
  const k5 = await kikker(id, 'koffie');
  assert.deepEqual([k5.status, k5.json.code], [409, 'dag_max']);
  assert.equal((await tegoed.lees(db, id)).zwart, zwartNu);
  assert.equal((await regels(id, 'opkikker')).length, 7);
  const betaald = (await regels(id, 'opkikker')).reduce((a, r) => a - Number(r.bedrag), 0);
  const prijs = en => E.centen(en * 0.5 * E.W(rang));
  assert.equal(betaald, prijs(60) + 2 * prijs(30) + 4 * prijs(15));
  assert.equal(zwart0 - zwartNu, betaald);

  // na de dagwissel (05:00) mag het weer
  klok = begin + 23 * UUR;
  const morgen = await kikker(id, 'koffie');
  assert.equal(morgen.status, 200, JSON.stringify(morgen.json));
  assert.equal(morgen.json.opkikkers.vandaag, 15);
  klok = begin;
  assert.ok((await tegoed.afstem(db, id)).ok);
});

test('thuis uitrusten: gratis, 5% van de tank plus 20 gezondheid, nooit boven de tank; een paar opkikkers zonder geld geweigerd', async () => {
  const id = await account({ zwart: 0 });
  // volle tank: rusten helpt niet
  const vol = await kikker(id, 'thuis');
  assert.deepEqual([vol.status, vol.json.code], [409, 'tank_vol']);
  // geen geld voor koffie
  const k = await kikker(id, 'koffie');
  assert.deepEqual([k.status, k.json.code], [409, 'te_weinig']);
  // energie bijna op: rusten geeft 5% van de tank
  // (de geweigerde verzoeken hierboven zijn teruggedraaid, ook de nieuwe rij in bron; die maakt de test hier zelf)
  await db.q(`INSERT INTO bron (account_id, energie_w, energie_t, pot_w, hp_w, hp_t, hitte_w, hitte_t) VALUES (?, 100, ?, 0, 50, ?, 0, ?)`,
    [id, new Date(klok), new Date(klok), new Date(klok)]);
  const tank = R.tank({ tier: 'gratis', rang: 1 });
  const r = await kikker(id, 'thuis');
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.genomen.prijs, 0);
  assert.ok(Math.abs(r.json.genomen.energie - 0.05 * tank) < 1e-9);
  assert.equal(r.json.bronnen.gezondheid, 70);
  assert.equal((await regels(id, 'opkikker')).length, 0);
  // vlak onder de tank: rusten vult tot de tank, nooit erboven
  klok += 3 * UUR;
  await db.q('UPDATE bron SET energie_w = ?, energie_t = ? WHERE account_id = ?', [tank - 2, new Date(klok), id]);
  const r2 = await kikker(id, 'thuis');
  assert.equal(r2.status, 200);
  assert.ok(Math.abs(r2.json.genomen.energie - 2) < 1e-9);
  assert.equal(r2.json.bronnen.energie, tank);
  klok -= 3 * UUR;
});
