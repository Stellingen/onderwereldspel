'use strict';
// M4-04 in de browser: de lobby van het casino (ontwerp 07 v2 §3.1, advies 07-casino/06 §3.1 tot §3.6).
//  1. een eigen beeld per spel (12 verschillende covers, elk ≤ 8 KB, geen extern beeld); Jouw spellen boven de vouw op 390 px
//  2. filters Alles · Slots · Snel · Tafels, ook met de pijltjes; "i" opent Zo werkt het met terugbetaling en uitleg
//  3. favoriet met de toets F (bewaard op de server); de spelgeldregel staat in beeld
//  4. eerste bezoek: de uitleg met "Naar het casino" en "Liever niet"; daarna de lobby
//  5. geen zijwaarts scrollen op 390 en 1440 px in Nacht en Dag, geen fout van het casino in de console
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const H = require('./casino-hulp');

let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); await H.sluit(); });

test('een eigen beeld per spel, klein genoeg, en Jouw spellen boven de vouw', async () => {
  const { staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390 });
  try {
    await H.wachtLobby(page);
    const c = await page.evaluate(() => {
      const ids = OW.casino.covers.ids;
      return ids.map(id => ({ id, svg: OW.casino.covers.svg(id) }));
    });
    assert.equal(c.length, 12);
    const uniek = new Set(c.map(x => x.svg));
    assert.equal(uniek.size, 12, 'elk spel een eigen beeld');
    for (const x of c) {
      assert.ok(Buffer.byteLength(x.svg) <= 8192, `${x.id}: ${Buffer.byteLength(x.svg)} bytes`);
      assert.ok(!/href="http|<image|filter=|feGaussian/.test(x.svg), `${x.id}: geen extern beeld of filter`);
    }
    const strook = await page.locator('.lobby__jouw').boundingBox();
    assert.ok(strook.y + strook.height <= 844 - 64, 'Jouw spellen staat boven de tabbalk zonder scrollen');
    assert.match(await page.textContent('.lobby__sfeer'), /Spelgeld · 18\+ · Je kunt hier geen echt geld inzetten, winnen of opnemen\./);
    assert.ok(await page.locator('.tegel').count() >= 11, 'alle spellen staan erin');
    assert.match(await page.textContent('.tegel[data-k="roulette"]'), /97,3% terug/);
    assert.equal(await page.locator('.tegel [aria-disabled="true"]').count(), 0, 'alle twaalf speelbaar, geen Binnenkort');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('filters en Zo werkt het, ook met het toetsenbord', async () => {
  const { staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 1440 });
  try {
    await H.wachtLobby(page);
    await page.click('[data-groepkeus="tafels"]');
    let groepen = await page.$$eval('.lobby__raster .tegel', l => l.map(x => x.getAttribute('data-groep')));
    assert.ok(groepen.length >= 4 && groepen.every(g => g === 'tafels'), groepen.join());
    await page.focus('[data-groepkeus="tafels"]');
    await page.keyboard.press('ArrowLeft');
    groepen = await page.$$eval('.lobby__raster .tegel', l => l.map(x => x.getAttribute('data-groep')));
    assert.ok(groepen.every(g => g === 'snel'), 'pijltje naar links: Snel');
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-groepkeus')), 'snel');
    await page.click('[data-groepkeus="alles"]');
    // Zo werkt het via "i", met het toetsenbord
    await page.focus('.tegel__info[data-uitleg="roulette"]');
    await page.keyboard.press('Enter');
    await page.waitForSelector('dialog[open] .uitleg');
    const tekst = await page.textContent('dialog[open]');
    assert.match(tekst, /Zo werkt Roulette/);
    assert.match(tekst, /97,3%: van elke € 100 inzet krijg je op lange termijn gemiddeld € 97 terug/);
    assert.match(tekst, /openovergokken\.nl/);
    await page.keyboard.press('Escape');
    await page.waitForSelector('dialog[open]', { state: 'detached' }).catch(() => {});
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('favoriet met de toets F wordt op de server bewaard', async () => {
  const { id, staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 1440 });
  try {
    await H.wachtLobby(page);
    await page.focus('.tegel__link[data-spel="blackjack"]');
    await page.keyboard.press('KeyF');
    await page.waitForSelector('.tegel.is-fav[data-k="blackjack"]');
    const r = await H.dbNu().q('SELECT favorieten FROM casino_speler WHERE account_id = ?', [id]);
    const fav = typeof r[0].favorieten === 'string' ? JSON.parse(r[0].favorieten) : r[0].favorieten;
    assert.deepEqual(fav, ['blackjack']);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('eerste bezoek: uitleg met twee knoppen, daarna de lobby', async () => {
  const { id, staat } = await H.speler(browser, { bevestigd: false });
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390 });
  try {
    await page.waitForSelector('[data-lobby-bevestig]');
    const tekst = await page.textContent('.vg-ingang');   // het scherm komt nu uit grenzen.js (M4-05)
    assert.match(tekst, /Het casino is voor 18 jaar en ouder\. Je speelt met spelgeld\./);
    assert.match(tekst, /Liever niet/);
    await page.tap('[data-lobby-bevestig]');
    await H.wachtLobby(page);
    const r = await H.dbNu().q('SELECT bevestigd_op FROM casino_speler WHERE account_id = ?', [id]);
    assert.ok(r[0].bevestigd_op, 'bevestigd op de server');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('geen zijwaarts scrollen in Nacht en Dag op 390 en 1440 px, lobby en roulette', async () => {
  const { staat } = await H.speler(browser);
  for (const breed of [390, 1440]) for (const thema of ['nacht', 'dag']) for (const pad of ['/game/casino', '/game/casino/roulette']) {
    const { page, context, fouten } = await H.open(browser, staat, { breed, thema, pad });
    try {
      if (pad === '/game/casino') await H.wachtLobby(page); else await H.wachtSpel(page);
      await page.waitForTimeout(300);
      const [sw, iw] = await H.geenZijwaarts(page);
      assert.equal(sw, iw, `${pad} ${breed} ${thema}: geen zijwaarts scrollen`);
      if (pad !== '/game/casino') {
        const n = await page.evaluate(() => document.querySelectorAll('.cspel *').length);
        assert.ok(n <= 150, `DOM in het spelscherm ${n}`);
      }
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  }
});
