'use strict';
// 08-teksten / 08: tab Lidmaatschap `/lidmaatschap`, afrekenen, opzeggen en herroepen
// Bron: docs/revamp/ontwerp/08-teksten/08-lidmaatschap.md (versie 2). De >-regels letterlijk; uitleg voor de bouwer als commentaar.
// Opmaak: **vet**, [Knop], [tekst](/pad), {plaatshouder} uit gedeeld/site/feiten.js. Uitleg in gedeeld/site/teksten.js.
module.exports = {
  voor_zoekmachines: {
    blokken: [
      {
        titel: 'Gratis, VIP of High roller · Onderwereld',
        beschrijving: 'Het klikspel is gratis. VIP kost {prijs_vip} en High roller {prijs_hr} per maand. Zie wat je krijgt, hoe je betaalt en hoe je opzegt of herroept.',
      },
      {
        alt: 'Drie bekers van klein naar groot op een donkere bar, de grootste in goud.',
      },
    ],
  },
  kop: {
    blokken: [
      {
        kop: '**Kies je maat**',
        tekst: 'Het klikspel is gratis. Met VIP ({lijn_vip}) of High roller ({lijn_hr}) ga je wat sneller. Opzeggen kan altijd.',
      },
    ],
  },
  menustrook: {
    blokken: [
      {
        tekst: [
          'S · Gratis · {prijs_gratis}',
          'M · VIP · {prijs_vip}',
          'L · High roller · {prijs_hr}',
        ],
      },
    ],
  },
  schakelaar: {
    blokken: [
      {
        tekst: 'Per maand · Per jaar ({jaar_gratis_maanden} maanden gratis)',
      },
    ],
  },
  drie_kaarten: {
    blokken: [
      {
        kop: [
          '**Gratis** · S',
          '**{prijs_gratis}**',
        ],
        tekst: 'Het hele klikspel en seizoen 1 van het verhaal.',
        lijst: [
          'Alle {aantal_klussen} klussen, {aantal_rangen} rangen en {aantal_families} families',
          'Het casino met spelgeld, vanaf {leeftijd_casino}',
          'Seizoen 1 van De Bezorger',
          '{energie_uur_gratis} energie per uur',
          'Een week High roller om te proberen',
        ],
        knop: '[Speel gratis]',
      },
      // Ingelogd zonder lidmaatschap staat er geen knop maar een label:
      {
        tekst: 'Dit heb je nu',
      },
      {
        kop: '**VIP** · M',
        tekst: [
          '**{prijs_vip}** per maand',
          '{lijn_vip}: wat sneller door het spel.',
        ],
        lijst: [
          'Geld per klus en loon per uur {lijn_vip_plus} hoger',
          '{energie_uur_vip} energie per uur',
          'Wachttijden {wacht_vip_korter} korter',
          'Zwart geld vanzelf in je kluis',
          'VIP bij je naam',
        ],
        knop: '[Word VIP]',
      },
      {
        kop: '**High roller** · L · Alles erin',
        tekst: [
          '**{prijs_hr}** per maand',
          '{lijn_hr}: alles van VIP, en nog wat sneller.',
          'Voor {prijs_verschil} per maand meer dan VIP.',
        ],
        lijst: [
          'Geld per klus en loon per uur {lijn_hr_plus} hoger',
          '{energie_uur_hr} energie per uur',
          'Wachttijden {wacht_hr_korter} korter',
          'Zwart geld vanzelf in je kluis',
          'High roller bij je naam',
        ],
        knop: '[Word High roller]',
      },
      // Elke regel op de L-kaart staat op dezelfde plek als op de M-kaart, met een hoger getal. Zo zie je het verschil zonder te lezen.
      // Bij "Per jaar":
      {
        tekst: [
          '**{prijs_vip_jaar}** per jaar',
          'Dat is {prijs_vip_jaar_maand} per maand.',
        ],
      },
      {
        tekst: [
          '**{prijs_hr_jaar}** per jaar',
          'Dat is {prijs_hr_jaar_maand} per maand. Voor {prijs_verschil_jaar} per jaar meer dan VIP.',
        ],
      },
      // Labels voor wie al lid is:
      {
        tekst: [
          'Dit heb je nu, tot {einddatum}',
          'Je betaalt nu {bijbetalen} bij voor de rest van deze periode.',
        ],
        knop: '[Stap over naar High roller]',
      },
    ],
  },
  regel_onder_de_kaarten: {
    blokken: [
      {
        tekst: [
          'Gratis speelt op {lijn_gratis}, VIP op {lijn_vip}, High roller op {lijn_hr}: zoveel geld per klus en loon per uur. Je kans en je ervaring per klus zijn voor iedereen gelijk. High roller kost {prijs_verschil} per maand meer dan VIP.',
          'Liever geen abonnement? Kies bij het betalen voor één maand. Die stopt vanzelf.',
        ],
      },
    ],
  },
  drie_geruststellingen: {
    blokken: [
      {
        tekst: [
          '**Opzeggen kan altijd.** Op de site of in het spel, met twee klikken.',
          '**Kansen zijn niet te koop.** Je kans en je ervaring per klus zijn voor iedereen gelijk. In het casino zijn de kansen en de uitbetaling ook gelijk.',
          '**Spelgeld blijft spelgeld.** Je kunt het niet kopen en niet laten uitbetalen.',
        ],
      },
    ],
  },
  proefweek: {
    blokken: [
      // Alleen zichtbaar voor wie nog geen proefweek had en geen lid is of was.
      {
        kop: '**Probeer High roller een week**',
        tekst: 'Gratis en zonder betaalgegevens. Na die week speel je gratis verder, tenzij je zelf lid wordt.',
        knop: '[Start je proefweek]',
      },
      // Uitgelogd of onder de rang:
      {
        tekst: 'Vanaf rang {rang_proef} kun je een week High roller proberen.',
        knop: '[Speel gratis]',
      },
      {
        kop: '**Een week High roller**',
        tekst: 'Je krijgt {proef_dagen} dagen alles van High roller. Het kost niets en je geeft geen betaalgegevens op. Na de week speel je gratis verder.',
        knop: '[Start je proefweek] [Niet nu]',
      },
      // Aan het eind, als gewone melding in het spel (geen mail, geen aftellen):
      {
        tekst: 'Je proefweek is voorbij. Je speelt weer gratis verder, met alles wat je in die week hebt verdiend.',
        knop: '[Bekijk het lidmaatschap]',
      },
    ],
  },
  alles_naast_elkaar: {
    blokken: [
      // Een echte tabel met onderschrift. Vier kolommen, op 390 px: wat 136 px, de drie maten elk 74 px. Waarden hooguit zes tekens,
      // "ja" als vinkje met `aria-label="ja"`, "nee" voluit. De kolom High roller licht getint; waar High roller meer heeft dan VIP,
      // staat de waarde vet. Groepskoppen als volle rij. De koprij plakt bij scrollen, met naam, prijs en een kleine knop per kolom.
      // De test van ontwerp 08 §12 faalt als een rij uit `LID` hier ontbreekt of andersom.
      {
        kop: '**Alles naast elkaar**',
        tekst: 'Onderschrift: Wat Gratis, VIP en High roller krijgen. Alles wat hier niet staat, is voor iedereen gelijk.',
      },
      {
        tabel: [
          ['', 'Gratis', 'VIP', 'High roller'],
          ['Prijs per maand', '{prijs_gratis}', '{prijs_vip}', '{prijs_hr}'],
          ['**Klikspel**', '', '', ''],
          ['Klussen, rangen en families', 'ja', 'ja', 'ja'],
          ['Verhaal De Bezorger, seizoen 1', 'ja', 'ja', 'ja'],
          ['Casino met spelgeld, vanaf {leeftijd_casino}', 'ja', 'ja', 'ja'],
          ['Tempo', '{lijn_gratis}', '{lijn_vip}', '{lijn_hr}'],
          ['Energie per uur', '{energie_uur_gratis}', '{energie_uur_vip}', '{energie_uur_hr}'],
          ['Wachttijden', '{wacht_gratis}', '{wacht_vip}', '{wacht_hr}'],
          ['Geld per klus en loon per uur', '{lijn_gratis}', '{lijn_vip}', '{lijn_hr}'],
          ['Trainingen tegelijk', '{training_gratis}', '{training_vip}', '{training_hr}'],
          ['Trainingen in de wachtrij', '{wachtrij_gratis}', '{wachtrij_vip}', '{wachtrij_hr}'],
          ['Baantjes tegelijk', '{baantjes_gratis}', '{baantjes_vip}', '{baantjes_hr}'],
          ['Kas van je zaken vol na', '{kas_vol_gratis}', '{kas_vol_vip}', '{kas_vol_hr}'],
          ['Zwart geld vanzelf in je kluis', 'nee', 'ja', 'ja'],
          ['Outfits bewaren', '{outfits_gratis}', '{outfits_vip}', '{outfits_hr}'],
          ['Geldstromen terugkijken', '{geldstromen_gratis}', '{geldstromen_vip}', '{geldstromen_hr}'],
          ['Koersen terugkijken', '{koersen_gratis}', '{koersen_vip}', '{koersen_hr}'],
          ['Dagdoelen ruilen per dag', '{dagdoelen_ruilen_gratis}', '{dagdoelen_ruilen_vip}', '{dagdoelen_ruilen_hr}'],
          ['Hoogste inzet in het casino', '{casino_limiet_gratis}', '{casino_limiet_vip}', '{casino_limiet_hr}'],
          ['Label bij je naam', 'nee', 'VIP', 'High roller'],
        ],
      },
    ],
  },
  // De Pixelstad is dicht (besluit eigenaar 12 dec): geen voordeel in kaart of tabel, alleen wanneer hij opent.
  pixelstad: {
    blokken: [
      {
        tekst: 'De Pixelstad opent op {stad_opent}.',
      },
    ],
  },
  // Zolang betalen uit staat (OW_BETAAL=uit, fase 0): prijzen en voordelen wel, geen belofte over afrekenen of opzeggen.
  betalen_uit: {
    blokken: [
      {
        titel: 'Gratis, VIP of High roller · Onderwereld',
        beschrijving: 'Het klikspel is gratis. VIP kost {prijs_vip} en High roller {prijs_hr} per maand. Zie wat je met elk lidmaatschap krijgt. Lid worden kan binnenkort.',
        alt: 'Drie bekers van klein naar groot op een donkere bar, de grootste in goud.',
      },
      {
        kop: '**Kies je maat**',
        tekst: 'Het klikspel is gratis. Met VIP of High roller ga je sneller.',
      },
      {
        tekst: 'Lid worden kan binnenkort.',
      },
      {
        tekst: '**Gratis blijft gratis.** Het hele klikspel en seizoen 1 van het verhaal kosten niets.',
      },
      {
        tekst: 'Gratis en zonder betaalgegevens. Na die week speel je gratis verder.',
      },
    ],
  },
  gelijk_voor_iedereen: {
    blokken: [
      {
        kop: '**Gelijk voor iedereen**',
        tekst: 'Een paar dingen zijn voor iedereen gelijk, en die kun je niet kopen. Je kans bij een klus en de ervaring per klus zijn gelijk, en wat het casino uitbetaalt ook. Een lid krijgt wel meer geld per gelukte klus. Hetzelfde geldt voor de rente op de bank, de prijzen in de winkel en voor hoeveel zaken en panden je mag hebben. Er is één ranglijst voor iedereen. Betalen maakt je wat sneller, niet beter.',
      },
    ],
  },
  vijf_blokken: {
    blokken: [
      {
        kop: '**Betalen**',
        tekst: 'Je betaalt met {betaalmethoden}. Prijzen zijn inclusief btw, en er komt niets bij. Om te betalen heb je een e-mailadres nodig. Daar sturen we je bevestiging en je betaalbewijs naartoe. Betalen kan vanaf {leeftijd_betalen} jaar.',
      },
      {
        kop: '**Opzeggen**',
        tekst: 'Je zegt op in het spel onder Jij, Lidmaatschap, of op de site onder [Mijn account](/account). Dat zijn twee klikken. Je houdt alles tot het eind van de periode die je al hebt betaald, en daarna schrijven we niets meer af. Je krijgt een mail met de dag waarop het stopt.',
      },
      {
        kop: '**Bedenktijd en herroepen**',
        tekst: 'Je lidmaatschap begint meteen. Bedenk je je binnen {bedenktijd_dagen} dagen, dan herroep je de aankoop met de knop Aankoop herroepen. Die staat naast de knop Opzeggen. Je krijgt je geld terug, min de dagen dat je al lid was. Dat geldt voor elke nieuwe aankoop, ook voor een jaar. Een gewone verlenging heeft geen nieuwe bedenktijd.',
      },
      {
        kop: '**Overstappen**',
        tekst: 'Van VIP naar High roller kan altijd, en het gaat meteen in. Je betaalt dan alleen het verschil voor de rest van je periode. Terug naar VIP gaat in vanaf de volgende periode.',
      },
      {
        kop: '**Als je lidmaatschap afloopt**',
        tekst: [
          'Alles wat je hebt verdiend, blijft van jou: je geld, je rang, je zaken en je kleding, ook die van High roller. Kom je terug, dan ga je verder waar je was.',
          '{zin_na_afloop}',
        ],
      },
      // Na een jaar (bij de jaarprijs, onder het blok Betalen):
      {
        tekst: 'Na een jaar loopt je lidmaatschap per maand door, voor de prijs per maand, en kun je elke maand opzeggen. Een maand van tevoren krijg je daarover een mail.',
      },
    ],
  },
  vragen: {
    blokken: [
      // Zes vragen uit `hulp-data.js` met dezelfde tekst als op `/hulp`: `winnen-betalen`, `casino-meer-terug`, `opzeggen-spullen`,
      // `herroepen`, `cadeau`, `opnieuw-beginnen`. Daaronder:
      {
        links: '[Alle vragen over betalen](/hulp#lidmaatschap)',
      },
    ],
  },
  afrekenen: {
    te_jong: {
      blokken: [
        {
          kop: '**Betalen kan vanaf {leeftijd_betalen} jaar**',
          tekst: 'Volgens je account ben je nog geen {leeftijd_betalen}. Je kunt wel gratis verder spelen, en vanaf rang {rang_proef} kun je een week High roller proberen.',
          knop: '[Terug]',
        },
      ],
    },
    e_mailadres: {
      blokken: [
        {
          kop: '**Je e-mailadres**',
          tekst: [
            'Hier sturen we je bevestiging, je betaalbewijs en de voorwaarden naartoe. Ben je je wachtwoord ooit kwijt, dan kun je het ook via dit adres herstellen. We sturen geen reclame.',
            'E-mailadres',
          ],
          knop: '[Stuur de bevestigingslink]',
        },
        {
          kop: '**Kijk in je mailbox**',
          tekst: [
            'We hebben een link gestuurd naar {email}. Klik erop, dan ga je hier verder met betalen. De link werkt 24 uur.',
            'Niets ontvangen? Kijk in je spammap, of [stuur hem opnieuw].',
          ],
        },
        // Fout:
        {
          tekst: 'Dit lijkt geen e-mailadres. Controleer of je het goed hebt getypt.',
        },
      ],
    },
    het_afrekenscherm: {
      blokken: [
        // Bovenaan, voor alles:
        {
          tekst: 'Je betaalt met {betaalmethoden}.',
        },
        // Keuze (verplicht, geen van drieën gekozen):
        {
          kop: '**Hoe wil je betalen?**',
          tekst: [
            'Elke maand, tot je opzegt · {prijs} per maand',
            'Eén maand, stopt vanzelf · {prijs}',
            'Een jaar, daarna per maand · {prijs_jaar}',
          ],
        },
        // Overzicht vlak boven de knop, in gewone tekstgrootte. Drie varianten:
        {
          kop: '**{lidnaam}** · {prijs} per maand, inclusief btw',
          tekst: [
            '{lid_zin} [Alle verschillen](/lidmaatschap#tabel)',
            'Je betaalt vandaag {bedrag}. Daarna elke maand {prijs}, tot je opzegt. Opzeggen kan altijd online, en je houdt alles tot het eind van de maand die je al betaalde.',
          ],
        },
        {
          kop: '**{lidnaam}** · één maand, {prijs} inclusief btw',
          tekst: 'Dit is één maand. Daarna stopt het vanzelf en schrijven we niets af.',
        },
        {
          kop: '**{lidnaam}** · een jaar, {prijs_jaar} inclusief btw',
          tekst: 'Je betaalt vandaag {prijs_jaar} voor twaalf maanden. Daarna loopt het per maand door voor {prijs} per maand, tot je opzegt. Een maand voor het eind krijg je een mail.',
        },
        // Onder elk overzicht:
        {
          tekst: 'Je lidmaatschap begint meteen. Bedenk je je binnen {bedenktijd_dagen} dagen, dan krijg je je geld terug, min de dagen dat je lid was.',
          links: '[Voorwaarden (pdf)](/voorwaarden.pdf) · [Privacyverklaring](/privacy)',
        },
        // Vinkje (verplicht, leeg):
        {
          tekst: 'Ik wil dat mijn lidmaatschap meteen begint.',
        },
        // Knop:
        {
          knop: '[Betalen en lid worden]',
        },
        // Bij één maand:
        {
          knop: '[Betalen]',
        },
        // ([[JURIST: is "Betalen en lid worden" genoeg na HR 4 oktober 2024, of moet het "Bestelling met betalingsverplichting" zijn?]])
        // Fouten op het afrekenscherm:
        {
          tekst: [
            'Kies hoe je wilt betalen.',
            'Vink aan dat je meteen wilt beginnen. Zonder dat vinkje kunnen we je lidmaatschap niet starten.',
          ],
        },
      ],
    },
    terug_van_de_betaalprovider: {
      blokken: [
        {
          kop: '**Je bent nu {lidnaam}**',
          tekst: 'Je betaling is binnen. De bevestiging staat in je mailbox, met de voorwaarden als pdf. Je volgende afschrijving is op {datum}.',
          knop: '[Naar het spel]',
        },
        {
          kop: '**We wachten nog op je bank**',
          tekst: 'Dat duurt meestal minder dan een minuut. Je hoeft niets te doen. Deze pagina werkt zichzelf bij.',
        },
        {
          kop: '**Je betaling is niet gelukt**',
          tekst: 'Er is niets afgeschreven. Je kunt het opnieuw proberen of een andere manier van betalen kiezen.',
          knop: '[Opnieuw proberen]',
        },
        // Duurt het langer dan een uur:
        {
          tekst: 'Je betaling is nog niet bevestigd. Staat het geld wel van je rekening, stuur ons dan een bericht met het bewijsnummer uit je mail. Dan zoeken we het voor je uit.',
          links: '[Neem contact op](/contact?onderwerp=betaling)',
        },
      ],
    },
  },
  opzeggen: {
    blokken: [
      // Klik 1, op `/account` en in het spel onder Jij, Lidmaatschap:
      {
        knop: '[Lidmaatschap opzeggen]',
      },
      // Klik 2, één scherm. Geen aanbieding vooraf, geen tweede vraag. Beide knoppen even groot.
      {
        kop: '**Lidmaatschap opzeggen?**',
        tekst: 'Je blijft {lidnaam} tot {einddatum}. Daarna speel je gratis verder, met al je voortgang. We schrijven niets meer af.',
        knop: '[Opzeggen] [Lid blijven]',
      },
      // Na opzeggen:
      {
        kop: '**Opgezegd**',
        tekst: 'Je blijft {lidnaam} tot {einddatum}. De bevestiging staat in je mailbox.',
        knop: '[Toch doorgaan]',
      },
      // Liep er al een afschrijving voor de volgende periode:
      {
        tekst: 'Er liep al een afschrijving voor de volgende periode. Die betalen we automatisch terug.',
      },
    ],
  },
  herroepen: {
    blokken: [
      // De knop staat de hele bedenktijd naast de knop Opzeggen, op `/account` en in het spel. Hij heet altijd zo:
      {
        knop: '[Aankoop herroepen]',
      },
      // Daarna één scherm:
      {
        kop: '**Aankoop herroepen?**',
        tekst: 'Je herroept je aankoop van {lidnaam} van {datum_aankoop}. Je lidmaatschap stopt meteen. Je betaalt alleen de {dagen_lid} dagen dat je lid was. Binnen 14 dagen krijg je {terug_bedrag} terug op de rekening of kaart waarmee je betaalde.',
        knop: '[Herroeping bevestigen] [Terug]',
      },
      // Na bevestigen:
      {
        kop: '**Herroepen**',
        tekst: 'Je krijgt {terug_bedrag} terug. In je mailbox staat een bevestiging met de datum en de tijd.',
      },
    ],
    herroepen_zonder_in_te_loggen: {
      blokken: [
        {
          kop: '**Aankoop herroepen**',
          tekst: [
            'Kun je niet inloggen, vul dan hieronder je gegevens in. Je vindt het bewijsnummer in de mail die je na je betaling kreeg.',
            'Gebruikersnaam',
            'E-mailadres waarmee je betaalde',
            'Bewijsnummer',
          ],
          knop: '[Herroeping versturen]',
        },
        {
          kop: '**Je herroeping is binnen**',
          tekst: 'We sturen een bevestiging naar het e-mailadres van je account, met datum en tijd. Klopt alles, dan krijg je binnen 14 dagen je geld terug, min de dagen dat je lid was.',
        },
        // Fout:
        {
          tekst: 'We vinden geen aankoop bij deze gegevens. Controleer het bewijsnummer in je mail. Lukt het niet, [stuur ons een bericht](/contact?onderwerp=betaling).',
        },
      ],
    },
  },
};
