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

`tab-spel.svg`, `tab-klussen.svg`, `tab-pixelstad.svg`, `tab-casino.svg`, `tab-families.svg`, `tab-lidmaatschap.svg`,
`tab-verhaal.svg`, `tab-hulp.svg`.

- Insteek: `<img fetchpriority="high" width="1600" height="686">` met `object-fit: cover; object-position: 50% 50%`.
- Op 390 × 260 (3:2) blijft x 285 tot 1315 over; het onderwerp staat daarbinnen, iets rechts van het midden (x 700 tot 1250),
  zodat de tekst op 1440 links op 5/12 op het donkere deel staat. De linkerrand loopt al donker af; een extra verloop mag.
- Kleurzweem per tab (gebakken in het beeld, zelfde tint als de tabkleur): Spel messing, Klussen `--deel-straat`,
  Pixelstad `--deel-stad`, Verhaal #F58350, Casino rood en `--deel-casino`, Families `--deel-jij`, Lidmaatschap `--hr`,
  Hulp `--tekst-2`.
- Onderwerp: Spel straat onder een brug · Klussen steeg met deur en koevoet · Pixelstad stad schuin van boven met verkeer
  (decor tot er echte stadsbeelden zijn, ontwerp 08 §2.5) · Casino zaal met tafels en rood licht · Families lange tafel
  onder een lamp · Lidmaatschap bar met menukaart · Verhaal bezorgscooter in de regen · Hulp telefooncel bij een kiosk.

### 3. Deelbeelden en banner (JPEG, gemaakt uit dezelfde SVG's)

- `og/og-algemeen.jpg` 1200 × 630 (openingsbeeld, woordmerk linksonder op een band van 120 px).
- `og/og-<tab>.jpg` 1200 × 630 voor elke tab (spel, klussen, pixelstad, casino, families, lidmaatschap, verhaal, hulp).
- `banner-1500x500.jpg` brede banner (profielkop sociale media), `banner-1600x686.jpg` 21:9 voor nieuws en mails.

## Groottes

Zie de tabel onderaan, door het script bijgewerkt (onverpakt en gzip).
<!-- groottes -->
| Bestand | Bytes | gzip | brotli | Elementen |
|---|---|---|---|---|
| `start-1-lucht.svg` | 13489 | 3573 | 2810 | 45 |
| `start-2-verte.svg` | 5446 | 1931 | 1688 | 28 |
| `start-3-grachten.svg` | 46704 | 9868 | 7391 | 88 |
| `start-4-brug.svg` | 23551 | 7402 | 5745 | 109 |
| `start-5-regen.svg` | 2374 | 928 | 794 | 25 |
| `start-lagen.svg` | 91675 | 22724 | 17137 | 297 |
| `start.svg` | 91084 | 22592 | 17092 | 287 |
| `tab-casino.svg` | 5053 | 1403 | 1231 | 62 |
| `tab-families.svg` | 4261 | 1336 | 1196 | 55 |
| `tab-hulp.svg` | 4002 | 1199 | 1070 | 66 |
| `tab-klussen.svg` | 5454 | 1518 | 1320 | 80 |
| `tab-lidmaatschap.svg` | 10179 | 2528 | 2107 | 61 |
| `tab-pixelstad.svg` | 29351 | 7961 | 6247 | 147 |
| `tab-spel.svg` | 8128 | 2241 | 1895 | 74 |
| `tab-verhaal.svg` | 6423 | 1657 | 1466 | 78 |
