/*
 * gedeeld/data/autos.js (pakket M2-03)
 * Auto's als bezit: 6 klassen (ontwerp 01 §9.9).
 *
 * - Waarde = basis × klasse-index van de markt × staat × 0,998^dagen (afschrijving 0,2% per dag).
 * - Stalling 0,05% van de waarde per dag, van de bank (de nachttaak boekt).
 * - Garage 4 / 8 / 12 auto's (LID.garage): verzamelen, geen inkomen. Je beste auto geeft +2 tot +10 vluchtkans.
 * - Afzet: heler (zwart, 70%, direct), particulier met papieren (wit, 75%; voor een gestolen auto is dat witwasroute 6,
 *   2 per dag), sloop (zwart, 40%, hitte −10).
 * Basisbedragen zijn een voorstel (ontwerp 01 noemt alleen de klassen).
 *
 * Een auto staat in `bezit` als soort 'auto', ref = klasse, inleg = basis in centen, data = { staat, gestolen, model }.
 * Draait in Node en in de browser (OW.data.autos). Geen DOM.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.data = wortel.OW.data || {};
    wortel.OW.data.autos = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var DAG_MS = 24 * 3600 * 1000;

  var A = Object.freeze({
    AFSCHRIJVING: 0.002, STALLING: 0.0005,
    HELER: 0.70, PARTICULIER: 0.75, SLOOP: 0.40, SLOOP_HITTE: -10,
    PAPIEREN_PER_DAG: 2,
    INDEX_BASIS: 100
  });

  // [id, naam, vanaf rang, basis in euro, vluchtkans]
  var LIJST = [
    ['brik', 'Brik', 0, 2000, 2],
    ['stad', 'Stadsauto', 2, 8000, 4],
    ['midden', 'Middenklasse', 4, 25000, 5],
    ['sport', 'Sport', 8, 90000, 7],
    ['luxe', 'Luxe', 12, 250000, 8],
    ['exoot', 'Exoot', 16, 900000, 10]
  ];
  var KLASSEN = Object.freeze(LIJST.map(function (x) {
    return Object.freeze({ id: x[0], naam: x[1], rang: x[2], basis: x[3] * 100, vlucht: x[4], index: 'AU_' + x[0].toUpperCase() });
  }));
  var PER_ID = Object.create(null);
  KLASSEN.forEach(function (k) { PER_ID[k.id] = k; });

  function klasse(id) { return (typeof id === 'string' && PER_ID[id]) || null; }

  // Waarde in hele centen. auto = { basis (centen), staat 0..1, deel 0..1, sinds (ms) }, index = klasse-index (1 = basis).
  // `deel`: een gestolen auto zonder papieren is maar een deel van een gewone auto in dezelfde staat waard (routes/autos.js
  // trek: zo blijft de opbrengst van carjacken gelijk, terwijl de staat geloofwaardig is). Zonder deel: 1.
  function waarde(auto, index, t) {
    var dagen = Math.max(0, (t - auto.sinds) / DAG_MS);
    var staat = typeof auto.staat === 'number' ? Math.min(1, Math.max(0, auto.staat)) : 1;
    var deel = typeof auto.deel === 'number' ? Math.min(1, Math.max(0, auto.deel)) : 1;
    return Math.floor(auto.basis * (index > 0 ? index : 1) * staat * deel * Math.pow(1 - A.AFSCHRIJVING, dagen));
  }
  function stalling(w) { return Math.floor(w * A.STALLING); }
  function afzet(w, via) {
    var f = via === 'heler' ? A.HELER : via === 'sloop' ? A.SLOOP : via === 'particulier' ? A.PARTICULIER : 0;
    return Math.floor(w * f);
  }

  return { A: A, KLASSEN: KLASSEN, klasse: klasse, waarde: waarde, stalling: stalling, afzet: afzet };
});
