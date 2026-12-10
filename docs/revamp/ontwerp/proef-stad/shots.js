// Schermafbeeldingen van de proef. Eerst een statische server vanuit de repo-root:
//   python3 -m http.server 3111 --bind 127.0.0.1
// dan: node docs/revamp/ontwerp/proef-stad/shots.js
const { chromium } = require('playwright');
const OUT = __dirname + '/shots/';
const URL = 'http://127.0.0.1:3111/docs/revamp/ontwerp/proef-stad/index.html';
const SETS = [
  ['1-boven-dag', 'boven', 'dag', 'desk'],
  ['2-derde-dag', 'derde', 'dag', 'desk'],
  ['3-eerste-dag', 'eerste', 'dag', 'desk'],
  ['4-derde-avond', 'derde', 'avond', 'desk'],
  ['5-derde-nacht', 'derde', 'nacht', 'desk'],
  ['6-telefoon-derde-dag', 'derde', 'dag', 'phone'],
];
const only = process.argv[2];
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [naam, cam, t, soort] of SETS) {
    if (only && !naam.includes(only)) continue;
    const ctx = await browser.newContext(soort === 'phone'
      ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
      : { viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log(naam, m.type(), m.text().slice(0, 200)); });
    page.on('pageerror', e => console.log(naam, 'FOUT', e.message));
    await page.goto(`${URL}?cam=${cam}&t=${t}`);
    await page.waitForFunction(() => window.__klaar, null, { timeout: 90000 });
    const s = await page.evaluate(() => window.__stats);
    await page.screenshot({ path: OUT + naam + '.png' });
    console.log(naam, JSON.stringify(s));
    await ctx.close();
  }
  await browser.close();
})();
