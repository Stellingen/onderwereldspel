/*
 * gedeeld/regels/justitie.js
 * Regels van politie en fiscus bij een klus die nog nergens anders stonden (ontwerp 01 §7.1 en §7.5).
 *
 *   ★★★★ en hoger: een mislukte klus is altijd opgepakt, en de cel duurt × 1,25 (01 §7.1).
 *   FIOD-dossier: +3 bij elke gelukte invloedklus (de +25 bij mislukken staat per klus in misdaden.js); 100 = inval (01 §7.5).
 *
 * De sterren zelf (hitte 20 / 40 / 60 / 80 / 95) staan in gedeeld/bronnen.js.
 * Draait in Node (CommonJS) en in de browser (OW.regels.justitie). Geen DOM.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.regels = wortel.OW.regels || {};
    wortel.OW.regels.justitie = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var J = Object.freeze({
    ALTIJD_PAK_STERREN: 4,
    ALTIJD_PAK_CEL: 1.25,
    FIOD_GELUKT: 3,
    FIOD_MAX: 100
  });

  // Pakkans na de regel bij vier sterren: wie gepakt kan worden (pak > 0), wordt bij ★★★★ en hoger altijd gepakt.
  function pakkans(pak, sterren) { return pak > 0 && sterren >= J.ALTIJD_PAK_STERREN ? 1 : pak; }

  // Celstraf in minuten na de regel bij vier sterren.
  function straf(celMinuten, sterren) { return celMinuten * (sterren >= J.ALTIJD_PAK_STERREN ? J.ALTIJD_PAK_CEL : 1); }

  // FIOD-teller na `erbij`, begrensd op 0..FIOD_MAX.
  function fiod(nu, erbij) { return Math.min(J.FIOD_MAX, Math.max(0, (nu || 0) + (erbij || 0))); }

  return { J: J, pakkans: pakkans, straf: straf, fiod: fiod };
});
