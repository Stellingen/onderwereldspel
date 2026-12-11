'use strict';
// Baccarat in de browser (M4-S, ontwerp 07 v2 §2.11 en "Hoe we testen" 5 tot 7, 10 en 12).
//  1. Speler en Bank tegelijk kan niet (in beeld en op de server: beide_kanten), de som op tafel is de inzet, zelfde
//     ronde_id drie keer is één afschrijving, verversen toont dezelfde uitslag, dubbel tikken op Delen is één ronde
//  2. toetsenbord (S, B, G, Z, cijfers, spatie), knijpen op 1×; nooit feest bij uitbetaling ≤ inzet
//  3. raakvlakken ≥ 44 px, breedte 390 en 1440, DOM ≤ 150, stille tafel
//  4. eindbeelden casino-baccarat-{390,1440}-nacht.png (delen, knijpen of keuze, uitslag)
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const H = require('./casino-hulp');
const K = require('./kaarten-hulp');

const BEELD = path.join(__dirname, '..', '..', '..', 'docs', 'revamp', 'bouw', 'beeld');
let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); await H.sluit(); });
const PAD = '/game/casino/baccarat';
const KLAAR = '[data-bc="delen"]';
const inzetten = page => page.evaluate(() => OW.casino.schil.huidig().spel._.inzetten());
// snel delen aan: geen knijpen in de tests die het niet over knijpen hebben
const snel = page => page.evaluate(() => { OW.casino.voorkeur().snel = 2; });

test('beide kanten, de som is de inzet, drie keer één afschrijving, verversen, dubbel tikken', async () => {
  const { id, staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: PAD });
  try {
    await K.wachtSpel(page, KLAAR);
    await snel(page);
    await page.tap('[data-vak="speler"]');
    await page.tap('[data-vak="bank"]');
    assert.match(await page.textContent('[data-melding]'), /Speler en Bank tegelijk kan niet/);
    await page.tap('[data-vak="gelijk"]');
    const z = await inzetten(page);
    assert.ok(z.speler > 0 && z.bank === 0 && z.gelijk > 0);
    const n = await H.rondes(id);
    const rondes = [];
    page.on('request', r => { if (r.url().endsWith('/api/casino/ronde')) rondes.push(JSON.parse(r.postData())); });
    await K.drukbeeld(page, KLAAR, 2);
    await K.wachtFase(page, ['uitslag']);
    assert.equal(await H.rondes(id), n + 1, 'één ronde');
    assert.equal(new Set(rondes.map(x => x.ronde_id)).size, 1);
    assert.equal(rondes[0].inzet, z.speler + z.gelijk, 'de som op tafel is de inzet');
    // de server weigert beide kanten met een eigen code
    await page.waitForTimeout(1100);
    const fout = await page.evaluate(() => fetch('/api/casino/ronde', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-OW': '1' },
      body: JSON.stringify({ ronde_id: OW.ulid(), spel: 'baccarat', motor: 'baccarat@1', inzet: 200, keuze: { speler: 100, bank: 100 }, betaal: 'auto', gezien: [] }) }).then(r => r.json()));
    assert.equal(fout.code, 'beide_kanten');
    const r = await K.drieKeer(page, id, { spel: 'baccarat', motor: 'baccarat@1', inzet: 500, keuze: { bank: 500 }, betaal: 'auto', gezien: [] });
    await page.reload({ waitUntil: 'load' });
    await K.wachtSpel(page, KLAAR);
    await K.wachtFase(page, ['uitslag']);
    assert.equal((await K.spel(page)).ronde.ronde_id, r.ronde_id, 'dezelfde uitslag na verversen');
    assert.deepEqual(await page.$$eval('[data-hand="bank"] .kt', l => l.map(x => +x.getAttribute('data-id'))), r.zicht.bank);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('toetsenbord, knijpen en nooit feest bij uitbetaling ≤ inzet', async () => {
  const { staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 1440, pad: PAD });
  try {
    await K.wachtSpel(page, KLAAR);
    await page.evaluate(() => { OW.casino.voorkeur().snel = 1; });
    // knijpen: op 1× blijft de laatste kaart van jouw kant dicht tot je hem omdraait
    await page.keyboard.press('KeyB');
    await page.keyboard.press('Space');
    await page.waitForFunction(() => OW.casino.schil.huidig().spel._.knijpt(), null, { timeout: 20000 });
    assert.ok(await page.$('.kt.is-knijp.is-dicht'));
    await page.keyboard.press('Space');
    await K.wachtFase(page, ['uitslag']);
    await snel(page);
    for (let n = 0; n < 5; n++) {
      await page.waitForTimeout(1050);
      await page.keyboard.press('Digit' + (1 + (n % 3)));
      await page.keyboard.press(n % 2 ? 'KeyS' : 'KeyB');
      if (n === 3) { await page.keyboard.press('KeyG'); await page.keyboard.press('KeyZ'); }
      await page.keyboard.press('Space');
      await K.wachtFase(page, ['uitslag']);
      const r = (await K.spel(page)).ronde;
      assert.equal(r.zicht.keuze.gelijk, 0, 'Z haalde de fiche op Gelijk weg');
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
      await snel(page);
      await page.click('[data-vak="bank"]');
      await page.click(KLAAR);
      await K.wachtFase(page, ['uitslag']);
      for (const v of await K.raakvlakken(page)) assert.ok(v.b >= 44 && v.h >= 44, `${breed}: ${v.naam} ${Math.round(v.b)} × ${Math.round(v.h)}`);
      const st = await K.stil(page, 1500);
      assert.equal(st.raf, 0, 'geen rAF: ' + st.waar.join(' / ')); assert.equal(st.anim, '', 'geen lopende animatie');
      assert.ok(st.dom <= 150, `DOM ${st.dom}`);
      assert.equal(st.breed[0], st.breed[1], 'geen zijwaarts scrollen');
    } finally { await context.close(); }
  }
});

test('eindbeelden: delen, knijpen en uitslag op telefoon en computer', async () => {
  for (const breed of [390, 1440]) {
    const { staat } = await H.speler(browser);
    const { page, context } = await H.open(browser, staat, { breed, pad: PAD });
    const tmp = n => path.join(BEELD, `_bc-${breed}-${n}.png`);
    try {
      await K.wachtSpel(page, KLAAR);
      await page.evaluate(() => { const e = document.getElementById('opstartfout'); if (e) e.remove(); OW.casino.voorkeur().snel = 1; });
      await page.waitForTimeout(600);
      await page.click('[data-fiche]:nth-child(3)');
      await page.click('[data-vak="speler"]'); await page.click('[data-vak="speler"]');
      await page.click('[data-fiche]:nth-child(1)');
      await page.click('[data-vak="gelijk"]');
      await page.click(KLAAR);
      await page.waitForTimeout(400);
      await page.screenshot({ path: tmp(1) });
      await page.waitForFunction(() => OW.casino.schil.huidig().spel._.knijpt(), null, { timeout: 20000 });
      await page.waitForTimeout(200);
      await page.screenshot({ path: tmp(2) });
      await page.click('.kt.is-knijp');
      await K.wachtFase(page, ['uitslag']);
      await page.waitForTimeout(500);
      await page.screenshot({ path: tmp(3) });
    } finally { await context.close(); }
    await K.drieluik(browser, [tmp(1), tmp(2), tmp(3)], path.join(BEELD, `casino-baccarat-${breed}-nacht.png`), breed > 1000 ? 0.5 : 1);
  }
});
