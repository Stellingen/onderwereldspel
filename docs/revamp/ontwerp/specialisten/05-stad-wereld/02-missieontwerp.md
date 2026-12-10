# Specialist 05-stad-wereld/02: missieontwerp

Specialisme: hoe een klus in de Pixelstad speelt. Wat de speler met zijn handen doet, de opbouw van een missie, duur,
moeilijkheid, variatie, falen en de minigames erin. Gelezen: BRIEF, 00-koers, inventaris 07 en 04, ontwerp 05 (heel), 01 §2
en §6, specialist 01-spel/03, 02-techniek/10, `public/js/stad/stad-missions.js`. Telling met een klein script (in deze tekst).

## 1. Wat de beste praktijk is

1. **Een vorm is een werkwoord, geen thema.** Twee missies zijn pas verschillend als de speler iets anders doet met stick en
   knop (lopen en wachten, volgen op afstand, sturen, kiezen onder tijd). Een andere plek of naam is variatie, geen vorm
   (Anthropy en Clark, hoofdstuk "Verbs and Objects").
2. **Weinig motoren, veel knoppen eraan.** Payday 2 maakt één stealth-kaart herspeelbaar met modulaire prefabs: ±600
   treinindelingen, 2.000 kluiscombinaties, 40 sleutelplekken, 2 uitgangen, en patrouilles die nooit meer dan 4 bewakers
   stapelen. Variatie zit in parameters, niet in nieuwe code.
3. **Gestructureerd toeval.** De AI Director van Left 4 Dead kiest uit plekken die de ontwerper klaarzet, schudt de grote
   momenten zodat hetzelfde niet twee keer achter elkaar komt, en wisselt opbouw, piek en rust af (rust 30-45 s). Vaste
   plaatsing maakt van spelen uit het hoofd leren.
4. **Leer, ontwikkel, draai, sluit af.** Nintendo bouwt een level van ±5 minuten rond één idee in vier stappen
   (kishotenketsu). Een missie heeft dus één kern en één wending, niet vijf systemen tegelijk.
5. **Falen kost seconden, niet minuten.** Super Meat Boy: korte stukken, bijna directe herstart, "penalty equals frustration".
   GTA V laat je na falen bij een tussenpunt verder en na een paar keer de missie overslaan.
6. **Alarm als trap, geen game over.** Invisible Inc. ging van 20-30 onvoorspelbare alarmniveaus naar 6 leesbare treden met
   aangekondigde gevolgen; voorspelbaar werkt beter dan willekeur in een spel over plannen.
7. **Hooguit één complicatie en nooit een direct verlies.** IO haalde bij Hitman 3 complicaties weg die "instant failure"
   gaven en hield er per contract één over.
8. **Sessies op een telefoon zijn kort.** GameAnalytics: het beste kwart van de mobiele spellen haalt ±5,2 minuten per
   sessie, het beste tiende ±8. Een busrit van 10 minuten moet dus twee klussen plus verkopen kunnen bevatten.

Bronnen:
- Anthropy en Clark, *A Game Design Vocabulary*, hfst. 2, https://www.oreilly.com/library/view/a-game-design/9780133155181/ch02.html
- "Designing Highly Replayable Stealth Levels for Payday 2", https://www.gamedeveloper.com/design/designing-highly-replayable-stealth-levels-for-payday-2
- Michael Booth, "The AI Systems of Left 4 Dead" (Valve, 2009), https://cdn.fastly.steamstatic.com/apps/valve/2009/ai_systems_of_l4d_mike_booth.pdf
- Game Maker's Toolkit over Mario 3D World, https://www.mcvuk.com/development/video-nintendos-level-design-secrets-in-four-steps
- "Super Meat Boy's McMillen Explains 'Why So Hard?'", https://www.gamedeveloper.com/game-platforms/-i-super-meat-boy-i-s-mcmillen-explains-why-so-hard-
- Kotaku over checkpoints en overslaan in GTA V, https://kotaku.com/i-hadnt-noticed-that-1441623108
- "Game Design Deep Dive: Alarm systems in Invisible Inc.", https://gamedeveloper.com/design/game-design-deep-dive-alarm-systems-in-klei-s-i-invisible-inc-i-
- "Hitman 3 Arcade Contracts will be tweaked to avoid ... instant failure states", https://www.gamesradar.com/hitman-3-arcade-contracts-will-be-tweaked-to-avoid-railroading-and-instant-failure-states
- GameAnalytics-benchmarks 2026 (samenvatting), https://gamedevreports.substack.com/p/gameanalytics-mobile-and-pc-game

## 2. Toets

**Goed in ontwerp 05**
- §3.1: minigame zet de wereld stil, eerlijke startplekken (geen bewaker binnen 15 m van de buit), alarm is een
  achtervolging en geen einde, uitslagkaart blijft staan met één zin uitleg, herladen zonder alarm kost niets.
- §3.3: elke klus krijgt een eigen plek met een eigen regel ("pont om de 90 s", "doelpunt = 20 s afleiding"). Dat is precies
  het soort variatie dat werkt. De 28 identieke koeriersritten uit inventaris 07 §4.2 punt 8 zijn weg.
- §12.2: `VORM[naam](klus, plek, D) → stappen[]` op de stappenmotor van `stad-verhaal.js` is de juiste bouwvorm.

**Fout of zwak**
1. **De 19 vormen zijn geen 19 werkwoorden.** Aanspreken, Afpersen en Handel zijn alle drie "naar iemand toe, gesprek-
   minigame". Zagen en Sabotage zijn allebei "op één plek iets vasthouden en opkijken". Graaien is een kleine Sluipen.
   Koerier, Slot en weg en Smokkel zijn alle drie "van A naar B met een voertuig". Reis en Grote kraak zijn omhulsels om
   andere vormen. Telling van tabel 3.3: Scherm 13, Invloed 9, en vijf vormen met 1 of 2 klussen (Aanspreken, Koerier,
   Afpersen 1; Zakkenrollen, Zagen, Sabotage, Sluipen 2). Er zijn er dus ±8 echt verschillend.
2. **Dubbel spel.** Graaien gebruikt de minigame Uitkijken en Sluipen de minigame Sluipen (05 §3.2), terwijl de wereld zelf
   al het uitkijken en sluipen is. De speler doet hetzelfde twee keer, de tweede keer op een stilgezet scherm.
3. **Geen tijdsbudget per vorm.** "2-6 minuten" (§3.1) zonder aanloop. Bij 2,2 m/s lopen kost een klus 500 m verderop al
   ±4 minuten heen; rennen 6 m/s nog 80 s. Op een telefoon is de klus dan voorbij de busrit voor hij begint.
4. **Falen straft met wachten.** "Nog een keer" op de uitslagkaart (§3.1) botst met de wachttijd per klus (`crimeCd`,
   01 §6.3: 1-32 min). Na een mislukte poging staat de klus op wacht; leren door direct opnieuw te proberen kan niet.
   Tijd op kost halve energie: dat is straf zonder les.
5. **Moeilijkheid op één as.** `D = 1 - kans/100` (§3.1) stuurt bewakers, kegel en vensters. Rang verandert niets aan de opbouw:
   een Peetvader-sluipklus is een Rookie-graai met meer bewakers. Bovendien bestaat "kans" in 01 §6.2 en 03 §3 nu uit een
   deel zonder minigame (`kansVoor`, Δ) en een deel met; 05 zegt niet welke D voedt.
6. **Stadsfactor 1,4 en lidbonus +5/+10%** (§3.1, tabel 11) geven betalers meer buit per energie. Dat botst met 01 §0 punt 9
   ("nooit kans of buit") en koers 3.5. Energie is de rem (01 §2), dus langere speeltijd hoeft niet met geld te worden goedgemaakt.
7. **72 tegen 60.** 05 plaatst 72 klussen met oude ids; 01 §6.1 houdt er 60 over: 17 vallen af, 8 komen erbij of krijgen een
   nieuwe id, en `fruitautomaat`, `datalek` en `drukkerij` verdwijnen zonder vermelding. Ook de minigame per klus verschilt
   (winkeldief: 05 Uitkijken, 01 Sluipen; tanker: 05 Smokkel, 01 Route) en 01 gebruikt echte plaatsnamen (Dam, Wassenaar,
   P.C. Hooft, Zuidas, Schiphol) die in de verzonnen stad niet bestaan.
8. **Onderscheppen en Liquidatie zijn duur en zitten vol bij de lancering.** Een rijdend doel klemrijden vraagt verkeer,
   botsingen en voertuig-AI van de engine; Liquidatie vraagt dagschema's per doelwit. Beide staan in de 40 bd van §13.1.
9. Huidige code (`stad-missions.js:13-17`, `:77-106`): 7 soorten, de rest koerier; plekken los van de klusnaam (`LOC`, `ZLOC`);
   tijdslimiet `70 + afstand/4,4 × (1,5 − 0,4D)` als enige druk. Overzetten: `sees`, `los`, `chase`, `far`, de stappenlijst.

## 3. Aanbevelingen

### 3.1 Beoordeling per vorm

Bouwkosten in bouwersdagen (bd) voor de motor, zonder interieurs en tekenwerk van de engine.

| # | Vorm (05) | Wat de handen doen | Eigen werkwoord? | bd | Oordeel |
|---|---|---|---|---|---|
| 1 | Aanspreken | lopen, praten, keuze 1-3 | nee, = Gesprek | 1 | variant van **Gesprek** |
| 2 | Zakkenrollen | dichtbij volgen in een menigte, tik op het moment | ja (afstand + timing) | 2 | variant van **Schaduwen** (dichtbij) |
| 3 | Graaien | wachten tot de kegel weg is, knop vasthouden, rustig lopen | klein Sluipen | 1 | variant van **Sluipen** (buiten, 1 doel); geen extra minigame |
| 4 | Slot en weg | slot-spel, dan rijden | slot + Rit | 1 | variant van **Rit** (start met stelen) |
| 5 | Zagen | ritme, tussendoor opkijken | = Sabotage | 1 | samen **Ter plekke** |
| 6 | Inbraak | verkennen, binnen, zoeken, dragen | Sluipen + zoeken | 3 | variant van **Sluipen** (binnen, kamers) |
| 7 | Overval | luid: keuzes onder tijd, grijpen tegen de klok, vluchten | ja | 5 | **Overval**, houden |
| 8 | Grote kraak | voorbereiden, uitvoeren, vluchten | omhulsel | 8 | houden, 4 klussen |
| 9 | Koerier | A naar B, staart of controle | ja | 3 | basis van **Rit** |
| 10 | Onderscheppen | rijdend doel volgen en klemrijden | ja | 8 + verkeer | **later**; bij de lancering stilstaande variant (Overval buiten) |
| 11 | Smokkel | rit langs zoeklichten | Rit + kegels | 2 (+ boot) | variant van **Rit** |
| 12 | Scherm | menu-minigames, dan pinnen | ja, maar zonder wereld | 2 | **Scherm**, altijd met een wereldstap |
| 13 | Afpersen | gesprek met stemmingsmeter, terugkomen | nee | 1 | variant van **Gesprek** (met terugkom-staat) |
| 14 | Invloed | op afstand volgen, foto's, gesprek | ja (afstandsring) | 4 | basis van **Schaduwen** |
| 15 | Handel | ontmoeten, deal-spel, de agent herkennen | deels | 2 | variant van **Gesprek** ("wie klopt er niet") |
| 16 | Sluipen | patrouilles, camera's, lasers | ja | 8 | basis van **Sluipen** |
| 17 | Sabotage | op de plek iets doen en opkijken | nee | 1 | samen **Ter plekke** |
| 18 | Liquidatie | plannen op schema, uitvoeren | ja | 8+ | lancering: bestaand klikspelspel op een plek (2 bd), schema's later |
| 19 | Reis | geen: andere set | omhulsel | 0 | geen vorm, een **set** onder Sluipen of Grote kraak |

### 3.2 Acht motoren voor de 60 klussen van 01

Indeling van de 60 ids uit 01 §6.3 (gecontroleerd: telt op tot 60). Duur = kern + ontsnappen, zonder aanloop.

| Motor | Handen | Minigame(s) | Duur | Klussen (01) | n |
|---|---|---|---|---|---|
| **Gesprek** | lopen, kiezen, soms observeren | talk, deal | 60-120 s | bedelen, snackbar, pokerkelder, kunstveiling, matchfixing, douanier, havenbaas, lobbyist, kartelvrede | 9 |
| **Scherm** | tikken in een scherm, dan pinnen of afgeven in de wereld | call, hack, check, memory, sort | 60-90 + 30-60 s | tikkie, hoimam, tickets, webshop, vijftigjes, ransomware, verzekeraar, onlinecasino, aanbesteding, cryptobeurs, kaaiman | 11 |
| **Schaduwen** | stick: binnen de ring blijven; knop: foto of grijpen | grab, (foto) | 90-150 s | zakkenrollen, horloge, chanteren, voorkennis, rechter | 5 |
| **Ter plekke** | knop vasthouden of ritme, loslaten als iemand kijkt | saw, wire, lock, lookout, sort | 60-120 s | pakketjes, autokraak, katalysator, koper, plofkraak, uithalen, truckparking | 7 |
| **Sluipen** | lopen buiten kegels, wachten, binnen zoeken, dragen | lock, peek, wire, safe | 90-240 s | winkeldief, villa, apotheek, zuidas, drugslab, museum, kroonjuwelen; set Reis: antwerpen, londen, geneve | 10 |
| **Overval** | snel kiezen (1-4), grijpen tegen de klok, vluchten | heist | 90-150 s | avondwinkel, ramkraak, juwelier, privejet, geldtransport (stilstaand) | 5 |
| **Rit** | sturen, route kiezen, controle of staart afschudden | lock (start), route, talk (controle) | 90-180 s | fiets, envelop, havenroute, wapenlading, sigaretten, monaco, zuidamerika, tanker, goudtransport (platform) | 9 |
| **Grote kraak** | drie delen uit de motoren hierboven | safe + per deel | 3 × 2-4 min | bankoverval, casinokraak, centralebank, rotterdam | 4 |

Liquidatie (9 contracten), familiemissies, Kroonklussen en dagklussen gebruiken dezelfde acht motoren. Alle 11
fraudeklussen in Scherm is te veel scherm: daarom heeft elke Scherm-klus een verplichte wereldstap die varieert
(pinautomaat met camera, afhaalpunt, envelop in een brievenbus, binnenkomen als glazenwasser).

### 3.3 Opbouw van elke missie

Vier fasen, altijd zichtbaar in de opdrachtregel als "1/4 Erheen · 2/4 Binnen · 3/4 Weg · Klaar".

| Fase | Inhoud | Budget (telefoon) | Regel |
|---|---|---|---|
| Aanloop | naar de plek, eventueel verkennen (een blik, een praatje) | ≤ 60 s | het bord biedt eerst klussen binnen 300 m; verder weg: "Snel erheen" (taxi, 5 s overgang, kost wat het nu kost) |
| Kern | één werkwoord plus hooguit één wending (de complicatie) | 45-150 s | kern-minigame 8-15 s; in de stad k = round(0,6 × k klikspel), minimaal 3 |
| Ontsnappen | uit het zicht, naar heler, auto of schuilplaats | 20-60 s | schoon gespeeld: 20 m rustig weglopen is genoeg; met sterren: politie 6.1 |
| Uitslag | kaart met buit, score, één zin waarom, "Nog een keer" en "Verder" | 5 s | blijft staan tot je hem sluit |

Doel: 80% van de klussen ≤ 4 minuten inclusief aanloop; een Grote kraak per deel ≤ 4 minuten met tussenstand na elk deel.
App wisselen of scherm uit = pauze van wereld en klok (zelfde vlag als `wereld.pauze('mini')`), geen afbreken.

```js
// spel/missie.js
const FASE = ['aanloop', 'kern', 'weg', 'uitslag'];
function bouw(klus, plek, zaad) {               // zaad: zie 3.5
  const r = rng(zaad), v = kiesVariant(KLUS_STAD[klus.id], r), d = moeite(klus);
  return VORM[v.motor]({ klus, plek: v.plek, tijd: v.tijd, bewaking: v.bewaking, doel: v.doel,
                         complicatie: v.compl, uitgang: v.uitgang, d, r });   // → stappen[]
}
```

### 3.4 Moeilijkheid die meegroeit met de rang

Twee assen. **De rangband van de klus bepaalt de opbouw**, **de voorsprong van de speler bepaalt de afstelling.**

| Band (klusrang) | Stappen in de kern | Complicaties | Bewaking | Alarmtreden |
|---|---|---|---|---|
| A (0-4) | 1 | geen | stilstaand of heen en weer | 1: gezien = 1 ster |
| B (5-9) | 2 | 0-1 | vaste ronde | 2: argwaan, alarm |
| C (10-14) | 2-3 | 1 | ronde + camera | 2 |
| D (15-19) | 3 | 1 (soms 2 bij Grote kraak) | wisselende rondes, lasers, hond | 3: argwaan, alarm, groot alarm |

Afstelling met `d` uit de kans zonder minigame (`kansVoor` uit 01 §6.2, of Δ uit 03 §3, nooit met de score erin):

```
d        = clamp(0, 0.9, 1 − kansVoor/100)
bewakers = 1 + round(2d) + (band ≥ C ? 1 : 0)        // nooit meer dan 4 in één ruimte (Payday 2)
kegel    = (8 + 6d) m, 's nachts × 0,75
vulling  = gezien-meter +60 tot +100 per s in de kegel, × (1 + d)
minigame = niveau uit 03 §3 (vensters uit 02-techniek/10, nooit krapper dan ±75 ms na correctie)
tijd     = alleen waar de plek een klok heeft (pont, tijdslot kluis, slagboom), anders geen tijdslimiet
```

Gezien-meter in treden (Invisible Inc.): 0-49 niets; 50-99 **argwaan** (bewaker loopt naar de laatst geziene plek, 4 s,
daarna terug); 100 **alarm** (sterren volgens 05 §6.1). Elke trede is aangekondigd met geluid en een icoon boven het hoofd.
IJking: een bot die "gemiddeld" speelt (zie 02-techniek/08) moet per klus ±kansVoor halen; zo blijft de economie van 01
kloppen zonder dobbelsteen na een goed gespeelde missie.

### 3.5 Herhaalbaarheid: parameters per motor

Per klus in `KLUS_STAD` een lijst varianten; de missie trekt er één per parameter. Zaad = `hash(uid, klusId, dagNr, poging)`:
dezelfde poging na falen krijgt hetzelfde zaad (je kunt leren), de volgende dag een nieuw. Zelfde variant nooit twee keer
achter elkaar (L4D). Minimaal per klus: 3 plekken × 2 tijden × 3 bewakingspatronen × 4 doelposities × 4 complicaties = 288.

| Motor | Plek | Tijd | Bewaking | Doel | Complicatie (één uit) | Uitgang |
|---|---|---|---|---|---|---|
| Gesprek | 3 plekken per klus (kraam, café, steiger) | dag/nacht wisselt wie er is | beveiliging komt na 45-90 s | 3-5 mensen, 1 juiste; stemming per persoon | iemand neemt op, agent in burger, eigenaar belt een neef | 2 straten |
| Scherm | 2 werkplekken | spits = meer camera's bij de automaat | camera, voorbijganger | gesprek-/hackset uit pool van ≥12 per thema | kamergenoot, trace-balk sneller, pas geweigerd | 3 automaten of afhaalpunten |
| Schaduwen | 3 routes van het doelwit | dag druk (dekking), nacht leeg | bodyguard, winkelruit-weerspiegeling | doelwit uit 4 uiterlijken (tip) | doelwit stapt in tram of taxi, draait zich om, regen | menigte, zijstraat, pont |
| Ter plekke | 3 plekken (garage, straat, bouwplaats) | nacht standaard, dag = meer mensen | hondenuitlater, bewaker met ronde 60-180 s | 2-4 doelen, 1 met meer waarde | gereedschap breekt (−2 s), lamp gaat aan, busje van de netbeheerder | 2 |
| Sluipen | 2 gebouwen of 2 indelingen (gespiegeld) | nacht/avond, openingstijden | 3 patroonsets, camera's 0-3, laser bij band D | buit op 4-8 kandidaatplekken | dienstwissel, hond, deur op slot (andere ingang), stroomstoring | 2-3 (dak, achterdeur, kelder) |
| Overval | 3 zaken per klus waar mogelijk | open/sluitingstijd | klanten 0-3, bewaker 0-2 | kassa, kluis, vitrine (verdeling) | klant komt binnen, tijdslot kluis, stille knop | 3 vluchtroutes |
| Rit | 3 start-eindparen | spits = file, nacht = controles | 0-2 controles, staart, zoeklicht | lading (gewicht = trager) | brug open, pont net weg, wegversperring, lekke band | 2 routes (water/weg) |
| Grote kraak | 1 gebouw | 2 avonden | per deel als Sluipen/Overval | kluis op 2 plekken | 1 per deel, aangekondigd in de voorbereiding | gekozen in de voorbereiding |

Complicaties zijn nooit direct verlies (Hitman) en worden aan het begin of bij verkennen getoond ("Vanavond loopt er een
hond rond"). Gesprekken halen hun zinnen uit een pool die per thema ≥12 regels heeft, zodat ze niet uit het hoofd te leren zijn
(inventaris 04 §5 punt 12).

### 3.6 Falen dat leert

Uitkomsten uit 03 §3, vertaald naar wat in de stad gebeurt:

| Uitkomst | In de stad | Buit | Gevolg | Wachttijd klus |
|---|---|---|---|---|
| Schoon | nooit boven argwaan, 0 fouten | volgens 01 met s ≥ 0,9 | geen | normaal |
| Gelukt | gezien of alarm, toch weg met buit | volgens s | hitte | normaal |
| Half | ontsnapt, buit deels laten vallen (dragen + sterren) | 40% | hitte | normaal |
| Mislukt | afgebroken, tijd op (alleen klokplekken), ziekenhuis | 0 | geen straf | **geen** |
| Betrapt | agent pakt je (1,5 s contact) | 0 | arrestatie 05 §6.2 | normaal |

- **"Nog een keer"** na Mislukt: binnen 2 minuten, zelfde zaad, energie ×0,5, geen nieuwe wachttijd. Eén keer per klus per
  speldag, daarna geldt de gewone wachttijd. Zo is opnieuw proberen leren en geen manier om geluk af te dwingen.
- Halve energie bij afbreken alleen na de kern; afbreken in de aanloop kost niets.
- De uitslagzin noemt altijd de oorzaak en de plek: "De camera boven de kassa zag je. Hij draait elke 6 seconden weg."
  Bij een tweede mislukking op dezelfde plek: een pijl op de minikaart naar die camera of bewaker.
- Cel is wachten, maar in de stad speelbaar (bajeswerk, ontsnappen, 05 §6.3). Geen extra straf erbovenop.

### 3.7 Minigames in missies

- **Eén minigame per kern**, de minigame die 01 §6.3 aan de klus geeft (zodat `s` in klikspel en stad hetzelfde betekent).
  Waar de wereld al het spel is (Sluipen, Graaien, Schaduwen, Rit) komt er geen schermvullende minigame bij; alleen een
  kleine in-wereld-actie (knop vasthouden 1-2 s, met de ring om je personage).
- Uitleg en 3-2-1 alleen de eerste keer per minigame; daarna "Klaar?" en direct spelen. Wereld en klok staan stil.
- Actieknop en minigame-invoer reageren op `pointerdown` en `e.code`, oordeel op het tijdstempel van de druk
  (02-techniek/10). Doel: druk → zichtbaar ≤ 50 ms mediaan op een telefoon. Vasthouden loopt op de spelklok.
- Score van de missie: `s = 0,5 × minigame + 0,3 × (1 − piek gezien-meter/100) + 0,2 × zonder fout weg`; die `s` gaat in de
  buitformule van 01 §6.2. Overslaan bestaat in de stad niet; wie wil overslaan gebruikt het klikspel.
- Elke minigame toont je eigen personage (handen, mouw, silhouet) via `persoon*`, ook bij Rit (jij aan het stuur).

### 3.8 Het verschil 72 tegen 60

Advies: **01 is leidend voor wat een klus is** (id, rang, soort, kans, buit, minigame), **05 voor waar en hoe hij speelt.**
`KLUS_STAD` krijgt precies de 60 ids van 01. De 17 geschrapte klussen met een goede stadsplek worden geen klus maar iets
anders: `flessen` en `spuiten` dagklus of wijkactie, `heling` de heler, `witwas` de wasserette, `stadion` een
stadsgebeurtenis op wedstrijddagen, `scheepswerf` en `kasteel` verhaalstappen. Plaatsnamen in 01 volgen de kaart van 05
("Zakkenrollen op het Damplein", "Villa aan de Rijn", "Goudtransport op Polderveld"); 05 §11 en §13.1 rekenen met 60.

### 3.9 Set bij de lancering

| Motor | Klussen | Motor bd | Plaatsen en afstellen | Afhankelijk van |
|---|---|---|---|---|
| Gesprek | 9 | 4 | 3 | interactie, portretten |
| Scherm | 11 | 3 | 3 | minigame-raamwerk |
| Ter plekke | 7 | 3 | 2 | – |
| Sluipen (incl. 3 Reis) | 10 | 10 | 4 | interieurs, 2 reis-sets |
| Overval | 5 | 5 | 2 | interieurs, politie |
| Rit (land en water) | 9 | 5 + 3 boot | 3 | voertuigen, boten |
| Schaduwen | 5 | 5 | 2 | voetgangers met route |
| Grote kraak | 4 | 8 | 4 | alle bovenstaande |
| Liquidatie (licht) | 9 contracten | 2 | 1 | klikspelspel |
| **Totaal** | **60 + 9** | **48** | **24** | ±72 bd tegen 40 bd in 05 §13.1 |

Bouwvolgorde naar kosten en nut: Gesprek, Ter plekke, Scherm (samen 27 klussen, 10 bd motor) eerst; dan Sluipen en Rit;
dan Overval, Schaduwen; Grote kraak als laatste. Naar update 1: Onderscheppen met rijdend doel (geldtransport, goudtransport),
Liquidatie met dagschema's, extra reis-sets. 05 §13.1 onderschat de missies: 40 bd is te weinig voor 19 vormen, ±72 bd is
realistisch voor 8 motoren met 60 klussen gespeeld en afgesteld.

## 4. Wat eruit kan en wat moet blijven

**Eruit**: 19 vormen als aparte code (worden 8 motoren met varianten); Reis en Grote kraak als eigen vorm; schermvullende
Uitkijken bij Graaien en Sluipen-minigame bij Sluipen; tijdslimiet als standaarddruk; stadsfactor 1,4 en lidbonus op buit;
`S.pendingGame`; de koeriersterugval en `KIND`/`LOC`/`ZLOC` uit `stad-missions.js`; Onderscheppen met rijdend doel bij de lancering.

**Blijven**: plek per klus met eigen regel (05 §3.3); eerlijke startplekken; wereld stil tijdens minigame; alarm = achtervolging;
uitslagkaart met oorzaak; stappenmotor uit `stad-verhaal.js`; zicht- en achtervolgcode (`sees`, `los`, `chase`, `far`);
eigen personage in elke minigame.

## 5. Vijf beslispunten voor de hoofdontwerper

1. **Acht motoren in plaats van 19 vormen.** Advies: ja, met de 19 namen als variantlabels in de klusdata. Risico als niet:
   ±70 bd aan code voor vormen die hetzelfde spelen, en een spel dat toch herhalend voelt omdat de handen hetzelfde doen.
2. **Tijdsbudget: aanloop ≤ 60 s en 80% van de klussen ≤ 4 minuten**, met "Snel erheen" en klussen in de buurt bovenaan.
   Advies: ja, en in de speeltest meten per klus. Risico als niet: op een telefoon wordt de stad lopen in plaats van spelen;
   spelers gaan terug naar het klikspel en VIP voelt niet als meer.
3. **Mislukken zonder arrestatie start geen wachttijd; één keer "Nog een keer" met hetzelfde zaad voor halve energie.**
   Advies: ja. Risico als niet: de uitslagkaart belooft opnieuw proberen terwijl de klus 1-32 min op slot zit; falen wordt
   wachten en niemand leert van zijn fout.
4. **Geen stadsfactor 1,4 en geen lidbonus op buit; de stad beloont met score (×0,85 tot ×1,25 uit 01), respect,
   straatnaam-XP en spullen.** Advies: ja, energie is al de rem. Risico als niet: betalen geeft 40-54% meer geld per energie,
   in strijd met koers 3.5, en de economie van 01 klopt niet meer voor VIP en High roller.
5. **01 is de bron voor de 60 klussen, 05 voor plek en vorm; plaatsnamen volgen de kaart.** Advies: ja, met één tabel
   `KLUS_STAD` die een script naloopt (60 ids, geen plek dubbel, minigame gelijk aan 01). Risico als niet: twee lijsten die
   uit elkaar lopen, klussen zonder plek, en "Zakkenrollen op de Dam" in een stad zonder Dam.
