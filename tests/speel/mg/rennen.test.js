'use strict';
// M2-MG groep 4: Rennen, vluchten te voet (gedeeld/mg/rennen.js, public/klik/src/mg/teken/rennen.js).
//
// Node (vm met alleen OW en MG, geen document):
//   1. bots over 20 zaden, toets en tik: `perfect` wint altijd, `niets` verliest altijd (reden tijd), één knop indrukken en
//      rammen op alle knoppen winnen nooit; ook makkelijk, rang 19 en Ruime timing;
//   2. de bot `mens` (spelersmodel van de tabel, stand van route) scoort binnen de band; speelduur 9 tot 18 s;
//   3. regels: een beweging vóór het teken telt niet, een verkeerde beweging is fout, twee verschillende is paniek (fout),
//      de knoppen onderin kiezen op de plek van de tik; de soorten hindernis zijn eerlijk verdeeld.
// Chromium op de nep-klok (elk beeld 16 ms):
//   4. `perfect` wint 5 + 5 zaden (toets en tik op de knoppen), elke druk zichtbaar in hetzelfde beeld; `niets` verliest;
//   5. je eigen personage (testkleur) rent in beeld; tijdens het spelen wordt niets bijgebouwd;
//   6. pauze, Overslaan en Ruime timing.
// Echte tijd, telefoonprofiel, processor 4 × vertraagd: beeldsnelheid en druk tot beeld (meting).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const { URL } = require('../../hulp/omgeving');
const H = require('./mg-klus-hulp');

const R = require(path.join(H.ROOT, 'gedeeld/mg/rennen.js'));
const DEF = { id: 'rennen', tabel: R.tabel, logica: R };
const SOORTEN = ['spring', 'buk', 'wijk'];
const CODE = { spring: 'Space', buk: 'ArrowDown', wijk: 'ArrowRight' };

const bots = {
  perfect() { let g = -1; return st => (st.fase === 'zicht' && st.ronde !== g ? (g = st.ronde, [{ actie: st.nodig, t: st.teken }]) : null); },
  niets() { return () => null; },
  eenKnop(soort) { let volgende = 0; return (st, t) => (t >= volgende ? (volgende = t + 50, [{ actie: soort, t }]) : null); },
  rammer(zaad) { const r = H.TABEL.rng(zaad * 31 + 7); let volgende = 0; return (st, t) => (t >= volgende ? (volgende = t + 50, [{ actie: SOORTEN[Math.floor(r() * 3) % 3], t }]) : null); },
  // spelersmodel van de tabel (route: reactietijd + extra, kans op een verkeerde beweging)
  mens(speler, bron, zaad) {
    const Mo = H.TABEL.MODEL.spelers[speler], X = H.TABEL.MODEL.spel.route, extra = H.TABEL.SPELLEN.route.extra;
    const r = H.TABEL.rng(zaad * 7919 + 3), fk = (X.e0 || 0) + Mo.keuze.fout * (X.e1 || 0);
    let g = -1;
    return st => {
      if (st.fase !== 'zicht' || st.ronde === g) return null;
      g = st.ronde;
      const rm = Mo.reactie[bron], rt = rm.mu + extra + rm.sd * H.normaal(r);
      const fout = r() < Mo.reactie.vals || r() < fk;
      return [{ actie: fout ? SOORTEN.find(x => x !== st.nodig) : st.nodig, t: st.teken + rt, bron }];
    };
  }
};

test('Node: perfect wint 20 van 20, niets verliest altijd, één knop of rammen wint nooit (ook makkelijk, rang 19, ruim)', () => {
  const k = H.laadKern(['rennen']);
  for (const bron of ['toets', 'tik']) {
    for (let zaad = 1; zaad <= 20; zaad++) {
      const o = { zaad, p: 0.3 };
      const p = k.MG.sim(DEF, o, bots.perfect(), { bron });
      assert.ok(p.gewonnen && p.s === 1 && p.treffers === p.st.rondes, `perfect zaad ${zaad} ${bron}: ${p.s}`);
      const n = k.MG.sim(DEF, o, bots.niets(), { bron });
      assert.ok(!n.gewonnen && n.reden === 'tijd' && n.s === 0, `niets zaad ${zaad}`);
      for (const soort of SOORTEN) {
        const e = k.MG.sim(DEF, o, bots.eenKnop(soort), { bron });
        assert.ok(!e.gewonnen && e.s < 0.5, `alleen ${soort} zaad ${zaad} won: ${e.s}`);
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
  const k = H.laadKern(['rennen']);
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

test('Node: vóór het teken telt niet, verkeerd is fout, twee verschillende is paniek; knoppen op de plek; eerlijke verdeling', () => {
  const k = H.laadKern(['rennen']);
  const st = H.TABEL.stand('route', { p: 0.3 });
  const maak = zaad => {
    const meldingen = [];
    const sim = k.MG.maakSim({ def: DEF, id: 'rennen', tabelId: 'route', st, zaad, venster: () => null, haken: { melding: s => meldingen.push(s) } });
    let id = 0;
    const geef = (actie, t, x) => sim.geef({ id: ++id, actie, t, t_ruw: t, bron: x ? 'tik' : 'toets', los: false, x: x && x[0], y: x && x[1] });
    const tot = t => { while (sim.t + k.MG.STAP <= t) sim.tot(t); };
    return { sim, geef, tot, meldingen };
  };
  // 1. vóór het teken springen telt niet; daarna goed = raak
  let m = maak(3), s = m.sim.spel.staat();
  m.geef(s.nodig === 'spring' ? 'buk' : 'spring', s.teken - 200); m.geef(s.nodig, s.teken + 100);
  m.tot(s.oordeel + 20);
  assert.equal(m.sim.spel.staat().uitslagen[0], 'precies');
  // 2. verkeerd is fout
  m = maak(3); s = m.sim.spel.staat();
  m.geef(SOORTEN.find(x => x !== s.nodig), s.teken + 100); m.tot(s.oordeel + 20);
  assert.equal(m.sim.spel.staat().uitslagen[0], 'fout');
  // 3. eerst goed en dan een andere: paniek is fout; dezelfde nog eens: geen probleem
  m = maak(3); s = m.sim.spel.staat();
  m.geef(s.nodig, s.teken + 100); m.geef(SOORTEN.find(x => x !== s.nodig), s.teken + 150); m.tot(s.oordeel + 20);
  assert.equal(m.sim.spel.staat().uitslagen[0], 'fout');
  assert.equal(m.sim.spel.staat().laatste.paniek, true);
  m = maak(3); s = m.sim.spel.staat();
  m.geef(s.nodig, s.teken + 100); m.geef(s.nodig, s.teken + 150); m.tot(s.oordeel + 20);
  assert.equal(m.sim.spel.staat().uitslagen[0], 'precies');
  // 4. een tik op de knoppen kiest de beweging; boven de knoppen is het "Wacht"
  assert.deepEqual([R.knopVan(60, 600), R.knopVan(180, 600), R.knopVan(300, 600), R.knopVan(180, 300)], ['spring', 'buk', 'wijk', null]);
  m = maak(3); s = m.sim.spel.staat();
  m.geef('knop', s.teken - 300, [180, 300]); m.tot(s.teken - 250);
  assert.equal(m.meldingen.pop(), 'wacht');
  m.geef('knop', s.teken + 120, [{ spring: 60, buk: 180, wijk: 300 }[s.nodig], 600]); m.tot(s.oordeel + 20);
  assert.equal(m.sim.spel.staat().uitslagen[0], 'precies');
  // 5. bij een blok wijk je uit naar de vrije baan
  for (let zaad = 1; zaad < 40; zaad++) {
    m = maak(zaad); s = m.sim.spel.staat();
    if (s.hindernis !== 'blok') continue;
    m.tot(s.teken + 10);
    const vrij = m.sim.spel.staat().vrij;
    assert.ok(!m.sim.spel.staat().bezet.includes(vrij));
    m.geef('wijk', s.teken + 60); m.tot(s.teken + 80);
    assert.equal(m.sim.spel.baan(), vrij);
    break;
  }
  // 6. eerlijk verdeeld: elke soort hooguit ceil(N/3) keer
  for (let n = 3; n <= 9; n++) for (let zaad = 1; zaad < 30; zaad++) {
    const lijst = R.verdeling(n, H.TABEL.rng(zaad));
    for (const x of ['hek', 'steiger', 'blok']) assert.ok(lijst.filter(y => y === x).length <= Math.ceil(n / 3));
  }
});

// A2-6: wie al bewoog krijgt zijn oordeel bij de doorkomst (teken + reactietijd van zijn bron), niet pas na coyote + VERWERK;
// het rooster verandert niet en een druk na het oordeel telt niet dubbel
test('Node: wie al bewoog krijgt zijn oordeel bij de doorkomst; zonder beweging pas daarna; rooster gelijk', () => {
  const k = H.laadKern(['rennen']);
  const st = H.TABEL.stand('route', { p: 0.3 });
  const maak = zaad => {
    const sim = k.MG.maakSim({ def: DEF, id: 'rennen', tabelId: 'route', st, zaad, venster: () => null, haken: {} });
    let id = 0;
    const geef = (actie, t, bron) => sim.geef({ id: ++id, actie, t, t_ruw: t, bron: bron || 'toets', los: false });
    const tot = t => { while (sim.t + k.MG.STAP <= t) sim.tot(t); };
    return { sim, geef, tot };
  };
  for (const [zaad, bron] of [[3, 'toets'], [7, 'tik'], [11, 'toets']]) {
    const L = st.reactie[bron];
    let m = maak(zaad), s = m.sim.spel.staat();
    m.geef(s.nodig, s.teken + 150, bron);
    m.tot(s.teken + L - 10);
    assert.equal(m.sim.spel.staat().uitslagen.length, 0, 'nog geen oordeel voor de doorkomst');
    m.tot(s.teken + L + 10);
    const na = m.sim.spel.staat();
    assert.deepEqual(na.uitslagen, ['precies']);
    assert.ok(na.laatste.t <= s.teken + L + 10 && na.laatste.t < s.oordeel - 100, `oordeel op ${na.laatste.t}, teken ${s.teken}`);
    assert.equal(na.begin, s.oordeel + st.pauze * 1000, 'de volgende ronde begint op hetzelfde moment als voorheen');
    // een andere beweging na het oordeel (nog voor de volgende ronde) is geen paniek meer
    m.geef(SOORTEN.find(x => x !== s.nodig), s.teken + L + 40, bron);
    m.tot(s.oordeel + 20);
    assert.deepEqual(m.sim.spel.staat().uitslagen, ['precies']);
    // niets gedaan: het oordeel valt pas op `oordeel` (een late druk binnen de coyote is nog raak)
    m = maak(zaad); s = m.sim.spel.staat();
    m.tot(s.oordeel - 10);
    assert.equal(m.sim.spel.staat().uitslagen.length, 0);
    m.geef(s.nodig, s.teken + L + 50, bron);
    m.tot(s.oordeel + 20);
    assert.equal(m.sim.spel.staat().uitslagen[0], 'raak');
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
      return { ts: Math.round(h.naarPerf(st.teken + 40) + h.correctie(b)), ronde: st.ronde, rondes: st.rondes, nodig: st.nodig };
    }, [bron, vorige]);
    if (p) return p;
    await page.clock.runFor(32);
  }
  throw new Error('geen nieuwe ronde');
}
const KNOP_X = { spring: 60, buk: 180, wijk: 300 };

for (const [bron, zaden] of [['toets', [1, 2, 3, 4, 5]], ['tik', [11, 12, 13, 14, 15]]]) {
  test(`nep-klok: perfect wint 5 van 5 zaden met ${bron}; elke druk meteen in beeld`, async () => {
    const { context, page, fouten } = await H.open(browser, URL, staat, 'rennen');
    try {
      for (const zaad of zaden) {
        await H.start(page, 'rennen', { zaad, moeilijk: 0.3 });
        let vorige = -1;
        for (;;) {
          const p = await plan(page, bron, vorige);
          if (p.klaar) break;
          const tik = bron === 'tik' ? await H.opPagina(page, KNOP_X[p.nodig], 600) : null;
          await H.druk(page, p.ts, { code: CODE[p.nodig], tik });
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

test('nep-klok: niets doen verliest; eigen personage rent in beeld; niets bijgebouwd tijdens het spelen', async () => {
  const { context, page, fouten } = await H.open(browser, URL, staat, 'rennen');
  try {
    await page.evaluate(() => { window.__u = null; MG.speel('rennen', { zaad: 9, moeilijk: 0.3 }).then(u => { window.__u = u; }); });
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
    assert.ok(jij.n >= 25, `te weinig pixels in de testkleur: ${jij.n}`);
    const namen = await page.evaluate(() => MG.huidig.persoon.beelden.filter(n => n.startsWith('rennen')).length);
    assert.ok(namen === 16 || namen === 8, 'de echte rencyclus (16 beelden, of 8 als het blad te groot wordt)');
    const bewegingen = await page.evaluate(() => ['ren-sprong', 'ren-land', 'ren-duik', 'ren-wijk', 'ren-struikel'].every(r => MG.huidig.persoon.beelden.includes(r + ':0')));
    assert.ok(bewegingen, 'de bewegingen van rennen staan in het blad');
    for (let i = 0; i < 40 && await page.evaluate(() => MG.huidig.fase) === 'spelen'; i++) await H.spoel(page, 1000);
    H.geenBouw(await telling());
    const u = await H.sluitUitslag(page);
    assert.ok(!u.gewonnen && u.reden === 'tijd' && u.s === 0, JSON.stringify(u));
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('nep-klok: pauze, Overslaan en Ruime timing', async () => {
  const { context, page, fouten } = await H.open(browser, URL, staat, 'rennen');
  try {
    await H.start(page, 'rennen', { zaad: 5, moeilijk: 0.3 });
    await H.pauzeProef(page, 'Space');
    await H.start(page, 'rennen', { zaad: 5, moeilijk: 0.3, ruim: true });
    const r = await page.evaluate(() => ({ st: MG.huidig.st }));
    const gewoon = await page.evaluate(() => OW.mg.tabel.stand('route', { p: 0.3 }));
    assert.equal(r.st.ruim, true);
    assert.equal(r.st.reactie.toets, Math.round(gewoon.reactie.toets * 1.5));
    // een late reactie die zonder Ruime timing te laat is, telt nu
    const p = await page.evaluate(L => { const h = MG.huidig, st = h.staat(); return { ts: Math.round(h.naarPerf(st.teken + L) + h.correctie('toets')), nodig: st.nodig }; }, gewoon.reactie.toets + 80);
    await H.druk(page, p.ts, { code: CODE[p.nodig] });
    for (let i = 0; i < 40 && await page.evaluate(() => MG.huidig.staat().uitslagen.length) === 0; i++) await page.clock.runFor(50);
    assert.equal(await page.evaluate(() => MG.huidig.staat().uitslagen[0]), 'raak');
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.querySelector('.mg-paneel button:nth-of-type(3)').click());
    await H.tot(page, () => window.__u);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('echte tijd, telefoonprofiel, processor 4 × vertraagd: beeldsnelheid en druk tot beeld (meting)', async () => {
  const m = await H.meetEcht(browser, URL, staat, 'rennen', { zaad: 21, moeilijk: 0.3 },
    (st, t) => (st.fase === 'zicht' && !st.eerste && t >= st.teken + 250 ? { sleutel: st.ronde, code: { spring: 'Space', buk: 'ArrowDown', wijk: 'ArrowRight' }[st.nodig] } : null));
  const s = m.stats;
  console.log(`# rennen, echte tijd, telefoon 390×844 DPR 3, CPU 4×: ${s.fps} fps, frame p95 ${s.frame_p95} ms over ${s.frames} beelden; ` +
    `doek ${s.doek.breed}×${s.doek.hoog} (dpr ${s.doek.dpr}, ${s.doekStappen} stap omlaag); druk tot beeld mediaan ${s.latentie_med} ms; ` +
    `belasting van de machine ${m.last} op ${m.kernen} kernen`);
  assert.ok(s.fps > 0 && s.frames > 20);
  assert.ok(s.doek.breed * s.doek.hoog <= 1.0e6);
  if (m.last / m.kernen <= 0.5) assert.ok(s.fps >= 55, `${s.fps} fps op een rustige machine`);
});
