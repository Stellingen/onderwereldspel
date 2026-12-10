'use strict';
// M0-02: servergeraamte. Config met verplichte geheimen, routes uit een map, statische mappen van het verhaal,
// foutafhandeling en /api/gezond: 200 met database, 503 zonder database, bij een openstaande of gewijzigde migratie.
// Eigen servers op 3291 tot 3295 (boven 3200); de vaste testserver op 3199 komt van scripts/test.js.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const express = require('express');
const config = require('../../server/config');
const { laadRoutes } = require('../../server/app');
const M = require('../../server/db/migreer');
const { URL, tijdelijkeDb, dbEnv, geheimenEnv } = require('../hulp/omgeving');
const { startServer, wachtOp } = require('../hulp/server');

const HEX = 'ab'.repeat(32);

function kaleStatus(adres, headers) {
  return new Promise((ja, nee) => {
    http.get(adres, { headers }, res => { res.resume(); ja(res.statusCode); }).on('error', nee);
  });
}

test('config: geheimen verplicht in productie, OW_TEST nooit in productie', () => {
  const g = { OW_GEHEIM: HEX, OW_SLEUTEL: HEX, OW_CASINO_SLEUTEL: Buffer.alloc(32, 7).toString('base64') };
  const c = config.laad(Object.assign({ NODE_ENV: 'production' }, g));
  assert.strictEqual(c.geheimen.OW_GEHEIM.length, 32);
  assert.strictEqual(c.geheimen.OW_CASINO_SLEUTEL.length, 32);
  assert.deepStrictEqual(c.tijdelijkeGeheimen, []);
  assert.throws(() => config.laad({ NODE_ENV: 'production', OW_GEHEIM: HEX, OW_SLEUTEL: HEX }), /OW_CASINO_SLEUTEL ontbreekt/);
  assert.throws(() => config.laad(Object.assign({}, g, { OW_SLEUTEL: 'abcd' })), /OW_SLEUTEL is te kort/);
  assert.throws(() => config.laad(Object.assign({ NODE_ENV: 'production', OW_TEST: '1' }, g)), /OW_TEST/);
  const dev = config.laad({});
  assert.deepStrictEqual([...dev.tijdelijkeGeheimen].sort(), ['OW_CASINO_SLEUTEL', 'OW_GEHEIM', 'OW_SLEUTEL']);
  assert.strictEqual(dev.poort, 3101);
  // de foutmelding noemt nooit de waarde
  try { config.laad({ OW_GEHEIM: 'geheimpje' }); } catch (e) { assert.ok(!e.message.includes('geheimpje')); }
  assert.deepStrictEqual(config.dbConfig({ OW_DB_SOCKET: '/s', OW_DB_NAAM: 'ow_x' }),
    { database: 'ow_x', user: 'root', naam: 'ow_x', socketPath: '/s' });
  assert.strictEqual(config.dbConfig({ MYSQL_URL: 'mysql://u:p@h:1/onderwereld' }).naam, 'onderwereld');
});

test('routes uit een map: alfabetisch, volgorde, _ overslaan, alleenTest', () => {
  const map = fs.mkdtempSync(path.join(os.tmpdir(), 'ow-routes-'));
  try {
    const schrijf = (f, s) => fs.writeFileSync(path.join(map, f), s);
    schrijf('b.js', "module.exports = (app, ctx) => ctx.geladen.push('b');");
    schrijf('a.js', "module.exports = (app, ctx) => ctx.geladen.push('a');");
    schrijf('z.js', "module.exports = (app, ctx) => ctx.geladen.push('z'); module.exports.volgorde = 10;");
    schrijf('_uit.js', "module.exports = (app, ctx) => ctx.geladen.push('_uit');");
    schrijf('test.js', "module.exports = (app, ctx) => ctx.geladen.push('test'); module.exports.alleenTest = true;");
    const ctx = { geladen: [], config: { test: false } };
    laadRoutes(express(), ctx, map);
    assert.deepStrictEqual(ctx.geladen, ['z', 'a', 'b']);
    const ctx2 = { geladen: [], config: { test: true } };
    laadRoutes(express(), ctx2, map);
    assert.deepStrictEqual(ctx2.geladen, ['z', 'a', 'b', 'test']);
  } finally { fs.rmSync(map, { recursive: true, force: true }); }
});

test('testserver: /api/gezond 200 met database', async () => {
  for (const pad of ['/api/gezond', '/api/health']) {
    const r = await fetch(URL + pad);
    assert.strictEqual(r.status, 200, pad);
    assert.deepStrictEqual(await r.json(), { ok: true });
    assert.strictEqual(r.headers.get('cache-control'), 'no-store');
    assert.match(r.headers.get('x-ow-req') || '', /^[0-9a-f]{12}$/);
  }
});

test('testserver: statische mappen van het verhaal met no-cache en ETag', async () => {
  for (const pad of ['/js/notap.js', '/css/verhaal.css', '/stad/vendor/three.module.min.js', '/icons/favicon.svg']) {
    const r = await fetch(URL + pad);
    assert.strictEqual(r.status, 200, pad);
    assert.strictEqual(r.headers.get('cache-control'), 'no-cache', pad);
    const etag = r.headers.get('etag');
    assert.ok(etag, `ETag op ${pad}`);
    await r.arrayBuffer();
    // node:http, want fetch zet bij If-None-Match zelf Cache-Control: no-cache erbij
    assert.strictEqual(await kaleStatus(URL + pad, { 'If-None-Match': etag }), 304, `304 op ${pad}`);
  }
  // inhoud gelijk aan het bestand op schijf
  const r = await fetch(URL + '/js/notap.js');
  assert.strictEqual(await r.text(), fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'js', 'notap.js'), 'utf8'));
});

test('testserver: onbekend adres geeft 404, API als JSON {fout, code}', async () => {
  const a = await fetch(URL + '/api/bestaat-niet');
  assert.strictEqual(a.status, 404);
  assert.deepStrictEqual(await a.json(), { fout: 'Deze pagina bestaat niet.', code: 'niet_gevonden' });
  const p = await fetch(URL + '/bestaat-niet');
  assert.strictEqual(p.status, 404);
  assert.match(p.headers.get('content-type'), /text\/html/);
  assert.match(await p.text(), /Doodlopende steeg/);
  for (const pad of ['/js/../../server/config.js', '/js/%2e%2e/%2e%2e/server/config.js', '/server/config.js', '/stad/stad-map.js']) {
    const r = await fetch(URL + pad);
    assert.ok(r.status === 404 || r.status === 400 || r.status === 403, `${pad} gaf ${r.status}`);
    assert.ok(!(await r.text()).includes('OW_GEHEIM'), pad);
  }
});

test('zonder database: /api/gezond 503, server draait wel, onderhoud werkt', async t => {
  const s = await startServer({ poort: 3291, env: Object.assign(geheimenEnv(), { OW_DB_SOCKET: '/tmp/claude-0/bestaat-niet.sock', OW_DB_NAAM: 'ow_geen' }) });
  t.after(() => s.stop());
  const r = await fetch(s.url + '/api/gezond');
  assert.strictEqual(r.status, 503);
  assert.deepStrictEqual(await r.json(), { ok: false });
  assert.strictEqual((await fetch(s.url + '/js/notap.js')).status, 200, 'statisch werkt zonder database');

  const zonder = await startServer({ poort: 3292, env: Object.assign(geheimenEnv(), { OW_ONDERHOUD: '1' }) });
  t.after(() => zonder.stop());
  const g = await fetch(zonder.url + '/api/gezond');
  assert.strictEqual(g.status, 503, 'geen database ingesteld');
  assert.deepStrictEqual(await g.json(), { ok: false });
  const o = await fetch(zonder.url + '/api/iets');
  assert.strictEqual(o.status, 503);
  assert.strictEqual((await o.json()).code, 'onderhoud');
});

test('met database: 503 bij openstaande of gewijzigde migratie, 200 zodra alles bij is', async t => {
  const db = await tijdelijkeDb('gez');
  const s = await startServer({ poort: 3293, env: Object.assign(geheimenEnv(), dbEnv(db.naam), { OW_DEV: '0' }) });
  t.after(async () => { await s.stop(); await db.weg(); });

  const status = async () => (await fetch(s.url + '/api/gezond')).status;
  assert.strictEqual(await status(), 503, 'lege database: 001 staat open');
  await M.migreer(db.pool);
  assert.strictEqual(await status(), 200, 'na migreren gezond');
  await db.pool.query("UPDATE schema_versie SET controlesom = REPEAT('0', 64) WHERE versie = 1");
  assert.strictEqual(await status(), 503, 'gewijzigde migratie');
  await db.pool.query('UPDATE schema_versie SET controlesom = ? WHERE versie = 1', [M.bestanden()[0].controlesom]);
  assert.strictEqual(await status(), 200);
});

test('OW_DEV=1: de server migreert zelf; SIGTERM stopt netjes', async t => {
  const db = await tijdelijkeDb('gez');
  const s = await startServer({ poort: 3294, env: Object.assign(geheimenEnv(), dbEnv(db.naam), { OW_DEV: '1' }) });
  t.after(async () => { await s.stop(); await db.weg(); });
  await wachtOp(async () => (await fetch(s.url + '/api/gezond')).status === 200);
  const uit = await s.stop();
  assert.strictEqual(uit.code, 0, s.uitvoer());
  assert.match(s.uitvoer(), /"msg":"stoppen"/);
});

test('productie start niet zonder geheimen, en nooit met OW_TEST', async () => {
  const a = await startServer({ poort: 3295, env: { NODE_ENV: 'production' } });
  const ua = await a.einde;
  assert.strictEqual(ua.code, 1);
  assert.match(a.uitvoer(), /OW_GEHEIM ontbreekt/);
  const b = await startServer({ poort: 3295, env: Object.assign(geheimenEnv(), { NODE_ENV: 'production', OW_TEST: '1' }) });
  assert.strictEqual((await b.einde).code, 1);
  // geen geheim in de uitvoer
  const g = geheimenEnv();
  const c = await startServer({ poort: 3295, env: Object.assign({}, g, { NODE_ENV: 'production', OW_SLEUTEL: 'te-kort' }) });
  assert.strictEqual((await c.einde).code, 1);
  assert.ok(!c.uitvoer().includes(g.OW_GEHEIM) && !c.uitvoer().includes('te-kort'));
});
