'use strict';
// Hulp voor de tests van groep 5 (M2-MG): ontsnap, bajeswerk (4), verhoor, oefen, opdracht, slag. Geen testbestand zelf.
// Bots per spel (perfect, niets, stamper, mens met het spelersmodel van de tabel), de Node-proeven die elk spel moet halen
// en de proef in Chromium op de nep-klok (mg-klus-hulp.js).
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const H = require('./mg-klus-hulp');
const T = H.TABEL;
const BW = require(path.join(H.ROOT, 'gedeeld/mg/bajeswerk.js'));

function def(id) {
  if (id.startsWith('bajes-')) {
    const v = BW.VARIANTEN[id.slice(6)];
    return { id, tabel: v.tabel, logica: v };
  }
  const L = require(path.join(H.ROOT, 'gedeeld/mg', id + '.js'));
  return { id, tabel: L.tabel, logica: L };
}
const SOORT = { ontsnap: 'reactie', slag: 'reactie', opdracht: 'timing', oefen: 'timing', 'bajes-keuken': 'timing', 'bajes-werk': 'timing',
  verhoor: 'keuze', 'bajes-was': 'keuze', 'bajes-boek': 'keuze' };

// het moment en de keuze die de bot `perfect` maakt bij deze stand (of null)
function doel(id, st) {
  switch (id) {
    case 'ontsnap': return st.fase === 'ronde' ? { actie: 'druk', t: st.teken + 120 } : null;
    case 'slag': return st.fase === 'rood' || st.fase === 'groen' ? { actie: 'druk', t: st.signaal + 120 } : null;
    case 'opdracht': case 'oefen': case 'bajes-keuken': case 'bajes-werk':
      return st.fase === 'ronde' ? { actie: 'druk', t: st.doel } : null;
    case 'verhoor': return st.fase === 'vraag' ? { actie: 'kies', waarde: st.vraag.goed, t: st.begin + 150 } : null;
    case 'bajes-was': return st.fase === 'vraag' ? { actie: 'kies', waarde: st.goed, t: st.begin + 150 } : null;
    case 'bajes-boek':
      if (st.fase === 'kijk') return { actie: 'klaar', t: st.toonMin, sleutel: 'kijk' };
      return st.fase === 'vraag' ? { actie: 'kies', waarde: st.goed, t: st.begin + 150 } : null;
  }
  return null;
}
function sleutel(st, d) { return d.sleutel || `${st.ronde}|${d.actie}`; }

const bots = {
  perfect(id) { const gedaan = new Set(); return st => { const d = doel(id, st); if (!d || gedaan.has(sleutel(st, d))) return null; gedaan.add(sleutel(st, d)); return [d]; }; },
  niets() { return () => null; },
  // rammen: elke 50 ms drukken (of een willekeurig antwoord)
  stamper(id, zaad) {
    const r = T.rng(zaad * 31 + 7); let volgende = 0;
    const kies = SOORT[id] === 'keuze';
    const n = id === 'bajes-was' ? 2 : 3;
    return (st, t) => {
      if (t < volgende) return null;
      volgende = t + 50;
      const uit = [kies ? { actie: 'kies', waarde: Math.floor(r() * n), t } : { actie: 'druk', t }];
      if (id === 'bajes-boek' && st.fase === 'kijk') uit.push({ actie: 'klaar', t });
      return uit;
    };
  },
  // het spelersmodel van de tabel voor de geleende stand (02 §10.4)
  mens(id, speler, bron, zaad) {
    const D = def(id), M = T.MODEL.spelers[speler], X = T.MODEL.spel[D.tabel] || {}, S = T.SPELLEN[D.tabel];
    const r = T.rng(zaad * 7919 + 13);
    const gedaan = new Set();
    return st => {
      const d = doel(id, st);
      if (!d || gedaan.has(sleutel(st, d))) return null;
      gedaan.add(sleutel(st, d));
      if (d.actie === 'klaar') return [{ actie: 'klaar', t: Math.max(st.toonMin, st.toon * (X.kijk || 1)) }];
      if (SOORT[id] === 'timing') {
        const m = M.timing[bron];
        return [{ actie: 'druk', t: d.t + m.bias + m.sd * (X.sd || 1) * H.normaal(r) }];
      }
      if (SOORT[id] === 'reactie') {
        const m = M.reactie[bron], teken = id === 'slag' ? st.signaal : st.teken;
        if (r() < (M.reactie.vals || 0)) return [{ actie: 'druk', t: teken - 150 - r() * 300 }];
        return [{ actie: 'druk', t: teken + Math.max(0, m.mu + (S.extra || 0) + m.sd * H.normaal(r)) }];
      }
      const k = M.keuze, foutKans = (X.e0 || 0) + k.fout * (X.e1 || 0);
      const a = Math.max(0.25, S.mu * k.tempo + (bron === 'tik' ? k.tikExtra : 0) + (X.sd || 0) * k.spreiding * H.normaal(r));
      const n = st.opties || (id === 'bajes-was' ? 2 : 3);
      const waarde = r() < foutKans ? (d.waarde + 1 + Math.floor(r() * (n - 1))) % n : d.waarde;
      return [{ actie: 'kies', waarde, t: st.begin + a * 1000 }];
    };
  }
};

// ------------------------------------------------------------------------------------------------ Node-proeven
function proefBots(id, { extra = {} } = {}) {
  const k = H.laadKern([]);
  const D = def(id);
  const ram = { s: 0, gewonnen: 0, n: 0 };
  for (const bron of ['toets', 'tik']) {
    for (let zaad = 1; zaad <= 20; zaad++) {
      const o = Object.assign({ zaad, p: 0.3 }, extra);
      const p = k.MG.sim(D, o, bots.perfect(id), { bron });
      assert.ok(p.gewonnen && p.treffers === p.st.rondes, `${id} perfect zaad ${zaad} ${bron}: ${JSON.stringify({ s: p.s, t: p.treffers, r: p.reden })}`);
      const n = k.MG.sim(D, o, bots.niets(), { bron });
      assert.ok(!n.gewonnen && n.s === 0, `${id} niets zaad ${zaad} won`);
      const s = k.MG.sim(D, o, bots.stamper(id, zaad), { bron });
      ram.s += s.s; if (s.gewonnen) ram.gewonnen++; ram.n++;
      // timing en reactie: rammen wint nooit; keuze: gokken wint hooguit bij toeval (zie het gemiddelde hieronder)
      if (SOORT[id] !== 'keuze') assert.ok(!s.gewonnen && s.s < 0.3, `${id} stamper zaad ${zaad}: s ${s.s}, ${s.treffers} raak`);
    }
  }
  // over 200 spellen levert rammen of blind gokken (meteen, dus met het volle tempodeel) minder op dan Overslaan (dat telt
  // als s = 0,3) en wint het zelden (bij twee keuzes, de stand van sort, wint blind gokken ±10% van de spellen: een
  // eigenschap van de score in de tabel, net als bij Keuren)
  for (let zaad = 41; zaad <= 200; zaad++) {
    const s = k.MG.sim(D, Object.assign({ zaad, p: 0.3 }, extra), bots.stamper(id, zaad), { bron: zaad % 2 ? 'toets' : 'tik' });
    ram.s += s.s; if (s.gewonnen) ram.gewonnen++; ram.n++;
  }
  assert.ok(ram.s / ram.n < 0.2 && ram.gewonnen <= ram.n * 0.12, `${id} rammen loont: gemiddeld ${(ram.s / ram.n).toFixed(3)}, ${ram.gewonnen} van ${ram.n} gewonnen`);
  console.log(`# ${id} rammen: gemiddeld ${(ram.s / ram.n).toFixed(3)}, ${ram.gewonnen} van ${ram.n} gewonnen`);
  // makkelijkste stand, rang 19 en Ruime timing: perfect wint, Ruim blijft onder het plafond
  for (const o of [{ zaad: 4, klusNr: 1 }, { zaad: 5, rangKlus: 19, rang: 19 }, { zaad: 6, ruim: true }]) {
    const u = k.MG.sim(D, Object.assign(o, extra), bots.perfect(id));
    assert.ok(u.gewonnen, `${id} ${JSON.stringify(o)}: ${u.s}`);
    if (o.ruim) assert.ok(u.s <= T.RUIM.S_MAX + 1e-9, `${id} ruim boven het plafond`);
  }
}

// de bot mens binnen de band; speelduur 9 tot 18 s. Geeft de regels voor het logboek.
function proefMens(id, { extra = {}, banden = null, duur = [9000, 18000], n = 300 } = {}) {
  const k = H.laadKern([]);
  const D = def(id), B = T.BAND;
  const uit = [], fout = [];
  const rijen = banden || [['gemiddeld', 'toets', 0, B.gemiddeld], ['gemiddeld', 'tik', 0, B.gemiddeld],
    ['gemiddeld', 'toets', 19, B.gemiddeld], ['gemiddeld', 'tik', 19, B.gemiddeld], ['beginner', 'tik', 0, B.beginner]];
  for (const [speler, bron, rang, band] of rijen) {
    const gek = T.MODEL.spelers[speler].timing.gekalibreerd;
    const m = H.gemiddeld(k, D, Object.assign({ rangKlus: rang, rang }, extra), z => bots.mens(id, speler, bron, z), { bron, gekalibreerd: gek }, n);
    uit.push(`${speler} ${bron} rang ${rang}: s ${m.s}, ${(m.duurMs / 1000).toFixed(1)} s`);
    if (band && !(m.s >= band[0] && m.s <= band[1])) fout.push(`${speler} ${bron} rang ${rang}: s ${m.s} buiten ${band}`);
    if (speler === 'gemiddeld' && duur && !(m.duurMs >= duur[0] && m.duurMs <= duur[1])) fout.push(`${speler} ${bron} rang ${rang}: ${m.duurMs} ms`);
  }
  console.log(`# ${id} mens: ${uit.join('; ')}`);
  return fout;
}

function tekstCheck(bestanden) {
  const r = spawnSync(process.execPath, [path.join(H.ROOT, 'scripts/tekst-check.js'), '--alleen', '--soort', 'spel',
    ...bestanden.map(b => path.join(H.ROOT, b))], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, / 0 fouten/);
}

// ------------------------------------------------------------------------------------------------ Chromium
// plek om te tikken (spel-eenheden) voor de keuze van de bot
function tikPlek(id, d) {
  if (id === 'verhoor') { const k = require(path.join(H.ROOT, 'gedeeld/mg/verhoor.js')).VELD.knoppen[d.waarde]; return [k.x + k.b / 2, k.y + k.h / 2]; }
  if (id === 'bajes-was') return [d.waarde === 0 ? 90 : 270, 540];
  if (id === 'bajes-boek') {
    if (d.actie === 'klaar') { const k = BW.BOEK.klaar; return [k.x + k.b / 2, k.y + k.h / 2]; }
    const k = BW.BOEK.knoppen[d.waarde]; return [k.x + k.b / 2, k.y + k.h / 2];
  }
  return [180, 300];
}
function codeVan(d) {
  if (d.actie === 'kies') return 'Digit' + (d.waarde + 1);
  return 'Space';
}

// speelt één spel als `perfect` in de pagina; elke druk meteen zichtbaar (H.druk), uitslag van elke ronde raak
async function speelPerfect(page, id, bron, opties) {
  await H.start(page, id, opties);
  const gedaan = new Set();
  for (let i = 0; i < 400; i++) {
    const st = await page.evaluate(() => (MG.huidig && MG.huidig.fase === 'spelen' ? MG.huidig.staat() : null));
    if (!st || st.fase === 'klaar') break;
    const d = doel(id, st);
    if (!d || gedaan.has(sleutel(st, d))) { await page.clock.runFor(40); continue; }
    gedaan.add(sleutel(st, d));
    const b = bron === 'tik' ? 'tik' : 'toets';
    const ts = await page.evaluate(([t, bb]) => Math.round(MG.huidig.naarPerf(t) + MG.huidig.correctie(bb)), [d.t, b]);
    const plek = bron === 'tik' ? await H.opPagina(page, ...tikPlek(id, d)) : null;
    const na = await H.druk(page, ts, { code: codeVan(d), tik: plek });
    if (d.actie !== 'klaar' && na.laatste) assert.ok(['precies', 'raak'].includes(na.laatste.soort), `${id} ronde ${st.ronde}: ${na.laatste.soort} ${na.laatste.fout}`);
  }
  await H.tot(page, () => MG.huidig && MG.huidig.fase === 'uitslag');
  const st = await page.evaluate(() => MG.huidig.staat());
  assert.equal(st.treffers, st.rondes, `${id}: ${st.treffers} van ${st.rondes}`);
  const u = await H.sluitUitslag(page);
  assert.ok(u.gewonnen && u.s >= (opties && opties.ruim ? T.RUIM.S_MAX - 0.001 : 0.9), `${id} perfect: ${JSON.stringify({ s: u.s, g: u.gewonnen })}`);
  return u;
}

// niets doen verliest; je eigen personage is in beeld en tijdens het spelen wordt niets gebouwd
async function speelNiets(page, id, opties) {
  await H.start(page, id, opties);
  const telling = await H.spionneer(page);
  const voor = await page.evaluate(() => MG.stats.persoon.tekeningen);
  await H.spoel(page, 26000);
  await H.tot(page, () => MG.huidig && MG.huidig.fase === 'uitslag', null, 30000).catch(async () => {
    // Ruime timing of een kijkfase zonder einde: dan is er niets mis, maar dit spel moet vanzelf eindigen
    throw new Error(`${id}: niets doen eindigt niet vanzelf`);
  });
  const st = await telling();
  H.geenBouw(st);
  const jij = await page.evaluate(() => ({ n: MG.stats.persoon.tekeningen, r: MG.stats.persoon.jij && MG.stats.persoon.jij.rechthoek }));
  assert.ok(jij.n > voor, 'je eigen personage is getekend');
  const [x, y, b, h] = jij.r;
  assert.ok(x + b > 0 && x < 360 && y + h > 0 && y < 640, `je personage staat in beeld: ${jij.r}`);
  const u = await H.sluitUitslag(page);
  assert.ok(!u.gewonnen && u.s === 0, `${id} niets: ${u.s}`);
}

module.exports = { H, T, BW, def, SOORT, doel, bots, proefBots, proefMens, tekstCheck, speelPerfect, speelNiets, tikPlek };

// ------------------------------------------------------------------------------------------------ de vaste browserproeven
// perfect wint met toets (3 zaden) en tik (2 zaden), elke druk meteen in beeld; niets verliest met je personage in beeld en
// zonder bouwen; pauze en Overslaan; Ruime timing (perfect wint, s hooguit het plafond).
function browserProeven(test, id, { opties = {}, pauzeToets = 'Space' } = {}) {
  const { chromium } = require('playwright');
  const { URL } = require('../../hulp/omgeving');
  let browser, staat;
  test.before(async () => { browser = await chromium.launch(); staat = await H.registreer(browser, URL); });
  test.after(async () => { if (browser) await browser.close(); });
  test(`Chromium: ${id}: perfect wint met toets en tik, elke druk meteen in beeld; niets verliest; je personage in beeld`, async () => {
    const { context, page, fouten } = await H.open(browser, URL, staat, id);
    try {
      for (const zaad of [1, 2, 3]) await speelPerfect(page, id, 'toets', Object.assign({ zaad, moeilijk: 0.3 }, opties));
      for (const zaad of [4, 5]) await speelPerfect(page, id, 'tik', Object.assign({ zaad, moeilijk: 0.3 }, opties));
      await speelNiets(page, id, Object.assign({ zaad: 6 }, opties));
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  });
  test(`Chromium: ${id}: pauze zet de tijd stil, Overslaan sluit; Ruime timing`, async () => {
    const { context, page, fouten } = await H.open(browser, URL, staat, id);
    try {
      await H.start(page, id, Object.assign({ zaad: 8 }, opties));
      await H.pauzeProef(page, pauzeToets);
      const u = await speelPerfect(page, id, 'toets', Object.assign({ zaad: 9, ruim: true }, opties)).catch(e => { throw e; });
      assert.ok(u.s <= T.RUIM.S_MAX + 1e-9, `ruim: ${u.s}`);
      assert.deepEqual(fouten, []);
    } finally { await context.close(); }
  });
}
module.exports.browserProeven = browserProeven;
