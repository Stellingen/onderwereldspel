# Sfeerbeelden van de site (M5-04)

Alles hier wordt gemaakt door `node scripts/beeld/maak.js` (bron: `scripts/beeld/*`). Niet met de hand aanpassen; pas het
script aan en draai het opnieuw. Geen beeld komt van een andere host. `nachtstad.svg` is niet van dit pakket (laat staan tot
de sitebouwer het niet meer gebruikt).

## Wat er komt (vaste namen en maten)

### 1. Openingsbeeld startpagina: vijf lagen voor parallax

Alle lagen hebben dezelfde viewBox `0 0 2560 1200` en worden precies op elkaar gelegd, onderkant gelijk.
Insteek: `object-fit: cover; object-position: 50% 100%` (of `background-position: center bottom; background-size: cover`).
Het onderwerp (maan, middenboog van de brug, twee lantaarns, pyloon) staat in de middelste 680 px (x 940 tot 1620), zodat
een staand beeld op 390 px breed (bijvoorbeeld 390 × 640 tot 390 × 760) goed blijft.

| Laag | Los bestand | Fragment in `start-lagen.svg` | Wat | Dekkend | Parallax (advies) |
|---|---|---|---|---|---|
| 1 | `start-1-lucht.svg` | `#lucht` | lucht, maan met kring, wolken met maanrand, sterren | ja, hele vlak | 0,15 |
| 2 | `start-2-verte.svg` | `#verte` | Maasoever in de verte: hoogbouw met lichtjes en de tuibrug, mistband | onderste deel | 0,3 |
| 3 | `start-3-grachten.svg` | `#grachten` | rij grachtenpanden met warme ramen, bomen, kade, gracht met spiegeling | onderste deel | 0,5 |
| 4 | `start-4-brug.svg` | `#brug` | boogbrug met lantaarns, water met spiegeling en rimpeling, natte kade vooraan | onderste deel | 0,75 |
| 5 | `start-5-regen.svg` | `#regen` | regen en lage mist, doorzichtig | nee | 1 (staat stil, of laat de regen langzaam zakken) |

- Eén verzoek: gebruik `start-lagen.svg#lucht`, `start-lagen.svg#verte` enzovoort (SVG-fragmenten met `<view>`); de browser
  haalt het bestand één keer. De losse bestanden zijn er voor wie liever losse lagen gebruikt.
- Elke laag loopt onder zijn silhouet dicht door tot de onderkant, dus schuiven van een achterste laag geeft geen gat.
  Schuif lagen alleen verticaal en hooguit 8 % van de hoogte; laat de onderste 15 % van het beeld (de kade) vaststaan.
- `start.svg`: alle lagen plat in één bestand (zelfde viewBox), voor "minder beweging", tegels en foutpagina's.
- Vooraan op de kade (y 1060 tot 1200, de onderste 12 %) is ruimte voor twee of drie personages; die tekent de bouwer van
  `persoon.js`. Mensen staan niet in de beelden van dit pakket (hooguit een silhouet).
- Titel en knop: links op 1440 (de linker 5/12 is rustige lucht en donkere panden), op 390 bovenin in de lucht.

### 2. Sfeerbeeld per tab: 21:9, viewBox `0 0 1600 686`

`tab-spel.svg`, `tab-klussen.svg`, `tab-casino.svg`, `tab-families.svg`, `tab-lidmaatschap.svg`,
`tab-verhaal.svg`, `tab-hulp.svg`.

- Insteek: `<img fetchpriority="high" width="1600" height="686">` met `object-fit: cover; object-position: 50% 50%`.
- Op 390 × 260 (3:2) blijft x 285 tot 1315 over; het onderwerp staat daarbinnen, iets rechts van het midden (x 700 tot 1250),
  zodat de tekst op 1440 links op 5/12 op het donkere deel staat. De linkerrand loopt al donker af; een extra verloop mag.
- Kleurzweem per tab (gebakken in het beeld, zelfde tint als de tabkleur): Spel messing, Klussen `--deel-straat`,
  Verhaal #F58350, Casino rood en `--deel-casino`, Families `--deel-jij`, Lidmaatschap `--hr`,
  Hulp `--tekst-2`.
- Onderwerp: Spel straat onder een brug · Klussen steeg met deur en koevoet · Casino zaal met tafels en rood licht · Families lange tafel
  onder een lamp · Lidmaatschap bar met menukaart · Verhaal bezorgscooter in de regen · Hulp telefooncel bij een kiosk.

### 3. Deelbeelden en banner (JPEG, gemaakt uit dezelfde SVG's)

- `og/og-algemeen.jpg` 1200 × 630 (openingsbeeld, woordmerk linksonder op een band van 120 px).
- `og/og-<tab>.jpg` 1200 × 630 voor elke tab (spel, klussen, casino, families, lidmaatschap, verhaal, hulp).
- `banner-1500x500.jpg` brede banner (profielkop sociale media), `banner-1600x686.jpg` 21:9 voor nieuws en mails.

De Pixelstad staat niet op de site (besluit eigenaar 12 december, STIJL.md): `scripts/beeld/tabs.js` kent zijn tekening nog,
maar `maak.js` maakt geen `tab-pixelstad.svg` en geen `og-pixelstad.jpg` meer.

### 4. Schermen uit het spel (A2-8)

`spel-start`, `spel-klus`, `spel-bajes`, `spel-familie`, `mg-grab`, `mg-talk`, `casino-roulette`: elk als `<naam>.webp`
(360 × 779) en `<naam>-2x.webp` (720 × 1558), gemaakt met `node scripts/site-beelden.js` op een eigen server met een
gevuld account. De site toont ze in telefoonkaders met srcset (`public/site/v-tab.js`, `telefoon`).

## Groottes

Zie de tabel onderaan, door het script bijgewerkt. Let op de budgetten (ontwerp 08 §2.5 en §7): het openingsbeeld is
over de lijn ongeveer 17 KB (brotli) of 23 KB (gzip) en past zo binnen "beelden boven de vouw ≤ 25 KB". Lever het dus
verpakt uit (brotli of gzip voor `image/svg+xml`). Spel en Lidmaatschap komen onverpakt boven de 8 KB van 08 §2.5
uit (8,1 en 8,8 KB); verpakt zijn ze allemaal ≤ 2,3 KB. Geen enkele SVG heeft tekst, script of een adres van buiten.
Overzicht van alles op 1440 en 390: `docs/revamp/bouw/beeld/site-sfeer.png`. Test: `node --test tests/eenheid/site-beeld.test.js`.
<!-- groottes -->
| Bestand | Bytes | gzip | brotli | Elementen |
|---|---|---|---|---|
| `start-1-lucht.svg` | 13489 | 3573 | 2810 | 45 |
| `start-2-verte.svg` | 5446 | 1931 | 1688 | 28 |
| `start-3-grachten.svg` | 46704 | 9868 | 7391 | 88 |
| `start-4-brug.svg` | 23605 | 7409 | 5770 | 110 |
| `start-5-regen.svg` | 2374 | 928 | 794 | 25 |
| `start-lagen.svg` | 91729 | 22730 | 17152 | 298 |
| `start.svg` | 91138 | 22599 | 17138 | 288 |
| `tab-casino.svg` | 7300 | 1828 | 1593 | 76 |
| `tab-families.svg` | 4261 | 1336 | 1196 | 55 |
| `tab-hulp.svg` | 5899 | 1580 | 1381 | 78 |
| `tab-klussen.svg` | 6189 | 1703 | 1484 | 90 |
| `tab-lidmaatschap.svg` | 8795 | 2253 | 1867 | 61 |
| `tab-spel.svg` | 8128 | 2241 | 1895 | 74 |
| `tab-verhaal.svg` | 6894 | 1799 | 1601 | 84 |
| `og/og-algemeen.jpg` | 73938 |  |  |  |
| `og/og-casino.jpg` | 50218 |  |  |  |
| `og/og-families.jpg` | 33911 |  |  |  |
| `og/og-hulp.jpg` | 49900 |  |  |  |
| `og/og-klussen.jpg` | 47860 |  |  |  |
| `og/og-lidmaatschap.jpg` | 60269 |  |  |  |
| `og/og-spel.jpg` | 52612 |  |  |  |
| `og/og-verhaal.jpg` | 52370 |  |  |  |
| `banner-1500x500.jpg` | 113506 |  |  |  |
| `banner-1600x686.jpg` | 141181 |  |  |  |
