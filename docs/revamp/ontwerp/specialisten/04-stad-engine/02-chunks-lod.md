# 04 · Specialist: de wereld in stukken laden (chunks, LOD, streaming)

Advies aan de hoofdontwerper van de stad-engine. Gelezen: BRIEF, koers, inventaris 06, ontwerp 04 (vooral 3.4-3.6, 5.7,
11.3-11.6, 13), ontwerp 05 (kaart 2400 × 1600 m, snelheden 1.4), de proef, `stad-gfx.js:447-485` (chunks van de verhaalstad),
`server.js:13` en `:421` (compressie en cache) en de three.js-vendor (r185). Geen code veranderd.

## 1. Beste praktijk, toegespitst op dit spel

1. **Celgrootte rond 128 m, laadstraal rond twee cellen.** Unreal World Partition gebruikt standaard cellen van 128 m en een
   laadbereik van 256 m; HLOD's (samengevoegde vervangers) staan voor alles wat niet geladen is. Dat is precies de schaal van
   een stad te voet en per auto. [1]
2. **Per detailniveau een eigen bestand en een boom van grover naar fijner**: ver weg grove stukken (groter gebied per
   bestand), dichtbij fijne. Cesium 3D Tiles en Meta's streamingvoorbeeld (quadtree, elke laag dubbel zo groot) laden het
   grove niveau eerst en tonen de ouder tot de kinderen er zijn: nooit een gat. [2][8]
3. **Hysterese**: laad- en weggooistraal verschillen, en een toestand wisselt niet bij elke meter. Meta herberekent pas na
   1 m beweging en waarschuwt dat elk weggooien hoofdthreadtijd kost (±0,3 ms per mesh), dus ook weggooien verdelen. [8]
4. **Bij snel bewegen en snelreizen**: Cesium vraagt tijdens bewegen minder fijne tegels aan (`cullRequestsWhileMoving`) en
   laadt de **bestemming van een vlucht vooraf** (`preloadFlightDestinations`), met een vast geheugenbudget (`cacheBytes`)
   waarbuiten wordt weggegooid. [2] Unreal kan het spel laten wachten als streaming achterloopt, maar zet dat standaard uit. [1]
5. **Werk uit de hoofdthread**: ophalen en ontleden in een worker, buffers **overdragen** (transferable) in plaats van kopiëren:
   32 MB kost dan ±7 ms in plaats van ±300 ms. [6] Gekwantiseerde vertexdata (16-bit posities, 8-bit normalen) is 2-3 keer
   kleiner en decoderen kost bijna niets. [7]
6. **De GPU-upload is het echte hapermoment**: uploads niet midden in een pijplijn, niets synchroon opvragen (`getError`,
   status), shaders parallel compileren met `KHR_parallel_shader_compile`; WebGL geeft geen geheugenstand, dus zelf tellen en
   `webglcontextlost` afhandelen. [3][10] Een taak boven 50 ms is een lange taak; werk opknippen. [11]
7. **Geheugen vrijgeven doet three.js niet zelf**: `geometry.dispose()`, texturen apart; `renderer.info` controleren op lekken. [4]
   iOS Safari is de krapste: canvasgeheugen per pagina begrensd (224 MB gemeld) en tabs die zonder melding herladen. [12][13]
8. **Zones van ongelijke grootte kosten geheugen en fouten**: Sunset Overdrive had 10-11 zones tegelijk nodig, missies die vóór
   hun zone startten, en geheugencrashes door te veel tegelijk geladen zones. Les: missie-ankers horen niet in de chunk. [9]
9. **Veel gelijke stukken: instancing of BatchedMesh** (één draw call, per-object frustum culling in three.js). [5]

## 2. Toets

**Huidige code (`public/js/stad/`)**
- Goed in `stad-gfx.js:451-485` (alleen verhaalstad): culling per stuk op afstand, hysterese bij de grond (scherp onder 1,45 ×,
  grof boven 2,3 × de stukgrootte, `:477`), hooguit één stuk per 45 ms opwaarderen (`:481`) en "warm" rond een nieuwe plek bij
  een sprong > 60 m (`:479`, `:484`). Die drie ideeën nemen we mee.
- Fout: alles wordt bij de start in de browser gebouwd en blijft geladen (alleen `visible` wisselt); de grondtextuur van een
  stuk wordt op de hoofdthread als canvas getekend (`:463`). `/stad` gebruikt dit niet: één mesh zonder culling (`stad-game.js:76-77`).

**Concept-ontwerp 04**
- Goed: vooraf bouwen (3.4), eigen binair formaat, 128 m, worker, ≤ 1 chunk per beeld (11.5), voorcompileren (2.4), plan B in 13.
- **Fout: rasterformaat.** 04 rekent met 2048 × 1408 m (16 × 11, `c_15_10`); 05 legt 2400 × 1600 m vast: **19 × 13 = 247
  chunks**, de laatste kolom 96 m breed, de laatste rij 64 m hoog.
- **Fout: posities `Int16` × 4 mm vanaf de chunkhoek (3.5)** reiken tot 131 m. Torens van 140-150 m (Maastoren, Kop van de
  Maas) passen er niet in, en wat over de rand hangt (bruggen, uitkraging) evenmin.
- **Fout: terugschalen in de vertexshader (3.5).** three.js rekent de bounding sphere uit de ruwe attributen
  (`computeBoundingSphere` gebeurt lui in de frustumtest, gecontroleerd in de vendor) en krijgt dan bollen die 250 keer te
  groot zijn: frustum culling werkt niet meer. Bovendien kost elke `onBeforeCompile`-variant extra programma's.
- **Zwak: één bestand met LOD0, 1 en 2 (3.5).** Voor een chunk op 300 m wil je alleen LOD1, maar je haalt LOD0, nav en botsing
  mee (±10 keer zoveel bytes). Per LOD een eigen bestand.
- **Zwak: "max 45 panden per chunk" (3.6)** klopt niet met Amsterdam (6 m brede panden: één grachtzijde van 128 m is al 21
  panden) en de proef (±50 panden op 160 m, 228 k driehoeken = ±4.500 per pand, terwijl 04 zelf 300-1.500 noemt). Vervangen door
  byte- en driehoekbudgetten.
- **Zwak: far = mistgrens (5.7).** Met de middagmist (`FogExp2` 0,0026) ligt 97% mist pas op **720 m**: dat is de halve kaart
  op LOD0/1. Far moet per kwaliteitsstand vast zijn, de mist past zich daaraan aan.
- **Zwak: "2 s vooruit" (11.5).** Een sportauto (44 m/s) haalt dan 88 m, minder dan één chunk; op 4G is één bestand ±0,7 s
  (ophalen 0,4 + RTT 0,15 + uploaden) en in het slechtste geval 2 s. Zie 3.4.
- **Ontbreekt**: hysterese bij laden/weggooien (alleen "10% marge" bij LOD), een geheugenplafond in aantallen chunks, wat er
  gebeurt als een chunk niet op tijd is (botsing!), afbreken van verzoeken bij snelreizen, contextverlies, compressie.
- **Server**: `compression()` (`server.js:13`) comprimeert `application/octet-stream` niet. Een `.sch` gaat dus **ongecomprimeerd**
  over de lijn, tenzij we zelf comprimeren. Cache is alleen `immutable` met `?v=` (`server.js:422`): chunkpaden moeten een versie
  dragen.
- **Occlusie per blok (11.3)**: veel werk, kleine winst naast mist en LOD; niet voor de lancering.

## 3. Aanbevelingen

### 3.1 Raster

- Chunk **128 × 128 m** blijft (UE-maat [1], past bij lopen 2,2 m/s = 58 s per chunk en auto 14 m/s = 9 s). Raster 19 × 13,
  index `cx = floor(x/128)`, `cz = floor(z/128)`; randchunks hebben hun eigen kader in de kop.
- Binnen een chunk vier **vakken van 64 m** voor LOD0 (fijnere culling en LOD-wissel zonder kleinere bestanden).
- **Superchunk 512 m** (4 × 4 chunks) voor de verre laag: 5 × 4 = 20 bestanden voor de hele stad.

### 3.2 Bestanden en wat erin staat

| bestand | inhoud | gzip gem. / max | ontpakt max | GPU gem. / max |
|---|---|---|---|---|
| `n/c_CX_CZ.bin` dichtbij | LOD0 per vak per materiaal; instancelijsten gevelmodules en props; botsing fijn; nav-raster 0,5 m + vloerhoogte; lampen; geluidsbronnen | 120 / 350 kB | 2 MB | 0,7 / 2 MB |
| `m/c_CX_CZ.bin` midden | LOD1 (één mesh, één materiaal), boomkaartjes, lichtpoelen, **grove botsing** (pandomtrekken, wegdekhoogte) | 30 / 80 kB | 400 kB | 0,15 / 0,4 MB |
| `v/s_SX_SZ.bin` ver | LOD2-silhouetten per bouwblok, waterkleur, per 512 m | 60 / 120 kB | 500 kB | 0,25 / 0,5 MB |
| `bakens.bin` | Domtoren, Maastoren, Zwaanbrug, kranen, Kubussen op LOD1-detail | ≤ 150 kB | 600 kB | ≤ 0,6 MB |
| `kaart.json` | bouwhash, lijst bestanden met bytes, plekken, deuren, zones, wegennet, missie-ankers | ≤ 250 kB | | |

- **Plekken, deuren en missie-ankers staan in `kaart.json`, nooit alleen in een chunk** (les Sunset Overdrive [9]). Verkeer en
  voetgangers simuleren op het globale wegennet en stoeplijnen, niet op chunkdata; alleen de 0,5 m-nav en fijne botsing zijn lokaal.
- Pad met versie: `chunks/<bouwhash>/n/c_07_04.bin`, met `Cache-Control: immutable` (uitbreiding van `server.js:422`).
- **Compressie**: het bouwscript schrijft gzip; de server stuurt het als gewone bytes (geen `Content-Encoding`), de worker
  pakt uit met `DecompressionStream('gzip')` [14]. Zo maakt het niet uit wat `compression()` of een proxy doet.

**Indeling van een bestand**

```
'SCH2' u32 kopLengte  kop(JSON, UTF-8)  [buffers, elk uitgelijnd op 4]
kop = { v:2, soort:'n'|'m'|'v', cx, cz, kader:[x0,z0,x1,z1], hash,
  mesh:[{ lod:0, vak:0..3, mat:'steen', nV, nI, bol:[x,y,z,r], doos:[...], gpu:bytes,
          pos:off, nor:off, uv:off, kleur:off, idx:off }],
  inst:{ 'raam-ams-2x3':{off,n}, 'boom-iep':{off,n}, ... }, bots:{veel:[off,n], cirkel:[off,n]},
  nav:{off, rle:true}, lampen:[off,n], geluid:[off,n], tris:{lod0, lod1} }
```

- **Vertex (±17 B in plaats van 48 B met Float32)**: positie `Int16 × 3` **genormaliseerd**, oorsprong het midden van de chunk
  op y = 0, `mesh.scale = 160` (bereik ± 160 m, stap 4,9 mm: torens en overhang passen); normaal `Int8 × 3` genormaliseerd; uv
  `Uint16 × 2` genormaliseerd; kleur `Uint8 × 4` (rgb + AO of lakmasker); index `Uint16` (≤ 65.535 vertices per mesh, anders
  splitsen). three.js ontschaalt genormaliseerde attributen zelf: **geen shaderhaak**, en `bol` uit de kop wordt direct gezet.
- Losse attributen (geen interleaving: three.js uploadt een gedeelde buffer met gemengde types per view opnieuw).
- **Instance in het bestand 12 B**: `Int16 × 3` positie, `Uint8` draaiing (1,4°), `Uint8` schaal, `Uint8` kleur, `Uint8` variant,
  `Uint16` soort. De worker zet ze om naar matrices.
- **Gevels hybride (beslispunt 2)**: muurvlak met geschilderde ramen als samengevoegde doos, de diepte (kozijn, dagkant, roeden,
  dorpel, luifel, hijsbalk) als **instances van modules** (≤ 60 driehoeken per raammodule). Een raam is dan 12 B in plaats van
  ±4 kB, en LOD is alleen "modules aan of uit": geen silhouet dat verspringt.
- **Budgetten die `bouw.js` afdwingt** (anders faalt de bouw): LOD0 per vak ≤ 25 k driehoeken (gemiddeld 15 k) zonder modules,
  modules ≤ 3.000 per vak; LOD1 ≤ 6 k per chunk; LOD2 ≤ 10 k per superchunk; bestandsgroottes uit de tabel.

### 3.3 Laden en weggooien rond de speler (hoog; alle straten × q)

`d` = afstand van het focuspunt tot het kader (doos) van de chunk of het vak, in het vlak. Focus = speler; in de bovenstand het
kijkpunt. q = 0,7 / 0,85 / 1 / 1,3 voor laag / midden / hoog / ultra (zoals 04, 11.4).

| laag | laden als | weggooien als | plafond (laag/midden/hoog/ultra) |
|---|---|---|---|
| `n` (dichtbij) | d < 96 m van speler **of** van het voorspelpunt | d > 176 m van beide, en ≥ 2 s niet nodig | 9 / 12 / 16 / 20 chunks |
| `m` (midden) | d < 352 m | d > 448 m | 40 / 50 / 60 / 80 |
| `v` (ver) + bakens | altijd, hele stad | nooit | 20 + 1 |
| binnenruimte | deur < 25 m (04, 9.3) | > 60 m en niet binnen | 2 |

| tonen | aan als | uit als |
|---|---|---|
| gevelmodules | d < 45 m | d > 55 m |
| LOD0-vak (anders LOD1 van die chunk) | d < 72 m | d > 96 m |
| props klein (paaltjes, fietsen, bankjes) | d < 50 m | d > 60 m |
| bomen 3D / kaartjes | < 70 m / tot 220 m | > 80 m / > 240 m |
| LOD1-chunk (anders LOD2) | d < 320 m | d > 352 m |
| LOD2 en bakens | tot 1.500 m | |
| zonschaduw werpen | LOD0-vakken binnen 40 m van het schaduwfocus | |

- Regel: **elke toonstraal ligt minstens 24 m binnen zijn laadstraal**, zodat tonen nooit op laden wacht bij normaal tempo.
  Daarbij minimaal 0,5 s in een toestand (tijdhysterese), LOD-wissel met dither van 0,3 s (04, 11.3).
- **Nooit een gat**: wat niet fijn geladen is, toont het grovere niveau; `v` en bakens zijn er vanaf de start, dus de skyline
  staat altijd. Botsing valt terug op de grove botsing uit `m` (auto's rijden dus nooit door een pand).
- Far en mist: `camera.far = 1.600 m` (near 0,2 m in derde/eerste, 1 m boven); de mist is per moment `max(tabelwaarde,
  0,0024)`, zodat op 352 m (begin LOD2) minstens ±50% mist ligt en de overgang wegvalt.
- Weggooien: ≤ 4 `dispose` per beeld; instances van een chunk komen vrij in de pool; materialen en atlassen zijn gedeeld en blijven.
  CPU-kopie loslaten na upload (`attribute.onUpload(() => attribute.array = null)`), behalve botsing en nav. Bij
  `webglcontextlost`: alles van chunks weggooien en opnieuw laden uit de HTTP-cache.

### 3.4 Wachtrij, worker en upload zonder haperen

```
elke 200 ms:  wens = n/m-chunks volgens 3.3, voorspelpunt = speler + v · T (T = 3 s, 40 ≤ |v·T| ≤ 160 m)
  prio = klasse·1000 + d / (1 + 0,5·inBeeld)
  klasse 0: n onder speler of voorspelpunt · 1: n in beeld · 2: m in beeld, binnenruimte · 3: n buiten beeld · 4: m rest
  verzoeken die niet meer gewenst zijn: AbortController; max 4 tegelijk in de lucht (1 per klasse 0 altijd vrij)
worker (1 op telefoon, 2 bij hardwareConcurrency ≥ 6): fetch → DecompressionStream → kop lezen → views → instances naar
  matrices → nav RLE uitpakken → postMessage(…, [buffers])         doel ≤ 15 ms per bestand op telefoon x4
hoofdthread per beeld: BufferGeometry uit de views (geen kopie), bol en doos uit de kop zetten,
  upload-budget telefoon ≤ 1 MB GPU-bytes en ≤ 2 ms, desktop ≤ 4 MB en ≤ 3 ms; rest volgend beeld
```

- **Upload vóór tonen**: three.js uploadt pas bij de eerste keer tekenen. In r185 gebeurt `objects.update` (de upload) vóór de
  controle `material.visible` (gecontroleerd in `three.module.min.js`). Dus: nieuw stuk één beeld met `frustumCulled = false` en
  een gedeeld onzichtbaar materiaal in de scène (upload zonder te tekenen), het beeld erna het echte materiaal. Zo valt de
  upload in een beeld dat we kunnen begroten, niet op het moment dat de chunk in beeld draait.
- Gevelmodules en props: per soort **één `InstancedMesh` voor alle geladen chunks**, met slots per chunk. Verandert de set
  zichtbare chunks (10 Hz-controle), dan worden alleen hun matrices aaneengeschoven en `count` gezet (±128 kB kopiëren,
  ≤ 0,3 ms). Eén draw call per soort, en wat achter je ligt wordt niet getekend.
- Gebouwgeometrie bij de lancering: **een mesh per vak per materiaal** (LOD0 ≤ 5 materialen, LOD1 één). `BatchedMesh` [5] pas
  na meten op een iPhone (zonder `WEBGL_multi_draw` worden het toch losse calls).
- Geen nieuwe shaderprogramma's door chunks: materialen gedeeld, `compileAsync` bij het laden (04, 2.4) met parallel compileren [10].

### 3.5 Hard rijden en snelreizen

- Snelheden uit 05: lopen 2,2, rennen 6, fiets 7, auto 14, Ring 25 m/s; sportauto tot 44 m/s. Bij 44 m/s ligt het voorspelpunt
  132 m vooruit: de `n`-chunk is meestal 2-3 s eerder aangevraagd dan nodig. Boven 20 m/s gaan gevelmodules en kleine props op
  × 0,7 (je ziet ze toch niet) en wordt `n` buiten beeld (klasse 3) niet aangevraagd, zoals Cesium tijdens bewegen. [2]
- Laatste vangnet: komt de auto een chunk binnen zonder `n` én zonder `m`, dan begrenst de motor zacht op 80% (nooit stilzetten
  van het spel; zo ook UE standaard [1]). Meten hoe vaak dit gebeurt (4.1).
- **Snelreis** (trein 12 s, taxi, heli-filmpje, pont, arrestatie naar het bureau, missiestart elders): `chunks.voorlaad(doel)`
  op het moment van kiezen, met klasse 0 voor de 9 `n`-chunks rond het doel. Bij aankomst `chunks.klaar(x, z, 64)` met een
  wachttijd van maximaal 3 s achter de ditherwipe, daarna toch tonen (LOD1 + grove botsing). Het oude gebied wordt na
  aankomst weggegooid volgens het plafond, oudste eerst. Bij 4G: 9 × 120 kB ≈ 1,1 MB ≈ 1,2 s, dus de trein (12 s) verbergt het ruim.

### 3.6 Starttijd tot je kunt lopen

"Kunnen lopen" = het eerste beeld met besturing: `n` van de chunk onder de speler, `n` van de chunks in de kijkrichting
(samen ≤ 4), `m` in beeld tot 352 m (±10), `v` in beeld (±4), bakens, atlassen, programma's gecompileerd.

Kritiek pad op 4G (9 Mbit/s, 150 ms): eerst html, `/api/me` en `/api/state` (de plek, ±0,5 s); daarna parallel bundel en
three (±300 kB gzip), atlassen (±300 kB), `kaart.json` (±250 kB) en 4 `n` + 10 `m` + 4 `v` + bakens (±1,1 MB), terwijl
`compileAsync` en de kwaliteitsmeting van 1,5 s al lopen. Samen ±2 MB: **±2,5-3,5 s koud op 4G, ≤ 1,5 s warm** (doel 04: ≤ 5 s en ≤ 2 s). De rest van `n` (tot 9) en `m` komt na het
eerste beeld binnen de uploadbudgetten. De plek uit `/api/state` bepaalt de lijst; zonder plek: de vaste startplek (05, 1.6).

### 3.7 Geheugenbudget telefoon midden (≤ 160 MB GPU)

Atlassen 40 MB, rendertargets en schaduw 12, `n` 12 × 0,7 (dichtste plek 12 × 2) 8-24, `m` 50 × 0,15 = 8, `v` en bakens 6,
mensen, voertuigen en pools 15, binnenruimte 3: **samen ±90-110 MB**. Een eigen teller telt de bytes van elk attribuut en elke textuur (WebGL kan het niet zeggen [3]); boven 90% van het budget eerst
het `n`-plafond omlaag, dan q een stand lager.

## 4. Meetplan

Uitbreiding van `scripts/stad2/meet.js` plus het debugpaneel (04, 11.6). Ingebouwde tellers: chunks per laag geladen en
getoond, aanvragen in de lucht, workertijd per bestand, uploadbytes en -ms per beeld, `dispose` per beeld, GPU-bytes (eigen
teller), `renderer.info.memory`, **gatmeter** (beelden waarin de speler in een chunk zonder `n` staat) en **laatmeter** (vakken
die LOD1 tonen terwijl ze volgens de afstand LOD0 hadden moeten zijn).

| # | proef | hoe | slaagt als |
|---|---|---|---|
| 1 | start koud/warm | Playwright, 4G-profiel (9 Mbit/s, 150 ms), lege cache en warm | koud ≤ 4 s telefoon x4, warm ≤ 1,5 s; ≤ 2,2 MB voor het eerste beeld |
| 2 | gracht lopen 2 min | vaste route De Gordel | 0 lange taken > 50 ms na het eerste beeld; upload p99 ≤ 2 ms |
| 3 | grenszigzag | 60 s heen en weer over een chunkgrens (± 20 m), camera draaien | 0 laad/weggooi-gebeurtenissen na de eerste seconde |
| 4 | Ring rijden | 25 m/s rondje (±5 km), 4G | gatmeter 0; laatmeter ≤ 2% van de beelden |
| 5 | sportauto | 44 m/s rechte stukken, 4G en "slow 4G" (1,6 Mbit/s, 300 ms) | gatmeter 0 op 4G; op slow 4G geen begrenzer langer dan 2 s |
| 6 | snelreizen | 10 × trein, taxi en arrestatie door alle drie de delen | aankomst klaar ≤ 1,5 s na de wipe (4G); `renderer.info.memory` en GPU-teller na afloop binnen 5% van het begin |
| 7 | duurtest | 20 min door de hele stad (tests 2-6 achter elkaar) | GPU-teller ≤ budget, geen groei van geometrieën, JS-heap ≤ 120 MB |
| 8 | bouwcontrole | `bouw.js` na elke kaartwijziging | elk bestand binnen de byte- en driehoekbudgetten van 3.2 |
| 9 | dichtste plek | stilstaan op de vier zwaarste plekken (Lichtkwartier, Domkwartier, Blaakhaven, Kop van de Maas), 360° draaien | ≤ 110 draw calls en ≤ 220 k driehoeken; anders eerst modulestraal (45 → 35 m), dan LOD0-straal |
| 10 | echte telefoons | Android middenklasse en iPhone 12 of ouder, tests 2, 4, 6, 7 | geen tabherstart in Safari, 30 fps vast op midden |

SwiftShader zegt niets over GPU-tijd (inventaris 06): tests 1-8 tellen bytes, calls, tijden op de CPU en geheugen; 9-10 de GPU.

## 5. Wat eruit kan en wat moet blijven

**Eruit**: één bestand met alle LOD's; terugschalen in de shader; "max 45 panden"; far = mistgrens; occlusie per blok bij de
lancering; ramen als samengevoegde driehoeken in LOD0; de 16 × 11-namen.
**Blijven**: 128 m; vooraf bouwen; eigen binair formaat; worker; ≤ 1 chunk per beeld (nu als bytebudget); voorcompileren;
vooruit laden; nav 0,5 m op twee hoogtes; dithered LOD-wissel; uit de verhaalstad de hysterese, het tijdsplitsen en "warm" na een sprong.

## 6. Vijf beslispunten

1. **Drie bestanden per plek (`n`, `m`, `v`) in plaats van één `.sch`.** Advies: ja. Risico als niet: 10 keer zoveel bytes voor
   verre chunks, trage start en volle telefoons.
2. **Gevels hybride: doos plus modules als instances.** Advies: ja, met de proef nagebouwd als test (driehoeken en bytes vergelijken).
   Risico als niet: chunkbestanden van 1-2 MB gzip, LOD0 boven budget, haperen bij hard rijden op 4G.
3. **Zelf comprimeren (gzip in de bouw, `DecompressionStream` in de worker) en versie in het pad.** Advies: ja. Risico als niet:
   chunks gaan ongecomprimeerd over de lijn (`compression()` slaat binaire bestanden over) of blijven verouderd in de cache.
4. **"Nooit een gat": `v` en bakens altijd geladen, grove botsing in `m`.** Advies: ja (±6 MB). Risico als niet: lege horizon
   na snelreizen en auto's die door panden rijden als `n` te laat is.
5. **Genormaliseerde `Int16` met `mesh.scale = 160` vanuit het chunkmidden, bol uit de kop.** Advies: ja. Risico als niet:
   torens boven 131 m kapot en frustum culling die niets wegsnijdt (fout 2 van inventaris 06 komt terug).

## Bronnen

1. Epic Games, *World Partition in Unreal Engine*: https://dev.epicgames.com/documentation/en-us/unreal-engine/world-partition-in-unreal-engine
2. Cesium, *Cesium3DTileset* (maximumScreenSpaceError, cacheBytes, cullRequestsWhileMoving, preloadFlightDestinations): https://cesium.com/learn/cesiumjs/ref-doc/Cesium3DTileset.html
3. MDN, *WebGL best practices*: https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices
4. three.js, *How to dispose of objects*: https://threejs.org/manual/en/how-to-dispose-of-objects.html
5. three.js, *BatchedMesh*: https://threejs.org/docs/pages/BatchedMesh.html
6. Chrome, *Transferable objects: lightning fast*: https://developer.chrome.com/blog/transferable-objects-lightning-fast
7. Arseny Kapoulkine, *Small, fast, web* (meshoptimizer-decoder): https://zeux.io/2019/03/11/small-fast-web/
8. Meta, *Asset streaming in open world games* (Unity-voorbeeld): https://developers.meta.com/vr/documentation/unity/po-assetstreaming/
9. Game Developer, *How Insomniac squeezed last-gen tech to build the open world of Sunset Overdrive*: https://gamedeveloper.com/design/how-insomniac-squeezed-last-gen-tech-to-build-the-open-world-i-sunset-overdrive-i-
10. Khronos, *KHR_parallel_shader_compile*: https://registry.khronos.org/webgl/extensions/KHR_parallel_shader_compile
11. web.dev, *Optimize long tasks*: https://web.dev/articles/optimize-long-tasks
12. Apple Developer Forums, *Total canvas memory use exceeds the maximum limit (224 MB)*: https://developer.apple.com/forums/thread/112218
13. three.js forum, *Issues with complex scene on iOS*: https://discourse.threejs.org/t/issues-with-complex-scene-on-ios/46356
14. MDN, *DecompressionStream*: https://developer.mozilla.org/en-US/docs/Web/API/DecompressionStream
