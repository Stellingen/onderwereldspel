'use strict';
// M4-05 in de browser: verantwoord spelen (ontwerp 07 v2 §7).
//  1. eerste bezoek: eerlijke uitleg met de echte terugbetaling per spel; "Naar het casino" opent de lobby
//  2. grenzen: strenger gaat meteen in, ruimer pas na 24 uur; de server weigert een ronde boven je eigen inzetgrens
//  3. pauze en voor altijd uit: na bevestigen dicht, de server weigert rondes; uitzetten vraagt een vinkje
//  4. onder de 18: geen casino in het menu, elke casinopagina een nette weigering, de server 403
//  5. herinnering na de speeltijd met het netto deze sessie, Stoppen en Doorgaan
//  6. geen zijwaarts scrollen op 390 en 1440 px, alles met het toetsenbord; schermafdruk casino-grenzen-390-nacht.png
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const H = require('./casino-hulp');

const BEELD = path.join(__dirname, '..', '..', '..', 'docs', 'revamp', 'bouw', 'beeld');
let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); await H.sluit(); });

const wachtKop = (page, tekst) => page.waitForFunction(t => { const h = document.querySelector('#pagina h1'); return h && h.textContent.includes(t); }, tekst, { timeout: 15000 });
const ronde = (page, spel, inzet, keuze) => page.evaluate(async ([spel, inzet, keuze]) => {
  try {
    return await OW.casino.vraag('/api/casino/ronde', { ronde_id: OW.ulid(), spel, motor: OW.casino.motoren.HUIDIG[spel], inzet, keuze, betaal: 'auto', gezien: [] });
  } catch (e) { return { fout: e.code }; }
}, [spel, inzet, keuze]);
const speler = page => page.evaluate(() => OW.casino.haal('/api/casino/speler'));
// de casinostijl kan tijdens de bouw een andere hash krijgen (andere bouwers wijzigen css): dan één keer opnieuw laden
async function metStijl(page, sel) {
  for (let i = 0; i < 3; i++) {
    await page.waitForSelector(sel, { timeout: 15000 });
    const ok = await page.evaluate(() => { const k = document.querySelector('.cpag__kop'); return !!k && getComputedStyle(k).borderTopLeftRadius === '16px'; });
    if (ok) return;
    await page.reload({ waitUntil: 'load' });
  }
  throw new Error('casinostijl laadt niet');
}

test('eerste bezoek: eerlijke uitleg met de echte percentages, daarna de lobby', async () => {
  const { staat } = await H.speler(browser, { bevestigd: false });
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390 });
  try {
    await page.waitForSelector('.vg-ingang');
    const t = (await page.textContent('.vg-ingang')).replace(/\u00a0/g, ' ');
    for (const z of ['18 jaar en ouder', 'spelgeld', 'niet uitbetalen', 'Het huis wint op de lange duur', 'Blackjack', '€ 99,58', 'Krasloten', '€ 95', 'openovergokken.nl'])
      assert.ok(t.includes(z), z);
    assert.ok(!/—|–/.test(t), 'geen gedachtestreepjes');
    const knop = page.locator('[data-lobby-bevestig]');
    const doos = await knop.boundingBox();
    assert.ok(doos.height >= 44, 'raakvlak');
    await knop.focus();
    await page.keyboard.press('Enter');
    await H.wachtLobby(page);
    assert.equal((await speler(page)).bevestigd, true);
    assert.deepEqual(fouten.filter(f => !/MIME type/.test(f)), []);
  } finally { await context.close(); }
});

test('grenzen: strenger meteen, ruimer na 24 uur, en de server dwingt ze af', async () => {
  const { staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/grenzen' });
  try {
    await page.waitForSelector('[data-vg-wijzig="inzet"]');
    // inzet per ronde: € 5 (strenger dan geen grens) gaat meteen in
    await page.click('[data-vg-wijzig="inzet"]');
    await page.waitForSelector('dialog[open] #vg-eigen');
    await page.fill('#vg-eigen', '5');
    assert.match(await page.textContent('[data-vg-gevolg]'), /meteen/);
    await page.click('dialog[open] [data-knop="1"]');
    await page.waitForFunction(() => !document.querySelector('dialog[open]'));
    let sp = await speler(page);
    assert.equal(sp.grenzen.nu.inzet, 500);
    assert.match(await page.textContent('.vg-grenzen'), /€\s5/);
    // de server weigert een ronde boven de eigen grens en schrijft niets af
    const r = await ronde(page, 'roulette', 1000, { inzetten: [['rood', 1000]] });
    assert.equal(r.fout, 'limiet');
    // ruimer (€ 10): wacht 24 uur, met de datum in beeld
    await page.click('[data-vg-wijzig="inzet"]');
    await page.waitForSelector('dialog[open] #vg-eigen');
    await page.fill('#vg-eigen', '10');
    assert.match(await page.textContent('[data-vg-gevolg]'), /24 uur/);
    await page.click('dialog[open] [data-knop="1"]');
    await page.waitForSelector('.vg-wacht');
    sp = await speler(page);
    assert.equal(sp.grenzen.nu.inzet, 500, 'nog de oude grens');
    assert.equal(sp.grenzen.wacht.waarden.inzet, 1000);
    assert.ok(sp.grenzen.wacht.vanaf - Date.now() > 23.9 * 3600000);
    // verlies per dag met een snelkeuze, alleen met het toetsenbord
    await page.focus('[data-vg-wijzig="verlies"]');
    await page.keyboard.press('Enter');
    await page.waitForSelector('dialog[open] .vg-optie');
    await page.focus('dialog[open] .vg-optie');
    await page.keyboard.press('Space');
    await page.focus('dialog[open] [data-knop="1"]');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => !document.querySelector('dialog[open]'));
    sp = await speler(page);
    assert.ok(sp.grenzen.nu.verlies < sp.limieten.eigenVerliesStandaard, 'strengere verliesgrens staat');
    // geen zijwaarts scrollen op 390 en 1440
    const [sw, iw] = await H.geenZijwaarts(page);
    assert.ok(sw <= iw, `390: ${sw} > ${iw}`);
    for (const b of await page.$$('.cpag button, .cpag a')) {
      const d = await b.boundingBox();
      if (d && d.width > 0) assert.ok(d.height >= 43.5, 'raakvlak ' + (await b.textContent()).trim());
    }
    assert.deepEqual(fouten.filter(f => !/MIME type/.test(f)), []);
  } finally { await context.close(); }
});

test('pauze en voor altijd uit: bevestigen, dicht, en de server weigert', async () => {
  const { staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 1440, pad: '/game/casino/grenzen' });
  try {
    await page.waitForSelector('[data-vg-pauze="1u"]');
    const [sw, iw] = await H.geenZijwaarts(page);
    assert.ok(sw <= iw, `1440: ${sw} > ${iw}`);
    await page.click('[data-vg-pauze="1u"]');
    await page.waitForSelector('dialog[open]');
    assert.match(await page.textContent('dialog[open]'), /Eerder openen kan niet/);
    await page.click('dialog[open] [data-knop="1"]');
    await page.waitForSelector('.vg-status');
    const sp = await speler(page);
    assert.ok(sp.pauze_tot - Date.now() > 59 * 60000);
    assert.equal((await ronde(page, 'roulette', 100, { inzetten: [['rood', 100]] })).fout, 'pauze');
    await page.evaluate(() => OW.ga('/game/casino'));
    await page.waitForSelector('.vg-dicht');
    assert.match(await page.textContent('.vg-dicht'), /Je casino is dicht tot .*\d\d:\d\d\. Eerder openen kan niet/);
    // voor altijd uit: zonder vinkje gebeurt niets
    await page.evaluate(() => OW.ga('/game/casino/grenzen'));
    await page.click('[data-vg-uit]');
    await page.waitForSelector('dialog[open] [data-vg-zeker]');
    await page.click('dialog[open] [data-knop="1"]');
    assert.equal(await page.isVisible('[data-vg-zeker-fout]'), true);
    assert.equal((await speler(page)).uit, false);
    await page.check('dialog[open] [data-vg-zeker]');
    await page.click('dialog[open] [data-knop="1"]');
    await page.waitForSelector('.vg-status--uit');
    assert.equal((await speler(page)).uit, true);
    assert.equal((await ronde(page, 'roulette', 100, { inzetten: [['rood', 100]] })).fout, 'uit');
    assert.match(await page.textContent('.vg-uit'), /minstens 7 dagen/);
    assert.deepEqual(fouten.filter(f => !/MIME type/.test(f)), []);
  } finally { await context.close(); }
});

test('onder de 18: geen casino in het menu en overal een nette weigering', async () => {
  const jaar = new Date().getFullYear() - 17;
  const { staat } = await H.speler(browser, { jaar, bevestigd: false });
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/grenzen' });
  try {
    await page.waitForSelector('.leeg__titel');
    assert.match(await page.textContent('#pagina'), /18 jaar en ouder/);
    assert.equal(await page.locator('a[data-plek="casino"]').count(), 0, 'niet in het menu');
    for (const p of ['/game/casino/stats', '/game/casino/eerlijk', '/game/casino/kaart']) {
      await page.evaluate(x => OW.ga(x), p);
      await page.waitForSelector('.leeg__titel');
      assert.match(await page.textContent('#pagina'), /18 jaar en ouder/, p);
    }
    const st = await page.evaluate(async () => (await fetch('/api/casino/speler')).status);
    assert.equal(st, 403);
    assert.deepEqual(fouten.filter(f => !/MIME type/.test(f)), []);
  } finally { await context.close(); }
});

test('herinnering na de speeltijd met je netto deze sessie', async () => {
  const { staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/grenzen' });
  try {
    await page.waitForSelector('[data-vg-wijzig]');
    await page.evaluate(() => {
      const t = Date.now();
      sessionStorage.setItem('ow_casino_sessie', JSON.stringify({ netto: -124000, rondes: 30 }));
      sessionStorage.setItem('ow_casino_tijd', JSON.stringify({ begin: t - 60 * 60000, volgende: t - 1000, twee: false, weg: null }));
      OW.casino.grenzen.herinnering.plan();
    });
    await page.waitForSelector('dialog[open].vg-herinnering', { timeout: 5000 });
    const t = await page.textContent('dialog[open]');
    assert.match(t, /Je speelt nu 1 uur/);
    assert.match(t, /Netto deze sessie: −€\s1\.240 spelgeld/);
    assert.match(t, /Doorgaan of even stoppen\?/);
    assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), 'Stoppen', 'Stoppen heeft de focus');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => location.pathname === '/game');
    // na 2 uur één keer, ook zonder eigen grens
    const s = await page.evaluate(() => JSON.parse(sessionStorage.getItem('ow_casino_tijd')));
    assert.ok(s.volgende > Date.now() + 50 * 60000, 'volgende herinnering pas na de ingestelde tijd');
    assert.deepEqual(fouten.filter(f => !/MIME type/.test(f)), []);
  } finally { await context.close(); }
});

test('schermafdruk Grenzen op 390 in Nacht', async () => {
  const { staat } = await H.speler(browser);
  const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino/grenzen' });
  try {
    await metStijl(page, '[data-vg-wijzig]');
    await page.evaluate(() => Promise.all([
      OW.casino.haal('/api/casino/grenzen', { verlies: 2500000, speeltijd: 90 }),
      OW.casino.haal('/api/casino/grenzen', { herinnering: 30 })]).then(() => OW.casino.haalSpeler(true)).then(() => OW.na(false)));
    // een paar rondes, zodat de meters van vandaag iets laten zien
    await page.evaluate(async () => {
      let vorig = null;
      for (const [k, c] of [['rood', 20000], ['zwart', 20000], ['nummer:17', 5000], ['even', 20000]]) {
        const r = await OW.casino.vraag('/api/casino/ronde', { ronde_id: OW.ulid(), spel: 'roulette', motor: OW.casino.motoren.HUIDIG.roulette, inzet: c,
          keuze: { inzetten: [[k, c]] }, betaal: 'auto', gezien: vorig ? [[vorig.ronde_id, vorig.stappen]] : [] });
        vorig = r;
      }
      await OW.casino.haalSpeler(true);
      OW.na(false);
    });
    await page.waitForFunction(() => /1 uur 30 min/.test(document.querySelector('.vg-grenzen').textContent) && /Ingezet/.test(document.querySelector('.vg-vandaag').textContent));
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(BEELD, 'casino-grenzen-390-nacht.png') });
    assert.deepEqual(fouten.filter(f => !/MIME type/.test(f)), []);
  } finally { await context.close(); }
});
