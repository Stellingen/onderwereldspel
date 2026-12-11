/* teksten/witwassen.js (M2-17, ontwerp 03 §4.5, 01 §10): de teksten van Geld › Witwassen.
 *
 * Draait in Node (tekst-check, tests) en in de browser (OW.teksten.witwassen).
 */
(function (wortel, maak) {
  'use strict';
  const t = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = t;
  else { wortel.OW = wortel.OW || {}; wortel.OW.teksten = wortel.OW.teksten || {}; wortel.OW.teksten.witwassen = t; }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const meer = (n, een, veel) => (n === 1 ? een : veel);

  return {
    titel: 'Witwassen',
    zin: 'Zwart geld wordt hier wit. Wit geld staat veilig op je bank en kun je overal voor gebruiken.',
    contant: 'Zwart geld bij je',
    wordtWit: 'Wordt nu wit',
    laden: 'Je routes worden geladen.',
    traag: 'Dit duurt langer dan normaal.',
    fout: 'Witwassen kon niet worden geladen.',
    opnieuw: 'Opnieuw proberen',
    stromen: 'Alle geldstromen',

    lopend: 'Lopend',
    geenLopend: 'Er loopt niets',
    geenLopendZin: 'Kies hieronder een route. Hoe goedkoper, hoe kleiner het bedrag per dag.',
    klaarOver: 'Klaar over',
    klaar: 'Klaar',
    innen: 'Innen',
    verwacht: b => `Je krijgt ${b} wit`,
    ingelegd: b => `${b} zwart ingelegd`,
    geind: b => `${b} wit staat op je bank.`,
    nietsTeInnen: 'Nog niets klaar. Het geld komt zodra de tijd om is.',

    routes: 'Routes',
    kosten: 'Kosten',
    duur: 'Duur',
    risico: 'Risico',
    vandaag: 'Vandaag',
    kostenTot: (a, b) => `${a} tot ${b}`,
    risicoWoord: p => (p <= 0 ? 'Geen risico' : p <= 0.025 ? 'Klein risico' : p <= 0.04 ? 'Gemiddeld risico' : 'Groter risico'),
    plafond: (al, max) => `${al} van ${max}`,
    autoPlafond: (al, max) => `${al} van ${max} ${meer(max, 'auto', 'auto’s')}`,
    morgenWeer: b => `Morgen om 05:00 weer ${b}`,
    morgenWeerAuto: n => `Morgen om 05:00 weer ${n} ${meer(n, 'auto', 'auto’s')}`,
    loopt: 'Er loopt al een ronde',
    vanaf: rang => `Vanaf ${rang}`,
    waarom: {
      geen_zaak: 'Hiervoor heb je een eigen zaak nodig.',
      leeftijd: 'Het casino is alleen voor 18 jaar en ouder.',
      kassa: 'Wissel hier de fiches van wat je vandaag in het casino speelde. Speel eerst, dan komt er ruimte.',
      vastgoed: 'Dit gaat bij het kopen van een pand: een deel van de koopsom betaal je zwart.',
      auto: 'Je hebt geen gestolen auto in je garage.'
    },
    naarZaken: 'Naar je zaken',
    naarPanden: 'Naar de panden',
    naarAutos: 'Naar je garage',
    uitleg: {
      zaak: 'Je zaak boekt het als omzet. Goedkoop, maar de belasting kijkt af en toe mee.',
      kees: 'Ome Kees regelt het snel. Duur, maar hoe meer je via hem wast, hoe goedkoper hij wordt.',
      kassa: 'Je koopt fiches met zwart en wisselt ze in voor wit. Het goedkoopst, maar alleen wat je echt speelt.',
      crypto: 'Via een paar munten en een beurs in het buitenland. De kosten hangen af van de koers.',
      vastgoed: 'Een deel van een pand betaal je zwart onder de tafel.',
      auto: 'Een gestolen auto krijgt nieuwe papieren en wordt wit verkocht.'
    },
    mislukt: {
      zaak: 'De belasting deed een controle. Er is beslag gelegd op een deel.',
      kees: 'Ome Kees was ermee vandoor. De helft kreeg je zwart terug.',
      crypto: 'De fiscus zag het. Je betaalde een boete.',
      auto: 'De auto is in beslag genomen.',
      vastgoed: 'De notaris viel door de mand.',
      kassa: 'Het casino hield het tegen.'
    },
    gelukt: 'Gelukt',
    misluktKop: 'Mislukt',
    laatst: 'Eerder vandaag en gisteren',
    uitkomstWit: b => `${b} wit`,
    uitkomstZwart: b => `${b} zwart terug`,

    // het blad om een ronde te starten
    bladZin: (route, kosten) => `${route}: ${kosten} kosten.`,
    bedrag: 'Hoeveel zwart wil je wassen?',
    bedragHulp: (zwart, ruimte) => `Je hebt ${zwart} bij je. Vandaag kan er via deze route nog ${ruimte} door.`,
    snel: { kwart: '25%', helft: 'De helft', drie: '75%', alles: 'Alles' },
    uitkomst: (wit, klok) => `Je krijgt ${wit} wit, om ${klok}.`,
    uitkomstCrypto: (a, b, klok) => `Je krijgt ${a} tot ${b} wit, om ${klok}.`,
    risicoZin: {
      zaak: 'Kleine kans op een controle: dan gaat er 40% af en let de belasting extra op je.',
      kees: 'Kleine kans dat Kees ervandoor gaat: dan krijg je de helft zwart terug.',
      crypto: 'Kleine kans dat de fiscus het ziet: dan gaat er 40% af als boete.',
      kassa: 'Geen risico, maar alleen tot wat je vandaag in het casino speelde.',
      auto: 'Kleine kans dat de auto in beslag wordt genomen.'
    },
    wasKnop: b => `Was ${b}`,
    wasLeeg: 'Wassen',
    geenBedrag: 'Dat is geen bedrag. Typ bijvoorbeeld 25.000.',
    min: 'Minstens € 100.',
    teVeel: 'Zoveel zwart heb je niet bij je.',
    boven: b => `Vandaag kan er nog ${b} door.`,
    leegBedrag: 'Vul een bedrag in.',
    gestart: (b, klok) => `${b} wordt gewassen. Je krijgt het om ${klok}.`,
    kiesAuto: 'Welke auto?',
    autoWaarde: b => `Waarde ${b}`,
    autoKnop: 'Papieren regelen',
    annuleren: 'Annuleren'
  };
});
