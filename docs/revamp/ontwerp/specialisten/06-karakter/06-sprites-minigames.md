# Specialist 06-karakter/06: van één personage-model naar sprites in canvas

Gelezen: `BRIEF.md`, `00-koers.md`, inventaris 05 (§2, §4, §6.6) en 04 (§1, §3, §4, §6b), concept `ontwerp/06-karakter-kleding.md`
(§1-3, §9, tests), `proef-persoon/persoon-proef.html` (skelet, `vorm`, `hand`), specialisten 02/09 en 02/10. Code: `flee-art.js`,
`flee.js`, `carchase.js`, `jackgames.js`, `pages/hits.js`, `crimegames.js`, `jailbreak.js`. Rekenwerk met een klein node-script
(bladmaten en geheugen). Tijden hieronder zijn doelen om te meten, geen metingen: op deze machine is niets zwaars gedraaid.

## 1. Beste praktijk

1. **SVG gaat niet rechtstreeks naar een bitmap.** `createImageBitmap(svgBlob)` werkt in geen enkele browser, ook al staat
   het in de specificatie. De werkende weg is `img.src = blob:` → `await img.decode()` → `drawImage` op een canvas, en dat
   kan alleen op de hoofddraad (geen `Image` in een worker). Een SVG zonder `width`/`height` heeft geen eigen maat.
   [Stack Overflow, Cannot create bitmap from SVG](https://kiwix.lema.org/stackoverflow.com_en_all_2023-11/questions/69314193/cannot-create-bitmap-from-svg) ·
   [MDN, HTMLImageElement.decode()](https://developer.mozilla.org/docs/Web/API/HTMLImageElement/decode)
2. **Wat wel in een worker kan**: `OffscreenCanvas` (Chrome 69, Firefox 105, Safari 16.4) en `Path2D`, dat ook een
   SVG-padstring (`d`) slikt. Een tekenaar die een lijst tekenopdrachten maakt, kan dus later ook buiten de hoofddraad tekenen.
   [web.dev, OffscreenCanvas](https://web.dev/articles/offscreen-canvas) · [MDN, Path2D](https://developer.mozilla.org/docs/Web/API/Path2D) ·
   [MDN, Path2D()-constructor](https://developer.mozilla.org/docs/Web/API/Path2D/Path2D)
3. **Pixeldichtheid**: de buffer moet `CSS-maat × devicePixelRatio` zijn, anders vergroot de browser en wordt het vaag. Voor
   sprites betekent dat: maak ze op de maat waarop ze getekend worden, in apparaatpixels, niet op een vaste 96.
   [web.dev, High DPI Canvas](https://web.dev/articles/canvas-hidipi)
4. **Geheugen op iOS**: Safari geeft alle canvassen samen ±384 MB (iOS 15, eerder minder) en hooguit 16.777.216 pixels per
   canvas. Een canvas dat je niet meer gebruikt, blijft hangen tot je hem op 1×1 zet. `ImageBitmap.close()` geeft het geheugen
   meteen terug. [PQINA, Total canvas memory use exceeds the maximum limit](https://www.pqina.nl/blog/total-canvas-memory-use-exceeds-the-maximum-limit/) ·
   [PQINA, Canvas area exceeds the maximum limit](https://pqina.nl/blog/canvas-area-exceeds-the-maximum-limit/) ·
   [MDN, ImageBitmap.close()](https://developer.mozilla.org/docs/Web/API/ImageBitmap/close)
5. **Vaste indeling werkt**: de LPC-generator (duizenden lagen van kleding en lichaam) houdt één vaste celmaat en vaste rijen,
   zet lagen in een vaste volgorde op elkaar en kleurt opnieuw via een palet (90-230 ms per blad).
   [Universal LPC Spritesheet Character Generator](https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator)
6. **Kleding mixen en daarna één keer samenpakken**: Spine stelt een "skin" samen uit losse onderdelen en pakt die op het moment
   zelf in één textuur, met een cache die je na het samenpakken leegmaakt.
   [Spine, Mix and match](https://en.esotericsoftware.com/spine-unity-mix-and-match)
7. **Loopcyclus**: contact, door de knieën, passeren, omhoog; 8 beelden; rennen ±60 ms per beeld, lopen ±120 ms; benen en
   romp als aparte lagen zodat het bovenlijf iets anders kan doen (richten) terwijl de benen lopen; haar niet laten zwaaien bij
   rennen, dat maakt het onrustig. [Slynyrd, Side View Run 'N Gun](https://www.slynyrd.com/blog/2026/1/26/side-view-run-n-gun)
8. **Gewrichtshoeken lopen**: heup ±39° bereik, knie ±63° met de grootste buiging vroeg in de zwaai.
   [U. Michigan, gait results](https://websites.umich.edu/~mvs330/w98/childgait/results2.html)
9. **Pixels uitlezen in een test**: een SVG zonder `<foreignObject>` maakt het canvas niet "besmet"; `getImageData` blijft werken.
   [Chromium, Stop tainting canvases when drawing SVG with foreignObject](https://groups.google.com/a/chromium.org/d/msg/blink-dev/yYVVl5ociqA/b5387_fKDwAJ)
10. **Lange taken opdelen** in stukjes van enkele ms met `scheduler.yield()` (zie 02/09 §3.7).

## 2. Toets

**Goed in het concept (06 §2.3, §9)**: één aanroep `Persoon.sprites` met frames en ankerpunt, cache op `sleutel`, bouwen in de
fase "uitleg", eis ≤ 150 ms, geen SVG in de spellus, een tabel per minigame, de test met een felgroene variant. Vast palet
houdt de sleutel kort. Inventaris 04 §6b.5 en 02/10 sluiten hierop aan.

**Fout of zwak:**
1. **"Blob → createImageBitmap" (concept §2.3)** werkt niet voor SVG (bron 1). Het moet `Image` + `decode` + `drawImage` zijn.
2. **`hoogte: 96` is te klein.** De renner is nu `1,85 m × F / 8,4` met `F = min(H·1,15; W·1,45)` (`flee-art.js:140-141`): op
   een telefoon (podium ±500×390) ±124 CSS px, op de computer (podium tot 900 hoog, `layout.css:334`) ±230 CSS px. Met DPR 1,5
   is dat 186 tot 345 apparaatpixels. Een blad van 96 wordt 2 tot 3,6 keer vergroot en is wazig.
3. **Elk beeld als volledige SVG rasteren** is duur: de `vorm` van de proef maakt per vlak een knippad en 5 tot 7 `<use>`-lagen
   (`persoon-proef.html:87-96`). 24 tot 32 hele figuren per set haalt de 150 ms niet op een trage telefoon. Losse ledematen wel.
4. **De proef heeft geen gewrichten.** `skelet()` geeft vaste punten voor het vooraanzicht (`persoon-proef.html:127-130`); er zijn
   geen hoeken, geen zij- en achteraanzicht. "Hoektabellen per gewricht" (§2.1) staat er zonder getallen. Hieronder staan ze.
5. **Route** is van bovenaf getekend (`crimegames.js:452-459`, `CG_VEH.bike`): een renner die "van achteren zit" past daar niet.
   Nodig is een weergave `boven`, alleen bij de fiets; bij vrachtwagen en boot zie je niemand en volstaat het portret.
6. **Huurmoord** vergroot 2,6 keer in de kijker (`pages/hits.js:460`). Het doelwit heeft dus een blad op die maat nodig.
7. **Carjacken** tekent de dief 37 eenheden hoog naast een auto van 176-180 breed (`jackgames.js:126-129`, `:144-179`): een
   mens van 0,9 m naast een auto van 4,5 m. Met kloppende schaal (40 eenheden per meter) is de dief 72 hoog.
8. **Anderen** (agent `flee-art.js:467`, bestuurder `jgMan`, doelwit, lijfwacht, omstanders `hitLook`/`hitPerson`
   `pages/hits.js:244-289`) worden elk met eigen code getekend, met verlopen per frame. Het concept laat ze "anoniem" en zegt niet
   dat ze uit hetzelfde model komen. Dan staan er straks twee stijlen naast elkaar.
9. **Nu niet het eigen personage**: renner met vaste huid `#c99b7a` (`flee-art.js:67`), carjack-mannetje met `#c69a7a`, huurmoord
   met willekeurige huid (`hits.js:251`), grijphand `#e6b48a` (`crimegames.js` stage grab). Het ontsnapspel toont wel je pop, maar
   als vooraanzicht tegen de muur (`jailbreak.js:231`) en vier keer als losse SVG-boom.
10. **Lijndikte** `lod:laag` 1,6 eenheden is bij H = 192 maar 0,85 px. Lijn moet in pixels worden vastgelegd.
11. **"Maximaal 3 bladen"** is de verkeerde maat: tel bytes, want een hand van 192 en een doelwit van 384 verschillen 6 keer.

## 3. Aanbevelingen

### 3.1 De pijplijn: één model, drie stappen

```
spec ─► (1) delen rasteren (SVG → Image → canvas)   alleen bij nieuwe sleutel, in stukjes ≤ 6 ms
     ─► (2) beelden samenstellen (drawImage + rotatie per deel)  ±1 ms per beeld
     ─► (3) blad bevriezen: createImageBitmap(canvas), canvas → 1×1, delen.close()
```
- **Delen** voor `zij` en `achter`: hoofd (met haar, hoofddeksel, gezicht-plek), nek, romp (bovenlijf, jas, ketting), bekken
  (broekband), pand (lange jas), en per kant bovenarm, onderarm, hand, bovenbeen, onderbeen, voet. Elk deel heeft een draaipunt op
  het gewricht en loopt een halve breedte rond door voorbij het gewricht (overlap verbergt de naad).
- **Drie hoekvarianten** voor armen (0°, 90°, 180°) en twee voor benen (0°, 90°): een deel draait nooit meer dan 45° vanaf zijn
  variant, zodat de schaduwband (licht linksboven) blijft kloppen. Alleen de varianten die het plan nodig heeft worden gemaakt.
- **Omtrek zonder naden**: per dieptegroep (verre arm, ver been, lijf, dichtbij been, dichtbij arm) eerst alle delen als omtreklaag
  (silhouet in lijnkleur, 1 lijndikte groter), dan de vullingen. Verre ledematen 12% donkerder gerasterd (diepte, gratis).
- **Volbeeld** (de hele figuur als één SVG) voor wat niet uit delen kan: buste (6 stemmingen), handen in close-up, `boven`,
  en houdingen met romp of hoofd buiten ±45° (handen omhoog, klimmen, neer).
- **Lijn**: `lw = max(1,15; 1,25 px × 360 / H)` eenheden. `lod`: H < 160 laag, < 288 midden, anders hoog.
- **Vanaf het begin een tekenlijst**: `Persoon.lijst(spec, opties)` → `[{d, vul, knip, patroon, mat, lijn}]`, met twee schrijvers:
  `naarSvg(lijst)` en `teken(ctx, lijst)` met `Path2D`. Beide uit dezelfde lijst, dus nooit verschillend. Stap 2 kan dan later
  in een worker (beslispunt 4).

### 3.2 Skelet en houdingen (zijaanzicht, eenheden van de proef, 1,80 m = 360)

Botlengtes: bovenarm 63, onderarm 58, hand 26, bovenbeen 92, onderbeen 70, voet tot vloer 18; schouder y 103, heup y 206.
Hoeken in graden: 0 = recht omlaag; heup en schouder + = naar voren; knie + = buigen naar achteren; elleboog + = buigen naar voren.
Beeld 0 = rechtervoet raakt de grond. Linkerkant = dezelfde rij 4 beelden verschoven. `dy` = lijf omhoog in eenheden.

| Beeld | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|---|
| Lopen heup R | 25 | 20 | 5 | −10 | −12 | 0 | 20 | 28 |
| Lopen knie R | 5 | 18 | 5 | 5 | 35 | 60 | 35 | 5 |
| Lopen dy | 0 | −6 | 2 | 5 | 0 | −6 | 2 | 5 |
| Rennen heup R | 30 | 20 | 0 | −20 | −10 | 25 | 50 | 45 |
| Rennen knie R | 25 | 40 | 25 | 15 | 70 | 110 | 90 | 40 |
| Rennen dy | 0 | −10 | 4 | 14 | 0 | −10 | 4 | 14 |

Schouder = −0,6 × heup (lopen) of −0,9 × heup (rennen), zelfde kant. Elleboog lopen 12 + max(0, schouder), rennen 85 (+10 als
de arm voor is). Romp voorover: lopen 3°, rennen 10°, sluipen 25°. Voet + = teen omlaag: −10, 0, 0, 10, 25, 10, 0, −10.
Sluipen 0-3: de looptabel met amplitude 0,6 en de even beelden, knie +45, dy −40. Bukken: heup 90, knie 110, romp 40.
Richten: schouder 90, elleboog 0 (armvariant 90°). Stappen per beeld uit de afstand, niet uit de tijd:
`beeld = floor(8 × (afstand / pas mod 1))`, pas = 1,5 m lopen, 2,6 m rennen. Bij 6 m/s is dat 18 beelden per seconde (±55 ms),
bij 1,4 m/s 7,5 per seconde (±130 ms): precies wat bron 7 aanraadt.

**Achteraanzicht uit dezelfde tabel**: een deel onder hoek θ (som van de hoeken tot dat deel) krijgt schermlengte `L·cos θ` en
diepte `L·sin θ`. Diepte bepaalt de volgorde (wat naar voren steekt, ligt van achteren gezien áchter het lijf). Is het onderbeen
voorbij −45° (hiel omhoog), dan het deel `voet-zool`. Zo doet `flDrawRunner` het nu met de hand; straks volgt het uit één tabel.

### 3.3 Spriteblad

- **Indeling**: rijen in de volgorde van het plan van het spel (een constante in de registratie, dus vast), 8 kolommen, minder
  als de breedte boven 2048 komt. Max 2048 × 2048 (16 MB, ruim onder de iOS-grens).
- **Celmaat** in H (H = 1,80 m in apparaatpixels): `achter` 0,50 × 1,16; `zij` 0,66 × 1,12; `buste`, `hand` 1 × 1; `boven` 0,6 × 0,6.
- **Anker**: hele figuur: midden, voetzolen op `celhoogte − 0,04H`, in elke cel gelijk (geen trillen). Hand: polsmidden.
- **Punten per beeld** uit het skelet: `f.p = {hoofd, romp, handR, tip, greep, mond}`. Het spel zet daarmee raakzones (huurmoord
  hoofd/romp/benen), de wantedpijl of de loop van een pistool, zonder met de hand te passen.
- **H** = `ceil32(max schermhoogte × zoom × min(dpr; 1,5))`, tussen 96 en 384. Wordt het figuur kleiner dan H/2 getekend
  (agent ver weg), dan een half blad (mip) of `imageSmoothingQuality = 'high'`. Bij schaal 1 op hele pixels tekenen.
- **Spiegelen** voor de andere looprichting (`scale(-1,1)`); de pols met horloge wisselt dan mee, dat is acceptabel.
- **DOM/SVG-spellen** (klus-spellen blijven SVG, 02/10 beslispunt 4): het blad wordt één keer `toBlob` → `blob:`-URL; het spel
  krijgt `<svg x y width height viewBox="beeldvak"><image href="blob:…"/></svg>` en wisselt per beeld alleen `viewBox`.

### 3.4 Handen in close-up

Eigen volbeeld `Persoon.svg(spec, {beeld:'hand', zij:'r'|'l', greep, vast})`, van de rugzijde, onderarm tot de rand van de cel.
- **Huid** uit `spec.huid` (warme schaduw, 3.2 van het concept), nagels 8% lichter, littekens `hand`, tattoo `hand-r/l` en
  `onderarm-r/l` als de onderarm bloot is.
- **Mouw** van boven naar onder: jas met mouw, anders bovenlijf met lange mouw, anders blote onderarm. Een overhemd onder een jas
  laat 4 eenheden manchet zien (met manchetknoop bij het maatoverhemd). Situatie `bajes`: oranje mouw.
- **Handschoen** vervangt de huid tot de pols; **horloge** links, **ring** rechts aan de ringvinger. Elk staat per kant goed,
  dus links en rechts zijn eigen tekeningen, niet gespiegeld.
- **Greep**: open, grijp, tik, draai 0-1, knijp 0-1; **vast** (deel van het beeld, vingers erover): tang, spanner, pin, vijl,
  zaag, schroevendraaier, doek, telefoon, pistool.

### 3.5 Anderen uit hetzelfde model

`Persoon.willekeurig(zaad, {rol})` → `{persoon, aan}` met rollen en vaste kledingregels:
agent (uniform), bewaker (bajes), lijfwacht (pak, zonnebril), doelwit (rode jas en hoed: herkenbaar blijft spelregel),
bestuurder, winkelier, gesprekspartner, omstander (kleding uit Gewoon/Ongewoon). Drie snitten erbij die niet te koop zijn:
uniform-politie, uniform-bewaker, schort. Omstanders: een **pool van 6** per spel uit het spelzaad (vaste tests), `lod` laag,
H 160 (computer) of 128 (telefoon). Een omstander krijgt nooit jouw sleutel. NPC-bladen gaan weg bij de uitslag; de agent blijft
in de cache voor de volgende vlucht.

### 3.6 Per minigame

H telefoon/computer in apparaatpixels; blad en MB voor de computer (berekend, celmaten 3.3).

| Spel | Jij: weergave en beelden | Anderen (zelfde model) | H tel/comp | Blad(en), MB |
|---|---|---|---|---|
| Rennen! | achter: rennen 0-7; springen 0-1, bukken 0-1, struikelen 0-1, staan, gepakt (16) | agent achter: rennen 0-7, staan, grijp (10) | 192/352 | 1408×1227 6,6 + 1408×818 4,4 |
| Plankgas! | rit: achter zitten, stuur-l, stuur-r (3, in de achterruit geknipt); filmpje: `Persoon.img` heel driekwart | geen | 128/192 | 0,3 |
| Grijpen | hand r: open, grijp (2) | doelwit zij: staan, kijk-om (2) | 192/320 | 0,6 + 0,4 |
| Sluipen | zij: sluipen 0-3, bukken, staan (6) | geen | 160/256 | 1014×287 1,1 |
| Kluis, Contact maken | hand r: draai 0-1 / schroevendraaier 0-1 (2) | geen | 192/320 | 0,8 |
| Dealen, Meekijken | hand r: tik (1) | meekijken: NPC-hand tik (1) | 192/320 | 0,4 + 0,4 |
| Alarm | hand r: tang 0-1 (2) | geen | 192/320 | 0,8 |
| Ritme | hand r: zaag 0-1 (2) | geen | 192/320 | 0,8 |
| Slot | hand l: spanner 0-1, hand r: pin 0-1 (4); adem: portret 96 | geen | 192/320 | 1,6 |
| Overval | buste: 6 stemmingen | winkelier buste: rustig, bang, boos (3) | 192/320 | 2,3 + 1,2 |
| Gesprek, Bellen | buste: 6 stemmingen | partner buste: 4 stemmingen | 192/320 | 2,3 + 1,6 |
| Uitkijken | hand r: wijs (1) | 4 opduikers buste: rustig, schrik (2) | 160/256 | 0,4 + 4 × 0,5 |
| Onthouden, Nakijken, Hacken, Keuren, Volgen | portret 48 met stemming | geen | 72/96 | < 0,1 |
| Route | boven (alleen fiets): recht, links, rechts (3) | geen | 160/256 | 0,3 |
| Carjacken (6) | zij: lopen 0-7; sluipen 0-3, staan, kijk-om, handen-omhoog; wrikken 0-1, instappen 0-1 (24) | bestuurder zij: lopen 0-7, staan, kijk-om (10) | 160/288 | 1528×969 5,7 + 2,4 |
| Huurmoord | zij: lopen 0-7, staan, richten, kijk-om (11) | doelwit zij (lopen 0-7, staan, telefoon, kijk-om, neer 0-1: 13) op kijkermaat; lijfwacht 0-2; omstanders ≤ 6 (lopen 0-7, staan, telefoon, neer: 11) | 160/256, doelwit 288/384 | 3,0 + 6,7 + 6 × 1,2 |
| Ontsnappen | cel en einde: `Persoon.img` (bajes); vijlen: hand r vijl 0-1; gang: zij lopen 0-7, sluipen 0-3, bukken, staan; sleutels: hand r open, grijp; muur: achter klimmen 0-3, staan (5) | bewaker zij: lopen 0-7, staan, zaklamp (10) | 160/256 | 3,0 + 1,3 + 1,6 + 2,2 |
| Bajeswerk | wasserij zij: staan, grijp-l, grijp-r; keuken buste; werkplaats hand r duw 0-1; bibliotheek hand r open, tik | geen | 160/256 | ≤ 2 per baan |
| Taakstraf | hand r: doek 0-1 (2) | geen | 192/320 | 0,8 |
| Verhoor na arrestatie | buste: 6 stemmingen (volgen de meters) | agent buste: 3 | 192/320 | 2,3 + 1,2 |
| Verhoor politie, bon | `Persoon.img` heel zitten (stilstaand beeld, geen blad) | agent `Persoon.img` | | |
| Knokken (stad) | zij: vechtstand, slaan 0-2, blok, geraakt, neer, juich (8) | tegenstander zij: dezelfde 8 | 192/288 | 1,9 + 1,9 |
| Oefenen | als het spel | | | |

`Persoon.img` = de SVG één keer als `blob:`-`<img decoding="async">` (zoals 02/09 §3.6), geen inline SVG-boom meer.

### 3.7 Opbouwvolgorde en tijdsbudget

| Moment | Wat | Budget (telefoon, 4× CPU) |
|---|---|---|
| Na inloggen, 2 s rust (`requestIdleCallback`, max 5 s) | portret 48/96, buste; bladen van de 3 laatst gespeelde spellen uit de schijfcache | stukjes ≤ 6 ms; uit cache ≤ 30 ms per blad (PNG-decode gebeurt buiten de hoofddraad) |
| Tik op een klus of spelkaart | `MG.plan(spel)` → bouwen begint, uit cache of nieuw | |
| Uitleg (meestal ≥ 1,5 s) | 1. jouw eerste rij (wat het spel eerst toont); 2. eerste NPC; 3. rest van jouw rijen; 4. omstanders | jij ≤ 150 ms CPU, met NPC's ≤ 300 ms; geen taak > 16 ms; klaar ≤ 600 ms na de tik |
| Aftellen 3-2-1 | bouwen loopt door als het nog niet af is | |
| Spelen | **niets bouwen**. Ontbreekt een beeld, dan het dichtstbijzijnde (`staan`) en `stats.mist++` | 0 SVG, 0 decode |
| Uitslag | NPC-bladen `close()`; nieuwe bladen als PNG naar de schijfcache | na de uitslag, niet ervoor |

Ruwe kosten per stap om te meten met `performance.measure('persoon:'+stap)`: delen rasteren per kant ≤ 70 ms (±35 kleine SVG's),
24 beelden samenstellen ≤ 20 ms, bevriezen ≤ 5 ms, hand 8 volbeelden ≤ 50 ms, buste 6 ≤ 40 ms, NPC laag ≤ 25 ms.

### 3.8 Opnieuw maken en geheugen

- **Sleutel** = hash(`Persoon.spec` tekendeel + situatie) + `TEKENAAR_VERSIE` + kant + rijen + H + lod. Stemming alleen in buste
  en portret. Opnieuw alleen na `persoon:veranderd` (opslaan in maker, kapper, kliniek, aantrekken in de kast), nooit bij passen;
  2 s wachten (debounce), daarna de meestgebruikte bladen in rust. Wisselen tijdens een spel kan niet (concept 6.8).
- **Schijfcache**: Cache Storage, `persoon/<sleutel>.png`, ≤ 6 MB per account, oudste eruit; leeg bij een nieuwe tekenaarversie.
- **Werkgeheugen** (bytes, niet aantal): eigen bladen ≤ 8 MB telefoon, ≤ 16 MB computer, LRU; per spel alles samen ≤ 16 / 32 MB
  (huurmoord op de computer ±17 MB is het grootste). Vrijgeven: `bitmap.close()`, werkcanvas op 1×1, `URL.revokeObjectURL`.

### 3.9 API voor het raamwerk (02/10)

```js
MG.registreer('rennen', { /* … */ persoon: {
  jij:  [{ kant:'achter', rijen:['rennen','actie'], schermH: doek => 1.85 * doek.F / 8.4 }],
  npc:  [{ rol:'agent', kant:'achter', rijen:['rennen','agent'] }],
  omstanders: null } });
// in het spel:  ctx.persoon.jij.teken(g, 'rennen', fase, x, y, { schaal, spiegel, draai, alpha })
//               ctx.persoon.jij.punt('rennen', fase, 'hoofd') → [x, y]
```
Spellen raken geen bitmap aan; `teken` telt per sleutel mee in `MG.stats.persoon` (voor de test) en onthoudt de laatste rechthoek.

### 3.10 De test die het bewijst

1. **Zonder browser, elke `npm test`**: (a) elk spel in `PERSOON_IN_SPEL` (de tabel van concept §9 als data) heeft een
   `persoon.jij`-plan en elk beeld bestaat in de pose-tabel; (b) in spelcode staan niet meer: `flDrawRunner`, `jgMan`, `hitPerson`,
   `hitLook`, `HIT_SKIN`, `dollSvg`, `#c99b7a`, `#c69a7a`, `#e6b48a`, `#d9a77c`; (c) blad-indeling als snapshot; (d) een
   omstander krijgt nooit de sleutel van de speler.
2. **Playwright, per spel** (`oefen:true`, vast zaad, telefoon 390×844 DPR 3 met 4× CPU en computer 2560×1440): testpersoon met
   huid h12, haar platina, bovenlijf in een testkleur `#00ff7f` (alleen in de lokale testmodus).
   - `MG.stats.persoon.jij.sleutel === Persoon.sleutel(spec)` en `tekeningen > 0` na 1,5 s spelen; gebruikte beelden zitten in het plan.
   - Pixels: `getImageData` van de laatste rechthoek (canvas) of een schermafdruk van het `<image>`-vak (SVG-spellen): ≥ 1% pixels
     binnen ΔE 6 van `#00ff7f` en ≥ 0,5% van de huidkleur (hand: zonder handschoen), 0 pixels van de oude vaste huidkleuren.
   - Outfit wisselen naar `#ff00ff`, spel opnieuw: andere sleutel, magenta wel, groen niet. Nog eens zonder wijziging: `gebouwd`
     blijft gelijk (cache).
   - Tijdens spelen: 0 aanroepen van `Persoon.svg`/`decode` (spionnen), `stats.mist === 0`, geen longtask > 50 ms vanaf de tik op
     de kaart; jouw bladen klaar ≤ 150 ms CPU en ≤ 600 ms wandtijd.
3. **Eén keer per mijlpaal in WebKit** (Playwright): bladen niet leeg en gelijk aan Chromium binnen 2% (Safari tekent patronen en
   knippaden net anders), plus de referentiebeelden van 24 personen uit het concept, nu ook per blad.

## 4. Wat eruit kan en wat moet blijven

**Eruit**: `flDrawRunner`, `flPortrait`, `runnerLook`, `flLookOwn`, `FL_LDEF` (`flee-art.js:65-135`, `flee.js:181-218`), de agent
in `drawCop`, `jgMan` en het bestuurder-mannetje, `hitLook`, `hitPerson`, `HIT_SKIN`, `HIT_HAIR`, `HIT_CIV_COATS`, de grijphand en het
hoofd van het doelwit in de grab-stage, inline `dollSvg` in ontsnappen, Plankgas en verhoor, het rode oplichten van de renner
(geknipt vlak per frame; struikelbeelden en schudden blijven).
**Blijven**: alle spelregels; raakzones (straks uit `f.p`); helling van de renner als één `rotate` bij het tekenen; spring- en
bukhoogte uit `jumpH`/`slideH`; het doelwit in rode jas en hoed; de scène-opbouw van het ontsnapspel; de schaal van 40 eenheden
per meter in carjacken (dan ook voor de dief).

## 5. Vijf beslispunten

1. **Losse ledematen voor zij en achter, volbeeld voor buste, handen en uitersten.** Advies: ja, met hoekvarianten en omtrek per
   dieptegroep. Risico als niet: 3 tot 6 keer zoveel SVG-rasterwerk, de 150 ms wordt niet gehaald en elke nieuwe houding vraagt
   een volledige tekening.
2. **H uit de echte schermmaat (stappen van 32, 96 tot 384) in plaats van vast 96.** Advies: ja. Risico als niet: wazige figuren
   op de computer en op telefoons met DPR 3, of te grote bladen waar ze klein getoond worden.
3. **Schijfcache van bladen (PNG in Cache Storage) per sleutel.** Advies: ja, ≤ 6 MB. Risico als niet: elke sessie bouwt elk blad
   opnieuw; op een trage telefoon zie je dat bij de eerste klus.
4. **Tekenaar als tekenlijst met twee schrijvers (SVG en Path2D) vanaf de eerste dag; worker pas als de meting erom vraagt.**
   Advies: ja. Risico als niet: alleen SVG kan nooit buiten de hoofddraad; risico als we nu al een worker bouwen: extra werk voor
   een winst die misschien niet nodig is.
5. **Agent, bewaker, doelwit, bestuurder en omstanders uit hetzelfde model (rollen, pool van 6, spiegelen).** Advies: ja, met drie
   snitten die niet te koop zijn. Risico als niet: jij in de nieuwe stijl naast poppetjes in de oude, en de oude tekencode met
   verlopen per frame blijft de lag veroorzaken.
