'use strict';
// tekst-check: uitzondering-bestand beschrijving juridische pagina: een korte beschrijving mag (08 §6.1)
// tekst-check: uitzondering-bestand puntkomma lijsten van spelregels, privacy en voorwaarden (08 §5.3)
// 08-teksten / 13: Algemene voorwaarden `/voorwaarden` (concept)
// Bron: docs/revamp/ontwerp/08-teksten/13-voorwaarden.md (versie 2). De >-regels letterlijk; uitleg voor de bouwer als commentaar.
// Opmaak: **vet**, [Knop], [tekst](/pad), {plaatshouder} uit gedeeld/site/feiten.js. Uitleg in gedeeld/site/teksten.js.
module.exports = {
  kop: {
    blokken: [
      // **Concept.** Een jurist moet deze tekst nalopen voor de eerste betaling (besluit 10), vooral de artikelen over betalen,
      // bedenktijd, herroepen, maatregelen en aansprakelijkheid. Bron: specialist 08-website/06 (consumentenrecht), aangepast aan de
      // besluiten: per maand, een jaar voor tien maanden, een losse maand, een proefweek, betalen vanaf 18, een herroepknop naast de
      // opzegknop, herroepen binnen 14 dagen met geld terug naar rato. De voorwaarden zijn ook als pdf te downloaden
      // (`/voorwaarden.pdf`, gemaakt uit dezelfde tekst) en gaan mee met elke bevestigingsmail.
      {
        tekst: [
          'Dit is een concept. Een jurist loopt deze tekst na voor de eerste betaling.',
          '{jurist_voorwaarden}',
        ],
      },
    ],
  },
  voor_zoekmachines: {
    blokken: [
      {
        titel: 'Algemene voorwaarden · Onderwereld',
        beschrijving: 'De voorwaarden voor het spel en het lidmaatschap: betalen, opzeggen, herroepen en spelgeld.',
      },
    ],
  },
  tekst: {
    blokken: [
      {
        kop: '**Algemene voorwaarden van Onderwereld**',
        tekst: '*Versie {versie_voorwaarden}, geldig vanaf {datum_voorwaarden}*',
      },
      {
        kop: '**1. Wie we zijn**',
        tekst: 'Onderwereld is een spel van {bedrijf_naam}, {bedrijf_adres}, KvK {bedrijf_kvk}, btw {bedrijf_btw}. Je bereikt ons via het [contactformulier](/contact), per mail op {email_hulp} en per telefoon op {telefoon} ({belmomenten}). In deze voorwaarden zijn wij “we” en ben jij “je”.',
      },
      {
        kop: '**2. Wanneer deze voorwaarden gelden**',
        tekst: [
          '2.1 Deze voorwaarden gelden voor je account en voor elk lidmaatschap dat je bij ons koopt. De [spelregels](/spelregels) horen erbij.',
          '2.2 Je kunt ze lezen voor je een account maakt en voor je betaalt, en je kunt ze opslaan als pdf. Bij elke betaling sturen we ze mee.',
          '2.3 Willen we deze voorwaarden veranderen, dan mailen we leden minstens 30 dagen van tevoren. Ben je het er niet mee eens, dan kun je kosteloos opzeggen voordat de nieuwe versie ingaat.',
        ],
      },
      {
        kop: '**3. Het spel**',
        tekst: [
          '3.1 Onderwereld is een spel. De stad, de personen, de families en wat er gebeurt, zijn verzonnen.',
          '3.2 Het klikspel en seizoen 1 van het verhaal speel je gratis. Wat VIP en High roller verder krijgen, hoort bij een lidmaatschap.',
          '3.3 We werken het spel bij om het beter, eerlijker of veiliger te maken, om fouten te herstellen of omdat de wet het vraagt. Daarvoor betaal je nooit extra. Gaat er voor leden iets belangrijks op achteruit, dan staat in artikel 15 wat je kunt doen.',
        ],
      },
      {
        kop: '**4. Je account**',
        tekst: [
          '4.1 Je moet {leeftijd_min} jaar of ouder zijn om te spelen. Voor het casino in het spel en om te betalen moet je {leeftijd_casino} jaar of ouder zijn. Je vult daarvoor je geboortemaand en geboortejaar in. Die moeten kloppen.',
          '4.2 Je mag één account hebben. Het is van jou alleen: je mag het niet verkopen, ruilen of aan iemand anders geven.',
          '4.3 Je zorgt zelf dat niemand anders je wachtwoord of je herstelcode kent.',
        ],
      },
      {
        kop: '**5. Spelgeld**',
        tekst: [
          '5.1 Spelgeld, spullen, kleding, rangen en alles wat je in het spel krijgt, zijn geen eigendom en hebben geen waarde in geld. Je kunt ze niet omzetten in echt geld, ook niet in het casino.',
          '5.2 Je kunt spelgeld en spullen niet bij ons kopen. Je mag ze ook niet verkopen, kopen of ruilen voor echt geld, ook niet buiten het spel. Doe je dat of bied je het aan, dan mogen we je account sluiten (artikel 17).',
        ],
      },
      {
        kop: '**6. Wat je koopt**',
        tekst: [
          '6.1 Je kunt VIP of High roller op drie manieren nemen. Je kiest per maand tot je opzegt, één maand die vanzelf stopt, of een jaar.',
          '6.2 Wat je krijgt, staat op de pagina [Lidmaatschap](/lidmaatschap). De versie die gold toen je betaalde, sturen we mee in je bevestiging.',
          '6.3 Een lidmaatschap geeft tempo, gemak, extra inhoud en een hoger bedrag per gelukte klus en per uur werk. Het geeft nooit meer kans bij een klus, meer ervaring per klus of meer terug in het casino.',
          '6.4 Om te betalen moet je {leeftijd_betalen} jaar of ouder zijn en een bevestigd e-mailadres hebben.',
          '6.5 Eén keer per account kun je een week High roller proberen. Daarvoor geef je geen betaalgegevens op, en na de week stopt het vanzelf zonder dat er iets wordt afgeschreven.',
        ],
      },
      {
        kop: '**7. Prijs en betalen**',
        tekst: [
          '7.1 Alle prijzen zijn in euro’s en inclusief btw. Er komen geen andere kosten bij.',
          '7.2 Je betaalt vooraf, met {betaalmethoden} via {betaalprovider}.',
          '7.3 Neem je een lidmaatschap per maand, dan schrijven we daarna elke maand hetzelfde bedrag af. Dat gaat van de rekening of kaart waarmee je de eerste keer betaalde. Je krijgt uiterlijk {jurist_aankondig_dagen} dagen van tevoren bericht van elke afschrijving.',
          '7.4 Lukt een afschrijving niet, dan proberen we het nog één keer en krijg je een mail met een link om zelf te betalen. Je houdt je lidmaatschap nog {coulance_dagen} dagen. Daarna speel je gratis verder. We schakelen geen incassobureau in en rekenen geen kosten.',
          '7.5 Na elke betaling krijg je een betaalbewijs per mail.',
        ],
      },
      {
        kop: '**8. Looptijd en verlengen**',
        tekst: [
          '8.1 Een lidmaatschap per maand loopt elke maand door tot je opzegt. Je kunt altijd opzeggen, ook in de eerste maand.',
          '8.2 Een losse maand stopt vanzelf aan het eind van die maand. Daarna schrijven we niets af.',
          '8.3 Een jaar betaal je in één keer vooraf. Na dat jaar loopt je lidmaatschap per maand door, voor de prijs per maand, en kun je elke maand opzeggen. Een maand voor het eind van het jaar krijg je daarover een mail. Zeg je het jaar op, dan houd je alles tot het eind van dat jaar.',
        ],
      },
      {
        kop: '**9. Bedenktijd**',
        tekst: [
          '9.1 Na elke aankoop heb je {bedenktijd_dagen} dagen bedenktijd. Die begint op de dag dat je betaalt. Een verlenging van een lidmaatschap per maand heeft geen nieuwe bedenktijd.',
          '9.2 Je lidmaatschap begint meteen, omdat je daar bij het betalen om vraagt.',
        ],
      },
      {
        kop: '**10. Herroepen**',
        tekst: [
          '10.1 Herroepen doe je met de knop Aankoop herroepen. Die staat de hele bedenktijd naast de knop Opzeggen, op de site onder Mijn account en in het spel onder Jij, Lidmaatschap. Kun je niet inloggen, gebruik dan [herroepen](/herroepen) of het formulier onderaan deze voorwaarden.',
          '10.2 Je krijgt meteen een mail dat we je herroeping hebben ontvangen, met de datum en de tijd.',
          '10.3 Je lidmaatschap stopt op het moment dat je herroept. Binnen 14 dagen krijg je je geld terug, op dezelfde manier als je betaalde. We houden alleen het deel in voor de dagen dat je al lid was, naar rato van de prijs.',
        ],
      },
      {
        kop: '**11. Opzeggen**',
        tekst: [
          '11.1 Je zegt op in het spel onder Jij, Lidmaatschap, of op de site onder [Mijn account](/account). Dat zijn twee klikken. Lukt het niet, stuur ons dan een bericht via het contactformulier; dan geldt dat bericht als opzegging.',
          '11.2 Je houdt je lidmaatschap tot het eind van de periode die je al betaalde. Daarna schrijven we niets meer af. Liep er al een afschrijving voor de volgende periode, dan betalen we die terug.',
          '11.3 Je krijgt een mail met de datum waarop je lidmaatschap stopt. Tot die datum kun je je opzegging met één klik terugdraaien.',
          '11.4 Na het eind van je lidmaatschap houd je alles wat je in het spel hebt. Wat alleen voor leden is, kun je pas weer gebruiken als je opnieuw lid bent.',
        ],
      },
      {
        kop: '**12. Overstappen**',
        tekst: [
          '12.1 Van VIP naar High roller kan altijd en gaat meteen in. Je betaalt alleen het verschil voor de rest van de lopende periode. Ook daarvoor heb je {bedenktijd_dagen} dagen bedenktijd.',
          '12.2 Van High roller naar VIP gaat in vanaf de volgende periode.',
        ],
      },
      {
        kop: '**13. Een andere prijs**',
        tekst: [
          '13.1 Willen we de prijs veranderen, dan mailen we je minstens 30 dagen van tevoren. Tot dan betaal je de oude prijs.',
          '13.2 Wil je de nieuwe prijs niet betalen, dan kun je kosteloos opzeggen voordat die ingaat.',
          '13.3 In de eerste drie maanden van je lidmaatschap verhogen we je prijs niet.',
        ],
      },
      {
        kop: '**14. Als het spel niet werkt**',
        tekst: [
          '14.1 We doen ons best om het spel altijd te laten werken. Onderhoud zeggen we vooraf aan.',
          '14.2 Soms kun je door een storing bij ons het spel niet gebruiken. Duurt dat meer dan 12 uur aan één stuk of meer dan 24 uur in een maand, dan krijgen alle leden die tijd erbij. We ronden af op hele dagen. Wil je liever geld, stuur ons dan een bericht. Dan betalen we dat deel van de prijs terug.',
          '14.3 Verlies je door een fout van ons voortgang of spullen, dan zetten we die terug als dat kan.',
        ],
      },
      {
        kop: '**15. Grote veranderingen en opnieuw beginnen**',
        tekst: [
          '15.1 Soms moet het spel opnieuw beginnen, of verandert er iets waar leden voor betalen, zoals de wachttijden. Dat melden we minstens 30 dagen van tevoren, per mail en op de nieuwspagina.',
          '15.2 Gaat het voor jou meer dan een beetje achteruit, dan mag je binnen 30 dagen na die mail kosteloos stoppen. Je krijgt dan het deel van je lidmaatschap terug dat je nog niet gebruikte.',
          '15.3 Begint het spel opnieuw, dan blijven je account en je lidmaatschap bestaan. Je voortgang in het spel niet.',
        ],
      },
      {
        kop: '**16. Stoppen met Onderwereld**',
        tekst: 'Stoppen we met het spel, dan melden we dat minstens 30 dagen van tevoren. Het deel van je lidmaatschap dat je niet meer kunt gebruiken, betalen we terug.',
      },
      {
        kop: '**17. Maatregelen**',
        tekst: [
          '17.1 Houd je je niet aan deze voorwaarden of de spelregels, dan mogen we een maatregel nemen. We kunnen je waarschuwen, je stand terugzetten, je tijdelijk uitsluiten of je account sluiten. We kiezen een maatregel die past bij wat er gebeurde, en we zeggen je welke regel het was en wat we zagen.',
          '17.2 Soms sluiten we een account omdat iemand vals speelde, spelgeld of een account verhandelde of met andermans betaalgegevens betaalde. Dan stoppen de afschrijvingen meteen, en betalen we de lopende periode niet terug.',
          '17.3 Sluiten we je account om een andere reden, dan krijg je het deel terug dat je nog niet gebruikte, of de dagen erbij. Dat geldt ook als een maatregel na je bezwaar onterecht blijkt.',
          '17.4 Bezwaar maak je binnen 30 dagen via het contactformulier, met als onderwerp Ban of bezwaar. Je krijgt binnen 14 dagen antwoord.',
        ],
      },
      {
        kop: '**18. Je account verwijderen**',
        tekst: 'Verwijder je zelf je account, dan stopt je lidmaatschap meteen, zonder dat je geld terugkrijgt. Dat staat ook bij de knop. Valt dat binnen de bedenktijd, dan herroep je eerst, want dan krijg je wel geld terug.',
      },
      {
        kop: '**19. Aansprakelijkheid**',
        tekst: [
          '19.1 Spelgeld heeft geen waarde (artikel 5). Voor verlies van spelgeld betalen we dus geen echt geld.',
          '19.2 {jurist_aansprakelijkheid}',
          '19.3 Niets in deze voorwaarden neemt rechten weg die je als consument volgens de wet hebt.',
        ],
      },
      {
        kop: '**20. Klachten**',
        tekst: [
          '20.1 Een klacht stuur je via het [contactformulier](/contact) of naar {email_hulp}. Je krijgt binnen 14 dagen antwoord.',
          '20.2 Komen we er samen niet uit, dan kun je naar de rechter. {jurist_geschillen}',
        ],
      },
      {
        kop: '**21. Recht**',
        tekst: 'Op deze voorwaarden is Nederlands recht van toepassing. Woon je in een ander land, dan houd je de bescherming die het recht van dat land je geeft.',
      },
    ],
  },
  bijlage_modelformulier_voor_herroeping: {
    blokken: [
      // Het wettelijke modelformulier (bijlage I, deel B, van richtlijn 2011/83/EU, in de Nederlandse tekst van het Burgerlijk
      // Wetboek) komt hier letterlijk, met de gegevens uit artikel 1 ingevuld. Het staat in de u-vorm van de wet en is daarom
      // uitgezonderd van de controle (`uitzonderingen` in `site-check`). Erboven één zin in onze eigen toon:
      {
        kop: '**Formulier voor herroepen**',
        tekst: 'Je hebt dit formulier alleen nodig als je de knop Aankoop herroepen niet kunt of wilt gebruiken. Stuur het ingevuld naar het adres hieronder of per mail.',
      },
    ],
  },
};
