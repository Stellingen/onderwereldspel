'use strict';
// 08-teksten / 02: tab Spel `/spel`
// Bron: docs/revamp/ontwerp/08-teksten/02-spel.md (versie 2). De >-regels letterlijk; uitleg voor de bouwer als commentaar.
// Opmaak: **vet**, [Knop], [tekst](/pad), {plaatshouder} uit gedeeld/site/feiten.js. Uitleg in gedeeld/site/teksten.js.
module.exports = {
  voor_zoekmachines: {
    blokken: [
      {
        titel: 'Zo werkt het maffiaspel · Onderwereld',
        beschrijving: 'Hoe je met klussen in rang stijgt, hoe energie werkt, wat wit en zwart geld is en wat je kunt bezitten. Met de eerste stappen voor nieuwe spelers.',
      },
      {
        alt: 'Een personage op een kade bij avond, met een lantaarn en een fiets tegen de reling.',
      },
    ],
  },
  banner: {
    blokken: [
      {
        kop: '**Zo werkt het spel**',
        tekst: 'Je begint als niemand, met {startgeld} en een matras onder de brug. Met klussen verdien je geld en ervaring. Met genoeg ervaring stijg je in rang.',
        knop: '[Speel gratis]',
      },
    ],
  },
  een_dag_en_je_energie: {
    blokken: [
      {
        kop: '**Een dag in Onderwereld**',
        tekst: 'Om {dagwissel} uur begint een nieuwe dag. Dan krijg je {aantal_dagdoelen} nieuwe dagdoelen, en je familie heeft een nieuwe grote klus. Je hoeft er niet de hele dag bij te zijn. Je zaken verdienen door terwijl je weg bent, tot hun kas vol is, en een baantje loopt ook gewoon door.',
      },
      {
        kop: '**Energie**',
        tekst: 'Elke klus kost energie. Er komt elke {energie_tik_gratis} een punt bij, en een lege tank is na {tank_vol} weer vol. Op je eerste dag gaat dat {beginnersdag_factor} keer zo snel. Is je tank vol terwijl je weg bent, dan loopt er een reserve op. Die geeft je bij je volgende klussen extra ervaring. Na een klus staat die klus even op wacht. Intussen kies je een andere klus, of je gaat trainen of werken.',
      },
    ],
  },
  rangen: {
    blokken: [
      {
        kop: '**{aantal_rangen} rangen**',
        tekst: 'Iedereen begint als {rang_eerste}. Het is de enige rang die je krijgt zonder er iets voor te doen. Elke rang heeft {stappen_per_rang} stappen, en bij elke nieuwe rang gaan er klussen en plekken open. Vanaf rang {rang_auto} steel je auto’s, vanaf rang {rang_huurmoord} neem je huurmoorden aan. Wie {rang_laatste} is, verdient daarna nog sterren.',
      },
      // Onder de rail, voor wie verder wil lezen:
      {
        links: '[Alle klussen per rang](/klussen#alle)',
      },
    ],
  },
  wit_en_zwart_geld: {
    blokken: [
      {
        kop: '**Wit en zwart geld**',
        tekst: 'Wat je met klussen verdient, is zwart geld. Dat heb je contant op zak. Een zaak of een pand betaal je met wit geld, en wit geld staat altijd op de bank. Zwart geld maak je wit via je zaken of bij een witwasser, en dat kost altijd iets. Word je opgepakt, dan ben je een deel kwijt van wat je op zak hebt. Wat in de kluis thuis ligt, raak je dan niet kwijt.',
      },
    ],
  },
  je_personage_en_je_kleding: {
    blokken: [
      {
        kop: '**Je personage en je kleding**',
        tekst: [
          'Je maakt je eigen personage. Dat zie je overal terug, ook in de minigames en in de Pixelstad.',
          'Kleding doet meer dan er goed uitzien. In een maatpak verdien je meer met je zaken, maar je rent er slecht in. Een trainingspak is precies andersom. Elk kledingstuk heeft een voordeel en een nadeel. Draag je drie of vijf stukken uit één stijl, dan krijg je er een voordeel bij, maar ook het nadeel van die stijl.',
          'Er zijn {aantal_kleding} kledingstukken in {aantal_stijlen} stijlen. Na je eerste klussen kies je ook een achtergrond, met een klein voordeel en een klein nadeel.',
        ],
      },
    ],
  },
  wat_je_bezit_en_wat_je_leert: {
    blokken: [
      {
        kop: '**Wat je bezit**',
        tekst: 'Je begint onder de brug. Er zijn {aantal_woningen} woningen, tot en met {woning_laatste}, en hoe beter je woont, hoe groter je tank. Daarnaast koop je zaken. Hun winst loopt in een kas die je zelf ophaalt. Auto’s steel je of koop je. Iedereen mag hooguit {max_zaken} zaken en {max_panden} panden hebben, ook leden.',
      },
      {
        kop: '**Training**',
        tekst: [
          'Er zijn {aantal_vaardigheden} vaardigheden die je traint, zoals rijden of charisma. Elke training maakt je blijvend beter. Je zet hem aan en komt later terug, want een training kost tijd en geld.',
          'Is je tank leeg, dan geeft koffie op de hoek of een middag in de sauna je wat energie terug. Dat betaal je met zwart geld.',
        ],
      },
    ],
  },
  je_eerste_kwartier: {
    blokken: [
      {
        kop: '**Je eerste kwartier**',
        stappen: [
          '**Kies wie je bent.** Neem een van de voorbeelden of pas alles zelf aan. Op je eerste dag kun je het gratis veranderen.',
          '**Doe een paar klussen.** Begin met bedelen bij Centraal. Speel het spel bij de klus, want dan is je kans groter.',
          '**Zet een training aan.** Kies iets wat past bij de klussen die je het vaakst doet.',
          '**Neem een baantje.** Het loopt door als je weg bent en betaalt wit geld.',
          '**Kom terug als je tank vol is.** Op je eerste dag duurt dat ongeveer {tank_vol_eerste_dag}.',
        ],
      },
    ],
  },
  slotblok: {
    blokken: [
      {
        kop: '**Het matras onder de brug ligt klaar.**',
        knop: '[Speel gratis]',
      },
      {
        kop: '**Verder lezen**',
        links: '[Alle klussen](/klussen) · [De Pixelstad](/pixelstad)',
      },
    ],
  },
};
