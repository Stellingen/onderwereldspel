# 06-karakter · 10 Tekenstijl en art direction

Advies van de art director bij ontwerp 06 §3 (tekenstijl), met de UI-adviezen 03-ui/04 (kleur) en 03-ui/05 (iconen en
illustratie) en 04-stad-engine/03 (licht en kleur) en 06 (personages 3D). Bekeken: alle 7 shots van `proef-persoon`,
11 van de 54 shots van `proto` (start, karakter, casino, misdaden, dagthema, telefoon en desktop) en alle 6 van
`proef-stad`. Gelezen code: `proef-persoon/persoon-proef.html` (de `vorm`-functie, omtrek 1,15), `proto/persoon.js`
(dezelfde tekenaar), `proto/beeld.svg`. De eigenaar wil: cartoon met een realistischere toets, meer detail, schaduw, gradatie
en kleur, niet GTA, personages niet groter dan auto's, auto's, gebouwen en wegen realistischer.

## 1. Wat de beste praktijk is

- **Stilering met een doel.** Valve ontwierp TF2 vanuit silhouet, verhoudingen per figuur, schaduw van donker bij de voeten
  naar licht bij de borst, het meeste contrast en detail op borsthoogte, plooien die de vorm van het silhouet herhalen, en
  schaduw die koel wordt in plaats van zwart. Zwarte omtrekken vermeden ze: de rand komt uit randlicht van boven
  ([Valve, Stylization with a Purpose, GDC 2008](https://cdn.steamstatic.com/apps/valve/2008/GDC2008_StylizationWithAPurpose_TF2.pdf);
  [Mitchell e.a., Illustrative Rendering in TF2](https://www.advances.realtimerendering.com/s2007/Mitchell-IllustrativeRenderingInTF2(Siggraph07%20Course%20Notes).pdf)).
- **Figuur boven omgeving.** Riot houdt personages altijd los van de omgeving: donker nooit helemaal zwart, hoge tonen,
  middentonen en kernschaduw los te regelen, randlicht vooral op naar boven gerichte randen, één richtlicht met verlopen in
  plaats van veel lampen, en de omgeving krijgt de goedkoopste schaduw
  ([Riot, VALORANT Shaders and Gameplay Clarity](https://technology.riotgames.com/node/110)). De art director noemt het
  "illustratief": eerst realistischer, toen bewust eenvoudiger en helderder, grotere handen voor leesbaarheid
  ([Inverse, interview Moby Francke](https://inverse.com/gaming/valorant-art-style-interview-moby-francke)).
- **2D en 3D als één tekening.** Guilty Gear Xrd laat 3D-figuren lezen als 2D: een drempel in plaats van een verloop,
  vertexkleur die per plek bepaalt hoe snel iets in de schaduw valt, schaduwtint per materiaal (rood onder huid), handmatig
  gezette normalen in het gezicht, een eigen lichtrichting per figuur en een omgekeerde schil als omtrek waarvan de dikte per
  vertex te regelen is ([Motomura, GuiltyGearXrd's Art Style, GDC 2015](https://www.ggxrd.com/Motomura_Junya_GuiltyGearXrd.pdf)).
- **Weinig pixels, toch leesbaar.** A Short Hike: lage resolutie, "vlakke, samenhangende schaduw", geen antialiasing en een
  zachte omtrek om dingen los te zetten ([PlayStation Blog, Crafting a tiny open world](https://blog.playstation.com/2021/08/05/crafting-a-tiny-open-world-a-look-behind-the-scenes-at-the-creation-of-a-short-hike/)).
- **Materiaal door randen, niet door ruis.** Overwatch-stijl: eerst grote vormen en silhouet, geen kleine bobbels of
  stofpatronen in de vorm, bolle randen lichter, metaal nooit spiegelglad, van algemeen naar bijzonder zodat geen deel veel
  gedetailleerder is dan de rest ([80 Level, Studying Overwatch Style](https://80.lv/articles/studying-overwatch-style)).
- **Geloofwaardige mensen, gestileerd.** The Sims 4: vormtaal en silhouet eerst, sterk randlicht, stoffen onderscheiden
  (zijde, satijn, leer) en kleine details als naden en knopen die de kleding samenbinden
  ([Superjump, Bringing The Sims 4 to Life](https://www.superjumpmagazine.com/bringing-the-sims-4-to-life-one-brush-stroke-at-a-time/)).
- **Verhoudingen.** Een gewone tekenfilmfiguur is zes koppen, een kinderlijke drie
  ([Toon Boom, Character proportions](https://learn.toonboom.com/modules/character-design/topic/character-proportions?c=9));
  6 tot 6,5 koppen in plaats van 8 geeft "net een zweem van karikatuur", en overdrijven werkt alleen op een kloppende anatomie
  ([Creative Bloq, The anatomy of caricature](https://creativebloq.com/how-to/the-anatomy-of-caricature-15-top-tips)).
  Onze 6,9 zit daarmee precies tussen cartoon en echt: houden.

## 2. Toets: één spel of drie stijlen?

**Oordeel: nu drie stijlen met één palet.** Kleur en sfeer (gracht bij avond, baksteen, messing) kloppen al tussen de drie.
De vormtaal niet: (1) het 2D-personage is vectortekenfilm met zware bijna-zwarte omtrek en zachte airbrushverlopen;
(2) de interface is volwassen en rustig, met illustraties die geen schaduw hebben; (3) de stad is blokkig 3D in pixels, zonder
omtrek, met realistisch licht en poppetjes van dozen. Wie van de karakterkaart naar de stad gaat, ziet een andere persoon.
Wat ze één maakt: dezelfde schaduwvorm (harde band, twee tinten), dezelfde omtrek (gekleurd, dun, alleen buitenrand zwaar),
dezelfde lichtrichting op personen, één palet met kleurladders en één maat (meters).

### 2.1 Proef persoon (2D)

| Shot | Goed | Te vlak, te stijf of te kinderlijk |
|---|---|---|
| `01-overzicht` | Acht echt verschillende mensen: huid h01 tot h12, kapsels, baarden, leeftijd. Krijtstreep, denim en kaal hoofd met glans lezen goed. Grondschaduw. | Alle acht in exact dezelfde houding: voeten tegen elkaar, armen recht omlaag, recht van voren. Paspoppen, geen mensen. Houding "los" en "breed" zijn niet te zien. |
| `02-groot` Dennis | Pak met krijtstreep, das met glans, horloge: het niveau van detail dat we willen. | Omtrek wordt in de buste 3 px bijna-zwart: stripboek, niet "realistischere toets". Rimpels als losse lijnen over de wangen ogen als vuil. Ogen groot en rond met veel wit: kindergezicht. Mouwen staan als losse buizen buiten de romp (schouders lijken opgevuld). Handen zijn platte wanten zonder duim, voeten te klein (0,6 kop). |
| `02-groot` Ricardo | Baard met vorm, zonnebril met metaal, leer met glansband: materiaal leest. | Leer glanst als plastic (glansband over de hele mouw). Jeans valt als twee rechte pijpen, geen knie of kuit. |
| `02-groot` Yara | Afro met textuur, oorbellen, ketting. | Blosrondjes op donkere huid lezen als blauwe plekken. Paars fluweel is de felste kleur van de pagina en wint het van het gezicht. Kapsel valt buiten het kader. |
| `03-kaart-2` Sanne | Col met rib, kisten met veters. | Zwart op zwart: de figuur verdwijnt, alleen het gezicht blijft over. De borst is als twee cirkels op de trui getekend: weg ermee, vorm uit de schaduwband. Paardenstaart hangt als streep vóór de schouder. |
| `03-kaart-6` Kees | Littekens, tattoo, oud gezicht met karakter: dit gezicht is het voorbeeld voor de rest. | Op de bodywarmer zit een donkere vlek aan de **lichte** kant (links): breekt de eigen lichtregel. Grijze mouwen hebben geen enkele schaduw. |
| `04-vergelijking` | Enorme stap vooruit ten opzichte van nu. | Heel lichaam op 270 px: het gezicht is een vlek; daar mist een eenvoudiger gezicht (lod midden). |

### 2.2 Prototype interface

| Shot | Goed | Zwak |
|---|---|---|
| `start-1440`, `start-390` | Kleur, typografie en iconen zijn rijp en rustig: de maatstaf voor de rest. HUD-portret is jouw persoon. | **Banner breekt eis 14**: Kees staat even hoog als vier verdiepingen. Gevels zonder schaduw, alle ramen even groot en even licht: een behangpatroon naast een getekende mens. Fiets is een lijntekening in een geschilderde scène. |
| `start-thema-dag-390` | Dagthema werkt voor de interface. | Banner blijft avond: vraagt om een dagversie of bewuste keuze. |
| `karakter-1440` | De pop is de echte persoon in een rustig vlak. | Kledingminiaturen zijn allemaal hetzelfde generieke jasje in een andere kleur, zonder licht: laag B uit 03-ui/05 ontbreekt. Ontwerp 06 §6.7 zegt al: miniatuur = jouw persoon met dat stuk. |
| `casino-1440` | Kleurvlak per spel geeft ritme. | Tegels zijn grote lijniconen op een gloeiend verloop: app-iconen, niet dezelfde wereld als de baksteen en het messing. |
| `misdaden-390` | Rijen lezen goed op de telefoon. | Geen beeld van de klus zelf; dat is prima voor een lijst, maar de kop van de tab heeft een illustratie in dezelfde stijl nodig. |

### 2.3 Proef stad (3D)

| Shot | Goed | Zwak |
|---|---|---|
| `1-boven-dag` | Gevels zijn het sterkste beeld van de drie proeven: baksteen, kozijnen, topgevels, schaduw van bomen, kloppende maat. | Bomen zijn trossen kubussen met ruis: Minecraft. Mensen zijn stipjes zonder omtrek. |
| `2-derde-dag`, `6-telefoon` | Schaal klopt (auto 1,48 m tot de borst). Licht en schaduw geven diepte. | Speler is een doos met een haardoos erop: geen gezicht, geen omtrek, blokhanden. Auto is een zeepje: ramen en carrosserie één kleur, geen wielkasten, wielen half in de grond, geen bumper of lijst. Stoeptegels met donkere voegen en de visgraatklinker zijn te druk: harder contrast dan de mens. Torens in de verte wit uitgebleekt. |
| `3-eerste-dag` | Stoepjes, deuren met messing knop, paaltjes: goede schaal en Hollands. | Auto van dichtbij laat zien hoe ver hij achterloopt op de gevels. |
| `4-derde-avond` | Warme ramen, lange schaduwen. | Alles één oranje waas (ACES, zie 04/03): de baksteen en de jas verdwijnen. |
| `5-derde-nacht` | Ramen en lantaarns geven het goede gevoel. | Straat egaal donkerblauw, figuren zijn silhouetten zonder randlicht. |

## 3. Aanbevelingen

### 3.1 Stijlgids op één pagina: tien regels voor elke tekenaar en bouwer

1. **Maat in meters.** Mens 1,80 m = 6,9 koppen (2D) en 6,7 (3D). Auto 1,45 tot 1,55 m hoog, 4,3 m lang; deur 2,10 m;
   verdieping 3,05 tot 3,2 m. Elke scène, ook een banner, rekent met `PX_PER_M`. Een mens komt tot de dakrand van een auto.
2. **Eén licht.** Hoofdlicht warm van linksboven (45° opzij, 45° omhoog), koel randlicht rechts. In 3D volgt de slagschaduw de
   zon, maar de vormschaduw op mensen en auto's gebruikt `0,5 · zon + 0,5 · vast licht linksboven van de camera`, zodat een
   figuur in de stad dezelfde schaduwkant heeft als zijn portret (zoals Guilty Gear per figuur een eigen lichtvector heeft).
3. **Schaduw is een vorm, geen waas.** Per vlak: basis, één harde schaduwband (tint 1), diepe schaduw alleen waar iets
   knelt (tint 2), randlicht. Hooguit één zacht verloop over het geheel, 8% licht tot 12% donker (nu 10 en 18). Schaduw
   wordt koeler en iets verzadigder, nooit grijs of zwart; op de grens van licht naar schaduw +10% verzadiging (TF2).
4. **Omtrek in eigen kleur, dun en ongelijk.** Buitenrand 1,5 schermpixel, binnenlijnen 0,75 px op 60%, kleur = diepste tint
   van het vlak ernaast (basis −35% lichtheid). Nooit dikker bij inzoomen (`vector-effect: non-scaling-stroke`). In 3D:
   dieptecontour van 1 spelpixel, ook in de eigen kleur (donkerste ladderstap, niet zwart).
5. **Kleurladder van vier.** Licht (+10% L, 8° naar geel), basis, schaduw (−18% L, 12° naar blauw), diep (−35% L, 20° naar
   blauw, −20% verzadiging). Grote vlakken (gevel, straat, broek, jas) OKLCH-chroma ≤ 0,08; kleding tot 0,14; fel (≥ 0,15)
   alleen voor accenten die samen ≤ 15% van een figuur of beeld beslaan (neon, signaaloranje, goud, lippen).
6. **Detail volgt maat.** Zie tabel 3.3. Een detail dat op die maat kleiner is dan 2 pixels bestaat niet.
7. **Materiaal in de lichtvorm, niet in ruis.** Zie tabel 3.4. Een stof herken je aan de vorm van zijn licht (mat, glans,
   fluweel, metaal), niet aan een korrel. Texturen: 3 tot 5 tinten uit de ladder, geen grijze ruis.
8. **Mensen in rust zijn nooit symmetrisch.** Standaardhouding: gewicht op één been (heup 3 eenheden opzij, schouders 2°
   tegen), armen 8° gebogen en 4 eenheden van het lijf, hoofd 10° gedraaid. Recht van voren alleen in de paspop van de winkel.
9. **Gezicht met karakter, geen karikatuur.** Per persoon hooguit twee kenmerken aangezet, elk ±15% van neutraal.
   Volwassen ogen (zie 3.5). Leeftijd via vorm (wallen, neus-mondplooi, slappere kaaklijn), niet via lijnen over de wang.
10. **Figuur boven omgeving.** Een persoon heeft altijd het hoogste lokale contrast op borst- en gezichtshoogte; de omgeving
    (stoep, klinkers, gevel) blijft binnen een kleiner waardebereik en lager in contrast. Test: beeld vervagen met 4 px, de
    persoon moet nog los staan.

### 3.2 Wat er moet veranderen om het één spel te maken

| Wat | 2D-personage | Interface | 3D-stad |
|---|---|---|---|
| Schaduw | Verlopen terug naar 8/12%; harde band blijft | Banners en voorwerpen dezelfde band (licht links, schaduw rechts, geknipt op de vorm) | `uToon` mens 0,55, auto 0,45 (04/03) is goed: dezelfde band |
| Omtrek | 1,15 schaalt mee → vaste 1,5 px buiten, 0,75 binnen, eigen kleur | Laag B al zo (03-ui/05 §3.3) | Contour in eigen kleur ook op mensen LOD0 en auto's |
| Licht | Linksboven, blijft | Linksboven, blijft | Regel 2: half vast licht op mensen en auto's |
| Vormtaal | Iets hoekiger plooien en schaduwvormen (rechte stukken, geen worstjes) | Gevels in banners met dagkanten, lijsten, ongelijke ramen | Mensen: afgeschuinde blokken (04/06 §3.1), bomen: geen kubussen maar 3 tot 5 afgeschuinde klodders met een tint per laag |
| Gezicht | Bron | HUD-portret = gerasterde 2D-kop | Gezichtstextuur = dezelfde 2D-kop, recht van voren, op 64×64 texels gerasterd, `lod:'laag'` |

### 3.3 Detail per maat

| Hoogte op scherm | Waar | Wat wel | Wat niet |
|---|---|---|---|
| ≥ 300 px | karaktermaker, buste, kaart groot | alles: patroon, plooien, naden, knopen, iris met glans, rimpels bij leeftijd 2-3, wimpers | |
| 120-300 | kast, winkel, banner | patroon op 1,5× schaal, hoofdplooien (elleboog, knie, oksel), iris zonder glans | naden, losse rimpellijnen |
| 48-120 | minigame-sprite, HUD-portret 48 | effen vlakken met de schaduwband, oog = 2 tonen, één plooi per ledemaat, omtrek 1,6 | patronen (wordt de gemiddelde kleur), rimpels, sieraden onder 3 px |
| ≤ 40 | ranglijst, familie, 3D LOD1 | silhouet van haar of hoed, huid, drie hoofdkleuren van de outfit, ogen als stip | gezichtsdetail, schaduwband in de kleding |
| 3D LOD0 (< 12 m) | stad | als 48-120, gezicht uit de textuur, kleding als vlakken met patroon als tweede kleur | glans en fluweel alleen via het materiaalkanaal |

### 3.4 Materialen

| Materiaal | Licht | Schaduw | Rand en glans |
|---|---|---|---|
| Huid | warm, +6° geel | naar `#7d2f27`, op de grens rood (warmte door huid, zoals GG Xrd) | glans alleen op neusrug, voorhoofd, jukbeen, kale kruin, 20%. Geen blosrondjes op h07-h12: daar een warme band op de jukbeenschaduw |
| Katoen, wol | zacht | brede band | geen glans; randlicht 25% |
| Denim | diagonaal patroon, naden 1 tint lichter | band | slijtplekken lichter op knie en dij |
| Leer | hoog contrast | smalle kernschaduw bijna diep | **korte** harde glansstreep op de bolste plek (30% van de lengte, niet de hele mouw), randlicht 50% |
| Fluweel, velours | donker in het midden | | licht op de rand (omgekeerd van katoen) |
| Metaal (goud, zilver, gesp) | twee harde lichtpunten | hoog contrast | spiegelt: bovenkant luchtkleur, onderkant grondbruin |
| Autolak | **horizonlijn**: boven de kniklijn van de flank de lucht, eronder donker | | harde reflectielijn langs de flank, randen 3-5 cm afgeschuind en lichter |
| Glas (auto, ramen) | donker met één schuine lichtstreep | | spiegelt lucht; nooit dezelfde kleur als de carrosserie |
| Baksteen, klinker | 3 tot 5 tinten per steen | voegen één ladderstap donkerder, niet zwart | vuil onderaan (AO tot 0,6 m) |

### 3.5 Lichaam en gezicht (getallen voor `skelet()` en de gezichtsfuncties)

- Houden: 6,9 koppen, kruis op 47%, knie 298, enkel 368, schouders m 38,5 tot 46,5 (half).
- **Handen** 0,75 kop lang (39 eenheden), duim los getekend, vingers als twee groepen; nu wanten. **Voeten/schoenen** 1,0 kop
  lang (52), nu ±0,6: de figuur staat nu op puntjes.
- **Ledematen** geen buizen: deltaspier loopt over in de mouw (mouw begint binnen de schouderlijn, niet erbuiten), onderarm
  taps naar de pols (pols 60% van de bovenarm), kuit 15% breder dan de enkel, knieplooi bij elke broek.
- **Ogen**: oogbreedte 1/5 van de gezichtsbreedte, iris 45% van de oogbreedte (nu ±60%), bovenlid 1,5× zo dik als onderlid,
  wit alleen links en rechts van de iris zichtbaar. Wenkbrauwen 2 eenheden lager en dikker bij m. Dat haalt het kinderlijke
  eruit zonder de ogen klein te maken.
- **Kleine asymmetrie**: één wenkbrauw 0,5 hoger, mondhoek 0,5 scheef, bij `uitstraling` koel en boos meer.
- **Borst bij v**: alleen een schaduwband onder de borstlijn en een licht vlak erboven, geen getekende contour.
- **Donkere kleding**: basis nooit onder L 0,22 (OKLCH), randlicht omhoog naar 45%, zodat een zwarte outfit vorm houdt.

### 3.6 Eén persoon in 2D en 3D

1. Beide tekenaars lezen dezelfde `spec`, dezelfde paletten en dezelfde `tonen()` (06 §2, 04/06 §128).
2. Herkenning zit in vijf dingen, in deze volgorde, en die moeten in 3D LOD0 kloppen: silhouet van haar of hoofddeksel,
   huidtint, verdeling van de drie hoofdkleuren (boven, onder, schoenen), baard, één opvallend stuk (ketting, bril, pet).
3. Gezichtstextuur in 3D = `Persoon.svg(spec, {beeld:'hoofd', lod:'laag'})` gerasterd op 64×64. Eén bron.
4. Proportiecheck: 2D-skelet en 3D-botten gemeten in dezelfde eenheid; schouderbreedte/hoofdbreedte gelijk tot op 5%.
5. **Herkenningstest** voor de bouw klaar is: 8 personen in 2D (96 px) naast 8 in 3D (op 6 m afstand, door elkaar). Vijf
   testers koppelen ze; doel ≥ 90% goed.

### 3.7 Verbeterpunten per proef, op volgorde van effect

**Proef persoon (2D)**
1. Standaardhouding met gewicht op één been en driekwart-kant (regel 8). Grootste stap van paspop naar mens.
2. Omtrek vast 1,5/0,75 px in eigen kleur; mengen met bijna-zwart halveren (`mix(kleur×0,34, bijna zwart, 0,25)`).
3. Ogen, wenkbrauwen en rimpels volgens 3.5: haalt het kinderlijke en de "vuile" rimpels weg.
4. Handen en voeten op maat, mouwen binnen de schouderlijn, ledematen taps.
5. Verloop terug naar 8/12%, glans van leer korter, donkere kleding lichter met meer randlicht.
6. Losse fouten: schaduwvlek links op de bodywarmer, borstcirkels, blosrondjes op donkere huid, paardenstaart voor de schouder.
7. `lod:'midden'` voor heel lichaam onder 300 px: eenvoudiger gezicht met grotere vormen.

**Prototype interface**
1. Banner op schaal: persoon via `PX_PER_M`, op de kade in de voorgrond met de gevels aan de overkant (verdieping 3,2 m), of
   de buste. Gevels met dagkanten, schaduwband en ongelijke ramen (03-ui/05 voorbeeld 3).
2. Kledingminiaturen: jouw persoon met dat stuk (`beeld:'plek:…'`), belicht volgens laag B.
3. Casinotegels: een voorwerp in laag B (fiches, kaarten, rad) op een gedempt vlak in plaats van een lijnicoon op een gloed.
4. Dagversie van de banner (zelfde scène, lucht-variabelen op dag).

**Proef stad (3D)**
1. Mensen: afgeschuinde blokken met gezichtstextuur, toon 0,55, contour en randlicht (04/06). Nu breekt dit alles.
2. Auto's realistischer: echte maat (4,3 × 1,8 × 1,45 m, wielen 0,64 m, wielkasten, spoorbreedte 1,55), apart donker glas met
   lichtstreep, bumpers en raamlijst in zwart kunststof, lampen als emissieve vormen, lak met horizonlijn (3.4), randen afgeschuind.
3. Straat rustiger: voegen van stoeptegels één ladderstap donkerder in plaats van bijna zwart, visgraat met 3 tinten die dichter
   bij elkaar liggen (contrast halveren). Banden en goten als aparte rand (15 cm hoog, licht natuursteen).
4. Bomen: kruin uit 3 tot 5 afgeschuinde klodders met per klodder twee tinten (licht boven, koel onder), chroma ≤ 0,09, geen
   ruistextuur; stam met wortelverbreding.
5. Kleur en licht volgens 04/03: Neutral in plaats van ACES (avond), hoogtemist (torens), nachtkaart (straat).
6. Water: twee tinten met een spiegelband van gevels en lampen; nu één vlak.

### 3.8 Referenties voor het gewenste niveau

| Spel of stijl | Wat we ervan nemen | Grens |
|---|---|---|
| Team Fortress 2 (Leyendecker-illustratie) | koele schaduw, randlicht in plaats van zwarte lijn, detail op borsthoogte | niet zo overdreven in lichaamsbouw |
| Valorant | "illustratief": vlakke geschilderde vlakken, volwassen gezichten, figuur los van omgeving | geen felle VFX-kleuren |
| Overwatch | materiaal door randen, geloofwaardige anatomie onder de stilering, gelijk detail over het geheel | wij minder heldhaftige verhoudingen |
| The Sims 4 | gewone mensen, stoffen herkenbaar, randlicht | wij minder zoet |
| Guilty Gear Xrd | techniek om 3D als dezelfde 2D-tekening te laten lezen | niet de anime-ogen |
| A Short Hike | lage resolutie met zachte omtrek en vlakke schaduw: de stad | wij realistischer van maat en materiaal |
| GTA | bovengrens: fotomateriaal, echte huid, normal maps | daar gaan we nooit heen |

## 4. Wat eruit kan en wat moet blijven

**Eruit**: zware bijna-zwarte omtrek die meeschaalt; verloop van 18% over elk vlak; symmetrische rechte houding als standaard;
blosrondjes op donkere huid; getekende borstcontouren; lijnrimpels over de wang; generieke kledingminiaturen; lijniconen als
casinobeeld; kubusbomen; doosmensen; zeep-auto's; bijna-zwarte voegen.
**Blijven**: 6,9 koppen en het skelet; 12 huidtinten en de warme/koele tonen; patronen per stof en de vier afwerkingen; licht van
linksboven en koel randlicht; één tekenaar voor alles (`proto/persoon.js` = de proef); de interface zoals hij is; de gevels,
baksteen en schaal van de stad; pixelresolutie met heel schalingsgetal.

## 5. Vijf beslispunten voor de hoofdontwerper

1. **De tien regels uit 3.1 als bindende stijlgids voor ontwerp 03, 04, 05 en 06.** Advies: ja, als eerste bladzijde in
   ontwerp 06 §3, met een verwijzing vanuit de andere drie. Risico: elke werkstroom stileert apart en we houden drie spellen.
2. **Vormschaduw op mensen en auto's half vast van linksboven (regel 2).** Advies: ja, één uniform per materiaal. Risico: in de
   stad valt de schaduw van je personage elke speluur anders dan in je portret; bij laagstaande zon wordt het gezicht zwart.
3. **3D-gezicht uit de 2D-kop gerasterd, plus de herkenningstest (3.6).** Advies: ja, de test is een poortje voor de bouw van
   `persoon-3d.js`. Risico: twee tekenaars die langzaam uit elkaar groeien; spelers herkennen zichzelf niet in de stad.
4. **Auto's en straat krijgen voorrang vóór meer gebouwtypes.** Advies: ja, de gevels zijn al goed, auto's en mensen staan het
   dichtst bij de camera en vallen het meest op. Risico: de eigenaar ziet in de eerste stadsbeelden juist de auto's als "beta".
5. **Omtrek in eigen kleur en dun, ook in 3D.** Advies: ja, 2D naar 1,5/0,75 px en 3D-contour gekleurd. Risico: met zwarte
   dikke lijnen in 2D en geen lijn in 3D blijven pop en stadspoppetje twee stijlen, en oogt de 2D-pop als kinderstrip.
