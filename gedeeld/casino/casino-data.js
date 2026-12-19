/*
 * gedeeld/casino/casino-data.js (pakket M4-01)
 * Alle tabellen en grenzen van het casino (ontwerp 07 versie 2 §2 en §5, FEITEN §6). Bron was
 * `docs/revamp/ontwerp/casino-sim/params.js`; vanaf nu is dit bestand de enige bron. Lobby, spel, server, website en
 * `scripts/casino-sim/` lezen het.
 *
 * Het casino speelt alleen met spelgeld; er wordt nergens om echt geld gespeeld.
 *
 * Afspraken (advies 07-casino/01 en /09):
 * - Alles wat de uitkomst bepaalt is een heel getal: gewichten, kansen als drempel op 1.000, uitbetalingen van slots in
 *   honderdsten van de inzet (`h`). Een inzet van € e met uitbetaling h is precies e × h cent.
 * - Inzet in hele euro's uit de ladder 1, 2, 5, 10, 20, 25, 50, 100, …; bedragen in de code altijd in centen.
 * - RTP en grenzen in basispunten (9600 = 96,00%), alleen voor de lobby en de regelcontrole.
 * - Wie een getal wil veranderen dat de uitkomst bepaalt: dat is een nieuwe motorversie (`<spel>/v<n+1>.js`) met een
 *   eigen tabel hier, want oude rondes moeten na te rekenen blijven. De tabellen van versie 1 staan onder `v1`.
 *
 * Draait in Node (CommonJS) en in de browser (OW.casino.data). Geen DOM.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak(wortel);
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.casino = wortel.OW.casino || {};
    wortel.OW.casino.data = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function (wortel) {
  'use strict';

  function neem(pad, naam) {
    if (typeof module === 'object' && module && module.exports && typeof require === 'function') return require(pad);
    return wortel.OW.regels[naam];
  }

  // ---------------------------------------------------------------- lijnen
  var LIJNEN_VIS = [[1, 1, 1, 1, 1], [2, 2, 2, 2, 2], [0, 0, 0, 0, 0], [3, 3, 3, 3, 3], [0, 1, 2, 1, 0], [3, 2, 1, 2, 3], [1, 2, 3, 2, 1],
    [2, 1, 0, 1, 2], [0, 1, 1, 1, 0], [3, 2, 2, 2, 3], [1, 0, 0, 0, 1], [2, 3, 3, 3, 2], [1, 2, 2, 2, 1], [2, 1, 1, 1, 2], [0, 0, 1, 2, 3],
    [3, 3, 2, 1, 0], [1, 1, 0, 1, 1], [2, 2, 3, 2, 2], [0, 1, 0, 1, 0], [3, 2, 3, 2, 3]];
  var LIJNEN_DRAAK = [[1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2], [0, 0, 1, 2, 2], [2, 2, 1, 0, 0],
    [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [1, 0, 1, 2, 1], [1, 2, 1, 0, 1], [0, 1, 1, 1, 0], [2, 1, 1, 1, 2], [0, 1, 0, 1, 0], [2, 1, 2, 1, 2],
    [1, 1, 0, 1, 1], [1, 1, 2, 1, 1], [0, 0, 2, 0, 0], [2, 2, 0, 2, 2], [0, 2, 0, 2, 0]];

  // ---------------------------------------------------------------- slots (07 §2.1 tot §2.3)
  var suikerbaron = {
    kolommen: 6, rijen: 5, min: 8,
    // h: basisspel 8-9 / 10-11 / 12-14 / 15+, hb: gratis spins
    symbolen: [
      { id: 'drop', n: 'Drop', w: 230, h: [46, 109, 273, 728], hb: [66, 157, 393, 1048] },
      { id: 'zuurtje', n: 'Zuurtje', w: 210, h: [73, 146, 364, 910], hb: [105, 210, 524, 1310] },
      { id: 'spek', n: 'Spekje', w: 190, h: [90, 182, 546, 1457], hb: [131, 262, 786, 2097] },
      { id: 'gombeer', n: 'Gombeer', w: 160, h: [146, 273, 728, 1821], hb: [210, 393, 1048, 2621] },
      { id: 'zuurstok', n: 'Zuurstok', w: 135, h: [182, 364, 1093, 2731], hb: [262, 524, 1572, 3931] },
      { id: 'bonbon', n: 'Bonbon', w: 110, h: [273, 546, 1457, 3642], hb: [393, 786, 2097, 5242] },
      { id: 'donut', n: 'Donut', w: 85, h: [364, 910, 2185, 5463], hb: [524, 1310, 3145, 7862] },
      { id: 'wafel', n: 'Stroopwafel', w: 65, h: [546, 1457, 3642, 9104], hb: [786, 2097, 5242, 13104] },
      { id: 'pot', n: 'Snoeppot', w: 45, h: [1457, 3642, 9104, 21851], hb: [2097, 5242, 13104, 31450] }],
    lolly: { w: 21, wBonus: 24, betaalt: [[4, 300], [5, 500], [6, 10000]] },   // [vanaf aantal, h]
    bal: { w: 100, waarden: [[2, 30000], [3, 23000], [4, 17000], [5, 13000], [6, 9000], [8, 7000], [10, 5500], [12, 3500],
      [15, 2500], [20, 1600], [25, 1000], [50, 400], [100, 160], [250, 60], [500, 25], [1000, 15]] },
    gratis: { start: 10, erbij: 5, erbijBij: 3, trigger: 4 },
    koopPrijs: 103, maxWin: 5000, maxSpins: 300, maxTumbles: 60,
    // ante (C1, 19 december): 1,25 × de inzet, lolly weegt 25 in plaats van 21 in het basisspel; bonus 1 op ±184 in plaats
    // van ±330, RTP ±94,5% (scripts/casino-sim, gelaagde simulatie, 94,46 ± 0,48 en 94,99 ± 0,88). Nooit beter dan gewoon draaien.
    ante: { prijs: 125, lolly: 25 }
  };

  var visdief = {
    rollen: 5, rijen: 4, lijnen: LIJNEN_VIS,
    symbolen: [
      { id: 'dobber', n: 'Dobber', w: 3000, h: [91, 342, 1370], hb: [81, 304, 1215] },
      { id: 'haak', n: 'Haak', w: 3000, h: [91, 342, 1370], hb: [81, 304, 1215] },
      { id: 'blik', n: 'Wormen', w: 2700, h: [114, 457, 1826], hb: [101, 405, 1620] },
      { id: 'molen', n: 'Molen', w: 2500, h: [114, 571, 2283], hb: [101, 506, 2025] },
      { id: 'net', n: 'Visnet', w: 2300, h: [137, 685, 2739], hb: [121, 608, 2430] },
      { id: 'koffer', n: 'Koffer', w: 1300, h: [342, 1370, 5706], hb: [304, 1215, 5063] },
      { id: 'boot', n: 'Speedboot', w: 1000, h: [457, 2054, 9130], hb: [405, 1823, 8100] },
      { id: 'hengel', n: 'Hengel', w: 800, h: [685, 3424, 15978], hb: [608, 3038, 14175] },
      { id: 'vis', n: 'Vis', w: 1400, h: [228, 913, 3424], hb: [203, 810, 3038] }],
    wildBetaaltAls: 7,                  // alleen wilds op een lijn betalen als Hengel
    boei: 77,                           // per rol, op 1.000
    koop: { prijs: 72, p: 77 },
    // ante (C1): 1,25 × de inzet, boei per rol 968 op 10.000 in plaats van 77 op 1.000; bonus 1 op ±128 in plaats van ±247,
    // RTP 95,94% (exact, min de grens). Nooit beter dan gewoon draaien.
    ante: { prijs: 125, p: 968 },
    bonus: {
      visW: 5000, wild: [188, 179, 160, 135], rondeX: [1, 2, 3, 10], perRonde: 4, start: [[3, 10], [4, 12], [5, 15]], nieuweRonde: 10,
      // [waarde in h, gewicht, gewicht per ronde 1-4 voor de grote vissen]
      vissen: [[50, 30000], [100, 26000], [200, 20000], [300, 14000], [500, 11000], [1000, 7000], [1500, 4000], [2500, 2200],
        [5000, 1000], [10000, 600, [600, 900, 1500, 3000]], [25000, 120, [120, 216, 360, 960]], [50000, 30, [30, 60, 120, 300]],
        [100000, 8, [8, 16, 40, 200]]]
    },
    maxWin: 10000, maxSpins: 300
  };

  var draak = {
    rollen: 5, rijen: 3, lijnen: LIJNEN_DRAAK,
    symbolen: [
      { id: 'koekje', n: 'Gelukskoekje', w: 30, cw: 160, h: [68, 205, 685], hb: [23, 68, 228] },
      { id: 'stokjes', n: 'Eetstokjes', w: 30, cw: 160, h: [68, 205, 685], hb: [23, 68, 228] },
      { id: 'theepot', n: 'Theepot', w: 27, cw: 150, h: [86, 257, 856], hb: [28, 85, 284] },
      { id: 'jade', n: 'Jade', w: 25, cw: 140, h: [86, 342, 1027], hb: [28, 114, 341] },
      { id: 'waaier', n: 'Waaier', w: 15, cw: 100, h: [171, 685, 2055], hb: [57, 228, 683] },
      { id: 'lantaarn', n: 'Lantaarn', w: 12, cw: 80, h: [257, 1027, 3425], hb: [85, 341, 1138] },
      { id: 'kat', n: 'Gelukskat', w: 9, cw: 60, h: [347, 1370, 5137], hb: [114, 455, 1706] },
      { id: 'draak', n: 'Draak', w: 6, cw: 40, h: [514, 2569, 10274], hb: [171, 853, 3413] }],
    parel: { w: 5, cw: 22 }, gong: { p: 160, cw: 30 },
    gratis: { start: 10, erbij: 3, gongBuiten: 200 },
    munt: { q: 115, trigger: 6, spins: 3, pk: [75, 75, 75, 75, 75, 75, 75, 75, 75, 75, 75, 70, 60, 40, 5] },
    // [waarde in h, gewicht, naam]; Mini 10×, Minor 25×, Major 100×; Mega (alle 15 vakjes) 2.000×
    munten: [[100, 3000], [200, 2400], [300, 1700], [400, 1200], [500, 900], [800, 550], [1000, 400], [1500, 220], [2000, 140],
      [2500, 90], [5000, 20], [1000, 70, 'mini'], [2500, 20, 'minor'], [10000, 3, 'major']],
    mega: 2000, maxWin: 2000, maxSpins: 200, maxMuntSpins: 300, koop: { fs: 53, munten: 40 }
  };

  // ---------------------------------------------------------------- snel (07 §2.4 tot §2.6)
  var hoogvlieger = {
    rtp: 97,                                  // knalpunt c = floor(97 · 2⁵² / (2⁵² − u52)) in honderdsten
    min: 100, max: 100000, minUit: 101, maxDoel: 100000, standaardDoel: 200,
    // venster W = klem(rtt_p90 / 2 + 80 ms, 150 ms, 500 ms); groei alleen voor de weergave: m(t) = e^(12·t/100)
    venster: { min: 150, max: 500, plus: 80 }, groeiPer100: 12
  };
  var mijnenveld = { rtp: 97, maxMult: 5000, bommen: [1, 24], vakken: 25, breedte: 5, snelkeuze: [1, 3, 5, 10, 24] };
  var kraslot = {
    // [prijs × inzet, gewicht op 60.000]; de rest van 60.000 is geen prijs
    prijzen: [[1, 12000], [2, 10000], [5, 2400], [10, 600], [20, 150], [100, 30], [1000, 1]], noemer: 60000,
    // pot voor de overige vakjes: laag twee keer, hoog één keer, zonder het prijsbedrag
    laag: [1, 2, 5, 10], hoog: [20, 100, 1000], vakken: 9
  };

  // ---------------------------------------------------------------- tafels (07 §2.7 tot §2.11)
  var blackjack = {
    spellen: 6, dealerStaatSoft17: true,
    perfectPairs: { perfect: 27, kleur: 12, gemengd: 6 },                       // winst bovenop de inzet
    eenentwintigPlus3: { drieGelijkKleur: 100, straatKleur: 40, drieGelijk: 30, straat: 10, kleur: 5 }
  };
  var roulette = {
    laPartage: true,
    wiel: [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7,
      28, 12, 35, 3, 26],
    rood: [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36],
    // wielgroepen als lijst fiches: [soort, getallen]
    groepen: {
      buren: [['rij', [0, 2, 3]], ['rij', [0, 2, 3]], ['split', [4, 7]], ['split', [12, 15]], ['split', [18, 21]], ['split', [19, 22]],
        ['hoek', [25, 26, 28, 29]], ['hoek', [25, 26, 28, 29]], ['split', [32, 35]]],
      overkant: [['split', [5, 8]], ['split', [10, 11]], ['split', [13, 16]], ['split', [23, 24]], ['split', [27, 30]], ['split', [33, 36]]],
      weesjes: [['nummer', [1]], ['split', [6, 9]], ['split', [14, 17]], ['split', [17, 20]], ['split', [31, 34]]],
      nulspel: [['split', [0, 3]], ['split', [12, 15]], ['split', [32, 35]], ['nummer', [26]]]
    }
  };
  var videopoker = {
    // × inzet terug (Jacks or Better 9/6)
    tabel: { royal: 800, straatKleur: 50, carre: 25, fullHouse: 9, kleur: 6, straat: 4, drieGelijk: 3, tweePaar: 2, boerenOfBeter: 1 }
  };
  var baccarat = { spellen: 8, bankPer100: 95, gelijkspel: 9 };            // Bank 0,95:1 als 95 cent per euro; Gelijk 9:1
  var holdem = {
    ante: { royal: 100, straatKleur: 20, carre: 10, fullHouse: 3, kleur: 2, rest: 1 },  // winst bovenop de ante
    meespelen: 2, dealerVanaf: { soort: 1, paar: 2 }                       // dealer speelt vanaf een paar vieren (waarde 2 = vier)
  };

  // ---------------------------------------------------------------- gratis (07 §2.12)
  // waarden in duizendsten van U; 'kras' = gratis kraslot van 20/1.000 U; 'goud' = bonusrad
  var rad = {
    vakken: [50, 100, 50, 250, 50, 'kras', 100, 50, 500, 50, 100, 'goud', 50, 250, 100, 50, 'kras', 50, 100, 50],
    bonus: [500, 500, 500, 2000, 500, 500, 500, 10000, 500, 500],
    kraslot: 20, stempels: 7
  };

  // ---------------------------------------------------------------- lobby en regels (07 §1, §5)
  // rtp in basispunten; vol = volatiliteit 1 laag, 2 middel, 3 hoog (0 = kies je zelf, 1 tot 3)
  var SPELLEN = [
    { id: 'suikerbaron', naam: 'Suikerbaron', groep: 'slots', rtp: 9600, vol: 2, max: 5000, motor: 1 },
    { id: 'visdief', naam: 'Visdief', groep: 'slots', rtp: 9600, vol: 3, max: 10000, motor: 1 },
    { id: 'draak', naam: 'Gouden Draak', groep: 'slots', rtp: 9600, vol: 1, max: 2000, motor: 1 },
    { id: 'hoogvlieger', naam: 'Hoogvlieger', groep: 'snel', rtp: 9700, vol: 3, max: 1000, motor: 1 },
    { id: 'mijnenveld', naam: 'Mijnenveld', groep: 'snel', rtp: 9700, vol: 0, max: 5000, motor: 1 },
    { id: 'kraslot', naam: 'Krasloten', groep: 'snel', rtp: 9500, vol: 2, max: 1000, motor: 1 },
    { id: 'blackjack', naam: 'Blackjack', groep: 'tafels', rtp: 9958, vol: 1, max: 8, motor: 1 },
    { id: 'roulette', naam: 'Roulette', groep: 'tafels', rtp: 9730, vol: 0, max: 36, motor: 1 },
    { id: 'holdem', naam: "Hold'em", groep: 'tafels', rtp: 9784, vol: 1, max: 105, motor: 1 },
    { id: 'videopoker', naam: 'Videopoker', groep: 'tafels', rtp: 9954, vol: 2, max: 800, motor: 1 },
    { id: 'baccarat', naam: 'Baccarat', groep: 'tafels', rtp: 9894, vol: 1, max: 10, motor: 1 },
    { id: 'rad', naam: 'Dagelijks rad', groep: 'gratis', rtp: 0, vol: 0, max: 0, motor: 1 }
  ];

  var GRENZEN = { rtpMin: 9400, rtpMax: 9960, slotDoel: 9600 };

  // limieten in U en I van de rang (07 §5.3); g en maxUit per 10.000 U, zodat hier ook geen kommagetallen staan
  var LIMIETEN = {
    maxUitU: 25, dagWinstI: 1, dagVerliesI: 2, eigenVerliesStandaardPer100I: 50, minInzetPer10000U: 5,
    g: { suikerbaron: 50, visdief: 50, draak: 50, hoogvlieger: 100, mijnenveld: 50, kraslot: 50, roulette: 250, blackjack: 500,
      bijzet: 50, baccarat: 500, baccaratGelijk: 50, videopoker: 200, holdem: 200 },
    maxMult: { suikerbaron: 5000, visdief: 10000, draak: 2000, hoogvlieger: 1000, mijnenveld: 5000, kraslot: 1000, roulette: 36,
      blackjack: 8, bijzet: 101, baccarat: 2, baccaratGelijk: 10, videopoker: 800, holdem: 105 },
    rondesPerUur: { suikerbaron: 2400, visdief: 2400, draak: 2400, hoogvlieger: 900, mijnenveld: 1800, kraslot: 1800, roulette: 900,
      blackjack: 450, baccarat: 700, videopoker: 700, holdem: 450 },
    minRondeMs: { alles: 1000, hoogvlieger: 4000, mijnenveld: 2000 },
    automatisch: 25
  };

  // Casinokaart (C1, 19 december, op verzoek van de eigenaar terug zoals in het oude spel): de kaart stijgt met wat je in
  // totaal hebt ingezet (wit en zwart, alle spellen, gratis rondes niet) en verhoogt je hoogste inzet. `vanaf` in centen
  // ingezet bij de slots, `draai` de hoogste inzet per draai in hele euro's bij de slots en Mijnenveld/Krasloten; andere
  // spellen krijgen die × hun factor (KAART_FACTOR). Nooit boven € 50.000 per ronde (MAX_RONDE).
  // Gewogen (I4, besluit groepsleiding): een inzet telt naar het huisvoordeel van wat je speelde ten opzichte van de slots
  // (4%), zodat elk niveau in elk spel ongeveer even veel verwacht verlies kost. Blackjack (0,42%) telt ±0,1 ×, roulette
  // ±0,68 ×, Krasloten 1,25 ×; ante, kopen en bijzetten met hun eigen terugbetaling (server: verwacht verlies van de ronde).
  // Lidmaatschap: daarna × casinoLimiet uit gedeeld/regels/lid.js (1 / 1,2 / 1,4), dus VIP en High roller stijgen sneller;
  // de limiet van een niveau is voor iedereen gelijk. Geldt naast de limiet van je rang: je krijgt de hoogste van de twee.
  // Geen geld, geen andere kansen.
  var KAART = [
    { id: 'basis', naam: 'Basis', vanaf: 0, draai: 0 },
    { id: 'brons', naam: 'Brons', vanaf: 2500000, draai: 250 },
    { id: 'zilver', naam: 'Zilver', vanaf: 15000000, draai: 1000 },
    { id: 'goud', naam: 'Goud', vanaf: 75000000, draai: 5000 },
    { id: 'platina', naam: 'Platina', vanaf: 300000000, draai: 20000 },
    { id: 'zwart', naam: 'Zwart', vanaf: 1200000000, draai: 50000 }
  ];
  var MAX_RONDE = 50000;            // euro per ronde (hoofdinzet), voor iedereen
  // Hoogste inzet per draai volgens je rang (I4, slotblik S6, besluit groepsleiding): € 50 op rang 0 oplopend tot € 5.000 op
  // de hoogste rang, in ronde bedragen; een Onderbaas (rang 16) zit op € 2.500. De kaart tilt dat op tot € 50.000 (Zwart),
  // het hoogste van de twee geldt. VIP en High roller krijgen op die grens × de lijn (1,2 en 1,4), nooit boven MAX_RONDE.
  // Andere spellen: × KAART_FACTOR. Brons vanaf € 25.000 ingezet bij de slots (100 draaien van € 250), op een hogere rang meer.
  var RANG_DRAAI = [50, 75, 100, 125, 150, 200, 250, 300, 400, 500, 600, 750, 1000, 1250, 1500, 2000, 2500, 3000, 4000, 5000];
  // Hoogste winst van één draai bij de slots, in euro (I4, besluit groepsleiding): naast het plafond in × de inzet (maxWin)
  // nooit meer dan € 25 mln. Met de kaart kan de inzet tot € 50.000; Visdief kon dan € 500 mln geven. Het plafond gaat als
  // lagere maxWin de motor in (tabel(), zelfde tabel, zelfde stroom), zodat narekenen precies hetzelfde geeft.
  var MAX_WINST = 25000000;
  var SLOT_PLAFOND = { suikerbaron: true, visdief: true, draak: true };
  // per soort inzet: hoeveel keer de draailimiet (zelfde verhouding als g in LIMIETEN)
  var KAART_FACTOR = { suikerbaron: 1, visdief: 1, draak: 1, hoogvlieger: 2, mijnenveld: 1, kraslot: 1, roulette: 5, blackjack: 10,
    bijzet: 1, baccarat: 10, baccaratGelijk: 1, videopoker: 4, holdem: 4 };
  // huisgrenzen per dag groeien mee met de kaart: verlies hooguit 50 en winst hooguit 100 keer de draailimiet (of de grens van
  // je rang als die hoger is)
  var KAART_DAG = { verlies: 50, winst: 100 };
  // wat een ronde bijdraagt aan de kaart, in centen inzet bij de slots: het verwachte verlies van de ronde (centen ×
  // basispunten, zoals casino_speler_dag.verwacht_bp) gedeeld door het huisvoordeel van de slots, × casinoLimiet, naar beneden
  var KAART_VOORDEEL = 10000 - GRENZEN.slotDoel;
  function kaartTelt(verwachtBp, tier) {
    var lid = neem('../regels/lid', 'lid');
    var tiende = Math.round(lid.van('casinoLimiet', tier || 'gratis') * 10);   // 10 / 12 / 14: rekenen in hele getallen
    return Math.floor((+verwachtBp || 0) * tiende / (KAART_VOORDEEL * 10));
  }
  // hoe zwaar één euro hoofdinzet in een spel telt (1 bij de slots); voor de browser, die het verlies van bijzetten niet kent
  function kaartGewicht(spel) {
    for (var i = 0; i < SPELLEN.length; i++) if (SPELLEN[i].id === spel) return SPELLEN[i].rtp ? (10000 - SPELLEN[i].rtp) / KAART_VOORDEEL : 0;
    return 1;
  }
  // Drempel van een niveau voor jouw rang (hertest P1): minstens KAART_DRAAIEN draaien op de inzet die dat niveau jou geeft
  // (het hoogste van rang en kaart), zodat een hoge rang Brons niet na een paar draaien binnen heeft. Zonder rang: `vanaf`.
  var KAART_DRAAIEN = 100;
  function kaartDrempel(k, rang) {
    var x = KAART[k];
    if (!x || !x.vanaf) return 0;
    if (rang == null) return x.vanaf;
    // de hele trap schaalt mee: Brons is minstens KAART_DRAAIEN draaien op de inzet van je rang (Onderbaas: × 10)
    var r = Math.max(0, Math.min(RANG_DRAAI.length - 1, rang | 0));
    var f = Math.max(1, KAART_DRAAIEN * RANG_DRAAI[r] * 100 / KAART[1].vanaf);
    return Math.max(Math.round(x.vanaf * f), KAART_DRAAIEN * x.draai * 100);
  }
  function kaartVan(ingezetCent, rang) {
    var k = 0;
    for (var i = 0; i < KAART.length; i++) if ((+ingezetCent || 0) >= kaartDrempel(i, rang)) k = i;
    return k;
  }

  // inzetladder in hele euro's: 1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, … tot € 10¹²
  var LADDER = (function () {
    var uit = [];
    for (var p = 1; p <= 1000000000000; p *= 10) {
      uit.push(p, 2 * p);
      if (p >= 10) uit.push(25 * p / 10);
      uit.push(5 * p);
    }
    return uit;
  })();

  function opLadder(euro) {
    return Number.isSafeInteger(euro) && LADDER.indexOf(euro) >= 0;
  }
  // grootste ladderwaarde ≤ euro (0 als er geen is)
  function omlaag(euro) {
    var best = 0;
    for (var i = 0; i < LADDER.length && LADDER[i] <= euro; i++) best = LADDER[i];
    return best;
  }

  // Limieten voor een rang en lidmaatschap ('gratis', 'vip', 'hr'), alles in centen. Bepaalt de uitkomst van geen
  // enkele ronde; de server toetst er de inzet mee.
  // kaart (optioneel): index in KAART; zonder kaart alleen de limiet van de rang (zoals voorheen)
  function limieten(rang, tier, kaart) {
    var E = neem('../regels/eenheden', 'eenheden');
    var lid = neem('../regels/lid', 'lid');
    var K = lid.van('lidK', tier);
    var U = E.U(rang), I = E.I(rang), L = LIMIETEN;
    var maxUit = Math.floor(L.maxUitU * U * K);
    var k = Math.max(0, Math.min(KAART.length - 1, kaart | 0));
    var r = Math.max(0, Math.min(RANG_DRAAI.length - 1, rang | 0));
    var basis = Math.max(RANG_DRAAI[r], KAART[k].draai);          // het hoogste van rang en kaart, in euro per draai
    var draai = Math.min(MAX_RONDE, Math.round(basis * K));         // × de lijn van je lidmaatschap
    var maxInzet = {};
    for (var s in L.g) maxInzet[s] = Math.min(MAX_RONDE, Math.round(basis * KAART_FACTOR[s] * K)) * 100;
    var minEuro = Math.max(1, omlaag(Math.floor(L.minInzetPer10000U * U / 10000 / 100)));
    return {
      rang: rang, lidK: K, minInzet: minEuro * 100, maxInzet: maxInzet, maxUit: maxUit, kaart: k, draai: draai * 100,
      rangDraai: RANG_DRAAI[r] * 100,
      dagWinst: Math.max(Math.floor(L.dagWinstI * I * K), draai * 100 * KAART_DAG.winst),
      dagVerlies: Math.max(Math.floor(L.dagVerliesI * I * K), draai * 100 * KAART_DAG.verlies),
      eigenVerliesStandaard: Math.floor(L.eigenVerliesStandaardPer100I * I / 100)
    };
  }
  // inzetten om uit te kiezen tussen min en max (centen): de ladder, en de hoogste inzet zelf ook als die er niet op staat
  // (VIP en High roller: € 2.500 × 1,2 = € 3.000, × 1,4 = € 3.500)
  function treden(minCent, maxCent) {
    var uit = [];
    for (var i = 0; i < LADDER.length; i++) { var c = LADDER[i] * 100; if (c > maxCent) break; if (c >= minCent) uit.push(c); }
    if (maxCent >= minCent && uit[uit.length - 1] !== maxCent) uit.push(maxCent);
    return uit;
  }
  var V1 = {
    suikerbaron: suikerbaron, visdief: visdief, draak: draak,
    hoogvlieger: hoogvlieger, mijnenveld: mijnenveld, kraslot: kraslot,
    blackjack: blackjack, roulette: roulette, videopoker: videopoker, baccarat: baccarat, holdem: holdem,
    rad: rad
  };
  return {
    versie: 1,
    LADDER: LADDER,
    opLadder: opLadder,
    omlaag: omlaag,
    SPELLEN: SPELLEN,
    GRENZEN: GRENZEN,
    LIMIETEN: LIMIETEN,
    limieten: limieten,
    KAART: KAART,
    KAART_FACTOR: KAART_FACTOR,
    KAART_DAG: KAART_DAG,
    MAX_RONDE: MAX_RONDE,
    kaartVan: kaartVan,
    kaartDrempel: kaartDrempel,
    KAART_DRAAIEN: KAART_DRAAIEN,
    kaartTelt: kaartTelt,
    kaartGewicht: kaartGewicht,
    MAX_WINST: MAX_WINST,
    RANG_DRAAI: RANG_DRAAI,
    treden: treden,
    tabel: tabel,
    // tabellen per spel, zoals de motoren van versie 1 ze lezen
    v1: V1
  };

  // de tabel waarmee de motor een ronde speelt: bij de slots met maxWin zo dat één draai nooit meer dan MAX_WINST geeft
  // (inzetCent = de inzet die de motor krijgt, zonder ante of koopprijs; de winst rekent met die inzet)
  function tabel(versie, spel, inzetCent) {
    var V = versie === 1 || versie === '1' ? V1 : null;
    var p = V && V[spel];
    if (!p) return null;
    if (!SLOT_PLAFOND[spel] || !(inzetCent > 0)) return p;
    var maxX = Math.floor(MAX_WINST * 100 / inzetCent);   // in × de inzet, naar beneden
    if (maxX >= p.maxWin) return p;
    var q = {};
    for (var k in p) q[k] = p[k];
    q.maxWin = Math.max(1, maxX);
    return q;
  }
});
