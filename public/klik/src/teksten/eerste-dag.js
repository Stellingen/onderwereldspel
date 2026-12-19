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
    zin: 'Zo sta je op straat. Tik een keuze en je ziet het meteen.',
    hoofdknop: 'Zo ga ik de straat op',
    opslaan: 'Opslaan',
    gratisTot: tijd => `Tot ${tijd} kun je alles gratis veranderen.`,
    gratisVoorbij: 'Je uiterlijk staat vast. Haar en baard verander je bij de kapper.',
    morgen: tijd => `morgen ${tijd}`,
    vandaag: tijd => `vandaag ${tijd}`,
    pop: naam => `Zo zie je eruit: ${naam}`,
    opgeslagen: 'Opgeslagen. Mo heeft een klus voor je.',
    bewaard: 'Je uiterlijk is opgeslagen',
    nietGelukt: 'Opslaan lukte niet. Probeer het nog eens.',
    teLaat: 'Gratis veranderen kon tot 24 uur na het maken van je account. Haar en baard doe je nu bij de kapper.',
    persoonFout: 'Dit uiterlijk klopt niet. Probeer het nog eens.',

    // Eén man (besluit eigenaar 18 december). De keuzes onder hem, in deze volgorde (gedeeld/persoon/persoon.js, KEUZE).
    groepen: {
      huid: 'Huid', snit: 'Haar', haarkleur: 'Haarkleur', baard: 'Baard', litteken: 'Litteken', tattoo: 'Tattoo', motief: 'Motief'
    },
    namen: {
      huid: { h02: 'Licht', h04: 'Beige', h05: 'Zand', h07: 'Goudbruin', h09: 'Hazelnoot', h11: 'Diepbruin' },
      snit: { opgeschoren: 'Opgeschoren', millimeter: 'Millimeter', fadelijn: 'Fade met lijn', achterover: 'Achterover', scheiding: 'Scheiding',
        knot: 'Knot', kaal: 'Kaal', krul: 'Krullen' },
      haarkleur: { zwart: 'Zwart', donkerbruin: 'Donkerbruin', bruin: 'Bruin', blond: 'Blond' },
      baard: { glad: 'Glad', stoppels: 'Stoppels', snor: 'Snor', ring: 'Sik met snor', kort: 'Korte baard', vol: 'Volle baard' },
      litteken: { geen: 'Geen', wenkbrauw: 'Wenkbrauw', wang: 'Wang', lip: 'Lip', kin: 'Kin' },
      tattoo: { geen: 'Geen', nek: 'Nek', 'hand-r': 'Hand', 'onderarm-l': 'Onderarm', borst: 'Borst' },
      motief: {
        zwaluw: 'Zwaluw', anker: 'Anker', roos: 'Roos', ster: 'Ster', dolk: 'Dolk', hart: 'Hart', schedel: 'Schedel', kompas: 'Kompas',
        slang: 'Slang', letters: 'Letters'
      }
    },
    gekozen: (groep, waarde) => `${groep}: ${waarde}`,
    // je leeftijd volgt je rang (vijf trappen); bij een promotie naar een nieuwe trap één rustige regel
    leeftijd: 'Je leeftijd kies je niet. Hoe hoger je rang, hoe ouder je eruitziet.',
    jaren: [
      'Begin twintig. Alles moet nog komen.',
      'De jaren beginnen te tellen.',
      'Er komen lijnen in je gezicht. Mensen kennen het nu.',
      'Grijs aan je slapen. Je hebt veel gezien.',
      'Grijs tot in je baard. Ze spreken je naam zacht uit.'
    ],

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
      // alleen jongensnamen: het personage is een man (speeltest eenvoud punt 3)
      voornamen: ['Kees', 'Bram', 'Daan', 'Sem', 'Joep', 'Gijs', 'Rik', 'Teun', 'Stijn', 'Thijs', 'Ruud', 'Henk', 'Sjaak', 'Bas',
        'Koen', 'Wout', 'Freek', 'Sven', 'Lars', 'Pim', 'Mees', 'Dex', 'Mats', 'Ronnie', 'Dennis', 'Ferry', 'Samir', 'Yusuf',
        'Hakim', 'Kofi', 'Milan', 'Luuk', 'Jesse', 'Bilal', 'Mehmet', 'Rocco', 'Johnny', 'Ricky', 'Tygo'],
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
