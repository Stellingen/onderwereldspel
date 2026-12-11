'use strict';
// tekst-check: uitzondering-bestand beschrijving tekst-check meet met plaatshouders; scripts/site-check.js meet de beschrijving met de feiten ingevuld (08 §6.1)
// 08-teksten / 06b: de pagina’s `/casino/<spel>` (M5-09, ontwerp 08 §1 en §3; vaste stukken in 06-casino.js onder per_spel).
// Per spel: soort (een paar woorden), korte_uitleg (voor de beschrijving in zoekmachines), wat (wat het spel is) en regels
// (hoe het werkt, drie tot vijf zinnen). Getallen die in de regels van het spel staan, komen niet hier maar uit
// gedeeld/casino/casino-data.js: de pagina vult {n}, {aantal}, {van} en {tot} per spel in (public/site/v-casino-spel.js).
// Zelfde stijl als de uitleg in het spel (public/klik/src/casino/kern.js UITLEG), met je en jij en zonder gedachtestreepjes.
module.exports = {
  vast: {
    kruimel: 'Casino',
    feitenKop: 'In het kort',
    soortLabel: 'Soort',
    terugLabel: 'Gemiddeld terug',
    schommelLabel: 'Schommeling',
    maxLabel: 'Hoogste uitbetaling',
    maxWaarde: '{n} keer je inzet',
    schommeling: [
      'je kiest het zelf: veilig schommelt weinig, één getal veel',
      'laag: vaak iets terug, zelden veel',
      'middel: soms een tijd niets, soms een flinke winst',
      'hoog: vaak niets en af en toe heel veel',
    ],
    regelsKop: 'Zo werkt het',
    tabelKop: 'Wat het uitbetaalt',
    tabelInzet: '× je inzet',
    kansKop: 'Kans',
    kansWaarde: '1 op {n}',
    terugKop: 'Betaalt',
    tegen: '{n} tegen 1',
    radTekst: 'Het rad heeft {n} even grote vakken. Wat je ziet, is je kans. Je zet niets in.',
    alleSpellen: '[Alle spellen in het casino](/casino)',
    andereKop: 'Andere spellen',
  },
  spellen: {
    suikerbaron: {
      soort: 'Kast met snoep',
      korte_uitleg: 'hoe vallende snoepjes werken',
      wat: 'Een kast vol snoep. Je krijgt geld voor {n} of meer gelijke snoepjes, waar ze ook op het scherm liggen.',
      regels: [
        'Je kiest je inzet en draait.',
        'Liggen er {n} of meer gelijke snoepjes, dan betalen ze uit. Ze knallen weg en er vallen nieuwe in hun plaats. Zo kan één draai vaker winst geven.',
        'Liggen er {van} lolly’s of meer, dan krijg je {aantal} gratis draaien. Daarin vallen kauwgomballen die de winst van die draai vermenigvuldigen.',
        'De tabel hieronder geeft per snoepje wat het uitbetaalt, naar hoeveel er liggen.',
      ],
    },
    visdief: {
      soort: 'Kast met vissen',
      korte_uitleg: 'hoe je vissen vangt',
      wat: 'Een kast aan de waterkant. Je draait de rollen en vangt vissen met de visdief.',
      regels: [
        'Je kiest je inzet en draait. Er zijn {n} lijnen. Drie of meer gelijke op een lijn, van links af, betalen uit.',
        'De hengel vervangt elk ander teken. Alleen hengels op een lijn betalen als de hengel.',
        'Drie boeien of meer geven gratis draaien. Daarin vangt de visdief elke vis die op de rollen ligt.',
      ],
    },
    'gouden-draak': {
      soort: 'Kast met munten',
      korte_uitleg: 'hoe de munten werken',
      wat: 'Een kast bij de gouden draak. Je draait de rollen en verzamelt munten.',
      regels: [
        'Je kiest je inzet en draait. Er zijn {n} lijnen. Drie of meer gelijke op een lijn, van links af, betalen uit.',
        'De parel vervangt elk ander teken. Drie gongs geven gratis draaien met een groot teken van drie bij drie in het midden.',
        '{aantal} munten of meer starten de muntenronde. Munten blijven liggen en elke nieuwe munt geeft je weer drie draaien.',
        'Liggen alle vakjes vol munten, dan krijg je {tot} keer je inzet.',
      ],
    },
    hoogvlieger: {
      soort: 'Snel spel met een vliegtuig',
      korte_uitleg: 'wanneer je uitstapt',
      wat: 'Een vliegtuig stijgt en een teller loopt op. Je stapt uit voordat de motor uitvalt.',
      regels: [
        'Je kiest je inzet en, als je wilt, de stand waarop je vanzelf uitstapt.',
        'Het vliegtuig stijgt en de teller loopt op vanaf {van} keer.',
        'Stap je op tijd uit, dan krijg je je inzet keer de teller. Valt de motor eerder uit, dan ben je je inzet kwijt.',
        'Waar de motor uitvalt, staat op de server al vast voordat de ronde begint.',
      ],
    },
    mijnenveld: {
      soort: 'Snel spel met een veld vol bommen',
      korte_uitleg: 'hoe je bommen kiest',
      wat: 'Een veld van {n} vakjes met bommen erin. Je opent vakjes en stopt wanneer je wilt.',
      regels: [
        'Je kiest je inzet en het aantal bommen, van {van} tot {tot}.',
        'Elk veilig vakje maakt je uitbetaling hoger. Hoe meer bommen, hoe sneller het stijgt.',
        'Druk op Uitbetalen voordat je een bom raakt. Raak je een bom, dan ben je je inzet kwijt.',
      ],
    },
    krasloten: {
      soort: 'Snel spel met een kraslot',
      korte_uitleg: 'hoe je krast',
      wat: 'Een kraslot met {n} vakjes. Drie gelijke bedragen is een prijs.',
      regels: [
        'Je kiest je inzet en neemt een lot.',
        'Je krast de vakjes open, een voor een of allemaal tegelijk.',
        'Staan er drie gelijke bedragen, dan krijg je dat bedrag keer je inzet.',
      ],
    },
    blackjack: {
      soort: 'Kaartspel aan tafel',
      korte_uitleg: 'wanneer je een kaart neemt',
      wat: 'Je speelt tegen de bank. Wie dichter bij 21 komt zonder eroverheen te gaan, wint.',
      regels: [
        'Je zet in en krijgt twee kaarten. De bank krijgt er ook twee, één open.',
        'Je neemt een kaart, blijft staan, verdubbelt of splitst. Opgeven kan na je eerste twee kaarten.',
        'Daarna speelt de bank. Die neemt een kaart tot 17 en blijft staan op elke 17.',
        'Er wordt gespeeld met {n} spellen kaarten. Je kunt ook een bijzet doen op een paar of op een drie-kaartspel.',
      ],
    },
    roulette: {
      soort: 'Europese roulette',
      korte_uitleg: 'welke inzetten er zijn',
      wat: 'Een Europees wiel met één nul. Je zet fiches op getallen of vakken en kijkt waar de bal valt.',
      regels: [
        'Je kiest een fiche en legt het op de tafel. Je mag op meer plekken tegelijk inzetten.',
        'Je drukt op Draai. Ligt de bal op jouw getal of in jouw vak, dan krijg je uitbetaald.',
        'Valt de bal op de nul, dan krijg je de helft terug van wat je op rood, zwart, even, oneven, laag of hoog had staan.',
      ],
    },
    holdem: {
      soort: 'Poker tegen de bank',
      korte_uitleg: 'wanneer je meespeelt',
      wat: 'Poker tegen de bank met vijf gedeelde kaarten op tafel. De beste hand van vijf kaarten wint.',
      regels: [
        'Je zet je ante in en krijgt twee kaarten. Er komen drie kaarten open op tafel.',
        'Je speelt mee voor {n} keer je ante, of je past en laat je ante liggen.',
        'Speel je mee, dan komen er nog twee kaarten bij en laat de bank zijn kaarten zien.',
        'De bank speelt mee vanaf een paar vieren. Speelt de bank niet mee, dan betaalt alleen je ante volgens de tabel.',
      ],
    },
    videopoker: {
      soort: 'Poker in een kast',
      korte_uitleg: 'welke kaarten je houdt',
      wat: 'Jacks or Better: maak de beste pokerhand met één keer ruilen.',
      regels: [
        'Je zet in en krijgt vijf kaarten.',
        'Je houdt de kaarten vast die je wilt bewaren en ruilt de rest één keer.',
        'Je hand bepaalt wat je krijgt. Vanaf een paar boeren betaalt hij uit.',
      ],
    },
    baccarat: {
      soort: 'Kaartspel aan tafel',
      korte_uitleg: 'hoe de kaarten tellen',
      wat: 'Je zet in op de speler, de bank of gelijkspel. De kant die het dichtst bij 9 komt, wint.',
      regels: [
        'Je kiest een vak en zet in. Speler en Bank tegelijk kan niet.',
        'Beide kanten krijgen twee kaarten, soms een derde. Wanneer er een derde komt, staat vast in de regels.',
        'Tien en de plaatjes tellen 0, de aas telt 1. Van een totaal boven de 9 telt alleen het laatste cijfer.',
        'Er wordt gespeeld met {n} spellen kaarten. Bij gelijkspel krijg je je inzet op Speler en Bank terug.',
      ],
    },
    'dagelijks-rad': {
      soort: 'Gratis rad',
      korte_uitleg: 'hoe je elke dag gratis draait',
      wat: 'Eén gratis draai per dag, zonder inzet.',
      regels: [
        'Je drukt op Draai en het rad stopt op een vak.',
        'Je krijgt wat er op het vak staat. Sommige vakken geven een gratis kraslot, één vak geeft een draai aan het gouden rad.',
        'De bedragen groeien mee met je rang. Morgen kun je weer draaien.',
      ],
    },
  },
  // Namen in de tabellen (de getallen komen uit casino-data.js)
  tabel: {
    teken: 'Teken',
    snoep: ['{n} of {aantal}', '{van} of {tot}', '{van} tot {tot}', '{n} of meer'],
    prijs: 'Prijs',
    hand: 'Hand',
    inzetOp: 'Inzet',
    blackjack: { blackjack: 'Blackjack', winst: 'Gewonnen hand' },
    perfectPairs: { kop: 'Bijzet op een paar', perfect: 'Precies hetzelfde paar', kleur: 'Paar in dezelfde kleur', gemengd: 'Gemengd paar' },
    eenentwintigPlus3: { kop: 'Bijzet op drie kaarten', drieGelijkKleur: 'Drie gelijke in één kleur', straatKleur: 'Straat in één kleur', drieGelijk: 'Drie gelijke', straat: 'Straat', kleur: 'Kleur' },
    poker: { royal: 'Royal flush', straatKleur: 'Straat in één kleur', carre: 'Carré', fullHouse: 'Full house', kleur: 'Kleur', straat: 'Straat', drieGelijk: 'Drie gelijke', tweePaar: 'Twee paar', boerenOfBeter: 'Paar boeren of hoger', rest: 'Straat of lager' },
    roulette: ['Eén getal', 'Twee getallen', 'Rij van drie', 'Vier getallen', 'Zes getallen', 'Dozijn of kolom', 'Rood, zwart, even, oneven, laag of hoog'],
    baccarat: ['Speler', 'Bank', 'Gelijkspel'],
  },
  // Beschrijving per spel voor zoekmachines (08 §6.1): de vorm uit 06-casino.js per spel, met deze variant voor het rad.
  zoek_rad: {
    titel: '{spel}: zo werkt het · Onderwereld',
    beschrijving: '{spel} in Onderwereld: elke dag één gratis draai aan het rad, zonder inzet. Je krijgt spelgeld of een kraslot. Alleen spelgeld, voor {leeftijd_casino}+.',
  },
};
