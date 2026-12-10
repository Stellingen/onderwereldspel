'use strict';
// M1-13: het klus-minigame Slot (gedeeld/mg/lock.js, public/klik/src/mg/teken/lock.js).
//
// Node (vm met alleen OW en MG, geen document):
//   1. bots over 20 zaden, toets en tik: `perfect` wint altijd, `niets` verliest altijd (reden tijd), stampen loont niet;
//      ook in de makkelijkste stand, op rang 19 en met Ruime timing (zonder klok: de pin blijft langskomen);
//   2. de bot `mens` (spelersmodel van de tabel) scoort binnen de band van de tabel; speelduur 9 tot 18 s;
//   3. twee missers geven een ademronde die niet meetelt; een druk tussen twee rondes geeft `wacht`.
// Chromium op de nep-klok (elk beeld 16 ms):
//   4. `perfect` wint 20 van 20 zaden (10 toets, 10 tik), elke druk zichtbaar in hetzelfde beeld en de uitslag in het
//      volgende; de streep van de uitslag staat in het volgende beeld op het canvas; `niets` verliest;
//   5. je eigen personage (testkleur) en je eigen handen (huidtint) in beeld; tijdens het spelen wordt niets bijgebouwd;
//   6. pauze, Overslaan en Ruime timing.
// Echte tijd, telefoonprofiel, processor 4 × vertraagd: beeldsnelheid (meting, met de drukte van de machine).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const { URL } = require('../../hulp/omgeving');
const H = require('./mg-klus-hulp');

const LOCK = require(path.join(H.ROOT, 'gedeeld/mg/lock.js'));
const DEF = { id: 'lock', tabel: 'lock', logica: LOCK };

const bots = {
  perfect() { let gedaan = ''; return st => { const k = st.ronde + st.soort + st.adems; return st.fase === 'ronde' && k !== gedaan ? (gedaan = k, [{ actie: 'druk', t: st.doel }]) : null; }; },
  niets() { return () => null; },
  stamper() { let volgende = 0; return (st, t) => (t >= volgende ? (volgende = t + 50, [{ actie: 'druk', t }]) : null); },
  // spelersmodel van de tabel: drukfout ~ N(bias, sd) rond het doel
  mens(speler, bron, zaad) {
    const M = H.TABEL.MODEL.spelers[speler].timing[bron], X = H.TABEL.MODEL.spel.lock;
    const r = H.TABEL.rng(zaad * 7919 + 13);
    let gedaan = '';
    return st => {
      const k = st.ronde + st.soort + st.adems;
      if (st.fase === 'pauze' || st.fase === 'klaar' || k === gedaan) return null;
      gedaan = k;
      return [{ actie: 'druk', t: st.doel + M.bias + M.sd * (X.sd || 1) * H.normaal(r) }];
    };
  }
};

test('Node: perfect wint 20 van 20, niets verliest altijd, stampen loont niet (toets en tik, ook makkelijk, rang 19 en ruim)', () => {
  const k = H.laadKern(['lock']);
  for (const bron of ['toets', 'tik']) {
    for (let zaad = 1; zaad <= 20; zaad++) {
      const o = { zaad, p: 0.3 };
      const p = k.MG.sim(DEF, o, bots.perfect(), { bron });
      assert.ok(p.gewonnen && p.s === 1 && p.treffers === p.st.rondes, `perfect zaad ${zaad} ${bron}: ${JSON.stringify({ s: p.s, t: p.treffers })}`);
      const n = k.MG.sim(DEF, o, bots.niets(), { bron });
      assert.ok(!n.gewonnen && n.reden === 'tijd' && n.s === 0, `niets zaad ${zaad}`);
      const s = k.MG.sim(DEF, o, bots.stamper(), { bron });
      assert.ok(!s.gewonnen && s.s < 0.3, `stamper zaad ${zaad} won: ${s.treffers}`);
    }
  }
  for (const o of [{ zaad: 4, klusNr: 1 }, { zaad: 5, rangKlus: 19, rang: 19 }, { zaad: 6, ruim: true }]) {
    const u = k.MG.sim(DEF, o, bots.perfect());
    assert.ok(u.gewonnen, JSON.stringify(o));
    if (o.ruim) assert.ok(u.s <= H.TABEL.RUIM.S_MAX && u.st.rondeKlok === null);
  }
  // Ruime timing heeft geen klok: niets doen eindigt niet vanzelf (Overslaan kan altijd), een late doorgang telt nog
  const r = k.MG.sim(DEF, { zaad: 3, ruim: true }, bots.niets(), { maxMs: 30000 });
  assert.equal(r.reden, 'bezig');
  const laat = k.MG.sim(DEF, { zaad: 3, ruim: true }, (() => { let g = ''; return st => { const kk = st.ronde + st.soort; return st.fase === 'ronde' && kk !== g ? (g = kk, [{ actie: 'druk', t: st.doel + 2 * st.periode }]) : null; }; })());
  assert.ok(laat.gewonnen && laat.treffers === laat.st.rondes, 'de derde doorgang telt zonder klok');
});

test('Node: de bot mens scoort binnen de band van de tabel; een spel duurt 9 tot 18 s', () => {
  const k = H.laadKern(['lock']);
  const B = H.TABEL.BAND;
  const uit = [];
  for (const [speler, bron, rang, band] of [['gemiddeld', 'toets', 0, B.gemiddeld], ['gemiddeld', 'tik', 0, B.gemiddeld],
    ['gemiddeld', 'toets', 19, B.gemiddeld], ['gemiddeld', 'tik', 19, B.gemiddeld], ['beginner', 'tik', 0, B.beginner]]) {
    const gek = H.TABEL.MODEL.spelers[speler].timing.gekalibreerd;
    const m = H.gemiddeld(k, DEF, { rangKlus: rang, rang }, z => bots.mens(speler, bron, z), { bron, gekalibreerd: gek }, 300);
    uit.push(`${speler} ${bron} rang ${rang}: s ${m.s}, ${(m.duurMs / 1000).toFixed(1)} s`);
    assert.ok(m.s >= band[0] && m.s <= band[1], `${speler} ${bron} rang ${rang}: s ${m.s} buiten ${band}`);
    assert.ok(m.duurMs >= 9000 && m.duurMs <= 18000, `${speler} ${bron} rang ${rang}: ${m.duurMs} ms`);
  }
  console.log('# mens: ' + uit.join('; '));
});

test('Node: twee missers geven een ademronde die niet meetelt; een druk in de pauze geeft wacht', () => {
  const k = H.laadKern(['lock']);
  const meldingen = [];
  const st = H.TABEL.stand('lock', { p: 0 });
  const sim = k.MG.maakSim({ def: DEF, id: 'lock', tabelId: 'lock', st, zaad: 9, venster: b => k.MG.venster(st, b, { gekalibreerd: true }),
    haken: { melding: s => meldingen.push(s) } });
  let id = 0;
  const geef = t => sim.geef({ id: ++id, actie: 'druk', t, t_ruw: t, bron: 'toets', los: false });
  const tot = t => { while (sim.t + k.MG.STAP <= t) sim.tot(t); };
  geef(10);                                                  // vóór de eerste ronde
  tot(20);
  assert.equal(meldingen.pop(), 'wacht');
  let s = sim.spel.staat();
  geef(s.begin + 5); tot(s.begin + 20);                  // veel te vroeg: mis 1
  s = sim.spel.staat();
  assert.equal(s.paniek, 1);
  geef(s.begin + 5); tot(s.begin + 20);                  // mis 2: paniek vol
  s = sim.spel.staat();
  assert.equal(s.soort, 'adem');
  assert.equal(s.ronde, 2, 'de adem neemt geen pin in');
  geef(s.doel); tot(s.doel + 20);                        // adem raak: rustig
  s = sim.spel.staat();
  assert.equal(s.soort, 'pin');
  assert.equal(s.paniek, 0);
  assert.equal(s.treffers, 0);
  assert.deepEqual(s.pinnen, ['vroeg', 'vroeg']);
});

// =====================================================================================================================
let browser, staat;
test.before(async () => { browser = await chromium.launch(); staat = await H.registreer(browser, URL); });
test.after(async () => { if (browser) await browser.close(); });

async function plan(page, bron) {
  return page.evaluate(b => {
    const h = MG.huidig, st = h.staat();
    return { ts: Math.round(h.naarPerf(st.doel) + h.correctie(b)), ronde: st.ronde, rondes: st.rondes };
  }, bron);
}

for (const [bron, zaden] of [['toets', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]], ['tik', [11, 12, 13, 14, 15, 16, 17, 18, 19, 20]]]) {
  test(`nep-klok: perfect wint 10 van 10 zaden met ${bron}; elke druk meteen in beeld`, async () => {
    const { context, page, fouten } = await H.open(browser, URL, staat, 'lock');
    try {
      for (const zaad of zaden) {
        await H.start(page, 'lock', { zaad, moeilijk: 0.3 });
        const tik = bron === 'tik' ? await H.opPagina(page, 180, 400) : null;
        for (;;) {
          const p = await plan(page, bron);
          const na = await H.druk(page, p.ts, { tik });
          assert.ok(['precies', 'raak'].includes(na.laatste.soort), `zaad ${zaad} ronde ${p.ronde}: ${na.laatste.soort} ${na.laatste.fout}`);
          if (zaad === zaden[0] && p.ronde === 0) {
            // de streep van de uitslag (groen) staat in dit beeld naast de gouden lijn bij de eerste pin
            const px = await page.evaluate(() => { const c = MG.huidig.doek.canvas, s = c.width / 360; return [...c.getContext('2d').getImageData(Math.round(68 * s), Math.round(385 * s), 1, 1).data].slice(0, 3); });
            assert.deepEqual(px, [0x8e, 0xe3, 0xa8], 'uitslag in het volgende beeld op het canvas');
          }
          if (p.ronde + 1 >= p.rondes) break;
        }
        const u = await H.sluitUitslag(page);
        assert.ok(u.gewonnen && u.s >= 0.95, `zaad ${zaad}: ${JSON.stringify({ s: u.s, t: u.treffers, r: u.reden })}`);
        assert.equal(u.stats.bron, bron);
      }
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  });
}

test('nep-klok: niets doen verliest altijd', async () => {
  const { context, page, fouten } = await H.open(browser, URL, staat, 'lock');
  try {
    for (const zaad of [1, 2]) {
      await H.start(page, 'lock', { zaad, moeilijk: 0.3 });
      for (let i = 0; i < 60 && await page.evaluate(() => MG.huidig.fase) === 'spelen'; i++) await H.spoel(page, 1000);
      const u = await H.sluitUitslag(page);
      assert.ok(!u.gewonnen && u.reden === 'tijd' && u.s === 0, JSON.stringify(u));
    }
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('nep-klok: eigen personage en eigen handen in beeld, niets bijgebouwd tijdens het spelen', async () => {
  const { context, page, fouten } = await H.open(browser, URL, staat, 'lock');
  try {
    await page.evaluate(() => { window.__u = null; MG.speel('lock', { zaad: 9, moeilijk: 0.3 }).then(u => { window.__u = u; }); });
    await H.tot(page, () => MG.huidig && MG.huidig.klaar);
    const sl = await page.evaluate(() => ({ jij: MG.huidig.persoon.sleutel, eigen: OW.Persoon.spec(S.profiel.char).sleutel }));
    assert.equal(sl.jij, sl.eigen, 'de sprites zijn van het eigen personage');
    const telling = await H.spionneer(page);
    await page.keyboard.press('Enter');
    await H.spoel(page, 2000);
    await page.clock.runFor(1000 + 32);
    const tk = await H.testkleuren(page);
    const huid = await page.evaluate(() => { const t = OW.Persoon.tonenHuid(OW.Persoon.spec(S.profiel.char).huid); return [t.b, t.s, t.h]; });
    for (;;) {
      const p = await plan(page, 'toets');
      await H.druk(page, p.ts);
      if (p.ronde === 0) {
        const jij = await H.pixels(page, await page.evaluate(() => MG.stats.persoon.jij.rechthoek), tk);
        const hand = await H.pixels(page, [0, 430, 90, 104], huid, 12);
        console.log(`# personage: ${jij.n} pixels in de testkleur; hand: ${hand.n} pixels in de eigen huidtint`);
        assert.ok(jij.n >= 40, `te weinig pixels in de testkleur: ${jij.n}`);
        assert.ok(hand.n >= 200, `te weinig pixels in de huidtint: ${hand.n}`);
      }
      if (p.ronde + 1 >= p.rondes) break;
    }
    H.geenBouw(await telling());
    assert.ok((await page.evaluate(() => MG.stats.persoon.tekeningen)) > 40, 'het personage staat in elk beeld');
    const u = await H.sluitUitslag(page);
    assert.ok(u.gewonnen);
    // tegenproef: een ander personage heeft de testkleur niet en een andere huidtint
    await page.evaluate(p => { S.profiel.char = p; window.__u = null; MG.speel('lock', { zaad: 9 }).then(u => { window.__u = u; }); }, H.ANDERE_PERSOON);
    await H.tot(page, () => MG.huidig && MG.huidig.klaar && MG.stats.persoon.jij.rechthoek);
    await page.keyboard.press('Enter');
    await page.clock.runFor(200);
    const ander = await H.pixels(page, await page.evaluate(() => MG.stats.persoon.jij.rechthoek), tk);
    const anderHand = await H.pixels(page, [0, 430, 90, 104], huid, 6);
    assert.ok(ander.n < 5, `een ander personage heeft ${ander.n} pixels in de testkleur`);
    assert.ok(anderHand.n < 50, `een ander personage heeft ${anderHand.n} pixels in de huidtint van het testpersonage`);
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.querySelector('.mg-paneel button:nth-of-type(2)').click());
    await H.tot(page, () => window.__u);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('nep-klok: pauze, Overslaan en Ruime timing', async () => {
  const { context, page, fouten } = await H.open(browser, URL, staat, 'lock');
  try {
    await H.start(page, 'lock', { zaad: 5, moeilijk: 0.3 });
    await H.pauzeProef(page, 'Space');
    // Ruime timing: vensters × 1,5 en geen klok; een druk op de tweede doorgang telt
    await H.start(page, 'lock', { zaad: 5, moeilijk: 0.3, ruim: true });
    const r = await page.evaluate(() => ({ st: MG.huidig.st, v: MG.huidig.venster('toets'), s: MG.huidig.staat() }));
    const gewoon = await page.evaluate(() => OW.mg.tabel.stand('lock', { p: 0.3 }));
    assert.equal(r.st.ruim, true);
    assert.equal(r.st.zonderKlok, true);
    assert.ok(r.s.zonderKlok && !(r.s.einde < 1e12), 'geen einde aan de ronde');
    assert.equal(r.st.venster.toets, Math.round(gewoon.venster.toets * 1.5));
    const p = await page.evaluate(() => { const h = MG.huidig, st = h.staat(); return Math.round(h.naarPerf(st.doel + st.periode) + h.correctie('toets')); });
    const na = await H.druk(page, p);
    assert.ok(['precies', 'raak'].includes(na.laatste.soort), na.laatste.soort);
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.querySelector('.mg-paneel button:nth-of-type(3)').click());
    await H.tot(page, () => window.__u);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('echte tijd, telefoonprofiel, processor 4 × vertraagd: beeldsnelheid (meting)', async () => {
  const m = await H.meetEcht(browser, URL, staat, 'lock', { zaad: 21, moeilijk: 0.3 },
    (st, t) => (st.fase === 'ronde' && t >= st.doel ? { sleutel: st.ronde + st.soort + st.adems, code: 'Space' } : null));
  const s = m.stats;
  console.log(`# lock, echte tijd, telefoon 390×844 DPR 3, CPU 4×: ${s.fps} fps, frame p95 ${s.frame_p95} ms over ${s.frames} beelden; ` +
    `doek ${s.doek.breed}×${s.doek.hoog} (dpr ${s.doek.dpr}, ${s.doekStappen} stap omlaag); druk tot beeld mediaan ${s.latentie_med} ms; ` +
    `belasting van de machine ${m.last} op ${m.kernen} kernen`);
  assert.ok(s.fps > 0 && s.frames > 100);
  assert.ok(s.doek.breed * s.doek.hoog <= 1.0e6);
  // de eis (≥ 55 fps) geldt op een rustige machine; op een drukke machine is het getal alleen een meting
  if (m.last / m.kernen <= 0.5) assert.ok(s.fps >= 55, `${s.fps} fps op een rustige machine`);
});
