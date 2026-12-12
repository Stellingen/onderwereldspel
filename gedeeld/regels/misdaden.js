/*
 * gedeeld/regels/misdaden.js
 * De 60 klussen (ontwerp 01 §6.1 en §6.3, namen volgens FEITEN §5.2 / besluit J).
 *
 * Per klus staat hier alleen wat het ontwerp kiest: rang, id, naam, soort, minigame, basiskans en hitte. Energie, buit,
 * XP, wachttijd, celstraf en inleg, boete of steekpenning rekent dit bestand uit met de formules van 01 §6.3. De test
 * (tests/eenheid/regels.test.js) legt de uitkomst naast de tabel uit het ontwerp.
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
   * wacht  factor op de wachttijd        cel   factor op de celstraf (0 = geen cel)
   * pak    kans om opgepakt te worden bij een mislukte klus met s = 0,5 (0 = niet)
   * inleg  deel van de gemiddelde buit dat vooraf betaald wordt en bij mislukken kwijt is (smokkel)
   * steek  steekpenning vooraf, bij mislukken kwijt (invloed)
   * boete  boete bij mislukken als deel van de gemiddelde buit (fraude: aangifte; straat rang 0-1: met 30% kans)
   */
  var SOORTEN = Object.freeze({
    // buit × 0,92 ten opzichte van 01 §6.1 (M2-25, besluit groepseigenaar 12 dec): een gewone speler die de beste klus
    // kiest, haalt zonder bonussen 1,00 × W per energiepunt; kleding, achtergrond, vakmanschap en familie geven samen tot +10%
    straat: Object.freeze({ en: 0.9, buit: 0.78, wacht: 1, cel: 0.6, pak: 0.35, inleg: 0, steek: 0, boete: 0 }),
    kraak: Object.freeze({ en: 1.0, buit: 0.92, wacht: 1, cel: 1, pak: 0.55, inleg: 0, steek: 0, boete: 0 }),
    geweld: Object.freeze({ en: 1.1, buit: 1.06, wacht: 1.4, cel: 1.5, pak: 0.65, inleg: 0, steek: 0, boete: 0, gezondheid: 15 }),
    fraude: Object.freeze({ en: 1.0, buit: 0.87, wacht: 1.2, cel: 0, pak: 0, inleg: 0, steek: 0, boete: 0.5 }),
    smokkel: Object.freeze({ en: 1.1, buit: 1.15, wacht: 1.2, cel: 1.2, pak: 0.50, inleg: 0.35, steek: 0, boete: 0 }),
    invloed: Object.freeze({ en: 1.2, buit: 1.10, wacht: 1.8, cel: 0, pak: 0, inleg: 0, steek: 0.25, boete: 0, fiod: 25 })
  });

  // Vaste getallen uit de formules van 01 §6.3.
  var F = Object.freeze({
    EN_BASIS: 5, EN_PER_RANG: 0.8, EN_MIN: 3,
    S_IJK: 0.6,                    // de buit is geijkt op eigen rang en s = 0,6
    BUIT_IJK: 1.09,                // 0,85 + 0,4 × 0,6
    KANS_IJK: 3,                   // 30 × (0,6 − 0,5)
    LO: 2 / 3, HI: 4 / 3,
    XP_MIN: 3,
    WACHT_PER_EN: 25, WACHT_MIN: 60, WACHT_VAST_TOT_RANG: 1,
    CEL_BASIS: 2, CEL_PER_RANG: 1.6, CEL_MAX: 60,
    STRAAT_BOETE_TOT_RANG: 1, STRAAT_BOETE_KANS: 0.3,
    HITTE_MISLUKT: 3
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

  // Heeft deze klus bij mislukken een boete met 30% kans (straat op rang 0 en 1)?
  function straatBoete(r, soort) { return soort === 'straat' && r <= F.STRAAT_BOETE_TOT_RANG; }

  /*
   * Gemiddelde buit `gem` in cent (exact), zo dat bij eigen rang en s = 0,6 geldt:
   *   kans × 1,09 × gem − inleg − (1 − kans) × boete = W(r) × en × soort.buit,  kans = (basis + 3) / 100.
   */
  function gemiddelde(r, soort, basis, en) {
    var S = SOORTEN[soort];
    var k = (basis + F.KANS_IJK) / 100;
    var a = k * F.BUIT_IJK - S.inleg - S.steek - (1 - k) * S.boete;
    if (straatBoete(r, soort)) a -= (1 - k) * F.STRAAT_BOETE_KANS;
    return neem('eenheden').W(r) * en * S.buit / a;
  }

  function wachttijd(r, soort, en) {
    if (r <= F.WACHT_VAST_TOT_RANG) return F.WACHT_MIN;
    return Math.max(F.WACHT_MIN, Math.round(en * F.WACHT_PER_EN * SOORTEN[soort].wacht)); // hele seconden
  }

  function celstraf(r, soort) {
    var f = SOORTEN[soort].cel;
    if (!f || straatBoete(r, soort)) return 0;
    return Math.min(F.CEL_MAX, Math.round((F.CEL_BASIS + F.CEL_PER_RANG * r) * f));
  }

  function maakKlus(x, nr) {
    var r = x[0], soort = x[3], basis = x[5], hitte = x[6];
    var S = SOORTEN[soort];
    var en = energie(r, soort);
    var gem = gemiddelde(r, soort, basis, en);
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
      xp: Math.max(F.XP_MIN, Math.round(en * neem('eenheden').X(r))),
      wacht: wachttijd(r, soort, en),
      hitte: [hitte, hitte * F.HITTE_MISLUKT],
      cel: celstraf(r, soort),
      inleg: S.inleg ? rondTabel(S.inleg * gem) : 0,
      steekpenning: S.steek ? rondTabel(S.steek * gem) : 0,
      boete: S.boete ? rondTabel(S.boete * gem) : (straatBoete(r, soort) ? rondTabel(gem) : 0),
      boeteKans: S.boete ? 1 : (straatBoete(r, soort) ? F.STRAAT_BOETE_KANS : 0),
      weggestuurd: straatBoete(r, soort),
      aangifte: soort === 'fraude',
      gezondheid: S.gezondheid || 0,
      fiod: S.fiod || 0,
      pak: straatBoete(r, soort) ? 0 : S.pak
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
    celstraf: celstraf
  };
});
