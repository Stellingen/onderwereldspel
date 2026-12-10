# Specialist 01-spel/09: het eerste uur (van registreren tot de eerste gewoonte)

Gelezen: BRIEF, 00-koers, inventaris 01 en 05, `public/js/tour.js`, `karakter.js` (start en volgorde), `pages/dashboard.js`
(beginnersdossier), `lp-auth.js` (registratie). Het concept-ontwerp `ontwerp/01-spel-economie.md` bestond op 10 december
nog niet; dit advies is dus een bouwsteen voor dat ontwerp, niet een toets ervan. Getallen zonder bron zijn eigen rekenwerk.

## 1. Wat de beste praktijk is

1. **Binnen twee à drie minuten moet de speler het leuke deel gedaan hebben**, niet erover gelezen. Geen muur vooraf
   (account, uitleg, keuzes) tussen de speler en de eerste actie. Weinig keuzes tegelijk: zes opties verkopen beter dan
   vierentwintig (de jamstudie van Iyengar en Lepper). Bron: GameAnalytics, *Tips for a great FTUE in F2P games*.
2. **Leren door doen, één vaardigheid tegelijk, vlak voordat je hem nodig hebt**, en daarna blijven gebruiken. Losse
   uitlegschermen worden weggeklikt en "geleerd" zonder dat iemand iets snapt. Wereld 1-1 van Mario: een Goomba op je pad
   leert springen. Bronnen: Game Developer, *No More Tutorials! How to Convey Information Through Design*; Game Developer,
   *How Miyamoto built Super Mario Bros.' legendary World 1-1* ("once the player realizes what they need to do, it becomes
   their game").
3. **Uitleg vooraf levert bij eenvoudige spellen niets op.** In een proef met 45.000 spelers verlengden tutorials de speeltijd
   alleen in het meest ingewikkelde spel (tot 29%); bij spellen die je door proberen ontdekt, deden ze niets. Een klikspel met
   één knop per klus is zo'n spel. Bron: Andersen e.a., *The Impact of Tutorials on Games of Varying Complexity* (CHI 2012).
4. **Laat zien wat ertoe doet, verberg de rest tot het relevant is** (progressive disclosure). Bron: *Progressive disclosure*
   (Wikipedia/Wikiwand); het bekendste spelvoorbeeld is A Dark Room, dat begint met één knop en het scherm laat groeien.
5. **Snel een eerste stijging, korte, middellange en lange doelen zichtbaar, en eindig de eerste sessie met een gepland
   vreugdemoment.** Meet de trechter per stap. Bron: Roblox Creator Docs, *Onboarding*.
6. **Eerste sessie van 10 tot 20 minuten.** Spellen met een eerste sessie langer dan 9 minuten haalden 31% terugkeer op dag 1,
   korter dan 9 minuten 20%; ±20% van de spelers is binnen 2 minuten weg. Bron: Game Developer (deltaDNA), *How first session
   length impacts game performance*.
7. **Een gewoonte is trigger → actie → wisselende beloning → investering.** De investering (iets opbouwen, instellen, iets in
   gang zetten) laadt de volgende trigger. Bron: Farnam Street over Nir Eyal, *Hooked*.
8. **Een reeks (streak) werkt vooral in de eerste dagen en heeft speling nodig.** Duolingo: zeven dagen op rij maakt afmaken
   3,6× zo waarschijnlijk; een "bevriezer" voor een gemiste dag verhoogde het aantal dagelijkse spelers zonder meer gemiste
   dagen. Angst om een lange reeks te verliezen schrikt nieuwe spelers af. Bron: Duolingo Blog, *How Duolingo's streak builds habit*.
9. **Een genregenoot**: Torn (tekstcriminaliteitsspel) heeft geen rondleiding maar negen opdrachtgroepen van één personage
   (George) die je de echte schermen laten gebruiken, elk met een kleine beloning in energie en geld. Bron: Torn Wiki,
   *New Player Missions*.

Toegespitst: Onderwereld is eenvoudig in de kern (klus kiezen, minigame, buit) en ingewikkeld in de breedte (twintig
pagina's, wit/zwart, hitte, families, zaken). Dus: de kern meteen spelen, de breedte per stuk openen als de speler hem nodig heeft.

## 2. Toets: wat er nu gebeurt

Een nieuw account krijgt achter elkaar, zonder één klus gedaan te hebben:

| # | Wat | Waar | Probleem |
|---|---|---|---|
| 1 | Karaktermaker, zeven groepen in één kolom, geen "Later" | karakter.js:233, 266, 355 | 294.912 combinaties vóór je weet wat het spel is |
| 2 | Startoutfit, vijf kaarten met bonussen | karakter.js:281-286, data.js:586 | bonussen als "−3% borg" of "+4% ontsnappen" zeggen een nieuwe speler niets |
| 3 | Rondleiding van 16 kaartjes | tour.js:6-22, gestart door karakter.js:352 | 14 schermen uitleg over dingen die nog dicht zitten (casino, bezit, bank, training) |
| 4 | Beginnersdossier met 5 stappen | dashboard.js:9-14 | derde begeleidingssysteem, met eigen teksten naast die van de rondleiding |

**Goed**: de rondleiding is skipbaar, werkt met toetsen, wijst echte onderdelen aan en eindigt met een knop naar de klussen.
Het beginnersdossier is het beste stuk: het kijkt naar wat je echt gedaan hebt (`gidsSteps`) en kiest een passende klus
(`gidsPick`). De maker toont je eigen gezicht bij elke keuze.

**Fout of zwak**:
- **De eerste klus komt pas na drie vensters en ±3-6 minuten lezen en kiezen** (eigen schatting: maker 1-3 min, outfit 0,5 min,
  16 kaartjes 1-2 min). Volgens bron 6 is een vijfde van de spelers dan al weg.
- **De rondleiding vertelt, ze laat niets doen.** Kaartje 6 zegt "Hier begint alles"; pas kaartje 16 laat je beginnen.
- **Op de telefoon wijzen 6 van de 16 kaartjes naar "Meer"** (`#mbar .more`, tour.js:14-19): de speler ziet zes keer hetzelfde knopje.
- **Feitelijke fout**: "word je te heet, dan komt de politie langs" (tour.js:10); hitte doet dat niet (inventaris 01 §2).
- **De eerste klus mislukt meestal.** Een nieuweling heeft ±34% kans op bedelen (inventaris 01 §3). Mislukt bedelen kost 50% kans
  op een boete van €50 (20% van het startgeld van €250, data.js:27) of je wordt weggestuurd met drie keer de wachttijd
  (actions.js:118-132). De eerste ervaring van het spel is dus straf.
- **De startoutfit kiest bonussen voordat de speler weet wat vluchten, borg of herkenning betekenen**, en geeft geen nadelen
  (inventaris 05 §3.7). Het concept in inventaris 05 §6.3 maakt de maker nog groter: zes stappen inclusief achtergrond. Goed
  als maker, fout als eerste scherm.
- **Er is geen reden om terug te komen die het spel zelf noemt.** Energie is na 20 minuten vol (inventaris 01 §1) maar dat
  wordt nergens als afspraak getoond; er zijn geen meldingen (geen Notification/serviceworker in de code).
- **Te vroeg te veel menu**: 20 pagina's in zes groepen vanaf seconde één, de helft op slot op rang.

## 3. Aanbevelingen

### 3.1 Eén begeleidingssysteem: "Mo's eerste dag"
Rondleiding, beginnersdossier en startoutfit vervallen. Daarvoor in de plaats één lijst **opdrachten** van één stem: **Mo**,
die al bestaat als baas van de loopjongens (dealen.js). Elke opdracht is een echte handeling, wordt afgevinkt door de actie
zelf (niet door "Begrepen") en heeft een kleine beloning. Er staat altijd precies één opdracht bovenaan het scherm ("Nu"),
met één knop die erheen gaat. Hulp in tekstvorm bestaat alleen als vraagteken naast een onderdeel, nooit als venster vooraf.

```js
// S.start = {stap:0, t0:servertijd, klaar:{}, beg:{n:0, mis:0}}   (nieuw, vervangt S.tour, S.guide, S.charStart)
const START = [ // id, wanneer klaar, beloning, wat er daarna opengaat
 {id:'gezicht', klaar:s=>s.charDone, open:[]},
 {id:'klus1',   klaar:s=>s.stats.crimes>=1, bel:{cash:25}, open:['chip.en']},
 {id:'klus3',   klaar:s=>s.stats.ok>=3,  bel:{xp:10}, open:['klus.zakken','klus.winkeldief']},
 {id:'vlucht',  klaar:s=>s.stats.flee>=1, bel:{en:15}, open:['chip.heat']},
 {id:'achtergrond', klaar:s=>!!s.achtergrond, open:['jij.profiel']},
 {id:'train1',  klaar:s=>s.trainN>=1, bel:{cash:60}, open:['leven.training']},
 {id:'rang1',   klaar:s=>rankIdx(s.xp)>=1, bel:{cash:150}, open:['jij.dash','geld.wit','straat.klusjes','macht.winkel']},
 {id:'wit1',    klaar:s=>s.stats.witgewassen>0, bel:{cash:100}, open:['geld.bank']},
 {id:'kleding1',klaar:s=>s.fit.gekocht>=1, open:['jij.kapper']},
 {id:'sessie',  klaar:s=>s.afspraken>=1, open:[]}]; // zie 3.5
```
Beloningen samen ±€500 en wat energie: klein naast de buit (bron 9: Torn geeft samen $7.000 op een veel grotere schaal).

### 3.2 Draaiboek per minuut: de eerste 15 minuten
"Leert door te doen" is wat de speler na die minuut kan zonder dat iemand het gezegd heeft. Spelerstekst cursief.

| Min | Wat de speler ziet en doet | Leert door te doen | Nieuw in beeld |
|---|---|---|---|
| 0:00 | Registreren (2 velden + 16+-vinkje, bestaat). Direct naar `/game`, geen tussenscherm. | | |
| 0:05 | **Eén scherm "Wie ben jij?"**: zes kant-en-klare gezichten in een rij (mix van huid, kapsel, geslacht), huidskleurbalk, knop Willekeurig, knop *Zo ga ik de straat op*. Geen tabbladen, geen outfit. | dit ben ik, ik zie mezelf straks in het spel | borstbeeld linksboven |
| 0:35 | Straat, Centraal Station. Eén klus op het scherm: **Bedelen bij Centraal**, grote knop. Mo: *Eerst maar eens kijken of je een praatje kunt maken.* | waar je klikt | alleen het geld-chip (€250) |
| 0:45 | Het gespreksspel (`talk`), op de eerste keer de makkelijkste stand. Geen knop Overslaan bij de eerste klus. | hoe een minigame werkt; goed spelen = meer | |
| 1:15 | Gelukt (zie 3.3, bijna zeker). Geld telt zichtbaar op, +XP vliegt naar een balkje dat net verschijnt. Opdracht 1 klaar: +€25. | klus = geld + XP | XP-balk met "Level 2 bij 30 XP" |
| 1:30 | Energie-chip verschijnt bij de eerste aftrek (100 → 97) met een kleine puls. Geen uitleg. | klussen kosten iets | energie-chip |
| 1:45-3:30 | Nog twee keer bedelen of statiegeld (komt erbij na klus 1). Wachttijd van 4-6 s loopt zichtbaar af op de knop. | wachttijd per klus, afwisselen loont | tweede klus |
| 3:30 | Opdracht 3 klaar: zakkenrollen en winkeldiefstal gaan open, de kaart toont *70% kans*. Eerste level omhoog (30 XP): korte vreugde, +3% buit staat erbij. | kans en buit verschillen per klus, levels | kanspercentage op kaarten |
| 4:00-6:00 | Speler kiest zelf. De eerste mislukking (meestal hier) gaat **altijd** naar een makkelijk vluchtspel, nooit naar de cel. Gevlucht: Mo *Dat scheelde weinig. Zie je dat rode balkje? Zo kijkt de politie naar je.* | mislukken heeft een gevolg, en je kunt er iets aan doen | hitte-chip, gezondheid als je geraakt bent |
| 6:00 | Opdracht "vlucht" klaar: +15 energie. Hitte loopt zichtbaar terug (2 per minuut). | hitte zakt vanzelf | |
| 7:00 | **Achtergrond kiezen** (vervangt de startoutfit): zes kaarten van inventaris 05 §6.3, elk met één plus en één min, nu in woorden die de speler net heeft meegemaakt (*sneller weg bij een vlucht*, *iets minder buit*). De gekozen kaart levert de bijpassende kleren. | keuzes hebben een prijs | kleding op je pop |
| 8:00-10:00 | Klussen. Rond 60 XP level 3. Geld ±€450-550. | ritme: klus, wachten, andere klus | |
| 10:00 | Opdracht **train één keer**: Mo *Je handen zijn te langzaam. Er zit een sportschool om de hoek.* Training (Vingervlugheid, €60) is een minigame en zet een **timer van 12 minuten**. | geld uitgeven maakt je blijvend beter; dingen lopen terwijl jij iets anders doet | menu-item Training, aftelklok |
| 11:00-14:00 | Klussen. Energie zakt naar ±50 (zie 3.4). Kaart "Volgende rang: Straatschoffie" toont 3 nieuwe klussen met naam. | waar je naartoe werkt | doel-kaart rang |
| 14:00 | Eerste cel mogelijk vanaf nu (zie 3.3). Gebeurt het: 30 tot 45 seconden, met de praatknop als uitweg. | cel bestaat, praten kan helpen | |
| 15:00 | Training klaar of bijna; speler zit op ±120-140 van 150 XP. Eerste rang ligt binnen bereik in dezelfde sessie. | | |

### 3.3 Beginnerskans en zachte eerste fouten (eerlijk getoond)
De kaart toont altijd de echte kans; we liegen niet over een "geheime" bonus. In de kansuitleg staat *Nieuw op straat: je
krijgt even wat speling.*
```js
// n = aantal klussen gedaan. Alleen Rookie- en Straatschoffie-klussen.
const vloer = n<1 ? 95 : n<5 ? 80 : Math.max(0, 80 - 2*(n-5));   // 80% tot klus 5, daarna 2 punten per klus omlaag, weg na klus 45
kans = Math.max(kansFormule(c), vloer);
// gevolgen: tot klus 10 geen boete en geen cel; mislukken = vluchtspel (makkelijkste stand) of "weggestuurd" (1x wachttijd)
const zacht = n<10;
```
Waarom 80: een reeks van drie keer mislukken bij 80% gebeurt 1 op 125 keer; bij 34% nu 29 op 100 keer.
Doel volgens koers 3.3 ("beginners niet ±30% op alles") blijft: de economie-ontwerper moet de gewone formule zo zetten dat
een Rookie na 40 klussen ±55-65% haalt op zijn eigen klussen; dan valt de vloer onzichtbaar weg.

### 3.4 Tempo eerste sessie (rekenwerk)
Een klus met minigame duurt ±35 s inclusief kijken. Rookie-klus ±5 energie, XP ±9 bij succes en 2 bij mislukken.
- Energieverbruik ±8,6 per minuut, aanvulling 5 per minuut (data.js:27): netto −3,6 per minuut, tank van 100 leeg na **±28 min**.
- XP bij gemiddeld ±75% kans: ±7 per klus, ±12 per minuut, plus opdrachtbeloningen: **Straatschoffie (150 XP) rond minuut 15-18** (min 0-15 bevat ±4 min zonder klussen: gezicht, achtergrond, training).
- Dus: de rang valt in de eerste sessie, het lege-energiemoment rond minuut 25-30. Dat is de natuurlijke eindbel (bron 6: 10-20 min
  is de doelband, langer mag). Klopt dit niet met de nieuwe energiewaarden van de economie-ontwerper, dan schuif je de
  XP-drempel van rang 1, niet de vloer: **de eerste rang moet vóór de eerste lege tank vallen** (vreugde aan het eind, bron 5).

### 3.5 Mijlpalen in het eerste uur
| Mijlpaal (doel-minuut) | Wat gebeurt | Leert door te doen | Gaat open |
|---|---|---|---|
| Straatschoffie (17) | Feestmoment met je pop, 3 nieuwe klussen bij naam, +€150. Dashboard verschijnt nu pas en wordt het beginscherm. | rang = nieuwe klussen | Dashboard, Ranglijst |
| Eerste wit geld (20) | Opdracht: één klusje (wit, geen risico, 35 s). Daarna: *Zwart geld kun je niet op de bank zetten. Dit wel.* | wit en zwart verschil door het verschil te zien in twee chips | Klusjes, Witwassen, Bank |
| Eerste kledingstuk (24) | Albert Cuypmarkt, drie stukken onder €300, elk met plus en min. Passen toont het verschil op de kansen van jouw klussen. | kleding verandert je cijfers | Winkel, Kast, Kapper (rest van de maker) |
| Training klaar (22) | Melding in beeld, tweede training mogelijk. | terugkomen wordt beloond | |
| Energie leeg (25-30) | **Afsluitkaart**: *Zo staat het*: drie aftellers (energie vol om 14:52, training klaar om 14:31, Mo heeft om 16:00 een klus voor je) en de vraag *Wil je een seintje als je energie vol is?* (web-push of e-mail, opt-in). | het spel loopt door als jij weg bent | afspraken (trigger, bron 7) |
| Tweede sessie (60+) | Mo's klus (grotere buit, eenmalig) staat klaar als je terugkomt; rusten thuis opent. | terugkomen levert iets dat er anders niet was | Verblijf |

### 3.6 De eerste drie dagen
| Dag | Doel | Nieuw | Waarom het blijft hangen |
|---|---|---|---|
| Dag 1 (sessie 2-4) | Loopjongen (500 XP) | Dealen via Mo (je verkoopt zijn spul, bestaat), eerste dealafspraak met eigen aftelklok, Casino (rang Loopjongen, eerst de 18+-bevestiging uit ontwerp 08) | afspraken die verlopen = reden om binnen een uur te kijken |
| Dag 1 eind | | **Straatkrant**: drie dagopdrachten (bijv. *3 klussen in Noord*, *1 training*, *1 klusje*) met een kleine beloning en een reeks-teller | dagelijkse trigger |
| Dag 2 | Eerste familie | Toelatingsgesprek (Nieuwe Garde, Loopjongen + 30 cred, bestaat); familiemissies per dag | sociale investering |
| Dag 2 | Reeks 2 | Eén vrije dag per week zonder de reeks te breken (bron 8), reeksbonus op 3 en 7 dagen | |
| Dag 3 | Eerste zaak | Goedkoopste zaak (Wasserette) verdient ook offline; het dashboard toont *uitbetaling over 2u 10m* | investering die laat terugkomen |
| Dag 3 | Kennismaking lidmaatschap | Pas nu een rustige kaart: wat VIP en High roller extra geven, en een kijkje in de Pixelstad (filmpje of één gratis rondje) | de speler weet nu wat wachttijd en tempo waard zijn |

### 3.7 Menu dat meegroeit
Begin met **één** pagina (Straat: klussen) en het geld-chip. Elk onderdeel verschijnt op het moment uit 3.1-3.6, met een korte
puls en het woord *Nieuw*. Onder de open onderdelen staat altijd één regel **Hierna**: de volgende twee onderdelen met hun eis
(*Casino: bij Loopjongen*). Zoeken in het menu vindt ook dichte onderdelen en zegt wanneer ze opengaan. Telefoon-onderbalk groeit
mee: Straat → +Jij (bij rang 1) → +Geld (bij wit geld) → +Meer (zodra er meer dan vier onderdelen zijn). Spelers met een rang
boven Straatschoffie (na reset alleen beheerders) zien alles.

### 3.8 Meten
Server-gebeurtenissen (koers 2.5: de server kent de tijd): `reg, gezicht, klus1, klus1_ok, vlucht1, achtergrond, train1, rang1,
wit1, sessie1_eind (met duur), terug_d1, terug_d3, reeks3`. Doelen om op te sturen (eigen streefwaarden, geen normen):
reg→klus1 binnen 90 s ≥ 95%; mediane eerste sessie ≥ 15 min; rang 1 in sessie 1 ≥ 70%; terug op dag 1 ≥ 35%.
Beheer (`admin.js`) krijgt één trechtertabel.

## 4. Wat eruit kan en wat moet blijven

**Eruit**: `tour.js` en `S.tour` geheel (ook de knop "Rondleiding door het spel" en het zoekwoord); het beginnersdossier als los
blok (de logica van `gidsPick` blijft, zie hieronder); de startoutfitkeuze (`ctlFit` bij nieuwe accounts, `S.charStart`); de
boete en de cel bij de eerste tien klussen; het hele menu vanaf seconde één; uitleg over onderdelen die nog dicht zitten.

**Blijven**: `gidsPick` (klus aanraden op laag risico, geld of XP) wordt de knop *Wat zal ik doen?* op de Straat-pagina; de
maker zelf (inventaris 05 §6.3) als volledige maker, bereikbaar bij de kapper en vanaf het profiel; achtergronden met plus en
min (inventaris 05 §6.3) als keuze op minuut 7; minigames bij elke klus, met Overslaan pas vanaf de tweede keer dat je
een klus doet; de 16+-check bij registreren.

## 5. Vijf beslispunten voor de hoofdontwerper

1. **Rondleiding van 16 kaartjes schrappen en vervangen door Mo's opdrachten (3.1).**
   Advies: ja, volledig, geen "rondleiding op verzoek" als vangnet; vraagtekens bij onderdelen zijn genoeg.
   Risico als we het niet doen: de eerste klus blijft minuten weg en de speler leert lezen in plaats van spelen; bij de lancering
   verliezen we de spelers in de eerste twee minuten (bron 6).
2. **Karaktermaker in tweeën: één scherm van ±30 s bij de start, de volledige maker pas na rang 1 bij de kapper.**
   Advies: ja. Het karakterontwerp (06) houdt zijn zes stappen, maar stap 1 van de nieuwe speler is alleen "Wie ben jij?"
   met zes kant-en-klare gezichten. Raakvlak met 06-karakter: die presets moeten in `persoon.js` bestaan.
   Risico als we het niet doen: de grootste en mooiste nieuwe functie wordt het eerste obstakel; wie in minuut één afhaakt,
   ziet hem nooit terug.
3. **Startoutfit weg, achtergrond met plus en min op minuut 7, na de eerste vlucht.**
   Advies: ja. Kiezen werkt pas als de speler de woorden heeft meegemaakt. Eén keer gratis wijzigen binnen 24 uur.
   Risico als we het niet doen: een blinde keuze met effect op de hele carrière, of een keuze die niemand merkt.
4. **Beginnersvloer op de kans (80%, afbouwend tot klus 45) en zachte gevolgen tot klus 10 (3.3).**
   Advies: ja, met de echte kans op de kaart en één zin uitleg. De gewone formule moet daarna zelf ±55-65% geven.
   Risico als we het niet doen: de eerste ervaring is straf (2 van 3 klussen mis, €50 boete op €250); koers 3.3 noemt dat al
   als fout.
5. **Gewoonte bouwen met afspraken, een seintje en een dagkrant met speling (3.5, 3.6).**
   Advies: afsluitkaart met drie aftellers vanaf sessie 1; web-push of e-mail alleen als de speler ja zegt; Straatkrant met
   drie opdrachten en een reeks met één vrije dag per week; geen beloning die verdwijnt als je een dag mist.
   Risico als we het niet doen: geen enkele trigger buiten het spel; de energietank vult zich stil en de speler vergeet ons.
   Met een harde reeks zonder speling schrikken we juist de nieuwe spelers af (bron 8).

## Bronnen

1. GameAnalytics, *Tips for a great first time user experience (FTUE) in F2P games*:
   https://gameanalytics.com/blog/tips-for-a-great-first-time-user-experience-ftue-in-f2p-games
2. Game Developer, *No More Tutorials! How to Convey Information Through Design*:
   https://www.gamedeveloper.com/audio/no-more-tutorials-how-to-convey-information-through-design-repost-
3. Game Developer, *How Miyamoto built Super Mario Bros.' legendary World 1-1*:
   https://gamedeveloper.com/design/how-miyamoto-built-i-super-mario-bros-i-legendary-world-1-1
4. Andersen e.a., *The Impact of Tutorials on Games of Varying Complexity* (CHI 2012):
   https://grail.cs.washington.edu/projects/game-abtesting/chi2012/
5. *Progressive disclosure*: https://www.wikiwand.com/en/Progressive_disclosure
6. Roblox Creator Docs, *Onboarding*: https://create.roblox.com/docs/production/game-design/onboarding
7. Game Developer (deltaDNA), *How first session length impacts game performance*:
   https://www.gamedeveloper.com/business/how-first-session-length-impacts-game-performance
8. Farnam Street, *Hooked: How to Build Habit-Forming Products* (Nir Eyal): https://fs.blog/hooked/
9. Duolingo Blog, *How Duolingo's streak builds habit*: https://blog.duolingo.com/how-duolingo-streak-builds-habit
10. Torn Wiki, *New Player Missions*: https://wiki.torn.com/wiki/New_Player_Missions
