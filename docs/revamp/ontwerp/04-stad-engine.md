# 04 · De nieuwe stad-engine (Pixelstad 2) · versie 2

Technisch ontwerp voor de engine van de nieuwe Pixelstad: wereld, beeld, personages, voertuigen, camera's, binnenruimtes en
prestaties. Wat je in de stad *doet* staat in ontwerp 05, het personage en de kleding in ontwerp 06. Onderbouwing: inventaris
06 en 07, de tien adviezen in `specialisten/04-stad-engine/`, de bespreking `bespreking/04-stad-engine.md` en de proef in
`proef-stad/`. Getallen zijn uitgangswaarden; wie ze na meten op echte telefoons bijstelt, verandert ze hier.

## Wat er veranderd is sinds versie 1

- **Kaart** 2048 × 1536 m, 16 × 12 chunks, L-indeling (besluit groepseigenaar; kaders uit advies 05/01).
- **Draw calls** schalen niet meer met chunks: BatchedMesh per programma, met een basisroute zonder `WEBGL_multi_draw`.
- **Chunks** in vier bestanden (`n`, `m`, `v`, `a`) met hysterese, zelf gecomprimeerd, posities `Int16` met schaal 160 m;
  panden als recept van 32 bytes. Terugschalen in de shader vervalt.
- **Vloeren** als gestapelde spans met vlakken en plafond (werf, brug met boot eronder, tunnel).
- **Geen programmawissel** tijdens het spelen: vaste lichtpool, schaduw en nabewerking op elke stand.
- **Licht**: lantaarns in een nachtkaart, Neutral-tonemapping met een LUT, hoogtemist, bakens 0,3 × mist.
- **Ramen ≤ 30 driehoeken**, twee gebouwmaterialen, LOD1 uit een trimsheet, geen LOD-dither voor gebouwen.
- **Wegen** als graaf met expliciete knopen; verkeer met reserveringen; één wegengraaf voor alles.
- **Personages** low-poly met skelet, persoonstextuur en één botTextuur; LOD0 ≤ 2.000.
- **Voertuigen** met wielkasten en intrekkende ruiten, rijmodel "koers volgt neus", maten gecorrigeerd.
- **Camera** met horizontale beeldhoek, overgang als menging van instellingen, bovenstand standaard op een staande telefoon.
- **Botsen en routes** met vast budget; **pixelschaal** gebroken op telefoons; **regelaar** met blokkades; contextherstel.
- **Snelheden** lopen 2,0, rennen 5,5, sprinten 7,5 m/s; **bouwvolgorde** in acht speelbare mijlpalen.

## 0. De besluiten in het kort
1. **Eigen map `public/stad2/`**, ES-modules met één esbuild-bundel (niet geminificeerd); niets gedeeld met het verhaal.
2. **Vectorkaart in JSON**, vooraf door `scripts/stad2/bouw.js` omgezet naar chunks van 128 m in vier bestandssoorten.
3. **Stad 2048 × 1536 m**: Grachtengordel noordwest, Domstad noordoost, Maashaven zuid (kaders in §3.1).
4. **Echte maten**: mens 1,80 m, deur 2,125 m, auto 1,45-1,50 m, verdieping 3,0 m.
5. **Beeld**: ±390 spelpixels op de korte kant van een telefoon (gebroken schaal), 450 op desktop (heel getal), pixeltexturen
   16/m, Lambert + Phong voor glas en lak, eigen water, `BasicShadowMap`, één nabewerkingspas met Neutral en een LUT.
6. **Vaste simulatiestap 60 Hz** met interpolatie, systemenlijst met tijdmeter; kijken per beeld.
7. **Camera's** boven, derde en eerste persoon; overgang 0,60 / 0,30 s als menging van instellingen.
8. **Personages**: low-poly, 15 botten, twee gewichten op de gewrichten, botTextuur, 3 LOD's.
9. **Geen programmawissel tijdens het spelen**; `renderer.info.programs` ≤ 24 en constant.
10. **Budget telefoon midden**: ≤ 95 calls, ≤ 170 k driehoeken + 45 k schaduw, ≤ 8 ms CPU warm, ≤ 110 MB GPU.

## 1. Mappen en bestanden
```
public/stad2/
  stad.html                  huls: laadscherm, canvas, HUD-laag (UI-ontwerp)
  stad2.js                   productiebundel (esbuild, niet geminificeerd)
  src/
    kern/      lus.js systemen.js bus.js meten.js kwaliteit.js opslag.js laden.js instellingen.js context.js
    wereld/    kaart.js chunks.js chunk-werker.js vloer.js botsing.js nav.js wegennet.js verkeersregels.js zones.js
    bouw/      gb.js gevel.js stijlen.js texturen.js materialen.js props.js wegdek.js kruispunt.js water.js brug.js bakens.js
    beeld/     renderer.js licht.js nachtkaart.js lucht.js post.js lut.js weer.js doorkijk.js
    wezens/    vorm.js persoon3d.js persoontextuur.js skelet.js animatie.js clips.js cyclus.js ik.js menigte.js voetganger.js handen.js
    voertuig/  modellen.js voertuig.js rijden.js verkeer.js parkeren.js tram.js boot.js fiets.js schade.js
    camera/    camera.js profielen.js
    invoer/    invoer.js stick.js knoppen.js controller.js
    binnen/    binnen.js interieur-bouw.js
    geluid/    geluid.js ruimte.js
    hud/       koppeling.js minikaart.js
  vendor/three.module.min.js, three.core.min.js   (kopie van r185, los van het verhaal)
  tex/       tegels.png (lagen 64²), trim-alg.png trim-ams.png trim-utr.png trim-rdam.png (512²), kamers.png, voertuigen.png
  chunks/<bouwhash>/n/ m/ v/ a/   (gegenereerd)   bakens.bin   kaart.json   kaart-256.png
bron/stad2/  kaart/ams.json utr.json rdam.json verbind.json · binnen/*.json · stijlen.json   (niet publiek)
scripts/stad2/  bouw.js controleer.js bundel.js meet.js dwaal.js clips.html neem-over.js voorbeeld.html
```
`bouw/` draait in de browser (worker) én in Node (bouwscript): één grammatica. Stijlen zijn data (`stijlen.json`), alleen
bakens hebben eigen code. `/stad` serveert `stad2/stad.html` zodra de stad af is; tot dan `/stad2` alleen voor beheerders.

## 2. Modules, API's en laadvolgorde
### 2.1 Kern
```js
S2.systeem({ naam: 'verkeer', fase: 'sim', prio: 40, hz: 60 | 30 | 10 | 2, stap(dt, t) {}, teken(alpha) {} });
// per beeld: controller pollen → invoer samenvoegen → sim (vaste stap, 0..4×) → interpoleren → camera (kijkinvoer van dit beeld)
//            → culling, LOD, uploads → render → hud
S2.lus.start(); S2.lus.pauze(reden); S2.lus.hervat(reden);   // 'tab', 'menu', 'minispel', 'laden', 'context'
S2.meten.tijd(naam); S2.meten.gpu(naam, bytes);             // p50/p95 per systeem, eigen GPU-boekhouding
```
- Vaste stap 1/60 s met accu; meer dan 4 stappen achter: accu leeg, niet inhalen. Systemen met `hz` 30/10/2 een eigen accu.
- Pauze bij minispel of menu: simulatie stil, één bevroren beeld. Geen `setInterval`/`setTimeout` in de engine.
- `THREE.Timer`, geen `THREE.Clock` (vervallen sinds r183). Per beeld geen `new`, `slice`, closures in lussen of `delete`.

### 2.2 Gebeurtenissen (`kern/bus.js`)
`speler:plek {x,z,deel,wijk}`, `speler:actie`, `voertuig:in/uit`, `binnen:in/uit`, `camera:stand`, `tijd:uur`, `weer:wissel`,
`chunk:geladen/weg`, `politie:zicht`, `schade`, `kwaliteit:stand`, `context:weg/terug`. De engine weet niets van geld of missies.

### 2.3 Belangrijkste API's
| module | API |
|---|---|
| `wereld/kaart.js` | `kaart.laad()`, `kaart.plek(id)`, `kaart.zoneOp(x,z)`, `kaart.deelOp(x,z)`, `kaart.kernen` |
| `wereld/chunks.js` | `chunks.rond(focus, v)`, `chunks.voorlaad(x,z)`, `chunks.klaar(x,z,r)` → belofte, `chunks.info()` |
| `wereld/vloer.js` | `vloer.span(x,z,y,stap)`, `vloer.hoogte(span,x,z)`, `vloer.dichtstbijVrij(x,z,y,r)` |
| `wereld/botsing.js` | `bots.beweeg(agent,dx,dz)`, `bots.obb(...)`, `bots.straal(van,naar,r)`, `bots.zicht(a,b,oog)` |
| `wereld/nav.js` | `nav.verzoek(van, naar, {soort:'lopen'|'rijden'|'varen'})` → belofte (wachtrij), `nav.veld(doel)` (stroomveld) |
| `wereld/wegennet.js` | `wegen.vak(id)`, `wegen.stroken`, `wegen.volgende(strook, afslag)`, `wegen.sluit(id, tot)`, `wegen.licht(knoop, t)` |
| `bouw/gevel.js` | `pand(gb, matrix, recept, stijlen)` → `{hoogte, deuren, proxy}` |
| `beeld/licht.js` | `licht.zetTijd(uur, weer)`: alleen uniforms, kleuren en sterktes; `licht.pool.zet(i, {pos, kleur, sterkte})` |
| `beeld/lut.js` | `lut.bak(param, n)` → `Uint8Array` (16³ of 32³) |
| `wezens/persoon3d.js` | `persoon3d.maak(spec, {lod})`, `persoon3d.kleed(p, spec)` |
| `wezens/animatie.js` | `anim.speel(p, clip, {meng:0.15, laag:'romp'|'alles'})`, `anim.kijk(p, doel)` |
| `wezens/menigte.js` | `menigte.voeg(id, persoonIndex, tint)`, `menigte.pose(id, {x,y,z,ry,clip,t})`, `menigte.weg(id)` |
| `voertuig/voertuig.js` | `voertuig.maak(soort, variant, kleur)`, `voertuig.in(v, wie, kant)`, `voertuig.uit(v)`, `voertuig.schade(v, zone, n)` |
| `camera/camera.js` | `cam.stand('boven'|'derde'|'eerste', {direct})`, `cam.volg(doel)`, `cam.stoot(a)`, `cam.film(pad)` |
| `invoer/invoer.js` | `invoer.as('lopen')`, `invoer.knop('actie')` → `{gedrukt, vast, los, t}`, `invoer.kijk()` → `{dx,dy}` per beeld |
| `binnen/binnen.js` | `binnen.voorladen(id)`, `binnen.ga(id, deur)`, `binnen.uit()` |
| `hud/koppeling.js` | `hud.actie({label, toets})`, `hud.doel({x,z,label})`, `hud.melding(...)` |
| `kern/opslag.js` | `opslag.stad()`, `opslag.bewaar(reden)` |

### 2.4 Laadvolgorde
1. `stad.html` (≤ 15 kB): laadscherm, `/api/me`, lidmaatschap; crashwacht lezen (§11.7).
2. Parallel: `stad2.js`, `vendor/three`, `/api/state` (plek), `kaart.json` (±250 kB gzip), `tex/tegels.png`, `trim-alg.png` en de
   trimsheet van het stadsdeel, `bakens.bin`.
3. `kwaliteit.kies()`: plafond uit toestel en vorige sessie (§11.4).
4. Chunks voor de plek: `n` onder en vóór de speler (≤ 4), `m` in beeld (±10), `v` in beeld, `a` 3 × 3. Samen ±2 MB.
5. **Alle programma's compileren achter het laadscherm** op een opwarmscène: elk materiaal gewoon, instanced en gebatcht,
   schaduw werpen en ontvangen, personage met botten, water, lucht, post, interieurmaterialen, alle camerastanden, dag en nacht.
6. Personage van de speler, voertuigen, voorbijgangers (40 unieke personen, telefoon 24, ±5 ms per stuk).
7. Eerste beeld; laadscherm vervaagt. Daarna de rest van `n` en `m` binnen de uploadbudgetten.

Doel eerste beeld: ≤ 4 s telefoon × 4 CPU op 4G (9 Mbit/s, 150 ms) koud, ≤ 1,5 s warm, ≤ 2,2 MB vóór het eerste beeld.

### 2.5 Opslaan
Alles in `S.stad` (`{pos:{x,y,z,ry,deel,binnen}, voertuig:{id,x,z,ry,schade}, cam, gezien}`, gameplayvelden uit 05). Bewaren bij
een gebeurtenis (binnen/buiten, uitstappen, missiestap), hooguit elke 30 s bij > 20 m verplaatsing, vertraging 2 s, **en altijd
bij `visibilitychange → hidden`** met `fetch(..., {keepalive:true})`. Camera, kwaliteit en geluid per apparaat in `localStorage`.

## 3. Kaart en chunks
### 3.1 Coördinaten en indeling
Meters, `x` oost, `z` zuid, `y` omhoog, oorsprong noordwest; hoogte 0 = straatpeil Amsterdamse kade; hoek 0 = noord.
Chunk `cx = floor(x/128)`, `cz = floor(z/128)`: `c_00_00` t/m `c_15_11` (192). Superchunk 512 m: 4 × 3 = 12. Vak = kwart chunk (64 m).

| gebied | x | z | gebied | x | z |
|---|---|---|---|---|---|
| Overkant | 0-1024 | 0-112 | Lombok | 1064-1728 | 544-800 |
| Het IJ (96 m) | 0-1064 | 112-208 | Rijnstad | 1728-2048 | 544-928 |
| De Gordel | 0-576 | 208-656 | Delfshaven | 0-352 | 688-928 |
| Lichtkwartier | 576-1024 | 208-432 | Blaakhaven | 352-1408 | 688-928 |
| De Zuidkant | 576-1024 | 432-656 | De Maas (144 m) | 0-1440 | 928-1072 |
| De Ring (verhoogd) | 0-1180, boog naar x 1408-1440 | 656-688 | Waalhaven | 0-512 | 1072-1536 |
| De Vaart (40 m) | 1024-1064 | 0-928 | Kop van de Maas | 512-832 | 1072-1536 |
| Stationskwartier | 1064-1344 | 0-544 | De Kaap | 832-1408 | 1072-1536 |
| Domkwartier | 1344-1728 | 96-544 | Rijnstad-Zuid | 1440-2048 | 1072-1344 |
| Maliekwartier | 1728-2048 (+1344-1728 × 0-96) | 0-544 | Polderveld (HR) | 1440-2048 | 1344-1536 |

Buitenrand vast (water, IJ-oever, dijk met de Ring). Uitbreiden alleen binnen de rand. Kernen per wijk (±250 × 250 m) staan in
`kaart.json` met de dichtheidsnorm van ontwerp 05, getoetst door `controleer.js`.

### 3.2 De bron (`bron/stad2/kaart/*.json`)
```json
{ "deel": "ams",
  "knopen": [ { "id": "k412", "p": [402.0, 131.0], "y": 0, "soort": "gelijk|voorrang|rotonde|licht|ruit|eind|veerstoep" } ],
  "vakken": [ { "id": "v40", "van": "k412", "naar": "k413", "lijn": [[402,131],[520,128]], "y": [0,0], "profiel": "grachtkade-ams",
                "richting": "heen|beide", "max": 30, "naam": "Keizersgracht", "klasse": 1, "niveau": 0 } ],
  "bruggen": [ { "id": "b-smal", "vak": "v77", "soort": "boog|ophaal|hef|tui|vast|werf", "doorvaart": 2.1, "open": { "elke": 720, "duur": 60 } } ],
  "veren":   [ { "id": "pont1", "van": "k800", "naar": "k801", "soort": "pont|waterbus|watertaxi|trein", "elke": 60, "duur": 25, "auto": true } ],
  "blokken": [ { "id": "b-0142", "omtrek": [[312,96],[418,84],[419,124],[313,136]], "stijl": "ams-gracht", "zaad": 142 } ],
  "water":   [ { "id": "keizersgracht", "omtrek": [[0,0]], "net": "noord", "soort": "gracht", "kade": "baksteen-ams" } ],
  "plekken": [ { "id": "cafe-het-gat", "blok": "b-0101", "gevel": 2, "breedte": 9, "stijl": "utr-hoek", "deur": [1140, 600], "binnen": "cafe-het-gat" } ],
  "props":   [ { "soort": "boom-iep", "vak": "v40", "kant": "water", "om": 9.5 } ],
  "zones": [], "kernen": [], "bakens": [ { "soort": "domtoren", "x": 1600, "z": 380 } ] }
```
Kruisen zonder gedeelde knoop is een brug of tunnel (`niveau` −1/0/1). Profielen en stijlen in `stijlen.json`.

### 3.3 Wegen, kruispunten en water
- **Profielen** (gevel tot gevel, m): `grachtkade-ams` 9,0 + water (stoep 2,0 · rijbaan 3,5 klinker · parkeer/bomen 2,2 · kade 1,3);
  `straat-ams` 7,5; `steeg` 3-5; `werf-utr` **29 gevel tot gevel**: straat 5,5 (±0) · balie 0,25 · werfmuur · werf 3-5 op −3,6 ·
  walmuur 0,3 · water 9-11 op −4,3 · spiegelbeeld (breed deel met bomen op de werf, smal middendeel zonder); `woonstraat` 12,6;
  `fietsstraat` 8,5; `wijkweg-30` 9,8; `stadsweg-50` 20,6; `stationsstraat` 23,7; `boulevard-rdam` **38,0** (tram in de
  middenberm 6,6); `hofsingel-rdam` 52; `havenweg` 16; `ring` 29; `brug-ams` 8; `tuibrug` 32; `spoor-2` 10. Rijstrook 3,1
  (stad), 3,25 (bus, tram), 3,5 (haven, Ring); stoepband 0,12; parkeervak 2,0 × 5,5.
- **Kruispunten** (`bouw/kruispunt.js`): armen op hoek sorteren, terugknippen tot het snijpunt van de rijbaanranden + boogstraal
  (`s = (w_b + w_a·cos θ)/sin θ`, raakpunt `s + R/tan(θ/2)`) + 1,0 m (+3,0 bij zebra); kruisvlak met earcut, alle strookgrenzen als
  hoekpunt (geen T-naden); stoep concentrisch; rokje in donker asfalt op −0,03 onder alle wegen. Knoophoek < 60° of
  knoopafstand < 12 m is een bouwfout. Rotonde ø 32 (rijbaan 5,25, eiland 18,5), minirotonde ø 20.
- **Markering als geometrie**, spelmaat = echt × 1,5 en ≥ 0,125 m; geen lengtemarkering op 30-wegen; borden als instances
  (paal + bord uit een atlas van 32), automatisch geplaatst uit knoopsoort en profiel.
- **Water**: drie waternetten met één peil: noord −1,4, Domstad −4,3 (werf −3,6), zuid −3,0; sluis in De Vaart. Eén watermesh
  per chunk met `aSoort`, `aKant` (afstand tot kade), `aSchaduw` (onder bruggen), `aStroom`; shader uit de proef (golven op
  8 per meter, fresnel, glinstering, schuimband uit `aKant`, mist). **Geen vlakspiegeling**. Kademuren per deel (A05 §3.6).
- **Bruggen**: grachtbrug 8 breed, dek midden +1,30, onderkant boog dek − 0,45 (doorvaart 2,0); werfbrug met werfpad eronder;
  tuibrug hoofdoverspanning 196 m, **pyloon 96 m**, dek midden +10; Rode Brug dek +9; hefbrug torens 45 m, dek 30 m omhoog
  voor 90 s; Ringbrug, Rijnstadbrug dek +9. **Tunnels** (Maastunnel 600 m met voet- en fietsbuis, IJtunnel ±450 m): vloer −12,
  toerit 120 m; in het dichte deel **tunnelstand** (stadschunks niet tekenen behalve de monden, TL als emissie).

### 3.4 Wat het bouwscript maakt (`scripts/stad2/bouw.js`)
1. Inlezen en **controleren** (§3.7); bij een fout geen uitvoer.
2. Wegengraaf afleiden (`wereld/wegennet.js`, dezelfde code als in de browser): stroken (index 0 = rechts), verbindingen met
   boog, `conflict`/`wacht`, looplijnen (stoepmiddens over zebra's), vaarwegen (water ≥ 8 m).
3. Wegdek, kruisvlakken, markering, borden, rails per vak.
4. Blokken → **recepten** van panden (`bouw/gevel.js` bepaalt breedtes, lagen, bekroning, deur; zaad vast) en de LOD1-proxy.
5. Water, kades, bruggen, bakens (bakens kant-en-klaar in `bakens.bin`).
6. Props: plaatsen, botsvorm, instancelijsten.
7. **Gebakken licht**: AO en hemelzicht in vertexkleur (§5.4); **nachtkaart** per chunk (§5.5).
8. Vloer-raster met spans, lijnen, emmers, portalen (§3.6).
9. Per chunk de bestanden `n`, `m`, `a`; per superchunk `v`; `kaart.json` (graaf, plekken, zones, kernen, portalengraaf,
   lijst bestanden met bytes en bouwhash), `kaart-256.png`.
Duur ±2-4 min voor de hele stad op 2 kernen; `--deel ams --chunk 4,2` voor één stuk; cache op bestandshash.

### 3.5 Bestanden, formaat en laden
| bestand | inhoud | gzip gem. / max | GPU gem. / max | laden / weggooien (d = afstand focus tot kader) |
|---|---|---|---|---|
| `n/c_CX_CZ.bin` | per vak LOD0-geometrie wegdek en unieke delen, **recepten** van panden, instancelijsten props, lampen, geluid | 120 / 150 kB | 0,7 / 2 MB (na bouwen) | d < 96 m of nabij het voorspelpunt / d > 176 m en 2 s niet nodig |
| `m/c_CX_CZ.bin` | LOD1 (één mesh, cellen uit de trimsheet), boomkaartjes, nachtkaart 256², grove botsing | 30 / 80 kB | 0,4 / 0,6 MB | d < 352 m / d > 448 m |
| `a/c_CX_CZ.bin` | vloer-raster met spans, lijnen, cirkels, dozen, emmers, portalen, poorten | 60 / 130 kB | (CPU ±200-260 kB) | d < 224 m / d > 288 m |
| `v/s_SX_SZ.bin` | LOD2-silhouetten per blok, waterkleur, per 512 m | 60 / 120 kB | 0,25 / 0,5 MB | altijd |
| `bakens.bin` | Domtoren, Noorderkerk, Atrium, Kaaitoren, tuibrug, kranen, kubussen op LOD1-detail (`Float32`) | ≤ 150 kB | ≤ 0,6 MB | altijd |

```
'SCH2' u32 kopLengte  kop(JSON)  [buffers, uitgelijnd op 4]
kop = { v:2, soort, cx, cz, kader:[x0,z0,x1,z1], hash, tris:{lod0,lod1},
        mesh:[{ lod, vak:0..3, prog:'opaak'|'glas'|'water', nV, nI, bol, doos, gpu, pos, nor, uv, kleur, laag, idx }],
        panden:{off,n}, inst:{ 'boom-iep':{off,n} }, lampen:{off,n}, geluid:{off,n} }
```
- **Vertex 20 B**: positie `Int16 × 3` genormaliseerd vanuit het vakmidden op y = 0, `mesh.scale = 160` (stap 4,9 mm, bereik
  ±160 m); normaal `Int8 × 3`; uv `Uint16 × 2`; kleur `Uint8 × 4` (rgb = kleur × AO, a = hemelzicht); `aLaag Uint8`
  (textuurlaag), `aRaam Uint8` (raamzaad). Index `Uint16`, ≤ 65.535 vertices per onderdeel. Bol en doos uit de kop. Geen
  shaderhaak voor het ontschalen.
- **Recept van een pand, 32 B**: positie `Int16 × 2` (vakmidden, dm), draaiing `Uint16`, breedte en diepte `Uint8` (stappen
  0,0625 m), stijl `Uint8`, lagen `Uint8`, zaad `Uint32`, bekroning `Uint8`, deur-as `Uint8`, buren `Uint8` (hoogte links/rechts),
  vlaggen `Uint8` (hoek, winkel, pakhuis, hoge stoep), plek-id `Uint16`, rest gereserveerd.
- **Instance in het bestand 12 B**: `Int16 × 3` positie, `Uint8` draaiing, schaal, kleur, variant, `Uint16` soort.
- **Compressie**: `bouw.js` schrijft gzip, de server stuurt het als gewone bytes, de worker pakt uit met
  `DecompressionStream('gzip')`. Pad `chunks/<bouwhash>/...` met `Cache-Control: immutable`.
- **Budgetten die `bouw.js` afdwingt**: LOD0 per vak ≤ 25 k driehoeken (gemiddeld 15 k), LOD1 ≤ 6 k per chunk, LOD2 ≤ 10 k
  per superchunk, bestandsgroottes uit de tabel, pand ≤ LOD0-maximum van de stand hoog (1.500), LOD1-proxy ≤ 60.

**Wachtrij en worker** (`wereld/chunks.js`, `chunk-werker.js`):
```
elke 200 ms: wens volgens de tabel, voorspelpunt = focus + v·T (T = 3 s, 40 ≤ |v·T| ≤ 160 m)
  prio = klasse·1000 + d/(1 + 0,5·inBeeld); klasse 0: n en a onder speler of voorspelpunt · 1: n in beeld · 2: m in beeld,
  binnenruimte · 3: n buiten beeld · 4: m rest; niet meer gewenst: AbortController; max 4 verzoeken, klasse 0 altijd vrij
worker (1; 2 bij ≥ 6 kernen): fetch → DecompressionStream → kop → views → panden bouwen (gevel.js) → instances → matrices
  → postMessage(…, [buffers])       doel ≤ 15 ms p95 per n-bestand op telefoon × 4
hoofdthread: upload ≤ 1 MB en ≤ 2 ms per beeld (desktop 4 MB / 3 ms); eerst één beeld onzichtbaar uploaden, daarna tonen;
  CPU-kopie loslaten na upload (`onUpload`), behalve vloer en botsing; ≤ 4 dispose per beeld; slots hergebruiken
```
- Tonen ligt altijd ≥ 24 m binnen laden; minstens 0,5 s per toestand. **Nooit een gat**: wat niet fijn geladen is, toont het
  grovere niveau; `v` en bakens zijn er vanaf de start. Ontbreekt `a`, dan is de chunk een zachte muur (§3.6).
- Boven 20 m/s: gevelmodules en kleine props × 0,7, `n` buiten beeld niet aanvragen. Snelreizen: `chunks.voorlaad(doel)` bij het
  kiezen; bij aankomst hooguit 3 s wachten achter de wipe.
- Bij `webglcontextlost`: alles van chunks weg; de worker houdt de laatste 12 ruwe buffers (LRU) voor herstel.

### 3.6 Vloeren, botsing en routes (`wereld/vloer.js`, `botsing.js`, `nav.js`)
```
a/c_07_04.bin
cel     Uint8 [256²]  bits laagste span: lopen rijden varen stoep oversteek noodrijden deur meer
vloer   Uint8 [256²]  index in vlakken (0 = geen vloer)
ruimte  Uint8 [256²]  afstand tot de dichtstbijzijnde lijn in 0,1 m
plafond Uint8 [256²]  vrije hoogte in 0,1 m (255 = open lucht)
vlakken Float32 [n·3] a, bx, bz → h = a + bx·lx + bz·lz       (≤ 255 per chunk: trap, helling, brugboog)
extra   Uint16 cel · Uint8 bits · vloer · ruimte · plafond     extra spans boven de basis, gesorteerd op cel en hoogte
lijnen  Float32 x0,z0,x1,z1 · Int16 yMin,yMax (cm) · Uint8 soort      eenzijdig: vrije kant links
cirkels Float32 x,z,r · Int16 yMin,yMax      dozen Float32 x,z,ry,hl,hb · Int16 yMin,yMax
emmers  Uint16 [32·32+1] + verwijzingen      portalen + afstanden      poorten [{id, cellen, lijnen}] (ophaalbrug, hefbrug)
```
- De basis is de **laagste** vloer (werf, water onder de brug, tunnelbuis); straat, brugdek en maaiveld zijn extra spans. Een
  werfpad onder een brug, een sloep onder een brug met mensen erop, de tunnel onder de Maas en de kelderdoorgang (1 op 6
  kelders, plafond 2,8 m) bestaan zo naast elkaar. Elk hoogteverschil > 0,35 m heeft een lijn.
- **Bewegen**: substappen als `|d| > 0,5·rKlein` (auto vanaf 0,4 m per stap), span binnen staphoogte (lopen 0,35, auto 0,25,
  boot 0), drie keer uitduwen tegen wat de hoogteband raakt, `goed`-plek bijhouden. Omlaag hooguit een trede; vallen kan niet.
- Speler: straal 0,28, hoogte 1,80. Auto: SAT en impuls uit `stad-cars.js:148-236` met massaverhouding. Boot: alleen `varen` en
  `plafond ≥ boothoogte` (sloep 1,2, speedboot 1,6), anders melding "Te hoog voor deze brug".
- **Nooit vast**: vast = < 10% van de verwachte verplaatsing gedurende 1,0 s (voertuig 1,5 s), dan BFS naar een cel met
  `ruimte ≥ r + 0,05` binnen 12 m, anders de ring van 8 vorige plekken, anders de dichtstbijzijnde stoepknoop.
- **Routes**: voorbijgangers over de stoepgraaf (geen A*); missiefiguren en kaartklikken HPA* over de portalengraaf, verfijnen
  hooguit 2 chunks vooruit; agenten te voet een **stroomveld** van 128 × 128 cellen (nieuw per 0,25 s, gespreid over 4 stappen);
  politieauto's A* over de rijstroken met noodrijden (stoep ≥ 2,6 m zonder paaltjes, kosten × 3) op 1 Hz; in zicht en < 40 m
  achtervolgen op het onderscheppingspunt; boten A* op een varen-raster van 1 m.
- **Wachtrij** `nav.verzoek`: **0,5 ms per beeld** (telefoon midden), A* stopt na 6.000 uitbreidingen en valt terug op de
  abstracte route; buffers als typed arrays, geen allocatie. Ontwijken: tijd-tot-botsing-kracht (τ0 3 s, ≤ 6 buren, 10 Hz).
- **Ongeladen chunk**: speler en eigen voertuig remmen voor de rand (`v ≤ √(2·9·(d − 5))`); AI verder dan `a` loopt op 2 Hz
  over de graaf zonder botsen en landt bij `chunk:geladen` met `dichtstbijVrij`.

### 3.7 Kaartregels (`controleer.js`)
Geen weg door een gebouw; elk blok aan een weg; elke deur op een span met `ruimte ≥ 0,5`; elke loopbare span bereikbaar vanaf de
start; geen loopbaar eiland < 4 m² zonder deur; elke trap sluit binnen staphoogte aan; knoophoek ≥ 60°, knoopafstand ≥ 12 m,
bochtstraal ≥ halve profielbreedte + 1 m; elke eenrichting heeft een uitweg; elke strook bereikbaar; doorvaart per brug;
gatentest van het wegdek (elke cel van 0,25 m precies één driehoek); harde gevelregels (ramen recht boven elkaar, penant
≥ 0,5 m, nooit twee buren met dezelfde bekroning én kleur); dichtheidsnorm per kern; per 32 m loopbaar vak een straal naar de
drie grote bakens: < 85% met zicht is een waarschuwing (stegen en werven uitgezonderd). Daarbovenop `scripts/stad2/dwaal.js`:
200 dwaalbots per chunk, 20.000 stappen, fout bij overlap > 5 cm, stap zonder span of 3 s vast.

## 4. Schaal
| ding | maat (m) | opmerking |
|---|---|---|
| mens | 1,80 (1,65-1,95 per spec) | hoofd 0,26 + haar, schouders 0,46; ooghoogte 1,68, sluipen 1,15 |
| deur / winkeldeur / dubbele deur | 1,00 × 2,125 / 1,00 × 2,375 / 1,75 × 2,375 | hele texels (16/m) |
| verdieping woonhuis / bg grachtenpand / winkel / kantoor / flat | 3,00 / 3,75 / 4,25-4,50 / 4,00 / 2,75 | |
| grachtenpand | 5,25-8,0 breed, 3-6 lagen, 12-18 diep | 2/3/4 assen |
| raam grachtenpand | 1,125 × 2,25 (bg, bel), 2,0 (verd), 1,75 (3e), 0,875 × 1,25 (top) | dagkant 0,16, kozijn 0,07 |
| stadsauto / hatchback / sedan | 3,60 × 1,65 × 1,50 / 4,20 × 1,79 × 1,47 / 4,75 × 1,83 × 1,45 | wiel 0,58 / 0,63 / 0,66 |
| stationwagen / SUV / bestelbus / sportwagen | 4,70 × 1,83 × 1,50 / 4,55 × 1,87 × 1,66 / 5,05 × 2,03 × 1,97 / 4,45 × 1,86 × 1,28 | |
| snorscooter / fiets / bakfiets | 1,87 × 0,74 × 1,15 / 1,85 × 0,62 × 1,05 / 2,50 × 0,90 × 1,05 | |
| tram | 30,0 × 2,40 × 3,40 | vijf bakken |
| sloep / speedboot / rondvaartboot | 5,5 × 2,1 / 7,0 × 2,5 / 20 × 4,2 | |
| lantaarn Ams / Utr (gevel of console) / Rdam | 5,0 / 4,5 / 8,0 (kade 10) | |
| boom | 9-14 | stam tot 4,5 |
| Domtoren | 95 | blok 16 × 16 tot 44, blok 12,5 tot 68, achtkantige open lantaarn ø 9 tot 90, spits tot 95 |
| Noorderkerktoren / Atrium / Kaaitoren | 85 / 90 / 140 | grote bakens |
| torens Kop van de Maas | 70-140 | vier stijlen (stapel, scheef, slank, noordoever) |
| tuibrug | hoofdoverspanning 196, pyloon 96 | dek +10, 32 breed |
| containerkraan | portaal 52, giek omhoog 88 | |

Mensen zijn in elke richting kleiner dan een auto, behalve ±0,3 m boven het dak van een lage auto.

## 5. Beeldstijl in techniek
### 5.1 Spelpixels en schaling
- **dpr ≥ 2 (telefoons)**: spelpixels = doel van de stand, canvas `round(cssW·dpr / s)` met **gebroken** `s`, opgeschaald met
  `image-rendering: pixelated`. Ladder korte kant **300 · 330 · 360 · 390 · 420**.
- **dpr < 2 (desktop)**: heel getal `k = max(1, round(kortPx / doel))`; doel hoog 450, ultra 540.
- Rendertarget één keer op de grootste hoogte (`screen.height`); bij de Safari-balk alleen viewport en `uRes`; canvas hooguit
  één keer per 5 s van maat, resize met 150 ms vertraging.
- Texturen 16 texels/m; `NearestFilter` vergroten, `NearestMipmapLinearFilter` verkleinen; anisotropie 1 (hoog 2).
- Bovenstand: camerapositie gesnapt op het spelpixelraster zolang er geen overgang loopt.

### 5.2 Programma's en texturen
| programma | three.js | waarvoor |
|---|---|---|
| `opaak` | Lambert + `stadLicht` via `onBeforeCompile` | gevels, daken, wegdek, kades, kozijnen, props, bomen, palen |
| `glas` | Phong + omgevingskaart 64², roeden en raamlicht via masker | ramen, vliesgevels, autolak, ruiten |
| `persoon` | Lambert + toonstap + botTextuur | alle personages |
| `water`, `lucht`, `post` | ShaderMaterial | |
| `additief` | ShaderMaterial | lampspiegeling op water, koplampvlakken, rook en vuur, regen |

- `tex/tegels.png` als **`DataArrayTexture`** van 64 × 64 per laag (4 × 4 m), `RepeatWrapping`, tot 64 lagen (±1,4 MB);
  grijs getekend, kleur uit de vertexkleur, laag uit `aLaag`. **Trimsheets** 512² als tweede array van 4 lagen (algemeen,
  Ams, Utr, Rdam; ±5,6 MB): stroken (kroonlijst, plint, waterlijst, rollaag, dekstenen, goot, betonrand, galerijrand, hek),
  deurbladen, raamtegels met roeden, winkelpuien, roldeuren, luiken, LOD1-cellen. Alfa = masker (1 tinten, 0,5 glas, 0 vast).
- Elke `onBeforeCompile` met `customProgramCacheKey`. Een nieuw materiaal, een nieuwe `define` of een textuurlaag erbij vraagt
  akkoord van de hoofdontwerper. Toets: `renderer.info.programs.length` ≤ 24 en constant tijdens het spelen.
- Geen `discard`, alphaTest of `transparent` behalve: doorkijk (alleen in de bovenstand, voorgecompileerde tweede versie van
  `opaak`), additief, regen.

### 5.3 Palet
Albedo binnen lineair 0,03-0,80 (sRGB `#30` tot `#e6`): wit kozijn `#e4ded0`, bijna-zwart `#2c3430`. Per stadsdeel de ladders
van advies 03 §3.9; Rotterdamse wederopbouw lichtgeel `#cdb98a` `#bfa877` met witte vloerbanden (advies 05/03); Utrecht met
pleister `#e9e0cc` `#d9d2c0` `#d8b070` en werfmuur `#8e4a36` (advies 05/04). Per pand ±6% helderheid uit het zaad.
Lampkleur per deel: Ams 2700 K `#ffb86a`, Domstad `#ffaa55`, Rdam centrum led `#e8eeff`, haven natrium `#ffa040`.

### 5.4 Licht in het materiaal (`stadLicht`)
```glsl
float nl = dot(N, L);
float zacht = clamp((nl + 0.2) / 1.2, 0.0, 1.0);  float trap = smoothstep(0.0, 0.12, nl);
float dif = mix(zacht, trap, uToon) * schaduw * wolk;             // uToon: gevel 0,35, persoon 0,55, voertuig 0,45, grond 0
vec3 amb = hemi(N) * aHemelzicht * aAO;                          // hemelzicht gebakken: steeg 0,35, plein 1,0
licht = albedo * (dif * zonKleur + amb + nachtkaart(xz, y)) + rim * uRimKleur;   // randlicht alleen personen en voertuigen
```
Gebakken in de vertexkleur: AO (plint, onder lijsten, binnenhoeken, grond 0,8 m langs gevels, linker- en bovendagkant × 0,7),
hoogteverloop op gevels × 0,85 op 0 m naar × 1,0 op 6 m, hemelzicht. Geen normal maps.

### 5.5 Lampen, ramen en schaduw
- **Lantaarns gebakken in een nachtkaart**: per chunk 256² RGBA8 (2 texels/m, licht van lantaarns, etalages en neon in eigen
  kleur, val-af `1/(1+(r/3)²)` tot 9 m) in een **ringtextuur 1024²** (chunk op `(cx mod 4, cz mod 4)`), opzoeken met
  `wereldXZ/512`. Grond direct, gevels op `xz + N·0,5` × `exp(−max(y−0,5,0)/3)`, mensen en auto's per vertex op hun voetpunt.
  6 trappen met 4 × 4-Bayer op het wereldraster. Sterkte × `uNacht`, lantaarns aan bij zonhoogte < 4°.
- **Echte lichten: vaste pool vanaf het laden, op elke stand gelijk**: 1 `SpotLight` (eigen koplampen, 30 m, 40°) en
  3 `PointLight` (zaklamp, sirene, flits). Ongebruikt = sterkte 0; wisselen = positie, kleur, sterkte, in- en uitfaden 0,3 s.
  Koplampen van ander verkeer: additief vlak op de weg (instanced).
- **Ramen**: aan of uit per raam uit `aRaam` en een drempel per speluur (fase 0-20 spelminuten na zonhoogte < 4°), 35% tot
  23:00, daarna 15%; 70% `#ffb45e`, 20% `#ffd08a`, 10% tv-blauw; kantoortorens koel `#dfe9ff` tot 22:00 in blokken van 2 × 4 m.
  Emissie 2,2-2,6, lampkappen 4,0, neon 3,5, koplampen 5,0. Achter LOD0-glas op hoog en ultra interior mapping met `kamers.png`
  (8 × 8), op midden een vlak kamerplaatje, op laag niets.
- **Spiegeling op water**: per lamp aan het water een smal additief vlak (0,5 × 6 m) dat met de waternormaal golft; één call.
- **Zonschaduw** (`BasicShadowMap` op elke stand: één monster, harde pixelrand, geen ruis), `shadow.intensity = 0,85`,
  schaduwcamera met vaste maat, positie afgerond op `2·bereik/kaart`, `bias −0,0004`, `normalBias 0,035`.

| stand | kaart | doos | bijwerken | werpers |
|---|---|---|---|---|
| laag | 1024² | ±40 m | in cache: opnieuw als het focus > 25% van de doos verschoof of de zon > 0,5° draaide | gebouwproxy's, bomen; mensen en auto's als blobschaduw |
| midden | 1024² | ±32 m | in cache, als laag | idem |
| hoog | 2048² | ±40 m | elk beeld | + mensen LOD0-1, auto's < 30 m |
| ultra (alleen pauzemenu) | 2 cascades 2048² | 0-30 / 30-160 m | dichtbij elk beeld, ver in cache | + LOD1 in de verre kaart |

Gebouwen werpen schaduw met hun **LOD1-proxy** (met kroonlijst, balkons en luifels als platen). In een auto boven 12 m/s op laag
en midden alleen blobschaduw tot je stilstaat. Kost de eerste update op een telefoon > 6 ms, dan start de volgende sessie zonder
zonschaduw (ander programma, alleen bij de start). Blobschaduw: één `InstancedMesh`, dekking 0,45 × (1 − 0,5·bewolking), nacht 0,25.

### 5.6 Mist, tonemapping en kleurcorrectie
- **Mist** in alle wereldmaterialen (vervangt `fog_fragment`): `f = 1 − exp(−(ρ·d)²)·exp(−od·uMistK)` met analytische
  hoogtemist (`uB = 1/8 m`) en zonkleurige mist (`mix(blauw, zonkleur, pow(max(dot(rd,zon),0),8))`). Bakens `uMistK = 0,3`, lampen
  op bakens hooguit 50% mist. `camera.far` 1.600 m; LOD2 en bakens tot 1.500 m.
- **Nabewerking** in één pas op elke stand: belichting → gloed (4 monsters midden, 8 hoog; sterkte 0 op laag) → contour
  (4 dieptemonsters, uitlopend 45-110 m) → **Khronos Neutral** → **LUT** (16³ laag en midden, 32³ hoog en ultra) → vignet.
- **LUT** gebakken in JavaScript (`beeld/lut.js`) uit gain, lift, verzadiging, gesplitste tint, contrast, nachtblauw en de weging per
  stadsdeel (zones uit `kaart.json`, overgang 150 m); 2 keer per seconde of bij een weerwissel; 16³ ±0,2 ms, 32³ in de worker.
  Een tekenaar kan per stadsdeel een LUT erbovenop leggen.

| moment | zon kleur · sterkte · hoogte | hemel lucht/grond · sterkte | mist kleur · ρ · a | belichting | warmte · verz. · contrast | lampen · ramen · rand |
|---|---|---|---|---|---|---|
| nacht 00-04 | `#8fa6e8` · 0,30 · 35° | `#1e2c4e`/`#121219` · 0,45 | `#1a2440` · 0,0011 · 0,0012 | 1,6 | −0,10 · 0,88 · 1,10 | aan · 15% · 0,35 |
| ochtendschemer 05 | `#ffb48a` · 1,1 · 4° | `#6e80ad`/`#3a3030` · 0,6 | `#b8a0a4` · 0,0010 · 0,0030 | 1,3 | +0,02 · 1,00 · 1,04 | uit > 4° · 25% · 0,40 |
| ochtend 07-09 | `#fff2dc` · 2,6 · 22° | `#a9c4e4`/`#6a5b4c` · 1,05 | `#cfdbe4` · 0,0008 · 0,0018 | 1,0 | 0 · 1,04 · 1,04 | uit · 0 · 0,20 |
| middag 11-15 | `#fff0d8` · 3,0 · 40° | `#b4cdea`/`#6a5b4c` · 1,15 | `#d4e0e8` · 0,0007 · 0,0012 | 1,0 | 0 · 1,08 · 1,06 | uit · 0 · 0,20 |
| late middag 16-18 | `#ffe2b8` · 2,8 · 20° | `#a8bede`/`#6a5546` · 1,0 | `#dcd8d0` · 0,0008 · 0,0014 | 1,0 | +0,04 · 1,10 · 1,06 | uit · 0 · 0,25 |
| gouden uur 19-20 | `#ffad66` · 2,3 · 8° | `#8a9cc4`/`#5a4434` · 0,75 | `#f0b483` · 0,0010 · 0,0020 | 1,1 | +0,10 · 1,12 · 1,08 | aan < 4° · 20% · 0,50 |
| blauwe uur 21-22 | `#ff8a6a` · 0,6 · 1° | `#34488a`/`#2a2430` · 0,55 | `#3e4a72` · 0,0010 · 0,0016 | 1,4 | −0,04 · 1,02 · 1,08 | aan · 40% · 0,40 |

Lineair interpoleren in speltijd (speldag 4 uur, `stad-game.js:32-46`, tijd van de server). Weer als vermenigvuldigers
(`stad-sfeer.js:83-98`): bewolkt zon × 0,35, hemisfeer × 1,15, schaduwintensiteit 0,6; regen zon × 0,2, mist × 2, verz. −0,15,
nat 1; mist mist × 4; sneeuw verz. −0,2, witte daken. Maashaven 20% vaker bewolkt.

### 5.7 Water en nat weer
Natte straat (`nat` 0..1): albedo × `lerp(1, f, nat)` (klinker 0,70, asfalt 0,75, tegel 0,80, gevel onderste 0,6 m 0,92), glans
40 → 90 met sterkte 0,6·nat, fresnel naar de omgevingskaart, nachtkaart × (1 + 0,8·nat); plassen uit ruis in wereldcoördinaten
(drempel 0,62, harde rand) met de lampstreep. Opdrogen 10 spelminuten, plassen 20. Regen 500 / 900 / 1.200 / 1.600 strepen per
stand als één `InstancedMesh` rond de camera. Alles via uniforms.

### 5.8 Gebouwen uit een bouwdoos (`bouw/gevel.js`)
- Eén grammatica voor alle stijlen: lagen (bg, bel-etage, verdiepingen, top), assen recht boven elkaar, deur-as uit de stijl,
  modules per vak, muurvlak met gaten, plint, lijsten, bekroning, dak, zijmuur alleen boven de buur, hoekpand met zijgevel.
  Maten in hele texels waar iets een atlasvak heeft. Variatie op drie niveaus met eigen zaad (straatwand, pand, detail).
- **Geometrie alleen als iets ≥ 12 cm uitsteekt of ≥ 2 texels breed is**; roeden, panelen, voegen, brievenbussen in de textuur.
  Plafond per module (driehoeken LOD0): **raam ≤ 30** (dagkant 3 vlakken, kozijnring, tussendorpel, lekdorpel, glas met roeden;
  strek +6), voordeur 28, winkelpui per as 40, kroonlijst 34, trap-/hals-/klok-/tuitgevel 165/96/98/80, dakkapel 40, erker 40,
  werfkelder 90, galerij per laag 12 + 2 per woning. Type-gemiddelden: grachtenpand 750 (max 1.190), werfpand 470-1.280,
  portiekflat per portiek 790, galerijflat 10 lagen × 100 m 2.250, kantoortoren per volume 1.300-2.000, havenloods 200-250.
- **LOD1** = doos per pand met cellen uit de trimsheet en silhouet van de bekroning, 24-75 driehoeken; tevens schaduwproxy.
  **LOD2** = silhouet per blok samengevoegd per superchunk.
- **Overgangen zonder dither**: LOD0 → LOD1 waar de dagkant (0,16 m) kleiner wordt dan één spelpixel, + 10%:
  `d = s·H/(2·tan(fov/2))`, dus laag 50 m, midden 58 m, hoog 69 m, ultra 83 m. Torens en stations kiezen op schermhoogte.
- **Stijlen** (`stijlen.json`): Ams gracht, pakhuis, lijst/hals/klok/trap 45/25/15/15%; Utr werfhuis (lijst 55, tuit/trap 20,
  gepleisterd 20, stadskasteel 5%), steeghuis, arbeidershuis, herenhuis; Rdam wederopbouw winkelstrook, galerijflat, woonschijf,
  portiek, Delfshaven (7-12 m breed, geen trapgevels), loods, en de **vier torenstijlen** stapel, scheef, slank, noordoever.
- **Deuren**: `{x,y,z,ry,b,h,soort,pand,binnen}`; soorten `decor` (dicht, "Aanbellen"), `hal`, `binnen`, `eigen`, `kelder`.
  Betreedbare deuren hebben een gat, een deurblad als instance dat 0,3 s naar binnen draait, en een sas van 1,25 × 1,5 m.
- Alles "in de geest van": geen echte namen op gevels, geen logo's of huisstijlen. Namen van bakens komen uit ontwerp 05.

## 6. Personages in 3D
### 6.1 Model
Low-poly **afgeschuinde blokken** (lofts van achthoekige ringen langs het bot, afgeronde doos als hoofd), in code gebouwd uit de
`persoonSpec` van ontwerp 06 (`wezens/vorm.js`, `persoon3d.js`). Cartoon via toonstap (twee banden, overgang één pixel),
randlicht en de contour uit de nabewerking.

| # | bot | ouder | kop (m, bij 1,80) | lengte |
|---|---|---|---|---|
| 0 | bekken | - | 0,95 | 0,10 |
| 1 | romp | bekken | 1,02 | 0,44 |
| 2 | hoofd (met nek) | romp | 1,47 | 0,33 |
| 3-4 / 5-6 / 7-8 | bovenarm / onderarm / hand L/R | | 1,44, x ±0,20 | 0,30 / 0,26 / 0,18 |
| 9-10 / 11-12 / 13-14 | bovenbeen / onderbeen / voet L/R | | 0,92, x ±0,09 | 0,44 / 0,42 / 0,24 |

- Aanhechtpunten `greepR`, `greepL`, `rug`, `kruin`, `oog`. Per vertex `aBot` (2 × `Uint8`) en `aGew` (`Uint8`): alleen
  gewrichtsringen 50/50 of 70/30, de rest 100%. `lengte` schaalt botlengtes (niet het hoofd), `bouw` de ringbreedtes.
- **Driehoeken LOD0 ≤ 2.000** (grens 2.400): romp 260, armen 2 × 120, handen 2 × 60, benen 2 × 130, voeten 2 × 70, hoofd 240,
  gezichtsvlakjes 24, haar 100-400, kleding 0-450.
- **Persoonstextuur 256²** (geschilderd op een `OffscreenCanvas` met dezelfde functies als `persoon-svg.js`): lijf en kleding
  ±128 texels/m, gezicht ±300, flipboek met 4 ogen, 6 wenkbrauwen en 8 monden (uv-verschuiving per stand), haar en
  hoofddeksel, materiaalkanaal in alfa. Patronen (denim, krijtstreep, ruit, camouflage, quilt) op het pixelraster.
- **Kleding**: kleur en patroon altijd in de textuur; een vorm alleen bij een ander silhouet. Eén tabel `SNIT3D` met de
  **54 snitten** uit de catalogus: 23 kledingvormen en 12 haarvormen in code. Jasschil = lijf 1,5 cm opgeblazen.
- **Eerste persoon**: eigen handen (onderarm en hand, 5 botten per kant, ±650 driehoeken), na de wereld met eigen camera
  (60°), diepte gewist, geen schaduw; alleen zichtbaar bij een handeling.

### 6.2 Animaties
Clips als sleutels per bot in `wezens/clips.js`, bij het laden op 30 beelden/s **gebakken in één botTextuur** (RGBA16F, 15 botten
× 3 texels per beeld, ±58 clips, ±0,8 MB). LOD0 mengt op de CPU (0,15 s, twee lagen benen/bovenlijf, IK) en schrijft een eigen rij;
LOD1 en LOD2 lezen gebakken beelden. Bronnen: een **generator** `cyclus({pas, tempo, heupzwaai, armzwaai, voorover, knieHef})` voor
lopen, rennen, sprinten, sluipen en achteruit (fase = afgelegde weg/paslengte, geen glijdende voeten); sleutels in code voor korte
handelingen; tweebots-IK voor treden, stuur, deurgreep, toonbank; de clipbank-pagina `scripts/stad2/clips.html`; ±12 moeilijke clips
uit Quaternius (CC0) via `neem-over.js`. Geen Mixamo. Lijst: advies 06 §3.4 (staan, bewegen, springen/vallen, voertuig, zitten,
klussen, bovenlijf, vechten, de 9 emotes). Gezicht: knipperen elke 2-6 s, mond volgt praten, hoofd kijkt mee (±70°, ±25°).

**Snelheden**: lopen 2,0 m/s (paslengte 1,0, dubbele pas 1,0 s), rennen 5,5 (0,66 s, romp 8° voorover), sprinten 7,5 (0,55 s, met
uithoudingsvermogen), sluipen 1,2 (1,4 s), optrekken in 0,15 s.

### 6.3 Detailniveaus en menigte
| | LOD0 | LOD1 | LOD2 |
|---|---|---|---|
| afstand (× LOD-factor) | < 12 m, speler altijd | 12-45 m | 45-120 m, verder niet tekenen |
| hoeveel | laag 3, midden 4, hoog 8, ultra 12 | rest tot 45 m | rest |
| driehoeken | ≤ 2.000 | ≤ 450 (algemeen lijf, 6 haar/hoedvormen per instance aan of uit) | ≤ 90 (6 starre delen) |
| textuur | eigen 256² | vak 64² in een atlas (telefoon 512², desktop 1024²) | 4 kleuren per instance |
| bijwerken | elk beeld | 30 Hz | 10 Hz |
| schaduw | ja (hoog), anders blob | < 25 m op hoog, anders blob | blob |
| calls | 1 + 1 per figuur | 1 + 1 voor allemaal | 1 voor allemaal |

Bij het laden 40 unieke personen (telefoon 24) uit de catalogus, vaste zaad per stadsdeel en tijd (pakken bij het station,
werkkleding in de haven); elke voorbijganger is er één met een kleine tint in broek en jas. Spelers en missiefiguren krijgen
altijd een eigen persoon. Telefoon midden (50 voorbijgangers): ±34 k driehoeken, 11 calls, ±0,3 ms CPU.

### 6.4 Voorbijgangers
Lopen over de stoepgraaf, rechts houden (0,4-0,8 m van de middellijn), tijd-tot-botsing-kracht op 10 Hz, oversteken bij zebra's,
stilstaan bij etalages en bankjes. < 30 m met muurtest, verder alleen over de lijnen. Dichtheid uit `kaart.json` per kern
(overdag 6-10 per 100 m stoep, buiten een kern 1-3) × dag/nacht/weer. Gedrag (getuigen, politie, bewoners) uit ontwerp 05.

## 7. Voertuigen
### 7.1 Modellen
Per soort één **zijprofiel** van ±16 punten met **wielkasten** (halve cirkel van 6 segmenten, straal wiel + 0,04) en afschuining 0,04,
geëxtrudeerd met de bovenrand 0,03 naar binnen; de **kas** als tweede profiel, onderaan 0,06 en bovenaan 0,16 smaller (intrekkende
ruiten). Onderdelen (voorkant, achterlichten, velgen, bumpers, extra's) samengevoegd tot één geometrie per variant (±40 varianten).
Lak via vertex-alfa (1 hoofdkleur per instance, 0,5 tweede kleur, 0 vast), palet met straatgewichten (grijs 24, zwart 20, wit 18,
blauw 12, zilver 10, rood 7, groen 4, overig 5%). Politie wit met donkerblauwe band en gele blokjes, geen bestaand logo. Geen pick-up.
Driehoeken LOD0 1.000-1.400 / LOD1 220-280 / LOD2 36 (tram 3.000/600/60). **Tekenen**: één `BatchedMesh` (`glas`-programma)
voor alle voertuigen, wielen < 25 m als één `InstancedMesh`; LOD0 < 25 m, LOD1 25-90 m, LOD2 90-220 m, eigen auto altijd LOD0.

### 7.2 Rijmodel "koers volgt neus", 60 Hz
```
toestand x, z, ψ (neus), θ (rijrichting), v, ω;  invoer gas g, rem r, stuur s, handrem h
s_toets  → volgt doel met 7/s, terug met 10/s; stick direct, dode zone 12%
δmax(v)  = 34° / (1 + |v|/9);   ω_kin = v·tan(s·δmax)/wielbasis;   ω_max = ay_max·grip/max(|v|,1)
ω        = clamp(ω_kin, ±ω_max);  handrem: ω = ω_kin·1,25
θ       += hoekverschil(ψ, θ)·min(1, Kg·grip·dt)            // Kg 12 normaal, 2,5 met handrem: driften
a        = g·a0·(1 − (v/vmax)²) − r·rem·sign(v) − 0,6·sign(v) − 0,0012·v·|v|
```
| soort | a0 | vmax km/u | 0-50 s | rem m/s² | ay_max | Kg |
|---|---|---|---|---|---|---|
| stadsauto / hatchback / sedan | 5,2 / 6,0 / 6,2 | 130 / 150 / 165 | 2,8 / 2,4 / 2,3 | 9 | 10 / 11 / 10,5 | 12 / 12 / 11 |
| SUV / bestelbus / sportwagen / politie | 5,6 / 4,2 / 8,5 / 6,6 | 150 / 130 / 210 / 170 | 2,6 / 3,5 / 1,7 / 2,2 | 8,5 / 7,5 / 11 / 9,5 | 9 / 7,5 / 13 / 11 | 10 / 9 / 14 / 12 |
| bromscooter / snor / fiets | 4,5 / 4,5 / 2,2 | 45 / 25 / 22 (sprint 27) | - | 6 / 6 / 4,5 | 7 / 7 / 5 | 16 / 16 / 18 |

Grip: asfalt 1,0, klinkers 0,92, tramrails 0,8 (fiets onder < 30° = vallen), nat × 0,75, sneeuw × 0,5. Achteruit max 7 m/s. Weergave:
kap duikt 2° bij remmen, helt tot 3° in de bocht; scooter en fiets kantelen tot 30°. Schade: vmax × (1 − 0,35·motor), Kg × (1 − 0,3·voor).
Garage-upgrade +8% a0 en vmax per stap (max 3). **Telefoon**: richtingstick (auto stuurt naar de stickrichting, uitslag = gas), Rem en
Handrem rechts; opties "Knoppen" en "Kantelen". Rijhulp op telefoon: zonder stuurinvoer binnen 20° van de strook draait ψ hooguit
0,5 rad/s mee; uit bij handrem en vanaf 3 sterren. Boot: stuwkracht, waterweerstand, sloep 35°/s, golffunctie gedeeld met de shader.

### 7.3 In- en uitstappen, botsen, schade
Instapactie binnen 2,2 m van een instappunt; **instappen 0,8 s** (gas en sturen vanaf 0,5 s), carjacken 1,6 s (+0,6 ruit), uitstappen
0,6 s, boven 30 km/u eruit springen (rol 1 s, 5-15 gezondheid); fiets en scooter op/af 0,35 s; F 0,25 s gebufferd. Botsen: OBB-SAT en
impuls met massaverhouding (e 0,25, tram en muur oneindig). Schade per zone 0-100: `(Δv_normaal − 3)·4·factor`; 25-59 deuk (3 cm +
donker masker), 60+ kapot (bumper hangt 8°, lamp uit); rook ≥ 60, vuur ≥ 90 (8 s), als één instanced deeltjeslaag. Geraakt verkeer
4 s fysiek, dan terug over een spline van 1,5 s.

### 7.4 Verkeer
- Rijstrookgraaf uit §3.4. **IDM** (`a = a·[1 − (v/v0)^4 − (s*/s)²]`): auto T 1,2 s, a 2,0, b 2,5, s0 2,0; bestelbus T 1,4; fietser
  v0 4,5-6,5, T 1,0; tram v0 8,3 (stad) / 13,9 (boulevard), T 2,0, s0 4,0.
- **Voorrang via reserveringen**: op 25 m voor de streep `[t_in, t_uit]` per beweging; nee bij een conflicterende reservering die
  `[t_in − 1, t_uit + 1]` raakt, een wachtende van rechts binnen 15 m, geen ruimte op de uitgang (lengte + 2 m) of geen groen; nee
  = virtuele voorganger op de streep. Impasse: wie het langst wacht na 2 s; > 8 s alleen voertuigen óp de kruising; > 20 s buiten
  beeld terug in de pool. Op `gelijk` gaat de tram altijd voor.
- **Stoplichten** uit de spelklok: `fase = (klok + offset) mod cyclus`; boulevard A groen 22, geel 3,5 (afslaand 3), alles-rood 2,
  B groen 18; fietslicht geel 2; tram vraagt groen 8 s vooraf; groene golf offset = afstand/13,9. Fietsers door rood 4% als er niets
  nadert binnen 30 m.
- Geen rijstrookwissels voor AI, behalve bij het inrijden van een 2 × 2-stuk de strook voor de volgende afslag.
- Simulatie < 60 m op 60 Hz, 60-220 m op 10 Hz langs de strook; verschijnen buiten beeld én > 80 m, verdwijnen > 200 m achter de
  camera. Dichtheid per 100 m strook: woonstraat 0,5, gracht 0,7, stad 1,0, boulevard 1,4, Ring 1,8; × 0,4 's nachts, × 1,3 in de spits.
- **Fietsers** als menigte op een eigen fietspadgraaf (omafiets 55, e-bike 20, bakfiets 8, race 7, met kind 10%), groepjes van 2;
  Domstad 45% van het verkeer, golf van 30 fietsers na elke trein. Trams op vaste lijnen, 20 s bij haltes. Watertaxi en pont als veren.
- **Parkeren**: vakken uit het profiel, 60-75% bezet overdag, 85% 's nachts, als instances in de batch; binnen 8 m en een handeling
  wordt een instance een echt voertuig, terug als je 150 m weg bent en hij heel is. AI parkeert in 4 s (drie bezierstukken).

## 8. Camera's en besturing
### 8.1 Eén controller, drie profielen
Elk profiel geeft per beeld `{draaipunt, yaw, pitch, afstand, schouder, vfov, near}`; camera = draaipunt + schouder, dan `afstand`
terug langs (yaw, pitch). **Overgang** = beide profielen elk beeld uitrekenen en mengen met `smootherstep`; afstand logaritmisch,
yaw via de kortste hoek, bolbotsing ook tijdens de overgang. Boven ↔ derde **0,60 s**, derde ↔ eerste **0,30 s**, boven ↔ eerste
0,75 s via derde. Tijdens de overgang telt kijkinvoer niet, lopen wel. Instelling "Camera wisselen: vloeiend / direct" (direct =
ditherwipe 0,12 s). V: boven → derde → eerste → boven.

**Beeldhoek horizontaal** (Hor+): de speler kiest de horizontale hoek op 16:9 (`hRef`), `vRef = 2·atan(tan(hRef/2)/1,778)`; breder
scherm houdt `vRef` tot het plafond `hMax`; staand een eigen verticale waarde.

| | boven (2,5D) | derde persoon | eerste persoon |
|---|---|---|---|
| draaipunt | voeten + 1,2 m + vooruitkijken v·0,3 s (max 3 m) | voeten + 1,55 m | oog 1,68 (sluipen 1,15), 0,10 m voor het hoofd |
| afstand / zoom | 36 m (18-60, × 1,12 per klik) | 3,6 m (2,4-5,0) | 0 |
| pitch / grenzen | 52° (40-65) | 10° omlaag; −30° tot +65° | 0°; ±80° |
| schouder | 0 | 0,55 m rechts (Q wisselt) | 0 |
| vfov liggend 16:9 / telefoon liggend | 34° / 34° | 55° (h 86°, schuif 75-95) / 52° | 59° (h 90°, schuif 70-105) / 58° (h 100°, plafond) |
| staand | **standaard**: 42°, afstand 50 m | 70°, afstand 5,0, pitch 16°, schouder 0,2 | 80°, melding "draai je telefoon" |
| demping (k, halvering) | draaipunt 10 (70 ms), yaw 12, zoom 8 | draaipunt hor 18 / vert 8, kijken direct, zoom 10 | vert 14 (alleen treden), kijken direct |
| botsing | doorkijk-dither | bol 0,22 m, erin direct, eruit k = 4; min 0,8 m | bol 0,15 m om het hoofd |
| meedraaien | nee | telefoon en controller na 2,0 s, max 60°/s; pc uit | nee |
| in de auto | 30 m, pitch 45°, vooruit v·0,6 s (max 12 m) | 6,5 m achter, draaipunt 1,2, pitch 12°, vfov +4°, yaw volgt k = 3 na 1,0 s | 1,25 m boven de weg, vrij ±110°, terug na 1,5 s |
| binnen | poppenhuis: pitch 55°, 14 m, geen plafond | 2,6 m (1,8-3,2), pitch 8°, schouder 0,4 | als buiten |

Demping overal `x += (doel − x)·(1 − exp(−k·dt))`. Hoofdbeweging standaard 0 (schuif tot 1,5 cm), nooit rol; schudden alleen als
stoot (gedempte sinus 0,25 s, max 0,15 m / 1,5°, schuif 0-100%, standaard 60%), in eerste persoon nooit doorlopend. Richtstip in
eerste persoon. **Standaard stand**: staande telefoon boven, liggende telefoon en desktop derde; de keuze wordt onthouden.
Minikaart toont de drie grote bakens altijd als kompas.

**Smalle straten**: bolbotsing tegen gevels, binnenmuren, plafonds, bruggen (niet tegen mensen, auto's, palen, bomen: die
ditheren binnen 1,5 m); snorharen op ±25° (k = 6); steeg (vrij < 1,2 m): schouder naar de ruime kant, pitch +8°; vrij < 0,6 m:
camera op de schouder, poppetje weg, terug bij 1,0 m; binnen nooit hoger dan plafond − 0,25 m; draaipunt nooit in een muur.
**Doorkijk in de bovenstand**: wat tussen camera en speler staat wordt binnen een cirkel van 11% van de beeldhoogte weggedithered
(2 × 2), daken van panden naast een steeg in hun geheel; op de werf zakt de camera 30%.

### 8.2 Invoer zonder vertraging (`invoer/invoer.js`, de enige plek met luisteraars)
1. **Knoppen** met `e.timeStamp` in een wachtrij; per sim-stap `gedrukt` (minstens één keer neer sinds de vorige stap), `vast`, `los`.
   Acties starten bij **neer** (`keydown`, `pointerdown`), nooit bij `click` of loslaten; `e.repeat` telt niet.
2. **Kijken** (movementX/Y, vingerverschuiving, wiel) optellen in de luisteraar, één keer per beeld leegmaken, toepassen na de
   interpolatie vlak voor het tekenen. Lopen gebruikt de yaw van het begin van de stap.
3. Doel: **invoer tot beeld ≤ 1 beeld plus de render**.
4. Passieve luisteraars behalve waar `preventDefault` nodig is (`keydown` Space/pijlen/Tab/F3, `wheel` op het canvas,
   `contextmenu`, `gesturestart`); CSS `touch-action:none; user-select:none; -webkit-touch-callout:none;
   -webkit-tap-highlight-color:transparent`; `width=device-width`.
5. Elke vinger hoort bij één bediening (`setPointerCapture`), `pointercancel` = nul; geen layout lezen in `pointermove`.
6. Alles los bij `blur`, verbergen, menu, lock kwijt, minispel. Pointer lock in de `pointerdown`-handler met `unadjustedMovement`,
   terugval zonder; lock kwijt = pauzemenu; sprongen > 400 px weggooien.
7. **Toetsen op `e.code`**, labels uit `navigator.keyboard.getLayoutMap()`, instelling QWERTY/AZERTY. Geen Ctrl-combinaties.

**Toetsen**: lopen WASD/pijlen · rennen ShiftLeft (vasthouden of wisselen) · actie E of linkermuis als de muis vastzit, E 0,35 s
vasthouden = keuzerad · in/uit F · sluipen C · vechten linker-/rechtermuis, Space blokkeren · auto W/S/A/D, Space handrem, H toeter ·
camera V (Shift+V terug) · bovenstand draaien rechtermuis slepen of Q/R 45° · schouder Q (derde) · zoomen wiel of +/− · achterom
middelste muisknop · telefoon J of Tab · kaart M · pauze Esc · keuzes 1-4 · debug F3. Bovenstand: klik = lopen naar dat punt.

**Telefoon liggend** (844 × 390 CSS-px + safe area): 20 px dode strook langs de randen; stickzone linker 45%, onderste 65%, stick
waar de duim landt (voet 56 px, knop 26, dode zone 12%, > 85% = rennen, voet schuift mee na 1,4 × straal), in rust vaag zichtbaar;
kijkzone de rest; knoppen vanaf rechtsonder: Actie 72 px op (92, 84) met label, Ren 56 px op (190, 52), situatieknop 56 px op
(70, 186); trefvlak 1,2 ×; vegen vanaf een knop wordt kijken; bovenaan 44 px camera en telefoon. Tik in de wereld is alleen actie als
het de huidige actie is binnen 3 m. **Staand** (390 × 844): stickzone linker 50%, onderste 42%; Actie 72 px op (64, 132), Ren 56 px op
(150, 64), situatieknop op (40, 236); in de bovenstand tikken-om-te-lopen. **Controller**: standaardindeling (advies 08 §3.6).

**Instellingen** (`kern/instellingen.js`): kijken muis 0,12°/px, vinger 0,30/0,22°/px, controller 200/140°/s (alle ×0,25-4),
omkeren per apparaat, beeldhoek derde 86° / eerste 90°, hoofdbeweging 0%, schudden 60%, meedraaien, camera vloeiend/direct,
rennen-modus, knopgrootte 85-130% en spiegelen.

## 9. Binnenruimtes
Lijst en soorten (B, H) uit ontwerp 05. Bron `bron/stad2/binnen/<id>.json` (kamers, deuren, ramen, meubels uit de interieur-bouwdoos,
lichtbronnen, plekken), gebakken licht in de vertexkleur. Budget per interieur ≤ 40 k driehoeken, ≤ 30 calls, ≤ 3 MB, **dezelfde
programma's als buiten** (lampen binnen zijn gebakken of komen uit de pool). Voorladen vanaf 25 m van de deur in de worker. Overgang:
de figuur loopt het sas in (0,5 s), ditherwipe naar zwart 0,35 s, scène wisselen, wipe terug; totaal ±1 s; niet klaar: zwart met
laadteken, na 2 s "Even geduld". Wat toch nieuw gecompileerd moet worden, gebeurt in de zwarte fase. Binnen is een eigen `THREE.Scene`;
de stad blijft in het geheugen maar wordt niet getekend of gesimuleerd (politie en missies op 2 Hz). Ramen tonen een pixelbeeld van
buiten, gekleurd door de LUT. Hooguit 2 interieurs in het geheugen; weg na 60 s buiten.

## 10. Geluid en HUD-koppeling
Web Audio, maximaal 16 stemmen, `PannerNode` binnen 40 m (HRTF alleen desktop); sfeerlagen per stadsdeel en tijd, gemengd op afstand tot
de zonegrens; klokkenspel van de Domtoren elk kwartier; muziek als lussen (OGG, 60-90 s); start na de eerste aanraking. HUD is DOM
(UI-ontwerp), bijgewerkt alleen bij verandering, ≤ 1 ms per beeld. Minikaart: `kaart-256.png` met markers in een canvas van 160 px op
10 Hz; de drie grote bakens als kompas aan de rand.

## 11. Prestaties
### 11.1 Budgetten per stand (hard, gecontroleerd door `meet.js`)
| | laag (telefoon) | midden (telefoon) | hoog (telefoon hoog, laptop) | ultra (losse GPU) |
|---|---|---|---|---|
| voorbeeld | iPhone XR, Galaxy A51, Redmi Note 9 | iPhone 12, Galaxy A52 | iPhone 15, Pixel 8, Iris Xe, M1 | GTX 1060 en beter |
| spelpixels korte kant (bereik regelaar) | 330 (300-360) | 390 (330-420) | 420 telefoon (360-420), 450 desktop | 540 |
| fps | 30 | 30 | 30 telefoon (60 op keuze), 60 desktop | 60 |
| calls totaal (hoofd + schaduw + post, multi_draw = 1) | 60 | 95 | 125 | 180 |
| GL-draws zonder multi_draw | 120 | 160 | 220 | 320 |
| driehoeken hoofdpas / schaduw | 110 k / 30 k | 170 k / 45 k | 330 k / 90 k | 600 k / 180 k |
| CPU per beeld, warm (na 15 min) | ≤ 10 ms | ≤ 8 ms | ≤ 6 ms | ≤ 6 ms |
| three.js `render()` CPU p95 | 3 ms | 2,5 ms | 2 ms | 2 ms |
| GPU-geheugen (eigen telling) | ≤ 80 MB | ≤ 110 MB | ≤ 200 MB | ≤ 300 MB |
| JS-heap | ≤ 90 MB | ≤ 110 MB | ≤ 160 MB | ≤ 200 MB |
| programma's | ≤ 24, gelijk op laag, midden en hoog | | | ≤ 26 |
| mensen LOD0 / getekend | 3 / 30 | 4 / 50 | 8 / 80 | 12 / 140 |
| rijdende auto's / fietsers + scooters | 12 / 15 | 22 / 30 | 35 / 45 | 45 / 70 |
| LOD-factor / chunkringen | × 0,7 | × 0,85 | × 1 | × 1,3 |
| regen | 500 | 900 | 1.200 | 1.600 |

**CPU telefoon midden (8 ms)**: speler, voertuigen, botsen en vloer 0,5 · verkeer en fietsers 1,0 · voorbijgangers 1,0 · animatie
0,8 · routes 0,5 (wachtrij) · culling, LOD, chunks, uploads 1,2 · three.js render 2,5 · HUD 0,5. Nav + botsen samen ≤ 1,3 ms, bij
5 sterren ≤ 2,2 ms; geen navigatie-aanroep > 2 ms per beeld. **Rekenvoorbeeld calls midden, hoofdpas**: opaak 1, glas 1, water 1,
silhouet 1, lucht 1, props 16, voertuigen 2, mensen 4 + 1 + 1, blob 1, additief 2, regen 1, speler 1, post 1 = 35 (marge tot 60);
schaduw (bij een update): opaak-proxy 1, props 8 = 9.

### 11.2 Samenvoegen en instancing
- **Snelle route** (`WEBGL_multi_draw`, Chrome, Edge, Safari 15+): één `BatchedMesh` per programma (`opaak`, `glas`, `water`) voor de
  hele geladen wereld plus één voor LOD2-silhouetten; onderdeel = vak (64 m) × LOD; slots in drie maten (8 k, 24 k, 64 k vertices),
  vaste pool per stand; laden = slot pakken, `setGeometryAt`, `setVisibleAt`; nooit `optimize()` of `setGeometrySize()` tijdens het
  spelen; `perObjectFrustumCulled`, `sortObjects` (voor naar achter). Voertuigen in één BatchedMesh.
- **Basisroute** (Firefox en elke browser zonder de extensie, wordt eerst gebouwd): de worker voegt LOD0-vakken per chunk en LOD1 per
  2 × 2 chunks samen tot gewone meshes; voertuigen als `InstancedMesh` per soort en LOD. ±40 GL-draws voor gebouwen en water.
- **Props**: één `InstancedMesh` per vorm voor de hele wereld in twee sets (`nabij` < 60 m met schaduw, `ver` 60-180 m: kaartjes of
  ≤ 12 driehoeken), op 4 Hz opnieuw gevuld (`count` en `addUpdateRange`); ±12 + 4 calls.
- `new THREE.Mesh` in de wereld alleen voor: speler, eigen voertuig, mensen LOD0, lucht, post, handen. Statisch: `matrixAutoUpdate = false`.

### 11.3 LOD en culling
| | LOD0 | LOD1 | LOD2 |
|---|---|---|---|
| gebouwen | < pixelgrens dagkant (50-83 m, §5.8) | tot 320 m (aan) / 352 m (uit) | tot 1.500 m |
| props | klein < 50 m, groot < 60 m | bomen als kaartjes tot 220 m | weg |
| water | vol | zonder glinstering | vlakke kleur |
| bakens | altijd LOD1-detail tot 1.500 m | | |

Frustum culling per onderdeel met bol en doos uit de kop. Geen occlusie per blok bij de lancering. Wisselen met 10% marge en
0,5 s minimale tijd; geen dither voor gebouwen, wel 0,3 s voor bomen en mensen.

### 11.4 Kwaliteit die zichzelf instelt (`kern/kwaliteit.js`)
- **Plafond bij de start**: context met `failIfMajorPerformanceCaveat` (lukt niet: "Je toestel kan de stad niet tekenen" + klikspel);
  GPU-naam (Adreno 5xx, 610-612, Mali-G52/G57 MC1-2, PowerVR → laag; Adreno 615-620, Mali-G72 MP3+, G76, G68 → midden);
  `deviceMemory ≤ 2` of ≤ 4 kernen → laag, `= 4` → hoogstens midden; iOS met Safari ≤ 16 → laag; batterij < 20% → één lager.
- **Begin**: de stand die dit toestel de vorige keer 60 s stabiel haalde (`localStorage['stad2.stand']`, opnieuw bij een andere GPU of
  engineversie); anders een meting ná compileren en uploaden (1,2 s, eerste 10 beelden weg, mediaan ≤ 18 ms hoog, ≤ 28 ms midden).
- **Meten per beeld**: `werk` (CPU in de rAF-callback), `gemist` (interval > 1,5 × doel), `gpuVrij` (`fenceSync` + `flush`, één vsync
  later `SYNC_STATUS`).
- **Regels** (vensters van 2 s, eerst resolutie op de ladder, dan de stand): omlaag bij ≥ 3 gemist of p90(werk) > 0,9 × budget twee
  vensters lang; paniek (5 beelden > 66 ms) twee treden direct; omhoog na 12 s zonder gemist, p90 < 0,55 × budget en `gpuVrij` ≥ 90%;
  proeftijd 8 s, terugval = blokkade 60 s, dan 120, 240, 480 (max 10 min); twee blokkades op dezelfde tree = plafond voor de sessie;
  ≥ 3 s tussen wissels; niet tijdens achtervolging, filmpje, minispel of laden. Low Power Mode (rAF stabiel 33 ms, werk laag): geen
  stap omlaag, één melding.
- **Wat de regelaar mag draaien**: alleen resolutie, LOD-factor, schaduwdoos, aantallen mensen, verkeer en regen. **Nooit**
  programma's: schaduw uit en ultra alleen via het pauzemenu achter een laadscherm. De keuze van de speler is het plafond.

### 11.5 Laden zonder haperen
Zie §3.5. Objectpools voor mensen, auto's, deeltjes; rendertargets alleen `setSize`; `ImageBitmap.close()` na upload; 2D-canvassen na
gebruik op 1 × 1; renderer `{antialias:false, depth:false, stencil:false, alpha:false, powerPreference:'default'}` (diepte zit in het
rendertarget); `checkShaderErrors = false` buiten `?debug=1`.

### 11.6 Meten
- Debugpaneel (F3, `?debug=1`): fps, beeldtijd p50/p95, tijd per systeem, calls, GL-draws (omwikkelde `gl.draw*`), driehoeken,
  programma's, geometrieën, texturen, GPU-som, heap, chunks per laag, aanvragen in de lucht, workertijd, uploadbytes, gatmeter
  (speler in een chunk zonder `n`), laatmeter, stand en resolutie. `renderer.info.autoReset = false`, zelf resetten per beeld.
- `scripts/stad2/meet.js` (Playwright): routes gracht lopen, boulevard rijden, werf, bovenstand rond de Dom, Ring rijden, grenszigzag,
  snelreizen, duurtest 20 min; telefoonprofiel met 4 × CPU-vertraging; extra runs **zonder multi_draw**, **lektest** (3 km heen en
  terug: geometrieën en texturen ± 2, heap + ≤ 10%), **programmatest** (camera, dag-nacht, regen, binnen en buiten: `programs`
  gelijk). Faalt boven het budget van midden.
- Echte toestellen per mijlpaal (lijst in "Hoe we testen"). SwiftShader zegt niets over GPU-tijd.

### 11.7 Geheugen, contextverlies en crashes (`kern/context.js`)
Eigen boekhouding van elke upload (attributen, indexen, textuur × 1,33, rendertargets, schaduwkaart); boven 90% van het plafond eerst
de `n`-ring kleiner, dan de verste trimsheet weg, dan een stand lager. Eén WebGL-context per pagina (ook de 3D-voorvertoning).
`webglcontextlost`: lus pauzeren, bewaren, "Beeld wordt hersteld"; `restored`: atlassen uit de HTTP-cache, ring 0-1 uit de worker,
compileren achter het scherm, omgevingskaart en schaduw opnieuw; doel ≤ 2 s; geen herstel binnen 3 s of twee keer binnen 60 s:
herladen op één stand lager. Verborgen > 30 s: `m` buiten beeld en ongebruikte trimsheets vrijgeven. **Crashwacht**:
`localStorage['stad2.start']` bij de start, wissen na 60 s; staat hij er nog, één stand lager en LOD0-ring 1 × 1; twee keer: laag
met uitleg. Debug: `?verlies=10`.

## 12. Wat we overnemen
| bestand | wat we overnemen | waar |
|---|---|---|
| `stad-game.js` | speltijd (`:32-46`), botsen met glijden, "vast = naar vrije plek" | `licht.js`, `botsing.js` |
| `stad-gfx.js` | idee `GB`, vertexkleur-AO, hysterese en "warm na een sprong" (`:451-485`) | `bouw/gb.js`, `chunks.js` |
| `stad-cam.js` | inschuiven bij een muur, over de schouder, kijkrichting in de auto | `camera/profielen.js` |
| `stad-map.js` | A* met stempelbuffers en gladtrekken, cirkels in emmers, rechts rijden met offset | `nav.js`, `botsing.js`, `wegennet.js` |
| `stad-leeftijd.js` | inhoud van het gezicht (monden, oogleden, wenkbrauwen, rimpels, baard, bril) als textuurinhoud | `persoontextuur.js` |
| `stad-cars.js` | SAT en impuls (`:148-236`), klem-ladder, versuft, alarm, hitte, weergrip, verschijnen buiten beeld, camera-relatieve stick | `rijden.js`, `schade.js`, `verkeer.js` |
| `stad-sfeer.js` | weerplan (`:19-78`) en vermenigvuldigers (`:83-98`) | `weer.js` |
| `stad-police.js` | toestanden zien, laatst bekende plek, zoeken | via ontwerp 05 |
| `stad-sfx.js`, `stad-emote.js` | effectgeluiden, 9 emotes | `geluid.js`, `clips.js` |
| proef `proef-stad/` | `GB`, `pand()` als basis van `gevel.js`, raam van 26 driehoeken, watershader, lichtpoelshader, `zetTijd()` | `bouw/`, `beeld/` |

## 13. Risico's en plan B
| risico | kans | plan B |
|---|---|---|
| Telefoon-GPU haalt 30 fps niet | middel | regelaar naar 300 spelpixels; daarna de sessie zonder zonschaduw starten; meten in mijlpaal 1 op echte toestellen |
| iOS sluit de tab (geheugen) | middel | plafonds 80/110 MB, eigen telling, crashwacht, verborgen = vrijgeven |
| Worker haalt 15 ms per chunk niet (recepten) | middel | bouwscript levert dezelfde geometrie kant-en-klaar in `n` (zelfde `gevel.js`) |
| BatchedMesh neemt `Int16` niet over | laag | posities `Float32` (+40% geometrie) |
| Kaartinhoud kost te veel tekenwerk | hoog | blokken vullen zich uit stijl en veelhoek; handwerk alleen in de kernen; rest als LOD2-decor achter bouwhekken |
| Bovenstand kruipt | middel | 20° en afstand × 1,7, of orthografisch met ditherwipe als overgang |
| Personage oogt stijf | laag | meer ringen per gewricht, IK op voeten |
| `HalfFloat`-rendertarget ontbreekt | laag | 8-bits target, gloed sterkte 0 |
| Verkeer loopt vast | middel | impasseregels §7.4 |
| Bakens lijken te veel op echte ontwerpen | laag | "in de geest van", namen uit ontwerp 05, vraag aan de eigenaar |
| Verhaal raakt beschadigd | laag | geen gedeelde bestanden; rooktest bij elke mijlpaal |
| SwiftShader misleidt | zeker | alleen calls, driehoeken, CPU, geheugen en programma's uit SwiftShader; GPU-tijd van echte toestellen |

## 14. De technische proef
`docs/revamp/ontwerp/proef-stad/index.html` (three.js r185): een Amsterdamse grachtstraat van 160 m uit de bouwdoos, kade, boogbrug,
iepen, lantaarns, paaltjes en fietsen (instanced), drie Rotterdamse torens en een kraan, auto's en mensen op schaal, met licht,
schaduw, omgevingskaart, water en nabewerking voor dag, avond en nacht. Openen met `python3 -m http.server 3111 --bind 127.0.0.1`
in de repo-root, dan `.../proef-stad/?cam=boven|derde|eerste&t=dag|avond|nacht[&wissel=nacht][&oud]`. Beelden:
`node docs/revamp/ontwerp/proef-stad/shots.js` (andere poort met `POORT=`).

Versie 2 van de proef: ramen van 26 driehoeken met roeden in een textuur, lampen vanaf het laden met tijdwissel via uniforms,
gebakken lichtpoelen in één instanced call. Gemeten (SwiftShader, 800 × 450 spelpixels): **49-59 calls, 100 k driehoeken** (was
48-57 en 228 k), **18 programma's**, dag → nacht wisselen **18 → 18 programma's, 1 ms**; de oude manier 18 → 28 en 78 ms.
Niet bewezen: GPU-tijd op telefoons, LOD, streaming, animatie.

## Raakvlakken
| ontwerp | wat ik nodig heb | wat ik lever |
|---|---|---|
| 05 stad-wereld | kaart volgens §3.1 met kernen, plekken, deuren, bakens en namen; snelheden van §6.2 overnemen (W §1.4: lopen 2,0, rennen 5,5); Maas 144 m, boulevard 38 m, werfgracht 29 m; lijst interieurs; welke kelders doorgang zijn | kaartformaat §3.2, `controleer.js` met dichtheidsnorm en zichttoets, vloeren op meer hoogtes, wegengraaf, `nav`, bus, `binnen.ga`, voertuigen, veren, tunnelstand |
| 06 personage en kleding | `persoonSpec`; `SNIT3D` met 54 snitten; LOD0-getal ≤ 2.000 en de botlijst van §6.1 overnemen; tekenfuncties van `persoon-svg.js` voor palet en patronen | `persoon3d`, persoonstextuur, handen; de karaktermaker kan dezelfde module gebruiken |
| 03 UI / HUD | HUD-componenten, kompas met drie bakens, staande indeling | `hud.*`, knopmaten §8.2, `kaart-256.png` |
| minigames | het raamwerk (koers 2.3) | `S2.lus.pauze('minispel')`, één WebGL-context (minigames tekenen 2D) |
| 02 techniek | opslaan met vertraging, `keepalive`-pad, servertijd, `immutable` voor `chunks/<bouwhash>/` | `S.stad` met gebeurtenissen, nooit periodiek |
| verhaal | bevroren kopie onder `public/verhaal/` | geen gedeelde bestanden; eigen vendor-kopie |

## Bouwvolgorde
Acht mijlpalen. Na elke mijlpaal is er iets speelbaars in `/stad2` dat op twee echte telefoons (Android middenklasse en een iPhone van
4-5 jaar) en in de vaste Playwright-set wordt getest. Een mijlpaal is pas af als zijn eis gehaald is.

**M1 · De proefstraat speelbaar** (±2 weken). `kern/*` (lus, systemen, bus, meten, opslag, context, instellingen), `invoer/*`,
`camera/*` met overgangen, `beeld/renderer.js`, `post.js`, `lut.js`, `licht.js`, `lucht.js`, `bouw/gb.js`, `gevel.js` (Ams), de
proefstraat als eerste chunk in de browser gebouwd, speler als doosfiguur met botsen tegen lijnen, debugpaneel, crashwacht.
*Speelbaar*: rondlopen in drie camerastanden, dag en nacht wisselen. *Eis*: telefoonprofiel ≤ 95 calls en ≤ 170 k driehoeken;
invoer tot beeld ≤ 1 beeld + render (Playwright); `programs` gelijk na alle camerawissels en dag → nacht; 30 fps vast op stand midden
op beide telefoons na 15 min; contextherstel ≤ 2 s; bovenstand kruipt niet zichtbaar (schermafbeelding-diff bij langzaam lopen).

**M2 · Eén wijk uit de pijplijn** (±3 weken). `bron/stad2/kaart/ams.json` voor De Gordel en het Lichtkwartier (4 × 4 chunks),
`bouw.js`, `controleer.js`, wegengraaf en kruispunten, recepten, bestanden `n/m/v/a`, `chunks.js` met worker, BatchedMesh én
basisroute, `vloer.js` met spans, `botsing.js`, nachtkaart, `kaart-256.png`. *Speelbaar*: door 16 chunks lopen met streaming.
*Eis*: worker ≤ 15 ms p95 per `n` (telefoon × 4); 2 min lopen zonder lange taak > 50 ms; grenszigzag 60 s: 0 laad- of
weggooigebeurtenissen na de eerste seconde; zonder multi_draw ≤ 160 GL-draws; koude start ≤ 4 s op 4G, ≤ 2,2 MB; kaartcontrole en
dwaalbots 0 fouten; gatentest wegdek 0.

**M3 · Mensen** (±3 weken). `vorm.js`, `persoon3d.js`, `persoontextuur.js`, `skelet.js`, `animatie.js`, `cyclus.js`, `ik.js`, `clips.js`
(staan, lopen, rennen, sluipen, zitten, praten), `menigte.js`, `voetganger.js`, stoepgraaf, `handen.js`. *Speelbaar*: je eigen
personage uit ontwerp 06 loopt door een drukke straat. *Eis*: speler 1,80 ± 2 cm; 50 voorbijgangers op midden ≤ 12 calls en ≤ 40 k
driehoeken, mensen-CPU ≤ 1 ms; 60 voorbijgangers op een stoep van 2,2 m 60 s: overlap ≤ 0,15 m, niemand > 3 s stil; bij 15 fps legt
de speler in 10 s rennen 55 m ± 3% af.

**M4 · Rijden** (±3 weken). `modellen.js`, `voertuig.js`, `rijden.js`, `schade.js`, `verkeer.js` (IDM, reserveringen, stoplichten),
`parkeren.js`, `fiets.js`, instappen. *Speelbaar*: een auto stelen en door de wijk rijden tussen verkeer en fietsers. *Eis*: hatchback
0-50 in 2,4 s ± 0,2; 10 min verkeer zonder vastgelopen kruising; verkeer + fietsers ≤ 1,0 ms; voertuigen ≤ 6 calls incl. schaduw;
auto 1.000 keer met 44 m/s onder willekeurige hoek op een kademuur: nooit erdoor; elke auto lager dan 1,95 m behalve de bestelbus.

**M5 · Licht en weer compleet** (±2 weken). `weer.js`, natte straat, regen, sneeuw, hoogtemist, bakenmist, ramen per raamzaad,
interior mapping, lichtpool voor koplampen en sirenes, schaduwcache. *Speelbaar*: een hele speldag met regen in de wijk. *Eis*:
`programs` gelijk door een speldag met weerwissels; de eerste schaduwupdate ≤ 6 ms op beide telefoons; ≥ 85% van de vakken ziet een
groot baken.

**M6 · De hele kaart** (±6 weken, parallel aan kaartinhoud uit ontwerp 05). Stijlen Utr en Rdam in `stijlen.json`, werven met
kelderdoorgangen, bruggen (ook ophaal en hef met poorten), tunnels met tunnelstand, water met drie peilen en sluis, bakens, Ring,
spoor; alle 192 chunks; tram, boten, pont, watertaxi. *Speelbaar*: van Domstation naar alle drie de stadsdelen, te voet, per fiets, auto,
boot en trein. *Eis*: kaartcontrole en dwaalbots 0 fouten op alle chunks; duurtest 20 min op beide telefoons zonder crash en binnen het
geheugenplafond; Ring rijden met 25 m/s op 4G: gatmeter 0; snelreizen aankomst ≤ 1,5 s na de wipe; elke deur bereikbaar met `nav`.

**M7 · Binnen en de politie** (±3 weken). `binnen.js`, `interieur-bouw.js`, eerste drie interieurs; stroomveld, HPA*, rijstroken-A* met
noodrijden, zichtlijnen. *Speelbaar*: met 5 sterren ontsnappen door de werfkelder en een café in. *Eis*: binnen en buiten ≤ 1,2 s zonder
beeld > 50 ms; achtervolging 5 sterren bij 15 fps: nav + botsen p95 ≤ 2,5 ms; zes agenten om een steeghoek binnen 3 s.

**M8 · Afwerken voor de lancering** (±2 weken). Regelaar fijnstellen, onthouden stand, toestellentest, `meet.js` in de vaste testset,
bundel, `/stad` omzetten, gameplay van ontwerp 05 aangesloten. *Eis*: alle punten van "Hoe we testen".

## Hoe we testen dat het af is
1. `meet.js` slaagt op alle routes: telefoonprofiel ≤ 95 calls, ≤ 170 k + 45 k driehoeken, JS p95 ≤ 8 ms, geen lange taak > 50 ms na
   het eerste beeld; zonder multi_draw ≤ 160 GL-draws; desktop hoog ≤ 125 calls.
2. Programmatest: `renderer.info.programs` gelijk na 10 min spelen met alle camerastanden, dag en nacht, regen, binnen en buiten, en na
   elke wissel van de regelaar.
3. Toestellen (laag: iPhone XR, Redmi Note 9 of Galaxy A51; midden: iPhone 12, Galaxy A52; hoog: iPhone 15, Pixel 8; best effort
   Galaxy A12): 20 min door de hele stad zonder crash, ≥ 95% van de beelden < 36 ms, stand na 20 min hoogstens één tree lager;
   `?verlies=10` 5 min: elke keer herstel ≤ 2 s; app wisselen en tab weggooien: terug op dezelfde plek (≤ 5 m); Low Power Mode: 30 fps
   zonder stap omlaag; 120 Hz-toestel: precies 30 of 60 fps; draaien en Safari-balk: geen hapering > 50 ms.
4. Eerste beeld ≤ 4 s koud op 4G (telefoon × 4), ≤ 1,5 s warm.
5. Maten: speler 1,80 ± 2 cm, deur 2,125, ooghoogte 1,68; geen personage hoger dan een sedan + 0,40 m.
6. Invoer tot beeld ≤ 1 beeld + render; een tik die binnen één beeld neer en weer op gaat wordt gezien.
7. Minispel open: missie- en AI-systemen draaien 0 keer.
8. Binnen en buiten ≤ 1,2 s; geen beeld > 50 ms tijdens de wipe.
9. Kaartcontrole en dwaalbots 0 fouten; elke deur bereikbaar; elk vak met een rand > 0,35 m heeft een lijn.
10. Lektest: 3 km heen en terug, geometrieën en texturen ± 2, heap + ≤ 10%, GPU-telling gelijk.
11. Rooktest van `/verhaal` slaagt na elke mijlpaal.
12. Drie mensen die de stad niet kennen noemen bij schermafbeeldingen per deel de juiste stad.

## Vragen voor de eigenaar
1. **Oudste toestel**: voorstel iPhone XR / Android 2020 met 4 GB als ondergrens op stand laag, iPhone 8 niet (2 GB: crasht op
   geheugen, niet op snelheid). Of moet de iPhone 8 mee, of mag het een jaar nieuwer?
2. **Herkenbaarheid van bakens**: mogen tuibrug, Domtoren en kubuswoningen duidelijk op de echte lijken (andere naam en
   verhoudingen), of losser? (Namen: zie ontwerp 05, vraag 2.)

## Bezwaar tegen de koers
Geen. Aanvulling op koers 2.2: de stad gebruikt ES-modules met een esbuild-bundel (niet geminificeerd), omdat de engine uit veel kleine
modules bestaat die ook in Node (bouwscript) en in de worker draaien.
