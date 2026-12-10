'use strict';
// 08-teksten / 04: tab Pixelstad `/pixelstad`
// Bron: docs/revamp/ontwerp/08-teksten/04-pixelstad.md (versie 2). De >-regels letterlijk; uitleg voor de bouwer als commentaar.
// Opmaak: **vet**, [Knop], [tekst](/pad), {plaatshouder} uit gedeeld/site/feiten.js. Uitleg in gedeeld/site/teksten.js.
module.exports = {
  voor_zoekmachines: {
    blokken: [
      {
        titel: 'De Pixelstad: zelf door de stad · Onderwereld',
        beschrijving: 'Loop en rijd door een stad met stukjes Amsterdam, Utrecht en Rotterdam, met gebouwen en missies die het klikspel niet heeft. Voor VIP en High roller.',
      },
      {
        // tekst-check: uitzondering drieslag ingevuld staat er De Wachter (twee woorden); site-check meet ingevuld
        alt: 'De stad van boven bij schemer, met havenkranen links, {baken_utr} in het midden en grachtenpanden rechts.',
      },
    ],
  },
  opbouw: {
    blokken: [
      // Tot de nieuwe stad er is, gebruiken banner en kaarten beelden van de huidige stad met het onderschrift hieronder. Nooit een
      // render van iets wat nog niet bestaat.
      {
        tekst: 'Beeld van de huidige stad. De nieuwe stad komt bij de lancering.',
      },
    ],
  },
  lidbalk: {
    blokken: [
      {
        tekst: 'De Pixelstad is voor VIP en High roller. Nog geen lid? Vanaf rang {rang_proef} kun je een week High roller proberen, zonder te betalen.',
      },
    ],
  },
  banner: {
    blokken: [
      {
        kop: '**De Pixelstad**',
        tekst: 'In de Pixelstad loop je zelf door de straten, en achter elke deur zit iets. Je rijdt een gestolen auto naar de haven of zit ’s nachts in de achterkamer van het casino. Alles uit het klikspel gaat mee: je personage, je geld en je rang.',
        links: '[Speel gratis] [Bekijk het lidmaatschap](/lidmaatschap)',
      },
      // Voor een ingelogd lid:
      {
        knop: '[Naar de Pixelstad]',
      },
    ],
  },
  een_stad_uit_drie_delen: {
    blokken: [
      {
        kop: '**Een stad uit drie delen**',
        tekst: [
          'De stad is verzonnen, maar je herkent er drie steden in.',
          '**{stadsdeel_ams}** lijkt op Amsterdam, met smalle panden en bruggetjes over het water. Hier staan het casino en het museum.',
          '**{stadsdeel_utr}** lijkt op Utrecht, met werven langs de gracht en {baken_utr} boven alles uit. Hier zit het geld, en hier woon je zelf.',
          '**{stadsdeel_rdam}** lijkt op Rotterdam, met torens en havenkranen. Hier draait alles om de haven en wat erdoor gaat.',
        ],
      },
    ],
  },
  van_boven_of_door_je_eigen_ogen: {
    blokken: [
      {
        kop: '**Van boven of door je eigen ogen**',
        tekst: 'Je kijkt van boven, van achter je personage of door je eigen ogen. Wisselen kan altijd. Op je telefoon stuur je met je duim, op de computer met toetsenbord en muis.',
      },
      // Knoppen naast de clip op de computer (springen naar dat deel van de clip):
      {
        knop: '[Van boven] [Achter je personage] [Door je eigen ogen]',
      },
    ],
  },
  wat_je_alleen_hier_kunt: {
    blokken: [
      {
        kop: '**Wat je alleen hier kunt**',
        lijst: [
          '**Binnen bij de bank.** Je staat aan het loket voor je geld, en op een dag sta je er met een plan.',
          '**Verhaallijnen.** {stad_missies_vip} missies met een eigen opdrachtgever, zoals Ome Joop in Café Het Gat. Die kom je in het klikspel niet tegen.',
          '**In de haven.** Je leidt een container om en rijdt de lading weg voor het licht wordt.',
          '**Je eigen huis.** Je loopt er rond en richt het in zoals je wilt.',
          '**Over het water.** Je huurt een sloep en vaart door de grachten, of je laat de stad achter je met de trein.',
          '**Achtervolgingen.** Wie in de stad een klus verprutst, heeft de politie in de achteruitkijkspiegel.',
        ],
      },
    ],
  },
  vip_of_high_roller_in_de_stad: {
    blokken: [
      {
        kop: '**VIP of High roller in de stad**',
        tekst: [
          'Met VIP kom je in alle {stad_wijken} wijken en in {stad_plekken_vip} gebouwen met een deur. Je speelt er {stad_klussen_vip} klussen en {stad_missies_vip} missies.',
          'High roller krijgt er {stad_plekken_extra} plekken bij. Je hebt dan een penthouse met uitzicht over de Maas en een jacht in de privéhaven. Op het vliegveld staat je privéjet, en er is een besloten club waar rechters aan tafel zitten. Met die plekken komen er {stad_missies_extra} missies en {aantal_kroonklussen} Kroonklussen bij die je als VIP niet kunt doen.',
        ],
        links: '[Bekijk het lidmaatschap](/lidmaatschap)',
      },
    ],
  },
  een_week_proberen: {
    blokken: [
      {
        kop: '**Probeer High roller een week**',
        tekst: 'Heb je nog geen lidmaatschap, dan kun je vanaf rang {rang_proef} een week High roller proberen. Het kost niets en je geeft geen betaalgegevens op. Na die week speel je gratis verder, tenzij je zelf lid wordt.',
      },
    ],
  },
  wat_je_nodig_hebt: {
    blokken: [
      {
        kop: '**Wat je nodig hebt**',
        tekst: 'Een computer of telefoon van {apparaat_min} of nieuwer, en een recente browser. Je hoeft niets te installeren. Op een oudere telefoon maakt het spel het beeld vanzelf wat eenvoudiger.',
      },
    ],
  },
  slotblok: {
    blokken: [
      // Uitgelogd:
      {
        kop: '**Iedereen begint in het klikspel, en dat is gratis.**',
        knop: '[Speel gratis]',
      },
      // Ingelogd zonder lidmaatschap:
      {
        kop: '**De stad is er voor VIP en High roller.**',
        knop: '[Bekijk het lidmaatschap]',
      },
      {
        kop: '**Verder lezen**',
        links: '[Lidmaatschap](/lidmaatschap) · [Het verhaal De Bezorger](/verhaalmodus)',
      },
    ],
  },
};
