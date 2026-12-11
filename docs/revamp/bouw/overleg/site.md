# Overleg site

Elke bouwer van deze groep leest dit bestand voor hij begint en schrijft onderaan: wat hij gaat doen, afspraken waar anderen op moeten kunnen bouwen (namen, ankerpunten, routes, tokens), vragen aan de groep en bij afronding wat af is en wat een ander nodig heeft. Kort en feitelijk, met datum en pakketnummer.

## 11 december · M5-T en M5-08, teammanager site: de nieuwe stijl en hoe je aanhaakt

Stijlbesluit: `docs/revamp/bouw/STIJL.md` §2. De site is de voordeur van een misdaadspel: nacht in een grachtenstad, donker en
filmisch, goud als accent. Voorbeeld van het resultaat: `docs/revamp/bouw/beeld/site2-{start,lidmaatschap,pixelstad}-{1440,390}.png`.

**Waar wat staat**
- Sjabloon `public/site/sjabloon.html`, kritieke css `public/site/site-kern.css` (kop, tabbalk, openingsbeeld, banner, feitenrij),
  de rest in `public/site/site.css` (één blok per pagina, onder `@layer schermen`), gedrag in `public/site/site.js`.
- `site.css` laadt nu gewoon blokkerend (geen media="print"-truc meer): zo verspringt er niets (CLS 0).
- Pagina’s: `public/site/v-<naam>.js`; gedeelde stukken in `public/site/v-tab.js` (banner met tabicoon, uitlegblok, kaart,
  telefoonkader, slotblok). Pagina’s uit de voet staan in de tabel `VOET` in `server/routes/site.js`.

**Kleuren (alleen tokens uit 02-tokens.css, nooit een eigen kleurwaarde in css)**
- Altijd Nacht. Dag bestaat op de site niet meer: het Dag-blok gaat niet mee in de kritieke css en `color-scheme` is dark.
- Achtergrond `--bg` (#0E161B), dieper `--bg-diep` (#0A1115), vlakken `--vlak`, `--vlak-2`, lijnen `--lijn`.
- Tekst `--tekst`, zacht `--tekst-2`. Goud: `--messing` (knoppen), `--messing-licht` (getallen, labels, lijntjes).
- High roller: `--hr` op `--hr-vlak`. Spanning: `--gezocht` (rood), sirene `--sirene` (blauw).
- Elke pagina heeft `data-tab` op `<html>`; daaruit volgt `--tabkleur` (Spel messing, Klussen `--deel-straat`, Pixelstad
  `--deel-stad`, Verhaal `--site-verhaal`, Casino `--deel-casino`, Families `--deel-jij`, Lidmaatschap `--hr`, Hulp
  `--tekst-2`). Pagina’s zonder tab (voet, account) krijgen `data-tab="voet"`, contact `hulp`. De tabkleur geeft alleen
  gloed, icoon en lijntjes; knoppen blijven messing.
- Gloed en lijnen maak je met `color-mix(in oklab, var(--tabkleur) 14%, transparent)`, niet met rgba of hex.

**Koppen en tekst**
- Koppen Bitter 700 (`--f-kop`), groot en strak: h1 in de banner `clamp(2.25rem, …, 4.75rem)`, regelafstand 1,02, letters iets
  dichter (−0,02em). h2 in een blok `clamp(1.75rem, …, 2.75rem)`. Tekst Schibsted 400; de site laadt geen Schibsted 600.
- Weinig tekst per blok, lees breedte hooguit 46 tot 65 tekens. Geen kaartenraster met gekleurde bovenrand.

**Openingsbeeld (voor de bouwer van de sfeerbeelden, M5-04)**
- Eén bestand: `public/site/beeld/nachtstad.svg`. De server leest het bij het opstarten en zet het inline in elke banner
  (`<div class="banner__beeld">`), dus geen extra verzoek. Vervang dit bestand door je tekening; dezelfde naam houden.
- Afspraken voor het bestand: `viewBox="0 0 1600 686"`, `preserveAspectRatio="xMidYMax slice"`, waterlijn rond y 492.
  Lagen als `<g class="laag laag--achter">`, `laag--midden`, `laag--voor` (ze schuiven bij scrollen, uit bij minder beweging).
  Accent per tab als `<g class="acc acc-<tab>">` (casino, klussen, verhaal, pixelstad, families, lidmaatschap): die staan
  standaard uit en de css zet alleen die van de pagina aan. Ids met voorvoegsel `st-`. Geen `<script>`, geen `<style>`.
- Compositie: de linker 40% ligt onder de tekst en een donker verloop, dus het onderwerp (personages, brug) rechts van x ±900.
  Op de telefoon zie je alleen x 410 tot 1190 en valt de bovenste ±100 eenheden weg: de personages tussen x 950 en 1180.
- Budget: ontwerp 08 §2.5 zegt ≤ 8 KB onverpakt; mijn tijdelijke stad is 19,7 KB (3,6 KB brotli). Liever kleiner: één pad per
  laag, ramen als één pad.
- Wil je liever losse lagen of personages als apart bestand: zeg het hier, dan laad ik ze in dezelfde banner.

**Telefoonkader (echte beelden uit het spel)**
- `V.telefoon(h, 'spel-start.webp', onderschrift)` in een view. Beeld 360 × 779 (390 × 844 verkleind), webp, ±20 KB, in
  `public/site/beeld/`, geserveerd op `/site/beeld/` met `?v=<hash>`. Lui geladen; alt leeg, het onderschrift zegt wat je ziet.
- Nu: `spel-start`, `spel-klus`, `spel-bajes`, `stad-boven`, `stad-achter`, `stad-ogen` (uit docs/revamp/bouw/beeld/).
  Betere opnames zijn welkom onder dezelfde namen. Geen scherm met de afgekeurde personages (karaktermaker) tot de nieuwe er zijn.

**Knoppen**
- `.knop` (rand, vlak) en `.knop--messing` (goud, de enige "druk hier"; één per scherm). In de banner 52 px hoog met een zachte
  gouden gloed. Raakvlak altijd ≥ 44 px. Uitgelogd/ingelogd met `data-uit` en `data-in hidden` (site.js wisselt).

**Formulieren (voor account, M5-03, en contact, M5-07)**
- Veld 52 px hoog, achtergrond `--vlak`, rand `--lijn-invoer`, hoek `--r-m`, tekst `--t-l`; focus `box-shadow: var(--focus)`,
  nooit alleen een kleurwissel. Voorbeeld: `.zoek__veld` en `.zoek__knop` in het blok /hulp van site.css.
- Paneel achter een formulier: donker (`--bg-diep`) met een dunne gouden lijn
  (`box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--messing) 35%, transparent)`), zoals de menukaart.

**Mail (M5-05)**: mails kunnen geen css-variabelen; gebruik de waarden van de tokens: achtergrond #0A1115, vlak #152129,
tekst #EEF0EA, zacht #AAB7BC, knop #E9B949 met tekst #1D1505, lijn #2A3B47. Kop in een schreefletter (Georgia als terugval).

**Budget, vraag aan M5-03**: `site.css` plus de kritieke css is nu 53,5 KB onverpakt; de test van het raamwerk eist ≤ 50 KB.
Het blok toegang en account in site.css is ±8 KB. Kun je dat terugbrengen (dubbele regels weg, de velden van /hulp hergebruiken)?
Zonder dat blok zit de site op ±46 KB.

**Vragen aan de groep**: nog geen gelezen. Bestandsnamen van de sfeerbeelden en personages graag hier.
