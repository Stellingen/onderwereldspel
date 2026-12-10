/* mg/mg-oordeel.js (M1-09, ontwerp 02 §4.1 en §4.2, advies 02-techniek/10 §3.1, §3.2 en §4).
 *
 * Het ene oordeel van elk timingspel. Alle getallen komen uit de minigametabel (gedeeld/mg/tabel.js, OW.mg.tabel):
 * de vensters per spel en niveau, de ondergrens (±60 ms toets, ±75 ms tik), de late kant × 1,2 zolang er niet gekalibreerd
 * of bijgesteld is en + 8 ms bij een grove klok. Hier staat geen enkel venster dubbel.
 *
 *   MG.bronVenster(bron)                'toets' | 'tik': muis telt als toets (zelfde basis), pen en vinger als tik
 *   MG.venster(st, bron, {gekalibreerd, ruw})
 *                                       → {vroeg, laat, precies} in ms rond het doel, na correctie
 *   MG.oordeel(tDoel, ev, venster)      → {fout, raak, precies, kant}; fout = ev.t − tDoel in ms
 *   MG.reactieVenster(st, bron)         → {tot, precies}: reactiespellen, tijd na het teken die nog telt
 *
 * Geen DOM, geen canvas: draait ook in Node (de bots en de test), in een vm met alleen OW en MG.
 */
(function (w) {
  'use strict';
  const MG = w.MG = w.MG || {};

  function tabel() {
    const t = w.OW && w.OW.mg && w.OW.mg.tabel;
    if (!t) throw new Error('MG: de minigametabel (gedeeld/mg/tabel.js) ontbreekt');
    return t;
  }
  MG.tabel = tabel;

  MG.bronVenster = bron => (bron === 'tik' ? 'tik' : 'toets');

  MG.venster = function (st, bron, o) {
    o = o || {};
    const T = tabel();
    const b = MG.bronVenster(bron);
    if (!st.venster) throw new Error(`MG.venster: ${st.spel} is geen timingspel`);
    const ruw = o.ruw ? T.CORRECTIE.ruweKlok : 0;
    // de ondergrens geldt altijd, ook als een stand (rang, makkelijk, ruim) er ooit onder zou komen
    const h = Math.max(T.TIMING.ondergrens[b], st.venster[b]);
    return {
      vroeg: h + ruw,
      laat: h * (o.gekalibreerd ? 1 : T.CORRECTIE.laatOngekalibreerd) + ruw,
      precies: st.precies[b]
    };
  };

  MG.oordeel = function (tDoel, ev, v) {
    const fout = ev.t - tDoel;
    const raak = fout >= -v.vroeg - 1e-9 && fout <= v.laat + 1e-9;
    return { fout, raak, precies: raak && Math.abs(fout) <= v.precies + 1e-9, kant: fout < 0 ? 'vroeg' : 'laat' };
  };

  MG.reactieVenster = function (st, bron) {
    const T = tabel();
    const b = MG.bronVenster(bron);
    if (!st.reactie) throw new Error(`MG.reactieVenster: ${st.spel} is geen reactiespel`);
    return { tot: Math.max(T.REACTIE.ondergrens[b], st.reactie[b]), precies: st.reactie.precies };
  };
})(globalThis);
