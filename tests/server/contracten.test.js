'use strict';
// M2-07: weekcontracten, kleine gebeurtenissen en het seizoen (server/routes/{contracten,seizoen}.js,
// server/taken/gebeurtenis.js, migratie 022). Eigen kleine app op poort 3362 met een eigen tijdelijke database
// (ow_contracten_...), samen met de klusroute en de doelen: echte klussen (overslaan) zijn de gebeurtenissen die tellen. De klok van de server is een getal dat
// de test verzet; de dobbelsteen geeft altijd 0 (klus gelukt). Na elke test klopt het grootboek met het tegoed.

const test = require('node:test');
const assert = require('node:assert/strict');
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
const gebeurtenis = require('../../server/taken/gebeurtenis');

const POORT = 3362;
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
  const naam = `ct_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren: '2000-03-01', voorwaarden_versie: 1, tier: TIER[tier], gemaakt_op: new Date(klok - 7 * DAG) }]);
  const id = r.insertId;
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  await db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [sid, id]);
  await db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
  koekje.set(id, 'ow=' + token);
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
  tdb = await tijdelijkeDb('contracten');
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

const contracten = async id => { const r = await vraag('/api/contracten', { id }); assert.equal(r.status, 200, JSON.stringify(r.json)); return r.json; };
// een gekozen contract vastzetten op bekende delen
const zetDelen = (id, week, nr, delen) => db.q('UPDATE contract SET delen = ? WHERE account_id = ? AND week = ? AND nr = ?', [JSON.stringify(delen), id, week, nr]);

// ---------------------------------------------------------------------------------------------------- contracten

test('maandag 05:00 Amsterdam: vijf aanbiedingen, dezelfde bij herladen; kies er drie, voor elk lidmaatschap', async () => {
  const bewaar = klok;
  try {
    assert.equal((await vraag('/api/contracten')).status, 401);
    // zondag 3 januari 2027 04:00 UTC = 05:00 CET is nog dezelfde week; maandag 04:00 UTC = 05:00 CET is de nieuwe
    for (const tier of ['gratis', 'vip', 'hr']) {
      const id = await account({ tier });
      klok = Date.UTC(2027, 0, 4, 3, 59, 59);
      const a = await contracten(id);
      assert.equal(a.week, '2026-12-28');
      klok = Date.UTC(2027, 0, 4, 4, 0, 0);
      const b = await contracten(id);
      assert.equal(b.week, '2027-01-04');
      assert.equal(b.weekTot, Date.UTC(2027, 0, 11, 4));
      assert.equal(b.aanbod.length, D.G.CONTRACT_AANBOD);
      assert.deepEqual((await contracten(id)).aanbod.map(c => c.id), b.aanbod.map(c => c.id));
      assert.equal(new Set(b.aanbod.map(c => c.id)).size, 5);
      for (let nr = 1; nr <= 3; nr++) assert.equal((await post('/api/contracten/kies', id, { nr })).status, 200);
      const vier = await post('/api/contracten/kies', id, { nr: 4 });
      assert.deepEqual([vier.status, vier.json.code], [409, 'kies_op']);
      assert.equal((await post('/api/contracten/kies', id, { nr: 1 })).json.code, 'al_gekozen');
      const c = await contracten(id);
      assert.equal(c.lopend.length, 3);
      assert.equal(c.aanbod.length, 2);
      // beloning voor iedereen gelijk
      assert.deepEqual(c.lopend[0].beloning, D.beloningContract(0));
    }
    // wekenwissel rond zomertijd: maandag 29 maart 2027 05:00 CEST = 03:00 UTC
    const id = await account();
    klok = Date.UTC(2027, 2, 29, 2, 59, 59);
    assert.equal((await contracten(id)).week, '2027-03-22');
    klok = Date.UTC(2027, 2, 29, 3, 0, 0);
    assert.equal((await contracten(id)).week, '2027-03-29');
  } finally { klok = bewaar; }
});

test('voortgang telt vanaf het kiezen, elke klus één keer; ophalen één keer en voor iedereen even veel', async () => {
  const uit = [];
  for (const tier of ['gratis', 'vip']) {
    const id = await account({ tier });
    const c0 = await contracten(id);
    await klus(id);                                        // vóór het kiezen: telt niet
    klok += S;
    await post('/api/contracten/kies', id, { nr: 2 });
    await zetDelen(id, c0.week, 2, [{ meter: 'klus_gelukt', n: 3 }, { meter: 'klus_gedaan', n: 2 }]);
    await klus(id, 3);                                     // drie keer ingestuurd, één klus
    let c = await contracten(id);
    let x = c.lopend.find(k => k.nr === 2);
    assert.deepEqual(x.delen.map(d => d.voortgang), [1, 1]);
    assert.equal(x.af, false);
    assert.equal((await post('/api/contracten/ophalen', id, { week: c0.week, nr: 2 })).json.code, 'niet_af');
    await klus(id, 2);
    await klus(id);
    c = await contracten(id);
    x = c.lopend.find(k => k.nr === 2);
    assert.equal(x.af, true);
    const sleutel = ulid();
    const a = await vraag('/api/contracten/ophalen', { id, body: { week: c0.week, nr: 2, opdracht: sleutel } });
    const b = await vraag('/api/contracten/ophalen', { id, body: { week: c0.week, nr: 2, opdracht: sleutel } });
    assert.equal(a.status, 200, JSON.stringify(a.json));
    assert.deepEqual(b.json, a.json);
    assert.equal((await post('/api/contracten/ophalen', id, { week: c0.week, nr: 2 })).json.code, 'al_opgehaald');
    const geld = await regels(id, 'contract', 'bank');
    assert.equal(geld.length, 1);
    assert.equal(Number(geld[0].bedrag), D.beloningContract(0).geld);
    assert.equal(a.json.reputatie[D.contract(x.id).opdrachtgever], 1);
    uit.push(a.json.opgehaald.beloning);
  }
  assert.deepEqual(uit[1], uit[0]);
});

test('niet af: schuift één week door met behoud van voortgang, daarna vervalt het zonder straf', async () => {
  const bewaar = klok;
  try {
    klok = Date.UTC(2027, 0, 8, 12);                      // vrijdag
    const id = await account();
    const c0 = await contracten(id);
    await post('/api/contracten/kies', id, { nr: 1 });
    await post('/api/contracten/kies', id, { nr: 2 });
    await zetDelen(id, c0.week, 1, [{ meter: 'klus_gelukt', n: 2 }]);
    await zetDelen(id, c0.week, 2, [{ meter: 'klus_gelukt', n: 50 }]);
    await klus(id);
    klok = Date.UTC(2027, 0, 12, 12);                     // dinsdag van de week erna
    let c = await contracten(id);
    assert.notEqual(c.week, c0.week);
    const door = c.lopend.filter(k => k.doorgeschoven);
    assert.deepEqual(door.map(k => k.nr).sort(), [1, 2]);
    assert.equal(door.find(k => k.nr === 1).delen[0].voortgang, 1);
    assert.equal(c.kiezen.gedaan, 0);                     // doorgeschoven telt niet mee voor de drie van deze week
    await klus(id);
    c = await contracten(id);
    assert.equal(c.lopend.find(k => k.week === c0.week && k.nr === 1).af, true);
    assert.equal((await post('/api/contracten/ophalen', id, { week: c0.week, nr: 1 })).status, 200);
    // twee weken na het begin: nr 2 is vervallen, zonder boeking
    const zwart = (await tegoed.lees(db, id));
    klok = Date.UTC(2027, 0, 19, 12);
    c = await contracten(id);
    assert.ok(!c.lopend.some(k => k.week === c0.week));
    assert.deepEqual(await tegoed.lees(db, id), zwart);
    const neg = await db.q('SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ? AND bedrag < 0', [id]);
    assert.equal(Number(neg[0].n), 0);
  } finally { klok = bewaar; }
});

test('drie contracten af: 60 punten elk en 40 extra, één keer', async () => {
  const bewaar = klok;
  try {
    klok = Date.UTC(2027, 0, 4, 9);                       // maandag van seizoen 1, week 1: geen inhaalbonus
    const id = await account();
    const c0 = await contracten(id);
    for (let nr = 1; nr <= 3; nr++) {
      await post('/api/contracten/kies', id, { nr });
      await zetDelen(id, c0.week, nr, [{ meter: 'klus_gedaan', n: 1 }]);
    }
    await klus(id);
    for (let nr = 1; nr <= 3; nr++) {
      const r = await post('/api/contracten/ophalen', id, { week: c0.week, nr });
      assert.equal(r.status, 200, JSON.stringify(r.json));
      assert.equal(r.json.opgehaald.beloning.punten, D.G.CONTRACT_PUNTEN);
      assert.equal(r.json.bonusPunten, nr === 3 ? D.G.CONTRACT_ALLE_PUNTEN : 0);
    }
    const s = await vraag('/api/seizoen', { id });
    assert.equal(s.json.punten, 3 * D.G.CONTRACT_PUNTEN + D.G.CONTRACT_ALLE_PUNTEN);
    assert.equal(s.json.treden, 3);
  } finally { klok = bewaar; }
});

// ---------------------------------------------------------------------------------------------------- gebeurtenissen

test('kleine gebeurtenissen: 2 per dag, 6 uur vooraf, 4 uur lang; twee keer plannen zet niets dubbel', async () => {
  const bewaar = klok;
  try {
    for (const t of [Date.UTC(2027, 2, 28, 1), Date.UTC(2027, 9, 31, 1), Date.UTC(2027, 0, 6, 12)]) {
      klok = t;
      await gebeurtenis.doe(ctx, klok);
      await gebeurtenis.doe(ctx, klok);
      const dag = TIJD.dag(klok);
      for (const d of [dag, D.plusDagen(dag, 1)]) {
        const r = await db.q("SELECT * FROM gebeurtenis WHERE ref LIKE ? ORDER BY start_op", [d + ':%']);
        assert.equal(r.length, D.G.KLEIN_PER_DAG, d);
        assert.notEqual(r[0].soort, r[1].soort);
        for (const g of r) {
          const s = new Date(g.start_op).getTime(), e = new Date(g.eind_op).getTime(), a = new Date(g.aangekondigd_op).getTime();
          assert.equal(e - s, 4 * UUR);
          assert.equal(s - a, 6 * UUR);
          assert.equal(TIJD.dag(s), d);                   // binnen de eigen speldag, in Amsterdamse tijd
          const u = TIJD.delen(s).u;
          assert.ok((u >= 10 && u <= 13) || (u >= 17 && u <= 20), `${d} ${u}:00`);
          const eff = typeof g.effect === 'string' ? JSON.parse(g.effect) : g.effect;
          for (const k of ['buit', 'hitte', 'cel', 'dealprijs']) if (eff[k] != null) assert.ok(eff[k] <= D.G.EFFECT_MAX);
        }
      }
    }
    // de nieuwsbalk: pas zichtbaar 6 uur vooraf; actief tussen start en eind
    const id = await account();
    const g = (await db.q("SELECT * FROM gebeurtenis WHERE ref = ?", [TIJD.dag(klok) + ':2']))[0];
    const s = new Date(g.start_op).getTime();
    klok = s - 6 * UUR - S;
    let r = await vraag('/api/gebeurtenissen', { id });
    assert.ok(!r.json.straks.some(x => x.ref === g.ref));
    klok = s - 6 * UUR;
    r = await vraag('/api/gebeurtenissen', { id });
    assert.ok(r.json.straks.some(x => x.ref === g.ref && x.tekst && !/[–—]/.test(x.tekst)));
    klok = s;
    assert.ok((await gebeurtenis.actief(db, klok)).some(x => x.ref === g.ref));
    klok = s + 4 * UUR;
    assert.ok(!(await gebeurtenis.actief(db, klok)).some(x => x.ref === g.ref));
    // weekritme: de uitgaansavond loopt vrijdag 18:00 tot zaterdag 03:00 Amsterdam
    const vr = Date.UTC(2027, 0, 8, 23);                  // vrijdag 8 januari, middernacht Amsterdam
    assert.ok((await gebeurtenis.actief(db, vr)).some(x => x.soort === 'uitgaansavond'));
    assert.ok(!(await gebeurtenis.actief(db, Date.UTC(2027, 0, 9, 2, 0, 1))).some(x => x.soort === 'uitgaansavond'));
  } finally { klok = bewaar; }
});

// ---------------------------------------------------------------------------------------------------- seizoen

test('seizoen: 8 weken vanaf maandag 05:00, ook over de zomertijd heen; inhaalbonus; trede één keer ophalen', async () => {
  const bewaar = klok;
  try {
    let s = D.seizoen(Date.UTC(2027, 0, 4, 4));
    assert.deepEqual([s.nr, s.week, s.naam], [1, 1, 'Havenwinter 2027']);
    assert.equal(D.seizoen(Date.UTC(2027, 0, 4, 3, 59, 59)).nr, 0);
    assert.equal(s.eind, Date.UTC(2027, 2, 1, 4));
    s = D.seizoen(Date.UTC(2027, 2, 1, 4));               // seizoen 2 loopt over 28 maart heen
    assert.deepEqual([s.nr, s.week], [2, 1]);
    assert.equal(s.eind, Date.UTC(2027, 3, 26, 3));        // 26 april 05:00 CEST
    assert.equal(D.seizoen(Date.UTC(2027, 3, 26, 2, 59, 59)).week, 8);
    assert.equal(D.seizoen(Date.UTC(2027, 3, 26, 3)).nr, 3);
    // inhaalbonus: in week 3 verwacht 10 treden; wie op 0 staat krijgt dubbel tot de grens
    assert.equal(D.seizoenPunten(10, 0, 1), 10);
    assert.equal(D.seizoenPunten(10, 0, 3), 20);
    assert.equal(D.seizoenPunten(60, 10 * 60 - 20, 3), 20 + 50);
    assert.equal(D.seizoenPunten(10, 600, 3), 10);

    klok = Date.UTC(2027, 0, 20, 12);                     // seizoen 1, week 3
    const id = await account();
    await db.q('INSERT INTO seizoen_punt (account_id, bron, seizoen, punten, basis, t) VALUES (?, ?, ?, ?, ?, ?)',
      [id, 'test:start', 1, 5 * 60, 0, new Date(klok)]);
    const v = await vraag('/api/seizoen', { id });
    assert.equal(v.status, 200, JSON.stringify(v.json));
    assert.deepEqual([v.json.seizoen.nr, v.json.seizoen.week, v.json.treden, v.json.inhaal], [1, 3, 5, true]);
    assert.equal(v.json.spoor.length, 50);
    assert.equal(v.json.spoor.find(t => t.trede === 5).geld, E.centen(0.1 * E.I(0)));
    assert.equal((await post('/api/seizoen/ophalen', id, { trede: 6 })).json.code, 'niet_af');
    const sleutel = ulid();
    const a = await vraag('/api/seizoen/ophalen', { id, body: { trede: 5, opdracht: sleutel } });
    const b = await vraag('/api/seizoen/ophalen', { id, body: { trede: 5, opdracht: sleutel } });
    assert.equal(a.status, 200, JSON.stringify(a.json));
    assert.deepEqual(b.json, a.json);
    assert.equal((await post('/api/seizoen/ophalen', id, { trede: 5 })).json.code, 'al_opgehaald');
    assert.equal((await regels(id, 'seizoen', 'bank')).length, 1);
    // een dagdoel geeft 10 punten, met de inhaalbonus 20
    const dag = (await kijk(id)).dag;
    await zet(id, 1, 'klus_n', 1);
    await klus(id);
    const r = await post('/api/doelen/ophalen', id, { dag, vak: 1 });
    assert.equal(r.json.opgehaald.beloning.punten, 20);
    // na het seizoen: een gehaalde trede van het oude seizoen kan nog worden opgehaald
    klok = Date.UTC(2027, 2, 2, 12);
    assert.equal((await post('/api/seizoen/ophalen', id, { trede: 1, seizoen: 1 })).status, 200);
    assert.equal((await vraag('/api/seizoen', { id })).json.punten, 0);
  } finally { klok = bewaar; }
});
