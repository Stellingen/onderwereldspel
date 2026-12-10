# 03-ui · 05 Iconen en illustratie

Specialist iconen en illustratie voor het klikspel en de website. Gelezen: BRIEF, koers, ontwerp 08 §3 en §7.2,
het prototype (`proto/iconen.svg`, `beeld.svg`, `maakbeeld.js`, `tokens.css`, `proto.js`, de shots), de schermen in
`/tmp/claude-0/tour/shots` en `/tmp/claude-0/lp-shots`, en de code (`public/js/ui.js`, `icons.js`, `covers.js`,
`gunart.js`, `pages/bezit.js`). Concept-ontwerp `03-ui-ux.md` staat er nog niet; ik toets daarom het prototype.

## 1. Beste praktijk, toegespitst op dit spel

**Eén iconenset, één raster, één lijn.** Alle volwassen sets werken op een vierkant raster van 24 met één lijndikte
en ronde uiteinden: Lucide (24, lijn 2, minstens 1 px marge, 2 px tussen losse delen, hoekstraal 2 boven 8 px),
Material (24, levende ruimte 20 met 2 marge, sleutelvormen cirkel 20, vierkant 18, icoon 24 in raakvlak 48), Tabler
(24, lijn 2, 6.287 iconen, MIT). Wie lijndiktes mengt, krijgt een set die er "geleend" uitziet. Phosphor heeft een
duotone-gewicht: een achtervlak van ±20% dekking onder de lijn. Dat is precies wat het prototype doet (`.d` op 22%) en
het past bij "cartoon met een realistischere toets": het vlak geeft volume zonder dat het icoon druk wordt.

**Inline SVG met `<symbol>` en `<use>`.** Cloud Four mat 1.000 iconen: geoptimaliseerde inline SVG 75 ms, inline
sprite met `use` 99 ms, externe sprite 126 ms (in Chrome de traagste). Icoonfonts vallen af (toegankelijkheid,
wazig, geen tweede kleur). Dus: sprite inline in de pagina, paden schoon en kort. Kleur via `currentColor`.

**Toegankelijk.** Een icoon naast tekst krijgt `aria-hidden="true" focusable="false"`; een knop met alleen een icoon
krijgt zijn naam op de knop (`aria-label`), niet op de SVG (Soueidan). Betekenis nooit alleen in icoon of kleur.
In `forced-colors` werkt `currentColor` vanzelf; het duotone-vlak moet daar weg.

**Belichte voorwerpen.** Material's producticonen geven een bruikbaar recept voor de grotere, gekleurde plaatjes:
licht van boven en schuin (45°), slagschaduw 20% dekking, bovenrand 1 eenheid wit op 20%, onderrand donkerder,
een zachte glans van linksboven. Schaduw niet alleen donkerder maar ook in tint verschoven (hue shifting, Construct):
schaduw schuift naar blauw/paars, licht naar geel. Dat scheidt "cartoon met toets" van platte vectorkunst.

**Illustratie zonder tekenaar.** Firewatch liet zien dat een klein team met een paar sterke, herhaalde bouwstenen en
vereenvoudiging op afstand een rijke wereld maakt ("if you can get away with 23 trees, don't make 25"). In SVG is
dat: een bouwdoos van functies (gevel, lantaarn, fiets, boom, auto, personage) die met een vaste seed scènes maakt
(George Francis, generatieve SVG). Diepte uit drie lagen met afnemend contrast naar de luchtkleur (luchtperspectief).
Korrel en stof via `feTurbulence` (`fractalNoise`, `baseFrequency` ±0,65, 2 à 3 octaven, CSS-Tricks/MDN), maar die
filter is duur bij elke herteken: één keer bakken, nooit live in het spel.

## 2. Toets

**Goed**
- `proto/iconen.svg`: één sprite, raster 24, lijn 1,75, ronde uiteinden, duotone-vlak, `currentColor`, Nederlandse
  namen (`i-energie`, `i-witwassen`). 63 symbolen. De HUD en lijsten in `shots/start-1440.png` en `misdaden-390.png`
  lezen rustig en eenduidig. Dit is de basis; niet opnieuw beginnen.
- `tokens.css`: "licht valt van linksboven, net als in de illustraties". Eén lichtregel voor UI en beeld: houden.
- `maakbeeld.js`: seed-RNG, gevels als bouwdoos, lucht via CSS-variabelen per dagdeel. Precies de goede werkwijze.
- `beeld.svg`, personage: verloop op huid en jas, schaduwkant rechts, randlicht links, contactschaduw. Goede toets.

**Fout of zwak**
1. **Twee sprites gepland.** Ontwerp 08 §3.1 wil `public/img/site/iconen.svg` met lijn 2; het prototype heeft 1,75.
   Twee sets met verschillende lijn ogen als twee producten. Eén sprite voor spel en site.
2. **Klassen lekken.** De `<style>` in de sprite gebruikt `.l`, `.d`, `.v`. Een `<style>` in inline SVG geldt voor het
   hele document: `.l` of `.d` in andere css botst. Hernoemen naar `.ic-l`, `.ic-d`, `.ic-v`.
3. **Lijn schaalt mee.** Op 16 px wordt 1,75 maar 1,17 px dik (te dun), op 40 px 2,9 (te zwaar). Lijn als variabele.
4. **Verkeerde iconen per inhoud.** "Fietsen jatten" krijgt `i-auto` (misdaden-390); `i-start` is een huis, dus
   vastgoed heeft nog niets eigens; `i-tandwiel` is een zon met stralen, geen tandwiel; `i-koevoet` is te dun (één lijn,
   weinig volume naast `i-sleutel`); `i-straat` (lantaarn) leest op 20 px als fakkel.
5. **Huidige code: vier stelsels en emoji.** `ui.js` ICONS (55 lijniconen, lijn 1,8, geen vlak), `ui.js` TI (4 gevulde),
   `icons.js` KK_ICON (12 felgekleurde, eigen palet: `#ff7fb3`, `#7fe7ff`), plus illustraties in `covers.js`,
   `gunart.js`, `flee-art.js`, `zoet-art.js`, `bezit.js` (bzArt). Daarnaast 110 emoji en tekensymbolen in 38 bestanden:
   ✓ ✗ in `pages/families.js`, ♠ ♥ ♦ ♣ in `pages/tafels.js` en `actions.js`, ★ ✕ ↗ in `stad/stad-phone.js`, 🔊 🔇 in
   `pages/kluiskraker.js`, ☺ ✈ ♥ als keuzes in `crimegames.js`. ♥ en ♦ worden op iOS kleuremoji: elke telefoon toont
   iets anders. (De emoji in `stad/verhaal-*.js` blijven: verhaal is bevroren.)
6. **Banners uit schermafdrukken** (08 §3.3, `lp-build.js`): donkere UI op een banner leest slecht, elke versie ziet er
   anders uit en een afdruk van de stad op een telefoon wordt een bruine vlek (zie `pc-home.png`, de kleine stadsbeelden).
7. **Gevelbanner** (`beeld.svg#gevels`): alle panden in één vlak, zelfde helderheid, ramen in een strak raster, geen
   contactschaduw aan de kade. Mist diepte; zie voorbeeld 3 voor de lagen.

## 3. Aanbevelingen

### 3.1 Drie lagen beeldtaal

| Laag | Waar | Raster | Kleur | Regels |
|---|---|---|---|---|
| A. Iconen | navigatie, knoppen, rijen, HUD, tabs site | 24 | `currentColor`, één kleur | lijn + één duotone-vlak 22% |
| B. Voorwerpen | buit, beloning, kleding, wapens, zaken, casinosymbolen | 48 | eigen palet, 3 tonen | belicht, contour, contactschaduw |
| C. Illustratie | banners, kop per pagina, lege toestanden, 404 | vrij | palet + lucht-variabelen | lagen, licht, korrel |

### 3.2 Stijlregels laag A (iconen)

- viewBox `0 0 24 24`; inhoud binnen 1 tot 23 (lijn meegerekend); sleutelvormen: cirkel r 8,5, vierkant 16×16 r 2,
  liggend 18×11, staand 14×18. Losse delen 2 eenheden uit elkaar. Coördinaten op halve eenheden.
- Lijn: `stroke-width: var(--ico-lijn)`, ronde uiteinden en hoeken. Hoekstraal 2 op vormen vanaf 8, anders 1.
- Precies één duotone-vlak per icoon (`.ic-d`, 22%), altijd het "lichaam" van het ding, nooit een detail.
  Kleine stippen (ogen van een dobbelsteen) als `.ic-v` (vol). Geen tweede kleur, geen verloop, geen tekst in een icoon.
- Iconen kijken naar rechts (auto, pijl, raket), licht van linksboven: als er een glimlijn is, zit hij linksboven.
- Maten en lijn (CSS, de variabele erft door `<use>` heen):

| Maat | Gebruik | `--ico-lijn` |
|---|---|---|
| 16 | in lopende tekst, bedragen, chips | 2 |
| 20 | rijen, HUD telefoon, tabbalk site telefoon | 1,85 |
| 24 | navigatie, knoppen, tabs, HUD desktop | 1,75 |
| 32 | lege toestanden, tegels | 1,5 |
| 40+ | niet: dan laag B of icoon 24 in een getint vak (`.rij__icoon`, 40 vak met 24 icoon) | |

```css
.ico{width:var(--ico,24px);height:var(--ico,24px);--ico-lijn:1.75;flex:none}
.ico--16{--ico:16px;--ico-lijn:2}.ico--20{--ico:20px;--ico-lijn:1.85}.ico--32{--ico:32px;--ico-lijn:1.5}
```

- Opname: in `game.html` de hele sprite inline, één keer (±12 KB, gzip ±4 KB). Op de site zet de server alleen de
  symbolen in de pagina die die pagina gebruikt: `ic('fiets')` noteert de naam, de renderer plakt die `<symbol>`s
  voor `</body>`. Bron: één bestand `public/img/iconen.svg`; `scripts/iconen-check.js` controleert viewBox, klassen,
  dat elk icoon precies één `.ic-d` heeft en dat er geen `fill="#..."` in staat.
- HTML-helper: `ic(naam, maat)` geeft `<svg class="ico ico--20" aria-hidden="true" focusable="false"><use href="#i-naam"/></svg>`.

### 3.3 Stijlregels laag B (voorwerpen) en C (illustratie)

- **Licht**: één zon, linksboven (45°). Vlak naar het licht: basis + 12% lichtheid en 6° naar geel; vlak van het licht
  af: basis − 18% lichtheid, 10° naar blauw. Drie tonen per materiaal, hooguit twee verlopen per voorwerp.
- **Contour**: niet zwart, maar de donkerste toon van het voorwerp (basis − 35% lichtheid), 1,25 op raster 48.
  Binnenranden dezelfde kleur op 55% dekking, 0,8 dik.
- **Randlicht**: bovenrand 1 eenheid wit op 35 à 45%; onderkant een donkere naad op 35% (de "ambient occlusion").
- **Contactschaduw**: zwarte ellips op 25 à 35%, breed 75% van het voorwerp. Alles staat ergens op.
- **Kleur**: alleen uit het palet van `tokens.css` plus de materiaaltabel van ontwerp 06 (huid, stof, metaal,
  goud = `--messing`). KK_ICON's neonkleuren gaan naar die tinten. Zeldzaamheid niet in het voorwerp, maar als
  rand van de tegel in `--z-*` plus een vormteken (stip, ruit, zeskant, ster, kroon), zodat kleurenblinden het zien.
- **Verhoudingen** (eis 14): een persoon is 1,80 m; een fiets 1,05 m hoog; een auto 1,45 m hoog en 4,3 m lang;
  een grachtenpand 3,2 m per verdieping. De bouwdoos rekent in meters (`PX_PER_M`), niet in losse pixels.
- **Illustratie-lagen**: lucht (variabelen per dagdeel) · verre stad (silhouet, 60 tot 75% richting luchtkleur) ·
  middenlaag (panden, verloop licht-links/schaduw-rechts, enkele verlichte ramen, nooit een raster dat helemaal klopt) ·
  straat (natte glans onder lichtbronnen) · voorgrond (onderwerp, contactschaduw, randlicht van de lichtbron) ·
  vignet. Hooguit drie lichtbronnen, warm (`#FFD98A`) tegen koel (lucht).
- **Korrel**: één tegel van 128×128 met ruis, één keer gemaakt, als `background-image` op 5% over de banner; geen
  `mix-blend-mode` en geen live `feTurbulence` in het spel.

```js
// eenmalig bij start; resultaat ook in localStorage zetten (try/catch)
function korrelTegel(n=128){const c=new OffscreenCanvas(n,n),x=c.getContext('2d'),d=x.createImageData(n,n);
  let s=7;for(let i=0;i<d.data.length;i+=4){s=s*16807%2147483647;const v=s&1?255:0;d.data.set([v,v,v,(s>>8)%40],i)}
  x.putImageData(d,0,0);return c.convertToBlob().then(URL.createObjectURL)}
```

- **Naar canvas** (minigames, stad-HUD): dezelfde SVG als bron, één keer gerasterd op `devicePixelRatio` in een atlas,
  daarna alleen `drawImage`. De SVG moet dan op zichzelf staan (geen `var()`, geen `<use>` naar de pagina).

```js
async function svgNaarCanvas(svg,w,h){const img=new Image();img.src='data:image/svg+xml,'+encodeURIComponent(svg);
  await img.decode();const r=Math.min(2,devicePixelRatio||1),c=new OffscreenCanvas(w*r,h*r);
  c.getContext('2d').drawImage(img,0,0,w*r,h*r);return c} // in een Map bewaren op naam+maat
```

### 3.4 Banners

Een banner is een scène uit de bouwdoos (`scripts/beeld/bouwdoos.js`: `gevel()`, `hoogbouw()`, `lantaarn()`,
`fiets()`, `auto()`, `boom()`, `water()`, plus `persoonSvg()` uit ontwerp 06) en een scènebestand per banner
(`scripts/beeld/scenes/<naam>.js`, alleen gegevens en een seed). `node scripts/beeld/bouw.js` schrijft
`public/img/beeld/<naam>.svg` (3 tot 8 KB elk); `lp-build.js` rastert daaruit alleen de `og/<tab>.jpg` (1200×630).
Eén compositie per banner, viewBox 1600×686 (21:9), `preserveAspectRatio="xMidYMax slice"`; het onderwerp staat
rechts van het midden (x 800 tot 1300), want op desktop staat de tekst links en op de telefoon (4:5, 390×488) snijdt
de slice het midden eruit. Klikspel-koppen gebruiken dezelfde SVG op 4:1 (desktop) en 5:2 (telefoon).

| Banner | Scène (onderwerp rechts) | Licht |
|---|---|---|
| Site `/` en klikspel Start | gracht bij avond, personage van de speler (bestaat in proto) | lantaarns, maan |
| `/spel` | kamer met bureau, gleufhoed op de kapstok, raam op de gracht | bureaulamp |
| `/pixelstad` | Erasmusbrug, Dom en grachtengordel als drie silhouetlagen | schemer |
| `/verhaalmodus` | bezorgscooter met pizzadoos voor een portiek | koplamp |
| `/misdaden`, klikspel Straat | fietsenrek bij Centraal (voorbeeld 3) | lantaarn |
| `/casino`, klikspel Casino | ingang met luifel en fiches op een tafel ervoor | neonrand |
| `/families` | achterkamer van een café, tafel met zegelring en glazen | hanglamp |
| `/lidmaatschap` | drie bekers S, M, L op een toog, de grootste op fluweel | spot |
| `/hulp`, `/contact` | kade met reddingsboei aan een paal / brievenbus | dag |
| `/nieuws` | krantenkiosk | ochtend |
| 404 | doodlopende steeg met muur en container | één lamp |
| Klikspel: Werk en dealen, Huurmoorden, Auto's, Bajes, Politie | marktkraam; regen op een dak; parkeergarage; binnenplaats met tralies; bureau met blauw licht | |
| Klikspel: Bank, Beleggen, Witwassen, Zaken | Rotterdamse hoogbouw; koersbord; wasserette; snackbar | |
| Klikspel: Jij, Kleding, Training, Verblijf, Familie | spiegel; kledingrek; sportschool; zolderkamer; caféachterkamer | |

Huurmoorden en politie tonen nooit geweld of slachtoffers: dak, regen, verrekijker, zwaailicht.

### 3.5 Lijst van alle iconen (laag A)

P = staat in het prototype, H = hertekenen, N = nieuw. Totaal 124, waarvan 63 P (6 H) en 61 N.

| Groep | Iconen |
|---|---|
| Hoofdplekken (7) | start P, straat P H (lantaarnpaal, meer kap), geld P, casino P, jij P, stad P H (drie gevels: ook tab Pixelstad), boek P (verhaal) |
| Toestand (12) | energie P, hart P, gezocht P, ster P, bel P, klok P, doel P, zwartgeld N (biljet met vlek), aanzien N (handdruk), xp N (pijl in schild), rente N (procent), pand N (vastgoed) |
| Geld (10) | bank P, beleggen P, daling N, deposito P, witwassen P, sleutel P, zaak P, munt P, zak P, kluis P |
| Straat (24) | masker P, boeien P, auto P, koevoet P H (breder, klauw), vizier P, handel P, kans P, tralies P, fiets N, scooter N, boot N, politie N (pet met insigne), rennen N, pakket N, telefoon N, laptop N, mes N, pistool N, geweer N, vest N, helm N, verrekijker N, gereedschap N, tas N |
| Jij (16) | hanger P, halter P, familie P, trofee P, kroon P, bed N, koffie N, medaille N, en kledingvakken N: pet, bril, shirt, jas, broek, schoen, handschoen, horloge |
| Casino (20) | fiche P, kaarten P, rol P, rad P, raket P, diamant P, vis P, mijn P, kraslot P, kluis (gedeeld), snoep N, gong N (Gouden Draak), roulette N, dobbel (= casino), schoppen N, harten N, ruiten N, klaveren N, muntworp N (Dubbel of niks), beker N (inzet terug) |
| Site-tabs (13) | gleufhoed N, stad (gedeeld), pizzadoos N, koevoet (gedeeld), fiche (gedeeld), zegelring N, bekers N, reddingsboei N, krant N, envelop N, hamer N (spelregels), schild N (privacy en cookies), deur N (inloggen) |
| Interface (34) | pijl-l P, pijl-r P, pijl-o P, pijl-b N, pijl-op P, pijl-neer P, kruis P, vink P, plus P, min P, info P, slot P, slot-open N, tandwiel P H (echt tandwiel), zoek P, menu P, draai P, speel P, pauze N, snel P, geluid P, geluid-uit N, oog N, oog-dicht N, let-op N (driehoek), fout N (kruis in cirkel), extern N, delen N, kopieer N, filter N, sorteer N, meer N (drie stippen), uitloggen N, pin N |
| Zeldzaamheid (5) | stip N, ruit N, zeskant N, ster-vol N, kroon-klein N (16 px, vol, naast de rarity-kleur) |

Vervanging emoji en tekens: ✓ → `i-vink`, ✗ ✕ → `i-kruis`, ★ → `i-ster`, ↗ → `i-extern`, 🔊 🔇 → `i-geluid` /
`i-geluid-uit`, ♠ ♥ ♦ ♣ → de vier kleuren (in kaartspellen laag B met rood `#C23B3B` en bijna-zwart), ☺ ✈ ♥ ✕ in de
gesprekskeuzes van `crimegames.js` → `i-ster`, `i-hart`, nieuwe `lach` en `koffer` (tellen mee onder Straat als N).

### 3.6 Licentie

De set is van ons (eigen werk in het prototype); geen licentieplicht. Waar een generiek UI-teken als vertrekpunt uit
een open set komt (chevron, oog, filter, kopieer), alleen uit **Lucide (ISC)** of **Tabler (MIT)**: beide staan
aanpassen en gebruik zonder naamsvermelding op het scherm toe, maar de licentietekst moet mee. Die komt als commentaar
bovenaan `iconen.svg` en in `public/LICENTIES.txt`; per overgenomen icoon een regel `<!-- naar lucide:eye -->`.
Altijd hertekenen naar lijn 1,75 met duotone-vlak, anders past het niet. **Niet** game-icons.net: CC BY 3.0 vraagt
naamsvermelding per maker bij elk gebruik, en het zijn volle silhouetten in een andere stijl. Phosphor (MIT) mag als
voorbeeld voor duotone, maar zijn raster is 256: overnemen kost meer dan zelf tekenen.

## 4. Drie uitgewerkte voorbeelden

Alle drie zijn gecontroleerd met `rsvg-convert` op 24, 48 en 1000 px breed.

**Voorbeeld 1: iconen (laag A)**: gleufhoed (tab Spel), fiets (ontbreekt nu), oog (wachtwoord tonen).

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
<!-- voorbeeld 1: drie symbolen uit de sprite (gleufhoed = tab Spel, fiets, oog) -->
<defs><style>
.ic-l{fill:none;stroke:currentColor;stroke-width:var(--ico-lijn,1.75);stroke-linecap:round;stroke-linejoin:round}
.ic-d{fill:currentColor;fill-opacity:.22;stroke:none}
.ic-v{fill:currentColor;stroke:none}
@media (forced-colors:active){.ic-d{fill-opacity:0}}
</style></defs>
<symbol id="i-gleufhoed" viewBox="0 0 24 24">
  <path class="ic-d" d="M6.5 15.5C6.5 11 7 7.6 9 6.6c1.2-.6 2 .5 3 .5s1.8-1.1 3-.5c2 1 2.5 4.4 2.5 8.9z"/>
  <path class="ic-l" d="M6.5 15.5C6.5 11 7 7.6 9 6.6c1.2-.6 2 .5 3 .5s1.8-1.1 3-.5c2 1 2.5 4.4 2.5 8.9"/>
  <path class="ic-l" d="M2.5 15.5c1.5 2.4 5.3 3.5 9.5 3.5s8-1.1 9.5-3.5c-2.6.8-5.6 1.1-9.5 1.1s-6.9-.3-9.5-1.1z"/>
  <path class="ic-l" d="M6.8 13c3 .8 7.4.8 10.4 0"/>
</symbol>
<symbol id="i-fiets" viewBox="0 0 24 24">
  <circle class="ic-d" cx="6" cy="16" r="3.5"/><circle class="ic-d" cx="18" cy="16" r="3.5"/>
  <circle class="ic-l" cx="6" cy="16" r="3.5"/><circle class="ic-l" cx="18" cy="16" r="3.5"/>
  <path class="ic-l" d="M6 16l4-7h6l-4 7H6zM16 9l2 7M10 9 9 7H7.5M16 9V6.5h2"/>
</symbol>
<symbol id="i-oog" viewBox="0 0 24 24">
  <circle class="ic-d" cx="12" cy="12" r="3"/>
  <path class="ic-l" d="M2.5 12C5 7.6 8.4 5.5 12 5.5s7 2.1 9.5 6.5c-2.5 4.4-5.9 6.5-9.5 6.5S5 16.4 2.5 12z"/>
  <circle class="ic-l" cx="12" cy="12" r="3"/>
</symbol>
</svg>
```

**Voorbeeld 2: voorwerp (laag B)**: geldstapel voor beloningen, zaken en buit. Drie tonen per vlak (boven licht en
gelig, links midden, rechts donker en blauwer), bandje met messing zegel, randlicht boven, naad en contactschaduw onder.

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
<!-- voorbeeld 2: voorwerp "geldstapel", 48 raster, licht van linksboven -->
<symbol id="v-geldstapel" viewBox="0 0 48 48">
  <defs>
    <linearGradient id="gs-top" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#B9D49A"/><stop offset="1" stop-color="#7FAE84"/></linearGradient>
    <linearGradient id="gs-rechts" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4C7A66"/><stop offset="1" stop-color="#33574E"/></linearGradient>
  </defs>
  <ellipse cx="24" cy="37" rx="18" ry="3.6" fill="#000" opacity=".28"/>
  <path d="M6 22 18 28v8L6 30z" fill="#6A9A72"/>
  <path d="M18 28 42 22v8l-24 6z" fill="url(#gs-rechts)"/>
  <path d="M6 22 30 16l12 6-24 6z" fill="url(#gs-top)"/>
  <path d="M6 24.6 18 30.6M6 27.3 18 33.3M18 30.6 42 24.6M18 33.3 42 27.3" stroke="#C9DDB4" stroke-width=".7" opacity=".45"/>
  <ellipse cx="15.2" cy="23.6" rx="3.4" ry="1.7" transform="rotate(-14 15.2 23.6)" fill="none" stroke="#4E7D60" stroke-width=".9" opacity=".7"/>
  <ellipse cx="33.4" cy="19.8" rx="3.4" ry="1.7" transform="rotate(-14 33.4 19.8)" fill="none" stroke="#4E7D60" stroke-width=".9" opacity=".7"/>
  <path d="M16.1 19.5 19.9 18.5 31.9 24.5 28.1 25.5z" fill="#EFE6CC"/>
  <path d="M28.1 25.5 31.9 24.5v8l-3.8 1z" fill="#B8AC8C"/>
  <ellipse cx="24" cy="22" rx="1.7" ry="1.1" fill="#E9B949" stroke="#A97A22" stroke-width=".6"/>
  <path d="M6.6 21.8 29.6 16.2" stroke="#fff" stroke-width="1" opacity=".45" stroke-linecap="round"/>
  <path d="M6 30l12 6 24-6" fill="none" stroke="#0B1612" stroke-width="1.6" opacity=".35"/>
  <path d="M6 22 30 16l12 6v8l-24 6-12-6z" fill="none" stroke="#1D3329" stroke-width="1.25" stroke-linejoin="round"/>
  <path d="M6 22l12 6 24-6M18 28v8" fill="none" stroke="#1D3329" stroke-width=".8" opacity=".55"/>
</symbol>
<use href="#v-geldstapel"/>
</svg>
```

**Voorbeeld 3: banner (laag C)**: tab Misdaden. Lucht uit de dagdeel-variabelen, verre stad naar de luchtkleur, drie
panden met licht links en schaduw rechts (geknipt op de gevelvorm), natte straat, lantaarn met gloed, fietsenrek met
contactschaduw en randlicht, vignet. 4 KB. In de echte bouwdoos komen de ramen per pand uit `gevel()` en staat het
personage van de speler naast het rek.

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 686" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Een fietsenrek onder een lantaarn bij Centraal, 's avonds">
<!-- voorbeeld 3: banner tab Misdaden. Lagen: lucht, verre stad, panden, straat, voorgrond. Licht: lantaarn rechts, maan links. -->
<defs>
  <linearGradient id="b-lucht" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--lucht-1,#0F1A2C)"/><stop offset=".6" style="stop-color:var(--lucht-2,#28304E)"/><stop offset="1" style="stop-color:var(--lucht-3,#5B4459)"/></linearGradient>
  <linearGradient id="b-straat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#232C33"/><stop offset="1" stop-color="#0D1317"/></linearGradient>
  <linearGradient id="b-pand" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".10"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".30"/></linearGradient>
  <radialGradient id="b-gloed"><stop offset="0" stop-color="#FFD98A" stop-opacity=".55"/><stop offset=".5" stop-color="#FFB85C" stop-opacity=".16"/><stop offset="1" stop-color="#FFB85C" stop-opacity="0"/></radialGradient>
  <radialGradient id="b-vignet" cx=".5" cy=".45" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
  <pattern id="b-ramen" width="34" height="46" patternUnits="userSpaceOnUse"><rect x="8" y="10" width="14" height="22" fill="#0E151C"/><rect x="8" y="10" width="14" height="22" fill="#F4C86A" opacity=".10"/></pattern>
  <clipPath id="b-pc"><use href="#p1"/><use href="#p2"/><use href="#p3"/></clipPath>
  <g id="b-fiets" fill="none" stroke="#0A0F12" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="0" cy="0" r="34"/><circle cx="104" cy="0" r="34"/><path d="M0 0 36-58h56L60 0H0M92-58l12 58M36-58l-8-16h-14M92-58v-20h18"/>
  </g>
</defs>
<rect width="1600" height="686" fill="url(#b-lucht)"/>
<circle cx="300" cy="120" r="34" style="fill:var(--maan,#F3E7C8)" opacity=".85"/>
<!-- verre stad: weinig contrast, kleur trekt naar de lucht (luchtperspectief) -->
<path d="M0 470V380h90v-60h50v60h70V250h46v-30h20v30h40v220h60V300l70-40 70 40v170h80V200h30v-40h40v40h30v270h90V330h120v140h70V240l60-20 60 20v230h100V350h80v120h90V290h60v180Z" fill="#3B3A55" opacity=".75"/>
<!-- grachtenpanden: midden, licht van links, schaduwkant rechts -->
<g>
  <path id="p1" d="M120 520V250l40-40h20v-24h40v24h20l40 40v270Z" fill="#5A3B33"/><rect x="120" y="250" width="160" height="270" fill="url(#b-ramen)"/>
  <path id="p2" d="M290 520V230h30v-30h30v-30h60v30h30v30h30v290Z" fill="#3F4B55"/><rect x="290" y="232" width="180" height="288" fill="url(#b-ramen)"/>
  <path id="p3" d="M480 520V260c40 0 50-20 50-60h80c0 40 10 60 50 60v260Z" fill="#6A3E33"/><rect x="480" y="262" width="180" height="258" fill="url(#b-ramen)"/>
  <rect x="120" y="170" width="540" height="350" fill="url(#b-pand)" clip-path="url(#b-pc)"/>
  <rect x="330" y="300" width="20" height="30" fill="#FFD98A" opacity=".9"/><rect x="528" y="370" width="20" height="30" fill="#FFD98A" opacity=".8"/>
</g>
<!-- straat met nat glimlicht onder de lantaarn -->
<rect y="520" width="1600" height="166" fill="url(#b-straat)"/>
<rect y="518" width="1600" height="6" fill="#5A6268" opacity=".5"/>
<ellipse cx="1250" cy="600" rx="300" ry="40" fill="#FFD98A" opacity=".10"/>
<circle cx="1290" cy="300" r="260" fill="url(#b-gloed)"/>
<path d="M1290 640V300" stroke="#121A1F" stroke-width="10"/><path d="M1270 300h40l-6-34h-28z" fill="#121A1F"/><rect x="1278" y="270" width="24" height="24" fill="#FFE3A0"/>
<!-- voorgrond: fietsenrek, contactschaduw en randlicht van de lantaarn -->
<ellipse cx="1010" cy="646" rx="260" ry="16" fill="#000" opacity=".35"/>
<use href="#b-fiets" x="820" y="612"/><use href="#b-fiets" x="950" y="616"/><use href="#b-fiets" x="1080" y="612"/>
<path d="M1056 612l36-58M1186 612l36-58" stroke="#E9B949" stroke-width="2" opacity=".35"/>
<rect width="1600" height="686" fill="url(#b-vignet)"/>
</svg>
```

## 5. Wat eruit kan en wat moet blijven

**Eruit**: `ICONS` en `TI` in `ui.js` (vervangen door `ic()`); de aparte site-sprite uit 08 §3.1; alle emoji en
tekensymbolen buiten `stad/verhaal-*.js`; de neonkleuren van `KK_ICON`; banners als schermafdruk (behalve beelden
in clipblokken en op de tab Pixelstad, waar het echte spel het verkoopargument is); `img/lp/*.webp` als banner.
**Blijven**: `proto/iconen.svg` als basis (57 ongewijzigd, 6 hertekend); de aanpak van `maakbeeld.js` (seed,
bouwdoos, lucht-variabelen); de tekenrichting van het personage; de spelillustraties in `covers.js`, `gunart.js`,
`flee-art.js`, `zoet-art.js` en `bzArt` (later bijkleuren volgens §3.3, ze werken); de lichtregel in `tokens.css`.

## 6. Vijf beslispunten

1. **Eén sprite voor spel en site, lijn 1,75 via `--ico-lijn`.** Advies: ja, 08 §3.1 aanpassen (lijn 2 vervalt,
   tab-iconen komen in dezelfde set). Risico als niet: twee families iconen die net niet passen, dubbel onderhoud.
2. **Eigen set, open sets alleen als vertrekpunt (Lucide ISC, Tabler MIT), geen game-icons.net.** Advies: ja.
   Risico als niet: stijlbreuk, en bij CC BY een naamsvermeldingsplicht die we vergeten.
3. **Drie lagen (A, B, C) met één lichtregel en de tintverschuiving van §3.3.** Advies: vastleggen in ontwerp 03 en
   ontwerp 06 (tekenstijl). Risico als niet: elk scherm zijn eigen kleuren, zoals nu `KK_ICON` naast `gunart.js`.
4. **Banners uit de SVG-bouwdoos in plaats van schermafdrukken** (wijzigt 08 §3.3 en §7.2). Advies: ja, behalve
   Pixelstad. Risico als niet: banners die per versie verschuiven, donkere UI-vlekken op de site, zware JPEG's.
5. **Verbod op emoji afdwingen met een test**: `scripts/iconen-check.js` faalt op tekens uit
   U+2190–U+27BF, U+2B00–U+2BFF en U+1F000–U+1FAFF in `public/js` (behalve `stad/verhaal-*`) en op `fill="#` in
   `iconen.svg`. Advies: in de testset (02-techniek 08). Risico als niet: binnen een maand staat er weer een ✓.

## Bronnen

- Lucide, design principles: https://lucide.dev/contribute/icons/design-principles
- Material Design 1, iconen (systeem en product): https://m1.material.io/style/icons.html
- Tabler Icons, README (6.287 iconen, MIT, 24, lijn 2): https://cdn.jsdelivr.net/npm/@tabler/icons@3.51.0/README.md
- Phosphor core, README (MIT, duotone als twee lagen): https://github.com/phosphor-icons/core
- game-icons.net, about (CC BY 3.0, naamsvermelding): https://game-icons.net/about.html
- Cloud Four, SVG icon stress test: https://cloudfour.com/thinks/svg-icon-stress-test
- Sara Soueidan, Accessible icon buttons: https://sarasoueidan.com/blog/accessible-icon-buttons/
- CSS-Tricks, Grainy gradients: https://css-tricks.com/grainy-gradients/
- MDN, feTurbulence: https://developer.mozilla.org/en-US/docs/Web/SVG/Element/feTurbulence
- PC Gamer, Why less is more when it comes to Firewatch's trees (GDC 2016): https://www.pcgamer.com/why-less-is-more-when-it-comes-to-firewatchs-beautiful-trees/
- Construct, Game art: hue shifting: https://www.construct.net/en/tutorials/game-art-hue-shifting-965
- George Francis, A generative SVG starter kit: https://dev.to/georgedoescode/a-generative-svg-starter-kit-5cm1
