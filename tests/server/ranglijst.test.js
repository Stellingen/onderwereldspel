'use strict';
// M2-09: ranglijsten en rivalen (server). Eigen kleine app op poort 3348 met een eigen tijdelijke database.
//
// Wat hier gecontroleerd wordt (BOUWPLAN M2-09, ontwerp 01 §11, advies 01-spel/08 §3.4 en §3.6, 03-ui/08 H, 02-database §3.5):
//   - met 10.000 spelers geeft elke pagina van 50 binnen de grens hieronder, ook diep in de lijst (zoeken op plek, geen OFFSET)
//   - je eigen plek staat er altijd bij: op de lijst, net nieuw (geschat), of verborgen voor anderen
//   - alleen echte spelers: geen verbannen of verborgen accounts, geen computerrivalen tussen de spelers
//   - filter alleen gratis, seizoen en week uit wat de server telde, podium niet voor accounts jonger dan 24 uur
//   - rivalen: twaalf, voor iedereen dezelfde, label computer, nooit boven Consigliere

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const RANGEN = require('../../gedeeld/regels/rangen');
const ranglijst = require('../../server/routes/ranglijst');
const taak = require('../../server/taken/ranglijst');
const opdracht = require('../../server/lib/opdracht');

const POORT = 3348;
const URL = `http://127.0.0.1:${POORT}`;
const MIN = 60000, UUR = 60 * MIN, DAG = 24 * UUR;
const SPELERS = 10000;
const GRENS_MS = 250;            // een pagina binnen 250 ms (gemeten op deze machine met 2 kernen, naast andere bouwers)

let klok = Date.UTC(2026, 11, 10, 12, 0, 0);       // donderdag, midden in de week en in seizoen 6
let tdb, db, server;
const ctx = { log: maakLog({ stil: true }), klok: () => klok, config: { productie: false, test: true } };
const koekje = new Map();
const ik = {};

async function sessieVoor(id) {
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  await db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [sid, id]);
  koekje.set(id, 'ow=' + token);
}
async function los(naam, { xp = 0, tier = 0, oud = 30 * DAG, uit = 0 } = {}) {
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam, straatnaam_sleutel: naam, ww_hash: 'x',
    geboren: '2000-03-01', voorwaarden_versie: 1, tier, ranglijst_uit: uit, gemaakt_op: new Date(klok - oud) }]);
  const id = r.insertId;
  await db.q('INSERT INTO tegoed (account_id, xp, rang, bijgewerkt_op) VALUES (?, ?, ?, ?)', [id, xp, RANGEN.stand(xp).rang, new Date(klok)]);
  await sessieVoor(id);
  return id;
}
const boek = (id, munt, bedrag, soort, t) => opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/rl', nu: t }, o => o.boek(munt, bedrag, soort));
async function vraag(pad, id) {
  const t0 = process.hrtime.bigint();
  const r = await fetch(URL + pad, { headers: id ? { cookie: koekje.get(id) } : {} });
  const tekst = await r.text();
  return { status: r.status, json: tekst ? JSON.parse(tekst) : null, ms: Number(process.hrtime.bigint() - t0) / 1e6, tekst };
}
// xp van speler i: verschillend, met af en toe gelijke waarden (dan telt het oudere account)
const xpVan = i => (i * 7919) % 600000 - (i % 97 === 0 ? (i * 7919) % 600000 % 1000 : 0);

test.before(async () => {
  tdb = await tijdelijkeDb('ranglijst');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 6 });
  ctx.db = db;
  // 10.000 spelers in stukken van 1.000
  for (let s = 0; s < SPELERS; s += 1000) {
    const acc = [], teg = [];
    for (let i = s; i < s + 1000; i++) {
      const naam = 'rl' + i;
      acc.push([naam, naam, naam, naam, 'x', '2000-03-01', 1, i % 25 === 0 ? 2 : i % 10 === 0 ? 1 : 0,
        i % 500 === 7 ? 'verbannen' : 'actief', i % 500 === 9 ? 1 : 0, new Date(klok - 40 * DAG + i * 1000)]);
    }
    const r = await db.q(`INSERT INTO accounts (naam, naam_klein, straatnaam, straatnaam_sleutel, ww_hash, geboren, voorwaarden_versie, tier,
      status, ranglijst_uit, gemaakt_op) VALUES ?`, [acc]);
    for (let k = 0; k < 1000; k++) {
      const xp = Math.max(0, xpVan(s + k));
      teg.push([r.insertId + k, xp, (s + k) * 1234567 % 1e12, RANGEN.stand(xp).rang, new Date(klok)]);
    }
    await db.q('INSERT INTO tegoed (account_id, xp, vermogen, rang, bijgewerkt_op) VALUES ?', [teg]);
  }
  ik.midden = await los('ikmidden', { xp: 300000 });
  ik.verborgen = await los('ikverborgen', { xp: 500000, uit: 1 });
  ik.vip = await los('ikvip', { xp: 250000, tier: 1 });
  ik.nieuw = await los('iknieuw', { xp: 0, oud: UUR });
  // seizoen en week: boekingen die de server zelf deed
  const s = taak.seizoen(klok);
  await boek(ik.nieuw, 'xp', 700000, 'klus_xp', klok - 2 * UUR);        // nieuw account met de meeste XP: niet op het podium
  await boek(ik.midden, 'zwart', 400000, 'klus', taak.seizoen(klok).start - DAG);     // vorige week: telt niet in deze week
  await boek(ik.midden, 'zwart', 250000, 'klus', klok - 3 * UUR);
  await boek(ik.midden, 'zwart', 50000, 'klus', klok - 2 * UUR);
  await boek(ik.midden, 'xp', 1200, 'klus_xp', s.start + DAG);
  assert.ok(s.start + DAG < klok);
  // de taak draait zoals de planner hem draait
  const t0 = Date.now();
  ik.taak = await taak.doe(ctx, klok, { vermogenStuk: 50 });
  ik.taakMs = Date.now() - t0;
  const app = express();
  ranglijst(app, ctx);
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(ctx.log));
  await new Promise((ja, nee) => { server = app.listen(POORT, '127.0.0.1', ja).on('error', nee); });
});
test.after(async () => {
  if (server) await new Promise(r => server.close(r));
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

test('10.000 spelers: elke pagina van 50 snel, ook diep in de lijst, zonder OFFSET', async () => {
  const bron = fs.readFileSync(path.join(__dirname, '../../server/routes/ranglijst.js'), 'utf8')
    + fs.readFileSync(path.join(__dirname, '../../server/taken/ranglijst.js'), 'utf8');
  assert.ok(!/\bOFFSET\b/i.test(bron.replace(/\/\/.*$/gm, '')), 'geen OFFSET in de query’s');
  // de vraag gebruikt de sleutel (soort, plek)
  const plan = await db.q("EXPLAIN SELECT plek FROM ranglijst WHERE soort = 'altijd' AND plek > 9900 ORDER BY plek LIMIT 50");
  assert.equal(plan[0].key, 'PRIMARY');

  assert.equal(ik.taak.lijsten.altijd, SPELERS - 20 - 20 + 3);   // zonder verbannen en verborgen, plus drie zichtbare eigen
  const tijden = [];
  let na = 0, gezien = 0, vorige = Infinity, pagina = 0;
  const namen = new Set();
  for (;;) {
    const r = await vraag(`/api/ranglijst?lijst=altijd&na=${na}`, ik.midden);
    assert.equal(r.status, 200, r.tekst);
    tijden.push(r.ms);
    for (const x of r.json.rijen) {
      assert.equal(x.plek, ++gezien);
      assert.ok(x.waarde <= vorige);
      vorige = x.waarde;
      assert.ok(!namen.has(x.naam));
      namen.add(x.naam);
    }
    assert.ok(r.json.rijen.length <= ranglijst.PAGINA);
    pagina++;
    if (r.json.volgende == null) break;
    na = r.json.volgende;
  }
  assert.equal(gezien, ik.taak.lijsten.altijd);
  assert.equal(pagina, Math.ceil(gezien / 50));
  tijden.sort((a, b) => a - b);
  const p50 = tijden[Math.floor(tijden.length / 2)], p95 = tijden[Math.floor(tijden.length * 0.95)], max = tijden[tijden.length - 1];
  const diep = await vraag('/api/ranglijst?lijst=seizoen&na=9900', ik.midden);
  const mij = await vraag('/api/ranglijst?lijst=vermogen&rond=mij', ik.midden);
  console.log(`# ranglijst met ${SPELERS} spelers: ${pagina} pagina's; mediaan ${p50.toFixed(1)} ms, p95 ${p95.toFixed(1)} ms, `
    + `max ${max.toFixed(1)} ms; diep ${diep.ms.toFixed(1)} ms; rond mij ${mij.ms.toFixed(1)} ms; taak ${ik.taakMs} ms`);
  assert.ok(p95 < GRENS_MS, `p95 ${p95} ms`);
  assert.ok(diep.ms < GRENS_MS && mij.ms < GRENS_MS);
  // rond mij: je eigen rij staat op de pagina
  assert.ok(mij.json.rijen.some(x => x.jij));
});

test('je eigen plek staat er altijd bij: op de lijst, net nieuw, of verborgen voor anderen', async () => {
  const r = await vraag('/api/ranglijst?lijst=altijd', ik.midden);
  assert.ok(!r.json.rijen.some(x => x.jij), 'niet op de eerste pagina');
  const meer = Number((await db.q(`SELECT COUNT(*) AS n FROM tegoed t JOIN accounts a ON a.id = t.account_id
    WHERE a.status = 'actief' AND a.ranglijst_uit = 0 AND (t.xp > 301200 OR (t.xp = 301200 AND t.account_id < ?))`, [ik.midden]))[0].n);
  assert.equal(r.json.jij.plek, meer + 1);
  assert.equal(r.json.jij.waarde, 301200);
  assert.equal(r.json.jij.geschat, false);
  assert.ok(r.json.buurt.some(x => x.jij) && r.json.buurt.length === 11);
  assert.deepEqual(r.json.buurt.map(x => x.plek), Array.from({ length: 11 }, (_, i) => r.json.jij.plek - 5 + i));
  // verborgen voor anderen: niet in de lijst, wel je eigen plek
  const v = await vraag('/api/ranglijst?lijst=altijd', ik.verborgen);
  assert.equal(v.json.jij.zichtbaar, false);
  assert.ok(v.json.jij.plek >= 1);
  assert.equal(Number((await db.q("SELECT COUNT(*) AS n FROM ranglijst WHERE account_id = ?", [ik.verborgen]))[0].n), 0);
  // een account dat er pas na de laatste telling bij kwam: geschat
  const laat = await los('iklaat', { xp: 450000 });
  const l = await vraag('/api/ranglijst?lijst=altijd', laat);
  assert.equal(l.json.jij.geschat, true);
  const boven = Number((await db.q("SELECT COUNT(*) AS n FROM ranglijst WHERE soort = 'altijd' AND waarde > 450000"))[0].n);
  assert.equal(l.json.jij.plek, boven + 1);
  // gratis-filter met een VIP: je ziet waar je staat en dat je niet in die lijst hoort
  const g = await vraag('/api/ranglijst?lijst=altijd&gratis=1', ik.vip);
  assert.equal(g.json.jij.nietInDezeLijst, true);
  assert.equal((await vraag('/api/ranglijst?lijst=altijd')).status, 401);
  assert.equal((await vraag('/api/ranglijst?lijst=casino', ik.midden)).status, 400);
});

test('alleen echte spelers; filter gratis; podium niet voor nieuwe accounts; seizoen en week uit het grootboek', async () => {
  const g = await vraag('/api/ranglijst?lijst=altijd&gratis=1', ik.midden);
  assert.ok(g.json.rijen.every(x => x.lid === 'gratis'));
  assert.deepEqual(g.json.rijen.map(x => x.plek), Array.from({ length: 50 }, (_, i) => i + 1));
  assert.ok(g.json.aantal < ik.taak.lijsten.altijd);
  // verbannen accounts staan nergens
  const ban = Number((await db.q(`SELECT COUNT(*) AS n FROM ranglijst r JOIN accounts a ON a.id = r.account_id WHERE a.status <> 'actief'
    OR a.ranglijst_uit = 1`))[0].n);
  assert.equal(ban, 0);
  // seizoen: het nieuwe account heeft de meeste XP dit seizoen, maar staat niet op het podium
  const s = await vraag('/api/ranglijst?lijst=seizoen', ik.nieuw);
  assert.equal(s.json.rijen[0].naam, 'iknieuw');
  assert.equal(s.json.rijen[0].nieuw, true);
  assert.equal(s.json.rijen[0].podium, false);
  assert.equal(s.json.rijen[0].jij, true);
  assert.equal(s.json.rijen[1].naam, 'ikmidden');
  assert.equal(s.json.rijen[1].waarde, 1200);
  assert.equal(s.json.rijen[1].podium, true);
  // week: alleen de buit van deze week (de klus van vorige week telt niet)
  const w = await vraag('/api/ranglijst?lijst=week', ik.midden);
  assert.equal(w.json.jij.plek, 1);
  assert.equal(w.json.jij.waarde, 300000);
  // nog eens draaien telt niets dubbel
  klok += 5 * MIN;
  await taak.doe(ctx, klok, { vermogen: false });
  assert.equal((await vraag('/api/ranglijst?lijst=week', ik.midden)).json.jij.waarde, 300000);
  // een nieuwe week begint bij nul
  klok = taak.seizoen(klok).start + 7 * DAG * 2 + 3 * UUR;
  await taak.doe(ctx, klok, { vermogen: false });
  assert.equal((await vraag('/api/ranglijst?lijst=week', ik.midden)).json.jij.waarde, 0);
  // geen computerrivalen tussen de spelers
  const alle = new Set((await db.q("SELECT a.straatnaam FROM ranglijst r JOIN accounts a ON a.id = r.account_id WHERE r.soort = 'altijd'")).map(x => x.straatnaam));
  for (const r of ranglijst.RIVALEN) assert.ok(!alle.has(r.naam));
});

test('vermogen: de taak rekent het zelf uit, rondgaand in stukken', async () => {
  const id = ik.midden;
  await boek(id, 'bank', 1234500, 'start', klok);
  await boek(id, 'zwart', 100, 'start', klok);
  await db.q("INSERT INTO server_kv (k, v, bijgewerkt_op) VALUES ('ranglijst:vermogen', ?, NOW(3)) ON DUPLICATE KEY UPDATE v = VALUES(v)",
    [JSON.stringify({ id: id - 1 })]);
  await taak.vermogen(db, klok, 1);
  const t = (await db.q('SELECT zwart, kluis, bank, vermogen FROM tegoed WHERE account_id = ?', [id]))[0];
  assert.equal(Number(t.vermogen), Number(t.zwart) + Number(t.kluis) + Number(t.bank));
});

test('rivalen: twaalf, voor iedereen dezelfde, label computer, groei met een plafond onder Consigliere', async () => {
  const a = await vraag('/api/ranglijst/rivalen', ik.midden);
  const b = await vraag('/api/ranglijst/rivalen', ik.vip);
  assert.equal(a.status, 200);
  assert.equal(a.json.rivalen.length, 12);
  assert.deepEqual(a.json.rivalen, b.json.rivalen);
  assert.ok(a.json.rivalen.every(r => r.computer === true));
  const s = taak.seizoen(klok);
  for (const dagen of [0, 1, 7, 28, 55]) {
    const r = ranglijst.rivalen(s.start + dagen * DAG);
    assert.ok(r.every(x => x.xp < RANGEN.RANGEN[18].xp && x.rang < 18));
    if (dagen === 0) assert.ok(r.every(x => x.xp === 0));
  }
  // nieuw seizoen: weer van voren af aan
  assert.ok(ranglijst.rivalen(s.eind + UUR)[0].xp < ranglijst.rivalen(s.eind - UUR)[0].xp);
  // families: de stand van de twaalf
  const f = await vraag('/api/ranglijst?lijst=families', ik.midden);
  assert.equal(f.json.rijen.length, 12);
  assert.deepEqual(f.json.rijen.map(x => x.plek), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
});
