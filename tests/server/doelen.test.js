'use strict';
// M2-06: dagdoelen, de reeks met pauzedagen en XP-boosts (server/routes/doelen.js, gedeeld/data/doelen.js, migratie 021).
// De routes draaien in een eigen kleine app op poort 3361 met een eigen tijdelijke database (ow_doelen_...), samen met de
// klusroute: echte klussen (overslaan) zijn de gebeurtenissen die de doelen tellen. De klok van de server is een getal dat
// de test verzet; de dobbelsteen geeft altijd 0 (klus gelukt). Na elke test klopt het grootboek met het tegoed.

const test = require('node:test');
const assert = require('node:assert/strict');
const { geefLid } = require('../hulp/lid');
const crypto = require('node:crypto');
const express = require('express');
const D = require('../../gedeeld/data/doelen');
const E = require('../../gedeeld/regels/eenheden');
const RANG = require('../../gedeeld/regels/rangen');
const TIJD = require('../../gedeeld/tijd');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const klusRoute = require('../../server/routes/klus');
const doelenRoute = require('../../server/routes/doelen');
const contractenRoute = require('../../server/routes/contracten');
const seizoenRoute = require('../../server/routes/seizoen');
const opdracht = require('../../server/lib/opdracht');
const tegoed = require('../../server/lib/tegoed');

const POORT = 3361;
const URL = `http://127.0.0.1:${POORT}`;
const S = 1000, MIN = 60 * S, UUR = 60 * MIN, DAG = 24 * UUR;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');
const TIER = { gratis: 0, vip: 1, hr: 2 };

let tdb, db, server, nr = 0;
// dinsdag 15 december 2026, 10:00 in Amsterdam (09:00 UTC)
let klok = Date.UTC(2026, 11, 15, 9, 0, 0);
const ctx = { log: maakLog({ stil: true }), klok: () => klok, worp: () => 0, config: { productie: false, test: true } };
const koekje = new Map();

async function account({ tier = 'gratis', xp = 0 } = {}) {
  nr++;
  const naam = `do_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren: '2000-03-01', voorwaarden_versie: 1, tier: TIER[tier], gemaakt_op: new Date(klok - 7 * DAG) }]);
  const id = r.insertId;
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  await db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [sid, id]);
  await db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
  koekje.set(id, 'ow=' + token);
  await geefLid(db, id, tier);                     // het lidmaatschap komt uit lid_periode (lib/lid.js), niet uit accounts.tier
  if (xp) await opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/doelen', nu: klok }, o => o.boek('xp', xp, 'start'));
  return id;
}

async function vraag(pad, { id, body } = {}) {
  const headers = {};
  if (id) headers.cookie = koekje.get(id);
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(URL + pad, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, json: await r.json() };
}

const kijk = async id => { const r = await vraag('/api/doelen', { id }); assert.equal(r.status, 200, JSON.stringify(r.json)); return r.json; };
const post = (pad, id, body) => vraag(pad, { id, body: Object.assign({ opdracht: ulid() }, body) });
const RANG0 = ['bedelen', 'zakkenrollen', 'winkeldief'];
let klusNr = 0;
// één geslaagde klus (overslaan), met dezelfde sleutel `keer` keer ingestuurd; de klok loopt 61 s door
async function klus(id, keer = 1) {
  klok += 61 * S;
  const body = { klus: RANG0[klusNr++ % RANG0.length], opdracht: ulid() };
  let eerste;
  for (let i = 0; i < keer; i++) {
    const r = await vraag('/api/klus/overslaan', { id, body });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    if (!eerste) eerste = r.json; else assert.deepEqual(r.json, eerste);
  }
  assert.equal(eerste.uitslag.gelukt, true);
  return eerste.uitslag;
}
// een doel van vandaag vastzetten op een bekend doel (de trekking zelf test de eenheid hieronder)
async function zet(id, vak, doelId, n, altN = null) {
  const dag = TIJD.dag(klok);
  await db.q('UPDATE doel SET doel_id = ?, n = ?, alt_n = ? WHERE account_id = ? AND dag = ? AND vak = ?', [doelId, n, altN, id, dag, vak]);
}
const regels = (id, soort, munt) => db.q('SELECT bedrag, ref FROM grootboek WHERE account_id = ? AND soort = ? AND munt = ? ORDER BY id', [id, soort, munt]);

test.before(async () => {
  tdb = await tijdelijkeDb('doelen');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 6 });
  ctx.db = db;
  const app = express();
  klusRoute(app, ctx);
  contractenRoute(app, ctx);
  doelenRoute(app, ctx);
  seizoenRoute(app, ctx);
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(ctx.log));
  await new Promise((ja, nee) => { server = app.listen(POORT, '127.0.0.1', ja).on('error', nee); });
});
test.after(async () => {
  if (server) await new Promise(r => server.close(r));
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});
test.afterEach(async () => {
  const a = await tegoed.afstem(db);
  assert.ok(a.ok, 'grootboek en tegoed lopen uiteen: ' + JSON.stringify(a.verschillen));
});

// ---------------------------------------------------------------------------------------------------- regels zonder database

test('dagwissel om 05:00 Amsterdam, ook in de nachten van zomer- en wintertijd', () => {
  const geval = [
    // [UTC, verwachte speldag]
    [Date.UTC(2027, 2, 28, 2, 59, 59), '2027-03-27'],   // zomertijd begint: 04:59:59 CEST bestaat, nog de vorige dag
    [Date.UTC(2027, 2, 28, 3, 0, 0), '2027-03-28'],     // 05:00 CEST
    [Date.UTC(2027, 2, 27, 3, 59, 59), '2027-03-26'],   // de dag ervoor nog wintertijd: 04:59:59 CET
    [Date.UTC(2027, 2, 27, 4, 0, 0), '2027-03-27'],
    [Date.UTC(2027, 9, 31, 3, 59, 59), '2027-10-30'],   // wintertijd begint om 03:00 CEST → 02:00 CET; 04:59:59 CET
    [Date.UTC(2027, 9, 31, 4, 0, 0), '2027-10-31'],
    [Date.UTC(2027, 9, 30, 2, 59, 59), '2027-10-29'],   // de zaterdag ervoor nog zomertijd
    [Date.UTC(2027, 9, 30, 3, 0, 0), '2027-10-30']
  ];
  for (const [t, dag] of geval) assert.equal(TIJD.dag(t), dag, new Date(t).toISOString());
  // een speldag rond de klokwissel duurt 23 of 25 uur; de wissel valt steeds om 05:00 wandtijd
  assert.equal(TIJD.volgendeWissel(Date.UTC(2027, 2, 27, 12)) - TIJD.dagBegin(Date.UTC(2027, 2, 27, 12)), 23 * UUR);
  assert.equal(TIJD.volgendeWissel(Date.UTC(2027, 9, 30, 12)) - TIJD.dagBegin(Date.UTC(2027, 9, 30, 12)), 25 * UUR);
  assert.equal(doelenRoute.dagStart('2027-03-28'), Date.UTC(2027, 2, 28, 3));
  assert.equal(doelenRoute.dagStart('2027-10-31'), Date.UTC(2027, 9, 31, 4));
});

test('de reeks: twee pauzedagen per week breken niets, de derde halveert, nooit naar 0', () => {
  const dagen = (van, n) => Array.from({ length: n }, (_, i) => D.plusDagen(van, i));
  // maandag 4 januari 2027: 5 dagen gespeeld, zaterdag en zondag niet, maandag weer
  let r = D.reeks(dagen('2027-01-04', 5).concat(['2027-01-11']), '2027-01-11');
  assert.equal(r.lengte, 6);
  assert.equal(r.gemistDezeWeek, 0);
  // vandaag nog niets: geen gemiste dag
  r = D.reeks(dagen('2027-01-04', 5), '2027-01-09');
  assert.deepEqual([r.lengte, r.gemistDezeWeek, r.pauzeOver], [5, 0, 2]);
  // drie dagen gemist in één week: pas de derde halveert
  r = D.reeks(dagen('2027-01-04', 5).concat(['2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14', '2027-01-18']), '2027-01-18');
  // week 1: 9 en 10 gemist (pauze) → 5, dan 9; week 2: 15, 16, 17 gemist; de derde (17) halveert 9 → 4; 18: 5
  assert.equal(r.lengte, 5);
  assert.equal(r.beste, 9);
  // een maand weg: de reeks halveert hooguit eens per week en zakt nooit naar 0
  r = D.reeks(['2027-01-04'], '2027-02-15');
  assert.equal(r.lengte, 1);
  r = D.reeks(dagen('2027-01-04', 20), '2027-03-01');
  assert.ok(r.lengte >= 1 && r.beste === 20);
  // reeksboost: elke week waarin de reeks minstens 3 was
  r = D.reeks(dagen('2027-01-04', 10), '2027-01-13');
  assert.deepEqual(r.weken, ['2027-01-04', '2027-01-11']);
});

test('trekken: zelfde speler en dag geeft dezelfde doelen; alleen meetbare doelen; Perfect heeft een alternatief', () => {
  const sp = { id: 42, rang: 4, tier: 0, zaken: 0, focus: 'wit', recent: [] };
  const a = [1, 2, 3].map(v => D.trek(sp, '2027-01-05', v, [], 0).id);
  const b = [1, 2, 3].map(v => D.trek(sp, '2027-01-05', v, [], 0).id);
  assert.deepEqual(a, b);
  assert.equal(D.POOL.length, 30);
  for (const d of D.POOL) {
    if (/Perfect/.test(d.tekst)) assert.ok(d.alt && d.alt.meter !== d.meter, `${d.id} eist Perfect zonder alternatief`);
    if (d.meter) assert.ok(doelenRoute.METERS[d.meter], `${d.id}: meter ${d.meter} bestaat niet`);
  }
  for (const c of D.CONTRACTEN) for (const x of c.delen) assert.ok(doelenRoute.METERS[x.meter], `${c.id}: meter ${x.meter} bestaat niet`);
  // een gratis speler krijgt nooit een stad-doel; familie-doelen zijn nog niet te meten en worden niet getrokken
  for (let i = 0; i < 200; i++) {
    for (let v = 1; v <= 3; v++) {
      const d = D.trek({ id: i, rang: 12, tier: 0, zaken: 9, focus: 'familie', recent: [] }, '2027-02-01', v, [], 0);
      assert.ok(!/^stad_|^fam_/.test(d.id), d.id);
    }
  }
});

test('rekensom: alle beloningen samen binnen 15% van het daginkomen I(r)', () => {
  const R = D.REKENSOM;
  assert.equal(R.plafond, 0.15);
  // gewone speler: dagdoelen op 5 van de 7 dagen, drie contracten per week, het seizoensgeld
  assert.ok(R.gewoneSpeler <= R.plafond, `gewone speler ${R.gewoneSpeler}`);
  // wie alles haalt, komt zonder plafond boven 15%; het weekplafond van de server vangt dat (test hieronder)
  assert.ok(R.alles > R.plafond);
  for (const r of [0, 7, 19]) {
    const I = E.I(r);
    assert.equal(D.plafondWeek(r), E.centen(7 * 0.15 * I));
    // per doel 2%, alle drie 4%, contract 15% van I(r); voor elk lidmaatschap hetzelfde (geen tier in de functie)
    assert.equal(D.beloningDoel(r).geld, E.centen(0.02 * I));
    assert.equal(D.beloningAlle(r).geld, E.centen(0.04 * I));
    assert.equal(D.beloningContract(r).geld, E.centen(0.15 * I));
    assert.ok(Number.isSafeInteger(D.beloningDoel(r).geld));
  }
});

// ---------------------------------------------------------------------------------------------------- met de server

test('zonder account 401; drie doelen voor vandaag, dezelfde bij herladen; de klok van de browser telt niet', async () => {
  assert.equal((await vraag('/api/doelen')).status, 401);
  const id = await account();
  const a = await kijk(id);
  assert.equal(a.dag, TIJD.dag(klok));
  assert.equal(a.doelen.length, 3);
  assert.deepEqual(a.doelen.map(d => d.vak), [1, 2, 3]);
  assert.equal(a.volgendeWissel, TIJD.volgendeWissel(klok));
  const b = await kijk(id);
  assert.deepEqual(b.doelen.map(d => d.id), a.doelen.map(d => d.id));
  assert.equal((await post('/api/doelen/ophalen', id, { dag: a.dag, vak: 1 })).json.code, 'niet_af');
  assert.equal((await vraag('/api/doelen/ophalen', { id, body: { dag: a.dag, vak: 1 } })).json.code, 'opdracht_ontbreekt');
});

test('de dagwissel van de doelen valt om 05:00 Amsterdam op de klok van de server, ook rond zomertijd', async () => {
  const bewaar = klok;
  try {
    const id = await account();
    for (const [voor, na] of [[Date.UTC(2027, 2, 28, 2, 59, 59), Date.UTC(2027, 2, 28, 3, 0, 0)],
      [Date.UTC(2027, 9, 31, 3, 59, 59), Date.UTC(2027, 9, 31, 4, 0, 0)]]) {
      klok = voor;
      const a = await kijk(id);
      klok = na;
      const b = await kijk(id);
      assert.equal(D.plusDagen(a.dag, 1), b.dag);
      assert.equal(a.volgendeWissel, na);
      // de doelen van gisteren staan nog (gestapeld), die van vandaag zijn nieuw
      assert.equal(b.doelen.filter(d => !d.gestapeld).length, 3);
      assert.ok(b.doelen.filter(d => d.gestapeld).every(d => d.dag === a.dag));
    }
  } finally { klok = bewaar; }
});

test('een doel telt elke gebeurtenis één keer, ook bij dubbel insturen; ophalen één keer', async () => {
  const id = await account();
  const dag = (await kijk(id)).dag;
  await zet(id, 1, 'klus_n', 3);
  await klus(id, 3);                                     // dezelfde klus drie keer ingestuurd
  let v = await kijk(id);
  assert.equal(v.doelen.find(d => d.vak === 1).voortgang, 1);
  await klus(id, 2);
  v = await kijk(id);
  assert.equal(v.doelen.find(d => d.vak === 1).voortgang, 2);
  assert.equal(v.doelen.find(d => d.vak === 1).af, false);
  await klus(id);
  v = await kijk(id);
  const d1 = v.doelen.find(d => d.vak === 1);
  assert.equal(d1.af, true);
  // ophalen: zelfde sleutel twee keer → zelfde antwoord, één boeking; nieuwe sleutel → al opgehaald
  const sleutel = ulid();
  const a = await vraag('/api/doelen/ophalen', { id, body: { dag, vak: 1, opdracht: sleutel } });
  const b = await vraag('/api/doelen/ophalen', { id, body: { dag, vak: 1, opdracht: sleutel } });
  assert.equal(a.status, 200, JSON.stringify(a.json));
  assert.deepEqual(b.json, a.json);
  assert.equal((await post('/api/doelen/ophalen', id, { dag, vak: 1 })).json.code, 'al_opgehaald');
  const geld = await regels(id, 'dagdoel', 'bank');
  assert.equal(geld.length, 1);
  assert.equal(Number(geld[0].bedrag), D.beloningDoel(0).geld);
  assert.equal(a.json.opgehaald.beloning.geld, D.beloningDoel(0).geld);
  assert.equal(a.json.opgehaald.beloning.punten, D.G.DOEL_PUNTEN * 2);   // seizoen in week ≥ 2: inhaalbonus voor een nieuwe speler
  assert.equal((await regels(id, 'dagdoel', 'xp')).length, 1);
  const p = await db.q('SELECT COUNT(*) AS n FROM seizoen_punt WHERE account_id = ?', [id]);
  assert.equal(Number(p[0].n), 1);
});

test('een doel dat Perfect eist, is ook te halen met het alternatief', async () => {
  const id = await account();
  await kijk(id);
  await zet(id, 2, 'klus_schoon', 2, 4);
  for (let i = 0; i < 3; i++) await klus(id);
  let d = (await kijk(id)).doelen.find(x => x.vak === 2);
  assert.deepEqual([d.af, d.voortgang, d.alt.voortgang], [false, 0, 3]);
  await klus(id);
  d = (await kijk(id)).doelen.find(x => x.vak === 2);
  assert.equal(d.af, true);
  // en wie wel Perfect haalt: twee kaartjes met oordeel Perfect (rechtstreeks in de tabel)
  const id2 = await account();
  await kijk(id2);
  await zet(id2, 2, 'klus_schoon', 2, 4);
  for (let i = 0; i < 2; i++) {
    klok += S;
    await db.q(`INSERT INTO klus_ticket (id, account_id, soort, ref, bron, zaad, start_op, status, uitslag, klaar_op)
      VALUES (?, ?, 'klus', 'bedelen', 'klik', 1, ?, 'klaar', ?, ?)`,
    [ulid(), id2, new Date(klok - 20 * S), JSON.stringify({ telt: 'gespeeld', gelukt: true, oordeel: 'Perfect', buit: 0, xp: 0 }), new Date(klok)]);
  }
  d = (await kijk(id2)).doelen.find(x => x.vak === 2);
  assert.equal(d.af, true);
});

test('alle drie gehaald: bonus één keer; gratis en VIP krijgen hetzelfde', async () => {
  const uit = {};
  for (const tier of ['gratis', 'vip', 'hr']) {
    const id = await account({ tier });                  // rang 0 bij het begin
    const dag = (await kijk(id)).dag;
    for (let v = 1; v <= 3; v++) await zet(id, v, 'klus_n', 1);
    await klus(id);
    const r = [];
    for (let v = 1; v <= 3; v++) {
      const x = await post('/api/doelen/ophalen', id, { dag, vak: v });
      assert.equal(x.status, 200, JSON.stringify(x.json));
      r.push(x.json.opgehaald.beloning, x.json.bonus);
    }
    assert.equal(r[1], null);
    assert.equal(r[3], null);
    // de bonus in W van je rang na het derde doel (Straatschoffie is sinds M2-25 90 XP: de XP van de doelen geeft rang 1)
    const rangNu = Number((await db.q('SELECT rang FROM tegoed WHERE account_id = ?', [id]))[0].rang);
    assert.ok(r[5] && r[5].geld === D.beloningAlle(rangNu).geld, JSON.stringify(r[5]));
    uit[tier] = r;
    assert.equal((await regels(id, 'dagdoel', 'bank')).length, 4);
  }
  assert.deepEqual(uit.vip, uit.gratis);
  assert.deepEqual(uit.hr, uit.gratis);
});

test('ruilen: gratis 1, VIP 2 per dag; een geruild doel telt vanaf het ruilen', async () => {
  const g = await account();
  const v0 = await kijk(g);
  const r1 = await post('/api/doelen/ruil', g, { vak: 3 });
  assert.equal(r1.status, 200, JSON.stringify(r1.json));
  assert.notEqual(r1.json.doelen.find(d => d.vak === 3 && !d.gestapeld).id, v0.doelen.find(d => d.vak === 3).id);
  assert.equal((await post('/api/doelen/ruil', g, { vak: 2 })).json.code, 'ruil_op');
  const v = await account({ tier: 'vip' });
  await kijk(v);
  assert.equal((await post('/api/doelen/ruil', v, { vak: 1 })).status, 200);
  assert.equal((await post('/api/doelen/ruil', v, { vak: 1 })).status, 200);
  assert.equal((await post('/api/doelen/ruil', v, { vak: 1 })).json.code, 'ruil_op');
  // een klus vóór het ruilen telt niet voor het nieuwe doel
  const h = await account({ tier: 'hr' });
  await kijk(h);
  await klus(h);
  klok += S;
  await post('/api/doelen/ruil', h, { vak: 1 });
  await zet(h, 1, 'klus_n', 1);
  assert.equal((await kijk(h)).doelen.find(d => d.vak === 1).voortgang, 0);
  await klus(h);
  assert.equal((await kijk(h)).doelen.find(d => d.vak === 1).af, true);
});

test('niet gehaald blijft 2 dagen staan; gehaald blijft ophaalbaar, ook na lang wegblijven', async () => {
  const bewaar = klok;
  try {
    const id = await account();
    const dag0 = (await kijk(id)).dag;
    await zet(id, 1, 'klus_n', 2);
    await zet(id, 2, 'klus_n', 1);
    await zet(id, 3, 'klus_n', 99);
    await klus(id);                                      // vak 2 af, vak 1 half
    klok += DAG;
    await klus(id);                                      // dag 2: vak 1 van gisteren telt door
    let v = await kijk(id);
    assert.equal(v.doelen.find(d => d.dag === dag0 && d.vak === 1).af, true);
    klok += 3 * DAG;                                     // na drie dagen: niets van dag0 meer open, wel ophaalbaar
    v = await kijk(id);
    const oud = v.doelen.filter(d => d.dag === dag0);
    assert.deepEqual(oud.map(d => d.vak).sort(), [1, 2]);
    assert.ok(oud.every(d => d.af && !d.opgehaald));
    assert.equal((await post('/api/doelen/ophalen', id, { dag: dag0, vak: 2 })).status, 200);
    // vak 3 van dag0 (niet gehaald) is na 3 dagen weg; nooit meer dan 6 open
    assert.ok(!v.doelen.some(d => d.dag === dag0 && d.vak === 3));
    assert.ok(v.doelen.filter(d => !d.af).length <= D.G.OPEN_MAX);
  } finally { klok = bewaar; }
});

test('reeks met pauzedagen via de server; mijlpaal 14 betaalt één keer; reeksboost en extra XP één keer per klus', async () => {
  const bewaar = klok;
  try {
    const id = await account();
    // 14 speldagen met een dagdoel, op zaterdag en zondag van de eerste week niets (pauzedagen)
    let gespeeld = 0;
    while (gespeeld < 14) {
      const dag = (await kijk(id)).dag;
      const wd = (new Date(D.dagNr(dag) * DAG).getUTCDay() + 6) % 7 + 1;
      if (!(gespeeld >= 3 && gespeeld < 6 && (wd === 6 || wd === 7))) {
        await zet(id, 1, 'klus_n', 1);
        await klus(id);
        gespeeld++;
      }
      const r = (await kijk(id)).reeks;
      assert.equal(r.lengte, gespeeld, dag);
      klok += DAG;
    }
    const v = await kijk(id);
    assert.ok(v.reeks.mijlpalen.some(m => m.dagen === 14));
    const geld = (await regels(id, 'dagdoel', 'bank')).filter(r => r.ref === 'reeks:14');
    assert.equal(geld.length, 1);
    // 0,3 × I(r) van de rang op het moment van de mijlpaal (sinds M2-25 is Straatschoffie 90 XP: de speler is dan al rang 1 of hoger)
    const rangNu = Number((await db.q('SELECT rang FROM tegoed WHERE account_id = ?', [id]))[0].rang);
    assert.ok([...Array(rangNu + 1).keys()].some(r => Number(geld[0].bedrag) === E.centen(0.3 * E.I(r))), String(geld[0].bedrag));
    await kijk(id);
    assert.equal((await regels(id, 'dagdoel', 'bank')).filter(r => r.ref === 'reeks:14').length, 1);
    // reeksboost: gratis speler heeft er minstens één (vanaf 3 dagen), lidboost niet
    assert.ok(v.boost.reeks >= 1);
    assert.equal(v.boost.lid, 0);
    const aan = await post('/api/doelen/boost', id, {});
    assert.equal(aan.status, 200, JSON.stringify(aan.json));
    assert.equal(aan.json.boost.actief.tot, klok + D.G.BOOST_MS);
    assert.equal((await post('/api/doelen/boost', id, {})).json.code, 'boost_loopt');
    const u = await klus(id, 2);
    await kijk(id);
    await kijk(id);
    const extra = (await regels(id, 'klus_xp', 'xp')).filter(r => /^boost:/.test(r.ref));
    assert.equal(extra.length, 1);
    assert.equal(Number(extra[0].bedrag), Math.round(u.xp * D.G.BOOST_DEEL));
    // na 30 minuten geen extra XP meer
    klok += D.G.BOOST_MS;
    await klus(id);
    await kijk(id);
    assert.equal((await regels(id, 'klus_xp', 'xp')).filter(r => /^boost:/.test(r.ref)).length, 1);
  } finally { klok = bewaar; }
});

// de lijn (L1, 19 december): de XP-boost is voor iedereen gelijk (LID.xpBoost), dus geen extra lidboost
test('lidboost: VIP en High roller krijgen geen eigen boost meer, de XP-boost is gelijk', async () => {
  for (const [tier, n] of [['vip', 0], ['hr', 0]]) {
    const id = await account({ tier });
    assert.equal((await kijk(id)).boost.lid, n);
    for (let i = 0; i < n; i++) {
      const r = await post('/api/doelen/boost', id, { bron: 'lid' });
      assert.equal(r.status, 200, JSON.stringify(r.json));
      klok += D.G.BOOST_MS;
    }
    assert.equal((await post('/api/doelen/boost', id, { bron: 'lid' })).json.code, 'geen_boost');
  }
  const g = await account();
  assert.equal((await post('/api/doelen/boost', g, {})).json.code, 'geen_boost');
});

test('weekplafond: alles halen blijft binnen 15% van I(r) per dag; de gewone speler krijgt alles', async () => {
  // een maandag 06:00: een hele week voor de boeg
  const bewaar = klok;
  try {
    klok = Date.UTC(2026, 11, 21, 5, 0, 0);
    const ruimte = async id => (await kijk(id)).plafond;
    async function vul(id, dagen) {
      // dagdoelen van `dagen` dagen gehaald (rechtstreeks in de tabel) en drie contracten af
      const vandaag = TIJD.dag(klok);
      for (let i = 0; i < dagen; i++) {
        const dag = D.plusDagen(vandaag, -i);
        await db.q('INSERT IGNORE INTO doel_dag (account_id, dag, rang, ruil, gemaakt_op) VALUES (?, ?, 0, 0, ?)', [id, dag, new Date(klok)]);
        for (let v = 1; v <= 3; v++) {
          await db.q(`INSERT INTO doel (account_id, dag, vak, doel_id, n, van, tot, af_op, af_dag) VALUES (?, ?, ?, 'klus_n', 1, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE af_op = VALUES(af_op), af_dag = VALUES(af_dag)`,
          [id, dag, v, new Date(klok - DAG), new Date(klok + DAG), new Date(klok - S), vandaag]);
        }
      }
      const week = D.maandag(vandaag);
      for (let n = 1; n <= 3; n++) {
        await db.q(`INSERT INTO contract (account_id, week, nr, contract_id, rang, delen, gekozen_op, tot, af_op) VALUES (?, ?, ?, 'straatwerk', 0, ?, ?, ?, ?)`,
          [id, week, n, JSON.stringify([{ meter: 'klus_gelukt', n: 1 }]), new Date(klok - UUR), new Date(klok + 9 * DAG), new Date(klok - S)]);
      }
      // seizoenspunten genoeg voor 30 treden
      await db.q('INSERT INTO seizoen_punt (account_id, bron, seizoen, punten, basis, t) VALUES (?, ?, ?, ?, ?, ?)',
        [id, 'test:vul', D.seizoen(klok).nr, 30 * D.G.TREDE_PUNTEN, 0, new Date(klok)]);
    }
    async function haalAlles(id, dagen) {
      const vandaag = TIJD.dag(klok);
      for (let i = 0; i < dagen; i++) {
        for (let v = 1; v <= 3; v++) {
          const r = await post('/api/doelen/ophalen', id, { dag: D.plusDagen(vandaag, -i), vak: v });
          assert.equal(r.status, 200, JSON.stringify(r.json));
        }
      }
      for (let n = 1; n <= 3; n++) {
        const r = await post('/api/contracten/ophalen', id, { week: D.maandag(vandaag), nr: n });
        assert.equal(r.status, 200, JSON.stringify(r.json));
      }
      for (let t = 5; t <= 30; t += 5) {
        const r = await post('/api/seizoen/ophalen', id, { trede: t });
        assert.equal(r.status, 200, JSON.stringify(r.json));
      }
    }
    const som = async id => {
      const r = await db.q(`SELECT COALESCE(SUM(bedrag), 0) AS s FROM grootboek WHERE account_id = ? AND munt = 'bank'
        AND soort IN ('dagdoel', 'contract', 'seizoen')`, [id]);
      return Number(r[0].s);
    };
    const I = E.I(10);
    // wie alles haalt: 7 dagen, 3 contracten, 6 geldtreden. Zonder plafond 0,70 + 0,45 + 0,6 × I; met plafond 1,05 × I
    // rang 10 met ruimte tot de volgende rang: de XP uit de doelen verandert de rang (en dus I(r)) niet
    const R10 = RANG.RANGEN[10].xp + 100;
    // al lang rang 10: sinds de misbruikronde (A2-9) betaalt een doel op de rang van het moment van halen (uit het grootboek)
    const lang = async id => { await db.q("UPDATE grootboek SET t = t - INTERVAL 60 DAY WHERE account_id = ? AND munt = 'xp'", [id]); return id; };
    const max = await lang(await account({ xp: R10 }));
    await vul(max, 7);
    await haalAlles(max, 7);
    const mx = await som(max);
    assert.ok(mx <= E.centen(7 * D.G.PLAFOND_DEEL * I), `alles: ${mx}`);
    assert.equal(mx, D.plafondWeek(10));
    assert.equal((await ruimte(max)).ruimte, 0);
    // gewone speler: 5 van de 7 dagen, 3 contracten en het seizoensgeld van één week (1/8 van 0,6 × I)
    const gewoon = await lang(await account({ xp: R10 }));
    await vul(gewoon, 5);
    const vandaag = TIJD.dag(klok);
    for (let i = 0; i < 5; i++) for (let v = 1; v <= 3; v++) await post('/api/doelen/ophalen', gewoon, { dag: D.plusDagen(vandaag, -i), vak: v });
    for (let n = 1; n <= 3; n++) await post('/api/contracten/ophalen', gewoon, { week: D.maandag(vandaag), nr: n });
    const verwacht = 5 * (3 * D.beloningDoel(10).geld + D.beloningAlle(10).geld) + 3 * D.beloningContract(10).geld;
    assert.equal(await som(gewoon), verwacht);
    assert.ok(verwacht + E.centen(0.6 * I / 8) <= D.plafondWeek(10));
    assert.ok((verwacht + E.centen(0.6 * I / 8)) / 7 / I <= D.G.PLAFOND_DEEL);
    // de week erna is er weer ruimte
    klok += 7 * DAG;
    assert.equal((await ruimte(max)).ruimte, D.plafondWeek(10));
  } finally { klok = bewaar; }
});

test('XP uit dagdoelen telt mee in de daggrens van XP zonder energie', async () => {
  const id = await account({ xp: RANG.RANGEN[5].xp });
  const rang = RANG.stand(RANG.RANGEN[5].xp).rang;
  const dag = (await kijk(id)).dag;
  // de daggrens is al vol met training
  const grens = Math.ceil(RANG.xpGrensDag ? RANG.xpGrensDag(rang) : 0.4 * 1000 * E.X(rang));
  await opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/doelen', nu: klok }, o => o.boek('xp', grens, 'training_xp'));
  await zet(id, 1, 'klus_n', 1);
  await klus(id);
  const r = await post('/api/doelen/ophalen', id, { dag, vak: 1 });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.opgehaald.beloning.xp, Math.round(D.beloningDoel(rang).xp * 0.25));
});

test('speeltest eenvoud punt 13: het bedrag op de kaart is wat je bij ophalen krijgt, ook als je rang intussen steeg', async () => {
  const id = await account();                            // rang 0 als de doelen gehaald worden
  const dag = (await kijk(id)).dag;
  for (let v = 1; v <= 3; v++) await zet(id, v, 'klus_n', 1);
  await klus(id);
  klok += 60 * 1000;
  await opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/doelen', nu: klok }, o => o.boek('xp', 3000, 'start'));
  const rangNu = Number((await db.q('SELECT rang FROM tegoed WHERE account_id = ?', [id]))[0].rang);
  assert.ok(rangNu > 0 && D.beloningDoel(rangNu).geld > D.beloningDoel(0).geld, 'de rang is intussen hoger');
  for (let v = 1; v <= 3; v++) {
    klok += 1000;
    const voor = await kijk(id);
    const getoond = voor.doelen.find(d => d.dag === dag && d.vak === v).beloning;
    assert.equal(getoond.geld, D.beloningDoel(0).geld, 'de rang van het moment van halen');
    const alle = voor.alleDrie.beloning;
    const x = await post('/api/doelen/ophalen', id, { dag, vak: v });
    assert.equal(x.status, 200, JSON.stringify(x.json));
    assert.equal(x.json.opgehaald.beloning.geld, getoond.geld, `doel ${v}: geld`);
    assert.equal(x.json.opgehaald.beloning.xp, getoond.xp, `doel ${v}: XP`);
    if (v === 3) assert.equal(x.json.bonus.geld, alle.geld, 'alle drie: het getoonde bedrag');
  }
});
