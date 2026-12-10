# Specialist 03-ui/04: kleur voor een donker spel

Onderwerp: het definitieve palet voor klikspel, stad-HUD en website, met betekeniskleuren, een kleur per onderdeel,
contrast volgens WCAG 2.2 en een controle op kleurenblindheid. Basis: `ontwerp/proto/tokens.css` ("Gracht bij avond"),
de huidige `public/css/style.css` en `lp.css`, schermen in `/tmp/claude-0/tour/shots`, `lp-shots` en `proto/shots`.
Alle getallen hieronder zijn uitgerekend met een klein script (WCAG-luminantie, Oklab-afstand, kleurenblindheid
gesimuleerd met de matrices van Machado 2009 op ernst 1,0). `03-ui-ux.md` stond er nog niet; ik toets het prototype.

## 1. Wat de beste praktijk is

1. **Contrast is een rekensom, geen gevoel.** Tekst minstens 4,5:1, grote tekst (24 px, of 18,5 px vet) 3:1, en
   randen van knoppen, invoervelden, meters en iconen die je nodig hebt 3:1 tegen wat ernaast ligt (WCAG 1.4.3 en 1.4.11).
   Xbox past voor spellen dezelfde getallen toe op HUD-tekst boven een bewegende achtergrond: zet er een plaat onder.
2. **Kleur is nooit het enige signaal** (WCAG 1.4.1, XAG 103, Game Accessibility Guidelines). Elke betekeniskleur
   heeft ook een icoon, een teken (+ of −) of een woord. Een "kleurenblind-filter" is een lapmiddel; goed ontwerp
   maakt het overbodig.
3. **Donker is niet zwart.** Material raadt donkergrijs aan (#121212) met lichtere vlakken voor hogere lagen en
   minder verzadigde accenten, omdat felle kleuren op zwart gaan "trillen". Diepte maak je met lichtheid, niet met schaduw.
4. **Ladders in OKLCH** (Ottosson), met een vaste rol per stap zoals Radix; **weinig tinten**: Okabe-Ito en Paul Tol
   tonen dat bij zeven of acht tinten de grens ligt. Scheid ook op lichtheid: dat overleeft elke kleurenblindheid.
5. **Herkenbaarheid komt uit een eigen wereld, niet uit neon.** Supergiant (Hades) bouwt het palet uit de setting en
   houdt speelbare dingen leesbaar door waarde en vorm; donkere spellen die op elkaar lijken gebruiken allemaal
   bijna-zwart met paarse of cyaan neon. Onze wereld is de Nederlandse stad bij avond: grachtwater, baksteen,
   messing van deurbeslag, natriumlicht van lantaarns.

**Bronnen**
- W3C, Understanding SC 1.4.3 Contrast (Minimum): https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html
- W3C, Understanding SC 1.4.11 Non-text Contrast: https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast
- Microsoft, Xbox Accessibility Guideline 102: Contrast: https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/102
- Microsoft, XAG 103: Additional channels for visual and audio cues: https://learn.microsoft.com/en-gb/gaming/accessibility/xbox-accessibility-guidelines/103
- Game Accessibility Guidelines, Ensure no essential information is conveyed by a fixed colour alone: https://gameaccessibilityguidelines.com/ensure-no-essential-information-is-conveyed-by-a-fixed-colour-alone/
- Material Design, Dark theme: https://m2.material.io/design/color/dark-theme
- Radix Colors, Understanding the scale: https://www.radix-ui.com/colors/docs/palette-composition/understanding-the-scale
- Machado, Oliveira, Fernandes (2009), A physiologically-based model for simulation of color vision deficiency: https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html
- Okabe en Ito, Color Universal Design: https://jfly.uni-koeln.de/color
- Paul Tol, Colour schemes (samenvatting): https://cran.r-project.org/web/packages/khroma/vignettes/tol.html
- Smashing Magazine, Interview met Björn Ottosson over Oklab: https://smashingmagazine.com/2024/10/interview-bjorn-ottosson-creator-oklab-color-space/
- Game Informer, Jen Zee over de kunst van Hades II: https://www.gameinformer.com/exclusive-video/2024/07/05/supergiant-games-art-director-jen-zee-on-the-making-of-hades-ii

## 2. Toets

**Huidige code (`public/css/style.css`, `lp.css`, 498 kleurwaarden in `style.css`).**
- Goed: één `:root` met namen, `color-scheme:dark`, focusrand zichtbaar.
- Zwak: #08090B bijna-zwart met #FF7A1A neonoranje, raster, ruis en schuine hoeken: het standaardgezicht van
  "donker spel". De schermen (`d_01_dash`, `d_06_casino`) zijn vooral grijs met kleine labels in `--faint` #565B64
  (`style.css`): 2,92:1 op `--bg`, te laag (in `lp.css` is `--faint` al #80868F, 5,43:1).
- Fout: losse hexwaarden (#F2C230 140 keer, #3FE395 118 keer, #FFD35A 92 keer) in plaats van tokens. Casino en wit
  geld zijn allebei groen #3FE395; familie #B8A1FF en lidmaatschap #A855F7 (`08-website-teksten.md` §3.1) zijn
  allebei paars. Die tabel moet de tokens hieronder gebruiken.

**Prototype (`proto/tokens.css`).**
- Goed en blijft: de grond "gracht bij avond" (#0E161B, OKLCH-tint 236, chroma 0,016): koel, licht groenblauw, net
  niet zwart. Messing als hoofdactie (10,0:1, knoptekst #1D1505 op messing 9,9:1). Lichtheidstrap
  bg < vlak < vlak-2 < vlak-3. Tekst en tekst-2 ruim boven AAA. Dagthema en lucht per dagdeel.
- Fout 1: **drie bijna gelijke lichtblauwen**: `--bank` #86BFE8, `--energie` #5BB8F0 en `--vip` #8EC9DD.
  Oklab-afstand bank/vip 3,7 en bank/energie 4,9 bij normaal zien (onder ±8 is "zelfde kleur" op klein formaat).
- Fout 2: **zwart geld en energie vallen samen bij deuteranopie**: afstand 1,5. Die twee staan naast elkaar in de
  HUD (`start-1440.png`). Bij protanopie 3,2.
- Fout 3: `--hr` #E7C873 en `--messing` #E9B949 liggen 4,4 uit elkaar: High roller lijkt op "klik hier".
- Fout 4: `--tekst-3` op vlak-3 3,88:1, `--gezocht` op vlak-3 3,93:1, `--lijn-invoer` op vlak-2 3,05:1 en op
  vlak-3 2,62:1. Geldig op de grond, te laag op de hogere vlakken.
- Fout 5: `--gezond` is `--geld`, `--z-zeldzaam` is `--energie`: betekenissen delen een kleur zonder afspraak.
- Geen kleur per onderdeel; de website heeft er wel een. Daardoor horen site en spel niet bij elkaar.

## 3. Aanbevelingen

### 3.1 Grond en tekst (nacht, standaard)

Grond blijft uit het prototype. Gewijzigd: `--tekst-3` en `--lijn-invoer` iets lichter.

| token | hex | rol |
|---|---|---|
| `--bg` | #0E161B | pagina, gracht bij nacht |
| `--bg-diep` | #0A1115 | tabbalk, onder vensters |
| `--vlak` / `--vlak-2` / `--vlak-3` | #152129 / #1C2B35 / #243642 | kaart / rij, invoer, hover / actief |
| `--lijn` / `--lijn-sterk` | #2A3B47 / #3A4F5C | alleen sier (1,6:1), nooit de enige rand van iets klikbaars |
| `--lijn-invoer` | **#6C8591** | rand van invoer, schakelaar, keuzevak (was #5F7683) |
| `--tekst` / `--tekst-2` | #EEF0EA / #AAB7BC | lopende tekst / tweede regel |
| `--tekst-3` | **#8E9EA6** | meta, tijd, uitgeschakeld label (was #82929A) |
| `--messing` / `-licht` / `-diep` | #E9B949 / #F6D27A / #A97A22 | hoofdactie, XP, rang / focusrand / sier, nooit onder witte tekst (3,3:1) |
| `--op-kleur` | #1D1505 | tekst op elke gevulde kleurknop |

### 3.2 Betekeniskleuren (definitief)

| token | nacht | dag | betekenis | verplicht extra signaal |
|---|---|---|---|---|
| `--geld-wit` | #8EE3A8 | #1F7945 | wit geld, winst, gelukt | biljet-icoon; winst met "+" |
| `--geld-zwart` | #A890FF | #7257C0 | zwart geld | icoon biljet met vlek of het woord "zwart" |
| `--energie` | #62C8E0 | #057488 | energie, meter | bliksem-icoon, getal "84/100" |
| `--gevaar` | #F7716A | #BD3C3A | verlies, fout, bajes, gezocht | "−" voor bedragen, driehoek of sirene-icoon |
| `--let-op` | = `--messing` | #866400 | waarschuwing (zelden) | uitroepteken-icoon; geen eigen tint meer |
| `--bank` | vervalt als bedragkleur | | geld op de bank | toon in `--tekst` met bank-icoon |

Regel: bedragen krijgen alleen `--geld-wit`, `--geld-zwart` of `--gevaar`. Bank en belegd staan in `--tekst`.
`--gezond` wordt een alias van `--geld-wit` en mag alleen bij de gezondheidsmeter (hart-icoon).

**Hitte van de politie** (vijf bolletjes, zoals in het prototype; het aantal gevulde bolletjes is de informatie):

| stap | 0 rustig | 1 | 2 | 3 | 4 | 5 klopjacht |
|---|---|---|---|---|---|---|
| kleur | `--tekst-3` #8E9EA6 | #E6CB6E | #F2A452 | #F58350 | `--gevaar` #F7716A | #FF5577 + knipper #6E9BFF |
| contrast op vlak-2 | 5,25 | 9,08 | 7,06 | 5,70 | 5,20 | 4,71 / 5,39 |

Stap 4 en 5 lijken bij deuteranopie op elkaar (afstand 2,8); daarom draagt het aantal bolletjes plus het woord
("licht gezocht", "gezocht", "klopjacht") de betekenis. Het blauwe knipperen bij 5 is sier en stopt bij
`prefers-reduced-motion` en `data-beweging="weinig"`, en nooit sneller dan 3 keer per seconde (WCAG 2.3.1).

### 3.3 Lidmaatschap: tin, zilver, goud op fluweel

| maat | tekstkleur | vlak | contrast tekst op vlak | herkenning |
|---|---|---|---|---|
| Gratis (S) | `--lid-gratis` #A3AEB4 | `--vlak` | 7,23 | letter S |
| VIP (M) | `--lid-vip` #D3E0E8 | `--vip-vlak` #1E2C37 met rand `--lid-vip` | 10,61 | letter M, zilveren rand |
| High roller (L) | `--lid-hr` #F2D48A | `--hr-vlak` #2C1A3C, verhoogd #3B2350 | 11,03 | letter L, fluweel, kroon |

Afstand tussen de drie: minstens 8,6 bij elke vorm van zien. HR blijft goud, maar staat **altijd** op fluweel en
nooit als gevulde knop; zo is er geen verwarring met de messing hoofdknop. Gratis is bewust kleurloos: de kaart wordt
klein, VIP neutraal-koel, HR is de enige warme kaart met een eigen ondergrond. Dat past bij de menukaart.

### 3.4 Kleur per onderdeel

Gebruik: streep onder de actieve tab, icoon in de navigatie, rand en lucht van de banner, kopjes vanaf 24 px.
Nooit voor bedragen, status of lopende tekst.

| token | nacht | dag | onderdeel | materiaal uit de stad |
|---|---|---|---|---|
| `--d-misdaad` | #EF8E4E | #A85100 | Straat, misdaden, minigames | koevoet, oranje bouwlamp |
| `--d-bank` | #4FB3F2 | #0D70A4 | Geld, bank, beleggen, witwassen | bankpas, kantoorglas Zuidas |
| `--d-casino` | #D46CAC | #A84484 | Casino | roze neon boven de deur |
| `--d-familie` | #7D8EEE | #5462BD | Families, ranglijst | zegelring, inkt van het contract |
| `--d-stad` | #9FE2D9 | #30736C | Naar de stad, pixelstad | koperpatina, grachtwater bij lantaarnlicht |

Contrast nacht op vlak-2: 5,98 / 6,27 / 4,52 / 4,82 / 9,92; op vlak-3 is casino 3,89 en familie 4,15, daar alleen
icoon of grote kop. Donkere tekst `--op-kleur` op een gevulde onderdeelkleur: 5,6 tot 12,4. De vijf onderling:
minstens 10,1 bij normaal zien, 6,6 deuteranopie, 9,1 protanopie, 7,1 tritanopie (bank/familie en misdaad/casino
zijn de krapste paren, ze staan nooit naast elkaar in één balk zonder icoon en woord).

Bewust geaccepteerde overlap (alleen op afstand, nooit in hetzelfde element): `--d-familie` en `--geld-zwart`
(protanopie 2,8), `--d-misdaad` en `--gevaar` (deuteranopie 4,6), `--d-stad` en `--geld-wit` (tritanopie 2,2).
Omdat onderdeelkleuren nooit op bedragen of status komen, verwart de speler die niet.

### 3.5 Zeldzaamheid

Spelconventie grijs, groen, blauw, paars, goud blijft, als eigen tokens (zie 3.10, alle ≥ 5,6:1 op vlak-2), altijd
met letter G, O, Z, E of L uit `06-karakter-kleding.md` en een eigen randvorm.

### 3.6 Kleurenblindheid: de rekensom

Kleinste Oklab-afstand (×100) binnen de HUD-set (wit geld, zwart geld, energie, gevaar, messing):

| | normaal | deuteranopie | protanopie | tritanopie |
|---|---|---|---|---|
| prototype | 4,9 (bank/energie) | **1,5** (zwart/energie) | 3,2 | 2,5 (bank/vip) |
| nieuw | 13,1 | 9,7 | 12,1 | 7,9 |

Werkwijze om dit te bewaken: zet het rekenscript (±60 regels, WCAG-luminantie, Oklab, Machado-matrices) als
`scripts/kleur-check.js` in de repo; het leest `tokens.css`, faalt als een tekstpaar onder 4,5, een randpaar onder 3
of een HUD-paar onder 7 zakt. Draai het bij elke wijziging aan de tokens. Geen aparte kleurenblindmodus nodig;
wel een instelling "Sterker contrast" die `--tekst-2` naar `--tekst` zet en randen naar `--lijn-invoer`.

### 3.7 Contrasttabel nacht (verhouding tot 1)

| token | hex | bg | vlak | vlak-2 | vlak-3 |
|---|---|---|---|---|---|
| tekst | #EEF0EA | 15,91 | 14,27 | 12,64 | 10,88 |
| tekst-2 | #AAB7BC | 8,88 | 7,97 | 7,06 | 6,07 |
| tekst-3 | #8E9EA6 | 6,61 | 5,92 | 5,25 | 4,52 |
| lijn-invoer (3:1) | #6C8591 | 4,70 | 4,22 | 3,73 | 3,21 |
| messing | #E9B949 | 10,01 | 8,97 | 7,95 | 6,84 |
| messing-licht (focus) | #F6D27A | 12,55 | 11,25 | 9,97 | 8,58 |
| geld-wit | #8EE3A8 | 11,92 | 10,69 | 9,47 | 8,15 |
| geld-zwart | #A890FF | 7,05 | 6,32 | 5,60 | 4,82 |
| energie | #62C8E0 | 9,45 | 8,47 | 7,51 | 6,46 |
| gevaar | #F7716A | 6,55 | 5,87 | 5,20 | 4,48 |
| lid-gratis | #A3AEB4 | 8,07 | 7,23 | 6,41 | 5,51 |
| lid-vip | #D3E0E8 | 13,57 | 12,17 | 10,78 | 9,28 |
| lid-hr | #F2D48A | 12,67 | 11,36 | 10,07 | 8,66 |
| d-misdaad | #EF8E4E | 7,53 | 6,75 | 5,98 | 5,14 |
| d-bank | #4FB3F2 | 7,89 | 7,07 | 6,27 | 5,39 |
| d-casino | #D46CAC | 5,69 | 5,10 | 4,52 | 3,89 |
| d-familie | #7D8EEE | 6,07 | 5,44 | 4,82 | 4,15 |
| d-stad | #9FE2D9 | 12,49 | 11,20 | 9,92 | 8,54 |

Gevaar op vlak-3 (4,48) en casino en familie op vlak-3: niet als kleine tekst op een actieve rij; daar wordt de
tekst `--tekst` en houdt alleen het icoon de kleur. Dag: alle betekenis- en onderdeelkleuren zijn met OKLCH
donkerder gerekend tot 4,6:1 op dag-`--bg` #E9EEEC (5,4 op wit). Bij tritanopie liggen wit geld en energie in het
dagthema dicht bij elkaar (2,3); het icoon draagt dat. Nacht blijft de standaard.

### 3.8 Klikspel, pixelstad en website als één familie

- **Eén bestand**: `tokens.css` wordt gedeeld door klikspel, stad-HUD en website (`lp.css` krijgt dezelfde
  namen; de oude `--acc`, `--w-*` en `--green` worden aliassen en daarna weggehaald). De website-tabs uit
  `08-website-teksten.md` §3.1 krijgen: Spel `--messing`, Pixelstad `--d-stad`, Misdaden `--d-misdaad`, Casino
  `--d-casino`, Families `--d-familie`, Lidmaatschap `--lid-hr` op `--hr-vlak`, Verhaal #F58350 (pizzadoos-oranje,
  alleen op de site), Hulp `--tekst-2`. Het oranje neon #FF7A1A verdwijnt als merkkleur.
- **Stad-HUD boven 3D**: elke HUD-tekst staat op een plaat `rgba(14,22,27,.90)`. Gerekend boven wit (felle lucht,
  sneeuw, licht pand): tekst-2 6,79, gevaar 5,00, zwart geld 5,39. Bij 0,82 zakt gevaar naar 3,78: te laag.
- **Pixelstad-belichting** gebruikt dezelfde lucht-tokens als de illustraties (`--lucht-1..3`, `--maan`) en de
  grond als mistkleur: avondmist #0E161B tot #28304E. Kleurcorrectie (zie 04-stad-engine/03) trekt schaduwen naar
  de gracht-tint (OKLCH-tint 220 tot 240) en lichten naar lantaarngeel #F6C26B. Zo voelt overstappen van klikspel
  naar stad als dezelfde avond.
- **Stadsdelen op de kaart** (grond #16232B, alle ≥ 4,5:1, onderling ≥ 11,9 bij elke vorm van zien):
  Grachtengordel #B9785A (baksteen), Domstad #D9A441 (oker), Maashaven #7FA3BC (staalblauw); water #2F5E73.

### 3.9 Cartoon met een realistischere toets: regels voor illustratie en pixels

- Geen puur zwart of wit in beelden (donkerst #0A1115, lichtst #F3E7C8 maanlicht). Elke vlakkleur krijgt vier stappen met verschuivende tint: licht naar warm (+10° richting geel), schaduw naar koel
  (−15° richting gracht-blauw), diepe schaduw nog koeler en minder verzadigd. Voorbeeld baksteen: #D08A64, #A65E42,
  #6E3F3A, #3A2732. Omtrek = de diepe stap van de eigen kleur, nooit zwart (sluit aan op `06-karakter-kleding.md`).
- Verzadiging zit in licht en accenten (lantaarns, neon, ramen #F6C26B), niet in grote vlakken. Grote vlakken
  blijven onder OKLCH-chroma 0,08; dat maakt het rijper dan cartoon en rustiger dan neon.

### 3.10 Tokens, klaar om te plakken (vervangt het betekenisblok in `proto/tokens.css`)

```css
:root{
  --tekst-3:#8E9EA6; --lijn-invoer:#6C8591; --op-kleur:#1D1505;
  --geld-wit:#8EE3A8; --geld-zwart:#A890FF; --energie:#62C8E0; --gevaar:#F7716A; --let-op:var(--messing);
  --gezond:var(--geld-wit);
  --hitte-0:var(--tekst-3); --hitte-1:#E6CB6E; --hitte-2:#F2A452; --hitte-3:#F58350; --hitte-4:#F7716A;
  --hitte-5:#FF5577; --sirene:#6E9BFF;
  --lid-gratis:#A3AEB4; --lid-vip:#D3E0E8; --vip-vlak:#1E2C37; --lid-hr:#F2D48A; --hr-vlak:#2C1A3C; --hr-vlak-2:#3B2350;
  --d-misdaad:#EF8E4E; --d-bank:#4FB3F2; --d-casino:#D46CAC; --d-familie:#7D8EEE; --d-stad:#9FE2D9;
  --z-gewoon:#A3AEB4; --z-ongewoon:#7FD69A; --z-zeldzaam:#5AA8F2; --z-episch:#B78CF7; --z-legendarisch:#F0B648;
  --kaart-gracht:#B9785A; --kaart-dom:#D9A441; --kaart-maas:#7FA3BC; --kaart-water:#2F5E73;
  --tint-geld-wit:rgba(142,227,168,.14); --tint-geld-zwart:rgba(168,144,255,.15);
  --tint-energie:rgba(98,200,224,.14); --tint-gevaar:rgba(247,113,106,.15);
}
:root[data-thema="dag"]{
  --geld-wit:#1F7945; --geld-zwart:#7257C0; --energie:#057488; --gevaar:#BD3C3A; --let-op:#866400;
  --lid-gratis:#606A70; --lid-vip:#526D7D; --lid-hr:#826616;
  --d-misdaad:#A85100; --d-bank:#0D70A4; --d-casino:#A84484; --d-familie:#5462BD; --d-stad:#30736C;
}
[data-deel="straat"]{--deel:var(--d-misdaad)} [data-deel="geld"]{--deel:var(--d-bank)}
[data-deel="casino"]{--deel:var(--d-casino)} [data-deel="familie"]{--deel:var(--d-familie)} [data-deel="stad"]{--deel:var(--d-stad)}
```

Componenten lezen alleen `--deel`; geen component hoeft te weten waar hij staat.

## 4. Wat eruit kan en wat moet blijven

- **Eruit**: neonoranje #FF7A1A als merk, rasterachtergrond en ruislaag (`style.css` r. 21-27), gloed-schaduwen in
  kleur (`box-shadow:0 0 12px var(--g)`), losse hexwaarden in pagina-css, `--bank` als bedragkleur, `--let-op`
  als eigen oranje, `--faint` #565B64 voor tekst, #A855F7 als lidmaatschapskleur.
- **Blijven**: grond "gracht bij avond", messing als hoofdactie, het dagthema, de lucht per dagdeel, de vijf
  hitte-bolletjes, de zeldzaamheidsvolgorde, `color-scheme`, focusrand in messing-licht (12,55:1 op de grond).

## 5. Vijf beslispunten voor de hoofdontwerper

1. **Grond en merk vastleggen op gracht-blauwgroen met messing, neonoranje weg.** Advies: ja, ook voor de website.
   Risico als we het niet doen: spel en site blijven twee merken en lijken op elk ander donker spel.
2. **Energie wordt cyaan #62C8E0, zwart geld blijft paars maar donkerder #A890FF, bank verliest zijn kleur.**
   Advies: ja. Risico: bij 1 op 16 mannen (deuteranomalie en -anopie) zijn zwart geld en energie in de HUD één kleur.
3. **High roller is goud alleen op fluweel, nooit als gevulde knop.** Advies: ja. Risico: de HR-badge lijkt op de
   hoofdknop en de menukaart verliest haar "large"-gevoel.
4. **Vijf onderdeelkleuren, uitsluitend voor navigatie, banners en grote koppen.** Advies: ja, met de regel dat ze
   nooit op bedragen of status komen. Risico: zonder die regel botsen familie met zwart geld en misdaad met gevaar.
5. **`scripts/kleur-check.js` als vaste controle bij elke tokenwijziging, plus HUD-platen van 90% in de stad.**
   Advies: ja, het is een klein script zonder afhankelijkheden. Risico: één nieuwe kleur of één doorzichtiger plaat
   en het contrast zakt ongemerkt onder de norm, wat pas na de lancering opvalt.
