'use strict';
// tekst-check: uitzondering-bestand melding formuliermeldingen op de site, geen toast in het spel (08-teksten/15)
// 08-teksten / 15: registreren, inloggen, herstellen en Mijn account
// Bron: docs/revamp/ontwerp/08-teksten/15-account.md (versie 2). De >-regels letterlijk; uitleg voor de bouwer als commentaar.
// Opmaak: **vet**, [Knop], [tekst](/pad), {plaatshouder} uit gedeeld/site/feiten.js. Uitleg in gedeeld/site/teksten.js.
module.exports = {
  voor_zoekmachines: {
    blokken: [
      // Deze pagina’s staan op `noindex,follow` en niet in `robots.txt` (anders ziet Google de noindex niet).
      {
        titel: [
          'Gratis account maken · Onderwereld',
          'Inloggen · Onderwereld',
          'Wachtwoord vergeten · Onderwereld',
          'Mijn account · Onderwereld',
        ],
      },
    ],
  },
  registreren: {
    het_formulier: {
      blokken: [
        {
          tekst: 'Gratis · {leeftijd_min}+ · alleen spelgeld',
          kop: '**Maak je account**',
          lijst: [
            'Je begint als {rang_eerste} met {startgeld} spelgeld',
            'Je maakt je eigen personage',
            'Je speelt verder op elk apparaat',
          ],
        },
        // Als `>`-regels:
        {
          tekst: [
            'Gebruikersnaam',
            '{naam_min} tot {naam_max} tekens: letters, cijfers of _. Iedereen ziet deze naam.',
            'Wachtwoord',
            'Minstens {ww_min} tekens. Een zin van een paar woorden werkt prima.',
            'Wanneer ben je geboren?',
            'We gebruiken dit alleen om te bepalen wat je mag spelen. Je kunt het later niet zelf veranderen.',
            'Maand',
            'Kies een maand',
            'januari · februari · maart · april · mei · juni · juli · augustus · september · oktober · november · december',
            'Jaar',
          ],
          knop: [
            '[Verzin er een]',
            '[Toon] [Verberg]',
            '[Account aanmaken]',
          ],
        },
        // Onder de knop:
        {
          tekst: [
            'Door een account te maken ga je akkoord met de [voorwaarden](/voorwaarden). In de [privacyverklaring](/privacy) lees je wat we bewaren.',
            'Al een account? [Inloggen](/inloggen)',
          ],
        },
        // ([[JURIST: volstaat deze zin bij een gratis account, of is een vinkje nodig? Bij betalen komt er wel een vinkje.]])
        // Tijdens het typen van de naam (400 ms na de laatste toets, vanaf drie tekens):
        {
          tekst: [
            'Deze naam is nog vrij.',
            'Deze naam is al van iemand anders. Kies een van deze, of verzin zelf iets:',
            'We konden niet controleren of de naam vrij is. Dat doen we zo meteen alsnog.',
          ],
        },
        // Teller bij het wachtwoord tot de grens, daarna:
        {
          tekst: [
            'Nog {n} tekens',
            'Lang genoeg',
          ],
        },
        // Zie je hoofdletters terwijl je dat niet wilt:
        {
          tekst: 'Caps Lock staat aan.',
        },
        // Voor schermlezers, na een tik op Toon of Verberg:
        {
          tekst: [
            'Je wachtwoord is zichtbaar.',
            'Je wachtwoord is verborgen.',
          ],
        },
      ],
    },
    alle_meldingen_bij_registreren: {
      blokken: [
        {
          tekst: [
            'Vul een gebruikersnaam in.',
            'Te kort: minstens {naam_min} tekens.',
            'Te lang: hooguit {naam_max} tekens.',
            'Alleen letters, cijfers en _ mogen. Spaties ook niet.',
            'Deze naam kun je niet kiezen. Probeer een andere.',
            'Vul een wachtwoord in.',
            'Je wachtwoord moet minstens {ww_min} tekens hebben. Nog {n} te gaan.',
            'Je wachtwoord mag hooguit {ww_max} tekens hebben.',
            'Je wachtwoord mag je gebruikersnaam niet bevatten.',
            'Dit wachtwoord gebruiken heel veel mensen, dus het is makkelijk te raden. Kies een ander, bijvoorbeeld een zin van een paar woorden.',
            'Kies je geboortemaand.',
            'Vul je geboortejaar in.',
            'Vul het jaar in met vier cijfers.',
            'Controleer het jaar. Dit kan niet kloppen.',
            'We konden je account niet aanmaken. Laad de pagina opnieuw en probeer het nog eens.',
            'Je hebt het te vaak geprobeerd. Over {rem_tijd} kun je het opnieuw proberen.',
          ],
        },
      ],
    },
    gelukt_je_herstelcode: {
      blokken: [
        // Direct na het aanmaken, voor het spel opent. Dit scherm komt één keer; de knop "Ik heb hem bewaard" werkt meteen (geen vinkje,
        // geen wachttijd).
        {
          kop: [
            '**Welkom in de onderwereld**',
            '**Bewaar je herstelcode**',
          ],
          tekst: [
            'Vergeet je ooit je wachtwoord, dan kom je met deze code en je gebruikersnaam weer binnen. Je hebt geen e-mailadres opgegeven, dus zonder deze code kunnen we je dan niet helpen. Bewaar hem in je wachtwoordbeheerder of download hem als bestand.',
            '{herstelcode}',
            'Wij kunnen deze code niet terugzien. Een nieuwe maak je later onder Jij, Profiel en instellingen, Toegang.',
          ],
          knop: [
            '[Kopieer] [Download als bestand]',
            '[Ik heb hem bewaard]',
          ],
        },
        // Na Kopieer:
        {
          tekst: 'Gekopieerd',
        },
        // Inhoud van het bestand `onderwereld-herstelcode.txt`:
        {
          tekst: [
            'Herstelcode voor Onderwereld',
            'Gebruikersnaam: {naam}',
            'Herstelcode: {herstelcode}',
            'Gemaakt op {datum}',
            'Vergeet je je wachtwoord, ga dan naar {site}/wachtwoord-vergeten en vul deze code in. Maak je een nieuwe code, dan werkt deze niet meer.',
          ],
        },
      ],
    },
    te_jong: {
      blokken: [
        // In plaats van het formulier. Er komt niets in de database, alleen het cookie `ow_lft` voor 24 uur.
        {
          kop: '**Nog even geduld**',
          tekst: [
            'Onderwereld is voor spelers vanaf {leeftijd_min} jaar. Je kunt nog geen account maken.',
            'Klopt dit niet? [Neem contact op](/contact)',
          ],
          knop: '[Terug naar de startpagina]',
        },
      ],
    },
  },
  inloggen: {
    blokken: [
      {
        kop: '**Welkom terug**',
        tekst: [
          'Gebruikersnaam',
          'Wachtwoord',
          'Nog geen account? [Maak er gratis een](/registreren)',
        ],
        knop: [
          '[Toon]',
          '[Inloggen]',
        ],
        links: '[Wachtwoord vergeten?](/wachtwoord-vergeten) · [Gebruikersnaam vergeten?](/gebruikersnaam-vergeten)',
      },
    ],
    meldingen_bij_inloggen: {
      blokken: [
        {
          tekst: [
            'Vul je gebruikersnaam in.',
            'Vul je wachtwoord in.',
            'Deze combinatie van naam en wachtwoord kennen we niet. Let op hoofdletters.',
            'Je hebt het te vaak geprobeerd. Over {rem_tijd} kun je het opnieuw proberen.',
            'Dit account is gesloten. Regel {nr}: {regel_kort}. Denk je dat dit niet klopt? [Bezwaar maken]',
            'Je kunt weer spelen vanaf {datum} om {tijd} uur. Regel {nr}: {regel_kort}. [Bezwaar maken]',
            'Je account wordt op {datum} verwijderd. Wil je het toch houden? [Account houden]',
            'We krijgen geen verbinding met de server. Kijk of je internet het doet en probeer het opnieuw.',
            'Het spel is even niet bereikbaar. Probeer het over een paar minuten opnieuw.',
            'Er ging iets mis. Probeer het opnieuw. Blijft het misgaan, laat het ons dan weten.',
            'Welkom terug',
          ],
        },
        // Na de derde mislukte poging op rij, onder het wachtwoordveld:
        {
          tekst: 'Lukt het niet? Kijk of Caps Lock aanstaat, of [kies een nieuw wachtwoord met je herstelcode](/wachtwoord-vergeten).',
        },
      ],
    },
    meldingen_in_het_spel_over_je_sessie: {
      blokken: [
        {
          tekst: [
            'Je bent uitgelogd. Log opnieuw in om verder te spelen.',
            'Je speelt nu op een ander apparaat verder. Wil je hier spelen? [Hier verder spelen]',
          ],
        },
      ],
    },
  },
  wachtwoord_vergeten: {
    blokken: [
      {
        kop: '**Wachtwoord vergeten**',
      },
    ],
    met_je_herstelcode: {
      blokken: [
        {
          kop: '**Met je herstelcode**',
          tekst: [
            'Gebruikersnaam',
            'Herstelcode',
            'Streepjes, spaties en kleine letters maken niet uit.',
            'Nieuw wachtwoord',
          ],
          knop: [
            '[Toon]',
            '[Wachtwoord opslaan]',
          ],
        },
        // Gelukt:
        {
          kop: '**Je wachtwoord is veranderd**',
          tekst: [
            'Je bent op al je andere apparaten uitgelogd. Je oude herstelcode werkt niet meer. Hier is je nieuwe:',
            '{herstelcode}',
          ],
          knop: [
            '[Kopieer] [Download als bestand]',
            '[Inloggen]',
          ],
        },
        // Fout:
        {
          tekst: 'Deze combinatie van naam en herstelcode kennen we niet. Controleer de code. Streepjes en spaties maken niet uit.',
        },
        // De volgende keer dat de speler inlogt, staat er in het spel:
        {
          tekst: 'Je wachtwoord is veranderd met je herstelcode. Was jij dat niet? Maak dan meteen een nieuwe herstelcode en verander je wachtwoord.',
        },
      ],
    },
    met_je_e_mailadres: {
      blokken: [
        {
          kop: '**Met je e-mailadres**',
          tekst: [
            'Ben je lid of was je dat, dan staat er een e-mailadres bij je account. Daar sturen we een link naartoe.',
            'Gebruikersnaam of e-mailadres',
          ],
          knop: '[Stuur de link]',
        },
        // Na versturen staat er altijd dezelfde tekst, of er een adres bij hoort of niet. Zo kan niemand uitzoeken welke namen
        // bestaan.
        {
          tekst: 'Hoort er een bevestigd e-mailadres bij deze gegevens, dan staat er nu een link in je mailbox. Die werkt 30 minuten. Niets ontvangen? Kijk in je spammap, of gebruik je herstelcode.',
        },
      ],
    },
    geen_van_beide: {
      blokken: [
        {
          kop: '**Geen herstelcode en geen e-mailadres?**',
          tekst: 'Dan kunnen we niet nagaan of het account van jou is, en kunnen we je wachtwoord niet herstellen. Je kunt wel een nieuw account maken.',
        },
      ],
    },
  },
  nieuw_wachtwoord_via_de_link: {
    blokken: [
      {
        kop: '**Kies een nieuw wachtwoord**',
        tekst: [
          'Gebruikersnaam',
          'Nieuw wachtwoord',
        ],
        knop: [
          '[Toon]',
          '[Wachtwoord opslaan]',
        ],
      },
      {
        kop: '**Je wachtwoord is veranderd**',
        tekst: 'Je bent op al je apparaten uitgelogd. Log in met je nieuwe wachtwoord.',
        knop: '[Inloggen]',
      },
      {
        tekst: 'Deze link is verlopen of al gebruikt. [Vraag een nieuwe aan](/wachtwoord-vergeten)',
      },
    ],
  },
  gebruikersnaam_vergeten: {
    blokken: [
      {
        kop: '**Gebruikersnaam vergeten**',
        tekst: [
          'Ben je lid of was je dat, vul dan je e-mailadres in. We sturen je gebruikersnaam naar dat adres.',
          'E-mailadres',
        ],
        knop: '[Stuur mijn naam]',
      },
      {
        tekst: 'Hoort er een account bij dit adres, dan staat je gebruikersnaam nu in je mailbox.',
      },
      {
        tekst: 'Geen lid geweest? Dan staat er geen e-mailadres bij je account, en kunnen we je naam niet opzoeken. Misschien heeft je browser hem bewaard: begin met typen in het veld Gebruikersnaam bij het inloggen.',
      },
    ],
  },
  mijn_account: {
    blokken: [
      // Kleine pagina, alleen ingelogd (anders eerst inloggen met `?terug=/account`), `noindex`. Dezelfde onderdelen staan in het
      // spel onder Jij, Profiel en instellingen en onder Jij, Lidmaatschap.
      {
        kop: '**Mijn account**',
        tekst: 'Ingelogd als {naam}',
        knop: '[Uitloggen]',
      },
    ],
    lidmaatschap: {
      blokken: [
        // Zonder lidmaatschap:
        {
          kop: '**Lidmaatschap**',
          tekst: 'Je speelt gratis.',
          links: '[Bekijk het lidmaatschap](/lidmaatschap)',
        },
        // Met lidmaatschap:
        {
          kop: '**Lidmaatschap**',
          tekst: [
            'Je bent {lidnaam}, {soort_betaling}. Volgende afschrijving op {datum}, {prijs}.',
            'Herroepen kan tot en met {datum_herroepen}.',
          ],
          knop: '[Lidmaatschap opzeggen] [Aankoop herroepen]',
        },
        // Na opzeggen:
        {
          tekst: 'Je bent {lidnaam} tot {einddatum}. Daarna speel je gratis verder.',
          knop: '[Toch doorgaan]',
        },
      ],
    },
    toegang: {
      blokken: [
        {
          kop: '**Toegang**',
          knop: [
            '[Wachtwoord veranderen] [Nieuwe herstelcode maken]',
            '[E-mailadres veranderen]',
          ],
          tekst: 'E-mailadres: {email}',
        },
        // Zonder e-mailadres:
        {
          tekst: 'E-mailadres: geen. Dat vragen we pas als je lid wordt.',
          // zolang betalen uit staat (A2-8)
          uit: 'E-mailadres: geen. Dat heb je nu niet nodig.',
        },
        {
          kop: '**Wachtwoord veranderen**',
          tekst: [
            'Huidig wachtwoord',
            'Nieuw wachtwoord',
            'Log ook uit op mijn andere apparaten',
            'Je wachtwoord is veranderd.',
          ],
          knop: '[Wachtwoord opslaan]',
        },
        // Het vinkje "Log ook uit op mijn andere apparaten" staat uit; de speler kiest zelf (besluit 8).
        {
          kop: '**Nieuwe herstelcode maken**',
          tekst: [
            'Je oude code werkt daarna niet meer. Vul je wachtwoord in om verder te gaan.',
            'Wachtwoord',
          ],
          knop: '[Nieuwe code maken]',
        },
        {
          kop: '**Waar je bent ingelogd**',
          tekst: [
            '{apparaat}, laatst actief {wanneer}',
            'Dit apparaat',
          ],
          knop: [
            '[Uitloggen]',
            '[Overal uitloggen behalve hier]',
          ],
        },
      ],
    },
    mijn_gegevens: {
      blokken: [
        {
          kop: '**Mijn gegevens**',
          tekst: [
            'Download alles wat we van je hebben, in één bestand.',
            'Niet op de ranglijst',
            'Mijn profiel is voor iedereen te zien',
          ],
          knop: '[Mijn gegevens downloaden]',
        },
        {
          tekst: 'Je kunt drie keer per dag je gegevens downloaden. Morgen kan het weer.',
        },
      ],
    },
    account_verwijderen: {
      blokken: [
        {
          kop: '**Account verwijderen?**',
          tekst: [
            'Je account gaat meteen dicht. Na {verwijder_dagen} dagen zijn je account en je spelstand voorgoed weg. Log je in die tijd in, dan kun je het nog terugdraaien.',
            'Heb je een lidmaatschap, dan stopt dat meteen, zonder dat je geld terugkrijgt. Zit je nog in je bedenktijd, herroep dan eerst je aankoop.',
            'Vul je wachtwoord of je herstelcode in om te bevestigen.',
          ],
          knop: '[Account verwijderen] [Houden]',
        },
        {
          tekst: 'Je account is dicht. Op {datum} is alles weg. Tot die dag kun je inloggen om het terug te draaien.',
        },
      ],
    },
  },
  in_het_spel_het_casino_gaat_open: {
    blokken: [
      // Het casino gaat vanzelf open op de eerste dag van de maand na je achttiende verjaardag, als je rang {rang_casino} hebt. Er
      // is geen knop "Ik ben 18". Het eerste bezoek toont dit scherm (specialist 07-casino/07, tekst B):
      {
        kop: '**Het casino is voor {leeftijd_casino} jaar en ouder**',
        tekst: 'Je speelt met spelgeld. Dat heeft geen waarde: je kunt het niet kopen, niet laten uitbetalen en niet aan iemand anders geven. Een lidmaatschap verandert niets aan je kansen.',
        knop: '[Naar het casino] [Liever niet]',
      },
      // Bij "Liever niet":
      {
        tekst: 'Het casino blijft dicht. Je kunt het later openen onder Jij, Profiel en instellingen. De rest van het spel speel je gewoon.',
      },
    ],
  },
};
