'use strict';
// A2-5 (afwerkronde 2, koude start): de spellen zitten in groepsbundels (mg-klus1..3, mg-actie, mg-bajes) die pas laden als ze
// nodig zijn. Een pagina vraagt vóór het spelen `MG.def(id)` (bestaat het spel, wat is de titel) en roept dan `MG.speel` of
// `MG.klus`. Hier: direct na een koude start (verse pagina, alleen kern en mg geladen zoals de pagina's dat doen, geen tijd
// voor de rust) geeft `MG.def` voor elk spel meteen een beschrijving, en `MG.speel` komt voor elk spel tot de uitleg met je
// personage klaar. Elk spel in een eigen, verse pagina.
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { URL } = require('../../hulp/omgeving');
const H = require('./mg-klus-hulp');

let browser = null, staat = null, ids = null;
test.before(async () => {
  browser = await chromium.launch();
  staat = await H.registreer(browser, URL);
});
test.after(async () => { if (browser) await browser.close(); });

async function koud() {
  const context = await browser.newContext({ storageState: staat, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const fouten = [];
  page.on('pageerror', e => fouten.push(String(e.message)));
  await page.goto(URL + '/game/proef', { waitUntil: 'load', timeout: 120000 });
  await H.tot(page, () => window.OW && OW.gestart === true, null, 60000);
  await page.evaluate(p => { S.profiel.char = p; }, H.TESTPERSOON);
  await page.evaluate(() => OW.laad('mg'));                       // zoals Klussen, Auto's, Huurmoord, Bajes, Trainen en Familie
  return { context, page, fouten };
}

test('alle spellen staan in een groep', async () => {
  const { context, page } = await koud();
  try {
    ids = await page.evaluate(async () => {
      for (const g of Object.keys(MG.GROEPEN)) await OW.laad(g);
      return MG.lijst().filter(id => id !== 'proef');
    });
    const zonder = await page.evaluate(l => l.filter(id => !MG.groepVan(id)), ids);
    assert.deepEqual(zonder, [], 'elk geregistreerd spel hoort bij een groep');
    assert.ok(ids.length >= 30, `${ids.length} spellen`);
  } finally { await context.close(); }
});

test('direct na een koude start: MG.def geeft elk spel meteen, MG.speel komt tot de uitleg', { timeout: 1800000 }, async () => {
  assert.ok(ids, 'de lijst uit de vorige test');
  const traag = [];
  for (const id of ids) {
    const { context, page, fouten } = await koud();
    try {
      const r = await page.evaluate(id => {
        const d = MG.def(id);
        const t0 = performance.now();
        window.__u = null;
        MG.speel(id, { zaad: 3 }).then(u => { window.__u = u; }, e => { window.__u = { fout: String(e) }; });
        return { def: !!d, titel: d && d.titel, voorlopig: !!(d && d.voorlopig), t0 };
      }, id);
      assert.ok(r.def, `${id}: MG.def gaf niets direct na de koude start`);
      await H.tot(page, () => (MG.huidig && MG.huidig.klaar && MG.huidig.fase === 'uitleg') || (window.__u && window.__u.fout), null, 60000);
      const fout = await page.evaluate(() => window.__u && window.__u.fout);
      assert.equal(fout || null, null, `${id}: ${fout}`);
      const ms = await page.evaluate(t0 => performance.now() - t0, r.t0);
      traag.push(`${id} ${Math.round(ms)}`);
      await page.evaluate(() => document.querySelector('.mg-paneel .mg-rij button:nth-of-type(2)').click());   // Overslaan
      await H.tot(page, () => window.__u);
      assert.deepEqual(fouten, [], `${id}: fouten in de pagina`);
    } finally { await context.close(); }
  }
  console.log('# koud tot de uitleg (ms): ' + traag.join(', '));
});
