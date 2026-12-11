'use strict';
// tekst-check: uitzondering-bestand beschrijving tekst-check meet met plaatshouders; scripts/site-check.js meet de beschrijving met de feiten ingevuld (08 §6.1)
// 08-teksten / 07: tab Families `/families`
// Bron: docs/revamp/ontwerp/08-teksten/07-families.md (versie 2). De >-regels letterlijk; uitleg voor de bouwer als commentaar.
// Opmaak: **vet**, [Knop], [tekst](/pad), {plaatshouder} uit gedeeld/site/feiten.js. Uitleg in gedeeld/site/teksten.js.
module.exports = {
  voor_zoekmachines: {
    blokken: [
      {
        titel: 'De {aantal_families} families en hun rangen · Onderwereld',
        beschrijving: 'Sluit je aan bij een van de {aantal_families} families, verdien eer met klussen voor de familie en word ooit {famrang_laatste}. Elke dag wacht er een grote klus.',
      },
      {
        alt: 'Een lange gedekte tafel in een villa bij kaarslicht, met lege stoelen.',
      },
    ],
  },
  banner: {
    blokken: [
      {
        kop: '**Families**',
        tekst: 'Alleen kom je niet ver. Er zijn {aantal_families} families, {families_per_stadsdeel} in elk stadsdeel, en elk heeft een eigen voordeel. Je hoort bij één familie tegelijk.',
        knop: '[Speel gratis]',
      },
    ],
  },
  alle_families: {
    blokken: [
      {
        kop: '**Alle families**',
      },
      // Per familie (anker `#<id>`):
      {
        kop: '**{familie}**',
        tekst: [
          '{familie_zin}',
          'Voordeel: {familie_voordeel}',
          'Binnenkomen vanaf {familie_rang}',
        ],
      },
    ],
  },
  binnenkomen_en_opklimmen: {
    blokken: [
      {
        kop: '**Binnenkomen en opklimmen**',
        tekst: 'Elke familie wil eerst zien wat je kunt. Heb je de rang die ze vragen, dan mag je op gesprek. Daarin beantwoord je drie vragen, en als ze je nemen, begin je als {famrang_eerste}. Met klussen voor de familie verdien je eer, en met eer klim je op tot {famrang_laatste}. Wie de baas wil worden, moet de huidige baas verslaan in een duel.',
      },
    ],
  },
  de_grote_klus: {
    blokken: [
      {
        kop: '**De grote klus**',
        tekst: 'Elke dag heeft je familie één grote klus. Die levert meer op dan een gewone klus van je rang, en je kunt hem één keer per dag doen.',
      },
    ],
  },
  wie_heeft_de_macht: {
    blokken: [
      {
        kop: '**Wie heeft de macht**',
        tekst: 'Elke twee dagen strijden de families om de stad. De laatste 24 uur daarvan is het oorlog, en elk lid kan drie keer meevechten. De stand is voor alle spelers dezelfde. Eindigt je familie bij de beste drie, dan deel je in de beloning, als je zelf hebt meegevochten.',
      },
    ],
  },
  slotblok: {
    blokken: [
      {
        kop: '**Een familie kies je in het spel, vanaf rang {rang_familie}.**',
        knop: '[Speel gratis]',
      },
      {
        kop: '**Verder lezen**',
        links: '[Alle klussen](/klussen) · [Zo werkt het spel](/spel)',
      },
    ],
  },
};
