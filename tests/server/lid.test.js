'use strict';
// M2-12: lidmaatschap fase 0 (server/lib/lid.js, server/routes/lid.js, server/taken/lid.js).
// Eigen kleine app op poort 3341 met een eigen tijdelijke database. De klok van de server is een getal dat de test verzet.
// - de tier komt alleen uit lid_periode, op de milliseconde van de klok van de server; voorbij `tot` is het gratis;
// - twee overlappende periodes geven de hoogste, aansluitende periodes tellen als één reeks;
// - afloop raakt geen bezit, tegoed of grootboek;
// - de proefweek: vanaf Sjacheraar, 7 dagen High roller, één keer per account, ook bij gelijktijdige verzoeken;
// - geen waarde uit de browser geeft of verlengt een lidmaatschap;
// - beheer kent toe (met reden, TOTP-sessie en bevestiging), trekt in en compenseert.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const RANG = require('../../gedeeld/regels/rangen');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const lidRoutes = require('../../server/routes/lid');
const lid = require('../../server/lib/lid');
const taakLid = require('../../server/taken/lid');
const opdracht = require('../../server/lib/opdracht');
const tegoed = require('../../server/lib/tegoed');
const { tx } = require('../../server/db/tx');

const POORT = 3341;
const URL = `http://127.0.0.1:${POORT}`;
const S = 1000, MIN = 60 * S, UUR = 60 * MIN, DAG = 24 * UUR;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

let tdb, db, server, nr = 0;
let klok = Date.UTC(2026, 11, 10, 12, 0, 0);
const ctx = { log: maakLog({ stil: true }), klok: () => klok, config: { productie: false, test: true } };
const koekje = new Map();

async function account({ xp = 0, rol = 'speler' } = {}) {
  nr++;
  const naam = `ld_${nr}_${crypto.randomBytes(2).toString('hex')}`;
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
  if (xp) await geef(id, 'xp', xp);
  return id;
}

const geef = (id, munt, bedrag) => opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/lid', nu: klok }, o => o.boek(munt, bedrag, 'start'));

async function vraag(pad, { id, body, kop = {} } = {}) {
  const headers = Object.assign({}, kop);
  if (id) headers.cookie = koekje.get(id);
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(URL + pad, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
  let json = null;
  try { json = await r.json(); } catch (e) { json = null; }
  return { status: r.status, json };
}

const geefLid = (id, tier, o = {}) => tx(db.pool, c => lid.toekennen(c, Object.assign({ accountId: id, tier, bron: 'beheer', reden: 'test', nu: klok }, o)));

test.before(async () => {
  tdb = await tijdelijkeDb('lid');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 8 });
  ctx.db = db;
  const app = express();
  lidRoutes(app, ctx);
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(ctx.log));
  await new Promise((ja, nee) => { server = app.listen(POORT, '127.0.0.1', ja).on('error', nee); });
});
test.after(async () => {
  if (server) await new Promise(r => server.close(r));
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

test('zonder periode gratis; een periode geldt van van tot tot, op de milliseconde van de server', async () => {
  const id = await account();
  assert.equal(await lid.tier(db, id, klok), 'gratis');
  const begin = klok;
  const p = await geefLid(id, 'vip', { van: begin, dagen: 10 });
  assert.equal(p.tot, begin + 10 * DAG);
  assert.equal(await lid.tier(db, id, begin - 1), 'gratis', 'een milliseconde ervoor');
  assert.equal(await lid.tier(db, id, begin), 'vip');
  assert.equal(await lid.tier(db, id, p.tot - 1), 'vip', 'laatste milliseconde');
  assert.equal(await lid.tier(db, id, p.tot), 'gratis', 'op het einde precies');
  assert.deepEqual(await lid.stand(db, id, begin), { tier: 'vip', nr: 1, tot: p.tot, bron: 'beheer' });

  // de route leest dezelfde klok
  klok = p.tot - 1;
  assert.equal((await vraag('/api/lid', { id })).json.tier, 'vip');
  klok = p.tot;
  const r = await vraag('/api/lid', { id });
  assert.equal(r.status, 200);
  assert.deepEqual([r.json.tier, r.json.naam, r.json.tot], ['gratis', 'Gratis', null]);
  // de kopie in accounts geeft na tot ook niets meer, ook als de taak nog niet draaide
  const a = (await db.q('SELECT tier, tier_tot FROM accounts WHERE id = ?', [id]))[0];
  assert.equal(Number(a.tier), 1, 'kopie nog niet bijgewerkt');
  assert.equal(lid.uitAccount(a, p.tot - 1), 'vip');
  assert.equal(lid.uitAccount(a, p.tot), 'gratis');
  assert.equal(lid.uitAccount({ tier: 2, tier_tot: null }, klok), 'gratis', 'kopie zonder einde geeft niets');
  klok = begin;
});

test('overlappende periodes geven de hoogste; aansluitende periodes zijn één reeks', async () => {
  const id = await account();
  const t0 = klok;
  await geefLid(id, 'vip', { van: t0, dagen: 30 });
  await geefLid(id, 'hr', { van: t0 + DAG, dagen: 3 });
  assert.deepEqual(await lid.stand(db, id, t0), { tier: 'vip', nr: 1, tot: t0 + 30 * DAG, bron: 'beheer' });
  assert.deepEqual(await lid.stand(db, id, t0 + DAG), { tier: 'hr', nr: 2, tot: t0 + 4 * DAG, bron: 'beheer' });
  assert.equal(await lid.tier(db, id, t0 + 4 * DAG - 1), 'hr');
  assert.equal(await lid.tier(db, id, t0 + 4 * DAG), 'vip', 'na High roller valt hij terug op de lopende VIP');
  assert.equal(await lid.tier(db, id, t0 + 30 * DAG), 'gratis');

  // stapelen: een tweede VIP met dagen begint na de eerste; tot = einde van de reeks
  const p = await geefLid(id, 'vip', { dagen: 5 });
  assert.equal(p.van, t0 + 30 * DAG);
  assert.equal((await lid.stand(db, id, t0)).tot, t0 + 35 * DAG);
  assert.equal(await lid.tier(db, id, t0 + 35 * DAG - 1), 'vip');
  assert.equal(await lid.tier(db, id, t0 + 35 * DAG), 'gratis');
  const a = (await db.q('SELECT tier, tier_tot FROM accounts WHERE id = ?', [id]))[0];
  assert.deepEqual([Number(a.tier), new Date(a.tier_tot).getTime()], [1, t0 + 35 * DAG]);
});

test('afloop: de speler houdt al zijn bezit, geld en grootboek; alleen de tier wordt gratis', async () => {
  const id = await account({ xp: 5000 });
  await geef(id, 'zwart', 5000000);
  await geef(id, 'bank', 2500000);
  const p = await geefLid(id, 'vip', { van: klok, dagen: 3 });
  // als VIP 8 auto's in de garage (Gratis mag er 4) en twee zaken
  for (let i = 0; i < 8; i++) await db.q("INSERT INTO bezit (account_id, soort, ref, sinds) VALUES (?, 'auto', ?, ?)", [id, 'auto' + i, new Date(klok)]);
  for (const z of ['bakker', 'kapper']) await db.q("INSERT INTO bezit (account_id, soort, ref, sinds) VALUES (?, 'zaak', ?, ?)", [id, z, new Date(klok)]);
  const bezitVoor = await db.q('SELECT id, soort, ref, aantal, niveau FROM bezit WHERE account_id = ? ORDER BY id', [id]);
  const tegoedVoor = await tegoed.lees(db, id);
  const gbVoor = (await db.q('SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ?', [id]))[0].n;

  klok = p.tot;
  const uit = await taakLid.doe(ctx, klok);
  assert.ok(uit.bekeken >= 1);
  const a = (await db.q('SELECT tier, tier_tot, status FROM accounts WHERE id = ?', [id]))[0];
  assert.deepEqual([Number(a.tier), a.tier_tot, a.status], [0, null, 'actief']);
  assert.equal(await lid.tier(db, id, klok), 'gratis');
  assert.deepEqual(await db.q('SELECT id, soort, ref, aantal, niveau FROM bezit WHERE account_id = ? ORDER BY id', [id]), bezitVoor);
  assert.deepEqual(await tegoed.lees(db, id), tegoedVoor);
  assert.equal((await db.q('SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ?', [id]))[0].n, gbVoor);
  assert.ok((await tegoed.afstem(db, id)).ok);
  klok = p.van;
});

test('proefweek: vanaf Sjacheraar, 7 dagen High roller, één keer per account, ook bij gelijktijdige verzoeken', async () => {
  const laag = await account({ xp: RANG.RANGEN[3].xp - 1 });
  const nee = await vraag('/api/lid/proef', { id: laag, body: { opdracht: ulid() } });
  assert.deepEqual([nee.status, nee.json.code], [403, 'rang_te_laag']);
  assert.equal((await vraag('/api/lid', { id: laag })).json.proef.kan, false);

  const id = await account({ xp: RANG.RANGEN[3].xp });
  const ov = await vraag('/api/lid', { id });
  assert.deepEqual(ov.json.proef, { kan: true, gebruikt: false, vanafRang: 3, dagen: 7 });
  const begin = klok;
  // twee verzoeken tegelijk, elk met een eigen sleutel: samen één proefweek
  const [a, b] = await Promise.all([
    vraag('/api/lid/proef', { id, body: { opdracht: ulid() } }),
    vraag('/api/lid/proef', { id, body: { opdracht: ulid() } })
  ]);
  const st = [a.status, b.status].sort();
  assert.deepEqual(st, [200, 409]);
  const goed = a.status === 200 ? a : b;
  assert.deepEqual(goed.json.gestart, { van: begin, tot: begin + 7 * DAG });
  assert.equal(goed.json.tier, 'hr');
  assert.equal(goed.json.gestart.tot - goed.json.gestart.van, 7 * DAG);
  const rij = await db.q("SELECT tier, bron FROM lid_periode WHERE account_id = ?", [id]);
  assert.deepEqual(rij.map(r => [Number(r.tier), r.bron]), [[2, 'proef']]);

  // later nog eens: geweigerd, ook na afloop
  klok = begin + 7 * DAG;
  assert.equal(await lid.tier(db, id, klok), 'gratis', 'na precies 7 dagen voorbij');
  const weer = await vraag('/api/lid/proef', { id, body: { opdracht: ulid() } });
  assert.deepEqual([weer.status, weer.json.code], [409, 'proef_gebruikt']);
  assert.equal((await db.q('SELECT COUNT(*) AS n FROM lid_periode WHERE account_id = ?', [id]))[0].n, 1);
  assert.deepEqual((await vraag('/api/lid', { id })).json.proef, { kan: false, gebruikt: true, vanafRang: 3, dagen: 7 });
  klok = begin;

  // wie al High roller is, verspilt zijn proefweek niet
  const hr = await account({ xp: RANG.RANGEN[3].xp });
  await geefLid(hr, 'hr', { van: klok, dagen: 2 });
  const al = await vraag('/api/lid/proef', { id: hr, body: { opdracht: ulid() } });
  assert.deepEqual([al.status, al.json.code], [409, 'al_hr']);
  assert.equal(Number((await db.q('SELECT proef_gebruikt FROM accounts WHERE id = ?', [hr]))[0].proef_gebruikt), 0);
});

test('geen enkele waarde uit de browser geeft of verlengt een lidmaatschap', async () => {
  const id = await account({ xp: RANG.RANGEN[3].xp });
  const ver = klok + 3650 * DAG;
  const vals = { 'x-ow-tijd': String(ver), 'x-tier': '2', date: new Date(ver).toUTCString() };
  // de proefweek negeert alles behalve de sleutel: geen VIP, geen 365 dagen, geen eigen einde, geen andere bron
  const p0 = await vraag('/api/lid/proef', { id, kop: vals,
    body: { opdracht: ulid(), tier: 1, dagen: 365, tot: ver, van: klok - DAG, bron: 'beheer', nu: ver, account: 1 } });
  assert.deepEqual([p0.status, p0.json.code], [400, 'onbekend_veld'], 'velden die de route niet kent: geweigerd (lib/velden.js)');
  const p = await vraag('/api/lid/proef', { id, kop: vals, body: { opdracht: ulid() } });
  assert.equal(p.status, 200, JSON.stringify(p.json));
  assert.deepEqual(p.json.gestart, { van: klok, tot: klok + 7 * DAG });
  assert.deepEqual((await db.q('SELECT tier, bron, van, tot FROM lid_periode WHERE account_id = ?', [id])).map(r =>
    [Number(r.tier), r.bron, new Date(r.van).getTime(), new Date(r.tot).getTime()]), [[2, 'proef', klok, klok + 7 * DAG]]);

  const g = await account();
  // geen route die een tier aanneemt van een speler
  for (const pad of ['/api/lid', '/api/lid/koop', '/api/lid/toekennen', '/api/lid/verleng', '/api/lid/tier']) {
    const r = await vraag(pad, { id: g, body: { opdracht: ulid(), tier: 2, dagen: 30, plan: 'hr_jaar_los' } });
    assert.equal(r.status, 404, pad);
  }
  // een spelerssessie op beheer: niets; ook niet als hij de rol beheer heeft maar geen beheersessie
  for (const pad of ['/api/beheer/lid/toekennen', '/api/beheer/lid/compensatie', '/api/beheer/lid/intrekken']) {
    const r = await vraag(pad, { id: g, body: { account: g, tier: 2, dagen: 30, reden: 'zelf doen', periode: 1 } });
    assert.equal(r.status, 401, pad);
  }
  await db.q("UPDATE accounts SET rol = 'beheer' WHERE id = ?", [g]);
  assert.equal((await vraag('/api/beheer/lid/toekennen', { id: g, body: { account: g, tier: 2, dagen: 30, reden: 'zelf doen' } })).status, 401);
  await db.q("UPDATE accounts SET rol = 'speler' WHERE id = ?", [g]);
  // ook een kopie in accounts die (door een fout of oude gegevens) op High roller staat, geeft niets
  await db.q('UPDATE accounts SET tier = 2, tier_tot = NULL WHERE id = ?', [g]);
  assert.equal(await lid.tier(db, g, klok), 'gratis');
  assert.equal((await vraag('/api/lid', { id: g, kop: vals })).json.tier, 'gratis');
  assert.equal((await db.q('SELECT COUNT(*) AS n FROM lid_periode WHERE account_id = ?', [g]))[0].n, 0);
  // "mail me als het kan" verandert alleen dat vinkje
  assert.equal((await vraag('/api/lid/mail', { id: g, body: { aan: true, tier: 2 } })).status, 400, 'een tier in het verzoek: geweigerd');
  const m = await vraag('/api/lid/mail', { id: g, body: { aan: true } });
  assert.deepEqual([m.status, m.json.mailLid], [200, true]);
  assert.equal(await lid.tier(db, g, klok), 'gratis');
});

test('beheer: toekennen met reden en bevestiging, stapelen, einddatum, intrekken en compensatie', async () => {
  const baas = await account({ rol: 'beheer' });
  const sp = await account();
  const zonderReden = await vraag('/api/beheer/lid/toekennen', { id: baas, body: { account: sp, tier: 'vip', dagen: 30 } });
  assert.deepEqual([zonderReden.status, zonderReden.json.code], [400, 'reden']);
  assert.equal((await vraag('/api/beheer/lid/toekennen', { id: baas, body: { account: sp, tier: 3, dagen: 30, reden: 'winactie' } })).status, 400);
  assert.equal((await vraag('/api/beheer/lid/toekennen', { id: baas, body: { account: sp, tier: 'vip', dagen: 0, reden: 'winactie' } })).status, 400);

  const t0 = klok;
  const a = await vraag('/api/beheer/lid/toekennen', { id: baas, body: { account: sp, tier: 'vip', dagen: 30, reden: 'winactie januari' } });
  assert.equal(a.status, 200, JSON.stringify(a.json));
  assert.deepEqual([a.json.periode.van, a.json.periode.tot, a.json.stand.tier], [t0, t0 + 30 * DAG, 'vip']);
  // nog eens 30 dagen VIP: sluit aan
  const b = await vraag('/api/beheer/lid/toekennen', { id: baas, body: { account: `#${sp}`, tier: 1, dagen: 30, reden: 'verlenging' } });
  assert.deepEqual([b.json.periode.van, b.json.stand.tot], [t0 + 30 * DAG, t0 + 60 * DAG]);
  // High roller met een einddatum: begint nu, loopt ernaast
  const c = await vraag('/api/beheer/lid/toekennen', { id: baas, body: { account: sp, tier: 'hr', tot: new Date(t0 + 2 * DAG).toISOString(), reden: 'compensatie storing' } });
  assert.deepEqual([c.json.periode.van, c.json.periode.tot, c.json.stand.tier, c.json.stand.tot], [t0, t0 + 2 * DAG, 'hr', t0 + 2 * DAG]);
  const log = await db.q("SELECT actie, reden, account_id FROM beheer_log WHERE door = ? ORDER BY id", [baas]);
  assert.deepEqual(log.map(r => [r.actie, r.reden, Number(r.account_id)]),
    [['lid_toekennen', 'winactie januari', sp], ['lid_toekennen', 'verlenging', sp], ['lid_toekennen', 'compensatie storing', sp]]);

  // zonder opnieuw bevestigen geen toekenning
  await db.q('UPDATE sessies SET bevestigd_tot = NULL WHERE account_id = ?', [baas]);
  const nb = await vraag('/api/beheer/lid/toekennen', { id: baas, body: { account: sp, tier: 'vip', dagen: 1, reden: 'zonder code' } });
  assert.deepEqual([nb.status, nb.json.code], [403, 'bevestig']);
  await db.q('UPDATE sessies SET bevestigd_tot = ? WHERE account_id = ?', [new Date(Date.now() + 10 * MIN), baas]);

  // intrekken: meteen terug naar VIP; de rij blijft staan
  const ov = await vraag(`/api/beheer/lid/${sp}`, { id: baas });
  assert.equal(ov.status, 200);
  const hrId = ov.json.periodes.find(p => p.tier === 'hr').id;
  klok = t0 + UUR;
  const i = await vraag('/api/beheer/lid/intrekken', { id: baas, body: { periode: hrId, reden: 'per ongeluk' } });
  assert.equal(i.status, 200, JSON.stringify(i.json));
  assert.equal(i.json.stand.tier, 'vip');
  assert.equal(await lid.tier(db, sp, klok), 'vip');
  assert.equal(await lid.tier(db, sp, klok - 1), 'vip', 'ingetrokken telt ook terug in de tijd niet meer');
  assert.equal((await db.q('SELECT COUNT(*) AS n FROM lid_periode WHERE account_id = ?', [sp]))[0].n, 3);
  assert.equal((await vraag('/api/beheer/lid/intrekken', { id: baas, body: { periode: hrId, reden: 'nog eens' } })).status, 409);

  // compensatie: alleen wie nu lid is, in zijn eigen tier, achter zijn eigen reeks
  const gratis = await account();
  const comp = await vraag('/api/beheer/lid/compensatie', { id: baas, body: { dagen: 2, reden: 'storing 10 december' } });
  assert.equal(comp.status, 200);
  assert.ok(comp.json.accounts >= 1);
  assert.equal((await lid.stand(db, sp, klok)).tot, t0 + 62 * DAG);
  assert.equal(await lid.tier(db, gratis, klok), 'gratis');
  assert.equal((await db.q("SELECT COUNT(*) AS n FROM lid_periode WHERE account_id = ? AND bron = 'compensatie'", [gratis]))[0].n, 0);
  klok = t0;
});

test('taak lid: een periode die later begint, zet de kopie op tijd; afloop zet hem terug', async () => {
  const id = await account();
  const t0 = klok;
  await geefLid(id, 'hr', { van: t0 + UUR, dagen: 1 });
  let a = (await db.q('SELECT tier FROM accounts WHERE id = ?', [id]))[0];
  assert.equal(Number(a.tier), 0, 'nog niet begonnen');
  klok = t0 + UUR + MIN;
  await taakLid.doe(ctx, klok);
  a = (await db.q('SELECT tier, tier_tot FROM accounts WHERE id = ?', [id]))[0];
  assert.deepEqual([Number(a.tier), new Date(a.tier_tot).getTime()], [2, t0 + UUR + DAG]);
  klok = t0 + UUR + DAG;
  await taakLid.doe(ctx, klok);
  a = (await db.q('SELECT tier, tier_tot FROM accounts WHERE id = ?', [id]))[0];
  assert.deepEqual([Number(a.tier), a.tier_tot], [0, null]);
  klok = t0;
});
