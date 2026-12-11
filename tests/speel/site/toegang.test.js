'use strict';
// M5-03 in de browser, op een eigen server (poort 3295) met een eigen tijdelijke database.
//  1. registreren met vier velden: Toon en Verberg, de naamcontrole, de teller; daarna de herstelcode één keer, en met
//     "Ik heb hem bewaard" direct in het spel bij "Wie ben jij?";
//  2. zonder JavaScript: dezelfde koppen, fouten bij het veld, registreren en inloggen werken als gewoon formulier;
//  3. niet zijwaarts scrollen op 390 en 1440 (registreren, inloggen, wachtwoord vergeten, Mijn account); geen fout in de
//     console, geen schending van het beveiligingsbeleid, geen verzoek naar een andere host;
//  4. de schermbeelden docs/revamp/bouw/beeld/site-{registreren,inloggen,account}-390.png.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');
const { dbEnv, geheimenEnv, tijdelijkeDb } = require('../../hulp/omgeving');
const { startServer, wachtOp } = require('../../hulp/server');

const POORT = 3295;
const WW = 'paars konijn op de fiets';
const BEELD = path.join(__dirname, '..', '..', '..', 'docs', 'revamp', 'bouw', 'beeld');

let tdb, server, URL, browser, MAILMAP;
test.before(async () => {
  tdb = await tijdelijkeDb('toegang');
  MAILMAP = fs.mkdtempSync(path.join(os.tmpdir(), 'ow-toegang-mail-'));
  server = await startServer({ poort: POORT, wachtMs: 60000,
    env: Object.assign(dbEnv(tdb.naam), geheimenEnv(), { OW_DEV: '1', OW_TEST: '1', OW_MAIL_MAP: MAILMAP }) });
  if (server.gestopt()) throw new Error('server start niet');
  await wachtOp(() => /"database verbonden"/.test(server.uitvoer()) || server.gestopt(), { ms: 120000, stap: 100 });
  URL = server.url;
  browser = await chromium.launch();
});
test.after(async () => {
  if (browser) await browser.close();
  if (server) await server.stop();
  if (tdb) await tdb.weg();
  if (MAILMAP) fs.rmSync(MAILMAP, { recursive: true, force: true });
});

const uniek = p => `${p}_${crypto.randomBytes(4).toString('hex')}`;

async function open({ breed = 390, script = true } = {}) {
  const context = await browser.newContext({ viewport: { width: breed, height: breed < 1024 ? 844 : 900 }, colorScheme: 'dark',
    javaScriptEnabled: script, deviceScaleFactor: breed < 1024 ? 2 : 1 });
  const page = await context.newPage();
  const fouten = [], vreemd = [];
  page.on('console', m => { if (m.type() === 'error' && !/status of 4\d\d/.test(m.text())) fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  await page.route('**/*', route => {
    const u = route.request().url();
    if (u.startsWith(URL) || u.startsWith('data:') || u.startsWith('blob:')) return route.continue();
    vreemd.push(u);
    return route.abort();
  });
  if (script) {
    await page.addInitScript(() => {
      window.__csp = [];
      document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));
    });
  }
  return { context, page, fouten, vreemd };
}

const zijwaarts = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

// schermbeeld tot het eind van <main> (de voet is overal gelijk)
async function kiek(page, naam) {
  fs.mkdirSync(BEELD, { recursive: true });
  const h = await page.evaluate(() => Math.ceil(document.querySelector('main').getBoundingClientRect().bottom + scrollY));
  await page.screenshot({ path: path.join(BEELD, naam), fullPage: true, clip: { x: 0, y: 0, width: page.viewportSize().width, height: h } });
}

test('registreren met script: Toon, naamcontrole, teller, herstelcode en dan direct "Wie ben jij?"', async () => {
  const { context, page, fouten, vreemd } = await open();
  try {
    await page.goto(URL + '/registreren', { waitUntil: 'networkidle' });
    assert.equal(await zijwaarts(page), 0);
    await kiek(page, 'site-registreren-390.png');
    // Toon en Verberg: het veld wordt zichtbaar en weer verborgen
    await page.fill('#r-ww', 'kort');
    await page.click('[data-toon="r-ww"]');
    assert.equal(await page.getAttribute('#r-ww', 'type'), 'text');
    assert.equal(await page.textContent('[data-toon="r-ww"]'), 'Verberg');
    await page.click('[data-toon="r-ww"]');
    assert.equal(await page.getAttribute('#r-ww', 'type'), 'password');
    assert.equal(await page.textContent('#r-ww-teller'), 'Nog 6 tekens');
    await page.fill('#r-ww', WW);
    assert.equal(await page.textContent('#r-ww-teller'), 'Lang genoeg');
    // naamcontrole 400 ms na de laatste toets
    const naam = uniek('Brw');
    await page.fill('#r-naam', naam);
    await page.waitForFunction(() => document.querySelector('[data-naam-status]').textContent === 'Deze naam is nog vrij.');
    // Verzin er een vult een vrije naam in
    await page.click('[data-verzin]');
    await page.waitForFunction(n => document.querySelector('#r-naam').value !== n, naam);
    await page.waitForFunction(() => document.querySelector('[data-naam-status]').textContent === 'Deze naam is nog vrij.');
    await page.fill('#r-naam', naam);
    await page.selectOption('#r-maand', '4');
    await page.fill('#r-jaar', '1996');
    await page.click('#regForm button[type=submit]');
    await page.waitForSelector('[data-code]');
    const code = (await page.textContent('[data-code]')).trim();
    assert.match(code, /^[A-HJ-NP-Z2-9]{4}(-[A-HJ-NP-Z2-9]{4}){3}$/);
    assert.equal(await page.textContent('h1'), 'Welkom in de onderwereld');
    assert.equal(await zijwaarts(page), 0);
    // Kopieer staat er met script; Download werkt als formulier
    assert.equal(await page.isVisible('[data-kopieer]'), true);
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-download]')]);
    assert.equal(download.suggestedFilename(), 'onderwereld-herstelcode.txt');
    // Ik heb hem bewaard: direct in het spel bij "Wie ben jij?"
    await page.click('[data-bewaard]');
    await page.waitForURL(u => new globalThis.URL(u).pathname === '/game/wie-ben-jij', { timeout: 20000 });
    assert.deepEqual(await page.evaluate(() => window.__csp || []), []);
    // Mijn account
    await page.goto(URL + '/account', { waitUntil: 'networkidle' });
    assert.match(await page.textContent('main'), new RegExp(`Ingelogd als ${naam}`));
    assert.equal(await zijwaarts(page), 0);
    await kiek(page, 'site-account-390.png');
    assert.deepEqual(await page.evaluate(() => window.__csp), []);
    assert.deepEqual(fouten, []);
    assert.deepEqual(vreemd, []);
  } finally {
    await context.close();
  }
});

test('zonder JavaScript: zelfde koppen, fouten bij het veld, registreren en inloggen werken', async () => {
  const met = await open();
  const zonder = await open({ script: false });
  try {
    for (const p of ['/registreren', '/inloggen', '/wachtwoord-vergeten', '/gebruikersnaam-vergeten', '/herroepen']) {
      await met.page.goto(URL + p);
      await zonder.page.goto(URL + p);
      const koppen = pg => pg.$$eval('main h1, main h2, main label, main legend', l => l.map(e => e.textContent.trim()));
      assert.deepEqual(await koppen(zonder.page), await koppen(met.page), p);
    }
    const page = zonder.page;
    await page.goto(URL + '/registreren');
    assert.equal(await page.isVisible('[data-verzin]'), false, 'knoppen die script nodig hebben zijn er niet');
    await page.fill('#r-naam', 'a b');
    await page.fill('#r-ww', 'kort');
    await page.click('#regForm button[type=submit]');
    await page.waitForSelector('.veld--fout');
    assert.equal((await page.textContent('#r-naam-fout')).trim(), 'Fout: Alleen letters, cijfers en _ mogen. Spaties ook niet.');
    assert.match(await page.textContent('#r-ww-fout'), /Nog 6 te gaan\./);
    assert.match(await page.textContent('#r-geb-fout'), /Kies je geboortemaand\./);
    assert.equal(await page.getAttribute('#r-naam', 'aria-invalid'), 'true');
    assert.match(await page.getAttribute('#r-naam', 'aria-describedby'), /r-naam-fout/);
    const naam = uniek('Kaal');
    await page.fill('#r-naam', naam);
    await page.fill('#r-ww', WW);
    await page.selectOption('#r-maand', '2');
    await page.fill('#r-jaar', '1990');
    await page.click('#regForm button[type=submit]');
    await page.waitForSelector('[data-code]');
    assert.equal(await page.getAttribute('[data-bewaard]', 'href'), '/game');
    // uitloggen en weer inloggen, zonder script
    await page.goto(URL + '/account');
    await page.click('form[data-formulier="uitloggen"] button');
    await page.waitForURL(URL + '/');
    await page.goto(URL + '/inloggen?terug=/account');
    await page.fill('#l-naam', naam);
    await page.fill('#l-ww', 'verkeerd wachtwoord hier');
    await page.click('#logForm button[type=submit]');
    await page.waitForSelector('#l-ww-fout:not([hidden])');
    assert.match(await page.textContent('#l-ww-fout'), /Deze combinatie van naam en wachtwoord kennen we niet\./);
    await page.fill('#l-ww', WW);
    await page.click('#logForm button[type=submit]');
    await page.waitForURL(URL + '/account');
    assert.match(await page.textContent('main'), new RegExp(`Ingelogd als ${naam}`));
  } finally {
    await met.context.close();
    await zonder.context.close();
  }
});

test('geen zijwaarts scrollen op 390 en 1440, ook met fouten; schermbeeld van inloggen', async () => {
  for (const breed of [390, 1440]) {
    const { context, page, fouten } = await open({ breed });
    try {
      for (const p of ['/registreren', '/inloggen', '/wachtwoord-vergeten', '/gebruikersnaam-vergeten', '/herroepen']) {
        await page.goto(URL + p, { waitUntil: 'networkidle' });
        assert.equal(await zijwaarts(page), 0, `${p} op ${breed}`);
      }
      await page.goto(URL + '/inloggen', { waitUntil: 'networkidle' });
      await page.fill('#l-naam', 'Iemand_met_een_naam_');
      await page.fill('#l-ww', 'verkeerd wachtwoord hier');
      await page.click('#logForm button[type=submit]');
      await page.waitForSelector('#l-ww-fout:not([hidden])');
      assert.equal(await zijwaarts(page), 0, `inloggen met fout op ${breed}`);
      if (breed === 390) {
        await page.goto(URL + '/inloggen', { waitUntil: 'networkidle' });
        await kiek(page, 'site-inloggen-390.png');
      }
      // ingelogd: Mijn account
      const naam = uniek('Brd');
      const r = await context.request.post(URL + '/api/registreer', { headers: { Origin: URL, 'X-OW': '1' }, data: { naam, ww: WW, maand: 3, jaar: 1992 } });
      assert.equal(r.status(), 201);
      await page.goto(URL + '/account', { waitUntil: 'networkidle' });
      await page.click('summary:has-text("Wachtwoord veranderen")');
      assert.equal(await zijwaarts(page), 0, `account op ${breed}`);
      assert.deepEqual(fouten, []);
    } finally {
      await context.close();
    }
  }
});
