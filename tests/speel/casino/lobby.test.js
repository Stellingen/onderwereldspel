'use strict';
// M4-04 in de browser: de lobby van het casino (ontwerp 07 v2 §3.1, advies 07-casino/06 §3.1 tot §3.6).
//  1. een eigen beeld per spel (12 verschillende covers, elk ≤ 8 KB, geen extern beeld); Jouw spellen boven de vouw op 390 px
//  2. filters Alles · Slots · Snel · Tafels, ook met de pijltjes; "i" opent Zo werkt het met terugbetaling en uitleg
//  3. favoriet met de toets F (bewaard op de server); de spelgeldregel staat in beeld
//  4. eerste bezoek: drie korte regels en één knop "Naar binnen"; daarna (ook na opnieuw laden) meteen de lobby
//  5. geen zijwaarts scrollen op 390 en 1440 px in Nacht en Dag, geen fout van het casino in de console
//  6. eenvoudronde (19 december): kop CASINO in de kleur van de plek, speelsaldo groot, geen sfeerbeeld boven --sfeer-max,
//     hooguit 14 getallen (C1: kaart en labels) in beeld op 390 × 844; vanaf de tab Casino in 2 tikken in een spel; Over het casino met vier
//     delen, Je grenzen 2 tikken vanaf de lobby; geen onderdelen (subtabs) meer bij Casino; te lage rang: één scherm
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
    assert.match(await page.textContent('.lobby .plekkop'), /Spelgeld · 18\+ · Je kunt hier geen echt geld inzetten, winnen of opnemen\./);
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

test('eerste bezoek: drie korte regels en één knop, daarna altijd meteen de lobby', async () => {
  const { id, staat } = await H.speler(browser, { bevestigd: false });
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390 });
  try {
    await page.waitForSelector('[data-lobby-bevestig]');
    const tekst = await page.textContent('.vg-ingang');   // het scherm komt uit grenzen.js
    assert.match(tekst, /Je speelt met spelgeld\./);
    assert.equal(await page.locator('.vg-ingang .vg-punten > li').count(), 3, 'drie regels');
    assert.equal(await page.locator('.vg-ingang a, .vg-ingang button').count(), 1, 'één knop');
    assert.match(await page.textContent('[data-lobby-bevestig]'), /Naar binnen/);
    const hoog = await page.evaluate(() => document.querySelector('.vg-ingang').getBoundingClientRect().bottom);
    assert.ok(hoog <= 844 - 64, `past op één scherm boven de tabbalk (${Math.round(hoog)} px)`);
    await page.tap('[data-lobby-bevestig]');
    await H.wachtLobby(page);
    const r = await H.dbNu().q('SELECT bevestigd_op FROM casino_speler WHERE account_id = ?', [id]);
    assert.ok(r[0].bevestigd_op, 'bevestigd op de server');
    // terugkomen: geen welkom meer
    await page.reload({ waitUntil: 'load' });
    await H.wachtLobby(page);
    assert.equal(await page.locator('.vg-ingang').count(), 0);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

// getallen in beeld (zoals in oud-tegen-nieuw.md): bedragen, percentages, tijden en tellers in het venster
const getallenInBeeld = page => page.evaluate(() => {
  const uit = [];
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let t;
  while ((t = tw.nextNode())) {
    const el = t.parentElement;
    if (!el || el.closest('.vh,[hidden],script,style,svg') || !/\d/.test(t.textContent)) continue;
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    if (!r.width || !r.height || r.bottom <= 0 || r.top >= innerHeight || s.visibility === 'hidden') continue;
    uit.push(...(t.textContent.match(/\d[\d.,:]*/g) || []));
  }
  return uit;
});

// C1 (19 december): de eigenaar wil de casinokaart onder het speelsaldo en labels op de banners (Tot € 50.000); dat zijn
// twee getallen meer dan in de eenvoudronde, dus hooguit 14
test('lobby: kop CASINO, speelsaldo groot, hooguit 14 getallen, kaart onder het saldo, en in 2 tikken in een spel', async () => {
  const { staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game' });
  try {
    // tik 1: de tab Casino opent meteen de lobby
    await page.tap('#tabbalk a[data-plek="casino"]');
    await H.wachtLobby(page);
    const kop = await page.evaluate(() => {
      const h1 = document.querySelector('.lobby .plekkop h1');
      return { tekst: getComputedStyle(h1).textTransform, kleur: getComputedStyle(h1).color, deel: getComputedStyle(document.body).getPropertyValue('--deel').trim(),
        saldo: document.querySelector('.lobby__saldo-getal').textContent, saldoBoven: document.querySelector('.lobby__saldo').getBoundingClientRect().top,
        jouw: document.querySelector('.lobby__jouw').getBoundingClientRect().top,
        beelden: [...document.querySelectorAll('#pagina img')].filter(i => !i.closest('.tegel,.jouw')).map(i => i.getBoundingClientRect().height),
        max: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sfeer-max')) || 120 };
    });
    assert.equal(kop.tekst, 'uppercase');
    const kleurDeel = await page.evaluate(d => { const x = document.createElement('i'); x.style.color = d; document.body.append(x); const k = getComputedStyle(x).color; x.remove(); return k; }, kop.deel);
    assert.equal(kop.kleur, kleurDeel, 'kop in de kleur van de plek');
    const verwacht = await page.evaluate(() => (+T.tegoed.bank || 0) + (+T.tegoed.zwart || 0));
    assert.ok(verwacht >= 3340000, 'bank en zwart van de testspeler');
    assert.equal(kop.saldo.replace(/\D/g, ''), String(Math.floor(verwacht / 100)), 'speelsaldo: bank en contant samen');
    assert.ok(kop.saldoBoven < kop.jouw, 'saldo boven Jouw spellen');
    assert.ok(kop.beelden.every(x => x <= kop.max), 'geen sfeerbeeld boven --sfeer-max: ' + kop.beelden);
    const getallen = await getallenInBeeld(page);
    assert.ok(getallen.length <= 14, `hooguit 14 getallen in beeld: ${getallen.length} (${getallen.join(' | ')})`);
    assert.match(await page.textContent('.lobby__kaart'), /Casinokaart\s*Basis/);
    // slotblik S6: het label is je eigen hoogste inzet (rang, kaart, lidmaatschap), niet het plafond van Zwart
    const maxSb = await page.evaluate(() => OW.casino.speler.limieten.maxInzet.suikerbaron);
    assert.ok(maxSb >= 5000 && maxSb < 5000000, 'hoogste inzet volgens rang: ' + maxSb);
    const lbl = (await page.textContent('.tegel[data-k="suikerbaron"] .tegel__labels')).replace(/\s+/g, ' ');
    assert.equal((lbl.match(/Jouw max €\s?([\d.]+)/) || [])[1].replace(/\./g, ''), String(maxSb / 100), lbl);
    assert.match(await page.textContent('.tegel[data-k="suikerbaron"] .tegel__labels'), /Bonus kopen\s*Ante\s*Jouw max/);
    assert.equal(await page.locator('.tabs--plek:visible').count(), 0, 'geen subtabs bij Casino');
    // tik 2: een spel uit Jouw spellen staat er meteen
    await page.locator('.jouw__spel, .jouw__kaart').first().tap();
    await page.waitForFunction(() => OW.casino.schil.huidig() && OW.casino.schil.huidig().spel, null, { timeout: 15000 });
    assert.match(await page.evaluate(() => location.pathname), /^\/game\/casino\/[a-z]+$/);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('Over het casino: vier delen in één blad, Je grenzen in 2 tikken vanaf de lobby', async () => {
  const { staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390 });
  try {
    await H.wachtLobby(page);
    await page.tap('[data-lobby-over]');
    await page.waitForSelector('dialog[open] .casino-over__delen');
    const delen = await page.$$eval('dialog[open] .casino-over__delen a', l => l.map(a => [a.getAttribute('href'), a.querySelector('.rij__titel').textContent]));
    assert.deepEqual(delen, [['/game/casino/kaart', 'Casinokaart'], ['/game/casino/grenzen', 'Je grenzen'], ['/game/casino/eerlijk', 'Eerlijk spel'], ['/game/casino/stats', 'Statistieken']]);
    assert.match(await page.textContent('dialog[open]'), /openovergokken\.nl/);
    await page.tap('dialog[open] a[href="/game/casino/grenzen"]');
    await page.waitForSelector('[data-vg-wijzig="verlies"]', { timeout: 15000 });
    assert.equal(await page.locator('dialog[open]').count(), 0, 'het blad is dicht');
    // terug naar de spellen vanaf een deel
    await page.tap('.cpag__nav a[href="/game/casino"]');
    await H.wachtLobby(page);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('te lage rang: één scherm met wat je nodig hebt en een knop naar Misdaden', async () => {
  const { staat } = await H.speler(browser, { rang: 1, bevestigd: false });
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390 });
  try {
    await page.waitForSelector('#pagina .leeg__titel');
    const t = (await page.textContent('#pagina')).replace(/\u00a0/g, ' ');
    assert.match(t, /Open vanaf Loopjongen/);
    assert.match(t, /Je hebt nog 160 XP nodig/);
    assert.equal(await page.locator('.vg-ingang').count(), 0, 'geen welkom');
    assert.equal(await page.locator('#pagina a, #pagina button').count(), 1, 'één knop');
    await page.tap('#pagina a[href="/game/straat/klussen"]');
    await page.waitForFunction(() => location.pathname === '/game/straat/klussen');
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
