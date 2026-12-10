'use strict';
// tekst-check: uitzondering-bestand beschrijving juridische pagina: een korte beschrijving mag (08 §6.1)
// tekst-check: uitzondering-bestand puntkomma lijsten van spelregels, privacy en voorwaarden (08 §5.3)
// 08-teksten / 11: Spelregels `/spelregels`
// Bron: docs/revamp/ontwerp/08-teksten/11-spelregels.md (versie 2). De >-regels letterlijk; uitleg voor de bouwer als commentaar.
// Opmaak: **vet**, [Knop], [tekst](/pad), {plaatshouder} uit gedeeld/site/feiten.js. Uitleg in gedeeld/site/teksten.js.
module.exports = {
  voor_zoekmachines: {
    blokken: [
      {
        titel: 'Spelregels · Onderwereld',
        beschrijving: 'Wat mag en wat niet tussen spelers, wat we doen bij valsspelen en hoe je bezwaar maakt tegen een maatregel.',
      },
    ],
  },
  tekst: {
    blokken: [
      {
        kop: '**Spelregels**',
        tekst: 'Onderwereld gaat over misdaad, maar tussen spelers gelden gewone regels. Hieronder staat wat niet mag en wat we doen als het toch gebeurt.',
      },
      {
        kop: '**Zo gaan we met elkaar om**',
        stappen: [
          'Schelden, bedreigen en discrimineren mag niet. Ook niet in je naam, je bijnaam of de naam van je familie.',
          'Zet geen persoonlijke gegevens van jezelf of anderen in het spel, zoals een adres, een telefoonnummer of een school.',
          'Geen reclame en geen links naar andere spellen of sites.',
          'Doe je niet voor als iemand van Onderwereld. Wij vragen nooit om je wachtwoord of je herstelcode, en we mailen alleen vanaf een adres dat eindigt op @{domein}.',
        ],
      },
      {
        kop: '**Eerlijk spelen**',
        stappen: [
          'Eén account per persoon. Wie een tweede account gebruikt om zichzelf te helpen, speelt vals. Elkaar geld of spullen toespelen telt ook als valsspelen.',
          'Gebruik geen programma’s of scripts die voor je klikken of spelen.',
          'Vind je een fout die je geld of een voordeel geeft, meld hem dan. Gebruik je hem, dan zetten we je stand terug. Wie hem als eerste meldt, krijgt {beloning_fout} spelgeld.',
          'Je account is van jou alleen. Je mag het niet verkopen, ruilen of uitlenen.',
          'Spelgeld en spullen hebben geen waarde in echt geld. Je mag ze niet verkopen of kopen voor echt geld, ook niet buiten het spel.',
        ],
      },
      {
        kop: '**Wat we doen**',
        tekst: [
          'We kijken naar wat er gebeurde en hoe vaak. We kiezen een maatregel die daarbij past, en we zeggen je altijd welke regel het was en wat we zagen. Dit zijn de maatregelen, van licht naar zwaar:',
          'Zien drie verschillende spelers op één dag dezelfde grove naam, dan verbergen we die naam tot we ernaar hebben gekeken. Een account sluiten of iemand uitsluiten beslist altijd een mens.',
        ],
        lijst: [
          'een waarschuwing;',
          'je naam veranderen, als die tegen regel 1 ingaat;',
          'je stand of een deel ervan terugzetten;',
          'je tijdelijk uitsluiten, voor een dag tot een maand;',
          'je account voorgoed sluiten.',
        ],
      },
      {
        kop: '**Als je lid bent**',
        tekst: 'Sluiten we je account omdat je vals speelde of met andermans betaalgegevens betaalde, dan stoppen de afschrijvingen meteen. De lopende periode krijg je dan niet terug. Sluiten we je account om een andere reden, dan krijg je het deel terug dat je nog niet gebruikte, of de dagen erbij. Dat geldt ook als een maatregel na je bezwaar onterecht blijkt.',
      },
      {
        kop: '**Bezwaar maken**',
        tekst: 'Ben je het er niet mee eens, kies dan Bezwaar maken in de melding. Je kunt ons ook binnen 30 dagen een bericht sturen via [contact](/contact), met als onderwerp Ban of bezwaar. Dat kan ook als je niet meer kunt inloggen. We kijken alles opnieuw na, met wat jij ons stuurt, en binnen 14 dagen hoor je wat we besluiten. Was de maatregel onterecht, dan zetten we alles terug.',
      },
      {
        kop: '**Een speler melden**',
        tekst: 'Zie je iets wat tegen deze regels ingaat, tik dan in het spel op de naam van de speler en kies Melden. Je hoort van ons of we iets hebben gedaan.',
      },
    ],
  },
};
