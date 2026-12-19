/* teksten/eerste-dag.js (M1-24, ontwerp 03 §6, 01 §3.1, adviezen 03-ui/09 §3.1, 06-karakter/01 §3.6, 01-spel/09 §3.1):
 * de teksten van "Wie ben jij?", de straatnaam en Mo's eerste dag.
 *
 * Een functie geeft een zin met de getallen erin. Draait in Node (server/lib/eerste-dag.js, tekst-check, tests) en in de
 * browser (OW.teksten.eersteDag). De volgorde van `mo.opdrachten` is dezelfde als OPDRACHTEN in server/lib/eerste-dag.js
 * (tests/server/eerste-dag.test.js legt ze naast elkaar).
 */
(function (wortel, maak) {
  'use strict';
  const t = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = t;
  else { wortel.OW = wortel.OW || {}; wortel.OW.teksten = wortel.OW.teksten || {}; wortel.OW.teksten.eersteDag = t; }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  return {
    titel: 'Wie ben jij?',
    zin: 'Zo sta je op straat. Alles wat je ziet pas je hier meteen aan.',
    hoofdknop: 'Zo ga ik de straat op',
    opslaan: 'Opslaan',
    vorige: 'Vorige persoon',
    andere: 'Nog 8 andere',
    voorbeelden: 'Kies iemand om mee te beginnen',
    voorbeeld: n => `Persoon ${n}`,
    alles: 'Alles aanpassen',
    minder: 'Minder keuzes',
    meerKapsels: n => `Alle ${n}`,
    gratisTot: tijd => `Tot ${tijd} kun je alles gratis veranderen.`,
    gratisVoorbij: 'Je uiterlijk staat vast. Straks verander je het bij de kapper.',
    morgen: tijd => `morgen ${tijd}`,
    vandaag: tijd => `vandaag ${tijd}`,
    pop: naam => `Zo zie je eruit: ${naam}`,
    opgeslagen: 'Opgeslagen. Mo heeft een klus voor je.',
    bewaard: 'Je uiterlijk is opgeslagen',
    nietGelukt: 'Opslaan lukte niet. Probeer het nog eens.',
    teLaat: 'Gratis veranderen kon tot 24 uur na het maken van je account. Straks kan het bij de kapper.',
    persoonFout: 'Dit uiterlijk klopt niet. Kies een van de voorbeelden en probeer het nog eens.',
    vorigeLeeg: 'Er is nog geen vorige persoon',

    // de keuzes; elke groep heeft een naam en per waarde een woord
    groepen: {
      huid: 'Huid', kapsel: 'Kapsel', haarkleur: 'Haarkleur', baard: 'Baard', figuur: 'Figuur', bouw: 'Bouw',
      leeftijd: 'Leeftijd', lengte: 'Lengte', gezicht: 'Gezicht', oogKleur: 'Ogen', uitstraling: 'Uitstraling',
      textuur: 'Haarstructuur', baardKleur: 'Baardkleur', hoofdbedekking: 'Hoofdbedekking', bedekkingKleur: 'Kleur van de hoofdbedekking',
      lip: 'Lippen', oogschaduw: 'Oogschaduw', liner: 'Oogpotlood', kenmerken: 'Kenmerken'
    },
    delen: { lijf: 'Lijf', gezicht: 'Gezicht', haar: 'Haar', opmaak: 'Opmaak en kenmerken' },
    namen: {
      huid: {
        h01: 'Porselein', h02: 'Licht', h03: 'Lichtbeige', h04: 'Beige', h05: 'Zand', h06: 'Olijf',
        h07: 'Goudbruin', h08: 'Bruin', h09: 'Hazelnoot', h10: 'Donkerbruin', h11: 'Diepbruin', h12: 'Ebbenhout'
      },
      kapsel: {
        kaal: 'Kaal', millimeter: 'Millimeter', kalend: 'Kalend', fade: 'Fade', 'kort-klassiek': 'Kort klassiek', zijscheiding: 'Zijscheiding',
        kuif: 'Kuif', undercut: 'Opgeschoren', 'krullen-kort': 'Korte krullen', 'kort-natuurlijk': 'Kort naturel', hanenkam: 'Hanenkam',
        bob: 'Bob', pony: 'Pony', 'halflang-los': 'Halflang los', afro: 'Afro', 'afro-fade': 'Afro met fade', 'afro-puff': 'Afro-puff',
        twists: 'Twists', 'bantu-knots': 'Bantu knots', locs: 'Locs', cornrows: 'Cornrows', 'box-braids': 'Box braids',
        'lang-los': 'Lang los', 'lang-middenscheiding': 'Lang met scheiding', paardenstaart: 'Paardenstaart', 'twee-vlechten': 'Twee vlechten',
        knot: 'Knot', manbun: 'Knotje', 'knot-laag': 'Lage knot', 'half-op': 'Half opgestoken'
      },
      haarkleur: {
        zwart: 'Zwart', donkerbruin: 'Donkerbruin', bruin: 'Bruin', kastanje: 'Kastanje', lichtbruin: 'Lichtbruin', donkerblond: 'Donkerblond',
        blond: 'Blond', platina: 'Platina', rood: 'Rood', koper: 'Koper', grijs: 'Grijs', wit: 'Wit'
      },
      baard: {
        geen: 'Geen', 'stoppels-licht': 'Lichte stoppels', 'stoppels-zwaar': 'Zware stoppels', potloodsnor: 'Potloodsnor', snor: 'Snor',
        hoefijzer: 'Hoefijzer', sik: 'Sik', kinbaardje: 'Kinbaardje', kaakbaard: 'Kaakbaard', kortebaard: 'Korte baard',
        'volle-baard': 'Volle baard', 'lange-baard': 'Lange baard'
      },
      figuur: { m: 'Breder', v: 'Smaller', n: 'Ertussenin' },
      bouw: { smal: 'Smal', gemiddeld: 'Gemiddeld', stevig: 'Stevig', breed: 'Breed' },
      leeftijd: { 0: 'Twintiger', 1: 'Dertiger', 2: 'Veertiger', 3: 'Vijftiger' },
      lengte: { 0: 'Kort', 1: 'Iets korter', 2: 'Gemiddeld', 3: 'Iets langer', 4: 'Lang' },
      gezicht: n => `Gezicht ${n}`,
      oogKleur: {
        bruin: 'Bruin', donker: 'Donkerbruin', hazel: 'Hazelnoot', groen: 'Groen', blauw: 'Blauw', lichtblauw: 'Lichtblauw',
        grijs: 'Grijs', amber: 'Amber'
      },
      uitstraling: { rustig: 'Rustig', vrolijk: 'Vrolijk', koel: 'Koel', nors: 'Nors' },
      textuur: { steil: 'Steil', golvend: 'Golvend', krullend: 'Krullend', kroes: 'Kroes' },
      baardKleur: { haar: 'Zelfde als je haar' },
      hoofdbedekking: { geen: 'Geen', beanie: 'Beanie', bandana: 'Bandana', capuchon: 'Capuchon', durag: 'Durag', hoofdband: 'Hoofdband' },
      bedekkingKleur: {
        zwart: 'Zwart', marine: 'Marine', grijs: 'Grijs', room: 'Room', bordeaux: 'Bordeaux', flessengroen: 'Flessengroen',
        mosterd: 'Mosterd', oudroze: 'Oudroze'
      },
      lip: { l0: 'Naturel', l1: 'Nude', l2: 'Roze', l3: 'Rozenhout', l4: 'Rood', l5: 'Bordeaux', l6: 'Bruin', l7: 'Pruim' },
      oogschaduw: { geen: 'Geen', bruin: 'Bruin', brons: 'Brons', goud: 'Goud', roze: 'Roze', paars: 'Paars', blauw: 'Blauw' },
      liner: { geen: 'Geen', dun: 'Dun', vleugel: 'Met vleugel' },
      kenmerken: { sproeten: 'Sproeten', moedervlek: 'Moedervlek', litteken: 'Litteken op je wenkbrauw' }
    },
    gekozen: (groep, waarde) => `${groep}: ${waarde}`,

    // de straatnaam (06 §5.5)
    naam: {
      label: 'Je straatnaam',
      hulp: 'Zo heet je op straat en op de ranglijst.',
      nieuw: 'Andere naam',
      controleren: 'Even kijken of die vrij is.',
      vrij: 'Vrij',
      eigen: 'Dit is je naam nu',
      bezet: 'Die naam is al van iemand anders. Deze zijn nog vrij:',
      ongepast: 'Die naam kunnen we niet toelaten. Kies een andere.',
      gereserveerd: 'Die naam is van het spel zelf.',
      vorm: 'Een straatnaam heeft 3 tot 16 tekens: letters, cijfers, spaties, ’ en -, en begint met een letter.',
      teVaak: 'Je hebt veel namen geprobeerd. Wacht een minuut en probeer het dan opnieuw.',
      teVroeg: 'Je straatnaam kun je eens per 30 dagen gratis veranderen. Kijk wanneer het weer kan.',
      voorstel: 'Neem deze naam',
      opnieuwGekozen: naam => `Je naam was net bezet. Je heet nu ${naam}.`
    },
    // bouwstenen voor een vrije naam: "Kees de Mol", "Stille Kees", "Kees van Zuid"
    namenMaker: {
      voornamen: ['Kees', 'Bram', 'Daan', 'Sem', 'Joep', 'Gijs', 'Rik', 'Teun', 'Stijn', 'Thijs', 'Ruud', 'Henk', 'Sjaak', 'Noor',
        'Saar', 'Fenna', 'Lotte', 'Roos', 'Jet', 'Ilse', 'Fleur', 'Mila', 'Yara', 'Ayla', 'Nora', 'Sanne', 'Romy', 'Samir', 'Yusuf',
        'Dewi', 'Kofi', 'Milan', 'Luuk', 'Jesse', 'Iris', 'Esmee', 'Rocco', 'Tess', 'Ricky', 'Floor'],
      dieren: ['Mol', 'Rat', 'Vos', 'Kraai', 'Meeuw', 'Haai', 'Wezel', 'Das', 'Uil', 'Kat', 'Snoek', 'Spin', 'Bok', 'Pad', 'Reiger',
        'Fret', 'Mus', 'Ekster', 'Paling', 'Hond'],
      bijnamen: ['Stille', 'Snelle', 'Gladde', 'Lange', 'Kleine', 'Rode', 'Slimme', 'Koele', 'Vlugge', 'Rustige', 'Handige', 'Taaie'],
      plekken: ['van Zuid', 'van Noord', 'van Oost', 'van West', 'van de Kade', 'van de Haven', 'van het Plein', 'van de Markt', 'van de Brug']
    },

    // Mo's eerste dag (01-spel/09 §3.1): één opdracht tegelijk, in deze volgorde
    mo: {
      naam: 'Mo',
      van: 'Opdracht van Mo',
      klaar: 'Je kent de straat nu. Vanaf hier wijzen je doelen de weg, en Mo weet je te vinden.',
      wijzer: 'Hier staat altijd je volgende stap. Tik erop en je gaat er meteen heen.',
      opdrachten: [
        { id: 'persoon', titel: 'Kies wie je bent', zin: 'Eerst wil ik weten wie je bent.' },
        { id: 'klus1', titel: 'Doe je eerste klus', zin: 'Eerst maar eens kijken of je een praatje kunt maken. Bedel wat bij Centraal.' },
        { id: 'klus3', titel: 'Doe nog twee klussen', zin: 'Niet slecht. Probeer nu ook zakkenrollen of de drogist.', telt: (n, van) => `${n} van ${van} klussen` },
        { id: 'rang1', titel: 'Word Straatschoffie', zin: 'Als Straatschoffie mag je trainen. Dan word je blijvend beter.' },
        { id: 'train1', titel: 'Start je eerste training', zin: 'Je handen zijn te langzaam. Er zit een sportschool om de hoek.' },
        // A2-9 (server, deel 4; A2-4 mag deze zinnen herschrijven): de onderdelen die daarna opengaan, tot je eerste bezit
        // hertest punt 4: in de volgorde waarin het opengaat (alles bij Loopjongen); wat wit geld vraagt na familie en casino
        { id: 'familie1', titel: 'Word lid van een familie', zin: 'Alleen kom je niet ver. Kies een familie die bij je past.' },
        { id: 'casino1', titel: 'Speel een ronde in het casino', zin: 'Kijk eens rond in het casino. Speel één ronde, meer hoeft niet.' },
        { id: 'bank1', titel: 'Zet geld op je spaarrekening', zin: 'Laat zwart geld wassen bij Ome Kees. Dat witte geld zet je op je spaarrekening, daar groeit het.' },
        { id: 'kluis1', titel: 'Zet geld in je kluis', zin: 'Contant geld op zak raak je kwijt als ze je pakken. Koop een kluis bij de bank en leg er wat in.' },
        { id: 'zaak1', titel: 'Spaar voor je eerste zaak', zin: 'Een eigen zaak verdient ook als je er niet bent. Sparen duurt even, dus begin nu.' }
      ],
      // als er op je rang nog niets openstaat: eerst die rang halen
      wacht: { titel: naam => `Word ${naam}`, zin: naam => `Als ${naam} gaan families, het casino en Ome Kees voor je open.` }
    }
  };
});
