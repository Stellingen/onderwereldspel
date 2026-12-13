'use strict';
// Eindronde van het casino (M4-08/M4-09): één doorloop zoals een speler.
//  1. Een speler van 18+ opent de lobby: twaalf spellen, allemaal speelbaar (geen "Binnenkort"), met cover en het echte
//     percentage. Hij speelt elk spel één ronde; de schil staat er bij elke overgang in dezelfde tik. Nooit feest bij een
//     uitbetaling die niet hoger is dan de inzet; elke ronde staat precies één keer op de server. De zevende stempel van
//     het rad geeft een gratis kraslot. Hij raakt zijn eigen inzetgrens (de server weigert, het saldo blijft gelijk, de
//     melding staat in beeld) en neemt een pauze van een uur: de lobby is dicht en de server weigert.
//  2. Een speler van 17 komt er niet in: geen casino in het menu, de pagina zegt dat het voor 18+ is, de server zegt 403.
// Draai op een eigen server: OW_TEST_URL en OW_TEST_DB_NAAM wijzen naar die server en zijn database.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const H = require('./casino-hulp');
const E = require('./eindronde-hulp');

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { if (browser) await browser.close(); await H.sluit(); });

const speler = page => page.evaluate(() => OW.casino.haal('/api/casino/speler'));
const wachtSpel = (page, id) => page.waitForFunction(i => {
  const st = OW.casino.schil && OW.casino.schil.huidig();
  return st && st.id === i && st.spel && OW.casino.speler;
}, id, { timeout: 30000 });

test('18+: lobby, elk spel één ronde, een grens en een pauze', async () => {
  const sp = await H.speler(browser, { rang: 10 });
  await H.dbNu().q('UPDATE casino_speler SET stempels = 6 WHERE account_id = ?', [sp.id]);
  const { page, context, fouten } = await H.open(browser, sp.staat, { breed: 390 });
  try {
    await H.wachtLobby(page);
    // twaalf tegels, alle speelbaar, met cover en het percentage uit casino-data.js
    const tegels = await page.$$eval('.lobby__raster .tegel', l => l.map(t => ({ id: t.dataset.k, tekst: t.textContent.replace(/\s+/g, ' '),
      img: t.querySelector('img') && t.querySelector('img').getAttribute('src'), dicht: t.querySelector('[aria-disabled="true"]') !== null })));
    assert.equal(tegels.length, 12, 'twaalf spellen');
    assert.ok(!(await page.textContent('.lobby')).includes('Binnenkort'), 'geen Binnenkort');
    const data = await page.evaluate(() => OW.casino.data.SPELLEN.map(s => [s.id, s.rtp]));
    for (const t of tegels) {
      assert.ok(t.img && t.img.length > 10, 'cover ' + t.id);
      assert.equal(t.dicht, false, 'speelbaar ' + t.id);
      const rtp = data.find(d => d[0] === t.id)[1];
      if (t.id !== 'rad') assert.ok(t.tekst.includes((rtp / 100).toLocaleString('nl-NL', { maximumFractionDigits: 2 }) + '% terug'), `${t.id}: ${t.tekst}`);
    }
    assert.match(await page.textContent('.lobby'), /Spelgeld · 18\+ · Je kunt hier geen echt geld inzetten, winnen of opnemen\./);

    const rondesVoor = await H.rondes(sp.id);
    let gespeeld = 0;
    for (const id of E.SPELLEN) {
      // de overgang: de schil (kop, balk, spelgeldregel) staat er in dezelfde tik als de navigatie
      const direct = await page.evaluate(i => { OW.ga('/game/casino/' + i); return !!document.querySelector(`.cspel[data-spel="${i}"] .cspel__kop`) && !!document.querySelector('.cspel__regel'); }, id);
      assert.equal(direct, true, `${id}: schil meteen`);
      await wachtSpel(page, id);
      const saldoVoor = await H.saldo(sp.id);
      const r = await E.speelEen(page, id, { maxMs: 90000 });
      gespeeld++;
      assert.equal(r.spel, id);
      assert.equal(r.status, 'klaar', `${id} afgerond`);
      const saldoNa = await H.saldo(sp.id);
      assert.equal(saldoNa - saldoVoor, r.uit - r.inzet, `${id}: saldo klopt met de uitslag`);
      // de vaste regel en Zo werkt het met dezelfde opbouw
      assert.match(await page.textContent('.cspel__regel'), /Spelgeld · 18\+/);
      const uitleg = await page.evaluate(i => { const st = OW.casino.schil.huidig(); const v = OW.casino.schil.uitleg(i, document.querySelector('[data-cs="meer"]'), st.spel && st.spel.uitleg); const t = v.el.textContent; v.sluit(); return t; }, id);
      for (const z of ['Kansen', 'Toetsen', 'Spatie', 'openovergokken.nl', 'Spelgeld · 18+']) assert.ok(uitleg.includes(z), `${id}: Zo werkt het mist ${z}`);
      if (id !== 'rad') assert.ok(uitleg.includes('Terugbetaling'), `${id}: Terugbetaling`);
    }
    assert.equal(gespeeld, 12);
    assert.equal(await H.rondes(sp.id) - rondesVoor, 12, 'twaalf rondes, elk één keer');
    const log = await page.evaluate(() => OW.casino.schil.feestLog.slice());
    for (const f of log) assert.ok(!(f.feest && f.uit <= f.inzet), `feest bij ${f.uit} op ${f.inzet}`);
    // zevende stempel: een gratis kraslot (en een tweede als het rad zelf op Kraslot stopte)
    const k = (await H.dbNu().q('SELECT stempels, gratis_kras FROM casino_speler WHERE account_id = ?', [sp.id]))[0];
    assert.equal(Number(k.stempels), 7);
    assert.ok(JSON.parse(k.gratis_kras || '[]').length >= 1, 'zevende stempel geeft een kraslot');

    // eigen grens: € 1 per ronde gaat meteen in; Mijnenveld met zijn laagste inzet (€ 2 op rang 10) wordt geweigerd, er gaat niets af
    await page.evaluate(() => OW.casino.haal('/api/casino/grenzen', { inzet: 100 }));
    await page.evaluate(() => OW.ga('/game/casino/mijnenveld'));
    await wachtSpel(page, 'mijnenveld');
    await page.evaluate(() => OW.casino.haalSpeler(true));
    const voor = await H.saldo(sp.id);
    await page.evaluate(() => OW.casino.schil.huidig().spel._.begin(null));
    await page.waitForFunction(() => { const m = document.querySelector('[data-melding]'); return m && !m.hidden && /grens/.test(m.textContent); }, null, { timeout: 15000 });
    assert.match(await page.textContent('[data-melding]'), /Je eigen grens is € 1 per ronde/);
    assert.equal(await H.saldo(sp.id), voor, 'niets afgeschreven');

    // pauze van een uur via de pagina Grenzen: de lobby is dicht en de server weigert
    await page.evaluate(() => OW.ga('/game/casino/grenzen'));
    await page.waitForSelector('[data-vg-pauze="1u"]', { timeout: 15000 });
    await page.click('[data-vg-pauze="1u"]');
    await page.waitForSelector('dialog[open]');
    await page.click('dialog[open] [data-knop="1"]');
    await page.waitForSelector('.vg-status', { timeout: 15000 });
    assert.ok((await speler(page)).pauze_tot > Date.now() + 59 * 60000);
    await page.evaluate(() => OW.ga('/game/casino'));
    await page.waitForSelector('.vg-dicht', { timeout: 15000 });
    assert.match(await page.textContent('.vg-dicht'), /Je casino is dicht tot .*Eerder openen kan niet/);
    const fout = await page.evaluate(async () => {
      try { await OW.casino.vraag('/api/casino/ronde', { ronde_id: OW.ulid(), spel: 'roulette', motor: OW.casino.motoren.HUIDIG.roulette, inzet: 100, keuze: { inzetten: [['rood', 100]] }, betaal: 'auto', gezien: [] }); return null; } catch (e) { return e.code; }
    });
    assert.equal(fout, 'pauze');
    assert.deepEqual(fouten.filter(f => !/MIME type|Failed to load resource/.test(f)), []);
  } finally { await context.close(); }
});

test('17 jaar: geen casino in het menu, de pagina zegt 18+, de server zegt 403', async () => {
  const nu = new Date();
  const sp = await H.speler(browser, { jaar: nu.getFullYear() - 17, maand: nu.getMonth() + 1, bevestigd: false });
  const { page, context } = await H.open(browser, sp.staat, { breed: 390, pad: '/game/casino' });
  try {
    await page.waitForFunction(() => document.querySelector('#pagina h2, #pagina h1') && /18 jaar/.test(document.querySelector('#pagina').textContent), null, { timeout: 15000 });
    assert.match(await page.textContent('#pagina'), /Het casino is voor 18 jaar en ouder/);
    assert.equal(await page.$$eval('a[data-plek="casino"], [data-groep="casino"]', l => l.length), 0, 'geen casino in het menu');
    assert.equal(await page.$('.lobby__raster'), null);
    const st = await page.evaluate(async () => (await fetch('/api/casino/speler', { headers: { Accept: 'application/json' } })).status);
    assert.equal(st, 403);
    // ook een spel direct openen kan niet
    await page.evaluate(() => OW.ga('/game/casino/roulette'));
    await page.waitForFunction(() => /18 jaar/.test(document.querySelector('#pagina').textContent));
    assert.equal(await page.$('.cspel'), null);
  } finally { await context.close(); }
});
