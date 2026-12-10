# Specialist 04-06 · Personages in 3D op 1,80 m

Advies aan de hoofdontwerper van de stad-engine (ontwerp 04, §6). Specialisme: het 3D-personage zelf: vorm, skelet,
animatie, kleding in 3D, gezicht en haar, eerste-persoonshanden, detailniveaus en menigtes.
Gelezen: BRIEF, koers, inventaris 05 en 06, ontwerp 04 en 06, `proef-stad` (shots 2, 3, 6), `proef-persoon` (shots 02, 04,
`catalogus.json`), `stad-leeftijd.js`, `stad-avatar.js`, `stad-gfx.js:361-415`, `stad-emote.js`.

## 1. Beste praktijk (met bronnen)

| # | Wat bewezen werkt | Bron |
|---|---|---|
| 1 | Menigtes: alle botmatrices van alle clips in één textuur, elke instantie kiest clip en beeld via een offset; LOD per afstand met eigen mesh. 9.547 figuren in 160 calls. | GPU Gems 3, hfst. 2 *Animated Crowd Rendering*, https://developer.nvidia.com/gpugems/GPUGems3/gpugems3_ch02.html |
| 2 | Clips gebakken in een "animatietextuur": op een iPhone 6 van 150 naar 900 figuren bij 30 fps, 1.100 naar 50 calls. Kost: ±8·botten·beelden bytes per clip. Overgangen en lagen gaan niet vanzelf. | Unity, *Animation Instancing for SkinnedMeshRenderer*, https://blog.unity.com/engine-platform/animation-instancing-for-skinnedmeshrenderer |
| 3 | In three.js is niet de GPU maar de CPU de rem bij honderden `SkinnedMesh`'en (skelet bijwerken, calls). | three.js forum, *Optimization of large amounts (100-1000) of Skinned Meshes*, https://discourse.threejs.org/t/optimization-of-large-amounts-100-1000-of-skinned-meshes-cpu-bottlenecks/58196 |
| 4 | Eén samengevoegde figuur in één `InstancedMesh`, een vertex-id per lichaamsdeel, ogen/knopen/knipperen in de shader, LOD in de vertexshader, verre figuren minder vaak bijwerken. | three.js forum, *One Draw Call, Massive Crowd*, https://discourse.threejs.org/t/one-draw-call-massive-crowd-performance-engineering-in-three-js/89928 |
| 5 | Kant-en-klare `InstancedMesh2` met skinning per instantie, LOD en aparte schaduw-LOD (`addShadowLOD`). | *@three.ez/instanced-mesh*, https://discourse.threejs.org/t/three-ez-instancedmesh2-enhanced-instancedmesh-with-frustum-culling-fast-raycasting-bvh-sorting-visibility-management-lod-skinning-and-more/69344 |
| 6 | Vloeiende animatie uit heel weinig sleutelbeelden plus procedurele tussenstappen, tempo uit de snelheid, IK voor voeten. | David Rosen (Overgrowth), GDC 2014 *An Indie Approach to Procedural Animation*, https://www.gdcvault.com/play/1020049/Animation-Bootcamp-An-Indie-Approach |
| 7 | 120+ humanoïde clips (lopen in 8 richtingen, zitten, vallen, vechten, emotes) op één rig, **CC0**, GLB. | Quaternius, *Universal Animation Library*, https://quaternius.com/packs/universalanimationlibrary.html |
| 8 | Low-poly figuren met één gedeelde kleurtextuur (1024² terug te schalen naar 128²), CC0: kleur via textuur, niet via aparte meshes. | KayKit *Character Pack: Adventurers*, https://kaylousberg.itch.io/kaykit-adventurers |
| 9 | Mixamo is royaltyvrij in spellen, maar over het verspreiden van de ruwe bestanden zegt de FAQ niets: niet als bron voor een open map. | Adobe, *Mixamo FAQ*, https://helpx.adobe.com/en/creative-cloud/faq/mixamo-faq.html |
| 10 | Eerste persoon: armen in een eigen laag met een eigen camera en vaste FOV, na de wereld getekend, werpen geen schaduw; zo steken ze nooit door muren. | Bevy, *First person view model*, https://bevy.org/examples/camera/first-person-view-model/ en Unreal, *First Person Rendering*, https://dev.epicgames.com/documentation/en-us/unreal-engine/first-person-rendering |
| 11 | Lage resolutie, vlakke samenhangende schaduw en een zachte omtrek houden 3D-figuren leesbaar met weinig pixels. | *A Short Hike*, PlayStation Blog, https://blog.playstation.com/2021/08/05/crafting-a-tiny-open-world-a-look-behind-the-scenes-at-the-creation-of-a-short-hike/ |
| 12 | Grote menigtes: weinig unieke figuren die steeds terugkomen (recycling), veel goedkope op afstand. | GDC 2015 *Massive Crowd on Assassin's Creed Unity: AI Recycling*, https://www.gdcvault.com/play/1022141/Massive-Crowd-on-Assassin-s |
| 13 | Dichtbij is een echte mesh nodig; verder weg zijn goedkopere vormen even goed, zonder dat mensen het verschil zien. | *From Far and Near: Perceptual Evaluation of Crowd Representations Across LoD*, https://arxiv.org/html/2510.20558 |

**Wat dat voor dit spel betekent.** Hoeveel pixels een personage krijgt, bepaalt alles (eigen berekening, 450 spelpixels
hoog, FOV 55°; telefoon staand 844 hoog, FOV 62°):

| afstand | situatie | figuur desktop / telefoon | hoofd desktop / telefoon |
|---|---|---|---|
| 1,2 m | gesprek, karaktermaker | 648 / 1053 px | 97 / 158 px |
| 3,6 m | derde persoon (speler) | 216 / 351 px | 32 / 53 px |
| 6 m | voorbijganger dichtbij | 130 / 211 px | 19 / 32 px |
| 12 m / 45 m / 110 m | | 65 / 17 / 7 px · 105 / 28 / 11 px | 10 / 3 / 1 px · 16 / 4 / 2 px |
| 36 m bovenaf (FOV 34°) | bovenstand | 37 px | 5 px |

Een detail van 1 cm is in derde persoon ±1 pixel. Alles wat kleiner is, flikkert of verdwijnt. Wat je van dichtbij moet
herkennen (gezicht, kapsel, patroon) moet dus in een **textuur** op 30-300 texels per meter, niet in losse blokjes.

## 2. Toets van de huidige code en het concept

**Goed**: echte maat 1,80 m zonder factor 1,18 (04 §4, nu `stad-avatar.js:33`, `stad-gfx.js:376`); clips als gegevens in code
met twee lagen en tempo uit de snelheid (04 §6.2); alleen opnieuw bouwen bij een nieuwe `sleutel` en één `SNIT3D`-tabel
(06 §2.4); de **inhoud** van het verhaalgezicht (`stad-leeftijd.js:413-479`: 8 monden, oogleden, wenkbrauwen per stemming,
rimpels in vier stappen, wallen, baard, bril). Die lijst nemen we over, de techniek niet.

**Fout of zwak**
1. **Botten tellen niet** (04 §6.1): "15 botten", maar de tabel noemt er 17 (hoofd, nek, borst, buik, bekken + 12).
2. **LOD0 verschilt een factor 10**: 04 zegt ±1.400 driehoeken, 06 §2.4 ±1.200 blokjes = ±14.400 driehoeken. Twaalf zulke
   figuren zijn 170 k driehoeken, bijna het hele telefoonbudget (220 k).
3. **Voxels te fijn voor de resolutie**: wenkbrauwen, rimpels en lipranden van 6-14 mm (`stad-leeftijd.js:421`, `:443`, `:450`)
   zijn in derde persoon minder dan een pixel; het hoofd is een mesh per oog, lid, wenkbrauw en mondstand (`:426-459`).
4. **06 §2.4 houdt het oude botnet** (`root, legL/R, torso, armL/R, head, hand`): geen knie, geen elleboog, dus geen zitten in
   een auto, fietsen, klimmen of dragen. 04 moet hier winnen.
5. **Starre skinning** (04 §6.1, §13 "laag"): bij een gesloten lijf scheurt het altijd bij knie en elleboog. Zeker, niet laag.
6. **LOD1 per lichaamsdeel** (04 §6.1): 6 + 6 calls en per figuur 6 matrices per beeld op de CPU; dat is de huidige
   `makeHumans` (`stad-gfx.js:378-413`) die inventaris 06 als knelpunt noemt.
7. **Kleding "als tweede kleur op vaste vlakken"** (06 §2.4): krijtstreep, denim, ruit en camouflage verdwijnen; 415
   varianten worden effen kleuren.
8. **06 §3.6 telt 35 snitten; de catalogus heeft er 54** (`catalogus.json`, 126 stukken, 415 varianten, nageteld).
9. **Eerste persoon heeft geen handen** (04 §8.1). **Telefoon met 12 LOD0-figuren** = 24 calls, een kwart van het budget.
10. De proef (`proef-stad/index.html:424-475`) bewijst alleen de schaal: kisten zonder gezicht met blokjeshanden
    (`shots/2-derde-dag.png`, `6-telefoon-derde-dag.png`), niet dezelfde persoon als `proef-persoon/shots/02-groot.png`.

## 3. Aanbevelingen

### 3.1 Stijlkeuze: low-poly met skelet, niet voxel

| | voxel (`Vox`) | **low-poly met skelet (advies)** |
|---|---|---|
| driehoeken LOD0 | 10-15 k | **≤ 2.000** |
| detail van dichtbij | blokjes, onder 1 cm onzichtbaar | textuur: gezicht 300 texels/m, stof 128 texels/m |
| knie, elleboog | knik met gat of stijf | buigt met twee gewichten op de gewrichtsring |
| 415 kleurvarianten en patronen | geometrie opnieuw kleuren, patronen kunnen niet | textuur opnieuw schilderen, patronen gratis |
| gelijk aan het 2D-portret | ander tekenwerk | zelfde palet, zelfde schaduwbanden, zelfde gezichtsonderdelen |
| zonder tekenprogramma | ja | ja: vormen worden in code gebouwd uit parameters |

Vormtaal: **afgeschuinde blokken**. Ledematen zijn lofts van achthoekige ringen (een doos met afgeronde hoeken) langs het bot,
het hoofd een afgeronde doos met kaak- en wangringen. Dat blijft familie van de blokkige stad, maar is een poppetje met vorm.
Het pixelgevoel komt uit de tekenresolutie en `NearestFilter`, zoals A Short Hike. Bestand: `wezens/vorm.js` (loft, ring,
afgeronde doos), `wezens/persoon3d.js` (spec → geometrie + textuur).

**Cartoon zoals in 2D**: één `persoonMateriaal` met een toonstap van twee banden (licht/schaduw bij N·L ≈ 0,15, een pixel
overgang), schaduwtint warm op huid en koel op stof (masker in de textuur), koel randlicht van rechts (fresnel × 0,18),
glans/fluweel/metaal via het materiaalkanaal. De contourlijn uit de nabewerking (04 §5.6) geeft de omtrek van de 2D-figuren.

### 3.2 Opbouw van het model

**Skelet: 15 botten** (bekken is de wortel; de nek hoort bij het hoofd, één rugbot buigt vanaf de taille):

| # | bot | ouder | kop (m, bij 1,80) | lengte |
|---|---|---|---|---|
| 0 | bekken | - | 0,95 | 0,10 |
| 1 | romp | bekken | 1,02 | 0,44 (schouders 1,46) |
| 2 | hoofd | romp | 1,47 (nekbasis) | 0,33 (kruin 1,80) |
| 3-4 | bovenarmL/R | romp | 1,44, x ±0,20 | 0,30 |
| 5-6 | onderarmL/R | bovenarm | | 0,26 |
| 7-8 | handL/R | onderarm | | 0,18 |
| 9-10 | bovenbeenL/R | bekken | 0,92, x ±0,09 | 0,44 |
| 11-12 | onderbeenL/R | bovenbeen | | 0,42 |
| 13-14 | voetL/R | onderbeen | enkel 0,07 | 0,24 |

- **Aanhechtpunten** (geen botten): `greepR`, `greepL` (hand), `rug` (tas), `kruin` (hoed bij animaties), `oog` (camera).
- **Gewichten**: elke vertex heeft `aBot` (2 × Uint8) en `aGew` (Uint8). Alleen de gewrichtsringen (schouder, elleboog, pols,
  heup, knie, enkel, nek) krijgen 50/50 of 70/30; de rest 100%. Shader leest 2 botten.
- **Maten uit de spec**: `lijf.lengte` schaalt botlengtes (niet het hoofd, 06 §1.2), `lijf.bouw` de ringbreedtes
  (0,9 / 1 / 1,1 / 1,22), `lijf.figuur` v: schouders −8%, heup +8%, hoofd −5%; `houding` los/breed is een rustpose-correctie
  (schouderhoek, gewicht op één been) die op elke clip als additieve laag ligt.

**Driehoeken LOD0 (doel ≤ 2.000, harde grens 2.400)**: romp 260, armen 2 × 120, handen 2 × 60 (wanten met duim),
benen 2 × 130, voeten/schoenen 2 × 70, hoofd 240 (kaak, wangen, neusblok, oren), gezichtsplaatjes 24 (ogen, wenkbrauwen, mond),
haarvorm 100-400, kledingvormen 0-450.

**Gezicht**: vorm, kaak, neus en oren (06 §1.2) zijn **geometrie** (ringbreedtes, 5 neusblokjes, oorschaal). Ogen, iris,
wenkbrauw, mond, lip, sproeten, littekens, tatoeages, baardstoppels en rimpels zijn **textuur**. Ogen, wenkbrauwen en mond zijn
drie vlakjes 2 mm voor het gezicht met een uv-verschuiving per stand (flipboek): 4 oogstanden (open, half, dicht, wijd),
6 wenkbrauwstanden (de stemmingen), 8 monden (de lijst uit `stad-leeftijd.js:450-458`). Knipperen, praten en stemming kosten
dus alleen een uniform (LOD0) of een instance-attribuut (LOD1). Geen mesh per mondstand meer.

**Persoonstextuur** (per persoon, 256 × 256, vast uv-plan; geschilderd op een `OffscreenCanvas`, in een worker waar dat kan):

| vak (px) | inhoud | dichtheid |
|---|---|---|
| 0-127 × 0-191 | romp voor/achter/zij, armen, handen, benen, voeten: huid + kleding + patroon | ±128 texels/m |
| 128-191 × 0-63 | gezicht (zonder ogen/mond) met rimpels, sproeten, baardschaduw, make-up | ±300 texels/m |
| 128-255 × 64-127 | flipboek: 4 ogen, 6 wenkbrauwen, 8 monden (grill en gouden tand zitten in de mond) | |
| 128-255 × 128-191 | haar en hoofddeksel (strengen, scheiding, fade, vlechtlijnen) | |
| 0-255 × 192-255 | materiaalkanaal in alfa: 0 mat, 0,33 glans, 0,66 fluweel, 1 metaal; bit huid/stof | |

Het schilderen gebruikt **dezelfde functies** als `persoon-svg.js` voor palet, `tonen` (schaduwtint, randlicht) en de acht
patronen (06 §3.3), op een pixelraster: denim als diagonaal elke 2 texels, krijtstreep 1 texel elke 5, ruit 6 × 6, camouflage
drie vlekken van 4-9 texels, quilt als ruit met lichte rand. Zo is de 3D-persoon herkenbaar dezelfde als in het menu.

**Haar: 24 kapsels in 12 vormen** (plus textuur):

| vorm | kapsels |
|---|---|
| kap (1 cm schil, textuur bepaalt het kapsel) | kort, zijscheiding, fade, buzz, opgeschoren, kalend (masker), cornrows, twists |
| kuif | kuif (kap + blok voor) |
| bol (3 maten) | krullen, afro, krullen-lang |
| lang (tot schouder, 50/50 hoofd/romp) | lang, golvend |
| bob, pony-rand | bob, pony |
| staart, knot, vlecht ×2 | paardenstaart, knot en manbun, vlechten |
| dreads (8 strengen), kam, stekels | dreads, hanenkam, stekels |
| geen | kaal |

Onder een hoofddeksel wordt elk kapsel "kap" plus wat eronder uitsteekt (staart, lang, vlecht). Baard: textuur voor stoppels,
snor, sik, bakkebaarden, hoefijzer; één volumevorm (3 schalen) voor kortebaard, ringbaard, baard.

### 3.3 Kleding: 10 plekken, 54 snitten, 415 varianten

Regel: **kleur en patroon altijd in de textuur; een vorm alleen als het silhouet verandert.** Eén tabel `SNIT3D`
(`snit → {vlak, vorm?, verbergt?}`), 54 regels, met deze uitkomst:

| plek (snitten) | textuur | vormstukken (driehoeken) |
|---|---|---|
| hoofd (pet, beanie, band, bucket, helm, skimasker, baret, gleufhoed, bontmuts) | band en skimasker volledig; de rest kleur/logo/rib | pet 90, beanie 70, bucket 110, helm 140, baret 60, gleufhoed 150, bontmuts 160 |
| gezicht (bril, sportbril, zonnebril, veiligheidsbril, mondkap, nekwarmer, grill) | mondkap, nekwarmer, grill | montuur rond / recht / sport (40-60) |
| nek (ketting ×8, sjaal, das, vlinderdas) | ketting, das, vlinderdas | sjaalring 80, hanger 12 (alleen LOD0) |
| bovenlijf (10 snitten) | alles: mouwlengte, knopen, rits, opdruk, streep | kraag 40, col 50, capuchon 90 (op of af) |
| jas (jack, bomber, leer, bodywarmer, tacvest, colbert, trench, bontjas, overall) | alle kleur en patroon; overall alleen textuur (bedekt bovenlijf en broek) | jasschil **kort** 300 (bodywarmer en tacvest zonder mouwen), **colbert** 340 (revers, tot heup), **lang** 420 (tot knie, gewicht 50/50 op bovenbeen) |
| handen (handschoen ×7, wraps) | alles | geen |
| pols (horloge ×7, band ×5) | ring van 2 texels | horlogekastje 12 (LOD0) |
| ring (×9) | 1-2 texels op de vinger | ring op de eerste-persoonshand |
| broek (jeans, jogging, cargo, kort, pantalon, skinny) | alles; kort = huid onder de knie | geen vorm: pijpwijdte is een ringschaal (skinny 0,9, pantalon 1,0, cargo/jogging 1,08) |
| schoenen (sneaker, kist, net, hak, slipper) | kleur, zool, veters | sneaker 70, kist 90, net/hak 60 (+hak 12), slipper 30 |

Samen **23 kledingvormen + 12 haarvormen = 35 modelletjes in code**, elk met dezelfde uv-vakken als het lijf. De jasschil is
het lijf 1,5 cm opgeblazen (normaal × 0,015), zodat hij op elke bouw en elk bovenlijf past; `jasOpen` toont de V uit de
bovenlijftextuur. `situatie: 'bajes'` is alleen textuur (oranje overall). Slijtage (`slijt`) is een lichtere vlek in de textuur.

### 3.4 Animaties

**Formaat** (`wezens/clips.js`): per bot sleutels als Euler-graden, bekkenhoogte in meters, gespiegeld met `spiegel:true`.
Bij het laden wordt alles op 30 beelden/s **gebakken** naar één botTextuur (RGBA16F, 15 botten × 3 texels per beeld). LOD0
mengt op de CPU (overgang 0,15 s, lagen, IK) en schrijft zijn eigen rij; LOD1/2 lezen het gebakken beeld. Eén bron, dus geen
sprong bij een LOD-wissel.

**Zonder tekenprogramma**: (a) een **generator** `cyclus({pas, tempo, heupzwaai, armzwaai, voorover, knieHef})` maakt lopen,
rennen, sprinten, sluipen en achteruit uit zes getallen (Overgrowth-aanpak), fase = afgelegde weg / paslengte, dus geen
glijdende voeten; (b) **sleutels in code** voor korte handelingen; (c) **tweebots-IK** (analytisch) voor voeten op stoepjes en
treden en voor handen op stuur, deurgreep en toonbank. Voertuigen en meubels krijgen aanhechtpunten (`deurL`, `stoel`,
`stuur`, `zitting`), zodat één instapclip voor alle auto's werkt; (d) een **clipbank-pagina** `scripts/stad2/clips.html`
met een schuif per bot, tijdlijn, spiegelen en export naar JSON; (e) voor ±12 moeilijke clips (vallen, opstaan, klimmen,
vechten) de **Quaternius-bibliotheek (CC0)**, via `scripts/stad2/neem-over.js` (alleen rotaties, 65 → 15 botten).
Geen Mixamo. Namen gelijk aan de 2D-houdingen van 06 §2.1, zodat 2D en 3D dezelfde woorden gebruiken.

| groep | clips (duur s; L = lus) | bron | gebeurtenis |
|---|---|---|---|
| staan | staan 4 L, wachten-telefoon 6 L, armen-over-elkaar 5 L, rondkijken 3, draaien-op-plek 0,5 | code | |
| bewegen | lopen 1,0 L, rennen 0,66 L, sprinten 0,55 L, sluipen 1,4 L, achteruit 1,2 L, trap/stoep (lopen + IK) | generator | voetstap |
| springen, vallen | springen (af 0,2, lucht L, land 0,3), struikelen 0,6, vallen-achterover 0,8, liggen L, opstaan 1,2, klimmen-hek 1,4 | Quaternius + IK | land, op |
| voertuig | instappen 1,2 (gespiegeld voor rechts), uitstappen 0,9, rijden L (IK stuur), achterom-kijken 0,6, carjack-trekken 1,0, fiets-op 0,6, fietsen L, scooter L, eraf-vallen 1,0, staan-in-tram L | code + IK | deur-open, deur-dicht |
| zitten | zitten-bank L, zitten-kruk L, zitten-terras-drinken L, gaan-zitten 0,7, opstaan-stoel 0,8 | code + IK | |
| klussen | wrikken 1,2 L, slot-kraken L, ruit-inslaan 0,6, zakkenrollen 0,8, graaien 0,8, kluis-draaien L, sleutelen-gebukt L, spuiten L, oogsten 1,0 L, bukken-oprapen 0,7, geven 0,8, geld-tellen L | code | raak, pak, los |
| bovenlijf (laag) | dragen-doos L, tas-hand L, bellen L, typen L, praten ×3 L, handen-omhoog L, geboeid L, richten L | code | |
| vechten | stoot L/R 0,35, trap 0,5, blok L, geraakt 0,3, neergaan 0,8 | Quaternius + code | treffer |
| emotes | de 9 van `stad-emote.js`: zwaai, dans, juich, buig, duim, flex, uitdaag, zit, strooi | code | |

Samen **±58 clips, ±2.150 beelden, ±0,8 MB** botTextuur. Gezicht: knipperen elke 2-6 s (0,12 s), mond volgt praten
(wissel 0,08-0,14 s), stemming komt van gameplay. Hoofd kijkt mee (additief, ±70° draaien, ±25° knikken) naar de
gesprekspartner of het dichtstbijzijnde doel.

### 3.5 Eerste persoon: je eigen handen

- **Model**: twee onderarmen met hand, 5 botten per kant (onderarm, hand, duim, wijsvinger, rest), ±650 driehoeken per kant.
  Mouw, handschoen, horloge en ring komen uit dezelfde persoonstextuur: je ziet je eigen jas en je eigen ring.
- **Tekenen**: na de wereld, eigen camera met vaste FOV 60°, diepte gewist, werpt geen schaduw, één schaduwmonster op de
  camerapositie voor "sta ik in de schaduw" (Bevy/Unreal). Steekt nooit door een muur.
- **Zichtbaar** alleen bij een handeling of iets vasthouden; bij gewoon lopen zakken ze in 0,2 s uit beeld. 12 clips: rust,
  grijpen, duwen, telefoon op/af, stuur (IK), wrikken, slot, zakkenrollen, stoot L/R, blok, tellen, handen omhoog.

### 3.6 Drie detailniveaus en de menigte

| | LOD0 | LOD1 | LOD2 |
|---|---|---|---|
| afstand (× kwaliteitsfactor 04 §11.4) | < 12 m, speler altijd | 12-45 m | 45-120 m, daarna niet tekenen |
| hoeveel | telefoon 4 (speler + 3), desktop 12 | alle andere tot 45 m | rest |
| driehoeken | ≤ 2.000 (+1.300 handen in eerste persoon) | ≤ 450: algemeen lijf, 6 haar/hoedvormen ingebouwd en per instantie verborgen | ≤ 90: 6 starre delen |
| textuur | eigen 256² (gesprek en speler: gezicht dubbel) | vak van 64² in een atlas (telefoon 512² = 64 vakken, desktop 1024²) | geen: 4 kleuren per instantie |
| gezicht | flipboek, mond praat | flipboek ogen/mond in het vak | geen |
| animatie | CPU: mengen, lagen, IK; eigen rij in botTextuur | gebakken clip, overgang door twee beelden te mengen | gebakken clip op 10 Hz |
| bijwerken | elk beeld | 30 Hz | 10 Hz |
| schaduw | ja | < 25 m | nee, contactvlek (alle figuren 1 call) |
| draw calls | 1 + 1 schaduw per figuur | 1 + 1 voor allemaal | 1 voor allemaal |

Wisselen met de ditherovergang van 04 §11.3 (0,3 s, 10% marge). **Voorbijgangers**: bij het laden worden **40 unieke
personen** (telefoon 24) uit de catalogus gemaakt (vaste zaad per stadsdeel en tijd: pakken bij het station, werkkleding in
de haven), ±5 ms per stuk verspreid over het laadscherm. Elke voorbijganger is één daarvan plus een kleine tintverschuiving
in broek en jas; de AI-ploeg recyclet ze (bron 12). Spelers en missiefiguren krijgen altijd een eigen persoon.

### 3.7 Kosten per personage

| | LOD0 | LOD1 | LOD2 |
|---|---|---|---|
| driehoeken (incl. schaduw) | 2.000 + 2.000 | 450 (+450 binnen 25 m) | 90 |
| draw calls | 2 per figuur | 2 voor de hele groep | 1 voor de hele groep |
| CPU per beeld, telefoon ×4 | ±0,04 ms (2 lagen × 15 botten, IK, rij uploaden) | ±0,002 ms (8 getallen + matrix, op 30 Hz) | ±0,001 ms |
| GPU-geheugen | textuur 342 kB (met mips) + geometrie ±50 kB | 21 kB (vak met mips) | 32 bytes |
| bouwen (eenmalig, telefoon) | geometrie 1-2 ms + textuur 3-5 ms | vak uit de 256²-textuur, 0,3 ms | 0 |
| shader | 2 botten × 3 texels per vertex | idem, × 2 bij een overgang | idem |

**Telefoon midden** (60 voetgangers: 4 / 30 / 26): ±34 k driehoeken en 11 calls, ±0,3 ms CPU; dat is 16% van de driehoeken
en 10% van de calls van 04 §11.1. **Desktop hoog** (120: 12 / 60 / 48): ±80 k driehoeken en 29 calls. Lopen de calls op,
dan stap 2: alle LOD0-figuren samenvoegen in één geometrie met een persoonnummer per vertex en de textuur in een atlas van
16 vakken (opnieuw samenvoegen ±1 ms als iemand LOD0 in- of uitgaat): 2 calls in plaats van 24. Vaste kosten: botTextuur
0,8 MB, 35 vormen ±0,4 MB, LOD1-atlas 1,4 MB (telefoon) of 5,6 MB (desktop).

## 4. Wat eruit kan en wat moet blijven

- **Eruit**: `stad-avatar.js` (63 meshes), `makeHumans` (`stad-gfx.js`), de factor 1,18, `Vox` voor de stad, een mesh per
  mondstand, LOD1 per lichaamsdeel, "tweede kleur op vaste vlakken", het botnet zonder knie en elleboog.
- **Blijven**: het verhaalgezicht als textuurinhoud, de 9 emotes, de snelheden van 04 §6.2, de 2D-houdingnamen, de contour.
  Het verhaal houdt zijn bevroren `stad-leeftijd.js` (koers 2.1); het nieuwe personage deelt daar niets mee.
- **Rechtzetten**: 04 §6.1 botlijst uit 3.2; één LOD0-getal in 04 en 06 (≤ 2.000); 06 §3.6 wordt 54 snitten; 04 §8.1
  krijgt handen; 04 §13 starre skinning: oplossen met twee gewichten.

## 5. Vijf beslispunten

1. **Low-poly met skelet en persoonstextuur, geen voxels.** Advies: ja, afgeschuinde blokken in code gebouwd, cartoon via
   toonstap, randlicht en contour. Risico als we het niet doen: 10-15 k driehoeken per figuur, flikkerende details onder een
   pixel, geen zichtbare patronen, en een 3D-figuur die niet lijkt op het 2D-portret dat de eigenaar mooi vindt.
2. **Eén botTextuur voor alle figuren** (GPU-skinning, alleen LOD0 mengt op de CPU) in plaats van `SkinnedMesh` per figuur of
   instancing per lichaamsdeel. Advies: ja, met 15 botten en twee gewichten op de gewrichten. Risico: de CPU wordt de rem
   (bronnen 2 en 3), 6-13 calls voor mensen, of scheuren bij knieën en ellebogen.
3. **Animaties uit code, generator, IK, een clipbank-pagina en Quaternius (CC0)**; geen Mixamo. Advies: ja; eerst staan,
   lopen, rennen, instappen, zitten (bouwstap 4 van 04), dan klussen en vallen. Risico: maanden handwerk zonder generator,
   instapclips per automodel zonder IK, of een licentie die niet past bij een open map.
4. **Kleding: textuur altijd, vorm alleen bij een ander silhouet** (23 kledingvormen, 12 haarvormen, één `SNIT3D`-tabel van
   54 regels gedeeld met 06). Advies: ja, en 06 schildert patronen met dezelfde functies in 2D en 3D. Risico: 415 varianten
   die in de stad niet te zien zijn, of een wildgroei van modellen die niemand onderhoudt.
5. **Vaste budgetten per niveau**: LOD0 telefoon 4 / desktop 12 figuren, ≤ 2.000 / 450 / 90 driehoeken, 40 unieke
   voorbijgangers, eerste-persoonshanden met eigen camera. Advies: zo vastleggen in 04 §6.1 en §11, met een meting in
   `meet.js` ("mensen ≤ 12 calls en ≤ 40 k driehoeken op telefoon"). Risico: mensen eten ongemerkt het telefoonbudget op, en
   in eerste persoon steken armen door muren of zie je geen handen.
