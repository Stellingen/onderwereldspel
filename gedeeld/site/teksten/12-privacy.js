'use strict';
// tekst-check: uitzondering-bestand beschrijving juridische pagina: een korte beschrijving mag (08 §6.1)
// tekst-check: uitzondering-bestand puntkomma lijsten van spelregels, privacy en voorwaarden (08 §5.3)
// 08-teksten / 12: Privacyverklaring `/privacy` (concept)
// Bron: docs/revamp/ontwerp/08-teksten/12-privacy.md (versie 2). De >-regels letterlijk; uitleg voor de bouwer als commentaar.
// Opmaak: **vet**, [Knop], [tekst](/pad), {plaatshouder} uit gedeeld/site/feiten.js. Uitleg in gedeeld/site/teksten.js.
module.exports = {
  kop: {
    blokken: [
      // **Concept.** Een jurist moet deze tekst nalopen voor de eerste betaling (besluit 10). Bron: specialist 08-website/05
      // (privacy), aangepast aan de besluiten: registreren met vier velden, een herstelcode voor iedereen, e-mail pas bij betalen.
      // De vragen voor de jurist staan in de bespreking (lijst "Voor de eigenaar en een jurist").
      // Bovenaan de pagina, in een kader dat pas weggaat als de eigenaar het weghaalt. De `[[JURIST]]`-regel laat de controle falen
      // tot de jurist heeft gekeken.
      {
        tekst: [
          'Dit is een concept. Een jurist loopt deze tekst na voor de eerste betaling.',
          '{jurist_privacy}',
        ],
      },
    ],
  },
  voor_zoekmachines: {
    blokken: [
      {
        titel: 'Privacyverklaring · Onderwereld',
        beschrijving: 'Welke gegevens we bewaren, waarom, hoe lang, met wie we ze delen en wat je rechten zijn.',
      },
    ],
  },
  tekst: {
    blokken: [
      {
        kop: '**Privacyverklaring**',
        tekst: '*Laatst gewijzigd op {datum_privacy}*',
      },
      {
        kop: '**Wie we zijn**',
        tekst: 'Onderwereld is een spel van {bedrijf_naam}, {bedrijf_adres}, KvK {bedrijf_kvk}. We bepalen zelf welke gegevens we van je verwerken en waarom. Vragen over je gegevens mail je naar {email_privacy}.',
      },
      {
        kop: '**Wat we van je willen weten**',
        tekst: 'Om te spelen heb je een gebruikersnaam, een wachtwoord, je geboortemaand en je geboortejaar nodig. Daaraan zien we of je oud genoeg bent om te spelen, en vanaf wanneer je het casino in mag en kunt betalen. Een e-mailadres vragen we pas als je lid wordt, want daar sturen we je bevestiging en je betaalbewijs naartoe. Een vergeten wachtwoord herstel je met je herstelcode. We vragen nooit je echte naam, je adres of je volledige geboortedatum.',
      },
      {
        kop: '**Wat we bewaren en hoe lang**',
        tabel: [
          ['Gegevens', 'Waarvoor', 'Grond', 'Hoe lang'],
          ['Gebruikersnaam, wachtwoord en herstelcode (die twee alleen versleuteld)', 'Je account', 'Overeenkomst', 'Tot je je account verwijdert, of 2 jaar nadat je voor het laatst speelde als je geen lid bent'],
          ['Geboortemaand en geboortejaar', 'Bepalen wat je mag spelen', 'Overeenkomst', 'Zolang je account bestaat'],
          ['Je spelstand, je spelgeld en wat je in het spel bezit', 'Het spel laten werken', 'Overeenkomst', 'Zolang je account bestaat. Losse acties 90 dagen, dagtotalen 13 maanden'],
          ['Hoe je minigames en het casino speelt, zoals tijden en uitslagen', 'Valsspelen opsporen', 'Gerechtvaardigd belang', 'Wat je invoert 7 dagen, uitslagen 30 dagen, meldingen van verdacht spel 6 maanden nadat we ze hebben afgehandeld'],
          ['Inloggen: je sessie en mislukte pogingen', 'Je ingelogd houden en inbraak tegengaan', 'Overeenkomst en gerechtvaardigd belang', 'Een sessie tot 7 dagen nadat hij afliep, mislukte pogingen 1 dag'],
          ['IP-adres', 'Beveiliging en storingen oplossen', 'Gerechtvaardigd belang', 'Zelf bewaren we alleen een code die er niet naar terug te rekenen is en die elke dag wisselt. Bij onze hoster staat het in de logboeken: {hoster_termijn}'],
          ['E-mailadres, als je lid wordt', 'Bevestigingen, betaalbewijzen, wachtwoord herstellen', 'Overeenkomst', 'Tot je je account verwijdert. Bevestig je het niet, dan na 7 dagen'],
          ['Lidmaatschap en betalingen: soort, periode, bedrag en betaalnummer', 'Je lidmaatschap en onze boekhouding', 'Overeenkomst en wettelijke plicht', '7 jaar, want dat eist de belastingwet. Verwijder je je account, dan zonder koppeling aan je account'],
          ['Berichten aan ons en meldingen over spelers', 'Je vraag of melding afhandelen', 'Gerechtvaardigd belang', '12 maanden nadat we ze hebben afgehandeld'],
          ['Maatregelen tegen je account, zoals een ban', 'Laten zien wat we deden en waarom', 'Gerechtvaardigd belang', 'Een gesloten account is na 12 maanden weg. Ons logboek van maatregelen bewaart alleen het nummer, 2 jaar'],
          ['Snelheidsmetingen en bezoeken per pagina, zonder naam, cookie of IP-adres', 'Het spel en de site sneller en beter maken', 'Gerechtvaardigd belang', 'Alleen totalen. Losse metingen 7 dagen'],
          ['Foutmeldingen uit je browser, zonder naam', 'Fouten oplossen', 'Gerechtvaardigd belang', '30 dagen'],
        ],
      },
      {
        tekst: 'We gebruiken je gegevens niet voor reclame en we verkopen ze aan niemand. We volgen je niet buiten Onderwereld.',
      },
      {
        kop: '**Wat andere spelers zien**',
        tekst: 'Je gebruikersnaam, je bijnaam, je personage, je rang en je plek op de ranglijst zijn voor andere spelers te zien. Wil je niet op de ranglijst, zet dat dan uit onder Jij, Profiel en instellingen.',
      },
      {
        kop: '**Valsspelen en maatregelen**',
        tekst: 'De server houdt bij of iemand verdacht snel of precies speelt. Valt iemand op, dan verdwijnt die van de ranglijst tot we ernaar hebben gekeken. Een account sluiten of iemand uitsluiten beslist altijd een mens, nooit de computer alleen. Je hoort altijd waarom, en je kunt bezwaar maken via de [contactpagina](/contact).',
      },
      {
        kop: '**Met wie we gegevens delen**',
        lijst: [
          '{hoster_naam} host de website en de database. De servers staan in {hoster_plaats}. De hoster is een bedrijf van buiten de Europese Unie en kan daardoor bij je gegevens. Dat gebeurt op grond van {jurist_doorgifte}.',
          '{mailprovider} verstuurt onze mails.',
          '{betaalprovider_plaats} verwerkt je betaling. De betaalprovider is daar zelf verantwoordelijk voor; lees ook de privacyverklaring van de betaalprovider. Wij horen alleen of je hebt betaald, hoe en hoeveel.',
          'Onze boekhouder krijgt een overzicht van betalingen zonder je naam.',
        ],
        tekst: 'Met de hoster en de mailprovider hebben we een verwerkersovereenkomst. Verder delen we niets, behalve als de wet ons dat verplicht.',
      },
      {
        kop: '**Cookies en opslag in je browser**',
        tekst: 'We gebruiken alleen opslag die nodig is om het spel te laten werken, zoals de cookie die je ingelogd houdt en je instellingen. Lettertypes en beelden komen van onze eigen server. Daarom hoef je nergens toestemming voor te geven. Alles staat op de [cookiepagina](/cookies).',
      },
      {
        kop: '**Je rechten**',
        lijst: [
          '**Inzien en meenemen.** Onder Jij, Profiel en instellingen, Mijn gegevens download je alles wat we van je hebben, in een bestand dat je ook ergens anders kunt gebruiken.',
          '**Verbeteren.** Je e-mailadres pas je zelf aan. Klopt je geboortedatum niet of iets anders, mail ons dan.',
          '**Verwijderen.** Onder Jij, Profiel en instellingen, Account. Je bent meteen uitgelogd, en na {verwijder_dagen} dagen is alles weg, behalve betaalgegevens die we volgens de wet moeten bewaren. In onze reservekopieën staat het daarna nog hooguit 90 dagen.',
          '**Bezwaar en beperken.** Tegen wat we doen op grond van gerechtvaardigd belang kun je bezwaar maken. Je kunt ons ook vragen om tijdelijk met iets te stoppen.',
        ],
        tekst: 'Voor alles wat je niet zelf kunt doen, mail je {email_privacy}, vanaf het adres dat bij je account hoort als je dat hebt. We antwoorden binnen een maand. Ben je het niet eens met hoe we met je gegevens omgaan, dan kun je een klacht indienen bij de Autoriteit Persoonsgegevens.',
      },
      {
        kop: '**Jonger dan {leeftijd_min}**',
        tekst: 'Dan mag je Onderwereld niet spelen. Merken we dat iemand jonger is, dan verwijderen we het account. Ben je tussen 12 en {leeftijd_min} en heb je toch een account? Dan mag je zelf vragen om je gegevens te zien of te laten verwijderen. Een ouder of voogd kan dat ook voor je vragen.',
      },
      {
        kop: '**Beveiliging**',
        tekst: 'Wachtwoorden en herstelcodes slaan we alleen versleuteld op, zodat ook wij ze niet kunnen lezen. Alle verbindingen lopen via https. Alleen de beheerder kan bij de database, met een wachtwoord en een tweede code. Gaat er toch iets mis met je gegevens, dan melden we dat bij de Autoriteit Persoonsgegevens, en ook bij jou als het jou kan raken.',
      },
      {
        kop: '**Als deze verklaring verandert**',
        tekst: 'Veranderen we iets belangrijks, dan zie je dat bovenaan deze pagina, op de nieuwspagina en de eerste keer dat je daarna inlogt.',
      },
    ],
  },
};
