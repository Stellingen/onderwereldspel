'use strict';
// OW_LID_GEVEN: lidmaatschap geven vanuit de omgeving, één keer per regel, wachtend op een account dat nog niet bestaat.
const test = require('node:test');
const assert = require('node:assert/strict');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const G = require('../../server/lib/lid-geven');
const lid = require('../../server/lib/lid');

let tdb, db;
test.before(async () => {
  tdb = await tijdelijkeDb('lidgeven');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 2 });
});
test.after(async () => { if (db) await db.sluit().catch(() => {}); if (tdb) await tdb.weg(); });

test('lees: alleen geldige regels', () => {
  assert.deepEqual(G.lees('Bolle=hr:365; x ; Jan=vip:30;fout=goud:1').map(r => [r.naam, r.tier, r.dagen]), [['Bolle', 'hr', 365], ['Jan', 'vip', 30]]);
});

test('geven: wacht zonder account, geeft één keer, daarna niets meer', async () => {
  const [r] = G.lees('Bolle=hr:365');
  const nu = Date.now();
  assert.equal(await G.geefEen(db, r, nu), 'wacht');
  await db.q('INSERT INTO accounts SET ?', [{ naam: 'bolle1', naam_klein: 'bolle1', straatnaam: 'Bolle', straatnaam_sleutel: 'bolle',
    ww_hash: 'x', geboren: '1990-03-01', voorwaarden_versie: 1, rol: 'speler', totp_geheim: null }]);
  assert.equal(await G.geefEen(db, r, nu), 'gegeven');
  assert.equal(await G.geefEen(db, r, nu), 'al');
  const [a] = await db.q('SELECT id FROM accounts WHERE straatnaam = ?', ['Bolle']);
  const st = await db.tx(c => lid.stand(c, Number(a.id), nu + 1000));
  assert.equal(st.nr, 2);
  const p = await db.q('SELECT COUNT(*) AS n FROM lid_periode WHERE account_id = ?', [a.id]);
  assert.equal(Number(p[0].n), 1);
});
