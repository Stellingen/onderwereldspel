/*
 * gedeeld/casino/kern.js (pakket M4-01)
 * Kleine gedeelde stukken voor de motoren: fouten met een code, een kopie van de toestand, het zicht als positieve lijst,
 * en geld in centen.
 *
 * Vorm van elke motor `gedeeld/casino/<spel>/v<n>.js` (ontwerp 07 §4.1):
 *   SPEL, VERSIE, MOTOR ('<spel>@<n>'), EENKLAP (true: klaar bij de start)
 *   start(r, params, inzet, keuze)   → toestand      r = de stroom van deze ronde vanaf het begin
 *   actie(toestand, actie, r)        → nieuwe toestand (de oude blijft ongewijzigd); r weer vanaf het begin
 *   zicht(toestand)                  → wat de browser mag zien: velden uit ZICHT_OPEN (open) of ZICHT_KLAAR (klaar)
 *   afronden(toestand, r)            → klaar volgens de regels van §4.5
 *   ZICHT_OPEN, ZICHT_KLAAR
 * Een toestand is gewone JSON (de server bewaart hem). Vaste velden: spel, motor, status ('open' of 'klaar'),
 * inzet (centen, alles wat is ingezet), uit (centen, null zolang open). Bedragen altijd in hele centen.
 * Motoren lezen geen klok, gebruiken geen Math.random en houden geen staat buiten de toestand.
 *
 * Draait in Node (CommonJS) en in de browser (OW.casino.kern). Geen DOM.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.casino = wortel.OW.casino || {};
    wortel.OW.casino.kern = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  // Foutcodes die de server doorgeeft (07 §4.3): keuze, inzet, stap, klaar, actie, beide_kanten, …
  function fout(code, tekst) {
    var e = new Error(tekst || code);
    e.code = code;
    return e;
  }

  function kopie(t) { return JSON.parse(JSON.stringify(t)); }

  function kies(v, lijst) {
    var uit = {};
    for (var i = 0; i < lijst.length; i++) if (Object.prototype.hasOwnProperty.call(v, lijst[i])) uit[lijst[i]] = v[lijst[i]];
    return uit;
  }

  function isCent(x) { return Number.isSafeInteger(x) && x >= 0; }

  function eisInzet(inzet, magNul) {
    if (!isCent(inzet) || (!magNul && inzet === 0)) throw fout('inzet', 'inzet moet een heel aantal centen zijn');
  }

  // inzet in centen × h honderdsten, naar beneden op een cent (bij een inzet in hele euro's is dat altijd exact)
  function uitH(inzet, h) { return Math.floor(inzet * h / 100); }

  function eisOpen(t) { if (t.status !== 'open') throw fout('klaar', 'de ronde is al klaar'); }

  function nieuw(spel, versie, inzet) {
    return { spel: spel, motor: spel + '@' + versie, status: 'open', inzet: inzet, uit: null };
  }

  function klaar(t, uit) {
    t.status = 'klaar';
    t.uit = uit;
    return t;
  }

  return { fout: fout, kopie: kopie, kies: kies, isCent: isCent, eisInzet: eisInzet, uitH: uitH, eisOpen: eisOpen, nieuw: nieuw,
    klaar: klaar };
});
