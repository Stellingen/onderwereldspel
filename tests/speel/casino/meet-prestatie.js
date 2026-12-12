'use strict';
// Prestatiemeting van het casino (M4-09, FEITEN §11.3, ontwerp 07 §10). Geen test: een meting met cijfers.
// Telefoon 390 × 844, DPR 3, aanraken, processor 4× vertraagd (CDP). Per spel:
//   - tik tot speelbaar: pointerdown op de tegel in de lobby tot het spel zijn hoofdknop bruikbaar heeft (koud: de bundel
//     van het spel nog niet geladen; warm: tweede keer, bundel in de cache)
//   - beelden tijdens één ronde: elke requestAnimationFrame vanaf de tik op de hoofdknop tot de uitslag (of 8 s), met
//     gemiddelde fps, p95 van de frametijd en het aandeel frames boven 33 ms
//   - lange frames: long-animation-frame (LoAF) boven 50 ms tijdens die ronde
//   - de belasting van de machine (loadavg over 1 minuut) voor en na elke meting
// Gebruik: OW_TEST_URL=... OW_TEST_DB_NAAM=... node tests/speel/casino/meet-prestatie.js [spel,spel] [--cpu=4] [--json=pad]
const fs = require('node:fs');
const os = require('node:os');
const { chromium } = require('playwright');
const H = require('./casino-hulp');
const E = require('./eindronde-hulp');

const args = process.argv.slice(2);
const lijst = args[0] && !args[0].startsWith('--') ? args[0].split(',') : E.SPELLEN;
const cpu = +((args.find(a => a.startsWith('--cpu=')) || '--cpu=4').split('=')[1]);
const jsonPad = (args.find(a => a.startsWith('--json=')) || '').split('=')[1];
const last = () => Math.round(os.loadavg()[0] * 10) / 10;

// in de pagina: frames en LoAF verzamelen
const START = () => {
  window.__m = { frames: [], loaf: [], lt: [] };
  const m = window.__m;
  let vorig = performance.now();
  const lus = t => { if (!m.uit) { m.frames.push(t - vorig); vorig = t; requestAnimationFrame(lus); } };
  requestAnimationFrame(t => { vorig = t; requestAnimationFrame(lus); });
  try { m.po = new PerformanceObserver(l => { for (const e of l.getEntries()) m.loaf.push(Math.round(e.duration)); }); m.po.observe({ type: 'long-animation-frame', buffered: false }); } catch (e) { m.geenLoaf = true; }
  try { m.po2 = new PerformanceObserver(l => { for (const e of l.getEntries()) m.lt.push(Math.round(e.duration)); }); m.po2.observe({ type: 'longtask', buffered: false }); } catch (e) { /* */ }
};
const STOP = () => { const m = window.__m; m.uit = true; if (m.po) m.po.disconnect(); if (m.po2) m.po2.disconnect(); return { frames: m.frames, loaf: m.loaf, lt: m.lt, geenLoaf: !!m.geenLoaf }; };

function samenvat(f) {
  const fr = f.frames.slice(1).filter(x => x > 0);
  if (!fr.length) return { n: 0 };
  const som = fr.reduce((a, b) => a + b, 0);
  const s = fr.slice().sort((a, b) => a - b);
  return {
    n: fr.length, fps: Math.round(1000 * fr.length / som * 10) / 10, p95: Math.round(s[Math.floor(s.length * 0.95)] * 10) / 10,
    boven33: Math.round(fr.filter(x => x > 33.4).length / fr.length * 1000) / 10, max: Math.round(s[s.length - 1]),
    loaf50: f.loaf.filter(x => x > 50).length, loafMax: f.loaf.length ? Math.max(...f.loaf) : 0, lt50: f.lt.filter(x => x > 50).length
  };
}

// de hoofdknop van elk spel (om te zien of het speelbaar is)
const HOOFD = {
  roulette: '[data-rl="draai"]', suikerbaron: '[data-sl="draai"]', visdief: '[data-sl="draai"]', draak: '[data-sl="draai"]',
  hoogvlieger: '[data-hv="hoofd"]', mijnenveld: '[data-mv="hoofd"]', kraslot: '[data-ks="hoofd"]', blackjack: '[data-bj="delen"]',
  holdem: '[data-he="delen"]', videopoker: '[data-vp="hoofd"]', baccarat: '[data-bc="delen"]', rad: '[data-rd="draai"]'
};

async function tikNaarSpel(page, id) {
  await page.evaluate(() => OW.ga('/game/casino'));
  await H.wachtLobby(page);
  await page.waitForTimeout(400);
  return page.evaluate(([i, sel]) => new Promise(klaar => {
    const a = document.querySelector(`.lobby__raster [data-spel="${i}"]`);
    a.scrollIntoView({ block: 'center' });
    const b = a.getBoundingClientRect();
    const o = { bubbles: true, cancelable: true, button: 0, pointerType: 'touch', isPrimary: true, clientX: b.x + b.width / 2, clientY: b.y + b.height / 2 };
    const t0 = performance.now();
    a.dispatchEvent(new PointerEvent('pointerdown', o));
    a.dispatchEvent(new PointerEvent('pointerup', o));
    a.dispatchEvent(new MouseEvent('click', Object.assign({ detail: 1 }, o)));
    let schil = null;
    const kijk = () => {
      const nu = performance.now();
      if (schil == null && document.querySelector(`.cspel[data-spel="${i}"] .cspel__kop`)) schil = nu - t0;
      const st = OW.casino.schil && OW.casino.schil.huidig();
      const k = document.querySelector(sel);
      if (st && st.id === i && st.spel && k && !k.disabled && k.getBoundingClientRect().width > 0) {
        // speelbaar zodra het volgende beeld met het spel erin getekend is
        requestAnimationFrame(() => klaar({ schil: Math.round(schil), speelbaar: Math.round(performance.now() - t0) }));
        return;
      }
      if (nu - t0 > 15000) return klaar({ schil, speelbaar: null });
      requestAnimationFrame(kijk);
    };
    kijk();
  }), [id, HOOFD[id]]);
}

(async () => {
  const browser = await chromium.launch();
  const sp = await H.speler(browser, { rang: 10 });
  const { page, context } = await H.open(browser, sp.staat, { breed: 390, cpu });
  await H.wachtLobby(page);
  await page.waitForTimeout(1500);
  const uit = { cpu, kernen: os.cpus().length, start: new Date().toISOString(), spellen: {} };
  for (const id of lijst) {
    const r = { lastVoor: last() };
    r.koud = await tikNaarSpel(page, id);
    r.warm = await tikNaarSpel(page, id);
    await page.waitForFunction(i => OW.casino.speler && OW.casino.schil.huidig() && OW.casino.schil.huidig().id === i, id);
    await page.waitForTimeout(800);
    // één ronde met frames en LoAF
    await page.evaluate(START);
    let ronde = null;
    try { ronde = await E.speelEen(page, id, { maxMs: 60000, tussen: 500 }); } catch (e) { r.fout = e.message; }
    await page.waitForTimeout(700);
    r.ronde = samenvat(await page.evaluate(STOP));
    r.uitslag = ronde ? { inzet: ronde.inzet, uit: ronde.uit } : null;
    r.lastNa = last();
    uit.spellen[id] = r;
    console.log(id.padEnd(12), `koud ${r.koud.schil}/${r.koud.speelbaar} ms`, `warm ${r.warm.schil}/${r.warm.speelbaar} ms`,
      `fps ${r.ronde.fps} p95 ${r.ronde.p95} >33ms ${r.ronde.boven33}% max ${r.ronde.max} LoAF>50 ${r.ronde.loaf50} (max ${r.ronde.loafMax})`, `last ${r.lastVoor}→${r.lastNa}`);
  }
  uit.eind = new Date().toISOString();
  if (jsonPad) fs.writeFileSync(jsonPad, JSON.stringify(uit, null, 2));
  await context.close();
  await browser.close();
  await H.sluit();
})().catch(e => { console.error(e); process.exit(1); });
