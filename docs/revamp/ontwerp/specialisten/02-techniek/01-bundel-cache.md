# Specialist 02-techniek/01: bundelen, versies, caching, compressie en de server in productie

Gelezen: `BRIEF.md`, `00-koers.md`, inventaris `08-website-server.md` en `01-klikspel-kern.md`, `server.js`, `public/game.html`,
`public/stad.html`, `public/verhaal.html`, `package.json`, `railway.json`. Het concept-ontwerp `ontwerp/02-techniek.md` bestond
nog niet toen ik dit schreef; ik toets daarom tegen koers §2 en de inventaris. Metingen met een klein node-script op deze machine.

## 1. Beste praktijk (met bronnen)

1. **Twee soorten URL's, twee regels.** Inhoud die onder één adres nooit verandert krijgt `max-age=31536000, immutable`;
   alles wat wel verandert (HTML) krijgt `no-cache` met ETag en wordt altijd even nagevraagd. Een korte `max-age` op HTML
   of op losse scripts geeft gemengde versies (nieuwe CSS met oude JS), een fout die je bijna niet kunt nabootsen.
   [Jake Archibald, Caching best practices & max-age gotchas](https://jakearchibald.com/2016/caching-best-practices/) ·
   [web.dev, Prevent unnecessary network requests with the HTTP Cache](https://web.dev/articles/http-cache) ·
   [MDN, Cache-Control](https://developer.mozilla.org/docs/Web/HTTP/Reference/Headers/Cache-Control)
2. **Versie = inhoud.** Zet een hash van de inhoud in de URL, niet een commit of opstarttijd: een deploy die alleen de
   server raakt, laat de cache van spelers dan heel. V8 bewaart gecompileerde code per script en gooit die bij elke
   wijziging van dat script weg; een stabiele URL is dus ook sneller opstarten (warm/hot run zonder compileren). Scripts
   onder 1 KiB krijgen geen codecache, en inline scripts delen hem niet tussen pagina's.
   [V8, Code caching for JavaScript developers](https://v8.dev/blog/code-caching-for-devs)
3. **Compressie zelf doen, vooraf.** Railway comprimeerde aan de rand een tijd niet (de proxy haalde zelfs `Accept-Encoding`
   weg), later wel gzip en alleen bij een bekende lengte. Daar kun je niet op bouwen: de app moet zelf br en gzip leveren.
   [Railway Station, new proxy stripping Accept-Encoding](https://station.railway.com/questions/new-proxy-stripping-accept-encoding-head-56fb16a0) ·
   [Railway Station, edge proxy gzip buffers chunked responses](https://station.railway.com/questions/edge-proxy-gzip-buffers-chunked-streamin-f5b7bbfd)
4. **`compression` 1.8 kan brotli** (Node 18+), met `threshold` (standaard 1 kB) en `filter`. Antwoorden met een eigen
   `Content-Encoding` slaat hij over. [compression README 1.8.2](https://unpkg.com/compression@1.8.2/README.md) ·
   [Express, Production best practices: performance](https://expressjs.com/en/advanced/best-practice-performance.html)
   (gzip, `NODE_ENV=production`, geen synchrone code per verzoek).
5. **Railway**: de healthcheck wordt alleen tijdens een deploy bevraagd (elke 2xx, standaard 300 s), daarna niet meer.
   Bij een nieuwe deploy krijgt de oude SIGTERM en na de draining-tijd SIGKILL; overlap en draining zijn in te stellen.
   [Railway, Healthchecks](https://docs.railway.com/reference/healthchecks) ·
   [Railway, Deployment teardown](https://docs.railway.com/deployments/deployment-teardown)
6. **Geheugen in een container**: Node 20+ leest de cgroup-limiet en neemt standaard ±50% daarvan als heap (tot ±2 GB).
   Railway rekent op gebruik, dus een lage vaste plafond-heap is goedkoper en voorspelbaar.
   [Red Hat, Node.js 20+ memory management in containers](https://developers.redhat.com/articles/2025/10/10/nodejs-20-memory-management-containers)
7. **Source maps** mogen een plat bestand zijn met meerdere `sources`; voor puur aan elkaar geplakte bestanden is een
   kaart per regel genoeg (kolom 0). [ECMA-426 Source map format](https://tc39.es/ecma426/)
8. **Veiligheidsheaders**: `nosniff`, HSTS, `Referrer-Policy`, `frame-ancestors`, `X-Powered-By` uit.
   [OWASP HTTP Headers Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html)

## 2. Metingen

Alle 72 scripts uit `game.html:87-90` in dezelfde volgorde achter elkaar, met `/* ==== bestand ==== */` en `;\n` ertussen:

| Bundel | Bestanden | Ruw | gzip 6 | gzip 9 | br 5 | br 11 (tijd) |
|---|---|---|---|---|---|---|
| `game.js` | 72 | 2.000 KB | 706 KB (84 ms) | 706 KB (52 ms) | 624 KB (141 ms) | **550 KB (4,6 s)** |
| `game.css` | 26 | 859 KB | 175 KB (14 ms) | 174 KB | 163 KB | **134 KB (1,2 s)** |
| `stad.js` (schatting) | 47 | 1.510 KB | | | | |
| `stad.css` | 5 | 159 KB | | | | |

- **`new vm.Script(bundel)` parset zonder fout**: geen dubbele `let`/`const`/`class` tussen de 72 bestanden. Aan elkaar
  plakken kan dus vandaag al.
- Brotli 11 is 22% kleiner dan gzip, maar kost seconden: alleen vooraf en in de threadpool, nooit per verzoek.
- Alles in het geheugen (ruw + gz + br voor game en stad) is ±8 MB. Verwaarloosbaar.

## 3. Toets van wat er nu is

**Goed**
- API `no-store` (`server.js:16`), HTML `no-cache` (`server.js:365`), `?v=` → `immutable` (`server.js:421-422`): het juiste
  idee. `compression()` staat aan (`server.js:13`). Voorpagina één keer bij opstart gerenderd (`server.js:337-341`).
- `update.js` (nieuwe versie → balk of stil verversen als je niet bezig bent) is een goed mechanisme; houden.

**Fout of zwak**
1. **Waterval van 72 scripts** (`game.html:91`): elk script wacht op het vorige, en daarvóór nog drie API-rondes na elkaar
   (`/api/me` → `/api/state` → `/api/version`, `game.html:71-86`). Op 4G met 80 ms RTT is dat alleen al ±6 s wachten.
2. **Elke `?v=` krijgt een jaar `immutable`**, ook een verkeerde (`server.js:422`). Tijdens een deploy met overlap kan de
   oude container een verzoek met de **nieuwe** versie beantwoorden met **oude** inhoud, en die blijft dan een jaar staan.
3. **`APP_VER` valt terug op `Date.now()`** (`server.js:81`): zonder `RAILWAY_GIT_COMMIT_SHA` geeft elke herstart (ook na
   een crash, `restartPolicyType: ON_FAILURE`) een nieuwe versie, dus alle spelers verversen en downloaden alles opnieuw.
   Ook mét commit-sha: een wijziging in alleen `server.js` maakt alle caches ongeldig.
4. **`stad.html:66-68` en `verhaal.html:64-66` halen `/game` op en lezen de scriptlijst met een regex** uit de HTML. Breekt
   zodra `game.html` anders wordt; precies wat de bundel gaat doen. Koers §2.1 lost het voor het verhaal op.
5. **Losse `.css` zonder versie** in `game.html:20-45` (relatieve paden, geen `?v`): na een deploy wordt elk bestand
   nagevraagd (26 × 304), en `stad.html` zet er wél `?v` achter: twee cachesleutels voor hetzelfde bestand.
6. **`?v=1` hard in de code** (`lp-views.js:70`, `lp-home.js`, fonts in `lp.css:4-8`): een nieuw beeld onder dezelfde naam
   blijft een jaar in de cache.
7. **Geen brotli, geen voorgecomprimeerde bestanden**: gzip 6 per verzoek over 2 MB JS kost ±85 ms CPU per speler die het
   spel opent; bij 50 tegelijk is de event loop seconden bezet.
8. **`'use strict'` in `karakter.js:12`, `lid-data.js:10`, `stad-entry.js:8`** (en alle `stad-*.js`): in een bundel is dat
   geen directive meer (alleen aan het begin van een script geldig). Die bestanden draaien dan "sloppy". Klein risico, maar
   het moet een bewuste keuze zijn.
9. **Fout in één bestand stopt de rest.** Nu loopt een script na een fout in het vorige gewoon door (`s.onerror=res`); in een
   bundel stopt alles na een gooiende top-level regel. Dat vraagt een rooktest vóór elke deploy.
10. **Opstarten**: `app.listen` pas na `db.init()` met tot 10 × 3 s wachten (`server.js:430-434`); `/api/health` geeft 200
    zonder database (`server.js:46`). De `Map`s `hits`, `staleSaves`, `flagHits` worden nooit opgeruimd (geheugen groeit).
11. **Headers**: `X-Powered-By` aan, geen `nosniff`, HSTS of `Referrer-Policy` (inventaris 08 §5.3).
12. Google Fonts in `game.html:18-19`, `stad.html:20-21`, `admin.html:10-11`: weg, eigen fonts staan in `public/fonts`.

## 4. Aanbevelingen (bouwbaar)

### 4.1 Eén lijst: `bundels.js` (projectroot, CommonJS)

```js
// Welke bronbestanden in welke bundel, in deze volgorde (de bestanden delen globale variabelen).
module.exports = {
  game: { js: [/* de 72 uit game.html, zelfde volgorde, zonder stad-entry pas als de stad eigen ingang krijgt */],
          css: [/* de 26 uit game.html + css/fonts.css (de @font-face-blokken uit lp.css) */] },
  stad: { js: [/* js/stad/stad-*.js in de volgorde van stad.html:76 */], css: ['css/stad.css', /* ... */] },
  site: { js: ['js/data.js','js/lore.js','js/icons.js','js/zoet-art.js','js/covers.js','js/landing.js'], css: ['css/landing.css'] },
  // verhaal: alleen bronnen onder public/verhaal/ (bevroren kopie, koers §2.1)
};
```

Pagina's zeggen welke bundels ze nodig hebben: `/game` = game; `/stad` = game + stad + three; geen pagina leest meer de HTML
van een andere pagina.

### 4.2 De bundelaar: `bundel.js` (server, bij het opstarten, in het geheugen)

```js
// per bundel en soort (js/css): plakken, controleren, hashen, comprimeren
function bouw(naam, soort, lijst) {
  let tekst = '', regel = 0; const stukken = [];                 // stukken: [eersteRegel, bestand, aantalRegels]
  for (const f of lijst) {
    let src = fs.readFileSync(path.join(PUBLIC, f), 'utf8').replace(/^﻿/, '');
    if (!src.endsWith('\n')) src += '\n';
    if (soort === 'css' && /@(import|charset)\b/.test(src)) fout(`${f}: @import/@charset mag niet in een bundel`);
    if (soort === 'js' && /^(\s*(\/\/[^\n]*|\/\*[\s\S]*?\*\/))*\s*['"]use strict['"]/.test(src)) waarschuw(`${f}: 'use strict' telt niet in een bundel`);
    const kop = `/* ==== ${f} ==== */\n`, staart = soort === 'js' ? ';\n' : '\n';
    stukken.push([regel + 1, f, telRegels(src)]);
    tekst += kop + src + staart; regel += 1 + telRegels(src) + 1;
  }
  if (soort === 'js') new vm.Script(tekst, { filename: `${naam}.js` });   // gooit bij syntaxfout of dubbele let/const
  const buf = Buffer.from(tekst), hash = sha256(buf).slice(0, 10);
  const b = { naam, soort, hash, url: `/b/${naam}.${hash}.${soort}`, ruw: buf,
              gz: zlib.gzipSync(buf, { level: 9 }), br: null, kaart: soort === 'js' ? bronkaart(stukken) : null, stukken };
  zlib.brotliCompress(buf, { params: { [Q]: 11, [SIZE_HINT]: buf.length } }, (e, z) => { if (!e) b.br = z; }); // threadpool
  return b;
}
```

Regels:
- **Geen minificatie, geen omzetting**: bestanden byte voor byte, alleen een kopregel en `;\n` (beschermt tegen een bestand
  zonder puntkomma gevolgd door een `(`-IIFE).
- **Kapot = niet starten** in productie: een syntaxfout of verboden `@import` laat het proces stoppen met exitcode 1.
  Railway zet de nieuwe deploy dan niet live (healthcheck faalt) en de oude blijft draaien. Lokaal (`NODE_ENV` niet
  `production`): bundel opnieuw bouwen als een `mtime` veranderd is (hooguit één keer per 500 ms), fout in de console.
- `'use strict'` uit de drie klikspelbestanden halen (of die bestanden zijn al getest zonder); de bundelaar waarschuwt.
- **Bronkaart** (plat, ECMA-426): `sources` = de echte paden (`/js/state.js`, die blijven gewoon bereikbaar), per
  gegenereerde regel één segment `[0, Δbron, Δregel, 0]`, kopregels leeg. Header `SourceMap: /b/game.<hash>.js.map`
  (geen commentaar in de inhoud). ±18.000 regels → ±90 KB kaart, alleen geladen als DevTools open is. Met `stukken` kan de
  server ook een foutmelding uit de browser (`game.js:12345`) terugvertalen naar `pages/hits.js:210`. Een VLQ-encoder is
  vijf regels code; geen extra pakket nodig.

### 4.3 Versies

| Wat | Versie | URL |
|---|---|---|
| Bundels | eerste 10 hex van sha256 van de inhoud | `/b/game.3f9a1c07d2.js`, `/b/game.<hash>.css`, `.js.map` |
| Losse bestanden (fonts, beelden, clips, audio) | eerste 10 hex van sha1 van het bestand, bij opstart berekend voor alle ±240 bestanden buiten `audio/` (±60 ms) | `/fonts/x.woff2?v=<hash>` via helper `asset('/fonts/x.woff2')` in sjablonen en `lp-views.js` |
| three.js | map met de release | `/stad/vendor/three-r185/three.module.min.js` (de interne import `./three.core.min.js` krijgt geen `?v`, dus de versie moet in het pad) |
| `APP_VER` (`/api/version`, `update.js`) | sha256 over alle bundelhashes + sjablonen, 12 tekens | geen commit-sha en geen `Date.now()` meer |

Gevolg: een deploy die alleen `server.js` of de database raakt, laat spelers met rust (geen verversbalk, codecache blijft).

### 4.4 Cacheregels (volledige tabel)

| Verzoek | Cache-Control | Verder |
|---|---|---|
| `/b/<naam>.<hash>.<js\|css>` en de hash **klopt** | `public, max-age=31536000, immutable` | `Content-Encoding` br/gzip/geen, `Vary: Accept-Encoding`, sterke ETag `"<hash>-br"`/`-gz`/`-id`, `nosniff` |
| `/b/...` met een **onbekende** hash (oude of nieuwe deploy) | `no-store` | `302` naar de huidige URL. Nooit oude inhoud onder een nieuwe naam: de cachevergiftiging uit punt 3.2 is daarmee weg |
| Bestand met `?v=` die **gelijk is** aan zijn eigen hash | `public, max-age=31536000, immutable` | via `express.static` |
| Bestand met `?v=` die niet klopt, of zonder `?v` | `no-cache` | ETag en Last-Modified (staat al aan in `express.static`) |
| HTML (`/`, onderpagina's, `/game`, `/stad`, `/verhaal`, `/admin`, 404) | `no-cache` | ETag; HTML per route één keer bij opstart maken en met gz/br in het geheugen houden (geen `replace` per verzoek) |
| `/api/*` | `no-store` | zoals nu |
| `/manifest.webmanifest` | `no-cache` | zoals nu |
| `/robots.txt`, `/sitemap.xml` | `public, max-age=3600` | |
| `/audio/verhaal/*` (16 MB) | `no-cache` (of `?v=` uit de bevroren lijst) | `express.static` doet Range-verzoeken al goed |

Geen `stale-while-revalidate` op HTML: de winst is klein en het geeft precies de gemengde versies die we willen vermijden.

### 4.5 Compressie

- **Bundels**: vooraf gzip 9 (sync bij opstart, ±70 ms) en brotli 11 (async, ±6 s in de threadpool). Tot br klaar is: gzip.
  Keuze met `req.acceptsEncodings(['br', 'gzip', 'identity'])`.
- **Dynamisch** (HTML die toch per verzoek wordt gemaakt, JSON van `/api/state` en de ranglijst): `compression` naar
  **1.8.x**, `brotli: { params: { [BROTLI_PARAM_QUALITY]: 4 } }`, `level: 6`, `threshold: 1024`. De `/b/`-route staat vóór
  `compression()` in de keten.
- **Opslaan van de spelstand** (`POST /api/state`, vaak honderden KB): de browser kan met `CompressionStream('gzip')` gezipt
  versturen (`Content-Encoding: gzip`); `express.json` pakt dat zelf uit (body-parser `inflate` staat standaard aan, de
  limiet van 2 MB geldt voor de uitgepakte grootte). Bijkomend voordeel: de `keepalive`-opslag bij sluiten
  (`state.js:57`, grens 60.000 tekens) past dan veel vaker.
- Na de eerste deploy één keer controleren met `curl -sI -H 'Accept-Encoding: br' .../b/game.<hash>.js` op
  `content-encoding: br`. Zet de Railway-rand er toch iets overheen, dan `no-transform` aan de bundelheaders toevoegen.

### 4.6 Laden in de browser (`game.html`)

```html
<link rel="stylesheet" href="{{CSS:game}}">
<link rel="preload" href="{{JS:game}}" as="script">
<link rel="preload" href="{{ASSET:/fonts/schibsted-grotesk-latin-400-normal.woff2}}" as="font" type="font/woff2" crossorigin>
<script>window.__VER__='{{VER}}';window.__BUNDEL__='{{JS:game}}'</script>
```
Het opstartscript doet `/api/me` en `/api/state` **tegelijk** (`Promise.all`, één ronde in plaats van drie; `/api/version`
vervalt omdat de versie in de HTML staat). Daarna één `<script src=__BUNDEL__>` invoegen: komt uit de preload, V8 compileert
hem op de achtergrond (streaming). De scripts lezen `__USER__` al bij het laden (`state.js:6` `SAVE_KEY`), daarom invoegen ná
de API-antwoorden en niet met `defer`. Schatting 4G (80 ms RTT, 4 Mbit/s): nu ±6 s wachten plus 72 losse downloads; nieuw
±1,2 s (550 KB br) parallel aan twee API-rondes.

### 4.7 Server in productie

```js
app.disable('x-powered-by');
app.use((req, res, next) => { res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Content-Security-Policy': "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" });
  if (PROD) res.set('Strict-Transport-Security', 'max-age=15552000'); next(); });
const server = app.listen(PORT);                 // eerst luisteren, database op de achtergrond verbinden
server.keepAliveTimeout = 65000; server.headersTimeout = 66000;   // langer dan de proxy, tegen sporadische 502's
process.on('SIGTERM', () => { server.close(() => db.pool.end().then(() => process.exit(0))); setTimeout(() => process.exit(0), 8000).unref(); });
setInterval(opruimen, 600000).unref();           // hits, staleSaves, flagHits: oude regels weg
```
- `/api/health`: 200 pas als bundels gebouwd zijn **en** `SELECT 1` lukt, anders 503. Railway wacht tot 300 s.
- Start: `NODE_ENV=production node --max-old-space-size=256 server.js` (in `railway.json`). Verwacht: ±70 MB RSS na start,
  opstarttijd zonder database ±0,5 s (bundels lezen en gzippen ±0,2 s, `vm`-spelgegevens ±0,1 s).
- `RAILWAY_DEPLOYMENT_DRAINING_SECONDS=10` zodat lopende opslagen afkomen.

## 5. Wat eruit kan en wat moet blijven

**Eruit**: de wachtlus in `game.html:87-91` en `stad.html:72-76`; `/api/version` bij het opstarten; het uitlezen van `/game`
in `stad.html:66-68`; de regel "elke `?v` is immutable" (`server.js:422`); `APP_VER` uit commit of `Date.now()`; `?v=1` in
`lp-views.js:70`, `lp.css`, `landing.css`; Google Fonts in vier HTML-bestanden; `prev.png` (428 KB, ongebruikt);
`'use strict'` in de drie klikspelbestanden.

**Blijven**: de bronbestanden in `public/js` en `public/css` als werkbestanden (en voor de bronkaart); `express.static` voor
alles wat niet gebundeld is; `no-store` op de API en `no-cache` op HTML; renderen bij opstart via `vm`; `update.js` met
dezelfde werking (alleen de bron van de versie verandert); Express 4 (geen reden om nu naar 5 te gaan).

## 6. Vijf beslispunten

1. **Bundelen bij het opstarten in het geheugen, of een buildstap die bestanden schrijft?** Advies: bij het opstarten
   (koers §2.2), met `npm run bundel:check` als losse controle die hetzelfde doet zonder server. Geen build-artefacten in
   git, geen tweede waarheid. Risico zonder: een buildmap die achterloopt op de bron, of een bundel die alleen op Railway
   anders is dan lokaal.
2. **Versie uit de inhoud (hash per bundel, `APP_VER` daarvan afgeleid) in plaats van de commit.** Advies: ja. Risico zonder:
   elke serverfix laat alle spelers verversen en alles opnieuw downloaden, en een herstart zonder commit-sha doet hetzelfde.
3. **Onbekende hash = 302 met `no-store`, nooit `immutable` op een versie die de server niet zelf gemaakt heeft.** Advies:
   ja, voor bundels én `?v`-bestanden. Risico zonder: tijdens een deploy met overlap komt oude code een jaar vast te zitten
   onder de nieuwe naam; alleen "cache wissen" helpt dan, en dat doet geen speler.
4. **Eén `game.js` voor het hele klikspel, of nu al opsplitsen (kern en later laden: casino, inrichting, look)?** Advies:
   één bundel voor de lancering, `stad.js` en three.js apart (de stad laadt `game.js` uit de cache). Daarna meten op een
   goedkope Android: kost parsen en uitvoeren meer dan 800 ms, dan pas een tweede bundel die na de eerste weergave laadt.
   Risico van nu al splitsen: volgordefouten tussen globale variabelen die alleen soms optreden.
5. **Niet starten als een bundel kapot is, plus een rooktest vóór elke deploy.** Advies: ja; de rooktest laadt `/game`,
   `/stad` en `/verhaal` lokaal in Playwright en eist nul `pageerror`. Risico zonder: één gooiende regel bovenaan een bestand
   stopt in een bundel alle bestanden erna, waar nu alleen dat ene bestand uitvalt; het spel start dan helemaal niet.
