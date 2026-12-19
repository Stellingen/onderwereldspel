'use strict';
// M5-07 in de browser, op een eigen server (vrije poort tussen 3900 en 3999) met een eigen tijdelijke database en de
// nep-provider (OW_BETAAL=nep; er gaat nooit iets naar een echte betaalprovider).
//  1. /contact met en zonder script: onderwerp kiezen toont de vragen en velden die erbij horen (css), fouten bij het veld,
//     versturen werkt als gewoon formulier; geen zijwaarts schuiven op 390 en 1440; geen consolefout, geen andere host;
//  2. /lidmaatschap/betaald na een nep-betaling, /account met lidmaatschap en de schermen van opzeggen en herroepen:
//     site-check schoon, niet zijwaarts schuiven;
//  3. Beheer › Meldingen laadt, toont de melding en opent hem;
//  4. de schermbeelden docs/revamp/bouw/beeld/site-{contact,betaald,account-lid}-390.png.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { chromium } = require('playwright');
const { dbEnv, geheimenEnv, tijdelijkeDb } = require('../../hulp/omgeving');
const { startServer, wachtOp } = require('../../hulp/server');
const C = require('../../../scripts/site-check');
const { straatSleutel } = require('../../../server/routes/auth');

const BEELD = path.join(__dirname, '..', '..', '..', 'docs', 'revamp', 'bouw', 'beeld');
let tdb, server, URL, browser, MAILMAP;

async function vrij(poort) {
  return new Promise(ja => {
    const s = net.createServer().once('error', () => ja(false)).once('listening', () => s.close(() => ja(true)));
    s.listen(poort, '127.0.0.1');
  });
}

test.before(async () => {
  tdb = await tijdelijkeDb('m507s');
  MAILMAP = fs.mkdtempSync(path.join(os.tmpdir(), 'ow-m507s-mail-'));
  let poort = 3950;
  while (!(await vrij(poort))) poort++;
  if (poort > 3999) throw new Error('geen vrije poort');
  server = await startServer({ poort, wachtMs: 60000,
    env: Object.assign(dbEnv(tdb.naam), geheimenEnv(), { OW_DEV: '1', OW_TEST: '1', OW_MAIL_MAP: MAILMAP, OW_BETAAL: 'nep' }) });
  await wachtOp(() => /"database verbonden"/.test(server.uitvoer()) || server.gestopt(), { ms: 120000, stap: 100 });
  if (server.gestopt()) throw new Error('server start niet');
  URL = server.url;
  browser = await chromium.launch();
});
test.after(async () => {
  if (browser) await browser.close();
  if (server) await server.stop();
  if (tdb) await tdb.weg();
  if (MAILMAP) fs.rmSync(MAILMAP, { recursive: true, force: true });
});

const q = async (sql, p) => (await tdb.pool.query(sql, p))[0];
let nr = 0;
async function account({ rol = 'speler' } = {}) {
  nr++;
  const naam = `cs_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const straat = `Vos${nr}${crypto.randomBytes(2).toString('hex')}`.slice(0, 16);
  const r = await q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: straat, straatnaam_sleutel: straatSleutel(straat), ww_hash: 'x',
    geboren: '1990-03-01', voorwaarden_versie: 1, rol, email: `${naam}@example.test`, email_ok_op: new Date(), totp_geheim: rol === 'speler' ? null : Buffer.from('nep') }]);
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  const soort = rol === 'speler' ? 'spel' : 'beheer';
  await q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op, bevestigd_tot)
    VALUES (?, ?, ?, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 1 DAY, UTC_TIMESTAMP(3), ?)`, [sid, r.insertId, soort, soort === 'beheer' ? new Date(Date.now() + 6e5) : null]);
  if (soort === 'spel') await q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), r.insertId]);
  return { id: r.insertId, naam, straat, koekje: { name: soort === 'spel' ? 'ow' : 'owb', value: token, url: URL } };
}

async function open({ breed = 390, script = true, wie = null } = {}) {
  const context = await browser.newContext({ viewport: { width: breed, height: breed < 1024 ? 844 : 900 }, colorScheme: 'dark',
    javaScriptEnabled: script, deviceScaleFactor: breed < 1024 ? 2 : 1 });
  if (wie) await context.addCookies([wie.koekje].concat(wie.koekje.name === 'ow' ? [{ name: 'ow_in', value: '1', url: URL }] : []));
  const page = await context.newPage();
  const fouten = [], vreemd = [];
  page.on('console', m => { if (m.type() === 'error' && !/status of 4\d\d/.test(m.text())) fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  page.on('request', r => { if (!r.url().startsWith(URL) && !r.url().startsWith('data:')) vreemd.push(r.url()); });
  await page.route('**/*', route => (route.request().url().startsWith(URL) || route.request().url().startsWith('data:') ? route.continue() : route.abort()));
  return { context, page, fouten, vreemd };
}

async function geenSchuif(page, pad) {
  for (const breed of [390, 1440]) {
    await page.setViewportSize({ width: breed, height: breed === 390 ? 844 : 900 });
    await page.goto(URL + pad);
    const [sw, w] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    assert.ok(sw <= w, `${pad} ${breed}: scrollWidth ${sw} > ${w}`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
}
const check = (html, pad) => C.controleerHtml(html, pad, {}).vondsten.map(v => `[${v.soort} ${v.regel}] ${v.stuk}`);

test('/contact: onderwerp toont wat erbij hoort, fouten bij het veld, versturen zonder script', async () => {
  const met = await open();
  await geenSchuif(met.page, '/contact');
  await met.page.goto(URL + '/contact');
  assert.equal(await met.page.locator('[data-bij~="betaling"]').first().isVisible(), false);
  await met.page.locator('label.keuze', { hasText: 'Lidmaatschap of betaling' }).click();
  assert.equal(await met.page.locator('.bij[data-bij="betaling"]').isVisible(), true);
  assert.ok(await met.page.locator('details.vraag[data-bij~="betaling"]').first().isVisible());
  assert.equal(await met.page.locator('details.vraag[data-bij~="inloggen"]').first().isVisible(), false);
  await met.page.locator('label.keuze', { hasText: 'Een speler melden' }).click();
  assert.ok(await met.page.locator('#c-speler').isVisible());
  // het beeld voor het overleg: Iets werkt niet gekozen, een begonnen bericht
  await met.page.locator('label.keuze', { hasText: 'Iets werkt niet' }).click();
  await met.page.fill('#c-bericht', 'Sinds vanavond blijft de bank laden als ik geld wil ophalen.');
  await met.page.evaluate(() => scrollTo(0, 0));
  await met.page.waitForTimeout(200);
  await met.page.screenshot({ path: path.join(BEELD, 'site-contact-390.png'), fullPage: true });
  assert.deepEqual(met.fouten, []);
  assert.deepEqual(met.vreemd, []);
  await met.context.close();

  const zonder = await open({ script: false });
  await zonder.page.goto(URL + '/contact');
  await zonder.page.click('button[type="submit"]');
  await zonder.page.waitForLoadState();
  assert.match(await zonder.page.locator('#c-onderwerp-fout').innerText(), /Kies waar het over gaat\./);
  assert.match(await zonder.page.locator('#c-bericht-fout').innerText(), /Schrijf je bericht/);
  await zonder.page.locator('label.keuze', { hasText: 'Vraag of idee' }).click();
  await zonder.page.fill('#c-bericht', 'Komt er een seizoen twee van het verhaal? Ik ben benieuwd.');
  await zonder.page.click('button[type="submit"]');
  await zonder.page.waitForLoadState();
  const klaar = await zonder.page.content();
  assert.match(klaar, /Je bericht is binnen/);
  assert.match(klaar, /H-\d+/);
  assert.deepEqual(check(klaar, '/contact'), []);
  assert.deepEqual(zonder.fouten, []);
  await zonder.context.close();
});

test('betalen op de site: betaald, Mijn account met lidmaatschap, opzeggen en herroepen', async () => {
  const s = await account();
  const k = await (await fetch(URL + '/api/betaal/koop', { method: 'POST', headers: { cookie: `ow=${s.koekje.value}`, origin: URL, 'x-ow': '1', 'content-type': 'application/json' },
    body: JSON.stringify({ plan: 'hr_maand', direct: true }) })).json();
  assert.ok(k.betaling, JSON.stringify(k));

  const b = await open({ wie: s });
  // de nep-betaalpagina, zoals een speler hem ziet: Betaald, en terug naar de site
  await b.page.goto(new globalThis.URL(k.url, URL).href);
  await b.page.click('button[value="betaald"]');
  await b.page.waitForURL(/\/lidmaatschap\/betaald\?betaling=/);
  assert.equal(await b.page.locator('h1').textContent(), 'Je bent nu High roller');
  assert.deepEqual(check(await b.page.content(), '/lidmaatschap/betaald'), []);
  await b.page.screenshot({ path: path.join(BEELD, 'site-betaald-390.png'), fullPage: true });
  await geenSchuif(b.page, `/lidmaatschap/betaald?betaling=${k.betaling}`);

  await b.page.goto(URL + '/account');
  await b.page.locator('#lidmaatschap').scrollIntoViewIfNeeded();
  const knoppen = b.page.locator('#lidmaatschap .knop');
  assert.deepEqual(await knoppen.allInnerTexts(), ['Lidmaatschap opzeggen', 'Aankoop herroepen']);
  const [b1, b2] = [await knoppen.nth(0).boundingBox(), await knoppen.nth(1).boundingBox()];
  assert.ok(Math.abs(b1.width - b2.width) < 2 && Math.abs(b1.height - b2.height) < 2, 'even groot');
  await b.page.screenshot({ path: path.join(BEELD, 'site-account-lid-390.png'), fullPage: false });
  await geenSchuif(b.page, '/account');

  for (const pad of ['/account/lidmaatschap/opzeggen', '/account/lidmaatschap/herroepen']) {
    await geenSchuif(b.page, pad);
    assert.deepEqual(check(await b.page.content(), pad), [], pad);
  }
  await b.page.goto(URL + '/account/lidmaatschap/opzeggen');
  await b.page.click('button[value="opzeggen"]');
  await b.page.waitForLoadState();
  assert.equal(await b.page.locator('h1').textContent(), 'Opgezegd');
  assert.deepEqual(check(await b.page.content(), '/account/lidmaatschap/opzeggen'), []);
  await b.page.click('text=Toch doorgaan');
  await b.page.waitForURL(/gedaan=lid-door/);
  assert.match(await b.page.locator('#lidmaatschap').innerText(), /Je lidmaatschap loopt weer door\./);
  await b.page.goto(URL + '/account/lidmaatschap/herroepen');
  await b.page.click('button[value="herroepen"]');
  await b.page.waitForLoadState();
  assert.equal(await b.page.locator('h1').textContent(), 'Herroepen');
  assert.match(await b.page.locator('main').innerText(), /Je krijgt €\s\d+,\d\d terug\./);
  assert.deepEqual(check(await b.page.content(), '/account/lidmaatschap/herroepen'), []);
  assert.deepEqual(b.fouten, []);
  assert.deepEqual(b.vreemd, []);
  await b.context.close();
});

test('melden en Beheer › Meldingen', async () => {
  const melder = await account();
  const over = await account();
  const m = await open({ wie: melder });
  await m.page.goto(URL + `/melden?soort=speler&over=${over.straat}&plek=ranglijst`);
  assert.deepEqual(check(await m.page.content(), '/melden'), []);
  await geenSchuif(m.page, `/melden?soort=speler&over=${over.straat}`);
  await m.page.locator('label.keuze', { hasText: 'Valsspelen' }).click();
  await m.page.click('button[type="submit"]');
  await m.page.waitForLoadState();
  assert.match(await m.page.locator('main').innerText(), /Bedankt\. We kijken ernaar/);
  await m.page.goto(URL + '/melden?soort=bug&plek=instellingen');
  await geenSchuif(m.page, '/melden?soort=bug&plek=instellingen');
  assert.deepEqual(m.fouten, []);
  await m.context.close();

  const baas = await account({ rol: 'beheer' });
  const p = await open({ breed: 1440, wie: baas });
  await p.page.goto(URL + '/beheer#meldingen');
  await p.page.waitForSelector('table tbody tr');
  const rij = p.page.locator('tbody tr', { hasText: over.straat }).first();
  await rij.dispatchEvent('pointerdown', { button: 0 });
  await p.page.waitForSelector('text=Naar de gemelde speler');
  assert.ok(await p.page.locator('text=Valsspelen').first().isVisible());
  assert.deepEqual(p.fouten, []);
  await p.context.close();
  const log = await q("SELECT actie FROM beheer_log WHERE door = ? AND actie = 'melding_open'", [baas.id]);
  assert.equal(log.length, 1);
});
