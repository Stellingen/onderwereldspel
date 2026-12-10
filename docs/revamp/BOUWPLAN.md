# Bouwplan van de herbouw

Het uitvoerbare plan na de dwarsronde. Lees eerst `docs/revamp/FEITEN.md` (alle gedeelde getallen en namen) en, als een ontwerp
iets anders zegt dan FEITEN, `docs/revamp/ontwerp/bespreking/09-dwars.md`. De ontwerpen 01 tot en met 08 versie 2 blijven de
uitwerking per vakgebied; dit plan zegt in welke volgorde, door wie en wanneer iets af is.

## 0. In het kort

Eén lancering van het volledige spel (besluit A): klikspel, casino, karakter en kleding, de nieuwe Pixelstad en de website. We
bouwen in negen mijlpalen. Na elke mijlpaal is er iets speelbaars dat lokaal getest is; niets ervan gaat live voor M8.

| Mijlpaal | Doel in één zin | Omvang (bd) |
|---|---|---|
| M0 Fundament | De nieuwe server draait naast de oude bestanden en het verhaal speelt erop, zonder dat één verhaalbestand verandert. | ±25 |
| M1 Klikspel-kern | Een nieuwe speler maakt een account, kiest wie hij is en speelt zijn eerste klussen, met de server als baas. | ±110 |
| M2 Klikspel compleet | Het hele klikspel zonder casino en zonder de nieuwe kleding: geld, markt, bezit, families, doelen, alle minigames, beheer. | ±170 |
| M3 Personage en kleding | De volledige maker, 184 kledingstukken met effect, en je eigen personage in elke minigame. | ±110 |
| M4 Casino | Alle elf spellen, het rad en het weektoernooi met verantwoord spelen. | ±81 |
| M5 Website en account | De publieke site met acht tabs, alle teksten, account, herstel, contact en de betaalcode. | ±50 |
| E1 tot E8 Stad-engine | De engine van de Pixelstad, als eigen stroom vanaf de eerste week (ontwerp 04). | ±120 |
| M6 Pixelstad: Werfstad | Een lid speelt de eerste tien minuten, de klussen en lijn A in het Utrechtse deel; een gratis speler zijn proefrit. | ±170 |
| M7 Pixelstad compleet | Alle drie de stadsdelen, High roller volledig, politie tot vijf sterren. | ±250 |
| M8 Lanceringsronde | Alles getest op echte toestellen, teksten hardop gelezen, jurist verwerkt, livegang op Railway. | ±25 |
| **Samen** | | **±1.050 tot 1.100** |

Wat dat betekent staat in §4: met zeven bouwers tegelijk ligt de lancering op zijn vroegst 8 tot 9 maanden na de start; met
vier ruim een jaar. De Pixelstad is de helft van het werk en het langste pad.

---

## 1. Regels voor samenwerken

1. **Eén branch: `werk/revamp`.** Niet pushen, niet naar `main`, niets op Railway tot M8 en dan alleen met akkoord van de
   opdrachtgever (§9).
2. **Kleine commits.** Eén commit per afgerond stuk van een pakket, bericht begint met het pakketnummer
   (`M1-07: einde van een klus boekt buit en hitte`). Geen commits van werk dat de tests rood maakt.
3. **`npm test` moet groen zijn** voor elke commit (vanaf pakket M0-01; daarvoor `node --test tests/`). `npm run test:alles`
   groen voor het einde van elke mijlpaal en voor elke deploy. Geen herhalen-tot-groen; wisselvallig is rood (02 §10.6).
4. **Eigen bestanden.** Elk pakket noemt de bestanden en mappen waar het eigenaar van is. Je raakt geen bestand aan dat van een
   ander pakket in dezelfde mijlpaal is. Moet het toch, dan vraag je het aan de eigenaar van dat pakket of aan de integrator.
   Na afloop van een mijlpaal mag een later pakket een bestand overnemen; dat staat dan in zijn regel.
5. **Gedeelde bestanden alleen via de integrator**: `package.json`, `railway.json`, `Procfile`, `docs/revamp/FEITEN.md`,
   `docs/revamp/BOUWPLAN.md`. Al het andere is zo opgezet dat je het niet hoeft te delen:
   - routes: één bestand per onderwerp in `server/routes/`, de server laadt de map;
   - pagina's: één bestand per pagina in `public/klik/src/paginas/`, de bundelaar neemt de map op (`bundels.json` gebruikt mappen);
   - css: één bestand per scherm in `public/klik/src/css/40-schermen/`;
   - teksten: één bestand per onderwerp in `public/klik/src/teksten/` en `gedeeld/site/teksten/`;
   - tests: één bestand per pakket, ook voor de lijst met pagina's (`tests/speel/paginas/<pagina>.json`);
   - migraties: elk pakket krijgt vaste nummers (001 en 002 M0, 010-019 M1, 020-039 M2, 040-049 M3, 050-059 M4, 060-069 M5,
     070-089 M6 en M7). Een gedraaide migratie verander je nooit; je schrijft een nieuwe.
6. **De verhaalmodus blijft werken en wordt niet aangepast.** Niets onder `public/js/`, `public/css/`, `public/stad/` en
   `public/audio/verhaal/`, en `public/verhaal.html` zelf, wordt gewijzigd, verplaatst of verwijderd. De controlesom
   (`server/verhaal/BEVROREN.sha256`) en de rooktest (`tests/verhaal/rook.test.js`) zitten in elke `npm test`. Zie §3.
7. **Nooit testen op de live site** (mob.lunxa.com): niet inloggen, niet registreren, geen verzoeken. Testen alleen lokaal. De
   oude dev-server op 3100 (`scripts/dev-local.sh`) blijft draaien en wordt niet gestopt; de nieuwe server draait voor
   ontwikkelen op 3101 (`scripts/dev-revamp.sh`, M0-09) en in de tests op 3199 met database `ow_test`. Geen `kill`, `pkill` of
   `mysqladmin shutdown` op processen die je niet zelf startte.
8. **Getallen uit FEITEN.** Een getal dat in FEITEN staat, komt in de code uit het daar genoemde bestand; nooit een tweede kopie.
   Wil je een getal veranderen: FEITEN en code in dezelfde commit, en voor alles in `gedeeld/regels/` de balanspoort
   (`npm run sim -- --streng`) groen.
9. **Geen minificatie of obfuscatie.** Bundelen mag (02 §2, en esbuild zonder minificatie voor de stad, D14). Geen nieuwe
   afhankelijkheden behalve esbuild (vaste versie, alleen voor ontwikkelen en bouwen).
10. **Code en teksten**: Nederlands commentaar zoals de rest van de repo; spelersteksten gaan door `scripts/tekst-check.js`
    (spel) en `scripts/site-check.js` (site), zonder gedachtestreepjes, met `€ 250` en de woordenlijst van FEITEN §10.
11. **Geen geheimen afdrukken**: geen wachtwoorden, tokens of de inhoud van `/tmp/claude-0/ow-dev/env` in logs of berichten.
12. **Een pakket is af** als zijn bestanden er zijn, zijn test in `npm test` staat en slaagt, de verhaal-rooktest groen is, en
    de eis in de tabel gehaald is. Dan pas schuift het volgende pakket dat erop wacht.
13. **Werksessie**: een pakket is hooguit ±3 bouwersdagen werk. Wat groter is, is een pakketfamilie (één pakket per klus,
    interieur, spel of snitfamilie) met één bestand per lid.

---

## 2. Mappenindeling

```
server/                         nieuwe server (02 §1.1); vervangt server.js, db.js en admin.js (die blijven tot M8 ongebruikt staan)
  index.js app.js config.js log.js
  db/        pool.js tx.js migreer.js migraties/001-basis.sql 002-verhaal.sql 010-… 
  mw/        sessie csrf rem ip veilig apparaat fouten (.js)
  routes/    één bestand per onderwerp: auth spel klus justitie training winkel bank bezit witwas markt casino lid betaal codes
             ranglijst profiel doelen contracten seizoen familie klusje dealen autos huurmoord stad site contact csp gezond
             beheer test (.js)
  lib/       bundel sjabloon tegoed boek opdracht bron wacht bewaker tijd markt casino lid check totp wachtwoord herstel
             rooster belasting (.js), betaal/{provider,mollie,nep}.js, mail/
  taken/     planner markt-tik ranglijst nacht lid casino-af tickets-af familie-periode gebeurtenis opruimen (.js)
  verhaal/   compat.js game-lijst.html BEVROREN.sha256          ← alleen voor het oude verhaal (§3)
gedeeld/                        draait in Node én browser, nooit DOM
  regels/    eenheden rangen lid tijden misdaden kans … (.js)
  data/      fondsen zaken panden woningen autos families doelen achtergronden … (.js)
  mg/        tabel.js en één bestand per minigame (maak, stap, invoer, score)
  casino/    casino-data.js rng.js poker.js <spel>/v<n>.js
  persoon/   persoon.js catalogus.js catalogus.json
  teksten/   regels.js (woordenlijst en verboden woorden voor spel en site)
  site/      teksten.js feiten.js hulp-data.js
  bronnen.js grenzen.js stand-schema.js tijd.js
public/
  klik/      game.html bundels.json src/{kern,ui,paginas,mg,casino,persoon,css,teksten,toets}/      ← nieuw klikspel
  site/      sjabloon.html site-kern.css site.css site.js v-*.js beeld/                         ← nieuwe website
  stad2/     stad.html stad2.js src/{kern,wereld,bouw,beeld,wezens,voertuig,camera,invoer,binnen,geluid,hud,spel,ui,data}/
             vendor/ tex/ chunks/<bouwhash>/                                                     ← nieuwe Pixelstad
  beheer/    beheerpaneel
  fonts/ img/ media/ icons/ audio/                                                               ← nieuwe bestanden erbij, bestaande blijven
  manifest.webmanifest
  ─ bevroren, nooit aanraken ─
  verhaal.html  js/**  css/**  stad/vendor/**  audio/verhaal/**
  game.html stad.html index.html admin.html lp/   (oud, ongebruikt; worden niet meer geserveerd behalve via §3)
bron/stad2/  kaart/{ams,utr,rdam,verbind}.json  binnen/*.json  stijlen.json                       ← bron van de kaart, niet publiek
content/     juridisch/*.md  nieuws/*.md
scripts/     test.js dev-revamp.sh maak-beheerder.js herstel-test.sh verhaal-controlesom.js tekst-check.js site-check.js
             kleur-check.js sim/{economie,balans}.js casino-sim/ stad2/{bouw,controleer,bundel,meet,dwaal}.js beeld/
             dev-local.sh (oud, blijft voor de oude server op 3100)
tests/       eenheid/ server/ speel/ speel/mg/ speel/paginas/ visueel/ verhaal/ sim/ prestatie/ hulp/ quarantaine.json
```

Productie serveert `public/klik/src`, `gedeeld/` en `bron/` nooit los, alleen als bundel (02 §1.1).

---

## 3. Het verhaal laten werken zonder het aan te raken

### 3.1 Hoe het verhaal nu laadt

`public/verhaal.html` (89 regels) doet bij het openen:
1. leest `localStorage.ow_token`; zonder sleutel naar `/?login=1`;
2. `GET /api/me` met `Authorization: Bearer <token>` (401 = opnieuw inloggen, 403 = naar `/game`), verwacht
   `{username, since, redeemed, tier, admin, pub}`;
3. `GET /api/state?sid=<sid>` → `{state, rev}`; `GET /api/version` → `{v}`;
4. **`fetch('/game')`** en knipt uit de tekst `const files=[…]` (72 scripts) en de `<link rel="stylesheet" href="css/…">`-regels
   (26 stylesheets); laadt die van `/js/…` en `/css/…`, plus vijf eigen stylesheets;
5. laadt `/stad/vendor/three.module.min.js`, `js/stad/verhaal-map.js` (of `stad-map.js`), 19 enginebestanden en 28
   verhaalbestanden uit `public/js/stad/`;
6. de oude klikspelcode slaat de stand op met `POST /api/state`, vraagt `GET /api/session?sid=`, soms `POST /api/flag`,
   `GET /api/leaderboard` en `POST /api/redeem`;
7. de pagina zelf laadt Google Fonts en heeft een inline script zonder nonce; `stad-cars.js:128` gebruikt `new Function`.

Het nieuwe klikspel krijgt een nieuwe `/game`, een sessiecookie in plaats van een token en een nieuw schema. Zonder maatregelen
breekt het verhaal op stap 1, 2, 4 en 6.

### 3.2 Het absolute minimum

Niets in de verhaalbestanden verandert. Alles hieronder is nieuwe servercode in `server/verhaal/` en `server/routes/verhaal.js`,
plus twee regels in nieuwe code elders.

| # | Maatregel | Waar | Waarom |
|---|---|---|---|
| 1 | De oude bestanden blijven staan: `public/verhaal.html`, `public/js/**`, `public/css/**`, `public/stad/vendor/**`, `public/audio/verhaal/**`. Bestaande bestanden in `public/img`, `media`, `icons` en `fonts` blijven ook staan; nieuwe komen ernaast met een nieuwe naam. | regel 6 van §1 | het verhaal vraagt ze op |
| 2 | Statisch geserveerd zoals nu: `/js/*`, `/css/*`, `/stad/vendor/*`, `/audio/*`, `/img/*`, `/media/*`, `/icons/*`, `/fonts/*`, met `Cache-Control: no-cache` en ETag (geen `immutable`). | `server/app.js` (M0-02) | stap 4 en 5 |
| 3 | `GET /verhaal` (en `/verhaal.html` met 301) vult `public/verhaal.html` precies zoals de oude `page()` in `server.js:346-364`: `{{TITLE}}` = "De Bezorger · Onderwereld" (ge-escapet) en `{{BRAND_JSON}}` met dezelfde escaping (`\\`, `'`, `<`). Eigen beveiligingsbeleid alleen op deze route: `script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; connect-src 'self'; img-src 'self' data: blob:; media-src 'self' data: blob:; worker-src 'self' blob:; frame-ancestors 'none'`. | `server/routes/verhaal.js` | inline script, Google Fonts, `new Function` |
| 4 | `GET /game` met `Sec-Fetch-Dest: empty` (of zonder die kop en zonder `text/html` in `Accept`) geeft `server/verhaal/game-lijst.html`: een bevroren HTML-bestand met de regel `const files=[…];` en de 26 `<link>`-regels, letterlijk gekopieerd uit de huidige `public/game.html:87-91` en de kop ervan. Elke andere `GET /game` is het nieuwe klikspel. | `server/routes/spel.js` (M1-01) roept `verhaal.isLijstVerzoek(req)` aan | stap 4 |
| 5 | Oude API-adressen, alleen met `Authorization: Bearer <verhaalsleutel>`: `GET /api/me` → `{username: straatnaam, since, redeemed: [], tier, admin: false, pub}` (403 bij een ban); `GET /api/state?sid=` en `POST /api/state` op tabel `verhaal_stand` (≤ 1 MB, `rev`, `sid`-regel en 409 `other_device` zoals de oude code); `GET /api/session?sid=` → `{active, reason}`; `GET /api/version` → `{v:'verhaal-1'}` (vast); `POST /api/flag` → 204; `GET /api/leaderboard` → `{players:[{name, xp, networth, rankname, day, pub, vip}]}` uit `tegoed`; `POST /api/redeem` → 410; `/api/profile/*` → 404. De oude stand van het verhaal raakt nooit `tegoed` of `grootboek`. | `server/verhaal/compat.js` | stap 2, 3 en 6 |
| 6 | **Verhaalsleutel**: `POST /api/verhaal/sleutel` (met sessiecookie) maakt een sessie van soort `verhaal` (30 dagen, sha256 in `sessies`) en geeft het token. `GET /verhaal/start` is een kleine pagina met strikte CSP en nonce die de sleutel ophaalt, in `localStorage.ow_token` zet en doorgaat naar `/verhaal`. Elke link naar het verhaal in het nieuwe spel en op de site gaat naar `/verhaal/start`. | `server/routes/verhaal.js` | stap 1 |
| 7 | `/?login=1` (ook met `&verlopen=1`): met een geldige sessiecookie 302 naar `/verhaal/start`, anders 302 naar `/inloggen?terug=/verhaal/start`. | `server/routes/site.js` (M5-02); tot M5 in `server/routes/verhaal.js` | het verhaal stuurt daarheen |
| 8 | Nieuwe code wist `ow_token` nooit (D03); uitloggen trekt de verhaalsessies in op de server en stuurt `Clear-Site-Data: "cookies"`, nooit `"storage"` (D21). | `server/routes/auth.js`, `public/klik/src/kern/start.js` | stap 1 |

Dat is alles: zes routes, één bevroren lijstbestand, één tabel (`verhaal_stand`, staat al in het schema) en één sessiesoort.
Wat dit kost: het verhaal houdt zijn ruimere beveiligingsbeleid en laadt Google Fonts; de privacyverklaring noemt dat voor
`/verhaal` (D108). Of één regel in `verhaal.html` toch mag om de fonts lokaal te maken, is een vraag aan de opdrachtgever.

### 3.3 Hoe het nieuwe klikspel ernaast staat

- Nieuwe code staat in `public/klik/`, `public/site/`, `public/stad2/`, `public/beheer/` en `gedeeld/`; geen nieuw bestand onder
  `public/js/`, `public/css/` of `public/stad/`.
- Nieuwe pagina's laden nooit iets van `/js/` of `/css/` (test in `tests/speel/`: geen verzoek naar die paden vanaf `/`, `/game`,
  `/stad`, `/beheer` en de sitepagina's).
- Nieuwe fonts krijgen een eigen naam (`bitter-nl-700.woff2` naast de bestaande Schibsted-bestanden, die dezelfde naam houden en
  dus gedeeld mogen worden).
- De oude HTML-bestanden (`game.html`, `stad.html`, `index.html`, `admin.html`) blijven op schijf, maar de nieuwe server
  serveert ze niet; `/game.html` en `/stad.html` sturen met 301 door.
- `public/stad/vendor/three.module.min.js` is van het verhaal; de nieuwe stad heeft een eigen kopie in `public/stad2/vendor/`.

### 3.4 Bewaking

- `server/verhaal/BEVROREN.sha256`: sha256 van `public/verhaal.html`, de 72 scripts en 26 stylesheets uit de lijst, de 5 eigen
  stylesheets, de 49 stad- en verhaalscripts, `three.module.min.js`, `three.core.min.js`, `notap.js` en de bestanden onder
  `public/audio/verhaal/`. `tests/eenheid/verhaal-bevroren.test.js` faalt bij elk verschil, ook bij een verwijderd bestand.
- `tests/verhaal/rook.test.js` (eerste browserlaag van `npm test`): testaccount via de API, `/verhaal/start`, het verhaal laadt
  zonder consolefout, hoofdstuk 1 start, Bella Napoli in, fietsen, één cutscène; stand opslaan, herladen, hoofdstuk en positie
  zijn er nog; netwerkfilter faalt op elk verzoek buiten `/verhaal`, `/js/`, `/css/`, `/stad/vendor/`, `/img/`, `/audio/`,
  `/media/`, `/icons/`, `/fonts/`, `/manifest.webmanifest` en de oude API-adressen van §3.2 (Google Fonts geblokkeerd, zoals
  op deze machine; het verhaal valt dan terug op de systeemletter). Eén basisbeeld van hoofdstuk 1.
- Mag het verhaal ooit toch veranderen, dan past wie dat doet de controlesom bewust aan in dezelfde commit, met akkoord van de
  opdrachtgever.

---

## 4. Omvang

### 4.1 Opgeteld uit de besprekingen

Bouwersdag (bd) = één bouwer, één dag, tests inbegrepen. Waar een bespreking geen getal gaf, staat mijn schatting erbij met de
reden.

| Vakgebied | Getal uit de bespreking | Wat erin zit | Bd (laag tot hoog) |
|---|---|---|---|
| 02 Techniek | ±11 tot 13 weken in drie stromen (b02 §20) | schil, bundels, pagina's overzetten, server beslist, markt, casino-server, lidmaatschap fase 0 en 1, beheer, beveiliging, tests | 165 tot 195 |
| 01 Spel en economie, bovenop 02 | geen; eigen schatting | families met een stand per 48 uur, dagdoelen, reeks, contracten, seizoen, gebeurtenissen, dealen per buurt, huurmoord, simulatie en balansbots (02 noemt deze tabellen "migratie 002" zonder ze te tellen) | 35 tot 50 |
| 03 UI | ±14,5 dagen in de bouwvolgorde | fundament, schil, Start, Klussen, Geld, Jij, casinolobby, teksten en geluid; afwerking en de 75 nieuwe iconen zijn niet geteld (eigen schatting 3 en 8) | 25 tot 30 |
| 04 Stad-engine | acht mijlpalen van samen ±24 weken (04 bouwvolgorde) | engine zonder inhoud | 120 |
| 05 Pixelstad | 421 bd lancering (b05 §14) | kaart, missies, interieurs, verhaal, Kroonklussen, politie, bewoners, HUD, bezit, testen | 421 |
| 06 Karakter en kleding | ±540 tekeningen, ±370 nieuw, geen bd (b06 §10) | eigen schatting: 370 tekeningen à ±4 per dag is ±90, plus model, maker, kast, winkels, sprites, 3D-textuur ±35 | 110 tot 140 |
| 07 Casino | 81 bd met de eerste update (b07 §21) | alles bij de lancering (besluit A) | 81 |
| 08 Website | geen; eigen schatting | site-raamwerk, negen pagina's, account, contact en meldknop, juridische concepten, nieuws, vindbaarheid, budgettests (de teksten zijn al geschreven) | 25 tot 35 |
| Gaten uit de dwarsronde | eigen schatting | minigametabel (G1) 5, bouwdoos voor banners 5, verhaal-compat 4 (vervangt het bevriezen in 02, dus netto 0) | 10 |
| Lanceringsronde M8 | eigen schatting | toestellentest, eindredactie hardop, jurist verwerken, staging, hersteloefening, livegang | 15 tot 25 |
| **Samen** | | | **±1.000 tot 1.110** |

### 4.2 Wat dat betekent

- **Het is ongeveer 210 bouwersweken werk.** Het oude plan van 02 (11 tot 13 weken) ging alleen over techniek; casino, kleding,
  stad en site kwamen er nog bij.
- **De Pixelstad is de helft** (engine 120 plus gameplay 421 is 541 bd) en het langste pad: de gameplay kan pas echt beginnen als
  de engine mensen en rijden heeft (E3 en E4) en de server tickets kent (M1).
- **Kritiek pad met zeven bouwers**: engine met twee bouwers ±14 weken; stad-gameplay vanaf week ±10 met vier bouwers ±21 weken;
  daarna de lanceringsronde ±3 weken. Samen **±34 tot 38 weken, dus 8 tot 9 maanden** na de start. Begint de bouw half januari
  2027, dan is de lancering op zijn vroegst eind augustus of september 2027.
- **Met vier bouwers** ±14 maanden; met tien ±7 maanden (meer bouwers op de stad helpt tot ±6, daarboven gaan ze op elkaar
  wachten).
- **Snijden kan bijna niet zonder de belofte te breken** (b05 §14.2: hooguit 11 bd in de stad; b06: ondergrens 154 kledingstukken).
  De echte keuze is meer bouwers of een latere datum. Dat is de eerste vraag aan de opdrachtgever.

### 4.3 Bezetting (voorstel, zeven bouwers)

| Bouwer | M0 tot M2 (week 1-12) | M3 tot M5 (week 10-22) | M6 tot M8 (week 14-38) |
|---|---|---|---|
| 1 | server, database, verhaal-compat, beveiliging | lidmaatschap, betalen, mail | stadstabellen op de server, M8 |
| 2 | schil, bundelaar, pagina's | casino-browser en lobby | stad-UI (HUD, telefoon, kaart) |
| 3 | regels, tickets, economie-systemen | casino-server en spellen | stad-gameplay |
| 4 | minigame-raamwerk en spellen | personage: sprites en minigames | stad-gameplay |
| 5 | engine E1 tot E4 | engine E5 tot E7 | engine E8, daarna stad-inhoud |
| 6 | personage-model, iconen, css | kleding en maker | stad-inhoud (interieurs) |
| 7 | engine E2 en E3 (samen met 5) | website en teksten | stad-inhoud, eindredactie |

---

## 5. Mijlpalen

Per mijlpaal: doel, wat speelbaar is, de pakketten, afhankelijkheden, en de eis met de test. "Na" = welke pakketten eerst af
moeten. Eigenaarschap geldt binnen de mijlpaal; daarna mag een genoemd later pakket een bestand overnemen.

### M0 · Fundament en verhaal veilig

**Doel**: de nieuwe server draait naast de oude bestanden en het verhaal speelt erop, zonder dat één verhaalbestand verandert.
**Speelbaar**: met een kaal registratieformulier een account maken, `/verhaal/start` openen en De Bezorger spelen; de stand blijft
na herladen. `/api/gezond` geeft 200. Een beheerder logt in met wachtwoord en TOTP.

| Pakket | Wat | Eigenaar van | Na |
|---|---|---|---|
| M0-01 | Testharnas: `npm test`, `test:snel`, `test:alles`, `test:een`; slot, database `ow_test`, testserver op 3199, lagen van 02 §10.1 | `scripts/test.js`, `package.json` (scripts), `tests/hulp/`, `tests/quarantaine.json` | |
| M0-02 | Servergeraamte: opstarten, config met verplichte geheimen, logging, foutafhandeling, routes uit een map, statische mappen van §3.2 punt 2, `/api/gezond` | `server/index.js`, `app.js`, `config.js`, `log.js`, `mw/fouten.js`, `routes/gezond.js` | M0-01 |
| M0-03 | Database: pool, transacties, migreren met controlesom, `001-basis.sql` = schema v2 met D22 tot D28, D71, D105 | `server/db/**`, `tests/server/migreer.test.js` | M0-02 |
| M0-04 | Verhaal-bewaking: controlesom en test | `server/verhaal/BEVROREN.sha256`, `scripts/verhaal-controlesom.js`, `tests/eenheid/verhaal-bevroren.test.js` | M0-01 |
| M0-05 | Verhaal-compat: §3.2 punt 3 tot 7 | `server/verhaal/compat.js`, `server/verhaal/game-lijst.html`, `server/routes/verhaal.js`, `server/db/migraties/002-verhaal.sql`, `tests/server/verhaal-compat.test.js` | M0-03 |
| M0-06 | Inloggen: registreren met vier velden, herstelcode, inloggen, uitloggen, sessies, CSRF, rem, IP-kop, kopteksten, actief apparaat | `server/routes/auth.js`, `server/mw/{sessie,csrf,rem,ip,veilig,apparaat}.js`, `server/lib/{wachtwoord,herstel}.js`, `server/lib/zwak-ww.txt`, `tests/server/auth*.test.js` | M0-03 |
| M0-07 | Beheer-basis: TOTP, aparte sessie, `maak-beheerder.js`, spelers zoeken | `server/lib/totp.js`, `scripts/maak-beheerder.js`, `server/routes/beheer.js`, `tests/server/beheer.test.js` | M0-06 |
| M0-08 | Kale toegangspagina's voor de bouw (vervangen in M5-12) | `public/site/kaal/{registreren,inloggen}.html`, `server/routes/kaal.js` | M0-06 |
| M0-09 | Verhaal-rooktest en ontwikkelserver | `tests/verhaal/rook.test.js`, `scripts/dev-revamp.sh` (poort 3101, database `onderwereld_revamp`) | M0-05, M0-08 |

**Eis en test**: `npm test` twee keer achter elkaar groen; controlesom ongewijzigd; rooktest groen met het netwerkfilter van
§3.4; `/api/gezond` 503 zonder database en bij een openstaande migratie; inlogrem werkt met een vervalste `X-Forwarded-For`;
beheer zonder TOTP komt nergens; `git diff --stat 44b3620 -- public/verhaal.html public/js public/css public/stad public/audio` is leeg (44b3620 is de stand van vóór de bouw).

### M1 · Klikspel-kern

**Doel**: een nieuwe speler maakt een account, kiest wie hij is en speelt zijn eerste klussen, met de server als baas.
**Speelbaar**: registreren → "Wie ben jij?" → eerste klus binnen 90 s → zes soorten minigames → cel of bajes → training en
opkikkers → rang 3 op de eerste avond (met de nep-klok). Klussen met een minigame die er nog niet is, kun je alleen overslaan.

| Pakket | Wat | Eigenaar van | Na |
|---|---|---|---|
| M1-01 | Bundelaar en sjablonen; `/game` en `/game/*` met opstartgegevens; opslaan van `S`; claimen; lijstverzoek van het verhaal doorgeven | `server/lib/{bundel,sjabloon}.js`, `server/routes/spel.js`, `public/klik/game.html`, `public/klik/bundels.json` | M0 |
| M1-02 | Schil-kern: `OW`, klok, api, staat, tegoed, bewaar, morph, vak, actie, router, start | `public/klik/src/kern/*`, `gedeeld/{stand-schema,tijd}.js` | M1-01 |
| M1-03 | Regels als data: eenheden, rangen, `LID`, `TIMERS`, de 60 klussen, kans | `gedeeld/regels/*`, `tests/eenheid/regels.test.js`, `tests/eenheid/tabellen/*.json` | |
| M1-04 | Simulatie en balansbots; `npm run sim` | `scripts/sim/{economie,balans}.js`, `tests/sim/*` | M1-03 |
| M1-05 | Grootboek en opdracht (idempotent, `FOR UPDATE`, centen) | `server/lib/{boek,opdracht,tegoed}.js`, `tests/server/grootboek.test.js` | M0-03 |
| M1-06 | Bronnen, wacht en justitie op de server | `server/lib/{bron,wacht}.js`, `gedeeld/{bronnen,grenzen}.js`, `server/routes/justitie.js` | M1-05 |
| M1-07 | Klus met ticket, overslaan, weglopen, signaal `tempo`; takenplanner | `server/routes/klus.js`, `server/taken/{planner,tickets-af}.js`, `tests/server/klus.test.js` | M1-03, M1-06 |
| M1-08 | **Minigametabel** (gat G1): per spel vensters, `minDuur`, formule voor `s`, moeilijkheid per rang, makkelijkste stand | `gedeeld/mg/tabel.js`, `tests/eenheid/mg-tabel.test.js` | M1-03 |
| M1-09 | Minigame-raamwerk `MG` (02 §4, A10) met `Persoon.sprites` als enige tekenaar van mensen | `public/klik/src/mg/mg-*.js`, `tests/speel/mg/raamwerk.test.js` | M1-02, M1-08 |
| M1-10 tot M1-15 | Eerste zes klus-minigames, één per pakket: `talk`, `grab`, `sneak`, `lock`, `lookout`, `call` | per spel `gedeeld/mg/<spel>.js`, `public/klik/src/mg/teken/<spel>.js`, `tests/speel/mg/<spel>.test.js` | M1-09 |
| M1-16 | Personage-model: `PERSOON.SKELET`, paletten, `spec`, `controle`, `sleutel` | `gedeeld/persoon/persoon.js`, `tests/eenheid/persoon.test.js` | |
| M1-17 | Tekenlijst basis: lichaam, gezicht, 12 huidtinten, 8 voorbeeldpersonen in vooraanzicht, SVG en canvas, eenvoudige sprites | `public/klik/src/persoon/{persoon-lijst,persoon-svg,persoon-canvas,persoon-beeld,persoon-sprites}.js` | M1-16 |
| M1-18 | Css-fundament, tokens (Nacht en Dag), fonts, kleurcontrole, css-test | `public/klik/src/css/{00-lagen,01-fonts,02-tokens,03-reset,04-basis,10-opbouw,90-hulp}.css`, `public/fonts/bitter-nl-700.woff2`, `scripts/kleur-check.js`, `tests/eenheid/css.test.js` | |
| M1-19 | Iconen deel 1: de 63 bestaande, hertekend waar nodig, en het woordmerk met de brugboog | `public/klik/src/ui/iconen.svg`, `tests/eenheid/iconen.test.js` | M1-18 |
| M1-20 | Schil-UI: zijbalk, HUD, doelstrook, tabbalk, bel, postvak, meldingen, venster, teller, geldmodule, volgende doel | `public/klik/src/ui/{schil,venster,teller,klok,uitleg}.js`, `public/klik/src/kern/{doel,geld}.js`, `public/klik/src/css/20-schil/*`, `30-componenten/*` | M1-02, M1-18 |
| M1-21 | Tekstregels en controle | `gedeeld/teksten/regels.js`, `scripts/tekst-check.js`, `tests/eenheid/tekst.test.js` | |
| M1-22 | Pagina Start | `paginas/start.js`, `css/40-schermen/start.css`, `teksten/start.js`, `tests/speel/paginas/start.json` | M1-20 |
| M1-23 | Pagina Klussen met klusblad en uitslag | `paginas/straat-klussen.js`, `css/40-schermen/straat.css`, `teksten/klussen.js` | M1-07, M1-20 |
| M1-24 | "Wie ben jij?" en Mo's eerste dag | `paginas/wie-ben-jij.js`, `server/lib/eerste-dag.js`, `teksten/eerste-dag.js` | M1-17, M1-23 |
| M1-25 | Bajes en gezocht-blad (borg, ontsnappen als ticket, omkopen, onderduiken) | `paginas/bajes.js`, `ui/gezocht.js`, `css/40-schermen/bajes.css` | M1-06, M1-20 |
| M1-26 | Training en opkikkers | `server/routes/training.js`, `paginas/jij-trainen.js`, `css/40-schermen/jij-trainen.css` | M1-06 |
| M1-27 | Speltest eerste uur | `tests/speel/eerste-uur.test.js` | M1-22 tot M1-26 |

**Eis en test** (01 test 1 tot 4, 13 tot 15; 02 hoe-we-testen; 03 test 10): `regels.test.js` rekent alle 60 rijen exact na;
`einde` binnen 0,5 × `minDuur` telt als s = 0,2; een gesloten tabblad rondt na 15 min af; zelfde `einde` drie keer is één
uitslag; klok een dag vooruit verandert niets; de zes minigames: bot `perfect` wint 20 van 20 zaden, `niets` verliest altijd,
≥ 55 fps op het telefoonprofiel; nieuwe speler (Playwright, s = 0,6): eerste klus binnen 90 s, rang 1 binnen 25 min, geen boete
of cel in de eerste 10 klussen; `/game` ≤ 6 verzoeken; `kleur-check.js` "Alles in orde"; verhaal-rooktest groen.

### M2 · Klikspel compleet

**Doel**: het hele klikspel behalve het casino en de nieuwe kleding.
**Speelbaar**: met een testaccount op elke stand (`/api/test/account`) alles doen wat 01 beschrijft: bank, beurs met een markt
die elke minuut tikt, zaken en panden, witwassen, belasting, dagdoelen, reeks, contracten, gebeurtenissen, seizoen, families,
ranglijsten, werk, dealen, auto's, huurmoord, alle minigames, lidmaatschap toekennen en cadeaucodes, beheer.

| Pakket | Wat | Eigenaar van | Na |
|---|---|---|---|
| M2-01 | Markt: motor, tik elke 60 s, opslag, nieuws, geruchten, handelen | `server/lib/markt.js`, `server/taken/markt-tik.js`, `server/routes/markt.js`, `gedeeld/data/fondsen.js`, migratie 020 | M1-05 |
| M2-02 | Bank: sparen, deposito's, lening, woekeraar, kluis | `server/routes/bank.js`, `tests/server/bank.test.js` | M1-05 |
| M2-03 | Bezit: zaken, panden, auto's, woningen, kas | `server/routes/bezit.js`, `gedeeld/data/{zaken,panden,woningen,autos}.js` | M1-05 |
| M2-04 | Witwassen, belasting, nachttaak | `server/routes/witwas.js`, `server/lib/belasting.js`, `server/taken/nacht.js` | M2-02, M2-03 |
| M2-05 | Bewaker, signalen, terugdraaien | `server/lib/{bewaker,signalen}.js` | M1-07 |
| M2-06 | Dagdoelen, reeks, boosts | `server/routes/doelen.js`, `gedeeld/data/doelen.js`, migratie 021 | M1-07 |
| M2-07 | Contracten, gebeurtenissen, seizoen | `server/routes/{contracten,seizoen}.js`, `server/taken/gebeurtenis.js`, migratie 022 | M2-06 |
| M2-08 | Families (gat G2): stand per 48 uur, stoelen, slagen, familiekas | `server/routes/familie.js`, `server/taken/familie-periode.js`, `gedeeld/data/families.js` (namen FEITEN §7.6), migratie 023 | M1-07 |
| M2-09 | Ranglijsten en rivalen | `server/routes/ranglijst.js`, `server/taken/ranglijst.js` | M1-05 |
| M2-10 | Werk, dealen en auto's op de server | `server/routes/{klusje,dealen,autos}.js`, migratie 024 | M1-07 |
| M2-11 | Huurmoord (ticket) | `server/routes/huurmoord.js` | M1-07 |
| M2-12 | Codes, cadeaucodes, lidmaatschap fase 0 (`lid_periode`, toekennen) | `server/routes/{codes,lid}.js`, `server/lib/lid.js`, `server/taken/lid.js` | M1-05 |
| M2-13 | Beheerpaneel compleet (02 §8.10) | `public/beheer/*`, `server/routes/beheer.js` (overgenomen van M0-07) | M2-12 |
| M2-14 | Geld › Bank met bedragblad en grafiek | `paginas/geld-bank.js`, `ui/{bedragblad,grafiek}.js`, `css/40-schermen/geld.css` | M2-02 |
| M2-15 | Geld › Beurs | `paginas/geld-beurs.js`, `css/40-schermen/beurs.css` | M2-01, M2-14 |
| M2-16 | Geld › Bezit | `paginas/geld-bezit.js`, `css/40-schermen/bezit.css` | M2-03 |
| M2-17 | Geld › Witwassen en Alle geldstromen | `paginas/{geld-witwassen,geld-stromen}.js`, `css/40-schermen/witwassen.css` | M2-04 |
| M2-18 | Straat › Werk (met dealen) en Auto's | `paginas/{straat-werk,straat-autos}.js`, `css/40-schermen/werk.css` | M2-10 |
| M2-19 | Straat › Huurmoord | `paginas/straat-huurmoord.js` | M2-11 |
| M2-20 | Jij (lijst met zoeken), Familie, Ranglijst | `paginas/{jij,jij-familie,jij-ranglijst}.js`, `css/40-schermen/jij.css` | M2-08, M2-09 |
| M2-21 | Jij › Lidmaatschap (menukaart uit `LID`, fase 0) en Profiel en instellingen | `paginas/{jij-lid,jij-instellingen}.js`, `css/40-schermen/lid.css` | M2-12 |
| M2-22 | Doelen, reeks, contracten en seizoen in beeld | `ui/doelen.js`, `css/30-componenten/doelen.css` | M2-06, M2-07 |
| M2-23 | Geluid: één motor, kanalen, standaard aan op 60%, knop in beeld | `public/klik/src/ui/geluid.js` | M1-20 |
| M2-24 | Iconen deel 2: de 75 nieuwe | `public/klik/src/ui/iconen.svg` (overgenomen van M1-19) | M1-19 |
| M2-MG | Pakketfamilie, één per spel: `hack`, `saw`, `heist`, `wire`, `deal`, `sort`, `peek`, `route`, `follow`, `safe`, `check`, `memory`, Rennen, Plankgas, carjacken (6 varianten), ontsnappen, bajeswerk (4), verhoor, slot en adem, oefenen, huurmoordspel | per spel zoals M1-10 | M1-09 |
| M2-25 | Balanspoort: `npm run sim -- --streng` in `test:alles`, eerste volledige rapport naar 01 | `tests/sim/poort.test.js` | M2-01 tot M2-11 |
| M2-26 | Speltests van alle pagina's en stromen (02 §10.4) | `tests/speel/stromen/*.test.js` | alle pagina's |

**Eis en test**: 01 test 5 tot 12 (vermogen na 365 dagen < € 0,4 mrd gratis en < € 0,5 mrd HR, rendementsladder, witwassen
≤ 0,88, grootboek-fuzz met 10.000 aanroepen); `GET /api/markt` bevat nooit geheime staat; twee spelers zien dezelfde koers;
elke minigame op de nep-klok met bots `perfect` en `niets`, `mens` binnen de band van M1-08; console-test van 02 (`T.tier = 2`
geeft niets); elke pagina op 390 en 1440 in Nacht en Dag zonder zijwaarts scrollen (03 test 3); `tekst-check.js` zonder fouten.

### M3 · Personage en kleding

**Doel**: de volledige maker, 184 kledingstukken met effect, en je eigen personage in elke minigame.
**Speelbaar**: de maker met vijf tabs, kapper, kliniek en tatoeëerder; de kast met 12 plekken, winkels met wisselrooster,
outfits bewaren, achtergrond kiezen; elke minigame toont jou.

| Pakket | Wat | Eigenaar van | Na |
|---|---|---|---|
| M3-01 | Catalogus in code, `Persoon.fx` (ook op de server), balanscontrole | `gedeeld/persoon/{catalogus.js,catalogus.json}`, `tests/eenheid/catalogus.test.js` | M1-16 |
| M3-02 | Gezicht: 12 kant-en-klare gezichten, 66 keuzes, stemmingen, make-up, kenmerken | `public/klik/src/persoon/gezicht.js` | M1-17 |
| M3-03 | Haar: 20 kapsels in vier texturen, 12 baarden, 6 hoofdbedekkingen, hoedprofielen | `public/klik/src/persoon/haar.js` | M1-17 |
| M3-K | Pakketfamilie per snitfamilie (±12 generatoren: shirt, trui, jas, pak, jurk en rok, broek, schoenen, hoed, tas, gezicht en oor, nek en pols, ring en handen), elk voor, zij en achter | `public/klik/src/persoon/snit/<familie>.js`, `tests/eenheid/snit-<familie>.test.js` | M3-01 |
| M3-04 | Zij en achter, houdingen, rusthouding | `public/klik/src/persoon/houding.js` | M1-17 |
| M3-05 | Portret en cache (geheugen en IndexedDB), silhouet als plaatshouder | `public/klik/src/persoon/persoon-beeld.js` (overgenomen van M1-17) | M3-02 |
| M3-06 | Maker met vijf tabs, straatnaam | `paginas/maker.js`, `css/40-schermen/maker.css`, `server/routes/profiel.js` | M3-02, M3-03 |
| M3-07 | Uitrusting: kast, winkels, rooster, verzameling, outfits 2 / 4 / 6, uiterlijk los van effect | `paginas/jij-uitrusting.js`, `css/40-schermen/uitrusting.css`, `server/routes/winkel.js`, `server/lib/rooster.js` | M3-01 |
| M3-08 | Achtergronden en Mo's opdracht | `gedeeld/data/achtergronden.js`, `paginas/achtergrond.js` | M3-01 |
| M3-09 | Kapper, kliniek, tatoeëerder | `paginas/jij-uiterlijk.js` | M3-06 |
| M3-10 | Sprites uit losse ledematen, maat naar de schermhoogte | `public/klik/src/persoon/persoon-sprites.js` (overgenomen van M1-17) | M3-04 |
| M3-11 | `PERSOON_IN_SPEL` en de pixeltest per minigame | `gedeeld/mg/persoon-in-spel.js`, `tests/speel/mg/eigen-persoon.test.js` | M3-10 |

De minigamebestanden van M1 en M2 hoeven hier niet open: ze tekenen mensen vanaf het begin alleen via `Persoon.sprites`.

**Eis en test** (06 hoe-we-testen): `node catalogus.js` slaagt; 24 vaste personen × elk stuk zonder fout in voor, zij en achter;
maker tik ≤ 50 ms, pop ≤ 120 ms, INP ≤ 200 ms; mediaan tijd tot de eerste klus ≤ 60 s; pixeltest met testpersoon h12, platina,
bovenlijf `#00ff7f` in elke minigame, 0 pixels in de oude huidkleuren, 0 SVG tijdens het spelen; outfit minder dan 60 s voor de
klusstart telt niet; leden en gratis spelers met dezelfde kast krijgen dezelfde `fx`; een snit die de referentietest niet haalt
staat op `pakket: 2`, niet half in de lancering.

### M4 · Casino

**Doel**: alle elf spellen, het rad en het weektoernooi, met verantwoord spelen (besluit A en G).
**Speelbaar**: met een account van 18+ alles uit 07 v2; met een account van 17 is het casino weg uit het menu.

| Pakket | Wat | Eigenaar van | Na |
|---|---|---|---|
| M4-01 | Regels en data, rng, motoren v1, pokerwaardering, `npm run casino:sim` | `gedeeld/casino/**`, `scripts/casino-sim/` | M1-03 |
| M4-02 | Server: routes, transactie, limieten, kleur, dagtabel, afsluittaak, rem, zaden; migratie 050 (07 §4.6) | `server/lib/casino.js`, `server/routes/casino.js`, `server/taken/casino-af.js`, `tests/server/casino-*.test.js` | M4-01, M1-05 |
| M4-03 | Browser-kern: spelschil, `bord.js`, geluid op de audioklok | `public/klik/src/casino/{kern,bord,geluid}.js`, `public/klik/src/casino/css/kern.css` | M4-02 |
| M4-04 | Lobby met covers, overgang, filters | `public/klik/src/casino/lobby.js`, `css/lobby.css`, covers | M4-03 |
| M4-05 | Verantwoord spelen: leeftijd, eerste bezoek, pauze, grenzen, herinnering, voor altijd uit | `public/klik/src/casino/grenzen.js` | M4-03 |
| M4-06 | Statistieken, geschiedenis, Eerlijk spel | `public/klik/src/casino/{stats,eerlijk}.js` | M4-03 |
| M4-07 | Kaart en uitdagingen | `public/klik/src/casino/kaart.js` | M4-03 |
| M4-S | Pakketfamilie, één per spel, in deze volgorde: Roulette, Suikerbaron, Gouden Draak, Visdief, Blackjack, Hold'em, Mijnenveld, Hoogvlieger, Krasloten, Rad, Videopoker, Baccarat | `public/klik/src/casino/spel-<naam>.js`, `css/spel-<naam>.css`, `tests/speel/casino/<naam>.test.js` | M4-03 |
| M4-08 | Weektoernooi | `public/klik/src/casino/toernooi.js`, migratie 051 | M4-S |
| M4-09 | Prestatiemeting en storingstests | `tests/prestatie/casino-*.spec.js`, `tests/speel/casino/storing.test.js` | M4-S |

**Eis en test**: 07 hoe-we-testen 1 tot 15, waaronder `casino:sim` "Alle regels kloppen", geen geheim in enig antwoord, zelfde
`ronde_id` drie keer is één afschrijving, Hoogvlieger met nep-klok (script wint 0 van 10.000), kleur tot op de cent na 200.000
rondes, gratis account en High roller met hetzelfde zaad gelijke uitkomsten, nooit feest bij uitbetaling ≤ inzet, prestaties uit
FEITEN §11.3.

### M5 · Website, account en betalen

**Doel**: de publieke site met acht tabs, alle teksten, account, herstel, contact, meldknop en de betaalcode.
**Speelbaar**: de site van begin tot eind, registreren met vier velden en herstelcode, inloggen, wachtwoord vergeten, Mijn account,
herroepen, contact, melden; betalen met de nep-provider (fase 1) en fase 0 als `OW_BETAAL=uit`.

| Pakket | Wat | Eigenaar van | Na |
|---|---|---|---|
| M5-01 | Teksten, feiten, hulpvragen, `site-check.js` | `gedeeld/site/{teksten,feiten,hulp-data}.js`, `scripts/site-check.js`, `tests/eenheid/site-check.test.js` | M1-21 |
| M5-02 | Site-raamwerk: routetabel, doorverwijzingen (ook `/?login=1`, §3.2 punt 7), sjabloon, kop, tabbalk, voet, woordmerk, favicon, manifest | `server/routes/site.js`, `public/site/{sjabloon.html,site-kern.css,site.css,site.js}`, `public/manifest.webmanifest`, `public/icons/` (nieuwe bestanden) | M5-01, M1-19 |
| M5-T | Pakketfamilie, één per pagina: `/`, `/lidmaatschap`, `/hulp`, `/spel`, `/klussen`, `/casino` en `/casino/<spel>`, `/families`, `/verhaalmodus`, `/pixelstad` | `public/site/v-<pagina>.js`, `tests/speel/site/<pagina>.test.js` | M5-02 |
| M5-03 | Account: registreren, herstelcode, inloggen, herstellen, gebruikersnaam vergeten, `/account`, `/herroepen` (vervangt M0-08, die verdwijnt) | `public/site/v-toegang.js`, `public/site/v-account.js`, `server/routes/auth.js` (overgenomen van M0-06) | M5-02 |
| M5-04 | Bouwdoos voor banners en deelbeelden | `scripts/beeld/*`, `public/site/beeld/*` | M1-19 |
| M5-05 | Mail: bevestigen, herstel, bewijs, aankondiging, opzegging, herroeping | `server/lib/mail/*`, `tests/server/mail.test.js` | M0-06 |
| M5-06 | Betalen fase 1: adapter, nep-provider, Mollie-adapter, los kopen, upgrade naar dagen (D55), herroepen naar rato, webhook, vangnet | `server/lib/betaal/*`, `server/routes/betaal.js`, migratie 060 (plannen van D28) | M2-12, M5-05 |
| M5-07 | Contact en meldknop, beheer van berichten en meldingen | `server/routes/contact.js`, `public/site/v-contact.js`, `public/beheer/meldingen.js` | M2-13 |
| M5-08 | Juridische concepten en nieuws | `content/juridisch/*.md`, `content/nieuws/*.md`, `public/site/v-juridisch.js`, `public/site/v-nieuws.js` | M5-02 |
| M5-09 | Vindbaarheid: JSON-LD, deelbeelden, sitemap, robots, canonical | `server/lib/seo.js` | M5-T |
| M5-10 | Budgettests van de site | `tests/prestatie/site-*.spec.js` | M5-T |

**Eis en test**: 08 hoe-we-testen 1 tot 10: `site-check.js` 0 fouten en 0 waarschuwingen; elke pagina zonder JavaScript dezelfde
koppen; budgetten van FEITEN §11.5; geen verzoek naar een andere host; een speler van 17 ziet het casino niet en kan niet
betalen; elke rij van `LID` staat in de vergelijkingstabel; betalen met de nep-provider geeft bij elke overgang de juiste
`lid_periode`, dezelfde webhook vijf keer één periode, herroepen het juiste bedrag naar rato.

### E1 tot E8 · Stad-engine (stroom naast M0 tot M7)

De engine hangt niet van de server af en begint in week 1 in `public/stad2/src/` en `scripts/stad2/`. Nummering E1 tot E8
(D113); inhoud, eisen en volgorde precies als 04 bouwvolgorde M1 tot M8. `/stad2` is tot M7 alleen voor beheerders.

| Pakket | Wat (04) | Eigenaar van | Duur | Speelbaar |
|---|---|---|---|---|
| E1 | proefstraat speelbaar: kern, invoer, camera's, renderer, licht, gevel Ams | `public/stad2/src/{kern,invoer,camera,beeld}/`, `bouw/{gb,gevel}.js`, `public/stad2/vendor/` | ±2 wk | rondlopen in drie camera's, dag en nacht |
| E2 | één wijk uit de pijplijn: kaartbron, bouwscript, controle, chunks, worker, BatchedMesh en basisroute, vloeren, botsen | `public/stad2/src/wereld/`, `scripts/stad2/{bouw,controleer}.js`, `bron/stad2/kaart/ams.json` (proefgebied, gaat in M7 naar het inhoudspakket) | ±3 wk | 16 chunks met streaming |
| E3 | mensen: 3D-persoon uit `PERSOON.SKELET`, animatie, menigte | `public/stad2/src/wezens/` | ±3 wk | je eigen personage in een drukke straat |
| E4 | rijden: voertuigen, verkeer, fiets, instappen | `public/stad2/src/voertuig/` | ±3 wk | auto stelen en rijden |
| E5 | licht en weer compleet | `beeld/weer.js`, `beeld/nachtkaart.js` | ±2 wk | een dag met regen |
| E6 | hele kaart technisch: stijlen Utr en Rdam, werven, bruggen, tunnels, water, bakens, Ring, spoor, alle 192 chunks | `bouw/{brug,water,bakens}.js`, `bron/stad2/stijlen.json` | ±6 wk (samen met de inhoud van M6 en M7) | van station naar alle drie de stadsdelen |
| E7 | binnen en de politie: interieurs als scène, stroomveld, HPA*, rijstroken-A* | `public/stad2/src/binnen/`, `wereld/nav.js` | ±3 wk | met 5 sterren door een werfkelder ontsnappen |
| E8 | afwerken: regelaar, toestellentest, bundel, `/stad` omzetten | `kern/kwaliteit.js`, `scripts/stad2/meet.js`, `scripts/stad2/bundel.js` | ±2 wk | |

**Eis en test**: per E de eis uit 04 bouwvolgorde (bijvoorbeeld E1: ≤ 95 calls en ≤ 170 k driehoeken op midden, `programs` gelijk
na alle wissels; E2: worker ≤ 15 ms p95, koude start ≤ 4 s op 4G); budgetten van FEITEN §11.6; Firefox (basisroute) in de vaste
testset vanaf E2; verhaal-rooktest na elke E.

### M6 · Pixelstad deel 1: Werfstad

**Doel**: een lid speelt de eerste tien minuten, de klussen en lijn A in het Utrechtse deel; een gratis speler zijn proefrit.
**Na**: E1 tot E4, M2 (tickets, bronnen, families, doelen), M3 (personage).
**Speelbaar**: perron 2 van Torenstation, Het Gat, A1, de klussen tot Inbreker in Werfstad, politie tot twee sterren, telefoon
en kaart, proefrit en kijkmodus, proefweek en afloop.

| Pakket | Wat (05) | Eigenaar van | Na |
|---|---|---|---|
| M6-01 | Stadstabellen op de server (gat G3): wijken, respect, crew, schuilplaatsen, proefrit, Kroonreputatie, verhaalmissies met XP via ticket | `server/routes/stad.js`, migraties 070-074, `tests/server/stad.test.js` | M2 |
| M6-02 | `/stad`: huls, opstartgegevens, poort (tier, proefrit, proefweek in `lid_periode`), `S.stad` | `public/stad2/stad.html`, `server/routes/stad-pagina.js`, `public/stad2/src/kern/opslag.js` (overgenomen van E1) | M6-01, E1 |
| M6-03 | HUD, meldingen, uitslagkaart, actieknop | `public/stad2/src/ui/{hud,melding,uitslag}.js`, `public/stad2/src/hud/koppeling.js` | E1 |
| M6-04 | Missie en motoren Gesprek, Ter plekke, Scherm | `public/stad2/src/spel/{missie,motoren,actie}.js` | M6-02 |
| M6-05 | Politie tot twee sterren, zicht, pad, prikkelbus | `public/stad2/src/spel/{politie,zicht,pad,prikkel}.js` | E3 |
| M6-06 | Eerste tien minuten, A1, Het Gat, Rooie Ron | `public/stad2/src/spel/start.js`, `public/stad2/src/data/verhaal/A1.js` | M6-04, M6-05 |
| M6-07 | Bouwdoos interieurs en de maten | `public/stad2/src/binnen/interieur-bouw.js` (overgenomen van E7 of eerder), `bron/stad2/binnen/_bouwdoos.json` | E3 |
| M6-P | Pakketfamilie, één per plek in Werfstad (interieur of hal) | `bron/stad2/binnen/<id>.json`, `public/stad2/src/data/plekken/<id>.js` | M6-07 |
| M6-K | Pakketfamilie, één per klus die in Werfstad speelt (motor, plek, varianten) | `public/stad2/src/data/klussen/<id>.js`, `tests/speel/stad/klus-<id>.test.js` | M6-04 |
| M6-08 | Kaartinhoud Werfstad: wijken, kernen op de norm, werven, spoordijk, namen uit FEITEN §7 | `bron/stad2/kaart/utr.json`, `public/stad2/src/data/kernen.js` | E2 |
| M6-09 | Telefoon, grote kaart, panelen | `public/stad2/src/ui/{telefoon,kaart,paneel}.js` | M6-03 |
| M6-10 | Ritme: dagdoelen als stadsvariant, gerucht van de dag | `public/stad2/src/spel/ritme.js` | M2-06 |
| M6-11 | Hoofdpersonages van Werfstad | `public/stad2/src/data/bewoners/utr-*.js`, `public/stad2/src/spel/mensen.js` | E3 |
| M6-12 | Proefrit, kijkmodus, proefweek, afloop | `public/stad2/src/spel/lid.js`, `public/klik/src/paginas/stad-kijk.js` | M6-02 |
| M6-V | Pakketfamilie lijn A, één per missie | `public/stad2/src/data/verhaal/A<n>.js` | M6-06 |

**Eis en test** (05 test 1 tot 13 voor dit deel): elke klus van Werfstad speelt alle vijf uitkomsten op telefoon en desktop;
`KLUS_STAD` heeft voor deze klussen de ids van 01; buit per energiepunt binnen 5% van het klikspel; nieuwe speler bereikt zonder
hulp binnen 10 minuten het einde van A1 en de eerste klus; tijdens een schermvullende minigame beweegt niets; elke deur leidt naar
een interieur of een hal of zegt waarom hij dicht is; een gratis account komt alleen met een open proefrit binnen, alleen in
Tunnelbuurt en Stationskwartier; geen tekst met "beta", echte plaatsnamen of gedachtestreepjes.

### M7 · Pixelstad compleet

**Doel**: alle drie de stadsdelen, High roller volledig, politie tot vijf sterren.
**Na**: M6, E5 tot E7.
**Speelbaar**: de hele stad uit 05 v2 met alle 60 klussen, 32 verhaalmissies, 12 Kroonklussen, 58 en 68 plekken, 49 bewoners en
42 buren, wijkbazen, gebeurtenissen, verzamelingen, voertuigen en straatraces; het casino in Casino Royaal en De Gouden Draak.

| Pakket | Wat (05) | Eigenaar van | Na |
|---|---|---|---|
| M7-01 | Kaartinhoud Maasoever | `bron/stad2/kaart/rdam.json` | E6 |
| M7-02 | Kaartinhoud Grachtenring (neemt het proefgebied van E2 over) | `bron/stad2/kaart/ams.json` | E6 |
| M7-03 | Verbindingen: Ring, bruggen, tunnels, spoor, pont, watertaxi | `bron/stad2/kaart/verbind.json`, `public/stad2/src/spel/{voertuig,snelreis}.js` | E6 |
| M7-04 | Motoren Rit, Overval, Sluipen, Schaduwen, Grote kraak | `public/stad2/src/spel/motoren-2.js` | M6-04 |
| M7-05 | Politie drie tot vijf sterren, heli, versperringen, aanhouding, Bajes, ziekenhuis | `public/stad2/src/spel/{aanhouding,bajes,ziekenhuis}.js`, `politie.js` (overgenomen van M6-05) | E7 |
| M7-06 | Bezit in de stad, schuilplaatsen, kavels | `public/stad2/src/spel/bezit.js` | M6-01 |
| M7-07 | Wijken, wijkbazen, wijkaanval | `public/stad2/src/spel/wijk.js` | M6-01 |
| M7-08 | High roller: crew met 2 plaatsen, heli, jacht, Kroon-contract | `public/stad2/src/spel/crew.js`, `public/stad2/src/data/kroon.js` | M7-04 |
| M7-09 | Gebeurtenissen (8), verzamelingen, 12 geheimen, straatraces (3) | `public/stad2/src/spel/{gebeurtenis,doen}.js`, `public/stad2/src/data/{geheimen,verzamel}.js` | M6-02 |
| M7-10 | Casino in de stad (D72) | `public/stad2/src/spel/casino-tafel.js` | M4, M7-02 |
| M7-P, M7-K, M7-V, M7-B | Pakketfamilies zoals in M6 voor de plekken, klussen, verhaalmissies (B, C, finale, D) en bewoners van Maasoever en Grachtenring, plus de 12 Kroonklussen, 10 HR-plekken en 6 achterkamers | zie M6 | M7-01 tot M7-04 |
| M7-11 | Eindronde stad: alle klussen op twee telefoons en een desktop, balans | `tests/speel/stad/eindronde.test.js` | alles in M7 |

**Eis en test**: 05 test 1 tot 14 voor de hele stad (VIP 58 open deuren en 10 dichte met uitleg, HR 68 plus 6; proefweek geeft
High roller en daarna gratis zonder verlies; `controleer.js` op de hele kaart; bewonersbudget in `meet.js`); 04 hoe-we-testen 1
tot 12 (toestellen laag, midden en hoog 20 minuten zonder crash; eerste beeld ≤ 4 s koud); drie mensen die de stad niet kennen
noemen per deel de juiste stad.

### M8 · Lanceringsronde

**Doel**: alles getest op echte toestellen, teksten hardop gelezen, jurist verwerkt, livegang op Railway.
**Speelbaar**: het volledige spel, op staging, zoals het live gaat.

| Pakket | Wat | Eigenaar van | Na |
|---|---|---|---|
| M8-01 | Opruimen: brug en sectie `oud` leeg, vlag `overgang` uit, strikte CSP op `/`, `/beheer`, `/game`, `/stad`; oude `server.js`, `db.js`, `admin.js` weg (verhaalbestanden blijven) | `public/klik/src/kern/brug.js`, `server.js`, `db.js`, `admin.js` | M7 |
| M8-02 | Toestellentest: iPhone XR, Galaxy A51 of Redmi Note 9, iPhone 12, Galaxy A52, iPhone 15, Pixel 8 (FEITEN §11.6) | `tests/prestatie/toestellen.md` met de metingen | M8-01 |
| M8-03 | Toegankelijkheid: toetsenbord, schermlezer, Groter, minder beweging, Ruime timing (03 test 5 tot 8) | `tests/speel/toegankelijk.test.js` | M8-01 |
| M8-04 | Casino-lanceringsrun `alles.js --groot`; Suikerbaron binnen 96,00 ± 0,1 | `scripts/casino-sim/uit-groot.txt` | M4 |
| M8-05 | Eindredactie: alle pagina's als platte tekst met echte waarden, één keer hardop met de opdrachtgever | `docs/revamp/eindredactie.md` | M5, M7 |
| M8-06 | Jurist: voorwaarden, privacy, knopteksten, herroepen, leeftijd verwerkt; juristkaders weg | `content/juridisch/*` | antwoorden jurist |
| M8-07 | Staging op Railway (met akkoord): IP-kop meten, kopteksten, mail, betaal-webhook met testsleutel | `docs/revamp/staging.md` | akkoord opdrachtgever |
| M8-08 | Back-up en hersteloefening (§9 stap 9) | `scripts/herstel-test.sh`, `docs/revamp/herstel.md` met de tijd | M8-07 |
| M8-09 | `test:alles` twee keer groen op een schone checkout; quarantaine leeg | | alles |
| M8-10 | Livegang (§9) | | M8-01 tot M8-09 |

**Eis en test**: alle eisen van M0 tot M7 nog groen; `npm run test:alles` twee keer groen; geen pagina vraagt iets onder
`/js/` of `/css/` behalve `/verhaal`; verhaal-controlesom ongewijzigd; herstel binnen 30 minuten geoefend; eindredactie
afgetekend door de opdrachtgever.

---

## 6. Afhankelijkheden in één oogopslag

```
M0 ──► M1 ──► M2 ──► M3 ─┐
        │      │        ├──► M6 ──► M7 ──► M8
        │      └──► M4 ─┤
        └──────► M5 ────┘
E1 ► E2 ► E3 ► E4 ──────► M6 ;  E5 ► E6 ► E7 ──► M7 ;  E8 ──► M8
```

M4 en M5 kunnen naast M3 lopen zodra M2 de server en de schil heeft. De engine loopt vanaf week 1 naast alles.

---

## 7. Wat niet bij de lancering zit

Dit is inhoud voor na de lancering, geen onaf onderdeel; bij de lancering staat er niets half, geen "binnenkort" en geen dichte
deur zonder interieur (besluit A):
- Pixelstad update 1 (05 §13.2): rijdend onderscheppen, 12 nieuwe geheimen, 6 gebeurtenissen, Kroonreputatie, maandkraak en
  Kroonnacht, jachtfeest, 3 straatraces, tram en motor voor VIP, hond, rangeerterrein, Nachtmarkt, Boetiek, Havenloods 7,
  Atelier Lupo, seizoen in de stad. Later (05 §13.3): huurmoord met dagschema's, eigen reis-sets, stadsevenementen, Overkant-west,
  metro, seizoen 2 van het verhaal.
- Kleding eerste update (06 §10): 10 kapsels, 28 stukken, haarverf; later het driekwart-aanzicht.
- Techniek later (02 §11): bronkaart, kalibratiescherm, naspelen op de server, `/api/meet` (binnen 2 weken na de lancering),
  wekelijkse beheerronde met eigen scherm, beheer van markt en nieuws, archief van weekranglijsten, betalen fase 2 (abonnement met
  incasso), tweede factor voor spelers.

---

## 8. Werkwijze per pakket

1. Lees FEITEN, het ontwerp van je vakgebied en je regel in dit plan.
2. Maak eerst de test die de eis uit je regel controleert; zie hem falen.
3. Bouw alleen in je eigen bestanden.
4. `npm test` groen, ook de verhaal-rooktest; kleine commits met je pakketnummer.
5. Klaar: zet in je laatste commitbericht welke eis je haalde en met welke test. Botst iets met een ander ontwerp of met
   FEITEN, schrijf het op voor de integrator in plaats van het zelf te kiezen.

---

## 9. Livegang op Railway

Alles hieronder gebeurt pas met uitdrukkelijk akkoord van de opdrachtgever. Stappen met (E) doet de opdrachtgever zelf of iemand
die hij daarvoor aanwijst, omdat ze zijn Railway-account, zijn geld of de live site raken.

**Vooraf**
1. (E) Akkoord op de datum, de prijzen en de juridische teksten; de jurist heeft gekeken.
2. `werk/revamp` samenvoegen naar `main` met een tag `v3.0.0`; `npm run test:alles` op die tag groen.
3. (E) **Back-up van de oude database**: handmatige back-up in Railway plus `mysqldump --single-transaction` van de oude database;
   herstel van die dump één keer lokaal geprobeerd. De dump versleuteld bewaren buiten de repo, 90 dagen, daarna weg.
4. (E) **Nieuwe database**: een nieuwe MySQL-service 8.4 LTS met vaste versie en point-in-time-herstel aan; de oude service niet
   wissen (dat wist ook zijn back-ups), na 90 dagen verwijderen. Een kleine bucket voor de nachtelijke dump en een cron-dienst
   om 04:17 (`mysqldump --single-transaction --routines --events --hex-blob | gzip`, 30 dagen bewaard).

**Variabelen** (in Railway, nooit in de repo)

| Variabele | Waarde |
|---|---|
| `MYSQL_URL` | de URL van de nieuwe service |
| `NODE_ENV` | `production` |
| `SITE_URL` | het eigen domein (bijvoorbeeld `https://…`), andere hosts sturen door |
| `OW_GEHEIM`, `OW_SLEUTEL`, `OW_CASINO_SLEUTEL` | elk 32 willekeurige bytes; de server start niet als er één ontbreekt of te kort is |
| `IP_HEADER` | `x-real-ip` (na de meting op staging) |
| `OW_BETAAL` | `uit` (fase 0) of `mollie` met de live sleutel en de webhook `https://<domein>/api/betaal/webhook/mollie`; nooit `nep` |
| `MAIL_*` | gegevens van de mailprovider; SPF, DKIM en DMARC van het domein staan goed |
| `MARKT_TIK_S` | `60` |
| `RAILWAY_DEPLOYMENT_DRAINING_SECONDS` | `10` |
| `OW_ONDERHOUD` | `1` tijdens de overstap, daarna `0` |
| weg | `JWT_SECRET`, `ADMIN_USERS`, `OW_TEST`, `OW_DEV` |

**Deploy**
5. `railway.json`: build met `npm ci` en `npm run build` (de stadbundel met esbuild), `preDeployCommand`
   `node server/db/migreer.js`, `startCommand` `node --max-old-space-size=256 server/index.js`, `healthcheckPath` `/api/gezond`.
   `Procfile` gelijk.
6. (E) **De start-opdracht terugzetten**: sinds 5 december houdt de dienst het spel offline. Haal in de instellingen van de dienst
   een eigen start-opdracht of offlinestand weg, zodat `railway.json` weer geldt, en controleer dat de laatste deploy de nieuwe
   start-opdracht toont.
7. **Migraties**: de pre-deploy-stap maakt alle tabellen leeg aan; mislukt hij, dan gaat de deploy niet door. Daarna
   `railway run node server/db/migreer.js --status`: alle migraties gedraaid, controlesommen gelijk; `/api/gezond` 200.
8. (E) **Beheeraccount**: `railway run node scripts/maak-beheerder.js <naam>`, TOTP koppelen in een authenticator-app,
   inloggen op `/beheer` met wachtwoord en code; de herstelcodes van TOTP veilig bewaren.
9. **Hersteloefening** (vóór het openzetten, als dat in M8-08 nog niet op deze service gebeurde): point-in-time-herstel naar een
   nieuwe service, `migreer --status`, steekproef van tien rijen, tijd noteren (doel binnen 30 minuten), tijdelijke service weg.
10. `OW_ONDERHOUD=0`; nieuwsbericht "Onderwereld is terug" staat klaar en gaat live.

**Rooktest na livegang** (E, of met zijn uitdrukkelijke toestemming door de bouwers, met een eigen testaccount dat daarna wordt
verwijderd)
11. `/api/gezond` 200; kopteksten en CSP op `/`, `/game`, `/stad`, `/beheer`, `/verhaal` zoals bedoeld.
12. Registreren met vier velden, herstelcode bewaren, "Wie ben jij?", eerste klus, uitslag geboekt.
13. `/verhaal/start` → De Bezorger laadt, hoofdstuk 1 start, stand blijft na herladen.
14. Beurs: koersen veranderen elke minuut; twee toestellen zien dezelfde koers.
15. Casino: met een account onder de 18 niet zichtbaar; met 18+ één ronde roulette, saldo klopt.
16. Lidmaatschap: fase 0 toont de menukaart en "Mail me als het kan"; beheer kent een testlidmaatschap toe en `/stad` opent; of
    in fase 1 één echte betaling van één maand die daarna wordt herroepen (bedrag naar rato terug).
17. Mail: wachtwoord-vergeten-mail komt aan.
18. De volgende ochtend: nachtelijke dump staat in de bucket, nachttaken (rente, belasting) gedraaid, geen fouten in `fout_log`,
    externe uptimecontrole groen.

**Na een week**: signalen en `fout_log` nalopen, eerste balansrapport uit de echte cijfers naast de simulatie, `/api/meet` aanzetten
voor 5% van de spelers (met de regel in de privacytekst).
