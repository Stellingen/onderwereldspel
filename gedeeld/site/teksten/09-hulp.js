'use strict';
// 08-teksten / 09: Hulp `/hulp` en alle veelgestelde vragen
// Bron: docs/revamp/ontwerp/08-teksten/09-hulp.md (versie 2). De >-regels letterlijk; uitleg voor de bouwer als commentaar.
// Opmaak: **vet**, [Knop], [tekst](/pad), {plaatshouder} uit gedeeld/site/feiten.js. Uitleg in gedeeld/site/teksten.js.
module.exports = {
  // zolang betalen uit staat (A2-8): titel, beschrijving en alt zonder betalen en opzeggen
  zonder_betalen: {
    blokken: [
      {
        titel: 'Hulp en veelgestelde vragen · Onderwereld',
        beschrijving: 'Antwoorden over beginnen, spelen, inloggen, je account, het casino en de spelregels. Staat je vraag er niet bij, stuur ons dan een bericht.',
        alt: 'Een reddingsboei aan een paal op de kade, bij avond.',
      },
    ],
  },
  voor_zoekmachines: {
    blokken: [
      {
        titel: 'Hulp en veelgestelde vragen · Onderwereld',
        beschrijving: 'Antwoorden over beginnen, inloggen, je account, betalen, opzeggen en de spelregels. Staat je vraag er niet bij, stuur ons dan een bericht.',
      },
      {
        alt: 'Een reddingsboei aan een paal op de kade, bij avond.',
      },
    ],
  },
  kop_en_zoeken: {
    blokken: [
      {
        kop: '**Hulp**',
        tekst: [
          'Zoek je antwoord hieronder. Staat het er niet bij, stuur ons dan een bericht.',
          'Waar zoek je naar?',
        ],
        knop: '[Zoeken]',
      },
      {
        tekst: 'Niets gevonden voor “{zoekterm}”. Probeer een ander woord, of kies hieronder een onderwerp.',
      },
      {
        tekst: '{aantal} antwoorden voor “{zoekterm}”',
      },
    ],
  },
  storingsregel: {
    blokken: [
      {
        tekst: 'Werkt het spel voor niemand? Kijk dan op de [statuspagina]({status_url}).',
      },
    ],
  },
  meest_gevraagd: {
    blokken: [
      {
        kop: '**Meest gevraagd**',
        links: '[Ik kan niet inloggen](#niet-inloggen) · [Lidmaatschap opzeggen](#opzeggen) · [Een fout melden](#fout-gevonden) · [Een speler melden](#vals-spelen) · [Ik ben verbannen](#verbannen) · [Account verwijderen](#verwijderen)',
      },
    ],
  },
  alle_vragen: {
    blokken: [
      // Onder elk antwoord, zonder account geteld per vraag:
      {
        tekst: [
          'Had je hier iets aan? [Dit hielp] [Dit hielp niet]',
          'Bedankt. Hielp het niet, [stuur ons dan een bericht](/contact).',
        ],
      },
    ],
  },
  lukt_het_niet: {
    blokken: [
      {
        kop: '**Lukt het niet?**',
        tekst: 'Stuur ons een bericht. We antwoorden binnen {reactietijd}, meestal eerder.',
        links: '[Neem contact op](/contact)',
      },
    ],
  },
};
