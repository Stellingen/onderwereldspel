'use strict';
// taken/tickets-af.js (integrator ronde 2, 12 dec): de taak rondt ook bajestickets (soort `ontsnap`, routes/justitie.js) en
// oefentickets (soort `training`, routes/training.js) af die 15 minuten open staan. Een open bajes- of oefenticket blokkeert
// de volgende klusstart (409 ander_ticket, u_open over alle soorten); na de taak kan de klus weer.
// Eigen kleine app op een vrije poort tussen 5600 en 5699 met een eigen tijdelijke database; de klok is een getal.
const test = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const crypto = require('node:crypto');
const express = require('express');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const { geefLid } = require('../hulp/lid');
const klus = require('../../server/routes/klus');
const justitie = require('../../server/routes/justitie');
const training = require('../../server/routes/training');
const planner = require('../../server/taken/planner');
const ticketsAf = require('../../server/taken/tickets-af');
const opdracht = require('../../server/lib/opdracht');
const bron = require('../../server/lib/bron');

const S = 1000, MIN = 60 * S, DAG = 24 * 60 * MIN;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

let tdb, db, server, URL, nr = 0;
let klok = Date.UTC(2026, 11, 10, 12, 0, 0);
const ctx = { log: maakLog({ stil: true }), klok: () => klok, worp: () => 0.5, config: { productie: false, test: true } };
const koekje = new Map();

const vrij = p => new Promise(r => { const s = net.connect({ port: p, host: '127.0.0.1' }); s.once('connect', () => { s.destroy(); r(false); }); s.once('error', () => r(true)); });
async function vrijePoort() {
  const begin = crypto.randomInt(0, 100);
  for (let i = 0; i < 100; i++) { const p = 5600 + ((begin + i) % 100); if (await vrij(p)) return p; }
  throw new Error('geen vrije poort tussen 5600 en 5699');
}

async function account() {
  nr++;
  const naam = `ta_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren: '2000-03-01', voorwaarden_versie: 1, tier: 0, gemaakt_op: new Date(klok - 10 * DAG), gezien_op: new Date(klok) }]);
  const id = r.insertId;
  await geefLid(db, id, 0);
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  await db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [sid, id]);
  await db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
  koekje.set(id, 'ow=' + token);
  await alsServer(id, async o => { await o.boek('xp', 1000, 'start'); await o.boek('zwart', 100000000, 'start'); });
  return id;
}
const alsServer = (id, fn) => opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/tickets-af', nu: klok }, fn);
async function post(pad, id, body = {}) {
  const r = await fetch(URL + pad, { method: 'POST', headers: { cookie: koekje.get(id), 'content-type': 'application/json' },
    body: JSON.stringify(Object.assign({ opdracht: ulid() }, body)) });
  const t = await r.text();
  return { status: r.status, json: t ? JSON.parse(t) : null, tekst: t };
}
const ticket = async id => (await db.q('SELECT status, soort FROM klus_ticket WHERE id = ?', [id]))[0];

test.before(async () => {
  tdb = await tijdelijkeDb('int2_ta');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 6 });
  ctx.db = db;
  const app = express();
  klus(app, ctx);
  justitie(app, ctx);
  training(app, ctx);
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(ctx.log));
  const poort = await vrijePoort();
  URL = `http://127.0.0.1:${poort}`;
  await new Promise((ja, nee) => { server = app.listen(poort, '127.0.0.1', ja).on('error', nee); });
});
test.after(async () => {
  if (server) await new Promise(r => server.close(r));
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

test('de taak kent elke soort met tickets: klus, huurmoord, ontsnap, training en vlucht', () => {
  assert.deepEqual(Object.keys(ticketsAf.AFRONDEN).sort(), ['huurmoord', 'klus', 'ontsnap', 'training', 'vlucht']);
  for (const f of Object.values(ticketsAf.AFRONDEN)) assert.equal(typeof f, 'function');
});

test('een open bajesticket blokkeert de klusstart tot de taak hem na 15 minuten afrondt', async () => {
  const id = await account();
  await alsServer(id, async o => {
    const st = await bron.laad(o.c, id, o.nu);
    await bron.zetCel(o, st, { straf: 5, reden: 'test', beslag: false });
    await bron.bewaar(o.c, id, st, o.nu);
  });
  const s = await post('/api/justitie/ontsnap/start', id);
  assert.equal(s.status, 200, s.tekst);
  klok += 16 * MIN;                               // de cel is voorbij, het ticket staat nog open
  const k1 = await post('/api/klus/start', id, { klus: 'bedelen', bron: 'klik' });
  assert.deepEqual([k1.status, k1.json.code, k1.json.soort], [409, 'ander_ticket', 'ontsnap']);
  const r = await planner.maak(ctx, { taken: [ticketsAf] }).draai('tickets-af');
  assert.equal(r.gedraaid, true);
  assert.equal((await ticket(s.json.ticket)).status, 'verlopen');
  const k2 = await post('/api/klus/start', id, { klus: 'bedelen', bron: 'klik' });
  assert.equal(k2.status, 200, k2.tekst);
});

test('een open oefenticket blokkeert de klusstart tot de taak hem na 15 minuten afrondt; de training loopt gewoon door', async () => {
  const id = await account();
  const t = await post('/api/training/start', id, { vaardigheid: 'kracht' });
  assert.equal(t.status, 200, t.tekst);
  const s = await post('/api/training/oefen/start', id, { plek: 1 });
  assert.equal(s.status, 200, s.tekst);
  const klaar = (await db.q('SELECT klaar_op FROM training WHERE account_id = ?', [id]))[0].klaar_op;
  klok += 16 * MIN;
  const k1 = await post('/api/klus/start', id, { klus: 'bedelen', bron: 'klik' });
  assert.deepEqual([k1.status, k1.json.code, k1.json.soort], [409, 'ander_ticket', 'training']);
  const r = await planner.maak(ctx, { taken: [ticketsAf] }).draai('tickets-af');
  assert.equal(r.gedraaid, true);
  assert.equal((await ticket(s.json.ticket)).status, 'verlopen');
  // weglopen verandert niets aan de training (al afgerond of niet: de eindtijd is niet verschoven)
  const na = (await db.q('SELECT klaar_op FROM training WHERE account_id = ?', [id]))[0];
  if (na) assert.equal(new Date(na.klaar_op).getTime(), new Date(klaar).getTime());
  const k2 = await post('/api/klus/start', id, { klus: 'bedelen', bron: 'klik' });
  assert.equal(k2.status, 200, k2.tekst);
});
