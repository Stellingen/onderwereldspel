'use strict';
// Hertest punt 15 (speeltest mobiel): de foutpagina (500, 503, 404) heeft opmaak onder de strikte CSP en een weg terug.
// Eigen app op poort 3471 met mw/veilig.js en mw/fouten.js; bekeken in een echte browser.
const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { chromium } = require('playwright');
const { maakVeilig } = require('../../server/mw/veilig');
const fouten = require('../../server/mw/fouten');
const { maakLog } = require('../../server/log');

const POORT = 3471;
const URL = `http://127.0.0.1:${POORT}`;
let server, browser;

test.before(async () => {
  const app = express();
  app.use(maakVeilig({ config: { productie: false } }));
  app.use((req, res, next) => { req.id = 'k1test'; next(); });
  app.get('/game/stuk', () => { throw new Error('expres stuk'); });
  app.get('/druk', () => { const e = new Error('druk'); e.name = 'DrukFout'; throw e; });
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(maakLog({ stil: true })));
  await new Promise((ja, nee) => { server = app.listen(POORT, '127.0.0.1', ja).on('error', nee); });
  browser = await chromium.launch();
});
test.after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise(r => server.close(r));
});

for (const [pad, status, kop, knoppen] of [
  ['/game/stuk', 500, 'Er ging iets mis', ['Opnieuw proberen', 'Terug naar Start']],
  ['/druk', 503, 'Even druk', ['Opnieuw proberen', 'Naar de voorpagina']],
  ['/bestaat-niet', 404, 'Doodlopende steeg', ['Naar de voorpagina']]
]) {
  test(`${status} ${pad}: opmaak binnen de CSP, een weg terug, geen CSP-melding`, async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const csp = [];
    page.on('console', m => { if (/Content Security Policy|Refused to apply/i.test(m.text())) csp.push(m.text()); });
    try {
      const r = await page.goto(URL + pad);
      assert.equal(r.status(), status);
      const uit = await page.evaluate(() => ({
        h1: document.querySelector('h1').textContent,
        achtergrond: getComputedStyle(document.body).backgroundColor,
        knoppen: [...document.querySelectorAll('a.knop')].map(a => [a.textContent, a.getBoundingClientRect().height])
      }));
      assert.equal(uit.h1, kop);
      assert.equal(uit.achtergrond, 'rgb(8, 9, 11)', 'de stijl is toegepast');
      assert.deepEqual(uit.knoppen.map(k => k[0]), knoppen);
      for (const k of uit.knoppen) assert.ok(k[1] >= 44, 'knop van 44 px');
      assert.deepEqual(csp, []);
      if (status === 500) assert.match(await page.textContent('main'), /Kenmerk: k1test/);
    } finally { await page.close(); }
  });
}
