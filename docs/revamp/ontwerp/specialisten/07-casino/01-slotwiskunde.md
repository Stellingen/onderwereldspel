# 07 · Casino, specialist slotwiskunde

Over: Suikerbaron, Visdief en Gouden Draak in `07-casino.md` §2.1-2.3, §5.1, §5.3, §9 en de motoren `public/js/{zoet,vis,draak}.js`.
Spelgeld, geen echte inzet: de normen hieronder gebruiken we als vakmaatstaf, niet omdat ze voor ons gelden.
Eigen rekenwerk (licht, samen ±3 minuten): scratchmap `/tmp/claude-0/-home-claude/d46faa7c-a7d0-52d2-adad-6f3dcc84633d/scratchpad/slot/`
(`exact.js`, `check.js`, `zoet.js`, `vol.js`). De formules staan hieronder, zodat de bouwer ze kan overnemen.

## 1. Beste praktijk

1. **De RTP is een som, geen meting.** Een slot is een tabel met kansen × uitbetalingen. De klassieke "PAR sheet" telt alle
   combinaties. Simulatie is nodig waar het aantal toestanden te groot wordt (tumbles), en dan als controle met een
   bekende foutmarge, niet als bron. Bron: *Slot Math Models 101: PAR Sheets, Hit Frequency & Paytable Design*
   (https://mmccaa-site.pages.dev/blog/slot-math-model-par-sheet-en).
2. **Labs controleren met een eigen, onafhankelijke simulatie** tegen het rekenblad, met miljarden spins. Wij hebben die
   rekenkracht niet, dus moeten we zoveel mogelijk exact rekenen. Bronnen: GLI, *How casino games are tested*
   (https://gaminglabs.com/blog/how-casino-games-are-tested/). GLI-11 v2.0 vraagt "percentage calculation sheets" en een
   kansberekening die ook de kans op de bonus en op de hoogste prijs bevat
   (https://gaminglabs.com/wp-content/uploads/2018/09/GLI-11-v2-0-Standard-FINAL.pdf).
3. **Volatiliteit is de standaardafwijking per spin (σ).** De volatiliteitsindex is 1,96·σ (95%-interval). Daarmee reken je
   uit hoeveel spins nodig zijn voordat de gemeten RTP dicht bij de theorie komt. Bron: Pennsylvania Gaming Control Board,
   *Technical Standards §461b.1* (https://pgcb.pa.gov/files/technical_standards/Technical_Standards_Section_461b1.pdf).
4. **Live controle met een band die van σ afhangt**, apart voor basisspel, bonus en jackpot. Voorbeeld van de toezichthouder:
   σ = 5,6 geeft na 400.000 spins ±1,75%-punt. Bron: UK Gambling Commission, *Live return to player performance monitoring*
   (https://gamblingcommission.gov.uk/licensees-and-businesses/guide/live-return-to-player-performance-monitoring-of-games-of-chance).
5. **Toon RTP, maximale winst en de kans op winnen** in de spelregels. Bron: UKGC RTS 3
   (https://www.gamblingcommission.gov.uk/standards/remote-gambling-and-software-technical-standards/rts-3-rules-game-descriptions-and-the-likelihood-of-winning).
6. **Wald**: bij een willekeurig aantal gelijke, onafhankelijke spins is E[totaal] = E[aantal] × E[spin], ook als een spin
   zelf extra spins geeft (stoptijd). Daarmee is een bonus met nieuwe spins exact uit te rekenen. Bron: *Wald's equation*
   (https://en.wikipedia.org/wiki/Wald%27s_equation).
7. **Variantie verkleinen**: vervang een toevalsgetal door zijn verwachting waar dat kan (Rao-Blackwell), en gebruik een
   controlevariabele met bekend gemiddelde. Bron: J. Goodman, *Variance reduction* (NYU, Monte Carlo-college)
   (https://www.math.nyu.edu/~goodman/teaching/MonteCarlo2005/notes/VarianceReduction.pdf).
8. **Een vermenigvuldiger schaalt het gemiddelde lineair en de variantie kwadratisch**; vrije spins = winst per spin ×
   aantal spins. Bron: *Slot Bonus Mechanics Explained* (https://mmccaa-site.pages.dev/blog/slot-bonus-mechanics-explained-en).
   Let op: diezelfde pagina noemt bonus kopen bij bekende slots 104-107%. Dat spreekt hun eigen RTP-cijfers tegen. Niet
   overnemen; onze regel "kopen nooit beter dan draaien" blijft.

## 2. Toets: wat ik vond

### 2.1 De getallen (alle lidmaatschapsfactoren op 1, factoren uit `params.js`)

| | Suikerbaron | Visdief | Gouden Draak |
|---|---|---|---|
| RTP, mijn methode | **96,21% ± 0,19** (2 runs: 96,30 en 96,11) | **95,99%** exact (96,03 zonder grens, grens −0,04) | **95,96%** exact |
| Ontwerp §9 (simulatie) | 96,33 ± 0,36 | 95,72 ± 0,44 | 96,09 ± 0,32 |
| Basisspel / bonus | 67,0 + lolly's 1,2 / 28,0 | 64,88 / 31,15 | 59,57 / gratis spins 20,78 + munten 15,60 |
| Bonus 1 op | 333 (eerste val alleen: 652) | 198,8 (exact) | gratis spins 244,1, munten 257,4 (exact) |
| Gemiddelde bonus | 94× (11,17 spins, kauwgombal gem. ×5,64) | 10/12/15 spins: 61,07× / 80,02× / 113,64× | 50,74× (10,04 spins) / 40,17× |
| Bonus kopen | 102×: **95,6% ± 0,23** | 67×: **95,9%** exact | 53×: **95,74%**; munten 42×: **94,94%** exact |
| Raak / ≥ 1× terug | 38,9% / 23,2% | 25,4% / 18,5% | 27,6% / 16,0% |
| σ per spin (sim) | ±8,4 | ±11 | ±10, waarvan ±7 alleen door de Mega |
| Bonus mediaan / p90 / p99 | 72× / 208× / 475× | 37× / 132× / 448× | 38× / 80× / 151× |
| Max win, kans | 5.000×, ±1 op 3 à 6 mln. spins | 10.000×, ±1 op 1,6 mln. | Mega 5.000×, **1 op ±495.000 spins** |

Controle van mijn exacte model tegen de echte motoren (`check.js`): basisspel, losse gratis spin, gratis-spinsbonus,
muntenbonus en kans op een vol bord vallen allemaal binnen 2 standaardfouten. Het model klopt.

### 2.2 Goed

- De drie motoren zijn pure functies met een zaaibare toevalsbron: precies wat een servermotor nodig heeft.
- §9 bouwt de RTP al op uit delen (basis + kans × bonus); dat scheelt veel variantie. De conclusie dat alle drie rond 96%
  zitten klopt, binnen de genoemde marges.
- Kopen is nergens beter dan draaien, en het besluit om lidmaatschap uit de kansen te halen is goed. Visdief 66× → 67× was nodig.
- De grens van §5.3 (`maxInzet ≤ maxUitbetaling / maxMult`) zorgt ervoor dat de economiegrens nooit een winst afkapt.

### 2.3 Fout of zwak

1. **De tabellen in §2.1-2.3 zijn afgerond op 0,01×, maar de RTP is uitgerekend zonder afronding.** Als de server de tabel
   betaalt, wordt Visdief 96,01% (+0,0) en Gouden Draak 96,04% (+0,08). Kleine verschillen, maar het is wel een tweede
   waarheid naast `PAYK × k`. Er mag maar één bron zijn.
2. **Visdief en Draak zijn exact uit te rekenen** (zie §3). Simuleren is daar alleen nog nodig als controle. Het verschil van
   0,6% tussen runs is bij die twee dus volledig te vermijden.
3. **Suikerbaron ligt ±0,2 boven het doel** (96,21 ± 0,19). De grootste onzekerheid zit in de bonuskans: de helft van de
   bonussen komt van lolly's die tijdens het tumbelen vallen, en die kans is alleen te simuleren.
4. **Volatiliteit klopt niet met de labels.** De lobby belooft 2 / 3 / 2. Gemeten σ: 8,4 / 11 / 10. Gouden Draak is
   vooral volatiel door één gebeurtenis: het volle bord (5.000×, 1 op ±495.000 spins) levert 1,0% van de RTP en ±50 van de
   variantie van ±100. Haal je de Mega weg, dan is Draak σ ±5. De drie slots voelen nu te veel hetzelfde.
5. **Muntenbonus kopen geeft 94,94%**, 1 punt onder draaien. Dat mag binnen de regels, maar §2.3 zegt 95,35% (simulatiefout).
6. **`playRound` in `zoet.js` kapt basis + bonus samen af**, terwijl de simulatie ze apart afkapt. Het verschil is klein,
   maar de regel moet één keer en eenduidig in de motor staan: "de ronde stopt op het moment dat het totaal de max win raakt".
7. **Visdief kiest bij kopen de rollen met `sort(()=>rng()-.5)`** (`vis.js:47`). Dat is geen eerlijke schudding, en de
   uitkomst hangt af van het sorteeralgoritme van de JavaScript-motor. Zelfde zaad kan dan op server en browser een ander
   bord geven. Vervangen door Fisher-Yates.
8. **Kommagetallen voor gewichten en kansen** (13,5; 0,083; `r<=0` op een float). Bij een afrondingsrestje valt een trekking
   door naar de volgende soort (in `zoet.js:pick` naar de lolly). De kans is minuscuul, maar voor een vastgelegde,
   herhaalbare servermotor wil je hele getallen.
9. **Afronding van de uitbetaling**: `Math.floor(round.total*bet*100)/100` (`pages/zoetebuit.js:233`, ook visdief en draak)
   rekent met kommagetallen. `0,29 × 100` wordt 28,999… en dan 28 cent. En elke afronding naar beneden kost bij een kleine
   inzet RTP: ±raak × 0,5 cent / inzet, bij €1 inzet ±0,2%-punt.
10. **`luckBonus` (`pages/look.js:240`) betaalt bij slots een percentage extra uit** (gelukskleding of dobbelsteen). Dat is
    betere kans via een item en zet de RTP boven de tabel. Hij staat niet in het ontwerp.
11. **De controle in `alles.js` is te ruim**: ±0,6 of 3 se rond 96%, en voor kopen een marge van 1%-punt. Met exacte
    rekenwijze kan dat ±0,05.
12. `slots.js` neemt voor de foutmarge bij Visdief kopen alleen de 10-spinsbonus mee, en Draak-munten worden 10× herhaald
    per trigger zonder dat de onderlinge samenhang in de foutmarge zit. De ±-getallen in §9 zijn dus schattingen.

## 3. Aanbevelingen

### 3.1 Eén bron: hele getallen in `casino-data.js`

- Gewichten als hele getallen (Suikerbaron ×10: 230, 210, 190, 160, 135, 110, 85, 65, 45, lolly 21, in de bonus 24;
  kansen als gewicht van 1.000: boei 83, gong 160, munt 115).
- Uitbetalingen als **hele honderdsten van de totale inzet** (`h`). Geen `PAYK`, `k`, `FS_K` meer in de motor: de bouwer zet
  één keer `h = round(100 × pay × PAYK × k / lijnen)` in de tabel, rekent daarna de RTP exact uit en stelt bij met één of twee
  getallen in de tabel tot de RTP tussen 95,95 en 96,05 ligt.
- Toeval: `rng.int(totaalGewicht)` uit de HMAC-stroom (geen float), schudden met Fisher-Yates.
- Uitbetaling in centen: `uit = inzetCenten × somH / 100`. Eis voor de inzetladder: kleinste slotinzet €10 (1.000 cent),
  dan is `inzetCenten` altijd een veelvoud van 100 en is de uitbetaling **altijd een heel aantal centen**: geen afronding,
  geen RTP-verlies. Kan dat niet, dan één keer per ronde naar beneden afronden en het verlies in de RTP-tabel noemen.
- `luckBonus` en elke andere opslag op casinowinst eruit.

### 3.2 Exacte RTP: methode per slot

**Visdief (exact).** Basisspel: elk vakje is onafhankelijk (boei p/4, anders symbool w/W). Alle 20 lijnen hebben dezelfde
verdeling, dus `E[basis] = 20 × E[één lijn]`, met per symbool `c = (1−p/4)·w/W` en
`E[lijn] = Σ_s Σ_{n=3..5} c^n·(n<5 ? 1−c : 1)·h[s][n]`. Bonuskans: binomiaal(5, p). De bonus is een Markov-keten op
(ronde, spins over, gevangen ≤ 12). Per spin, met wildkans `a` en viskans `b` per vakje:
`E[spin] = ×ronde · ( E[lijnen | a] + 20·19·a·b·E[vis | ronde] )`, overgang via aantal Visdieven ~ binomiaal(20, a). E[lijnen]
met wilds: per lijn alle 10⁵ combinaties optellen (0,1 s). Rekentijd totaal < 1 s.

**Gouden Draak (exact).** Basis: zelfde lijnaanpak met per rol de kans op gong/munt (stopt de lijn) en parel. Gratis spins:
spins zijn onafhankelijk, dus Wald: `E = 10/(1−3r) × E[spin]`, met `r = P(reuzengong)·0,2·0,2`. Muntenbonus: Markov-keten
op (aantal munten, spins over); per spin de vakjes één voor één met `pk[n]`. Waarde en vullen zijn onafhankelijk, dus
`E[munten | start n] = Σ_N P(eind N)·(N<15 ? N·E[munt] : Mega)`. Startverdeling van het aantal munten: convolutie per rol.

**Suikerbaron (vaste foutmarge).** Tumbles zijn niet exact te tellen. Wel:
1. *Stratificeren* op het aantal lolly's in de eerste val (binomiaal(30, 21/1251), exact) en per laag apart simuleren.
2. *Rao-Blackwell* in de bonus: vervang de kauwgomballen door hun verwachting (`nb × 5,64`); de ballen ×250 tot ×1.000 zijn de
   grootste bron van ruis.
3. *Wald* voor het aantal gratis spins (`10/(1−5ρ)`, ρ = 2,1%).
4. *Controlevariabele*: de winst van de eerste val (exact via binomiaal per snoepje) tegen de winst met tumbles.
5. *Afkap* apart: `E[min(T, 5.000)] = E[T] − E[(T−5.000)+]`; gemeten 0,06-0,08× per bonus (−0,02%-punt RTP).
Met 1+2+3 haal ik in 35 s een standaardfout van 0,27%. Voor ±0,05 (2 se ±0,1) is ±15-20 minuten op één kern nodig, met
meer spins in de lagen 1-3 (daar zit de ruis). Dat hoort in de lanceringsrun, niet in `npm test`.
Wil je ook Suikerbaron exact: laat alleen de lolly's van de eerste val tellen voor de bonus (zet het lolly-gewicht dan op
±27 voor 1 op ±330). Dan zit alleen de tumble-winst nog in de simulatie, met een veel kleinere fout. Zie beslispunt 3.

### 3.3 Factoren en tabellen

| | Nu | Voorstel | Gevolg (exact of met mijn methode) |
|---|---|---|---|
| Visdief `basisK` | 1,0645 | **1,0646** (na afronden van de tabel opnieuw uitrekenen) | 96,00% |
| Visdief kopen | 67× | 67× houden | 95,9%, onder draaien |
| Draak Mega | 5.000× | **2.000×**, max win Draak 2.000× | RTP −0,61; σ van ±10 naar ±5,7 |
| Draak `basisK` | 1,0712 | **1,0828** (met Mega 2.000×) / 1,0719 (Mega 5.000×) | 96,00% |
| Draak munten kopen | 42× | **40×** (met Mega 2.000×) | 95,85% (bij 42× zou het 91,3% worden) |
| Draak gratis spins kopen | 53× | 53× | 95,74% |
| Suikerbaron `basisK` | 1,0146 | **1,0116** | ±96,0 (± 0,2 tot de lanceringsrun) |
| Suikerbaron kopen | 102× | 102× | ±95,6 |

Met Mega 2.000× krijg je een duidelijke trap in maximale winst: **Draak 2.000×, Suikerbaron 5.000×, Visdief 10.000×**.

### 3.4 Volatiliteit die je voelt

Label in de lobby uit σ, niet uit gevoel: **1** bij σ < 6, **2** bij 6-10, **3** boven 10. Doelen:

| | σ | Raak | Bonus | Max | Gevoel |
|---|---|---|---|---|---|
| Gouden Draak (1) | 5-6 | ±28% | samen 1 op ±125, smal (p90 ±80×) | 2.000× | vaak iets, jackpotladder zichtbaar |
| Suikerbaron (2) | 8-9 | ±39% | 1 op ±330, mediaan ±70× | 5.000× | veel kleine tumbles, kauwgombal kan uitschieten |
| Visdief (3) | 14-18 | ±25% | 1 op ±250, mediaan ±30×, p99 ±600× | 10.000× | lang stil, dan soms een reus |

Visdief zit nu op σ ±11, te dicht bij de andere twee. Richting: boei 8,3% → 7,7% (bonus 1 op ±250), visgewichten van
0,5×-2× iets omhoog en van 100× en hoger iets omhoog, `basisK` terugrekenen met de exacte keten. Omdat Visdief exact te
rekenen is, kost elke proef minder dan een seconde. σ zelf meet je met de simulatie in de lanceringsrun.
Toon in "Zo werkt het": RTP, raak, bonus 1 op X, max win en "max win 1 op ±X spins", allemaal gegenereerd uit `casino-data.js`.

### 3.5 Maximale winst

- In de motor één regel: zodra het rondetotaal de max win bereikt, stopt de ronde en betaalt precies de max win. Geldt voor
  basis + bonus samen, ook bij kopen (de inzet telt, niet de koopprijs).
- De RTP wordt **na** de grens uitgerekend: exact deel min `E[(T−C)+]` uit een gerichte simulatie (Visdief −0,04, Suikerbaron
  −0,02, Draak ≈ 0). Dat is eerlijk: de grens is een spelregel en staat in de regels; er wordt niets bijgeschoven.
- Niet doen: een winst stilletjes verlagen, of de kans op grote winst verkleinen naarmate je meer wint.

## 4. Tests voor `npm test` (samen < 10 s)

1. `slots-exact.test.js`: Visdief en Draak exact uit `casino-data.js`, min de vastgelegde afkap: 95,95% ≤ RTP ≤ 96,05%.
   Elke koopvorm: RTP ≥ 94% en ≤ RTP van draaien.
2. `slots-model.test.js`: motor tegen rekenmodel met vast zaad: 200.000 basisspins, 200.000 losse bonusspins, 50.000
   muntenbonussen; elk gemiddelde binnen 4 se van de exacte waarde (vangt een motor die afwijkt van de tabel).
3. `suikerbaron-snel.test.js`: exacte delen (verdeling lolly's eerste val tegen de motor, winst eerste val) en een korte
   gestratificeerde schatting binnen ±1%. De ±0,1-controle draait in `npm run casino:sim`.
4. `slots-vast.test.js`: vast zaad → vaste hash van 1.000 rondes per slot (zelfde uitkomst in Node en browser), geen
   `Math.random` en geen `sort(` met toeval in `shared/casino/spellen/`.
5. `slots-grens.test.js`: met een nep-toevalsbron een bord dat de max win haalt: ronde stopt, uitbetaling = max × inzet;
   in 100.000 rondes nooit meer dan de max.
6. `slots-geld.test.js`: alle `h` en gewichten zijn hele getallen; voor elke inzet uit de ladder is de uitbetaling een heel
   aantal centen; geen kommagetallen in de geldberekening.
7. `slots-gelijk.test.js`: zelfde zaad met en zonder lidmaatschap of kleding → zelfde uitkomst en zelfde uitbetaling.
8. `slots-tekst.test.js`: getallen in de lobby en "Zo werkt het" komen uit dezelfde berekening als test 1.

## 5. Wat eruit kan en wat moet blijven

**Eruit**: `tune()`, `PAYK`, `VIP_KT`, `SC_T`, `BUY_KT`, `wildT`, `JPT`, `MEGT`, `luckBonus` op casinowinst, kommagetallen
in geld en gewichten, `sort(()=>rng()-.5)`, de simulatie als bron van de RTP, de foutmarge ±0,6 in `alles.js`.
**Blijven**: de drie motoren als pure functies, de regels van elk spel (tumbles met kauwgombal, rondes ×2/×3/×10, reuzensymbool
en muntenbonus), bonus kopen met de regel "nooit beter dan draaien", de max win per ronde, de opbouw basis + kans × bonus.

## 6. Vijf beslispunten

1. **Exact rekenen voor Visdief en Draak, simulatie alleen als controle.** Advies: ja, `exact.js` naar `scripts/casino-sim/`.
   Risico als niet: RTP blijft ±0,3 tot 0,6 schuiven per run en elke tabelwijziging kost 40 minuten rekenen.
2. **Mega van Gouden Draak naar 2.000× (munten kopen 40×).** Advies: ja, dan heeft elk slot een eigen karakter en een
   eigen max win. Risico als niet: Draak heeft het label "middel" maar is net zo wild als Visdief, door één jackpot van 1 op ±495.000 spins.
3. **Suikerbaron: lolly's van tumbles laten meetellen (nu) of alleen de eerste val.** Advies: houden zoals het is (het is de
   spanning van het spel) en de gestratificeerde methode gebruiken met een lanceringsrun van ±20 minuten. Risico als niet:
   een RTP die ±0,2 naast het doel kan liggen zonder dat iemand het ziet.
4. **Tabel in hele honderdsten en kleinste slotinzet €10.** Advies: ja. Risico als niet: afrondingsfouten (28 in plaats van
   29 cent), tot 0,2%-punt RTP-verlies bij kleine inzetten, en twee waarheden (tabel en factor).
5. **Volatiliteitslabel uit σ (1/2/3 bij < 6 / 6-10 / > 10) en Visdief wilder maken (σ 14-18).** Advies: ja, met de kans op de
   max win in de spelregels. Risico als niet: drie slots die hetzelfde aanvoelen en een label dat niet klopt.
