# Specialist 05-06 · Bewoners en straatleven

Advies aan de hoofdontwerper van 05 (stadswereld). Gelezen: BRIEF, `00-koers.md`, inventaris 07, `05-stad-wereld.md` (§5, §4.5,
§6), `04-stad-engine.md` (§6, §7.3, §11), `06-karakter-kleding.md` (§2.4, §5.2), en de code `stad-game.js:11,150-170`,
`stad-npc.js` (heel), `stad-volk.js:132-262`. Speltijd: 1 speldag = 4 echte uren, 1 speluur = 10 echte minuten (`stad-game.js:32-34`).

## 1. Wat de beste praktijk is

| # | Bron | Wat we overnemen |
|---|---|---|
| 1 | *Massive Crowd on Assassin's Creed Unity: AI Recycling*, GDC 2015, https://www.gdcvault.com/play/1022141/Massive-Crowd-on-Assassin-s | Harde plafonds per laag (40 volledig gesimuleerd, 120 met hoog model, rest goedkoop) en een pool die een goedkope figuur ongemerkt inruilt voor een dure. |
| 2 | *Crowds in Hitman*, GDC 2012, https://gdcvault.com/play/1015315/Crowds-in-Hitman | Een menigte waarin je elk individu kunt beïnvloeden, maar met één gedeeld gedragsmodel en een vast budget. |
| 3 | D. Graham, *Breathing Life into Your Background Characters*, Game AI Pro, http://www.gameaipro.com/GameAIPro/GameAIPro_Chapter36_Breathing_Life_into_Your_Background_Characters.pdf | Rooster = blokken per tijd (lichte hiërarchische toestandsmachine), sjablonen met alleen afwijkende velden, overgangstijden met spreiding, dingen per *soort* (bank, kraam) in plaats van per object, reactielaag die het rooster onderbreekt en daarna hervat. "Vier of vijf mensen verkopen geen stad, twintig tot dertig wel." |
| 4 | R. Zubek, *1000 NPCs at 60 FPS*, Game AI Pro 3, http://www.gameaipro.com/GameAIPro3/GameAIPro3_Chapter34_1000_NPCs_at_60_FPS.pdf | Kies een kort script, zet het als rij acties klaar en kijk pas weer rond als de rij leeg is. Geen honger- of moeheidsmeters: spelers zien de reden niet en het is niet te debuggen. |
| 5 | De Sevin e.a., *Smart Zones to Create the Ambience of Life*, Game AI Pro 2, http://www.gameaipro.com/GameAIPro2/GameAIPro2_Chapter11_Smart_Zones_to_Create_the_Ambience_of_Life.pdf | Plekken met rollen: hoofdrol, bijrol, figurant (kraam: koopman, klant, kijker). Een scène start pas als de hoofdrol bezet is; figuranten mogen vrij weg. |
| 6 | H. Skubch, *Ambient Interactions*, Game AI Pro 3, http://www.gameaipro.com/GameAIPro3/GameAIPro3_Chapter35_Ambient_Interactions_Improving_Believability_by_Leveraging_Rule-Based_AI.pdf | Kleine scènes met 2-4 rollen, gestuurd door de plek; de speler stapt erin via een icoon. |
| 7 | B. Sunshine-Hill, *AI Level-of-Detail with the LOD Trader*, Game AI Pro, http://www.gameaipro.com/GameAIPro/GameAIPro_Chapter14_Phenomenal_AI_Level-of-Detail_Control_with_the_LOD_Trader.pdf | Detail naar *kans dat de speler het merkt*, niet alleen naar afstand. Drie soorten fouten: onmogelijke toestand, sprong ten opzichte van wat je zag, en doelloos gedrag op lange termijn. |
| 8 | G. Pentheny, *Efficient Crowd Simulation for Mobile Games*, Game AI Pro, http://www.gameaipro.com/GameAIPro/GameAIPro_Chapter24_Efficient_Crowd_Simulation_for_Mobile_Games.pdf | Op telefoons: weinig stuurkrachten met voorrang en een kracht-plafond, buren via een raster, kwadraten in plaats van wortels. |
| 9 | *One Draw Call, Massive Crowd*, three.js forum, https://discourse.threejs.org/t/one-draw-call-massive-crowd-performance-engineering-in-three-js/89928 | Eén InstancedMesh, kleur en vlaggen per instance gepakt, beweging in de shader, verre figuren minder vaak bijwerken. |
| 10 | *Pedestrian*, GTA Wiki, https://gta.wiki/w/Pedestrian | Soorten per wijk en per uur (postbode 7-9 uur, straatrovers 's nachts), schuilen bij regen, filmen en bellen bij misdaad. |
| 11 | *Breaking down GTA V's pedestrian dialogue system*, https://gamedeveloper.com/design/breaking-down-gta-v-s-pedestrian-dialogue-system-an-analysis-with-speculative-examples | Zinnen per soort en per situatie (groet, botsen, te dichtbij, wapen gezien, geschrokken), zonder plaatsnamen zodat ze overal passen. |
| 12 | *Passive festival data*, Stardew Valley wiki, https://stardewvalleywiki.com/Modding:Passive_Festival_data | Een marktdag is een roosteroverschrijving met een sleutel (`markt_za`) die voor het gewone rooster gaat. |
| 13 | *The Passage of Time in Hyrule* (Majora's Mask), https://www.zeldadungeon.net/the-passage-of-time-in-hyrule/ | Personages met een eigen dagloop en een eigen probleem zijn de reden om terug te komen. |

Samengevat: **gelaagd gedrag** (rooster → bezigheid → reactie), **gelaagd tekenen** (weinig duur, veel goedkoop), **plekken die
het werk doen** in plaats van slimme hoofden, en **doelen** in plaats van dwalen.

## 2. Toets

**Goed in de huidige code (houden):**
- Getuigen (`stad-npc.js:197-207`): belkans = soort × masker × respect × band × eigen wijk, hooguit 2 bellers, de beller kun je
  nog tegenhouden binnen 2,3 m (`:163`). Leesbaar, eerlijk, spannend. Kern van het straatleven.
- Herkenning (`stad-volk.js:238-262`): groeten bij band ≥ 10, met een boog om je heen bij angst, foto's vragen bij bekendheid.
  Precies "reacties op de speler" en goedkoop: één keer per persoon, met afkoeltijd.
- Soorten met `wallet`, `tough`, `call` (`stad-npc.js:17-54`): één tabel stuurt buit, verzet en belkans.
- Reacties op emotes (`:270-284`) en de beroofde die later zelf belt (`:233`).

**Fout of zwak in de code:**
1. Dwalen zonder doel: voetgangers kiezen op elk kruispunt een willekeurige richting van vier (`stad-game.js:161-163`). Dat is
   fout 3 van bron 7: na een minuut zie je dat niemand ergens heen gaat.
2. Verschijnen in beeld: een vervanger komt op 35-80 m van de speler (`stad-game.js:154`), ook vóór de camera. Op de nieuwe
   schaal staat iemand op 40 m midden in beeld. Altijd buiten beeld of uit een deur.
3. Alles elke frame: `npcBrain` is een keten van ±30 `if (st===…)` voor alle 38 NPC's (`stad-npc.js:156-189`), `ambient` zoekt
   gesprekspartners met `G.NPC.find` (O(n²), `:150`). Bij 60-140 voetgangers te duur.
4. Elk systeem kijkt zelf: getuigen (`los` per NPC), politie, missiekegels en herkenning hebben elk eigen zichtcode
   (inventaris 07 §4.3 punt 21).
5. Praatmenu met tot 9 keuzes (`stad-npc.js:251-266`): op een telefoon twee schermen vol, en compliment of grap levert 1-2 respect.
6. Teksten en tips verwijzen naar de oude kaart en naar Amsterdam ("waar is de Dam?", Oostland, Noorderpark: `:20,55`).
7. Wijkalarm zakt op echte tijd (`setInterval` 60 s, `:238`), niet op speltijd; blijft lopen tijdens pauze.

**Zwak in het concept-ontwerp (`05-stad-wereld.md`):**
1. §5.1 zegt "36 in totaal", maar de tabel telt **50**: 4 opdrachtgevers, 4 helers/spel, 3 kramen/bar, advocaat, dokter, 5 crew,
   2 winkeliers, 14 wijkagenten, 14 wijkbazen, Benny en Wout. Planning (12 bd voor bewoners) is op 36 gemaakt.
2. Geen enkel rooster. "Op dezelfde plek (of volgens een vast schema)" zonder schema; geen dagdelen, geen marktdag.
3. §5.2 noemt 16 soorten, maar koffiekar, snackkar, visboer, dobbelaar, racer en heler zijn personages, geen soorten.
4. Terrassen, duiven, fietsers als mensen, wachtenden bij de tram: komen nergens voor. De engine (§7.3) heeft trams en fietsers
   als verkeer; niemand regelt wat mensen ermee doen.
5. Reacties: alleen getuigen die bellen. Uitwijken, schrikken, filmen, opzij springen voor een auto, schuilen bij regen ontbreken.
6. Rico (straatracer, `stad-npc.js:51`) start de 6 races maar staat niet in §5.1. De 72 bekenden uit `stad-volk.js` verdwijnen,
   terwijl band en gunsten (§5.3) wel blijven: zonder bekenden heeft de band geen dragers.
7. Engine (§6.1) en karakter (§2.4) spreken elkaar tegen over LOD0: <15 m met 1 draw call per persoon, of <12 m met 3 draw calls.
   12 personen × 3 = 36 van de 110 draw calls op een telefoon. Dat past niet.

## 3. Aanbevelingen

### 3.1 Drie lagen gedrag, één brein

```
laag 1  ROOSTER    welk blok nu (dagdeel, weekdag, marktdag)  → doel: plek-soort + rol      (1× per speluur of bij spawn)
laag 2  BEZIGHEID  actierij naar het doel: lopen, wachten, plek gebruiken                     (bij lege rij)
laag 3  REACTIE    prikkel boven drempel → reactietoestand; na afloop rij hervatten of nieuw doel (bij prikkel)
```
Een voorbijganger is een **doel-loper**: hij komt uit een *bron* (deur, stationsuitgang, tramhalte, hoek buiten beeld) en gaat
naar een *doel* van zijn soort (kantoor, kraam, terras, halte, huisdeur). Onderweg hooguit één bezigheid. Bij het doel verdwijnt
hij naar binnen of gaat hij zitten. Zo loopt iedereen ergens heen, en ochtendspits is gewoon "bronnen = woonstraten, doelen =
station en kantoren".

### 3.2 Toestandsmachine voorbijganger

| Toestand | Wat je ziet | Erin via | Eruit naar |
|---|---|---|---|
| LOPEN | stoeppad naar doel, tempo per soort | spawn, einde andere toestand | WACHTEN, BEZIG, AANKOMST, reactie |
| WACHTEN | staan bij zebra, halte, etalage (2-6 s) | rood licht, tram komt, etalage-plek | LOPEN |
| BEZIG | plek gebruiken: bank, terras, kraam, pinautomaat, bellen, duiven voeren | plek-soort vrij binnen 25 m | LOPEN (na 20-90 s) |
| PRATEN | met andere NPC (plek-scène, 2 rollen) | plek start scène | LOPEN |
| AANKOMST | deur in, of blijven zitten | doel bereikt | verdwijnt (pool) |
| KIJKEN | hoofd en schouders naar prikkel, 1,5-3 s | prikkel 1-2 | vorige toestand |
| GROETEN / BOOG | zwaai of knik / ontwijken met hoofd omlaag | herkenning (`stad-volk.js:242-251`) | vorige |
| SCHRIKKEN | sprong of terugdeinzen 0,6 s | prikkel ≥ 3 | VLUCHTEN, BUKKEN, BELLEN, FILMEN, VERZET |
| VLUCHTEN | rennen weg van de bron, 4-8 s | ernst ≥ 3, lage moed | AANKOMST (dichtstbijzijnde deur) of LOPEN |
| BUKKEN | ineengedoken, handen op hoofd, 5 s | ernst ≥ 4, geen vluchtweg | VLUCHTEN |
| BELLEN | telefoon aan oor, 2,5-6 s, icoon op minikaart | belkans (formule blijft) | VLUCHTEN; tegengehouden → VLUCHTEN |
| FILMEN | telefoon omhoog, 6-10 s | ernst 2-4, soort student/toerist | LOPEN; telefoon afpakken → kleine misdaad |
| VERZET | duwen of slaan (bestaand `fight`) | `tough` > wapenwaarde | VLUCHTEN |
| HANDEN OMHOOG | bestaand `handsup` | beroven | VLUCHTEN |
| VOLGEN | bestaand `follow` (oma helpen, crew) | gesprek | LOPEN |

Vaste personages gebruiken dezelfde machine, met een rooster in plaats van bron en doel, en reageren nooit met VLUCHTEN naar een
deur buiten hun eigen blok: ze keren terug naar hun plek zodra de prikkel weg is (`home`, bestaand).

### 3.3 Prikkels: één bus voor alles

`prikkel(soort, x, z, ernst, bron)` wordt één keer gegooid; de bus deelt hem op 10 Hz uit aan NPC's binnen de straal (raster van
16 m). Getuigen, politie, herkenning, duiven en missiebewakers lezen allemaal deze bus; zicht via één `ziet(a, b)` met cache per
tick (oplossing voor inventaris 07 §4.3 punt 21).

| Prikkel | Ernst | Straal (dag/nacht) | Reactie (meest gekozen) | Gevolg | Plafond |
|---|---|---|---|---|---|
| Speler rent of fietst dicht langs | 1 | 3 m | uitwijken op 2,0 m i.p.v. 1,1 m, soms "Kijk uit!" | geen | 1 zin per 6 s |
| Speler botst ertegen | 2 | 1 m | struikelen 0,8 s, KIJKEN, scheldzin | band −1 bij bekende | |
| Speler staat > 4 s stil op < 1,5 m | 1 | 1,5 m | KIJKEN, "Kan ik je helpen?", dan wegstappen | geen | |
| Emote | 0 | 9,5 m | bestaand (zwaaien, dansen, oma) | respect ≤ 8 | bestaand |
| Wapen in de hand | 3 | 12/8 m | SCHRIKKEN → VLUCHTEN; bendelid kijkt | gezien-meter +, bellen mogelijk | |
| Klap, val, knock-out | 4 | 14/10 m | SCHRIKKEN, BELLEN, FILMEN | sterren 1 | 2 bellers, 2 filmers |
| Schot | 5 | 40/30 m | iedereen VLUCHTEN of BUKKEN | sterren 2+ | |
| Straatmisdaad gezien | 3 | 14/10 m | bestaande getuigenformule | bestaand | 2 bellers |
| Auto op de stoep of hard langs | 4 | 8 m | opzij springen 0,5 s, schelden | band −2 bij geraakte bekende | |
| Sirene, politie rent | 2 | 30 m | KIJKEN naar de politie, niet naar jou | geen | |
| Bekende of beroemde speler | 1 | 5,2 m | GROETEN, BOOG, foto (bestaand) | band, faam | afkoel 1,5-2,4 s (bestaand) |
| Regen begint | n.v.t. | stad | 30% naar overkapping of deur, paraplu's (decor) | dichtheid × 0,6 | |

**Filmen** is nieuw en het enige echte risico naast bellen: een filmer die 8 s ongestoord filmt, zet je 1 speluur op de lijst
"herkend" (agenten zien je op 16 m i.p.v. 10 m) en komt in De Stadsbode (faam +2). Telefoon afpakken (`E`) stopt het, maar telt als
straatmisdaad met ernst 2. Bellen blijft de bestaande formule; de 112-beller blijft tegen te houden.

### 3.4 Hoeveel in beeld en hoe de rest goedkoop is

Totalen sluiten op de engine-tabel (§11.4: 35 / 60 / 100 / 140). Ik verdeel ze per LOD en zet er goedkope lagen naast.

| Klasse | LOD0 (<15 m) | LOD1 (15-45 m) | LOD2 (45-110 m) | Brein | Decor-mensen | Fietsers | Duivenzwermen |
|---|---|---|---|---|---|---|---|
| telefoon laag | 6 | 16 | 13 | 10/5/1 Hz | 20 | 4 | 2 |
| telefoon midden | 8 | 24 | 28 | 10/5/1 Hz | 40 | 6 | 4 |
| telefoon hoog | 12 | 36 | 52 | 15/5/2 Hz | 60 | 8 | 6 |
| desktop | 12 | 50 | 78 | 15/10/2 Hz | 80 | 10 | 8 |

- **LOD0 is altijd één draw call per persoon** (engine §6.1), dus de 3 draw calls uit karakter §2.4 samenvoegen (ogen en glans
  als vertexkleur). Volgorde voor een LOD0-plek: speler, gesprekspartner, missiefiguur, vast personage, dichtstbije in beeld,
  dichtstbije achter de camera als laatste (bron 7: wat je ziet telt, niet wat dichtbij is). Overgang met marge: erin op 13 m,
  eruit op 17 m; hooguit één nieuwe LOD0-bouw per frame (±2 ms, engine §6.1), anders wacht hij een frame op LOD1.
- **Brein naar laag**: LOD0 beslist op 10 Hz, LOD1 op 5 Hz, LOD2 op 1 Hz; beweging wordt elke frame geïnterpoleerd. Uitwijken
  (stuurkrachten met voorrang, bron 8) alleen LOD0 en LOD1. LOD2 overlapt, niemand ziet het op 60 m.
- **Decor-mensen** (geen brein): terrasgasten, wachtenden bij de tramhalte, mensen op bankjes, klanten bij kramen, publiek bij het
  stadion. Vaste poses als instances (LOD1/LOD2-geometrie, schommelen en knikken in de shader). Ze worden pas een echte NPC als je
  binnen 6 m komt of een prikkel ≥ 3 ze raakt; dan neemt een poolfiguur de plek over in dezelfde pose (bron 1). Ze tellen niet
  mee in de 60 maar wel in het driehoekenbudget (±60 per stuk op LOD2).
- **Fietsers** horen bij het verkeer (engine §7.3, rijstrook, IDM), niet bij de voetgangers. Ze bellen als je op het fietspad loopt
  (prikkel 1), vallen als je ze raakt (dan worden ze een voetganger met prikkel 4) en zijn in Domstad 3× zo talrijk.
- **Duiven**: zwerm van 6-12 als één InstancedMesh, vleugels in de shader. Drie toestanden: pikken, opvliegen (speler < 3 m, rennen
  < 6 m, schot < 30 m), landen na 8-15 s op een punt binnen 20 m. Spelregel: **een opvliegende zwerm is een prikkel 2** voor
  bewakers binnen 15 m. Wie sluipt, loopt eromheen. Kost vrijwel niets en geeft sluipen een extra laag.
- **Trams**: engine §7.3. Bij een halte stappen 0-4 poolfiguren uit (bron) en lossen wachtende decor-mensen op (doel).
- **Wat je niet ziet bestaat niet**: geen simulatie van onzichtbare mensen. Per straatdeel een doel-dichtheid; ligt het aantal in
  de ring 30-120 m eronder, dan spawnt de pool uit een bron buiten beeld. Vaste personages buiten 200 m staan alleen als
  `{blok, plek}` in hun rooster; bij binnenkomst worden ze op de plek van hun huidige blok gezet (geen sprong die je zag, bron 7).
- **Geluid** draagt de rest: een geroezemoes-laag met volume = doel-dichtheid van de straat, markt- en terrasgeluid per plek.

### 3.5 Dagritme per dagdeel en stadsdeel

Dagdelen in speltijd: **nacht** 00-06 (60 min echt), **ochtendspits** 06-09 (30 min), **dag** 09-16 (70 min), **avondspits** 16-19
(30 min), **avond** 19-24 (50 min). Dichtheid = personen per 100 m stoep (engine §6.3), × 0,6 bij regen.

| Dagdeel | Grachtengordel | Domstad | Maashaven |
|---|---|---|---|
| nacht | 4; uitgaanspubliek en zwervers in Lichtkwartier (12), Gordel stil, bendeleden ×2 | 3; studenten op de fiets, Lombok leeg, nachtbus | 2; havenploeg in Waalhaven (wisseling 06:00), De Kaap cafés (8) |
| ochtendspits | 8; forensen naar Zuidkant, bezorgers | 14; forensen station → kantoren, scholieren, fietsers ×3, Luigi druk | 10; havenwerkers per pont en tram, forensen Blaakhaven |
| dag | 12; toeristen ×3, rondvaartboten, terrassen vol vanaf 11 | 10; winkelend publiek, markt in Lombok (24 bij de kramen), studenten | 9; zakenmensen Kop van de Maas, toeristen Markthal, vrachtverkeer |
| avondspits | 10; forensen terug, eerste uitgaanders | 14; spiegelbeeld ochtend | 10; spiegelbeeld ochtend |
| avond | 11; terrassen en Lichtkwartier, toeristen ×1,5, zakenmensen bij casino | 7; terrassen op de werven, studenten | 6; Maasboulevard en De Kaap, wedstrijdpubliek bij het stadion |

**Mix per stadsdeel** (gewichten zoals `archFor`, `stad-npc.js:57-71`, maar per stadsdeel en dagdeel in data):
Gordel = toerist, zakenmens, uitgaanspubliek, rijke oudere; Domstad = student/fietser, forens, oudere, marktbezoeker, scholier;
Maashaven = havenwerker, forens, zakenmens, toerist bij de Markthal, bendelid in Waalhaven. Kleding volgt (§3.7).

**Weekritme** (speldag-nummer mod 7, voor iedereen gelijk want de speldag hangt aan de echte klok):
- **Marktdag**: Kanaalmarkt elke speldag 07-14 met 6 kramen; op **za** 12 kramen, 2× zo druk, zakkenrollen +20% buit, Rooie Ron
  koopt 10% beter. Roostersleutel `markt_za` gaat voor het gewone blok (bron 12).
- **vr en za**: Lichtkwartier en De Kaap 's avonds ×1,5, extra agenten te voet.
- **zo**: geen forensen, toeristen ×1,3, terrassen al vanaf 10:00.
- **wedstrijd** (Maasstadion, vaste speltijden uit §2.1): 1 speluur ervoor en erna stromen van 30-50 figuren over de Maasboulevard
  (LOD2 en decor), tram vol.

### 3.6 Vaste personages: plek, rooster, reden om terug te komen

Regel 1: **niemand met een functie is langer dan één dagdeel onbereikbaar**, en de telefoon (Contacten) zegt altijd waar iemand
nu is ("Ron staat tot 14:00 op de markt, daarna achter Het Gat"). Een speluur is 10 minuten: wie moet wachten, haakt af.
Regel 2: elk vast personage heeft **één ding dat per speldag verandert** (een vraag, een prijs, een gerucht). Dat is de reden om
terug te komen; een vaste plek alleen is dat niet.

Ik adviseer twee lagen: **22 hoofdpersonages** (eigen gezicht, eigen teksten, eigen rooster) en **28 wijkfiguren** (agent en baas
per wijk, uit 3 sjablonen met eigen naam en gezicht). Plus **42 buren** (3 per wijk) uit `stad-volk.js`, gemaakt uit een vaste zaad:
zij dragen de band en de gunsten en zijn gewone voorbijgangers in hun wijk die je herkent.

### 3.7 Uiterlijk met hetzelfde personage-model

- `persoon.willekeurig(zaad, {soort, deel, dagdeel})` uit karakter §5.2, met een **kledingfilter per soort**: zakenmens alleen
  pak, overhemd, nette schoenen; havenwerker werkjas, werkbroek, hesje 's ochtends; student hoodie, rugzak, sneakers. Kleur uit het
  vaste palet, per stadsdeel een voorkeur (Gordel donker en nette tinten, Domstad rood en oker, Maashaven grijs, blauw en geel).
- Het zaad is `hash(bron-id, speldag, volgnummer)`: dezelfde forens loopt morgen weer, maar niet elke minuut een nieuwe kloon.
- LOD1 zijn 6 delen met eigen kleur, LOD2 2 kleuren: kies de **silhouet-stukken** (hoed, capuchon, rugzak, lang haar, jas tot de
  knie) zo dat ze op LOD1 blijven bestaan. Een menigte leest op silhouet, niet op details.
- Vaste personages hebben een met de hand gemaakte spec uit de catalogus en altijd voorrang op LOD0 binnen 15 m.
- **Kleding is informatie**: een agent in burger draagt de dienstschoenen en een oortje (karakter-detail op LOD0), zodat goed kijken
  loont bij Handel (§3.2 concept). Spelers met dezelfde jas als een soort (havenjas in Waalhaven) krijgen −10% gezien-meter daar.

### 3.8 Korte gesprekken die iets opleveren

Vorm: 1-3 regels van de ander, **hooguit 3 keuzes + "Laat maar"** (past op een telefoon zonder scrollen). Elke keuze levert één
ding: band, respect, tip, geld, korting of toegang. Per persoon per speldag één gesprek met opbrengst; daarna één losse zin.

| Wie | Keuze → opbrengst |
|---|---|
| Voorbijganger | De weg vragen → route; Praatje → band +2 (bekende) of 30% kans op een gerucht; Zakkenrollen / Beroven (bestaand) |
| Toerist | Foto maken → €3-15, respect +2; Verkeerde weg wijzen → €0, toerist komt 2 min later boos terug (grap, band −) |
| Oudere | Boodschappen dragen (VOLGEN 8 s) → €2-12, respect +5 (bestaand) |
| Zwerver | €10 geven → tip naar een koffer of geheim op de kaart (bestaand `pakketTip`) |
| Luigi (ochtend) | Koffie €3 → energie +4 en het gerucht van de dag; "Wat hoor je?" (band ≥ 25) → plek van een geheim |
| Rooie Ron | Verkopen; "Wat zoek je vandaag?" → dagvraag (soort spul +20%); Afdingen (Charisma) → +5% of hij is een uur chagrijnig (−5%) |
| Wijkagent | Koffie drinken (dagklus) → band +5; Omkopen (bestaand); Doorlopen |
| Bendelid | Intimideren (bestaand); Wegsturen in je eigen wijk → respect +3 |

Kleding telt zichtbaar mee: naast een keuze staat een klein kledingicoon als je outfit de kans verhoogt of verlaagt.

### 3.9 Pseudocode van één tick

```js
for (const n of pool.actief) {                      // 60 op telefoon midden
  if (!tijdVoor(n, HZ[n.lod])) continue;            // 10/5/1 Hz
  const p = prikkels.sterksteVoor(n);               // één bus, raster 16 m
  if (p && p.ernst >= SOORT[n.soort].drempel) { n.reactie = kiesReactie(n, p); continue; }
  if (n.reactie) { if (!n.reactie.loop(dt)) n.reactie = null; continue; }
  if (!n.rij.length) n.rij = n.vast ? rooster.rij(n, speltijd) : doelloper.rij(n, deel, dagdeel);
  n.rij[0].loop(dt) || n.rij.shift();
}
```

## 4. Beoordeling van de vaste bewoners

| Wie | Oordeel | Plek en rooster (speltijd) | Reden om terug te komen |
|---|---|---|---|
| Ome Joop | houden | Het Gat 10-02; nacht boven het café, bellen kan | lijn A, klussenbord, "Wat nu?" |
| Kees Brouwer | houden | kade De Kaap 06-10 bij de vissers, De Vuurtoren 12-03 | lijn B; 's ochtends een smokkeltip |
| Madame Lin | houden | theehuis achter Casino Royaal 14-04 | lijn C; dagelijks één casinogerucht |
| Meneer Kroon (HR) | houden | De Kroon 20-04; overdag "op afspraak" via telefoon | lijn D, Kroonklussen |
| Rooie Ron | houden | Kanaalmarkt 07-14, busje achter Het Gat 15-01 | dagvraag, za betere prijs |
| Ome Henk | houden | Molen De Hoop 09-21 | dure spullen en auto-onderdelen |
| heler Het Contact | toevoegen (Oude Wim doet het) | Lichtkwartier 20-06 | dekt de nacht: samen 24 uur heling |
| Ouwe Jaap | houden | viskraam Delfshaven 05-13, daarna vissen op de kade | visboek, geruchten naar geheimen |
| Snelle Eddy | houden | De Vuurtoren 18-04 | dobbelen met dagplafond |
| Luigi | houden | koffiekar Domplein 06-15 | ochtendspits, gerucht van de dag |
| Ali | houden | snackkar Maasboulevard 16-03 | eten in de nacht, wedstrijdroddel |
| Dirk | licht houden | bar Het Gat 16-02 | ontspannen; achterkamer na A8. Geen eigen gesprekken |
| Fatima Bakkali | houden | Paleis van Justitie 09-17; daarbuiten telefoon +50% | borg, zittingen; tijd geeft een keuze |
| Dokter Verbeek | houden | achterdeur Delfshaven 20-06 alleen | herstel zonder hitte; nachtritme maakt hem bijzonder |
| Sanne, Pixel, Bram, Noor, Oude Wim | houden | Sanne garage Lombok 08-18; Pixel De Wolf 18-08 (slaapt overdag); Bram De Kooi 17-01; Noor Lichtkwartier 19-05; Wim Het Contact 14-06 | ronselen, kleine opdracht, crew-level |
| Mevrouw Bakx | houden | kledingzaak 09-18 | eerlijk outfit-advies, nieuwe collectie per week |
| Van Gelder | samenvoegen tot functie | juwelier 10-18 (paneel) | alleen de reactie "zenuwachtig bij hitte" blijft |
| 14 wijkagenten | sjabloon (streng, lui, omkoopbaar) | dienst 07-19 te voet op een ronde van 3-4 punten, koffie om 10:00 vast; nacht in de auto | band, omkopen, dagklus "koffie" |
| 14 wijkbazen | sjabloon met eigen stek | vaste stek per dagdeel (markt, café, kade) | uitdagen bij respect 40 |
| Benny | houden na A3 | Domplein-bankje 12-20 | informant: 1 tip per speldag voor € |
| Wout | schrappen na B3 | zit in De Bajes | bezoeken als je er zelf zit |
| Rico | toevoegen | parkeerdek Maasboulevard 20-04 | start van de 6 straatraces |
| Sjaak (muzikant) | decor, niet tellen | wisselt per speldag tussen 3 pleinen | fooi, verzoeknummer |

Telling: 22 hoofdpersonages (Joop, Kees, Lin, Kroon, Ron, Henk, Jaap, Eddy, Luigi, Ali, Dirk, Fatima, Verbeek, 5 crew, Bakx, Benny,
Rico, plus Oude Wim als heler telt al bij de crew) en 28 wijkfiguren. Van Gelder en Wout vallen af.

## 5. Wat eruit kan en wat moet blijven

**Eruit**: dwalen in vier richtingen; spawnen op 35-80 m in beeld; `ambient` met O(n²)-zoekwerk; praatjes boven hoofden elke 5-10 s
(wordt 1 per 12 s binnen 16 m); het praatmenu met 9 keuzes; grappen over Amsterdammers en tips over de oude kaart; wijkalarm op
echte tijd; zes van de 16 "soorten" (worden personages).
**Blijven**: getuigenformule en beller tegenhouden; band, bekendheid, groeten en boog; `wallet/tough/call` per soort; emote-reacties;
oma helpen; zakkenrollen en beroven op klusschaal (`roofRef`); de beroofde die later belt.

## 6. Vijf beslispunten

1. **50 vaste bewoners in twee lagen, niet 36.** Advies: 22 met de hand, 28 uit sjablonen, 42 buren uit een zaad. Risico als we
   het niet doen: de planning van 12 bd klopt niet en de wijkfiguren worden halfslachtig.
2. **Budget per klasse uit tabel 3.4, LOD0 = 1 draw call, hooguit 8 LOD0 op telefoon midden.** Risico: met 12 × 3 draw calls is
   een derde van het telefoonbudget op voor mensen en zakt het beeld in een drukke straat.
3. **Doel-lopers uit bronnen buiten beeld in plaats van dwalen.** Risico: na een minuut ziet de stad er doelloos uit en mensen
   ploppen in beeld; ochtendspits en marktdag zijn dan niet te maken.
4. **Eén prikkelbus en één `ziet()` voor getuigen, politie, missies, herkenning en duiven.** Risico: drie zichtcodes zoals nu,
   reacties die elkaar tegenspreken (bewaker ziet niets, getuige wel) en dubbel rekenwerk.
5. **Roosterregel: geen functie langer dan één dagdeel dicht, telefoon zegt waar iemand is, één ding per speldag nieuw.**
   Risico: een speler met 20 minuten treft op twee speluren lang geen heler of opdrachtgever en stopt.
