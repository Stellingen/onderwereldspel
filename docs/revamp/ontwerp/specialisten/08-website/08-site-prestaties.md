# 08-website / 08 Laadtijd van de site

Gelezen: BRIEF, koers, inventaris 08 (§1.3), concept 08 (§1 tot §3, "Hoe we testen"), 02-techniek §2 en §9 tot §10,
specialisten 02/01 (bundel en cache), 02/09 (webprestaties), 03/03 (typografie), 03/05 (iconen en illustratie),
`public/index.html`, `server.js:337-422`, `lp-views.js`, `lp-home.js`, `lp.css`, en de bestanden in `public/`.
Eén meting van `/` op de lokale server (zie §2.1). Niets geregistreerd, geen code veranderd.

## 1. Beste praktijk, toegespitst op deze site

1. **Rekenprofiel**: Lighthouse rekent een telefoon als 150 ms rondreis, 1,6 Mbit/s omlaag, 750 kbit/s omhoog en CPU 4×.
   Dat is ook ons testprofiel (02-techniek §9). Op een echt netwerk komen DNS, TCP en TLS erbij (±3 rondreizen, ±0,45 s).
   [Lighthouse, Throttling](https://raw.githubusercontent.com/GoogleChrome/lighthouse/HEAD/docs/throttling.md)
2. **De eerste 14 KB**: door TCP slow start komt in de eerste rondreis ±14 KB gecomprimeerd binnen. Kop, tabbalk, banner,
   h1 en de css daarvoor horen daarin. Kritieke css inline, de rest niet-blokkerend; inline css wordt niet gecachet, dus
   klein houden. [web.dev, Extract critical CSS](https://web.dev/articles/extract-critical-css)
3. **LCP-beeld vroeg en hoog**: het grootste beeld boven de vouw nooit lui, wel `fetchpriority="high"`; beelden eronder
   `loading="lazy"` of `fetchpriority="low"`. Google Flights: LCP 2,6 → 1,9 s alleen door dit attribuut.
   [web.dev, Fetch Priority](https://web.dev/articles/fetch-priority) · [web.dev, Optimize LCP](https://web.dev/optimize-lcp/)
4. **Beelden**: AVIF of WebP met `srcset`/`sizes` en vaste `width`/`height`; AVIF scheelt soms meer dan 50% op JPEG.
   [web.dev, Image performance](https://web.dev/learn/performance/image-performance)
5. **Clips**: `preload="none"`, poster, laden pas bij in beeld via IntersectionObserver, `muted loop playsinline`, geen
   audiospoor (`ffmpeg -an`), efficiëntste codec eerst. Een `poster` wordt wél meteen gehaald, ook onder de vouw.
   [web.dev, Lazy loading video](https://web.dev/articles/lazy-loading-video) ·
   [web.dev, Video performance](https://web.dev/learn/performance/video-performance)
6. **Fonts**: zelf hosten, woff2, gesubset, weinig bestanden, de één of twee boven de vouw vooraf laden met `crossorigin`,
   `font-display: swap` plus een terugvalfont met `size-adjust` en `ascent/descent-override` (geen verspringen).
   [web.dev, Best practices for fonts](https://web.dev/articles/font-best-practices)
7. **Volgende pagina vooraf**: Speculation Rules (`prefetch`/`prerender`, `eagerness: moderate`) maakt een klik op een
   tab bijna direct. Prerender draait scripts: niets met bijwerkingen (sessie, opslag) prerenderen. Chrome blokkeert het
   zelf bij Save-Data en weinig geheugen. [Chrome, Prerender pages](https://developer.chrome.com/docs/web-platform/prerender-pages) ·
   [MDN, Speculation Rules API](https://developer.mozilla.org/en-US/docs/Web/API/Speculation_Rules_API)
8. **Terugknop gratis**: bfcache. `no-store` en `unload` houden een pagina eruit; `no-cache` met ETag niet.
   [Chrome, bfcache en no-store](https://developer.chrome.com/docs/web-platform/bfcache-ccns) · [web.dev, bfcache](https://web.dev/bfcache)
9. **Budgetten afdwingen in de test**, niet in een document: grootte per soort, aantal verzoeken, tijden.
   [web.dev, Use Lighthouse for performance budgets](https://web.dev/articles/use-lighthouse-for-performance-budgets)
10. **103 Early Hints** helpt alleen als de server lang "denkt"; onze HTML staat klaar in het geheugen. Niet nodig.
    [Chrome, Early Hints](https://developer.chrome.com/docs/web-platform/early-hints)

## 2. Toets

### 2.1 Meting van de huidige startpagina

Eén koude laadbeurt van `http://127.0.0.1:3100/`, Playwright-Chromium, 412×823, DPR 2,625, CDP-netwerk 150 ms en
1,6 Mbit/s (×0,9), CPU 4×, daarna in stappen van 700 px naar beneden gescrold. Lokaal, dus zonder DNS/TLS; één run.

| Wat | Gemeten |
|---|---|
| TTFB / FCP / LCP | 170 ms / **1,51 s** / **1,51 s** (LCP is de `h1`, niet een beeld) |
| DOMContentLoaded en load | **3,30 s** (wacht op alle fonts en beelden) |
| CLS | 0 |
| Lange taken tot load | 134, 52 en 93 ms (±130 ms blokkeertijd); na scrollen 5 taken, samen 397 ms |
| Verzoeken tot load | **33** |
| Bytes tot load (over de lijn) | **230 KB**: HTML 18,7 · fonts 5× 101,9 · css 2× 13,9 · js 3× 13,8 · SVG 18× 50,7 · posters 4× 31,5 |
| Na scrollen | 4 clips, samen 19 KB (ze laden pas bij in beeld: goed) |
| DOM | **1.435** elementen, waarvan 29 inline SVG's (39,5 KB van de 85 KB HTML) |
| Externe hosts | 0 |

Uit de bestanden (`ls`/`du`, gzip 9): `index.html` 5,4 KB (sjabloon), gerenderde `/` 85 KB (18,3 KB gzip, 14,8 KB br);
`lp.css` 41 KB (10,3 gz), `lp-lid.css` 9 KB, `landing.css` 55 KB; `lp-home.js` 20 KB, `lp-auth.js` 14 KB, `install.js`
12 KB, `notap.js` 1,4 KB, `jb-core.js` 11 KB; `fonts/` 120 KB (5 woff2); `img/lp` 324 KB (SVG 20 tot 38 KB per woning,
gzip 3,5 tot 5,4 KB; 4 posters WebP 360×640, 6 tot 9 KB); `media/lp` 820 KB (4 clips 360×640, 24 fps, 5 tot 7 s, geen
audio); `og.jpg` 52 KB; `prev.png` 434 KB ongebruikt.

### 2.2 Goed

- Alles van eigen server, geen derde partij op de publieke pagina's. Voorpagina en `/lidmaatschap` door de server
  gerenderd. HTML `no-cache` met ETag (goed voor bfcache). gzip staat aan.
- Fonts zelf gehost met `swap`, terugvalfonts met `size-adjust` (`lp.css:10-12`), twee preloads (`index.html:36-37`).
- Clips: `preload="none"`, `data-src` pas bij nadering (`lp-home.js:137-162`), één tegelijk, stil bij tabwissel,
  niet bij Save-Data of 2G (`:128`), geen audiospoor. CLS 0 dankzij vaste `width`/`height`.

### 2.3 Fout of zwak

1. **Alle beelden gretig**: `img()` zet `loading="eager"` op elk beeld (`lp-views.js:69`). 18 SVG's die ver onder de vouw
   staan laden vóór `load` (50,7 KB). Bovendien halen de vier `poster`-attributen 31,5 KB op terwijl de clips pas op
   scherm 5 staan (`lp-views.js:247`).
2. **Vijf fonts, 102 KB**, drie zonder preload die laat binnenkomen (JetBrains Mono, Big Shoulders Text, Schibsted 600):
   tekst wisselt drie keer van letter. Het spel laadt andere fonts van Google (`game.html:18-19`), dus bij de overstap
   naar `/game` hergebruikt de speler niets.
3. **Geen kritieke css**: twee blokkerende stylesheets; op `/` ook `lp-lid.css`. Op onderpagina's `landing.css` (55 KB)
   plus zes scripts zonder `defer` (`server.js:355`), samen ±230 KB js voor één tabel.
4. **Blokkerend script in de body**: `notap.js` (`index.html:41`) is voor het spel, niet voor de site. `install.js`
   (12 KB) laadt op elke publieke pagina; installeren als app hoort in het spel.
5. **Hero dubbel**: de klim-SVG staat er twee keer in (telefoon en desktop, elk 5,9 KB), plus een stad-SVG van 18,6 KB
   met 325 elementen. Daardoor DOM 1.435 (budget 02/09: ≤ 1.500 voor het hele spel; voor een folderpagina te veel).
6. **`backdrop-filter: blur(8px)`** op de plakkende kop (`lp.css:94`): kost elk scrollframe (02/09 §2 D).
7. **Cache**: elke `?v=` krijgt een jaar `immutable` (`server.js:422`); getest: `/css/lp.css?v=x` geeft `immutable`.
   Beelden, posters, clips en fonts staan vast op `?v=1` (`lp-views.js:70`, `lp.css:4-8`): een nieuw beeld onder dezelfde
   naam blijft een jaar oud. Clips zonder `?v` krijgen `max-age=0`.
8. **Compressie per verzoek**: `compression` 1.7.5, alleen gzip; de pagina wordt bij elk verzoek opnieuw ingevuld
   (`server.js:363`) en gezipt. Geen brotli (15 % kleiner op de HTML: 14,8 tegen 18,3 KB).
9. **AV1 is groter dan H.264** bij twee van de vier clips: carjacken 70 tegen 38 KB, contact 101 tegen 51 KB. AV1 staat
   als eerste bron, dus moderne browsers halen het zwaarste bestand.
10. **Site naar spel**: na registreren wacht `lp-auth.js:126` 700 ms en opent dan `/game` koud: 72 scripts, 26 css,
    Google Fonts. Die 700 ms wordt niet gebruikt om iets vooraf te halen.

### 2.4 Concept-ontwerp 08

- **Goed**: tabs als echte pagina's (geen JS-wisselaar), alles van de server, `<details>` zonder script, clipblok zoals
  nu, test "zonder JavaScript dezelfde koppen" (§3.4, Testen 2).
- **Te ruim**: "Voorpagina ≤ 300 KB, elke tab ≤ 400 KB" en "LCP ≤ 2,5 s lokaal met 4× vertraging" zonder netwerkrem.
  Lokaal zonder vertraging is een rondreis 0 ms; dan zegt LCP niets. Zie de budgetten in §3.1.
- **Botst**: §3.3 wil banners als schermafdruk in AVIF en JPEG (1600/1200/800); 03/05 §3.4 wil SVG uit de bouwdoos
  (3 tot 8 KB). Ik kies de bouwdoos (§3.3), schermafdruk alleen voor Pixelstad. JPEG alleen nog voor `og/*.jpg`.
- **Ontbreekt**: kritieke css, regels voor lui laden, poster-gedrag, de overstap naar het spel, wat er in `npm test` meet.

## 3. Aanbevelingen

### 3.1 Budgetten (per pagina, koud, telefoonprofiel van 02-techniek §9: 390×844, DPR 3, 150 ms, 1,6 Mbit/s, CPU 4×)

| Wat | Voorpagina | Tab (zwaarste: `/misdaden`, `/lidmaatschap`) | Nu `/` |
|---|---|---|---|
| FCP | ≤ 1,2 s | ≤ 1,3 s | 1,51 s |
| LCP (lab; op echt 4G ±0,5 s meer, dus ≤ 2,5 s p75) | ≤ 1,8 s | ≤ 2,0 s | 1,51 s |
| CLS, ook na het laden van de rest-css en fonts | ≤ 0,02 | ≤ 0,02 | 0 |
| Lange taken tot load (som boven 50 ms) | ≤ 50 ms, geen taak > 100 ms | ≤ 100 ms | ±130 ms |
| Load-event | ≤ 2,2 s | ≤ 2,5 s | 3,30 s |
| Verzoeken tot load | ≤ 8 | ≤ 10 | 33 |
| Bytes tot load (over de lijn, zonder clips) | ≤ 120 KB | ≤ 160 KB | 230 KB |
| HTML (br) | ≤ 18 KB; kop + tabbalk + banner + h1 in de eerste 14 KB | ≤ 30 KB | 14,8 KB br |
| Kritieke css inline (br) | ≤ 6 KB | ≤ 6 KB | 0 |
| `site.<hash>.css` (onverpakt / br), één bestand voor alle pagina's | ≤ 45 KB / ≤ 10 KB | zelfde | 50 / 13,9 KB |
| JS (br), alles `defer`, 0 blokkerend, 0 inline behalve JSON-LD en speculationrules | ≤ 8 KB | ≤ 8 KB (+ ≤ 6 KB per tab met eigen gedrag) | 13,8 KB + 4 KB inline |
| Script bij eerste klik (inlogvenster) | ≤ 8 KB br | idem | 14 KB onverpakt |
| Fonts | 2 bestanden, ≤ 55 KB, beide vooraf | idem | 5, 102 KB |
| Beelden boven de vouw | ≤ 25 KB | ≤ 40 KB (Pixelstad) | |
| Beelden en posters vóór scrollen | ≤ 40 KB | ≤ 60 KB | 82 KB |
| Clips vóór scrollen | 0 bytes | 0 bytes | 0 |
| DOM-elementen | ≤ 800 | ≤ 1.200 (lijst klussen in `<details>`) | 1.435 |
| `backdrop-filter`, externe hosts, `unload` | 0 | 0 | 1 / 0 / 0 |
| Warm (tweede pagina, zelfde sessie) | ≤ 25 KB, alleen HTML | idem | |
| Site → `/game` na registreren: extra fonts / bundels | 0 KB / 0 KB (vooraf gehaald) | | 4 families Google |

### 3.2 Maatregelen, op volgorde van effect

| # | Maatregel | Effect (geschat op het profiel) |
|---|---|---|
| 1 | **Lui laden**: alleen het banner-beeld zonder `loading`, met `fetchpriority="high"`; alle andere `<img>` `loading="lazy" decoding="async"`; posters niet als attribuut (§3.4) | −80 KB en −20 verzoeken vóór load; load 3,3 → ±2 s |
| 2 | **Fonts 5 → 2** (Schibsted variabel + Bitter 700, NL-subset, 51 KB, 03/03), dezelfde gehashte URL op site en spel | −51 KB, geen dubbele letterwissel, 0 KB fonts bij de overstap |
| 3 | **Overstap naar het spel**: bundels `klik.<hash>.js/.css` op de achtergrond halen zodra het inlogvenster opent of "Verder spelen" in beeld komt (§3.6) | ±250 KB br (±1,3 s op 1,6 Mbit/s) uit het wachten na registreren |
| 4 | **Korte pagina's**: tabs als eigen pagina, voorpagina 7 blokken (concept 08 §4.1); geen dubbele hero-SVG, banners als `<img>` (telt niet in de DOM) | HTML −40 %, DOM 1.435 → ≤ 800 |
| 5 | **Kritieke css inline** (`site-kern.css`, handgeschreven: tokens, reset, kop, tabbalk, banner, typografie, eerste blok), rest via `site.<hash>.css` niet-blokkerend (§3.5) | −1 rondreis op FCP (±150 tot 300 ms) |
| 6 | **Server**: elke publieke pagina bij opstart renderen naar Buffer + gzip 9 + brotli 11 (async), sterke ETag, 304; statische css/js/svg vooraf br; versie = inhoudshash (02/01 §4.3), onbekende `?v` geen `immutable` | HTML −15 %, 0 ms CPU per verzoek, terugkomers alleen 304's |
| 7 | **JS-dieet**: `notap.js` en `install.js` weg van de site, `lp-auth.js` pas bij eerste klik (zoals nu), live gang (`jb-core.js`) pas op tik; één `site.<hash>.js` ≤ 8 KB br met `defer` | 1 blokkerend script minder, −17 KB |
| 8 | **Clips opnieuw coderen** (§3.4): AV1 alleen als hij ≥ 25 % kleiner is dan H.264, anders weglaten | tot −80 KB per bekeken pagina |
| 9 | **Speculation Rules** voor tablinks (`prefetch`, `moderate`); bfcache intact houden (geen `unload`, geen `no-store` op HTML) | tabwissel ±0,3 s in plaats van ±1 s; terugknop direct |
| 10 | **Budgetten in de test** (§3.7) | het blijft zo |

### 3.3 Regels voor afbeeldingen

| Soort | Formaat | Maten | Laden | Budget |
|---|---|---|---|---|
| Banner (bouwdoos, 03/05 §3.4) | SVG-bestand, `img/beeld/<naam>.<hash>.svg`, gebakken avondkleuren (geen `var()`; in een `<img>` werken die niet), coördinaten op 1 decimaal | viewBox 1600×686, `slice`; vaste `width`/`height` of `aspect-ratio` per breekpunt | `<img fetchpriority="high">`, nooit lui, geen preload nodig (de preloadscanner ziet hem) | ≤ 8 KB onverpakt, ≤ 3 KB br, ≤ 150 elementen |
| Banner Pixelstad, beeld in clipblokken | `<picture>`: AVIF, dan WebP (geen JPEG: WebP werkt overal) | 480, 800, 1200, 1600 w; `sizes="(min-width:1024px) 50vw, 100vw"` | boven de vouw `fetchpriority="high"`, anders `lazy` | 800 w ≤ 40 KB AVIF, 1600 w ≤ 90 KB |
| Tegels op de voorpagina | dezelfde banner-SVG, uitsnede met `object-fit: cover; object-position` | 2 kolommen telefoon | `loading="lazy" decoding="async"` | 0 extra bestanden: warmt de cache voor de tab |
| Iconen | sprite (03/05 §3.2), server zet alleen gebruikte symbolen inline | 16 tot 32 | inline | ≤ 4 KB br per pagina |
| Voorwerpen, woningen, auto's | SVG zoals nu, gegenereerd met 1 decimaal | vaste `width`/`height` | `lazy` | ≤ 6 KB br per stuk |
| Deelafbeelding | `og/<tab>.jpg` 1200×630, alleen voor `og:image` | | nooit in de pagina | ≤ 80 KB |

Altijd: `width` en `height` (of `aspect-ratio`) op elk beeld, `alt` (leeg als het versiering is), URL met
inhoudshash. Geen CSS-achtergrondbeeld voor iets dat boven de vouw staat (de preloadscanner ziet het niet).
`prev.png` (434 KB) weg. Geen `feTurbulence` in een banner; korrel als losse tegel (03/05 §3.3).

### 3.4 Regels voor clips

- **Codering** (`scripts/lp-rec.js` uitbreiden): 360×640 (op desktop 540×960 als tweede maat), 24 fps, ≤ 8 s, lus
  zonder sprong, **geen audiospoor** (`-an`), sleutelbeeld op 0. AV1 (`libsvtav1 -crf 40 -preset 6`, 8-bit) en H.264
  (`-crf 28 -profile:v main -movflags +faststart`). Het script meet beide en **laat AV1 weg** als die niet ≥ 25 % kleiner
  is. Budget per clip 360×640: AV1 ≤ 90 KB, H.264 ≤ 140 KB. Per pagina hooguit 4 clips.
- **Poster**: WebP, zelfde maat, ≤ 12 KB, **als `<img loading="lazy">` in het clipblok**, niet als `poster`-attribuut
  (dat laadt meteen). Het script zet `video.poster` pas bij nadering en haalt de `<img>` weg bij het event `playing`.
- **Markup** zonder script werkt (een beeld met onderschrift):
  ```html
  <div class="clip"><img src="/media/lp/rennen.<h>.webp" width="360" height="640" alt="" loading="lazy" decoding="async">
    <video muted playsinline loop preload="none" width="360" height="640" aria-hidden="true" tabindex="-1">
      <source data-src="/media/lp/rennen.<h>.av1.webm" type='video/webm; codecs="av01.0.05M.08"'>
      <source data-src="/media/lp/rennen.<h>.h264.mp4" type="video/mp4"></video>
    <button class="clip__knop" type="button" hidden>Bekijk clip</button></div>
  ```
- **Gedrag** (houden wat `lp-home.js` doet): bronnen zetten bij `rootMargin: '50% 0px'` (nu 100 %: op een telefoon
  laadt dan ook de clip twee schermen verder), afspelen bij ≥ 60 % in beeld, één tegelijk, pauze bij tabwissel en buiten
  beeld. **Niet vanzelf** bij Save-Data, `effectiveType` 2g of 3g, `prefers-reduced-motion`: dan de knop "Bekijk clip".
  Nooit geluid; er is geen spoor. Geen `autoplay`-attribuut in de HTML.
- Server: clips met hash in de URL `immutable`, Range-verzoeken (`express.static` kan het), geen compressie.

### 3.5 Fonts en css

- Fonts zoals 03/03 §3.1 en §3.2: twee preloads in de `<head>` vóór de css, `crossorigin`, `swap`, terugval met
  `size-adjust` en `ascent/descent-override`. Dezelfde `@font-face` in `site-kern.css` en in de spelbundel, dezelfde
  URL met hash, `immutable`: een bezoeker van de site heeft de fonts al als hij `/game` opent.
- Kritieke css: `public/css/site-kern.css` wordt bij opstart in een `<style>` gezet; de CSP krijgt de sha256 daarvan
  (vast per deploy). Rest: `<link rel="stylesheet" href="/b/site.<hash>.css" media="print" data-css>`, door `site.js`
  op `media="all"` gezet, met `<noscript><link rel="stylesheet" href="…"></noscript>`. Geen inline `onload` (CSP).
  Alles onder de eerste schermhoogte krijgt `content-visibility: auto; contain-intrinsic-size: auto 600px` zodat de
  late css niets verschuift; de test eist CLS ≤ 0,02 ná het laden van de rest.
- Plakkende kop en tabbalk: effen achtergrond, geen `backdrop-filter`.

### 3.6 Van de site naar het spel zonder alles opnieuw

1. Gedeeld en gecachet: fonts, iconensprite, `site-kern`-tokens (de spelbundel neemt dezelfde tokens over).
2. **Vooraf halen, niet vooraf renderen**: `/game` claimt bij laden het apparaat (`sid`) en opent een sessie; prerender
   zou dat doen voor iemand die nog niet klikte (Chrome waarschuwt voor bijwerkingen). Dus alleen de statische bundels:
   ```js
   // site.js: één keer, bij openen van het inlogvenster, bij focus op "Verder spelen", of 2 s na load als er een sessie is
   function warmSpel() { if (warmSpel.ok || navigator.connection?.saveData) return; warmSpel.ok = 1;
     for (const u of window.__SPEL__) fetch(u, { priority: 'low', credentials: 'same-origin' }).catch(() => {}); }
   ```
   `__SPEL__` zet de server in de pagina (`["/b/klik.<hash>.js","/b/klik.<hash>.css"]`); door `immutable` belanden ze in
   de HTTP-cache en `/game` haalt ze daar. De 700 ms "Welkom" na registreren (`lp-auth.js:126`) is dan gratis laadtijd.
3. Tabs onderling: `<script type="speculationrules">{"prefetch":[{"where":{"and":[{"href_matches":"/*"},{"not":
   {"href_matches":"/(game|stad|verhaal|admin|api|uitloggen)*"}}]},"eagerness":"moderate"}]}</script>` (hash in de CSP).
   Andere browsers negeren het.
4. bfcache: HTML `no-cache`, nooit `no-store`; geen `unload`; `pageshow` met `persisted` werkt de kop bij (ingelogd).

### 3.7 Meetmethode

**In `npm test`, zonder browser** (`tests/eenheid/site-gewicht.test.js`, ±2 s): rendert elke pagina uit de sitemap zoals
de server, en faalt bij: HTML br boven budget; kop + banner + h1 niet binnen de eerste 14 KB br; `site-kern.css` br
> 6 KB; een `<script src>` zonder `defer`; inline `<script>` anders dan JSON-LD of speculationrules; een `http(s)://`
naar een andere host in `src`/`href` (behalve `og:`/canonical); een `<img>` zonder `width`/`height`; meer dan één `<img>`
zonder `loading="lazy"`; een `poster`-attribuut; `autoplay`; DOM-telling (tags) boven budget; een asset-URL zonder
geldige hash; `backdrop-filter` in de site-css. Plus een bestandscontrole: fonts, banners, posters en clips binnen hun
budget, AV1 ≥ 25 % kleiner dan H.264 of afwezig, geen audiospoor (`ffprobe` als die er is, anders overslaan met melding).

**In `npm test`, één browserlaag** (`tests/speel/site-laden.test.js`, ±30 s, op de testserver 3199, één run):
```js
const cdp = await ctx.newCDPSession(page);   // profiel van 02-techniek §9; CPU-factor geijkt volgens §10.4
await cdp.send('Network.emulateNetworkConditions', { offline:false, latency:150,
  downloadThroughput:1.6e6/8*0.9, uploadThroughput:750e3/8*0.9 });
await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
// addInitScript: PerformanceObserver voor largest-contentful-paint, layout-shift, longtask
// Network.loadingFinished.encodedDataLength per verzoek, gesplitst in 'tot load' en 'na scrollen'
```
Pagina's `/`, `/misdaden`, `/lidmaatschap` koud; dan `/spel` warm (alleen HTML over de lijn); dan scrollen naar beneden
(clips laden pas nu, nooit met geluid: `video.muted` en `!video.audioTracks?.length`). Elk verzoek naar een andere host
faalt de test. Grens in `npm test` = budget × 1,2 (één run is ruis); in `test:alles` mediaan van 3 runs op het exacte
budget, plus de desktop 2560×1440. Laatste stap: testaccount registreren op 3199, inlogvenster open, klik, en meten dat
`/game` 0 bytes fonts en 0 bytes bundels over de lijn haalt en speelbaar is (`__OW_TOETS.klaar()`) binnen ≤ 1,2 s.
Uitvoer als één regel per pagina in `tests/uit/site-laden.json`, zodat de verandering per commit te zien is.

**Na de lancering**: `/api/meet` (02/09 §3.8) ook voor de site: LCP, CLS en INP per pagina, 5 % van de bezoeken, zonder
IP; beheer toont p75 per week.

## 4. Wat eruit kan en wat moet blijven

**Eruit**: `loading="eager"` in `img()` (`lp-views.js:69`); `poster`-attributen; `?v=1` en elke onechte `?v` met
`immutable`; JetBrains Mono, Big Shoulders Text en Display als webfont op de site; `notap.js` en `install.js` op publieke
pagina's; de dubbele klim-SVG; `lp-lid.css` als aparte blokkerende css; `landing.css` + zes scripts zonder `defer` op de
onderpagina's; `backdrop-filter` op de kop; `prev.png`; AV1-bestanden die groter zijn dan H.264; per verzoek
HTML invullen en zippen; banners als schermafdruk (behalve Pixelstad).

**Blijven**: server-gerenderde HTML met getallen uit de code; eigen fonts met `swap` en terugvalmaten; `preload="none"`
met `data-src` en IntersectionObserver; één clip tegelijk, stil bij tabwissel en Save-Data; vaste maten op beelden (CLS 0);
geen externe hosts; HTML `no-cache` met ETag; het inlogscript pas bij de eerste klik.

## 5. Vijf beslispunten

1. **Banners als SVG-bestand uit de bouwdoos in een `<img>`, niet als AVIF-schermafdruk en niet inline** (Pixelstad
   wel AVIF/WebP). Advies: ja; ±3 KB br per banner, gecachet, hergebruikt in de tegels, geen id- of klasbotsing en
   geen DOM-knopen. Risico als niet: 40 tot 90 KB per banner op het LCP-pad, of inline SVG die per pagina de DOM opblaast.
2. **Kritieke css inline (≤ 6 KB br) met de rest niet-blokkerend**, handgeschreven `site-kern.css` zonder extra
   gereedschap. Advies: ja, met de CLS-test als vangnet. Risico als niet: elke eerste bezoeker wacht een extra rondreis op
   een stylesheet; met de 14 KB-grens krijgt de telefoon op 4G het eerste beeld ±0,2 s later.
3. **Spelbundels vooraf halen bij het openen van het inlogvenster, `/game` nooit prerenderen.** Advies: ja. Risico als
   niet: na "Account maken" ±1,3 s extra wachten op 4G precies op het moment dat een nieuwe speler afhaakt; bij prerender
   een sessie- en apparaatclaim voor iemand die niet klikte.
4. **Lichte meting in `npm test`** (gewichtstest zonder browser plus één gedrosselde run van 3 pagina's met 20 % marge),
   de mediaan van 3 en desktop in `test:alles`. Advies: ja; 02-techniek §10.1 zet prestatie nu alleen in `test:alles`.
   Risico als niet: een te groot beeld of een vergeten `defer` merkt pas iemand die de volledige set draait.
5. **Clips alleen vanzelf afspelen op 4G zonder Save-Data en zonder verminderde beweging; anders een knop. AV1 alleen
   als hij echt kleiner is.** Advies: ja. Risico als niet: bezoekers met een databundel betalen voor clips die ze niet
   vroegen, en moderne browsers halen nu bij twee clips het grootste bestand.

## Bronnen

- Lighthouse, Throttling: https://raw.githubusercontent.com/GoogleChrome/lighthouse/HEAD/docs/throttling.md
- web.dev, Extract critical CSS: https://web.dev/articles/extract-critical-css
- web.dev, Optimize resource loading with the Fetch Priority API: https://web.dev/articles/fetch-priority
- web.dev, Optimize Largest Contentful Paint: https://web.dev/optimize-lcp/
- web.dev, Image performance: https://web.dev/learn/performance/image-performance
- web.dev, Lazy loading video: https://web.dev/articles/lazy-loading-video
- web.dev, Video performance: https://web.dev/learn/performance/video-performance
- web.dev, Best practices for fonts: https://web.dev/articles/font-best-practices
- Chrome for Developers, Prerender pages in Chrome: https://developer.chrome.com/docs/web-platform/prerender-pages
- MDN, Speculation Rules API: https://developer.mozilla.org/en-US/docs/Web/API/Speculation_Rules_API
- Chrome for Developers, Enabling bfcache for Cache-Control: no-store: https://developer.chrome.com/docs/web-platform/bfcache-ccns
- web.dev, Back/forward cache: https://web.dev/bfcache
- web.dev, Use Lighthouse for performance budgets: https://web.dev/articles/use-lighthouse-for-performance-budgets
- Chrome for Developers, Early Hints: https://developer.chrome.com/docs/web-platform/early-hints
