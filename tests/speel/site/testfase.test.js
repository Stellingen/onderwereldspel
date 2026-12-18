'use strict';
// U1: de testfase in de browser, op een eigen productieserver (NODE_ENV=production, OW_TESTFASE=aan, zonder geheimen in de
// omgeving, poort 3523, eigen tijdelijke database). Een tester opent de site, ziet het lintje "Testversie", registreert,
// komt in het spel en ziet de chip op Start en bij Jij. De koekjes zijn Secure en HttpOnly (localhost geldt als veilig).

const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const M = require('../../../server/db/migreer');
const { tijdelijkeDb, dbEnv } = require('../../hulp/omgeving');
const { startServer, wachtOp } = require('../../hulp/server');

const POORT = 3523;
const slaap = ms => new Promise(r => setTimeout(r, ms));
let tdb, server, browser, URL;

test.before(async () => {
  tdb = await tijdelijkeDb('tfb');
  await M.migreer(tdb.pool);
  URL = `http://localhost:${POORT}`;
  server = await startServer({ poort: POORT, wachtMs: 60000, env: Object.assign({ NODE_ENV: 'production', OW_TESTFASE: 'aan',
    OW_BETAAL: 'uit', SITE_URL: URL, IP_HEADER: 'x-real-ip' }, dbEnv(tdb.naam)) });
  await wachtOp(async () => !server.gestopt() && (await fetch(URL + '/api/gezond').then(r => r.status === 200, () => false)), { ms: 60000, stap: 200 })
    .catch(() => { throw new Error('eigen server niet gezond:\n' + server.uitvoer().slice(-2000)); });
  browser = await chromium.launch();
});

test.after(async () => {
  if (browser) await browser.close();
  if (server) await server.stop();
  if (tdb) await tdb.weg();
});

test('testfase: lintje op de site, registreren tot in het spel, chip op Start en bij Jij', { timeout: 180000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await context.newPage();
  const fouten = [];
  page.on('console', m => { if (m.type() === 'error' || /Content Security Policy/i.test(m.text())) fouten.push(m.text()); });
  page.on('pageerror', e => fouten.push(e.message));
  await page.route('**/*', route => (route.request().url().startsWith(URL) ? route.continue() : route.abort()));

  await page.goto(URL + '/');
  const lint = page.locator('.testlint');
  assert.equal((await lint.innerText()).trim().toLowerCase(), 'testversie');
  const box = await lint.boundingBox();
  const kop = await page.locator('header.kop').boundingBox();
  assert.ok(box.y > kop.y + kop.height, 'het lintje ligt niet over de kop');
  assert.ok(box.width < 160 && box.height < 40, 'het lintje is klein');

  await page.goto(URL + '/registreren');
  await page.fill('#r-naam', 'Testfase_' + Math.floor(Math.random() * 1e5));
  await page.fill('#r-ww', 'paars konijn op de fiets');
  await page.selectOption('#r-maand', '4');
  await page.fill('#r-jaar', '1991');
  await slaap(3200);                                     // het formulier weigert wat sneller dan 3 s is (geen bot)
  await page.locator('form[data-formulier="registreren"] button[type="submit"]').click();
  await page.locator('[data-bewaard]').click();
  await page.waitForURL(u => /\/game\/wie-ben-jij/.test(u.pathname), { timeout: 20000 });

  const koekjes = await context.cookies();
  const ow = koekjes.find(c => c.name === '__Host-ow');
  assert.ok(ow, 'productiekoekje __Host-ow');
  assert.ok(ow.secure && ow.httpOnly && ow.sameSite === 'Lax');

  await page.locator('[data-actie="wbj-opslaan"]').first().click({ timeout: 15000 }).catch(async e => { throw new Error(e.message.split('\n')[0] + ' op ' + page.url() + ' fouten: ' + JSON.stringify(fouten) + ' tekst: ' + (await page.locator('body').innerText()).slice(0, 300)); });
  await page.waitForURL(u => u.pathname === '/game', { timeout: 20000 });
  await page.waitForFunction(() => window.OW && OW.router.huidig && OW.router.huidig.id === 'start');
  const chipStart = page.locator('.straatbeeld__chips [data-testfase]');
  await chipStart.waitFor({ timeout: 5000 });
  assert.equal((await chipStart.innerText()).trim(), 'Testversie');
  const bovenbalk = await page.locator('header').first().boundingBox();
  const cb = await chipStart.boundingBox();
  if (bovenbalk) assert.ok(cb.y >= bovenbalk.y + bovenbalk.height - 1, 'de chip ligt niet over de bovenbalk');

  await page.evaluate(() => OW.ga('/game/jij'));
  await page.waitForFunction(() => location.pathname === '/game/jij' && OW.router.huidig);
  const chipJij = page.locator('.jij-held__chips [data-testfase]');
  await chipJij.waitFor({ timeout: 5000 });
  assert.equal((await chipJij.innerText()).trim(), 'Testversie');

  assert.deepEqual(fouten, [], 'geen consolefout of CSP-melding');
  await context.close();
});
