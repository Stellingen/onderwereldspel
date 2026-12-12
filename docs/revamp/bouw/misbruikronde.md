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
| A | **Minigames van klus, huurmoord, bajes (ontsnappen, verhoor, bajeswerk) en oefenen**: de browser stuurt `treffers`, `missers`, `precies` en `duur_ms`; de server controleert alleen of de telling kan (`MG.controleer`) en rekent daaruit s. Een script stuurt na de minimale duur een perfecte uitslag zonder te spelen, en een kortere `duur_ms` geeft het snelheidsdeel. Alleen carjacken en vluchten spelen de invoer na. De bewaker vangt een perfecte reeks bij klussen (statistisch), niet bij de andere spellen. | hoog | Keuze voor de eigenaar: naspelen per spel zoals `routes/autos.js` (alle spellen hebben `maak(ctx)` met `stap`/`invoer`; één algemene naspeler in `gedeeld/mg/` en per spel een test met echte opnames uit `mg-kern.js`, anders verliest een eerlijke speler treffers). Ook dan kan een script met het zaad perfect spelen; het zaad geheim houden kan niet zolang de browser het spel tekent. De snelheid uit de servertijd halen kost een eerlijke speler een paar procent. |
| B | Bank: rente, deposito's, achterstand en de knokploeg gebeuren alleen als de speler `/api/bank` aanroept. Wie de bank nooit meer opent, houdt de schuld buiten bereik. | middel | Integrator: in `server/taken/nacht.js` per speler ook `require('../routes/bank').bijwerken(o)` (staat in het overleg). |
| C | `taken/familie-periode.js` keert de kas uit aan de top op eer zonder `accounts.status = 'actief'`: een verbannen speler deelt nog mee. | laag | Integrator: `JOIN accounts a ... AND a.status = 'actief'` in de query van de top (regel 91). |
| D | Dagdoelen en seizoenstreden die je niet ophaalt, betalen uit op je rang van het moment van ophalen. Opsparen tot een hogere rang levert meer op, binnen het weekplafond van de doelen. | laag | Ophalen alleen voor vandaag en gisteren, of de rang van het moment dat het doel af was. |
| E | Familieslag en duel: een script dat elke ronde opvraagt en net boven de 120 ms tikt, wint altijd (bekend sinds M2-25; de bewaker krijgt een signaal `reactie`). | laag | Zoals in het overleg van M2-25. |
| F | Na afloop van VIP of High roller blijven bestaande zaken staan: auto's boven de garage, lopende deposito's boven de plekken, het Penthouse (zelfde effect als het Landgoed). Dat is bewust (D52: afloop raakt nooit bezit). | laag | Niets. |
