/*
 * gedeeld/regels/misdaden.js
 * De 60 klussen (ontwerp 01 §6.1 en §6.3, namen volgens FEITEN §5.2 / besluit J).
 *
 * Per klus staat hier alleen wat het ontwerp kiest: rang, id, naam, soort, minigame, basiskans en hitte. Energie, buit,
 * XP, wachttijd, celstraf en inleg, boete of steekpenning rekent dit bestand uit met de formules van 01 §6.3. De test
 * (tests/eenheid/regels.test.js) legt de uitkomst naast de vastgelegde tabel.
 *
 * Eenvoudronde (19 december): een klus kost minder energie (3 tot 8 in plaats van 5 tot 24), zodat een lege tank na een
 * half uur weer genoeg geeft voor een ronde (10 klussen op rang 0, 5 op rang 10, voor gratis spelers). Buit en XP volgen de
 * energie, dus inkomen en XP per uur blijven binnen de balanspoort; op de lagere rangen geeft een klus minstens XP_MIN XP.
 * Elke klus staat na afloop 15 seconden op wacht (alleen die klus). Op rang 0 en 1 is straatwerk een gewone straatklus: wie
 * mislukt, kan worden opgepakt (na de zachte start van kans.js).
 *
 * Bedragen in cent (hele centen), wachttijd in seconden (gratis, zonder lidfactor), celstraf in minuten (zonder lidfactor).
 * Draait in Node (CommonJS) en in de browser (OW.regels.misdaden). Geen DOM.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak(wortel);
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.regels = wortel.OW.regels || {};
    wortel.OW.regels.misdaden = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function (wortel) {
  'use strict';

  function neem(naam) {
    if (typeof module === 'object' && module && module.exports && typeof require === 'function') return require('./' + naam);
    return wortel.OW.regels[naam];
  }

  /*
   * De zes soorten (01 §6.1).
   * en     factor op de energie          buit  buit per energie in W
   * cel    factor op de celstraf (0 = geen cel)
   * pak    kans om opgepakt te worden bij een mislukte klus met s = 0,5 (0 = niet), bij de energie van 01 §6.3
   * inleg  deel van de gemiddelde buit dat vooraf betaald wordt en bij mislukken kwijt is (smokkel)
   * steek  steekpenning vooraf, bij mislukken kwijt (invloed)
   * boete  boete bij mislukken als deel van de gemiddelde buit (fraude: aangifte)
   */
  var SOORTEN = Object.freeze({
    // buit per soort dicht bij elkaar (eenvoudronde): met 15 s wachttijd speelt een speler steeds de beste klus, dus wat die
    // per energiepunt geeft is wat hij verdient. Zo blijft de gewone speler onder 1,10 × W (gedeeld/balans.js KLUS_W_MAX)
    straat: Object.freeze({ en: 0.9, buit: 0.82, cel: 0.6, pak: 0.35, inleg: 0, steek: 0, boete: 0 }),
    kraak: Object.freeze({ en: 1.0, buit: 0.81, cel: 1, pak: 0.55, inleg: 0, steek: 0, boete: 0 }),
    geweld: Object.freeze({ en: 1.1, buit: 0.84, cel: 1.5, pak: 0.65, inleg: 0, steek: 0, boete: 0, gezondheid: 15 }),
    fraude: Object.freeze({ en: 1.0, buit: 0.80, cel: 0, pak: 0, inleg: 0, steek: 0, boete: 0.5 }),
    smokkel: Object.freeze({ en: 1.1, buit: 0.86, cel: 1.2, pak: 0.50, inleg: 0.35, steek: 0, boete: 0 }),
    invloed: Object.freeze({ en: 1.2, buit: 0.85, cel: 0, pak: 0, inleg: 0, steek: 0.25, boete: 0, fiod: 25 })
  });

  // Vaste getallen uit de formules van 01 §6.3 (energie, XP en wachttijd: eenvoudronde 19 december).
  var F = Object.freeze({
    EN_BASIS: 3.6, EN_PER_RANG: 0.15, EN_MIN: 3,
    S_IJK: 0.6,                    // de buit is geijkt op eigen rang en s = 0,6 (de kans en buitfactor daarbij uit kans.js)
    LO: 2 / 3, HI: 4 / 3,
    XP_EN_MIN: 5,                  // een klus geeft minstens de XP van zoveel energie (de lagere rangen)
    XP_MIN: 7,                     // en minstens zoveel XP (rang 0 tot 2: de eerste dag gaat om tijd, niet om energie)
    WACHT: 15,                     // seconden op wacht na de klus, alleen die klus (× de lidfactor van lid.js)
    CEL_BASIS: 2, CEL_PER_RANG: 1.6, CEL_MAX: 60,
    CEL_DEEL: 0.55,                // de cel is korter dan in 01, zodat een arrestatie niet meteen de hele sessie kost
    REF_EN_BASIS: 5, REF_EN_PER_RANG: 0.8,   // de energie per klus uit 01 §6.3: maat voor hitte, pakkans, schade en FIOD
    HITTE_MISLUKT: 3,
    // De cel op de lage rangen is een tik op de vingers (speeltest eenvoud punt 20): hooguit 2 minuten tot en met rang 3,
    // ook na een mislukte vlucht, met hitte en herhaling; daarna per rang 2,5 minuut ruimer, vanaf rang 8 geen grens meer
    CEL_KAP_S: 120, CEL_KAP_TOT: 3, CEL_KAP_STAP_S: 150, CEL_KAP_VANAF: 8
  });

  // [rang, id, naam, soort, minigame, basiskans, hitte bij gelukt]
  var RIJEN = [
    [0, 'bedelen', 'Bedelen bij Centraal', 'straat', 'talk', 80, 2],
    [0, 'zakkenrollen', 'Zakkenrollen op het Damplein', 'straat', 'grab', 74, 2],
    [0, 'winkeldief', 'Winkeldiefstal bij de drogist', 'straat', 'sneak', 72, 2],
    [1, 'fiets', 'Fietsen jatten bij het station', 'straat', 'lock', 74, 2],
    [1, 'pakketjes', 'Pakketjes van de stoep', 'straat', 'lookout', 76, 2],
    [1, 'tikkie', 'Nep-Tikkie in de groepsapp', 'fraude', 'call', 68, 1],
    [2, 'autokraak', 'Autokraak in de parkeergarage', 'kraak', 'lock', 66, 3],
    [2, 'envelop', 'Envelop naar de Overkant', 'smokkel', 'route', 66, 3],
    [2, 'hoimam', '“Hoi mam, nieuw nummer”', 'fraude', 'call', 68, 1],
    [3, 'katalysator', 'Katalysatoren zagen', 'straat', 'saw', 74, 2],
    [3, 'tickets', 'Valse festivaltickets', 'fraude', 'hack', 68, 1],
    [3, 'snackbar', 'Beschermgeld bij een snackbar', 'geweld', 'talk', 60, 5],
    [4, 'villa', 'Villa leeghalen aan de Rijnoever', 'kraak', 'lock', 62, 3],
    [4, 'avondwinkel', 'Avondwinkel overvallen', 'geweld', 'heist', 56, 5],
    [4, 'koper', 'Koperkabel van een bouwplaats', 'straat', 'saw', 76, 2],
    [5, 'apotheek', 'Apotheek na sluitingstijd', 'kraak', 'wire', 62, 3],
    [5, 'webshop', 'Nepwebshop met sneakers', 'fraude', 'call', 68, 1],
    [5, 'pokerkelder', 'Illegale pokerkelder runnen', 'smokkel', 'deal', 64, 3],
    [6, 'ramkraak', 'Ramkraak bij een elektronicazaak', 'geweld', 'heist', 56, 5],
    [6, 'plofkraak', 'Plofkraak op een pinautomaat', 'kraak', 'wire', 58, 3],
    [6, 'vijftigjes', 'Valse briefjes van vijftig', 'fraude', 'sort', 68, 1],
    [7, 'havenroute', 'Smokkelroute via de haven', 'smokkel', 'route', 60, 4],
    [7, 'zuidas', 'Kantoor leeghalen op de Zuidkant', 'kraak', 'peek', 62, 4],
    [7, 'horloge', 'Horlogeroof op een terras', 'geweld', 'grab', 56, 6],
    [8, 'uithalen', 'Uithalen in de Wielhaven', 'smokkel', 'follow', 60, 4],
    [8, 'juwelier', 'Juwelier aan de Regentengracht', 'geweld', 'heist', 56, 6],
    [8, 'chanteren', 'Een vastgoedbaron chanteren', 'invloed', 'call', 65, 2],
    [9, 'wapenlading', 'Wapenlading van de vrachtboot', 'smokkel', 'route', 58, 4],
    [9, 'truckparking', 'Ladingdiefstal op een truckparking', 'geweld', 'sort', 58, 6],
    [9, 'kunstveiling', 'Vervalste kunst veilen', 'fraude', 'deal', 68, 2],
    [10, 'matchfixing', 'Een voetbalwedstrijd kopen', 'invloed', 'talk', 65, 2],
    [10, 'geldtransport', 'Geldtransport onderscheppen', 'geweld', 'heist', 54, 6],
    [10, 'ransomware', 'Ransomware bij een gemeente', 'fraude', 'hack', 68, 2],
    [11, 'bankoverval', 'Bankoverval', 'geweld', 'safe', 52, 6],
    [11, 'drugslab', 'Lab van een rivaal leeghalen', 'geweld', 'sneak', 56, 6],
    [11, 'douanier', 'Een douanier op de loonlijst', 'invloed', 'talk', 67, 2],
    [12, 'museum', 'Kunstroof uit het museum', 'kraak', 'wire', 60, 4],
    [12, 'goudtransport', 'Goudtransport op Polderveld', 'geweld', 'follow', 54, 6],
    [12, 'sigaretten', 'Sigarettenlading over de Ring', 'smokkel', 'route', 62, 4],
    [13, 'havenbaas', 'De havenbaas omkopen', 'invloed', 'talk', 65, 2],
    [13, 'antwerpen', 'Diamantroof in de Kluiszaal', 'kraak', 'safe', 60, 4],
    [13, 'verzekeraar', 'Losgeld van een verzekeraar', 'fraude', 'hack', 68, 2],
    [14, 'londen', 'Veilingavond op het Landhuis', 'kraak', 'sneak', 62, 5],
    [14, 'voorkennis', 'Beurshandel met voorkennis', 'invloed', 'deal', 65, 3],
    [14, 'monaco', 'Een superjacht stelen', 'smokkel', 'route', 58, 5],
    [15, 'casinokraak', 'De kluis van het casino', 'kraak', 'safe', 58, 5],
    [15, 'privejet', 'Privéjet vol contant geld onderscheppen', 'geweld', 'heist', 56, 7],
    [15, 'onlinecasino', 'Illegaal online casino', 'fraude', 'hack', 70, 3],
    [16, 'aanbesteding', 'Een gemeentelijke aanbesteding', 'invloed', 'check', 65, 3],
    [16, 'geneve', 'De vrijhavenkluis', 'kraak', 'peek', 60, 5],
    [16, 'zuidamerika', 'Een eigen lijn over zee', 'smokkel', 'follow', 60, 5],
    [17, 'centralebank', 'De kluis van de Centrale Bank', 'kraak', 'safe', 58, 5],
    [17, 'rechter', 'Een rechter in je zak', 'invloed', 'talk', 65, 3],
    [17, 'cryptobeurs', 'Een cryptobeurs laten verdwijnen', 'fraude', 'hack', 68, 3],
    [18, 'lobbyist', 'Een lobbyist op de loonlijst', 'invloed', 'talk', 65, 3],
    [18, 'kaaiman', 'Een brievenbusstichting', 'fraude', 'memory', 68, 3],
    [18, 'tanker', 'Een olietanker kapen', 'geweld', 'route', 54, 7],
    [19, 'kartelvrede', 'Vrede tussen twee kartels', 'invloed', 'talk', 65, 3],
    [19, 'rotterdam', 'De haven overnemen', 'smokkel', 'follow', 60, 5],
    [19, 'kroonjuwelen', 'De kroonjuwelen', 'kraak', 'sneak', 58, 5]
  ];

  // Bedragen in de tabel worden net afgerond: onder € 100 op € 5, onder € 1.000 op € 10, onder € 10.000 op € 100,
  // daarboven op € 1.000 (zo staat de tabel in 01 §6.3). Invoer en uitvoer in cent.
  function rondTabel(cent) {
    var euro = cent / 100;
    var stap = euro < 100 ? 5 : euro < 1000 ? 10 : euro < 10000 ? 100 : 1000;
    return Math.round(euro / stap) * stap * 100;
  }

  function energie(r, soort) {
    return Math.max(F.EN_MIN, Math.round((F.EN_BASIS + F.EN_PER_RANG * r) * SOORTEN[soort].en));
  }

  /*
   * Gemiddelde buit `gem` in cent (exact), zo dat bij eigen rang en s = 0,6 (zonder bonussen) geldt:
   *   kans × buitfactor × gem − inleg − steekpenning − (1 − kans) × boete = W(r) × en × soort.buit,
   * met kans en buitfactor uit kans.js (kansNa en de buitcurve).
   */
  function gemiddelde(r, soort, basis, en) {
    var S = SOORTEN[soort];
    var K = neem('kans');
    var k = K.kansNa(K.snelBasis(basis), F.S_IJK) / 100;
    var a = k * (K.G.BUIT_S_BASIS + K.G.BUIT_S * F.S_IJK) - S.inleg - S.steek - (1 - k) * S.boete;
    return neem('eenheden').W(r) * en * S.buit / a;
  }

  // Wachttijd in seconden (Gratis): voor elke klus gelijk.
  function wachttijd() { return F.WACHT; }

  /*
   * Deel van een klus uit 01 §6.3: de energie van nu gedeeld door de energie die daar bij deze rang en soort hoort
   * (5 + 0,8 × rang, × de factor van de soort). Wat per klus gebeurt (hitte, de kans om opgepakt te worden, schade, FIOD)
   * schaalt hiermee, zodat het per energiepunt (en dus per uur) blijft zoals 01 het ijkte, ook nu er meer klussen per uur
   * kunnen. De celstraf zelf blijft die van 01: je wordt minder vaak opgepakt, niet korter.
   */
  function deel(r, soort, en) { return en / ((F.REF_EN_BASIS + F.REF_EN_PER_RANG * r) * SOORTEN[soort].en); }

  // Celstraf in minuten (Gratis, zonder hitte en recidive), 01 §6.3. Hooguit CEL_MAX, minstens 1 minuut.
  // De langste cel (in seconden, ook na een mislukte vlucht) voor een klus van rang r; Infinity vanaf CEL_KAP_VANAF.
  function celKapS(r) {
    if (r >= F.CEL_KAP_VANAF) return Infinity;
    return F.CEL_KAP_S + F.CEL_KAP_STAP_S * Math.max(0, r - F.CEL_KAP_TOT);
  }

  function celstraf(r, soort) {
    var f = SOORTEN[soort].cel;
    if (!f) return 0;
    return Math.max(1, Math.min(F.CEL_MAX, Math.round((F.CEL_BASIS + F.CEL_PER_RANG * r) * f * F.CEL_DEEL)));
  }

  // Op twee decimalen (hitte is een kommagetal).
  function twee(x) { return Math.round(x * 100) / 100; }

  function maakKlus(x, nr) {
    var r = x[0], soort = x[3], basis = x[5], hitte = x[6];
    var S = SOORTEN[soort];
    var en = energie(r, soort);
    var d = deel(r, soort, en);
    var gem = gemiddelde(r, soort, basis, en);
    var h = twee(hitte * d);
    var k = {
      nr: nr,
      id: x[1],
      naam: x[2],
      rang: r,
      soort: soort,
      spel: x[4],
      en: en,
      kans: basis,
      lo: rondTabel(F.LO * gem),
      hi: rondTabel(F.HI * gem),
      gem: Math.round(gem),
      xp: Math.max(F.XP_MIN, Math.round(Math.max(en, F.XP_EN_MIN) * neem('eenheden').X(r))),
      wacht: wachttijd(),
      hitte: [h, twee(h * F.HITTE_MISLUKT)],
      cel: celstraf(r, soort),
      inleg: S.inleg ? rondTabel(S.inleg * gem) : 0,
      steekpenning: S.steek ? rondTabel(S.steek * gem) : 0,
      boete: S.boete ? rondTabel(S.boete * gem) : 0,
      boeteKans: S.boete ? 1 : 0,
      aangifte: soort === 'fraude',
      gezondheid: S.gezondheid ? Math.max(1, Math.round(S.gezondheid * d)) : 0,
      fiod: S.fiod ? Math.max(1, Math.round(S.fiod * d)) : 0,
      pak: twee(S.pak * d)
    };
    return Object.freeze(k);
  }

  var KLUSSEN = Object.freeze(RIJEN.map(maakKlus));
  var PER_ID = Object.create(null);
  KLUSSEN.forEach(function (k) { PER_ID[k.id] = k; });

  function klus(id) { return PER_ID[id] || null; }
  function vanRang(r) { return KLUSSEN.filter(function (k) { return k.rang === r; }); }

  return {
    SOORTEN: SOORTEN,
    F: F,
    KLUSSEN: KLUSSEN,
    klus: klus,
    vanRang: vanRang,
    rondTabel: rondTabel,
    energie: energie,
    gemiddelde: gemiddelde,
    wachttijd: wachttijd,
    celstraf: celstraf,
    celKapS: celKapS,
    deel: deel
  };
});
