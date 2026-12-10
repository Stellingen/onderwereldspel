/*
 * gedeeld/data/panden.js (pakket M2-03)
 * De 8 soorten panden (ontwerp 01 §9.9, namen en stadsdelen uit FEITEN §7.4 met D92).
 *
 * - Prijs = basisprijs × de vastgoedindex van het stadsdeel (markt, M2-01). Zonder koers is de index 1.
 * - Huur bruto 0,8% per dag, onderhoud 0,1%, 20% belasting over het verschil: netto 0,56% per dag van de aankoopprijs,
 *   op de klok van de server (zelfde rekensom als de kas van een zaak, gedeeld/data/zaken.js opbrengst).
 * - Kopen: 4% overdrachtsbelasting. Verkopen: 1% notaris, pas na 72 uur houden (TIMERS.vastgoedHouden).
 * - Hooguit 5 panden voor iedereen. Witwasroute 5: hooguit 30% van de koopsom zwart (server/routes/witwas.js).
 *
 * Draait in Node en in de browser (OW.data.panden). Geen DOM.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak(wortel);
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.data = wortel.OW.data || {};
    wortel.OW.data.panden = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var P = Object.freeze({
    MAX: 5,
    HUUR: 0.008, ONDERHOUD: 0.001, BELASTING: 0.2,     // netto per dag = (0,8% − 0,1%) × 0,8 = 0,56%
    OVERDRACHT: 0.04, NOTARIS: 0.01,
    ZWART_MAX: 0.30,                                   // witwasroute 5
    INDEX_BASIS: 100                                   // koers van een vastgoedindex bij de start (index = koers / 100)
  });

  // Vastgoedindex per stadsdeel: het fonds in de markt (M2-01) waarvan de koers de prijs beweegt.
  var STADSDELEN = Object.freeze({
    maasoever: Object.freeze({ naam: 'Maasoever', index: 'VG_MAAS' }),
    werfstad: Object.freeze({ naam: 'Werfstad', index: 'VG_WERF' }),
    grachtenring: Object.freeze({ naam: 'Grachtenring', index: 'VG_GRACHT' })
  });

  // [id, naam, stadsdeel, vanaf rang, basisprijs in euro]
  var LIJST = [
    ['garagebox', 'Garagebox in Delfshoek', 'maasoever', 6, 40000],
    ['studio', 'Studio in de Tunnelbuurt', 'werfstad', 6, 200000],
    ['bovenwoning', 'Bovenwoning in De Haak', 'maasoever', 7, 390000],
    ['rijtjeshuis', 'Rijtjeshuis in Rijnstad', 'werfstad', 8, 500000],
    ['grachtenpand', 'Grachtenpand', 'grachtenring', 11, 1800000],
    ['bedrijfshal', 'Bedrijfshal Wielhaven', 'maasoever', 13, 2800000],
    ['kantoorpand', 'Kantoorpand De Zuidkant', 'grachtenring', 15, 6700000],
    ['woontoren', 'Woontoren-etage Kop van de Maas', 'maasoever', 17, 13000000]
  ];

  var PANDEN = Object.freeze(LIJST.map(function (x) {
    return Object.freeze({ id: x[0], naam: x[1], stadsdeel: x[2], rang: x[3], basis: x[4] * 100 });
  }));
  var PER_ID = Object.create(null);
  PANDEN.forEach(function (p) { PER_ID[p.id] = p; });

  function pand(id) { return (typeof id === 'string' && PER_ID[id]) || null; }
  function indexFonds(p) { return STADSDELEN[p.stadsdeel].index; }

  // Prijs in hele centen bij een index (1 = basis).
  function prijs(p, index) { return Math.round(p.basis * (index > 0 ? index : 1)); }
  // Netto per dag in hele centen van een aankoopprijs.
  function nettoPerDag(aankoop) { return Math.floor(aankoop * (P.HUUR - P.ONDERHOUD) * (1 - P.BELASTING)); }
  function overdracht(koopsom) { return Math.ceil(koopsom * P.OVERDRACHT); }
  function notaris(waarde) { return Math.ceil(waarde * P.NOTARIS); }
  function zwartMax(koopsom) { return Math.floor(koopsom * P.ZWART_MAX); }

  return {
    P: P, STADSDELEN: STADSDELEN, PANDEN: PANDEN,
    pand: pand, indexFonds: indexFonds, prijs: prijs, nettoPerDag: nettoPerDag, overdracht: overdracht, notaris: notaris,
    zwartMax: zwartMax
  };
});
