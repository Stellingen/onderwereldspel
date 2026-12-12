'use strict';
// Hulp voor servertests (A2-9): een echte opname van een minigame, zoals de browser hem nu meestuurt (MG.drukRegel plus v,
// de stap waarin de logica de druk kreeg), gespeeld met het zaad en de stand van een ticket. Sinds de server naspeelt
// (server/lib/naspelen.js) telt alleen wat in de opname staat; verzonnen tellingen kunnen niet meer.
//
//   opname(tabel, { zaad, mg, logica?, treffers?, bot? }) → { treffers, missers, fouten, precies, duur_ms, s, drukken, kalibratie }
//     tabel    id in de minigametabel (lock, grab, ontsnap, bajes-was, oefen, opdracht, ...)
//     logica   naam in gedeeld/mg/ of {bajeswerk: variant}; standaard de tabel (bajes-<v>: de variant)
//     treffers hoeveel rondes de bot goed speelt (standaard allemaal); daarna drukt hij niets meer
//     bot      'perfect' (standaard) of 'niets'
// Een lijf voor een einde-route: Object.assign({ ticket }, opname(...)).

const N = require('../../server/lib/naspelen');
const G5 = require('../speel/mg/mg-groep5-hulp');

// het moment en de keuze van een perfecte druk bij deze stand van het spel (of null)
function doel(tabel, st) {
  const g5 = G5.doel(tabel, st);
  if (g5) return g5;
  switch (tabel) {
    case 'grab': return st.fase === 'ronde' ? { actie: 'druk', t: st.teken + 150 } : null;
    case 'talk': return st.fase === 'ronde' ? { actie: 'kies', t: st.begin + 200, waarde: st.vraag.goed } : null;
    case 'lock': case 'deal': case 'saw': case 'safe':
      return st.fase === 'ronde' && typeof st.doel === 'number' ? { actie: 'druk', t: st.doel } : null;
  }
  return null;
}

function opname(tabel, o = {}) {
  const { MG, T } = N.laadKern();
  const logicaSpec = o.logica || (tabel.startsWith('bajes-') ? { bajeswerk: tabel.slice(6) } : tabel);
  const L = N.logicaVan(logicaSpec);
  const opties = Object.assign({}, o.mg || {}, { zaad: o.zaad >>> 0, mg: tabel });
  const st = T.stand(tabel, opties);
  const verwerkt = new Map();
  const sim = MG.maakSim({ def: { logica: L }, id: tabel, tabelId: tabel, st, zaad: o.zaad >>> 0, opties,
    venster: b => MG.venster(st, b, { gekalibreerd: true, ruw: false }),
    haken: { verwerkt: ev => verwerkt.set(ev.id, Math.round(sim.t * 10) / 10) } });
  const max = o.treffers == null ? st.rondes : o.treffers;
  const gedaan = new Set();
  let id = 0;
  while (!sim.klaar && sim.t < 600000) {
    const s = sim.spel.staat();
    const ronde = s.ronde == null ? 0 : s.ronde;
    if (o.bot !== 'niets' && gedaan.size < max) {
      const d = doel(tabel, s);
      const k = d ? (d.sleutel || ronde + '|' + d.actie) : null;
      if (d && !gedaan.has(k)) {
        gedaan.add(k);
        const t = Math.max(sim.t, d.t == null ? sim.t : d.t);
        sim.geef({ id: ++id, actie: d.actie, waarde: d.waarde == null ? null : d.waarde, t, t_ruw: t, bron: 'toets', x: null, y: null, los: false });
      }
    }
    sim.tot(sim.t + MG.STAP);
  }
  const u = sim.uitslag();
  // v (de stap waarin de logica de druk kreeg) zet het raamwerk zelf sinds A2-5 (mg-lus.js); een ouder raamwerk: hier
  const drukken = u.drukken.map((r, i) => (r.length >= 8 ? r : r.concat([verwerkt.has(i + 1) ? verwerkt.get(i + 1) : null])));
  const sMin = T.score(tabel, Object.assign({}, u, { duur_ms: Math.max(u.duur_ms, st.minDuurMs || 0) }), st);
  return { treffers: u.treffers, missers: u.missers, fouten: u.fouten, precies: u.precies, duur_ms: u.duur_ms, s: sMin, drukken,
    kalibratie: { ruw: false, toets: { ms: 15, gekalibreerd: true }, tik: { ms: 45, gekalibreerd: true }, muis: { ms: 15, gekalibreerd: true } } };
}

module.exports = { opname, doel };
