'use strict';
// 08-teksten / 03: tab Klussen `/klussen`
// Bron: docs/revamp/ontwerp/08-teksten/03-klussen.md (versie 2). De >-regels letterlijk; uitleg voor de bouwer als commentaar.
// Opmaak: **vet**, [Knop], [tekst](/pad), {plaatshouder} uit gedeeld/site/feiten.js. Uitleg in gedeeld/site/teksten.js.
module.exports = {
  voor_zoekmachines: {
    blokken: [
      {
        titel: 'Alle {aantal_klussen} klussen en misdaden · Onderwereld',
        beschrijving: 'Alle klussen per rang: wat je kunt doen, wat het oplevert en wat er gebeurt als het misgaat. Bedelen bij Centraal is de eerste, de kroonjuwelen de laatste.',
      },
      {
        alt: 'Een open kluisdeur in een donkere kelder, verlicht door een zaklamp.',
      },
    ],
  },
  banner: {
    blokken: [
      {
        kop: '**Alle {aantal_klussen} klussen**',
        tekst: 'Een klus is een misdaad die je zelf speelt. De kleinste is bedelen bij Centraal, de grootste zijn de kroonjuwelen.',
        knop: '[Speel gratis]',
      },
    ],
  },
  feitenrij: {
    blokken: [
      {
        tekst: '**{aantal_klussen}** klussen · **{aantal_soorten}** soorten · **{aantal_minigames}** minigames · **{aantal_rangen}** rangen',
      },
    ],
  },
  je_speelt_de_klus_zelf: {
    blokken: [
      {
        kop: '**Je speelt de klus zelf**',
        tekst: 'Bij elke klus speel je een kort spel van een paar seconden. Bij zakkenrollen wacht je tot je doelwit wegkijkt, en zelfs bij bedelen moet je de juiste toon treffen. Hoe beter je speelt, hoe groter je kans en je buit. Je kunt het spel ook overslaan. Dan is je kans kleiner en je buit lager.',
        onderschrift: '**Een gesprek.** Je kiest wat past bij hoe de ander zich voelt.',
      },
    ],
  },
  zes_soorten: {
    blokken: [
      {
        kop: '**{aantal_soorten} soorten klussen**',
        tekst: 'Elke klus hoort bij een soort, en elke soort loopt op zijn eigen manier mis.',
        lijst: [
          '**Straat.** Zakkenrollen of fietsen jatten. Bij je eerste klussen kun je nog niet gepakt worden, daarna wacht een korte cel.',
          '**Kraak.** Inbreken en kluizen openen. Mislukt het, dan kun je in de cel belanden.',
          '**Geweld.** Overvallen. Het levert meer op, maar je raakt gewond en je zit langer.',
          '**Fraude.** Nepwebshops en valse tickets. Geen cel, wel een aangifte met een boete.',
          '**Smokkel.** Je legt vooraf geld in. Mislukt het, dan ben je dat kwijt.',
          '**Invloed.** Omkopen en chanteren, vanaf rang {rang_invloed}. Je betaalt vooraf, en de FIOD houdt een dossier bij.',
        ],
      },
    ],
  },
  alle_klussen: {
    blokken: [
      {
        kop: '**Alle klussen**',
        tekst: 'Kies een rang om te zien wat je dan kunt doen.',
      },
      // Per klus een rij: naam, soort, energie, wachttijd, buit van en tot. De kolom "kans" staat er niet in: de kans hangt af van te
      // veel dingen en wekt verkeerde verwachtingen. Lege waarden als "nee", nooit als streepje. Klussen die alleen in de Pixelstad
      // bestaan (Kroonklussen) staan er niet in. Kop van de rangkeuze:
      {
        tekst: [
          'Rang',
          'Alle rangen',
        ],
      },
      // Tekst boven een klus die je pas in het buitenland kunt doen:
      {
        tekst: 'Hiervoor moet je eerst naar {plaats} reizen.',
      },
    ],
  },
  als_het_misgaat: {
    blokken: [
      {
        kop: '**Als het misgaat**',
        tekst: [
          '**Betrapt.** Je vlucht, je probeert je eruit te praten of je gaat mee. Vluchten en praten speel je zelf.',
          '**Gepakt.** Je bent een deel kwijt van het zwarte geld op zak, en je gaat de cel in. Een straf duurt hooguit {cel_max}.',
          '**In de bajes.** Je zit je straf uit of doet klusjes om hem korter te maken. Je kunt ook borg betalen van je bank, of één keer proberen te ontsnappen. Daarna ga je verder waar je was.',
        ],
      },
      {
        kop: '**Hitte**',
        tekst: 'Elke klus maakt je wat bekender bij de politie. Dat heet hitte, en die zakt vanzelf weer. Met veel hitte word je vaker gecontroleerd. Bij de hoogste stand kan de politie bij je thuis binnenvallen, tenzij je bent ondergedoken.',
      },
    ],
  },
  auto_s_en_huurmoorden: {
    blokken: [
      {
        kop: '**Auto’s en huurmoorden**',
        tekst: 'Vanaf rang {rang_auto} steel je auto’s. Je verkoopt ze aan een heler, verkoopt ze met papieren of zet ze in je garage. Vanaf rang {rang_huurmoord} neem je huurmoorden aan. Die betalen goed, maar soms komen de mensen van je doelwit verhaal halen.',
      },
    ],
  },
  slotblok: {
    blokken: [
      {
        kop: '**Bedelen bij Centraal kan meteen.**',
        knop: '[Speel gratis]',
      },
      {
        kop: '**Verder lezen**',
        links: '[Families](/families) · [Zo werkt het spel](/spel)',
      },
    ],
  },
};
