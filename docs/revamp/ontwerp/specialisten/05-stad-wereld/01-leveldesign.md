# Specialist 05-stad-wereld/01: leveldesign van de open stad

Gelezen: BRIEF, 00-koers, inventaris 07, ontwerp 05-stad-wereld.md (helemaal) met `05-stad-kaart.svg`, ontwerp
04-stad-engine.md (kaartformaat 3, licht en mist 5.6-5.7, stijlen 5.9, camera 8, LOD 11). Getallen zonder bron zijn eigen
rekenwerk (rekenscriptjes in de kladmap, route = hemelsbreed × 1,3, water via de dichtstbijzijnde oversteek).

## 1. Wat de beste praktijk is

1. **Een stad lees je aan vijf dingen: paden, randen, wijken, knopen en bakens** (Lynch). Spelers onthouden vooral de bakens;
   paden zonder naam en wijken zonder eigen gezicht blijven niet hangen. Mensen met een vaste plek (een kraamhouder, een
   barman) werken ook als oriëntatiepunt. Bronnen: Wikipedia, *The Image of the City*; Boakye e.a., *The Image of the Open
   World Game* (Wellesley, 2025); Justin Reeve, *Realism and Legibility in Open-World Level Design* (Game Developer).
2. **Bakens in drie maten**: groot (overal zichtbaar), middel (per gebied), klein (op straatniveau). Het verschil tussen de
   maten moet groot zijn. Hoge vormen trekken het oog; wat erachter ligt wordt pas zichtbaar als je dichterbij komt, zodat je
   steeds iets nieuws ziet. Hoofdroutes niet kaarsrecht van doel naar doel. Bronnen: Robert Yang, *Open world level design:
   spatial composition and flow in Breath of the Wild* (Radiator Blog); Game Maker's Toolkit, *How Nintendo Solved Zelda's
   Open World Problem*.
3. **De "weenie"**: een groot baken aan het eind van een rechte entreestraat trekt bezoekers naar een knoop, waar ze
   kiezen. Een baken is alleen te zien vanaf de plekken waar het hoort. De hoofdroute is het lichtste deel van het beeld.
   Bronnen: Scott Rogers, *Everything I Learned About Level Design I Learned from Disneyland* (GDC 2009, tekst op
   craphound.com); Game Developer, *What Mario Learned From Mickey Mouse, part 3: Decision Making and Weenies*.
4. **Dichtheid is ritme, geen aantal**: in goede open werelden zit je hooguit ±40-60 seconden reizen van iets betekenisvols, met
   2-3 doelen tegelijk in zicht, die elk iets anders bieden. Grootte zonder bakens maakt een kaart saai (L.A. Noire voelt groter
   dan Skyrim). Te dicht is ook fout: Ubisoft stapte bij AC Shadows bewust af van "elke 50 meter een punt". Bronnen: MY.GAMES,
   *How to make an exciting Open World: the POIs Diversity Rule* (Medium); Game Developer, *The importance of content spacing
   and level design in free-roam games*; GamesRadar, *Assassin's Creed Shadows ... points of interest every 50 meters*.
5. **Klein en dicht wint van groot en leeg.** Kamurocho (Like a Dragon) wordt al 20 jaar hergebruikt omdat je hem in je
   hoofd kunt houden; nieuwe plekken vallen daar op. Ter vergelijking: Liberty City van GTA III is ±8 km² inclusief water,
   Vice City ±9 km². Onze 3,8 km² met 60 deuren is per deur dunner dan die spellen. Bronnen: PC Gamer, *A unique aspect of
   Japanese architecture ... more compact memorable open worlds*; Insider Gaming, *A list of every GTA map and its size*.
6. **Gebieden openen via knelpunten**: GTA III houdt de bruggen naar het tweede en derde eiland dicht tot een verhaalmissie
   ze opent. Dat geeft tempo en een mentale kaart die stap voor stap groeit. Bron: GTA Intel, *GTA III's Liberty City: the
   three islands explained*.

Toegespitst: een stad van drie stadsdelen leest goed als **water en de Ring de randen zijn**, elk stadsdeel **één groot baken**
heeft dat je vanaf bijna overal ziet, elke wijk **een kern** heeft waar de plekken dicht op elkaar zitten, en de speler in de
eerste minuten **alle drie de grote bakens één keer in beeld** krijgt.

## 2. Toets

**Goed in ontwerp 05**
- Water als grens tussen de stadsdelen (Het IJ, De Vaart, de Maas) en een snelweg als ruggengraat: precies de randen van Lynch.
- Stations als knopen met de trein als snelreis; De Hef die 90 s omhoog gaat en de pont die om de 90 s vaart zijn knelpunten
  die gameplay maken (klus `envelop`, gebeurtenis "Brug open").
- Start in het midden (Domstation), geheimen zonder markering met een gerucht als wijzer, werfkelders als verborgen laag.
- Het straatpatroon verschilt per stadsdeel: bogen rond Centraal, een middeleeuwse kern in een singel, rechte havenbekkens.

**Fout of zwak**
1. **Twee kaartmaten en twee indelingen.** 04 §0.3: 2048 × 1408 m in drie horizontale banden (Amsterdam noord, Utrecht midden,
   Rotterdam zuid). 05 §1.1: 2400 × 1600 m in een L (Amsterdam noordwest, Utrecht noordoost, Rotterdam zuid). 2400/128 = 18,75
   en 1600/128 = 12,5, dus "19 × 13 chunks" klopt niet met de rand.
2. **De kaart is te dun voor wat er bij de lancering staat.** 60 deuren op ±324 ha wijkkader: gemiddeld één deur per 5,4 ha,
   ±230 m uit elkaar, bijna 2 minuten lopen. Per wijk (05 §1.2 en §2):

   | Wijk | ha | VIP-deuren | m tussen deuren | Wijk | ha | VIP-deuren | m tussen deuren |
   |---|---|---|---|---|---|---|---|
   | Kop van de Maas | 20,9 | 1 | 457 | Maliekwartier | 36,9 | 5 | 272 |
   | Blaakhaven | 31,0 | 3 | 321 | De Kaap | 19,4 | 3 | 254 |
   | De Gordel | 35,7 | 4 | 299 | Lichtkwartier | 12,7 | 5 | 159 |
   | Rijnstad | 22,6 | 3 | 274 | Waalhaven | 22,8 | 7 | 180 |

3. **Reistijden kloppen niet.** 05 §1.4 zegt "kaart oversteken te voet ±7 minuten"; 2400 m bij 2,2 m/s is 18 minuten, diagonaal
   met omwegen 22 minuten. Pas met rennen (6 m/s) wordt het 7-8 minuten. En 04 §7 zet lopen op 2,0 en rennen op 5,5 m/s, 05 op
   2,2 en 6: één tabel kiezen.
4. **Eerste minuten te lang lopen.** 05 §9: van 0:45 tot 2:30 lopen naar Het Gat, dat is 105 s. De route van perron 2 naar
   Het Gat is ±430 m: 3,6 minuten lopen. De speler loopt dus ruim 3 minuten zonder iets te doen behalve één tasjesdief.
5. **Bakens verdwijnen in de mist.** 04 §5.6: `FogExp2` 0,0026 overdag geeft 97% mist op 720 m, 's nachts (0,0062) al op 300 m,
   bij mistweer op 180 m. 04 §11.3 wil bakens "tot 1,5 km", maar `far` = mistgrens knipt ze weg. De Maastoren staat ±1 km van
   de start: overdag onzichtbaar.
6. **Bovencamera ziet geen horizon.** 04 §8.1: pitch 52°, afstand 36 m. Zichtlijnen werken alleen in derde en eerste persoon.
   Wie boven speelt, heeft alleen minikaart, grondkleur en straatpatroon.
7. **Amsterdam mist een groot baken.** Atrium (90 m) staat op de Zuidkant; De Gordel en Overkant hebben niets hoogs. De
   Noorderkerktoren staat in §4.6 als uitkijkpunt, maar niet op de kaart.
8. **Wijk over de rand heen.** Rijnstad ligt deels ten noorden en deels ten zuiden van de Maas, naast Rotterdamse wijken: een
   Utrechtse wijk aan de Rotterdamse kant van de grens leest als Rotterdam.
9. **Tegenstrijdigheden tussen 04 en 05**: Zwaanbrug-pyloon 80 m (05) of 120 m (04 §5.9); Kubussen in Blaakhaven (05) of
   Katendrecht (04); Stadsmuseum bij De Zuidkant (05 §1.2) én in De Gordel (05 §2.1 #42); 14 interieurs (04 §9.1) tegen ±60
   (05 §13.1).
10. **Knelpunten die vastzetten.** Overkant is te voet alleen per pont bereikbaar (IJtunnel alleen auto's): bij 5 sterren zit
    een voetganger vast. De Maastunnel heeft geen voetgangersbuis, dus Delfshaven ↔ Waalhaven te voet is een omweg van ±1,2 km.
    De Ring tussen De Zuidkant en Blaakhaven heeft over 1.150 m maar twee kruisingen (viaducten x 300 en x 1000).
11. **Landingsbaan "deels buiten de kaart"** (05 §1.2): buiten de kaart bestaat geen chunk. Hij moet erin of een decor aan de rand worden.

## 3. Aanbevelingen

### 3.1 Eén kaartmaat: 2048 × 1536 m, 16 × 12 chunks, indeling van 05

- **Maat**: 2048 × 1536 m (3,15 km², 192 chunks `c_00_00` t/m `c_15_11`). Dat is 18% kleiner dan 05 en 9% groter dan 04.
  Het geheugen op een telefoon hangt af van de ringen rond de speler, niet van de kaartmaat (04 §3.5); het bouwscript wordt ±9%
  langzamer. De 128 m extra hoogte ten opzichte van 04 gaat naar Rotterdam-zuid: havenbekkens van 300 m en een Maas van 144 m
  passen anders niet.
- **Indeling: de L van 05, niet de banden van 04.** In banden grenzen Amsterdam en Rotterdam nergens aan elkaar, wordt Domstad
  een doorgang en is elk stadsdeel 2 km breed en ±450 m diep. In de L grenst elk stadsdeel aan de andere twee, ligt de start
  op het kruispunt, en klopt het grofweg met de echte ligging (noord, zuidoost, zuidwest).
- **Buitenrand ligt vast en verandert nooit.** Rand = water (west en zuid), oever van het IJ (noord) of de Ring met een dijk
  (oost). Geen onzichtbare muren; nieuwe inhoud komt later binnen de rand (3.6).
- **Kaders** (afronden op 16 m; de hoofdontwerper tekent de echte grenzen langs straten):

| Gebied | x | z | ha | Opmerking |
|---|---|---|---|---|
| Overkant | 0-1024 | 0-112 | 11 | strook loodsen; westelijk deel achter hekken tot update 2 |
| Het IJ | 0-1064 | 112-208 | | 96 m water, Centraal x 560-760 aan de zuidoever |
| De Gordel | 0-576 | 208-656 | 26 | drie grachtbogen rond Centraal, Damplein, Noorderkerk |
| Lichtkwartier | 576-1024 | 208-432 | 10 | stationsplein, steegjes |
| De Zuidkant | 576-1024 | 432-656 | 10 | Atrium, Casino Royaal, Stadsmuseum verhuist hierheen |
| De Ring | 0-1180, daarna boog naar x 1408-1440 | 656-688 | | verhoogd, 30 m, onderdoorgangen om de 160 m |
| De Vaart | 1024-1064 | 0-928 | | 40 m, 5 bruggen |
| Stationskwartier | 1064-1344 | 0-544 | 15 | Domstation x 1080-1140, z 352-512; rangeerterrein noord achter hekken tot update 1 |
| Domkwartier | 1344-1728 | 96-544 | 17 | Singel, Werfgracht, Domtoren op (1600, 380) |
| Maliekwartier | 1728-2048 (+1344-1728 × 0-96) | 0-544 | 21 | was 37 ha |
| Lombok | 1064-1728 | 544-800 | 17 | Ring-viaduct over de westkant |
| Rijnstad | 1728-2048 | 544-928 | 12 | helemaal ten noorden van de rivier |
| Delfshaven | 0-352 | 688-928 | 8 | |
| Blaakhaven | 352-1408 | 688-928 | 20 | was 31 ha; plekken in één strook langs de Maasboulevard |
| De Maas | 0-1440 | 928-1072 | | 144 m; oostelijk van de Ringbrug 96 m met groene uiterwaarden |
| Waalhaven | 0-512 | 1072-1536 | 24 | drie bekkens 48 × 300 m |
| Kop van de Maas | 512-832 | 1072-1536 | 15 | Zwaanbrug x 736 |
| De Kaap | 832-1408 | 1072-1536 | 27 | Kaapse haven, Maasstadion |
| Rijnstad-Zuid (kavels) | 1440-2048 | 1072-1344 | 16 | bouwkavels, hoort bij Rijnstad, Rijnstadbrug x 1850 |
| Polderveld (HR) | 1440-2048 | 1344-1536 | 12 | baan 560 m oost-west op z 1480, verder als decor buiten de rand |

### 3.2 Bakens en zichtlijnen

**Drie maten.** Groot = zichtbaar vanuit vrijwel de hele stad, één per stadsdeel plus één brug. Middel = één per wijk, zichtbaar
op ±300 m. Klein = op straatniveau, zichtbaar binnen een blok.

| Stadsdeel | Groot (hoogte) | Middel per wijk |
|---|---|---|
| Grachtengordel | Noorderkerktoren (85 m, groene spits, klokverlichting) bij de buitenste gracht; Atrium (90 m) als tweede | Overkant: drijvende kraan · Gordel: Noorderkerk · Lichtkwartier: Centraal met twee torens · Zuidkant: Atrium |
| Domstad | Domtoren (95 m, open lantaarn, 's nachts aangelicht) | Stationskw.: golvende overkapping · Domkw.: Dom · Malie: koepel van De Bajes · Lombok: watertoren + Ring-viaduct · Rijnstad: torenkraan 60 m |
| Maashaven | Maastoren (140 m, rode kroon) + Zwaanbrug-pyloon (één hoogte kiezen: 120 m) | Delfshaven: Molen De Hoop · Blaakhaven: Markthalboog + potloodtoren · Waalhaven: 6 gele kranen · Kop: Maastoren · De Kaap: lichtmasten van het stadion + vuurtorentje |

**Regels voor de engine en de kaart**
1. **Bakenmist**: bakens krijgen een eigen mistdichtheid van 0,3 × die van de stad en vallen buiten `far`. Dan is de Maastoren op
   1 km overdag 46% in de mist (silhouet goed leesbaar), bij gouden uur 85%. Lampen op bakens (emissie) hooguit 50% mist.
2. **'s Nachts licht**: elk groot baken heeft een eigen lichtbeeld (Domtoren aangelicht, rode kroon Maastoren, kabels Zwaanbrug,
   klok Noorderkerk). Kranen met rode toplampjes. Dat is de nachtkaart.
3. **Weenie-straten**: minstens één rechte straat per stadsdeel eindigt op het grote baken. Concreet: Stationsstraat oost
   (z ±420) van het stationsplein naar de Domtoren (±470 m, 11° boven de horizon); Damstraat van Centraal naar het Damplein met
   de Noorderkerk erachter; de Maasboulevard met de Zwaanbrug-pyloon in het verlengde.
4. **Elke plek in de stad heeft minstens één groot baken in zicht** in derde persoon, behalve in steegjes en werven (daar is het
   juist dicht en geheimzinnig). Toets in `controleer.js`: per 32 m een zichtstraal naar de drie grote bakens tegen de
   LOD2-silhouetten; minder dan 85% van de loopbare punten met zicht = waarschuwing.
5. **Bovencamera**: de minikaart toont de drie grote bakens altijd als icoon aan de rand (als een kompas). Grondtaal per stadsdeel
   moet van boven verschillen: Gordel roodbruine klinkers met iepen en groene lantaarns, Domstad okergele klinkers en
   fietsen, Maashaven zwart asfalt met rode fietspaden en tramrails in de middenberm.
6. **Straatpatroon per stadsdeel**: bogen (Gordel), krom en smal binnen een rechthoekige singel (Domstad), recht en breed
   (Maashaven). Geen stadsdeel krijgt het patroon van een ander, ook niet in de rand.

### 3.3 Dichtheid per 100 m

Elke wijk krijgt **één kern** van ±250 × 250 m (±6 ha) waar 70% van de wijkinhoud staat. Daarbuiten stille straten.

| Norm | In een kern | Buiten een kern |
|---|---|---|
| Deur (B, H of dicht met reden) per 100 m gevel | ≥ 1 | ≥ 0,3 |
| Kleine dingen (bankje, automaat, kraam, kar, tagmuur, visstek, persoon met rol) per 100 m stoep | ≥ 2 | ≥ 0,7 |
| Langste stuk loopbare route zonder iets om op `E` te drukken | 80 m (40 s lopen) | 200 m (30 s fiets) |
| Doelen in zicht (bord, deur, persoon met icoon, baken) | 2-3 | 1 |
| Voetgangers per 100 m stoep, dag | 6-10 | 1-3 |
| Verborgen hoekje | 2 per kern | 1 per 10 ha |

Rekensom: ±250 dingen op straat (18 automaten, 24 bankjes, 9 uitkijkpunten, 14 visstekken, 30 tagmuren, 36 koffers, 24 geheimen,
36 bewoners met rol, 14 wijkagenten, 14 bazen, karren, ziekenhuisposten) en 60 deuren. 70% in 14 kernen van 6 ha geeft ±2,6 per
ha, één per ±60 m. De rest over ±200 ha geeft één per ±160 m: genoeg als je fietst of rijdt. Zo haal je het ritme van punt 4
in 1 zonder elke 50 m iets neer te zetten. `controleer.js` toetst de normen per kern (lijst `kernen` in `kaart.json`).

**Wijken die plekken moeten bijkrijgen of krimpen**: Kop van de Maas krijgt Cruiseterminal (H, start klus `jacht` en smokkel)
en Maastoren-lobby met lift (B, uitkijkpunt, klus `afpersing`). Blaakhaven: alle plekken aan één strook van 400 m Maasboulevard
(Markthal, MegaPixel, Onderbank-filiaal, Maasziekenhuis, Maasstation, parkeerdek, snackkar Ali) plus één uitgaansstraat met twee
cafés. De Gordel: Rondvaartsteiger (sloep huren, nu zonder plek), Gasthuis (ziekenhuispost) en een hofje achter een deur.
Maliekwartier: atletiekbaan en park direct naast de universiteit, Bajes en Sint-Anna aan dezelfde laan.

### 3.4 Loop- en rijtijden

Eén tabel voor beide ontwerpen (04 §7 is leidend voor de animatie): lopen 2,0 · rennen 5,5 · sprint 7,5 · fiets 7 · scooter 12 ·
auto gemiddeld in de stad 11 (top 14) · Ring 25 m/s. Doelen en wat de voorgestelde kaart haalt (route = hemelsbreed × 1,3):

| Rit | Doel | 05 nu | Voorstel |
|---|---|---|---|
| Perron → Het Gat | ≤ 100 s lopen | 427 m, 3,6 min | 180 m, 90 s |
| Binnen een kern | ≤ 60 s lopen | n.v.t. | ≤ 120 m |
| Het Gat → Onderbank / Casino Royaal | ≤ 90 s fiets | 1,4 / 1,3 min | 1,3 / 1,1 min |
| Het Gat → Café De Vuurtoren | ≤ 90 s auto | 1,0 min | 1,0 min |
| Het Gat → Garage Van der Plaat | ≤ 2,5 min auto | 2,2 min | 2,0 min |
| Verste punten (Overkant ↔ Polderveld) | ≤ 3,5 min auto of 1 treinrit + 1 min | 3,3 min | 2,9 min |

Een klus die je "in de buurt" voorstelt (telefoon, "Wat nu?") ligt binnen 400 m. Een verhaalmissie mag over de hele kaart.

### 3.5 Start en de eerste minuten

- **Plaats**: perron 2 van Domstation (1110, 430). Het Gat schuift naar de noordrand van Lombok, (1140, 600), 90 m van de
  zuiduitgang. De Lombok-kern (Het Gat, Kanaalmarkt langs De Vaart, Yilmaz, Apotheek, Bokszak, Rooie Ron) ligt binnen 120 m:
  de hele eerste tien minuten spelen op 2 ha.
- **Openingsbeeld** (filmpje 12 s): de trein rijdt over de Spoorbrug (z 240) over De Vaart. Links de Gordel met de Noorderkerk,
  vooruit de Domtoren. Bij het stoppen draait de camera naar het zuiden: Maastoren en Zwaanbrug in de nevel. Drie grote
  bakens, drie stadsdelen, één beeld. Dan zakt de camera achter de schouder, kijkend naar de zuiduitgang.
- **Eerste wandeling**: route over het stationsplein, langs een rij fietsen, onder het Ring-viaduct door de markt op. Het Gat
  heeft een klein baken (neon koffiekop boven de deur) dat al vanaf het plein te zien is. De tasjesdief komt bij de uitgang.
- **Tijdlijn 05 §9 aanpassen**: 0:45 uitstappen, 2:15 bij Het Gat (90 s lopen plus de dief), daarna alles 15 s eerder.

### 3.6 Knelpunten, bruggen en tunnels

1. **Elk stadsdeel minstens drie uitgangen, waarvan twee te voet.** Overkant: pont west (x 400), pont oost (x 900), en de
   IJtunnel met een fietsbuis. De Maastunnel krijgt voetgangers- en fietsbuizen met roltrappen (ook een verborgen hoekje en een
   vluchtroute). Pont om de 60 s, oversteek 25 s.
2. **De Ring is verhoogd** tussen x 0 en 1180, met onderdoorgangen om de 160 m: hij scheidt de stadsdelen voor het oog maar
   houdt de stad doorlaatbaar te voet.
3. **Nooit alle oversteken tussen twee stadsdelen tegelijk dicht.** Hooguit één open brug per stadsdeel tegelijk; bij 5 sterren
   blijft één sluiproute open (werfkelders, Maastunnel-buis of sloep). Pont en waterbus helpen alleen tot 2 sterren; vanaf 3
   wacht een politieboot aan de overkant.
4. **Oversteken als baken**: elke grote brug heeft een eigen vorm en kleur (Zwaanbrug wit met schuine pyloon, Rode Brug
   rood vakwerk, De Hef groen met twee torens, Rijnstadbrug lage boog). Dan weet je aan de brug waar je de Maas overstak.

### 3.7 Verborgen hoekjes

Regel: binnen 30 m van een hoofdroute, ingang half zichtbaar (half achter iets, zoals bij Nintendo), altijd een beloning
(koffer, geheim, uitzicht, sluiproute). Minstens twee per kern. Lijst om mee te beginnen: hofje achter een groene deur (Gordel),
woonboot zonder naam, dakterras boven de Gouden Draak, kruipruimte onder de Smalle Brug, werfkelder nr. 9, binnenplaats van het
Stadhuis, rangeerterrein (later), plek onder het Ring-viaduct in Lombok, achterkant van de Markthal, Maastunnel-buis, kraan 4
(Waalhaven), kantine van De Sloop, steiger onder de Zwaanbrug, Kaapse haven bij laag water, bouwkeet De Kraan, stuk dijk bij
de uiterwaarden.

### 3.8 Wat bij de lancering af is en wat later opengaat

**Bij de lancering**: de hele kaartvorm van 3.1 (alle wegen, water, bruggen, blokken via het bouwscript), alle 14 wijken
met hun kern op de norm van 3.3, alle 60 deuren, alle bakens. De bouwblokken buiten de kernen zijn goedkoop (bouwscript met
`zaad`); de dure inhoud is met de hand geplaatst en die komt in de kernen.

**Binnen de rand gereserveerd, met bouwhekken en kranen in de wereld** (geen tekst "nog niet", gewoon een bouwplaats; er
een hekje over klimmen mag en levert soms een koffer op):

| Gebied | Opent | Wat erbij komt |
|---|---|---|
| Rangeerterrein, Stationskwartier noord (±5 ha) | update 1 | trammuseum en remise, straatrace-start, 2 plekken |
| Overkant west, loodsen (±5 ha) | update 2 | Werfterrein: feesten, stadsevenementen, nachtmarkt |
| Rijnstad-Zuid kavels | groeit bij aankoop (bestaand) | panden van spelers |
| Polderveld voor VIP | nooit binnen; platform alleen tijdens de klus `jet` | |

Geen hele stadsdelen dicht voor VIP: wie betaalt, ziet de hele stad. De stapsgewijze opening van GTA III gebruiken we voor
inhoud (lijn B opent na A2, lijn C na B2), niet voor ruimte.

### 3.9 Beoordeling per wijk

| Wijk | Eigen gezicht | Baken | Dichtheid nu | Oordeel en wijziging |
|---|---|---|---|---|
| Overkant | sterk (loodsen, graffiti) | zwak | redelijk, maar alleen per pont | voldoende; tweede pont, fietsbuis, kraan als baken |
| De Gordel | sterk | ontbreekt | dun (water) | Noorderkerk, Rondvaartsteiger, Gasthuis, hofje; Damplein als kern |
| Lichtkwartier | sterk | goed (Centraal) | goed | goed; houden |
| De Zuidkant | redelijk | goed (Atrium) | redelijk | Stadsmuseum hierheen (of uit de herkenningspunten) |
| Stationskwartier | redelijk | redelijk | redelijk | Domstation iets zuidelijker; rangeerterrein reserveren |
| Domkwartier | sterk | sterk (Dom) | goed | goed; weenie-straat naar de Dom |
| Maliekwartier | zwak (laan, losse gebouwen) | zwak | dun | krimpen naar 21 ha; Bajeskoepel als baken |
| Lombok | sterk | zwak | goed | Het Gat naar de noordrand; watertoren |
| Rijnstad | zwak, gesplitst over de rivier | redelijk (kraan) | dun | geheel noord van de rivier; zuid alleen kavels |
| Delfshaven | sterk | goed (molen) | dun | Maastunnel-buis; Dokter Verbeek hier zichtbaar maken |
| Blaakhaven | sterk | goed | zeer dun | krimpen naar 20 ha, plekken in één strook |
| Waalhaven | sterk | sterk (kranen) | goed | goed; politiedepot hier aangeven |
| Kop van de Maas | sterk (skyline) | sterk | leeg (1 deur) | +2 VIP-plekken, krimpen naar 15 ha |
| De Kaap | sterk | redelijk | dun | vuurtorentje en stadionlichten als baken |
| Polderveld (HR) | apart | verkeerstoren | dun, mag | baan binnen de kaart |

## 4. Wat eruit kan en wat moet blijven

**Eruit**: de banden-indeling van 04 §5.9; de maat 2400 × 1600; Rijnstad aan twee kanten van de Maas; de landingsbaan buiten
de kaart; 19 × 13 chunks; "kaart oversteken te voet ±7 minuten"; de lege helft van Blaakhaven en Maliekwartier.
**Blijven**: water en Ring als randen, de L-indeling, start op Domstation, het spoor als snelreis, De Hef en de pont als
knelpunt met gameplay, de werfkelders, geheimen zonder markering.

## 5. Vijf beslispunten voor de hoofdontwerper

1. **Kaartmaat 2048 × 1536 m (16 × 12 chunks) met de L-indeling van 05.** Advies: vastleggen in 04 §0.3 en 05 §1.1 en de svg
   herschalen. Risico als we het niet doen: bouwscript, `kaart.json`, missie-ankerpunten en svg lopen uit elkaar; elk getal
   in een ankerpunt moet later opnieuw.
2. **Kernen met een dichtheidsnorm, getoetst door `controleer.js`.** Advies: tabel 3.3 overnemen. Risico: een mooie maar
   lege stad, spelers die alleen nog snelreizen.
3. **Bakens in drie maten, met bakenmist en nachtlicht.** Advies: 3.2 punt 1-5 in het engine-ontwerp. Risico: overdag zie je
   de Maastoren niet, 's nachts niets verder dan 300 m; de speler leeft op de minikaart.
4. **De buitenrand ligt vast; uitbreiding binnen de rand achter bouwhekken.** Advies: rangeerterrein en Overkant-west
   reserveren. Risico: een update die de kaart vergroot breekt `kaart-256.png`, opgeslagen posities en de mentale kaart.
5. **Elk stadsdeel drie uitgangen waarvan twee te voet, en nooit alles dicht.** Advies: Maastunnel-buis, tweede pont,
   verhoogde Ring, regel 3.6.3. Risico: spelers die bij 4-5 sterren op Overkant of in Delfshaven vastzitten en afhaken.

## Bronnen

- Wikipedia, *The Image of the City*: https://en.wikipedia.org/wiki/The_Image_of_the_City
- Boakye, Tsien, Awosanya, Mawhorter, *The Image of the Open World Game*: https://cs.wellesley.edu/~pmwh/mvmap/papers/open_world_elements/open_world_elements.html
- Justin Reeve, *Realism and Legibility in Open-World Level Design*: https://gamedeveloper.com/design/realism-and-legibility-in-open-world-level-design
- Robert Yang, *Open world level design: spatial composition and flow in BotW*: https://www.blog.radiator.debacle.us/2017/10/open-world-level-design-spatial.html
- Game Maker's Toolkit, *How Nintendo Solved Zelda's Open World Problem*: https://gmtk.substack.com/p/how-nintendo-solved-zeldas-open-world
- Scott Rogers, *Everything I Learned About Level Design I Learned from Disneyland*: https://craphound.com/disneylandleveldesign.txt
- Game Developer, *What Mario Learned From Mickey Mouse, part 3*: https://gamedeveloper.com/design/what-mario-learned-from-mickey-mouse---part-3-decision-making-and-weenies
- MY.GAMES, *How to make an exciting Open World: the POIs Diversity Rule*: https://medium.com/my-games-company/how-to-make-an-exciting-open-world-the-pois-diversity-rule-90de6d748eac
- Game Developer, *The importance of content spacing and level design in free-roam games*: https://gamedeveloper.com/design/the-importance-of-content-spacing-and-level-design-in-free-roam-games-
- GamesRadar, *AC Shadows ... points of interest every 50 meters*: https://www.gamesradar.com/games/assassin-s-creed/assassins-creed-shadows-forced-ubisoft-to-craft-the-crap-out-of-its-new-style-open-world-ensuring-you-wont-have-points-of-interest-every-50-meters
- PC Gamer, *Like a Dragon ... compact memorable open worlds*: https://pcgamer.com/games/action/a-unique-aspect-of-japanese-architecture-turned-out-to-be-a-key-reason-the-like-a-dragon-games-can-reuse-assets-so-effectively-and-deliver-more-compact-memorable-open-worlds-than-western-cities
- Insider Gaming, *A list of every GTA map and its size*: https://insider-gaming.com/a-list-of-every-gta-map-and-its-size/
- GTA Intel, *GTA III's Liberty City: the three islands explained*: https://gtaintel.com/news/gta-3-liberty-city-three-islands-explained
