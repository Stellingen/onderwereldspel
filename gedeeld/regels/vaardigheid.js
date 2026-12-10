/*
 * gedeeld/regels/vaardigheid.js
 * Training en vakmanschap: de twee soorten in de tabel `vaardigheid` (ontwerp 01 §4.2 en §4.3, FEITEN §3.1).
 *
 * Training: 8 vaardigheden, level 0 tot 25. Een level duurt TIMERS.training (10 × (1 + L/4) min, ×L voor het
 * lidmaatschap; staat in tijden.js), kost 100 × 1,35^L euro (zwart) en geeft 10 × X(r) XP zonder energie (met de
 * daggrens uit rangen.js). Plekken en wachtrij per plek staan in LID (trainingPlekken, trainingWachtrij).
 * Kans op klussen: +0,4 per level op de soorten in SOORT, samen hooguit +10 (kans.js begrenst G.TRAINING).
 * Vakmanschap: per klus sterren bij 5 / 20 / 50 / 120 / 250 geslaagde, gespeelde pogingen (overslaan telt niet).
 *
 * De sleutels zijn die van de tabel `vaardigheid` (soort 'training'): conditie, kracht, behendigheid, techniek, charisma,
 * rijden, schieten, handel. De klusroute leest kracht, behendigheid, techniek, charisma, rijden en schieten.
 *
 * Draait in Node (CommonJS) en in de browser (OW.regels.vaardigheid). Geen DOM.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak(wortel);
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.regels = wortel.OW.regels || {};
    wortel.OW.regels.vaardigheid = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function (wortel) {
  'use strict';

  function neem(naam) {
    if (typeof module === 'object' && module && module.exports && typeof require === 'function') return require('./' + naam);
    return wortel.OW.regels[naam];
  }

  var VAARDIGHEDEN = Object.freeze(['conditie', 'kracht', 'behendigheid', 'techniek', 'charisma', 'rijden', 'schieten', 'handel']);

  var TRAINING = Object.freeze({
    NIVEAU_MAX: 25,
    VANAF_RANG: 1,                         // Straatschoffie (FEITEN §2: training vanaf rang 1)
    KANS_PER_NIVEAU: 0.4,                  // 01 §4.3: +0,4 kans per level op de soorten in SOORT
    // 01 §4.3: welke vaardigheid kans geeft op welke soort klus
    SOORT: Object.freeze({
      straat: Object.freeze(['behendigheid']),
      kraak: Object.freeze(['behendigheid', 'techniek']),
      geweld: Object.freeze(['kracht', 'schieten']),
      fraude: Object.freeze(['techniek']),
      invloed: Object.freeze(['charisma']),
      smokkel: Object.freeze(['rijden'])
    }),
    PRIJS_BASIS_CENT: 10000,               // € 100 voor level 0 → 1
    PRIJS_GROEI: 1.35,                     // × 1,35 per level (€ 100 tot ± € 134.000)
    XP_PER_NIVEAU_X: 10                    // 10 × X(r) per level (01 §3), XP zonder energie
  });

  var VAK = Object.freeze({
    DREMPELS: Object.freeze([5, 20, 50, 120, 250])    // 01 §4.2: ★ tot ★★★★★ bij zoveel geslaagde pogingen
  });

  // Prijs per level als tabel, door herhaald vermenigvuldigen (geen macht van de rang; die staan alleen in eenheden.js).
  var PRIJS = (function () {
    var uit = [], f = 1;
    for (var l = 0; l < TRAINING.NIVEAU_MAX; l++) { uit.push(TRAINING.PRIJS_BASIS_CENT * f); f *= TRAINING.PRIJS_GROEI; }
    return uit;
  })();

  function isVaardigheid(v) { return VAARDIGHEDEN.indexOf(v) >= 0; }

  function niveauGetal(x) {
    var n = typeof x === 'number' && isFinite(x) ? Math.floor(x) : 0;
    return n < 0 ? 0 : n > TRAINING.NIVEAU_MAX ? TRAINING.NIVEAU_MAX : n;
  }

  // Prijs in hele centen van level `niveau` naar `niveau + 1`; null boven het maximum.
  function prijs(niveau) {
    var l = niveauGetal(niveau);
    if (l >= TRAINING.NIVEAU_MAX) return null;
    return neem('eenheden').centen(PRIJS[l]);
  }

  // Duur in seconden van level `niveau` naar `niveau + 1` voor dit lidmaatschap (TIMERS.training).
  function duur(niveau, tier) { return neem('tijden').duur('training', tier, { niveau: niveauGetal(niveau) }); }

  // XP voor één level op rang r (vóór de daggrens van rangen.xpBuitenKlus).
  function xp(r) { return TRAINING.XP_PER_NIVEAU_X * neem('eenheden').X(r); }

  // Kanspunten uit training voor een soort klus. niveaus = { kracht: 3, ... } of een functie (sleutel → niveau).
  function kans(soort, niveaus) {
    var lijst = TRAINING.SOORT[soort] || [];
    var som = 0;
    for (var i = 0; i < lijst.length; i++) {
      var n = typeof niveaus === 'function' ? niveaus(lijst[i]) : (niveaus || {})[lijst[i]];
      som += TRAINING.KANS_PER_NIVEAU * niveauGetal(n);
    }
    return som;
  }

  // Sterren vakmanschap (0..5) bij zoveel geslaagde pogingen.
  function vakSterren(punten) {
    var n = 0;
    for (var i = 0; i < VAK.DREMPELS.length; i++) if (punten >= VAK.DREMPELS[i]) n = i + 1;
    return n;
  }

  return {
    VAARDIGHEDEN: VAARDIGHEDEN, TRAINING: TRAINING, VAK: VAK,
    isVaardigheid: isVaardigheid, prijs: prijs, duur: duur, xp: xp, kans: kans, vakSterren: vakSterren
  };
});
