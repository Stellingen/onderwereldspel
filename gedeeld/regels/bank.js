/*
 * gedeeld/regels/bank.js (uit server/routes/bank.js gehaald bij de integratie van M2-02)
 * De getallen van de bank: sparen, deposito's, leningen, woekeraar en de kluis thuis (ontwerp 01 §8, §9.1 tot §9.3, §9.10;
 * FEITEN §4, D92, D117). Rendement per dag: sparen 0,10% < deposito 0,20% tot 0,35% < leenrente 0,70% (bank) en 2%
 * (woekeraar). Rente krijgt 20% bronheffing (01 §9.10). Plafonds gelijk voor iedereen (besluit C).
 * Bedragen in hele centen, rentes als deel per dag (deposito: totaal over de looptijd in 1/10.000).
 * Draait in Node (CommonJS) en in de browser (OW.regels.bank). Geen DOM.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.regels = wortel.OW.regels || {};
    wortel.OW.regels.bank = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  return Object.freeze({
    BRONHEFFING: 0.20,
    SPAAR: Object.freeze({ rente: 0.001, plafondI: 10, vanafRang: 2 }),
    DEPOSITO: Object.freeze({
      looptijden: Object.freeze({ 1: 20, 3: 75, 7: 210, 14: 490 }),   // rente totaal in 1/10.000
      min: 100000,                                                       // € 1.000
      plafondI: 15, boete: 0.01, vanafRang: 3
    }),
    LENING: Object.freeze({
      bank: Object.freeze({ vanafRang: 11, rente: 0.007, dagen: 14, laat: 0.005, verkoopNaDagen: 3, verkoopTegen: 0.8,
        deel: 0.4, onderpandDeel: 0.6, munt: 'bank', in: 'lening_in', uit: 'lening_aflos' }),
      woeker: Object.freeze({ vanafRang: 4, rente: 0.02, dagen: 7, maxI: 3, knokHp: 40, knokFactor: 1.5, blokDagen: 7,
        munt: 'zwart', in: 'woeker_in', uit: 'woeker_aflos' })
    }),
    KLUIS: Object.freeze({
      vanafRang: 1,
      ruimte: Object.freeze([0, 1000000, 10000000, 100000000, 1000000000, 5000000000]),   // € 10.000 tot € 50 mln
      kosten: Object.freeze([0, 200000, 2500000, 30000000, 350000000, 2000000000])        // € 2.000 tot € 20 mln (wit)
    })
  });
});
