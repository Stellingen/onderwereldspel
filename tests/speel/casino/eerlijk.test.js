'use strict';
// M4-06 in de browser: Eerlijk spel (ontwerp 07 v2 §4.2 en §4.3).
//  1. de zaden in gewone woorden: vingerafdruk van het serverzaad, jouw zaad, rondes, het volgende zaad
//  2. een ronde van het huidige zaad kan nog niet worden nagerekend (uitleg, geen fout)
//  3. nieuw eigen zaad: het oude serverzaad wordt openbaar en past bij de vingerafdruk
//  4. narekenen in de browser met dezelfde motor als de server: "Deze ronde klopt."; een vervalste uitbetaling klopt niet
//  5. Geschiedenis en Eerlijk spel staan in het ⋯-menu van de spelschil; schermafdruk casino-eerlijk-390-nacht.png
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const H = require('./casino-hulp');

const BEELD = path.join(__dirname, '..', '..', '..', 'docs', 'revamp', 'bouw', 'beeld');
let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); await H.sluit(); });

async function speel(page, lijst) {
  return page.evaluate(async lijst => {
    const C = OW.casino;
    await C.laad();
    const uit = [];
    for (const [spel, inzet, keuze] of lijst) {
      const r = await C.vraag('/api/casino/ronde', { ronde_id: OW.ulid(), spel, motor: C.motoren.HUIDIG[spel], inzet, keuze, betaal: 'auto',
        gezien: uit.length ? [[uit[uit.length - 1].ronde_id, uit[uit.length - 1].stappen]] : [] });
      uit.push(r);
    }
    return uit.map(r => ({ ronde_id: r.ronde_id, spel: r.spel, inzet: r.inzet, uit: r.uit, stappen: r.stappen }));
  }, lijst);
}
async function metStijl(page, sel) {
  for (let i = 0; i < 3; i++) {
    await page.waitForSelector(sel, { timeout: 20000 });
    const ok = await page.evaluate(() => { const k = document.querySelector('.cpag__kop'); return !!k && getComputedStyle(k).borderTopLeftRadius === '16px'; });
    if (ok) return;
    await page.reload({ waitUntil: 'load' });
  }
  throw new Error('casinostijl laadt niet');
}
const zonderMime = f => f.filter(x => !/MIME type/.test(x));

test('zaden, nieuw zaad en een ronde narekenen met dezelfde motor', async () => {
  const { staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/eerlijk' });
  try {
    await metStijl(page, '.ee-zaden');
    const rondes = await speel(page, [['roulette', 2000, { inzetten: [['rood', 1000], ['nummer:17', 1000]] }], ['kraslot', 500, {}], ['roulette', 500, { inzetten: [['dozijn:2', 500]] }]]);
    await page.evaluate(() => OW.ga('/game/casino/eerlijk'));
    await page.waitForSelector('[data-ee-ronde]');
    const z = await page.textContent('.ee-zaden');
    assert.match(z, /Vingerafdruk van het geheime serverzaad\s*[0-9a-f]{64}/);
    assert.match(z, /Rondes met dit zaad\s*3/);
    // ronde van het huidige zaad: nog niet na te rekenen, met uitleg
    await page.click(`[data-ee-ronde="${rondes[0].ronde_id}"]`);
    await page.waitForFunction(() => /hoort bij je huidige zaad/.test(document.querySelector('[data-ee-uitslag]').textContent));
    // nieuw zaad (eigen tekst), alleen met het toetsenbord
    await page.fill('#ee-klant', 'mijn_eigen-zaad1');
    await page.focus('#ee-klant');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.ee-onthuld');
    assert.match(await page.textContent('.ee-onthuld'), /past bij de vingerafdruk/);
    assert.match(await page.textContent('.ee-onthuld'), /3 rondes/);
    // de gekozen ronde wordt nu vanzelf nagerekend
    await page.waitForSelector('.ee-uitslag.is-ok', { timeout: 15000 });
    assert.match(await page.textContent('.ee-uitslag'), /Deze ronde klopt\./);
    for (const r of rondes.slice(1)) {
      await page.click(`[data-ee-ronde="${r.ronde_id}"]`);
      await page.waitForFunction(id => { const u = document.querySelector('.ee-uitslag'); return u && u.classList.contains('is-ok') && u.textContent.includes(id); }, r.ronde_id, { timeout: 15000 });
    }
    // een vervalste uitbetaling klopt niet (zelfde rekenwerk, ander bedrag)
    const vals = await page.evaluate(async id => {
      const c = await OW.casino.haal('/api/casino/controle/' + id);
      const goed = OW.casino.eerlijk.reken(c);
      const fout = OW.casino.eerlijk.reken(Object.assign({}, c, { uit: c.uit + 100 }));
      const zaad = OW.casino.eerlijk.reken(Object.assign({}, c, { server_zaad: c.server_zaad.replace(/^./, x => (x === '0' ? '1' : '0')) }));
      return [goed.klopt, fout.klopt, zaad.hashOk];
    }, rondes[1].ronde_id);
    assert.deepEqual(vals, [true, false, false]);
    // ongeldig zaad: gewone uitleg, geen verzoek
    await page.fill('#ee-klant', 'met spatie');
    await page.click('[data-ee-nieuw] [type="submit"]');
    assert.match(await page.textContent('[data-ee-hulp]'), /Geen spaties/);
    const [sw, iw] = await H.geenZijwaarts(page);
    assert.ok(sw <= iw, `390: ${sw} > ${iw}`);
    assert.deepEqual(zonderMime(fouten), []);
  } finally { await context.close(); }
});

test('Geschiedenis en Eerlijk spel in het ⋯-menu van een spel; Controleer vanuit de geschiedenis', async () => {
  const { staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 1440, pad: '/game/casino/roulette' });
  try {
    await H.wachtSpel(page);
    await page.click('[data-cs="meer"]');
    await page.waitForSelector('dialog[open] [data-cs-extra]');
    const t = await page.textContent('dialog[open]');
    assert.match(t, /Geschiedenis/);
    assert.match(t, /Eerlijk spel/);
    await page.click('dialog[open] a[href="/game/casino/eerlijk"]');
    await page.waitForSelector('.ee-zaden');
    assert.equal(await page.locator('dialog[open]').count(), 0, 'het venster is dicht');
    const [sw, iw] = await H.geenZijwaarts(page);
    assert.ok(sw <= iw, `1440: ${sw} > ${iw}`);
    // Controleer in de geschiedenis opent Eerlijk spel met die ronde
    const [r] = await speel(page, [['roulette', 1000, { inzetten: [['zwart', 1000]] }]]);
    await page.evaluate(() => OW.ga('/game/casino/stats'));
    await page.click(`[data-st-ronde="${r.ronde_id}"]`);
    await page.click(`[data-controleer="${r.ronde_id}"]`);
    await page.waitForFunction(id => { const u = document.querySelector('[data-ee-uitslag]'); return u && /huidige zaad/.test(u.textContent) && document.querySelector('.ee-ronde.is-gekozen[data-ee-ronde="' + id + '"]'); }, r.ronde_id, { timeout: 15000 });
    assert.deepEqual(zonderMime(fouten), []);
  } finally { await context.close(); }
});

test('schermafdruk Eerlijk spel op 390 in Nacht', async () => {
  const { staat } = await H.speler(browser);
  const { page, context } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/eerlijk' });
  try {
    await metStijl(page, '.ee-zaden');
    const r = await speel(page, [['roulette', 2000, { inzetten: [['rood', 2000]] }], ['kraslot', 500, {}]]);
    await page.evaluate(() => OW.ga('/game/casino/eerlijk'));
    await page.waitForSelector('[data-ee-ronde]');
    await page.click('[data-ee-nieuw] [type="submit"]');
    await page.waitForSelector('.ee-onthuld');
    await page.click(`[data-ee-ronde="${r[0].ronde_id}"]`);
    await page.waitForSelector('.ee-uitslag.is-ok');
    await page.evaluate(() => scrollTo(0, document.querySelector('#ee-r-t').getBoundingClientRect().top + scrollY - 120));
    await page.evaluate(() => { for (const m of document.querySelectorAll('.melding')) m.remove(); });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(BEELD, 'casino-eerlijk-390-nacht.png') });
  } finally { await context.close(); }
});
