# Ontwerp 01: het klikspel en de gedeelde economie (versie 2)

Lead game design en economie. Gebaseerd op `BRIEF.md`, `00-koers.md`, inventaris 01 en 02 (helemaal), de samenvattingen van
03, 04, 05 en 07, en de bespreekronde met tien specialisten (`bespreking/01-spel.md`). Alle getallen zijn doorgerekend met een
los model (minuutsimulatie per speler, 20 rangen; wordt `scripts/sim/economie.js`, bouwstap 11). Dit ontwerp geldt voor klikspel
én pixelstad: de stad gebruikt dezelfde regels, bronnen, misdaden en markt.

## Wat is er veranderd ten opzichte van versie 1

| # | Onderdeel | v1 | v2 | Waarom (bespreking §) |
|---|---|---|---|---|
| 1 | Eenheden | `I(r) = 750 × W(r)` | `I(r) = 1.000 × W(r)`, plus `U(r) = 60 × W(r)` per uur; geen ander anker | 2 |
| 2 | Energie | 60/50/40 s, tank 150/200/250 | aanvulling 60/75/90 per uur, basistank 3 uur (180/225/270), groei maakt alleen de tank groter, Uitgerust (+50% klus-XP), opkikkers samen ≤ 180 per dag | 3 |
| 3 | Klusenergie | 3 tot 43 | 5 tot 24; buit per klus herrekend, opbrengst per energie gelijk | 3 |
| 4 | Tempo | Peetvader dag 90/75/62 (nagerekend: 59/50/41) | dag 85/70/59 met nieuwe XP-drempels; daggrens op XP zonder energie; sterren na Peetvader | 4 |
| 5 | Kans | trede-bonus +0,5% op alles, kleding +6 | buitbonus +2% per level boven de klusrang (max +40%), kleding +4 en +12% (06), pakkans hangt aan de score, pechbuffer, zachte eerste 10 klussen | 6, 17 |
| 6 | Fraude | boete 1,5 × buit | boete 0,5 × buit, meegeteld in de ijking | 8 |
| 7 | Stad | geen regel | 60 klussen + 12 Kroonklussen (HR), stadsfactor 1,2, prestatie 1,1/1,0/0,85, geen lidbonus op buit, koppellijst | 5, 7 |
| 8 | Bank | deposito 0,40-0,64%/dag, aandelen 0,02-0,20%, bank leent 0,20% | ladder: veilig < risico < zaken; deposito 0,20-0,35%, aandelen 0,30-0,60%, bank 0,70%; plafonds gelijk voor iedereen | 10 |
| 9 | Markt | tik 5 min, nieuws 30 min vooraf zichtbaar via `voorkennis` | model van 05 (waarde, afwijking, onrust, sprongen), tik per minuut, `voorkennis` geeft een gerucht | 10 |
| 10 | Zaken | prijs 4 × I, 17-33 dagen, max 6/9/12, panden 3/5/8 | prijs 2 × I, 8-16 dagen, max 9 zaken en 5 panden voor iedereen | 11 |
| 11 | Witwassen | niet onder 10% | niet onder 12%, casinoheffing 12% | 9 |
| 12 | Retentie | doelen 3/4/5, contracten 1/2/3 à 1 × I, gebeurtenis elke 3 u | 3 doelen voor iedereen (stapelen), contracten 3 uit 5 à 0,15 × I, aangekondigde gebeurtenissen, seizoen 8 weken | 12 |
| 13 | Families | 6 families | 12 families, stand per 48 uur op de server, stoelen, beloning in `W` | 13 |
| 14 | Eerste dag | beginnersdag | plus "Wie ben jij?", Mo's opdrachten, achtergrond na de eerste vlucht | 14 |
| 15 | Prijzen | €6,99 / €8,99 | voorstel €5,99 / €7,99, jaar 10×, losse maand | 15 |
| 16 | Server | `POST /api/klus` | tickets: start en einde, weglopen = s 0,2 | 16 |

## 0. De keuzes in het kort

1. **Eén rekeneenheid: de rangwaarde `W(r) = 10 × 1,3^r`**, de verwachte zwarte buit per energiepunt van de beste klus op
   rang r. Afgeleid: uurinkomen `U(r) = 60 × W(r)` en daginkomen `I(r) = 1.000 × W(r)`. Elke put, elk plafond en elke beloning
   is een veelvoud daarvan. Geen andere formule met `x^rang` behalve `W` en `X`.
2. **Servertijd overal**, één dagwissel: **05:00 Europe/Amsterdam**. Geen speldag van 4 uur.
3. **Energie is de rem.** De basistank is voor iedereen 3 uur aanvulling; leden vullen 25% en 50% sneller.
4. **60 misdaden** in 6 soorten, 3 per rang, in klikspel en stad. High roller heeft in de stad 12 Kroonklussen extra.
5. **De minigame telt**: ±15 punten kans, buit ×0,85 tot ×1,25, en de pakkans hangt aan de score. Overslaan kan, met −6 en ×0,80.
6. **Eén hittemeter met 5 sterren** (klikspel en stad samen).
7. **Zwart is contant, wit staat op de bank.** De server houdt alle saldi bij in een grootboek. Witwassen kost minstens 12%.
8. **Plafonds aan de rang, gelijk voor iedereen**, plus vermogensbelasting boven een vrijstelling: rijkdom groeit hooguit
   lineair en loopt vast tegen een evenwicht (§12).
9. **Eén markt op de server**, met echt toeval, onrust en nieuws op het moment zelf.
10. **Lidmaatschap = tempo, boosts, gemak en de stad.** Nooit kans, buit, rente, plafonds of casinokansen.
11. **De server gooit de dobbelsteen** van elke klus; de browser levert alleen de minigamescore.

---

## 1. Tijd en eenheden

| Begrip | Regel |
|---|---|
| Klok | Server stuurt `serverNu` bij laden en bij elk antwoord; client rekent `nu() = Date.now() + verschil`. |
| Dag | Dagdoelen, familiemissies, belasting, rente, dagplafonds, dagklussen in de stad: wissel om 05:00 Amsterdam (`dagNr = floor((t − 5u) / 24u)` in die tijdzone). |
| Week | Maandag 05:00: contracten, weekranglijst, wijkenstrijd. Seizoen: 8 weken, vaste data vooraf bekend. |
| Bronnen | Energie, pot Uitgerust, gezondheid en hitte als `{w, t}` (waarde op tijdstip t); de actuele waarde wordt uitgerekend. Offline herstel is exact. |
| Geld | Hele euro's, `BIGINT`. Geen floats in saldi. Koersen in 1/10.000 euro. |

Eenheden (gratis speler die 5 keer per dag kijkt vangt 900 tot ±1.200 energie, plus opkikkers; afgerond 1.000):

| r | 0 | 2 | 4 | 6 | 8 | 10 | 12 | 14 | 16 | 18 | 19 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| W(r) € | 10 | 17 | 29 | 48 | 82 | 138 | 233 | 394 | 665 | 1.125 | 1.462 |
| U(r) € | 600 | 1.010 | 1.710 | 2.900 | 4.890 | 8.270 | 13.980 | 23.620 | 39.920 | 67.470 | 87.720 |
| I(r) € | 10.000 | 16.900 | 28.600 | 48.300 | 81.600 | 138.000 | 233.000 | 394.000 | 665.000 | 1.125.000 | 1.462.000 |

`X(r) = 1,12^r` is de XP per energiepunt van de beste klus (1,0 tot 8,6). Het casino rekent in `U(r)`.

## 2. De kernlus en waarom je je niet verveelt

**Per minuut.** Er komt 1 energie bij (VIP 1,25, HR 1,5). Een klus kost 5 tot 24 energie en duurt 8 tot 20 seconden spelen.
Na de klus staat die klus even op wacht (1 tot 18 min), dus je kiest de volgende.

**Per sessie (10-20 minuten, 4 tot 6 keer per dag).** Een volle tank is 9 tot 36 klussen, aan de top ±15. Volgorde die het
overzicht aanbiedt als rij kaarten:
1. Kas van je zaken ophalen, deposito's die klaar zijn opnieuw vastzetten.
2. Energie leegspelen op 4-6 verschillende klussen.
3. Training en baantje starten als die plek vrij is.
4. Dagdoelen en contract bijwerken; zwart wegzetten of witwassen.
5. Vrij: dealen, familie, beleggen, casino, de stad (leden).

**Lege tank is nooit een muur.** Het klussenscherm toont dan het blok "Even geen puf" met wat wél kan, op volgorde van nut:
baantje starten, training starten, dealafspraak, familiemissie, opkikker zolang het dagplafond het toelaat, en de tijd waarop
de tank vol is. Nooit een knop "koop energie" voor echt geld.

**Per dag.** 3 dagdoelen, 1 familieklus, kas ophalen, 2 kleine gebeurtenissen. **Per week.** Contracten, wijkenstrijd,
topklus van de week, weekranglijst. **Per seizoen** (8 weken): seizoensspoor en seizoensranglijst.

### 2.1 Altijd iets te doen

| Systeem | Regels | Beloning |
|---|---|---|
| **Volgende doel** | Eén kaart bovenaan elk scherm. Prioriteit: cel/ziekenhuis > kas vol > dagdoel bijna af > promotie binnen 10% > nieuwe klus open > goedkoopste nuttige aankoop. De eerste dag vult Mo deze kaart (§3.3). | – |
| **Dagdoelen** | 3 per dag voor iedereen, uit een pool van 30, passend bij rang en bezit. Vak 1 klussen, vak 2 uit een focus die de speler kiest, vak 3 afwisseling. Niet gehaalde doelen blijven 2 dagen staan (max 6 open). Ruilen per dag: 1 / 2 / 3 (gratis/VIP/HR). Geen casinodoelen. Server trekt ze met `hash(speler, dag)`. | per doel 0,02 × I(r) wit + 40 × X(r) XP; alle drie 0,04 × I(r) en 10 seizoenspunten |
| **Reeks "Vaste klant"** | Dagen met minstens één dagdoel. 2 vrije dagen per week voor iedereen; pas bij de derde gemiste dag in een week halveert de reeks (nooit naar 0). Nooit "je verliest je reeks" in tekst. | dag 3: XP-boost · 7: kleurvariant · 14: 0,3 × I(r) · 30: Zeldzaam kledingstuk · 60, 100, 200, 365: titel en rand |
| **Contracten** | Maandag 5 aanbiedingen van opdrachtgevers (Ome Joop, Kees, Madame Lin, Sjaak, Advocaat Brouwer); iedereen kiest er 3. Looptijd 7 dagen, niet af = schuift één week door met behoud van voortgang. HR heeft in de stad een vierde (Kroon-contract, ontwerp stad). | 0,15 × I(r) wit, 400 × X(r) XP, 60 seizoenspunten, reputatie bij de opdrachtgever |
| **Gebeurtenissen** | Weekritme (woensdag marktdag, vrijdagavond uitgaansavond, zondag rustdag) en een jaarkalender van 48-uursgebeurtenissen, 7 dagen vooraf aangekondigd. Daarnaast 2 kleine per dag (§9.7), 6 uur vooraf in de nieuwsbalk, 4 uur lang. Eén regel anders, beloningen komen terug. | +% in één hoek van het spel, max +50% |
| **Mijlpalen** | Promotie (0,5 × I(nieuwe rang) wit + ontgrendeling), vakmanschapsterren, dossier van ±120 mijlpalen (brons/zilver/goud), strafblad (60 vakjes), autoverzameling, buitstukken in sets met pechbescherming. | titels, straatcredit, kleine blijvende bonussen binnen de plafonds |
| **Topklus van de week** | Zaterdag 12:00 tot zondag 23:59, 3 pogingen, kans en buit als een klus 2 rangen boven je. | weekranglijst |
| **Seizoen** | 8 weken, 50 treden à 60 punten, één gratis spoor voor iedereen, inhaalbonus (dubbele punten als je achterloopt), leden elke 10 treden een extra kleurvariant. Geen betaald spoor, geen reset. | treden 1-30 samen 2 × I(r) en kleding; 31-50 cosmetica en titel |

Alle beloningen uit doelen, reeks en contracten samen ±0,16 × I(r) per dag: voelbaar, niet nodig (≤ 15% van het daginkomen).

## 3. Voortgang: rangen, levels, XP

- 20 rangen met 5 levels. **Trede** `t = rang × 5 + (level − 1)`. Level k van rang r begint op `xp[r] + (k−1)/5 × (xp[r+1] − xp[r])`.
- **Buitbonus per klus**: +2% per level boven de rang van die klus: `bonusKlus = 0,02 × min(20, t − 5 × rangKlus)`. Op je eigen
  klus +0 tot +8%, op een klus 4 rangen lager +40%. Promotie verlaagt de buit nooit.
- XP-factor `X(r) = 1,12^r`. Klus-XP staat in de misdaadtabel; mislukt 25%.
- Andere XP: training `10 × X(r)` per level, dagdoel `40 × X(r)`, ontsnappen `15 × X(r)`, huurmoord `80 × X(r)`, familieklus
  `100 × X(r)`, contract `400 × X(r)`. **Daggrens**: XP zonder energie telt volledig tot `0,4 × 1.000 × X(r)` per dag, daarboven
  voor 25% (balk "Ervaring buiten klussen vandaag"). Eenmalige verhaalmissies in de stad vallen erbuiten.
- **Nooit XP voor kopen** (zaken, woning, kleding, inrichting). Promotiegeld schrijft de server bij, geen codes.
- **Uitgerust**: klus-XP +50% zolang de pot Uitgerust niet leeg is (§4.1).

| # | Rang | XP | Gratis | VIP | HR | Nieuw op deze rang |
|---|---|---|---|---|---|---|
| 0 | Groentje | 0 | start | start | start | 3 klussen, betaalrekening, baantje, dagdoelen |
| 1 | Straatschoffie | 190 | 20 min | 20 min | 20 min | training, kliniek, kluis thuis |
| 2 | Loopjongen | 330 | 60 min | 35 min | 35 min | eerste zaken, Ome Kees, dealen, familie, sparen, casino (18+) |
| 3 | Sjacheraar | 1.000 | 1e avond | 1e avond | 1e avond | auto stelen, crypto, deposito's |
| 4 | Dief | 4.700 | dag 3 | dag 2 | dag 2 | woekeraar, auto met papieren |
| 5 | Inbreker | 6.600 | dag 4 | dag 3 | dag 2 | zaken rij 2, aandelen |
| 6 | Boef | 8.800 | dag 5 | dag 4 | dag 3 | vastgoed |
| 7 | Ritselaar | 14.000 | dag 7 | dag 5 | dag 5 | reizen naar het buitenland |
| 8 | Gangster | 20.000 | dag 9 | dag 7 | dag 6 | zaken rij 3, invloed-klussen |
| 9 | Handhaver | 29.000 | dag 12 | dag 9 | dag 8 | straatdealers |
| 10 | Soldaat | 40.000 | dag 15 | dag 12 | dag 10 | huurmoorden |
| 11 | Luitenant | 57.000 | dag 19 | dag 15 | dag 13 | zaken rij 4, lening bij de bank |
| 12 | Huurmoordenaar | 81.000 | dag 24 | dag 20 | dag 17 | – |
| 13 | Kapitein | 107.000 | dag 29 | dag 24 | dag 20 | Antwerpen |
| 14 | Capo | 143.000 | dag 35 | dag 29 | dag 24 | zaken rij 5, Londen |
| 15 | Rechterhand | 190.000 | dag 42 | dag 34 | dag 29 | Onderbaas-stoel mogelijk |
| 16 | Onderbaas | 251.000 | dag 50 | dag 41 | dag 35 | Genève |
| 17 | Schaduwbaas | 335.000 | dag 60 | dag 49 | dag 42 | zaken rij 6 |
| 18 | Consigliere | 440.000 | dag 71 | dag 58 | dag 50 | – |
| 19 | Peetvader | 589.000 | dag 85 | dag 70 | dag 59 | levels tot 790.000 XP (±dag 110), sterren |

Dagen gelden voor een speler die op 5 vaste momenten per dag (8, 12, 16, 20, 23 uur) zijn tank leegspeelt en de helft van zijn
opkikkers gebruikt. Af en toe (2 keer per dag): Peetvader dag 134 (HR 104). Om de 2 uur kijken: dag 83. Kijken loont dus
nauwelijks meer; lidmaatschap scheelt 18% (VIP) en 31% (HR). Dag 1 is snel: rang 3 op de eerste avond.

**Eindspel na Peetvader:** levels 1-5 (589k / 629k / 670k / 710k / 750k, level 5 vol op 790k XP), daarna elke 60.000 XP een
**ster** (±7 dagen gratis). Ster 1-10: +0,5% buit per ster (binnen het buitplafond); daarna cosmetica (rand bij 10, 25, 50, 100)
en de ranglijst "Peetvaders". Verder: vakmanschap 5 sterren op alle 60 klussen, familieleiding, seizoenen, weekranglijst,
legendarische kleding uit contracten en reeksen. Geen reset; een "Erfenis" pas overwegen na 3 maanden data.

### 3.1 De eerste dag

| Minuut | Wat de speler doet | Regel |
|---|---|---|
| 0:00 | Registreren, direct naar `/game`. Eén scherm **"Wie ben jij?"**: 8 voorbeeldpersonen (nr. 1 al gekozen), huid, kapsel, haarkleur, baard, knop **Alles aanpassen** naar de volledige maker (ontwerp 06), hoofdknop *Zo ga ik de straat op* die vanaf seconde één werkt. | ontwerp 03-ui/09 §3.1; 24 uur alles gratis aan te passen |
| 0:30 | Eén klus op het scherm: Bedelen bij Centraal. Mo: *Eerst maar eens kijken of je een praatje kunt maken.* Geen Overslaan bij de eerste klus. | kans minstens 90% tot klus 5 |
| 1-6 | Klussen; zakkenrollen en winkeldief gaan open na 3 klussen. De eerste mislukking gaat naar een makkelijk vluchtspel. | tot klus 10 geen boete en geen cel |
| ±7 | Opdracht van Mo: **achtergrond kiezen** (8 kaarten met plus en min, ontwerp 06 §5.3), die levert de startoutfit. | eerste 7 dagen één keer gratis wisselen |
| ±10 | Eerste training (minigame, timer). | |
| ±20 | **Straatschoffie.** Feestmoment, 3 nieuwe klussen, dashboard verschijnt. | rang 1 vóór de eerste lege tank |
| ±32 | Tank leeg (beginnersdag: 3 per minuut, tank 180). Afsluitkaart met drie aftellers en de vraag of je een seintje wilt. | |
| ±60 | Loopjongen (bij de tweede sessie of eerder). | test: binnen 60 min |
| avond | Sjacheraar. Straatkrant met de eerste drie dagdoelen. | |

Mo's opdrachten (`S.start`) vervangen rondleiding, beginnersdossier en startoutfit; uitleg daarna alleen als wijzer de eerste
keer (hooguit één tegelijk, drie per sessie) en als vraagteken. Het lidmaatschap wordt in de eerste 3 dagen niet ongevraagd
genoemd; vanaf dag 3 een rustige kaart, en (vraag voor de eigenaar) één keer een **proefweekend** van 48 uur High roller vanaf
rang Sjacheraar, zonder betaalgegevens en zonder aftelklok.

## 4. Bronnen

### 4.1 Energie

| | Gratis | VIP | HR |
|---|---|---|---|
| Aanvulling | 1 per 60 s (60/u) | 1 per 48 s (75/u) | 1 per 40 s (90/u) |
| Basistank (= 3 uur aanvulling) | 180 | 225 | 270 |
| Tank vol na (basis) | 3 u | 3 u | 3 u |

- **Tank** = basis + 1 per rang (max +19) + Conditie 2 per level (max +50) + woning (0 tot +60). Groei maakt de tank groter, de
  aanvulling niet: wie langer weg is verliest niets, maar niemand krijgt meer energie per dag door te trainen.
- **Kleding**: effect `en` verhoogt de aanvulling met hooguit +10% (ontwerp 06). Geen andere bonussen op de aanvulling.
- **Uitgerust**: energie die bij een volle tank verloren zou gaan, gaat in een pot tot 1 volle tank. Elke uitgegeven
  energie haalt evenveel uit de pot zolang die niet leeg is en geeft dan +50% klus-XP. Geen extra geld. Tekst: *Tank vol, je
  reserve loopt nu op.*
- **Beginnersdag**: de eerste 24 uur na aanmaken vult energie voor iedereen 3 keer zo snel.
- **In de cel** vult energie op halve snelheid; in het ziekenhuis normaal.
- Overloop boven de tank (stadsbeloning, beheer) blijft staan; de aanvulling stopt dan.

**Opkikkers** (voor iedereen gelijk, betaald met zwart; samen hooguit 180 energie per dag):

| Wat | Energie | Max per dag | Prijs |
|---|---|---|---|
| Koffie op de hoek | +15 | 4 | 15 × 0,5 × W(r) |
| Broodje en een blikje | +30 | 2 | 30 × 0,5 × W(r) |
| Sauna | +60 | 1 | 60 × 0,5 × W(r) |
| Thuis uitrusten | +5% tot +20% van de tank (naar woning), plus 20 gezondheid | 1 per 3 u | gratis |
| Weekendje weg | tank vol + XP-boost 2 u | 1 per 7 dagen, buiten het dagplafond | 3 × I(r) / 10 |

Rusten vult de tank nooit helemaal. Je koopt energie voor de helft van wat hij oplevert: een put die meeschaalt.

### 4.2 Gezondheid en vakmanschap
**Gezondheid** 0-100. Herstel +1 per minuut voor iedereen, ook offline (formule over tijd), woning +25 tot +100%. Onder 30:
−10 kans op klussen. Kliniek: `(100 − hp) × 0,4 × W(r)`, direct. Bij 0: ziekenhuis (§7.6).
**Vakmanschap** per klus: sterren bij 5 / 20 / 50 / 120 / 250 geslaagde pogingen. Per ster +2 kans en +4% buit op die klus.
Overslaan telt niet mee.

### 4.3 Training (8 vaardigheden, level 0-25)

| Vaardigheid | Per level | Max |
|---|---|---|
| Conditie | +2 tank | +50 |
| Kracht | +0,4 kans geweld, knokken in de stad | +10 |
| Behendigheid | +0,4 kans straat en kraak, +0,6 vluchtkans | +10 / +15 |
| Techniek | +0,4 kans kraak en fraude | +10 |
| Charisma | +0,4 kans invloed, +1,2 praatkans, −1% borg en cel | +10, −25% |
| Rijden | +0,4 kans smokkel, +0,6 vluchtkans, +1% autowaarde bij stelen | +10 |
| Schieten | +0,4 kans geweld, huurmoord | +10 |
| Handel | +1% dealprijs, −0,12 punt witwaskosten | +25%, −3 punten |

Duur level L→L+1: `10 × (1 + L/4)` minuten (10 tot 70 min). Prijs: `100 × 1,35^L` (€100 tot €134.000, €0,5 mln per
vaardigheid). Trainingsplekken tegelijk 1 / 2 / 3, wachtrij per plek 0 / 1 / 2 (start vanzelf). Sloten en adem blijven als
minigame-training: score ≥ 0,5 = level, lager = 1/3 van de tijd terug, geen kosten.
Weg: de 12 oude vaardigheden (Hacken gaat op in Techniek, Rechten in Charisma, Vingervlugheid in Behendigheid) en kalmte.

## 5. Alle timers

Factor lidmaatschap `L` = ×1 / ×0,8 / ×0,65 waar "×L" staat; vaste looptijden schalen niet. Opslaan: 2 s na een wijziging.

| Timer | Gratis | VIP | HR | Regel |
|---|---|---|---|---|
| Energie +1 (beginnersdag 3× zo snel) | 60 s | 48 s | 40 s | §4.1 |
| Gezondheid +1 | 60 s | 60 s | 60 s | §4.2 |
| Hitte −1 | 120 s | 96 s | 78 s | ×L |
| Klus-wachttijd | 1:00 - 18:00 | 0:48 - 14:24 | 0:39 - 11:42 | misdaadtabel ×L |
| Cel (bajeswerk 2 min per klusje, 1 ontsnappoging) | 1 - 60 min | 0:48 - 48 min | 0:39 - 39 min | §7.3 ×L |
| Ziekenhuis | 20 min | 16 min | 13 min | ×L |
| Onderduiken | 15 / 30 / 60 / 120 min naar keuze | | | hitte −2 per min ×(1 / 1,25 / 1,5) |
| Training per level | 10 - 70 min | 8 - 56 min | 6,5 - 45 min | ×L, plekken 1/2/3, wachtrij 0/1/2 |
| Baantje | 1, 2, 4 of 8 u naar keuze | | | vast, plekken 1/1/2 |
| Reizen tussen stadsdelen | 5 min (OV), 3 min (eigen auto) | 4 / 2:24 | 3:15 / 1:57 | ×L |
| Reizen naar het buitenland | 45 min per kant | 36 min | 15 min (privéjet) | ×L, HR eigen waarde |
| Witwassen: zaak / Kees / auto | 60 / 30 / 120 min | 48 / 24 / 96 | 39 / 20 / 78 | ×L |
| Witwassen: crypto (controle beurs) | 6 u | 4 u 48 | 3 u 54 | ×L |
| Vastgoed: overdracht / minimaal houden | 30 min / 72 u | 24 min / 72 u | 20 min / 72 u | ×L / vast |
| Deposito's / lening bank / woekeraar / memecoin | 1-14 dagen / 14 d / 7 d / nieuw per 6 u, max 48 u | | | vast |
| Zaak-upgrade bouwen | 2 u (lvl 2), 8 u (lvl 3) | 1:36 / 6:24 | 1:18 / 5:12 | ×L |
| Kas van zaken loopt vol na | 12 u | 18 u | 24 u | daarna stopt de kas (gemak, zelfde netto per dag) |
| Auto stelen | 5 min | 4 min | 3:15 | ×L |
| Heleropdracht | 30 min | 24 min | 20 min | ×L |
| Dealen: verkoopronde | 2 min | 1:36 | 1:18 | ×L |
| Huurmoord: voorbereiding / nieuw contract | 20 - 60 min / 2 u | | | ×L |
| Wraak reageren | loopt alleen terwijl je speelt (30 min), offline tot 10 min na je volgende login | | | vast |
| Familie: gesprek na afwijzing / wisselen / periode | 60 min / 7 dagen / 48 u (20:00) | 48 min | 39 min | ×L / vast |
| Opkikkers | koffie 1 u, broodje 3 u, sauna 12 u, thuis 3 u, weekend 7 d | | | vast |
| Outfit wisselen telt mee na | 60 s | | | vast (tegen wisselen per actie) |
| Aangifte / FIOD-dossier | boete na 24 u / −10 per dag | | | vast |
| Dag / week / seizoen | 05:00 / maandag 05:00 / 8 weken | | | vast |
| Kleine gebeurtenis | 2 per dag, 6 u vooraf aangekondigd, 4 u lang | | | vast |

## 6. Misdaden

### 6.1 Opbouw
6 soorten met elk een eigen gevolg bij mislukken. 3 klussen per rang, 60 totaal. Elke klus blijft ±4 rangen de moeite waard
(buitbonus per level boven de klus en vakmanschap), daarna pak je hem nog voor dagdoelen en contracten.

| Soort | Aantal | Basiskans | Energie | Buit per energie | Bij mislukken | Opgepakt (bij s = 0,5) |
|---|---|---|---|---|---|---|
| straat | 7 (rang 0-4) | 72-80 | ×0,9 | ×0,85 W | rang 0-1: weggestuurd (wacht ×2) of 30% kans op boete; daarna korte cel | 35% |
| kraak | 12 | 58-66 | ×1,0 | ×1,0 W | cel | 55% |
| geweld | 12 | 52-60 | ×1,1 | ×1,15 W | cel ×1,5, −15 gezondheid | 65% |
| fraude | 11 | 68-70 | ×1,0 | ×0,95 W | geen cel: aangifte, boete 0,5 × gemiddelde buit na 24 u (advocaat halveert, kost 10 × W) | – |
| smokkel | 9 | 58-66 | ×1,1 | ×1,25 W | inleg (35% van gemiddelde buit, altijd vooraf, zwart) kwijt | 50% |
| invloed | 9 (vanaf 8) | 65-67 | ×1,2 | ×1,2 W | steekpenning (25%, altijd vooraf) kwijt, FIOD +25 | – |

**Weg** (en waarom): `flessen` (dubbel met bedelen), `spuiten`, `deurbel` (slachtoffer, geen klus), `heling` (wordt de heler),
`scooter`, `parkeer`, `garagebox` (dubbel), `witwas` (wordt witwasroute), `bouwfraude`, `stroom`, `rivaal` (wordt `drugslab`),
`kasteel`, `stadion`, `scheepswerf`, `renbaan` (wordt `onlinecasino`), `satelliet`, `olympisch`, `goudreserve`, `wereldbank`,
`telefoon` (opgegaan in `hoimam`), `container` (wordt `uithalen`), `jacht` (wordt `monaco`).
**Erbij**: `tikkie`, `plofkraak`, `uithalen`, `ransomware`, `drugslab`, `douanier`, `sigaretten`, `zuidamerika`.
Ids zijn gelijk aan de naam. Klussen in Antwerpen, Londen en Genève vragen dat je daar bent (reizen, §9.9).

### 6.2 Kans en uitslag

```
kansVoor = basis + 4×min(4, rang − rangKlus) + 2×sterren + training(0..10) + uitrusting(0..8, per soort)
         + kleding(−4..+4) + familie(0..3) + pech(0 of 6) − hitte/5 − (hp<30 ? 10 : 0)
         + beginner                                                                    → begrensd 5..90
s        = minigame-score 0..1 (overslaan: geen s)
kans     = kansVoor + 30×(s − 0,5)            overslaan: kansVoor − 6               → begrensd 5..95
buit     = rnd(lo, hi) × (0,85 + 0,4×s)       overslaan: × 0,80
         × (1 + bonusKlus) × (1 + 0,04×sterren) × (1 + kleding.buit, max 0,12) × (1 + familie, max 0,05)
         × (1 + 0,005 × peetvadersterren, max 0,05)               totale vermenigvuldiger hooguit ×2,0
opgepakt = soortkans × (1,3 − 0,6×s)          overslaan: s telt als 0,3              (alleen bij mislukken)
hitte    = hitteKlus × (1,5 − s)  (s ≥ 0,9: × 0,5)   overslaan: × 1,2;  mislukt: × 3;  kleding.heat max −15%
xp       = xpKlus × (0,9 + 0,2×s);  mislukt × 0,25;  overslaan × 0,9;  Uitgerust × 1,5;  kleding.xp max +10%
```

- **Pechbuffer** (`pech`): +6 na 2 mislukte klussen op rij, als chip zichtbaar, weg na een geslaagde.
- **Beginner**: de kans is minstens 90% tot de vijfde klus; tot klus 10 geen boete en geen cel (mislukken = vluchtspel in de
  makkelijkste stand of weggestuurd). De kaart toont de echte kans met *Nieuw op straat: je krijgt even wat speling.*
- Uitslagwoord: Perfect (s ≥ 0,9), Goed (≥ 0,65), Matig (≥ 0,35), Slordig (< 0,35).
- Voorbeeld zakkenrollen (kansVoor 74): perfect (s 0,9) 86% en ×1,21 buit; gemiddeld (s 0,6) 77% en ×1,09; overslaan 68% en
  ×0,80. Perfect spelen levert 1,24× tot 1,30× gemiddeld spelen; overslaan 0,57× tot 0,65× (bij fraude, invloed en smokkel
  minder, omdat boete, steekpenning en inleg vast zijn).
- De kans die de speler ziet: "74% (met een goed gespeeld spel tot 89%)". Geen formules in beeld.
- Lidmaatschap doet niets aan kans, buit of pakkans.

### 6.3 Volledige tabel

Kolommen: r = rang · en = energie · kans = basiskans · buit in € · wacht in min:s (gratis) · hitte bij gelukt/mislukt ·
laatste kolom = inleg vooraf en/of gevolg. Spel = minigamesoort uit inventaris 04.

| r | id | Naam | Soort | Spel | en | kans | Buit € | XP | Wacht | Hitte | Inleg / gevolg |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 0 | bedelen | Bedelen bij Centraal | straat | talk | 5 | 80 | 35-65 | 5 | 1:00 | 2/6 | weggestuurd of boete 50 |
| 0 | zakkenrollen | Zakkenrollen op de Dam | straat | grab | 5 | 74 | 35-75 | 5 | 1:00 | 2/6 | weggestuurd of boete 55 |
| 0 | winkeldief | Winkeldiefstal bij de drogist | straat | sneak | 5 | 72 | 40-75 | 5 | 1:00 | 2/6 | weggestuurd of boete 55 |
| 1 | fiets | Fietsen jatten bij het station | straat | lock | 5 | 74 | 50-95 | 6 | 1:00 | 2/6 | weggestuurd of boete 70 |
| 1 | pakketjes | Pakketjes van de stoep | straat | lookout | 5 | 76 | 45-90 | 6 | 1:00 | 2/6 | weggestuurd of boete 70 |
| 1 | tikkie | Nep-Tikkie in de groepsapp | fraude | call | 6 | 68 | 80-160 | 7 | 1:00 | 1/3 | aangifte, boete 60 |
| 2 | autokraak | Autokraak in de parkeergarage | kraak | lock | 7 | 66 | 100-210 | 9 | 2:55 | 3/9 | cel 5 min |
| 2 | envelop | Envelop afleveren in Noord | smokkel | route | 7 | 66 | 250-490 | 9 | 3:30 | 3/9 | inleg 130; cel 6 min |
| 2 | hoimam | "Hoi mam, nieuw nummer" | fraude | call | 7 | 68 | 120-240 | 9 | 3:30 | 1/3 | aangifte, boete 90 |
| 3 | katalysator | Katalysatoren zagen | straat | saw | 7 | 74 | 100-210 | 10 | 2:55 | 2/6 | cel 4 min |
| 3 | tickets | Valse festivaltickets | fraude | hack | 7 | 68 | 150-310 | 10 | 3:30 | 1/3 | aangifte, boete 120 |
| 3 | snackbar | Beschermgeld bij een snackbar | geweld | talk | 8 | 60 | 200-390 | 11 | 4:40 | 5/15 | cel 10 min, −15 gez. |
| 4 | villa | Villa leeghalen in Wassenaar | kraak | lock | 8 | 62 | 210-430 | 13 | 3:20 | 3/9 | cel 8 min |
| 4 | avondwinkel | Avondwinkel overvallen | geweld | heist | 9 | 56 | 310-610 | 14 | 5:15 | 5/15 | cel 13 min, −15 gez. |
| 4 | koper | Koperkabel van een bouwplaats | straat | saw | 7 | 76 | 130-260 | 11 | 2:55 | 2/6 | cel 5 min |
| 5 | apotheek | Apotheek na sluitingstijd | kraak | wire | 9 | 62 | 310-630 | 16 | 3:45 | 3/9 | cel 10 min |
| 5 | webshop | Nepwebshop met sneakers | fraude | call | 9 | 68 | 340-670 | 16 | 4:30 | 1/3 | aangifte, boete 250 |
| 5 | pokerkelder | Illegale pokerkelder runnen | smokkel | deal | 10 | 64 | 810-1.600 | 18 | 5:00 | 3/9 | inleg 430; cel 12 min |
| 6 | ramkraak | Ramkraak bij een elektronicazaak | geweld | heist | 11 | 56 | 630-1.300 | 22 | 6:25 | 5/15 | cel 17 min, −15 gez. |
| 6 | plofkraak | Plofkraak op een pinautomaat | kraak | wire | 10 | 58 | 480-970 | 20 | 4:10 | 3/9 | cel 12 min |
| 6 | vijftigjes | Valse briefjes van vijftig | fraude | sort | 10 | 68 | 490-970 | 20 | 5:00 | 1/3 | aangifte, boete 360 |
| 7 | havenroute | Smokkelroute via de haven | smokkel | route | 12 | 60 | 1.900-3.700 | 27 | 6:00 | 4/12 | inleg 980; cel 16 min |
| 7 | zuidas | Kantoor leeghalen op de Zuidas | kraak | peek | 11 | 62 | 650-1.300 | 24 | 4:35 | 4/12 | cel 13 min |
| 7 | horloge | Horlogeroof op een terras | geweld | grab | 12 | 56 | 900-1.800 | 27 | 7:00 | 6/18 | cel 20 min, −15 gez. |
| 8 | uithalen | Uithalen in de Waalhaven | smokkel | follow | 13 | 60 | 2.600-5.200 | 32 | 6:30 | 4/12 | inleg 1.400; cel 18 min |
| 8 | juwelier | Juwelier in de P.C. Hooft | geweld | heist | 13 | 56 | 1.300-2.500 | 32 | 7:35 | 6/18 | cel 22 min, −15 gez. |
| 8 | chanteren | Een vastgoedbaron chanteren | invloed | call | 14 | 65 | 1.900-3.700 | 35 | 10:30 | 2/6 | steekpenning 700; FIOD +25 |
| 9 | wapenlading | Wapenlading uit de Balkan | smokkel | route | 13 | 58 | 3.600-7.300 | 36 | 6:30 | 4/12 | inleg 1.900; cel 20 min |
| 9 | truckparking | Ladingdiefstal op een truckparking | geweld | sort | 13 | 58 | 1.600-3.200 | 36 | 7:35 | 6/18 | cel 25 min, −15 gez. |
| 9 | kunstveiling | Vervalste kunst veilen | fraude | deal | 12 | 68 | 1.300-2.600 | 33 | 6:00 | 2/6 | aangifte, boete 960 |
| 10 | matchfixing | Een voetbalwedstrijd kopen | invloed | talk | 16 | 65 | 3.600-7.200 | 50 | 12:00 | 2/6 | steekpenning 1.300; FIOD +25 |
| 10 | geldtransport | Geldtransport onderscheppen | geweld | heist | 14 | 54 | 2.400-4.800 | 43 | 8:10 | 6/18 | cel 27 min, −15 gez. |
| 10 | ransomware | Ransomware bij een gemeente | fraude | hack | 13 | 68 | 1.800-3.600 | 40 | 6:30 | 2/6 | aangifte, boete 1.400 |
| 11 | bankoverval | Bankoverval | geweld | safe | 15 | 52 | 3.400-6.900 | 52 | 8:45 | 6/18 | cel 29 min, −15 gez. |
| 11 | drugslab | Lab van een rivaal leeghalen | geweld | sneak | 15 | 56 | 3.200-6.400 | 52 | 8:45 | 6/18 | cel 29 min, −15 gez. |
| 11 | douanier | Een douanier op de loonlijst | invloed | talk | 17 | 67 | 4.800-9.500 | 59 | 12:45 | 2/6 | steekpenning 1.800; FIOD +25 |
| 12 | museum | Kunstroof uit het museum | kraak | wire | 15 | 60 | 3.400-6.800 | 58 | 6:15 | 4/12 | cel 21 min |
| 12 | goudtransport | Goudtransport op Schiphol | geweld | follow | 16 | 54 | 4.600-9.200 | 62 | 9:20 | 6/18 | cel 32 min, −15 gez. |
| 12 | sigaretten | Sigarettenlading uit Polen | smokkel | route | 16 | 62 | 8.700-17.000 | 62 | 8:00 | 4/12 | inleg 4.500; cel 25 min |
| 13 | havenbaas | De havenbaas omkopen | invloed | talk | 18 | 65 | 8.900-18.000 | 79 | 13:30 | 2/6 | steekpenning 3.300; FIOD +25 |
| 13 | antwerpen | Diamantroof in Antwerpen | kraak | safe | 15 | 60 | 4.400-8.800 | 65 | 6:15 | 4/12 | cel 23 min |
| 13 | verzekeraar | Losgeld van een verzekeraar | fraude | hack | 15 | 68 | 4.600-9.200 | 65 | 7:30 | 2/6 | aangifte, boete 3.400 |
| 14 | londen | Veilinghuis in Londen | kraak | sneak | 16 | 62 | 5.900-12.000 | 78 | 6:40 | 5/15 | cel 24 min |
| 14 | voorkennis | Beurshandel met voorkennis | invloed | deal | 19 | 65 | 12.000-24.000 | 93 | 14:15 | 3/9 | steekpenning 4.600; FIOD +25 |
| 14 | monaco | Superjacht uit Monaco | smokkel | route | 18 | 58 | 19.000-38.000 | 88 | 9:00 | 5/15 | inleg 9.800; cel 29 min |
| 15 | casinokraak | De kluis van het casino | kraak | safe | 17 | 58 | 8.700-17.000 | 93 | 7:05 | 5/15 | cel 26 min |
| 15 | privejet | Privéjet vol cash onderscheppen | geweld | heist | 19 | 56 | 12.000-23.000 | 104 | 11:05 | 7/21 | cel 39 min, −15 gez. |
| 15 | onlinecasino | Illegaal online casino | fraude | hack | 17 | 70 | 8.300-17.000 | 93 | 8:30 | 3/9 | aangifte, boete 6.300 |
| 16 | aanbesteding | Een gemeentelijke aanbesteding | invloed | check | 21 | 65 | 23.000-46.000 | 129 | 15:45 | 3/9 | steekpenning 8.500; FIOD +25 |
| 16 | geneve | Vrijhavenkluis in Genève | kraak | peek | 18 | 60 | 12.000-23.000 | 110 | 7:30 | 5/15 | cel 28 min |
| 16 | zuidamerika | Een eigen lijn uit Zuid-Amerika | smokkel | follow | 20 | 60 | 33.000-66.000 | 123 | 10:00 | 5/15 | inleg 17.000; cel 33 min |
| 17 | centralebank | De kluis van de Centrale Bank | kraak | safe | 19 | 58 | 16.000-33.000 | 130 | 7:55 | 5/15 | cel 29 min |
| 17 | rechter | Een rechter in je zak | invloed | talk | 22 | 65 | 31.000-62.000 | 151 | 16:30 | 3/9 | steekpenning 12.000; FIOD +25 |
| 17 | cryptobeurs | Een cryptobeurs laten verdwijnen | fraude | hack | 19 | 68 | 17.000-33.000 | 130 | 9:30 | 3/9 | aangifte, boete 12.000 |
| 18 | lobbyist | Een lobbyist op de loonlijst | invloed | talk | 23 | 65 | 42.000-84.000 | 177 | 17:15 | 3/9 | steekpenning 16.000; FIOD +25 |
| 18 | kaaiman | Stichting op de Kaaimaneilanden | fraude | memory | 19 | 68 | 22.000-43.000 | 146 | 9:30 | 3/9 | aangifte, boete 16.000 |
| 18 | tanker | Een olietanker kapen | geweld | route | 21 | 54 | 29.000-58.000 | 161 | 12:15 | 7/21 | cel 46 min, −15 gez. |
| 19 | kartelvrede | Vrede tussen twee kartels | invloed | talk | 24 | 65 | 57.000-114.000 | 207 | 18:00 | 3/9 | steekpenning 21.000; FIOD +25 |
| 19 | rotterdam | De haven van Rotterdam | smokkel | follow | 22 | 60 | 80.000-159.000 | 189 | 11:00 | 5/15 | inleg 42.000; cel 39 min |
| 19 | kroonjuwelen | De kroonjuwelen | kraak | sneak | 20 | 58 | 29.000-59.000 | 172 | 8:20 | 5/15 | cel 32 min |

Formules (de tabel is daar de uitkomst van, `regels.test.js` rekent alle 60 rijen na):
- Energie `en = max(3, afronden((5 + 0,8 × r) × soort.en))`.
- Gemiddelde buit `gem` zo dat bij eigen rang en s = 0,6 geldt:
  `kans × 1,09 × gem − inleg − (1 − kans) × boete = W(r) × en × soort.buit`, met `kans = (basis + 3)/100`;
  `lo = 2/3 × gem`, `hi = 4/3 × gem`. Inleg smokkel 0,35 × gem, steekpenning 0,25 × gem, boete fraude 0,5 × gem, boete straat
  rang 0-1 1 × gem met 30% kans.
- XP `= max(3, afronden(en × X(r)))`.
- Wachttijd `= max(60 s, en × 25 s × soort.wacht)` (straat en kraak 1, fraude en smokkel 1,2, geweld 1,4, invloed 1,8);
  klussen van rang 0-1: 60 s.
- Celstraf `= (2 + 1,6 × r) × soort.cel` minuten (straat 0,6, kraak 1, smokkel 1,2, geweld 1,5), begrensd op 60.

### 6.4 Dezelfde klussen in de stad

De stad gebruikt deze 60 klussen met dezelfde energie, rang-eis, wachttijd en straf (één bron: `kern/misdaden.js`). Wat anders is:
- **Uitslag**: geen dobbelsteen maar je spel (ontwerp stad §3.1). Buit = `rnd(lo, hi) × bonussen × 1,2 (stadsfactor) ×
  prestatie` met schoon (nooit gezien, 0 fouten) ×1,1, gezien maar ontkomen ×1,0, met sterren ontkomen ×0,85. Regel: verwachte
  stadsbuit per energiepunt bij gemiddeld spel ≤ 1,25 × klikspel; de balans-sim toetst het. XP per energie als in het klikspel.
- **Geen lidbonus** op buit of XP. Straatnaam-respect in de stad (geen geld) mag per lidmaatschap verschillen.
- **Kroonklussen**: 12 klussen alleen voor High roller in de stad, elk rang-gebonden en met buit volgens dezelfde formule
  (soort en rang zoals een gewone klus van die rang). VIP ziet in de stad 60 klussen, HR 72.

Koppellijst id (dit ontwerp) → plek en vorm uit ontwerp stad §3.3 (id daar tussen haakjes; "nieuw" = plek nog te kiezen):
bedelen (bedelen) · zakkenrollen (zakken) · winkeldief (winkeldief) · fiets (fiets) · pakketjes (pakket) · tikkie (deurbel:
Kanaalmarkt en geldautomaat, scherm) · autokraak (autokraak) · envelop (envelop) · hoimam (telefoon) · katalysator
(katalysator) · tickets (tickets) · snackbar (snackbar) · villa (inbraak) · avondwinkel (winkel) · koper (koper) · apotheek
(apotheek) · webshop (webshop) · pokerkelder (gokhal) · ramkraak (ramkraak) · plofkraak (nieuw: pinautomaat) · vijftigjes
(drukkerij) · havenroute (smokkel) · zuidas (pand) · horloge (horloge) · uithalen (container) · juwelier (juwelier) ·
chanteren (afpersing) · wapenlading (wapenlading) · truckparking (vrachtwagen) · kunstveiling (veiling) · matchfixing
(matchfix) · geldtransport (transport) · ransomware (datalek) · bankoverval (bank) · drugslab (rivaal) · douanier (nieuw:
Douanepost) · museum (kunst) · goudtransport (goud) · sigaretten (nieuw: vrachtwagen over de Ring) · havenbaas (havenbaas) ·
antwerpen (diamant) · verzekeraar (fruitautomaat-plek of nieuw: scherm) · londen (londen) · voorkennis (voorkennis) · monaco
(jacht) · casinokraak (casino) · privejet (jet) · onlinecasino (renbaan) · aanbesteding (aanbesteding) · geneve (geneve) ·
zuidamerika (nieuw: containerterminal, nacht) · centralebank (centralebank) · rechter (rechter) · cryptobeurs (cryptobeurs) ·
lobbyist (minister) · kaaiman (kaaiman) · tanker (tanker) · kartelvrede (kartelvrede) · rotterdam (rotterdam) · kroonjuwelen
(kroon). Vrijgekomen stadsplekken (stroom, stadion, kasteel, scheepswerf, goudreserve, wereldbank, satelliet, olympisch,
flessen, spuiten, heling, scooter, parkeer, garagebox, witwas, bouwfraude) zijn kandidaten voor Kroonklussen en dagklussen.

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
kans 45 + behendigheid/rijden + autobonus (0..10) + kleding.vl − 6 × sterren; gelukt hitte +5, mislukt cel `5 × sterren` min.
*Omkopen*: `3 × W(r) × sterren²`, werkt altijd tot ★★★, daarboven 70%.

**Onderduiken**: 15-120 min, geen klussen, dealen of witwassen; wel bank, training en casino. Hitte −2 per min (×1/1,25/1,5).
Kost `0,2 × W(r)` per minuut, betaalbaar met zwart.

### 7.2 Opgepakt na een mislukte klus
Kans per soort met de score (§6.2). Daarna kies je: *Vluchten* (minigame, kans als bij controle; mislukt: cel ×1,25, −10
gezondheid), *Praten* (gesprek, kans 30 + 1,2 × Charisma; mislukt: cel ×1,2), of *Meegaan* (cel ×0,8). Beslag: 5% van het
zwarte geld in je zak (niet in je kluis). Fraude en invloed hebben een eigen spoor (§7.5).

### 7.3 Cel
`cel = straf × (1 + hitte/200) × recidive × (1 − kortingen) × L`, begrensd op 60 min.
Recidive: +10% per arrestatie in de laatste 24 uur, hooguit +50%. Kortingen (Charisma 1% per level, kleding, familie) samen
hooguit 40%. In de cel: energie half zo snel, bajeswerk (4 minigames, elk 2 min, straf −10%, betaalt `2 × W(r)` wit), bezoek van
je familie (één keer per straf −15%), bank, beleggen bekijken, kleding. Na vrijkomen: hitte −20.

### 7.4 Borg en ontsnappen
- **Borg** = `resterende minuten × W(r) × (1 − 1% × Charisma)`, van je bankrekening. Met zwart via een advocaat: ×1,5.
  Een minuut cel kost je ±0,5 × W(r) aan gemiste energie; borg kost W(r). Borg is gemak, geen winst. Gangster 20 min: €1.630;
  Peetvader 20 min: €29.200.
- **Ontsnappen**: één poging per straf, minigame. Kans 35 + behendigheid 0,6/level + s-correctie ±15. Gelukt: vrij, hitte naar
  minstens 60. Mislukt: +50% resterende straf, hitte +20.

### 7.5 Aangifte en FIOD
- **Aangifte** (fraude): open boete van 0,5 × gemiddelde buit, na 24 u automatisch afgeschreven (bank eerst, dan zwart). Met
  een advocaat (`10 × W(r)`) gehalveerd. Drie open aangiftes tegelijk: zitting, 30 min cel ×L.
- **FIOD-dossier** (invloed): mislukt +25, gelukt +3, −10 per dag. Bij 100: inval. 25% van al je zwart (zak en kluis) in
  beslag, je duurste zaak 24 u dicht, 60 min cel, dossier terug naar 30.

### 7.6 Ziekenhuis
Gezondheid 0 (geweld, knokken, woekeraar, huurmoord): 20 min ziekenhuis ×L, eigen risico `30 × W(r)` van de bank. Direct
ontslag tegen `60 × W(r)`. Daarna gezondheid 50.

## 8. Geld: zwart en wit

| Rekening | Wat | Risico | Waarvoor |
|---|---|---|---|
| **Zwart in je zak** | buit uit klussen, dealen, huurmoorden, heler | 5% beslag bij elke arrestatie, controleboete, 25% bij FIOD-inval | straat: wapens, inleg, steekpenning, onderduiken, opkikkers, heler, woekeraar, casino |
| **Kluis thuis** | zwart dat je wegzet | alleen FIOD-inval | bewaren |
| **Bankrekening (wit)** | loon, zaken, rente, verkoop, witgewassen geld | geen | alles officieels: sparen, beleggen, vastgoed, zaken, borg, belasting, kliniek, winkels |

Kluis: niveau 1-5 met ruimte €10.000 / €100.000 / €1 mln / €10 mln / €50 mln, kosten €2.000 / €25.000 / €300.000 /
€3,5 mln / €20 mln (wit). VIP en HR zetten zwart automatisch weg tot de kluis vol is.
Elke betaling kiest een rekening, met een standaard per soort aankoop die de speler ziet. Geen "contant wit".

## 9. Bank, beleggen en bezit

Alles in dit hoofdstuk draait op de server (`/api/bank/*`, `/api/markt/*`, `/api/bezit/*`) en schrijft in het grootboek (§14).

**Rendementsladder** (verwacht per dag, regel voor elke latere wijziging): sparen 0,10 < deposito 0,20-0,35 < obligatie 0,25 <
aandelen 0,30-0,60 en vastgoed ±0,55 < zaken 6-12% < leenrente bank 0,70. Veilig levert minder dan risico, alles levert minder
dan een zaak, en lenen om te beleggen kost altijd geld. Plafonds zijn **gelijk voor iedereen**.

### 9.1 Betaalrekening en sparen
- Betaalrekening: geen rente, geen kosten. Opnemen naar contant kan niet: op straat betaal je met zwart of je pint met wit.
- Spaarrekening: **0,10% per dag**, om 05:00 over het laagste saldo van die dag, tot `10 × I(r)`; daarboven 0%.

### 9.2 Deposito's

| Looptijd | Rente totaal | Per dag | Eerder stoppen |
|---|---|---|---|
| 1 dag | 0,20% | 0,20% | geen rente, −1% |
| 3 dagen | 0,75% | 0,25% | idem |
| 7 dagen | 2,10% | 0,30% | idem |
| 14 dagen | 4,90% | 0,35% | idem |

Plekken 2 / 4 / 6 (gemak), minimaal €1.000, samen hooguit `15 × I(r)` voor iedereen. Rente bij afloop naar de bank
(bronheffing 20%). VIP en HR kunnen "automatisch verlengen" aanzetten. Met openstaande banklening geen nieuw deposito.

### 9.3 Lenen

| | Bank | Woekeraar (Ome Sjors, Katendrecht) |
|---|---|---|
| Vanaf | Luitenant | Dief |
| Hoeveel | 40% van je onderpand (vastgoed + zaken tegen 60% van hun waarde) | `3 × I(r)` zwart |
| Rente | 0,70% per dag | 2% per dag |
| Looptijd | 14 dagen, aflossen wanneer je wilt | 7 dagen |
| Te laat | +0,5% per dag, na 3 dagen verkoopt de bank onderpand tegen 80% | knokploeg: −40 gezondheid, schuld ×1,5 van zwart en kluis gehaald, 7 dagen geen woekeraar |
| Max tegelijk | 1 | 1 |

Lenen voor een zaak loont (die verdient 6-12% per dag); lenen om te beleggen niet.

### 9.4 De markt (server)
Eén proces `server/markt.js` tikt **elke minuut** voor elk fonds, elke coin, elke vastgoedindex en elke autoklasse, onder één
slot, en bewaart de koers (`markt_koers`: per minuut 48 uur, per 15 minuten 30 dagen, daarna per dag). De browser krijgt alleen
verleden en heden. Verborgen staat per product `{f, d, v, regime}` (ontwerp specialist 05):

```
// dt = 1/1440 dag; toeval uit crypto.randomBytes, nooit een seed
em = gauss() × 0,012 × √dt                                   // marktfactor, voor alle producten gelijk
sprong met kans lam·dt: j = gauss()×js − js²/2;  60% blijvend (f), 40% tijdelijk (d);  v += 1;  nieuwsbericht nu
v  = 1 + (v − 1) × e^(−dt·ln2/0,5)                           // onrust zakt met halfwaardetijd 0,5 dag
f += (mu − (sf² + (b·0,012)²)/2)·dt + sf·v·√dt·gauss() + b·em + jf
d  = d·e^(−dt·ln2/hl) + sd·v·√dt·gauss() + jd,  d begrensd op ±0,7
P  = P0 · e^(f + d)
```

- **Nieuws** verschijnt op het moment van de sprong, nooit vooraf vast. Daarnaast **geruchten**: bericht nu, uitslag over 1-3
  dagen, 60% klopt. De klus `voorkennis` geeft één extra gerucht (richting, 65% klopt, grootte onbekend).
- **Spelersgedrag** beweegt hooguit via het totaal van alle spelers: ligt het aantal smokkelklussen van gisteren 30% boven het
  weekgemiddelde, dan "Douane verscherpt de controles" (MHO −1 tot −3%). Orders van spelers duwen de koers niet; geen handel
  tussen spelers.
- **Orders** op de server: `POST /api/markt/order {product, kant, bedrag, prijsGezien, sleutel}`; wijkt de prijs meer dan 1% af,
  dan "koers veranderd, nog eens?". Hooguit 1 order per 2 seconden; handel dicht in cel en ziekenhuis.
- Kosten per aan- of verkoop 0,5% (aandelen, obligatie), 1% (crypto). Splitsing 10:1 als een prijs 10× zijn start haalt.

### 9.5 Aandelen en obligatie

| Code | Fonds | Sector | mu/dag | sf | sd | hl (d) | sprongen/dag | js | b | Dividend/dag |
|---|---|---|---|---|---|---|---|---|---|---|
| OBL | Staatsobligatie NL | staat | 0,15% | 0,4% | 0,4% | 2 | 0,1 | 1,5% | 0,1 | 0,10% |
| GVF | Gracht Vastgoed | vastgoed | 0,25% | 1,2% | 1,0% | 3 | 0,1 | 4% | 0,4 | 0,05% |
| DBG | Domstad Bankgroep | bank | 0,30% | 1,8% | 1,5% | 1 | 0,3 | 7% | 1,2 | 0,05% |
| LLE | Lage Landen Energie | energie | 0,30% | 2,2% | 2,0% | 1 | 0,3 | 8% | 0,6 | 0,05% |
| MHO | Maashaven Overslag | haven | 0,40% | 2,0% | 2,0% | 1 | 0,4 | 7% | 1,1 | 0,03% |
| PLV | Polderveld Luchtvaart | luchtvaart | 0,45% | 3,0% | 2,5% | 1 | 0,3 | 10% | 1,0 | 0 |
| NEO | Neon Uitgaansgroep | horeca en gokken | 0,50% | 3,5% | 2,5% | 1 | 0,3 | 10% | 0,8 | 0 |
| CDT | Cyberdijk Techniek | techniek | 0,60% | 4,5% | 3,0% | 1 | 0,4 | 12% | 1,2 | 0 |
| GOUD | Goud | grondstof | 0,10% | 1,5% | 1,5% | 2 | 0,15 | 4% | −0,3 | 0 |

Plafond: waarde van alles wat je belegt plus de aankoop ≤ `20 × I(r)`, per product ≤ `5 × I(r)`, voor iedereen gelijk;
koerswinst daarboven mag je houden. Dividend als geld naar de bank (20% bronheffing), nooit als extra stukken. Bij elk fonds staat
"kans op verlies na een week", uit het model.

### 9.6 Crypto
- **OnderCoin (ODC)**: regime rustig / stier / beer (drift 0,5% / 5% / −5% per dag, σ 6% / 10% / 10%), wisselt willekeurig
  (rustig → stier of beer 0,15 per dag, terug 0,35 per dag). Geen uitkering. Verwachting ±0,5% per dag, mediaan rond nul.
- **Memecoins**: elke 6 uur één. Pad en einde trekt de server bij het maken en houdt ze geheim (`markt_coin.einde` alleen
  server). Verwachte waarde voor een koper ±−15%: het is gokken. Geen zichtbare daling vooraf; naam zegt niets over het lot.
  Max inleg per coin `1 × I(r)`.
- Kopen met wit via de beurs (1%) of met zwart via de cryptoboer (8% opslag): witwasroute 4 (§10).

### 9.7 Kleine gebeurtenissen (2 per dag, 6 uur vooraf in de nieuwsbalk, 4 uur lang)
Razzia in een stadsdeel (hitte ×1,5 daar) · Transport op de A12 (extra klus, één poging, buit ×1,5) · Stroomstoring (kraak +5
kans in een stadsdeel) · Feestavond (dealprijs +20% in één buurt) · Beurspaniek (één sector −8%, herstelt in 2 dagen) · Grote
vangst (smokkel: cel ×1,5) · Veiling (bieden met wit op een uniek kledingstuk dat later terugkomt; geld verdwijnt) ·
Havenstaking (MHO −5%, smokkelbuit +15%).

### 9.8 Zaken
18 zaken in 6 rijen, elke zaak één keer te koop, 3 levels. Prijs = `2 × I(rang van de rij) × (1 / 1,25 / 1,5)`; netto level 1 =
prijs / terugverdientijd, met 8 dagen (rij 1) oplopend tot 16 dagen (rij 6); level 2 kost 1,5 × prijs voor +50% netto, level 3
3 × prijs voor 2 × netto van level 1. Netto = omzet min personeel en onderhoud (25% van de omzet) min 20% belasting; omzet =
netto / 0,6. Geld loopt per uur in de kas; de kas loopt vol na 12 / 18 / 24 uur. Ophalen gaat naar de bank. Witwascapaciteit per
zaak per dag = 1,5 × netto. **Max 9 zaken voor iedereen.** Kleding `ink` verhoogt het netto met hooguit 12%.

| Rij (vanaf) | Zaak | Prijs | Netto lvl 1 | Lvl 2: prijs → netto | Lvl 3: prijs → netto |
|---|---|---|---|---|---|
| 1 (Loopjongen) | Fietsenmaker | 34.000 | 4.200 | 51.000 → 6.300 | 101.000 → 8.500 |
| 1 | Kapperszaak | 42.000 | 5.300 | 63.000 → 7.900 | 127.000 → 11.000 |
| 1 | Snackbar | 51.000 | 6.300 | 76.000 → 9.500 | 152.000 → 13.000 |
| 2 (Inbreker) | Wasserette | 74.000 | 7.700 | 111.000 → 12.000 | 223.000 → 15.000 |
| 2 | Belwinkel | 93.000 | 9.700 | 139.000 → 15.000 | 278.000 → 19.000 |
| 2 | Nagelstudio | 111.000 | 12.000 | 167.000 → 17.000 | 334.000 → 23.000 |
| 3 (Gangster) | Autowasstraat | 163.000 | 15.000 | 245.000 → 22.000 | 489.000 → 29.000 |
| 3 | Bruin café | 204.000 | 18.000 | 306.000 → 27.000 | 612.000 → 36.000 |
| 3 | Kledingzaak | 245.000 | 22.000 | 367.000 → 33.000 | 734.000 → 44.000 |
| 4 (Luitenant) | Nachtclub | 358.000 | 28.000 | 538.000 → 42.000 | 1.075.000 → 56.000 |
| 4 | Garagebedrijf | 448.000 | 35.000 | 672.000 → 53.000 | 1.344.000 → 70.000 |
| 4 | Bouwbedrijf | 538.000 | 42.000 | 806.000 → 63.000 | 1.613.000 → 84.000 |
| 5 (Capo) | Transportbedrijf | 787.000 | 55.000 | 1.181.000 → 82.000 | 2.362.000 → 109.000 |
| 5 | Hotel aan de gracht | 984.000 | 68.000 | 1.477.000 → 103.000 | 2.953.000 → 137.000 |
| 5 | Jachthaven | 1.181.000 | 82.000 | 1.772.000 → 123.000 | 3.544.000 → 164.000 |
| 6 (Schaduwbaas) | Overslagbedrijf | 1.730.000 | 108.000 | 2.595.000 → 162.000 | 5.190.000 → 216.000 |
| 6 | Grand Casino | 2.163.000 | 135.000 | 3.244.000 → 203.000 | 6.488.000 → 270.000 |
| 6 | Rederij | 2.595.000 | 162.000 | 3.893.000 → 243.000 | 7.785.000 → 324.000 |

Verkopen: 60% van alles wat erin zit, direct naar de bank. **Zaakgebeurtenis** (1 per zaak per 3 dagen, kies binnen 24 u):
inspectie (betaal `0,5 × netto` of 30% kans 24 u dicht), afpersing door een rivaal (betaal, weiger: 40% kans brand = 2 dagen
dicht, of los op met een geweldklus), personeel wil opslag (+5% kosten of −10% omzet een week). Geen reactie = slechtste keuze.
Weg: vestigingen, `BIZ_BOOST`, inkomen per speldag, vastgoedzaken.

### 9.9 Vastgoed, woning, auto's en reizen
**Panden** (één systeem): prijs = basisprijs × de vastgoedindex van het stadsdeel (Maashaven, Domstad, Grachtengordel; drie
indexen in de markt met mu 0,03% per dag, sf 1%, hl 5 dagen, nieuws "rente omhoog"). Huur bruto 0,8% per dag, onderhoud 0,1%,
20% belasting over het verschil: netto ±0,56% per dag plus koersverloop. Kopen 4% overdrachtsbelasting, verkopen 1% notaris,
minimaal 72 u houden. **Max 5 panden voor iedereen.** Panden tellen als onderpand.

| Pand | Stadsdeel | Vanaf | Basisprijs |
|---|---|---|---|
| Garagebox in Delfshaven | Maashaven | Boef | 40.000 |
| Studio in Lombok | Domstad | Boef | 200.000 |
| Bovenwoning op Katendrecht | Maashaven | Ritselaar | 390.000 |
| Rijtjeshuis in Rijnstad | Domstad | Gangster | 500.000 |
| Grachtenpand | Grachtengordel | Luitenant | 1.800.000 |
| Bedrijfshal Waalhaven | Maashaven | Kapitein | 2.800.000 |
| Kantoorpand De Zuidkant | Maashaven | Rechterhand | 6.700.000 |
| Woontoren-etage Kop van de Maas | Maashaven | Schaduwbaas | 13.000.000 |

**Woning** (waar je woont, apart van panden): 8 woningen van Onder de brug (gratis) tot Landgoed, plus het penthouse voor HR
(ontwerp stad). Huren (per dag van de bank) of kopen. Geeft tank +0 tot +60, herstel gezondheid +25 tot +100% en ruimte voor
kluisniveaus. Huur te laat: na 3 dagen uitgezet.

**Auto's als bezit**: 6 klassen (Brik, Stadsauto, Middenklasse, Sport, Luxe, Exoot), waarde = basis × klasse-index van de markt
× staat. Afschrijving 0,2% per dag, stalling 0,05% per dag. Garage 4 / 8 / 12 (verzamelen, geen inkomen). Je beste auto geeft
+2 tot +10 vluchtkans en snellere reistijd. Afzet: heler (zwart, 70%, direct), particulier met papieren (wit, 75% na 25%
papierkosten, 2 per dag, witwasroute 6), sloop (zwart, 40%, hitte −10).

**Reizen**: drie stadsdelen. Klussen hebben een stadsdeel; buiten je stadsdeel −3 kans. Dealprijzen verschillen per stadsdeel.
Buitenland (vanaf Ritselaar): Antwerpen, Londen, Genève, Dubai; vier klussen vragen het, plus goedkope inkoop voor dealen en
smokkel (inleg −20%). Tijdens reizen geen klussen, wel bank en training.

### 9.10 Belasting en onderhoud (de rem)

| Heffing | Wanneer | Tarief |
|---|---|---|
| Bronheffing | rente, dividend, huur, zaakwinst | 20% (zit al in de nettobedragen) |
| Vermogensbelasting | dagelijks 05:00 | 0,3% per dag over wit vermogen tussen `30 × I(r)` en `150 × I(r)`; 0,6% daarboven |
| Overdrachtsbelasting | pand kopen | 4% |
| Onderhoud | zaken (in netto), panden 0,1%/dag, auto's 0,05%/dag + afschrijving | – |
| Woning | huur of 0,05%/dag eigenaarslasten | – |

Wit vermogen = bank + deposito's + beleggingen + panden + zaken (60% van inleg) + auto's. Zwart telt niet, maar zwart rendeert
niet en lekt bij elke arrestatie. Vrijstelling bij Gangster €2,4 mln, bij Peetvader €43,9 mln. Het bedrag van morgen staat
altijd in beeld ("Belasting morgen: €31.200").

## 10. Witwassen

Zwart wordt alleen wit via de server (`POST /api/witwas`). Geen route kost minder dan 12%.

| # | Route | Vanaf | Kosten | Duur | Dagplafond (gratis) | Risico |
|---|---|---|---|---|---|---|
| 1 | Eigen zaak (boeken) | eerste zaak | 15% (Handel tot −3 punten) | 60 min ×L | 1,5 × netto van je zaken | controle: 2% × (bedrag / plafond) per ronde, minigame "boeken" halveert; bij controle 40% in beslag, FIOD +20 |
| 2 | Ome Kees | Loopjongen | 35%, −1 punt per 10 rondes (band op de som, niet het aantal), min 25% | 30 min ×L | 1 × I(r) | 3%: Kees is ermee vandoor, 50% weg |
| 3 | Casino | Loopjongen | 12% kassaheffing op fiches gekocht met zwart, plus huisvoordeel | direct | 0,5 × I(r) | verdenking (ontwerp casino): 1 u ban, fiches 25% in beslag |
| 4 | Crypto | Sjacheraar | 8% opslag + 1% beurs + koersrisico; samen minstens 12% | 6 u ×L | 0,5 × I(r) | 4%: melding fiscus, 40% boete |
| 5 | Vastgoed onder de tafel | eerste pand | max 30% van de koopsom zwart; 4% + 1% + koersrisico, minstens 12% | 72 u houden | 30% van de koopsom | 5%: notaris valt door de mand, zwarte deel weg |
| 6 | Auto met papieren | Dief | 25% | 120 min ×L | 2 auto's | 3%: auto in beslag |

Dagplafonds 1-4 ×1 / ×1,25 / ×1,5: ze volgen de energie van het lid, dus het deel van je buit dat je kunt wassen is voor iedereen
gelijk. Gemiddeld kost witwassen ±22%. Weg: dubbel afboeken (inventaris 02), wapenkisten als wasstraat, munt zonder
huisvoordeel, `wwKeesCap` in de rangindex, verversen om een slechte ronde te ontlopen (de server boekt bij de start af).

## 11. Wat blijft, wat verandert, wat weg kan

| Systeem | Blijft | Verandert | Weg |
|---|---|---|---|
| **Families** | gesprek met 3 vragen, familierangen met eer, dagmissies, duel om de leiding, grote familieklus | **12 vaste families** (4 per stadsdeel) op de server. Eén stand voor iedereen per periode van 48 uur (20:00 tot 20:00), oorlog in de laatste 24 uur, 3 slagen per speler; de server geeft het zaad en speelt de slag na (`fam_period`, `fam_slag`). Stoelen: 1 Baas en 2 Onderbazen per familie, leeg = computerbaas uit de lore; Baas via een asynchroon duel tegen het vastgelegde profiel, 24 u beschermd na een gewonnen duel; verval na 5 (Baas) of 3 (Onderbaas) dagen weg; account minstens 7 dagen oud. Geld in `W` van de toegangsrang `rT` van de familie: missie `4 × W(rT) × en(rT)`, grote klus `8 × W(r) × en(r)` 1× per dag, plek 1/2/3 per periode `40 / 20 / 10 × W(rT) × en(rT)`, alleen voor wie een slag speelde. Familiekas: 2% van de buit van leden, 30% gaat op aan omkoping (put), de rest naar de top 10 eer. **Wijkenstrijd per week** in de stad: eer die leden in een wijk halen telt; winnaar een week −10% hitte en +5% dealprijs daar. | lokale families per speler, persoonlijke stand (`fwBoost`), `2^T` in alle bedragen, ban bij een gemist bendegevecht |
| **Werk** (baantjes) | wit en zonder risico | 10 baantjes die je start en laat lopen (1-8 u, ook offline, kosten geen energie). Loon `9 × W(r)` per uur, wit. | 27 klusjes met korte wachttijd |
| **Dealen** | buurten, afspraken, netwerkniveaus, straatdealers | 6 producten. Inkoop bij de groothandel (zwart), prijzen per buurt per uur van de server; elke verkoop drukt de buurtprijs 0,2%, herstel 5% per uur. Verkoopronde 2 energie, pakkans `4% × (1 + hitte/50)`. Rendement ±1 × W(r) per energie. Straatdealers 3 voor iedereen, elk 20 eenheden per dag, 5% per dag kans opgepakt. | 13 producten, prijsblokken op de lokale klok |
| **Huurmoorden** | contracten, 4 methodes, wraak | 12 contracten vanaf Soldaat tegen computerdoelwitten, voorbereiding 20-60 min, minigame met je eigen personage, energie `2 × en(r)`, buit `1,5 × W(r) × 2 × en(r) / kans`, hitte +15, cel 45 min. Wraak in 20%: venster loopt alleen terwijl je speelt; weigeren kost 15% eer. Geen premies op echte spelers bij de lancering. | anonieme figuren, gezocht-niveaus, ban bij offline zijn |
| **Training** | levels als minigame-sessies | 8 vaardigheden tot 25 (§4.3), plekken en wachtrij per lidmaatschap | 12 vaardigheden tot 50, kalmte |
| **Ontspannen** | – | opkikkers (§4.1) | 9 ontspanningen met buffs van uren, rusten dat de tank vult |
| **Wapens en uitrusting** | 5 soorten, per soort telt de beste | bonus per misdaadsoort (0 tot +8), verkopen voor 50%, zwart | skins en kisten (geen loot boxes) |
| **Codes** | eenmalige promocodes via de server | max €1.000 of iets cosmetisch, met einddatum en maximum aantal | geldcodes, VIP via code, rangcodes |
| **Ranglijst** | per categorie | vijf lijsten van de server: **Seizoen** (XP dit seizoen), **Altijd** (XP), **Week** (buit), **Vermogen**, **Families**. Top 10 plus "jouw buurt" (5 boven, 5 onder) met je echte plek. Eén lijst per categorie, met filter "alleen gratis spelers" en het label van het lidmaatschap. Accounts jonger dan 24 u wel op de lijst, niet op het podium. Seizoensbeloning: titel en kledingstuk, geen geld. **Rivalen** (12 computernamen, voor iedereen dezelfde, groei met plafond per seizoen, nooit boven Consigliere) in een eigen paneel met label "computer". | NPC's in de echte lijst, casinowinst als lijst |

## 12. Geldbronnen, putten en de rekensom

### 12.1 Per fase (gratis speler, gemiddelde uit het model)

| Fase | Actief per dag (bruto) | Passief per dag | Grootste putten |
|---|---|---|---|
| Begin (rang 0-5, dag 0-4) | €10k-40k zwart | 0-€5k | training, kluis, eerste zaak, borg, inleg, opkikkers |
| Midden (rang 6-13, dag 5-29) | €50k-330k | €10k-150k | zaken en upgrades, panden, witwaskosten ±22%, kleding, auto's |
| Laat (rang 14-19, dag 35-85) | €430k-1,6 mln | €200k-700k | upgrades rij 5-6, vermogensbelasting, veilingen, onderhoud |
| Eindspel (na dag 85) | ±€1,6 mln | ±€0,7 mln | vermogensbelasting 0,3-0,6% per dag, beslag, opkikkers |

### 12.2 Waarom het niet exponentieel ontspoort
1. **Actief inkomen** is energie × W(r): vast per dag zodra je Peetvader bent (gratis ±€1,6 mln, HR ±€2,4 mln bruto).
2. **Passief inkomen** is begrensd door het aantal zaken (9) en panden (5), en door plafonds in `I(r)`. Max 9 zaken op level 3
   = €1,43 mln per dag bruto netto (0,98 × I(19)); bank en beleggen vol ±0,12 × I(19). Geen product groeit mee met je vermogen;
   rente op rente kan alleen binnen een plafond.
3. **Vermogensbelasting** vreet boven de vrijstelling. Evenwicht (instroom na witwassen en vaste uitgaven = belasting):
   gratis Peetvader ±€0,55 mrd, HR ±€0,62 mrd. Het model haalt na een jaar €0,27 mrd (gratis) en €0,34 mrd (HR) en vlakt af.
4. **Ter vergelijking**: het oude spel gaf ±€5 mrd per dag uit zaken en tot 30% per dag op deposito's zonder einde.

| Dag | 7 | 30 | 60 | 84 | 180 | 365 | 730 |
|---|---|---|---|---|---|---|---|
| Vermogen gratis | €0,1 mln | €2,9 mln | €18 mln | €38 mln | €142 mln | €269 mln | €330 mln |
| Vermogen VIP | €0,2 mln | €4,9 mln | €27 mln | €57 mln | €175 mln | €307 mln | €366 mln |
| Vermogen HR | €0,3 mln | €7,3 mln | €38 mln | €76 mln | €207 mln | €343 mln | €402 mln |
| Passief / netto actief gratis | 1% | 91% | 41% | 40% | 41% | 41% | 41% |

Vermogen = zwart + wit + 60% van wat in zaken zit; netto actief = buit na witwassen en vaste uitgaven. Het verschil tussen
gratis en HR na twee jaar is 22%: tempo, geen ander eindpunt.

### 12.3 Putten per rang

| r | Borg 20 min | Kliniek 50 hp | Omkopen ★★ | Ziekenhuis eigen risico | Koffie (+15) | Vrijstelling 30 × I |
|---|---|---|---|---|---|---|
| 0 | 200 | 200 | 120 | 300 | 75 | 300.000 |
| 4 | 571 | 571 | 343 | 857 | 214 | 857.000 |
| 8 | 1.631 | 1.631 | 979 | 2.447 | 612 | 2.447.000 |
| 12 | 4.660 | 4.660 | 2.796 | 6.989 | 1.747 | 6.989.000 |
| 16 | 13.308 | 13.308 | 7.985 | 19.962 | 4.991 | 19.962.000 |
| 19 | 29.238 | 29.238 | 17.543 | 43.858 | 10.964 | 43.858.000 |

## 13. Lidmaatschap: de menukaart

Eén bron in de code: `LID` in `public/js/kern/regels.js`. Lidmaatschapsscherm, landingspagina en website lezen die tabel,
ook de zin "Voor €2 per maand meer heb je alles".

| | Gratis (S) | VIP (M) | High roller (L) |
|---|---|---|---|
| **Tempo** | | | |
| Energie per uur (basistank) | 60 (180) | 75 (225) | 90 (270) |
| Wachttijden (klus, cel, ziekenhuis, training, reizen, witwassen, bouwen, hitte) | 100% | 80% | 65% |
| Peetvader bij regelmatig spelen | ±12 weken | ±10 weken | ±8,5 weken |
| Reis naar het buitenland | 45 min | 36 min | 15 min (privéjet) |
| **Boosts** | | | |
| XP-boost (+25%, 30 min) | 1 per week (reeks) | 1 per dag | 2 per dag |
| **Functies en gemak** | | | |
| Trainingsplekken / wachtrij per plek | 1 / 0 | 2 / 1 | 3 / 2 |
| Baantjes tegelijk | 1 | 1 | 2 |
| Kas van zaken loopt vol na | 12 u | 18 u | 24 u |
| Zwart automatisch naar de kluis, deposito automatisch verlengen | – | ja | ja |
| Meldingen (energie vol, cel voorbij, training klaar) | ja | ja | ja |
| Meldingen (kas vol, deposito klaar, koersalarm) | – | ja | ja |
| Koersen | grafiek 24 u | 7 dagen + koersalarm | 30 dagen + alarm + limietorders |
| Geldstromen terugkijken | 7 dagen | 30 dagen | 90 dagen + export (csv) |
| Outfits bewaren | 1 | 3 | 6 |
| Dagdoelen ruilen per dag | 1 | 2 | 3 |
| Depositoplekken (zelfde totaalplafond) / garage | 2 / 4 | 4 / 8 | 6 / 12 |
| Witwasplafond per dag (volgt de energie) | ×1 | ×1,25 | ×1,5 |
| Max inzet casino (kansen gelijk) | ×1 | ×2 | ×4 |
| **Inhoud: de Pixelstad** | | | |
| Toegang | rondje van 3 minuten (en proefweekend, vraag 3) | ja: 3 stadsdelen, 14 wijken, 50 plekken met een deur | alles van VIP plus Polderveld en de Privéhaven: 60 plekken |
| Klussen in de stad | – | 60 + liquidaties + familiemissies | plus 12 Kroonklussen (72) |
| Verhaallijnen in de stad | – | A, B, C en finale (24 missies) | plus lijn D (32 missies) |
| Dagklussen / weekklussen | – | 3 / 2 | 4 + 1 HR-dagklus / 3, plus Kroon-contract |
| Voertuigen, crew, snelreizen | – | fiets, scooter, auto, sloep, OV; crew 1; trein €25 | plus speedboot, jacht, sportauto, helikopter; crew 2; trein gratis |
| Kleding | winkels | winkels, meer kleurvarianten | plus eigen lijn (binnen dezelfde plafonds) |
| Naam in ranglijst | gewoon | VIP-label | High roller-label en kleur |
| High roller-zaal in het casino (zelfde uitbetaling) | – | – | ja |
| **Voor iedereen gelijk** | | | |
| Kans, buit en XP per klus, pakkans, casinokansen, cashback, rente, plafonds van bank en beleggen, aantal zaken (9) en panden (5), straatdealers (3), plafonds van kleding, startgeld | gelijk | gelijk | gelijk |

Het verhaal (`/verhaal`, De Bezorger) blijft voor iedereen zoals het is en staat niet op de menukaart.

**Prijsvoorstel** (vraag 1 voor de eigenaar): VIP **€5,99** per 30 dagen, High roller **€7,99**. Jaar = 10 maanden: €59,90 en
€79,90. Ook een losse maand zonder verlenging tegen dezelfde prijs. Geen kwartaal, geen dag- of weekpas, geen levenslang.
Onderbouwing: HR kost 1,33× VIP (+€2) en geeft op elke regel meer; bij €4,99 / €9,99 of €4,99 / €7,99 is HR 60-100% duurder en
kiest de twijfelaar VIP. €6,99 / €8,99 heeft een even kleine stap maar zet het product dat we willen verkopen op bijna €9 voor
een publiek vanaf 16 jaar. Netto na btw en betaalkosten: €4,63 en €6,28. Terugval als de eigenaar meer per betaler wil:
€6,99 / €8,99. Na 8 weken data hooguit schuiven, nooit voor lopende leden.
**Regels**: opzeggen in twee klikken; VIP naar HR direct (naar rato bijbetalen); na afloop verlies je niets wat je bezit; geen
aftelklokken; lidmaatschap in de eerste 3 dagen niet ongevraagd, daarna hooguit één vermelding per dag, nooit na verlies.

## 14. Grootboek en servergezag

### 14.1 Tabellen (nieuw schema, leeg begin)

```sql
saldo       (speler_id, rekening ENUM('zwart','kluis','bank','fiches'), bedrag BIGINT, PK(speler_id, rekening))
grootboek   (id BIGINT AI, speler_id, tijd DATETIME(3), rekening, bedrag BIGINT, saldo_na BIGINT, soort VARCHAR(24),
             ref VARCHAR(40), detail JSON, INDEX(speler_id, tijd))
klus_ticket (id CHAR(26), speler_id, klus, bron ENUM('klik','stad'), zaad, start, eind, status, s, antwoord JSON)
deposito    (id, speler_id, bedrag, rente_bp, start, eind, verlengen)      lening (id, speler_id, soort, hoofdsom, rente_bp, start, eind, open)
positie     (speler_id, product, stuks DECIMAL(24,8), kostprijs)          markt_koers (product, tijd, koers)
markt_staat (product, f, d, v, regime, t)  -- geheim                      markt_nieuws (id, tijd, product, soort, tekst, effect_bp, uitslag_tijd)
markt_coin  (id, naam, start, einde, eindsoort, pad_seed)                  bezit_spul (speler_id, spul, soort, sinds)
zaak        (speler_id, zaak_id, level, gekocht, kas_sinds, bouw_klaar, gebeurtenis JSON)
pand        (id, speler_id, soort, aankoop, gekocht, zwart_deel)          auto (id, speler_id, model, klasse, basis, staat, gestolen)
witwas      (id, speler_id, route, bedrag, kosten, start, klaar, uitkomst)
justitie    (speler_id, fiod, aangiftes JSON, cel_tot, cel_straf_s, ziekenhuis_tot, arrestaties_24u JSON)
bron        (speler_id, energie_w, energie_t, pot_w, pot_t, hp_w, hp_t, hitte_w, hitte_t, opkikker_dag, opkikker_n)
wacht       (speler_id, sleutel, tot)                                     dag (speler_id, dag_nr, doelen JSON, reeks, vrij, boosts)
contract    (id, speler_id, sjabloon, voortgang, verloopt)                seizoen (speler_id, seizoen_id, punten, treden, xp)
families, fam_period, fam_slag, fam_stoel, familie_kas                     -- zie §11
abonnement  (speler_id, plan, periode, status, begin, eind, provider_id, opgezegd_op)
```
`einde`, `eindsoort`, `pad_seed` en `markt_staat` gaan nooit naar de browser, net als nieuws met `uitslag_tijd` in de toekomst.

`soort` is een vaste lijst van ±45 waarden in `server/grootboek.js` (`klus, klus_inleg, steekpenning, deal_in, borg,
witwas_in, witwas_uit, rente, belasting_vermogen, zaak_kas, casino_in, opkikker, …`). Elke boeking gaat via één functie
`boek(conn, spelerId, rekening, bedrag, soort, ref, detail)` in een transactie met `SELECT … FOR UPDATE`; onder nul wordt geweigerd.
Elke boekende POST heeft een idempotentiesleutel (ticket, ronde, opdracht), 72 uur bewaard.

### 14.2 Wat de server beslist: de klus met ticket
```
POST /api/klus/start {klus, bron}                → {ticket, zaad, nu, energie}
  eisen: klus bestaat; rang ≥ klus.r; niet in cel of ziekenhuis; wacht(klus) ≤ nu; energie ≥ kosten;
         hooguit 1 open ticket; 1 start per 2 s
  doet:  energie (en pot Uitgerust) afboeken, ticket open
POST /api/klus/einde {ticket, s, duurMs, treffers, missers, invoer?}  → {uitslag, saldi, bronnen, wacht_tot}
  eisen: ticket open en van jou; servertijd sinds start ≥ 0,9 × minDuur[spel] en ≤ 15 min; s past bij treffers/missers
  doet:  kansVoor uit servergegevens (rang, sterren, training, bezit_spul, kleding die ≥ 60 s aan is, familie, hitte, hp);
         worp met crypto.randomInt; buit, xp, hitte, cel of boete boeken; wachttijd zetten; antwoord bewaren
POST /api/klus {klus, overslaan:true}             → start en einde in één (s = geen)
```
- **Weglopen telt**: een ticket dat 15 minuten open staat, of een nieuwe start terwijl er één open is, rondt de server af met
  s = 0,2. Tabblad sluiten om een arrestatie te ontlopen kost meer dan doorspelen. Opnieuw versturen geeft het bewaarde antwoord.
- Onder 0,5 × `minDuur`: signaal `tempo` en s telt als 0,2. Gemiddelde s > 0,95 met spreiding < 0,03 over 50 spellen: signaal
  voor beheer. De minigamecode staat zonder DOM in `gedeeld/mg/`; de browser stuurt de invoer al mee, naspelen op de server komt
  na de lancering.
- Hetzelfde patroon voor huurmoord, dealronde, stadsklus, ontsnappen en training met spel. Verder op de server: bank, markt,
  bezit, witwassen, dagdoelen en contracten (`/api/doelen`), families, codes, lidmaatschap.
- De browser bewaart alleen weergave en voortgang zonder geldwaarde (instellingen, wijzers, laatste pagina, wat je draagt).
  Velden die kans of buit raken staan niet in de stand. Acties met waarde gaan niet offline.

### 14.3 Scherm "Geldstromen"
Per dag en per week: inkomsten per bron, uitgaven per soort, saldo per rekening, met filter op soort. Bovenaan drie getallen:
vandaag verdiend, vandaag uitgegeven, vermogen. Elke regel klikbaar naar de boeking. Terugkijken 7 / 30 / 90 dagen.

## 15. Wat verdwijnt (database begint leeg, geen migratie)

- **Rangen**: `RK`, `RKP`, `rkPow`, `rkRemap`, `RK_OLD_*`, `RANK_LOOT`, `RANK_SUB_LOOT`, `TOP_STEPS`, `S.rankV`.
- **Tijd**: `DAY_MS` (speldag 4 u), `dayStart` op lokale klok, `S.last` als bron van offline tijd, de 720-minutenkap.
- **Energie**: `stayTarget` met volle tank, `HOMES.cd`, `EN_JAIL`, ongeplafonneerde regenbonussen, `S.buffs`.
- **Geld in de spelstand**: `S.cash` met setter, `S.zwart`, `S.bank`, `S.bkTx`, `S.dep`, `S.inv`, `S.kas`, `S.kasDay`,
  `S.biz`, `S.biz2`, `S.vg`, `S.vgPaid`, `S.owned`, `S.rent`, `S.rentOwed`, `S.ww`, `S.wwJobs`, `S.kees`, `zwWit`, `spendWit`.
- **Markt**: `market.js` (vaste seeds, `window.MK`), OnderCoin-staking, "echte" coins, `depFix`, woningindex op hash.
- **Misdaad**: `tierK`, `chanceCap` tot 99, `cgG`, `cgTarget`, `crQuick`, `CG_CLEAN`, `crLootK`, `S.mast`, `S.crx`, `CRX_T`,
  `S.pendingLock`, `CR_LOCK`, `lockChance`, `S.wanted`, gezocht-niveaus, 22 klus-ids (§6.1).
- **Justitie**: `bailRate` met `1,55^index`, `jjBase`, `S.zaak`, `S.fiod`, `S.invalDue`.
- **Begeleiding**: `tour.js`, `S.tour`, beginnersdossier als los blok (`gidsPick` wordt de knop *Wat zal ik doen?*), startoutfit
  bij nieuwe accounts (`ctlFit`, `S.charStart`).
- **Overig**: `S.kalm`, 12 oude vaardigheden en `S.trainV`, `S.news`, `news()`, `S.npcs`, NPC-groei, `S.skins`, `S.skinOn`,
  kisten, `HOMES`, `LIVE_CODES`, `RANK_CODES`, `S.redeemed` als bron van tier, `lid-data.js` (vervangen door `LID`), `waitK`,
  `S.fw`, `S.fwh`, `fwBoost`, `S.fwSeen`, `S.fwWar`, `S.fpay`, `S.famBan`, `S.feud`, `S.fr.lead` als bron van de leiding,
  `act.coin/roul/win/sell/sellAll`, `casSesFlush` dubbel, `bkSrc`, `act.bkDep`, `bzCard`, `wwAmtRow`, `act.buyBiz`, `act.moveHome`.
- **Server**: `checkJump`, `/api/flag`, tier = "heeft code vip", vermogen en XP uit de stand van de browser.

---

## Raakvlakken

| Ontwerp | Ik lever | Ik heb nodig |
|---|---|---|
| Minigames | per klus de spelsoort (§6.3), scorecontract `{s 0..1, duurMs, treffers, missers, invoer}`, ticket met zaad | per spel de formule voor `s`, `minDuurMs`, logica zonder DOM in `gedeeld/mg/`; gemiddelde s van een normale speler ≈ 0,6; speelduur 8-20 s; makkelijkste stand voor de eerste klussen |
| Casino | `U(r) = 60 × W(r)`, witwasroute 3 (12% heffing op zwarte fiches, dagplafond), boekingen via `boek()`, max inzet ×1/×2/×4, geen RTP-verschil | uitslag op de server, max uitbetaling per ronde in `U(r)`, verdenkingsregels, cashback ≤ 50% van het huisvoordeel |
| Karakter en kleding (06) | de acht effecten met hun plek in de formules: kans (+4), buit (+12%), ink (+12% op zaken), xp (+10%), en (+10% aanvulling), cd (−10%), vl (+20%), heat (−15%); kleding is één bron naast training, uitrusting, familie en rang; outfitplekken 1/3/6 | plafond `en` naar 10%; `Persoon.fx` ook op de server; de maker als "Alles aanpassen" achter "Wie ben jij?"; achtergrond en startoutfit via Mo na de eerste vlucht; 8 voorbeeldpersonen |
| Pixelstad (05) | dezelfde 60 klussen met koppellijst (§6.4), tickets met `bron:'stad'`, stadsfactor 1,2 en prestatie, sterrenschaal, gebeurtenissen, markt, bank, dagwissel 05:00 | tabel 3.3 omzetten naar de 60 ids, plekken voor tikkie, plofkraak, douanier, sigaretten, zuidamerika; 12 Kroonklussen; lidbonus op buit laten vallen; `minDuur` per stadsmissie |
| UI (03) | `LID`, menukaart, "Even geen puf", pechbuffer-chip, Uitgerust in de energiebalk, wijzers en vraagtekens in plaats van de rondleiding | componenten voor ranglijst met buurtweergave en filter, lege toestanden met echte getallen |
| Website en teksten (08) | `LID`, rangtabel, timertabel, prijzen als data | "{vip_buit}% meer buit" weg; verhaal voor iedereen gelijk (geen "hoofdstuk 1 gratis"); prijzen na akkoord van de eigenaar; eindredactie van alle spelersteksten hier |
| Techniek (02) | schema §14, `boek()`, tickets, markt met tik per minuut, klokprotocol | ticketmodel in plaats van journaal met emmers (zie bezwaar); bundel die `kern/*.js` en `gedeeld/mg/*` ook in Node laadt; signalen en beheerronde |

## Bouwvolgorde

1. **Regels als data**: `public/js/kern/{regels,misdaden,kans}.js` (RANGEN, `W`, `U`, `I`, `X`, `LID`, TIMERS, 60 klussen,
   `kansVoor`, `uitslag`, koppellijst stad), test `scripts/test/regels.test.js`.
2. **Simulatie eerst**: `scripts/sim/economie.js` (dit model) en `scripts/balans-sim.js` met de bots van specialist 10 (recreant,
   grinder, meester, overslaander, zakenman, rentenier, witwasser, gokker, gulzige optimalist, valsspeler, feeder). `--streng`
   wordt de poort voor elke wijziging in `kern/`.
3. **Schema en grootboek**: `server/db/schema.sql`, `server/grootboek.js` (`boek`, `saldi`, `historie`), `server/klok.js`.
4. **Bronnen en klus**: `server/bronnen.js` (`{w,t}`, pot, opkikkers), `server/klus.js` (tickets), `server/justitie.js`.
5. **Markt**: `server/markt.js` (tik per minuut, verborgen staat), `server/nieuws.js`, `GET /api/markt`.
6. **Bank**: `server/bank.js` (sparen, deposito, lenen), `server/beleggen.js` (aandelen, crypto, memecoins).
7. **Bezit**: `server/{zaken,vastgoed,autos,woning}.js`.
8. **Witwassen en belasting**: `server/witwas.js`, `server/belasting.js` (nachtrun 05:00).
9. **Doelen en eerste dag**: `server/dag.js` (dagdoelen, reeks, boosts, beginnersdag, Mo's opdrachten), `server/contracten.js`,
   `server/gebeurtenissen.js`, `server/seizoen.js`.
10. **Overige systemen**: `server/{families,dealen,huurmoord,training,werk,ranglijst}.js`.
11. **Schermen klikspel**: `public/js/pages/{start,klussen,cel,training,werk,bank,beleggen,bezit,witwassen,familie,doelen,
    geldstromen,lid}.js`, kaart "volgende doel" en Mo in `public/js/ui/doel.js`, "Wie ben jij?" in `public/js/ui/wiebenjij.js`.

## Hoe we testen dat het af is

1. `regels.test.js`: buit-, kans-, energie- en wachttijdformules geven exact de tabel in §6.3 (alle 60 rijen).
2. Voor elke rang r: beste klus levert bij s = 0,6 tussen 0,8 en 1,3 × W(r) per energie; buit na promotie is nooit lager.
3. Overslaan levert bij straat (rang ≥ 2), kraak en geweld 30 tot 45% minder dan s = 0,6; perfect (s = 0,9) 20 tot 40% meer
   (smokkel tot 60%).
4. Tempo-sim: Peetvader gratis tussen dag 80 en 90, VIP 1,15-1,3× en HR 1,35-1,55× sneller; om de 2 uur kijken hooguit 5% sneller
   dan 5 keer per dag; rang 1 vóór de eerste lege tank; rang 2 binnen 60 min.
5. Economie-sim: vermogen na 365 dagen < €0,4 mrd (gratis) en < €0,5 mrd (HR); evenwicht < €0,7 mrd; passief < netto actief na dag 60.
6. Geen formule in `kern/` gebruikt `x^rang` behalve `W` en `X`; geen kost springt per rang meer dan 1,35×.
7. Rendementsladder: verwacht rendement per dag deposito < obligatie < elk aandeel < zaak < leenrente bank (`kern/regels.js`).
8. Witwassen: voor elke route ontvangen wit ≤ 0,88 × ingelegd zwart; verversen tijdens een ronde verandert niets.
9. Stad: verwachte stadsbuit per energie bij gemiddeld spel ≤ 1,25 × klikspel (balans-sim met stadsbot).
10. Grootboek: som van alle boekingen per speler en rekening = saldo, na 10.000 willekeurige API-aanroepen (fuzz), nooit onder nul;
    dubbel versturen geeft nooit dubbel geld.
11. Klok verzetten in de browser verandert geen timer, uitbetaling of koers (Playwright met nepklok).
12. `GET /api/markt` bevat nooit `einde`, `eindsoort`, `pad_seed`, `markt_staat` of toekomstig nieuws; twee spelers zien op
    hetzelfde moment dezelfde koers.
13. Ticket: `einde` binnen 0,5 × `minDuur` telt als s = 0,2; een open ticket na 15 min wordt afgerond; tabblad sluiten tijdens
    een minigame levert nooit meer op dan doorspelen.
14. Elke timer in §5 bestaat één keer in `TIMERS` en de lidfactor komt alleen uit `LID`; een gratis account dat
    `window.__TIER__ = 2` zet, krijgt geen enkel voordeel.
15. Nieuwe speler (Playwright, beste klus, s = 0,6): eerste klus binnen 90 s na registreren, rang 1 binnen 25 min, geen boete of
    cel in de eerste 10 klussen.

## Vragen voor de eigenaar

1. **Prijzen**: VIP €5,99 en High roller €7,99 per 30 dagen, jaar = 10 maanden, plus een losse maand zonder verlenging (voorstel);
   of €6,99 / €8,99. Automatisch verlengen standaard aan of uit?
2. **High roller en inkomen**: inkomensplafonds (zaken, panden, bank) gelijk voor iedereen, zoals hier, of mag High roller ook
   daar meer hebben? Het voorstel geeft HR "meer" in de stad en in gemak.
3. **Proefweekend**: elke speler één keer 48 uur High roller vanaf dag 3, zonder betaalgegevens?
4. **Thema's**: zijn ransomware bij een gemeente, uithalen in de haven en de woekeraar met knokploeg goed voor het spel (16+)?

## Bezwaar tegen de koers

Koers 2.5 zegt dat de rest van de spelregels in de browser blijft en de server een strengere controle per verstreken tijd doet.
Voor alles met waarde stel ik meer voor: **de server gooit de dobbelsteen van elke klus**, met een ticket (start en einde, §14.2).
Specialist techniek (02/05) sluit zich hierbij aan en rekende voor dat een controle achteraf met emmers een valsspeler ±4× een
gewone speler oplevert, stapelend via de rang, terwijl met tickets alleen de minigamescore overblijft (hooguit ±1,3×, en na
naspelen ±1×). De kosten zijn klein: twee verzoeken per klus (de minigame duurt 8-20 s), de formule staat in één gedeeld
bestand dat browser en server allebei laden, en journaal, afstemming en offline klussen vallen weg. Dit vraagt een besluit
van de hoofdontwikkelaar, omdat ontwerp 02 (§6.2) nu nog van emmers uitgaat.
