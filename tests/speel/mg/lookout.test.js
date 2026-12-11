'use strict';
// M1-14: het klus-minigame Uitkijken (gedeeld/mg/lookout.js, public/klik/src/mg/teken/lookout.js).
//
// Node (vm met alleen OW en MG, geen document):
//   1. bots over 20 zaden, toets en tik: `perfect` wint altijd, `niets` verliest altijd (reden tijd), stampen loont niet;
//      ook in de makkelijkste stand, op rang 19 en met Ruime timing;
//   2. de bot `mens` (spelersmodel van de tabel) scoort binnen de band van de tabel; speelduur 9 tot 18 s;
//   3. te vroeg, de verkeerde plek, te laat en een tik op het veld (plek uit x en y); een keuze in de pauze geeft `wacht`.
// Chromium op de nep-klok (elk beeld 16 ms):
//   4. `perfect` wint 20 van 20 zaden (10 met de cijfertoetsen, 10 met een tik op de plek), elke keuze zichtbaar in
//      hetzelfde beeld en de uitslag (rand om de plek) in het volgende; `niets` verliest;
//   5. je eigen personage in beeld (testkleur), de anderen zijn niet jij; tijdens het spelen wordt niets bijgebouwd;
//   6. pauze, Overslaan en Ruime timing.
// Echte tijd, telefoonprofiel, processor 4 × vertraagd: beeldsnelheid (meting, met de drukte van de machine).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const { URL } = require('../../hulp/omgeving');
const H = require('./mg-klus-hulp');

const LO = require(path.join(H.ROOT, 'gedeeld/mg/lookout.js'));
const DEF = { id: 'lookout', tabel: 'lookout', logica: LO };

const bots = {
  perfect() { let gedaan = -1; return st => (st.fase !== 'klaar' && st.ronde !== gedaan ? (gedaan = st.ronde, [{ actie: 'kies', t: st.teken, waarde: st.plek }]) : null); },
  niets() { return () => null; },
  stamper() { let volgende = 0, i = 0; return (st, t) => (t >= volgende ? (volgende = t + 50, [{ actie: 'kies', t, waarde: i++ % 4 }]) : null); },
  mens(speler, bron, zaad) {
    const M = H.TABEL.MODEL.spelers[speler].reactie, X = H.TABEL.MODEL.spel.lookout, S = H.TABEL.SPELLEN.lookout;
    const fk = X.e0 + H.TABEL.MODEL.spelers[speler].keuze.fout * X.e1;
    const r = H.TABEL.rng(zaad * 7919 + 17);
    let gedaan = -1;
    return st => {
      if (st.fase === 'klaar' || st.ronde === gedaan) return null;
      gedaan = st.ronde;
      // zoals speelModel in de tabel: die leest `vals` per bron (M.reactie[bron].vals); het model zet hem een niveau hoger,
      // dus in de tabel gokt niemand te vroeg. De bot volgt de tabel, zodat de band hetzelfde meet (gemeld aan M1-08).
      if (r() < (M[bron].vals || 0)) return [{ actie: 'kies', t: st.begin + (st.teken - st.begin) * r(), waarde: Math.floor(r() * 4) }];
      const rt = M[bron].mu + S.extra + M[bron].sd * H.normaal(r);
      const goed = r() >= fk;
      return [{ actie: 'kies', t: st.teken + Math.max(0, rt), waarde: goed ? st.plek : (st.plek + 1 + Math.floor(r() * 3)) % 4 }];
    };
  }
};

test('Node: perfect wint 20 van 20, niets verliest altijd, stampen loont niet (toets en tik, ook makkelijk, rang 19 en ruim)', () => {
  const k = H.laadKern(['lookout']);
  for (const bron of ['toets', 'tik']) {
    for (let zaad = 1; zaad <= 20; zaad++) {
      const o = { zaad, p: 0.3 };
      const p = k.MG.sim(DEF, o, bots.perfect(), { bron });
      assert.ok(p.gewonnen && p.s === 1 && p.treffers === p.st.rondes, `perfect zaad ${zaad} ${bron}: ${JSON.stringify({ s: p.s, t: p.treffers })}`);
      const n = k.MG.sim(DEF, o, bots.niets(), { bron });
      assert.ok(!n.gewonnen && n.reden === 'tijd' && n.s === 0, `niets zaad ${zaad}`);
      const s = k.MG.sim(DEF, o, bots.stamper(), { bron });
      assert.ok(!s.gewonnen && s.s < 0.3, `stamper zaad ${zaad}: ${s.s}`);
    }
  }
  for (const o of [{ zaad: 4, klusNr: 1 }, { zaad: 5, rangKlus: 19, rang: 19 }, { zaad: 6, ruim: true }]) {
    const u = k.MG.sim(DEF, o, bots.perfect());
    assert.ok(u.gewonnen, JSON.stringify(o));
    if (o.ruim) assert.ok(u.s <= H.TABEL.RUIM.S_MAX);
  }
});

test('Node: het spelersmodel gokt soms te vroeg (vals per speler, niet per bron)', () => {
  // vals staat in MODEL.spelers.<speler>.reactie, niet in .reactie.toets of .tik; vroeger las het model het daar en gokte niemand
  for (const speler of ['beginner', 'gemiddeld']) {
    const vals = H.TABEL.MODEL.spelers[speler].reactie.vals;
    assert.ok(vals > 0 && H.TABEL.MODEL.spelers[speler].reactie.toets.vals === undefined);
    const st = H.TABEL.stand('lookout', {}), r = H.TABEL.rng(3);
    let F = 0, n = 0;
    const X = H.TABEL.MODEL.spel.lookout, plek = X.e0 + H.TABEL.MODEL.spelers[speler].keuze.fout * X.e1;
    for (let i = 0; i < 3000; i++) { const u = H.TABEL.speelModel('lookout', st, speler, 'toets', r); F += u.fouten; n += st.rondes; }
    const deel = F / n;
    console.log(`# ${speler}: ${(100 * deel).toFixed(1)}% fouten per ronde (te vroeg ${(100 * vals).toFixed(0)}% plus verkeerde plek ${(100 * plek).toFixed(0)}%)`);
    // zonder de te vroege gokken komt het model nooit boven de kans op een verkeerde plek uit
    assert.ok(deel >= plek + vals / 2, `${speler}: te weinig fouten (${deel}), het model gokt nooit te vroeg`);
  }
});

test('Node: de bot mens scoort binnen de band van de tabel; een spel duurt 9 tot 18 s', () => {
  const k = H.laadKern(['lookout']);
  const B = H.TABEL.BAND;
  const uit = [];
  for (const [speler, bron, rang, band] of [['gemiddeld', 'toets', 0, B.gemiddeld], ['gemiddeld', 'tik', 0, B.gemiddeld],
    ['gemiddeld', 'toets', 19, B.gemiddeld], ['gemiddeld', 'tik', 19, B.gemiddeld], ['beginner', 'tik', 0, B.beginner]]) {
    const m = H.gemiddeld(k, DEF, { rangKlus: rang, rang }, z => bots.mens(speler, bron, z), { bron }, 300);
    uit.push(`${speler} ${bron} rang ${rang}: s ${m.s}, ${(m.duurMs / 1000).toFixed(1)} s`);
    assert.ok(m.s >= band[0] && m.s <= band[1], `${speler} ${bron} rang ${rang}: s ${m.s} buiten ${band}`);
    assert.ok(m.duurMs >= 9000 && m.duurMs <= 18000, `${speler} ${bron} rang ${rang}: ${m.duurMs} ms`);
  }
  console.log('# mens: ' + uit.join('; '));
});

test('Node: te vroeg, verkeerde plek, te laat, tik op het veld; een keuze in de pauze geeft wacht', () => {
  const k = H.laadKern(['lookout']);
  const st = H.TABEL.stand('lookout', { p: 0 });
  const meld = [];
  const sim = k.MG.maakSim({ def: DEF, id: 'lookout', tabelId: 'lookout', st, zaad: 3, venster: () => null, haken: { melding: s => meld.push(s) } });
  let id = 0;
  const geef = (t, o) => sim.geef(Object.assign({ id: ++id, actie: 'kies', t, t_ruw: t, bron: 'toets', los: false }, o));
  const tot = t => { while (sim.t + k.MG.STAP <= t) sim.tot(t); };
  geef(10, { waarde: 0 }); tot(20);
  assert.equal(meld.pop(), 'wacht');
  let s = sim.spel.staat();
  geef(s.teken - 30, { waarde: s.plek }); tot(s.teken);                          // te vroeg
  assert.equal(meld.pop(), 'vroeg');
  s = sim.spel.staat();
  geef(s.teken + 200, { waarde: (s.plek + 1) % 4 }); tot(s.teken + 210);       // verkeerde plek
  assert.equal(meld.pop(), 'fout');
  s = sim.spel.staat();
  geef(s.teken + st.reactie.toets + 5, { waarde: s.plek }); tot(s.teken + st.reactie.toets + 10);   // te laat
  assert.equal(meld.pop(), 'laat');
  s = sim.spel.staat();
  const p = LO.VELD.plekken[s.plek];
  geef(s.teken + 100, { waarde: null, x: p.x + p.b / 2, y: p.y + p.h / 2, bron: 'tik' }); tot(s.teken + 110);   // tik op de plek
  assert.equal(meld.pop(), 'precies');
  s = sim.spel.staat();
  assert.deepEqual([s.treffers, s.fouten, s.precies], [1, 2, 1]);
  // de onderste rij telt ook als je onder de straat tikt
  assert.equal(LO.plekVan(10, 700), 2);
  assert.equal(LO.plekVan(350, 700), 3);
  assert.equal(LO.plekVan(350, 10), 1);
});

// =====================================================================================================================
let browser, staat;
test.before(async () => { browser = await chromium.launch(); staat = await H.registreer(browser, URL); });
test.after(async () => { if (browser) await browser.close(); });

async function plan(page, bron, extra) {
  return page.evaluate(([b, e]) => {
    const h = MG.huidig, st = h.staat();
    return { ts: Math.round(h.naarPerf(st.teken + e) + h.correctie(b)), plek: st.plek, ronde: st.ronde, rondes: st.rondes };
  }, [bron, extra || 0]);
}
async function midden(page, plek) {
  const p = LO.VELD.plekken[plek];
  return H.opPagina(page, p.x + p.b / 2, p.y + p.h / 2);
}

for (const [bron, zaden] of [['toets', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]], ['tik', [11, 12, 13, 14, 15, 16, 17, 18, 19, 20]]]) {
  test(`nep-klok: perfect wint 10 van 10 zaden met ${bron}; elke keuze meteen in beeld`, async () => {
    const { context, page, fouten } = await H.open(browser, URL, staat, 'lookout');
    try {
      for (const zaad of zaden) {
        await H.start(page, 'lookout', { zaad, moeilijk: 0.3 });
        for (;;) {
          const p = await plan(page, bron);
          const na = await H.druk(page, p.ts, bron === 'tik' ? { tik: await midden(page, p.plek) } : { code: 'Digit' + (p.plek + 1) });
          assert.ok(['precies', 'raak'].includes(na.laatste.soort), `zaad ${zaad} ronde ${p.ronde}: ${JSON.stringify(na.laatste)}`);
          if (zaad === zaden[0] && p.ronde === 0) {
            const q = LO.VELD.plekken[p.plek];
            const px = await page.evaluate(([x, y]) => { const c = MG.huidig.doek.canvas, s = c.width / 360; return [...c.getContext('2d').getImageData(Math.round(x * s), Math.round(y * s), 1, 1).data].slice(0, 3); }, [q.x + 3, q.y + q.h / 2]);
            assert.deepEqual(px, [0x8e, 0xe3, 0xa8], 'rand om de goede plek in het volgende beeld');
          }
          if (p.ronde + 1 >= p.rondes) break;
        }
        const u = await H.sluitUitslag(page);
        assert.ok(u.gewonnen && u.s >= 0.95, `zaad ${zaad}: ${JSON.stringify({ s: u.s, t: u.treffers, r: u.reden })}`);
      }
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  });
}

test('nep-klok: niets doen verliest altijd', async () => {
  const { context, page, fouten } = await H.open(browser, URL, staat, 'lookout');
  try {
    for (const zaad of [1, 2]) {
      await H.start(page, 'lookout', { zaad, moeilijk: 0.3 });
      for (let i = 0; i < 60 && await page.evaluate(() => MG.huidig.fase) === 'spelen'; i++) await H.spoel(page, 1000);
      const u = await H.sluitUitslag(page);
      assert.ok(!u.gewonnen && u.reden === 'tijd' && u.s === 0, JSON.stringify(u));
    }
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('nep-klok: eigen personage in beeld, de anderen zijn niet jij, niets bijgebouwd tijdens het spelen', async () => {
  const { context, page, fouten } = await H.open(browser, URL, staat, 'lookout');
  try {
    await page.evaluate(() => { window.__u = null; MG.speel('lookout', { zaad: 9, moeilijk: 0.3 }).then(u => { window.__u = u; }); });
    await H.tot(page, () => MG.huidig && MG.huidig.klaar);
    const sl = await page.evaluate(() => {
      const P = OW.Persoon, eigen = P.spec(S.profiel.char);
      const anderen = [0, 1, 2, 3].map(z => P.spec(P.willekeurig('mg-lookout-' + z, { rol: 'omstander' })).sleutel);
      return { jij: MG.huidig.persoon.sleutel, eigen: eigen.sleutel, anderen };
    });
    assert.equal(sl.jij, sl.eigen, 'de sprites zijn van het eigen personage');
    assert.ok(!sl.anderen.includes(sl.eigen), 'een opduiker heeft nooit jouw sleutel');
    const telling = await H.spionneer(page);
    await page.keyboard.press('Enter');
    await H.spoel(page, 2000);
    await page.clock.runFor(1000 + 32);
    const tk = await H.testkleuren(page);
    for (;;) {
      const p = await plan(page, 'toets', 200);
      await H.druk(page, p.ts, { code: 'Digit' + (p.plek + 1) });
      if (p.ronde === 0) {
        const jij = await H.pixels(page, await page.evaluate(() => MG.stats.persoon.jij.rechthoek), tk);
        console.log(`# personage: ${jij.n} pixels in de testkleur`);
        assert.ok(jij.n >= 40, `te weinig pixels in de testkleur: ${jij.n}`);
      }
      if (p.ronde + 1 >= p.rondes) break;
    }
    H.geenBouw(await telling());
    assert.ok((await page.evaluate(() => MG.stats.persoon.tekeningen)) > 40, 'het personage staat in elk beeld');
    const u = await H.sluitUitslag(page);
    assert.ok(u.gewonnen);
    await page.evaluate(p => { S.profiel.char = p; window.__u = null; MG.speel('lookout', { zaad: 9 }).then(u => { window.__u = u; }); }, H.ANDERE_PERSOON);
    await H.tot(page, () => MG.huidig && MG.huidig.klaar && MG.stats.persoon.jij.rechthoek);
    await page.keyboard.press('Enter');
    await page.clock.runFor(200);
    const ander = await H.pixels(page, await page.evaluate(() => MG.stats.persoon.jij.rechthoek), tk);
    assert.ok(ander.n < 5, `een ander personage heeft ${ander.n} pixels in de testkleur`);
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.querySelector('.mg-paneel button:nth-of-type(2)').click());
    await H.tot(page, () => window.__u);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('nep-klok: pauze, Overslaan en Ruime timing', async () => {
  const { context, page, fouten } = await H.open(browser, URL, staat, 'lookout');
  try {
    await H.start(page, 'lookout', { zaad: 5, moeilijk: 0.3 });
    await H.pauzeProef(page, 'Digit1');
    await H.start(page, 'lookout', { zaad: 5, moeilijk: 0.3, ruim: true });
    const r = await page.evaluate(() => ({ st: MG.huidig.st, gewoon: OW.mg.tabel.stand('lookout', { p: 0.3 }) }));
    assert.equal(r.st.ruim, true);
    assert.ok(r.st.reactie.toets > r.gewoon.reactie.toets * 1.4, 'reactietijd × 1,5');
    // een keuze ruim na het gewone venster telt met Ruime timing nog
    const p = await plan(page, 'toets', Math.round(r.gewoon.reactie.toets * 1.2));
    const na = await H.druk(page, p.ts, { code: 'Digit' + (p.plek + 1) });
    assert.equal(na.laatste.soort, 'raak');
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.querySelector('.mg-paneel button:nth-of-type(3)').click());
    await H.tot(page, () => window.__u);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('echte tijd, telefoonprofiel, processor 4 × vertraagd: beeldsnelheid (meting)', async () => {
  const m = await H.meetEcht(browser, URL, staat, 'lookout', { zaad: 21, moeilijk: 0.3 },
    (st, t) => (st.fase === 'zicht' && t >= st.teken + 300 ? { sleutel: st.ronde, code: 'Digit' + (st.plek + 1) } : null));
  const s = m.stats;
  console.log(`# lookout, echte tijd, telefoon 390×844 DPR 3, CPU 4×: ${s.fps} fps, frame p95 ${s.frame_p95} ms over ${s.frames} beelden; ` +
    `doek ${s.doek.breed}×${s.doek.hoog} (dpr ${s.doek.dpr}, ${s.doekStappen} stap omlaag); druk tot beeld mediaan ${s.latentie_med} ms; ` +
    `belasting van de machine ${m.last} op ${m.kernen} kernen`);
  assert.ok(s.fps > 0 && s.frames > 100);
  assert.ok(s.doek.breed * s.doek.hoog <= 1.0e6);
  if (m.last / m.kernen <= 0.5) assert.ok(s.fps >= 55, `${s.fps} fps op een rustige machine`);
});
