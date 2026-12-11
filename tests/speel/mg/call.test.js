'use strict';
// M1-15: het klus-minigame Bellen (gedeeld/mg/call.js, public/klik/src/mg/teken/call.js).
//
// Node (vm met alleen OW en MG, geen document):
//   1. bots over 20 zaden, toets en tik: `perfect` wint altijd, `niets` verliest altijd (reden tijd), gokken loont niet;
//      ook in de makkelijkste stand, op rang 19 en met Ruime timing;
//   2. de bot `mens` (spelersmodel van de tabel) scoort binnen de band van de tabel; speelduur 9 tot 18 s;
//   3. elk gesprek heeft per beurt één goed en twee slechte antwoorden; de teksten volgen de woordenlijst (tekst-check);
//      een tik op een knop kiest dat antwoord; een keuze in de pauze geeft `wacht`.
// Chromium op de nep-klok (elk beeld 16 ms):
//   4. `perfect` wint 20 van 20 zaden (10 met 1 tot 3, 10 met een tik op de knop), elke keuze zichtbaar in hetzelfde beeld
//      en de uitslag (groene knop) in het volgende; `niets` verliest;
//   5. je eigen personage in beeld (buste in de testkleur), de ander is niet jij; tijdens het spelen wordt niets bijgebouwd;
//   6. pauze, Overslaan en Ruime timing.
// Echte tijd, telefoonprofiel, processor 4 × vertraagd: beeldsnelheid (meting, met de drukte van de machine).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const { URL } = require('../../hulp/omgeving');
const H = require('./mg-klus-hulp');

const CALL = require(path.join(H.ROOT, 'gedeeld/mg/call.js'));
const DEF = { id: 'call', tabel: 'call', logica: CALL };
const KORTST = H.TABEL.ANTWOORD.kortst * 1000;

const bots = {
  perfect() { let gedaan = -1; return st => (st.fase !== 'klaar' && st.ronde !== gedaan ? (gedaan = st.ronde, [{ actie: 'kies', t: st.begin + KORTST, waarde: st.goed }]) : null); },
  niets() { return () => null; },
  // gokt altijd 1, meteen; en drukt tussendoor in de pauze
  gokker() { let gedaan = -1; return (st, t) => (st.fase === 'pauze' && Math.round(t) % 200 === 0 ? [{ actie: 'kies', t, waarde: 1 }]
    : st.fase === 'ronde' && st.ronde !== gedaan ? (gedaan = st.ronde, [{ actie: 'kies', t: st.begin + KORTST, waarde: 0 }]) : null); },
  mens(speler, bron, zaad) {
    const M = H.TABEL.MODEL.spelers[speler].keuze, X = H.TABEL.MODEL.spel.call, mu = H.TABEL.SPELLEN.call.mu;
    const fk = X.e0 + M.fout * X.e1;
    const r = H.TABEL.rng(zaad * 7919 + 19);
    let gedaan = -1;
    return st => {
      if (st.fase === 'klaar' || st.ronde === gedaan) return null;
      gedaan = st.ronde;
      const a = Math.max(0.25, mu * M.tempo + (bron === 'tik' ? M.tikExtra : 0) + X.sd * M.spreiding * H.normaal(r));
      if (st.antwoordMs != null && a * 1000 > st.antwoordMs) return null;            // te lang gewacht
      const goed = r() >= fk;
      return [{ actie: 'kies', t: st.begin + a * 1000, waarde: goed ? st.goed : (st.goed + 1 + Math.floor(r() * 2)) % 3 }];
    };
  }
};

test('Node: perfect wint 20 van 20, niets verliest altijd, gokken loont niet (toets en tik, ook makkelijk, rang 19 en ruim)', () => {
  const k = H.laadKern(['call']);
  let gok = 0, gokWint = 0;
  for (const bron of ['toets', 'tik']) {
    for (let zaad = 1; zaad <= 20; zaad++) {
      const o = { zaad, p: 0.3 };
      const p = k.MG.sim(DEF, o, bots.perfect(), { bron });
      assert.ok(p.gewonnen && p.s === 1 && p.treffers === p.st.rondes, `perfect zaad ${zaad} ${bron}: ${JSON.stringify({ s: p.s, t: p.treffers })}`);
      const n = k.MG.sim(DEF, o, bots.niets(), { bron });
      assert.ok(!n.gewonnen && n.reden === 'tijd' && n.s === 0, `niets zaad ${zaad}`);
      const g = k.MG.sim(DEF, o, bots.gokker(), { bron });
      gok += g.s; if (g.gewonnen) gokWint++;
      // blind raden verliest altijd, behalve met alles toevallig goed (dat is niet van perfect spel te onderscheiden)
      if (g.treffers < g.st.rondes) assert.ok(!g.gewonnen && g.s < 0.5, `gokken won zonder alles goed: zaad ${zaad} ${bron} ${JSON.stringify({ s: g.s, t: g.treffers, f: g.fouten })}`);
    }
  }
  // het tempodeel van s telt alleen treffers boven gokken uit (tabel: max(0, T − F)): meteen gokken loont niet
  console.log(`# gokken: gemiddeld s ${(gok / 40).toFixed(3)}, ${gokWint} van 40 gewonnen`);
  assert.ok(gok / 40 < 0.2, `raak gokken levert gemiddeld veel minder op dan overslaan (s = 0,3): ${gok / 40}`);
  // en in het model: blind raden zo snel als kan, over veel zaden, haalt gemiddeld ver onder de winstgrens
  const st = H.TABEL.stand('call', { p: 0.3 }), r = H.TABEL.rng(5);
  let som = 0, wint = 0;
  for (let i = 0; i < 2000; i++) {
    let T = 0; for (let j = 0; j < st.rondes; j++) if (r() < 1 / 3) T++;
    const s = H.TABEL.score('call', { treffers: T, missers: st.rondes - T, fouten: st.rondes - T, precies: 0, duur_ms: st.minDuurMs }, st);
    som += s; if (s >= 0.5) { wint++; assert.equal(T, st.rondes, 'alleen alles goed kan winnen'); }
  }
  console.log(`# blind raden in het model: gemiddeld s ${(som / 2000).toFixed(3)}, ${wint} van 2000 gewonnen (alles goed: kans 1 op 27)`);
  assert.ok(som / 2000 < 0.15);
  for (const o of [{ zaad: 4, klusNr: 1 }, { zaad: 5, rangKlus: 19, rang: 19 }, { zaad: 6, ruim: true }]) {
    const u = k.MG.sim(DEF, o, bots.perfect());
    assert.ok(u.gewonnen, JSON.stringify(o));
    if (o.ruim) assert.ok(u.s <= H.TABEL.RUIM.S_MAX);
  }
});

test('Node: een gewone speler is op elke rang binnen 15 s klaar (3 beurten), toets en tik', () => {
  const uit = [];
  for (const bron of ['toets', 'tik']) {
    for (let rang = 0; rang <= 19; rang++) {
      const st = H.TABEL.stand('call', { rangKlus: rang, rang });
      assert.equal(st.rondes, 3, `rang ${rang}: 3 beurten`);
      const m = H.TABEL.verwacht('call', 'gemiddeld', bron, { rangKlus: rang, rang }, 600, rang + 1);
      if (rang % 5 === 0 || rang === 19) uit.push(`${bron} rang ${rang}: ${(m.duurMs / 1000).toFixed(1)} s`);
      assert.ok(m.duurMs <= 15000, `${bron} rang ${rang}: ${m.duurMs} ms`);
    }
  }
  console.log('# duur gewone speler: ' + uit.join('; '));
});

test('Node: de bot mens scoort binnen de band van de tabel; een spel duurt 9 tot 18 s', () => {
  const k = H.laadKern(['call']);
  const B = H.TABEL.BAND;
  const uit = [];
  for (const [speler, bron, rang, band, duur] of [['gemiddeld', 'toets', 0, B.gemiddeld, true], ['gemiddeld', 'tik', 0, B.gemiddeld, true],
    ['gemiddeld', 'toets', 19, B.gemiddeld, false], ['gemiddeld', 'tik', 19, B.gemiddeld, false], ['beginner', 'tik', 0, B.beginner, false]]) {
    const m = H.gemiddeld(k, DEF, { rangKlus: rang, rang }, z => bots.mens(speler, bron, z), { bron }, 300);
    uit.push(`${speler} ${bron} rang ${rang}: s ${m.s}, ${(m.duurMs / 1000).toFixed(1)} s`);
    assert.ok(m.s >= band[0] && m.s <= band[1], `${speler} ${bron} rang ${rang}: s ${m.s} buiten ${band}`);
    // de duur van een gewone speler op de eerste rang; voor een beginner is hij langer (zie de uitvoer)
    if (duur) assert.ok(m.duurMs >= 9000 && m.duurMs <= 18000, `${speler} ${bron} rang ${rang}: ${m.duurMs} ms`);
  }
  console.log('# mens: ' + uit.join('; '));
});

test('Node: gesprekken, teksten, tik op een knop en wacht in de pauze', () => {
  for (const id of CALL.THEMAS) {
    const G = CALL.GESPREKKEN[id];
    assert.ok(G.beurten.length >= H.TABEL.SPELLEN.call.rondes[0] + H.TABEL.SPELLEN.call.rondes[1], `${id}: genoeg beurten voor rang 19`);
    for (const b of G.beurten) {
      assert.equal(b[2].length, 2);
      assert.ok(!b[2].includes(b[1]));
      for (const t of [b[0], b[1], ...b[2]]) assert.ok(t.length <= 64, `${id}: te lang voor een knop: ${t}`);
    }
  }
  // de teksten van het spel volgen de regels (scripts/tekst-check.js)
  const uit = execFileSync(process.execPath, [path.join(H.ROOT, 'scripts/tekst-check.js'), '--alleen', '--stil',
    path.join(H.ROOT, 'gedeeld/mg/call.js'), path.join(H.ROOT, 'public/klik/src/mg/teken/call.js')], { encoding: 'utf8' });
  assert.doesNotMatch(uit, /FOUT/);

  const k = H.laadKern(['call']);
  const st = H.TABEL.stand('call', { p: 0 });
  const meld = [];
  const sim = k.MG.maakSim({ def: DEF, id: 'call', tabelId: 'call', st, zaad: 3, opties: { thema: 'klant' }, venster: () => null, haken: { melding: s => meld.push(s) } });
  let id = 0;
  const geef = (t, o) => sim.geef(Object.assign({ id: ++id, actie: 'kies', t, t_ruw: t, bron: 'toets', los: false }, o));
  const tot = t => { while (sim.t + k.MG.STAP <= t) sim.tot(t); };
  geef(10, { waarde: 0 }); tot(20);
  assert.equal(meld.pop(), 'wacht');
  let s = sim.spel.staat();
  assert.equal(s.thema, 'klant');
  const knop = CALL.VELD.knoppen[s.goed];
  geef(s.begin + 500, { waarde: null, x: knop.x + 40, y: knop.y + knop.h / 2, bron: 'tik' }); tot(s.begin + 510);
  assert.equal(meld.pop(), 'raak');
  s = sim.spel.staat();
  geef(s.begin + 500, { waarde: null, x: 180, y: 300, bron: 'tik' }); tot(s.begin + 510);            // naast de knoppen
  assert.equal(meld.pop(), 'wacht');
  geef(s.begin + 600, { waarde: (s.goed + 1) % 3 }); tot(s.begin + 610);
  assert.equal(meld.pop(), 'fout');
  s = sim.spel.staat();
  assert.deepEqual([s.treffers, s.fouten, s.stemming], [1, 1, 0]);
});

// =====================================================================================================================
let browser, staat;
test.before(async () => { browser = await chromium.launch(); staat = await H.registreer(browser, URL); });
test.after(async () => { if (browser) await browser.close(); });

async function plan(page, bron, na) {
  return page.evaluate(([b, n]) => {
    const h = MG.huidig, st = h.staat();
    return { ts: Math.round(h.naarPerf(st.begin + n) + h.correctie(b)), goed: st.goed, ronde: st.ronde, rondes: st.rondes };
  }, [bron, na == null ? 400 : na]);
}
async function knopMidden(page, i) {
  const k = CALL.VELD.knoppen[i];
  return H.opPagina(page, k.x + k.b / 2, k.y + k.h / 2);
}

for (const [bron, zaden] of [['toets', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]], ['tik', [11, 12, 13, 14, 15, 16, 17, 18, 19, 20]]]) {
  test(`nep-klok: perfect wint 10 van 10 zaden met ${bron}; elke keuze meteen in beeld`, async () => {
    const { context, page, fouten } = await H.open(browser, URL, staat, 'call');
    try {
      for (const zaad of zaden) {
        await H.start(page, 'call', { zaad, moeilijk: 0.3 });
        for (;;) {
          const p = await plan(page, bron);
          const na = await H.druk(page, p.ts, bron === 'tik' ? { tik: await knopMidden(page, p.goed) } : { code: 'Digit' + (p.goed + 1) });
          assert.equal(na.laatste.soort, 'raak', `zaad ${zaad} ronde ${p.ronde}`);
          if (zaad === zaden[0] && p.ronde === 0) {
            const k = CALL.VELD.knoppen[p.goed];
            const px = await page.evaluate(([x, y]) => { const c = MG.huidig.doek.canvas, s = c.width / 360; return [...c.getContext('2d').getImageData(Math.round(x * s), Math.round(y * s), 1, 1).data].slice(0, 3); }, [k.x + 52, k.y + 12]);
            assert.deepEqual(px, [0x1f, 0x4a, 0x35], 'de gekozen knop is groen in het volgende beeld');
          }
          if (p.ronde + 1 >= p.rondes) break;
        }
        const u = await H.sluitUitslag(page);
        assert.ok(u.gewonnen && u.s >= 0.9, `zaad ${zaad}: ${JSON.stringify({ s: u.s, t: u.treffers, r: u.reden })}`);
      }
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  });
}

test('nep-klok: niets doen verliest altijd', async () => {
  const { context, page, fouten } = await H.open(browser, URL, staat, 'call');
  try {
    for (const zaad of [1, 2]) {
      await H.start(page, 'call', { zaad, moeilijk: 0.3 });
      for (let i = 0; i < 60 && await page.evaluate(() => MG.huidig.fase) === 'spelen'; i++) await H.spoel(page, 1000);
      const u = await H.sluitUitslag(page);
      assert.ok(!u.gewonnen && u.reden === 'tijd' && u.s === 0, JSON.stringify(u));
    }
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('nep-klok: eigen personage in beeld, de ander is niet jij, niets bijgebouwd tijdens het spelen', async () => {
  const { context, page, fouten } = await H.open(browser, URL, staat, 'call');
  try {
    await page.evaluate(() => { window.__u = null; MG.speel('call', { zaad: 9, moeilijk: 0.3 }).then(u => { window.__u = u; }); });
    await H.tot(page, () => MG.huidig && MG.huidig.klaar);
    const sl = await page.evaluate(() => ({ jij: MG.huidig.persoon.sleutel, eigen: OW.Persoon.spec(S.profiel.char).sleutel }));
    assert.equal(sl.jij, sl.eigen, 'het eigen personage');
    const telling = await H.spionneer(page);
    await page.keyboard.press('Enter');
    await H.spoel(page, 2000);
    await page.clock.runFor(1000 + 32);
    const tk = await H.testkleuren(page);
    for (;;) {
      const p = await plan(page, 'toets');
      await H.druk(page, p.ts, { code: 'Digit' + (p.goed + 1) });
      if (p.ronde === 0) {
        const jij = await H.pixels(page, await page.evaluate(() => MG.def('call').teken.jij), tk);
        const ander = await H.pixels(page, [18, 70, 124, 124], tk);
        console.log(`# personage: ${jij.n} pixels in de testkleur; de ander: ${ander.n}`);
        assert.ok(jij.n >= 40, `te weinig pixels in de testkleur: ${jij.n}`);
        assert.ok(ander.n < 5, 'de ander draagt jouw testkleur niet');
      }
      if (p.ronde + 1 >= p.rondes) break;
    }
    H.geenBouw(await telling());
    const u = await H.sluitUitslag(page);
    assert.ok(u.gewonnen);
    await page.evaluate(p => { S.profiel.char = p; window.__u = null; MG.speel('call', { zaad: 9 }).then(u => { window.__u = u; }); }, H.ANDERE_PERSOON);
    await H.tot(page, () => MG.huidig && MG.huidig.klaar);
    await page.keyboard.press('Enter');
    await H.spoel(page, 2000);
    await page.clock.runFor(1000 + 200);
    const ander = await H.pixels(page, await page.evaluate(() => MG.def('call').teken.jij), tk);
    assert.ok(ander.n < 5, `een ander personage heeft ${ander.n} pixels in de testkleur`);
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.querySelector('.mg-paneel button:nth-of-type(2)').click());
    await H.tot(page, () => window.__u);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('nep-klok: pauze, Overslaan en Ruime timing', async () => {
  const { context, page, fouten } = await H.open(browser, URL, staat, 'call');
  try {
    await H.start(page, 'call', { zaad: 5, moeilijk: 0.3 });
    await H.pauzeProef(page, 'Digit1');
    await H.start(page, 'call', { zaad: 5, moeilijk: 0.3, ruim: true });
    const r = await page.evaluate(() => ({ st: MG.huidig.st, gewoon: OW.mg.tabel.stand('call', { p: 0.3 }) }));
    assert.equal(r.st.ruim, true);
    assert.ok(r.st.antwoord > r.gewoon.antwoord * 1.4, 'antwoordtijd × 1,5');
    const p = await plan(page, 'toets', Math.round(r.gewoon.antwoord * 1000 * 1.2));
    const na = await H.druk(page, p.ts, { code: 'Digit' + (p.goed + 1) });
    assert.equal(na.laatste.soort, 'raak', 'na de gewone antwoordtijd telt het met Ruime timing nog');
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.querySelector('.mg-paneel button:nth-of-type(3)').click());
    await H.tot(page, () => window.__u);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('echte tijd, telefoonprofiel, processor 4 × vertraagd: beeldsnelheid (meting)', async () => {
  const m = await H.meetEcht(browser, URL, staat, 'call', { zaad: 21, moeilijk: 0.3 },
    (st, t) => (st.fase === 'ronde' && t >= st.begin + 1500 ? { sleutel: st.ronde, code: 'Digit' + (st.goed + 1) } : null));
  const s = m.stats;
  console.log(`# call, echte tijd, telefoon 390×844 DPR 3, CPU 4×: ${s.fps} fps, frame p95 ${s.frame_p95} ms over ${s.frames} beelden; ` +
    `doek ${s.doek.breed}×${s.doek.hoog} (dpr ${s.doek.dpr}, ${s.doekStappen} stap omlaag); druk tot beeld mediaan ${s.latentie_med} ms; ` +
    `belasting van de machine ${m.last} op ${m.kernen} kernen`);
  assert.ok(s.fps > 0 && s.frames > 100);
  assert.ok(s.doek.breed * s.doek.hoog <= 1.0e6);
  if (m.last / m.kernen <= 0.5) assert.ok(s.fps >= 55, `${s.fps} fps op een rustige machine`);
});
