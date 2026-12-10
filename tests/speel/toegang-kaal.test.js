'use strict';
// M0-06 en M0-08 in de browser: registreren, uitloggen, inloggen en herstellen met de herstelcode via de kale pagina's
// op de testserver (3199). Ook: te jong krijgt het scherm "Nog even geduld", geen consolefout en geen CSP-melding.
// Eén Chromium, twee accounts per run.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { chromium } = require('playwright');
const { URL } = require('../hulp/omgeving');

const WW = 'paars konijn op de fiets';
const NIEUW = 'groene appel in de regen';

let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); });

async function nieuwePagina() {
  const context = await browser.newContext({ viewport: { width: 360, height: 740 }, acceptDownloads: true });
  const page = await context.newPage();
  const fouten = [];
  // een 4xx van de API is hier verwacht (foute invoer, uitgelogd, te jong); scriptfouten en CSP-meldingen niet
  page.on('console', m => {
    if (m.type() === 'error' && !/^Failed to load resource: the server responded with a status of 4\d\d/.test(m.text())) fouten.push(m.text());
  });
  page.on('pageerror', e => fouten.push(e.message));
  // alleen de eigen server
  await page.route('**/*', route => (route.request().url().startsWith(URL) ? route.continue() : route.abort()));
  return { context, page, fouten };
}

test('registreren, uitloggen, inloggen en herstellen met de herstelcode via de kale pagina\'s', async () => {
  const { context, page, fouten } = await nieuwePagina();
  const naam = `Kaal_${crypto.randomBytes(4).toString('hex')}`;
  try {
    // R1: vier velden, met het toetsenbord
    await page.goto(URL + '/registreren');
    await page.getByLabel('Gebruikersnaam').fill(naam);
    await page.getByLabel('Wachtwoord', { exact: true }).fill('kort');
    await page.getByLabel('Maand').selectOption('4');
    await page.getByLabel('Jaar').fill('1996');
    await page.getByRole('button', { name: 'Account aanmaken' }).click();
    await page.getByText('Je wachtwoord moet minstens 10 tekens hebben. Nog 6 te gaan.').waitFor();
    assert.equal(await page.getByLabel('Wachtwoord', { exact: true }).getAttribute('aria-invalid'), 'true');
    await page.getByLabel('Wachtwoord', { exact: true }).fill(WW);
    await page.getByRole('button', { name: 'Toon' }).click();
    assert.equal(await page.locator('#reg_ww').getAttribute('type'), 'text');
    await page.getByLabel('Wachtwoord', { exact: true }).press('Enter');

    // R2: herstelcode, één keer
    await page.getByRole('heading', { name: 'Bewaar je herstelcode' }).waitFor();
    const code = (await page.locator('#r2_code').textContent()).trim();
    assert.match(code, /^[A-HJ-NP-Z2-9]{4}(-[A-HJ-NP-Z2-9]{4}){3}$/);
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download als bestand' }).click()]);
    assert.equal(download.suggestedFilename(), 'onderwereld-herstelcode.txt');
    await page.getByRole('button', { name: 'Ik heb hem bewaard' }).click();

    // ingelogd
    await page.waitForURL(URL + '/inloggen');
    await page.getByText('Je bent ingelogd als').waitFor();
    assert.equal(await page.locator('#ik_naam').textContent(), naam.replace(/_/g, ' '));
    const cookies = await context.cookies();
    const ow = cookies.find(c => c.name === 'ow');
    assert.ok(ow && ow.httpOnly && ow.sameSite === 'Lax');

    // uitloggen
    await page.getByRole('button', { name: 'Uitloggen' }).click();
    await page.getByRole('heading', { name: 'Welkom terug' }).waitFor();
    await page.locator('#logForm').waitFor();
    assert.ok(!(await context.cookies()).some(c => c.name === 'ow'));

    // inloggen: eerst fout, dan goed
    await page.locator('#logForm').getByLabel('Gebruikersnaam').fill(naam);
    await page.locator('#logForm').getByLabel('Wachtwoord', { exact: true }).fill('verkeerd wachtwoord hier');
    await page.getByRole('button', { name: 'Inloggen' }).click();
    await page.getByText('Deze combinatie van naam en wachtwoord kennen we niet. Let op hoofdletters.').waitFor();
    assert.equal(await page.locator('#logForm').getByLabel('Wachtwoord', { exact: true }).inputValue(), '', 'wachtwoordveld leeg na een fout');
    await page.locator('#logForm').getByLabel('Wachtwoord', { exact: true }).fill(WW);
    await page.getByRole('button', { name: 'Inloggen' }).click();
    await page.getByText('Je bent ingelogd als').waitFor();
    await page.getByRole('button', { name: 'Uitloggen' }).click();
    await page.locator('#logForm').waitFor();

    // wachtwoord vergeten: herstelcode met kleine letters en spaties
    await page.getByRole('link', { name: 'Wachtwoord vergeten?' }).first().click();
    await page.waitForURL(URL + '/wachtwoord-vergeten');
    await page.getByRole('heading', { name: 'Met je herstelcode' }).waitFor();
    await page.locator('#herForm').getByLabel('Gebruikersnaam').fill(naam.toLowerCase());
    await page.getByLabel('Herstelcode').fill(code.toLowerCase().replace(/-/g, ' '));
    await page.getByLabel('Nieuw wachtwoord').fill(NIEUW);
    await page.getByRole('button', { name: 'Wachtwoord opslaan' }).click();
    await page.getByRole('heading', { name: 'Je wachtwoord is veranderd' }).waitFor();
    const nieuweCode = (await page.locator('#h5_code').textContent()).trim();
    assert.match(nieuweCode, /^[A-HJ-NP-Z2-9]{4}(-[A-HJ-NP-Z2-9]{4}){3}$/);
    assert.notEqual(nieuweCode, code);

    // inloggen met het nieuwe wachtwoord, naam staat al ingevuld
    await page.getByRole('button', { name: 'Inloggen' }).click();
    assert.equal(await page.locator('#logForm').getByLabel('Gebruikersnaam').inputValue(), naam);
    await page.locator('#logForm').getByLabel('Wachtwoord', { exact: true }).fill(NIEUW);
    await page.getByRole('button', { name: 'Inloggen' }).click();
    await page.getByText('Je bent ingelogd als').waitFor();

    // de oude herstelcode werkt niet meer
    const oud = await page.evaluate(async ([n, c]) => {
      const r = await fetch('/api/herstel', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-OW': '1' }, body: JSON.stringify({ naam: n, code: c, ww: 'nog een heel ander wachtwoord' }) });
      return r.status;
    }, [naam, code]);
    assert.equal(oud, 401);

    // geen zijwaarts scrollen op 360 px, geen fouten in de console (ook geen CSP-meldingen)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    assert.deepEqual(fouten, []);
  } finally {
    await context.close();
  }
});

test('te jong: het scherm "Nog even geduld" en geen account', async () => {
  const { context, page, fouten } = await nieuwePagina();
  try {
    await page.goto(URL + '/registreren?verder=/verhaal/start');
    const nu = new Date();
    await page.getByLabel('Gebruikersnaam').fill(`Jong_${crypto.randomBytes(3).toString('hex')}`);
    await page.getByLabel('Wachtwoord', { exact: true }).fill(WW);
    await page.getByLabel('Maand').selectOption(String(nu.getUTCMonth() + 1));
    await page.getByLabel('Jaar').fill(String(nu.getUTCFullYear() - 16));
    await page.getByRole('button', { name: 'Account aanmaken' }).click();
    await page.getByRole('heading', { name: 'Nog even geduld' }).waitFor();
    await page.getByText('Onderwereld is voor spelers vanaf 16 jaar. Je kunt nog geen account maken.').waitFor();
    assert.ok(await page.locator('#regForm').isHidden());
    assert.ok(!(await context.cookies()).some(c => c.name === 'ow'));
    assert.ok((await context.cookies()).some(c => c.name === 'ow_lft' && c.httpOnly));
    // opnieuw laden en een ouder jaar invullen helpt niet
    await page.reload();
    await page.getByLabel('Gebruikersnaam').fill(`Jong_${crypto.randomBytes(3).toString('hex')}`);
    await page.getByLabel('Wachtwoord', { exact: true }).fill(WW);
    await page.getByLabel('Maand').selectOption('1');
    await page.getByLabel('Jaar').fill('1990');
    await page.getByRole('button', { name: 'Account aanmaken' }).click();
    await page.getByRole('heading', { name: 'Nog even geduld' }).waitFor();
    assert.deepEqual(fouten, []);
  } finally {
    await context.close();
  }
});
