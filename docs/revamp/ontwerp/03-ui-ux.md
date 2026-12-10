# Ontwerp 03: UI en UX van het klikspel, en de familie eromheen (versie 2)

Lead UI/UX. Gebaseerd op `BRIEF.md`, `00-koers.md`, inventaris 01 tot en met 08, de ontwerpen 01, 02, 05, 06 en 08, de
tien adviezen in `specialisten/03-ui/` en de bespreking `bespreking/03-ui.md`. Het werkende prototype staat in
`docs/revamp/ontwerp/proto/` (§11) en is de maatstaf voor hoe het eruitziet: `tokens.css` en `componenten.css` gaan zo
goed als ongewijzigd naar de bouw. Getallen in de schermen komen uit ontwerp 01; waar 01 verandert, verandert het
prototype mee.

## Wat er veranderde ten opzichte van versie 1

| Onderwerp | Versie 1 | Versie 2 | Waarom (bespreking) |
|---|---|---|---|
| Subtabs | tot zes per plek | hooguit vier, labels ≤ 9 tekens, gemeten op 390 px; Jij is een lijst | §1 |
| Straat, Geld, Casino | Uitrusting onder Straat; Bank en beleggen, Geldstromen als tab | Straat: Klussen · Werk · Auto's · Huurmoord; Geld: Bank · Beurs · Bezit · Witwassen; Casino: Spellen · Casinokaart · Grenzen | §1, §7 |
| Cel, Verblijf, politie | Cel als scherm, woning naar Bezit | tab Straat heet "Bajes" zolang je vastzit; Verblijf gesplitst; politie in het gezocht-blad | §1 |
| Desktop | geen rechterkolom | blok "Klaar voor je" in de zijbalk | §1 |
| Kleur | energie en bank lichtblauw, zwart geld lichtpaars | energie cyaan, zwart geld paars, bank zonder kleur, plekkleuren, hittekleuren, Dag herberekend, focusring per thema | §2 |
| Letters | Bitter 600-800, Big Shoulders voor het woordmerk, px, tekst 15 px | Bitter 700 als NL-subset, woordmerk als SVG, rem, tekst 16 px, acht maten, niets onder 12 | §3 |
| Bedragen en tijd | `€ 12.450`, "2 d 4 u" | `€ 12.450` met harde spatie via één geldmodule; `4:05`, "3 uur 15 min", "2 dagen 4 uur" | §3, §9 |
| Iconen | 63, klassen `.l .d .v` | 138 in één sprite voor spel en site, klassen `ic-*`, lijn per maat | §4 |
| Beweging en geluid | 0 ms bij minder beweging, geluid uit, bestanden | 1 ms plus vervagen, treden van terugkoppeling, geluid gemaakt door code, standaard nog open | §5 |
| Toegankelijkheid | meldingen 4 s, `aria-live` op de meldingen | `<dialog>`, twee vaste live-regio's, meldingen 6 s, pauze en overslaan in elk spel | §6 |
| Instap | maker in vijf stappen vóór de eerste klus | één scherm "Wie ben jij?" met acht personen; volledige maker erachter | §8 |
| Css | volgorde van bestanden | `@layer`, overzetten met eilanden, budget, stapel-tokens, breekpunten 640/1024/1440 | §10 |
| HR-knop | goud | gewone messing hoofdknop; goud alleen op fluweel | §2 |

---

## 0. In het kort

1. **"Gracht bij avond"**: grachtgrond, messing als enige actiekleur, vaste betekeniskleuren die ook bij kleurenblindheid
   uit elkaar te houden zijn, een kleur per plek alleen voor navigatie en banners. Licht valt van linksboven. Licht
   thema "Dag" met eigen, nagerekende waarden.
2. **Letters**: Bitter 700 (koppen, 16 KB) en Schibsted Grotesk 400 en 600 (tekst). Woordmerk als SVG. Schaal in rem.
3. **Eén iconenset** voor spel, stad en site: inline SVG, raster 24, één halfdoorzichtig vlak per icoon.
4. **Vijf vaste plekken**: Start, Straat, Geld, Casino, Jij. Telefoon: tabbalk onderin, per plek hooguit vier
   onderdelen. Computer: zijbalk. Bajes en gezocht zijn toestanden.
5. **Altijd in beeld**: portret met rangring, contant geld (en bank), energie, sterren, het volgende doel, de bel.
6. **Meldingen op één plek**, vensters alleen voor keuzes.
7. **Elk scherm hetzelfde patroon**: onderdelen bovenaan, paginakop met één zin, dan wat nu kan, dan de rest. Detail als
   blad (telefoon) of paneel rechts (computer).
8. **Eerste minuut**: "Wie ben jij?", meteen één klus, geen rondleiding.
9. **Pixelstad en site** gebruiken dezelfde tokens, letters, iconen en onderdelen.
10. **Direct en toegankelijk**: alleen `transform` en `opacity` bewegen, niets wacht op een animatie, WCAG 2.2 AA
    gemeten per tokenpaar, 44 px raakdoelen, zichtbare focus, minder beweging, grotere tekst, ruime timing.

---

## 1. Wat er nu mis is

Vensters op vensters bij de start, twintig pagina's in zes menugroepen, hoofdletters en monospace, één neonoranje voor
alles, formules op elke klus, een telefoondashboard van ±11.600 px, elke seconde het hele scherm opnieuw, 26 stylesheets
met 391 keer `!important`. Details in versie 1 en inventaris 01. Wat blijft: de donkere basis, een kaart per onderwerp, de
bank als app, casinobeelden, de Nederlandse plekken en toon, een vaste onderbalk op de telefoon.

---

## 2. Visuele identiteit

### 2.1 Sfeer

Een Nederlandse binnenstad na zonsondergang: grachtenpanden met verlichte ramen, natte klinkers, messing deurbeslag.
Cartoon met licht en schaduw: elk vlak een lichte en een donkere kant, een zachte schaduw eronder, omtrek in een donkere
tint van de eigen kleur. Geen neon, geen rasterlijnen, geen ruis. Het ene opvallende element is het **straatbeeld** met
jouw personage, bovenaan Start, achter de klus die je opent en als banner op de site.

### 2.2 Kleur

Tokens in `proto/tokens.css`. Nacht is standaard; Dag via `<html data-thema="dag">` (Jij → Profiel en instellingen:
"Donker", "Licht", "Zoals mijn toestel").

| Token | Nacht | Dag | Waarvoor |
|---|---|---|---|
| `--bg` / `--bg-diep` | #0E161B / #0A1115 | #E9EEEC / #DCE3E0 | pagina / zijbalk, tabbalk, HUD, invoer |
| `--vlak` / `-2` / `-3` | #152129 / #1C2B35 / #243642 | #FFFFFF / #F3F6F4 / #E4EBE8 | kaart / verhoogd / gekozen, meterbak |
| `--lijn` / `--lijn-sterk` | #2A3B47 / #3A4F5C | #D3DCD8 / #B7C4BF | sier, nooit de enige rand van iets klikbaars |
| `--lijn-invoer` | #6C8591 | #687880 | rand van invoer en schakelaar (≥ 3:1) |
| `--tekst` / `-2` / `-3` | #EEF0EA / #AAB7BC / #8E9EA6 | #13212A / #43555E / #56666E | tekst / tweede regel / meta (niet op `--vlak-3`) |
| `--messing` | #E9B949 | #E2AA33 | **enige actiekleur**: hoofdknop, rang, voortgang |
| `--messing-tekst` / `--messing-lijn` | #E9B949 / #E9B949 | #835A0C / #9C6A0C | messing als tekst / als streep, ring of meter |
| `--op-messing` | #1D1505 | #1D1505 | tekst op een gevulde knop |
| `--focus-kleur` | #F6D27A | #13212A | focusring (`Highlight` in de contrastmodus) |
| `--geld` | #8EE3A8 | #00633F | wit geld, winst, erbij, gelukt |
| `--zwart` | #A890FF | #6A4FC0 | zwart geld, kluis, witwassen |
| `--energie` | #62C8E0 | #0A4468 | energie |
| `--gezocht` | #F7716A | #AC1D03 | hitte, verlies, gevaar, fout, bajes |
| `--let-op` | #F2A452 | #9A4F0A | waarschuwing, altijd met icoon (tint van hitte 2) |
| `--hitte-1..5` | #E6CB6E #F2A452 #F58350 #F7716A #FF5577 | #8A6A00 #9A4F0A #A9431C #AC1D03 #B8234A | kleur van de sterren per aantal |
| `--gratis` / `--vip` / `--hr` | #A3AEB4 / #D3E0E8 / #F2D48A | #606A70 / #4E6878 / #765A10 | tin, zilver, goud |
| `--vip-vlak` / `--hr-vlak` / `-2` | #1E2C37 / #2C1A3C / #3B2350 | #EEF3F6 / #F6EEDC / #EFE2C4 | ondergrond van VIP en High roller (fluweel) |
| `--deel-straat` `-geld` `-casino` `-jij` `-stad` | #EF8E4E #4FB3F2 #D46CAC #7D8EEE #9FE2D9 | #B0540E #124A7B #7C1A4B #6C4AB3 #447D7C | kleur per plek |
| `--zeld-*` | #A3AEB4 #7FD69A #5AA8F2 #B78CF7 #F0B648 | #5E6F77 #00633F #17699F #7A45C9 #8F5C00 | gewoon tot legendarisch |
| `--tint` | 14% | 11% | achtergrond van chips en icoonvakjes: `color-mix(in oklab, kleur var(--tint), transparent)` |

**Regels.**
1. Kleur betekent altijd hetzelfde. Bedragen krijgen alleen `--geld`, `--zwart` of `--gezocht`; bank en belegd staan in
   de tekstkleur met het bank-icoon.
2. Messing is de enige kleur die zegt "druk hier"; per scherm of blad één messing hoofdknop. High roller is goud op
   fluweel en nooit een gevulde knop.
3. **Plekkleur** (`--deel`, gezet via `data-deel` op `body`): alleen het icoon en de streep van de actieve plek in
   tabbalk en zijbalk, de rand van banners en de tabs van de site. Subtabs houden een messing streep. Nooit op bedragen,
   status of lopende tekst.
4. Kleur staat nooit alleen: plus en min, sterren met woord, zeldzaamheid met naam, kans met "kans".
5. Geen verlopen als versiering, alleen om licht te tekenen (knop, meter, beeld). Geen gekleurde gloed.

**Controle** (`proto/controle-contrast.js`, WCAG 2.2 plus kleurenblindheid volgens Machado 2009 in Oklab):
alle tekstparen ≥ 4,5, randen, focus, meters en plekkleuren ≥ 3. Kleinste afstand in de HUD (geld, zwart, energie,
gezocht, messing), eis 7: Nacht 13,1 / 9,7 / 12,1 / 7,9, Dag 14,0 / 9,3 / 9,1 / 7,0 (normaal, deuteranopie, protanopie,
tritanopie). Plekkleuren onderling, eis 5: Nacht ≥ 6,6, Dag ≥ 9,7. Het script faalt met exitcode 1 en draait in de test
bij elke wijziging van de tokens.

**Dagdeel.** De lucht in beelden volgt het echte dagdeel (servertijd), niet het thema: `data-dagdeel` zet `--lucht-1..3`.

### 2.3 Letters

| Rol | Letter | Bestand | Gewicht |
|---|---|---|---|
| Koppen, groot getal, kaarttitel | **Bitter** (OFL) | `bitter-nl-700.woff2`, 16 KB, NL-subset met `tnum` | 700 |
| Tekst, knoppen, bedragen | **Schibsted Grotesk** (OFL) | `schibsted-grotesk-latin-{400,600}-normal.woff2`, samen 47 KB | 400, 600 |
| Woordmerk "Onderwereld" | Big Shoulders Display 900, omgezet naar paden | symbool `#logo-woord` in `iconen.svg`, ±2 KB gzip | |

Drie bestanden, beide tekstgewichten en Bitter vooraf geladen (`<link rel="preload" … crossorigin>`). Subset:
`U+0020-007E, U+00A0-00FF, U+0131, U+0152-0153, U+02C6, U+02DA, U+02DC, U+2013-2014, U+2018-201E, U+2022, U+2026,
U+2030, U+2039-203A, U+20AC, U+2122, U+2212`. Tekens daarbuiten laden een latin-ext-bestand via `unicode-range`.
Terugvalfonts per gewicht met `size-adjust`, `ascent-override` en `descent-override` (waarden in `tokens.css`), zodat
niets verspringt. JetBrains Mono, Big Shoulders Text en Display verdwijnen uit klikspel, site en stad-HUD; het bevroren
verhaal houdt zijn eigen kopie.

**Schaal** (rem, 1 rem = 16 px; regelhoogte op 4 px):

| Token | rem (px) / regel | Gebruik |
|---|---|---|
| `--t-xs` | .75 (12) / 16 | eenheid achter een getal, tijdstip, badge; nooit het enige wat je moet lezen |
| `--t-s` | .875 (14) / 20 | tweede regel, label, tabelkop, tabbalk |
| `--t-m` | 1 (16) / 24 | lopende tekst, knop, **elk invoerveld** |
| `--t-l` | 1.125 (18) / 24 | kaarttitel klein, grote knop |
| `--t-xl` | 1.375 (22) / 28 | kaarttitel, bladkop, stat-getal |
| `--t-2xl` | 1.75 (28) / 32 | paginatitel telefoon |
| `--t-3xl` | 2.25 (36) / 40 | groot getal, paginatitel computer |
| `--t-4xl` | 3 (48) / 52 | heldengetal: uitslag, promotie, straatbeeld op de computer |

"Grote tekst" zet `html{font-size:112.5%}`, "Groter" 125%; alles in rem schaalt mee, ook met de browserinstelling. De
schil (HUD-hoogte, ruimte) blijft in px. Een lint-regel verbiedt `font-size` buiten de tokens.

**Regels.** Zinsletter overal, ook in knoppen en tabs; geen hoofdletterlabels, geen monospace. Tabelcijfers alleen waar
een getal verandert terwijl je kijkt: energie, aftellers, tabellen en koersen, en geld zolang de teller loopt (`.is-telt`);
in Schibsted maakt `tnum` de punt even breed als een cijfer, dus stilstaande bedragen houden gewone cijfers. Lopende
tekst `max-inline-size: 65ch`. `hyphens:auto` met `hyphenate-limit-chars: 10 4 4` op tweede regels, koppen
`text-wrap: balance`, namen `overflow-wrap: anywhere`.

**Bedragen** komen uit één module `kern/geld.js` (`OW.geld.tekst(n, {soort, ruimte, teken, centen})`), de enige plek
waar € in de code staat:
- `€ 12.450`: euroteken, harde spatie U+00A0, punt voor duizendtallen, komma voor decimalen. In `<data class="getal"
  value="12450">`.
- Verschil: `+€ 1.840`, `−€ 1.200` (minteken U+2212). Spelgeld in hele euro's, echt geld met centen (`€ 8,99`).
- Afronden: bezit en saldo naar beneden, kosten naar boven, de rest gewoon.
- Afkorten pas vanaf € 1 mln: `€ 1,24 mln`, `€ 404 mln`, `€ 1,25 mld` (`mln`, `mld` zonder punt), met het volle bedrag in
  `title` en voor de schermlezer. Nooit afkorten bij betalen, in bevestigingen en in meldingen van winst of verlies.
  `K` alleen in grafiekassen en ranglijstkolommen.
- Procenten zonder spatie: `70%`, `+3,4%`.

**Tijd**: aftellen onder een uur `4:05`; tot een dag "3 uur 15 min"; daarboven "2 dagen 4 uur"; klok `14:32`; in een zin
voluit ("over 4 minuten").

### 2.4 Iconen

Eén sprite `iconen.svg` voor klikspel, stad-HUD en site (ontwerp 08 §3.1 vervalt als aparte set). De bundel zet hem
inline bovenaan `<body>`; de site zet alleen de gebruikte symbolen voor `</body>`. Gebruik:
`<svg class="ico" aria-hidden="true" focusable="false"><use href="#i-naam"/></svg>`. Geen icoonfont, geen emoji.

- Raster 24, inhoud binnen 1 tot 23, ronde uiteinden en hoeken. Klassen `ic-l` (lijn), `ic-d` (één vlak op 22%, het
  lichaam van het ding), `ic-v` (massieve stip). Voorvoegsel omdat een `<style>` in inline SVG voor het hele document
  geldt. In de contrastmodus valt het vlak weg.
- Lijn via `--ico-lijn`: `.ico--s` 16 px lijn 2, `.ico` 20 px 1,85, `.ico--l` 24 px 1,75, `.ico--xl` 32 px 1,5. Groter
  dan 32: een voorwerp (laag B) of een icoon van 24 in een getint vak.
- Iconen kijken naar rechts; een glimlijn zit linksboven.
- Een knop met alleen een icoon krijgt `aria-label` op de knop; een icoon naast een woord is `aria-hidden`.

**De set: 138 iconen** (P = in het prototype, H = hertekenen, N = nieuw):

| Groep | Iconen |
|---|---|
| Hoofdplekken (7) | start, straat H (lantaarn met meer kap), geld, casino, jij, stad H (drie gevels), boek |
| Toestand (12) | energie, hart, gezocht, ster, bel, klok, doel, zwartgeld N, aanzien N, xp N, rente N, pand N |
| Geld (10) | bank, beleggen, daling N, deposito, witwassen, sleutel, zaak, munt, zak, kluis |
| Straat (24) | masker, boeien, auto, koevoet H (breder), vizier, handel, kans, tralies, fiets (in prototype), scooter, boot, politie, rennen, pakket, telefoon, laptop, mes, pistool, geweer, vest, helm, verrekijker, gereedschap, tas |
| Jij (16) | hanger, halter, familie, trofee, kroon, bed, koffie, medaille, pet, bril, shirt, jas, broek, schoen, handschoen, horloge |
| Casino (20) | fiche, kaarten, rol, rad, raket, diamant, vis, mijn, kraslot, kluis (gedeeld), snoep, gong, roulette, dobbel, schoppen, harten, ruiten, klaveren, muntworp, beker |
| Site (13) | gleufhoed, stad, pizzadoos, koevoet, fiche (gedeeld), zegelring, bekers, reddingsboei, krant, envelop, hamer, schild, deur |
| Interface (34) | pijlen (l, r, o, b, op, neer), kruis, vink, plus, min, info, slot, slot-open, tandwiel (hertekend in prototype), zoek, menu, draai, speel, pauze, snel, geluid, geluid-uit, oog, oog-dicht, let-op, fout, extern, delen, kopieer, filter, sorteer, meer, uitloggen, pin |
| Zeldzaamheid (5) | stip, ruit, zeskant, ster-vol, kroon-klein (vormteken naast de kleur) |

Vertrekpunt voor generieke tekens alleen Lucide (ISC) of Tabler (MIT), altijd hertekend naar deze stijl, licentie in
`public/LICENTIES.txt`. Niet game-icons.net (CC BY). Vervanging: ✓ → `vink`, ✗ ✕ → `kruis`, ★ → `ster`, ↗ → `extern`,
♠ ♥ ♦ ♣ → de vier kaartkleuren.

### 2.5 Beeld

Drie lagen met één lichtregel (licht linksboven, warm hoofdlicht, koel randlicht, omtrek in de donkerste toon van de
eigen kleur):

1. **Iconen** (laag A, hierboven).
2. **Voorwerpen** (laag B, raster 48: kleding, wapens, buit, casinosymbolen): drie tonen per materiaal, licht naar warm,
   schaduw naar koel, contactschaduw, **en altijd een randlicht van 1 eenheid** zodat een donker voorwerp ook op een
   donker vak leesbaar is (in het prototype verdween de zonnebril). Kleding komt uit `persoon.js` (stuk los getekend).
   Zeldzaamheid niet in het voorwerp maar als rand van de tegel plus vormteken.
3. **Illustratie** (laag C): personage altijd uit `persoon.js` van ontwerp 06. Straatbeeld en banners uit een SVG-
   bouwdoos (`scripts/beeld/bouwdoos.js` met `gevel()`, `lantaarn()`, `fiets()`, `auto()`, `water()`, en een scènebestand
   met seed per banner). Lagen: lucht, verre stad, panden, straat, voorgrond, vignet; hooguit drie lichtbronnen. Korrel als
   één vooraf gemaakte tegel op 5%, nooit live `feTurbulence`. Viewbox 1600 × 686 met `xMidYMax slice`, onderwerp rechts
   van het midden. Banners voor site en klikspel komen hieruit (geen schermafdrukken), behalve de tab Pixelstad.
   Huurmoord en politie tonen nooit geweld.

Casinospellen houden hun grote beelden uit `covers.js`, bijgekleurd naar dit palet.

### 2.6 Vorm

Hoeken `--r-xs` 4 tot `--r-xl` 22 en `--r-rond`; hoe groter het voorwerp, hoe ronder. Schaduw in drie stappen met een
lichte bovenrand (`--rand-licht`). De hoofdknop heeft een donkere onderrand van 3 px die bij indrukken 1 px wordt.

### 2.7 Beweging

| Token | Waarde | Voor |
|---|---|---|
| `--d-druk` | 70 ms | knop indrukken |
| `--d-snel` | 120 ms | kleur, staat, streep van een tab, weggaan van kleine dingen |
| `--d-mid` | 200 ms | menu, venster weg |
| `--d-traag` | 280 ms | blad of venster in, meter |
| `--d-nadruk` | 450 ms | beloning verschijnt |
| `--d-vervaag` | 120 ms | wat bij minder beweging overblijft |
| `--e-uit` / `--e-in` / `--e-std` | `(.05,.7,.1,1)` / `(.3,0,.8,.15)` / `(.2,0,0,1)` | binnenkomen / weggaan / verschuiven |
| `--e-veer` | `(.34,1.4,.5,1)` | alleen kleine beloningen, één element tegelijk |

**Regels.**
1. Alleen `transform` en `opacity`; meters schuiven met `translateX` (waarde als getal: `--w:.58`), een geraamte is een
   glans op `::after`. Een lint weigert `transition` of `@keyframes` op width, height, top, left, margin, box-shadow,
   filter en background. Geen `backdrop-filter` of `filter` op iets dat beweegt.
2. Niets wacht op een animatie: de uitkomst staat in hetzelfde frame in de toestand en het getal; een nieuwe actie maakt
   de lopende animatie af. Wisselen tussen plekken zonder schuifanimatie. Geen View Transitions voor navigatie.
3. Weggaan ±30% korter dan binnenkomen; gewone navigatie nooit langer dan 300 ms.
4. **Treden van terugkoppeling**: 0 tik (indrukken), 1 klein (kaart licht op, "+€" zweeft op, teller loopt), 2 middel
   (banner 1,8 s, hooguit 8 munten), 3 groot (promotie, eerste keer VIP of HR: schermvullende kaart met je personage en
   de beloning op dezelfde kaart, knop "Pak je beloning", één tik slaat alles over).
5. **Geldteller** `OW.teller(el, naar)`: loopt van wat in beeld staat, 350 tot 1200 ms naar grootte, omlaag in 250 ms,
   alleen een tekstknoop bijwerken, schermlezer krijgt alleen de eindwaarde.
6. **Casino**: winstbeeld en -geluid alleen als de ronde meer oplevert dan de inzet; anders neutraal en grijs.
7. **Minder beweging** (`prefers-reduced-motion`, of Instellingen → "Minder beweging"): duren naar 1 ms (niet 0, anders
   vuurt `transitionend` niet), geen verplaatsing, schaal, veer of schudden; vervagen van 120 ms blijft; tellers springen.
8. Hooguit 12 bewegende elementen per viering; daarboven een canvas dat daarna verdwijnt.

### 2.8 Geluid en trillen

Eén motor `geluid.js` voor klikspel en stad: één `AudioContext`, gestart bij de eerste tik, audiosessie `ambient` waar
die bestaat, kanalen Spel, Casino, Meldingen met een eigen volume, alles door een compressor. Geluiden worden gemaakt met
de bouwstenen van `sfx.js` (`tone`, `fnoise`, `bell`, `brass`), geen bestanden. Hooguit 10 stemmen. Tab verborgen:
`suspend()`. Geen klik op gewone knoppen, geen geluid bij hover, scrollen of typen, geen muziek in het klikspel.

| Naam | Wanneer | Duur |
|---|---|---|
| `geld.klein` / `geld.groot` | geld erbij | 150 / 600 ms |
| `klus.gelukt` / `klus.mislukt` | uitslag klus | 250 / 220 ms |
| `rang.promotie` | nieuwe rang | 1,6 s |
| `politie.sirene` / `politie.arrest` | ster erbij / gepakt | 600 / 700 ms |
| `ui.fout` | kan niet | 120 ms |
| `klaar` | training, kas of deposito klaar, alleen als het tabblad zichtbaar is | 300 ms |
| `casino.terug` | ronde levert niet meer op dan de inzet | 120 ms |

Standaard: **nog open** (vraag 2). Voorstel: aan op 60%. Eén tik om stil te zetten in de spelbalk van minigame en casino
en in Instellingen. Trillen alleen via `navigator.vibrate` (Android), alleen bij de treden van §2.7, uit te zetten.

---

## 3. Informatiearchitectuur

### 3.1 Vijf plekken

| Plek | Onderdelen (≤ 4, labels ≤ 9 tekens) | Komt van |
|---|---|---|
| **Start** | geen | dash |
| **Straat** | Klussen · Werk · Auto's · Huurmoord | crimes · werk (met dealen) · cars · hits |
| **Geld** | Bank · Beurs · Bezit · Witwassen | bank · beleggen · biz + woning · wit |
| **Casino** | Spellen · Casinokaart · Grenzen | casino, caskaart |
| **Jij** | lijst: Uitrusting · Trainen en bijkomen · Familie · Ranglijst · Lidmaatschap · Profiel en instellingen | shop + look + kisten · skills + relax + kliniek · fam · rank · lid · profiel |
| *toestand* | Bajes (tab Straat heet Bajes zolang je vastzit), Gezocht (blad vanuit de sterren) | jail · politie |

- **De vijf staan er vanaf de eerste seconde.** Wat meegroeit is de inhoud. Een plek die nog helemaal dicht is opent één
  uitleg met de weg ernaartoe. Enige uitzondering: **Huurmoord** verschijnt één keer bij zijn rang (rechts, er verschuift
  niets); daarvoor staat onder de tabs "Hierna: Huurmoord, vanaf Huurmoordenaar".
- Gemeten: Klussen · Werk · Auto's · Huurmoord is 358 px breed op 390 (de binnenruimte). Een nieuw onderdeel gaat in een
  bestaand onderdeel of in de lijst van Jij. Nooit een tweede rij tabs; filters zijn een schakel.
- **Jij is een lijst** (hub) met per regel een statusregel ("1 training klaar", "plek 13 van 412"), zoeken bovenaan
  (index van bestemmingen plus handelingen: kliniek, roulette, codes; dichte dingen met hun eis) en daaronder Pixelstad,
  Verhaal en Hulp en contact. Op de computer staan de zes in de zijbalk. Uitrusting heeft tabs Kleding · Wapens · Kisten.
- **Verblijf** wordt gesplitst: woning kopen, verkopen en inrichten in Geld → Bezit; rusten en kliniek in Jij → Trainen
  en bijkomen; onderduiken in het gezocht-blad. Al het vastgoed staat zo op één plek.
- **Geldstromen** heeft een eigen adres achter "Alle geldstromen" op Bank; beslag door de politie staat erin.
- Elke plek onthoudt zijn laatste onderdeel; nogmaals tikken op de actieve plek gaat naar het begin en bovenaan.

Adressen: `/game`, `/game/straat/klussen`, `/game/straat/huurmoord`, `/game/bajes`, `/game/geld/bank`, `/game/geld/beurs`,
`/game/geld/stromen`, `/game/casino/roulette`, `/game/jij`, `/game/jij/uitrusting`. Oude adressen (`#crimes`, `#jail`,
`#verblijf`) sturen door. Bladen zijn geen adres; de terugknop sluit ze wel.

### 3.2 Telefoon (390 × 844)

HUD 60 px plakt bovenaan, doelstrook 44 px eronder (verdwijnt bij omlaag scrollen), dan de tabs van de plek (44 px),
paginakop, inhoud met 16 px marge, tabbalk 64 px plus veilige rand. Op lage schermen (`max-height: 500px`, ook bij 200%
zoom) scrolt de HUD mee en blijft alleen de tabbalk staan. `scroll-padding` houdt focus vrij van de vaste balken.

**Stippen**: messing = hier staat iets klaar; rood met getal = moet nu (in de bajes, aanhouding, bendegevecht). Per tab
hooguit één. Start krijgt er nooit een; geen stip voor reclame of lidmaatschap. De bel telt ongelezen meldingen.

### 3.3 Computer (1440 × 900)

Zijbalk van 244 px: logo, vijf plekken (de open plek klapt uit met zijn onderdelen), dan het blok **"Klaar voor je"**
(hooguit drie regels: training klaar, kas vol, deposito klaar, elk met één klik naar de plek), onderaan Naar de stad (met
slotje en "Wat is dit?" voor gratis spelers) en Verhaal. HUD van 68 px over de volle breedte met het doel erin. Inhoud
hooguit 1120 px; detail als paneel van 400 px rechts. Tussen 640 en 1023 px de telefoonindeling met rasters in twee
kolommen. Sneltoetsen `1` tot `5` en `/` voor zoeken, uit zolang een tekstveld of minigame focus heeft, uit te zetten.

### 3.4 Altijd in beeld (HUD)

| Onderdeel | Telefoon | Computer | Tik |
|---|---|---|---|
| Portret met ring | 44 px, ring = voortgang naar de volgende rang | 48 px plus rang en naam | Jij → Uitrusting |
| Contant (zwart) | bedrag in `--zwart`, eronder "bank € 80.000" | eigen vak "contant" | Geld → Bank |
| Bank | onder contant | eigen vak met bank-icoon in tekstkleur | Geld → Bank |
| Energie | `112/156` en meter van 46 px | meter 96 px | blad Bijkomen |
| Sterren | vijf stippen in de hittekleur van het aantal | plus woord ("licht gezocht" tot "klopjacht") | blad Gezocht |
| Gezondheid | onder 60%: rode regel in het energievak | idem | blad Kliniek |
| Doel | doelstrook | vak in de HUD | waar het doel gehaald wordt |
| Bel | badge met aantal ongelezen | idem | postvak |

De toegankelijke naam begint met de zichtbare tekst; uitleg staat erachter in een verborgen `span` ("Contant, zwart geld:
€ 3.100"), nooit een `aria-label` dat het getal vervangt. HUD-vakken werken alleen tekstknopen bij; niets met focus wordt
vervangen.

**Volgende doel**: één regel uit `volgendDoel(S, T)` (`klik/src/kern/doel.js`), volgorde uit 01 §2.1: bajes of kliniek >
kas vol > dagdoel bijna af > promotie binnen 10% > nieuwe klus vrij > goedkoopste nuttige aankoop. Vorm:
`{ id, tekst: 'Word Dief', sub: 'nog 380 XP', voortgang: 0.58, naar: '/game/straat/klussen' }`.

### 3.5 Meldingen

| Soort | Waar | Hoelang |
|---|---|---|
| **Uitslag** | melding onderin (telefoon boven de tabbalk, computer rechtsonder), bedrag in de HUD telt mee | 6 s |
| **Iets is klaar** | melding, stip, regel in "Klaar voor je" | 6 s |
| **Fout** | melding bij de plek waar het misging | 8 s |
| **Terwijl je weg was** | alleen postvak en Start | |
| **Keuze nodig** (controle, wraak, uitnodiging) | venster, het enige soort venster | tot je kiest |
| **Groot moment** (promotie, bajes, ontsnapt) | volledig scherm, één keer | tot je tikt |

Instelbaar 6 s / 15 s / tot ik sluit; pauze bij hover en focus; sluitknop van 44 px. Hooguit twee tegelijk (telefoon één
boven de tabbalk als er een blad open is); de derde gaat naar het postvak. Alles staat ook in het postvak (laatste 100,
per dag). Een melding heeft hooguit één knop die ook elders bestaat (Ongedaan maken staat ook in het postvak, Nu laden in
Instellingen), en blijft dan staan tot je hem sluit. Wie moet kiezen, krijgt een venster.

**Aankondigen**: twee lege regio's staan vanaf het laden in de pagina: `#sr-status` (`role="status"`) en `#sr-alarm`
(`role="alert"`). Alles gaat via `OW.zeg(tekst, {alarm})` met 150 ms vertraging en ontdubbeling. De zichtbare meldingen
zijn zelf geen live-regio. Alarm alleen voor: opgepakt, gezocht omhoog, betaling mislukt, verbinding weg. Aftellers worden
nooit per seconde voorgelezen.

Vorm: `OW.meld({ soort: 'winst'|'verlies'|'info'|'fout', titel, tekst, ico, naar?, actie?: {tekst, doe} })`.

### 3.6 Toestanden van de speler

| Toestand | In de interface |
|---|---|
| Gezocht (1-5) | sterren in de hittekleur; vanaf 3 een dunne rode rand boven de HUD; klussen tonen "−x kans door hitte"; blad Gezocht met Onderduiken, Omkopen, dossiers, beslag |
| In de bajes | tab Straat heet **Bajes** (tralies, rode stip met de tijd) met borg, ontsnappen, werken in je cel, verhoor; Casino toont de teller; Start, Geld en Jij werken |
| Kliniek | idem met de kliniek |
| Ondergedoken | HUD "Ondergedoken, nog 42 min"; klussen, dealen en witwassen op slot met die reden |
| Minigame of casinoronde | HUD en tabbalk weg (schil van 02 §4); "Pauze" altijd zichtbaar |
| Geen verbinding | grijze balk bovenaan: "Geen verbinding. Je kunt doorspelen; we bewaren alles en versturen het zodra je weer online bent." Knoppen die de server nodig hebben uit met "Kan alleen online" |

---

## 4. Schermen

Elk scherm: onderdelen (als de plek ze heeft), paginakop met één `h1` en één zin, dan het belangrijkste. Leeg = `.leeg`
met icoon, wat hier komt, de goedkoopste eerste stap met echte getallen en één knop; nooit vóór het antwoord van de
server. Laden: onder 1 s niets; serveracties houden de knop ingedrukt, na 400 ms een draaier ín de knop; na 2 s een
geraamte in de echte opbouw; na 8 s "Dit duurt langer dan normaal."; na 30 s het foutvak met "Opnieuw proberen".
Pagina's die alleen de spelstand lezen tekenen meteen.

**Sloten**: een dicht ding houdt naam, icoon en leesbare tekstkleur; het slot is een icoon plus een chip met de eis
("Dief", "€ 4.000 wit", "High roller"). Nooit doorzichtigheid. Tik opent een blad: wat het is, hoe ver je bent ("Nog 380
XP, ongeveer 30 klussen"), één knop. Alleen sloten van de volgende twee rangen zijn zichtbaar, de rest als één regel.

### 4.1 Start (`start.html`)

Straatbeeld met groet, status en twee chips (dag, woning); kaart "Doe een klus" met de beste klus voor je energie;
"Klaar voor je" (ophalen met één tik, verdwijnt als het leeg is); "Loopt nog"; "Je geld"; rangkaart; kaart naar de
Pixelstad. Telefoon één kolom; computer straatbeeld over de breedte, daaronder 1,65 : 1. Energie op → de klus-kaart wordt
"Je energie is over 38 minuten weer bruikbaar" met Trainen en Casino. Langer dan een uur weg → bovenaan "Terwijl je weg
was" met "Alles ophalen". Groet volgt het echte dagdeel.

### 4.2 Straat → Klussen (`misdaden.html?open=klus`)

Schakel "Kan nu 7 · Alles 12" (met aantallen), sorteren apart (kans, buit per energie, wachttijd), energie-chip. Lijst
per soort met het gevolg bij mislukken in de kop. Rij: icoon, naam, buit, energie, eventueel wachttijd of inleg, rechts
de kans in kleur met het woord "kans". In "Alles" staan rangen boven je ingeklapt per rang, rangen ver onder je onder
"Oudere klussen". Keuze per speler onthouden.

**Klusblad**: plekbeeld met chip, één alinea sfeer, vakken Kans / Buit / Kost, keuze als radiogroep ("Speel het: slot
openen" met bandbreedte, "Snel doen" met kans −6 en 80% buit), één regel risico, hoofdknop **Beginnen** of **Doe de
klus**. Telefoon blad van onderen (max 88%), computer vast paneel van 400 px rechts met een messing streep op de rij.
**Uitslag** in hetzelfde blad: kop van één of twee woorden (uitroepteken alleen bij een echte gebeurtenis: "Schone
klus!", "Gepakt!"), buit die optelt, XP, hitte, knoppen "Nog een keer" en "Volgende klus". Geen formules: "70%. Met het
spel 55 tot 85%." met "Waarom?" voor wie de berekening wil.

### 4.3 Straat → Werk, Auto's, Huurmoord

| Onderdeel | Indeling | Toestand |
|---|---|---|
| Werk | "Baantje" (kaart met teller) en "Dealen" (buurten met prijs en risico) | baantje loopt → teller en "Stoppen" |
| Auto's | Stelen · Garage · Verkopen als schakel; garage als raster van autokaarten (16:9, naam, waarde, staat) | garage vol → "Verkoop of sloop er een" |
| Huurmoord | contracten als klusrijen, blad met methode als radiorijen | wraak open → rode balk met teller |

### 4.4 Geld → Bank (`bank.html`) en Beurs

**Bank**: saldokaart (op de bank en belegd, met gestapelde balk en legenda), acties Overboeken · Vastzetten ·
Witwassen · Lenen (Lenen met slot-chip tot Luitenant), "Je beleggingen" in het kort, deposito's met teller, "Wat levert
€ 10.000 per dag op?" (Waar · Per dag · Risico als chip met woord), laatste bewegingen met "Alle geldstromen".
"Op de bank is je geld wit en veilig. Zwart geld komt hier alleen via witwassen." Opnemen naar contant bestaat niet (01 §9.1).

**Beurs**: portefeuille bovenaan, filter Alles · Mijn · Aandelen · Crypto, lijst met per rij code en naam, koers,
vonklijntje van 24 uur, bezit en dag% (kleur plus pijl). Memecoins in een eigen blok met het woord "gokken" en hun
leeftijd. Detail als blad (telefoon) of kolom naast de lijst (computer): koers, periode 1 u / 1 d / 7 d / 30 d, grafiek,
nieuws, "Kans op verlies na een week: ongeveer 1 op 3", jouw positie, Kopen en Verkopen vast onderin.

**Grafiek** (`klik/src/ui/grafiek.js`, ±250 regels, geen bibliotheek): SVG, uitdunnen met LTTB tot 1 punt per 2 px,
vaste pixelmaat met `ResizeObserver` (geen `preserveAspectRatio="none"` in de bouw), as alleen hoogste en laagste waarde
en begin- en eindtijd, groen als de periode hoger eindigt. Slepen met `touch-action: pan-y` toont koers en tijd onder de
vinger; toetsen ←/→, Home, End. Nieuwe koers: alleen het `d` van lijn en vlak opnieuw. `aria-hidden` op de tekening, een
zin ernaast en "Toon als tabel".

**Bedragblad** (één component voor storten, overboeken, vastzetten, lenen, kopen, verkopen): veld met €,
`inputmode="decimal"`, begrijpt `2,5m`; snelbedragen 25% · De helft · 75% · Alles (met het echte maximum erin);
onder het veld de uitkomst in euro's (wat je krijgt, kosten, wanneer); knop met werkwoord en bedrag ("Zet € 25.000
vast"). **Bevestigen** alleen als tweede stap in hetzelfde blad, bij een bedrag ≥ 50% van de bron én ≥ 0,5 × I(r), bij
kosten of verlies die niet terug kunnen ≥ 0,1 × I(r), of bij hoog risico (memecoin, woekeraar). Koers bij uitvoeren meer
dan 1% anders → "De koers is net veranderd, nu € 12,95. Toch kopen?".

### 4.5 Geld → Bezit, Witwassen, Geldstromen

| Onderdeel | Indeling | Toestanden |
|---|---|---|
| Bezit | "Wat je bezit oplevert per dag", dan Zaken (aantal/max, kas-meter, "Kas ophalen € 8.120"), Panden, Woning, Auto's; zaakgebeurtenissen bovenaan | kas vol → messing rand; geen zaken → echte prijs van de goedkoopste |
| Witwassen | routes als rijen: kosten, duur, dagplafond, risico; één lijst "Lopend" | plafond bereikt → "Morgen om 05:00 weer € 25.000" |
| Geldstromen | drie getallen (vandaag in, uit, vermogen), chips per soort, per dag; telefoon `.tabel--stapel`; 50 regels per keer | gratis 7 dagen terug, VIP 30, HR 90 |

### 4.6 Casino (`casino.html`)

Kop met "Je speelt met spelgeld" en 18+; "Verder spelen"; casinokaart (niveau, netto deze sessie, speeltijd); spellen per
soort (Kasten, Snel, Aan tafel) als kaarten met beeld 16:10, naam, terugbetaling en schommeling (drie streepjes plus
verborgen woord). Dicht spel: slot-icoon en chip "High roller" op het beeld, gewone tekst eronder ("Zelfde kansen, een
extra tafel"). Telefoon twee kolommen, computer vier. **Spelscherm**: bord, balk onderin met saldo, inzet, hoofdknop,
snelheid, geluid; uitleg in "Zo werkt het"; HUD weg. Grens bereikt → kaart zonder knop om door te spelen.

### 4.7 Jij (`jij.html`) en Uitrusting (`karakter.html`)

**Jij**: zie §3.1. **Uitrusting**, tab Kleding: paspop (naam, achtergrond, 2D/3D, tien plekken als vakken met
zeldzaamheidsstreep, "Uiterlijk aanpassen"), "Wat je outfit doet" (meter per effect tot het plafond, nadelen in rood,
setvoortgang, bewaarde outfits), kast (tabs per plek, "Jouw kast / Winkels", raster van stukken). Telefoon onder elkaar,
computer 330 / rest / 300. Stuk aanklikken → blad met kleurvarianten en effect vóór en na. Tab Wapens: dezelfde vakken en
effecten; tab Kisten: kisten (VIP en HR) met de kans per zeldzaamheid. Geen "perks" of "nerfs".

### 4.8 Jij → Trainen en bijkomen, Familie, Ranglijst, Profiel en instellingen

| Onderdeel | Indeling |
|---|---|
| Trainen en bijkomen | plekken tegelijk (1/2/3) met teller; 8 vaardigheden met niveaumeter en "Train 25 min"; Bijkomen: koffie, broodje, sauna, weekendje weg; kliniek |
| Familie | geen familie: twaalf families met wapen, sfeerregel, eis; in een familie: wapen en jouw familierang, familieklussen van vandaag, leden, oorlog |
| Ranglijst | Week / Altijd en Gratis / VIP / High roller / Alles; top 50 per pagina; jouw rij plakt onderaan; knop "Naar mij"; geen NPC's |
| Profiel en instellingen | profielkaart, codes, thema, tekstgrootte (normaal, groot, groter), minder beweging, ruime timing, tikken in plaats van vasthouden, meldingsduur, geluid per kanaal, trillen, latentietest; alles ook vóór het inloggen te kiezen |

### 4.9 Lidmaatschap (`lidmaatschap.html`)

Menukaart S Gratis (tin), M VIP (zilver op eigen ondergrond), L High roller (goud op fluweel, lint "Beste keuze", "Voor
€ 2 per maand meer dan VIP." uit `LID`). Letter en kaart groeien per maat. **Eén hoofdknop: "Word High roller"** in
messing; VIP een gewone knop; Gratis "Dit heb je nu". Telefoon HR eerst. Drie geruststellingen, tabel "Alles naast
elkaar" als echte tabel met onderschrift en "ja/nee" in tekst. **Zonder drammen** (`OW.aanbod.mag()`): ongevraagd hooguit
één vermelding per dag, niet in de eerste drie dagen, niet na verlies, arrestatie of een mislukte klus, nooit in een
minigame; weigerknop heet "Niet nu"; drie keer Niet nu op hetzelfde onderdeel → daar niet meer ongevraagd. Opzeggen even
makkelijk te vinden als afsluiten.

### 4.10 Bajes, Gezocht en minigames

- **Bajes**: illustratie celdeur met je personage, teller groot, rijen Borg betalen, Ontsnappen (kans, minigame), Werken
  in je cel, Verhoor.
- **Gezocht**: uitleg per ster in één zin, hittemeter met "zakt 1 per 2 min", Onderduiken, Omkopen, dossiers, beslag.
- **Minigames** (schil van 02 §4 en ontwerp 04): uitleg in één zin met plaatje, **Beginnen** en **Overslaan** bij elk spel;
  aftellen 3-2-1; tijdens het spel alleen tijd, score en **Pauze** (Escape en P) met Verder, Uitleg, Overslaan, Opgeven;
  overslaan tijdens het spel geeft hetzelfde als vooraf; na pauze weer 3-2-1. Knoppen minstens 56 px. Elke veeg- of
  sleepbeweging heeft knoppen. Startknop pas actief als alles geladen is ("Klaar?"). Uitslag in het klusblad.

---

## 5. Componenten

Klassen in `proto/componenten.css`, naar `klik/src/css/30-componenten/`. Toestand via ARIA (`aria-current`,
`aria-pressed`, `aria-selected`, `aria-checked`, `disabled`), anders `is-*` met blok.

| Onderdeel | Klassen | Varianten | Regels |
|---|---|---|---|
| Knop | `.knop` | `--hoofd`, `--stil`, `--gevaar`, `--geld`, `--groot` (52), `--klein` (36, raakvlak 44), `--icoon`, `--breed`; `[disabled]`, `.is-bezig` | Tekst zegt wat er gebeurt. Eén hoofdknop per scherm of blad. Beweegt alleen met `transform`. Uitgeschakeld: effen vlak, tekst-2, reden ernaast |
| Kaart | `.kaart` | `--ruim`, `--klik`, `--hr`, `--vip` | Eén onderwerp per kaart |
| Getal | `.stat` | `__getal--groot` | Label boven, uitleg onder |
| Lijst en rij | `.lijst`, `.rij` | `.is-gekozen`/`aria-current`, `.is-op-slot`, `.is-nieuw`; `.lijst--lang` | Rij ≥ 64 px; lange lijsten `content-visibility:auto` (alleen `--lang`) |
| Tabs | `.tabs`, `.tab` | `.tabs--plek` (telefoon: verdelen, niet schuiven) | Naar een eigen adres: `<nav>` met `aria-current="page"`. Op dezelfde plek: `tablist`/`tab`/`tabpanel` met pijltjes |
| Schakel | `.schakel` | met aantal in `small` | Twee of drie keuzes die elkaar uitsluiten |
| Chip | `.chip` | `--geld --gezocht --energie --messing --zwart --vip --hr --slot` | Toestand of eis; klikbaar alleen als `button` |
| Stip, badge | `.stip`, `.stip--nu`, `.badge` | | Zie §3.2 |
| Sterren | `.sterren[data-n]` | | Kleur per aantal uit `--hitte-*` |
| Zeldzaamheid | `.zeld--*`, streep `--z` in `.vak` | | Altijd met naam en vormteken |
| Meter | `.meter > i` met `--w` (0 tot 1) | `--dun --dik --messing --energie --geld --gezocht --plafond` | Schuift met `translateX` |
| Teller | `.teller` | `--klaar`, `--lang` | Tabelcijfers; per seconde onder een uur |
| Melding | `.meldingen`, `.melding` | `--winst --verlies --info` | §3.5 |
| Blad | `.blad`, `.scherm-donker` | `--midden`, `--vast` | Op `<dialog>` met `showModal()`; focus naar de kop, Escape sluit, focus terug naar de opener (of de `h1`); vegen heeft een sluitknop |
| Veld | `.veld`, `.invoer`, `.invoer-groep` | `.is-fout` | Label zichtbaar; fout eronder met `aria-describedby` en `aria-invalid`; 16 px |
| Snelbedrag, stapper, schakelaar | `.snelbedrag`, `.stapper`, `.schakelaar[role=switch]` | | Relatieve snelbedragen |
| Tabel | `.tabel-wrap`, `.tabel`, `.r` | `--stapel` | Getallen rechts met tabelcijfers; `<th scope>`, `aria-sort` |
| Leeg, laden, fout, tip | `.leeg`, `.skelet`, `.foutvak`, `.tipvak` | | §4 |
| Schil | `.app`, `.zijbalk`, `.zijbalk__klaar`, `.hud`, `.doelstrook`, `.tabbalk`, `.paginakop`, `.terug`, `.hierna`, `.naar-inhoud` | | Eén keer in `klik/src/ui/schil.js` |

---

## 6. De eerste vijf minuten

Doel: na vijf minuten heeft de speler een personage, twee klussen gedaan, iets opgehaald en weet hij zijn volgende doel.

| Tijd | Wat de speler ziet | Wat hij doet |
|---|---|---|
| 0:00 | **"Wie ben jij?"**: één scherm, personage groot (45% van de hoogte), acht kant-en-klare personen (gemengd figuur, huid, leeftijd; de eerste is gekozen), snelle keuzes huid, kapsel, haarkleur, baard, dobbelsteen "Nog 8 andere", knop **Alles aanpassen** (volledige maker van 06, Terug brengt je hier). Onder de hoofdknop: "Tot morgen 14:05 kun je alles gratis veranderen bij Jij → Uitrusting." | kiest of past aan, tikt **Zo ga ik de straat op** |
| 0:40 | Start, met de kaart "Doe een klus" groter: "Ome Joop heeft een klusje voor je." en Zakkenrollen op de Dam | "Doe deze klus" |
| 0:50 | Klusblad met tipvak: "Speel het spel voor een betere kans. Lukt het niet, dan is het geen ramp: je krijgt alleen een boete." | Beginnen |
| 1:00 | Minigame met uitleg en plaatje | speelt 8-20 s |
| 1:20 | Uitslag in het blad, bedrag telt mee in de HUD, ring loopt; één wijzer: "Bovenin zie je altijd je geld, je energie en je doel." | Volgende klus |
| 2:30 | Tweede klus; bij de eerste mislukking een wijzer over hitte en sterren | |
| 4:00 | Promotie naar Straatschoffie: het grote moment, met wat er open gaat en de beloning op de kaart | Pak je beloning |
| 4:20 | Start: "Klaar voor je: startgeld ophalen", doel "Start je eerste training" | |
| ±7:00 | Na de eerste vlucht: achtergrond kiezen (met voor- en nadeel) | |

Geen rondleiding, geen startoutfit, geen achtergrond en geen geluidskeuze op het eerste scherm. Kleding is eerst T-shirt,
spijkerbroek en sneakers. **Uitleg op het moment**, in twee vaste vormen: een **tipvak** bovenaan een onderdeel dat net
opengaat ("Nieuw: Training. Hier word je blijvend beter.", weg met "Begrepen"), en een **wijzer** (klein ballonnetje, geen
donker scherm) bij de eerste keer dat een begrip ertoe doet (energie, wachttijd, kans, hitte, zwart, wit, bajes). Samen
hooguit één tegelijk en drie per sessie; onthouden in `S.gezien`. Elk begrip heeft een vraagteken dat een blad met twee of
drie zinnen opent. Alles terug te vinden via "Uitleg opnieuw tonen". Meten: `maker_tijd` (mediaan ≤ 60 s),
`maker_vol`, reg → eerste klus binnen 90 s.

---

## 7. Teksten in de interface

Toon en woorden volgen ontwerp 08 §6 met deze aanvulling (bron voor het controlescript: `public/js/teksten/woorden.js`):

| Begrip | Zo | Niet |
|---|---|---|
| een misdaad die je doet | klus, menu Klussen | misdaad (in het spel), crime |
| plek waar je vastzit / de straf | de bajes / cel ("4 minuten cel", "je cel") | gevangenis, jail |
| opgepakt worden | gepakt (uitslag), opgepakt (zin) | |
| geld | contant, zwart geld, wit geld, witwassen | cash, zwartgeld |
| lidmaatschap | Gratis, VIP, High roller | High Roller, HR in tekst |
| niveau van vaardigheid of zaak | niveau; rang heeft stappen ("stap 3 van 5") | level, lvl |
| verbeteren | verbouwen, verbeteren | upgrade |
| beloning | ophalen | claimen |
| casino | winst, geld terug, rondecode | cashback, seed, win |
| eerste scherm | Start | Dashboard, Overzicht |
| familieopdracht | familieklus (missie alleen in Pixelstad en verhaal) | |

**Vaste werkwoorden**: Beginnen (minigame), Nog een keer, Overslaan, Opgeven, Sluiten, Terug, Annuleren, Ophalen. Nooit OK,
Ja of Nee. Knoppen onbepaalde wijs of gebiedend met bedrag: "Geld storten", "Haal € 1.840 op". De melding herhaalt het
werkwoord ("Opgehaald: € 1.840").

| Plek | Regel | Voorbeeld |
|---|---|---|
| Fout | wat niet kan, hoeveel je tekortkomt of wanneer het wel kan, waar je het oplost | "Je hebt 7 energie en dit kost 12. Over 5 minuten kan het." |
| Leeg | wat hier komt, de goedkoopste eerste stap met echte getallen, één knop | "Je hebt nog geen zaak. De goedkoopste is een snackbar van € 4.000." |
| Op slot | wanneer het opengaat en hoe ver je bent | "Gaat open bij Dief. Je hebt nog 380 XP nodig, ongeveer 30 klussen." |
| Bevestiging | titel als vraag, wat je kwijtraakt met getallen, beide knoppen noemen hun uitkomst | "Villa verkopen?" [Verkopen voor € 80.000] [Houden] |
| Melding | eerst wat er gebeurde; één zin zonder punt; hooguit 90 tekens | "€ 500 gestort op je bank" |

Niet: gedachtestreepjes, uitroeptekens behalve in de kop van een echte gebeurtenis, "Oeps", "Succes!", drieslagen, "niet
alleen ... maar ook", Engelse woorden waar Nederlands kan, "u" (behalve personages in een gesprek), "4m 05s", "3-20".
Leestekens: ’ en “ ”, … alleen bij laden, bereik met "tot".

**Controlescript** `scripts/tekst-check.js` (zonder pakketten, in `npm test`) leest dezelfde regels
(`public/js/teksten/regels.js`) als `site-check.js` van ontwerp 08. Fouten: streepjes, verkeerd minteken, woorden uit de
kolom "Niet", schrijfwijze, reclametaal, u-vorm, tijd als "4m", bereik met streepje, `!!`, emoji, woorden van vier
hoofdletters buiten VIP, XP, FIOD, BMW, overgebleven `{x}`, `undefined` of `NaN`. Waarschuwingen: zin > 25 woorden,
melding > 90 tekens, drieslag, woorden buiten OpenTaal en de eigen woordenlijst. Uitzonderingen met reden in
`uitzonderingen.json`. Eerste week alleen rapporteren met een stand die alleen mag dalen; daarna blokkeert het per pagina
die is omgebouwd. Alle spelerteksten komen in `public/js/teksten/*.js` met sleutels.

---

## 8. Toegankelijkheid

| Eis | Hoe |
|---|---|
| Norm | WCAG 2.2 AA voor spel en site; registreren, inloggen, lidmaatschap, betalen, opzeggen en account verplicht AA met toegankelijkheidsverklaring op `/toegankelijkheid` |
| Contrast | gemeten per tokenpaar in beide thema's (§2.2) |
| Raakdoelen | ≥ 44 × 44 px in HUD, tabbalk, vensters, minigames; kleine knoppen krijgen een raakvlak via `::after`; ≥ 8 px tussen doelen |
| Toetsenbord | "Naar de inhoud" als eerste tabstop; bij elke route titel "Pagina · Onderwereld", focus naar de `h1`; vensters op `<dialog>`; echte tabs met pijltjes; spelgebeurtenissen (controle, arrestatie) wachten als je typt, een venster open hebt of speelt |
| Focus | `outline: 2px solid transparent` plus ring `--focus` (2 px grond, 2 px `--focus-kleur`); in de contrastmodus `Highlight`; focus valt nooit onder een vaste balk (`scroll-padding`) |
| Schermlezer | één `h1`; naam begint met zichtbare tekst; stippen en badges met verborgen tekst; iconen `aria-hidden`; meters `role="meter"`; twee live-regio's (§3.5); grafiek als zin plus tabel; uitslag in `role="status"` |
| Uitleg | nooit alleen in `title=`; een knop "?" opent een toggletip die blijft staan en met Escape sluit |
| Beweging | §2.7; niets knippert vaker dan 3× per seconde; zwaailicht ≤ 2 Hz en < 25% van het speelveld |
| Tijd | meldingen instelbaar (§3.5); wachttijden buiten het spel zijn geen tijdslimiet; minigames hebben pauze en overslaan; **Ruime timing**: tempo × 0,75 en vensters × 1,5, hoogste uitslag "Goed"; doelen die "Perfect" eisen krijgen een alternatief |
| Invoer | geen vegen of vasthouden zonder knop; "Tikken in plaats van vasthouden"; toetsen op `e.code`; spatie op een knop in de spelbalk is geen spelactie; crashspel met automatisch uitbetalen |
| Tekstgrootte | rem; "Groot" en "Groter"; 200% zoom op 1280 px zonder zijwaarts scrollen; geen vaste hoogte op tekst |
| Kleur niet alleen | icoon, woord of teken bij elke kleur |
| Taal | `lang="nl"`; getallen in Nederlandse notatie |

---

## 9. Eén familie: Pixelstad en website

### 9.1 HUD van de Pixelstad (details in ontwerp 05 §10)

Dezelfde `tokens.css`, `iconen.svg` en onderdelen. HUD-vlakken boven 3D op een plaat van `--bg-diep` op 90% (bij 82% zakt
gevaar onder 4,5), zonder `backdrop-filter`. Zelfde vakken, sterren en meldingen als het klikspel. Panelen in gebouwen
zijn `.blad` met hetzelfde scherm als in het klikspel. Knoppen in de stad rond, 56-72 px, actieknop met messing rand,
label in zinsletter ("Praat", "Open", "Pak"). De telefoon-app in de stad gebruikt `.lijst`, `.rij` en de tabs. De
belichting van de stad gebruikt de lucht-tokens; schaduwen trekken naar de grachttint, lichten naar lantaarngeel
#F6C26B. Stadsdelen op de kaart: Grachtengordel #B9785A, Domstad #D9A441, Maashaven #7FA3BC, water #2F5E73.

### 9.2 Website (details in ontwerp 08 §3)

Zelfde tokens (thema Nacht vast), letters, iconen en onderdelen; daarnaast alleen `site.css` voor kop, tabbalk, banner en
voet. Het neonoranje #FF7A1A verdwijnt ook van de site.

| Tab | Icoon | Kleur |
|---|---|---|
| Spel | gleufhoed | `--messing` |
| Pixelstad | stad | `--deel-stad` |
| Verhaal | pizzadoos | #F58350 (alleen op de site) |
| Misdaden | koevoet | `--deel-straat` |
| Casino | fiche | `--deel-casino` |
| Families | zegelring | `--deel-familie` (= `--deel-jij`) |
| Lidmaatschap | bekers | `--hr` op `--hr-vlak` |
| Hulp | reddingsboei | `--tekst-2` |

De tabkleur kleurt alleen de streep, het icoon en de bannerrand; knoppen blijven messing. Banners uit de bouwdoos (§2.5).

---

## 10. Css-systeem

**Lagen**, eerste regel van elke bundel (ook `mg.css` en `casino.css`):
`@layer reset, tokens, basis, opbouw, schil, componenten, schermen, spellen, hulp, oud;`
`!important` alleen in `hulp`. Met lagen wint een latere laag altijd, ongeacht specificiteit: **schermregels die beelden of
binnenste elementen raken gebruiken een kindselector** (`.klus-detail__plek>svg`, `.spel__tekst>span`); anders blazen
ze iconen op of verbergen ze onderdelen (beide gebeurd in het prototype).

```
klik/src/css/
  00-lagen.css  01-fonts.css  02-tokens.css  03-reset.css  04-basis.css
  10-opbouw.css (.stapel .cluster .raster .kolommen: vervangt inline style)
  20-schil/      app hud zijbalk tabbalk blad meldingen
  30-componenten/ één bestand per blok
  40-schermen/   start straat geld beurs casino-lobby jij uitrusting lid bajes ...
  90-hulp.css
klik/src/mg/css/ en klik/src/casino/css/  laag spellen, laden bij eerste gebruik
klik/src/oud/css/  laag oud, alleen tijdens de bouw; leeg bij de lancering
```

**Regels**: hex en `rgb()` alleen in `02-tokens.css` of onder een kopje `/* beeld */`; `z-index` alleen
`var(--stapel-*)`; breekpunten alleen 640, 1024, 1440 als `@media (width >= 1024px)`; letters in rem uit de schaal; geen
`#id`, specificiteit hoogstens (0,3,0); geen `transition: all`; geen `:has()` op delen die elke seconde veranderen.
Namen: `blok`, `blok__deel`, `blok--variant`, privé-variabelen `--_naam`. **Oud naar nieuw**: `--panel`→`--vlak`,
`--line`→`--lijn`, `--fg`→`--tekst`, `--mute`→`--tekst-2`, `--acc`→`--messing`, `--red`→`--gezocht`, `--green`→`--geld`,
`--violet`→`--zwart`, `--blue`→`--energie`, `--f-mono`→`--f-tekst` met tabelcijfers, `--cut` en `--sec-rgb` weg.

**Overzetten per scherm**: eerst het verhaal bevriezen (koers 2.1). De nieuwe schil staat er vanaf dag één. Een nog niet
overgezet scherm tekent zijn oude html in `<div class="oud">`; de bundelaar zet oude bestanden in
`@layer oud { @scope (.oud) { … } }` en het nieuwe in `@scope (:root) to (.oud)`, aan te zetten met de vlag
`"overgang": true` in `bundels.json`. Per scherm: nieuwe html en `40-schermen/<scherm>.css`, oude delen eruit,
schermafbeelding op 390 en 1440 vóór en na. Bij de lancering is `oud` leeg en de vlag uit.

**Budget** (onverpakt / brotli): tokens en fonts-css ≤ 8 KB; `klik.css` ≤ 110 KB / ≤ 20 KB; `mg.css` ≤ 40 KB;
`casino.css` ≤ 90 KB; `stad.css` ≤ 40 KB; `site.css` ≤ 50 KB. Het prototype doet schil, componenten en zeven schermen in
62 KB. **Prestatie**: geen schermvullende `mix-blend-mode`, geen `background-attachment: fixed`, oneindige animaties
pauzeren buiten beeld, `contain: layout paint` op kaarten en bladen.

**Hertekenen**: rijen met `data-id`, één keer gebouwd, bij nieuwe data alleen de velden die veranderen (`textContent`);
volgorde verandert alleen als de speler sorteert. Eén klok per seconde werkt alleen zichtbare tellers bij (boven een uur
per minuut).

---

## 11. Prototype

`docs/revamp/ontwerp/proto/`:

| Bestand | Wat |
|---|---|
| `tokens.css` | alle tokens in laag `tokens`, Nacht en Dag, dagdelen, tekstgrootte, minder beweging, `@font-face` met terugval |
| `componenten.css` | lagen reset, basis, schil, componenten, hulp |
| `schermen.css` | laag schermen |
| `iconen.svg` | 64 iconen en het woordmerk `#logo-woord` |
| `beeld.svg`, `maakbeeld.js` | gevels en kledingvoorwerpen |
| `persoon.js` | tekenaar van ontwerp 06 en de proefspeler Kees |
| `proto.js` | schil: zijbalk met "Klaar voor je", HUD, tabbalk, bladen met focus, live-regio's, `?thema=dag`, `?tekst=groot` |
| `start`, `misdaden`, `bank`, `karakter`, `casino`, `lidmaatschap`, `jij`, `index` `.html` | de schermen |
| `fonts/` | Bitter 700 NL-subset (met OFL), Schibsted 400 en 600 |
| `maak-shots.js`, `controle-contrast.js` | schermafbeeldingen met controle op zijwaarts scrollen; contrast en kleurenblindheid |
| `shots/` | elk scherm op 390 (beeld en hele pagina) en 1440, Dag-varianten, open bladen |

Bekijken: `python3 -m http.server 3117 --bind 127.0.0.1` in die map, dan `POORT=3117 node maak-shots.js start,bank`.
`?open=klus` (misdaden), `?open=overboeken` (bank), `?open=postvak` (elke pagina), `?melding=1` (Start). Alle schermen
nagekeken op 390 en 1440 in Nacht en Dag: geen zijwaarts scrollen, geen overlappende tekst. Nog niet in het prototype:
"Wie ben jij?", Beurs als eigen scherm, bajes, gezocht-blad.

---

## Raakvlakken

| Ontwerp | Ik lever | Ik heb nodig |
|---|---|---|
| 01 spel en economie | schermen voor elke regel; `volgendDoel()`; bedragblad met bevestigingsregels; beurs als lijst en detail | rangnamen, `LID`, timers en bedragen als data; per klus een plekbeeld-id; één markttik (1 of 5 min, vraag 4); "stap" binnen een rang |
| 02 techniek | lagen, bestanden, budget, css-controles, schil als vakken, `OW.meld`, `OW.zeg`, `OW.geld`, `OW.teller`, adressen, `<dialog>`-venster | router, `S.uitleg`, `S.gezien`, instellingen in de spelstand, preload, vlag `overgang` in de bundelaar |
| 04 minigames en 07 casino | spelschil (pauze, overslaan, Ruime timing), knopmaten, uitslag in het klusblad, lobby, winstregel | per spel uitleg van één zin en een plaatje; knoppen voor elke veegbeweging; terugbetaling en schommeling als data |
| 05 stad | HUD-regels, platen van 90%, panelen als `.blad`, belichting met lucht-tokens, kaartkleuren | plek van HUD-vlakken; de telefoon-app in dezelfde lijsten |
| 06 personage en kleding | "Wie ben jij?" als ingang, Uitrusting met tabs Kleding · Wapens · Kisten | acht voorbeeldpersonen als data, `persoon.js` met `beeld: 'heel'|'buste'|'stuk'`, voorwerpen met randlicht |
| 08 website | tokens, letters, één sprite, banners uit de bouwdoos, tabkleuren, woordenlijst en regels voor één controlescript | §3.1 (tweede sprite), §3.3 en §7.2 (banners als schermafdruk) en §6.3 (bedragnotatie, vraag 1) aanpassen; eindredactie van §4, §6 en §7 |

---

## Bouwvolgorde

1. **Fundament** (0,5 dag): `public/fonts/` (Bitter 700 NL-subset, Schibsted 400 en 600, OFL-bestanden),
   `klik/src/css/00-lagen.css` tot `04-basis.css`, `90-hulp.css`, sprite `klik/src/ui/iconen.svg`;
   `scripts/kleur-check.js` (uit `controle-contrast.js`) en `tests/eenheid/css.test.js` met de regels van §10.
2. **Schil** (2 dagen): `klik/src/ui/schil.js` (zijbalk met "Klaar voor je", HUD, doelstrook, tabbalk, bel, postvak,
   meldingen, live-regio's), `20-schil/*`, `klik/src/ui/venster.js` op `<dialog>`, `klik/src/kern/doel.js`,
   `kern/geld.js`, `ui/teller.js`, `ui/klok.js`; router met de adressen van §3.1.
3. **Start en Klussen** (2 dagen): `paginas/start.js`, `straat-klussen.js` met klusblad en uitslag;
   `40-schermen/start.css`, `straat.css`; bouwdoos `scripts/beeld/` met de eerste plekbeelden.
4. **Eerste minuut** (1 dag, met 06): `paginas/wie-ben-jij.js`, tipvak en wijzer (`ui/uitleg.js`), promotiemoment.
5. **Geld** (2,5 dagen): `geld-bank.js`, `geld-beurs.js`, `ui/grafiek.js`, `ui/bedragblad.js`, `geld-bezit.js`,
   `geld-witwassen.js`, `geld-stromen.js`; `40-schermen/geld.css`, `beurs.css`.
6. **Jij** (2 dagen): `jij.js` (lijst met zoeken), `jij-uitrusting.js`, `jij-conditie.js`, `jij-familie.js`,
   `jij-ranglijst.js`, `jij-lid.js`, `jij-instellingen.js`; `40-schermen/jij.css`, `uitrusting.css`, `lid.css`.
7. **Casino-lobby en spelschil** (1 dag): `casino-lobby.js`, `casino/css/`.
8. **Werk, Auto's, Huurmoord, Bajes en Gezocht** (2 dagen).
9. **Teksten en geluid** (1,5 dag): `public/js/teksten/*`, `scripts/tekst-check.js`, `geluid.js`.
10. **Website en stad-HUD** op tokens en componenten (bij 08 en 05).
11. **Afwerking**: minder beweging, grote tekst, toetsenbord, schermlezer, Ruime timing, oude css leeg.

---

## Hoe we testen dat het af is

1. `node scripts/kleur-check.js` geeft "Alles in orde": tekstparen ≥ 4,5, randen en focus ≥ 3, HUD-afstand ≥ 7 en
   plekkleuren ≥ 5 bij normaal zien, deuteranopie, protanopie en tritanopie, in Nacht en Dag.
2. `tests/eenheid/css.test.js`: geen hex of `rgb()` buiten tokens en `/* beeld */`, `!important` alleen in `hulp`,
   `z-index` alleen stapel-tokens, breekpunten alleen 640/1024/1440, `font-size` alleen uit de schaal en ≥ 0,75rem, geen
   `transition`/`@keyframes` op andere eigenschappen dan transform en opacity, bundels binnen budget, `oud` leeg.
3. Playwright op elk adres van §3.1, op 390 × 844 en 1440 × 900, in beide thema's en met "Groter": `scrollWidth ===
   innerWidth` (behalve binnen `.tabel-wrap`), geen tekst die andere tekst overlapt, geen icoon groter dan zijn vak,
   geen consolefouten. Schermafbeeldingen naar `tests/ui/shots/` naast de vorige versie.
4. Subtabs op 390 px passen zonder schuiven (som van de breedtes ≤ binnenruimte); met "Groter" mag de rij schuiven.
5. Elk klikbaar element ≥ 44 × 44 px (met `::after`), behalve links in lopende tekst.
6. Toetsenbord: van Start met Tab, Enter en Escape een klus doen, een deposito vastzetten en een stuk aantrekken; focus
   altijd zichtbaar, nooit onder een vaste balk, terug naar de opener na elk venster; ook met
   `emulateMedia({forcedColors:'active'})`.
7. `ariaSnapshot()`: elke knop en link heeft een naam; HUD-naam begint met de zichtbare tekst; precies één `role=alert`
   en één `role=status` bij het laden; na "Snel doen" staat de uitslag binnen 2 s in `#sr-status`.
8. Met `prefers-reduced-motion` duurt geen animatie langer dan 120 ms en is er geen oneindige animatie buiten het speelveld.
9. Op een telefoonviewport met 4× CPU-vertraging: tik tot zichtbare reactie < 100 ms (INP), HUD-tik < 2 ms stijlberekening,
   CLS ≤ 0,05 op Start, Klussen, Bank en Uitrusting, geen frame boven 50 ms tijdens een promotie.
10. Nieuw account: "Wie ben jij?" → eerste klus binnen 90 s zonder één venster met alleen informatie; promotie en
    training binnen 5 minuten voor een speler die alles leest.
11. `scripts/tekst-check.js` zonder fouten op alle omgebouwde pagina's; een lezer van 08 loopt §4, §6 en §7 na.
12. In de bajes heet de tab Straat "Bajes" en werkt de tabbalk; na vrijlating weer Straat.

---

## Vragen voor de eigenaar

1. **Bedragen**: `€ 250` met een vaste spatie of `€250` zonder? Advies: met spatie (zo schrijft de Taalunie het, en
   afbreken kan niet meer). De site volgt dezelfde keuze.
2. **Geluid**: standaard aan (op 60%, alleen effecten, geen muziek) of uit? Advies: aan.
3. **Licht thema** bij de lancering aanbieden, of eerst alleen donker? Advies: aanbieden, standaard donker.
4. **Letter**: Bitter voor koppen (warm, Nederlands) of de oude smalle blokletter terug? Advies: Bitter.
5. **Bedrijfsgrootte** (aantal medewerkers en jaaromzet), voor de Europese toegankelijkheidswet. Advies: het betaalde
   deel hoe dan ook toegankelijk maken.

## Bezwaar tegen de koers

Geen bezwaar. Kanttekening bij koers 3.5 en 01 §13: de zin "Voor € 2 per maand meer dan VIP." moet uit `LID` komen.
