/*
 * gedeeld/regels/lid.js
 * `LID`: de ene tabel van het lidmaatschap voor spel, site, mails en voorwaarden (FEITEN §3, D09, D41 tot D56).
 *
 * Eén lijn (besluit eigenaar 19 dec, groepsleiding 19 dec avond): Gratis 100%, VIP 120%, High roller 140% (`LIJN`).
 * Verdiensten maal de lijn: geld per klus (K.buit met o.lijn, gedeeld/regels/kans.js), loon per uur, casinolimieten en
 * witwasplafond. Alles wat duurt, duurt gedeeld door de lijn (`L` = 1 / LIJN): klus, training, cel, reizen, witwassen.
 * Energie (aanvulling en tank) maal `ENERGIE` (1 / 1,1 / 1,2): de enige plek die van de lijn afwijkt, zodat geld en tempo
 * samen niet verdubbelen (docs/revamp/bouw/lid-lijn.md). XP per klus, kans, pakkans, de kans in minigames, de kansen en
 * uitbetaling in het casino, rente en winkelprijzen zijn voor iedereen gelijk.
 * Wat geen percentage is (garage, outfits, uiterlijk, label, wachtrij, meldingen) is een vast voordeel.
 * Echte prijzen in cent, inclusief btw (voorstel aan de opdrachtgever, FEITEN §3.3).
 *
 * Draait in Node (CommonJS) en in de browser (OW.regels.lid). Geen DOM.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.regels = wortel.OW.regels || {};
    wortel.OW.regels.lid = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var TIERS = ['gratis', 'vip', 'hr'];
  function per(g, v, h) { return Object.freeze({ gratis: g, vip: v, hr: h }); }

  // De lijn: de twee getallen van het lidmaatschap. Alles hieronder dat een percentage is, leidt hiervan af.
  var LIJN = per(1, 1.2, 1.4);
  // energie volgt de lijn half (de enige afwijking): 100 / 110 / 120%
  var ENERGIE = per(1, 1 + (LIJN.vip - 1) / 2, 1 + (LIJN.hr - 1) / 2);
  function maalEnergie(x) { return per(x, Math.round(x * ENERGIE.vip), Math.round(x * ENERGIE.hr)); }

  // Getallen per lidmaatschap. Eén plek; de rijen hieronder en tijden.js lezen ze.
  var W = {
    lijn: LIJN,
    L: per(1, 1 / LIJN.vip, 1 / LIJN.hr),   // wachttijden en duur ÷ de lijn
    lidK: LIJN,                                   // casinolimieten en witwasplafond × de lijn
    loon: LIJN,                                   // loon per uur (baantje) × de lijn; geld per klus via K.buit
    energie: ENERGIE,
    energiePerUur: maalEnergie(60),               // 60 / 66 / 72
    basistank: maalEnergie(180),                  // 180 / 198 / 216: 3 uur aanvulling
    xpBoost: per({ aantal: 1, per: 'week', bron: 'reeks' }, { aantal: 1, per: 'week', bron: 'reeks' }, { aantal: 1, per: 'week', bron: 'reeks' }),
    trainingPlekken: per(1, 2, 3),                // vast voordeel (training duurt daarnaast ÷ de lijn)
    trainingWachtrij: per(0, 1, 2),               // gemak: de volgende training staat klaar
    baantjes: per(1, 1, 2),
    kasVolUur: per(12, 18, 24),
    zwartNaarKluis: per(false, true, true),       // en deposito vanzelf verlengen
    meldingenGeld: per(false, true, true),        // kas vol, deposito klaar, koersalarm
    koersenDagen: per(1, 7, 30),
    koersalarm: per(false, true, true),
    limietorders: per(false, false, true),
    geldstromenDagen: per(7, 30, 90),
    geldstromenExport: per(false, false, true),
    outfits: per(2, 4, 6),
    dagdoelenRuilen: per(1, 2, 3),
    depositoPlekken: per(2, 4, 6),
    garage: per(4, 8, 12),
    witwasPlafond: LIJN,
    casinoLimiet: LIJN,
    stadPlekken: per(0, 58, 68),
    stadAchterkamers: per(0, 0, 6),
    stadKlussen: per(0, 60, 72),
    verhaalMissies: per(0, 24, 32),
    wijkenTegelijk: per(0, 3, 5),
    crew: per(0, 1, 2),
    treinPerRitW: per(null, 1, 0),                // × W(r) per rit; gratis speler heeft geen trein
    schuilplaatsenTeHuur: per(0, 2, 4)
  };
  Object.keys(W).forEach(function (k) { Object.freeze(W[k]); });

  // Echte prijzen in cent (FEITEN §3.3, voorstel).
  var PRIJS = Object.freeze({
    vip: Object.freeze({ maand: 599, jaar: 5990, los: 599 }),
    hr: Object.freeze({ maand: 799, jaar: 7990, los: 799 }),
    verschilMaand: 200,
    jaarMaanden: 10
  });

  var PLANNEN = Object.freeze({
    fase1: Object.freeze(['vip_maand_los', 'vip_jaar_los', 'hr_maand_los', 'hr_jaar_los']),
    fase2: Object.freeze(['vip_maand', 'hr_maand'])
  });

  var PROEF = Object.freeze({ tier: 'hr', dagen: 7, rang: 3, eenmaalPerAccount: true, ongevraagdVanafDag: 3 });

  // Wat voor iedereen gelijk is (de laatste rij van de menukaart).
  var GELIJK = Object.freeze([
    'kans en XP per klus', 'pakkans', 'de kans in minigames', 'kansen en uitbetaling in het casino',
    'winkelprijzen', 'rente', 'plafonds van bank en beleggen', '9 zaken', '5 panden', '3 straatdealers',
    'kledingplafonds', 'startgeld', 'één ranglijst', 'het verhaal De Bezorger'
  ]);

  // In gewone woorden, voor de pagina Lidmaatschap en de regels in het spel (dezelfde getallen als hierboven).
  function procent(t) { return Math.round(LIJN[t] * 100); }
  function plus(t) { return Math.round((LIJN[t] - 1) * 100); }

  function pct(x) { return Math.round(x * 100) + '%'; }
  function maal(x) { return '×' + String(x).replace('.', ','); }
  function rij(groep, id, label, cel) {
    return Object.freeze({ groep: groep, id: id, label: label, gratis: cel('gratis'), vip: cel('vip'), hr: cel('hr') });
  }
  function getal(sleutel) { return function (t) { return W[sleutel][t]; }; }
  function tekst(g, v, h) { var x = { gratis: g, vip: v, hr: h }; return function (t) { return x[t]; }; }

  // De menukaart in de volgorde van FEITEN §3.2. Cellen zijn getallen of korte tekst; de site maakt er zinnen van.
  var RIJEN = Object.freeze([
    rij('Tempo', 'lijn', 'Tempo', function (t) { return procent(t) + '%'; }),
    rij('Tempo', 'loon', 'Geld per klus en loon per uur', function (t) { return procent(t) + '%'; }),
    rij('Tempo', 'wacht', 'Wachttijden', function (t) { return pct(W.L[t]); }),
    rij('Tempo', 'energie', 'Energie per uur (basistank)', function (t) { return W.energiePerUur[t] + ' (' + W.basistank[t] + ')'; }),
    rij('Gemak', 'training', 'Trainingsplekken / wachtrij', function (t) { return W.trainingPlekken[t] + ' / ' + W.trainingWachtrij[t]; }),
    rij('Gemak', 'baantjes', 'Baantjes tegelijk', getal('baantjes')),
    rij('Gemak', 'kasVol', 'Kas van zaken vol na', function (t) { return W.kasVolUur[t] + ' uur'; }),
    rij('Gemak', 'zwartNaarKluis', 'Zwart vanzelf naar de kluis, deposito vanzelf verlengen', function (t) { return W.zwartNaarKluis[t] ? 'ja' : 'nee'; }),
    rij('Gemak', 'meldingen', 'Meldingen kas vol, deposito klaar, koersalarm', function (t) { return W.meldingenGeld[t] ? 'ja' : 'nee'; }),
    rij('Gemak', 'koersen', 'Koersen terugkijken', tekst('1 dag', '7 dagen + koersalarm', '30 dagen + alarm + limietorders')),
    rij('Gemak', 'geldstromen', 'Geldstromen terugkijken', tekst('7 dagen', '30 dagen', '90 dagen + export')),
    rij('Gemak', 'outfits', 'Outfits bewaren', getal('outfits')),
    rij('Gemak', 'dagdoelenRuilen', 'Dagdoelen ruilen per dag', getal('dagdoelenRuilen')),
    rij('Gemak', 'depositoPlekken', 'Depositoplekken (zelfde totaalplafond)', getal('depositoPlekken')),
    rij('Gemak', 'garage', 'Garage', getal('garage')),
    rij('Gemak', 'witwasPlafond', 'Witwasplafond per dag', function (t) { return maal(W.witwasPlafond[t]); }),
    rij('Casino', 'casinoLimiet', 'Inzetlimiet, max uitbetaling, dagwinst, dagverlies', function (t) { return maal(W.casinoLimiet[t]); }),
    rij('Casino', 'uiterlijk', 'Uiterlijk', tekst('', 'gouden rand, VIP-fiches', 'zwarte rand, eigen fiches, lakenkleur')),
    rij('Pixelstad', 'toegang', 'Toegang', tekst('kijkmodus (60 s), één proefrit (vanaf Straatschoffie), één proefweek', 'hele stad, 14 wijken', 'plus Polderveld en Privéhaven')),
    rij('Pixelstad', 'plekken', 'Plekken met een deur', function (t) {
      if (t === 'gratis') return 'in de proefrit Tunnelbuurt en Stationskwartier';
      return W.stadPlekken[t] + (W.stadAchterkamers[t] ? ' plus ' + W.stadAchterkamers[t] + ' achterkamers' : '');
    }),
    rij('Pixelstad', 'klussen', 'Klussen in de stad', tekst('winkeldief in de proefrit', '60 + 12 huurmoordcontracten + familiemissies', 'plus 12 Kroonklussen en de Kroonklus van de dag (72)')),
    rij('Pixelstad', 'verhaal', 'Verhaalmissies', tekst('A1 in de proefrit', '24 (A, B, C, finale), D1 één keer als gast', '32 (plus lijn D)')),
    rij('Pixelstad', 'doelen', 'Dagdoelen en contracten', tekst('3 en 3, klikspel', '3 en 3, tot 2 dagdoelen als stadsvariant', 'plus het Kroon-contract')),
    rij('Pixelstad', 'wijken', 'Wijken tegelijk', function (t) { return W.wijkenTegelijk[t] || ''; }),
    rij('Pixelstad', 'crew', 'Crew op een klus', function (t) { return W.crew[t] || ''; }),
    rij('Pixelstad', 'vervoer', 'Vervoer', tekst('', 'fiets, scooter, eigen auto’s, sloep, trein, pont, watertaxi, taxi', 'plus speedboot, jacht, sportauto’s, motor, helikopter')),
    rij('Pixelstad', 'trein', 'Trein en watertaxi', function (t) {
      var x = W.treinPerRitW[t]; return x === null ? '' : x === 0 ? 'gratis' : x + ' × W(r) per rit';
    }),
    rij('Pixelstad', 'schuil', 'Schuilplaatsen', tekst('', '2 te huur + verdiende', '4 te huur + penthouse, suite, jacht')),
    rij('Pixelstad', 'kleding', 'Kleding', tekst('winkels', 'winkels', 'plus eigen lijn in De Kroon (zelfde plafonds)')),
    rij('Pixelstad', 'label', 'Label bij je naam', tekst('', 'VIP', 'High roller'))
  ]);

  var LID = {
    tiers: Object.freeze(TIERS.slice()),
    // procent('vip') = 120, plus('vip') = 20; korter(s, tier) = de duur van iets wat gratis s seconden duurt
    procent: function (t) { return procent(LID.tier(t)); },
    plus: function (t) { return plus(LID.tier(t)); },
    korter: function (s, t) { return s * W.L[LID.tier(t)]; },
    naam: per('Gratis', 'VIP', 'High roller'),
    maat: per('S', 'M', 'L'),
    prijs: PRIJS,
    plannen: PLANNEN,
    proef: PROEF,
    rijen: RIJEN,
    gelijk: GELIJK,
    // De Pixelstad opent op 25 december 2026 om 12:00 Amsterdam (11:00 UTC; besluit eigenaar 12 dec, STIJL.md). Tot dan
    // toont /game/stad een pagina "in aanbouw" en zijn /stad en /stad2 dicht voor spelers (server/routes/stad-dicht.js).
    STAD_OPENT: Date.UTC(2026, 11, 25, 11, 0, 0),
    // Een tier uit wat dan ook: 0/1/2 of 'gratis'/'vip'/'hr'. Alles wat onbekend is, is gratis.
    tier: function (x) {
      if (x === 1 || x === 'vip') return 'vip';
      if (x === 2 || x === 'hr') return 'hr';
      return 'gratis';
    },
    // Waarde van een sleutel voor een tier, bijvoorbeeld LID.van('garage', 'vip') = 8.
    van: function (sleutel, tier) {
      if (!Object.prototype.hasOwnProperty.call(W, sleutel)) throw new Error('onbekende sleutel in LID: ' + sleutel);
      return W[sleutel][LID.tier(tier)];
    }
  };
  Object.keys(W).forEach(function (k) { LID[k] = W[k]; });

  return Object.freeze(LID);
});
