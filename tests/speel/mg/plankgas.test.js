'use strict';
// M2-MG groep 4: Plankgas, vluchten met de auto (gedeeld/mg/plankgas.js, public/klik/src/mg/teken/plankgas.js).
//
// Node (vm met alleen OW en MG, geen document):
//   1. bots over 20 zaden, toets en tik: `perfect` wint altijd, `niets` verliest altijd (reden tijd), één knop indrukken en
//      rammen op alle knoppen winnen nooit; ook makkelijk, rang 19 en Ruime timing;
//   2. de bot `mens` (spelersmodel van de tabel, stand van route) scoort binnen de band; speelduur 9 tot 18 s;
//   3. regels: sturen naar de vrije strook (ook twee stroken), slingeren is fout, sturen bij een vrachtwagen is fout (ook na
//      het remmen), remmen
//      vasthouden kost snelheid en loslaten geeft hem terug.
// Chromium op de nep-klok (elk beeld 16 ms):
//   4. `perfect` wint 5 + 5 zaden (toets en tik links, rechts of in het midden), elke druk zichtbaar in hetzelfde beeld; `niets` verliest;
//   5. je eigen personage (testkleur) zit linksboven in beeld; tijdens het spelen wordt niets bijgebouwd;
//   6. pauze, Overslaan en Ruime timing.
// Echte tijd, telefoonprofiel, processor 4 × vertraagd: beeldsnelheid en druk tot beeld (meting).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const { URL } = require('../../hulp/omgeving');
const H = require('./mg-klus-hulp');

const R = require(path.join(H.ROOT, 'gedeeld/mg/plankgas.js'));
const DEF = { id: 'plankgas', tabel: R.tabel, logica: R };
const ACTIES = ['links', 'rechts', 'rem'];

// wat een bot op het teken doet: naar de vrije strook sturen (één of twee drukken) of remmen
function goedePlan(st, t0, bron) {
  if (st.gebeurtenis === 'blok') return [{ actie: 'rem', t: t0, bron }, { actie: 'rem', t: t0 + 300, bron, los: true }];
  const vrij = (st.baan + st.stap) % 3, d = vrij - st.baan, uit = [];
  for (let i = 0; i < Math.abs(d); i++) uit.push({ actie: d < 0 ? 'links' : 'rechts', t: t0 + i * 60, bron });
  return uit;
}
const bots = {
  perfect() { let g = -1; return st => (st.fase === 'wacht' && st.ronde !== g ? (g = st.ronde, goedePlan(st, st.teken)) : null); },
  niets() { return () => null; },
  eenKnop(actie) { let volgende = 0; return (st, t) => (t >= volgende ? (volgende = t + 50, [{ actie, t }]) : null); },
  rammer(zaad) { const r = H.TABEL.rng(zaad * 31 + 7); let volgende = 0; return (st, t) => (t >= volgende ? (volgende = t + 50, [{ actie: ACTIES[Math.floor(r() * 3) % 3], t }]) : null); },
  mens(speler, bron, zaad) {
    const Mo = H.TABEL.MODEL.spelers[speler], X = H.TABEL.MODEL.spel.route, extra = H.TABEL.SPELLEN.route.extra;
    const r = H.TABEL.rng(zaad * 7919 + 3), fk = (X.e0 || 0) + Mo.keuze.fout * (X.e1 || 0);
    let g = -1;
    return st => {
      if (st.fase !== 'wacht' || st.ronde === g) return null;
      g = st.ronde;
      const rm = Mo.reactie[bron], t0 = st.teken + rm.mu + extra + rm.sd * H.normaal(r);
      if (r() < Mo.reactie.vals || r() < fk) {
        if (st.gebeurtenis === 'blok') return [{ actie: 'links', t: t0, bron }];
        const vrij = (st.baan + st.stap) % 3, d = vrij - st.baan;
        return [{ actie: d > 0 ? 'links' : 'rechts', t: t0, bron }];
      }
      return goedePlan(st, t0, bron);
    };
  }
};

test('Node: perfect wint 20 van 20, niets verliest altijd, één knop, slingeren of rammen wint nooit (ook makkelijk, rang 19, ruim)', () => {
  const k = H.laadKern(['plankgas']);
  for (const bron of ['toets', 'tik']) {
    for (let zaad = 1; zaad <= 20; zaad++) {
      const o = { zaad, p: 0.3 };
      const p = k.MG.sim(DEF, o, bots.perfect(), { bron });
      assert.ok(p.gewonnen && p.s === 1 && p.treffers === p.st.rondes, `perfect zaad ${zaad} ${bron}: ${p.s}`);
      const n = k.MG.sim(DEF, o, bots.niets(), { bron });
      assert.ok(!n.gewonnen && n.reden === 'tijd' && n.s === 0, `niets zaad ${zaad}`);
      for (const actie of ACTIES) {
        const e = k.MG.sim(DEF, o, bots.eenKnop(actie), { bron });
        assert.ok(!e.gewonnen && e.s < 0.5, `alleen ${actie} zaad ${zaad} won: ${e.s}`);
      }
      const ram = k.MG.sim(DEF, o, bots.rammer(zaad), { bron });
      assert.ok(!ram.gewonnen && ram.s < 0.2, `rammen zaad ${zaad}: ${ram.s}`);
    }
  }
  for (const o of [{ zaad: 4, klusNr: 1 }, { zaad: 5, rangKlus: 19, rang: 19 }, { zaad: 6, ruim: true }]) {
    const u = k.MG.sim(DEF, o, bots.perfect());
    assert.ok(u.gewonnen, JSON.stringify(o));
    if (o.ruim) assert.ok(u.s <= H.TABEL.RUIM.S_MAX);
  }
});

test('Node: de bot mens scoort binnen de band van de tabel; een spel duurt 9 tot 18 s', () => {
  const k = H.laadKern(['plankgas']);
  const B = H.TABEL.BAND, uit = [];
  for (const [speler, bron, rang, band] of [['gemiddeld', 'toets', 0, B.gemiddeld], ['gemiddeld', 'tik', 0, B.gemiddeld],
    ['gemiddeld', 'toets', 19, B.gemiddeld], ['gemiddeld', 'tik', 19, B.gemiddeld], ['beginner', 'tik', 0, B.beginner],
    ['geoefend', 'toets', 0, B.geoefend]]) {
    const m = H.gemiddeld(k, DEF, { rangKlus: rang, rang }, z => bots.mens(speler, bron, z), { bron }, 300);
    uit.push(`${speler} ${bron} rang ${rang}: s ${m.s}, ${(m.duurMs / 1000).toFixed(1)} s`);
    assert.ok(m.s >= band[0] && m.s <= band[1], `${speler} ${bron} rang ${rang}: s ${m.s} buiten ${band}`);
    assert.ok(m.duurMs >= 9000 && m.duurMs <= 18000, `${speler} ${bron} rang ${rang}: ${m.duurMs} ms`);
  }
  console.log('# mens: ' + uit.join('; '));
});

test('Node: naar de vrije strook (ook twee), slingeren is fout, sturen bij een vrachtwagen is fout, remmen kost snelheid', () => {
  const k = H.laadKern(['plankgas']);
  const st = H.TABEL.stand('route', { p: 0.3 });
  const maak = zaad => {
    const sim = k.MG.maakSim({ def: DEF, id: 'plankgas', tabelId: 'route', st, zaad, venster: () => null, haken: {} });
    let id = 0;
    const geef = (actie, t, los) => sim.geef({ id: ++id, actie, t, t_ruw: t, bron: 'toets', los: !!los });
    const tot = t => { while (sim.t + k.MG.STAP <= t) sim.tot(t); };
    return { sim, geef, tot };
  };
  const zoek = (soort, stap) => { for (let z = 1; z < 200; z++) { const m = maak(z), s = m.sim.spel.staat(); if (s.gebeurtenis === soort && (!stap || s.stap === stap)) return m; } throw new Error('geen zaad'); };
  // twee stroken: van 1 naar 0 is stap 2 ((1 + 2) % 3 = 0); twee drukken naar links
  let m = zoek('auto', 2), s = m.sim.spel.staat();
  m.geef('links', s.teken + 50); m.tot(s.oordeel + 20);
  assert.equal(m.sim.spel.staat().uitslagen[0], 'precies');
  // slingeren: links, rechts, links, rechts, links (5 keer na het teken) eindigt op de vrije strook maar is fout
  m = zoek('auto', 2); s = m.sim.spel.staat();
  ['links', 'rechts', 'links', 'rechts', 'links'].forEach((a, i) => m.geef(a, s.teken + 30 + i * 40));
  m.tot(s.oordeel + 20);
  assert.equal(m.sim.spel.staat().laatste.slingeren, true);
  assert.equal(m.sim.spel.staat().uitslagen[0], 'fout');
  // vrachtwagen: eerst sturen is fout, remmen is raak; remmen kost snelheid, loslaten geeft hem terug
  m = zoek('blok'); s = m.sim.spel.staat();
  m.geef('links', s.teken + 50); m.geef('rem', s.teken + 80); m.tot(s.oordeel + 20);
  assert.equal(m.sim.spel.staat().uitslagen[0], 'fout');
  m = zoek('blok'); s = m.sim.spel.staat();
  m.geef('rem', s.teken + 50); m.geef('rechts', s.teken + 90); m.tot(s.oordeel + 20);
  assert.equal(m.sim.spel.staat().uitslagen[0], 'fout');
  m = zoek('blok'); s = m.sim.spel.staat();
  const v0 = m.sim.spel.rit().v;
  m.geef('rem', s.teken + 50); m.tot(s.teken + 600);
  assert.equal(m.sim.spel.staat().eerste.actie, 'rem');
  const v1 = m.sim.spel.rit().v;
  assert.ok(v1 < v0 - 5 && m.sim.spel.rit().rem, `remmen: ${v0} → ${v1}`);
  m.geef('rem', s.teken + 650, true); m.tot(s.oordeel + 20);
  assert.equal(m.sim.spel.staat().uitslagen[0], 'precies');
  m.tot(s.oordeel + 3000);
  assert.ok(m.sim.spel.rit().v > v1 && !m.sim.spel.rit().rem);
});

// A2-6: wie al op de vrije strook staat of al remde, krijgt zijn oordeel bij de doorkomst (teken + langste reactietijd)
test('Node: het oordeel valt bij de doorkomst als je al stuurde of remde; rooster gelijk', () => {
  const k = H.laadKern(['plankgas']);
  const st = H.TABEL.stand('route', { p: 0.3 });
  const Lmax = Math.max(st.reactie.toets, st.reactie.tik);
  const maak = zaad => {
    const sim = k.MG.maakSim({ def: DEF, id: 'plankgas', tabelId: 'route', st, zaad, venster: () => null, haken: {} });
    let id = 0;
    const geef = (actie, t, los) => sim.geef({ id: ++id, actie, t, t_ruw: t, bron: 'toets', los: !!los });
    const tot = t => { while (sim.t + k.MG.STAP <= t) sim.tot(t); };
    return { sim, geef, tot };
  };
  const zoek = soort => { for (let z = 1; z < 200; z++) { const m = maak(z), s = m.sim.spel.staat(); if (s.gebeurtenis === soort) return m; } throw new Error('geen zaad'); };
  for (const soort of ['auto', 'blok']) {
    const m = zoek(soort), s = m.sim.spel.staat();
    if (soort === 'blok') m.geef('rem', s.teken + 120);
    else { const d = (s.baan + s.stap) % 3 - s.baan; for (let i = 0; i < Math.abs(d); i++) m.geef(d < 0 ? 'links' : 'rechts', s.teken + 120 + i * 50); }
    m.tot(s.teken + Lmax - 10);
    assert.equal(m.sim.spel.staat().uitslagen.length, 0, soort + ': nog geen oordeel');
    m.tot(s.teken + Lmax + 10);
    const na = m.sim.spel.staat();
    assert.deepEqual(na.uitslagen, ['precies'], soort);
    assert.ok(na.laatste.t < s.oordeel - 100, soort + ': het oordeel valt eerder dan voorheen');
    assert.equal(na.begin, s.oordeel + st.pauze * 1000, soort + ': rooster gelijk');
  }
});

// =====================================================================================================================
let browser, staat;
test.before(async () => { browser = await chromium.launch(); staat = await H.registreer(browser, URL); });
test.after(async () => { if (browser) await browser.close(); });

// wacht tot een nieuwe ronde een teken heeft dat nog moet komen; geeft het plan voor die ronde
async function plan(page, bron, vorige) {
  for (let i = 0; i < 400; i++) {
    const p = await page.evaluate(([b, v]) => {
      const h = MG.huidig;
      if (!h || h.fase !== 'spelen') return { klaar: true };
      const st = h.staat();
      if (st.ronde === v || st.fase === 'klaar') return null;
      const vrij = (st.baan + st.stap) % 3;
      return { ts: Math.round(h.naarPerf(st.teken + 40) + h.correctie(b)), ronde: st.ronde, rondes: st.rondes, blok: st.gebeurtenis === 'blok', d: vrij - st.baan };
    }, [bron, vorige]);
    if (p) return p;
    await page.clock.runFor(32);
  }
  throw new Error('geen nieuwe ronde');
}
const ZONE_X = { links: 40, rem: 180, rechts: 320 };
const CODE = { links: 'ArrowLeft', rechts: 'ArrowRight', rem: 'ArrowDown' };

for (const [bron, zaden] of [['toets', [1, 2, 3, 4, 5]], ['tik', [11, 12, 13, 14, 15]]]) {
  test(`nep-klok: perfect wint 5 van 5 zaden met ${bron}; elke druk meteen in beeld`, async () => {
    const { context, page, fouten } = await H.open(browser, URL, staat, 'plankgas');
    try {
      for (const zaad of zaden) {
        await H.start(page, 'plankgas', { zaad, moeilijk: 0.3 });
        let vorige = -1;
        for (;;) {
          const p = await plan(page, bron, vorige);
          if (p.klaar) break;
          const acties = p.blok ? ['rem'] : Array(Math.abs(p.d)).fill(p.d < 0 ? 'links' : 'rechts');
          for (let i = 0; i < acties.length; i++) {
            const tik = bron === 'tik' ? await H.opPagina(page, ZONE_X[acties[i]], 300) : null;
            await H.druk(page, p.ts + i * 64, { code: CODE[acties[i]], tik });
          }
          vorige = p.ronde;
          if (p.ronde + 1 >= p.rondes) break;
        }
        for (let i = 0; i < 60 && await page.evaluate(() => MG.huidig && MG.huidig.fase === 'spelen'); i++) await page.clock.runFor(50);
        const u = await H.sluitUitslag(page);
        assert.ok(u.gewonnen && u.s >= 0.95, `zaad ${zaad}: ${JSON.stringify({ s: u.s, t: u.treffers, r: u.reden })}`);
        assert.equal(u.stats.bron, bron);
      }
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  });
}

test('nep-klok: niets doen verliest; eigen personage linksboven in beeld; niets bijgebouwd tijdens het spelen', async () => {
  const { context, page, fouten } = await H.open(browser, URL, staat, 'plankgas');
  try {
    await page.evaluate(() => { window.__u = null; MG.speel('plankgas', { zaad: 9, moeilijk: 0.3 }).then(u => { window.__u = u; }); });
    await H.tot(page, () => MG.huidig && MG.huidig.klaar);
    const sl = await page.evaluate(() => ({ jij: MG.huidig.persoon.sleutel, eigen: OW.Persoon.spec(S.profiel.char).sleutel }));
    assert.equal(sl.jij, sl.eigen, 'de sprites zijn van het eigen personage');
    const telling = await H.spionneer(page);
    await page.keyboard.press('Enter');
    await H.spoel(page, 2000);
    await page.clock.runFor(1000 + 32);
    await page.clock.runFor(600);
    const tk = await H.testkleuren(page);
    const jij = await H.pixels(page, await page.evaluate(() => MG.stats.persoon.jij.rechthoek), tk);
    console.log(`# personage: ${jij.n} pixels in de testkleur`);
    assert.ok(jij.n >= 10, `te weinig pixels in de testkleur: ${jij.n}`);
    for (let i = 0; i < 40 && await page.evaluate(() => MG.huidig.fase) === 'spelen'; i++) await H.spoel(page, 1000);
    H.geenBouw(await telling());
    const u = await H.sluitUitslag(page);
    assert.ok(!u.gewonnen && u.reden === 'tijd' && u.s === 0, JSON.stringify(u));
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('nep-klok: pauze, Overslaan en Ruime timing', async () => {
  const { context, page, fouten } = await H.open(browser, URL, staat, 'plankgas');
  try {
    await H.start(page, 'plankgas', { zaad: 5, moeilijk: 0.3 });
    await H.pauzeProef(page, 'Space');
    await H.start(page, 'plankgas', { zaad: 5, moeilijk: 0.3, ruim: true });
    const r = await page.evaluate(() => ({ st: MG.huidig.st }));
    const gewoon = await page.evaluate(() => OW.mg.tabel.stand('route', { p: 0.3 }));
    assert.equal(r.st.ruim, true);
    assert.equal(r.st.reactie.toets, Math.round(gewoon.reactie.toets * 1.5));
    // een late reactie die zonder Ruime timing te laat is, telt nu
    const p = await page.evaluate(L => { const h = MG.huidig, st = h.staat(), vrij = (st.baan + st.stap) % 3;
      return { ts: Math.round(h.naarPerf(st.teken + L) + h.correctie('toets')), blok: st.gebeurtenis === 'blok', d: vrij - st.baan }; }, gewoon.reactie.toets + 80);
    await H.druk(page, p.ts, { code: p.blok ? 'ArrowDown' : p.d < 0 ? 'ArrowLeft' : 'ArrowRight' });
    if (!p.blok && Math.abs(p.d) === 2) await H.druk(page, p.ts + 30, { code: p.d < 0 ? 'ArrowLeft' : 'ArrowRight' });
    for (let i = 0; i < 40 && await page.evaluate(() => MG.huidig.staat().uitslagen.length) === 0; i++) await page.clock.runFor(50);
    assert.equal(await page.evaluate(() => MG.huidig.staat().uitslagen[0]), 'raak');
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.querySelector('.mg-paneel button:nth-of-type(3)').click());
    await H.tot(page, () => window.__u);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('echte tijd, telefoonprofiel, processor 4 × vertraagd: beeldsnelheid en druk tot beeld (meting)', async () => {
  const m = await H.meetEcht(browser, URL, staat, 'plankgas', { zaad: 21, moeilijk: 0.3 },
    (st, t) => (st.fase === 'zicht' && st.vrij != null && t >= st.teken + 250 && (st.gebeurtenis === 'blok' ? !st.eerste : st.baan !== st.vrij)
      ? { sleutel: st.ronde + ':' + st.baan, code: st.gebeurtenis === 'blok' ? 'ArrowDown' : st.vrij < st.baan ? 'ArrowLeft' : 'ArrowRight' } : null));
  const s = m.stats;
  console.log(`# plankgas, echte tijd, telefoon 390×844 DPR 3, CPU 4×: ${s.fps} fps, frame p95 ${s.frame_p95} ms over ${s.frames} beelden; ` +
    `doek ${s.doek.breed}×${s.doek.hoog} (dpr ${s.doek.dpr}, ${s.doekStappen} stap omlaag); druk tot beeld mediaan ${s.latentie_med} ms; ` +
    `belasting van de machine ${m.last} op ${m.kernen} kernen`);
  assert.ok(s.fps > 0 && s.frames > 20);
  assert.ok(s.doek.breed * s.doek.hoog <= 1.0e6);
  if (m.last / m.kernen <= 0.5) assert.ok(s.fps >= 55, `${s.fps} fps op een rustige machine`);
});
