/* teksten/trainen.js (M1-26): de teksten van Jij, Trainen en bijkomen en het energieblad (ontwerp 03 §3.1, §4.7 en
 * §4.8, 01 §4.1 en §4.3, adviezen 03-ui/09 en 10). Niveau voor een vaardigheid, stap voor een rang. Een aftelling staat
 * als 4:05, een duur op een knop als "10 min" of "1 uur 5 min". Bedragen en tijden vult de pagina in.
 *
 * In de browser: OW.teksten.trainen (paginas/jij-trainen.js leest dit bij elk tekenen). In Node: require.
 * Alles gaat door scripts/tekst-check.js.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.teksten = wortel.OW.teksten || {};
    wortel.OW.teksten.trainen = mod;
    if (wortel.OW.gestart && wortel.OW.na) wortel.OW.na(false);
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  return Object.freeze({
    // ---------------------------------------------------------------- Jij (de lijst)
    jij: Object.freeze({
      titel: 'Jij',
      zin: 'Je personage, je conditie en alles wat bij je account hoort.',
      zoekLabel: 'Zoek in het spel',
      zoek: 'Zoek: kliniek, training, codes',
      niets: function (q) { return 'Niets gevonden met “' + q + '”'; },
      nietsTekst: 'Zoek op een deel van een woord, zoals bank of energie.',
      rijen: Object.freeze({
        uitrusting: 'Kleding en wapens, en wat ze voor je doen',
        trainen: 'Vaardigheden trainen en energie bijtanken',
        familie: 'Een familie en jouw plek erin',
        ranglijst: 'Hoe je ervoor staat tegenover de rest',
        lid: Object.freeze(['Je speelt gratis', 'Je bent VIP', 'Je bent High roller']),
        instellingen: 'Codes, thema, tekstgrootte, geluid en beweging'
      }),
      trainenBezig: function (n, klok) { return n === 1 ? 'Er loopt een training tot ' + klok : 'Er lopen ' + n + ' trainingen, de eerste tot ' + klok; },
      trainenKlaar: 'Training klaar',
      stad: 'Naar de Pixelstad',
      stadSub: 'Voor VIP en High roller. Kijk eerst rond.',
      verhaal: 'Verhaal',
      verhaalSub: 'De Bezorger, seizoen 1',
      hulp: 'Hulp en contact',
      hulpSub: 'Spelregels, vragen, iets melden',
      extra: Object.freeze([
        // tekst-check: uitzondering woord Misdaden is de naam van de tab (titel)
        Object.freeze({ naam: 'Misdaden', naar: '/game/straat/klussen', ico: 'straat', woorden: 'misdaden klus klussen straat misdaad buit' }),
        Object.freeze({ naam: 'Bank', naar: '/game/geld/bank', ico: 'bank', woorden: 'bank geld storten sparen wit' }),
        Object.freeze({ naam: 'Casino', naar: '/game/casino', ico: 'casino', woorden: 'casino roulette blackjack gokken' }),
        Object.freeze({ naam: 'Bajes', naar: '/game/bajes', ico: 'tralies', woorden: 'bajes cel borg' })
      ]),
      zoekwoorden: Object.freeze({
        uitrusting: 'kleding wapens outfit kast',
        trainen: 'training trainen vaardigheid energie opkikker koffie sauna kliniek ziekenhuis uitrusten',
        familie: 'familie families',
        ranglijst: 'ranglijst plek',
        lid: 'lidmaatschap lid gratis', // tekst-check: uitzondering schrijfwijze zoekwoorden, geen zin
        instellingen: 'profiel instellingen codes thema geluid tekst'
      })
    }),

    // ---------------------------------------------------------------- Trainen en bijkomen
    titel: 'Trainen en bijkomen',
    zin: 'Hier word je blijvend beter en kom je weer op krachten.',
    laden: 'Je trainingen worden opgehaald.',
    traag: 'Dit duurt langer dan normaal.',
    fout: 'Je trainingen konden niet worden opgehaald.',
    opnieuw: 'Opnieuw proberen',

    rangTitel: 'Trainen kan vanaf Straatschoffie',
    naarKlussen: 'Naar Misdaden',
    rangTekst: function (xp) { return 'Je hebt nog ' + xp + ' XP nodig. Tot die tijd kun je hier al wel bijkomen.'; },

    plekkenTitel: 'Plekken',
    plekkenTeller: function (bezig, n) { return bezig + ' van ' + n + (n === 1 ? ' plek' : ' plekken') + ' bezig'; },
    wachtrijTeller: function (n, max) { return max ? 'wachtrij ' + n + ' van ' + max : 'geen wachtrij'; },
    plek: function (n) { return 'Plek ' + n; },
    vrij: 'Vrij',
    vrijSub: 'Kies hieronder een vaardigheid.',
    bezig: function (naam, niveau) { return naam + ' naar niveau ' + niveau; },
    tot: function (klok) { return 'tot ' + klok; },
    inRij: function (naam, niveau, klok) { return 'Daarna ' + naam + ' naar niveau ' + niveau + ', tot ' + klok; },
    dicht: 'Niet in je lidmaatschap',

    perLidTitel: 'Per lidmaatschap',
    perLidOnderschrift: 'Plekken, wachtrij en duur per niveau voor elk lidmaatschap',
    kolommen: Object.freeze(['Lidmaatschap', 'Plekken', 'Wachtrij', 'Duur per niveau']),
    lidNamen: Object.freeze(['Gratis', 'VIP', 'High roller']),
    jijHebt: 'jij',
    duurBereik: function (van, tot) { return van + ' tot ' + tot; },

    vaardighedenTitel: 'Vaardigheden',
    vaardighedenZin: 'Elk niveau blijft voor altijd. Je betaalt vooraf met zwart geld.',
    namen: Object.freeze({
      conditie: 'Conditie', kracht: 'Kracht', behendigheid: 'Behendigheid', techniek: 'Techniek',
      charisma: 'Charisma', rijden: 'Rijden', schieten: 'Schieten', handel: 'Handel'
    }),
    effect: Object.freeze({
      conditie: 'Per niveau 2 energie meer in je tank',
      kracht: 'Per niveau 0,4 meer kans bij geweld',
      behendigheid: 'Per niveau 0,4 meer kans op straat en bij kraken, en beter vluchten',
      techniek: 'Per niveau 0,4 meer kans bij kraken en fraude',
      charisma: 'Per niveau 0,4 meer kans bij invloed en 1% minder cel en borg',
      rijden: 'Per niveau 0,4 meer kans bij smokkel, en beter vluchten',
      schieten: 'Per niveau 0,4 meer kans bij geweld',
      handel: 'Per niveau 1% meer bij dealen en minder kosten bij witwassen'
    }),
    niveau: function (n, max) { return 'niveau ' + n + ' van ' + max; },
    gepland: function (n) { return ', straks ' + n; },
    trainKnop: function (duur) { return 'Train ' + duur; },
    inRijKnop: function (duur) { return 'In de wachtrij, ' + duur; },
    redenMax: 'Hoger kan niet. Niveau 25 is het hoogste.',
    redenVol: function (t) { return 'Je plekken en je wachtrij zijn vol. Over ' + t + ' is er weer ruimte.'; },
    redenTeWeinig: function (heb, kost) { return 'Je hebt ' + heb + ' zwart, dit kost ' + kost + '.'; },
    begonnen: function (naam, niveau, klok) { return 'Training begonnen: ' + naam + ' naar niveau ' + niveau + ', tot ' + klok; },
    wachtrij: function (naam, niveau) { return 'In de wachtrij: ' + naam + ' naar niveau ' + niveau; },
    // oefenen bij een training (spel oefen, 01 §4.3)
    oefen: Object.freeze({
      knop: 'Oefenen',
      sub: 'Eén keer per niveau, gratis. Score 50 of meer: een derde van de resterende tijd eraf. Lager: 10% eraf.',
      gedaan: 'Voor dit niveau heb je al geoefend.',
      sneller: function (klok) { return 'Geoefend: je training eindigt nu om ' + klok; },
      niets: 'Je training loopt gewoon door.',
      overgeslagen: 'Oefenen overgeslagen. Je training loopt gewoon door.',
      onderbroken: 'Je oefening werd onderbroken. Je training loopt gewoon door.',
      kortDerde: 'Een derde van de resterende tijd eraf.',
      kortTiende: '10% van de resterende tijd eraf.',
      geenSpel: 'Het spel kon niet laden. Probeer het zo nog eens.'
    }),
    klaar: function (naam, niveau) { return 'Training klaar: ' + naam + ' is nu niveau ' + niveau; },

    // ---------------------------------------------------------------- Bijkomen (opkikkers)
    bijkomenTitel: 'Bijkomen',
    bijkomenZin: function (max) { return 'Een opkikker geeft je meteen energie. Samen hooguit ' + max + ' energie per dag. Om 5:00 begint een nieuwe dag.'; },
    vandaag: function (v, max) { return 'Vandaag ' + v + ' van ' + max + ' energie'; },
    kikkers: Object.freeze({ koffie: 'Koffie op de hoek', broodje: 'Broodje en een blikje', sauna: 'Sauna', thuis: 'Thuis uitrusten' }),
    kikkerSub: function (en, perDag, al) { return en + ' energie erbij. Nog ' + Math.max(0, perDag - al) + ' van ' + perDag + ' keer vandaag.'; },
    thuisSub: function (en, hp) { return (en > 0 ? en + ' energie en ' + hp + ' gezondheid erbij.' : 'Vult je tank aan en geeft ' + hp + ' gezondheid.') + ' Eens per 3 uur, gratis.'; },
    nemenKnop: function (prijs) { return 'Nemen voor ' + prijs; },
    thuisKnop: 'Uitrusten',
    redenWacht: function (t) { return 'Over ' + t + ' kan het weer.'; },
    redenPerDag: function (n) { return 'Vandaag al ' + n + ' keer. Na 5:00 kan het weer.'; },
    redenDagMax: function (max, al, en) {
      return 'Dit past vandaag niet meer: samen hooguit ' + max + ' energie per dag, je hebt er al ' + al + ' en dit geeft ' + en + '. Na 5:00 kan het weer.';
    },
    redenCel: 'In de bajes kan dit niet. Zodra je vrij bent wel.',
    redenZiekenhuis: 'In het ziekenhuis kan dit niet.',
    redenTankVol: 'Je tank is vol. Uitrusten helpt nu niet.',
    genomen: function (naam, en) { return naam + ': ' + en + ' energie erbij'; },

    ziekenhuisTitel: 'Ziekenhuis',
    ziekenhuisTekst: function (t) { return 'Je ligt nog ' + t + ' in het ziekenhuis. Daarna is je gezondheid 50.'; },
    ontslagKnop: function (prijs) { return 'Direct ontslag voor ' + prijs; },
    ontslagReden: function (heb, kost) { return 'Ontslag betaal je van je bank. Daar staat ' + heb + ', dit kost ' + kost + '.'; },
    ontslagen: 'Ontslagen uit het ziekenhuis',

    // ---------------------------------------------------------------- lidmaatschap: één rustige regel (advies 03-ui/09 §3.4)
    lidGratis: function (vip, hr) { return 'Als VIP heb je 2 plekken en duurt deze training ' + vip + ', als High roller 3 plekken en ' + hr + '.'; },
    lidVip: function (hr) { return 'Als High roller heb je 3 plekken met een wachtrij van 2, en duurt deze training ' + hr + '.'; },
    lidKnop: 'Bekijk lidmaatschap',
    lidWeg: 'Niet nu',

    // ---------------------------------------------------------------- het energieblad (tik op de energie in de HUD)
    energieTitel: 'Energie',
    energieStand: function (e, tank) { return e + ' van ' + tank; },
    energieVol: function (klok) { return 'Je tank is vol om ' + klok + '.'; },
    energieIsVol: 'Je tank is vol.',
    energieCel: 'In de bajes vult je energie half zo snel bij.',
    uitgerust: function (n) { return 'Uitgerust: ' + n + ' energie in reserve. Zolang die er is, krijg je de helft meer XP per klus.'; },
    naarBijkomen: 'Trainen en bijkomen'
  });
});
