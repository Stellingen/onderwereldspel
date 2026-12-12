'use strict';
// M2-12: codes en cadeaucodes (server/routes/codes.js).
// Eigen kleine app op poort 3342 met een eigen tijdelijke database en een eigen OW_GEHEIM. De klok van de server is een
// getal dat de test verzet.
// - beheer maakt een partij cadeaucodes; de leesbare codes staan nergens in de database (alleen de HMAC);
// - een cadeaucode werkt precies één keer, ook bij gelijktijdige verzoeken van verschillende spelers;
// - één code per partij per account; een lagere tier dan je hebt: bewaren; verlopen en geblokkeerd werkt niet;
// - promocodes: geld (grootboek soort 'code'), lid (hooguit 7 dagen, één keer per account); de oude openbare code "vip"
//   komt nooit terug; de rem op mislukte pogingen;
// - wat een code geeft, komt uit de database en nooit uit het verzoek.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const codesRoutes = require('../../server/routes/codes');
const lid = require('../../server/lib/lid');
const tegoed = require('../../server/lib/tegoed');
const opdracht = require('../../server/lib/opdracht');
const { tx } = require('../../server/db/tx');

const POORT = 3342;
const URL = `http://127.0.0.1:${POORT}`;
const S = 1000, MIN = 60 * S, UUR = 60 * MIN, DAG = 24 * UUR;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

let tdb, db, server, nr = 0;
let klok = Date.UTC(2026, 11, 10, 12, 0, 0);
const GEHEIM = crypto.randomBytes(32);
const ctx = { log: maakLog({ stil: true }), klok: () => klok, config: { productie: false, test: true, geheimen: { OW_GEHEIM: GEHEIM } } };
const koekje = new Map();

async function account({ xp = 0, rol = 'speler' } = {}) {
  nr++;
  const naam = `cd_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren: '1990-03-01', voorwaarden_versie: 1, rol, totp_geheim: rol === 'speler' ? null : Buffer.alloc(40, 1) }]);
  const id = r.insertId;
  const soort = rol === 'speler' ? 'spel' : 'beheer';
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  await db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op, bevestigd_tot)
    VALUES (?, ?, ?, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 1 DAY, UTC_TIMESTAMP(3), ?)`,
  [sid, id, soort, rol === 'speler' ? null : new Date(Date.now() + 10 * MIN)]);
  if (soort === 'spel') await db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
  koekje.set(id, (soort === 'spel' ? 'ow=' : 'owb=') + token);
  if (xp) await opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/codes', nu: klok }, o => o.boek('xp', xp, 'start'));
  return id;
}

async function vraag(pad, { id, body } = {}) {
  const headers = {};
  if (id) headers.cookie = koekje.get(id);
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(URL + pad, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
  let json = null;
  try { json = await r.json(); } catch (e) { json = null; }
  return { status: r.status, json, kop: r.headers };
}

const wissel = (id, code, extra = {}) => vraag('/api/codes', { id, body: Object.assign({ code, opdracht: ulid() }, extra) });
let baas;
let partijNr = 0;
async function partij(o = {}) {
  partijNr++;
  const r = await vraag('/api/beheer/codes/partij', { id: baas, body: Object.assign({ partij: `actie-${partijNr}`, aantal: 3, tier: 'hr', dagen: 30, reden: 'winactie test' }, o) });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  return r.json;
}

test.before(async () => {
  tdb = await tijdelijkeDb('codes');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 10 });
  ctx.db = db;
  const app = express();
  codesRoutes(app, ctx);
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(ctx.log));
  await new Promise((ja, nee) => { server = app.listen(POORT, '127.0.0.1', ja).on('error', nee); });
  baas = await account({ rol: 'beheer' });
});
test.after(async () => {
  if (server) await new Promise(r => server.close(r));
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});
test.beforeEach(() => { ctx.codesRem.leeg(); });

test('beheer maakt een partij; de leesbare codes staan nergens in de database', async () => {
  const sp = await account();
  assert.equal((await vraag('/api/beheer/codes/partij', { id: sp, body: { partij: 'zelf', aantal: 1, tier: 'hr', dagen: 30, reden: 'zelf' } })).status, 401);
  assert.equal((await vraag('/api/beheer/codes/partij', { id: baas, body: { partij: 'x-1', aantal: 1, tier: 'hr', dagen: 30 } })).status, 400, 'zonder reden');
  const p = await partij({ aantal: 25 });
  assert.equal(p.codes.length, 25);
  assert.equal(new Set(p.codes).size, 25);
  for (const c of p.codes) assert.match(c, /^OW-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
  const zelfde = await vraag('/api/beheer/codes/partij', { id: baas, body: { partij: p.partij, aantal: 1, tier: 'hr', dagen: 30, reden: 'nog eens' } });
  assert.equal(zelfde.status, 409);

  // doorzoek elke kolom van elke tabel: geen code, met of zonder streepjes, en ook niet het vrije deel
  const tabellen = (await db.q('SHOW TABLES')).map(r => Object.values(r)[0]);
  let alles = '';
  for (const t of tabellen) {
    for (const r of await db.q(`SELECT * FROM \`${t}\``)) {
      for (const v of Object.values(r)) alles += '\n' + (Buffer.isBuffer(v) ? v.toString('latin1') + v.toString('hex') : typeof v === 'object' && v ? JSON.stringify(v) : String(v));
    }
  }
  for (const c of p.codes) {
    const zonder = c.replace(/-/g, '');
    assert.ok(!alles.includes(c) && !alles.includes(zonder) && !alles.includes(zonder.slice(2)) && !alles.toLowerCase().includes(zonder.toLowerCase()),
      'code leesbaar in de database');
  }
  const rij = (await db.q('SELECT hash, begin, partij, tier, dagen FROM cadeaucodes WHERE partij = ? LIMIT 1', [p.partij]))[0];
  assert.equal(rij.hash.length, 32);
  assert.equal(Number(rij.tier), 2);
  const log = await db.q("SELECT actie, reden FROM beheer_log WHERE actie = 'cadeau_partij'");
  assert.ok(log.length >= 1);
});

test('een cadeaucode werkt precies één keer, ook bij gelijktijdige verzoeken', async () => {
  const p = await partij({ aantal: 2, tier: 'vip', dagen: 30 });
  const [code, code2] = p.codes;
  const spelers = [];
  for (let i = 0; i < 6; i++) spelers.push(await account());
  // zes spelers tegelijk, elk twee keer: precies één wint
  const uit = await Promise.all(spelers.flatMap(id => [wissel(id, code), wissel(id, code.toLowerCase().replace(/-/g, ' '))]));
  const goed = uit.filter(r => r.status === 200);
  assert.equal(goed.length, 1, JSON.stringify(uit.map(r => [r.status, r.json && r.json.code])));
  for (const r of uit) if (r.status !== 200) assert.ok([404, 409].includes(r.status), `status ${r.status}`);
  const rij = await db.q('SELECT gebruikt_door FROM cadeaucodes WHERE partij = ? AND gebruikt_door IS NOT NULL', [p.partij]);
  assert.equal(rij.length, 1);
  const winnaar = Number(rij[0].gebruikt_door);
  assert.equal((await db.q("SELECT COUNT(*) AS n FROM lid_periode WHERE bron = 'cadeau'"))[0].n >= 1, true);
  assert.equal((await db.q("SELECT COUNT(*) AS n FROM lid_periode WHERE bron = 'cadeau' AND account_id IN (?)", [spelers]))[0].n, 1);
  assert.deepEqual(goed[0].json.lid, { tier: 'vip', van: klok, tot: klok + 30 * DAG, dagen: 30 });
  assert.equal(await lid.tier(db, winnaar, klok), 'vip');
  for (const id of spelers) if (id !== winnaar) assert.equal(await lid.tier(db, id, klok), 'gratis');

  // dezelfde speler nog eens: al gebruikt; een ander: werkt niet
  assert.equal((await wissel(winnaar, code)).json.code, 'al_gebruikt');
  const ander = spelers.find(id => id !== winnaar);
  assert.deepEqual([(await wissel(ander, code)).status, (await wissel(ander, code)).json.fout], [404, 'Deze code werkt niet.']);
  // één code per partij per account
  const tweede = await wissel(winnaar, code2);
  assert.deepEqual([tweede.status, tweede.json.code], [409, 'partij_gehad']);
  assert.equal((await db.q('SELECT gebruikt_door FROM cadeaucodes WHERE partij = ? AND gebruikt_door IS NULL', [p.partij])).length, 1);
  // een andere speler kan de tweede wel gebruiken
  assert.equal((await wissel(ander, code2)).status, 200);
  assert.ok((await tegoed.afstem(db)).ok);
});

test('wat een code geeft, staat in de database: tier, dagen en einde uit het verzoek tellen niet', async () => {
  const p = await partij({ aantal: 1, tier: 'vip', dagen: 3 });
  const id = await account();
  // velden die de route niet kent, worden geweigerd (lib/velden.js) en verbruiken de code niet
  const r0 = await wissel(id, p.codes[0], { tier: 2, dagen: 365, tot: klok + 400 * DAG, bron: 'beheer', nu: klok + 400 * DAG });
  assert.deepEqual([r0.status, r0.json.code], [400, 'onbekend_veld']);
  const r = await wissel(id, p.codes[0]);
  assert.equal(r.status, 200);
  assert.deepEqual(r.json.lid, { tier: 'vip', van: klok, tot: klok + 3 * DAG, dagen: 3 });
  assert.deepEqual((await db.q('SELECT tier, van, tot FROM lid_periode WHERE account_id = ?', [id])).map(x =>
    [Number(x.tier), new Date(x.van).getTime(), new Date(x.tot).getTime()]), [[1, klok, klok + 3 * DAG]]);
  // stapelen: zelfde tier sluit aan op wat er loopt
  const q = await partij({ aantal: 1, tier: 'vip', dagen: 2 });
  const r2 = await wissel(id, q.codes[0]);
  assert.deepEqual(r2.json.lid, { tier: 'vip', van: klok + 3 * DAG, tot: klok + 5 * DAG, dagen: 2 });
  // hogere tier loopt ernaast
  const h = await partij({ aantal: 1, tier: 'hr', dagen: 1 });
  const r3 = await wissel(id, h.codes[0]);
  assert.deepEqual([r3.json.lid.van, r3.json.lid.tot, r3.json.lidNu.tier], [klok, klok + DAG, 'hr']);
  // lagere tier tijdens High roller: bewaren, de code blijft ongebruikt
  const v = await partij({ aantal: 1, tier: 'vip', dagen: 7 });
  const r4 = await wissel(id, v.codes[0]);
  assert.deepEqual([r4.status, r4.json.code, r4.json.fout], [409, 'bewaar_code', 'Bewaar de code tot je High roller afloopt.']);
  assert.equal((await db.q('SELECT gebruikt_door FROM cadeaucodes WHERE partij = ?', [v.partij]))[0].gebruikt_door, null);
  klok += DAG;   // High roller voorbij: nu werkt hij
  assert.equal((await wissel(id, v.codes[0])).status, 200);
  klok -= DAG;
});

test('verlopen (op de klok van de server) en geblokkeerde codes werken niet; één melding', async () => {
  const p = await partij({ aantal: 2, geldig_tot: new Date(klok + UUR).toISOString() });
  const id = await account();
  klok += UUR;
  const r = await wissel(id, p.codes[0]);
  assert.deepEqual([r.status, r.json.code, r.json.fout], [404, 'werkt_niet', 'Deze code werkt niet.']);
  klok -= UUR;
  const b = await vraag('/api/beheer/codes/blokkeer', { id: baas, body: { partij: p.partij, reden: 'gelekt op een forum' } });
  assert.deepEqual([b.status, b.json.geblokkeerd], [200, 2]);
  const r2 = await wissel(id, p.codes[1]);
  assert.deepEqual([r2.status, r2.json.fout], [404, 'Deze code werkt niet.']);
  const onbekend = await wissel(id, 'OW-2345-6789-ABCD');
  assert.deepEqual([onbekend.status, onbekend.json.fout], [404, 'Deze code werkt niet.']);
  assert.equal((await db.q('SELECT COUNT(*) AS n FROM lid_periode WHERE account_id = ?', [id]))[0].n, 0);
});

test('promocodes: geld via het grootboek, lid hooguit 7 dagen en één keer; de oude code "vip" komt nooit terug', async () => {
  const id = await account({ xp: 100 });
  // de oude openbare codes werken niet en zijn niet aan te maken, ook niet als iemand ze in de tabel zet
  for (const c of ['vip', 'VIP', 'high roller', 'highroller', 'High-Roller']) {
    const r = await wissel(id, c);
    assert.deepEqual([r.status, r.json.fout], [404, 'Deze code werkt niet.'], c);
  }
  const verboden = await vraag('/api/beheer/codes/promo', { id: baas, body: { code: 'vip', soort: 'lid', waarde: { tier: 1, dagen: 7 }, reden: 'oud' } });
  assert.deepEqual([verboden.status, verboden.json.code], [400, 'verboden']);
  await db.q(`INSERT INTO codes (code, soort, waarde, door, gemaakt_op) VALUES ('VIP', 'lid', '{"tier":1,"dagen":7}', ?, ?)`, [baas, new Date(klok)]);
  assert.equal((await wissel(id, 'vip')).status, 404);
  assert.equal((await db.q('SELECT COUNT(*) AS n FROM lid_periode WHERE account_id = ?', [id]))[0].n, 0);
  assert.equal(await lid.tier(db, id, klok), 'gratis');

  // geld: hooguit € 1.000
  assert.equal((await vraag('/api/beheer/codes/promo', { id: baas, body: { code: 'rijk', soort: 'geld', waarde: { bedrag: 100001 }, reden: 'te veel' } })).status, 400);
  const g = await vraag('/api/beheer/codes/promo', { id: baas, body: { code: 'welkom10', soort: 'geld', waarde: { bedrag: 1000 }, max_totaal: 2, reden: 'nieuwsbrief' } });
  assert.equal(g.status, 200, JSON.stringify(g.json));
  const voor = await tegoed.lees(db, id);
  assert.equal((await wissel(id, 'Welkom10', { bedrag: 99999999 })).status, 400, 'een bedrag uit de browser: geweigerd');
  const a = await wissel(id, 'Welkom10');
  assert.equal(a.status, 200, JSON.stringify(a.json));
  assert.deepEqual(a.json.geld, { munt: 'zwart', bedrag: 1000 });
  assert.equal((await tegoed.lees(db, id)).zwart, voor.zwart + 1000);
  assert.deepEqual((await db.q("SELECT bedrag, soort, herkomst FROM grootboek WHERE account_id = ? AND soort = 'code'", [id])).map(r => [Number(r.bedrag), r.herkomst]), [[1000, 'speler']]);
  assert.equal((await wissel(id, 'WELKOM10')).json.code, 'al_gebruikt');
  assert.equal((await wissel(await account(), 'welkom10')).status, 200);
  assert.equal((await wissel(await account(), 'welkom10')).status, 404, 'maximum bereikt');
  assert.ok((await tegoed.afstem(db)).ok);

  // lid: hooguit 7 dagen, één lid-promocode per account
  assert.equal((await vraag('/api/beheer/codes/promo', { id: baas, body: { code: 'proefje8', soort: 'lid', waarde: { tier: 2, dagen: 8 }, reden: 'te lang' } })).status, 400);
  for (const c of ['proefje', 'proefje2']) {
    assert.equal((await vraag('/api/beheer/codes/promo', { id: baas, body: { code: c, soort: 'lid', waarde: { tier: 2, dagen: 7 }, reden: 'proef' } })).status, 200);
  }
  assert.equal((await wissel(id, 'proefje', { dagen: 30 })).status, 400);
  const l = await wissel(id, 'proefje');
  assert.deepEqual(l.json.lid, { tier: 'hr', van: klok, tot: klok + 7 * DAG, dagen: 7 });
  const l2 = await wissel(id, 'proefje2');
  assert.deepEqual([l2.status, l2.json.code], [409, 'lid_code_gehad']);
  // minimale xp en een code die nog niet begint
  await vraag('/api/beheer/codes/promo', { id: baas, body: { code: 'later', soort: 'geld', waarde: { bedrag: 500 }, min_xp: 5000, reden: 'rang' } });
  assert.equal((await wissel(id, 'later')).json.code, 'nog_niet');
  await vraag('/api/beheer/codes/promo', { id: baas, body: { code: 'morgen', soort: 'geld', waarde: { bedrag: 500 }, van: new Date(klok + DAG).toISOString(), reden: 'morgen' } });
  assert.equal((await wissel(id, 'morgen')).status, 404);
  // uitzetten
  await vraag('/api/beheer/codes/promo', { id: baas, body: { code: 'aanuit', soort: 'geld', waarde: { bedrag: 500 }, reden: 'test' } });
  assert.equal((await vraag('/api/beheer/codes/promo/uit', { id: baas, body: { code: 'aanuit', reden: 'klaar' } })).status, 200);
  assert.equal((await wissel(id, 'aanuit')).status, 404);
  const ov = await vraag('/api/beheer/codes', { id: baas });
  assert.equal(ov.status, 200);
  assert.ok(ov.json.promo.some(p => p.code === 'WELKOM10' && p.gebruikt === 2));
  assert.ok(ov.json.partijen.length >= 1);
  assert.ok(!JSON.stringify(ov.json).match(/OW-[2-9A-Z]{4}-/), 'overzicht zonder codes');
});

test('rem: na 10 mislukte pogingen per uur wacht een account; cadeaucodes ook 30 per IP', async () => {
  const id = await account();
  for (let i = 0; i < 10; i++) assert.equal((await wissel(id, 'OW-2222-3333-' + 'ABCDEFGHJK'[i] + 'XYZ')).status, 404);
  const r = await wissel(id, 'OW-2222-3333-4444');
  assert.equal(r.status, 429);
  assert.equal(r.json.code, 'rem');
  assert.ok(Number(r.kop.get('retry-after')) > 0);
  // een geldige code werkt dan ook even niet
  const p = await partij({ aantal: 1 });
  assert.equal((await wissel(id, p.codes[0])).status, 429);
  klok += UUR;
  assert.equal((await wissel(id, p.codes[0])).status, 200);
  klok -= UUR;
  // per IP: 30 mislukte cadeaucodes van verschillende accounts
  ctx.codesRem.leeg();
  for (let i = 0; i < 30; i++) await wissel(await account(), 'OW-5555-6666-777' + '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[i]);
  assert.equal((await wissel(await account(), 'OW-5555-6666-8888')).status, 429);
});
