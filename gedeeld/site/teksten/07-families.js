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
        beschrijving: 'Sluit je aan bij een van de {aantal_families} families, verdien eer met klussen voor de familie en word ooit {famrang_laatste}. Elke twee dagen strijden de families om de stad.',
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
        tekst: 'Elke familie vraagt een rang. Een paar vragen ook iets meer, zoals een aantal klussen of dagen in het spel. Haal je dat, dan ben je meteen lid. Elke familie heeft één {famrang_laatste} en twee Onderbazen. Vanaf rang {rang_stoel} daag je een van hen uit voor een duel om zijn stoel.',
      },
    ],
  },
  eer_en_de_kas: {
    blokken: [
      {
        kop: '**Eer en de familiekas**',
        tekst: 'Met klussen en slagen verdien je eer. Van elke buit gaat {familie_afdracht} naar de kas van je familie. Na elke strijd om de stad delen de {familie_kas_top} leden met de meeste eer de kas.',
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
