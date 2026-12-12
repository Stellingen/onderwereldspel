/*
 * gedeeld/mg/tabel.js (pakket M1-08, gat G1 uit bespreking 09)
 * De minigametabel: per klus-minigame het soort invoer, de vensters per niveau, het aantal rondes, het tempo, de minimale
 * speelduur, de formule voor de score s (0..1), de moeilijkheid per rang, de makkelijkste stand en Ruime timing.
 *
 * Bronnen: inventaris 04 (de 18 spellen zoals ze nu werken), advies 02-techniek/10 (vensters per niveau, ondergrens
 * ±60 ms toets en ±75 ms tik, ook na rang en lidmaatschap), ontwerp 02 §4 en §6.2 (ticket, minDuur, s), ontwerp 01 §6.2
 * (s verschuift kans en buit; gewone speler s ≈ 0,6; speelduur 8 tot 20 s) en advies 03-ui/07 (Ruime timing: tempo × 0,75,
 * vensters × 1,5, hooguit de uitslag Goed).
 *
 * Alleen gegevens en rekenwerk, geen DOM. Draait in Node (CommonJS) en in de browser (OW.mg.tabel). Het raamwerk (M1-09)
 * leest hier de vensters en de correctie-afspraken, de spellen (M1-10 en verder) de rondes en het tempo, de server
 * (M1-07) minDuurMs en controleer(). Het spelersmodel onderaan is een ijkhulp voor de tabel en voor de bot `mens` (02 §10.4).
 *
 * Eenheden: vensters en reactietijden in ms, rondetijden en antwoordtijden in seconden, speelduur in ms (zoals duur_ms).
 *
 * M2-25 (balanspoort, eigenaar van dit bestand na de teammanager minigames): eigen rijen voor de spellen buiten de klussen
 * (vluchten, carjacken, bajes, oefenen, opdracht, verhoor, slag), met `gebruik` en `rangen`; de invoer van sort, peek en
 * route zoals de spellen hem gebruiken (tik op het veld); `verwerk` (het oordeel van route, rennen en plankgas); de
 * gokcorrectie voor de spellen met drie bewegingen; follow en memory onder 16 s; en het blinde model (blind()): wat een
 * speler haalt die niet kijkt (raden, rammen of altijd na dezelfde tijd drukken). Zie docs/revamp/bouw/overleg/minigames.md.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.tabel = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  function vries(o) {
    Object.keys(o).forEach(function (k) { if (o[k] && typeof o[k] === 'object') vries(o[k]); });
    return Object.freeze(o);
  }
  function klem(x, a, b) { return x < a ? a : x > b ? b : x; }
  function getal(x, d) { return typeof x === 'number' && isFinite(x) ? x : d; }

  // -------------------------------------------------------------------------------------------------------------------
  // 1. Afspraken die voor alle spellen gelden

  // Niveau van de speler in deze klus (advies 02/10 §4). p loopt van 0 tot 1; elk niveau begint bij zijn p.
  // Een beginner krijgt het krapste venster; tussen twee niveaus loopt het glijdend mee.
  var NIVEAUS = [
    { naam: 'Beginner', p: 0 },
    { naam: 'Gevorderd', p: 0.3 },
    { naam: 'Professional', p: 0.55 },
    { naam: 'Meester', p: 0.8 }
  ];

  // p uit gegevens die de server heeft: vakmanschap op deze klus (sterren 0..5) en rangen boven de klus (hooguit 4).
  // 5 sterren en 4 rangen erboven = 1 (Meester). Een klus die net opengaat (eigen rang, 0 sterren) is Beginner.
  var NIVEAU_P = { PER_STER: 0.12, PER_RANG: 0.1, RANGEN_MAX: 4 };

  // Timingvensters: halve breedte in ms rond het doelmoment, ná correctie (advies 02/10 §4).
  // `precies` geeft de precisiepunten in s; op een telefoon 10 ms ruimer, net als het raakvenster. De ondergrens geldt
  // altijd, ook na rang en makkelijke stand.
  var TIMING = {
    toets: [75, 90, 105, 120],
    tik: [90, 105, 120, 135],
    precies: { toets: [35, 40, 45, 50], tik: [45, 50, 55, 60] },
    ondergrens: { toets: 60, tik: 75 },
    bovengrens: { toets: 150, tik: 165 }      // daarboven is het geen timing meer; alleen Ruime timing mag erover
  };

  // Reactiespellen: tijd (ms, na correctie) tussen het teken en de laatste druk die nog telt, per niveau.
  // Ondergrens 450 ms toets en 500 ms tik (advies 02/10 §4). `precies` = zo snel gereageerd geeft de precisiepunten.
  var REACTIE = {
    toets: [520, 560, 600, 640],
    tik: [560, 600, 640, 680],
    precies: [320, 335, 350, 365],
    ondergrens: { toets: 450, tik: 500 }
  };

  // Wat de afspraken in 02 §4.2 aan het raamwerk vragen; de getallen staan hier zodat er maar één kopie is.
  var CORRECTIE = {
    basis: { toets: 15, muis: 15, tik: 45 },  // correctie = basis + 1,5 × mediane frametijd, tot kalibratie
    perFrame: 1.5,
    max: 150,
    laatOngekalibreerd: 1.2,                  // late kant × 1,2 zolang er niet gekalibreerd of bijgesteld is
    ruweKlok: 8,                              // tijdstempels op een raster van 16,7 ms: vensters + 8 ms
    bijstellen: { minDrukken: 8, deel: 0.5, max: 20 }
  };

  // Moeilijkheid per rang. w = rang van de klus / 19 (0 bij de eerste klussen, 1 bij rang 19).
  // Hogere klussen: meer rondes (zie per spel), sneller tempo en iets krappere vensters en antwoordtijden.
  // De krimp is klein genoeg dat een gewone speler op zijn eigen rang rond s = 0,6 blijft (de buit is daarop geijkt).
  // KRIMP per soort: zoveel smaller worden vensters, reactietijd, antwoordtijd en wisselduur op rang 19.
  var RANG = { MAX: 19, TEMPO: 0.3, KRIMP: { timing: 0.15, reactie: 0.15, keuze: 0.1, volg: 0.1 } };

  // Makkelijkste stand: de eerste klussen van een nieuwe speler en het vluchtspel na de eerste mislukking (01 §3.1, §6.2).
  // Vensters van een Meester, rang 0, minder rondes en een rustiger tempo. Telt verder als een gewoon spel.
  var MAKKELIJK = { TOT_KLUS: 5, P: 1, RONDES_MIN: 3, MIN_RONDES: 1, TEMPO: 0.85 };

  // Ruime timing (instelling, advies 03-ui/07 beslispunt 1, T-33): tempo × 0,75, vensters en antwoordtijden × 1,5,
  // spellen met `zonderKlokBijRuim` zonder tijdslimiet (dan telt snelheid niet mee: vol). Hooguit de uitslag Goed
  // (≥ 0,65; Perfect is ≥ 0,9, 01 §6.2). Het plafond staat op 0,7 en niet op 0,89: met 1,5 × de vensters haalt bijna
  // iedereen 0,8 of meer, en dan zou Ruime timing voor elke speler lonen. Zo haal je Goed voor de dagdoelen, maar niet
  // meer dan een gewone speler zonder de instelling (model: 0,59 tot 0,72).
  var RUIM = { TEMPO: 0.75, VENSTERS: 1.5, S_MAX: 0.7, SNEL_ZONDER_KLOK: 1 };

  // Keuzespellen: antwoordtijd = factor × mu van het spel. Het deel boven mu is de ruimte voor lezen en twijfel; de
  // ondergrens (min × mu) is de gemiddelde antwoordtijd plus de correctie, ook na rang (advies 02/10 §4).
  // kortst: sneller dan dit (s) kan een mens niet lezen en drukken; telt mee in de minimale speelduur, en zo snel
  // antwoordt ook de bot `perfect`.
  var ANTWOORD = { factor: [1.65, 1.75, 1.85, 1.95], min: 1.08, kortst: 0.15 };

  // Keuzespellen: wie antwoordt binnen dit deel van de antwoordtijd krijgt het volle tempodeel van s.
  var SNEL_DEEL = 0.15;

  // Blind spelen (raden, rammen, altijd na dezelfde tijd drukken) mag gemiddeld niet meer opleveren dan dit. s = 0,3 is
  // wat overslaan telt voor de pakkans (01 §6.2, kans.js OVERSLAAN_PAK_S) en geeft dezelfde kans als overslaan (−6).
  var BLIND_MAX = 0.3;

  // -------------------------------------------------------------------------------------------------------------------
  // 2. De spellen
  //
  // soort    timing  : één druk per ronde op een doelmoment, oordeel met de timingvensters
  //          reactie : er gebeurt iets op een onverwacht moment, op tijd (en op de goede plek) reageren
  //          keuze   : een vraag of teken, binnen de antwoordtijd het goede antwoord kiezen
  //          volg    : onthouden waar iets is terwijl het schuift, dan kiezen
  // invoer   acties zoals het raamwerk ze kent (02 §4.1): codes op e.code, `teken` op e.key, tik op het veld of een knop
  // rondes   [basis, erbij op rang 19]: rondes = basis + afgerond(erbij × w)
  // doelNa   timing: seconden van het begin van een ronde tot het doelmoment, [min, max] bij tempo 1
  // wacht    reactie: seconden tot het teken, [min, max] bij tempo 1
  // pauze    seconden na elke ronde (uitslag van de druk tonen); schaalt mee met het tempo
  // mu       keuze: gemiddelde antwoordtijd van een gewone speler in s (oude model CG_TYPES, crimegames*.js); de
  //          antwoordtijd per niveau is ANTWOORD.factor × mu, nooit onder ANTWOORD.min × mu
  // opties   keuze en volg: aantal mogelijke antwoorden (bepaalt de gokcorrectie)
  // vlot     volg: wie binnen zoveel seconden na de vraag de goede kiest, krijgt de precisiepunten
  // toon     seconden kijktijd vooraf (onthouden: [vast, per ronde], mag eerder klaar; meekijken: per cijfer, vast)
  // score    s = treffer × max(0, T − fout × F) / N + precies × Pr / N + snel × snelheid × max(0, T − F) / N (zonder fout-telling: T)   (zie score())
  // extra    reactie: ms die kiezen en bewegen bovenop de kale reactietijd kosten (plek kiezen, één of twee banen
  //          wisselen); komt bij de reactietijd en bij de precieze grens. coyote: een wissel tot zoveel ms na de
  //          doorkomst telt nog (advies 02/10 §5)
  // zonderKlokBijRuim  bij Ruime timing geen antwoordtijd (onthouden, nakijken, slot; advies 03-ui/07 T-33)
  // keuzes   reactie: zoveel bewegingen of plekken waaruit de goede gekozen moet worden (plekken, banen, spring/buk/wijk);
  //          dan telt een verkeerde beweging met de gokcorrectie fout = 1 / (keuzes − 1), zodat rammen niet loont
  // verwerk  reactie met banen: ms na de doorkomst (langste reactietijd + coyote) voor het oordeel valt, zodat invoer die
  //          iets later binnenkomt nog meetelt (route; goedgekeurd door de groepseigenaar, 12 dec)
  // gebruik  waar het spel speelt: klus (de 18 klusspellen), vlucht, carjack, bajes, oefen, opdracht, verhoor, familie
  // rangen   buiten de klussen: laagste en hoogste rang waarop het spel voorkomt (voor de ijking en de tests)
  // sTelt    false als de server de uitslag zelf naspeelt en s nergens voor telt (slag: families.js speelNa)
  var DRUK = { druk: { codes: ['Space', 'Enter'], tik: 'veld' } };
  function kies(n) { return { kies: { codes: 'cijfers', n: n, tik: 'knop' } }; }
  function kiesVeld(n, extra) { var k = { codes: 'cijfers', n: n, tik: 'veld' }; if (extra) k.extra = extra; return { kies: k }; }
  var S_TIMING = { treffer: 0.5, precies: 0.5, snel: 0, fout: 0 };
  var S_REACTIE = { treffer: 0.6, precies: 0.4, snel: 0, fout: 0 };
  // drie bewegingen of banen: gokcorrectie 1 / (3 − 1) (M2-25; was 0 zonder gokcorrectie)
  var S_REACTIE3 = { treffer: 0.6, precies: 0.4, snel: 0, fout: 0.5 };
  var BANEN3 = {
    links: { codes: ['ArrowLeft', 'KeyA'] }, rechts: { codes: ['ArrowRight', 'KeyD'] }, baan: { tik: 'veld' }
  };
  // een rij die de getallen van een ander spel overneemt, met wat anders is
  function als(id, extra) {
    var o = {}, b = SPELLEN[id];
    Object.keys(b).forEach(function (k) { o[k] = b[k]; });
    Object.keys(extra).forEach(function (k) { o[k] = extra[k]; });
    return o;
  }
  function sKeuze(n) { return { treffer: 0.5, precies: 0, snel: 0.5, fout: Math.round(1000 / (n - 1)) / 1000 }; }

  var SPELLEN = {
    // ---- timing
    sneak: {
      naam: 'Sluipen', soort: 'timing', invoer: DRUK, rondes: [5, 2],
      doelNa: [1.0, 2.2], pauze: 0.5, score: S_TIMING
    },
    safe: {
      naam: 'Kluis kraken', soort: 'timing', invoer: DRUK, rondes: [4, 2],
      doelNa: [1.2, 2.6], pauze: 0.6, score: S_TIMING
    },
    deal: {
      naam: 'Dealen', soort: 'timing', invoer: DRUK, rondes: [5, 2],
      doelNa: [0.8, 2.0], pauze: 0.5, score: S_TIMING
    },
    saw: {
      // slagVariatie (besluit groepseigenaar 12 dec, M2-25): de duur van elke slag moet per slag variëren, uit het zaad,
      // tussen slagVariatie[0] en [1] × doelNa[0], en de eerste slag begint na een aanloop van 0 tot 1 slag. Nu neemt
      // saw.js (en bajeswerk maakWerk) een vaste maat: blind meetikken raakt alles (tests/eenheid/mg-tabel.test.js
      // BLIND_OPEN). Zodra de logica dit leest, toetst de tabel de slag per slag als doelNa × [0,8 .. 1,2].
      naam: 'Ritme', soort: 'timing', invoer: DRUK, rondes: [10, 3],
      doelNa: [0.9, 0.9], slagVariatie: [0.8, 1.2], pauze: 0, score: S_TIMING
    },
    // slot: een mis laat de paniek oplopen; vol = eerst de adem (zelfde druk en vensters), dat kost alleen tijd
    lock: {
      naam: 'Slot', soort: 'timing', invoer: DRUK, rondes: [6, 2],
      doelNa: [0.6, 1.6], pauze: 0.4, score: S_TIMING, zonderKlokBijRuim: true
    },
    // ---- reactie
    grab: {
      // wacht 0,8 tot 3,2 s (was tot 1,8): met één knop en geen plek loonde altijd na dezelfde tijd drukken (blind 0,50
      // tot 0,67); met deze spreiding blijft dat onder BLIND_MAX, ook op rang 19 en als Meester (M2-25)
      naam: 'Grijpen', soort: 'reactie', invoer: DRUK, rondes: [5, 2],
      wacht: [0.8, 3.2], pauze: 0.5, score: S_REACTIE
    },
    lookout: {
      naam: 'Uitkijken', soort: 'reactie', invoer: { kies: { codes: 'cijfers', n: 4, tik: 'plek' } }, rondes: [5, 2],
      wacht: [0.9, 1.6], pauze: 0.5, plekken: 4, extra: 220, score: { treffer: 0.65, precies: 0.35, snel: 0, fout: 0.333 }
    },
    route: {
      naam: 'Route', soort: 'reactie', rondes: [5, 3],
      invoer: BANEN3,
      wacht: [0.6, 1.0], pauze: 0.4, banen: 3, keuzes: 3, extra: 330, coyote: 60, verwerk: 120, score: S_REACTIE3
    },
    // ---- keuze
    talk: {
      mu: 2.9, naam: 'Gesprek', soort: 'keuze', invoer: kies(3), opties: 3, rondes: [4, 1],
      pauze: 1.1, score: sKeuze(3)
    },
    call: {
      mu: 3.4, naam: 'Bellen', soort: 'keuze', invoer: kies(3), opties: 3, rondes: [3, 0],   // 3 beurten op elke rang: hooguit 15 s
      pauze: 1.4, score: sKeuze(3)
    },
    heist: {
      mu: 1.7, naam: 'Overval', soort: 'keuze', invoer: kies(4), opties: 4, rondes: [6, 3],
      pauze: 0.9, score: sKeuze(4)
    },
    wire: {
      mu: 1.8, naam: 'Alarm', soort: 'keuze', invoer: kies(4), opties: 4, rondes: [5, 2],
      pauze: 1.0, score: sKeuze(4)
    },
    sort: {
      mu: 1.15, naam: 'Keuren', soort: 'keuze', invoer: kiesVeld(2, ['ArrowLeft', 'ArrowRight']),
      opties: 2, rondes: [8, 4], pauze: 0.6, score: sKeuze(2)
    },
    check: {
      mu: 3.2, naam: 'Nakijken', soort: 'keuze', invoer: kies(4), opties: 4, rondes: [3, 0],   // 3 op elke rang: beginner op rang 16 tot 18 onder 18 s (was 19 s)
      pauze: 1.2, score: sKeuze(4), zonderKlokBijRuim: true
    },
    memory: {
      mu: 2.5, naam: 'Onthouden', soort: 'keuze', invoer: Object.assign(kies(3), { klaar: { codes: ['Space', 'Enter'], tik: 'knop' } }),
      opties: 3, rondes: [3, 0], toon: [2, 1.2], toonMin: 1, pauze: 0.8,      // 3 vragen op elke rang: onder 16 s
      score: sKeuze(3), zonderKlokBijRuim: true
    },
    hack: {
      mu: 1.15, naam: 'Hacken', soort: 'keuze', opties: 16, rondes: [8, 4],
      invoer: { teken: { tekens: '0123456789ABCDEF', op: 'key', tik: 'knop' } },
      pauze: 0.1, score: sKeuze(16)
    },
    peek: {
      mu: 0.95, naam: 'Meekijken', soort: 'keuze', opties: 10, rondes: [4, 2],
      invoer: kiesVeld(10),
      toonPer: 0.7, pauze: 0.15, score: sKeuze(10)
    },
    // ---- volg
    follow: {
      naam: 'Volgen', soort: 'volg', opties: 3, rondes: [3, 0],      // 3 rondes op elke rang: onder 16 s (was 17,6 tot 18,1 s)
      invoer: { kies: { codes: 'cijfers', n: 3, extra: ['ArrowLeft', 'ArrowDown', 'ArrowRight'], tik: 'knop' } },
      toon: 1.2, verstop: 0.4, wissels: [3, 0], wisselDuur: [0.5, 0.5, 0.54, 0.58], wisselMin: 0.34, antwoordTijd: 4,
      // fout 0,5 (was 0,25): met de echte logica haalde blind gokken 0,32 (besluit groepseigenaar 12 dec; nu ±0,22). Om de
      // beginner in de band te houden: wisselDuur Beginner 0,50 (was 0,46) en vlot 0,9 (was 1,1) (M2-25)
      vlot: 0.9, pauze: 0.8, score: { treffer: 0.6, precies: 0.4, snel: 0, fout: 0.5 }
    }
  };
  Object.keys(SPELLEN).forEach(function (id) { SPELLEN[id].gebruik = 'klus'; });

  // ---- buiten de klussen (M2-25). Ontwerp 01 en 05 noemen voor deze spellen geen eigen getallen; elk neemt de getallen
  // over van het spel waarvan het tot nu toe de stand leende (zodat er niets verandert als het naar zijn eigen rij wijst),
  // met alleen wat dat spel anders doet.
  // vluchten (01 §7.2: "Vluchten (minigame, kans als bij controle)"; groep 4)
  SPELLEN.rennen = als('route', {
    naam: 'Rennen', gebruik: 'vlucht', rangen: [0, 19], keuzes: 3, score: S_REACTIE3,
    invoer: { spring: { codes: ['Space', 'ArrowUp', 'KeyW'] }, buk: { codes: ['ArrowDown', 'KeyS'] },
      wijk: { codes: ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'] }, knop: { tik: 'veld' } }
  });
  SPELLEN.plankgas = als('route', {
    naam: 'Plankgas', gebruik: 'vlucht', rangen: [0, 19], keuzes: 3, score: S_REACTIE3,
    invoer: { links: { codes: ['ArrowLeft', 'KeyA'], tik: 'veld' }, rechts: { codes: ['ArrowRight', 'KeyD'], tik: 'veld' },
      rem: { codes: ['ArrowDown', 'KeyS', 'Space'], tik: 'veld', vasthouden: true } }
  });
  // carjacken: zes aanpakken, vanaf Sjacheraar (FEITEN §2), elk 9 tot 18 s (groep 4)
  var CJ = { gebruik: 'carjack', rangen: [3, 19] };
  SPELLEN['carjack-tank'] = als('grab', Object.assign({ naam: 'Tankstation' }, CJ));
  SPELLEN['carjack-bezorger'] = als('lookout', Object.assign({ naam: 'Bezorger', invoer: kiesVeld(3), plekken: 3, keuzes: 3,
    score: { treffer: 0.65, precies: 0.35, snel: 0, fout: 0.5 } }, CJ));
  SPELLEN['carjack-licht'] = als('deal', Object.assign({ naam: 'Stoplicht' }, CJ));
  SPELLEN['carjack-garage'] = als('safe', Object.assign({ naam: 'Parkeergarage' }, CJ));
  SPELLEN['carjack-tik'] = als('sneak', Object.assign({ naam: 'Valse aanrijding' }, CJ));
  SPELLEN['carjack-oprit'] = als('call', Object.assign({ naam: 'Oprit', invoer: kiesVeld(3) }, CJ));
  // de bajes (01 §7.3: vier klusjes, elk 2 minuten straf eraf) en ontsnappen (01 §7.4); groep 5
  // bajeswerk speelt altijd op rang 0 (besluit groepseigenaar 12 dec: op rang 19 duurde de wasserij 19 s)
  var BJ = { gebruik: 'bajes', rangen: [0, 0] };
  // wasserij: gokcorrectie 3 in plaats van 1 (twee antwoorden): blind gokken gaf met de score van sort ±0,13, nu ±0,02
  // (besluit groepseigenaar: maak dat 0; helemaal 0 kan niet zolang een gok alles goed kan hebben)
  SPELLEN['bajes-was'] = als('sort', Object.assign({ naam: 'Wasserij', score: { treffer: 0.5, precies: 0, snel: 0.5, fout: 3 } }, BJ));
  SPELLEN['bajes-keuken'] = als('deal', Object.assign({ naam: 'Keuken' }, BJ));
  SPELLEN['bajes-werk'] = als('saw', Object.assign({ naam: 'Werkplaats' }, BJ));
  SPELLEN['bajes-boek'] = als('memory', Object.assign({ naam: 'Bibliotheek' }, BJ));
  SPELLEN.ontsnap = als('grab', { naam: 'Ontsnappen', gebruik: 'bajes', rangen: [0, 19] });
  SPELLEN.verhoor = als('call', { naam: 'Verhoor', gebruik: 'verhoor', rangen: [0, 19], invoer: kiesVeld(3) });
  // oefenen telt niet mee (02 §5); de opdracht van Huurmoord vanaf Soldaat; de slag van de families vanaf Loopjongen
  SPELLEN.oefen = als('sneak', { naam: 'Oefenen', gebruik: 'oefen', rangen: [0, 19] });
  SPELLEN.opdracht = als('sneak', { naam: 'Opdracht', gebruik: 'opdracht', rangen: [10, 19] });
  // slag: de server speelt na met families.js (signaal 0,7 tot 2,0 s, winst als je na 120 ms en voor de tegenpartij
  // drukt); deze rij beschrijft het spel voor het raamwerk, s telt nergens
  SPELLEN.slag = als('grab', { naam: 'Slag', gebruik: 'familie', rangen: [2, 19], rondes: [6, 0], wacht: [0.7, 2.0], sTelt: false });

  // -------------------------------------------------------------------------------------------------------------------
  // 3. Rekenen

  function niveauP(o) {
    o = o || {};
    if (typeof o.p === 'number') return klem(o.p, 0, 1);
    var boven = klem(getal(o.rang, 0) - getal(o.rangKlus, 0), 0, NIVEAU_P.RANGEN_MAX);
    return klem(NIVEAU_P.PER_STER * klem(getal(o.sterren, 0), 0, 5) + NIVEAU_P.PER_RANG * boven, 0, 1);
  }

  function niveauNaam(p) {
    var n = NIVEAUS[0].naam;
    NIVEAUS.forEach(function (x) { if (p >= x.p - 1e-9) n = x.naam; });
    return n;
  }

  // waarde uit een rij van vier (één per niveau), glijdend tussen de beginpunten, vlak na Meester
  function opNiveau(rij, p) {
    for (var i = NIVEAUS.length - 1; i >= 0; i--) {
      if (p >= NIVEAUS[i].p) {
        if (i === NIVEAUS.length - 1) return rij[i];
        var a = NIVEAUS[i].p, b = NIVEAUS[i + 1].p;
        return rij[i] + (rij[i + 1] - rij[i]) * (p - a) / (b - a);
      }
    }
    return rij[0];
  }

  /*
   * De stand van één spel voor één speler: alles wat spel, raamwerk en server nodig hebben.
   * o = { rangKlus 0..19, rang, sterren 0..5, p (in plaats van rang en sterren), klusNr, makkelijk, ruim }
   */
  function stand(id, o) {
    var S = SPELLEN[id];
    if (!S) throw new Error('onbekende minigame: ' + id);
    o = o || {};
    var makkelijk = !!o.makkelijk || (typeof o.klusNr === 'number' && o.klusNr >= 1 && o.klusNr <= MAKKELIJK.TOT_KLUS);
    var ruim = !!o.ruim;
    var w = makkelijk ? 0 : klem(getal(o.rangKlus, 0), 0, RANG.MAX) / RANG.MAX;
    var p = makkelijk ? MAKKELIJK.P : niveauP(o);
    var krimp = 1 - RANG.KRIMP[S.soort] * w;
    var tempo = (1 + RANG.TEMPO * w) * (makkelijk ? MAKKELIJK.TEMPO : 1) * (ruim ? RUIM.TEMPO : 1);
    var breed = ruim ? RUIM.VENSTERS : 1;
    var rondes = S.rondes[0] + Math.round(S.rondes[1] * w);
    if (makkelijk) rondes = Math.max(MAKKELIJK.RONDES_MIN, rondes - MAKKELIJK.MIN_RONDES);
    var zonderKlok = ruim && !!S.zonderKlokBijRuim;
    var pauze = S.pauze / tempo;
    var st = {
      spel: id, soort: S.soort, w: w, p: p, niveau: niveauNaam(p), makkelijk: makkelijk, ruim: ruim,
      zonderKlok: zonderKlok, rondes: rondes, tempo: tempo, pauze: pauze,
      sMax: ruim ? RUIM.S_MAX : 1
    };
    var vast;                                                    // seconden die het spel zelf kost, los van de speler
    if (S.soort === 'timing') {
      st.doelNa = [S.doelNa[0] / tempo, S.doelNa[1] / tempo];
      st.venster = {};
      ['toets', 'tik'].forEach(function (b) {
        var h = Math.max(TIMING.ondergrens[b], opNiveau(TIMING[b], p) * krimp);
        if (!ruim) h = Math.min(TIMING.bovengrens[b], h);
        st.venster[b] = Math.round(h * breed);
      });
      st.precies = { toets: Math.round(opNiveau(TIMING.precies.toets, p)), tik: Math.round(opNiveau(TIMING.precies.tik, p)) };
      st.rondeKlok = zonderKlok ? null : st.doelNa[1] + 1.2 / tempo;   // geen druk: na nog een doorgang telt hij als mis
      vast = rondes * (pauze + st.doelNa[0]);
      st.minDuurMs = Math.floor(vast * 1000);
    } else if (S.soort === 'reactie') {
      st.wacht = [S.wacht[0] / tempo, S.wacht[1] / tempo];
      st.reactie = {};
      ['toets', 'tik'].forEach(function (b) {
        st.reactie[b] = Math.round(Math.max(REACTIE.ondergrens[b], opNiveau(REACTIE[b], p) * krimp + (S.extra || 0)) * breed);
      });
      st.reactie.precies = Math.round(opNiveau(REACTIE.precies, p) + (S.extra || 0));
      if (S.coyote) st.coyote = S.coyote;
      vast = rondes * (pauze + st.wacht[0]);
      st.minDuurMs = Math.floor(vast * 1000);
    } else if (S.soort === 'keuze') {
      var a = Math.round(Math.max(ANTWOORD.min * S.mu, opNiveau(ANTWOORD.factor, p) * S.mu * krimp) * breed * 100) / 100;
      st.antwoord = zonderKlok ? null : a;
      st.opties = S.opties;
      var toon = 0, toonMin = 0;
      if (S.toon) { toon = (S.toon[0] + S.toon[1] * rondes) / tempo; toonMin = S.toonMin; }
      if (S.toonPer) { toon = toonMin = S.toonPer * rondes / tempo; }
      toon = Math.round(toon * 100) / 100;
      toonMin = Math.round(toonMin * 100) / 100;
      st.toon = toon;
      st.toonMin = toonMin;              // eerder klaar met kijken mag tot hier (spatie of knop)
      vast = rondes * pauze;
      st.minDuurMs = Math.floor((vast + toonMin + rondes * ANTWOORD.kortst) * 1000);
      // snelheid uit de speelduur: alles op de laatste tel = 0, alles binnen SNEL_DEEL van de antwoordtijd = 1
      st.duurTraagMs = Math.round((vast + toon + rondes * a) * 1000);
      st.duurSnelMs = Math.round((vast + toon + rondes * a * SNEL_DEEL) * 1000);
    } else {                                                     // volg
      var wis = S.wissels[0] + Math.round(S.wissels[1] * w);
      st.wissels = wis;
      st.wisselDuur = Math.round(Math.max(S.wisselMin, opNiveau(S.wisselDuur, p) * krimp) * breed / (makkelijk ? MAKKELIJK.TEMPO : 1) * 1000) / 1000;
      st.antwoord = zonderKlok ? null : S.antwoordTijd * breed;
      st.vlot = Math.round(S.vlot * breed * 100) / 100;
      st.opties = S.opties;
      vast = rondes * ((S.toon + S.verstop) / tempo + wis * st.wisselDuur + pauze);
      st.minDuurMs = Math.floor(vast * 1000);
    }
    st.vastMs = Math.round(vast * 1000);
    return vries(st);
  }

  /*
   * De score s (0..1) uit de uitslag. u = { treffers T, missers, fouten F, precies Pr, duur_ms }.
   *   missers = rondes − treffers (te vroeg, te laat, fout of niets); fouten = de missers waarbij actief fout gekozen is
   *   (keuze: verkeerd antwoord; telt met de gokcorrectie, zodat raak gokken gemiddeld niets oplevert);
   *   precies = treffers binnen het precieze venster (timing) of de snelle reactietijd (reactie).
   * s = treffer × max(0, T − fout × F) / N + precies × Pr / N + snel × snelheid × max(0, T − F) / N (zonder fout-telling: T), begrensd op 0..sMax.
   * snelheid (keuze) = (duurTraag − duur) / (duurTraag − duurSnel), begrensd op 0..1; zonder klok (Ruim) 1.
   * Afgerond op 3 decimalen, zodat browser en server hetzelfde getal hebben.
   */
  function score(id, u, st) {
    var S = SPELLEN[id];
    if (!S) throw new Error('onbekende minigame: ' + id);
    st = st || stand(id, {});
    u = u || {};
    var N = st.rondes;
    var T = klem(Math.floor(getal(u.treffers, 0)), 0, N);
    var F = klem(Math.floor(getal(u.fouten, 0)), 0, N - T);
    var Pr = klem(Math.floor(getal(u.precies, 0)), 0, T);
    var snel = 0;
    if (S.score.snel > 0) {
      if (st.zonderKlok) snel = RUIM.SNEL_ZONDER_KLOK;
      else snel = klem((st.duurTraagMs - getal(u.duur_ms, st.duurTraagMs)) / (st.duurTraagMs - st.duurSnelMs), 0, 1);
    }
    // het snelheidsdeel telt alleen de treffers boven gokken uit: elke fout kost er een (anders loont meteen gokken)
    // (een rij met een strengere gokcorrectie dan 1, zoals de wasserij, telt die ook in het tempodeel)
    var Tsnel = S.score.fout > 0 ? Math.max(0, T - Math.max(1, S.score.fout) * F) : T;
    var s = S.score.treffer * Math.max(0, T - S.score.fout * F) / N + S.score.precies * Pr / N + S.score.snel * snel * Tsnel / N;
    s = klem(s, 0, st.sMax);
    return Math.round(s * 1000) / 1000;
  }

  /*
   * Controle voor de server (02 §6.2: "s past bij treffers en missers"). Geeft { ok, reden, s }.
   * De server rekent zelf s uit met score(); een afwijking van meer dan 0,002 of een onmogelijke telling is niet ok.
   */
  function controleer(id, u, st) {
    if (!SPELLEN[id]) return { ok: false, reden: 'spel', s: 0 };
    st = st || stand(id, {});
    u = u || {};
    var N = st.rondes;
    function heel(x) { return typeof x === 'number' && isFinite(x) && x >= 0 && Math.floor(x) === x; }
    if (!heel(u.treffers) || !heel(u.missers) || !heel(u.fouten || 0) || !heel(u.precies || 0)) return { ok: false, reden: 'telling', s: 0 };
    if (u.treffers + u.missers !== N) return { ok: false, reden: 'rondes', s: 0 };
    if ((u.fouten || 0) > u.missers || (u.precies || 0) > u.treffers) return { ok: false, reden: 'telling', s: 0 };
    if (!(typeof u.duur_ms === 'number' && isFinite(u.duur_ms) && u.duur_ms >= 0)) return { ok: false, reden: 'duur', s: 0 };
    var s = score(id, u, st);
    if (typeof u.s === 'number' && Math.abs(u.s - s) > 0.002) return { ok: false, reden: 'score', s: s };
    return { ok: true, reden: null, s: s };
  }

  function minDuurMs(id, o) { return stand(id, o).minDuurMs; }

  // -------------------------------------------------------------------------------------------------------------------
  // 4. Spelersmodel (ijkhulp; ook de basis voor de bot `mens` van 02 §10.4)
  //
  // timing : drukfout na correctie ~ N(bias, sd) in ms; de beginner heeft niet gekalibreerd (late kant × 1,2).
  // reactie: reactietijd na correctie ~ N(mu, sd) in ms, `vals` = kans per ronde op een te vroege gok.
  // keuze  : antwoordtijd = spel.mu × tempo ~ N, spreiding spel.sd × spreiding; tik kost `tikExtra` s meer;
  //          kans op een verkeerd antwoord e0 + fout × e1 (per spel).
  // volg   : nodige wisselduur om er één te volgen ~ N(mu, sd) in s; daarna kiezen in `antwoord` s (spreiding per spel),
  //          wie hem kwijt is twijfelt `twijfel` s langer en gokt.
  // De getallen: aanraking en scherm volgens advies 02/10 §1 (spreiding 55 ms toets, 65 ms tik voor een gewone speler),
  // reactie- en antwoordtijden volgens het oude CG_HUM-model (crimegames.js:48) na aftrek van de correctie.
  var MODEL = {
    spelers: {
      beginner: {
        timing: { toets: { bias: 20, sd: 68 }, tik: { bias: 30, sd: 78 }, gekalibreerd: false },
        reactie: { toets: { mu: 410, sd: 100 }, tik: { mu: 440, sd: 110 }, vals: 0.05 },
        keuze: { tempo: 1.2, spreiding: 1.25, fout: 1, tikExtra: 0.08 },
        volg: { mu: 0.34, sd: 0.10, antwoord: 1.25 }
      },
      gemiddeld: {
        timing: { toets: { bias: 10, sd: 55 }, tik: { bias: 15, sd: 65 }, gekalibreerd: true },
        reactie: { toets: { mu: 360, sd: 80 }, tik: { mu: 385, sd: 90 }, vals: 0.03 },
        keuze: { tempo: 1.0, spreiding: 1.0, fout: 0.5, tikExtra: 0.06 },
        volg: { mu: 0.30, sd: 0.09, antwoord: 1.0 }
      },
      // perfect: de bot `perfect` van 02 §10.4: drukt precies op het doel, antwoordt meteen en goed
      perfect: {
        perfect: true,
        timing: { toets: { bias: 0, sd: 0 }, tik: { bias: 0, sd: 0 }, gekalibreerd: true },
        reactie: { toets: { mu: 0, sd: 0 }, tik: { mu: 0, sd: 0 }, vals: 0 },
        keuze: { tempo: 0, spreiding: 0, fout: 0, tikExtra: 0 },
        volg: { mu: 0, sd: 0, antwoord: 0.1 }
      },
      geoefend: {
        timing: { toets: { bias: 5, sd: 38 }, tik: { bias: 8, sd: 45 }, gekalibreerd: true },
        reactie: { toets: { mu: 305, sd: 55 }, tik: { mu: 325, sd: 62 }, vals: 0.01 },
        keuze: { tempo: 0.8, spreiding: 0.8, fout: 0, tikExtra: 0.04 },
        volg: { mu: 0.26, sd: 0.08, antwoord: 0.8 }
      }
    },
    // per spel: hoe lastig het timingdoel te zien is (factor op sd), of de antwoordtijd en foutkans van een gewone speler
    spel: {
      sneak: { sd: 1.0 }, safe: { sd: 1.0 }, deal: { sd: 1.0 }, saw: { sd: 0.9 }, lock: { sd: 1.0 },
      grab: {}, lookout: { e0: 0.02, e1: 0.04 }, route: { e0: 0.02, e1: 0.04 },
      talk: { sd: 0.6, e0: 0.02, e1: 0.05 },
      call: { sd: 0.8, e0: 0.02, e1: 0.06 },
      heist: { sd: 0.4, e0: 0.015, e1: 0.04 },
      wire: { sd: 0.4, e0: 0.01, e1: 0.03 },
      sort: { sd: 0.3, e0: 0.01, e1: 0.04 },
      check: { sd: 0.8, e0: 0.02, e1: 0.05 },
      memory: { sd: 0.5, e0: 0.02, e1: 0.06, kijk: 0.8 },
      hack: { sd: 0.3, e0: 0.01, e1: 0.03 },
      peek: { sd: 0.25, e0: 0.015, e1: 0.05 },
      follow: { e0: 0.01, e1: 0.03, sd: 0.3, twijfel: 0.8 },
      // buiten de klussen: het model van het spel waarvan de getallen komen
      rennen: { e0: 0.02, e1: 0.04 }, plankgas: { e0: 0.02, e1: 0.04 },
      'carjack-tank': {}, 'carjack-bezorger': { e0: 0.02, e1: 0.04 }, 'carjack-licht': { sd: 1.0 }, 'carjack-garage': { sd: 1.0 },
      'carjack-tik': { sd: 1.0 }, 'carjack-oprit': { sd: 0.8, e0: 0.02, e1: 0.06 },
      'bajes-was': { sd: 0.3, e0: 0.01, e1: 0.04 }, 'bajes-keuken': { sd: 1.0 }, 'bajes-werk': { sd: 0.9 },
      'bajes-boek': { sd: 0.5, e0: 0.02, e1: 0.06, kijk: 0.8 }, ontsnap: {}, verhoor: { sd: 0.8, e0: 0.02, e1: 0.06 },
      oefen: { sd: 1.0 }, opdracht: { sd: 1.0 }, slag: {}
    }
  };

  // De afgesproken band voor de modelscore (gemiddelde s) bij niveau Beginner (een klus die net open is).
  // beginner : op een telefoon op de laagste rang van het spel; s ≈ 0,5 tot 0,6 geeft de kans van de kaart (01 §6.2:
  //            kans = kansVoor + 30 × (s − 0,5)) en de buit waarop de tabel geijkt is (s = 0,6).
  // gemiddeld: toets en tik, laagste en hoogste rang; de gewone speler van 01 (s ≈ 0,6).
  // geoefend : toets en tik, laagste en hoogste rang; ruim in Goed (≥ 0,65) en duidelijk beter dan overslaan (dat telt
  //            als s = 0,3 voor de pakkans en kost −6 punten kans en buit × 0,80), maar onder de bewakergrens van
  //            gemiddeld 0,95 (01 §14.2).
  var BAND = {
    beginner: [0.45, 0.65],
    gemiddeld: [0.55, 0.72],
    geoefend: [0.72, 0.93],
    afstand: 0.15            // geoefend ligt minstens zoveel boven beginner op dezelfde stand en bron
  };

  // Vast zaad, zodat de modelscores elke keer gelijk zijn (mulberry32).
  function rng(zaad) {
    var a = zaad >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function normaal(r) {
    var u = 1 - r(), v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  function tussen(r, ab) { return ab[0] + (ab[1] - ab[0]) * r(); }

  // Speelt één spel met het model; geeft de uitslag { treffers, missers, fouten, precies, duur_ms }.
  function speelModel(id, st, speler, bron, r) {
    var S = SPELLEN[id], M = MODEL.spelers[speler], X = MODEL.spel[id] || {};
    var N = st.rondes, T = 0, F = 0, Pr = 0, duur = 0, i;
    var foutKans = M.perfect ? 0 : (X.e0 || 0) + M.keuze.fout * (X.e1 || 0);
    var kortst = M.perfect ? ANTWOORD.kortst : 0.25;             // snelste antwoord in s
    if (S.soort === 'timing') {
      var tm = M.timing[bron], laat = st.venster[bron] * (M.timing.gekalibreerd ? 1 : CORRECTIE.laatOngekalibreerd);
      for (i = 0; i < N; i++) {
        var e = tm.bias + tm.sd * (X.sd || 1) * normaal(r);
        if (e >= -st.venster[bron] && e <= laat) { T++; if (Math.abs(e) <= st.precies[bron]) Pr++; } else F++;
        duur += st.pauze + tussen(r, st.doelNa) + e / 1000;
      }
      F = 0;                                                     // timing: geen gokcorrectie (fout = 0)
    } else if (S.soort === 'reactie') {
      var rm = M.reactie[bron], L = st.reactie[bron], vals = M.reactie.vals || 0;   // vals staat per speler, niet per bron
      for (i = 0; i < N; i++) {
        duur += st.pauze + tussen(r, st.wacht);
        if (r() < vals) { F++; continue; }                       // te vroeg gegokt
        var rt = rm.mu + (S.extra || 0) + rm.sd * normaal(r);
        if (rt > L + (st.coyote || 0)) { duur += L / 1000; continue; }   // te laat (coyote telt mee, zoals in route.js)
        duur += rt / 1000;
        if (r() < foutKans) { F++; continue; }                   // verkeerde plek of baan
        T++; if (rt <= st.reactie.precies) Pr++;
      }
      if (S.score.fout === 0) F = 0;
    } else if (S.soort === 'keuze') {
      var km = M.keuze, D = st.antwoord == null ? Infinity : st.antwoord;
      duur = M.perfect ? st.toonMin : Math.max(st.toonMin, st.toon * (X.kijk || 1));
      for (i = 0; i < N; i++) {
        var a = Math.max(kortst, S.mu * km.tempo + (bron === 'tik' ? km.tikExtra : 0) + X.sd * km.spreiding * normaal(r));
        duur += st.pauze;
        if (a > D) { duur += D; continue; }                      // te lang gewacht
        duur += a;
        if (r() < foutKans) F++; else T++;
      }
    } else {                                                     // volg
      var vm = M.volg;
      for (i = 0; i < N; i++) {
        var mee = true;
        for (var j = 0; j < st.wissels && !M.perfect; j++) if (vm.mu + vm.sd * normaal(r) > st.wisselDuur) { mee = false; break; }
        var goed = mee ? r() >= foutKans : r() < 1 / st.opties;
        var at = Math.max(kortst, vm.antwoord + (mee ? 0 : X.twijfel) + (M.perfect ? 0 : X.sd) * normaal(r));
        if (goed) { T++; if (at <= st.vlot) Pr++; } else F++;
        duur += st.vastMs / 1000 / N + at;
      }
    }
    return { treffers: T, missers: N - T, fouten: F, precies: Pr, duur_ms: Math.round(duur * 1000) };
  }

  /*
   * Blind spelen: wat haalt iemand die niet kijkt? Drie manieren, elk een uitslag per spel die score() beoordeelt:
   *   raden   timing en reactie: één druk op een willekeurig moment in de ronde, op een willekeurige plek of beweging;
   *           keuze en volg: meteen een willekeurig antwoord (snel, dus het volle tempodeel als het raak is)
   *   rammen  zo vaak drukken als het kan: de eerste druk van de ronde telt (alle spellen nemen één druk per ronde), dus
   *           meteen aan het begin van de ronde; bij een keuze of plek steeds dezelfde (de eerste)
   *   vast    altijd na dezelfde tijd drukken (een klokje in je hoofd): de beste tijd op een rooster van 10 ms
   * Elk spel moet daarnaast in zijn eigen test bewijzen dat de logica dit ook zo telt (een druk in de pauze telt niet,
   * één druk per ronde, een verkeerde plek is een fout). Dit model zegt alleen wat de tabel dan toelaat.
   * Geeft { raden, rammen, vast, max, vastNa } met de gemiddelde s (en de beste vaste tijd in s na het begin van de ronde).
   */
  function speelBlind(id, st, wijze, d, r, bron) {
    var S = SPELLEN[id], N = st.rondes, T = 0, F = 0, Pr = 0, i;
    var k = S.keuzes || S.plekken || S.banen || 1;               // kans op de goede plek of beweging bij raden: 1 / k
    if (S.soort === 'timing') {
      var v = st.venster[bron] / 1000, p = st.precies[bron] / 1000;
      var eind = st.rondeKlok == null ? st.doelNa[1] + 1.2 / st.tempo : st.rondeKlok;
      for (i = 0; i < N; i++) {
        var doel = tussen(r, st.doelNa);
        var x = wijze === 'raden' ? eind * r() : wijze === 'rammen' ? 0.02 : d;
        var e = Math.abs(x - doel);
        if (e <= v) { T++; if (e <= p) Pr++; }
      }
    } else if (S.soort === 'reactie') {
      var L = (st.reactie[bron] + (st.coyote || 0)) / 1000, pr = st.reactie.precies / 1000;
      var tot = st.wacht[1] + L;
      for (i = 0; i < N; i++) {
        var teken = tussen(r, st.wacht);
        var y = wijze === 'raden' ? tot * r() : wijze === 'rammen' ? 0.02 : d;
        var goed = wijze === 'rammen' ? r() < 1 / k : r() < 1 / k;   // rammen: steeds dezelfde knop; de plek wisselt per ronde
        if (y < teken) { if (S.score.fout > 0) F++; continue; }    // te vroeg: een fout waar fouten tellen, anders mis
        if (y > teken + L) continue;                               // te laat
        if (!goed) { F++; continue; }
        T++; if (y - teken <= pr) Pr++;
      }
      if (S.score.fout === 0) F = 0;
    } else {                                                       // keuze en volg: een willekeurig antwoord, zo snel als het mag
      var n = st.opties || 2;
      for (i = 0; i < N; i++) { if ((wijze === 'rammen' ? r() < 1 / n : r() < 1 / n)) { T++; Pr++; } else F++; }
      if (S.soort === 'keuze') Pr = 0;
    }
    return { treffers: T, missers: N - T, fouten: Math.min(F, N - T), precies: Math.min(Pr, T), duur_ms: st.minDuurMs };
  }

  function blind(id, o, n, zaad) {
    var S = SPELLEN[id], st = stand(id, o), uit = {};
    n = n || 2000;
    ['toets', 'tik'].forEach(function (bron) {
      ['raden', 'rammen'].forEach(function (w) {
        var r = rng(zaad == null ? 5 : zaad), som = 0;
        for (var i = 0; i < n; i++) som += score(id, speelBlind(id, st, w, 0, r, bron), st);
        uit[w] = Math.max(uit[w] || 0, som / n);
      });
      if (S.soort === 'timing' || S.soort === 'reactie') {
        var hoog = S.soort === 'timing' ? (st.rondeKlok == null ? st.doelNa[1] + 1.2 / st.tempo : st.rondeKlok)
          : st.wacht[1] + st.reactie[bron] / 1000;
        for (var d = 0; d <= hoog + 1e-9; d += 0.01) {
          var r2 = rng(zaad == null ? 7 : zaad), som2 = 0, m = Math.max(200, Math.round(n / 4));
          for (var j = 0; j < m; j++) som2 += score(id, speelBlind(id, st, 'vast', d, r2, bron), st);
          if (!(uit.vast >= som2 / m)) { uit.vast = som2 / m; uit.vastNa = Math.round(d * 100) / 100; }
        }
      } else uit.vast = uit.raden;
    });
    uit.max = Math.max(uit.raden, uit.rammen, uit.vast);
    Object.keys(uit).forEach(function (x) { uit[x] = Math.round(uit[x] * 1000) / 1000; });
    return uit;
  }

  /*
   * Gemiddelde modelscore: verwacht(id, speler, bron, o, n, zaad) → { s, sd, duurMs }.
   * speler 'beginner' | 'gemiddeld' | 'geoefend', bron 'toets' | 'tik', o zoals bij stand().
   */
  function verwacht(id, speler, bron, o, n, zaad) {
    var st = stand(id, o), r = rng(zaad == null ? 1 : zaad);
    n = n || 3000;
    var som = 0, kw = 0, d = 0;
    for (var i = 0; i < n; i++) {
      var u = speelModel(id, st, speler, bron, r);
      var s = score(id, u, st);
      som += s; kw += s * s; d += u.duur_ms;
    }
    var gem = som / n;
    return { s: Math.round(gem * 1000) / 1000, sd: Math.round(Math.sqrt(Math.max(0, kw / n - gem * gem)) * 1000) / 1000, duurMs: Math.round(d / n) };
  }

  [NIVEAUS, NIVEAU_P, TIMING, REACTIE, CORRECTIE, RANG, MAKKELIJK, RUIM, ANTWOORD, SPELLEN, MODEL, BAND].forEach(vries);
  return Object.freeze({
    NIVEAUS: NIVEAUS, NIVEAU_P: NIVEAU_P, TIMING: TIMING, REACTIE: REACTIE, CORRECTIE: CORRECTIE, RANG: RANG,
    MAKKELIJK: MAKKELIJK, RUIM: RUIM, ANTWOORD: ANTWOORD, SNEL_DEEL: SNEL_DEEL, BLIND_MAX: BLIND_MAX, SPELLEN: SPELLEN, MODEL: MODEL, BAND: BAND,
    ids: Object.freeze(Object.keys(SPELLEN)),
    niveauP: niveauP, niveauNaam: niveauNaam, stand: stand, score: score, controleer: controleer, minDuurMs: minDuurMs,
    speelModel: speelModel, verwacht: verwacht, rng: rng, speelBlind: speelBlind, blind: blind,
    klus: Object.freeze(Object.keys(SPELLEN).filter(function (id) { return SPELLEN[id].gebruik === 'klus'; }))
  });
});
