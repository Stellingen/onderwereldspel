# 03-ui / 03 Typografie

Specialisme: letters voor een Nederlandstalig spel op telefoon en computer. Lettertypen die we zelf mogen hosten, laden,
schaal, regelhoogte, cijfers en bedragen. Gelezen: BRIEF, 00-koers, inventaris 01 en 08, 02-techniek (§2.3), specialisten
02-techniek 01 en 09, het prototype (`proto/tokens.css`, `componenten.css`, `proto.js`, `proto/fonts/`), de huidige css en
de schermafbeeldingen. Een `03-ui-ux.md` stond er nog niet; het prototype geldt als concept. Alle KB-getallen hieronder
zijn gemeten (fontTools, woff2), niet geschat.

## 1. Beste praktijk, toegespitst op dit spel

1. **Weinig bestanden, woff2, zelf gehost, met dezelfde URL op site en spel.** Alleen woff2, subsets, de één of twee
   fonts boven de vouw vooraf laden, `@font-face` in de kop van de css. Zelf hosten loont alleen met goede cache; die
   hebben we (hash in de naam, `immutable`, plan 02-techniek/01). Omdat `/start` en `/game` dezelfde bestanden laden,
   heeft een speler de fonts al in de cache als hij het spel opent. [web.dev: Best practices for fonts]
2. **OFL mag zelf gehost en gesubset worden.** Zelf hosten is "explicitly allowed"; subsetten is een wijziging die mag,
   maar dan mag de subset geen Reserved Font Name dragen. De copyrightregel en licentie moeten met de bestanden mee.
   [SIL OFL-FAQ 1.8, 1.11, 2.1, 2.6] Bitter reserveert alleen "Bitter Pro"; Schibsted Grotesk heeft geen RFN. Veilig.
3. **Terugvalfont met dezelfde maat**: `size-adjust`, `ascent-override`, `descent-override` op een `local()`-font,
   berekend uit gemiddelde letterbreedte (gewogen naar letterfrequentie) en de verticale maten. Dan verspringt er niets
   als het echte font binnenkomt, en kan `font-display: swap` zonder schuivende knoppen. [Chrome: Improved font fallbacks]
4. **Tabelcijfers voor alles wat verandert of onder elkaar staat** (`font-variant-numeric: tabular-nums`), gewone
   cijfers in lopende tekst. Werkt alleen als het font een `tnum`-functie heeft. [MDN: font-variant-numeric]
5. **Nederlandse notatie**: euroteken vóór het bedrag, gevolgd door een spatie (`€ 15,50`); punt voor duizendtallen,
   komma voor decimalen. [Taaladvies Vlaanderen: euro / EUR / €; Taaladvies: decimale getallen] "100K" met hoofdletter
   is gangbaar in financiële tekst, in gewone tekst liever alle cijfers. [Taaladvies: 100K] CLDR (de bron van `Intl`)
   kort af als `€ 1K`, `€ 1 mln.`, `€ 1 mld.`, `€ 1 bln.`, met harde spatie U+00A0. [Unicode CLDR, Numbers: nl]
6. **Leesbare maten op een telefoon**: lopende tekst rond 16 tot 17 px (iOS Body 17 pt), niets kleiner dan 11 à 12 px,
   en de tekstgrootte moet mee kunnen schalen met de instelling van de speler. [Apple HIG: Typography; Xbox Accessibility
   Guideline 101: Text display; WCAG 2.2, 1.4.4 en 1.4.12] Safari op iOS zoomt in op elk invoerveld onder 16 px.
7. **Regelhoogte 120 tot 145%** voor lopende tekst, kleiner voor grote koppen. [Butterick, Practical Typography: Line
   spacing] Nederlands heeft lange samenstellingen ("Vingervlugheidstraining"), dus lopende tekst eerder aan de ruime
   kant (1,5) en afbreken toestaan.
8. **Afbreken met `hyphens: auto` en `lang="nl"`** werkt voor Nederlands in Safari (ook iOS), Firefox en Chrome op de
   computer vanaf 112; Chrome op Android pas sinds kort. [caniuse: hyphens, Dutch; Chrome: Manage hyphens with CSS]
   Dus: `&shy;` in vaste lange speltermen, `hyphens:auto` als extra.

## 2. Toets

### Huidige code
- **Goed**: de voorpagina host al zelf (`public/fonts`, 5 bestanden, 120 KB, `lp.css:4-8`, `landing.css:3-11`) met
  `font-display: swap` en terugvalfonts met `size-adjust`. `fmtS`/`fmtFit` in `data.js:5-7` korten bedragen pas boven
  € 1 mln af en gebruiken een echt minteken (−). Veel tellers hebben al `tabular-nums`.
- **Fout**: `game.html:18-19`, `stad.html:20-21`, `verhaal.html:20-21`, `admin.html:10-11` halen 4 families en ±11
  gewichten bij Google (AVG, extra host, lokaal geblokkeerd, en offline in de tests valt alles terug op Arial).
- **Fout**: Big Shoulders Display en Text hebben **geen `tnum`** (nagemeten: alleen `frac`, `numr`, `dnom`, `liga`).
  `.d-big` (`style.css:298`), `.ld-price b` (`lid.css:33`) en `.dr-c b` (`draak.css:97`) vragen tabelcijfers op een
  font dat ze niet heeft: de cijfers dansen bij elke wijziging.
- **Zwak**: 795 keer `var(--f-mono)` (JetBrains Mono) voor bedragen. Een monospace is ±17% breder dan Schibsted
  Grotesk met tabelcijfers (`€ 404.123.456` op 16 px: 125 tegen 107 px) en leest als een terminal, niet als een spel.
- **Zwak**: 232 verschillende `font-size`-waarden in de css; 678 van 2.373 declaraties zijn kleiner dan 12 px
  (9, 9,5, 10, 10,5 px). Op een telefoon onleesbaar, en zonder schaal niet te onderhouden.
- **Zwak**: koppen en knoppen in hoofdletters met letterafstand (Big Shoulders, `text-transform:uppercase`). Lange
  Nederlandse woorden in kapitalen lezen traag en nemen ruimte (zie `m_13_bank.png`: "KIES JE STARTOUTFIT").
- **Fout**: ±15 eigen geldformatters (`data.js:3`, `admin.js:6`, `lp-views.js:9`, `landing.js:13-14`, `lid-data.js:83`,
  `misdaden.js:4`, `stad-story.js:16`, `verhaal-s1.js:23`, ...). Ze verschillen in afronden (`floor` tegen `round`),
  in spatie na € (meestal geen: `€12.450`), en in afkorting (`k`, `K`, `mln`). `toLocaleString` maakt bij elke aanroep
  een nieuwe formatter, wat in lijsten met honderden rijen meetbaar traag is.

### Prototype (`proto/`)
- **Goed**: fonts lokaal, `font-display: swap`, terugvalfonts, zinshoofdletters, `text-wrap: balance` op koppen,
  `lang="nl"`, een tokenschaal met regelhoogtes op een raster van 4, een tekstgrootte-instelling (`data-tekst="groot"`),
  en Bitter heeft wél `tnum` en `lnum`. De keuze Bitter + Schibsted Grotesk is goed; die neem ik over.
- **Fout**: lopende tekst en invoer 15 px (`componenten.css:7` en `button,input{font:inherit}`): iOS zoomt in bij elk
  invoerveld (bedrag storten, chat, naam).
- **Zwak**: tokens in px, dus de lettergrootte die iemand in de browser instelt doet niets (WCAG 1.4.4).
- **Zwak**: `--t-s: 13.5px` (gebroken maat, 38 keer gebruikt) en vaste px buiten de schaal: 11, 12, 15, 16, 17, 20, 24,
  26, 34, 40 px in `componenten.css`/`schermen.css`.
- **Zwak**: terugvalfonts hebben alleen `size-adjust` en één gewicht; geen `ascent-/descent-override`, en Schibsted 600
  wijkt op Arial Bold af (100,3% tegen 104,3%). Geen `<link rel="preload">` in de html.
- **Zwak**: Bitter als variabel 600-800 (31 KB) terwijl alleen 700 en 800 voorkomen; Big Shoulders 900 (14 KB) alleen voor
  het woordmerk in de zijbalk (`componenten.css:86`).
- **Fout**: bedragen met een gewone spatie (`'€ 12.450'` in `proto.js`): kan afbreken tussen € en getal. `.stat__getal`
  (`componenten.css:184-185`) mist `tabular-nums`.
- **Ontbreekt**: subset voor tekens buiten West-Europa (familienamen of chat met ł, ő, ş vallen terug op het systeemfont).

## 3. Aanbevelingen

### 3.1 Definitieve keuze

| Rol | Font | Gewicht | Bestand (latijn, NL-subset) | Gemeten | Voorladen |
|---|---|---|---|---|---|
| Tekst, knoppen, bedragen, HUD | **Schibsted Grotesk** (OFL, Schibsted Media) | variabel 400-700 | `schibsted-grotesk-nl-400-700.woff2` | **35,5 KB** | ja |
| Koppen, groot getal | **Bitter** (OFL, Huerta Tipográfica) | statisch 700 | `bitter-nl-700.woff2` | **15,7 KB** | ja |
| Woordmerk "Onderwereld" | Big Shoulders Display 900, **omgezet naar SVG-paden** | | in `iconen.svg` | ±2 KB | n.v.t. |
| Tekens buiten de subset | Schibsted latin-ext / Bitter latin-ext, met `unicode-range` | idem | 2 bestanden | 21 + ±12 KB | nee, laadt alleen als zo'n teken op het scherm staat |

Samen **51 KB** voor een eerste scherm (nu 120 KB lokaal op de voorpagina, ±11 gewichten van Google in het spel; budget
09-webprestaties: ≤ 4 bestanden, ≤ 100 KB). Schibsted Grotesk variabel kost evenveel als de twee losse gewichten (47 KB
voor subset) en geeft 500 en 700 erbij. Gebruikte gewichten: 400 tekst, 600 knoppen, titels van rijen en bedragen, 700
alleen voor het geld in de HUD. Bitter alleen 700; hiërarchie in koppen komt uit de maat, niet uit het gewicht.
**JetBrains Mono, Big Shoulders Text en Big Shoulders Display verdwijnen uit klikspel, site en stad-HUD.**
Admin gebruikt `system-ui` en laadt geen fonts.

**Reserve-stapels** (de `-fb`-fonts zijn `local()`-fonts met overrides, zie 3.3):
```css
--f-tekst: "Schibsted Grotesk", "SG-fb", "SG-fb-vet", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
--f-kop:   "Bitter", "Bitter-fb", Georgia, "Noto Serif", "DejaVu Serif", serif;
```

**Subset** (pyftsubset, gemeten op fontsource 5.3.1), alles wat Nederlands nodig heeft plus Duits, Frans, Turks-latijn
basis: `U+0020-007E, U+00A0-00FF, U+0131, U+0152-0153, U+02C6, U+02DA, U+02DC, U+2013-2014, U+2018-201E, U+2022,
U+2026, U+2030, U+2039-203A, U+20AC, U+2122, U+2212`, met `--layout-features=kern,liga,calt,tnum,lnum,pnum,case,ccmp,
locl`. Let op: geen van beide fonts heeft U+2009 (dunne spatie), U+202F (smalle harde spatie) of U+2007 (cijferspatie).
Gebruik die tekens dus nooit; de harde spatie is U+00A0. Bitter heeft geen pijlen (↑↓): pijlen zijn iconen.
Script: `scripts/fonts/maak-subsets.sh` (fonttools, eenmalig, uitkomst in git). Licentie: `public/fonts/OFL-schibsted-
grotesk.txt` en `OFL-bitter.txt` met hun eigen copyrightregel (de huidige `public/fonts/OFL.txt` noemt alleen
"Google Inc.", dat klopt niet).

### 3.2 Laden

```html
<link rel="preload" href="{{ASSET:/fonts/schibsted-grotesk-nl-400-700.woff2}}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="{{ASSET:/fonts/bitter-nl-700.woff2}}" as="font" type="font/woff2" crossorigin>
```
`crossorigin` ook op eigen domein (fonts gaan altijd via CORS, anders twee keer gedownload). Op `/start`, `/game`,
`/stad`. `00-fonts.css` staat bovenaan de gebundelde stylesheet:
```css
@font-face{font-family:"Schibsted Grotesk";font-weight:400 700;font-display:swap;
  src:url(/fonts/schibsted-grotesk-nl-400-700.woff2) format("woff2-variations"),url(...) format("woff2");
  unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212}
@font-face{font-family:"Schibsted Grotesk";font-weight:400 700;font-display:swap;
  src:url(/fonts/schibsted-grotesk-ext-400-700.woff2) format("woff2");unicode-range:U+0100-024F,U+1E00-1EFF,U+2C60-2C7F}
@font-face{font-family:"Bitter";font-weight:700;font-display:swap;src:url(/fonts/bitter-nl-700.woff2) format("woff2");unicode-range:(idem)}
/* terugval, gemeten met een Nederlandse proeftekst tegen Liberation Sans (= Arial) en Liberation Serif (= Times) */
@font-face{font-family:"SG-fb";src:local("Arial"),local("ArialMT"),local("Liberation Sans"),local("Roboto");
  size-adjust:104.3%;ascent-override:93.6%;descent-override:24.7%;line-gap-override:0%}
@font-face{font-family:"SG-fb-vet";font-weight:600 700;src:local("Arial Bold"),local("Arial-BoldMT"),local("Liberation Sans Bold"),local("Roboto Bold");
  size-adjust:100.3%;ascent-override:97.3%;descent-override:25.7%;line-gap-override:0%}
@font-face{font-family:"Bitter-fb";font-weight:700;src:local("Georgia Bold"),local("Georgia-Bold"),local("Times New Roman Bold"),local("Liberation Serif Bold");
  size-adjust:109%;ascent-override:85.8%;descent-override:24.3%;line-gap-override:0%}
```
De Bitter-waarden zijn tegen Times gemeten; Georgia Bold is breder. De bouwer meet Georgia Bold één keer na op een Mac
(of met fontaine/capsize-metriek) en zet Georgia dan in een eigen regel. Roboto (Android) wijkt 1% af van Arial: goed
genoeg. **`font-display: swap`** voor beide: de fonts zijn vooraf geladen en klein, de terugval heeft dezelfde maat, en
spelers komen terug met een gevulde cache. Cache: `public, max-age=31536000, immutable` met hash in de URL; CSP
`font-src 'self'`.

### 3.3 Schaal

Tokens in **rem** (1 rem = 16 px bij standaardinstelling), zodat de browserinstelling en de instelling in het spel
(`html{font-size:100% | 112.5% | 125%}` voor Normaal, Groot, Groter) alles laten meeschalen. Onder 16 px stappen van
2 px, daarboven ratio ±1,25. Regelhoogte op een raster van 4 px.

| Token | Maat | Regel | Font, gewicht | Gebruik |
|---|---|---|---|---|
| `--t-xs` | 0.75rem (12) | 1rem (16) | SG 400/600 | badge, tijdstip, eenheid achter een getal. Nooit het enige dat je moet lezen om te spelen. `letter-spacing:.01em` |
| `--t-s` | 0.875rem (14) | 1.25rem (20) | SG 400/600 | tweede regel, labels, tabelkop, tabbalk |
| `--t-m` | 1rem (16) | 1.5rem (24) | SG 400 | lopende tekst, uitleg, **elk invoerveld**, knoppen |
| `--t-l` | 1.125rem (18) | 1.5rem (24) | SG 600 / Bitter | titel van rij en kaart, grote knop |
| `--t-xl` | 1.375rem (22) | 1.75rem (28) | Bitter 700 | kaarttitel, stat-getal |
| `--t-2xl` | 1.75rem (28) | 2rem (32) | Bitter 700 | paginatitel |
| `--t-3xl` | 2.25rem (36) | 2.5rem (40) | Bitter 700 | groot getal (saldo, buit) |
| `--t-4xl` | 3rem (48) | 3.25rem (52) | Bitter 700 | heldengetal: uitslag casino, rangpromotie |

Grote getallen schalen mee met hun vak: `font-size: clamp(var(--t-xl), 9cqi, var(--t-4xl))` met `container-type:
inline-size` (sluit aan op 09-webprestaties §3.4). Paginatitel op telefoon `--t-2xl`, vanaf 1024 px mag `--t-3xl`.
Gemeten: het langste speltwoord ("Vingervlugheidstraining") is in Bitter 700 op 28 px 332 px breed en past op een
telefoon van 390 px (358 px binnenruimte). Een test (`stylelint` of een eigen regel) verbiedt `font-size` buiten
de tokens en elke waarde onder 0.75rem.

### 3.4 Regels voor tekst

- **Zinshoofdletters overal.** Geen `text-transform: uppercase` behalve voor afkortingen die echt zo heten (VIP, HR).
  Nooit `text-transform: capitalize`: Nederlands kent de IJ ("IJsselmonde", "IJzeren Hein") en CSS doet dat alleen in
  Firefox goed. Schrijf IJ in de tekst zelf; een tekstcontrole zoekt `\bIj[a-z]`.
- **Regellengte** voor uitleg `max-inline-size: 65ch`; op een telefoon past ±48 tekens per regel op 16 px.
- **Afbreken**: `p, .rij__sub, .kaart__tekst {hyphens:auto; hyphenate-limit-chars: 10 4 4}`; koppen niet afbreken
  maar `text-wrap: balance`; alinea's `text-wrap: pretty`. Namen van spelers en families: `overflow-wrap: anywhere`
  en `text-overflow: ellipsis` op één regel. Vaste lange speltermen krijgen `&shy;` in de data
  ("Vinger&shy;vlug&shy;heid", "Grachten&shy;panden&shy;fonds").
- **Leestekens**: aanhalingstekens “zo”, apostrof ’ in nieuwe teksten, beletselteken … (één teken), bereik met "tot"
  ("€ 50 tot € 80", geen en-streep), keer-teken × (U+00D7, "×2"), minteken − (U+2212) voor negatieve getallen.
- **Licht op donker**: nooit dunner dan 400. `-webkit-font-smoothing: antialiased` mag blijven (op donker oogt het
  anders te vet op macOS).
- `html{-webkit-text-size-adjust:100%}` blijft (geen opgeblazen tekst in liggende stand op iOS).

### 3.5 Cijfers en bedragen

**Weergave**
1. `€`, harde spatie U+00A0, getal: `€ 12.450`. Punt voor duizendtallen, komma voor decimalen. Altijd in
   `<data class="getal" value="12450">` met `white-space:nowrap`, zodat een bedrag nooit breekt en tests het echte
   getal kunnen lezen.
2. Spelgeld in hele euro's. Echt geld (lidmaatschap) altijd met centen: `€ 4,99`, `€ 5,00` (geen `,-`).
3. Verschil: teken direct voor €, `+€ 1.840`, `−€ 1.200` (U+2212). Kleur geld/gezocht én het teken, nooit alleen kleur.
   Schuld: `−€ 1.200` met het woord "schuld" erbij.
4. Procenten zonder spatie: `4,2%`, `+6%`. Koersen met twee decimalen en tabelcijfers: `€ 148,20`, `+1,35%`.
5. Andere getallen met dezelfde groepering: `12.450 XP`, `1.204 km`. Tijden: klok `12:05`, aftellen `3:07` (tabelcijfers),
   duur in tekst `4 min`, `1 u 20 min`.
6. `font-variant-numeric: tabular-nums` op HUD, tellers, aftellers, tabellen, koersen, inzet en saldo; tabelkolommen
   rechts uitgelijnd. In lopende zinnen gewone cijfers. Getallen die tellen krijgen een vaste breedte:
   `min-inline-size: calc(var(--tekens) * 1ch)`.

**Afronden** (één regel voor alle schermen, zodat "kan ik het betalen?" nooit liegt): bezit en saldo naar beneden,
kosten en prijzen naar boven, verschillen en buit gewoon afronden. Dezelfde richting in de korte vorm: wie
€ 1.249.999 heeft, ziet `€ 1,24 mln`; een pand van € 1.240.001 kost `€ 1,25 mln`.

**Afkorten**
| Bedrag | Ruim (lopende tekst, bevestiging, bon) | Krap (HUD, chip, kaart in raster, knop) | Heel krap (grafiekas, ranglijstkolom) |
|---|---|---|---|
| < € 100.000 | voluit | voluit | voluit, vanaf € 10.000 `€ 45K` |
| € 100.000 tot € 1 mln | voluit | voluit (`€ 999.999` is 9 tekens) | `€ 250K` |
| € 1 mln tot € 1 mld | voluit | `€ 1,25 mln`, `€ 12,5 mln`, `€ 404 mln` (3 significante cijfers) | `€ 1,2 mln`, `€ 404 mln` |
| ≥ € 1 mld | voluit | `€ 1,25 mld` | `€ 1,2 mld` |

- **Nooit afkorten op het moment van betalen**: bevestiging, bon, overboeking en melding van winst of verlies tonen
  altijd het hele bedrag. In lopende zinnen "miljoen" voluit ("Je kreeg € 1,2 miljoen").
- `mln` en `mld` zonder punt, zoals eenheden (km, kg); de Woordenlijst geeft "mln." met punt, maar in een rij cijfers
  leest de punt als einde van een zin. `K` alleen in grafiekassen en kolommen, als hoofdletter.
- Geen `bln`: de economie loopt vast rond € 404 mln (01-spel-economie §12.2) en "biljoen" wordt met het Engelse
  "billion" verward. Boven € 999 mld gewoon `€ 1.250 mld`.
- Korte vorm altijd met het hele bedrag erbij voor schermlezers en muis: `<data value="1249999" title="€ 1.249.999">
  €&nbsp;1,24 mln<span class="vh"> (1.249.999 euro)</span></data>`.
- Geen `Intl` met `notation:"compact"`: geeft `K` en `mln.` door elkaar en verschilt per browser (Node 22 geeft voor 950
  `€ 950,0`). Wel `Intl.NumberFormat` voor de groepering, **één keer aangemaakt**.

```js
// kern/geld.js, de enige plek waar € in de code staat (test: geen '€' of toLocaleString in andere bestanden)
const NB = '\u00A0', MIN = '\u2212', NF = [0, 1, 2].map(d =>
  new Intl.NumberFormat('nl-NL', { minimumFractionDigits: 0, maximumFractionDigits: d }));
const NF2 = new Intl.NumberFormat('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rond = { bezit: Math.floor, kosten: Math.ceil, gewoon: Math.round };
function kort(a, r, cijfers) {          // a >= 1e6; cijfers = 3 (krap) of 2 (heel krap); rekent in hele stappen, geen 1,15*100-fout
  const d = a >= 1e9 ? 1e9 : 1e6, dec = Math.max(0, cijfers - String(Math.floor(a / d)).length), stap = d / 10 ** dec;
  return NF[dec].format(rond[r](a / stap) * stap / d) + NB + (d === 1e9 ? 'mld' : 'mln');
}
OW.geld = {  // o: {soort:'bezit'|'kosten'|'gewoon', ruimte:'ruim'|'krap'|'heelkrap', teken, centen}
  tekst(n, o = {}) {
    const r = o.soort || 'gewoon', a = Math.abs(n), h = rond[r](a), sg = n < 0 ? MIN : o.teken && n > 0 ? '+' : '';
    const g = o.centen ? NF2.format(a)
      : h >= 1e6 && o.ruimte === 'krap' ? kort(a, r, 3)
      : o.ruimte === 'heelkrap' ? (h >= 1e6 ? kort(a, r, 2) : h >= 1e4 ? NF[0].format(rond[r](a / 1e3)) + 'K' : NF[0].format(h))
      : NF[0].format(h);
    return sg + '€' + NB + g;
  },
  html(n, o) { /* <data class="getal" value=n title=voluit>tekst</data>, plus .vh met voluit als afgekort */ },
};
```
Tests (`node:test`): 0 → `€ 0`; 12450 → `€ 12.450`; −1200 met teken → `−€ 1.200`; 1249999 bezit krap → `€ 1,24 mln`;
1240001 kosten krap → `€ 1,25 mln`; 1150000 krap → `€ 1,15 mln`; 404e6 krap → `€ 404 mln`; 4,99 centen → `€ 4,99`; er staat geen U+0020 tussen €
en getal.

## 4. Wat eruit kan en wat moet blijven

**Eruit**: Google Fonts uit alle vier de html-bestanden; JetBrains Mono en Big Shoulders Text en Display in klikspel,
site en stad-HUD (het woordmerk wordt een SVG); alle eigen formatters (`fmt`, `fmtS`, `fmtK`, `fmtE`, `eur`, `eurS`, `flo`);
alle `font-size` onder 12 px; hoofdletters met letterafstand als stijl; tabelcijfers op fonts zonder `tnum`;
`--t-s:13.5px`; vaste px-maten buiten de schaal.
**Blijven**: zelf hosten met swap en terugvalfonts (voorpagina doet het al goed); Schibsted Grotesk als tekstletter;
Bitter uit het prototype; de afkortgrens van € 1 mln uit `fmtS`; het echte minteken; `fmtFit`-gedachte (voluit als het
past) als `ruimte:'krap'`; de tekstgrootte-instelling uit het prototype, maar dan via rem.
**Verhaal** (`/verhaal`, bevroren): houdt zijn eigen uiterlijk met een eigen kopie in `public/verhaal/fonts/`: de
variabele latin-bestanden van Big Shoulders Display (35,5 KB), Big Shoulders Text (36,4 KB), Schibsted Grotesk (46,8 KB)
en JetBrains Mono (40,4 KB), samen 159 KB (±120 KB na NL-subset). Die dekken de gewichten die de verhaal-css echt vraagt
(mono 700/800, display 900, head 700/800, body 500/600); nu worden mono 800 en 900 nagemaakt. Geen wijziging in de css
van het verhaal, alleen de `@font-face`-regels in de kopie.

## 5. Vijf beslispunten

1. **Letters: Schibsted Grotesk variabel (400-700) + Bitter 700, NL-subset, 51 KB, beide voorgeladen.** Advies: ja.
   Risico als we het niet doen: vier families en ±11 gewichten, bedragen in een monospace die 17% meer ruimte vraagt,
   cijfers die verspringen omdat Big Shoulders geen tabelcijfers heeft, en een kapitalenstijl die slecht leest.
2. **Schaal in rem met 16 px als basis voor tekst en invoer, acht maten, niets onder 12 px, lint-regel erop.** Advies:
   ja. Risico: iOS zoomt in op elk invoerveld van 15 px, de lettergrootte van de browser doet niets (WCAG 1.4.4), en
   binnen een maand staan er weer 50 losse maten in de css.
3. **Eén geldmodule `OW.geld` met vaste afrondingsrichting, en een test die `'€'` en `toLocaleString` elders verbiedt.**
   Advies: ja, als eerste bouwstap van de schil. Risico: knoppen die "€ 1,2 mln" vragen terwijl je "€ 1,2 mln" hebt
   en toch "te weinig geld" krijgt; vijftien notaties naast elkaar; trage lijsten.
4. **Afkorten pas vanaf € 1 mln (3 significante cijfers, `mln`/`mld` zonder punt), nooit bij betalen, `K` alleen in
   assen en kolommen, geen `bln`.** Advies: ja. Risico: spelers die bij een aankoop het echte bedrag niet zien (en dat
   als bedrog ervaren), of "bln" lezen als miljard.
5. **Verhaal krijgt een eigen fontkopie met zijn huidige letters; klikspel, site en stad delen de nieuwe twee.**
   Advies: ja. Risico als we het verhaal op de nieuwe fonts zetten: het ziet er anders uit en knoppen of HUD-vakken
   lopen over (Big Shoulders is smal, Schibsted Grotesk niet), terwijl de eigenaar zei dat het verhaal blijft zoals het is.

## Bronnen
- web.dev, Best practices for fonts: https://web.dev/articles/font-best-practices
- Chrome for Developers, Improved font fallbacks: https://developer.chrome.com/blog/font-fallbacks
- SIL, OFL-FAQ: https://openfontlicense.org/ofl-faq/
- Taaladvies Vlaanderen, euro / EUR / €: https://www.vlaanderen.be/taaladvies/taaladviezen/euro-eur-eu
- Taaladvies Vlaanderen, decimale getallen: https://www.vlaanderen.be/taaladvies/decimale-getallen-decimalen-decimaalteken-punt-komma
- Taaladvies Vlaanderen, 100K: https://www.vlaanderen.be/team-taaladvies/taaladviezen/100k-100-k-100k-100-k
- Unicode CLDR, Numbers voor nl: https://www.unicode.org/cldr/charts/48/verify/numbers/nl.html
- MDN, font-variant-numeric: https://developer.mozilla.org/en-US/docs/Web/CSS/font-variant-numeric
- MDN, Intl.NumberFormat: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/NumberFormat/NumberFormat
- caniuse, hyphens voor Nederlands: https://caniuse.com/mdn-css_properties_hyphens_language_dutch
- Chrome for Developers, Manage hyphens with CSS: https://developer.chrome.com/blog/css-hyphens
- Butterick, Practical Typography, Line spacing: https://practicaltypography.com/line-spacing.html
- Apple, Human Interface Guidelines, Typography: https://developer.apple.com/design/human-interface-guidelines/typography
- Microsoft, Xbox Accessibility Guideline 101, Text display: https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101
- W3C, Understanding WCAG 2.2, 1.4.12 Text spacing: https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html
- Schibsted Grotesk: https://github.com/schibsted/schibsted-grotesk · Bitter: https://github.com/solmatas/BitterPro
- Fontsource (bron van de gemeten woff2-bestanden): https://fontsource.org
