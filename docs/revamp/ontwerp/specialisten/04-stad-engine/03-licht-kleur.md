# 04-stad-engine · 03 Licht, schaduw en kleur

Advies van de specialist licht en kleur bij `04-stad-engine.md` (§5, §11.4) en de proef in `proef-stad/`. Gelezen: BRIEF, koers,
inventaris 06 met beelden, het concept, `proef-stad/index.html` en de shots, `stad-game.js:56-67`, `stad-sfeer.js:81-98` en de
schaduwshader van de eigen three.js r185 (`public/stad/vendor/three.module.min.js`). Doel van de eigenaar: cartoon met een
realistischere toets, meer schaduw en kleurgradatie, geen GTA.

## 1. Wat de beste praktijk is

- **Gestileerd licht = weinig licht, goed gekozen.** Team Fortress 2 haalt zijn "illustratieve realisme" uit een omgewikkelde
  diffuse term, schaduwen die koel worden in plaats van zwart, een randlicht dat alleen naar boven gerichte vlakken pakt
  (`f_r·k_r·a(v)·max(n·up,0)`, `f_r=(1−n·v)^4`) en gedempte kleuren met kleine verzadigde accenten
  ([Mitchell e.a., Illustrative Rendering in Team Fortress 2](https://www.advances.realtimerendering.com/s2007/Mitchell-IllustrativeRenderingInTF2(Siggraph07%20Course%20Notes).pdf)).
  Dat is precies "cartoon met een realistischere toets".
- **Op mobiel: één richtlicht, de rest gebakken.** Eén directioneel licht, statisch licht bakken, geen dynamische puntlichten
  als het anders kan, nepschaduw (vlakje) onder figuren
  ([Android/Unity, Lighting for mobile games](https://developer.android.com/games/optimize/lighting-for-mobile-games-with-unity)).
- **In three.js kost elk extra licht shadertijd op elke pixel en een ander aantal lichten betekent nieuwe shaders.** Vaste
  pool van lichten, ongebruikte op intensiteit 0
  ([three.js forum, Point lights and performance, revisited](https://discourse.threejs.org/t/point-lights-and-performance-revisited/49316)).
- **Tegelgebaseerde GPU's: één doel per pass, alles wissen, niet terugkeren naar een doel.** Een tweede bezoek aan een
  rendertarget kost tot +400% bandbreedte
  ([Arm, Mali performance 2: how to correctly handle framebuffers](https://developer.arm.com/community/arm-community-blogs/b/mobile-graphics-and-gaming-blog/posts/mali-performance-2-how-to-correctly-handle-framebuffers)).
- **Stabiele schaduwen**: vaste grootte van de schaduwcamera en verschuiven in hele texels, anders kruipen randen
  ([MJP, A Sampling of Shadow Techniques](https://therealmjp.github.io/posts/shadow-maps)).
- **3D-pixelkunst**: lage resolutie, hele schaal, omtrek uit diepte met 4 buren (1 pixel dik), vlak toonlicht, gladde
  zonverzwakking tegen flikkeren, wolkschaduw als één ruistextuur; camera snappen per texel werkt alleen orthografisch
  ([David Holland, 3D Pixel Art Rendering](https://davidholland.netlify.app/articles/3d-pixel-art-rendering)). In perspectief
  is kruipen niet volledig op te lossen zonder dure trucs
  ([Ebert, Texel Splatting: Perspective-Stable 3D Pixel Art, 2026](https://arxiv.org/abs/2603.14587)).
- **Mist**: zonkleurige mist (`mix(blauw, geel, pow(max(dot(rd,zon),0),8))`) en analytische hoogtemist voor één deling extra
  ([Inigo Quilez, Better fog](https://iquilezles.org/articles/fog/)).
- **Tonemapping**: ACES verschuift tinten (oranje naar geel, water naar cyaan) en maakt donkerder; AgX en Khronos PBR Neutral
  houden de gekozen kleuren vast en zijn een betere basis voor eigen grading
  ([three.js forum, Tone Mapping Overview](https://discourse.threejs.org/t/tone-mapping-overview/75204)).
- **Natte oppervlakken**: diffuus donkerder naar gelang porositeit (`lerp(1, 0,2, porositeit)`), glans omhoog, plassen vlak met
  watereigenschappen, opdrogen in ±1 minuut, plassen langzamer
  ([Lagarde, Water drop 3b, Physically based wet surfaces](https://seblagarde.wordpress.com/2013/04/14/water-drop-3b-physically-based-wet-surfaces/)).
- **Nacht**: kunstenaars en film verschuiven donker naar blauw en minder verzadigd, lichten blijven warm; het "blauwe" is
  waarneming, geen fysica ([Jensen e.a., Night Rendering](https://users.cs.utah.edu/docs/techreports/2000/pdf/UUCS-00-016.pdf)).
- **Pixelpaletten**: kleurladders met tintverschuiving (donker naar blauw/paars, licht naar geel), verzadiging piekt in het
  midden, nooit 0% of 100% ([Slynyrd, Pixelblog 1, Color Palettes](https://www.slynyrd.com/blog/2018/1/10/pixelblog-1-color-palettes)).

## 2. Toets

**Goed.** Eén zon plus hemisfeer (§5.4); tekenen op ±450 spelpixels met een heel getal (§5.1); één nabewerkingspas met 14 in
plaats van 55 opzoekingen (§5.6); sleutelmomenten met lift die de zwarten blauw houdt; warme ramen met HDR-gloed; weer als
vermenigvuldigers (overgenomen uit `stad-sfeer.js:83-98`, dat is goed doordacht); gebakken AO in vertexkleur (§3.4.6);
omgevingskaart 64² alleen per speluur (§5.4); contour die uitloopt tussen 45 en 110 m. De dagshots (`shots/2`, `4`, `6`) laten
de goede richting zien: baksteen, dagkanten en schaduw geven diepte zonder GTA te worden.

**Fout of zwak.**
1. **Lichten erbij = alle shaders opnieuw.** De proef maakt de lantaarnlichten alleen 's nachts aan (`proef-stad/index.html:487-488`),
   §5.4 voegt een `SpotLight` toe als je instapt. In het spel valt die hercompilatie precies op zonsondergang en bij instappen.
2. **Nacht is te donker en de lantaarns verlichten niets** (`shots/5-derde-nacht.png`): 4 lampen van 22 cd met verval 1,6 geven
   geen lichtpoel, de stoep is egaal blauw. Bovendien rekent elke Lambert-pixel alle puntlichten door (geen culling in three.js):
   8 lampen op desktop is 8 lussen per pixel over de hele stad, ook ver van de lamp.
3. **PCF in r185 is niet meer "2×2"** (§5.5): `PCFShadowMap` neemt 5 monsters op een Vogel-schijf die per schermpixel draait met
   interleaved-gradient-ruis (vendor-shader `getShadow`). Op opgeschaalde spelpixels zie je dat als korrelige, meelopende
   schaduwranden. `PCFSoftShadowMap` is in r185 vervallen.
4. **"Schaduw om het andere beeld" op midden** (§11.4) laat de schaduw achterlopen op een meebewegende schaduwcamera: trillende randen.
5. **ACES** (§5.6, `index.html:518,526`) trekt baksteen naar oranje en het gouden uur naar geel (`shots/4`: alles één oranje
   waas); de gain/lift-correctie erna werkt daartegen in. Dubbel werk, en de Amsterdamse rood-bruine baksteen gaat verloren.
6. **Mist is overal even dik** (`FogExp2`, `index.html:142`). Bij 0,0026 is alles op 720 m voor 97% weg, terwijl §5.9 en §11.3
   de Dom en de torens "uit de hele stad" zichtbaar willen. In `shots/2` zijn de torens op ±250 m al vaal wit.
7. **Geen hemelzicht**: hemisfeerlicht is in een steeg van 3,5 m even sterk als op een plein. Domstad wordt daardoor vlak.
8. **Texturen variëren alleen in helderheid** (`grijs()`, `index.html:49`, vermenigvuldigd met vertexkleur): grijze ruis maakt
   kleuren dof. Palet §5.3 heeft albedo's buiten een gezonde band: kozijn `#f2efe6` (lineair 0,89) knipt wit in de zon
   (`shots/2`), deuren `#1e3a2c` (lineair 0,01-0,04) worden zwarte gaten in de schaduw.
9. **Natte straat weerspiegelt alleen echte lichten en de lucht** (§5.7): ramen en de meeste lantaarns staan niet in de
   spiegeling, terwijl dat juist het beeld van een regenachtige grachtavond maakt.
10. **Stadsdeeltint ±2%** (§5.6) is onzichtbaar. Herkenning komt uit albedo, lampkleur, mistkleur en grading samen.
11. **Kleurcorrectie alleen als formule**: geen LUT (inventaris 06 §6.5 vroeg daarom), dus niet te graden door een tekenaar.
12. **Ligging**: 05-stad-wereld zet Domstad noordoost en Maashaven zuidwest, §5.9 zet Utrecht in het midden. De overgang van
    grading per stadsdeel moet uit de zones van `kaart.json` komen, niet uit vaste coördinaten.

## 3. Aanbevelingen

### 3.1 Pixelstijl: blijft
Ja, houden: het is de identiteit ("pixelspel") en het scheelt een telefoon 4 tot 9 keer pixels (iPhone 390 × 844 @3: 0,33 Mpx
in plaats van 2,96 Mpx). Regels: heel schalingsgetal, geen antialiasing, `NearestFilter` vergroten en `NearestMipmapLinear`
verkleinen, 16 texels/m. Tegen kruipen: **bovenstand orthografisch** (of fov ≤ 20°) met camera-snap per spelpixel en
terugschuiven van de rest in schermruimte (Holland); derde en eerste persoon perspectief en kruipen accepteren, beperkt door
texturen zonder hoogfrequent contrast. Geen schermruimteruis in shaders (zie 3.3). De HUD blijft scherp (DOM).

### 3.2 Lichtopzet per kwaliteitsniveau
| | laag | midden | hoog | ultra |
|---|---|---|---|---|
| zon + hemisfeer | 1 + 1 | 1 + 1 | 1 + 1 | 1 + 1 |
| hemelzicht en AO (vertex) | ja | ja | ja | ja |
| zonschaduw statisch | 1024², ±40 m, `Basic`, in cache | 2048², ±48 m, `Basic`, in cache | 2048², ±40 m, PCF `radius 0`, elk beeld | 2 cascades (CSM-addon): 0-30 m elk beeld, 30-160 m in cache |
| schaduw van bewegende dingen | blobvlak | blobvlak | in de kaart (< 30 m), blob verder | in de kaart |
| wolkschaduw (ruis, 1 opzoeking) | nee | ja | ja | ja |
| nachtkaart (gebakken lantaarns) | ja | ja | ja | ja |
| echte lichten, pool vanaf het laden | 1 spot | 1 spot + 2 punt | 1 spot + 4 punt | 1 spot + 6 punt |
| toon + randlicht | ja | ja | ja | ja |
| mist afstand + hoogte + zonkleur | ja | ja | ja | ja |
| tonemap + kleurcorrectie | in het materiaal, geen pass | post, LUT 16³ | post, LUT 32³ | post, LUT 32³ |
| contour | omgekeerde schil op mensen LOD0 | diepte, 4 buren | diepte | diepte |
| gloed | nee (ramen iets lichter) | 4 monsters | 8 | 8 |
| vignet | CSS-verloop boven het canvas | post | post | post |
| omgevingskaart | 32² | 64² | 64² | 128² |

"In cache" = `renderer.shadowMap.autoUpdate = false`, opnieuw tekenen alleen als het focus > 25% van het schaduwvlak is
verschoven of de zon > 0,5° is gedraaid. De zon draait in de 4-uursdag ±1° per 50 s, dus lopend is dat eens per 5-10 s; in een
auto boven 12 m/s op laag/midden alleen blobschaduw tot je stilstaat. Bewegende dingen hebben dan `castShadow = false`.
Meet de eerste update; kost die op een telefoon > 6 ms, dan zakt laag naar "geen kaart". Laag tekent direct naar het canvas
(één pass, `CustomToneMapping` met de LUT in `tonemapping_fragment`), het canvas is klein en CSS schaalt het (`pixelated`).

### 3.3 Schaduw
- `shadow.intensity = 0,85` (r166+): schaduw haalt 85% van de zon weg, nooit zwart. Schaduwtint komt uit de hemel (koel).
- Midden/laag `BasicShadowMap`: 1 monster, harde rand die past bij pixels, nul ruis. Hoog: `PCFShadowMap` met `shadow.radius = 0`
  zodat de 5 monsters samenvallen en de vergelijkingssampler alleen 2×2 filtert (controleren op r185; anders `Basic`).
- Schaduwcamera met vaste grootte, positie in lichtruimte afronden op `2·bereik/kaartgrootte`; `bias −0,0004`, `normalBias 0,035`.
- Blobschaduw: één `InstancedMesh` met een pixelrondje (4 ringen), dekking 0,45 overdag, × (1 − 0,5·bewolking), 0,25 's nachts.
- Alleen LOD0 werpt schaduw; bomen werpen met hun kruin (blad-materiaal met `alphaTest`), lantaarns en paaltjes niet op laag.

### 3.4 Materiaalregels
Eén gedeelde aanvulling `stadLicht` via `onBeforeCompile` op de Lambert-materialen (zelfde programma voor de hele stad):
```glsl
float nl = dot(N, L);
float zacht = clamp((nl + 0.2) / 1.2, 0.0, 1.0);          // omgewikkeld, geen harde terminator
float trap  = smoothstep(0.0, 0.12, nl);                    // de toon-lijn
float dif   = mix(zacht, trap, uToon) * schaduw * wolk;     // uToon: gevel 0,35, persoon 0,55, voertuig 0,45, grond 0
vec3 amb    = hemi(N) * aHemelzicht * aAO;                  // hemelzicht 0,35 (steeg) tot 1,0 (plein), gebakken
float rim   = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0) * (0.35 + 0.65 * max(N.y, 0.0)) * uRim;
licht = albedo * (dif * zonKleur + amb + nacht) + rim * uRimKleur;   // uRim alleen bij personen en voertuigen
```
1. **Randlicht alleen op personen en voertuigen**: platte gevels hebben één `n·v` per vlak, dan licht de hele muur op.
   `uRimKleur` = hemelkleur overdag, × (0,5 + 0,5·max(dot(−V,L),0)) bij tegenlicht, lampkleur of maan 's nachts.
2. **Albedoband**: lineair 0,03-0,80 (sRGB `#30` tot `#e6`). Wit kozijn `#e4ded0`, bijna-zwart `#2c3430`, nooit `#f2` of `#1e`.
3. **Texturen**: 3-5 tinten per materiaal uit een kleurladder (3.9), donker 5-10° naar blauw en +4-8% verzadiging, licht 6° naar
   geel en +10% waarde. Geen gerichte schaduw in de textuur (de zon draait), wel donkere voegen en vuil onderaan.
4. **Hoogteverloop** op gevels: × 0,85 op 0 m naar × 1,0 op 6 m (gebakken in AO): straten krijgen bodem, daken lucht.
5. **Glans** alleen op glas, lak, water en natte grond. **Emissie** alleen op ramen (2,2-2,6), lampkappen (4,0), neon (3,5),
   koplampen (5,0): boven 1 zodat de gloed ze pakt.
6. **Geen normal maps**: reliëf uit geometrie (dagkanten, lijsten) en de geschilderde textuur. Op 16 texels/m zie je ze niet en
   ze kosten een opzoeking.
7. Chunkformaat (§3.5): vertexkleur `Uint8 × 4`, met `a` = hemelzicht; AO zit in `rgb`. Raamfase in een eigen `Uint8`.

### 3.5 Nacht: lantaarns, ramen en bewegend licht
- **Lantaarns zijn gebakken.** Het bouwscript maakt per chunk een **nachtkaart** van 256² (2 texels/m, RGBA8, 256 kB): `rgb` =
  licht van lantaarns, etalages en neon in hun eigen kleur, val-af `1/(1+(r/3)²)` tot 9 m. De GPU houdt één **ringtextuur
  1024²** (4 MB, `RepeatWrapping`) waarin chunk (cx,cz) op plek (cx mod 4, cz mod 4) wordt geschreven; opzoeken met
  `uv = wereldXZ / 512`. Grond leest hem direct, gevels op `xz + N·0,5` met `exp(−max(y−0,5,0)/3)`, mensen en auto's één
  keer per vertex op hun voetpunt: wie onder een lamp loopt, licht op. Kwantiseren op 6 trappen met 4×4-Bayer op spelpixels
  (wereldvast, geen schermruis): pixelige lichtcirkels. Eén opzoeking, nul lichten.
- **Echte lichten alleen voor wat beweegt**: eigen koplampen (spot 30 m, 40°), sirenes, zaklamp, flitsen. Pool uit 3.2,
  allemaal aangemaakt vóór `compileAsync`, wisselen = positie en intensiteit, in- en uitfaden in 0,3 s. Koplampen van ander
  verkeer: additief lichtvlak op de weg (instanced).
- **Ramen**: aan per raam met eigen fase (0-20 spelminuten na zonhoogte < 4°), 35% tot 23:00, daarna 15%. Kleuren: 70% `#ffb45e`,
  20% `#ffd08a`, 10% tv-blauw `#9ab8ff` (op hoog flikkerend via fase). Kantoortorens Maashaven koel `#dfe9ff` tot 22:00 in
  rasterblokken, daarna 8%.
- **Spiegeling op water en natte straat**: per lamp aan het water een smal additief vlak (0,5 × 6 m) op het water, gericht naar de
  camera, golvend met de waternormaal; één draw call. Dat is het beeld van een gracht bij nacht.

### 3.6 Mist en diepte
`f = 1 − exp(−(ρ·d)²) · exp(−od·uMistK)`, met hoogtemist volgens Quilez:
```glsl
float od = uA * exp(-uB * cam.y) * (abs(ky) < 1e-3 ? T : (1.0 - exp(-uB * ky * T)) / (uB * ky));   // uB = 1/8 m
vec3 mistKleur = mix(uMistBlauw, uZonKleur, pow(max(dot(rd, uZon), 0.0), 8.0) * uZonGloed);
```
Rekenvoorbeeld overdag (ρ 0,0008, a 0,0012): grond op 300 m 30% mist, voet van de Dom op 1 km 70%, de top 40%: bakens blijven
zichtbaar en de bovenstand (camera op 40 m) blijft helder. Bakens krijgen `uMistK = 0,5`. `far` per ring: waar de grondmist 97%
is. Vervangt `fog_fragment` in alle wereldmaterialen (één chunk, `vWereldPos` als varying).

### 3.7 Tonemapping en kleurcorrectie
- **Khronos PBR Neutral** (three `NeutralToneMapping`, ±10 regels GLSL) in plaats van ACES: tinten blijven, alleen boven 0,76 wordt
  samengedrukt. Belichting per moment blijft (3.10).
- **De LUT wordt in JavaScript gebakken uit de parameters** (gain, lift, verzadiging, gesplitste tint, contrast, nachtblauw,
  stadsdeel): 16³ = 4.096 punten (±0,2 ms) of 32³ (±1,5 ms, in een worker), 2 keer per seconde of bij een weerwissel,
  upload 16 of 128 kB. De shader doet 2 opzoekingen. Een tekenaar kan bovendien een eigen LUT per stadsdeel tekenen
  (schermafbeelding met de neutrale strook graden in Krita of GIMP) die erbovenop komt.
```js
for (b,g,r of rooster) { c = [r,g,b]/(n-1);  c = c*gain + lift*(1-c);  l = luma(c);  c = mix(l, c, verz);
  c = mix(c*schaduwTint, c*lichtTint, smoothstep(.2,.75,l));  k = nacht*(1-smoothstep(.04,.3,l));
  c = mix(c, l*[.70,.85,1.25], .55*k);           // donker wordt blauw en grauw, lampen niet (Jensen)
  c = deelKleur(c, wegingPerStadsdeel);  c = (c-.5)*contrast + .5 }
```

### 3.8 Regen en natte straten
`nat` 0..1 uit `weer.fx()`: albedo × `lerp(1, f, nat)` met f klinker 0,70, asfalt 0,75, tegel 0,80, gevel 0,92 (alleen onderste
0,6 m); glans `40 → 90`, sterkte `0,6·nat`; omgevingskaart-fresnel op grond `0,02 + 0,98·(1−n·v)^5`; nachtkaart × (1 + 0,8·nat)
op grond. Plassen: ruis in wereldcoördinaten, drempel 0,62, **harde rand** (pixels), daar glans × 2 en de lampstreep uit 3.5;
op ultra kringen als geanimeerde ringtextuur. Opdrogen 10 spelminuten, plassen 20. Regen: 500/900/1.200/1.600 strepen per stand,
verzadiging −0,15, contrast −0,04, zon × 0,2, mist × 2, hemisfeer × 0,85.

### 3.9 Palet per stadsdeel (albedo, sRGB; ladder = schaduw, donker, basis, licht)
| materiaal | Grachtengordel (Amsterdam) | Domstad (Utrecht) | Maashaven (Rotterdam) |
|---|---|---|---|
| baksteen | `#6c1f1f #7d2e27 #8e4030 #9c553b` | `#863528 #9b4933 #b0603e #c27b4c` | wederopbouw `#5d2c27 #6b3a2f #7a4a38 #865b42` |
| tweede gevel | donker `#511a1a #5d2621 #6a3328 #754330`, pleister `#e4ded0` | oker `#956337 #ac7d44 #c49a52 #d8b862` | beton `#95918d #aca9a3 #c4c1ba #d8d6cd` |
| detail | grachtengroen `#203831 #264137 #2c4a3c #325140` | natuursteen `#8d837b #a39a8f #b9b1a3 #ccc6b5` | glas `#363f52 #404c5f #4a5a6c #546877`, staal `#5a5e64` |
| kozijn / deur | `#e4ded0` / `#2c4a3c`, `#2c3430` | crème `#e0d6bc` / ossenbloed `#5a1e1e` | wit `#dcdad2` / staalgrijs `#44464c` |
| dak | leien `#393b43 #42454d #4c5058 #545a61` | pannen `#7d271c #913a24 #a5502e #b66a3a` | bitumen `#3a3a3c`, zink `#8a9096` |
| straat | klinker `#5b3735 #6a4540 #78544a #846454` | klinker geel-grijs `#6a5648 #7b6855 #8c7a62 #9a8c6f` | asfalt `#2d2e32 #35363a #3c3e42 #424549`, fietspad `#8a3a32` |
| groen | iep `#2e5d23 #3d6b2b #4d7a34 #5f863e` | `#396929 #4a7932 #5d8a3c #719847` | `#325d30 #406b3a #4f7a44 #5f864e` (weinig) |
| water | `#14261f` (diep groenzwart) | `#1f3029` (groenbruin, werfschaduw) | Maas `#2a3a44`, haven `#26323a` |
| accent | neon Lichtkwartier `#ff4d8a #3ad1ff` | Dom-goud `#d9b45a`, terraslampjes | kraangeel `#bf8f2d #d9b23a #efd74a`, havenblauw `#2f5a7a`, containers `#a83a2a #2a5a8a #3a6a4a` |
| lantaarn (paal) / licht | `#1d3328` / 2700 K `#ffb86a` | `#2a2a2e` / 3000 K `#ffc98a` | `#5a5e64` / led 4000 K `#e8eeff`, haven natrium `#ff9a3c` |
| mist- en grading-tint | groengrijs, warmte +0,03, rood +6% verz. | warm stof, warmte +0,05, contrast −0,02 | blauwgrijs, warmte −0,05, blauw/geel +8% verz., contrast +0,04 |

Overgang 150 m via de zones uit `kaart.json`. Bij nacht herken je de delen aan de lampkleur: oranjewit, goudgeel, koelwit.

### 3.10 Licht en grading per dagdeel (speluren; lineair interpoleren)
| moment | zon kleur · sterkte · hoogte | hemel lucht/grond · sterkte | mist kleur · ρ · a | belichting | warmte · verz. · contrast | lampen · ramen · rand |
|---|---|---|---|---|---|---|
| nacht 00-04 | `#8fa6e8` · 0,30 · 35° (maan) | `#1e2c4e`/`#121219` · 0,45 | `#1a2440` · 0,0011 · 0,0012 | 1,6 | −0,10 · 0,88 · 1,10 | aan · 15% · 0,35 |
| ochtendschemer 05 | `#ffb48a` · 1,1 · 4° | `#6e80ad`/`#3a3030` · 0,6 | `#b8a0a4` · 0,0010 · 0,0030 | 1,3 | +0,02 · 1,00 · 1,04 | uit bij > 4° · 25% · 0,40 |
| ochtend 07-09 | `#fff2dc` · 2,6 · 22° | `#a9c4e4`/`#6a5b4c` · 1,05 | `#cfdbe4` · 0,0008 · 0,0018 | 1,0 | 0 · 1,04 · 1,04 | uit · 0 · 0,20 |
| middag 11-15 | `#fff0d8` · 3,0 · 40° | `#b4cdea`/`#6a5b4c` · 1,15 | `#d4e0e8` · 0,0007 · 0,0012 | 1,0 | 0 · 1,08 · 1,06 | uit · 0 · 0,20 |
| late middag 16-18 | `#ffe2b8` · 2,8 · 20° | `#a8bede`/`#6a5546` · 1,0 | `#dcd8d0` · 0,0008 · 0,0014 | 1,0 | +0,04 · 1,10 · 1,06 | uit · 0 · 0,25 |
| gouden uur 19-20 | `#ffad66` · 2,3 · 8° | `#8a9cc4`/`#5a4434` · 0,75 | `#f0b483` · 0,0010 · 0,0020, zongloed 0,8 | 1,1 | +0,10 · 1,12 · 1,08 | aan < 4° · 20% · 0,50 |
| blauwe uur 21-22 | `#ff8a6a` · 0,6 · 1° | `#34488a`/`#2a2430` · 0,55 | `#3e4a72` · 0,0010 · 0,0016 | 1,4 | −0,04 · 1,02 · 1,08 | aan · 40% · 0,40 |

Schaduw- en lichttint, lift en gain: zoals §5.6 van het concept. Nachtblauw (3.7) alleen bij nacht en blauwe uur (`nacht` 1 en 0,6).
Hollands licht is vaak diffuus: bij bewolkt zon × 0,35 en hemisfeer × 1,15, wolkschaduw aan, schaduwintensiteit 0,6.

## 4. Wat eruit kan en wat moet blijven
**Eruit**: dither naar 72 niveaus, AO uit diepte (24 monsters) en gloed met 24 monsters in de post (`stad-game.js:107-148`);
lichtplas-plaatjes (`stad-gfx.js:441-446`); lineaire mist; `BasicShadowMap` over de hele stadsmesh elk beeld; `castShadow` op
elke auto en elk deel van de speler (`stad-cars.js:35`, `stad-avatar.js:12`); lichten die verschijnen en verdwijnen; ACES;
"schaduw om het andere beeld"; 8 echte lantaarnlichten op desktop.
**Blijven**: één zon en hemisfeer, de pixelresolutie met heel getal, `Nearest`-texturen, contour uit diepte, gesplitste tint en
blauwe lift (nu in de LUT), warme ramen met HDR-gloed, de omgevingskaart per speluur, weerlogica en vermenigvuldigers uit
`stad-sfeer.js:19-98`, vertex-AO, de doorkijk-dither, de speltijd uit `stad-game.js:32-46`.

## 5. Vijf beslispunten
1. **Pixelstijl houden, bovenstand orthografisch met snap.** Advies: ja. Risico als we het niet doen: zonder lage resolutie 4 tot
   9 keer zoveel pixels op een telefoon en het spel verliest zijn gezicht; zonder snap kruipt de bovenstand bij elke stap.
2. **Statische schaduwkaart in cache plus blobschaduw op laag en midden.** Advies: ja. Risico: telefoons krijgen geen
   gebouwschaduw (laag in het concept) of een schaduwpas per beeld die de GPU-tijd opeet.
3. **Lantaarns gebakken in een nachtkaart, echte lichten alleen als vaste pool voor wat beweegt.** Advies: ja. Risico: hapering bij
   zonsondergang en bij instappen door hercompilatie, en nachten waarin de straat donker blijft (`shots/5`).
4. **Neutral-tonemapping met een LUT die in JavaScript wordt gebakken uit de tabellen 3.9 en 3.10.** Advies: ja. Risico:
   baksteen verkleurt onder ACES, de drie stadsdelen zijn niet uit elkaar te houden en niemand kan de kleur bijsturen zonder
   shadercode.
5. **Hoogtemist met zonkleur, bakens met halve mist.** Advies: ja. Risico: de Dom en de kranen verdwijnen boven 700 m en spelers
   verliezen hun oriëntatie, of de mist moet zo dun dat de diepte en het "Hollandse" vocht weg zijn.
