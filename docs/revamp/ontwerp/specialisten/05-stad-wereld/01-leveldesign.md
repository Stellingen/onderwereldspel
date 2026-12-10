# Specialist 05-stad-wereld/01: leveldesign van de open stad

Gelezen: BRIEF, 00-koers, inventaris 07, ontwerp 05-stad-wereld.md met `05-stad-kaart.svg`, ontwerp 04-stad-engine.md (§3
kaartformaat, §5.6-5.9 mist en stijlen, §8 camera, §11 LOD). Getallen zonder bron zijn eigen rekenwerk: route = hemelsbreed
× 1,3, water via de dichtstbijzijnde oversteek, mist `1 − e^-(d·ρ)²`.

## 1. Wat de beste praktijk is

1. **Een stad lees je aan paden, randen, wijken, knopen en bakens** (Lynch). Spelers onthouden vooral bakens, en mensen met een
   vaste plek (kraamhouder, barman); paden zonder naam blijven niet hangen. Bronnen: *The Image of the City* (Wikipedia);
   Boakye e.a., *The Image of the Open World Game* (2025); Justin Reeve, *Realism and Legibility in Open-World Level Design*.
2. **Bakens in drie duidelijk verschillende maten** (groot, middel, klein). Hoge vormen trekken het oog, wat erachter ligt komt
   pas in beeld als je nadert, en hoofdroutes lopen niet kaarsrecht van doel naar doel. Bronnen: Robert Yang, *Open world
   level design: spatial composition and flow in BotW*; Game Maker's Toolkit, *How Nintendo Solved Zelda's Open World Problem*.
3. **De "weenie"**: een groot baken aan het eind van een rechte entreestraat trekt mensen naar een knoop waar ze kiezen; een baken
   zie je alleen vanaf de plekken waar het hoort; de hoofdroute is het lichtste deel van het beeld. Bronnen: Scott Rogers,
   *Everything I Learned About Level Design I Learned from Disneyland*; Game Developer, *What Mario Learned From Mickey Mouse 3*.
4. **Dichtheid is ritme**: hooguit ±40-60 s reizen naar iets betekenisvols, 2-3 verschillende doelen tegelijk in zicht. Grootte
   zonder bakens maakt een kaart saai (L.A. Noire voelt groter dan Skyrim); te dicht is ook fout (Ubisoft liet bij AC Shadows
   "elke 50 meter een punt" los). Bronnen: MY.GAMES, *The POIs Diversity Rule*; Game Developer, *The importance of content
   spacing in free-roam games*; GamesRadar over AC Shadows.
5. **Klein en dicht wint van groot en leeg**: Kamurocho blijft 20 jaar bruikbaar omdat je hem in je hoofd houdt. GTA III is ±8 km²
   inclusief water. Bronnen: PC Gamer over Like a Dragon; Insider Gaming, *Every GTA map and its size*.
6. **Knelpunten geven tempo**: GTA III houdt bruggen dicht tot een verhaalmissie ze opent. Bron: GTA Intel, *Liberty City: the
   three islands explained*.

Toegespitst: water en de Ring zijn de randen, elk stadsdeel heeft één groot baken dat je bijna overal ziet, elke wijk een kern
waar de plekken dicht op elkaar staan, en de speler ziet in de eerste minuut alle drie de grote bakens.

## 2. Toets

**Goed in 05**: water als grens tussen de stadsdelen; stations als knopen met de trein als snelreis; De Hef (90 s omhoog) en de
pont als knelpunten met gameplay; start in het midden; geheimen zonder markering; werfkelders als tweede laag; per stadsdeel een
eigen straatpatroon (bogen rond Centraal, middeleeuws binnen een singel, rechte havenbekkens).

**Fout of zwak**
1. **Twee kaartmaten en twee indelingen.** 04 §0.3: 2048 × 1408 m in banden (Amsterdam noord, Utrecht midden, Rotterdam zuid).
   05 §1.1: 2400 × 1600 m als L (Amsterdam noordwest, Utrecht noordoost, Rotterdam zuid). 2400/128 = 18,75 en 1600/128 = 12,5:
   "19 × 13 chunks" valt niet samen met de rand.
2. **Te dun voor de inhoud bij de lancering.** 60 deuren op ±324 ha wijkkader: één deur per 5,4 ha, ±230 m uit elkaar, bijna
   2 minuten lopen. Slechtste wijken (05 §1.2, §2): Kop van de Maas 21 ha met 1 VIP-deur (±460 m), Blaakhaven 31 ha met 3
   (±320 m), De Gordel 36 ha met 4 (±300 m), Rijnstad 23 ha met 3, Maliekwartier 37 ha met 5. Goed: Lichtkwartier (±160 m),
   Waalhaven (±180 m).
3. **Reistijden kloppen niet.** 05 §1.4: "kaart oversteken te voet ±7 minuten"; 2400 m bij 2,2 m/s is 18 minuten, diagonaal 22.
   Snelheden verschillen: 04 §7 lopen 2,0 / rennen 5,5, 05 lopen 2,2 / rennen 6.
4. **Eerste minuten te lang lopen.** 05 §9 rekent 105 s van perron naar Het Gat; de route is ±430 m, 3,6 minuten lopen.
5. **Bakens verdwijnen in de mist.** 04 §5.6: overdag `FogExp2` 0,0026, 97% mist op 720 m; 's nachts (0,0062) op 300 m; bij
   mistweer op 180 m. 04 §11.3 wil bakens tot 1,5 km, maar `far` = mistgrens knipt ze weg. De Maastoren staat ±1 km van de start.
6. **Bovencamera ziet geen horizon** (04 §8.1: pitch 52°, 36 m). Wie boven speelt, heeft alleen minikaart, grond en straatpatroon.
7. **Amsterdam mist een groot baken.** Alleen Atrium (90 m, Zuidkant). De Noorderkerktoren staat in 05 §4.6 als uitkijkpunt,
   niet op de kaart.
8. **Rijnstad ligt aan twee kanten van de Maas**, naast Rotterdamse wijken: een Utrechtse wijk aan de Rotterdamse kant van de
   rand leest als Rotterdam.
9. **Tegenstrijdig**: Zwaanbrug-pyloon 80 m (05) of 120 m (04 §5.9); Kubussen in Blaakhaven (05) of Katendrecht (04);
   Stadsmuseum bij De Zuidkant (05 §1.2) én De Gordel (05 §2.1 #42); 14 interieurs (04 §9.1) tegen ±60 (05 §13.1).
10. **Knelpunten die vastzetten.** Overkant is te voet alleen per pont bereikbaar: bij 5 sterren zit een voetganger vast. De
    Maastunnel is alleen voor auto's: Delfshaven naar Waalhaven te voet is ±1 km omlopen. De Ring heeft tussen De Zuidkant en
    Blaakhaven over 1.150 m maar twee kruisingen.
11. **Landingsbaan "deels buiten de kaart"**: buiten de kaart bestaat geen chunk.

## 3. Aanbevelingen

### 3.1 Eén kaartmaat: 2048 × 1536 m, 16 × 12 chunks, indeling als L

- **2048 × 1536 m** (3,15 km², 192 chunks `c_00_00` t/m `c_15_11`): 18% kleiner dan 05, 9% groter dan 04. Het geheugen van
  een telefoon hangt af van de ringen rond de speler, niet van de kaartmaat (04 §3.5). De 128 m extra ten opzichte van 04 gaat
  naar Rotterdam-zuid: havenbekkens van 300 m en een Maas van 144 m passen anders niet.
- **De L van 05, niet de banden van 04.** In banden raken Amsterdam en Rotterdam elkaar nergens, wordt Domstad een doorgang en
  is elk stadsdeel 2 km breed en ±450 m diep. In de L grenst elk stadsdeel aan de andere twee, ligt de start op het kruispunt, en
  klopt de ligging grofweg met het echte land.
- **De buitenrand ligt vast**: water (west, zuid), IJ-oever (noord), dijk met de Ring (oost). Geen onzichtbare muren.
- **Kaders** (afronden op 16 m; de echte grens volgt straten):

| Gebied | x | z | ha | Opmerking |
|---|---|---|---|---|
| Overkant | 0-1024 | 0-112 | 11 | westelijke loodsen achter hekken tot update 2 |
| Het IJ | 0-1064 | 112-208 | | 96 m; Centraal x 560-760 aan de zuidoever |
| De Gordel | 0-576 | 208-656 | 26 | drie grachtbogen rond Centraal, Damplein, Noorderkerk |
| Lichtkwartier | 576-1024 | 208-432 | 10 | stationsplein, steegjes |
| De Zuidkant | 576-1024 | 432-656 | 10 | Atrium, Casino Royaal, Stadsmuseum |
| De Ring | 0-1180, boog naar x 1408-1440 | 656-688 | | verhoogd, onderdoorgang om de 160 m |
| De Vaart | 1024-1064 | 0-928 | | 40 m, 5 bruggen |
| Stationskwartier | 1064-1344 | 0-544 | 15 | Domstation x 1080-1140, z 352-512; rangeerterrein noord dicht tot update 1 |
| Domkwartier | 1344-1728 | 96-544 | 17 | Singel, Werfgracht, Domtoren (1600, 380) |
| Maliekwartier | 1728-2048 (+1344-1728 × 0-96) | 0-544 | 21 | was 37 ha |
| Lombok | 1064-1728 | 544-800 | 17 | Ring-viaduct over de westkant |
| Rijnstad | 1728-2048 | 544-928 | 12 | helemaal ten noorden van de rivier |
| Delfshaven | 0-352 | 688-928 | 8 | |
| Blaakhaven | 352-1408 | 688-928 | 20 | was 31 ha; plekken aan één strook Maasboulevard |
| De Maas | 0-1440 | 928-1072 | | 144 m; oost van de Ringbrug 96 m met groene uiterwaarden |
| Waalhaven | 0-512 | 1072-1536 | 24 | drie bekkens 48 × 300 m |
| Kop van de Maas | 512-832 | 1072-1536 | 15 | Zwaanbrug x 736 |
| De Kaap | 832-1408 | 1072-1536 | 27 | Kaapse haven, Maasstadion |
| Rijnstad-Zuid (kavels) | 1440-2048 | 1072-1344 | 16 | bouwkavels, bij Rijnstad, Rijnstadbrug x 1850 |
| Polderveld (HR) | 1440-2048 | 1344-1536 | 12 | baan 560 m op z 1480, verder als decor buiten de rand |

### 3.2 Bakens en zichtlijnen

| Stadsdeel | Groot, overal zichtbaar | Middel, één per wijk (±300 m zichtbaar) |
|---|---|---|
| Grachtengordel | Noorderkerktoren 85 m (groene spits, verlichte klok) aan de buitenste gracht; Atrium 90 m | Overkant drijvende kraan · Gordel Noorderkerk · Lichtkwartier Centraal met twee torens · Zuidkant Atrium |
| Domstad | Domtoren 95 m (open lantaarn, 's nachts aangelicht) | Stationskw. golvende overkapping · Malie koepel van De Bajes · Lombok watertoren en Ring-viaduct · Rijnstad torenkraan 60 m |
| Maashaven | Maastoren 140 m (rode kroon) en Zwaanbrug-pyloon (één hoogte: 120 m) | Delfshaven molen · Blaakhaven Markthalboog en potloodtoren · Waalhaven 6 gele kranen · De Kaap stadionlichten en vuurtorentje |

1. **Bakenmist**: bakens krijgen 0,3 × de mistdichtheid van de stad en vallen buiten `far`. De Maastoren op 1 km is dan overdag
   46% in de mist (silhouet leesbaar), bij gouden uur 85%. Lampen op bakens hooguit 50% mist.
2. **Nachtbeeld**: elk groot baken een eigen licht (Dom aangelicht, rode kroon, kabels Zwaanbrug, klok Noorderkerk), kranen
   met rode toplampjes.
3. **Weenie-straten**: per stadsdeel minstens één rechte straat die op het grote baken uitkomt. Stationsstraat oost (z ±420) naar
   de Domtoren (±470 m, 11° boven de horizon); Damstraat van Centraal naar het Damplein met de Noorderkerk erachter;
   Maasboulevard met de Zwaanbrug-pyloon in het verlengde.
4. **Zicht toetsen**: `controleer.js` schiet per 32 m loopbaar vak een straal naar de drie grote bakens tegen de LOD2-silhouetten.
   Minder dan 85% met zicht op minstens één = waarschuwing (steegjes en werven uitgezonderd, daar mag het dicht zijn).
5. **Bovencamera**: minikaart toont de drie grote bakens altijd als icoon aan de rand, als een kompas. Grond verschilt van boven:
   Gordel roodbruine klinkers, iepen, groene lantaarns; Domstad okergele klinkers en fietsen; Maashaven zwart asfalt, rode
   fietspaden, tram in de middenberm. Het straatpatroon van een stadsdeel komt nergens in een ander terug.

### 3.3 Dichtheid per 100 m

Elke wijk één **kern** van ±250 × 250 m (±6 ha) met 70% van de wijkinhoud; daarbuiten stille straten.

| Norm | In een kern | Buiten een kern |
|---|---|---|
| Deur (B, H of dicht met reden) per 100 m gevel | ≥ 1 | ≥ 0,3 |
| Kleine dingen (bankje, automaat, kraam, kar, tagmuur, visstek, persoon met rol) per 100 m stoep | ≥ 2 | ≥ 0,7 |
| Langste stuk route zonder iets om op `E` te drukken | 80 m (40 s lopen) | 200 m (30 s fiets) |
| Doelen in zicht (bord, deur, persoon met icoon, baken) | 2-3 | 1 |
| Voetgangers per 100 m stoep overdag | 6-10 | 1-3 |
| Verborgen hoekjes | 2 per kern | 1 per 10 ha |

Rekensom: ±250 dingen op straat (automaten, bankjes, uitkijkpunten, visstekken, tagmuren, koffers, geheimen, bewoners, agenten,
bazen, karren) en 60 deuren. 70% in 14 kernen van 6 ha is ±2,6 per ha, één per ±60 m; de rest over ±200 ha is één per ±160 m,
genoeg op de fiets of in de auto. `kaart.json` krijgt een lijst `kernen`; `controleer.js` toetst de normen per kern.

### 3.4 Loop- en rijtijden

Eén snelheidstabel voor 04 en 05 (04 §7 leidend): lopen 2,0 · rennen 5,5 · sprint 7,5 · fiets 7 · scooter 12 · auto in de stad
gemiddeld 11 · Ring 25 m/s.

| Rit | Doel | 05 nu | Voorstel |
|---|---|---|---|
| Perron → Het Gat | ≤ 100 s lopen | 430 m, 3,6 min | 180 m, 90 s |
| Binnen een kern | ≤ 60 s lopen | n.v.t. | ≤ 120 m |
| Het Gat → Onderbank / Casino Royaal | ≤ 90 s fiets | 1,4 / 1,3 min | 1,3 / 1,1 min |
| Het Gat → Café De Vuurtoren | ≤ 90 s auto | 1,0 min | 1,0 min |
| Het Gat → Garage Van der Plaat | ≤ 2,5 min auto | 2,2 min | 2,0 min |
| Overkant ↔ Polderveld | ≤ 3,5 min auto, of trein + 1 min | 3,3 min | 2,9 min |

"Klussen in de buurt" en "Wat nu?" stellen alleen iets binnen 400 m voor; een verhaalmissie mag over de hele kaart.

### 3.5 Start en de eerste minuten

- **Plaats**: perron 2 van Domstation (1110, 430). Het Gat schuift naar de noordrand van Lombok (1140, 600), 90 m van de
  zuiduitgang. Kanaalmarkt langs De Vaart, Yilmaz, Apotheek, Bokszak en Rooie Ron binnen 120 m: de eerste tien minuten op 2 ha.
- **Openingsbeeld** (12 s): de trein rijdt over de Spoorbrug (z 240). Links de Gordel met de Noorderkerk, vooruit de Domtoren;
  bij het stoppen draait de camera naar het zuiden, naar Maastoren en Zwaanbrug in de nevel. Drie bakens, drie stadsdelen.
- **Eerste wandeling**: stationsplein, rij fietsen, onder het Ring-viaduct de markt op. Boven de deur van Het Gat een neon
  koffiekop die je vanaf het plein ziet. De tasjesdief bij de uitgang.
- **Tijdlijn 05 §9**: 0:45 uitstappen, 2:15 bij Het Gat, de rest 15 s eerder.

### 3.6 Knelpunten, bruggen en tunnels

1. **Elk stadsdeel minstens drie uitgangen, waarvan twee te voet.** Overkant: pont west (x 400), pont oost (x 900), IJtunnel met
   fietsbuis. Maastunnel met voetgangers- en fietsbuizen en roltrappen. Pont om de 60 s, oversteek 25 s.
2. **De Ring verhoogd** tussen x 0 en 1180 met onderdoorgangen om de 160 m: rand voor het oog, doorlaatbaar te voet.
3. **Nooit alles dicht**: hooguit één open brug per stadsdeel tegelijk; bij 5 sterren blijft één sluiproute (werfkelders,
   Maastunnel-buis, sloep). Pont en waterbus helpen tot 2 sterren; vanaf 3 wacht een politieboot aan de overkant.
4. **Elke Maasbrug een eigen vorm en kleur**: Zwaanbrug wit met schuine pyloon, Rode Brug rood vakwerk, De Hef groen met twee
   torens, Rijnstadbrug lage boog. Aan de brug weet je waar je overstak.

### 3.7 Verborgen hoekjes

Binnen 30 m van een hoofdroute, ingang half verscholen, altijd een beloning (koffer, geheim, uitzicht of sluiproute). Begin:
hofje achter een groene deur, woonboot zonder naam, kruipruimte onder de Smalle Brug, dakterras boven de Gouden Draak, werfkelder
nr. 9, binnenplaats van het Stadhuis, onder het Ring-viaduct in Lombok, achter de Markthal, Maastunnel-buis, kraan 4, kantine
van De Sloop, steiger onder de Zwaanbrug, Kaapse haven bij laag water, bouwkeet De Kraan, dijk bij de uiterwaarden.

### 3.8 Lancering en later

**Bij de lancering**: de hele kaartvorm (wegen, water, bruggen, blokken uit het bouwscript), alle 14 wijken met een kern op de
norm, 60 deuren, alle bakens. Blokken buiten de kernen zijn goedkoop (bouwscript met `zaad`); het dure handwerk staat in de kernen.
**Gereserveerd binnen de rand**, in de wereld een bouwplaats met hekken en kranen (geen tekst "nog niet"; over het hek klimmen
mag en levert soms een koffer op):

| Gebied | Opent | Wat erbij komt |
|---|---|---|
| Rangeerterrein, Stationskwartier noord (±5 ha) | update 1 | remise en tram, start van een straatrace, 2 plekken |
| Overkant west, loodsen (±5 ha) | update 2 | Werfterrein: stadsevenementen, nachtmarkt |
| Rijnstad-Zuid | groeit bij aankoop (bestaand) | panden van spelers |
| Polderveld voor VIP | nooit binnen; platform alleen in de klus `jet` | |

Geen stadsdeel dicht voor VIP: de stapsgewijze opening gebruiken we voor inhoud (lijn B na A2, lijn C na B2), niet voor ruimte.

### 3.9 Beoordeling per wijk

| Wijk | Eigen gezicht | Baken | Dichtheid nu | Oordeel |
|---|---|---|---|---|
| Overkant | sterk | zwak | redelijk, alleen per pont | voldoende |
| De Gordel | sterk | ontbreekt | dun (veel water) | onvoldoende |
| Lichtkwartier | sterk | goed (Centraal) | goed | goed |
| De Zuidkant | redelijk | goed (Atrium) | redelijk | voldoende |
| Stationskwartier | redelijk | redelijk | redelijk | voldoende |
| Domkwartier | sterk | sterk | goed | goed |
| Maliekwartier | zwak, losse gebouwen aan een laan | zwak | dun | onvoldoende |
| Lombok | sterk | zwak | goed | goed |
| Rijnstad | zwak, over de rivier gesplitst | redelijk | dun | onvoldoende |
| Delfshaven | sterk | goed (molen) | dun, slecht bereikbaar | voldoende |
| Blaakhaven | sterk | goed | zeer dun | onvoldoende |
| Waalhaven | sterk | sterk | goed | goed |
| Kop van de Maas | sterk (skyline) | sterk | leeg, 1 deur | onvoldoende |
| De Kaap | sterk | redelijk | dun | voldoende |
| Polderveld (HR) | eigen | verkeerstoren | dun, mag | voldoende |

### 3.10 Concrete wijzigingen op de kaart

1. Kaart naar 2048 × 1536 m met de kaders van 3.1; svg en 04 §0.3, §3.2 en §5.9 aanpassen.
2. Noorderkerktoren (85 m) aan de buitenste gracht van De Gordel; Damplein als kern van de wijk.
3. Rondvaartsteiger, Gasthuis (ziekenhuispost) en een hofje in De Gordel.
4. Stadsmuseum definitief in De Zuidkant; Paleis op het Damplein blijft in De Gordel (klus `kroon`).
5. Tweede pont (x 400 en x 900), pont om de 60 s; fietsbuis in de IJtunnel.
6. Domstation naar z 352-512; Het Gat naar (1140, 600); Lombok-kern binnen 120 m rond Het Gat.
7. Stationsstraat oost als rechte zichtas naar de Domtoren.
8. Maliekwartier krimpen naar 21 ha: Bajes, Sint-Anna, universiteit, atletiekbaan en Familiehuis aan één laan.
9. Rijnstad helemaal ten noorden van de rivier; ten zuiden alleen de kavels van Rijnstad-Zuid.
10. Oost van de Ringbrug wordt de rivier 96 m met uiterwaarden: daar houdt Rotterdam zichtbaar op.
11. Maastunnel met voetgangers- en fietsbuizen.
12. Blaakhaven krimpen naar 20 ha; Markthal, MegaPixel, Onderbank-filiaal, Maasziekenhuis, Maasstation en parkeerdek aan 400 m
    Maasboulevard, plus één uitgaansstraat met twee cafés.
13. Kubussen definitief in Blaakhaven bij de Oude Haven (04 §5.9 aanpassen).
14. Kop van de Maas krimpen naar 15 ha en twee VIP-plekken erbij: Cruiseterminal (H, klussen `jacht` en smokkel) en Maastoren-lobby
    met lift (B, uitkijkpunt, klus `afpersing`).
15. Zwaanbrug-pyloon 120 m in beide ontwerpen; elke Maasbrug een eigen vorm en kleur.
16. De Ring verhoogd tussen x 0 en 1180, onderdoorgangen om de 160 m.
17. Landingsbaan Polderveld 560 m binnen de kaart, verlengd als decor buiten de rand.
18. Rangeerterrein en Overkant-west als afgezette bouwplaats voor latere updates.

## 4. Wat eruit kan en wat moet blijven

**Eruit**: de banden-indeling van 04 §5.9, de maat 2400 × 1600 en "19 × 13 chunks", Rijnstad aan twee kanten van de Maas, de
landingsbaan buiten de kaart, "te voet ±7 minuten", de lege helft van Blaakhaven en Maliekwartier.
**Blijven**: water en Ring als randen, de L-indeling, start op Domstation, het spoor als snelreis, De Hef en de pont als knelpunt
met gameplay, de werfkelders, geheimen zonder markering.

## 5. Vijf beslispunten voor de hoofdontwerper

1. **Kaartmaat 2048 × 1536 m, 16 × 12 chunks, L-indeling.** Advies: vastleggen in 04 en 05, svg herschalen. Risico: bouwscript,
   `kaart.json`, ankerpunten van plekken en de svg lopen uit elkaar en moeten later allemaal opnieuw.
2. **Kernen met een dichtheidsnorm die `controleer.js` toetst** (3.3). Risico: een mooie, lege stad waar spelers alleen nog
   snelreizen.
3. **Bakens in drie maten met bakenmist en nachtlicht** (3.2). Risico: overdag geen Maastoren, 's nachts niets verder dan 300 m;
   de speler kijkt alleen nog naar de minikaart.
4. **Vaste buitenrand, uitbreiden binnen de rand achter bouwhekken** (3.8). Risico: een latere vergroting breekt
   `kaart-256.png`, opgeslagen posities en de kaart in het hoofd van de speler.
5. **Drie uitgangen per stadsdeel, twee te voet, nooit alles dicht** (3.6). Risico: spelers die bij 4-5 sterren op Overkant of
   in Delfshaven vastzitten en afhaken.

## Bronnen

- *The Image of the City* (Wikipedia): https://en.wikipedia.org/wiki/The_Image_of_the_City
- Boakye, Tsien, Awosanya, Mawhorter, *The Image of the Open World Game*: https://cs.wellesley.edu/~pmwh/mvmap/papers/open_world_elements/open_world_elements.html
- Justin Reeve, *Realism and Legibility in Open-World Level Design*: https://gamedeveloper.com/design/realism-and-legibility-in-open-world-level-design
- Robert Yang, *Open world level design: spatial composition and flow*: https://www.blog.radiator.debacle.us/2017/10/open-world-level-design-spatial.html
- Game Maker's Toolkit, *How Nintendo Solved Zelda's Open World Problem*: https://gmtk.substack.com/p/how-nintendo-solved-zeldas-open-world
- Scott Rogers, *Everything I Learned About Level Design I Learned from Disneyland*: https://craphound.com/disneylandleveldesign.txt
- Game Developer, *What Mario Learned From Mickey Mouse, part 3*: https://gamedeveloper.com/design/what-mario-learned-from-mickey-mouse---part-3-decision-making-and-weenies
- MY.GAMES, *How to make an exciting Open World: the POIs Diversity Rule*: https://medium.com/my-games-company/how-to-make-an-exciting-open-world-the-pois-diversity-rule-90de6d748eac
- Game Developer, *The importance of content spacing and level design in free-roam games*: https://gamedeveloper.com/design/the-importance-of-content-spacing-and-level-design-in-free-roam-games-
- GamesRadar, *AC Shadows ... points of interest every 50 meters*: https://www.gamesradar.com/games/assassin-s-creed/assassins-creed-shadows-forced-ubisoft-to-craft-the-crap-out-of-its-new-style-open-world-ensuring-you-wont-have-points-of-interest-every-50-meters
- PC Gamer, *Like a Dragon ... compact memorable open worlds*: https://pcgamer.com/games/action/a-unique-aspect-of-japanese-architecture-turned-out-to-be-a-key-reason-the-like-a-dragon-games-can-reuse-assets-so-effectively-and-deliver-more-compact-memorable-open-worlds-than-western-cities
- Insider Gaming, *A list of every GTA map and its size*: https://insider-gaming.com/a-list-of-every-gta-map-and-its-size/
- GTA Intel, *GTA III's Liberty City: the three islands explained*: https://gtaintel.com/news/gta-3-liberty-city-three-islands-explained
