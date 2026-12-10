'use strict';
// M0-03: migreren met controlesom, en 001-basis.sql = schema versie 2 met D22 tot D28, D71 en D105 (09-dwars.md).
// Elke test werkt in een eigen tijdelijke database (ow_mig_...), die na afloop weg is.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const M = require('../../server/db/migreer');
const { tx } = require('../../server/db/tx');
const { tijdelijkeDb, dbEnv } = require('../hulp/omgeving');
const { schoneEnv } = require('../hulp/server');

const ROOT = path.join(__dirname, '..', '..');
const SCHEMA = path.join(ROOT, 'server', 'db', 'migraties', '001-basis.sql');

test('splits: puntkomma in strings en commentaar breekt niets', () => {
  const sql = `-- kop; met puntkomma en auto's
CREATE TABLE a (x VARCHAR(5) DEFAULT 'a;b', y INT); /* blok ; */
INSERT INTO a VALUES ('it''s;', 1);   -- staart; nog een
INSERT INTO \`b;c\` VALUES ("d;e");
`;
  assert.deepStrictEqual(M.splits(sql), [
    "CREATE TABLE a (x VARCHAR(5) DEFAULT 'a;b', y INT)",
    "INSERT INTO a VALUES ('it''s;', 1)",
    'INSERT INTO `b;c` VALUES ("d;e")'
  ]);
  assert.throws(() => M.splits("SELECT 'open"), /niet afgesloten/);
});

test('bestanden: namen NNN-naam.sql, op volgorde, met sha256', () => {
  const lijst = M.bestanden();
  assert.ok(lijst.length >= 1);
  assert.strictEqual(lijst[0].versie, 1);
  assert.strictEqual(lijst[0].naam, '001-basis.sql');
  assert.strictEqual(lijst[0].controlesom, crypto.createHash('sha256').update(fs.readFileSync(SCHEMA)).digest('hex'));
  for (let i = 1; i < lijst.length; i++) assert.ok(lijst[i].versie > lijst[i - 1].versie);
});

test('schema laadt foutloos in een lege database en tweede keer is niets te doen', async t => {
  const db = await tijdelijkeDb('mig');
  t.after(() => db.weg());

  const voor = await M.status(db.pool);
  assert.strictEqual(voor.ok, false);
  assert.ok(voor.open.some(o => o.naam === '001-basis.sql'));

  const uit = await M.migreer(db.pool);
  assert.ok(uit.gedraaid.some(g => g.naam === '001-basis.sql'));

  const [tabellen] = await db.pool.query(
    'SELECT table_name AS n FROM information_schema.tables WHERE table_schema = DATABASE()');
  const namen = new Set(tabellen.map(r => r.n || r.N || r.TABLE_NAME));
  // 47 tabellen uit schema v2 plus D71 (3) en D26 (6) = 56 na 001 en 002; latere migraties tellen hun eigen CREATE TABLE mee
  const later = M.bestanden().filter(b => b.versie > 2)
    .reduce((n, b) => n + M.splits(b.sql).filter(x => /^CREATE\s+TABLE\b/i.test(x)).length, 0);
  assert.strictEqual(namen.size, 56 + later, `aantal tabellen: ${namen.size}`);
  for (const n of ['schema_versie', 'accounts', 'sessies', 'tegoed', 'grootboek', 'verhaal_stand', 'casino_ronde', 'casino_zaad',
    'casino_speler', 'casino_speler_dag', 'casino_week', 'plannen', 'lid_periode', 'berichten', 'meldingen_speler',
    'hulp_zoek', 'hulp_stem', 'site_teller', 'site_registratie']) assert.ok(namen.has(n), `tabel ${n}`);

  const [rij] = await db.pool.query('SELECT naam, controlesom FROM schema_versie WHERE versie = 1');
  assert.strictEqual(rij[0].naam, '001-basis.sql');
  assert.strictEqual(rij[0].controlesom, M.bestanden()[0].controlesom);

  const na = await M.status(db.pool);
  assert.strictEqual(na.ok, true);
  const nogmaals = await M.migreer(db.pool);
  assert.deepStrictEqual(nogmaals.gedraaid, []);

  await t.test('kolommen en regels uit de dwarsronde', async () => {
    const kol = async tabel => {
      const [r] = await db.pool.query(
        'SELECT column_name AS k, column_type AS ty FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ?', [tabel]);
      return new Map(r.map(x => [x.k, x.ty]));
    };
    const acc = await kol('accounts');
    for (const k of ['naam', 'straatnaam', 'straatnaam_sleutel', 'herstel_hash', 'geboren', 'ranglijst_uit', 'proef_gebruikt']) {
      assert.ok(acc.has(k), `accounts.${k} (D25, D26, D105)`);
    }
    assert.ok(!acc.has('leeftijd_ok_op') && !acc.has('volwassen_ok_op'), 'D25: geen leeftijd_ok_op en volwassen_ok_op');
    assert.ok(!(await kol('tegoed')).has('fiches'), 'D23: geen tegoed.fiches');
    assert.ok(!/fiches/.test((await kol('grootboek')).get('munt')), 'D23: grootboek.munt zonder fiches');
    assert.match((await kol('sessies')).get('soort'), /'verhaal'/, 'D27');
    const cr = await kol('casino_ronde');
    assert.ok(!cr.has('munt') && !cr.has('saldo_na'), 'D71: geen munt en saldo_na');
    for (const k of ['inzet_wit', 'inzet_zwart', 'uit_wit', 'uit_zwart', 'saldo_wit_na', 'saldo_zwart_na', 'soort']) assert.ok(cr.has(k), `casino_ronde.${k}`);
    assert.match((await kol('casino_zaad')).get('soort'), /'volgend','actief','onthuld'/);
  });

  await t.test('beperkingen werken: centen tot 1e15 (migratie 011), geboren op dag 1, unieke straatnaam, kleur per ronde', async () => {
    const q = (sql, p) => db.pool.query(sql, p);
    const account = async (naam, extra = {}) => {
      const v = Object.assign({ naam, naam_klein: naam.toLowerCase(), straatnaam: naam, straatnaam_sleutel: naam.toLowerCase(),
        ww_hash: 'x', geboren: '2000-03-01', voorwaarden_versie: 1 }, extra);
      const [r] = await q('INSERT INTO accounts SET ?', [v]);
      return r.insertId;
    };
    const a = await account('piet_7');
    await assert.rejects(account('Piet_7', { straatnaam_sleutel: 'anders' }), /Duplicate/, 'gebruikersnaam uniek zonder hoofdletters');
    await assert.rejects(account('jan_1', { straatnaam_sleutel: 'piet_7' }), /Duplicate/, 'straatnaam_sleutel uniek');
    await assert.rejects(account('kees_2', { straatnaam_sleutel: 'kees_2', geboren: '2000-03-15' }), /CONSTRAINT|check/i, 'geboren op dag 1');

    await q('INSERT INTO tegoed SET account_id = ?, zwart = ?, bank = ?, bijgewerkt_op = NOW(3)', [a, '1000000000000000', '0']);
    await assert.rejects(q('UPDATE tegoed SET zwart = zwart + 1 WHERE account_id = ?', [a]), /CONSTRAINT|check/i, 'plafond 1e15 cent');
    await assert.rejects(q('UPDATE tegoed SET bank = -1 WHERE account_id = ?', [a]), /CONSTRAINT|check|range/i, 'nooit onder nul');

    const sessie = crypto.randomBytes(32);
    await q("INSERT INTO sessies VALUES (?, ?, 'verhaal', NOW(3), NOW(3) + INTERVAL 30 DAY, NOW(3), NULL, NULL, NULL)", [sessie, a]);

    await q("INSERT INTO casino_zaad (account_id, server_zaad, zaad_hash, klant_zaad, soort, gemaakt_op) VALUES (?, 'x', REPEAT('a',64), 'k', 'actief', NOW(3))", [a]);
    await q("INSERT INTO casino_zaad (account_id, server_zaad, zaad_hash, klant_zaad, soort, gemaakt_op) VALUES (?, 'y', REPEAT('b',64), 'k', 'volgend', NOW(3))", [a]);
    await assert.rejects(q("INSERT INTO casino_zaad (account_id, server_zaad, zaad_hash, klant_zaad, soort, gemaakt_op) VALUES (?, 'z', REPEAT('c',64), 'k', 'actief', NOW(3))", [a]),
      /Duplicate/, 'één actief zaad per account');

    const ronde = (id, v) => q(`INSERT INTO casino_ronde SET ?`, [Object.assign({
      account_id: a, ronde_id: id.padEnd(26, '0'), spel: 'roulette', motor: 1, zaad_id: 1, nonce: 0, verzoek_hash: Buffer.alloc(16),
      soort: 'gewoon', inzet: 500, inzet_wit: 200, inzet_zwart: 300, uit: 0, uit_wit: 0, uit_zwart: 0, status: 'klaar',
      saldo_wit_na: 0, saldo_zwart_na: 0, t: new Date()
    }, v)]);
    await ronde('A', {});
    await assert.rejects(ronde('B', { nonce: 0 }), /Duplicate/, 'UNIQUE (zaad_id, nonce)');
    await assert.rejects(ronde('C', { nonce: 1, inzet_zwart: 299 }), /CONSTRAINT|check/i, 'inzet_wit + inzet_zwart = inzet');
    await assert.rejects(ronde('D', { nonce: 2, uit: 100, uit_wit: 100, uit_zwart: 1 }), /CONSTRAINT|check/i, 'uit_wit + uit_zwart = uit');
    await assert.rejects(ronde('E', { nonce: 3, inzet: 0, inzet_wit: 0, inzet_zwart: 0 }), /CONSTRAINT|check/i, 'inzet 0 alleen gratis of toernooi');
    await ronde('F', { nonce: 4, soort: 'gratis', inzet: 0, inzet_wit: 0, inzet_zwart: 0 });
  });

  await t.test('tx: commit, terugdraaien bij een fout', async () => {
    await tx(db.pool, c => c.query("INSERT INTO server_kv VALUES ('a', '{}', NOW(3))"));
    await assert.rejects(tx(db.pool, async c => {
      await c.query("INSERT INTO server_kv VALUES ('b', '{}', NOW(3))");
      throw new Error('stop');
    }), /stop/);
    const [r] = await db.pool.query('SELECT k FROM server_kv ORDER BY k');
    assert.deepStrictEqual(r.map(x => x.k), ['a']);
  });
});

test('een gewijzigde, al gedraaide migratie stopt het migreren; nieuwe bestanden draaien op volgorde', async t => {
  const db = await tijdelijkeDb('mig');
  const map = fs.mkdtempSync(path.join(os.tmpdir(), 'ow-migraties-'));
  t.after(async () => { fs.rmSync(map, { recursive: true, force: true }); await db.weg(); });

  fs.writeFileSync(path.join(map, '001-basis.sql'), fs.readFileSync(SCHEMA));
  await M.migreer(db.pool, { map });

  // nieuw bestand: alleen dat draait
  fs.writeFileSync(path.join(map, '002-proef.sql'), "CREATE TABLE proef (id INT PRIMARY KEY);\nINSERT INTO proef VALUES (1);\n");
  const uit = await M.migreer(db.pool, { map });
  assert.deepStrictEqual(uit.gedraaid.map(g => g.naam), ['002-proef.sql']);

  // kapot bestand: fout met naam en statement, niet vastgelegd
  fs.writeFileSync(path.join(map, '003-kapot.sql'), 'CREATE TABLE goed (id INT);\nDIT IS GEEN SQL;\n');
  await assert.rejects(M.migreer(db.pool, { map }), e => e.code === 'sql' && /003-kapot\.sql, statement 2 van 2/.test(e.message));
  assert.strictEqual((await M.status(db.pool, map)).open.length, 1);
  fs.rmSync(path.join(map, '003-kapot.sql'));

  // één byte anders in een gedraaid bestand
  fs.appendFileSync(path.join(map, '002-proef.sql'), ' ');
  const st = await M.status(db.pool, map);
  assert.strictEqual(st.ok, false);
  assert.deepStrictEqual(st.gewijzigd.map(g => g.naam), ['002-proef.sql']);
  await assert.rejects(M.migreer(db.pool, { map }), e => e.code === 'gewijzigd');

  // twee bestanden met hetzelfde nummer of een verkeerde naam
  fs.writeFileSync(path.join(map, '002-dubbel.sql'), 'SELECT 1;');
  assert.throws(() => M.bestanden(map), /twee migraties met nummer 002/);
  fs.rmSync(path.join(map, '002-dubbel.sql'));
  fs.writeFileSync(path.join(map, '4-fout.sql'), 'SELECT 1;');
  assert.throws(() => M.bestanden(map), /verkeerde naam/);
});

test('opdrachtregel: migreer.js en --status met exitcodes', async t => {
  const db = await tijdelijkeDb('mig');
  t.after(() => db.weg());
  const script = path.join(ROOT, 'server', 'db', 'migreer.js');
  const env = schoneEnv(dbEnv(db.naam));
  const draai = (...a) => spawnSync(process.execPath, [script, ...a], { env, encoding: 'utf8', timeout: 30000 });

  const leeg = draai('--status');
  assert.strictEqual(leeg.status, 3, leeg.stdout + leeg.stderr);
  const m = draai();
  assert.strictEqual(m.status, 0, m.stdout + m.stderr);
  assert.match(m.stdout, /gedraaid {2}001-basis\.sql/);
  const st = draai('--status');
  assert.strictEqual(st.status, 0, st.stdout + st.stderr);
  assert.match(st.stdout, /Alles bij/);
});
