'use strict';
// Gedeelde controles voor de tests van de sitepagina’s (M5-T en M5-08). Geen test zelf (geen .test.js).
// Per pagina, op de testserver: 200 met één h1; site-check 0 fouten en 0 waarschuwingen; zonder JavaScript dezelfde h1
// en h2’s; geen zijwaarts schuiven op 390 en 1440 px; het toetsenbord bereikt de inhoud met zichtbare focus; binnen het
// budget (FEITEN §11.5: tab ≤ 10 verzoeken en ≤ 160 KB tot load, start ≤ 8 en ≤ 120 KB); geen verzoek naar een andere host
// of naar /js/ en /css/ van het verhaal; geen consolefout of CSP-melding.

const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { URL } = require('../../hulp/omgeving');
const C = require('../../../scripts/site-check');

const JURIDISCH = /^\/(spelregels|privacy|voorwaarden|cookies)/;

async function haal(pad) {
  const r = await fetch(URL + pad, { redirect: 'manual' });
  return { status: r.status, html: await r.text(), r };
}

// Vondsten in tekst die niet van deze pakketten is en die we niet mogen herschrijven. Ze staan hier met hun eigenaar, zodat
// de test rood wordt op alles wat nieuw is; de eigenaar lost ze op (uitzondering in gedeeld/teksten/regels.js of de naam).
const ANDER = [
  // 08-teksten/08 (M5-01): ingevuld een drieslag; in de bron met plaatshouders niet. Uitzondering nodig in regels.js.
  '[let op drieslag] Alle {aantal_klussen} klussen, {aantal_rangen} rangen en {aantal_families} families',
  // hulp-data.js (M5-01): naam van een groep
  '[let op drieslag] Regels, melden en bans',
  // gedeeld/regels/misdaden.js (klusnaam): "cash" staat op de verboden lijst (FEITEN §10: contant)
  '[fout woord] cash'
];
function siteCheck(pad, html) {
  const j = JURIDISCH.test(pad);
  const F = require('../../../gedeeld/site/feiten').feiten();
  const ander = new Set(ANDER.map(a => a.replace(/\{([a-z_]+)\}/g, (m, k) => F[k])));
  const uit = C.controleerHtml(html, pad, { juridisch: j, kortMag: j || /^\/toegankelijkheid/.test(pad) });
  return uit.vondsten.map(v => `[${v.soort} ${v.regel}] ${v.stuk}`).filter(v => !ander.has(v));
}

async function open(browser, opt = {}) {
  const context = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 } }, opt));
  const page = await context.newPage();
  const fouten = [], verzoeken = [];
  page.on('console', m => { if (m.type() === 'error' || /Content Security Policy/i.test(m.text())) fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  page.on('request', r => verzoeken.push(r));
  await page.route('**/*', route => (route.request().url().startsWith(URL) ? route.continue() : route.abort()));
  return { context, page, fouten, verzoeken };
}

const koppen = page => page.evaluate(() => ({
  h1: document.querySelector('h1').textContent.trim(),
  h2: [...document.querySelectorAll('main h2')].filter(e => e.offsetParent !== null || e.closest('details')).map(e => e.textContent.trim())
}));

// De vaste controles voor één pagina. Geeft de metingen terug voor de diagnose: verzoeken en KB tot load.
async function controleer(t, pad, opt = {}) {
  const { status, html } = await haal(pad);
  assert.equal(status, 200, pad);
  assert.equal((html.match(/<h1[ >]/g) || []).length, 1, `${pad}: één h1`);
  assert.deepEqual(siteCheck(pad, html), [], `${pad}: site-check`);
  assert.doesNotMatch(html.replace(/<style>[\s\S]*?<\/style>/, ''), /\{[a-z_]+\}|\[\[|undefined|NaN/, `${pad}: plaatshouder`);

  const browser = await chromium.launch();
  try {
    // met en zonder JavaScript dezelfde koppen
    const met = await open(browser);
    const zonder = await open(browser, { javaScriptEnabled: false });
    const klaar = [];
    met.page.on('requestfinished', r => klaar.push(r));
    await met.page.goto(URL + pad, { waitUntil: 'load' });
    const totLoad = met.verzoeken.length;
    let bytes = 0;
    for (const r of klaar.slice()) { const s = await r.sizes(); bytes += s.responseBodySize + s.responseHeadersSize; }
    await zonder.page.goto(URL + pad);
    assert.deepEqual(await koppen(zonder.page), await koppen(met.page), `${pad}: koppen zonder script`);

    // budget en hosts
    const start = pad === '/';
    assert.ok(totLoad <= (start ? 8 : 10), `${pad}: ${totLoad} verzoeken tot load`);
    assert.ok(bytes <= (start ? 120 : 160) * 1024, `${pad}: ${bytes} bytes tot load`);
    await met.page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await met.page.waitForTimeout(150);
    for (const r of met.verzoeken) {
      assert.ok(r.url().startsWith(URL + '/'), `andere host: ${r.url()}`);
      assert.doesNotMatch(new globalThis.URL(r.url()).pathname, /^\/(js|css|stad)\//, `verhaalbestand: ${r.url()}`);
    }
    const dom = await met.page.evaluate(() => document.getElementsByTagName('*').length);
    assert.ok(dom <= (start ? 800 : 1200), `${pad}: DOM ${dom}`);

    // geen zijwaarts schuiven op 390 en 1440 px
    for (const breed of [390, 1440]) {
      await met.page.setViewportSize({ width: breed, height: breed === 390 ? 844 : 900 });
      await met.page.goto(URL + pad);
      const [sw, w] = await met.page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
      assert.ok(sw <= w, `${pad} ${breed}: scrollWidth ${sw} > ${w}`);
    }

    // toetsenbord: "Naar de inhoud", dan Tab tot binnen main; de focus is zichtbaar
    await met.page.setViewportSize({ width: 390, height: 844 });
    await met.page.goto(URL + pad);
    await met.page.keyboard.press('Tab');
    await met.page.keyboard.press('Enter');
    let inMain = false;
    for (let i = 0; i < 6 && !inMain; i++) {
      await met.page.keyboard.press('Tab');
      inMain = await met.page.evaluate(() => !!document.activeElement.closest('main') && document.activeElement.id !== 'inhoud');
    }
    assert.ok(inMain, `${pad}: met Tab niet in de inhoud`);
    const ring = await met.page.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle !== 'none' || s.boxShadow !== 'none'; });
    assert.ok(ring, `${pad}: focus niet zichtbaar`);

    assert.deepEqual(met.fouten.concat(zonder.fouten), [], `${pad}: consolefouten`);
    t.diagnostic(`${pad}: ${totLoad} verzoeken, ${(bytes / 1024).toFixed(1)} KB tot load, DOM ${dom}`);
    await met.context.close(); await zonder.context.close();
    if (opt.extra) await opt.extra(browser, html);
  } finally { await browser.close(); }
  return html;
}

module.exports = { URL, haal, siteCheck, open, controleer };
