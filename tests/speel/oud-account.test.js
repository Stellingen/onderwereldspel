'use strict';
// Een account uit de live versie (catalogus van 183 stukken, oud personage) in de browser na de uitrol, op de gedeelde
// testserver. De oude gegevens staan rechtstreeks in de database (tests/hulp/oud-account.js) en de kast van een live
// apparaat in localStorage. Dan als speler: Start, Jij, Uitrusting (iets aantrekken) en een klus met minigame.
// Nergens een consolefout, een paginafout of een mislukt verzoek; de man draagt wat nog bestaat en anders de startkleren.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mysql = require('mysql2/promise');
const { chromium } = require('playwright');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');
const { geefPersoon } = require('../hulp/persoon');
const { OUD_CHAR, OUD_KAST_LOKAAL, maakOud } = require('../hulp/oud-account');

let browser, db, staat, straatnaam;

test.before(async () => {
  browser = await chromium.launch();
  db = await mysql.createConnection({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, timezone: 'Z' });
  const ctx = await browser.newContext();
  const naam = `Oudb_${crypto.randomBytes(4).toString('hex')}`;
  const r = await ctx.request.post(URL + '/api/registreer', { headers: { Origin: URL, 'X-OW': '1' }, data: { naam, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 } });
  assert.equal(r.status(), 201, 'registreren');
  const p = await geefPersoon(ctx.request, URL, { persoon: OUD_CHAR });
  straatnaam = p.straatnaam;
  staat = await ctx.storageState();
  await ctx.close();
  const [[a]] = await db.query('SELECT id FROM accounts WHERE naam = ?', [naam]);
  await maakOud(db, Number(a.id));
});
test.after(async () => {
  if (browser) await browser.close();
  if (db) await db.end();
});

test('Start, Jij, Uitrusting en een klus met minigame: geen fout, vervallen kleding stil weg', async () => {
  const context = await browser.newContext({ storageState: staat, viewport: { width: 390, height: 844 }, hasTouch: true });
  // de kast zoals een live apparaat hem in localStorage heeft (ui/kleding.js leest hem vóór de server antwoordt)
  await context.addInitScript(([wie, kast]) => {
    try { localStorage.setItem('ow_kast', JSON.stringify({ wie, kast })); } catch (e) { /* geen opslag */ }
  }, [straatnaam, OUD_KAST_LOKAAL]);
  const page = await context.newPage();
  const fouten = [], mislukt = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push('paginafout: ' + e.message));
  page.on('requestfailed', q => { if (q.url().startsWith(URL)) mislukt.push(q.method() + ' ' + q.url() + ' ' + (q.failure() || {}).errorText); });
  page.on('response', x => { if (x.url().startsWith(URL) && x.status() >= 400) mislukt.push(x.status() + ' ' + x.request().method() + ' ' + x.url()); });
  try {
    // Start
    await page.goto(URL + '/game', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.OW && OW.gestart === true && OW.kleding && OW.kleding.stand());
    await page.waitForFunction(() => !!(OW.Catalogus && OW.Persoon), null, { timeout: 30000 });
    const kast = await page.evaluate(() => OW.kleding.stand());
    assert.deepEqual(Object.values(kast.aan).map(w => w.id), ['hoodie'], 'de kast van de server, zonder vervallen stukken');
    const tekenaar = await page.evaluate(() => OW.schil.kleding());
    assert.equal(tekenaar.bovenlijf.id, 'hoodie');
    assert.ok(tekenaar.broek && tekenaar.schoenen, 'een lege plek krijgt de startkleren');
    assert.ok(!/werkjas|tacvest|zwaluwband/.test(JSON.stringify(tekenaar)));

    // Jij
    await page.goto(URL + '/game/jij', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => document.querySelector('#pagina h1'));

    // Uitrusting: iets aantrekken (de pet die je nog hebt)
    await page.goto(URL + '/game/jij/uitrusting', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => OW.uitrusting && OW.uitrusting.st && OW.uitrusting.st.d, null, { timeout: 30000 });
    const d = await page.evaluate(() => OW.uitrusting.st.d);
    assert.deepEqual(d.bezit.map(b => b.stuk).sort(), ['grill', 'hoodie', 'pet', 'trench']);
    const aan = await page.evaluate(async () => {
      const r = await OW.api.post('/api/uitrusting/aan', { aan: { bovenlijf: { id: 'hoodie', variant: 'zwart' }, hoofd: { id: 'pet', variant: 'zwart' } } });
      if (r && r.kast) OW.kleding.zet(r.kast);
      return r && r.kast ? Object.values(r.kast.aan).map(w => w.id).sort() : r;
    });
    assert.deepEqual(aan, ['hoodie', 'pet']);

    // een klus met minigame (bedelen: talk), via het klusblad
    await page.goto(URL + '/game/straat/klussen', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => document.querySelector('.klus-lijst [data-k="bedelen"]'), null, { timeout: 20000 });
    await page.click('.klus-lijst [data-k="bedelen"]');
    await page.waitForSelector('[data-actie="klus-doe"][data-arg="bedelen"]');
    await page.click('[data-actie="klus-doe"][data-arg="bedelen"]');
    await page.waitForFunction(() => window.MG && MG.huidig && MG.huidig.klaar && MG.huidig.fase === 'uitleg', null, { timeout: 30000 });
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => MG.huidig && MG.huidig.fase === 'spelen', null, { timeout: 10000 });
    await page.waitForTimeout(1500);
    const mg = await page.evaluate(() => ({ jij: MG.stats.persoon.jij && MG.stats.persoon.jij.sleutel, mist: MG.stats.persoon.mist }));
    assert.ok(mg.jij, 'de speler staat in de minigame');
    assert.equal(mg.mist, 0, 'geen ontbrekend beeld');
    assert.deepEqual(fouten, []);
    assert.deepEqual(mislukt, []);
  } finally { await context.close(); }
});
