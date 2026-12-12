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

**Openingsbeeld en sfeerbeelden (aansluiting op M5-04, public/site/beeld/LEESMIJ.md)**
- De banner heeft altijd `<div class="banner__beeld">`; de server vult hem per pagina (`bannerBeeld` in server/routes/site.js):
  start: de vijf lagen als `<img class="laag laag--1…5" src="start-lagen.svg?v=…#lucht|verte|grachten|brug|regen">`
  (één verzoek, lagen 1 tot 4 met fetchpriority high, ze schuiven bij scrollen 0,04 tot 0,2 × de scroll, de regen staat stil);
  een tab: `tab-<tab>.svg` als `<img fetchpriority="high">`, object-position 62% 50%; contact: `tab-hulp.svg`;
  de overige pagina’s uit de voet: de eenvoudige `nachtstad.svg`, inline (mag weg zodra er een `tab-voet.svg` of iets anders is).
- Op 390 px staat het beeld 304 px hoog bovenaan de banner en loopt het onderste deel onder de kop en de tekst uit in `--bg`.
  Op 1440 vult het de banner (start 640 px, tab 500 px, lidmaatschap en hulp 340 px) met links een donker verloop onder de tekst.
- Vraag aan M5-04: de personages vooraan op de kade (y 1060 tot 1200) komen van de bouwer van persoon.js; zet hier de
  bestandsnaam, dan leg ik ze als zesde laag in dezelfde banner.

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

**Stand 11 december, M5-T/M5-08 (af)**: /spel, /klussen, /families, /verhaalmodus, /lidmaatschap, /hulp, /pixelstad en de
start in de nieuwe stijl; /contact (tekst), /spelregels, /privacy, /voorwaarden, /cookies, /toegankelijkheid, /nieuws en
/nieuws/<slug> uit de voet. Tests in tests/speel/site/ (start, spel, klussen, families, verhaalmodus, lidmaatschap, hulp,
pixelstad, voet) groen op een eigen server. Open voor anderen: /account (M5-03), de uitzonderingen voor twee drieslagen in
gedeeld/teksten/regels.js en de klusnaam met "cash" in misdaden.js (zie het eindantwoord), het css-budget hierboven.

## 11 december · M5-06 betalen: routes voor de lidmaatschapspagina, afrekenen en /account
- `GET /api/betaal` → `{aan, fase, plannen:[{id, tier, soort, maanden, prijs_cent}], kan:{ok, code, tekst}, abonnement, herroepbaar:[…]}`.
  Met `aan: false` (fase 0, de standaard) toon je geen koopknop.
- `POST /api/betaal/koop {plan, direct: true}` → `{betaling, url}`; stuur de speler naar `url`. Weigeringen als `{fout, code}`:
  `betalen_uit`, `te_jong`, `geen_email`, `direct`, `plan`, `al_abonnement`.
- Terug van de provider: `/lidmaatschap/betaald?betaling=<id>` (pagina van de site-groep, graag maken) leest
  `GET /api/betaal/status/<id>` → `{status: open|betaald|mislukt|verlopen|geannuleerd, tier, tot}` en ververst zolang `open`.
- `/account` (M5-03): `POST /api/betaal/opzeggen`, `POST /api/betaal/doorgaan` (opzegging terugdraaien),
  `GET /api/betaal/herroep/<id>` (bedrag vooraf) en `POST /api/betaal/herroepen {betaling}`.

## 11 december · M5-07 contact, melden, beheer van meldingen en betalen op de site: plan en afspraken
- Eigen bestanden: `server/routes/contact.js`, `public/site/v-contact.js`, `public/site/v-betaald.js`, `public/beheer/meldingen.js`,
  `tests/server/contact.test.js`, `tests/speel/site/contact.test.js`; in `public/site/v-account.js` alleen het blok lidmaatschap;
  in `public/site/site.css` één blok onderaan ("M5-07"), alleen tokens en de bouwstenen van toegang (veld, melding, kader).
- Pagina’s per verzoek, in het site-sjabloon via `ctx.site.losPagina` (dus met site-toegang.css). contact.js laadt vóór site.js
  en beantwoordt zelf `GET /contact` (formulier met kaart, ingelogd met je gemaskeerde adres); de statische /contact uit de
  routetabel blijft voor site-check. Verzoek aan M5-02: in `VOET` voor contact `view: 'contact'` (v-contact.js geeft ook de
  statische versie), en `losPagina` met `tab` en `robots` als optie; tot dan zet contact.js `data-tab="hulp"` zelf.
- Routes: `GET/POST /contact` en `POST /api/contact`; `GET/POST /melden?soort=speler|naam|bug&over=<straatnaam>&plek=<plek>` en
  `POST /api/melden`; `GET /lidmaatschap/betaald?betaling=<id>`; `GET/POST /account/lidmaatschap/{opzeggen,doorgaan,herroepen}`
  (zonder script dezelfde logica als `POST /api/betaal/{opzeggen,doorgaan,herroepen}`). Melden vanaf elke plek met één link:
  `require('server/routes/contact').meldAdres({soort, over, plek})` of zelf `/melden?soort=…`.
- Beheer: tab Meldingen (`public/beheer/meldingen.js`) op `GET /api/beheer/meldingen`, `GET /api/beheer/meldingen/:bron/:id`,
  `POST /api/beheer/meldingen/afhandelen {bron, id, status, besluit?, reden}`; alles in `beheer_log`.

## 11 december, ronde 2 (site, teammanager)
- Start: zes brede banden (sfeerbeeld `tab-<tab>.svg` van M5-04, kop, zin, echt scherm) in plaats van tegels; cijfers in het
  openingsbeeld; "Zo ziet het eruit" met drie schermen (Start, minigame zakkenrollen, stad); drie silhouetten vooraan
  (`public/site/beeld/silhouetten.svg`, tot persoon-3 er is: zet dan hier de bestandsnaam, dan komen de personages ervoor in de plaats).
- `/casino`: overzicht met alle spellen uit `gedeeld/casino/casino-data.js` (v-casino.js). De pagina’s `/casino/<spel>` zijn nog niet gebouwd.
- **M5-03**: jullie css staat nu in `public/site/site-toegang.css` en laadt alleen op toegang en account (via `losPagina`,
  plekhouder `{{EXTRA_CSS}}` in het sjabloon). Zet nieuwe stijlen daar, niet in site.css. site.css plus kritieke css: 50,1 KB.
- **M5-04**: alles in `public/site/beeld/` staat bij het opstarten in het geheugen; SVG gaat verpakt de deur uit (brotli of
  gzip), met `?v=<hash>` een jaar immutable. Een nieuw bestand is er na een herstart van de server.
- 11 dec, M3-08: `gedeeld/site/feiten.js` heeft nog `aantal_kleding: 184`; de lancering is nu 183 stukken (FEITEN §9).

## 12 december · M5-09, M5-10 en /casino/<spel>: plan (bouwer vindbaarheid en budget)
- Eigen bestanden: `server/lib/seo.js` (kop per pagina: titel, beschrijving, canonical, Open Graph, Twitter-kaart, JSON-LD,
  hreflang nl; `/sitemap.xml`, `/robots.txt`, `/site/beeld/og/*.jpg`, 404- en 410-pagina’s), `public/site/v-casino-spel.js`
  (de twaalf pagina’s `/casino/<spel>`), `tests/server/seo.test.js`, `tests/prestatie/site-*.test.js`.
- Haakjes in `server/routes/site.js` en het sjabloon: één plekhouder `{{SEO}}` in `<head>` die seo.js vult; de casinospellen als
  regels in de routetabel. Ik meld de precieze regels hieronder bij afronding.
- Besluit eigenaar 12 dec (STIJL.md onderaan): ik haal ook de pixelstad van de site (tab, band, schermbeeld, /pixelstad → 301 naar
  /spel, zinnen die de stad als nu beschikbaar verkopen). In de menukaart en tabel alleen één regel dat de stad later opent voor leden.
- Vraag aan de groepseigenaar: het ontwerp (08 §6.3) zegt geen FAQPage; de opdracht vraagt hem voor de hulpvragen. Ik zet hem op /hulp
  achter één schakelaar in seo.js (`FAQ_AAN`), zodat hij met één regel weg kan.
- **Stand 12 december, M5-07**: af en groen op eigen servers: tests/server/contact.test.js 8/8, tests/speel/site/contact.test.js 3/3.
  Beelden: site-{contact,betaald,account-lid}-390.png. Mijn blok in site.css is ±3,6 KB (site.css + kern nu ±48 KB; het budget
  van 50 KB blijft krap). Nodig van anderen: M5-02 `view: 'contact'` in VOET en `tab`/`robots` in losPagina; M5-03 in
  `accountData` het lopende abonnement (`lid.abonnement`), zodat /account zelf "Opgezegd" en Toch doorgaan kan tonen (nu staat
  dat op /account/lidmaatschap/opzeggen); M5-05 een mailsjabloon `contact` en het hulpadres (open punt).

## 12 december · M5-09, M5-10, /casino/<spel> en de Pixelstad van de site: stand (af)
- **Vindbaarheid** (`server/lib/seo.js`): per pagina og:image van de tab (`/site/beeld/og/og-<tab>.jpg?v=…`, seo.js serveert de map
  og/), maat, soort en alt, Twitter-kaart, hreflang nl en x-default, og:type `article` voor nieuws; JSON-LD WebSite en VideoGame
  (drie Offer uit LID) op /, BreadcrumbList op elke andere pagina, FAQPage op /hulp achter `FAQ_AAN` (ontwerp 08 §6.3 zegt nee:
  graag een besluit); `/sitemap.xml` uit de routetabel, `/robots.txt` (buiten productie `Disallow: /`; in productie game, stad,
  verhaal, beheer, api en account dicht, /verhaalmodus open); 404 en 410 in de stijl van de site (410 voor dubbel-of-niks,
  kluiskraker, three-card-poker; 301 voor /casino/mines en /casino/texas-holdem). API-404 blijft JSON.
- **Haakjes**: sjabloon `og:type` → `{{OG_TYPE}}` en `{{SEO}}` na twitter:card. site.js: `require('../lib/seo')`, routetabel `CASINO`
  (in ALLE), twee regels in OUD, `TIJDELIJK` (/pixelstad 302 → /spel), `SEO`/`OG_TYPE` in vast, vulPagina en losPagina,
  `SEO.routes(...)`, `h.tabNaam(naam)`; `losPagina` kent nu `tab`, `robots` en `css: false`; contact in VOET met `view: 'contact'`.
- **/casino/<spel>** (`public/site/v-casino-spel.js`, teksten `gedeeld/site/teksten/06b-casino-spellen.js`): twaalf pagina’s met
  cover uit covers.js (data-adres), percentages en uitbetaaltabellen uit casino-data.js, balk spelgeld en 18+, knop naar
  `/game/casino/<id>`. /casino linkt elke tegel en het rad.
- **Pixelstad eraf**: tab, band, stadsbeeld (nu `beeld/casino-roulette.webp`), v-pixelstad.js weg, zinnen in 00, 01, 02, 05, 07,
  08, 13, 18 en hulp-data; menukaart en tabel één regel “De Pixelstad, opent later” (data-lid met alle stadsrijen van LID).
  04-pixelstad.js staat er nog (niet gerenderd).
- **css**: site.css + kern 49,2 KB (was 53,4): dubbele menukaartregels samengevoegd, pixelstadregels weg, het M5-07-blok verhuisd
  naar `site-toegang.css` (alleen die pagina’s gebruiken het). Schermbeelden voor en na: pixelgelijk (op lui geladen beelden na).
- **Open, voor de eigenaar van v-start.js**: de startpagina haalt soms 14 tot 17 verzoeken vóór het load-event (de lui geladen
  band- en telefoonbeelden starten in de helft van de keren vóór load); tests/speel/site/raamwerk.test.js test 4 wisselt
  daardoor. Bestond al met zes banden. Voorstel: minder beelden binnen ±3000 px van de vouw, of pas na load.
- **M5-03/M5-07**: `accountData` geeft `lid.abonnement {status, einde}`; v-account.js moet het nog tonen. Meldknop per speler in
  jij-ranglijst.js en jij-familie.js (`/melden?soort=speler&over=…`), niet in de browser getest.

## 12 december, avond · A2-8 site: schermbeelden, rondgang als bezoeker, tekst en vindbaarheid (af)
- **Schermbeelden**: `node scripts/site-beelden.js` maakt ze opnieuw (eigen server en tijdelijke database, gevulde stad, speler
  "Dex Moreno" op rang Gangster, lid van Het Grote Huis). Uit: `spel-start`, `spel-klus`, `spel-bajes`, `spel-familie`, `mg-grab`,
  `mg-talk`, `casino-roulette` als `<naam>.webp` (360 × 779) en `<naam>-2x.webp` (720 × 1558). Groepseigenaar: draai het aan het
  eind van de ronde opnieuw (`--poort` als 3380 bezet is) en herstart de server. Weg: `stad-*.webp`, `mg-sneak.webp`,
  `tab-pixelstad.svg`, `og/og-pixelstad.jpg`; `scripts/beeld/maak.js` maakt die twee laatste niet meer.
- **Telefoonkader** (`V.telefoon` in v-tab.js): srcset 1x/2x met sizes per kader; zonder onderschrift een alt (opt.alt). Beelden
  onder de vouw (telefoons en bandbeelden) gaan via `V.lui`: `data-src`, site.js zet src na het load-event als ze binnen 800 px
  komen, zonder script een `<noscript>`-beeld. De start haalt nu altijd 6 verzoeken tot load (was 6 tot 17; raamwerk test 4 wisselt
  niet meer).
- **Kop ingelogd**: de straatnaam uit /api/ik (niet de gebruikersnaam), lang met beletselteken; Verder spelen blijft in beeld op 390.
- **Tekst**: er is geen dagelijkse "grote klus" voor families in het spel en geen gesprek met drie vragen; 07-families, 02-spel en
  hulp-data zeggen nu wat het spel doet (eer, kas, stoelen, duel vanaf {rang_stoel}). Nieuwe feiten: `rang_stoel`,
  `familie_afdracht`, `familie_kas_top`. /contact belooft niet meer "bellen kan ook" (geen nummer). /klussen toont het gesprek
  (bedelen) met een eigen onderschrift. `clipKnop` weg (geen trailer op de site).
- **Voor de casinogroep**: op /game/casino/roulette (390) schuift het kleine wiel links over de kop "Roulette" heen.
- **Voor de klikspel-schermen**: Mo's opdrachten in de doelstrook worden pas bijgewerkt na een wijziging van T; een speler wiens
  klussen buiten deze browser gebeurden, ziet "Doe je eerste klus" tot hij iets doet (het script vraagt /api/eerste-dag zelf).
