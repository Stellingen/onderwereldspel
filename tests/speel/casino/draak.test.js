'use strict';
// Gouden Draak in de browser (M4-S, ontwerp 07 v2 §2.3, §8, §10).
//  1. een draai: één afschrijving, dubbel tikken is één ronde, het beeld is wat de server trok, nooit feest bij uit ≤ inzet
//  2. zelfde ronde_id drie keer is één afschrijving; verversen midden in een ronde toont dezelfde uitslag zonder tweede afschrijving
//  3. bonus kopen via ⋯: gratis spins 53 × en muntenbonus 40 × de inzet, de bonus wordt getoond, overslaan met Esc
//  4. toetsenbord (spatie draait, − en + inzet) en automatisch spelen (hooguit 25, stopgrens)
//  5. raakvlakken ≥ 44 px, geen zijwaarts scrollen op 390 en 1440, DOM ≤ 150, stil bord 0 rAF; uitleg met tabel
//  6. eindbeelden docs/revamp/bouw/beeld/casino-draak-{390,1440}-nacht.png (winst) plus -rust en -draai
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const H = require('./casino-hulp');

const SPEL = 'draak', KOOP = 53;
const KOOP_KEUZE = 'munten';
const BEELD = path.join(__dirname, '..', '..', '..', 'docs', 'revamp', 'bouw', 'beeld');
// wat er na de ronde in beeld hoort te staan (uit het zicht van de server)
function verwacht(z) {
  const s = z.stappen;
  if (s.munten) {
    const vak = s.basis.r.map(c => (c >= 100 ? c : 0));
    for (const st of s.munten.stappen) for (const [i, c] of st.nieuw) vak[i] = c;
    return vak;
  }
  return s.gratis && s.gratis.stappen.length ? s.gratis.stappen[s.gratis.stappen.length - 1].r : s.basis.r;
}

let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); await H.sluit(); });

const wacht = page => page.waitForFunction(() => OW.casino && OW.casino.schil && OW.casino.schil.huidig() && OW.casino.schil.huidig().spel
  && document.querySelector('[data-sl="draai"]'), null, { timeout: 20000 });
const fase = page => page.evaluate(() => OW.casino.schil.huidig().spel._.fase());
const klaar = page => page.waitForFunction(() => OW.casino.schil.huidig().spel._.fase() === 'rust' && OW.casino.schil.huidig().spel._.ronde() != null, null, { timeout: 120000 });
const ronde = page => page.evaluate(() => { const r = OW.casino.schil.huidig().spel._.ronde(); return r && { ronde_id: r.ronde_id, inzet: r.inzet, uit: r.uit, zicht: r.zicht }; });
const beeld = page => page.evaluate(() => OW.casino.schil.huidig().spel._.spel._.beeld());
const snel = (page, n) => page.evaluate(n => { OW.casino.voorkeur().snel = n; }, n);
async function geenFeest(page) {
  const log = await page.evaluate(() => OW.casino.schil.feestLog.slice());
  for (const f of log) if (f.feest) assert.ok(f.uit > f.inzet, `feest bij ${f.uit} op ${f.inzet}`);
  const g = await page.evaluate(() => OW.casino.geluid.log.filter(x => !x.geweigerd));
  for (const x of g) assert.ok(x.x > 1, 'winstgeluid alleen boven de inzet');
}

test('een draai: één afschrijving, dubbel tikken één ronde, het beeld komt van de server', async () => {
  const { id, staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/' + SPEL });
  try {
    await wacht(page);
    const n = await H.rondes(id), voor = await H.saldo(id);
    // twee tikken vlak na elkaar: één ronde (de tweede slaat de animatie over)
    await page.tap('[data-sl="draai"]');
    assert.equal(await fase(page), 'speelt', 'de knop reageert in dezelfde handler');
    await page.tap('[data-sl="draai"]');
    await klaar(page);
    assert.equal(await H.rondes(id), n + 1, 'één ronde');
    const r = await ronde(page);
    assert.equal(await H.saldo(id), voor - r.inzet + r.uit, 'saldo op de server');
    assert.deepEqual(await beeld(page), verwacht(r.zicht), 'het beeld is wat de server trok');
    // de winst in de strook is precies wat de server uitbetaalde
    const tekst = await page.textContent('[data-winst]');
    assert.equal(tekst, await page.evaluate(c => OW.casino.slot.bedrag(c), r.uit));
    // nog een paar rondes op 3× en overslaan: altijd het beeld van de server
    await snel(page, 3);
    for (let i = 0; i < 4; i++) {
      await page.tap('[data-sl="draai"]');
      await page.waitForTimeout(120);
      await page.keyboard.press('Escape');
      await klaar(page);
      const ri = await ronde(page);
      assert.deepEqual(await beeld(page), verwacht(ri.zicht));
    }
    assert.equal(await H.rondes(id), n + 5);
    await geenFeest(page);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('zelfde ronde_id drie keer is één afschrijving; verversen midden in een ronde', async () => {
  const { id, staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/' + SPEL });
  try {
    await wacht(page);
    const voor = await H.saldo(id), n = await H.rondes(id);
    const uit = await page.evaluate(async spel => {
      const v = { ronde_id: OW.ulid(), spel, motor: OW.casino.motoren.HUIDIG[spel], inzet: 200, keuze: {}, betaal: 'auto', gezien: [] };
      const lijst = [];
      for (let i = 0; i < 3; i++) {
        const r = await fetch('/api/casino/ronde', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-OW': '1' }, body: JSON.stringify(v) });
        lijst.push(await r.json());
        await new Promise(res => setTimeout(res, 50));
      }
      return lijst.map(r => [r.ronde_id, r.uit]);
    }, SPEL);
    assert.equal(new Set(uit.map(x => x[0])).size, 1);
    assert.equal(await H.rondes(id), n + 1, 'drie keer dezelfde id is één ronde');
    assert.equal(await H.saldo(id), voor - 200 + uit[0][1], 'één afschrijving');
    // verversen terwijl het antwoord onderweg is: het verzoek staat in localStorage en gaat na het laden opnieuw
    await page.reload({ waitUntil: 'load' });
    await wacht(page);
    const voor2 = await H.saldo(id);
    let houd;
    const vast = new Promise(r => { houd = r; });
    await page.route('**/api/casino/ronde', async route => { await route.fetch(); await vast; await route.abort(); });
    await page.tap('[data-sl="draai"]');
    await page.waitForFunction(() => { try { return !!JSON.parse(localStorage.getItem('ow_casino_open')); } catch (e) { return false; } });
    await page.waitForTimeout(400);
    const open = await page.evaluate(() => JSON.parse(localStorage.getItem('ow_casino_open')));
    await page.unroute('**/api/casino/ronde');
    houd();
    await page.reload({ waitUntil: 'load' });
    await wacht(page);
    await page.waitForFunction(id => { const r = OW.casino.schil.huidig().spel._.ronde(); return r && r.ronde_id === id; }, open.ronde_id, { timeout: 20000 });
    await klaar(page);
    const r = await ronde(page);
    assert.equal(r.ronde_id, open.ronde_id, 'dezelfde ronde na verversen');
    assert.equal(await H.rondes(id), n + 2, 'geen tweede ronde');
    assert.equal(await H.saldo(id), voor2 - r.inzet + r.uit, 'één afschrijving na verversen');
    assert.deepEqual(await beeld(page), verwacht(r.zicht), 'dezelfde uitslag');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('bonus kopen: koopprijs, gratis spins in beeld, overslaan', async () => {
  const { id, staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/' + SPEL });
  try {
    await wacht(page);
    const voor = await H.saldo(id);
    const inzet = await page.evaluate(() => OW.casino.schil.huidig().spel._.inzet());
    await page.tap('[data-sl="meer"]');
    await page.waitForSelector('dialog[open] [data-koop]');
    const knoppen = await page.$$eval('dialog[open] [data-koop]', l => l.map(b => b.getBoundingClientRect().height));
    for (const hg of knoppen) assert.ok(hg >= 44);
    await page.click('dialog[open] [data-koop="fs"]');
    await page.waitForFunction(() => !document.querySelector('.slot__hud').hidden, null, { timeout: 30000 });
    assert.match(await page.textContent('[data-teller]'), /Gratis spin/);
    await page.keyboard.press('Escape');
    await klaar(page);
    const r = await ronde(page);
    assert.equal(r.inzet, inzet * KOOP, 'koopprijs');
    assert.equal(await H.saldo(id), voor - r.inzet + r.uit);
    assert.deepEqual(await beeld(page), verwacht(r.zicht));
    assert.ok(r.zicht.stappen.gratis, 'de gratis spins');
    // en de muntenbonus
    const voor2 = await H.saldo(id);
    await page.tap('[data-sl="meer"]');
    await page.waitForSelector('dialog[open] [data-koop="munten"]');
    await page.tap('dialog[open] [data-koop="munten"]');
    await page.waitForFunction(() => /Muntenbonus/.test(document.querySelector('[data-teller]').textContent) && !document.querySelector('.slot__hud').hidden, null, { timeout: 30000 });
    await page.keyboard.press('Escape');
    await klaar(page);
    const r2 = await ronde(page);
    assert.equal(r2.inzet, inzet * 40, 'muntenbonus 40 ×');
    assert.ok(r2.zicht.stappen.munten);
    assert.deepEqual(await beeld(page), verwacht(r2.zicht));
    assert.equal(await H.saldo(id), voor2 - r2.inzet + r2.uit);
    assert.ok(await page.evaluate(() => document.querySelector('.slot__hud').hidden), 'na de bonus weg');
    await geenFeest(page);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('toetsenbord en automatisch spelen', async () => {
  const { id, staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 1440, pad: '/game/casino/' + SPEL });
  try {
    await wacht(page);
    await snel(page, 3);
    const n = await H.rondes(id);
    const i0 = await page.evaluate(() => OW.casino.schil.huidig().spel._.inzet());
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.keyboard.press('Equal');
    const i1 = await page.evaluate(() => OW.casino.schil.huidig().spel._.inzet());
    assert.ok(i1 > i0, '+ verhoogt de inzet');
    await page.keyboard.press('Minus');
    assert.equal(await page.evaluate(() => OW.casino.schil.huidig().spel._.inzet()), i0, '− verlaagt');
    await page.keyboard.press('Space');
    assert.equal(await fase(page), 'speelt', 'spatie draait');
    await page.keyboard.press('Escape');
    await klaar(page);
    assert.equal(await H.rondes(id), n + 1);
    // automatisch: keuze 10 of 25, altijd een stopgrens
    await page.click('[data-sl="auto"]');
    await page.waitForSelector('dialog[open] [data-aantal]');
    const aantallen = await page.$$eval('dialog[open] [data-aantal]', l => l.map(b => +b.getAttribute('data-aantal')));
    assert.deepEqual(aantallen, [10, 25]);
    assert.ok(await page.$$eval('dialog[open] [data-grens]', l => l.length) >= 1, 'stopgrens');
    await page.click('dialog[open] [data-aantal="10"]');
    await page.click('dialog[open] [data-knop="0"]');
    await page.waitForFunction(() => !OW.casino.schil.huidig().spel._.auto() && OW.casino.schil.huidig().spel._.fase() === 'rust', null, { timeout: 120000 });
    const m = await H.rondes(id) - n - 1;
    assert.ok(m >= 1 && m <= 10, `automatisch ${m} rondes`);
    assert.match(await page.textContent('[data-melding]'), /Automatisch/);
    await geenFeest(page);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('raakvlakken, breedte, DOM, stil bord en uitleg', async () => {
  const { staat } = await H.speler(browser);
  for (const breed of [390, 1440]) {
    const { page, context, fouten } = await H.open(browser, staat, { breed, pad: '/game/casino/' + SPEL });
    try {
      await wacht(page);
      const maten = await page.$$eval('.sl-balk button, .slot button', l => l.filter(b => b.offsetParent).map(b => [b.getAttribute('data-sl'), b.getBoundingClientRect().width, b.getBoundingClientRect().height]));
      for (const [n, b, hg] of maten) assert.ok(b >= 44 && hg >= 44, `${n}: ${b} × ${hg}`);
      const [sw, iw] = await H.geenZijwaarts(page);
      assert.ok(sw <= iw, `geen zijwaarts scrollen op ${breed}: ${sw} > ${iw}`);
      assert.ok(await page.evaluate(() => document.querySelectorAll('.cspel *').length) <= 150, 'DOM ≤ 150');
      await snel(page, 3);
      await page.click('[data-sl="draai"]');
      await klaar(page);
      // de saldoteller van de klikspel-HUD telt na een ronde nog tot 1,2 s door (niet van het slot)
      await page.waitForTimeout(1600);
      const raf = await page.evaluate(() => new Promise(res => {
        const n = []; const oud = window.requestAnimationFrame;
        window.requestAnimationFrame = f => { const st = new Error().stack.split('\n').slice(2, 4).join(' < '); if (!/OW\.na/.test(st)) n.push(st); return oud.call(window, f); };
        setTimeout(() => { window.requestAnimationFrame = oud; res(n); }, 2000);
      }));
      assert.deepEqual([...new Set(raf)], [], 'stil bord: geen animatiebeelden (bewaren van de kern telt niet)');
      assert.equal(await page.evaluate(() => OW.casino.schil.huidig().spel._.bord.loopt()), false);
      if (breed === 390) {
        await page.tap('[data-cs="meer"]');
        await page.tap('dialog[open] [data-cs="uitleg"]');
        await page.waitForSelector('dialog[open] .sl-tabel');
        const rijen = await page.$$eval('dialog[open] .sl-tabel tbody tr', l => l.length);
        assert.equal(rijen, 8);
      }
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});

test('eindbeelden: rust, draaien en winst op 390 en 1440', async () => {
  fs.mkdirSync(BEELD, { recursive: true });
  const { staat } = await H.speler(browser, { bank: 9000000 });
  for (const breed of [390, 1440]) {
    const { page, context } = await H.open(browser, staat, { breed, pad: '/game/casino/' + SPEL });
    const naam = s => path.join(BEELD, `casino-${SPEL}-${breed}-nacht${s}.png`);
    try {
      await wacht(page);
      await page.evaluate(() => { const e = document.getElementById('opstartfout'); if (e) e.remove(); });
      await page.waitForTimeout(700);
      await page.screenshot({ path: naam('-rust') });
      await page.click('[data-sl="draai"]');
      await page.waitForTimeout(420);
      await page.screenshot({ path: naam('-draai') });
      await klaar(page);
      // winst: draaien op 3× tot een ronde meer oplevert dan de inzet (hooguit 40 keer)
      await snel(page, 3);
      for (let i = 0; i < 40; i++) {
        const r = await ronde(page);
        if (r && r.uit > r.inzet && !(r.zicht.stappen.gratis || r.zicht.stappen.munten)) break;
        await page.click('[data-sl="draai"]');
        await page.waitForTimeout(100);
        await page.keyboard.press('Escape');
        await klaar(page);
      }
      await page.waitForTimeout(500);
      await page.screenshot({ path: naam('') });
      assert.ok(fs.statSync(naam('')).size > 20000);
      // midden in de bonus (gekocht): de lus even stil voor het beeld, daarna verder en overslaan
      if (breed === 390) {
        await snel(page, 1);
        // na een schermafdruk meldt headless Chromium soms kort een verborgen tabblad; dat slaat de ronde over
        await page.evaluate(() => Object.defineProperty(document, 'hidden', { get: () => false, configurable: true }));
        await page.waitForTimeout(600);
        await page.evaluate(k => { OW.casino.schil.huidig().spel._.draai({ koop: k }); }, KOOP_KEUZE);
        await page.waitForFunction(() => !document.querySelector('.slot__hud').hidden, null, { timeout: 30000 });
        await page.waitForTimeout(3200);
        await page.evaluate(() => OW.casino.schil.huidig().spel._.bord.stop());
        await page.screenshot({ path: naam('-bonus') });
        await page.evaluate(() => OW.casino.schil.huidig().spel._.bord.start());
        await page.keyboard.press('Escape');
        await klaar(page);
      }
    } finally { await context.close(); }
  }
});
