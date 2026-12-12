'use strict';
// M5-T /lidmaatschap: de menukaart met de vergelijkingstabel (ontwerp 08 §9, advies 08-website/07, D56).
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { URL, controleer, open } = require('./_pagina');
const LID = require('../../../gedeeld/regels/lid');

test('/lidmaatschap: vaste controles (koppen zonder script, budget, 390 en 1440 px, toetsenbord, site-check)', async t => {
  await controleer(t, '/lidmaatschap');
});

test('elke rij van LID (behalve de dichte Pixelstad) staat in de vergelijkingstabel; nergens heeft VIP meer dan High roller', async () => {
  const html = await (await fetch(URL + '/lidmaatschap')).text();
  const rijen = [...html.matchAll(/<tr data-lid="([^"]+)">([\s\S]*?)<\/tr>/g)];
  const ids = new Set(rijen.flatMap(m => m[1].split(' ')));
  // de Pixelstad is dicht (besluit eigenaar 12 dec): zijn rijen staan niet als voordeel in de tabel, alleen de opendatum eronder
  const dicht = r => r.groep === 'Pixelstad' && r.id !== 'label';
  for (const r of LID.rijen.filter(r => !dicht(r))) assert.ok(ids.has(r.id), `rij ${r.id} (${r.label}) staat niet in de tabel`);
  for (const r of LID.rijen.filter(dicht)) assert.ok(!ids.has(r.id), `rij ${r.id} (Pixelstad) hoort niet in de tabel`);
  assert.match(html, /De Pixelstad opent op \d+ december\./);
  for (const [, , tr] of rijen) {
    assert.doesNotMatch(tr.match(/<td class="c--vip">([\s\S]*?)<\/td>/)[1], /<strong>/, 'VIP vet');
  }
  // de prijzen komen uit LID
  const euro = c => '€ ' + (c / 100).toFixed(2).replace('.', ',');
  assert.ok(html.includes(euro(LID.prijs.vip.maand)) && html.includes(euro(LID.prijs.hr.maand)));
});

test('kaarten: niets voorgeselecteerd behalve de weergave per maand; per jaar zonder script; tabel past op 390 px', async () => {
  const browser = await chromium.launch();
  try {
    const { context, page, fouten } = await open(browser, { javaScriptEnabled: false });
    await page.goto(URL + '/lidmaatschap');
    assert.deepEqual(await page.$$eval('input:checked', xs => xs.map(x => x.id)), ['per-maand']);
    assert.equal(await page.locator('#high-roller .kaart__prijs.kaart__prijs--maand').isVisible(), true);
    await page.locator('label[for="per-jaar"]').click();
    assert.equal(await page.locator('#high-roller .kaart__prijs.kaart__prijs--jaar').isVisible(), true);
    assert.equal(await page.locator('#high-roller .kaart__prijs.kaart__prijs--maand').isVisible(), false);
    // telefoon: van groot naar klein, High roller bovenaan
    const ys = await page.$$eval('.kaarten--lid > .kaart', ks => ks.map(k => [k.id, k.getBoundingClientRect().top]));
    assert.deepEqual(ys.sort((a, b) => a[1] - b[1]).map(x => x[0]), ['high-roller', 'vip', 'gratis']);
    const [tw, kw] = await page.evaluate(() => [document.querySelector('.tabel--lid').getBoundingClientRect().width, document.querySelector('.tabel-kader--lid').clientWidth]);
    assert.ok(tw <= kw + 0.5, `tabel ${tw} breder dan zijn kader ${kw}`);
    // computer: S, M, L van links naar rechts, de knoppen op één lijn
    await page.setViewportSize({ width: 1440, height: 900 });
    const xs = await page.$$eval('.kaarten--lid > .kaart', ks => ks.map(k => [k.id, k.getBoundingClientRect().left, k.querySelector('.kaart__knop').getBoundingClientRect().top]));
    assert.deepEqual(xs.sort((a, b) => a[1] - b[1]).map(x => x[0]), ['gratis', 'vip', 'high-roller']);
    assert.ok(Math.max(...xs.map(x => x[2])) - Math.min(...xs.map(x => x[2])) < 1, 'knoppen op één lijn');
    assert.doesNotMatch(await page.content(), /aftel|nog maar|meest gekozen|beste keuze/i);
    assert.deepEqual(fouten, []);
    await context.close();
  } finally { await browser.close(); }
});
