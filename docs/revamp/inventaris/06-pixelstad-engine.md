# 06 · Pixelstad: de engine

Inventaris van de 3D-engine achter `/stad` (en wat `/verhaal` daarvan gebruikt), met metingen en een voorstel voor de nieuwe
stad-engine. Gemeten op 10 december 2026 tegen de lokale server (`127.0.0.1:3100`), testaccount met `tier=2`.
Er is geen spelcode veranderd.

Bewijs staat als `bestand:regel` (paden onder `public/`). Schermafbeeldingen en het meetscript staan in
`docs/revamp/inventaris/06-beelden/` (`meet-pixelstad.js` leest een lokaal token uit een bestand `tok` ernaast).

**Voorbehoud bij de metingen.** WebGL draait hier op SwiftShader (software). Alles wat de GPU doet (pixels vullen,
schaduwkaart, nabewerking) is daardoor veel trager dan op echte hardware, en de absolute fps zijn dus geen telefoon-fps.
Wel betrouwbaar: draw calls, driehoeken, geheugen, laadtijd, CPU-tijd per onderdeel en de kosten van timers. Die gebruik
ik voor de conclusies.

---

## 1. Architectuur

### 1.1 Opstart

`stad.html` is een lege huls met een inlogcontrole en een laadlus:

1. Token uit `localStorage`, `/api/me`, ledencheck (`tier<1` en geen beheerder: poort-scherm) (`stad.html:44-58`).
2. Spelstand ophalen (`/api/state`) (`stad.html:60-61`).
3. **De hele klikspelpagina `/game` wordt als tekst opgehaald** en met een regex wordt de lijst `const files=[...]` en alle
   `<link rel="stylesheet">` eruit gevist (`stad.html:66-68`). Al die ±70 klikspel-scripts worden daarna **één voor één,
   na elkaar** geladen (`stad.html:73`). Gevolg: de stad hangt aan de HTML-opmaak van `/game`, en alles wordt seriëel geladen.
4. three.js r185 als ES-module (`stad.html:75`, `stad/vendor/three.module.min.js`, 365 kB + `three.core.min.js` 385 kB).
5. 39 stad-scripts, weer één voor één (`stad.html:76`).
6. `STAD.init(#stadWorld)` (`stad.html:77`, `js/stad/stad-game.js:55`).

Gemeten: 114 `<script>`-elementen, 152 netwerkverzoeken, ±1,6 MB over de lijn (koude cache).
Tijd tot `STAD.ready`: **3,1 tot 4,7 s** op desktop, **6,1 s** in telefoonformaat met 4x CPU-vertraging (lokale server,
dus zonder netwerkvertraging; over 4G komt daar per script een rondreis bij, en het zijn er 114 na elkaar).

### 1.2 Modules en afhankelijkheden

Alles is globaal: `window.STAD` (= `G`, de spelstaat en haakjes), `window.STAD_MAP` (`M`, de kaart), `window.STAD_GFX`
(`X`, tekenwerk), `window.THREE`. Daarnaast lezen de stadmodules vrij uit de klikspelglobals (`S`, `fmt`, `RANKS`,
`toast`, `outfitLook`, `tier`, `policeRaid`, ...), bijvoorbeeld `stad-ui.js:70-81`, `stad-game.js:18`.

| laag | bestanden | wat |
|---|---|---|
| kaart (puur rekenwerk) | `stad-map.js` | raster, wegen, gebouwen, plekken, props, A*-routes, wegennet |
| tekenwerk | `stad-gfx.js` | textuuratlas uit code, grondtextuur, stadsmesh, mensen (instanced), borden, chunks |
| kern | `stad-game.js` | renderer, scène, licht, nabewerking, invoer, spellus, voetgangers, botsen |
| camera | `stad-cam.js` | drie standen, lucht (bol met shader) |
| sfeer | `stad-sfeer.js` | weer, zonstand, regen/sneeuw, vogels, katten, paraplu's |
| voertuigen | `stad-cars.js`, `stad-autos.js`, `stad-fiets.js` | verkeer, politie, eigen auto, inbreken, fiets |
| speler | `stad-avatar.js`, `stad-face.js`, `stad-emote.js` | eigen poppetje (losse meshes), gezicht, emotes |
| UI | `stad-ui.js`, `stad-kaart.js`, `stad-phone.js`, `stad-kit.js` | HUD, minikaart, grote kaart, telefoon, dialogen |
| spel | `stad-missions.js`, `stad-npc.js`, `stad-police.js`, `stad-doen.js`, `stad-volk.js`, ... | inhoud |
| geluid | `stad-sfx.js` | Web Audio, chiptune-sequencer |

**Koppeling via haakjes op `G`.** Modules haken zich in door een bestaande functie te omwikkelen:
`const f=G.onFrame;G.onFrame=dt=>{f&&f(dt);...}`. Dat gebeurt in 24 bestanden (o.a. `stad-cam.js:152`, `stad-autos.js:553`,
`stad-npc.js:355`, `stad-sfeer.js:349`, `stad-police.js:217`), meestal vanuit een `setInterval` dat wacht tot `G.ready`.
Hetzelfde voor `G.npcBrain` (`stad-npc.js:156` zet hem, `stad-sfeer.js:280`, `stad-volk.js:250`, `stad-smeer.js:78`,
`stad-cars.js:259` omwikkelen hem), `G.carStep` (`stad-cars.js:312`, `stad-bezorg.js:333`, `stad-fiets.js:554`,
`stad-binnen.js:274`) en `G.onLight` (`stad-sfeer.js:83` zet, `stad-binnen.js:247` omwikkelt).
De volgorde hangt af van laadvolgorde plus timerfase. `stad-ui.js:108` **overschrijft** `G.onFrame` in plaats van te
omwikkelen; dat werkt alleen omdat het vóór alle andere wordt geladen. Er is geen registratie, geen volgorde, geen
afmelden en geen manier om te zien welk onderdeel hoeveel tijd kost.

### 1.3 De spellus

`frame()` in `stad-game.js:250`:

- `dt` wordt afgekapt op 0,05 s (`stad-game.js:250`). Onder 20 fps loopt het spel daardoor **langzamer dan de klok**
  (gemeten: telefoon x4, rennen met 9,5 m/s leverde 18 m op in 8 s).
- `step()` (`stad-game.js:252-304`): verkeer (`G.carStep`), invoer naar beweging, botsen, ingang in de buurt, camera,
  zonpositie, chunks, voetgangers (`npcStep` per NPC + `G.npcBrain`), `humans.pose()` voor iedereen, markeringen laten
  draaien, water schuiven, `G.lotStep`, en dan de hele `G.onFrame`-keten.
- Tijdens een minispel wordt de wereld maar om het derde beeld getekend (`stad-game.js:251`), maar `step()` loopt wel elk beeld.
- `draw()` (`stad-game.js:235`): scène naar een render target met diepte, daarna een schermvullende nabewerking.
- Automatische kwaliteit (`stad-game.js:240-248`): onder ±32 fps eerst zonschaduw om het andere beeld, dan geen AO, dan geen
  gloed, dan resolutie omlaag tot 62%. In elke meting hier stond hij binnen enkele seconden op het laagste niveau.

Naast de lus lopen ±40-55 timer-afvuringen per seconde (zie 3.4).

### 1.4 De wereld

- Kaart 800 × 660 m, **1 tegel = 1 m**, x naar het oosten, z naar het zuiden (`stad-map.js:2`, `:17`).
  Twee `Uint8Array(W*H)`: `ground` (12 soorten: gras, weg, stoep, water, zand, plein, kavel, kade, erf, brug, park, tuin;
  `stad-map.js:20-21`) en `solid` (botsing, 1 = muur, 2 = klein rond ding).
- Wegen op één vast raster: 11 noord-zuid en 8 oost-west wegen (`stad-map.js:18-19`), **12 m breed** (`RW=6`) met
  **stoepen van 4 m** (`SW=4`), rijstrook 3 m (`LANE=3`) (`stad-map.js:14`, `:17`). Alles haaks, geen bochten, geen
  rotondes, geen fietspaden of tramrails in `/stad`.
- Gebouwen zijn rechthoekige blokken met `fl` verdiepingen van **3,4 m** (`FL`), gevelstijl en dak (plat, zadeldak X/Z)
  (`stad-map.js:63`, `:158-168`). 479 gebouwen, 2511 props, 75 plekken (gemeten). Straten worden gevuld met een vaste
  random-generator (`stad-map.js:22`, `fill()` op `:158`).
- Water is een tegelsoort; de gracht en het havenkanaal zijn rechte stroken (`stad-map.js:37-38`). Getekend als **gaten in
  de grond** (alphaTest op de grondtextuur, `stad-game.js:66-67`) met één groot vlak eronder op y=-0,55 met een schuivende
  32×32-textuur (`stad-game.js:68-71`, `:302`). Kademuren: één quad per watergrenzende tegel (`stad-gfx.js:297-303`).
- Wijken: een `if`-ketting op coördinaten (`stad-map.js:339-356`).
- Routes: A* over het 1-m-raster, 8 richtingen, max. 420.000 stappen, daarna gladgetrokken (`stad-map.js:315-335`).
- Verkeer rijdt over een graaf van kruisingen (`stad-map.js:382-385`).

### 1.5 Camera's

Drie standen in `stad-cam.js` (`MODES`, `:14`), wisselen met **V**, de knop rechtsboven of de telefooninstellingen
(`stad-cam.js:24-30`, `:141-142`). Keuze bewaard in `localStorage`.

| stand | hoe | bewijs |
|---|---|---|
| Bovenaf | baan om de speler: pitch 0,92 rad, afstand 16-70 m (standaard 46), fov 34 (staand scherm tot 62), draaien in stappen van 45° met Z/Q/C | `stad-game.js:6`, `:180-181`, `:287-289`, `:101` |
| Achter je | 5,4 m achter, 2,1 m hoog, fov 56 (staand 68), muis via pointer lock, camera schuift naar voren bij een muur (rastertest op gebouwen) | `stad-cam.js:61-81` |
| Door je ogen | oog op 2,02 m, fov 66 (staand 78), hoofdbeweging bij lopen; in de auto 1,45 m over de motorkap | `stad-cam.js:82-89` |

**Wisselen is een harde knip**: `setCam` zet direct de nieuwe stand en `C.init=false` (`stad-cam.js:24-25`); er is geen
overgang. Bij de eerste wissel naar een lage camera wordt de lucht-shader gemaakt en gecompileerd (`stad-cam.js:108-128`),
en het aantal texturen en geometrieën stijgt (gemeten 13 → 25 texturen, 87 → 156 geometrieën): dat is een hapering
precies op het moment van wisselen. Near/far wisselen ook per stand (`stad-game.js:231-234`).

### 1.6 Besturing

- Toetsenbord: WASD/pijlen, Shift rennen, E/spatie/Enter doen, F instappen, Z/Q/C draaien, +/- zoomen, J telefoon, M kaart,
  V camera (`stad-game.js:176-184`, `stad-cam.js:29-30`, `stad-cars.js` F-handler).
- Muis: bovenaf klikken = A*-route naar dat punt of gebouw (`stad-game.js:201-215`); in de andere standen pointer lock
  en klikken = doen (`stad-cam.js:40-42`).
- Telefoon: virtuele stick linksonder (`#sdJoy`) plus knop **Ren**, vegen om te draaien, knijpen om te zoomen
  (`stad-ui.js:41-42`, `stad-game.js:188-198`, `stad-cam.js:44-49`). Stick helemaal uit = rennen (`stad-game.js:262`).
- Beweging is relatief aan de camera-yaw (`stad-game.js:263-264`).

### 1.7 Botsingen

Alles op het 1-m-raster: `canStand(x,z,r)` test vier hoekpunten in `solid` en daarna cirkels voor lantaarns, bomen en
paaltjes in een 4-m-hash (`stad-map.js:216-219`, `:308-311`). Speler: straal 0,38 m, per as los (glijden langs muren),
vast = na 0,5 s naar de dichtstbijzijnde vrije plek (`stad-game.js:276-278`). Auto's gebruiken een eigen rechthoektest
tegen hetzelfde raster (`stad-cars.js`, `fits()` en `unstick()`). Geen hoogte: je kunt nergens op of onder.

### 1.8 Voertuigen

- Auto's zijn **opgebouwd uit tientallen kistjes** in de stadsatlas (`stad-cars.js:12-34`); geometrie per kleur+soort
  gecachet, maar **elke auto is een eigen `Mesh`** met `castShadow` (`stad-cars.js:35`). Zeven soorten, lengte 3,5-5 m,
  breedte 1,7-2 m (`stad-cars.js:9`).
- Verkeer: 26 auto's die rechts rijden op de wegengraaf, afslaan met bezierbochten, nieuwe auto's buiten beeld 80-170 m
  van de speler (`stad-cars.js:63-76`, `:312-314`).
- Geparkeerd: 137 echte modellen uit het spel (`stad-autos.js:34-37`), ook elk een eigen mesh.
- Zelf rijden: arcade, botsen op het raster, schade (`stad-cars.js:300-310`). Fiets in `stad-fiets.js` (zelfde `G.driving`).
- Geen wielvering, geen kantelen behalve bij crash, geen koplampen die licht geven (alleen emissieve vlakjes).

### 1.9 Binnenruimtes

- **In `/stad` zijn er geen 3D-binnenruimtes.** Een deur opent het klikspelscherm van dat gebouw als HTML over de stad
  (`stad-ui.js:120-137`: `showInside` pauzeert de wereld en toont `.app`).
- De echte 3D-interieurs (`stad-binnen.js`, `stad-interieur.js`) worden alleen door `/verhaal` geladen. Ze liggen in dezelfde
  scène op x ≥ 5000 (`stad-binnen.js:21`) met eigen licht en botsing, en verbergen de stad zolang je binnen bent.

---

## 2. Beeld

### 2.1 Hoe er getekend wordt

- **Renderer**: `antialias:false`, `pixelRatio 1`, schaduw aan met `BasicShadowMap` (harde randen, geen filtering)
  (`stad-game.js:57-58`). Mist 70-190 m (`stad-game.js:60`, in regen en mist korter: `stad-sfeer.js:91-92`).
- **Pixellook**: de scène wordt op lage resolutie getekend en met `NearestFilter` opgeschaald. De korte kant is
  `pixPref` = **520 echte pixels**, deelbaar in hele factoren (`stad-game.js:99-101`). Let op: het commentaar zegt ±360
  (`stad-game.js:96-97`).
- **De hele stad is één mesh** zonder index (116.884 driehoeken), gebouwd met een eigen `GB`-bouwer (`stad-gfx.js:228-245`,
  `stad-game.js:76-77`). Eén `MeshLambertMaterial` met een 512×512-atlas (gevels, daken, 8×8 kleurvlakjes) en een tweede
  atlas voor 's nachts verlichte ramen (`stad-gfx.js:16`, `:247-256`). De shader is aangepast via `onBeforeCompile`:
  tegel-uv per vertex (`aTile`), nep-AO op de onderkant van muren, ramen die 's nachts gloeien en een **doorkijkgat
  rond de speler** (dither-discard in schermruimte) (`stad-gfx.js:250-255`).
- **Grond**: één canvas van de hele stad op 4 px per meter = **3200 × 2640** RGBA met mipmaps (`stad-gfx.js:123-131`,
  `stad-game.js:66`). Op de GPU ±45 MB, en de canvas blijft daarnaast in het geheugen staan (±34 MB).
- **Mensen**: 13 onderdelen (benen, schoenen, romp, armen, handen, hoofd, haar, klep, ogen), elk één `InstancedMesh` voor
  117 mensen (`stad-gfx.js:361-367`, `stad-game.js:81`). Kleur per instantie. Elke frame worden alle matrices opnieuw
  berekend en geüpload (`stad-gfx.js:378-411`, `:413`).
- **De speler zelf** is een aparte groep van **±63 losse meshes** (kistjes met eigen materiaal per kleur, `castShadow`)
  (`stad-avatar.js:12`, `:33`; gemeten groep van 63).
- **Licht**: één `HemisphereLight` + één `DirectionalLight` die mee schuift met de speler; schaduwcamera ±50 m, 2048² op
  desktop en 1024² op telefoon (`stad-game.js:62-64`, `:292`). Dag en nacht volgen de speltijd: één speldag = 4 echte uren,
  een speluur = 10 minuten (`stad-game.js:32-43`). `stad-sfeer.js:83-98` stuurt luchtkleur, zonstand, gouden uur, weer en
  de kleurtint van de nabewerking. Lantaarns geven geen licht, alleen een additieve "lichtplas" op de grond
  (`stad-gfx.js:441-446`).
- **Nabewerking** (`stad-game.js:107-148`), per pixel: contourlijnen uit diepte (5 dieptemonsters), schaduw in hoeken uit
  diepte (4 richtingen × 3 stappen × 2 = 24 dieptemonsters), gloed (12 richtingen × 2 = 24 kleurmonsters), verzadiging,
  "filmische" S-curve, vignet, flits, en **afronden naar 72 niveaus per kanaal met Bayer-dither**. Samen ±55
  textuuropzoekingen per pixel.
- **Lucht**: een bol met shader (verloop, zon/maan, sterren, getrapte wolken uit een ruistextuur), alleen in de lage
  camerastanden (`stad-cam.js:100-137`).
- **Weer**: regen als `LineSegments` (380), sneeuw als `Points` (420), plassen als instanced vlakjes (`stad-sfeer.js:100-114`).

### 2.2 Schaal: personages zijn inderdaad groter dan auto's

De eigenaar heeft gelijk. Gemeten uit de code:

| ding | maat | bewijs |
|---|---|---|
| poppetje (onschaal) | benen 0,84, romp tot 1,56, hoofd 0,5 hoog, haar tot 2,14 m | `stad-gfx.js:365-366`, `:381-403` |
| schaalfactor | **×1,18** op alle mensen en de speler | `stad-gfx.js:376`, `stad-avatar.js:33` |
| **personage, echt** | **kruin 2,43 m, haar tot 2,53 m**, schouders 1,77 m, hoofd 0,59 m hoog (24% van het lijf) | idem |
| oogcamera | 2,02 m (in de pas met het opgeblazen lijf) | `stad-cam.js:85` |
| sedan | dak **1,54 m** (0,32 + 0,62 + 0,60), 4,5 × 1,85 m | `stad-cars.js:9`, `:13-15` |
| stadsauto | dak 1,56 m, 3,5 m lang | `stad-cars.js:9` |
| geparkeerde politieauto (decor) | dak 1,65 m, 4,2 × 1,9 m | `stad-gfx.js:325-327` |
| deur | **2,6 m** hoog, 2,6 m breed | `stad-gfx.js:292` |
| verdieping | 3,4 m | `stad-map.js:17` |
| weg + stoepen | 12 m + 2 × 4 m | `stad-map.js:14` |
| lantaarnpaal | 4,5 m | `stad-gfx.js:319` |
| boom | 3,5-4,5 m (straatboom 4,6 m) | `stad-gfx.js:313-315`, `:338` |

Een personage is dus **1,6 keer zo hoog als een auto**, past met moeite door een deur en is half zo hoog als een
lantaarnpaal. Op `06-beelden/desk-schaal-auto.jpg` steekt het hoofd van de speler een meter boven de politieauto uit.
Realistisch is 1,75-1,85 m voor een volwassene, een auto 1,45-1,65 m, een deur 2,1-2,3 m, een lantaarn 5-8 m, een
Hollandse verdieping 2,8-3,2 m (benedenverdieping winkel 3,5-4 m). De stad zelf is dus redelijk; **de mensen zijn ±1,35x te
groot** en hebben een te groot hoofd. Bovendien zijn bomen en lantaarns te laag en is de weg breed ten opzichte van de stoep.

### 2.3 Kleurgebruik

Gevels in gedempte baksteen- en pleistertinten (`stad-gfx.js:31-55`), asfalt `#3a3c42`, stoep `#a7a49c`, gras `#4f8a3a`
(`stad-gfx.js:128-129`). De nabewerking trekt verzadiging naar 1,12 en legt koel-in-de-schaduw/warm-in-het-licht eroverheen
(`stad-game.js:139-141`); de nacht is een blauwe waas met gele ramen. Het geheel is samenhangend maar vlak: één
zonlichtrichting, alleen Lambert, geen spiegeling, geen materiaalverschil tussen glas, steen, asfalt of water.

### 2.4 Eerlijk oordeel over de beelden

Zie `06-beelden/`:

- **Bovenaf, dag** (`desk-boven-dag.jpg`): leesbaar en vriendelijk, plein met tegelpatroon, gele contouren. Maar de grond
  is één grove herhaling, gebouwen zijn kale dozen, en het dak van een toren neemt in deze stand de halve rechterkant van het
  beeld in. Het ziet eruit als een vroege voxel-prototype, niet als een af spel.
- **Bovenaf, nacht** (`desk-boven-nacht.jpg`): sfeervol door de ramen, maar alles verder is één blauwgrijze vlakte; de
  lichtplassen zijn plaatjes, de lantaarns verlichten niets, de personages verdwijnen in de waas.
- **Achter je / door je ogen** (`desk-achter-dag.jpg`, `desk-ogen-dag.jpg`): hier valt de schaal het meest op. Gevels zijn
  één herhaalde tegel van 4 raamtraveeën, zonder diepte (ramen zijn verf op een plat vlak), standbeeld en sokkel zijn
  kale kisten, en de "pixels" worden op een desktop 2 schermpixels groot (wazig blokkerig in plaats van strak pixelart).
- **Schaal** (`desk-schaal-auto.jpg`, `desk-schaal-auto-boven.jpg`): personage torent boven de auto uit.
- **Telefoon** (`phone-collage.jpg`): de HUD (kaartje, geldkaart, knoppen) beslaat ±22% van de hoogte, de stick en Ren
  nog eens ±15%. Bovenaf in staand formaat zie je een smalle strook stad. Voorbijgangers zijn bijna even lang als een auto.

Kort: de "moderne pixelgame"-nabewerking is het sterkste deel; geometrie, materialen en verhoudingen houden het beeld op
beta-niveau.

---

## 3. Prestaties

Meetopzet: Playwright + Chromium, WebGL op SwiftShader. Desktop 1600×900 (dpr 1). Telefoon 390×844 (dpr 3, touch) met
**4x CPU-vertraging**. Per stand 6-8 s meten, scenario's: bovenaf stil, bovenaf rennen langs de Boulevard, achter je lopen,
door je ogen stil. Draw calls en driehoeken per beeld via `renderer.info` (met `autoReset=false`, dus inclusief schaduwpas en
nabewerking). Script: `06-beelden/meet-pixelstad.js`.

### 3.1 Cijfers

| | desktop | telefoon x4 |
|---|---|---|
| laadtijd tot `STAD.ready` | 3,1-4,7 s | 6,1 s |
| tekenresolutie bij start | **800 × 450** (360 k px) | **585 × 1266** (740 k px) |
| tekenresolutie na autokwaliteit | 534 × 300 | 293 × 633 |
| fps (software-GPU) bovenaf / achter / ogen | 14-18 / 16 / 17 | 5 / 5 / 9 |
| frame-tijd p95 | 76-125 ms | 173-385 ms |
| JS in de rAF-callback p50 / p95 | 4-7 / 7-13 ms | 27-66 / 46-153 ms |
| draw calls per beeld | **150-240** | 130-215 |
| driehoeken per beeld | **263.000-273.000** | idem |
| JS-heap | 70-120 MB | 52-106 MB |
| GPU-objecten | 85-156 geometrieën, 13-25 texturen, 22 shaderprogramma's | |
| timers per seconde | 50 afvuringen, 7-19 ms/s | 38-47 afvuringen, **38-85 ms/s** |
| lange taken (>50 ms) in 8 s | 77-87 | 40-55 (vrijwel elk beeld) |

CPU per getekend beeld (desktop, ongetrottled): `renderer.render` 4,6 ms, nabewerking 0,1 ms, `G.onFrame`-keten 1,0 ms,
verkeer 0,3 ms, NPC-brein 0,2 ms. Op telefoon x4: render 16,4 ms, onFrame 3,0 ms, verkeer 1,5 ms, NPC 0,7 ms.
Dus alleen al de CPU-kant van three.js kost op een middenklasse telefoon de helft van een 30-fps-budget, vóór de GPU iets doet.

### 3.2 Wat kost het meeste per beeld

1. **De hele stad gaat twee keer volledig door de GPU.** Eén mesh van 117 k driehoeken heeft een bounding sphere over de hele
   kaart, dus frustum culling doet niets; in de schaduwpas nog eens (`stad-game.js:77`, `castShadow=true`). Dat is 234 k van de
   ±265 k driehoeken. De verhaalstad gebruikt wel chunks (`stad-gfx.js:451-485`), `/stad` niet (`stad-game.js:75-77`).
2. **Draw calls door losse meshes**: 137 geparkeerde en 26 rijdende auto's, elk een eigen mesh met schaduw (`stad-cars.js:35`),
   de speler als ±63 meshes met schaduw (`stad-avatar.js:12`), 67 borden/ringen/ruiten bij ingangen (`stad-gfx.js:427-437`).
   Gemeten 175 atlas-meshes zichtbaar in de scène. Met schaduwpas erbij 150-240 calls; op een telefoon is ±100 het plafond
   voor 30 fps met three.js.
3. **Nabewerking**: ±55 textuuropzoekingen per pixel (`stad-game.js:119-145`). Op 740 k pixels (telefoon) is dat ±40 M
   lookups per beeld, plus een diepte-texture die op sommige mobiele GPU's duur is. De autokwaliteit zet AO en gloed snel uit,
   waardoor de telefoon het mooiste deel van de look nooit ziet.
4. **Telefoon tekent meer pixels dan desktop.** Doel 520 px op de korte kant, maar op een 3x-scherm wordt dat 585 px breed
   en 1266 px hoog (`stad-game.js:99-100`): twee keer zoveel pixels als de desktop, terwijl de telefoon zwakker is.
5. **Schaduwkaart elk beeld** (2048²/1024², hard, `BasicShadowMap`) over de hele stadsmesh.
6. **Mensen**: 117 × 13 matrixberekeningen en uploads per beeld (`stad-gfx.js:378-413`), ook voor wie ver weg of buiten beeld is.
7. **Grote grondtextuur**: 3200 × 2640 met mipmaps, ±45 MB GPU-geheugen (`stad-gfx.js:127`, `stad-game.js:66`).
   Op iOS Safari met een geheugenlimiet per tab is dit plus de canvaskopie riskant.

### 3.3 Waarom het hapert

- **Elke seconde een piek van de klikspel-interface.** `main.js:64-76` draait elke seconde `tick()`, `renderTop()`,
  `renderNav()` en `renderRail()`, ook als het klikspel onzichtbaar is (`css/stad.css:5`: `.app{display:none}`).
  Gemeten op telefoon x4: **gemiddeld 33-43 ms per keer, uitschieter 103 ms**. Dat valt precies binnen een beeld: om de seconde
  een merkbare hik. Desktop: 20 ms per keer.
- Andere vaste timers (telefoon x4, per afvuring): HUD elke 400 ms (`stad-ui.js:82`, tot 15 ms), muzieksequencer elke 40 ms
  (`stad-sfx.js:151`, tot 17 ms), missies elke 700 ms (`stad-missions.js:234`), positie opslaan elke 4 s
  (`stad-game.js:92`, `localStorage` + JSON, tot 22 ms), autos elke seconde (`pages/autos.js:196`, tot 18 ms),
  `stad-volk.js:290` (21 ms), `stad-leven.js:72` (16 ms). Ze vallen niet samen in één budget; elk kan een beeld laten overlopen.
- **Minikaart 12,5 keer per seconde** opnieuw getekend in canvas 2D, met `getBoundingClientRect` (layout lezen) per keer
  (`stad-ui.js:93-108`, `stad-kaart.js:355-375`).
- **Shadercompilatie bij het wisselen** van camera of bij nieuwe dingen in beeld (lucht, paraplu's, auto's). `checkShaderErrors`
  staat al uit (`stad-game.js:57`), maar er wordt niets vooraf gecompileerd.
- **Garbage**: elke frame nieuwe objecten (`G.actors.slice`, `NPC.forEach` met closures, `TRAF.slice()` in `stad-cars.js:313`),
  en het hergebruiken van een NPC met `for(const k in n)delete n[k]` (`stad-game.js:169`) maakt objecten traag in V8.
- **`dt`-kap op 50 ms** (`stad-game.js:250`): bij lage fps gaat de wereld in slow motion, wat als haperen voelt.
- De autokwaliteit springt pas na 3 s gemiddelde (`stad-game.js:245`); in die tijd hapert het, en terug omhoog bij >50 fps
  gebeurt op telefoons vrijwel nooit.

---

## 4. Fouten en zwakke plekken

| # | wat | bewijs | ernst |
|---|---|---|---|
| 1 | Personages 2,43-2,53 m, auto's 1,54 m, deuren 2,6 m | 2.2 | hoog (eis eigenaar) |
| 2 | Hele stad één mesh: geen culling, alles in de schaduwpas | `stad-game.js:76-77` | hoog |
| 3 | Telefoon tekent 2x zoveel pixels als desktop | `stad-game.js:99-100`, meting | hoog |
| 4 | Klikspel tekent elke seconde onzichtbare UI opnieuw (tot 103 ms) | `main.js:64`, `css/stad.css:5` | hoog |
| 5 | `/stad` haalt `/game` op en parseert scriptlijst met regex; 114 scripts na elkaar | `stad.html:67-76` | middel |
| 6 | Elke auto en elk deel van de speler een eigen mesh | `stad-cars.js:35`, `stad-avatar.js:12` | middel |
| 7 | Haakketen op `G.onFrame`/`npcBrain`/`carStep` via polling-timers, volgorde toevallig, één overschrijft | `stad-ui.js:108`, 1.2 | middel |
| 8 | Camera-wissel is een harde knip, compileert dan pas shaders | `stad-cam.js:24-27`, `:108` | middel |
| 9 | `dt` afgekapt: spel in slow motion onder 20 fps | `stad-game.js:250` | middel |
| 10 | `BasicShadowMap`: kartelschaduw, schaduw alleen binnen ±50 m van de speler | `stad-game.js:58`, `:64` | middel |
| 11 | Lantaarns en koplampen geven geen licht; nacht = donkere waas | `stad-gfx.js:319`, `:441-446` | middel (beeld) |
| 12 | Water is een plat schuivend plaatje onder gaten in de grond | `stad-game.js:68-71` | middel (beeld) |
| 13 | Grondtextuur 3200×2640 (±45 MB GPU + 34 MB canvas) | `stad-gfx.js:127` | middel (iOS) |
| 14 | Commentaar zegt korte kant ±360 px, code gebruikt 520 | `stad-game.js:96-99` | laag |
| 15 | Mensen ver buiten beeld krijgen elk beeld matrices; geen LOD | `stad-game.js:297-298` | laag |
| 16 | `G.pause` en minispellen tekenen de wereld minder, maar `step()` loopt door | `stad-game.js:251` | laag |
| 17 | Geheel raster haaks, wegen allemaal 12 m, geen bochten: past niet bij Amsterdam/Utrecht | `stad-map.js:18-19` | hoog voor de nieuwe stad |
| 18 | `THREE.Clock` is verouderd in r185 (consolewaarschuwing) | `stad-game.js:56` | laag |
| 19 | Lettertypen van Google Fonts (geblokkeerd lokaal; offline/privacy) | `stad.html:20-21` | laag |
| 20 | Karaktermaker en "Stad of verhaal?"-keuze pauzeren de stad bij de eerste keer; de 3D-voorvertoning in de karaktermaker staat ingezoomd op een arm (zie meetsessie) | `karakter.js:333` | laag (ander rapport) |
| 21 | Bovenaf: hoge gebouwen dichtbij nemen een groot deel van het beeld in; het doorkijkgat werkt alleen rond de speler | `stad-gfx.js:253` | middel (overzicht) |

---

## 5. Deling met de verhaalmodus

### 5.1 Wat gedeeld wordt

`verhaal.html` laadt eerst dezelfde klikspelcode (zelfde `/game`-truc, `verhaal.html:64-71`), dan `verhaal-map.js` in plaats van
`stad-map.js` (`verhaal.html:75`), dan een ENGINE-lijst en een VERHAAL-lijst (`verhaal.html:77-81`).

| groep | bestanden |
|---|---|
| **door beide geladen (23)** | `stad-avatar`, `stad-bezorg`, `stad-cam`, `stad-cars`, `stad-doen`, `stad-emote`, `stad-face`, `stad-fiets`, `stad-game`, `stad-gfx`, `stad-kaart`, `stad-kit`, `stad-kraak`, `stad-leeftijd`, `stad-map` (alleen als terugval), `stad-mini`, `stad-npc`, `stad-phone`, `stad-police`, `stad-sfeer`, `stad-sfx`, `stad-ui`, `stad-vak` |
| alleen `/stad` (16) | `stad-autos`, `stad-events`, `stad-geheim`, `stad-hond`, `stad-keuze`, `stad-leven`, `stad-lots`, `stad-missions`, `stad-naam`, `stad-nieuws`, `stad-race`, `stad-smeer`, `stad-vastgoed`, `stad-verhaal`, `stad-volk`, `stad-wijk` |
| alleen `/verhaal` (26) | `stad-binnen`, `stad-cut`, `stad-draag`, `stad-h1/h2/h3`, `stad-interieur`, `stad-story`, alle `verhaal-*.js` |
| ook gedeeld | `stad/vendor/three*.js`, `css/stad.css`, `css/stad-auto.css`, `css/stad-kaart.css`, `css/stad-fiets.css`, `css/verhaal.css`, plus **alle klikspelscripts en -css** |

Let op de namen: `stad-binnen.js`, `stad-interieur.js`, `stad-story.js` heten "stad-" maar zijn alleen van het verhaal;
`stad-leeftijd.js` en `stad-bezorg.js` zijn vooral verhaalcode maar worden ook in `/stad` geladen.

### 5.2 Wat niet kan veranderen zonder het verhaal te raken

- **`stad-game.js`, `stad-gfx.js`, `stad-cam.js`**: de verhaalcode leest interne velden direct: `G.camC` (pitch, afstand),
  `G.camK`, `G.fogVer`, `G.forceDay`, `G.cut`, `G.binnen`, `G.spelerWeg`, `G.camTeDicht`, `X.U` (shader-uniforms),
  `X.chunkWorld`, `M.gfx.ground/prop`-haakjes, `STY_EXTRA`, `SIGNS`. Elke hernoeming of andere volgorde in de lus breekt
  cutscènes en interieurs.
- **De `STAD_MAP`-interface** (velden in `stad-map.js:387-389`): `verhaal-map.js` implementeert precies deze vorm.
- **`stad-npc.js`, `stad-cars.js`, `stad-police.js`, `stad-sfeer.js`, `stad-ui.js`, `stad-kaart.js`, `stad-phone.js`, `stad-fiets.js`**:
  het verhaal haakt op hun API's (`G.bubble`, `G.npcMake`, `G.fiets.*`, `G.kaart.highlight`, `G.weerFx`).
- **De klikspelscripts**: het verhaal laadt ze ook (account, opslaan, `S`). Een nieuw klikspel met andere globals breekt het verhaal
  net zo goed als het stadje.
- **De css**: `stad.css` (890 regels) stijlt de HUD van beide.

### 5.3 Advies: ja, bevriezen op een eigen kopie

**Ja.** Bevries de verhaalmodus en bouw de nieuwe stad in een eigen map. Redenen: de nieuwe engine verandert precies de
gedeelde kern (schaal, lus, camera, materialen, kaartformaat), het verhaal moet volgens de opdracht blijven zoals het is, en
de koppeling is impliciet (globals en haakjes), dus "voorzichtig aanpassen" is niet te testen.

Hoe (één ochtend werk, geen gedragsverandering):

1. Kopieer alle 49 bestanden die `verhaal.html` laadt naar `public/verhaal/js/` (de 23 gedeelde plus de 26 eigen) en de vijf
   css-bestanden naar `public/verhaal/css/`; three.js naar `public/verhaal/vendor/`.
2. Pas alleen de paden in `verhaal.html` aan (`:68`, `:73`, `:75`, `:77-81`).
3. **Maak de klikspellijst vast**: vervang de `/game`-ophaaltruc (`verhaal.html:64-67`) door een vaste lijst van precies de
   klikspelbestanden die het verhaal nodig heeft, ook gekopieerd naar `public/verhaal/js/klik/`. Zonder deze stap breekt het
   verhaal zodra het nieuwe klikspel andere bestanden of globals krijgt. Dit is het belangrijkste punt.
4. Server: `/verhaal` blijft dezelfde route; voeg geen nieuwe API's toe. Controleer welke `/api/*`-routes en welke velden in
   `S` het verhaal gebruikt en zet die op de lijst "niet wijzigen" voor het serverteam (bij een database-reset moet `S.story`
   blijven werken).
5. Rooktest in Playwright (hoofdstuk 1 starten, Bella Napoli in, fietsen, cutscène) als vaste test in de repo, zodat elke
   wijziging elders het verhaal controleert.
6. Daarna mag `public/js/stad/` vrij veranderen of weg; de nieuwe stad komt in bijvoorbeeld `public/stad2/` met eigen
   bundel.

Nadeel: dubbele code en bugfixes in het verhaal moeten in de kopie. Dat is aanvaardbaar voor een bevroren product.

---

## 6. Voorstel voor de nieuwe stad-engine

### 6.1 Doelen en budgetten

| | desktop | middenklasse telefoon (bv. Adreno 6xx/Mali-G7x, A13-niveau) |
|---|---|---|
| fps | 60 | 30 vast (met fps-cap), 45-60 waar het kan |
| frametijd | 16,6 ms | 33 ms, waarvan **CPU ≤ 10 ms** (JS-logica 4, three.js 6) en GPU ≤ 20 ms |
| draw calls | ≤ 250 | **≤ 120** (inclusief schaduw) |
| driehoeken | ≤ 800 k | **≤ 250 k** (inclusief schaduw) |
| tekenresolutie | 1080p × renderschaal 0,75-1 | **±540 × 1170 maximaal**, standaard 0,6-0,7 × apparaatpixels, dynamisch |
| texturen in GPU | ≤ 400 MB | **≤ 150 MB**, gecomprimeerd (KTX2/Basis) |
| JS-heap | ≤ 200 MB | ≤ 120 MB |
| eerste beeld | ≤ 3 s | ≤ 5 s op 4G |

Een **vast framebudget**: kwaliteitsniveaus (laag, midden, hoog) per apparaat bij de start gekozen met een korte benchmark
van 2 s, plus een **dynamische resolutieschaal** die elk beeld op de GPU-tijd stuurt (doel 85% van het budget), en pas daarna
effecten uitzet. De UI-wereld (HUD, telefoon) mag maximaal 2 ms per beeld kosten en nooit periodiek renderen.

### 6.2 De stad: drie delen, kloppende maten

- **Kaart ±2,4 × 1,6 km**, drie wijken plus overgangen:
  - *Rotterdam* (west/zuid): de Maas als brede rivier met een tuibrug, havenkranen, containerterrein, Kop van Zuid-torens,
    kubuswoningen als herkenningspunt, brede boulevards (2×2 rijstroken met middenberm en tram), moderne baksteen en glas.
  - *Utrecht* (midden): de werfkelders (gracht met een lager gelegen kade en terrassen aan het water), een Domtoren als baken,
    smalle middeleeuwse straten, Neude-achtig plein, fietsstraten, singel rondom.
  - *Amsterdam* (noord/oost): halve grachtengordel in bogen, smalle trap- en klokgevels van 5-7 m breed, hoge
    benedenverdiepingen, woonboten, bruggetjes met boog, het IJ met pont en Noord-achtige loodsen.
- **Kaartformaat**: geen vast 1-m-raster meer als bron. Een **vectorkaart** (wegen als polylijnen met profiel: rijbanen,
  fietspad, stoep, tramrails; gebouwkavels als polygonen; waterlijnen), gemaakt in een eigen editor of als JSON uit een
  generator, en daaruit afgeleid:
  - een navigatieraster per chunk (0,5 m) voor botsing en routes;
  - een wegengraaf met rijstroken voor verkeer;
  - een lage-resolutie overzichtskaart voor minikaart en grote kaart.
- **Maten** (realistisch, iets ruim voor speelbaarheid): personage **1,80 m** (kinderen/Luca-achtige jongeren 1,70),
  hoofd ±0,26 m (iets groot mag voor cartoon, max 1/6 van de lengte); auto 1,45-1,9 m hoog, 4,2-4,8 m lang; deur 2,2 m;
  verdieping 3,0 m, begane grond 3,8 m; grachtenpand 6 m breed; stadsstraat 7-9 m (één rijstrook per richting) met stoepen van
  2-3 m; Rotterdamse boulevard 30 m; lantaarn 6 m; boom 8-14 m. Camera's schalen mee (oog op 1,68 m).

### 6.3 Streaming in chunks

- Chunks van **128 × 128 m** (bij 2,4 × 1,6 km: 19 × 13 = 247 chunks). Per chunk één bestand (binaire glTF/`.glb` met
  meshopt-compressie + gedeelde KTX2-texturen), gemaakt tijdens het bouwen, niet in de browser.
- Laden in een **ring**: 3 × 3 chunks rond de speler hoog detail, ring 2 midden detail, verder alleen de stad-LOD (zie 6.4).
  Laden en decoderen in een **Web Worker**, upload naar de GPU verspreid over beelden (max. 1 chunk per beeld, max. 2 ms).
- Navigatie, botsing en props per chunk in de worker; de hoofdthread krijgt alleen wat in beeld komt.
- Voorbeeld uit het eigen huis: de verhaalstad doet al iets vergelijkbaars (`stad-gfx.js:451-485`, chunks van 160 m, grond hoog/laag).
  Dat werkt, maar bouwt in de browser bij het opstarten (66 delen, 248 k driehoeken). In de nieuwe engine gebeurt dat vooraf.

### 6.4 LOD en instancing

- **Gebouwen**: modulair. Een set gevelmodules (raamtravee, deur, winkelpui, hoekstuk, kroonlijst, trapgevel, klokgevel,
  dakkapel) per wijkstijl, geplaatst als **instances** (`InstancedMesh` of `BatchedMesh` per materiaal). Drie niveaus:
  - LOD0 (< 60 m): modules met diepte (vensterbank, kozijn 10 cm verdiept), 300-1500 driehoeken per pand;
  - LOD1 (60-250 m): één doos per pand met de gevel als textuur (atlas) en een normal map, ±40 driehoeken;
  - LOD2 (> 250 m): samengevoegde silhouetten per chunk (≤ 2 k driehoeken per chunk), plus een paar bakens (Dom, Euromast-achtig,
    kranen) die altijd zichtbaar zijn.
- **Props** (bomen, lantaarns, paaltjes, fietsen, banken, auto's geparkeerd): altijd instanced per soort per chunk;
  bomen met 2 LOD's en een impostor (kaartje) op afstand.
- **Auto's**: één basismodel per type (6-8 typen), kleur per instance, wielen als aparte instances; rijdende auto's ook
  instanced (matrix per beeld), alleen de eigen auto als losse mesh. Max 40 rijdende auto's binnen 200 m, verder niet gesimuleerd.
- **Mensen**: een **geskinde cartoonfiguur** met 3 LOD's (1500 / 500 / 150 driehoeken) en kleding als textuuratlas + een paar
  vervangbare delen (haar, hoed, jas). Massa op afstand via instanced skinning of vertex-animatietexturen (VAT), zodat 150
  voetgangers 3-6 draw calls kosten. De speler en dichtbije NPC's met echte skeletten (`SkinnedMesh`) voor animaties,
  kleding wisselen zonder 63 losse meshes. Past bij eis 5/7 van de eigenaar (meer kleding, eigen personage in minigames).
- Frustum culling per chunk en per instancegroep; voor dichte binnensteden eenvoudige **portal/occlusie per straatblok**
  (gebouwblokken als occluders, CPU-test op de bounding boxes).

### 6.5 Beeld: "cartoon met realistischere toets"

- **Materialen**: `MeshStandardMaterial` (of een eigen lichte PBR-variant) met ruwheid per materiaal: baksteen ruw, glas glad
  en spiegelend (goedkope omgevingsmap per wijk, geen echte reflectie), asfalt nat/droog via één parameter, water apart.
  Kleuren blijven getekend (handgeschilderde atlas, beperkt palet per wijk), maar met normal maps voor baksteenvoegen,
  dakpannen en klinkers. Zo blijft het cartoon, maar krijgen de oppervlakken reliëf.
- **Licht**: één zon met **cascaded shadow maps** (2 cascades op telefoon: 0-30 m en 30-120 m, 1024²; 3 op desktop, 2048²),
  PCF-zacht, stabiel (texel-snapping, geen zwemmende randen). Hemelbelichting uit een kleine omgevingskaart die met de tijd van
  de dag meeloopt. Ambient occlusion **gebakken** in de gebouw-vertexkleuren en grondtexturen (hoeken, steegjes), plus op
  desktop optioneel SSAO op halve resolutie.
- **Nacht**: lantaarns en ramen als echte lichtbronnen via **clustered/tiled lights** of, goedkoper, een lichtmap op de grond per
  chunk (gebakken lichtpoelen die met de nacht opkomen) plus maximaal 8 dynamische punt- of spotlichten (koplampen, sirenes,
  neon dichtbij). Emissive met bloom op halve resolutie.
- **Nabewerking in één pas** (samen ≤ 2,5 ms op telefoon): tonemapping (ACES of AgX), kleurcorrectie via een 3D-LUT per tijd van
  de dag en per weer (zo krijg je de "kleurgradatie" die de eigenaar vraagt, goedkoop), lichte bloom, vignet. Contourlijnen
  houden we als **stijlkenmerk**, maar alleen op dieptesprongen met 4 monsters en op halve resolutie, of als inverted-hull op
  personages. Geen dither naar 72 niveaus meer: dat geeft het "beta-pixel"-gevoel.
- **Pixellook**: de opdracht zegt "pixelspel, 2,5D tot 3D". Advies: pixelkunst **in de texturen** (pixelart-atlas, `Nearest` op
  de textuur, mipmaps aan) en geometrie in volle resolutie met een renderschaal van 0,6-1. Zo blijft het pixelig, maar zijn
  randen strak en verhoudingen leesbaar. Een optionele "retro"-stand (renderschaal 0,35, nearest opschalen) kan als instelling.
- **Water**: één shader per waterlichaam: twee scrollende normal maps, fresnel naar de lucht, zachte kustschuim via
  afstand-tot-kade (gebakken in een textuur per chunk), eenvoudige vlakreflectie alleen op desktop hoog. Grachten donkergroen,
  Maas grijsblauw met golfjes, IJ met deining.
- **Weer**: regen als GPU-deeltjes rond de camera (1 draw call), natte straat via ruwheid omlaag + plassen-masker, mist via
  hoogte-mist in de shader, sneeuw als deeltjes + witte topkleur op daken via de normal. Hergebruik de logica van het weerplan
  (`stad-sfeer.js:19-48`), alleen het tekenen opnieuw.
- **Dag en nacht**: zonhoek uit de speltijd (logica `stad-game.js:32-52` en `stad-sfeer.js:81-85` herbruikbaar), LUT en
  omgevingslicht interpoleren tussen 6 sleutelmomenten.

### 6.6 Camera's en naadloos wisselen

Eén cameracontroller met drie **profielen** (bovenaf 2,5D, schouder, ogen) die elk een doel uitrekenen (positie, kijkpunt,
fov, near/far). Wisselen = **0,35-0,5 s interpolatie** tussen de twee doelen (positie langs een boog, rotatie via slerp, fov
mee), met tijdelijk dither-fade van het eigen personage bij het naderen van de ogen-stand. Alle shaders voor alle standen
worden bij het laden **vooraf gecompileerd** (`renderer.compileAsync` op een opwarmscène). Botsing van de camera via een
spherecast tegen de botsingsvolumes van de chunk (niet tegen een 1-m-raster). Bovenaf: gebouwen tussen camera en speler
worden half doorzichtig (dither) in plaats van een gat in schermruimte. Op telefoon: schouderstand als standaard, met een
knop en een veeggebaar om te wisselen.

### 6.7 Architectuur van de nieuwe code

- **ES-modules** gebundeld (bestanden achter elkaar, mag volgens de brief), één `stad.js` + chunks; geen `/game`-scraping.
  Klikspellogica die de stad nodig heeft (geld, rangen, regels) via een kleine gedeelde **regelmodule** zonder DOM.
- Een **systemenlijst** met vaste volgorde in plaats van `G.onFrame`-ketens: `input → sim (vaste stap 30 Hz of 60 Hz) →
  verkeer → npc → camera → animatie → render`, met per systeem een tijdmeter (zichtbaar in een debugpaneel).
- **Vaste simulatiestap** met interpolatie voor het tekenen, zodat lage fps de wereld niet vertraagt (lost #9 op).
- NPC-logica op afstand in lage frequentie (dichtbij elk beeld, 30-80 m 10 Hz, verder 2 Hz of uit).
- HUD in een eigen laag die alleen bij veranderingen bijwerkt (signals/dirty flags), minikaart in WebGL of een vooraf gerenderde
  textuur met maximaal 10 Hz bijwerken; **geen klikspel-render-tick in de stad**.
- Objectpools voor deeltjes, NPC's en auto's; geen `delete` op hete objecten.

### 6.8 Hergebruik of opnieuw

| onderdeel | besluit | waarom |
|---|---|---|
| speltijd, dag/nacht-klok (`stad-game.js:32-46`) | **hergebruiken** | klopt met het klikspel (4-uursdag) |
| weerplan en weereffect op spel (`stad-sfeer.js:19-78`) | **hergebruiken** (logica) | goed doordacht, deterministisch |
| A* en wegengraaf (`stad-map.js:315-385`) | idee hergebruiken, code opnieuw | nieuwe kaart is niet haaks; navigatieraster per chunk |
| verkeerslogica (rechts rijden, afslaan) (`stad-cars.js:63-100`) | deels hergebruiken | gedrag ok, rendering opnieuw |
| politie, getuigen, NPC-soorten, band met bewoners (`stad-npc.js`, `stad-police.js`, `stad-volk.js`) | inhoud hergebruiken | gameplay, los van tekenwerk te halen |
| minispellen en vakmanschap (`stad-vak.js`, `stad-mini.js`, `stad-kraak.js`) | hergebruiken, UI herzien | DOM-laag, los van de engine |
| geluid (`stad-sfx.js`) | hergebruiken | klein, werkt; wel sequencer naar `AudioWorklet` of vooraf gemaakte loops |
| nabewerking (`stad-game.js:107-148`) | idee (contour, tint) hergebruiken, shader opnieuw | te duur, dither weg |
| textuuratlas uit code (`stad-gfx.js:15-118`) | **opnieuw** | vervangen door getekende pixelart-atlassen + normal maps |
| stadsmesh-bouwer (`stad-gfx.js:228-357`) | **opnieuw** | moet modulair, instanced en vooraf gebakken |
| grondtextuur als één canvas (`stad-gfx.js:123-194`) | **opnieuw** | per chunk, tegels + decals, gecomprimeerd |
| mensen (`stad-gfx.js:361-415`) en speler-avatar (`stad-avatar.js`) | **opnieuw** | schaal, detail, kleding, draw calls |
| auto's van kistjes (`stad-cars.js:12-34`) | **opnieuw** | modellen met juiste maten, instanced |
| camera (`stad-cam.js`) | **opnieuw** | overgangen, botsing, voorcompilatie |
| kaart (`stad-map.js`) | **opnieuw** | drie steden, vectorbron, chunks |
| HUD, telefoon, grote kaart (`stad-ui.js`, `stad-phone.js`, `stad-kaart.js`) | inhoud en ideeën, opmaak nieuw | volgt de nieuwe UI-richting; minikaart in WebGL |
| 3D-interieurs (`stad-binnen.js`) | concept hergebruiken voor de stad | High roller kan "meer gebouwen open" krijgen als echte interieurs; nu alleen in het verhaal |

### 6.9 Volgorde van bouwen (engine)

1. Verhaal bevriezen (5.3) en rooktest.
2. Kale engine: lus met vaste stap, chunkloader in worker, cameracontroller met overgangen, invoer (toetsenbord, stick),
   debugpaneel met budgetten. Proefchunk Amsterdam (4 × 4 chunks) met modulaire gevels en instanced props.
3. Meten op 2 echte telefoons (een Android middenklasse en een iPhone van 4-5 jaar oud) via een lokale tunnel; budgetten
   bijstellen voordat de rest van de stad wordt gebouwd.
4. Personage op 1,80 m met skelet en kleding; auto's; verkeer en voetgangers.
5. Licht, schaduw-cascades, LUT's, water, weer, nacht.
6. Rotterdam en Utrecht, bakens, overgangen; daarna gameplay-modules aansluiten.

Meetpunt bij elke stap: dit rapport's meetscript (aangepast aan de nieuwe engine) moet op telefoon-x4 ≤ 120 draw calls,
≤ 250 k driehoeken en geen lange taak > 50 ms buiten het laden laten zien.
