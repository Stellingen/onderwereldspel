# Ontwerp 01: het klikspel en de gedeelde economie

Lead game design en economie. Gebaseerd op `BRIEF.md`, `00-koers.md`, inventaris 01 en 02 (helemaal) en de samenvattingen van
03, 04, 05 en 07. Alle getallen zijn doorgerekend met een los model (scratchmap, wordt `scripts/sim/economie.js`, zie bouwstap 11).
Dit ontwerp geldt voor klikspel én pixelstad: de stad gebruikt dezelfde regels, bronnen, misdaden en markt.

## 0. De keuzes in het kort

1. **Eén rekeneenheid per rang: de rangwaarde `W(r)`** = verwachte zwarte buit per energiepunt van de beste klus op rang r,
   `W(r) = 10 × 1,3^r` (Groentje €10, Gangster €82, Peetvader €1.462). Borg, kliniek, omkopen, plafonds, beloningen en
   vrijstellingen rekenen met `W(r)` of met het daginkomen `I(r) = 750 × W(r)`. Zo schaalt elke put mee, lineair in het
   inkomen en nooit in de rangindex.
2. **Servertijd overal**, geen speldag van 4 uur meer. Eén dagwissel: **05:00 Europe/Amsterdam** voor alles wat dagelijks is.
3. **Energie is de rem op actief spelen**, maar de tank loopt nu in 2,5 uur vol in plaats van 20 minuten.
4. **60 misdaden** (was 72) in 6 soorten, 3 per rang. Basiskans per klus telt weer; de minigame verschuift de kans ±15 punten
   en de buit van ×0,85 tot ×1,25. Overslaan kan, maar geeft −6 punten en ×0,80.
5. **Eén hittemeter met 5 sterren** (klikspel en stad samen) vervangt hitte + gezocht.
6. **Zwart is contant, wit staat op de bank.** De server houdt alle saldi bij in een grootboek. Witwassen kost altijd geld.
7. **Elk renderend product heeft een plafond dat aan je rang hangt, niet aan je vermogen**, plus vermogensbelasting boven een
   vrijstelling. Daardoor groeit rijkdom hooguit lineair en loopt hij vast tegen een evenwicht (rekensom in §12).
8. **Eén markt op de server**: aandelen, crypto, vastgoed en autowaarden bewegen met een geheim toeval en nieuws.
9. **Lidmaatschap = tempo, gemak, limieten en inhoud.** Nooit kans, buit of casinokansen. VIP €6,99, High roller €8,99.

---

## 1. Tijd en eenheden

| Begrip | Regel |
|---|---|
| Klok | Server stuurt `serverNu` bij laden en bij elk antwoord; client rekent `nu() = Date.now() + verschil`. |
| Dag | Dagdoelen, familiemissies, belasting, vermogenspeiling, dagplafonds: wissel om 05:00 Amsterdam (`dagNr = floor((t − 5u) / 24u)` in die tijdzone). |
| Week | Maandag 05:00: contracten, familiewijken, weekranglijsten. |
| Bronnen | Energie, gezondheid en hitte worden opgeslagen als `{w, t}` (waarde op tijdstip t); de actuele waarde wordt uitgerekend. Zo werkt offline herstel exact (lost de hp-bug op). |
| Geld | Hele euro's, `BIGINT`. Geen floats in saldi. Koersen in 1/10.000 euro. |

Rangwaarde en daginkomen (gratis speler, 750 energie per dag):

| r | 0 | 2 | 4 | 6 | 8 | 10 | 12 | 14 | 16 | 18 | 19 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| W(r) € | 10 | 17 | 29 | 48 | 82 | 138 | 233 | 394 | 665 | 1.125 | 1.462 |
| I(r) € | 7.500 | 12.700 | 21.400 | 36.200 | 61.200 | 103.000 | 175.000 | 295.000 | 499.000 | 843.000 | 1.096.000 |

## 2. De kernlus en waarom je je niet verveelt

**Per minuut.** Er komt 1 energie bij (VIP 1,2, HR 1,5). Een klus kost 3 tot 43 energie en duurt 8 tot 20 seconden spelen.
Na de klus staat die klus even op wacht (1 tot 32 min), dus je kiest de volgende: een andere klus, dealen, auto stelen.

**Per sessie (10-20 minuten, 4 tot 6 keer per dag).** Vaste volgorde die het overzichtsscherm aanbiedt als rij kaarten:
1. Kas van je zaken ophalen, deposito's die klaar zijn opnieuw vastzetten.
2. Energie leegspelen op 4-6 verschillende klussen (de wachttijd per klus dwingt afwisseling af).
3. Training en baantje starten als die plek vrij is.
4. Dagdoelen en contract bijwerken; zwart wegzetten of witwassen.
5. Vrij: casino, dealen tussen stadsdelen, familie, beleggen.

**Per dag.** 3 dagdoelen (VIP 4, HR 5), 1 familieklus, kas 2× ophalen, 1 nieuwe memecoin per 6 uur, 8 gebeurtenissen.
**Per week.** Contracten, wijkenstrijd van de families, topklus van de week, weekranglijsten.

### 2.1 Altijd iets te doen

| Systeem | Regels | Beloning |
|---|---|---|
| **Volgende doel** | Eén kaart bovenaan elk scherm. Prioriteit: cel/ziekenhuis > kas vol > dagdoel bijna af > promotie binnen 10% > nieuwe klus vrijgespeeld > goedkoopste nuttige aankoop (zaak, training, kluis). | – |
| **Dagdoelen** | Uit een pool van 30, passend bij rang en bezit. Voorbeelden: "Doe 6 klussen met minstens Goed", "Was €x wit", "Verkoop 20 eenheden in de Grachtengordel", "Haal 1 vakmanschapster", "Ontsnap niet en betaal geen borg". Eén keer per dag mag je er één ruilen. | elk: 0,1 × I(r) wit + 40 × X(r) XP. Alles af: dagkist (0,2 × I(r) en één van: energiedrankje +30, XP-boost 30 min, kleurvariant kleding). |
| **Reeks** | Dagen achter elkaar met minstens één dagdoel. Pauzedagen per week: 1 / 2 / 2 (gratis/VIP/HR) breken de reeks niet. | dag 3: energiedrankje · 7: kleurvariant · 14: 0,5 × I(r) · 30: Zeldzaam kledingstuk · daarna elke 30 dagen. |
| **Contracten** | Maandag krijg je 3 aanbiedingen van opdrachtgevers (Ome Joop, Kees, Madame Lin). Je neemt er 1 / 2 / 3 aan. Looptijd 7 dagen. Voorbeeld: "25 kraakklussen met Goed of beter", "Was 3 × I(r)", "Haal 5 sterren vakmanschap". | 1 × I(r) wit, 400 × X(r) XP, reputatie bij die opdrachtgever (titels, kleding). |
| **Gebeurtenissen** | Server plant elke 3 uur er één (§9.7): razzia, transport, stroomstoring, feestavond, beurspaniek, veiling. Voor iedereen tegelijk. | Tijdelijke klus of voordeel. |
| **Mijlpalen** | Promotie (0,5 × I(nieuwe rang) wit + ontgrendeling), vakmanschapsterren per klus, 40 prestaties met titel, autoverzameling. | Zie tabellen. |
| **Topklus van de week** | Eén speciale klus (zaterdag 12:00 tot zondag 23:59), 3 pogingen, kans en buit als een klus 2 rangen boven je. | Weekranglijst op buit. |

## 3. Voortgang: rangen, levels, XP

- 20 rangen met 5 levels. **Trede** `t = rang × 5 + (level − 1)`, 0 tot 99. Buitbonus = **+0,5% per trede** (max +49,5%).
  Promotie verlaagt je buit dus nooit meer (lost inventaris 01, bug 4 op).
- Level k van rang r begint op `xp[r] + (k−1)/5 × (xp[r+1] − xp[r])`.
- XP-factor `X(r) = 1,12^r`. Klus-XP staat in de misdaadtabel; mislukt geeft 25%.
- Andere XP: training `10 × X(r)` per level, dagdoel `40 × X(r)`, ontsnappen `15 × X(r)`, huurmoord `80 × X(r)`,
  familieklus `100 × X(r)`, contract `400 × X(r)`, dealen `0,5 × X(r)` per ronde. Samen ±25% bovenop klussen.

| # | Rang | XP | Gratis | VIP | HR | W(r) | Nieuw op deze rang |
|---|---|---|---|---|---|---|---|
| 0 | Groentje | 0 | start | start | start | 10 | 3 klussen, betaalrekening, baantje, casino (kleine inzet), dagdoelen |
| 1 | Straatschoffie | 130 | 15 min | 12 min | 10 min | 13 | training, kliniek, kluis thuis |
| 2 | Loopjongen | 370 | 45 min | 40 min | 30 min | 17 | eerste zaken, Ome Kees, dealen, familie Nieuwe Garde, sparen |
| 3 | Sjacheraar | 900 | dag 1 | dag 1 | dag 1 | 22 | auto stelen, crypto, deposito's |
| 4 | Dief | 1.800 | dag 2 | dag 2 | dag 1 | 29 | woekeraar, auto met papieren |
| 5 | Inbreker | 3.000 | dag 3 | dag 2 | dag 2 | 37 | zaken rij 2, aandelen |
| 6 | Boef | 5.000 | dag 4 | dag 3 | dag 3 | 48 | familie Colombra, vastgoed |
| 7 | Ritselaar | 7.800 | dag 6 | dag 5 | dag 4 | 63 | reizen naar het buitenland |
| 8 | Gangster | 12.000 | dag 9 | dag 7 | dag 6 | 82 | zaken rij 3, invloed-klussen, familie Volkov |
| 9 | Handhaver | 18.000 | dag 12 | dag 10 | dag 8 | 106 | straatdealers |
| 10 | Soldaat | 26.000 | dag 15 | dag 13 | dag 10 | 138 | huurmoorden, familie Halcones |
| 11 | Luitenant | 37.000 | dag 20 | dag 16 | dag 13 | 179 | zaken rij 4, lening bij de bank |
| 12 | Huurmoordenaar | 52.000 | dag 25 | dag 21 | dag 17 | 233 | familie Lucchetti |
| 13 | Kapitein | 71.000 | dag 31 | dag 26 | dag 21 | 303 | Antwerpen |
| 14 | Capo | 95.000 | dag 38 | dag 32 | dag 26 | 394 | zaken rij 5, Londen, familie Erven Morano |
| 15 | Rechterhand | 125.000 | dag 46 | dag 38 | dag 32 | 512 | familieleiding mogelijk |
| 16 | Onderbaas | 165.000 | dag 55 | dag 46 | dag 38 | 665 | Genève |
| 17 | Schaduwbaas | 215.000 | dag 65 | dag 54 | dag 45 | 865 | zaken rij 6 |
| 18 | Consigliere | 280.000 | dag 77 | dag 64 | dag 53 | 1.125 | – |
| 19 | Peetvader | 360.000 | dag 90 | dag 75 | dag 62 | 1.462 | levels tot 680.000 XP (±dag 120 gratis), eindspel |

Tijden gelden voor een speler die 4 tot 6 keer per dag zijn tank leegspeelt (gratis ±750, VIP ±900, HR ±1.100 energie per dag).
Wie één keer per dag speelt, doet er ±2,5 keer zo lang over. Dag 1 is snel (rang 3 in de eerste avond) om de speler te binden.

**Eindspel na Peetvader:** levels 1-5 (360k/440k/520k/600k/680k XP), vakmanschap 5 sterren op alle 60 klussen
(15.000 geslaagde klussen, maandenwerk), familieleiding en wijkenstrijd, weekranglijsten (buit, vermogen, topklus,
casinowinst), legendarische kleding uit contracten en reeksen, en het vermogensevenwicht van §12 als plafond.

## 4. Bronnen

### 4.1 Energie

| | Gratis | VIP | HR |
|---|---|---|---|
| +1 energie elke | 60 s | 50 s | 40 s |
| Basistank | 150 | 200 | 250 |
| Tank vol na (basis) | 2 u 30 | 2 u 47 | 2 u 47 |

Tank = basis + 2 per rang (max +38) + Conditie 2 per level (max +50) + woning (0 tot +60). Gratis max ±300, HR ±400.
In de cel loopt energie op halve snelheid. Bijvullen (ontspannen), voor iedereen gelijk:

| Wat | Energie | Max per dag | Prijs |
|---|---|---|---|
| Koffie op de hoek | +15 | 4 | 15 × 0,5 × W(r) |
| Broodje en een blikje | +30 | 2 | 30 × 0,5 × W(r) |
| Sauna | +60 | 1 | 60 × 0,5 × W(r) |
| Weekendje weg | tank vol + XP-boost 2 u | 1 per 7 dagen | 3 × I(r) / 10 |

Je koopt energie dus voor de helft van wat hij oplevert: een put die meeschaalt en hooguit +24% per dag geeft.

### 4.2 Gezondheid
0-100. Herstel +1 per minuut (VIP per 48 s, HR per 39 s), ook offline. Onder 30: −10 kans op klussen.
Kliniek: `(100 − hp) × 0,4 × W(r)`, direct. Bij 0: ziekenhuis (§7.6).

### 4.3 Vakmanschap (per klus)
Sterren bij 5 / 20 / 50 / 120 / 250 geslaagde pogingen. Per ster +2 kans en +4% buit op die klus. Overslaan telt half.
Vervangt `S.mast` en `S.crx`.

### 4.4 Training (8 vaardigheden, level 0-25)

| Vaardigheid | Per level | Max |
|---|---|---|
| Conditie | +2 max energie | +50 |
| Kracht | +0,4 kans geweld, knokken in de stad | +10 |
| Behendigheid | +0,4 kans straat en kraak, +0,6 vluchtkans | +10 / +15 |
| Techniek | +0,4 kans kraak en fraude | +10 |
| Charisma | +0,4 kans invloed, +1,2 praatkans, −1% borg en cel | +10, −25% |
| Rijden | +0,4 kans smokkel, +0,6 vluchtkans, +1% autowaarde bij stelen | +10 |
| Schieten | +0,4 kans geweld, huurmoord | +10 |
| Handel | +1% dealprijs, −0,4 punt witwaskosten | +25%, −10 punten |

Duur level L→L+1: `10 × (1 + L/4)` minuten (10 tot 70 min, 17 uur per vaardigheid). Prijs: `100 × 1,35^L` (€100 tot
€134.000, €0,5 mln per vaardigheid, €4,1 mln voor alles). Trainingsplekken tegelijk: 1 / 2 / 3. Sloten en adem blijven als
minigame-training: score ≥ 0,5 = level, lager = halve tijd terug, geen kosten.
Weg: de 12 oude vaardigheden (Hacken gaat op in Techniek, Rechten in Charisma, Vingervlugheid in Behendigheid, Snelheid
en Ademhaling verdwijnen), en kalmte.

## 5. Alle timers

Factor lidmaatschap ×1 / ×0,8 / ×0,65 waar "×L" staat; vaste looptijden schalen niet. Opslaan: 2 s na een wijziging.

| Timer | Gratis | VIP | HR | Regel |
|---|---|---|---|---|
| Energie +1 | 60 s | 50 s | 40 s | §4.1 |
| Gezondheid +1 | 60 s | 48 s | 39 s | §4.2 |
| Hitte −1 | 120 s | 96 s | 78 s | ×L |
| Klus-wachttijd | 1:15 - 32:15 | 1:00 - 25:45 | 0:49 - 21:00 | misdaadtabel ×L |
| Cel (bajeswerk 2 min per klusje, 1 ontsnappoging) | 2 - 46 min | 1:36 - 37 min | 1:18 - 30 min | §7.3 ×L |
| Ziekenhuis | 20 min | 16 min | 13 min | ×L |
| Onderduiken | 15 / 30 / 60 / 120 min naar keuze | | | hitte −2 per min ×(1 / 1,25 / 1,5) |
| Training per level | 10 - 70 min | 8 - 56 min | 6,5 - 45 min | ×L, plekken 1/2/3 |
| Baantje | 1, 2, 4 of 8 u naar keuze | | | vast, plekken 1/1/2 |
| Reizen tussen stadsdelen | 5 min (OV), 3 min (eigen auto) | 4 / 2:24 | 3:15 / 1:57 | ×L |
| Reizen naar het buitenland | 45 min per kant | 36 min | 15 min (privéjet) | ×L, HR eigen waarde |
| Witwassen: zaak / Kees / auto | 60 / 30 / 120 min | 48 / 24 / 96 | 39 / 20 / 78 | ×L |
| Witwassen: crypto (controle beurs) | 6 u | 4 u 48 | 3 u 54 | ×L |
| Vastgoed: overdracht / minimaal houden | 30 min / 72 u | 24 min / 72 u | 20 min / 72 u | ×L / vast |
| Deposito's / lening bank / woekeraar / memecoin | 1-14 dagen / 14 d / 7 d / nieuw per 6 u, max 48 u | | | vast |
| Zaak-upgrade bouwen | 2 u (lvl 2), 8 u (lvl 3) | 1:36 / 6:24 | 1:18 / 5:12 | ×L |
| Kas van zaken loopt vol na | 12 u | 18 u | 24 u | daarna stopt de kas |
| Auto stelen | 5 min | 4 min | 3:15 | ×L |
| Heleropdracht | 30 min | 24 min | 20 min | ×L |
| Dealen: verkoopronde | 2 min | 1:36 | 1:18 | ×L |
| Huurmoord: voorbereiding / nieuw contract | 20 - 60 min / 2 u | | | ×L |
| Wraak (bendegevecht) reageren | 12 u | | | vast |
| Familiegesprek na afwijzing / familie wisselen | 60 min / 7 dagen | 48 min | 39 min | ×L / vast |
| Ontspannen | koffie 1 u, broodje 3 u, sauna 12 u, weekend 7 d | | | vast |
| Aangifte / FIOD-dossier | boete na 24 u / −10 per dag | | | vast |
| Dagdoelen, familie, belasting / contracten, wijken | 05:00 / maandag 05:00 | | | vast |
| Gebeurtenis | elke 3 u, duurt 30-60 min | | | vast |

## 6. Misdaden

### 6.1 Opbouw
6 soorten met elk een eigen gevolg bij mislukken. 3 klussen per rang, 60 totaal. Elke klus blijft ±4 rangen de moeite waard
(rangbonus en vakmanschap), daarna pak je hem nog voor dagdoelen en contracten.

| Soort | Aantal | Basiskans | Buit (× W) | Bij mislukken | Opgepakt |
|---|---|---|---|---|---|
| straat | 7 (rang 0-4) | 72-80 | ×0,85 | rang 0-1: weggestuurd (wacht ×2) of 30% boete; daarna korte cel | 35% |
| kraak | 12 | 58-66 | ×1,0 | cel | 55% |
| geweld | 12 | 52-60 | ×1,15 | cel ×1,5, −15 gezondheid, hitte hoog | 65% |
| fraude | 11 | 68-70 | ×0,95 | geen cel: aangifte, boete 1,5 × gemiddelde buit na 24 u (advocaat halveert, kost 10 × W) | – |
| smokkel | 9 | 58-66 | ×1,25 | inleg (35% van gemiddelde buit, altijd vooraf, zwart) kwijt + partij weg | 50% |
| invloed | 9 (vanaf 8) | 65-67 | ×1,2 | steekpenning (25%, altijd vooraf) kwijt, FIOD +25 | – |

**Weg** (en waarom): `flessen` (dubbel met bedelen), `spuiten`, `deurbel` (slachtoffer, geen klus), `heling` (wordt de heler),
`scooter`, `parkeer`, `garagebox` (dubbel), `witwas` (wordt witwasroute), `bouwfraude`, `stroom`, `rivaal` (wordt `drugslab`),
`kasteel`, `stadion`, `scheepswerf`, `renbaan` (wordt `onlinecasino`), `satelliet`, `olympisch` (wordt witwassen via vastgoed),
`goudreserve`, `wereldbank`, `telefoon` (opgegaan in `hoimam`), `container` (wordt `uithalen`), `jacht` (wordt `monaco`).
**Erbij**: `tikkie`, `plofkraak`, `uithalen`, `ransomware`, `drugslab`, `douanier`, `sigaretten`, `zuidamerika`.
Ids zijn nu gelijk aan de naam. Klussen in Antwerpen, Londen en Genève vragen dat je daar bent (reizen, §9.9).

### 6.2 Kans en uitslag

```
kansVoor = basis + 4×min(4, rang − rangKlus) + 2×sterren + training(0..10) + uitrusting(0..8)
         + kleding(max 6) + familie(0..3) − hitte/5 − (hp<30 ? 10 : 0)          → begrensd 5..90
s        = minigame-score 0..1 (overslaan: geen s)
kans     = kansVoor + 30×(s − 0,5)            overslaan: kansVoor − 6           → begrensd 5..95
buit     = rnd(lo, hi) × (0,85 + 0,4×s)       overslaan: × 0,80
         × (1 + 0,005×trede) × (1 + 0,04×sterren) × (1 + kleding, max 0,10) × (1 + familie, max 0,05)
           totale vermenigvuldiger hooguit ×2,0
hitte    = hitteKlus × (1,5 − s)  (s ≥ 0,9: × 0,5)   overslaan: × 1,2;  mislukt: × 3
xp       = xpKlus × (0,9 + 0,2×s);  mislukt × 0,25;  overslaan × 0,9
```

Uitslagwoord voor de speler: Perfect (s ≥ 0,9), Goed (≥ 0,65), Matig (≥ 0,35), Slordig (< 0,35).
Voorbeeld zakkenrollen (kansVoor 74): perfect gespeeld (s 0,9) 86% en ×1,21 buit; gemiddeld (s 0,6) 77% en ×1,09; overslaan 68% en
×0,80. Verwachte opbrengst gemiddeld spelen is **×1,54** die van overslaan, perfect spelen **×1,91**. Goed spelen loont dus
duidelijk, overslaan blijft bruikbaar voor wie haast heeft. Een autoklikker haalt het slechtste rendement.
De kans die de speler ziet: "74% (met een goed gespeeld spel tot 89%)". Geen formules in beeld.
Lidmaatschap doet niets aan kans of buit.

De minigame levert `{s, duurMs, treffers, missers}` (ontwerp minigames). De server weigert `s` als `duurMs` onder het minimum
van dat spel ligt en markeert een speler met gemiddeld s > 0,97 over 50 spellen voor beheer.

### 6.3 Volledige tabel

Kolommen: r = rang · en = energie · kans = basiskans · buit in € · wacht in min:s (gratis) · hitte bij gelukt/mislukt ·
laatste kolom = inleg vooraf en/of gevolg als je wordt opgepakt. Spel = minigamesoort uit inventaris 04.

| r | id | Naam | Soort | Spel | en | kans | Buit € | XP | Wacht | Hitte | Inleg / gevolg |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 0 | bedelen | Bedelen bij Centraal | straat | talk | 3 | 80 | 20-40 | 3 | 1:15 | 2/6 | weggestuurd of boete 60 |
| 0 | zakkenrollen | Zakkenrollen op de Dam | straat | grab | 3 | 74 | 20-40 | 3 | 1:15 | 2/6 | weggestuurd of boete 60 |
| 0 | winkeldief | Winkeldiefstal bij de drogist | straat | sneak | 3 | 72 | 20-45 | 3 | 1:15 | 2/6 | weggestuurd of boete 65 |
| 1 | fiets | Fietsen jatten bij het station | straat | lock | 5 | 74 | 45-90 | 6 | 2:00 | 2/6 | weggestuurd of boete 130 |
| 1 | pakketjes | Pakketjes van de stoep | straat | lookout | 5 | 76 | 45-90 | 6 | 2:00 | 2/6 | weggestuurd of boete 130 |
| 1 | tikkie | Nep-Tikkie in de groepsapp | fraude | call | 6 | 68 | 65-130 | 7 | 3:00 | 1/3 | boete 150 |
| 2 | autokraak | Autokraak in de parkeergarage | kraak | lock | 8 | 66 | 120-250 | 10 | 3:15 | 3/9 | cel 5 min |
| 2 | envelop | Envelop afleveren in Noord | smokkel | route | 9 | 66 | 320-660 | 11 | 4:30 | 3/9 | inleg 170; cel 6 min |
| 2 | hoimam | "Hoi mam, nieuw nummer" | fraude | call | 8 | 68 | 110-230 | 10 | 4:00 | 1/3 | boete 250 |
| 3 | katalysator | Katalysatoren zagen | straat | saw | 9 | 74 | 130-280 | 13 | 3:45 | 2/6 | cel 4 min |
| 3 | tickets | Valse festivaltickets | fraude | hack | 10 | 68 | 180-370 | 14 | 5:00 | 1/3 | boete 410 |
| 3 | snackbar | Beschermgeld bij een snackbar | geweld | talk | 12 | 60 | 290-600 | 17 | 7:00 | 5/15 | cel 10 min, −15 gez. |
| 4 | villa | Villa leeghalen in Wassenaar | kraak | lock | 12 | 62 | 320-660 | 19 | 5:00 | 3/9 | cel 8 min |
| 4 | avondwinkel | Avondwinkel overvallen | geweld | heist | 14 | 56 | 470-970 | 22 | 8:15 | 5/15 | cel 13 min, −15 gez. |
| 4 | koper | Koperkabel van een bouwplaats | straat | saw | 11 | 76 | 210-430 | 17 | 4:30 | 2/6 | cel 5 min |
| 5 | apotheek | Apotheek na sluitingstijd | kraak | wire | 14 | 62 | 480-1.000 | 25 | 5:45 | 3/9 | cel 10 min |
| 5 | webshop | Nepwebshop met sneakers | fraude | call | 14 | 68 | 420-880 | 25 | 7:00 | 1/3 | boete 970 |
| 5 | pokerkelder | Illegale pokerkelder runnen | smokkel | deal | 15 | 64 | 1.200-2.500 | 26 | 7:30 | 3/9 | inleg 660; cel 12 min |
| 6 | ramkraak | Ramkraak bij een elektronicazaak | geweld | heist | 17 | 56 | 960-2.000 | 34 | 10:00 | 5/15 | cel 17 min, −15 gez. |
| 6 | plofkraak | Plofkraak op een pinautomaat | kraak | wire | 15 | 58 | 710-1.500 | 30 | 6:15 | 3/9 | cel 12 min |
| 6 | vijftigjes | Valse briefjes van vijftig | fraude | sort | 15 | 68 | 590-1.200 | 30 | 7:30 | 1/3 | boete 1.400 |
| 7 | havenroute | Smokkelroute via de haven | smokkel | route | 18 | 60 | 2.800-5.800 | 40 | 9:00 | 4/12 | inleg 1.500; cel 16 min |
| 7 | zuidas | Kantoor leeghalen op de Zuidas | kraak | peek | 17 | 62 | 990-2.100 | 38 | 7:00 | 4/12 | cel 13 min |
| 7 | horloge | Horlogeroof op een terras | geweld | grab | 19 | 56 | 1.400-2.900 | 42 | 11:00 | 6/18 | cel 20 min, −15 gez. |
| 8 | uithalen | Uithalen in de Waalhaven | smokkel | follow | 20 | 60 | 4.000-8.300 | 50 | 10:00 | 4/12 | inleg 2.200; cel 18 min |
| 8 | juwelier | Juwelier in de P.C. Hooft | geweld | heist | 21 | 56 | 2.000-4.200 | 52 | 12:15 | 6/18 | cel 22 min, −15 gez. |
| 8 | chanteren | Een vastgoedbaron chanteren | invloed | call | 22 | 65 | 2.900-6.100 | 60 | 16:30 | 2/6 | steekpenning 1.100; FIOD +25 |
| 9 | wapenlading | Wapenlading uit de Balkan | smokkel | route | 22 | 58 | 6.100-13.000 | 61 | 11:00 | 4/12 | inleg 3.300; cel 20 min |
| 9 | truckparking | Ladingdiefstal op een truckparking | geweld | sort | 23 | 58 | 2.800-5.700 | 64 | 13:30 | 6/18 | cel 25 min, −15 gez. |
| 9 | kunstveiling | Vervalste kunst veilen | fraude | deal | 21 | 68 | 1.800-3.800 | 58 | 10:30 | 2/6 | boete 4.200 |
| 10 | matchfixing | Een voetbalwedstrijd kopen | invloed | talk | 26 | 65 | 5.800-12.000 | 89 | 19:30 | 2/6 | steekpenning 2.200; FIOD +25 |
| 10 | geldtransport | Geldtransport onderscheppen | geweld | heist | 25 | 54 | 4.200-8.600 | 78 | 14:30 | 6/18 | cel 27 min, −15 gez. |
| 10 | ransomware | Ransomware bij een gemeente | fraude | hack | 23 | 68 | 2.600-5.400 | 71 | 11:30 | 2/6 | boete 5.900 |
| 11 | bankoverval | Bankoverval | geweld | safe | 27 | 52 | 6.000-13.000 | 94 | 15:45 | 6/18 | cel 29 min, −15 gez. |
| 11 | drugslab | Lab van een rivaal leeghalen | geweld | sneak | 27 | 56 | 5.700-12.000 | 94 | 15:45 | 6/18 | cel 29 min, −15 gez. |
| 11 | douanier | Een douanier op de loonlijst | invloed | talk | 28 | 67 | 7.800-16.000 | 107 | 21:00 | 2/6 | steekpenning 3.000; FIOD +25 |
| 12 | museum | Kunstroof uit het museum | kraak | wire | 27 | 60 | 6.000-12.000 | 105 | 11:15 | 4/12 | cel 21 min |
| 12 | goudtransport | Goudtransport op Schiphol | geweld | follow | 29 | 54 | 8.100-17.000 | 113 | 17:00 | 6/18 | cel 32 min, −15 gez. |
| 12 | sigaretten | Sigarettenlading uit Polen | smokkel | route | 28 | 62 | 15.000-31.000 | 109 | 14:00 | 4/12 | inleg 8.200; cel 25 min |
| 13 | havenbaas | De havenbaas omkopen | invloed | talk | 32 | 65 | 16.000-33.000 | 154 | 24:00 | 2/6 | steekpenning 6.100; FIOD +25 |
| 13 | antwerpen | Diamantroof in Antwerpen | kraak | safe | 29 | 60 | 8.400-17.000 | 127 | 12:00 | 4/12 | cel 23 min |
| 13 | verzekeraar | Losgeld van een verzekeraar | fraude | hack | 29 | 68 | 7.100-15.000 | 127 | 14:30 | 2/6 | boete 16.000 |
| 14 | londen | Veilinghuis in Londen | kraak | sneak | 31 | 62 | 11.000-24.000 | 152 | 13:00 | 5/15 | cel 24 min |
| 14 | voorkennis | Beurshandel met voorkennis | invloed | deal | 34 | 65 | 22.000-45.000 | 183 | 25:30 | 3/9 | steekpenning 8.400; FIOD +25 |
| 14 | monaco | Superjacht uit Monaco | smokkel | route | 32 | 58 | 33.000-69.000 | 156 | 16:00 | 5/15 | inleg 18.000; cel 29 min |
| 15 | casinokraak | De kluis van het casino | kraak | safe | 33 | 58 | 17.000-35.000 | 181 | 13:45 | 5/15 | cel 26 min |
| 15 | privejet | Privéjet vol cash onderscheppen | geweld | heist | 35 | 56 | 21.000-43.000 | 192 | 20:30 | 7/21 | cel 39 min, −15 gez. |
| 15 | onlinecasino | Illegaal online casino | fraude | hack | 33 | 70 | 13.000-28.000 | 181 | 16:30 | 3/9 | boete 31.000 |
| 16 | aanbesteding | Een gemeentelijke aanbesteding | invloed | check | 37 | 65 | 40.000-83.000 | 250 | 27:45 | 3/9 | steekpenning 15.000; FIOD +25 |
| 16 | geneve | Vrijhavenkluis in Genève | kraak | peek | 34 | 60 | 22.000-45.000 | 208 | 14:15 | 5/15 | cel 28 min |
| 16 | zuidamerika | Een eigen lijn uit Zuid-Amerika | smokkel | follow | 35 | 60 | 57.000-120.000 | 215 | 17:30 | 5/15 | inleg 31.000; cel 33 min |
| 17 | centralebank | De kluis van de Centrale Bank | kraak | safe | 36 | 58 | 31.000-64.000 | 247 | 15:00 | 5/15 | cel 29 min |
| 17 | rechter | Een rechter in je zak | invloed | talk | 39 | 65 | 55.000-110.000 | 295 | 29:15 | 3/9 | steekpenning 21.000; FIOD +25 |
| 17 | cryptobeurs | Een cryptobeurs laten verdwijnen | fraude | hack | 36 | 68 | 25.000-53.000 | 247 | 18:00 | 3/9 | boete 58.000 |
| 18 | lobbyist | Een lobbyist op de loonlijst | invloed | talk | 41 | 65 | 75.000-160.000 | 347 | 30:45 | 3/9 | steekpenning 29.000; FIOD +25 |
| 18 | kaaiman | Stichting op de Kaaimaneilanden | fraude | memory | 38 | 68 | 35.000-72.000 | 292 | 19:00 | 3/9 | boete 80.000 |
| 18 | tanker | Een olietanker kapen | geweld | route | 40 | 54 | 54.000-110.000 | 308 | 23:15 | 7/21 | cel 46 min, −15 gez. |
| 19 | kartelvrede | Vrede tussen twee kartels | invloed | talk | 43 | 65 | 100.000-210.000 | 407 | 32:15 | 3/9 | steekpenning 39.000; FIOD +25 |
| 19 | rotterdam | De haven van Rotterdam | smokkel | follow | 41 | 60 | 150.000-310.000 | 353 | 20:30 | 5/15 | inleg 79.000; cel 39 min |
| 19 | kroonjuwelen | De kroonjuwelen | kraak | sneak | 40 | 58 | 58.000-120.000 | 345 | 16:45 | 5/15 | cel 32 min |

Wachttijd = `max(60 s, en × 25 s × soortfactor)` met straat 1, kraak 1, fraude 1,2, smokkel 1,2, geweld 1,4, invloed 1,8.
Celstraf = `(2 + 1,6 × r) × soortfactor` minuten (straat 0,6, kraak 1, smokkel 1,2, geweld 1,5). Buit is zo gekozen dat
`kans × gemiddelde buit − inleg ≈ W(r) × energie × soortfactor`: zwaardere soorten verdienen meer per energie maar je
riskeert meer (cel, gezondheid, inleg).

## 7. Politie, hitte, cel en ziekenhuis

### 7.1 Hitte en sterren
Hitte 0-100, zakt 1 per 2 min (×L). Sterren: ★ 20 · ★★ 40 · ★★★ 60 · ★★★★ 80 · ★★★★★ 95. Zelfde schaal in de stad.

| Sterren | Gevolg |
|---|---|
| elke 5 hitte | −1 kans (max −20) |
| ★ en hoger | bij elke klus, dealronde of witwasronde kans op een controle: 3% × sterren |
| ★★★ | dealen: pakkans ×1,5 |
| ★★★★ | mislukte klus = altijd opgepakt, geen vluchten; cel ×1,25 |
| ★★★★★ | elk kwartier 25% kans op een inval thuis (cel 15 min ×L) tenzij je ondergedoken bent |

**Controle** (venster met drie knoppen): *Meewerken*: boete 5% van je zwart in je zak, hitte −10. *Vluchten*: minigame,
kans 45 + behendigheid/rijden + autobonus (0..10) − 6 × sterren; gelukt hitte +5, mislukt cel `5 × sterren` min.
*Omkopen*: `3 × W(r) × sterren²`, werkt altijd tot ★★★, daarboven 70%.

**Onderduiken**: 15-120 min, geen klussen, dealen of witwassen; wel bank, training en casino. Hitte −2 per min (×1/1,25/1,5).
Kost `0,2 × W(r)` per minuut (onderduikadres), betaalbaar met zwart.

### 7.2 Opgepakt na een mislukte klus
Kans per soort (§6.1). Daarna kies je: *Vluchten* (minigame, kans als bij controle; mislukt: cel ×1,25, −10 gezondheid),
*Praten* (gesprek, kans 30 + 1,2 × Charisma; mislukt: cel ×1,2), of *Meegaan* (cel ×0,8). Beslag: 5% van het zwarte geld in
je zak (niet in je kluis). Fraude en invloed hebben geen arrestatie maar een eigen spoor (§7.5).

### 7.3 Cel
`cel = straf × (1 + hitte/200) × (1 − 1% × Charisma) × kleding × L`, begrensd op 60 min.
In de cel: energie half zo snel, bajeswerk (4 minigames, elk 2 min, straf −10%, betaalt `2 × W(r)` wit), bezoek van je
familie (één keer per straf −15%). Na vrijkomen: hitte −20.

### 7.4 Borg en ontsnappen
- **Borg** = `resterende minuten × W(r) × (1 − 1% × Charisma)`, van je bankrekening. Met zwart via een advocaat: ×1,5.
  Een minuut cel kost je ±0,5 × W(r) aan gemiste energie; borg kost W(r). Borg is gemak, geen winst. Voorbeeld Gangster,
  20 min over: €1.640. Peetvader 30 min: €43.900 (was ±€5 mln door de 12-rangenfout).
- **Ontsnappen**: één poging per straf, minigame (bestaande ontsnapscène). Kans 35 + behendigheid 0,6/level + s-correctie
  ±15. Gelukt: vrij, hitte naar minstens 60 (★★★). Mislukt: +50% resterende straf, hitte +20.

### 7.5 Aangifte en FIOD
- **Aangifte** (fraude): open boete, na 24 u automatisch afgeschreven (bank eerst, dan zwart). Met een advocaat (`10 × W(r)`)
  gehalveerd. Drie open aangiftes tegelijk: zitting, 30 min cel ×L.
- **FIOD-dossier** (invloed): mislukt +25, gelukt +3, −10 per dag. Bij 100: inval. 25% van al je zwart (zak en kluis) in
  beslag, je duurste zaak 24 u dicht, 60 min cel, dossier terug naar 30.

### 7.6 Ziekenhuis
Gezondheid 0 (geweld, knokken, woekeraar, huurmoord): 20 min ziekenhuis ×L, eigen risico `30 × W(r)` van de bank.
Direct ontslag tegen `60 × W(r)`. Daarna gezondheid 50.

## 8. Geld: zwart en wit

| Rekening | Wat | Risico | Waarvoor |
|---|---|---|---|
| **Zwart in je zak** | buit uit klussen, dealen, huurmoorden, heler | 5% beslag bij elke arrestatie, controle-boete, 25% bij FIOD-inval | straat: wapens, inleg, steekpenning, onderduiken, heler, woekeraar, casino, kleding op de markt |
| **Kluis thuis** | zwart dat je wegzet | alleen FIOD-inval | bewaren |
| **Bankrekening (wit)** | loon, zaken, rente, verkoop, witgewassen geld | geen | alles officieels: sparen, beleggen, vastgoed, zaken, borg, belasting, kliniek, winkels |

Kluis: niveau 1-5 met ruimte €10.000 / €100.000 / €1 mln / €10 mln / €50 mln, kosten €2.000 / €25.000 / €300.000 /
€3,5 mln / €20 mln (wit). VIP en HR zetten zwart automatisch weg tot de kluis vol is.
Er is geen "contant wit" meer en geen verborgen setter die uitgaven eerst van zwart haalt: elke betaling kiest een rekening,
met een standaard per soort aankoop die de speler ziet.

## 9. Bank, beleggen en bezit

Alles in dit hoofdstuk draait op de server (`/api/bank/*`, `/api/markt/*`, `/api/bezit/*`) en schrijft in het grootboek (§14).

### 9.1 Betaalrekening en sparen
- Betaalrekening: geen rente, geen kosten. Opnemen naar contant kan niet: op straat betaal je met zwart of je pint met wit.
- Spaarrekening: **0,10% per dag**, dagelijks om 05:00 over het laagste saldo van die dag, tot `10 × I(r)`; daarboven 0%.

### 9.2 Deposito's

| Looptijd | Rente totaal | Per dag | Eerder stoppen |
|---|---|---|---|
| 1 dag | 0,40% | 0,40% | geen rente, −1% |
| 3 dagen | 1,50% | 0,50% | idem |
| 7 dagen | 4,00% | 0,57% | idem |
| 14 dagen | 9,00% | 0,64% | idem |

Langer is nu per dag beter. Plekken 2 / 4 / 6. Minimaal €1.000. Samen hooguit `15 × I(r)` (×1 / ×1,25 / ×1,5).
Rente gaat bij afloop naar de bankrekening (bronheffing 20%, zie §9.10). Geen automatisch herbeleggen voor gratis spelers;
VIP en HR kunnen "automatisch verlengen" aanzetten.

### 9.3 Lenen

| | Bank | Woekeraar (Ome Sjors, Katendrecht) |
|---|---|---|
| Vanaf | Luitenant | Dief |
| Hoeveel | 40% van je onderpand (vastgoed + zaken tegen 60% van hun waarde) | `3 × I(r)` zwart |
| Rente | 0,20% per dag | 2% per dag |
| Looptijd | 14 dagen, aflossen wanneer je wilt | 7 dagen |
| Te laat | +0,5% per dag, na 3 dagen verkoopt de bank onderpand tegen 80% | knokploeg: −40 gezondheid, schuld ×1,5 van zwart en kluis gehaald, 7 dagen geen woekeraar |
| Max tegelijk | 1 | 1 |

De bank helpt middenspelers een zaak eerder te kopen; de woekeraar helpt een beginner aan inleg voor smokkel, tegen een echt risico.

### 9.4 De markt (server)
Eén proces `server/markt.js` maakt elke 5 minuten een nieuwe koers voor elk fonds, elke coin, elke vastgoedsoort en elke
autoklasse, en bewaart die in `markt_koers`. De browser krijgt alleen verleden en heden.

```
ln F(t+dt) = ln F(t) + μ·dt                                  (fundament, langzaam stijgend)
x(t+dt)    = x(t) − κ·(x − ln F)·dt + σ·√dt·Z + β·sector + markt + schok
P          = e^x
```

- `Z` uit `crypto.randomInt` (geen vaste seed). κ = 0,5 per dag trekt de koers terug naar het fundament (geen eeuwige drift).
- **Nieuws** (`server/nieuws.js`): elk uur per sector 20% kans op een bericht met een schok van −12% tot +10%, uitgesmeerd over
  15-60 min. Berichten staan in een wachtrij die 30 min van tevoren vastligt; alleen de klus `voorkennis` laat er één zien.
- **Spelersgedrag beweegt de markt**: ligt het aantal smokkelklussen van gisteren 30% boven het weekgemiddelde, dan komt
  "Douane verscherpt de controles" (Maashaven Overslag −3 tot −6%). Zo voor elke soort een gekoppeld fonds.
- Kosten per aan- of verkoop 0,5% (aandelen), 1% (crypto). Geen korting voor lidmaatschap.
- Eén koers voor iedereen; aankoop en verkoop tegen de koers van het moment van het serververzoek.

### 9.5 Aandelen

| Code | Fonds | Sector | μ per dag | σ per dag | Dividend per dag |
|---|---|---|---|---|---|
| OBL | Staatsobligatie NL | staat | 0,02% | 0,2% | 0,05% |
| DBG | Domstad Bankgroep | bank | 0,10% | 1,8% | 0,04% |
| GVF | Gracht Vastgoed | vastgoed | 0,08% | 1,2% | 0,06% |
| MHO | Maashaven Overslag | haven | 0,12% | 2,0% | 0,03% |
| LLE | Lage Landen Energie | energie | 0,10% | 2,2% | 0,03% |
| PLV | Polderveld Luchtvaart | luchtvaart | 0,14% | 3,0% | 0 |
| NEO | Neon Uitgaansgroep | horeca en gokken | 0,16% | 3,5% | 0 |
| CDT | Cyberdijk Techniek | techniek | 0,20% | 4,5% | 0 |

Verwacht rendement 0,07% tot 0,20% per dag, met echt risico. Plafond: de waarde van je portefeuille plus de aankoop mag
`20 × I(r)` (×1 / ×1,25 / ×1,5) niet overschrijden; koerswinst daarboven mag je houden, maar je koopt pas weer bij als je onder
het plafond zit. Dividend naar de bank, 20% bronheffing.

### 9.6 Crypto
- **OnderCoin (ODC)**: μ 0, σ 6% per dag, sprongen bij nieuws. Geen uitkering meer (staking weg).
- **Memecoins**: elke 6 uur één nieuwe. Pad en einde worden bij het maken door de server getrokken en geheim bewaard
  (`markt_coin.einde` alleen server). Verwachte waarde voor een koper ±−15%: het is gokken. Geen zichtbare daling vooraf.
  Max inleg per coin `1 × I(r)`.
- "Echte" nieuwe coins verdwijnen.
- Kopen met wit via de beurs (1%) of met zwart via de cryptoboer (8% opslag): dat is witwasroute 4 (§10).

### 9.7 Gebeurtenissen die de economie raken (elke 3 uur één)
Razzia in een stadsdeel (hitte ×1,5 daar, 60 min) · Transport op de A12 (extra klus 30 min, één poging, buit ×3) ·
Stroomstoring (kraak +5 kans in een stadsdeel, 45 min) · Feestavond (dealprijs +20% in één buurt) · Beurspaniek (één sector
−8%, herstelt in 2 dagen) · Grote vangst (smokkel: cel ×1,5, 60 min) · Veiling (bieden met wit op een uniek kledingstuk; geld
verdwijnt: put voor rijke spelers) · Havenstaking (MHO −5%, smokkelbuit +15%).

### 9.8 Zaken
18 zaken in 6 rijen, elke zaak één keer te koop, 3 levels. Prijs = `4 × I(rang van de rij) × (1 / 1,25 / 1,5)`.
De bedragen hieronder zijn netto per dag: omzet min personeel en onderhoud (25% van de omzet) min 20% belasting.
Omzet = netto / 0,6. Geld loopt per uur in de kas; de kas loopt vol na 12 / 18 / 24 uur. Ophalen gaat naar de bank.
Witwascapaciteit per zaak per dag = 1,5 × netto.

| Rij (vanaf) | Zaak | Prijs | Netto lvl 1 | Lvl 2: prijs → netto | Lvl 3: prijs → netto |
|---|---|---|---|---|---|
| 1 (Loopjongen) | Fietsenmaker | 51.000 | 3.100 | 77.000 → 4.600 | 150.000 → 6.100 |
| 1 | Kapperszaak | 63.000 | 3.800 | 95.000 → 5.700 | 190.000 → 7.600 |
| 1 | Snackbar | 76.000 | 4.600 | 110.000 → 6.800 | 230.000 → 9.100 |
| 2 (Inbreker) | Wasserette | 110.000 | 5.500 | 170.000 → 8.300 | 330.000 → 11.000 |
| 2 | Belwinkel | 140.000 | 7.000 | 210.000 → 11.000 | 420.000 → 14.000 |
| 2 | Nagelstudio | 170.000 | 8.500 | 260.000 → 13.000 | 510.000 → 17.000 |
| 3 (Gangster) | Autowasstraat | 240.000 | 11.000 | 360.000 → 16.000 | 720.000 → 22.000 |
| 3 | Bruin café | 310.000 | 14.000 | 470.000 → 21.000 | 930.000 → 28.000 |
| 3 | Kledingzaak | 370.000 | 17.000 | 560.000 → 25.000 | 1.100.000 → 33.000 |
| 4 (Luitenant) | Nachtclub | 540.000 | 22.000 | 810.000 → 32.000 | 1.600.000 → 43.000 |
| 4 | Garagebedrijf | 670.000 | 27.000 | 1.000.000 → 40.000 | 2.000.000 → 54.000 |
| 4 | Bouwbedrijf | 810.000 | 32.000 | 1.200.000 → 49.000 | 2.400.000 → 65.000 |
| 5 (Capo) | Transportbedrijf | 1.200.000 | 42.000 | 1.800.000 → 63.000 | 3.600.000 → 84.000 |
| 5 | Hotel aan de gracht | 1.500.000 | 53.000 | 2.300.000 → 79.000 | 4.500.000 → 110.000 |
| 5 | Jachthaven | 1.800.000 | 63.000 | 2.700.000 → 95.000 | 5.400.000 → 130.000 |
| 6 (Schaduwbaas) | Overslagbedrijf | 2.600.000 | 78.000 | 3.900.000 → 120.000 | 7.800.000 → 160.000 |
| 6 | Grand Casino | 3.200.000 | 96.000 | 4.800.000 → 140.000 | 9.600.000 → 190.000 |
| 6 | Rederij | 3.900.000 | 120.000 | 5.900.000 → 180.000 | 12.000.000 → 230.000 |

Terugverdientijd level 1: 17 dagen (rij 1) tot 33 dagen (rij 6); upgrades zijn trager. Max zaken tegelijk 6 / 9 / 12.
Verkopen: 60% van alles wat erin zit, direct naar de bank. **Zaakgebeurtenis** (1 per zaak per 3 dagen, kies binnen 24 u):
inspectie (betaal `0,5 × netto` of 30% kans 24 u dicht), afpersing door een rivaal (betaal, weiger: 40% kans brand = 2 dagen
dicht, of los op met een geweldklus), personeel wil opslag (+5% kosten of −10% omzet een week). Geen reactie = slechtste keuze.
Weg: vestigingen, ×1,25 per vestiging, 5 levels, `BIZ_BOOST`, inkomen per speldag, vastgoedzaken.

### 9.9 Vastgoed, woning, auto's en reizen
**Panden** (één systeem, vervangt beleggingspanden, Vastgoedfonds en vastgoedzaken):

| Pand | Vanaf | Prijs bij start | σ per dag |
|---|---|---|---|
| Garagebox in Delfshaven | Boef | 35.000 | 0,6% |
| Studio in Lombok | Boef | 180.000 | 0,7% |
| Bovenwoning op Katendrecht | Ritselaar | 350.000 | 0,8% |
| Rijtjeshuis in Rijnstad | Gangster | 450.000 | 0,8% |
| Grachtenpand | Luitenant | 1.600.000 | 1,0% |
| Bedrijfshal Waalhaven | Kapitein | 2.500.000 | 1,2% |
| Kantoorpand De Zuidkant | Rechterhand | 6.000.000 | 1,4% |
| Woontoren-etage Kop van de Maas | Schaduwbaas | 12.000.000 | 1,5% |

Prijs volgt de servermarkt (μ 0,03% per dag, nieuws "rente omhoog" enz.). Huur bruto 0,8% per dag, onderhoud 0,1%, 20%
belasting over het verschil: netto ±0,56% per dag plus koersverloop. Kopen: 4% overdrachtsbelasting, verkopen: 1% notaris,
minimaal 72 u houden. Max 3 / 5 / 8 panden. Panden tellen als onderpand.

**Woning** (waar je woont, apart van panden): 8 woningen van Onder de brug (gratis) tot Landgoed. Huren (per dag van de bank)
of kopen. Geeft energietank +0 tot +60 en ruimte voor kluisniveaus (Onder de brug max 1, Landgoed max 5). Huur te laat:
na 3 dagen uitgezet. Detail (inrichting, plekken) bij het ontwerp karakter/kleding en de stad.

**Auto's als bezit**: 6 klassen (Brik, Stadsauto, Middenklasse, Sport, Luxe, Exoot), waarde = basis × klasse-index van de markt
(σ 1,5% per dag, κ terug naar 1) × staat. Afschrijving 0,2% per dag, stalling 0,05% per dag. Garage 4 / 8 / 12. Je beste auto
geeft +2 tot +10 vluchtkans en snellere reistijd. Afzet: heler (zwart, 70%, direct), particulier met papieren (wit, 75% na
25% papierkosten, 2 per dag, witwasroute 6), sloop (zwart, 40%, hitte −10).

**Reizen**: drie stadsdelen (Maashaven, Domstad, Grachtengordel). Klussen hebben een stadsdeel; buiten je stadsdeel −3 kans.
Dealprijzen verschillen per stadsdeel. Buitenland (vanaf Ritselaar): Antwerpen, Londen, Genève, Dubai; vier klussen
vragen het, plus goedkope inkoop voor dealen en smokkel (inleg −20%). Tijdens reizen geen klussen, wel bank en training.

### 9.10 Belasting en onderhoud (de rem)

| Heffing | Wanneer | Tarief |
|---|---|---|
| Bronheffing | rente, dividend, huur, zaakwinst | 20% (zit al in de nettobedragen) |
| Vermogensbelasting | dagelijks 05:00 | 0,3% per dag over wit vermogen tussen `30 × I(r)` en `150 × I(r)`; 0,6% daarboven |
| Overdrachtsbelasting | pand kopen | 4% |
| Onderhoud | zaken (in netto), panden 0,1%/dag, auto's 0,05%/dag + afschrijving | – |
| Woning | huur of 0,05%/dag eigenaarslasten | – |

Wit vermogen = bank + deposito's + aandelen + crypto + panden + zaken (60% van inleg) + auto's. Zwart telt niet, maar zwart
kan niet renderen en lekt bij elke arrestatie. Vrijstelling bij Gangster €1,8 mln, bij Peetvader €33 mln.

## 10. Witwassen

Zwart wordt alleen wit via de server (`POST /api/witwas`). Geen route is gratis; de goedkoopste vraagt een zaak.

| # | Route | Vanaf | Kosten | Duur | Dagplafond (gratis) | Risico |
|---|---|---|---|---|---|---|
| 1 | Eigen zaak (boeken) | eerste zaak | 15% | 60 min ×L | 1,5 × netto van je zaken | controle: 2% × (bedrag / plafond) per ronde, minigame "boeken" halveert; bij controle 40% in beslag, FIOD +20 |
| 2 | Ome Kees | Loopjongen | 35%, −1 punt per 10 rondes, min 25% | 30 min ×L | 1 × I(r) | 3%: Kees is ermee vandoor, 50% weg |
| 3 | Casino | Groentje | 10% kassaheffing op fiches gekocht met zwart, plus huisvoordeel | direct | 0,5 × I(r) | verdenking (ontwerp casino): 1 u ban, fiches 25% in beslag |
| 4 | Crypto | Sjacheraar | 8% opslag + 1% beurs + koersrisico | 6 u ×L | 0,5 × I(r) | 4%: melding fiscus, 40% boete |
| 5 | Vastgoed onder de tafel | eerste pand | max 30% van de koopsom zwart; 4% + 1% + koersrisico | 72 u houden | 30% van de koopsom | 5%: notaris valt door de mand, zwarte deel weg |
| 6 | Auto met papieren | Dief | 25% | 120 min ×L | 2 auto's | 3%: auto in beslag |

Dagplafonds 1-4 ×1 / ×1,25 / ×1,5 (gratis/VIP/HR); de kosten zijn voor iedereen gelijk. Handel verlaagt kosten met max 10
punten (niet onder 10%). Gemiddeld kost witwassen ±22%. Weg: dubbel afboeken (inventaris 02, fout 1-2), wapenkisten als
wasstraat, munt zonder huisvoordeel, `wwKeesCap` in de rangindex, verversen om een slechte ronde te ontlopen (de server boekt
bij de start af).

## 11. Wat blijft, wat verandert, wat weg kan

| Systeem | Blijft | Verandert | Weg |
|---|---|---|---|
| **Families** | gesprek met 3 vragen, 8 familierangen, eer, duel om de leiding, grote familieklus | 6 families op de server (2 per stadsdeel: Nieuwe Garde, Colombra, Volkov, Halcones, Lucchetti, Erven Morano), echte spelers als leden. Dagelijks 3 missies + grote klus (kans zoals een klus 1 rang boven je, buit `8 × W(r) × 40`). **Wijkenstrijd per week**: eer die leden in een wijk halen telt voor die wijk; winnaar krijgt een week −10% hitte en +5% dealprijs daar. Familiekas: 2% van de buit van leden automatisch, 30% daarvan gaat op aan omkoping (put), de rest maandag naar de top 10 eer. Baas = meeste eer vorige week, uit te dagen met het duel. | 12 lokale families, oorlog per speler gesimuleerd, grote klus tot €20 mln, feud-ban van 5 dagen |
| **Werk** (baantjes) | wit en zonder risico | 10 baantjes (afwasser tot havenplanner) die je start en laat lopen (1-8 u, ook offline). Loon `9 × W(r)` per uur, wit. | 27 klusjes met korte wachttijd |
| **Dealen** | buurten, afspraken, netwerkniveaus, straatdealers | 6 producten (wiet, hasj, xtc, speed, coke, ketamine). Inkoop bij de groothandel (zwart), prijzen per buurt per uur van de server en voor iedereen gelijk; elke verkoop drukt de buurtprijs 0,2%, herstel 5% per uur. Verkoopronde 2 energie, pakkans `4% × (1 + hitte/50)`: partij weg en cel. Rendement ±1 × W(r) per energie, winst zit in slim kopen en reizen. Straatdealers 2 / 3 / 4, elk 20 eenheden per dag, 5% per dag kans opgepakt. | 13 producten, prijsblokken op de lokale klok |
| **Huurmoorden** | contracten, 4 methodes, wraak | 12 contracten vanaf Soldaat, voorbereiding 20-60 min, uitvoeren als minigame met je eigen personage, 30 energie, buit `1,5 × W(r) × 30 / kans`, hitte +15, cel 45 min. Wraak in 20% van de gevallen: 12 u om te reageren; niet reageren kost 50% eer, geen ban. | anonieme figuren, 3 gezocht-niveaus, ban bij offline zijn |
| **Training** | levels als minigame-sessies | 8 vaardigheden tot 25 (§4.4), plekken tegelijk | 12 vaardigheden tot 50, ±€260 mln kosten, kalmte |
| **Ontspannen** | – | energie bijkopen (§4.1) | 9 ontspanningen met buffs van uren |
| **Wapens en uitrusting** | 5 soorten, per soort telt de beste | bonus per misdaadsoort (0 tot +8), verkopen voor 50%, zwart of wit | skins en kisten (geen loot boxes; skins worden beloningen) |
| **Codes** | eenmalige promocodes via de server | max €1.000 of iets cosmetisch | geldcodes (`jackpot`, `trainwreck`), VIP via code, rangcodes (promotie betaalt zelf uit) |
| **Ranglijst** | per categorie | alleen echte spelers, vermogen door de server berekend | NPC-rivalen |

## 12. Geldbronnen, putten en de rekensom

### 12.1 Per fase (gratis speler, gemiddelde uit het model)

| Fase | Actief per dag | Passief per dag | Grootste putten |
|---|---|---|---|
| Begin (rang 0-5, dag 0-3) | €7k-32k zwart | 0-€2k | training, kluis, eerste zaak, borg, inleg |
| Midden (rang 6-13, dag 4-31) | €50k-230k | €5k-55k | zaken en upgrades, panden, witwaskosten 22%, kleding, auto's |
| Laat (rang 14-19, dag 38-90) | €300k-1,3 mln | €100k-900k | upgrades rij 5-6, vermogensbelasting, veilingen, onderhoud |
| Eindspel (na dag 90) | ±€1,3 mln | ±€0,9 mln | vermogensbelasting 0,3-0,6% per dag, beslag, energie bijkopen |

### 12.2 Waarom het niet exponentieel ontspoort
1. **Actief inkomen** is energie × W(r): vast per dag zodra je Peetvader bent (gratis ±€1,27 mln, HR ±€1,87 mln).
2. **Passief inkomen** is begrensd door het aantal zaken (6/9/12) en panden, en door plafonds in `I(r)`. Max zaken gratis:
   de 6 duurste op level 3 = ±€0,9 mln per dag. Deposito's: `15 × I(19) × 0,64% × 0,8` = ±€84k per dag. Aandelen: ±€30k.
   Geen product groeit mee met je vermogen. Rente op rente kan alleen binnen een plafond.
3. **Vermogensbelasting** vreet boven de vrijstelling. Evenwicht voor een gratis Peetvader die niets uitgeeft:
   instroom na witwassen en vaste uitgaven ≈ €1,83 mln per dag. Tussen €33 mln en €164 mln gaat er 0,3% af
   (bij €164 mln: €0,39 mln per dag), daarboven 0,6%: `164 + (1,83 − 0,39) / 0,006 ≈` **€404 mln**. Daar stopt de groei.
   HR: ±€0,5 mrd. Het model haalt na een jaar €316 mln (gratis) en €418 mln (HR) en vlakt af.
4. **Ter vergelijking**: het oude spel gaf ±€5 mrd per dag uit zaken en tot 30% per dag op deposito's zonder einde.

| Dag | 7 | 30 | 60 | 90 | 180 | 365 |
|---|---|---|---|---|---|---|
| Vermogen gratis | €0,1 mln | €1,4 mln | €5,8 mln | €19 mln | €139 mln | €316 mln |
| Vermogen HR | €0,2 mln | €3,6 mln | €20 mln | €59 mln | €238 mln | €418 mln |
| Passief/actief gratis | 7% | 24% | 35% | 37% | 72% | 72% |

Het model staat als `scripts/sim/economie.js` in de repo en draait mee in de tests (zie "Hoe we testen").

## 13. Lidmaatschap: de menukaart

Eén bron in de code: `LID` in `public/js/kern/regels.js`. Lidmaatschapsscherm, landingspagina en website lezen die tabel.

| Klikspel | Gratis | VIP | High roller |
|---|---|---|---|
| **Tempo** | | | |
| Energie +1 elke | 60 s | 50 s | 40 s |
| Basistank energie | 150 | 200 | 250 |
| Wachttijden (klus, cel, ziekenhuis, training, reizen, witwassen, bouwen) | 100% | 80% | 65% |
| Hitte zakt | 1 per 2 min | 1 per 96 s | 1 per 78 s |
| Trainingsplekken tegelijk | 1 | 2 | 3 |
| Baantjes tegelijk | 1 | 1 | 2 |
| XP-boost (+25%, 30 min) per dag | 0 | 1 | 2 |
| Reis naar het buitenland | 45 min | 36 min | 15 min (privéjet) |
| **Gemak** | | | |
| Kas van zaken loopt vol na | 12 u | 18 u | 24 u |
| Zwart automatisch naar de kluis | – | ja | ja |
| Deposito automatisch verlengen | – | ja | ja |
| Meldingen (energie vol, cel voorbij, kas vol, deposito klaar) | – | ja | ja |
| Koersen | grafiek 24 u | 7 dagen + koersalarm | 30 dagen + alarm + limietorders |
| Grootboek terugkijken | 7 dagen | 30 dagen | 90 dagen + export (csv) |
| Outfits bewaren | 2 | 5 | 10 |
| **Limieten** | | | |
| Zaken / panden / garage | 6 / 3 / 4 | 9 / 5 / 8 | 12 / 8 / 12 |
| Depositoplekken en -plafond | 2, ×1 | 4, ×1,25 | 6, ×1,5 |
| Aandelenplafond, witwasplafond per dag | ×1 | ×1,25 | ×1,5 |
| Straatdealers | 2 | 3 | 4 |
| Dagdoelen / contracten tegelijk / reekspauzes | 3 / 1 / 1 | 4 / 2 / 2 | 5 / 3 / 2 |
| Max inzet casino (kansen gelijk) | ×1 | ×2 | ×4 |
| **Inhoud** | | | |
| Pixelstad | – | ja (32 gebouwen) | ja (36 gebouwen, extra lijn, zie ontwerp stad) |
| Kledinglijn | winkels | winkels | plus HR-lijn (binnen dezelfde plafonds) |
| Naam in ranglijst | gewoon | VIP-label | High roller-label en kleur |
| High roller-zaal in het casino | – | – | ja |
| **Nooit** | | | |
| Kans op klussen, buit, XP per klus, casinokansen, startgeld, vermogen | gelijk | gelijk | gelijk |

**Prijsvoorstel**: VIP **€6,99** per 30 dagen, High roller **€8,99** per 30 dagen. Kwartaal: €17,99 en €22,99.
Onderbouwing: HR geeft ten opzichte van VIP ruim twee keer zoveel extra (tempo 1,5 tegen 1,2, plekken 3 tegen 2, 24 u kas,
alle limieten ×1,5, vier stadsgebouwen en een verhaallijn) voor €2 meer. Wie VIP overweegt, ziet dat €2 het verschil is en
neemt HR; VIP bestaat vooral als vergelijkingspunt. De oude €4,99 / €9,99 maakt HR twee keer zo duur, en dan kiest een
twijfelaar juist VIP. €8,99 blijft onder de grens van €10 die spelers als "een tientje per maand" voelen.
Tempo-effect op het pad: VIP is ±17% sneller Peetvader, HR ±31%. Dat voelt als echt voordeel zonder dat gratis spelers
kansloos zijn: de ranglijst op buit per week telt per lidmaatschap apart mee (drie lijsten) én in één totaallijst.

## 14. Grootboek en servergezag

### 14.1 Tabellen (nieuw schema, leeg begin)

```sql
saldo       (speler_id, rekening ENUM('zwart','kluis','bank','fiches'), bedrag BIGINT, PK(speler_id, rekening))
grootboek   (id BIGINT AI, speler_id, tijd DATETIME(3), rekening, bedrag BIGINT, saldo_na BIGINT, soort VARCHAR(24),
             ref VARCHAR(40), detail JSON, INDEX(speler_id, tijd))
deposito    (id, speler_id, bedrag, rente_bp, start, eind, verlengen)      lening (id, speler_id, soort, hoofdsom, rente_bp, start, eind, open)
positie     (speler_id, product, stuks DECIMAL(20,6), kostprijs)          markt_koers (product, tijd, koers)  -- 5 min, na 30 d per uur
markt_nieuws(id, tijd_zichtbaar, sector, tekst, effect_bp, uitgevoerd)  markt_coin (id, naam, start, einde, eindsoort, pad_seed)
zaak        (speler_id, zaak_id, level, gekocht, kas_sinds, bouw_klaar, gebeurtenis JSON)
pand        (id, speler_id, soort, aankoop, gekocht, zwart_deel)          auto (id, speler_id, model, klasse, basis, staat, gestolen)
witwas      (id, speler_id, route, bedrag, kosten, start, klaar, uitkomst)
justitie    (speler_id, fiod, aangiftes JSON, cel_tot, cel_straf_s, ziekenhuis_tot)
bron        (speler_id, energie_w, energie_t, hp_w, hp_t, hitte_w, hitte_t)
dag         (speler_id, dag_nr, doelen JSON, reeks, pauzes, boosts)       contract (id, speler_id, sjabloon, voortgang, verloopt)
familie, familie_lid, familie_week, familie_kas                           -- zie §11
```
`einde`, `eindsoort` en `pad_seed` van `markt_coin` gaan nooit naar de browser.

`soort` in het grootboek is een vaste lijst: `klus, klus_inleg, steekpenning, deal_in, deal_uit, huurmoord, baantje, zaak_kas,
zaak_koop, zaak_upgrade, zaak_verkoop, pand_koop, pand_verkoop, huur, rente, dividend, deposito_in, deposito_uit, lening_in,
lening_aflos, aandeel_koop, aandeel_verkoop, crypto_koop, crypto_verkoop, witwas_in, witwas_uit, borg, boete, beslag, kliniek,
ziekenhuis, training, energie, kleding, uitrusting, woning, belasting_vermogen, belasting_bron, casino_in, casino_uit,
familie, promotie, dagdoel, contract, code, kluis, overboeking`. Elke boeking gaat via één functie
`boek(conn, spelerId, rekening, bedrag, soort, ref, detail)` binnen een transactie die het saldo vergrendelt
(`SELECT … FOR UPDATE`) en weigert onder nul.

### 14.2 Wat de server beslist
Alles wat geld, XP, energie, hitte of tijd raakt: `POST /api/klus {id, s, duurMs, overslaan}` gooit de dobbelsteen met de
gedeelde formule (`public/js/kern/kans.js`, ook in Node geladen) en boekt buit, XP, hitte, cel. De browser speelt de minigame
en toont de uitslag. Verder: bank, markt, bezit, witwassen, dealen, huurmoord-uitbetaling, codes, lidmaatschap.
De browser bewaart alleen nog weergave en voortgang zonder geldwaarde (rondleiding, instellingen, laatste pagina).

### 14.3 Scherm "Geldstromen"
Per dag en per week: inkomsten per bron, uitgaven per soort, saldo per rekening, met filter op soort. Bovenaan drie getallen:
vandaag verdiend, vandaag uitgegeven, vermogen. Elke regel klikbaar naar de boeking.

## 15. Wat verdwijnt (database begint leeg, geen migratie)

- **Rangen**: `RK`, `RKP`, `rkPow`, `rkRemap`, `RK_OLD_*`, `RANK_LOOT`, `RANK_SUB_LOOT`, `TOP_STEPS`, `S.rankV`.
- **Tijd**: `DAY_MS` (speldag 4 u), `dayStart` op lokale klok, `S.last` als bron van offline tijd, `main.js` 720-minutenkap.
- **Geld in de spelstand**: `S.cash` met setter, `S.zwart`, `S.bank`, `S.bkTx`, `S.dep`, `S.inv`, `S.kas`, `S.kasDay`,
  `S.biz`, `S.biz2`, `S.vg`, `S.vgPaid`, `S.owned`, `S.rent`, `S.rentOwed`, `S.ww`, `S.wwJobs`, `S.kees`, `zwWit`, `spendWit`.
- **Markt**: `market.js` (vaste seeds, `window.MK`), OnderCoin-staking, "echte" coins, `depFix`, woningindex op hash.
- **Misdaad**: `tierK`, `chanceCap` tot 99, `cgG`, `crQuick`, `S.mast`, `S.crx`, `CRX_T`, `S.pendingLock`, `CR_LOCK`,
  `lockChance`, `S.wanted`, gezocht-niveaus, premiejagers als apart systeem, 12 ongebruikte klus-ids (§6.1).
- **Justitie**: `bailRate` met `1,55^index`, `jjBase`, `S.zaak`, `S.fiod` (naar tabel `justitie`), `S.invalDue`.
- **Overig**: `S.kalm`, `S.buffs` (wordt boosts), 12 oude vaardigheden en `S.trainV`, `S.news`, `news()`, `S.npcs`, NPC-groei,
  `S.skins`, `S.skinOn`, `S.wkLast`, kisten, `HOMES`, `LIVE_CODES`, `RANK_CODES`, `S.redeemed` als bron van tier,
  `lid-data.js` (vervangen door `LID`), `waitK` verspreid over bestanden, `S.fw`, `S.fwh`, `S.fwSeen`, `S.fwWar`, `S.fpay`,
  `S.famBan`, `S.feud` (server), `act.coin/roul/win/sell/sellAll`, `casSesFlush` dubbel, `bkSrc`, `act.bkDep`, `bzCard`,
  `wwAmtRow`, `act.buyBiz`, `act.moveHome`.
- **Server**: `checkJump` (overbodig met grootboek), tier = "heeft code vip" (server.js:95).

---

## Raakvlakken

| Ontwerp | Ik lever | Ik heb nodig |
|---|---|---|
| Minigames | per klus de spelsoort (tabel §6.3), score-contract `{s 0..1, duurMs, treffers, missers}`, minimale duur per spel | per spel de formule voor `s` en `minDuurMs`, gemiddelde s van een normale speler ≈ 0,6, speelduur 8-20 s |
| Casino | witwasroute 3 (10% heffing op zwarte fiches, dagplafond), boekingen `casino_in/uit` via `boek()`, max inzet ×1/×2/×4, geen RTP-verschil | uitslag op de server, max uitbetaling per ronde in `I(r)`, verdenkingsregels |
| Karakter en kleding | plafonds per effect in klussen: kans +6, buit +10%, wachttijd −10%, hitte −15%, borg −15%, energie +10% | effecten als getallen in hetzelfde `regels.js`-formaat; achtergrondbonussen binnen die plafonds |
| Pixelstad | dezelfde 60 klussen, `POST /api/klus`, sterrenschaal, gebeurtenissen, markt en bank | stadsmissies boeken via `boek()` met soort `klus`; geen lidbonus op buit (07 stelt +5/+10% voor: graag laten vallen) |
| Website en teksten | `LID`, rangtabel, timertabel en prijzen als data voor de landingspagina en hulp | eindredactie van alle spelersteksten in dit ontwerp |
| Techniek/server | schema §14, `boek()`, `markt.js`, klokprotocol | sessie- en apparaatregels, bundel die `kern/*.js` ook in Node laadt |

## Bouwvolgorde

1. **Regels als data**: `public/js/kern/regels.js` (RANGEN, XP, `W`, `X`, `I`, `LID`, TIMERS, PLAFONDS),
   `public/js/kern/misdaden.js` (60 klussen), `public/js/kern/kans.js` (`kansVoor`, `uitslag`, `buitVerm`),
   test `scripts/test/regels.test.js`.
2. **Schema en grootboek**: `server/db/schema.sql`, `server/grootboek.js` (`boek`, `saldi`, `historie`), `server/klok.js`
   (`dagNr`, `weekNr`, servertijd in elk antwoord).
3. **Bronnen en klus**: `server/bronnen.js` (energie, hp, hitte als `{w,t}`), `server/klus.js` (`POST /api/klus`),
   `server/justitie.js` (cel, borg, ontsnappen, aangifte, FIOD, ziekenhuis, controle).
4. **Markt**: `server/markt.js` (koersen elke 5 min), `server/nieuws.js`, `GET /api/markt`.
5. **Bank**: `server/bank.js` (sparen, deposito, lenen), `server/beleggen.js` (aandelen, crypto).
6. **Bezit**: `server/zaken.js`, `server/vastgoed.js`, `server/autos.js`, `server/woning.js`.
7. **Witwassen en belasting**: `server/witwas.js`, `server/belasting.js` (nachtrun 05:00).
8. **Doelen**: `server/dag.js` (dagdoelen, reeks, boosts), `server/contracten.js`, `server/gebeurtenissen.js`.
9. **Families, dealen, huurmoord, training, baantjes**: `server/families.js`, `server/dealen.js`, `server/huurmoord.js`,
   `server/training.js`, `server/werk.js`.
10. **Schermen klikspel**: `public/js/pages/{overzicht,klussen,cel,training,werk,bank,beleggen,bezit,witwassen,familie,
    doelen,geldstromen,lid}.js`, met de "volgende doel"-kaart in `public/js/ui/doel.js`.
11. **Simulatie**: `scripts/sim/economie.js` (het model van §12) en `scripts/sim/misdaden.js` (kans en buit per rang).

## Hoe we testen dat het af is

1. `regels.test.js`: buit-, kans- en wachttijdformules geven exact de tabel in §6.3 (alle 60 rijen).
2. Voor elke rang r: beste klus levert bij s = 0,6 tussen 0,9 en 1,3 × W(r) per energie; buit na promotie is nooit lager dan ervoor.
3. Overslaan levert per energie 25 tot 40% minder op dan s = 0,6 bij elke klus.
4. Simulatie: vermogen na 365 dagen < €0,5 mrd (gratis) en < €0,7 mrd (HR); passief inkomen na dag 90 < actief inkomen.
5. Geen product heeft een plafond dat afhangt van vermogen of van `x^rang` met x > 1,3.
6. Grootboek: som van alle boekingen per speler en rekening = saldo, na 10.000 willekeurige API-aanroepen (fuzz), nooit onder nul.
7. Klok verzetten in de browser verandert geen enkele timer, uitbetaling of koers (Playwright met nepklok).
8. `GET /api/markt` bevat nooit `einde`, `eindsoort`, `pad_seed` of nieuws met `tijd_zichtbaar` in de toekomst.
9. Twee spelers zien op hetzelfde moment dezelfde koers (verschil 0).
10. Witwassen: voor elke route geldt ontvangen wit ≤ 0,90 × ingelegd zwart; verversen tijdens een ronde verandert niets.
11. Elke timer in §5 bestaat één keer in `TIMERS` en de lidfactor komt alleen uit `LID`.
12. Een gratis account dat `window.__TIER__ = 2` zet, krijgt geen enkel voordeel (server negeert het).
13. Nieuwe speler (Playwright, script dat steeds de beste klus speelt met s = 0,6): rang 2 binnen 60 min speeltijd.

## Vragen voor de eigenaar

1. **Prijzen**: VIP €6,99 en High roller €8,99 per 30 dagen (mijn voorstel), of de oude €4,99 / €9,99? Automatisch verlengen ja of nee?
2. **Eindspel**: willen we later seizoenen (ranglijst en vermogen elke 3 maanden opnieuw, met een blijvende beloning), of
   blijft alles staan? Ik stel voor: bij de lancering niet, na 3 maanden beslissen.
3. **Thema's**: zijn ransomware bij een gemeente, uithalen in de haven en de woekeraar met knokploeg goed voor het spel (16+)?
4. **Weekranglijst**: één lijst voor iedereen, of ook aparte lijsten per lidmaatschap zoals hier voorgesteld?

## Bezwaar tegen de koers

Koers 2.5 zegt dat de rest van de spelregels in de browser blijft en de server een strengere controle per verstreken tijd doet.
Voor misdaden stel ik meer voor: **de server gooit de dobbelsteen van elke klus** (`POST /api/klus`). Reden: zwart geld,
XP en energie zijn dan net zo vast als het grootboek; een plafondcontrole achteraf laat ofwel valsspelers toe tot het plafond,
of straft eerlijke spelers met een geluksreeks. De kosten zijn klein: één verzoek per klus (de minigame duurt 8-20 s), de formule
staat in één gedeeld bestand dat browser en server allebei laden. Alternatief als dit te zwaar is: de browser rekent, en de
server accepteert per opslag hooguit `1,3 × energieverbruik × W(r) × 2,0` aan buit en weigert het teveel.
