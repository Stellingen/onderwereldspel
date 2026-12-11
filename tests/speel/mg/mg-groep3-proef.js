'use strict';
// Gedeelde proeven voor de klus-minigames follow, safe, check en memory (M2-MG groep 3). Geen testbestand zelf.
// proeven(spel, o) zet met node:test dezelfde reeks neer voor elk spel:
// Node (vm met alleen OW en MG, geen document):
//   1. `perfect` wint 20 van 20 zaden (toets en tik), nooit sneller dan de minimale speelduur van de server; `niets`
//      verliest altijd (score 0, reden tijd); `stamper` (ramt elke 50 ms) wint nooit; blind gokken haalt gemiddeld minder
//      dan o.gokMax; ook de makkelijkste stand, rang 19 en Ruime timing (≤ 0,7);
//   2. de bot `mens` (spelersmodel van de tabel) scoort binnen de band van de tabel op de laagste en hoogste rang van de
//      klussen met dit spel, en een gewone speler is op elke rang van die klussen in 9 tot 18 s klaar;
//   3. de spelersteksten gaan door scripts/tekst-check.js zonder fouten.
// Chromium op de nep-klok (elk beeld 16 ms):
//   4. `perfect` wint 5 zaden met toetsen en 5 met tikken; elke druk zichtbaar in dezelfde handler en de uitslag in het
//      eerstvolgende beeld; `niets` verliest;
//   5. je eigen personage staat in beeld (testkleur), een ander personage niet; tijdens het spelen wordt niets bijgebouwd;
//   6. pauze zet de tijd stil, Overslaan werkt, Ruime timing wint en blijft onder Perfect.
// Echte tijd, telefoonprofiel, processor 4 × vertraagd: beeldsnelheid (meting; de eis geldt op een rustige machine).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const H = require('./mg-klus-hulp');
const BOTS = require('./mg-groep3-bots');
const MISDADEN = require(path.join(H.ROOT, 'gedeeld/regels/misdaden.js'));
const nu = page => page.evaluate(() => performance.now());

function rangen(spel) {
  const r = MISDADEN.KLUSSEN.filter(k => k.spel === spel).map(k => k.rang).sort((a, b) => a - b);
  return r.length ? r : [0, 19];
}

function proeven(spel, o) {
  o = o || {};
  const LOGICA = require(path.join(H.ROOT, 'gedeeld/mg', spel + '.js'));
  const DEF = { id: spel, tabel: spel, logica: LOGICA };
  const B = BOTS[spel];
  const R = rangen(spel), LO = R[0], HI = R[R.length - 1];
  const nieuw = rk => ({ rangKlus: rk, rang: rk, sterren: 0 });

  test(`${spel} Node: perfect wint altijd en nooit te snel, niets verliest, rammen en gokken lonen niet`, () => {
    const k = H.laadKern([spel]);
    for (const bron of ['toets', 'tik']) {
      for (let zaad = 1; zaad <= 20; zaad++) {
        const opt = Object.assign({ zaad }, nieuw(LO));
        const p = k.MG.sim(DEF, opt, B.perfect(), { bron });
        assert.ok(p.gewonnen && p.treffers === p.st.rondes && p.s >= 0.95, `perfect zaad ${zaad} ${bron}: ${JSON.stringify({ s: p.s, t: p.treffers, r: p.reden })}`);
        assert.ok(p.duur_ms >= p.st.minDuurMs, `perfect zaad ${zaad} is sneller dan de server toelaat: ${p.duur_ms} < ${p.st.minDuurMs}`);
        const n = k.MG.sim(DEF, opt, B.niets(), { bron });
        assert.ok(!n.gewonnen && n.reden === 'tijd' && n.s === 0, `niets zaad ${zaad}: ${JSON.stringify({ s: n.s, r: n.reden })}`);
      }
    }
    let stamp = 0, gok = 0, gokWint = 0;
    for (let zaad = 1; zaad <= 40; zaad++) {
      const s = k.MG.sim(DEF, Object.assign({ zaad }, nieuw(LO)), B.stamper(), {});
      assert.ok(!s.gewonnen, `rammen won bij zaad ${zaad}: ${s.treffers} van ${s.st.rondes}`);
      stamp += s.s;
      if (B.gokker) { const g = k.MG.sim(DEF, Object.assign({ zaad }, nieuw(LO)), B.gokker(), {}); gok += g.s; if (g.gewonnen) gokWint++; }
    }
    console.log(`# ${spel}: rammen gemiddeld s ${(stamp / 40).toFixed(3)}` + (B.gokker ? `, blind gokken ${(gok / 40).toFixed(3)} (${gokWint} van 40 gewonnen)` : ''));
    assert.ok(stamp / 40 < 0.1, `rammen levert gemiddeld ${stamp / 40} op`);
    if (B.gokker) assert.ok(gok / 40 < (o.gokMax || 0.3), `blind gokken levert gemiddeld ${(gok / 40).toFixed(3)} op`);
    for (const x of [{ zaad: 4, klusNr: 1 }, { zaad: 5, rangKlus: 19, rang: 19 }, { zaad: 6, ruim: true }, { zaad: 7, makkelijk: true, ruim: true }]) {
      const p = k.MG.sim(DEF, x, B.perfect());
      assert.ok(p.gewonnen && p.treffers === p.st.rondes, `perfect ${JSON.stringify(x)}`);
      assert.ok(p.s <= p.st.sMax && p.duur_ms >= p.st.minDuurMs, `perfect ${JSON.stringify(x)}: s ${p.s}, ${p.duur_ms} ms`);
    }
  });

  test(`${spel} Node: de bot mens scoort binnen de band; een gewone speler is op elke rang van de klussen in 9 tot 18 s klaar`, () => {
    const k = H.laadKern([spel]);
    const BAND = H.TABEL.BAND, n = 120, uit = [], fout = [];
    const speel = (speler, bron, rk) => H.gemiddeld(k, DEF, nieuw(rk), z => B.mens(speler, bron, z),
      { bron, gekalibreerd: H.TABEL.MODEL.spelers[speler].timing.gekalibreerd }, n);
    const binnen = (x, b) => x >= b[0] && x <= b[1];
    const b = speel('beginner', 'tik', LO);
    uit.push(`beginner tik rang ${LO}: ${b.s}`);
    if (!binnen(b.s, BAND.beginner)) fout.push(`beginner tik rang ${LO}: ${b.s} buiten ${BAND.beginner}`);
    for (const rk of [LO, HI]) {
      for (const bron of ['toets', 'tik']) {
        const g = speel('gemiddeld', bron, rk);
        uit.push(`gemiddeld ${bron} rang ${rk}: ${g.s} (${(g.duurMs / 1000).toFixed(1)} s)`);
        if (!binnen(g.s, BAND.gemiddeld)) fout.push(`gemiddeld ${bron} rang ${rk}: ${g.s} buiten ${BAND.gemiddeld}`);
      }
      const x = speel('geoefend', 'toets', rk);
      uit.push(`geoefend rang ${rk}: ${x.s}`);
      if (!binnen(x.s, BAND.geoefend)) fout.push(`geoefend rang ${rk}: ${x.s} buiten ${BAND.geoefend}`);
    }
    for (const rk of R) {
      const g = speel('gemiddeld', 'tik', rk);
      if (!(g.duurMs >= 9000 && g.duurMs <= 18000)) fout.push(`gemiddeld tik rang ${rk}: ${g.duurMs} ms, niet in 9 tot 18 s`);
    }
    console.log(`# ${spel} mens: ${uit.join('; ')}`);
    assert.deepEqual(fout, []);
  });

  test(`${spel} Node: de spelersteksten gaan door tekst-check zonder fouten`, () => {
    const r = spawnSync(process.execPath, [path.join(H.ROOT, 'scripts/tekst-check.js'), '--alleen', '--soort', 'spel',
      path.join(H.ROOT, `gedeeld/mg/${spel}.js`), path.join(H.ROOT, `public/klik/src/mg/teken/${spel}.js`)], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, / 0 fouten/);
  });

  // ===================================================================================================================
  const { chromium } = require('playwright');
  const { URL } = require('../../hulp/omgeving');
  // de browser start pas bij de eerste browserproef: zo hangen de Node-proeven niet aan Chromium
  let browser = null, staat = null;
  async function klaarzetten() {
    if (!browser) { browser = await chromium.launch(); staat = await H.registreer(browser, URL); }
  }
  test.after(async () => { if (browser) await browser.close(); });

  // de volgende goede actie van `perfect` in de pagina: {t (speltijd), code, x, y} of null (nog wachten)
  async function plan(page, bron) {
    return page.evaluate(([spel, bron, src]) => {
      const h = MG.huidig;
      if (!h || h.fase !== 'spelen') return { klaar: true };
      const p = new Function('return ' + src)()(spel, h.staat(), h.sim.t);
      if (!p) return null;
      p.ts = Math.round(h.naarPerf(p.t) + h.correctie(bron));
      return p;
    }, [spel, bron, o.plan.toString()]);
  }
  async function speelPerfect(page, bron) {
    for (let i = 0; i < 400; i++) {
      const p = await plan(page, bron);
      if (p && p.klaar) return;
      if (!p || p.ts <= await nu(page)) { await page.clock.runFor(40); continue; }
      const tik = bron === 'tik' ? await H.opPagina(page, p.x, p.y) : null;
      const na = await H.druk(page, p.ts, { code: p.code, tik });
      if (na.laatste && na.laatste.soort !== 'dicht') assert.ok(['precies', 'raak'].includes(na.laatste.soort), `${bron}: ${na.laatste.soort}`);
    }
    throw new Error('perfect kwam niet aan het einde');
  }

  for (const [bron, zaden] of [['toets', [1, 2, 3, 4, 5]], ['tik', [11, 12, 13, 14, 15]]]) {
    test(`${spel} nep-klok: perfect wint 5 van 5 zaden met ${bron}; elke druk meteen in beeld`, async () => {
      await klaarzetten();
      await klaarzetten();
    const { context, page, fouten } = await H.open(browser, URL, staat, spel);
      try {
        for (const zaad of zaden) {
          await H.start(page, spel, Object.assign({ zaad }, nieuw(LO)));
          await speelPerfect(page, bron);
          const u = await H.sluitUitslag(page);
          assert.ok(u.gewonnen && u.s >= 0.95, `zaad ${zaad}: ${JSON.stringify({ s: u.s, t: u.treffers, r: u.reden })}`);
        }
        assert.deepEqual(fouten, []);
      } finally { await context.close(); }
    });
  }

  test(`${spel} nep-klok: niets doen verliest altijd`, async () => {
    await klaarzetten();
    const { context, page, fouten } = await H.open(browser, URL, staat, spel);
    try {
      for (const zaad of [1, 2]) {
        await H.start(page, spel, Object.assign({ zaad }, nieuw(LO)));
        for (let i = 0; i < 60 && await page.evaluate(() => MG.huidig.fase) === 'spelen'; i++) await H.spoel(page, 1000);
        const u = await H.sluitUitslag(page);
        assert.ok(!u.gewonnen && u.reden === 'tijd' && u.s === 0, JSON.stringify({ s: u.s, r: u.reden }));
      }
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  });

  test(`${spel} nep-klok: eigen personage in beeld, een ander niet, niets bijgebouwd tijdens het spelen`, async () => {
    await klaarzetten();
    const { context, page, fouten } = await H.open(browser, URL, staat, spel);
    try {
      await page.evaluate(s => { window.__u = null; MG.speel(s, { zaad: 9, moeilijk: 0.3 }).then(u => { window.__u = u; }); }, spel);
      await H.tot(page, () => MG.huidig && MG.huidig.klaar);
      const sl = await page.evaluate(() => ({ jij: MG.huidig.persoon.sleutel, eigen: OW.Persoon.spec(S.profiel.char).sleutel }));
      assert.equal(sl.jij, sl.eigen, 'de sprites zijn van het eigen personage');
      const telling = await H.spionneer(page);
      await page.keyboard.press('Enter');
      await H.spoel(page, 2000);
      await page.clock.runFor(1000 + 32);
      const tk = await H.testkleuren(page);
      const jij = await H.pixels(page, await page.evaluate(() => MG.stats.persoon.jij.rechthoek), tk);
      console.log(`# ${spel} personage: ${jij.n} pixels in de testkleur`);
      assert.ok(jij.n >= 40, `te weinig pixels in de testkleur: ${jij.n}`);
      await speelPerfect(page, 'toets');
      H.geenBouw(await telling());
      assert.ok((await page.evaluate(() => MG.stats.persoon.tekeningen)) > 3, 'het personage staat in beeld');
      const u = await H.sluitUitslag(page);
      assert.ok(u.gewonnen);
      // tegenproef: een ander personage heeft de testkleur niet
      await page.evaluate(([p, s]) => { S.profiel.char = p; window.__u = null; MG.speel(s, { zaad: 9 }).then(u => { window.__u = u; }); }, [H.ANDERE_PERSOON, spel]);
      await H.tot(page, () => MG.huidig && MG.huidig.klaar && MG.stats.persoon.jij.rechthoek);
      await page.keyboard.press('Enter');
      await H.spoel(page, 2000);
      await page.clock.runFor(1000 + 200);
      const ander = await H.pixels(page, await page.evaluate(() => MG.stats.persoon.jij.rechthoek), tk);
      assert.ok(ander.n < 5, `een ander personage heeft ${ander.n} pixels in de testkleur`);
      await page.keyboard.press('Escape');
      await page.evaluate(() => document.querySelector('.mg-paneel button:nth-of-type(2)').click());
      await H.tot(page, () => window.__u);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  });

  test(`${spel} nep-klok: pauze, Overslaan en Ruime timing`, async () => {
    await klaarzetten();
    const { context, page, fouten } = await H.open(browser, URL, staat, spel);
    try {
      await H.start(page, spel, { zaad: 5, moeilijk: 0.3 });
      await H.pauzeProef(page, o.drukCode || 'Space');
      await H.start(page, spel, { zaad: 5, moeilijk: 0.3, ruim: true });
      const st = await page.evaluate(() => MG.huidig.st);
      assert.equal(st.ruim, true);
      assert.equal(st.sMax, H.TABEL.RUIM.S_MAX);
      await speelPerfect(page, 'toets');
      const u = await H.sluitUitslag(page);
      assert.ok(u.gewonnen && u.s <= H.TABEL.RUIM.S_MAX, JSON.stringify({ s: u.s, r: u.reden }));
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  });

  test(`${spel} echte tijd, telefoonprofiel, processor 4 × vertraagd: beeldsnelheid (meting)`, async () => {
    await klaarzetten();
    const m = await H.meetEcht(browser, URL, staat, spel, { zaad: 21, moeilijk: 0.3 }, o.echt);
    const s = m.stats;
    console.log(`# ${spel}, echte tijd, telefoon 390×844 DPR 3, CPU 4×: ${s.fps} fps, frame p95 ${s.frame_p95} ms over ${s.frames} beelden; ` +
      `druk tot beeld mediaan ${s.latentie_med} ms; belasting van de machine ${m.last} op ${m.kernen} kernen`);
    assert.ok(s.fps > 0 && s.frames > 100);
    if (m.last / m.kernen <= 0.5) assert.ok(s.fps >= 55, `${s.fps} fps op een rustige machine`);
  });
}

module.exports = { proeven, rangen };
