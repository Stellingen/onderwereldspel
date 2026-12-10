'use strict';
// 08-teksten / 18: Nieuws `/nieuws` en het eerste bericht
// Bron: docs/revamp/ontwerp/08-teksten/18-nieuws.md (versie 2). De >-regels letterlijk; uitleg voor de bouwer als commentaar.
// Opmaak: **vet**, [Knop], [tekst](/pad), {plaatshouder} uit gedeeld/site/feiten.js. Uitleg in gedeeld/site/teksten.js.
module.exports = {
  voor_zoekmachines: {
    blokken: [
      {
        titel: 'Nieuws en veranderingen · Onderwereld',
        beschrijving: 'Wat er verandert in Onderwereld, met de nieuwste berichten bovenaan: veranderingen in het spel, in de regels en aankondigingen van onderhoud.',
      },
      {
        kop: '**Nieuws**',
        tekst: 'Wat er verandert in Onderwereld, met de nieuwste berichten bovenaan.',
      },
      // Link onder elk bericht in de lijst:
      {
        knop: '[Lees verder]',
      },
    ],
  },
  eerste_bericht_bij_de_lancering: {
    blokken: [
      {
        titel: 'Onderwereld is terug · Onderwereld',
        beschrijving: 'Het spel is grotendeels opnieuw gebouwd en gaat vandaag weer open. Lees wat er nieuw is, en waarom iedereen weer onderaan begint.',
      },
      {
        kop: '**Onderwereld is terug**',
        tekst: [
          '*{lanceerdatum}*',
          'Op 5 december ging het spel offline. We hebben het daarna voor een groot deel opnieuw gebouwd, en vandaag gaat het weer open.',
        ],
      },
      {
        kop: '**Wat er nieuw is**',
        tekst: 'De Pixelstad is groter en lijkt nu op drie steden tegelijk: Amsterdam, Utrecht en Rotterdam. Je personage kun je veel preciezer maken, en elk kledingstuk heeft een voordeel en een nadeel. De minigames reageren meteen, ook op je telefoon. De uitslag in het casino bepaalt nu de server.',
      },
      {
        kop: '**Wat er verdween**',
        tekst: 'Een paar klussen en casinospellen zijn eruit, omdat ze dubbel waren of niet goed werkten. Ook de kisten zijn weg. Lidmaatschap geeft geen betere kansen meer: je kans en je buit zijn voor iedereen gelijk, ook in het casino.',
      },
      {
        kop: '**Iedereen begint opnieuw**',
        tekst: [
          'Omdat er zoveel is veranderd, begint iedereen weer als {rang_eerste} met {startgeld}.',
          '{zin_accounts_na_reset}',
        ],
      },
      {
        kop: '**VIP en High roller**',
        tekst: 'Je kunt nu lid worden. Wat je krijgt en wat het kost, staat bij [Lidmaatschap](/lidmaatschap).',
      },
      {
        kop: '**Een fout gevonden?**',
        tekst: 'Laat het ons dan weten via [contact](/contact). Wie een fout als eerste meldt, krijgt spelgeld.',
      },
    ],
  },
};
