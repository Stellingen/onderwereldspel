'use strict';
// OW_TEST_GEVEN: een testaccount vol zetten vanuit de omgeving (alleen in de testfase).
const test = require('node:test');
const assert = require('node:assert/strict');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const G = require('../../server/lib/test-geven');
const RANG = require('../../gedeeld/regels/rangen');
const VD = require('../../gedeeld/regels/vaardigheid');

let tdb, db;
test.before(async () => {
  tdb = await tijdelijkeDb('testgeven');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 2 });
});
test.after(async () => { if (db) await db.sluit().catch(() => {}); if (tdb) await tdb.weg(); });

test('lees: alleen Naam=max', () => {
  assert.deepEqual(G.lees('Bolle=max; x ; Jan=vol;Piet=MAX').map(r => r.naam), ['Bolle', 'Piet']);
});

test('buiten de testfase gebeurt er niets', () => {
  const log = { let() {}, fout() {} };
  assert.equal(G.start({ db }, { OW_TEST_GEVEN: 'Bolle=max' }, log, false), null);
});

test('vullen: wacht zonder account, daarna hoogste rang, alle trainingen op het hoogste niveau, bank en contant aangevuld', async () => {
  const [r] = G.lees('Bolle=max');
  const nu = Date.now();
  assert.equal(await G.geefEen(db, r, nu), 'wacht');
  await db.q('INSERT INTO accounts SET ?', [{ naam: 'bolle1', naam_klein: 'bolle1', straatnaam: 'Bolle', straatnaam_sleutel: 'bolle',
    ww_hash: 'x', geboren: '1990-03-01', voorwaarden_versie: 1, rol: 'speler', totp_geheim: null }]);
  const [a] = await db.q('SELECT id FROM accounts WHERE straatnaam = ?', ['Bolle']);
  await db.q('INSERT INTO tegoed (account_id, bijgewerkt_op) VALUES (?, NOW(3))', [a.id]);
  assert.equal(await G.geefEen(db, r, nu), 'gegeven');
  const [t] = await db.q('SELECT xp, bank, zwart, rang FROM tegoed WHERE account_id = ?', [a.id]);
  assert.equal(Number(t.bank), G.BANK_CENT);
  assert.equal(Number(t.zwart), G.ZWART_CENT);
  assert.equal(RANG.stand(Number(t.xp)).rang, RANG.RANGEN.length - 1);
  const v = await db.q("SELECT sleutel, niveau FROM vaardigheid WHERE account_id = ? AND soort = 'training'", [a.id]);
  assert.equal(v.length, VD.VAARDIGHEDEN.length);
  assert.ok(v.every(x => Number(x.niveau) === VD.TRAINING.NIVEAU_MAX));
  // nog een keer: vult alleen aan, boekt niet dubbel
  assert.equal(await G.geefEen(db, r, nu), 'gegeven');
  const [t2] = await db.q('SELECT bank, zwart FROM tegoed WHERE account_id = ?', [a.id]);
  assert.equal(Number(t2.bank), G.BANK_CENT);
  assert.equal(Number(t2.zwart), G.ZWART_CENT);
});
