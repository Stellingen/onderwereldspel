/*
 * gedeeld/regels/rangen.js
 * De 20 rangen met hun XP-drempels, de vijf stappen per rang, sterren na Peetvader, de buitbonus per stap en de
 * daggrens op XP zonder energie (FEITEN §2, ontwerp 01 §3).
 *
 * In code heet een stap ook `stap` (1 tot 5); de trede is `t = rang × 5 + (stap − 1)`. Spelerstekst zegt "stap" (D61).
 * Draait in Node (CommonJS) en in de browser (OW.regels.rangen). Geen DOM.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak(wortel);
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.regels = wortel.OW.regels || {};
    wortel.OW.regels.rangen = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function (wortel) {
  'use strict';

  function neem(naam) {
    if (typeof module === 'object' && module && module.exports && typeof require === 'function') return require('./' + naam);
    return wortel.OW.regels[naam];
  }

  // Wanneer een speler die 5 keer per dag zijn tank leegspeelt de rang haalt (doel voor de simulatie, M1-04).
  // {min: n} = minuten na de start, {avond: 1} = de eerste avond, {dag: n} = dag n.
  function d(n) { return { dag: n }; }
  // [nr, naam, xp, gratis, vip, hr, nieuw op deze rang]
  var RIJEN = [
    [0, 'Groentje', 0, null, null, null, '3 klussen, betaalrekening, baantje, dagdoelen'],
    [1, 'Straatschoffie', 190, { min: 20 }, { min: 20 }, { min: 20 }, 'training, kliniek, kluis thuis, proefrit Pixelstad'],
    [2, 'Loopjongen', 330, { min: 60 }, { min: 35 }, { min: 35 }, 'eerste zaken, Ome Kees, dealen, familie, sparen, casino (18+)'],
    [3, 'Sjacheraar', 1000, { avond: 1 }, { avond: 1 }, { avond: 1 }, 'auto stelen, crypto, deposito’s, proefweek High roller'],
    [4, 'Dief', 5000, d(3), d(2), d(2), 'woekeraar, auto met papieren'],
    [5, 'Inbreker', 7000, d(4), d(3), d(2), 'zaken rij 2, aandelen'],
    [6, 'Boef', 9500, d(5), d(4), d(3), 'vastgoed'],
    [7, 'Ritselaar', 13500, d(7), d(5), d(5), 'reizen naar Kluiszaal en Landhuis'],
    [8, 'Gangster', 18000, d(9), d(7), d(6), 'zaken rij 3, invloedklussen'],
    [9, 'Handhaver', 25000, d(12), d(9), d(8), 'straatdealers'],
    [10, 'Soldaat', 35000, d(15), d(12), d(10), 'huurmoorden'],
    [11, 'Luitenant', 48000, d(19), d(15), d(13), 'zaken rij 4, lening bij de bank'],
    [12, 'Huurmoordenaar', 66500, d(24), d(20), d(17), 'tab Huurmoord verschijnt'],
    [13, 'Kapitein', 91500, d(29), d(24), d(20), 'Kluiszaal-klus'],
    [14, 'Capo', 126500, d(35), d(29), d(24), 'zaken rij 5, Landhuis-klus'],
    [15, 'Rechterhand', 173500, d(42), d(34), d(29), 'Onderbaas-stoel'],
    [16, 'Onderbaas', 239500, d(50), d(41), d(35), 'vrijhavenkluis'],
    [17, 'Schaduwbaas', 330500, d(60), d(49), d(42), 'zaken rij 6'],
    [18, 'Consigliere', 457000, d(71), d(58), d(50), ''],
    [19, 'Peetvader', 630000, d(85), d(70), d(59), 'stappen tot 845.000 XP, daarna een ster per 60.000 XP']
  ];

  var RANGEN = RIJEN.map(function (x) {
    return Object.freeze({
      nr: x[0], naam: x[1], xp: x[2],
      tempo: Object.freeze({ gratis: x[3], vip: x[4], hr: x[5] }),
      nieuw: x[6]
    });
  });

  var STAPPEN = 5;
  var XP_EINDE = 845000;          // stap 5 van Peetvader is vol op 845.000 XP (was 790.000; M2-25 XP-tabel × 1,07 vanaf Dief)
  var XP_PER_STER = 60000;        // daarna een ster per 60.000 XP
  var STER_BUIT = 0.005;          // +0,5% buit per ster, sterren 1 tot 10
  var STER_BUIT_MAX = 10;
  var BONUS_PER_STAP = 0.02;      // buitbonus per stap boven de rang van de klus
  var BONUS_STAPPEN_MAX = 20;     // hooguit +40%
  var XP_DAG_DEEL = 0.4;          // XP zonder energie telt volledig tot 0,4 × 1.000 × X(r) per dag
  var XP_DAG_REST = 0.25;         // daarboven voor 25%

  // XP-grens van rang r (r = 20 is het einde van de stappen van Peetvader).
  function drempel(r) { return r >= RANGEN.length ? XP_EINDE : RANGEN[r].xp; }

  // Begin van stap k (1..5) van rang r: xp[r] + (k − 1)/5 × (xp[r+1] − xp[r]).
  function stapBegin(r, k) {
    if (!Number.isInteger(r) || r < 0 || r >= RANGEN.length) throw new RangeError('rang ' + r);
    if (!Number.isInteger(k) || k < 1 || k > STAPPEN) throw new RangeError('stap ' + k);
    return drempel(r) + (k - 1) / STAPPEN * (drempel(r + 1) - drempel(r));
  }

  function trede(r, k) { return r * STAPPEN + (k - 1); }

  // Waar staat een speler met deze XP: rang, stap, trede, sterren en de XP van de volgende stap.
  function stand(xp) {
    if (typeof xp !== 'number' || !isFinite(xp) || xp < 0) xp = 0;
    var r = 0;
    while (r + 1 < RANGEN.length && xp >= RANGEN[r + 1].xp) r++;
    var k = 1;
    while (k < STAPPEN && xp >= stapBegin(r, k + 1)) k++;
    var sterren = xp >= XP_EINDE ? Math.floor((xp - XP_EINDE) / XP_PER_STER) : 0;
    var volgende = k < STAPPEN ? stapBegin(r, k + 1) : (r + 1 < RANGEN.length ? RANGEN[r + 1].xp : XP_EINDE + (sterren + 1) * XP_PER_STER);
    return { rang: r, naam: RANGEN[r].naam, stap: k, trede: trede(r, k), sterren: sterren, volgendeXp: volgende };
  }

  // Buitbonus op een klus: +2% per stap boven de rang van die klus, hooguit +40%. Nooit negatief.
  function bonusKlus(t, rangKlus) {
    var boven = t - STAPPEN * rangKlus;
    if (boven < 0) boven = 0;
    if (boven > BONUS_STAPPEN_MAX) boven = BONUS_STAPPEN_MAX;
    return BONUS_PER_STAP * boven;
  }

  // Bonus van de sterren na Peetvader op de buit (+0,5% per ster, hooguit 10 sterren).
  function sterBonus(sterren) {
    var n = Math.floor(sterren > 0 ? sterren : 0);
    if (n > STER_BUIT_MAX) n = STER_BUIT_MAX;
    return STER_BUIT * n;
  }

  // Daggrens op XP zonder energie (training, dagdoel, contract, ...): volledig tot de grens, daarboven 25%.
  function xpGrensDag(r) { return XP_DAG_DEEL * neem('eenheden').DAG_ENERGIE * neem('eenheden').X(r); }

  // Hoeveel van `erbij` telt, als er vandaag al `alVandaag` XP zonder energie geteld is.
  function xpBuitenKlus(r, alVandaag, erbij) {
    var grens = xpGrensDag(r);
    var al = alVandaag > 0 ? alVandaag : 0;
    var nieuw = erbij > 0 ? erbij : 0;
    var ruimte = Math.max(0, grens - al);
    var vol = Math.min(ruimte, nieuw);
    return vol + (nieuw - vol) * XP_DAG_REST;
  }

  return {
    RANGEN: Object.freeze(RANGEN),
    STAPPEN: STAPPEN,
    XP_EINDE: XP_EINDE,
    XP_PER_STER: XP_PER_STER,
    STER_BUIT: STER_BUIT,
    STER_BUIT_MAX: STER_BUIT_MAX,
    BONUS_PER_STAP: BONUS_PER_STAP,
    BONUS_STAPPEN_MAX: BONUS_STAPPEN_MAX,
    stapBegin: stapBegin,
    trede: trede,
    stand: stand,
    bonusKlus: bonusKlus,
    sterBonus: sterBonus,
    xpGrensDag: xpGrensDag,
    xpBuitenKlus: xpBuitenKlus
  };
});
