'use strict';
// Bots voor de klus-minigames follow, safe, check en memory (M2-MG groep 3). Geen testbestand zelf (geen .test.js).
// Elke bot krijgt de staat van de logica en de speltijd en geeft geplande keuzes [{actie, t, waarde}] (zie MG.sim).
// `mens` speelt het spelersmodel van de tabel (02 §10.4) met de echte logica.
const H = require('./mg-klus-hulp');
const T = H.TABEL;
const KORTST = T.ANTWOORD.kortst * 1000;

function eenPerRonde(fn) {
  let gedaan = null;
  return (st, t) => {
    const k = fn.sleutel ? fn.sleutel(st) : st.ronde;
    if (st.fase === 'klaar' || k === gedaan) return null;
    const p = fn(st, t);
    if (p) gedaan = k;
    return p;
  };
}
const stamper = actie => () => { let volgende = 0; return (st, t) => (t >= volgende ? (volgende = t + 50, [{ actie, t, waarde: actie === 'kies' ? 0 : null }]) : null); };
const niets = () => () => null;

// ---- safe (timing)
const safe = {
  perfect: () => eenPerRonde(st => (st.fase === 'ronde' ? [{ actie: 'druk', t: st.doel }] : null)),
  niets, stamper: stamper('druk'),
  mens(speler, bron, zaad) {
    const M = T.MODEL.spelers[speler].timing[bron], X = T.MODEL.spel.safe, r = T.rng(zaad * 7919 + 13);
    return eenPerRonde(st => (st.fase === 'ronde' ? [{ actie: 'druk', t: st.doel + M.bias + M.sd * (X.sd || 1) * H.normaal(r) }] : null));
  }
};

// ---- follow (volg)
const follow = {
  perfect: () => eenPerRonde(st => (st.fase !== 'pauze' ? [{ actie: 'kies', t: st.vraag + 100, waarde: st.goed }] : null)),
  niets, stamper: stamper('kies'),
  gokker: () => eenPerRonde(st => (st.fase !== 'pauze' ? [{ actie: 'kies', t: st.vraag + KORTST, waarde: 0 }] : null)),
  mens(speler, bron, zaad) {
    const vm = T.MODEL.spelers[speler].volg, X = T.MODEL.spel.follow, M = T.MODEL.spelers[speler];
    const fk = X.e0 + M.keuze.fout * X.e1, r = T.rng(zaad * 7919 + 17);
    return eenPerRonde(st => {
      if (st.fase === 'pauze') return null;
      let mee = true;
      for (let j = 0; j < st.wissels; j++) if (vm.mu + vm.sd * H.normaal(r) > st.wisselDuur / 1000) { mee = false; break; }
      const goed = mee ? r() >= fk : r() < 1 / 3;
      const at = Math.max(0.25, vm.antwoord + (mee ? 0 : X.twijfel) + X.sd * H.normaal(r));
      if (st.antwoordMs != null && at * 1000 > st.antwoordMs) return [];
      return [{ actie: 'kies', t: st.vraag + at * 1000, waarde: goed ? st.goed : (st.goed + 1 + Math.floor(r() * 2)) % 3 }];
    });
  }
};

// ---- keuze: check en memory
function keuzeMens(id, n) {
  return (speler, bron, zaad) => {
    const M = T.MODEL.spelers[speler].keuze, X = T.MODEL.spel[id], mu = T.SPELLEN[id].mu;
    const fk = X.e0 + M.fout * X.e1, r = T.rng(zaad * 7919 + 19);
    let gekeken = false;
    const f = st => {
      if (st.fase === 'kijk') {
        if (gekeken) return null;
        gekeken = true;
        return [{ actie: 'klaar', t: Math.max(st.toonMin, st.toon * (X.kijk || 1)) }];
      }
      if (st.fase === 'pauze') return null;
      const a = Math.max(0.25, mu * M.tempo + (bron === 'tik' ? M.tikExtra : 0) + X.sd * M.spreiding * H.normaal(r));
      if (st.antwoordMs != null && a * 1000 > st.antwoordMs) return [];
      const goed = r() >= fk;
      return [{ actie: 'kies', t: st.begin + a * 1000, waarde: goed ? st.goed : (st.goed + 1 + Math.floor(r() * (n - 1))) % n }];
    };
    return eenPerRondeKeuze(f);
  };
}
// keuze: één keuze per vraag (de kijkfase van memory telt apart)
function eenPerRondeKeuze(f) {
  let gedaan = null;
  return (st, t) => {
    if (st.fase === 'klaar') return null;
    const k = st.fase === 'kijk' ? 'kijk' : st.fase === 'pauze' ? null : st.ronde;
    if (k == null || k === gedaan) return st.fase === 'kijk' ? f(st, t) : null;
    const p = f(st, t);
    if (p) gedaan = k;
    return p;
  };
}
function keuze(id, n) {
  return {
    perfect: () => eenPerRondeKeuze(st => (st.fase === 'kijk' ? [{ actie: 'klaar', t: st.toonMin }] : [{ actie: 'kies', t: st.begin + KORTST, waarde: st.goed }])),
    niets, stamper: stamper('kies'),
    gokker: () => eenPerRondeKeuze(st => (st.fase === 'kijk' ? [{ actie: 'klaar', t: st.toonMin }] : [{ actie: 'kies', t: st.begin + KORTST, waarde: 0 }])),
    mens: keuzeMens(id, n)
  };
}

module.exports = { safe, follow, check: keuze('check', 4), memory: keuze('memory', 3) };
