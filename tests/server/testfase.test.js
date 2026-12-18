'use strict';
// U1: de testfase (OW_TESTFASE=aan, server/config.js). Het spel staat online voor de eigenaar en een paar testers:
// open punten houden de server niet tegen, niets wordt geïndexeerd, er is een lintje "Testversie", betalen staat uit, en
// ontbrekende geheimen komen uit de database (server/lib/sleutels.js, migratie 063). Zonder testfase blijft productie streng.
// Draait eigen servers op 3521 en 3522 met een eigen tijdelijke database.

const test = require('node:test');
const assert = require('node:assert/strict');
const config = require('../../server/config');
const M = require('../../server/db/migreer');
const SL = require('../../server/lib/sleutels');
const { tijdelijkeDb, dbEnv } = require('../hulp/omgeving');
const { startServer, wachtOp } = require('../hulp/server');

const P1 = 3521, P2 = 3522;
const hex = () => require('crypto').randomBytes(32).toString('hex');

// ---------------------------------------------------------------- config

test('config: OW_TESTFASE aan of uit; iets anders is een fout', () => {
  assert.equal(config.laad({}).testfase, false);
  for (const v of ['aan', '1', 'ja', 'true', ' AAN ']) assert.equal(config.laad({ OW_TESTFASE: v }).testfase, true, v);
  for (const v of ['uit', '0', 'nee', 'false', '']) assert.equal(config.laad({ OW_TESTFASE: v }).testfase, false, v);
  assert.throws(() => config.laad({ OW_TESTFASE: 'misschien' }), /OW_TESTFASE moet aan of uit zijn/);
});

test('config: productie zonder testfase weigert zonder geheimen; met testfase komen ze uit de database', () => {
  assert.throws(() => config.laad({ NODE_ENV: 'production' }), /OW_GEHEIM ontbreekt/);
  const c = config.laad({ NODE_ENV: 'production', OW_TESTFASE: 'aan', OW_SLEUTEL: hex() });
  assert.deepEqual([...c.geheimenUitDb], ['OW_GEHEIM', 'OW_CASINO_SLEUTEL'], 'alleen wat ontbreekt; de omgeving gaat voor');
  assert.equal(c.geheimen.OW_SLEUTEL.length, 32);
  assert.equal(c.geheimen.OW_GEHEIM, undefined, 'geen tijdelijke waarde: de server haalt hem uit de database');
  assert.equal(c.indexeer, false);
  assert.equal(c.open, 'weglaten');
  const streng = config.laad({ NODE_ENV: 'production', OW_GEHEIM: hex(), OW_SLEUTEL: hex(), OW_CASINO_SLEUTEL: hex() });
  assert.equal(streng.indexeer, true);
  assert.equal(streng.open, 'fout');
  assert.deepEqual([...streng.geheimenUitDb], []);
});

test('config: in de testfase staat betalen altijd uit', () => {
  assert.equal(config.laad({ OW_TESTFASE: 'aan', OW_BETAAL: 'nep' }).betaal, 'uit');
  assert.equal(config.laad({ OW_BETAAL: 'nep' }).betaal, 'nep');
});

test('config: geen geheim in de melding', () => {
  const kort = 'abcd1234abcd1234';
  try { config.laad({ NODE_ENV: 'production', OW_TESTFASE: 'aan', OW_GEHEIM: kort }); assert.fail('moet falen'); } catch (e) {
    assert.ok(!e.message.includes(kort));
  }
});

// ---------------------------------------------------------------- database en servers

let tdb;
test.before(async () => {
  tdb = await tijdelijkeDb('tf');
  await M.migreer(tdb.pool);
});
test.after(async () => { if (tdb) await tdb.weg(); });

test('sleutels: tien gelijktijdige aanroepen krijgen dezelfde drie sleutels, die daarna blijven', async () => {
  const namen = ['OW_GEHEIM', 'OW_SLEUTEL', 'OW_CASINO_SLEUTEL'];
  const uit = await Promise.all(Array.from({ length: 10 }, () => SL.haalOfMaak(tdb.pool, namen)));
  for (const u of uit) assert.deepEqual(u, uit[0]);
  for (const n of namen) assert.match(uit[0][n], /^[0-9a-f]{64}$/);
  assert.notEqual(uit[0].OW_GEHEIM, uit[0].OW_SLEUTEL);
  assert.deepEqual(await SL.haalOfMaak(tdb.pool, namen), uit[0]);
  const [r] = await tdb.pool.query('SELECT COUNT(*) AS n FROM server_sleutels');
  assert.equal(Number(r[0].n), 3);
  await assert.rejects(SL.haalOfMaak(tdb.pool, ['IETS_ANDERS']), /onbekende sleutelnaam/);
});

const prodEnv = extra => Object.assign({ NODE_ENV: 'production', OW_BETAAL: 'uit', IP_HEADER: 'x-real-ip' }, dbEnv(tdb.naam), extra);

test('productie in de testfase zonder geheimen: start, zelfde sleutels na een herstart, noindex, lintje en concept', { timeout: 120000 }, async () => {
  const [voor] = await tdb.pool.query('SELECT naam, HEX(waarde) AS w FROM server_sleutels ORDER BY naam');
  const env = prodEnv({ OW_TESTFASE: 'aan', SITE_URL: `http://127.0.0.1:${P1}` });
  for (let ronde = 1; ronde <= 2; ronde++) {
    const s = await startServer({ poort: P1, env, wachtMs: 60000 });
    try {
      await wachtOp(async () => (await fetch(s.url + '/api/gezond')).status === 200, { ms: 30000, stap: 200 })
        .catch(() => { throw new Error('niet gezond:\n' + s.uitvoer().slice(-1500)); });
      const uit = s.uitvoer();
      assert.match(uit, /geheimen uit de database \(testfase\)/);
      const [na] = await tdb.pool.query('SELECT naam, HEX(waarde) AS w FROM server_sleutels ORDER BY naam');
      assert.deepEqual(na, voor, `ronde ${ronde}: dezelfde sleutels`);
      for (const r of na) assert.ok(!uit.toLowerCase().includes(r.w.toLowerCase()), 'geen sleutel in het log');
      if (ronde === 2) break;

      const robots = await (await fetch(s.url + '/robots.txt')).text();
      assert.equal(robots, 'User-agent: *\nDisallow: /\n');
      assert.equal((await fetch(s.url + '/sitemap.xml')).status, 404);
      const r = await fetch(s.url + '/');
      const html = await r.text();
      assert.equal(r.status, 200);
      assert.equal(r.headers.get('x-robots-tag'), 'noindex, nofollow');
      assert.match(r.headers.get('strict-transport-security') || '', /max-age=31536000/, 'HSTS in productie');
      assert.match(html, /<meta name="robots" content="noindex,nofollow">/);
      assert.doesNotMatch(html, /application\/ld\+json/, 'geen gestructureerde gegevens');
      assert.match(html, /<p class="testlint" role="note">Testversie<\/p>/);
      assert.match(html, /<p>Bedrijfsgegevens volgen bij de opening.<\/p>/, 'de voet zegt dat de bedrijfsgegevens volgen');
      assert.doesNotMatch(html, /\{bedrijf_|\{email_|\[\[/, 'geen open plaatshouder in de html');
      for (const pad of ['/voorwaarden', '/privacy']) {
        const t = await (await fetch(s.url + pad)).text();
        assert.match(t, /<p class="concept-regel">Concept, nog niet volledig<\/p>/, pad);
      }
      assert.doesNotMatch(await (await fetch(s.url + '/spelregels')).text(), /<p class="concept-regel">/);
      // het lintje staat ook op de pagina’s die per verzoek renderen (inloggen, registreren)
      assert.match(await (await fetch(s.url + '/inloggen')).text(), /class="testlint"/);
    } finally {
      const st = await s.stop();
      assert.equal(st.code, 0, 'netjes gestopt op SIGTERM');
    }
  }
});

test('productie zonder testfase: open punten houden de server nog steeds tegen', { timeout: 60000 }, async () => {
  const s = await startServer({ poort: P2, wachtMs: 30000,
    env: prodEnv({ OW_GEHEIM: hex(), OW_SLEUTEL: hex(), OW_CASINO_SLEUTEL: hex(), SITE_URL: `http://127.0.0.1:${P2}` }) });
  const st = s.gestopt() || await Promise.race([s.einde, new Promise(r => setTimeout(() => r(null), 20000))]);
  try {
    assert.ok(st, 'de server stopt vanzelf');
    assert.notEqual(st.code, 0);
    assert.match(s.uitvoer(), /open punt \{/);
  } finally { await s.stop(); }
});

test('productie zonder testfase en zonder geheimen start niet', { timeout: 60000 }, async () => {
  const s = await startServer({ poort: P2, wachtMs: 20000, env: prodEnv({}) });
  const st = s.gestopt() || await Promise.race([s.einde, new Promise(r => setTimeout(() => r(null), 15000))]);
  try {
    assert.ok(st && st.code !== 0, 'stopt met een foutcode');
    assert.match(s.uitvoer(), /OW_GEHEIM ontbreekt/);
  } finally { await s.stop(); }
});
