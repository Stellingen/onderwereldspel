'use strict';
// M1-26: de taak training-af (server/taken/training-af.js). Een training die klaar is, telt mee in de kans van een klus
// zonder dat de speler GET /api/training aanroept. De routes training en klus draaien in een eigen kleine app op poort
// 3265 met een eigen tijdelijke database (ow_traf_...). De klok van de server is een getal dat de test verzet.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const V = require('../../gedeeld/regels/vaardigheid');
const T = require('../../gedeeld/regels/tijden');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const { geefLid } = require('../hulp/lid');
const training = require('../../server/routes/training');
const klus = require('../../server/routes/klus');
const opdracht = require('../../server/lib/opdracht');
const taak = require('../../server/taken/training-af');
const planner = require('../../server/taken/planner');

const POORT = 3265;
const URL = `http://127.0.0.1:${POORT}`;
const S = 1000, MIN = 60 * S, UUR = 60 * MIN;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

let tdb, db, server, nr = 0;
let klok = Date.UTC(2026, 11, 10, 9, 0, 0);
const ctx = { log: maakLog({ stil: true }), klok: () => klok, worp: () => 0.5, config: { productie: false, test: true } };
const koekje = new Map();
const TIER = { gratis: 0, vip: 1, hr: 2 };

async function account({ tier = 'gratis', xp = 200, zwart = 10000000 } = {}) {
  nr++;
  const naam = `ta_${nr}_${crypto.randomBytes(2).toString('hex')}`;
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
  const geef = (munt, bedrag) => opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/trainingaf', nu: klok }, o => o.boek(munt, bedrag, 'start'));
  if (xp) await geef('xp', xp);
  if (zwart) await geef('zwart', zwart);
  // voorbij de zachte start (eerste tien klussen): oude kluskaartjes, zodat de kans niet op 90% vastligt
  for (let i = 0; i < 12; i++) {
    await db.q(`INSERT INTO klus_ticket (id, account_id, soort, ref, bron, zaad, start_op, status) VALUES (?, ?, 'klus', 'bedelen', 'klik', 1, ?, 'klaar')`,
      [ulid(), id, new Date(klok - 2 * UUR - i * MIN)]);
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

const niveau = async (id, v) => {
  const r = await db.q("SELECT niveau FROM vaardigheid WHERE account_id = ? AND soort = 'training' AND sleutel = ?", [id, v]);
  return r.length ? Number(r[0].niveau) : 0;
};
const openTraining = async id => Number((await db.q('SELECT COUNT(*) AS n FROM training WHERE account_id = ?', [id]))[0].n);

// De kans van een klus zoals de klusroute hem rekent: overslaan geeft de uitslag met de kans. Hitte op 0, zodat alleen
// de training verschilt.
async function kansVan(id, k) {
  await db.q('UPDATE bron SET hitte_w = 0, hitte_t = ? WHERE account_id = ?', [new Date(klok), id]);
  await db.q("DELETE FROM wacht WHERE account_id = ? AND sleutel LIKE 'klus:%'", [id]);
  const a = await vraag('/api/klus/overslaan', { id, body: { klus: k, opdracht: ulid() } });
  assert.equal(a.status, 200, JSON.stringify(a.json));
  return a.json.uitslag.kans;
}

test.before(async () => {
  tdb = await tijdelijkeDb('traf');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 6 });
  ctx.db = db;
  const app = express();
  training(app, ctx);
  klus(app, ctx);
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(ctx.log));
  await new Promise((ja, nee) => { server = app.listen(POORT, '127.0.0.1', ja).on('error', nee); });
});
test.after(async () => {
  if (server) await new Promise(r => server.close(r));
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

test('de taak is een taak voor de planner en draait vaker dan eens per minuut', () => {
  assert.equal(taak.naam, 'training-af');
  assert.equal(typeof taak.doe, 'function');
  assert.ok(taak.elkeMs > 0 && taak.elkeMs <= 30 * S, 'binnen een minuut na klaar: hooguit elke 30 s');
  assert.ok(planner.laadTaken().some(t => t.naam === 'training-af'), 'de planner vindt hem in server/taken/');
});

test('een afgeronde training telt binnen een minuut mee in de kans van een klus, zonder de trainingspagina', async () => {
  const id = await account();
  const voor = await kansVan(id, 'fiets');
  klok += 2 * S;

  const b = await vraag('/api/training/start', { id, body: { vaardigheid: 'behendigheid', opdracht: ulid() } });
  assert.equal(b.status, 200, JSON.stringify(b.json));
  const duur = T.duur('training', 'gratis', { niveau: 0 }) * S;
  assert.equal(b.json.besteld.klaar, klok + duur);

  // nog niet klaar: de taak doet niets
  klok += duur - S;
  assert.deepEqual(await taak.doe(ctx, klok), { gevonden: 0, spelers: 0, niveaus: 0, fouten: 0 });
  assert.equal(await niveau(id, 'behendigheid'), 0);

  // net klaar; binnen 30 s draait de taak (elkeMs), de speler opent de trainingspagina niet
  klok += S + 25 * S;
  const uit = await taak.doe(ctx, klok);
  assert.deepEqual(uit, { gevonden: 1, spelers: 1, niveaus: 1, fouten: 0 });
  assert.equal(await niveau(id, 'behendigheid'), 1);
  assert.equal(await openTraining(id), 0);
  const xp = await db.q("SELECT bedrag, detail FROM grootboek WHERE account_id = ? AND soort = 'training_xp'", [id]);
  assert.equal(xp.length, 1, 'de XP is één keer geboekt');

  // de klus rekent nu met het nieuwe niveau: +0,4 kans voor behendigheid op straat
  const na = await kansVan(id, 'fiets');
  assert.equal(Math.round((na - voor) * 10) / 10, V.TRAINING.KANS_PER_NIVEAU);

  // daarna nog eens de taak of de pagina: niets dubbel
  assert.equal((await taak.doe(ctx, klok)).gevonden, 0);
  const ov = await vraag('/api/training', { id });
  assert.equal(ov.status, 200);
  assert.deepEqual(ov.json.afgerond, []);
  assert.equal(ov.json.vaardigheden.find(v => v.id === 'behendigheid').niveau, 1);
  assert.equal((await db.q("SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ? AND soort = 'training_xp'", [id]))[0].n, 1);
});

test('de wachtrij schuift door: de volgende start op het moment dat de vorige klaar was', async () => {
  const id = await account({ tier: 'vip' });               // VIP: 2 plekken, wachtrij 1
  const begin = klok;
  const a = await vraag('/api/training/start', { id, body: { vaardigheid: 'kracht', plek: 1, opdracht: ulid() } });
  const b = await vraag('/api/training/start', { id, body: { vaardigheid: 'kracht', plek: 1, opdracht: ulid() } });
  assert.equal(a.status, 200, JSON.stringify(a.json));
  assert.equal(b.status, 200, JSON.stringify(b.json));
  assert.equal(b.json.besteld.start, null, 'de tweede staat in de wachtrij');
  const d0 = T.duur('training', 'vip', { niveau: 0 }) * S, d1 = T.duur('training', 'vip', { niveau: 1 }) * S;
  assert.equal(d0, 10 * MIN / 1.2, 'VIP: 10 minuten gedeeld door 1,2 (de lijn)');

  // beide klaar terwijl de speler weg is; één ronde van de taak rondt ze allebei af
  klok = begin + d0 + d1 + 10 * S;
  const uit = await taak.doe(ctx, klok);
  assert.equal(uit.niveaus, 2);
  assert.equal(await niveau(id, 'kracht'), 2);
  const xp = await db.q("SELECT detail FROM grootboek WHERE account_id = ? AND soort = 'training_xp' ORDER BY id", [id]);
  const klaar = xp.map(r => (typeof r.detail === 'string' ? JSON.parse(r.detail) : r.detail).klaar);
  assert.deepEqual(klaar, [begin + d0, begin + d0 + d1], 'de wachtrij startte toen de eerste klaar was, niet toen de taak draaide');
});

test('de planner draait de taak met zijn slot en rondt alle spelers in één ronde af', async () => {
  const a = await account();
  const b = await account({ tier: 'hr' });
  for (const id of [a, b]) {
    const r = await vraag('/api/training/start', { id, body: { vaardigheid: 'techniek', opdracht: ulid() } });
    assert.equal(r.status, 200, JSON.stringify(r.json));
  }
  klok += 11 * MIN;
  const p = planner.maak(ctx, { taken: [taak] });
  const r = await p.draai('training-af');
  assert.equal(r.gedraaid, true);
  assert.equal(r.fout, null);
  assert.equal(r.uit.spelers, 2);
  assert.equal(await niveau(a, 'techniek'), 1);
  assert.equal(await niveau(b, 'techniek'), 1);
  const kv = await db.q("SELECT v FROM server_kv WHERE k = 'taak:training-af'");
  assert.equal(kv.length, 1, 'de laatste run staat in server_kv voor /api/gezond/diep');
});
