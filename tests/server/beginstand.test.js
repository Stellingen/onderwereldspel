'use strict';
// Integrator: een nieuw account kan meteen spelen. Registreren maakt in dezelfde transactie als het account de rijen
// tegoed (startgeld via één boeking in het grootboek), bron, justitie en spelstand (server/lib/beginstand.js).

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mysql = require('mysql2/promise');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');
const E = require('../../gedeeld/regels/eenheden');
const R = require('../../gedeeld/bronnen');
const SCHEMA = require('../../gedeeld/stand-schema');
const tegoed = require('../../server/lib/tegoed');
const { tx } = require('../../server/db/tx');
const { maakBeginstand } = require('../../server/lib/beginstand');

const ZELF = { 'Content-Type': 'application/json', 'X-OW': '1', 'Sec-Fetch-Site': 'same-origin' };
let db;
const gemaakt = [];
test.before(() => { db = mysql.createPool({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, connectionLimit: 2, timezone: 'Z' }); });
test.after(async () => {
  if (gemaakt.length) await db.query('DELETE FROM accounts WHERE id IN (?)', [gemaakt]);
  await db.end();
});
const q = async (sql, p) => (await db.query(sql, p))[0];

test('registreren: tegoed met startgeld uit het grootboek, bron, justitie en spelstand', async () => {
  const naam = `Begin_${crypto.randomBytes(4).toString('hex')}`;
  const r = await fetch(URL + '/api/registreer', {
    method: 'POST', headers: ZELF, body: JSON.stringify({ naam, ww: 'paars konijn op de fiets', maand: 5, jaar: '1995' })
  });
  assert.equal(r.status, 201, await r.text());
  const [acc] = await q('SELECT id FROM accounts WHERE naam_klein = ?', [naam.toLowerCase()]);
  const id = acc.id;
  gemaakt.push(id);

  const [t] = await q('SELECT zwart, kluis, bank, xp, rang FROM tegoed WHERE account_id = ?', [id]);
  assert.deepEqual({ zwart: +t.zwart, kluis: +t.kluis, bank: +t.bank, xp: +t.xp, rang: +t.rang },
    { zwart: E.STARTGELD_CENT, kluis: 0, bank: 0, xp: 0, rang: 0 });
  assert.equal(E.STARTGELD_CENT, 25000, '€ 250 (D102, eenvoudronde 19 dec)');

  const gb = await q('SELECT munt, bedrag, saldo_na, soort, herkomst FROM grootboek WHERE account_id = ?', [id]);
  assert.equal(gb.length, 1, 'precies één boeking');
  assert.deepEqual({ munt: gb[0].munt, bedrag: +gb[0].bedrag, saldo_na: +gb[0].saldo_na, soort: gb[0].soort, herkomst: gb[0].herkomst },
    { munt: 'zwart', bedrag: E.STARTGELD_CENT, saldo_na: E.STARTGELD_CENT, soort: 'start', herkomst: 'server' });
  const af = await tegoed.afstem({ q }, id);
  assert.ok(af.ok, JSON.stringify(af.verschillen));

  const [b] = await q('SELECT energie_w, hp_w, hitte_w, pot_w FROM bron WHERE account_id = ?', [id]);
  assert.ok(b, 'rij in bron');
  assert.equal(+b.energie_w, R.tank(R.begin({ tier: 'gratis' }, Date.now())), 'volle tank');
  assert.equal(+b.hp_w, R.B.HP_MAX);
  assert.equal(+b.hitte_w, 0);
  assert.equal(+b.pot_w, 0);

  const [j] = await q('SELECT cel_tot, ziekenhuis_tot FROM justitie WHERE account_id = ?', [id]);
  assert.ok(j, 'rij in justitie');
  assert.equal(j.cel_tot, null);
  assert.equal(j.ziekenhuis_tot, null);

  const [s] = await q('SELECT versie, stand, bytes, rev FROM spelstand WHERE account_id = ?', [id]);
  assert.ok(s, 'rij in spelstand');
  assert.equal(+s.versie, SCHEMA.VERSIE);
  assert.equal(+s.rev, 0);
  const stand = JSON.parse(s.stand);
  assert.deepEqual(stand, SCHEMA.leeg());
  assert.equal(SCHEMA.controleer(stand).ok, true);
  assert.equal(+s.bytes, Buffer.byteLength(s.stand, 'utf8'));
});

test('beginstand is alles of niets: faalt er iets in de transactie, dan blijft er niets staan', async () => {
  const naam = `bst_${crypto.randomBytes(4).toString('hex')}`;
  let id = null;
  await assert.rejects(tx(db, async c => {
    const [r] = await c.query(`INSERT INTO accounts (naam, naam_klein, straatnaam, straatnaam_sleutel, ww_hash, geboren, voorwaarden_versie)
      VALUES (?, ?, ?, ?, 'x', '1995-05-01', 1)`, [naam, naam, naam, naam]);
    id = r.insertId;
    await maakBeginstand(c, id);
    await maakBeginstand(c, id);              // tweede keer: spelstand bestaat al, dus de hele transactie gaat terug
  }), /Duplicate/);
  assert.ok(id);
  for (const tabel of ['accounts', 'tegoed', 'grootboek', 'bron', 'justitie', 'spelstand']) {
    const kol = tabel === 'accounts' ? 'id' : 'account_id';
    const [n] = await q(`SELECT COUNT(*) AS n FROM ${tabel} WHERE ${kol} = ?`, [id]);
    assert.equal(+n.n, 0, `${tabel} leeg na terugdraaien`);
  }
});
