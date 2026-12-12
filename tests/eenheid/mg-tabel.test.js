'use strict';
/*
 * tests/eenheid/mg-tabel.test.js (pakket M1-08)
 * De minigametabel (gat G1): elk klus-spel staat erin, geen venster onder de ondergrens, s ligt tussen 0 en 1 en stijgt met
 * betere invoer, de minimale speelduur is haalbaar voor een perfecte speler, en de modelscores per type speler vallen in
 * de afgesproken band.
 * M2-25: ook de rijen buiten de klussen (vluchten, carjacken, bajes, oefenen, opdracht, verhoor, slag), de invoer zoals de
 * spellen hem gebruiken, follow en memory onder 16 s, en voor elke rij: blind spelen (raden, rammen, altijd na dezelfde tijd
 * drukken) levert hooguit BLIND_MAX op.
 * Draaien: node --test tests/eenheid/mg-tabel.test.js
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const T = require(path.join(__dirname, '..', '..', 'gedeeld', 'mg', 'tabel.js'));
const M = require(path.join(__dirname, '..', '..', 'gedeeld', 'regels', 'misdaden.js'));

const BRONNEN = ['toets', 'tik'];
const N_MODEL = 4000;

// laagste en hoogste rang waarop een klus dit spel gebruikt; buiten de klussen uit `rangen` van de rij
const RANGEN = {};
for (const k of M.KLUSSEN) {
  const r = RANGEN[k.spel] || (RANGEN[k.spel] = { lo: 99, hi: -1 });
  r.lo = Math.min(r.lo, k.rang);
  r.hi = Math.max(r.hi, k.rang);
}
for (const id of T.ids) if (!RANGEN[id] && T.SPELLEN[id].rangen) RANGEN[id] = { lo: T.SPELLEN[id].rangen[0], hi: T.SPELLEN[id].rangen[1] };
// spellen waarvan de server de uitslag zelf naspeelt: s telt nergens, dus geen band voor kans en buit
const TELT = T.ids.filter((id) => T.SPELLEN[id].sTelt !== false);
const nieuw = (rk) => ({ rangKlus: rk, rang: rk, sterren: 0 });   // een klus die net opengaat: niveau Beginner

// allerlei standen om eigenschappen op te toetsen
function standen(id) {
  const uit = [];
  for (let rk = 0; rk <= 19; rk += 1) {
    for (const sterren of [0, 2, 5]) {
      for (const boven of [0, 2, 4]) uit.push({ rangKlus: rk, rang: Math.min(19, rk + boven), sterren });
    }
  }
  uit.push({ makkelijk: true }, { klusNr: 1 }, { rangKlus: 19, rang: 19, ruim: true }, { rangKlus: 0, ruim: true, makkelijk: true });
  return uit.map((o) => T.stand(id, o));
}

// zaadbare generator voor de eigenschapstests
const rng = T.rng(20261210);
const heel = (a, b) => a + Math.floor(rng() * (b - a + 1));

function willekeurigeUitslag(st) {
  const N = st.rondes;
  const treffers = heel(0, N);
  const missers = N - treffers;
  return { treffers, missers, fouten: heel(0, missers), precies: heel(0, treffers), duur_ms: heel(0, 40000) };
}

// ---------------------------------------------------------------------------------------------------------------------
// De tabel is compleet

test('elk spel dat een klus gebruikt staat in de tabel; de andere rijen zeggen waar ze spelen', () => {
  const gebruikt = new Set(M.KLUSSEN.map((k) => k.spel));
  assert.equal(gebruikt.size, 18);
  for (const spel of gebruikt) assert.ok(T.SPELLEN[spel], `minigame ${spel} ontbreekt in gedeeld/mg/tabel.js`);
  assert.deepEqual([...T.klus].sort(), [...gebruikt].sort(), 'gebruik: klus hoort precies bij de 18 klusspellen');
  const soorten = ['klus', 'vlucht', 'carjack', 'bajes', 'oefen', 'opdracht', 'verhoor', 'familie'];
  for (const id of T.ids) {
    const S = T.SPELLEN[id];
    assert.ok(soorten.includes(S.gebruik), `${id}: gebruik ${S.gebruik}`);
    if (S.gebruik !== 'klus') {
      assert.ok(Array.isArray(S.rangen) && S.rangen[0] >= 0 && S.rangen[1] <= 19 && S.rangen[0] <= S.rangen[1], `${id}: rangen`);
      assert.ok(!gebruikt.has(id), `${id} is een klusspel`);
    }
  }
  // de spellen buiten de klussen die er nu zijn (groep 4 en 5), elk met een eigen rij
  const fs = require('node:fs');
  const C = require(path.join(__dirname, '..', '..', 'gedeeld', 'mg', 'carjack.js'));
  for (const id of C.ids) assert.ok(T.SPELLEN['carjack-' + id], `carjack-${id} heeft geen rij`);
  for (const id of ['rennen', 'plankgas', 'ontsnap', 'verhoor', 'oefen', 'opdracht', 'slag', 'bajes-was', 'bajes-keuken', 'bajes-werk', 'bajes-boek']) {
    assert.ok(T.SPELLEN[id], `${id} heeft geen rij`);
  }
  const B = require(path.join(__dirname, '..', '..', 'gedeeld', 'mg', 'bajeswerk.js'));
  for (const v of Object.values(B.VARIANTEN || {})) assert.ok(T.SPELLEN[v.id], `${v.id} heeft geen rij`);
  assert.ok(fs.existsSync(path.join(__dirname, '..', '..', 'gedeeld', 'mg', 'rennen.js')));
});

test('de invoer in de tabel is die van het spel (sort, peek en route tikken op het veld)', () => {
  const mg = (n) => require(path.join(__dirname, '..', '..', 'gedeeld', 'mg', n + '.js'));
  for (const id of ['sort', 'peek', 'route']) {
    const a = mg(id).acties(T);
    assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(T.SPELLEN[id].invoer)), id);
  }
  // reactie met banen: het oordeel valt `verwerk` ms na de doorkomst (route.js VERWERK)
  assert.equal(T.SPELLEN.route.verwerk, mg('route').VERWERK);
  for (const id of ['rennen', 'plankgas']) assert.equal(T.SPELLEN[id].verwerk, mg(id).VERWERK, id);
  assert.deepEqual(JSON.parse(JSON.stringify(T.SPELLEN.rennen.invoer)), JSON.parse(JSON.stringify(mg('rennen').ACTIES)));
});

test('elk spel heeft soort, invoer, rondes, tempo en scoregewichten die optellen tot 1', () => {
  for (const id of T.ids) {
    const S = T.SPELLEN[id];
    assert.ok(['timing', 'reactie', 'keuze', 'volg'].includes(S.soort), id);
    assert.ok(S.invoer && Object.keys(S.invoer).length > 0, `${id}: invoer`);
    assert.ok(Array.isArray(S.rondes) && S.rondes[0] >= 3 && S.rondes[1] >= 0, `${id}: rondes`);
    const g = S.score;
    assert.ok(Math.abs(g.treffer + g.precies + g.snel - 1) < 1e-9, `${id}: gewichten`);
    assert.ok(g.fout >= 0 && g.fout <= (S.gebruik === 'klus' ? 1 : 3), `${id}: gokcorrectie`);
    if (S.soort === 'timing') assert.ok(S.doelNa[0] > 0 && S.doelNa[1] >= S.doelNa[0], `${id}: doelNa`);
    if (S.soort === 'reactie') assert.ok(S.wacht[0] > 0 && S.wacht[1] >= S.wacht[0], `${id}: wacht`);
    if (S.soort === 'keuze') assert.ok(S.mu > 0 && S.opties >= 2, `${id}: mu en opties`);
    if (S.soort === 'keuze' || S.soort === 'volg') {
      // gokcorrectie: raak gokken levert gemiddeld niets op
      // (buiten de klussen mag hij strenger: de wasserij telt een fout drie keer)
      const doel = 1, x = g.fout * (S.opties - 1);           // volg ook 1 sinds 12 dec (follow fout 0,5)
      assert.ok(S.gebruik === 'klus' ? Math.abs(x - doel) < 0.01 : x >= doel - 0.01, `${id}: gokcorrectie past bij opties`);
    }
    if (S.soort === 'reactie' && S.keuzes) {
      // reactie met een keuze uit plekken of bewegingen: een verkeerde telt met de gokcorrectie 1 / (keuzes − 1)
      assert.ok(Math.abs(g.fout * (S.keuzes - 1) - 1) < 0.01, `${id}: gokcorrectie past bij ${S.keuzes} keuzes`);
    }
  }
});

test('niveau: een nieuwe klus is Beginner, 5 sterren en 4 rangen erboven is Meester, glijdend daartussen', () => {
  assert.equal(T.niveauP(nieuw(7)), 0);
  assert.equal(T.niveauNaam(T.niveauP(nieuw(7))), 'Beginner');
  assert.equal(T.niveauP({ rangKlus: 3, rang: 9, sterren: 5 }), 1);
  assert.equal(T.niveauNaam(1), 'Meester');
  let vorig = -1;
  for (let s = 0; s <= 5; s++) {
    const p = T.niveauP({ rangKlus: 2, rang: 3, sterren: s });
    assert.ok(p > vorig);
    vorig = p;
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// Vensters

test('geen venster onder de ondergrens, ook niet op rang 19 en in de makkelijke stand', () => {
  for (const id of T.ids) {
    const S = T.SPELLEN[id];
    for (const st of standen(id)) {
      const k = `${id} ${JSON.stringify({ w: st.w, p: st.p, ruim: st.ruim, makkelijk: st.makkelijk })}`;
      if (S.soort === 'timing') {
        for (const b of BRONNEN) {
          assert.ok(st.venster[b] >= T.TIMING.ondergrens[b], `${k}: ${b} ±${st.venster[b]} ms`);
          if (!st.ruim) assert.ok(st.venster[b] <= T.TIMING.bovengrens[b], `${k}: ${b} boven de bovengrens`);
          assert.ok(st.precies[b] < st.venster[b], `${k}: precies binnen raak`);
        }
        assert.ok(st.venster.tik >= st.venster.toets, `${k}: tik minstens zo ruim als toets`);
      } else if (S.soort === 'reactie') {
        for (const b of BRONNEN) {
          assert.ok(st.reactie[b] >= T.REACTIE.ondergrens[b], `${k}: ${b} ${st.reactie[b]} ms`);
          assert.ok(st.reactie.precies < st.reactie[b], `${k}: precies binnen de reactietijd`);
        }
      } else if (S.soort === 'keuze') {
        if (!st.zonderKlok) assert.ok(st.antwoord >= T.ANTWOORD.min * S.mu - 0.005, `${k}: antwoordtijd ${st.antwoord} s`);
      } else {
        assert.ok(st.wisselDuur >= S.wisselMin, `${k}: wisselduur ${st.wisselDuur} s`);
      }
    }
  }
});

test('de ondergrens van 02 §4.1 staat in de tabel: ±60 ms toets en ±75 ms tik', () => {
  assert.deepEqual({ ...T.TIMING.ondergrens }, { toets: 60, tik: 75 });
  assert.deepEqual([...T.TIMING.toets], [75, 90, 105, 120]);
  assert.deepEqual([...T.TIMING.tik], [90, 105, 120, 135]);
});

test('een hoger niveau maakt het nooit krapper; een hogere rang nooit ruimer', () => {
  for (const id of T.ids) {
    const maat = (st) => (st.venster ? st.venster.tik : st.reactie ? st.reactie.tik : st.antwoord != null && st.soort === 'keuze' ? st.antwoord : st.wisselDuur);
    for (const rk of [0, 7, 19]) {
      let vorig = -Infinity;
      for (const p of [0, 0.15, 0.3, 0.45, 0.55, 0.7, 0.8, 1]) {
        const m = maat(T.stand(id, { rangKlus: rk, p }));
        assert.ok(m >= vorig, `${id} rang ${rk} p ${p}`);
        vorig = m;
      }
    }
    let vorigR = Infinity;
    for (let rk = 0; rk <= 19; rk++) {
      const st = T.stand(id, { rangKlus: rk, p: 0 });
      assert.ok(maat(st) <= vorigR, `${id} rang ${rk}`);
      vorigR = maat(st);
      assert.ok(st.rondes >= T.SPELLEN[id].rondes[0], `${id} rondes`);
    }
  }
});

test('makkelijkste stand: Meester-vensters, rang 0, minder rondes en rustiger tempo, voor de eerste 5 klussen', () => {
  for (const id of T.ids) {
    const gewoon = T.stand(id, nieuw(0));
    for (const o of [{ klusNr: 1 }, { klusNr: T.MAKKELIJK.TOT_KLUS }, { makkelijk: true, rangKlus: 12 }]) {
      const m = T.stand(id, o);
      assert.equal(m.makkelijk, true, id);
      assert.equal(m.w, 0);
      assert.equal(m.niveau, 'Meester');
      assert.ok(m.rondes <= gewoon.rondes && m.rondes >= T.MAKKELIJK.RONDES_MIN, `${id}: rondes`);
      assert.ok(m.tempo < gewoon.tempo, `${id}: tempo`);
    }
    assert.equal(T.stand(id, { klusNr: T.MAKKELIJK.TOT_KLUS + 1 }).makkelijk, false);
  }
});

test('Ruime timing: tempo × 0,75, vensters × 1,5, haalbaar met 600 ms reactietijd, hooguit Goed (0,7)', () => {
  for (const id of T.ids) {
    const S = T.SPELLEN[id];
    for (const rk of [0, 19]) {
      const g = T.stand(id, nieuw(rk));
      const r = T.stand(id, { ...nieuw(rk), ruim: true });
      assert.ok(Math.abs(r.tempo - g.tempo * T.RUIM.TEMPO) < 1e-9, `${id}: tempo`);
      assert.equal(r.sMax, T.RUIM.S_MAX);
      assert.ok(r.sMax >= 0.65 && r.sMax < 0.9, 'Goed (0,65) wel, Perfect (0,9) niet');
      if (S.soort === 'timing') for (const b of BRONNEN) assert.ok(Math.abs(r.venster[b] - g.venster[b] * 1.5) <= 1, `${id} ${b}`);
      if (S.soort === 'reactie') for (const b of BRONNEN) assert.ok(r.reactie[b] >= 600 + (S.extra || 0), `${id} ${b}: ${r.reactie[b]} ms`);
      if (S.soort === 'keuze' && !r.zonderKlok) assert.ok(Math.abs(r.antwoord - g.antwoord * 1.5) <= 0.02, `${id}: antwoord`);
      assert.equal(r.zonderKlok, !!S.zonderKlokBijRuim, `${id}: zonder klok`);
      // perfect spelen met Ruime timing geeft hooguit Goed
      const u = { treffers: r.rondes, missers: 0, fouten: 0, precies: r.rondes, duur_ms: r.minDuurMs };
      assert.equal(T.score(id, u, r), T.RUIM.S_MAX, `${id}: hooguit Goed`);
    }
  }
  for (const id of ['memory', 'check', 'lock']) assert.equal(T.SPELLEN[id].zonderKlokBijRuim, true, id);
});

// ---------------------------------------------------------------------------------------------------------------------
// De score

test('s ligt altijd tussen 0 en 1 (2.000 willekeurige uitslagen per spel)', () => {
  for (const id of T.ids) {
    const sts = standen(id);
    for (let i = 0; i < 2000; i++) {
      const st = sts[i % sts.length];
      const s = T.score(id, willekeurigeUitslag(st), st);
      assert.ok(s >= 0 && s <= st.sMax && s <= 1, `${id}: s = ${s}`);
    }
    // ook rommel geeft een getal tussen 0 en 1
    const st = sts[0];
    for (const u of [{}, null, { treffers: -5, precies: 99 }, { treffers: 1e9, duur_ms: -1 }, { treffers: NaN, fouten: 'x' }]) {
      const s = T.score(id, u, st);
      assert.ok(s >= 0 && s <= 1, `${id}: ${JSON.stringify(u)} → ${s}`);
    }
  }
});

test('s stijgt met betere invoer: meer treffers, meer precies, sneller, minder fouten', () => {
  for (const id of T.ids) {
    const S = T.SPELLEN[id];
    const sts = standen(id);
    for (let i = 0; i < 1500; i++) {
      const st = sts[i % sts.length];
      const u = willekeurigeUitslag(st);
      const s = T.score(id, u, st);
      if (u.missers > 0) {
        // een mis wordt een treffer (was het een fout, dan is die fout weg)
        const beter = { ...u, treffers: u.treffers + 1, missers: u.missers - 1, fouten: Math.max(0, u.fouten - 1) };
        assert.ok(T.score(id, beter, st) >= s, `${id}: treffer erbij`);
        // zonder fouten telt elke treffer echt (met fouten kan de gokcorrectie nog op 0 staan)
        if (u.fouten === 0 && s < st.sMax) assert.ok(T.score(id, beter, st) > s, `${id}: treffer telt`);
      }
      if (u.precies < u.treffers) assert.ok(T.score(id, { ...u, precies: u.precies + 1 }, st) >= s, `${id}: precies`);
      if (u.fouten > 0) assert.ok(T.score(id, { ...u, fouten: u.fouten - 1 }, st) >= s, `${id}: fout minder`);
      assert.ok(T.score(id, { ...u, duur_ms: Math.max(0, u.duur_ms - 1500) }, st) >= s, `${id}: sneller`);
    }
    // alles goed, precies en snel = 1; niets goed = 0
    const st = T.stand(id, nieuw(0));
    assert.equal(T.score(id, { treffers: st.rondes, missers: 0, fouten: 0, precies: st.rondes, duur_ms: st.minDuurMs }, st), 1, id);
    assert.equal(T.score(id, { treffers: 0, missers: st.rondes, fouten: st.rondes, precies: 0, duur_ms: 0 }, st), 0, id);
  }
});

test('raak gokken loont niet: keuze en volgen met willekeurige antwoorden blijven onder overslaan (s 0,3)', () => {
  for (const id of T.ids) {
    const S = T.SPELLEN[id];
    if (S.soort !== 'keuze' && S.soort !== 'volg') continue;
    for (const rk of [0, 19]) {
      const st = T.stand(id, nieuw(rk));
      const T_ = st.rondes / S.opties;
      const u = { treffers: Math.round(T_), missers: st.rondes - Math.round(T_), fouten: st.rondes - Math.round(T_), precies: Math.round(T_), duur_ms: st.minDuurMs };
      assert.ok(T.score(id, u, st) <= 0.3, `${id}: gokken geeft ${T.score(id, u, st)}`);
    }
  }
});

test('controleer: de server rekent s zelf na en weigert een onmogelijke telling', () => {
  for (const id of T.ids) {
    const st = T.stand(id, nieuw(5));
    const N = st.rondes;
    const u = { treffers: N - 1, missers: 1, fouten: 1, precies: 1, duur_ms: st.minDuurMs + 4000 };
    const s = T.score(id, u, st);
    assert.deepEqual(T.controleer(id, { ...u, s }, st), { ok: true, reden: null, s });
    assert.equal(T.controleer(id, { ...u, s: Math.min(1, s + 0.05) }, st).reden, 'score');
    assert.equal(T.controleer(id, { ...u, treffers: N }, st).reden, 'rondes');
    assert.equal(T.controleer(id, { ...u, precies: N }, st).reden, 'telling');
    assert.equal(T.controleer(id, { ...u, fouten: 2 }, st).reden, 'telling');
    assert.equal(T.controleer(id, { ...u, treffers: 1.5 }, st).reden, 'telling');
    assert.equal(T.controleer(id, { ...u, duur_ms: undefined }, st).reden, 'duur');
  }
  assert.equal(T.controleer('bestaatniet', {}).reden, 'spel');
});

// ---------------------------------------------------------------------------------------------------------------------
// Speelduur

test('de minimale speelduur is haalbaar voor een perfecte speler (ook met de 0,9 van de server)', () => {
  for (const id of T.ids) {
    const lijst = [nieuw(0), nieuw(RANGEN[id].lo), nieuw(19), { ...nieuw(19), sterren: 5 }, { makkelijk: true },
      { ...nieuw(10), ruim: true }];
    for (const o of lijst) {
      const st = T.stand(id, o);
      assert.ok(st.minDuurMs >= 1500, `${id}: minDuur ${st.minDuurMs} ms is te kort om iets te betekenen`);
      const r = T.rng(7);
      let kortst = Infinity;
      for (let i = 0; i < 300; i++) {
        const u = T.speelModel(id, st, 'perfect', i % 2 ? 'tik' : 'toets', r);
        kortst = Math.min(kortst, u.duur_ms);
        assert.equal(u.treffers, st.rondes, `${id}: perfect raakt alles`);
        assert.ok(T.score(id, u, st) >= 0.97 * st.sMax, `${id}: perfect scoort ${T.score(id, u, st)}`);
      }
      assert.ok(kortst >= st.minDuurMs, `${id} ${JSON.stringify(o)}: perfect ${kortst} ms < minDuur ${st.minDuurMs} ms`);
      assert.equal(T.minDuurMs(id, o), st.minDuurMs);
    }
  }
});

test('een gewone speler speelt een spel in 8 tot 20 seconden (01: de minigame duurt 8 tot 20 s)', () => {
  for (const id of T.ids) {
    for (const rk of [RANGEN[id].lo, RANGEN[id].hi]) {
      const v = T.verwacht(id, 'gemiddeld', 'toets', nieuw(rk), 500, 3);
      assert.ok(v.duurMs >= 8000 && v.duurMs <= 20000, `${id} rang ${rk}: ${v.duurMs} ms`);
    }
  }
});

test('follow en memory duren voor een gewone speler korter dan 16 s, op elke rang waar ze spelen (M2-25)', () => {
  for (const id of ['follow', 'memory', 'bajes-boek']) {
    for (let rk = RANGEN[id].lo; rk <= RANGEN[id].hi; rk++) {
      for (const bron of BRONNEN) {
        const v = T.verwacht(id, 'gemiddeld', bron, nieuw(rk), 400, 3);
        assert.ok(v.duurMs < 16000, `${id} rang ${rk} ${bron}: ${v.duurMs} ms`);
      }
    }
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// Blind spelen loont nergens

// Rijen die nu nog blind te winnen zijn, met de reden en wie het oplost. De test eist dat ze nog steeds falen: is het
// opgelost, dan moet de rij hier weg (zo blijft de lijst eerlijk).
const BLIND_OPEN = {
  saw: 'vaste maat: saw.js neemt doelNa[0] als vaste slag en begint meteen; een metronoom raakt alles (groep 1, saw.js)',
  'bajes-werk': 'zelfde vaste maat als saw (groep 5, bajeswerk.js maakWerk)'
};

test('blind spelen (raden, rammen, altijd na dezelfde tijd drukken) levert hooguit BLIND_MAX op, voor elke rij', () => {
  const fout = [];
  for (const id of T.ids) {
    if (T.SPELLEN[id].sTelt === false) continue;          // slag: hieronder met de regels van de server
    let slechtst = 0, waar = '';
    for (const rk of [RANGEN[id].lo, RANGEN[id].hi]) {
      for (const p of [0, 1]) {
        const b = T.blind(id, { rangKlus: rk, p }, 600, 9);
        if (b.max > slechtst) { slechtst = b.max; waar = `rang ${rk} p ${p}: raden ${b.raden}, rammen ${b.rammen}, vast ${b.vast}`; }
      }
    }
    const open = id in BLIND_OPEN;
    if (!open && slechtst > T.BLIND_MAX) fout.push(`${id}: ${waar}`);
    if (open && slechtst <= T.BLIND_MAX) fout.push(`${id} staat in BLIND_OPEN maar loont blind niet meer (${slechtst}): haal hem uit de lijst`);
  }
  assert.deepEqual(fout, []);
});

test('de slag van de families (families.js speelNa) is blind niet te winnen', () => {
  const FAM = require(path.join(__dirname, '..', '..', 'gedeeld', 'data', 'families.js'));
  // altijd na dezelfde tijd drukken, de beste tijd; gemiddeld over 2.000 zaden, met de grootste marge (+80 ms)
  let beste = 0;
  for (let d = 700; d <= 2400; d += 20) {
    let punten = 0;
    for (let z = 1; z <= 2000; z++) punten += FAM.speelNa(z * 7919, Array(FAM.F.RONDES).fill(d), 80).punten;
    beste = Math.max(beste, punten / 2000);
  }
  // met de tegenpartij op 300 tot 500 ms (besluit 12 dec) haalt blind ±0,36 punt, een gewone speler ±1,4: grens 15% van winst
  assert.ok(beste <= 0.15 * FAM.F.PUNTEN.winst, `blind gemiddeld ${beste} punten per slag`);
  // de wasserij: blind gokken levert (bijna) niets op
  assert.ok(T.blind('bajes-was', { rangKlus: 0 }, 2000, 3).max <= 0.03, 'wasserij blind');
});

// ---------------------------------------------------------------------------------------------------------------------
// Het spelersmodel en de band

const SCORES = {};
function modelscore(id, speler, bron, o) {
  const k = [id, speler, bron, JSON.stringify(o)].join('|');
  if (!(k in SCORES)) SCORES[k] = T.verwacht(id, speler, bron, o, N_MODEL, 11).s;
  return SCORES[k];
}
const binnen = (s, band) => s >= band[0] && s <= band[1];

test('modelscores per type speler vallen binnen de afgesproken band', () => {
  const B = T.BAND;
  const fout = [];
  for (const id of TELT) {
    const { lo, hi } = RANGEN[id];
    const sb = modelscore(id, 'beginner', 'tik', nieuw(lo));
    if (!binnen(sb, B.beginner)) fout.push(`${id}: beginner op een telefoon, rang ${lo}: ${sb}`);
    for (const bron of BRONNEN) {
      for (const rk of [lo, hi]) {
        const sg = modelscore(id, 'gemiddeld', bron, nieuw(rk));
        const so = modelscore(id, 'geoefend', bron, nieuw(rk));
        if (!binnen(sg, B.gemiddeld)) fout.push(`${id}: gemiddeld ${bron} rang ${rk}: ${sg}`);
        if (!binnen(so, B.geoefend)) fout.push(`${id}: geoefend ${bron} rang ${rk}: ${so}`);
        const sbr = modelscore(id, 'beginner', bron, nieuw(rk));
        if (!(sbr < sg && sg < so)) fout.push(`${id} ${bron} rang ${rk}: volgorde ${sbr} / ${sg} / ${so}`);
        if (so - sbr < B.afstand) fout.push(`${id} ${bron} rang ${rk}: geoefend ${so} te dicht bij beginner ${sbr}`);
      }
    }
  }
  assert.deepEqual(fout, []);
});

test('beginner op een telefoon op de laagste rang haalt ongeveer de beloofde kans; geoefend duidelijk beter dan overslaan', () => {
  // 01 §6.2: kans = kansVoor + 30 × (s − 0,5); overslaan = kansVoor − 6 en buit × 0,80
  for (const id of TELT) {
    const lo = RANGEN[id].lo;
    const sb = modelscore(id, 'beginner', 'tik', nieuw(lo));
    const so = modelscore(id, 'geoefend', 'tik', nieuw(lo));
    const verschuifB = 30 * (sb - 0.5);
    assert.ok(verschuifB >= -2 && verschuifB <= 5, `${id}: beginner verschuift de kans ${verschuifB.toFixed(1)} punten`);
    assert.ok(30 * (so - 0.5) - -6 >= 12, `${id}: geoefend wint minstens 12 punten kans op overslaan`);
    assert.ok(0.85 + 0.4 * so >= 0.80 * 1.4, `${id}: geoefend buit ≥ 1,4 × overslaan`);
  }
});

test('makkelijke stand en Ruime timing helpen een beginner; Ruime timing blijft onder Perfect', () => {
  for (const id of T.ids) {
    const lo = RANGEN[id].lo;
    const gewoon = modelscore(id, 'beginner', 'tik', nieuw(lo));
    const makkelijk = modelscore(id, 'beginner', 'tik', { makkelijk: true });
    const ruim = modelscore(id, 'beginner', 'tik', { ...nieuw(lo), ruim: true });
    assert.ok(makkelijk > gewoon, `${id}: makkelijk ${makkelijk} ≤ gewoon ${gewoon}`);
    assert.ok(ruim > gewoon, `${id}: ruim ${ruim} ≤ gewoon ${gewoon}`);
    assert.ok(ruim <= T.RUIM.S_MAX, id);
  }
});

test('het model is herhaalbaar: zelfde zaad, zelfde uitkomst', () => {
  const a = T.verwacht('sneak', 'gemiddeld', 'tik', nieuw(0), 500, 42);
  const b = T.verwacht('sneak', 'gemiddeld', 'tik', nieuw(0), 500, 42);
  assert.deepEqual(a, b);
});

test('de tabel is bevroren en draait zonder DOM', () => {
  assert.ok(Object.isFrozen(T) && Object.isFrozen(T.SPELLEN) && Object.isFrozen(T.SPELLEN.sneak.rondes));
  assert.ok(Object.isFrozen(T.stand('talk', {})));
  const bron = require('node:fs').readFileSync(path.join(__dirname, '..', '..', 'gedeeld', 'mg', 'tabel.js'), 'utf8');
  assert.ok(!/\b(document|window|navigator|localStorage)\b\s*\./.test(bron), 'geen DOM in gedeeld/');
});
