'use strict';
// M2-MG groep 1: de klus-minigame `saw` (Zagen, in de tabel Ritme), logica gedeeld/mg/saw.js, beeld public/klik/src/mg/teken/saw.js.
//
// Node (de kern van het raamwerk in een vm met alleen OW en MG, geen document):
//   1. bots over 20 zaden, toets en tik: `perfect` wint altijd, `niets` verliest altijd (score 0, reden tijd), stampen loont
//      niet; ook de makkelijkste stand, rang 19 en Ruime timing (s ≤ 0,7);
//   2. de bot `mens` (het spelersmodel van de tabel, gespeeld door de echte logica) scoort binnen de band van de tabel op de
//      laagste en de hoogste rang van de klussen met dit spel;
//   3. de spelersteksten gaan door scripts/tekst-check.js zonder fouten;
//   4. wat dit spel eigen maakt (zie de test "eigen"): het tempo wisselt per slag, een metronoom verliest.
// Chromium op de nep-klok van Playwright (elk beeld 16 ms, Event.timeStamp volgt de nep-klok):
//   5. `perfect` wint 10 van 10 zaden (5 met toets, 5 met tik); elke druk is zichtbaar in de handler (ring) en zijn uitslag
//      staat in het eerstvolgende beeld; `niets` verliest;
//   6. je eigen personage staat in beeld (de testkleur in de pixels), een ander niet, en tijdens het spelen wordt niets
//      bijgebouwd (geen sprite, laag of beeld);
//   7. pauze zet de speltijd stil en haalt het veld uit beeld, Overslaan geeft overslaan, Ruime timing geeft meer tijd.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const { chromium } = require('playwright');
const { URL } = require('../../hulp/omgeving');
const H = require('./mg-klus-hulp');

const SPEL = 'saw';
const LOGICA = require(path.join(H.ROOT, `gedeeld/mg/${SPEL}.js`));
const MISDADEN = require(path.join(H.ROOT, 'gedeeld/regels/misdaden.js'));
const DEF = { id: SPEL, tabel: SPEL, logica: LOGICA };
const KORTST = H.TABEL.ANTWOORD.kortst * 1000;
const RANG = { lo: 99, hi: -1 };
for (const k of MISDADEN.KLUSSEN) if (k.spel === SPEL) { RANG.lo = Math.min(RANG.lo, k.rang); RANG.hi = Math.max(RANG.hi, k.rang); }
const nieuw = rk => ({ rangKlus: rk, rang: rk, sterren: 0 });

const ACTIE = 'druk';
const bots = {
  perfect() { let g = -1; return st => (st.fase === 'ronde' && st.ronde !== g ? (g = st.ronde, [{ actie: 'druk', t: st.doel }]) : null); },
  niets() { return () => null; },
  // stampen: elke 50 ms een druk
  gok() { let v = 0; return (st, t) => (t >= v ? (v = t + 50, [{ actie: 'druk', t }]) : null); },
  // het spelersmodel van de tabel: drukfout ~ N(bias, sd × de factor van dit spel)
  mens(speler, bron, zaad) {
    const tm = H.TABEL.MODEL.spelers[speler].timing[bron], X = H.TABEL.MODEL.spel[SPEL], r = H.TABEL.rng(zaad * 7919 + 13);
    let g = -1;
    return st => {
      if (st.fase !== 'ronde' || st.ronde === g) return null;
      g = st.ronde;
      return [{ actie: 'druk', t: st.doel + tm.bias + tm.sd * (X.sd || 1) * H.normaal(r) }];
    };
  }
};

test('Node: perfect wint 20 van 20, niets verliest altijd, stampen loont niet (toets en tik, ook makkelijk, rang 19 en ruim)', () => {
  const k = H.laadKern([SPEL]);
  const gok = [];
  for (const bron of ['toets', 'tik']) {
    for (let zaad = 1; zaad <= 20; zaad++) {
      const o = Object.assign({ zaad }, nieuw(RANG.lo));
      const p = k.MG.sim(DEF, o, bots.perfect(), { bron });
      assert.ok(p.gewonnen && p.treffers === p.st.rondes && p.s >= 0.95, `perfect zaad ${zaad} ${bron}: ${JSON.stringify({ s: p.s, t: p.treffers, r: p.reden })}`);
      assert.ok(p.duur_ms >= p.st.minDuurMs, `perfect zaad ${zaad}: ${p.duur_ms} onder de minimale duur ${p.st.minDuurMs}`);
      const n = k.MG.sim(DEF, o, bots.niets(), { bron });
      assert.ok(!n.gewonnen && n.reden === 'tijd' && n.s === 0, `niets zaad ${zaad}: ${JSON.stringify({ s: n.s, r: n.reden })}`);
      const g = k.MG.sim(DEF, o, bots.gok(), { bron });
      gok.push(g.s);
      assert.ok(!g.gewonnen, `stampen zaad ${zaad} won: ${g.treffers} van ${g.st.rondes}`);
    }
  }
  const gem = gok.reduce((a, b) => a + b, 0) / gok.length;
  console.log(`# ${SPEL}: stampen gemiddeld s ${gem.toFixed(3)}`);
  assert.ok(gem < 0.3, `stampen levert gemiddeld ${gem.toFixed(3)} op, meer dan overslaan`);
  for (const o of [{ zaad: 4, klusNr: 1 }, { zaad: 5, rangKlus: 19, rang: 19 }, { zaad: 6, ruim: true }, { zaad: 7, makkelijk: true, ruim: true }]) {
    const p = k.MG.sim(DEF, o, bots.perfect());
    assert.ok(p.gewonnen && p.treffers === p.st.rondes, `perfect ${JSON.stringify(o)}`);
    assert.ok(p.s <= p.st.sMax);
    const n = k.MG.sim(DEF, o, bots.niets());
    assert.ok(!n.gewonnen, `niets ${JSON.stringify(o)}`);
  }
});

test('Node: de bot mens scoort binnen de band van de tabel (laagste en hoogste rang van dit spel)', () => {
  const k = H.laadKern([SPEL]);
  const B = H.TABEL.BAND, n = 240, uit = [], fout = [];
  const speel = (speler, bron, o) => {
    let s = 0, d = 0;
    for (let z = 1; z <= n; z++) {
      const u = k.MG.sim(DEF, Object.assign({ zaad: z }, o), bots.mens(speler, bron, z), { bron, gekalibreerd: !!H.TABEL.MODEL.spelers[speler].timing.gekalibreerd });
      s += u.s; d += u.duur_ms;
    }
    return { s: Math.round(s / n * 1000) / 1000, d: Math.round(d / n) };
  };
  const binnen = (x, b) => x >= b[0] && x <= b[1];
  const sb = speel('beginner', 'tik', nieuw(RANG.lo));
  uit.push(`beginner tik rang ${RANG.lo}: ${sb.s}`);
  if (!binnen(sb.s, B.beginner)) fout.push(`beginner tik rang ${RANG.lo}: ${sb.s} buiten ${B.beginner}`);
  for (const bron of ['toets', 'tik']) {
    for (const rk of [RANG.lo, RANG.hi]) {
      const g = speel('gemiddeld', bron, nieuw(rk)), o = speel('geoefend', bron, nieuw(rk));
      uit.push(`${bron} rang ${rk}: gemiddeld ${g.s} (${(g.d / 1000).toFixed(1)} s), geoefend ${o.s}`);
      if (!binnen(g.s, B.gemiddeld)) fout.push(`gemiddeld ${bron} rang ${rk}: ${g.s} buiten ${B.gemiddeld}`);
      if (!binnen(o.s, B.geoefend)) fout.push(`geoefend ${bron} rang ${rk}: ${o.s} buiten ${B.geoefend}`);
    }
  }
  console.log(`# ${SPEL} mens: ${uit.join('; ')}`);
  assert.deepEqual(fout, []);
});

test('Node: de spelersteksten gaan door tekst-check zonder fouten', () => {
  const r = spawnSync(process.execPath, [path.join(H.ROOT, 'scripts/tekst-check.js'), '--alleen', '--soort', 'spel',
    path.join(H.ROOT, `gedeeld/mg/${SPEL}.js`), path.join(H.ROOT, `public/klik/src/mg/teken/${SPEL}.js`)], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, / 0 fouten/);
});

// één sim met handmatige invoer: geef(t, extra) en tot(t)
function handSim(k, o, opties) {
  const st = H.TABEL.stand(SPEL, o);
  const meld = [];
  const sim = k.MG.maakSim({ def: DEF, id: SPEL, tabelId: SPEL, st, zaad: 3, opties: opties || {},
    venster: b => (st.venster ? k.MG.venster(st, b, {}) : null), haken: { melding: s => meld.push(s) } });
  let id = 0;
  const geef = (t, x) => sim.geef(Object.assign({ id: ++id, actie: ACTIE, waarde: null, t, t_ruw: t, bron: 'toets', los: false }, x));
  const tot = t => { while (!sim.klaar && sim.t + k.MG.STAP <= t) sim.tot(t); };
  return { st, sim, meld, geef, tot };
}

test('Node eigen: het tempo wisselt per slag, het blad keert op het doel om, een metronoom verliest, dubbel drukken geeft Wacht', () => {
  const k = H.laadKern([SPEL]);
  const s = handSim(k, nieuw(RANG.lo));
  const sp = s.sim.spel, P = sp.P, N = s.st.rondes;
  assert.ok(Math.abs(P - s.st.doelNa[0] * 1000) < 1e-9);
  assert.ok(Math.abs(sp.doel(N - 1) - N * P) < 1e-6, 'samen precies N slagen van P: de minimale duur klopt');
  for (let i = 0; i < N; i++) {
    const d = sp.duren[i] / P;
    assert.ok(d >= 0.49 && d <= 1.51, `slag ${i}: ${d}`);
    if (i < N - 1) { const af = Math.abs(sp.doel(i) - (i + 1) * P) / P; assert.ok(af >= 0.199 && af <= 0.301, `omkeerpunt ${i} ligt ${af} × P naast de vaste maat`); }
    assert.equal(sp.blad(sp.doel(i) - 0.001) > 0.99 || sp.blad(sp.doel(i) - 0.001) < -0.99, true, `slag ${i} eindigt tegen de rand`);
  }
  assert.equal(sp.blad(0), -1);
  const d0 = sp.doel(0), d1 = sp.doel(1), d3 = sp.doel(3);
  s.geef(d0 - 200); s.tot(d0 - 190);
  assert.equal(s.meld.pop(), 'vroeg');
  s.geef(d0 - 150); s.tot(d0 - 140);
  assert.equal(s.meld.pop(), 'wacht', 'een tweede druk in dezelfde slag telt niet');
  s.geef(d1); s.tot(d1 + 10);
  assert.equal(s.meld.pop(), 'precies', 'het doel schuift niet door een vroege druk');
  s.geef(d3 + 20); s.tot(d3 + 30);
  assert.deepEqual(s.sim.spel.staat().uitslagen, ['vroeg', 'precies', 'tijd', 'precies'], 'een overgeslagen slag telt als mis');
  for (let i = 4; i < N; i++) s.geef(sp.doel(i) - (i === N - 1 ? 40 : 0));
  s.tot(sp.doel(N - 1) + 200);
  assert.ok(s.sim.klaar);
  assert.ok(s.sim.uitslag().duur_ms >= s.st.minDuurMs);
  // een metronoom: elke P ms een druk, zonder te kijken (perfect ingesteld op de gemiddelde maat)
  let ms = 0, wint = 0;
  for (const bron of ['toets', 'tik']) for (let z = 1; z <= 20; z++) {
    const metronoom = () => { let k2 = 0; return st => (st.fase === 'ronde' && st.ronde >= k2 ? (k2 = st.ronde + 1, [{ actie: 'druk', t: (st.ronde + 1) * st.P }]) : null); };
    const u = k.MG.sim(DEF, Object.assign({ zaad: z }, nieuw(RANG.lo)), metronoom(), { bron });
    ms += u.s; if (u.gewonnen) wint++;
  }
  console.log(`# saw: metronoom gemiddeld s ${(ms / 40).toFixed(3)}, ${wint} van 40 gewonnen`);
  assert.ok(ms / 40 < 0.15 && wint === 0, `een vaste maat wint: s ${(ms / 40).toFixed(3)}, ${wint} keer gewonnen`);
});

// =====================================================================================================================
let browser, staat;
test.before(async () => { browser = await chromium.launch(); staat = await H.registreer(browser, URL); });
test.after(async () => { if (browser) await browser.close(); });

async function plan(page, bron, na) {
  return page.evaluate(([b, n]) => {
    const h = MG.huidig, st = h.staat();
    return { ts: Math.round(h.naarPerf(st.doel + n) + h.correctie(b)), ronde: st.ronde, rondes: st.rondes };
  }, [bron, na || 0]);
}
const toetsVan = () => 'Space';
const tikPlek = page => H.opPagina(page, 180, 300);
async function ruimProef(page) {
  const r = await page.evaluate(s => ({ st: MG.huidig.st, gewoon: OW.mg.tabel.stand(s, { p: 0.3 }) }), SPEL);
  assert.equal(r.st.ruim, true);
  assert.ok(r.st.venster.toets > r.gewoon.venster.toets * 1.4, 'vensters × 1,5');
  assert.ok(r.st.doelNa[0] > r.gewoon.doelNa[0] * 1.3, 'tempo × 0,75');
  const p = await plan(page, 'toets', -(r.gewoon.venster.toets + 12));
  const na = await H.druk(page, p.ts, { code: 'Space' });
  assert.equal(na.laatste.soort, 'raak', 'net buiten het gewone venster telt het met Ruime timing nog');
}

for (const [bron, zaden] of [['toets', [1, 2, 3, 4, 5]], ['tik', [11, 12, 13, 14, 15]]]) {
  test(`nep-klok: perfect wint 5 van 5 zaden met ${bron}; elke druk meteen in beeld`, async () => {
    const { context, page, fouten } = await H.open(browser, URL, staat, SPEL);
    try {
      for (const zaad of zaden) {
        await H.start(page, SPEL, { zaad, moeilijk: 0.3 });
        for (;;) {
          const p = await plan(page, bron);
          const na = await H.druk(page, p.ts, bron === 'tik' ? { tik: await tikPlek(page, p) } : { code: toetsVan(p) });
          assert.ok(na.laatste && (na.laatste.soort === 'raak' || na.laatste.soort === 'precies'), `zaad ${zaad} ronde ${p.ronde}: ${JSON.stringify(na.laatste)}`);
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
  const { context, page, fouten } = await H.open(browser, URL, staat, SPEL);
  try {
    for (const zaad of [1, 2]) {
      await H.start(page, SPEL, { zaad, moeilijk: 0.3 });
      for (let i = 0; i < 90 && await page.evaluate(() => MG.huidig.fase) === 'spelen'; i++) await H.spoel(page, 1000);
      const u = await H.sluitUitslag(page);
      assert.ok(!u.gewonnen && u.reden === 'tijd' && u.s === 0, JSON.stringify({ s: u.s, r: u.reden }));
    }
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('nep-klok: eigen personage in beeld, een ander niet, niets bijgebouwd tijdens het spelen', async () => {
  const { context, page, fouten } = await H.open(browser, URL, staat, SPEL);
  try {
    await page.evaluate(s => { window.__u = null; MG.speel(s, { zaad: 9, moeilijk: 0.3 }).then(u => { window.__u = u; }); }, SPEL);
    await H.tot(page, () => MG.huidig && MG.huidig.klaar);
    const sl = await page.evaluate(() => ({ jij: MG.huidig.persoon.sleutel, eigen: OW.Persoon.spec(S.profiel.char).sleutel }));
    assert.equal(sl.jij, sl.eigen, 'het eigen personage');
    const telling = await H.spionneer(page);
    await page.keyboard.press('Enter');
    await H.spoel(page, 2000);
    await page.clock.runFor(1000 + 32);
    const tk = await H.testkleuren(page);
    const rect = await page.evaluate(s => MG.def(s).teken.jij, SPEL);
    for (;;) {
      const p = await plan(page, 'toets');
      await H.druk(page, p.ts, { code: toetsVan(p) });
      if (p.ronde === 0) {
        const jij = await H.pixels(page, rect, tk);
        console.log(`# ${SPEL} personage: ${jij.n} pixels in de testkleur`);
        assert.ok(jij.n >= 30, `te weinig pixels in de testkleur: ${jij.n}`);
      }
      if (p.ronde + 1 >= p.rondes) break;
    }
    H.geenBouw(await telling());
    const u = await H.sluitUitslag(page);
    assert.ok(u.gewonnen);
    await page.evaluate(([s, p]) => { S.profiel.char = p; window.__u = null; MG.speel(s, { zaad: 9 }).then(u => { window.__u = u; }); }, [SPEL, H.ANDERE_PERSOON]);
    await H.tot(page, () => MG.huidig && MG.huidig.klaar);
    await page.keyboard.press('Enter');
    await H.spoel(page, 2000);
    await page.clock.runFor(1000 + 200);
    const ander = await H.pixels(page, rect, tk);
    assert.ok(ander.n < 5, `een ander personage heeft ${ander.n} pixels in de testkleur`);
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.querySelector('.mg-paneel button:nth-of-type(2)').click());
    await H.tot(page, () => window.__u);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('nep-klok: pauze, Overslaan en Ruime timing', async () => {
  const { context, page, fouten } = await H.open(browser, URL, staat, SPEL);
  try {
    await H.start(page, SPEL, { zaad: 5, moeilijk: 0.3 });
    await H.pauzeProef(page, 'Space');
    await H.start(page, SPEL, { zaad: 5, moeilijk: 0.3, ruim: true });
    await ruimProef(page);
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.querySelector('.mg-paneel button:nth-of-type(3)').click());
    await H.tot(page, () => window.__u);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
