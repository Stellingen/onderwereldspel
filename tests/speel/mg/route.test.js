'use strict';
// M2-MG: de klus-minigame `route` (Route, reactie), logica gedeeld/mg/route.js, beeld public/klik/src/mg/teken/route.js.
// Wissel op tijd naar de baan zonder hek.
//
// Node (de kern van het raamwerk in een vm met alleen OW en MG, zoals de raamwerktest):
//   1. de logica speelt zonder DOM of canvas en geeft per ronde precies één uitslag (tekst, voor de pips van het eindscherm);
//   2. bots over 20 zaden, toets en tik: `perfect` wint altijd, `niets` verliest altijd (score 0, reden tijd), stampen loont
//      niet; ook de makkelijkste stand, rang 19 en Ruime timing (≤ 0,7);
//   3. de bot `mens` (het spelersmodel van de tabel, gespeeld door de echte logica) scoort binnen de band van de tabel op de
//      laagste en hoogste rang van de klussen met dit spel;
//   4. de spelersteksten gaan door scripts/tekst-check.js.
// Chromium op de nep-klok:
//   5. `perfect` wint 4 van 4 zaden met toets en 4 met tik; elke druk zichtbaar in de handler (ring) en verwerkt in het
//      eerstvolgende beeld; `niets` verliest;
//   6. je eigen personage in beeld (testkleur), een ander niet; tijdens het spelen wordt niets bijgebouwd;
//   7. pauze, Overslaan en Ruime timing (een druk na het gewone venster telt nog).
// Echte tijd, telefoonprofiel, processor 4 × vertraagd: beeldsnelheid (meting; de eis van 55 fps alleen op een rustige machine).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { chromium } = require('playwright');
const { URL } = require('../../hulp/omgeving');
const H = require('./mg-klus-hulp');
const MISDADEN = require(path.join(H.ROOT, 'gedeeld/regels/misdaden.js'));

const SPEL = 'route';
const LOGICA = require(path.join(H.ROOT, `gedeeld/mg/${SPEL}.js`));

const bots = {
  perfect() { let gedaan = -1; return (st, t) => (st.fase === 'zicht' && st.vrij != null && st.ronde !== gedaan ? (gedaan = st.ronde, [{ actie: 'baan', t, waarde: st.vrij }]) : null); },
  niets() { return () => null; },
  stamper() { let volgende = 0, i = 0; return (st, t) => (t >= volgende ? (volgende = t + 50, [{ actie: i++ % 2 ? 'rechts' : 'links', t }]) : null); },
  mens(speler, bron, zaad) {
    const M = H.TABEL.MODEL.spelers[speler], rm = M.reactie[bron], X = H.TABEL.MODEL.spel[SPEL], S = H.TABEL.SPELLEN[SPEL];
    const fk = X.e0 + M.keuze.fout * X.e1, r = H.TABEL.rng(zaad * 7919 + 17);
    let gedaan = -1;
    return (st, t) => {
      if (st.fase !== 'zicht' || st.vrij == null || st.ronde === gedaan) return null;
      gedaan = st.ronde;
      if (r() < (M.reactie.vals || 0)) return null;                         // gegokt en gemist
      const T = Math.max(t, st.teken + rm.mu + S.extra + rm.sd * H.normaal(r));
      const doel = r() < fk ? 3 - st.baan - st.vrij : st.vrij;               // de verkeerde baan
      if (bron === 'tik') return [{ actie: 'baan', t: T, waarde: doel }];
      const a = doel < st.baan ? 'links' : 'rechts';
      return Math.abs(doel - st.baan) === 2 ? [{ actie: a, t: Math.max(t, T - 110) }, { actie: a, t: T }] : [{ actie: a, t: T }];
    };
  }
};

// het plan van `perfect` in de pagina: wanneer (performance.now) en wat hij drukt; null zolang er niets te doen is
const PLAN = ([bron, extra]) => {
  const h = MG.huidig; if (!h || h.fase !== 'spelen') return { klaar: true };
  const st = h.staat(); if (st.fase !== 'zicht' || st.vrij == null) return null;
  const nu = h.speltijd();
  return { ronde: st.ronde, ts: Math.round(h.naarPerf(Math.max(nu + 40, st.teken + 120 + extra)) + h.correctie(bron)),
    code: st.vrij < st.baan ? 'ArrowLeft' : 'ArrowRight', nog: Math.abs(st.vrij - st.baan) === 2,
    tik: bron === 'tik' ? [180 + (st.vrij - 1) * 110, 560] : null };
};
const PAUZE_TOETS = 'ArrowLeft';
const RUIM_LAAT = g => Math.round(g.reactie.toets * 1.1);
const ECHT = (st, t) => (st.fase === 'zicht' && st.vrij != null && st.baan !== st.vrij && t >= st.teken + 250 ? { sleutel: st.ronde + '-' + st.baan, code: st.vrij < st.baan ? 'ArrowLeft' : 'ArrowRight' } : null);

// =====================================================================================================================
// Node (vm met alleen OW en MG, geen document)
const DEF = { id: SPEL, tabel: SPEL, logica: LOGICA, acties: LOGICA.acties ? LOGICA.acties(H.TABEL) : undefined };
const RANG = { lo: 99, hi: -1 };
for (const k of MISDADEN.KLUSSEN) if (k.spel === SPEL) { RANG.lo = Math.min(RANG.lo, k.rang); RANG.hi = Math.max(RANG.hi, k.rang); }
const nieuw = rk => ({ rangKlus: rk, rang: rk, sterren: 0 });
const kalib = speler => H.TABEL.MODEL.spelers[speler].timing.gekalibreerd;

test('Node: de logica speelt zonder DOM en telt elke ronde precies één keer', () => {
  const k = H.laadKern([SPEL]);
  assert.equal(typeof k.document, 'undefined');
  const st = H.TABEL.stand(SPEL, { p: 0.5 });
  const sim = k.MG.maakSim({ def: DEF, id: SPEL, tabelId: SPEL, st, zaad: 3, venster: b => (st.venster ? k.MG.venster(st, b, {}) : null) });
  for (let i = 0; i < 6000; i++) sim.tot(sim.t + k.MG.STAP);
  const u = sim.uitslag();
  assert.equal(u.treffers + u.missers, st.rondes);
  assert.equal(sim.spel.staat().uitslagen.length, st.rondes, 'elke ronde precies één uitslag');
  assert.ok(sim.spel.staat().uitslagen.every(x => typeof x === 'string'), 'uitslagen als tekst voor de pips van het eindscherm');
});

test('Node: perfect wint 20 van 20 zaden, niets verliest altijd, stampen loont niet (toets en tik; ook makkelijk, rang 19 en ruim)', () => {
  const k = H.laadKern([SPEL]);
  const stamp = [];
  for (const bron of ['toets', 'tik']) {
    for (let zaad = 1; zaad <= 20; zaad++) {
      const o = Object.assign({ zaad }, nieuw(RANG.lo));
      const p = k.MG.sim(DEF, o, bots.perfect(), { bron });
      assert.ok(p.gewonnen && p.treffers === p.st.rondes && p.s >= 0.95, `perfect zaad ${zaad} ${bron}: ${JSON.stringify({ s: p.s, t: p.treffers, r: p.reden })}`);
      const n = k.MG.sim(DEF, o, bots.niets(), { bron });
      assert.ok(!n.gewonnen && n.reden === 'tijd' && n.s === 0, `niets zaad ${zaad}: ${JSON.stringify({ s: n.s, r: n.reden })}`);
      const s = k.MG.sim(DEF, o, bots.stamper(), { bron });
      stamp.push(s.s);
    }
  }
  const gem = stamp.reduce((a, b) => a + b, 0) / stamp.length;
  console.log(`# stamper: gemiddeld s ${gem.toFixed(3)}`);
  assert.ok(gem < 0.3, `stampen levert gemiddeld ${gem.toFixed(3)} op (overslaan telt als 0,3)`);
  for (const o of [{ zaad: 4, klusNr: 1 }, { zaad: 5, rangKlus: 19, rang: 19 }, { zaad: 6, ruim: true }, { zaad: 7, makkelijk: true, ruim: true }]) {
    const p = k.MG.sim(DEF, o, bots.perfect());
    assert.ok(p.gewonnen && p.treffers === p.st.rondes, `perfect ${JSON.stringify(o)}`);
    assert.ok(p.s <= p.st.sMax);
  }
});

test('Node: de bot mens scoort binnen de band van de tabel', () => {
  const k = H.laadKern([SPEL]);
  const B = H.TABEL.BAND, n = 240, uit = [];
  for (const [speler, bron, rk, band] of [['gemiddeld', 'toets', RANG.lo, B.gemiddeld], ['gemiddeld', 'tik', RANG.lo, B.gemiddeld],
    ['gemiddeld', 'toets', RANG.hi, B.gemiddeld], ['gemiddeld', 'tik', RANG.hi, B.gemiddeld], ['beginner', 'tik', RANG.lo, B.beginner]]) {
    const m = H.gemiddeld(k, DEF, nieuw(rk), z => bots.mens(speler, bron, z), { bron, gekalibreerd: kalib(speler) }, n);
    uit.push(`${speler} ${bron} rang ${rk}: s ${m.s}, ${(m.duurMs / 1000).toFixed(1)} s`);
    assert.ok(m.s >= band[0] && m.s <= band[1], `${speler} ${bron} rang ${rk}: s ${m.s} buiten ${band}`);
    assert.ok(m.duurMs >= 4000 && m.duurMs <= 20000, `${speler} ${bron} rang ${rk}: ${m.duurMs} ms`);
  }
  console.log('# mens: ' + uit.join('; '));
});

test('Node: de spelersteksten gaan door de tekst-check', () => {
  for (const f of [`gedeeld/mg/${SPEL}.js`, `public/klik/src/mg/teken/${SPEL}.js`]) {
    const r = spawnSync(process.execPath, [path.join(H.ROOT, 'scripts/tekst-check.js'), f], { cwd: H.ROOT, encoding: 'utf8' });
    assert.equal(r.status, 0, `${f}: ${r.stdout}${r.stderr}`);
  }
});

// =====================================================================================================================
// Chromium op de nep-klok (elk beeld 16 ms, Event.timeStamp volgt de nep-klok)
let browser, staat;
test.before(async () => { browser = await chromium.launch(); staat = await H.registreer(browser, URL); });
test.after(async () => { if (browser) await browser.close(); });

// speelt één spel met `perfect` in de pagina; elke druk zichtbaar in de handler en verwerkt in het volgende beeld
async function speelPerfect(page, bron, extra, voorSluiten) {
  const gedaan = new Set();
  for (let i = 0; i < 4000; i++) {
    const p = await page.evaluate(PLAN, [bron, extra || 0]);
    if (p && p.klaar) break;
    if (!p || gedaan.has(p.ronde)) { await page.clock.runFor(16); continue; }
    gedaan.add(p.ronde);
    const tik = p.tik ? await H.opPagina(page, p.tik[0], p.tik[1]) : null;
    await H.druk(page, p.ts, tik ? { tik } : { code: p.code });
    if (p.nog && !tik) await H.druk(page, p.ts + 40, { code: p.code });
  }
  if (voorSluiten) { await H.tot(page, () => MG.huidig && MG.huidig.fase === 'uitslag'); await voorSluiten(); }
  return H.sluitUitslag(page);
}

for (const bron of ['toets', 'tik']) {
  test(`nep-klok: perfect wint 4 van 4 zaden met ${bron}; elke druk meteen in beeld`, async () => {
    const { context, page, fouten } = await H.open(browser, URL, staat, SPEL);
    try {
      for (const zaad of bron === 'toets' ? [1, 2, 3, 4] : [11, 12, 13, 14]) {
        await H.start(page, SPEL, { zaad, moeilijk: 0.3 });
        const u = await speelPerfect(page, bron);
        assert.ok(u.gewonnen && u.treffers === u.missers + u.treffers && u.missers === 0, `zaad ${zaad}: ${JSON.stringify({ s: u.s, t: u.treffers, r: u.reden })}`);
      }
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  });
}

test('nep-klok: niets doen verliest altijd', async () => {
  const { context, page, fouten } = await H.open(browser, URL, staat, SPEL);
  try {
    await H.start(page, SPEL, { zaad: 2, moeilijk: 0.3 });
    for (let i = 0; i < 60 && await page.evaluate(() => MG.huidig.fase) === 'spelen'; i++) await H.spoel(page, 1000);
    const u = await H.sluitUitslag(page);
    assert.ok(!u.gewonnen && u.reden === 'tijd' && u.s === 0, JSON.stringify(u));
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('nep-klok: eigen personage in beeld, een ander niet; tijdens het spelen wordt niets bijgebouwd', async () => {
  const { context, page, fouten } = await H.open(browser, URL, staat, SPEL);
  try {
    await page.evaluate(s => { window.__u = null; MG.speel(s, { zaad: 9, moeilijk: 0.3 }).then(u => { window.__u = u; }); }, SPEL);
    await H.tot(page, () => MG.huidig && MG.huidig.klaar);
    const sl = await page.evaluate(() => ({ jij: MG.huidig.persoon.sleutel, eigen: OW.Persoon.spec(S.profiel.char).sleutel }));
    assert.equal(sl.jij, sl.eigen, 'de sprites zijn van het eigen personage');
    const telling = await H.spionneer(page);
    await page.keyboard.press('Enter');
    await H.spoel(page, 2000);
    await page.clock.runFor(1000 + 32);
    const tk = await H.testkleuren(page);
    await page.clock.runFor(400);
    const jij = await H.pixels(page, await page.evaluate(() => MG.stats.persoon.jij.rechthoek), tk);
    console.log(`# personage: ${jij.n} pixels in de testkleur`);
    assert.ok(jij.n >= 40, `te weinig pixels in de testkleur: ${jij.n}`);
    let geteld = null;
    const u = await speelPerfect(page, 'toets', 0, async () => { geteld = await telling(); });
    H.geenBouw(geteld);
    assert.ok(u.gewonnen);
    await page.evaluate(([p, s]) => { S.profiel.char = p; window.__u = null; MG.speel(s, { zaad: 9 }).then(u => { window.__u = u; }); }, [H.ANDERE_PERSOON, SPEL]);
    await H.tot(page, () => MG.huidig && MG.huidig.klaar && MG.stats.persoon.jij.rechthoek);
    await page.keyboard.press('Enter');
    await H.spoel(page, 2000);
    await page.clock.runFor(1000 + 400);
    const ander = await H.pixels(page, await page.evaluate(() => MG.stats.persoon.jij.rechthoek), tk);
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
    await H.pauzeProef(page, PAUZE_TOETS);
    await H.start(page, SPEL, { zaad: 5, moeilijk: 0.3, ruim: true });
    const r = await page.evaluate(s => ({ st: MG.huidig.st, gewoon: OW.mg.tabel.stand(s, { p: 0.3 }) }), SPEL);
    assert.equal(r.st.ruim, true);
    assert.ok(r.st.tempo < r.gewoon.tempo, 'rustiger tempo');
    const u = await speelPerfect(page, 'toets', RUIM_LAAT(r.gewoon));
    assert.ok(u.gewonnen && u.s <= H.TABEL.RUIM.S_MAX, JSON.stringify({ s: u.s, t: u.treffers }));
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('echte tijd, telefoonprofiel, processor 4 × vertraagd: beeldsnelheid (meting)', async () => {
  const m = await H.meetEcht(browser, URL, staat, SPEL, { zaad: 21, moeilijk: 0.3 }, ECHT);
  const s = m.stats;
  console.log(`# ${SPEL}, echte tijd, telefoon 390×844 DPR 3, CPU 4×: ${s.fps} fps, frame p95 ${s.frame_p95} ms over ${s.frames} beelden; ` +
    `doek ${s.doek.breed}×${s.doek.hoog} (dpr ${s.doek.dpr}); druk tot beeld mediaan ${s.latentie_med} ms; belasting ${m.last} op ${m.kernen} kernen`);
  assert.ok(s.fps > 0 && s.frames > 60);
  assert.ok(s.doek.breed * s.doek.hoog <= 1.0e6);
  if (m.last / m.kernen <= 0.5) assert.ok(s.fps >= 55, `${s.fps} fps op een rustige machine`);
  else console.log('# machine druk: de eis van 55 fps is niet getoetst');
});
