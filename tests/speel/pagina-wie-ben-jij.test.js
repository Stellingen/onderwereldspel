'use strict';
// M1-24 in de browser: "Wie ben jij?" en Mo's eerste opdracht (ontwerp 03 §6, adviezen 03-ui/09 §3.1, 06-karakter/01 §3.4
// tot §3.6, 01-spel/09 §3.1).
//  1. een nieuw account dat /game opent, staat vanzelf op /game/wie-ben-jij: acht voorbeelden, nr. 1 gekozen, een naam
//     ingevuld; geen extra verzoek bij het opstarten, geen fout of CSP-melding, niet zijwaarts scrollen (390 en 1440, Nacht en Dag);
//  2. een tik op een keuze: de tegel licht op binnen 50 ms en de pop ververst binnen 120 ms, met de processor 4 × vertraagd
//     (mediaan; de getallen staan in de uitvoer); dertig snelle tikken: het laatste kapsel staat op de pop;
//  3. straatnaam: bezet en ongepast worden geweigerd met voorstellen; een voorstel kiezen maakt hem vrij;
//  4. één druk op de hoofdknop: opgeslagen op de server, naar Start, Mo's eerste opdracht in de doelstrook; na herladen staat
//     de keuze er nog en komt de speler niet meer op dit scherm;
//  5. "Alles aanpassen": figuur, gezicht en kenmerken; de baard verdwijnt bij figuur Smaller.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { chromium } = require('playwright');
const { URL } = require('../hulp/omgeving');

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

test('een nieuw account komt vanzelf op "Wie ben jij?", zonder extra verzoek en zonder fout (390 en 1440, Nacht en Dag)', async () => {
  const { staat } = await registreer('Wbj');
  for (const breed of [390, 1440]) for (const thema of ['nacht', 'dag']) {
    const { context, page, fouten, verzoeken } = await open(staat, { breed, thema });
    try {
      assert.equal(new globalThis.URL(page.url()).pathname, '/game/wie-ben-jij');
      assert.equal(await page.title(), 'Wie ben jij? · Onderwereld');
      assert.equal(await page.locator('h1').textContent(), 'Wie ben jij?');
      const uit = await page.evaluate(() => ({
        vb: document.querySelectorAll('[data-rij="voorbeeld"] [role="radio"]').length,
        eerste: document.querySelector('[data-rij="voorbeeld"] [role="radio"]').getAttribute('aria-checked'),
        naam: document.getElementById('wbj-naam').value,
        knop: document.querySelector('[data-actie="wbj-opslaan"]').textContent.trim(),
        uit: document.querySelector('[data-actie="wbj-opslaan"]').disabled,
        scroll: [document.documentElement.scrollWidth, innerWidth],
        pop: (() => { const c = document.querySelector('[data-pop]'); const d = c.getContext('2d').getImageData(c.width / 2 - 2, c.height / 2, 4, 4).data; return d.some(x => x > 0); })(),
        live: document.querySelectorAll('[aria-live]').length
      }));
      assert.equal(uit.vb, 8, 'acht voorbeelden');
      assert.equal(uit.eerste, 'true', 'nr. 1 is al gekozen');
      assert.match(uit.naam, /^\p{L}[\p{L} ]{2,15}$/u, 'de naam is al ingevuld');
      assert.equal(uit.knop, 'Zo ga ik de straat op');
      assert.equal(uit.uit, false, 'de hoofdknop werkt meteen');
      assert.ok(uit.scroll[0] <= uit.scroll[1], `zijwaarts scrollen op ${breed} ${thema}: ${uit.scroll}`);
      assert.ok(uit.pop, 'de pop staat er');
      assert.equal(uit.live, 0, 'geen eigen live-regio');
      assert.deepEqual(verzoeken.filter(v => / \/api\//.test(v)), [], 'geen verzoek naar de server bij het opstarten');
      assert.deepEqual(await page.evaluate(() => window.__csp), []);
      assert.deepEqual(fouten, []);
      assert.deepEqual(await page.evaluate(() => OW.fouten), []);
    } finally { await context.close(); }
  }
});

test('een tik licht binnen 50 ms op en de pop ververst binnen 120 ms, processor 4 × vertraagd', async () => {
  const { staat } = await registreer('Wbjt');
  const { context, page, fouten } = await open(staat, { cpu: 4 });
  try {
    // eerst rust: de miniaturen en de voorbeelden zijn dan klaar, zoals bij een speler die even kijkt
    await page.waitForTimeout(3000);
    const tik = async sel => {
      const b = page.locator(sel);
      await b.scrollIntoViewIfNeeded();
      await b.click();
      await page.waitForTimeout(350);
    };
    const huid = ['h01', 'h09', 'h03', 'h12', 'h06'];
    for (const h of huid) await tik(`[data-rij="huid"] [data-w="${h}"]`);
    await page.locator('[data-tab="haarkleur"]').click();
    for (const k of ['blond', 'rood', 'grijs']) await tik(`[data-rij="haarkleur"] [data-w="${k}"]`);
    await page.locator('[data-tab="kapsel"]').click();
    const zicht = await page.evaluate(() => [...document.querySelectorAll('[data-rij="kapsel"] [role="radio"]')].map(b => b.getAttribute('data-w')));
    for (const k of [zicht[1], zicht[6], zicht[10]]) await tik(`[data-rij="kapsel"] [data-w="${k}"]`);
    for (const i of [3, 5]) await tik(`[data-rij="voorbeeld"] [data-w="${i}"]`);
    const s = await page.evaluate(() => ({ tegel: OW.wieBenJij.stats.tegel.slice(), pop: OW.wieBenJij.stats.pop.slice() }));
    console.log(`# tegel (ms): ${s.tegel.join(', ')}; mediaan ${mediaan(s.tegel)}, max ${Math.max(...s.tegel)}`);
    console.log(`# pop (ms): ${s.pop.join(', ')}; mediaan ${mediaan(s.pop)}, max ${Math.max(...s.pop)}`);
    assert.ok(s.tegel.length >= 13 && s.pop.length >= 13, `gemeten: ${s.tegel.length} tegels, ${s.pop.length} poppen`);
    assert.ok(mediaan(s.tegel) <= 50, `tegel mediaan ${mediaan(s.tegel)} ms`);
    assert.ok(mediaan(s.pop) <= 120, `pop mediaan ${mediaan(s.pop)} ms`);
    // dertig snelle tikken op kapsels: geen tussenbeelden nodig, het laatste kapsel staat op de pop
    const kapsels = await page.evaluate(() => [...document.querySelectorAll('[data-rij="kapsel"] [role="radio"]')].map(b => b.getAttribute('data-w')));
    const voor = await page.evaluate(() => OW.wieBenJij.stats.getekend);
    for (let i = 0; i < 30; i++) await page.locator(`[data-rij="kapsel"] [data-w="${kapsels[i % kapsels.length]}"]`).dispatchEvent('click');
    await page.waitForTimeout(800);
    const na = await page.evaluate(() => ({ kapsel: OW.wieBenJij.st.persoon.haar.kapsel, sleutel: OW.wieBenJij.st.popSleutel, wil: OW.Persoon.spec(OW.wieBenJij.st.persoon).sleutel, getekend: OW.wieBenJij.stats.getekend }));
    assert.equal(na.kapsel, kapsels[29 % kapsels.length]);
    assert.equal(na.sleutel, na.wil, 'de pop toont de laatste keuze');
    assert.ok(na.getekend - voor < 30, `alleen de laatste tik telt (${na.getekend - voor} keer getekend voor 30 tikken)`);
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

test('één druk op de hoofdknop: bewaard, naar Start, Mo in de doelstrook (geen ballon); na herladen staat de keuze er nog', async () => {
  const { staat } = await registreer('Wbjs');
  const { context, page, fouten } = await open(staat);
  try {
    await page.locator('[data-rij="huid"] [data-w="h10"]').click();
    await page.locator('[data-tab="kapsel"]').click();
    await page.locator('[data-rij="kapsel"] [data-w="afro"]').click();
    const naam = await page.locator('#wbj-naam').inputValue();
    await page.locator('[data-actie="wbj-opslaan"]').click();
    await page.waitForURL(URL + '/game');
    await page.waitForFunction(() => /Doe je eerste klus/.test(document.querySelector('.doelstrook').textContent));
    const na = await page.evaluate(() => ({ char: S.profiel.char, gids: S.profiel.gids, naam: OW.opstart.ik.straatnaam, wijzer: !!document.querySelector('[data-wijzer="mo"]') }));
    assert.equal(na.char.huid, 'h10');
    assert.equal(na.char.haar.kapsel, 'afro');
    assert.equal(na.char.naam, na.naam);
    assert.equal(na.gids, 1);
    assert.ok(!na.wijzer, 'geen wijzer over de groet van Start (die komt na de eerste klus, van de schil)');
    assert.equal(na.naam, naam, 'de vooraf ingevulde naam is genomen (of een vrije als hij net bezet was)');
    assert.equal(await page.locator('.doelstrook').getAttribute('href'), '/game/straat/klussen');
    // herladen: geen omleiding meer, de keuze staat er nog
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.OW && OW.gestart === true);
    assert.equal(new globalThis.URL(page.url()).pathname, '/game');
    assert.equal(await page.evaluate(() => S.profiel.char.huid), 'h10');
    await page.waitForFunction(() => /Doe je eerste klus/.test(document.querySelector('.doelstrook').textContent));
    await page.goto(URL + '/game/wie-ben-jij', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.OW && OW.gestart === true && document.querySelector('[data-rij="huid"]'));
    assert.equal(await page.locator('[data-rij="huid"] [data-w="h10"]').getAttribute('aria-checked'), 'true');
    assert.equal(await page.locator('[data-actie="wbj-opslaan"]').textContent(), 'Opslaan');
    assert.equal(await page.locator('#wbj-naam').inputValue(), naam);
    await page.waitForFunction(() => /^Tot (vandaag|morgen) \d\d:\d\d kun je alles gratis veranderen\.$/.test(document.querySelector('[data-s="gratis"]').textContent));
    assert.deepEqual(fouten, []);
    assert.deepEqual(await page.evaluate(() => OW.fouten), []);
  } finally { await context.close(); }
});

test('"Alles aanpassen": figuur, gezicht en kenmerken; geen baard bij figuur Smaller', async () => {
  const { staat } = await registreer('Wbja');
  const { context, page, fouten } = await open(staat, { breed: 1440 });
  try {
    await page.locator('[data-actie="wbj-alles"]').click();
    assert.equal(await page.locator('[data-actie="wbj-alles"]').getAttribute('aria-expanded'), 'true');
    // een tik licht de tegel meteen op; de persoon zelf wordt na het volgende beeld bijgewerkt (tikken worden gebundeld),
    // dus wachten op de nieuwe persoon in plaats van direct te lezen
    await page.locator('#wbj-alles [data-rij="figuur"] [data-w="v"]').click();
    await page.waitForFunction(() => OW.wieBenJij.st.persoon.lijf.figuur === 'v' && !OW.wieBenJij.st.verwerkGepland, null, { timeout: 5000 });
    assert.equal(await page.locator('[data-groep-vak="baard"]').isVisible(), false, 'baard weg bij Smaller');
    await page.locator('#wbj-alles [data-rij="gezicht"] [data-w="g07"]').click();
    await page.locator('#wbj-alles [data-kenmerk="sproeten"]').click();
    await page.waitForFunction(() => { const q = OW.wieBenJij.st.persoon; return q.gezicht.preset === 'g07' && q.kenmerken.length === 1 && !OW.wieBenJij.st.verwerkGepland; }, null, { timeout: 5000 });
    const p = await page.evaluate(() => OW.wieBenJij.st.persoon);
    assert.equal(p.lijf.figuur, 'v');
    assert.equal(p.haar.baard, 'geen');
    assert.equal(p.gezicht.preset, 'g07');
    assert.deepEqual(p.kenmerken, [{ soort: 'sproeten', mate: 'licht' }]);
    assert.equal(await page.evaluate(() => OW.Persoon.controle(OW.wieBenJij.st.persoon).ok), true);
    // vorige persoon zet de laatste stap terug
    await page.locator('[data-actie="wbj-vorige"]').click();
    assert.deepEqual(await page.evaluate(() => OW.wieBenJij.st.persoon.kenmerken), []);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
