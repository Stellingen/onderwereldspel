'use strict';
// Gerichte meting voor de twee zwaarste canvasspellen (M4-09): Hoogvlieger (drie vluchten tot 3,00× of de knal, met de
// nabeweging) en Rad (drie draaien, elk met een nieuwe speler: één draai per dag). Telefoon 390, DPR 3, processor 4× vertraagd.
// Per spel: alle frames samen (fps, p95, aandeel > 33 ms, langste frame) en long-animation-frames > 50 ms, met de belasting.
// Gebruik: OW_TEST_URL=... OW_TEST_DB_NAAM=... node tests/speel/casino/meet-zwaar.js [hoogvlieger,rad] [--keer=3]
const os = require('node:os');
const { chromium } = require('playwright');
const H = require('./casino-hulp');

const args = process.argv.slice(2);
const lijst = args[0] && !args[0].startsWith('--') ? args[0].split(',') : ['hoogvlieger', 'rad'];
const keer = +((args.find(a => a.startsWith('--keer=')) || '--keer=3').split('=')[1]);
const last = () => Math.round(os.loadavg()[0] * 10) / 10;

const START = () => {
  const m = window.__m = { frames: [], loaf: [] };
  let vorig = 0;
  const lus = t => { if (m.uit) return; if (vorig) m.frames.push(t - vorig); vorig = t; requestAnimationFrame(lus); };
  requestAnimationFrame(lus);
  try { m.po = new PerformanceObserver(l => { for (const e of l.getEntries()) m.loaf.push(Math.round(e.duration)); }); m.po.observe({ type: 'long-animation-frame' }); } catch (e) { /* */ }
};
const STOP = () => { const m = window.__m; m.uit = true; if (m.po) m.po.disconnect(); return { frames: m.frames, loaf: m.loaf }; };

async function open(browser, id) {
  const sp = await H.speler(browser, { rang: 10 });
  const o = await H.open(browser, sp.staat, { breed: 390, pad: '/game/casino/' + id, cpu: 4 });
  await o.page.waitForFunction(i => OW.casino.schil.huidig() && OW.casino.schil.huidig().id === i && OW.casino.schil.huidig().spel && OW.casino.speler, id, { timeout: 30000 });
  await o.page.waitForTimeout(1500);
  return o;
}

(async () => {
  const browser = await chromium.launch();
  for (const id of lijst) {
    const alle = [], loaf = [];
    const l0 = last();
    let o = id === 'hoogvlieger' ? await open(browser, id) : null;
    for (let n = 0; n < keer; n++) {
      if (id === 'rad') { if (o) await o.context.close(); o = await open(browser, id); }
      const p = o.page;
      if (id === 'hoogvlieger') {
        await p.waitForFunction(() => !document.querySelector('[data-hv="hoofd"]').disabled, null, { timeout: 30000 });
        await p.evaluate(() => OW.casino.schil.huidig().spel._.zetDoel(300));
      }
      await p.evaluate(START);
      await p.evaluate(i => { const s = OW.casino.schil.huidig().spel._; if (i === 'hoogvlieger') s.opstijgen(); else s.draai(); }, id);
      await p.waitForFunction(() => OW.casino.schil.huidig().spel._.fase() === 'klaar', null, { timeout: 60000 });
      await p.waitForFunction(() => !OW.casino.schil.huidig().spel._.loopt(), null, { timeout: 20000 });
      const r = await p.evaluate(STOP);
      alle.push(...r.frames); loaf.push(...r.loaf);
    }
    await o.context.close();
    const s = alle.slice().sort((a, b) => a - b), som = alle.reduce((a, b) => a + b, 0);
    console.log(id.padEnd(12), `frames ${alle.length}`, `fps ${(1000 * alle.length / som).toFixed(1)}`, `p95 ${s[Math.floor(s.length * 0.95)].toFixed(1)} ms`,
      `>33ms ${(alle.filter(x => x > 33.4).length / alle.length * 100).toFixed(1)}%`, `max ${Math.round(s[s.length - 1])} ms`,
      `LoAF>50 ${loaf.filter(x => x > 50).length} (max ${loaf.length ? Math.max(...loaf) : 0})`, `last ${l0}→${last()}`);
  }
  await browser.close();
  await H.sluit();
})().catch(e => { console.error(e); process.exit(1); });
