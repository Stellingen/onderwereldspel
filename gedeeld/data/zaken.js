/*
 * gedeeld/data/zaken.js (pakket M2-03)
 * De 18 zaken in 6 rijen (ontwerp 01 §9.8, FEITEN §4 en §9).
 *
 * - Prijs niveau 1 = 2 × I(rang van de rij) × (1 / 1,25 / 1,5) voor de drie zaken van een rij.
 * - Netto per dag op niveau 1 = prijs / terugverdientijd; de terugverdientijd loopt van 16 dagen (rij 1) in gelijke
 *   stappen van 3,2 dagen naar 32 dagen (rij 6) (M2-25, balanspoort; was 8 tot 16). Netto is al na personeel, onderhoud en 20% bronheffing; omzet = netto / 0,6.
 * - Verbouwen: naar niveau 2 kost 1,5 × prijs voor 1,5 × netto, naar niveau 3 kost 3 × prijs voor 2 × netto (van niveau 1).
 * - Elke zaak één keer per speler, hooguit 9 zaken voor iedereen. Verkopen: 60% van alles wat erin zit, naar de bank.
 * - Witwascapaciteit per zaak per dag = 1,5 × netto (route 1, server/routes/witwas.js).
 * - Opbrengst loopt op de klok van de server in de kas, voor iedereen even snel; lidmaatschap verandert niets aan het netto.
 *   Wanneer de kas "vol" is (LID.kasVolUur) is alleen het moment van de melding; er gaat nooit opbrengst verloren.
 *
 * Alle bedragen in hele centen; I(r) komt uit gedeeld/regels/eenheden.js. Draait in Node en in de browser
 * (OW.data.zaken). Geen DOM.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak(wortel);
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.data = wortel.OW.data || {};
    wortel.OW.data.zaken = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function (wortel) {
  'use strict';

  function neem(naam) {
    if (typeof module === 'object' && module && module.exports && typeof require === 'function') return require('../regels/' + naam);
    return wortel.OW.regels[naam];
  }
  // eenheden pas bij gebruik: in de bundel kan gedeeld/data/ vóór gedeeld/regels/ laden
  function E() { return neem('eenheden'); }

  var DAG_MS = 24 * 3600 * 1000;

  var Z = Object.freeze({
    MAX: 9,                       // zaken per speler, voor iedereen
    NIVEAU_MAX: 3,
    PRIJS_I: 2,                   // prijs = 2 × I(rang van de rij) × factor
    FACTOREN: Object.freeze([1, 1.25, 1.5]),
    TERUG_EERST: 16,               // terugverdientijd rij 1 (dagen)
    TERUG_LAATST: 32,             // terugverdientijd rij 6 (dagen)
    VERBOUW_PRIJS: Object.freeze([0, 2, 4]),      // naar niveau 2 en 3, × prijs
    NETTO_NIVEAU: Object.freeze([1, 1.25, 1.5]),       // netto per niveau, × netto van niveau 1
    VERKOOP: 0.6,                 // 60% van de inleg terug, naar de bank
    WITWAS_NETTO: 1.5,            // witwascapaciteit per zaak per dag, × netto
    OMZET_DEEL: 0.6,              // netto = 60% van de omzet
    BOUW: Object.freeze([null, 'zaakBouwen2', 'zaakBouwen3'])   // timers in gedeeld/regels/tijden.js
  });

  // [rij, rang van de rij]: Loopjongen, Inbreker, Gangster, Luitenant, Capo, Schaduwbaas
  var RIJEN = Object.freeze([
    Object.freeze({ rij: 1, rang: 2 }), Object.freeze({ rij: 2, rang: 5 }), Object.freeze({ rij: 3, rang: 8 }),
    Object.freeze({ rij: 4, rang: 11 }), Object.freeze({ rij: 5, rang: 14 }), Object.freeze({ rij: 6, rang: 17 })
  ]);

  // [id, naam, rij, plek in de rij 0..2]
  var LIJST = [
    ['fietsenmaker', 'Fietsenmaker', 1, 0], ['kapper', 'Kapperszaak', 1, 1], ['snackbar', 'Snackbar', 1, 2],
    ['wasserette', 'Wasserette', 2, 0], ['belwinkel', 'Belwinkel', 2, 1], ['nagelstudio', 'Nagelstudio', 2, 2],
    ['autowas', 'Autowasstraat', 3, 0], ['cafe', 'Bruin café', 3, 1], ['kleding', 'Kledingzaak', 3, 2],
    ['nachtclub', 'Nachtclub', 4, 0], ['garage', 'Garagebedrijf', 4, 1], ['bouw', 'Bouwbedrijf', 4, 2],
    ['transport', 'Transportbedrijf', 5, 0], ['hotel', 'Hotel aan de gracht', 5, 1], ['jachthaven', 'Jachthaven', 5, 2],
    ['overslag', 'Overslagbedrijf', 6, 0], ['casino', 'Grand Casino', 6, 1], ['rederij', 'Rederij', 6, 2]
  ];

  function terugDagen(rij) {
    return Z.TERUG_EERST + (Z.TERUG_LAATST - Z.TERUG_EERST) * (rij - 1) / (RIJEN.length - 1);
  }

  // De lijst wordt bij het eerste gebruik gemaakt (eenheden moeten dan geladen zijn).
  var ZAKEN = null, PER_ID = null;
  function lijst() {
    if (ZAKEN) return ZAKEN;
    ZAKEN = Object.freeze(LIJST.map(function (x) {
      var r = RIJEN[x[2] - 1];
      var prijs = E().centen(Z.PRIJS_I * E().I(r.rang) * Z.FACTOREN[x[3]]);
      var dagen = terugDagen(x[2]);
      return Object.freeze({
        id: x[0], naam: x[1], rij: x[2], rang: r.rang, prijs: prijs,
        terugDagen: dagen, netto1: E().centen(prijs / dagen)
      });
    }));
    PER_ID = Object.create(null);
    ZAKEN.forEach(function (z) { PER_ID[z.id] = z; });
    return ZAKEN;
  }

  function zaak(id) { lijst(); return (typeof id === 'string' && PER_ID[id]) || null; }

  function eisNiveau(n) {
    if (!(Number.isInteger(n) && n >= 1 && n <= Z.NIVEAU_MAX)) throw new RangeError('niveau moet 1, 2 of 3 zijn, niet ' + n);
    return n;
  }

  // Netto per dag in hele centen op niveau n.
  function netto(z, n) { return E().centen(z.netto1 * Z.NETTO_NIVEAU[eisNiveau(n) - 1]); }
  // Omzet per dag (weergave).
  function omzet(z, n) { return E().centen(netto(z, n) / Z.OMZET_DEEL); }
  // Wat verbouwen naar niveau n kost (n = 2 of 3).
  function verbouwPrijs(z, n) {
    if (n < 2) throw new RangeError('verbouwen gaat naar niveau 2 of 3');
    return E().centen(z.prijs * Z.VERBOUW_PRIJS[eisNiveau(n) - 1]);
  }
  // Alles wat erin zit op niveau n (koop plus verbouwingen).
  function inleg(z, n) {
    var s = z.prijs;
    for (var k = 2; k <= eisNiveau(n); k++) s += verbouwPrijs(z, k);
    return s;
  }
  function verkoop(inlegCent) { return Math.floor(inlegCent * Z.VERKOOP); }
  function witwasCapaciteit(z, n) { return Math.floor(netto(z, n) * Z.WITWAS_NETTO); }

  /*
   * Opbrengst in hele centen sinds het anker, exact op de klok van de server: floor(netto × (t − anker) / dag).
   * Met BigInt, zodat ook lange perioden exact blijven. Ophalen betaalt opbrengst(...) − alBetaald; zo maakt het niet uit
   * hoe vaak je ophaalt: een dag weg is precies gelijk aan elk uur ophalen.
   */
  function opbrengst(nettoPerDag, anker, t) {
    if (!(t > anker)) return 0;
    var x = BigInt(Math.round(nettoPerDag)) * BigInt(Math.round(t - anker)) / BigInt(DAG_MS);
    return Number(x);
  }

  /*
   * Kas van één zaak op tijdstip t. rij = { id (zaak), niveau, anker (ms), betaald (centen sinds anker),
   * open (centen uit een vorig stuk), bouwNaar, bouwKlaar (ms) }. Een verbouwing loopt: tot bouwKlaar het oude niveau,
   * daarna het nieuwe. Geeft { kas, niveau, anker, betaald, open, klaar (verbouwing voorbij) }: de stand alsof je op t
   * kijkt; wie hem bewaart, schrijft niveau, anker, betaald en open terug.
   */
  function kasOp(rij, t) {
    var z = zaak(rij.id);
    var niveau = rij.niveau, anker = rij.anker, betaald = rij.betaald || 0, open = rij.open || 0, klaar = false;
    if (rij.bouwNaar && rij.bouwKlaar <= t) {
      open += opbrengst(netto(z, niveau), anker, rij.bouwKlaar) - betaald;
      niveau = rij.bouwNaar; anker = rij.bouwKlaar; betaald = 0; klaar = true;
    }
    var kas = open + opbrengst(netto(z, niveau), anker, t) - betaald;
    return { kas: kas, niveau: niveau, anker: anker, betaald: betaald, open: open, klaar: klaar };
  }

  var uit = {
    Z: Z, RIJEN: RIJEN, DAG_MS: DAG_MS,
    zaak: zaak, netto: netto, omzet: omzet, verbouwPrijs: verbouwPrijs, inleg: inleg, verkoop: verkoop,
    witwasCapaciteit: witwasCapaciteit, opbrengst: opbrengst, kasOp: kasOp, terugDagen: terugDagen
  };
  Object.defineProperty(uit, 'ZAKEN', { enumerable: true, get: lijst });
  return uit;
});
