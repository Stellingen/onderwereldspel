'use strict';
// De maker in de browser (besluit eigenaar 18 december: één model; vervangt de maker met vijf tabs). Het tekenen en vanzelf
// bewaren toetst tests/speel/persoon-leeftijd.test.js ("maker: ..."); hier de rest:
//  1. zonder man: één regel en een knop naar "Wie ben jij?", geen fout;
//  2. 390 en 1440, Nacht en Dag: kop "Jouw man", de zes keuzes, de link naar Uitrusting, geen fout, niet zijwaarts scrollen;
//     geen keuze voor model, figuur, bouw, leeftijd of houding;
//  3. een andere straatnaam: bezet met voorstellen; een vrije naam bewaren werkt.
// Draai met een eigen server: OW_TEST_URL=http://127.0.0.1:<poort> node --test tests/speel/pagina-maker.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { chromium } = require('playwright');
const { URL } = require('../hulp/omgeving');
const { geefPersoon } = require('../hulp/persoon');

let browser;

async function account({ persoon = true } = {}) {
  const ctx = await browser.newContext();
  const r = await ctx.request.post(URL + '/api/registreer', {
    headers: { Origin: URL, 'X-OW': '1' },
    data: { naam: `Mk_${crypto.randomBytes(4).toString('hex')}`, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 }
  });
  assert.equal(r.status(), 201, 'registreren');
  const lijf = await r.json();
  if (persoon) await geefPersoon(ctx.request, URL, { persoon: { huid: 'h07', snit: 'scheiding', baard: 'kort' } });
  const staat = await ctx.storageState();
  await ctx.close();
  return { staat, straatnaam: lijf.straatnaam };
}

async function open(staat, { breed = 390, thema = 'nacht', pad = '/game/jij/maker' } = {}) {
  const context = await browser.newContext({ storageState: staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 },
    colorScheme: thema === 'dag' ? 'light' : 'dark' });
  const page = await context.newPage();
  const fouten = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  await page.route('**/*', route => (route.request().url().startsWith(URL) || route.request().url().startsWith('data:') ? route.continue() : route.abort()));
  await page.goto(URL + pad, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.OW && OW.gestart === true && OW.schil && OW.schil.stats.rondes > 0);
  return { context, page, fouten };
}

test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); });

test('zonder man: een knop naar "Wie ben jij?"', async () => {
  const { staat } = await account({ persoon: false });
  const { context, page, fouten } = await open(staat);
  try {
    await page.waitForSelector('.mk--leeg a[href="/game/wie-ben-jij"]');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('390 en 1440, Nacht en Dag: de man, zes keuzes en de link naar Uitrusting; geen fout, niet zijwaarts scrollen', async () => {
  const { staat } = await account();
  for (const breed of [390, 1440]) for (const thema of ['nacht', 'dag']) {
    const { context, page, fouten } = await open(staat, { breed, thema });
    try {
      await page.waitForSelector('[data-mk2-man][data-sleutel]');
      const uit = await page.evaluate(() => ({
        h1: document.querySelector('h1').textContent,
        rijen: [...document.querySelectorAll('[data-mk2-rij]')].filter(r => !r.hidden).map(r => r.getAttribute('data-mk2-rij')),
        verboden: document.querySelectorAll('[data-rij="figuur"], [data-rij="bouw"], [data-rij="leeftijd"], [data-rij="houding"], [role="tab"]').length,
        gekozen: [...document.querySelectorAll('[data-mk2-groep][aria-checked="true"]')].filter(b => !b.closest('[hidden]')).map(b => b.getAttribute('data-w')),
        uitrusting: !!document.querySelector('a[href="/game/jij/uitrusting"]'),
        scroll: document.documentElement.scrollWidth - innerWidth
      }));
      assert.equal(uit.h1, 'Jouw man');
      assert.deepEqual(uit.rijen, ['huid', 'snit', 'haarkleur', 'baard', 'litteken', 'tattoo']);
      assert.equal(uit.verboden, 0);
      assert.deepEqual(uit.gekozen, ['h07', 'scheiding', 'donkerbruin', 'kort', 'geen', 'geen'], 'de keuzes van de server');
      assert.equal(uit.uitrusting, true);
      assert.ok(uit.scroll <= 0, `zijwaarts scrollen op ${breed} ${thema}`);
      assert.deepEqual(fouten, []);
      assert.deepEqual(await page.evaluate(() => OW.fouten), []);
    } finally { await context.close(); }
  }
});

test('een andere straatnaam: bezet met voorstellen; een vrije naam bewaren werkt', async () => {
  const ander = await account();
  const { staat } = await account();
  const { context, page, fouten } = await open(staat);
  try {
    await page.waitForSelector('#mk-naam');
    await page.locator('#mk-naam').fill(ander.straatnaam);
    await page.waitForFunction(() => /al van iemand anders/.test(document.getElementById('mk-naam-s').textContent));
    const nieuw = 'Mk ' + crypto.randomBytes(3).toString('hex').replace(/\d/g, 'x');
    await page.locator('#mk-naam').fill(nieuw);
    await page.waitForFunction(() => /Vrij/.test(document.getElementById('mk-naam-s').textContent));
    await page.locator('[data-actie="mk-naam"]').click();
    await page.waitForFunction(n => OW.opstart.ik.straatnaam === n, nieuw);
    assert.match(await page.locator('#mk-naam-s').textContent(), /Dit is je naam nu/);
    assert.equal(await page.locator('[data-s="naambord"]').textContent(), nieuw);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

// B4 (19 december): dezelfde levende man als in de kast; omdraaien, en bij haar en baard de camera op het hoofd
test('de man draait om (knop) en zoomt in op het hoofd bij haar en baard; de huid zet hem terug', async () => {
  const { staat } = await account();
  const { context, page, fouten } = await open(staat, { breed: 390 });
  try {
    await page.waitForSelector('[data-mk2-man][data-sleutel]');
    assert.equal(await page.getAttribute('[data-mk2-man]', 'data-kant'), 'voor');
    await page.click('[data-mk2-draai="1"]');
    assert.equal(await page.getAttribute('[data-mk2-man]', 'data-kant'), 'zij');
    await page.click('[data-mk2-draai="-1"]');
    assert.equal(await page.getAttribute('[data-mk2-man]', 'data-kant'), 'voor');
    await page.click('[data-mk2-groep="baard"][data-w="snor"]');
    assert.equal(await page.getAttribute('[data-mk2-man]', 'data-zoom'), 'hoofd', 'baard: de camera op het hoofd');
    assert.equal(await page.isVisible('[data-mk2-zoom]'), true);
    await page.click('[data-mk2-zoom]');
    assert.equal(await page.getAttribute('[data-mk2-man]', 'data-zoom'), '', 'Hele man');
    await page.click('[data-mk2-groep="snit"][data-w="kaal"]');
    assert.equal(await page.getAttribute('[data-mk2-man]', 'data-zoom'), 'hoofd');
    await page.click('[data-mk2-groep="huid"][data-w="h09"]');
    assert.equal(await page.getAttribute('[data-mk2-man]', 'data-zoom'), '', 'huid: de hele man');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
