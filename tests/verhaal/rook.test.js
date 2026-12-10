'use strict';
// M0-09: rooktest van het bevroren verhaal De Bezorger op de nieuwe server (BOUWPLAN §3.4). Bewijst alleen dat de bestaande
// verhaalmodus ongewijzigd werkt: testaccount via de API, /verhaal/start, de verhaalpagina laadt en de wereld start, het
// titelscherm, de proloog (een cutscène) en hoofdstuk 1 bij Bella Napoli; de stand staat op de server en is er na herladen
// in een schone browser (zonder localStorage) nog.
//
// Netwerkfilter: elk verzoek buiten de paden van §3.4 laat de test falen. Google Fonts wordt geblokkeerd zoals op deze
// machine (het verhaal valt dan terug op de systeemletter); de enige consolefout die daarom mag, is de mislukte fontlading.
// WebGL draait hier in software (SwiftShader); de test vraagt daarom niets wat op beeldsnelheid leunt.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mysql = require('mysql2/promise');
const { chromium } = require('playwright');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');

// §3.4: /verhaal, /js/, /css/, /stad/vendor/, /img/, /audio/, /media/, /icons/, /fonts/, /manifest.webmanifest en de oude
// API-adressen van §3.2 (punt 4: fetch('/game') voor de lijst; punt 5: /api/...; punt 6: /verhaal/start en de sleutel)
const TOEGESTAAN = [
  /^\/verhaal(\/start)?$/, /^\/(js|css|img|audio|media|icons|fonts)\//, /^\/stad\/vendor\//, /^\/manifest\.webmanifest$/,
  /^\/game$/, /^\/api\/(me|state|session|version|flag|leaderboard|redeem|verhaal\/sleutel)$/
];
const GEBLOKKEERD = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
const FONTFOUT = /^Failed to load resource: net::ERR_FAILED$/;

let browser, db, cookies;
const naam = `Rook_${crypto.randomBytes(4).toString('hex')}`;
let accountId = null;

test.before(async () => {
  db = mysql.createPool({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, connectionLimit: 2, timezone: 'Z' });
  browser = await chromium.launch();
});
test.after(async () => {
  if (browser) await browser.close();
  if (accountId) await db.query('DELETE FROM accounts WHERE id = ?', [accountId]);
  await db.end();
});

// een schone browser met het netwerkfilter en de consolewacht
async function venster(metCookies) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  if (metCookies) await context.addCookies(metCookies);
  const page = await context.newPage();
  const buiten = [], fouten = [];
  await page.route('**/*', route => {
    const u = route.request().url();
    if (u.startsWith(URL + '/')) {
      const pad = u.slice(URL.length).split('?')[0];
      if (TOEGESTAAN.some(re => re.test(pad))) return route.continue();
      buiten.push(pad);
      return route.abort();
    }
    if (!GEBLOKKEERD.test(u)) buiten.push(u);
    return route.abort();
  });
  page.on('console', m => { if (m.type() === 'error' && !FONTFOUT.test(m.text())) fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  return { context, page, buiten, fouten };
}

const verhaalStand = async () => {
  const [r] = await db.query('SELECT stand, rev FROM verhaal_stand WHERE account_id = ?', [accountId]);
  return r.length ? { stand: JSON.parse(r[0].stand), rev: +r[0].rev } : null;
};

// /verhaal/start → /verhaal → de wereld is gebouwd (het laadscherm #boot is weg en STAD draait)
async function openVerhaal(page) {
  await page.goto(URL + '/verhaal/start');
  await page.waitForURL(URL + '/verhaal', { timeout: 15000 });
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 45000 });
  assert.equal(await page.evaluate(() => typeof STAD === 'object' && !!document.querySelector('#stadWorld canvas')), true, 'de wereld draait');
}

test('het verhaal laadt op de nieuwe server, de proloog speelt en hoofdstuk 1 start bij Bella Napoli', { timeout: 120000 }, async () => {
  // testaccount via de API; de sessiecookie komt in de browser
  const reg = await browser.newContext();
  const r = await reg.request.post(URL + '/api/registreer', {
    headers: { 'X-OW': '1', Origin: URL }, data: { naam, ww: 'paars konijn op de fiets', maand: 5, jaar: '1995' }
  });
  assert.equal(r.status(), 201, await r.text());
  cookies = await reg.cookies();
  await reg.close();
  accountId = (await db.query('SELECT id FROM accounts WHERE naam_klein = ?', [naam.toLowerCase()]))[0][0].id;

  const { context, page, buiten, fouten } = await venster(cookies);
  try {
    await openVerhaal(page);
    assert.ok(await page.evaluate(() => typeof localStorage.getItem('ow_token') === 'string'), 'verhaalsleutel in ow_token');
    await page.getByRole('button', { name: /^begin$/i }).click();
    await page.getByRole('button', { name: /ja, speel/i }).click();
    // de proloog is een cutscène (met de verslaggever); overslaan met Escape zoals een speler
    await page.waitForFunction(() => S.story.step === 's1_p', null, { timeout: 15000 });
    await page.getByText(/overslaan/i).first().waitFor({ timeout: 15000 });
    const tot = Date.now() + 30000;
    const inCutscene = () => page.evaluate(() => S.story.step !== 's1_h1' || !!(STAD.cut && STAD.cut.active && STAD.cut.active()));
    while (Date.now() < tot && (await inCutscene())) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(400);
    }
    assert.equal(await page.evaluate(() => S.story.step), 's1_h1', 'hoofdstuk 1 is begonnen');
    // Luca staat buiten bij Bella Napoli, met de knop om naar binnen te gaan (zichtbare tekst, dus innerText)
    await page.waitForFunction(() => /pizzeria bella napoli/i.test(document.body.innerText), null, { timeout: 20000 }).catch(async e => {
      console.log('DEBUG', await page.evaluate(() => JSON.stringify({ st: S.story.step, cut: typeof STAD.cut, ca: STAD.cut && STAD.cut.active && STAD.cut.active(), t: document.body.innerText.slice(0, 400) })));
      await page.screenshot({ path: '/tmp/claude-0/-home-claude/d46faa7c-a7d0-52d2-adad-6f3dcc84633d/scratchpad/rook.png' });
      throw e;
    });

    // opslaan op de server (het verhaal doet dat zelf, met een korte vertraging)
    let st = null;
    const tot2 = Date.now() + 20000;
    while (Date.now() < tot2) {
      st = await verhaalStand();
      if (st && st.stand.story && st.stand.story.step === 's1_h1' && st.stand.story.pos) break;
      await page.waitForTimeout(500);
    }
    assert.ok(st, 'er is een verhaalstand');
    assert.equal(st.stand.story.ch, 1);
    assert.equal(st.stand.story.step, 's1_h1');
    assert.ok(st.stand.story.pos && Number.isFinite(st.stand.story.pos.x), 'positie opgeslagen');
    assert.deepEqual(buiten, [], 'geen verzoek buiten de toegestane paden');
    assert.deepEqual(fouten, [], 'geen consolefout');
  } finally {
    await context.close();
  }
});

test('de stand blijft na herladen, ook in een schone browser', { timeout: 90000 }, async () => {
  assert.ok(cookies, 'de vorige test maakte het account');
  const voor = await verhaalStand();
  const { context, page, buiten, fouten } = await venster(cookies);       // geen localStorage: alles komt van de server
  try {
    await openVerhaal(page);
    const nu = await page.evaluate(() => ({ ch: S.story.ch, step: S.story.step, pos: S.story.pos }));
    assert.equal(nu.ch, 1);
    assert.equal(nu.step, 's1_h1');
    assert.deepEqual(nu.pos, voor.stand.story.pos, 'dezelfde positie');
    await page.waitForFunction(() => /je bent bij: hoofdstuk 1/i.test(document.body.innerText), null, { timeout: 10000 });
    // en nog een keer gewoon herladen in hetzelfde venster
    await page.reload();
    await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 45000 });
    assert.equal(await page.evaluate(() => S.story.step), 's1_h1');
    assert.deepEqual(buiten, [], 'geen verzoek buiten de toegestane paden');
    assert.deepEqual(fouten, [], 'geen consolefout');
  } finally {
    await context.close();
  }
});
