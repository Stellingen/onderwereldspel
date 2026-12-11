'use strict';
// M3-06 in de browser: de maker op /game/jij/maker (ontwerp 06 §2.5 en §5.2 tot §5.5, FEITEN §11.4).
//  1. 390 en 1440 in Nacht (standaard) en Dag: vijf tabs, de pop staat er, geen fout of CSP-melding, niet zijwaarts scrollen,
//     elke tab heeft tegels; op 390 staat het toneel boven het blad, op 1440 ernaast
//  2. een tik licht binnen 50 ms op en de pop ververst binnen 120 ms (mediaan); dertig snelle tikken: het laatste kapsel
//     staat op de pop en er wordt niet dertig keer getekend
//  3. verras me per tab verandert alleen die tab; verras me helemaal; ongedaan maken en opnieuw (knoppen en Ctrl+Z)
//  4. draaien (knop, Q en E), inzoomen (Z) en houdingen bekijken
//  5. toetsenbord: tabs met pijltjes, een keuze met pijltjes en Enter
//  6. bewaren: na een keuze vanzelf op de server; na herladen staat hij er nog
//  7. nieuw account: straatnaam bezet met voorstellen, Klaar bewaart en onthult; daarna geen "Wie ben jij?" meer
// Draai met een eigen server: OW_TEST_URL=http://127.0.0.1:<poort> node --test tests/speel/pagina-maker.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { chromium } = require('playwright');
const { URL } = require('../hulp/omgeving');
const { geefPersoon } = require('../hulp/persoon');

const PAD = '/game/jij/maker';
let browser;

async function registreer(voor, { persoon = true } = {}) {
  const ctx = await browser.newContext();
  const r = await ctx.request.post(URL + '/api/registreer', {
    headers: { Origin: URL, 'X-OW': '1' },
    data: { naam: `${voor}_${crypto.randomBytes(4).toString('hex')}`, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 }
  });
  assert.equal(r.status(), 201, 'registreren');
  const lijf = await r.json();
  if (persoon) await geefPersoon(ctx.request, URL);
  const staat = await ctx.storageState();
  await ctx.close();
  return { staat, straatnaam: lijf.straatnaam };
}

async function open(staat, { breed = 390, thema = 'nacht', cpu = 1, pad = PAD } = {}) {
  const context = await browser.newContext({ storageState: staat, viewport: { width: breed, height: breed < 1024 ? 844 : 900 },
    colorScheme: thema === 'dag' ? 'light' : 'dark' });
  const page = await context.newPage();
  const fouten = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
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
  await page.waitForFunction(() => window.OW && OW.gestart === true && OW.maker && OW.maker.st && OW.maker.st.popSl);
  return { context, page, fouten };
}

const mediaan = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : NaN; };
const persoon = page => page.evaluate(() => OW.maker.st.persoon);

test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); });

test('390 en 1440, Nacht en Dag: vijf tabs met tegels, de pop, geen fout, niet zijwaarts scrollen', async () => {
  const { staat } = await registreer('Mk');
  for (const breed of [390, 1440]) for (const thema of ['nacht', 'dag']) {
    const { context, page, fouten } = await open(staat, { breed, thema });
    try {
      assert.equal(await page.title(), 'Je personage · Onderwereld');
      assert.equal(await page.locator('h1').count(), 1);
      assert.equal(await page.locator('h1').textContent(), 'Je personage');
      assert.deepEqual(await page.locator('[role="tab"]').allTextContents(), ['Lichaam', 'Gezicht', 'Haar', 'Stijl', 'Naam']);
      for (const tab of ['lichaam', 'gezicht', 'haar', 'stijl', 'naam']) {
        await page.locator(`[data-tab="${tab}"]`).click();
        const uit = await page.evaluate(t => ({
          tegels: document.querySelectorAll(`[data-paneel="${t}"]:not([hidden]) [data-groep]`).length,
          naam: !!document.querySelector(`[data-paneel="${t}"]:not([hidden]) #mk-naam`),
          scroll: [document.documentElement.scrollWidth, innerWidth]
        }), tab);
        if (tab === 'naam') assert.ok(uit.naam, 'het naamveld');
        else assert.ok(uit.tegels >= 10, `${tab}: ${uit.tegels} tegels`);
        assert.ok(uit.scroll[0] <= uit.scroll[1], `zijwaarts scrollen op ${breed} ${thema} ${tab}: ${uit.scroll}`);
      }
      const vorm = await page.evaluate(() => {
        const t = document.querySelector('.mk-toneel').getBoundingClientRect(), b = document.querySelector('.mk-blad').getBoundingClientRect();
        const c = document.querySelector('[data-pop="heel"]');
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let gevuld = 0; for (let i = 3; i < d.length; i += 4 * 7) if (d[i] > 0) gevuld++;
        return { naast: b.left >= t.right - 1, onder: b.top >= t.bottom - 1, popH: c.getBoundingClientRect().height, gevuld };
      });
      if (breed === 390) assert.ok(vorm.onder, 'op 390 staat het blad onder het toneel');
      else assert.ok(vorm.naast, 'op 1440 staat het blad naast het toneel');
      assert.ok(vorm.popH >= (breed === 390 ? 230 : 560), `de pop is groot: ${vorm.popH}px`);
      assert.ok(vorm.gevuld > 500, 'de pop is getekend');
      assert.deepEqual(await page.evaluate(() => window.__csp), []);
      assert.deepEqual(fouten, []);
      assert.deepEqual(await page.evaluate(() => OW.fouten), []);
    } finally { await context.close(); }
  }
});

test('een tik licht binnen 50 ms op en de pop ververst binnen 120 ms; dertig snelle tikken tekenen niet dertig keer', async () => {
  const { staat } = await registreer('Mkt');
  const { context, page, fouten } = await open(staat, { breed: 1440 });
  try {
    await page.waitForTimeout(2500);         // rust: miniaturen en voorspellingen staan klaar, zoals bij iemand die even kijkt
    const tik = async sel => { await page.locator(sel).click(); await page.waitForTimeout(400); };
    for (const h of ['h01', 'h09', 'h03', 'h12', 'h06']) await tik(`[data-rij="huid"] [data-w="${h}"]`);
    for (const b of ['smal', 'breed', 'stevig']) await tik(`[data-rij="bouw"] [data-w="${b}"]`);
    await page.locator('[data-tab="haar"]').click();
    await page.waitForTimeout(2000);
    for (const k of ['blond', 'rood', 'grijs']) await tik(`[data-rij="haarkleur"] [data-w="${k}"]`);
    const zicht = await page.evaluate(() => [...document.querySelectorAll('[data-rij="kapsel"] [role="radio"]')].map(b => b.getAttribute('data-w')));
    for (const k of [zicht[1], zicht[6], zicht[10]]) await tik(`[data-rij="kapsel"] [data-w="${k}"]`);
    const s = await page.evaluate(() => ({ tegel: OW.maker.stats.tegel.slice(), pop: OW.maker.stats.pop.slice() }));
    console.log(`# tegel (ms): ${s.tegel.join(', ')}; mediaan ${mediaan(s.tegel)}`);
    console.log(`# pop (ms): ${s.pop.join(', ')}; mediaan ${mediaan(s.pop)}`);
    assert.ok(s.tegel.length >= 14 && s.pop.length >= 14, `gemeten: ${s.tegel.length} tegels, ${s.pop.length} poppen`);
    assert.ok(mediaan(s.tegel) <= 50, `tegel mediaan ${mediaan(s.tegel)} ms`);
    assert.ok(mediaan(s.pop) <= 120, `pop mediaan ${mediaan(s.pop)} ms`);
    const voor = await page.evaluate(() => OW.maker.stats.getekend);
    for (let i = 0; i < 30; i++) await page.locator(`[data-rij="kapsel"] [data-w="${zicht[i % zicht.length]}"]`).dispatchEvent('click');
    await page.waitForTimeout(900);
    const na = await page.evaluate(() => ({ kapsel: OW.maker.st.persoon.haar.kapsel, sl: OW.maker.st.popSl, wil: OW.Persoon.spec(OW.maker.st.persoon).sleutel, getekend: OW.maker.stats.getekend }));
    assert.equal(na.kapsel, zicht[29 % zicht.length]);
    assert.ok(na.sl.startsWith(na.wil + '|'), 'de pop toont de laatste keuze');
    assert.ok(na.getekend - voor < 30, `${na.getekend - voor} keer getekend voor 30 tikken`);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('verras me per tab en helemaal; ongedaan maken en opnieuw met knoppen en Ctrl+Z', async () => {
  const { staat } = await registreer('Mkv');
  const { context, page, fouten } = await open(staat, { breed: 1440 });
  try {
    const begin = await persoon(page);
    assert.equal(await page.locator('[data-mk="ongedaan"]').getAttribute('aria-disabled'), 'true');
    await page.locator('[data-tab="haar"]').click();
    let p = begin;
    for (let i = 0; i < 6 && JSON.stringify(p.haar) === JSON.stringify(begin.haar); i++) { await page.locator('[data-mk="verras"]').click(); p = await persoon(page); }
    assert.notDeepEqual(p.haar, begin.haar, 'het haar is anders');
    assert.deepEqual([p.lijf, p.huid, p.gezicht, p.kenmerken], [begin.lijf, begin.huid, begin.gezicht, begin.kenmerken], 'de rest bleef gelijk');
    await page.locator('[data-mk="verras-alles"]').click();
    const alles = await persoon(page);
    assert.notEqual(JSON.stringify(alles), JSON.stringify(p));
    assert.equal(alles.naam, begin.naam, 'de naam blijft');
    // ongedaan: terug naar p; opnieuw: weer alles
    await page.locator('[data-mk="ongedaan"]').click();
    assert.deepEqual(await persoon(page), p);
    await page.locator('[data-mk="opnieuw"]').click();
    assert.deepEqual(await persoon(page), alles);
    await page.locator('h1').click();
    await page.keyboard.press('Control+KeyZ');
    assert.deepEqual(await persoon(page), p);
    await page.keyboard.press('Control+Shift+KeyZ');
    assert.deepEqual(await persoon(page), alles);
    // R verrast de open tab
    await page.keyboard.press('KeyR');
    const r = await persoon(page);
    assert.deepEqual([r.lijf, r.huid, r.gezicht], [alles.lijf, alles.huid, alles.gezicht]);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('draaien, inzoomen en houdingen; tabs en keuzes met het toetsenbord', async () => {
  const { staat } = await registreer('Mkd');
  const { context, page, fouten } = await open(staat, { breed: 390 });
  try {
    const kant = () => page.evaluate(() => [OW.maker.st.kant, document.querySelector('[data-s="kant"]').textContent]);
    await page.locator('[data-mk="draai"][data-arg="1"]').click();
    assert.deepEqual(await kant(), ['zij', 'Zijkant']);
    await page.locator('h1').click();
    await page.keyboard.press('KeyE');
    assert.deepEqual(await kant(), ['achter', 'Achterkant']);
    await page.keyboard.press('KeyQ');
    await page.keyboard.press('KeyQ');
    assert.deepEqual(await kant(), ['voor', 'Voorkant']);
    await page.waitForTimeout(300);
    assert.match(await page.evaluate(() => OW.maker.st.popSl), /\|voor\|/);
    await page.keyboard.press('KeyZ');
    assert.equal(await page.locator('.mk-toneel').getAttribute('data-zoom'), 'ja');
    await page.waitForFunction(() => /\|buste\|/.test(OW.maker.st.popSl));
    await page.locator('[data-mk="zoom"]').click();
    assert.equal(await page.locator('.mk-toneel').getAttribute('data-zoom'), 'nee');
    await page.locator('[data-houding="armen"]').click();
    await page.waitForFunction(() => /\|armen\|/.test(OW.maker.st.popSl));
    assert.equal(await page.locator('[data-houding="armen"]').getAttribute('aria-pressed'), 'true');
    assert.equal((await persoon(page)).lijf.houding, 'los', 'bekijken verandert je personage niet');
    // tabs met pijltjes
    await page.locator('[data-tab="lichaam"]').focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.evaluate(() => [OW.maker.st.tab, document.activeElement.getAttribute('data-tab')].join()), 'gezicht,gezicht');
    await page.keyboard.press('ArrowRight');
    // een keuze met pijltjes: de oogkleur van hazel naar groen... in de haarkleur: één stap verder
    const was = (await persoon(page)).haar.kleur;
    await page.locator('[data-rij="haarkleur"] [tabindex="0"]').focus();
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(200);
    const nu = (await persoon(page)).haar.kleur;
    assert.notEqual(nu, was);
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-checked')), 'true');
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-w')), nu);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('bewaren: na een keuze vanzelf op de server; na herladen staat hij er nog', async () => {
  const { staat } = await registreer('Mkb');
  const { context, page, fouten } = await open(staat, { breed: 390 });
  try {
    await page.locator('[data-rij="huid"] [data-w="h11"]').click();
    await page.locator('[data-tab="stijl"]').click();
    await page.locator('[data-rij="bril"] [data-w="rond"]').click();
    await page.locator('[data-rij="piercing"] [data-w="oorlel"]').click();
    await page.waitForFunction(() => OW.maker.stats.bewaard >= 1 && OW.maker.st.bewaar.status === 'klaar', null, { timeout: 8000 });
    assert.match(await page.locator('[data-s="bewaar"]').textContent(), /Bewaard/);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.OW && OW.gestart === true && OW.maker && OW.maker.st);
    const p = await persoon(page);
    assert.equal(p.huid, 'h11');
    assert.deepEqual(p.kenmerken.map(k => k.soort).sort(), ['bril', 'piercing']);
    assert.equal(await page.evaluate(() => S.profiel.char.huid), 'h11');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('nieuw account: straatnaam bezet met voorstellen; Klaar bewaart en onthult; daarna geen "Wie ben jij?" meer', async () => {
  const ander = await registreer('Mkz');
  const { staat } = await registreer('Mkn', { persoon: false });
  const { context, page, fouten } = await open(staat, { breed: 390 });
  try {
    assert.match(await page.locator('[data-s="bewaar"]').textContent(), /kies op het eind je straatnaam/);
    await page.locator('[data-rij="huid"] [data-w="h08"]').click();
    await page.locator('[data-tab="naam"]').click();
    const veld = page.locator('#mk-naam');
    await veld.fill(ander.straatnaam);
    await page.waitForFunction(() => /al van iemand anders/.test(document.getElementById('mk-naam-s').textContent));
    const voorstel = page.locator('.mk-voorstel .mk-chip');
    assert.equal(await voorstel.count(), 3);
    assert.equal(await veld.getAttribute('aria-invalid'), 'true');
    const keuze = await voorstel.first().textContent();
    await voorstel.first().click();
    assert.equal(await veld.inputValue(), keuze);
    await page.locator('[data-actie="mk-klaar"]').click();
    await page.waitForFunction(() => !document.querySelector('[data-s="onthul"]').hidden);
    assert.equal(await page.locator('[data-s="onthulnaam"]').textContent(), keuze);
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'De straat op');
    const char = await page.evaluate(() => S.profiel.char);
    assert.equal(char.huid, 'h08');
    assert.equal(char.naam, keuze);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('[data-s="onthul"]').isHidden(), true);
    await page.goto(URL + '/game', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.OW && OW.gestart === true);
    assert.equal(new globalThis.URL(page.url()).pathname, '/game', 'geen omleiding meer naar "Wie ben jij?"');
    assert.deepEqual(fouten.filter(f => !/status of 409/.test(f)), []);
  } finally { await context.close(); }
});

test('tab Stijl: je kast van de server, aan- en uittrekken in één tik, met een link naar de winkels', async () => {
  const { staat, straatnaam } = await registreer('MkKast');
  // startgeld voor één T-shirt, rechtstreeks in de database van de testserver (OW_TEST_DB_NAAM)
  const { SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');
  const db = require('../../server/db/pool').maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, naam: DB_NAAM }, null, { connectionLimit: 1 });
  try {
    const id = Number((await db.q('SELECT id FROM accounts WHERE straatnaam = ?', [straatnaam]))[0].id);
    await require('../../server/lib/opdracht').voer(db, { accountId: id, sleutel: null, route: 'test/maker-kast', nu: Date.now() }, o => o.boek('zwart', 500000, 'start'));
  } finally { await db.sluit(); }
  const { context, page, fouten } = await open(staat, { breed: 390, pad: PAD + '?tab=stijl' });
  try {
    await page.waitForSelector('[data-s="kast"] .mk-kast__titel');
    assert.equal(await page.locator('[data-s="kast"] a[href="/game/jij/uitrusting?tab=winkels"]').count(), 1, 'link naar de winkels');
    await page.waitForSelector('[data-s="kast"] .mk-kast__leeg');
    // een T-shirt kopen (startgeld) en de maker opnieuw openen: het stuk staat in de kast, nog niet aan
    const k = await page.evaluate(async () => { try { await OW.api.post('/api/uitrusting/koop', { stuk: 'tee', variant: 'wit', winkel: 'lange-markt', munt: 'zwart' }); return 'ok'; } catch (e) { return e.fout || String(e); } });
    assert.equal(k, 'ok', 'kopen');
    await page.reload({ waitUntil: 'networkidle' });
    const knop = page.locator('[data-mk="kast"][data-arg="tee|wit"]');
    await knop.waitFor();
    assert.equal(await knop.getAttribute('aria-pressed'), 'false');
    const sl0 = await page.evaluate(() => OW.maker.st.aanSl);
    await knop.click();
    assert.equal(await knop.getAttribute('aria-pressed'), 'true', 'meteen aan');
    assert.notEqual(await page.evaluate(() => OW.maker.st.aanSl), sl0, 'de pop draagt het stuk');
    await page.waitForFunction(() => !OW.maker.st.kast.bezig);
    const aan = await page.evaluate(() => OW.api.get('/api/uitrusting').then(d => d.kast.aan));
    assert.deepEqual(aan.bovenlijf, { id: 'tee', variant: 'wit' }, 'de server weet dat je hem draagt');
    await knop.click();
    await page.waitForFunction(() => !OW.maker.st.kast.bezig);
    assert.equal(await knop.getAttribute('aria-pressed'), 'false', 'weer uit');
    assert.deepEqual(fouten.filter(f => !/status of 409/.test(f)), []);
  } finally { await context.close(); }
});

test('kapsels: elke miniatuur is getekend, ook na "Alle 20" (Afro en Afro met fade bleven leeg na een morph)', async () => {
  const { staat } = await registreer('MkKap');
  const { context, page } = await open(staat, { breed: 1440, pad: PAD + '?tab=haar' });
  try {
    await page.click('[data-mk="alle"][data-arg="kapsel"]');
    const tegels = page.locator('[data-groep="kapsel"]');
    const n = await tegels.count();
    for (let i = 0; i < n; i++) await tegels.nth(i).scrollIntoViewIfNeeded();
    await page.waitForFunction(() => [...document.querySelectorAll('[data-groep="kapsel"] canvas')].every(c => c.classList.contains('is-klaar')), null, { timeout: 15000 });
    const leeg = await page.evaluate(() => [...document.querySelectorAll('[data-groep="kapsel"]')].filter(b => {
      const c = b.querySelector('canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let x = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 20) x++;
      return x < c.width * c.height * 0.2;
    }).map(b => b.dataset.w));
    assert.deepEqual(leeg, []);
  } finally { await context.close(); }
});
