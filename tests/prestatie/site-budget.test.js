'use strict';
// M5-10: budgettests van de site per pagina (BOUWPLAN M5, FEITEN §11.5, ontwerp 08 §7 en "Hoe we testen" 2 tot 5).
// Op de testserver (OW_TEST_URL), elke pagina uit de routetabel plus de 404, in Chromium op 390 × 844 (DPR 3) en 1440 × 900:
//   - verzoeken tot load (start ≤ 8, de rest ≤ 10) en gewicht tot load (start ≤ 120 KB, de rest ≤ 160 KB);
//   - beelden tot load (start ≤ 40 KB, de rest ≤ 60 KB) en het grootste beeld;
//   - DOM (start ≤ 800, de rest ≤ 1.200 elementen);
//   - geen opmaakverschuiving (CLS 0, ook na scrollen tot onderaan);
//   - zonder JavaScript dezelfde h1 en h2’s, en de tekst staat er;
//   - geen zijwaarts scrollen op 390 en 1440;
//   - toetsenbord: geen positieve tabindex, elk element dat de focus krijgt is zichtbaar en heeft een zichtbare ring;
//   - contrast AA (4,5:1, grote letters 3:1) van zichtbare tekst tegen de achtergrond eronder (de donkere stijl);
//   - geen verzoek naar een andere host;
//   - alle links binnen de site werken (geen 404 of 5xx; doorsturen mag).
// Een te trage machine maakt dit niet rood: er zitten geen tijden in (FCP en LCP meet de gedrosselde run van M5-T niet hier).
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { URL } = require('../hulp/omgeving');
const SITE = require('../../server/routes/site');

const KB = 1024;
const PADEN = SITE.ALLE.map(p => p.pad).concat(['/bestaat-niet']);
const budget = pad => (pad === '/' ? { verzoeken: 8, bytes: 120 * KB, beelden: 40 * KB, dom: 800 } : { verzoeken: 10, bytes: 160 * KB, beelden: 60 * KB, dom: 1200 });

async function context(browser, opt) {
  const c = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 }, opt));
  await c.route('**/*', r => (r.request().url().startsWith(URL) ? r.continue() : r.abort()));
  return c;
}

const koppen = page => page.evaluate(() => ({
  h1: [...document.querySelectorAll('h1')].map(e => e.textContent.trim()),
  h2: [...document.querySelectorAll('main h2')].map(e => e.textContent.trim())
}));

// contrast van zichtbare tekst tegen de eerste dekkende achtergrond eronder (WCAG 2.x, AA)
const CONTRAST = () => {
  const rgb = s => { const m = s.match(/[\d.]+/g); return m ? m.map(Number) : [0, 0, 0, 0]; };
  const lum = ([r, g, b]) => [r, g, b].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; })
    .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const meng = (voor, achter) => { const a = voor[3] === undefined ? 1 : voor[3]; return [0, 1, 2].map(i => voor[i] * a + achter[i] * (1 - a)); };
  function achtergrond(el) {
    const lagen = [];
    for (let e = el; e; e = e.parentElement) {
      const c = rgb(getComputedStyle(e).backgroundColor);
      if ((c[3] === undefined ? 1 : c[3]) > 0) lagen.push(c);
      if ((c[3] === undefined ? 1 : c[3]) >= 1) break;
    }
    let kleur = rgb(getComputedStyle(document.body).backgroundColor).slice(0, 3);
    for (const l of lagen.reverse()) kleur = meng(l, kleur);
    return kleur;
  }
  const fout = [];
  const loop = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const gezien = new Set();
  for (let n = loop.nextNode(); n; n = loop.nextNode()) {
    const el = n.parentElement;
    if (!n.textContent.trim() || gezien.has(el) || el.closest('svg, [hidden], .vh, .naar-inhoud, noscript, script, style')) continue;
    gezien.add(el);
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || s.visibility === 'hidden' || +s.opacity === 0) continue;
    const kleur = meng(rgb(s.color), achtergrond(el));
    const [a, b] = [lum(kleur), lum(achtergrond(el))];
    const verhouding = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const groot = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && +s.fontWeight >= 700);
    if (verhouding < (groot ? 3 : 4.5)) fout.push(`${el.tagName.toLowerCase()}.${el.className} "${n.textContent.trim().slice(0, 30)}" ${verhouding.toFixed(2)}`);
  }
  return fout;
};

const gemeten = [];
const linksGezien = new Set();

test('budget, CLS, koppen zonder script, breedte, toetsenbord en contrast per pagina', { timeout: 900000 }, async t => {
  const browser = await chromium.launch();
  try {
    for (const pad of PADEN) {
      const b = budget(pad);
      const met = await context(browser);
      const page = await met.newPage();
      const fouten = [], verzoeken = [], klaar = [];
      page.on('pageerror', e => fouten.push(e.message));
      page.on('console', m => { if (m.type() === 'error' && !/404 \(Not Found\)/.test(m.text())) fouten.push(m.text()); });
      page.on('request', r => verzoeken.push(r.url()));
      page.on('requestfinished', r => klaar.push(r));
      await page.addInitScript(() => {
        window.__cls = 0;
        new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; })
          .observe({ type: 'layout-shift', buffered: true });
      });
      const antwoord = await page.goto(URL + pad, { waitUntil: 'load' });
      assert.equal(antwoord.status(), pad === '/bestaat-niet' ? 404 : 200, pad);
      const totLoad = verzoeken.length;
      let bytes = 0, beelden = 0, grootste = 0;
      for (const r of klaar.slice()) {
        const s = await r.sizes();
        bytes += s.responseBodySize + s.responseHeadersSize;
        if (r.resourceType() === 'image') { beelden += s.responseBodySize; grootste = Math.max(grootste, s.responseBodySize); }
      }
      const dom = await page.evaluate(() => document.getElementsByTagName('*').length);
      assert.ok(totLoad <= b.verzoeken, `${pad}: ${totLoad} verzoeken tot load (≤ ${b.verzoeken})`);
      assert.ok(bytes <= b.bytes, `${pad}: ${(bytes / KB).toFixed(1)} KB tot load (≤ ${b.bytes / KB})`);
      assert.ok(beelden <= b.beelden, `${pad}: ${(beelden / KB).toFixed(1)} KB beelden tot load (≤ ${b.beelden / KB})`);
      assert.ok(dom <= b.dom, `${pad}: DOM ${dom} (≤ ${b.dom})`);

      // contrast AA in het eerste scherm en daarna overal (de pagina is helemaal geladen)
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise(r => setTimeout(r, 30)); } });
      await page.waitForTimeout(200);
      const cls = await page.evaluate(() => window.__cls);
      assert.equal(Math.round(cls * 1000) / 1000, 0, `${pad}: CLS ${cls}`);
      assert.deepEqual(await page.evaluate(CONTRAST), [], `${pad}: contrast onder AA`);
      for (const r of verzoeken) assert.ok(r.startsWith(URL + '/') || r.startsWith('data:'), `${pad}: andere host ${r}`);

      // links binnen de site, voor de linktest hieronder
      for (const l of await page.$$eval('a[href]', as => as.map(a => a.getAttribute('href')))) {
        if (/^\/(?!\/)/.test(l)) linksGezien.add(l.split('#')[0] || '/');
      }

      // toetsenbord: geen positieve tabindex; de eerste 25 stops zijn zichtbaar en hebben een ring
      await page.evaluate(() => scrollTo(0, 0));
      assert.equal(await page.$$eval('[tabindex]', es => es.filter(e => +e.getAttribute('tabindex') > 0).length), 0, `${pad}: positieve tabindex`);
      for (let i = 0; i < 25; i++) {
        await page.keyboard.press('Tab');
        const st = await page.evaluate(() => {
          const e = document.activeElement;
          if (!e || e === document.body) return null;
          const r = e.getBoundingClientRect(), s = getComputedStyle(e);
          return { naam: e.tagName + ' ' + (e.textContent || '').trim().slice(0, 20), zichtbaar: r.width > 0 && r.height > 0 && s.visibility !== 'hidden',
            ring: s.outlineStyle !== 'none' || s.boxShadow !== 'none' };
        });
        if (!st) break;
        assert.ok(st.zichtbaar, `${pad}: focus op iets onzichtbaars (${st.naam})`);
        assert.ok(st.ring, `${pad}: geen zichtbare focus op ${st.naam}`);
      }

      // geen zijwaarts scrollen
      for (const breed of [390, 1440]) {
        await page.setViewportSize({ width: breed, height: breed === 390 ? 844 : 900 });
        await page.waitForTimeout(50);
        const [sw, w] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
        assert.ok(sw <= w, `${pad} ${breed}: scrollWidth ${sw} > ${w}`);
      }
      assert.deepEqual(fouten, [], `${pad}: consolefouten`);
      const kopMet = await koppen(page);
      await met.close();

      // zonder JavaScript: dezelfde h1 en h2’s, en de tekst staat er
      const zonder = await context(browser, { javaScriptEnabled: false });
      const p2 = await zonder.newPage();
      await p2.goto(URL + pad);
      assert.deepEqual(await koppen(p2), kopMet, `${pad}: koppen zonder script`);
      assert.ok((await p2.evaluate(() => document.querySelector('main').innerText.length)) > 100, `${pad}: tekst zonder script`);
      await zonder.close();

      gemeten.push({ pad, totLoad, kb: +(bytes / KB).toFixed(1), beeldKb: +(beelden / KB).toFixed(1), grootsteKb: +(grootste / KB).toFixed(1), dom });
    }
  } finally { await browser.close(); }
  for (const m of gemeten) t.diagnostic(`${m.pad}: ${m.totLoad} verzoeken, ${m.kb} KB, beelden ${m.beeldKb} KB (grootste ${m.grootsteKb}), DOM ${m.dom}`);
});

test('alle links binnen de site werken (geen 404 of 5xx)', async () => {
  assert.ok(linksGezien.size > 20, 'links verzameld');
  const kapot = [];
  for (const l of linksGezien) {
    const r = await fetch(URL + l, { redirect: 'manual', headers: { Accept: 'text/html' } });
    if (r.status >= 400) kapot.push(`${l} ${r.status}`);
  }
  assert.deepEqual(kapot, []);
});
