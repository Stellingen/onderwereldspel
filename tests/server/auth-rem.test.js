'use strict';
// M0-06: remmen buiten de testschaal, op een eigen server (poort 3241, eigen database, OW_TEST=0).
// - registreren: 10 per uur per adres, daarna 429 met de echte wachttijd;
// - met IP_HEADER=x-real-ip telt de kop die de rand zet; X-Forwarded-For telt nooit.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const M = require('../../server/db/migreer');
const { tijdelijkeDb, dbEnv, geheimenEnv } = require('../hulp/omgeving');
const { startServer } = require('../hulp/server');

const ZELF = { 'Content-Type': 'application/json', 'X-OW': '1', 'Sec-Fetch-Site': 'same-origin' };
const uniek = () => `r${crypto.randomBytes(5).toString('hex')}`;

test('rem op registreren en het adres uit IP_HEADER', async t => {
  const db = await tijdelijkeDb('rem');
  await M.migreer(db.pool);
  const s = await startServer({ poort: 3241, env: Object.assign(geheimenEnv(), dbEnv(db.naam), { OW_DEV: '0', OW_TEST: '0', IP_HEADER: 'x-real-ip' }) });
  t.after(async () => { await s.stop(); await db.weg(); });
  const post = (pad, lijf, koppen) => fetch(s.url + pad, { method: 'POST', headers: Object.assign({}, ZELF, koppen), body: JSON.stringify(lijf) });

  // registreren: 10 per uur per adres; X-Forwarded-For wisselen helpt niet
  for (let i = 0; i < 10; i++) {
    const r = await post('/api/registreer', { naam: uniek(), ww: 'paars konijn op de fiets', maand: 3, jaar: '1990' },
      { 'X-Real-IP': '198.51.100.7', 'X-Forwarded-For': `203.0.113.${i}` });
    assert.equal(r.status, 201, `registratie ${i + 1}`);
  }
  const vol = await post('/api/registreer', { naam: uniek(), ww: 'paars konijn op de fiets', maand: 3, jaar: '1990' },
    { 'X-Real-IP': '198.51.100.7', 'X-Forwarded-For': '203.0.113.200' });
  assert.equal(vol.status, 429);
  const d = await vol.json();
  assert.equal(d.code, 'rem');
  assert.ok(d.wacht > 3500 && d.wacht <= 3600);
  assert.equal(d.tekst, 'Je hebt het te vaak geprobeerd. Over 60 minuten kun je het opnieuw proberen.');
  // een ander adres volgens de rand mag wel
  assert.equal((await post('/api/registreer', { naam: uniek(), ww: 'paars konijn op de fiets', maand: 3, jaar: '1990' }, { 'X-Real-IP': '198.51.100.8' })).status, 201);

  // inloggen: naam+adres volgt X-Real-IP, niet X-Forwarded-For
  const naam = uniek();
  assert.equal((await post('/api/registreer', { naam, ww: 'paars konijn op de fiets', maand: 3, jaar: '1990' }, { 'X-Real-IP': '198.51.100.9' })).status, 201);
  for (let i = 0; i < 5; i++) {
    assert.equal((await post('/api/inloggen', { naam, ww: 'fout wachtwoord ' + i }, { 'X-Real-IP': '192.0.2.1', 'X-Forwarded-For': `10.0.0.${i}` })).status, 401);
  }
  assert.equal((await post('/api/inloggen', { naam, ww: 'paars konijn op de fiets' }, { 'X-Real-IP': '192.0.2.1', 'X-Forwarded-For': '10.9.9.9' })).status, 429);
  assert.equal((await post('/api/inloggen', { naam, ww: 'paars konijn op de fiets' }, { 'X-Real-IP': '192.0.2.2' })).status, 200,
    'een ander adres volgens de rand');
  // de wachttijd staat in de database en overleeft dus een herstart
  const [rijen] = await db.pool.query("SELECT dicht_tot FROM inlog_fouten WHERE dicht_tot IS NOT NULL AND sleutel LIKE 'ni:%'");
  assert.equal(rijen.filter(r => r.dicht_tot.getTime() > Date.now()).length, 1);
  // geen wachtwoord en geen volledig adres in het log
  assert.ok(!s.uitvoer().includes('paars konijn') && !s.uitvoer().includes('192.0.2.1') && !s.uitvoer().includes('198.51.100.7'));
});
