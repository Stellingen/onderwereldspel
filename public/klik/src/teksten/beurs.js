/* teksten/beurs.js (M2-15): de teksten van Geld › Beurs (ontwerp 03 §4.4, 01 §9.4 tot §9.6).
 * Bedragen, koersen, tijden en rangnamen vult de pagina in.
 *
 * In de browser: OW.teksten.beurs (paginas/geld-beurs.js en ui/grafiek.js). In Node: require.
 * Alles gaat door scripts/tekst-check.js.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.teksten = wortel.OW.teksten || {};
    wortel.OW.teksten.beurs = mod;
    if (wortel.OW.gestart && wortel.OW.na) wortel.OW.na(false);
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  return Object.freeze({
    titel: 'Beurs',
    zin: 'Koop en verkoop aandelen, goud en munten met wit geld. Elke minuut een nieuwe koers.',
    laden: 'De koersen worden opgehaald',
    traag: 'Dit duurt langer dan normaal.',
    fout: 'De koersen konden niet worden opgehaald.',
    opnieuw: 'Opnieuw proberen',
    volgendeKoers: 'Nieuwe koers over',
    koersStil: 'De koersen staan even stil',
    koersZo: 'Nieuwe koers komt zo',

    // ---------------------------------------------------------------- portefeuille
    portTitel: 'Je beleggingen',
    portWaarde: 'Waarde nu',
    portWinst: 'Winst of verlies',
    portVrij: 'Vrij op je bank',
    portPlafond: function (belegd, plafond) { return belegd + ' van ' + plafond + ' belegd'; },
    portPlafondUitleg: 'Op jouw rang mag je zoveel beleggen. Koerswinst daarboven mag je houden.',
    portLeeg: 'Je hebt nu niets belegd.',
    portLeegTekst: function (naam, b) { return 'Begin klein en veilig, met de ' + naam + '. Kopen kan al vanaf ' + b + '.'; },

    // ---------------------------------------------------------------- lijst
    filter: Object.freeze({ alles: 'Alles', mijn: 'Mijn', aandelen: 'Aandelen', crypto: 'Crypto' }),
    filterLabel: 'Welke producten',
    kolommen: Object.freeze({ product: 'Product', koers: 'Koers', dag: 'Vandaag' }),
    soort: Object.freeze({ obligatie: 'Obligatie', aandeel: 'Aandeel', grondstof: 'Grondstof', munt: 'Munt', memecoin: 'Memecoin' }),
    bezit: function (b) { return 'Jij: ' + b; },
    geenD24: 'nieuw',
    gesloten: 'Van de beurs',
    lijstLeegMijn: 'Je hebt nog niets in je bezit. Kies een product onder Alles.',
    lijstLeegSoort: 'Hier is nu niets te koop.',
    dichtTitel: 'De beurs is nog dicht',
    dichtTekst: 'Er zijn nog geen koersen. Zodra de eerste koers binnen is, staan de aandelen en munten hier. Dat gaat vanzelf.',
    dichtChip: 'Nog geen koersen',
    portDicht: 'Beleggen kan zodra de beurs open is.',
    memeTitel: 'Memecoins',
    memeSub: 'Dit is gokken. Elke zes uur komt er een nieuwe munt. De meeste storten in, een paar niet. Je ziet vooraf niet welke.',
    memeLeeftijd: function (t) { return 'sinds ' + t; },
    memeMeer: function (n) { return 'Toon alle ' + n + ' munten'; },
    memeMinder: 'Toon er minder',
    memeGeen: 'Op dit moment is er geen memecoin te koop.',
    slot: function (rang) { return 'Vanaf ' + rang; },

    // ---------------------------------------------------------------- nieuws
    nieuwsTitel: 'Nieuws',
    nieuwsGeen: 'Nog geen nieuws. Zodra er iets gebeurt dat de koersen raakt, staat het hier.',
    gerucht: 'Gerucht',
    geruchtUitleg: 'Een gerucht klopt niet altijd. Binnen een paar dagen weet je het.',
    heleMarkt: 'Hele beurs',

    // ---------------------------------------------------------------- detail
    periode: Object.freeze(['1 uur', '1 dag', '7 dagen', '30 dagen']),
    periodeLabel: 'Periode',
    periodeSlot: Object.freeze({ vip: 'VIP', hr: 'High roller' }),
    periodeSlotTekst: function (lid) { return 'Verder terugkijken kan met ' + lid + '.'; },
    vandaag: 'vandaag',
    inPeriode: function (p) { return 'in ' + p; },
    verlies: function (n) { return 'Kans op verlies na een week: ongeveer 1 op ' + n; },
    verliesMeme: 'Kans op verlies: groot. Dit is gokken.',
    kosten: function (pct) { return 'Kosten ' + pct + ' bij kopen en bij verkopen'; },
    dividend: function (pct) { return 'Dividend ' + pct + ' per dag, als wit geld op je bank'; },
    jouwPositie: 'Jouw positie',
    stuks: function (n) { return n + (n === '1' ? ' stuk' : ' stuks'); },
    gekochtVoor: 'Gekocht voor',
    waardeNu: 'Waarde nu',
    geenPositie: 'Je hebt hier nog niets van.',
    kopen: 'Kopen',
    verkopen: 'Verkopen',
    rangSlot: function (wat, rang, xp) { return wat + ' kun je kopen vanaf ' + rang + '. Je hebt nog ' + xp + ' XP nodig.'; },
    geslotenTekst: 'Dit product is van de beurs. Verkopen kan nog wel.',
    sluiten: 'Sluiten',

    // ---------------------------------------------------------------- grafiek
    grafiek: Object.freeze({
      zin: function (naam, periode, van, naar, hoog, laag) {
        return 'Koers van ' + naam + ' in ' + periode + ': van ' + van + ' naar ' + naar + '. Hoogste ' + hoog + ', laagste ' + laag + '.';
      },
      geenPunten: 'Nog geen koersen in deze periode.',
      toonTabel: 'Toon als tabel',
      verbergTabel: 'Verberg de tabel',
      tijd: 'Tijd',
      koers: 'Koers',
      bediening: 'Sleep over de grafiek of gebruik de pijltjes voor de koers op een moment.'
    }),

    // ---------------------------------------------------------------- bladen
    blad: Object.freeze({
      koopTitel: function (naam) { return naam + ' kopen'; },
      koopUitleg: function (koers) { return 'Koers nu ' + koers + '. Je betaalt met wit geld van je bank.'; },
      koopKnop: function (b) { return 'Koop voor ' + b; },
      koopUit: function (stuks, kosten) { return 'Je krijgt ongeveer ' + stuks + '. Kosten ' + kosten + '.'; },
      koopMax: function (b, waarom) { return 'Hooguit ' + b + waarom; },
      waaromBank: ', meer staat er niet vrij op je bank.',
      waaromProduct: ', meer mag niet in één product.',
      waaromTotaal: ', meer mag je op jouw rang niet beleggen.',
      waaromMeme: ', meer mag niet in één memecoin.',
      verkoopTitel: function (naam) { return naam + ' verkopen'; },
      verkoopUitleg: function (koers) { return 'Koers nu ' + koers + '. Het geld komt op je bank.'; },
      verkoopKnop: function (b) { return 'Verkoop voor ' + b; },
      verkoopUit: function (stuks, kosten) { return 'Je verkoopt ongeveer ' + stuks + '. Kosten ' + kosten + '.'; },
      verkoopWinst: function (b) { return 'Winst op dit deel: ' + b; },
      verkoopVerlies: function (b) { return 'Verlies op dit deel: ' + b; },
      memeVraag: 'Weet je het zeker?',
      memeTekst: function (b) { return 'Een memecoin is gokken. De meeste storten in en dan ben je bijna alles kwijt. Zet alleen ' + b + ' in als je het kunt missen.'; },
      groteVraag: function (naam) { return naam + ' kopen?'; },
      groteTekst: function (b, deel) { return 'Je zet ' + b + ' in, ' + deel + ' van wat je op je bank hebt.'; },
      koersAnders: 'De koers is net veranderd',
      koersAndersTekst: function (koers, wat) { return 'De koers is nu ' + koers + '. Toch ' + wat + '?'; },
      toch: Object.freeze({ koop: 'kopen', verkoop: 'verkopen' })
    }),

    // ---------------------------------------------------------------- meldingen
    meld: Object.freeze({
      gekocht: function (stuks, naam, b) { return stuks + ' ' + naam + ' gekocht voor ' + b; },
      verkocht: function (stuks, naam, b) { return stuks + ' ' + naam + ' verkocht voor ' + b; }
    })
  });
});
