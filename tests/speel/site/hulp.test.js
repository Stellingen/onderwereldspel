'use strict';
// M5-T /hulp: het hulpcentrum met zoeken (ontwerp 08 §10, advies 08-website/04 §3.1).
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { URL, controleer, open, siteCheck } = require('./_pagina');
const H = require('../../../gedeeld/site/hulp-data');

test('/hulp: vaste controles', async t => { await controleer(t, '/hulp'); });

test('acht groepen met elk een anker, elke vraag met zijn id als anker, de tegels wijzen naar een vraag die er staat', async () => {
  const html = await (await fetch(URL + '/hulp')).text();
  for (const g of H.GROEPEN) assert.match(html, new RegExp(`<section class="groep" id="${g.id}"`), g.id);
  const vragen = [...html.matchAll(/<details class="vraag" id="([a-z0-9-]+)"/g)].map(m => m[1]);
  assert.ok(vragen.length >= 50 && vragen.length <= H.VRAGEN.length, `${vragen.length} vragen`);
  for (const m of html.matchAll(/<a class="snel" href="#([a-z0-9-]+)"/g)) assert.ok(vragen.includes(m[1]), m[1]);
});

test('zoeken zonder script: GET /hulp?z= geeft de treffers bovenaan, ook als er niets is', async () => {
  const browser = await chromium.launch();
  try {
    const { context, page, fouten } = await open(browser, { javaScriptEnabled: false });
    await page.goto(URL + '/hulp');
    await page.fill('#z', 'wachtwoord');
    await Promise.all([page.waitForURL(/\/hulp\?z=wachtwoord/), page.press('#z', 'Enter')]);
    assert.match(await page.locator('.treffers__kop').textContent(), /antwoorden voor “wachtwoord”/);
    assert.ok(await page.locator('.treffers details[open]').count() >= 1);
    assert.equal(await page.inputValue('#z'), 'wachtwoord');
    await page.goto(URL + '/hulp?z=' + encodeURIComponent('zzqqxx'));
    assert.match(await page.locator('.treffers__kop').textContent(), /Niets gevonden voor “zzqqxx”/);
    // een zoekterm met html wordt tekst
    const r = await fetch(URL + '/hulp?z=' + encodeURIComponent('<b>x</b>'));
    const t = await r.text();
    assert.equal(r.headers.get('x-robots-tag'), 'noindex, nofollow');
    assert.ok(t.includes('&lt;b&gt;x&lt;/b&gt;') && !t.includes('<b>x</b>'));
    assert.deepEqual(siteCheck('/hulp?z=wachtwoord', await (await fetch(URL + '/hulp?z=wachtwoord')).text()), []);
    assert.deepEqual(fouten, []);
    await context.close();
  } finally { await browser.close(); }
});
