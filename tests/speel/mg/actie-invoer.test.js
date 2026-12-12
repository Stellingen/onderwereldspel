'use strict';
// A2-6 (afwerkronde 2): invoer tot oordeel in de actiespellen en de spellen buiten de klussen, in Chromium op de nep-klok.
//
// Per spel drie drukken van een bot, elk in een eigen ronde: precies op het moment, 50 ms te vroeg en 50 ms te laat
// (reactiespellen: 150 ms na het teken, 50 ms voor het teken en 50 ms na het einde van de reactietijd; keuzespellen: een
// antwoord, en 50 ms voor de vraag er staat). Elke druk:
//   - komt precies één keer binnen, met het tijdstempel van de gebeurtenis (geen gemiste of dubbele invoer);
//   - is zichtbaar in de handler zelf (de ring) en wordt verwerkt in het eerstvolgende beeld;
//   - krijgt zijn oordeel in dat beeld (laatste.id is deze druk), behalve bij Rennen en Plankgas: daar valt het oordeel bij
//     de doorkomst (teken + langste reactietijd), en niet later;
//   - op tijd is raak; 50 ms ernaast is raak als het venster van de tabel zo breed is, anders vroeg of laat (timing).
// Toets en aanraking: de helft van de spellen met toetsen, de andere helft met tikken op de plek in het doek.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const { URL } = require('../../hulp/omgeving');
const H = require('./mg-klus-hulp');
const G5 = require('./mg-groep5-hulp');

const T = H.TABEL;
const TIMING = ['opdracht', 'oefen', 'bajes-keuken', 'bajes-werk', 'carjack-licht', 'carjack-garage', 'carjack-tik'];
const REACTIE = ['ontsnap', 'slag', 'carjack-tank', 'carjack-bezorger', 'rennen', 'plankgas'];
const KEUZE = ['verhoor', 'bajes-was', 'bajes-boek', 'carjack-oprit'];
const DOORKOMST = new Set(['rennen', 'plankgas']);

// wat de bot doet in deze stand (in spel-eenheden voor de tik); null = nog niet
function plan(id, st, moment, L) {
  const cj = id.startsWith('carjack-') ? id.slice(8) : null;
  const druk = (t, extra) => Object.assign({ actie: 'druk', t, code: 'Space', plek: [180, 300] }, extra || {});
  const kies = (w, t, plek) => ({ actie: 'kies', waarde: w, t, code: 'Digit' + (w + 1), plek });
  if (TIMING.includes(id)) {
    if (st.fase !== 'ronde') return null;
    return druk(st.doel + (moment === 'vroeg' ? -50 : moment === 'laat' ? 50 : 0));
  }
  if (REACTIE.includes(id)) {
    let teken, d;
    if (id === 'rennen') {
      if (st.fase !== 'wacht' && st.fase !== 'zicht') return null;
      const i = { spring: 0, buk: 1, wijk: 2 }[st.nodig];
      teken = st.teken; d = { actie: st.nodig, code: ['Space', 'ArrowDown', 'ArrowRight'][i], plek: [60 + 120 * i, 600] };
    } else if (id === 'plankgas') {
      if (st.fase !== 'wacht' && st.fase !== 'zicht') return null;
      teken = st.teken;
      if (st.gebeurtenis === 'blok') d = { actie: 'rem', code: 'ArrowDown', plek: [180, 400] };
      else {
        const vrij = (st.baan + st.stap) % 3, stap = vrij - st.baan;
        if (Math.abs(stap) !== 1) return null;                     // twee stroken: een andere ronde
        d = { actie: stap < 0 ? 'links' : 'rechts', code: stap < 0 ? 'ArrowLeft' : 'ArrowRight', plek: [stap < 0 ? 40 : 320, 400] };
      }
    } else if (id === 'slag') {
      if (st.fase !== 'rood' && st.fase !== 'groen') return null;
      teken = st.signaal; d = druk(0);
    } else if (cj === 'bezorger') {
      if (st.fase !== 'ronde') return null;
      teken = st.teken; d = kies(st.plek, 0, [60 + 120 * st.plek, 330]);
    } else {
      if (st.fase !== 'ronde') return null;
      teken = st.teken; d = druk(0);
    }
    const coyote = st.venster && st.venster.coyote ? st.venster.coyote : 0;
    // te laat: 50 ms na het einde van het venster (bij de slag: na de tegenpartij plus marge, st.zij)
    const eind = id === 'slag' ? st.zij : L + coyote;
    d.t = moment === 'vroeg' ? teken - 50 : moment === 'laat' ? teken + eind + 50 : teken + 150;
    d.teken = teken;
    return d;
  }
  // keuze
  if (id === 'bajes-boek' && st.fase === 'kijk') return { actie: 'klaar', t: null, code: 'Space', plek: null, kijk: true };
  const vraag = id === 'bajes-boek' || id === 'bajes-was' || id === 'verhoor' ? st.fase === 'vraag' : st.fase === 'ronde';
  const pauze = st.fase === 'pauze';
  const goed = id === 'verhoor' ? (st.vraag && st.vraag.goed) : st.goed;
  if (moment === 'vroeg') {
    if (!pauze || goed == null || st.ronde === 0) return null;
    return Object.assign(kies(goed, st.begin - 50, null), { vroeg: true });
  }
  if (!vraag || goed == null) return null;
  return kies(goed, st.begin + 400, null);
}
function tikPlek(id, d) {
  if (d.plek) return d.plek;
  if (id === 'carjack-oprit') return [70 + 110 * d.waarde, 534];        // de golf onder je vinger
  return G5.tikPlek(id, d);
}

async function proef(page, id, bron, zaad) {
  await H.start(page, id, { zaad, moeilijk: 0.3 });
  const uit = [];
  const st0 = await page.evaluate(() => MG.huidig.st);
  const Lmax = st0.reactie ? Math.max(st0.reactie.toets, st0.reactie.tik) : null;
  const momenten = KEUZE.includes(id) ? ['optijd', 'vroeg'] : ['optijd', 'vroeg', 'laat'];
  let gedaan = -1;
  for (const moment of momenten) {
    let d = null, st = null;
    for (let i = 0; i < 600 && !d; i++) {
      st = await page.evaluate(() => (MG.huidig && MG.huidig.fase === 'spelen' ? MG.huidig.staat() : null));
      assert.ok(st && st.fase !== 'klaar', `${id}: te weinig rondes voor ${moment}`);
      const L = st0.reactie ? st0.reactie[bron === 'tik' ? 'tik' : 'toets'] : 0;
      const p = st.ronde > gedaan ? plan(id, st, moment, L) : null;
      if (p && p.kijk) { await page.keyboard.press('Space'); await page.clock.runFor(32); continue; }
      if (p) {
        const nu = await page.evaluate(() => MG.huidig.speltijd());
        if (p.t > nu + 40) d = p;
      }
      if (!d) await page.clock.runFor(24);
    }
    assert.ok(d, `${id}: geen ronde gevonden voor ${moment}`);
    const ts = await page.evaluate(([t, b]) => Math.round(MG.huidig.naarPerf(t) + MG.huidig.correctie(b)), [d.t, bron === 'tik' ? 'tik' : 'toets']);
    const n0 = await page.evaluate(() => MG.huidig.drukken.filter(x => !x.los).length);
    const tik = bron === 'tik' ? await H.opPagina(page, ...tikPlek(id, d)) : null;
    const na = await H.druk(page, ts, { code: d.code, tik });               // ring in de handler, verwerkt in het volgende beeld
    const druk = await page.evaluate(() => MG.huidig.drukken.filter(x => !x.los).slice(-2));
    // precies één druk (het loslaten van een vastgehouden rem telt apart en is geen druk)
    assert.equal(await page.evaluate(() => MG.huidig.drukken.filter(x => !x.los).length), n0 + 1, `${id} ${moment}: precies één druk`);
    const dId = druk[druk.length - 1].id;
    assert.ok(na.d && na.d.beeldVerwerkt != null, `${id} ${moment}: niet verwerkt`);
    assert.ok(na.d.beeldVerwerkt - na.d.beeldHandler <= 1, `${id} ${moment}: te laat verwerkt`);
    let oordeel = null;
    if (DOORKOMST.has(id) && !(moment === 'vroeg')) {
      // het oordeel valt bij de doorkomst: niet later dan teken + langste reactietijd (+ één stap), of na de coyote bij laat
      // (een late druk komt pas binnen op zijn ruwe tijd: ev.t plus de correctie van de bron)
      const corr = await page.evaluate(b => MG.huidig.correctie(b), bron === 'tik' ? 'tik' : 'toets');
      const grens = moment === 'laat' ? d.t + corr + 2 * 1000 / 120 : d.teken + Lmax + 2 * 1000 / 120;
      const r = await page.evaluate(([r0]) => MG.huidig.staat().ronde > r0 || MG.huidig.fase !== 'spelen', [st.ronde]);
      if (!r) await H.naar(page, Math.round(await page.evaluate(t => MG.huidig.naarPerf(t), grens)) + 1);
      await page.clock.runFor(16);
      oordeel = await page.evaluate(() => MG.huidig.staat().laatste);
      assert.ok(oordeel && oordeel.ronde === st.ronde, `${id} ${moment}: geen oordeel bij de doorkomst`);
      assert.ok(oordeel.t <= grens + 1e-6, `${id} ${moment}: oordeel op ${oordeel.t}, uiterlijk ${grens} (druk ${JSON.stringify(druk[druk.length - 1])}, plan ${JSON.stringify(d)}, oordeel ${JSON.stringify(oordeel)})`);
    } else if (DOORKOMST.has(id)) {
      // te vroeg bewegen telt niet (je springt of stuurt wel); de ronde loopt gewoon door
      oordeel = { soort: 'beweging' };
      await H.naar(page, Math.round(await page.evaluate(t => MG.huidig.naarPerf(t), st.oordeel)) + 20);
      await page.clock.runFor(16);
    } else {
      oordeel = await page.evaluate(() => MG.huidig.staat().laatste);
      assert.ok(oordeel && oordeel.id === dId, `${id} ${moment}: het oordeel hoort bij deze druk (${JSON.stringify(oordeel)})`);
      if (oordeel.soort !== 'wacht') assert.equal(oordeel.ronde, st.ronde, `${id} ${moment}: oordeel in de ronde van de druk`);
    }
    const v = TIMING.includes(id) ? await page.evaluate(b => MG.huidig.venster(b), bron === 'tik' ? 'tik' : 'toets') : null;
    const raak = oordeel.soort === 'raak' || oordeel.soort === 'precies';
    if (moment === 'optijd') assert.ok(raak, `${id} op tijd: ${oordeel.soort}`);
    else if (TIMING.includes(id)) {
      const binnen = moment === 'vroeg' ? 50 <= v.vroeg : 50 <= v.laat;
      assert.equal(raak, binnen, `${id} ${moment} (venster ${v.vroeg}/${v.laat}): ${oordeel.soort}`);
    } else if (moment === 'vroeg' && KEUZE.includes(id)) assert.equal(oordeel.soort, 'wacht', `${id} vroeg: ${oordeel.soort}`);
    else assert.ok(!raak, `${id} ${moment}: ${oordeel.soort}`);
    uit.push(`${moment} ${oordeel.soort}`);
    gedaan = Math.max(gedaan, st.ronde);
  }
  // het spel afmaken: de bot speelt de rest op tijd (zonder metingen), dan de uitslag sluiten
  let laatste = null;
  for (let i = 0; i < 2000; i++) {
    const st = await page.evaluate(() => (MG.huidig && MG.huidig.fase === 'spelen' ? MG.huidig.staat() : null));
    if (!st) break;
    const L = st0.reactie ? st0.reactie.toets : 0;
    const p = plan(id, st, 'optijd', L);
    const sl = p ? `${st.ronde}|${p.actie}` : null;
    if (p && p.kijk) await page.keyboard.press('Space');
    else if (p && sl !== laatste && p.t > await page.evaluate(() => MG.huidig.speltijd()) + 20) {
      laatste = sl;
      await H.naar(page, await page.evaluate(t => Math.round(MG.huidig.naarPerf(t) + MG.huidig.correctie('toets')), p.t));
      await page.keyboard.press(p.code);
    }
    await page.clock.runFor(24);
  }
  await H.tot(page, () => MG.huidig && MG.huidig.fase === 'uitslag', null, 30000);
  await H.sluitUitslag(page);
  return uit;
}

let browser, staat;
test.before(async () => { browser = await chromium.launch(); staat = await H.registreer(browser, URL); });
test.after(async () => { if (browser) await browser.close(); });

const GROEPEN = [['timing', TIMING], ['reactie', REACTIE], ['keuze', KEUZE]].filter(([n]) => !process.env.A26_ALLEEN || process.env.A26_ALLEEN.split(',').includes(n));
for (const [naam, lijst] of GROEPEN) {
  test(`Chromium: ${naam}: op tijd, 50 ms te vroeg en 50 ms te laat; één druk, meteen zichtbaar, oordeel in het volgende beeld`, async () => {
    const { context, page, fouten } = await H.open(browser, URL, staat, lijst[0]);
    try {
      const log = [];
      for (let i = 0; i < lijst.length; i++) {
        const id = lijst[i];
        await H.tot(page, s => !!MG.def(s), id);
        const bron = i % 2 ? 'tik' : 'toets';
        log.push(`${id} (${bron}): ${(await proef(page, id, bron, 20 + i)).join(', ')}`);
      }
      console.log('# ' + log.join('\n# '));
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  });
}
void T; void path;

// tabblad verbergen en weglopen halverwege zetten het spel stil; Stoppen sluit; meteen opnieuw spelen werkt (zelfde spel,
// nieuw doek, je personage weer in beeld en niets bijgebouwd tijdens het spelen)
test('Chromium: tabblad verbergen, weglopen halverwege en opnieuw spelen (rennen, plankgas, carjack-tik, ontsnap, bajes-was)', async () => {
  const lijst = ['rennen', 'plankgas', 'carjack-tik', 'ontsnap', 'bajes-was'];
  const { context, page, fouten } = await H.open(browser, URL, staat, lijst[0]);
  try {
    for (const [i, id] of lijst.entries()) {
      await H.start(page, id, { zaad: 40 + i });
      await page.clock.runFor(600);
      const voor = await page.evaluate(() => MG.huidig.sim.t);
      // tabblad weg
      await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
        document.dispatchEvent(new Event('visibilitychange'));
      });
      let st = await page.evaluate(() => ({ fase: MG.huidig.fase, zicht: getComputedStyle(document.querySelector('.mg-veld')).visibility }));
      assert.deepEqual(st, { fase: 'pauze', zicht: 'hidden' }, id + ': tab weg');
      await H.spoel(page, 4000);
      await page.evaluate(() => { delete document.hidden; });
      assert.equal(await page.evaluate(() => MG.huidig.sim.t), voor, id + ': de tijd stond stil');
      await page.locator('.mg-verder').click();
      await page.clock.runFor(1000 + 32);
      assert.equal(await page.evaluate(() => MG.huidig.fase), 'spelen', id + ': verder');
      // weglopen (pagehide): pauze, dan Stoppen
      await page.clock.runFor(300);
      await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
      assert.equal(await page.evaluate(() => MG.huidig.fase), 'pauze', id + ': weglopen');
      await page.evaluate(() => [...document.querySelectorAll('.mg-paneel button')].find(b => b.textContent === 'Stoppen').click());
      const u = await H.tot(page, () => window.__u);
      assert.equal(u.reden, 'gestopt');
      assert.equal(await page.evaluate(() => MG.bezig || !!document.querySelector('.mg-overlay')), false, id + ': overlay weg');
      // opnieuw: je personage staat er weer, niets bijgebouwd
      await H.start(page, id, { zaad: 50 + i });
      const telling = await H.spionneer(page);
      const t0 = await page.evaluate(() => MG.stats.persoon.tekeningen);
      await page.clock.runFor(1500);
      H.geenBouw(await telling());
      const jij = await page.evaluate(() => ({ n: MG.stats.persoon.tekeningen, r: MG.stats.persoon.jij.rechthoek }));
      // Plankgas: je gezicht zit in de laag met de knoppen (één keer getekend, per beeld geplakt)
      if (id !== 'plankgas') assert.ok(jij.n > t0, id + ': je personage wordt getekend');
      const [x, y, b, h] = jij.r;
      assert.ok(x + b > 0 && x < 360 && y + h > 0 && y < 640, `${id}: je personage staat in beeld: ${jij.r}`);
      await page.keyboard.press('Escape');
      await page.evaluate(() => [...document.querySelectorAll('.mg-paneel button')].find(b => b.textContent === 'Overslaan').click());
      assert.equal((await H.tot(page, () => window.__u)).overslaan, true);
    }
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
