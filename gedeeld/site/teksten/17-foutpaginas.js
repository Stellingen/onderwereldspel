'use strict';
// 08-teksten / 17: foutpagina’s
// Bron: docs/revamp/ontwerp/08-teksten/17-foutpaginas.md (versie 2). De >-regels letterlijk; uitleg voor de bouwer als commentaar.
// Opmaak: **vet**, [Knop], [tekst](/pad), {plaatshouder} uit gedeeld/site/feiten.js. Uitleg in gedeeld/site/teksten.js.
module.exports = {
  pagina_404_niet_gevonden: {
    blokken: [
      // Beeld: een steeg met een hek aan het eind en een verbogen straatnaambord, avond.
      {
        titel: 'Doodlopende steeg · Onderwereld',
      },
      {
        kop: '**Doodlopende steeg**',
        tekst: 'Deze straat staat op geen enkele kaart. Misschien een typfout, misschien heeft iemand het bord weggehaald.',
        knop: '[Naar de startpagina] [Zo werkt het spel] [Hulp]',
      },
    ],
  },
  pagina_410_weg: {
    blokken: [
      // Voor oude adressen van geschrapte casinospellen en klussen die geen nieuwe plek hebben. (Wat wel een nieuwe plek heeft,
      // krijgt een 301.)
      {
        titel: 'Dit is er niet meer · Onderwereld',
      },
      {
        kop: '**Dit is er niet meer**',
        tekst: 'Dit onderdeel hebben we bij de nieuwe versie van het spel geschrapt.',
        links: '[Naar de startpagina] [Nieuws](/nieuws)',
      },
    ],
  },
  pagina_500_fout_bij_ons: {
    blokken: [
      // Beeld: een pand met de rolluiken half dicht.
      {
        titel: 'Er ging iets mis · Onderwereld',
      },
      {
        kop: '**Er ging iets mis bij ons**',
        tekst: 'Dat ligt niet aan jou. Probeer het over een paar minuten opnieuw. Blijft het misgaan, laat het ons dan weten met deze code: {foutcode}.',
        links: '[Opnieuw proberen] [Neem contact op](/contact?onderwerp=fout)',
      },
    ],
  },
  pagina_503_onderhoud: {
    blokken: [
      {
        titel: 'Even dicht · Onderwereld',
      },
      {
        kop: '**Even dicht voor onderhoud**',
        tekst: 'We werken aan het spel. Je voortgang is veilig. {wanneer_terug}',
        links: '[Nieuws](/nieuws)',
      },
    ],
  },
  pagina_429_te_veel_verzoeken: {
    blokken: [
      {
        kop: '**Even rustig aan**',
        tekst: 'Je hebt in korte tijd heel veel pagina’s opgevraagd. Over {rem_tijd} kun je verder.',
      },
    ],
  },
  geen_verbinding: {
    blokken: [
      {
        kop: '**Geen verbinding**',
        tekst: 'We krijgen geen verbinding met de server. Kijk of je internet het doet. Je voortgang staat veilig op je apparaat en gaat mee zodra je weer online bent.',
        knop: '[Opnieuw proberen]',
      },
    ],
  },
  verouderde_browser: {
    blokken: [
      {
        kop: '**Je browser is te oud voor dit spel**',
        tekst: 'Werk je browser bij, of open het spel in een andere browser, zoals Chrome, Safari, Firefox of Edge.',
      },
    ],
  },
  javascript_staat_uit: {
    blokken: [
      {
        tekst: 'Het spel heeft JavaScript nodig. Zet het aan in je browser, of lees op de site [hoe het spel werkt](/spel).',
      },
    ],
  },
};
