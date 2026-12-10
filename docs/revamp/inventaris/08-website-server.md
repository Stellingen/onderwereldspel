# 08 · Website rond het spel en de server

Inventaris van 10 december 2026, lokaal bekeken op `http://127.0.0.1:3100` (branch `werk/revamp`, geen code veranderd).
Bewijs staat als `bestand:regel`. Schermen: `/tmp/claude-0/lp-shots/` (pc-home, pc-lidmaatschap, pc-404 enz.).
Getest met één lokaal testaccount (`inv08_…`); de opslag daarvan is na de test teruggezet naar Rookie met €250.

Kort oordeel: de voorpagina is technisch netjes (door de server gerenderd, getallen uit de code, toegankelijk), maar het is
één lange scrollpagina met elf secties. De onderpagina's zijn lege hulzen die pas in de browser gevuld worden. Wettelijke
pagina's, een contactpagina en hulp ontbreken helemaal. Aan de serverkant is de spelstand volledig in handen van de browser,
de code `vip` geeft gratis VIP en de rem op inlogpogingen is te omzeilen. Dat moet allemaal vóór de lancering anders.

---

## 1. Pagina's, routes, rendering, SEO en prestaties

### 1.1 Routes

| Adres | Status | Wat erop staat | Hoe gerenderd |
|---|---|---|---|
| `/` | 200, index | Voorpagina: 11 secties (zie 2.1) | Server: `LPV.page(N)` één keer bij opstart (`server.js:337-338`), gedrag in `lp-home.js` |
| `/start` | 200, noindex | Voorpagina + registratievenster open | Zelfde HTML, `data-open="register"` (`server.js:379`) |
| `/?login=1`, `?register=1`, `?verlopen=1`, `?banned=1` | 200 | Voorpagina + inlogvenster of melding | `lp-home.js:250-255` |
| `/lidmaatschap` | 200, index | Drie plannen, Pixelstad-blok, tabel met 40 voordelen, 5 vragen | Server: `LPV.lidPage(N)` (`server.js:340-341`) |
| `/misdaden` | 200, index | 72 klussen, filter op rang, spreidingsdiagram | **Alleen in de browser** (`landing.js:173-187`); server stuurt een lege huls van ±2 KB |
| `/rangen` | 200 | 20 rangen als "muur", per rang wat er opengaat | Browser (`landing.js:530-545`) |
| `/families`, `/families/<id>` (12) | 200 | Families, ladder, grote klus, machtsstrijd | Browser (`landing.js:493-525`) |
| `/training` | 200 | 12 trainingen met schuif, 9 manieren om te ontspannen | Browser (`landing.js:568-580`) |
| `/casino`, `/casino/<slug>` (11) | 200 | Overzicht, regels, uitbetaaltabellen, demo's | Browser (`landing.js:243-354`) |
| `/casino/zoete-buit` | 301 → `/casino/suikerbaron` | | `server.js:412` |
| `/game`, `/stad`, `/verhaal`, `/admin` | 200, noindex | Spel, Pixelstad, verhaal, beheer | Sjabloon + merknaam (`server.js:391-397`) |
| `/index.html`, `/index` | 301 → `/` | | `server.js:390` |
| alles anders | 404, noindex | "Doodlopende steeg. Hier is niks." | Huls van index.html; tekst in `landing.js:140-142` |
| `/contact`, `/privacy`, `/voorwaarden`, `/hulp` | **404** | bestaan niet | |
| `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest` | 200 | | `server.js:398-407` |

De server leest bij opstart `data.js`, `covers.js`, `jb-core.js`, `lid-data.js` en `lp-views.js` in een `vm`-context om
titels, de sitemap en de voorpagina te maken (`server.js:320-335`). Mislukt dat, dan valt hij terug op verzonnen getallen
(`crimes: 60, ranks: 12`, `server.js:334`) die niet kloppen met het spel (72 klussen, 20 rangen).

Sjabloon: `public/index.html` met `{{TITLE}}`, `{{DESC}}`, `{{CANONICAL}}`, `{{ROBOTS}}`, `{{APP_HTML}}` enz., één keer
vervangen in `page()` (`server.js:346-364`). Kop en voet zijn vaste HTML (`index.html:44-74`).

### 1.2 SEO

- **Titels en beschrijvingen** per route in `ROUTE_META` (`server.js:368-376`), plus per casinospel en familie
  (`server.js:381-384`). Goed: uniek, Nederlands, met getallen uit de code.
- **Onderpagina's zonder inhoud in de HTML.** `/misdaden` levert 2 KB gzip, alleen kop, voet en `<noscript>`. Google rendert
  wel JavaScript, maar andere zoekmachines en deelvoorbeelden zien niets. Bij de herbouw alles door de server laten renderen,
  zoals nu al bij `/` en `/lidmaatschap`.
- **Client overschrijft de goede beschrijving met een foute.** Server: "12 plekken om te trainen" (`server.js:374`, via
  `GD.trainings`); browser: "Negen plekken om te trainen en negen manieren om bij te komen" (`landing.js:569`). Er zijn 12
  trainingen. Ook casino: de browser zet een beschrijving met 9 spelnamen (`landing.js:244`), Suikerbaron en Gouden Draak
  ontbreken.
- **Canonical en og:url** kloppen (`index.html:18-24`). Eén `og.jpg` voor alle pagina's (`index.html:25`), alt-tekst noemt
  "Berlagebrug" en "villa" vast (`index.html:28`).
- **JSON-LD** alleen op `/`: `VideoGame` met prijs 0 en `contentRating: '16+'` (`server.js:387-389`). Geen `Organization`,
  geen `FAQPage` (de vragen staan er wel), geen `BreadcrumbList` voor de onderpagina's. Na invoering van betaalde leden
  klopt `offers.price: 0` alleen nog voor het gratis deel.
- **robots.txt** sluit `/api/`, `/admin`, `/game`, `/stad`, `/verhaal` uit (`server.js:403`). Prima. `/start` is noindex.
- **sitemap.xml**: 30 adressen, zonder `lastmod` (`server.js:404-407`). Komen er contact-, hulp- en wettelijke pagina's bij,
  dan die toevoegen.
- **Domein**: `mob.lunxa.com` staat vast in `brand.json:6` en als terugval in `server.js:314`. Te overschrijven met `SITE_URL`.
- Geen `hreflang` nodig (alleen Nederlands), `lang="nl"` staat goed.

### 1.3 Prestaties (gemeten met Playwright, lokaal, na scrollen)

| Pagina | Verzoeken | Totaal (onverpakt) | Grootste posten |
|---|---|---|---|
| `/` (pc en telefoon gelijk) | 33 | 536 KB | HTML 83 KB (18 KB gzip), `lp.css` 40 KB, 22 beelden 273 KB, 5 fonts 98 KB |
| `/misdaden` | 15 | 392 KB | `data.js` 83 KB, `landing.js` 73 KB, `landing.css` 54 KB, `covers.js` 30 KB |
| `/lidmaatschap` | 12 | 258 KB | HTML 56 KB (de hele tabel) |
| `/game` | 64 | 1.413 KB vóór de scripts | `style.css` 358 KB, 29 stylesheets 894 KB |

- **Fonts**: zelf gehost (`public/fonts`, 120 KB, woff2), twee preloads (`index.html:36-37`). Goed. Maar `game.html:18-19`,
  `stad.html:20-21`, `verhaal.html:20-21` en `admin.html:10-11` laden nog Google Fonts. Dat werkt lokaal niet (geblokkeerd)
  en is een AVG-risico: het IP-adres van de speler gaat zonder toestemming naar Google (zie de Duitse uitspraak van 2022).
- **Beelden**: SVG's van woningen zijn groot (woning-brug 37 KB, penthouse 35 KB, gracht 31 KB). Alles in `img/lp` is
  320 KB. `prev.png` (428 KB) staat in `public/` maar wordt nergens op de site gebruikt.
- **Clips**: vier minigames in AV1 én H.264, 38 tot 177 KB per stuk, samen 816 KB (`public/media/lp`). Laden pas vlak
  voor ze in beeld komen, met `preload="none"` en poster (`lp-views.js:247-249`, `lp-home.js:137-163`). Netjes. Bij
  Save-Data of 2G spelen ze niet vanzelf (`lp-home.js:128`).
- **Spel zelf**: `game.html` laadt 72 losse scripts (1,95 MB onverpakt) **na elkaar**: elk script wacht op het vorige
  (`game.html:89`, `await new Promise(... s.onload=res ...)`). Op een trage telefoon is dat een waterval van 72 rondes.
  `stad.html` 39 en `verhaal.html` 49 scripts (gemeten uit de bestanden). 27 losse stylesheets in `game.html:20-45`, samen
  1,15 MB onverpakt.
- **Caching**: bestanden met `?v=` krijgen een jaar `immutable`, de rest `max-age=0` met ETag, HTML `no-cache`, API
  `no-store` (`server.js:16`, `server.js:421-422`). De voorpagina zet `?v=1` vast in beeld-URL's (`lp-views.js:70`) in
  plaats van de app-versie; een nieuw beeld onder dezelfde naam blijft dan een jaar in de cache staan.
- **gzip** via `compression` (`server.js:13`). Geen brotli, geen voorgecomprimeerde bestanden.

---

## 2. Teksten op de site, nagelopen als eindredacteur

Algemeen: de teksten zijn verzorgd, foutloos gespeld en meestal concreet. Wat opvalt:

- **Vaste formule "Korte zin. *Tweede korte zin.*"** in bijna elke kop: "Van een op de drie. Naar bijna altijd.",
  "Zelfde stad. Nu loop je er zelf doorheen.", "20 rangen. Eén weg naar boven.", "Kies je familie. Klim in de hiërarchie.",
  "Gratis. Of net iets meer.", "40 voordelen. Echte getallen.", "Tien spellen. Eén huis.", "72 klussen. Kies je risico.",
  "De stad wacht niet.". Eén keer is stijl, tien keer is een sjabloon en leest als AI-tekst.
- **Drieslagen en opsommingen met komma's**: "grijpen, sluipen, een slot of een kluis kraken" (`lp-views.js:163`),
  "Lopen, rennen of rijden" (`:283`), "Wissel van baan, spring en buk" (`:240`), "meer kans, meer buit, kortere
  wachttijden en hogere limieten" (`pages/lid.js:49`). Niet fout, wel te vaak.
- **Herhaling**: "Betalen kan nog niet" staat op `/lidmaatschap` zes keer (`lp-views.js:301, 452, 463, 464, 472, 474, 480`),
  plus de melding. "Het klikspel is gratis en blijft gratis" staat op de voorpagina vier keer. "Alleen spelgeld" in
  hero, footer, sticky knop, menu, registratievenster, slot-CTA en casinoblok.
- **Gedachtestreepjes**: in spelerteksten geen "—" gevonden. Wel het streepje "—" als lege waarde in tabellen
  (`lp-views.js:190`, `landing.js:171`), dat mag. In servermeldingen staat een en-streep "3–20" (`server.js:51`); schrijf
  "3 tot 20" zoals in `lp-auth.js:41`.
- **Engels waar Nederlands kan**: "Grinden loont", "pay-to-win", "side bets", "cashback", "free spins", "RTP", "High
  roller-tafel", "skins", "tumbelt" (`landing.js:260`). In casinoteksten zijn sommige vakwoorden gangbaar, maar "grinden",
  "tumbelt" en "pay-to-win" kunnen Nederlands ("oefenen loont", "vallen door", "betalen om te winnen").
- **Ironische knipogen die schuren**: "En je zwarte geld was je er wit mee, inclusief btw." (`lp-views.js:350`) en
  "En voor je zwarte geld: het casino." (`:363`). Grappig voor volwassenen, maar het koppelt witwassen en gokken in één
  adem op een 16+-site. Herformuleren.

### 2.1 Voorpagina (`lp-views.js:498-501`, volgorde hero → lus → grind → games → pixelstad → loopbaan → imperium → casino → lidTeaser → eerlijk → slot)

| Plek | Tekst nu | Opmerking | Voorstel |
|---|---|---|---|
| Hero kicker `:148` | "Iedereen begint onderaan." | Goed. | Houden. |
| Hero lede `:150` | "Je begint met €250 onder de Berlagebrug en klimt via de misdaad door 20 rangen naar de top." | "via de misdaad" stijf. | "Je begint met €250 onder de Berlagebrug. Met klussen klim je in 20 rangen naar de top." |
| Cijfers `:140` | "van de jonge honden tot de oudste van Europa" | Onduidelijk ("de oudste wat?"). | "van straatbende tot de oudste familie van Europa" |
| Lus `:165` | "De bajes is geen game over." | Engels. | "In de bajes is het nog niet voorbij." |
| Lus chip `:165` | "Vier fases" | Mag "Vier fasen" (beide goed; kies één vorm in de hele site, `lp-views.js:234` gebruikt "FASE"). | |
| Grind kop `:186` | "Van een op de drie. Naar bijna altijd." | Formule; "een op de drie" mist "keer". | "Eerst lukt een op de drie. Later bijna alles." |
| Grind `:182` | "Vingervlugheid helpt bij zakkenrollen, Ademhaling bij een kluis." | Hoofdletter midden in de zin. | "…, ademhaling bij een kluis." |
| Grind chips `:195` | "Nooit 100%: de straat blijft de straat" | Cliché. | "Nooit helemaal zeker" |
| Games kicker `:252` | "Geen dobbelsteen" | Klopt niet helemaal: de kans is "spel × dobbelsteen" (`lp-views.js:30`). | "Je speelt het zelf" |
| Games lede `:253` | "Wat er daarna gebeurt, hangt van jou af, niet van een percentage." | Zelfde: er zit wel een percentage onder. | Weglaten of "vooral van jou". |
| Games hint `:256` | "veeg →" | Pijl als tekst; prima op telefoon, op pc zinloos. | Alleen tonen op aanraakschermen. |
| Pixelstad `:288` | "72 bewoners met een eigen gezicht" | Vast getal, niet uit de code; risico dat het niet meer klopt na de nieuwe stad. | Uit de code halen. |
| Pixelstad `:285` | "Ome Joop … Kees Brouwer … Madame Lin … En De Slang zit je dwars." | Leest als opsomming; namen zeggen een nieuwe bezoeker niets. | Eén zin over wat je doet, namen in de tab Verhaal. |
| Pixelstad `:296` | "Dag en nacht op Nederlandse tijd · Wisselend weer · Eigen grond om uit te bouwen" | Drieslag. | Mag, maar dan als feitenlijst met iconen. |
| Pixelstad box `:301` | "Betalen kan nog niet; zodra het kan, zie je het hier." | Klopt na lancering niet meer. | Vervangen door prijs en knop. |
| Loopbaan `:322` | "Van een bekertje bij Centraal tot de kroonjuwelen." en "Alles komt uit het spel." | Tweede zin is voor de makers, niet voor de speler. | Schrappen. |
| Rail `:326` | "Speel je carrière af" | Goed. | |
| Imperium `:343` | "Hoe hoger, hoe zwaarder de deur." | Mooi. | Houden. |
| Imperium chips `:344` | "Oorlog om de stad" | Klopt dit met het spel? Laten nalopen door de families-agent. | |
| Woning `:349` | "Van een matras onder de Berlagebrug tot een landgoed in het Gooi. 6 woningen, en je richt ze zelf in." | "6 woningen" uit `HOUSES`; checken of dat na de revamp nog klopt. | |
| Zaken `:350` | "…was je er wit mee, inclusief btw." | Zie boven. | "Je zaken betalen elke speldag uit en je kunt er zwart geld mee witwassen." |
| Casino `:363-365` | "Het huis wint, ook hier." en "Niets te winnen of uit te betalen." | Goed, nuchter. | Houden. |
| Lid-teaser `:451` | "Gratis. Of net iets meer." | Formule, en "net iets meer" is vaag. | "Gratis spelen, of meer met VIP of High roller" |
| Wel/niet `:388-389` | "Geen echte personen of gebeurtenissen" | Goed. | |
| Slot `:408-409` | "De stad wacht niet." / "Je begint onder de brug. Waar je eindigt, bepaal jij." | Reclametaal. | "Klaar voor je eerste klus?" |

**Veelgestelde vragen** (`lp-views.js:373-386`):
- "Lijkt het op Omerta?" (`:385`): merknaam van een concurrent in de FAQ. Niet doen; vraag schrappen of "Lijkt het op
  andere maffiaspellen?".
- "Wie staan er op de ranglijst?" (`:384`): "Echte spelers, tussen rivalen die het spel zelf laat meespelen." Grammaticaal
  krom. "Echte spelers en rivalen die het spel zelf speelt. Echte spelers hebben het label SPELER."
- "Is het pay-to-win?" (`:379`): Engels. "Kun je met geld winnen?" Het antwoord noemt "meer slaagkans en kortere
  wachttijden": dat **is** een voordeel voor betalers (slaagkans ×1,4, buit +25%, `lid-data.js:23`). Eerlijk benoemen.
- "Kost het iets?" en "Wachtwoord vergeten?" kloppen nu, maar moeten na de lancering herschreven worden.
- "Moet ik iets downloaden?" (`:381`): "dan opent hij als een app" ("hij" voor Onderwereld is goed Nederlands, maar "het
  spel" is duidelijker).
- Ontbreekt: "Hoe neem ik contact op?", "Hoe zeg ik mijn lidmaatschap op?", "Hoe verwijder ik mijn account?", "Wat doen
  jullie met mijn gegevens?", "Wat als ik vals speel?".

### 2.2 Lidmaatschap (`lp-views.js:459-496`, `lid-data.js`)

- Kop "Gratis spelen. Of net iets meer." (`:471`), weer de formule.
- Plannen: "Sneller vooruit, iets meer ruimte." (VIP) en "Alles van VIP, en flink meer." (HR) (`lid-data.js:19, 22`).
  "flink meer" is spreektaal; "Alles van VIP en nog veel meer".
- "Pixelstad: +5% op buit en heling, als bedankje" (`lid-data.js:20`): "als bedankje" is overbodig en klinkt raar bij iets
  waarvoor je betaalt.
- "Zaken: tot 12 vestigingen · woningen +2 plekken" (`lid-data.js:20`): twee voordelen in één regel met een middenpunt.
  Splitsen.
- "Geen account met betaalgegevens nodig" (`lp-views.js:431`): klopt, maar vreemd geformuleerd. "Geen betaalgegevens nodig".
- "40 voordelen. Echte getallen." (`:486`). De tabel is goed en eerlijk, maar met 40 rijen te zwaar als verkoopargument.
  RTP-rijen per lidmaatschap (`lid-data.js:61-66`) zijn juridisch gevoelig (zie 3).
- Prijzen VIP €4,99 en HR €9,99 (`lid-data.js:12`). Dat is precies het dubbele, terwijl de eigenaar HR "maar weinig duurder"
  wil (BRIEF punt 9). Zie 6.3.
- Vraag "En in het casino?" (`:466`): "De kasten betalen gemiddeld iets meer terug (zie RTP in de tabel)." Op de
  casinopagina staat juist "Het basisspel betaalt dan net iets minder, zodat het eerlijk blijft." (`landing.js:250`).
  **Deze twee teksten spreken elkaar tegen.** De tabel zegt "meer" (92,5% → 95,5%).

### 2.3 Onderpagina's (`landing.js`)

- **Casino** `:245`: "Tien spellen. Eén huis." en "Drie eigen slots". Er zijn **11** spellen en **4** slots (Kluiskraker,
  Visdief, Suikerbaron, Gouden Draak; `covers.js`). De statistiek ernaast telt wel goed (`GAMES.length`), dus de kop en de
  cijfers onder de kop spreken elkaar tegen. Ook "Echte regels, doorgerekende kansen." is reclametaal.
- **Casino** `:249`: "Elke slot is miljoenen keren gesimuleerd." Het is "elk slot" of "elke gokkast"; en het woord
  "gokkast" is elders bewust verboden (`scripts/lp-facts.js`, controle op "gokkast|jackpot"). "Elk spel is miljoenen keren
  doorgerekend."
- **Casino** `:246`: statistiek "Hoogste win 10.000×" en "Uitkomst vast bij je klik": "win" is Engels, "winst".
- **Casinospel** `:336`: "Maak een account en speel" (knop), ingelogd "Speel in het casino" naar `/game.html` (oud adres).
- **Misdaden** `:177`: lede van 4 zinnen met cijfers ("tot 60% meer buit"); goed, wel lang.
- **Misdaden CTA** `:185`: "Eerste klus vandaag nog." en "Bedelen bij Centraal is pas het begin." Prima.
- **Rangen** `:537`: "Je begint met €250, 100 energie en een stad vol kansen." €250 staat er hard in; bij een andere
  startCash klopt het niet meer. "een stad vol kansen" is cliché.
- **Rangen CTA**: "Rookie is de enige rang die je krijgt zonder er iets voor te doen." Goed.
- **Families**: "Kies je kant. Je kunt maar bij één familie horen. Kies goed." (twee keer "kies"); lede `:150` "tot de mensen
  die aan het hoofd van de tafel zitten" is mooi.
- **Training** `:569`: "Negen plekken" is fout (12). Kop "Word blijvend beter." en "Of een weekend Ibiza." goed.
  "De sportschool is open. De rest van de stad nog niet." Leuk.
- **Verder kijken** (`:151-152`) en CTA's onderaan elke pagina: herhaling, prima als navigatie.

### 2.4 Footer (`index.html:66-74`)

- "Over het spel. Onderwereld is een Nederlands maffiaspel in de browser, voor pc en telefoon. … een open stad in
  pixel-3D met een verhaal, bewoners en wijken om over te nemen. Alles is spelgeld." "pixel-3D" is een raar woord; elders
  staat "pixelstijl". Drieslag "een verhaal, bewoners en wijken".
- Geen links naar privacy, voorwaarden, contact, cookies, KvK-gegevens of colofon.
- Juridische regel `:73` is goed: 16+, casino 18+, alleen spelgeld, niets uit te betalen.

### 2.5 Foutpagina (`landing.js:140-142`)

"Doodlopende steeg. Hier is niks. Deze straat staat op geen enkele kaart. Misschien een typfout, misschien heeft iemand
het bord weggehaald." Leuk en menselijk. "niks" is spreektaal maar past. Mist: zoek- of hulplink, en de voorpagina-CSS
wordt geladen terwijl de 404 met `landing.js` rendert (huls van `index.html`, `server.js:427`).

### 2.6 Inloggen en registreren (`lp-auth.js`)

- Kop "Begin je carrière" / "Welkom terug" (`:36, :85`). Goed.
- Politieplaatje "Politie · Eenheid Onderwereld", "Nieuw dossier", "Bekende", "Toegang" (`:30-31, :89, :123`). Leuk idee;
  "Bekende" is vreemd als status ("Bekend bij de politie").
- Lijst "Je start als Rookie met €250 spelgeld / Je eigen karakter, met een gratis startoutfit / Een korte rondleiding door
  de stad / Je voortgang blijft bewaard, op elk apparaat" (`:37`). Klopt de rondleiding nog na de revamp?
- Hints en fouten: helder en per veld (`:76-78`). "Goede naam." is lief maar zegt niets over beschikbaarheid (de naam kan
  nog bezet zijn).
- 409: "Kies een andere naam, bijvoorbeeld naam_7." (`:115`). Goed.
- 429: "Probeer het over een minuut opnieuw." (`:117`); de server blokkeert **10 minuten** (`server.js:40-41`). Klopt niet.
- "Geen e-mail nodig. Let op: je wachtwoord kun je nog niet herstellen." (`:49`) en "Weet je het echt niet meer? Maak een
  nieuw account aan." (`:50`). Eerlijk, maar met betaalde leden onhoudbaar: wie VIP betaalt en zijn wachtwoord vergeet,
  verliest zijn abonnement.
- Na succes: "Welkom in de onderwereld" (`:124`). Goed.
- Geen link naar voorwaarden of privacyverklaring bij het aanmaken van een account. Moet erbij.

### 2.7 Servermeldingen (`server.js`, getoond aan spelers)

- "Database is nog niet verbonden. Koppel de MySQL-variabelen in Railway." (`:44`): technische uitleg voor de beheerder,
  zichtbaar voor spelers. Vervangen door "Even geen verbinding. Probeer het over een paar minuten opnieuw."
- "Gebruikersnaam: 3–20 letters, cijfers of _" (`:51`): en-streep, zie boven.
- "Dit profiel is verbannen (reden). Maak een nieuw profiel aan." (`:74, :89`): een verbannen speler uitnodigen een nieuw
  account te maken ondermijnt de ban. Na de lancering: "Neem contact op als je denkt dat dit niet klopt."
- "Je hebt deze code al gebruikt", "Deze code bestaat niet", "Deze rangcode werkt pas als je die rang hebt bereikt": goed.
- "Je speelt op een ander apparaat verder." (`:212`): goed.

---

## 3. Wat ontbreekt, en wat wettelijk verstandig is

### 3.1 Ontbrekende pagina's

| Pagina | Nu | Nodig voor lancering |
|---|---|---|
| Contact | 404 | Ja. E-mailadres of formulier, reactietijd, adres van de onderneming (verplicht voor webwinkels, art. 3:15d BW) |
| Spelregels / hulp | Alleen FAQ en per onderdeel uitleg | Ja: beginnersgids, regels voor gedrag, wat is valsspelen, wat gebeurt er bij een ban |
| Privacyverklaring | ontbreekt | Ja (AVG art. 13) |
| Algemene voorwaarden | ontbreekt | Ja, zeker met betaald lidmaatschap |
| Cookie- en opslaguitleg | ontbreekt | Ja, kort (zie 3.3) |
| Over ons / colofon | ontbreekt | Aanrader: wie maakt dit, KvK-nummer, btw-nummer |
| Nieuws / updates | Alleen in README | Aanrader: spelers willen weten wat er verandert, zeker na een reset |
| Status | `/api/health` | Optioneel publieke statuspagina |
| Account verwijderen | kan niet | Ja (AVG art. 17) |

### 3.2 Nuchtere lijst voor een Nederlands spel met casino op spelgeld en betaald lidmaatschap

Geen juridisch advies; laat dit vóór de lancering controleren door iemand met verstand van consumentenrecht en kansspelrecht.

1. **Kansspelen.** Gokken met spelgeld zonder uitbetaling valt in de regel niet onder de Wet op de kansspelen, zolang er
   **niets met geldwaarde** te winnen is. Let op: als spelgeld, items of skins (de "wapenkisten met skins", `lid-data.js:66`)
   ooit te koop zijn voor echt geld of te ruilen tussen spelers, kan de Kansspelautoriteit het anders zien (zie de
   loot-box-zaken van 2018-2022). Nu kun je niets kopen behalve het lidmaatschap; zo houden.
2. **Geen spelgeld te koop.** Nooit spelgeld, kistjes of munten los verkopen. De lidmaatschapstabel toont nu een hogere RTP
   voor betalende leden (`lid-data.js:61-66`). Betalen voor betere gokkansen ligt gevoelig en spreekt de casinotekst tegen
   (2.2). Advies: casinovoordelen in het lidmaatschap beperken tot gemak (limieten, speeltijd), niet tot uitbetaling.
3. **Leeftijd.** Nu: vinkje "16 jaar of ouder" (server controleert `age16 === true`, `server.js:54`; tijdstip in
   `users.age16_at`, `db.js:79`). Het casino zegt 18+, maar er is **geen** 18+-controle: iedere 16-jarige komt in het
   casino. Kies: het hele spel 18+, of een tweede vinkje/blokkade voor het casino. Voor betalen: onder 18 is een
   abonnement van een minderjarige vernietigbaar; betalen alleen voor 18+ of met toestemming van een ouder.
4. **Herroepingsrecht (14 dagen) bij digitale inhoud.** Bij een abonnement mag de speler binnen 14 dagen herroepen, tenzij
   hij vóór de levering uitdrukkelijk instemt dat hij direct begint en daarmee afstand doet. Dat vinkje en een bevestiging
   per e-mail zijn nodig. Voor de bevestiging heb je dus een e-mailadres nodig.
5. **Abonnement opzeggen.** Sinds 2023 moet opzeggen online net zo makkelijk zijn als afsluiten ("opzegknop"), en na de
   eerste termijn maandelijks opzegbaar. Prijs altijd inclusief btw tonen (nu goed: `lp-views.js:480`).
6. **Btw.** Digitale diensten aan consumenten in de EU: btw van het land van de klant (OSS-regeling). Een betaalprovider als
   Mollie of Stripe (met Stripe Tax) of een "merchant of record" (Paddle, Lemon Squeezy) neemt dit grotendeels uit handen.
7. **AVG.** Je verwerkt: gebruikersnaam, wachtwoordhash, IP-adres (rate limit, logboek bij Railway), spelstand, tijdstip
   16+-bevestiging, na de lancering e-mail en betaalgegevens. Nodig: privacyverklaring (wie, wat, waarom, hoe lang,
   rechten), verwerkersovereenkomst met Railway en de betaalprovider, een manier om je account en gegevens te verwijderen
   of op te vragen, en een bewaartermijn. Google Fonts weghalen (1.3).
8. **Cookies en lokale opslag.** De site gebruikt `localStorage` (`ow_token`, `ow_lpname`, `ow_pwa_hide`) en
   `sessionStorage` (`lp_pauze`). Dat is functioneel en heeft geen toestemming nodig. Geen tracking gevonden. Blijft dat zo,
   dan volstaat een korte uitleg en is een cookiebanner niet nodig.
9. **Inhoud.** Geweld, drugs, witwassen en gokken in één spel: houd 16+ of overweeg 18+. PEGI is voor browsergames niet
   verplicht, maar de leeftijd duidelijk noemen wel verstandig.
10. **Echte merken en plaatsen.** Echte plekken (Berlagebrug, Centraal, P.C. Hooftstraat) zijn prima. Geen echte bedrijfs-
    of automerken (het opnamescript verbergt al merknamen, `scripts/lp-rec.js:9`). "Omerta" uit de FAQ halen.
11. **Voorwaarden.** Minimaal: wat je koopt, duur en opzeggen, wat bij een ban (geen terugbetaling bij valsspelen, wél bij
    een fout van ons), wat bij een **database-reset** (lidmaatschap loopt door, spelvoortgang niet), aansprakelijkheid,
    gedragsregels, toepasselijk recht.
12. **Bedrijfsgegevens.** Naam, adres, KvK, e-mail op de site (verplicht bij verkoop op afstand).

---

## 4. Lidmaatschap

### 4.1 Hoe het nu werkt

- **Drie rangen**: Gratis (0), VIP (1), High roller (2). Opgeslagen in `users.tier` (`db.js:75`): `NULL` = automatisch,
  dan telt de oude code `vip` als VIP (`server.js:95`, `admin.js:29`, client `state.js:315`).
- **Prijzen**: alleen voorlopig, VIP €4,99 en High roller €9,99 per maand incl. btw (`lid-data.js:12-13`). Nergens
  betaling: knoppen tonen "Binnenkort beschikbaar" (`lp-views.js:434-443`, `pages/lid.js:62-72`).
- **Voordelen**: één bron in `lid-data.js` met 40 rijen in 7 categorieën; in het spel gecontroleerd tegen de constanten
  (`pages/lid.js:78-120`). Kern: Pixelstad, slaagkans ×1,15 / ×1,4, buit +10% / +25%, wachttijden 75% / 55%.
- **Toekennen**: alleen de beheerder, in `/admin` → speler → Lidmaatschap (`admin.js:183-188`). Zet `tier` en gooit de
  speler uit zijn sessie (`kick`). Geen einddatum, geen geschiedenis behalve het beheerlogboek.
- **Codes** (`server.js:104-115`): `lotto` 1.500, `welkom` 500, `casino` 5.000, `vip` 20.000, `spinnetje` 25.000,
  `jackpot` 1.000.000, `trainwreck` 3.000.000, `highroller` 50.000 (spelgeld, één keer per account), plus 19 rangcodes
  (naam van de rang, alleen met genoeg XP). Het spel telt het geld zelf bij (`actions.js:30-33`); de server bewaart alleen
  dat de code gebruikt is.
- **Toegang tot de Pixelstad** wordt alleen in de browser gecontroleerd; `/stad` wordt aan iedereen geserveerd
  (`server.js:393`). Het lidmaatschap komt als `window.__TIER__` binnen (`game.html`), dus wie in de console
  `__TIER__=2` zet, krijgt in de browser alle voordelen.

### 4.2 Lekken (lokaal getest)

1. **Code `vip` = gratis VIP.** Nieuw testaccount, `POST /api/redeem {"code":"VIP"}` → `/api/me` geeft `tier: 1`. Iedereen
   die de code kent (hij staat in de broncode en wordt in de README genoemd) is VIP, ook na de lancering. Bij de reset:
   `tier` standaard 0, de fallback op de code schrappen (`server.js:95`, `admin.js:29`, `state.js:315`, `server.js:250`,
   `server.js:291`).
2. **Voordelen in de browser.** Slaagkans, buit en wachttijden van VIP worden door de clientcode toegepast. Wie betaalt
   krijgt ze, maar wie niet betaalt kan ze nabootsen. Zolang de spelregels in de browser draaien, is lidmaatschap niet te
   beschermen (zie 5.3).
3. Rangcodes geven tot €500.000 per code; de controle op XP leest `game_state.xp`, en die schrijft de speler zelf
   (`server.js:125-127`). Getest: na een zelf opgeslagen stand met 380.000 XP werkte `peetvader` meteen.

### 4.3 Wat er betaaltechnisch ontbreekt

- Betaalprovider (Mollie past goed bij Nederland: iDEAL, creditcard, terugkerende betalingen via SEPA-incasso; of Stripe).
- Tabel `subscriptions` (user, plan, status, begin, einde, provider-id, opgezegd op), tabel `payments` of `invoices`, en
  webhooks die `tier` zetten op basis van de status, niet op basis van een knop.
- Lidmaatschap met een **einddatum**: `tier` afleiden uit een actief abonnement, met een paar dagen coulance bij een
  mislukte incasso.
- E-mailadres (verplicht voor betalende leden): bevestiging, factuur, herroeping, wachtwoordherstel. Verificatie per mail.
- Facturen met btw (of via een merchant of record).
- Opzegknop in het spel en op de site, herroepingsvinkje, voorwaardenvinkje.
- Beheer: abonnementen zien, terugbetalen, handmatig verlengen; beheer mag `tier` niet meer direct overschrijven zonder
  reden in het logboek.
- Upgrade van VIP naar High roller halverwege de maand (pro rata of direct nieuw tijdvak).
- Cadeau- of promotiecodes voor VIP, als je die wilt, server-side met einddatum.

---

## 5. Server en database

### 5.1 Tabellen (`db.js`)

| Tabel | Kolommen | Opmerking |
|---|---|---|
| `users` | id, username (uniek, kleine letters), display, password_hash (bcrypt 10), created_at, tier, is_admin, banned, ban_reason, public_profile, age16_at | Kolommen worden met `ALTER TABLE` in een lus toegevoegd en fouten genegeerd (`db.js:74-81`). Geen migraties |
| `game_state` | user_id (PK), state (LONGTEXT met de hele JSON), xp, networth, rankname, day, updated_at, rev, sid | Eén blok per speler. Geen index op `xp` of `networth` (de ranglijst sorteert op xp, `server.js:253`) |
| `redemptions` | user_id, code, amount, created_at (PK user+code) | |
| `player_flags` | user_id, kind, detail, count, first_at, last_at, resolved (PK user+kind) | Misbruiksignalen |
| `admin_log` | id, admin_id, target_id, action, detail, created_at | Beheerlogboek |

Geen tabellen voor sessies, e-mail, abonnementen, betalingen, meldingen, nieuws of familie/stad op de server: alles wat
meerdere spelers deelt (machtsstrijd, families) zit in de browser of in de spelstand.

### 5.2 API (`server.js`, `admin.js`)

| Route | Auth | Rem | Wat |
|---|---|---|---|
| GET `/api/health` | nee | nee | `{ok, db}` (`:46`); gebruikt door Railway (`railway.json`) |
| POST `/api/register` | nee | ja | Naam 3-20 `[a-zA-Z0-9_]`, wachtwoord 6-100, `age16:true` (`:48-63`) |
| POST `/api/login` | nee | ja | (`:65-77`) |
| GET `/api/version` | nee | nee | commit of opstarttijd (`:81-82`) |
| GET `/api/me` | JWT | nee | naam, sinds, codes, tier, admin, pub (`:83-101`) |
| POST `/api/redeem` | JWT | ja | codes (`:116-139`) |
| GET `/api/state` | JWT | nee | laadt stand en claimt het apparaat (`sid`) (`:179-188`) |
| GET `/api/session` | JWT | nee | is dit apparaat nog actief (`:190-197`) |
| POST `/api/state` | JWT | nee | slaat de hele stand op, tot 2 MB (`:14`, `:199-232`) |
| POST `/api/flag` | JWT | 1 per 2 min | alleen `autoclick` (`:236-243`) |
| GET `/api/leaderboard` | nee | nee | top 25 op XP (`:245-257`) |
| POST `/api/profile/privacy` | JWT | nee | (`:261-266`) |
| GET `/api/profile/:name` | optioneel | nee | publiek of privé profiel (`:283-301`) |
| GET `/api/admin/stats`, `players`, `player/:id`, `log` | JWT + beheerder | nee | (`admin.js:50-115`) |
| POST `/api/admin/player/:id/action` | JWT + beheerder | nee | money, xp, cred, fix, tier, ban, admin, reset, flags, note, kick (`admin.js:137-226`) |

### 5.3 Beveiliging

- **JWT**: HS256, 30 dagen geldig, bevat id en naam (`server.js:22-24`). Terugval-geheim
  `'onderwereld-dev-secret-verander-mij'` als `JWT_SECRET` ontbreekt (`:19`); alleen een waarschuwing (`:34`). Bij
  productie moet de server **weigeren te starten** zonder geheim. Tokens zijn niet in te trekken (uitloggen wist alleen
  `localStorage`, `lp-home.js:63`); een ban werkt wel via de database-check. Wachtwoord wijzigen bestaat niet.
- **Token in `localStorage`** (`lp-auth.js:12`): leesbaar voor elk script op de pagina. Met de vele inline `onclick` en
  `innerHTML` in het spel is een XSS-lek fataal. Overweeg een `HttpOnly`-cookie met `SameSite=Lax` plus CSRF-bescherming.
- **Rate limit** (`server.js:36-43`): 20 verzoeken per 10 minuten per IP, gedeeld door register, login en redeem. Het IP
  komt uit de **eerste** waarde van `X-Forwarded-For`, die de speler zelf kan zetten. Getest: na 13 fouten volgde 429, met
  een verzonnen `X-Forwarded-For` meteen weer 401 (dus geen rem). Gebruik `req.ip` (Express met `trust proxy`) of de
  laatste waarde. De `Map` wordt nooit opgeruimd (geheugen groeit), en een herstart wist alles. Rem per gebruikersnaam
  ontbreekt. Opslaan (`POST /api/state`) en de publieke routes hebben geen rem.
  *Let op voor collega's*: door deze test geeft lokaal inloggen vanaf 127.0.0.1 tot ±10 minuten na 04:40 UTC een 429.
- **Invoercontrole**: namen en wachtwoorden goed; profiel-uitvoer wordt opgeschoond (`server.js:267-282`). Maar de
  spelstand zelf wordt **niet** gecontroleerd: elk JSON-object tot 2 MB gaat de database in (`:202`, `:220`).
- **Valsspelen**: de server vertrouwt de spelstand volledig. Getest: eerste opslag met `cash: 999999999999, xp: 380000`
  werd geaccepteerd en stond direct op de ranglijst (`checkJump` draait niet bij de eerste opslag, `:219`, en markeert
  verder alleen; hij blokkeert niets). Signalen: geldsprong > €75 mln én 3×, XP > 8.000, energie > 700, 30 klussen in
  20 s, oud apparaat 25 keer (`:163-178`, `:158-161`). Voor een launch met betaalde voordelen en een ranglijst is dit te
  weinig. Opties, van licht naar zwaar:
  1. Server-side grenzen per opslag (maximaal geld/XP per seconde sinds de vorige opslag, gebaseerd op de spelconstanten),
     en overschrijding **weigeren** in plaats van markeren.
  2. Belangrijke acties (klus afronden, casino-inzet, bank, codes, aankoop) als API-aanroep die de server uitrekent, met
     de spelstand als gevolg. De spelregels staan nu in `data.js` en kunnen in Node draaien (dat gebeurt al via `vm`).
  3. Ranglijst alleen op waarden die de server zelf bijhoudt.
- **Eén apparaat** via `sid` (`:141-145`, `:208-212`): werkt, maar `sid` gaat mee in de querystring en wordt nooit
  vrijgegeven.
- **Headers**: `X-Powered-By: Express` staat aan; geen `Content-Security-Policy`, `Strict-Transport-Security`,
  `X-Content-Type-Options`, `Referrer-Policy` of `frame-ancestors`. Een kleine middleware of `helmet` lost dat op (let op
  de inline scripts in `index.html:33-35` en `lp-views.js:132`; die hebben een nonce of hash nodig).
- **Beheer**: rechten via `ADMIN_USERS` (omgeving) of `is_admin` (`admin.js:6, 14-18`). Elke actie in `admin_log`
  (`admin.js:220`). Goed. Geen tweede factor, geen aparte sessie: een gestolen token van een beheerder is volledige macht.
  Bedragen tot 1e15 (`admin.js:7`).
- **SQL**: overal parameters, behalve `sort`, `filter` en `LIMIT/OFFSET` die uit vaste lijsten of `parseInt` komen
  (`admin.js:70-80`). Veilig.

### 5.4 Opslaan van de spelstand

De browser stuurt de hele stand (vaak honderden KB) bij elke opslag; de server parset de vorige stand opnieuw voor
`checkJump` en voor de controle op oudere opslagen (`server.js:205-217`). Dat zijn twee `JSON.parse` van een groot blok per
opslag. Met veel spelers wordt dat een knelpunt. Bewaar de stand liever in kleinere stukken (of comprimeer), en houd
`savedAt`/`_dev` in eigen kolommen.

### 5.5 Beheerpaneel (`/admin`, `public/admin.html`, `public/js/admin.js`)

Tabbladen Spelers en Logboek. Spelers zoeken, filteren (VIP, HR, verbannen, beheer, signalen, online), sorteren, per
speler geld/XP/straatcredit, uit de cel, energie vol, lidmaatschap, ban met reden, beheerder maken, reset (optioneel codes
vrijgeven), uitloggen, signalen afhandelen en notities (`admin.js:137-219`). Uitleg per signaal is helder (`public/js/admin.js`).
Ontbreekt: abonnementen en betalingen, meldingen van spelers, nieuwsberichten plaatsen, export van gegevens (AVG), account
echt verwijderen, overzicht van servergezondheid.

### 5.6 Wat er gebeurt bij een reset van de database

- Per speler (beheer): stand wordt `{__reset: <tijd>}`, xp 0, rang Rookie, sessie gekickt; codes optioneel vrij
  (`admin.js:200-206`). Het spel begint opnieuw bij het volgende openen.
- Hele database leeg: `db.init()` maakt alle tabellen opnieuw aan (`db.js:44-105`). Iedereen moet opnieuw registreren
  (accounts weg, tokens ongeldig omdat de gebruiker niet bestaat; `/api/me` geeft 401 "Account bestaat niet meer",
  `server.js:88`). **Let op**: een oud token kan na een reset bij een nieuwe gebruiker met **hetzelfde id** horen (ids
  beginnen weer bij 1). Met hetzelfde `JWT_SECRET` logt een oude speler dan in op het account van een ander. Bij een
  volledige reset daarom altijd `JWT_SECRET` vervangen, of `iat` vergelijken met `created_at`.
- Advies voor de revamp: alleen `game_state`, `redemptions` en `player_flags` legen, `users` (en straks abonnementen)
  houden. Spelers houden zo hun naam en lidmaatschap. Of: alles legen en dat ruim van tevoren op de site melden. In beide
  gevallen de gebruikte codes vrijgeven en de `vip`-fallback weghalen.
- Een versieveld in de stand (`state.v`) en een migratiefunctie aan de serverkant voorkomen dat oude standen de nieuwe
  code breken.

### 5.7 Nodig voor de lancering

1. **Gezondheidscheck**: `/api/health` meldt altijd 200, ook zonder database (`server.js:46`). Railway ziet een kapotte
  koppeling dus als gezond. Geef 503 als `db` false is, en doe een echte `SELECT 1`.
2. **Database-wachten**: de server start pas na 10 pogingen van 3 s (`db.js:39-42`); daarna draait hij zonder database
  door (`server.js:430-434`). Liever opnieuw proberen op de achtergrond.
3. **Logging**: alleen `console.log/error` met emoji (`server.js:34, 433`, `db.js:30-32`). Gestructureerd loggen (JSON met
  niveau, route, duur, gebruiker-id, geen wachtwoorden), en een request-id.
4. **Foutafhandeling**: geen globale `error`-middleware, geen `process.on('unhandledRejection')`. Een fout in `auth` of
  `express.json` (kapotte JSON) geeft de standaard-HTML van Express in plaats van JSON.
5. **Back-ups**: niets geregeld in de repo. Railway-back-ups voor MySQL aanzetten (dagelijks, 7 tot 30 dagen) en een
  wekelijkse `mysqldump` naar externe opslag. Een herstel één keer oefenen.
6. **Migraties**: vervang de `ALTER TABLE`-lus door genummerde migraties met een tabel `schema_version`.
7. **Graceful shutdown**: bij `SIGTERM` de pool sluiten en lopende opslagen afmaken (Railway herstart bij elke deploy).
8. **Caching**: `?v=APP_VER` ook voor beelden en de voorpagina (nu vast `?v=1`); de voorpagina-HTML zelf mag kort gecachet
  worden (`max-age=60, stale-while-revalidate`) want hij verandert alleen bij een deploy.
9. **Eén gebundeld script**: de 72 losse scripts van het spel (`game.html:88-89`) en de 27 stylesheets bij de build of de
  opstart achter elkaar zetten tot één `game.js` en één `game.css` (geen minificatie, zoals de BRIEF vraagt), met
  `?v=<versie>`. Dezelfde volgorde houden (de scripts zijn afhankelijk van elkaars globale variabelen). Voor `/stad` en
  `/verhaal` een eigen bundel; gedeelde delen apart zodat de cache ze één keer laadt. Laden met `defer` in plaats van de
  waterval in `game.html`. Let op dat `/verhaal` blijft werken (BRIEF).
10. **Google Fonts weg** uit `game.html`, `stad.html`, `verhaal.html`, `admin.html` (lokale fonts staan al klaar).
11. **Beveiligingsheaders**, rate limit op `req.ip`, `JWT_SECRET` verplicht, `vip`-fallback weg.
12. **E-mail** (transactiemail via een provider) voor bevestiging, wachtwoordherstel en betalingen.
13. **Monitoring**: uptime-check van buitenaf, foutmeldingen (bijvoorbeeld Sentry, dan wel in de privacyverklaring).
14. **Opruimen**: `prev.png` (428 KB, ongebruikt), oude adressen als `/game.html` in links (`landing.js:336`),
  `manifest.webmanifest` start op `/game.html` (`manifest.webmanifest:5`) en heeft een oude beschrijving ("straatrat"),
  die de server overigens vervangt (`server.js:400`).

---

## 6. Voorstel voor de nieuwe site

### 6.1 Uitgangspunten

- Alles door de server gerenderd, ook de onderpagina's (zelfde aanpak als `lp-views.js`: pure functies, getallen uit de
  code). Eén klein script voor menu, tabs en het inlogvenster.
- **Tabs** bovenaan op de voorpagina én als eigen adressen, zodat elke tab deelbaar en vindbaar is. Op de telefoon een
  horizontaal schuivende tabbalk, plakkend onder de kop. Per tab één kleur (de huidige `--w-straat`, `--w-politie`,
  `--w-geld`, `--w-macht`, `--w-jij` zijn een goede basis), één icoon en één brede banner.
- Per tab hetzelfde patroon: banner met kop en twee zinnen, drie tot vier blokken met beeld, één knop. Geen tien secties
  meer onder elkaar.
- Clips en beelden uit het echte spel (de scripts `lp-build.js` en `lp-rec.js` bestaan al), met eigen personage van de
  speler waar mogelijk.

### 6.2 Pagina-indeling met koppen

**Kop (altijd)**: logo · tabs · Inloggen · knop "Speel gratis" (ingelogd: "Verder spelen").

**Voorpagina `/`** (kort, wijst naar de tabs)
- Banner: "Van Rookie tot Peetvader" · "Een Nederlands maffiaspel in je browser. Gratis te spelen, op je telefoon en je
  computer." · knoppen Speel gratis / Inloggen · regel "16+ · alleen spelgeld"
- Rij met acht tegels (één per tab, met icoon, beeld en één zin)
- "Zo begin je": drie stappen (account maken, karakter maken, eerste klus)
- Lidmaatschap in het kort (de menukaart, zie 6.3)
- Vier vragen uit de hulp + link "Alle vragen"

**Tabs (elk eigen adres)**

| Tab | Adres | Koppen op de pagina |
|---|---|---|
| Spel | `/spel` | Wat is Onderwereld · Zo werkt een speldag · Energie en wachttijden · Je personage en kleding (met perks en nadelen per outfit) · Bezit: woning, zaken, auto's · Rangen (met de rail) |
| Pixelstad | `/pixelstad` | De stad (Amsterdam, Rotterdam en Utrecht in één) · Lopen, rijden, eerste persoon · Wat je alleen hier kunt · VIP en High roller in de stad (meer gebouwen en missies voor High roller) · Beelden en clips |
| Verhaal | `/verhaal-uitleg` (het spel zelf blijft op `/verhaal`) | De Bezorger · Seizoen 1 gratis, vanaf hoofdstuk 2 voor leden · De personages · Verder lezen of spelen |
| Misdaden | `/misdaden` | Klussen per rang (de bestaande lijst en grafiek) · Minigames met clips · Betrapt: rennen en plankgas · Gepakt: de bajes en ontsnappen · Huurmoorden en carjacken |
| Casino | `/casino` (+ `/casino/<spel>`) | Alleen spelgeld, 18+ (bovenaan, niet in de kleine letters) · De spellen · Zo werkt een spel · Speel verantwoord ook met nepgeld |
| Families | `/families` (+ per familie) | Twaalf families · Binnenkomen en opklimmen · De grote klus van elke familie · Wie heeft de macht |
| Lidmaatschap | `/lidmaatschap` | De menukaart · Wat je per lidmaatschap krijgt (korte lijst) · Alle verschillen (inklapbare tabel) · Betalen, opzeggen, herroepen · Vragen |
| Hulp | `/hulp` | Beginnen · Account en inloggen · Lidmaatschap en betalen · Spelregels en gedrag · Problemen melden · Alle vragen · Contact |

`/rangen` en `/training` gaan op in de tab Spel (oude adressen met 301 doorsturen).

**Overige pagina's**

| Adres | Koppen |
|---|---|
| `/contact` | Vraag of probleem · Melding over een speler · Zakelijk · Ons adres en KvK · Reactietijd |
| `/spelregels` | Gedrag · Valsspelen en wat we doen · Eén account per persoon · Bans en bezwaar |
| `/nieuws` | Updates met datum (begin met "Onderwereld is terug", inclusief uitleg over de reset) |
| `/privacy` | Wie we zijn · Welke gegevens · Waarom · Hoe lang · Met wie we delen (Railway, betaalprovider, mailprovider) · Je rechten · Account verwijderen |
| `/voorwaarden` | Het spel · Account · Lidmaatschap en betaling · Herroeping · Opzeggen · Spelgeld heeft geen waarde · Bans · Reset en wijzigingen · Aansprakelijkheid |
| `/cookies` | Welke opslag (alleen functioneel) · Geen tracking |
| `/over` | Wie maakt dit · Waarom · Contact |
| 404 | "Doodlopende steeg" (houden) + links naar Spel, Hulp en de voorpagina |

**Voet**: tabs · Hulp · Contact · Spelregels · Nieuws · Privacy · Voorwaarden · Cookies · KvK-nummer · "16+ · casino 18+ ·
alleen spelgeld, niets te winnen of uit te betalen" · "Alle personen en families zijn verzonnen."

### 6.3 De menukaart: Gratis, VIP, High roller

Volgens BRIEF punt 9: VIP is de tussenmaat die High roller laat glanzen; High roller kost maar weinig meer.

| | Gratis (S) | VIP (M) | High roller (L) |
|---|---|---|---|
| Prijs per maand | €0 | **€4,99** | **€7,99** (voorstel; of €9,99 met VIP op €6,99) |
| Label | | | "Meest gekozen" / "Beste keuze" |
| Klikspel | helemaal | sneller | snelst |
| Pixelstad | nee | ja, basisgebouwen en missies | ja, alle gebouwen en extra missies |
| Verhaal | seizoen 1 | alle hoofdstukken | alle hoofdstukken + extra's |
| Wachttijden | 100% | 75% | 55% |
| Kans en buit | normaal | iets meer | meer |
| Kleding | basiswinkels | VIP-stukken | alle stukken + exclusieve set |
| Tag | | VIP | HIGH ROLLER |

Opmaak: drie kaarten naast elkaar, de middelste en rechter even groot, High roller met kader en label, het prijsverschil
als zin onder de kaart ("Voor €3 per maand meer heb je alles"). Jaarprijs met korting kan later. Casinovoordelen beperken
tot gemak (limieten, speeltijd), niet tot hogere uitbetaling (zie 3.2 punt 2).

### 6.4 Toon en woordkeus

- Schrijf zoals je tegen een vriend uitlegt hoe het spel werkt: korte zinnen, "je", concreet, met een droge knipoog waar
  het past ("Rookie is de enige rang die je krijgt zonder er iets voor te doen" is het voorbeeld).
- Koppen: een gewone zin of een benaming, niet steeds "X. *Y.*". Hooguit één kop per pagina mag een woordgrap zijn.
- Geen drieslagen achter elkaar, geen "en meer", geen "beleef", "ontdek", "episch", "ultiem", "next level".
- Geen gedachtestreepjes; gebruik een punt, komma of dubbele punt. Getalreeksen als "3 tot 20".
- Nederlands waar het kan: "winst" (niet "win"), "oefenen" (niet "grinden"), "kan het fout gaan" (niet "game over"),
  "terugbetaling" met RTP alleen tussen haakjes.
- Over geld en leeftijd altijd nuchter en op dezelfde plek: "Je speelt met spelgeld. Je kunt geen echt geld inzetten,
  winnen of opnemen."
- Eén keer per pagina zeggen wat gratis is; niet zes keer "betalen kan nog niet".
- Getallen altijd uit de code (zoals `lp-facts.js --check` nu al afdwingt); harde getallen in tekst ("Tien spellen",
  "Negen plekken", "€250", "72 bewoners") vervangen door variabelen. `lp-facts.js` uitbreiden naar alle pagina's.

---

## Bijlage: snelle lijst van fouten die nu al zichtbaar zijn

1. `landing.js:245` "Tien spellen", "Drie eigen slots": het zijn er 11 en 4.
2. `landing.js:244` casinobeschrijving mist Suikerbaron en Gouden Draak.
3. `landing.js:569` "Negen plekken om te trainen": het zijn er 12.
4. `lp-views.js:466` (lid: kasten betalen meer terug) tegenover `landing.js:250` (basisspel betaalt minder).
5. `lp-auth.js:117` "over een minuut" tegenover 10 minuten in `server.js:40`.
6. `lp-views.js:182` "Ademhaling" met hoofdletter midden in de zin.
7. `lp-views.js:385` concurrent "Omerta" in de FAQ.
8. `landing.js:336` link naar `/game.html` in plaats van `/game`; `manifest.webmanifest:5` start op `/game.html`.
9. `server.js:95` code `vip` geeft gratis VIP (getest).
10. `server.js:39` rem op inlogpogingen te omzeilen met `X-Forwarded-For` (getest).
11. `server.js:199-232` server accepteert elke spelstand, ook €999 mld en Peetvader bij de eerste opslag (getest).
12. `game.html:18-19`, `stad.html:20-21`, `verhaal.html:20-21`, `admin.html:10-11` laden Google Fonts.
13. `server.js:46` gezondheidscheck geeft 200 zonder database.
14. `server.js:19` standaardgeheim voor JWT als de variabele ontbreekt.
