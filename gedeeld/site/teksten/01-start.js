'use strict';
// tekst-check: uitzondering-bestand beschrijving tekst-check meet met plaatshouders; scripts/site-check.js meet de beschrijving met de feiten ingevuld (08 §6.1)
// 08-teksten / 01: startpagina `/`
// Bron: docs/revamp/ontwerp/08-teksten/01-start.md (versie 2). De >-regels letterlijk, met namen als sleutel (start.banner.kop).
// Opmaak en plaatshouders: zie gedeeld/site/teksten.js.
//
// Doel: in vijf seconden zien dat dit een gratis Nederlands misdaadspel in de browser is, en op "Speel gratis" kunnen
// drukken zonder te scrollen. Hooguit zes schermen op 390 px en vier op 1440 px. Negen blokken: banner, feitenrij, zo ziet
// het eruit, zes tegels, zo begin je, menukaart kort, wat je krijgt en wat we niet doen, vier vragen en nieuws, slot.
module.exports = {
  zoek: {
    titel: 'Onderwereld · Gratis maffiaspel in je browser',
    beschrijving: 'Een Nederlands misdaadspel: begin met {startgeld} onder een brug en werk je met klussen op tot {rang_laatste}. Gratis op je telefoon en computer. {leeftijd_min}+, alleen spelgeld.',
    // Deelbeeld `og/start.jpg`: het straatbeeld van Start met een gemaakt personage, woordmerk op de band.
    alt: 'Avond aan de gracht. Een personage staat bij een lantaarn voor een rij grachtenpanden.',
  },
  // 1. Banner: het echte straatbeeld uit het klikspel (voorbeeldpersoon 3). Ingelogd: de knop wordt "Verder spelen" en de
  // regel "Al een account?" verdwijnt.
  banner: {
    kop: 'Gratis misdaadspel in je browser',
    tekst: 'Je begint met {startgeld} onder een brug en werkt je met klussen omhoog. Alles speelt in een verzonnen stad die lijkt op Amsterdam, Utrecht en Rotterdam.',
    knop: 'Speel gratis',
    inloggen: 'Al een account? [Inloggen](/inloggen)',
    leeftijd: '{leeftijd_min}+ · casino {leeftijd_casino}+ · alleen spelgeld',
  },
  // 2. Feitenrij. Geen casinospellen: het casino hoort niet in het eerste scherm van een site voor 16-jarigen.
  feitenrij: [
    ['{aantal_rangen}', 'rangen'],
    ['{aantal_klussen}', 'klussen'],
    ['{aantal_minigames}', 'minigames'],
    ['{aantal_families}', 'families'],
  ],
  // 3. Zo ziet het eruit: echte schermen uit het spel (poster, clip pas na tik of in beeld)
  zo: {
    kop: 'Zo ziet het eruit',
    tekst: 'Drie schermen uit het spel, zonder iets erbij getekend.',
    onderschriften: [
      '**Start.** Bovenin zie je je geld, je energie en je volgende doel.',
      '**Een klus.** Bij zakkenrollen wacht je tot je doelwit wegkijkt.',
      '**Wie ben jij?** Hier maak je je personage, en dat zie je daarna overal terug.',
    ],
    // Knop op een clip als die niet vanzelf speelt (Save-Data, trage verbinding, minder beweging)
    clipKnop: 'Bekijk clip',
  },
  // 4. Zes tegels. De hele tegel is een link. Lidmaatschap en Hulp hebben eigen blokken en krijgen geen tegel.
  tegels: [
    { tab: 'spel', kop: 'Spel', tekst: 'Hoe een dag in het spel loopt en hoe je hogerop komt.' },
    { tab: 'klussen', kop: 'Klussen', tekst: 'Van bedelen bij Centraal tot de kroonjuwelen. Elke klus speel je zelf.' },
    // tekst-check: uitzondering schrijfwijze tab is een id, geen tekst voor de speler
    { tab: 'pixelstad', kop: 'Pixelstad', tekst: 'Loop en rijd zelf door de stad. Voor VIP en High roller.' },
    { tab: 'verhaal', kop: 'Verhaal', tekst: 'De Bezorger: Luca is zestien en bezorgt pizza’s. Seizoen 1 is gratis.' },
    { tab: 'families', kop: 'Families', tekst: 'Sluit je aan bij een familie en werk je op aan de lange tafel.' },
    { tab: 'casino', kop: 'Casino', tekst: '{aantal_casinospellen} spellen met spelgeld, voor {leeftijd_casino}+. Er valt niets echts te winnen.' },
  ],
  // 5. Zo begin je
  begin: {
    kop: 'Zo begin je',
    stappen: [
      '**Maak een account.** Je kiest een naam en een wachtwoord en vult je geboortemaand en geboortejaar in. Een e-mailadres is niet nodig.',
      '**Maak je personage.** Kies een van de voorbeelden of pas alles zelf aan. Je ziet je personage overal terug, ook in de minigames.',
      '**Doe je eerste klus.** Bedelen bij Centraal levert weinig op. Maar ergens moet je beginnen.',
    ],
    knop: 'Speel gratis',
  },
  // 6. De menukaart in het kort: drie kaarten zonder de lijst met voordelen. Prijzen zijn een voorstel tot de eigenaar ze
  // bevestigt (gedeeld/regels/lid.js).
  menukaart: {
    kaarten: [
      { tier: 'gratis', kop: 'Gratis', maat: 'S', prijs: '{prijs_gratis}', tekst: 'Het hele klikspel en seizoen 1 van het verhaal.' },
      // tekst-check: uitzondering schrijfwijze tier is een id, geen tekst voor de speler
      { tier: 'vip', kop: 'VIP', maat: 'M', prijs: '{prijs_vip} per maand', tekst: 'De Pixelstad, en minder wachten.' },
      { tier: 'hr', kop: 'High roller', maat: 'L', label: 'Alles erin', prijs: '{prijs_hr} per maand', tekst: 'Alles van VIP, en de rijke kant van de stad.' },
    ],
    gelijk: 'Je kans en je buit zijn voor iedereen gelijk, ook in het casino.',
    link: '[Alles over het lidmaatschap](/lidmaatschap)',
  },
  // 7. Wat je krijgt en wat we niet doen
  krijgen: {
    kop: 'Wat je krijgt',
    lijst: [
      'Het hele klikspel, voor altijd gratis',
      'Je voortgang op onze server, zodat je op elk apparaat verder speelt',
      'Niets om te installeren',
    ],
  },
  nietDoen: {
    kop: 'Wat we niet doen',
    lijst: [
      'Spelgeld verkopen',
      'Je echt geld laten inzetten of winnen',
      'Reclame tonen of je volgen',
    ],
  },
  // 8. Vier vragen (uit hulp-data.js: VOORPAGINA) en het laatste nieuws
  vragen: {
    alleLink: '[Alle vragen](/hulp)',
  },
  nieuws: {
    kop: 'Nieuws',
    bericht: '{datum_bericht} · [{kop_bericht}](/nieuws/{slug})',
    alleLink: '[Al het nieuws](/nieuws)',
  },
  // 9. Slotblok, en eronder "Verder lezen" met de twee eerste tabs
  slot: {
    kop: 'Je eerste klus wacht bij Centraal.',
    knop: 'Speel gratis',
    ingelogdKop: 'Je personage staat nog waar je het liet.',
    ingelogdKnop: 'Verder spelen',
  },
  verder: {
    kop: 'Verder lezen',
    links: '[Zo werkt het spel](/spel) · [Alle klussen](/klussen)',
  },
};
