# Bespreking 04 · Stad-engine

Voorzitter van de bespreekronde stad-engine. Gelezen: `BRIEF.md`, `00-koers.md`, `LEESMIJ-ontwerpers.md`, concept
`04-stad-engine.md` (v1), de proef in `proef-stad/` (code en alle zes beelden), de tien adviezen in
`specialisten/04-stad-engine/`, ontwerp `05-stad-wereld.md` (kaart, verbindingen, snelheden, raakvlakken) en de adviezen
05/01 leveldesign, 05/03 Rotterdam en 05/04 Utrecht.

Afkortingen: **C** = concept v1. **A01** three.js-prestaties, **A02** chunks en LOD, **A03** licht en kleur, **A04** gebouwen,
**A05** wegen en water, **A06** personages, **A07** voertuigen en verkeer, **A08** camera en besturing, **A09** botsingen en
navigatie, **A10** telefoons en WebGL. **W** = ontwerp 05, **L** = advies 05/01 leveldesign, **R** = 05/03 Rotterdam,
**U** = 05/04 Utrecht.

Vast besluit van de groepseigenaar, niet besproken: kaart **2048 × 1536 m, 16 × 12 chunks van 128 m**, L-indeling volgens L
§3.1 (Amsterdams deel noordwest, Utrechts deel noordoost, Rotterdams deel zuid). De pixelstijl blijft.

Alle besluiten zijn verwerkt in `04-stad-engine.md` versie 2. De getallen hieronder zijn de getallen van v2.

## 0. Samenvatting van de besluiten

| # | Onderwerp | Besluit |
|---|---|---|
| 1 | Draw calls | Gebouwen, water en voertuigen als **BatchedMesh per programma** voor de hele geladen wereld, onderdeel = vak van 64 m per LOD. **Basisroute zonder `WEBGL_multi_draw`** (Firefox): de worker voegt samen per chunk (LOD0) en per 2 × 2 chunks (LOD1); die route wordt eerst gebouwd. Props één `InstancedMesh` per vorm voor de hele wereld. |
| 2 | Chunkformaat | Drie bestanden per plek (`n` dichtbij, `m` midden, `v` ver per 512 m) plus `a` (nav en botsing) los, elk met hysterese. Gzip in de bouw, `DecompressionStream` in de worker, bouwhash in het pad. Posities `Int16` genormaliseerd vanuit het vakmidden, schaal 160 m (stap 4,9 mm). **Panden als recept van 32 bytes**, de worker bouwt ze. |
| 3 | Hoogte en vloeren | Eén vorm: **gestapelde vloeren (spans) uit A09**, hoogte uit vlakken (elk bereik), `plafond` per span. Vervangt de `Uint8`-hoogte van C, de dunne tweede laag van A05 en die van U. |
| 4 | Shaders | **Geen enkele programmawissel tijdens het spelen.** Vaste lichtpool vanaf het laden (1 spot + 3 punt, op elke stand), zonschaduw op elke stand (`BasicShadowMap`), nabewerking op elke stand. Alleen ultra (cascades) en "schaduw uit" wisselen programma's, en alleen via het pauzemenu achter een laadscherm. Toets: `renderer.info.programs` gelijk na 10 min spelen. |
| 5 | Licht | Lantaarns **gebakken in een nachtkaart** (A03), echte lichten alleen voor wat beweegt. **Khronos Neutral** in plaats van ACES, kleurcorrectie als **LUT die JavaScript bakt**. Hoogtemist met zonkleur, bakens met **0,3 × de mist**. |
| 6 | Ramen en gevels | Raam **≤ 30 driehoeken**, detail onder 2 texels in de textuur. Twee gebouwmaterialen (opaak met tegels en trimsheet, glas). LOD1 = doos met cellen uit de trimsheet. Schaduw van gebouwen via die LOD1-doos. |
| 7 | Wegen | **Expliciete knopen** met `niveau`; één wegengraaf (knopen + vakken in `kaart.json`) voor wegdek, verkeer, GPS, politie en minikaart; stroken en looplijnen afgeleid. Voorrang met reserveringen (A07). |
| 8 | Personages | Low-poly met skelet van 15 botten, twee gewichten op de gewrichten, **één botTextuur** voor alle figuren, persoonstextuur 256². LOD0 ≤ 2.000 driehoeken. |
| 9 | Voertuigen | Maten en rijmodel "koers volgt neus" uit A07; profiel met wielkasten en intrekkende ruiten; instappen 0,8 s. |
| 10 | Camera en invoer | A08 volledig: beeldhoek **horizontaal** (Hor+ met plafond), overgang mengt instellingen rond het draaipunt (0,60 / 0,30 s), **bovenstand standaard op een staande telefoon**, kijken per beeld, knoppen per stap met tijdstempel, `e.code`. |
| 11 | Botsen en routes | A09: vloer-raster plus eenzijdige lijnen, routes via een wachtrij met **0,5 ms per beeld**, nav + botsen **≤ 1,3 ms** normaal en **≤ 2,2 ms** bij 5 sterren. |
| 12 | Pixelschaal en regelaar | **Gebroken schaal op dpr ≥ 2** (telefoons), geheel getal op desktop; regelaar met werktijd, fence en blokkades (A10). |
| 13 | Snelheden | Lopen **2,0**, rennen **5,5**, sprinten **7,5**, fiets 7, scooter 12, auto stad gemiddeld 11, Ring 25 m/s. |
| 14 | Oudste toestellen | Voorstel iPhone XR / Android 2020 met 4 GB; naar de groepseigenaar (zie de lijst onderaan). |

---

## 1. Draw calls: BatchedMesh per materiaal of samenvoegen per chunk

**C (§11.2):** per chunk per materiaal een samengevoegde mesh per LOD, ±7 calls per chunk op LOD0, props `InstancedMesh` per
soort per chunk.

| Specialist | Goed | Fout of kan beter | Eruit / blijven |
|---|---|---|---|
| A01 | samenvoegen per materiaal | calls schalen met chunks: 9 chunks × (7 + 14) ≈ 190 calls; LOD0 per ring is onbetaalbaar | BatchedMesh per programma voor de hele wereld, cellen van 32 m; Firefox-route met samenvoegen in de worker |
| A02 | vooraf bouwen, 128 m | | **mesh per vak van 64 m** bij de lancering, BatchedMesh pas na meten op een iPhone ("zonder multi_draw worden het toch losse calls") |
| A04 | | 5 gebouwmaterialen = ±5 calls per chunk per LOD | 2 materialen; samenvoegen per chunk per materiaal; BatchedMesh als plan B |
| A05 | | één watervlak per waterlichaam per chunk | één watermesh per chunk |
| A06 | | LOD1 per lichaamsdeel = 12 calls | 1 + 1 call voor de hele groep |
| A07 | | `InstancedMesh` per voertuigsoort = tot 48 calls | **één BatchedMesh voor alle voertuigen** |
| A10 | | | geen voorkeur; wel GL-draws meten |

**Tegenspraak.** A01: *calls moeten schalen met materialen en vormen, niet met chunks; met BatchedMesh telt r185 een hele
batch als één call, ook in de schaduwpas* (nagekeken in de vendor). A02: *zonder `WEBGL_multi_draw` (Firefox, 1,6%) tekent
three.js elk onderdeel apart; eerst iets bouwen dat overal werkt.*

**Voorstel en reden.** Beide hebben gelijk, en ze sluiten elkaar niet uit: de gegevens zijn in beide routes dezelfde
onderdelen (vak × LOD × programma). Daarom:
- **Basisroute** (gebouwd in mijlpaal 2, gebruikt zonder multi_draw): de worker voegt LOD0-vakken samen per chunk en LOD1 per
  2 × 2 chunks; ±9 + 8 onderdelen per programma, ±40 GL-draws voor gebouwen en water.
- **Snelle route** (mijlpaal 2 erbovenop, gekozen met `renderer.extensions.has('WEBGL_multi_draw')`): één BatchedMesh per
  programma (opaak, glas, water) met slots in drie maten. Onderdeel = **vak van 64 m** (A02), niet 32 m (A01): een kwart van het
  aantal onderdelen, en de vakken bestaan al in het bestandsformaat. Culling per onderdeel blijft fijn genoeg.
- Props: één `InstancedMesh` per vorm voor alle geladen chunks, in een set `nabij` en `ver`, op 4 Hz bijgevuld (A01 en A02 zijn
  het hierover eens).
- Voertuigen: één BatchedMesh (A07), wielen één `InstancedMesh`; basisroute: `InstancedMesh` per soort en LOD.

Waarom niet alleen per chunk zoals C: dan kost de midden-ring alleen al 40-60 calls. Waarom niet alleen BatchedMesh: dan is
Firefox de pineut en hangen we aan een `Int16`-overname door BatchedMesh die nog niet bewezen is (A01 §3.3).

## 2. Chunkformaat

**C (§3.5):** één `.sch` per chunk met LOD0-2, nav, botsing; posities `Int16` × 4 mm vanaf de chunkhoek, terugschalen in de
vertexshader; max 45 panden per chunk; 350/900 kB gzip.

| Specialist | Oordeel |
|---|---|
| A01 | `Int16` × 4 mm reikt ±131 m; terugschalen in de shader breekt culling, schaduw en raycast. Stap 5 mm, schaal in de instancematrix. |
| A02 | Zelfde fout gevonden (bollen 250 × te groot). **Drie bestanden** `n`/`m`/`v` met hysterese; genormaliseerd met `mesh.scale = 160`; gzip zelf doen want `compression()` slaat binaire bestanden over (`server.js:13`); versie in het pad. "Max 45 panden" vervangen door byte- en driehoekbudgetten. |
| A04 | 900 kB per chunk is 5-8 MB bij de start; **panden als recept van ±32 bytes**, de worker draait de grammatica. Kant-en-klare geometrie alleen voor bakens en unieke gebouwen. |
| A09 | Nav als **apart bestand**, een ring verder geladen dan het beeld (5 × 5, ±6,5 MB). |
| A10 | Na upload de `TypedArray`'s loslaten; alles op de GPU moet opnieuw te maken zijn uit een URL. |

**Bereik van Int16.** Iedereen eens dat C fout is. A01 (schaal in de matrix, niet genormaliseerd) en A02 (genormaliseerd,
`mesh.scale = 160`) zijn wiskundig hetzelfde. **Besluit**: genormaliseerd, oorsprong vakmidden op y = 0, schaal 160 m
(bereik ±160 m, stap 4,9 mm). Hoger dan 160 m komt niet voor (hoogste baken 140 m) en bakens staan als `Float32` in
`bakens.bin`. In mijlpaal 2 controleren dat BatchedMesh `Int16` overneemt; zo niet, `Float32` (+40% geometrie, past).

**Eén of meer bestanden.** Geen tegenspraak meer zodra je A02 en A09 samenlegt: **`n`, `m`, `v` en `a`** (nav en botsing).
Laadstralen in v2 §3.5: `n` < 96 m laden, > 176 m weg; `a` < 224 m, > 288 m; `m` < 352 m, > 448 m; `v` en bakens altijd.

**Compressie.** A02 volledig: gzip in `bouw.js`, `DecompressionStream('gzip')` in de worker, pad `chunks/<bouwhash>/n/c_07_04.bin`.

**Recept of kant-en-klaar.** A04 (recept, worker bouwt) tegenover A02 (muurvlak samengevoegd, gevelmodules als instances,
"LOD is modules aan of uit") en C (kant-en-klaar).
- Sterkste argument A04: een dichte chunk wordt ±5 kB aan gebouwen in plaats van 0,5-1 MB; de koude start op 4G haalt
  anders de 5 s niet.
- Sterkste argument A02: een module als instance is 12 bytes en de LOD-wissel kan geen silhouet laten verspringen.
- **Besluit: recept** (A04). Met ramen van ≤ 30 driehoeken (zie §6) is LOD0 als samengevoegde geometrie goedkoop genoeg (proef:
  de hele straat van 160 m nu 100 k in plaats van 228 k), en modules als instances kosten per soort een call en per instance
  een kleur- en lichtkanaal. **Voorwaarde**: worker ≤ 15 ms p95 per chunk op telefoon × 4 CPU in mijlpaal 2. Haalt hij dat
  niet, dan levert het bouwscript dezelfde geometrie kant-en-klaar in `n` (zelfde `bouw/gevel.js`, in Node) en blijft de rest gelijk.

## 3. Hoogte en vloeren

**C (§3.5):** nav-raster 0,5 m, één `Uint8` vloerhoogte per cel (5 cm vanaf −6 m), "twee hoogtes" beloofd in §5.9.

| Voorstel | Gegevensvorm | Sterkste argument |
|---|---|---|
| A05 | vloerhoogte `Int16` in cm plus een dunne tweede laag `[cel, hoogte, bits]` | ±2 kB per chunk, auto's volgen `y` van het wegvak en hebben de laag niet nodig |
| U | tweede laag alleen onder bruggen en bij kelderingangen; kelders zijn binnenruimtes | minste werk; de werf hoeft niet bij elke brug te stoppen |
| A09 | gestapelde vloeren per cel (laagste in de basis, extra spans gesorteerd), hoogte uit vlakken `h = a + bx·x + bz·z`, plus `plafond` en `ruimte` per span | dekt alles: brugboog vloeiend, tunnel op −12 m, tuibrugdek op +10 m, boot onder brug (`plafond` ≥ boothoogte), werfkelder onder straat; camera en zicht gebruiken het plafond |

Iedereen is het eens dat C fout is (bereik −6 tot +6,75 m, één laag). **Besluit: de vorm van A09**, met de cellijst `extra`
die A05 en U voorstellen als dunne tweede laag; dat is in A09 al zo. Reden: één vorm voor drie problemen (werf, brug met
boot, tunnel) in plaats van drie uitzonderingen, en de spans geven ook de doorvaarthoogte die A05 en W §1.3 per brug vragen.
Kelders: 1 op 6 is een doorgang (span met plafond 2,8 m, U §3.3), de rest een deur naar een binnenruimte of dicht.

## 4. Geen shaderwissel tijdens het spelen

**C:** lampen 2/4/8 per stand, schaduw "elk 2e beeld" op midden, laag zonder zonschaduw; kwaliteit wisselt zichzelf;
`compileAsync` voorkomt haperen. De proef maakte de lantaarnlichten pas 's nachts aan.

| Specialist | Oordeel |
|---|---|
| A01 | Lichtaantal, schaduw aan/uit en elke `define` zitten in de programmasleutel. Vaste pool, schaduw alleen via het pauzemenu. Toets `programs ≤ 12`. |
| A03 | Pool vanaf het laden: laag 1 spot, midden + 2 punt, hoog + 4, ultra + 6. Laag tekent zonder nabewerking (tonemapping in het materiaal). |
| A10 | `KHR_parallel_shader_compile` bestaat op Android vrijwel niet en Safari linkt toch blokkerend: `compileAsync` helpt op telefoons niet. Alleen laag ↔ midden mag programma's raken, vooraf gecompileerd. |

**Tegenspraak.** A03 wil per stand een ander aantal lampen en op laag geen nabewerking; A10 staat daarom één wissel toe
(laag ↔ midden). A01 wil geen enkele.

**Besluit:** geen enkele, door alles wat per stand verschilt een **uniform of een aantal instances** te maken:
- Lichtpool op **elke stand gelijk**: 1 spot (eigen koplampen) + 3 punt (zaklamp, sirene, flits), overdag en ongebruikt
  sterkte 0. Lantaarns zijn gebakken (§5), dus meer echte lichten zijn niet nodig.
- **Zonschaduw op elke stand**, `BasicShadowMap` (één monster, harde pixelrand, geen ruis: A03 §3.3), op laag en midden **in
  cache** (opnieuw tekenen als het focus > 25% van de schaduwdoos verschoof of de zon > 0,5° draaide).
- **Nabewerking op elke stand**; gloed op laag via sterkte 0. Kost op 330 spelpixels één volle-schermpas van ±0,2 Mpx.
- Alleen **ultra** (twee cascades) en **"schaduw uit"** (noodval als de eerste schaduwupdate op een telefoon > 6 ms kost)
  zijn andere programma's; die gaan via het pauzemenu achter een laadscherm, of bij de start.

**Gemeten in de proef** (zie §19): dag laden en naar nacht wisselen geeft **18 → 18 programma's**, het beeld na de wissel 1 ms.
De oude manier (lampen pas 's nachts aanmaken) geeft **18 → 28 programma's en 78 ms** voor dat ene beeld, op een desktop-CPU
met SwiftShader; op een telefoon is dat erger (A10).

## 5. Licht

**C (§5.4-5.7):** lantaarnpoelen als additief vlak plus 4/8 echte lichten, ACES, kleurcorrectie als formule, `FogExp2`.

| Punt | C | A01 | A03 | L / U / R | Besluit |
|---|---|---|---|---|---|
| lantaarns | vlak + echte lichten | vaste pool | **nachtkaart** per chunk 256² (2 texels/m) in een ringtextuur 1024², één opzoeking; licht ook gevels en mensen; 6 trappen, Bayer op het wereldraster | U: Domstad `#ffaa55`; R: led koel, haven natrium | **nachtkaart** (A03). Het additieve vlak van de proef is de goedkope voorloper en blijft voor de spiegeling op het water. |
| tonemapping | ACES | | **Khronos Neutral** (ACES trekt baksteen naar oranje, gouden uur wordt één waas, `shots/4`) | | Neutral |
| kleurcorrectie | formule in de post | | **LUT gebakken in JS** uit de tabellen, 16³ midden, 32³ hoog; tekenaar kan per stadsdeel een LUT erbovenop leggen | | LUT; op laag ook (zie §4), 16³ |
| mist | `FogExp2`, far = mistgrens | A02: far vast, 1.600 m | analytische hoogtemist met zonkleur | L: bakens 0,3 × mist; U: 0,2; A03: 0,5 | hoogtemist A03; **bakens 0,3** (L: Maastoren op 1 km overdag 46% mist, silhouet leesbaar); `far` 1.600 m |
| nacht | lampen 22 cd, te donker (`shots/5`) | | lift blauw, LUT verschuift donker naar blauw-grauw, lampen warm | R: rode obstakellichten | A03 |
| stadsdeeltint | ±2% | | onzichtbaar; herkenning uit albedo, lampkleur, mist en LUT samen, overgang 150 m via zones | | A03 |
| albedo | `#f2efe6` kozijn | | band lineair 0,03-0,80 (kozijn `#e4ded0`, bijna-zwart `#2c3430`) | R: wederopbouw lichtgeel `#cdb98a` | A03 + R |

Bakenmist: A03 zegt 0,5, U 0,2, L 0,3. **0,3**: bij 0,5 is de Maastoren op 1 km overdag nog maar een vlek, bij 0,2 ogen bakens
geplakt op de lucht (geen diepte). Lampen op bakens hooguit 50% mist (L).

## 6. Ramen en gevels

**C (§5.9, §11.3):** modules met dagkant, kozijn, roeden; 300-1.500 driehoeken per pand; LOD1 "gevel in de atlas" per pand.

| Specialist | Oordeel |
|---|---|
| A04 | `raam()` uit de proef is ±140 driehoeken (kisten met zes vlakken voor elk latje). Regel: geometrie alleen als iets ≥ 12 cm uitsteekt of ≥ 2 texels breed is. **Raam ≤ 30**. LOD1 per pand in een atlas past niet (duizenden panden). Gevelcode per stadsdeel verdubbelt de grammatica: één `gevel.js`, stijlen in `stijlen.json`. Maten in hele texels (deur 1,00 × 2,125). |
| A01 | Zelfde conclusie via de pixelmaat: dagkant 0,16 m valt op ±58 m onder één pixel, dus LOD0 → LOD1 rond 60-70 m zonder ditherovergang. |
| R | Vier vaste torenstijlen en de wederopbouwstijlen als eis; wederopbouw lichtgeel. |
| U | Domtoren: twee vierkante blokken plus **achtkantige open lantaarn**, niet drie vierkante geledingen. |

Geen tegenspraak. **Besluit**: A04 §3.3 als plafond per module, raam ≤ 30, twee gebouwmaterialen (`opaak`: tegels in een
`DataArrayTexture` + trimsheet; `glas`), raam aan of uit via een raamzaad in de vertex en een drempel per speluur (`glasAan`
vervalt), LOD1 = doos met cellen uit de trimsheet, schaduw via die LOD1-doos, dagkantschaduw gebakken.

**LOD-overgang.** C wil dither (0,3 s), A01 wil geen dither (de wissel valt binnen één pixel, dither zet `discard` in alle
gebouwshaders: late dieptetest op tegel-GPU's), A02 houdt de dither. **Besluit: geen dither** voor gebouwen; afstand uit de
pixelmaat + 10% (A01 §3.4). Bomen en mensen mogen kort ditheren: dat zijn kleine aantallen pixels.

**Proef:** `raam()` is nu **26 driehoeken** (dagkant 3 vlakken, kozijnring en tussendorpel als voorvlak, twee glasvlakken met
de roeden in een textuur met mipmaps, lekdorpel 2 vlakken, strek 1 vlak). De hele straat ging van **228 k naar 100 k**
driehoeken. In `shots/2-derde-dag.png` is het verschil met het oude beeld nauwelijks te zien; op afstand flikkeren de roeden
niet meer.

## 7. Wegen als graaf

**C (§3.2-3.3, §7.3):** wegen als lijnen met profiel, kruisingen "ontstaan vanzelf" binnen 0,5 m; IDM; voorrang van rechts.

| Specialist | Oordeel |
|---|---|
| A05 | Impliciete kruisingen breken op viaducten, bruggen en tunnels. **Expliciete knopen** (`gelijk`, `voorrang`, `rotonde`, `licht`, `ruit`) met `niveau`; kruisvlak volgens A/B Street; markering als geometrie (min. 2 texels); borden automatisch; **één graaf** voor alles. Boulevard **38 m**. |
| A07 | Bewegingen per kruising met `conflict` en `wacht`; voorrang via **reserveringen**; stoplichten uit de spelklok; tramvoorrang; geel volgens CROW; fietspadgraaf. |
| A09 | Abstracte graaf van portalen voor routes te voet over het raster (HPA*), stoepgraaf voor voorbijgangers. |
| L | Ring verhoogd tussen x 0 en 1180, onderdoorgang om de 160 m. |

**Eén graaf of meer.** A05 wil één graaf voor verkeer, routes en kaart; A09 voegt een portalengraaf toe. Geen echte
tegenspraak: de **wegengraaf** (knopen + vakken, ±60 kB) is de enige bron voor wegdek, rijstroken, kruisingen, looplijnen
(stoepmiddens, verbonden over zebra's), GPS, politieauto's en minikaart. De **portalengraaf** van A09 is geen tweede waarheid
over wegen maar een index op het vloer-raster voor wie niet over de weg gaat (agenten te voet door een steeg, missiefiguren).
**Besluit** zo vastgelegd.

Boulevard: A05 38 m, R en C 39 m, W 30 m. **38 m** (A05 telt de stroken op; R noemt 39 zonder opbouw). Werfprofiel: zie §20.

## 8. Personages

**C (§6):** blokjesfiguur (`Vox`), "15 botten" (tabel noemt er 17), starre skinning, LOD0 ±1.400, LOD1 instanced per lichaamsdeel.

**A06:** low-poly met skelet (afgeschuinde blokken, lofts in code), 15 botten met kloppende lijst, **twee gewichten alleen op
gewrichtsringen** (starre skinning scheurt altijd bij knie en elleboog), gezicht en kleding in een **persoonstextuur 256²**
(patronen en 415 varianten zichtbaar), **één botTextuur** (RGBA16F) waaruit LOD1 en LOD2 lezen, LOD0 mengt op de CPU.
LOD0 ≤ 2.000 (06 telde ±14.400 als voxels), LOD1 ≤ 450, LOD2 ≤ 90. Eerste-persoonshanden met eigen camera. Animaties uit een
generator plus Quaternius (CC0), geen Mixamo. 40 unieke voorbijgangers (telefoon 24).

A01 noemt "mensen LOD0 4/8/12/12", A06 "telefoon 4, desktop 12". **Besluit**: A06 volledig; LOD0 per stand 3 / 4 / 8 / 12.
Ontwerp 06 moet zijn LOD0-getal en botlijst aanpassen (zie raakvlakken in v2).

## 9. Voertuigen

**C (§7):** profiel geëxtrudeerd; bestelbus 5,3 × 2,0 × 2,3; tram 3 bakken; 0-50 in 4,5 s; handrem = achtergrip × 0,35;
instappen 1,2 s.

**A07:** bestelbus **5,05 × 2,03 × 1,97**, tram **vijf bakken** 30 m; profiel van ±16 punten met **wielkasten** en een kas die
0,06-0,16 m intrekt; één BatchedMesh; rijmodel **"koers volgt neus"** (kinematisch, begrensde dwarsversnelling, slippen via
een trage rijrichting met handrem); hatchback **0-50 in 2,4 s**; instappen **0,8 s**; uitrollen 0,6 m/s² in plaats van 65% per
seconde; rijhulp op telefoon. A09: substappen vanaf 0,4 m per stap. R: tram 31,5 m.

Geen tegenspraak met andere specialisten. **Besluit**: A07 volledig. Tram: 30 m (A07, vijf bakken; R noemt de Rotterdamse
maat, het verschil is niet te zien).

## 10. Camera en invoer

**C (§8):** beeldhoek verticaal per oriëntatie (derde 55/62°, eerste 70/78°), overgang 0,45 s langs een boog, standaard derde
persoon op telefoon, Q/E draaien, invoer één keer per stap gelezen.

| Specialist | Oordeel |
|---|---|
| A08 | Staand derde 62° verticaal = **27-31° horizontaal**: een kijkgat. Liggend eerste 70° = 113° horizontaal. **Hor+** met plafond. Overgang = **menging van instellingen** rond het draaipunt, afstand logaritmisch, bolbotsing ook tijdens de overgang. Boven ↔ derde 0,60 s, derde ↔ eerste 0,30 s. **Staande telefoon: bovenstand standaard.** E dubbel toegewezen (Q/E draaien en E actie). Kijken per beeld, knoppen per stap met tijdstempel. Invoer tot beeld ≤ 1 beeld + render. |
| A03 | Bovenstand **orthografisch** (of fov ≤ 20°) met snap per spelpixel tegen kruipen. |
| L | Bovencamera ziet geen horizon: minikaart toont de drie grote bakens altijd als kompas. |
| A10 | 30 fps vast op telefoons; 120 Hz-schermen. |

**Tegenspraak** (A03 en A08) over de bovenstand. A03: *zonder snap kruipt elke pixelrand bij elke stap; orthografisch is de
enige stabiele vorm.* A08: *de overgang moet een menging van beeldhoek en afstand zijn; orthografisch naar perspectief mengt
niet, en de 52° schuin van boven met 34° beeldhoek laat gevels zien.*
**Besluit**: perspectief met 34° verticaal (A08), **plus snap van de camerapositie op het spelpixelraster** in de bovenstand als
er geen overgang loopt (A03, deel dat wel kan). Met 34° is het kruipen klein; meten in mijlpaal 1 met een schermafbeelding-diff
bij langzaam lopen. Valt het tegen, dan in de bovenstand 20° en afstand × 1,7 (A03); de overgang blijft dan werken.

Rest van A08 zonder wijziging overgenomen (getallen in v2 §8).

## 11. Botsingen en routes binnen een vast budget

**C:** `nav.route` synchroon over het 0,5 m-raster; botsing als cirkel/obb/straal; geen budget.

**A09:** drie lagen (vloer-raster met spans, eenzijdige lijnen/cirkels/dozen met hoogteband in emmers van 4 m, ruimtelijke
hash voor wat beweegt); bewegen met substappen; nooit vast (laatste goede plek, BFS naar vrije cel); routes: stoepgraaf,
HPA*, stroomveld voor agenten te voet, rijstroken-A* met noodrijden voor politieauto's; **wachtrij 0,5 ms per beeld**; A* stopt
na 6.000 uitbreidingen; budget **≤ 1,3 ms** normaal, **≤ 2,2 ms** bij 5 sterren, gemeten met een rekentest in Node.
Geen vallen of zwemmen bij de lancering. A05 wil wel zwemmen (1,0 m/s, eruit via trap) en "auto in het water = weg".

**Tegenspraak** A05 en A09 over in het water vallen. A09: *verdrinken, bergen, camera onder water en een nieuwe manier van
vastzitten, vlak voor de lancering.* A05: *een stad met 25 m grachten waar je nergens in kunt, voelt als een decor.*
**Besluit**: A09. Kades, werfranden en relingen zijn harde randen. Na de lancering eventueel "in het water = op de kade
wakker worden met schade". De sluiproutes over water lopen via sloep en watertaxi (R).

## 12. Pixelschaal en de kwaliteitsregelaar op telefoons

**C (§5.1, §11.4):** geheel getal `k` met `ceil` op aanraakschermen; doel per stand 360/420/450/540; omlaag in stappen van 6%;
"onder 60% van het budget 10 s → omhoog".

**A10:** met een geheel `k` krijgt een Galaxy A52 op laag 270 spelpixels en op midden en hoog allebei 360; een iPhone 11 krijgt
meer dan een iPhone 15; stappen van 6% kunnen niet. **Gebroken schaal op dpr ≥ 2** (het verschil tussen 3 en 4 schermpixels
per spelpixel is < 0,1 mm), ladder **300 · 330 · 360 · 390 · 420**. De regelaar van C ziet met een plafond van 30 fps nooit ruimte
(beeldtijd altijd 33 ms): meet **werktijd**, **gemiste beelden** en een **fence** (`gpuVrij`), met blokkades die verdubbelen en
"onthoud de stabiele stand". Rendertarget één keer op de grootste hoogte (Safari-balk). A01: canvas hooguit één keer per 5 s van
maat (iOS-lek). A03: heel getal is de identiteit.

**Tegenspraak** A03 (heel getal, geen ongelijke pixels) en A10 (gebroken op telefoons). A01 kiest al voor A10: op dpr ≥ 2 zie
je geen ongelijke pixels. **Besluit**: A10. Desktop (dpr < 2) blijft heel getal.

## 13. Oudste toestellen

C vraagt de eigenaar "iPhone 8 / Android 2019 op laag". A10: **iPhone XR/XS en Android 2020-middenklasse met ≥ 4 GB** ondersteund
op laag; iPhone X en 3 GB-toestellen zonder garantie; iPhone 8 niet (2 GB: geheugen, niet snelheid, beslist; crashes zijn niet
met kwaliteit op te lossen). Herkenning met `failIfMajorPerformanceCaveat`, GPU-naam, `deviceMemory`, plus "wat dit toestel
de vorige keer stabiel haalde". **Voorstel**: A10. Blijft een vraag voor de eigenaar (lijst onderaan).

## 14. Budgetten: één tabel

C, A01, A06, A07 en A10 geven elk andere getallen. Afgestemd (v2 §11.1):

| | laag (telefoon) | midden (telefoon) | hoog (telefoon hoog, laptop) | ultra (losse GPU) | bron |
|---|---|---|---|---|---|
| spelpixels korte kant | 330 (300-360) | 390 (330-420) | 420 telefoon, 450 desktop | 540 | A10, C |
| fps | 30 | 30 | 30 telefoon, 60 desktop | 60 | A10 |
| calls totaal (multi_draw = 1) | 60 | 95 | 125 | 180 | A01 |
| GL-draws zonder multi_draw | 120 | 160 | 220 | 320 | A01 |
| driehoeken hoofdpas / schaduw | 110 k / 30 k | 170 k / 45 k | 330 k / 90 k | 600 k / 180 k | A01 (laag met cache-schaduw) |
| CPU per beeld, warm | 10 ms | 8 ms | 6 ms | 6 ms | C, A10 |
| GPU-geheugen (eigen telling) | 80 MB | 110 MB | 200 MB | 300 MB | tussen A01 (90) en A10 (150) |
| JS-heap | 90 MB | 110 MB | 160 MB | 200 MB | A01, A10 |
| programma's | ≤ 24, gelijk op alle standen behalve ultra | | | | A01, proef |
| mensen LOD0 / getekend | 3 / 30 | 4 / 50 | 8 / 80 | 12 / 140 | A06, A10 |
| rijdende auto's / fietsers + scooters | 12 / 15 | 22 / 30 | 35 / 45 | 45 / 70 | A07, A10 |

GPU 110 MB op midden: A02 rekende 90-110 MB, A01 haalt ±70, A10 zet 150 als plafond. 110 laat 40% marge onder de 150 en
dwingt atlassen per stadsdeel weg (A01: één array van 1,4 MB plus trimsheets).

## 15. Getallen die verschilden

| Wat | Was | Besluit | Reden |
|---|---|---|---|
| lopen / rennen / sprinten | C 2,0 / 5,5 / 7,5; W 2,2 / 6,0; A08 2,2 / 5,5 | **2,0 / 5,5 / 7,5** | L kiest 04 als leidend; 2,0 is al sneller dan echt; reistijden L §3.4 kloppen ermee. W §1.4 aanpassen. |
| fiets / scooter / auto / Ring | W 7 / - / 14 / 25 | 7 / 12 / gemiddeld 11 / 25 | L §3.4; 14 m/s is de top op een 50-weg, niet het gemiddelde |
| Domtoren | C 95, W 90, U 95 | **95 m**, twee blokken (44 en 68 m) + achtkantige lantaarn | U |
| Maastoren (Kaaitoren) | W 140 | 140 m | |
| tuibrug | C overspanning 280, pyloon 120; W 160/80; A05 160/80; L pyloon 120; R 196/96 | **hoofdoverspanning 196, pyloon 96 m** | Maas is nu 144 m (L); verhouding 0,49 van het origineel (R, A05); torens van 70-140 m eromheen; zie de lijst voor de groepseigenaar |
| Maas | W 160 m | 144 m (oost van de Ringbrug 96 m) | L, vast kader |
| boulevard | C/R 39, W 30, A05 38 | 38 m | A05 telt het op |
| werfgracht | C 33 m (water 12, werf −3,8, water −4,6); W 18 m; A05 21 m; U 29 m (werf 3-5 op −3,6, water 9-11 op −4,3) | **29 m gevel tot gevel, U §3.3** | U is de vakspecialist; de werf wisselt breed/smal (met en zonder bomen) |
| containerkraan | C 60, W 50 | portaal 52 m, giek omhoog 88 m | R |
| kubuswoningen | C Katendrecht, W Blaakhaven | Blaakhaven bij de oude haven | L, R |
| bestelbus / tram | C 5,3 × 2,3 / 3 bakken | 5,05 × 2,03 × 1,97 / 5 bakken, 30 m | A07 |
| botten | C "15" (17 in de tabel), 06 oud net zonder knie | 15 volgens A06 | A06 |
| mens LOD0 | C 1.400, 06 ±14.400 | ≤ 2.000 | A06 |
| shaderprogramma's | A01 ≤ 12, A10 ≤ 28-36 | ≤ 24 | proef meet 18 met 13 materialen; 12 is te krap met instancing- en schaduwvarianten |
| lichtpool | C 4/8, A01 2/4/8, A03 1+0..6, A10 2/4/4 | 1 spot + 3 punt overal | §4 |
| chunknamen | C `c_15_10`, A02 19 × 13 | `c_00_00` t/m `c_15_11` | vast besluit |

## 16. Binnenruimtes

C: 14 interieurs, voorladen vanaf 25 m, compilatie "op de achtergrond". W: ±60 deuren (B en H). A10: compileren blokkeert
op telefoons; interieurs gebruiken dezelfde materialen, wat toch nieuw is compileert tijdens de zwarte fase van de wipe.
A04: betreedbare deuren met deurblad (instance, draait 0,3 s naar binnen) en een sas van 1,25 × 1,5 m; interior mapping
achter glas op hoog. **Besluit**: A10 en A04; het aantal interieurs bepaalt W, de techniek geldt voor elk.

## 17. Geheugen, contextverlies, opslaan

Alleen A10 behandelt dit, A01 en A02 vullen aan; niemand spreekt het tegen. **Besluit**: eigen GPU-boekhouding in
`kern/meten.js`; `TypedArray` loslaten na upload; contextherstel ≤ 2 s; opslaan bij `visibilitychange → hidden` met
`keepalive`; crashwacht in `localStorage`; één WebGL-context per pagina. In mijlpaal 1, niet aan het eind.

## 18. Wat eruit kan en wat blijft

**Eruit** (uit C): terugschalen in de vertexshader; één `.sch` met alle LOD's; "max 45 panden"; far = mistgrens; occlusie per
blok bij de lancering (A02: veel werk, kleine winst); ditherovergang tussen gebouw-LOD's; lampen die erbij komen; kwaliteit die
schaduw of lampen omzet; ACES; `glasAan` als apart materiaal; gevelcode per stadsdeel; LOD1-gevelplaatje per pand; impliciete
kruisingen; `Uint8`-vloerhoogte; A* over het fijne raster voor lange routes; vlakspiegeling op het water (ook op ultra);
`Vox`-personages en starre skinning; LOD1 per lichaamsdeel; verticale beeldhoek per oriëntatie; Q/E draaien; "Shift dubbel
tikken"; geheel `k` met `ceil` op telefoons; `powerPreference: 'high-performance'` en dieptebuffer op het canvas; iPhone 8.
**Blijft**: eigen map en vooraf bouwen; 128 m; worker; vaste stap 60 Hz met interpolatie; systemenlijst met tijdmeter; Lambert
in plaats van PBR; één nabewerkingspas; gebakken AO in vertexkleur; spelpixels los van dpr; fps-plafond 30 op telefoons; de
watershader van de proef op het pixelraster; maattabel §4; budget als harde test in `meet.js`.

## 19. De proef: wat er veranderd is en de nieuwe meetwaarden

Drie verbeteringen, gekozen op kosten (alle drie minder dan een uur werk) tegen effect:
1. **Ramen van 26 in plaats van ±140 driehoeken** (roeden in een textuur van 16 × 16 met mipmaps). Effect: de helft van de
   driehoeken weg, geen flikkerende latjes.
2. **Lampen vanaf het laden**: vaste pool van 4 echte lichten, overdag sterkte 0; tijd wisselen gaat alleen nog via uniforms
   (`zetTijd()`), met `?wissel=nacht` te meten en `?oud` ter vergelijking.
3. **Gebakken lichtpoelen** onder alle 30 lantaarns: één `InstancedMesh`, pixelige cirkel in 6 trappen met Bayer-dither op het
   wereldraster, additief, mist erin, niet op het water. Gekozen boven Neutral-tonemapping (die vraagt eerst de LUT-pijplijn,
   anders klopt de afgestemde kleurcorrectie niet meer) en boven bakenmist (één getal, maar zonder hoogtemist weinig winst). De
   nacht (`shots/5`) is nu leesbaar: de stoep heeft lichtcirkels in plaats van egaal blauw.

Gemeten met `shots.js` (SwiftShader, desktop 1600 × 900 op 800 × 450 spelpixels; telefoon 390 × 844):

| beeld | calls voor → na | driehoeken voor → na | programma's na |
|---|---|---|---|
| 1 boven dag | 48 → 49 | 227.734 → 100.054 | 16 |
| 2 derde dag | 56 → 58 | 228.136 → 100.672 | 18 |
| 3 eerste dag | 54 → 56 | 227.344 → 99.880 | 18 |
| 4 derde avond | 57 → 59 | 228.652 → 100.756 | 18 |
| 5 derde nacht | 55 → 57 | 228.016 → 100.120 | 18 |
| 6 telefoon derde dag | 56 → 58 | 228.136 → 100.672 | 18 |
| 7 dag geladen, naar nacht gewisseld | - | 100.120 | 18 → 18, beeld na de wissel 1 ms |
| ter vergelijking: oude manier (`?oud`) | - | 100.120 | **18 → 28, beeld na de wissel 78 ms** |

De twee calls erbij zijn de lichtpoelen en de bruglichtjes (nu een eigen mesh met het lampmateriaal in plaats van 's nachts
extra geometrie in het glas). Wat de proef nog steeds niet bewijst: GPU-tijd op telefoons, LOD, streaming, animatie.

## 20. Raakvlakken met ontwerp 05 die nu vastliggen

- W §1.4 snelheden naar de tabel van §15; W §1.2 Maas 144 m, boulevard 38 m, werfgracht 29 m.
- L §3.1 kaders, §3.2 bakens met hoogtes (Noorderkerktoren 85, Atrium 90, Domtoren 95, Kaaitoren 140), §3.3 kernen in
  `kaart.json` met de dichtheidsnorm in `controleer.js`, §3.2.4 zichtstraal-toets per 32 m tegen de LOD2-silhouetten.
- U §3.1 spoordijk op x 1370 met tunneltjes (spans), §3.3 werf; R §3.3 vier torenstijlen en wederopbouwstijlen in `stijlen.json`.
- Namen van bakens zijn aan ontwerp 05 en de eigenaar (W vraag 2); de engine gebruikt id's.

## Voor de groepseigenaar

1. **Hoogte van de tuibrug-pyloon.** Keuzes: 96 m (R, A05: verhouding van het origineel bij een Maas van 144 m), 120 m (L en C:
   een baken dat je overal ziet), 80 m (W). **Voorkeur 96 m**: de Kaaitoren (140 m) is het grote baken van het Rotterdamse deel,
   de brug hoeft dat niet te zijn, en 120 m over 196 m overspanning oogt als een andere brug dan bedoeld. Wil de groepseigenaar
   de brug als hoofdbaken, dan 120 m met een langere achteroverspanning op de zuidoever.
2. **Oudste toestellen.** Keuzes: (a) iPhone XR / Android 2020 met 4 GB op laag (A10), (b) iPhone 8 / Android 2019 (C), (c) een
   jaar nieuwer (iPhone 11 / Android 2021). **Voorkeur (a)**: iPhone 8 heeft 2 GB en crasht op geheugen, niet op snelheid. Dit
   moet de eigenaar beslissen, het raakt betalende VIP's; staat ook in v2 bij de vragen.
3. **Bovenstand orthografisch of perspectief.** Besloten: perspectief 34° met snap (§10). Als de meting in mijlpaal 1 kruipende
   randen laat zien, is de keuze 20° (overgang blijft) of orthografisch (overgang wordt een korte ditherwipe). **Voorkeur 20°**.
   Ter info, geen besluit nodig tenzij de meting tegenvalt.
4. **Recept in de chunk of kant-en-klare geometrie.** Besloten: recept, met een harde meting in mijlpaal 2 (worker ≤ 15 ms p95).
   Valt die tegen, dan kant-en-klaar uit hetzelfde bouwscript; dat kost ±0,5 MB per dichte chunk en de koude start op 4G
   loopt dan naar ±5 s. **Voorkeur**: recept houden en eerder de grammatica versnellen dan de bytes laten groeien.
5. **Zwemmen en in het water vallen.** Besloten: niet bij de lancering (A09 tegen A05). Als de eigenaar water als speelruimte
   wil (ontsnappen door de gracht), kost dat ±2 weken en een nieuwe soort vastzitten. **Voorkeur**: na de lancering.
6. **Firefox.** Met de basisroute werkt de stad in Firefox, maar het budget is dan GL-draws, niet calls. Testen we Firefox mee
   in de vaste testset (een extra Playwright-run per mijlpaal) of alleen bij de eindronde? **Voorkeur**: mee vanaf mijlpaal 2,
   omdat de basisroute daar wordt gebouwd en anders ongemerkt verouderd.
