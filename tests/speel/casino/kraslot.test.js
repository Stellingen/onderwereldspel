'use strict';
// Krasloten in de browser (M4-S, ontwerp 07 v2 §2.6, §4.5 en "hoe we testen" 6, 7 en 12).
//  1. echt krassen met de muis opent precies de vakjes onder de pen; voor het krassen staat geen bedrag in de DOM;
//     de uitslag is de kaart van de server; nooit feest bij uitbetaling ≤ inzet
//  2. zelfde ronde_id drie keer is één afschrijving; verversen midden in het krassen: hetzelfde lot met de open vakjes
//  3. alles met het toetsenbord
//  4. raakvlakken, breedte, DOM, 0 animatiebeelden als je niet krast; eindbeelden
//  todo: het antwoord van /ronde bevat de kaart al (eenklapsronde van de server, M4-02); zie overleg/casino.md
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const H = require('./casino-hulp');

const BEELD = path.join(__dirname, '..', '..', '..', 'docs', 'revamp', 'bouw', 'beeld');
let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); await H.sluit(); });

const wachtKs = page => page.waitForFunction(() => OW.casino && OW.casino.schil && OW.casino.schil.huidig() && OW.casino.schil.huidig().spel
  && OW.casino.schil.huidig().spel._ && document.querySelector('[data-ks="hoofd"]'), null, { timeout: 20000 });
const sp = (page, wat) => page.evaluate(w => OW.casino.schil.huidig().spel._[w](), wat);
const wachtFase = (page, f) => page.waitForFunction(f2 => OW.casino.schil.huidig().spel._.fase() === f2, f, { timeout: 20000 });
const post = (page, pad, lijf) => page.evaluate(async ([p, l]) => {
  const r = await fetch(p, { method: 'POST', credentials: 'same-origin', headers: { 'X-OW': '1', 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(l) });
  return { status: r.status, j: await r.json().catch(() => null) };
}, [pad, lijf]);
const telRaf = (page, ms) => page.evaluate(ms2 => new Promise(r => {
  let n = 0; const orig = window.requestAnimationFrame;
  window.requestAnimationFrame = f => { if (/casino/.test(new Error().stack || '')) n++; return orig.call(window, f); };
  setTimeout(() => { window.requestAnimationFrame = orig; r(n); }, ms2);
}), ms);
// een zigzag met de muis over een rij vakjes (rij 0, 1 of 2), van links naar rechts
async function krasRij(page, rij, dekking) {
  const b = await page.locator('[data-folie]').boundingBox();
  const v = b.height / 3, y0 = b.y + rij * v;
  await page.mouse.move(b.x + 6, y0 + 10);
  await page.mouse.down();
  const banen = dekking || 4;
  for (let k = 0; k < banen; k++) {
    const y = y0 + 12 + k * (v - 24) / Math.max(1, banen - 1);
    for (let i = 0; i <= 24; i++) await page.mouse.move(b.x + 6 + (k % 2 ? 24 - i : i) * (b.width - 12) / 24, y);
  }
  await page.mouse.up();
  await page.waitForTimeout(150);
}
const vakLabels = page => page.$$eval('[data-vak]', l => l.map(x => x.getAttribute('aria-label')));

test('krassen opent de vakjes onder de pen, geen bedrag in de DOM vooraf, uitslag van de server, nooit feest bij ≤ inzet', async (t) => {
  const { id, staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/kraslot' });
  const antwoorden = [];
  page.on('response', async r => { if (/\/api\/casino\/ronde$/.test(r.url())) { try { antwoorden.push(await r.json()); } catch (e) { /* weg */ } } });
  try {
    await wachtKs(page);
    for (let ronde = 0; ronde < 3; ronde++) {
      const voor = await H.saldo(id);
      await page.tap('[data-ks="hoofd"]');
      await wachtFase(page, 'kras');
      for (const l of await vakLabels(page)) assert.match(l, /nog niet gekrast/, 'geen bedrag in de DOM voor het krassen');
      assert.doesNotMatch(await page.evaluate(() => document.querySelector('[data-vlak]').textContent), /€/);
      await krasRij(page, 0);
      const open = await sp(page, 'open');
      assert.deepEqual(open, [true, true, true, false, false, false, false, false, false], 'de bovenste rij is open, de rest niet');
      const r = await sp(page, 'ronde');
      const labels = await vakLabels(page);
      for (let i = 0; i < 3; i++) assert.match(labels[i], /€/);
      for (let i = 3; i < 9; i++) assert.match(labels[i], /nog niet gekrast/);
      await page.tap('[data-ks="hoofd"]');                  // Alles open
      await wachtFase(page, 'klaar');
      const z = r.zicht;
      const telling = {}; for (const m of z.vak) telling[m] = (telling[m] || 0) + 1;
      const drie = Object.keys(telling).filter(m => telling[m] === 3).map(Number);
      assert.deepEqual(drie, z.prijs ? [z.prijs] : [], 'precies één drietal als er een prijs is');
      assert.equal(r.uit, z.prijs * r.inzet);
      assert.equal(await H.saldo(id), voor - r.inzet + r.uit);
      const kop = await page.textContent('.ks__uit');
      if (r.uit > r.inzet) assert.match(kop, /Je wint/); else if (r.uit === r.inzet) assert.equal(kop, 'Inzet terug'); else assert.equal(kop, 'Geen prijs');
    }
    const log = await page.evaluate(() => OW.casino.schil.feestLog.slice());
    assert.equal(log.length, 3);
    for (const f of log) if (f.uit <= f.inzet) assert.equal(f.feest, false);
    assert.deepEqual(fouten, []);
    // wat de server nu nog meestuurt (eenklapsronde): de kaart. Wacht op M4-02; zie overleg/casino.md
    t.todo('antwoord van /ronde zonder kaart voor het krassen (server M4-02)');
    const metKaart = antwoorden.filter(j => j && j.zicht && Array.isArray(j.zicht.vak)).length;
    t.diagnostic(`${metKaart} van ${antwoorden.length} antwoorden van /ronde bevatten de kaart al`);
  } finally { await context.close(); }
});

test('zelfde ronde_id drie keer is één afschrijving; verversen midden in het krassen geeft hetzelfde lot', async () => {
  const { id, staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/kraslot' });
  try {
    await wachtKs(page);
    const voor = await H.saldo(id), n = await H.rondes(id);
    const rid = await page.evaluate(() => OW.ulid());
    const lijf = { ronde_id: rid, spel: 'kraslot', motor: 'kraslot@1', inzet: 1000, keuze: {}, betaal: 'auto', gezien: [] };
    const res = [];
    for (let i = 0; i < 3; i++) res.push(await post(page, '/api/casino/ronde', lijf));
    for (const x of res) { assert.equal(x.status, 200); assert.equal(x.j.ronde_id, rid); assert.deepEqual(x.j.zicht.vak, res[0].j.zicht.vak); }
    assert.equal(await H.rondes(id), n + 1);
    assert.equal(await H.saldo(id), voor - 1000 + res[0].j.uit, 'één afschrijving');
    // in de browser: een lot kopen, een rij krassen, verversen
    await page.waitForTimeout(1100);
    await page.tap('[data-ks="hoofd"]');
    await wachtFase(page, 'kras');
    const r = await sp(page, 'ronde');
    await krasRij(page, 1);
    const m = await H.rondes(id);
    await page.reload({ waitUntil: 'load' });
    await wachtKs(page);
    await page.waitForFunction(rid2 => { const s = OW.casino.schil.huidig().spel._; return s.ronde() && s.ronde().ronde_id === rid2; }, r.ronde_id, { timeout: 20000 });
    assert.equal(await sp(page, 'fase'), 'kras');
    assert.deepEqual(await sp(page, 'open'), [false, false, false, true, true, true, false, false, false], 'de gekraste rij is nog open');
    assert.equal(await H.rondes(id), m, 'verversen koopt geen nieuw lot');
    await page.tap('[data-ks="hoofd"]');
    await wachtFase(page, 'klaar');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('alles met het toetsenbord', async () => {
  const { id, staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 1440, pad: '/game/casino/kraslot' });
  try {
    await wachtKs(page);
    const n = await H.rondes(id);
    await page.focus('[data-ks="hoofd"]');
    await page.keyboard.press('KeyK');
    await wachtFase(page, 'kras');
    await page.focus('[data-vak="0"]');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowDown');
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-vak')), '4');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => OW.casino.schil.huidig().spel._.open()[4], null, { timeout: 5000 });
    assert.match(await page.getAttribute('[data-vak="4"]', 'aria-label'), /€/);
    await page.keyboard.press('KeyA');
    await wachtFase(page, 'klaar');
    assert.equal(await H.rondes(id), n + 1);
    await page.waitForFunction(() => document.querySelector('[data-live]').textContent.length > 0);
    assert.match(await page.textContent('[data-live]'), /Je krijgt|Geen prijs/);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('raakvlakken, breedte, DOM, stil als je niet krast, eindbeelden', async () => {
  fs.mkdirSync(BEELD, { recursive: true });
  const { staat } = await H.speler(browser);
  for (const breed of [390, 1440]) {
    const { page, context, fouten } = await H.open(browser, staat, { breed, pad: '/game/casino/kraslot' });
    try {
      await wachtKs(page);
      await page.evaluate(() => { const e = document.getElementById('opstartfout'); if (e) e.remove(); });
      // de schil haalt de speler en wat nog open is; een lot van de vorige keer eerst afmaken
      await page.waitForFunction(() => OW.casino.speler, null, { timeout: 20000 });
      await page.waitForTimeout(600);
      if (await sp(page, 'fase') === 'kras') { await page.click('[data-ks="hoofd"]'); await wachtFase(page, 'klaar'); await page.click('[data-ks="hoger"]'); await page.click('[data-ks="lager"]');   /* begint op de laagste inzet */ }
      await page.waitForTimeout(600);
      const klein = await page.$$eval('.ks button, .ks-balk button', l => l.filter(b => b.getClientRects().length && !b.closest('[hidden]')).map(b => { const r = b.getBoundingClientRect(); return [b.className, r.width, r.height]; }).filter(x => x[1] < 44 || x[2] < 44));
      assert.deepEqual(klein, []);
      const [sw, iw] = await H.geenZijwaarts(page);
      assert.ok(sw <= iw, `geen zijwaarts scrollen: ${sw} > ${iw}`);
      assert.ok(await page.evaluate(() => document.querySelector('.cspel').getElementsByTagName('*').length) <= 150);
      assert.equal(await telRaf(page, 1200), 0);
      await page.screenshot({ path: path.join(BEELD, `casino-kraslot-${breed}-nacht-rust.png`) });
      await page.waitForTimeout(1100);
      await (breed < 1024 ? page.tap('[data-ks="hoofd"]') : page.click('[data-ks="hoofd"]'));
      await wachtFase(page, 'kras');
      await krasRij(page, 0);
      await krasRij(page, 1, 1);                            // half gekrast: de folie is open waar de pen ging
      assert.equal(await telRaf(page, 1000), 0, 'niet krassen = geen beelden');
      await page.screenshot({ path: path.join(BEELD, `casino-kraslot-${breed}-nacht.png`) });
      await (breed < 1024 ? page.tap('[data-ks="hoofd"]') : page.click('[data-ks="hoofd"]'));
      await wachtFase(page, 'klaar');
      await page.waitForTimeout(900);
      await page.screenshot({ path: path.join(BEELD, `casino-kraslot-${breed}-nacht-uitslag.png`) });
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});
