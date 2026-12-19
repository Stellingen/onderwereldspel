'use strict';
// M1-09: het minigame-raamwerk MG, bewezen met het proefspel (gedeeld/mg/proef.js, public/klik/src/mg/teken/proef.js).
//
// Zonder browser (Node, vm met alleen OW en MG, geen document):
//   1. de logica en de kern van het raamwerk spelen 1.000 stappen zonder DOM of canvas;
//   2. bots over 20 zaden, toets en tik: `perfect` wint altijd, `niets` verliest altijd (reden tijd), `stamper` verliest;
//   3. het oordeel dwingt de ondergrens af (±60 / ±75 ms) en de late kant is × 1,2 zolang er niet bijgesteld is.
// In Chromium op de nep-klok van Playwright (elk beeld duurt precies 16 ms, Event.timeStamp volgt de nep-klok):
//   4. een druk precies op het doel, op de rand van het venster en net buiten het venster, voor toets en voor tik;
//      elke druk is zichtbaar in hetzelfde beeld (ring in de handler) en zijn uitslag in het eerstvolgende beeld;
//   5. `perfect` wint 20 van 20 zaden (10 met toets, 10 met tik), `niets` verliest;
//   6. een tabwissel pauzeert: speltijd stil, veld uit beeld, invoer genegeerd, klok van de schil stil; Verder met 1 s;
//   7. het personage in beeld is het eigen personage (sleutel en de testkleur van de beanie in de pixels), en tijdens het
//      spelen wordt geen sprite, geen laag en geen tekenlijst bijgebouwd;
//   8. een klus met ticket: een te snel einde (nep-klok) geeft 422 met de uitslag erin; MG.klus geeft die netjes terug.
// Op echte tijd met de processor 4 × vertraagd (telefoonprofiel): beeldsnelheid en druk tot beeld, met de getallen in de uitvoer.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { chromium } = require('playwright');
const { URL } = require('../../hulp/omgeving');

const ROOT = path.join(__dirname, '..', '..', '..');
const TABEL = require(path.join(ROOT, 'gedeeld/mg/tabel.js'));
const PROEF = require(path.join(ROOT, 'gedeeld/mg/proef.js'));
const PERSOON = require(path.join(ROOT, 'gedeeld/persoon/persoon.js'));

// het testaccount: een T-shirt in de testkleur (testkleding van het testpersonage, zie mg-klus-hulp.js TESTKLEUR)
const { TESTKLEUR, TESTPERSOON, ANDERE_PERSOON, kleedTest } = require('./mg-klus-hulp');

const slaap = ms => new Promise(r => setTimeout(r, ms));

// =====================================================================================================================
// Node
function laadKern() {
  const ctx = { OW: { mg: { tabel: TABEL, proef: PROEF } }, Math, JSON, Object, Array, Number, String, Error, Map, Set, isFinite };
  vm.createContext(ctx);
  for (const f of ['mg-oordeel.js', 'mg-lus.js', 'mg-stats.js']) {
    new vm.Script(fs.readFileSync(path.join(ROOT, 'public/klik/src/mg', f), 'utf8'), { filename: f }).runInContext(ctx);
  }
  return ctx;
}
const DEF = { id: 'proef', tabel: 'sneak', logica: PROEF };

// bots: staat → geplande drukken (een tijd in speltijd, na correctie)
const bots = {
  perfect() { let gedaan = -1; return st => (st.fase === 'ronde' && st.ronde !== gedaan ? (gedaan = st.ronde, [{ actie: 'druk', t: st.doel }]) : null); },
  niets() { return () => null; },
  stamper() { let volgende = 0; return (st, t) => (t >= volgende ? (volgende = t + 50, [{ actie: 'druk', t }]) : null); }
};

test('Node: logica en kern spelen 1.000 stappen zonder DOM of canvas', () => {
  const k = laadKern();
  assert.equal(typeof k.document, 'undefined');
  const st = TABEL.stand('sneak', { p: 0.5 });
  const sim = k.MG.maakSim({ def: DEF, id: 'proef', tabelId: 'sneak', st, zaad: 3, venster: b => k.MG.venster(st, b, {}) });
  for (let i = 0; i < 1000; i++) sim.tot(sim.t + k.MG.STAP);
  assert.ok(sim.stappen >= 1000 || sim.klaar);
  const u = sim.uitslag();
  assert.equal(u.treffers + u.missers, st.rondes);
});

test('Node: perfect wint 20 van 20 zaden, niets verliest altijd, stampen loont niet (toets en tik)', () => {
  const k = laadKern();
  for (const bron of ['toets', 'tik']) {
    for (let zaad = 1; zaad <= 20; zaad++) {
      const o = { zaad, moeilijk: 0.5, p: 0.5 };
      const p = k.MG.sim(DEF, o, bots.perfect(), { bron });
      assert.ok(p.gewonnen, `perfect zaad ${zaad} ${bron}: ${JSON.stringify(p)}`);
      assert.ok(p.s >= 0.95 && p.treffers === p.st.rondes);
      const n = k.MG.sim(DEF, o, bots.niets(), { bron });
      assert.ok(!n.gewonnen && n.reden === 'tijd' && n.s === 0, `niets zaad ${zaad}`);
      const s = k.MG.sim(DEF, o, bots.stamper(), { bron });
      assert.ok(!s.gewonnen, `stamper zaad ${zaad} won: ${s.treffers}`);
    }
  }
  // de makkelijkste stand en rang 19 speelt ook
  for (const o of [{ zaad: 4, klusNr: 1 }, { zaad: 5, rangKlus: 19, rang: 19 }, { zaad: 6, ruim: true }]) {
    assert.ok(k.MG.sim(DEF, o, bots.perfect()).gewonnen);
  }
});

// A2-5 en A2-9: één regel per druk die de logica kreeg (MG.drukRegel), met tijd na correctie, bron, plek en loslaten
test('Node: elke druk ligt vast in u.drukken (actie, t, waarde, bron, x, y, los, v)', () => {
  const k = laadKern();
  const u = k.MG.sim(DEF, { zaad: 3, moeilijk: 0.5 }, (() => { let n = 0; return (st, t) => (st.fase === 'ronde' && n < 2 ? (n++, [{ actie: 'druk', t: t + 0.04, bron: n === 1 ? 'tik' : 'toets' }]) : null); })());
  assert.equal(u.drukken.length, u.invoer.length);
  assert.equal(u.drukken.length, 2);
  const [a, b] = u.drukken;
  assert.equal(a.length, 8);
  assert.ok(typeof a[7] === 'number' && a[7] >= a[1], 'v: de stap waarin de logica de druk kreeg, niet voor de druk');
  assert.equal(a[0], 'druk');
  assert.equal(a[3], 't');
  assert.equal(b[3], 'k');
  assert.equal(a[6], 0);
  assert.ok(Math.abs(a[1] - Math.round(a[1] * 10) / 10) < 1e-9, 'tijd op 0,1 ms');
  // een druk vlak na het aftellen (na correctie vóór 0) telt op 0
  const sim = k.MG.maakSim({ def: DEF, id: 'proef', tabelId: 'sneak', st: TABEL.stand('sneak', { p: 0.5 }), zaad: 3, venster: b2 => k.MG.venster(TABEL.stand('sneak', { p: 0.5 }), b2, {}) });
  sim.geef({ id: 1, actie: 'druk', t: -35, t_ruw: 5, bron: 'toets', los: false });
  sim.tot(20);
  assert.equal(sim.uitslag().drukken[0][1], 0, 'geen negatieve tijd in de opname');
  assert.equal(JSON.stringify(k.MG.drukRegel({ actie: 'kies', t: 12.345, waarde: null, bron: 'muis', x: 10.06, y: 20.04, los: true })), JSON.stringify(['kies', 12.3, null, 'm', 10.1, 20, 1, null]));
});

// A2-5: een druk tijdens een hapering (gat boven MG.HAPERING) staat toch in het eerstvolgende beeld, niet een paar later
test('Node: na een hapering wordt een druk uit het gat meteen verwerkt', () => {
  const k = laadKern();
  const st = TABEL.stand('sneak', { p: 0.5 });
  const sim = k.MG.maakSim({ def: DEF, id: 'proef', tabelId: 'sneak', st, zaad: 3, venster: b => k.MG.venster(st, b, {}) });
  const klok = { start: 0, pauzeTotaal: 0 };
  let cb = null;
  const lus = k.MG.maakLus({ sim, klok, raf: f => { cb = f; return 1; }, teken() {} });
  lus.start();
  cb(1000);
  sim.geef({ id: 1, actie: 'druk', t: 1260, t_ruw: 1300, bron: 'toets', los: false });   // gedrukt midden in een gat van 400 ms
  cb(1400);
  assert.equal(klok.pauzeTotaal, 150, 'het gat boven 250 ms telt als pauze');
  assert.equal(sim.verwerkt, 1, 'de druk is in het eerstvolgende beeld verwerkt');
  const r = sim.uitslag().drukken[0];
  assert.equal(r[1], 1250, 'de opname krijgt de tijd waarop de logica oordeelde');
  assert.ok(r[7] >= 1250 - 1e-9, 'v ligt na t');
});

test('Node: het oordeel dwingt de ondergrens af en is laat ruimer tot er bijgesteld is', () => {
  const k = laadKern();
  const krap = Object.assign({}, TABEL.stand('sneak', { p: 0 }), { venster: { toets: 20, tik: 30 } });
  const v = k.MG.venster(krap, 'toets', { gekalibreerd: true });
  assert.equal(v.vroeg, TABEL.TIMING.ondergrens.toets);
  assert.equal(k.MG.venster(krap, 'tik', { gekalibreerd: true }).vroeg, TABEL.TIMING.ondergrens.tik);
  const st = TABEL.stand('sneak', { p: 0.5 });
  const o = k.MG.venster(st, 'toets', {});
  assert.equal(o.laat, st.venster.toets * TABEL.CORRECTIE.laatOngekalibreerd);
  assert.equal(k.MG.venster(st, 'muis', { ruw: true }).vroeg, st.venster.toets + TABEL.CORRECTIE.ruweKlok);
  assert.ok(k.MG.oordeel(1000, { t: 1000 - o.vroeg }, o).raak);
  assert.ok(!k.MG.oordeel(1000, { t: 1000 - o.vroeg - 1 }, o).raak);
  assert.ok(k.MG.oordeel(1000, { t: 1000 + o.laat }, o).raak);
  assert.ok(!k.MG.oordeel(1000, { t: 1000 + o.laat + 1 }, o).raak);
});

// =====================================================================================================================
// Browser
let browser;
let staat;

test.before(async () => {
  browser = await chromium.launch();
  const ctx = await browser.newContext();
  const r = await ctx.request.post(URL + '/api/registreer', {
    headers: { Origin: URL, 'X-OW': '1' },
    data: { naam: `Mg_${crypto.randomBytes(4).toString('hex')}`, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 }
  });
  assert.equal(r.status(), 201, 'registreren');
  staat = await ctx.storageState();
  await ctx.close();
});
test.after(async () => { if (browser) await browser.close(); });

// wachten op echte tijd (de nep-klok staat stil; waitForFunction zou op een stilstaand rAF wachten)
async function tot(page, fn, arg, ms = 15000) {
  const eind = Date.now() + ms;
  for (;;) {
    const v = await page.evaluate(fn, arg);
    if (v) return v;
    if (Date.now() > eind) throw new Error('tot: niet gehaald: ' + fn.toString().slice(0, 120));
    await slaap(15);
  }
}

async function open({ nepklok = true, telefoon = false, cpu = 1, persoon = TESTPERSOON } = {}) {
  const context = await browser.newContext(Object.assign({ storageState: staat },
    telefoon ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
      : { viewport: { width: 390, height: 844 }, hasTouch: true }));
  const page = await context.newPage();
  const fouten = [];
  // alleen fouten van het raamwerk en het spel tellen hier (de pagina eronder heeft zijn eigen test)
  const vanMg = t => /\/b\/mg\.|minigame|\bMG\b/.test(t);
  page.on('console', m => { if (m.type() === 'error' && vanMg(m.text())) fouten.push(m.text()); });
  page.on('pageerror', e => { if (vanMg(String(e.stack || e.message))) fouten.push(e.message); });
  await page.addInitScript(() => { window.__OW_TOETS = {}; });
  if (cpu > 1) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  }
  if (nepklok) await page.clock.install();
  await page.goto(URL + '/game/proef', { waitUntil: 'load' });       // de kale proefpagina van de schil eronder
  await tot(page, () => window.OW && OW.gestart === true);
  const mg = await page.evaluate(() => OW.opstart.bundels && OW.opstart.bundels.mg);
  assert.match(mg, /^\/b\/mg\.[0-9a-f]{10}\.js$/);
  await page.addScriptTag({ url: mg });
  await tot(page, () => window.MG && MG.def && !!MG.def('proef'));
  // het eigen personage van het testaccount; de schil tekent zijn portret opnieuw en slaat de stand op vóór het spel
  await page.evaluate(p => { S.profiel.char = p; OW.na(); }, persoon);
  if (nepklok) { await page.clock.pauseAt(Date.now() + 2000); await spoel(page, 3000); }
  else await slaap(300);
  if (persoon === TESTPERSOON) await kleedTest(page);
  return { context, page, fouten };
}

// spel openen en starten tot de fase 'spelen' (op de nep-klok)
async function start(page, opties) {
  await page.evaluate(o => {
    window.__u = null;
    MG.speel('proef', o).then(u => { window.__u = u; }, e => { window.__u = { fout: String(e && e.stack || e) }; });
  }, opties);
  await tot(page, () => MG.huidig && MG.huidig.klaar && MG.huidig.fase === 'uitleg');
  await page.keyboard.press('Enter');                           // focus staat op Start
  assert.equal(await page.evaluate(() => MG.huidig.fase), 'aftellen');
  await spoel(page, 2000);
  await page.clock.runFor(1000 + 32);                          // de laatste 60 beelden op 16 ms: daar komt de correctie uit
  assert.equal(await page.evaluate(() => MG.huidig.fase), 'spelen');
}

// tijd vooruit in stukken van 230 ms: één beeld per stuk (onder de pauzegrens van 250 ms, dus de speltijd loopt gewoon
// mee). runFor laat elk beeld van 16 ms lopen en kost in Playwright ±4 ms echte tijd per beeld; zo passen 20 zaden in de
// tijd van één testbestand. Vlak voor en na elke druk lopen de beelden wel per 16 ms (druk()).
async function spoel(page, ms) {
  while (ms > 0) {
    const c = Math.min(230, ms);
    await page.clock.fastForward(c);
    ms -= c;
  }
}

const nu = page => page.evaluate(() => performance.now());
async function naar(page, ts) {
  const d = ts - await nu(page);
  if (d < 0) throw new Error(`te laat om te drukken: ${d} ms`);
  if (d > 32) await spoel(page, d - 32);
  const rest = ts - await nu(page);
  if (rest > 0) await page.clock.runFor(rest);
}

async function veldMidden(page) {
  const b = await page.locator('.mg-veld').boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

// één druk op het tijdstip ts (nep-klok, hele ms); controleert de directe reactie en het volgende beeld
async function druk(page, ts, bron, plek) {
  await naar(page, ts);
  if (bron === 'tik') await page.touchscreen.tap(plek.x, plek.y);
  else await page.keyboard.press('Space');
  const direct = await page.evaluate(() => {
    const d = MG.huidig.drukken[MG.huidig.drukken.length - 1];
    const ring = document.querySelector('.mg-ring');
    return { d, ring: ring.style.opacity, anim: ring.getAnimations().length, frames: MG.huidig.lus.frames };
  });
  assert.equal(direct.d.ts, ts, 'het tijdstempel komt uit de gebeurtenis');
  assert.equal(direct.ring, '1', 'de ring is in de handler gezet');
  assert.ok(direct.anim >= 1, 'de ring loopt (transform en opacity)');
  assert.equal(direct.d.beeldHandler, direct.frames + 1, 'zichtbaar in het eerstvolgende beeld');
  await page.clock.runFor(16);
  const na = await page.evaluate(id => {
    const d = MG.huidig ? MG.huidig.drukken.find(x => x.id === id) : null;
    const st = MG.huidig ? MG.huidig.staat() : null;
    return { d, laatste: st && st.laatste, frames: MG.huidig ? MG.huidig.lus.frames : null, fase: MG.huidig && MG.huidig.fase };
  }, direct.d.id);
  if (na.d) {
    assert.ok(na.d.beeldVerwerkt != null && na.d.beeldVerwerkt - na.d.beeldHandler <= 1, `uitslag te laat in beeld: ${JSON.stringify(na.d)}`);
    assert.ok(na.frames >= na.d.beeldVerwerkt, 'het beeld met de uitslag is getekend');
  }
  return na;
}

// tijdstip (nep-klok) waarop een druk de fout f heeft ten opzichte van het doel van de huidige ronde
async function plan(page, bron) {
  return page.evaluate(b => {
    const h = MG.huidig, st = h.staat();
    return { doelPerf: h.naarPerf(st.doel) + h.correctie(b), v: h.venster(b), ronde: st.ronde, rondes: st.rondes, begin: h.naarPerf(st.begin) };
  }, bron);
}

async function sluitUitslag(page) {
  await tot(page, () => MG.huidig && MG.huidig.fase === 'uitslag');
  await page.keyboard.press('Enter');
  return tot(page, () => window.__u);
}

for (const bron of ['toets', 'tik']) {
  test(`nep-klok, ${bron}: precies, op de rand en net buiten het venster; elke druk meteen in beeld`, async () => {
    const { context, page, fouten } = await open();
    try {
      await start(page, { zaad: 11, moeilijk: 0.5 });
      const plek = await veldMidden(page);
      const eps = 1e-6;
      const gevallen = [
        ['precies', p => Math.round(p.doelPerf), ['precies']],
        ['rand vroeg', p => Math.ceil(p.doelPerf - p.v.vroeg - eps), ['raak', 'precies']],
        ['net te vroeg', p => Math.floor(p.doelPerf - p.v.vroeg + eps) - 1, ['vroeg']],
        ['rand laat', p => Math.floor(p.doelPerf + p.v.laat + eps), ['raak', 'precies']],
        ['net te laat', p => Math.ceil(p.doelPerf + p.v.laat - eps) + 1, ['laat']]
      ];
      const uit = [];
      for (const [naam, ts, verwacht] of gevallen) {
        const p = await plan(page, bron);
        const na = await druk(page, ts(p), bron, plek);
        uit.push(`${naam}: ${na.laatste.soort} (${na.laatste.fout.toFixed(1)} ms, venster −${p.v.vroeg}/+${p.v.laat.toFixed(1)})`);
        assert.ok(verwacht.includes(na.laatste.soort), `${bron} ${naam}: ${na.laatste.soort} bij ${na.laatste.fout} ms`);
        if (naam === 'precies') assert.ok(Math.abs(na.laatste.fout) <= 0.5, `${bron} precies: fout ${na.laatste.fout}`);
        if (naam.startsWith('rand')) assert.ok(Math.abs(Math.abs(na.laatste.fout) - (naam.endsWith('vroeg') ? p.v.vroeg : p.v.laat)) <= 1, `${bron} ${naam}: fout ${na.laatste.fout}, venster ${JSON.stringify(p.v)}`);
        if (naam.startsWith('net')) assert.ok(Math.abs(na.laatste.fout) - (naam.endsWith('vroeg') ? p.v.vroeg : p.v.laat) <= 2, `${bron} ${naam}: fout ${na.laatste.fout}`);
      }
      console.log(`# ${bron}: ${uit.join('; ')}`);
      // het beeld van de laatste uitslag: de kleur van "te laat" rond de streep op het canvas
      const u = await sluitUitslag(page);
      assert.equal(u.treffers, 3);
      assert.equal(u.stats.bron, bron);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  });
}

test('nep-klok: de uitslag van een druk staat in het eerstvolgende beeld op het canvas', async () => {
  const { context, page, fouten } = await open();
  try {
    await start(page, { zaad: 2, moeilijk: 0.5 });
    const p = await plan(page, 'toets');
    await druk(page, Math.round(p.doelPerf), 'toets');
    // pixel naast de streep (spel-eenheden 150, 180) in de kleur van "precies"
    const kleur = await page.evaluate(() => {
      const c = MG.huidig.doek.canvas, s = c.width / 360;
      return [...c.getContext('2d').getImageData(Math.round(150 * s), Math.round(180 * s), 1, 1).data].slice(0, 3);
    });
    assert.deepEqual(kleur, [0x6f, 0xcf, 0x7f]);
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.querySelector('.mg-paneel button:nth-of-type(3)').click());   // Stoppen
    const u = await tot(page, () => window.__u);
    assert.equal(u.reden, 'gestopt');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

for (const [bron, zaden] of [['toets', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]], ['tik', [11, 12, 13, 14, 15, 16, 17, 18, 19, 20]]]) {
  test(`nep-klok: perfect wint 10 van 10 zaden met ${bron} (samen 20 van 20)`, async () => {
    const { context, page, fouten } = await open();
    try {
      const plek = await page.evaluate(() => null);
      let gewonnen = 0;
      for (const zaad of zaden) {
        await start(page, { zaad, moeilijk: 0.5 });
        const m = bron === 'tik' ? await veldMidden(page) : plek;
        for (;;) {
          const p = await plan(page, bron);
          await druk(page, Math.round(p.doelPerf), bron, m);
          if (p.ronde + 1 >= p.rondes) break;
        }
        const u = await sluitUitslag(page);
        assert.ok(u.gewonnen && u.s >= 0.95, `zaad ${zaad}: ${JSON.stringify({ s: u.s, t: u.treffers, r: u.reden })}`);
        gewonnen++;
      }
      assert.equal(gewonnen, zaden.length);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  });
}

test('nep-klok: niets doen verliest altijd', async () => {
  const { context, page, fouten } = await open();
  try {
    for (const zaad of [1, 2, 3]) {
      await start(page, { zaad, moeilijk: 0.5 });
      for (let i = 0; i < 40 && await page.evaluate(() => MG.huidig.fase) === 'spelen'; i++) await spoel(page, 1000);
      const u = await sluitUitslag(page);
      assert.ok(!u.gewonnen && u.reden === 'tijd' && u.s === 0, JSON.stringify(u));
    }
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('nep-klok: een tabwissel pauzeert; speltijd, klok en invoer staan stil en het veld is uit beeld', async () => {
  const { context, page, fouten } = await open();
  try {
    await start(page, { zaad: 5, moeilijk: 0.5 });
    await page.clock.runFor(700);
    const voor = await page.evaluate(() => ({ t: MG.huidig.speltijd(), sim: MG.huidig.sim.t }));
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    let st = await page.evaluate(() => ({ fase: MG.huidig.fase, zicht: getComputedStyle(document.querySelector('.mg-veld')).visibility }));
    assert.deepEqual(st, { fase: 'pauze', zicht: 'hidden' });
    await spoel(page, 5000);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: false, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.locator('.mg-overlay').focus();
    await page.keyboard.press('Space');                          // telt niet: pauze
    st = await page.evaluate(() => ({ fase: MG.huidig.fase, sim: MG.huidig.sim.t, n: MG.huidig.drukken.length, tik: OW.klok.tikken, bezig: MG.bezig }));
    assert.equal(st.fase, 'pauze', 'terug op het tabblad blijft het spel gepauzeerd tot Verder');
    assert.equal(st.sim, voor.sim, 'de speltijd stond stil');
    assert.equal(st.n, 0, 'invoer tijdens de pauze telt niet');
    assert.equal(st.bezig, true);
    // kern/klok.js tikt één keer bij het terugkomen op het tabblad (klok.verder), ook tijdens een spel; daarna is hij stil
    const tik0 = await page.evaluate(() => OW.klok.tikken);
    await page.locator('.mg-verder').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => MG.huidig.fase), 'verder');
    await page.keyboard.press('Space');                          // tijdens het aftellen: "Nog niet"
    assert.equal(await page.evaluate(() => document.querySelector('.mg-melding').textContent), 'Nog niet');
    await page.clock.runFor(1000 + 16);
    const na = await page.evaluate(() => ({ fase: MG.huidig.fase, t: MG.huidig.speltijd() }));
    assert.equal(na.fase, 'spelen');
    assert.ok(na.t - voor.t < 100, `de speltijd liep door tijdens de pauze: ${voor.t} → ${na.t}`);
    // de klok van de schil stond stil tijdens het spel en loopt daarna weer
    const tikSpel = await page.evaluate(() => OW.klok.tikken);
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.querySelector('.mg-paneel button:nth-of-type(3)').click());
    await tot(page, () => window.__u);
    assert.equal(tikSpel - tik0, 0, `de klok tikte ${tikSpel - tik0} keer tijdens het spel`);
    assert.ok(await page.evaluate(t => OW.klok.tikken > t && MG.bezig === false && !document.getElementById('pagina').inert, tikSpel));
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

// A2-5 (speeltest desktop): Escape en P hervatten de pauze, net als de knop Verder (met 1 s aftellen); de speltijd stond stil
test('nep-klok: Escape pauzeert en Escape gaat weer verder; P ook', async () => {
  const { context, page, fouten } = await open();
  try {
    await start(page, { zaad: 6, moeilijk: 0.5 });
    // de geluidsknop van de motor staat in de spelbalk (bleef weg zolang hij in een <template> werd gezet)
    assert.equal(await page.evaluate(() => document.querySelectorAll('.mg-balk [data-actie="geluid-wissel"]').length), 1, 'geluidsknop in de spelbalk');
    await page.clock.runFor(500);
    for (const toets of ['Escape', 'KeyP']) {
      await page.keyboard.press(toets);
      const voor = await page.evaluate(() => ({ fase: MG.huidig.fase, sim: MG.huidig.sim.t }));
      assert.equal(voor.fase, 'pauze', `${toets} pauzeert`);
      await spoel(page, 2000);
      await page.keyboard.press(toets);                          // de focus staat op Verder; ook dan werkt de toets
      assert.equal(await page.evaluate(() => MG.huidig.fase), 'verder', `${toets} in de pauze gaat verder`);
      await page.clock.runFor(1000 + 16);
      const na = await page.evaluate(() => ({ fase: MG.huidig.fase, sim: MG.huidig.sim.t, zicht: getComputedStyle(document.querySelector('.mg-veld')).visibility }));
      assert.equal(na.fase, 'spelen');
      assert.equal(na.zicht, 'visible');
      assert.ok(na.sim - voor.sim < 60, `de speltijd liep door in de pauze: ${voor.sim} → ${na.sim}`);
    }
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.querySelector('.mg-paneel button:nth-of-type(3)').click());
    await tot(page, () => window.__u);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

// A2-5 (speeltest mobiel): de terugknop tijdens een spel vraagt "Weglopen?" met Doorgaan als eerste keuze
test('nep-klok: terug tijdens het spel vraagt Weglopen?; Doorgaan speelt verder, Weglopen stopt', async () => {
  const { context, page, fouten } = await open();
  try {
    // zoals in het spel: je kwam via de router op deze pagina, dus er is een stap terug binnen het spel
    await page.evaluate(() => history.pushState({ pad: '/game/proef' }, '', '/game/proef'));
    await start(page, { zaad: 7, moeilijk: 0.5 });
    await page.clock.runFor(400);
    const voor = await page.evaluate(() => MG.huidig.sim.t);
    await page.evaluate(() => history.back());
    await tot(page, () => !!document.querySelector('.mg-doorgaan'));
    let st = await page.evaluate(() => ({ fase: MG.huidig.fase, focus: document.activeElement.className, kop: document.querySelector('.mg-paneel h3').textContent,
      eerste: document.querySelector('.mg-paneel .mg-rij button').className }));
    assert.equal(st.fase, 'pauze', 'het spel staat stil');
    assert.equal(st.kop, 'Weglopen?');
    assert.match(st.eerste, /mg-doorgaan/, 'Doorgaan is de eerste keuze');
    assert.match(st.focus, /mg-doorgaan/, 'en heeft de focus');
    await page.keyboard.press('Space');                          // telt niet als druk in het spel: de vraag staat open
    await page.keyboard.press('Enter');                          // Doorgaan
    assert.equal(await page.evaluate(() => MG.huidig.fase), 'verder');
    await page.clock.runFor(1000 + 16);
    st = await page.evaluate(() => ({ fase: MG.huidig.fase, sim: MG.huidig.sim.t, pad: location.pathname }));
    assert.equal(st.fase, 'spelen');
    assert.ok(st.sim - voor < 60, 'de speltijd stond stil');
    assert.equal(st.pad, '/game/proef', 'de pagina eronder bleef staan');
    await page.evaluate(() => history.back());
    await tot(page, () => !!document.querySelector('.mg-weglopen'));
    await page.evaluate(() => document.querySelector('.mg-weglopen').click());
    const u = await tot(page, () => window.__u);
    assert.equal(u.reden, 'gestopt');
    assert.equal(await page.evaluate(() => MG.bezig), false);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

// A2-5 (speeltest mobiel): één oordeel per uitslag; beslist de server, dan volgt de kop de server (niet de score)
test('nep-klok: de kop van het eindscherm volgt wat de server besloot', async () => {
  const { context, page, fouten } = await open();
  try {
    for (const gelukt of [true, false]) {
      await page.evaluate(g => {
        window.__u = null;
        MG.speel('proef', { zaad: 8, moeilijk: 0.5, naAfloop: () => Promise.resolve({ tekst: g ? 'Je buit: € 45.' : '', buit: g ? 4500 : 0, gelukt: g }) })
          .then(u => { window.__u = u; });
      }, gelukt);
      await tot(page, () => MG.huidig && MG.huidig.klaar && MG.huidig.fase === 'uitleg');
      await page.keyboard.press('Enter');
      for (let i = 0; i < 200 && await page.evaluate(() => MG.huidig.fase !== 'uitslag'); i++) await spoel(page, 1000);   // niets doen: score 0
      await tot(page, () => !document.querySelector('.mg-klaar').disabled);
      const e = await page.evaluate(() => ({ kop: document.querySelector('.mg-eind__titel').textContent, getal: document.querySelector('.mg-eind__getal').firstChild.textContent,
        tekst: document.querySelector('.mg-eind p').textContent, goed: document.querySelector('.mg-paneel').classList.contains('mg-eind--goed') }));
      assert.equal(e.kop, gelukt ? 'Gelukt' : 'Mislukt', JSON.stringify(e));
      assert.equal(e.goed, gelukt);
      assert.doesNotMatch(e.tekst, /Gelukt|Mislukt|ging mis/, 'de zin herhaalt of weerspreekt de kop niet');
      await page.locator('.mg-klaar').focus();
      await page.keyboard.press('Enter');
      await tot(page, () => window.__u);
    }
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

// A2-5 (speeltest mobiel, ernstigste punt): de speler draagt in de minigame de kleding uit de kast, zoals overal in het spel
test('nep-klok: een aangetrokken jas uit de kast staat ook in de minigame aan', async () => {
  const { context, page, fouten } = await open();
  try {
    await tot(page, () => !!(window.OW && OW.kleding && OW.Catalogus));
    const meet = async () => {
      await start(page, { zaad: 9, moeilijk: 0.5 });
      await page.clock.runFor(100);
      const r = await page.evaluate(() => {
        const k = OW.kleding.kleur('leer', 'cognac-leer').c, t = OW.Man.kleding.stof(null, { c: { c: k } });
        const doelen = [t.b, t.l, t.s, t.d].map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
        const c = MG.huidig.doek.canvas, sc = c.width / 360;
        const [x, y, b, h] = MG.stats.persoon.jij.rechthoek.map(v => Math.round(v * sc));
        const x0 = Math.max(0, x), y0 = Math.max(0, y);
        const d = c.getContext('2d').getImageData(x0, y0, Math.min(b, c.width - x0), Math.min(h, c.height - y0)).data;
        // pixels in een toon van de jas; `nieuw`: die er bij de vorige meting (zelfde zaad, zelfde beeld) nog niet zo waren.
        // De man staat op een donkere vloer en heeft een warme huid: een toon van de jas komt daar ook voor, dus tellen
        // we wat er door de jas bij komt, niet alleen wat er is.
        const vorig = window.__jasVorig, zo = new Uint8Array(d.length >> 2);
        let n = 0, nieuw = 0;
        for (let i = 0; i < d.length; i += 4) {
          for (const q of doelen) if (Math.abs(d[i] - q[0]) + Math.abs(d[i + 1] - q[1]) + Math.abs(d[i + 2] - q[2]) <= 30) { zo[i >> 2] = 1; n++; break; }
          if (zo[i >> 2] && vorig && vorig.length === zo.length && !vorig[i >> 2]) nieuw++;
        }
        window.__jasVorig = zo;
        return { n, nieuw };
      });
      await page.keyboard.press('Escape');
      await page.evaluate(() => document.querySelector('.mg-paneel button:nth-of-type(3)').click());
      await tot(page, () => window.__u);
      return r;
    };
    const zonder = await meet();
    // (de oranje werkjas van eerst bestaat niet meer in de catalogus: een vervallen stuk verdwijnt stil uit de kast)
    await page.evaluate(() => OW.kleding.zet({ aan: { jas: { id: 'leer', variant: 'cognac-leer' } }, toon: {} }));
    const met = await meet();
    console.log(`# kast in de minigame: cognac leren jas ${zonder.n} → ${met.n} pixels, ${met.nieuw} nieuw`);
    assert.ok(met.nieuw > 1000 && met.nieuw > zonder.n, `de jas staat aan in de minigame: ${zonder.n} → ${met.n} pixels, ${met.nieuw} nieuw`);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

// pixels van de testkleur (en zijn tinten) in de rechthoek van het personage
async function testkleurPixels(page) {
  return page.evaluate(id => {
    const t = OW.Man.kleding.stof(null, { c: { c: id } });
    const doelen = [t.b, t.l, t.s, t.r, t.d, id].map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
    const c = MG.huidig.doek.canvas, s = c.width / 360;
    const [x, y, b, h] = MG.stats.persoon.jij.rechthoek.map(v => Math.round(v * s));
    const x0 = Math.max(0, x), y0 = Math.max(0, y);
    const d = c.getContext('2d').getImageData(x0, y0, Math.min(b, c.width - x0), Math.min(h, c.height - y0)).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      for (const k of doelen) if (Math.abs(d[i] - k[0]) + Math.abs(d[i + 1] - k[1]) + Math.abs(d[i + 2] - k[2]) <= 24) { n++; break; }
    }
    return { n, totaal: d.length / 4 };
  }, TESTKLEUR);
}

test('nep-klok: het eigen personage in de testkleur, en tijdens het spelen wordt niets bijgebouwd', async () => {
  const { context, page, fouten } = await open();
  try {
    await page.evaluate(o => {
      window.__u = null;
      MG.speel('proef', o).then(u => { window.__u = u; });
    }, { zaad: 9, moeilijk: 0.5 });
    await tot(page, () => MG.huidig && MG.huidig.klaar);
    const sl = await page.evaluate(() => ({ jij: MG.huidig.persoon.sleutel, eigen: OW.Persoon.spec(S.profiel.char).sleutel,
      stats: MG.stats.persoon.jij.sleutel }));
    assert.equal(sl.jij, sl.eigen, 'de sprites zijn van het eigen personage');
    assert.equal(sl.stats, sl.eigen);
    // spionnen op alles wat een mens of laag bouwt, vóór Start
    await page.evaluate(() => {
      const P = OW.Persoon;
      window.__bouw = { n: 0, wat: [] };
      for (const f of ['sprites', 'spritesNu', 'beeld', 'beeldNu', 'naarCanvas', 'lijst', 'naarSvg', 'svg']) {
        if (typeof P[f] !== 'function') continue;
        const echt = P[f];
        // sprites: elke aanroep telt; de rest (tekenlijst, beeld, canvas) als hij uit de bundel mg komt
        P[f] = function () {
          if (/^sprites/.test(f) || /\/b\/mg\./.test(new Error().stack)) { window.__bouw.n++; window.__bouw.wat.push(f); }
          return echt.apply(this, arguments);
        };
      }
      window.__gebouwd = MG.stats.persoon.gebouwd;
      window.__lagen = MG.huidig.doek.lagenGemaakt;
    });
    await page.keyboard.press('Enter');
    await spoel(page, 2000);
    await page.clock.runFor(1000 + 32);
    for (;;) {
      const p = await plan(page, 'toets');
      await druk(page, Math.round(p.doelPerf), 'toets');
      if (p.ronde === 0) {
        const px = await testkleurPixels(page);
        console.log(`# personage: ${px.n} van ${px.totaal} pixels in de testkleur`);
        assert.ok(px.n >= 40, `te weinig pixels in de testkleur: ${px.n}`);
      }
      if (p.ronde + 1 >= p.rondes) break;
    }
    const st = await page.evaluate(() => ({ bouw: window.__bouw, gebouwd: MG.stats.persoon.gebouwd - window.__gebouwd,
      lagen: MG.huidig.doek.lagenGemaakt - window.__lagen, bij: MG.huidig.doek.bijgebouwd, mist: MG.stats.persoon.mist,
      tekeningen: MG.stats.persoon.tekeningen }));
    assert.deepEqual(st.bouw, { n: 0, wat: [] }, 'geen sprite, tekenlijst of beeld gebouwd tijdens het spelen');
    assert.equal(st.gebouwd, 0);
    assert.equal(st.lagen, 0);
    assert.equal(st.bij, 0);
    assert.equal(st.mist, 0);
    assert.ok(st.tekeningen > 40, 'het personage staat in elk beeld');
    const u = await sluitUitslag(page);
    assert.ok(u.gewonnen);

    // tegenproef: een ander personage heeft de testkleur niet
    await page.evaluate(p => { S.profiel.char = p; window.__u = null; MG.speel('proef', { zaad: 9 }).then(u => { window.__u = u; }); }, ANDERE_PERSOON);
    await tot(page, () => MG.huidig && MG.huidig.klaar && MG.stats.persoon.jij.rechthoek);
    await page.keyboard.press('Enter');
    await page.clock.runFor(200);
    const ander = await testkleurPixels(page);
    assert.ok(ander.n < 5, `een ander personage heeft ${ander.n} pixels in de testkleur`);
    assert.notEqual(await page.evaluate(() => MG.huidig.persoon.sleutel), sl.jij);
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.querySelector('.mg-paneel button:nth-of-type(2)').click());   // Overslaan
    const o = await tot(page, () => window.__u);
    assert.equal(o.overslaan, true);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('nep-klok: een klus met ticket; een te snel einde geeft 422 met de uitslag, MG.klus geeft die terug', async () => {
  const { context, page, fouten } = await open();
  try {
    const startA = await page.evaluate(() => OW.api.post('/api/klus/start', { klus: 'winkeldief' }));
    assert.equal(startA.spel, 'sneak');
    assert.ok(startA.minDuurMs > 0 && startA.ticket);
    await page.evaluate(s => {
      window.__k = null;
      MG.klus(s, { spel: 'proef' }).then(k => { window.__k = k; }, e => { window.__k = { fout: String(e) }; });
    }, startA);
    await tot(page, () => MG.huidig && MG.huidig.klaar);
    const st = await page.evaluate(() => ({ rondes: MG.huidig.st.rondes, makkelijk: MG.huidig.st.makkelijk, zaad: MG.huidig.zaad }));
    assert.equal(st.zaad, startA.zaad >>> 0, 'het zaad komt uit het ticket');
    assert.equal(st.rondes, startA.rondes, 'dezelfde stand als de server');
    await page.keyboard.press('Enter');
    await spoel(page, 2000);
    await page.clock.runFor(1000 + 32);
    for (;;) {
      const p = await plan(page, 'toets');
      await druk(page, Math.round(p.doelPerf), 'toets');
      if (p.ronde + 1 >= p.rondes) break;
    }
    // de server meet op zijn eigen klok: op de nep-klok is dit spel sneller dan kan
    await tot(page, () => MG.huidig && MG.huidig.fase === 'uitslag' && !document.querySelector('.mg-klaar').disabled);
    const tekst = await page.evaluate(() => document.querySelector('.mg-paneel p').textContent);
    await page.keyboard.press('Enter');
    const k = await tot(page, () => window.__k);
    assert.equal(k.code, 'te_snel', JSON.stringify(k));
    assert.ok(k.antwoord.uitslag && k.antwoord.uitslag.telt === 'te_snel', 'de uitslag zit in het 422-antwoord');
    assert.ok(k.u.ok && k.u.voorServer.treffers === st.rondes);
    assert.match(tekst, /sneller dan kan/);
    assert.equal(await page.evaluate(() => MG.bezig), false);
    // hetzelfde einde nog eens geeft dezelfde uitslag (het ticket is dicht)
    const nogEens = await page.evaluate(t => OW.api.post('/api/klus/einde', { ticket: t, s: 1, duur_ms: 1, treffers: 1, missers: 0 }), startA.ticket);
    assert.equal(nogEens.al, true);
    assert.deepEqual(fouten.filter(f => !/422/.test(f)), []);
  } finally { await context.close(); }
});

test('echte tijd, telefoonprofiel, processor 4 × vertraagd: beeldsnelheid en druk tot beeld (meting)', async () => {
  const { context, page, fouten } = await open({ nepklok: false, telefoon: true, cpu: 4 });
  try {
    await page.evaluate(() => {
      window.__u = null;
      // onafhankelijke meting: van de tik tot het beeld waarin hij verwerkt is (rAF erna, dan een taak: het beeld is gemaakt)
      window.__lat = [];
      MG.speel('proef', { zaad: 21, moeilijk: 0.5 }).then(u => { window.__u = u; });
    });
    await tot(page, () => MG.huidig && MG.huidig.klaar);
    await page.locator('.mg-start').tap();
    await tot(page, () => MG.huidig.fase === 'spelen', null, 10000);
    const plek = await veldMidden(page);
    await page.evaluate(() => {
      const h = MG.huidig;
      let gezien = 0;
      const kijk = () => {
        if (!MG.huidig) return;
        for (const d of h.drukken) {
          if (d.id > gezien && d.beeldVerwerkt != null && h.lus.frames >= d.beeldVerwerkt) {
            gezien = d.id;
            const ts = d.ts;
            setTimeout(() => window.__lat.push(performance.now() - ts), 0);
          }
        }
        requestAnimationFrame(kijk);
      };
      requestAnimationFrame(kijk);
    });
    // tikken om de 350 ms, 4 s lang: voor de tijd van tik tot beeld maakt het niet uit of ze raak zijn
    const tot0 = Date.now();
    while (Date.now() - tot0 < 4000 && await page.evaluate(() => !!MG.huidig && MG.huidig.fase === 'spelen')) {
      await page.touchscreen.tap(plek.x, plek.y);
      await slaap(350);
    }
    await page.evaluate(() => { window.__hand = MG.huidig.drukken.map(d => d.tsHandler - d.ts); });
    const u = await stopEcht(page);
    const lat = (await page.evaluate(() => window.__lat)).sort((a, b) => a - b);
    const hand = (await page.evaluate(() => window.__hand)).sort((a, b) => a - b);
    const med = lat[Math.floor(lat.length / 2)], p95 = lat[Math.min(lat.length - 1, Math.floor(lat.length * 0.95))];
    console.log(`# echte tijd, telefoon 390×844 DPR 3, CPU 4×: ${u.stats.fps} fps, frame p95 ${u.stats.frame_p95} ms over ` +
      `${u.stats.frames} beelden; doek ${u.stats.doek.breed}×${u.stats.doek.hoog} (dpr ${u.stats.doek.dpr}, ${u.stats.doekStappen} stap omlaag); ` +
      `druk tot beeld (raamwerk) mediaan ${u.stats.latentie_med} ms, p95 ${u.stats.latentie_p95} ms; ` +
      `druk tot de handler mediaan ${hand[Math.floor(hand.length / 2)].toFixed(1)} ms; druk tot beeld gemaakt (los gemeten) mediaan ${med.toFixed(1)} ms, p95 ${p95.toFixed(1)} ms over ${lat.length} tikken`);
    assert.ok(u.stats.fps > 0 && lat.length >= 3);
    assert.ok(u.stats.doek.breed * u.stats.doek.hoog <= 1.0e6, 'begrensde resolutie op een aanraakscherm');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

// na de meting: klaar of Stoppen (de stats gaan in beide gevallen mee)
async function stopEcht(page) {
  if (await page.evaluate(() => MG.huidig && MG.huidig.fase === 'spelen')) {
    await page.keyboard.press('Escape');
    await page.locator('.mg-paneel button:nth-of-type(3)').tap();
  } else {
    await tot(page, () => MG.huidig && MG.huidig.fase === 'uitslag', null, 30000);
    await page.locator('.mg-klaar').tap();
  }
  return tot(page, () => window.__u);
}
