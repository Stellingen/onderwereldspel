/*
 * gedeeld/regels/eenheden.js
 * De rekeneenheden van de economie (FEITEN §1, ontwerp 01 §0 en §1).
 *
 * Alle bedragen zijn in CENTEN. W, U en I rekenen exact (een kommagetal); pas een bedrag dat geboekt of getoond wordt,
 * gaat door `centen()` naar een heel getal. Dit is de enige plek met een macht van de rang: W en X (01 §0).
 *
 * Draait in Node (CommonJS) en in de browser (bundel `kern`, als OW.regels.eenheden). Geen DOM.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.regels = wortel.OW.regels || {};
    wortel.OW.regels.eenheden = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var RANGEN = 20;            // rang 0 tot en met 19
  var W_BASIS = 1000;         // W(0) = € 10 = 1.000 cent
  var W_GROEI = 1.3;
  var X_GROEI = 1.12;
  var UUR_ENERGIE = 60;       // U(r) = 60 × W(r)
  var DAG_ENERGIE = 1000;     // I(r) = 1.000 × W(r)
  var PLAFOND_CENT = 1e15;    // hoogste saldo per rekening (D22; besluit van de groepseigenaar, ruim binnen 2^53)
  var STARTGELD_W = 25;       // startgeld: 25 × W(0) = € 250 contant zwart bij registreren (D102; eenvoudronde 19 dec)

  function rang(r) {
    if (typeof r !== 'number' || !Number.isInteger(r) || r < 0 || r >= RANGEN) {
      throw new RangeError('rang moet een geheel getal van 0 tot en met 19 zijn, niet ' + r);
    }
    return r;
  }

  // Rangwaarde: verwachte zwarte buit per energiepunt van de beste klus op rang r, in cent (exact).
  function W(r) { return W_BASIS * Math.pow(W_GROEI, rang(r)); }
  // Uurinkomen in cent (exact).
  function U(r) { return UUR_ENERGIE * W(r); }
  // Daginkomen in cent (exact).
  function I(r) { return DAG_ENERGIE * W(r); }
  // XP per energiepunt van de beste klus.
  function X(r) { return Math.pow(X_GROEI, rang(r)); }

  // Een bedrag in cent naar hele centen (half naar boven). Gooit bij iets wat geen eindig getal is.
  function centen(x) {
    if (typeof x !== 'number' || !isFinite(x)) throw new TypeError('bedrag is geen eindig getal: ' + x);
    var c = Math.round(x);
    if (Math.abs(c) > PLAFOND_CENT) throw new RangeError('bedrag boven het plafond: ' + x);
    return c === 0 ? 0 : c; // nooit -0
  }

  function isCent(x) { return Number.isSafeInteger(x) && Math.abs(x) <= PLAFOND_CENT; }

  // Startgeld in hele centen (D102): gelijk voor iedereen, ook voor leden (FEITEN §3).
  var STARTGELD_CENT = centen(STARTGELD_W * W_BASIS);

  return {
    RANGEN: RANGEN,
    W_BASIS: W_BASIS,
    W_GROEI: W_GROEI,
    X_GROEI: X_GROEI,
    UUR_ENERGIE: UUR_ENERGIE,
    DAG_ENERGIE: DAG_ENERGIE,
    PLAFOND_CENT: PLAFOND_CENT,
    STARTGELD_W: STARTGELD_W,
    STARTGELD_CENT: STARTGELD_CENT,
    rang: rang,
    W: W,
    U: U,
    I: I,
    X: X,
    centen: centen,
    isCent: isCent
  };
});
