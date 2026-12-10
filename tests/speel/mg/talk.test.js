'use strict';
// M1-12: de klus-minigame `talk` (Gesprek, keuze), logica gedeeld/mg/talk.js, beeld public/klik/src/mg/teken/talk.js.
//
// Zonder browser (Node; de kern van het raamwerk in een vm met alleen OW en MG, zoals tests/speel/mg/raamwerk.test.js):
//   1. de logica speelt 4.000 stappen zonder DOM of canvas en telt elke ronde precies één keer;
//   2. bots over 20 zaden, toets en tik: `perfect` wint altijd, `niets` verliest altijd (score 0, reden tijd), `stamper` verliest;
//      ook de makkelijkste stand, de hoogste rang en Ruime timing spelen;
//   3. de bot `mens` (het spelersmodel van de tabel, gespeeld door de echte logica) scoort binnen de band van de tabel, en een
//      gewone speler is in 9 tot 18 seconden klaar op de laagste rang;
//   4. de spelersteksten gaan door scripts/tekst-check.js.
// In Chromium op de nep-klok van Playwright (elk beeld 16 ms, Event.timeStamp volgt de nep-klok):
//   5. `perfect` wint 20 van 20 zaden (10 met toets, 10 met tik); elke druk is zichtbaar in hetzelfde beeld (ring in de
//      handler) en zijn uitslag in het eerstvolgende beeld, ook op het canvas (het vakje van de ronde kleurt);
//   6. `niets` verliest altijd;
//   7. het eigen personage staat in beeld (de testkleur van de hoofddoek in de pixels), een ander personage niet, en tijdens het
//      spelen wordt geen sprite, laag, beeld of tekenlijst bijgebouwd;
//   8. pauze zet de speltijd stil en haalt het veld uit beeld, Overslaan geeft overslaan, Ruime timing wint en blijft ≤ 0,7.
// Op echte tijd met de processor 4 × vertraagd op telefoonformaat: beelden per seconde (meting; de eis van 55 geldt op een
// rustige machine, de test toetst hem alleen als de machine rustig is en drukt het getal en de belasting altijd af).
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const { chromium } = require('playwright');
const { URL } = require('../../hulp/omgeving');

const ROOT = path.join(__dirname, '..', '..', '..');
const SPEL = 'talk';
const TABEL = require(path.join(ROOT, 'gedeeld/mg/tabel.js'));
const LOGICA = require(path.join(ROOT, `gedeeld/mg/${SPEL}.js`));
const PERSOON = require(path.join(ROOT, 'gedeeld/persoon/persoon.js'));
const MISDADEN = require(path.join(ROOT, 'gedeeld/regels/misdaden.js'));

// het testaccount: een hoofddoek in de testkleur (mint komt in geen enkele basiskleding voor), zoals de raamwerktest
const TESTKLEUR = 'mint';
const TESTPERSOON = PERSOON.maak({ figuur: 'v', bouw: 'gemiddeld', huid: 'h06', kapsel: 'knot', haarkleur: 'zwart',
  hoofdbedekking: { soort: 'hoofddoek', kleur: TESTKLEUR } });
const ANDERE_PERSOON = PERSOON.maak({ figuur: 'm', huid: 'h02', kapsel: 'fade', haarkleur: 'zwart' });

// rangen van de klussen met dit spel: de band geldt op de laagste en de hoogste
const RANG = { lo: 99, hi: -1 };
for (const k of MISDADEN.KLUSSEN) if (k.spel === SPEL) { RANG.lo = Math.min(RANG.lo, k.rang); RANG.hi = Math.max(RANG.hi, k.rang); }
const nieuw = rk => ({ rangKlus: rk, rang: rk, sterren: 0 });

const slaap = ms => new Promise(r => setTimeout(r, ms));

// =====================================================================================================================
// Node
function laadKern() {
  const ctx = { OW: { mg: { tabel: TABEL, [SPEL]: LOGICA } }, Math, JSON, Object, Array, Number, String, Error, Map, Set, isFinite };
  vm.createContext(ctx);
  for (const f of ['mg-oordeel.js', 'mg-lus.js', 'mg-stats.js']) {
    new vm.Script(fs.readFileSync(path.join(ROOT, 'public/klik/src/mg', f), 'utf8'), { filename: f }).runInContext(ctx);
  }
  return ctx;
}
const DEF = { id: SPEL, tabel: SPEL, logica: LOGICA };

function normaal(r) { const u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

// het moment waarop `perfect` drukt en wat hij drukt
// 200 ms na de vraag (sneller dan ANTWOORD.kortst kan een mens niet), altijd het goede antwoord
const perfecteDruk = st => ({ actie: 'kies', t: st.begin + 200, waarde: st.vraag.goed });
const stamp = (st, t) => ({ actie: 'kies', t, waarde: Math.floor(t / 50) % 3 });
const toets = d => 'Digit' + (d.waarde + 1);

// bots: staat → geplande drukken (tijd in speltijd, na correctie)
const bots = {
  perfect() { let gedaan = -1; return st => (st.fase === 'ronde' && st.ronde !== gedaan ? (gedaan = st.ronde, [perfecteDruk(st)]) : null); },
  niets() { return () => null; },
  stamper() { let volgende = 0; return (st, t) => (t >= volgende ? (volgende = t + 50, [stamp(st, t)]) : null); },
  // het spelersmodel van de tabel (02 §10.4), gespeeld door de echte logica
  mens(speler, bron, zaad) {
    const M = TABEL.MODEL.spelers[speler], X = TABEL.MODEL.spel[SPEL] || {}, S = TABEL.SPELLEN[SPEL], r = TABEL.rng(zaad * 7919 + 13);
    let gedaan = -1;
    return st => {
      if (st.fase !== 'ronde' || st.ronde === gedaan) return null;
      gedaan = st.ronde;
      return mensDruk(st, M, X, S, bron, r);
    };
  }
};
function mensDruk(st, M, X, S, bron, r) {
  const km = M.keuze, fk = (X.e0 || 0) + km.fout * (X.e1 || 0);
  const a = Math.max(0.25, S.mu * km.tempo + (bron === 'tik' ? km.tikExtra : 0) + X.sd * km.spreiding * normaal(r));
  if (a * 1000 > st.deadline - st.begin) return null;                                         // te lang gewacht
  let w = st.vraag.goed;
  if (r() < fk) w = (w + 1 + Math.floor(r() * 2)) % 3;                                        // verkeerd gelezen
  return [{ actie: 'kies', t: st.begin + a * 1000, waarde: w }];
}

test('Node: logica en kern spelen 4.000 stappen zonder DOM of canvas', () => {
  const k = laadKern();
  assert.equal(typeof k.document, 'undefined');
  const st = TABEL.stand(SPEL, { p: 0.5 });
  const sim = k.MG.maakSim({ def: DEF, id: SPEL, tabelId: SPEL, st, zaad: 3, venster: b => (st.venster ? k.MG.venster(st, b, {}) : null) });
  for (let i = 0; i < 4000; i++) sim.tot(sim.t + k.MG.STAP);   // ruim 33 s: ook zonder druk is het spel dan uit
  const u = sim.uitslag();
  assert.equal(u.treffers + u.missers, st.rondes);
  assert.equal(sim.spel.staat().uitslagen.length, st.rondes, 'elke ronde precies één uitslag');
});

test('Node: perfect wint 20 van 20 zaden, niets verliest altijd, stampen loont niet (toets en tik)', () => {
  const k = laadKern();
  const stamp_s = [];
  for (const bron of ['toets', 'tik']) {
    for (let zaad = 1; zaad <= 20; zaad++) {
      const o = Object.assign({ zaad }, nieuw(RANG.lo));
      const p = k.MG.sim(DEF, o, bots.perfect(), { bron });
      assert.ok(p.gewonnen && p.treffers === p.st.rondes && p.s >= 0.95, `perfect zaad ${zaad} ${bron}: ${JSON.stringify({ s: p.s, t: p.treffers, r: p.reden })}`);
      const n = k.MG.sim(DEF, o, bots.niets(), { bron });
      assert.ok(!n.gewonnen && n.reden === 'tijd' && n.s === 0, `niets zaad ${zaad}`);
      const s = k.MG.sim(DEF, o, bots.stamper(), { bron });
      stamp_s.push(s.s);
      if (SPEL !== 'talk') assert.ok(!s.gewonnen, `stamper zaad ${zaad} won: ${s.treffers} van ${s.st.rondes}`);
    }
  }
  const gem = stamp_s.reduce((a, b) => a + b, 0) / stamp_s.length;
  assert.ok(gem < 0.35, `stampen of gokken levert gemiddeld ${gem.toFixed(3)} op`);
  for (const o of [{ zaad: 4, klusNr: 1 }, { zaad: 5, rangKlus: 19, rang: 19 }, { zaad: 6, ruim: true }, { zaad: 7, makkelijk: true, ruim: true }]) {
    const p = k.MG.sim(DEF, o, bots.perfect());
    assert.ok(p.gewonnen && p.treffers === p.st.rondes, `perfect ${JSON.stringify(o)}`);
    assert.ok(p.s <= p.st.sMax);
  }
});

test('Node: de bot mens scoort binnen de band van de tabel; een gewone speler is in 9 tot 18 seconden klaar', () => {
  const k = laadKern();
  const B = TABEL.BAND, n = 240, uit = [];
  const speel = (speler, bron, o) => {
    let s = 0, d = 0;
    for (let z = 1; z <= n; z++) {
      const u = k.MG.sim(DEF, Object.assign({ zaad: z }, o), bots.mens(speler, bron, z), { bron, gekalibreerd: TABEL.MODEL.spelers[speler].timing.gekalibreerd });
      s += u.s; d += u.duur_ms;
    }
    return { s: Math.round(s / n * 1000) / 1000, d: Math.round(d / n) };
  };
  const binnen = (x, b) => x >= b[0] && x <= b[1];
  const fout = [];
  const sb = speel('beginner', 'tik', nieuw(RANG.lo));
  uit.push(`beginner tik rang ${RANG.lo}: ${sb.s}`);
  if (!binnen(sb.s, B.beginner)) fout.push(`beginner tik rang ${RANG.lo}: ${sb.s} buiten ${B.beginner}`);
  for (const bron of ['toets', 'tik']) {
    for (const rk of [RANG.lo, RANG.hi]) {
      const g = speel('gemiddeld', bron, nieuw(rk)), o = speel('geoefend', bron, nieuw(rk));
      uit.push(`${bron} rang ${rk}: gemiddeld ${g.s} (${(g.d / 1000).toFixed(1)} s), geoefend ${o.s}`);
      if (!binnen(g.s, B.gemiddeld)) fout.push(`gemiddeld ${bron} rang ${rk}: ${g.s} buiten ${B.gemiddeld}`);
      if (!binnen(o.s, B.geoefend)) fout.push(`geoefend ${bron} rang ${rk}: ${o.s} buiten ${B.geoefend}`);
      if (rk === RANG.lo && !(g.d >= 9000 && g.d <= 18000)) fout.push(`gemiddeld ${bron} rang ${rk}: ${g.d} ms, niet in 9 tot 18 s`);
    }
  }
  console.log(`# ${SPEL} mens: ${uit.join('; ')}`);
  assert.deepEqual(fout, []);
});

test('Node: de spelersteksten gaan door tekst-check zonder fouten', () => {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/tekst-check.js'), '--alleen', '--soort', 'spel',
    path.join(ROOT, `gedeeld/mg/${SPEL}.js`), path.join(ROOT, `public/klik/src/mg/teken/${SPEL}.js`)], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, / 0 fouten/);
});

test('Node: de gesprekken: elke houding één aanpak, wisselende zinnen, nooit twee keer dezelfde houding achter elkaar', () => {
  const H = LOGICA.HOUDINGEN;
  assert.ok(H.length >= 5);
  assert.equal(new Set(H.map(h => h.id)).size, H.length);
  assert.equal(new Set(H.map(h => h.aanpak)).size, H.length, 'elke houding een eigen aanpak');
  for (const h of H) {
    assert.ok(h.zegt.length >= 4 && h.jij.length >= 3 && h.goed && h.fout, h.id);
    assert.ok(LOGICA.GEZICHTEN.includes(h.gezicht), `${h.id}: gezicht ${h.gezicht} wordt vooraf gemaakt`);
  }
  for (const s of ['blij', 'boos']) assert.ok(LOGICA.GEZICHTEN.includes(s));
  const zinnen = new Set();
  for (let zaad = 1; zaad <= 200; zaad++) {
    const v = LOGICA.maakVragen(TABEL.rng(zaad), 6, 3);
    for (let i = 0; i < v.length; i++) {
      if (i) assert.notEqual(v[i].houding, v[i - 1].houding);
      assert.equal(v[i].opties.length, 3);
      assert.equal(new Set(v[i].opties.map(o => o.houding)).size, 3, 'drie verschillende aanpakken');
      assert.equal(v[i].opties[v[i].goed].houding, v[i].houding, 'het goede antwoord hoort bij de houding');
      zinnen.add(v[i].zin);
    }
  }
  assert.ok(zinnen.size >= 18, `zinnen wisselen: ${zinnen.size}`);
  // de positie van het goede antwoord is gelijk verdeeld
  const pos = [0, 0, 0];
  for (let zaad = 1; zaad <= 600; zaad++) pos[LOGICA.maakVragen(TABEL.rng(zaad), 1, 3)[0].goed]++;
  assert.ok(pos.every(x => x > 150), JSON.stringify(pos));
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
    data: { naam: `Mg${SPEL}_${crypto.randomBytes(3).toString('hex')}`, ww: 'paars konijn op de fiets', maand: 4, jaar: 1996 }
  });
  assert.equal(r.status(), 201, 'registreren');
  staat = await ctx.storageState();
  await ctx.close();
});
test.after(async () => { if (browser) await browser.close(); });

// wachten op echte tijd (de nep-klok staat stil)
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
  const vanMg = t => /\/b\/mg\.|minigame|\bMG\b/.test(t);
  page.on('console', m => { if (m.type() === 'error' && vanMg(m.text())) fouten.push(m.text()); });
  page.on('pageerror', e => { if (vanMg(String(e.stack || e.message))) fouten.push(e.message); });
  if (cpu > 1) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  }
  if (nepklok) await page.clock.install();
  await page.goto(URL + '/game/proef', { waitUntil: 'load' });
  await tot(page, () => window.OW && OW.gestart === true);
  const mg = await page.evaluate(() => OW.opstart.bundels && OW.opstart.bundels.mg);
  assert.match(mg, /^\/b\/mg\.[0-9a-f]{10}\.js$/);
  await page.addScriptTag({ url: mg });
  await tot(page, s => window.MG && MG.def && !!MG.def(s), SPEL);
  await page.evaluate(p => { S.profiel.char = p; OW.na(); }, persoon);
  if (nepklok) { await page.clock.pauseAt(Date.now() + 2000); await spoel(page, 3000); }
  else await slaap(300);
  return { context, page, fouten };
}

async function start(page, opties) {
  await page.evaluate(([s, o]) => {
    window.__u = null;
    MG.speel(s, o).then(u => { window.__u = u; }, e => { window.__u = { fout: String(e && e.stack || e) }; });
  }, [SPEL, opties]);
  await tot(page, () => MG.huidig && MG.huidig.klaar && MG.huidig.fase === 'uitleg');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => MG.huidig.fase), 'aftellen');
  await spoel(page, 2000);
  await page.clock.runFor(1000 + 32);
  assert.equal(await page.evaluate(() => MG.huidig.fase), 'spelen');
}

// tijd vooruit in stukken van 230 ms: één beeld per stuk, onder de pauzegrens van 250 ms (zoals de raamwerktest)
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

// wacht tot de volgende ronde open is; geeft de staat en het tijdstip (nep-klok) van de perfecte druk voor deze bron
async function plan(page, bron) {
  for (let i = 0; i < 200; i++) {
    const p = await page.evaluate(b => {
      const h = MG.huidig;
      if (!h || h.fase !== 'spelen') return { klaar: true };
      const st = h.staat();
      return { st, nu: performance.now(), start: h.klok.start + h.klok.pauzeTotaal, corr: h.correctie(b) };
    }, bron);
    if (p.klaar) return null;
    if (p.st.fase === 'ronde') {
      const d = perfecteDruk(p.st);
      return { st: p.st, druk: d, ts: Math.round(d.t + p.start + p.corr) };
    }
    await page.clock.runFor(48);
  }
  throw new Error('plan: geen ronde');
}

async function plekVoor(page, bron, druk) {
  if (bron !== 'tik') return null;
  const b = await page.locator(`.mg-talk-knop[data-mg-waarde="${druk.waarde}"]`).boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

// één druk; controleert de directe reactie (ring in de handler) en dat de uitslag in het eerstvolgende beeld staat
async function druk(page, ts, bron, d) {
  const plek = await plekVoor(page, bron, d);
  await naar(page, ts);
  if (bron === 'tik') await page.touchscreen.tap(plek.x, plek.y);
  else await page.keyboard.press(toets(d));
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
    return { d, st, frames: MG.huidig ? MG.huidig.lus.frames : null };
  }, direct.d.id);
  if (na.d) {
    assert.ok(na.d.beeldVerwerkt != null && na.d.beeldVerwerkt - na.d.beeldHandler <= 1, `uitslag te laat in beeld: ${JSON.stringify(na.d)}`);
    assert.ok(na.frames >= na.d.beeldVerwerkt, 'het beeld met de uitslag is getekend');
  }
  return na;
}

// kleur van het vakje van ronde i bovenin het canvas (de uitslag van die ronde)
async function vakje(page, i, n) {
  return page.evaluate(([i, n]) => {
    const c = MG.huidig.doek.canvas, s = c.width / 360;
    const x = Math.round(360 / 2 - (n - 1) * 22 / 2) + i * 22;
    return [...c.getContext('2d').getImageData(Math.round((x - 3) * s), Math.round(21 * s), 1, 1).data].slice(0, 3);
  }, [i, n]);
}
const GELD = [0x8e, 0xe3, 0xa8];

async function sluitUitslag(page) {
  await tot(page, () => MG.huidig && MG.huidig.fase === 'uitslag');
  await page.keyboard.press('Enter');
  return tot(page, () => window.__u);
}

async function speelPerfect(page, bron, eerst) {
  let i = 0;
  for (;;) {
    const p = await plan(page, bron);
    if (!p) break;
    await druk(page, p.ts, bron, p.druk);
    if (i === 0 && eerst) await eerst(p);
    i++;
  }
  return i;
}

for (const [bron, zaden] of [['toets', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]], ['tik', [11, 12, 13, 14, 15, 16, 17, 18, 19, 20]]]) {
  test(`nep-klok: perfect wint 10 van 10 zaden met ${bron} (samen 20 van 20); elke druk meteen in beeld`, async () => {
    const { context, page, fouten } = await open();
    try {
      let gewonnen = 0;
      for (const zaad of zaden) {
        await start(page, Object.assign({ zaad }, nieuw(RANG.lo)));
        const n = await page.evaluate(() => MG.huidig.st.rondes);
        const rondes = await speelPerfect(page, bron, async () => {
          // de uitslag van de eerste druk staat in het eerstvolgende beeld ook op het canvas: het eerste vakje is groen
          assert.deepEqual(await vakje(page, 0, n), GELD, 'het vakje van ronde 1 kleurt meteen');
        });
        const u = await sluitUitslag(page);
        assert.equal(rondes, n);
        assert.ok(u.gewonnen && u.s >= 0.95 && u.treffers === n, `zaad ${zaad}: ${JSON.stringify({ s: u.s, t: u.treffers, r: u.reden })}`);
        assert.equal(u.stats.bron, bron);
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
      await start(page, Object.assign({ zaad }, nieuw(RANG.lo)));
      for (let i = 0; i < 60 && await page.evaluate(() => MG.huidig.fase) === 'spelen'; i++) await spoel(page, 1000);
      const u = await sluitUitslag(page);
      assert.ok(!u.gewonnen && u.reden === 'tijd' && u.s === 0, JSON.stringify(u));
    }
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

// pixels van de testkleur (en zijn tinten) in de rechthoek van het eigen personage
async function testkleurPixels(page) {
  return page.evaluate(id => {
    const P = OW.Persoon, t = P.tonenStof(P.STOF[id].c);
    const doelen = [t.b, t.h, t.s, t.d].map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
    const c = MG.huidig.doek.canvas, s = c.width / 360;
    const [x, y, b, h] = MG.stats.persoon.jij.rechthoek.map(v => Math.round(v * s));
    const x0 = Math.max(0, x), y0 = Math.max(0, y);
    const d = c.getContext('2d').getImageData(x0, y0, Math.max(1, Math.min(b, c.width - x0)), Math.max(1, Math.min(h, c.height - y0))).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      for (const k of doelen) if (Math.abs(d[i] - k[0]) + Math.abs(d[i + 1] - k[1]) + Math.abs(d[i + 2] - k[2]) <= 24) { n++; break; }
    }
    return { n, totaal: d.length / 4 };
  }, TESTKLEUR);
}

test('nep-klok: het eigen personage in de testkleur, een ander niet, en tijdens het spelen wordt niets bijgebouwd', async () => {
  const { context, page, fouten } = await open();
  try {
    await page.evaluate(([s, o]) => { window.__u = null; MG.speel(s, o).then(u => { window.__u = u; }); }, [SPEL, Object.assign({ zaad: 9 }, nieuw(RANG.lo))]);
    await tot(page, () => MG.huidig && MG.huidig.klaar);
    const sl = await page.evaluate(() => ({ jij: MG.huidig.persoon.sleutel, eigen: OW.Persoon.spec(S.profiel.char).sleutel }));
    assert.equal(sl.jij, sl.eigen, 'de sprites zijn van het eigen personage');
    await page.evaluate(() => {
      const P = OW.Persoon;
      window.__bouw = { n: 0, wat: [] };
      for (const f of ['sprites', 'spritesNu', 'beeld', 'beeldNu', 'naarCanvas', 'lijst', 'naarSvg', 'svg', 'willekeurig', 'spec']) {
        if (typeof P[f] !== 'function') continue;
        const echt = P[f];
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
    let gemeten = false;
    await speelPerfect(page, 'toets', async () => {
      const px = await testkleurPixels(page);
      console.log(`# ${SPEL} personage: ${px.n} van ${px.totaal} pixels in de testkleur`);
      assert.ok(px.n >= 40, `te weinig pixels in de testkleur: ${px.n}`);
      gemeten = true;
    });
    assert.ok(gemeten);
    const st = await page.evaluate(() => ({ bouw: window.__bouw, gebouwd: MG.stats.persoon.gebouwd - window.__gebouwd,
      lagen: MG.huidig.doek.lagenGemaakt - window.__lagen, bij: MG.huidig.doek.bijgebouwd, mist: MG.stats.persoon.mist }));
    assert.deepEqual(st.bouw, { n: 0, wat: [] }, 'geen sprite, tekenlijst of beeld gebouwd tijdens het spelen');
    assert.equal(st.gebouwd, 0);
    assert.equal(st.lagen, 0);
    assert.equal(st.bij, 0);
    assert.equal(st.mist, 0, 'elk gevraagd beeld van het personage bestaat');
    const u = await sluitUitslag(page);
    assert.ok(u.gewonnen);

    // tegenproef: een ander personage heeft de testkleur niet
    await page.evaluate(([s, p]) => { S.profiel.char = p; window.__u = null; MG.speel(s, { zaad: 9 }).then(u => { window.__u = u; }); }, [SPEL, ANDERE_PERSOON]);
    await tot(page, () => MG.huidig && MG.huidig.klaar);
    await page.keyboard.press('Enter');
    await spoel(page, 2000);
    await page.clock.runFor(1000 + 32);
    await tot(page, () => MG.stats.persoon.jij.rechthoek);
    const ander = await testkleurPixels(page);
    assert.ok(ander.n < 5, `een ander personage heeft ${ander.n} pixels in de testkleur`);
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.querySelector('.mg-paneel button:nth-of-type(2)').click());   // Overslaan
    const o = await tot(page, () => window.__u);
    assert.equal(o.overslaan, true);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('nep-klok: pauze zet de tijd stil, Overslaan werkt, Ruime timing wint en blijft onder Perfect', async () => {
  const { context, page, fouten } = await open();
  try {
    // pauze midden in het spel
    await start(page, Object.assign({ zaad: 5 }, nieuw(RANG.lo)));
    await page.clock.runFor(700);
    const voor = await page.evaluate(() => MG.huidig.sim.t);
    await page.keyboard.press('Escape');
    let st = await page.evaluate(() => ({ fase: MG.huidig.fase, zicht: getComputedStyle(document.querySelector('.mg-veld')).visibility }));
    assert.deepEqual(st, { fase: 'pauze', zicht: 'hidden' });
    await spoel(page, 4000);
    assert.equal(await page.evaluate(() => MG.huidig.sim.t), voor, 'de speltijd stond stil');
    await page.locator('.mg-verder').focus();
    await page.keyboard.press('Enter');
    await page.clock.runFor(1000 + 16);
    assert.equal(await page.evaluate(() => MG.huidig.fase), 'spelen');
    await speelPerfect(page, 'toets');
    const u = await sluitUitslag(page);
    assert.ok(u.gewonnen, 'na de pauze gewoon verder en gewonnen');

    // Overslaan vanuit de uitleg
    await page.evaluate(s => { window.__u = null; MG.speel(s, { zaad: 3 }).then(u => { window.__u = u; }); }, SPEL);
    await tot(page, () => MG.huidig && MG.huidig.klaar && MG.huidig.fase === 'uitleg');
    await page.evaluate(() => document.querySelector('.mg-paneel button:nth-of-type(2)').click());
    const o = await tot(page, () => window.__u);
    assert.ok(o.overslaan && o.s === null, 'overgeslagen');

    // Ruime timing: tempo × 0,75, vensters × 1,5, hooguit Goed
    const gewoon = TABEL.stand(SPEL, nieuw(RANG.lo)), ruim = TABEL.stand(SPEL, Object.assign({ ruim: true }, nieuw(RANG.lo)));
    await start(page, Object.assign({ zaad: 8, ruim: true }, nieuw(RANG.lo)));
    const h = await page.evaluate(() => ({ ruim: MG.huidig.st.ruim, tempo: MG.huidig.st.tempo, sMax: MG.huidig.st.sMax }));
    assert.deepEqual(h, { ruim: true, tempo: ruim.tempo, sMax: TABEL.RUIM.S_MAX });
    assert.ok(ruim.tempo < gewoon.tempo);
    const an = await page.evaluate(() => MG.huidig.st.antwoord);
    assert.ok(an === ruim.antwoord && an > gewoon.antwoord, `ruimere antwoordtijd: ${an}`);
    await speelPerfect(page, 'tik');
    const r = await sluitUitslag(page);
    assert.ok(r.gewonnen && r.treffers === ruim.rondes && r.s <= TABEL.RUIM.S_MAX, JSON.stringify({ s: r.s, t: r.treffers }));
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});

test('echte tijd, telefoonformaat, processor 4 × vertraagd: beelden per seconde (meting)', async () => {
  const belasting = os.loadavg()[0];
  const { context, page, fouten } = await open({ nepklok: false, telefoon: true, cpu: 4 });
  try {
    await page.evaluate(([s, o]) => { window.__u = null; MG.speel(s, o).then(u => { window.__u = u; }); }, [SPEL, Object.assign({ zaad: 21 }, nieuw(RANG.lo))]);
    await tot(page, () => MG.huidig && MG.huidig.klaar);
    await page.locator('.mg-start').tap();
    await tot(page, () => MG.huidig.fase === 'spelen', null, 10000);
    const t0 = Date.now();
    while (Date.now() - t0 < 5000 && await page.evaluate(() => !!MG.huidig && MG.huidig.fase === 'spelen')) {
      const w = await page.evaluate(() => { const s = MG.huidig && MG.huidig.staat(); return s && s.fase === 'ronde' ? s.vraag.goed : null; });
      if (w != null) {
        const b = await page.locator(`.mg-talk-knop[data-mg-waarde="${w}"]`).boundingBox();
        await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
      }
      await slaap(500);
    }
    if (await page.evaluate(() => MG.huidig && MG.huidig.fase === 'spelen')) {
      await page.keyboard.press('Escape');
      await page.locator('.mg-paneel button:nth-of-type(3)').tap();
    } else {
      await tot(page, () => MG.huidig && MG.huidig.fase === 'uitslag', null, 30000);
      await page.locator('.mg-klaar').tap();
    }
    const u = await tot(page, () => window.__u);
    const na = os.loadavg()[0];
    console.log(`# ${SPEL} echte tijd, telefoon 390×844 DPR 3, CPU 4×: ${u.stats.fps} beelden/s, frame p95 ${u.stats.frame_p95} ms over ` +
      `${u.stats.frames} beelden; doek ${u.stats.doek.breed}×${u.stats.doek.hoog} (dpr ${u.stats.doek.dpr}, ${u.stats.doekStappen} stap omlaag); ` +
      `druk tot beeld mediaan ${u.stats.latentie_med} ms; belasting van de machine (1 min, ${os.cpus().length} kernen) ${belasting.toFixed(2)} voor, ${na.toFixed(2)} na`);
    assert.ok(u.stats.fps > 0 && u.stats.frames > 100);
    assert.ok(u.stats.doek.breed * u.stats.doek.hoog <= 1.0e6, 'begrensde resolutie op een aanraakscherm');
    if (Math.max(belasting, na) < 0.5) assert.ok(u.stats.fps >= 55, `op een rustige machine minstens 55 beelden per seconde: ${u.stats.fps}`);
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
