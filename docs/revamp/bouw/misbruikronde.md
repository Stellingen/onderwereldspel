# Misbruikronde klikspel-server (A2-9, 12 december)

Gespeeld als een speler die vals wil spelen, alleen op de eigen server (poort 3390, database `ow_a2_9`). Elke route is
nagelopen op bedragen, gelijktijdigheid, tijd, toegang, uitslagen van minigames en accounts. Test van wat hersteld is:
`tests/server/misbruik.test.js` (eigen server op 3390, eigen tijdelijke database).

Ernst: **hoog** = geld of voordeel zonder grens, of een eerlijke speler kan er last van hebben; **middel** = voordeel met
een grens of alleen met moeite; **laag** = klein, of alleen zichtbaar.

## Hersteld

| # | Wat | Ernst | Waar |
|---|---|---|---|
| 1 | `POST /api/spel/bewaar` nam elk geldig personage aan zolang naam en achtergrond gelijk bleven. Na de eerste 24 uur kon je zo gratis naar de kapper, de kliniek en de tatoeëerder (bij de maker kost dat geld, 402). Nu moet het personage precies blijven wat de server zette. | hoog | `server/routes/spel.js` |
| 2 | Woekeraar: de knokploeg haalde de schuld × 1,5 alleen uit zak en kluis en schold de rest kwijt. Lenen, het geld wegzetten (bank, spaarrekening) en de klappen nemen leverde elke 14 dagen tot 3 × I(r) op. Nu zoekt de knokploeg ook bank en spaarrekening, en wat dan nog openstaat blijft staan; bij elk volgend bezoek aan de bank halen ze wat er is (zonder rente, zonder nieuwe klappen). Zolang er iets openstaat geen nieuwe lening, daarna nog de 7 dagen. Aflossen van de rest heft die 7 dagen niet meer op. | hoog | `server/routes/bank.js` |
| 3 | Lening bij de bank: na 3 dagen te laat ging de lening op "achterstand" en daar bleef het (TODO uit M2-03). Lenen en nooit aflossen was gratis geld (tot 24% van de inleg van al je zaken en panden). Nu haalt de bank het van de bank- en spaarrekening, verkoopt daarna het onderpand tegen 80% (zaak: 60% van de inleg, pand: de waarde nu; de kas eerst naar de bank) en haalt de rest bij elk bezoek. | hoog | `server/routes/bank.js`, export `haalZaak`/`haalPand` in `server/routes/bezit.js` |
| 4 | Met een lopende banklening kon je je zaken en panden (het onderpand) gewoon verkopen. Nu 409 `onderpand`. | middel | `server/routes/bezit.js` |
| 5 | Voordelen van VIP en High roller bleven na afloop zolang de kopie `accounts.tier` nog niet was bijgewerkt (taak `lid`, elke minuut; bij een intrekking of een stilstaande planner langer): werk (twee plekken), dagdoelen (ruilen, XP-boost), outfitplaatsen. Deze drie routes lezen nu `lib/lid.js` op de klok van de server. | middel | `server/routes/klusje.js`, `doelen.js`, `winkel.js` |
| 6 | Geen algemene rem op de API (02 §8.4: 300 per minuut per account). Nu 300 per minuut per spelsessie en 3.000 per adres (ruim, voor een school achter één adres), 429 `rem` met `Retry-After`; webhooks niet. In de testmodus × 100. | middel | `server/routes/auth.js` |
| 7 | Opslaan zonder rem (tot 80 kB plus een dagkopie per keer). Nu 30 per minuut per account (02 §8.4), 429 `rem`. | laag | `server/routes/spel.js` |
| 8 | Een verwijderd account bleef lid van zijn familie: het hield een stoel bezet (ook die van Baas) en deelde mee in de kas, want `taken/familie-periode.js` keert uit aan de leden met de meeste eer zonder naar de status te kijken. Nu verlaat het account bij verwijderen zijn familie (stoel terug naar de computerbaas). Wie binnen de termijn terugkomt, kiest opnieuw. | middel | `server/routes/auth.js` |
| 9 | Het openbare profiel (`GET /api/profiel/:naam`) van een verwijderd of verbannen account bleef te zien. | laag | `server/routes/profiel.js` |

Aangepaste test (legde het oude gedrag vast): `tests/server/bank.test.js` "bank te laat" en "woekeraar" rekenden op een
schuld die blijft staan en een rest die kwijtgescholden wordt; ze toetsen nu het nieuwe gedrag (10/10).

## Nagelopen en in orde

- **Bedragen**: negatief, 0, breuk, 1e300, tekst, `null`, lijst, object, boven 2^53 en boven het plafond geven 400 bij
  bank, bezit, witwassen, dealen, markt en werk. Geld is overal hele centen; afronding gaat naar beneden bij uitbetalen en
  naar boven bij betalen (markt, dealen, rente). Zwart en wit lopen gescheiden; de verkoop van kleding binnen 15 minuten
  geeft terug in de munt waarmee betaald is.
- **Gelijktijdigheid**: twintig keer tegelijk met verschillende opdrachtsleutels (werk 8 uur, storten, opnemen, inkoop
  dealen, witwassen) boekt nooit meer dan mag: alles wacht op de rij in `tegoed`. Twee sessies van hetzelfde account
  gaan door hetzelfde slot. Een ticket van een ander account geeft 404, een dicht ticket de bewaarde uitslag, te vroeg
  inleveren telt als slordig (s 0,3). Afstemmen van grootboek en tegoed bleef leeg.
- **Tijd**: overal de klok van de server; geen route neemt een tijd uit het verzoek aan (`lib/velden.js`). Werk telt per
  speldag van de start (14 uur), auto's per speldag van de poging (12).
- **Toegang**: elke schrijfroute zonder sessie 401, zonder CSRF 403 (`tests/server/alle-routes.test.js`); alle
  `/api/beheer/*` met een spelerssessie 401.
- **Accounts**: inloggen en herstellen met rem, herstelcode eenmalig ook bij twee verzoeken tegelijk, mail staat uit en
  het antwoord is gelijk. Grootboek blijft na verwijderen staan; de ranglijst neemt alleen actieve accounts.

## Niet hersteld (keuze of werk voor een ander)

| # | Wat | Ernst | Voorstel |
|---|---|---|---|
| A | (hersteld in deel 2, zie onder) **Minigames van klus, huurmoord, bajes (ontsnappen, verhoor, bajeswerk) en oefenen**: de browser stuurt `treffers`, `missers`, `precies` en `duur_ms`; de server controleert alleen of de telling kan (`MG.controleer`) en rekent daaruit s. Een script stuurt na de minimale duur een perfecte uitslag zonder te spelen, en een kortere `duur_ms` geeft het snelheidsdeel. Alleen carjacken en vluchten spelen de invoer na. De bewaker vangt een perfecte reeks bij klussen (statistisch), niet bij de andere spellen. | hoog | Keuze voor de eigenaar: naspelen per spel zoals `routes/autos.js` (alle spellen hebben `maak(ctx)` met `stap`/`invoer`; één algemene naspeler in `gedeeld/mg/` en per spel een test met echte opnames uit `mg-kern.js`, anders verliest een eerlijke speler treffers). Ook dan kan een script met het zaad perfect spelen; het zaad geheim houden kan niet zolang de browser het spel tekent. De snelheid uit de servertijd halen kost een eerlijke speler een paar procent. |
| B | (hersteld in deel 2) Bank: rente, deposito's, achterstand en de knokploeg gebeuren alleen als de speler `/api/bank` aanroept. Wie de bank nooit meer opent, houdt de schuld buiten bereik. | middel | Integrator: in `server/taken/nacht.js` per speler ook `require('../routes/bank').bijwerken(o)` (staat in het overleg). |
| C | (hersteld in deel 2) `taken/familie-periode.js` keert de kas uit aan de top op eer zonder `accounts.status = 'actief'`: een verbannen speler deelt nog mee. | laag | Integrator: `JOIN accounts a ... AND a.status = 'actief'` in de query van de top (regel 91). |
| D | (hersteld in deel 2) Dagdoelen en seizoenstreden die je niet ophaalt, betalen uit op je rang van het moment van ophalen. Opsparen tot een hogere rang levert meer op, binnen het weekplafond van de doelen. | laag | Ophalen alleen voor vandaag en gisteren, of de rang van het moment dat het doel af was. |
| E | (hersteld in deel 2) Familieslag en duel: een script dat elke ronde opvraagt en net boven de 120 ms tikt, wint altijd (bekend sinds M2-25; de bewaker krijgt een signaal `reactie`). | laag | Zoals in het overleg van M2-25. |
| F | Na afloop van VIP of High roller blijven bestaande zaken staan: auto's boven de garage, lopende deposito's boven de plekken, het Penthouse (zelfde effect als het Landgoed). Dat is bewust (D52: afloop raakt nooit bezit). | laag | Niets. |

## Deel 2 (besluiten groepseigenaar, 12 december avond)

| # | Wat | Ernst | Hersteld | Waar |
|---|---|---|---|---|
| A | De server speelt de minigames na: klus, huurmoord, ontsnappen, verhoor, bajeswerk en oefenen. De browser stuurt de opname (`drukken`, `kalibratie`), de server draait `MG.maakSim` met de logica uit `gedeeld/mg/`, het zaad en de stand van het ticket, en bepaalt treffers, fouten, precies, speelduur en score. Een betere uitslag dan de opname, een opname met drukken na het inleveren, een speelduur langer dan het ticket open stond, meer dan 300 drukken of rommel: 422 `uitslag_klopt_niet`, telt als slordig (s 0,2), signaal `score`. Het ticket is dan af (eerst bleef het open en kon je opnieuw proberen). Blijft open: met het zaad kan een script nog steeds perfect spelen; dat vangt alleen de bewaker. | hoog | ja | `server/lib/naspelen.js`, `routes/{klus,huurmoord,justitie,training}.js` |
| A' | Exacte gelijkheid vraagt een achtste veld `v` in de opname (de stap waarin de lus de druk aan de logica gaf). Zonder `v` gaf het naspelen in 4 van ±600 rondes een treffer verschil; daarom straft de server zonder `v` geen verschil. Verzoek aan A2-5 in `overleg/minigames.md` (twee regels in `mg-lus.js`). | middel | wacht op A2-5 | `public/klik/src/mg/mg-lus.js` |
| B | De nachttaak werkt ook de bank bij: rente, deposito's, achterstand en de knokploeg komen ook als de speler de bank niet opent. | middel | ja | `server/taken/nacht.js` |
| C | De familiekas keert alleen uit aan actieve accounts. | laag | ja | `server/taken/familie-periode.js` |
| D | Dagdoelen, het bonusdoel, contracten en seizoenstreden betalen uit op de rang van het moment van halen (`rangOp`, uit het grootboek), nooit hoger dan nu. | laag | ja | `routes/doelen.js`, `contracten.js`, `seizoen.js` |
| E | Slag en duel: bij 4 of meer reacties is de middelste onder 170 ms of liggen ze alle binnen 15 ms: geen mens, de slag telt als verloren met een signaal (FEITEN §13). | laag | ja | `routes/familie.js` |
| F | Rem op de API: het casino valt erbuiten (eigen remmen van 4 rondes en 10 acties per seconde); zie de getallen hieronder. | laag | ja | `routes/auth.js` |

**De rem nagerekend.** 300 per minuut per sessie, 3.000 per adres; in de testmodus × 100 (30.000 per sessie), dus geen test
loopt ertegenaan. Het drukste scherm buiten het casino: een klus is start plus einde (2 verzoeken per 5 tot 12 s spel, met
daarna een wachttijd), een snelle speler die rondklikt doet per pagina 2 tot 4 GETs (30 pagina's per minuut: ±120), opslaan
hooguit 30: samen ±150 per minuut, de helft van de grens. Het casino kan 4 rondes per seconde plus 10 acties per seconde
(tot 840 per minuut); daarom telt het niet mee in de algemene rem.

**`alle-routes.test.js` "fetch failed".** Niet de rem. De test start zijn eigen server en wacht hooguit 60 s op "server
luistert"; op deze machine (belasting 26 op 2 kernen) duurde alleen het starten al 29 s en soms langer dan 60 s. De uitvoer
van de server was leeg toen de verzoeken faalden. Tegen mijn eigen server op 3390 (zelfde code): 6/6. Dit is traag, geen fout.

## Speeltest desktop, serverdeel (A2-9)
- Punt 1 en 2: `GET /api/klus` geeft per klus `celS`, `celMeegaanS` en `beslag` uit dezelfde functie als de uitslag. De start
  legt `celS` en `beslagMax` vast, en precies die gelden voor de cel, voor meegaan (× 0,8, reden `klus:`) en voor een mislukte
  vlucht. Beslag: 5% van je contant, hooguit 3 × de hoogste buit. De simulatie kent dat plafond niet: zij neemt beslag alleen
  over het zwart van één sessie, en daar komt het plafond niet aan. Streng: groen.
- Punt 3: de uitslag geeft `xp` inclusief extra XP, met `xpExtra` en `xpKlus` apart.
- Punt 10: kans en buit voor Start, lijst en klusblad komen uit `vooruitzicht` (routes/klus.js). Een vlucht geeft `kans` (bij
  een gewoon spel) en de band van s 0 tot s 1. Een vaste kans op de knop kan niet, omdat de uitslag met je spel rekent.
- Punt 8: eisen 409 met de lijst, `lid` per stoel en `POST /api/familie/stoel` (vrije Onderbaas-stoel, of de reden).
- Punt 6: `belasting` in `/api/bank` en `/api/spel/opstart`. De voorstellen voor het late spel staan in
  `docs/revamp/bouw/late-spel-voorstel.md`.
- Punt 15: `spel/bewaar` met dezelfde inhoud en een oude rev geeft 200 met de rev van de server.
- Proefweek: ook een VIP neemt hem één keer. De VIP-tijd onder de proefweek komt er daarna achteraan.

## Deel 3 (besluiten groepseigenaar, 12 december laat)
- **Naspelen, de eerlijke speler eerst:** de uitslag van de server geldt altijd als het naspelen lukt. Een verschil van
  hooguit 1 treffer of 0,03 in de score telt niet als overtreding en gaat niet naar de bewaker. 422 slordig alleen bij een
  ontbrekende of onmogelijke opname of een groter verschil, met de uitslag en de tekst in het antwoord (FEITEN §13).
  `server/lib/naspelen.js` `VERSCHIL`. A2-5 heeft `v` in `mg-lus.js` gezet. Daarmee speelt de server alle 26 spellen in
  `tests/server/naspelen.test.js` precies na (zonder vangnet).
- **Huurmoord** geeft `xpKlus` en `xpExtra`. `xpExtra` is daar 0, want extra XP geldt alleen voor klussen. Het naspelen van
  de boost rekent met `xpKlus`, zodat de extra XP niet over de extra XP heen telt.
- **Simulatie:** het beslag bij een klus is hooguit 3 × de hoogste buit (`scripts/sim/economie.js`, `bronnen.js beslag(sp, max)`).
  Streng: groen.
- **Statusbezit (late spel, voorstel A):** `gedeeld/data/status.js`, migratie 062 (`bezit.soort` 'status'), boekingssoort
  `status`. `POST /api/bezit/status/koop` werkt met wit geld en is idempotent; terugverkopen kan niet. Het telt niet als vermogen en geeft geen kans,
  buit of XP. Titel en rand op profiel en ranglijst, ranglijst "Aanzien" per seizoen. Test `afwerk-server.test.js` nr. 6.

## Deel 4 (12 december nacht)
- **Negatieve t na het aftellen:** een druk vlak na het aftellen heeft na de correctie een t tot −`CORRECTIE.max`. Die is
  geldig en speelt mee zoals in de browser; eerst weigerde de server de hele opname (422 voor een eerlijke speler).
- **Vlucht op `v`:** rennen en plankgas spelen met `drukken` na zoals de andere spellen (`lib/naspelen.js`); `vluchtNaspelen`
  doet dat ook als het de regels met `v` krijgt.
- **Slag:** "geen mens" meet op de ruwe reactie (tik + `correctie`): middelste onder 110 ms of alles binnen 15 ms.
  Reacties onder 120 ms gecorrigeerd tellen al nooit als winst, dus in de praktijk vangt de spreiding een script met een
  vaste reactie; een script dat wisselend wacht, vangt alleen de bewaker.
- **Uitslag in Chromium** (tests van A2-5 en A2-6, op mijn server): groep 5 8/8 (ontsnap, verhoor, oefen, opdracht en de vier
  bajeswerken), carjack 6/6, rennen, plankgas en de slag 3/3, de achttien klusspellen 18/18: 35/35. In Node
  (`tests/server/naspelen.test.js`): 28 spellen gelijk, ook met een druk direct na het aftellen.
