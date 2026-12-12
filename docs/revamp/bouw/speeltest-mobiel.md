# Speeltest mobiel (A2-10)

Een nieuwe speler op een telefoon (Playwright, 390 × 844, aanraking, eerst Nacht, daarna Dag) op een eigen server (poort 3400,
database ow_a2_10, nep-klok van de server aan), 12 december, tak werk/revamp. Schermafdrukken in
`/tmp/claude-0/-home-claude/d46faa7c-a7d0-52d2-adad-6f3dcc84633d/scratchpad/a2-10/shots/` (hieronder `shots/`). Er is niets
aan de code veranderd.

*Tussenstand: de test loopt nog.*

## Bevindingen (ernstigste eerst)

1. **Minigame: "Dat ging mis, 0 van 100" en meteen "Gelukt. Je buit: € 45"** (minigames, kern). Zakkenrollen, niets
   aangeraakt: score 0, kop "Dat ging mis", daaronder +€ 45 en "Gelukt". Bij de eerste klus (2 van 3 goed): kop "Net niet" en
   "Gelukt. Je buit: € 36". Ook Uitkijken met score 0: "Dat ging mis" en "Gelukt". De kop gaat over de score, de zin over de
   klus; voor een speler spreken ze elkaar tegen. Bovendien gaf niets doen (score 0) méér buit (€ 45) dan matig spelen (€ 36): de
   belofte "hoe beter je speelt, hoe meer buit" voelt zo leeg. Verwacht: één oordeel ("Slordig gespeeld, toch gelukt: € 45").
   `shots/12-eerste-klus-uitslag.png`, `shots/20-grijpen-alles-mis.png`.
2. **Mo houdt na drie opdrachten op** (kern, jij). Na "Start je eerste training" (nog geen half uur speeltijd, rang 1) zegt Mo
   "Mo heeft niets meer voor je. Je redt je wel." Daarna is de balk bovenin alleen nog dagdoelen. Precies op het moment dat er
   veel nieuw opengaat (training, kliniek, kluis) valt de begeleiding weg. `shots/33-trainen-tweede.png`.
3. **"Doe 3 klusjes": niemand weet wat een klusje is** (jij, doelen). Het dagdoel en het contract "Klusjesman" spreken van
   klusjes; op het scherm heet dat een baantje of dienst. Ik had een dienst lopen en het doel stond op 0 van 3. Na ruilen werd
   het "Probeer een klus die je nog nooit hebt gedaan", terwijl ik op rang 1 alle zes klussen al gedaan had: vandaag niet te
   halen. `shots/36-doelen.png`, `shots/38-doel-ruil.png`.
4. **Bedragen kloppen een euro niet** (geld, kern). Eerste klus: blad en minigame zeggen buit € 36, de kop telt +€ 35 op
   (€ 100 → € 135). In het grootboek staat € 35,60: het blad rondt af, de kop kapt af. Gebeurt bij elke klus met centen.
   `shots/13-na-eerste-klus.png`.
5. **Kans zakt na vijf klussen van 90% naar ±75% zonder uitleg** (straat). De zachte start (eerste 5 klussen minstens 90%)
   staat nergens; het blad noemt alleen "Je hitte kost je nu 2% kans". Een speler denkt dat hij iets fout doet.
   Ook verwarrend in het klusblad: groot "Kans 78%", en eronder "Snel doen: 72% kans" en "met het spel 63 tot 93%". Welke
   is het nu? `shots/25-kans-zakt.png`.
6. **Achtergrond Markthandelaar "gaat open vanaf Loopjongen", maar kiezen kan gewoon** (jij). Als Groentje tikte ik "Kies
   Markthandelaar" en kreeg "Je bent nu Markthandelaar". Of de knop moet op slot, of de tekst moet zeggen dat het voordeel
   (dealen) pas vanaf Loopjongen telt. `shots/16-markthandelaar-kies.png`.
7. **Meldingen lopen vol met elke klus** (kern). Na 25 klussen: bel met "9+", 23 nieuw, allemaal "Gelukt: € 59 buit". De
   melding "Nieuwe rang: Straatschoffie" verdwijnt daartussen; ik zag de rang pas aan de kop. `shots/29-meldingen.png`.
8. **Klusblad en lijst noemen een andere buit** (straat). Lijst: Zakkenrollen € 35 tot € 70; blad: € 30 tot € 88 (de band
   over slecht en perfect spelen). Zonder uitleg lijkt het een fout. `shots/18-klusblad-zakkenrollen.png`.
9. **Toetsuitleg op een telefoon** (minigames). Elke uitleg toont "Escape of P: pauze", "1, 2 of 3, of tik" en onderin
   "Toets 1, 2 of 3": op een telefoon zonder toetsenbord is dat ruis. `shots/10-eerste-klus-uitleg.png`.
10. **Gesprek bij "Bedelen bij Centraal" speelt in een kroeg met flessen** (minigames). Het decor past niet bij bedelen op een
    station. `shots/10-eerste-klus-uitleg.png`.
11. Kleine tekst en beeld: de intro op Start staat over de ramen van het decor en leest slecht (`shots/09-start-eerste.png`);
    "Precies" staat als los woord boven elke kies-knop bij de achtergronden (het is een uitklapper, dat zie je niet,
    `shots/15-achtergrond-slot.png`); hitte als "+2,3" en "+0,4" met komma's; dagdoel toont "10 punten" en na ophalen
    "20 punten"; de stadspagina noemt de tijd twee keer ("Nog 12 dagen en 20 uur" en de tellers eronder,
    `shots/35-stad.png`); alle klussen hebben hetzelfde geldzak-icoon.

## Wat goed ging

- Registreren: duidelijke fouten per veld, "nog 6 te gaan" bij het wachtwoord, leeftijdsgrens netjes, dubbel tikken maakt
  één account. Herstelcode duidelijk.
- "Wie ben jij?": meteen een persoon en een naam, eigen straatnaam typen werkt, dubbel tikken op opslaan geeft geen fout.
- Eerste klus met spel binnen een minuut. Training met dubbel tikken: één keer betaald. Doelen ophalen dubbel tikken: één keer.
- "Naar de stad" is een nette pagina "in aanbouw, opent 25 december" (`shots/35-stad.png`).
