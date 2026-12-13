'use strict';
// Hulp voor klus-server-1 tot -6.test.js (gesplitst op 13 dec: het hele bestand duurde ruim 500 s, de grens is 180 s).
// A2-5 (afwerkronde 2): wat je op het scherm ziet, krijg je ook van de server. Sinds A2-9 speelt de server de opname van elk
// spel na (server/lib/naspelen.js) en bepaalt hij de uitslag zelf; een eerlijke speler mag daarbij nooit een treffer verliezen
// of een 422 krijgen.
//
// Per klusspel in Chromium op echte tijd, met echte invoer (toetsenbord via CDP, aanraking via het aanraakscherm):
//   - toets: rang 19, computer (1440 breed), elke druk twee keer snel achter elkaar, halverwege het tabblad verborgen (pauze,
//     daarna Verder);
//   - tik: rang 0, telefoon (390 breed, DPR 3), processor 4 × vertraagd, elke tik twee keer snel achter elkaar;
//   - in beide: een druk direct na het aftellen (geen negatieve tijd in de opname).
// Daarna speelt de test de opname (u.voorServer.drukken en .kalibratie) na met dezelfde functie als de server en eist precies
// dezelfde treffers, fouten, precies, speelduur en score als het eindscherm. Een getal per spel staat in de uitvoer.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const { URL } = require('../../hulp/omgeving');
const H = require('./mg-klus-hulp');
const N = require(path.join(H.ROOT, 'server/lib/naspelen'));

// alle 18 klusspellen; elk testbestand klus-server-N.test.js neemt er drie (grens 180 s per bestand: één spel duurt 20 tot
// 40 s op echte tijd, toets en tik samen). OW_KLUS_SPELLEN beperkt het tot die spellen.
const ALLE = 'grab,sneak,talk,lock,lookout,call,hack,saw,heist,wire,deal,sort,peek,route,follow,safe,check,memory'.split(',');
const GEKOZEN = process.env.OW_KLUS_SPELLEN ? process.env.OW_KLUS_SPELLEN.split(',') : null;

// het juiste moment en de juiste invoer per spel, in de pagina: {t (speltijd), code, x, y (spel-eenheden) | sel, sleutel}
const PLAN = function (spel, st) {
  const L = OW.mg[spel];
  const een = (t, code, x, y, extra) => Object.assign({ t, code, x, y, sleutel: st.ronde + ':' + (st.fase || '') }, extra || {});
  const mid = r => [r.x + r.b / 2, r.y + r.h / 2];
  switch (spel) {
    case 'grab': return st.fase === 'ronde' && st.teken != null ? een(st.teken + 120, 'Space', 180, 320) : null;
    case 'sneak': case 'safe': case 'deal': case 'saw': return st.fase === 'ronde' ? een(st.doel, 'Space', 180, 320) : null;
    case 'lock': return st.fase === 'ronde' ? Object.assign(een(st.doel, 'Space', 180, 320), { sleutel: st.ronde + st.soort + st.adems }) : null;
    case 'lookout': { if (st.fase !== 'zicht') return null; const [x, y] = mid(L.VELD.plekken[st.plek]); return een(st.teken + 120, 'Digit' + (st.plek + 1), x, y); }
    case 'route': return st.fase === 'zicht' && st.vrij != null && st.vrij !== st.baan ? een(st.teken + 120, st.vrij < st.baan ? 'ArrowLeft' : 'ArrowRight', 180 + (st.vrij - 1) * 110, 560, { nog: Math.abs(st.vrij - st.baan) === 2 }) : null;
    case 'talk': return st.fase === 'ronde' ? een(st.begin + 400, 'Digit' + (st.vraag.goed + 1), null, null, { sel: `.mg-talk-knop[data-mg-waarde="${st.vraag.goed}"]` }) : null;
    case 'call': { if (st.fase !== 'ronde') return null; const [x, y] = mid(L.VELD.knoppen[st.goed]); return een(st.begin + 400, 'Digit' + (st.goed + 1), x, y); }
    case 'hack': { if (st.fase !== 'ronde') return null; const [x, y] = mid(L.VELD.toetsen.find(z => z.teken === st.goed)); return een(st.begin + 400, /\d/.test(st.goed) ? 'Digit' + st.goed : 'Key' + st.goed, x, y); }
    case 'heist': case 'wire': { if (st.fase !== 'ronde') return null; const [x, y] = mid(L.VELD.knoppen[st.goed]); return een(st.begin + 400, 'Digit' + (st.goed + 1), x, y); }
    case 'sort': return st.fase === 'ronde' ? een(st.begin + 400, 'Digit' + (st.vraag.goed + 1), st.vraag.goed ? 270 : 90, 420) : null;
    case 'peek': { if (st.fase !== 'ronde') return null; const i = st.vraag.cijfer === '0' ? 10 : +st.vraag.cijfer - 1; const [x, y] = mid(L.toetsRect(i)); return een(st.begin + 400, 'Digit' + st.vraag.cijfer, x, y); }
    case 'follow': return st.fase === 'vraag' ? een(st.vraag + 300, 'Digit' + (st.goed + 1), [62, 180, 298][st.goed], 420) : null;
    case 'check': return st.fase === 'ronde' ? een(st.begin + 400, 'Digit' + (st.goed + 1), 180, 384 + st.goed * 60 + 27) : null;
    case 'memory':
      if (st.fase === 'kijk') return Object.assign(een(st.toonMin * 1000 + 100, 'Space', 180, 544), { sleutel: 'kijk' });
      return st.fase === 'vraag' ? een(st.begin + 400, 'Digit' + (st.goed + 1), 180, 452 + st.goed * 62 + 28) : null;
  }
  return null;
};

let browser = null, staat = null;

async function openPagina(spel, tel, cpu) {
  const context = await browser.newContext(Object.assign({ storageState: staat },
    tel ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
      : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }));
  const page = await context.newPage();
  const fouten = [];
  page.on('pageerror', e => fouten.push(String(e.message)));
  await page.goto(URL + '/game/proef', { waitUntil: 'load', timeout: 120000 });
  await H.tot(page, () => window.OW && OW.gestart === true, null, 60000);
  await page.addScriptTag({ url: await page.evaluate(() => OW.opstart.bundels.mg) });
  await H.tot(page, s => window.MG && MG.def && !!MG.def(s), spel, 60000);
  await page.evaluate(p => { S.profiel.char = p; OW.na(); }, H.TESTPERSOON);
  if (cpu > 1) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: cpu });
  return { context, page, fouten };
}

async function speel(spel, { tel, cpu, rang, verbergen, zaad }) {
  const { context, page, fouten } = await openPagina(spel, tel, cpu);
  const bron = tel ? 'tik' : 'toets';
  const opties = { zaad, rangKlus: rang, rang, sterren: 0 };
  try {
    const t0 = Date.now();
    await page.evaluate(([s, o]) => { window.__u = null; MG.speel(s, o).then(u => { window.__u = u; }, e => { window.__u = { fout: String(e) }; }); }, [spel, opties]);
    await H.tot(page, () => MG.huidig && MG.huidig.klaar, null, 60000);
    if (tel) await page.locator('.mg-start').tap(); else await page.keyboard.press('Enter');
    await H.tot(page, () => MG.huidig && MG.huidig.fase === 'spelen', null, 30000);
    // een druk direct na het aftellen (de tijd na correctie ligt dan vóór 0; de opname mag geen negatieve tijd hebben)
    if (tel) { const pt = await H.opPagina(page, 180, 320); await page.touchscreen.tap(pt.x, pt.y); }
    else await page.keyboard.press(spel === 'route' ? 'ArrowLeft' : ['grab', 'sneak', 'lock', 'saw', 'deal', 'safe'].includes(spel) ? 'Space' : 'Digit1');
    let gedaan = null, n = 0, verborgen = false;
    for (let stap = 0; stap < 4000; stap++) {
      const p = await page.evaluate(([spel, src, bron]) => {
        const h = MG.huidig;
        if (!h || h.fase === 'uitslag' || h.fase === 'dicht') return { klaar: true };
        if (h.fase !== 'spelen') return { wacht: h.fase };
        const st = h.staat();
        const p = new Function('return ' + src)()(spel, st);
        if (!p) return { ronde: st.ronde };
        p.ts = h.naarPerf(p.t) + h.correctie(bron);
        p.nu = performance.now();
        p.ronde = st.ronde;
        return p;
      }, [spel, PLAN.toString(), bron]);
      if (p.klaar) break;
      if (p.wacht) { await H.slaap(25); continue; }
      // halverwege het tabblad verbergen: pauze; terug en Verder (de speltijd staat stil)
      if (verbergen && !verborgen && p.ronde >= 1) {
        verborgen = true;
        await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
        await H.slaap(700);
        await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
        assert.equal(await page.evaluate(() => MG.huidig.fase), 'pauze', `${spel}: verborgen tabblad pauzeert`);
        await page.locator('.mg-verder').focus();
        await page.keyboard.press('Enter');
        continue;
      }
      if (!p.code || p.sleutel === gedaan) { await H.slaap(20); continue; }
      const wacht = p.ts - p.nu - 30;
      if (wacht > 0) { await H.slaap(Math.min(wacht, 300)); if (wacht > 300) continue; }
      gedaan = p.sleutel;
      n++;
      // elke druk twee keer snel achter elkaar
      if (tel) {
        let pt;
        if (p.sel) { const b = await page.locator(p.sel).boundingBox(); pt = { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }
        else pt = await H.opPagina(page, p.x, p.y);
        await page.touchscreen.tap(pt.x, pt.y);
        await page.touchscreen.tap(pt.x, pt.y);
      } else {
        await page.keyboard.press(p.code);
        if (p.nog) await page.keyboard.press(p.code);
        if (spel !== 'route') await page.keyboard.press(p.code);     // route: een tweede pijl is een tweede baanwissel
      }
    }
    // de tweede druk van de laatste ronde kan het eindscherm al sluiten (de knop Verder heeft de focus; zonder naAfloop staat
    // hij meteen aan; in een echte klus wacht hij op de server); dan is window.__u er al
    try { await H.tot(page, () => window.__u || (MG.huidig && MG.huidig.fase === 'uitslag'), null, 90000); } catch (e) {
      throw new Error(`${spel}: geen uitslag; ${JSON.stringify(await page.evaluate(() => ({ u: window.__u && { reden: window.__u.reden, ok: window.__u.ok, fout: window.__u.fout }, fase: MG.huidig && MG.huidig.fase, knop: document.activeElement && document.activeElement.className })))}`);
    }
    const scherm = await page.evaluate(() => (window.__u ? null : { getal: +document.querySelector('.mg-eind__getal').firstChild.textContent,
      pips: [...document.querySelectorAll('.mg-eind__pip')].filter(x => x.getAttribute('data-soort') !== 'mis').length }));
    if (!scherm) { /* al gesloten */ } else if (tel) await page.locator('.mg-klaar').tap(); else await page.keyboard.press('Enter');
    const u = await H.tot(page, () => window.__u, null, 30000);
    const duurServerMs = Date.now() - t0 + 1000;
    assert.ok(u.ok && u.voorServer && Array.isArray(u.voorServer.drukken), `${spel}: een opname`);
    assert.ok(u.voorServer.drukken.every(r => r[1] >= 0), `${spel}: geen negatieve tijd in de opname`);
    const tabel = MG_TABEL(spel);
    const n2 = N.beoordeel({ tabel, logica: spel, opties: Object.assign({}, opties, { mg: tabel }), zaad, drukken: u.voorServer.drukken,
      kalibratie: u.voorServer.kalibratie, claim: { treffers: u.treffers, fouten: u.fouten, precies: u.precies }, duurServerMs });
    assert.deepEqual(fouten, [], `${spel}: fouten in de pagina`);
    return { u, n: n2, scherm, drukken: n, regels: u.voorServer.drukken.length };
  } finally { await context.close(); }
}
const MG_TABEL = spel => H.TABEL.SPELLEN[spel] ? spel : spel;

// maakt de tests voor deel nr (0 tot 5) van ALLE: drie spellen per bestand, met hetzelfde zaad als vroeger (index in ALLE)
function deel(nr) {
  test.before(async () => { browser = await chromium.launch(); staat = await H.registreer(browser, URL); });
  test.after(async () => { if (browser) await browser.close(); });
  for (const [i, spel] of ALLE.entries()) {
    if (Math.floor(i / 3) !== nr || (GEKOZEN && !GEKOZEN.includes(spel))) continue;
    test(`${spel}: de server geeft precies de uitslag van het scherm (toets en tik, snel dubbel, tabblad weg, CPU 4×)`, { timeout: 420000 }, async () => {
    for (const o of [{ tel: false, cpu: 1, rang: 19, verbergen: true, zaad: 100 + i }, { tel: true, cpu: 4, rang: 0, verbergen: false, zaad: 200 + i }]) {
      const r = await speel(spel, o);
      const wat = `${spel} ${o.tel ? 'tik, CPU 4×, rang 0' : 'toets, rang 19, tabblad weg'}`;
      const b = { treffers: r.u.treffers, fouten: r.u.fouten, precies: r.u.precies, duur_ms: r.u.duur_ms, s: r.u.s };
      console.log(`# ${wat}: scherm ${JSON.stringify(b)}; server ${JSON.stringify(r.n.ok ? r.n.u : r.n)}; ${r.drukken} keer gedrukt, ${r.regels} regels`);
      assert.equal(r.n.ok, true, `${wat}: de server weigert (${r.n.reden})`);
      assert.equal(r.n.afwijking, false, `${wat}: de server ziet minder dan het scherm`);
      for (const k of ['treffers', 'fouten', 'precies', 'duur_ms']) assert.equal(r.n.u[k], b[k], `${wat}: ${k} scherm ${b[k]}, server ${r.n.u[k]}`);
      assert.equal(Math.round(r.n.u.s * 100), Math.round(b.s * 100), `${wat}: score scherm ${b.s}, server ${r.n.u.s}`);
      if (r.scherm) assert.equal(r.scherm.getal, Math.round(b.s * 100), `${wat}: het getal op het eindscherm`);
    }
  });
}
}

module.exports = { deel, ALLE };
