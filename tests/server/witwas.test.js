'use strict';
// M2-04: witwassen, belasting en de nachttaak (routes/witwas.js, lib/belasting.js, taken/nacht.js).
// Eigen kleine app op poort 3282 met een eigen tijdelijke database (ow_witwas_...), met de routes bezit en witwas.
// Toeval komt uit een rij die de test vult (ctx.worp); leeg = 0,99 (alles lukt). Na elke test klopt het grootboek tot op
// de cent met het tegoed (tegoed.afstem).

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const E = require('../../gedeeld/regels/eenheden');
const RANG = require('../../gedeeld/regels/rangen');
const LID = require('../../gedeeld/regels/lid');
const T = require('../../gedeeld/regels/tijden');
const TIJD = require('../../gedeeld/tijd');
const ZAKEN = require('../../gedeeld/data/zaken');
const PANDEN = require('../../gedeeld/data/panden');
const AUTOS = require('../../gedeeld/data/autos');
const WONINGEN = require('../../gedeeld/data/woningen');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const { geefLid } = require('../hulp/lid');
const bezit = require('../../server/routes/bezit');
const witwas = require('../../server/routes/witwas');
const belasting = require('../../server/lib/belasting');
const nacht = require('../../server/taken/nacht');
const planner = require('../../server/taken/planner');
const opdracht = require('../../server/lib/opdracht');
const tegoed = require('../../server/lib/tegoed');

const POORT = 3282;
const URL = `http://127.0.0.1:${POORT}`;
const S = 1000, MIN = 60 * S, UUR = 60 * MIN, DAG = 24 * UUR;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

let tdb, db, server, nr = 0;
const BEGIN = Date.UTC(2026, 11, 10, 6, 0, 0);     // 10 december 2026, 07:00 Amsterdam
let klok = BEGIN;
const worpen = [];
const ctx = { log: maakLog({ stil: true }), klok: () => klok, worp: () => (worpen.length ? worpen.shift() : 0.99), config: { productie: false, test: true } };
const koekje = new Map();
const TIER = { gratis: 0, vip: 1, hr: 2 };

const geef = (id, munt, bedrag) => opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/witwas', nu: klok }, o => o.boek(munt, bedrag, 'start'));

async function account({ tier = 'gratis', rang = 19, bank = 1e12, zwart = 1e11, geboren = '1990-03-01' } = {}) {
  nr++;
  const naam = `ww_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren, voorwaarden_versie: 1, tier: TIER[tier], gemaakt_op: new Date(klok - 30 * DAG) }]);
  const id = r.insertId;
  await geefLid(db, id, TIER[tier]);                      // lidmaatschap uit lid_periode (lib/lid.js)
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

async function vraag(pad, { id, body } = {}) {
  const headers = {};
  if (id) headers.cookie = koekje.get(id);
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(URL + pad, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, json: await r.json() };
}
const post = (pad, id, body = {}) => vraag(pad, { id, body: Object.assign({ opdracht: ulid() }, body) });
const was = (id, route, extra) => post('/api/witwas', id, Object.assign({ route }, extra));
const regels = (id, soort, munt) => db.q(`SELECT munt, bedrag FROM grootboek WHERE account_id = ? AND soort = ?${munt ? ' AND munt = ?' : ''} ORDER BY id`,
  munt ? [id, soort, munt] : [id, soort]);
const saldo = async id => tegoed.lees(db, id);
const route = (ov, naam) => ov.json.routes.find(r => r.id === naam);

async function gestolenAuto(id, klasse = 'sport') {
  const k = AUTOS.klasse(klasse);
  const r = await db.q(`INSERT INTO bezit (account_id, soort, ref, inleg, sinds, data) VALUES (?, 'auto', ?, ?, ?, ?)`,
    [id, k.id, k.basis, new Date(klok), JSON.stringify({ staat: 1, gestolen: true })]);
  return Number(r.insertId);
}

test.before(async () => {
  tdb = await tijdelijkeDb('witwas');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 6 });
  ctx.db = db;
  const app = express();
  bezit(app, ctx);
  witwas(app, ctx);
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(ctx.log));
  await new Promise((ja, nee) => { server = app.listen(POORT, '127.0.0.1', ja).on('error', nee); });
});
test.afterEach(async () => {
  const a = await tegoed.afstem(db);
  assert.ok(a.ok, JSON.stringify(a.verschillen));
  klok = BEGIN;
  worpen.length = 0;
});
test.after(async () => {
  if (server) await new Promise(r => server.close(r));
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

test('de routetabel: geen route onder 12%, ook niet op zijn goedkoopst', () => {
  const R = witwas.ROUTES;
  assert.deepEqual(Object.keys(R), ['zaak', 'kees', 'kassa', 'crypto', 'vastgoed', 'auto']);
  assert.equal(witwas.KOSTEN_MIN, 0.12);
  assert.ok(R.zaak.KOSTEN - R.zaak.HANDEL_MAX >= 0.12);
  assert.ok(R.kees.KOSTEN_LAAGST >= 0.12);
  assert.ok(R.kassa.KOSTEN >= 0.12);
  assert.ok(R.vastgoed.KOSTEN >= 0.12);
  assert.ok(R.auto.KOSTEN >= 0.12);
  assert.ok(R.crypto.OPSLAG + R.crypto.BEURS < 0.12);   // daarom de ondergrens in de code
});

test('alle zes routes: kosten minstens 12% en nooit boven het dagplafond', async () => {
  const id = await account();
  const t0 = await saldo(id);
  assert.equal((await post('/api/bezit/zaak/koop', id, { zaak: 'rederij' })).status, 200);
  await db.q('INSERT INTO casino_speler_dag (account_id, dag, verwacht_verlies) VALUES (?, ?, ?)', [id, TIJD.dag(klok), 100000]);
  const ov = await vraag('/api/witwas', { id });
  assert.equal(ov.status, 200);
  const cap = {
    zaak: ZAKEN.witwasCapaciteit(ZAKEN.zaak('rederij'), 1),
    kees: E.centen(E.I(19)),
    kassa: Math.min(20 * 100000, E.centen(0.5 * E.I(19))),
    crypto: E.centen(0.5 * E.I(19))
  };
  const verwachtK = { zaak: 0.15, kees: 0.35, kassa: 0.12 };
  for (const naam of ['zaak', 'kees', 'kassa', 'crypto']) {
    assert.equal(route(ov, naam).plafond, cap[naam], naam);
    const te = await was(id, naam, { bedrag: cap[naam] + 1 });
    assert.deepEqual([te.status, te.json.code], [409, 'plafond'], naam);
    if (naam === 'crypto') worpen.push(0, 0.99);         // goedkoopste koers, geen melding
    const ok = await was(id, naam, { bedrag: cap[naam] });
    assert.equal(ok.status, 200, naam + ' ' + JSON.stringify(ok.json));
    const k = naam === 'crypto' ? 0.12 : verwachtK[naam];
    assert.equal(ok.json.gestart.verwacht, Math.floor(cap[naam] * (1 - k)), naam);
    assert.ok(ok.json.gestart.verwacht <= 0.88 * cap[naam], naam);
    assert.equal((await was(id, naam, { bedrag: 10000 })).json.code, 'loopt', naam);
    klok = ok.json.gestart.klaar;
    const na = await vraag('/api/witwas', { id });
    assert.equal(na.json.afgerond.length, 1, naam);
    assert.equal(na.json.afgerond[0].wit, ok.json.gestart.verwacht, naam);
    // plafond op: ook € 100 extra kan vandaag niet meer
    const nog = await was(id, naam, { bedrag: 10000 });
    assert.deepEqual([nog.status, nog.json.code, nog.json.ruimte], [409, 'plafond', 0], naam);
    klok = BEGIN;
  }
  // crypto met de duurste koers: 9% + 8% = 17%
  const id2 = await account();
  worpen.push(0.999, 0.99);
  const c = await was(id2, 'crypto', { bedrag: 1000000 });
  assert.equal(c.json.gestart.verwacht, Math.floor(1000000 * (1 - (0.09 + 0.999 * 0.08))));

  // route 5: vastgoed onder de tafel, hooguit 30% van de koopsom zwart; 12% kosten op het zwarte deel
  const p = PANDEN.pand('studio');
  const zmax = PANDEN.zwartMax(p.basis);
  assert.equal((await post('/api/bezit/pand/koop', id, { pand: p.id, zwart: zmax + 1 })).json.code, 'plafond');
  const s1 = await saldo(id);
  const pk = await post('/api/bezit/pand/koop', id, { pand: p.id, zwart: zmax });
  assert.equal(pk.status, 200, JSON.stringify(pk.json));
  const s2 = await saldo(id);
  const gedekt = Math.floor(zmax * 0.88);
  assert.equal(pk.json.gekocht.gedekt, gedekt);
  assert.equal(s1.zwart - s2.zwart, zmax);
  assert.equal(s1.bank - s2.bank, p.basis - gedekt + PANDEN.overdracht(p.basis));

  // route 6: auto met papieren, 25%, hooguit 2 per dag
  const autos = [await gestolenAuto(id), await gestolenAuto(id), await gestolenAuto(id)];
  const basis = AUTOS.klasse('sport').basis;
  const a1 = await was(id, 'auto', { id: autos[0] });
  assert.equal(a1.status, 200, JSON.stringify(a1.json));
  assert.equal(a1.json.gestart.verwacht, Math.floor(basis * 0.75));
  klok = a1.json.gestart.klaar;
  await vraag('/api/witwas', { id });
  assert.equal((await was(id, 'auto', { id: autos[1] })).status, 200);
  klok += T.duur('witwasAuto', 'gratis') * S;
  const a3 = await was(id, 'auto', { id: autos[2] });
  assert.deepEqual([a3.status, a3.json.code], [409, 'plafond']);
  // een gestolen auto verkoop je niet zomaar aan een particulier
  assert.equal((await post('/api/bezit/auto/verkoop', id, { id: autos[2], via: 'particulier' })).json.code, 'witwassen');

  // samen: wat wit werd is nooit meer dan 0,88 × wat erin ging, per ronde
  const rondes = await db.q("SELECT route, bedrag, uit, status FROM witwas WHERE account_id = ? AND status <> 'loopt'", [id]);
  assert.equal(new Set(rondes.map(r => r.route)).size, 6);
  for (const r of rondes) assert.ok(Number(r.uit) <= 0.88 * Number(r.bedrag), JSON.stringify(r));
  void t0;
});

test('dagplafond volgt het lidmaatschap (×1 / ×1,25 / ×1,5); kosten zijn voor iedereen gelijk', async () => {
  const g = await vraag('/api/witwas', { id: await account() });
  const v = await vraag('/api/witwas', { id: await account({ tier: 'vip' }) });
  const h = await vraag('/api/witwas', { id: await account({ tier: 'hr' }) });
  assert.equal(route(v, 'kees').plafond, E.centen(E.I(19) * LID.witwasPlafond.vip));
  assert.equal(route(h, 'kees').plafond, E.centen(E.I(19) * 1.4));   // de lijn, 19 dec
  for (const n of ['kees', 'crypto']) {
    assert.equal(route(g, n).kosten, route(v, n).kosten);
    assert.equal(route(g, n).kosten, route(h, n).kosten);
  }
  assert.equal(route(g, 'auto').plafond, route(h, 'auto').plafond);
});

test('witwassen boekt precies één keer af en één keer bij; opnieuw versturen en verversen verandert niets', async () => {
  const id = await account();
  const s0 = await saldo(id);
  const sleutel = ulid();
  const bedrag = 5000000;
  const a = await vraag('/api/witwas', { id, body: { route: 'kees', bedrag, opdracht: sleutel } });
  const b = await vraag('/api/witwas', { id, body: { route: 'kees', bedrag, opdracht: sleutel } });
  assert.equal(a.status, 200);
  assert.deepEqual(b.json, a.json);
  assert.deepEqual((await regels(id, 'witwas_in')).map(r => [r.munt, Number(r.bedrag)]), [['zwart', -bedrag]]);
  // de ronde loopt: de uitkomst gaat niet naar de browser
  const loopt = await vraag('/api/witwas', { id });
  assert.equal(loopt.json.rondes[0].wit, null);
  assert.equal(JSON.stringify(loopt.json).includes('uitkomst'), false);
  klok = a.json.gestart.klaar;
  await vraag('/api/witwas', { id });
  await vraag('/api/witwas', { id });
  await nacht.doe(ctx, klok);
  await vraag('/api/witwas', { id });
  const uit = await regels(id, 'witwas_uit');
  assert.deepEqual(uit.map(r => [r.munt, Number(r.bedrag)]), [['bank', Math.floor(bedrag * 0.65)]]);
  const s1 = await saldo(id);
  assert.equal(s0.zwart - s1.zwart, bedrag);
  // de band werkt op de som: wie dit bedrag laat wassen, betaalt de volgende keer niet minder
  const ov = await vraag('/api/witwas', { id });
  assert.equal(route(ov, 'kees').kosten, 0.35);

  // de uitkomst ligt vast bij de start: Kees gaat ervandoor, ook als de rest van de worpen goed is
  const id2 = await account();
  worpen.push(0.001);
  const m = await was(id2, 'kees', { bedrag });
  assert.equal(m.status, 200);
  assert.equal(m.json.gestart.verwacht, Math.floor(bedrag * 0.65));
  for (let i = 0; i < 3; i++) await vraag('/api/witwas', { id: id2 });   // verversen
  klok = m.json.gestart.klaar;
  const na = await vraag('/api/witwas', { id: id2 });
  assert.deepEqual(na.json.afgerond.map(r => [r.uitkomst, r.wit, r.zwartTerug]), [['mislukt', 0, Math.floor(bedrag * 0.5)]]);
  assert.equal((await regels(id2, 'witwas_uit', 'bank')).length, 0);
  assert.equal((await regels(id2, 'witwas_uit', 'zwart')).length, 1);
});

test('controle bij de eigen zaak: beslag en FIOD +20; rang en leeftijd tellen', async () => {
  const id = await account();
  await post('/api/bezit/zaak/koop', id, { zaak: 'fietsenmaker' });
  const cap = ZAKEN.witwasCapaciteit(ZAKEN.zaak('fietsenmaker'), 1);
  worpen.push(0.0001);
  const r = await was(id, 'zaak', { bedrag: cap });
  klok = r.json.gestart.klaar;
  const na = await vraag('/api/witwas', { id });
  assert.equal(na.json.afgerond[0].uitkomst, 'mislukt');
  assert.equal(na.json.afgerond[0].wit, Math.floor(cap * 0.85) - Math.floor(cap * 0.4));
  assert.equal(Number((await db.q('SELECT fiod FROM justitie WHERE account_id = ?', [id]))[0].fiod), 20);

  const zonder = await account();
  assert.equal((await was(zonder, 'zaak', { bedrag: 10000 })).json.code, 'geen_zaak');
  const jong = await account({ geboren: '2010-03-01' });
  assert.equal((await was(jong, 'kassa', { bedrag: 10000 })).json.code, 'leeftijd');
  const laag = await account({ rang: 1 });
  assert.equal((await was(laag, 'kees', { bedrag: 10000 })).json.code, 'rang_te_laag');
  assert.equal((await was(laag, 'onbekend', { bedrag: 10000 })).status, 400);
  assert.equal((await was(id, 'kees', { bedrag: 99 })).status, 400);
  const arm = await account({ zwart: 20000 });
  assert.equal((await was(arm, 'kees', { bedrag: 30000 })).json.code, 'te_weinig');
});

test('vermogensbelasting: tarief per schijf, en de nachttaak twee keer draaien boekt één keer', async () => {
  // rang 10, 200 × I(10) wit op de bank: 0,3% over 30 tot 150 × I en 0,6% over 150 tot 200 × I
  const I = E.I(10);
  const id = await account({ rang: 10, bank: E.centen(200 * I), zwart: 1e9 });
  const verwacht = Math.floor((120 * I) * 0.003 + (E.centen(200 * I) - 150 * I) * 0.006);
  assert.equal(belasting.bedrag(E.centen(200 * I), 10), verwacht);
  assert.equal(belasting.bedrag(E.centen(30 * I), 10), 0);
  // zwart telt niet; wit vermogen = bank
  const morgen = await belasting.morgen(db, id, 10, klok);
  assert.equal(morgen.bedrag, verwacht);

  const p = planner.maak(ctx, { taken: [nacht] });
  const r1 = await p.draai('nacht');
  assert.ok(r1.gedraaid && !r1.fout, JSON.stringify(r1));
  await p.draai('nacht');
  await Promise.all([nacht.doe(ctx, klok), nacht.doe(ctx, klok), nacht.doe(ctx, klok + MIN)]);
  const b = await regels(id, 'belasting_vermogen');
  assert.deepEqual(b.map(r => Number(r.bedrag)), [-verwacht]);
  assert.equal((await db.q('SELECT COUNT(*) AS n FROM nacht_dag WHERE account_id = ?', [id]))[0].n, 1);

  // de volgende speldag (na 05:00) weer één keer
  klok = BEGIN + DAG;
  await nacht.doe(ctx, klok);
  await nacht.doe(ctx, klok);
  assert.equal((await regels(id, 'belasting_vermogen')).length, 2);
  // voor 05:00 is het nog dezelfde speldag: niets erbij
  klok = Date.UTC(2026, 11, 12, 3, 30);       // 04:30 Amsterdam
  await nacht.doe(ctx, klok);
  assert.equal((await regels(id, 'belasting_vermogen')).length, 2);
});

test('nachttaak: huur van de woning één keer per dag, uitgezet na 3 dagen achterstand; nooit meer dan op de bank staat', async () => {
  const w = WONINGEN.woning('kamer');
  const id = await account({ rang: 2, bank: w.huur * 2, zwart: 0 });
  assert.equal((await post('/api/bezit/woning', id, { woning: w.id, wijze: 'huur' })).status, 200);
  await nacht.doe(ctx, klok);                        // vandaag al betaald bij het huren
  assert.equal((await regels(id, 'huur')).length, 1);
  klok = BEGIN + DAG;
  await nacht.doe(ctx, klok);
  await nacht.doe(ctx, klok);
  assert.equal((await regels(id, 'huur')).length, 2);
  for (let d = 2; d <= 4; d++) { klok = BEGIN + d * DAG; await nacht.doe(ctx, klok); }
  assert.equal((await regels(id, 'huur')).length, 2);
  assert.deepEqual(await bezit.woningEffect(db, id), WONINGEN.effect('brug'));
  assert.equal((await saldo(id)).bank, 0);
});
