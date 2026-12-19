/* teksten/bank.js (M2-14): de teksten van Geld › Bank en het bedragblad (ontwerp 03 §4.4, 01 §8 en §9.1 tot §9.3).
 * Bedragen, tijden en rangnamen vult de pagina in; hier staat alleen hoe het er in woorden staat.
 *
 * In de browser: OW.teksten.bank (paginas/geld-bank.js en ui/bedragblad.js). In Node: require.
 * Alles gaat door scripts/tekst-check.js.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.teksten = wortel.OW.teksten || {};
    wortel.OW.teksten.bank = mod;
    if (wortel.OW.gestart && wortel.OW.na) wortel.OW.na(false);
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  return Object.freeze({
    titel: 'Bank',
    zin: 'Sparen en lenen. Contant geld komt hier via witwassen.',
    laden: 'Je rekeningen worden opgehaald',
    traag: 'Dit duurt langer dan normaal.',
    fout: 'Je rekeningen konden niet worden opgehaald.',
    opnieuw: 'Opnieuw proberen',

    // ---------------------------------------------------------------- bovenaan: saldo en wat je kunt doen
    totaal: 'Totaal bij de bank',
    delenKort: Object.freeze({ betaal: 'Betaal', spaar: 'Spaar', deposito: 'Vast', belegd: 'Belegd' }),
    watKan: 'Wat je hier kunt doen',
    // de knoppen heten naar wat ze doen (speeltest eenvoud punt 17): contant geld storten kan niet, dat gaat via witwassen
    knopStorten: 'Sparen',
    knopOpnemen: 'Terug naar betaal',
    contantRegel: function (b) { return 'Je ' + b + ' contant zet je niet zomaar op de bank: dat gaat via witwassen.'; },
    naarWitwassen: 'Witwassen',
    knopVastzetten: 'Vastzetten',
    knopBeleggen: 'Beleggen',
    geenBetaal: 'Er staat niets op je betaalrekening om te sparen.',
    geenSpaar: 'Er staat niets op je spaarrekening.',
    delenLabel: 'Wat je ziet',
    deel: Object.freeze({ rekeningen: 'Rekeningen', inuit: 'In en uit' }),
    belastingKop: function (b, klok) { return klok.charAt(0).toUpperCase() + klok.slice(1) + ' gaat er ' + b + ' vermogensbelasting van je bank.'; },
    belastingLink: 'Wat telt mee',
    bezig: 'Wordt verwerkt',

    // ---------------------------------------------------------------- sparen
    spaarTitel: 'Spaarrekening',
    spaarSub: function (pct, plafond) { return pct + ' rente per dag, tot ' + plafond; },
    renteMorgen: function (b) { return b + ' morgen'; },
    spaarBoven: 'Boven het plafond krijg je geen rente meer.',

    // ---------------------------------------------------------------- deposito's
    depTitel: 'Deposito’s',
    depPlekken: function (n, max) { return n + ' van ' + max + (max === 1 ? ' plek' : ' plekken') + ' bezet'; },
    depLooptijd: function (d) { return d === 1 ? '1 dag' : d + ' dagen'; },
    depKlaar: 'Klaar over',
    depVerlengt: 'Wordt vanzelf verlengd',
    depStop: 'Stoppen',
    depVol: 'Al je plekken zijn bezet. Wacht tot een deposito klaar is.',
    depKies: 'Kies een looptijd',
    depLening: 'Met een lening bij de bank kun je geen deposito openen.',
    depVerlengen: 'Vanzelf verlengen als hij klaar is',
    depStopVraag: 'Deposito stoppen?',
    depStopTekst: function (terug, boete) { return 'Je krijgt ' + terug + ' terug. Je mist de rente en betaalt ' + boete + ' boete.'; },
    depStopKnop: function (b) { return 'Stop en krijg ' + b; },
    depHouden: 'Laten staan',

    // ---------------------------------------------------------------- kluis
    kluisTitel: 'Kluis thuis',
    kluisSub: 'Zwart geld dat je niet kwijtraakt als je wordt opgepakt.',
    kluisVan: function (ruimte) { return 'van ' + ruimte; },
    kluisErin: 'Erin',
    kluisEruit: 'Eruit',
    kluisGroter: function (ruimte, kosten) { return 'Grotere kluis voor ' + ruimte + ': ' + kosten; },
    kluisGeenTekst: function (ruimte, kosten) { return 'Een kluis voor ' + ruimte + ' kost ' + kosten + ' van je bank.'; },
    kluisKoop: function (kosten) { return 'Koop een kluis voor ' + kosten; },
    kluisKoopVraag: 'Grotere kluis kopen?',
    kluisKoopTekst: function (kosten, ruimte) { return 'Je betaalt ' + kosten + ' van je bank. Daarna past er ' + ruimte + ' in je kluis.'; },
    kluisKoopKnop: function (kosten) { return 'Betaal ' + kosten; },
    kluisGekocht: function (n) { return 'Je kluis is nu niveau ' + n; },

    // ---------------------------------------------------------------- lenen
    leenTitel: 'Lenen',
    bankNaam: 'De bank',
    bankSub: function (pct, dagen) { return pct + ' per dag, ' + dagen + ' dagen, wit geld'; },
    bankMax: function (b, onderpand) { return 'Tot ' + b + ' op je onderpand van ' + onderpand; },
    bankGeenOnderpand: 'Je hebt nog geen onderpand. De bank leent alleen op een zaak of een pand.',
    woekerNaam: 'Ome Sjors, De Haak',
    woekerSub: function (pct, dagen) { return pct + ' per dag, ' + dagen + ' dagen, zwart geld'; },
    woekerMax: function (b) { return 'Tot ' + b + ', contant'; },
    woekerWaarschuwing: 'Betaal je niet op tijd, dan komt zijn knokploeg langs.',
    woekerBlok: 'Ome Sjors wil je voorlopig niet zien. Weer welkom over',
    leen: 'Lenen',
    open: 'Nog te betalen',
    terugVoor: 'Terugbetalen voor',
    achterstand: 'Te laat',
    aflossen: 'Aflossen',
    leenVraagWoeker: 'Lenen bij Ome Sjors?',
    leenVraagWoekerTekst: function (open, dagen) { return 'Na ' + dagen + ' dagen moet er ' + open + ' terug zijn. Lukt dat niet, dan haalt zijn knokploeg anderhalf keer je schuld op en lig je in het ziekenhuis.'; },
    leenVraagBank: 'Lenen bij de bank?',
    leenVraagBankTekst: function (open, dagen) { return 'Na ' + dagen + ' dagen moet er ' + open + ' terug zijn. Daarna komt er elke dag rente bij en verkoopt de bank je onderpand.'; },
    slot: function (rang) { return 'Vanaf ' + rang; },
    slotTekst: function (wat, rang, xp) { return 'Je hebt nog ' + xp + ' XP nodig.'; },

    // ---------------------------------------------------------------- wat levert het op
    opbrengstTitel: 'Wat levert €\u00a010.000 per dag op?',
    opbrengstSub: 'Rente en dividend gaan nog door 20% bronheffing.',
    opbrengst: Object.freeze({ waar: 'Waar', perDag: 'Per dag', risico: 'Risico' }),
    opbrengstRijen: Object.freeze({
      sparen: 'Spaarrekening', deposito: 'Deposito van 14 dagen', obligatie: 'Staatsobligatie', aandelen: 'Aandelen',
      zaak: 'Een eigen zaak', lenenBank: 'Lenen bij de bank', lenenWoeker: 'Lenen bij Ome Sjors'
    }),
    risico: Object.freeze({ geen: 'Geen', klein: 'Klein', middel: 'Middel', groot: 'Groot', kost: 'Kost geld' }),
    gemiddeld: function (b) { return 'gemiddeld ' + b; },
    tot: function (a, b) { return a + ' tot ' + b; },

    // ---------------------------------------------------------------- bladen
    blad: Object.freeze({
      stortTitel: 'Sparen',
      stortUitleg: 'Van je betaalrekening naar je spaarrekening.',
      stortKnop: function (b) { return 'Spaar ' + b; },
      stortUit: function (rente) { return 'Morgen om 05:00 krijg je ongeveer ' + rente + ' rente.'; },
      stortBoven: function (b) { return 'Boven ' + b + ' krijg je geen rente.'; },
      haalTitel: 'Terug naar betaal',
      haalUitleg: 'Van je spaarrekening terug naar je betaalrekening.',
      haalKnop: function (b) { return 'Zet ' + b + ' terug'; },
      haalUit: 'Over wat je vandaag opneemt, krijg je morgen geen rente.',
      depTitel: 'Geld vastzetten',
      depUitleg: 'Je geld staat vast tot de looptijd om is. Eerder stoppen kan, maar kost 1%.',
      depKnop: function (b) { return 'Zet ' + b + ' vast'; },
      depUit: function (rente, klok) { return 'Je krijgt ' + rente + ' rente, op je bank ' + klok + '.'; },
      depMin: function (b) { return 'Een deposito is minimaal ' + b + '.'; },
      depKiesEerst: 'Kies eerst hoe lang je geld vaststaat.',
      kluisInTitel: 'Geld in je kluis',
      kluisInUitleg: 'Van je contante geld naar je kluis thuis.',
      kluisInKnop: function (b) { return 'Leg ' + b + ' weg'; },
      kluisUitTitel: 'Geld uit je kluis',
      kluisUitUitleg: 'Uit je kluis, contant op zak.',
      kluisUitKnop: function (b) { return 'Pak ' + b; },
      kluisUitUit: 'Contant geld ben je voor een deel kwijt als je wordt opgepakt.',
      leenBankTitel: 'Lenen bij de bank',
      leenWoekerTitel: 'Lenen bij Ome Sjors',
      leenUitleg: function (pct, dagen) { return pct + ' rente per dag, terugbetalen binnen ' + dagen + ' dagen.'; },
      leenKnop: function (b) { return 'Leen ' + b; },
      leenUit: function (open, dagen, klok) { return 'Na ' + dagen + ' dagen moet je ' + open + ' terugbetalen, uiterlijk ' + klok + '.'; },
      leenEersteDag: 'De rente van de eerste dag staat er meteen op.',
      aflosTitel: 'Aflossen',
      aflosUitleg: function (open) { return 'Er staat nog ' + open + ' open.'; },
      aflosKnop: function (b) { return 'Los ' + b + ' af'; },
      aflosRest: function (b) { return 'Daarna staat er nog ' + b + ' open.'; },
      aflosAlles: 'Daarna ben je van deze lening af.',
      aflosTeWeinig: function (heb) { return 'Je hebt er nu ' + heb + ' voor.'; }
    }),

    // ---------------------------------------------------------------- het bedragblad zelf (ui/bedragblad.js)
    bedrag: Object.freeze({
      label: 'Bedrag',
      hulp: 'Typ een bedrag. Duizend mag als k, een miljoen als mln.',
      snel: Object.freeze(['25%', 'De helft', '75%', 'Alles']),
      snelLabel: 'Snel kiezen',
      max: function (b) { return 'Hooguit ' + b; },
      leeg: 'Kies een bedrag.',
      onleesbaar: 'Dit bedrag kan ik niet lezen. Typ bijvoorbeeld 2500 of 2,5k.',
      teVeel: function (b) { return 'Dat is te veel. Hooguit ' + b + '.'; },
      teWeinig: function (b) { return 'Dat is te weinig. Minimaal ' + b + '.'; },
      niets: 'Er is nu niets om te kiezen.',
      is: function (b) { return 'Dat is ' + b; },
      terug: 'Terug',
      annuleren: 'Annuleren'
    }),

    // ---------------------------------------------------------------- meldingen (eerst wat er gebeurde, zonder punt)
    meld: Object.freeze({
      gestort: function (b) { return b + ' gespaard'; },
      gehaald: function (b) { return b + ' terug op je betaalrekening'; },
      kluisIn: function (b) { return b + ' in je kluis gelegd'; },
      kluisUit: function (b) { return b + ' uit je kluis gehaald'; },
      depOpen: function (b, klok) { return b + ' vastgezet tot ' + klok; },
      depStop: function (b) { return 'Deposito gestopt, ' + b + ' terug op je bank'; },
      geleend: function (b) { return b + ' geleend'; },
      afgelost: function (b) { return b + ' afgelost'; },
      spaarrente: function (b) { return 'Spaarrente: ' + b + ' op je bank'; },
      depKlaar: function (b) { return 'Deposito klaar: ' + b + ' rente op je bank'; },
      knokploeg: function (b) { return 'De knokploeg van Ome Sjors heeft ' + b + ' opgehaald'; },
      knokploegTekst: 'Je ligt in het ziekenhuis met 40 gezondheid minder.',
      knokploegRest: 'Ze komen terug tot je schuld betaald is.',
      onderpand: function (b) { return 'De bank heeft je onderpand verkocht voor ' + b; },
      geind: function (b) { return 'De bank heeft ' + b + ' van je rekeningen gehaald voor je lening'; },
      achterstand: 'Je lening bij de bank is te laat'
    })
  });
});
