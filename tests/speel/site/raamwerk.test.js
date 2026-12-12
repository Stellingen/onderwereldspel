'use strict';
// M5-02 in de browser (testserver 3199): het raamwerk van de site op 390 en 1440 px.
// - geen zijwaarts schuiven; op 390 px staan alle zeven tabs in beeld;
// - de tabbalk werkt met het toetsenbord (eerste tabstop "Naar de inhoud", dan het woordmerk, dan de tabs; Enter opent);
// - zonder JavaScript dezelfde h1 en tabs, en site.css komt via <noscript>;
// - startpagina binnen het budget (FEITEN §11.5: ≤ 8 verzoeken en ≤ 120 KB tot load), geen verzoek naar een andere host
//   of naar /js/ en /css/, geen consolefout of CSP-melding;
// - ingelogd (cookie ow_in=1): "Verder spelen" en de naam in de kop.

const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { URL } = require('../../hulp/omgeving');
const SITE = require('../../../server/routes/site');

let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); });

async function open(opt = {}) {
  const context = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 } }, opt));
  const page = await context.newPage();
  const fouten = [], verzoeken = [];
  page.on('console', m => { if (m.type() === 'error' || /Content Security Policy/i.test(m.text())) fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  page.on('request', r => verzoeken.push(r));
  await page.route('**/*', route => (route.request().url().startsWith(URL) ? route.continue() : route.abort()));
  return { context, page, fouten, verzoeken };
}

test('390 en 1440 px: geen zijwaarts schuiven; op 390 px alle zeven tabs in beeld', async () => {
  for (const breed of [390, 1440]) {
    const { context, page, fouten } = await open({ viewport: { width: breed, height: breed === 390 ? 844 : 900 } });
    try {
      for (const p of SITE.PAGINAS) {
        await page.goto(URL + p.pad);
        const [sw, w] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
        assert.ok(sw <= w, `${breed} ${p.pad}: scrollWidth ${sw} > ${w}`);
        const vakken = await page.locator('.tab').evaluateAll(as => as.map(a => { const r = a.getBoundingClientRect(); return [r.left, r.right, r.top, r.bottom, r.width]; }));
        assert.equal(vakken.length, 7);
        for (const [l, r, t, b, wd] of vakken) {
          assert.ok(l >= 0 && r <= breed + 0.5 && t >= 0 && b <= 300 && wd >= 44, `${breed} ${p.pad}: tab buiten beeld of te smal`);
          assert.ok(b - t >= 44, 'raakvlak minstens 44 px hoog');
        }
        if (p.tab) assert.equal(await page.locator('.tab[aria-current="page"]').getAttribute('href'), p.pad);
        // de knop in de banner staat in het eerste scherm (ontwerp 08 §2.4: binnen 620 px)
        const knop = await page.locator('.banner .knop').first();
        if (await knop.count()) assert.ok((await knop.boundingBox()).y + (await knop.boundingBox()).height <= 620, `${breed} ${p.pad}: knop in de banner te laag`);
      }
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});

test('de tabbalk werkt met het toetsenbord', async () => {
  for (const breed of [390, 1440]) {
    const { context, page, fouten } = await open({ viewport: { width: breed, height: 900 } });
    try {
      await page.goto(URL + '/');
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Naar de inhoud');
      assert.notEqual(await page.evaluate(() => getComputedStyle(document.activeElement).transform), 'matrix(1, 0, 0, 1, 0, -200)');
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Onderwereld, naar de startpagina');
      const namen = [];
      for (let i = 0; i < 7; i++) {
        await page.keyboard.press('Tab');
        namen.push(await page.evaluate(() => document.activeElement.textContent));
        // zichtbare focus: een ring (box-shadow) op de tab
        assert.notEqual(await page.evaluate(() => getComputedStyle(document.activeElement).boxShadow), 'none');
      }
      assert.deepEqual(namen, ['Spel', 'Klussen', 'Verhaal', 'Casino', 'Families', 'Lidmaatschap', 'Hulp']);
      // terug naar Klussen en openen met Enter
      for (let i = 0; i < 5; i++) await page.keyboard.press('Shift+Tab');
      assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Klussen');
      await Promise.all([page.waitForURL(URL + '/klussen'), page.keyboard.press('Enter')]);
      assert.equal(await page.locator('.tab[aria-current="page"]').textContent(), 'Klussen');
      // "Naar de inhoud" zet de focus op main
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'inhoud');
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});

test('zonder JavaScript: dezelfde h1, tabs en voet, en site.css via noscript', async () => {
  const met = await open();
  const zonder = await open({ javaScriptEnabled: false });
  try {
    for (const p of SITE.PAGINAS) {
      await met.page.goto(URL + p.pad);
      await zonder.page.goto(URL + p.pad);
      assert.equal(await zonder.page.locator('h1').textContent(), await met.page.locator('h1').textContent(), p.pad);
      assert.equal(await zonder.page.locator('.tab').count(), 7);
      assert.ok(await zonder.page.locator('.voet h2').count() >= 4);
      const geladen = await zonder.page.evaluate(() => [...document.styleSheets].some(s => s.href && /\/site\/site\.[0-9a-f]{10}\.css$/.test(s.href) && s.media.mediaText !== 'print'));
      assert.ok(geladen, `${p.pad}: site.css zonder script`);
      // zonder script blijft de uitgelogde kop staan
      assert.equal(await zonder.page.locator('.kop__acties a:visible').count(), 2);
    }
    assert.deepEqual(met.fouten.concat(zonder.fouten), []);
  } finally { await met.context.close(); await zonder.context.close(); }
});

test('startpagina: ≤ 8 verzoeken en ≤ 120 KB tot load, alleen de eigen server, niets uit /js/ of /css/', async t => {
  const { context, page, fouten, verzoeken } = await open();
  try {
    const klaar = [];
    page.on('requestfinished', r => klaar.push(r));
    await page.goto(URL + '/', { waitUntil: 'load' });
    const totLoad = verzoeken.length;
    let bytes = 0;
    for (const r of klaar.slice()) { const s = await r.sizes(); bytes += s.responseBodySize + s.responseHeadersSize; }
    assert.ok(totLoad <= 8, `${totLoad} verzoeken tot load`);
    assert.ok(bytes <= 120 * 1024, `${bytes} bytes tot load`);
    // daarna scrollen: nog steeds alleen de eigen server
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(200);
    for (const r of verzoeken) {
      assert.ok(r.url().startsWith(URL + '/'), `andere host: ${r.url()}`);
      assert.doesNotMatch(new globalThis.URL(r.url()).pathname, /^\/(js|css)\//, `verhaalbestand: ${r.url()}`);
    }
    assert.deepEqual(fouten, []);
    t.diagnostic(`/ : ${totLoad} verzoeken, ${(bytes / 1024).toFixed(1)} KB tot load`);
  } finally { await context.close(); }
});

test('ingelogd (cookie ow_in=1): Verder spelen en de naam in de kop', async () => {
  const { context, page, fouten } = await open();
  try {
    await context.addCookies([{ name: 'ow_in', value: '1', url: URL }]);
    await page.route(URL + '/api/ik', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ naam: 'Sjaak_de_Vos' }) }));
    await page.goto(URL + '/spel');
    await page.locator('.kop__acties a[href="/game"]').waitFor({ state: 'visible' });
    assert.equal(await page.locator('.kop__acties a[href="/account"]').textContent(), 'Sjaak_de_Vos');
    assert.equal(await page.locator('.kop__acties a[href="/registreren"]').isVisible(), false);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

// A2-8: de kop toont je straatnaam (niet de gebruikersnaam, D105); een lange naam krijgt een beletselteken en duwt de knop
// Verder spelen niet uit beeld op 390 px
test('ingelogd: straatnaam in de kop, lang afgekapt met …, Verder spelen helemaal in beeld', async () => {
  const { context, page, fouten } = await open();
  try {
    await context.addCookies([{ name: 'ow_in', value: '1', url: URL }]);
    await page.route(URL + '/api/ik', route => route.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ naam: 'gebruiker_123', straatnaam: 'Ricardo de Haan' }) }));
    await page.goto(URL + '/spel');
    const naam = page.locator('.kop__acties a[href="/account"]');
    await page.locator('.kop__acties a[href="/game"]').waitFor({ state: 'visible' });
    assert.equal(await naam.textContent(), 'Ricardo de Haan');
    const m = await page.evaluate(() => {
      const a = document.querySelector('.kop__acties a[href="/account"]'), k = document.querySelector('.kop__acties a[href="/game"]');
      const s = getComputedStyle(a);
      return { ellips: s.textOverflow, afgekapt: a.scrollWidth > a.clientWidth, knopRechts: k.getBoundingClientRect().right, breed: innerWidth,
        hoog: a.getBoundingClientRect().height };
    });
    assert.equal(m.ellips, 'ellipsis');
    assert.ok(m.knopRechts <= m.breed, `Verder spelen valt buiten beeld: ${m.knopRechts}`);
    assert.ok(m.hoog >= 44, `raakvlak ${m.hoog}`);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
