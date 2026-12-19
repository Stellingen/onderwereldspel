'use strict';
// M2-10 werk: baantjes op de klok van de server (start, ophalen, stoppen), plekken per lidmaatschap, plafond in uren per
// speldag voor iedereen gelijk, één boeking per opdracht, niets via een ander account. Eigen app op poort 3421 met een
// eigen tijdelijke database; de klok van de server is een getal dat de test verzet. Na elke test klopt het grootboek.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const E = require('../../gedeeld/regels/eenheden');
const RANG = require('../../gedeeld/regels/rangen');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const { geefLid } = require('../hulp/lid');
const klusje = require('../../server/routes/klusje');
const opdracht = require('../../server/lib/opdracht');
const tegoed = require('../../server/lib/tegoed');
const bron = require('../../server/lib/bron');

const POORT = 3421;
const URL = `http://127.0.0.1:${POORT}`;
const S = 1000, MIN = 60 * S, UUR = 60 * MIN;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

let tdb, db, server, nr = 0;
let klok = Date.UTC(2026, 11, 10, 7, 0, 0);            // 08:00 in Amsterdam, speldag 10 december
const ctx = { log: maakLog({ stil: true }), klok: () => klok, config: { productie: false, test: true } };
const koekje = new Map();

async function account({ tier = 0, rang = 0 } = {}) {
  nr++;
  const naam = `wk_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren: '2000-03-01', voorwaarden_versie: 1, tier, gemaakt_op: new Date(klok - 7 * 24 * UUR) }]);
  const id = r.insertId;
  await geefLid(db, id, tier);                      // lidmaatschap uit lid_periode (lib/lid.js)
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  await db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [sid, id]);
  await db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
  koekje.set(id, 'ow=' + token);
  if (rang > 0) await server_(id, o => o.boek('xp', RANG.RANGEN[rang].xp, 'start'));
  return id;
}

const server_ = (id, fn) => opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/werk', nu: klok }, fn);

async function vraag(pad, { id, body } = {}) {
  const headers = {};
  if (id) headers.cookie = koekje.get(id);
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(URL + pad, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, json: await r.json() };
}
const start = (id, baantje, uren, extra = {}) => vraag('/api/klusje/start', { id, body: Object.assign({ baantje, uren, opdracht: ulid() }, extra) });
const ophalen = id => vraag('/api/klusje/ophalen', { id, body: { opdracht: ulid() } });
const bank = async id => (await tegoed.lees(db, id)).bank;
const regels = async (id, soort) => db.q('SELECT bedrag FROM grootboek WHERE account_id = ? AND soort = ?', [id, soort]);

test.before(async () => {
  tdb = await tijdelijkeDb('werk');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 6 });
  ctx.db = db;
  const app = express();
  klusje(app, ctx);
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(ctx.log));
  await new Promise((ja, nee) => { server = app.listen(POORT, '127.0.0.1', ja).on('error', nee); });
});
test.afterEach(async () => {
  const a = await tegoed.afstem(db);
  assert.equal(a.ok, true, 'grootboek en tegoed kloppen: ' + JSON.stringify(a.verschillen));
});
test.after(async () => {
  if (server) await new Promise(r => server.close(r));
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

test('zonder account 401; onbekend baantje 404; alleen 1, 2, 4 of 8 uur; rang te laag 403; zonder sleutel 400', async () => {
  assert.equal((await vraag('/api/klusje')).status, 401);
  const id = await account();
  assert.deepEqual([(await start(id, 'b99', 1)).status, (await start(id, 'b99', 1)).json.code], [404, 'onbekend_baantje']);
  for (const u of [0, 0.5, 3, 16, '1', -1, null]) {
    const r = await start(id, 'b01', u);
    assert.deepEqual([r.status, r.json.code], [400, 'ongeldig'], 'uren ' + u);
  }
  const r = await start(id, 'b05', 1);
  assert.deepEqual([r.status, r.json.code], [403, 'rang_te_laag']);
  const z = await vraag('/api/klusje/start', { id, body: { baantje: 'b01', uren: 1 } });
  assert.deepEqual([z.status, z.json.code], [400, 'opdracht_ontbreekt']);
  assert.equal(Number((await db.q('SELECT COUNT(*) AS n FROM baantje WHERE account_id = ?', [id]))[0].n), 0);
});

test('een dienst kost geen energie, loopt op de klok van de server en is niet te versnellen', async () => {
  const id = await account({ rang: 3 });
  const voor = await bron.bekijk(db, id, klok);
  const t0 = klok;
  // wat de browser over tijd meestuurt, telt niet
  const a0 = await start(id, 'b03', 2, { klaar_op: t0 - UUR, duur: 1, nu: t0 + 10 * UUR, start_op: t0 - 3 * UUR });
  assert.deepEqual([a0.status, a0.json.code], [400, 'onbekend_veld']);
  const a = await start(id, 'b03', 2);
  assert.equal(a.status, 200);
  assert.equal(a.json.gestart.klaar, t0 + 2 * UUR);
  assert.equal(a.json.gestart.loon, E.centen(8.3 * E.W(3) * 2));
  assert.equal((await bron.bekijk(db, id, klok)).energie.w, voor.energie.w, 'geen energie eraf');
  const g = await vraag('/api/klusje', { id });
  assert.equal(g.json.lopend.length, 1);
  assert.equal(g.json.lopend[0].afgelopen, false);

  // te vroeg ophalen geeft niets, ook niet een milliseconde te vroeg
  klok = t0 + 2 * UUR - 1;
  const b = await ophalen(id);
  assert.deepEqual([b.status, b.json.code, b.json.klaar], [409, 'nog_niet', t0 + 2 * UUR]);
  assert.equal(await bank(id), 0);
  klok = t0 + 2 * UUR;
  const c = await ophalen(id);
  assert.equal(c.status, 200);
  assert.deepEqual(c.json.betaald.map(x => x.loon), [E.centen(8.3 * E.W(3) * 2)]);
  assert.equal(await bank(id), E.centen(8.3 * E.W(3) * 2));
  // en daarna is er niets meer
  assert.equal((await ophalen(id)).json.code, 'nog_niet');
  assert.equal((await regels(id, 'baantje')).length, 1);
  klok = t0 + 3 * UUR;
});

test('dezelfde opdracht drie keer: één dienst, één boeking, hetzelfde antwoord', async () => {
  const id = await account({ rang: 1 });
  const body = { baantje: 'b01', uren: 1, opdracht: ulid() };
  const s = [];
  for (let i = 0; i < 3; i++) s.push(await vraag('/api/klusje/start', { id, body }));
  assert.deepEqual(s.map(x => x.status), [200, 200, 200]);
  assert.deepEqual(s[1].json, s[0].json);
  assert.equal(Number((await db.q('SELECT COUNT(*) AS n FROM baantje WHERE account_id = ?', [id]))[0].n), 1);
  // dezelfde sleutel voor een ander verzoek: 409
  const anders = await vraag('/api/klusje/start', { id, body: Object.assign({}, body, { uren: 2 }) });
  assert.deepEqual([anders.status, anders.json.code], [409, 'id_anders']);
  klok += UUR;
  const op = { opdracht: ulid() };
  const o = await Promise.all([1, 2, 3].map(() => vraag('/api/klusje/ophalen', { id, body: op })));
  assert.deepEqual(o.map(x => x.status), [200, 200, 200]);
  assert.equal((await regels(id, 'baantje')).length, 1);
  assert.equal(await bank(id), E.centen(8.3 * E.W(1)));
  klok += UUR;
});

test('plekken: gratis één tegelijk, High roller twee; het plafond in uren per speldag is voor iedereen gelijk', async () => {
  const dagBegin = Date.UTC(2026, 11, 12, 4, 0, 0);    // 12 december 05:00 in Amsterdam
  klok = dagBegin;
  const g = await account({ tier: 0 });
  const h = await account({ tier: 2 });
  // plafond 14 uur per speldag (klusje.WERK.UREN_PER_DAG): gratis 8 + 4 + 2 na elkaar, High roller 8 en 4 naast elkaar en dan 2
  assert.equal(klusje.WERK.UREN_PER_DAG, 14);
  assert.equal((await start(g, 'b01', 8)).status, 200);
  const twee = await start(g, 'b02', 1);
  assert.deepEqual([twee.status, twee.json.code], [409, 'plek_bezet']);
  assert.equal((await start(h, 'b01', 8)).status, 200);
  assert.equal((await start(h, 'b02', 4)).status, 200, 'High roller heeft twee plekken');
  const derde = await start(h, 'b02', 1);
  assert.deepEqual([derde.status, derde.json.code], [409, 'plek_bezet']);

  klok = dagBegin + 8 * UUR;                           // 13:00: de eerste diensten zijn klaar
  assert.equal((await start(g, 'b01', 4)).status, 200, 'gratis: tweede dienst');
  assert.equal((await start(h, 'b01', 2)).status, 200, 'High roller: 8 + 4 + 2');
  const hp = await start(h, 'b02', 1);
  assert.deepEqual([hp.status, hp.json.code, hp.json.urenVandaag], [409, 'plafond', 14]);
  klok = dagBegin + 12 * UUR;                          // 17:00
  assert.equal((await start(g, 'b01', 2)).status, 200, 'gratis: derde dienst');
  klok = dagBegin + 14 * UUR;                          // 19:00
  const gp = await start(g, 'b01', 1);
  assert.deepEqual([gp.status, gp.json.code, gp.json.urenVandaag], [409, 'plafond', 14]);
  // evenveel uren voor beiden; het loon per uur volgt de lijn (gratis × 1, High roller × 1,4; besluit eigenaar 19 dec)
  await ophalen(g);
  await ophalen(h);
  assert.equal(await bank(g), E.centen(8.3 * E.W(0) * 8) + E.centen(8.3 * E.W(0) * 4) + E.centen(8.3 * E.W(0) * 2));
  assert.equal(await bank(h), E.centen(8.3 * E.W(0) * 8 * 1.4) + E.centen(8.3 * E.W(0) * 4 * 1.4) + E.centen(8.3 * E.W(0) * 2 * 1.4));
  // na de dagwissel van 05:00 mag het weer
  klok = dagBegin + 24 * UUR - 1;
  assert.equal((await start(g, 'b01', 1)).json.code, 'plafond');
  klok = dagBegin + 24 * UUR;
  assert.equal((await start(g, 'b01', 1)).status, 200);
  klok += UUR;
  await ophalen(g);
});

test('stoppen betaalt naar rato, naar beneden; starten en stoppen levert nooit meer op dan uitdienen', async () => {
  klok = Date.UTC(2026, 11, 14, 4, 0, 0);
  const id = await account({ rang: 2 });
  const a = await start(id, 'b01', 2);
  klok += 30 * MIN;
  const s = await vraag('/api/klusje/stoppen', { id, body: { id: a.json.gestart.id, opdracht: ulid() } });
  assert.equal(s.status, 200);
  const vol = E.centen(8.3 * E.W(2) * 2);
  assert.equal(s.json.gestopt.loon, Math.floor(vol * 30 / 120));
  // nog eens stoppen kan niet
  const nog = await vraag('/api/klusje/stoppen', { id, body: { id: a.json.gestart.id, opdracht: ulid() } });
  assert.deepEqual([nog.status, nog.json.code], [409, 'al_klaar']);
  // een gestopte dienst telt met zijn volle uren in het plafond (14 uur per speldag): 2 + 8 = 10, dan nog 4, daarna niets
  assert.equal(klusje.WERK.UREN_PER_DAG, 14);
  assert.equal((await start(id, 'b01', 8)).status, 200);
  klok += 8 * UUR;
  assert.equal((await start(id, 'b01', 8)).json.code, 'plafond');
  assert.equal((await start(id, 'b01', 4)).status, 200);
  klok += 4 * UUR;
  assert.equal((await start(id, 'b01', 1)).json.code, 'plafond');
  await ophalen(id);
  assert.equal(await bank(id), Math.floor(vol / 4) + E.centen(8.3 * E.W(2) * 8) + E.centen(8.3 * E.W(2) * 4));
  assert.ok(await bank(id) <= E.centen(8.3 * E.W(2) * 14), 'nooit meer dan 14 uur loon');
  // naar rato rekent nooit boven het volle loon
  assert.equal(klusje.naarRato(1000, 5000, 3000), 1000);
  assert.equal(klusje.naarRato(1000, 1, 3), 333);
  assert.equal(klusje.naarRato(1000, 0, 3), 0);
});

test('in de cel geen nieuwe dienst; een lopende dienst loopt door', async () => {
  klok = Date.UTC(2026, 11, 15, 4, 0, 0);
  const id = await account();
  assert.equal((await start(id, 'b01', 1)).status, 200);
  await server_(id, async o => {
    const st = await bron.laad(o.c, id, o.nu);
    await bron.zetCel(o, st, { straf: 10, reden: 'test', beslag: false });
    await bron.bewaar(o.c, id, st, o.nu);
  });
  const r = await start(id, 'b02', 1);
  assert.deepEqual([r.status, r.json.code], [409, 'in_cel']);
  klok += UUR;
  assert.equal((await ophalen(id)).status, 200, 'ophalen kan altijd');
  assert.equal(await bank(id), E.centen(8.3 * E.W(0)));
});

test('niets via een ander account: diensten van een ander stoppen of ophalen kan niet, en het loon ligt vast bij de start', async () => {
  klok = Date.UTC(2026, 11, 16, 4, 0, 0);
  const a = await account({ rang: 4 });
  const b = await account();
  const s = await start(a, 'b05', 1);
  assert.equal(s.status, 200);
  const st = await vraag('/api/klusje/stoppen', { id: b, body: { id: s.json.gestart.id, opdracht: ulid() } });
  assert.deepEqual([st.status, st.json.code], [404, 'geen_dienst']);
  // dezelfde sleutel als a bij b: een eigen opdracht van b, niets van a
  const sleutel = ulid();
  klok += UUR;
  await vraag('/api/klusje/ophalen', { id: a, body: { opdracht: sleutel } });
  const ob = await vraag('/api/klusje/ophalen', { id: b, body: { opdracht: sleutel } });
  assert.deepEqual([ob.status, ob.json.code], [409, 'nog_niet']);
  assert.equal(await bank(b), 0);
  assert.equal(await bank(a), E.centen(8.3 * E.W(4)));
  assert.equal(Number((await db.q('SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ?', [b]))[0].n), 0, 'b heeft geen enkele boeking');
});
