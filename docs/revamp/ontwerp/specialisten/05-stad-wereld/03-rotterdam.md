# Specialist 03 · Rotterdam: Maashaven herkenbaar maken

Advies bij `05-stad-wereld.md` (kaart, wijken, plekken) en `04-stad-engine.md` §3.3, §4, §5.3 en §5.9 (wegprofielen, schaal,
palet, stijlen). Alles hieronder is "in de geest van": eigen ontwerpen met verzonnen namen, geen gebouw één op één, geen merken.

## 1. Beste praktijk

**Wat een stad herkenbaar maakt in een spel** werkt op drie afstanden, en elke afstand heeft eigen middelen:
1. **Ver (300 m en meer, LOD2)**: silhouet. Eén brug met een schuine pyloon, een cluster torens aan het water en kranen aan
   de horizon zeggen "Rotterdam" voordat je een gevel ziet. Bakens horen bij knooppunten (plein, brug, station), wijken
   hebben één eigen identiteit, en water is de grens (Lynch: bakens, wijken, randen, paden, knopen; toegepast op open
   werelden in *Realism and legibility in open world level design*).
2. **Midden (30-300 m)**: gevelritme en kleur. Rotterdam is horizontaal (lange galerijen, betonnen vloerbanden, luifels) en
   koel (beton, glas, beige natuursteen). Amsterdam is verticaal en warm. Dat contrast is de helft van het werk.
3. **Dichtbij (0-30 m)**: bestrating, straatmeubilair, materiaal. Grijze betontegels in plaats van rode klinkers, rood
   fietspad, hoge grijze lichtmasten, tram in de middenberm, bolders en kaaitrappen.

**Verhoudingen overnemen, details veranderen.** Een baken wordt herkend aan zijn verhouding en zijn ene gebaar (de knik van
de pyloon, de gekantelde kubus, de boog), niet aan zijn exacte vorm. Houd de verhouding, verander kleurtoon, aantal en
details, en geef het een eigen naam.

**Feiten waarop de maten rusten** (bronnen onderaan)
- Tuibrug: pyloon 139 m, asymmetrisch, lichtblauw, brede horizontale voet; overspanning 285 m (pyloon/overspanning ≈ 0,49);
  4 rijstroken, 2 tramsporen tussen de liggers, 2 fietspaden, 2 stoepen; ophaaldeel van 89 m aan de zuidkant; bijnaam De Zwaan.
- Kubuswoningen: 38 plus 2 grote, aaneen, wanden op 54,7°, op een zeshoekige betonstam, drie lagen, als woonbrug boven een metrostation.
- Markthal: hoefijzer, nok 40 m, glazen kopgevels 34 × 42 m aan een kabelnet, grijze natuursteen, binnen 11.000 m² schildering
  van reuzenfruit, vis en bloemen, 228 woningen in de boog.
- Centraal station: puntdak van roestvrij staal dat "naar de stad wijst", luifel van onderen hout, rode stenen vloer van plein
  tot hal, glazen perronkap van 250 m, oude letters en klok op de gevel.
- Wederopbouw (Lijnbaan): winkels van 2-3 lagen met doorlopende luifel, galerijflats van 9-13 lagen erachter, binnenhoven
  ±65 × 85 m, betonskelet op stramien 1,10 m, **lichtgele baksteen**, witte vloerbanden, zwarte borstweringen.
- Coolsingel nieuw: beige natuursteen, tweerichtingsfietspad 4,5 m, 2 rijstroken 30 km/u, tram in de middenberm, ronde bankjes.
- Katendrecht: schiereiland tussen twee havens, zeemanscafés, gokken, heling, vroeger de grootste Chinese wijk van Europa; nu
  groene kade, watertaxi, oceaanstomer aan de kade, voetbrug naar het oude rederijgebouw (Jugendstil, ronde hoek).
- Watertaxi: geel-zwarte speedboten, ±50 steigers. Parkmast: betonschacht, platform op 96 m, spits tot 185 m. Delfshaven: haven
  die het bombardement overleefde, pakhuizen, jenever, een van de grootste korenmolens, kerk uit 1417. Tram: 31,5 × 2,4 m.

## 2. Toets van het concept

**Goed**: water als rand en de Maas over de hele breedte; de wijkkeuze klopt met de echte stad (Delfshaven west, centrum
met hal, kubussen en oude haven bij elkaar, torens op de Kop, zeemanswijk, haven in het westen); drie bruggen in drie kleuren
plus een tunnel; `boulevard-rdam` met tram in de middenberm, lantaarn van 8 m, koele tint (engine §3.3, §4, §5.6); passende
plekken (smokkel, douane, kraan, zeemanscafé, wasserette).

**Fout of tegenstrijdig**
| # | Waar | Probleem | Voorstel |
|---|---|---|---|
| 1 | engine §5.9 | Kubussen "als één baken in Katendrecht" | in Blaakhaven bij de Oude Haven, zoals wereld §1.2 |
| 2 | engine §4 / wereld §1.3 | pyloon 120 m met overspanning 280 m tegenover 80 m; de Maas is maar 160 m breed | pyloon 96 m, overspanning 196 m (verhouding 0,49), zie §3.2 |
| 3 | engine §0 / wereld §1.1 | kaart 2048 × 1408 tegenover 2400 × 1600 m | één maat kiezen; mijn maten gaan uit van 2400 × 1600 |
| 4 | engine §5.3 | wederopbouwbaksteen `#7a4532` `#6a4a3a` (donkerbruin) | dat is vooroorlogs Zuid. Wederopbouw is lichtgeel `#cdb98a` `#bfa877` met witte banden |
| 5 | engine §4 / wereld §1.2 | containerkranen 60 m tegenover 50 m | portaal 52 m, giek neer 72 m lang, giek omhoog 88 m hoog |
| 6 | wereld §1.2 | echte namen: Maastoren (bestaand gebouw), Markthal, Maastunnel, De Hef, Waalhaven, Oude Haven | verzonnen namen, tabel §3.1 |
| 7 | wereld §1.2 | boulevard 30 m tegenover `boulevard-rdam` 39 m | 39 m aanhouden |
| 8 | wereld §1.2 | Maasstation is een doos van 70 × 60 m | het Rotterdamse stationsgebaar ontbreekt: puntdak (§3.3) |

**Wat ontbreekt**
1. **Zuid** als volkswijk (portiekwoningen, markt, metro op palen): Maashaven-zuid is nu alleen haven, glas en De Kaap.
2. **Uitgaansstraat met galerieën en terrassen** (Witte de With). 3. **Uitkijkmast in het park** bij de tunnel: naast de
pyloon het tweede verticale baken. 4. **Het witte torentje uit 1898** naast de kubussen: oud tegen nieuw. 5. **Metro.**
6. **Watertaxi**, het meest Rotterdamse vervoer. 7. **Nachtbeeld**: rode obstakellichten, verlichte brug, oranje terminals.
8. **Wederopbouw** heeft in engine §5.9 één zin: geen luifel, stramien of binnenhof. 9. **Voetbrug** tussen het rederijgebouw
en De Kaap. 10. **Delfshaven** dreigt Amsterdams te worden; het moet lager, breder en rommeliger.

## 3. Aanbevelingen

### 3.1 Namen (verzonnen, met wat ze oproepen)
| Concept | Voorstel | Roept op |
|---|---|---|
| Zwaanbrug | **Reigerbrug** | lichtblauwe tuibrug met schuine pyloon (vogel blijft, naam niet) |
| Rode Brug | Rode Brug | rode tuibrug; generiek genoeg |
| De Hef | **De Takel** | groene hefbrug |
| Maastunnel | **Maasbuis** | tunnel met roltrappen en ventilatiegebouwen |
| Maastoren | **Kaaitoren** | hoogste toren op de Kop |
| Markthal | **De Etensboog** | hoefijzer-markthal |
| Kubussen | **De Dobbelstenen** | gekantelde kubuswoningen |
| Hotel Holland | Hotel Holland | rederijgebouw met twee klokkentorens |
| Waalhaven | **Wielhaven** | containerhaven (of eigenaar laat aardrijkskunde toe, wereld vraag 2) |
| Oude Haven | **Blaakse Kom** | oude haven met bruine vloot |
| nieuw | **Parkmast** | uitkijktoren in het park |
| nieuw | **De Witte Wachter** | wit Jugendstil-torentje |
| nieuw | **Schildersstraat** | Witte de With |
| nieuw | **Graanbuurt** | Zuid: portiekwoningen, markt, metro op palen |
| nieuw | **Stoomschip Maasland** | oceaanstomer als hotel aan De Kaap |

### 3.2 Kaartaanpassingen (coördinaten in wereld §1, 1 eenheid = 1 m)
- **Reigerbrug** op x 860: pyloon 96 m op de zuidoever (x 860, z 1205), overspanning 196 m naar het noorden, ophaaldeel van
  40 m aan de zuidkant (gaat bij 5 sterren omhoog, wereld §6.1). Torenclusters aan beide oevers rond x 700-1100, zodat de
  brug van beide kanten tussen torens "binnenkomt".
- **Graanbuurt**: zuidstrook van De Kaap, x 1150-1660 × z 1440-1600, met het Maasstadion erin (zoals een stadion tussen de
  volkswijken hoort). De Kaap zelf wordt het schiereiland x 1150-1660 × z 1220-1440.
- **Metroviaduct** (decor tot update 1): van Maasstation onder de Maas (tunnel) naar boven bij x 1500, z 1300, dan op palen
  langs z 1430 naar het westen tot x 700. Twee haltes met een M-zuil: Graanbuurt (1400, 1430) en Kaaitoren (900, 1430).
- **Schildersstraat**: x 560-900 langs z 880 in Blaakhaven, 14 m breed, autoluw, tussen Ring en Maasboulevard.
- **Hofsingel**: de hoofdweg op x 1000 tussen z 810 en 1060 wordt een brede laan van 52 m (profiel §3.5).
- **Park met Parkmast**: x 330-480 × z 960-1060, mast op (410, 1015), naast de ingang van de Maasbuis (x 250).
- **Blaakse Kom** (1420-1580 × 840-880) met De Witte Wachter op (1405, 850) en De Dobbelstenen als woonbrug over de
  straat van Maasstation naar de kom (1440-1520, z 895-915).
- **Voetbrug Kaapse haven** op z 1300 van x 1150 (Hotel Holland) naar x 1300 (De Kaap).
- **Watertaxi**: 8 steigers (Delfshaven, Parkmast, Blaakse Kom, Hotel Holland, Privéhaven, De Kaap, Havenloods 7,
  Rijnoever in Domstad). Bel via de telefoon, boot is er in 20-40 s, €8 per rit (VIP), HR gratis.

### 3.3 Per wijk

#### Blaakhaven (centrum, x 420-1660 × z 810-1060)
**Sfeer**: breed, licht, druk, modern met littekens. Overal lucht en wind; oud en nieuw schuren tegen elkaar.
**Tien details**: (1) doorlopende stalen luifels boven winkelstraten; (2) galerijflats met witte vloerbanden achter de
winkels; (3) lichtgele baksteen en zwarte borstweringen; (4) beige natuursteen op de stoep van de Hofsingel; (5) tram in een
grasberm met bovenleidingmasten in het midden; (6) rood fietspad, tweerichting aan één kant; (7) ronde bankjes onder
platanen; (8) de bruine vloot (oude zeilschepen) in de Blaakse Kom; (9) een terras op een ponton; (10) graffiti-portretten
op blinde zijgevels van wederopbouwblokken.
**Gebouwtypes**
| Stijl | Maten | Kenmerk |
|---|---|---|
| `rdam-winkelstrook` | 2-3 lagen (4,2 + 3,3 + 3,3), diepte 18, luifel op 3,2 m, 2,5 m diep | stramien 3,3 m (3 × 1,10), zwarte borstwering 0,9 m |
| `rdam-galerijflat` | 9-13 lagen × 3,05, lengte 60-90, diepte 11, galerij 1,5 m | witte betonbanden, glazen trappenhuis aan de kop |
| `rdam-woonschijf` | 8-12 lagen, 40 × 12, balkons per 2 traveeën | rond een groene binnenhof van 60 × 80 |
| `rdam-toren` (noordoever) | 60-100 m, voet 30 × 30, plint 2 lagen donker glas 9 m | vliesgevel 1,5 m, verdieping 3,5 |
**Wegprofiel**: Maasboulevard `boulevard-rdam` 39 m (engine). Schildersstraat: stoep 3 · rijbaan klinkers 4 (stapvoets) ·
terrasstrook 4 · stoep 3 = 14 m. Hofsingel zie §3.5.
**Palet**: natuursteen `#d8cdb4`, lichtgele steen `#cdb98a` `#bfa877`, vloerband `#eeeae0`, borstwering `#22252a`,
beton `#c9c6bf`, glas `#4a5a6c`, dobbelsteengeel `#e0b83a`, fietspad `#8a3a32`.
**Bakens**
- *De Etensboog* (x 1080-1200, z 860-900): liggend hoefijzer van 100 × 60 × 32 m, grijze steen, beide uiteinden glas in een
  raster van vierkante ruiten; 's avonds gloeit binnenin een plafond vol reuzenfruit en vissen door het glas.
- *De Dobbelstenen*: rij van 14 kubussen (7,5 m ribbe), elk op een punt gekanteld op een zeshoekige paal van 3,5 m hoog,
  geel en grijs, één grotere aan het eind; van opzij een zaagtand, van onder een rij ruitjes.
- *De Witte Wachter*: wit torentje van 10 lagen (45 m), smal, met torenkapjes op de hoeken en een fijn Jugendstil-randje;
  het enige witte oude gebouw tussen beton en glas.
- *Maasstation*: lage hal met een puntdak dat schuin oploopt naar het plein en daar als een scherpe neus van 30 m uitsteekt,
  roestvrij staal boven, hout eronder; erachter een glazen perronkap van 160 m. Boven de deur verzonnen letters en een
  oude ronde klok. Naast het plein een metro-ingang met een rond, plat dak (schijf van 25 m).

#### Kop van de Maas (x 600-1150 × z 1220-1600, met Privéhaven HR)
**Sfeer**: nieuw geld op een oude pier. Glas, wind, cruiseschepen, steigers van rijke mensen.
**Tien details**: (1) brede houten kadetrap naar het water; (2) witte gevelranden op blauwgrijs glas; (3) een gestapeld
torenblok met een verschoven middenstuk; (4) een toren met een scheve voorgevel vol lichtpuntjes; (5) bewaarde rode
havenkraantjes op de kade; (6) spoorrails in de kade; (7) koperen groene torenkappen op baksteen; (8) cruiseterminal met
een lange glazen loopgang; (9) rode lampjes bovenop elke toren; (10) zwarte stalen bolders en kettingen.
**Gebouwtypes**
| Stijl | Maten | Kenmerk |
|---|---|---|
| `rdam-toren-stapel` | 3 schijven van 30 × 20, 110-130 m, middelste deel verspringt 6 m op 60 m | "verticale stad" |
| `rdam-toren-scheef` | 90 m, voorgevel helt 6° voorover, raster van 900 lampjes | 's nachts loopt de krantenkop van De Stadsbode erover |
| `rdam-toren-slank` | 70-140 m, voet 24 × 24, top met een open kroon | Kaaitoren 140 m, uitkijkpunt |
| `rdam-pakhuis` | 5-7 lagen × 3,6, 30-60 breed, diepte 25, luiken groen | witte verzonnen namen op de gevel |
**Wegprofiel**: `kade-rdam` 17,5 m + water (engine); pierlaan: stoep 4 · tram 7 · 2 × 3,25 · fietspad 2,5 · stoep 4 = 24 m.
**Palet**: glas `#4a5a6c` `#6b7c8c`, gevelrand `#e8eaec`, pakhuisbaksteen `#7a4532`, kopergroen `#5e9a86`,
brug `#c9dbe6`, obstakellicht `#ff2a2a`.
**Bakens**
- *Reigerbrug*: één lichtblauwe pyloon van 96 m als omgekeerde V met een knik halverwege, achterover hellend, op een brede
  witte voet; tuien als een waaier naar de noordkant. Van ver een geknikte naald boven de rivier.
- *Hotel Holland*: rederijgebouw van baksteen, 4 lagen, ronde hoek, twee torentjes met kopergroene kappen en klokken; staat
  op de punt bij de voetbrug.
- *Kaaitoren*: slank, hoogste punt van Maashaven, bovenin een glazen kroon die 's avonds wit oplicht.

#### De Kaap (schiereiland x 1150-1660 × z 1220-1440)
**Sfeer**: oude zeemanswijk die nét netjes is geworden. Bruine cafés, een paar Chinese eethuizen, gokkers achteraf,
terrassen op een plein met nieuwe bewoners. Hier praat de haven.
**Tien details**: (1) oud plein met terrassen en een theater; (2) loodsen met een nieuw dakbouwsel van houten trappen;
(3) een witte oceaanstomer met twee dunne naast elkaar staande schoorstenen; (4) rode lampions bij twee eethuizen;
(5) groene kade met gras tot het water; (6) watertaxi-steiger met geel bord; (7) café-uithangborden met verzonnen
scheepsnamen; (8) smalle stegen tussen portiekblokken; (9) natriumoranje licht uit de haven ernaast; (10) de voetbrug naar
de Kop die 's avonds rood gloeit (knipoog naar zijn bijnaam).
**Gebouwtypes**: `rdam-portiek` (zie Graanbuurt), `rdam-loods-oud` (2 lagen, 30 × 80, zadeldak, baksteen met grote
houten deuren), café-hoekpanden (3 lagen, afgeschuinde hoek met deur, uithangbord).
**Wegprofiel**: straat 10 m (stoep 2 · rijbaan 6 klinkers grijs · stoep 2), plein 70 × 40 m autovrij.
**Palet**: baksteen `#6a4a3a` `#8a5a44`, luiken `#2f5a44`, caférood `#a03a2e`, lampion `#d8362a`, scheepswit `#f2f0ea`.
**Bakens**: *Stoomschip Maasland*: wit schip van 150 m langs de kade, zwarte romp, twee slanke schoorstenen naast elkaar
midden op het dek (geen vier op een rij zoals de bekende lijnboten). *Café De Vuurtoren*: hoekcafé met een rood-wit gestreept
torentje van 12 m op het dak.

#### Graanbuurt (nieuw, x 1150-1660 × z 1440-1600)
**Sfeer**: Zuid. Volks, druk, veel talen, een markt, de metro rommelt boven je hoofd, het stadion verderop.
**Tien details**: (1) portiekblokken van vier lagen met trappenhuizen achter glas; (2) erkers en kleine balkons;
(3) metro op betonnen palen boven de straat; (4) marktkramen met blauw-witte zeilen op een langgerekt plein;
(5) belwinkels en kappers met zelfgemaakte borden; (6) ondergrondse vuilcontainers als grijze zuilen; (7) schotelantennes;
(8) fietsen tegen hekjes; (9) stadionlampen boven de daken; (10) jongens op scooters bij een snackbar.
**Gebouwtypes**: `rdam-portiek`: 4 lagen (begane grond 3,2 + 3 × 3,05), 10-12 m per portiek, diepte 10, plat dak met hoge
rand of mansarde, donkerrode baksteen, witte of crème kozijnen, portiek 1,2 m diep in de gevel.
**Wegprofiel**: `woonstraat` 13,5 m (engine); marktplein 180 × 20 m; metroviaduct 8 m breed, onderkant 6,5 m, palen om 25 m.
**Palet**: baksteen `#7a3e2e` `#8e5236`, kozijn `#efe6cf`, marktzeil `#2d5f8a`/`#f2f0ea`, viaductbeton `#a9a69e`.
**Baken**: *Maasstadion*: ovale kom van 200 × 160 × 32 m, buitenkant een staalvakwerk met zigzaggende trappen, vier
lichtmasten op de hoeken; van ver een kroon van licht boven de lage wijk.

#### Wielhaven / Waalhaven (x 0-600 × z 1220-1600)
**Sfeer**: industrieel, groot, leeg. Mensen zijn klein. Alles klinkt naar metaal en scheepshoorns.
**Tien details**: (1) containerkranen met opgeklapte giek; (2) stapels containers in zes doffe kleuren; (3) straddle
carriers op poten; (4) betonplaten van 2 × 2 m met rails erin; (5) hekken met prikkeldraad en slagbomen; (6) loodsen van
golfplaat met nummers van 2 m hoog; (7) bolders en kaaitrappen; (8) vrachtwagens in de rij voor de douane;
(9) natriumoranje masten van 30 m; (10) meeuwen.
**Gebouwtypes**: `rdam-loods` 80-150 × 40-60 × 12-15 m, golfplaat, roldeuren 5 × 5; douanepost 1 laag met luifel over
4 rijstroken; kantoorkubus 3 lagen op palen.
**Wegprofiel**: havenweg 16 m (2 × 3,5 · berm 2 · spoor 4,5 · stoep 2,5); kade 25 m open betonplaat.
**Palet**: golfplaat `#8c99a6` `#b9c2c9`, kraanblauw `#3d6a92`, kraangeel `#c8b23a` (oude kranen), containers `#a8423a`
`#2d5f8a` `#d9a43a` `#4e7a4a` `#c9c9c4` `#6a3a5a`, betonplaat `#9a9890`, havenlicht `#ffa040`.
**Bakens**: 6 containerkranen (portaal 52 m, giek omhoog 88 m) als een rij giraffen aan het water; rode knipperlichten 1 Hz.

#### Delfshaven (x 0-420 × z 810-1060)
**Sfeer**: het oude dorp dat de bommen overleefde. Klein, scheef, gezellig, jenever en antiek.
**Tien details**: (1) één rechte haven met een ophaalbruggetje; (2) pakhuizen met brede groene luiken; (3) een grote
korenmolen pal aan het water; (4) een gotische kerk met een lage toren; (5) houten schuiten aan de kade; (6) lindebomen;
(7) een kleurig beschilderde tunnel naar de buurt erachter; (8) stoepen van grijze klinkers in keperverband; (9) gietijzeren
pomp; (10) torens van het centrum boven de daken in de verte.
**Gebouwtypes**: `rdam-delfs`: 7-12 m breed (breder dan Amsterdam), 2-4 lagen, lijstgevels en pakhuistuiten, wit
geschilderde dakrand; geen trapgevels (die zijn van de Gordel).
**Wegprofiel**: kade 6 m (klinkers, geen stoep) + haven 30 m.
**Palet**: baksteen `#8a4a36`, pakhuis `#5e3a30`, luiken `#2f5a44`, kozijn `#f2efe6`, molen `#3a3330`, wiek `#e8e4da`.
**Bakens**: *Molen De Hoop*: stenen stellingmolen van 32 m, zwart met wit, stelling op 10 m. *Parkmast* (aan de rand):
betonnen schacht van 9 m doorsnee, schijf met restaurant op 60 m, dunne spits tot 110 m; draait niet, maar 's nachts een
ring van wit licht.

### 3.4 Straat en meubilair (heel Maashaven)
| Ding | Rotterdam | Tegenover Amsterdam en Utrecht |
|---|---|---|
| stoep | grijze betontegels 30 × 30 (`#a8a59c`), centrum beige natuursteen 60 × 40 | rode klinkers |
| rijbaan | zwart asfalt, woonstraat grijze betonklinkers in keperverband | rode klinkers |
| fietspad | rood asfalt 2,5 m, Hofsingel tweerichting 4,5 m | smaller, vaak in de straat |
| lichtmast | 8 m, grijs `#5a5e64`, lange arm; kade 10 m dubbel | 5 m groen, sierlijk |
| tram | middenberm met gras of betonplaat, masten met dubbele arm in het midden | in de klinkers |
| haltes | glazen abri met lange bank, M-zuil van 4 m bij de metro | |
| bank | rond om een boom, beton met hout | houten bankje |
| prullenbak | roestvrij staal zuil | groen |
| kade | stalen hekwerk, bolders zwart, kaaitrappen om de 60 m | lage kademuur met witte rand |
| groen | platanen in rijen, grasbermen | iepen langs de gracht |

### 3.5 Hofsingel (nieuw profiel `hofsingel-rdam`, 52 m)
stoep natuursteen 8 · fietspad tweerichting 4,5 · bomenrij met zitranden 3 · middenberm met tram 8 · rijbaan 2 × 3,25 ·
parkeren/laden 2,5 · bomenrij 3 · stoep natuursteen 6,5 · gevels van 6-8 lagen wederopbouw met luifel.

### 3.6 Licht en kleur
- Overdag koel (stadsdeeltint `0,98 1,0 1,03` blijft); grote lucht doordat er geen gebouwen op de kade staan.
- Gouden uur: de westgevels van de torens op de Kop krijgen een extra gloed (`glas`-reflectie × 1,3 in Maashaven).
- Nacht: torens en kranen boven 60 m krijgen rode obstakellichten (`#ff2a2a`, 1 Hz, emissie); de pyloon wit aangelicht;
  centrum wit led `#e8f0ff`, haven natriumoranje `#ffa040`; De Etensboog gloeit van binnen.
- Weer: Maashaven 20% vaker bewolkt en winderig (vlaggen, golven × 1,3 op de Maas); ochtendmist boven de rivier.

## 4. Wat eruit kan en wat moet blijven
**Blijven**: alle wijken en plekken uit wereld §1.2 en §2; drie bruggen in drie kleuren; `boulevard-rdam`; havenkranen; de
koele tint; lijn B in De Kaap.
**Eruit of anders**: de kubussen in Katendrecht (engine §5.9); echte namen (§3.1); donkerbruine "wederopbouw"-steen; de
generieke glazen dozen uit de proef (`shots/2-derde-dag.png`): elke toren hoort bij één van de vier torenstijlen;
Delfshaven met smalle Amsterdamse gevels.

## 5. Vijf beslispunten
1. **Pyloon en Maasbreedte**: pyloon 96 m bij 196 m overspanning, met torens van 70-140 m eromheen. *Advies*: zo doen.
   *Risico zonder*: een brug van 80 m verdwijnt tussen de torens, of een overspanning van 280 m over 160 m water oogt fout.
2. **Graanbuurt (Zuid) toevoegen** door De Kaap in tweeën te delen, met stadion en metroviaduct. *Advies*: ja, kost geen
   kaartruimte. *Risico zonder*: Maashaven is alleen haven en glas; de volkse kant van Rotterdam ontbreekt.
3. **Watertaxi als vervoer voor VIP en HR** (8 steigers). *Advies*: bij de lancering, de boot bestaat al als speedboot.
   *Risico zonder*: het meest herkenbare Rotterdamse beeld op het water ontbreekt, en de Maas blijft een grens in plaats van
   een weg.
4. **Verzonnen namen voor gebouwen, bruggen en tunnels** (tabel §3.1), aardrijkskunde (Maas, Delfshaven) aan de eigenaar.
   *Advies*: zo doen. *Risico zonder*: Maastoren en Markthal zijn bestaande namen van echte gebouwen.
5. **Vier vaste torenstijlen en de wederopbouwstijlen in `stijlen.json`** (stapel, scheef, slank, noordoever; winkelstrook,
   galerijflat, woonschijf, portiek). *Advies*: als eis voor de engine-bouwer. *Risico zonder*: Maashaven wordt een generieke
   glazen zakenwijk die net zo goed Frankfurt kan zijn.

## Bronnen
[Erasmusbrug](https://en.wikipedia.org/wiki/Erasmusbrug) ·
[Cube house](https://en.wikipedia.org/wiki/Cube_house) ·
[Rotterdam Centraal reopens with a pointed metal-clad entrance (Dezeen)](https://www.dezeen.com/2014/03/22/rotterdam-centraal-station-benthem-crouwel-mvsa-architects-west-8/) ·
[Market Hall (Rotterdam)](https://en.wikipedia.org/wiki/Market_Hall_(Rotterdam)) ·
[Katendrecht](https://en.wikipedia.org/wiki/Katendrecht) ·
[Cultuurhistorische waardestelling Lijnbaan-ensemble (RCE)](https://www.cultureelerfgoed.nl/binaries/cultureelerfgoed/documenten/publicaties/2008/01/01/cultuurhistorische-waardestelling-lijnbaan-ensemble-te-rotterdam/cultuurhistorische-waardestelling-lijnbaan-ensemble-te-rotterdam.pdf) ·
[Makeover Coolsingel (Guiding Architects)](https://www.guiding-architects.net/en/news/makeover-coolsingel-rotterdam) ·
[Trams in Rotterdam](https://en.wikipedia.org/wiki/Trams_in_Rotterdam) ·
[The water taxi is a Rotterdam attraction like no other](https://rotterdammakeithappen.nl/en/stories/the-water-taxi-is-a-rotterdam-attraction-like-no-other/) ·
[Euromast](https://en.wikipedia.org/wiki/Euromast) ·
[Historic Delfshaven (rotterdam.info)](https://www.rotterdam.info/en/visit/guide/historic-delfshaven) ·
[Holland-Amerika Lijn, now Hotel New York](https://homepages.bluffton.edu/~SULLIVANM/netherlands/rotterdam/hollandamerika/hotel.html) ·
[Realism and legibility in open world level design (Game Developer)](https://gamedeveloper.com/design/realism-and-legibility-in-open-world-level-design)
