'use strict';
// 08-teksten / 00: kop, tabbalk, voet en vaste regels
// Bron: docs/revamp/ontwerp/08-teksten/00-kop-en-voet.md (versie 2). De >-regels letterlijk, met namen als sleutel omdat het
// raamwerk (server/routes/site.js) ze op elke pagina gebruikt. Opmaak en plaatshouders: zie gedeeld/site/teksten.js.
module.exports = {
  kop: {
    // Woordmerk links, met de ondertitel eronder (telefoon: ondertitel verborgen onder 360 px). Het woordmerk is een link
    // naar `/` met een verborgen naam.
    merk: 'Onderwereld',
    ondertitel: 'Een Nederlands misdaadspel',
    // Verborgen naam van de link op het woordmerk (alleen voor schermlezers)
    merkLink: 'Onderwereld, naar de startpagina',
    // Eerste tabstop op elke pagina, zichtbaar bij focus
    naarInhoudKnop: 'Naar de inhoud',
    // Rechts in de kop, uitgelogd
    inloggenKnop: 'Inloggen',
    speelKnop: 'Speel gratis',
    // Ingelogd (de server zet het cookie `ow_in=1`, `site.js` wisselt de knoppen; zonder script blijft de uitgelogde kop
    // staan). De naam is een link naar `/account`. "Verder spelen" gaat naar `/game`.
    ingelogdNaamKnop: '{naam}',
    verderKnop: 'Verder spelen',
  },
  tabbalk: {
    // Zeven tabs in deze volgorde, elk een eigen adres (de Pixelstad staat niet meer op de site: besluit eigenaar 12 dec, STIJL.md). Icoon links van het woord op de computer, boven het woord op de
    // telefoon. De adressen en iconen staan in server/routes/site.js (TABS).
    tabs: ['Spel', 'Klussen', 'Verhaal', 'Casino', 'Families', 'Lidmaatschap', 'Hulp'],
    // Verborgen naam van de navigatie
    naam: 'Onderdelen van Onderwereld',
  },
  kruimelpad: {
    // Alle tabs en onderpagina’s, niet op de startpagina. Voorbeeld: [Onderwereld](/) › [Casino](/casino) › Blackjack
    begin: 'Onderwereld',
    voorbeeld: '[Onderwereld](/) › [Casino](/casino) › Blackjack',
  },
  storing: {
    // Balk bij een storing of onderhoud, bovenaan onder de kop. Komt uit `server_kv.storing`. Drie vormen.
    bezig: 'Het spel werkt nu niet goed: {wat}. We weten het en zijn ermee bezig. Je voortgang is veilig. Om {tijd} uur laten we weten hoe het ervoor staat.',
    opgelost: 'Het werkt weer sinds {tijd} uur. {wat_er_was} Sorry voor het ongemak.',
    onderhoud: 'Gepland onderhoud op {datum} van {van} tot {tot} uur. Het spel is dan niet te spelen. Je voortgang blijft bewaard.',
  },
  voet: {
    // Vier kolommen op de computer, onder elkaar op de telefoon.
    kolommen: [
      {
        kop: 'Het spel',
        links: '[Spel](/spel) · [Klussen](/klussen) · [Verhaal](/verhaalmodus) · [Casino](/casino) · [Families](/families)',
      },
      {
        kop: 'Meedoen',
        links: '[Lidmaatschap](/lidmaatschap) · [Nieuws](/nieuws) · [Spelregels](/spelregels)',
      },
      {
        kop: 'Hulp',
        links: '[Hulp en vragen](/hulp) · [Contact](/contact) · [Mijn account](/account) · [Lidmaatschap opzeggen](/account#lidmaatschap)',
      },
      {
        kop: 'Juridisch',
        links: '[Privacy](/privacy) · [Voorwaarden](/voorwaarden) · [Cookies](/cookies) · [Toegankelijkheid](/toegankelijkheid)',
      },
    ],
    // Onder de kolommen. De regel met de bedrijfsgegevens heeft open punten van de eigenaar; tot die er zijn, laat de
    // server hem weg (en weigert hij in productie te starten).
    over: 'Onderwereld is een Nederlands misdaadspel voor in je browser. De stad, de personen en de families zijn verzonnen.',
    regels: '{leeftijd_min}+ · casino {leeftijd_casino}+ · alleen spelgeld, er valt niets te winnen of op te nemen · hulp bij gokken: [openovergokken.nl](https://www.openovergokken.nl)',
    bedrijf: '© {jaar} {bedrijf_naam} · KvK {bedrijf_kvk} · {email_hulp}',
  },
  vast: {
    // Deze zinnen staan op meerdere pagina’s en komen uit één sleutel. Nooit per pagina herschrijven.
    // vast.leeftijd: voorpagina, registreren, voet
    leeftijd: '{leeftijd_min}+ · casino {leeftijd_casino}+ · alleen spelgeld',
    // vast.spelgeld: casino, voorwaarden, hulp, lidmaatschap
    spelgeld: 'Je kunt geen echt geld inzetten, winnen of opnemen.',
    // vast.gelijk: lidmaatschap, voorpagina, hulp
    gelijk: 'Je kans is voor iedereen gelijk, ook in het casino. Een lid krijgt wat meer geld per klus.',
    // vast.verzonnen: voet, hulp
    verzonnen: 'De stad, de personen en de families zijn verzonnen.',
  },
  knoppen: {
    // Knoppen die overal hetzelfde heten. Geen "Begin nu", "Start", "Probeer", "Registreer" of "Klik hier". Elke knop die
    // naar registreren gaat, onthoudt waar hij vandaan kwam (`/registreren?verder=/verhaal`).
    speelKnop: 'Speel gratis',
    verderKnop: 'Verder spelen',
    lidmaatschapKnop: 'Bekijk het lidmaatschap',
    vipKnop: 'Word VIP',
    hrKnop: 'Word High roller',
    verhaalKnop: 'Speel seizoen 1 gratis',
  },
};
