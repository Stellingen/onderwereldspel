/*
 * gedeeld/casino/motoren.js (pakket M4-01)
 * Alle motoren op naam: motor('blackjack@1') of motor('blackjack', 1). Oude versies blijven hier altijd staan, zodat elke
 * ronde in `casino_ronde` na te rekenen blijft (advies 07-casino/09 §3.1). Een nieuwe versie is een nieuw bestand
 * `<spel>/v<n>.js` en een regel erbij; HUIDIG zegt welke versie nieuwe rondes krijgen.
 *
 * In de browser laadt de bundel eerst kern.js, poker.js en de motorbestanden (die zetten zich in OW.casino.motor);
 * dit bestand zoekt daar. Draait in Node (CommonJS) en in de browser (OW.casino.motoren). Geen DOM.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak(wortel);
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.casino = wortel.OW.casino || {};
    wortel.OW.casino.motoren = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function (wortel) {
  'use strict';

  var SPELLEN = ['suikerbaron', 'visdief', 'draak', 'hoogvlieger', 'mijnenveld', 'kraslot', 'blackjack', 'roulette', 'videopoker',
    'baccarat', 'holdem', 'rad'];
  // alle versies per spel; de laatste is de huidige
  var VERSIES = {
    suikerbaron: [1], visdief: [1], draak: [1], hoogvlieger: [1], mijnenveld: [1], kraslot: [1], blackjack: [1], roulette: [1],
    videopoker: [1], baccarat: [1], holdem: [1], rad: [1]
  };
  var HUIDIG = {};
  SPELLEN.forEach(function (s) { HUIDIG[s] = s + '@' + VERSIES[s][VERSIES[s].length - 1]; });

  var knoop = typeof module === 'object' && module && module.exports && typeof require === 'function';

  function motor(naam, versie) {
    var id = versie == null ? String(naam) : naam + '@' + versie;
    var deel = id.split('@'), spel = deel[0], v = Number(deel[1]);
    if (!VERSIES[spel] || VERSIES[spel].indexOf(v) < 0) return null;
    if (knoop) return require('./' + spel + '/v' + v + '.js');
    var M = wortel.OW && wortel.OW.casino && wortel.OW.casino.motor;
    return (M && M[id]) || null;
  }

  function alle() {
    var uit = [];
    SPELLEN.forEach(function (s) { VERSIES[s].forEach(function (v) { uit.push(s + '@' + v); }); });
    return uit;
  }

  return { SPELLEN: SPELLEN, VERSIES: VERSIES, HUIDIG: HUIDIG, motor: motor, alle: alle };
});
