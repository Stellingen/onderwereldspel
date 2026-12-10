'use strict';
// tekst-check: uitzondering-bestand beschrijving tekst-check meet met plaatshouders; scripts/site-check.js meet de beschrijving met de feiten ingevuld (08 §6.1)
// 08-teksten / 05: tab Verhaal `/verhaalmodus`
// Bron: docs/revamp/ontwerp/08-teksten/05-verhaal.md (versie 2). De >-regels letterlijk; uitleg voor de bouwer als commentaar.
// Opmaak: **vet**, [Knop], [tekst](/pad), {plaatshouder} uit gedeeld/site/feiten.js. Uitleg in gedeeld/site/teksten.js.
module.exports = {
  voor_zoekmachines: {
    blokken: [
      {
        titel: 'De Bezorger, de verhaalmodus · Onderwereld',
        beschrijving: 'Speel het verhaal van Luca, een pizzabezorger van zestien in Noordhaven. Seizoen 1 is gratis voor iedereen, met een proloog en {verhaal_hoofdstukken} hoofdstukken.',
      },
      {
        alt: 'Een rode fiets met een bezorgtas staat bij avond voor een pizzeria.',
      },
    ],
  },
  banner: {
    blokken: [
      {
        tekst: [
          'Een verhaal in Onderwereld',
          'Luca is zestien en bezorgt pizza’s op een rode fiets. Op een maandagavond geeft Rafiq van Lounge Sahara hem driehonderd euro fooi. En een vraag.',
        ],
        kop: '**De Bezorger**',
        knop: '[Speel seizoen 1 gratis]',
      },
    ],
  },
  waar_het_over_gaat: {
    blokken: [
      {
        kop: '**Waar het over gaat**',
        tekst: [
          'De Bezorger is een verhaal dat je speelt, los van het klikspel en de Pixelstad. Je volgt Luca vanaf zijn eerste bezorgrit door Noordhaven. Hij maakt keuzes die hij later liever anders had gemaakt, en wat jij kiest, komt later terug. Een misdaadverslaggever kijkt terug en vertelt.',
          'Luca heeft zijn eigen geld en zijn eigen spullen. Wat je in het verhaal doet, verandert niets aan je spelstand in het klikspel.',
        ],
      },
    ],
  },
  seizoen_1: {
    blokken: [
      {
        kop: '**Seizoen 1** · gratis voor iedereen',
        tekst: [
          'Een proloog en {verhaal_hoofdstukken} hoofdstukken, samen ongeveer {verhaal_duur} spelen. Je keuzes gaan mee naar het volgende seizoen.',
          '{verhaal_volgend}',
        ],
      },
    ],
  },
  hoe_het_speelt: {
    blokken: [
      {
        kop: '**Hoe het speelt**',
        tekst: 'Je fietst zelf door de stad en praat met de mensen die je tegenkomt. In gesprekken kies je wat Luca zegt. Tussendoor zie je korte filmpjes. Ondertitels en overslaan zet je aan of uit bij de instellingen.',
      },
    ],
  },
  wat_je_nodig_hebt: {
    blokken: [
      {
        kop: '**Wat je nodig hebt**',
        tekst: 'Een gratis account en een internetverbinding, want het verhaal speel je alleen online. Je speelt het op je telefoon of je computer.',
      },
    ],
  },
  slotblok: {
    blokken: [
      {
        kop: '**Seizoen 1 speel je gratis.**',
        knop: '[Speel seizoen 1 gratis]',
      },
      {
        kop: '**Verder lezen**',
        links: '[De Pixelstad](/pixelstad) · [Zo werkt het spel](/spel)',
      },
    ],
  },
};
