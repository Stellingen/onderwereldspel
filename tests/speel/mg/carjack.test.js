'use strict';
// M2-MG groep 4: carjacken in zes varianten (gedeeld/mg/carjack.js, public/klik/src/mg/teken/carjack.js).
//
// Node (vm met alleen OW en MG, geen document), per variant:
//   1. bots over 20 zaden, toets en tik: `perfect` wint altijd, `niets` verliest altijd (reden tijd), stampen en rammen op
//      de cijfers winnen nooit; ook makkelijk, rang 19 en Ruime timing;
//   2. de bot `mens` (spelersmodel van de tabel, met de stand van het geleende spel) scoort binnen de band; 9 tot 18 s.
// Chromium op de nep-klok (elk beeld 16 ms):
//   3. `perfect` wint elke variant met toets en met tik, elke druk zichtbaar in hetzelfde beeld en de uitslag in het
//      volgende; het groene stuk in beeld is het venster (een druk op de rand is raak);
//   4. je eigen personage in beeld in elke variant; tijdens het spelen wordt niets bijgebouwd; pauze en Overslaan.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const { URL } = require('../../hulp/omgeving');
const H = require('./mg-klus-hulp');

const CJ = require(path.join(H.ROOT, 'gedeeld/mg/carjack.js'));
const DEF = v => ({ id: 'carjack-' + v, tabel: CJ.VARIANTEN[v].tabel, logica: CJ.VARIANTEN[v] });
const T = H.TABEL;

function perfect(v) {
  const V = CJ.VARIANTEN[v]; let g = -1;
  return st => {
    if (st.fase !== 'ronde' || st.ronde === g) return null;
    g = st.ronde;
    if (V.soort === 'timing') return [{ actie: 'druk', t: st.doel }];
    if (V.soort === 'reactie') return [{ actie: V.plekken ? 'kies' : 'druk', waarde: V.plekken ? st.plek : null, t: st.teken }];
    return [{ actie: 'kies', waarde: st.goed, t: st.begin + 150 }];
  };
}
function stamper(v) { const V = CJ.VARIANTEN[v]; let volgende = 0; return (st, t) => (t >= volgende ? (volgende = t + 50, [{ actie: V.acties.druk ? 'druk' : 'kies', waarde: V.acties.druk ? null : 0, t }]) : null); }
function rammer(v, zaad) { const V = CJ.VARIANTEN[v], r = T.rng(zaad * 17 + 1); let volgende = 0; return (st, t) => (t >= volgende ? (volgende = t + 50, [{ actie: V.acties.druk ? 'druk' : 'kies', waarde: V.acties.druk ? null : Math.floor(r() * 3) % 3, t }]) : null); }
function mens(v, speler, bron, zaad) {
  const V = CJ.VARIANTEN[v], S = T.SPELLEN[V.tabel], Mo = T.MODEL.spelers[speler], X = T.MODEL.spel[V.tabel] || {};
  const r = T.rng(zaad * 7919 + 5), fk = (X.e0 || 0) + Mo.keuze.fout * (X.e1 || 0);
  let g = -1;
  return st => {
    if (st.fase !== 'ronde' || st.ronde === g) return null;
    g = st.ronde;
    if (V.soort === 'timing') { const tm = Mo.timing[bron]; return [{ actie: 'druk', t: st.doel + tm.bias + tm.sd * (X.sd || 1) * H.normaal(r), bron }]; }
    if (V.soort === 'reactie') {
      const rm = Mo.reactie[bron];
      if (r() < Mo.reactie.vals) return [{ actie: V.plekken ? 'kies' : 'druk', waarde: V.plekken ? st.plek : null, t: st.begin + 100, bron }];
      const plek = r() < fk ? (st.plek + 1) % 3 : st.plek;
      return [{ actie: V.plekken ? 'kies' : 'druk', waarde: V.plekken ? plek : null, t: st.teken + rm.mu + (S.extra || 0) + rm.sd * H.normaal(r), bron }];
    }
    const km = Mo.keuze, a = Math.max(0.25, S.mu * km.tempo + (bron === 'tik' ? km.tikExtra : 0) + X.sd * km.spreiding * H.normaal(r)) * 1000;
    if (st.begin + a > st.einde) return null;
    return [{ actie: 'kies', waarde: r() < fk ? (st.goed + 1) % 3 : st.goed, t: st.begin + a, bron }];
  };
}

test('Node: per variant wint perfect altijd, verliest niets altijd, wint stampen of rammen nooit (ook makkelijk, rang 19, ruim)', () => {
  const k = H.laadKern(['carjack']);
  for (const v of CJ.ids) {
    const D = DEF(v);
    for (const bron of ['toets', 'tik']) {
      for (let zaad = 1; zaad <= 20; zaad++) {
        const o = { zaad, p: 0.3 };
        const p = k.MG.sim(D, o, perfect(v), { bron });
        assert.ok(p.gewonnen && p.s >= 0.99, `${v} perfect zaad ${zaad} ${bron}: ${p.s}`);
        const n = k.MG.sim(D, o, () => null, { bron });
        assert.ok(!n.gewonnen && n.reden === 'tijd' && n.s === 0, `${v} niets zaad ${zaad}`);
        const s = k.MG.sim(D, o, stamper(v), { bron });
        assert.ok(!s.gewonnen && s.s < 0.3, `${v} stamper zaad ${zaad}: ${s.s}`);
        const ram = k.MG.sim(D, o, rammer(v, zaad), { bron });
        assert.ok(!ram.gewonnen && ram.s < 0.3, `${v} rammer zaad ${zaad}: ${ram.s}`);
      }
    }
    for (const o of [{ zaad: 4, klusNr: 1 }, { zaad: 5, rangKlus: 19, rang: 19 }, { zaad: 6, ruim: true }]) {
      const u = k.MG.sim(D, o, perfect(v));
      assert.ok(u.gewonnen, `${v} ${JSON.stringify(o)}`);
      if (o.ruim) assert.ok(u.s <= T.RUIM.S_MAX);
    }
  }
});

test('Node: de bot mens scoort per variant binnen de band van de tabel; een spel duurt 9 tot 18 s', () => {
  const k = H.laadKern(['carjack']);
  const B = T.BAND, uit = [];
  for (const v of CJ.ids) {
    for (const [speler, bron, rang, band] of [['gemiddeld', 'toets', 0, B.gemiddeld], ['gemiddeld', 'tik', 0, B.gemiddeld],
      ['gemiddeld', 'toets', 19, B.gemiddeld], ['gemiddeld', 'tik', 19, B.gemiddeld], ['beginner', 'tik', 0, B.beginner]]) {
      const gek = T.MODEL.spelers[speler].timing.gekalibreerd;
      const m = H.gemiddeld(k, DEF(v), { rangKlus: rang, rang }, z => mens(v, speler, bron, z), { bron, gekalibreerd: gek }, 200);
      if (speler === 'gemiddeld' && bron === 'tik' && rang === 0) uit.push(`${v} s ${m.s}, ${(m.duurMs / 1000).toFixed(1)} s`);
      assert.ok(m.s >= band[0] && m.s <= band[1], `${v} ${speler} ${bron} rang ${rang}: s ${m.s} buiten ${band}`);
      assert.ok(m.duurMs >= 9000 && m.duurMs <= 18000, `${v} ${speler} ${bron} rang ${rang}: ${m.duurMs} ms`);
    }
  }
  console.log('# mens (gemiddeld, tik, rang 0): ' + uit.join('; '));
});

// =====================================================================================================================
let browser, staat;
test.before(async () => { browser = await chromium.launch(); staat = await H.registreer(browser, URL); });
test.after(async () => { if (browser) await browser.close(); });

// het plan voor de volgende ronde: tijdstip (perf) en wat er gedrukt moet worden
async function plan(page, bron, vorige) {
  for (let i = 0; i < 400; i++) {
    const p = await page.evaluate(([b, v]) => {
      const h = MG.huidig;
      if (!h || h.fase !== 'spelen') return { klaar: true };
      const st = h.staat();
      if (st.ronde === v || st.fase === 'klaar') return null;
      const doel = st.doel != null ? st.doel : st.teken != null ? st.teken + 30 : st.begin + 300;
      return { ts: Math.round(h.naarPerf(doel) + h.correctie(b)), ronde: st.ronde, rondes: st.rondes,
        keus: st.plek != null && st.teken != null ? st.plek : st.goed != null ? st.goed : null };
    }, [bron, vorige]);
    if (p) return p;
    await page.clock.runFor(32);
  }
  throw new Error('geen nieuwe ronde');
}

for (const bron of ['toets', 'tik']) {
  test(`nep-klok: perfect wint elke variant met ${bron}; elke druk meteen in beeld; eigen personage in beeld`, async () => {
    const { context, page, fouten } = await H.open(browser, URL, staat, 'carjack-tank');
    try {
      const tk = await H.testkleuren(page);
      for (const v of CJ.ids) {
        const V = CJ.VARIANTEN[v], id = 'carjack-' + v, zaad = bron === 'tik' ? 12 : 2;
        await H.start(page, id, { zaad, moeilijk: 0.3 });
        const telling = await H.spionneer(page);
        let vorige = -1;
        for (;;) {
          const p = await plan(page, bron, vorige);
          if (p.klaar) break;
          const metKeus = V.soort === 'keuze' || V.plekken;
          const tik = bron === 'tik' ? await H.opPagina(page, metKeus ? 60 + 120 * p.keus : 180, 300) : null;
          const na = await H.druk(page, p.ts, { code: metKeus ? 'Digit' + (p.keus + 1) : 'Space', tik });
          assert.ok(['precies', 'raak'].includes(na.laatste && na.laatste.soort), `${v} ronde ${p.ronde}: ${JSON.stringify(na.laatste)}`);
          if (p.ronde === 0) {
            const jij = await H.pixels(page, await page.evaluate(() => MG.stats.persoon.jij.rechthoek), tk);
            assert.ok(jij.n >= 8, `${v}: te weinig pixels in de testkleur (${jij.n})`);
          }
          vorige = p.ronde;
          if (p.ronde + 1 >= p.rondes) break;
        }
        H.geenBouw(await telling());
        const u = await H.sluitUitslag(page);
        assert.ok(u.gewonnen && u.s >= 0.95, `${v}: ${JSON.stringify({ s: u.s, t: u.treffers, r: u.reden })}`);
        assert.equal(u.stats.bron, bron);
      }
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  });
}

test('nep-klok: het groene stuk is het venster: een druk op de rand is raak, net erbuiten mis; pauze en Overslaan', async () => {
  const { context, page, fouten } = await H.open(browser, URL, staat, 'carjack-licht');
  try {
    for (const [d, goed] of [[-1, true], [1, false]]) {
      await H.start(page, 'carjack-licht', { zaad: 3, moeilijk: 0.3 });
      const p = await page.evaluate(d_ => { const h = MG.huidig, st = h.staat(), v = h.venster('toets');
        return Math.round(h.naarPerf(st.doel + (d_ < 0 ? -v.vroeg + 5 : -v.vroeg - 25)) + h.correctie('toets')); }, d);
      const na = await H.druk(page, p, { code: 'Space' });
      assert.equal(['precies', 'raak'].includes(na.laatste.soort), goed, JSON.stringify(na.laatste));
      await page.keyboard.press('Escape');
      await page.evaluate(() => document.querySelector('.mg-paneel button:nth-of-type(3)').click());
      await H.tot(page, () => window.__u);
    }
    await H.start(page, 'carjack-licht', { zaad: 5, moeilijk: 0.3 });
    await H.pauzeProef(page, 'Space');
    assert.deepEqual(fouten, []);
  } finally { await context.close(); }
});
