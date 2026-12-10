/*
 * gedeeld/data/woningen.js (pakket M2-03)
 * De 8 woningen, van Onder de brug (gratis) tot Landgoed, plus het penthouse voor High roller (ontwerp 01 §9.9,
 * FEITEN §7.4, D83, D122). Waar je woont, los van de panden.
 *
 * - Huren (per dag van de bank, de nachttaak boekt) of kopen (van de bank, daarna 0,05% per dag eigenaarslasten).
 * - Huur te laat: na 3 dagen achterstand uitgezet, terug naar Onder de brug.
 * - Effect: tank +0 tot +60, herstel van gezondheid +0% tot +100%, ruimte voor kluisniveau 1 tot 5.
 * - Penthouse: alleen High roller, zelfde tank en kluis als Landgoed (D122), zelfde prijs.
 * - Verhuizen uit een gekochte woning: verkocht voor 95% van de koopprijs (5% makelaar).
 *
 * Prijzen zijn een voorstel in I(r) van de rang waarop de woning open gaat (5 × I(r) kopen, 1% daarvan per dag huur),
 * zodat ze met de rest van de economie meeschalen. Ontwerp 01 noemt alleen de namen van de eerste en de laatste;
 * de tussenliggende namen volgen de adressen van 05 §7.
 *
 * Draait in Node en in de browser (OW.data.woningen). Geen DOM.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak(wortel);
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.data = wortel.OW.data || {};
    wortel.OW.data.woningen = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function (wortel) {
  'use strict';

  function neem(naam) {
    if (typeof module === 'object' && module && module.exports && typeof require === 'function') return require('../regels/' + naam);
    return wortel.OW.regels[naam];
  }
  // eenheden pas bij gebruik: in de bundel kan gedeeld/data/ vóór gedeeld/regels/ laden
  function E() { return neem('eenheden'); }

  var WN = Object.freeze({
    KOOP_I: 5,                 // koopprijs = 5 × I(vanaf)
    HUUR_DEEL: 0.01,           // huur per dag = 1% van de koopprijs
    LASTEN: 0.0005,            // eigenaarslasten per dag
    UITZETTEN_NA: 3,           // dagen achterstand
    MAKELAAR: 0.05,
    START: 'brug'
  });

  // [id, naam, vanaf rang, extra tank, herstel gezondheid (+deel), kluisniveau max, alleen tier]
  var LIJST = [
    ['brug', 'Onder de brug', 0, 0, 0, 1, null],
    ['kamer', 'Kamer in de Tunnelbuurt', 1, 5, 0.25, 1, null],
    ['appartement', 'Appartement', 3, 10, 0.35, 2, null],
    ['rijtjeshuis', 'Rijtjeshuis in Rijnstad', 6, 20, 0.50, 2, null],
    ['grachtenpand', 'Grachtenpand', 9, 30, 0.60, 3, null],
    ['villa', 'Villa aan de Rijnoever', 12, 40, 0.75, 4, null],
    ['landhuis', 'Landhuis', 15, 50, 0.90, 4, null],
    ['landgoed', 'Landgoed', 18, 60, 1.00, 5, null],
    ['penthouse', 'Penthouse De Wolk', 18, 60, 1.00, 5, 'hr']
  ];

  // De lijst wordt bij het eerste gebruik gemaakt (eenheden moeten dan geladen zijn).
  var WONINGEN = null, PER_ID = null;
  function lijst() {
    if (WONINGEN) return WONINGEN;
    WONINGEN = Object.freeze(LIJST.map(function (x) {
      var koop = x[2] === 0 ? 0 : E().centen(WN.KOOP_I * E().I(x[2]));
      return Object.freeze({
        id: x[0], naam: x[1], rang: x[2], tank: x[3], herstel: x[4], kluisMax: x[5], tier: x[6],
        koop: koop, huur: E().centen(koop * WN.HUUR_DEEL)
      });
    }));
    PER_ID = Object.create(null);
    WONINGEN.forEach(function (w) { PER_ID[w.id] = w; });
    return WONINGEN;
  }

  function woning(id) { lijst(); return (typeof id === 'string' && PER_ID[id]) || null; }
  function lasten(w) { return E().centen(w.koop * WN.LASTEN); }
  function terug(w) { return Math.floor(w.koop * (1 - WN.MAKELAAR)); }

  // Wat de woning doet voor de bronnen (gedeeld/bronnen.js: woning = extra tank, hpBonus = herstel).
  function effect(id) {
    var w = woning(id) || woning(WN.START);
    return { woning: w.tank, hpBonus: w.herstel, kluisMax: w.kluisMax };
  }

  var uit = { WN: WN, woning: woning, lasten: lasten, terug: terug, effect: effect };
  Object.defineProperty(uit, 'WONINGEN', { enumerable: true, get: lijst });
  return uit;
});
