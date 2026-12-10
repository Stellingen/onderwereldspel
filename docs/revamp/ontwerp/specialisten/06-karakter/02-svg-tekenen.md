# Specialist 06-02: gelaagde SVG-personages

Vakgebied karakter en kleding. Specialisme: opbouw in lagen, hergebruik, varianten en prestaties van de 2D-tekenaar.
Gelezen: `BRIEF.md`, `00-koers.md`, inventaris 05 (§2, §4, §5, §6.1), ontwerp 06 (§1 t/m §4, §9, testen),
`proef-persoon/persoon-proef.html` (helemaal), de shots 01, 02, 03-kaart-6 en 04, en `proto/persoon.js`.
Gemeten: één keer met een klein Playwright-script (`proef-persoon/persoon-proef.html`, Chromium headless, gedeelde
machine met 2 kernen; getallen zijn dus aan de trage kant en schommelen).

## 1. Wat de beste praktijk is

1. **Slots en een tekenvolgorde als gegevens.** Spine hangt elk onderdeel in een *slot*; een slot toont één bijlage tegelijk
   en de *draw order* is een lijst slots die per animatie mag wisselen. Zo blijft de lijst kort, hoeveel varianten er ook zijn.
   Het LPC-generatorproject (duizenden gelaagde kledingstukken) doet hetzelfde met een `zPos` per laag in een tabel die een
   script controleert, en kleurt opnieuw via paletten in plaats van per kleur een tekening te maken.
   ([Spine: slots](https://esotericsoftware.com/spine-slots), [Spine: keyable draw order](https://esotericsoftware.com/blog/keyable-draw-order),
   [Universal LPC Spritesheet Character Generator](https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator))
2. **Onderdelen als gegevens, één weergaveketen.** DiceBear beschrijft een stijl als JSON met onderdelen, varianten en kleuren;
   één renderer kiest per onderdeel en plakt het samen, met een vaste zaadwaarde zodat dezelfde invoer altijd hetzelfde beeld
   geeft. Dat laatste is wat onze cachesleutel nodig heeft. ([DiceBear: How avatars are made](https://www.dicebear.com/understand/how-avatars-are-made/))
3. **Kleur via custom properties door `<use>` heen.** Gewone CSS komt niet in de schaduwboom van `<use>`, custom properties
   wel; één `<symbol>` krijgt zo per exemplaar eigen kleuren. Met `color-mix()` (overal sinds 2023: Chrome 111, Safari 16.2,
   Firefox 113) kun je schaduwtinten zelfs in CSS afleiden.
   ([Smashing: SVGs met use en custom properties](https://smashingmagazine.com/2025/11/smashing-animations-part-6-svgs-css-custom-properties),
   [web-features: color-mix](https://web-platform-dx.github.io/web-features-explorer/features/color-mix))
4. **Veel exemplaren: `<img>` is het veiligst.** Bij 1.000 iconen was inline SVG het snelst als de bestanden klein zijn
   (75 ms), maar het traagst als ze groot zijn (192 ms); `<img>` bleef in beide gevallen rond de 80 ms.
   ([Cloud Four: SVG icon stress test](https://cloudfour.com/thinks/svg-icon-stress-test))
5. **Clip is goedkoop, filter en mask niet.** Knippen is meestal goedkoper dan maskeren; filters worden opnieuw berekend bij
   elke wijziging; vooraf gerasterde lagen verslaan live vectoreffecten.
   ([Using SVG with CSS3 and HTML5, hoofdstuk prestaties](https://oreillymedia.github.io/Using_SVG/extras/ch19-performance.html))
6. **SVG naar bitmap kan alleen op de hoofddraad.** Geen browser maakt een `ImageBitmap` rechtstreeks van een SVG-blob; de
   omweg is een `<img>` met een `blob:`-adres, en dat werkt niet in een worker. Decoderen zonder de hoofddraad te blokkeren
   verschilt per browser. ([WHATWG PR 972](https://github.com/whatwg/html/pull/972),
   [Stack Overflow: cannot create bitmap from SVG](https://kiwix.lema.org/stackoverflow.com_en_all_2023-11/questions/69314193/cannot-create-bitmap-from-svg),
   [Perfplanet 2025: non-blocking image to canvas](https://calendar.perfplanet.com/2025/non-blocking-image-canvas/))
7. **`Path2D` leest SVG-paddata**, overal sinds 2016 en ook in workers. Dezelfde padteksten die de SVG-tekenaar maakt,
   kunnen dus zonder omzetten op een canvas. ([MDN: Path2D()](https://developer.mozilla.org/docs/Web/API/Path2D/Path2D))

Toegespitst: bouw geen SVG-tekenaar maar een **tekenlijst** (display list) met twee uitgangen, SVG-tekst en canvas. De
lagen en hun volgorde zijn een tabel, kleding is een familie met parameters, kleuren zijn tokens.

## 2. Meting van de proef

| Per personage (8 proefpersonen) | Heel | Buste |
|---|---|---|
| SVG-knopen | 352 tot 489 (gem. 415) | 351 tot 488, **gelijk aan heel** |
| waarvan `<use>` / `<path>` / `<clipPath>` / `<g>` | 160-236 / 110-175 / 29-40 / 29-41 | idem |
| Grootte als tekst | 32 tot 45 KB | idem |
| JavaScript per `Persoon.svg()` | 1,5 ms | |

| Scenario (20 personages, zoals ranglijst of familie) | Gemeten |
|---|---|
| 20 bustes inline in de DOM, 48 px breed | 8.274 knopen, 745 KB tekst; 29 ms JS + 73 ms DOM, **249 ms** tot het beeld er staat |
| idem, bij 4× vertraagde CPU (telefoon) | 144 ms JS, **727 ms** tot het beeld er staat |
| 20 bustes als `ImageBitmap` (96 px) via blob → `<img>` → bitmap, na elkaar | **523 ms** |
| 200 keer `drawImage` van die bitmaps | 0,9 ms |
| 1 heel personage naar bitmap bij 4× vertraging | **191 ms** |

Conclusies:
- De buste tekent het hele lichaam en verbergt het met de `viewBox`. Ongeveer een derde van de knopen is verspild.
- Ontwerp 06 §2.3 eist ≤ 150 ms voor een hele spriteset bij 4× vertraging. Via SVG → bitmap kost **één** frame al 191 ms;
  een set van 12 frames wordt ruim 2 seconden. Die eis is langs deze weg niet te halen.
- Bitmaps zijn na het maken gratis te tekenen (0,9 ms voor 200 stuks). Het maken is de dure stap, dus maak ze één keer.

## 3. Toets van proefcode en concept-ontwerp

**Goed (houden):**
- `vorm()` (regel 87-96): schaduw in twee tinten plus randlicht met één knippad en verschoven kopieën, zonder filter of mask.
  Precies de goedkope aanpak die de bronnen aanraden. `tonen()` (53-55) geeft warme huid- en koele stofschaduw uit één kleur.
- Alles volgt uit het skelet (`skelet()`, 114-131); lengte schaalt rond de voeten; bouw en figuur zitten in vier tabellen.
- `glad()` (Catmull-Rom) houdt de puntlijsten kort; patronen worden per soort en kleur één keer gemaakt (`R.pat`, 100).
- Snitten lezen opties (`ingestopt`, `inKist`, `open`, `dicht`) in plaats van per stuk een tekening. Ontwerp 06 §3.6 (35
  tekeningen voor 415 varianten) is de goede richting. Het eindbeeld (shots 01, 02) is een grote stap ten opzichte van nu (04).

**Fout of zwak:**
1. **Volgorde zit in code, niet in gegevens.** `svg()` (409-447) is een rij `if`-regels; de ketting staat er twee keer
   (432 en 434), de bomber krijgt mouwen door te doen alsof hij een hoodie is (`snit:'hoodie'`, 435). Zij- en achteraanzicht
   vragen een andere volgorde (haar achter komt bovenop, de verre arm achter de romp); met `if`-regels wordt dat onhoudbaar.
2. **Ids zijn willekeurig** (`Math.random`, 409). Daardoor is dezelfde persoon nooit dezelfde tekst: slecht voor cache,
   sleutel en de beeldvergelijking die ontwerp 06 als test noemt. Elke inline kopie herhaalt ook de vier verlopen in `defs`.
3. **Kop valt buiten beeld.** `viewBox 0 0 220 400` (456) met schaal rond y=386: lengte 4 (×1,05) met afro komt uit op
   y ≈ −9. Zichtbaar in `shots/02-groot.png` (Yara, afro afgesneden). Hoge hoeden, knot en helm krijgen hetzelfde.
4. **Proef en model lopen uiteen**: `kaak` kent in de code `spits`, in het model (§1.2) `smal`; `gezicht.lip` is in het
   model `l0..l5`, de code gebruikt het als hexkleur (203), dus `l2` wordt een ongeldige vulling; tattoo `onderarm` met
   `kant` (426) tegenover `onderarm-l/-r` in het model; het horloge zit altijd rechts (388).
5. **Hoofddeksels**: of haar onder iets valt, hangt af van een lijst van drie snitten (410); helm, baret, bontmuts,
   skimasker en capuchon-op ontbreken. De capuchon bestaat alleen als achterlaag.
6. **`buis()` werkt alleen voor ledematen die naar beneden wijzen** (breedte haaks op y). Voor rennen, slaan en zitten
   moet de breedte haaks op het bot staan (ontwerp 06 §2.1 noemt dit al).
7. **Schoudernaad**: de mouwkap (`rondBoven`, 337) krijgt een eigen omtrek dwars over de schouder. In de bustes (shot 02)
   lijken het opgezette schoudervullingen. Omtrek van de mouw boven de oksel weglaten of de kap in het rompvlak laten vallen.
8. **`proto/persoon.js` is een kopie** van de proef ("zonder wijzigingen"). Twee bronnen lopen gegarandeerd uit elkaar.
9. **Ontwerp 06 §2.3** (sprites via SVG → Blob → bitmap ≤ 150 ms) is volgens de meting niet haalbaar, en §2.1
   (`cache van 60 strings`) lost het lijstprobleem niet op: het knopenaantal in de DOM blijft.

## 4. Aanbevelingen

### 4.1 Architectuur: tekenlijst met twee uitgangen
```
Persoon.lijst(spec, {kant, pose, stemming, lod, beeld}) → [{z, d, bbox, stijl, details:[...], lodMin}]
Persoon.svg(spec, o)            = naarSvg(lijst(spec,o), {ids: sleutel, kleur: 'hex' | 'var'})
Persoon.teken(ctx, spec, o)     = naarCanvas(ctx, lijst(spec,o))        // ook in een worker (OffscreenCanvas)
```
- Elke snit, het lichaam, gezicht en haar geven **items** terug, geen tekst. `stijl` = `{c:'c1'|'huid'|..., warm, pat, mat,
  sx, sy, r, lw}`; kleuren zijn tokens die pas bij het uitgeven worden opgelost.
- `beeld:'buste'|'hoofd'` gooit items weg waarvan `bbox` buiten de uitsnede valt (scheelt ±35% bij buste). `lod` filtert
  details met `lodMin`.
- Ids deterministisch: `pre = sleutel.slice(0,6) + teller`. Verlopen `gl/gg/gf/gm` en patronen bij inline gebruik in één
  gedeelde `<svg id="persoon-defs">` per pagina; in losse bestanden (blob, bitmap) gewoon in de eigen `defs`.
- `viewBox` heel: `0 -24 220 424` (ruimte voor 1,05 × afro of hoed); vloer blijft y=386.

**Canvas-vertaling** (alles wat de proef gebruikt, heeft een directe tegenhanger):

| SVG in `vorm()` | Canvas |
|---|---|
| `clipPath` + `use` | `p=new Path2D(d)`; `save(); clip(p)` |
| drie verschoven vullingen | `fillStyle=T.r; fill(p)`; `translate(-r,-.2r); fillStyle=T.s; fill(p)`; enz. |
| patroon userSpace met `patternTransform` | `createPattern(klein canvas)` per soort+kleur (cache), `pattern.setTransform(DOMMatrix)` |
| verloop objectBoundingBox | `createLinearGradient` op `bbox` van het item (bbox komt uit de punten van `glad()`) |
| `stroke-dasharray`, `opacity` | `setLineDash`, `globalAlpha` |
| omtrek buiten de clip | `restore(); stroke(p)` |

### 4.2 Lagen en volgorde (tabel, niet code)
| z | Laag | voor | zij (links kijkend) | achter |
|---|---|---|---|---|
| 10 | capuchon-achter, hoedrand-achter | ja | ja | gaat naar 97 |
| 15 | haar-achter (lang, staart, bob) | ja | ja | gaat naar 95 |
| 20 | verre arm met mouwen en hand | n.v.t. | ja (onder romp) | n.v.t. |
| 30/32 | verre been / nabije been (huid) | 30 beide | 30 ver, 32 na | 30 beide |
| 34 | romp (huid) | ja | ja | ja |
| 40 | schoenen | ja | ja | ja |
| 44 | broek | ja | ja | ja |
| 46 | schoen-over (kist bij `inKist`) | ja | ja | ja |
| 50 | armen huid, tattoos | ja | nabij | ja |
| 54 | bovenlijf (`ingestopt` → onder broekband: tekent riem op 45) | ja | ja | ja |
| 56 | das; 57 ketting-onder (zonder jas) | ja | ja | weg |
| 60 | mouwen bovenlijf | ja | nabij | ja |
| 62 | ketting-in-V (met open jas) | ja | weg | weg |
| 66 / 68 | jas / mouwen jas | ja | ja | rugpaneel |
| 70 | sjaal; 72 handen of handschoenen; 74 pols, ring | ja | nabij | ja |
| 80 | hoofd: nek, oren, gezicht, kenmerken, baard | ja | profiel | achterhoofd |
| 84 | hoge kraag (col, bomber) | ja | ja | ja |
| 88 | gezicht-plek (bril, masker, grill in mond) | ja | profiel | alleen pootjes |
| 92 | haar-voor | ja | ja | weg (haar-achter neemt over) |
| 96 | capuchon-op (situatie `klus`) | ja | ja | ja |
| 98 | hoofddeksel | ja | ja | ja |

**Dekregels** als gegevens per snit: `bedekt: ['haar-voor', 'oren']`, `knipt: 'haar-achter'` (lang haar verdwijnt in de
capuchon of komt eronder uit tot y=110), `vervangt` (overall vervangt bovenlijf en broek). De samensteller sorteert op `z`,
past eerst `bedekt` toe en daarna de kant-kolom. Zo verdwijnt elke `if` uit `svg()`.

### 4.3 Houdingen en aanzichten uit dezelfde onderdelen
- Skelet geeft per pose een gewrichtstabel (hoeken); `buis(bot, breedtes)` rekent de breedte haaks op het bot (normaal =
  `(-dy, dx)/lengte`), zodat mouwen, broekspijpen en handschoenen in elke pose kloppen.
- Romp, hoofd en haar hebben drie aanzichten (voor, zij, achter). Ledematen zijn voor alle aanzichten dezelfde buizen.
  **Driekwart schrappen**: kost een vierde set rompen, hoofden en 24 kapsels en geen minigame vraagt erom (§9 van 06).
- Spiegelen voor rechts: `scale(-1 1)` op het hele figuur, behalve tekst en logo's (die tekenen na het spiegelen).

### 4.4 35 tot 54 snitten beheersbaar
Snitten zijn **families met parameters**, geen losse functies:

| Familie | Generator | Snitten als parameterset |
|---|---|---|
| bovenlijf | `top(J,k,{hals, mouw, ruim, lengte, kraag, sluiting, zak, print})` | tee, hemd, polo, overhemd, blouse, col, hoodie, tracktop, tacshirt, vest |
| jas | `jas(J,k,{lengte, kraag, revers, sluiting, mouw, zakken, quilt})` | jack, bomber, leer, colbert, trench, bodywarmer, tacvest, bontjas, overall |
| broek | `broek(J,k,{wijdte, lengte, naad, zakken, boord})` | jeans, skinny, pantalon, cargo, jogging, kort |
| schoen | eigen generator per snit (5) | sneaker, net, kist, hak, slipper |
| hoofd | eigen per snit (8), gedeelde `rand()` en `kroon()` | pet, beanie, bucket, gleufhoed, baret, helm, skimasker, bontmuts |
| gezicht, nek, pols, ring, handen | kleine generatoren | bril-varianten, ketting/das/sjaal, horloge/band, ring, handschoen/wraps |

Negen tot twaalf generatoren dekken 54 snitten. Eén record per snit in `persoon-snit.js`:
```js
SNIT.colbert = { plek:'jas', familie:'jas', z:66, bedekt:[], kanten:['voor','zij','achter'],
  p:{ lengte:236, kraag:'revers', sluiting:'1knoop', mouw:'lang', zakken:'klep' },
  tokens:['c1','c2'], pat:true, mat:['mat','glans','fluweel'], lodLaag:{zakken:null}, d3:'jas' };
```

**Regels voor een nieuwe snit** (de bouwer vinkt ze af in de pull):
1. Eerst proberen als parameterset van een bestaande familie. Een nieuwe generator alleen als het silhouet echt anders is.
2. Alle maten uit `J` (skelet); losse getallen alleen als verschuiving ≤ 10 eenheden. Moet werken voor m/v/n × 4 bouw × 5 lengtes.
3. Record met `plek, z, bedekt, kanten, tokens, lodLaag, d3`. Minimaal `voor` en `achter`; `zij` voor alles wat in sets
   `zij`, `vecht` of `bajes` komt (dus alles behalve sieraden op het gezicht).
4. Budget: ≤ 8 items bij `lod:hoog`, ≤ 3 bij `laag`; geen `filter`, `mask`, `opacity` op groepen of `foreignObject`.
5. Kleuren alleen als token (`c1..c3`, `metaal`, `huid`, `haar`); nooit hex in de snit.
6. Test: referentieschoten 2 figuren × 4 bouw × 3 kanten, knopentelling onder het budget, geen dubbele ids.

### 4.5 Kleuren: één snit, veel varianten
- Standaard lost `naarSvg` tokens op naar hex via `tonen()` (zes tinten per kleur, gecachet per kleur). Werkt overal,
  ook in blobs, bitmaps en canvas.
- Modus `kleur:'var'` voor de maker en de kast: elke kledinggroep krijgt `style="--b:..;--s:..;--d:..;--r:..;--l:..;--h:.."`
  en de vormen gebruiken `style="fill:var(--s)"` (stijlattribuut, niet het `fill`-attribuut; in de bouw één keer nagaan
  in Safari). Een kleurvariant passen = zes eigenschappen op één `<g>` zetten, zonder hertekenen. `color-mix()` hoeft niet:
  `tonen()` blijft de enige bron, zodat canvas en 3D dezelfde tinten krijgen.

### 4.6 Schaduw en randlicht zonder filters
Houd `vorm()`, met deze besparingen: `lod:midden` slaat het verloop `gl` over bij vlakken kleiner dan 200 eenheden²;
`lod:laag` gebruikt twee vullingen (schaduw en basis, geen randlichtlaag), geen patroon, geen materiaal, omtrek 1,6 en geen
details. Diepe schaduw (`d`) blijft handwerk per snit, maar als item met `lodMin:'midden'`.

### 4.7 Prestatiegrenzen
| Weergave | Knopen (max) | Grootte | Tijd (desktop / 4×) | Hoe getoond |
|---|---|---|---|---|
| heel, `hoog` (maker, kast, profiel) | 450 | 40 KB | 2 / 8 ms JS | inline, max 3 tegelijk op een scherm |
| buste, `midden` (menu, dossier) | 220 | 20 KB | 1 / 4 ms | inline, één exemplaar, gecachet |
| hoofd, `midden` (miniaturen maker) | 120 | 10 KB | 0,5 / 2 ms | canvas-uitgang naar bitmap |
| portret 24/48 (ranglijst, familie, berichten) | n.v.t. | ±3-8 KB PNG | ≤ 2 ms per stuk | **bitmap uit cache**, nooit inline SVG |
| sprite-frame `laag` (minigames) | n.v.t. | in atlas | doel ≤ 8 ms per frame bij 4× | canvas-uitgang direct in de atlas |
| per scherm in totaal | 1.500 SVG-knopen in de DOM | | | |

- **Lijst van twintig**: toon eerst een silhouet in de huidskleur van de speler (komt mee in het publieke deel), maak
  portretten met de canvas-uitgang, maximaal 4 per beeldje (`requestAnimationFrame`) of in een worker met `OffscreenCanvas`
  (Path2D werkt daar). Gemeten alternatieven: inline 249/727 ms, SVG→bitmap 523 ms; beide te traag.
- **Tussenopslag**: geheugen-LRU van 60 SVG-teksten (±2,4 MB) en 200 bitmaps (48 px × dpr 2 = 37 KB, samen ±7 MB);
  daaronder IndexedDB met PNG-blobs, sleutel `tekenaarVersie + sleutel + beeld + maat`, maximaal 300 stuks, oudste eruit.
  `TEKENAAR_VERSIE` ophogen maakt alles ongeldig.
- **Sprites**: de canvas-uitgang tekent elk frame rechtstreeks op zijn plek in de atlas (`ctx.setTransform` per frame).
  Mijn schatting (niet gemeten): 40 items × 4 vullingen ≈ 160 `fill` + 40 `clip` per frame, ruim onder de 8 ms bij 4×; meet dit
  als eerste in de bouw. SVG → bitmap blijft alleen voor de PNG-export en als terugval.

## 5. Wat eruit kan en wat moet blijven

**Eruit**: driekwart aanzicht; willekeurige ids; per kopie herhaalde verlopen; de buste die het hele lijf tekent; de
`if`-volgorde in `svg()`; snit-misbruik als vlag (`snit:'hoodie'` voor manchetten); de kopie in `proto/persoon.js`
(proto laadt het ene bestand); inline SVG in lijsten; ontwerp 06 §2.3 "SVG → Blob → bitmap per frame" als hoofdweg.

**Blijven**: `vorm()` met twee tinten en randlicht zonder filters; `tonen()` als enige kleurbron; `glad()`; de maten van
`skelet()`; patronen per soort en kleur; lengte schalen rond de voeten; tekenaars lezen alleen een spec (06 §1.3); de cache op
`sleutel`.

## 6. Vijf beslispunten

1. **Tekenlijst met SVG- en canvasuitgang in plaats van alleen SVG plus rasteren.**
   Advies: ja, vanaf stap 2 van de bouwvolgorde. Risico zonder: de spriteseteis van 150 ms wordt met 191 ms per frame nooit
   gehaald, minigames wachten seconden of tonen alsnog een vast poppetje (brief punt 7).
2. **Lijsten (ranglijst, familie, krant, berichten) alleen met gecachete bitmaps.**
   Advies: ja, met IndexedDB en silhouet als plaatshouder. Risico zonder: 8.000+ knopen en 0,7 s haperen op een telefoon
   bij elke lijst.
3. **Volgorde en bedekken als z-tabel per aanzicht (4.2) in gegevens.**
   Advies: ja, met een test die elke snit tegen elke andere plek legt. Risico zonder: ketting door de jas, haar door de
   capuchon, gezicht op de achterkant; elke nieuwe snit raakt `svg()`.
4. **Snitten als ±10 families met parameters (4.4).**
   Advies: ja; de 35 snitten van 06 §3.6 passen erin en 54 ook. Risico zonder: 54 snitten × 3 aanzichten = 160 tekeningen,
   onbeheersbaar en traag om te testen.
5. **Driekwart schrappen en `zij` alleen voor wat in minigames beweegt.**
   Advies: ja. Risico als we het niet doen: een derde meer tekenwerk voor rompen, hoofden en kapsels, en de levering van de
   spritesets (06 §9) schuift op.
