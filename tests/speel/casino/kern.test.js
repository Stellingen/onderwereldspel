'use strict';
// M4-03 in de browser: de spelschil, bord.js en geluid (ontwerp 07 v2 §3.2, §4.5, §10; advies 07-casino/08 en /09).
//  1. een account van 17 ziet het casino niet in het menu; de pagina zegt 18+; de server weigert (403)
//  2. van de lobby naar roulette bruikbaar binnen 300 ms bij 4× vertraagde processor (module warm), geen laadscherm
//  3. een ronde loopt via de server en zet het geld in de schil (kop en HUD) gelijk aan de database
//  4. dubbel tikken op Draai geeft één ronde; tikken terwijl het verzoek loopt ook
//  5. verversen midden in een ronde toont dezelfde uitkomst, zonder tweede afschrijving
//  6. nooit feestgeluid of feestbeeld als de uitbetaling niet hoger is dan de inzet
//  7. beeldsnelheid tijdens het draaien op telefoonformaat met 4× vertraging (≥ 55 fps); na stilstand 0 rAF
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const H = require('./casino-hulp');

let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); await H.sluit(); });

// fiche kiezen en op een vak zetten, met de vinger
async function zet(page, sleutel, fiche) {
  if (fiche) await page.tap(`[data-fiche="${fiche}"]`);
  await page.tap(`[data-zet="${sleutel}"]`);
}
const wachtUitslag = page => page.waitForFunction(() => OW.casino.schil.huidig().spel._.fase() === 'uitslag', null, { timeout: 20000 });

test('17 jaar: geen casino in het menu, de pagina zegt 18+ en de server weigert', async t => {
  const { staat } = await H.speler(browser, { jaar: new Date().getFullYear() - 17, maand: 12, bevestigd: false });
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game' });
  try {
    assert.equal(await page.locator('a[data-plek="casino"]').count(), 0, 'geen casino in tabbalk of zijbalk');
    const kolommen = await page.evaluate(() => getComputedStyle(document.getElementById('tabbalk')).gridTemplateColumns.split(' ').length);
    assert.equal(kolommen, 4, 'de tabbalk verdeelt vier plekken');
    await page.goto(page.url().replace(/\/game.*$/, '/game/casino'));
    await page.waitForFunction(() => window.OW && OW.gestart);
    assert.match(await page.textContent('#pagina'), /18 jaar en ouder/);
    const r = await page.evaluate(() => fetch('/api/casino/speler').then(x => x.status));
    assert.equal(r, 403);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('lobby naar roulette: bruikbaar binnen 300 ms bij 4× vertraagde processor, telefoon', async t => {
  const { staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino', cpu: 4 });
  try {
    await H.wachtLobby(page);
    // warm: de module staat al in de cache (Jouw spellen laadt in rust vooraf; roulette staat daar niet altijd in, dus hier zelf)
    await page.evaluate(() => OW.casino.laad('roulette'));
    await page.waitForFunction(() => OW.casino.schil && OW.casino.schil.spellen.has('roulette'), null, { timeout: 15000 });
    await page.waitForTimeout(300);
    const metingen = [];
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => {
        window.__t0 = 0; window.__t1 = 0;
        addEventListener('pointerdown', () => { window.__t0 = performance.now(); }, { capture: true, once: true });
        const kijk = () => {
          const k = document.querySelector('[data-rl="draai"]');
          const sp = OW.casino.schil.huidig();
          if (window.__t0 && k && sp && sp.spel && !k.disabled) window.__t1 = performance.now();
          else requestAnimationFrame(kijk);
        };
        requestAnimationFrame(kijk);
      });
      await page.tap('.lobby__raster a[data-spel="roulette"]');
      await page.waitForFunction(() => window.__t1 > 0, null, { timeout: 5000 });
      metingen.push(await page.evaluate(() => Math.round(window.__t1 - window.__t0)));
      assert.equal(await page.locator('text=Laden').count(), 0, 'geen laadscherm');
      await page.tap('.cspel__terug');
      await H.wachtLobby(page);
      await page.waitForTimeout(200);
    }
    metingen.sort((a, b) => a - b);
    const mediaan = metingen[1];
    t.diagnostic(`tik tot bruikbaar roulette (4× cpu, telefoon): ${metingen.join(' / ')} ms, mediaan ${mediaan} ms; belasting ${H.drukte().join(' ')}`);
    assert.ok(mediaan <= 300, `mediaan ${mediaan} ms`);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('een ronde via de server werkt het geld in de schil bij; dubbel tikken is één ronde', async t => {
  const { id, staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/roulette' });
  try {
    await H.wachtSpel(page);
    const voor = await H.saldo(id);
    const n0 = await H.rondes(id);
    await zet(page, 'rood', '1000');
    await zet(page, 'nummer:17');
    // dubbel tikken op Draai (twee keer in hetzelfde moment) en nog een keer terwijl het verzoek loopt
    await page.evaluate(() => {
      const k = document.querySelector('[data-rl="draai"]');
      for (let i = 0; i < 2; i++) k.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'touch' }));
    });
    await wachtUitslag(page);
    assert.equal(await H.rondes(id), n0 + 1, 'precies één ronde');
    // tikken terwijl het verzoek onderweg is (de server antwoordt hier pas na 5 s): ook één ronde
    await page.route('**/api/casino/ronde', async route => { await new Promise(r => setTimeout(r, 5000)); await route.continue(); });
    await page.waitForTimeout(1100);
    // na de uitslag staat de inzet nog op de tafel: Draai speelt hem opnieuw (de knop ernaast heet dan Verdubbelen)
    await page.tap('[data-rl="draai"]');
    await page.evaluate(() => {
      const k = document.querySelector('[data-rl="draai"]');
      for (let i = 0; i < 2; i++) k.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'touch' }));
    });
    await page.waitForFunction(() => OW.casino.schil.feestLog.length === 2, null, { timeout: 20000 });
    await wachtUitslag(page);
    assert.equal(await H.rondes(id), n0 + 2, 'drie tikken tijdens het verzoek: één ronde');
    await page.unroute('**/api/casino/ronde');
    const na = await H.saldo(id);
    const log = await page.evaluate(() => OW.casino.schil.feestLog);
    for (const r of log) assert.equal(r.inzet, 2000);
    assert.equal(na, voor - log.reduce((x, r) => x + r.inzet - r.uit, 0), 'database: inzet eraf, uitbetaling erbij');
    const kop = await page.textContent('[data-saldo]');
    assert.equal(kop.replace(/\D/g, ''), String(Math.floor(na / 100)), 'het saldo in de kop is het saldo op de server');
    const t = await page.evaluate(() => T.tegoed.bank + T.tegoed.zwart);
    assert.equal(t, na, 'T (de HUD) is bijgewerkt');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('verversen midden in een ronde toont dezelfde uitkomst zonder tweede afschrijving', async t => {
  const { id, staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/roulette' });
  try {
    await H.wachtSpel(page);
    await zet(page, 'zwart', '1000');
    const antw = page.waitForResponse(r => r.url().endsWith('/api/casino/ronde'));
    await page.tap('[data-rl="draai"]');
    const ronde = await (await antw).json();
    const getal = ronde.zicht.getal;
    const n = await H.rondes(id);
    const geld = await H.saldo(id);
    // het beeld volgt de uitkomst: eerst helemaal uitdraaien laten zien in een tweede ronde hieronder
    await page.reload();                            // midden in het draaien
    await page.waitForFunction(() => window.OW && OW.gestart);
    await H.wachtSpel(page);
    await wachtUitslag(page);
    const getoond = await page.evaluate(() => document.querySelector('.rl__l.is-nu').textContent);
    assert.equal(Number(getoond), getal, 'zelfde getal na verversen');
    assert.equal(await page.locator('.rl__vak.is-getal').getAttribute('data-n'), String(getal));
    assert.equal(await H.rondes(id), n, 'geen nieuwe ronde');
    assert.equal(await H.saldo(id), geld, 'niets dubbel afgeschreven');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('nooit feest bij een uitbetaling die niet hoger is dan de inzet', async t => {
  const { staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/roulette' });
  try {
    await H.wachtSpel(page);
    const gezien = [];
    for (let i = 0; i < 8; i++) {
      // rood en zwart samen: bijna altijd precies de inzet terug (of de helft bij 0); dat is nooit feest
      if (i % 2 === 0) { await zet(page, 'rood', '200'); await zet(page, 'zwart'); } else await zet(page, 'nummer:' + (i * 4), '200');
      await page.tap('[data-rl="draai"]');
      await page.waitForTimeout(300);
      await page.tap('[data-rl="draai"]');         // overslaan
      await wachtUitslag(page);
      gezien.push(await page.evaluate(() => {
        const r = OW.casino.schil.feestLog[OW.casino.schil.feestLog.length - 1];
        const sp = OW.casino.schil.huidig().spel._;
        return Object.assign({}, r, { winstBeeld: !!document.querySelector('.rl__bal--winst, .rl__zin--winst'), onderBal: sp.vakOnderBal(),
          getal: +document.querySelector('.rl__l.is-nu').textContent });
      }));
      await page.waitForTimeout(1100);              // tempo van de server: 1 s van start tot start
    }
    for (const r of gezien) {
      const meer = r.uit > r.inzet;
      assert.equal(r.feest, meer, `geluid ${r.geluid} bij uit ${r.uit} en inzet ${r.inzet}`);
      assert.equal(r.winstBeeld, meer, `beeld bij uit ${r.uit} en inzet ${r.inzet}`);
      assert.equal(r.onderBal, r.getal, 'de bal ligt in het vak van het getal van de server');
    }
    const log = await page.evaluate(() => OW.casino.geluid.log.filter(x => !x.geweigerd));
    for (const x of log) assert.ok(x.x > 1, 'feestgeluid alleen bij x > 1');
    assert.ok(gezien.some(r => r.uit <= r.inzet), 'er was minstens één ronde zonder winst');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('beeldsnelheid tijdens het draaien: telefoon, 4× vertraagde processor; stil bord = 0 rAF', async t => {
  const { staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/roulette', cpu: 4 });
  try {
    await H.wachtSpel(page);
    await page.evaluate(() => { window.__bordMeet = { frames: [], log: [] }; });
    await zet(page, 'rood', '200');
    const voor = H.drukte();
    await page.tap('[data-rl="draai"]');
    await wachtUitslag(page);
    const f = await page.evaluate(() => window.__bordMeet.frames.map(x => x.ms));
    const s = f.slice(2);                          // de eerste frames na de tik tellen niet (opstarten van de lus)
    const gem = s.reduce((a, b) => a + b, 0) / s.length;
    const fps = Math.round(10000 / gem) / 10;
    const p95 = s.slice().sort((a, b) => a - b)[Math.floor(s.length * 0.95)];
    t.diagnostic(`roulette draait: ${s.length} frames, gemiddeld ${fps} fps, p95 ${Math.round(p95 * 10) / 10} ms (4× cpu, 390 × 844, DPR 3); belasting voor ${voor.join(' ')}, na ${H.drukte().join(' ')}`);
    if (voor[0] < 1.0) assert.ok(fps >= 55, `${fps} fps`);
    else t.diagnostic('machine druk (belasting ≥ 1): de fps-eis is gemeten maar niet getoetst');
    // na het uitdraaien: geen rAF meer
    await page.waitForFunction(() => !OW.casino.schil.huidig().spel._.bord.loopt(), null, { timeout: 10000 });
    const n = await page.evaluate(() => new Promise(r => {
      let k = 0; const echt = window.requestAnimationFrame;
      window.requestAnimationFrame = fn => { k++; return echt(fn); };
      setTimeout(() => { window.requestAnimationFrame = echt; r(k); }, 2000);
    }));
    assert.equal(n, 0, 'stil scherm: geen rAF');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
