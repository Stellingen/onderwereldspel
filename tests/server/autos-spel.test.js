'use strict';
// Carjacken als minigame (server/routes/autos.js): een ticket per aanpak met zaad, stand en minimale duur; afronden rekent
// de invoer na met gedeeld/mg/carjack.js en laat de score meetellen in de kans (kansVoor + 30 × (s − 0,5)); overslaan,
// stoppen, weglopen, te snel en vervalste invoer geven de vaste overslaan-uitkomst (s 0,3, kansVoor − 6). Idempotent; het
// dagplafond, de wachttijd en de garagegrens blijven; één open ticket over alle soorten.
// De invoer van een eerlijke speler komt uit de echte lus van de browser (public/klik/src/mg/mg-lus.js in een vm, zoals de
// speeltests), dus naspelen op de server en spelen in de browser worden hier tegen elkaar gelegd.
// Eigen app op een eigen poort (OW_AUTOS_SPEL_POORT, standaard 5347) met een eigen tijdelijke database.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const RANG = require('../../gedeeld/regels/rangen');
const MG = require('../../gedeeld/mg/tabel');
const CJ = require('../../gedeeld/mg/carjack');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const { geefLid } = require('../hulp/lid');
const autos = require('../../server/routes/autos');
const opdracht = require('../../server/lib/opdracht');
const tegoed = require('../../server/lib/tegoed');
const bron = require('../../server/lib/bron');
const H = require('../speel/mg/mg-klus-hulp');

const { AUTO } = autos;
const POORT = Number(process.env.OW_AUTOS_SPEL_POORT) || 5347;
const URL = `http://127.0.0.1:${POORT}`;
const S = 1000, MIN = 60 * S, UUR = 60 * MIN;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

let tdb, db, server, nr = 0;
let klok = Date.UTC(2026, 11, 10, 6, 0, 0);
const worpen = [];
const zaad = MG.rng(5);
const ctx = { log: maakLog({ stil: true }), klok: () => klok, config: { productie: false, test: true },
  worp: () => (worpen.length ? worpen.shift() : zaad()) };
const koekje = new Map();
const kern = H.laadKern(['carjack']);

async function account({ tier = 0, rang = 5, zwart = 0 } = {}) {
  nr++;
  const naam = `as_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren: '2000-03-01', voorwaarden_versie: 1, tier, gemaakt_op: new Date(klok - 7 * 24 * UUR) }]);
  const id = r.insertId;
  await geefLid(db, id, tier);
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  await db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [sid, id]);
  await db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
  koekje.set(id, 'ow=' + token);
  const doe = fn => opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/autos-spel', nu: klok }, fn);
  if (rang > 0) await doe(o => o.boek('xp', RANG.RANGEN[rang].xp, 'start'));
  if (zwart > 0) await doe(o => o.boek('zwart', zwart, 'start'));
  return id;
}

async function vraag(pad, { id, body } = {}) {
  const headers = {};
  if (id) headers.cookie = koekje.get(id);
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(URL + pad, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, json: await r.json() };
}
const post = (pad, id, body) => vraag(pad, { id, body: Object.assign({ opdracht: ulid() }, body) });
const start = (id, aanpak, extra) => post('/api/autos/stelen/start', id, Object.assign({ aanpak }, extra));
const autosVan = id => db.q("SELECT * FROM bezit WHERE account_id = ? AND soort = 'auto'", [id]);

// bots zoals de speeltest van carjacken (tests/speel/mg/carjack.test.js)
function perfect(v) {
  const V = CJ.VARIANTEN[v]; let g = -1;
  return st => {
    if (st.fase !== 'ronde' || st.ronde === g) return null;
    g = st.ronde;
    if (V.soort === 'timing') return [{ actie: 'druk', t: st.doel }];
    if (V.soort === 'reactie') return [{ actie: V.plekken ? 'kies' : 'druk', waarde: V.plekken ? st.plek : null, t: st.teken + 20 }];
    return [{ actie: 'kies', waarde: st.goed, t: st.begin + 400 }];
  };
}
// helft goed: om en om perfect en een ronde laten lopen
function half(v) { const p = perfect(v); return (st, t) => (st.fase === 'ronde' && st.ronde % 2 === 1 ? null : p(st, t)); }
// speel het spel van een start in de echte lus van de browser; geeft wat de browser naar /einde stuurt
function speel(s, bot, bron = 'toets') {
  const def = { id: s.spel, tabel: CJ.VARIANTEN[s.aanpak].tabel, logica: CJ.VARIANTEN[s.aanpak] };
  const u = kern.MG.sim(def, Object.assign({}, s.mg, { zaad: s.zaad, mg: s.spel }), bot, { bron });
  return { ticket: s.ticket, s: u.s, duur_ms: u.duur_ms, treffers: u.treffers, missers: u.missers, fouten: u.fouten, precies: u.precies,
    invoer: JSON.parse(JSON.stringify(u.invoer)) };
}

test.before(async () => {
  tdb = await tijdelijkeDb('autosspel');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 6 });
  ctx.db = db;
  const app = express();
  autos(app, ctx);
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

test('naspelen (Node): de invoer van de echte browserlus geeft dezelfde tellingen, voor elke aanpak, toets en tik', () => {
  for (const v of AANPAKKEN()) {
    for (const [rang, ruim] of [[3, false], [12, false], [19, true]]) {
      const mg = autos.mgVoor(rang, ruim);
      const st = MG.stand('carjack-' + v, mg);
      for (let z = 1; z <= 12; z++) {
        for (const [bot, bron] of [[perfect(v), 'toets'], [half(v), 'tik'], [() => null, 'toets']]) {
          const e = speel({ spel: 'carjack-' + v, aanpak: v, zaad: z, mg, ticket: '1' }, bot, bron);
          const n = autos.naspelen(v, st, z, e.invoer);
          assert.ok(n && n.klaar, `${v} zaad ${z}`);
          assert.ok(e.treffers <= n.treffers && e.precies <= n.precies && e.fouten >= n.fouten,
            `${v} rang ${rang} zaad ${z} ${bron}: browser ${JSON.stringify([e.treffers, e.precies, e.fouten])} naspelen ${JSON.stringify([n.treffers, n.precies, n.fouten])}`);
          assert.ok(Math.abs(n.duurMs - e.duur_ms) <= 10, `${v} duur ${n.duurMs} tegen ${e.duur_ms}`);
        }
      }
    }
  }
  // een tik op het veld zonder keuze telt als de goede keuze (ruim); een verzonnen actie of tijd is geen invoer
  const mg = autos.mgVoor(5, false), st = MG.stand('carjack-oprit', mg);
  const e = speel({ spel: 'carjack-oprit', aanpak: 'oprit', zaad: 3, mg, ticket: '1' }, perfect('oprit'));
  const zonder = e.invoer.map(x => x.slice(0, 2));
  assert.equal(autos.naspelen('oprit', st, 3, zonder).treffers, e.treffers);
  assert.equal(autos.naspelen('oprit', st, 3, [['vlieg', 100]]), null);
  assert.equal(autos.naspelen('oprit', st, 3, [['kies', -5, 0]]), null);
  assert.equal(autos.naspelen('oprit', st, 3, 'alles goed'), null);
  assert.equal(autos.naspelen('oprit', st, 3, Array.from({ length: 301 }, (_, i) => ['kies', i, 0])), null);
});
function AANPAKKEN() { return autos.AANPAKKEN; }

test('start per aanpak: zaad, stand en minDuur; perfect spelen telt mee in de kans en geeft een auto', async () => {
  const id = await account({ rang: 6 });
  const o = await vraag('/api/autos', { id });
  assert.equal(o.status, 200);
  assert.deepEqual(o.json.aanpakken.map(a => a.id), ['tank', 'bezorger', 'licht', 'garage', 'tik', 'oprit']);
  assert.equal(o.json.poging, null);
  const kv = o.json.kans;
  assert.equal(o.json.kansOverslaan, Math.round((kv - 0.06) * 1000) / 1000);
  // geen of een onbekende aanpak
  assert.equal((await start(id, 'raam')).json.code, 'aanpak');
  assert.equal((await post('/api/autos/stelen/start', id, {})).json.code, 'aanpak');
  const s = await start(id, 'licht');
  assert.equal(s.status, 200);
  const st = MG.stand('carjack-licht', s.json.mg);
  assert.equal(s.json.spel, 'carjack-licht');
  assert.equal(s.json.minDuurMs, st.minDuurMs);
  assert.equal(s.json.rondes, st.rondes);
  assert.ok(Number.isInteger(s.json.zaad));
  assert.equal(s.json.vandaag, 1, 'de start telt als poging');
  assert.equal(s.json.poging.ticket, s.json.ticket, 'GET ziet de open poging (verversen)');
  // de open poging komt terug in GET, met hetzelfde zaad: verder spelen na een verversing
  const g = await vraag('/api/autos', { id });
  assert.deepEqual([g.json.poging.ticket, g.json.poging.zaad, g.json.poging.spel], [s.json.ticket, s.json.zaad, 'carjack-licht']);
  const e = speel(s.json, perfect('licht'));
  assert.ok(e.s >= 0.99);
  klok += e.duur_ms + 4 * S;
  worpen.push(0.01, 0.0, 0.5);                           // gelukt, hoogste open klasse, midden van de spreiding
  const body = Object.assign({ opdracht: ulid() }, e);
  const a = await vraag('/api/autos/stelen/einde', { id, body });
  assert.equal(a.status, 200, JSON.stringify(a.json));
  const u = a.json.uitslag;
  assert.equal(u.telt, 'gespeeld');
  assert.equal(u.s, e.s);
  assert.equal(u.kansVoor, kv);
  assert.equal(u.kans, Math.round((kv + 0.3 * (e.s - 0.5)) * 1000) / 1000);
  assert.equal(u.gelukt, true);
  assert.ok(u.auto && u.auto.klasse && u.auto.waarde > 0);
  assert.equal(u.wachtTot, klok + 5 * MIN);
  assert.equal(a.json.poging, null);
  // dubbel: zelfde opdracht = zelfde antwoord; andere opdracht = de bewaarde uitslag, geen tweede auto
  const b = await vraag('/api/autos/stelen/einde', { id, body });
  assert.deepEqual(b.json, a.json);
  const c = await post('/api/autos/stelen/einde', id, e);
  assert.equal(c.json.al, true);
  assert.deepEqual(c.json.uitslag, u);
  const d = await post('/api/autos/stelen/stop', id, { ticket: e.ticket, keuze: 'overslaan' });
  assert.equal(d.json.al, true);
  assert.equal((await autosVan(id)).length, 1);
});

test('niets doen geeft s 0 (kansVoor − 15); helft goed ertussen; elke aanpak kan', async () => {
  klok = Date.UTC(2026, 11, 11, 6, 0, 0);
  const id = await account({ rang: 8 });
  const kv = (await vraag('/api/autos', { id })).json.kans;
  const scores = {};
  for (const v of autos.AANPAKKEN) {
    const s = await start(id, v);
    assert.equal(s.status, 200, v + ' ' + JSON.stringify(s.json));
    const e = speel(s.json, v === 'tank' ? () => null : half(v), v === 'oprit' ? 'tik' : 'toets');
    klok += e.duur_ms + 2 * S;
    worpen.push(0.99, 0.99);                              // mislukt, niet opgepakt
    const a = await post('/api/autos/stelen/einde', id, e);
    assert.equal(a.status, 200, v + ' ' + JSON.stringify(a.json));
    scores[v] = a.json.uitslag.s;
    assert.equal(a.json.uitslag.s, e.s, v);
    const kvNu = a.json.uitslag.kansVoor;                  // de hitte van de vorige poging telt mee
    assert.ok(kvNu <= kv);
    assert.equal(a.json.uitslag.kans, Math.round(Math.max(0.05, kvNu + 0.3 * (e.s - 0.5)) * 1000) / 1000, v);
    klok += 5 * MIN;
  }
  assert.equal(scores.tank, 0);
  for (const v of ['bezorger', 'licht', 'garage', 'tik', 'oprit']) assert.ok(scores[v] > 0.2 && scores[v] < 0.8, `${v}: ${scores[v]}`);
});

test('vervalste invoer: score, tellingen of tijden die niet uit de invoer komen geven de overslaan-uitkomst en een signaal', async () => {
  klok = Date.UTC(2026, 11, 12, 6, 0, 0);
  const id = await account({ rang: 5 });
  const kv = (await vraag('/api/autos', { id })).json.kans;
  const N = s => MG.stand(s.spel, s.mg).rondes;
  const vals = [
    // perfect beweren zonder invoer
    s => ({ treffers: N(s), missers: 0, fouten: 0, precies: N(s), duur_ms: 12000, s: 1, invoer: [] }),
    // de invoer van niets doen met perfecte tellingen
    s => Object.assign(speel(s, () => null), { treffers: N(s), missers: 0, precies: N(s), s: 1 }),
    // echte tellingen met een opgehoogde score (controleer van de tabel)
    s => Object.assign(speel(s, half(s.aanpak)), { s: 0.99 }),
    // perfecte invoer, maar alles na de tijd van de server (een script dat vooruit rekent)
    s => { const e = speel(s, perfect(s.aanpak)); e.invoer = e.invoer.map(x => [x[0], x[1] + 60000].concat(x.slice(2))); return e; },
    // onzin
    s => ({ treffers: 'veel', missers: 0, s: 1, duur_ms: 1, invoer: { a: 1 } })
  ];
  for (const [i, maak] of vals.entries()) {
    const s = (await start(id, i % 2 ? 'bezorger' : 'garage')).json;
    assert.ok(s.ticket, JSON.stringify(s));
    const e = Object.assign({ ticket: s.ticket }, maak(s));
    klok += 20 * S;
    worpen.push(0.99, 0.99);
    const a = await post('/api/autos/stelen/einde', id, e);
    assert.equal(a.status, 422, `vals ${i}: ${JSON.stringify(a.json)}`);
    assert.equal(a.json.code, 'uitslag_klopt_niet');
    assert.equal(a.json.uitslag.telt, 'klopt_niet');
    assert.equal(a.json.uitslag.overslaan, true);
    assert.equal(a.json.uitslag.kans, Math.round((a.json.uitslag.kansVoor - 0.06) * 1000) / 1000);
    assert.ok(a.json.uitslag.kansVoor <= kv);
    assert.equal((await post('/api/autos/stelen/einde', id, e)).json.al, true, 'nog eens insturen: de bewaarde uitslag');
    klok += 5 * MIN;
  }
  const sg = await db.q("SELECT soort, aantal FROM signalen WHERE account_id = ? AND soort = 'score'", [id]);
  assert.equal(Number(sg[0].aantal), vals.length);
  // een ander account kan dit ticket niet afronden
  const ander = await account({ rang: 5 });
  const s = (await start(id, 'tik')).json;
  const x = await post('/api/autos/stelen/einde', ander, Object.assign({ ticket: s.ticket }, speel(s, perfect('tik'))));
  assert.deepEqual([x.status, x.json.code], [404, 'geen_ticket']);
  for (const t of ['abc', -1, 0, '1e3', 1.5, null]) assert.equal((await post('/api/autos/stelen/einde', id, { ticket: t })).status, 400, String(t));
  // een veld dat de route niet kent (een tijd, een kans, een ander account): 400, er gebeurt niets
  for (const [pad, extra] of [['/api/autos/stelen/einde', { kans: 0.95 }], ['/api/autos/stelen/start', { aanpak: 'tank', account: ander }],
    ['/api/autos/stelen/stop', { keuze: 'overslaan', nu: 0 }], ['/api/autos/stelen', { s: 1 }]]) {
    const r = await post(pad, id, Object.assign({ ticket: s.ticket }, extra));
    assert.deepEqual([r.status, r.json.code], [400, 'onbekend_veld'], pad);
  }
  assert.equal((await vraag('/api/autos', { id })).json.poging.ticket, s.ticket, 'het ticket staat nog open');
});

test('te snel en te laat: de overslaan-uitkomst; te snel onder de halve minDuur ook een signaal tempo', async () => {
  klok = Date.UTC(2026, 11, 13, 6, 0, 0);
  const id = await account({ rang: 5 });
  const s = (await start(id, 'tank')).json;
  const e = speel(s, perfect('tank'));
  klok += 200;
  const a = await post('/api/autos/stelen/einde', id, e);
  assert.deepEqual([a.status, a.json.code, a.json.uitslag.telt, a.json.uitslag.overslaan], [422, 'te_snel', 'te_snel', true]);
  assert.equal(Number((await db.q("SELECT aantal FROM signalen WHERE account_id = ? AND soort = 'tempo'", [id]))[0].aantal), 1);
  klok += 6 * MIN;
  const s2 = (await start(id, 'tank')).json;
  klok += 16 * MIN;
  const b = await post('/api/autos/stelen/einde', id, speel(s2, perfect('tank')));
  assert.deepEqual([b.status, b.json.code, b.json.uitslag.telt], [422, 'te_laat', 'te_laat']);
});

test('overslaan en stoppen in het spel, en overslaan zonder spel: allemaal kansVoor − 6 (s telt als 0,3)', async () => {
  klok = Date.UTC(2026, 11, 14, 6, 0, 0);
  const id = await account({ rang: 5, zwart: 100000 });
  const kv = (await vraag('/api/autos', { id })).json.kans;
  for (const keuze of ['overslaan', 'opgeven']) {
    const s = (await start(id, 'oprit')).json;
    klok += 3 * S;
    worpen.push(0.99, 0.99);
    const a = await post('/api/autos/stelen/stop', id, { ticket: s.ticket, keuze });
    assert.equal(a.status, 200);
    assert.equal(a.json.uitslag.telt, keuze === 'overslaan' ? 'overgeslagen' : 'opgegeven');
    assert.equal(a.json.uitslag.kans, Math.round((a.json.uitslag.kansVoor - 0.06) * 1000) / 1000);
    assert.ok(a.json.uitslag.kansVoor <= kv);
    klok += 5 * MIN;
  }
  assert.equal((await post('/api/autos/stelen/stop', id, { ticket: '999999', keuze: 'overslaan' })).status, 404);
  assert.equal((await post('/api/autos/stelen/stop', id, { ticket: '1', keuze: 'weg' })).status, 400);
  // zonder spel (de oude knop): zelfde uitkomst; mislukt met pakkans 0,3 × (1,3 − 0,6 × 0,3)
  worpen.push(0.99, autos.pakkans(0.3) - 0.001);
  const z = await post('/api/autos/stelen', id, {});
  assert.equal(z.status, 200);
  assert.equal(z.json.uitslag.telt, 'overgeslagen');
  assert.equal(z.json.uitslag.opgepakt, true);
  assert.equal(Math.round(autos.pakkans(0.3) * 1000), 336);
});

test('weglopen: na 15 minuten rondt GET de poging af als overgeslagen; een nieuwe start rondt de oude meteen af', async () => {
  klok = Date.UTC(2026, 11, 15, 6, 0, 0);
  const id = await account({ rang: 5 });
  const kv = (await vraag('/api/autos', { id })).json.kans;
  const s = (await start(id, 'garage')).json;
  klok += 14 * MIN;
  assert.equal((await vraag('/api/autos', { id })).json.poging.ticket, s.ticket, 'na 14 minuten nog open');
  klok += 2 * MIN;
  worpen.push(0.99, 0.99);
  const g = await vraag('/api/autos', { id });
  assert.equal(g.json.poging, null);
  const rij = (await db.q('SELECT uitslag FROM auto_poging WHERE id = ?', [Number(s.ticket)]))[0];
  const u = typeof rij.uitslag === 'string' ? JSON.parse(rij.uitslag) : rij.uitslag;
  assert.deepEqual([u.status, u.telt, u.overslaan, u.kans], ['klaar', 'weggelopen', true, Math.round((kv - 0.06) * 1000) / 1000]);
  assert.ok(g.json.wachtTot > klok);
  // een nieuwe start terwijl er een open staat: de oude telt als weggelopen, en dan houdt de wachttijd de nieuwe tegen
  klok += 6 * MIN;
  const s2 = (await start(id, 'tik')).json;
  klok += 30 * S;
  const n = await start(id, 'oprit');
  assert.deepEqual([n.status, n.json.code], [429, 'wacht']);
  assert.equal(n.json.afgerond.ticket, s2.ticket);
  assert.equal(n.json.afgerond.telt, 'weggelopen');
  assert.equal(n.json.poging, null);
  // de taak (taken/tickets-af.js, integrator) vindt open pogingen ouder dan 15 minuten via oudOpen
  klok += 6 * MIN;
  const s3 = (await start(id, 'tank')).json;
  assert.equal((await autos.oudOpen(db, klok + 10 * MIN)).length, 0);
  const oud = await autos.oudOpen(db, klok + 16 * MIN);
  assert.deepEqual(oud.map(r => String(r.id)), [s3.ticket]);
});

test('daglimiet (de start telt), wachttijd, garage vol, één open ticket, 1 start per 2 s, gelijktijdige starts', async () => {
  klok = Date.UTC(2026, 11, 16, 4, 0, 0);              // 05:00
  const id = await account({ rang: 3 });
  for (let i = 0; i < AUTO.PER_DAG; i++) {
    const s = await start(id, autos.AANPAKKEN[i % 6]);
    assert.equal(s.status, 200, `poging ${i + 1}: ${JSON.stringify(s.json)}`);
    klok += 3 * S;
    worpen.push(0.99, 0.99);
    await post('/api/autos/stelen/stop', id, { ticket: s.json.ticket, keuze: 'overslaan' });
    // binnen de wachttijd: 429
    if (i === 0) assert.deepEqual([(await start(id, 'tank')).json.code], ['wacht']);
    klok += 6 * MIN;
  }
  assert.deepEqual([(await start(id, 'tank')).json.code], ['plafond']);
  // garage vol: geen start, telt niet
  klok = Date.UTC(2026, 11, 17, 4, 0, 0);
  const g = await account({ rang: 3 });
  for (let i = 0; i < 4; i++) {
    await db.q("INSERT INTO bezit (account_id, soort, ref, inleg, sinds, data) VALUES (?, 'auto', 'brik', 200000, ?, ?)",
      [g, new Date(klok), JSON.stringify({ staat: 1, gestolen: false })]);
  }
  assert.deepEqual([(await start(g, 'tank')).json.code], ['garage_vol']);
  assert.equal((await vraag('/api/autos', { id: g })).json.vandaag, 0);
  // een open klusticket houdt de start tegen
  const k = await account({ rang: 3 });
  await db.q(`INSERT INTO klus_ticket (id, account_id, soort, ref, bron, spel, motor, zaad, start_op, status, uitslag)
    VALUES (?, ?, 'klus', 'zakkenrollen', 'klik', 'grab', 1, 1, ?, 'open', '{}')`, [ulid(), k, new Date(klok)]);
  assert.deepEqual([(await start(k, 'tank')).json.code], ['ander_ticket']);
  // rang te laag
  const laag = await account({ rang: 2 });
  assert.deepEqual([(await start(laag, 'tank')).status], [403]);
  // twee starts tegelijk met een andere opdracht: één open poging, de tweede is te snel
  const t = await account({ rang: 3 });
  const r = await Promise.all([start(t, 'tank'), start(t, 'licht')]);
  const ok = r.filter(x => x.status === 200);
  assert.equal(ok.length, 1, JSON.stringify(r.map(x => [x.status, x.json.code])));
  assert.equal(r.find(x => x.status !== 200).json.code, 'te_snel');
  const open = await db.q("SELECT COUNT(*) AS n FROM auto_poging WHERE account_id = ? AND JSON_VALUE(uitslag, '$.status') = 'open'", [t]);
  assert.equal(Number(open[0].n), 1);
  // twee keer dezelfde start (zelfde opdracht): één poging, hetzelfde antwoord
  klok += 10 * MIN;
  worpen.push(0.99, 0.99);
  const body = { opdracht: ulid(), aanpak: 'licht' };
  const dubbel = await Promise.all([vraag('/api/autos/stelen/start', { id: g, body }), vraag('/api/autos/stelen/start', { id: g, body })]);
  assert.deepEqual(dubbel[0].json, dubbel[1].json);
  void bron;
});
