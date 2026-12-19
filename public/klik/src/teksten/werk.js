/* teksten/werk.js (M2-18, ontwerp 03 §4.3, 01 §5 en §11): de teksten van Straat › Werk, met het baantje en het dealen.
 * Namen van baantjes, producten en buurten horen bij dit scherm (server/routes/klusje.js en dealen.js kennen alleen ids).
 * Bedragen en tijden vult de pagina in (OW.geld.tekst, OW.tijd.duur). Een aftelling staat als 4:05, een duur als
 * "2 uur" of "1 uur 30 min".
 *
 * In de browser: OW.teksten.werk. In Node: require. Alles gaat door scripts/tekst-check.js.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.teksten = wortel.OW.teksten || {};
    wortel.OW.teksten.werk = mod;
    if (wortel.OW.gestart && wortel.OW.na) wortel.OW.na(false);
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var uur = function (n) { return n === 1 ? '1 uur' : n + ' uur'; };

  return Object.freeze({
    titel: 'Werk',
    zin: 'Een baantje loopt door terwijl je weg bent. Met dealen verdien je zwart, maar het kost energie en kan je de bajes in helpen.',
    beeldChip: Object.freeze({
      vrij: 'Je hebt geen dienst',
      loopt: function (klok) { return 'Dienst tot ' + klok; },
      klaar: 'Je loon staat klaar',
      uur: 'Nieuwe prijzen over'
    }),

    // ---------------------------------------------------------------- baantje
    baan: Object.freeze({
      kop: 'Baantje',
      sub: 'Wit loon op je bank, zonder risico en zonder energie.',
      namen: Object.freeze({
        b01: 'Folders rondbrengen', b02: 'Afwassen bij de snackbar', b03: 'Fietskoerier in de binnenstad',
        b04: 'Vakken vullen in de nachtploeg', b05: 'Portier bij een club', b06: 'Chauffeur voor een verhuurbedrijf',
        b07: 'Croupier in Casino Royaal', b08: 'Nachtwaker in de Wielhaven', b09: 'Boekhouder bij een trustkantoor',
        b10: 'Bedrijfsleider van een nachtclub'
      }),
      zinnen: Object.freeze({
        b01: 'Brievenbus in, brievenbus uit. Niemand kijkt je aan.',
        b02: 'Vet tot je ellebogen, maar je hoort alles wat er in de buurt speelt.',
        b03: 'Snel door de stad met een tas op je rug.',
        b04: 'Rustig werk als de rest van de stad slaapt.',
        b05: 'Jij bepaalt wie er binnenkomt.',
        b06: 'Mensen rijden waar ze heen willen, zonder vragen.',
        b07: 'Kaarten delen en je gezicht in de plooi houden.',
        b08: 'Een thermosfles en een lange nacht tussen de containers.',
        b09: 'Cijfers die precies kloppen, zolang niemand te diep kijkt.',
        b10: 'Personeel, leveranciers en een kas die elke nacht klopt.'
      }),
      kies: 'Kies een baantje',
      duur: 'Hoe lang',
      uur: uur,
      loonPerUur: function (bedrag) { return bedrag + ' per uur'; },
      loonUitleg: 'Elk baantje betaalt op jouw rang hetzelfde loon. Kies wat bij je past.',
      totaal: function (bedrag, u) { return bedrag + ' voor ' + uur(u); },
      begin: function (bedrag) { return 'Begin met werken voor ' + bedrag; },
      loopt: 'Aan het werk',
      klaarOm: function (klok) { return 'Tot ' + klok; },
      nogTijd: 'nog',
      verdiend: function (bedrag) { return 'Tot nu toe verdiend: ' + bedrag; },
      stoppen: 'Stoppen',
      ophalen: function (bedrag) { return 'Haal ' + bedrag + ' op'; },
      klaar: 'Je dienst zit erop',
      vandaag: function (al, max) { return 'Vandaag ' + al + ' van ' + max + ' uur gewerkt'; },
      plafondVol: 'Je hebt vandaag genoeg gewerkt. Om 5:00 begint een nieuwe dag, over',
      teVeelUren: function (over) { return 'Vandaag kun je nog ' + uur(over) + ' werken.'; },
      // hertest punt 12: bij "Hoe lang" staat hoeveel uur er vandaag nog over is, zodat 8 uur niet stil 4 wordt
      nogOver: function (over) { return '· nog ' + uur(over) + ' vandaag'; },
      plekken: function (bezet, max) { return bezet + ' van ' + max + (max === 1 ? ' plek' : ' plekken') + ' bezet'; },
      morgen: 'Morgen kun je weer werken',
      tweedePlek: 'Tweede plek vrij',
      opSlot: function (rang) { return 'Vanaf ' + rang; },
      vraagStop: 'Dienst stoppen?',
      vraagStopZin: function (krijg, mis) { return 'Je krijgt nu ' + krijg + '. Werk je door, dan krijg je ' + mis + ' meer. De uren tellen vandaag wel mee.'; },
      stopKnop: function (bedrag) { return 'Stoppen voor ' + bedrag; },
      doorwerken: 'Doorwerken',
      meldGestart: function (naam, klok) { return naam + ': aan het werk tot ' + klok; },
      meldOpgehaald: function (bedrag) { return 'Opgehaald: ' + bedrag + ' op je bank'; },
      meldGestopt: function (bedrag) { return 'Gestopt: ' + bedrag + ' op je bank'; },
      lid: 'Plekken per lidmaatschap',
      lidRijKort: 'Tegelijk',
      lidZin: 'Een dienst duurt voor iedereen even lang en betaalt hetzelfde. Met meer plekken werk je twee baantjes tegelijk, binnen hetzelfde maximum per dag.',
      lidRij: function (naam, n) { return naam + ': ' + n + (n === 1 ? ' baantje' : ' baantjes') + ' tegelijk'; }
    }),

    // ---------------------------------------------------------------- dealen
    deal: Object.freeze({
      kop: 'Dealen',
      sub: 'Koop in bij de groothandel en verkoop op straat. Elke buurt heeft zijn eigen prijs.',
      slot: function (rang, xp) { return 'Gaat open bij ' + rang + '. Je hebt nog ' + xp + ' XP nodig.'; },
      producten: Object.freeze({
        p1: 'Sigaretten zonder zegel', p2: 'Vuurwerk van over de grens', p3: 'Namaakparfum',
        p4: 'Telefoons van de vrachtwagen', p5: 'Namaakhorloges', p6: 'Schilderijen zonder papieren'
      }),
      product: 'Wat verkoop je',
      prijzenUur: 'Prijzen van dit uur',
      nieuwOver: 'nieuwe prijzen over',
      groothandel: 'Groothandel',
      perStuk: function (bedrag) { return bedrag + ' per stuk'; },
      voorraad: 'Voorraad',
      voorraadTekst: function (n, max) { return n + ' van ' + max; },
      ingekocht: function (bedrag) { return 'ingekocht voor ' + bedrag; },
      leeg: 'niets op voorraad',
      opVoorraad: function (n) { return n + ' op voorraad'; },
      minder: '10 minder',
      meer: '10 meer',
      aantal: 'Aantal',
      inkopen: function (n, bedrag) { return 'Koop ' + n + ' voor ' + bedrag; },
      terug: function (n) { return n + ' terugverkopen'; },
      terugUitleg: 'Terugverkopen aan de groothandel kan altijd, maar je krijgt hooguit 80% terug.',
      buurten: 'Verkopen op straat',
      buurtenSub: function (n, en) { return 'Per ronde hooguit ' + n + ' stuks voor ' + en + ' energie.'; },
      stadsdelen: Object.freeze({ ams: 'Grachtenring', utr: 'Werfstad', rdam: 'Maasoever' }),
      buurtNamen: Object.freeze({
        overkant: 'Overkant', lichtkwartier: 'Lichtkwartier', gordel: 'De Gordel', zuidkant: 'De Zuidkant',
        stationskwartier: 'Stationskwartier', torenkwartier: 'Torenkwartier', laankwartier: 'Laankwartier', tunnelbuurt: 'Tunnelbuurt',
        rijnstad: 'Rijnstad', delfshoek: 'Delfshoek', blaakhaven: 'Blaakhaven', wielhaven: 'Wielhaven', kopvandemaas: 'Kop van de Maas',
        haak: 'De Haak'
      }),
      beste: 'beste prijs',
      marge: function (pct) { return pct + ' boven inkoop'; },
      onder: 'onder je inkoop',
      verkoop: function (n) { return 'Verkoop ' + n; },
      verkoopLabel: function (n, buurt, bedrag) { return 'Verkoop ' + n + ' in ' + buurt + ' voor ongeveer ' + bedrag; },
      wacht: 'Volgende ronde over',
      risico: 'Elke ronde op straat kan misgaan. Met meer hitte word je sneller opgepakt, en vanaf drie sterren nog sneller. Gepakt: de spullen van die ronde ben je kwijt en je gaat de cel in.',
      ondergedoken: 'Je bent ondergedoken. Dealen kan weer over',
      geenVoorraad: function (naam) { return 'Koop eerst ' + naam.toLowerCase() + ' in bij de groothandel.'; },
      lid: 'Wachttijd na een ronde',
      lidRijKort: 'Na een ronde',
      meldGekocht: function (n, naam, bedrag) { return n + ' × ' + naam.toLowerCase() + ' gekocht voor ' + bedrag; },
      meldTerug: function (n, bedrag) { return n + ' teruggebracht voor ' + bedrag; },
      meldVerkocht: function (bedrag, buurt) { return 'Verkocht in ' + buurt + ': ' + bedrag; },
      meldGepakt: 'Opgepakt tijdens het dealen',
      gepaktTekst: function (min) { return 'De spullen van deze ronde ben je kwijt. ' + min + ' minuten cel.'; },
      laatste: 'Laatste ronde',
      laatsteGoed: function (n, buurt, bedrag) { return n + ' stuks in ' + buurt + ' voor ' + bedrag + '.'; },
      laatsteGepakt: function (buurt) { return 'Opgepakt in ' + buurt + '.'; },
      naarBajes: 'Naar de bajes'
    }),

    // ---------------------------------------------------------------- gedeeld
    redenen: Object.freeze({
      cel: 'Je zit in de cel. Dat kan weer over',
      ziekenhuis: 'Je ligt in het ziekenhuis. Dat kan weer over',
      energie: function (heb, kost) { return 'Je hebt ' + heb + ' energie en een ronde kost ' + kost + '.'; },
      geld: function (tekort) { return 'Je komt ' + tekort + ' contant tekort.'; },
      vol: function (max) { return 'Je kunt hooguit ' + max + ' stuks op voorraad hebben.'; }
    }),
    lidNamen: Object.freeze({ gratis: 'Gratis', vip: 'VIP', hr: 'High roller' }),
    jij: 'jij',
    wat: 'Wat',
    laden: 'Werk laden',
    traag: 'Dit duurt langer dan normaal.',
    fout: 'Werk kon niet laden.',
    opnieuw: 'Opnieuw proberen',
    foutAlgemeen: 'Er ging iets mis. Probeer het nog eens.',
    offline: 'Geen verbinding. Probeer het zo nog eens.'
  });
});
