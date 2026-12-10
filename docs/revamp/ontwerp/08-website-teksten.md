# 08 · Website: opbouw, techniek en stijl (versie 2)

Ontwerp voor de publieke site rond het spel: alles behalve `/game`, `/stad`, `/verhaal` en `/beheer`. Versie 2 verwerkt de
bespreekronde (`bespreking/08-website.md`) en de tien besluiten van de groepseigenaar. Onderbouwing: inventaris 08, ontwerp
01 versie 2 (feiten over spel en lidmaatschap), 03 versie 2 (stijl, tokens, iconen), 05 (stad), 06 (personage en kleding),
07 (casino) en de tien adviezen in `specialisten/08-website/`.

**Waar de teksten staan.** Dit bestand beschrijft opbouw, techniek en stijl. Alle definitieve teksten staan per pagina in
`08-teksten/`:

| Bestand | Inhoud |
|---|---|
| `00-kop-en-voet.md` | afspraken voor de tekstbestanden, kop, tabbalk, voet, storingsbalk, vaste zinnen, vaste knoppen |
| `01-start.md` | startpagina `/` |
| `02-spel.md` · `03-klussen.md` · `04-pixelstad.md` · `05-verhaal.md` · `06-casino.md` · `07-families.md` · `08-lidmaatschap.md` | de tabs, met per tab de opbouw in blokken; in 08 ook afrekenen, opzeggen, herroepen en de proefweek |
| `09-hulp.md` | hulp met 57 veelgestelde vragen in acht groepen |
| `10-contact.md` | contactformulier, meldknop in het spel, berichten bij een maatregel |
| `11-spelregels.md` | spelregels (concept, hoort bij de voorwaarden) |
| `12-privacy.md` · `13-voorwaarden.md` | concepten; een jurist loopt ze na voor de eerste betaling |
| `14-cookies-toegankelijkheid.md` | cookiepagina en toegankelijkheidsverklaring |
| `15-account.md` | registreren, inloggen, herstellen, Mijn account, met alle veld- en foutteksten |
| `16-mails.md` | alle mails |
| `17-foutpaginas.md` | 404, 410, 500, 503, 429, geen verbinding |
| `18-nieuws.md` | nieuwspagina en het eerste bericht |
| `site-check.voorstel.js` | voorstel voor `scripts/site-check.js`: controleert de teksten op verboden tekens en woorden |

`node docs/revamp/ontwerp/08-teksten/site-check.voorstel.js --woorden <opentaal-wordlist.txt>` geeft op deze teksten
"0 fouten, 0 waarschuwingen".

---

## Wat er veranderde ten opzichte van versie 1

| # | Onderdeel | v1 | v2 | Waarom |
|---|---|---|---|---|
| 1 | Feiten | uit de huidige code (`lid-data.js`, speldag van 4 uur, energie in 20 minuten) | uit ontwerp 01 v2 en de andere herziene ontwerpen; onbevestigd = plaatshouder | besluit 1; 26 beloftes klopten niet (bespreking §2) |
| 2 | Lidmaatschap | "{vip_buit}% meer buit", VIP-kleding, hoofdstukken voor leden | tempo, gemak en de stad; nooit kans of buit; casino alleen inzetlimiet en uiterlijk | besluit 2 |
| 3 | Prijzen | € 4,99 / € 7,99 | voorstel € 5,99 / € 7,99, jaar = 10 maanden, losse maand, proefweek High roller | besluit 3 |
| 4 | Tab | Misdaden, `/misdaden` | Klussen, `/klussen` (301 vanaf `/misdaden`) | besluit 4 |
| 5 | Eerste beeld | de Pixelstad | het straatbeeld van Start uit het klikspel met een gemaakt personage | besluit 5 |
| 6 | Banners | schermafdrukken in AVIF en JPEG | SVG uit de bouwdoos; alleen de tab Pixelstad toont echte spelbeelden | besluit 5 |
| 7 | Merk | gleufhoed, "Nederlands maffiaspel" | woordmerk met de brugboog, ondertitel "Een Nederlands misdaadspel", "maffiaspel" in titels | besluit 6 |
| 8 | Registreren | vijf velden, e-mail optioneel, twee vinkjes | vier velden (naam, wachtwoord, geboortemaand, geboortejaar), herstelcode voor iedereen, e-mail pas bij betalen | besluit 7 |
| 9 | Koop en opzeggen | afstandsvinkje voor de bedenktijd | herroepknop naast de opzegknop, 14 dagen, geld terug naar rato; niets voorgeselecteerd | besluit 8 |
| 10 | Families en buurten | "Jonge honden uit Amsterdam-West" | nooit afkomst of echte wijk, controle in `site-check` | besluit 9 |
| 11 | Juridisch | concept met ODR-platform, "geen telefoon" | concepten met plekken voor bedrijfsgegevens, ODR weg, telefoon als plaatshouder, juristkader bovenaan | besluit 10 |
| 12 | Startpagina | acht tegels die de tabbalk herhalen | negen blokken met echte schermen, zes tegels, wat we wel en niet doen | advies 01 |
| 13 | Hulp | 28 vragen in zes groepen, Ctrl+F | 57 vragen in acht groepen, zoeken op de server, meldknop, contact met context | advies 04 |
| 14 | Prijspagina | twee tabellen (8 rijen en "alles") | één tabel van 25 rijen, menustrook op de telefoon, label "Alles erin" | advies 07, 10 |
| 15 | Vindbaarheid | `FAQPage`, robots.txt op inlogpagina’s | geen `FAQPage` (levert sinds mei 2026 niets op), alleen `noindex`, `WebSite` en `Organization` | advies 03 |
| 16 | Laadtijd | ≤ 300 KB voorpagina, LCP lokaal zonder netwerkrem | budget per pagina op het telefoonprofiel van 02, ≤ 120 KB voorpagina, kritieke css inline | advies 08 |

## 0. Keuzes in het kort

1. **Acht tabs, elk een eigen adres**: Spel, Klussen, Pixelstad, Verhaal, Casino, Families, Lidmaatschap, Hulp. Een tab is
   een gewone pagina met eigen titel en deelbeeld; de tabbalk is navigatie, geen script dat panelen wisselt.
2. **Alles kant-en-klaar van de server**, bij het opstarten gerenderd en uit het geheugen geserveerd, met getallen uit
   `feiten()`. Een onbekende of lege plaatshouder laat de start falen.
3. **Eén vast sjabloon per tab**: banner, hooguit zes uitlegblokken, slotblok met één knop, "Verder lezen" met twee tabs.
4. **Feiten alleen uit de herziene ontwerpen** (besluit 1). Wat nog niet vastligt, is een plaatshouder die de bouw tegenhoudt.
5. **Eerlijk over geld**: geen verzonnen cijfers, recensies of sterren; geen aftelklokken of schaarste; niets voorgeselecteerd;
   leden kopen nooit kans, buit of betere casinokansen.
6. **Zelfde familie als het spel**: dezelfde tokens, letters, iconen en onderdelen als het klikspel (03 §9.2), thema Nacht.
7. **Weinig vragen**: registreren met vier velden, e-mail pas bij betalen, herstelcode voor iedereen.
8. **Geen cookiebanner**: alleen functionele opslag en tellen zonder cookie; wel een cookiepagina.
9. **Juridische teksten zijn concepten** met een kader bovenaan tot een jurist ze heeft nagelopen.

---

## 1. Sitemap

Render: **S** = volledig van de server, **S+** = server plus een klein script voor gedrag (kop, uitklappers, clips, zoeken),
**N** = `noindex,follow`. Nieuwe bestanden staan in `public/js/site/`.

| Adres | Doel | Render | Bron |
|---|---|---|---|
| `/` | eerste indruk, naar de tabs en naar registreren | S+ | `v-start.js` |
| `/spel` | hoe het klikspel werkt | S+ | `v-spel.js` |
| `/klussen` | alle klussen, soorten, wat er misgaat | S+ | `v-klussen.js` |
| `/pixelstad` | de stad voor VIP en High roller | S+ | `v-pixelstad.js` |
| `/verhaalmodus` | uitleg over De Bezorger; het spel zelf blijft op `/verhaal` | S | `v-verhaal.js` |
| `/casino`, `/casino/<spel>` | spellen, regels, uitbetaling, 18+ en spelgeld bovenaan | S | `v-casino.js` (leest `casino-data.js`) |
| `/families` | alle families als ankers, rangen, grote klus, macht | S | `v-families.js` |
| `/lidmaatschap` | menukaart, tabel, betalen, opzeggen, herroepen | S+ | `v-lid.js` (leest `LID`) |
| `/hulp` | zoeken, 57 vragen, contact | S+ | `v-hulp.js` (leest `hulp-data.js`) |
| `/contact` | formulier met onderwerpen, gegevens van de maker | S+ | `v-contact.js` |
| `/spelregels` | genummerde regels, maatregelen, bezwaar | S | `v-juridisch.js` |
| `/nieuws`, `/nieuws/<slug>` | berichten met datum | S | `v-nieuws.js`, `content/nieuws/*.md` |
| `/privacy`, `/voorwaarden`, `/voorwaarden.pdf`, `/cookies`, `/toegankelijkheid` | juridisch | S | `v-juridisch.js`, `content/juridisch/*.md` |
| `/registreren`, `/inloggen`, `/wachtwoord-vergeten`, `/wachtwoord-herstellen`, `/gebruikersnaam-vergeten` | formulieren, ook zonder script | S+, N | `v-toegang.js` |
| `/account`, `/herroepen`, `/e-mail-bevestigen` | Mijn account, herroepen zonder inloggen, bevestigingslink | S+, N | `v-account.js` |
| 404, 410, 500, 503 | foutpagina’s | S, N | `v-fout.js` |

**Doorsturen** (301, één stap, nooit een keten; tabel `OUD` in `server/routes/site.js`): `/misdaden` → `/klussen`,
`/families/<id>` → `/families#<id>` (tot elke familie 150 woorden eigen tekst heeft), `/rangen` → `/spel#rangen`,
`/training` → `/spel#training`, `/start` en `/?register=1` → `/registreren`, `/?login=1` → `/inloggen`,
`/casino/zoete-buit` → `/casino/suikerbaron`, `/index(.html)` → `/`, `/game.html`, `/stad.html`, `/verhaal.html` → zonder
`.html`, hoofdletters en een slash aan het eind weg, elke andere host dan `SITE_URL` (Railway-adres, `www.`) naar `SITE_URL`.
Geschrapte casinospellen en klussen zonder nieuwe plek: 410. `GET /.well-known/change-password` → 302 naar `/account#toegang`.

**Waarom `/verhaalmodus`**: `/verhaal` is het spel zelf en blijft ongewijzigd (koers §2.1).

---

## 2. Vormgeving

### 2.1 Tokens, letters en iconen

De site laadt dezelfde `tokens.css`, `componenten.css` en `iconen.svg` als het klikspel (03 §2, §9.2) en daarnaast alleen
`site.css` voor kop, tabbalk, banner en voet. Thema Nacht vast. Letters Bitter 700 (koppen) en Schibsted Grotesk 400 en 600
(tekst), zinsletter overal, geen hoofdletterlabels, geen monospace. Messing (`--messing`) is de enige kleur die "druk hier"
zegt; per scherm één messing hoofdknop. `site.css` heeft geen eigen kleurwaarden buiten de tokens (test).

### 2.2 Tabs: icoon en kleur

De tabkleur kleurt alleen de streep onder de actieve tab, het icoon en de rand onder de banner (03 §2.2 regel 3). Knoppen
blijven messing, lopende tekst blijft `--tekst`.

| Tab | Icoon (`iconen.svg`) | Kleur |
|---|---|---|
| Spel | `deur` | `--messing` |
| Klussen | `koevoet` | `--deel-straat` |
| Pixelstad | `stad` | `--deel-stad` |
| Verhaal | `pizzadoos` | #F58350 (alleen op de site, als token `--site-verhaal`) |
| Casino | `fiche` | `--deel-casino` |
| Families | `zegelring` | `--deel-jij` |
| Lidmaatschap | `bekers` | `--hr` op `--hr-vlak` |
| Hulp | `reddingsboei` | `--tekst-2` |

De gleufhoed uit 03 §2.4 (groep Site) is geen merkteken meer (advies 10); de tab Spel krijgt de `deur`. Elke kleur haalt
minstens 3:1 op `--bg` (03 controle).

### 2.3 Kop en tabbalk

| | 390 px | 1440 px |
|---|---|---|
| Kop | 56 px: woordmerk (dichte boog, onder 32 px), "Inloggen" als tekstlink met 44 px raakvlak, knop "Speel gratis" | 72 px: woordmerk met ondertitel, acht tabs met icoon links van het woord, rechts Inloggen en Speel gratis |
| Tabbalk | onder de kop, 56 px, plakt; icoon 20 px boven het woord; schuift horizontaal met `scroll-snap`; actieve tab bij laden in het midden (`scrollIntoView({inline:'center'})`, zonder script een anker); 24 px vervaging rechts | in de kop; actieve tab met 3 px streep in de tabkleur en `aria-current="page"` |
| Scrollen | kop schuift weg bij omlaag scrollen en komt terug bij omhoog (klein script); zonder script staat alles stil | kop plakt |
| Achtergrond | effen `--bg-diep`, geen `backdrop-filter` | idem |

Geen hamburgermenu voor de tabs. Raakdoelen overal minstens 44 × 44 px. Ingelogd: "Speel gratis" wordt "Verder spelen", "Inloggen"
wordt de naam (cookie `ow_in`, zelfde HTML voor iedereen).

### 2.4 Sjabloon per tab

| # | Blok | 390 px | 1440 px |
|---|---|---|---|
| 1 | Banner | beeld 3:2 (390 × 260), h1 28/32, twee zinnen, knop; knop binnen 620 px vanaf de bovenkant | beeld 21:9, max 480 px; tekst links op 5/12 op een donker verloop; 3 px bannerrand in de tabkleur |
| 2 | Feitenrij of hoofdbeeld | 2 × 2 | 3 tot 4 naast elkaar |
| 3 tot 6 | Uitlegblokken (hooguit zes) | beeld boven tekst | beeld en tekst om en om, 6/12 + 6/12 |
| 7 | Slotblok | één zin en één knop | idem |
| 8 | Verder lezen | twee links naar de volgende tabs | idem |

Elk blok heeft een anker (`/spel#rangen`). Lange lijsten in `<details>`. Eén `<h1>` per pagina, gelijk aan de kop van de
banner en met het onderwerp van de titel. Rekensom 390 px: 112 (kop en tabbalk) + 260 (beeld) + 16 + 64 (h1) + 66 (tekst) +
16 + 52 (knop) = 586 px. Startpagina hooguit zes schermen op 390 px en vier op 1440 px.

### 2.5 Banners en beelden (besluit 5)

| Plek | Soort | Regel |
|---|---|---|
| Banner startpagina | het straatbeeld van Start uit het klikspel: dezelfde bouwdoos en `persoon.js`, voorbeeldpersoon 3 | het eerste beeld is het klikspel, niet de Pixelstad |
| Banners van de andere tabs, tegels, foutpagina’s | SVG uit de bouwdoos (`scripts/beeld/bouwdoos.js`, 03 §2.5), gebakken avondkleuren, viewBox 1600 × 686 | ≤ 8 KB onverpakt, ≤ 150 elementen, `<img fetchpriority="high">`, nooit lui |
| Tab Pixelstad (banner, stadsdelen, binnenruimtes, clip) | echte beelden uit de stad, AVIF en WebP via `<picture>` | tot de nieuwe stad er is: huidige stad met onderschrift; nooit een render van wat nog niet bestaat |
| "Zo ziet het eruit" (startpagina), clips op Klussen en Verhaal | echte opnames uit het spel (`scripts/lp-rec.js`), 6 tot 10 s, zonder geluid, zonder tekst erin | elk beeld met een onderschrift waar het in het spel zit |
| Iconen, bekers S M L | `iconen.svg` | nooit iets wat op een spelscherm lijkt maar het niet is |

`lp-build.js` krijgt per beeld een bronveld (`spel`, `bouwdoos`, `opname`); `site-check` weigert een schermafdruk als banner
buiten de tab Pixelstad.

**Beeldregels** (advies 10): één lichtbron die je ziet, avond of schemer; onderwerp is een plek, een voorwerp of het eigen
personage in rust; nooit een wapen naar de kijker, een slachtoffer, politiegeweld of bloed; geen herkenbare echte wijk als
plek van misdaad, geen flats als teken voor "gevaarlijk", geen afkomst als teken voor "dader"; monumenten (Dom, havenkraan,
grachtenpand) mogen als decor; geen getallen, prijzen of rangnamen in een beeld; geen fiche, dobbelsteen of roulette bij
High roller (dat is een gokterm, het lidmaatschap is geen inzet); geen PEGI-logo.

Wat er per tab in de banner staat, staat in het tekstbestand van die tab.

### 2.6 Woordmerk en favicon (besluit 6)

Woordmerk uit advies 10 §3: de O is een stenen brugboog boven de gracht met zijn spiegeling, de rest Bitter 800 als paden,
messing alleen in de O. Twee maten: vanaf 32 px hoog de boog in negen stenen, daaronder een dichte boog. Ondertitel als HTML
in Schibsted 400, `--tekst-2`: **Een Nederlands misdaadspel**. Favicon en app-icoon uit hetzelfde advies (zes bestanden,
maskable apart). Manifest: `background_color` en `theme_color` #0E161B, `start_url` `/game`, `orientation` weg,
`description` de kernzin zonder getal. Big Shoulders verdwijnt van de site; het bevroren verhaal houdt zijn eigen kopie.

### 2.7 Vaste blokken

- **Feitenrij**: drie of vier getallen uit `feiten()` met een woord eronder. Nooit spelersaantallen of "online nu".
- **Kaart**: beeld boven, kop, één of twee zinnen.
- **Clipblok**: `<img loading="lazy">` als poster, `<video preload="none" muted playsinline loop>` zonder `autoplay` en zonder
  `poster`-attribuut; bronnen pas bij nadering (`rootMargin: '50% 0px'`), afspelen bij 60% in beeld, één tegelijk; niet
  vanzelf bij Save-Data, 2g of 3g of `prefers-reduced-motion`: dan de knop "Bekijk clip".
- **Uitklapper**: `<details>`, werkt zonder script.
- **Slotblok**: één zin en één knop. Nooit een vraag, nooit "Klaar om".

---

## 3. Opbouw per pagina

De blokken per pagina, de beelden per blok en alle teksten staan in de tekstbestanden. Samengevat:

| Pagina | Blokken |
|---|---|
| `/` | banner (klikspel) · feitenrij · zo ziet het eruit · zes tegels · zo begin je · menukaart kort · wat je krijgt en wat we niet doen · vier vragen en nieuws · slot |
| `/spel` | banner · een dag en energie · rangen · wit en zwart geld · personage en kleding · bezit en training · je eerste kwartier · slot |
| `/klussen` | banner · feitenrij · je speelt de klus zelf · zes soorten · alle klussen · als het misgaat en hitte · auto’s en huurmoorden · slot |
| `/pixelstad` | lidbalk · banner · drie stadsdelen · camera’s · wat alleen hier kan · VIP of High roller · proefweek · wat je nodig hebt · slot |
| `/verhaalmodus` | banner met label "Een verhaal in Onderwereld" · waar het over gaat · seizoen 1 · hoe het speelt · wat je nodig hebt · slot |
| `/casino` | balk spelgeld en 18+ · banner zonder knop · waarom een casino · de spellen · zo werkt een spel · speel met je hoofd erbij · als je lid bent · slot |
| `/families` | banner · alle families (ankers) · binnenkomen en opklimmen · grote klus · wie heeft de macht · slot |
| `/lidmaatschap` | kop · menustrook (telefoon) · maand of jaar · drie kaarten · regel met getallen · drie geruststellingen · proefweek · tabel · gelijk voor iedereen · vijf blokken · zes vragen |
| `/hulp` | kop met zoeken · storingsregel · meest gevraagd · acht groepen · lukt het niet |
| `/contact` | kop · onderwerpen · misschien staat het hier al · formulier · mailen, bellen en wie we zijn |

---

## 4. Getallen en namen in teksten

Elke plaatshouder komt uit één functie, `site/feiten.js` → `feiten()`, die de server bij het opstarten draait. Teksten staan
in `site/teksten.js` als sjablonen. Een onbekende plaatshouder of een lege waarde laat de start **falen**; er is geen terugval
op een vast getal. `[[...]]` in een tekst laat de bouw falen.

| Plaatshouder | Bron | Voorbeeld of voorstel | Wie bepaalt |
|---|---|---|---|
| `{startgeld}` | `REGELS.startgeld` | (open) | ontwerp 01 |
| `{rang_eerste}`, `{rang_laatste}`, `{aantal_rangen}` | `RANKS` | Groentje, Peetvader, 20 | 01 §3 |
| `{rang_familie}`, `{rang_casino}`, `{rang_auto}`, `{rang_invloed}`, `{rang_huurmoord}` | rang-eisen in de regels | Loopjongen, Loopjongen, Sjacheraar, Gangster, Soldaat | 01 §3, §6 |
| `{rang_proef}` | `LID.proef.rang` | voorstel Sjacheraar | eigenaar |
| `{aantal_klussen}`, `{aantal_soorten}` | `kern/misdaden.js` | 60, 6 | 01 §6 |
| `{aantal_minigames}` | register `MG` | | ontwerp 04 |
| `{aantal_families}`, `{famrang_eerste}`, `{famrang_laatste}` | familiedata | 12 | 01 §11 |
| `{aantal_casinospellen}`, `{rtp}`, `{spel}`, `{soort}`, `{korte_uitleg}` | `casino-data.js` | 10 | ontwerp 07 |
| `{aantal_vaardigheden}` | trainingen | 8 | 01 §4.3 |
| `{aantal_woningen}`, `{woning_laatste}`, `{max_zaken}`, `{max_panden}` | bezit | 8, Landgoed, 9, 5 | 01 §9 |
| `{aantal_kleding}`, `{aantal_stijlen}` | kledingcatalogus | 126, 9 | ontwerp 06 |
| `{dagwissel}`, `{aantal_dagdoelen}` | 01 §1, §2 | 5.00, 3 | 01 |
| `{tank_vol}`, `{tank_vol_eerste_dag}` | tank / aanvulling | 3 uur, 1 uur | 01 §4.1 |
| `{energie_uur_gratis}`, `{energie_uur_vip}`, `{energie_uur_hr}` | `LID` | 60, 75, 90 | 01 §13 |
| `{wacht_vip}`, `{wacht_hr}` en `{wacht_vip_korter}`, `{wacht_hr_korter}` | `LID` (één waarde, twee vormen) | 80%, 65% en 20%, 35% | 01 §13 |
| `{kas_vol_gratis}`, `{kas_vol_vip}`, `{kas_vol_hr}` | `LID` | 12 uur, 18 uur, 24 uur | 01 §13 |
| `{casino_limiet_vip}`, `{casino_limiet_hr}` | `LID` | (open: 01 zegt ×2 en ×4, 07 ×1,5 en ×3) | groepseigenaar |
| `{cel_max}` | 01 §7.3 | 60 minuten | 01 |
| `{stad_wijken}`, `{stad_plekken_vip}`, `{stad_plekken_hr}`, `{stad_plekken_extra}` | plekkenlijst van de stad | 14, 50, 60, 10 | ontwerp 05 |
| `{stad_missies_vip}`, `{stad_missies_hr}`, `{stad_missies_extra}`, `{stad_klussen_vip}`, `{stad_klussen_hr}`, `{aantal_kroonklussen}` | missie- en klussenlijst | 24, 32, 8, 60, 72, 12 | 05, 01 §6.4 |
| `{vervoer_vip}`, `{vervoer_hr}` | `LID` | (open) | 05 §8 |
| `{prijs_vip}`, `{prijs_hr}`, `{prijs_verschil}` | `LID.prijs` | voorstel € 5,99, € 7,99, € 2 | eigenaar (besluit 3) |
| `{prijs_vip_jaar}`, `{prijs_hr_jaar}`, `{prijs_*_jaar_maand}`, `{prijs_verschil_jaar}` | `LID.prijs` × 10 | € 59,90, € 79,90, € 4,99, € 6,66, € 20 | eigenaar |
| `{bedenktijd_dagen}` | wet | 14 | vast |
| `{verwijder_dagen}` | `site/juridisch.js` | 14 | advies 05 |
| `{coulance_dagen}`, `{fiscaal_jaren}` | `site/juridisch.js` | voorstel 3, 7 | eigenaar en boekhouder |
| `{reactietijd}` | `server_kv.hulp.belofte` | twee werkdagen | eigenaar |
| `{beloning_fout}` | `REGELS` | (open) | ontwerp 01 |
| `{apparaat_min}` | ontwerp 04 | (open: 2019?) | ontwerp 04 |
| `{verhaal_hoofdstukken}`, `{verhaal_duur}` | `verhaal-titel.js` (`HFD`), titelscherm | 15, 2 tot 3 uur | bestaand verhaal |
| `{verhaal_volgend}` | `brand.json` | een zin, bijvoorbeeld "Seizoen 2 is in de maak." | eigenaar |
| `{status_url}` | `brand.json` | `status.<domein>` | eigenaar |
| `{naam_min}`, `{naam_max}`, `{ww_min}`, `{rem_tijd}` | `server/auth.js` | 3, 20, 10, "15 minuten" | 02 en advies 09 |
| `{lanceerdatum}`, `{datum_privacy}`, `{datum_voorwaarden}`, `{versie_voorwaarden}` | `brand.json` | | eigenaar |

**Schrijfwijze bij het invullen** (één formatter, `kern/geld.js` en `kern/tijd.js` van 03): bedragen als `€ 4,99` met een
harde spatie (U+00A0, 03 §2.3); ronde euro’s zonder `,00`; procenten zonder spatie (`80%`); tijd voluit in zinnen ("3 uur",
"1 minuut", "2 minuten": enkelvoud en meervoud door de formatter); klok als "5.00 uur"; datum als "10 december 2026";
rangnamen precies zoals in `RANKS`.

---

## 5. Stijlgids voor alle teksten

Geldt voor site, klikspel en Pixelstad. Vult de woordenlijst van `specialisten/03-ui/10-microcopy.md` aan; waar 03 versie 2
iets anders besloot (Start in plaats van Overzicht, `€ 250` met harde spatie, "niveau" en "stap"), geldt 03 versie 2.

### 5.1 Toon

- Altijd **je** en **jij** (jij alleen met nadruk), nooit u. Ook in voorwaarden en privacy. Wij zijn **we**; "wij" alleen
  met nadruk ("Wij vragen nooit om je wachtwoord").
- Iemand uit de buurt die het spel al jaren speelt en het aan de keukentafel uitlegt. Droog maar niet lacherig, eerlijk over
  geld, ook als dat minder verkoopt. Hooguit één droge opmerking per pagina, nooit over geld, gokken, leeftijd of straf.
- Misdaad is het speelveld, nooit de beloning: we zeggen wat je doet, niet hoe gevaarlijk je wordt.
- Geen uitroeptekens op de site.

### 5.2 Zinnen

- Gemiddeld 10 tot 15 woorden, met afwisseling. Een zin van meer dan 25 woorden splits je.
- Begin bij wat de speler doet. Lijdende vorm alleen als de dader er niet toe doet.
- In een vraag en antwoord staat het antwoord vooraan: "Ja", "Nee", een getal of een plek in het spel. Elke vraag eindigt op
  een vraagteken.
- Koppen zijn een benaming of een gewone zin. Geen formulekop ("Korte zin. Tweede korte zin.").
- Een slotblok is een feit en een knop.

### 5.3 Leestekens en getallen

- Alleen punt, komma, dubbele punt en vraagteken. Geen gedachtestreepje (— of –), geen " - " als streepje, geen "...",
  geen uitroepteken, geen puntkomma in gewone zinnen (wel in lijsten van de voorwaarden).
- Apostrof als ’ (pizza’s, auto’s), aanhalingstekens als “ ”.
- Bereik met "tot" ("3 tot 20"). Getallen uit de code altijd in cijfers, losse telwoorden tot twintig voluit.
- Minteken bij bedragen U+2212.

### 5.4 Wat we niet schrijven

| Niet | Waarom | Wel |
|---|---|---|
| Gedachtestreepje | het bekendste kenmerk van machinetekst | punt, komma, dubbele punt |
| Drieslag voor het ritme ("hoog, modern en altijd bezig") | klinkt als een sjabloon | twee dingen, of één met een voorbeeld; een opsomming die informatie geeft mag (staat met reden in `UITZONDERINGEN`) |
| "Van X tot Y" vaker dan één keer per pagina | wordt een mal | gewone zin |
| "Niet alleen ..., maar ook", "en nog veel meer", "Kortom", "Klaar om ...?" | reclametaal | twee gewone zinnen |
| beleef, ontdek, episch, ultiem, uniek, naadloos, avontuur, spannend, verslavend | holle woorden | zeg wat je doet |
| Engels waar Nederlands gewoon is: level, upgrade, boost, cashback, skin, loot, claim, update, crime, jackpot, win | onnodig | niveau of stap, overstappen, extra, geld terug, uiterlijk, buit, ophalen, verandering, klus, hoofdprijs, winst |
| "uit de code", "echte getallen" | woorden voor de makers | weglaten |
| Verzonnen aantallen, "duizenden spelers", "#1", "populairst", recensies, sterren | ACM: nepbewijs | getallen uit `feiten()` |
| Aftelklokken, "nog maar", "alleen vandaag", "Beste keuze", "Meest gekozen" | ACM Leidraad 2024 | een label dat waar is: "Alles erin" |
| Afkomst, nationaliteit, huidskleur, echte wijken bij misdaad | besluit 9 | wat iemand doet en waar hij sterk in is |
| Echte merken en concurrenten (behalve browsernamen als uitleg) | juridisch en smaak | weglaten |
| "Klik hier" | zegt niets | linktekst die zegt waarheen |
| Emoji | past niet | iconen |

Toegestaan Engels: VIP, High roller (naam), blackjack, roulette, Mines, e-mail, browser, app, online, wifi, Caps Lock.

### 5.5 Vaste termen

| Term | Zo | Niet zo |
|---|---|---|
| Spel | Onderwereld; ondertitel "Een Nederlands misdaadspel"; "maffiaspel" alleen in titels en beschrijvingen | OnderWereld, Nederlands maffiaspel in lopende tekst |
| Onderdelen | het klikspel, de Pixelstad, De Bezorger (het verhaal), de verhaalmodus | pixelstad midden in een zin, story mode |
| Misdaad | klus, klussen, tab Klussen; "misdaad" alleen in "misdaadspel" en in "Een klus is een misdaad die je zelf speelt" | misdaden als menu, crime |
| Opdracht in stad of verhaal | missie | quest; in het klikspel heet het familieklus |
| Gevangenis | de bajes (plek), cel (straf: "60 minuten cel") | gevangenis |
| Geld | contant, zwart geld, wit geld, witwassen, spelgeld | cash, zwartgeld |
| Eerste scherm | Start | Dashboard, Overzicht |
| Lidmaatschap | Gratis, VIP, High roller (één hoofdletter), lid worden, opzeggen, herroepen | High Roller, HR in tekst, abonnement (alleen in voorwaarden en bij afrekenen) |
| Dag | dag (dagwissel om 5.00 uur) | speldag |
| Rang | rang met stappen ("stap 3 van 5"); niveau voor vaardigheden en zaken | level |
| Personage | personage; karaktermaker | avatar, karakter |
| Verhaal | seizoen, hoofdstuk, Luca, pizzabezorger | pizzakoerier, hoofdstuk 2 voor leden |
| Account | gebruikersnaam, wachtwoord, herstelcode | accountnaam |
| Herroepen | Aankoop herroepen, Herroeping bevestigen | annuleren, refund |

Samenstellingen aan elkaar: spelgeld, wachttijd, kledingstuk, dagdoel, herstelcode, slaagkans. Met koppelteken bij namen en
afkortingen: VIP-label, e-mailadres, 16-jarige, IP-adres.

### 5.6 Tien regels voor wie later teksten toevoegt

1. Zeg het eerst hardop tegen iemand uit de buurt, en schrijf dan de gesproken versie op.
2. Elke bewering heeft een bron: een plaatshouder uit `feiten()` of een regel in een ontwerp. "Altijd", "nooit", "elke",
   "alle", "meteen" en "gratis" controleer je extra. Een belofte over service krijgt "meestal".
3. Eén woord per ding, uit de woordenlijst.
4. Alleen punt, komma, dubbele punt en vraagteken.
5. Drieslag? Schrap er één, of zet hem met een reden op de uitzonderingenlijst.
6. Geen mal twee keer per pagina.
7. Een slotblok is een feit en een knop.
8. In een vraag en antwoord staat het antwoord vooraan.
9. Getallen, tijden en bedragen gaan door de formatter.
10. Eén droge opmerking per pagina, en nooit over geld, gokken, leeftijd of straf.

---

## 6. Vindbaarheid

### 6.1 Titels en beschrijvingen

Staan per pagina bovenaan het tekstbestand (`titel:` en `beschrijving:`). Regels: titel ≤ 60 tekens, uniek, merknaam aan het
eind (behalve op `/`), het woord "spel" of "maffiaspel" in de titel van `/` en `/spel` (besluit 6); beschrijving 120 tot 160
tekens met de kern in de eerste 110 (juridische pagina’s, foutpagina’s en formulieren mogen korter). `<title>`, `<h1>` en
`og:title` vertellen hetzelfde. Geen script zet later nog een titel of metatag.

**Woorden** (advies 03 §3.2): wel maffiaspel, misdaadspel, browserspel, gratis spel, klussen, casinospellen met spelgeld,
16+, 18+. Niet in titels, beschrijvingen, koppen en alt-teksten: gokken, gokkast, online casino, echt geld winnen, bonus,
gratis spins, jackpot, namen van echte criminelen of groepen, concurrenten. Lijst `VERBODEN_SEO` in `site-check`.

### 6.2 Deelbeelden

`og/<sleutel>.jpg` van 1200 × 630, bij de build gemaakt met de Playwright van `scripts/lp-build.js --og` (route `/_og/<sleutel>`
alleen bij `OW_DEV=1`): banner van de tab, onderwerp in het middelste vierkant van 630 × 630, woordmerk en tabnaam linksonder
op een band van 120 px in `--bg-diep` op 92%. 34 beelden (acht tabs, start, elk casinospel, elke familie zodra die een eigen
pagina heeft, nieuws, algemeen), elk ≤ 80 KB, adres met inhoudshash (`?v=<8 tekens sha256>`). Kop: `og:image` met
`:width`, `:height`, `:type`, `:alt` (de alt-tekst staat bij de pagina), `og:type` (`article` voor nieuws), `og:url` =
canonical, `twitter:card summary_large_image`. Geen getallen of prijzen in deelbeelden.

### 6.3 Gestructureerde gegevens (JSON-LD van de server)

| Pagina | Type | Inhoud |
|---|---|---|
| `/` | `WebSite` | naam Onderwereld, `alternateName` "Onderwereld maffiaspel", `inLanguage` nl |
| `/` | `Organization` | naam, url, logo, e-mail; pas na de bedrijfsgegevens van de eigenaar |
| `/` | `VideoGame` | naam, beschrijving van `/`, genre Misdaad, `gamePlatform` Webbrowser, `contentRating` 16+, `audience.suggestedMinAge` 16, drie `Offer` (Gratis, VIP, High roller) met `UnitPriceSpecification`, `billingDuration` P1M, `valueAddedTaxIncluded` true, prijzen uit `LID` |
| alle tabs en onderpagina’s | `BreadcrumbList` | Onderwereld › Tab › onderpagina |
| `/nieuws/<slug>` | `NewsArticle` | kop, `datePublished`, `dateModified`, auteur = de organisatie |

Nooit `aggregateRating`, `review` of `ratingValue` (een test faalt erop). Geen `FAQPage` en geen `HowTo`.

### 6.4 Robots, sitemap en canonical

| Soort | `<meta robots>` of `X-Robots-Tag` | robots.txt |
|---|---|---|
| tabs, onderpagina’s, nieuws, juridisch, contact | `index,follow,max-image-preview:large` | toegestaan |
| registreren, inloggen, herstellen, account, herroepen | `noindex,follow` | **toegestaan** (anders ziet Google de noindex niet) |
| `/game`, `/stad`, `/verhaal`, `/beheer`, `/api/` | `noindex` | `Disallow` |
| foutpagina’s | `noindex` | |
| alles buiten productie (`OW_OMGEVING` ≠ productie) | `noindex, nofollow` op elk antwoord | `Disallow: /` |

Canonical = `SITE_URL` + pad, altijd absoluut. `sitemap.xml` uit dezelfde routetabel, alleen indexeerbare 200-adressen,
zonder `changefreq` en `priority`; `lastmod` verandert alleen als de hash van de gerenderde `<main>` verandert (tabel
`site_pagina`). Na een deploy één IndexNow-melding met de gewijzigde adressen. Search Console en Bing Webmaster Tools via DNS.
Spelersprofielen worden nooit een indexeerbare pagina.

### 6.5 Meten zonder cookies

Bezoeken per pagina en per soort bron (zoekmachine, sociaal, direct) in `site_teller(dag, pad, bron, apparaat, n)`, zonder IP,
cookie of id; registraties per herkomstpagina in `site_registratie(dag, van, n)`; LCP, INP en CLS bij 5% van de bezoeken via
`/api/meet`. De cookiepagina en de privacyverklaring noemen dit. Een tab "Site" in `/beheer` toont het per pad.

---

## 7. Laadtijd

Budget per pagina, koud, op het telefoonprofiel van 02 §9 (390 × 844, DPR 3, 150 ms, 1,6 Mbit/s, CPU 4×):

| Wat | Startpagina | Tab (zwaarste: `/klussen`, `/lidmaatschap`) |
|---|---|---|
| FCP / LCP (lab) | ≤ 1,2 s / ≤ 1,8 s | ≤ 1,3 s / ≤ 2,0 s |
| CLS, ook na de late css en fonts | ≤ 0,02 | ≤ 0,02 |
| Lange taken tot load (som boven 50 ms) | ≤ 50 ms, geen taak > 100 ms | ≤ 100 ms |
| Load-event | ≤ 2,2 s | ≤ 2,5 s |
| Verzoeken tot load | ≤ 8 | ≤ 10 |
| Bytes tot load (zonder clips) | ≤ 120 KB | ≤ 160 KB |
| HTML (brotli) | ≤ 18 KB; kop, tabbalk, banner en h1 in de eerste 14 KB | ≤ 30 KB |
| Kritieke css inline (`site-kern.css`, brotli) | ≤ 6 KB | ≤ 6 KB |
| `site.<hash>.css` (onverpakt / brotli), één bestand | ≤ 45 KB / ≤ 10 KB | zelfde |
| JS (brotli), alles `defer`, geen inline script behalve JSON-LD en speculationrules | ≤ 8 KB | ≤ 8 KB plus ≤ 6 KB eigen gedrag |
| Fonts | 2 bestanden, ≤ 55 KB, beide vooraf geladen | idem |
| Beelden boven de vouw / vóór scrollen | ≤ 25 KB / ≤ 40 KB | ≤ 40 KB (Pixelstad) / ≤ 60 KB |
| Clips vóór scrollen | 0 bytes | 0 bytes |
| DOM-elementen | ≤ 800 | ≤ 1.200 |
| Tweede pagina in dezelfde sessie | ≤ 25 KB, alleen HTML | idem |
| Naar `/game` na registreren | 0 KB fonts en bundels over de lijn | |

**Maatregelen**: alleen het bannerbeeld zonder `loading` en met `fetchpriority="high"`, alle andere beelden `loading="lazy"
decoding="async"`; fonts van vijf naar twee (dezelfde gehashte URL als het spel); spelbundels vooraf halen zodra het
inlogvenster opent of "Verder spelen" in beeld komt (`warmSpel()`), `/game` nooit prerenderen; kritieke css inline, de rest
niet-blokkerend; bij opstart renderen naar buffer met gzip en brotli, sterke ETag; `notap.js` en `install.js` weg van de site;
clips met AV1 alleen als die ≥ 25% kleiner is dan H.264; Speculation Rules (`prefetch`, `moderate`) voor tablinks; bfcache
heel houden (HTML `no-cache`, nooit `no-store`, geen `unload`); geen `backdrop-filter`.

---

## 8. Registreren, inloggen en herstellen (besluit 7)

Teksten in `15-account.md`. Techniek uit advies 09:

- **Velden**: gebruikersnaam (3 tot 20 tekens, letters, cijfers en _), wachtwoord (10 tot 64 tekens, NFKC, spaties tellen,
  lijst van 10.000 veelgebruikte wachtwoorden, niet de naam), geboortemaand (`<select>`) en geboortejaar (vier cijfers,
  `inputmode="numeric"`). Aparte formulieren `regForm` en `logForm` met eigen `name` en `autocomplete`.
- **Leeftijd**: `accounts.geboren DATE` (dag 1) plus `geboren_op`. Leeftijd telt vanaf de eerste dag van de maand na je
  geboortemaand. Onder 16: geen account, alleen het cookie `ow_lft` (24 uur). 16 en 17: casino niet in het menu, casino- en
  betaalroutes geven 403. Niet zelf te wijzigen; correctie via hulp (beheerlog).
- **Herstelcode**: direct na registreren voor iedereen, 16 tekens in vier groepen uit `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`,
  bewaard als `HMAC-SHA256(OW_GEHEIM, code)` in `accounts.herstel_hash`; één keer tonen met Kopieer en Download; herstel met
  naam en code zet een nieuw wachtwoord, beëindigt alle sessies, maakt een nieuwe code en toont de volgende keer een melding.
  Rem 5 per 15 minuten per naam en IP.
- **E-mail** pas bij betalen, bevestigd met een link (24 uur). Daarna ook bruikbaar voor herstel (link 30 minuten, eenmalig,
  sha256 in `email_tokens`) en voor "gebruikersnaam vergeten". Antwoord bij herstel altijd gelijk, in dezelfde tijd.
- **Naamcontrole** 400 ms na de laatste toets vanaf drie tekens (`GET /api/naam-vrij`), met drie voorstellen; verboden namen
  na het omzetten van cijfers naar letters.
- **Bots zonder puzzel**: rem 10 per uur per IP (/64 bij IPv6) en 200 per uur voor de hele site, formulierkaart (minstens
  3 s, hooguit 24 uur oud), honingpot, rekenklus achter de schakelaar `REG_POW`. Geen externe captcha.
- **Sessie**: cookie `__Host-ow` (HttpOnly, Secure, SameSite=Lax); na 7 dagen gebruik een nieuwe sessie, hooguit 180 dagen na
  het laatste echte inloggen; "Waar je bent ingelogd" met uitloggen per apparaat.
- **Zonder script**: `/registreren` en `/inloggen` posten als gewoon formulier; uitzondering in `mw/csrf.js` alleen voor die
  twee routes, met verplichte `Origin` of `Sec-Fetch-Site: same-origin`.
- **Ban**: melding pas na een juist wachtwoord, met regelnummer en een knop Bezwaar maken; nooit het registratieformulier.

## 9. Lidmaatschap: kopen, opzeggen, herroepen (besluiten 2, 3 en 8)

Teksten in `08-lidmaatschap.md` en `16-mails.md`. Eén bron: `LID` in `kern/regels.js`; spel, site, mails en voorwaarden
lezen dezelfde tabel. Een test faalt als een rij in `LID` geen rij in de vergelijkingstabel heeft, of andersom.

- **Wat je koopt**: per maand (loopt door tot je opzegt), één maand (stopt vanzelf), een jaar (tien keer de maandprijs, daarna
  per maand en per maand opzegbaar; mail een maand voor het eind). Geen kwartaal, dag- of weekpas, levenslang of losse extra’s.
- **Proefweek**: één keer per account, vanaf rang `{rang_proef}`, zeven dagen High roller, geen betaalgegevens, geen mail, geen
  aftelklok; daarna Gratis.
- **Betalen vanaf 18** (uit `geboren`), met een bevestigd e-mailadres. Afrekenscherm met betaalmethoden bovenaan, een keuze
  zonder voorselectie, het overzicht vlak boven de knop (6:230v BW), het lege verplichte vinkje "Ik wil dat mijn
  lidmaatschap meteen begint", knop "Betalen en lid worden" (de jurist toetst de knoptekst). Bevestigingsmail met de
  voorwaarden als pdf en het herroepformulier, uiterlijk voor het lidmaatschap ingaat.
- **Herroepen** (`lid/herroep.js`): per betaling 14 dagen; knop "Aankoop herroepen" naast "Lidmaatschap opzeggen", even groot,
  op `/account` en in het spel; daarna één scherm met "Herroeping bevestigen"; direct een mail met datum en tijd; `/herroepen`
  voor wie niet kan inloggen. Terug = bedrag min de begonnen dagen naar rato:
  `gebruikt = max(1, ceil((nu − periode_van) / dag))`, `terug = bedrag − ceil(bedrag × gebruikt / dagen_in_periode)`.
  Geen grens per account. Ook een overstap naar High roller en een jaar hebben eigen bedenktijd.
- **Opzeggen** in twee klikken, zonder aanbod of tweede vraag; "Opzeggen" en "Lid blijven" even groot; mail met einddatum en
  tijdstip; tot de einddatum met één klik terug te draaien. Liep er al een afschrijving, dan automatisch terug.
- **Na afloop** blijft alles wat de speler verdiende. Wat er gebeurt met auto’s boven de garage van Gratis en met outfits
  boven het aantal van Gratis, beslist ontwerp 01 (open punt in de tekst).
- **Storing**: meer dan 12 uur aan één stuk of 24 uur in een maand niet te gebruiken: alle leden die tijd erbij in hele dagen,
  op verzoek geld.
- **In het spel**: lidmaatschap de eerste drie dagen niet ongevraagd, daarna hooguit één rustige vermelding per dag, nooit na
  verlies, arrestatie of een mislukte klus, nooit in een minigame (03 §4.9).

## 10. Hulp, contact en melden

Teksten in `09-hulp.md` en `10-contact.md`. Techniek uit advies 04:

- **`hulp-data.js`** is één bron voor site en spel (`{id, groep, vraag, antwoord, ook, top}`). Zoeken zonder hoofdletters en
  accenten: woord in de vraag telt 3, in `ook` 2, in het antwoord 1; een treffer als het woord ermee begint of (vanaf vijf
  tekens) één letter verschilt; hooguit 8 treffers. Zonder script `GET /hulp?z=`. Zoektermen zonder treffer tellen op in
  `hulp_zoek`, stemmen per vraag in `hulp_stem` (zonder account).
- **Contactformulier**: onderwerp als knoppen, dan één tot drie passende vragen, dan pas het bericht. Wat de server weet,
  vraagt het formulier niet. Technische gegevens alleen met het vinkje (staat uit, besluit 8); nooit IP, wachtwoord of de
  hele spelstand. `POST /api/contact`, rem 3 per uur per IP en per account, honingpot, minstens 3 s tussen tonen en
  versturen. Opslaan in `berichten` (advies 05) met nummer `H-{nr}`; mail naar het hulpadres met `Reply-To` van de speler;
  bevestigingsmail zonder de tekst van het bericht.
- **Meldknop** bij de lancering (DSA art. 16): menu "Meer" › Melden op profiel, ranglijst en ledenlijst; redenen gelijk aan
  de spelregels; rem 10 per dag, één per gemelde per 24 uur; drie verschillende melders op één dag verbergen een naam tot een
  mens kijkt. Bij elke maatregel een bericht met regelnummer, wat we zagen en een knop Bezwaar maken (DSA art. 17). Een
  ban of uitsluiting beslist altijd een mens.
- **Reactietijd**: op de site "binnen twee werkdagen", intern één werkdag; bezwaar en klachten 14 dagen, privacy een maand.
  `server_kv.hulp.trager_tot` zet overal een regel neer bij vakantie of ziekte.
- **Storing**: externe uptimecontrole op een andere host met een statuspagina; balk op site en in het spel uit
  `server_kv.storing`; gepland onderhoud 24 uur vooraf.

## 11. Wat wettelijk op de site moet

Geen juridisch advies: een lijst om met de jurist na te lopen (besluit 10).

1. **Leeftijd**: "16+" en "casino 18+" op startpagina, registreren en in de voet; geboortemaand en -jaar bij registreren;
   casino en betalen vanaf 18 uit die gegevens.
2. **Alleen spelgeld**: de vaste zin "Je kunt geen echt geld inzetten, winnen of opnemen" op startpagina (via de vragen),
   casino, hulp en voorwaarden. Spelgeld nooit te koop, nooit uit te betalen, nooit vrij over te dragen; geen
   lidmaatschapstijd als prijs in een rad, toernooi of loting.
3. **Geen betaald voordeel in kans, buit of casino**; casino alleen hogere inzetlimiet en uiterlijk.
4. **Hulp bij gokken**: openovergokken.nl op de casinopagina, in het casino en in de voet.
5. **Bedrijfsgegevens** vóór de koop goed vindbaar: naam en vestigingsadres zoals bij de KvK, e-mail, telefoonnummer, KvK-
   en btw-id; op `/contact`, in de voet (naam, KvK, e-mail) en in de voorwaarden.
6. **Prijzen inclusief btw**, met "per maand" of "per jaar", overal uit `LID`.
7. **Bij afsluiten**: informatie vlak boven de knop, een knop die zegt dat je betaalt, een leeg vinkje om meteen te beginnen,
   bevestiging op een duurzame drager.
8. **Herroepknop** de hele bedenktijd, met een eigen naam en een bevestigingsstap, plus het modelformulier.
9. **Opzeggen** even makkelijk als afsluiten, in twee klikken, met bevestiging en einddatum.
10. **Geen trucs**: geen aftelklok, geen schaarste, geen voorselectie, geen nepcijfers of recensies, labels die waar zijn.
11. **AVG**: privacyverklaring, register van verwerkingen, zelf inzien, downloaden en verwijderen, verwerkersovereenkomsten,
    EU-regio, geen derden in de pagina.
12. **Cookies**: alleen functionele opslag en tellen zonder cookie, dus geen banner; wel de cookiepagina.
13. **DSA**: contactpunt, meldmogelijkheid, motivering bij elke maatregel, bezwaar.
14. **Geen ODR-link** meer (platform gesloten in juli 2025).
15. **Toegankelijkheid**: verklaring op `/toegankelijkheid`.

## 12. Hoe teksten in de code komen en bewaakt worden

- `public/js/site/teksten.js`: alle teksten uit `08-teksten/` als object met sleutels (`start.banner.kop`), sjablonen met
  plaatshouders. `public/js/site/hulp-data.js` voor de vragen. `content/juridisch/*.md` en `content/nieuws/*.md` als Markdown.
- `public/js/teksten/regels.js`: de lijsten uit `site-check.voorstel.js` (verboden woorden en zinsdelen, merken, echte wijken,
  afkomst, uitzonderingen met reden), gedeeld met `scripts/tekst-check.js` van het klikspel (03 §7).
- `scripts/site-check.js` (uit het voorstel), in `npm test`:
  1. rendert elke pagina uit de routetabel en leest de zichtbare tekst, `title`, `alt`, `aria-label` en de beschrijving;
  2. **fout**: overgebleven `{...}` of `[[...]]`, `undefined`, `NaN`; gedachtestreepje, " - ", "...", uitroepteken, rechte
     apostrof of rechte aanhalingstekens, emoji, € zonder harde spatie, spatie voor een leesteken, dubbele spatie; u-vorm;
     verkeerde schrijfwijze (High Roller, Vip, pixelstad); vier of meer hoofdletters buiten VIP, XP, FIOD, WCAG; woorden en
     zinsdelen van de verboden lijsten; echte merken, echte wijken, afkomst; formulekop of kop die met "Klaar" begint;
     titel boven 60 tekens, beschrijving buiten 120 tot 160 tekens; een uitzondering zonder reden;
  3. **waarschuwing** (moet ook naar nul): zin boven 25 woorden, drieslag met korte leden, "van ... tot" vaker dan één keer
     per pagina, "wij" zonder nadruk, een woord dubbel, een woord dat niet in OpenTaal staat (met samenstellingen) en niet in
     `EIGEN_WOORDEN`;
  4. per pagina: elke `/casino*`-pagina toont "spelgeld" en "18+"; `VERBODEN_SEO` niet in titel, beschrijving, `og:image:alt`
     of `<h1>`; elke interne link geeft 200 of 301.
- Het voorstel heeft één bekende zwakte: de controle op samenstellingen laat soms een verzonnen woord door dat uit bestaande
  stukken bestaat. Daarom blijft stap 8 van de bouwvolgorde (hardop lezen) nodig.

---

## Raakvlakken

| Ontwerp | Ik heb nodig | Ik lever |
|---|---|---|
| 01 Klikspel | `startgeld`, `beloning_fout`, familierangen, familiezinnen zonder afkomst, regel voor bezit boven de grenzen van Gratis na afloop, één regel voor casino als witwasroute, `LID` met de 25 rijen | woordenlijst, stijlgids, teksten over spel en lidmaatschap om na te lopen |
| 02 Techniek | routetabel, CSP zonder nonce op sitepagina’s, `accounts.geboren`, `herstel_hash`, tabellen `berichten`, `site_teller`, `site_registratie`, `hulp_zoek`, `hulp_stem`, `server_kv.hulp` en `.storing`, mailprovider | alle formulieren, meldingen en mails |
| 03 UI | tokens, iconen (`deur`, `bekers`, `reddingsboei`), componenten, menupaden Jij › Profiel en instellingen, Jij › Lidmaatschap, Jij › Uitrusting | tabkleuren voor de site, woordmerk |
| 04 Minigames | `{aantal_minigames}`, clips, `{apparaat_min}` | tekst over overslaan |
| 05 Stad | aantallen plekken, missies, klussen, wijken, vervoer per lidmaatschap; echte beelden voor de tab Pixelstad; besluit over de naam Maashaven | teksten van de tab Pixelstad |
| 06 Personage | aantallen kleding en stijlen, voorbeeldpersoon 3 voor de banner | tekst over kleding |
| 07 Casino | `casino-data.js`, limieten per lidmaatschap, achterzaal voor iedereen (besluit 2), pauzes en grenzen | casinopagina’s, 18+-scherm |
| Verhaal | niets (bevroren); alleen de feiten in `05-verhaal.md` | uitlegpagina |

## Bouwvolgorde

1. **Teksten en controle**: `site/teksten.js`, `site/hulp-data.js`, `site/feiten.js`, `teksten/regels.js`, `scripts/site-check.js`.
   De controle draait vanaf dag één.
2. **Raamwerk**: sjabloon met kop, tabbalk en voet; `server/routes/site.js` met routetabel en doorverwijzingen;
   `site-kern.css` en `site.css`; woordmerk, favicon en manifest.
3. **Pagina’s** in deze volgorde: `/`, `/lidmaatschap`, `/hulp`, `/spel`, `/klussen`, `/casino`, `/families`, `/verhaalmodus`,
   `/pixelstad` (de laatste met de beelden van de nieuwe stad).
4. **Account**: registreren, herstelcode, inloggen, herstellen, `/account`, `/herroepen`, mails.
5. **Contact en melden**: formulier, meldknop, beheer van berichten en meldingen, statusbalk.
6. **Juridisch**: spelregels, privacy, voorwaarden, cookies, toegankelijkheid, met de gegevens van de eigenaar, na de jurist.
7. **Vindbaarheid en laadtijd**: JSON-LD, deelbeelden, sitemap, meten; budgettests.
8. **Hardop lezen**: alle gerenderde pagina’s als platte tekst (`site-check.js --tekst`) met de echte waarden ingevuld, en één
   keer hardop doorlezen met de eigenaar.

## Hoe we testen dat het af is

1. `site-check.js` geeft 0 fouten en 0 waarschuwingen op alle gerenderde pagina’s, met de OpenTaal-lijst.
2. Elke pagina geeft zonder JavaScript dezelfde koppen en teksten als met (Playwright, `javaScriptEnabled: false`).
3. Op 360 × 740 en 390 × 844 geen horizontale scroll; de actieve tab staat in beeld; de knop in de banner staat binnen het
   eerste scherm.
4. De budgetten van §7 in `npm test` (gewichtstest zonder browser plus één gedrosselde run op `/`, `/klussen`,
   `/lidmaatschap` met 20% marge).
5. Geen enkel verzoek naar een andere host; geen `aggregateRating`, `review` of `FAQPage`.
6. Registreren met vier velden, herstellen met de herstelcode, inloggen, opzeggen in twee klikken, herroepen met het juiste
   bedrag naar rato en verwijderen werken lokaal en tonen precies de teksten uit `15-account.md` en `08-lidmaatschap.md`.
7. Een speler van 17 ziet het casino niet en kan niet betalen; de dag na zijn achttiende verjaardagsmaand wel.
8. Het getal op de site verandert mee als je lokaal een rij in `LID` of een klus verandert en de server herstart.
9. Elke rij in `LID` staat in de vergelijkingstabel; geen rij waar VIP meer heeft dan High roller.
10. `/verhaal` werkt na alle wijzigingen nog (rooktest van de koers).

## Vragen voor de eigenaar

1. Bedrijfsgegevens: naam en vestigingsadres zoals bij de KvK, KvK, btw-id, e-mailadressen (hulp en privacy), telefoonnummer
   met belmomenten, eigen domein.
2. Prijzen: voorstel € 5,99 en € 7,99 per maand, jaar voor tien maanden, losse maand, proefweek. Bevestigen of kiezen.
3. Cadeaucodes ja of nee.
4. Bij de reset: blijven de accounts of begint iedereen helemaal opnieuw?
5. Reactietijd die je echt kunt waarmaken (voorstel: twee werkdagen).
6. Wie is de jurist, en wanneer kijkt hij? Zonder jurist geen eerste betaling.
7. De zin over seizoen 2 van De Bezorger.

## Bezwaar tegen de koers

Geen. Eén kanttekening bij koers §4 ("getallen uit de code"): de site haalt haar feiten nu uit de herziene ontwerpen en
straks uit de nieuwe code (`LID`, `kern/misdaden.js`), nooit uit de huidige code. Dat staat zo in besluit 1.
