# Ontwerp 06: personage en kleding

Ontwerper: character-artist en systeemontwerper. Gebaseerd op `BRIEF.md`, `00-koers.md`, inventaris 05 (helemaal), 04
(waar het personage verschijnt) en de samenvattingen van 01, 02, 03, 06, 07 en 08. Gelezen code: `public/js/karakter.js`,
`public/js/pages/look.js`, `public/js/stad/stad-leeftijd.js`.

Bijlagen in `docs/revamp/ontwerp/proef-persoon/`:
- `persoon-proef.html`: eerste versie van de nieuwe 2D-tekenaar (SVG, gewone JavaScript, geen bibliotheken), 8 personages.
- `shots/01-overzicht.png`, `02-groot.png`, `03-kaart-*.png`, `04-vergelijking-nu-nieuw.png`: schermafbeeldingen (Playwright).
- `catalogus.js`: de kledingcatalogus als gegevens plus de balansberekening. `node catalogus.js` maakt `catalogus.json`
  (bron voor de bouwer) en `catalogus.md` (de tabellen in hoofdstuk 7 en 8 komen daaruit).

## 0. Kort

- Eén model `persoon` en één map `public/js/persoon/` met vier tekenaars die alleen dat model lezen: SVG (heel en buste),
  portret (gerasterde buste), canvas-sprites voor minigames en 3D voor de stad. De vijf huidige tekenaars en zes
  "wat draag je"-vertalers verdwijnen.
- Tekenstijl: 6,9 koppen hoog, mens 1,80 m. Elk vlak: basiskleur, warme of koele schaduwband, diepe schaduw waar stof knelt,
  koel randlicht rechts, zacht verloop, omtrek in een donkere tint van de eigen kleur. Stof via patronen (denim, krijtstreep,
  rib, gebreid, ruit, camouflage, slangenleer, quilt) en afwerking (mat, glans, fluweel, metaal).
- Karaktermaker in zes stappen met 3 figuren, 4 bouwvormen, 5 lengtes, 12 huidtinten, 24 kapsels, 9 baarden, kenmerken,
  bijnaam en 8 achtergronden met elk een voordeel en een nadeel.
- Kleding: 10 plekken, 5 zeldzaamheden, 9 stijlen met merk, 126 stukken met elk een bonus én een nadeel, 415 kleurvarianten.
  Acht effecten (die van ontwerp 01). Plafond per effect met halve opbrengst boven de helft. Geen slijtage.
- Elke minigame waarin je iemand ziet, toont jouw persoon via `Persoon.sprites` (tabel in hoofdstuk 9).

---

## 1. Het model `persoon`

### 1.1 Gegevensvorm

```js
S.persoon = {
  v: 1,                                   // versie van het model
  bijnaam: 'Spook',                        // 2-16 tekens, letters, cijfers, spatie, ' en -; filter op scheldwoorden
  lijf:    { figuur:'v', bouw:'smal', lengte:1, leeftijd:0, houding:'los' },
  huid:    'h06',
  gezicht: { vorm:'hart', kaak:'spits', neus:'smal', oren:'gewoon', ogenVorm:'amandel', oogKleur:'groen',
             wenkbrauw:'boog', mond:'vol', lip:'l2', uitstraling:'koel' },
  haar:    { kapsel:'paardenstaart', kleur:'zwart', tint:'geen', baard:'geen', baardKleur:'haar' },
  kenmerken: [ { soort:'piercing', plek:'oor' }, { soort:'tattoo', plek:'onderarm-l', motief:'zwaluw' } ],
  achtergrond: 'zakkenroller'
};
S.kast = {
  bezit: { skimask:{ v:[0,1] }, zcargo:{ v:[0] } },          // id → kleurvarianten die je hebt
  aan:   { hoofd:{ id:'zbeanie', v:0 }, bovenlijf:{ id:'col', v:3 }, broek:{ id:'zcargo', v:0 } },
  outfits: [ { naam:'Klus', aan:{ /* zelfde vorm */ } } ],   // snel wisselen: 1 gratis, 3 VIP, 6 High roller
  wissel: 0                                                  // tijdstip laatste wissel (zie 6.8)
};
S.achtergrondInfo = { sinds: 1765400000000, gewisseld: 0 };
```

`S.char`, `S.charDone`, `S.charStart`, `S.charAsk`, `S.fit` en de `localStorage`-sleutel `stad_skin` gaan weg (database
wordt gereset, koers 2.6). Klaar-vlag: `S.persoon.v` bestaat.

### 1.2 Geldige waarden en standaard (vet)

| Veld | Waarden |
|---|---|
| lijf.figuur | **m**, v, n (neutraal: gemiddelde van m en v). Bepaalt alleen basismaten en welke kapsels vooraan staan. |
| lijf.bouw | smal, **gemiddeld**, stevig, breed |
| lijf.lengte | 0..4 = 1,71 / 1,76 / **1,80** / 1,85 / 1,89 m (v: 0,93 × die waarde) |
| lijf.leeftijd | 0 twintiger, **1** dertiger, 2 veertiger, 3 vijftiger (rimpels in drie stappen, zoals het verhaalpoppetje) |
| lijf.houding | **recht**, los (hangende schouders, gewicht op één been), breed (borst vooruit, armen iets uit) |
| huid | h01..h12 (zie 3.4), **h05** |
| gezicht.vorm | **ovaal**, rond, hoekig, smal, hart |
| gezicht.kaak | smal, **gewoon**, breed |
| gezicht.neus | **recht**, breed, smal, haak, stomp |
| gezicht.oren | klein, **gewoon**, groot |
| gezicht.ogenVorm | **amandel**, rond, smal, hangend |
| gezicht.oogKleur | **bruin**, donker, hazel, groen, blauw, lichtblauw, grijs, amber |
| gezicht.wenkbrauw | **recht**, boog, dik, dun, gebroken (litteken erdoor) |
| gezicht.mond | **gewoon**, breed, smal, vol, dun |
| gezicht.lip | **l0** (huideigen), l1..l5 (zacht roze, rozenhout, rood, bordeaux, bruin) |
| gezicht.uitstraling | **rustig**, vrolijk, koel, boos. Is de rustande; minigames zetten tijdelijk een stemming (bang, blij, boos, pijn). |
| haar.kapsel | 24: **kort**, zijscheiding, kuif, fade, buzz, kaal, kalend, krullen, afro, cornrows, dreads, twists, lang, bob, pony, paardenstaart, knot, manbun, vlechten, hanenkam, opgeschoren, golvend, krullen-lang, stekels |
| haar.kleur | zwart, **donkerbruin**, bruin, kastanje, lichtbruin, donkerblond, blond, platina, rood, koper, grijs, wit |
| haar.tint | **geen**, uitgroei (donkere wortels), punten (lichter), grijze slapen |
| haar.baard | **geen**, stoppels, snor, sik, ringbaard, kortebaard, baard, bakkebaarden, hoefijzer |
| haar.baardKleur | **haar** (zelfde als haar) of een van de 12 haarkleuren |
| kenmerken | max 6, elk `{soort, plek, motief?}`; één per soort+plek. Soorten: litteken (wenkbrauw, wang, lip, kin, hand), tattoo (nek, hand-l, hand-r, onderarm-l, onderarm-r, traan, borst), motief (zwaluw, roos, anker, klok, dobbelsteen, letters, kruis, ster, slang, geen-motief = tribal), sproeten, moedervlek (wang, kin, boven-lip), piercing (oor, oor-beide, neus, wenkbrauw), goudentand, bril (rond, rechthoek, dik), alleen zichtbaar als de plek gezicht leeg is. |
| achtergrond | straat, monteur, student, bokser, barman, zakkenroller, boekhouder, teler (zie 5.3) |

Waarom geen vrije kleuren: alles wat in SVG, canvas en 3D gaat, komt uit een vast palet. Dat is veilig (geen code in een
kleurveld), houdt de stijl samen en maakt de cachesleutel kort.

### 1.3 Controle, sleutel en publiek deel

- `Persoon.schoon(x)` → altijd een geldig `persoon`: onbekende of ontbrekende waarden worden standaard, `kenmerken` gefilterd.
  Wordt gebruikt bij laden, bij opslaan en op de server (zelfde bestand via `vm`, zoals nu met `data.js`).
- `Persoon.spec(persoon, aan, {situatie})` → het **tekenbestand**: alle kleuren opgelost (palet → hex, varianten → kleuren),
  elk kledingstuk als `{plek, snit, c, c2, c3, pat, mat, slijt}` (snit en varianten uit de catalogus), plus `sleutel`
  (korte hash, cache). `situatie`: `bajes` (oranje overall over alles behalve hoofdhaar), `klus` (capuchon op als je een hoodie
  draagt), `zwem`, `slaap`. Alle tekenaars lezen alleen een spec; niemand leest nog `S.kast` of de catalogus zelf.
- Server: `/api/profiel/:naam` geeft `{persoon, aan}` (ids en variantnummers, geen bezit). Ranglijst en familie krijgen
  alleen `sleutel` plus `persoon`; de browser tekent zelf.

---

## 2. Tekenaars en hun API

Map `public/js/persoon/`, voor klikspel en stad gebundeld (koers 2.2). Verhaal krijgt zijn eigen bevroren kopie (koers 2.1).

| Bestand | Inhoud |
|---|---|
| `persoon-model.js` | paletten, `schoon`, `std()`, `spec`, `sleutel`, `willekeurig(persoon, slotjes)` |
| `persoon-catalogus.js` | uit `catalogus.json`: stukken, stijlen, sets, achtergronden, `fx(aan, achtergrond)` met plafonds |
| `persoon-svg.js` | skelet, houdingen, lichaam, gezicht, haar, alle snitten (de proef is de basis) |
| `persoon-sprite.js` | rasteren van SVG naar spritebladen, cache |
| `persoon-3d.js` | stadspoppetje (alleen in `/stad`, laadt na three.js) |
| `persoon-maker.js` | de karaktermaker, kapper, kliniek, tatoeëerder |

### 2.1 SVG: heel lichaam en buste

```js
Persoon.svg(spec, {
  beeld: 'heel' | 'buste' | 'hoofd' | 'plek:<plek>',   // plek: uitsnede rond één stuk (winkelminiatuur)
  kant:  'voor' | 'driekwart' | 'zij' | 'achter',       // zij is links; rechts = gespiegeld
  pose:  'staan' | 'lopen:0..5' | 'rennen:0..5' | 'springen:0..1' | 'bukken' | 'sluipen:0..3' | 'zitten'
       | 'handen-omhoog' | 'klimmen:0..3' | 'slaan:0..2' | 'blok' | 'geraakt' | 'richten',
  stemming: 'rustig' | 'vrolijk' | 'koel' | 'boos' | 'bang' | 'pijn',
  lod: 'hoog' | 'midden' | 'laag',                      // laag: geen patronen, geen plooien, lijn 1,6 (voor ≤ 96 px)
  id: 'unieke-prefix'                                   // ids van clip-paden en patronen
}) → string
```

- `viewBox` heel `0 0 220 400` (1 eenheid = 5 mm, vloer y=386), buste `52 8 116 128`, hoofd `76 6 68 80`. Lengte schaalt de
  hele groep rond de voeten, zodat iemand van 1,71 m naast iemand van 1,89 m echt kleiner is.
- Houdingen zijn hoektabellen per gewricht (schouder, elleboog, heup, knie, nek) per frame; ledematen zijn buizen langs botten
  (`buis()` in de proef, uit te breiden met normalen voor schuine botten). Snitten volgen hetzelfde skelet, dus elke houding
  werkt voor alle kleding zonder extra tekenwerk.
- Cache: `Map(sleutel+opties → string)`, maximaal 60 items (menu en dossier hertekenen niet meer elke seconde, koers 2.2).

### 2.2 Portret

`Persoon.portret(spec, {maat: 24|48|96, stemming, pixel:false})` → `ImageBitmap` (of `<canvas>`). Het portret is de
gerasterde `hoofd`-uitsnede. `pixel:true` maakt de stadversie: eerst naar 48 px, dan met `imageSmoothingEnabled=false`
vergroot. Daarmee vervalt `KAR.face` en `K.portrait`: één bron, en het portret lijkt altijd op de pop.

### 2.3 Canvas-sprites voor minigames

```js
const blad = await Persoon.sprites(spec, { set: 'renner' | 'zij' | 'hand' | 'buste' | 'vecht' | 'bajes', hoogte: 96 });
// blad = { bitmap: ImageBitmap, frames: { 'rennen:0': {x,y,w,h,ax,ay}, ... }, sleutel }
// tekenen: ctx.drawImage(blad.bitmap, f.x, f.y, f.w, f.h, sx - f.ax*k, sy - f.ay*k, f.w*k, f.h*k)
```

| Set | Frames | Gebruikt door |
|---|---|---|
| renner | achter: rennen 0-5, springen 0-1, bukken, struikelen, staan | Rennen!, taakstraf, route (op de scooter: `zitten` achter) |
| zij | zij: staan, lopen 0-5, sluipen 0-3, bukken, wrikken 0-1, instappen, richten, handen-omhoog | carjacken, sluipen, huurmoord, bajes-wasserij |
| hand | voor-in-beeld: grijphand open/dicht, draaihand, tikvinger, met mouw van bovenlijf of jas, handschoen, horloge, ring | grijpen, kluis, slot, meekijken, alarm, contact maken, ritme |
| buste | voor: 6 stemmingen | overval, gesprek, bellen, verhoor, keuken |
| vecht | zij: staan, slaan 0-2, blok, geraakt, neer | knokken in de stad, bendegevecht |
| bajes | als zij, met situatie `bajes` | ontsnappen, bajeswerk |

- Bouwen: per frame `Persoon.svg(...)` → `Blob` → `createImageBitmap` op de hoofddraad, in een atlas van maximaal
  2048×2048 bij `hoogte × min(dpr,1,5)`. Gebeurt tijdens de uitleg van het minigame-raamwerk (fase "uitleg", vóór het
  aftellen), nooit tijdens het spel. Eis: ≤ 150 ms voor een set op een telefoon met 4× vertraging; haalt een set dat niet,
  dan alleen de frames die het spel als eerste nodig heeft en de rest in volgende frames van de uitleg.
- Cache in het geheugen per `sleutel+set+hoogte`, maximaal 3 bladen. Verandert je outfit, dan vervalt de sleutel vanzelf.
- Dit is de `MG.avatar` uit inventaris 04 §6b.5: het raamwerk roept `Persoon.sprites` aan, spellen tekenen alleen frames.

### 2.4 3D in de stad

`Persoon.bouw3d(spec, {lod: 0|1|2})` → `THREE.Group` met hetzelfde botten-net als nu (`root, legL/R, torso, armL/R, head,
hand`) zodat animatie en `stad-cut.js` blijven werken.

- **Maten (meter, na schaal, geen extra factor 1,18 meer)**: voet tot heup 0,90; romp 0,50 (schouders op 1,46); nek 0,07;
  hoofd 0,27 hoog en 0,21 breed (kruin 1,80, met kort haar ±1,83). Schouderbreedte 0,46 (gemiddeld m), armen tegen het
  lichaam, buitenkant ±0,27 m. Lengte schaalt het geheel met 0,95 tot 1,05; bouw schaalt romp en ledematen in x en z
  (smal 0,9, gemiddeld 1, stevig 1,1, breed 1,22). Eén constante `PERSOON.SCHAAL_3D` op één plek. Een sedan (1,54 m) komt
  daarmee tot de borst, een bestelbus (2,22 m) is ruim hoger: punt 14 van de eigenaar.
- **Opbouw**: de voxelbouwer van het verhaal (`Vox` in `stad-leeftijd.js:224-233`) wordt de basis: alle blokjes per lichaamsdeel
  in één buffer met vertexkleuren, ingeschilderde schaduw (dezelfde twee tinten en randlicht als 2D, als kleur per vlak).
  Elke snit uit de catalogus heeft een 3D-vertaling in `SNIT3D` (tabel: `snit → functie(V, stuk)`), zoals `romp()` en `been()`
  in het verhaal al doen. Varianten en patronen worden in 3D een tweede kleur op vaste vlakken (krijtstreep als dunne lijnen,
  camouflage als drie vlekblokken), niet als textuur.
- **LOD** (sluit aan op het tekenbudget van ontwerp 04): lod 0 tot 12 m, volledig (±1.200 blokjes, 3 draw calls: lijf, glans,
  ogen); lod 1 tot 40 m, ±150 blokjes, 1 draw call; lod 2 verder, gedeelde instanced voetganger met jouw drie hoofdkleuren.
  Bouwen gebeurt alleen bij een nieuwe `sleutel` (niet elke 2 seconden zoals `ensure()` nu).
- Gezicht in 3D: ogen met wit, iris en glans, wenkbrauw, mond in zes standen, baard, kenmerken als kleurblokjes (litteken,
  tattoo op onderarm als blokje van 2×3 in de tattookleur).

---

## 3. Tekenstijl

### 3.1 Verhoudingen

Volwassene 1,80 m = 360 eenheden. Hoofd 52 hoog (6,9 koppen), 33,6 breed. Ogen op halve hoofdhoogte. Nek 7 (half) bij
gemiddeld m. Schouders (half) m 38,5 / 40,5 / 43,5 / 46,5, v 34 / 36 / 39 / 42,5. Taille m 25,5..37, v 21,5..33,5. Heup m
27,5..37, v 31..40,5. Kruis op y=229 (47% van de lengte), knie 298, enkel 368. Armen tot halverwege de dij, elleboog ter hoogte
van de taille. Figuur v: smallere schouders, bredere heupen, borstlijn in de stof, wimpers, kleiner hoofd (31,6 breed).
Dit staat als getallen in `skelet()` van de proef. Pop en stadspoppetje hebben dezelfde verhoudingen (2D 6,9, 3D 6,7 koppen).

### 3.2 Licht, lijn en schaduw

- Hoofdlicht van linksboven, warm. Randlicht van rechts, koel (avondstad). Grondschaduw: ellips op 35%.
- `vorm(pad, kleur, opties)` (proef, `Ctx.vorm`): één pad wordt vijf lagen binnen zijn eigen knippad: randlichtkleur
  (onderste laag) → schaduwtint 1,3 naar links → basiskleur 4,5 naar links en 2,5 omhoog. Wat overblijft is een schaduwband
  rechtsonder met een smalle lichtrand erlangs. Daarna patroon, materiaal, een verloop over het hele vlak (licht linksboven
  10%, donker rechtsonder 18%) en details. Omtrek: 1,15 breed, in `mix(kleur × 0,34, bijna zwart, 0,5)`, nooit puur zwart.
- Tweede tint (diep): handmatig per snit waar stof knelt: oksels, onder de kraag, onder de kin, kruis, binnenkant mouw.
- Tinten (functie `tonen`): huid warm (schaduw naar `#7d2f27`, diep naar `#4a1418`, randlicht naar `#ffe2c8`), stof koel
  (schaduw naar `#1c2440`, randlicht naar `#bcd4ff`). Zo krijgt een zwart pak nog vorm en een donkere huid een warme glans.
- Lijndikte schaalt niet mee in `lod:laag`: daar 1,6 en geen plooien, zodat een figuur van 64 px leesbaar blijft.

### 3.3 Stof en materiaal

| Afwerking | Hoe | Voorbeelden |
|---|---|---|
| mat | alleen de standaardlagen | katoen, wol, fleece |
| glans | smalle witte band op 20% van links (verloop `gg`), harder randlicht | leer, lak, satijn, zijde |
| fluweel | verloop licht → donker → lichte rand (`gf`) | fluwelen colbert, velours |
| metaal | diagonaal verloop met twee lichtpunten (`gm`) | goud, zilver, horloge, gesp |

Patronen (userSpace, één keer per tekening en kleur): denim (fijne diagonaal), krijtstreep, rib, gebreid (visgraat),
ruit, camouflage, slangenleer, quilt. Plooien: vaste paden per snit bij elleboog, taille, knie en dij.

### 3.4 Paletten

- **Huid** (12): h01 `#f7dcc6`, h02 `#efc8a6`, h03 `#e6b68c`, h04 `#d8a87c`, h05 `#c89366`, h06 `#b48157`, h07 `#9c6a45`,
  h08 `#87583a`, h09 `#704631`, h10 `#5b3727`, h11 `#46291d`, h12 `#331e16`. Gelijkmatig in helderheid, ondertoon wisselt
  warm en olijf.
- **Haar** (12): zwart `#1a161b`, donkerbruin `#30221a`, bruin `#563924`, kastanje `#6e3a22`, lichtbruin `#8b613b`, donkerblond
  `#a9824f`, blond `#d3b06c`, platina `#e8dab4`, rood `#a4461f`, koper `#c4652b`, grijs `#8f8c88`, wit `#e3dfd7`.
- **Ogen** (8) zoals in de proef (`OOG`).
- **Stof**: 32 vaste kleuren in vier families (neutraal 10, aarde 8, koel 7, fel 7), elk met naam ("antraciet", "kameel",
  "flessengroen", "signaaloranje"). Varianten kiezen alleen hieruit. Metalen: goud `#e2b53c`, rosé `#d9927a`, zilver `#d9dde3`,
  staal `#9aa1ab`, zwart `#1b1c20`.

### 3.5 Kleding in lagen

Tekenvolgorde (voorkant): achter (capuchon, haar achter, hoedrand) → benen (huid) → romp (huid) → schoenen → broek → schoenen
die over de broek vallen (kisten met ingestopte broek) → armen (huid, tattoos) → bovenlijf → das → ketting (als er geen jas is)
→ mouwen bovenlijf → ketting (als er een jas is: in de V) → jas → mouwen jas → sjaal → handen of handschoenen → pols → ring →
hoofd (nek, oren, gezicht, kenmerken, baard) → hoge kraag (col) → gezicht-plek (bril, masker) → haar voor → hoofddeksel.

Regels per snit: `ingestopt` (bovenlijf onder de broekband), `inKist` (broek in de laars), `bedekt` (welke plekken een stuk
verbergt: een overall bedekt bovenlijf en broek, een skimasker het haar voor en het gezicht), `jasOpen` (V toont bovenlijf).
De jas kent alleen het skelet en `dicht/open`; daardoor past elke jas over elk bovenlijf.

### 3.6 Varianten zonder handwerk

Een stuk = één **snit** (vorm, ±35 stuks in totaal: tee, hemd, polo, overhemd, blouse, col, hoodie, tracktop, tacshirt, vest;
jack, bomber, leer, colbert, trench, bodywarmer, tacvest, bontjas, overall; jeans, skinny, pantalon, cargo, jogging, kort;
sneaker, net, kist, hak, slipper; pet, beanie, bucket, gleufhoed, baret, helm, skimasker, bontmuts; bril, zonnebril,
sportbril, mondkap, nekwarmer, grill; ketting, das, vlinderdas, sjaal; horloge, band; handschoen, wraps; ring) plus per
variant `{c, c2, c3, pat, mat}`. Slijtage (`slijt:1`) is alleen een uiterlijk: lichtere vlekken op knie, dij en elleboog.
126 stukken met samen 415 kleurvarianten kosten dus 35 tekeningen, niet 415.

---

## 4. Proef (bijlage B)

`proef-persoon/persoon-proef.html` tekent 8 personages als heel lichaam en buste: m/v, smal tot breed, lengte 0 tot 4,
leeftijd 0 tot 3, huid h01 tot h12, 11 kapsels (kort, zijscheiding, fade, buzz, kaal, krullen, afro, bob, lang,
paardenstaart, knot, cornrows), 6 baarden, kenmerken (sproeten, litteken, tattoo nek en onderarm, piercings) en 9 stijlen
(maatpak met krijtstreep, dievenpak, atleet, patser met leren jack en ketting, trenchcoat, werkkleding met reflectie,
fluwelen colbert, bomber met col). Vergelijking met de huidige pop: `shots/04-vergelijking-nu-nieuw.png`. Wat nog
ontbreekt om er de echte tekenaar van te maken: kant zij/achter/driekwart, houdingen met schuine botten, de overige 13
kapsels en ±18 snitten, `lod:laag`.

---

## 5. De karaktermaker

### 5.1 Opbouw

Eén venster. Links een groot voorbeeld (heel of buste, wissel boven het voorbeeld; knoppen voor / zij / achter; in de stad
en op verzoek ook 3D, three.js wordt dan pas geladen). Rechts de stappen met een balk "1 Lichaam · 2 Gezicht · 3 Haar ·
4 Kenmerken · 5 Wie ben je · 6 Klaar". Elke stap heeft "Willekeurig" (dobbelsteen) met een slotje per groep, en er is
"Ongedaan maken" (20 stappen terug). Op de telefoon staat het voorbeeld bovenaan (40% hoogte) en scrollen de keuzes eronder.
Miniaturen bij gezicht, haar en baard zijn jouw eigen gezicht met die keuze (`Persoon.svg(..., {beeld:'hoofd', lod:'midden'})`).

| Stap | Groepen (aantal) |
|---|---|
| 1 Lichaam | figuur (3), bouw (4), lengte (5), leeftijd (4), huid (12), houding (3) |
| 2 Gezicht | vorm (5), kaak (3), neus (5), oren (3), ogen vorm (4) en kleur (8), wenkbrauwen (5), mond (5), lipkleur (6), uitstraling (4) |
| 3 Haar | kapsel (24, die van je figuur eerst), kleur (12), tint (4), baard (9), baardkleur (13) |
| 4 Kenmerken | littekens, tattoos (plek + motief), sproeten, moedervlek, piercings, gouden tand, bril. Zonder bonus. |
| 5 Wie ben je | bijnaam, achtergrond (8 kaarten, 5.3), startoutfit (2 kleurvarianten van de set bij je achtergrond) |
| 6 Klaar | portret, buste, heel lichaam, 3D-knop, je voordeel en nadeel, "Terug naar stap" per groep, Opslaan |

Stem: niet opgenomen. Het spel heeft geen ingesproken tekst en een "stem" zou alleen een kreun bij een emote zijn; dat weegt
niet op tegen een extra keuze. Houding wel: die zie je in elke stilstaande pop en in de stad.

Wanneer: nieuw account meteen, vóór de rondleiding, zonder sluitknop. Er zijn geen bestaande spelers meer (reset), dus de
"Later"-logica met zijn fout (inventaris 05 §5.1.1) vervalt.

### 5.2 Willekeurig

Kiest per groep met gewichten die er echt uitzien: baard 45% geen; grijs en wit haar alleen bij leeftijd 2-3 (of 5%);
kapsels passend bij figuur 70%; kenmerken 0 tot 2. Lipkleur l0 bij figuur m in 85%. Vastgezette groepen blijven staan.

### 5.3 Achtergronden

Elke achtergrond geeft een klein voordeel en een klein nadeel (netto 1,8 tot 3 punten, een kwart van een Episch stuk), telt
mee onder hetzelfde plafond als kleding en bepaalt de startoutfit (vier stukken tot rang 4, gratis, eenmalig).

| Achtergrond | Spelerstekst | Voordeel | Nadeel | Startoutfit |
|---|---|---|---|---|
| straat | Straatkind uit de Bijlmer. Je kent elke steeg. | +6% vluchten, +4% energie | −3% inkomen | Kade 13 cap, hemd, joggingbroek, Zwaluw Tag |
| monteur | Monteur uit Rotterdam-Zuid. Je hoort aan een motor wat hij waard is. | +4% buit, −2% wachttijd | −4% XP | werkshirt, werkbroek, werkschoenen, werkhandschoenen |
| student | Rechtenstudent uit Utrecht. Je leest elk contract twee keer. | +6% XP | −3% buit | polo, chino, canvas sneakers, leesbril |
| bokser | Ex-bokser uit de Pijp. Je staat altijd weer op. | +6% energie, +2% buit | +4% wachttijd | hemd, korte sportbroek, bokswraps, Zwaluw Tag |
| barman | Barman in een nachtclub. Iedereen kent je, je kent iedereen. | −5% wachttijd, +2% inkomen | −5% energie | effen T-shirt, spijkerbroek, canvas sneakers, siliconen ring |
| zakkenroller | Zakkenroller van de Dam. Niemand ziet je komen. | +1 kans, −3% hitte | −2% buit | gebreide muts, effen T-shirt, spijkerbroek, canvas sneakers |
| boekhouder | Boekhouder bij een havenbedrijf. Je weet waar het geld zit. | +5% inkomen | −6% vluchten | overhemd (Gewoon-variant), chino, instappers (Gewoon-variant) |
| teler | Teler uit het Westland. Lange dagen, niemand let op je. | +5% energie, −3% hitte | +3% wachttijd | bucket, werkshirt, werkbroek, werkschoenen |

Achtergrond wisselen: één keer gratis in de eerste 7 dagen, daarna € 2.500 × (1 + rang) en minstens 14 dagen tussen twee
wissels. Achtergrond is een keuze voor het spel, niet voor het uiterlijk; daarom duur en traag.

### 5.4 Later aanpassen

| Waar | Wat | Prijs rang 0-4 / 5-9 / 10-14 / 15-19 |
|---|---|---|
| Kapper (klikspel: Uiterlijk; stad: kapsalon in elk stadsdeel) | kapsel, haarkleur, tint, baard, baardkleur | € 60 / € 400 / € 2.500 / € 12.000 per bezoek (alles in één keer) |
| Tatoeëerder (stad: Rotterdam; klikspel via Uiterlijk) | tattoo zetten of laten weghalen, piercing | € 150 / € 900 / € 5.000 / € 25.000 per stuk |
| Kliniek (stad: Amsterdam-Zuid; klikspel via Uiterlijk) | gezicht (alle groepen uit stap 2), litteken weg of erbij, gouden tand, figuur, bouw | € 500 / € 4.000 / € 25.000 / € 120.000 |
| Gratis | uitstraling, bril-kenmerk, houding, bijnaam (1× per 30 dagen) | |
| Nooit | lengte en leeftijd (leeftijd gaat in de stad wel vanzelf mee als ontwerp 04 dat wil, zoals in het verhaal) | |

In de eerste 24 uur na het maken is alles gratis aan te passen. Prijzen zijn een geldafvoer die meegroeit (koers 3.3) en zijn
bewust klein naast kleding; de eigenaar kan ze in één tabel (`PERSOON_PRIJS`) bijstellen.

---

## 6. Het kledingsysteem

### 6.1 Plekken (10)

hoofd · gezicht · nek · bovenlijf · jas · handen · pols · ring · broek · schoenen. Gelukspullen (dobbelsteen, geldklem) blijven
een aparte "gebruik"-plek buiten de kast en buiten dit ontwerp (casino en economie, ontwerp 02/03). Nieuw ten opzichte van nu:
gezicht (bril en pet samen), jas (laag over het bovenlijf), handen (handschoenen niet meer op pols).

### 6.2 Effecten (8, die van ontwerp 01)

| Sleutel | Betekenis | Gewicht (punten per eenheid) | Plafond outfit+achtergrond |
|---|---|---|---|
| kans | procentpunt slaagkans van klussen | 2,0 | +4 |
| buit | % meer buit | 1,0 | +12% |
| ink | % meer inkomen uit zaken | 1,0 | +12% |
| xp | % meer XP | 0,8 | +10% |
| en | % snellere energie | 0,6 | +15% |
| cd | % kortere wachttijd | 0,8 | −10% |
| vl | % makkelijker vluchten (rennen, plankgas) | 0,5 | +20% |
| heat | % minder hitte erbij | 0,6 | −15% |

Weg: borg, ontsnappen, autowaarde en herkend. Herkend is opgegaan in hitte (het was al "iets minder hitte"), de andere drie
waren te smal om een outfit om te kiezen en maakten de chips onleesbaar. Minder effecten maakt elke keuze duidelijker.

**Plafond met halve opbrengst**: `effectief = teken × min(plafond, a ≤ p/2 ? a : p/2 + (a − p/2)/2)` met `a` = ruwe som
(stukken + set + achtergrond) en `p` = plafond. Tot de helft telt alles, daarboven de helft, nooit meer dan het plafond.
Nadelen gaan door dezelfde functie, dus ook een nadeel is nooit erger dan één plafond. Functie: `Persoon.fx(aan, achtergrond)`
→ `{ruw, eff, zone}` (zone per effect: `vol` / `half` / `max`, voor de interface).

### 6.3 Zeldzaamheid

| | Netto waarde | Bruto (≈ netto/0,62) | Waar | Kleur (zelfde als wapenskins) |
|---|---|---|---|---|
| Gewoon | 2 | 3,2 | markt | grijs |
| Ongewoon | 3,5 | 5,6 | markt, Kalverstraat | groen |
| Zeldzaam | 5 | 8 | Kalverstraat, P.C. Hooftstraat, stadwinkels | blauw |
| Episch | 6,5 | 10,5 | P.C. Hooftstraat, stadwinkels | paars |
| Legendarisch | 8 | 12,9 | alleen beloning: prestaties, familie-eindklus, seizoen, stadmissies van High roller | goud |

Elk stuk: bonus ≈ 62% van de bruto waarde en een nadeel ≈ 38%. Netto ligt binnen ±0,9 van de band (zie de kolom Netto).
Geen loten of kisten voor kleding met bonus. Prijs = basis × 1,38^rang (basis 120 / 300 / 800 / 2.000), afgerond.
Kopen boven je rang kan niet (anders dan nu): de rang is de rem, de prijs het tempo.

### 6.4 Stijlen, merken en sets

| Stijl | Merk(en) | Hoofdeffecten | Themanadeel | 3 stukken | 5 stukken |
|---|---|---|---|---|---|
| Grijze muis | Stille Willem | hitte, kans | buit | −4% hitte, −2% buit | −8% hitte, +1 kans, −4% buit |
| Atleet | Kwiek, Zwaluw | vluchten, energie | inkomen | +6% vluchten, −2% inkomen | +10% vluchten, +4% energie, −4% inkomen |
| Patser | Casa Bruno, Asfalt, Dukaat | buit, inkomen | hitte | +2% buit, +4% hitte | +4% buit, +3% inkomen, +8% hitte |
| Zakenman | Maison Lupo, Tijdgenoot | inkomen, XP | vluchten | +2% inkomen, −6% vluchten | +4% inkomen, +3% XP, −10% vluchten |
| Tactisch | IJzerkop | kans, vluchten | energie | +1 kans, −4% energie | +1 kans, +6% vluchten, −8% energie |
| Nachtvlinder | Fluweel & Zn | wachttijd, XP | energie | −2% wachttijd, −4% energie | −4% wachttijd, +3% XP, −8% energie |
| Dievenpak | Nachtwacht | kans, hitte | XP | −3% hitte, −3% XP | +1 kans, −5% hitte, −5% XP |
| Straatvechter | Kade 13 | energie, buit | hitte | +4% energie, +3% hitte | +6% energie, +2% buit, +6% hitte |
| Werkvolk | Grachtwerk | wachttijd, buit | vluchten | −2% wachttijd, −4% vluchten | −3% wachttijd, +2% buit, −8% vluchten |

Alle merknamen zijn verzonnen (de negen van nu blijven, Stille Willem, Dukaat, Tijdgenoot, IJzerkop en Fluweel & Zn zijn
nieuw). Een set telt over alle 10 plekken; bij 5 vervangt de 5-bonus de 3-bonus. Een set geeft altijd ook het themanadeel:
wie helemaal Patser gaat, wordt opgemerkt.

### 6.5 Winkels

| Winkel | Waar | Rang | Aanbod |
|---|---|---|---|
| Albert Cuypmarkt | klikspel en stad (Amsterdam) | 0-7 | Gewoon, Ongewoon; Grijze muis, Atleet, Straatvechter, Werkvolk |
| Kalverstraat | klikspel en stad (Amsterdam) | 4-13 | Ongewoon, Zeldzaam; alle stijlen behalve Tactisch |
| P.C. Hooftstraat | klikspel en stad (Amsterdam-Zuid) | 9-19 | Zeldzaam, Episch; Zakenman, Patser, Nachtvlinder |
| Zwarte markt | alleen stad (Rotterdam, haven, 's nachts) | 3-19 | Dievenpak en Tactisch, Ongewoon tot Episch |
| Grachtwerk werkwinkel | alleen stad (Utrecht, bedrijventerrein) | 0-12 | Werkvolk |
| Atelier Lupo | alleen stad (Utrecht, binnenstad), High roller | 12-19 | Zakenman en Nachtvlinder Episch, plus 40 kleurvarianten die alleen hier te koop zijn |

Stadwinkels verkopen geen sterkere stukken, wel meer kleurvarianten en de stijlen Dievenpak/Tactisch/Werkvolk eerder of
op één plek (punt 16 van de eigenaar, zonder dat gratis spelers zwakker zijn). Kleurvarianten van een stuk dat je hebt kosten
10% van de prijs; de bonus verandert niet. Verkopen kan: 25% terug (geldafvoer, geen winst).

### 6.6 Slijtage: nee

Kleding slijt niet en hoeft niet gerepareerd. Reden: slijtage is onderhoud zonder keuze (je repareert altijd) en straft
juist wie veel speelt. De geldafvoer zit al in de prijs die met de rang meegroeit, in de kleurvarianten en bij kapper en
kliniek. "Gedragen" bestaat alleen als uiterlijk (`slijt`-variant, gratis te kiezen bij spijkerstof, leer en werkkleding).

### 6.7 Interface

- **Chips** per stuk: plus groen met ▲, min rood met ▼, altijd plus eerst, icoon per effect (de huidige `FIT_IC` blijft),
  tekst in de vorm "+4% buit", "−3% wachttijd", "+1 kans". Een nadeel van wachttijd of hitte heet "+3% wachttijd" in rood.
- **Paspop**: in de winkel en de kast trekt een tik het stuk aan op jouw pop (`Persoon.svg` met dat stuk), met eronder een
  verschilregel: "buit +2 → +6%, hitte +4 → +12%". Gaat iets over de helft van het plafond, dan staat er "half"; op het
  plafond "max" (zoals nu bij herkend).
- **Totaalpaneel** in de kast: per effect een balk van −plafond tot +plafond met een streep op de helft en het plafond, plus
  de bronnen bij aantikken (stukken, set, achtergrond).
- **Setteller**: "Patser 3/5: +2% buit, +4% hitte. Nog 2 voor +4% buit, +3% inkomen, +8% hitte."
- **Zeldzaamheid** als gekleurde rand en naam, nooit alleen met kleur (ook tekst, voor kleurenblinden).
- Miniaturen in de winkel: `beeld:'plek:<plek>'` van jouw persoon met dat stuk, niet een kale etalagepop.

### 6.8 Outfits wisselen

Een outfit is een opgeslagen `aan`. Gratis 1, VIP 3, High roller 6 plaatsen (gemak, geen kracht, koers 3.5). Wisselen kost
niets, maar na een wissel duurt het 5 minuten voor je weer kunt wisselen (`S.kast.wissel`), zodat je niet vlak voor elke klus
een andere outfit aantrekt en erna de inkomen-outfit. Tijdens een klus of minigame kun je niet wisselen.

---

## 7. Catalogus (126 stukken)

Bron: `proef-persoon/catalogus.json`. Rang = index 0-19 in de nieuwe rangen (0 Rookie, 19 Peetvader). Bonus en nadeel na
afronding; Netto in punten (gewichten 6.2). De snit en het aantal kleurvarianten per stuk staan in de json.

| # | Plek | Stuk | Stijl | Zeldz. | Rang | Prijs | Bonus | Nadeel | Netto |
|---|---|---|---|---|---|---|---|---|---|
| 1 | hoofd | Zwarte pet, klep laag | Grijze muis | Gewoon | 0 | € 100 | −3% hitte, +1 kans | −1% buit | 2.8 |
| 2 | hoofd | Gebreide muts | Grijze muis | Gewoon | 1 | € 150 | +1 kans, −2% hitte | −1% buit | 2.2 |
| 3 | hoofd | Kade 13 cap | Straatvechter | Gewoon | 0 | € 100 | +3% energie, +2% buit | +2% hitte | 2.6 |
| 4 | hoofd | Zwaluw zweetband | Atleet | Gewoon | 1 | € 150 | +3% energie, +3% vluchten | −1% inkomen | 2.3 |
| 5 | hoofd | Nachtwacht beanie | Dievenpak | Ongewoon | 3 | € 800 | +1 kans, −5% hitte | −3% XP | 2.6 |
| 6 | hoofd | Vissershoedje | Werkvolk | Ongewoon | 4 | € 1.000 | +3% buit, −3% wachttijd | −4% vluchten | 3.4 |
| 7 | hoofd | Motorhelm met donker vizier | Atleet | Zeldzaam | 7 | € 7.500 | +10% vluchten, +5% energie | −3% inkomen | 5 |
| 8 | hoofd | Skimasker | Dievenpak | Zeldzaam | 8 | € 10.000 | −7% hitte, +2 kans | −4% XP | 5 |
| 9 | hoofd | IJzerkop pet met nachtkijker | Tactisch | Zeldzaam | 10 | € 20.000 | +2 kans, +6% vluchten | −5% energie | 4 |
| 10 | hoofd | Snapback met gouden logo | Patser | Ongewoon | 3 | € 800 | +3% inkomen, +3% buit | +4% hitte | 3.6 |
| 11 | hoofd | Fluwelen baret | Nachtvlinder | Zeldzaam | 9 | € 15.000 | −6% wachttijd, +4% XP | −5% energie | 5 |
| 12 | hoofd | Borsalino | Zakenman | Episch | 12 | € 95.000 | +8% XP, +4% inkomen | −8% vluchten | 6.4 |
| 13 | hoofd | Bontmuts | Patser | Episch | 14 | € 200.000 | +6% buit, +5% inkomen | +7% hitte | 6.8 |
| 14 | hoofd | Gleufhoed van Maison Lupo | Zakenman | Legendarisch | 17 | beloning | +10% XP, +5% inkomen | −10% vluchten | 8 |
| 15 | gezicht | Leesbril met dun montuur | Zakenman | Gewoon | 1 | € 150 | +2% inkomen, +2% XP | −2% vluchten | 2.6 |
| 16 | gezicht | Zwart mondkapje | Grijze muis | Gewoon | 0 | € 100 | +1 kans, −2% hitte | −1% buit | 2.2 |
| 17 | gezicht | Kwiek sportbril | Atleet | Ongewoon | 4 | € 1.000 | +7% vluchten, +4% energie | −2% inkomen | 3.9 |
| 18 | gezicht | Pilotenzonnebril | Patser | Ongewoon | 5 | € 1.500 | +3% inkomen, +3% buit | +4% hitte | 3.6 |
| 19 | gezicht | Nachtwacht nekwarmer | Dievenpak | Ongewoon | 5 | € 1.500 | +1 kans, −5% hitte | −3% XP | 2.6 |
| 20 | gezicht | Gouden grill | Patser | Zeldzaam | 9 | € 15.000 | +4% inkomen, +4% buit | +5% hitte | 5 |
| 21 | gezicht | Ronde clubbril | Nachtvlinder | Zeldzaam | 8 | € 10.000 | −6% wachttijd, +4% XP | −5% energie | 5 |
| 22 | gezicht | Grachtwerk veiligheidsbril | Werkvolk | Gewoon | 2 | € 250 | +2% buit, −2% wachttijd | −2% vluchten | 2.6 |
| 23 | gezicht | IJzerkop schietbril | Tactisch | Episch | 13 | € 150.000 | +3 kans, +8% vluchten | −7% energie | 5.8 |
| 24 | gezicht | Diamanten grill | Patser | Legendarisch | 18 | beloning | +7% inkomen, +6% buit | +8% hitte | 8.2 |
| 25 | nek | Klein kruisje van je oma | Grijze muis | Gewoon | 0 | € 100 | −3% hitte, +1 kans | −1% buit | 2.8 |
| 26 | nek | Bandana | Straatvechter | Gewoon | 1 | € 150 | +2% buit, +3% energie | +2% hitte | 2.6 |
| 27 | nek | Zilveren schakelketting | Patser | Gewoon | 2 | € 250 | +2% buit, +1% inkomen | +2% hitte | 1.8 |
| 28 | nek | Zijden das | Zakenman | Ongewoon | 4 | € 1.000 | +4% XP, +2% inkomen | −4% vluchten | 3.2 |
| 29 | nek | Paracord-koord | Tactisch | Ongewoon | 5 | € 1.500 | +2 kans, +5% vluchten | −4% energie | 4.1 |
| 30 | nek | Hondenpenning | Straatvechter | Ongewoon | 4 | € 1.000 | +3% buit, +5% energie | +4% hitte | 3.6 |
| 31 | nek | Kasjmier sjaal | Zakenman | Zeldzaam | 9 | € 15.000 | +5% inkomen, +4% XP | −6% vluchten | 5.2 |
| 32 | nek | Vlinderdas van zijde | Nachtvlinder | Zeldzaam | 10 | € 20.000 | +6% XP, −4% wachttijd | −5% energie | 5 |
| 33 | nek | Gouden schakelketting | Patser | Zeldzaam | 8 | € 10.000 | +4% buit, +4% inkomen | +5% hitte | 5 |
| 34 | nek | Cubaanse schakel van Dukaat | Patser | Episch | 13 | € 150.000 | +6% inkomen, +5% buit | +7% hitte | 6.8 |
| 35 | nek | Medaillon met foto | Grijze muis | Episch | 12 | € 95.000 | −10% hitte, +2 kans | −4% buit | 6 |
| 36 | nek | Iced-out hanger | Patser | Legendarisch | 17 | beloning | +7% inkomen, +6% buit | +8% hitte | 8.2 |
| 37 | bovenlijf | Wit hemd | Straatvechter | Gewoon | 0 | € 100 | +3% energie, +2% buit | +2% hitte | 2.6 |
| 38 | bovenlijf | Effen T-shirt | Grijze muis | Gewoon | 0 | € 100 | +1 kans, −2% hitte | −1% buit | 2.2 |
| 39 | bovenlijf | Voetbalshirt nummer 10 | Atleet | Gewoon | 1 | € 150 | +4% vluchten, +2% energie | −1% inkomen | 2.2 |
| 40 | bovenlijf | Grachtwerk werkshirt | Werkvolk | Gewoon | 1 | € 150 | +2% buit, −2% wachttijd | −2% vluchten | 2.6 |
| 41 | bovenlijf | Kade 13 hoodie | Straatvechter | Ongewoon | 2 | € 550 | +5% energie, +3% buit | +4% hitte | 3.6 |
| 42 | bovenlijf | Zwarte hoodie zonder logo | Dievenpak | Ongewoon | 3 | € 800 | −6% hitte, +1 kans | −3% XP | 3.2 |
| 43 | bovenlijf | Piqué polo | Zakenman | Ongewoon | 3 | € 800 | +3% inkomen, +3% XP | −4% vluchten | 3.4 |
| 44 | bovenlijf | Noorderzon trainingsjack | Atleet | Ongewoon | 4 | € 1.000 | +6% energie, +5% vluchten | −2% inkomen | 4.1 |
| 45 | bovenlijf | Coltrui van merinowol | Grijze muis | Zeldzaam | 7 | € 7.500 | −8% hitte, +2 kans | −3% buit | 5.8 |
| 46 | bovenlijf | Zijden overhemd | Nachtvlinder | Zeldzaam | 8 | € 10.000 | +6% XP, −4% wachttijd | −5% energie | 5 |
| 47 | bovenlijf | IJzerkop gevechtsshirt | Tactisch | Zeldzaam | 9 | € 15.000 | +2 kans, +6% vluchten | −5% energie | 4 |
| 48 | bovenlijf | Maatoverhemd met manchetknopen | Zakenman | Zeldzaam | 10 | € 20.000 | +6% XP, +3% inkomen | −6% vluchten | 4.8 |
| 49 | bovenlijf | Velours trainingsjack | Patser | Zeldzaam | 8 | € 10.000 | +4% buit, +4% inkomen | +5% hitte | 5 |
| 50 | bovenlijf | Kogelwerend vest onder je shirt | Tactisch | Episch | 13 | € 150.000 | +13% vluchten, +2 kans | −7% energie | 6.3 |
| 51 | bovenlijf | Satijnen blouse | Nachtvlinder | Episch | 12 | € 95.000 | −8% wachttijd, +5% XP | −7% energie | 6.2 |
| 52 | bovenlijf | Designershirt van Casa Bruno | Patser | Episch | 14 | € 200.000 | +6% inkomen, +5% buit | +7% hitte | 6.8 |
| 53 | jas | Spijkerjack | Grijze muis | Gewoon | 1 | € 150 | −3% hitte, +1 kans | −1% buit | 2.8 |
| 54 | jas | Kade 13 windjack | Straatvechter | Gewoon | 0 | € 100 | +2% buit, +3% energie | +2% hitte | 2.6 |
| 55 | jas | Werkjas met reflectiestrepen | Werkvolk | Ongewoon | 3 | € 800 | −4% wachttijd, +3% buit | −4% vluchten | 4.2 |
| 56 | jas | Grachtwerk bodywarmer | Werkvolk | Ongewoon | 4 | € 1.000 | +3% buit, −3% wachttijd | −4% vluchten | 3.4 |
| 57 | jas | Bomberjack | Atleet | Ongewoon | 4 | € 1.000 | +7% vluchten, +4% energie | −2% inkomen | 3.9 |
| 58 | jas | Leren jack | Straatvechter | Zeldzaam | 7 | € 7.500 | +4% buit, +7% energie | +5% hitte | 5.2 |
| 59 | jas | IJzerkop vest met vakken | Tactisch | Zeldzaam | 9 | € 15.000 | +2 kans, +6% vluchten | −5% energie | 4 |
| 60 | jas | Lange zwarte jas | Grijze muis | Zeldzaam | 10 | € 20.000 | +2 kans, −5% hitte | −3% buit | 4 |
| 61 | jas | Trenchcoat | Zakenman | Zeldzaam | 9 | € 15.000 | +5% inkomen, +4% XP | −6% vluchten | 5.2 |
| 62 | jas | Colbert met krijtstreep | Zakenman | Zeldzaam | 8 | € 10.000 | +6% XP, +3% inkomen | −6% vluchten | 4.8 |
| 63 | jas | Fluwelen clubjas | Nachtvlinder | Episch | 12 | € 95.000 | −8% wachttijd, +5% XP | −7% energie | 6.2 |
| 64 | jas | Nachtwacht regenjas | Dievenpak | Episch | 12 | € 95.000 | −9% hitte, +3 kans | −5% XP | 7.4 |
| 65 | jas | Bontjas | Patser | Episch | 14 | € 200.000 | +6% buit, +5% inkomen | +7% hitte | 6.8 |
| 66 | jas | Krokodillenleren jas | Patser | Legendarisch | 17 | beloning | +7% inkomen, +6% buit | +8% hitte | 8.2 |
| 67 | jas | Kasjmier overjas van Maison Lupo | Zakenman | Legendarisch | 18 | beloning | +8% inkomen, +6% XP | −10% vluchten | 7.8 |
| 68 | jas | Dievenoverall van Nachtwacht | Dievenpak | Legendarisch | 16 | beloning | −11% hitte, +3 kans | −6% XP | 7.8 |
| 69 | handen | Bokswraps | Straatvechter | Gewoon | 1 | € 150 | +5% energie | +2% hitte | 1.8 |
| 70 | handen | Werkhandschoenen | Werkvolk | Gewoon | 2 | € 250 | +3% buit | −2% vluchten | 2 |
| 71 | handen | Kwiek fietshandschoenen | Atleet | Ongewoon | 4 | € 1.000 | +11% vluchten | −2% inkomen | 3.5 |
| 72 | handen | Dunne leren handschoenen | Dievenpak | Ongewoon | 5 | € 1.500 | −9% hitte | −3% XP | 3 |
| 73 | handen | IJzerkop handschoenen | Tactisch | Zeldzaam | 9 | € 15.000 | +4 kans | −5% energie | 5 |
| 74 | handen | Kanten handschoenen | Nachtvlinder | Zeldzaam | 10 | € 20.000 | +10% XP | −5% energie | 5 |
| 75 | handen | Autohandschoenen van hertenleer | Zakenman | Episch | 13 | € 150.000 | +10% inkomen | −8% vluchten | 6 |
| 76 | handen | Handschoenen met gouden knokkels | Patser | Episch | 15 | € 250.000 | +10% inkomen | +7% hitte | 5.8 |
| 77 | pols | Digitaal horloge met stopwatch | Atleet | Gewoon | 0 | € 100 | +4% vluchten, +2% energie | −1% inkomen | 2.2 |
| 78 | pols | Stappenteller | Atleet | Gewoon | 1 | € 150 | +3% energie, +3% vluchten | −1% inkomen | 2.3 |
| 79 | pols | Leren armband | Straatvechter | Gewoon | 1 | € 150 | +3% energie, +2% buit | +2% hitte | 2.6 |
| 80 | pols | Stalen duikhorloge | Grijze muis | Ongewoon | 4 | € 1.000 | +2 kans, −4% hitte | −2% buit | 4.4 |
| 81 | pols | Slim horloge | Nachtvlinder | Ongewoon | 5 | € 1.500 | −4% wachttijd, +3% XP | −4% energie | 3.2 |
| 82 | pols | IJzerkop veldhorloge | Tactisch | Zeldzaam | 8 | € 10.000 | +9% vluchten, +2 kans | −5% energie | 5.5 |
| 83 | pols | Chronograaf van Tijdgenoot | Zakenman | Zeldzaam | 9 | € 15.000 | +5% inkomen, +4% XP | −6% vluchten | 5.2 |
| 84 | pols | Zilveren armband | Grijze muis | Zeldzaam | 8 | € 10.000 | +2 kans, −5% hitte | −3% buit | 4 |
| 85 | pols | Tennisarmband met steentjes | Nachtvlinder | Episch | 12 | € 95.000 | −8% wachttijd, +5% XP | −7% energie | 6.2 |
| 86 | pols | Gouden presidentshorloge | Zakenman | Episch | 14 | € 200.000 | +8% XP, +4% inkomen | −8% vluchten | 6.4 |
| 87 | pols | Gouden bangle | Patser | Episch | 13 | € 150.000 | +6% buit, +5% inkomen | +7% hitte | 6.8 |
| 88 | pols | Iced-out horloge | Patser | Legendarisch | 18 | beloning | +7% inkomen, +6% buit | +8% hitte | 8.2 |
| 89 | ring | Gladde trouwring | Grijze muis | Gewoon | 0 | € 100 | −5% hitte | −1% buit | 2 |
| 90 | ring | Siliconen ring | Atleet | Gewoon | 1 | € 150 | +5% energie | −1% inkomen | 2 |
| 91 | ring | Stalen duimring | Straatvechter | Ongewoon | 3 | € 800 | +9% energie | +4% hitte | 3 |
| 92 | ring | Zilveren zegelring | Zakenman | Ongewoon | 5 | € 1.500 | +7% XP | −4% vluchten | 3.6 |
| 93 | ring | Matzwarte ring | Dievenpak | Zeldzaam | 8 | € 10.000 | +4 kans | −4% XP | 4.8 |
| 94 | ring | Titanium ring | Tactisch | Zeldzaam | 9 | € 15.000 | +16% vluchten | −5% energie | 5 |
| 95 | ring | Onyx clubring | Nachtvlinder | Zeldzaam | 10 | € 20.000 | −10% wachttijd | −5% energie | 5 |
| 96 | ring | Familiering | Zakenman | Episch | 14 | € 200.000 | +13% XP | −8% vluchten | 6.4 |
| 97 | ring | Ring met zwarte diamant | Patser | Legendarisch | 18 | beloning | +13% buit | +8% hitte | 8.2 |
| 98 | broek | Spijkerbroek | Grijze muis | Gewoon | 0 | € 100 | +1 kans, −2% hitte | −1% buit | 2.2 |
| 99 | broek | Grijze joggingbroek | Atleet | Gewoon | 0 | € 100 | +4% vluchten, +2% energie | −1% inkomen | 2.2 |
| 100 | broek | Grachtwerk werkbroek | Werkvolk | Gewoon | 1 | € 150 | +2% buit, −2% wachttijd | −2% vluchten | 2.6 |
| 101 | broek | Korte sportbroek | Straatvechter | Gewoon | 0 | € 100 | +3% energie, +2% buit | +2% hitte | 2.6 |
| 102 | broek | Cargobroek | Tactisch | Ongewoon | 4 | € 1.000 | +7% vluchten, +1 kans | −4% energie | 3.1 |
| 103 | broek | Zwarte cargobroek | Dievenpak | Ongewoon | 4 | € 1.000 | +1 kans, −5% hitte | −3% XP | 2.6 |
| 104 | broek | Noorderzon trainingsbroek | Atleet | Ongewoon | 3 | € 800 | +6% energie, +5% vluchten | −2% inkomen | 4.1 |
| 105 | broek | Chino | Grijze muis | Ongewoon | 3 | € 800 | −6% hitte, +1 kans | −2% buit | 3.6 |
| 106 | broek | Velours broek | Patser | Ongewoon | 4 | € 1.000 | +3% inkomen, +3% buit | +4% hitte | 3.6 |
| 107 | broek | Wollen pantalon | Zakenman | Zeldzaam | 8 | € 10.000 | +5% inkomen, +4% XP | −6% vluchten | 5.2 |
| 108 | broek | Leren broek | Nachtvlinder | Zeldzaam | 9 | € 15.000 | +6% XP, −4% wachttijd | −5% energie | 5 |
| 109 | broek | IJzerkop broek met kniestukken | Tactisch | Zeldzaam | 10 | € 20.000 | +2 kans, +6% vluchten | −5% energie | 4 |
| 110 | broek | Witte linnen broek van Casa Bruno | Patser | Episch | 13 | € 150.000 | +6% inkomen, +5% buit | +7% hitte | 6.8 |
| 111 | broek | Zijden pantalon van Maison Lupo | Zakenman | Episch | 15 | € 250.000 | +6% inkomen, +5% XP | −8% vluchten | 6 |
| 112 | schoenen | Badslippers met witte sokken | Straatvechter | Gewoon | 0 | € 100 | +2% buit, +3% energie | +2% hitte | 2.6 |
| 113 | schoenen | Zachte zwarte gympen | Dievenpak | Gewoon | 1 | € 150 | +1 kans, −3% hitte | −2% XP | 2.2 |
| 114 | schoenen | Canvas sneakers | Grijze muis | Gewoon | 0 | € 100 | +1 kans, −2% hitte | −1% buit | 2.2 |
| 115 | schoenen | Werkschoenen met stalen neus | Werkvolk | Gewoon | 2 | € 250 | −2% wachttijd, +1% buit | −2% vluchten | 1.6 |
| 116 | schoenen | Zwaluw Tag | Atleet | Ongewoon | 2 | € 550 | +6% energie, +5% vluchten | −2% inkomen | 4.1 |
| 117 | schoenen | Legerkisten | Straatvechter | Ongewoon | 3 | € 800 | +5% energie, +3% buit | +4% hitte | 3.6 |
| 118 | schoenen | Suède instappers | Zakenman | Ongewoon | 5 | € 1.500 | +4% XP, +2% inkomen | −4% vluchten | 3.2 |
| 119 | schoenen | Kwiek Runner 9 | Atleet | Zeldzaam | 8 | € 10.000 | +10% vluchten, +5% energie | −3% inkomen | 5 |
| 120 | schoenen | IJzerkop kisten | Tactisch | Zeldzaam | 9 | € 15.000 | +9% vluchten, +2 kans | −5% energie | 5.5 |
| 121 | schoenen | Chelsea boots | Nachtvlinder | Zeldzaam | 8 | € 10.000 | −6% wachttijd, +4% XP | −5% energie | 5 |
| 122 | schoenen | Zwaluw Tag Stealth | Dievenpak | Zeldzaam | 9 | € 15.000 | −7% hitte, +2 kans | −4% XP | 5 |
| 123 | schoenen | Hakken met rode zool | Nachtvlinder | Episch | 12 | € 95.000 | −8% wachttijd, +5% XP | −7% energie | 6.2 |
| 124 | schoenen | Asfalt Air Hi | Patser | Episch | 13 | € 150.000 | +6% inkomen, +5% buit | +7% hitte | 6.8 |
| 125 | schoenen | Laarzen van slangenleer | Patser | Episch | 15 | € 250.000 | +6% buit, +5% inkomen | +7% hitte | 6.8 |
| 126 | schoenen | Loafers van Maison Lupo | Zakenman | Legendarisch | 18 | beloning | +10% XP, +5% inkomen | −10% vluchten | 8 |

---

## 8. Balans: waarom geen combinatie het spel breekt

Gerekend met `catalogus.js` (alle 126 stukken, alle sets, alle achtergronden). In de regels hieronder is positief altijd
goed voor de speler: `heat: -15` betekent 15% méér hitte, `cd: 6.5` betekent 6,5% kortere wachttijd.

Per effect (ruw = stukken + set + achtergrond → effectief na plafond):

| Effect | Stukken | Set | Achtergrond | Ruw | Plafond | Effectief |
|---|---|---|---|---|---|---|
| kans | 26 | 1 | 1 | 28 | 4 | 4 |
| buit | 62 | 4 | 4 | 70 | 12 | 12 |
| inkomen | 62 | 4 | 5 | 71 | 12 | 12 |
| XP | 79 | 3 | 6 | 88 | 10 | 10 |
| energie | 56 | 6 | 6 | 68 | 15 | 15 |
| wachttijd | 62 | 4 | 5 | 71 | 10 | 10 |
| vluchten | 96 | 10 | 6 | 112 | 20 | 20 |
| hitte | 73 | 8 | 3 | 84 | 15 | 15 |

Beste outfit (zoeken over alle combinaties, score 50.5): Motorhelm met donker vizier · Kwiek sportbril · Medaillon met foto · Satijnen blouse · Dievenoverall van Nachtwacht · Autohandschoenen van hertenleer · Iced-out horloge · Ring met zwarte diamant · Noorderzon trainingsbroek · Loafers van Maison Lupo
Ruw: {"vl":10,"en":8,"ink":13,"heat":5,"kans":5,"buit":15,"cd":8,"xp":9}
Effectief: {"kans":3.5,"buit":10.5,"ink":9.5,"xp":7,"en":7.8,"cd":6.5,"vl":10,"heat":5}

Alles op buit: ruw {"buit":66,"ink":49,"heat":-74,"vl":-2} → eff {"kans":0,"buit":12,"ink":12,"xp":0,"en":0,"cd":0,"vl":-2,"heat":-15}

Alles op inkomen: ruw {"buit":42,"ink":65,"heat":-55,"xp":6,"vl":-18} → eff {"kans":0,"buit":12,"ink":12,"xp":5.5,"en":0,"cd":0,"vl":-14,"heat":-15}

Alles op kans: ruw {"heat":31,"kans":27,"xp":-16,"vl":34,"en":-34,"buit":-5} → eff {"kans":4,"buit":-5,"ink":0,"xp":-10,"en":-15,"cd":0,"vl":20,"heat":15}

Aantal: 126 stukken, 415 kleurvarianten. Per plek {"hoofd":14,"gezicht":10,"nek":12,"bovenlijf":16,"jas":16,"handen":8,"pols":12,"ring":9,"broek":14,"schoenen":15}. Per zeldzaamheid {"G":31,"O":30,"Z":34,"E":22,"L":9}.

Wat dit betekent:

1. **Plafonds werken**: per effect is de ruwe som 3 tot 7 keer het plafond, maar wat je krijgt is nooit meer dan het plafond.
   Nu haal je +64% inkomen uit kleding; straks +12%. Naast de rang (Peetvader +66% buit, inventaris 01) is kleding een
   kruid, geen hoofdgerecht.
2. **Eén kant op gaan kost iets**: alles op buit of inkomen geeft +12/+12, maar ook de volle +15% extra hitte (−15 in de
   tabel). Alles op kans geeft +4 kans en +20% vluchten, maar −15% energie, −10% XP en −5% buit.
3. **De beste gemengde outfit** (300 zoekstarts, plaatselijk beste per plek) komt op 50,5 punten: ongeveer +3,5 kans,
   +10% buit, +9,5% inkomen, +7% XP, +8% energie, −6,5% wachttijd, +10% vluchten, −5% hitte. Dat is het hoogste wat een
   speler met alle legendarische stukken kan halen, en het vraagt tien stukken van vijf stijlen zonder setbonus.
4. **Halve opbrengst boven de helft** maakt spreiden beter dan stapelen; het zoekresultaat bevestigt dat (geen set in de beste
   outfit).
5. **Achtergrond** valt onder hetzelfde plafond; netto 1,8 tot 3 punten, dus nooit een verplichte keuze.
6. **Lidmaatschap** geeft geen sterkere stukken en geen hogere plafonds.

Afstemming met ontwerp 01: de kansformule moet de +4 als bovengrens zien naast uitrusting en training (stel voor: kleding plus
achtergrond is één van maximaal vier bronnen met elk een eigen plafond). Buit en inkomen worden vermenigvuldigers
`(1 + eff/100)` in `lootMult` en de inkomensberekening.

---

## 9. Welke weergave waar

Regel voor elke bouwer: nooit zelf een speler tekenen. Altijd `Persoon.*` met `Persoon.spec(S.persoon, S.kast.aan, {situatie})`.
Elk minigame toont daarnaast linksboven je portret (48 px) met je stemming.

| Plek | Weergave | Situatie / stemming |
|---|---|---|
| Grijpen | sprite `hand` (grijphand met jouw mouw, handschoen, horloge) | stemming in portret: bang bij omkijken |
| Sluipen | sprite `zij` (sluipen 0-3, bukken) onder de lichtkegel | `klus` |
| Kluis, Dealen, Ritme | sprite `hand` (draaihand, tikvinger) | |
| Overval | sprite `buste` achter de toonbank, stemming volgt goed/fout | `klus` |
| Gesprek, Bellen | `buste` links, de ander rechts | stemming per antwoord |
| Onthouden, Nakijken, Hacken, Keuren, Volgen | alleen portret (je ziet een scherm of tafel, geen lichaam) | |
| Meekijken, Alarm, Uitkijken | sprite `hand` (vinger op keypad, tang, wijzen) | |
| Route | sprite `renner` in pose `zitten` op scooter of fiets, van achteren | |
| Slot en adem | sprite `hand` met spanner en pin; adem: portret groot | |
| Rennen! | sprite `renner` (achter), 96 px hoog | stemming in portret |
| Plankgas! | filmpje: SVG `heel` naast de auto; rit: arm met mouw uit het raam | |
| Ontsnappen (bajes) | SVG `heel` in filmpje, sprites `bajes` in gang en muur (klimmen) | `bajes` |
| Bajeswerk | wasserij `zij`, keuken `buste`, werkplaats `hand`, bibliotheek `hand` | `bajes` |
| Carjacken (6 aanpakken) | sprite `zij` (lopen, sluipen, wrikken, instappen) | `klus` |
| Contact maken | sprite `hand` aan het contactslot | |
| Huurmoord | sprite `zij`, pose `richten`; doelwit blijft anoniem | `klus` |
| Taakstraf | sprite `renner` (achter) met doek | |
| Verhoor na arrestatie | `buste` tegenover de agent, stemming volgt de meters | |
| Verhoor politie, bon | SVG `heel`, pose `zitten` | |
| Knokken (stad) | 3D in de wereld; vechtscherm met sprite `vecht` | |
| Oefenen | als het spel | |
| Menu, zijbalk, dossier | `buste` 64 px (gecacht) | |
| Profiel (eigen en van een ander) | SVG `heel` + portret | publiek deel |
| Kast, winkels | SVG `heel` met passen; miniaturen `plek:<plek>` | |
| Ranglijst, familie, krant, berichten | portret 24 of 48 | |
| Karaktermaker, kapper, kliniek | SVG `heel`/`buste`/`hoofd`, 3D op verzoek | |
| Pixelstad: jij en je fiets | `bouw3d` lod 0/1 | |
| Pixelstad: HUD, telefoon, gesprekken | portret `pixel:true` | |
| Verhaal | ongewijzigd (eigen bevroren kopie) | |

---

## Raakvlakken

- **Ontwerp 01 (kern klikspel)**: levert de acht effectsleutels en hun plek in de formules; ik lever `Persoon.fx()` met
  plafonds en de achtergrondbonus. Nodig: bevestiging dat kleding+achtergrond één bron met eigen plafond is naast uitrusting,
  training, familie en rang; de nieuwe rangindex 0-19 voor `rang` in de catalogus.
- **Ontwerp 02 (geld)**: prijsformule `basis × 1,38^rang` en de afvoer (kapper, kliniek, varianten, verkoop 25%) moeten passen in
  zijn inkomenscurve. Hij mag de vier basisprijzen bijstellen; de verhoudingen tussen zeldzaamheden blijven.
- **Ontwerp 04 (pixelstad)**: `bouw3d` met maten van 2.4, schaalconstante, lod-grenzen en draw-call-budget; winkels, kapper,
  kliniek, tatoeëerder als gebouwen in de drie stadsdelen; camera-hoogte eerste persoon 1,68 m; botsstraal 0,25 m.
- **Minigame-raamwerk (inventaris 04 §6b)**: roept `Persoon.sprites` aan in de fase "uitleg", geeft stemmingen door, tekent
  frames. Ik lever de sets en ankerpunten; het raamwerk de tekenlus.
- **Ontwerp website/server (08)**: `/api/profiel/:naam` met publiek deel; `Persoon.schoon` draait ook op de server; filter
  voor bijnamen.
- **Lidmaatschap**: outfitplaatsen 1/3/6, Atelier Lupo voor High roller, geen kracht.

## Bouwvolgorde

1. **Model en catalogus**: `persoon-model.js`, `persoon-catalogus.js` (uit `catalogus.json`), `Persoon.fx` met plafond; eenheidstest
   in `scripts/test-persoon.js` (schoon, fx, plafond, sets).
2. **SVG-tekenaar voorkant**: `persoon-svg.js` vanuit de proef, alle 35 snitten, 24 kapsels, 9 baarden, `lod`; vervangt
   `dollSvg`, `KAR.dollHead`, `karBust` (`pages/look.js`, `karakter.js` vervallen).
3. **Zij, achter, houdingen**: botten met normalen, de poses uit 2.1; daarna `persoon-sprite.js` en `Persoon.portret`.
4. **Maker, kast, winkels**: `persoon-maker.js`, `pages/kast.js`, `pages/winkel.js`, css `persoon.css`.
5. **Minigames omzetten** volgens hoofdstuk 9, samen met het raamwerk (`mg-core.js`).
6. **3D**: `persoon-3d.js` met `SNIT3D`, samen met de stadbouwers; `stad-avatar.js` en de NPC-vertaler vervallen.

## Hoe we testen dat het af is

- `node scripts/test-persoon.js`: elke combinatie van 10 willekeurige maar geldige personen × alle 126 stukken tekent zonder
  fout; `schoon` maakt van rommel (lege, verkeerde, te lange waarden, hex-kleuren) een geldig persoon.
- `node docs/revamp/ontwerp/proef-persoon/catalogus.js` (later de echte data): geen effect boven het plafond, beste outfit
  ≤ 55 punten, elk stuk heeft een nadeel, netto per zeldzaamheid binnen ±1.
- Playwright: schermafbeeldingen van 24 vaste personen in heel, buste, zij en achter worden vergeleken met een referentie
  (verschil ≤ 1% pixels); de eigenaar keurt de referentie één keer.
- Elke minigame uit hoofdstuk 9 toont dezelfde huid, haar en kleding als de kast (test zet een felgroene variant aan en zoekt
  die kleur in het canvas).
- `Persoon.sprites` voor set `renner` ≤ 150 ms bij 4× CPU-vertraging en telefoonviewport; de spellus maakt geen SVG meer aan.
- In de stad: jij naast een sedan is 1,80 m tegen 1,54 m (meten met de boundingbox), en met lod 0 maximaal 3 draw calls.
- Een nieuw account ziet de maker vóór de rondleiding en kan niet sluiten zonder op te slaan.

## Vragen voor de eigenaar

1. Mag een speler zijn figuur (m/v/n) later bij de kliniek wisselen, of ligt die na het maken vast? Ik stel voor: wisselen kan,
   tegen de kliniekprijs.
2. Legendarische kleding alleen als beloning, ook niet te koop voor High roller? Mijn voorstel is ja, alleen beloning.
3. Moet de kliniek gezichtsvorm, figuur en bouw mogen veranderen, of alleen littekens en details?

## Bezwaar tegen de koers

Geen bezwaar. Wel één aanvulling op koers 3.4: ik heb het aantal kledingeffecten teruggebracht naar de acht van ontwerp 01
(borg, ontsnappen, autowaarde en herkend weg). Als ontwerp 01 die vier toch nodig heeft voor eigen systemen, horen ze bij
uitrusting of training, niet bij kleding.
