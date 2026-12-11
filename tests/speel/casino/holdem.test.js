'use strict';
// Hold'em in de browser (M4-S, ontwerp 07 v2 §2.10 en "Hoe we testen" 5 tot 7 en 12).
//  1. geen geheim (kaarten van de bank, turn en river) in enig antwoord, zelfde ronde_id drie keer is één afschrijving,
//     verversen midden in een hand houdt de hand, dubbel tikken op Meespelen is één actie
//  2. toetsenbord (spatie, M, P); nooit feest bij uitbetaling ≤ inzet; de hand heet zoals de waardering zegt
//  3. raakvlakken ≥ 44 px, breedte 390 en 1440, DOM ≤ 150, stille tafel
//  4. eindbeelden casino-holdem-{390,1440}-nacht.png (delen, keuze, uitslag)
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const H = require('./casino-hulp');
const K = require('./kaarten-hulp');
const poker = require('../../../gedeeld/casino/poker.js');

const BEELD = path.join(__dirname, '..', '..', '..', 'docs', 'revamp', 'bouw', 'beeld');
let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); await H.sluit(); });
const PAD = '/game/casino/holdem';
const KLAAR = '[data-he="delen"]';

test('geen geheim, drie keer één afschrijving, verversen houdt de hand, dubbel tikken één actie', async () => {
  const { id, staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: PAD });
  const antw = K.luister(page);
  try {
    await K.wachtSpel(page, KLAAR);
    await page.tap(KLAAR);
    await K.wachtFase(page, ['keuze']);
    // dichte kaarten liggen als rug op tafel, zonder id
    assert.equal(await page.$$eval('[data-bank] .kt.is-dicht', l => l.length), 2);
    assert.equal(await page.$$eval('[data-bord] .kt.is-dicht', l => l.length), 2);
    assert.equal(await page.$$eval('.kt.is-dicht[data-id]', l => l.length), 0);
    const acties = [];
    page.on('request', r => { if (r.url().endsWith('/api/casino/actie')) acties.push(r.postData()); });
    await K.drukbeeld(page, '[data-he="mee"]', 2);
    await K.wachtFase(page, ['uitslag']);
    assert.equal(acties.length, 1, 'één verzoek');
    const s = await K.spel(page);
    assert.equal(s.ronde.inzet, 3 * s.ronde.zicht.ante, 'ante en meespelen');
    await page.waitForTimeout(1100);
    const r = await K.drieKeer(page, id, { spel: 'holdem', motor: 'holdem@1', inzet: 500, keuze: {}, betaal: 'auto', gezien: [] });
    assert.equal(r.status, 'open');
    await page.reload({ waitUntil: 'load' });
    await K.wachtSpel(page, KLAAR);
    await K.wachtFase(page, ['keuze']);
    const na = await K.spel(page);
    assert.equal(na.ronde.ronde_id, r.ronde_id, 'dezelfde hand');
    assert.deepEqual(await page.$$eval('[data-jij] .kt', l => l.map(x => +x.getAttribute('data-id'))), r.zicht.speler);
    assert.deepEqual(await page.$$eval('[data-bord] .kt[data-id]', l => l.map(x => +x.getAttribute('data-id'))), r.zicht.flop);
    await page.tap('[data-he="pas"]');
    await K.wachtFase(page, ['uitslag']);
    assert.ok(K.geenGeheim(antw, 'holdem') >= 2);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('toetsenbord, handnamen en nooit feest bij uitbetaling ≤ inzet', async () => {
  const { staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 1440, pad: PAD });
  try {
    await K.wachtSpel(page, KLAAR);
    for (let n = 0; n < 6; n++) {
      await page.keyboard.press('Space');
      await K.wachtFase(page, ['keuze']);
      await page.keyboard.press(n % 3 === 2 ? 'KeyP' : 'KeyM');
      await K.wachtFase(page, ['uitslag']);
      const s = await K.spel(page);
      const z = s.ronde.zicht;
      const naam = await page.evaluate(sc => OW.casino.schil.huidig().spel._.handNaam(sc), poker.waardeer(z.speler.concat(z.tafel)));
      assert.equal(await page.textContent('[data-jouwnaam]'), 'Jouw hand: ' + naam);
      assert.equal(z.keuze, n % 3 === 2 ? 'pas' : 'mee');
      await page.waitForTimeout(1050);
    }
    const log = await page.evaluate(() => OW.casino.schil.feestLog);
    assert.ok(log.length >= 6);
    for (const f of log) if (f.uit <= f.inzet) assert.equal(f.feest, false, `feest bij ${f.uit} op ${f.inzet}`);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('raakvlakken, breedte, DOM en een stille tafel (390 en 1440)', async () => {
  for (const breed of [390, 1440]) {
    const { staat } = await H.speler(browser);
    const { page, context } = await H.open(browser, staat, { breed, pad: PAD });
    try {
      await K.wachtSpel(page, KLAAR);
      for (const v of await K.raakvlakken(page)) assert.ok(v.b >= 44 && v.h >= 44, `${breed}: ${v.naam} ${Math.round(v.b)} × ${Math.round(v.h)}`);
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
    const tmp = n => path.join(BEELD, `_he-${breed}-${n}.png`);
    try {
      await K.wachtSpel(page, KLAAR);
      await page.evaluate(() => { const e = document.getElementById('opstartfout'); if (e) e.remove(); });
      await page.waitForTimeout(600);
      await page.click('[data-he="plus"]'); await page.click('[data-he="plus"]');
      await page.click(KLAAR);
      await page.waitForTimeout(450);
      await page.screenshot({ path: tmp(1) });
      await K.wachtFase(page, ['keuze']);
      await page.waitForTimeout(300);
      await page.screenshot({ path: tmp(2) });
      await page.click('[data-he="mee"]');
      await K.wachtFase(page, ['uitslag']);
      await page.waitForTimeout(500);
      await page.screenshot({ path: tmp(3) });
    } finally { await context.close(); }
    await K.drieluik(browser, [tmp(1), tmp(2), tmp(3)], path.join(BEELD, `casino-holdem-${breed}-nacht.png`), breed > 1000 ? 0.5 : 1);
  }
});
