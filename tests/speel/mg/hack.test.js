'use strict';
// M2-MG groep 1: de klus-minigame `hack` (Hacken), logica gedeeld/mg/hack.js, beeld public/klik/src/mg/teken/hack.js.
//
// Node (de kern van het raamwerk in een vm met alleen OW en MG, geen document):
//   1. bots over 20 zaden, toets en tik: `perfect` wint altijd, `niets` verliest altijd (score 0, reden tijd), gokken loont
//      niet; ook de makkelijkste stand, rang 19 en Ruime timing (s ≤ 0,7);
//   2. de bot `mens` (het spelersmodel van de tabel, gespeeld door de echte logica) scoort binnen de band van de tabel op de
//      laagste en de hoogste rang van de klussen met dit spel;
//   3. de spelersteksten gaan door scripts/tekst-check.js zonder fouten;
//   4. wat dit spel eigen maakt (zie de test "eigen").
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

const SPEL = 'hack';
const LOGICA = require(path.join(H.ROOT, `gedeeld/mg/${SPEL}.js`));
const MISDADEN = require(path.join(H.ROOT, 'gedeeld/regels/misdaden.js'));
const DEF = { id: SPEL, tabel: SPEL, logica: LOGICA };
const KORTST = H.TABEL.ANTWOORD.kortst * 1000;
const RANG = { lo: 99, hi: -1 };
for (const k of MISDADEN.KLUSSEN) if (k.spel === SPEL) { RANG.lo = Math.min(RANG.lo, k.rang); RANG.hi = Math.max(RANG.hi, k.rang); }
const nieuw = rk => ({ rangKlus: rk, rang: rk, sterren: 0 });

const ACTIE = 'teken';
const OPTIES = H.TABEL.SPELLEN[SPEL].opties;
const GOK = '0';
const anders = (g, r) => { let x; do { x = H.TABEL.SPELLEN.hack.invoer.teken.tekens[Math.floor(r() * 16)]; } while (x === g); return x; };
const bots = {
  perfect() { let g = -1; return st => (st.fase !== 'klaar' && st.ronde !== g ? (g = st.ronde, [{ actie: ACTIE, t: st.begin + KORTST, waarde: st.goed }]) : null); },
  niets() { return () => null; },
  // gokt altijd hetzelfde, meteen; en drukt tussendoor in de pauze
  gok() { let g = -1; return (st, t) => (st.fase === 'pauze' && Math.round(t) % 200 === 0 ? [{ actie: ACTIE, t, waarde: GOK }]
    : st.fase === 'ronde' && st.ronde !== g ? (g = st.ronde, [{ actie: ACTIE, t: st.begin + KORTST, waarde: GOK }]) : null); },
  // het spelersmodel van de tabel: antwoordtijd en foutkans per speler
  mens(speler, bron, zaad) {
    const M = H.TABEL.MODEL.spelers[speler].keuze, X = H.TABEL.MODEL.spel[SPEL], mu = H.TABEL.SPELLEN[SPEL].mu;
    const fk = X.e0 + M.fout * X.e1;
    const r = H.TABEL.rng(zaad * 7919 + 19);
    let g = -1;
    return st => {
      if (st.fase === 'klaar' || st.ronde === g) return null;
      g = st.ronde;
      const a = Math.max(0.25, mu * M.tempo + (bron === 'tik' ? M.tikExtra : 0) + X.sd * M.spreiding * H.normaal(r));
      if (st.antwoordMs != null && a * 1000 > st.antwoordMs) return null;            // te lang gewacht
      return [{ actie: ACTIE, t: st.begin + a * 1000, waarde: r() >= fk ? st.goed : anders(st.goed, r) }];
    };
  }
};

test('Node: perfect wint 20 van 20, niets verliest altijd, gokken loont niet (toets en tik, ook makkelijk, rang 19 en ruim)', () => {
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
      assert.ok(!g.gewonnen, `gokken zaad ${zaad} won: ${g.treffers} van ${g.st.rondes}`);
    }
  }
  const gem = gok.reduce((a, b) => a + b, 0) / gok.length;
  console.log(`# ${SPEL}: gokken gemiddeld s ${gem.toFixed(3)}`);
  assert.ok(gem < 0.3, `gokken levert gemiddeld ${gem.toFixed(3)} op, meer dan overslaan`);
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

test('Node eigen: cijfers op e.code, A tot F op e.key (ook AZERTY), tik op elke toets, code zonder herhaling', () => {
  const c = { OW: { mg: { tabel: H.TABEL } }, Math, JSON, Object, Array, Number, String, Error, Map, Set, RegExp, isFinite };
  vm.createContext(c);
  for (const f of ['mg-oordeel.js', 'mg-invoer.js']) new vm.Script(fs.readFileSync(path.join(H.ROOT, 'public/klik/src/mg', f), 'utf8'), { filename: f }).runInContext(c);
  const kaart = c.MG.invoerKaart(LOGICA.acties());
  assert.equal(kaart.code.get('Digit7').waarde, '7');
  assert.equal(kaart.code.get('Numpad0').waarde, '0');
  assert.equal(kaart.code.get('Digit7').actie, 'teken');
  const t = kaart.tekens[0];
  assert.ok(t.past('a') && t.past('F') && !t.past('g') && !t.past('q'), 'A tot F op e.key, ook kleine letters');
  assert.equal(kaart.tik.veld.actie, 'teken', 'een tik gaat naar het veld; de logica zoekt de toets');
  assert.equal(LOGICA.VELD.toetsen.length, 16);
  for (const k of LOGICA.VELD.toetsen) {
    assert.equal(LOGICA.toetsVan(k.x + k.b / 2, k.y + k.h / 2), k.teken);
    assert.equal(LOGICA.toetsVan(k.x - 2, k.y - 2), k.teken, 'de rand telt mee');
    assert.ok(k.b * 390 / 360 >= 44 && k.h * 390 / 360 >= 44, 'toets van minstens 44 px op een telefoon');
  }
  assert.equal(LOGICA.toetsVan(180, 200), null);
  for (let z = 1; z <= 50; z++) { const code = LOGICA.maakCode(H.TABEL.rng(z), 12); for (let i = 1; i < 12; i++) assert.notEqual(code[i], code[i - 1]); }
  const k = H.laadKern([SPEL]);
  const s = handSim(k, { p: 0 });
  s.geef(10, { waarde: '1' }); s.tot(20);
  assert.equal(s.meld.pop(), 'wacht', 'een druk voor het eerste teken geeft Wacht');
  let st = s.sim.spel.staat();
  const toets = LOGICA.VELD.toetsen.find(x => x.teken === st.goed);
  s.geef(st.begin + 300, { x: toets.x + 20, y: toets.y + 20, bron: 'tik' }); s.tot(st.begin + 310);
  assert.equal(s.meld.pop(), 'raak');
  st = s.sim.spel.staat();
  s.geef(st.begin + 300, { waarde: st.goed.toLowerCase() }); s.tot(st.begin + 310);
  assert.equal(s.meld.pop(), 'raak', 'een kleine letter telt als de hoofdletter');
  st = s.sim.spel.staat();
  s.geef(st.begin + 300, { waarde: st.goed === 'A' ? 'B' : 'A' }); s.tot(st.begin + 310);
  assert.equal(s.meld.pop(), 'fout');
  st = s.sim.spel.staat();
  assert.deepEqual([st.ronde, st.treffers, st.fouten], [3, 2, 1], 'na een fout gaat het spel door naar het volgende teken');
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
const toetsVan = p => (/\d/.test(p.goed) ? 'Digit' + p.goed : 'Key' + p.goed);
async function tikPlek(page, p) { const k = LOGICA.VELD.toetsen.find(x => x.teken === p.goed); return H.opPagina(page, k.x + k.b / 2, k.y + k.h / 2); }
async function ruimProef(page) {
  const r = await page.evaluate(s => ({ st: MG.huidig.st, gewoon: OW.mg.tabel.stand(s, { p: 0.3 }) }), SPEL);
  assert.equal(r.st.ruim, true);
  assert.ok(r.st.antwoord > r.gewoon.antwoord * 1.4, 'antwoordtijd × 1,5');
  const p = await plan(page, 'toets', Math.round(r.gewoon.antwoord * 1000 * 1.2));
  const na = await H.druk(page, p.ts, { code: toetsVan(p) });
  assert.equal(na.laatste.soort, 'raak', 'na de gewone antwoordtijd telt het met Ruime timing nog');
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
    await H.pauzeProef(page, 'Digit1');
    await H.start(page, SPEL, { zaad: 5, moeilijk: 0.3, ruim: true });
    await ruimProef(page);
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.querySelector('.mg-paneel button:nth-of-type(3)').click());
    await H.tot(page, () => window.__u);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
