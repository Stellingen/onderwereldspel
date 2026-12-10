# 07 · Casino, specialist 10: het casino als deel van de economie

Gelezen: BRIEF, 00-koers, inventaris 03 (casino) en 02 (geld en bezit), ontwerp 07 (casino), ontwerp 01 (economie) met
bespreking 01, adviezen 01-spel/04 (economie) en 01-spel/10 (balans en misbruik), 07-casino/06 (lobby en kaart), 02-techniek
§6.5 en het schema. Vaste regels: RTP plus cashback hooguit 99,6% (I3), witwassen kost minstens 12% (I2), alleen spelgeld.
Eenheden uit bespreking 01 §2: `W(r) = 10 × 1,3^r`, uurinkomen **`U(r) = 60 × W(r)`**, daginkomen **`I(r) = 1.000 × W(r)` ≈ 16,7 U**.
Rekenwerk: eigen script (`eco.js`, `slotsigma.js`, uitvoer `uit-eco.json`) in de scratchmap
`/tmp/claude-0/-home-claude/d46faa7c-a7d0-52d2-adad-6f3dcc84633d/scratchpad/casino-eco/`. Het gebruikt de echte slotmotoren en
de RTP's van `casino-sim`. **A** = ontwerp 07 zoals het er staat, **B** = mijn voorstel hieronder.

## 1. Beste praktijk

| Bron | Wat bewezen is | Wat wij ermee doen |
|---|---|---|
| [1kx, Sinks & Faucets](https://medium.com/1kxnetwork/sinks-faucets-lessons-on-designing-effective-virtual-game-economies-c8daf6b88d05) | Instroom en uitstroom moeten ongeveer gelijk zijn. Gokken was in hun peiling de meest gehate put, omdat het een snelweg naar voordeel werd: "don't create pay-to-win highways through gambling games" | Het casino is een kleine, vrijwillige put die met het inkomen meeschaalt, nooit met het vermogen. Plafonds in daginkomen |
| [Jagex, Games of Chance & RWT](https://oldschool.runescape.wiki/w/Update:Games_of_Chance_%26_RWT) | Gokken tussen spelers (staken, "chucks") liep samen met handel voor echt geld; Jagex sloot de Duel Arena en verbood het | Geen spel waarin spelers tegen elkaar inzetten (geen poker tussen spelers, geen pot) |
| [PC Gamer over CCP en EVE](https://pcgamer.com/ccp-updates-eve-online-license-agreement-to-combat-gambling) | Gokdiensten met ISK waren dekmantel voor grootschalige RMT; CCP verbood ze en nam het geld in beslag | Elk casino-euro gaat via de server en het grootboek; geen overdracht tussen spelers in het casino |
| [FinCEN, red flags voor casino's](https://www.fincen.gov/resources/statutes-regulations/guidance/recognizing-suspicious-activity-red-flags-casinos-and-card) | Klassieke witwastrucs: fiches kopen, nauwelijks spelen, inwisselen; beide kanten inzetten (rood/zwart, speler/bank) | Geen kassa die zwart in wit wisselt na "wat spelen"; elke regel op omzet meten in verwacht verlies, zodat afdekken niets oplevert |
| [UKGC, witwasrisico's 2026, casino](https://www.gamblingcommission.gov.uk/guidance/the-2026-money-laundering-and-terrorist-financing-risks-within-the-british-gambling-industry/2026-money-laundering-and-risks-casino-non-remote) | Hoogste risico: poker tussen spelers (afspraken, geld doorschuiven); "minimal play and hedging bets" als vast patroon | Zelfde conclusie: geen spel tussen spelers, afdekken neutraliseren |
| [RUSI, witwassen via online spellen](https://rusi.org/explore-our-research/publications/rusi-newsbrief/gaming-system-money-laundering-through-online-games) | Waarde verplaatst tussen accounts via spelmunt; tegenmaatregel: gedrag en overdrachten tussen accounts volgen | Prijzen in U van je eigen rang (een tweede account op rang 2 is weinig waard), toernooiprijs pas vanaf rang 4 en 7 dagen |
| [Bloxgame, rakeback](https://intercom.help/bloxgame/en/articles/9797670-rakeback) | Branchevorm: terug = inzet × huisvoordeel × deel (daar 15%), nooit een vast deel van de inzet | Als kaartgeld blijft: deel per spel zo dat RTP + terug ≤ 99,6% |
| [Baccarat-kansen (8 spellen)](https://bodhi-root.github.io/gambling-stats-bookdown/casino-games/baccarat.html) | Bank 45,86%, speler 44,63%, gelijk 9,51%; huisvoordeel 1,06% / 1,24% | Speler + bank tegelijk kost 1,15% bij een σ van 0,0125: bijna risicoloze omzet (§3.3) |
| [Torn, spelersgids slots](https://www.tornstats.com/guides/show/25) | Het genrevoorbeeld rantsoeneert het casino per dag (75 fiches per dag) | Bevestigt: plafond per dag is gewoon in dit genre |

## 2. Toets

**Goed in 07:** vaste RTP voor iedereen (geen lidmaatschapsfactoren meer in de motoren); `maxInzet ≤ maxUitbetaling / maxMult`,
zodat een ronde nooit wordt afgekapt; inzet en uitbetaling in U(r); "de kleur volgt het geld" met `floor` op het witte deel;
kaartpunten in verwacht verlies (dus afdekken of lage inzet geeft geen goedkope kaart); toeval, inzet en uitbetaling op de server.

**Fout of zwak** (rekenwerk in §3):
1. **07 §5.3 en §5.4: limieten veel te ruim.** Dagwinstplafond 150 U × lidK is 9 dagen inkomen (gratis) tot 18 dagen (HR);
   per ronde 50 U × kaartK × lidK is bij HR met Zwarte kaart 750 U (48 dagen HR-inkomen in één draai). HR+Zwart verliest aan
   Suikerbaron 14,4 U per uur (9,6 uur inkomen), aan krasloten 36 U. Twee uur slots: 20% kans op meer dan een daginkomen winst,
   0,1% kans op +623 U. Dat is de "pay-to-win highway": wie betaalt en veel speelt, krijgt de grootste loterij.
2. **07 §5.3 voorbeeld** "U = €100.000 (midden van het spel)" klopt niet met `U = 60 × W`: U(10) = €8.272. Alle eurovoorbeelden opnieuw.
3. **lidK botst**: 01 §13 zegt ×1 / ×2 / ×4, 07 §5.3 zegt ×1 / ×1,5 / ×3, bespreking 01 §9 zegt dagplafonds ×1 / ×1,25 / ×1,5.
4. **07 §3.3 + §5.2 kaartgeld breekt I3**: blackjack 99,58% + 0,21 = **99,79%**, videopoker 99,54% + 0,23 = **99,77%** (> 99,6%).
   07 toetst alleen "onder 100%". Ook 06 §2.1: kaartgeld is geld terug op verlies.
5. **Vier witwasmodellen voor één casino**: 01 §10 route 3 (fiches met zwart kopen, 10% heffing, winst wit: 10%, onder de
   ondergrens, en zonder speleis gewoon een wisselkantoor), bespreking 01 §9 (12% heffing), 07 §5.5 (kleur volgt geld, plus
   "Fiches wisselen" tot 25% van de inzet), 01-spel/10 (50% van de winst blijft zwart). Het schema heeft een rekening `fiches`
   in `tegoed` en `casino_ronde.munt` die bij geen van de vier precies past.
6. **07 §5.5 "25% van wat je inzette"** meet in inzet: speler + bank bij baccarat geeft omzet voor 1,15% zonder risico, blackjack
   voor 0,42%. Met kaartgeld zakt de prijs naar 12,8%: nog net boven 12%, maar alleen door toeval in de tabel.
7. **07 §2.4 Hoogvlieger**: "accepteert x als x ≤ m(servertijd + 0,3 s) en x ≤ c" zegt niet dat een claim **na** de knal
   verloren is. Wie de knal op c ziet en direct "c − 0,01" stuurt, wint altijd (RTP > 100%). 02-techniek §6.5 heeft het goed.
8. **07 §3.4 toernooi** (drie hoogste vermenigvuldigers, rondes ≥ 10% van je maxinzet): wie het meest speelt wint. Bij 20
   deelnemers haalt de zwaarste speler ±1,1 U per dag aan prijzen (7% van een HR-daginkomen). 06 §3.9 lost dit op.
9. **07 §2.11 rad 1 / 2 / 3 draaien**: drie keer het gratis geld voor HR, terwijl het inkomen 1,5 keer is. Plus een reeks van 7 dagen.
10. **Grootboek** (02 §6.5, schema): `casino_ronde` is een eigen grootboek "zonder regel in `grootboek`", met één `munt`, één
    `saldo_na` en `inzet_zwart`, maar zonder `uit_zwart`. Gemengde rondes zijn dan niet tot op de cent af te stemmen, en I1
    ("som van het grootboek = saldo") is niet te testen. `CHECK (inzet > 0)` laat geen gratis kraslot toe. Er is geen tabel per
    speler per dag (07 `casino_dag` per speler, 02 `casino_dag` per spel): het dagplafond heeft niets om op te tellen.
11. **Euro's tegen centen**: 01 §1 en 02 rekenen in hele euro's, 07 in centen. Op rang 2 is de maximale slotinzet €5; met hele
    euro's en `floor` kost afronding dan procenten RTP.
12. **Dagwissel**: 07 middernacht ("kalenderdag", "tot middernacht"), 01 overal 05:00.
13. **Tempo per spel, niet per account**: "één open ronde per spel" en een rem per spel (07: 0,7 s; 02: 4 per s) laten twee spellen
    tegelijk toe: dubbel volume, dubbele put en 06's RTS 14C geschonden.
14. **Klein maar echt**: punten bij een Mines-ronde die na 24 uur zonder vakje wordt teruggestort; welke kleur een
    verdubbeling of splitsing bij blackjack betaalt; het verdienplafond per tijd (koers 2.5) kent casinowinst niet.

## 3. Rekenwerk

### 3.1 Verwacht verlies en schommeling per uur bij de maximale inzet

Rondes per uur op de snelste stand voor leden (gratis 2×: 80% daarvan): slots 2.400, Hoogvlieger op 1,01× 2.400 en op 2×
530, Mijnenveld (1 bom, 1 vakje) 1.800, krasloten 2.400, blackjack 600 per vak, roulette 1.000, videopoker 1.200, baccarat 900.
σ per slotronde gemeten met de echte motoren (1,5 mln. rondes per slot): Suikerbaron 10,4, Visdief 8,8, Gouden Draak 7,6.
Verlies in U per uur, tussen haakjes als deel van **het eigen uurinkomen** (U × 1 / 1,25 / 1,5):

| Spel | A gratis | A HR | A HR+Zwart | **B gratis** | **B HR** | **B HR+Zwart** |
|---|---|---|---|---|---|---|
| Suikerbaron, Draak | 0,77 (77%) | 2,88 (192%) | 14,4 (960%) | **0,38 (38%)** | **0,72 (48%)** | **1,44 (96%)** |
| Visdief | 0,38 (38%) | 1,44 (96%) | 7,2 (480%) | 0,19 (19%) | 0,36 (24%) | 0,72 (48%) |
| Hoogvlieger op 1,01× | 1,15 (115%) | 4,32 (288%) | 21,6 (1.440%) | 0,58 (58%) | 1,08 (72%) | 2,16 (144%) |
| Mijnenveld 1 bom, 1 vakje | 0,44 (44%) | 1,64 (109%) | 8,2 (547%) | 0,22 (22%) | 0,41 (27%) | 0,82 (55%) |
| Krasloten | 1,92 (192%) | 7,2 (480%) | 36 (2.400%) | 0,48 (48%) | 0,90 (60%) | 1,80 (120%) |
| Roulette | 1,08 (108%) | 4,05 (270%) | 20,3 (1.350%) | 0,54 (54%) | 1,01 (68%) | 2,03 (135%) |
| Baccarat bank | 0,38 (38%) | 1,43 (95%) | 7,2 (477%) | 0,38 (38%) | 0,72 (48%) | 1,43 (95%) |
| Blackjack | 0,10 (10%) | 1,13 (76%, 3 vakken) | 5,7 (378%) | 0,10 (10%) | 0,19 (13%) | 0,38 (25%) |
| Videopoker | 0,09 (9%) | 0,33 (22%) | 1,7 (110%) | 0,09 (9%) | 0,17 (11%) | 0,33 (22%) |

Schommeling per uur (σ) in B: slots 2,3 U (gratis) tot 7,6 U (HR+Zwart), roulette op één nummer 4,1 tot 13,9 U. In A tot
138 U per uur. **Regel voor B**: verwacht verlies per uur bij maximale inzet ≤ 0,75 × eigen uurinkomen met Basiskaart en
≤ 1,5 × met de hoogste kaart. Het casino is dan een put die je voelt, maar geen avond haalt iemand uit het spel.

### 3.2 Per dag winnen en verliezen tegenover het daginkomen

| | A gratis | A HR+Zwart | **B gratis** | **B HR+Zwart** |
|---|---|---|---|---|
| Dagwinstplafond | 150 U = 9 dagen | 450 U = 18 dagen | **16,7 U = 1 dag** | **25 U = 1 dag** |
| Grootste uitbetaling één ronde | 50 U | 750 U | 25 U | 75 U |
| Uiterste dag (plafond + laatste ronde) | 12 dagen | 48 dagen | 2,5 dagen | 4 dagen |
| 2 uur Suikerbaron op max: gemiddeld | −2,0 U | −27,9 U | **−1,0 U** | **−2,6 U** |
| idem: 5% slechtste / mediaan / 5% beste | −10 / −3,3 / +8,9 | −153 / −51 / +129 | **−5,2 / −1,6 / +4,4** | **−15 / −4,8 / +13** |
| idem: kans op meer dan één daginkomen winst | 3,1% | 20% | **1,0%** | **3,7%** |

(Dagsimulatie: 6.000 dagen van 4.800 spins, getrokken uit 300.000 echte Suikerbaron-rondes.) In B is de verwachting per dag
altijd negatief en is de beste 5% van de dagen hooguit een kwart daginkomen: **nooit een snellere weg dan klussen.** Omdat
energie het klussen begrenst, vergelijk ik per dag en niet per uur: het casino is wat je doet als je tank leeg is.
Vermogen loopt tot ±€316 mln (01 §12) = 3.600 × U(19): het casino raakt het vermogen van rijke spelers bewust niet. Dat doet
de vermogensbelasting. Een casino dat met vermogen meeschaalt, wordt de loterij waar 1kx voor waarschuwt.

### 3.3 Inzetpatronen en goedkoopste witwasroute

| Patroon | Verlies per € omzet | σ per € | Wat het in A oplevert | In B |
|---|---|---|---|---|
| Roulette rood + zwart | 2,70% | 0,162 | goedkope omzet voor "25% van je inzet" | niets: geen regel telt inzet |
| Baccarat speler + bank | 1,15% | 0,0125 | bijna risicoloze omzet | niets |
| Hoogvlieger 1,01× / Mijnenveld 1 vakje | 3,0% | 0,20 | idem, met 96% kans raak | niets |
| Blackjack basisstrategie | 0,42% | 1,15 | goedkoopste omzet | niets |

| Witwasroute via het casino | Kosten per €1 wit |
|---|---|
| 01 §10 route 3 (10% heffing op zwarte fiches, winst wit) | **10%**, of 10% zonder één ronde te spelen: breekt I2 |
| Bespreking 01 (12% heffing, één ronde Hoogvlieger 1,01×) | 15% |
| 07 §5.5 Fiches wisselen, 25% van de inzet, via blackjack / videopoker / baccarat afgedekt | 13,7% / 13,8% / 16,6% |
| idem met 50% kaartgeld | **12,8%** (blackjack) |
| **B: kleur volgt het geld, geen kassa** | geen omzetting mogelijk |
| **B: Fiches wisselen, 12% + plafond 20 × verwacht verlies van vandaag** | **17%, in elk spel en met elk patroon** |

Van speler naar speler kan in B niets: alle spellen zijn tegen de bank, prijzen komen van de server. Een tweede account dat
op rang 2 elke dag rad en uitdagingen doet, levert ±€200 per dag op: niets waard voor een hoofdaccount op rang 10 of hoger.

### 3.4 Alles gestapeld (rad, uitdagingen, toernooi, kaartgeld)

Rad: verwachte waarde 0,174 U per draai (nagerekend). Kraslot 0,02 U is 0,019 U waard. Toernooi in B volgens 06 §3.9 (pot
±34 U per week plus krasloten, iedereen 100 vaste rondes). Per dag in U, en als deel van het eigen daginkomen:

| Speler | Rad | Uitdagingen | Toernooi | Totaal | % daginkomen |
|---|---|---|---|---|---|
| A gratis, zwaarste speler, 20 deelnemers | 0,18 | 0,15 | 1,14 | 1,48 | 8,9% |
| A HR, zwaarste speler, 20 deelnemers | 0,53 | 0,15 | 1,14 | 1,82 | 7,3% |
| **B gratis, 20 deelnemers** | 0,17 | 0,06 | 0,24 | **0,48** | **2,8%** |
| **B HR, 20 / 200 deelnemers** | 0,26 | 0,06 | 0,24 / 0,03 | **0,56 / 0,34** | **2,2% / 1,4%** |

Kosten om de uitdagingen te halen op minimuminzet: ±0,001 U. Kaartgeld in A haalt niets binnen (het is ≤ 50% van een verlies),
maar tilt blackjack en videopoker boven I3. Conclusie B: alles gratis samen is ±20 minuten klussen per dag, ruim onder de 15%
die 06-retentie als grens voor beloningen stelt.

## 4. Aanbevelingen (definitief voor B)

### 4.1 Formules (`shared/casino/casino-data.js`, `U` uit `shared/economie/uTabel.js`)

```
K           = kaartK × lidK                lidK: gratis 1 · VIP 1,25 · High roller 1,5 (= energie en daginkomen)
maxUit      = 25 · U(r) · K                                    per ronde
maxInzet    = min( g(spel) · U(r) · K , maxUit / maxMult(spel, keuze) )   naar beneden op de ladder 1-2-2,5-5
minInzet    = max( €1 , 0,0005 · U(r) )
dagWinst    = I(r) · lidK      netto (uit − inzet, beide kleuren) sinds 05:00; daarboven geen nieuwe ronde, lopende ronde nooit afgekapt
dagVerlies  = 2 · I(r) · lidK  hard; eigen grens standaard 0,5 · I(r), ruimer na 24 uur
```
Hoogvlieger en Mijnenveld: `maxMult(spel, keuze)` is de hoogste stap die met deze inzet nog onder `maxUit` blijft; de server
stapt daar automatisch uit (RTP blijft exact, want P(c ≥ x) = 0,97 / x voor elke x).

| Spel | g (U per ronde) | maxMult | Bindend (gratis, Basis) |
|---|---|---|---|
| Suikerbaron, Gouden Draak | 0,005 | 5.000 | 0,005 U |
| Visdief | 0,005 | 10.000 | 0,0025 U (door maxUit) |
| Hoogvlieger, Mijnenveld | 0,01 | auto-uitstappen | 0,01 U |
| Krasloten | 0,005 | 1.000 | 0,005 U |
| Roulette (totaal per draai) | 0,025 | 36 | 0,025 U |
| Blackjack (per vak), baccarat speler/bank | 0,05 | 2,5 / 2 | 0,05 U |
| Videopoker | 0,02 | 800 | 0,02 U |
| Bijzetten, Gelijk bij baccarat | 0,005 | 101 / 10 | 0,005 U |

**Kaart** (06 §3.7): kaartK Basis, Brons, Zilver 1 · Goud 1,5 · Platina en Zwart 2. kaartK telt niet in het dagplafond.

### 4.2 Limieten per lidmaatschap

| | Gratis | VIP | High roller |
|---|---|---|---|
| lidK op inzet en uitbetaling per ronde | 1 | 1,25 | 1,5 |
| Dagwinstplafond | 1 × I(r) | 1,25 × I(r) | 1,5 × I(r) |
| Hard dagverliesplafond | 2 × I(r) | 2,5 × I(r) | 3 × I(r) |
| Rad | 1 draai, prijs × 1 | 1 draai, prijs × 1,25 | 1 draai, prijs × 1,5 |
| Fiches wisselen, plafond per dag (§4.4) | 0,5 × I(r) | 0,625 × I(r) | 0,75 × I(r) |
| Tempo, automatisch draaien, achterzaal | 1×, 2×; 25 rondes | + 3×; 25 | + 3×, privésalon; 25 |
| Kans, RTP, punten, uitdagingen, toernooi | gelijk | gelijk | gelijk |

### 4.3 Limieten per rang in euro's (gratis, Basiskaart; VIP × 1,25, HR × 1,5, Goud × 1,5, Platina/Zwart × 2)

| Rang | U | I | Min | Slot | Hoogvl./Mijnenv. | Kras | Roulette | BJ/Bacc. | VP | Max uit | Dagwinst | Rad gem. |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2 | 1.014 | 16.900 | 1 | 5 | 10 | 5 | 25 | 51 | 20 | 25.350 | 16.900 | 177 |
| 4 | 1.714 | 28.561 | 1 | 9 | 17 | 9 | 43 | 86 | 34 | 42.842 | 28.561 | 299 |
| 6 | 2.896 | 48.268 | 1 | 14 | 29 | 14 | 72 | 145 | 58 | 72.402 | 48.268 | 504 |
| 8 | 4.894 | 81.573 | 2 | 24 | 49 | 24 | 122 | 245 | 98 | 122.360 | 81.573 | 853 |
| 10 | 8.272 | 137.858 | 4 | 41 | 83 | 41 | 207 | 414 | 165 | 206.788 | 137.858 | 1.441 |
| 12 | 13.979 | 232.981 | 7 | 70 | 140 | 70 | 349 | 699 | 280 | 349.471 | 232.981 | 2.435 |
| 14 | 23.624 | 393.738 | 12 | 118 | 236 | 118 | 591 | 1.181 | 472 | 590.606 | 393.738 | 4.115 |
| 16 | 39.925 | 665.417 | 20 | 200 | 399 | 200 | 998 | 1.996 | 798 | 998.125 | 665.417 | 6.955 |
| 18 | 67.473 | 1.124.554 | 34 | 337 | 675 | 337 | 1.687 | 3.374 | 1.349 | 1.686.831 | 1.124.554 | 11.754 |
| 19 | 87.715 | 1.461.920 | 44 | 439 | 877 | 439 | 2.193 | 4.386 | 1.754 | 2.192.880 | 1.461.920 | 15.280 |

Bedragen naar beneden op de ladder (bijv. slot rang 10: €40). Een slot loopt dus van €1 tot €5 op rang 2 en van €44 tot
€439 op rang 19 (gratis, Basis).

### 4.4 Kleur, witwassen en bonussen

- **De kleur volgt het geld**, per ronde vastgelegd bij de start: `inzet_wit`, `inzet_zwart`; `uit_wit = floor(uit × inzet_wit /
  inzet)`, `uit_zwart = uit − uit_wit`. Verdubbelen, splitsen en bijzetten in dezelfde verhouding; lukt dat niet met je saldo,
  dan is de knop grijs ("Niet genoeg zwart om in dezelfde verhouding te verdubbelen"). Terugstorten (push, opgeven, afronden
  na 24 uur, fout) in dezelfde kleuren.
- **Fiches wisselen** (witwasroute 3 in 01 §10, vervangt de 10%-heffing): bij de kassa zwart naar wit met **12% kosten**,
  30 minuten × L wachten, hooguit **min(20 × verwacht verlies vandaag, 0,5 × I(r) × lidK)** per dag. Geboekt via de witwastabel,
  niet als casinoronde. Echte prijs 12% + 1/20 = **17%**, in elk spel en met elk patroon; zaak 12-15% blijft goedkoper.
  Vol plafond vraagt ±0,42 U verwacht verlies (gratis), bijv. ±2.000 handen blackjack op maximale inzet.
- **Rekening `fiches` weg** uit `tegoed`, `grootboek.munt` en `casino_ronde.munt`. Toernooifiches staan in `casino_week`.
- **Alles wat omzet meet, meet verwacht verlies** (`inzet × huisvoordeel(spel, inzetsoort)`): kaartpunten, kassaplafond,
  statistiek. Niets meet inzet. Dan is afdekken waardeloos en hoeven we het niet te verbieden.
- **Kaartgeld schrappen** (eens met 06). Wil de eigenaar het houden: `kaartdeel(spel) = min(0,5; (0,996 − RTP) / huisvoordeel)`,
  dus blackjack 4,8%, videopoker 13%, de rest 50%, en in de controle `RTP + kaartdeel × huisvoordeel ≤ 0,996`.
- **Rad**: één draai per dag voor iedereen, prijs × lidK, geen reeks. **Uitdagingen**: 3 × kraslot 0,02 U, geen prijs voor alle drie.
  **Toernooi** volgens 06 §3.9; prijzen alleen voor rang ≥ 4 en accounts van ≥ 7 dagen. Alle drie wit, als bron in het grootboek.
- **Hoogvlieger**: een claim telt alleen als de server hem ontvangt vóór `t_start + ln(c) / 0,12`; daarna altijd verloren.
- **Eén actieve ronde per account** voor eenklapsspellen, rem per account over alle spellen (≥ 0,8 s, 600 per 10 min). Een open
  keuzeronde (blackjack, videopoker, Mijnenveld) mag blijven staan terwijl je wisselt, maar telt mee als actief.
- **Punten en verwacht verlies** pas bij afrekenen, naar wat echt op het spel stond (Mijnenveld zonder vakje: 0).

### 4.5 Grootboek op de server

```
casino_ronde  + inzet_wit, inzet_zwart, uit_wit, uit_zwart (BIGINT, centen), saldo_wit_na, saldo_zwart_na,
                soort ENUM('gewoon','gratis','toernooi'); CHECK (inzet_wit + inzet_zwart = inzet), inzet = 0 alleen bij gratis/toernooi
casino_speler_dag (account_id, dag, ingezet_wit, ingezet_zwart, uit_wit, uit_zwart, verwacht_verlies, punten, rondes,
                gratis_uit, kassa_gewisseld)  PK(account_id, dag)   -- dag = 05:00 Amsterdam; in dezelfde transactie bijgewerkt
grootboek     soorten casino_rad, casino_uitdaging, casino_toernooi, witwas_casino (bronnen en witwas), nooit per ronde
```
- Afstemming (nachttaak én test): per account en kleur `tegoed = Σ grootboek + Σ casino_ronde(uit − inzet)`, tot op de cent.
- `grootboek_dag` krijgt per kleur `casino_in` en `casino_uit`, zodat "Geldstromen" (01 §14.3) het casino als put toont.
- Het verdienplafond per tijd (koers 2.5) rekent casinowinst apart: hooguit `dagWinst + maxUit` per dag.
- **Centen**: het hele grootboek in centen (BIGINT haalt ±€9 · 10¹⁶). Anders kost afronding bij lage inzet procenten RTP.

## 5. Wat eruit kan en wat moet blijven

**Eruit**: dagplafond van 150 U, kaartK tot 5, lidK ×3 en ×4, kaartgeld, rekening `fiches`, de 10%-route, "25% van je inzet",
rad 2 en 3 keer, reeks van 7 dagen, toernooi op vermenigvuldigers, tempo per spel, dagwissel om middernacht.
**Blijven**: vaste RTP voor iedereen, maxInzet via maxUit / maxMult, kleur volgt het geld met `floor` op wit, punten in
verwacht verlies, U(r) als enige maat, uitslag en geld op de server.

## 6. Tests

1. `casino-data` bij opstarten: elke inzetsoort 0,94 ≤ RTP en RTP + kaartdeel × huisvoordeel ≤ 0,996; `maxInzet × maxMult ≤ maxUit`.
2. Limietentest: voor elk spel, lidmaatschap en kaart met de rondes-per-uur van §3.1: verlies per uur ≤ 0,75 × uurinkomen
   (Basis) en ≤ 1,5 × (hoogste kaart). Faalt als iemand g of een tempo verandert zonder dit na te rekenen.
3. Kleurtest: 10⁶ rondes per spel met willekeurige wit/zwart-mengsels, verdubbelen en splitsen: Σ uit_wit / Σ inzet_wit ≤ RTP +
   3 se; geen enkele ronde met uit_wit > uit × inzet_wit / inzet.
4. Witwastest (bot "witwasser" van 01-spel/10): met alle patronen van §3.3 is `Δwit ≤ 0,88 × −Δzwart`; via de kassa ≥ 17%.
5. Dagplafonds: start geweigerd met `dagwinst_vol` / `dagverlies_vol` als het netto sinds 05:00 erover zit; een lopende ronde
   wordt uitbetaald; om 05:00 weer open.
6. Hoogvlieger: claim na `t_knal` verliest, ook met x ≤ c; claim vóór de knal met x ≤ m(t + 0,3 s) en x ≤ c wint.
7. Grootboek: na 200.000 API-rondes per spel klopt de afstemming per kleur tot op de cent; `casino_speler_dag` = som van de rondes.
8. Bonusbudget: rad + uitdagingen + toernooi per dag ≤ 3% van het daginkomen per lidmaatschap bij 20 deelnemers.
9. Twee spellen tegelijk: tweede `start` geeft 409 `ronde_actief`; de rem telt over alle spellen.
10. Mijnenveld na 24 uur zonder vakje: inzet terug in dezelfde kleuren, 0 punten, 0 verwacht verlies.
11. `balans-sim --streng` met de bots Gokker en Casino-misbruiker (01-spel/10): I2 en I3 houden, casino is netto een put.

## 7. Vijf beslispunten

1. **Plafonds in daginkomen** (dagwinst 1 × I × lidK, max uit 25 U × K, lidK 1 / 1,25 / 1,5). *Advies: ja.* Risico zonder: met
   07 wint HR tot 18 dagen inkomen per dag en 48 dagen in één draai; het casino wordt de snelste weg naar de ranglijst.
2. **Kaartgeld schrappen** (of per spel begrenzen met de formule van §4.4). *Advies: schrappen.* Risico zonder: blackjack 99,79%
   en videopoker 99,77% breken de vaste regel, en geld terug op verlies is precies wat de UKGC afraadt (06).
3. **Eén witwasmodel**: kleur volgt het geld, Fiches wisselen 12% met plafond 20 × verwacht verlies (17%), rekening `fiches` weg.
   *Advies: ja; 01 §10 en het schema aanpassen.* Risico zonder: vier modellen, waarvan één op 10% zonder spelen.
4. **Grootboek in centen met kleur per ronde** en de tabel `casino_speler_dag`. *Advies: ja, besluit samen met techniek.*
   Risico zonder: afronding kost tot procenten RTP op lage rang, gemengde rondes zijn niet af te stemmen en I1 is niet te testen.
5. **Rad en tempo gelijk voor iedereen**: één draai met prijs × lidK, één actieve ronde per account. *Advies: ja.* Risico zonder:
   leden krijgen drie keer het gratis geld bij anderhalf keer het inkomen, en twee spellen tegelijk verdubbelt put en volume.

Buiten mijn vak, wel gezien: route 4 crypto in 01 §10 kost 8% + 1% = 9% en zit ook onder de 12%.
