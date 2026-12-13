'use strict';
// Naronde (H3): elk spel in het casino begint op de laagste inzet die je mag zetten. Hoogvlieger, Mijnenveld en Krasloten
// begonnen op de derde of vierde trede (€ 10 of € 20), de rest op de laagste: nu overal de laagste.
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const H = require('./casino-hulp');

let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); await H.sluit(); });

// de spellen met één inzet en een test-haak `_.inzet()`; de tafels met fiches beginnen al op het kleinste fiche
const SPELLEN = ['hoogvlieger', 'mijnenveld', 'kraslot', 'blackjack'];

for (const rang of [5, 10]) {
  test(`rang ${rang}: Hoogvlieger, Mijnenveld, Krasloten en Blackjack beginnen op de laagste inzet`, async () => {
    const { staat } = await H.speler(browser, { rang });
    const { page, context, fouten } = await H.open(browser, staat, { breed: 390, pad: '/game/casino' });
    try {
      for (const id of SPELLEN) {
        await page.evaluate(p => OW.ga(p), '/game/casino/' + id);
        await page.waitForFunction(i => {
          const h = OW.casino && OW.casino.schil && OW.casino.schil.huidig();
          return h && h.id === i && h.spel && h.spel._ && typeof h.spel._.inzet === 'function';
        }, id, { timeout: 20000 });
        await page.waitForTimeout(150);
        const { inzet, min } = await page.evaluate(() => {
          const sp = OW.casino.schil.huidig().spel._;
          const xp = T.tegoed.xp || 0;
          const l = OW.casino.data.limieten(Math.max(OW.regels.rangen.stand(xp).rang, 2), OW.regels.lid.tier(T.tier || 0));
          return { inzet: sp.inzet(), min: l.minInzet };
        });
        assert.equal(inzet, min, `${id} op rang ${rang}: begint op ${inzet / 100}, laagste is ${min / 100}`);
      }
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  });
}
