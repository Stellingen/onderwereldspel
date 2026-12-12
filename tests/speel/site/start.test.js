'use strict';
// M5-T / (08-teksten/01, STIJL §2): het openingsbeeld over de volle breedte en echte schermen in telefoonkaders.
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { URL, controleer, open } = require('./_pagina');

test('/: vaste controles (≤ 8 verzoeken en ≤ 120 KB tot load)', async t => { await controleer(t, '/'); });

test('openingsbeeld met cijfers, vijf banden, drie echte schermen, site alleen donker', async () => {
  const html = await (await fetch(URL + '/')).text();
  // de vijf lagen van M5-04 uit één bestand (start-lagen.svg#lucht … #regen)
  const lagen = [...html.matchAll(/<img class="laag laag--(\d)" src="(\/site\/beeld\/start-lagen\.svg\?v=[0-9a-f]{10})#([a-z]+)"/g)];
  assert.deepEqual(lagen.map(m => m[3]), ['lucht', 'verte', 'grachten', 'brug', 'regen']);
  assert.equal((await fetch(URL + lagen[0][2])).status, 200);
  // zes brede banden in plaats van tegels, elk met het sfeerbeeld van zijn tab; drie scherpe schermen bij "Zo ziet het eruit"
  assert.equal((html.match(/<section class="band /g) || []).length, 5, 'vijf banden: de Pixelstad staat niet meer op de site');
  assert.doesNotMatch(html, /\/pixelstad|stad-(boven|achter|ogen)\.webp|tab-pixelstad/);
  assert.doesNotMatch(html, /<ul class="tegels">/);
  const bandBeelden = [...html.matchAll(/<img data-src="([^"]+)" class="band__beeld"/g)];
  assert.equal(bandBeelden.length, 5, 'elke band zijn sfeerbeeld');
  for (const m of bandBeelden) assert.equal((await fetch(URL + m[1])).status, 200, m[1]);
  const zo = html.slice(html.indexOf('id="zo-ziet-het-eruit"'), html.indexOf('id="beginnen"'));
  assert.equal((zo.match(/<figure class="telefoon/g) || []).length, 3);
  assert.equal((zo.match(/<figcaption>/g) || []).length, 3);
  // de cijfers staan in het openingsbeeld
  assert.match(html.slice(0, html.indexOf('</section>')), /<ul class="feiten feiten--banner">/);
  assert.match(html, /<meta name="color-scheme" content="dark">/);
  assert.doesNotMatch(html.match(/<style>([\s\S]*?)<\/style>/)[1], /prefers-color-scheme:light/);
});

// A2-8: de beelden onder de vouw tellen niet mee tot load (dat wisselde: 6 tot 17 verzoeken), zijn scherp op elk scherm en
// hebben een alt waar geen onderschrift staat; zonder script staan ze er via <noscript>.
test('schermen en bandbeelden: pas na load, srcset 1x en 2x, alt of onderschrift, en zonder script via noscript', async () => {
  const html = await (await fetch(URL + '/')).text();
  const telefoons = [...html.matchAll(/<figure class="telefoon[^"]*"><div class="telefoon__kader">([\s\S]*?)<\/figure>/g)].map(m => m[0]);
  assert.equal(telefoons.length, 6, 'drie in de banden en drie bij Zo ziet het eruit');
  for (const f of telefoons) {
    const img = f.match(/<img data-src="([^"]+)" data-srcset="([^"]+)" sizes="[^"]+" width="360" height="779" alt="([^"]*)"/);
    assert.ok(img, f.slice(0, 200));
    assert.match(img[2], /\.webp\?v=[0-9a-f]{10} 360w, \/site\/beeld\/[a-z-]+-2x\.webp\?v=[0-9a-f]{10} 720w$/);
    assert.ok(img[3] || /<figcaption>/.test(f), `alt of onderschrift: ${img[1]}`);
    assert.match(f, /<noscript><img class="lui-nojs" src="/);
    for (const u of [img[1], img[2].split(', ')[1].split(' ')[0]]) {
      const r = await fetch(URL + u);
      assert.equal(r.status, 200, u);
      assert.equal(r.headers.get('content-type'), 'image/webp');
    }
  }
  const browser = await chromium.launch();
  try {
    const { context, page, verzoeken } = await open(browser, { viewport: { width: 390, height: 844 } });
    await page.goto(URL + '/', { waitUntil: 'load' });
    const totLoad = verzoeken.filter(r => /\/site\/beeld\/(spel|mg|casino|tab)-/.test(r.url())).length;
    assert.equal(totLoad, 0, 'geen scherm of bandbeeld vóór load');
    for (let y = 0; y < 7000; y += 500) { await page.evaluate(y => scrollTo(0, y), y); await page.waitForTimeout(60); }
    await page.waitForFunction(() => [...document.querySelectorAll('.telefoon img, .band__beeld')].every(i => !i.hasAttribute('data-src') && i.complete && i.naturalWidth > 0));
    await context.close();
    const zonder = await open(browser, { javaScriptEnabled: false });
    await zonder.page.goto(URL + '/');
    assert.equal(await zonder.page.evaluate(() => document.querySelectorAll('img.lui-nojs').length), 11);
    await zonder.context.close();
  } finally { await browser.close(); }
});
