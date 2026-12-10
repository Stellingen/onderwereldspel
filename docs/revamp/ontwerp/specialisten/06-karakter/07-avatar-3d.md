# Specialist 06-07 · Hetzelfde personage in 2D en 3D

Advies aan de hoofdontwerper van ontwerp 06 (personage en kleding). Specialisme: dat de persoon uit de karaktermaker in de
stad dezelfde persoon is. Het engine-advies (`specialisten/04-stad-engine/06-personages-3d.md`, hierna **E**) keek vanuit de
engine; dit stuk kijkt vanuit het model `persoon`. Gelezen: BRIEF, koers, inventaris 05, ontwerp 06 en 04, E,
`proef-persoon/catalogus.{md,json,js}`, `persoon-proef.html` (skelet, `tonen`, patronen), alle shots van beide proeven.

## 1. Beste praktijk, toegespitst op dit spel

| # | Wat bewezen werkt | Bron |
|---|---|---|
| 1 | Herkennen gaat eerst via het silhouet (hoed, schoenen, kledingvorm), getoetst als zwarte vorm zonder binnentekening. Schaduw gaat naar koel, niet naar zwart. Randlicht scheidt de figuur van de achtergrond. | Mitchell e.a., *Illustrative Rendering in Team Fortress 2*, https://www.cs.princeton.edu/courses/archive/fall07/cos597B/papers/mitchell-team-fortress.pdf |
| 2 | Waardeverloop over het lijf: donker onderlijf, contrast en details op de borst, randlicht, nooit helemaal zwarte schaduw. Lichtere mist omdat de silhouetten anders wegvielen. | *In-depth: How Valve makes art to enhance gameplay*, https://gamedeveloper.com/art/in-depth-how-valve-makes-art-to-enhance-gameplay |
| 3 | 2D-look in 3D: toonstap met een drempel, schaduwkleur als vaste tweede kleur (geen donkerder rekenen), binnenlijnen in de textuur, contour apart, normalen van het gezicht met de hand gericht. | Motomura, *GuiltyGearXrd's Art Style*, https://www.ggxrd.com/Motomura_Junya_GuiltyGearXrd.pdf |
| 4 | Leesbaarheid hangt aan helderheid, niet aan tint: toets in grijswaarden. Contrast trekt aandacht; als alles contrast heeft, valt niets op. | Icewyrm, *Reducing Visual Confusion In Your Game*, https://icewyrmgames.github.io/research/reducing-visual-confusion-in-your-game |
| 5 | Maatwerkfiguren: kleding als losse stukken op één skelet, kleur via maskers die in de engine getint worden; een textuuratlas samenstellen tijdens het spel is de volgende stap. | Flamebait, *Character Customization Setup and Pipeline*, https://flamebait.itch.io/forge-and-fight/devlog/157008/devlog-character-customization-setup-and-pipeline |
| 6 | Gezichtsuitdrukking door ogen en mond als aparte textuurdelen te wisselen (Animal Crossing-aanpak). | 80.lv, *Custom Animal Crossing Villager 3D Rig*, https://80.lv/articles/custom-animal-crossing-villager-3d-rig-built-in-blender |
| 7 | `OffscreenCanvas` werkt in een worker (breed beschikbaar sinds maart 2023), `transferToImageBitmap` geeft het beeld zonder kopie door; `Path2D` bestaat ook in workers. | MDN, https://developer.mozilla.org/docs/Web/API/OffscreenCanvas en https://developer.mozilla.org/docs/Web/API/Path2D |
| 8 | `renderer.initTexture()` doet de upload meteen (synchroon), zodat die later geen hapering geeft. | three.js forum, https://discourse.threejs.org/t/is-there-a-way-to-await-webglrenderer-inittexture/26503 |
| 9 | De hapering als iets voor het eerst in beeld komt is de textuurupload (`texImage2D`); `ImageBitmap` haalt het decoderen weg, kleinere texturen de rest. Upload dus vóórdat het ding zichtbaar is. | three.js forum, https://discourse.threejs.org/t/framedrop-when-object-appears-in-view/6177 |

**Wat dit hier betekent.** In de stad zie je jezelf meestal **van achteren** (`proef-stad/shots/2`, `5`, `6`): 216 px hoog op
desktop, 351 px op telefoon, hoofd 32/53 px (E §1). Van boven is de figuur 37 px met een hoofd van 5 px (`shots/1`). Het
gezicht zie je alleen in gesprek, maker en filmpje. Herkenning in de stad hangt dus aan: haar of hoofddeksel van achteren en
van boven, de kleur van de bovenste laag op de romp, de broek, de schoenen, en een paar opvallende stukken. 's Nachts
(`shots/5`) verdwijnt een donkere outfit nu helemaal in de straat: dat moet de shader oplossen, niet de speler.

## 2. Toets

**Goed.** Eén model en één `spec` voor alle tekenaars (06 §1.3); alleen opnieuw bouwen bij een nieuwe `sleutel`; vaste
paletten (06 §3.4), dus 2D en 3D kunnen dezelfde hexwaarden gebruiken; E's keuze voor low-poly met skelet en een textuur per
persoon in plaats van voxels; E's regel "kleur en patroon altijd in de textuur, vorm alleen bij een ander silhouet".

**Fout of zwak** (de volledige lijst met getallen staat in §6):
1. Er is geen **achteraanzicht** in 2D (06 §4: "wat nog ontbreekt: zij/achter"). Precies het beeld dat de stad toont, bestaat
   nergens anders. Zonder 2D-rug gaat elke 3D-bouwer zelf een rug verzinnen.
2. **Verhoudingen staan op drie plekken met drie getallen** (2D `skelet()`, 06 §2.4, 04 §6.1, E §3.2): knie 0,44 tegen 0,48 m,
   pols 0,81 tegen 0,88 m, bouw als één factor (0,9/1/1,1/1,22) terwijl de 2D-proef per zone schaalt (taille breed 1,35,
   schouder breed 1,15). Een brede man is in 2D een peer en in 3D een opgeblazen doos.
3. E §3.2 zet het **materiaal in het alfakanaal** van een canvas. Canvas 2D bewaart kleuren voorvermenigvuldigd met alfa:
   bij alfa 0 is de kleur weg, bij 0,33 houd je een derde van de kleurstappen over. Dat werkt niet.
4. E's lijfvak (128 × 192 px) heeft geen plek voor de **pand van een lange jas**; de jasschil "lang" leent de uv van het
   bovenbeen. Bij elke pas steekt dan een been in jaskleur door de jas.
5. De catalogus geeft per stuk alleen een **aantal** kleurvarianten (`catalogus.js:25`), nog geen `{c,c2,c3,pat,mat}`. Namen vragen
   om patronen die in 06 §3.3 niet bestaan: bont, kant, krokodil, reflectiestreep, opdruk (nummer 10, logo).
6. Geen regel voor een **snit zonder 3D-vorm**; 06 §2.4 eist "elke snit heeft een 3D-vertaling" zonder terugval.

## 3. Aanbevelingen

### 3.1 Eén skelet voor 2D en 3D (`PERSOON.SKELET` in `persoon-model.js`)

Bron is de 2D-proef (`persoon-proef.html:114-131`, 1 eenheid = 5 mm, vloer y=386), omdat de eigenaar die tekening goedkeurt.
Beide tekenaars lezen deze tabel; niemand zet nog eigen maten.

| punt (m, figuur m, gemiddeld, 1,80) | kruin | kin | nekbasis | schouder | elleboog | pols | heup | kruis | knie | enkel |
|---|---|---|---|---|---|---|---|---|---|---|
| hoogte | 1,80 | 1,54 | 1,47 | 1,42 | 1,10 | 0,81 | 0,93 | 0,79 | 0,44 | 0,09 |

Hoofd 0,26 m (6,9 koppen) in 2D én 3D. **Lengte**: `s = LENGTE[lengte] × FIG[figuur] / 1,80` met LENGTE 1,71/1,76/1,80/1,85/1,89
en FIG m 1, n 0,965, v 0,93. In 3D: alle botverschuivingen × s, het hoofd niet; in 2D net zo (nu schaalt `skelet()` het hoofd
mee, dat wordt `s` alleen onder de nek). Verschil tussen 1,71 en 1,89 blijft 18 cm, zoals 06 §2.1 wil.

**Bouw en figuur per zone** (factor op de breedte, gemiddeld m = 1; uit dezelfde 2D-tabel):

| zone | m smal / gem / stevig / breed | v smal / gem / stevig / breed |
|---|---|---|
| schouder | 0,95 / 1 / 1,07 / 1,15 | 0,84 / 0,89 / 0,96 / 1,05 |
| borst | 0,94 / 1 / 1,10 / 1,22 | 0,87 / 0,93 / 1,03 / 1,15 |
| taille | 0,93 / 1 / 1,15 / 1,35 | 0,78 / 0,85 / 1,02 / 1,22 |
| heup | 0,93 / 1 / 1,10 / 1,25 | 1,05 / 1,12 / 1,24 / 1,37 |
| ledematen | 0,90 / 1 / 1,12 / 1,26 | 0,80 / 0,88 / 0,98 / 1,10 |

Hoofdbreedte v 0,94. Diepte (z) van de romp = `1 + (breedte − 1) × 0,8`.

**Als schaling van het skelet, zonder nieuwe geometrie**: het rompmodel is een loft van ringen; elke vertex krijgt een
attribuut `aZone` (0 kruis, 1 heup, 2 taille, 3 borst, 4 schouder, met een mengwaarde tussen twee ringen). De shader schaalt
x en z met `uZone[5]` vóór de botmatrix (in de rustruimte van het bot, niet doorgegeven aan kinderen, dus geen scheefstand bij
draaien). Ledematen schalen x/z met de ledematenfactor. Jas- en kledingvormen dragen dezelfde `aZone`, zodat ze meegroeien.
LOD1 krijgt dezelfde vijf getallen als instance-attribuut. Zo delen alle personen met dezelfde vormen één geometrie.

### 3.2 Herkenbaarheid: regels die je kunt meten

| # | Regel | Getal / toets |
|---|---|---|
| R1 | **Zelfde kleur in licht**: het belichte vlak in 3D is precies de paletkleur uit 2D; de schaduwband is `tonen().s` uit de proef (huid `mix(c×0,8, #7d2f27, 0,17)`, stof `mix(c×0,72, #1c2440, 0,2)`), randlicht `tonen().r`. Dezelfde formule in GLSL, met een masker huid/stof. Geen tonemapping op het persoonsmateriaal, of een gekalibreerde. | gemiddelde kleur per zone (haar, bovenste romplaag, broek, schoenen) in een 3D-render bij daglicht tegen 2D: ΔE (OKLab) ≤ 0,04 |
| R2 | **Zelfde silhouet**: 2D voor/achter en 3D orthografisch voor/achter in pose `staan`. | overlap (IoU) van de twee maskers ≥ 0,85 bij 128 px hoog, voor 24 vaste personen |
| R3 | **De rug telt het zwaarst**: elke snit heeft een rugbeeld in 2D (`kant:'achter'`) én in de textuur. Wat een stuk opvallend maakt, staat ook op de rug: Kade 13-logo op hoodie en windjack, nummer 10 op het voetbalshirt, reflectiestrepen rondom, de achterband van de snapback in goud. | elk stuk met `signaal` heeft minstens één signaal op de rug |
| R4 | **Signaalstukken minstens 2 cm (2 px in derde persoon)**: ketting goud ≥ 2 texels, Cubaanse schakel 3, horlogekast 4 × 4 cm, oorbel 2 cm, montuur 1,5 cm. Kleiner dan echt is verboden, iets groter mag. Ring en paracord zijn de uitzondering (alleen eerste persoon en handsprites). | lijst `signaal` per stuk; test zoekt de signaalkleur in de render op 3,6 m |
| R5 | **Haar van boven**: kruin en hoofddeksel bovenop krijgen +8% helderheid in de textuur (licht valt van boven), want van boven is dat het enige wat je ziet. | bovenstand: haar/hoed-kleur zichtbaar in ≥ 6 px |
| R6 | **Nachtvloer**: het persoonsmateriaal belicht nooit minder dan 35% van de basiskleur en houdt randlicht (fresnel × 0,18, E §3.1); de speler krijgt daarbovenop 0,1 extra. Een zwarte outfit blijft zo een vorm. | in `shots/5`-situatie: helderheidsverschil figuur/stoep ≥ 15% |
| R7 | **Geen dubbelganger**: binnen 45 m draagt geen voorbijganger hetzelfde kapsel + haarkleur + kleur van de bovenste laag als de speler. | controle in de voorbijgangergenerator |
| R8 | **Ver weg blijft de volgorde staan**: LOD1 (64²) neemt de 256² gemiddeld over en zet daarna de signaaltexels terug; LOD2 krijgt vier kleuren in deze volgorde: haar of hoofddeksel, bovenste romplaag, broek, schoenen (04 noemt er twee, E vier: vier geldt). | |

### 3.3 Koppeltabel: elke snit en elk kapsel

Uit `catalogus.json`: 54 snitnamen, 55 combinaties plek+snit (`band` zit op hoofd én pols). Advies: hoofd-`band` heet
`zweetband`. Vorm = een van E's 23 kledingvormen; "textuur" = alleen geschilderd op lijf of kap.

| plek · snit (stukken) | 3D | vorm (driehoeken) | in de textuur | terugval |
|---|---|---|---|---|
| hoofd · pet (zwarte pet, Kade 13 cap, IJzerkop met nachtkijker, snapback) | vorm | pet 90; nachtkijker als opzetstuk +24 (24e vorm, voorstel) | kleur, logo voor en achter | kap in kleur c |
| hoofd · beanie (gebreide muts, Nachtwacht) | vorm | beanie 70 | gebreid/rib | kap |
| hoofd · zweetband | textuur | - | band om de kap | - |
| hoofd · bucket (vissershoedje) | vorm | bucket 110 | kleur | pet |
| hoofd · helm (motorhelm) | vorm | helm 140, verbergt haar en gezicht | vizier glans | beanie × 1,3 |
| hoofd · skimasker | textuur | kap over het hele hoofd, verbergt haar | gebreid, gaten voor ogen en mond (flipboek blijft) | - |
| hoofd · baret / gleufhoed (Borsalino, Lupo) / bontmuts | vorm | 60 / 150 / 160 | fluweel / band / bont | beanie |
| gezicht · bril, zonnebril (piloot, clubbril), sportbril (Kwiek, schietbril), veiligheidsbril | vorm | montuur recht / rond / sport (40-60); veiligheidsbril = sport | glas: c2, glans | textuur op het gezicht |
| gezicht · mondkap, nekwarmer | textuur | - | onderste helft gezicht (nekwarmer ook nek) | - |
| gezicht · grill (goud, diamant) | textuur | - | tanden in de mondcellen van het flipboek, metaal | - |
| nek · ketting (8) | textuur | hanger 12 bij kruisje, penning, medaillon, iced-out (LOD0) | schakel 2-3 texels, metaal; onder een dichte jas onzichtbaar, in de V wel (laagvolgorde 06 §3.5) | - |
| nek · sjaal (kasjmier) / bandana | vorm / textuur | sjaalring 80 / - | ruit of effen / driehoek op de borst | textuur |
| nek · das, vlinderdas | textuur | - | voorkant, vlinderdas 4 × 3 texels | - |
| bovenlijf · hemd, tee (3), tacshirt, vest (kevlar) | textuur | - | mouwlengte, opdruk voor/rug, camo, platen | - |
| bovenlijf · overhemd (3), polo, blouse | textuur | kraag 40 | knopen, manchet, glans | zonder kraag |
| bovenlijf · hoodie (2) | textuur | capuchon 90 (af; op bij situatie `klus`) | koord, buidelzak, rugprint | zonder capuchon |
| bovenlijf · tracktop (2), col | textuur | - / col 50 | strepen op de mouw, rits; rib | - |
| jas · jack (3), bomber, leer (2) | vorm | jasschil kort 300 | denim, reflectie, ribboord, glans, krokodil | lijf-textuur |
| jas · bodywarmer, tacvest | vorm | kort zonder mouwen | quilt, vakken | lijf-textuur |
| jas · colbert (2) | vorm | colbert 340 | revers, krijtstreep, fluweel, pochet | kort |
| jas · trench (4), bontjas | vorm | lang 420; bontjas lang × 1,03 plus sjaalring als kraag | ceintuur, knopen, bont | colbert |
| jas · overall (Nachtwacht) | textuur | - (verbergt bovenlijf en broek) | romp, armen en benen | - |
| handen · handschoen (7), wraps | textuur | - | knokkels goud = metaal; kant = 50% huid | - |
| pols · horloge (7) / band (5) | textuur | horlogekast 12 (LOD0) / - | band 2 texels, altijd linkerpols zoals in 2D | - |
| ring · ring (9) | textuur | alleen op de eerste-persoonshand | 1 texel | - |
| broek · jeans, skinny, pantalon (4), cargo (4), jogging (3), kort | textuur | geen; pijpwijdte als ringschaal 0,9 / 1,0 / 1,08 | denim, vouw, zakken, kniestukken, boord; kort: huid onder de knie | - |
| schoenen · sneaker (6), kist (5), net (2), hak, slipper | vorm | 70 / 90 / 60 / net + hakblok 12 / 30 | zool, veters, rode zool, witte sokken | sneaker |

**Kapsels (24) op 12 vormen.** UV van elke haarvorm loopt van wortel (v=0) naar punt (v=1): `tint` uitgroei en punten zijn dan
een verloop langs v, grijze slapen een vlek op de kap.

| vorm | kapsels |
|---|---|
| kap (schil 1 cm, kapsel in de textuur) | kort, zijscheiding, fade, buzz, kalend (huid bovenop), cornrows (vlechtlijnen) |
| kuif | kuif, opgeschoren (kort bovenop, zijkant kaal in de textuur): hier wijk ik af van E, dat opgeschoren een kap geeft |
| bol (3 maten) | twists (klein), krullen (midden), afro (groot): wijkt af van E, krullen-lang hoort bij lang |
| lang (tot de schouder, gewicht half op de romp) | lang, golvend, krullen-lang (schaal 1,15 en krultextuur) |
| bob · pony-rand · staart · knot · vlecht · dreads · kam · stekels | bob · pony · paardenstaart · knot en manbun · vlechten · dreads · hanenkam · stekels |
| geen | kaal |

Onder een hoofddeksel: alle haarvertices boven de hoedrand worden bij het bouwen op de rand geklemd (ook binnen de straal van de
hoed); wat eronder uitsteekt blijft (staart, lang, vlecht, dreads, bol-onderkant). Helm, skimasker en bontmuts verbergen alles
behalve lang, vlecht en dreads. **Baarden (8 plus geen)**: stoppels, snor, sik, bakkebaarden, hoefijzer in de gezichtstextuur;
ringbaard, kortebaard, baard als volumevorm in 3 schalen met een eigen textuurcel in de baardkleur.

### 3.4 Wat er gebeurt met een snit zonder 3D-vorm

`SNIT3D[snit] = {vorm?, vak, verbergt?, signaal:[...], terug}`. Volgorde bij het bouwen: eigen vorm → `terug` (een bestaande
vorm, eventueel geschaald) → alleen textuur in kleur c op lijf of kap. Nooit niets, nooit grijs. `test-persoon.js` faalt als
een snit uit de catalogus geen regel heeft of als een `terug` naar een onbekende vorm wijst; in de ontwikkelversie geeft het
spel een waarschuwing met de stukken die op terugval draaien. Nieuwe snitten komen pas in de catalogus met een `terug`.

### 3.5 Het gezicht uit dezelfde onderdelen als 2D

`persoon-svg.js` levert het gezicht als losse onderdelen met paden in hoofd-coördinaten (`viewBox 76 6 68 80`): `ogen(vorm, kleur,
stand)`, `wenkbrauw(vorm, stemming)`, `mond(vorm, lip, stand)`, `neusSchaduw`, `oren`, `rimpels(leeftijd)`, `kenmerken`, `baard`.
De SVG-tekenaar maakt er tekst van; de textuurschilder maakt er `new Path2D(pad)` van op een `OffscreenCanvas` in de worker.
Dezelfde paden, dus dezelfde ogen. Alleen de lijndikte verschilt: een stand `lod:'textuur'` met lijn ≥ 1 texel en zonder lijnen
die kleiner worden dan een texel (rimpels pas vanaf leeftijd 2). Kaakvorm, neus en oren zijn in 3D geometrie (E §3.2), dus in de
textuur alleen de neusschaduw, geen neuslijn. Flipboek (cellen naast elkaar, uv-verschuiving): 4 oogstanden (open in de eigen
ogenvorm, half, dicht, wijd), 6 wenkbrauwen (rustig, vrolijk, koel, boos, bang, pijn: de stemmingen van 06 §2.1), 8 monden
(die 6 plus 2 praatstanden) in de eigen mondvorm en lipkleur. Iris op 64 px gezichtsbreedte: 4 texels.

### 3.6 Patronen en afwerking in 3D

Eén lijst `PATROON` met per patroon een periode in centimeters; 2D maakt er een SVG-`pattern` van, 3D een pixeltegel. Periode in
3D = max(periode, 4 texels) voor lijnpatronen, anders gaat het flikkeren. Bij 128 texels/m is 1 texel 0,78 cm, in derde persoon
op desktop ±1 pixel.

| patroon | periode 2D (proef) | in 3D | LOD1 |
|---|---|---|---|
| denim | 1,5 cm diagonaal | diagonaal elke 2 texels, contrast 0,25 | gemiddelde kleur |
| krijtstreep | 2,75 cm | 1 texel elke 4 (3,1 cm) | +4% helderheid |
| rib, gebreid | 1,2 / 1,6 cm | verticale lijn elke 2 texels, zacht | gemiddelde |
| ruit | 6 cm | ruit 8 × 8 texels | blijft (1 texel per ruit) |
| camouflage | 13 cm | vlekken 4-12 texels | blijft |
| slangen- en krokodillenleer | 2,5 × 2 cm | schubben 4 × 3 texels | gemiddelde |
| quilt | 4,5 cm | naad elke 6 texels met lichte rand | blijft |
| nieuw: bont, kant, reflectie, opdruk | - | bont: ruis 2 texels + lichte rand; kant: 50% huid; reflectie: band 3 texels, licht in het masker; opdruk: plaatje op vaste plek voor/rug | reflectie en opdruk blijven |

Filter: `magFilter = NearestFilter` (pixelgevoel), maar `minFilter = LinearMipmapLinear`: van ver middelt een patroon uit
in plaats van te flikkeren. Afwerking staat in een **aparte maskertextuur** van 128 × 128 (R: mat 0 / glans 85 / fluweel 170 /
metaal 255, G: huid, B: randlichtsterkte; signaaltexels B=255). Glans = smalle spiegelband, fluweel = rand lichter dan midden
(fresnel), metaal = harde spiegelpunt. Licht wordt nooit in de kleurtextuur geschilderd; wel de diepe schaduw waar stof knelt
(oksel, kraag, kruis, 2-3 texels in `tonen().d`), plooilijnen en binnenlijnen (1 texel in `tonen().l`), zoals Guilty Gear.

### 3.7 Opbouw van de textuur (256 × 256; speler, gesprekspartner en maker 512 × 512, zelfde indeling)

| vak (x, y, b × h px) | inhoud | dichtheid |
|---|---|---|
| 0,0 · 128 × 88 | romp rondom (voor, zij, achter, zij), nek tot kruis | 128/m |
| 128,0 · 64 × 88 | been (gespiegeld; slijtage mag symmetrisch) | 128/m |
| 192,0 · 64 × 80 | armen links en rechts apart (horloge, tattoo per kant) | 128/m |
| 192,80 · 64 × 24 | handen | 128/m |
| 0,88 · 128 × 40 | **pand** van colbert en lange jas (eigen uv, nooit de benen) | 80/m |
| 128,88 · 40 × 24 | schoenen (gespiegeld) | 128/m |
| 0,128 · 64 × 64 | gezicht voor, zonder ogen en mond | ±300/m |
| 64,128 · 64 × 32 | zij- en achterkant hoofd, oren, nek | 150/m |
| 64,160 · 64 × 32 | kraag, col, capuchon, sjaal, hoedrand | |
| 128,128 · 128 × 64 | haar en hoofddeksel | |
| 0,192 · 128 × 64 | flipboek: ogen 4, wenkbrauwen 6, monden 8 | |
| 128,192 · 128 × 64 | baardvolume, opdruk/logo, hanger, reserve | |

Samen ±55 k van 65,5 k texels; elk eiland 2 texels verlengd aan de rand (geen naden bij mipmaps).

**Schilderen** (worker `persoon-textuur.js`, zelfde modules `persoon-model.js` en de padfuncties van `persoon-svg.js`):

```js
onmessage = ({data:{spec, maat}}) => {               // maat 256 of 512
  const c = new OffscreenCanvas(maat, maat), g = c.getContext('2d'), m = new OffscreenCanvas(maat/2, maat/2);
  for (const laag of LAGEN_3D) for (const st of spec.lagen[laag])   // zelfde volgorde als 06 §3.5
    UITSLAG[st.snit](g, m, st, spec.lijf);           // naaipatroon met dezelfde parameters als 2D: mouw, kraag, rits, opdruk
  gezicht(g, spec); flipboek(g, spec); haar(g, spec); randen(g);
  const kleur = c.transferToImageBitmap(), masker = m.transferToImageBitmap();
  postMessage({sleutel: spec.sleutel, kleur, masker}, [kleur, masker]);
};
```

Kleding wordt dus niet uit de 2D-vooraanzicht geprojecteerd (dat kan niet voor zij en rug) maar als uitslag getekend met
dezelfde parameters, kleuren en patroontegels; het gezicht wél met de 2D-paden. Hoofdthread: `tex.image = kleur;
renderer.initTexture(tex)`; pas het beeld erna wisselt de figuur van textuur. De oude textuur blijft tot dan staan.

**Zonder haperen**: (1) schilderen in de worker (doel ≤ 6 ms voor 256² op een middentelefoon, buiten de hoofdthread);
(2) hoogstens één nieuwe upload per beeld, en alleen voor figuren die nog niet in beeld zijn of al een oude textuur hebben;
(3) vaste maten, `Texture`-objecten uit een pool hergebruiken; (4) voorbijgangers (40/24) tijdens het laadscherm; andere spelers
zodra ze binnen 60 m komen, dus vóór de LOD1-grens van 45 m; (5) omkleden in de stad: 0,3 s ditherwissel (04 §11.3) dekt het
moment; (6) zonder `OffscreenCanvas` in een worker: dezelfde code op de hoofdthread, per laag een beeld, ≤ 3 ms per beeld;
(7) cache in het geheugen per `sleutel`, 16 stuks. Meten in `meet.js`: geen beeld boven 20 ms door een persoonswissel.

## 4. Wat eruit kan en wat moet blijven

- **Eruit**: voxels en "tweede kleur op vaste vlakken" (06 §2.4), materiaal in alfa (E §3.2), losse maten per tekenaar, de
  jasschil op de uv van het been, `top` uit de proef (bestaat niet in de catalogus; wordt `hemd`).
- **Blijven**: paletten en `tonen` als enige bron van kleur in 2D en 3D, E's 23 vormen en 12 haarvormen, E's flipboek,
  het tekenbestand `spec` als enige invoer, de laagvolgorde van 06 §3.5 ook voor de textuur.

## 5. Vijf beslispunten

1. **Eén `SKELET` uit de 2D-proef voor beide tekenaars**, lengte zonder hoofd, bouw per zone via `aZone`. Advies: ja. Risico:
   in 2D een peervorm en in 3D een doos, armen en knieën op een andere hoogte; de speler herkent zich niet.
2. **Eerst de 2D-rug, dan 3D.** Elke snit krijgt `kant:'achter'` en een rugsignaal (R3) vóór bouwstap 6 van 06. Advies: ja.
   Risico: de stad toont een rug die in de maker nooit te zien was.
3. **Textuur uit dezelfde tekencode**: gezicht met de 2D-paden via `Path2D`, kleding als uitslag met dezelfde parameters,
   schilderen in een worker, aparte maskertextuur, upload vóór het in beeld komt. Advies: ja. Risico: twee tekenstijlen die uit
   elkaar groeien, en haperingen bij elke voorbijganger.
4. **`SNIT3D` met verplichte `terug` en `signaal`**, 55 snitten (`zweetband` apart), nachtkijker als 24e vorm, patronen
   bont/kant/reflectie/opdruk erbij en per variant `{c,c2,c3,pat,mat}` in de catalogus. Advies: ja. Risico: stukken die in de stad
   onzichtbaar, grijs of verkeerd zijn, en 415 varianten die niemand heeft ingevuld.
5. **R1-R8 als test** (ΔE ≤ 0,04, IoU ≥ 0,85, signaal ≥ 2 px, nachtvloer 35%, geen dubbelganger) naast de Playwright-vergelijking
   van 06. Advies: ja, met een korte proef van vijf spelers die zichzelf uit zes figuren in de stad kiezen. Risico: "lijkt er niet
   op" blijkt pas na de bouw.

## 6. Verschillen tussen de documenten en wat geldt

| # | Onderwerp | 06 | catalogus / proef | 04 | E | Geldt |
|---|---|---|---|---|---|---|
| 1 | snitten | §3.6 "±35", maar de lijst telt 53; §0 en bouwvolgorde "35" | 54 namen, 55 plek+snit | - | 54 | 55 (catalogus, `band` gesplitst) |
| 2 | stukken / varianten | 126 / 415 | 126 / 415 (per plek opgeteld: 126) | - | 126 / 415 | klopt overal |
| 3 | kapsels | §1.2: 24; §4: "11 kapsels" met 12 namen, "overige 13" | proef 12 | - | 24 in 12 vormen | 24; §4 moet "12" en "12" zijn |
| 4 | baarden | "9" (incl. geen) | - | - | 8 | 8 plus geen |
| 5 | 3D-techniek | voxels, `Vox` | - | voxels, starre skinning | low-poly, twee gewichten | E |
| 6 | driehoeken LOD0 | ±1.200 blokjes (±14 k) | - | ±1.400 | ≤ 2.000 | E |
| 7 | botten | oud net zonder knie/elleboog | - | "15", tabel noemt 17 | 15 | E |
| 8 | hoofd | 0,27 m, "6,7 koppen" | 0,26 m (6,9) | 0,26 m, "6,3 koppen" (rekenfout) | 0,26 (bot 0,33 met nek) | 0,26 m, 6,9 koppen |
| 9 | lengtebereik | m 1,71-1,89, v × 0,93 (1,59-1,76) | idem | 1,65-1,95 | - | 06; 04 wordt 1,59-1,89 |
| 10 | lengte schaalt hoofd | ja (§2.1) | ja (`skelet()`) | nee | nee | nee, in 2D en 3D |
| 11 | bouw | 0,9/1/1,1/1,22 voor alles | per zone (§3.1 hierboven) | ± 12% | 0,9/1/1,1/1,22 | per zone uit de proef |
| 12 | figuur v | - | schouder −11%, heup +12%, hoofd −6% | - | −8%, +8%, −5% | proef |
| 13 | gewrichten | voet-heup 0,90 | knie 0,44, pols 0,81, elleboog 1,10, enkel 0,09 | - | knie 0,48, pols 0,88, elleboog 1,14, enkel 0,07 | proef (§3.1) |
| 14 | schouderbreedte | 0,46 | romp 0,41, met armen 0,43 | 0,46 en "0,34 breed" in de tabel | - | proef; 04 rechtzetten |
| 15 | sedan | 1,54 m | - | 1,45 m | - | 04 |
| 16 | LOD-grenzen | 12 / 40 m | - | 15 / 45 / 110 m | 12 / 45 / 120 m | E |
| 17 | draw calls LOD0 | 3 (lijf, glans, ogen) | - | 1 | 1 + schaduw | E (glans via masker) |
| 18 | LOD2-kleuren | "drie hoofdkleuren" | - | 2 | 4 | 4, volgorde R8 |
| 19 | mondstanden | 6 | - | 6, vertexkleur op 32 texels/m | 8 in een flipboek | 8 |
| 20 | patronen | 8, in 3D "niet als textuur" | varianten alleen als aantal | - | 8, in textuur | textuur, plus bont, kant, reflectie, opdruk |
| 21 | materiaal | per vlak | - | - | alfakanaal | aparte maskertextuur |
| 22 | haar onder hoed / opgeschoren / krullen-lang | - | - | - | kap / kap / bol | klemmen op de rand / kuif / lang |
| 23 | snit `top` | - | in de proef (Yara) | - | - | bestaat niet; `hemd` |
