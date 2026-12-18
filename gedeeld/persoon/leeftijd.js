/* Leeftijd van het personage uit de rang (besluit eigenaar 18 december, docs/revamp/bouw/STIJL.md).
 *
 * De speler kiest zijn leeftijd niet: hoe hoger de rang, hoe ouder hij eruitziet. Twintig rangen (gedeeld/regels/rangen.js,
 * nr 0..19) verdeeld over vijf trappen van vier rangen. De tekenaar (public/klik/src/persoon/man/) krijgt alleen de trap.
 *
 *   trapVanRang(rang)  → 0..4   (rang 0..19; daarboven of eronder wordt afgekapt; sterren na Peetvader blijven trap 4)
 *   TRAPPEN[trap]      → { trap, jaar, naam }
 *
 * Draait in Node (CommonJS) en in de browser (OW.PersoonLeeftijd). Geen DOM.
 */
(function (wortel, maak) {
  'use strict';
  const mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else { wortel.OW = wortel.OW || {}; wortel.OW.PersoonLeeftijd = mod; }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const RANGEN = 20, PER_TRAP = 4;
  const TRAPPEN = Object.freeze([
    Object.freeze({ trap: 0, jaar: 22, naam: 'begin twintig' }),
    Object.freeze({ trap: 1, jaar: 30, naam: 'rond dertig' }),
    Object.freeze({ trap: 2, jaar: 40, naam: 'rond veertig' }),
    Object.freeze({ trap: 3, jaar: 50, naam: 'rond vijftig' }),
    Object.freeze({ trap: 4, jaar: 60, naam: 'rond zestig' }),
  ]);
  function trapVanRang(rang) {
    const r = Math.floor(Number(rang) || 0);
    return Math.max(0, Math.min(TRAPPEN.length - 1, Math.floor(Math.max(0, Math.min(RANGEN - 1, r)) / PER_TRAP)));
  }
  return { trapVanRang, TRAPPEN, PER_TRAP };
});
