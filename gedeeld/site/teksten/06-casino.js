'use strict';
// tekst-check: uitzondering-bestand beschrijving tekst-check meet met plaatshouders; scripts/site-check.js meet de beschrijving met de feiten ingevuld (08 §6.1)
// 08-teksten / 06: tab Casino `/casino` en `/casino/<spel>`
// Bron: docs/revamp/ontwerp/08-teksten/06-casino.md (versie 2). De >-regels letterlijk; uitleg voor de bouwer als commentaar.
// Opmaak: **vet**, [Knop], [tekst](/pad), {plaatshouder} uit gedeeld/site/feiten.js. Uitleg in gedeeld/site/teksten.js.
module.exports = {
  voor_zoekmachines: {
    blokken: [
      {
        titel: 'Casinospellen met spelgeld · Onderwereld',
        beschrijving: '{aantal_casinospellen} casinospellen met spelgeld, zoals roulette en blackjack. Je kunt geen echt geld inzetten, winnen of opnemen. Alleen voor spelers van {leeftijd_casino} jaar en ouder.',
      },
      {
        alt: 'Een roulettetafel in een donkere zaal met lampen boven het groene laken.',
      },
      // Per spel:
      {
        titel: '{spel}: regels en uitbetaling · Onderwereld',
        beschrijving: '{spel} in Onderwereld: de regels, {korte_uitleg} en wat elke uitkomst uitbetaalt. Gemiddeld {rtp}% terug. Alleen spelgeld, voor {leeftijd_casino}+.',
      },
    ],
  },
  balk: {
    blokken: [
      {
        tekst: 'Spelgeld · {leeftijd_casino}+ · Je kunt hier geen echt geld inzetten, winnen of opnemen.',
      },
    ],
  },
  banner: {
    blokken: [
      {
        kop: '**Casino met spelgeld**',
        tekst: '{aantal_casinospellen} spellen, van roulette tot een kast vol vissen. Het huis wint op den duur, ook hier.',
      },
    ],
  },
  waarom_een_casino: {
    blokken: [
      {
        kop: '**Waarom een casino?**',
        tekst: 'Het casino hoort bij de stad, net als de bank en de haven. Je speelt met het geld dat je in het spel verdient. Het gaat open als je {leeftijd_casino} bent en rang {rang_casino} hebt gehaald. De kansen staan bij elk spel, en je kunt het casino ook op slot zetten.',
      },
    ],
  },
  de_spellen: {
    blokken: [
      {
        kop: '**De spellen**',
      },
      // Groepskoppen:
      {
        tekst: 'Kasten · Snel · Tafels',
      },
      // Per tegel: naam, soort in een paar woorden, "Gemiddeld {rtp}% terug", en een link naar `/casino/<spel>`. Het dagelijkse rad
      // staat er als losse tegel bij:
      {
        kop: '**Het rad** · Eén keer per dag gratis draaien. Je zet niets in.',
      },
    ],
  },
  zo_werkt_een_spel: {
    blokken: [
      {
        kop: '**Zo werkt een spel**',
        stappen: [
          'Je kiest je inzet. Hoeveel je mag inzetten, hangt af van je rang, je casinokaart en je lidmaatschap.',
          'Je speelt. De uitslag bepaalt onze server, niet je browser.',
          'Je winst staat meteen bij je geld.',
        ],
      },
    ],
  },
  speel_met_je_hoofd_erbij: {
    blokken: [
      {
        kop: '**Speel met je hoofd erbij**',
        tekst: [
          'Het is spelgeld, maar het blijft gokken. Je kunt zelf grenzen zetten aan je verlies, je inzet en je speeltijd per dag. Ook kun je een herinnering laten komen die zegt hoe lang je speelt en wat je netto hebt gewonnen of verloren.',
          'Wil je even niet, dan zet je het casino op pauze, voor een uur, een dag, een week of een maand. Eerder openen kan dan niet.',
          'Merk je dat je meer speelt dan je wilt, ook zonder echt geld? Op [openovergokken.nl](https://www.openovergokken.nl) kun je erover praten, dag en nacht.',
        ],
      },
    ],
  },
  lidmaatschap_en_het_casino: {
    blokken: [
      {
        kop: '**En als je lid bent?**',
        tekst: 'Een lidmaatschap verandert niets aan je kansen. Leden mogen hoger inzetten en krijgen een eigen kaartkleur. Wat een spel uitbetaalt, is voor iedereen gelijk.',
      },
    ],
  },
  slotblok: {
    blokken: [
      {
        kop: '**Het casino vind je in het spel, vanaf rang {rang_casino}.**',
        knop: '[Speel gratis]',
      },
      {
        kop: '**Verder lezen**',
        links: '[Lidmaatschap](/lidmaatschap) · [Hulp over het casino](/hulp#casino)',
      },
    ],
  },
  per_spel: {
    blokken: [
      // Zelfde balk bovenaan. Daarna kop, soort, korte uitleg uit de bron, regels in drie tot vijf zinnen, de uitbetaaltabel en
      // één knop. De teksten per spel staan in `casino-data.js` en volgen deze stijlgids. Vaste stukken:
      {
        kop: '**{spel}**',
        tekst: '{soort}',
      },
      {
        kop: '**Wat het uitbetaalt**',
      },
      {
        tekst: '**Gemiddeld komt {rtp}% van je inzet terug.** Dat geldt over heel veel rondes. In één avond kan het alle kanten op.',
      },
      {
        knop: '[Speel {spel} in het spel]',
      },
      // Uitgelogd gaat de knop naar `/registreren?verder=/game`. Het casino zelf opent pas bij 18 jaar en rang {rang_casino}; dat staat
      // onder de knop:
      {
        tekst: 'Het casino gaat open als je {leeftijd_casino} bent en rang {rang_casino} hebt gehaald.',
      },
    ],
  },
};
