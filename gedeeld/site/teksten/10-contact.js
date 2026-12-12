'use strict';
// 08-teksten / 10: Contact `/contact` en de meldknop in het spel
// Bron: docs/revamp/ontwerp/08-teksten/10-contact.md (versie 2). De >-regels letterlijk; uitleg voor de bouwer als commentaar.
// Opmaak: **vet**, [Knop], [tekst](/pad), {plaatshouder} uit gedeeld/site/feiten.js. Uitleg in gedeeld/site/teksten.js.
module.exports = {
  voor_zoekmachines: {
    blokken: [
      {
        titel: 'Contact · Onderwereld',
        beschrijving: 'Stel je vraag, meld een fout of meld een speler via het formulier. We antwoorden binnen {reactietijd}, meestal eerder, en je krijgt een nummer.',
      },
    ],
  },
  kop: {
    blokken: [
      {
        kop: '**Contact**',
        tekst: [
          'Stuur ons een bericht. We antwoorden binnen {reactietijd}, meestal eerder, en je krijgt een nummer.',
          'Werkt het spel voor niemand? Kijk dan op de [statuspagina]({status_url}).',
        ],
      },
    ],
  },
  waar_gaat_het_over: {
    blokken: [
      {
        kop: '**Waar gaat het over?**',
        knop: [
          '[Inloggen lukt niet]',
          '[Iets werkt niet]',
          '[Geld of voortgang kwijt]',
          '[Lidmaatschap of betaling]',
          '[Een speler melden]',
          '[Ban of bezwaar]',
          '[Privacy en mijn gegevens]',
          '[Vraag of idee]',
        ],
      },
      // Bij Lidmaatschap of betaling staat bovenaan, nog voor het formulier:
      {
        tekst: [
          'Wil je opzeggen? Dat doe je zelf in twee klikken. [Lidmaatschap opzeggen](/account#lidmaatschap)',
          'Spijt van een aankoop van minder dan {bedenktijd_dagen} dagen geleden? [Aankoop herroepen](/herroepen)',
        ],
      },
      // Bij Een speler melden:
      {
        tekst: 'Sneller: tik in het spel op de naam van de speler en kies Melden. Dan sturen we zelf mee waar en wanneer je het zag.',
      },
    ],
  },
  misschien_staat_het_hier_al: {
    blokken: [
      {
        kop: '**Misschien staat het hier al**',
      },
    ],
  },
  formulier: {
    blokken: [
      // Het vinkje staat altijd uit (besluit 8: niets voorgeselecteerd). Bij Iets werkt niet en Geld of voortgang kwijt staat er
      // onder het vinkje één regel extra:
      {
        tekst: 'Zonder deze gegevens duurt het meestal langer, omdat we je dan eerst moeten vragen op welk apparaat het gebeurde.',
      },
      // Teksten van de velden, als `>`-regels:
      {
        tekst: [
          'E-mailadres',
          'Hier sturen we ons antwoord naartoe.',
          'Je bericht',
          'Vertel wat er gebeurde en wanneer.',
          'Stuur technische gegevens mee, dan kunnen we het sneller oplossen.',
        ],
        knop: [
          '[Wat sturen we mee?]',
          '[Versturen]',
        ],
      },
      // Ingelogd met een bekend e-mailadres staat er in plaats van het e-mailveld:
      {
        tekst: 'We antwoorden naar {email_gemaskeerd}. [Ander adres]',
      },
      // Extra velden per onderwerp:
      {
        kop: '**Inloggen lukt niet**',
        tekst: [
          'Gebruikersnaam',
          'Ben je lid of was je dat?',
        ],
        knop: '[Ja] [Nee]',
      },
      // Hier mag "Ja" en "Nee" wel, want het is een antwoord op een vraag in een formulier, geen knop die iets doet.
      {
        kop: '**Geld of voortgang kwijt**',
        tekst: 'Wat ben je kwijt, en wanneer ongeveer?',
      },
      {
        kop: '**Een speler melden**',
        tekst: [
          'Naam van de speler',
          'Waarom meld je deze speler?',
        ],
      },
      // (De redenen zijn dezelfde als bij de meldknop, hieronder.)
      {
        kop: '**Ban of bezwaar**',
        tekst: 'Waarom klopt het volgens jou niet?',
      },
      {
        kop: '**Privacy en mijn gegevens**',
        tekst: [
          'Wat wil je?',
          'Mijn gegevens zien · Mijn account laten verwijderen · Mijn geboortedatum laten verbeteren · Iets anders',
        ],
      },
      // Uitklapper "Wat sturen we mee?" laat de echte waarden van dit apparaat zien:
      {
        tekst: 'We sturen je gebruikersnaam en je lidmaatschap mee, en de versie van het spel. Verder je browser, je systeem, je schermgrootte, de pagina waar je vandaan kwam en de laatste foutcodes. Nooit je wachtwoord, je IP-adres of je hele spelstand.',
      },
    ],
    na_versturen: {
      blokken: [
        {
          kop: '**Je bericht is binnen**',
          tekst: 'Je nummer is **H-{nr}**. Je krijgt antwoord op {email_gemaskeerd}, binnen {reactietijd}. Stuur je er later nog iets over, noem dan dit nummer.',
        },
      ],
    },
    fouten_bij_versturen: {
      blokken: [
        {
          tekst: [
            'Kies waar het over gaat.',
            'Je hebt het afgelopen uur al drie berichten gestuurd. Over {rem_tijd} kun je er weer een sturen.',
            'Versturen lukt nu niet. Mail ons op {email_hulp}, dan komt het ook aan.',
          ],
        },
      ],
    },
  },
  liever_mailen_of_bellen_en_wie_we_zijn: {
    blokken: [
      {
        kop: '**Liever mailen?**',
        tekst: '{email_hulp}',
      },
      {
        kop: '**Bellen**',
        tekst: '{telefoon}, op {belmomenten}. Voor vragen over het spel zelf helpt een bericht sneller, want dan kunnen we eerst in je account kijken.',
      },
      {
        kop: '**Wie maakt Onderwereld?**',
        tekst: [
          'Onderwereld wordt gemaakt door {bedrijf_naam} in {bedrijf_plaats}.',
          '{bedrijf_adres}',
          'KvK {bedrijf_kvk} · btw {bedrijf_btw}',
        ],
      },
      {
        kop: '**Contactpunt voor diensten en overheden**',
        tekst: 'Voor meldingen over de inhoud van het spel, ook van overheden, gebruik je hetzelfde adres: {email_hulp}. We lezen en schrijven Nederlands en Engels.',
      },
      // Als de eigenaar minder bereikbaar is (`trager_tot`), bovenaan de pagina en in de bevestiging:
      {
        tekst: 'We zijn tot {datum} minder bereikbaar. Je krijgt uiterlijk {datum_antwoord} antwoord.',
      },
    ],
  },
  bevestigingsmail_van_het_formulier: {
    blokken: [
      // Zonder de tekst van het bericht, zodat het formulier niet gebruikt kan worden om andermans adres te mailen.
      {
        tekst: [
          'Onderwerp: We hebben je bericht ontvangen (H-{nr})',
          'Hoi,',
          'Dit is een automatische bevestiging. We lezen je bericht zelf en antwoorden binnen {reactietijd}. Veel antwoorden staan al op {site}/hulp.',
          'Stuur je er nog iets over, antwoord dan op deze mail. Dan blijft alles bij elkaar.',
        ],
      },
    ],
  },
  de_meldknop_in_het_spel: {
    blokken: [
      // Op het profiel van een andere speler, in de ranglijst en in de ledenlijst van een familie: menu "Meer" met
      {
        knop: '[Melden]',
      },
      // Het meldblad:
      {
        kop: '**Waarom meld je {naam}?**',
        tekst: [
          'Grove of kwetsende naam',
          'Persoonlijke gegevens van iemand',
          'Reclame of handel in spelgeld of accounts',
          'Doet zich voor als iemand van Onderwereld',
          'Meerdere accounts',
          'Valsspelen of een programma dat voor hem speelt',
          'Iets strafbaars, zoals een bedreiging',
          'Wat zag je? (mag leeg blijven)',
        ],
        knop: '[Melding versturen] [Annuleren]',
      },
      // Na versturen:
      {
        tekst: 'Bedankt. We kijken ernaar en laten je weten of we iets hebben gedaan.',
      },
      // Rem: tien meldingen per dag, één per gemelde speler per 24 uur.
      {
        tekst: [
          'Je hebt deze speler vandaag al gemeld. We kijken ernaar.',
          'Je hebt vandaag al tien meldingen gedaan. Morgen kun je weer melden.',
        ],
      },
      // Antwoord aan de melder, in het spel:
      {
        tekst: [
          'We hebben je melding over {naam} bekeken en ingegrepen.',
          'We hebben je melding over {naam} bekeken en niets gevonden dat tegen de spelregels ingaat.',
        ],
      },
      // Bericht aan de speler bij elke maatregel, in het spel en per mail als er een adres is (DSA art. 17: altijd met reden):
      {
        kop: [
          '**Je account is gesloten.**',
          '**Je account is tot {datum} {tijd} uur uitgesloten.**',
          '**Je hebt een waarschuwing gekregen.**',
          '**We hebben je naam veranderd.**',
        ],
        tekst: [
          'Regel {nr}: {regel_kort}. Wat we zagen: {feiten}.',
          'Dit hebben we zelf bekeken.',
          'Dit ging automatisch. We kijken het binnen {reactietijd} zelf na.',
          'Klopt het niet? [Bezwaar maken], tot {datum_bezwaar}.',
        ],
      },
      // Bij een veranderde naam:
      {
        tekst: [
          'Je naam ging in tegen regel 1 van de spelregels. Kies een nieuwe naam om verder te spelen.',
          'Nieuwe naam',
        ],
        knop: '[Opslaan]',
      },
    ],
  },
};
