/* Persoon: haar (M3-03). Tijdelijke stand tijdens de bouw; de volledige versie volgt. */
(function (wortel) {
  'use strict';
  const NODE = typeof module === 'object' && module && module.exports;
  const uit = { teken() {} };
  if (NODE) module.exports = uit;
  else (wortel.OW.Persoon).haar = uit;
}(typeof globalThis !== 'undefined' ? globalThis : this));
