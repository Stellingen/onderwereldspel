'use strict';
// M4-07 in de browser: Mijn kaart en uitdagingen (ontwerp 07 v2 §3.3, §3.4 en §6).
//  1. de kaart toont het niveau en de inzet van de server (C1: de kaart stijgt met wat je inzette), de volgende drempel en
//     wat elk niveau geeft: de hoogste inzet per ronde, tot € 50.000 (geen geld, geen kansen)
//  2. de stempelkaart van het rad: stempels % 7, de zevende is het kraslot
//  3. uitdagingen: drie per dag, voor iedereen dezelfde, elk in een ander spel, hooguit 20 rondes, nooit een eis op winst,
//     inzet of tijd; voortgang uit je rondes van vandaag; beloning voor iedereen gelijk
//  4. geen zijwaarts scrollen op 390 en 1440; schermafdruk casino-kaart-390-nacht.png
//  5. eenvoudronde: geen subtabs, de rij onder de kop leidt naar de spellen en de vier delen van Over het casino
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
    return uit.length;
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

test('kaart, inzet, stempels en wat elk niveau geeft', async () => {
  const { staat, id } = await H.speler(browser);
  // € 420.000 ingezet: Zilver (vanaf € 150.000), op weg naar Goud (€ 750.000)
  await H.dbNu().q('UPDATE casino_speler SET punten = 700, kaart = 2, kaart_stand = 42000000, stempels = 10 WHERE account_id = ?', [id]);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/kaart' });
  try {
    await metStijl(page, '.ck-kaart');
    assert.match(await page.getAttribute('.ck-kaart', 'aria-label'), /Zilver, tot €\s1\.000 per draai/);
    assert.ok(await page.evaluate(() => document.querySelector('.ck-kaart').classList.contains('ck-kaart--2')));
    // de trap schaalt met je rang (hertest P1): op rang 10 is Goud € 750.000 × 2,4 = € 1.800.000
    assert.match(await page.textContent('.ck-stand'), /€\s420\.000\s*van €\s1\.800\.000 ingezet voor Goud/);
    assert.match(await page.textContent('.ck-stand'), /Nog €\s1\.380\.000 inzetten, dan mag je tot €\s5\.000 per draai/);
    assert.equal(await page.locator('.ck-stempel.is-vol').count(), 3, '10 stempels: 3 op de kaart');
    assert.equal(await page.locator('.ck-niveau').count(), 6);
    // eenvoudronde: geen subtabs meer; de vier delen van Over het casino (en de spellen) staan in de rij onder de kop
    assert.equal(await page.locator('.tabs--plek:visible').count(), 0, 'geen subtabs bij Casino');
    assert.deepEqual(await page.$$eval('.cpag__nav a', l => l.map(a => a.textContent.trim())), ['Spellen', 'Casinokaart', 'Je grenzen', 'Eerlijk spel', 'Statistieken']);
    assert.equal(await page.textContent('.cpag__nav a[aria-current="page"]'), 'Casinokaart');
    assert.equal(await page.locator('.ck-niveau.is-binnen').count(), 3);
    const t = await page.textContent('#pagina');
    assert.match(t, /nooit meer dan €\s50\.000 per ronde/);
    assert.match(t, /geen geld terug en verandert niets aan je kansen/);
    assert.match(await page.textContent('.ck-niveau.is-nu'), /Slots en snel spel tot €\s1\.000 per ronde/);
    assert.ok(!/—|cashback|level|claim/i.test(t));
    const [sw, iw] = await H.geenZijwaarts(page);
    assert.ok(sw <= iw, `390: ${sw} > ${iw}`);
    assert.deepEqual(zonderMime(fouten), []);
  } finally { await context.close(); }
});

test('uitdagingen: gelijk voor iedereen, afwisseling, nooit een eis op winst, inzet of tijd', async () => {
  const { staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 1440, pad: '/game/casino/kaart' });
  try {
    await metStijl(page, '.ck-uitdaging');
    const lijst = await page.evaluate(() => {
      const U = OW.casino.uitdagingen;
      const alle = id => true;
      const dagen = [];
      for (let i = 0; i < 60; i++) { const d = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10); dagen.push(U.kies(d, alle).map(u => u.id + '|' + (u.spel || 'mix'))); }
      return { LIJST: U.LIJST.map(u => ({ id: u.id, tekst: u.tekst, doel: u.doel, spel: u.spel })), dagen, twee: [U.kies('2027-03-03', alle).map(u => u.id), U.kies('2027-03-03', alle).map(u => u.id)], beloning: U.BELONING };
    });
    assert.deepEqual(lijst.twee[0], lijst.twee[1], 'zelfde dag, zelfde uitdagingen');
    assert.ok(lijst.LIJST.length >= 20);
    for (const u of lijst.LIJST) {
      assert.ok(u.doel <= 20, u.id);
      assert.ok(!/win|verlies|inzet van|minstens €|hoger in|uur|minuten/i.test(u.tekst), 'geen eis op winst, inzet of tijd: ' + u.tekst);
    }
    for (const d of lijst.dagen) {
      assert.equal(d.length, 3);
      assert.equal(new Set(d.map(x => x.split('|')[1])).size, 3, 'drie verschillende spellen');
    }
    assert.equal(new Set(lijst.dagen.map(d => d.join())).size > 30, true, 'wisselt per dag');
    assert.deepEqual(lijst.beloning, { punten: 20, kraslot: true, tekst: '20 punten en een gratis kraslot' });
    // voortgang uit de rondes van vandaag (alleen spellen die er zijn)
    const vandaag = await page.evaluate(() => OW.casino.uitdagingen.vandaag());
    assert.equal(vandaag.length, 3);
    const rl = vandaag.find(u => u.spel === 'roulette');
    if (rl) {
      await speel(page, [['roulette', 100, { inzetten: [['rood', 100]] }], ['roulette', 100, { inzetten: [['zwart', 100]] }]]);
      const na = await page.evaluate(() => OW.casino.uitdagingen.vandaag());
      assert.equal(na.find(u => u.spel === 'roulette').stand, Math.min(rl.doel, rl.stand + 2), 'elke inzet telt, ook de kleinste');
    }
    const [sw, iw] = await H.geenZijwaarts(page);
    assert.ok(sw <= iw, `1440: ${sw} > ${iw}`);
    assert.deepEqual(zonderMime(fouten), []);
  } finally { await context.close(); }
});

test('schermafdruk Kaart op 390 in Nacht', async () => {
  const { staat, id } = await H.speler(browser);
  await H.dbNu().q('UPDATE casino_speler SET punten = 1240, kaart = 2, stempels = 4 WHERE account_id = ?', [id]);
  const { page, context } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/kaart' });
  try {
    await metStijl(page, '.ck-uitdaging');
    await speel(page, [['roulette', 500, { inzetten: [['rood', 500]] }], ['roulette', 500, { inzetten: [['rood', 500]] }], ['kraslot', 500, {}], ['roulette', 1000, { inzetten: [['even', 1000]] }]]);
    await page.evaluate(() => OW.ga('/game/casino/kaart'));
    await page.waitForFunction(() => { const u = document.querySelector('.ck-uitdagingen'); return u && !/…/.test(u.textContent); });
    await page.evaluate(() => { for (const m of document.querySelectorAll('.melding')) m.remove(); scrollTo(0, 0); });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(BEELD, 'casino-kaart-390-nacht.png') });
  } finally { await context.close(); }
});
