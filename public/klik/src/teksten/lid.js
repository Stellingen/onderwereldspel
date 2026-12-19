/* teksten/lid.js (M2-21): de teksten van Jij › Lidmaatschap (ontwerp 03 §4.9, 08-teksten/08-lidmaatschap, FEITEN §3).
 * Elk getal komt uit `LID` (gedeeld/regels/lid.js); de pagina geeft het mee aan de functies hieronder. Hier staat geen
 * enkel aantal, percentage of bedrag. Bedragen komen kant-en-klaar binnen ("€ 5,99").
 *
 * In de browser: OW.teksten.lid (paginas/jij-lid.js). In Node: require. Alles gaat door scripts/tekst-check.js.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.teksten = wortel.OW.teksten || {};
    wortel.OW.teksten.lid = mod;
    if (wortel.OW.gestart && wortel.OW.na) wortel.OW.na(false);
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  function mv(n, een, meer) { return n + ' ' + (n === 1 ? een : meer); }

  return Object.freeze({
    titel: 'Lidmaatschap',
    zin: 'Het klikspel is gratis. Met VIP of High roller ga je wat sneller en speel je de Pixelstad. Opzeggen kan altijd.',
    zinNu: 'Het klikspel is gratis. Met VIP of High roller ga je wat sneller. Opzeggen kan altijd.',
    maanden: Object.freeze(['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december']),
    terug: 'Jij',

    // ---------------------------------------------------------------- je stand
    stand: Object.freeze({
      kop: 'Jouw lidmaatschap',
      laden: 'Je lidmaatschap wordt opgehaald.',
      gratis: 'Je speelt gratis.',
      gratisSub: 'Je hebt het hele klikspel. Lid worden is nooit nodig om verder te komen.',
      lid: function (naam) { return 'Je bent ' + naam + '.'; },
      tot: function (datum) { return 'Tot ' + datum + '.'; },
      proef: function (datum) { return 'Je proefweek loopt tot ' + datum + '. Daarna speel je gratis verder, met alles wat je in die week hebt verdiend.'; },
      // hertest punt 5: een VIP die de proefweek neemt, blijft daarna VIP tot zijn einddatum (de VIP-tijd onder de proefweek komt erachteraan)
      proefDan: function (datum, naam, tot) { return 'Je proefweek loopt tot ' + datum + '. Daarna ben je weer ' + naam + ', tot ' + tot + '.'; },
      bron: Object.freeze({
        cadeau: 'Uit een cadeaucode.', code: 'Uit een actiecode.', beheer: 'Van de beheerders gekregen.',
        compensatie: 'Extra dagen van ons, als goedmakertje.', los: 'Betaald voor een losse periode.', abonnement: 'Loopt per maand door tot je opzegt.'
      }),
      daarna: function (naam, van, tot) { return 'Daarna ' + naam + ' van ' + van + ' tot ' + tot + '.'; },
      fout: 'Je lidmaatschap kon niet worden opgehaald. Wat hieronder staat, klopt wel.',
      opnieuw: 'Opnieuw proberen'
    }),

    // ---------------------------------------------------------------- de menukaart
    kaart: Object.freeze({
      kop: 'De kaart',
      sub: 'Drie maten. Elke maat heeft alles van de maat ervoor, en meer.',
      // de lijn bovenaan: één getal per maat (LID.lijn) en wat het betekent
      lijn: Object.freeze({
        uitleg: 'Eén getal per maat: zoveel geld krijg je per gelukte klus en per uur werk, en zoveel sneller gaat alles wat duurt. Je kans en je XP per klus zijn voor iedereen gelijk.',
        verdienen: 'Verdiensten',
        verdienenW: function (plus) { return plus ? plus + '% meer geld per klus en loon per uur' : 'gewoon geld per klus en loon'; },
        wachten: 'Wachten',
        wachtenW: function (klus, plus) { return 'klus ' + klus + (plus ? ', cel en training korter' : ''); },
        energie: 'Energie',
        energieW: function (perUur, tank, meer) { return (meer ? 'meer energie: ' : '') + perUur + ' per uur, tank ' + tank; },
        gelijk: 'Je kans en je XP per klus zijn voor iedereen gelijk. Ook de kansen in het casino en de prijzen in de winkel zijn voor iedereen hetzelfde.'
      }),
      strook: 'Naar de maat',
      perMaand: 'per maand',
      jaar: function (bedrag) { return 'of ' + bedrag + ' per jaar, voor de prijs van tien maanden'; },
      zin: Object.freeze({
        gratis: 'Het hele klikspel, met alle klussen.',
        vip: '120%, en de Pixelstad.',
        hr: '140%, en de rijke kant van de stad.'
      }),
      // zolang de Pixelstad dicht is (tot LID.STAD_OPENT)
      zinNu: Object.freeze({
        gratis: 'Het hele klikspel, met alle klussen.',
        vip: '120%: wat sneller door het spel.',
        hr: '140%: nog wat sneller.'
      }),
      stadLater: function (datum) { return 'De Pixelstad opent op ' + datum + '. Leden krijgen daar dan meer.'; },
      label: Object.freeze({ hr: 'Alles erin' }),
      verschil: function (bedrag) { return 'Voor ' + bedrag + ' per maand meer dan VIP.'; },
      wat: function (naam) { return 'Wat je krijgt bij ' + naam; },
      nu: 'Dit heb je nu',
      jij: 'jij',
      nuTot: function (datum) { return 'Dit heb je nu, tot ' + datum; },
      groep: Object.freeze({ gemak: 'Gemak', overzicht: 'Overzicht', plekken: 'Plekken', grenzen: 'Inzetgrenzen', stad: 'De Pixelstad' }),

      // de regels per maat: elke functie krijgt de waarde(n) uit LID voor die maat
      training: function (plekken, wachtrij) {
        return mv(plekken, 'training', 'trainingen') + ' tegelijk' + (wachtrij ? ', ' + wachtrij + ' in de wachtrij' : '');
      },
      kluis: function (vanzelf) { return vanzelf ? 'Zwart geld gaat vanzelf naar je kluis thuis, als je er een hebt' : 'Zwart geld breng je zelf naar je kluis'; },
      baantjes: function (n) { return mv(n, 'baantje', 'baantjes') + ' tegelijk'; },
      ruilen: function (n) { return 'Een dagdoel ruilen: ' + (n === 1 ? 'één keer' : n + ' keer') + ' per dag'; },
      koersen: function (dagen, alarm) { return 'Koersen van ' + mv(dagen, 'dag', 'dagen') + ' terugkijken' + (alarm ? ', met koersalarm' : ''); },
      limiet: function (ja) { return ja ? 'Limietorders op de beurs' : 'Geen limietorders'; },
      stromen: function (dagen, exp) { return 'Je geldstromen van ' + dagen + ' dagen' + (exp ? ', om te downloaden' : ''); },
      kas: function (uur) { return 'Kas van je zaken vol na ' + uur + ' uur'; },
      outfits: function (n) { return mv(n, 'outfit', 'outfits') + ' bewaren'; },
      garage: function (n) { return mv(n, 'auto', 'auto’s') + ' in je garage'; },
      deposito: function (n) { return mv(n, 'deposito', 'deposito’s') + ' tegelijk'; },
      casino: function (meer) { return meer ? 'Inzetgrens en dagwinst in het casino ' + meer + ' hoger' : 'Gewone grenzen in het casino'; },
      witwas: function (meer) { return meer ? 'Per dag ' + meer + ' meer witwassen' : 'Gewone grens voor witwassen'; },
      stadToegang: function (plekken, achter) {
        if (!plekken) return 'Even rondkijken en één proefrit';
        return achter ? plekken + ' plekken met een deur, plus ' + achter + ' achterkamers' : 'De hele stad, ' + plekken + ' plekken met een deur';
      },
      stadKlussen: function (klussen, missies, kroon) {
        if (!klussen) return 'Eén klus in de proefrit';
        return klussen + ' klussen' + (kroon ? ', waarvan ' + kroon + ' Kroonklussen' : '') + ', ' + missies + ' missies';
      },
      stadVervoer: Object.freeze({
        gratis: 'Te voet',
        vip: 'Fiets, scooter, eigen auto en sloep',
        hr: 'Ook een speedboot en een helikopter'
      }),
      per: Object.freeze({ dag: 'dag', week: 'week' }),

      onder: function (plekken, missies, klussen, bedrag) {
        return 'High roller heeft ' + plekken + ' plekken, ' + missies + ' missies en ' + klussen + ' klussen meer in de stad, voor ' + bedrag + ' per maand meer dan VIP.';
      }
    }),

    // ---------------------------------------------------------------- betalen staat uit (fase 0)
    betalen: Object.freeze({
      kop: 'Kopen kan nog niet',
      tekst: 'We werken nog aan betalen. Tot dan word je lid met een cadeaucode of probeer je High roller een week.',
      kort: 'Nog niet te koop',
      mail: 'Mail me als het kan',
      mailZonder: 'Zet eerst een e-mailadres bij Mijn account',
      mailAan: 'We mailen je als het kan',
      mailUit: 'Toch geen mail',
      mailGedaan: 'Goed. Je krijgt één mail zodra je lid kunt worden.',
      mailWeg: 'Je krijgt hierover geen mail.'
    }),

    // ---------------------------------------------------------------- proefweek
    proef: Object.freeze({
      kop: 'Probeer High roller een week',
      tekst: function (dagen) { return dagen + ' dagen alles van High roller, ook de Pixelstad. Gratis en zonder betaalgegevens. Daarna speel je gratis verder, tenzij je zelf lid wordt.'; },
      tekstVip: function (dagen) { return 'Ook als VIP kun je één keer ' + dagen + ' dagen High roller proberen, gratis. Je VIP-tijd loopt intussen gewoon door.'; },
      tekstNu: function (dagen) { return dagen + ' dagen alles van High roller. Gratis en zonder betaalgegevens. Daarna speel je gratis verder, tenzij je zelf lid wordt.'; },
      knop: 'Start je proefweek',
      knopKort: 'Probeer een week',
      rang: function (rang) { return 'Vanaf rang ' + rang + ' kun je een week High roller proberen.'; },
      gehad: 'Je proefweek heb je al gehad.',
      alLid: 'De proefweek is voor wie nog geen lid is.',
      gestart: function (datum) { return 'Je proefweek loopt. Tot ' + datum + ' heb je alles van High roller.'; }
    }),

    // ---------------------------------------------------------------- codes
    code: Object.freeze({
      kop: 'Code invullen',
      tekst: 'Heb je een cadeaucode of een actiecode gekregen? Vul hem hier in.',
      label: 'Code',
      hulp: 'Een cadeaucode begint met OW, gevolgd door drie groepjes van vier tekens.',
      plaats: 'OW-',
      knop: 'Inwisselen',
      leeg: 'Vul eerst een code in.',
      lid: function (naam, dagen, datum) { return 'Gelukt: ' + mv(dagen, 'dag', 'dagen') + ' ' + naam + '. Je bent ' + naam + ' tot ' + datum + '.'; },
      geld: function (bedrag) { return 'Gelukt: ' + bedrag + ' erbij.'; },
      wacht: 'Te veel pogingen. Probeer het over een uur opnieuw.'
    }),

    // ---------------------------------------------------------------- geruststellingen
    gerust: Object.freeze([
      Object.freeze({ kop: 'Opzeggen kan altijd.', tekst: 'In het spel of op de site, met twee klikken. Je houdt alles wat je hebt verdiend.' }),
      Object.freeze({ kop: 'Kansen zijn niet te koop.', tekst: 'Je kans en je XP per klus zijn voor iedereen gelijk. In het casino zijn de kansen en de uitbetaling ook gelijk.' }),
      Object.freeze({ kop: 'Spelgeld blijft spelgeld.', tekst: 'Je kunt het niet kopen en niet laten uitbetalen.' })
    ]),

    // ---------------------------------------------------------------- alles naast elkaar
    // alles behalve de lijn achter één uitklapper (slotblik S7)
    meer: Object.freeze({ kop: 'Meer', open: 'Wat elke maat precies geeft' }),
    tabel: Object.freeze({
      kop: 'Alles naast elkaar',
      open: 'Bekijk alle verschillen',
      onderschrift: 'Wat Gratis, VIP en High roller krijgen. Alles wat hier niet staat, is voor iedereen gelijk.',
      wat: 'Wat',
      ja: 'ja',
      nee: 'nee',
      prijs: 'Prijs per maand',
      trein: Object.freeze({ betaald: 'klein bedrag per rit', gratis: 'gratis' })
    }),

    gelijk: Object.freeze({
      kop: 'Gelijk voor iedereen',
      tekst: 'Dit kun je niet kopen. Betalen maakt je wat sneller, niet beter. Er is één ranglijst voor iedereen.'
    }),

    account: 'Opzeggen en je gegevens vind je onder',
    accountLink: 'Mijn account'
  });
});
