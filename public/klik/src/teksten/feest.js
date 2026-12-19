/* teksten/feest.js (eenvoudronde E5, herontwerp "Feest"): de woorden van het rangmoment (ui/rang-op.js). Namen van klussen,
 * rangen en bedragen vult de code in uit de regels; hier staan alleen de woorden.
 *
 * In de browser: OW.teksten.feest. In Node: require. Alles gaat door scripts/tekst-check.js.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.teksten = wortel.OW.teksten || {};
    wortel.OW.teksten.feest = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  return {
    rangOp: {
      kop: 'Nieuwe rang',
      kopMeer: n => `${n} rangen omhoog`,
      lijst: 'Dit krijg je nu',
      klus: buit => (buit ? `Nieuwe klus, buit tot ${buit}` : 'Nieuwe klus'),
      open: 'Nu open',
      beloning: bedrag => `Beloning ${bedrag}`,
      beloningSub: 'Staat bij je geld',
      ster: 'Elke ster geeft je wat meer buit',
      leeg: 'Je klussen leveren meer op.',
      knop: 'Verder',
      tik: 'Tik ergens om verder te gaan'
    }
  };
});
