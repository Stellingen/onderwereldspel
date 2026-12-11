'use strict';
// Videopoker in de browser (M4-S, ontwerp 07 v2 §2.9 en "Hoe we testen" 5 tot 7 en 12).
//  1. geen geheim (de vervangers) in enig antwoord, zelfde ronde_id drie keer is één afschrijving, verversen houdt de
//     hand, dubbel tikken op Ruilen is één actie, de vaste kaarten blijven liggen
//  2. toetsenbord (1 tot 5, spatie); Spiekbriefje gelijk aan motor.besteVast; nooit feest bij uitbetaling ≤ inzet
//  3. raakvlakken ≥ 44 px, breedte 390 en 1440, DOM ≤ 150, stille kast
//  4. eindbeelden casino-videopoker-{390,1440}-nacht.png (delen, keuze, uitslag)
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const H = require('./casino-hulp');
const K = require('./kaarten-hulp');
const M = require('../../../gedeeld/casino/videopoker/v1.js');
const D = require('../../../gedeeld/casino/casino-data.js');

const BEELD = path.join(__dirname, '..', '..', '..', 'docs', 'revamp', 'bouw', 'beeld');
let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); await H.sluit(); });
const PAD = '/game/casino/videopoker';
const KLAAR = '[data-vp="hoofd"]';

test('geen geheim, drie keer één afschrijving, verversen houdt de hand, dubbel tikken één ruil', async () => {
  const { id, staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: PAD });
  const antw = K.luister(page);
  try {
    await K.wachtSpel(page, KLAAR);
    await page.tap(KLAAR);
    await K.wachtFase(page, ['keuze']);
    const hand = (await K.spel(page)).ronde.zicht.hand;
    await page.tap('[data-i="0"]'); await page.tap('[data-i="2"]');
    assert.equal(await page.evaluate(() => OW.casino.schil.huidig().spel._.vast()), 5);
    const acties = [];
    page.on('request', r => { if (r.url().endsWith('/api/casino/actie')) acties.push(JSON.parse(r.postData())); });
    await K.drukbeeld(page, KLAAR, 2);
    await K.wachtFase(page, ['uitslag']);
    assert.equal(acties.length, 1, 'één verzoek');
    assert.equal(acties[0].arg, 5);
    const z = (await K.spel(page)).ronde.zicht;
    assert.equal(z.hand[0], hand[0]); assert.equal(z.hand[2], hand[2]);
    assert.deepEqual(await page.$$eval('.vp__plek .kt', l => l.map(x => +x.getAttribute('data-id'))), z.hand);
    await page.waitForTimeout(1100);
    const r = await K.drieKeer(page, id, { spel: 'videopoker', motor: 'videopoker@1', inzet: 500, keuze: {}, betaal: 'auto', gezien: [] });
    assert.equal(r.status, 'open');
    await page.reload({ waitUntil: 'load' });
    await K.wachtSpel(page, KLAAR);
    await K.wachtFase(page, ['keuze']);
    assert.equal((await K.spel(page)).ronde.ronde_id, r.ronde_id);
    assert.deepEqual(await page.$$eval('.vp__plek .kt', l => l.map(x => +x.getAttribute('data-id'))), r.zicht.hand);
    await page.tap(KLAAR);
    await K.wachtFase(page, ['uitslag']);
    assert.ok(K.geenGeheim(antw, 'videopoker') >= 2);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('toetsenbord, Spiekbriefje exact en nooit feest bij uitbetaling ≤ inzet', async () => {
  const { staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 1440, pad: PAD });
  try {
    await K.wachtSpel(page, KLAAR);
    await page.click('[data-vp="tip"]');
    await page.evaluate(() => document.activeElement.blur());
    for (let n = 0; n < 4; n++) {
      await page.keyboard.press('Space');
      await K.wachtFase(page, ['keuze']);
      await page.waitForFunction(() => OW.casino.schil.huidig().spel._.tip() != null, null, { timeout: 20000 });
      const hand = (await K.spel(page)).ronde.zicht.hand;
      const tip = await page.evaluate(() => OW.casino.schil.huidig().spel._.tip());
      assert.equal(tip, M.besteVast(hand, D.v1.videopoker), 'Spiekbriefje gelijk aan de motor');
      for (let i = 0; i < 5; i++) if ((tip >> i) & 1) await page.keyboard.press('Digit' + (i + 1));
      assert.equal(await page.evaluate(() => OW.casino.schil.huidig().spel._.vast()), tip);
      await page.keyboard.press('Space');
      await K.wachtFase(page, ['uitslag']);
      await page.waitForTimeout(1050);
    }
    const log = await page.evaluate(() => OW.casino.schil.feestLog);
    assert.ok(log.length >= 4);
    for (const f of log) if (f.uit <= f.inzet) assert.equal(f.feest, false, `feest bij ${f.uit} op ${f.inzet}`);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('raakvlakken, breedte, DOM en een stille kast (390 en 1440)', async () => {
  for (const breed of [390, 1440]) {
    const { staat } = await H.speler(browser);
    const { page, context } = await H.open(browser, staat, { breed, pad: PAD });
    try {
      await K.wachtSpel(page, KLAAR);
      await page.click(KLAAR);
      await K.wachtFase(page, ['keuze']);
      for (const v of await K.raakvlakken(page)) assert.ok(v.b >= 44 && v.h >= 44, `${breed}: ${v.naam} ${Math.round(v.b)} × ${Math.round(v.h)}`);
      const st = await K.stil(page, 1500);
      assert.equal(st.raf, 0, 'geen rAF: ' + st.waar.join(' / ')); assert.equal(st.anim, '', 'geen lopende animatie');
      assert.ok(st.dom <= 150, `DOM ${st.dom}`);
      assert.equal(st.breed[0], st.breed[1], 'geen zijwaarts scrollen');
    } finally { await context.close(); }
  }
});

test('eindbeelden: delen, keuze en uitslag op telefoon en computer', async () => {
  for (const breed of [390, 1440]) {
    const { staat } = await H.speler(browser);
    const { page, context } = await H.open(browser, staat, { breed, pad: PAD });
    const tmp = n => path.join(BEELD, `_vp-${breed}-${n}.png`);
    try {
      await K.wachtSpel(page, KLAAR);
      await page.evaluate(() => { const e = document.getElementById('opstartfout'); if (e) e.remove(); });
      await page.waitForTimeout(600);
      await page.click('[data-vp="plus"]'); await page.click('[data-vp="plus"]');
      await page.click(KLAAR);
      await page.waitForTimeout(300);
      await page.screenshot({ path: tmp(1) });
      await K.wachtFase(page, ['keuze']);
      await page.click('[data-vp="tip"]');
      await page.waitForFunction(() => OW.casino.schil.huidig().spel._.tip() != null, null, { timeout: 20000 });
      const tip = await page.evaluate(() => OW.casino.schil.huidig().spel._.tip());
      for (let i = 0; i < 5; i++) if ((tip >> i) & 1) await page.click(`[data-i="${i}"]`);
      await page.waitForTimeout(300);
      await page.screenshot({ path: tmp(2) });
      await page.click(KLAAR);
      await K.wachtFase(page, ['uitslag']);
      await page.waitForTimeout(500);
      await page.screenshot({ path: tmp(3) });
    } finally { await context.close(); }
    await K.drieluik(browser, [tmp(1), tmp(2), tmp(3)], path.join(BEELD, `casino-videopoker-${breed}-nacht.png`), breed > 1000 ? 0.5 : 1);
  }
});
