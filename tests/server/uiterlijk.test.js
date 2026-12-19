'use strict';
// M3-08 en M3-09: achtergrond kiezen en wisselen, kapper, kliniek en tatoeëerder (server/routes/uiterlijk.js).
// Eigen kleine app op poort 3641 met een eigen tijdelijke database (ow_m3089_...). De klok is een getal dat de test verzet.
// Na elke test klopt het grootboek tot op de cent met het tegoed (tegoed.afstem).

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const RANG = require('../../gedeeld/regels/rangen');
const E = require('../../gedeeld/regels/eenheden');
const Persoon = require('../../gedeeld/persoon/persoon');
const A = require('../../gedeeld/data/achtergronden');
const U = require('../../gedeeld/data/uiterlijk');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const uiterlijk = require('../../server/routes/uiterlijk');
const opdracht = require('../../server/lib/opdracht');
const tegoed = require('../../server/lib/tegoed');

const POORT = Number(process.env.OW_M3089_POORT || 3641);
const URL = `http://127.0.0.1:${POORT}`;
const S = 1000, MIN = 60 * S, UUR = 60 * MIN, DAG = 24 * UUR;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

let tdb, db, server, nr = 0;
const BEGIN = Date.UTC(2026, 11, 10, 6, 0, 0);
let klok = BEGIN;
const ctx = { log: maakLog({ stil: true }), klok: () => klok, config: { productie: false, test: true } };
const koekje = new Map();
const geef = (id, munt, bedrag) => opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/uiterlijk', nu: klok }, o => o.boek(munt, bedrag, 'start'));

async function account({ rang = 4, bank = 0, zwart = 0, persoon = true, klussen = 1, oud = 30 * DAG } = {}) {
  nr++;
  const naam = `ui_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren: '1990-03-01', voorwaarden_versie: 1, tier: 0, gemaakt_op: new Date(klok - oud) }]);
  const id = r.insertId;
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  await db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [sid, id]);
  await db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
  koekje.set(id, 'ow=' + token);
  await tegoed.maakAan(db.pool || db, id, klok);
  if (rang) await geef(id, 'xp', RANG.RANGEN[rang].xp);
  if (bank) await geef(id, 'bank', bank);
  if (zwart) await geef(id, 'zwart', zwart);
  if (persoon) {
    const p = Object.assign({}, Persoon.schoon(Persoon.VOORBEELDEN[0]), { naam: 'Testpersoon', achtergrond: null });
    const stand = { profiel: { char: p, gids: 1 } };
    await db.q('INSERT INTO spelstand (account_id, versie, stand, bytes, rev, bijgewerkt_op) VALUES (?, 2, ?, 10, 1, ?)', [id, JSON.stringify(stand), new Date(klok)]);
  }
  for (let i = 0; i < klussen; i++) {
    await db.q("INSERT INTO klus_ticket (id, account_id, soort, ref, bron, zaad, start_op, status) VALUES (?, ?, 'klus', 'bedelen', 'klik', 1, ?, 'klaar')",
      [ulid(), id, new Date(klok - MIN)]);
  }
  return id;
}

async function vraag(pad, { id, body } = {}) {
  const headers = {};
  if (id) headers.cookie = koekje.get(id);
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(URL + pad, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, json: await r.json() };
}
const post = (pad, id, body = {}) => vraag(pad, { id, body: Object.assign({ opdracht: ulid() }, body) });
const saldo = async (id, munt = 'bank') => (await tegoed.lees(db, id))[munt];
const persoonVan = async id => JSON.parse((await db.q('SELECT stand FROM spelstand WHERE account_id = ?', [id]))[0].stand).profiel.char;

test.before(async () => {
  tdb = await tijdelijkeDb('m3089');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 6 });
  ctx.db = db;
  const app = express();
  uiterlijk(app, ctx);
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(ctx.log));
  await new Promise((ja, nee) => { server = app.listen(POORT, '127.0.0.1', ja).on('error', nee); });
});
test.afterEach(async () => {
  const a = await tegoed.afstem(db);
  assert.ok(a.ok, JSON.stringify(a.verschillen));
  klok = BEGIN;
});
test.after(async () => {
  if (server) await new Promise(r => server.close(r));
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

test('achtergrond: pas na de eerste klus (Mo), eerste keuze gratis, 72 uur gratis wisselen', async () => {
  const nog = await account({ klussen: 0 });
  let g = await vraag('/api/achtergrond', { id: nog });
  assert.equal(g.json.mo.open, false);
  let r = await post('/api/achtergrond/kies', nog, { achtergrond: 'bokser' });
  assert.equal(r.status, 403);
  assert.equal(r.json.code, 'eerst_klus');

  const id = await account({ bank: 0 });
  g = await vraag('/api/achtergrond', { id });
  assert.equal(g.json.mo.open, true);
  assert.equal(g.json.huidig, null);
  r = await post('/api/achtergrond/kies', id, { achtergrond: 'piraat' });
  assert.equal(r.status, 400);
  r = await post('/api/achtergrond/kies', id, { achtergrond: 'bokser' });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.betaald, 0);
  assert.equal(r.json.huidig, 'bokser');
  assert.equal(r.json.actief, true, 'de eerste keuze werkt meteen');
  assert.equal(r.json.mo.open, false);
  assert.equal(r.json.rev, 2);
  assert.equal((await persoonVan(id)).achtergrond, 'bokser');
  assert.equal(r.json.gratisTot, BEGIN + 72 * UUR);
  // binnen 72 uur: gratis en onbeperkt
  klok = BEGIN + 70 * UUR;
  for (const a of ['student', 'koerier']) {
    r = await post('/api/achtergrond/kies', id, { achtergrond: a });
    assert.equal(r.status, 200);
    assert.equal(r.json.betaald, 0);
    assert.equal(r.json.actief, true);
  }
  r = await post('/api/achtergrond/kies', id, { achtergrond: 'koerier' });
  assert.equal(r.status, 409);
  assert.equal(r.json.code, 'al');
});

test('hertest punt 16: een speelstijl die op jouw rang nog dicht is, kies je niet (Markthandelaar vanaf Loopjongen)', async () => {
  const groen = await account({ rang: 0 });
  const r = await post('/api/achtergrond/kies', groen, { achtergrond: 'markthandelaar' });
  assert.deepEqual([r.status, r.json.code, r.json.rang], [403, 'rang_te_laag', 2]);
  assert.match(r.json.fout, /vanaf Loopjongen/);
  assert.equal((await persoonVan(groen)).achtergrond == null || (await persoonVan(groen)).achtergrond !== 'markthandelaar', true);
  const lj = await account({ rang: 2 });
  assert.equal((await post('/api/achtergrond/kies', lj, { achtergrond: 'markthandelaar' })).status, 200);
});

test('achtergrond: na 72 uur 1 × I(r) van de bank, idempotent, eens per 30 dagen, de nieuwe werkt na 24 uur', async () => {
  const rang = 4, prijs = Math.round(E.I(rang) / 100) * 100;
  const id = await account({ rang, bank: prijs * 3 });
  assert.equal((await post('/api/achtergrond/kies', id, { achtergrond: 'zakkenroller' })).status, 200);
  klok = BEGIN + 73 * UUR;
  const g = await vraag('/api/achtergrond', { id });
  assert.equal(g.json.wissel.gratis, false);
  assert.equal(g.json.wissel.prijs, prijs);
  const sleutel = ulid();
  const r1 = await vraag('/api/achtergrond/kies', { id, body: { achtergrond: 'croupier', opdracht: sleutel } });
  const r2 = await vraag('/api/achtergrond/kies', { id, body: { achtergrond: 'croupier', opdracht: sleutel } });
  assert.equal(r1.status, 200, JSON.stringify(r1.json));
  assert.deepEqual(r2.json, r1.json, 'zelfde sleutel, zelfde antwoord');
  assert.equal(r1.json.betaald, prijs);
  assert.equal(await saldo(id), prijs * 2, 'één keer betaald');
  assert.equal(r1.json.actief, false);
  assert.equal(r1.json.actiefVanaf, klok + 24 * UUR);
  // klusroute: in de 24 uur geen effect, daarna wel
  let k = await uiterlijk.achtergrondVoorKlus(db, id, klok, 'fraude');
  assert.equal(k.actief, false);
  assert.equal(k.eff.kans, 0);
  k = await uiterlijk.achtergrondVoorKlus(db, id, klok + 25 * UUR, 'fraude');
  assert.equal(k.actief, true);
  assert.equal(k.eff.kans, 4);
  assert.equal(k.eff.vl, -14);
  // nog een keer: pas na 30 dagen
  let r = await post('/api/achtergrond/kies', id, { achtergrond: 'student' });
  assert.equal(r.status, 429);
  assert.equal(r.json.code, 'wacht');
  assert.equal(r.json.vanaf, BEGIN + 73 * UUR + 30 * DAG);
  klok = BEGIN + 73 * UUR + 30 * DAG + MIN;
  r = await post('/api/achtergrond/kies', id, { achtergrond: 'student' });
  assert.equal(r.status, 200);
  assert.equal(await saldo(id), prijs);
  // te weinig wit geld: geweigerd in gewone woorden, niets geboekt
  klok += 31 * DAG;
  const arm = await account({ rang });
  await post('/api/achtergrond/kies', arm, { achtergrond: 'student' });
  klok += 4 * DAG;
  r = await post('/api/achtergrond/kies', arm, { achtergrond: 'bokser' });
  assert.equal(r.status, 409);
  assert.match(r.json.fout, /niet genoeg wit geld/);
});

test('leden en gratis spelers krijgen hetzelfde achtergrondeffect (fx kent geen lidmaatschap)', async () => {
  const a = await account(), b = await account();
  await db.q('UPDATE accounts SET tier = 2 WHERE id = ?', [b]);
  for (const id of [a, b]) assert.equal((await post('/api/achtergrond/kies', id, { achtergrond: 'koerier' })).status, 200);
  assert.deepEqual(await uiterlijk.achtergrondVoorKlus(db, a, klok, 'smokkel'), await uiterlijk.achtergrondVoorKlus(db, b, klok, 'smokkel'));
});

test('kapper: haar, haarkleur en baard, 0,02 × I(r), idempotent; andere zaak geweigerd; de leeftijd volgt de rang', async () => {
  const rang = 6, prijs = Math.round(0.02 * E.I(rang) / 100) * 100;
  const id = await account({ rang, bank: prijs * 2, zwart: prijs });
  const oud = await persoonVan(id);
  // een heel persoon mag (oud formaat): het wordt de man
  const nieuw = JSON.parse(JSON.stringify(oud));
  nieuw.haar.kapsel = 'millimeter'; nieuw.haar.baard = 'snor';
  const sleutel = ulid();
  const r1 = await vraag('/api/uiterlijk/kapper', { id, body: { persoon: nieuw, opdracht: sleutel } });
  assert.equal(r1.status, 200, JSON.stringify(r1.json));
  const r2 = await vraag('/api/uiterlijk/kapper', { id, body: { persoon: nieuw, opdracht: sleutel } });
  assert.deepEqual(r2.json, r1.json);
  assert.equal(r1.json.betaald, prijs);
  assert.equal(await saldo(id), prijs);
  const na = await persoonVan(id);
  assert.deepEqual([Persoon.keuzes(na).snit, Persoon.keuzes(na).baard], ['millimeter', 'snor']);
  assert.equal(Persoon.isMan(na), true);
  assert.equal(na.lijf.leeftijd, Persoon.trapVanRang(rang), 'de server zet de trap van je rang');
  // alleen de keuzes (het nieuwe formaat), contant mag ook bij de kapper
  let r = await post('/api/uiterlijk/kapper', id, { persoon: { haarkleur: 'blond' }, munt: 'zwart' });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(await saldo(id, 'zwart'), 0);
  assert.equal(Persoon.keuzes(r.json.persoon).haarkleur, 'blond');
  // niets veranderd (een andere leeftijd telt niet)
  const zelfde = JSON.parse(JSON.stringify(r.json.persoon)); zelfde.lijf.leeftijd = 4;
  r = await post('/api/uiterlijk/kapper', id, { persoon: zelfde });
  assert.equal(r.json.code, 'niets');
  // een litteken bij de kapper: naar de kliniek
  r = await post('/api/uiterlijk/kapper', id, { persoon: { litteken: 'wang' } });
  assert.equal(r.status, 422);
  assert.equal(r.json.code, 'andere_zaak');
  assert.match(r.json.fout, /kliniek/);
  // huidskleur nooit
  r = await post('/api/uiterlijk/kliniek', id, { persoon: { huid: 'h02' } });
  assert.equal(r.status, 422);
  // de kliniek wil wit geld
  r = await post('/api/uiterlijk/kliniek', id, { persoon: { litteken: 'wang' }, munt: 'zwart' });
  assert.equal(r.json.code, 'munt');
  // GET geeft de man met de leeftijd van je rang
  const g = await vraag('/api/uiterlijk', { id });
  assert.equal(g.json.persoon.lijf.leeftijd, Persoon.trapVanRang(rang));
});

test('kliniek per behandeling (litteken), tatoeëerder per stuk (zetten en weghalen), gratis in de eerste 24 uur', async () => {
  const rang = 3;
  const id = await account({ rang, bank: 1e9 });
  let r = await post('/api/uiterlijk/kliniek', id, { persoon: { litteken: 'wang' } });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.betaald, U.prijs('kliniek', rang, 1));
  assert.equal(Persoon.keuzes(r.json.persoon).litteken, 'wang');
  r = await post('/api/uiterlijk/tatoeeerder', id, { persoon: { tattoo: 'nek', motief: 'zwaluw' } });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  const per = Math.round(0.05 * E.I(rang) / 100) * 100;
  assert.equal(r.json.stukken, 1);
  assert.equal(r.json.betaald, per);
  r = await post('/api/uiterlijk/tatoeeerder', id, { persoon: { tattoo: 'geen' } });
  assert.equal(r.json.betaald, per, 'weghalen kost hetzelfde');
  // nieuw account: binnen 24 uur gratis
  const nieuw = await account({ oud: UUR });
  r = await post('/api/uiterlijk/kapper', nieuw, { persoon: { snit: 'kaal' } });
  assert.equal(r.status, 200);
  assert.equal(r.json.betaald, 0);
  assert.equal(r.json.gratis, true);
  const g = await vraag('/api/uiterlijk', { id });
  assert.equal(g.json.prijzen.kapper, U.prijs('kapper', rang, 1));
});

test('tattoomotieven: geen religieuze symbolen; gelijk aan het personagemodel', () => {
  assert.deepEqual(U.MOTIEVEN, Persoon.KENMERKEN.tattoo.motief);
  for (const m of Persoon.KENMERKEN.tattoo.motief) assert.ok(!U.religieus(m), m);
  assert.ok(U.religieus('kruis') && U.religieus('davidster'));
  void A;
});
