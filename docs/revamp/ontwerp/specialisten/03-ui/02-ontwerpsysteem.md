# 03-ui, specialist 02: ontwerpsysteem en css-architectuur

Gelezen: BRIEF, 00-koers, 02-techniek (1.2, 1.3, 2.2, 2.3), inventaris 01 en 08, het prototype in `ontwerp/proto/`
(`tokens.css`, `componenten.css`, `schermen.css`, zes schermen). `03-ui-ux.md` bestaat nog niet; ik toets het prototype.
Gemeten met een klein script op `public/css/` (36 bestanden, waarvan 26 voor `/game`).

## 1. Beste praktijk, toegespitst op dit spel

1. **`@layer` bepaalt de volgorde, niet specificiteit of laadmoment.** Valkuilen: stijl buiten een laag wint van alles in
   een laag, en `!important` keert de volgorde om. Dus alles in een laag, `!important` alleen in de hulplaag, mediaregels in
   de laag van hun onderdeel. [MDN][1], [Chrome][2], [Smashing 2025: lagen in een bestaand project][3].
2. **`@scope` werkt sinds december 2025 overal** (Firefox 146 als laatste) [web.dev][4]. Met een donut (`@scope (A) to (B)`)
   bestaan oude en nieuwe stijl in één pagina naast elkaar zonder elkaar te raken: wat een stapsgewijze overgang nodig heeft.
3. **Tokens noemen de rol, niet de waarde** (`--gezocht`, niet `--rood`); daaronder onderdeel-eigen variabelen
   (`--_bg` in `.knop`) [Curtis][6], [Smashing 2024][12]. DTCG 2025.10 [7] is nodig als tokens naar Figma of apps moeten;
   dat hoeft hier niet, dus de css is de bron. We nemen wel de soorten over (kleur, maat, duur, curve, schaduw, letter).
4. **Platte klassen.** Stijlberekening kost ongeveer elementen maal selectoren, en het aantal geraakte elementen weegt
   zwaarder dan de selector [web.dev][9]. BEM geeft platte selectoren; CUBE laat lay-out aan een paar compositieklassen en
   toestand aan attributen [CUBE][11], [Rupert][13].
5. **Wurgvijg**: nieuw ernaast, scherm voor scherm over, oud krimpt tot nul. GitHub deed dat met vlaggen en visuele
   vergelijkingstests (55% minder rendertijd) [8]; Primer met een vaste tabel van oude naar nieuwe variabelen [5].
6. **Prestatie zit in wat beweegt en overdekt**: geen schermvullende mengmodus of blur, alleen `transform`/`opacity`
   animeren, `content-visibility:auto` voor lange lijsten [web.dev][10].

## 2. Toets

**Huidige code (`public/css/`)**, gemeten:

| Meting | Waarde |
|---|---|
| Bestanden / totaal | 36 / 1.127 KB; `/game` laadt 26 bestanden, 838 KB, 173 KB gzip |
| `style.css` | 358 KB, 3.532 regels, 4.528 regelblokken, 3.449 selectoren waarvan 648 meer dan één keer gedefinieerd (`.vd-board` 12×) |
| Losse kleuren | 3.491 hex en 1.597 `rgb(a)` tegen 7.299 keer `var()`; drie eigen paletten op `:root` (style, landing, admin) |
| `!important` | 391 (style 135, stad 129, draak 24) |
| Breekpunten | 336 `@media`, ruim 30 verschillende waarden (900 ×74, 700 ×37, 620, 560, 899, 901, ...) |
| `z-index` | ruim 30 verschillende waarden tot 90 |
| Gedeelde losse klassen | `.on` in 31 bestanden, `.btn` 26, `.label` 23, `.bad` 19, `.ok` 19: elk bestand stijlt ze opnieuw |
| Botsende voorvoegsels | `.kl-` (crimes, crimegames), `.ch-` (layout, look, witwas), `.fl-` (crimes, rennen, carchase), `.lt-` (lid, lp-lid), `.wk-` (skins, straat), `.kk-` (style, draak, zoet) |
| Inline stijl in JS | 519 keer `style="`, 280 keer `.style.x =` (vooral `ui.js`, `pages/bank.js`) |
| Dure effecten | `body::after` schermvullende ruis met `mix-blend-mode:overlay`; `background-attachment:fixed`; 118 oneindige animaties; 45 keer `backdrop-filter:blur` |
| Klassen zonder treffer | 347 van 4.007 unieke klassen komen als woord nergens in js of html voor (ruwe schatting, 9%) |

Fout of zwak, met plek:
- `style.css` is een logboek, geen systeem: "Kluiskraker v4", "v5", "v6", "Visdief v3" staan als nieuwe lagen bovenop de
  oude regels. Ruwe verdeling: casino ongeveer 145 KB, schil en algemeen 120 KB, geld 29 KB, straat 20 KB.
- **`verhaal.html:65` en `stad.html:68` lezen de `<link rel="stylesheet" href="css/...">`-regels uit `/game`** met een
  reguliere expressie. Elke verandering in de css van `game.html` breekt het verhaal. Bevriezen (koers 2.1) moet eerst.
- `lp.css` en `lp-lid.css` gebruiken al `@layer lp`; de rest niet. De schuine hoeken (`--cut`, 15× `clip-path`) horen bij
  de oude stijl "Natriumnacht" en verdwijnen.

**Prototype (`proto/`)**, goed: één tokenbestand, rolnamen in het Nederlands, Nacht en Dag, `data-tekst="groot"`,
minder-beweging, terugvalletters met `size-adjust` (geen verspringing), raakdoel 44 px, BEM met Nederlandse namen, toestand
via `aria-selected`/`aria-pressed`, `tabular-nums`, JS-haken via `data-open`. Dit is een goede basis; ik bouw erop voort.

Zwak in het prototype: (1) geen `@layer`, `schermen.css` wint alleen door later te laden; (2) `schermen.css` heeft 58 hex
en 19 `rgba`, de html 79 keer `style="..."`; (3) `componenten.css:16-17` haalt `outline` weg en tekent focus als
`box-shadow`, die in Windows-contrastmodus verdwijnt; (4) letters in px negeren de browserinstelling van de speler;
(5) `tokens.css:122` zet duur op `0ms`: dan vuurt `transitionend` niet en wachtende code hangt; (6) `.meter>i` animeert
`width`, dus lay-out bij elke HUD-tik; (7) zeldzaamheid bezet `--z-`, dat iedereen als z-index leest, en z-index-tokens
ontbreken; (8) `--tint-*` staat dubbel per thema; (9) `max-width:1023.98px` kan nu als `width < 1024px`.

## 3. Aanbevelingen

### 3.1 Tokenset (`klik/src/css/02-tokens.css`, ook gelezen door stad-HUD en site)

Kleurwaarden zijn die van het prototype; de kleurspecialist (03-ui/04) mag ze aanpassen, de **namen** liggen vast.
Hex mag alleen in dit bestand.

```css
:root{
  /* vlak en lijn */ --bg --bg-diep --vlak --vlak-2 --vlak-3 --lijn --lijn-sterk --lijn-invoer --sluier:rgb(5 9 12/.72);
  /* tekst */        --tekst --tekst-2 --tekst-3
  /* merk */         --messing --messing-licht --messing-diep --op-messing --messing-tekst --gracht --gracht-licht
  /* betekenis */    --geld --zwart --bank --energie --gezond --gezocht --let-op --vip --hr --hr-vlak --hr-vlak-2
  /* zeldzaamheid */ --zeld-gewoon --zeld-ongewoon --zeld-zeldzaam --zeld-episch --zeld-legendarisch   /* was --z-* */
  /* focus */        --focus-kleur:var(--messing-licht);
  --tint:14%;        /* Dag: 10%. Gebruik: color-mix(in oklab, var(--geld) var(--tint), transparent) */
  /* letter: rem, zodat de browserinstelling meetelt; regelhoogte op een raster van 4 px */
  --f-kop --f-tekst --f-logo; --g-normaal:400; --g-half:600; --g-kop:700;
  --t-xs:.75rem; --t-s:.875rem; --t-m:.9375rem; --t-l:1.125rem; --t-xl:1.375rem; --t-2xl:1.75rem; --t-3xl:2.5rem; --t-4xl:3.5rem;
  --l-xs:1rem; --l-s:1.25rem; --l-m:1.375rem; --l-l:1.5rem; --l-xl:1.75rem; --l-2xl:2rem; --l-3xl:2.75rem; --l-4xl:3.5rem;
  /* ruimte (4 px-raster, px blijft: de HUD moet vast blijven) */ --s-1:4px --s-2:8px --s-3:12px --s-4:16px --s-5:20px --s-6:24px --s-8:32px --s-10:40px --s-12:48px
  /* maat */ --raak:44px; --raak-min:32px; --ico-s:16px; --ico-m:20px; --ico-l:24px; --ico-xl:32px; --rand:1px;
             --hud-h:60px; --tabbalk-h:64px; --zijbalk-b:244px; --inhoud-max:1120px; --leesbreedte:68ch;
  /* hoek */   --r-xs:4px --r-s:8px --r-m:12px --r-l:16px --r-xl:22px --r-rond:999px
  /* schaduw */ --rand-licht --schaduw-1 --schaduw-2 --schaduw-3
  /* stapel (z-index): alleen deze tien waarden */
  --stapel-onder:-1; --stapel-basis:0; --stapel-boven:1; --stapel-plak:10; --stapel-balk:40; --stapel-sluier:60;
  --stapel-blad:70; --stapel-melding:80; --stapel-spel:90; --stapel-opstart:100;
  /* beweging */ --d-snel:120ms; --d-mid:200ms; --d-traag:320ms; --d-beloning:600ms; --e-uit --e-in --e-veer
}
:root[data-thema="dag"]{ /* alleen kleur, tint en schaduw; zie prototype */ }
html[data-tekst="groot"]{font-size:112.5%}                      /* alles in rem schaalt mee */
@media (prefers-reduced-motion:reduce){:root:not([data-beweging="vol"]){--d-snel:.01ms;--d-mid:.01ms;--d-traag:.01ms;--d-beloning:.01ms}}
:root[data-beweging="weinig"]{ /* zelfde */ }
@media (forced-colors:active){:root{--focus-kleur:Highlight}}
```

**Breekpunten** kunnen niet in een variabele. Vast: **640, 1024, 1440** (`@media (width >= 1024px)`), mobiel eerst.
Binnen onderdelen **containerqueries**: `container-type:inline-size` op `.app__binnen`, `.kolom` en `.blad__inhoud`;
een kaart reageert dan op zijn eigen breedte (`@container (width >= 480px)`) in plaats van op het scherm.

**Thema-eilanden**: een variant zet rol-tokens opnieuw voor zijn eigen deelboom in plaats van eigen kleuren te kiezen:
`.kaart--hr{--vlak:var(--hr-vlak);--vlak-2:var(--hr-vlak-2);--messing:var(--hr)}`. Zo werken casinotafels (`--vlak` wordt
laken) en High roller zonder één extra regel in de onderdelen.

**Van oud naar nieuw** (voor wie een scherm overzet): `--panel`→`--vlak`, `--panel2`→`--vlak-2`, `--line`→`--lijn`,
`--line2`→`--lijn-sterk`, `--fg`→`--tekst`, `--mute`→`--tekst-2`, `--faint`→`--tekst-3`, `--acc`/`--gold`→`--messing`,
`--red`/`--crimson`→`--gezocht`, `--green`→`--geld`, `--violet`→`--zwart`, `--ice`/`--cyan`→`--bank`, `--blue`→`--energie`,
`--f-display`→`--f-logo`, `--f-head`→`--f-kop`, `--f-body`→`--f-tekst`, `--f-mono`→`--f-tekst` met `tabular-nums`,
`--cut`/`--sec-rgb`→weg.

### 3.2 Lagen en bestandsindeling

Eerste regel van elke bundel (ook van de later geladen `mg` en `casino`, zodat die op hun plek vallen):

`@layer reset, tokens, basis, opbouw, schil, componenten, schermen, spellen, hulp, oud;`

```
klik/src/css/
  00-lagen.css        alleen de regel hierboven
  01-fonts.css        @font-face, 4 bestanden + terugval met size-adjust (zoals proto)
  02-tokens.css       laag tokens: de set hierboven, Nacht, Dag, tekstgrootte, beweging
  03-reset.css        laag reset: box-sizing, marges, font:inherit op knoppen en velden
  04-basis.css        laag basis: body, h1-h4, a, focus (outline!), ::selection, .getal
  10-opbouw.css       laag opbouw: .stapel .cluster .raster .kolommen .duw .vol (vervangt de inline styles)
  20-schil/           laag schil: app.css hud.css zijbalk.css tabbalk.css blad.css meldingen.css
  30-componenten/     laag componenten, één bestand per blok: knop kaart rij lijst chip badge meter stat
                      teller tabs schakel schakelaar veld invoer stapper tabel leeg skelet ico sterren
  40-schermen/        laag schermen, één bestand per scherm uit het UI-ontwerp: start straat geld casino-lobby jij lid ...
  90-hulp.css         laag hulp: .vh .kleur-* .tekst-2 .alleen-breed; de enige plek met !important
klik/src/mg/css/      laag spellen: mg-basis.css (overlay, balk, aftellen) + één bestand per minigame
klik/src/casino/css/  laag spellen: tafel.css slot.css roulette.css mines.css crash.css + per slot een themabestand
klik/src/oud/css/     laag oud, alleen tijdens de bouw (3.4); moet bij de lancering leeg zijn
```

Bundels: `klik.css` = 00 t/m 90; `mg.css` en `casino.css` laden bij eerste gebruik; `stad.css` en `site.css` beginnen
met dezelfde 00-04 plus de onderdelen die ze gebruiken (knop, blad, melding, tabs, veld). Elk bestand opent met
`@layer <naam> {`; een test controleert dat de laag bij de map past. Geen `@import` (techniek 2.3).

**Budget** (onverpakt / brotli): tokens+fonts ≤ 8 KB; `klik.css` ≤ 110 KB / ≤ 20 KB; `mg.css` ≤ 40 KB; `casino.css`
≤ 90 KB; `stad.css` ≤ 40 KB; `site.css` ≤ 50 KB. Nu: 838 KB voor `/game`.

### 3.3 Naamgevingsregels

1. Klassen: Nederlands, kleine letters, hele woorden. `blok`, `blok__deel`, `blok--variant`. Nooit `blok__deel__deel`.
2. Schermblokken heten naar het scherm: `bank-kop`, `klus-lijst`. Geen afkortingen van 2-3 letters meer (`.bk-`, `.jx-`).
3. Toestand eerst via ARIA of HTML: `[aria-selected]`, `[aria-pressed]`, `[aria-expanded]`, `[aria-current]`,
   `[aria-busy]`, `[aria-invalid]`, `[hidden]`, `:disabled`. Alleen als dat niet past: `is-open`, `is-bezig`, `is-klaar`,
   altijd samen met een blok (`.blad.is-open`), nooit los gestijld.
4. JS zoekt nooit op stijlklassen, alleen op `data-*` (`data-actie`, `data-open`, `data-vak`).
5. Variabelen: globaal `--categorie-naam` (3.1). Openbare knop van een onderdeel: `--blok-eigenschap`
   (`--meter-waarde:.68`). Privé binnen een blok: `--_naam` (`.knop{--_bg:var(--vlak-2)} .knop--hoofd{--_bg:var(--messing)}`).
6. Keyframes: `@keyframes blok-beweging` (`melding-in`, `skelet-glans`); een test weigert dubbele namen.
7. Selectoren: geen `#id`, geen elementnamen buiten reset/basis, hoogstens drie delen, specificiteit hoogstens (0,3,0).
8. Kleur, maat, hoek, schaduw, duur en z-index alleen via tokens. Uitzondering: illustraties (casinobanners, straatbeeld)
   zetten hun eigen kleuren als `--_beeld-*` bovenin hun blok, met `/* beeld */` erboven.

### 3.4 Stap voor stap vervangen zonder dat schermen breken

Het spel staat offline, dus de overgang hoeft alleen voor de bouwers te werken, maar wel elke dag.

- **Stap 0 (eerst)**: verhaal bevriezen met alle 31 bestanden die het nu laadt (26 + `stad`, `stad-auto`, `stad-kaart`,
  `stad-fiets`, `verhaal`), en de oude `/stad` naar dezelfde bevroren kopie of uit. Daarna mag `public/css` veranderen.
- **Eilanden**: de nieuwe schil (HUD, menu, blad, meldingen) is er vanaf dag één. Een scherm dat nog niet is overgezet
  tekent zijn oude html in `<div class="oud">` binnen `.app__hoofd`. De bundelaar maakt van de oude bestanden een
  `oud`-deel: `@layer oud { @scope (.oud) { …bestand… } }`. Daarbij: selectoren die beginnen met `:root`, `html` of `body`
  zonder meer worden `:scope`; `body.x`/`html.x` (110 regels, o.a. `body.wide-page`, `body.cas-game`, `html.kar-on`)
  blijven in laag `oud` maar buiten de scope; `@font-face` en de ruis van `body::after` gaan eruit.
- **Donut voor het nieuwe**: lagen `basis` t/m `hulp` komen tijdens de bouw in `@scope (:root) to (.oud) { … }`. Zonder
  dit zou de nieuwe `basis` (`button{border:0}`, `h1{font-family}`) en zouden `.chip`, `.tabs`, `.kaart`, `.badge`,
  `.hud` en `.app` (die bestaan ook in de oude code) de oude schermen raken. Eén vlag in `bundels.json`
  (`"overgang": true`) zet beide omhulsels aan; bij de lancering staat hij uit en is `oud` leeg.
- `oud` staat als **laatste** laag: binnen een eiland wint oud, buiten een eiland doet het niets. Geen `transform` of
  `contain` op `.oud`, want de 32 `position:fixed`-overlays van de oude minigames moeten het scherm blijven vullen.
- **Per scherm overzetten**: nieuwe html en `40-schermen/<scherm>.css`; het oude bestand of de oude delen van
  `style.css` uit de `oud`-lijst; schermafdruk op 390 en 1440 px voor en na (Playwright, door de testwerkstroom);
  `OW.modal` en `OW.toast` van de oude code wijzen al naar `blad` en `melding` van de schil.

### 3.5 Overzetplan per oud bestand

Fase A: schil en onderdelen (week van stap 4 in techniek). B: schermen (techniek stap 7). C: minigames (stap 6).
D: casino (stap 8). S: nieuwe stad. W: website. Elk bestand gaat in fase A als geheel naar `oud/` en krimpt daarna.

| Oud (KB) | Wat erin staat | Wordt | Fase |
|---|---|---|---|
| `style.css` (358) | alles, zie hieronder | opgesplitst, niets blijft als geheel | A-D |
| · schil, nav, topbar, rail, toasts, modal, typografie (≈120) | | `20-schil/*`, `30-componenten/*`, `04-basis` | A |
| · kluiskraker, visdief, roulette, tafels, mines, hoogvlieger, munt, lobby, sessie (≈145) | | `casino/css/*`, één thema per slot | D |
| · bezit, bank (≈29) | | `40-schermen/geld.css` | B |
| · misdaden, huurmoorden, werk, auto's, heler (≈20) | | `40-schermen/straat.css` | B |
| · training, profiel, ranglijst, families (≈21) | | `40-schermen/jij.css`, `familie.css` | B |
| `layout.css` (35) | indeling v3, menu, rechterkolom | weg; schil uit het proto | A |
| `ux-game.css` (5) | `.sr-only`, oefenen, toegankelijkheid | `.vh` in hulp; rest naar `mg-basis.css` | A |
| `look.css` (18), `karakter.css` (10) | outfit, etalagepop, karaktervenster | `40-schermen/jij.css` + persoon-weergave (ontwerp 06) | B |
| `geld.css` (50), `witwas.css` (19) | bezit, bank, training, witwassen | `40-schermen/geld.css`; training naar `jij.css` | B |
| `woning.css` (41) | verblijf, ladder, inrichten | `40-schermen/woning.css` (tafereel als beeld) | B |
| `families.css` (23) | stad, bendeoorlog, slag | `40-schermen/familie.css` | B |
| `crimes.css` (22), `straat.css` (7), `hits.css` (14), `cars.css` (8) | klussen, dealen, huurmoorden, auto's | `40-schermen/straat.css`; de spelletjes eruit naar C | B |
| `politie.css` (26), `bajes.css` (21), `arrest.css` (9) | bureau, cel, arrestatie | `40-schermen/bajes.css` + `mg/css/arrest.css`; 3D-gevel weg | B/C |
| `lid.css` (11) | lidmaatschap | `40-schermen/lid.css` (menukaart uit proto) | B |
| `skins.css` (13) | wapenkisten, skins | `40-schermen/winkel.css`; zeldzaamheid via `--zeld-*` | B |
| `crimegames.css` (27), `lock.css` (5), `jailbreak.css` (32), `carjack.css` (16), `carchase.css` (6), `rennen.css` (10) | minigames | `mg/css/mg-basis.css` (gedeelde overlay, balk, levens) + één bestand per spel; `.fl-`/`.jb-` basis uit drie bestanden wordt één | C |
| `draak.css` (26), `zoet.css` (26) | Gouden Draak, Suikerbaron | `casino/css/slot-draak.css`, `slot-zoet.css` op gedeelde `slot.css` | D |
| `stad.css` (112), `stad-auto.css` (11), `stad-kaart.css` (11), `stad-fiets.css` (8) | oude pixelstad | alleen in de bevroren verhaalkopie; nieuwe `stad.css` vanaf tokens | S |
| `verhaal.css` (14) | verhaal en keuze Stad/Verhaal | alleen bevroren kopie; de keuze verhuist naar nieuwe stad | S |
| `lp.css` (40), `lp-lid.css` (9), `lp-auth.css` (7), `landing.css` (54) | voorpagina en subpagina's | `site.css`: tokens + onderdelen + `site/*.css`; `lp` heeft al lagen, past snel | W |
| `admin.css` (23) | beheer | eigen bundel `beheer.css`; eerst alleen `:root` naar tokens, rest later | na W |

Elk bestand is pas weg als: de pagina-js zijn klassen niet meer noemt (grep in de test), het `oud`-deel het niet meer
noemt, en de schermafdrukken goedgekeurd zijn.

### 3.6 Prestatie (regels voor alle nieuwe css)

1. Geen schermvullende `mix-blend-mode`, geen `background-attachment:fixed`, geen ruis-overlay; `backdrop-filter` alleen
   op blad-achtergrond en tabbalk, en niet onder 1024 px.
2. Alleen `transform` en `opacity` animeren. Meter: vulling op volle breedte met `transform:scaleX(var(--meter-waarde))`,
   `transform-origin:left`. Geen `transition:all` (nu 4×).
3. Oneindige animaties (nu 118) pauzeren als het element niet zichtbaar is of `document.hidden`; nooit in lijsten.
4. `content-visibility:auto; contain-intrinsic-size:auto 72px` op rijen van lange lijsten (ranglijst, postvak, logboek);
   `contain:layout paint` op `.kaart` en `.blad`, `contain:strict` op de minigame-houder.
5. Geen `:has()` op delen die elke seconde veranderen. De HUD wijzigt alleen tekstknopen; een speltest meet
   "Recalculate Style" per HUD-tik, doel < 1 ms op een middenklasse telefoon.

### 3.7 Controles (klein script in `tests/eenheid/css.test.js`, geen extra pakket)

Hex en `rgb()` alleen in `02-tokens.css` of onder `/* beeld */`; `!important` alleen in laag `hulp`; geen `#id`-selector;
`z-index` alleen `var(--stapel-*)`; breekpunten alleen 640/1024/1440; elk bestand in de juiste laag; geen dubbele
keyframes; geen `transition:all`; bundelgroottes binnen budget; bij de lancering is `oud` leeg en `"overgang"` uit.

## 4. Wat eruit kan en wat moet blijven

**Eruit**: het palet "Natriumnacht" en zijn drie kopieën op `:root`; schuine hoeken (`--cut`), kleur per sectie
(`--sec-rgb`), de ruis en het raster op `body`; Google Fonts; JetBrains Mono (cijfers met `tabular-nums` in de tekstletter);
alle "v2-v6"-overschrijvingen; losse algemene klassen `.on`, `.btn`, `.label`, `.bad`, `.ok`, `.up`, `.dn`;
`style="..."` in de nieuwe paginacode (wordt compositie- of hulpklasse); de 347 klassen zonder treffer gaan mee met hun
bestand; de oude stad-css buiten de bevroren kopie.

**Blijven**: het prototype als basis (tokens, BEM in het Nederlands, ARIA-toestand, `size-adjust`-terugval, 44 px);
`@layer lp` als voorbeeld; de goede beelden van de casinothema's als `/* beeld */`-blokken; de minder-beweging-regels;
het principe "eerst mobiel".

## 5. Vijf beslispunten voor de hoofdontwerper

1. **Overgang met eilanden en `@scope`-donut (3.4)**, in plaats van alles in één keer.
   Advies: ja. Risico zonder: ofwel een week lang geen werkend `/game` voor de bouwers, ofwel nieuwe basisregels die oude
   knoppen en koppen slopen, wat zich voordoet als honderd losse fouten.
2. **Lagenvolgorde vastleggen nu**, met `oud` als laatste en `!important` alleen in `hulp`.
   Advies: ja, `00-lagen.css` als eerste bestand van elke bundel. Risico zonder: `casino.css` die later laadt wint of verliest
   afhankelijk van het moment van laden; precies de "v2-v6"-stapeling van nu.
3. **Strenger budget dan techniek** (`klik.css` ≤ 110 KB in plaats van ≤ 200 KB), casino en minigames apart.
   Advies: ja; het proto doet schil, onderdelen en zes schermen in 47 KB. Risico zonder: de oude groei herhaalt zich,
   het eerste scherm op een telefoon wacht weer op css voor spellen die je nog niet speelt.
4. **Lettergroottes in rem en z-index en breekpunten als vaste set.**
   Advies: ja. Risico zonder: spelers met een grotere browserletter krijgen niets, en binnen een maand staan er weer 30
   breekpunten en 30 z-indexen.
5. **Css-controles als test die de build tegenhoudt (3.7).**
   Advies: ja, vanaf de eerste dag van fase A. Risico zonder: met tien werkstromen tegelijk sluipen losse kleuren en
   `!important` er binnen weken weer in; achteraf opruimen kost meer dan het nu tegenhouden.

## Bronnen

[1]: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40layer "MDN, @layer"
[2]: https://developer.chrome.com/blog/cascade-layers "Chrome for Developers, Cascade layers are coming to your browser"
[3]: https://www.smashingmagazine.com/2025/09/integrating-css-cascade-layers-existing-project/ "Smashing Magazine, Integrating CSS Cascade Layers To An Existing Project (2025)"
[4]: https://web.dev/blog/web-platform-12-2025 "web.dev, New to the web platform in December 2025 (@scope in Firefox 146, Baseline)"
[5]: https://primer.style/product/primitives/migrating/ "GitHub Primer, Migrating to CSS variables"
[6]: https://nathanacurtis.substack.com/p/naming-tokens-in-design-systems-9e86c7444676 "Nathan Curtis, Naming Tokens in Design Systems"
[7]: https://www.w3.org/community/reports/design-tokens/CG-FINAL-format-20251028/ "W3C DTCG, Design Tokens Format Module 2025.10"
[8]: https://github.blog/engineering/architecture-optimization/improving-site-performance-by-shipping-more-CSS/ "GitHub blog, Improving site performance by shipping more CSS"
[9]: https://web.dev/articles/reduce-the-scope-and-complexity-of-style-calculations "web.dev, Reduce the scope and complexity of style calculations"
[10]: https://web.dev/articles/content-visibility "web.dev, content-visibility"
[11]: https://piccalil.li/blog/build-a-dashboard-with-cube-css/ "Andy Bell, CUBE CSS (Piccalilli)"
[12]: https://www.smashingmagazine.com/2024/05/naming-best-practices/ "Smashing Magazine, Best Practices For Naming Design Tokens, Components And Variables"
[13]: https://daverupert.com/2022/08/modern-alternatives-to-bem/ "Dave Rupert, Modern alternatives to BEM"
