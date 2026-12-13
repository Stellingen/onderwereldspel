'use strict';
// Naronde (H3): Slot, Bellen en Route tekenen tussen twee standen alleen wat beweegt (een strook, de tijdbalk, of alles
// behalve de kop), zodat het doek niet elk beeld helemaal naar het scherm hoeft. Zo'n deelbeeld moet pixel voor pixel gelijk
// zijn aan een volledig beeld op hetzelfde moment (MG.DOEK.heel = true dwingt een volledig beeld af). Tijdens echt spelen,
// met drukken ertussen, op 390 met een doek op volle resolutie.
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const H = require('./mg-klus-hulp');
const { URL } = require('../../hulp/omgeving');

let browser, staat;
test.before(async () => { browser = await chromium.launch(); staat = await H.registreer(browser, URL); });
test.after(async () => { if (browser) await browser.close(); });

for (const spel of ['lock', 'call', 'route']) {
  test(`${spel}: een deelbeeld is gelijk aan een volledig beeld`, async () => {
    const context = await browser.newContext({ storageState: staat, viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    try {
      await page.goto(URL + '/game/proef', { waitUntil: 'load', timeout: 120000 });
      await H.tot(page, () => window.OW && OW.gestart === true, null, 60000);
      await page.addScriptTag({ url: await page.evaluate(() => OW.opstart.bundels.mg) });
      await H.tot(page, s => window.MG && MG.def && !!MG.def(s), spel, 60000);
      await page.evaluate(p => { S.profiel.char = p; OW.na(); }, H.TESTPERSOON);
      await page.evaluate(s => { MG.speel(s, { zaad: 21, rangKlus: 3, rang: 3 }); }, spel);
      await H.tot(page, () => MG.huidig && MG.huidig.klaar, null, 60000);
      await page.keyboard.press('Enter');
      await H.tot(page, () => MG.huidig && MG.huidig.fase === 'spelen', null, 20000);
      let n = 0;
      for (let i = 0; i < 24; i++) {
        await page.waitForTimeout(90 + (i % 7) * 23);
        if (i % 9 === 4) await page.keyboard.press(spel === 'route' ? 'ArrowLeft' : spel === 'call' ? 'Digit1' : 'Space');
        const r = await page.evaluate(id => {
          const Hg = MG.huidig; if (!Hg || !Hg.sim || typeof Hg.sim.t !== 'number') return null;
          const d = Hg.doek, g = d.g, def = MG.def(id);
          const tk = { t: 0, doek: d, persoon: Hg.persoon, st: Hg.st, telefoon: true, laag: (nm, f) => d.laag(nm, f), plak: (l, ...a) => d.plak(typeof l === 'string' ? d.laag(l) : l, ...a) };
          const lees = () => g.getImageData(0, 0, g.canvas.width, g.canvas.height).data;
          const teken = t => { tk.t = t; d.begin(); def.teken.beeld(g, Hg.sim.spel, 1, tk); };
          const t = Hg.sim.t;
          teken(t); teken(t + 16); const a = lees();          // het tweede is een deelbeeld als de stand gelijk bleef
          MG.DOEK.heel = true; teken(t + 16); MG.DOEK.heel = false; const b = lees();
          let anders = 0;
          for (let k = 0; k < a.length; k += 4) if (a[k] !== b[k] || a[k + 1] !== b[k + 1] || a[k + 2] !== b[k + 2]) anders++;
          return anders;
        }, spel);
        if (r == null) break;
        n++;
        assert.equal(r, 0, `${spel}, beeld ${i}: ${r} pixels anders dan een volledig beeld`);
      }
      assert.ok(n >= 10, `genoeg beelden vergeleken: ${n}`);
    } finally { await context.close(); }
  });
}
