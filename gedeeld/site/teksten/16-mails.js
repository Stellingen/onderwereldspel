'use strict';
// 08-teksten / 16: alle mails
// Bron: docs/revamp/ontwerp/08-teksten/16-mails.md (versie 2). De >-regels letterlijk; uitleg voor de bouwer als commentaar.
// Opmaak: **vet**, [Knop], [tekst](/pad), {plaatshouder} uit gedeeld/site/feiten.js. Uitleg in gedeeld/site/teksten.js.
module.exports = {
  kop: {
    blokken: [
      // Afzender `Onderwereld <[[EIGENAAR: e-mailadres hulp]]>`, nooit een noreply-adres: antwoorden komen bij de eigenaar. Platte
      // tekst plus eenvoudige HTML, zonder klik- of opentracking. We mailen alleen spelers met een e-mailadres, en dat zijn leden en
      // oud-leden (besluit 7). Onderaan elke mail:
      {
        tekst: 'Je krijgt deze mail omdat je een account hebt bij Onderwereld. {bedrijf_naam}, {bedrijf_adres}, KvK {bedrijf_kvk}.',
      },
    ],
  },
  e_mailadres_bevestigen: {
    blokken: [
      {
        tekst: [
          'Onderwerp: Bevestig je e-mailadres',
          'Hoi {naam},',
          'Klik op de link hieronder om dit e-mailadres aan je account te koppelen. Daarna ga je verder met betalen.',
          '{link}',
          'De link werkt 24 uur. Heb je hier niet om gevraagd? Dan kun je deze mail negeren.',
        ],
      },
    ],
  },
  wachtwoord_herstellen: {
    blokken: [
      {
        tekst: [
          'Onderwerp: Kies een nieuw wachtwoord',
          'Hoi {naam},',
          'Iemand vroeg om een nieuw wachtwoord voor je account. Was jij dat, kies dan hier een nieuw wachtwoord:',
          '{link}',
          'De link werkt 30 minuten. Was jij het niet, dan hoef je niets te doen. Je oude wachtwoord blijft werken.',
        ],
      },
    ],
  },
  je_gebruikersnaam: {
    blokken: [
      {
        tekst: [
          'Onderwerp: Je gebruikersnaam bij Onderwereld',
          'Hoi,',
          'Je vroeg om je gebruikersnaam. Die is: {naam}',
          'Wachtwoord ook vergeten? Ga dan naar {site}/wachtwoord-vergeten.',
        ],
      },
    ],
  },
  je_wachtwoord_is_veranderd: {
    blokken: [
      {
        tekst: [
          'Onderwerp: Je wachtwoord is veranderd',
          'Hoi {naam},',
          'Op {datum} om {tijd} uur is het wachtwoord van je account veranderd. Je bent op je andere apparaten uitgelogd.',
          'Was jij dit niet? Ga dan meteen naar {site}/wachtwoord-vergeten en gebruik je herstelcode, of antwoord op deze mail.',
        ],
      },
    ],
  },
  je_bent_lid: {
    blokken: [
      // Verplicht op een duurzame drager, uiterlijk voor het lidmaatschap ingaat. Met de voorwaarden als pdf en het betaalbewijs.
      {
        tekst: [
          'Onderwerp: Je bent nu {lidnaam}',
          'Hoi {naam},',
          'Bedankt. Je lidmaatschap {lidnaam} is ingegaan op {datum} om {tijd} uur.',
          'Wat je kocht: {lidnaam}, {soort_betaling}. Je betaalde {bedrag}, inclusief {btw} btw. Bewijsnummer: {bewijsnummer}.',
          '{zin_verlengen}',
          'Je vroeg om meteen te beginnen. Bedenk je je, dan kun je tot en met {datum_herroepen} je aankoop herroepen. Je krijgt dan je geld terug, min de dagen dat je lid was. Dat doe je met de knop Aankoop herroepen op {site}/account of in het spel onder Jij, Lidmaatschap. Het formulier voor herroepen zit ook bij deze mail.',
          'Opzeggen doe je op dezelfde plek, met twee klikken. Je houdt dan alles tot het eind van de periode die je al betaalde.',
          'De voorwaarden waaronder je lid bent, zitten als pdf bij deze mail.',
        ],
      },
      // `{zin_verlengen}` is een van drie zinnen:
      {
        tekst: [
          'Je volgende afschrijving is op {volgende_datum}, voor {prijs}. Daarna elke maand, tot je opzegt.',
          'Dit is één maand. Op {einddatum} stopt het vanzelf, en we schrijven niets af.',
          'Je jaar loopt tot {einddatum}. Daarna loopt het per maand door voor {prijs} per maand, tot je opzegt. Een maand van tevoren krijg je een mail.',
        ],
      },
    ],
  },
  aankondiging_van_een_afschrijving: {
    blokken: [
      {
        tekst: [
          'Onderwerp: Op {datum} schrijven we {prijs} af',
          'Hoi {naam},',
          'Op {datum} schrijven we {prijs} af voor een nieuwe maand {lidnaam}. Je hoeft niets te doen.',
          'Wil je niet verder, zeg dan voor die dag op via {site}/account.',
        ],
      },
    ],
  },
  je_jaar_loopt_af: {
    blokken: [
      {
        tekst: [
          'Onderwerp: Je jaar {lidnaam} loopt op {einddatum} af',
          'Hoi {naam},',
          'Op {einddatum} is je jaar {lidnaam} voorbij. Daarna loopt je lidmaatschap per maand door, voor {prijs} per maand. Je kunt dan elke maand opzeggen.',
          'Wil je niet verder, zeg dan voor {einddatum} op via {site}/account.',
        ],
      },
    ],
  },
  betaling_mislukt: {
    blokken: [
      {
        tekst: [
          'Onderwerp: Je betaling is niet gelukt',
          'Hoi {naam},',
          'We konden {prijs} voor je lidmaatschap niet afschrijven. Je houdt je lidmaatschap nog {coulance_dagen} dagen. Betaal je in die tijd, dan merk je er niets van:',
          '{link}',
          'Daarna speel je gratis verder. Je voortgang blijft bewaard, en we rekenen geen kosten.',
        ],
      },
    ],
  },
  opzegging_bevestigd: {
    blokken: [
      {
        tekst: [
          'Onderwerp: Je hebt opgezegd',
          'Hoi {naam},',
          'Je hebt op {datum} om {tijd} uur opgezegd. Je lidmaatschap {lidnaam} stopt op {einddatum}. Tot die dag kun je alles blijven gebruiken, en we schrijven niets meer af.',
          '{zin_terugbetaling}',
          'Van gedachten veranderd? Tot {einddatum} zet je het met één klik weer aan: {link}',
        ],
      },
      // `{zin_terugbetaling}` alleen als er al een afschrijving liep:
      {
        tekst: 'Er liep al een afschrijving van {prijs} voor de volgende maand. Die betalen we binnen 14 dagen terug.',
      },
    ],
  },
  herroeping_ontvangen: {
    blokken: [
      {
        tekst: [
          'Onderwerp: We hebben je herroeping ontvangen',
          'Hoi {naam},',
          'Op {datum} om {tijd} uur heb je je aankoop van {lidnaam} van {datum_aankoop} herroepen (bewijsnummer {bewijsnummer}). Je lidmaatschap is gestopt.',
          'Je was {dagen_lid} dagen lid. Daarvoor houden we {ingehouden} in. Je krijgt {terug_bedrag} terug op de rekening of kaart waarmee je betaalde, uiterlijk op {datum_terug}.',
        ],
      },
    ],
  },
  andere_prijs: {
    blokken: [
      {
        tekst: [
          'Onderwerp: Je lidmaatschap kost vanaf {datum} {nieuwe_prijs}',
          'Hoi {naam},',
          'Vanaf {datum} kost {lidnaam} {nieuwe_prijs} per maand in plaats van {prijs}. Tot die dag betaal je de oude prijs.',
          'Wil je de nieuwe prijs niet betalen, zeg dan voor {datum} op via {site}/account. Dat kost niets.',
        ],
      },
    ],
  },
  account_wordt_verwijderd: {
    blokken: [
      {
        tekst: [
          'Onderwerp: Je account gaat dicht',
          'Hoi {naam},',
          'Zoals je vroeg, is je account dicht. Op {datum} verwijderen we je account en je spelstand voorgoed. Betaalgegevens die we volgens de wet moeten bewaren, houden we nog {fiscaal_jaren} jaar, zonder koppeling aan je account. Daarna verwijderen we ook die.',
          'Was jij dit niet, of wil je toch blijven? Log dan voor {datum} in. Dan draai je het terug.',
        ],
      },
    ],
  },
  maatregel_tegen_je_account: {
    blokken: [
      // De tekst staat in `10-contact.md` (de meldknop). Onderwerp:
      {
        tekst: 'Onderwerp: Een maatregel tegen je account bij Onderwereld',
      },
    ],
  },
  het_spel_begint_opnieuw: {
    blokken: [
      {
        tekst: [
          'Onderwerp: Op {datum} begint Onderwereld opnieuw',
          'Hoi {naam},',
          'Op {datum} begint het spel opnieuw. Je account en je lidmaatschap blijven bestaan, maar je voortgang in het spel niet. Waarom we dit doen, lees je op {site}/nieuws/{slug}.',
          'Wil je daarom stoppen, dan kan dat tot {datum_stoppen} zonder kosten. Je krijgt dan het deel van je lidmaatschap terug dat je nog niet hebt gebruikt. Stuur ons daarvoor een bericht via {site}/contact, of antwoord op deze mail.',
        ],
      },
    ],
  },
};
