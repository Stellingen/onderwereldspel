'use strict';
// Dagelijks rad in de browser (M4-S, ontwerp 07 v2 §2.12 en "hoe we testen" 6, 7 en 12).
//  1. het rad stopt op het vak van de server, in het midden 60% van het vak; uitbetaling floor(U × waarde); één draai per dag
//  2. zelfde ronde_id drie keer is één draai; verversen midden in de draai: dezelfde uitslag, niets dubbel
//  3. toetsenbord, raakvlakken, breedte, DOM, 0 animatiebeelden als het rad stilstaat; eindbeelden
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const H = require('./casino-hulp');
const D = require('../../../gedeeld/casino/casino-data');
const E = require('../../../gedeeld/regels/eenheden');

const BEELD = path.join(__dirname, '..', '..', '..', 'docs', 'revamp', 'bouw', 'beeld');
let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); await H.sluit(); });

const wachtRd = page => page.waitForFunction(() => OW.casino && OW.casino.schil && OW.casino.schil.huidig() && OW.casino.schil.huidig().spel
  && OW.casino.schil.huidig().spel._ && document.querySelector('[data-rd="draai"]'), null, { timeout: 20000 });
const sp = (page, wat) => page.evaluate(w => OW.casino.schil.huidig().spel._[w](), wat);
const wachtFase = (page, f) => page.waitForFunction(f2 => OW.casino.schil.huidig().spel._.fase() === f2, f, { timeout: 30000 });
const post = (page, pad, lijf) => page.evaluate(async ([p, l]) => {
  const r = await fetch(p, { method: 'POST', credentials: 'same-origin', headers: { 'X-OW': '1', 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(l) });
  return { status: r.status, j: await r.json().catch(() => null) };
}, [pad, lijf]);
const telRaf = (page, ms) => page.evaluate(ms2 => new Promise(r => {
  let n = 0; const orig = window.requestAnimationFrame;
  window.requestAnimationFrame = f => { if (/casino/.test(new Error().stack || '')) n++; return orig.call(window, f); };
  setTimeout(() => { window.requestAnimationFrame = orig; r(n); }, ms2);
}), ms);

test('het rad stopt op het vak van de server, in het midden van het vak, met de juiste uitbetaling; één draai per dag', async () => {
  const { id, staat } = await H.speler(browser, { rang: 10 });
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/rad' });
  try {
    await wachtRd(page);
    const voor = await H.saldo(id);
    const t0 = Date.now();
    await page.tap('[data-rd="draai"]');
    assert.equal(await sp(page, 'fase'), 'draai', 'het rad draait meteen');
    await wachtFase(page, 'klaar');
    const duur = Date.now() - t0;
    const r = await sp(page, 'ronde');
    assert.equal(await sp(page, 'vakBoven'), r.zicht.vak, 'het vak bovenaan is het vak van de server');
    const seg = Math.PI * 2 / 20, rest = (-(await sp(page, 'hoek')) / seg) - r.zicht.vak;
    const af = rest - Math.round(rest);
    assert.ok(Math.abs(af) <= 0.3 + 1e-6, `binnen het midden 60% van het vak (${af.toFixed(3)})`);
    const v = D.v1.rad.vakken[r.zicht.vak];
    const U = Math.floor(E.U(10));
    const verwacht = v === 'kras' ? 0 : v === 'goud' ? Math.floor(U * D.v1.rad.bonus[r.zicht.bonusVak] / 1000) : Math.floor(U * v / 1000);
    assert.equal(r.uit, verwacht);
    assert.equal(await H.saldo(id), voor + r.uit);
    if (v !== 'goud') assert.ok(duur >= 3500, `draai met uitloop (${duur} ms)`);
    assert.ok(await page.isDisabled('[data-rd="draai"]'), 'vandaag niet nog een keer');
    const nog = await post(page, '/api/casino/rad', { ronde_id: await page.evaluate(() => OW.ulid()) });
    assert.equal(nog.status, 409);
    assert.equal(nog.j.code, 'rad_al');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('zelfde ronde_id drie keer is één draai; verversen midden in de draai geeft dezelfde uitslag', async () => {
  {
    const { id, staat } = await H.speler(browser);
    const { page, context } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/rad' });
    try {
      await wachtRd(page);
      const voor = await H.saldo(id), n = await H.rondes(id);
      const rid = await page.evaluate(() => OW.ulid());
      const res = [];
      for (let i = 0; i < 3; i++) res.push(await post(page, '/api/casino/rad', { ronde_id: rid }));
      for (const x of res) { assert.equal(x.status, 200); assert.equal(x.j.ronde_id, rid); assert.equal(x.j.uit, res[0].j.uit); }
      assert.equal(await H.rondes(id), n + 1);
      assert.equal(await H.saldo(id), voor + res[0].j.uit);
    } finally { await context.close(); }
  }
  const { id, staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/rad' });
  try {
    await wachtRd(page);
    const voor = await H.saldo(id);
    await page.tap('[data-rd="draai"]');
    await page.waitForTimeout(600);
    await page.reload({ waitUntil: 'load' });
    await wachtRd(page);
    await wachtFase(page, 'klaar');
    const r = await sp(page, 'ronde');
    assert.equal(await H.rondes(id), 1, 'één draai');
    assert.equal(await H.saldo(id), voor + r.uit);
    assert.equal(await sp(page, 'vakBoven'), r.zicht.vak);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('toetsenbord, raakvlakken, breedte, DOM, stil rad en eindbeelden', async () => {
  fs.mkdirSync(BEELD, { recursive: true });
  for (const breed of [390, 1440]) {
    const { id, staat } = await H.speler(browser);
    const { page, context, fouten } = await H.open(browser, staat, { breed, pad: '/game/casino/rad' });
    try {
      await wachtRd(page);
      await page.evaluate(() => { const e = document.getElementById('opstartfout'); if (e) e.remove(); });
      await page.waitForFunction(() => OW.casino.speler, null, { timeout: 20000 });
      await page.waitForTimeout(1200);
      const b = await page.locator('[data-rd="draai"]').boundingBox();
      assert.ok(b.width >= 44 && b.height >= 44);
      const [sw, iw] = await H.geenZijwaarts(page);
      assert.ok(sw <= iw, `geen zijwaarts scrollen: ${sw} > ${iw}`);
      assert.ok(await page.evaluate(() => document.querySelector('.cspel').getElementsByTagName('*').length) <= 150);
      assert.equal(await telRaf(page, 1200), 0, 'een stil rad vraagt geen beelden');
      await page.screenshot({ path: path.join(BEELD, `casino-rad-${breed}-nacht-rust.png`) });
      await page.focus('[data-rd="draai"]');
      await page.keyboard.press('Space');
      await page.waitForTimeout(1400);
      await page.screenshot({ path: path.join(BEELD, `casino-rad-${breed}-nacht.png`) });
      await wachtFase(page, 'klaar');
      await page.waitForTimeout(1200);
      assert.equal(await H.rondes(id), 1);
      await page.screenshot({ path: path.join(BEELD, `casino-rad-${breed}-nacht-uitslag.png`) });
      assert.equal(await telRaf(page, 1000), 0, 'na de draai weer stil');
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});
