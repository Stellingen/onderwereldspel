/*
 * gedeeld/grenzen.js (pakket M1-06)
 * Grenzen per opdracht, voor de server en de tests (advies 02-techniek/05-valsspelen §3.3, ontwerp 02 §6.2).
 * De server controleert hiermee; de browser mag ze gebruiken om een knop alvast uit te zetten, maar beslist niets.
 *
 * Getallen die elders al staan (zoals het buitplafond ×2,0 in regels/kans.js) worden hier gelezen, niet gekopieerd.
 * Draait in Node (CommonJS) en in de browser (OW.grenzen). Geen DOM.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak(wortel);
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.grenzen = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function (wortel) {
  'use strict';

  function neem(naam) {
    if (typeof module === 'object' && module && module.exports && typeof require === 'function') return require('./regels/' + naam);
    return wortel.OW.regels[naam];
  }

  var MIN = 60 * 1000, UUR = 60 * MIN;

  var G = Object.freeze({
    // Hoogste saldo per rekening in hele centen: PLAFOND_CENT uit regels/eenheden.js (1e15, FEITEN §1), hier gelezen en
    // niet gekopieerd. server/lib/boek.js weigert elke boeking die erboven komt. In de browser moet de bundel
    // regels/eenheden.js dus vóór dit bestand laden.
    SALDO_MAX: neem('eenheden').PLAFOND_CENT,
    // Elke boekende POST: een ULID als opdrachtsleutel, 72 uur bewaard; zelfde sleutel = zelfde antwoord.
    OPDRACHT_SLEUTEL: /^[0-9A-HJKMNP-TV-Z]{26}$/,
    OPDRACHT_BEWAAR_MS: 72 * UUR,
    // Sleutels in de tabel wacht: 'klus:zakkenrollen', 'reis', 'opkikker:koffie', ...
    WACHT_SLEUTEL: /^[a-z0-9_]{1,24}(:[a-z0-9_.-]{1,30})?$/,
    // Klus met ticket
    KLUS_START_MS: 2000,              // hooguit 1 start per 2 s (429)
    KLUS_OPEN_MAX: 1,                 // hooguit 1 open ticket (409)
    KLUS_EINDE_MIN_DEEL: 0.9,         // servertijd ≥ 0,9 × minDuur, anders 422
    KLUS_TEMPO_DEEL: 0.5,             // onder 0,5 × minDuur: s telt als 0,2, signaal tempo
    KLUS_OPEN_MAX_MS: 15 * MIN,       // daarna rondt de server af met s = 0,2
    KLUS_WEGLOPEN_S: 0.2,
    // Kopen, witwassen en codes
    KOPEN_PER_MIN: 10,
    WITWAS_MAX_DEEL: 0.88,            // ontvangen wit ≤ 0,88 × ingelegd zwart (FEITEN §4, D37: nooit onder 12%)
    CODES_PER_UUR: 10
  });

  // Totale vermenigvuldiger op de buit per boeking (kans.js); meer is een serverfout of misbruik (signaal invariant).
  function buitMax() { return neem('kans').G.BUIT_MAX; }

  function opdrachtSleutel(x) { return typeof x === 'string' && G.OPDRACHT_SLEUTEL.test(x); }
  function wachtSleutel(x) { return typeof x === 'string' && x.length <= 40 && G.WACHT_SLEUTEL.test(x); }

  // Een bedrag in hele centen dat geboekt mag worden: geheel, niet 0, hooguit SALDO_MAX groot.
  function bedrag(x, max) {
    var m = typeof max === 'number' ? max : G.SALDO_MAX;
    return typeof x === 'number' && Number.isSafeInteger(x) && x !== 0 && Math.abs(x) <= m;
  }

  return { G: G, buitMax: buitMax, opdrachtSleutel: opdrachtSleutel, wachtSleutel: wachtSleutel, bedrag: bedrag };
});
