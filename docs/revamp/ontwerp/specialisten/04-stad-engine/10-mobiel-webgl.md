# 04 · Specialist 10: grenzen van WebGL op telefoons

Advies aan de hoofdontwerper van de stad-engine (`ontwerp/04-stad-engine.md`, verder "het ontwerp"). Specialisme: wat een
telefoon in de browser echt kan, en wat er gebeurt als je die grens raakt. Bronnen onderaan; getallen zonder bron zijn
ingenieursmarges die op echte toestellen moeten worden bevestigd (testlijst in hoofdstuk 4).

## 1. Beste praktijk, toegespitst op Pixelstad 2

1. **Geheugen is de harde grens, niet de snelheid.** Een te trage stad hapert; een te grote stad wordt gesloten. iOS doodt
   het WebContent-proces zonder waarschuwing (jetsam); Safari herlaadt de tab en toont na een tweede keer "Er heeft zich
   herhaaldelijk een probleem voorgedaan". Apple publiceert geen limiet per tab; WebKit-bugs laten WebGL-pagina's zien die
   al bij een paar honderd MB sneuvelen [3][8], en canvassen samen hebben een eigen plafond (384 MB op iOS 15, lager op
   oudere versies) [7]. Er is geen API om het geheugen te lezen (`performance.memory` alleen Chromium, ongeschikt). Gevolg:
   **zelf boekhouden** (bytes per buffer, textuur, rendertarget) en ruim onder de grens blijven.
2. **Pagina's worden weggegooid.** Chrome op Android bevriest en verwijdert verborgen tabs; daarbij komt geen gebeurtenis.
   De laatste betrouwbare kans om op te slaan is `visibilitychange` naar `hidden`, niet `pagehide`, `beforeunload` of
   `unload` [9]. Na terugkomst begint de pagina opnieuw (`document.wasDiscarded`).
3. **Contextverlies is normaal gedrag**, geen uitzondering: bij een GPU-reset, geheugendruk of na de achtergrond. iOS 16.7-17.0
   verloor WebGL-contexten na het wisselen van app; opgelost in Safari 17.1 [3]. Zonder `preventDefault` komt de context nooit
   terug; daarna moet alles opnieuw naar de GPU, en dat kan alleen uit de bron, niet uit iets wat al weg is [2][1].
4. **Warmte.** Telefoons halen hun topprestatie een paar minuten. In de 20-minuten-stresstest van 3DMark eindigde een iPhone 11
   Pro op 51,7% van zijn beste ronde (vlak na ±13 min); iPhones throttlen harder dan Snapdragon-toestellen [13]. Een budget
   dat koud precies past, past warm niet: **meet budgetten na 15 minuten spelen**, of reken koud met 60% van het budget.
5. **Resolutie los van devicePixelRatio.** Pixelaantal bepaalt de vulkosten; een scherm van 3× mag niet 9× zoveel werk geven.
   Het ontwerp doet dit al goed (spelpixels). De valkuil zit in het afronden (zie toets T1).
6. **Shadercompilatie blokkeert op telefoons.** `KHR_parallel_shader_compile` bestaat op Android vrijwel niet (0,23% van de
   toestellen) en op iOS wordt hij wel gemeld maar linkt Safari toch blokkerend (ANGLE Metal) [4][5]. `compileAsync` helpt op
   telefoons dus niet: **elk programma moet achter een laadscherm of zwart beeld ontstaan**. Controleer geen compile-status per
   shader in productie, dat breekt het pijplijnen [1].
7. **Batterij**: Safari zet `requestAnimationFrame` in de energiebesparingsstand op 30 Hz [6]. Werk dat je niet tekent kost
   niets; 30 fps vast kost ongeveer de helft van 60 en geeft minder warmte, dus ook minder terugschakelen.
8. **Zwakke toestellen herkennen** gaat met een combinatie: lukt een context met `failIfMajorPerformanceCaveat` (anders
   software-rendering), naam van de GPU (Android geeft "Adreno 618", "Mali-G52 MC2"; iOS geeft altijd "Apple GPU"), geheugen
   in emmers (`deviceMemory`: Android 1/2/4/8, alleen Chromium [14]), kernen, en een korte meting. Tabellen met GPU-scores
   (detect-gpu) verouderen: de bron stopte in december 2025 [12]. De betrouwbaarste bron is **wat dit toestel de vorige keer
   stabiel haalde**.
9. **WebGL 2 is de ondergrens** (Safari 15+, Chrome Android sinds jaren; three.js heeft WebGL 1 al laten vallen).
   **WebGPU** zit in Safari 26 (iOS 26, iPhone 11 en nieuwer [15]) en in Chrome Android 121+ alleen op Android 12+ met
   Qualcomm/ARM-GPU; Firefox Android nog niet [10]. Voor deze stad (geen compute nodig) levert het nu geen winst op.
10. **Tile-based GPU's** (alle telefoons) betalen per keer dat een buffer naar het geheugen gaat: geen diepte- of stencilbuffer
    aanvragen die je niet gebruikt, niets teruglezen (`readPixels`, `getError`) in de lus [1][16].

## 2. Toets van ontwerp en proef

**Goed**
- 5.1: spelpixels los van `devicePixelRatio`; "een telefoon tekent nooit meer pixels dan de desktop" lost fout 3 op.
- 11.1: budget per apparaatklasse mét GPU-geheugen en JS-heap; 11.5: chunk-upload ≤ 1 per beeld en ≤ 2 ms, objectpools.
- 11.4: fps-plafond 30 op telefoon, speler-keuze als plafond, geen wissel tijdens achtervolging.
- 13: plan B voor `HalfFloat`, erkenning dat SwiftShader niets over GPU-tijd zegt; 11.6: meten op echte toestellen.
- Proef: `antialias:false`, kleine rendertarget, één nabewerkingspas van 14 opzoekingen, gedeelde materialen.

**Fout of zwak**

| # | waar | probleem | gevolg |
|---|---|---|---|
| T1 | 5.1 + 11.4 | Geheel schalingsgetal `k` met `ceil` springt grof: Galaxy A52 (412 × 915 @2,625) krijgt op "laag 360" maar 270 spelpixels breed, op midden en hoog allebei 360; iPhone 11 (@2) krijgt op midden 414 breed, méér dan een iPhone 15 (390). En 11.4 wil de resolutie in stappen van 6% verlagen: dat kan niet met een geheel `k`. | standen doen op telefoons niet wat de tabel zegt; de regelaar heeft geen knop |
| T2 | 11.4 | "Gemiddelde beeldtijd over 2 s, onder 60% van het budget → omhoog": met een plafond van 30 fps is de beeldtijd altijd 33,3 ms. De regelaar ziet geen ruimte en gaat dus nooit omhoog; zonder geheugen van mislukte pogingen gaat hij pompen zodra hij het wel ziet. | blijft na één dip voor altijd laag, of schommelt |
| T3 | 11.4 | Standen wisselen dingen die het shaderprogramma veranderen: aantal echte lampen 2/4/8, zonschaduw aan of uit, watervarianten, gloed aan of uit. In three.js is dat een nieuw programma per materiaal. | hapering van 50-500 ms precies wanneer het al zwaar is |
| T4 | 9.3 en 11.5 | "Shadercompilatie op de achtergrond" bij interieurs en "`compileAsync`" gaan ervan uit dat compileren parallel kan. Op telefoons blokkeert het (1.6). | hik bij de deur |
| T5 | 2.5 | Opslaan alleen bij gebeurtenissen en per 30 s; niet bij `visibilitychange`. | na een weggegooide tab of jetsam ben je je plek en tot 30 s spel kwijt |
| T6 | geheel | Geen afhandeling van contextverlies, geen herstel, geen crashwacht. | zwart scherm of herlaadlus "probleem herhaaldelijk" |
| T7 | 3.5, 11.1, 13 | GPU-geheugen ±40-60 MB geometrie is goed geschat, maar niet gezegd wordt of de `TypedArray`'s na upload in JS blijven (dan telt alles dubbel), hoe het totaal gemeten wordt (geen API), en de grens 300 MB in 13 is niet onderbouwd. | onzichtbare overschrijding op iPhones met 3 GB |
| T8 | 11.4 | Beginmeting van 1,5 s in het laadscherm valt samen met compileren en uploaden; meet dus de lader, niet de GPU. | verkeerde beginstand |
| T9 | 11.1 | Klasse "laag" noemt iPhone 8 (2 GB, blijft op iOS 16). | crash, geen traagheid |
| T10 | proef r138-139, 537 | `powerPreference:'high-performance'` (forceert op laptops met twee GPU's de zware), standaard dieptebuffer op het canvas terwijl de nabewerkingspas geen diepte nodig heeft, `anisotropy = 4` op pixeltexturen (bandbreedte op Mali, en kan `Nearest` verzachten), `Math.round` terwijl 5.1 `ceil` zegt. | kleine, gratis winst laten liggen |
| T11 | 11.6 | Echte toestellen: "2 apparaten" en geen proef op warmte, achtergrond, energiebesparing of contextverlies. | precies de fouten die alleen op telefoons optreden blijven onzichtbaar |

## 3. Aanbevelingen

### 3.1 Spelpixels: gebroken schaal op scherpe schermen
- `dpr ≥ 2` (alle telefoons): spelpixels = doel exact, canvas `round(cssW·dpr / s)` met gebroken `s`, opgeschaald met
  `image-rendering: pixelated`. Het verschil tussen een pixel van 3 en van 4 schermpixels is < 0,1 mm: onzichtbaar.
- `dpr < 2` (desktop): geheel `k` zoals 5.1; de regelaar gebruikt daar alleen stappen die `k` geheel houden of standen.
- Ladder korte kant (telefoon): **300 · 330 · 360 · 390 · 420**. Op een A52 of iPhone 12: 300 → 300 × 666 (199 k px),
  360 → 360 × 800 (288 k), 420 → 420 × 933 (391 k).
- Rendertarget één keer maken op de **grootste** hoogte (`screen.height`, `100lvh`); bij het in- en uitschuiven van de
  Safari-balk alleen de viewport en `uRes` aanpassen, geen nieuwe target. Resize met 150 ms vertraging.

### 3.2 Kwaliteitsstanden met getallen (telefoon; desktop houdt 11.4 met de kolom "ultra")

| | laag | midden | hoog |
|---|---|---|---|
| spelpixels korte kant (bereik regelaar) | 330 (300-360) | 390 (330-420) | 420 (360-420) |
| fps-plafond | 30 | 30 | 30 (60 alleen op keuze speler, nooit boven 60) |
| zonschaduw | uit, contactschaduw + AO | 1024², ±32 m, elk 2e beeld | 1024², ±40 m, elk beeld |
| echte lampen (vast aantal in de shader) | 2 | 4 | 4 |
| gloed in post | sterkte 0 (uniform) | aan | aan |
| LOD-afstanden / chunkringen LOD0-LOD1 | × 0,7 / 1-2 | × 0,85 / 1-2 | × 1 / 1-3 |
| voetgangers / verkeer | 30 / 12 | 50 / 22 | 70 / 30 |
| atlassen geladen | eigen stadsdeel + algemeen | + buurdeel binnen 300 m van de grens | alle |
| anisotropie | 1 | 1 | 2 |
| GPU-geheugen (eigen telling) | ≤ 110 MB | ≤ 150 MB | ≤ 190 MB |
| JS-heap | ≤ 90 MB | ≤ 110 MB | ≤ 140 MB |
| programma's (`renderer.info.programs`) | ≤ 28 | ≤ 36 | ≤ 36 |
| CPU per beeld, warm gemeten | ≤ 10 ms | ≤ 8 ms | ≤ 8 ms |

Midden en hoog gebruiken dezelfde shaders; ze verschillen alleen in uniforms, afstanden, aantallen en resolutie. Daarmee
is de enige wissel die programma's raakt **laag ↔ midden** (schaduw en lampen), en die wordt vooraf gecompileerd (3.5).

### 3.3 Automatische instelling: meten, regels, hysterese
**Meten per beeld** (geen API voor GPU-tijd op telefoons; `EXT_disjoint_timer_query` ontbreekt op iOS):
- `werk` = CPU-tijd in de rAF-callback (`performance.now()` begin en eind).
- `gemist` = interval tussen getekende beelden > 1,5 × doel (bij 30 fps: > 50 ms).
- `gpuVrij` = na de tekenaanroepen `gl.fenceSync` + `gl.flush`; bij de volgende rAF-tik (16,7 ms later)
  `getSyncParameter(SYNC_STATUS)`. Gesignaleerd = de GPU was binnen één vsync klaar, dus ruim binnen 33 ms. Niet-blokkerend,
  werkt in elke WebGL 2. (Op 90/120 Hz-schermen: de eerste tik na ≥ 16 ms.)

**Regels** (vensters van 2 s, de stand is één tree op de ladder: eerst resolutie, dan de stand):
```
omlaag   als: gemist ≥ 3 in het venster, of p90(werk) > 0,9·cpuBudget twee vensters achter elkaar
paniek   als: 5 beelden achter elkaar > 66 ms  → twee treden omlaag, direct
omhoog   als: 12 s lang: gemist = 0, p90(werk) < 0,55·cpuBudget, gpuVrij in ≥ 90% van de beelden
proeftijd 8 s na elke stap omhoog: valt hij binnen 8 s terug, dan is die tree "geblokkeerd"
blokkade  60 s, daarna 120, 240, 480 s (max 10 min); twee blokkades op dezelfde tree = plafond voor deze sessie (warm toestel)
rust      minstens 3 s tussen twee wissels; geen wissel bij achtervolging, filmpje, minispel of laadscherm
standwissel laag↔midden alleen op een rustmoment (camerawissel, deur, kaart open) of achter een ditherwipe van 0,3 s
```
- Energiebesparing en 120 Hz: zijn rAF-intervallen 3 s stabiel op ±33 ms terwijl `werk` laag is en `gpuVrij` klopt, dan
  is het de browser die afknijpt (Low Power Mode [6]), geen overbelasting: plafond 30, geen stap omlaag, één melding.
- **Onthouden**: na 60 s stabiel spelen `localStorage['stad2.stand'] = {stand, spelpixels, gpu, versie}`; de volgende start
  begint daar. Bij een andere GPU-naam of een nieuwe engineversie: opnieuw kiezen.
- **Beginkeuze** (T8): meten ná compileren en uploaden; testscène 1,2 s zonder plafond, eerste 10 beelden weggooien,
  mediaan interval: ≤ 18 ms → hoog, ≤ 28 ms → midden, anders laag. Daarna `min(meting, plafond uit 3.6)`.

### 3.4 Geheugen, weggooien en contextverlies
- **Eén WebGL-context per pagina** (ook voor de 3D-voorvertoning van het personage en interieurs); minigames tekenen in 2D.
- **Boekhouding** in `kern/meten.js`: bij elke upload `bytes += …` (attributen, indexen, textuur × 1,33 met mips,
  rendertargets, schaduwkaart, diepte 4 byte per pixel [1]); bij `dispose` eraf. Boven 90% van het standplafond: ring 2 naar
  LOD2, daarna de verste atlas weg, daarna één stand lager. Zichtbaar in het debugpaneel.
- **Geen dubbele kopieën**: na de upload van een chunk de `TypedArray`'s loslaten (three `onUpload`); nav en botsing blijven in
  JS (±200 kB per chunk). Regel: *alles op de GPU moet opnieuw te maken zijn uit een URL of de worker*, niet uit JS-geheugen.
- **Canvas**: `{antialias:false, depth:false, stencil:false, powerPreference:'default'}`; diepte zit in de rendertarget.
  2D-canvassen (minikaart, hulpcanvassen) na gebruik op 1 × 1 zetten [7].
- **Opslaan bij verbergen**: `visibilitychange → hidden`: lus pauzeren, `S.stad` meteen bewaren via `fetch(..., {keepalive:true})`,
  plek en camera ook in `sessionStorage`. Na 30 s verborgen: ring 2 en de niet-gebruikte atlassen vrijgeven (kleinere
  voetafdruk = kleinere kans dat iOS juist ons proces kiest).
- **Contextverlies** (`kern/context.js`):
  1. `webglcontextlost`: three roept zelf `preventDefault` aan; wij pauzeren de lus, bewaren, tonen "Beeld wordt hersteld".
  2. `webglcontextrestored`: three bouwt zijn toestand opnieuw; wij laden atlassen opnieuw (HTTP-cache), vragen ring 0-1 aan de
     worker (die houdt de laatste 12 ruwe chunkbuffers in een LRU), compileren achter het scherm, maken omgevingskaart en
     schaduw opnieuw, dan ring 2. Doel ≤ 2 s.
  3. Geen herstel binnen 3 s, of twee keer verlies binnen 60 s: herladen op één stand lager (vlag in `sessionStorage`).
- **Crashwacht**: bij de start `localStorage['stad2.start'] = tijd`, na 60 s stabiel wissen. Staat hij er bij het openen nog
  (vorige keer gecrasht): één stand lager en LOD0-ring 1 × 1. Twee keer achter elkaar: stand laag plus een korte uitleg. Zo
  komt de speler nooit in de herlaadlus van Safari, en Chrome blokkeert WebGL voor een domein na herhaalde GPU-crashes.
- Debugknop "verlies context" via `WEBGL_lose_context` en `?verlies=10` (elke 10 s) voor de test.

### 3.5 Shaders zonder haperen
- Alles wat tijdens het spelen verandert is een **uniform**, nooit een define: dag/nacht, weer, nat, sneeuw, doorkijk,
  LOD-dither, gloedsterkte, aantal actieve lampen (ongebruikte lamp: intensiteit 0).
- Opwarmscène (2.4 stap 5) bevat elke combinatie: gewoon en instanced, schaduw ontvangen en werpen (dieptemateriaal),
  personage met botten, water, lucht, post, interieurmaterialen. Compileer de huidige stand **en laag erbij** (de kant waar de
  regelaar heen gaat); `renderer.debug.checkShaderErrors = false` buiten `?debug=1`.
- Interieurs gebruiken dezelfde zeven materialen; een interieur mag geen nieuw programma maken. Wat toch nieuw is wordt
  gecompileerd tijdens de zwarte fase van de ditherwipe (9.3), nooit "op de achtergrond".
- Test 5 uit het ontwerp uitbreiden: `renderer.info.programs.length` gelijk na 10 minuten spelen, alle camerastanden,
  binnen en buiten, dag en nacht, regen.

### 3.6 Zwakke toestellen herkennen en het plafond
```
ctx = probeer({failIfMajorPerformanceCaveat:true}) ?? null   → null: software, toon "Je toestel kan de stad niet tekenen" + klikspel
gpu = gl.getParameter(gl.RENDERER)                              (Chrome: ook WEBGL_debug_renderer_info)
plafond = hoog
  Adreno 5xx, 610-612, Mali-G52/G57 MC1-2, Mali-G71/G72 MP2, PowerVR      → laag
  Adreno 615-620, Mali-G72 MP3+, G76, G68                                → midden
  deviceMemory ≤ 2 of hardwareConcurrency ≤ 4                            → laag
  deviceMemory = 4                                                       → hoogstens midden
  iOS: "Apple GPU"; Safari ≤ 16 (dus A11 of ouder)                      → laag + melding; verder op meting
  navigator.getBattery(): < 20% en niet aan de lader                     → één stand lager, melding
```

### 3.7 Oudste toestellen (voorstel voor de eigenaar)

| | ondersteund (stand laag, 30 fps vast) | best effort, geen garantie | niet |
|---|---|---|---|
| iPhone | **iPhone XR / XS (2018, A12, 3-4 GB)**, iPhone SE 2e gen. (2020), iPhone 11 (2019) als ijkpunt midden | iPhone X (2017, 3 GB, max iOS 16) | iPhone 8 / 8 Plus (2017, 2 GB), ouder |
| Android | **2020-middenklasse, ≥ 4 GB, Android 10+**: Samsung Galaxy A51 (2019/20), Redmi Note 9 (2020), Redmi Note 8 (2019), Pixel 4a (2020); midden: Galaxy A52 (2021), Pixel 6a | Galaxy A12 (2020, PowerVR GE8320), 3 GB-toestellen | < 3 GB, Android 9 of ouder, software-rendering |
| tablet | iPad 9e gen. (2021) en nieuwer | iPad 7e/8e gen. | |

Reden: geheugen, niet snelheid, beslist (1.1); en de toestellen in de kolom "ondersteund" draaien allemaal een Safari of
Chrome die nog updates krijgt. Dit beantwoordt vraag 2 van het ontwerp.

### 3.8 WebGPU
Niet nu. Dekking is onvolledig (iOS alleen 26, Android alleen 12+ met Qualcomm/ARM [10]), de stijl vraagt geen compute, en
de `WebGPURenderer` van three.js ondersteunt `onBeforeCompile` niet (alle materiaaltrucs zouden opnieuw moeten). Wel: alle
shaderaanvullingen in één module (`bouw/materialen.js`) houden, zodat een overstap in 2027 één bestand raakt.

## 4. Testlijst voor echte toestellen
Toestellen: laag (iPhone XR, Redmi Note 9 of Galaxy A51), midden (iPhone 12, Galaxy A52), hoog (iPhone 15, Pixel 8),
best effort (Galaxy A12). Via lokale tunnel naar de devserver; nooit de live site. Log met `?debug=1&log=1` naar de server.

| # | test | geslaagd als |
|---|---|---|
| 1 | 20 min spelen door alle drie de delen (lopen, auto, binnen) | geen crash; ≥ 95% van de beelden < 36 ms; stand na 20 min hoogstens één tree lager dan na 2 min |
| 2 | warmte: idem, achterkant voelen, batterij voor en na | toestel niet heet; ≤ 10% batterij per 30 min (midden, helderheid 50%) |
| 3 | `?verlies=10` 5 minuten | elke keer herstel ≤ 2 s, geen extra programma's, geen geheugengroei |
| 4 | app wisselen: 10 min naar camera, YouTube, terug | herstel of nette herstart op dezelfde plek (≤ 5 m verschil) |
| 5 | tab laten weggooien (`chrome://discards`, op iOS veel apps openen) | spel start op de opgeslagen plek; `stad2.start`-wacht werkt |
| 6 | energiebesparing aan (iOS Low Power, Android batterijbesparing) | 30 fps, geen stap omlaag, melding één keer |
| 7 | draaien staand ↔ liggend, Safari-balk in- en uitschuiven | geen hapering > 50 ms, geen nieuwe rendertarget bij de balk |
| 8 | elke camerawissel, deur in en uit, dag ↔ nacht, regen aan | `programs` gelijk, geen beeld > 50 ms |
| 9 | regelaar: zware plek (Domstad, nacht, regen) 2 min, dan lichte plek 2 min | omlaag binnen 4 s, omhoog na ≥ 12 s, nooit meer dan 2 wissels per minuut |
| 10 | 120 Hz-toestel (Pixel 8, iPhone 15 Pro) | precies 30 of 60 fps, nooit 120 |
| 11 | geheugen: Safari Web Inspector / `chrome://inspect` na 20 min | eigen GPU-telling binnen standplafond, heap ≤ plafond, geen groei |
| 12 | inkomend gesprek en meldingen tijdens een rit | lus pauzeert, opslaan gebeurt, terug zonder zwart scherm |
| 13 | koude start op 4G, crashwacht nagebootst | eerste beeld ≤ 5 s; na nagebootste crash start op één stand lager |

## 5. Wat eruit kan en wat moet blijven
- **Eruit**: ultra op telefoons; 8 lampen op telefoons; `compileAsync` als oplossing voor haperen; resolutiestappen van 6%
  met geheel `k`; `high-performance` als vaste keuze; dieptebuffer op het canvas; 60 fps als standaard op telefoons.
- **Blijft**: spelpixels los van dpr, fps-plafond 30, Lambert in plaats van PBR, één nabewerkingspas, chunkupload ≤ 2 ms,
  budgettabel 11.1 (met de aanvulling "warm gemeten"), gebakken AO als vervanging voor schaduw op laag, plan B voor `HalfFloat`.

## 6. Vijf beslispunten
1. **Gebroken schaal op dpr ≥ 2** (3.1). Advies: ja. Risico als niet: standen en regelaar werken op telefoons niet (T1).
2. **Regelaar met werktijd, fence en blokkades** (3.3). Advies: ja, plus "onthoud de stabiele stand". Risico: pompen of
   voor altijd op laag (T2).
3. **Shaderwissels alleen tussen laag en midden, vooraf gecompileerd; alles dynamisch als uniform** (3.5). Advies: ja.
   Risico: haperingen van honderden ms precies bij een terugschakeling (T3, T4).
4. **Contextherstel, opslaan bij verbergen en crashwacht** (3.4) als vast onderdeel van stap 1 van de bouwvolgorde. Advies:
   ja. Risico: verlies van voortgang en de herlaadlus van Safari, de duurste fout voor een betalende VIP-speler.
5. **Ondergrens iPhone XR / 2020-Android met 4 GB, iPhone 8 niet** (3.7), voorleggen aan de eigenaar. Advies: ja. Risico als we
   iPhone 8 beloven: crashes die niet met kwaliteit op te lossen zijn; als we hoger leggen: VIP's die betalen en niet kunnen spelen.

## Bronnen
1. MDN, WebGL best practices: https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices
2. Khronos WebGL wiki, Handling context lost: https://wikis.khronos.org/webgl/HandlingContextLost
3. WebKit bug 262628, WebGL context lost iOS 17 Safari (opgelost 17.1): https://bugs.webkit.org/show_bug.cgi?id=262628
4. WebKit bug 251514, KHR_parallel_shader_compile blokkeert toch: https://bugs.webkit.org/show_bug.cgi?id=251514
5. Web3D Survey, KHR_parallel_shader_compile (iOS 96,8%, Android 0,23%): https://web3dsurvey.com/webgl/extensions/KHR_parallel_shader_compile
6. WebKit bug 215745, rAF op 30 fps in Low Power Mode: https://bugs.webkit.org/show_bug.cgi?id=215745
7. PQINA, Total canvas memory use exceeds the maximum limit (384 MB, iOS 15): https://pqina.nl/blog/total-canvas-memory-use-exceeds-the-maximum-limit/
8. WebKit bug 253172, WebGL app jetsams quickly on iOS: https://bugs.webkit.org/show_bug.cgi?id=253172
9. Chrome for Developers, Page Lifecycle API: https://developer.chrome.com/docs/web-platform/page-lifecycle-api
10. web.dev, WebGPU is now supported in major browsers (nov. 2025): https://web.dev/blog/webgpu-supported-major-browsers
11. Epic, Dynamic Resolution in Unreal Engine (budget, drempel, wisselperiode, paniekwissel): https://dev.epicgames.com/documentation/en-us/unreal-engine/dynamic-resolution-in-unreal-engine
12. pmndrs, detect-gpu: https://github.com/pmndrs/detect-gpu
13. HotHardware, 3DMark Wild Life stress test, iPhones throttlen hard: https://hothardware.com/news/ul-benchmarks-3dmark-wildlife-stress-test-benchmark-iphone-android
14. Chromium blink-dev, Intent to Ship: Update Device Memory API limits: https://groups.google.com/a/chromium.org/g/blink-dev/c/vXtAmrVZeDk/m/kO39WH6NAwAJ
15. MacRumors, iOS 26 supports iPhone 11 and newer: https://www.macrumors.com/2025/06/09/ios-26-supports-iphone-11-and-newer/
16. Arm, Mali GPU best practices developer guide: https://developer.arm.com/documentation/101897
