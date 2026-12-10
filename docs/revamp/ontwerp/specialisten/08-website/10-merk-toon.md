# 08-website · 10 Merk, toon en beeldtaal

Gelezen: BRIEF, koers, inventaris 08, ontwerp 08 (website en stijlgids §6), ontwerp 03 (§2 "Gracht bij avond", §9.2),
06-karakter/10 (tekenstijl), 03-ui/04 (kleur), 03-ui/05 (iconen en banners), 03-ui/10 (woordenlijst). Bekeken met Read:
`lp-shots/pc-home`, `pc-lidmaatschap`, `pc-families`, `public/og.jpg`, `proto/shots/start-1440`, `lidmaatschap-390`,
`proef-persoon/shots/01-overzicht`, `proef-stad/shots/4-derde-avond`. In de code: `brand.json`, `manifest.webmanifest`,
`public/icons/*.svg`, `lp-views.js`, `data.js` (FAMILIES), `pages/dealen.js`, `pages/carjack.js`. Het woordmerk, het
favicon en het app-icoon hieronder zijn gemaakt met Bitter 800 (OFL, omgezet naar paden met fontTools) en bekeken met
`rsvg-convert` op 16, 24, 32, 150, 180, 512 en 1000 px, op nacht en dag. De SVG-code maakt dit bestand langer dan 220 regels.

## 1. Wat de beste praktijk is

- **Eén stem, wisselende toon.** Mailchimp houdt de stem vast en laat de toon meebewegen met hoe de lezer zich voelt;
  humor is welkom als hij vanzelf komt, "if unsure, keep a straight face". Hun vorm "X maar niet Y" werkt als toets
  (droog maar niet lacherig). Dat past op Onderwereld: de buurman legt het uit, bij betalen en leeftijd wordt hij zakelijk.
- **Geen nepbewijs.** De ACM verbiedt nepreviews en het tonen van alleen de gunstige; wie reviews toont, moet zeggen waar
  ze vandaan komen en hoe een score is berekend (Leidraad bescherming online consument). Google geeft geen sterren aan
  "self-serving" beoordelingen van een organisatie over zichzelf. Voor ons: geen recensies, geen sterren, geen
  `aggregateRating` in de JSON-LD.
- **Leeftijd volgt de inhoud.** PEGI zet gesimuleerd gokken sinds 2020 altijd op 18; geweld dat er echt uitziet op 16.
  Dat onderbouwt "16+ · casino 18+". De Kansspelautoriteit vraagt bij gokreclame eenvoudige taal (B1) en weert reclame
  die jongeren onder 24 bereikt. Wij zijn geen aanbieder, maar het casino mag op de site nooit de lokkertje zijn.
- **Misdaad zonder etniciteit en zonder echte wijken.** Onderzoek naar maffiagames (Tampere PlayLab, Pitroso) laat zien
  hoe filmclichés een hele groep criminaliseren en de levensstijl glamoureus maken. Pinkster, Ferier en Hoekstra tonen
  dat het stigma van de Bijlmer blijft plakken en vooral bewoners van kleur en huurders raakt. Een spel dat "Zuidoost"
  meer overvallen geeft, doet precies dat.
- **Logo per maat.** Een woordmerk krijgt versies per maatbereik: kleiner betekent ruimere spatiëring, open binnenvormen
  en minder detail (CreativePro, TypeTalk). Favicon in zes bestanden: `favicon.ico` 32, `icon.svg`, `apple-touch-icon`
  180 (beeld 140), 192, 512 en een aparte maskable 512 met beeld 409 (Evil Martians). Maskable: alles binnen een cirkel
  met straal 40% van de breedte, en `maskable` niet combineren met `any` (web.dev).

## 2. De merkgids op één pagina

**Naam.** Onderwereld. Eén woord, hoofdletter O, nooit OnderWereld of ONDERWERELD in lopende tekst. Het woord zegt
twee dingen tegelijk: de criminele wereld, en dat je letterlijk onder begint (de brug). Op dat tweede bouwt het beeld.

**Ondertitel** (vast, overal gelijk, onder of naast het woordmerk): **Een Nederlands misdaadspel**.
Niet "maffiaspel": dat roept Italiaanse clichés op en past niet bij een spel dat in een Nederlandse stad speelt.
"maffiaspel" mag één keer in `<title>` en metabeschrijving staan, omdat mensen daarop zoeken (beslispunt 2).

**Kernzin** (voorpagina, deelkaart, manifest, JSON-LD, appwinkeltekst):
> Je begint met {startgeld} onder een brug en werkt je met klussen omhoog, in een verzonnen stad die lijkt op Amsterdam, Utrecht en Rotterdam.

Zonder getal (manifest, waar geen sjabloon draait): "Je begint onder een brug en werkt je met klussen omhoog, in een
verzonnen stad die lijkt op Amsterdam, Utrecht en Rotterdam." Het woord "verzonnen" staat er bewust: het zegt meteen dat
het om geen echte wijk of groep gaat.

**Stem.** Iemand uit de buurt die het spel al jaren speelt en het je aan de keukentafel uitlegt. Droog maar niet lacherig,
stoer in onderwerp maar niet in toon, eerlijk over geld zelfs als het minder verkoopt. Misdaad is het speelveld, nooit
de beloning: we vertellen wat je doet, niet hoe gevaarlijk je wordt. Geweld wordt genoemd, nooit aangeprezen.

| | Fout | Goed |
|---|---|---|
| Opkomst | Word de meest gevreesde baas van de stad. Niemand houdt je tegen. | Je begint onder een brug. Met klussen kom je hogerop, en soms ook even in de cel. |
| Klus | Rammen, roven, rennen: laat zien wie hier de baas is! | Een slot kraken doe je met gevoel en timing. Gaat het mis, dan sta je even later op het bureau. |
| Casino | Win grof geld in ons casino! Jouw geluk ligt op tafel. | In het casino speel je met spelgeld. Er valt niets echts te winnen, en het huis wint op den duur. |

**Kleur en letters** (alleen verwijzingen; waarden staan in `tokens.css`, 03-ui/04 §3.10):
grond `--bg` #0E161B, vlakken `--vlak*`, tekst `--tekst`. Merkkleur is `--messing` #E9B949 (in beeld met `--messing-licht`
en `--messing-diep`), merkgroen `--gracht` alleen voor vlakken. High roller: `--lid-hr` op `--hr-vlak`. Tabkleuren op de site:
de tabel in 03-ui/04 §3.8 (die vervangt 08 §3.1 en 03 §9.2, zie toets). Letters: Bitter 700/800 voor koppen,
Schibsted Grotesk 400/600 voor tekst. Het woordmerk is een SVG met paden en heeft geen letterbestand nodig, dus
Big Shoulders Display kan weg.

**Beeldregels** (aanvulling op 03-ui/05 §3.3 en 06/10 §3.1):

1. Eén licht van linksboven, avond of schemer, gracht en messing. Elke banner heeft één lichtbron die je ziet (lantaarn,
   raam, koplamp).
2. Het onderwerp is een plek of een voorwerp, of het eigen personage van de speler in rust. Nooit een wapen naar de
   kijker, nooit een slachtoffer, nooit politiegeweld, nooit bloed. Huurmoord en politie alleen via dak, regen, verrekijker
   of zwaailicht (03-ui/05 §3.4).
3. Geen herkenbare echte wijk als plek van misdaad, geen flats als teken voor "gevaarlijk", geen nationaliteit of
   huidskleur als teken voor "dader". Herkenbare monumenten (Dom, kraan, grachtenpand) mogen als decor.
4. Geen getallen, prijzen of rangnamen in afbeeldingen: die verouderen. Tekst op een beeld is alleen het woordmerk en de
   tabnaam.
5. Deelafbeelding 1200 × 630: onderwerp in het middelste vierkant van 630 × 630 (berichtenapps snijden vierkant bij),
   woordmerk linksonder op een band van 120 px in `--bg-diep` met 92% dekking, tabnaam in Bitter 700 ernaast.
   `og:image:alt` beschrijft wat je ziet.
6. Geen PEGI-logo: het spel is niet door PEGI gekeurd. Leeftijd als eigen tekst "16+" en "casino 18+".

**De drie onderdelen.** Eén merk, drie namen, altijd met hetzelfde zinnetje over hoe ze samenhangen:

| Onderdeel | Naam in menu en kop | In een zin | Relatie |
|---|---|---|---|
| `/game` | Het spel (tab "Spel") | het klikspel | Gratis, de basis |
| `/stad` | Pixelstad | de Pixelstad | Zelfde account, personage, geld en rang; voor VIP en High roller |
| `/verhaal` | De Bezorger | het verhaal De Bezorger | Los verhaal met een eigen hoofdpersoon en eigen geld; hoofdstuk 1 gratis |

Vaste zin (voorpagina, hulp): "Het klikspel en de Pixelstad delen je account, je personage en je geld. De Bezorger is
een los verhaal over Luca, met een eigen spelstand." De Bezorger blijft zoals hij is: de site beschrijft hem met zijn eigen
beelden en titels en geeft hem op de site het label "een verhaal in Onderwereld". Geen nieuwe stijl over de
verhaalbeelden heen.

**Lidmaatschappen.** Gratis (S), VIP (M), High roller (L), zo geschreven als in 08 §6.5. Het label op de L-kaart wordt
**"Alles erin"** in plaats van "Beste keuze": het zegt wat waar is en is geen oordeel dat wij over de lezer uitspreken.
High roller is een gokterm; daarom komt er op de L-kaart, in banners en in deelbeelden van het lidmaatschap nooit een
fiche, dobbelsteen, kaart of roulette. Wel de beker L, de kroon en goud op fluweel.

**Nooit op de site:**

1. Verzonnen of geschatte aantallen: spelers, "duizenden", "#1", "populairste". Alleen getallen uit `feiten()`.
2. Recensies, citaten van spelers, sterren, "4,8 uit 5", `aggregateRating`. Ook niet "binnenkort".
3. Beloftes over echt geld: "verdien", "win", "uitbetalen", cashback in euro's. Spelgeld heet altijd spelgeld.
4. Nepschaarste: aftellers, "nog 3 plekken", "alleen vandaag". Een actie heeft een echte einddatum of bestaat niet.
5. Echte wijken, echte personen, echte merken en concurrenten (nu staat "Lijkt het op Omerta?" in de FAQ).
6. Drugsnamen, wapens in beeld, "verslavend" of "je kunt niet stoppen" als compliment.
7. Een nationaliteit of afkomst als beschrijving van een criminele groep.
8. Het PEGI-logo of een keurmerk dat we niet hebben.

## 3. Woordmerk en favicon

**Het idee.** De O is een stenen brugboog boven de gracht, met daaronder zijn spiegeling in drie golvende banden. Boog en
spiegeling samen maken de O. Het verwijst naar de start onder de brug, naar "Gracht bij avond" en naar het woord zelf.
Geen hoed, geen pistool, geen sigaar: die clichés heeft elk maffiaspel. De rest van het woord is Bitter 800 in zinsletter,
dezelfde letter als de koppen, zodat woordmerk en kop één familie zijn. Messing staat alleen in de O.

**Twee maten.** Vanaf 32 px hoog de boog in negen stenen met een sluitsteen (hieronder). Onder 32 px (kop van de site op
telefoon, 24 tot 28 px) een dichte boog: vervang het eerste pad door
`M0 -36.5A37.5 37.5 0 0 1 75 -36.5H60A22.5 22.5 0 0 0 15 -36.5Z`. Op 24 px lopen de voegen anders dicht tot een vlek
(getest). Vrije ruimte rond het woordmerk: de breedte van de n. Kleinste maat: 18 px hoog.

**Woordmerk, inline** (letters `currentColor`, O in `--messing`; voor e-mail en losse bestanden de vaste kleuren nacht
#E9B949/#EEF0EA en dag #A97A22/#13212A). 6 KB, gzip ±2,5 KB. Op de site staat het in de kop als `<a href="/"
aria-label="Onderwereld, naar de voorpagina">` met de SVG `aria-hidden`.

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -80 662 86" role="img" aria-labelledby="wm-t">
<title id="wm-t">Onderwereld</title>
<defs><clipPath id="wm-b0"><rect x="-5" y="-33.5" width="85" height="10"/></clipPath><clipPath id="wm-b1"><rect x="-5" y="-20" width="85" height="8.5"/></clipPath><clipPath id="wm-b2"><rect x="-5" y="-8" width="85" height="6.5"/></clipPath></defs>
<g fill="var(--messing,#E9B949)"><path d="M0 -36.5A37.5 37.5 0 0 1 2.03 -48.67L16.13 -43.53A22.5 22.5 0 0 0 15 -36.5ZM2.51 -49.98A37.5 37.5 0 0 1 8.33 -60.06L19.82 -50.42A22.5 22.5 0 0 0 16.61 -44.85ZM9.23 -61.14A37.5 37.5 0 0 1 18.15 -68.62L25.65 -55.63A22.5 22.5 0 0 0 20.72 -51.49ZM19.36 -69.32A37.5 37.5 0 0 1 30.3 -73.3L32.91 -58.53A22.5 22.5 0 0 0 26.86 -56.33ZM31.42 -75.02A39 39 0 0 1 43.58 -75.02L40.72 -58.77A22.5 22.5 0 0 0 34.28 -58.77ZM44.7 -73.3A37.5 37.5 0 0 1 55.64 -69.32L48.14 -56.33A22.5 22.5 0 0 0 42.09 -58.53ZM56.85 -68.62A37.5 37.5 0 0 1 65.77 -61.14L54.28 -51.49A22.5 22.5 0 0 0 49.35 -55.63ZM66.67 -60.06A37.5 37.5 0 0 1 72.49 -49.98L58.39 -44.85A22.5 22.5 0 0 0 55.18 -50.42ZM72.97 -48.67A37.5 37.5 0 0 1 75 -36.5L60 -36.5A22.5 22.5 0 0 0 58.87 -43.53Z"/><g opacity=".55"><path clip-path="url(#wm-b0)" transform="translate(1.5 0)" d="M0 -36.5A37.5 37.5 0 0 0 75 -36.5H60A22.5 22.5 0 0 1 15 -36.5Z"/><path clip-path="url(#wm-b1)" transform="translate(-2 0)" d="M0 -36.5A37.5 37.5 0 0 0 75 -36.5H60A22.5 22.5 0 0 1 15 -36.5Z"/><path clip-path="url(#wm-b2)" transform="translate(2.5 0)" d="M0 -36.5A37.5 37.5 0 0 0 75 -36.5H60A22.5 22.5 0 0 1 15 -36.5Z"/></g></g>
<path fill="currentColor" d="M83.5 0V-8.6L91.6 -11.3L89.6 -8.9V-44.7L91.6 -42L83.5 -44.8V-53.3L102.8 -54.2L104.9 -44.8L102.8 -45.5Q107.6 -50.3 113 -52.7Q118.4 -55 123.3 -55Q130 -55 134.6 -50.7Q139.2 -46.4 139.1 -37.6V-8.9L137.7 -11.2L145.2 -8.6V0H116.9V-8.6L124 -11.1L122.2 -8.6V-34.1Q122.2 -38.3 120.4 -40.3Q118.6 -42.2 115.7 -42.2Q113.4 -42.2 110.8 -41Q108.1 -39.8 105.5 -37.5L106.6 -39.8V-8.6L105.1 -11L111.8 -8.6V0Z M169.1 1.3Q163.3 1.3 158.8 -1.7Q154.4 -4.8 151.8 -10.8Q149.3 -16.8 149.3 -25.5Q149.3 -40.7 157 -47.9Q164.8 -55 179 -55Q180.8 -55 182.7 -54.9Q184.7 -54.8 186.7 -54.4L183.7 -52.6V-67.3L184.8 -65.8L177.1 -68.7V-77.2L200.6 -78.2V-9.3L198.7 -11.6L206.7 -8.6V-0L187.4 0.9L185.2 -7.8L187 -7.3Q182.6 -3 178.3 -0.8Q174 1.3 169.1 1.3ZM175.8 -11Q178 -11 180.4 -12.3Q182.9 -13.5 185.6 -15.9L183.7 -10.9V-45.9L185.7 -42Q181.6 -43.1 178.4 -43.1Q172.2 -43.1 169.6 -38.8Q167 -34.5 167 -27.1Q167 -22.2 168 -18.6Q169 -15 171 -13Q173 -11 175.8 -11Z M236.2 1.3Q228.7 1.3 223 -1.7Q217.3 -4.8 214.2 -10.9Q211.1 -16.9 211.1 -25.8Q211.1 -35 214.4 -41.5Q217.7 -48 223.8 -51.5Q229.9 -55 238.3 -55Q246.4 -55 251.5 -51.9Q256.6 -48.8 258.9 -43.3Q261.3 -37.9 261.3 -31.1Q261.3 -29.2 261.1 -27.2Q261 -25.2 260.5 -23.1H225V-32.4H246.2L243.8 -30.7Q243.9 -34.6 243.3 -37.3Q242.7 -40.1 241.2 -41.5Q239.6 -43 236.9 -43Q233.6 -43 231.8 -40.9Q230 -38.9 229.2 -35.6Q228.5 -32.3 228.5 -28.4Q228.5 -23.6 229.5 -19.7Q230.5 -15.8 233.1 -13.4Q235.7 -11.1 240.3 -11.1Q243.4 -11.1 247.1 -12.2Q250.9 -13.4 255 -15.6L260.6 -6.8Q254.6 -2.7 248.4 -0.7Q242.2 1.3 236.2 1.3Z M267.3 0V-8.6L274.9 -11.1L273.4 -8.7V-44.7L275.2 -42L267.3 -44.8V-53.3L286.6 -54.2L288.7 -44.9L286.6 -45.4Q291.2 -50.1 295.6 -52.6Q300 -55 304.9 -55Q308.1 -55 311.8 -54L310.9 -33.8H301.1L299.5 -44.6L301 -41.4Q300.5 -41.6 299.9 -41.7Q299.4 -41.8 298.8 -41.8Q296.1 -41.8 293.5 -40.1Q290.8 -38.4 289.1 -36L290.4 -40.4V-8.7L288.5 -11.1L298.1 -8.6V0Z M377.6 -53.2 399.4 -54.2V-45.6L393.5 -43.4L395.6 -45.1L383.5 0.2H365.2L355.4 -40.7L358.6 -40.6L347.3 0.2H329L317.8 -44.4L319.5 -43L313.8 -44.7V-53.2L338.5 -54.2V-45.6L332.1 -43.5L333.8 -44.7L340.9 -9.9H338.2L349.3 -53.3L366.4 -54.2L376.4 -9.3H373.9L381.9 -44.3L383.3 -42.8L377.6 -44.7Z M427.5 1.3Q420 1.3 414.3 -1.7Q408.6 -4.8 405.5 -10.9Q402.4 -16.9 402.4 -25.8Q402.4 -35 405.7 -41.5Q409 -48 415.1 -51.5Q421.2 -55 429.6 -55Q437.7 -55 442.8 -51.9Q447.9 -48.8 450.2 -43.3Q452.6 -37.9 452.6 -31.1Q452.6 -29.2 452.4 -27.2Q452.3 -25.2 451.8 -23.1H416.3V-32.4H437.5L435.1 -30.7Q435.2 -34.6 434.6 -37.3Q434 -40.1 432.5 -41.5Q430.9 -43 428.2 -43Q424.9 -43 423.1 -40.9Q421.3 -38.9 420.5 -35.6Q419.8 -32.3 419.8 -28.4Q419.8 -23.6 420.8 -19.7Q421.8 -15.8 424.4 -13.4Q427 -11.1 431.6 -11.1Q434.7 -11.1 438.4 -12.2Q442.2 -13.4 446.3 -15.6L451.9 -6.8Q445.9 -2.7 439.7 -0.7Q433.5 1.3 427.5 1.3Z M458.6 0V-8.6L466.2 -11.1L464.7 -8.7V-44.7L466.5 -42L458.6 -44.8V-53.3L477.9 -54.2L480 -44.9L477.9 -45.4Q482.5 -50.1 486.9 -52.6Q491.3 -55 496.2 -55Q499.4 -55 503.1 -54L502.2 -33.8H492.4L490.8 -44.6L492.3 -41.4Q491.8 -41.6 491.2 -41.7Q490.7 -41.8 490.1 -41.8Q487.4 -41.8 484.8 -40.1Q482.1 -38.4 480.4 -36L481.7 -40.4V-8.7L479.8 -11.1L489.4 -8.6V0Z M532.9 1.3Q525.4 1.3 519.7 -1.7Q514 -4.8 510.9 -10.9Q507.8 -16.9 507.8 -25.8Q507.8 -35 511.1 -41.5Q514.4 -48 520.5 -51.5Q526.6 -55 535 -55Q543.1 -55 548.2 -51.9Q553.3 -48.8 555.6 -43.3Q558 -37.9 558 -31.1Q558 -29.2 557.8 -27.2Q557.7 -25.2 557.2 -23.1H521.7V-32.4H542.9L540.5 -30.7Q540.6 -34.6 540 -37.3Q539.4 -40.1 537.9 -41.5Q536.3 -43 533.6 -43Q530.3 -43 528.5 -40.9Q526.7 -38.9 525.9 -35.6Q525.2 -32.3 525.2 -28.4Q525.2 -23.6 526.2 -19.7Q527.2 -15.8 529.8 -13.4Q532.4 -11.1 537 -11.1Q540.1 -11.1 543.8 -12.2Q547.6 -13.4 551.7 -15.6L557.3 -6.8Q551.3 -2.7 545.1 -0.7Q538.9 1.3 532.9 1.3Z M586.1 -9.7 585 -11.1 592.2 -8.6V0H563.1V-8.6L570.3 -11.1L569.1 -9.7V-67.4L570.1 -66.4L563.1 -68.7V-77.2L586.1 -78.2Z M616.8 1.3Q611 1.3 606.5 -1.7Q602.1 -4.8 599.5 -10.8Q597 -16.8 597 -25.5Q597 -40.7 604.7 -47.9Q612.5 -55 626.7 -55Q628.5 -55 630.4 -54.9Q632.4 -54.8 634.4 -54.4L631.4 -52.6V-67.3L632.5 -65.8L624.8 -68.7V-77.2L648.3 -78.2V-9.3L646.4 -11.6L654.4 -8.6V-0L635.1 0.9L632.9 -7.8L634.7 -7.3Q630.3 -3 626 -0.8Q621.7 1.3 616.8 1.3ZM623.5 -11Q625.7 -11 628.1 -12.3Q630.6 -13.5 633.3 -15.9L631.4 -10.9V-45.9L633.4 -42Q629.3 -43.1 626.1 -43.1Q619.9 -43.1 617.3 -38.8Q614.7 -34.5 614.7 -27.1Q614.7 -22.2 615.7 -18.6Q616.7 -15 618.7 -13Q620.7 -11 623.5 -11Z"/>
</svg>
```

Bouw: de letters komen uit `Bitter[wght].ttf` (instantie wght 800, maat 100, spatiëring +1, start x 81) met
fontTools `SVGPathPen`; het script (±40 regels) hoort als `scripts/beeld/woordmerk.py` in de repo, zodat een andere
spatiëring één getal is. Lockup met ondertitel: ondertitel als HTML-tekst in Schibsted 400, `--tekst-2`, 0,28 keer de
hoogte van het woordmerk, links uitgelijnd op de n, niet in de SVG.

**Favicon** (`/icons/icon.svg`, 32-raster, dichte boog, twee banden; ook bron voor `favicon.ico` 32 en de PNG's):

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
<defs><clipPath id="fv-b0"><rect x="-1" y="16.9" width="34" height="3.8"/></clipPath><clipPath id="fv-b1"><rect x="-1" y="22.1" width="34" height="3.4"/></clipPath></defs>
<rect width="32" height="32" rx="7" fill="#0E161B"/>
<path fill="#E9B949" d="M4 15.5A12 12 0 0 1 28 15.5H22.8A6.8 6.8 0 0 0 9.2 15.5Z"/>
<g fill="#E9B949" opacity=".6"><path clip-path="url(#fv-b0)" transform="translate(.6 0)" d="M4 15.5A12 12 0 0 0 28 15.5H22.8A6.8 6.8 0 0 1 9.2 15.5Z"/><path clip-path="url(#fv-b1)" transform="translate(-.8 0)" d="M4 15.5A12 12 0 0 0 28 15.5H22.8A6.8 6.8 0 0 1 9.2 15.5Z"/></g>
</svg>
```

Het donkere vlak blijft ook in een licht browserthema staan: messing op wit haalt geen 2:1, op gracht wel (10:1).

**App-icoon** (`maskable-512`, `apple-touch-icon` 180 en, op een afgeronde tegel met `rx 112` en doorzichtige hoeken,
`icon-192` en `icon-512` met `purpose: any`). Boog in stenen met verloop van `--messing-licht` naar `--messing-diep`,
waterlijn op 49%, zachte lantaarngloed. De boog reikt tot 158 px van het midden, binnen de veilige cirkel van 204 px.

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs>
<linearGradient id="ap-lucht" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#152129"/><stop offset=".488" stop-color="#101A20"/><stop offset=".488" stop-color="#0B1317"/><stop offset="1" stop-color="#0E161B"/></linearGradient>
<linearGradient id="ap-boog" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F6D27A"/><stop offset=".55" stop-color="#E9B949"/><stop offset="1" stop-color="#A97A22"/></linearGradient>
<radialGradient id="ap-gloed" cx=".5" cy=".46" r=".5"><stop offset="0" stop-color="#F6C26B" stop-opacity=".22"/><stop offset="1" stop-color="#F6C26B" stop-opacity="0"/></radialGradient>
<clipPath id="ap-b0"><rect x="101" y="260" width="310" height="42"/></clipPath><clipPath id="ap-b1"><rect x="101" y="314" width="310" height="40"/></clipPath><clipPath id="ap-b2"><rect x="101" y="366" width="310" height="30"/></clipPath>
</defs>
<rect width="512" height="512" fill="url(#ap-lucht)"/><rect width="512" height="512" fill="url(#ap-gloed)"/>
<path fill="url(#ap-boog)" d="M106 250A150 150 0 0 1 114.21 201.05L168.73 220.89A92 92 0 0 0 164 250ZM115.92 196.35A150 150 0 0 1 139.5 155.51L183.94 192.8A92 92 0 0 0 170.44 216.2ZM142.72 151.68A150 150 0 0 1 178.85 121.36L207.85 171.6A92 92 0 0 0 187.16 188.97ZM183.18 118.86A150 150 0 0 1 227.49 102.73L237.57 159.87A92 92 0 0 0 212.18 169.11ZM231.03 93.99A158 158 0 0 1 280.97 93.99L269.51 159A92 92 0 0 0 242.49 159ZM284.51 102.73A150 150 0 0 1 328.82 118.86L299.82 169.11A92 92 0 0 0 274.43 159.87ZM333.15 121.36A150 150 0 0 1 369.28 151.68L324.84 188.97A92 92 0 0 0 304.15 171.6ZM372.5 155.51A150 150 0 0 1 396.08 196.35L341.56 216.2A92 92 0 0 0 328.06 192.8ZM397.79 201.05A150 150 0 0 1 406 250L348 250A92 92 0 0 0 343.27 220.89Z"/>
<g fill="#E9B949" opacity=".5"><path clip-path="url(#ap-b0)" transform="translate(5 0)" d="M106 250A150 150 0 0 0 406 250H348A92 92 0 0 1 164 250Z"/><path clip-path="url(#ap-b1)" transform="translate(-7 0)" d="M106 250A150 150 0 0 0 406 250H348A92 92 0 0 1 164 250Z"/><path clip-path="url(#ap-b2)" transform="translate(9 0)" d="M106 250A150 150 0 0 0 406 250H348A92 92 0 0 1 164 250Z"/></g>
</svg>
```

Wat ik zag bij `rsvg-convert`: op 16 px blijft de boog leesbaar en worden de banden één zachte streep; op 32 px zijn
boog en twee banden los te zien; op 180 en 512 px lees je de stenen en de sluitsteen als brug, niet als zon (de eerste
versie zonder stenen leek op een ondergaande zon; daarom de voegen). Manifest: `background_color` en `theme_color`
#0E161B (nu #08090b), `description` de kernzin zonder getal (nu "Klim op van straatrat tot Peetvader."), `start_url`
`/game` (nu `/game.html`), `orientation` weg (de Pixelstad wil liggend kunnen).

## 4. Toets: wat er nu ligt

**Goed.**
- 08 §6 (stijlgids) en 03-ui/10 (woordenlijst) zijn streng en Nederlands; de tabel "Wat we niet schrijven" en de controle
  in 08 §9 dekken de meeste toonfouten. 08 §4.6 zegt "Er valt niets echts te winnen" en "Het huis wint op den duur": goed.
- 03 §2.1 "Gracht bij avond" geeft het spel een eigen, Nederlandse plek. Het prototype (`start-1440`) laat zien dat het
  werkt: messing, gevels, personage in rust, rustige koppen in Bitter.
- 08 §5 laat de bouw falen bij een ontbrekend getal; dat maakt verzonnen cijfers op de site technisch onmogelijk.
- De tekenproef (`01-overzicht`) heeft een gemengde cast zonder karikatuur; dat is de basis voor beeldregel 3 hierboven.

**Fout of zwak.**

| # | Wat | Waar | Waarom en wat het wordt |
|---|---|---|---|
| 1 | Merk nu oranje neon, hoofdletters, gleufhoed als icoon | `icons/favicon.svg`, `icon.svg`, `lp.css:96`, `og.jpg` | Hoed is het cliché van elk maffiaspel en past niet bij Gracht bij avond. Wordt §3 |
| 2 | Drie ondertitels: "Van rookie tot peetvader" (`brand.json`), "Klim op van straatrat tot Peetvader." (manifest), "Van {rang_eerste} tot {rang_laatste}" (08 §4.1) | | Eén vaste ondertitel en één kernzin (§2). "Peetvader" als belofte in de kop verheerlijkt de top van de maffia; als rangnaam in een lijst is hij prima |
| 3 | `og.jpg` met "€250" en "20 rangen" in het beeld | `public/og.jpg` | Getallen in beeld verouderen (beeldregel 4) |
| 4 | "Nederlands maffiaspel" als genre | 08 §4.1, §4.9, §4.20, §7.1 | Wordt "Nederlands misdaadspel"; "maffiaspel" alleen in title en meta (beslispunt 2) |
| 5 | Families beschreven naar afkomst: "Jonge honden uit Amsterdam-West", "Oost-Europese broederschap", "kartel ... tot diep in Zuid-Amerika", "Ouderwetse Italianen", Kurogumi met "tatoeages tot aan de pols" | `data.js:117-125`, `pc-families` | De Nederlandse families zijn bankiers en rechercheurs, de buitenlandse zijn bendes. Beschrijf elke familie naar wat ze doen en waar ze sterk in zijn; geen nationaliteit en geen echte wijk. 08 §6.6 voorbeeld 10 laat "Amsterdam-West" staan: ook weg |
| 6 | Echte wijken met misdaadgetallen: Zuidoost `rob:1.35`, Bos en Lommer bij hasj, "Flat in de Bijlmer" bij carjacken, achtergrond "Straatkind uit de Bijlmer" | `pages/dealen.js:11-13`, `pages/carjack.js:11`, ontwerp 06 §(achtergronden) r. 305 | Precies het stigma uit Pinkster e.a. Verzonnen buurtnamen in de nieuwe stad; ook in het klikspel |
| 7 | Stadsdeel "Maashaven" met "smokkel" | 08 §4.3 | Maashaven is een echte buurt in Rotterdam-Zuid. Verzonnen naam (bijvoorbeeld Havenkant, eerst nagaan dat die niet bestaat). "Domstad" is een bijnaam, "Grachtengordel" een rijk werelderfgoed: die kunnen blijven |
| 8 | "Loop zelf door Amsterdam, Rotterdam en Utrecht" | prototype `start-1440` (kaart Pixelstad) | Moet "een stad die lijkt op"; we bouwen geen echte stad na |
| 9 | Drie tabellen met tabkleuren die elkaar tegenspreken | 08 §3.1 (`--w-*`, #ff7a1a), 03 §9.2, 03-ui/04 §3.8 | Kies 03-ui/04 §3.8; de andere twee verwijzen ernaar |
| 10 | Woordmerk in Big Shoulders 900 | 03 §2.3 | De smalle blokletter hoort bij de oude Natriumnacht. Woordmerk in Bitter-paden, Big Shoulders vervalt (één letterbestand minder) |
| 11 | Label "Beste keuze" en drie verschillende prijzen: site €4,99/€9,99, prototype €8,99 met "€2 meer dan VIP" en een knop "Per jaar", 08 €4,99/€7,99 | `pc-lidmaatschap`, `proto/lidmaatschap-390`, 08 §4.8 en vragen | Eén bron (`lid-data.js`); label "Alles erin"; "Per jaar" pas tonen als de eigenaar dat kiest |
| 12 | "Lijkt het op Omerta?" in de FAQ | `lp-views.js:385` | Naam van een concurrent (08 §6.4). Weg |
| 13 | Koppen als formule en reclame: "Zelfde stad. Nu loop je er zelf doorheen.", "40 voordelen. Echte getallen.", "Kies je kant.", "De stad wacht niet." | `lp-shots` | 08 vervangt ze al; de controle in 08 §9 punt 4 moet ze vangen |
| 14 | Verhaal-banner "flats op de achtergrond" bij de Westbuurt | 08 §4.4 | Flats als decor voor misdaad zijn het beeld van "probleemwijk". Kies een beeld van Luca op zijn scooter bij de pizzeria |

## 5. Wat eruit kan en wat moet blijven

**Eruit**: gleufhoed als merkteken, oranje #FF7A1A als merkkleur, Big Shoulders, de oude `og.jpg`, alle afkomst en echte
wijken in familie- en buurtteksten, "Beste keuze", "Omerta", "Van rookie tot peetvader" als ondertitel.
**Blijven**: de naam Onderwereld, de Berlagebrug als startplek (een monument, geen wijk), Gracht bij avond, messing als
enige merkkleur, de stijlgids van 08 §6, Gratis/VIP/High roller met S/M/L, De Bezorger met zijn eigen beelden.

## 6. Vijf beslispunten voor de hoofdontwerper

1. **Brugboog-O als merkteken, woordmerk in Bitter-paden, Big Shoulders weg.** Advies: ja, met de twee maten uit §3.
   Risico als niet: een merk dat op elk ander maffiaspel lijkt en een extra letterbestand voor één woord.
2. **Ondertitel "Een Nederlands misdaadspel", "maffiaspel" alleen in title en meta.** Advies: ja. Risico als niet: het
   genrewoord haalt de Italiaanse clichés binnen die we in beeld juist weglaten. Risico als wel: iets minder zoekverkeer
   op "maffia"; daarom blijft het in de title staan.
3. **Geen afkomst bij families en geen echte wijken bij misdaad, in spel en site.** Advies: ja; teksten in `data.js`,
   `dealen.js`, `carjack.js`, ontwerp 06 (achtergronden) en 08 §4.3 herschrijven, plus een woordenlijst met echte
   wijknamen in `site-check.js` die alleen bij monumenten mag. Risico als niet: een 16+-spel dat bewoners van Zuidoost en
   West wegzet, en dat in een recensie of klacht terugkomt.
4. **Label "Alles erin" in plaats van "Beste keuze", en nooit gokbeeld bij High roller.** Advies: ja. Risico als niet:
   een sturend oordeel op de prijskaart en een betaald niveau dat aan gokken gekoppeld wordt op een site voor 16-jarigen.
5. **Lijst "Nooit op de site" (§2) in `site-check.js`**: fail op cijferwoorden zonder plaatshouder in de buurt
   ("duizenden", "#1"), op `aggregateRating`, "review", "sterren", "verdien", "win", "PEGI", drugsnamen en echte
   wijknamen; deelbeelden zonder cijfers. Advies: ja. Risico als niet: bij de eerste haastige update staat er
   "al 10.000 spelers" op de voorpagina.

Voor de eigenaar (naar `vragen.md`): laat de naam Onderwereld nagaan in het Benelux-merkenregister (het is een gewoon
woord, dus zwak te beschermen), en kies of de site op een eigen domein komt; `mob.lunxa.com` staat op elke deelkaart en
heeft niets met de naam te maken.

## Bronnen

- Mailchimp Content Style Guide, Voice and Tone: https://styleguide.mailchimp.com/voice-and-tone/
- ACM, Reviews en beoordelingen gebruiken: https://www.acm.nl/nl/verkoop-aan-consumenten/reclame-en-verleiden/online-beinvloeden/reviews-en-beoordelingen-gebruiken
- ACM, Leidraad bescherming online consument 2024: https://www.acm.nl/system/files/documents/leidraad-bescherming-online-consument-2024.pdf
- Google Search Central, Review snippet structured data: https://developers.google.com/search/docs/advanced/structured-data/review-snippet
- PEGI, What do the labels mean: https://www.pegi.info/what-do-the-labels-mean
- Gambling Insider NL, Ksa grijpt in met nieuwe leidraad voor gokreclame: https://www.gamblinginsider.com/nl/nieuws/102470/ksa-grijpt-in-met-nieuwe-leidraad-dit-sijn-de-regels-voor-gokreclame
- Tampere PlayLab, "Forget about it!" Mafia games represent Italians as part of La Famiglia: https://www.tuni.fi/playlab/forget-about-it-mafia-games-represent-italians-as-part-of-la-famiglia/
- Pinkster, Ferier en Hoekstra, On the Stickiness of Territorial Stigma (Antipode 2020): https://pure.uva.nl/ws/files/59614824/anti.12608.pdf
- Evil Martians, How to Favicon: six files that fit most needs: https://evilmartians.com/chronicles/how-to-favicon-in-six-files-that-fit-most-needs
- web.dev, Adaptive icon support in PWAs with maskable icons: https://web.dev/articles/maskable-icon
- CreativePro, TypeTalk: Scaling Logos: https://creativepro.com/typetalk-scaling-logos/
