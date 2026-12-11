'use strict';
// Blackjack in de browser (M4-S, ontwerp 07 v2 §2.7 en "Hoe we testen" 4 tot 7 en 12).
//  1. geen geheim in enig antwoord (dichte kaart van de bank), zelfde ronde_id drie keer is één afschrijving,
//     verversen midden in een hand zet je terug in dezelfde hand, dubbel tikken op Kaart geeft één kaart
//  2. hele handen met het toetsenbord; nooit feest bij een uitbetaling ≤ inzet; Spiekbriefje volgt motor.advies
//  3. raakvlakken ≥ 44 px, geen zijwaarts scrollen op 390 en 1440, DOM ≤ 150, stille tafel zonder animatie en rAF
//  4. eindbeelden casino-blackjack-{390,1440}-nacht.png (delen, keuze, uitslag)
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const H = require('./casino-hulp');
const K = require('./kaarten-hulp');
const M = require('../../../gedeeld/casino/blackjack/v1.js');

const BEELD = path.join(__dirname, '..', '..', '..', 'docs', 'revamp', 'bouw', 'beeld');
let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); await H.sluit(); });
const PAD = '/game/casino/blackjack';
const KLAAR = '[data-bj="delen"]';

// delen tot er een hand open staat (bij blackjack is de hand meteen klaar)
async function openHand(page) {
  for (let i = 0; i < 12; i++) {
    await page.tap(KLAAR);
    await K.wachtFase(page, ['keuze', 'uitslag']);
    if ((await K.spel(page)).fase === 'keuze') return K.spel(page);
    await page.waitForTimeout(1100);
  }
  throw new Error('geen open hand na 12 keer delen');
}
async function speelUit(page) {
  for (let i = 0; i < 8; i++) {
    const s = await K.spel(page);
    if (s.fase === 'uitslag') return s;
    if (s.fase === 'keuze') await page.keyboard.press('KeyP');
    await page.waitForTimeout(400);
  }
  await K.wachtFase(page, ['uitslag']);
  return K.spel(page);
}

test('geen geheim, drie keer één afschrijving, verversen houdt de hand, dubbel tikken één kaart', async () => {
  const { id, staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: PAD });
  const antw = K.luister(page);
  try {
    await K.wachtSpel(page, KLAAR);
    // dubbel tikken op Kaart: één actie, één kaart erbij
    let s = await openHand(page);
    const kaartenVoor = s.ronde.zicht.handen[s.ronde.zicht.actief].k.length;
    const acties = [];
    page.on('request', r => { if (r.url().endsWith('/api/casino/actie')) acties.push(r.postData()); });
    await K.drukbeeld(page, '[data-bj="kaart"]', 2);
    await K.wachtFase(page, ['keuze', 'uitslag']);
    await page.waitForTimeout(300);
    assert.equal(acties.length, 1, 'één verzoek');
    s = await K.spel(page);
    assert.equal(s.ronde.zicht.handen[0].k.length, kaartenVoor + 1, 'één kaart erbij');
    await speelUit(page);
    // zelfde ronde_id drie keer: één afschrijving; daarna verversen midden in die hand
    await page.waitForTimeout(1100);
    let r;
    for (let i = 0; i < 12; i++) {
      r = await K.drieKeer(page, id, { spel: 'blackjack', motor: 'blackjack@1', inzet: 500, keuze: {}, betaal: 'auto', gezien: [] });
      if (r.status === 'open') break;
      await page.waitForTimeout(1100);
    }
    assert.equal(r.status, 'open');
    await page.reload({ waitUntil: 'load' });
    await K.wachtSpel(page, KLAAR);
    await K.wachtFase(page, ['keuze']);
    s = await K.spel(page);
    assert.equal(s.ronde.ronde_id, r.ronde_id, 'dezelfde hand na verversen');
    const opTafel = await page.$$eval('[data-handen] .kt', l => l.map(x => +x.getAttribute('data-id')));
    assert.deepEqual(opTafel, r.zicht.handen[0].k, 'dezelfde kaarten op tafel');
    assert.equal(await page.$$eval('[data-bank] .kt.is-dicht', l => l.length), 1, 'de tweede kaart van de bank ligt dicht');
    await speelUit(page);
    assert.ok(K.geenGeheim(antw, 'blackjack') >= 2, 'open handen gezien');
    assert.ok(!(await page.evaluate(() => JSON.stringify(OW.casino.schil.huidig().spel._.ronde()))).includes('schoen'));
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('toetsenbord, Spiekbriefje en nooit feest bij uitbetaling ≤ inzet', async () => {
  const { staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 1440, pad: PAD });
  try {
    await K.wachtSpel(page, KLAAR);
    await page.click('[data-bj="tip"]');
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press('ArrowUp');
    for (let n = 0; n < 6; n++) {
      await page.keyboard.press('Space');
      await K.wachtFase(page, ['keuze', 'uitslag']);
      let s = await K.spel(page);
      if (s.fase === 'keuze') {
        // het Spiekbriefje volgt de motor en kijkt alleen naar wat je ziet
        const advies = M.advies(s.ronde.zicht);
        const tip = await page.$eval('.is-tip', b => b.getAttribute('data-bj'));
        if (advies === 'kaart' || advies === 'pas') assert.equal(tip, advies);
        await page.keyboard.press(advies === 'kaart' ? 'KeyK' : 'KeyP');
        await K.wachtFase(page, ['keuze', 'uitslag']);
        s = await speelUit(page);
      }
      await page.waitForTimeout(1050);
    }
    const log = await page.evaluate(() => OW.casino.schil.feestLog);
    assert.ok(log.length >= 6);
    for (const f of log) if (f.uit <= f.inzet) assert.equal(f.feest, false, `feest bij ${f.uit} op ${f.inzet}`);
    const klasse = await page.$eval('[data-uit]', e => e.className);
    const r = (await K.spel(page)).ronde;
    assert.equal(klasse.includes('kuit--winst'), r.uit > r.inzet);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('raakvlakken, breedte, DOM en een stille tafel (390 en 1440)', async () => {
  for (const breed of [390, 1440]) {
    const { staat } = await H.speler(browser);            // elke breedte een eigen speler: een open hand loopt anders door
    const { page, context } = await H.open(browser, staat, { breed, pad: PAD });
    try {
      await K.wachtSpel(page, KLAAR);
      await page.click('[data-bj="bij"]');
      for (const v of await K.raakvlakken(page)) assert.ok(v.b >= 44 && v.h >= 44, `${breed}: ${v.naam} ${Math.round(v.b)} × ${Math.round(v.h)}`);
      await page.click('[data-bj="bij"]');
      await page.click(KLAAR);
      await K.wachtFase(page, ['keuze', 'uitslag']);
      for (const v of await K.raakvlakken(page)) assert.ok(v.b >= 44 && v.h >= 44, `${breed}: ${v.naam} ${Math.round(v.b)} × ${Math.round(v.h)}`);
      const st = await K.stil(page, 1500);
      assert.equal(st.raf, 0, 'geen rAF op een stille tafel: ' + st.waar.join(' / '));
      assert.equal(st.anim, '', 'geen lopende animatie');
      assert.ok(st.dom <= 150, `DOM ${st.dom}`);
      assert.equal(st.breed[0], st.breed[1], 'geen zijwaarts scrollen');
    } finally { await context.close(); }
  }
});

test('eindbeelden: delen, keuze en uitslag op telefoon en computer', async () => {
  for (const breed of [390, 1440]) {
    const { staat } = await H.speler(browser);            // elke breedte een eigen speler: een open hand loopt anders door
    const { page, context } = await H.open(browser, staat, { breed, pad: PAD });
    const tmp = n => path.join(BEELD, `_bj-${breed}-${n}.png`);
    try {
      await K.wachtSpel(page, KLAAR);
      await page.evaluate(() => { const e = document.getElementById('opstartfout'); if (e) e.remove(); });
      await page.waitForTimeout(600);
      await page.click('[data-bj="plus"]'); await page.click('[data-bj="plus"]');
      for (let i = 0; i < 12; i++) {
        await page.click(KLAAR);
        if (i === 0) { await page.waitForTimeout(330); await page.screenshot({ path: tmp(1) }); }
        await K.wachtFase(page, ['keuze', 'uitslag']);
        if ((await K.spel(page)).fase === 'keuze') break;
        await page.waitForTimeout(1100);
      }
      await page.click('[data-bj="tip"]');
      await page.waitForTimeout(300);
      await page.screenshot({ path: tmp(2) });
      await page.click('[data-bj="tip"]');
      await speelUit(page);
      await page.waitForTimeout(500);
      await page.screenshot({ path: tmp(3) });
    } finally { await context.close(); }
    await K.drieluik(browser, [tmp(1), tmp(2), tmp(3)], path.join(BEELD, `casino-blackjack-${breed}-nacht.png`), breed > 1000 ? 0.5 : 1);
  }
});
