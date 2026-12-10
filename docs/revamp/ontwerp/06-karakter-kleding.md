# Ontwerp 06: personage en kleding (versie 2)

Ontwerper: character-artist en systeemontwerper. Versie 2 verwerkt de bespreekronde (`bespreking/06-karakter.md`, tien
adviezen in `specialisten/06-karakter/`) en de vaste besluiten van de groepseigenaar. Getallen voor effecten en plafonds komen
uit `01-spel-economie.md` versie 2.

Bijlagen in `docs/revamp/ontwerp/proef-persoon/`:
- `persoon-proef.html`: tekenproef versie 2 (SVG, gewone JavaScript), negen personen, portretten op 48 en 96 px.
- `shots/`: 01 overzicht, 02 groot, 03-kaart-2/5/6/8/9, 05 portretten, 06 proef 1 naast proef 2 (04 is nog de vergelijking
  met de huidige pop).
- `catalogus.js`: alle stukken als gegevens, de effectregels en de balanscontrole. `node catalogus.js` schrijft
  `catalogus.json` (bron voor de bouwer) en `catalogus.md` (de volledige tabel) en eindigt met code 1 als een controle faalt.

## Wat is er veranderd ten opzichte van versie 1

| # | Onderdeel | v1 | v2 | Bespreking § |
|---|---|---|---|---|
| 1 | Begin | zes verplichte stappen vóór de eerste klus | "Wie ben jij?" met 8 personen, maker met vijf tabs achter "Alles aanpassen" | 3 |
| 2 | Maten | drie plekken met eigen getallen | één `PERSOON.SKELET` voor 2D en 3D, bouw per zone, lengte schaalt het hoofd niet | 1 |
| 3 | Gezicht | 47 keuzes, ogen op een vaste plek | 12 kant-en-klare gezichten plus 66 keuzes als parameters, minimumverschil 3 eenheden | 2 |
| 4 | Huid | 12 tinten zonder ondertoon | 12 tinten met vier ondertonen en een eigen schaduwtabel per tint | 2 |
| 5 | Haar | 24 kapsels | `textuur` plus 30 kapsels (20 bij de lancering), 12 baarden, 6 hoofdbedekkingen, hoedprofielen | 2 |
| 6 | Plekken | 10 | 12 (tas, oor) | 4 |
| 7 | Catalogus | 126 stukken, 415 varianten, 9 stijlen | 184 bij de lancering (658 varianten), 212 na de eerste update; 10 stijlen (Oud geld) | 4 |
| 8 | Effecten | plafond met halve opbrengst ook voor nadelen; netto 2 tot 8 | plafonds van 01; nadelen vol; per stuk hooguit half plafond; uitstraling per klussoort; netto 2 tot 5; bedekt telt niet | 5 |
| 9 | Wisselen | 5 minuten wachten na een wissel | telt na 60 s, vastgelegd bij de klusstart; inkomen per uur met de outfit die het langst aan was | 5 |
| 10 | Prijzen | `basis × 1,38^rang` | `f × I(rang van het stuk)`; alleen kleurvarianten wisselen; uiterlijk los van effect | 6 |
| 11 | Achtergronden | 8 met plaatsnamen, onder het kledingplafond, in de maker | 8 beroepen met een speelstijl, na de eerste klus, buiten het kledingplafond, startkleren zonder effect | 7 |
| 12 | Tekenen | SVG plus rasteren | tekenlijst met SVG- en canvasuitgang, z-tabel, snitfamilies, bitmaps in lijsten, sprites uit losse ledematen | 8 |
| 13 | Aanzichten | voor, driekwart, zij, achter | voor, zij, achter; rusthouding met gewicht op één been; driekwart later | 8 |
| 14 | 3D | voxels, 3 draw calls | low-poly met 15 botten, textuur 256², 1 call plus schaduw (E) | 1 |
| 15 | Merken | Noorderzon, Asfalt Air, rode zool, Borsalino, presidentshorloge | Polderpijl, Asfalt Hoogbouw, lakpumps met gouden hak, vilten hoed, Tijdgenoot Regent | 4 |

## 0. Kort

- Eén model `persoon`, één skelet, één `spec`. Eén tekenlijst met twee uitgangen (SVG en canvas) en een 3D-bouwer die dezelfde
  paden, paletten en tonen gebruikt. Elke plek waar je jezelf ziet, gebruikt dit; lijsten tonen vooraf gemaakte plaatjes.
- Tekenstijl: de tien stijlregels (§3.1) zijn de stijlgids voor alle tekenaars en bouwers.
- Begin: "Wie ben jij?" met acht personen; maker met de tabs Lijf, Haar, Gezicht, Kenmerken, Naam. Achtergrond na de eerste klus.
- Kleding: 12 plekken, 10 stijlen, 5 zeldzaamheden. Lancering 184 stukken op 85 snitten, eerste update 212 op 113. Elk stuk één of
  twee voordelen en precies één nadeel; de uitstraling van je outfit past bij de ene klussoort en niet bij de andere.
- Leden krijgen nooit meer effect uit kleding: alleen bewaarplekken en gemak. Elk stuk met effect is in het klikspel te krijgen.
- Elke minigame waarin je iemand ziet, toont jouw persoon via `Persoon.sprites` (§9), met een test die dat bewijst.

---

## 1. Het model `persoon`

### 1.1 Gegevensvorm

```js
S.persoon = {
  v: 2,
  naam: 'Kees de Mol',                     // straatnaam, 3-16 tekens, uniek op de sleutel van §5.6
  lijf:    { figuur:'m', bouw:'gemiddeld', lengte:2, leeftijd:1, houding:'los' },
  huid:    'h06',
  gezicht: { preset:'g04',                  // een van de 12 kant-en-klare gezichten, of 'eigen'
             vorm:'ovaal', kaak:'gewoon', kin:'rond', jukbeen:'gewoon', ogenVorm:'amandel', ooglid:'dubbel',
             oogAfstand:'gewoon', oogKleur:'groen', wenkbrauw:'boog', brauwDikte:'gewoon', neus:'recht', mond:'gewoon',
             lippen:'gewoon', oren:'gewoon', uitstraling:'rustig', lip:'l0',
             makeup:{ oogschaduw:null, liner:null, wimpers:'natuurlijk', blos:'uit' } },
  haar:    { kapsel:'twists', textuur:'kroes', kleur:'zwart', verf:null, tint:'geen', baard:'geen', baardKleur:'haar',
             bakkebaarden:false, hoofdbedekking:null },          // hoofdbedekking: {soort, kleur} of null
  kenmerken: [ { soort:'piercing', plek:'oor' }, { soort:'tattoo', plek:'onderarm-l', motief:'zwaluw' } ],
  achtergrond: null                                              // pas na de eerste klus (§7)
};
S.kast = {
  bezit:  { skimask:{ v:[0,1] } },                               // id → kleurvarianten die je hebt
  aan:    { hoofd:{ id:'muts', v:0 }, bovenlijf:{ id:'tee', v:3 } },
  toon:   { hoofd:{ id:'lupohoed', v:0 }, gezicht:null },        // uiterlijk los van effect (§6.7); null = plek verbergen
  outfits:[ { naam:'Kraak', icoon:'slot', aan:{ }, toon:{ } } ], // 2 / 4 / 6 plaatsen (§6.8)
  wissel: 1765400000000                                          // tijdstip laatste wijziging van aan
};
S.achtergrondInfo = { sinds, gewisseld, actiefVanaf, vrijTot };
```

`S.char`, `S.charDone`, `S.fit` en `stad_skin` verdwijnen (database begint leeg). Klaar-vlag: `S.persoon.v` bestaat.

### 1.2 Geldige waarden (vet = standaard)

| Veld | Waarden |
|---|---|
| lijf.figuur | **m**, v, n. Zet alleen basismaten en standaarden (kaak, wenkbrauw, make-up, volgorde van kapsels). |
| lijf.bouw | smal, **gemiddeld**, stevig, breed (per zone, §1.4) |
| lijf.lengte | 0..4 = 1,71 / 1,76 / **1,80** / 1,85 / 1,89 m; figuur v × 0,93, n × 0,965 |
| lijf.leeftijd | 0 twintiger, **1** dertiger, 2 veertiger, 3 vijftiger (via vorm, §3.5) |
| lijf.houding | recht, **los** (gewicht op één been), breed |
| huid | h01..h12 met ondertoon (§3.4), **h05** |
| gezicht.preset | g01..g12, eigen |
| gezicht.vorm | **ovaal**, rond, hoekig, lang, hart, peer |
| gezicht.kaak / kin / jukbeen | smal, **gewoon**, breed / **rond**, spits, gespleten / vlak, **gewoon**, hoog |
| gezicht.ogenVorm / ooglid / oogAfstand | **amandel**, rond, smal, hangend, opgetrokken / **dubbel**, enkel, overhangend / dicht, **gewoon**, wijd |
| gezicht.oogKleur | **bruin**, donker, hazel, groen, blauw, lichtblauw, grijs, amber |
| gezicht.wenkbrauw / brauwDikte | **recht**, boog, hoekig, rond, borstelig, getekend / dun, **gewoon**, dik |
| gezicht.neus | **recht**, breed, smal, haak, stomp, lang |
| gezicht.mond / lippen | **gewoon**, breed, smal, scheef, klein / dun, **gewoon**, vol |
| gezicht.oren | klein, **gewoon**, groot, afstaand |
| gezicht.uitstraling | **rustig**, vrolijk, koel, nors (rusttoestand; minigames zetten tijdelijk een stemming, §3.6) |
| gezicht.lip | **l0** (uit de huidtint), l1..l7 (nude, roze, rozenhout, rood, bordeaux, bruin, pruim) |
| gezicht.makeup | oogschaduw (geen + 6), liner (geen, dun, vleugel), wimpers (natuurlijk, vol, lang), blos (uit, zacht, sterk) |
| haar.kapsel | 30, zie §2.3 (20 bij de lancering) |
| haar.textuur | **steil**, golvend, krullend, kroes |
| haar.kleur / verf | 12 natuurkleuren / null of pastelroze, blauw, paars, zilver (eerste update) |
| haar.tint | **geen**, uitgroei, punten, grijze slapen |
| haar.baard | **geen**, stoppels licht, stoppels zwaar, potloodsnor, snor, hoefijzer, sik, kinbaardje, kaakbaard, kortebaard, volle baard, lange baard |
| haar.hoofdbedekking | null, hoofddoek, hoofddoek los, wikkel, tulband, durag; kleur uit de 32 stofkleuren |
| kenmerken | hooguit 6: litteken (wenkbrauw, wang, neusbrug, lip, kin, hand), tattoo (nek, hand-l/r, onderarm-l/r, traan, borst; 10 motieven), piercing (oorlel, helix, beide oren, neus stud, neus ring, septum, wenkbrauw, lip; goud of zilver), sproeten (licht, veel), moedervlek (3 plekken), pigmentvlekken (2), gouden tand, bril (rond, rechthoek, dik) |
| achtergrond | null, zakkenroller, bokser, croupier, koerier, markthandelaar, boekhouder, barkeeper, student |

Geen vrije kleuren: alles komt uit vaste paletten (veilig, één stijl, korte cachesleutel). Maatwerk bij Atelier Lupo kiest
ook uit de 32 stofkleuren.

### 1.3 Controle, sleutel en publiek deel

- `Persoon.schoon(x)` → altijd een geldig persoon; ook op de server (zelfde bestand via `vm`).
- `Persoon.spec(persoon, aan, {situatie, toon})` → het tekenbestand: kleuren opgelost, elk zichtbaar stuk als
  `{plek, snit, vorm, c, c2, c3, pat, mat, slijt, z, bedekt}`, plus `sleutel` (hash + `TEKENAAR_VERSIE`). Situaties: `bajes`
  (oranje overall, hoofdbedekking blijft en wordt effen grijs), `klus` (capuchon op), `zwem`, `slaap`. `toon[plek] ?? aan[plek]`.
- Alle tekenaars lezen alleen een spec. `/api/profiel/:naam` geeft `{persoon, aan, toon}`; ranglijst en familie krijgen een
  sleutel en een publiek deel, en tonen het plaatje uit de cache (§2.5).

### 1.4 Eén skelet (`PERSOON.SKELET`)

Bron is de 2D-proef (1 eenheid = 5 mm, vloer y = 386). Beide tekenaars lezen deze tabel.

| Punt (m, figuur m, gemiddeld, 1,80) | kruin | kin | nekbasis | schouder | elleboog | pols | heup | kruis | knie | enkel |
|---|---|---|---|---|---|---|---|---|---|---|
| hoogte | 1,80 | 1,54 | 1,47 | 1,42 | 1,10 | 0,81 | 0,93 | 0,79 | 0,44 | 0,09 |

Hoofd 0,26 m (6,9 koppen in 2D, 6,7 in 3D). Lengte: `s = LENGTE × FIG / 1,80`, alles onder de nek, het hoofd niet.
Bouw per zone (breedtefactor, gemiddeld m = 1; diepte in 3D `1 + (b − 1) × 0,8`):

| Zone | m smal / gem / stevig / breed | v smal / gem / stevig / breed |
|---|---|---|
| schouder | 0,95 / 1 / 1,07 / 1,15 | 0,84 / 0,89 / 0,96 / 1,05 |
| borst | 0,94 / 1 / 1,10 / 1,22 | 0,87 / 0,93 / 1,03 / 1,15 |
| taille | 0,93 / 1 / 1,15 / 1,35 | 0,78 / 0,85 / 1,02 / 1,22 |
| heup | 0,93 / 1 / 1,10 / 1,25 | 1,05 / 1,12 / 1,24 / 1,37 |
| ledematen | 0,90 / 1 / 1,12 / 1,26 | 0,80 / 0,88 / 0,98 / 1,10 |

Figuur n is het gemiddelde van m en v. Hoofdbreedte v × 0,94. De 23 verschillen tussen de documenten (advies 07 §6) zijn
opgelost zoals in de bespreking §1; ontwerp 04 neemt deze maten over (lengte 1,59 tot 1,89 m, sedan 1,45 m).

---

## 2. Tekenaars en hun API

Map `public/js/persoon/`, voor klikspel en stad gebundeld. Verhaal houdt zijn bevroren kopie.

| Bestand | Inhoud |
|---|---|
| `persoon-model.js` | paletten, `SKELET`, `schoon`, `spec`, `sleutel`, `willekeurig(zaad, {rol, slotjes})` |
| `persoon-catalogus.js` | uit `catalogus.json`: stukken, stijlen, sets, uitstraling, `fx(aan, soort)` |
| `persoon-lijst.js` | `Persoon.lijst(spec, opties)`: lichaam, gezicht (`geo()`), haar, snitfamilies, z-tabel |
| `persoon-svg.js` / `persoon-canvas.js` | de twee uitgangen van dezelfde lijst |
| `persoon-sprite.js` | delen rasteren, beelden samenstellen, bladen, schijfcache |
| `persoon-textuur.js` | worker: textuur 256² (512² voor speler en gesprek) en maskertextuur voor 3D |
| `persoon-3d.js` | stadspersoon (alleen `/stad`) |
| `persoon-maker.js` | "Wie ben jij?", maker, kapper, kliniek, tatoeëerder |

### 2.1 Tekenlijst met twee uitgangen

```js
Persoon.lijst(spec, {kant:'voor'|'zij'|'achter', pose, stemming, lod:'hoog'|'midden'|'laag', beeld:'heel'|'buste'|'hoofd'|'plek:<plek>'})
  → [{z, d, bbox, stijl:{c:'c1'|'huid'|'haar'|..., warm, pat, mat, sx, sy, r, lw}, details:[...], lodMin}]
Persoon.svg(spec, o)       = naarSvg(Persoon.lijst(spec, o), {ids: sleutel})
Persoon.teken(ctx, spec, o) = naarCanvas(ctx, Persoon.lijst(spec, o))     // ook in een worker (OffscreenCanvas, Path2D)
```
- `beeld:'buste'|'hoofd'` laat items buiten de uitsnede weg. Ids deterministisch uit de sleutel. Heel lichaam:
  `viewBox 0 -30 220 430` (kruinruimte voor afro, knot en hoed); buste en hoofd volgen het hoofd na de houding.
- Volgorde en bedekken als z-tabel per aanzicht (advies 02 §4.2) met `bedekt`, `knipt`, `vervangt` per snit; geen `if`-volgorde.
- Snitten zijn families met parameters (advies 02 §4.4): `top()`, `jas()`, `broek()`, `rok()`, `schoen()`, `hoofddeksel()`,
  `tas()` en kleine generatoren. Regels voor een nieuwe snit: eerst als parameterset; alle maten uit het skelet; minimaal voor,
  zij en achter; ≤ 8 items bij `hoog`, ≤ 3 bij `laag`; geen `filter`, `mask` of `opacity` op groepen; kleuren alleen als token.
- Houdingen zijn hoektabellen per gewricht; `buis()` rekent de breedte haaks op het bot.

### 2.2 Portret en lijsten

`Persoon.portret(spec, {maat:24|48|96, stemming, pixel})` → `ImageBitmap` via de canvasuitgang. Lijsten (ranglijst, familie,
krant, berichten) tonen nooit levende SVG: eerst een silhouet in de huidskleur, dan het plaatje uit de cache (geheugen 200
bitmaps, daaronder IndexedDB met PNG, sleutel `TEKENAAR_VERSIE + sleutel + beeld + maat`, hooguit 300). Hooguit 4 portretten
per beeld maken, of in een worker.

### 2.3 Sprites voor minigames

```js
const blad = await Persoon.sprites(spec, { kant:'achter'|'zij', rijen:['rennen','actie'], H });  // H in apparaatpixels
// blad = { bitmap, beelden: {'rennen:0': {x,y,w,h,ax,ay, p:{hoofd,romp,handR,tip,greep,mond}}}, sleutel }
```
- **Uit losse ledematen** (advies 06 §3.1): delen per kant rasteren (hoofd, nek, romp, bekken, pand, boven- en onderarm, hand,
  boven- en onderbeen, voet), met drie hoekvarianten voor armen en twee voor benen; beelden samenstellen met `drawImage` en
  rotatie; omtrek per dieptegroep zodat er geen naden zijn. Volbeeld alleen voor buste, handen in close-up, `boven` en houdingen
  buiten ±45°.
- **Maat**: `H = ceil32(max schermhoogte × zoom × min(dpr; 1,5))`, tussen 96 en 384. Lijn in pixels: `max(1,15; 1,25 px × 360/H)`.
- **Wanneer**: in de uitlegfase van het minigame-raamwerk (`MG.plan`), eerst de rij die het spel eerst toont. Jij ≤ 150 ms CPU,
  met NPC's ≤ 300 ms, geen taak boven 16 ms, klaar ≤ 600 ms na de tik. Tijdens het spelen niets: ontbreekt een beeld, dan `staan`.
- **Cache**: geheugen in bytes (eigen bladen ≤ 8 MB telefoon, 16 MB computer), Cache Storage ≤ 6 MB per account, `close()` en
  canvas naar 1×1 bij vrijgeven. Opnieuw alleen na `persoon:veranderd`.
- **Anderen** (agent, bewaker, lijfwacht, doelwit, bestuurder, winkelier, gesprekspartner, omstander) uit hetzelfde model met
  `Persoon.willekeurig(zaad, {rol})`; drie snitten die niet te koop zijn (uniform politie, uniform bewaker, schort). Een omstander
  krijgt nooit jouw sleutel.

### 2.4 3D in de stad

Volgens advies 07 en E: low-poly met 15 botten (bekken, romp, hoofd, boven- en onderarm, hand, boven- en onderbeen, voet),
twee gewichten op gewrichtsringen, LOD0 ≤ 2.000 driehoeken, 1 draw call plus schaduw. Textuur 256² per persoon (uv-plan van
advies 07 §3.7, met een eigen vak voor de pand van een lange jas) en een aparte maskertextuur (mat, glans, fluweel, metaal, huid,
randlicht). Gezicht uit dezelfde paden als 2D, in een flipboek (4 ogen, 6 wenkbrauwen, 8 monden). Kleding: kleur en patroon in
de textuur, een vorm alleen als het silhouet verandert; `SNIT3D[snit] = {vorm?, vak, verbergt?, signaal, terug}`, `terug` is
verplicht. Herkenningsregels R1-R8 van advies 07 §3.2 zijn testbaar (zelfde kleur, zelfde silhouet, rug met signaal, signaalstukken
≥ 2 cm, haar van boven +8%, nachtvloer 35%, geen dubbelganger binnen 45 m, LOD2 vier kleuren).

### 2.5 Zonder haperen in de maker

Tik → tegel gemarkeerd ≤ 50 ms (CSS bij `pointerdown`), pop ververst ≤ 120 ms, INP ≤ 200 ms op een telefoon met 4×
vertraging. De pop is een `<img>` met dubbele buffer: de oude blijft staan tot de nieuwe gedecodeerd is. Draaien wisselt tussen
drie vooraf gemaakte kanten; zoomen is een CSS-transform. Miniaturen via een wachtrij (3 per beeld, zichtbare eerst). Toets:
30 snelle tikken binnen 3 s geven geen lange taak boven 100 ms en het laatste kapsel staat op de pop.

---

## 3. Tekenstijl

### 3.1 De stijlgids (tien regels, voor alle tekenaars en bouwers)

1. **Maat in meters.** Mens 1,80 m = 6,9 koppen (2D), 6,7 (3D). Auto 1,45-1,55 m hoog, 4,3 m lang; deur 2,10 m; verdieping
   3,05-3,2 m. Elke scène rekent met `PX_PER_M`. Een mens komt tot de dakrand van een auto.
2. **Eén licht.** Warm van linksboven, koel randlicht rechts. In 3D: vormschaduw op mensen en auto's `0,5 · zon + 0,5 · vast
   licht linksboven van de camera`.
3. **Schaduw is een vorm.** Per vlak basis, één harde schaduwband, diepe schaduw alleen waar iets knelt, randlicht. Hooguit één
   zacht verloop (8% licht tot 12% donker). Schaduw koeler en iets verzadigder, nooit grijs of zwart.
4. **Omtrek in eigen kleur, dun.** Buiten 1,5 schermpixel, binnenlijnen 0,75 px op 60%, kleur = diepste tint van het vlak.
   Niet dikker bij inzoomen. In 3D een dieptecontour van 1 spelpixel in de eigen kleur.
5. **Kleurladder van vier**: licht, basis, schaduw, diep. Grote vlakken OKLCH-chroma ≤ 0,08, kleding ≤ 0,14, fel alleen voor
   accenten die samen ≤ 15% beslaan.
6. **Detail volgt maat** (§3.3). Een detail kleiner dan 2 pixels bestaat niet.
7. **Materiaal in de lichtvorm**, niet in ruis (§3.4).
8. **Mensen in rust zijn nooit symmetrisch.** Gewicht op één been (heup 3 eenheden opzij, schouders ±2° tegen), armen licht
   gebogen en los van het lijf, hoofd iets gedraaid. Recht van voren alleen in de paspop van de winkel (`houding:'recht'`).
9. **Gezicht met karakter, geen karikatuur.** Per persoon hooguit twee kenmerken aangezet. Volwassen ogen (iris 45% van de
   oogbreedte, dikker bovenlid). Leeftijd via vorm, niet via lijnen over de wang.
10. **Figuur boven omgeving.** De persoon heeft het hoogste lokale contrast op borst- en gezichtshoogte. Test: 4 px vervagen,
    de persoon staat nog los.

### 3.2 Licht, lijn en schaduw in de tekenaar

`vorm(pad, kleur, opties)` uit de proef: één pad wordt lagen binnen zijn eigen knippad (randlicht, schaduwtint, basis
verschoven), dan patroon, materiaal en het verloop. Geen filters of maskers. Diepe schaduw handmatig per snit. `lod:'laag'`
(onder 120 px): twee vullingen, geen patroon, omtrek 1,6.

### 3.3 Detail per maat

| Hoogte op scherm | Waar | Wel | Niet |
|---|---|---|---|
| ≥ 300 px | maker, buste, groot profiel | alles: patroon, plooien, naden, knopen, iris met glans, rimpels vanaf leeftijd 2, wimpers | |
| 120-300 | kast, winkel, banner | patroon op 1,5× schaal, hoofdplooien, iris zonder glans | naden, losse rimpels |
| 48-120 | sprites, portret 48-96 | effen vlakken met schaduwband, oog in 2 tonen, één plooi per ledemaat; wenkbrauw ×1,4, mond ×1,3 | patronen, rimpels, sieraden onder 3 px |
| ≤ 40 | ranglijst, 3D LOD1 | silhouet van haar of hoed, huid, drie hoofdkleuren | gezichtsdetail |

### 3.4 Huid, haar, stof en materiaal

**Huid** (12 tinten, L* 89 tot 17, vier ondertonen):

| id | ondertoon | basis | schaduw | diep | licht | glans | blos | lip l0 | omtrek |
|---|---|---|---|---|---|---|---|---|---|
| h01 | koel | `#f6dccd` | `#d2b4a7` | `#b3968c` | `#fff1e3` | `#ffffff` | `#fdc2bb` | `#eabaaf` | `#604b43` |
| h02 | neutraal | `#f0cfae` | `#d0a788` | `#b38c71` | `#ffe6c8` | `#fffffb` | `#ffada4` | `#f1a898` | `#604633` |
| h03 | warm | `#e7bb92` | `#ca946e` | `#af7b5b` | `#f7d4ae` | `#fff8e6` | `#ff948b` | `#ec937f` | `#5b402e` |
| h04 | olijf | `#d8b384` | `#ba8f5f` | `#a2774e` | `#eacda2` | `#fff0de` | `#f98980` | `#e48975` | `#553e29` |
| h05 | warm | `#c99670` | `#af7251` | `#975d43` | `#dcb18d` | `#edd8c6` | `#df6f68` | `#cc715e` | `#503325` |
| h06 | olijf | `#b38b58` | `#986b36` | `#84572a` | `#c8a778` | `#e2cbb7` | `#d45d57` | `#c1614e` | `#47301d` |
| h07 | warm | `#a67150` | `#8f5136` | `#7a402b` | `#bd8e68` | `#a0c0cc` | `#b74b46` | `#a7503f` | `#44271b` |
| h08 | neutraal | `#8d5e40` | `#774028` | `#65311f` | `#a57c58` | `#8facb7` | `#9c3936` | `#8d3f30` | `#3c2015` |
| h09 | olijf | `#7b5732` | `#643d17` | `#562f10` | `#93754d` | `#86a3ae` | `#8f2f2d` | `#823628` | `#351e0d` |
| h10 | koel | `#64402f` | `#50271b` | `#421c14` | `#7f5e48` | `#788c94` | `#6a2321` | `#60281e` | `#31140a` |
| h11 | neutraal | `#4c3124` | `#391b11` | `#2e1106` | `#684f3e` | `#6b7a80` | `#4f1816` | `#481d14` | `#280f02` |
| h12 | koel | `#3a261e` | `#29120a` | `#250f08` | `#574439` | `#626d71` | `#3a110e` | `#35150d` | `#220e06` |

Blos alleen op h01-h06, als radiaal verloop op ±22%; op h07-h12 een warme band langs de jukbeenschaduw. Randlicht op h09-h12
breder en koel, zodat het silhouet niet wegvalt. Portrettegels krijgen een middentoon als achtergrond (`#3a4252` → `#262c38`).
Litteken, tattoo-inkt, sproeten en moedervlek komen uit de eigen tint (advies 03 §3.2). Oogwit `mix('#efe9e2', basis, 0,12)`.

**Haar**: 12 natuurkleuren met eigen tonen (zwart: schaduw `#0e0c10`, koele glans `#4a5266`); steil en golvend met een glansband,
krullend en kroes mat met een lichte kruin. **Stof**: 32 kleuren in vier families met naam. **Metaal**: goud, rosé, zilver,
staal, zwart.

| Materiaal | Licht | Rand en glans |
|---|---|---|
| katoen, wol | zacht, brede schaduwband | geen glans, randlicht 25% |
| denim | diagonaal patroon, naden een tint lichter | slijtplekken op knie en dij |
| leer | hoog contrast | korte harde glansstreep op de bolste plek (30% van de lengte) |
| fluweel | donker in het midden | licht op de rand |
| metaal | twee harde lichtpunten | boven luchtkleur, onder grondbruin |

Patronen: denim, krijtstreep, rib, gebreid, ruit, camouflage, slangen- en krokodillenleer, quilt, plus bont, kant, reflectie en
opdruk (voor 3D, advies 07 §3.6).

### 3.5 Lichaam en gezicht

Handen 0,75 kop lang met losse duim; voeten 1 kop. Ledematen taps: deltaspier loopt over in de mouw, pols 60% van de bovenarm,
kuit breder dan de enkel. Borst bij v alleen als schaduwband. Leeftijd op 48 px: dertiger neus-mondplooi; veertiger wallen en
dunnere lippen; vijftiger zachtere, lagere kaak en kleinere oogopening. Gezichtsgeometrie volgt uit de keuzes (`geo()` in de
proef): oogafstand 5,8 / 7,4 / 9 (half), ooghoogte, neuslengte en -breedte, mondhoogte en -breedte, lipdikte; elke keuze
verschilt minstens 3 eenheden van de buurkeuze op de plek waar hij het meest verschilt.

### 3.6 Stemmingen

| Stemming | Wenkbrauw binnen / buiten | Bovenlid | Mondhoeken | Mond open |
|---|---|---|---|---|
| rustig | 0 / 0 | 100% | 0 | 0 |
| blij | +1 / +1 | 85% | +2 | 1,5 met tanden |
| boos | −3 / +0,8 | 75% | −1 | 0 of 2 |
| gespannen | +2 / 0 | 115% | 0, ×1,12 breed | 0,8 |
| bang | +3 / +1,5 | 130% | −0,5 | 3, iris 85% |
| pijn | +2 / −1 | 25% | scheef | 2 |

Plus knipperen en twee praatstanden. Meldingen gebruiken het portret met stemming. `uitstraling` koel trekt de mondhoek niet
omlaag (oogleden 15% lager).

### 3.7 Kleding in lagen

Z-tabel per aanzicht (advies 02 §4.2): capuchon en hoedrand achter, haar achter, benen, romp, schoenen, broek, schoen over de
broek, armen, bovenlijf, das, ketting, mouwen, jas, mouwen jas, sjaal, tas (rug, schuin, heup of hand), handen, pols, ring,
hoofd, hoge kraag, gezicht-plek, oor, haar voor, capuchon op, hoofddeksel. Regels: `ingestopt`, `inKist`, `bedekt`, `jasOpen`.
Hoedprofielen (advies 03 §3.7): de hoed past zich aan het haar aan, het haar verdwijnt nooit stil; een stuk dat niet samengaat
met een hoofdbedekking staat in de kast met "Gaat niet samen met je hoofddoek".

---

## 4. Proef versie 2

`proef-persoon/persoon-proef.html` tekent negen personen (m, v, n; smal tot breed; lengte 0 tot 4; leeftijd 0 tot 3; h01 tot h12
met hun ondertoon; 13 kapsels waaronder afro en halflang krullend; baarden met stippelstoppels; kenmerken) als heel lichaam,
buste en portret op 48 en 96 px, plus de vier rusttoestanden van één persoon. Nieuw ten opzichte van proef 1: huidtabel,
gezichtsgeometrie uit parameters, rusthouding met gewicht op één been, iris 45%, taps toelopende ledematen, geen blos op donkere
huid, afro binnen beeld, figuur n (Noor), staart onder een muts als lage knot, borst zonder contour, verloop 8/12%, vaste ids.
Wat de echte tekenaar nog moet doen: zij en achter, handen met duim, langere voeten, meer buiging in de armen, de stemmingen van
§3.6, de 30 kapsels en de snitfamilies.

---

## 5. Het begin en de maker

### 5.1 "Wie ben jij?"

Eén scherm, de hoofdknop werkt vanaf seconde één (persoon 1 is gekozen). Pop groot (heel lichaam, draaien voor, zij, achter);
acht voorbeelden en "Nog 8 andere"; snelle keuzes huid, kapsel (12 bij je figuur plus Meer), haarkleur; straatnaam vooraf
ingevuld met een vrije naam; knop **Alles aanpassen** naar de maker; hoofdknop **Zo ga ik de straat op**; eronder *Tot morgen
14:05 kun je alles gratis veranderen bij Jij › Uiterlijk.* Startkleding: T-shirt in een eigen kleur, spijkerbroek, sneakers.

| # | Figuur, leeftijd | Huid | Haar | Baard of bedekking | Gezicht |
|---|---|---|---|---|---|
| 1 | m, twintiger | h05 | fade, zwart | stoppels licht | g01, rustig |
| 2 | v, dertiger | h08 | box braids, zwart | | g02, vrolijk |
| 3 | m, veertiger | h02 | zijscheiding, donkerblond, sproeten | kortebaard | g03, koel |
| 4 | v, twintiger | h06 | | hoofddoek, marine | g04, rustig |
| 5 | m, dertiger | h11 | kaal | kaakbaard | g05, nors |
| 6 | n, twintiger | h07 | halflang krullend, kastanje | | g06, rustig |
| 7 | v, vijftiger | h04 | bob, grijs | | g07, rustig |
| 8 | m, twintiger | h09 | locs, zwart | snor | g08, vrolijk |

"Nog 8 andere": minstens twee van elk figuur, huid over drie banden, geen kenmerken en geen grijs haar onder leeftijd 2.

### 5.2 De maker: vijf tabs

Tabs zijn vrij te kiezen; het voorbeeld zoomt mee (Lijf heel, Haar buste, Gezicht hoofd, Kenmerken de plek, Naam heel en één
keer rond). Per groep hooguit 12 tegels in beeld, grotere sets achter "Alle N"; per tab hooguit vier groepen open, de rest onder
Details. Miniaturen zijn je eigen hoofd met die keuze.

| Tab | In beeld | Onder Details |
|---|---|---|
| Lijf | figuur (3), huid (12, in neutraal warm licht), bouw (4), leeftijd (4) | lengte (5, met deurpost als maat), houding (3) |
| Haar | kapsel (30, die van je figuur eerst), textuur (4), haarkleur (12 + tint), baard (12, met baardkleur als schakelaar "zelfde als haar") | hoofdbedekking (6 × stofkleur), bakkebaarden, verfkleur |
| Gezicht | 12 kant-en-klare gezichten, oogkleur (8), uitstraling (4), make-up | vorm, kaak, kin, jukbeen, ogenvorm, ooglid, oogafstand, wenkbrauw, dikte, neus, mond, lippen, oren, lipkleur (66 keuzes) |
| Kenmerken | littekens, tattoo (plek, dan motief), huid (sproeten, moedervlek, pigment), piercing, gouden tand, bril; teller "3 van 6" | |
| Naam | straatnaam met controle tijdens typen, drie voorstellen als hij bezet is; per tab een potlood terug | *Je achtergrond kies je zo meteen, als je weet wat vluchten en buit betekenen.* |

Ongedaan en opnieuw (50 stappen), dobbelsteen per tab met slotjes, lang indrukken = alles willekeurig. Willekeurig begint bij
een voorbeeld en verandert de open groepen met gewichten die er echt uitzien. Toetsen op de computer: pijltjes, Enter,
Ctrl+Z, R, ◀ ▶. Aanwijzen met de muis toont de keuze op de pop na 120 ms.

### 5.3 Wanneer

Nieuw account: "Wie ben jij?" vóór de eerste klus, zonder sluitknop omdat de hoofdknop altijd werkt (escape = hoofdknop). Na de
eerste klus geeft Mo de opdracht om een achtergrond te kiezen (§7; 01 §3.1 legt dit rond minuut 7). Na de eerste promotie:
*Je ziet er nog uit zoals op dag één. Bij de kapper en in Uiterlijk maak je je af.*

### 5.4 Later aanpassen

Eén onderdeel `PersoonMaker.open({stand, prijs})`:

| Stand | Tabs | Prijs (wit) |
|---|---|---|
| uiterlijk | alles; gratis tot 24 u na het maken, daarna alleen uitstraling, make-up, hoofdbedekking, houding en bril | gratis |
| kapper (klikspel via Uiterlijk; stad in elk stadsdeel) | Haar | 0,02 × I(r) per bezoek |
| kliniek (stad Amsterdam-Zuid; klikspel via Uiterlijk) | Gezicht, figuur, bouw, littekens | 0,25 × I(r) |
| tatoeëerder (stad Rotterdam; klikspel via Uiterlijk) | tattoo, piercing | 0,05 × I(r) per stuk, weghalen hetzelfde |

Lengte en leeftijd nooit. Straatnaam gratis eens per 30 dagen; de oude blijft 30 dagen voor jou gereserveerd. Afrekenen staat
in de knop met het bedrag; ingedrukt houden op de pop toont de oude look. Prijzen staan in `PERSOON_PRIJS` als veelvoud van
`I(r)` (01 §0).

### 5.5 Straatnaam

3-16 tekens, letters (ook met accent), cijfers, spatie, `'` en `-`, begint met een letter. Uniek op de sleutel
`kleine letters → accenten weg → 0o 1i 3e 4a 5s 7t 8b @a $s → alleen a-z0-9`. Controle na 350 ms stilte (`GET /api/straatnaam`),
hooguit 20 per minuut, en opnieuw bij opslaan. Zwarte lijst NL en EN plus eigen NL-lijst; gereserveerd: merknamen, beheer,
politie, namen uit het verhaal en van vaste figuren, rangnamen. Teksten: "Vrij"; "Die naam is al van iemand anders. Deze zijn
nog vrij:"; "Die naam kunnen we niet toelaten. Kies een andere."; "Die naam is van het spel zelf."

---

## 6. Het kledingsysteem

### 6.1 Plekken (12)

hoofd · gezicht · oor · nek · bovenlijf · jas · handen · pols · ring · tas · broek · schoenen. Tas wordt getekend op de rug,
schuin over de borst, aan de heup of in de hand (`tasPlek`); oor is verborgen onder lang haar aan die kant, helm en skimasker.
Jurken zitten op bovenlijf; regenpak, beschermpak en overall op jas en bedekken bovenlijf en broek. Alles is door iedereen te
dragen; `voor: v|m|n` bepaalt alleen wat vooraan staat. Elke snit heeft een v- en een m-pasvorm, n is het gemiddelde.

### 6.2 Effecten en plafonds

| Sleutel | Betekenis | Plafond totaal (01 v2) | Waarvan stukken en sets | Uitstraling |
|---|---|---|---|---|
| kans | procentpunt slaagkans | ±4 | 2 | ±2 |
| buit | % meer buit | 12 | 12 | |
| ink | % meer inkomen uit zaken | 12 | 12 | |
| xp | % meer XP | 10 | 10 | |
| en | % snellere aanvulling | 10 | 10 | |
| cd | % kortere wachttijd | 10 | 10 | |
| vl | % makkelijker vluchten | 20 | 20 | |
| heat | % minder hitte | 15 | 10 | ±5 |

**Telling** (`Persoon.fx(aan, soort)` → `{plus, min, eff, zone, uit, past}`), ook op de server:
```js
const zacht = (a, p) => Math.min(p, a <= p/2 ? a : p/2 + (a - p/2) / 2);          // voordelen: half boven de helft
eff[k] = clamp(zacht(plus[k], P_ST[k]) - Math.min(P_ST[k], min[k]), -P_ST[k], P_ST[k]);   // nadelen tellen vol
if (uit) eff.kans += past * 2, eff.heat += past * 5;                                // past = +1, 0 of −1
eff[k] = clamp(eff[k], -P[k], P[k]);                                                // plafond van 01
zone[k] = plus[k] >= 1,5 × P_ST[k] ? 'max' : plus[k] > P_ST[k]/2 ? 'half' : 'vol';
```
Alleen zichtbare stukken tellen (wat onder een overall, regenpak, beschermpak of skimasker zit niet), ook voor set en uitstraling.

### 6.3 Uitstraling per klussoort

| Uitstraling | Stijlen | Past bij | Past niet bij |
|---|---|---|---|
| onopvallend | Grijze muis, Dievenpak, Werkvolk | kraak | geweld |
| snel | Atleet | straat, smokkel | fraude, invloed |
| intimiderend | Straatvechter, Patser, Tactisch | geweld | kraak, smokkel |
| chic | Zakenman, Nachtvlinder, Oud geld | fraude, invloed | straat |

Een outfit heeft een uitstraling als minstens 4 zichtbare stukken die hebben en geen andere evenveel. Past hij: +2 kans en 5%
minder hitte; past hij niet: −2 kans en 5% meer hitte. Achtergrond en gelukspullen veranderen de uitstraling niet. De stad kan
dezelfde regel per gebouw gebruiken (ontwerp 04/05).

### 6.4 Stukken, zeldzaamheid en stijlen

Elk stuk heeft één of twee voordelen en precies één nadeel, per effect hooguit de helft van het stukkenplafond (kans 1, buit 6,
inkomen 6, XP 5, energie 5, wachttijd 5, vluchten 10, hitte 5). Episch, Legendarisch, bedekkers en stukken waarvan de twee
stijleffecten de waarde niet halen, krijgen een klein derde voordeel uit de stijl. De catalogus maakt de effecten met een
generator (`maakFx` in `catalogus.js`) uit de stijl, de zeldzaamheid en de plek; uitzonderingen staan in `UITZ`.

| | Gewoon | Ongewoon | Zeldzaam | Episch | Legendarisch |
|---|---|---|---|---|---|
| Netto (punten) | 2 | 2,75 | 3,5 | 4,25 | 5 |
| Nadeel als deel van de bruto waarde | 30% | 36% | 42% | 48% | 52% |
| Rang | 0-2 | 2-6 | 7-11 | 12-16 | 16-19 |
| Uiterlijk | effen, 1 kleurzone | 2 zones, logo of patroon | eigen vorm of materiaal | materiaal plus detail dat op 64 px zichtbaar is | eigen snitdetail, naam in je profiel |
| Kleurvarianten | 2-8 | 2-6 | 2-6 | 2-4 | 1-2 |
| Rand en label | grijs | groen | blauw | paars | goud |
| Krijgen | markt | markt, Kalverstraat | Kalverstraat, P.C. Hooftstraat, reeks dag 30 (kiezen) | P.C. Hooftstraat | alleen verdienen |

**Speelwaarde** per eenheid (alleen voor de balans, nooit in beeld): kans 2,5 · buit 1 · inkomen 0,6 · XP 1,2 · energie 1,5 ·
wachttijd 0,5 · vluchten 0,3 · hitte 0,4. De simulatie van 01 rekent dit na.

| Stijl | Merken | Voordelen | Nadeel (reden in de kast) | Set 3 | Set 5 |
|---|---|---|---|---|---|
| Grijze muis | Stille Willem | hitte, kans | buit (Niemand let op je, maar je neemt ook weinig mee.) | −3% hitte, −2% buit | −5% hitte, +1 kans, −4% buit |
| Atleet | Kwiek, Zwaluw, Polderpijl, Toerental | vluchten, energie | buit (Je reist licht: minder buit.) | +5% vl, −2% buit | +8% vl, +2% en, −4% buit |
| Patser | Casa Bruno, Asfalt, Dukaat | buit, inkomen | hitte (Je valt op.) | +2% buit, +3% hitte | +3% buit, +3% ink, +6% hitte |
| Zakenman | Maison Lupo, Tijdgenoot | inkomen, XP | vluchten (Op nette schoenen ren je niet hard.) | +2% ink, −5% vl | +3% ink, +2% XP, −8% vl |
| Tactisch | IJzerkop | kans, vluchten | hitte (Legerkleren vallen op.) | +4% vl, +3% hitte | +1 kans, +6% vl, +6% hitte |
| Nachtvlinder | Fluweel & Zn | wachttijd, XP | energie (Lange nachten.) | −2% wacht, −2% en | −3% wacht, +2% XP, −4% en |
| Dievenpak | Nachtwacht | kans, hitte | XP (Wie niet gezien wordt, leert weinig.) | −3% hitte, −2% XP | +1 kans, −4% hitte, −4% XP |
| Straatvechter | Kade 13 | energie, buit | hitte (Je zoekt het op.) | +2% en, +3% hitte | +3% en, +2% buit, +6% hitte |
| Werkvolk | Grachtwerk, Snelbord, Uitkijk, Schoonschip | wachttijd, buit | vluchten (Werkschoenen.) | −2% wacht, −4% vl | −3% wacht, +2% buit, −8% vl |
| Oud geld | Ter Hoeve | inkomen, hitte | buit (Je maakt je handen niet vuil.) | +2% ink, −2% buit | +3% ink, −3% hitte, −4% buit |

Een set telt over alle 12 plekken; bij 5 vervangt de 5-bonus de 3-bonus; het setnadeel telt altijd vol. De Dievenoverall telt
als drie Dievenpak-stukken.

**Merken** zijn verzonnen; elk heeft een beeldmerk, een vaste plek op het stuk en een huiskleur (advies 04 §2.4). Nooit tekenen:
drie strepen op mouw of pijp, een vinkje of golf op de zijkant van een schoen, krokodil, paard met speler of lauwerkrans op de
borst, kroon op een horloge, rode zool, ruit in beige/zwart/rood/wit, monogram met bloemetjes, groen-rood-groene band,
KNVB-leeuw. Bezorgkleuren niet oranje, turquoise of groen met zwart.

### 6.5 Prijzen

```
prijs(stuk) = rond(f[zeldzaamheid] × I(stuk.rang))     f = 0,02 / 0,06 / 0,16 / 0,45; Legendarisch: alleen verdienen
I(r)        = 1.000 × W(r) = 10.000 × 1,3^r             (01 v2)
variant     = max(€ 50, 10% van de prijs)               kleurvariant van een stuk dat je hebt
maatwerk    = 0,05 × I(speler.rang)                     Atelier Lupo, vrije kleur uit de 32
terug       = 25% van wat je betaalde, wit; binnen 15 minuten en zonder klus ermee 100%
rond(p)     = p < 1.000 ? op € 10 : twee significante cijfers
```
Voorbeelden: Gewoon rang 0 € 200; Ongewoon rang 4 € 1.700; Zeldzaam rang 9 € 17.000; Episch rang 12 € 100.000. Kopen boven je
rang kan niet (passen wel); kopen trekt niet meteen aan.

### 6.6 Winkels en wisselrooster

| Winkel (klikspel / stad) | Voor | Rekken | Betalen | Extra |
|---|---|---|---|---|
| Albert Cuypmarkt / Kanaalmarkt | iedereen | alle Gewoon en Ongewoon tot rang 5 | zwart of wit | dagkraam |
| Kalverstraat / Maatwerk | iedereen | Ongewoon rang 3-6 en alle Zeldzaam, alle stijlen | wit | etalage van de week |
| P.C. Hooftstraat / Boetiek Van Lennep | iedereen | alle Episch | wit | etalage van de week |
| Nachtmarkt (stad, 22-04 u) | VIP, HR | Dievenpak en Tactisch (dezelfde stukken als in het klikspel) | zwart × 1,25 | namaak: uiterlijk zonder effect |
| Grachtwerk werkwinkel (stad) | VIP, HR | Werkvolk | wit | bedrukking van je naam |
| Atelier Lupo (stad) | HR | Zakenman, Nachtvlinder, Oud geld | wit | maatwerk, 40 eigen kleurvarianten |

De klikspelwinkels verkopen samen elk stuk met effect. Stadwinkels voegen uiterlijk en stadfuncties toe, nooit een stuk met
effect dat in het klikspel niet te koop is. Wat **nooit** wisselt: elk stuk in zijn basiskleur. Wat **wel** wisselt:
kleurvarianten, volgens een vast rooster per winkel (`etalage(winkel, dagNr)`, elke variant één keer per 28 dagen, voor iedereen
gelijk) en seizoensvarianten op vaste data. In beeld: "Vandaag in de kraam, tot morgen 05:00" en "Weer te koop op 7 januari",
een kalender van 28 dagen. Niet: tikkende klokken, "nog 2 op voorraad", nepkorting. Een melding alleen voor wat de speler zelf
op zijn verlanglijst zette.

**Alleen te verdienen** (Legendarisch, elk met een route in het klikspel; de stad geeft hooguit een tweede route):
Dievenoverall (5 sterren op alle kraakklussen) · Gleufhoed van Maison Lupo (hoogste reputatie bij Madame Lin) · Hanger vol
diamanten (8 wijkenstrijden met je familie) · Krokodillenleren jas (topklus van de week 10 keer) · Kasjmier overjas (reeks van
90 dagen) · Loafers van Maison Lupo (hoogste reputatie bij alle drie de opdrachtgevers) · Diamanten grill (30 van de 40
prestaties) · Horloge vol diamanten (Peetvader level 5) · Ring met zwarte diamant (autoverzameling compleet) · Zegelring van de
Peetvader, Tijdgenoot met open uurwerk, Weekendtas van Dukaat (seizoensbeloning, elk seizoen opnieuw te halen) · Lange avondjurk
(eerste update, contractreeks). Dagkist en reeks laten kiezen uit wat je ziet, nooit toeval.

### 6.7 Kast en interface

- **Chip per stuk**: `▲ +4% buit · +4% inkomen   ▼ +7% hitte`, daaronder klein de reden van de stijl. Groen met ▲, rood met ▼,
  nooit alleen kleur. Een nadeel op wachttijd of hitte heet "+3% wachttijd".
- **Paspop**: tik = aan op je eigen pop, met verschilregel "buit +5 → +9%, hitte −2 → +5%"; "half" en "max" bij de zones.
- **Totaalpaneel**: per effect een balk van −plafond tot +plafond, streepjes op de helft en het plafond, bronnen bij aantikken
  (stukken, set, uitstraling); achtergrond als aparte regel eronder.
- **Uitstraling**: badge op de pop ("Chic, 5 van 12"); in het klusvenster naast de kans: *Je outfit past: +2 kans, minder hitte*
  of *Je outfit past hier niet: −2 kans, meer hitte*, met de knop Andere outfit.
- **Bedekt**: grijs met *Telt niet, zit onder je overall.*
- **Uiterlijk los van effect** (`toon`): per plek een tweede keuze uit wat je bezit, of verbergen (hoofd, gezicht, oor, nek,
  handen, pols, ring, tas). Gratis, direct. Het profiel van een ander toont het uiterlijk, met *Wat draagt hij echt*.
- **Verzameling**: alle stukken en varianten, wat je niet hebt als silhouet met "Te koop: Kalverstraat" of "Verdienen: ...";
  teller per stijl; een stijl compleet geeft een titel, geen effect.
- **Miniaturen** zijn jouw persoon met dat stuk (`beeld:'plek:<plek>'`), als plaatje uit de cache.

### 6.8 Outfits en wisselen

Een outfit is een bewaarde `aan` plus `toon`, met naam en icoon. Plaatsen 2 / 4 / 6 (gratis / VIP / High roller; bespreking
vraag 1, 01 §13 noemt nog 1 / 3 / 6). High roller kiest een outfit in het klusvenster met één tik. Wisselen is gratis en meteen
te zien. Voor een klus geldt de outfit die bij de start minstens 60 seconden aan was; die wordt op de server vastgelegd
(`S.kast.actief = {aan, eff, uit, sinds}`) en geldt ook voor vlucht en verhoor die uit de klus volgen. Inkomen uit zaken telt per
uur met de outfit die dat uur het langst aan was. Tijdens een klus, minigame, achtervolging of celstraf kun je niet wisselen.

---

## 7. Achtergronden

Gekozen na de eerste klus, als opdracht van Mo; tot dan geen achtergrond. Elk heeft een speelstijl, een voordeel, een regel die
anders laat spelen en een nadeel. Ze tellen **buiten** het kledingplafond (01 §6.2 krijgt een term `achtergrond 0..4`, alleen
op die klussoort). Doorgerekend (advies 09): in de eigen stijl alle acht 1,96 tot 2,04% van het inkomen over 90 dagen.

| Achtergrond | Voordeel | Regel | Nadeel |
|---|---|---|---|
| Zakkenroller | +4 kans op straat en kraak | na een mislukte klus 25% minder kans dat je wordt opgepakt | −2% buit |
| Bokser | +3 kans op geweld | mislukte geweldklus −10 gezondheid in plaats van −15; in de stad één slag extra | +12% wachttijd, +15% hitte |
| Croupier | +4 kans op fraude en invloed | casino: kaartpunten × 1,5 en een vierde uitdaging per dag (kansen gelijk) | −14% vluchten |
| Koerier | +3 kans op smokkel, +15% vluchten | reizen tussen stadsdelen 30% korter, fiets en scooter 10% harder | +15% hitte |
| Markthandelaar | +3% dealprijs | jouw verkoop drukt de buurtprijs half zo hard | −4% buit, +15% hitte |
| Boekhouder | +2% inkomen uit zaken | witwassen 3 punten goedkoper (niet onder de vloer van 01) | −5% vluchten |
| Barkeeper | −15% wachttijd, +1,5% buit | familie-eer +25%; bij het toelatingsgesprek mag één antwoord fout | +10% hitte |
| Student | +2,5% XP | vanaf Peetvader wordt het XP-voordeel +4% buit; training 15% korter | −1% energie |

Kaarttekst (twee zinnen, geen plaats of herkomst), bijvoorbeeld Koerier: *Je kent elke straat van de stad vanaf je scooter, met
een pakketje achterop. Je bent snel weg, alleen kent de halve stad je gezicht.* De volledige teksten staan in advies 09 §3.1.
Op de kaart eerst woorden (*Goed in: smokkelklussen lukken vaker.*), getallen bij aantikken. Bovenaan: *Weet je het nog niet?
Student is overal een beetje goed in. Je kunt drie dagen gratis wisselen.*

**Startkleren**: vier stukken in de stijl van de achtergrond als gedragen variant zonder effect (advies 09 §3.4).
**Wisselen**: 72 uur na de eerste keuze gratis en onbeperkt; daarna 1 × I(r) wit, hooguit eens per 30 dagen, de nieuwe werkt na
24 uur. In de stad: één bekende per achtergrond en soms een extra gespreksantwoord met label, dat een andere route opent maar
nooit meer geld.

---

## 8. Catalogus en balans

De volledige tabel (212 stukken met plek, stijl, zeldzaamheid, rang, prijs, bonus, nadeel, snit, varianten en pakket) staat in
`proef-persoon/catalogus.md` en als gegevens in `catalogus.json`; beide komen uit `node catalogus.js`.

| | Lancering | Na de eerste update |
|---|---|---|
| Stukken | 184 | 212 |
| Kleurvarianten | 658 | 756 |
| Snitten | 85 | 113 |
| Per zeldzaamheid (alles) | | Gewoon 60, Ongewoon 57, Zeldzaam 55, Episch 27, Legendarisch 13 |
| Per rangband (alles) | | 0-2: 62 · 3-5: 49 · 6-9: 48 · 10-14: 34 · 15-19: 19 |
| Per plek (alles) | | hoofd 24, gezicht 14, oor 6, nek 17, bovenlijf 27, jas 29, handen 12, pols 15, ring 10, tas 12, broek 21, schoenen 25 |

Voorbeelden van stukken zoals de speler ze leest:

| Stuk | Zeldz. | Rang | Prijs | Bonus | Nadeel |
|---|---|---|---|---|---|
| Effen T-shirt (Grijze muis) | Gewoon | 0 | € 200 | −4% hitte, +1 kans | −2% buit |
| Kade 13 cap (Straatvechter) | Gewoon | 0 | € 200 | +1% energie, +1% buit | +1% hitte |
| Oortje met krulsnoer van Uitkijk | Ongewoon | 6 | € 2.900 | −5% wachttijd, +2% buit | −6% vluchten |
| Skimasker (Dievenpak) | Zeldzaam | 8 | € 13.000 | +1 kans, −5% hitte, +6% vluchten | −2% XP |
| Bontjas (Patser) | Episch | 14 | € 180.000 | +6% buit, +3% inkomen | +9% hitte |
| Ring met zwarte diamant (Patser) | Legendarisch | 18 | verdienen | +6% buit, +5% inkomen | +10% hitte |

**Balans** (zoeken met 40 starts per doel, alle stukken, 12 plekken):

| Toets | Uitkomst | Grens in de test |
|---|---|---|
| Alleskunner over de zes klussoorten | straat 100, kraak 82, geweld 101, fraude 99, smokkel 89, invloed 99% | niet overal boven 85% |
| Beste per klussoort | kraak onopvallend, smokkel snel, fraude en invloed chic, geweld intimiderend | |
| Alleen Gewoon / t/m Ongewoon / Zeldzaam / Episch / Legendarisch | 59 / 80 / 93 / 98 / 97% | Gewoon ≥ 55%, Ongewoon ≥ 75% |
| Stukken die in hun rangband bij geen doel binnen 5% komen | Skimasker, Dievenoverall, Lange avondjurk | hooguit 4 |
| Losse stukken boven half plafond, stukken zonder precies één nadeel, netto buiten de band, dubbele ids | 0 | 0 |

Wat dit betekent: wie van klussoort wisselt, wisselt van outfit (bewaarde outfits hebben nut); geen stuk vult een plafond in
zijn eentje; nadelen kosten echt iets; duur is scherper, niet veel sterker; de twee bedekkers worden gekozen om hun uitstraling
en set. Een paar stukken zitten in veel beste outfits (IJzerkop schietbril, Oortje van Uitkijk, Stalen duimring); de bouwer
stelt die bij als de simulatie van 01 het bevestigt.

---

## 9. Welke weergave waar

Regel: nooit zelf een speler tekenen. Altijd `Persoon.*` met `Persoon.spec(S.persoon, S.kast.aan, {situatie, toon})`. Elke
minigame toont daarnaast je portret (48 px) met stemming. De tabel staat als gegevens in de code (`PERSOON_IN_SPEL`).

| Spel | Jij | Anderen (zelfde model) | H telefoon / computer |
|---|---|---|---|
| Rennen! | achter: rennen 0-7, springen, bukken, struikelen, staan, gepakt | agent achter | 192 / 352 |
| Plankgas! | rit: achter zitten, stuur l/r; filmpje heel | | 128 / 192 |
| Grijpen | hand r: open, grijp (met jouw mouw, handschoen, horloge) | doelwit zij | 192 / 320 |
| Sluipen | zij: sluipen 0-3, bukken, staan | | 160 / 256 |
| Kluis, Contact maken, Dealen, Meekijken, Alarm, Ritme, Taakstraf | hand r met greep of gereedschap | meekijken: NPC-hand | 192 / 320 |
| Slot en adem | hand l spanner, hand r pin; adem: portret 96 | | 192 / 320 |
| Overval | buste, 6 stemmingen | winkelier buste | 192 / 320 |
| Gesprek, Bellen, Verhoor na arrestatie | buste, stemming volgt het spel | partner of agent buste | 192 / 320 |
| Uitkijken | hand r wijs | 4 opduikers buste | 160 / 256 |
| Onthouden, Nakijken, Hacken, Keuren, Volgen | portret 48 met stemming | | 72 / 96 |
| Route | boven (fiets): recht, links, rechts | | 160 / 256 |
| Carjacken (6) | zij: lopen 0-7, sluipen, kijk-om, handen omhoog, wrikken, instappen | bestuurder zij | 160 / 288 |
| Huurmoord | zij: lopen, staan, richten, kijk-om | doelwit (rode jas en hoed, op kijkermaat), lijfwacht, ≤ 6 omstanders | 160 / 256, doelwit 288 / 384 |
| Ontsnappen | cel en einde heel (bajes); vijlen hand; gang zij; muur achter klimmen | bewaker zij | 160 / 256 |
| Bajeswerk | wasserij zij, keuken buste, werkplaats en bibliotheek hand | | 160 / 256 |
| Verhoor politie, bon | heel zitten als stilstaand plaatje | agent | |
| Knokken (stad) | 3D in de wereld; vechtscherm zij: vechtstand, slaan 0-2, blok, geraakt, neer, juich | tegenstander zij | 192 / 288 |
| Menu, zijbalk, dossier | buste 64 px als plaatje | | |
| Ranglijst, familie, krant, berichten | portret 24 of 48 als plaatje | | |
| Kast, winkel, profiel | heel (`<img>`), miniaturen `plek:` als plaatje | | |
| Pixelstad | `bouw3d` LOD0/1/2; HUD en gesprekken portret `pixel:true` | voorbijgangers: 40 unieke (telefoon 24) | |
| Verhaal | ongewijzigd (eigen kopie) | | |

Bladmaten per spel staan in advies 06 §3.6; alles samen per spel ≤ 16 MB (telefoon) en ≤ 32 MB (computer).

---

## 10. Tekenwerk en pakketten

Een tekening is één vorm in één aanzicht. Families met parameters maken dat lang niet elke tekening nieuw padwerk is.

| Onderdeel | Lancering | waarvan nieuw | Eerste update | Later |
|---|---|---|---|---|
| Lichaam (romp, hoofd, voeten, handen × voor, zij, achter) | 12 | 12 | | driekwart 4 |
| Gezicht (38 vooraan, 12 profiel, 6 stemmingen, 4 make-up, 12 kenmerken) | 72 | 50 | | |
| Kapsels × 3 plus textuurranden | 64 | 40 | 30 | driekwart 30 |
| Baarden × 2, hoofdbedekking × 3 | 42 | 42 | | |
| Kleding grote plekken × 3 | 186 | ±95 | 69 | driekwart 85 |
| Kleding kleine plekken × 2 | 46 | ±25 | 10 | |
| Uniformen (niet te koop) × 3 | 9 | 6 | | |
| Handen in close-up | 28 | 20 | | |
| Houdingen (3 generatoren, 22 sleutelhoudingen) | 25 | 25 | | ±15 |
| 3D-vormen (kleding, haar, hoofdbedekking) | 56 | 56 | ±15 | ±10 |
| **Samen** | **±540** | **±370** | **±125** | **±200** |

**Lancering**, helemaal af: alles uit hoofdstuk 1 tot 9, 20 kapsels, 184 stukken op 85 snitten, voor, zij en achter, alle
minigames met het eigen personage, 3D in de stad. **Eerste update**: 10 kapsels, 28 stukken op 28 snitten (veld `pakket: 2`),
haarverf, en wat er van de stemmingen nog ontbreekt. **Later**: driekwart-aanzicht, extra emotes en klushoudingen,
seizoensvarianten. Een snit die de referentietest niet haalt, schuift naar de update; de lancering wacht er niet op.

---

## Raakvlakken

- **Ontwerp 01**: levert de plafonds en `I(r)`; ik lever `Persoon.fx()` (ook op de server) met de splitsing van kans en hitte
  tussen stukken en uitstraling, binnen de getallen van 01. Nodig van 01: een term `achtergrond 0..4` per klussoort in §6.2,
  outfitplaatsen 2 / 4 / 6 in §13, de wisselregel van §6.8 hierboven in §5, en de achtergrondwissel van §7.
- **Ontwerp 02**: `Persoon.schoon` en `fx` op de server, momentopname bij klusstart, `/api/profiel`, `/api/straatnaam` met
  unieke index op de sleutel, etalagerooster op de server.
- **Ontwerp 03 (interface)**: "Wie ben jij?", chips, totaalpaneel, uitstralingsbadge in het klusvenster, lege kast, sloten.
- **Ontwerp 04 en E**: `PERSOON.SKELET`, botlijst, LOD-grenzen en budgetten, textuur- en maskerplan, `SNIT3D`, regel 2 van de
  stijlgids (half vast licht op mensen en auto's), botsstraal 0,25 m, eerste persoon op 1,68 m.
- **Ontwerp 05 (stad)**: winkels, kapper, kliniek, tatoeëerder als plekken; stadkoffers geven alleen uiterlijk met een bestaand
  effectprofiel; uitstraling per gebouw.
- **Minigame-raamwerk**: `MG.plan` met `persoon.jij/npc/omstanders`, sprites in de uitlegfase, `MG.stats.persoon` voor de test.
- **Ontwerp 08**: teksten van de maker, de achtergrondkaarten en de kast; scheldwoordenlijst voor straatnamen.
- **Lidmaatschap**: alleen outfitplaatsen, outfit kiezen in het klusvenster (HR), Atelier Lupo (uiterlijk); nooit effect.

## Bouwvolgorde

1. **Model en catalogus**: `persoon-model.js` (skelet, paletten, schoon, spec, sleutel), `persoon-catalogus.js` uit
   `catalogus.json`, `fx`; `scripts/test-persoon.js` en `node catalogus.js` in `npm test`.
2. **Tekenlijst vooraan**: `persoon-lijst.js`, `persoon-svg.js`, `persoon-canvas.js`; lichaam, gezicht (`geo`), 20 kapsels,
   baarden, hoofdbedekking, snitfamilies voor de 85 snitten; z-tabel; `lod`.
3. **Zij en achter, houdingen**: hoektabellen, `buis()` met normalen, generatoren lopen, rennen, sluipen, sleutelhoudingen.
4. **Portret en lijsten**: `Persoon.portret`, cache (geheugen en IndexedDB), silhouet als plaatshouder.
5. **Maker**: `persoon-maker.js`, "Wie ben jij?", tabs, straatnaam, kapper, kliniek, tatoeëerder; `css/persoon.css`.
6. **Kast en winkels**: `pages/kast.js`, `pages/winkel.js`, `toon`, rooster, verzameling, outfits.
7. **Sprites en minigames**: `persoon-sprite.js` en het raamwerk (`mg-core.js`); elke minigame uit §9 omzetten; oude tekencode weg.
8. **3D**: `persoon-textuur.js` (worker), `persoon-3d.js` met `SNIT3D`, samen met de stadbouwers.
9. **Eerste update**: pakket 2 uit de catalogus, 10 kapsels.

## Hoe we testen dat het af is

- `node catalogus.js` slaagt (alle controles van §8) en `scripts/test-persoon.js`: 24 vaste personen × elk stuk tekenen zonder
  fout in voor, zij en achter; `schoon` maakt van rommel een geldig persoon; elke snit heeft een `SNIT3D`-regel met `terug`.
- Referentiebeelden: 24 vaste personen in heel, buste, zij, achter en portret 48 px; verschil ≤ 1% pixels; de eigenaar keurt de
  referentie één keer. Per snit: 2 figuren × 4 bouw × 3 kanten, knopen onder het budget, geen dubbele ids.
- Gezichten: 24 portretten op 48 px in grijswaarden; drie mensen die het spel niet kennen zeggen bij 10 paren "zelfde of andere
  persoon" met ≥ 90% goed. Per huidtint een beeld op de kaartachtergrond en op de portrettegel: randlicht zichtbaar, geen
  bruinrode vlekken.
- Maker: tik ≤ 50 ms, pop ≤ 120 ms, INP ≤ 200 ms op een telefoon met 4× vertraging; 30 snelle tikken zonder lange taak boven
  100 ms. Nieuw account: hoofdknop werkt meteen; mediaan tijd tot de eerste klus ≤ 60 s.
- Minigames (advies 06 §3.10): elk spel met een persoon staat in `PERSOON_IN_SPEL`; testpersoon h12, platina, bovenlijf
  `#00ff7f`: ≥ 1% pixels in die kleur en ≥ 0,5% huid, 0 pixels in de oude vaste huidkleuren; na wisselen naar magenta een andere
  sleutel; tijdens spelen 0 aanroepen van `Persoon.svg` en `decode`, geen lange taak boven 50 ms; eigen bladen ≤ 150 ms CPU.
  In spelcode staan `flDrawRunner`, `jgMan`, `hitPerson`, `HIT_SKIN`, `dollSvg` en de oude huidkleuren niet meer.
- Lijsten: 20 portretten in de ranglijst zonder SVG in de DOM; ≤ 1.500 SVG-knopen per scherm.
- Stad: jij naast een sedan 1,80 tegen 1,45 m; LOD0 ≤ 2.000 driehoeken en 1 call plus schaduw; R1-R8 van advies 07; geen beeld
  boven 20 ms door een persoonswissel; herkenningstest 2D tegen 3D (5 testers, ≥ 90% goed).
- Effecten: een outfit gewisseld minder dan 60 s voor de klusstart telt niet; wisselen vlak voor het ophalen van de kas verandert
  het inkomen van dat uur niet; leden en gratis spelers met dezelfde kast krijgen dezelfde `fx`.

## Vragen voor de eigenaar

1. Mag een speler zijn figuur (m, v, n) later bij de kliniek wisselen? Voorstel: ja, tegen de kliniekprijs.
2. Wilt u de hoofddoek, de tulband en de kroeshaarmodellen één keer laten nalezen door mensen die ze zelf dragen, vóór de
   lancering?
3. Mogen we de merknamen vóór de lancering laten opzoeken in het register van BOIP en EUIPO (klasse 14, 18 en 25)?

## Bezwaar tegen de koers

Geen bezwaar. Eén kanttekening bij koers 2.4: de vier tekenaars worden er drie die één tekenlijst delen (SVG en canvas als twee
uitgangen, plus 3D), omdat SVG naar bitmap op een telefoon te traag is voor sprites (gemeten 191 ms per beeld).
