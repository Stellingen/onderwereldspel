'use strict';
// "Wie ben jij?" in de browser (M1-24; besluit eigenaar 18 december: één model, één scherm).
//  1. een nieuw account dat /game opent, staat vanzelf op /game/wie-ben-jij: de man groot, de keuzes eronder (huid, haar,
//     haarkleur, baard, litteken, tattoo), een naam ingevuld; geen extra verzoek bij het opstarten, geen fout of CSP-melding,
//     niet zijwaarts scrollen (390 en 1440, Nacht en Dag); geen keuze voor model, figuur, bouw of leeftijd;
//  2. een tik (en een pijltje) verandert het beeld direct: in dezelfde taak een andere sleutel naar de tekenaar en andere pixels;
//  3. straatnaam: bezet en ongepast worden geweigerd met voorstellen; een voorstel kiezen maakt hem vrij;
//  4. één druk op de hoofdknop: de man op de server met alleen de gekozen keuzes, naar Start, Mo's eerste opdracht; na herladen
//     staat de keuze er nog.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { chromium } = require('playwright');
const { URL } = require('../hulp/omgeving');
const Persoon = require('../../gedeeld/persoon/persoon');

let browser;

async function registreer(voor) {
  const ctx = await browser.newContext();
  const r = await ctx.request.post(URL + '/api/registreer', {
    headers: { Origin: URL, 'X-OW': '1' },
    data: { naam: `${voor}_${crypto.randomBytes(4).toString('hex')}`, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 }
  });
  assert.equal(r.status(), 201, 'registreren');
  const lijf = await r.json();
  const staat = await ctx.storageState();
  await ctx.close();
  return { staat, straatnaam: lijf.straatnaam };
}

async function open(staat, { breed = 390, thema = 'nacht', cpu = 1, pad = '/game' } = {}) {
  const context = await browser.newContext({ storageState: staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 },
    colorScheme: thema === 'dag' ? 'light' : 'dark' });
  const page = await context.newPage();
  const fouten = [];
  const verzoeken = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  page.on('request', r => { if (!r.url().startsWith('data:')) verzoeken.push(r.method() + ' ' + r.url().replace(URL, '')); });
  await page.route('**/*', route => (route.request().url().startsWith(URL) || route.request().url().startsWith('data:') ? route.continue() : route.abort()));
  await page.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));
  });
  if (cpu > 1) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  }
  await page.goto(URL + pad, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.OW && OW.gestart === true && OW.schil && OW.schil.stats.rondes > 0);
  return { context, page, fouten, verzoeken };
}

const mediaan = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : NaN; };

test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); });

test('een nieuw account komt vanzelf op "Wie ben jij?": de man en een paar keuzes, zonder extra verzoek en zonder fout (390 en 1440, Nacht en Dag)', async () => {
  const { staat } = await registreer('Wbj');
  for (const breed of [390, 1440]) for (const thema of ['nacht', 'dag']) {
    const { context, page, fouten, verzoeken } = await open(staat, { breed, thema });
    try {
      assert.equal(new globalThis.URL(page.url()).pathname, '/game/wie-ben-jij');
      assert.equal(await page.title(), 'Wie ben jij? · Onderwereld');
      assert.equal(await page.locator('h1').textContent(), 'Wie ben jij?');
      await page.waitForSelector('[data-mk2-man][data-sleutel]');
      const uit = await page.evaluate(() => ({
        rijen: [...document.querySelectorAll('[data-mk2-rij]')].filter(r => !r.hidden).map(r => r.getAttribute('data-mk2-rij')),
        verboden: document.querySelectorAll('[data-w="v"], [data-rij="figuur"], [data-rij="bouw"], [data-rij="leeftijd"], [data-rij="voorbeeld"]').length,
        gekozen: [...document.querySelectorAll('[data-mk2-groep][aria-checked="true"]')].filter(b => !b.closest('[hidden]')).map(b => b.getAttribute('data-mk2-groep') + '=' + b.getAttribute('data-w')),
        naam: document.getElementById('wbj-naam').value,
        knop: document.querySelector('[data-actie="wbj-opslaan"]').textContent.trim(),
        scroll: [document.documentElement.scrollWidth, innerWidth],
        man: (() => { const c = document.querySelector('[data-mk2-man]'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i]) n++; return n; })(),
        trap: document.querySelector('[data-mk2-man]').getAttribute('data-trap'),
        live: document.querySelectorAll('[aria-live]').length
      }));
      assert.deepEqual(uit.rijen, ['huid', 'snit', 'haarkleur', 'baard', 'litteken', 'tattoo'], 'de keuzes (motief pas bij een tattoo)');
      assert.equal(uit.verboden, 0, 'geen model, figuur, bouw, leeftijd of voorbeelden');
      assert.deepEqual(uit.gekozen, ['huid=h05', 'snit=opgeschoren', 'haarkleur=zwart', 'baard=stoppels', 'litteken=geen', 'tattoo=geen']);
      assert.match(uit.naam, /^\p{L}[\p{L} ]{2,15}$/u, 'de naam is al ingevuld');
      assert.equal(uit.knop, 'Zo ga ik de straat op');
      assert.ok(uit.scroll[0] <= uit.scroll[1], `zijwaarts scrollen op ${breed} ${thema}: ${uit.scroll}`);
      assert.ok(uit.man > 200, 'de man staat er');
      assert.equal(uit.trap, '0', 'rang 0: de jongste trap');
      assert.equal(uit.live, 0, 'geen eigen live-regio');
      assert.deepEqual(verzoeken.filter(v => / \/api\//.test(v)), [], 'geen verzoek naar de server bij het opstarten');
      assert.deepEqual(await page.evaluate(() => window.__csp), []);
      assert.deepEqual(fouten, []);
      assert.deepEqual(await page.evaluate(() => OW.fouten), []);
    } finally { await context.close(); }
  }
});

test('een tik of een pijltje verandert het beeld direct: in dezelfde taak een andere sleutel naar de tekenaar en andere pixels', async () => {
  const { staat } = await registreer('Wbjt');
  const { context, page, fouten } = await open(staat, { cpu: 4 });
  try {
    await page.waitForSelector('[data-mk2-man][data-sleutel]');
    const tik = (groep, w) => page.evaluate(([groep, w]) => {
      const c = document.querySelector('[data-mk2-man]');
      const som = () => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let x = 0; for (let i = 0; i < d.length; i += 7) x = (x * 31 + d[i]) >>> 0; return x; };
      const voor = { sl: c.getAttribute('data-sleutel'), px: som() };
      const t0 = performance.now();
      document.querySelector(`[data-mk2-groep="${groep}"][data-w="${w}"]`).click();
      const ms = performance.now() - t0;
      return { voor, na: { sl: c.getAttribute('data-sleutel'), px: som(), man: JSON.parse(c.getAttribute('data-man')) }, ms,
        aan: document.querySelector(`[data-mk2-groep="${groep}"][data-w="${w}"]`).getAttribute('aria-checked') };
    }, [groep, w]);
    const keuzes = [['huid', 'h09'], ['snit', 'kaal'], ['haarkleur', 'blond'], ['baard', 'kort'], ['litteken', 'wang'], ['tattoo', 'nek'], ['motief', 'anker'], ['huid', 'h02']];
    const ms = [];
    for (const [g, w] of keuzes) {
      const r = await tik(g, w);
      assert.notEqual(r.na.sl, r.voor.sl, `${g}=${w}: andere sleutel in dezelfde taak`);
      assert.notEqual(r.na.px, r.voor.px, `${g}=${w}: andere pixels in dezelfde taak`);
      assert.equal(r.aan, 'true');
      ms.push(Math.round(r.ms));
    }
    console.log(`# tik tot nieuw beeld (ms, processor 4 × vertraagd): ${ms.join(', ')}; mediaan ${mediaan(ms)}`);
    const man = await page.evaluate(() => JSON.parse(document.querySelector('[data-mk2-man]').getAttribute('data-man')));
    assert.deepEqual(man, { huid: 'h02', haar: { snit: 'kaal', kleur: 'blond' }, baard: 'kort', leeftijd: 0,
      kenmerken: [{ soort: 'litteken', plek: 'wang' }, { soort: 'tattoo', plek: 'nek', motief: 'anker' }] });
    // toetsenbord: pijl naar rechts kiest de volgende snit en tekent meteen
    await page.locator('[data-mk2-groep="snit"][data-w="kaal"]').focus();
    const sl = await page.getAttribute('[data-mk2-man]', 'data-sleutel');
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.getAttribute('[data-mk2-groep="snit"][data-w="krul"]', 'aria-checked'), 'true');
    assert.notEqual(await page.getAttribute('[data-mk2-man]', 'data-sleutel'), sl);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('straatnaam: bezet en ongepast geweigerd met voorstellen; een voorstel is vrij', async () => {
  const ander = await registreer('Bezet');
  const { staat } = await registreer('Wbjn');
  const { context, page, fouten } = await open(staat);
  try {
    const veld = page.locator('#wbj-naam');
    await veld.fill(ander.straatnaam);
    await page.waitForFunction(() => /al van iemand anders/.test(document.getElementById('wbj-naam-s').textContent));
    const voorstel = page.locator('.wbj__voorstel .wbj__chip');
    assert.equal(await voorstel.count(), 3, 'drie vrije voorstellen');
    assert.equal(await veld.getAttribute('aria-invalid'), 'true');
    // ook bij opslaan weigert de server hem (409) en blijft de speler hier
    await page.locator('[data-actie="wbj-opslaan"]').click();
    await page.waitForFunction(() => !document.querySelector('[data-actie="wbj-opslaan"][aria-busy]'));
    assert.equal(new globalThis.URL(page.url()).pathname, '/game/wie-ben-jij');
    await veld.fill('K4nker Kees');
    await page.waitForFunction(() => /niet toelaten/.test(document.getElementById('wbj-naam-s').textContent));
    await veld.fill('Admin Kees');
    await page.waitForFunction(() => /van het spel zelf/.test(document.getElementById('wbj-naam-s').textContent));
    const keuze = await voorstel.first().textContent();
    await voorstel.first().click();
    assert.equal(await veld.inputValue(), keuze);
    assert.match(await page.locator('#wbj-naam-s').textContent(), /Vrij/);
    assert.deepEqual(fouten.filter(f => !/status of 409|status of 422/.test(f)), []);
  } finally { await context.close(); }
});

test('één druk op de hoofdknop: de man met alleen de keuzes op de server, naar Start, Mo in de doelstrook; na herladen staat de keuze er nog', async () => {
  const { staat } = await registreer('Wbjs');
  const { context, page, fouten } = await open(staat);
  try {
    await page.waitForSelector('[data-mk2-man][data-sleutel]');
    await page.locator('[data-mk2-groep="huid"][data-w="h11"]').click();
    await page.locator('[data-mk2-groep="snit"][data-w="krul"]').click();
    const naam = await page.locator('#wbj-naam').inputValue();
    await page.locator('[data-actie="wbj-opslaan"]').click();
    await page.waitForURL(URL + '/game');
    // Mo's eerste opdracht ("Doe je eerste klus") staat op Start als Klus nu met Speel en Snel (de strook wijkt daar, eenvoudronde)
    await page.waitForSelector('#pagina .kk .kk__speel');
    const na = await page.evaluate(() => ({ char: S.profiel.char, gids: S.profiel.gids, naam: OW.opstart.ik.straatnaam }));
    assert.equal(Persoon.isMan(na.char), true, 'de man');
    assert.deepEqual(Persoon.keuzes(na.char), Object.assign({}, Persoon.KEUZE_STD, { huid: 'h11', snit: 'krul', haarkleur: 'zwart' }));
    assert.equal(na.char.lijf.leeftijd, 0);
    assert.equal(na.char.naam, na.naam);
    assert.equal(na.gids, 1);
    assert.equal(na.naam, naam, 'de vooraf ingevulde naam is genomen (of een vrije als hij net bezet was)');
    // herladen: geen omleiding meer, de keuze staat er nog
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.OW && OW.gestart === true);
    assert.equal(new globalThis.URL(page.url()).pathname, '/game');
    await page.goto(URL + '/game/wie-ben-jij', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.OW && OW.gestart === true && document.querySelector('[data-mk2-man][data-sleutel]'));
    assert.equal(await page.locator('[data-mk2-groep="huid"][data-w="h11"]').getAttribute('aria-checked'), 'true');
    assert.equal(await page.locator('[data-mk2-groep="snit"][data-w="krul"]').getAttribute('aria-checked'), 'true');
    assert.equal(await page.locator('[data-actie="wbj-opslaan"]').textContent(), 'Opslaan');
    await page.waitForFunction(() => /^Tot (vandaag|morgen) \d\d:\d\d kun je alles gratis veranderen\.$/.test(document.querySelector('[data-s="gratis"]').textContent));
    assert.deepEqual(fouten, []);
    assert.deepEqual(await page.evaluate(() => OW.fouten), []);
  } finally { await context.close(); }
});
