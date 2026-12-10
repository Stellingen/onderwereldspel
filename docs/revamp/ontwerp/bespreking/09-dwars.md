# Bespreking 09: dwarsronde over alle vakgebieden

Secretaris van de dwarsronde. Gelezen: `BRIEF.md`, `00-koers.md`, de acht besprekingen in `bespreking/` (volledig), van de acht
ontwerpen versie 2 het wijzigingsoverzicht, de keuzes, de tabellen met getallen, de raakvlakken, de bouwvolgorde, de vragen en
het bezwaar, en dieper waar twee ontwerpen elkaar raken (01 §3 tot §15, 02 §1 tot §9, het schema, 03 §2 tot §10, 04 §0 tot §4
en §9 tot §13, 05 §1 tot §3 en §7 tot §13, 06 §5 tot §10, 07 §1 en §3 tot §7, 08 §1 tot §12 en de map `08-teksten/`). Daarnaast
de huidige `public/verhaal.html`, `public/game.html` en `server.js`, omdat het verhaal moet blijven werken.

Hoe dit stuk werkt:
- **Deel 1** zet de besluiten A tot en met K van de groepseigenaar om in wat er per ontwerp verandert.
- **Deel 2** is de lijst van alle plekken waar twee ontwerpen nog iets anders zeggen (D01 tot en met D124). Per regel: wat geldt,
  waarom, en welk document de volgende ronde aanpast. "Geldt" is bindend voor de bouw; `docs/revamp/FEITEN.md` heeft de getallen
  al zo.
- **Deel 3** noemt gaten: dingen die elk ontwerp van een ander verwacht en die niemand heeft ontworpen.
- **Deel 4** behandelt elk open punt uit de acht lijsten "Voor de groepseigenaar" met een voorstel voor het besluit.
- **Deel 5** is de werklijst per document voor de volgende ronde.

Ik heb geen ontwerp aangepast. Waar een ontwerp intern twee dingen zegt, staat dat ook in deel 2.

---

## Deel 1. De besluiten van de groepseigenaar in de ontwerpen

| Besluit | Wat het betekent voor de ontwerpen | Raakt |
|---|---|---|
| **A** Eén lancering, alles af; bouwen in mijlpalen; klikspel en server eerst; verhaal niet aangepast | Geen bèta, geen "eerste update" voor onderdelen van het casino. Het verhaal krijgt **geen kopie met aanpassingen**: de bestanden blijven waar ze staan, ongewijzigd, en de nieuwe server levert wat het verhaal verwacht (BOUWPLAN §3). Inhoud die 05 en 06 als "update 1" plannen is inhoud na de lancering, geen onaf onderdeel; bij de lancering staat er niets half. | 02, 04, 05, 06, 07, 08 |
| **B** Server beslist over alles met waarde; spelgeld in hele centen; sessiecookie; markt elke 60 s | Bezwaar tegen koers 2.5 en 2.6 van 01 en 02 is aangenomen. Alle bedragen in centen (`BIGINT`), ook in 01, 02 en het schema, die nog hele euro's schrijven. | 00, 01, 02, schema |
| **C** Leden kopen nooit kans, buit of casinokansen; geen stadsfactor; tempo 25% en 50%; inzetlimiet 1 / 1,25 / 1,5; inkomensplafonds gelijk | Stadsfactor 1,0 (01 schreef 1,2); geen HR-zaal; casinolimiet ×1,25 en ×1,5 (01 schreef ×2 en ×4). "Meer bewaarplekken": outfits 2 / 4 / 6. | 01, 03, 05, 07, 08 |
| **D** VIP € 5,99, High roller € 7,99 per maand, jaar = tien maanden, losse maand, proefweek HR 7 dagen | "Per 30 dagen" en "proefweekend" verdwijnen uit 01; geen kwartaal of "3 maanden" in 02 en het schema. Prijzen blijven een voorstel aan de opdrachtgever (vragen.md). | 01, 02, schema, 08 |
| **E** Kaart 2048 × 1536 m, pixelstijl, tien stijlregels | Staat al in 04 en 05; 06 §3.1 is de stijlgids. | 04, 05, 06 |
| **F** 60 klussen plus 12 Kroonklussen op 8 motoren, tab Klussen | Staat al in 01 v2, 05 v2 en 08 v2; 03 §9.2 noemt nog de tab Misdaden. | 03 |
| **G** Casino uit 07 v2; baccarat voor iedereen; zwart in is zwart uit; 18+ uit geboortemaand en -jaar | Alle elf spellen, het rad en het weektoernooi bij de lancering (besluit A). Witwassen via het casino alleen als kassaroute "Fiches wisselen" (07 §5.4), nooit door te spelen. | 01, 02, 03, 05, 07, 08 |
| **H** Vier velden, herstelcode, e-mail pas bij betalen; los kopen via iDEAL zodra er een contract is; daarvoor toekennen en cadeaucodes | Fase 0 bij de lancering als er geen contract is, fase 1 (los kopen) zodra het er is, abonnement met incasso daarna. | 01, 02, 08 |
| **I** Geluid aan op 60% met knop in beeld; licht thema bij de lancering, donker standaard; `€ 250` met vaste spatie | Sluit vraag 1, 2 en 3 van 03. | 03, 07, 08 |
| **J** Echte plaats- en wijknamen worden verzonnen; families en buurten nooit naar afkomst | Ook de stadsdelen (Grachtengordel, Domstad en Maashaven zijn echte namen of bijnamen), de klusnamen van 01, de winkelnamen van 06 en de families van 01. Definitieve namen in FEITEN §7. | 01, 03, 04, 05, 06, 08 |
| **K** Oudste toestellen iPhone XR en Android-middenklasse 2020 met 4 GB | `{apparaat_min}` in 08 ligt vast; 04 vraag 1 is gesloten. | 04, 08 |

---

## Deel 2. Tegenstrijdigheden

Afkortingen in de kolom "Zegt wie": 01 tot 08 zijn de ontwerpen versie 2, "b01" tot "b08" de besprekingen, "sch" het schema
`02-techniek-schema.sql`, "T08" de map `08-teksten/`.

### 2.1 Verhaal, mappen en bestanden

| # | Onderwerp | Zegt wie | Geldt | Waarom | Aanpassen in |
|---|---|---|---|---|---|
| D01 | Verhaal bevriezen | 02 §0.1, §1.3, bouwstap 2: kopie naar `public/verhaal/` met vijf aanpassingen en een API `/api/verhaal/*`; 04 raakvlak "bevroren kopie"; 05 §12 en 06 §9 "eigen kopie"; 00 koers 2.1 | **Geen kopie.** De verhaalbestanden blijven op hun plek en worden niet gewijzigd. De server levert de oude adressen en antwoordvormen (BOUWPLAN §3). | Besluit A: niet aanpassen. Een kopie met vijf wijzigingen is een aanpassing. | 00, 02, 04, 05, 06 |
| D02 | Oude bestanden weghalen | 02 §1.2 (`state.js`, `ui.js`, `main.js` enz. weg; "na de lancering zijn `public/js/` en `public/css/` leeg en worden ze verwijderd"); 07 bouwstap 8 (casino-bestanden uit `public/js` weg) | **Alles onder `public/js/`, `public/css/` en `public/stad/` blijft staan, ongewijzigd.** Nieuwe code laadt het nooit; een test bewaakt beide. | Het verhaal laadt de 72 scripts en 26 stylesheets uit de lijst van `/game`, plus 5 eigen stylesheets en 49 stad- en verhaalscripts (`verhaal.html:66-80`). | 02, 07 |
| D03 | `ow_token` opruimen | 02 §7.4 punt 6: de opstartcode wist `ow_token` | **Nooit wissen.** `ow_token` wordt de verhaalsleutel (BOUWPLAN §3.3). | Zonder `ow_token` stuurt het verhaal je naar inloggen (`verhaal.html:44`). | 02 |
| D04 | Statische mappen | 02 §1.1: `express.static` alleen `fonts img media icons audio verhaal stad` | Ook `js`, `css` en `stad/vendor` blijven geserveerd, met `no-cache` en ETag. | Het verhaal vraagt `/js/…`, `/css/…` en `/stad/vendor/three.module.min.js`. | 02 |
| D05 | CSP op `/verhaal` | 02 §8.5: "geen `'unsafe-eval'`, nergens", overgangsbeleid met nonce op `script-src-elem` | `/verhaal` krijgt een eigen ruim beleid: `script-src 'self' 'unsafe-inline' 'unsafe-eval'`, stijlen en fonts ook van Google Fonts. Alleen op die ene pagina. | `verhaal.html` heeft een inline script zonder nonce, laadt Google Fonts en `stad-cars.js:128` gebruikt `new Function`. Niets daarvan mag veranderen. | 02 |
| D06 | API van het verhaal | 02 §1.3: `/api/verhaal/ik`, `/stand`, `/sessie`, `/versie`, `/ranglijst`, `/signaal`; 01 §15 en 02 §1.2: `/api/flag` weg | De oude adressen blijven bestaan voor het verhaal: `GET /api/me`, `GET` en `POST /api/state`, `GET /api/session`, `GET /api/version`, `POST /api/flag` (204), `GET /api/leaderboard`, `POST /api/redeem` (410). Alleen met de verhaalsleutel, niet met de sessiecookie. | De verhaalbestanden roepen precies deze adressen aan met `Authorization: Bearer`. | 01, 02 |
| D07 | `/game` als bron van de scriptlijst | 02 §2.4: `/game` zonder sessie geeft 302 | Een `fetch` naar `/game` (`Sec-Fetch-Dest: empty`, of zonder die kop een `Accept` zonder `text/html`) krijgt de bevroren lijst `server/verhaal/game-lijst.html`; een navigatie krijgt het nieuwe klikspel. | Het verhaal knipt `const files=[…]` en de `<link>`-regels uit het antwoord van `/game` (`verhaal.html:66`). | 02 |
| D08 | Map van de nieuwe stad | 02 §1.1: `public/stad/` (nieuwe stad); 04 §1: `public/stad2/` | **`public/stad2/`** | `public/stad/vendor/` is van het verhaal. | 02 |
| D09 | Plek van de spelregels als data | 01 §13 en bouwstap 1: `public/js/kern/regels.js`; 08 §9 en T08/08-lidmaatschap: `kern/regels.js`; 02 §1.1: `gedeeld/regels/` | **`gedeeld/regels/*.js`**, met `LID` in `gedeeld/regels/lid.js` | `public/js/` is bevroren; `gedeeld/` laadt in Node en browser. | 01, 08, T08 |
| D10 | Plek van de sitecode | 08 §1 en §12: `public/js/site/`; T08/09-hulp: `public/js/site/hulp-data.js`; 02 §1.1: `public/site/` | **`public/site/`** voor sjablonen, css en gedrag; `gedeeld/site/` voor `teksten.js`, `hulp-data.js` en `feiten.js` | Zelfde reden; feiten worden ook door de server gelezen. | 08, T08 |
| D11 | Plek van de tekstregels | 03 §7: `public/js/teksten/woorden.js` en `regels.js`; 08 §12: `public/js/teksten/regels.js` | **`gedeeld/teksten/regels.js`** (één bestand voor `tekst-check.js` en `site-check.js`) | Zelfde reden. | 03, 08 |
| D12 | Bestanden van het personage | 06 bouwvolgorde: `persoon-model.js`, `persoon-catalogus.js`, `pages/kast.js`, `pages/winkel.js`, `css/persoon.css`, `mg-core.js`; 02 §5: `gedeeld/persoon/persoon.js`, `klik/src/persoon/*`, `klik/src/paginas/*`, `klik/src/mg/` | **02**: model en catalogus in `gedeeld/persoon/`, tekenaars in `klik/src/persoon/`, kast en winkel in `klik/src/paginas/`, 3D in `public/stad2/src/wezens/` | Eén mappenindeling (BOUWPLAN §2). | 06 |
| D13 | Serverbestanden van de economie | 01 bouwvolgorde: `server/grootboek.js`, `server/klus.js`, `server/markt.js`, `server/{bank,witwas,dag,…}.js`, `public/js/pages/*`, `scripts/test/regels.test.js` | **02**: `server/lib/boek.js`, `server/routes/<naam>.js`, `server/lib/markt.js` met `server/taken/markt-tik.js`, `klik/src/paginas/*`, `tests/eenheid/` | 02 heeft de indeling; 02 noemt dit zelf in zijn raakvlakken. | 01 |
| D14 | Bundelen van de stad | 04 §0.1 en bezwaar: ES-modules met een esbuild-bundel; 02 §2: de server bundelt zelf (IIFE achter elkaar), "geen nieuwe afhankelijkheden"; 02 §2.1: `/stad` laadt `kern` + `stad` | De stad bundelt met **esbuild als vaste ontwikkelafhankelijkheid** (niet geminificeerd), in de buildstap op Railway; uitvoer niet in git. `/stad` laadt de `kern`-bundel van 02 als gewoon script en daarna `stad2.<hash>.js`. | ES-modules zijn niet achter elkaar te plakken; de bouwschets en de worker van 04 hebben ze nodig. BRIEF staat bundelen toe, minificatie niet. | 02, 04 |
| D15 | Opstarten van de stad | 04 §2.4: `/api/me`, `/api/state`; 02 §2.4: opstartgegevens in de HTML, opslaan via `/api/spel/bewaar` | **02**: de server vult `stad2/stad.html` met hetzelfde `opstart`-blok als `/game`; opslaan van `S.stad` via `/api/spel/bewaar`. | `/api/me` en `/api/state` zijn van het verhaal (D06). | 04 |
| D16 | Wat in `S.stad` mag | 05 §12: `wijk` (respect, bezit), `crew`, `zak`, `kroonRep`, `proef`, `schuil`, `maand`; 02 §3.1: `S` bevat niets wat geld, xp, tijd of bezit raakt | In `S.stad` alleen plek, voertuigpositie, camera, missiestap, gevonden dingen en instellingen. Wijken, respect, crew, schuilplaatsen, Kroonreputatie, proefrit, proefweek en maandvoortgang gaan naar servertabellen (migratie van pakket M6-01). | Wijken leveren beschermgeld, de proefweek geeft een lidmaatschap, crew neemt delen van een kraak over: dat heeft waarde. | 02, 05 |
| D17 | Poort van `/stad` | 02 §6.6: alleen bij `tier ≥ 1`, anders naar `/game/lid`; 05 §11.3: proefrit voor gratis spelers en kijkmodus | De server laat ook een gratis speler binnen met een open proefrit (`stad_proef.rit = 'bezig'`), alleen in Tunnelbuurt en Stationskwartier. De kijkmodus is een filmpje in het klikspel, geen toegang. | Beide willen hetzelfde; 02 had de proefrit niet gezien. | 02 |
| D18 | Waar de proefweek staat | 05 §12: `S.stad.proef.week`; 02 §6.6: `lid_periode` is de enige bron van tier | **`lid_periode`** met bron `proef`, plus `accounts.proef_gebruikt` | Eén bron van tier. | 05 |
| D19 | Doel zonder sessie | 02 §2.4: 302 naar `/start`; 08 §1: `/start` stuurt met 301 naar `/registreren` | 302 naar `/inloggen?terug=<pad>` | Wie een speladres opent heeft meestal al een account. | 02 |
| D20 | Inloggen vanuit het verhaal | 08 §1: `/?login=1` met 301 naar `/inloggen` | `/?login=1` (ook met `&verlopen=1`) met een geldige sessie: 302 naar `/verhaal/start`; zonder: 302 naar `/inloggen?terug=/verhaal/start` | Het verhaal stuurt daarheen als `ow_token` ontbreekt of verlopen is; daarna moet de sleutel opnieuw gezet worden. | 08 |
| D21 | `Clear-Site-Data` bij uitloggen | 02 §8.1: `"cookies"` | Alleen `"cookies"`, nooit `"storage"`; bij uitloggen trekt de server de verhaalsleutels in. | `"storage"` wist ook `localStorage`, en daarmee `ow_token` en wat het oude verhaal lokaal bewaart. Intrekken op de server is genoeg. | 02 |

### 2.2 Geld, schema en API

| # | Onderwerp | Zegt wie | Geldt | Waarom | Aanpassen in |
|---|---|---|---|---|---|
| D22 | Eenheid van spelgeld | 01 §1 "hele euro's"; 02 §7.1 en sch regel 4 "BIGINT in hele euro's, plafond 1e15"; 02 §6.5 `uit = min(floor(inzet × x), plafond)`; 07 §2 en b07 §22: centen | **Centen** (`BIGINT`) in `tegoed`, `grootboek`, `casino_ronde` en elke bedragkolom; plafond 1e17 cent. Inzet in het casino in hele euro's. Weergave rondt af volgens 03 (`OW.geld`). | Besluit B; het casino kan niet zonder (3:2 op € 5, baccarat Bank). | 01, 02, sch |
| D23 | Rekening `fiches` | 01 §14.1 (`saldo.rekening` met `fiches`); 02 §3.1 (`T.tegoed.fiches`); sch (`tegoed.fiches`, `grootboek.munt`, `casino_ronde.munt`) | **Weg.** Inzet gaat van `zwart` of `bank`; witwassen bij de kassa loopt via `witwas`. | 07 §4.6 en besluit G. | 01, 02, sch |
| D24 | Tabelnamen en sleutels | 01 §14.1: `saldo`, `speler_id`, `positie`, `bezit_spul`, `zaak`, `pand`, `auto`, `markt_coin`, `abonnement`; sch: `tegoed`, `account_id`, `markt_positie`, `bezit` (met soort), memecoins in `markt_fonds`, `abonnementen` + `lid_periode` | **Het schema van 02.** 01 §14.1 wordt een verwijzing naar het schema plus de tabellen van migratie 020-029 (families, dagdoelen, contracten, seizoen, dealen). | Eén schema; 02 heeft het getest op MariaDB 10.11. | 01 |
| D25 | Leeftijd in het account | sch: `leeftijd_ok_op`, `volwassen_ok_op`; 07 §4.6 en 08 §8: `geboren DATE` (dag 1) | **`accounts.geboren DATE`** (eerste van de maand); 16+ en 18+ rekent de server daaruit. | Besluit H en G; met alleen twee tijdstippen kun je een fout niet herstellen. | sch, 02 |
| D26 | Ontbrekende accountkolommen | 08 §8 en raakvlakken: `herstel_hash`, `geboren`; b08 punt 9: `ranglijst_uit`; 06 §5.5: straatnaam met unieke sleutel; 05: proefweek één keer | Erbij in migratie 001: `herstel_hash`, `geboren`, `ranglijst_uit`, `straatnaam`, `straatnaam_sleutel` (uniek), `proef_gebruikt`. Tabellen van 08: `berichten`, `meldingen_speler`, `hulp_zoek`, `hulp_stem`, `site_teller`, `site_registratie`. | Zonder deze kolommen kunnen 06 en 08 niet bouwen. | sch |
| D27 | Soorten sessie | sch: `sessies.soort ENUM('spel','beheer')` | Plus `'verhaal'` (sleutel voor `ow_token`, 30 dagen, alleen de verhaaladressen) | BOUWPLAN §3.3. | sch |
| D28 | Plannen | 02 §6.6 en sch: `vip_m`, `hr_m`, `vip_3m`, `hr_3m`, "1 of 3 maanden"; 08 §9: per maand, één maand, jaar | **`vip_maand_los`, `hr_maand_los`, `vip_jaar_los`, `hr_jaar_los`** (fase 1), **`vip_maand`, `hr_maand`** als abonnement (fase 2). Geen 3 maanden. | Besluit D: geen kwartaal. | 02, sch |
| D29 | Herroepen | 02 §6.6 "volledige terugbetaling" en test "herroepen betaalt alles terug"; 08 §9: terug naar rato | **Naar rato** volgens de formule in 08 §9; de jurist toetst. | 08 volgt het consumentenadvies; de knop blijft gelijk. | 02 |
| D30 | Coulance na een mislukte incasso | 02 §6.6: 7 dagen; 08 §4: `{coulance_dagen}` voorstel 3 | **7 dagen** (fase 2) | Advies 07 van techniek, dat de incasso plant. | 08 |
| D31 | Sessieduur | 02 §8.1: 30 dagen vast, 7 dagen stil; 08 §8: nieuwe sessie na 7 dagen gebruik, hooguit 180 dagen na het laatste echte inloggen | **Stil verlopen na 7 dagen; bij gebruik na meer dan een dag stil vernieuwd; hooguit 180 dagen na het laatste wachtwoord.** | Beide willen niet steeds opnieuw inloggen; 08 is de betere ervaring, 02 de grens bij stilte. | 02, 08 |
| D32 | Rem op registreren | 02 §8.4: 5 per uur per IP; 08 §8: 10 per uur per IP (/64) en 200 per uur voor de hele site | **08** | Scholen en gezinnen delen één IP; de grens voor de hele site vangt de rest. | 02 |
| D33 | Overslaan van een klus | 01 §14.2: `POST /api/klus {klus, overslaan:true}`; 02 §6.2: `POST /api/klus/overslaan` | **`/api/klus/overslaan`** | 02 heeft de routes. | 01 |
| D34 | Velden van de klus-API | 01 §14.2: `duurMs`, antwoord `{ticket, zaad, nu, energie}` en `{uitslag, saldi, bronnen, wacht_tot}`; 02 §6.2: `duur_ms`, `{ticket, zaad, nu, tegoed}` en `{uitslag, tegoed, wacht_tot}` | **02** | Eén contract; `tegoed` bevat saldi en bronnen. | 01 |
| D35 | Klok in de browser | 01 §1: `nu() = Date.now() + verschil`; 02 §3.6: `performance.timeOrigin + performance.now() + verschil` | **02** | Loopt niet mee als iemand de klok verzet (b02 §8). | 01 |
| D36 | Handelen op de markt | 01 §9.4: `POST /api/markt/order`, afwijking 1%, 1 order per 2 s; 02 §6.4: `POST /api/markt/handel`, 2%, 30 per minuut | **`/api/markt/handel`, 2%, 30 per minuut** | De server handelt altijd tegen de koers van dat moment; de marge beschermt alleen de speler tegen een verrassing, en bij crypto geeft 1% te vaak "nog eens?". | 01 |
| D37 | Grens van witwassen | 01 §10 en test 8: ontvangen ≤ 0,88 × ingelegd (minstens 12%); 02 §6.2: ≤ 0,90 × ingelegd | **0,88** | Besluit van b01 §9 (nooit onder 12%). | 02 |
| D38 | Witwasroute via het casino | 01 §10 route 3: 12% kassaheffing op fiches gekocht met zwart, dagplafond 0,5 × I(r); 01 raakvlakken idem; 07 §5.4: "Fiches wisselen" bij de kassa, 12%, 30 min × L, plafond `min(20 × verwacht verlies vandaag, 0,5 × I(r) × lidK)` | **07 §5.4** | Besluit G: wie zwart inzet, wint zwart; het casino wast alleen aan de kassa, en het plafond aan het verwachte verlies voorkomt dat het een wasstraat wordt. | 01 |
| D39 | Codes voor lidmaatschap | 01 §11: "Weg: VIP via code", codes alleen geld of cosmetisch; 02 §6.7: promocode `lid` tot 7 dagen, cadeaucodes | **02**: promocodes `lid` tot 7 dagen, cadeaucodes voor elk lidmaatschap | Besluit H: tot er een betaalcontract is werken cadeaucodes. | 01 |
| D40 | Casino-afstemming | 02 §6.5: `grootboek` + `casino_ronde` per account en munt; 07 §4.6: per kleur, `tegoed = Σ grootboek + Σ (uit − inzet)` | **07** (per kleur, tot op de cent) | Kleur per ronde (besluit G). | 02 |

### 2.3 Lidmaatschap en menukaart

| # | Onderwerp | Zegt wie | Geldt | Waarom | Aanpassen in |
|---|---|---|---|---|---|
| D41 | Inzetlimiet casino | 01 §13 en raakvlakken: ×1 / ×2 / ×4; 08 §4: open (×1,5 / ×3); b08 punt 1: ×1 / ×1,5 / ×2; 07: ×1 / ×1,25 / ×1,5 | **×1 / ×1,25 / ×1,5** | Besluit C. | 01, 08 |
| D42 | High roller-zaal of achterzaal | 01 §13 "High roller-zaal in het casino: ja"; 03 §4.6 dicht spel met chip "High roller" en "een extra tafel" | **Geen.** Alle spellen en tafels voor iedereen. | Besluit G. | 01, 03 |
| D43 | Outfits bewaren | 01 §13 en raakvlakken: 1 / 3 / 6; T08/08-lidmaatschap rij: 1 / 3 / 6; 05 §11.2: HR "3 outfitsets" in de telefoon; 06 §6.8: 2 / 4 / 6 | **2 / 4 / 6**; in de stad dezelfde aantallen | Besluit C ("meer bewaarplekken") en b06: nu een outfit per klussoort telt, is één plek te weinig voor een gratis speler. | 01, 05, T08 |
| D44 | Prijsperiode | 01 §13: "per 30 dagen" | **Per maand** (kalendermaand) | Besluit D. | 01 |
| D45 | Proef | 01 §3.1, §13 en vraag 3: proefweekend van 48 uur vanaf dag 3 en rang Sjacheraar | **Proefweek van 7 dagen**, één keer per account, zelf te starten vanaf Sjacheraar; ongevraagd aangeboden pas vanaf dag 3 | Besluit D; de regel "lidmaatschap de eerste 3 dagen niet ongevraagd" (01 §13) blijft. | 01, 05 |
| D46 | Plekken in de stad | 01 §13: VIP 50, HR 60; 08 §4: `{stad_plekken_vip}` 50, `_hr` 60, `_extra` 10 | **VIP 58, HR 68 plus 6 achterkamers, verschil 10** | 05 v2 telde ze opnieuw (b05 §5). | 01, 08 |
| D47 | Dagelijkse inhoud in de stad | 01 §13: dagklussen 3 / 4 + 1 HR-dagklus, weekklussen 2 / 3 | **05 §4.2**: één lijst dagdoelen (3 voor iedereen, tot 2 als stadsvariant), HR de Kroonklus van de dag en het Kroon-contract | Meer doelen is meer geld per dag (b01 §12). | 01 |
| D48 | Wat een gratis speler van de stad ziet | 01 §13: "rondje van 3 minuten (en proefweekend)"; T08/08-lidmaatschap: "Toegang: proefweek"; 05 §11.3: kijkmodus 60 s, proefrit, proefweek | **05** | Het meest uitgewerkt en past bij besluit D. | 01, T08 |
| D49 | Trein in de stad | 01 §13: VIP "trein € 25", HR gratis | **05 §8**: `1 × W(r)` per rit, HR gratis; watertaxi idem | Geen vaste bedragen buiten `W` (01 §0.1). | 01 |
| D50 | Stadsfactor en prestatie | 01 §0, §6.4, raakvlakken en test 9: buit × 1,2 × prestatie (1,1 / 1,0 / 0,85), regel ≤ 1,25 × klikspel | **Geen factor (1,0) en geen prestatievermenigvuldiger.** Prestatie loopt via de missiescore `s` van 05 §3.1. Test: buit per energiepunt in de stad bij gemiddeld spel binnen 5% van het klikspel (05 test 2). | Besluit C. | 01 |
| D51 | Label op de High roller-kaart | 03 §4.9: lint "Beste keuze"; 08 §9 en b08: "Alles erin" | **"Alles erin"** | "Beste keuze" is een oordeel zonder grond (consumentenrecht, b08 §9). | 03 |
| D52 | Na afloop: meer outfits of auto's dan Gratis toelaat | 08 §9: open, "beslist ontwerp 01"; 01 en 05 zeggen niets voor HR → gratis | **Niets verdwijnt.** Outfits boven 2 blijven bewaard en zijn te dragen maar niet te wijzigen; auto's boven 4 blijven in de garage staan, je koopt er pas weer een bij als je onder het maximum zit. | Afloop kost nooit iets (05 §11.1 regel 5). | 01, 08 |
| D53 | Kisten | 03 §3.1 en §4.7: Uitrusting met tab Kisten "(VIP en HR) met de kans per zeldzaamheid"; 01 §11: kisten weg; 07: wapenkisten weg | **Geen kisten.** Uitrusting heeft de tabs Kleding en Wapens. | Een kist met kans per zeldzaamheid is een lootbox; besluit C. | 03 |
| D54 | Ranglijsten | 03 §4.8: Week en Altijd, filter Gratis / VIP / High roller / Alles; 02 §6.8: per tier en totaal; 01 §11: Seizoen, Altijd, Week, Vermogen, Families, één filter "alleen gratis", rivalen in een eigen paneel | **01 §11** | Ontwerp 01 is eigenaar van de regels; geen lijst per lidmaatschap (b01 §13). | 02, 03 |
| D55 | Upgrade van VIP naar High roller | 01 §13 en 02 §6.6: direct, verschil naar rato via incasso (fase 2) | In fase 1 (los kopen): bij het kopen van High roller worden de resterende VIP-dagen omgerekend naar High roller-dagen (× 5,99 / 7,99, naar beneden afgerond). In fase 2 zoals 02. | Zonder incasso is er geen naar-rato-afschrijving. | 02, 08 |
| D56 | Rijen van de vergelijkingstabel | 08 §9: elke rij van `LID` staat in de tabel van 25 rijen; T08 mist depositoplekken, garage, kijkmodus en proefrit | De tabel volgt `LID` in FEITEN §3; de test van 08 §12 bewaakt het | Anders faalt de eigen test van 08. | T08 |

### 2.4 Regels van het klikspel

| # | Onderwerp | Zegt wie | Geldt | Waarom | Aanpassen in |
|---|---|---|---|---|---|
| D57 | Overslaan bij de eerste klus | 01 §3.1: "Geen Overslaan bij de eerste klus"; 03 §4.10 en §8: Overslaan bij elk spel; b03 vraag 3 | **Altijd overslaanbaar.** Het tipvak in het klusblad duwt naar spelen. | Toegankelijkheid (wie niet snel kan reageren zit anders vast); de vloer van 90% tot klus 5 maakt het verschil klein. | 01 |
| D58 | Achtergrond in de kansformule | 01 §6.2: geen term; 06 §7 en b06 vraag 2: term `achtergrond (0..4, alleen op die klussoort)` buiten het kledingplafond | **06** | Anders verdwijnt het nadeel in een vol plafond. | 01 |
| D59 | Achtergrond wisselen | 01 §3.1: "eerste 7 dagen één keer gratis"; 06 §7: 72 uur onbeperkt gratis, daarna 1 × I(r) wit, eens per 30 dagen, werkt na 24 uur | **06** | Een beginner kiest op minuut 7 zonder het spel te kennen. | 01 |
| D60 | Outfit wisselen | 01 §5: "telt mee na 60 s"; 06 §6.8: 60 s, vastgelegd bij de klusstart, zaken per uur met de outfit die het langst aan was | **06** | Sluit ook route 34 bij de kas (b06 §5). | 01 |
| D61 | Woord voor de treden binnen een rang | 01 §3: "level", "Level k", "levels 1-5"; 03 §7 en 08 §5.5: "stap 3 van 5", "niveau" alleen voor vaardigheden en zaken | **Spelerstekst: "stap"**; in code mag `level` blijven | Woordenlijst (FEITEN §9). | 01 |
| D62 | Eerste scherm | 01 §3.1: "dashboard verschijnt" | **Start** | Woordenlijst. | 01 |
| D63 | Het woord "speldag" | 01 §1 en §11 (afgeschaft), 04 M5 "een hele speldag", 07 §1 en §2.12 "per speldag", 02 §6.2 "3 gemiste speldagen" | **"dag"**; de zichtbare klok in de stad heet "speltijd" | Er is geen speldag meer; 08 zet het woord op de verboden lijst. | 02, 04, 07 |
| D64 | Buitenland | 01 §6.1: klussen in Antwerpen, Londen en Genève; 01 §9.9: bestemmingen Antwerpen, Londen, Genève, Dubai, "vier klussen vragen het"; 05: twee reis-sets (Kluiszaal, Landhuis) | **Twee bestemmingen: de Kluiszaal en het Landhuis.** Klussen `antwerpen` en `geneve` spelen in de Kluiszaal, `londen` in het Landhuis; Dubai vervalt. Inkoop voor dealen en smokkel in beide. | Besluit J; 01 telt zelf vier klussen waar er drie zijn. | 01 |
| D65 | Minigame-parameters | 01 raakvlakken en 02 §4.5: vensters, `minDuur` en de formule voor `s` per spel komen "uit het minigame-ontwerp"; 08 §4: `{aantal_minigames}` "ontwerp 04" | Er is geen minigame-ontwerp (zie deel 3, G1). **De tabel komt in pakket M1-08** (`gedeeld/mg/tabel.js`) en `{aantal_minigames}` uit het register van `MG`. | Gat. | 01, 02, 08 |
| D66 | Familiebronnen | 02 §7.1: "migratie 002 (ontwerp 01 en families)"; 02 raakvlakken "Families" als eigen ontwerp | Families zijn van **01 §11**; tabellen in migratie 020-029 | Er is geen families-ontwerp. | 02 |

### 2.5 Casino

| # | Onderwerp | Zegt wie | Geldt | Waarom | Aanpassen in |
|---|---|---|---|---|---|
| D67 | Aanbod bij de lancering | 07 §1 en bouwvolgorde: negen spellen en het rad, Videopoker, Baccarat en weektoernooi in de eerste update; 08 §4: `{aantal_casinospellen}` 10 | **Alle elf spellen, het rad en het weektoernooi bij de lancering** (81 bd) | Besluit A en G; baccarat is uitdrukkelijk genoemd. | 07, 08 |
| D68 | Afronden van open rondes | 02 §6.5: blackjack "alles staat", Hold'em passen, Mijnenveld uitbetalen | **07 §4.5**: de bank speelt af met de beste keuze zonder extra inzet; Hold'em met de vuistregel; Mijnenveld betaalt uit | Eerlijker voor de speler (b07 §4, §7). | 02 |
| D69 | Hoogvlieger | 02 §6.5: "na de knal altijd verloren", knalbericht meteen | **07**: venster W = klem(rtt_p90 / 2 + 80 ms, 150, 500 ms), knalbericht pas daarna | Een eerlijke speler met 200 ms vertraging krijgt anders 93,9% in plaats van 97% (b07 §11). | 02 |
| D70 | Kaartlimiet, cashback, kaartgeld | 02 §6.5 ("inzet ≤ kaartlimiet", "verdenking, kaart en cashback volgens het casino-ontwerp"); 01 raakvlakken "cashback ≤ 50% van het huisvoordeel" | **Bestaan niet.** De kaart geeft gemak en uiterlijk, punten hooguit 30 per dag. | 07 §5.2, besluit C. | 01, 02 |
| D71 | Schema van het casino | sch: `casino_ronde.munt`, geen kleurkolommen, geen `casino_speler`; 07 §4.6: `inzet_wit`, `inzet_zwart`, `uit_wit`, `uit_zwart`, `saldo_wit_na`, `saldo_zwart_na`, `soort`, `UNIQUE (zaad_id, nonce)`, `casino_zaad.soort`, `casino_speler`, `casino_speler_dag`, `casino_week` | **07 §4.6** in migratie 001 | Besluit G (kleur per ronde). | sch |
| D72 | Casino in de stad | 05 raakvlakken: spellen in Casino Royaal, De Kroon en De Gouden Draak, "salon privé"; 05 §4.2: zondag pokeravond in De Kroon (HR) | In de stad speel je het casino in **Casino Royaal en De Gouden Draak** (VIP en HR), met dezelfde module en limieten. De Kroon heeft geen eigen casinospellen; de pokeravond is in Casino Royaal. Geen salon privé. | Besluit G: geen ruimte met spellen alleen voor leden van een hogere soort. | 05, 07 |
| D73 | Achtergrond Croupier | 06 §7: kaartpunten × 1,5 en een vierde uitdaging per dag | **Vervalt.** 06 kiest een regel buiten het casino; voorstel: boete bij een mislukte fraudeklus 25% lager. Balanscontrole opnieuw. | 07 §6: punten, uitdagingen en rad voor iedereen gelijk. | 06 |
| D74 | Tabnamen in het casino | 03 §3.1: Spellen · Casinokaart · Grenzen; 03 eigen regel: labels ≤ 9 tekens; 07 §3.1: filtertabs Alles · Slots · Snel · Tafels en "⋯" met Mijn kaart, Statistieken, Je grenzen, Pauze | Onderdelen van de plek Casino: **Spellen · Kaart · Grenzen**; binnen Spellen de filters van 07; Statistieken en Pauze onder Grenzen | "Casinokaart" is 11 tekens. | 03, 07 |
| D75 | Rem per ronde | 02 §8.4: `ronde` 4 per s; 07: 1,0 s van start tot start per account, Hoogvlieger 4 s, Mijnenveld 2 s | **Beide**: de spelregel van 07 geldt, de technische rem van 02 blijft eronder als vangnet | Geen echte botsing; 02 moet de spelregel wel noemen. | 02 |
| D76 | Bedrag in een casinotekst | 07 §7: "Netto vandaag: −€12.400 spelgeld" | `−€ 12.400` met vaste spatie | Besluit I, 03 §3. | 07 |

### 2.6 Pixelstad en engine

| # | Onderwerp | Zegt wie | Geldt | Waarom | Aanpassen in |
|---|---|---|---|---|---|
| D77 | Hoogte Noorderkerktoren | 04 §4 en b04 §20: 85 m; 05 §1.6: 80 m; b05: 80-85 m | **85 m** | De engine heeft één getal nodig; 04 en advies L kozen 85. | 05 |
| D78 | Bakenmist | 04 §0, §5.6 en b04 §5: 0,3 × de stadsmist; 05 §1.6 en b05 §3.6: 0,25 | **0,25** | b05 rekende het door (1 km 34% mist, 1,5 km 61%); een toren die je op 1,5 km niet leest is geen kompas. | 04 |
| D79 | Breedte boulevard | 04 b04 §7 en §15: 38 m; 05 §1.2: Maasboulevard 39 m | **38 m** | A05 telde de stroken op; 39 had geen opbouw. | 05 |
| D80 | Lengte van mensen | 04 §4: 1,65 tot 1,95 per spec; 06 §1.2: m 1,71 tot 1,89, v × 0,93, n × 0,965 (dus 1,59 tot 1,89) | **06** | 06 is eigenaar van het model (`PERSOON.SKELET`). | 04 |
| D81 | Aantal snitten in 3D | 04 raakvlakken: `SNIT3D` met 54 snitten | **85 bij de lancering, 113 na de eerste update**, uit de catalogus | 06 v2 telde opnieuw. | 04 |
| D82 | Naam van de toren in tekst | 04 §4, §10 ("klokkenspel van de Domtoren"); T08/04-pixelstad ("de Domtoren in het midden", "de Domtoren boven alles uit") | **De Wachter** | Besluit J. | 04, T08 |
| D83 | Woningen in de stad | 01 §9.9: 8 woningen van Onder de brug tot Landgoed; 05 §7: zes adressen met andere namen ("slaapplek onder het Ring-viaduct", "kamer Soendabuurt", …) | **De 8 namen van 01**, elk met een adres in de stad; 05 vult de twee ontbrekende in | 01 is eigenaar van bezit. | 05 |
| D84 | Kroonklus in een HR-hotel | 05 §3.5: "Hotel Amstelhof" | **Hotel Amelhof** | Amstelhof is een echt gebouw (besluit J). | 05 |
| D85 | HUD in de stad | 03 §3.5 en §9.1: meldingen onderin, "zelfde vakken, sterren en meldingen als het klikspel"; 05 §10: meldingen en opdrachtregel bovenin | **In de stad bovenin (05), in het klikspel zoals 03; plaat van 90% in beide** | Onderin is in de stad duimgebied (b05 §9). | 03 |
| D86 | Stadwinkels bij de lancering | 06 §6.6: Nachtmarkt, Atelier Lupo (HR) en Boetiek Van Lennep als winkels; 05 §2.1 en §13.2: Nachtmarkt, Boetiek en Atelier Lupo in update 1 | **05**: bij de lancering Dijkmarkt, Maatwerk en Grachtwerk; de andere drie in update 1. Elk stuk met effect is in het klikspel te koop, dus niemand mist een effect. | Besluit A: wat er staat is af. | 06 |
| D87 | Naam van een merk | 06 §6.4: merk "Nachtwacht" (Dievenpak); 01 familie "De Nachtwacht" | Merk wordt **Nachtuil** | Twee dingen met dezelfde naam in één spel. | 06 |

### 2.7 Namen (besluit J)

| # | Onderwerp | Zegt wie | Geldt | Aanpassen in |
|---|---|---|---|---|
| D88 | Stadsdelen | 01, 03 §9.1, 04 §0.3, 05, T08: Grachtengordel, Domstad, Maashaven | **Grachtenring, Werfstad, Maasoever** (FEITEN §7.1). Ids in code (`ams`, `utr`, `rdam`) blijven. | 01, 03, 04, 05, 08, T08 |
| D89 | Wijken en plekken met een echte naam | 05 §1.2: Domkwartier, Soendabuurt (verwijst naar Lombok, een buurt die bekendstaat om zijn bewoners van elders), Kanaalmarkt (Kanaalstraat in Lombok), Domstation | **Torenkwartier, Tunnelbuurt, Dijkmarkt, Torenstation** | 05, 01 |
| D90 | Fondsen | 01 §9.5: Domstad Bankgroep (DBG), Maashaven Overslag (MHO) | **Werfstad Bankgroep (WBG), Maasoever Overslag (MOS)** | 01 |
| D91 | Klusnamen | 01 §6.3: Zakkenrollen op de Dam, Envelop afleveren in Noord, Villa leeghalen in Wassenaar, Kantoor leeghalen op de Zuidas, Uithalen in de Waalhaven, Juwelier in de P.C. Hooft, Wapenlading uit de Balkan, Goudtransport op Schiphol, Sigarettenlading uit Polen, Diamantroof in Antwerpen, Veilinghuis in Londen, Superjacht uit Monaco, Vrijhavenkluis in Genève, Een eigen lijn uit Zuid-Amerika, Stichting op de Kaaimaneilanden, De haven van Rotterdam | **FEITEN §5.2** (onder andere Zakkenrollen op het Damplein, Wapenlading van de vrachtboot, Sigarettenlading over de Ring, Een eigen lijn over zee). Ids blijven. | 01 |
| D92 | Panden, woekeraar, gebeurtenis | 01 §9.3 (Ome Sjors, Katendrecht), §9.7 (Transport op de A12), §9.9 (Delfshaven, Lombok, Katendrecht, Waalhaven; Kantoorpand De Zuidkant bij Maashaven terwijl De Zuidkant in 05 bij het Amsterdamse deel ligt) | **FEITEN §7.4**; Kantoorpand De Zuidkant volgt de index van de Grachtenring | 01 |
| D93 | Winkels en klinieken | 06 §5.4 en §6.6: Albert Cuypmarkt, Kalverstraat, P.C. Hooftstraat, kliniek "Amsterdam-Zuid", tatoeëerder "Rotterdam" | **Lange Markt, Schapenstraat, Lindenstraat; kliniek aan de Lindenstraat, tatoeëerder in De Haak** | 06 |
| D94 | Families | 01 §11 ("lore bestaat al"), huidige `data.js`: Kurogumi, Famiglia Colombra, Bratva Volkov, Los Halcones, Famiglia Lucchetti, Famiglia Gambrino, La Cupola, De Erven Morano, en "Jonge honden uit Amsterdam-West" | **FEITEN §7.6**: twaalf families genoemd naar wat ze doen | 01 |

### 2.8 Vormgeving en teksten

| # | Onderwerp | Zegt wie | Geldt | Waarom | Aanpassen in |
|---|---|---|---|---|---|
| D95 | Woordmerk | 03 §2.3 en §11: Big Shoulders Display 900 omgezet naar paden; 08 §2.6: brugboog, Bitter 800 als paden | **08** | Besluit 6 van de vorige ronde voor de website; één woordmerk voor spel en site. | 03 |
| D96 | Tab Spel en tab Klussen op de site | 03 §9.2: Spel met gleufhoed, tab "Misdaden" met koevoet | **08 §2.2**: Spel met `deur`, tab Klussen | Besluit F en advies merk. | 03 |
| D97 | Geluid standaard | 03 §2.8: "nog open" | **Aan op 60%**, alleen effecten, knop in beeld | Besluit I. | 03 |
| D98 | Css-budgetten | 02 §9: `klik` ≤ 180 / 30 KB, `mg` en `casino` elk ≤ 60 KB; 03 §10: `klik.css` ≤ 110 / 20 KB, `mg.css` ≤ 40 KB, `casino.css` ≤ 90 KB | **03** | 03 is eigenaar van de css en het prototype toont dat 110 haalbaar is; het casino heeft elf schermen. | 02 |
| D99 | Aantallen in de sitetekst | 08 §4: `{aantal_kleding}` 126, `{aantal_stijlen}` 9 | **184 en 10** | 06 v2. | 08 |
| D100 | `{apparaat_min}` | 08 §4: open ("2019?") | **iPhone XR of een Android-middenklasser uit 2020 met 4 GB** | Besluit K. | 08 |
| D101 | `{rang_proef}` | 08 §4: voorstel Sjacheraar; 05: rang 3; 01: rang Sjacheraar en dag 3 | **Sjacheraar** (rang 3) | D45. | 08 |
| D102 | `{startgeld}` en `{beloning_fout}` | 08 §4: open, "ontwerp 01"; 01 noemt geen van beide | **Startgeld € 100 contant** (10 × W(0)); **beloning voor een fout: een halve dag inkomen van je rang** (0,5 × I(r)), tekst zonder vast bedrag | 01 vult het in; 08 past de zin aan. | 01, 08 |
| D103 | Casino als witwasroute in de sitetekst | 08 §2 F15 en b08 punt 3: wacht op één regel | Zin: "Wat je met zwart geld inzet, win je zwart terug. Witwassen kan bij de kassa, voor 12%." | D38. | T08 |
| D104 | Verhaal op de menukaart | 01 §13: "staat niet op de menukaart"; T08/08-lidmaatschap rij "Verhaal De Bezorger, seizoen 1: ja / ja / ja" | **Rij mag blijven** als "gelijk voor iedereen" | Geen botsing in feiten, wel in vorm: het hoort in het blok "Gelijk voor iedereen". | T08 |
| D105 | Gebruikersnaam en straatnaam | 08 §8: gebruikersnaam 3-20 tekens, letters, cijfers en `_`; 06 §5.5: straatnaam 3-16 tekens met accenten, spatie, `'` en `-`, uniek op een genormaliseerde sleutel; sch: `accounts.naam VARCHAR(20)` | **Twee namen.** De gebruikersnaam (08) is alleen om in te loggen en te herstellen en is nooit zichtbaar. De straatnaam (06) is je naam in het spel, op de ranglijst en in profieladressen; bij registreren gelijk aan de gebruikersnaam, te wijzigen in de maker. | Inloggen met een naam die iedereen op de ranglijst ziet, maakt raden makkelijker; 06 en 08 houden zo elk hun regels. | 02, 06, 08, sch |
| D106 | Leeftijdsgrens van het account | 02 vraag 2: "hele spel 18+ of 16+"; 08 §8 en §11: 16+, casino en betalen 18+ | **16+, casino en betalen 18+**, ter bevestiging bij de opdrachtgever (vragen.md) | Besluit G noemt alleen het casino. | 02 |
| D107 | Cookie `ow_in` | 08 §2.3: cookie `ow_in` om "Verder spelen" te tonen; 02: niet genoemd | **Erbij**, functioneel, in de cookiepagina | Anders mist het in de privacytekst. | 02, T08 |
| D108 | Google Fonts in het verhaal | b08 punt 8: lokale fonts in de bevroren kopie; 05-privacy: geen derden in de pagina | **Het verhaal blijft Google Fonts laden** (besluit A); de privacytekst noemt het voor `/verhaal` | Vraag aan de opdrachtgever of één regel in `verhaal.html` toch mag (vragen.md). | T08 |
| D109 | "Geen nieuwe afhankelijkheden" | 02 §10: voor tests; 04: esbuild | esbuild mag als enige nieuwe ontwikkelafhankelijkheid (D14) | | 02 |

### 2.9 Planning en omvang

| # | Onderwerp | Zegt wie | Geldt | Waarom | Aanpassen in |
|---|---|---|---|---|---|
| D110 | Oude code bij de lancering | 02 §11: sectie `"oud"` leeg "binnen 4 weken na de lancering", pagina's "≥ niveau 2"; 02 §3.1 en 03 §10: "bij de lancering is de brug leeg" | **Bij de lancering leeg**: geen `OW.oud`, geen brug, vlag `overgang` uit | Besluit A; 02 spreekt zichzelf tegen. | 02 |
| D111 | Omvang van het casino | 02 §6.5 en eerdere schatting: "G" (1 tot 3 weken); 07: 81 bd | **81 bd** | Gerekend per spel (b07 §21). | 02 |
| D112 | Omvang van de stad | 05 §13: 421 bd lancering, "naast de engine"; 04: acht mijlpalen samen ±24 weken; 02 §11: "stadsmissies met de stad" | **421 bd gameplay plus ±120 bd engine**, samen de grootste post | BOUWPLAN §4. | 02 |
| D113 | Mijlpalen van de engine | 04: M1 tot M8; BOUWPLAN: M0 tot M8 voor het hele spel | De engine heet in de bouw **E1 tot E8** | Twee nummeringen met dezelfde letter. | 04 |
| D114 | Wie de minigames overzet | 02 §4.5 en §11 (G); 06 bouwstap 7 (elke minigame omzetten op het eigen personage) | **02 zet over (raamwerk, logica, `s`), 06 levert de sprites**; per spel één pakket met beide (BOUWPLAN M2) | Twee ontwerpen claimen hetzelfde bestand. | 02, 06 |
| D115 | Teksten in de stad | 05 §13: teksten nalopen 10 bd; 08: eindredactie van alle spelersteksten | Eindredactie door 08 met `tekst-check.js` op `public/stad2/src/data/*` | Eén controle. | 05, 08 |
| D116 | Verhaal-rooktest | 02 §10.5 (filter op `/verhaal/` en `/api/verhaal/*`); 04 test 11; 07 test 15; 08 test 10 | **Eén rooktest** (`tests/verhaal/rook.test.js`) met het netwerkfilter op de oude adressen (BOUWPLAN §3.6), in elke `npm test` | D01, D06. | 02 |

### 2.10 Kleine verschillen in getallen

| # | Onderwerp | Zegt wie | Geldt | Aanpassen in |
|---|---|---|---|---|
| D117 | Rang voor de woekeraar | 01 §9.3: vanaf Dief; 01 §3 rangtabel: woekeraar bij Dief | gelijk, geen actie | |
| D118 | Mensen LOD0 per stand | b04 §8: 3 / 4 / 8 / 12; 04 §11.1 idem; 05 §5.3 telefoon midden 8 / 24 / 28 (per klasse) | **04 §11.1** voor het totaal; 05 §5.3 is de verdeling over klassen binnen dat totaal | 05 |
| D119 | Voorbijgangers uniek | 04 §2.4: 40 (telefoon 24); 06 §9: 40 (telefoon 24) | gelijk | |
| D120 | Tank vol eerste dag | 08 §4: `{tank_vol_eerste_dag}` 1 uur; 01 §4.1: beginnersdag 3 × zo snel (180 in 60 min) | gelijk | |
| D121 | Kleurvarianten en prijs | 06 §6.5: variant max(€ 50, 10%); 01 niet genoemd | **06** | |
| D122 | Penthouse | b05 §10: zelfde tank en kluis als de duurste woning; 01 §9.9: "plus het penthouse voor HR" | **b05** (geen extra tank) | 01 |
| D123 | Tram | 04 §4: 30 m, vijf bakken; 05: decor, rijdbaar in update 1 | gelijk | |
| D124 | Pyloon Reigerbrug | b04 voorkeur 96 m; 04 §4 96; 05 96 | gelijk; b04 vraag 1 is daarmee gesloten | |

Telling: 124 regels, waarvan 116 echte tegenstrijdigheden (D117, D119, D120, D123 en D124 zijn gecontroleerd en gelijk, D104 en
D75 zijn verschillen in vorm, D118 is een verdeling binnen een totaal).

---

## Deel 3. Gaten: wat iedereen van een ander verwacht

| # | Gat | Wie verwacht het | Voorstel |
|---|---|---|---|
| G1 | **Minigame-ontwerp**: per spel de vensters, `minDuur`, de formule voor `s` uit treffers en missers, de moeilijkheid per rang en de makkelijkste stand voor de eerste klussen. Geen van de acht ontwerpen heeft het. | 01 raakvlakken, 02 §4.5 en §6.2, 05 §3.1, 08 `{aantal_minigames}` | Pakket M1-08: `gedeeld/mg/tabel.js` uit inventaris 04 en advies 02/10, door de bouwer van het raamwerk, gecontroleerd met de bots van 02 §10.4. De eigenaar van 01 keurt `s ≈ 0,6` voor een gewone speler. |
| G2 | **Families**: 02 verwijst naar een families-ontwerp met tabellen voor migratie 002; 01 §11 heeft de regels maar geen tabellen. | 02 §7.1 | Pakket M2-12 schrijft migratie 020 uit 01 §11. |
| G3 | **Servertabellen van de stad**: wijken, respect, crew, schuilplaatsen, proefrit, Kroonreputatie, verhaalmissies met XP. | 05 raakvlakken ("tabellen `proef` en `stad_maand`"), 02 niet | Pakket M6-01: migratie 070. |
| G4 | **Verhaal op de nieuwe server**: niemand heeft de compat-laag zonder kopie ontworpen. | besluit A | BOUWPLAN §3. |
| G5 | **Mail**: 02 en 08 noemen een mailprovider in de EU maar niemand kiest er een. | 02 §11, 08 | Vraag aan de opdrachtgever (vragen.md). |
| G6 | **Statuspagina** buiten Railway | 08 §10 | Vraag aan de opdrachtgever (kan later). |
| G7 | **Iconen en banners**: 138 iconen (75 nieuw) en de bouwdoos voor banners hebben geen schatting in bouwersdagen. | 03 §2.4, 08 §2.5 | Pakketten M1-15 en M5-04; geschat in BOUWPLAN §4. |
| G8 | **Tekenwerk personage** heeft een telling in tekeningen (±540, ±370 nieuw), niet in bouwersdagen. | 06 §10 | Geschat in BOUWPLAN §4. |

---

## Deel 4. Open punten uit de lijsten "Voor de groepseigenaar"

Beslist = al geregeld door besluit A tot en met K. Voorstel = wat ik voorstel; dat geldt voor de bouw tot iemand het verandert.
Wat de opdrachtgever zelf moet zeggen, staat ook in `docs/revamp/vragen.md`.

### Bespreking 01

| # | Punt | Uitkomst |
|---|---|---|
| 1 | Prijzen | Beslist (D); vraag aan de opdrachtgever ter bevestiging. |
| 2 | Inkomensplafonds High roller | Beslist (C): gelijk. |
| 3 | Stadsfactor | Beslist (C): geen. Zie D50. |
| 4 | 60 of 72 klussen | Beslist (F). |
| 5 | Seizoenslengte | **Voorstel: 8 weken, met een weekranglijst ernaast** (01 v2 en 05 hebben het al zo). |
| 6 | Proefweekend | Beslist (D): proefweek van 7 dagen. |
| 7 | Servergezag | Beslist (B). |

### Bespreking 02

| # | Punt | Uitkomst |
|---|---|---|
| 1 | Koerswijziging 2.5 | Beslist (B). 00-koers bijwerken. |
| 2 | Markttik | Beslist (B): 60 s. |
| 3 | Lanceren zonder betaalcontract | Beslist (H): fase 0 tot het contract er is, daarna fase 1. Nooit Tikkie of overschrijving. |
| 4 | Bezetting | **Voorstel: zeven bouwers tegelijk**, verdeeld zoals BOUWPLAN §4.3. Met minder schuift de datum, niet de inhoud (besluit A). |
| 5 | Nieuwe MySQL-service op Railway | **Voorstel: ja**, de oude database 90 dagen laten staan. Vraag aan de opdrachtgever (handeling op Railway, kosten). |
| 6 | Verdacht en ranglijst | **Voorstel: de eerste 7 dagen stil, daarna de melding "Je account wordt nagekeken" met een contactlink** als beheer nog niet keek. 08 schrijft de tekst. |

### Bespreking 03

| # | Punt | Uitkomst |
|---|---|---|
| 1 | Notatie bedragen | Beslist (I). |
| 2 | Geluid | Beslist (I). |
| 3 | Overslaan bij de eerste klus | **Voorstel: altijd** (D57). |
| 4 | Markttik | Beslist (B). |
| 5 | Licht thema | Beslist (I). |
| 6 | Letter voor koppen | **Voorstel: Bitter.** Vraag aan de opdrachtgever (kan later; zonder antwoord blijft Bitter). |
| 7 | Europese toegankelijkheidswet | **Voorstel: spel en site op WCAG 2.2 AA, wat de bedrijfsgrootte ook is.** Vraag aan de opdrachtgever voor de verklaring. |
| 8 | Uitrusting onder Jij | **Voorstel: akkoord.** 06 houdt de kast zoals hij is, 04 heeft geen bezwaar; tab Kisten vervalt (D53). |

### Bespreking 04

| # | Punt | Uitkomst |
|---|---|---|
| 1 | Pyloon | **96 m** (D124). |
| 2 | Oudste toestellen | Beslist (K). |
| 3 | Bovenstand | **Voorstel: perspectief 34° met snap; valt de meting in E1 tegen, dan 20°.** Geen besluit nodig. |
| 4 | Recept of kant-en-klaar | **Voorstel: recept, met de harde meting in E2** (worker ≤ 15 ms p95). |
| 5 | Zwemmen | **Voorstel: niet bij de lancering.** Vraag "kan later" aan de opdrachtgever. |
| 6 | Firefox | **Voorstel: mee in de vaste testset vanaf E2.** |

### Bespreking 05

| # | Punt | Uitkomst |
|---|---|---|
| 1 | Capaciteit en datum | Zie BOUWPLAN §4 en de eerste vraag in vragen.md. |
| 2 | Stadsfactor 1,0 | Beslist (C). |
| 3 | Proef van 7 dagen | Beslist (D). |
| 4 | Stadsdeelnamen | Beslist (J): nieuwe namen in FEITEN §7.1. Ter bevestiging bij de opdrachtgever (kan later). |
| 5 | Buitenlandse plaatsnamen in klussen | Beslist (J): verzonnen (D64, D91). |
| 6 | HUD in de stad | **Voorstel: zoals 05** (D85). |
| 7 | High roller bij de lancering | Beslist (A): ja, met alle 55 bd. |
| 8 | Andere spelers in de stad | **Voorstel: niet bij de lancering, wijkbezit per speler.** Vraag "kan later". |

### Bespreking 06

| # | Punt | Uitkomst |
|---|---|---|
| 1 | Outfitplaatsen | **2 / 4 / 6** (D43). |
| 2 | Achtergrond als term en wisselregel | **06** (D58, D59). |
| 3 | Grens "alleen Gewoon" | **Voorstel: accepteren, grens in de test 55% (Gewoon) en 75% (t/m Ongewoon).** |
| 4 | Speelwaarde per effect | **Voorstel: gewichten van `catalogus.js` tot de simulatie van 01 (pakket M1-04) het narekent;** wijzigingen via de balanspoort. |
| 5 | Omvang | Beslist (A): 184 stukken bij de lancering. Een snit die de referentietest niet haalt schuift naar de update; ondergrens 154. |
| 6 | Vragen voor de eigenaar | Figuur wisselen bij de kliniek (**voorstel ja**), nalezen hoofddoek en kroeshaar (**voorstel ja**), merknamen opzoeken (**voorstel ja, samen met de merknaam Onderwereld**). In vragen.md. |
| 7 | 04 rechtzetten | D80, D81. |
| 8 | Stadwinkels | D86. |

### Bespreking 07

| # | Punt | Uitkomst |
|---|---|---|
| 1 | Centen | Beslist (B), D22. |
| 2 | Schema | D71. |
| 3 | Economie aanpassen | D38, D41, D42. |
| 4 | Geboortemaand bij registreren | Beslist (H, G). |
| 5 | Capaciteit casino | Beslist (A): 81 bd, alles bij de lancering. |
| 6 | Volgorde eerste update | Vervalt: alles bij de lancering. |
| 7 | Snelheid en overslaan voor iedereen | Beslist (G: regels uit 07 v2). |
| 8 | Automatisch 25 rondes | Beslist (G). |
| 9 | Juridische vragen | Naar de jurist (vragen.md, deel B). |
| 10 | Lanceringsrun `--groot` | Pakket M8-04. |

### Bespreking 08

| # | Punt | Uitkomst |
|---|---|---|
| 1 | Casinolimieten | Beslist (C). |
| 2 | Achterzaal | Beslist (G). |
| 3 | Casino als witwasroute | Beslist (G), D38, D103. |
| 4 | Naam Maashaven | Beslist (J): Maasoever. |
| 5 | Na afloop: auto's en outfits boven Gratis | **Voorstel D52.** |
| 6 | Per maand | Beslist (D). |
| 7 | Menupaden in het spel | **Voorstel: Jij › Profiel en instellingen, Jij › Lidmaatschap, Jij › Uitrusting, Geld › Bank › Alle geldstromen** (adres `/game/geld/stromen`), zoals 03 §3.1. |
| 8 | Google Fonts in het verhaal | D108 en vraag aan de opdrachtgever. |
| 9 | Ranglijst uit en profiel openbaar | **Voorstel: beide** (D26). |
| 10 | Familieteksten | **Voorstel:** namen in FEITEN §7.6; 01 schrijft per familie één zin en één voordeel zonder afkomst of echte wijk. |
| 11 | Banner van de startpagina | **Voorstel: drie voorbeeldpersonen van "Wie ben jij?" die wisselen per bezoek**, met verschillende huidtinten. |
| 12 | Statuspagina | **Voorstel: ja, bij een externe dienst.** Vraag "kan later". |
| 13 | Open plaatshouders | D100, D102; `{aantal_minigames}` uit het register (G1). |

---

## Deel 5. Werklijst per document voor de volgende ronde

| Document | Aanpassen (nummers uit deel 2) |
|---|---|
| `00-koers.md` | 2.1 (geen kopie, D01), 2.5 (server beslist), 2.6 (sessiecookie, centen) |
| `01-spel-economie.md` | D06, D09, D13, D22, D23, D24, D33, D34, D35, D36, D38, D39, D41, D42, D43, D44, D45, D46, D47, D48, D49, D50, D52, D57, D58, D59, D60, D61, D62, D64, D65, D83, D88, D89, D90, D91, D92, D94, D102, D122; minigametabel als raakvlak met M1-08 |
| `02-techniek.md` | D01 tot en met D08, D14, D17, D19, D21, D22, D23, D25, D28, D29, D31, D32, D37, D40, D54, D55, D63, D66, D68, D69, D70, D75, D98, D105, D106, D107, D109, D110, D111, D112, D114, D116 |
| `02-techniek-schema.sql` | D22, D23, D25, D26, D27, D28, D71, D105; families (G2) en stad (G3) als eigen migraties |
| `03-ui-ux.md` | D11, D42, D51, D53, D54, D74, D85, D88, D95, D96, D97 |
| `04-stad-engine.md` | D01, D14, D15, D63, D78, D80, D81, D82, D88, D113 |
| `05-stad-wereld.md` | D01, D16, D18, D43, D45, D72, D77, D79, D83, D84, D88, D89, D115, D118 |
| `06-karakter-kleding.md` | D01, D12, D73, D86, D87, D93, D105, D114 |
| `07-casino.md` | D02, D63, D67, D72, D74, D76 |
| `08-website-teksten.md` | D09, D10, D11, D20, D30, D31, D41, D46, D52, D55, D65, D67, D88, D99, D100, D101, D102, D105, D115 |
| `08-teksten/` | D09, D10, D43, D48, D56, D82, D88, D103, D104, D107, D108; alle getallen opnieuw tegen FEITEN |
