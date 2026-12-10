# 04 · De nieuwe stad-engine (Pixelstad 2)

Definitief technisch ontwerp voor de engine van de nieuwe Pixelstad: wereld, beeld, personages, voertuigen, camera's,
binnenruimtes en prestaties. Wat je in de stad *doet* (missies, gebouwen, VIP tegenover High roller) staat in het
gameplay-ontwerp; het personage zelf en de kleding in het personage-ontwerp (06). Dit ontwerp levert daar de techniek voor.

Onderbouwing: inventaris 06 (engine, met metingen) en 07 (gameplay), de 3D-delen van 05 (karakter), de huidige code in
`public/js/stad/` en een **technische proef** in `docs/revamp/ontwerp/proef-stad/` (zie hoofdstuk 14). Alle getallen in dit
ontwerp zijn uitgangswaarden; de bouwer mag ze bijstellen na meten op echte telefoons, maar niet zonder het in dit bestand te
veranderen.

---

## 0. De besluiten in het kort

1. **Eigen map `public/stad2/`**, ES-modules, één bundel voor productie. Geen `/game`-scraping, geen globals behalve
   `window.STAD2` voor de debugconsole. Het verhaal blijft op zijn bevroren kopie (koers 2.1) en raakt niets hiervan.
2. **Kaart als vectorkaart in JSON** (wegen als lijnen met een profiel, bouwblokken als veelhoeken, water, bruggen, plekken),
   **vooraf** door een script in `scripts/stad2/` omgezet naar **chunks van 128 × 128 m** in een eigen binair formaat. De browser
   bouwt geen stad meer; hij laadt alleen.
3. **Stad 2048 × 1408 m** (16 × 11 chunks): Grachtengordel (Amsterdam) in het noorden, Domstad (Utrecht) in het midden,
   Maashaven (Rotterdam) in het zuiden, met water als grens. Ruim 3,3 keer de huidige 800 × 660 m.
4. **Echte maten**: mens 1,80 m, deur 2,10 m, auto 1,45-1,50 m hoog, verdieping 3,05 m. Eén constante `SCHAAL = 1` (meters).
5. **Beeld**: getekend op **±450 spelpixels op de korte kant**, met een heel getal opgeschaald (strakke pixels, nooit wazig),
   pixeltexturen op 16 texels per meter, Lambert voor massa, Phong met een kleine omgevingskaart voor glas en lak, eigen
   watershader, één zon met PCF-schaduw, **nabewerking in één pas** (ACES, kleurcorrectie per tijd en weer, gloed, contour,
   vignet). Geen dither naar 72 kleuren meer.
6. **Vaste simulatiestap van 60 Hz** met interpolatie; AI in lagere frequentie per afstand. Een systemenlijst met vaste volgorde
   en een tijdmeter per systeem vervangt de `G.onFrame`-haakketen.
7. **Camera's** (boven, derde persoon, eerste persoon) als profielen met een **overgang van 0,45 s**; alle shaders worden bij het
   laden voorgecompileerd.
8. **Personages**: blokjesfiguur van 1,80 m met een skelet van 15 botten en **starre skinning** (elk blokje hangt aan één bot):
   één draw call per persoon dichtbij, instanced per lichaamsdeel op afstand.
9. **Binnenruimtes**: echte 3D-interieurs voor 14 gebouwen bij de lancering, als eigen scène die al wordt voorgeladen als je
   binnen 25 m van de deur bent; de overgang is een ditherwipe van 0,35 s.
10. **Budget telefoon middenklasse**: ≤ 110 draw calls, ≤ 220 k driehoeken (met schaduw), ≤ 8 ms CPU per beeld, ≤ 160 MB
    GPU-geheugen. Kwaliteit stelt zichzelf in (benchmark bij de start plus sturing tijdens het spelen).

---

## 1. Mappen en bestanden

```
public/stad2/
  stad.html                  huls: laadscherm, canvas, HUD-laag (HTML/CSS van het UI-ontwerp)
  stad2.js                   productiebundel (esbuild, gebundeld, niet geminificeerd)
  src/                       bronmodules (in ontwikkeling direct als ES-modules geladen)
    kern/      lus.js systemen.js bus.js meten.js kwaliteit.js opslag.js laden.js instellingen.js
    wereld/    kaart.js chunks.js chunk-werker.js nav.js botsing.js wegennet.js zones.js
    bouw/      gb.js texturen.js materialen.js palet.js props.js     (gedeeld met het bouwscript)
               gevels-ams.js gevels-utr.js gevels-rdam.js wegprofiel.js water.js brug.js bakens.js
    beeld/     renderer.js licht.js lucht.js post.js weer.js doorkijk.js omgeving.js
    wezens/    persoon3d.js skelet.js animatie.js clips.js menigte.js voetganger.js
    voertuig/  modellen.js voertuig.js rijden.js verkeer.js parkeren.js tram.js boot.js fiets.js schade.js
    camera/    camera.js profielen.js
    invoer/    invoer.js stick.js knoppen.js
    binnen/    binnen.js interieur-bouw.js
    geluid/    geluid.js ruimte.js
    hud/       koppeling.js minikaart.js
  vendor/three.module.min.js, three.core.min.js   (kopie van r185 uit public/stad/vendor, zodat stad en verhaal los staan)
  tex/       pixelatlassen als PNG (ams.png, utr.png, rdam.png, algemeen.png, mensen.png, voertuigen.png)
  chunks/    c_00_00.sch ... c_15_10.sch   (gegenereerd, niet met de hand aanpassen)
  binnen/    cafe-het-gat.sch + .json ...      (gegenereerd)
  kaart.json                 samenvatting voor minikaart, navigatie op hoog niveau, plekken, zones (gegenereerd)
  kaart-256.png              plattegrond voor minikaart en grote kaart (gegenereerd, 256 px per km)

bron/stad2/                  bron van de kaart (niet publiek)
  kaart/ams.json utr.json rdam.json verbind.json    vectorkaart per stadsdeel
  binnen/*.json                                      interieurs
  stijlen.json                                       gevelstijlen, paletten, wegprofielen

scripts/stad2/
  bouw.js            vectorkaart → chunks, kaart.json, kaart-256.png, binnen/*.sch
  controleer.js      kaartregels (zie 3.6); draait ook in bouw.js
  bundel.js          esbuild-bundel van src/ naar stad2.js
  meet.js            Playwright-meting met budgetten (zie 11.6)
  voorbeeld.html     losse pagina om één wijk of één pand te bekijken (ontwerpers)
```

Waarom zo: `bouw/` draait in de browser én in Node (dezelfde code maakt de proefpanden en de chunks), dus geen dubbele
gevelcode. `bron/` staat buiten `public/` zodat ruwe kaarten niet worden uitgeleverd. Server: `/stad` serveert `stad2/stad.html`
zodra de nieuwe stad af is; tot dan `/stad2` alleen voor beheerders.

---

## 2. Modules, API's en laadvolgorde

### 2.1 Kern: lus en systemen

```js
// kern/systemen.js
S2.systeem({ naam: 'verkeer', fase: 'sim', prio: 40, hz: 60 | 30 | 10, stap(dt, t) {}, teken(alpha) {} });
// fasen in vaste volgorde per beeld:
// invoer → sim (vaste stap, 0..4× per beeld) → na-sim (camera-doel, animatie) → teken (interpolatie, culling, render) → hud
S2.lus.start(); S2.lus.pauze(reden); S2.lus.hervat(reden);   // pauze met reden: 'tab', 'menu', 'minispel', 'laden'
S2.meten.tijd(naam)            // per systeem p50/p95 in ms, zichtbaar in het debugpaneel (F3 of ?debug=1)
```

- **Vaste stap 1/60 s** met een accu. Meer dan 4 stappen achter (bijvoorbeeld na een tabwissel): accu leegmaken, niet inhalen.
  Zo loopt de wereld nooit in slow motion (fout 9 uit inventaris 06) en ook nooit vooruit in schokken.
- Systemen met `hz: 10` krijgen een eigen accu (AI, verre voetgangers); `hz: 2` voor alles buiten 120 m.
- **Tekenen interpoleert** posities tussen de laatste twee simulatiestappen (`alpha`).
- **Pauze**: bij een schermvullend minispel of menu staat de **simulatie stil** en wordt de wereld één keer getekend en
  bevroren (fout 4.1.1 uit inventaris 07: bewakers liepen door). Minispellen draaien in hun eigen lus (minigame-raamwerk, koers 2.3).
- Geen `setInterval` in de engine. Alles wat periodiek is, is een systeem met een `hz`.

### 2.2 Gebeurtenissen (`kern/bus.js`)

`S2.bus.op(naam, f)`, `S2.bus.af(naam, f)`, `S2.bus.stuur(naam, data)`. Vaste namen:
`speler:plek {x,z,deel,wijk}`, `speler:actie {soort,doel}`, `voertuig:in/uit`, `binnen:in/uit {gebouw}`, `camera:stand`,
`tijd:uur`, `weer:wissel`, `chunk:geladen/weg`, `politie:zicht`, `schade {doel,hoeveel}`. Gameplay en HUD luisteren hiernaar;
de engine weet niets van geld of missies.

### 2.3 Overige API's (de belangrijkste)

| module | API (kort) |
|---|---|
| `wereld/kaart.js` | `kaart.laad()` (kaart.json), `kaart.plek(id)`, `kaart.zoneOp(x,z)`, `kaart.deelOp(x,z)`, `kaart.hoogte(x,z)` |
| `wereld/chunks.js` | `chunks.rond(x,z)` (ring bijwerken), `chunks.klaar(x,z,r)` (promise: alles binnen r geladen), `chunks.info()` |
| `wereld/nav.js` | `nav.route(van, naar, {soort:'lopen'|'rijden'|'varen'})` → punten, `nav.loopbaar(x,z)`, `nav.dichtstbijVrij(x,z)` |
| `wereld/botsing.js` | `bots.cirkel(x,z,r,hoogte)` → duwvector, `bots.obb(x,z,ry,hl,hb)`, `bots.straal(van,naar)` (camera, zicht) |
| `wereld/wegennet.js` | `wegen.rijstroken`, `wegen.volgende(strook, keuze)`, `wegen.dichtstbij(x,z)`, `wegen.licht(kruising)` |
| `bouw/gb.js` | `new GB(S)`, `.zet(m)`, `.quad`, `.kist`, `.veelhoek`, `.geo`, `.bouw()` (zoals in de proef) |
| `bouw/gevels-*.js` | `pand(gb, matrix, {breedte, verd, stijl, palet, zaad})` → `{hoogte, deur:{x,z}}` |
| `beeld/renderer.js` | `beeld.maat()`, `beeld.teken(scene, cam)`, `beeld.spelpixels` (k-factor), `beeld.compileer(scene)` |
| `beeld/licht.js` | `licht.zetTijd(uur, weer)` (zon, hemel, mist, kleurcorrectie, lampen), `licht.lampen(lijst)` |
| `beeld/weer.js` | `weer.nu()` (logica uit `stad-sfeer.js`), `weer.fx()` (grip, zicht, nat 0..1) |
| `wezens/persoon3d.js` | `persoon3d.maak(spec, {lod})` → `{mesh, skelet}`, `persoon3d.kleding(p, spec)` |
| `wezens/animatie.js` | `anim.speel(p, clip, {meng:0.15, laag:'romp'|'alles'})`, `anim.stap(p, dt)` |
| `wezens/menigte.js` | `menigte.voeg(id, spec)`, `menigte.pose(id, {x,z,ry,clip,t})`, `menigte.weg(id)` |
| `voertuig/voertuig.js` | `voertuig.maak(soort, kleur)`, `voertuig.in(v, wie)`, `voertuig.uit(v)`, `voertuig.schade(v, n, plek)` |
| `camera/camera.js` | `cam.stand('boven'|'derde'|'eerste')`, `cam.volg(doel)`, `cam.schud(a)`, `cam.film(pad)` (tussenfilmpjes) |
| `invoer/invoer.js` | `invoer.as('lopen')` → {x,y}, `invoer.knop('actie')` → {neer, los, t}, `invoer.kijk()` → {dx,dy} |
| `binnen/binnen.js` | `binnen.voorladen(id)`, `binnen.ga(id, deur)`, `binnen.uit()` |
| `geluid/geluid.js` | `geluid.fx(naam, {x,z})`, `geluid.sfeer(deel, nacht, weer)`, `geluid.muziek(spoor)` |
| `hud/koppeling.js` | `hud.actie({label, toets})`, `hud.doel({x,z,label})`, `hud.melding(...)`; HUD zelf is DOM (UI-ontwerp) |
| `kern/opslag.js` | `opslag.stad()` → `S.stad` lezen/schrijven, `opslag.bewaar(reden)` (vertraagd, zie 2.5) |

### 2.4 Laadvolgorde

1. `stad.html` (≤ 15 kB): laadscherm direct zichtbaar, token, `/api/me`, lidmaatschap (VIP of High roller, anders poort).
2. Parallel: `stad2.js` (bundel, ±300 kB), `vendor/three` (±750 kB, gecachet), `/api/state`, `kaart.json` (±250 kB gzip),
   `tex/algemeen.png` + atlas van het stadsdeel waar je staat.
3. `kwaliteit.kies()`: korte meting (zie 11.4), daarna renderer en post opbouwen.
4. Chunks rond de opslagplek: ring 0 en 1 (3 × 3) moeten klaar zijn, ring 2 mag later.
5. `beeld.compileer()`: `renderer.compileAsync` op een opwarmscène met alle materialen, alle camerastanden, dag en nacht.
6. Personage van de speler bouwen uit de spec van ontwerp 06, voertuigen in de buurt, voetgangers.
7. Eerste beeld; laadscherm vervaagt. Daarna pas: andere atlassen, muziek, verre chunks (ring 3, LOD2).

Laadscherm: balk met stappen ("Kaart", "Straten", "Mensen", "Licht"), een tip per keer, de wijknaam waar je begint.
Doel eerste beeld: ≤ 3 s desktop, ≤ 5 s telefoon op 4G (koude cache), ≤ 2 s met warme cache.

### 2.5 Opslaan

- Alles van de stad in **één sleutel `S.stad`** (database mag leeg beginnen, koers 2.6): `{pos:{x,z,ry,deel,binnen}, voertuig:{id,x,z,ry,schade},
  cam, gezien:{bakens,uitkijk}, ...}`; gameplay-velden komen uit het gameplay-ontwerp.
- **Bewaren alleen bij een gebeurtenis**: binnen of buiten gaan, uitstappen, missiestap, en hooguit elke 30 s als je meer dan 20 m
  bent verplaatst. Vertraging 2 s, via de gedeelde opslag van het klikspel (koers 2.2). Nooit elke 4 s `localStorage` (nu `stad-game.js:92`).
- Camerastand, kwaliteit en geluid: `localStorage` (per apparaat), in `try`.

---

## 3. Kaartformaat

### 3.1 Coördinaten en eenheden

Meters, `x` naar het oosten, `z` naar het zuiden, `y` omhoog, oorsprong linksboven (noordwest) van de kaart. Hoogte 0 =
straatpeil Amsterdamse kade. Hoeken in radialen, 0 = noord (−z).

### 3.2 De bron: vectorkaart per stadsdeel (`bron/stad2/kaart/ams.json`)

```json
{
  "deel": "ams", "grens": [[0,0],[2048,0],[2048,420],[0,460]],
  "wegen": [
    { "id": "keizersgracht-n", "lijn": [[310,140],[420,128],[540,131]], "profiel": "gracht-ams", "naam": "Keizersgracht",
      "eenrichting": true, "max": 30 }
  ],
  "blokken": [
    { "id": "b-0142", "omtrek": [[312,96],[418,84],[419,124],[313,136]], "stijl": "ams-gracht",
      "verd": [3,5], "breedte": [5.2,8.0], "diepte": 14, "zaad": 142, "dak": "kap-haaks" }
  ],
  "water": [ { "id": "keizersgracht", "omtrek": [[...]], "peil": -1.5, "soort": "gracht", "kade": "baksteen-ams" } ],
  "bruggen": [ { "weg": "brug-0012", "boog": 2.9, "doorvaart": 2.6, "stijl": "boog-ams", "lichtjes": true } ],
  "plekken": [ { "id": "cafe-het-gat", "blok": "b-0101", "gevel": 2, "breedte": 9, "stijl": "ams-cafe", "binnen": "cafe-het-gat",
                 "deur": [402.4,131.0], "lid": "vip", "kaart": "cafe" } ],
  "props": [ { "soort": "boom-iep", "lijn": "keizersgracht-n", "kant": "water", "om": 9.5 } ],
  "zones": [ { "id": "de-gordel", "naam": "De Gordel", "omtrek": [[...]], "politie": 0.8, "sfeer": "gracht" } ],
  "bakens": [ { "soort": "torens-kop", "x": 900, "z": 1250 } ]
}
```

- **Wegen** zijn lijnen met een **profiel** (dwarsdoorsnede). Kruisingen ontstaan vanzelf waar lijnen elkaar raken
  (afstand < 0,5 m tussen eindpunt en lijn). Bochten zijn gewone punten; het bouwscript rondt hoeken af met een straal uit het profiel.
- **Blokken** zijn veelhoeken; het bouwscript vult de rand met panden van de stijl (breedtes en verdiepingen binnen de grenzen,
  vaste `zaad` zodat het altijd hetzelfde wordt) en houdt het binnenterrein vrij (tuinen, binnenplaatsen).
- **Plekken** zijn gebouwen die ertoe doen: vaste breedte, eigen stijl, een deur, eventueel een binnenruimte. Ze vervangen een
  stuk van een blok.
- **Props** langs een weg (om de zoveel meter, aan één kant) of los (`x,z`).

### 3.3 Wegprofielen (`bron/stad2/stijlen.json`), van gevel tot gevel

| profiel | opbouw (m) | totaal |
|---|---|---|
| `gracht-ams` | stoep 2,2 · rijbaan klinkers 4,0 · boomstrook/parkeren 2,4 · kade 0,3 · water 22-25 · spiegelbeeld | 40-43 |
| `straat-ams` | stoep 1,8 · rijbaan 5,0 (tweerichting, klinkers) · stoep 1,8 | 8,6 |
| `werf-utr` | gevel · straat 6,0 · kademuur · werf 4,5 op −3,8 · water 12 op −4,6 · werf · straat | 33 |
| `steeg-utr` | 3,5-5,0 klinkers zonder stoep, autoluw | 3,5-5 |
| `singel` | stoep 2,5 · fietspad 2,0 · rijbaan 6,5 · berm met bomen 4 · water 30 | 45 |
| `boulevard-rdam` | stoep 4 · fietspad 2,5 · 2 × 3,25 · middenberm met tram 7 · 2 × 3,25 · fietspad 2,5 · stoep 4 | 39 |
| `kade-rdam` | stoep 3 · rijbaan 2 × 3,25 · kade 8 (bolders, kranen) · water | 17,5 + water |
| `woonstraat` | stoep 2 · parkeren 2 · rijbaan 5,5 · parkeren 2 · stoep 2 | 13,5 |

Rijstrook 3,0-3,25 m, fietspad rood asfalt 2,0-2,5 m, stoeprand 0,12 m, tramspoor 1,435 m (twee sporen hart op hart 3,0 m).

### 3.4 Wat het bouwscript maakt (`scripts/stad2/bouw.js`)

Draait in Node (`node scripts/stad2/bouw.js`, ±2-4 min voor de hele stad op 2 kernen; `--deel ams --chunk 4,2` voor één stuk):

1. Inlezen en **controleren** (3.6). Fouten met bestand, id en coördinaat; bij een fout geen uitvoer.
2. Wegen → rijbaanvlakken, stoepen, randen, markeringen, rails; kruisingen afronden; **wegennet** (rijstroken als graaf met
   richting, maximumsnelheid, voorrang of verkeerslicht).
3. Blokken → panden (via `bouw/gevels-*.js`, dezelfde code als in de browser), daken, binnenterrein.
4. Water, kades, bruggen, bakens.
5. Props: plaatsen, botsingsvorm, instancelijsten.
6. **Gebakken licht**: AO in vertexkleur (plint, onder kroonlijsten, binnenhoeken, grond 0,8 m langs gevels donkerder),
   lichtpoelen van lantaarns als lijst voor de nacht.
7. Per chunk: geometrie per materiaal en per LOD, instancelijsten, botsing, nav-raster, geluidsbronnen.
8. Samenvatting: `kaart.json` (wegennet op hoog niveau, plekken, zones, bakens), `kaart-256.png`.

**Waarom vooraf en niet in de browser**: het huidige bouwen in de browser kost 1-2 s per opstart en houdt de hoofdthread
vast; een vooraf gebouwde chunk is in de browser alleen nog een `fetch` en een paar `TypedArray`-weergaven. Plan B staat in 13.

### 3.5 Chunkformaat `.sch` en geheugen

Eigen binair formaat, geen glTF (er is geen loader in onze vendor en we hebben geen materialen of animaties in chunks nodig):

```
[4]  'SCH1'   [4] lengte kop   [kop: JSON]   [buffers, uitgelijnd op 4 bytes]
kop = { cx, cz, lod: { 0: [ {mat:'baksteen', pos:[off,n], nor:[off], uv:[off], kleur:[off], idx:[off,n]} ... ], 1: [...], 2: [...] },
        inst: { 'boom-iep': [off,n], 'lantaarn-ams': [off,n], 'auto-geparkeerd': [off,n] ... },
        bots: { veelhoeken:[off,n], cirkels:[off,n], vloer:[off] }, nav:[off], licht:[off,n], geluid:[...] }
```

- Posities `Int16` ten opzichte van de chunkhoek (stap 4 mm), normalen `Int8` × 3, uv `Int16` (stap 1/256 textuur), kleur
  `Uint8` × 3, indexen `Uint16`. De vertexshader schaalt terug (`aPos * 0.004 + chunkHoek`).
- Instances: `Float32` x, y, z, draaiing, schaal, `Uint8` kleur.
- **Nav-raster 0,5 m**: 256 × 256 `Uint8` met bits: lopen, rijden, varen, binnen, trap; plus `Uint8` vloerhoogte (stap 5 cm,
  ten opzichte van −6 m). Zo kunnen werfkelders, kades en bruggen op hoogte.

| per chunk (128 × 128 m) | gemiddeld | dichtste (Amsterdamse binnenstad) |
|---|---|---|
| bestand (gzip over de lijn) | 350 kB | 900 kB |
| LOD0 geometrie in GPU | 2,5 MB | 6 MB |
| LOD1 | 0,4 MB | 0,8 MB |
| LOD2 | 0,05 MB | 0,1 MB |
| nav + botsing (CPU) | 140 kB | 200 kB |
| instancelijsten | 30 kB | 80 kB |

Met ring 0-1 (9 chunks) op LOD0, ring 2 (16) op LOD1 en de rest op LOD2: **±40-60 MB geometrie** op een telefoon. Texturen zijn
klein (pixelatlassen van 1024² en 512², samen ±40 MB in GPU met mipmaps), dus geen KTX2 nodig.

### 3.6 Kaartregels (controleer.js)

Geen weg door een gebouw; elk blok grenst aan een weg; deuren liggen op een loopbaar vak; bruggen hebben ≥ 2,4 m doorvaart
(sloepen) en grachtbruggen ≥ 1,9 m (rondvaartboot onder Amsterdamse bruggen hoeft niet: die varen rond); elke loopbare plek is
bereikbaar vanaf de start; maximaal 45 panden en 2.500 props per chunk; plekken hebben een bestaande binnenruimte of `binnen: null`.

### 3.7 Een wijk toevoegen (voor ontwerpers)

1. Kopieer een bestaand blok in `bron/stad2/kaart/<deel>.json` of teken nieuwe lijnen en veelhoeken. Coördinaten kun je
   aflezen in `scripts/stad2/voorbeeld.html` (klik = coördinaat naar het klembord, raster per 10 m, bestaande kaart eronder).
2. Kies per blok een stijl uit `stijlen.json` (bijvoorbeeld `ams-gracht`, `utr-werf`, `rdam-wederopbouw`, `rdam-toren`).
3. Voeg een zone toe met naam en sfeer.
4. `node scripts/stad2/bouw.js --deel ams`; bekijk in `voorbeeld.html?deel=ams&x=420&z=130`.
5. `node scripts/stad2/meet.js --plek 420,130` moet binnen het budget blijven (11.1).

Later (na de lancering) kan er een echte editor komen; het JSON-formaat is daarop voorbereid.

---

## 4. Schaal

| ding | maat (m) | opmerking |
|---|---|---|
| mens volwassen | 1,80 (1,65-1,95 per spec) | hoofd 0,26 + haar; 6,3 koppen, schouders 0,46 |
| ooghoogte (eerste persoon) | 1,68 | in de auto 1,15 boven de zitting, 1,25 boven de weg |
| deur | 2,10 × 1,00 | voordeur met bovenlicht 0,5 erboven; winkeldeur 2,3 × 1,0 |
| stoepje voor een grachtenpand | 2 treden van 0,17 | begane grond op +0,34 |
| verdieping woonhuis | 3,05 | begane grond Amsterdam 3,7, winkel 4,2, kantoor 3,6, toren 3,5 |
| raam grachtenpand | 1,1-1,2 × 1,8-2,2 | dagkant 0,16 diep, kozijn 0,07 |
| grachtenpand | 5,2-8,0 breed, 3-6 verd., 12-18 diep | |
| stadsauto / hatchback / sedan | 3,6 × 1,65 × 1,50 / 4,05 × 1,78 × 1,48 / 4,70 × 1,82 × 1,45 | wiel ø 0,62 |
| SUV / bestelbus / sportauto | 4,6 × 1,90 × 1,70 / 5,3 × 2,0 × 2,3 / 4,4 × 1,95 × 1,25 | |
| scooter / fiets / bakfiets | 1,8 × 0,7 × 1,15 / 1,75 × 0,6 × 1,05 / 2,4 × 0,9 × 1,05 | |
| tram | 30 × 2,4 × 3,4 | gelede tram, 3 bakken |
| sloep / rondvaartboot / speedboot | 5,5 × 2,0 / 20 × 4,2 / 7 × 2,5 | |
| lantaarn Amsterdam / Rotterdam | 5,0 / 8,0 | |
| boom (iep, linde, plataan) | 9-14 | stam tot 4,5 |
| paaltje | 0,8 | om de 1,6 m langs de stoeprand |
| Domtoren-achtige toren | 95 | baken Domstad |
| torens Maashaven | 70-150 | baken Maashaven |
| tuibrug Maashaven | overspanning 280, pyloon 120 | baken |

Personages zijn daarmee in elke richting kleiner dan een auto, behalve 30 cm boven het dak van een lage auto, zoals in het echt.
In de proef is dat te zien (`shots/2-derde-dag.png`, `3-eerste-dag.png`).

---

## 5. Beeldstijl in techniek

### 5.1 Pixelresolutie en schaling

- De scène wordt getekend op een resolutie waarvan de **korte kant ±450 spelpixels** is, met een **geheel** schalingsgetal
  `k = max(1, round(kortApparaatPx / doel))`. Het canvas wordt met `image-rendering: pixelated` opgeschaald.
  Voorbeelden: desktop 1920 × 1080 → k = 2 → 960 × 540; 1600 × 900 → 800 × 450; iPhone 390 × 844 @3 → k = 3 → 390 × 844;
  Android 412 × 915 @2,6 → k = 2 → 536 × 1190 (dan doel 450 → k = 2, maar budget-laag kiest k = 3: 357 × 793).
- Doel per kwaliteitsstand: laag 360, midden 420, hoog 450, ultra 540. **Een telefoon tekent nooit meer pixels dan de desktop
  van dezelfde stand** (fout 3 uit inventaris 06).
- Texturen: **16 texels per meter** op gevels, grond en voertuigen, 32 op gezichten; `NearestFilter` vergroten,
  `NearestMipmapLinearFilter` verkleinen (geen flikkerende baksteen op afstand). Geometrie in volle precisie; de "pixels"
  komen uit textuur en tekenresolutie, niet uit blokkerige vormen. Blokjes blijven wel de vormtaal van mensen en bomen.

### 5.2 Materialen (zeven, gedeeld door de hele stad)

| materiaal | three.js | waarvoor |
|---|---|---|
| `steen` | Lambert, atlas × vertexkleur | baksteen, pleister, beton, natuursteen (atlasvak per soort) |
| `kleur` | Lambert, alleen vertexkleur | kozijnen, deuren, dakgoten, paaltjes, mensen, details |
| `dak` | Lambert, atlas × vertexkleur | pannen, leien, bitumen, zink |
| `grond` | Lambert, atlas, eigen uv per vlak | klinkers, asfalt, tegels, fietspad, kade, gras |
| `glas` / `glasAan` | Phong, omgevingskaart 64², reflectiviteit 0,16 / 0,12, `glasAan` met warme emissie 's nachts | ramen, vliesgevels |
| `lak` | Phong, shininess 80, reflectiviteit 0,05 | voertuigen |
| `water` | eigen shader | grachten, Maas, IJ |

Plus `blad` (Lambert, atlas, met doorkijk-dither) en `lamp` (Basic, helderheid volgt de nacht). Elk materiaal krijgt via
`onBeforeCompile` dezelfde kleine aanvullingen: chunk-ontpakking, natte straat (5.7), doorkijk (8.4).

**Waarom Lambert en geen volledige PBR**: op een telefoon is `MeshStandardMaterial` per pixel 2-3 keer zo duur. Het verschil
tussen materialen halen we uit textuur, vertexkleur, glans alleen op glas en lak, en de kleurcorrectie. In de proef ziet dat er
al "realistischer dan cartoon" uit zonder PBR.

### 5.3 Palet (sRGB)

| groep | kleuren |
|---|---|
| baksteen Amsterdam | `#a5503a` `#8a3d2c` `#7a4532` `#5e3a30` (bijna zwart geschilderd) |
| baksteen Utrecht | `#b0603e` `#9c5e3e` `#a86a48`, natuursteen werf `#b9b1a3` |
| Rotterdam | beton `#c9c6bf`, wederopbouwbaksteen `#7a4532` `#6a4a3a`, glas `#4a5a6c`, staal `#5a5e64`, kraangeel `#c8b23a` |
| pleister | `#ece4d2` `#dccb9f` `#c8d0c6` `#e6d7bd` |
| kozijnen, lijsten | wit `#f2efe6`, crème `#efe6cf`, grachtengroen `#2f4a3a`; natuursteen `#cfc8b8` |
| deuren | `#1e3a2c` `#2a2420` `#5a1e1e` `#1f2c44` |
| straat | klinkers `#78544a`/`#68483f`, asfalt `#3c3e42`, tegels `#a8a59c`, fietspad `#8a3a32`, plint `#3b3d40` |
| groen | blad `#4d7a34` `#3a6229` `#79a648`, gras `#5a8a3e` |
| lantaarns, straatmeubilair | Amsterdam `#1d3328`, Utrecht `#2a2a2e`, Rotterdam `#5a5e64` |
| licht | lamp `#ffb86a` (± 2700 K), raam `#ffb45e`, neon Wallenkwartier `#ff4d8a` `#3ad1ff` |
| water | gracht diep `#14261f`, Maas `#2a3a44`, IJ `#26363c` |

Gevels krijgen per pand één kleur uit hun groep (`zaad`), met ±6% helderheid per pand zodat een rij nooit gelijk is.

### 5.4 Licht

- **Zon**: één `DirectionalLight`, richting uit de speltijd (logica uit `stad-game.js:32-46`: speldag van 4 uur, zon op ±05:00,
  onder ±21:00), hoogte en kleur uit de tabel in 5.6. Schaduwcamera volgt het camerafocus en springt per texel (geen zwemmende randen).
- **Hemel**: `HemisphereLight` (lucht- en grondkleur per tijd) als ambient.
- **Omgevingskaart**: de lucht één keer in een kubus van 64² (`CubeCamera` op een scène met alleen de lucht) en vernieuwd per
  speluur of weerwissel: ±0,3 ms per keer. Geeft glas en lak hun weerspiegeling (proef: ramen en de blauwe auto).
- **Ramen 's nachts**: per raam een vaste kans (35% tot 23:00, daarna 15%, gebakken in de keuze van `glas`/`glasAan` plus een
  tijdmasker in de vertexkleur), emissie `#ffb45e` × 2,6 × nacht.
- **Lantaarns**: altijd een gloeiende kap (`lamp`), een gebakken lichtpoel op de grond (additief vlak met een pixelring, 1 draw
  call per chunk), en de **4 (telefoon) of 8 (desktop) dichtstbijzijnde** als echte `PointLight` (intensiteit 22, bereik 16 m,
  verval 1,6). Proef: `shots/5-derde-nacht.png`.
- **Koplampen**: eigen auto een `SpotLight` (bereik 30 m, 40°), andere auto's alleen emissie plus een lichtvlak op de weg.
- **Bruglichtjes** (Amsterdam): kleine gloeiende blokjes langs de boog, onderdeel van de brug-geometrie.

### 5.5 Schaduw

| stand | techniek | bereik | kaart | bijwerken |
|---|---|---|---|---|
| laag | geen zonschaduw; contactschaduw (donker vlak) onder mensen, auto's, props; gebakken AO | - | - | - |
| midden (telefoon) | 1 kaart, PCF (`PCFShadowMap`) | ±32 m rond het camerafocus | 1024² | elk 2e beeld |
| hoog | 1 kaart, PCF | ±40 m | 2048² | elk beeld |
| ultra | 2 cascades, PCF | 0-30 m 2048², 30-140 m 2048² | 2048² | dichtbij elk beeld, ver elk 4e |

- Alleen LOD0 werpt schaduw; LOD1/2 en instances verder dan 40 m niet. Gebouwen buiten de schaduwkaart krijgen geen
  zonschaduw maar houden hun gebakken AO; in de bovenstand valt dat niet op (proef: `shots/1-boven-dag.png`).
- `bias −0,0004`, `normalBias 0,035`, schaduwcamera near 1 / far 260.
- Waarom geen zachte schaduw (VSM/PCSS): duur op telefoon en de harde rand past bij de pixelstijl. PCF met een 2×2-filter
  geeft op 450 spelpixels precies één overgangspixel.

### 5.6 Kleurcorrectie per tijd en weer

De nabewerking (één pas, `beeld/post.js`) doet in deze volgorde: belichting → gloed (8 monsters, alleen wat > 1,0 is) →
contourlijn (5 dieptemonsters: pixel ligt > `d·0,06 + 0,18` m vóór een buur, sterkte 0,5, uitlopend tussen 45 en 110 m) →
ACES (Narkowicz) → gamma 2,2 → gain/lift → verzadiging → **gesplitste tint** (schaduw- en lichttint, overgang tussen
luminantie 0,2 en 0,75) → contrast rond 0,5 → contour → vignet. Samen 14 textuuropzoekingen per pixel (nu 55).

Sleutelmomenten (er wordt lineair tussen geïnterpoleerd; uren in speltijd):

| moment | uur | zon kleur · sterkte · hoogte | hemel lucht/grond · sterkte | mist (FogExp2) kleur · dichtheid | belichting | verz. | contrast | schaduwtint | lichttint | gloed |
|---|---|---|---|---|---|---|---|---|---|---|
| nacht | 00-04 | `#9fb4ff` · 0,32 · 38° (maan) | `#24345a`/`#141420` · 0,5 | `#26355a` · 0,0062 | 1,7 | 0,95 | 1,10 | 0,84 0,92 1,18 | 1,12 1,00 0,86 | 0,75 |
| ochtendschemer | 05 | `#ffb48a` · 1,2 · 4° | `#7a8ab4`/`#3a3030` · 0,6 | `#c8a8a0` · 0,0055 | 1,3 | 1,05 | 1,05 | 0,90 0,94 1,10 | 1,08 0,98 0,90 | 0,4 |
| ochtend | 08 | `#fff4e2` · 2,7 · 25° | `#b0c8e6`/`#6a5b4c` · 1,0 | `#d0dce4` · 0,0032 | 1,0 | 1,06 | 1,05 | 0,94 0,98 1,06 | 1,03 1,00 0,97 | 0,12 |
| middag | 13 | `#fff0d8` · 3,1 · 44° | `#b8d2ee`/`#6a5b4c` · 1,15 | `#cfdfe8` · 0,0026 | 1,0 | 1,10 | 1,06 | 0,93 0,98 1,07 | 1,04 1,00 0,95 | 0,12 |
| gouden uur | 19-20 | `#ffad66` · 2,4 · 9° | `#8a9cc4`/`#5a4434` · 0,75 | `#f0b483` · 0,0046 | 1,1 | 1,16 | 1,08 | 0,88 0,94 1,12 | 1,10 0,98 0,85 | 0,30 |
| avondschemer | 21-22 | `#ff8a6a` · 0,8 · 1° | `#4a5a8a`/`#2a2430` · 0,55 | `#4a4a6a` · 0,0055 | 1,4 | 1,0 | 1,08 | 0,86 0,92 1,16 | 1,10 0,98 0,88 | 0,55 |

Lucht: verloop van `horizon` naar `top` (middag `#cfdfe8` → `#5f95d6`, gouden uur `#f0b483` → `#4a6aa8`, nacht `#26355a` →
`#0c1430`) plus zonnegloed. Lift: overdag `0,018 0,020 0,034`, nacht `0,012 0,018 0,040` (de zwarten blijven blauwig, nooit
dichtgelopen). Gain overdag `1,03 1,00 0,96`, gouden uur `1,08 0,99 0,90`.

**Weer als bewerking erbovenop** (vermenigvuldigers): bewolkt zon × 0,35, verzadiging − 0,12, contrast − 0,04, mist × 1,4;
regen zon × 0,2, mist × 2,0, verzadiging − 0,15, natte straat 1; onweer als regen plus flits (lichtstoot 0,12 s); mist mist × 4,
zicht 60-90 m; sneeuw verzadiging − 0,2, lift + 0,03, witte daken (5.7).

**Stadsdeeltint** (subtiel, ×): Amsterdam warm `1,02 1,0 0,98`, Utrecht neutraal, Rotterdam koel `0,98 1,0 1,03`; overgang
over 150 m tussen de delen.

### 5.7 Water, natte straten, mist, sneeuw

- **Water**: één vlak per waterlichaam per chunk met de shader uit de proef: normaal uit vier sinussen **op het pixelraster
  (8 per meter)**, fresnel `0,06 + 0,94·(1−n·v)^4` × 0,65 naar een lucht van × 0,42 (geen spiegel, dat werd te licht),
  zonglinstering `pow(.,180) × 1,4`, mist in de shader. Grachten `#14261f`, Maas `#2a3a44` met grotere golven (×2,5 amplitude),
  IJ ertussenin. Op ultra: vlakke spiegeling van de gevels op halve resolutie alleen voor het water dat in beeld het grootst is.
  Schuim langs kades: gebakken strook in de vertexkleur van het waterrandje. Boten krijgen een kielzog als lijn van deeltjes.
- **Natte straat** (`nat` 0..1 uit `weer.fx()`): op `grond` en `steen` albedo × (1 − 0,25·nat), een Phong-achtige glans
  toegevoegd via `onBeforeCompile` (sterkte 0,6·nat, exponent 40) die de lantaarns en ramen weerspiegelt, plus plassen uit
  een ruistextuur in wereldcoördinaten (drempel 0,62) waar de glans × 2 is. Opdrogen over 10 spelminuten.
- **Regen**: 1.200 strepen als één `InstancedMesh` rond de camera (doos van 30 × 15 × 30 m die meeschuift), 1 draw call.
  Sneeuw: 900 vlokjes, zelfde systeem. Daken: in de dakshader wit naar boven gerichte vlakken naarmate `sneeuw` stijgt.
- **Mist**: `FogExp2` per tijd (tabel 5.6) plus een **hoogtemist** in de shader (dichter onder 4 m, voor grachten en de Maas
  's ochtends). De verste chunkring valt binnen de mist; daar stopt het tekenen (`far` = afstand waar mist > 97%).

### 5.8 Dag en nacht

Speltijd blijft zoals nu: een speldag = 4 echte uren, een speluur = 10 minuten (`stad-game.js:32-43`, wordt `licht.js`). Licht
interpoleert tussen de sleutelmomenten van 5.6; lantaarns gaan aan bij zonhoogte < 4°, ramen per pand met een eigen
vertraging (0-20 spelminuten), zodat de stad straat voor straat aangaat. De tijd komt van de server (koers 2.5).

### 5.9 Drie herkenbare stadsdelen met één bouwdoos

Elke stijl is een set **modules** (code in `bouw/gevels-*.js`, parameters in `stijlen.json`): gevelvlak met gaten, raam (met
dagkant, kozijn, roeden, glas, lekdorpel, strek), deur (paneeldeur, bovenlicht, stoepje), winkelpui, luifel, plint, waterlijst,
kroonlijst, gevelbekroning, dak, dakkapel, hijsbalk, balkon, vliesgevel, betonrand. Een stijl kiest modules en verhoudingen.
Alles wordt fictief: geen echte namen op gevels, geen logo's, geen merken op trams, auto's of reclame; bakens zijn "in de
geest van", met andere verhoudingen dan het origineel.

**Grachtengordel (Amsterdam), noord.** Panden 5,2-8 m breed, 3-6 lagen, rij aan rij zonder gaten.
- Gevelbekroningen: trapgevel (3-4 treden, witte dekstenen), halsgevel (hals 0,4 van de breedte, fronton), klokgevel
  (klokvorm met witte rand), lijstgevel (witte kroonlijst 0,4 m, dak met nok evenwijdig, dakkapel). Verdeling 15/25/15/45%.
- Hijsbalk boven elke top, stoepjes van twee treden, plint `#3b3d40`, ramen met 2 × 3 roeden, groene of zwarte voordeuren.
- Grachten 22-25 m, kades in baksteen met witte rand, iepen om de 9,5 m, paaltjes van 0,8 m, groene lantaarns van 5 m,
  fietsen tegen bomen, woonboten (doos met dakje, plantenbakken).
- **Bruggetjes**: boogbrug met bakstenen borstwering, witte afdekking, lichtjes langs de boog. Grotere ophaalbrug (wit, houten
  balans) als één baken.
- **Trams**: crème met donkerrode band (geen bestaande huisstijl), rails in de klinkers, bovenleiding als lijnen tussen palen.
- IJ-Noord: loodsen van golfplaat, kranen, een pont (snelreis). Wallenkwartier: smalle panden met neonranden (emissie) en rood
  licht alleen als kleur, zonder expliciete inhoud.

**Domstad (Utrecht), midden.**
- **Werven**: de gracht ligt laag (water −4,6 m, werf −3,8 m) met **werfkelders** in de kademuur: bogen van 3,2 m breed om de 4,5 m
  (natuursteen omlijsting), terrassen op de werf, trappen naar beneden om de 40 m. Bovenaan straat en panden; bruggen zijn
  laag-gewelfd. Nav-raster op twee hoogtes (3.5) maakt de kelders loopbaar.
- **Domtoren-achtige toren** 95 m: drie vierkante geledingen die kleiner worden (17 → 13 → 9 m), gotische spitsboogvensters
  als modules, open lantaarn bovenin, los van een kerkschip met een plein ertussen. Zichtbaar uit de hele stad (altijd LOD2).
- Smalle straten van 3,5-5 m, oranjere baksteen, pakhuizen met luiken, Neude-achtig plein met een groot postkantoor-achtig
  gebouw, singel met bomen rondom, stationskwartier met een grote overkapping en kantoren.

**Maashaven (Rotterdam), zuid.**
- **Hoogbouw**: torens van 70-150 m met vliesgevels (1,5 m stijlen, 3,5 m verdieping, witte gevelranden), plint van 2 lagen
  donker glas, sommige met een uitkragend blok (gestapelde dozen verschoven). Proef: `shots/2-derde-dag.png`.
- **Wederopbouw**: rechte bakstenen blokken van 5-8 lagen met galerijen, betonnen randen, winkels met luifels; brede
  boulevards (39 m) met tram in de middenberm, fietspaden, verkeerslichten.
- **Tuibrug** (Erasmusbrug-achtig): asymmetrisch, één schuine pyloon van 120 m in de vorm van een omgekeerde, geknikte V,
  tuien als lijnen, wit-blauwgrijs (`#d8dde2`), rijdek 2 × 2 + tram + fietspad, 280 m overspanning. Andere knik en kleur dan het
  origineel.
- **Kubuswoningen-achtig**: rij kubussen van 7,5 m, 54° gekanteld op zeshoekige palen, gevels in geel (`#e0b83a`) en grijs, boven
  een voetgangersbrug. Als één baken in Katendrecht.
- **Haven**: containerkranen (geel, 60 m), containerstapels (instanced, 6 kleuren), loodsen, kades van 3 m hoog met bolders,
  water van de Maas met golven en schepen als decor.

**Overgangen**: tussen de delen ligt water (IJ-achtig in het noorden van Domstad, de Maas in het zuiden), verbonden door de
tuibrug, een tunnel (lus van 400 m, laadt als gewone chunks) en de tram.

---

## 6. Personages in 3D

### 6.1 Opbouw (aansluitend op `persoonSpec` uit ontwerp 06)

`persoon3d.maak(spec)` leest de spec van ontwerp 06 (lichaam, gezicht, haar, kleding per laag) en bouwt één geometrie met
`Vox`-blokjes zoals het verhaalpoppetje (`stad-leeftijd.js:224-233`), maar **op 1,80 m** zonder schaalfactor 1,18.

| deel | maat (m, bij 1,80) | bot |
|---|---|---|
| hoofd | 0,225 × 0,26 × 0,24, kruin 1,775, haar tot 1,80 | `hoofd` |
| nek | 0,12 × 0,08 | `nek` |
| romp | 0,40 × 0,52 × 0,23 (0,94-1,46), schouders 0,34 breed op 1,47 | `borst`, `buik` |
| bekken | 0,34 × 0,10 | `bekken` (wortel) |
| bovenarm / onderarm / hand | 0,11 × 0,35 / 0,10 × 0,27 / 0,09 × 0,11 | `bovenarmL/R`, `onderarmL/R`, `handL/R` |
| bovenbeen / onderbeen / voet | 0,14 × 0,45 / 0,13 × 0,42 / 0,12 × 0,09 × 0,29 | `bovenbeenL/R`, `onderbeenL/R`, `voetL/R` |

15 botten in totaal (de handen zijn één blok; vingers alleen in de karaktermaker en filmpjes). Lengte 1,65-1,95 via de spec
schaalt de botlengtes, niet het hoofd (kleinere mensen hebben relatief grotere hoofden, zoals in het echt). Bouw (smal tot breed)
schaalt romp- en armbreedte ± 12%.

**Starre skinning**: elk blokje hangt voor 100% aan één bot (attribuut `aBot`, `Uint8`); de vertexshader vermenigvuldigt met
`uBot[aBot]` (15 mat4 als uniform). Geen gewichten, geen `SkinnedMesh`-overhead, één draw call per persoon, kleding wisselt
door de geometrie opnieuw te bouwen (±2 ms, alleen bij omkleden).

Kleding als lagen in dezelfde geometrie: broek (benen), bovenlijf, jas (romp en armen iets groter, 1,5 cm), schoenen, hoofd,
gezicht, handen, ketting, pols; details zoals revers, rits, capuchon, strepen per soort (de lijst van ontwerp 06). Gezicht met
oogwit, iris, wenkbrauw per stemming, mond in 6 standen (praten), op 32 texels per meter als vertexkleurblokjes.

**LOD**

| LOD | afstand | driehoeken | hoe |
|---|---|---|---|
| 0 | < 15 m | ±1.400 | eigen mesh, alle details, eigen skelet, schaduw |
| 1 | 15-45 m | ±300 | instanced **per lichaamsdeel** (6 delen: hoofd+haar, romp, 2 armen, 2 benen), kleur per instance, matrices 30 Hz |
| 2 | 45-110 m | ±60 | instanced, één doosfiguur met 2 kleuren (boven/onder), matrices 10 Hz |
| - | > 110 m | 0 | niet getekend, wel gesimuleerd op 2 Hz binnen 200 m |

Maximaal 12 personen op LOD0 tegelijk (speler, gesprekspartner, missiefiguren, dichtstbije voorbijgangers).

### 6.2 Animaties

Clips als JSON-sleutelbeelden per bot (rotaties, bekkenhoogte), in code geschreven (`wezens/clips.js`), afgespeeld met mengen
(0,15 s) en twee lagen (benen / bovenlijf), zodat je kunt lopen en tegelijk dragen of telefoneren.

| clip | duur / tempo | bijzonder |
|---|---|---|
| staan, ademen, rondkijken | 4 s lus | knipperen, gewicht verplaatsen |
| lopen | 1,0 s per dubbele pas bij 2,0 m/s | tempo schaalt met snelheid, voeten op de grond (geen glijden: paslengte 1,0 m) |
| rennen | 0,66 s bij 5,5 m/s | romp 8° voorover |
| sprinten | 0,55 s bij 7,5 m/s | alleen met uithoudingsvermogen |
| sluipen | 1,4 s bij 1,2 m/s | heup 0,15 lager |
| instappen auto | 1,2 s | naar de deur (route), deur open, zitten, deur dicht; uitstappen 0,9 s; bij carjacken eerst trekken |
| zitten | auto, bank, terras, bar | heup op de zitting, handen op stuur/knieën |
| fietsen, scooter | tempo volgt snelheid | |
| vechten | stoot L/R 0,35 s, trap 0,5 s, blokken, geraakt 0,3 s, neergaan 0,8 s, opstaan 1,2 s | treffermoment als gebeurtenis voor de vechtlogica |
| dragen | twee handen (doos), één hand (tas, koffer) | bovenlijflaag |
| werken | wrikken, slot kraken, telefoon, praten met gebaren, handen omhoog | |
| emotes | de 9 bestaande (`stad-emote.js`) | |

Snelheden: lopen 2,0 m/s (stevig, sneller dan echt voor speelbaarheid), rennen 5,5, sprinten 7,5. Nu 5,2 / 9,5 bij een kleinere
stad: met echte maten voelt 9,5 m/s als vliegen. Lange afstanden doe je met fiets, scooter, auto, tram of pont.

### 6.3 Voetgangers

`wezens/voetganger.js`: lopen over stoeppaden uit het nav-raster (afgeleid van wegprofielen: middellijn van de stoep als
looplijn), oversteken bij zebra's en kruisingen, uitwijken (cirkels, krachten op 10 Hz), stilstaan bij etalages, bankjes,
kraampjes. Aantal per zone uit de kaart (dichtheid per 100 m stoep), × dag/nacht/weer. Budget telefoon: 60 actief, desktop 120.
Gameplaylogica (soorten, getuigen, politie, bewoners) komt uit de bestaande `stad-npc.js`/`stad-volk.js` via het gameplay-ontwerp.

---

## 7. Voertuigen

### 7.1 Soorten

| soort | gebruik | lid |
|---|---|---|
| stadsauto, hatchback, sedan, stationwagen, SUV, bestelbus, sportauto, taxi, politie | rijden, verkeer, parkeren | VIP; sportauto uit de showroom HR |
| scooter, fiets, bakfiets | rijden, verkeer, parkeren | VIP |
| sloep, rondvaartboot (decor), speedboot | varen op grachten, Maas en IJ | sloep huren VIP, eigen speedboot HR |
| tram | decor en snelreis (instappen bij een halte) | VIP |
| pont | snelreis over het IJ | VIP |
| bus, vrachtwagen, containerschip | decor | - |

Modellen in `voertuig/modellen.js` met de profieltechniek uit de proef (zijprofiel geëxtrudeerd, kas apart, wielen als
cilinders, gele kentekenplaten zonder tekst), per soort één geometrie. Lakkleur via een **lakmasker** in de vertexkleur
(alfakanaal 1 = lak): de shader mengt de instancekleur alleen daar in, dus één geometrie voor alle kleuren en glas, banden en
lichten blijven goed. 8 lakkleuren per soort plus metallic (hogere glans).

### 7.2 Rijgedrag (arcade met gewicht)

Fietsmodel (wielbasis per soort), 60 Hz:
- **Auto**: 0-50 km/h in 4,5 s (hatchback), top 120 km/h (sport 160), remmen 9 m/s², stuurhoek max 32° die afneemt met snelheid
  (bij 100 km/h 8°), grip per ondergrond: asfalt 1,0, klinkers 0,9, nat × 0,75, sneeuw × 0,5. Handrem: achtergrip × 0,35
  (slippen). Gewichtsoverdracht alleen zichtbaar: kap duikt 2° bij remmen, helt 3° in een bocht.
- **Scooter/fiets**: top 45 / 25 km/h, kantelen in bochten (tot 25°), botsen = eraf vallen (animatie, 1 s).
- **Boot**: stuwkracht, waterweerstand, traag draaien (sloep 35°/s), drijft na; botsen tegen kades als glijden; doorvaarthoogte
  van bruggen telt (speedboot 1,6 m, sloep 1,2 m).
- Botsingen: rechthoek tegen veelhoeken en rechthoeken (SAT) en het terugduwen met spin uit `stad-cars.js:148-236`; die logica
  is goed en gaat bijna 1-op-1 over.

### 7.3 Verkeer

- Rijstrookgraaf uit het bouwscript. **Volgen** met een vereenvoudigd IDM (gewenste snelheid per weg, 1,5 s volgtijd, 2 m
  minimum), **kruisingen** met voorrang van rechts in Amsterdam en Utrecht, **verkeerslichten** (60 s cyclus) op Rotterdamse
  boulevards en bij bruggen, wachten voor zebra's met voetgangers.
- Aantal: telefoon 25, desktop 45 rijdende auto's binnen 220 m, plus 6-10 fietsers en scooters; verschijnen en verdwijnen buiten
  beeld (achter de camera of > 180 m, als `stad-cars.js:44`). Simulatie dichtbij 60 Hz, 60-220 m op 10 Hz langs de strook.
- **Trams** op vaste lijnen, 30 km/h, stoppen 20 s bij haltes, bellen bij voetgangers op het spoor; geen botsfysica (je wordt
  weggeduwd en valt). Politie en gameplay-voertuigen gebruiken dezelfde rijlogica met andere doelen.

### 7.4 Parkeren

Parkeervakken in de wegprofielen (langs kades en woonstraten): het bouwscript zet er geparkeerde auto's als **instances** in
(60-70% bezet, vaste zaad). Kom je binnen 8 m en doe je iets (inbreken, instappen, botsen), dan wordt die instance een
**echt voertuig** (dynamisch object) en blijft dat tot je 150 m weg bent. Je eigen auto staat waar je hem liet (`S.stad.voertuig`),
of wordt gebracht (telefoon). Rijdend verkeer dat parkeert: op 2 Hz een kans per vrij vak langs de route.

### 7.5 Schade

Schade 0-100 per voertuig, verdeeld over vier zones (voor, achter, links, rechts). Zichtbaar zonder vervormen van vertices:
- per zone 3 standen: heel, deuk (donkere textuurvlekken via het lakmasker + 3 cm inbuiging van de bumper als vaste
  vertexverschuiving per stand), kapot (bumper hangt: losse delen kantelen);
- koplamp of achterlicht kapot bij > 40 in die zone (emissie uit);
- rook vanaf 60 (deeltjes, grijs, 1 draw call), vuur vanaf 90 met 8 s tot uitbranden; motor sputtert (geluid) en topsnelheid
  − 35% bij 100 (zoals nu `stad-cars.js:268`).
Geen vervorming per vertex en geen losse onderdelen die rondvliegen: duur en weinig winst in pixelstijl.

---

## 8. Camera's en besturing

### 8.1 Profielen

Elk profiel rekent een doel uit: positie, kijkpunt, fov, near/far.

| | boven (2,5D) | derde persoon | eerste persoon |
|---|---|---|---|
| hoogte/afstand | pitch 52° (instelbaar 40-65°), afstand 36 m (zoom 18-60) | 3,6 m achter, 2,15 hoog, 0,6 opzij (staand 5,4 / 2,9 / 0) | oog 1,68 m, 0,1 m voor het hoofd |
| fov liggend / staand | 34° / 42° | 55° / 62° | 70° / 78° |
| near / far | 1 / mistgrens | 0,1 / mistgrens | 0,05 / mistgrens |
| in de auto | 30 m achter, pitch 45° | 6,5 m achter, 2,4 hoog, kijkt mee met de weg | bestuurdersstoel, 1,25 m |
| draaien | vrij (muis rechts slepen, Q/E, twee vingers) | muis/rechterduim | muis/rechterduim |
| klikken | route lopen naar het punt (nav) | actie | actie op wat in het richtpunt ligt |

**Overgang**: 0,45 s, ease-in-out. Positie langs een boog (eerst omhoog of omlaag, dan erheen, zodat de camera niet door
een gevel gaat), kijkrichting via slerp, fov mee. Naar eerste persoon wordt de eigen figuur in de laatste 0,15 s weggedithered.
Vooraf gecompileerd, dus geen hapering (fout 8 uit inventaris 06).

**Botsing**: straal van het kijkpunt naar de wenspositie tegen de botsingsveelhoeken (gebouwen, muren), opschuiven tot 0,3 m
ervoor; laag spul (bankjes, auto's) telt niet. Met de muur pal achter je: camera omhoog en over de schouder (zoals nu, `stad-cam.js:74-77`).

### 8.2 Doorkijk in de bovenstand

Wat tussen camera en speler staat (bladeren, gevels, daken) wordt binnen een cirkel rond de speler (straal 11% van de
beeldhoogte) **weggedithered** (2 × 2-patroon, zacht naar de rand), alleen als het dichterbij de camera is dan de speler. Geen
doorzichtigheid (geen sorteerproblemen). In de proef zichtbaar als het rasterrandje in de boom (`shots/1-boven-dag.png`).
Daken van panden waar de speler naast staat gaan in hun geheel weg als hij in een steeg tussen hoge gevels staat.

### 8.3 Besturing

**Toetsenbord en muis** (op toetspositie, `e.code`):

| actie | toets |
|---|---|
| lopen | WASD / pijlen |
| rennen (vasthouden) / sprinten (dubbel tikken) | Shift |
| actie (deur, praten, pakken) | E of linkermuisknop (in derde/eerste persoon) |
| keuzerad als er meer acties zijn | E vasthouden |
| instappen / uitstappen | F |
| camera wisselen | V (boven → derde → eerste) |
| draaien (bovenstand) | Q / E-alternatief: rechtermuisknop slepen |
| zoomen | muiswiel |
| sluipen | C |
| vechten | linker- en rechtermuisknop, spatie blokkeren (alleen in een gevecht) |
| auto | W gas, S rem/achteruit, A/D sturen, spatie handrem, H toeter |
| telefoon / kaart | Tab of J / M |
| pauze | Esc |

Muis vastzetten (pointer lock) alleen in derde en eerste persoon, na een klik; Esc laat los.

**Telefoon**:
- **Duimstick links**: verschijnt waar je duim neerkomt in de linker 45% van het scherm, straal 56 px, dode zone 12%,
  > 85% uitslag = rennen (instelbaar: "rennen met knop").
- **Rechterhelft vegen** = kijken (gevoeligheid instelbaar), knijpen = zoomen in de bovenstand.
- **Knoppen** rechtsonder: Actie 72 px (label van de dichtstbijzijnde handeling erboven), Ren 56 px, en per situatie één
  extra 56 px-knop (Instappen, Stoot, Rem). Camera en telefoon rechtsboven, 44 px. Niets kleiner dan 44 px.
- In de auto: stick links = sturen en gas (richting zoals nu `stad-cars.js:262-264`), knoppen Rem en Handrem rechts.
- Standaard op telefoon: **derde persoon**; de keuze wordt onthouden.
- Gamepad (Gamepad API): linker stick, rechter stick, A actie, B rennen, X instappen, Y camera; geen extra werk aan de rest.

Invoer wordt in `invoer.js` samengevoegd tot assen en knoppen met tijdstempel, en één keer per simulatiestap gelezen.

---

## 9. Binnenruimtes

### 9.1 Welke

Bij de lancering 14 echte interieurs (de rest is een loket met paneel, gameplay-ontwerp 6.3): Café Het Gat, Onderbank,
Casino Royaal, Politiebureau, De Bajes (cel en binnenplaats), Kledingzaak en kapper, Juwelier, Garage, Notaris, eigen woning
(3 maten), Wasserette, Sportschool, Gokhal; voor High roller daarbij Penthouse en Privéclub De Kroon. Het gameplay-ontwerp
bepaalt de definitieve lijst; de techniek hieronder geldt voor elk.

### 9.2 Hoe gemaakt

`bron/stad2/binnen/<id>.json`: kamers als rechthoeken met hoogte, deuren tussen kamers, ramen naar buiten, meubels uit een
interieur-bouwdoos (balie, bar, tafel, stoel, kast, rek, kluis, speeltafel, cel, bank, spiegel, lamp), lichtbronnen, plekken
(waar NPC's staan, waar handelingen zijn). Het bouwscript maakt er een `.sch` van met gebakken licht in de vertexkleur.
Budget: ≤ 40 k driehoeken, ≤ 30 draw calls, ≤ 6 echte lampen, ≤ 3 MB.

### 9.3 Laden en overgang

- **Voorladen** zodra je binnen 25 m van de deur bent (`binnen.voorladen`), in de worker, plus shadercompilatie op de
  achtergrond. Meestal klaar voor je bij de deur bent.
- **Overgang**: de figuur loopt de deur in (0,5 s, camera volgt), **ditherwipe** naar zwart in 0,35 s (pixelstijl), wissel van
  scène, wipe terug. Totaal ±1 s. Is het interieur nog niet klaar, dan blijft het zwart met een klein laadteken (max 2 s
  bedoeld; daarna wachten met tekst "Even geduld").
- Binnen is het een **eigen `THREE.Scene`**; de stad blijft in het geheugen maar wordt niet getekend en niet gesimuleerd
  (behalve politie en missies die je binnen kunnen volgen, op 2 Hz). Ramen tonen een vooraf gemaakt pixelbeeld van buiten
  (per tijd van de dag gekleurd door dezelfde kleurcorrectie), geen echte doorkijk.
- Camera binnen: derde persoon dichterbij (2,6 m) of eerste persoon; bovenstand wordt binnen een vaste schuine
  "poppenhuis"-camera zonder plafond (handig op telefoon).
- Naar buiten: zelfde wipe, je staat op het stoepje, camera in de stand van voor binnenkomst.

---

## 10. Geluid en HUD-koppeling

- **Geluid** (`geluid/geluid.js`): Web Audio, maximaal 16 stemmen, 3D-paneel (`PannerNode`, HRTF alleen op desktop) voor
  bronnen binnen 40 m. Sfeerlagen per stadsdeel en tijd (gracht: water, fietsbellen, meeuwen; Domstad: klokken elk speluur,
  terrassen; Maashaven: havengeluid, scheepshoorns, verkeer), gemengd op afstand tot de zonegrens. Muziek als vooraf gemaakte
  lussen (OGG, 60-90 s) in plaats van de sequencer met een timer van 40 ms (`stad-sfx.js:151`); de piepjes en blips uit
  `stad-sfx.js` blijven. Alles start pas na de eerste aanraking/toets (browserregel).
- **HUD**: DOM boven het canvas, gemaakt door het UI-ontwerp. De engine stuurt alleen gebeurtenissen (2.2) en `hud.*`-aanroepen;
  de HUD werkt alleen bij als iets verandert. **Minikaart**: `kaart-256.png` als ondergrond, markers en de pijl in een canvas
  van 160 px, bijgewerkt op 10 Hz zonder layout te lezen (maten één keer bij resize). Grote kaart: dezelfde png met zoom en lagen.

---

## 11. Prestaties

### 11.1 Budgetten per apparaatklasse

| klasse (voorbeeld) | spelpixels | fps | CPU/beeld | draw calls | driehoeken (incl. schaduw) | GPU-geheugen | JS-heap |
|---|---|---|---|---|---|---|---|
| telefoon laag (Mali-G52, Helio G-serie, iPhone 8-11) | 360 | 30 vast | ≤ 10 ms | ≤ 80 | ≤ 140 k | ≤ 110 MB | ≤ 90 MB |
| telefoon midden (Adreno 6xx, iPhone 12-13) | 420 | 30-60 | ≤ 8 ms | ≤ 110 | ≤ 220 k | ≤ 160 MB | ≤ 120 MB |
| desktop geïntegreerd (Intel Iris Xe, M1) | 450 | 60 | ≤ 6 ms | ≤ 180 | ≤ 450 k | ≤ 300 MB | ≤ 180 MB |
| desktop los (GTX 1060 en beter) | 450-540 | 60+ | ≤ 6 ms | ≤ 250 | ≤ 800 k | ≤ 400 MB | ≤ 200 MB |

CPU-verdeling telefoon midden (8 ms): simulatie speler/voertuigen 1, verkeer 1, voetgangers 1,5, animatie 1, culling en
chunks 1, three.js render 2,5. De HUD mag samen niet meer dan 1 ms per beeld kosten.

### 11.2 Instancing en samenvoegen

- **Gebouwen**: per chunk per materiaal één samengevoegde mesh per LOD (bouwscript). Een chunk is dus ±7 draw calls op LOD0.
- **Props**: `InstancedMesh` per soort per chunk (bomen stam + kruin, lantaarns paal + kap, paaltjes, fietsen, banken,
  prullenbakken, containers, geparkeerde auto's per soort). Lijst per chunk, alleen zichtbare chunks in beeld.
- **Mensen**: zie 6.1. **Verkeer**: één `InstancedMesh` per voertuigsoort voor alle rijdende auto's buiten 30 m; dichtbij een
  eigen mesh (dan kunnen schade en deuren bewegen).
- Proef: een grachtstraat van 160 m met ±50 panden aan twee kanten, ±60 bomen, 30 lantaarns, 100 paaltjes, 13 fietsen en 5 auto's is **48-57 draw
  calls** inclusief schaduwpas.

### 11.3 LOD en culling

| | LOD0 | LOD1 | LOD2 |
|---|---|---|---|
| gebouwen | < 70 m: modules met diepte (dagkanten, kozijnen, roeden), 300-1.500 drieh. per pand | 70-260 m: doos per pand met gevel in de atlas (ramen als textuur), dak, ±40 drieh. | > 260 m: silhouet per chunk ≤ 2 k drieh. |
| props | < 60 m | bomen 60-180 m als 2 kruisende kaartjes; paaltjes, fietsen weg | weg |
| water | shader vol | zonder glinstering | vlakke kleur |
| bakens | altijd LOD1-detail tot 1,5 km | | |

- Wisselen met een ditherovergang van 0,3 s (geen ploppen), met 10% marge tegen heen-en-weer.
- **Frustum culling** per chunk en per LOD-mesh (eigen bounding box per chunk, niet één bol over de hele stad: fout 2).
- **Afstand**: niets voorbij de mistgrens (far = mistgrens).
- **Occlusie per blok** (alleen derde/eerste persoon): van elk bouwblok een doos; een chunk achter een rij hoge gevels die
  de camera helemaal afdekken wordt overgeslagen. CPU-test op 8 hoekpunten, 10 Hz. Grachten en boulevards zijn breed, dus de
  winst zit vooral in Domstad (smalle straten).
- De proef toont waarom LOD nodig is: één straat op LOD0 is al 228 k driehoeken in beeld; met LOD1 vanaf 70 m blijft daar ±90 k van over.

### 11.4 Kwaliteitsstanden die zichzelf instellen

| | laag | midden | hoog | ultra |
|---|---|---|---|---|
| spelpixels (korte kant) | 360 | 420 | 450 | 540 |
| schaduw | contact + AO | 1024², ±32 m, om het beeld | 2048², ±40 m | 2 cascades |
| echte lampen | 2 | 4 | 8 | 8 |
| gloed in post | uit | aan | aan | aan |
| LOD-afstanden | × 0,7 | × 0,85 | × 1 | × 1,3 |
| chunkringen LOD0/LOD1 | 1 / 2 | 1 / 2 | 1 / 3 | 2 / 4 |
| voetgangers / verkeer | 35 / 15 | 60 / 25 | 100 / 40 | 140 / 50 |
| water | vlak | golfjes | golfjes + glinstering | + spiegeling |
| regen-deeltjes | 500 | 900 | 1.200 | 1.600 |

- **Bij de start**: `WEBGL_debug_renderer_info` (naam van de GPU) plus een meting van 1,5 s in het laadscherm (een vaste
  testscène op 420 spelpixels) kiest de begin-stand. Onbekend apparaat: midden.
- **Tijdens het spelen**: gemiddelde beeldtijd over 2 s. Boven 90% van het budget: eerst de **resolutie** in stapjes van 6%
  omlaag (tot 80% van de stand), daarna één stand lager. Onder 60% van het budget gedurende 10 s: weer omhoog, in omgekeerde
  volgorde. Nooit vaker dan één wissel per 5 s, nooit tijdens een achtervolging of filmpje.
- Een keuze van de speler in de instellingen is het plafond; "Automatisch" is standaard.
- Telefoon: fps-plafond 30 op laag en midden (stabiel is beter dan schommelen tussen 40 en 60); 60 als de speler dat kiest.

### 11.5 Laden zonder haperen

- Chunks in een **Web Worker** ophalen en ontleden; naar de GPU **maximaal 1 chunk per beeld en ≤ 2 ms** (attributen in
  stukken als het meer is).
- Ring rond het **camerafocus plus 2 s vooruit** in de bewegingsrichting (in een auto op 30 m/s: 60 m vooruit).
- Alle shadercombinaties bij het laden voorcompileren (2.4 stap 5); materialen zijn gedeeld, dus nieuwe chunks maken geen
  nieuwe programma's.
- Objectpools voor voetgangers, auto's, deeltjes; geen `delete` op hete objecten; geen nieuwe arrays per beeld.

### 11.6 Meten

- **Debugpaneel** (F3 of `?debug=1`): fps, beeldtijd p50/p95, tijd per systeem, draw calls, driehoeken, geometrieën, texturen,
  geheugen, geladen chunks per ring, kwaliteitsstand en resolutiefactor.
- **`scripts/stad2/meet.js`** (Playwright, aangepast uit `inventaris/06-beelden/meet-pixelstad.js`): vaste routes (gracht lopen,
  boulevard rijden, werf, bovenstand rond de Dom), desktop en telefoon met 4× CPU-vertraging. Faalt als draw calls, driehoeken,
  JS per beeld of lange taken (> 50 ms buiten het laden) het budget van "telefoon midden" overschrijden.
- **Echte telefoons**: een Android middenklasse en een iPhone van 4-5 jaar oud via een lokale tunnel naar de devserver, bij elke
  bouwstap (13). SwiftShader zegt niets over GPU-tijd (inventaris 06, voorbehoud).

---

## 12. Wat we overnemen en wat nieuw komt

### 12.1 Per bestand uit de oude code

| bestand | wat we overnemen | waar het heen gaat |
|---|---|---|
| `stad-game.js` | speltijd en klok (`:32-46`), daglichtcurve, botsen per as met glijden, "vast = naar dichtstbijzijnde vrije plek" | `licht.js`, `botsing.js`; lus, renderer, post en voetgangers opnieuw |
| `stad-gfx.js` | het idee van `GB` (bouwer per materiaal), vertexkleur-AO, chunks met nabij/ver (`:451-485`), lichtpoelen als vlak | `bouw/gb.js` (uitgebreid), bouwscript; atlas uit code, grondcanvas, mensen opnieuw |
| `stad-cam.js` | camera-inschuiven bij een muur, "over de schouder" bij een muur achter je, kijkrichting in de auto | `camera/profielen.js`; wisselen, lucht en botsing opnieuw |
| `stad-map.js` | wijknamen-idee, A* met gladtrekken, wegennet-graaf, vaste zaad voor vullen | `nav.js`, `wegennet.js`; het raster en de inhoud niet (nieuwe kaart) |
| `stad-kit.js` | pixelportret 24 × 24 (tot ontwerp 06 `persoonPix` er is), dialoogvenster, pixeliconen | HUD-laag; `kit.blocks` niet meer nodig |
| `stad-leeftijd.js` | `Vox`-bouwer, gedetailleerd hoofd, kleding-details, skeletnamen | `persoon3d.js` (op 1,80 m, starre skinning); de verhaalcode zelf blijft bevroren |
| `stad-cars.js` | rijlogica (gas, remmen, sturen, grip bij weer), SAT-botsing en impuls (`:148-236`), schade, versuft, verkeer dat buiten beeld verschijnt, auto's openbreken | `rijden.js`, `schade.js`, `verkeer.js`; modellen van kistjes en losse meshes niet |
| `stad-sfeer.js` | weerplan per speldag (`:19-78`), weereffect op spel (grip, politie, energie), seizoenen | `weer.js` (logica 1-op-1), tekenen opnieuw |
| `stad-binnen.js` | idee interieur als aparte ruimte met eigen licht en botsing | `binnen.js` (eigen scène, voorladen, wipe) |
| `stad-sfx.js` | effectgeluiden en blips | `geluid.js`; sequencer vervangen door lussen |
| `stad-avatar.js`, `stad-emote.js` | lijst emotes en bezigheden, ademen/knipperen | `clips.js` |

### 12.2 Omvang van de onderdelen

| onderdeel | nieuw of over | omvang |
|---|---|---|
| kern: lus, systemen, bus, meten, opslag, laden | nieuw | middel |
| kwaliteit (benchmark en sturing) | nieuw | klein |
| bouwscript, chunkformaat, controleer | nieuw | **groot** |
| chunkloader + worker | nieuw | middel |
| nav-raster, botsing, wegennet | deels over | middel |
| bouwdoos Amsterdam (uit de proef) | nieuw | middel |
| bouwdoos Utrecht incl. werven en Dom-achtige toren | nieuw | middel |
| bouwdoos Rotterdam incl. torens, tuibrug, kubussen, haven | nieuw | **groot** |
| wegprofielen, water, bruggen, props | nieuw | middel |
| kaartinhoud: drie stadsdelen tekenen in JSON | nieuw | **groot** (de grootste klus) |
| renderer, licht, lucht, post, omgevingskaart (uit de proef) | nieuw | middel |
| weer en natte straat | logica over | klein |
| persoon3d, skelet, starre skinning, LOD | deels over | **groot** |
| animatieclips (±40) | nieuw | middel |
| menigte en voetgangers | deels over | middel |
| voertuigmodellen (12 soorten) en lakmasker | nieuw | middel |
| rijden, schade, verkeer, parkeren | grotendeels over | middel |
| boten, tram, pont | nieuw | middel |
| camera met profielen en overgangen | nieuw | middel |
| invoer (toetsen, muis, stick, gamepad) | nieuw | klein |
| binnenruimtes: techniek | deels over | middel |
| binnenruimtes: 14-16 interieurs | nieuw | **groot** |
| geluid | deels over | klein |
| HUD-koppeling, minikaart | nieuw | klein |
| meetscript en debugpaneel | deels over | klein |

---

## 13. Risico's en plan B

| risico | kans | gevolg | plan B |
|---|---|---|---|
| Telefoon-GPU haalt 30 fps niet met schaduw en post | middel | hapert | stand laag (geen zonschaduw, contactschaduw), spelpixels 360, gloed uit; meten bij stap 2 op echte telefoons voordat er meer stad komt |
| iOS Safari sluit de tab bij te veel geheugen | middel | crash | ring LOD0 = 1 chunk (3 × 3 wordt 1 + rand LOD1), atlassen 512², interieurs pas laden bij de deur; geheugenteller in het debugpaneel met grens 300 MB totaal |
| Bouwscript wordt te traag of te ingewikkeld | middel | ontwerpers wachten | bouwen per deel en per chunk (`--deel`, `--chunk`), cache op bestandshash; uiterste plan B: chunks in de browser bouwen in een worker uit dezelfde JSON (de bouwdoos draait al in de browser) |
| Kaartinhoud (3 delen, ±2,9 km²) kost te veel tekenwerk | **hoog** | stad niet af bij lancering | blokken worden automatisch gevuld uit stijl + veelhoek, dus alleen wegen, water en plekken met de hand; lancering met de drie delen in de kern (± 1,4 × 1,0 km) en de rand als LOD2-decor dat later speelbaar wordt |
| Mensen op 1,80 m zijn op telefoon in de bovenstand te klein om te lezen | middel | slecht overzicht | bovenstand zoom 18-60 m met standaard 30 m op telefoon, contourlijn en een kleine stip-markering onder je eigen figuur; geen grotere mensen |
| Starre skinning ziet er stijf uit bij ellebogen en knieën | laag | lelijk | twee blokjes per gewricht met een klein overlappend "kogeltje" (zoals in het verhaal); echte gewichten alleen op LOD0 als het moet |
| `HalfFloat`-rendertarget niet ondersteund (oude Android) | laag | geen HDR-post | terugval: 8-bits target, tonemapping in de materialen (`renderer.toneMapping`), gloed uit |
| Camera-overgang door gevels | middel | lelijk | boog via een punt boven de speler; als de straal geblokkeerd is: harde wissel met ditherwipe van 0,2 s |
| Verkeer loopt vast op kruisingen | middel | opstoppingen | wachttijd > 8 s: auto mag voorrang nemen; > 20 s buiten beeld: verwijderen |
| Bundelen met esbuild breekt modules | laag | | in productie native ES-modules met `modulepreload`-lijst (server maakt die), zonder bundel |
| Herkenbare bakens lijken te veel op beschermde ontwerpen of merken | laag | juridisch gedoe | "in de geest van": andere verhoudingen, kleuren en namen; geen logo's, geen echte huisstijlen; lijst bakens laten nalopen (vraag 1) |
| Verhaalmodus raakt beschadigd | laag | eis eigenaar | stad2 deelt geen bestand met het verhaal (eigen vendor-kopie); rooktest van het verhaal draait bij elke bouwstap |
| SwiftShader-metingen misleiden | zeker | verkeerde conclusies | alleen calls, driehoeken, CPU en geheugen uit SwiftShader; GPU-tijd alleen van echte telefoons |

---

## 14. De technische proef

`docs/revamp/ontwerp/proef-stad/index.html` gebruikt three.js r185 uit `public/stad/vendor` en laat zien:

- een Amsterdamse grachtstraat (±50 panden uit de modulaire bouwdoos: trap-, hals-, klok- en lijstgevels, dagkanten, roeden,
  stoepjes, hijsbalken, luifels), kade, boogbrug met lichtjes, iepen, lantaarns, paaltjes en fietsen (instanced);
- Rotterdamse torens (128, 92 en 70 m) met vliesgevel en witte randen, en een havenkraan aan het eind van de gracht;
- een hatchback van 4,05 × 1,78 × 1,48 m, geparkeerde auto's, en drie mensen van 1,68, 1,80 en 1,84 m;
- het licht, de schaduw, de omgevingskaart, het water en de nabewerking van hoofdstuk 5, voor dag, gouden uur en nacht.

Openen: `python3 -m http.server 3111 --bind 127.0.0.1` in de repo-root, dan
`http://127.0.0.1:3111/docs/revamp/ontwerp/proef-stad/?cam=boven|derde|eerste&t=dag|avond|nacht`.
Schermafbeeldingen opnieuw maken: `node docs/revamp/ontwerp/proef-stad/shots.js` (Playwright).

| schermafbeelding | spelpixels | draw calls | driehoeken |
|---|---|---|---|
| `shots/1-boven-dag.png` | 800 × 450 (×2) | 48 | 228 k |
| `shots/2-derde-dag.png` | 800 × 450 (×2) | 56 | 228 k |
| `shots/3-eerste-dag.png` | 800 × 450 (×2) | 54 | 227 k |
| `shots/4-derde-avond.png` | 800 × 450 (×2) | 57 | 229 k |
| `shots/5-derde-nacht.png` | 800 × 450 (×2) | 55 | 228 k |
| `shots/6-telefoon-derde-dag.png` | 390 × 844 (×3) | 56 | 228 k |

Wat de proef bewijst: de stijl werkt (pixelig, strak, realistischer door dagkanten, schaduw en kleurcorrectie, maar duidelijk
geen GTA); de verhoudingen kloppen (mens naast auto en deur); een volle straat kost minder dan 60 draw calls; de nacht leeft van
ramen en vier echte lampen. Wat hij niet bewijst: GPU-tijd op telefoons (SwiftShader), LOD (alles staat op LOD0, vandaar
228 k driehoeken), animatie en streaming. Bijgesteld na het kijken: water donkerder en minder spiegelend (was te licht),
glas- en lakreflectie omlaag (auto werd wit), mist dunner (torens verdwenen), kleinere kruinblokjes, een hogere camera op
staande telefoons.

---

## Raakvlakken

| ontwerp | wat ik nodig heb | wat ik lever |
|---|---|---|
| 06 personage en kleding | `persoonSpec` met lichaam, gezicht, haar, kleding per laag en per stuk soort/kleur/materiaal; 3D-details per soort | `persoon3d.maak(spec)` op 1,80 m met 15 botten, 3 LOD's, animatieclips; de 3D-voorvertoning in de karaktermaker kan dezelfde module gebruiken |
| gameplay pixelstad (07-vervolg) | lijst gebouwen met binnenruimte, plekken per stadsdeel, voertuigen per lidmaatschap, missiesjablonen en wat ze van de wereld vragen | kaartformaat met plekken, zones, `nav.route`, bus-gebeurtenissen, `binnen.ga`, `voertuig.*`, verkeer en politievoertuigen, `S.stad`-plek |
| UI / HUD | HUD-componenten (actielabel, doel, meldingen, minikaart-kader, knoppen op telefoon) | `hud.*`-aanroepen en gebeurtenissen; maten van de telefoonknoppen (8.3); `kaart-256.png` |
| minigames | het raamwerk (koers 2.3) | `S2.lus.pauze('minispel')`: wereld bevroren, één stilstaand beeld als achtergrond |
| server/opslag | opslag na wijziging met vertraging, servertijd | `S.stad` met events, nooit periodiek |
| verhaal (bevriezen) | de bevroren kopie onder `public/verhaal/` | geen gedeelde bestanden; eigen vendor-kopie in `public/stad2/vendor/` |
| geluid/muziek (indien er een ontwerp komt) | lussen per stadsdeel | sfeermenger en 3D-bronnen |

## Bouwvolgorde

1. **Kaal raamwerk** (week 1): `kern/*`, `invoer/*`, `beeld/renderer.js`, `post.js`, `licht.js`, `lucht.js`, `camera/*` met
   overgangen; de proefstraat als eerste "chunk" in de browser gebouwd. Debugpaneel. Bestanden: `public/stad2/stad.html`,
   `src/kern/`, `src/beeld/`, `src/camera/`, `src/invoer/`, `src/bouw/gb.js`, `gevels-ams.js`.
2. **Meten op echte telefoons** (2 apparaten) met de proefstraat en 40 voetgangerdozen; budgetten in 11.1 bijstellen.
3. **Kaartpijplijn**: `bron/stad2/kaart/ams.json` (4 × 4 chunks Grachtengordel), `scripts/stad2/bouw.js`, `controleer.js`,
   `.sch`-formaat, `wereld/chunks.js` + worker, `nav.js`, `botsing.js`, LOD0-2, `kaart-256.png`.
4. **Personage**: `wezens/persoon3d.js`, `skelet.js`, `animatie.js`, `clips.js` (staan, lopen, rennen, instappen, zitten),
   koppeling met `persoonSpec` (ontwerp 06). Daarna `menigte.js`, `voetganger.js`.
5. **Voertuigen**: `voertuig/modellen.js`, `rijden.js`, `schade.js`, `verkeer.js`, `parkeren.js`; daarna `fiets.js`, `boot.js`, `tram.js`.
6. **Licht compleet**: nacht met lampen en ramen, `weer.js`, natte straat, regen, sneeuw, hoogtemist, omgevingskaart per uur.
7. **Domstad en Maashaven**: `gevels-utr.js`, `gevels-rdam.js`, `brug.js`, `bakens.js`, werven op twee hoogtes, kaartinhoud.
8. **Binnenruimtes**: `binnen/binnen.js`, `interieur-bouw.js`, eerste drie interieurs (Café Het Gat, Onderbank, woning), daarna de rest.
9. **Geluid, HUD-koppeling, opslag, laadscherm**, gameplay aansluiten (gameplay-ontwerp).
10. **Afwerken**: kwaliteitssturing fijnstellen, `meet.js` in de vaste testset, bundel, `/stad` omzetten.

## Hoe we testen dat het af is

1. `node scripts/stad2/meet.js` slaagt op alle vier routes: telefoonprofiel (390 × 844, 4× CPU) ≤ 110 draw calls, ≤ 220 k
   driehoeken, JS per beeld p95 ≤ 8 ms, geen lange taak > 50 ms na het eerste beeld; desktop ≤ 180 calls.
2. Op twee echte telefoons (Android middenklasse, iPhone 12 of ouder): 30 fps vast op stand midden langs de gracht, op de
   boulevard in een auto en op de werf; geen tabcrash na 20 minuten spelen door alle drie de delen.
3. Eerste beeld ≤ 5 s op een gesimuleerde 4G-verbinding (Playwright, 9 Mbit/s, 150 ms) met koude cache.
4. Maten (automatische test op de modellen): speler 1,80 m ± 2 cm, deur 2,10 m, elke auto lager dan 1,95 m behalve busjes,
   ooghoogte 1,68 m; geen personage-bounding box hoger dan een sedan + 0,40 m.
5. Camerawissel in alle combinaties zonder nieuw shaderprogramma (`renderer.info.programs` gelijk voor en na) en zonder
   beeld > 50 ms.
6. Bij 15 fps (CPU-vertraging) legt de speler in 10 s rennen 55 m ± 3% af (vaste stap, geen slow motion).
7. Minispel open: `missie`- en AI-systemen draaien 0 keer (systeemteller in het debugpaneel).
8. Binnen en buiten gaan ≤ 1,2 s met voorladen; geen hapering > 50 ms tijdens de wipe.
9. Kaartcontrole geeft 0 fouten; elke deur uit `kaart.json` is met `nav.route` bereikbaar vanaf de start.
10. De rooktest van `/verhaal` slaagt na elke bouwstap.
11. Drie mensen die de stad niet kennen, noemen bij schermafbeeldingen per deel de juiste stad (Amsterdam, Utrecht, Rotterdam).

## Vragen voor de eigenaar

1. **Herkenbaarheid van bakens**: mogen de tuibrug, de Dom-achtige toren en de kubuswoningen duidelijk op de echte lijken
   (met andere naam en verhoudingen), of wil je ze losser, zodat er geen discussie over na-bouwen kan ontstaan?
2. **Oudste telefoon die moet werken**: is "iPhone 8 / Android van 2019 op stand laag" de ondergrens, of mag het een jaar of
   twee nieuwer? Dat bepaalt of stand laag zonder zonschaduw genoeg is.

## Bezwaar tegen de koers

Geen bezwaar. Eén aanvulling op koers 2.2: het klikspel krijgt een bundel die de server aan elkaar plakt; de stad gebruikt ES-modules
met een esbuild-bundel (niet geminificeerd), omdat de engine uit veel kleine modules bestaat die ook in Node (bouwscript) draaien.
Dat past binnen "bundelen mag, geen minificatie".
