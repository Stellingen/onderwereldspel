# 04 · Stad-engine · specialist 1: prestaties van three.js

Advies aan de hoofdontwerper van de stad-engine. Gelezen: BRIEF, koers, inventaris 06, ontwerp 04 (hele bestand), 05 (kaartmaat
2400 × 1600 m, 19 × 13 chunks), de proef (`proef-stad/index.html`) en de code in `public/js/stad/` (vooral `stad-game.js`,
`stad-gfx.js`). Versie: `public/stad/vendor/three.module.min.js` is **r185** (`REVISION "185"` in `three.core.min.js`).
Ik heb in de vendor-code nagekeken hoe r185 BatchedMesh tekent en telt (zie 1.2).

## 1. Beste praktijk, toegespitst op deze stad

### 1.1 Wat de bronnen zeggen
- **Draw calls zijn op de telefoon de eerste grens, niet driehoeken.** PlayCanvas noemt 100-200 calls als ruwe grens voor zwakke
  telefoons; Don McCurdy (via de 100-tipslijst) "<100 draw calls en <100.000 vertices als het kan". Elke call kost CPU in
  three.js (culling, sorteren, uniforms) en in de driver.
- **Samenvoegen per materiaal, instancing per vorm.** InstancedMesh: één vorm, veel kopieën, één call. BatchedMesh: veel vormen
  met één materiaal, één call via `WEBGL_multi_draw`, met culling en sortering per onderdeel. Vuistregel van de three.js-forummensen:
  één vorm → InstancedMesh, 2-4 vormen → elk een InstancedMesh, veel vormen → BatchedMesh.
- **`WEBGL_multi_draw`**: Safari/iOS vanaf 15, Chrome/Edge/Samsung ja, **Firefox nee** (web3dsurvey: 93% van de browsers, Firefox 1,6%).
- **Geheugen**: een PNG wordt op de GPU ongecomprimeerd: `b × h × 4 × 1,333` met mipmaps. Wat telt is de GPU-maat, niet de bestandsmaat.
  iOS Safari sluit tabbladen bij te veel geheugen; er is geen vaste grens, dus klein blijven is de enige verdediging.
- **Opruimen**: `scene.remove` ruimt niets op. Geometrie, materiaal, textuur en render target hebben elk een eigen `dispose()`,
  `ImageBitmap.close()` moet je zelf doen. `renderer.info.memory` is de lekmeter.
- **Tegel-GPU's (Mali, Adreno, Apple)**: `discard`, alphaTest en alpha-to-coverage dwingen een late dieptetest af. Daardoor vallen
  early-Z en Forward Pixel Kill weg voor die hele draw call (Arm). Dus: zo weinig mogelijk shaders met `discard`.
- **Schaduw**: telefoon 512-1024², desktop 1024-2048². In r182 is `PCFSoftShadowMap` vervallen en is `PCFShadowMap` zelf zacht
  (migratiegids). Een puntlicht met schaduw tekent de scène 6 keer: nooit doen.
- **Shadercompilatie** is de grootste bron van haperingen. `renderer.compileAsync` gebruikt `KHR_parallel_shader_compile`.
  Het aantal lampen, schaduw aan of uit en elke `define` zitten in de programmasleutel. Verander je die tijdens het spelen,
  dan compileert alles opnieuw.
- **Meten**: `renderer.info.autoReset = false` en zelf `reset()` per beeld, anders zie je alleen de laatste pas (de nabewerking).
- **Geen garbage per beeld**: vectoren en matrices één keer maken en hergebruiken (PlayCanvas, ook inventaris 06 §3.3).

### 1.2 Wat r185 echt doet (nagekeken in de vendor-code)
- BatchedMesh met `WEBGL_multi_draw`: `renderMultiDraw` → `info.update(som, mode, 1)`: **telt als 1 call**, ook in de schaduwpas.
- **Zonder de extensie (Firefox)**: een lus met `uniform _gl_DrawID` + `drawElements` **per zichtbaar onderdeel**, elk als call geteld.
  Een batch van 300 onderdelen wordt in Firefox dus 300 calls. Dat moet de opzet opvangen (zie 3.2).
- `THREE.Clock` is vervallen sinds r183: gebruik `THREE.Timer` (inventaris 06 fout 18).

## 2. Toets

### 2.1 Huidige code (`public/js/stad/`)
| | wat | oordeel |
|---|---|---|
| goed | één atlas en één materiaal voor de hele stad, samengevoegd per materiaal (`stad-gfx.js:228-256`) | idee klopt, uitvoering niet |
| goed | mensen als InstancedMesh met `DynamicDrawUsage` (`stad-gfx.js:367`), `checkShaderErrors=false` (`stad-game.js:57`) | houden |
| fout | stad = één mesh van 117 k driehoeken met één bol over de kaart: geen culling, 234 k in hoofd- en schaduwpas (`stad-game.js:76-77`) | grootste kostenpost |
| fout | atlas met `fract()` per tegel (`stad-gfx.js:251`) en **zonder mipmaps** (`stad-game.js:74`, `nearestTex(X.atlas)`): flikkeren op afstand. Mét mipmaps krijg je naden door `fract` | atlas met herhaling is een doodlopende weg |
| fout | grond: 3200 × 2640 canvas, ±45 MB GPU + 34 MB canvas, met **alphaTest** (`stad-game.js:66`): het grootste vlak in beeld draait met late Z | eruit |
| fout | 163 auto's en 63 avatardelen als losse meshes met schaduw (`stad-cars.js:35`, `stad-avatar.js:12`) | 150-240 calls |
| fout | 117 × 13 matrices per beeld berekend en geüpload, ook buiten beeld (`stad-gfx.js:378-413`) | LOD en lagere frequentie |
| zwak | bijna geen `dispose()` buiten de verhaalchunks (`stad-gfx.js:465`); lucht en texturen pas bij eerste camerawissel (13 → 25 texturen) | haper bij wissel |

### 2.2 Ontwerp 04 en de proef
Goed: vaste stap, voorcompileren, één nabewerkingspas met 14 opzoekingen, Lambert in plaats van Standard, contactschaduw op laag,
budget per apparaatklasse, `meet.js` die faalt boven het budget, gekwantiseerde chunks, pools. De proef meet al juist
(`autoReset=false`, `index.html:546`). Zwak of fout:

1. **Draw calls schalen met chunks** (§11.2). "±7 calls per chunk op LOD0" plus props "InstancedMesh per soort per chunk" geeft bij
   ring 0-1 (9 chunks) ±9 × (7 + 14) ≈ 190 calls, plus schaduw. Met ring 2 en LOD2 over 200+ chunks kom je ver boven de 110.
   Calls moeten schalen met **materialen en vormen**, niet met chunks.
2. **LOD per chunkring en LOD per afstand door elkaar** (§3.5 en §11.3). "Ring 0-1 op LOD0" betekent 384 × 384 m op het
   hoogste detail, terwijl §11.3 zegt "LOD0 < 70 m". Samengevoegd per chunk kan alleen het eerste. De proefstraat zit al op 228 k
   driehoeken (§14): 9 chunks LOD0 is onbetaalbaar.
3. **Positie `Int16` met stap 4 mm** (§3.5) reikt maar ±131 m. Torens tot 150 m en de pyloon van 120 m plus −6 m peil passen niet.
   En "de vertexshader schaalt terug" (`aPos*0.004+chunkHoek`) breekt drie dingen: culling (boundingboxen in de verkeerde maat), de
   **schaduwpas** (`MeshDepthMaterial` kent de code niet, dus de schaduw valt verkeerd) en elk ingebouwd materiaal zonder `onBeforeCompile`.
4. **Kwaliteit wisselt tijdens het spelen van schaduw en lampen** (§11.4). Dat zijn programmasleutels: bij elke wissel compileert
   alles opnieuw, precies tijdens een moeilijk moment. In de proef komen de `PointLight`s er alleen 's nachts bij (`index.html:487`).
   In het spel betekent dat een compileerhapering bij elke schemering.
5. **Ditherovergang tussen LOD's** (§11.3) en doorkijk-dither (§8.2) zetten `discard` in alle gebouwshaders: late Z over het halve beeld.
6. **Zeven tot negen materialen plus atlassen per stadsdeel** (§1, §5.2). Elk materiaal is een call per batch en per schaduwpas.
   Op een grens tussen stadsdelen verdubbelt dat. De proef heeft 13 materialen met elk een eigen textuur (`index.html:178-194`).
7. **Schaduwkaart om het andere beeld** (§5.5 midden): bewegende figuren krijgen een schaduw op 15 Hz. De schaduwpas is na de
   indeling hieronder klein (±25 calls, ±40 k driehoeken), dus elk beeld op 1024² is betaalbaarder dan het lijkt.
8. **Proef**: geometrie zonder index in `Float32` (44 B per vertex, `index.html:130-133`), alles `castShadow` (ook 100 paaltjes en
   alle bomen, `:372`, `:390`). Prima voor een proef, maar het is geen maat voor het echte geheugen.
9. Geheugenbudget 160 MB GPU (midden) is ruim. Met de regels hieronder kom je op ±70 MB. Houd de grens dus lager: iOS.

## 3. Aanbevelingen

### 3.1 Vijf wereldprogramma's, één textuurarray
| programma | three.js | waarvoor | textuur |
|---|---|---|---|
| `opaak` | MeshLambertMaterial + `onBeforeCompile` | baksteen, pleister, dak, grond, kade, kozijn, mens, boom, paal: alles mat | `DataArrayTexture` |
| `glans` | MeshPhongMaterial + env 64² | glas (aan/uit via vertexmasker), vliesgevel, autolak | zelfde array |
| `water` | ShaderMaterial | alle water | geen (golven uit sinussen) |
| `lucht` | ShaderMaterial | koepel | geen |
| `post` | ShaderMaterial | nabewerking | rendertarget |

- **Textuurarray in plaats van atlas**: `THREE.DataArrayTexture`, lagen van 128 × 128 (16 texels/m = 8 × 8 m per tegel),
  `RepeatWrapping`, `NearestFilter` vergroten, `NearestMipmapLinearFilter` verkleinen. Herhalen per laag kan en mipmaps geven
  geen naden. Vertex-attribuut `aLaag` (`Uint8`) kiest de laag. 128 lagen = **11 MB** met mipmaps, voor de hele stad (alle drie de delen).
- **Emissie zonder tweede atlas**: `color.a` als emissiemasker (ramen, lampkappen, neon) × uniform `uNacht`. Ramen met eigen
  vertraging: het masker krijgt een drempel (0-1) en de shader vergelijkt met `uLampTijd`.
- Glas aan of uit, nat of droog, sneeuw: **uniforms**, nooit defines. Bouwregel: een nieuw materiaal of een nieuwe `define`
  vraagt akkoord van de hoofdontwerper. `renderer.info.programs.length` ≤ 12 is de toets.
- `onBeforeCompile` altijd met `customProgramCacheKey()`, anders delen verschillende aanpassingen één programma.

### 3.2 Indeling: BatchedMesh per programma voor de hele geladen wereld
- Het bouwscript voegt per **cel van 32 × 32 m** (16 per chunk) samen per programma en per LOD. Eén cel en één LOD vormen één
  onderdeel in een BatchedMesh. Er is **één BatchedMesh per programma voor de hele wereld** (`opaak`, `glans`) en één voor LOD2-silhouetten.
- Laden is: een vrij **slot** pakken en `setGeometryAt(slot, geo)` + `setVisibleAt`. Slots in drie maten (8 k, 24 k, 64 k vertices),
  een vaste pool per kwaliteitsstand. Nooit `optimize()` of `setGeometrySize()` tijdens het spelen: dat herupload de hele buffer.
- LOD-keuze per cel op 10 Hz met 10% marge, `perObjectFrustumCulled = true`, `sortObjects = true` (voor-naar-achter: goed voor early Z).
  De schaduwpas cullt per onderdeel tegen de schaduwcamera, dus alleen cellen in de schaduwdoos (±32 m) werpen schaduw. Dat zijn
  vanzelf LOD0-cellen.
- **Firefox (geen multi_draw)**: de chunkloader voegt in de worker per chunk alle LOD0-cellen samen tot één onderdeel en LOD1/LOD2
  per 4 chunks. Ongeveer 9 + 6 onderdelen per programma, dus ±40 calls in totaal. Kiezen bij de start met `renderer.extensions.has('WEBGL_multi_draw')`.
- **Props**: één InstancedMesh per vorm voor de hele wereld, in twee sets: `nabij` (< 60 m, schaduw, LOD0-vorm) en `ver` (60-180 m,
  geen schaduw, kaartjes of 12-driehoeksvorm). De sets worden op 4 Hz opnieuw gevuld vanuit de instancelijsten van de chunks
  (alleen `count` en een `addUpdateRange` over het gevulde deel). ±12 vormen nabij + 4 ver = 16 calls, ongeacht het aantal chunks.
- **Auto's**: één BatchedMesh `glans` voor alle voertuigvormen (12 soorten × LOD0/LOD1, `addInstance`, kleur via `setColorAt`) en één
  instanced set wielen. Alleen het eigen voertuig apart. Geparkeerd en rijdend verkeer zitten in dezelfde batch.
- **Mensen**: LOD0 als eigen mesh (starre skinning, ≤ 8 op midden), LOD1 instanced per lichaamsdeel (6 calls), LOD2 1 call.
  Matrices: LOD1 op 30 Hz, LOD2 op 10 Hz, alleen het bijgewerkte bereik uploaden.

### 3.3 Kwantisatie zonder eigen vertexshader
- Posities `Int16`, **niet genormaliseerd**, stap **5 mm** (±163 m), ten opzichte van het celmidden. De terugschaling zit in de
  **instancematrix** (`translate(cel) · scale(0.005)`), niet in de shader. Dan kloppen culling, schaduw en raycast vanzelf.
  Normalen `Int8` genormaliseerd, uv `Int16`, kleur `Uint8` × 4 genormaliseerd, `aLaag` `Uint8`: **20 B per vertex** (nu 44).
  Indexen `Uint16` per cel (onder 65.536 vertices; dat is meteen de bovengrens per cel).
- Te checken in bouwstap 1: of BatchedMesh in r185 `Int16`-attributen ongewijzigd overneemt (hij maakt zijn buffers naar het type
  van de eerste geometrie). Gaat dat mis, dan posities in `Float32` (28 B per vertex, +40% geometrie). Het blijft binnen budget.

### 3.4 LOD-afstand uit de pixelmaat, geen dither
Een detail van `s` meter is kleiner dan één spelpixel vanaf `d = s · H / (2 · tan(fov/2))` (H = spelpixels verticaal).
Dagkant 0,16 m: 50 m (laag, 360 px), 58 m (midden), 69 m (hoog, fov 55), 83 m (ultra). Kroonlijst 0,4 m: 125-210 m.
**LOD0 → LOD1 op deze afstand + 10%**: de wissel valt binnen één pixel, dus de ditherovergang en zijn `discard` zijn niet nodig.
De doorkijk-dither alleen in de bovenstand: `opaakDoorkijk` is een voorgecompileerde tweede versie die alleen dan op de batches staat.
Bladeren als dichte blokjes (de proef doet dat al), geen alphaTest. Water en gaten als geometrie, nooit als alpha in de grond.

### 3.5 Schaduw
| stand | kaart | doos | bijwerken | werpers |
|---|---|---|---|---|
| laag | geen; contactschaduw: 1 instanced vlakje per mens, auto, boom | - | - | - |
| midden | 1024², `PCFShadowMap` | ±32 m | elk beeld | opaak-cellen, props `nabij` (geen paaltjes, fietsen, kappen), mensen LOD0-1, auto's < 30 m |
| hoog | 2048² | ±40 m | elk beeld | idem |
| ultra | 2 kaarten 2048² | 0-30 / 30-140 m | ver elk 4e beeld | + LOD1-cellen in de verre kaart |

Texel-snapping van de schaduwcamera (positie afronden op `2 · doos / kaart`). `glans` werpt geen schaduw (glas zit in de gevel).
Is de GPU op midden te traag, probeer dan eerst `BasicShadowMap`: de r182-PCF is zachter en dus duurder. Kies daarna, niet vooraf.
Schaduw aan of uit wisselt alleen in het pauzemenu, met "even laden" (alle programma's opnieuw, via `compileAsync`).

### 3.6 Licht zonder hercompileren
Altijd precies **N `PointLight`s** in de scène (laag 2, midden 4, hoog/ultra 8), overdag intensiteit 0. Ze worden per 4 Hz verplaatst
naar de dichtstbijzijnde lantaarns. Eigen koplampen: één `SpotLight`, altijd aanwezig. Geen lichten toevoegen of weghalen tijdens het spelen.

### 3.7 Budgetten per kwaliteitsstand (hard, gecontroleerd door `meet.js`)
"Calls" = `renderer.info.render.calls` over hoofdpas + schaduw + post (multi-draw = 1). "GL-draws" = echte `draw*`-aanroepen
(debugteller die de context omwikkelt), de maat voor Firefox.

| | laag (zwakke telefoon) | midden (telefoon midden) | hoog (laptop iGPU: UHD 620, Iris Xe, M1) | ultra (losse GPU) |
|---|---|---|---|---|
| spelpixels korte kant / fps | 360 / 30 | 420 / 30 | 450 / 60 | 540 / 60 |
| calls hoofdpas / schaduw / totaal | 55 / 0 / **60** | 65 / 25 / **95** | 85 / 35 / **125** | 110 / 60 / **180** |
| GL-draws (Firefox) | 120 | 160 | 220 | 320 |
| driehoeken hoofdpas / schaduw | 110 k / 0 | 170 k / 45 k | 330 k / 90 k | 600 k / 180 k |
| LOD0 gebouw, max per pand | 900 | 1.200 | 1.500 | 1.500 |
| mensen LOD0 / totaal getekend | 4 / 35 | 8 / 60 | 12 / 100 | 12 / 140 |
| shaderprogramma's | ≤ 10 | ≤ 12 | ≤ 12 | ≤ 14 |
| texturen (aantal / MB) | ≤ 8 / 12 | ≤ 10 / 15 | ≤ 12 / 20 | ≤ 14 / 30 |
| rendertargets + schaduw (MB) | 4 | 10 | 25 | 45 |
| geometrie GPU (MB) | 30 | 45 | 80 | 140 |
| **GPU totaal (MB), hard** | **60** | **90** | **150** | **250** |
| JS-heap (MB) | 80 | 110 | 160 | 200 |
| three.js `render()` CPU p95 | 3 ms | 2,5 ms | 2 ms | 2 ms |

Rekenvoorbeeld midden, hoofdpas: opaak 1 + glans 1 + silhouet 1 + water 1 + lucht 1 + props 16 + voertuigen 2 + eigen voertuig 1
+ mensen 8 + 6 + 1 + contact/lichtpoelen 2 + regen 1 + markeringen 3 + speler 1 + post 1 = 46 (marge tot 65).
Schaduw: opaak 1 + props 8 + voertuigen 2 + mensen 8 + 6 = 25. Driehoeken: LOD0-panden in beeld ±40 × 1.000, LOD1 ±300 × 40,
LOD2 ±10 chunks × 2 k, grond ±30 k, props ±25 k, auto's ±25 k, mensen ±25 k ≈ 170 k.
Rendertargets midden: scène RGBA16F 420 × 910 = 3,1 MB + diepte 1,5 MB + schaduw 1024² = 4,2 MB.
Maak de renderer met `{antialias:false, depth:false, stencil:false, alpha:false}`. De diepte zit al in het rendertarget, dus het
canvas zelf heeft geen dieptebuffer nodig.

### 3.8 Vaste regels voor bouwers
1. Geen `new THREE.Mesh` in de wereld buiten de lijst: speler, eigen voertuig, mensen LOD0, lucht, water, post. Al het andere is een
   onderdeel van een batch of een instance.
2. Geen nieuw materiaal, geen nieuwe `define`, geen licht erbij of eraf na het laden. Elke variant die wisselt bestaat vanaf het
   laden en is voorgecompileerd (`compileAsync` op een opwarmscène met alle camerastanden, dag en nacht).
3. Geen `discard`/alphaTest/`transparent` behalve: doorkijk (bovenstand), regen en sneeuw, lichtpoelen (additief, één call).
4. Statische objecten: `matrixAutoUpdate = false`. Per beeld geen `new`, geen `slice`, geen closures in lussen, geen `delete`.
5. Texturen alleen als laag in de array, behalve de rendertargets, de env-kubus (64²) en één ruistextuur (256²) voor plassen.
   Max. 128 lagen; een laag erbij vraagt akkoord. Gezichten, mensen en auto's gebruiken vertexkleur, geen textuur.
6. Elk pand ≤ LOD0-maximum (tabel 3.7) en een LOD1 ≤ 60 driehoeken; `controleer.js` faalt anders. Per cel ≤ 64 k vertices.
7. Dynamische kwaliteit tijdens het spelen mag alleen aan **resolutie, LOD-factor, schaduwafstand, aantallen mensen en verkeer**
   draaien. Op dpr ≥ 2 mag de schaal ongeheeld zijn (je ziet geen ongelijke pixels), op dpr 1 alleen hele factoren. Het canvas
   hooguit één keer per 5 s van maat laten veranderen (iOS-lek bij vaak resizen).
8. Opruimen: slots hergebruiken in plaats van `dispose`. Interieurs: bij het verlaten na 60 s of bij meer dan 2 in het geheugen
   `geometry.dispose()` van alles wat alleen dat interieur gebruikt. Gedeelde materialen en de array nooit. Rendertargets alleen
   `setSize`, nooit nieuw maken. `ImageBitmap.close()` direct na de upload.
9. Elk systeem dat iets aan de GPU geeft, meldt bytes aan `meten.gpu(naam, bytes)`. Het debugpaneel toont de som naast
   `renderer.info.memory`.

### 3.9 Meten
- Per beeld: `renderer.info.autoReset = false`, aan het begin `info.reset()` en een eigen `glDraws = 0` (teller in omwikkelde
  `gl.draw*`), na schaduw + scène + post `render.calls`, `render.triangles`, `glDraws`, `programs.length`, `memory.*` en `meten.gpuSom()`.
- GPU-tijd met `EXT_disjoint_timer_query_webgl2` waar dat bestaat (desktop Chrome), anders de beeldtijd.
- `meet.js` krijgt drie extra proeven: (a) **zonder multi_draw** (extensie in de pagina blokkeren) → GL-draws binnen budget;
  (b) **lektest**: 3 km route en terug, daarna `geometries` en `textures` ± 2 van de start, heap + ≤ 10%, GPU-som gelijk;
  (c) **programmatest**: camera wisselen, schemering, regen, binnen en buiten → `programs.length` verandert niet.

## 4. Wat eruit kan en wat moet blijven
**Eruit**: de stad als één mesh; de grondcanvas en de alphaTest-grond; `fract`-atlas zonder mipmaps en de tweede "lit"-atlas;
losse meshes per auto en per avatardeel; `castShadow` op alles; matrices voor alle mensen elk beeld; `THREE.Clock`;
atlassen per stadsdeel; de LOD-ditherovergang; lampen die er 's nachts bij komen; kwaliteitswissels die schaduw of lampen omzetten;
de decodeerstap in de vertexshader.
**Blijft**: samenvoegen per materiaal (`GB`), één textuurbron voor de hele stad, instanced mensen, schaduw op een stuk rond het
focuspunt, spelresolutie plus één nabewerkingspas, `checkShaderErrors=false` in productie, meten met `autoReset=false`,
kwantisatie in het chunkformaat, voorcompileren, vaste stap, het budget als harde test.

## 5. Vijf beslispunten
1. **BatchedMesh per programma voor de hele wereld, cellen van 32 m (3.2)**, in plaats van samengevoegde meshes per chunk.
   Advies: ja, met de samengevoegde Firefox-route. Risico als we het niet doen: ±190-300 calls bij 9 chunks, of LOD0 maar op
   één chunk en zichtbaar ploppen.
2. **Vijf wereldprogramma's met één `DataArrayTexture` (3.1)** in plaats van 7-9 materialen en atlassen per stadsdeel.
   Advies: ja. Risico: calls × materialen × batches, naden of flikkeren in de tegels, en dubbele kosten op de grenzen tussen stadsdelen.
3. **Geen shaderwissel tijdens het spelen (3.5, 3.6, regel 2 en 7)**: vaste lampen, schaduw alleen via het pauzemenu.
   Advies: ja, en ontwerp 04 §11.4 aanpassen. Risico: haperingen van 100-500 ms bij elke schemering en bij elke automatische terugschakeling.
4. **Kwantisatie via de instancematrix met 5 mm (3.3)** in plaats van 4 mm en terugschalen in de shader. Advies: ja.
   Risico: torens boven 131 m lopen over, de schaduwpas en de culling kloppen niet.
5. **Budgettabel 3.7 als harde test in `meet.js`**, met GL-draws zonder multi_draw, lektest en programmatest; GPU-totaal midden 90 MB.
   Advies: ja, vanaf bouwstap 1. Risico: het budget sluipt per toegevoegde wijk omhoog en we merken het pas op echte iPhones,
   als tabcrash.

## Bronnen
- three.js docs, BatchedMesh: https://threejs.org/docs/pages/BatchedMesh.html
- three.js docs, WebGLRenderer (`info`, `compileAsync`, `shadowMap`): https://threejs.org/docs/pages/WebGLRenderer.html
- three.js manual, How to dispose of objects: https://threejs.org/manual/en/how-to-dispose-of-objects.html
- three.js Migration Guide (r179 Timer, r182 PCFSoft vervallen, r183 Clock vervallen): https://github.com/mrdoob/three.js/wiki/Migration-Guide
- three.js forum, How to choose between InstancedMesh and BatchedMesh: https://discourse.threejs.org/t/how-to-choose-between-instancedmesh-and-batchedmesh/81221
- three.js forum, Issues with complex scene on iOS (geheugen, McCurdy): https://discourse.threejs.org/t/issues-with-complex-scene-on-ios/46356
- Can I use, WEBGL_multi_draw: https://caniuse.com/wf-webgl-multi-draw · Web3D Survey: https://web3dsurvey.com/webgl/extensions/WEBGL_multi_draw
- Arm, Hidden surface removal methods in Mali GPUs: https://developer.arm.com/community/arm-community-blogs/b/mobile-graphics-and-gaming-blog/posts/hidden-surface-graphics-removal-methods-in-mali-gpus
- Arm, Mali performance 4: principles of high performance rendering: https://developer.arm.com/community/arm-community-blogs/b/mobile-graphics-and-gaming-blog/posts/mali-performance-4-principles-of-high-performance-rendering
- PlayCanvas, Optimization guidelines: https://developer.playcanvas.com/user-manual/optimization/guidelines/
- Don McCurdy, Choosing texture formats for WebGL and WebGPU: https://www.donmccurdy.com/2024/02/11/web-texture-formats/
- Utsubo, 100 Three.js tips that actually improve performance: https://www.utsubo.com/blog/threejs-best-practices-100-tips
- Eigen bron: `public/stad/vendor/three.module.min.js` (r185), `renderMultiDraw` en de terugvallus voor BatchedMesh.
