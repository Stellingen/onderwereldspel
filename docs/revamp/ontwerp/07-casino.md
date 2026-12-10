# 07 · Casino: definitief ontwerp (versie 2)

Voor het klikspel en (als dezelfde module) de casinogebouwen in de Pixelstad. Onderbouwing: inventaris 03, de tien adviezen in
`specialisten/07-casino/` en de bespreking `bespreking/07-casino.md` (daar staan alle afwegingen; hier alleen de uitkomst).
Elke RTP in dit stuk is nagerekend met `docs/revamp/ontwerp/casino-sim/` (§9).

Het casino speelt alleen met spelgeld. Er wordt nergens om echt geld gespeeld; niets is te kopen, uit te betalen of over te
dragen. De server trekt het toeval, boekt inzet en uitbetaling, en houdt alles wat geheim is bij zich. Elk spel heeft een vaste
RTP tussen 94% en 99,6%, voor iedereen dezelfde. Lidmaatschap geeft alleen hogere inzetlimieten en uiterlijk.

## Wat er veranderd is ten opzichte van versie 1

| # | Onderwerp | v1 | v2 | Bron |
|---|---|---|---|---|
| 1 | Aanbod | tien spellen, Hold'em weg, baccarat in de achterzaal | elf spellen: Hold'em erbij, baccarat voor iedereen, geen achterzaal; negen spellen en het rad bij de lancering | B1, B3, A04, §8 bespreking |
| 2 | Lidmaatschap | limieten ×1 / ×1,5 / ×3, rad 1/2/3, automatisch 50/100/250, 3×, achterzaal, privésalon, geschiedenis | alleen inzetlimieten ×1 / ×1,25 / ×1,5 en uiterlijk; de rest gelijk | B1 |
| 3 | Kaart | kaartgeld tot 50%, limietfactor tot ×5 | geen kaartgeld, geen limietfactor; gemak en uiterlijk; punten max 30 per dag uit spelen | B2, A06 |
| 4 | Slots | gesimuleerd, kommagetallen, factor `PAYK × k` | Visdief en Draak exact, Suikerbaron gelaagd; tabellen in hele honderdsten; Draak Mega 2.000×, munten kopen 40×; Visdief zeldzamere bonus, grotere vissen, kopen 72×; Suikerbaron kopen 103× | A01, A09 |
| 5 | Geld | centen met afronding | inzet in hele euro's, uitbetaling in centen zonder afronding | B4, A01 |
| 6 | Hoogvlieger | uitstappen tot `m(t + 0,3 s)`, knal meteen gemeld | venster W van 150 tot 500 ms, knalbericht pas daarna; automatisch uitstappen altijd aan; rem 4 s | B5, A03 |
| 7 | Mijnenveld | 7 aantallen bommen, 2 decimalen naar beneden | 1 tot 24 bommen, exacte breuk, uitbetaling op de cent; rem 2 s | A03 |
| 8 | Roulette | standaard | la partage, tafel met raakvlakken ≥ 44 px, keuzeblad | A05 |
| 9 | Krasloten | overige bedragen willekeurig | hoge bedragen hooguit één keer; 1× heet "Inzet terug" | A05, B8 |
| 10 | Rad | ongelijke vakken, 1/2/3 draaien, reeks | 20 gelijke vakken plus bonusrad, één draai voor iedereen, stempelkaart | A05, B1 |
| 11 | Blackjack, videopoker | geen hulp; afronden met pas of alles vast | Spiekbriefje exact en standaard uit; afronden met de beste keuze | A02 |
| 12 | Limieten | max uit 50 U, dagwinst 150 U | max uit 25 U × lidK, dagwinst 1 × I × lidK, dagverlies 2 × I × lidK | B6, A10 |
| 13 | Protocol | eigen (`/start`, `vraagId`) | dat van techniek: `/ronde`, `ronde_id` + `stap`, `zicht`, volgend zaad | B4, A09 |
| 14 | Leeftijd | knop "Ik ben 18" | 18+ uit geboortemaand en -jaar op de server; casino voor altijd uit | B7, A07 |
| 15 | Vieren | regel in §7 | geen feest als de ronde ≤ inzet oplevert (bij kopen: de koopprijs); geen vertraagde laatste rol | B8, A08 |
| 16 | Tempo | 0,7 s per ronde | 1,0 s per ronde per account, één eenklapsronde tegelijk | A06, A10 |

---

## 1. Aanbod

| Groep | Spel | Lancering | Kort |
|---|---|---|---|
| Slots | **Suikerbaron** | ja | 6×5, overal betalen, tumbles, kauwgomballen in de bonus |
| | **Visdief** | ja | 5×4, 20 lijnen, vissen vangen in rondes tot ×10 |
| | **Gouden Draak** | ja | 5×3, 20 lijnen, reuzensymbool, muntenbonus met jackpots |
| Snel | **Hoogvlieger** | ja | crash: uitstappen voor de knal |
| | **Mijnenveld** | ja | 5×5, vakjes openen, uitbetalen wanneer je wilt |
| | **Krasloten** | ja | 9 vakjes, drie gelijke bedragen |
| Tafels | **Blackjack** | ja | 6 spellen, bijzetten Perfect Pairs en 21+3 |
| | **Roulette** | ja | Europees, la partage |
| | **Hold'em** | ja | ante, flop, meespelen of passen tegen de dealer |
| | **Videopoker** | eerste update | Jacks or Better 9/6 |
| | **Baccarat** | eerste update | Speler, Bank of Gelijk |
| Gratis | **Dagelijks rad** | ja | één draai per speldag |
| Later | Weektoernooi | eerste update | §3.4 |

Weg: Kluiskraker, Three Card Poker, Dubbel of niks (munt), de achterzaal, de privésalon, wapenkisten (horen niet in het casino;
ontwerp 01 §11 schrapt ze), wedden op straatraces (komt met de races in de stad, eigen ontwerp).

**Toegang**: vanaf rang 2 (Loopjongen) en vanaf 18 jaar (§7). Alle spellen voor iedereen.

---

## 2. Per spel

Vaste afspraken voor alle spellen:

- **Inzet** in hele euro's uit de ladder 1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, … (1, 2, 2,5, 5 × 10ⁿ, alleen hele
  euro's), tussen de minimum- en maximuminzet (§5.3). **Uitbetaling in centen**. Slots betalen in honderdsten van de inzet
  (`h`), dus een inzet van €e met uitbetaling h is precies e × h cent. Afronden gebeurt alleen bij Mijnenveld (§2.5).
- **RTP**, maximale winst en volatiliteit (1 laag, 2 middel, 3 hoog) staan in de lobby en in "Zo werkt het", gemaakt uit
  `casino-data.js`. Bij spellen met keuzes: "bij de beste keuze".
- **Tempo**: per account minimaal 1,0 s van start tot start, over alle spellen (Hoogvlieger 4 s, Mijnenveld 2 s). Slots en
  roulette 1×, 2× en 3×, tafels 1× en 2×, Hoogvlieger zonder snelheidsknop. Een tweede tik slaat de animatie over. Voor
  iedereen gelijk. `prefers-reduced-motion`: snelste stand zonder bewegende achtergrond.
- **Automatisch spelen**: alleen slots en Hoogvlieger, hooguit 25 rondes, voor iedereen gelijk. Altijd een stopgrens op saldo;
  stopt bij elke bonus en bij elke winst vanaf 20×. Geen "inzet verhogen na verlies".
- **Vieren** (B8): geen winstgeluid, -tekst of -beeld als de uitbetaling niet hoger is dan de inzet (bij een gekochte bonus: de
  koopprijs). Precies de inzet terug heet "Inzet terug". Geen gemaakte bijna-winst: de rij boven en onder het rolvenster bevat
  nooit een scatter, de laatste rol stopt in hetzelfde ritme als de andere, een kraskaart toont nooit twee keer een hoog bedrag.
- **Telefoon**: speelveld boven, bedieningsbalk van 72 px onderin binnen duimbereik, nooit scrollen tijdens een ronde, geen
  tikvlak kleiner dan 44 × 44 px.
- **Storing**: de uitslag staat op de server vóór de animatie; per spel in §4.5.

### 2.1 Suikerbaron (slot, volatiliteit 2)

- **Regels**: 6 kolommen × 5 rijen. 8 of meer dezelfde snoepjes waar dan ook betalen. Winnende snoepjes knallen weg, de rest
  valt, nieuwe vallen erin, zolang er winst valt. 4 of meer lolly's (geteld na de laatste tumble) = 10 gratis spins; lolly's
  betalen zelf 3× (4), 5× (5), 100× (6+). In de gratis spins vallen kauwgomballen; heeft een spin winst, dan gaat die winst
  keer de som van alle ballen op het scherm. 3 lolly's in een gratis spin = 5 spins erbij.
- **Uitbetaling** (× inzet; het getal × 100 is `h` in `casino-data.js`), voor 8-9 / 10-11 / 12-14 / 15+:

| Snoepje | Gewicht | Basisspel | Gratis spins |
|---|---|---|---|
| Drop | 230 | 0,46 / 1,09 / 2,73 / 7,28 | 0,66 / 1,57 / 3,93 / 10,48 |
| Zuurtje | 210 | 0,73 / 1,46 / 3,64 / 9,10 | 1,05 / 2,10 / 5,24 / 13,10 |
| Spekje | 190 | 0,90 / 1,82 / 5,46 / 14,57 | 1,31 / 2,62 / 7,86 / 20,97 |
| Gombeer | 160 | 1,46 / 2,73 / 7,28 / 18,21 | 2,10 / 3,93 / 10,48 / 26,21 |
| Zuurstok | 135 | 1,82 / 3,64 / 10,93 / 27,31 | 2,62 / 5,24 / 15,72 / 39,31 |
| Bonbon | 110 | 2,73 / 5,46 / 14,57 / 36,42 | 3,93 / 7,86 / 20,97 / 52,42 |
| Donut | 85 | 3,64 / 9,10 / 21,85 / 54,63 | 5,24 / 13,10 / 31,45 / 78,62 |
| Stroopwafel | 65 | 5,46 / 14,57 / 36,42 / 91,04 | 7,86 / 20,97 / 52,42 / 131,04 |
| Snoeppot | 45 | 14,57 / 36,42 / 91,04 / 218,51 | 20,97 / 52,42 / 131,04 / 314,50 |

  Lolly: gewicht 21 (gratis spins 24). Kauwgombal (alleen gratis spins, gewicht 100), waarde (gewicht): ×2 (30.000),
  ×3 (23.000), ×4 (17.000), ×5 (13.000), ×6 (9.000), ×8 (7.000), ×10 (5.500), ×12 (3.500), ×15 (2.500), ×20 (1.600), ×25 (1.000),
  ×50 (400), ×100 (160), ×250 (60), ×500 (25), ×1.000 (15); gemiddeld ×5,64.
- **Bonus kopen**: 103× de inzet, altijd minstens 4 lolly's. **Maximale winst** 5.000× per ronde (basis en bonus samen).
- **RTP 96,0%**, kopen 95,0% (gelaagde simulatie, §9). Bonus 1 op 332 spins, gemiddeld 94× in 11,2 spins. Meer dan je inzet
  terug: 23,2% van de spins. 1% van de bonussen geeft 459× of meer.
- **Tempo** op 1×: draai ±1,2 s plus ±0,45 s per tumble; bonus van 10 spins ±25 s (1×), ±9 s (3×).
- **Telefoon**: bord van 6×5 op één canvas, vakjes ±54 px op 360 px. Balk: inzet − / +, Draai, snelheid, Automatisch, "⋯" met
  Bonus kopen.

### 2.2 Visdief (slot, volatiliteit 3)

- **Regels**: 5 rollen × 4 rijen, 20 vaste lijnen, winst van links naar rechts (3, 4, 5). Boei = scatter, hooguit één per
  rol, kans 77 op 1.000 per rol; 3 / 4 / 5 boeien = 10 / 12 / 15 gratis spins. In de gratis spins heeft elke vis een waarde;
  een Visdief (wild) pakt alle vissen op het scherm (twee Visdieven pakken alles twee keer). Wie aan het eind van een ronde
  4, 8 of 12 Visdieven heeft gevangen, krijgt een nieuwe ronde van 10 spins met ×2, ×3 en ×10. Alleen wilds op een lijn betalen
  als Hengel.
- **Uitbetaling** (× inzet, voor 3 / 4 / 5):

| Symbool | Gewicht | Basisspel | Gratis spins (vóór de ronde-×) |
|---|---|---|---|
| Dobber, Haak | 3.000 | 0,91 / 3,42 / 13,70 | 0,81 / 3,04 / 12,15 |
| Wormen | 2.700 | 1,14 / 4,57 / 18,26 | 1,01 / 4,05 / 16,20 |
| Molen | 2.500 | 1,14 / 5,71 / 22,83 | 1,01 / 5,06 / 20,25 |
| Visnet | 2.300 | 1,37 / 6,85 / 27,39 | 1,21 / 6,08 / 24,30 |
| Koffer | 1.300 | 3,42 / 13,70 / 57,06 | 3,04 / 12,15 / 50,63 |
| Speedboot | 1.000 | 4,57 / 20,54 / 91,30 | 4,05 / 18,23 / 81,00 |
| Hengel | 800 | 6,85 / 34,24 / 159,78 | 6,08 / 30,38 / 141,75 |
| Vis | 1.400 (gratis spins 5.000) | 2,28 / 9,13 / 34,24 | 2,03 / 8,10 / 30,38 |

  Visdief (wild, alleen gratis spins): gewicht 188 / 179 / 160 / 135 bij 0-3, 4-7, 8-11 en 12+ gevangen.
  Viswaarden (× inzet, gewicht): 0,5 (30.000), 1 (26.000), 2 (20.000), 3 (14.000), 5 (11.000), 10 (7.000), 15 (4.000),
  25 (2.200), 50 (1.000); per ronde 1 / 2 / 3 / 4: 100 (600 / 900 / 1.500 / 3.000), 250 (120 / 216 / 360 / 960),
  500 (30 / 60 / 120 / 300), 1.000 (8 / 16 / 40 / 200).
- **Bonus kopen**: 72×, altijd 3 boeien (rollen met Fisher-Yates), de andere rollen elk met kans 77 op 1.000.
  **Maximale winst** 10.000×.
- **RTP 96,0%** (exact 96,02%, min 0,03 door de grens), kopen 95,75%. Bonus 1 op 247 spins, gemiddeld 67×; ronde 2 in 9,6%,
  ronde 3 in 1,5%, ronde 4 in 0,22% van de bonussen. Meer dan je inzet terug: 18,5%. 1% van de bonussen geeft 530× of meer.
- **Tempo**: spin 1,6 s op 1×, rollen stoppen na elkaar (150 ms). **Telefoon**: 5×4 op canvas, vakjes ±64 px.

### 2.3 Gouden Draak (slot, volatiliteit 1)

- **Regels**: 5 rollen × 3 rijen, 20 lijnen. Parel (wild) op rol 2-4. Gong (scatter) op rol 1, 3, 5 met kans 160 op 1.000 per rol:
  3 gongs = 10 gratis spins met een reuzensymbool van 3×3 op rol 2-4 (reuzengong plus gong op rol 1 en 5 = 3 spins erbij; in de
  gratis spins een gong op rol 1 en 5 met kans 200 op 1.000). Gouden munten (115 op 1.000 per vakje) met een waarde of jackpot;
  6 of meer = Muntenbonus: munten plakken, 3 spins, elke nieuwe munt zet de teller terug op 3. Alle 15 vakjes vol = Mega.
- **Uitbetaling** (× inzet, voor 3 / 4 / 5):

| Symbool | Gewicht (reus) | Basisspel | Gratis spins |
|---|---|---|---|
| Gelukskoekje, Eetstokjes | 30 (160) | 0,68 / 2,05 / 6,85 | 0,23 / 0,68 / 2,28 |
| Theepot | 27 (150) | 0,86 / 2,57 / 8,56 | 0,28 / 0,85 / 2,84 |
| Jade | 25 (140) | 0,86 / 3,42 / 10,27 | 0,28 / 1,14 / 3,41 |
| Waaier | 15 (100) | 1,71 / 6,85 / 20,55 | 0,57 / 2,28 / 6,83 |
| Lantaarn | 12 (80) | 2,57 / 10,27 / 34,25 | 0,85 / 3,41 / 11,38 |
| Gelukskat | 9 (60) | 3,47 / 13,70 / 51,37 | 1,14 / 4,55 / 17,06 |
| Draak | 6 (40) | 5,14 / 25,69 / 102,74 | 1,71 / 8,53 / 34,13 |

  Parel gewicht 5 (reus 22), reuzengong 30. Munten (× inzet, gewicht): 1 (3.000), 2 (2.400), 3 (1.700), 4 (1.200), 5 (900),
  8 (550), 10 (400), 15 (220), 20 (140), 25 (90), 50 (20), Mini 10× (70), Minor 25× (20), Major 100× (3). **Mega 2.000×**.
  Kans per leeg vakje per spin in de muntenbonus (op 1.000): 75 tot en met 10 vol, dan 70, 60, 40 en bij 14 vol 5.
- **Bonus kopen**: gratis spins 53×, muntenbonus 40× (minstens 6 munten). **Maximale winst** 2.000×.
- **RTP 96,00%** (exact), kopen gratis spins 95,70%, muntenbonus 95,85%. Gratis spins 1 op 244 (gemiddeld 50,7×), muntenbonus
  1 op 257 (gemiddeld 38,6×), samen een bonus per 126 spins; Mega 1 op ±495.000 spins. Meer dan je inzet terug: 16,0%.
- **Tempo** en **telefoon** als Visdief, vakjes ±68 px.

### 2.4 Hoogvlieger (crash, volatiliteit 3)

- **Regels**: je zet in en stelt "Automatisch uitstappen bij" in (altijd aan, standaard 2,00×, van 1,01× tot 1.000×). Na
  "Opstijgen" loopt de vermenigvuldiger op als `m(t) = e^(0,12·t)`. Tik op **Uitstappen** vóór de knal en je krijgt
  inzet × x; knalt hij eerder, dan ben je je inzet kwijt. De grens ligt vast bij de start.
- **Trekking** (BigInt, in gedeelde code): `u52` uit de stroom, `c = min(100.000, max(100, floor(97 · 2⁵² / (2⁵² − u52))))` in
  honderdsten. Uitstappen op x wint als c ≥ x. Dan is P(c ≥ x) = 0,97 / x en is de **RTP 97,00% voor elk doel**. Direct knallen
  (1,00×) in 3,96% van de vluchten; mediaan 1,94×.

| Doel | 1,01 | 1,5 | 2 | 3 | 5 | 10 | 100 | 1.000 |
|---|---|---|---|---|---|---|---|---|
| Kans op winst | 96,04% | 64,67% | 48,50% | 32,33% | 19,40% | 9,70% | 0,97% | 0,097% |
| Tijd tot dat punt | 0,08 s | 3,4 s | 5,8 s | 9,2 s | 13,4 s | 19,2 s | 38,4 s | 57,6 s |

- **Uitstappen met de hand** (B5): het verzoek draagt `x_gezien`. De server neemt `t_a` = zijn tijd bij aankomst min `t_start`,
  en `x = min(x_gezien, floor(100 · m(t_a)) / 100)`. Gewonnen als `t_a ≤ tKnal + W` en `x ≤ c`, anders verloren.
  `W = klem(rtt_p90 / 2 + 80 ms, 150 ms, 500 ms)`; de browser stuurt zijn gemeten rtt mee bij de start.
  **Het knalbericht gaat pas weg op `tKnal + W`.** Automatisch uitstappen geldt precies op het doel; dat antwoord mag meteen.
- **Wat je ziet**: de teller loopt tot het bericht er is en springt dan terug naar het knalpunt: "Geknald bij 2,31×". Na
  uitstappen: "Uitgestapt op 2,37×, je krijgt €1.185", met het knalpunt als getal in de strook en zonder doorvliegende animatie.
  Was `x < x_gezien`: "Uitgestapt op 2,31×. Je verbinding liep iets achter."
- **Maximale winst** 1.000×. **Rem** 4 s van start tot start. Geen snelheidsknop.
- **Telefoon**: strook met de laatste 20 knalpunten (28 px), canvas 390 × 300 met de curve als pad van 64 punten, teller in de
  DOM (56 px), balk in rust `[− €500 +] [Auto 2,00× ✎] [Opstijgen €500]`, tijdens de vlucht één knop over de volle breedte
  "Uitstappen €1.185".
- **Verbinding kwijt**: de automatische grens geldt. Na verversen loopt de vlucht verder of zie je de uitslag.

### 2.5 Mijnenveld (volatiliteit 1 tot 3, kies je zelf)

- **Regels**: 5×5 vakjes, kies 1 tot 24 bommen (snelkeuze 1, 3, 5, 10, 24; − en + voor de rest). Elk veilig vakje verhoogt de
  vermenigvuldiger; "Uitbetalen" wanneer je wilt. Een bom: inzet weg. Alle veilige vakjes open of de volgende stap boven 5.000×:
  je wordt automatisch uitbetaald.
- **Vermenigvuldiger** na k veilige vakjes: `x(k) = 0,97 / P(k)`, P(k) = C(25−m, k) / C(25, k), bewaard als breuk.
  Uitbetaling `floor(inzet_cent × 97 × C(25,k) / (100 × C(25−m,k)))`. Getoond op 2 decimalen naar beneden; je krijgt nooit
  minder dan getoond × inzet.

| Bommen | 1e | 2e | 3e | Stappen | Laatste stap | Kans daarop |
|---|---|---|---|---|---|---|
| 1 | 1,01 | 1,05 | 1,10 | 24 | 24,25 | 1 op 25 |
| 3 | 1,10 | 1,25 | 1,44 | 22 | 2.231,00 | 1 op 2.300 |
| 5 | 1,21 | 1,53 | 1,95 | 18 | 2.454,10 | 1 op 2.530 |
| 10 | 1,61 | 2,77 | 4,90 | 11 | 3.167,52 | 1 op 3.265 |
| 15 | 2,42 | 6,46 | 18,59 | 7 | 3.885,65 | 1 op 4.006 |
| 20 | 4,85 | 29,10 | 223,10 | 4 | 2.454,10 | 1 op 2.530 |
| 24 | 24,25 | | | 1 | 24,25 | 1 op 25 |

- **RTP 97,00%** op elke stap vóór afronding; door afronding op de cent is de laagste stap 96,25% bij €1 inzet en 96,94% bij €10.
- **Rem** 2 s van start tot start; geen automatisch spelen. **Tempo**: een vakje draait al half om (120 ms) tijdens het verzoek.
- **Telefoon**: regel "×1,95 · volgende ×2,53 · 72% veilig" (40 px), veld 358 × 358 (vakjes 66 px), ladder met de volgende vijf
  vermenigvuldigers, balk `[Willekeurig] [Uitbetalen €975]`. Past op 667 px hoog als de ladder wegvalt.

### 2.6 Krasloten (volatiliteit 2)

- **Regels**: 9 vakjes. Drie gelijke bedragen = dat bedrag. Krassen met je vinger of "Alles open". Precies je inzet terug heet
  "Inzet terug", zonder winstgeluid.
- **Trekking**: eerst de prijs (gewichten op 60.000), daarna de kaart. Bij een prijs komt die drie keer op de kaart; de overige
  vakjes komen uit een pot met de lage bedragen (1×, 2×, 5×, 10×) elk twee keer en de hoge (20×, 100×, 1.000×) elk één keer,
  zonder het prijsbedrag. Zonder prijs komen alle 9 vakjes uit die pot. Zo is er nooit een tweede drietal en nooit twee keer een
  hoog bedrag.

| Prijs (× inzet) | 1 | 2 | 5 | 10 | 20 | 100 | 1.000 |
|---|---|---|---|---|---|---|---|
| Gewicht op 60.000 | 12.000 | 10.000 | 2.400 | 600 | 150 | 30 | 1 |
| Kans | 1 op 5 | 1 op 6 | 1 op 25 | 1 op 100 | 1 op 400 | 1 op 2.000 | 1 op 60.000 |

- **RTP 95,00%** (exact). Iets terug 42,0%, meer dan je inzet 22,0%. **Maximale winst** 1.000×.
- **Krassen**: canvas van 300 × 300 css-px (vakjes 96 px), `pointerdown` met `setPointerCapture`, punten uit
  `getCoalescedEvents()`, één keer per frame tekenen met `destination-out` (lijn 44 px). Dekking per vak in een raster van 8 × 8,
  geen `getImageData`; bij 55% verdwijnt de folie van dat vak. Open vakken als bitmasker naar de server (`gezien`).

### 2.7 Blackjack (volatiliteit 1)

| Regel | Keuze |
|---|---|
| Spellen | 6 kaartspellen, elke hand vers geschud; op het laken "6 kaartspellen · elke hand geschud · dealer staat op 17" |
| Dealer | staat op alle 17, ook soft; kijkt bij aas of 10 meteen of hij blackjack heeft |
| Blackjack | 3:2; tegen dealerblackjack gelijk; 21 na splitsen is gewoon 21 |
| Verdubbelen | op elke eerste twee kaarten, ook na splitsen, niet op gesplitste azen |
| Splitsen | één keer, twee kaarten van dezelfde waarde; azen krijgen elk één kaart |
| Opgeven | laat: alleen als eerste beslissing, niet na splitsen; de helft terug |
| Niet | verzekering (92,6%), opnieuw splitsen, meer vakken tegelijk |
| Bijzetten | Perfect Pairs 27 / 12 / 6 en 21+3 100 / 40 / 30 / 10 / 5, in een uitklapvak "Bijzetten" |

- **RTP 99,58%** met basisstrategie (simulatie 20 mln. handen, ± 0,05); Perfect Pairs 97,11%, 21+3 95,38% (exact).
- **Spiekbriefje**: schakelaar in "⋯", standaard uit, voor iedereen. De beste knop krijgt een gouden rand en een regel erboven.
  Hangt alleen af van wat je ziet (tabel voor 6 spellen, S17, dubbelen na splitsen, laat opgeven, `bj-strategie.json`).
- **Knoppen** (390 px): bovenste rij Dubbel · Splits · Opgeven (52 px, grijs met reden als het niet mag), onderste rij Kaart en
  Pas (64 px, elk de halve breedte). Na een actie 200 ms dicht. Een nieuwe kaart schuift dicht in hetzelfde frame en draait om
  als het antwoord er is.
- **Tempo** op 1×: delen 4 × 180 ms, kijken 300 ms, omdraaien 250 ms, dealerkaart 350 ms; met nadenken ±7 s per hand.

### 2.8 Roulette (volatiliteit 1 tot 3)

- **Regels**: Europees wiel (0 tot 36). Nummer, split, rij, hoek, zes, kolom, dozijn, de zes kansvakken en de wielgroepen
  (Buren van nul, Overkant, Weesjes, Nulspel). **La partage**: valt de 0, dan krijg je op de kansvakken de helft terug.
- **Uitbetaling**: inzet × 36 / aantal getallen; kansvak bij 0: de helft. **RTP 97,30%**, kansvakken **98,65%** (exact).
- **Limieten**: max per draai `0,025 · U · lidK`; max per nummer een tiende daarvan, per vak `min(maxNummer × n, maxRonde)`.
- **Tafel met een duim**: staand, met de kansvakken als kolom links (tekst horizontaal), getallen 3 × 90 px breed en 40 px hoog.
  Knop "Vergroot": alleen de getallen, rijen van 96 px, elk raakvlak ≥ 44 × 44 px (midden = nummer, band op een rand = split,
  cirkel op een kruispunt = hoek). Lang drukken (400 ms) op een getal opent het keuzeblad met alle inzetten op dat getal als
  knoppen van 48 px; dat is ook de weg voor toetsenbord en schermlezer. Onderin: Ongedaan · Herhalen/Verdubbelen · Draai.
- **Wiel**: kom één keer op een achtergrondcanvas, draaischijf één keer als bitmap; per frame drie tekenopdrachten. Duur
  6,5 / 3,5 / 2,0 s. Bal landt in het midden van het vak dat de server trok. Geen kansbalkjes; de strook toont alleen de laatste
  12 getallen.

### 2.9 Videopoker: Jacks or Better (volatiliteit 2, eerste update)

- **Regels**: 5 kaarten uit 52, tik op een kaart om hem vast te zetten, ruil de rest één keer. Geen dubbel of niks na een winst.
- **Uitbetaling** (× inzet): royal flush 800, straat in kleur 50, carré 25, full house 9, kleur 6, straat 4, drie gelijk 3,
  twee paar 2, paar boeren of hoger 1. **RTP 99,54%** met de beste keuze (exact over alle 2.598.960 handen).
- **Spiekbriefje** als bij blackjack, exact: `vp-beste.bin` (5 bits per hand, 2,6 MB) op de server.
- **Telefoon**: tabel in twee kolommen (rij van je hand licht op), vijf kaarten van 66 × 92 px, één knop Delen/Ruilen (64 px).

### 2.10 Hold'em (volatiliteit 1)

1. Eén spel van 52 kaarten, elke hand geschud. Je zet een ante; de server controleert dat je 3× de ante hebt, boekt de ante af
   en zet 2× opzij.
2. Jij krijgt 2 kaarten open, de dealer 2 dicht, de flop (3) open. Kies **Meespelen** (2× ante erbij) of **Passen** (ante weg;
   de rest wordt toch omgedraaid).
3. Bij meespelen: turn en river, de dealer draait om, beste 5 uit 7. De dealer speelt vanaf een paar vieren.
   Dealer speelt niet: ante volgens de tabel, meespelen terug. Dealer speelt en jij wint: ante volgens de tabel, meespelen 1:1.
   Gelijk: alles terug. Dealer wint: alles weg.

| Jouw hand | Royal flush | Straat in kleur | Carré | Full house | Kleur | Straat of lager |
|---|---|---|---|---|---|---|
| Ante betaalt | 100 | 20 | 10 | 3 | 2 | 1 |

- **RTP 97,84% per ante** bij de beste keuze (huisvoordeel 2,16%, exact volgens Wizard of Odds; onze geneste steekproef geeft
  1,8 tot 2,3%). Met de vuistregel ±95,7%, altijd meespelen ±92,1%. Grootste uitbetaling 105× de ante. Geen bijzet.
- **Vuistregel** in "Zo werkt het": meespelen met een paar of beter waar een eigen kaart in zit, een paar in je hand, vier van
  een kleur of vier op een rij met een eigen kaart, een boer of hoger, een kaart hoger dan alles op tafel, of twee kaarten van 7
  of hoger. Ligt het paar alleen op tafel: meespelen met een vrouw of hoger. Anders passen.
- **Telefoon**: dealer (78 px), tafel 5 × 62 px, "Jouw hand: heer hoog", jouw kaarten 64 × 90, balk `[Passen] [Meespelen €200]`,
  meespelen rechts onder de duim. Tempo 1× en 2×, ±8 s per hand.

### 2.11 Baccarat (volatiliteit 1, eerste update)

- **Regels**: 8 kaartspellen, elke hand geschud, vaste trekregels (punto banco). Zet op Speler, Bank of Gelijk; Speler en Bank
  tegelijk kan niet (`fout:'beide_kanten'`). Geen bijzetten.
- **Uitbetaling**: Speler 1:1, Bank 0,95:1, Gelijk 9:1; bij gelijkspel Speler en Bank terug.
  **RTP** 98,76% / 98,94% / 95,16% (exact; kansen 44,62 / 45,86 / 9,52%).
- **Knijpen** (voor iedereen, uit op 2×): de laatste kaart van jouw kant sleep je om, hooguit 4 s. **Tempo** ±3,5 s per hand.

### 2.12 Dagelijks rad (gratis)

- Eén draai per speldag (wissel 05:00 Amsterdam), voor iedereen gelijk, geen inzet. Geld uit het rad is wit.
- **20 gelijke vakken** (wat je ziet is de kans), waarde in U van je rang (U = 60 × W, ontwerp 01):

| Vak | 0,05 U | 0,1 U | 0,25 U | Gratis kraslot van 0,02 U | 0,5 U | Gouden vak |
|---|---|---|---|---|---|---|
| Aantal vakken | 9 | 5 | 2 | 2 | 1 | 1 |

  Gouden vak: bonusrad met 10 gelijke vakken: 0,5 U (8), 2 U (1), 10 U (1). **Verwachte waarde 0,179 U** per draai (1,1% van het
  daginkomen); 10 U in 1 op 200 draaien.
- **Stempelkaart**: elke draai een stempel, nooit verlopen; de zevende geeft een extra kraslot van 0,02 U. Een dag missen kost niets.
- **Animatie**: 4 tot 5 omwentelingen in 4,5 s, eindpunt in het middelste 60% van het vak, geen extra vertraging bij het Gouden vak.

---

## 3. Lobby, kaart en uitdagingen

### 3.1 Lobby

**Telefoon (390 × 844)**, onder de HUD van 03 §3.4:

1. Regel van 28 px: "Spelgeld · 18+ · Je kunt hier geen echt geld inzetten, winnen of opnemen." en "⋯" (Mijn kaart,
   Statistieken, Je grenzen, Pauze nemen).
2. **Jouw spellen** (104 px): eerst een lopende ronde of bonus (oranje stip, "bonus loopt"), dan favorieten, dan laatst gespeeld.
   Tik opent het spel met je laatste inzet.
3. Rij van drie pillen (52 px): "Rad: draai gratis" of "Morgen weer om 05:00", "Vandaag 1 van 3", later het toernooi.
4. Tabs Alles · Slots · Snel · Tafels (44 px, plakt bij scrollen). Tegels in twee kolommen (173 × 168): cover 16:10, naam,
   "96% terug · ●●○". Knop "i" (44 × 44) opent "Zo werkt het". Lang drukken = favoriet (hooguit 6). Hooguit één chip:
   "Bonus loopt", "Nieuw" of "Veel gespeeld".

**Computer**: rechterkolom van 304 px met Mijn kaart, Vandaag (rad en uitdagingen) en "Deze sessie"; het raster vier tegels breed.

Covers: SVG's van 320 × 200 uit de symbolen van het spel zelf (tabel in A06 §3.4), hooguit 8 KB, ook voor de website. Geen
live tellers, geen strook met winsten van anderen, geen aftelklokken, geen reclame voor VIP in of na een spel.

**Van lobby naar spel**: modules van "Jouw spellen" laden in rust vooraf; bij aanraken van een tegel begint `import()`.
`document.startViewTransition()` laat de cover uitgroeien tot het speelveld (200 ms). Tik tot speelbaar ≤ 300 ms met module in de
cache, ≤ 1 s koud op 4G; geen vol scherm "Laden…".

### 3.2 In een spel

Kopbalk 48 px: terug, spelnaam, saldo, geluid, "⋯" (Zo werkt het, Geschiedenis, Ander spel, Je grenzen, Eerlijk spel,
Spiekbriefje bij blackjack en videopoker). Speelveld zo groot als past. Bedieningsbalk 72 px. "Netto deze sessie" klein in de balk.

**Zo werkt het**: één zin wat je doet, drie stappen met een plaatje, de uitbetaaltabel uit `casino-data.js` (in € bij je huidige
inzet, de rij van je laatste uitslag gemarkeerd), dan vast: "Terugbetaling 96%: van elke €100 inzet krijg je op lange termijn
gemiddeld €96 terug. In één sessie kan het veel meer of veel minder zijn." Plus schommeling, maximale winst, je inzet van € … tot
€ …, bonuskans, hoe een onderbroken ronde wordt afgemaakt (§4.5), en de vaste tekst C uit A07 met openovergokken.nl.

### 3.3 Mijn kaart

| Kaart | Punten | Wat je krijgt |
|---|---|---|
| Basis | 0 | alle spellen, favorieten, statistieken |
| Brons | 150 | drie eigen snelinzetten per spel in de balk |
| Zilver | 600 | kleur van het laken en de kaartrug kiezen |
| Goud | 1.800 | eigen fiches |
| Platina | 4.000 | gouden rand en lobbythema |
| Zwart | 8.000 | zwarte kaart met je naam, titel naast je naam |

- **Punten**: 1 punt per 0,01 U verwacht verlies (`inzet × huisvoordeel van die inzetsoort`, op de basisinzet; bij Hold'em de
  ante), hooguit **30 per dag** uit spelen; 20 per uitdaging; 15 voor een uitgespeeld toernooi. Geen punten voor het rad.
  Punten pas bij afrekenen (Mijnenveld zonder open vakje: 0).
- Geen kaartgeld, geen hogere limieten, geen verval. Stijgen meld je één keer in de lobby, nooit tijdens of na een verloren ronde.

### 3.4 Uitdagingen en weektoernooi

- **Drie uitdagingen per speldag**, voor iedereen dezelfde, uit een lijst van ±30. Elke uitdaging speelt in één spel, elke inzet
  telt, verwacht ≤ 25 rondes, kans ≥ 90% om binnen 60 rondes klaar te zijn; nooit een eis op winst, verlies of inzet.
  Voorbeelden: "Stap 3 keer uit op 2× of hoger bij Hoogvlieger", "Open 3 veilige vakjes in één ronde met 3 bommen", "Win 5 handen
  blackjack", "Kras 5 loten". Beloning per uitdaging: 20 punten en een kraslot van 0,02 U. Geen extra prijs voor alle drie.
- **Weektoernooi** (eerste update): maandag 05:00 tot zondag 22:00, elke week een ander spel. Iedereen krijgt hetzelfde:
  100 rondes (Hoogvlieger en Mijnenveld 50) op toernooifiches met een vaste inzet van 1 fiche; niet bij te kopen, niet meer voor
  leden. Score = wat je terugkreeg in fiches; gelijk = wie het eerst had. Prijzen in U van je eigen rang: 1e 10 U, 2e-3e 5 U,
  4e-10e 2 U, beste 10% een kraslot van 0,05 U, iedereen die alle rondes speelde 15 punten; alleen voor rang ≥ 4 en accounts van
  ≥ 7 dagen. Rondes met `soort = 'toernooi'` raken saldo, kaart en dagplafond niet.

### 3.5 Statistieken

Bovenaan één getal: netto casino-uitslag (Vandaag · 7 dagen · 30 dagen · Altijd), rood als negatief, geen feestkleur als
positief. Daaronder: "Ingezet € … Terug € … Rondes … Speeltijd …", "Bij deze inzetten verlies je gemiddeld € …. Jij verloor € …",
"Gekregen zonder inzet (rad, uitdagingen, toernooi): € …. Dat telt niet mee in je uitslag." Lijn netto per dag (0-lijn
zichtbaar). Per spel: rondes, ingezet, terug, netto, jouw RTP naast de echte, "meer dan je inzet terug" in %, grootste winst.
Geschiedenis met "Controleer" en "Bekijk opnieuw". Downloaden als CSV voor iedereen. Geen "Raak %".

---

## 4. De casinokern

### 4.1 Verdeling

| Waar | Bestand | Taak |
|---|---|---|
| Gedeeld | `gedeeld/casino/casino-data.js` | alle tabellen en grenzen (uit `casino-sim/params.js`); lobby, spel, website en sim lezen dit |
| Gedeeld | `gedeeld/casino/rng.js` | stroom (HMAC-SHA256), `int`, `kies` (gehele gewichten), `schud` (Fisher-Yates), `u52` |
| Gedeeld | `gedeeld/casino/<spel>/v<n>.js` | pure motoren: `start(r, params, inzet, keuze)`, `actie(toestand, actie, r)`, `zicht(toestand)`, `afronden(toestand, r)`, `ZICHT_OPEN`, `ZICHT_KLAAR`. Oude versies blijven altijd |
| Gedeeld | `gedeeld/casino/poker.js` | handwaardering 5 en 7 kaarten voor Hold'em en videopoker |
| Server | `server/lib/casino.js`, `server/routes/casino.js`, `server/taken/casino-af.js` | protocol, transactie, limieten, kleur, dagtabel, afsluiten |
| Browser | `klik/src/casino/{kern,geluid,bord,lobby,kaart,grenzen,stats,eerlijk,spel-<naam>}.js` | aanroepen, schermen, tekenen |

Motoren: geen `Math.random`, `Date.now`, `Math.exp`, `log`, `pow`, `sort` met toeval of modulestand; alleen hele getallen in alles
wat de uitkomst bepaalt. `m(t) = e^(0,12·t)` staat alleen in de weergave en de servercode van Hoogvlieger.

### 4.2 Toeval en volgorde van trekken

- Per account één actief zaad en altijd een volgend zaad dat vastligt (`casino_zaad.soort`: volgend, actief, onthuld). Je ziet
  twee hashes. Wisselen onthult het actieve zaad, maakt het volgende actief met je klantzaad uit hetzelfde verzoek, en maakt een
  nieuw volgend zaad. Het eerste klantzaad maakt de browser (`crypto.getRandomValues`, 16 hex). Wisselen kan niet met een open ronde.
- Stroom: `HMAC-SHA256(serverzaad als 32 bytes, "klant_zaad:nonce:blok")`, 4 bytes per getal, big-endian; eerste ronde nonce 1,
  blok 0. `r.int(k)` met afwijzen, `r.kies(w)` op een `r.int(som)`, kansen als drempel (`r.int(1000) < 77`).
- Volgorde per spel (A09 §3.2): slots kolom voor kolom van boven naar onder; Mijnenveld en kraslot per rij; kaarten `id 0..51`; de
  volgorde van trekken ligt vast, een keuze bepaalt hoeveel getallen er gebruikt worden, nooit welke.

| Spel | Getallen uit de stroom |
|---|---|
| Suikerbaron | 30 × `kies`; bij kopen `schud(vakjes zonder lolly, 4 − h)`; per tumble per kolom de nieuwe vakjes; gratis spins idem met de bonusgewichten, een kauwgombal direct gevolgd door `kies(ballen)` |
| Visdief | 20 × `kies`; per rol de boeidrempel (bij kopen eerst `schud(5,3)`); per boei `int(4)` voor de rij; in de bonus een vis direct gevolgd door `kies(vissen van de ronde)` |
| Gouden Draak | per vakje munt-drempel en `kies`; rol 1, 3, 5 gongdrempel en `int(3)`; kopen munten `schud`; gratis spins `kies(reus)`, rol 1 en 5; muntenbonus per spin de lege vakjes op volgorde |
| Kraslot | `kies` op 60.000; daarna `schud(9,3)` en `schud(pot)` (§2.6) |
| Roulette, rad | één `int(37)`; één `kies(20 vakken)`, bij goud één `kies(10)` |
| Videopoker | `schud(52,10)`: 0-4 de hand, 5-9 de vervangers van links naar rechts |
| Blackjack, baccarat, Hold'em | luie schoen (312, 416, 52): kaart k = positie k; delen in vaste volgorde, daarna per actie de volgende |
| Mijnenveld | `schud(25, m)`: de eerste m zijn bommen |
| Hoogvlieger | `u52 = a · 2²⁰ + (b >>> 12)`, knalpunt in BigInt (§2.4) |

### 4.3 Protocol

| Aanroep | In | Uit |
|---|---|---|
| `GET /api/casino/zaad` | | `{actief:{zaad_id, hash, klant_zaad, nonce}, volgend:{hash}, open:[spel]}` |
| `POST /api/casino/zaad` | `{klant_zaad}` | `{onthuld:{zaad_id, server_zaad, nonce_tot}, actief, volgend}` |
| `POST /api/casino/ronde` | `{ronde_id, spel, motor, inzet, keuze, betaal, gezien:[[ronde_id, tot]]}` | `Ronde` |
| `POST /api/casino/actie` | `{ronde_id, stap, actie, arg?, x_gezien?}` | `Ronde` |
| `GET /api/casino/ronde/:id` | | `Ronde` (opnieuw gemaakt) |
| `GET /api/casino/ronde/:id/wacht?stap=` | | long-poll, alleen Hoogvlieger, ≤ 60 s |
| `POST /api/casino/gezien` | `{gezien:[[ronde_id, tot]]}` | `{}` (alleen bij `pagehide`, met `keepalive`) |
| `GET /api/casino/open` | | `Ronde[]` open of niet uitgekeken (zelfde vorm als `opstart.open_rondes`) |
| `GET /api/casino/geschiedenis?spel=&voor=` | | 50 per pagina |
| `GET /api/casino/controle/:id` | | na onthulling: zaden, nonce, motor, inzet, keuze, acties; anders 409 `nog_niet_onthuld` |
| `GET /api/casino/speler`, `POST /api/casino/{grenzen,pauze,uit,rad,favoriet}` | | §3, §7 |

`Ronde = {ronde_id, spel, motor, status, stap, zicht, stappen, inzet, uit, x, tegoed:{wit, zwart}, nog_te_zien, zaad, t}`.
`zicht` bevat alleen de velden uit `ZICHT_OPEN` (open) of `ZICHT_KLAAR`; `x` en `uit` zijn `null` zolang open. Fouten (409, met
`zicht`): `te_weinig`, `limiet`, `open_ronde`, `ronde_actief`, `stap`, `id_anders`, `verlopen`, `motor_oud`, `pauze`, `uit`,
`leeftijd` (403), `dagwinst_vol`, `dagverlies_vol`, `te_snel` (met `wacht_ms`), `beide_kanten`, `zaad_open`. De browser zet ze
om in zinnen ("Je maximale inzet hier is €250.").

### 4.4 Wat de server per verzoek doet (één transactie)

1. `tegoed FOR UPDATE` → bestaande `ronde_id`? zelfde `verzoek_hash`: bewaard of opnieuw gemaakt antwoord; andere: `id_anders`.
   ULID-tijd meer dan 120 s van de servertijd en de ronde bestaat niet: `verlopen`.
2. Controles: ingelogd, 18+, casino niet uit, geen pauze, rang ≥ 2, motor is de huidige, inzet op de ladder en ≤ maximum,
   eigen grenzen, dagwinst en dagverlies, rem (1,0 s; 4 s; 2 s), geen open ronde in dit spel, geen andere eenklapsronde bezig.
3. Zaad `FOR UPDATE`, nonce + 1; motor; `casino_ronde` met `inzet_wit` en `inzet_zwart` volgens de betaalkeuze (Automatisch:
   eerst zwart, dan wit; Alleen wit; Alleen zwart); bij klaar `uit_wit = floor(uit × inzet_wit / inzet)`, `uit_zwart` de rest.
   Verdubbelen, splitsen en bijzetten in dezelfde verhouding; lukt dat niet met je saldo, dan is de knop grijs.
4. `casino_speler_dag` bijwerken (ingezet, terug, verwacht verlies, punten) en `tegoed`. COMMIT; deadlock: tot 3 keer opnieuw.

### 4.5 Storing, hervatten en afronden

- **Browser**: `busy` vóór de eerste `await`; `{ronde_id, spel, verzoek}` vóór verzenden in `ow_casino_open`; opnieuw met hetzelfde
  verzoek na 0,5 / 1 / 2 / 4 / 8 s (+0 tot 30%); na 4 s "Verbinding kwijt. We proberen het opnieuw." en de knoppen op slot; na 30 s
  "We halen je uitslag op zodra je weer verbinding hebt."; `verlopen`: "Je draai is niet doorgegaan. Er is niets afgeschreven."
- **Saldo**: de browser toont `tegoed − nog_te_zien` (som van uitbetalingen die nog niet getoond zijn). Zo verraadt een tweede tab
  of telefoon een bonus niet.
- **Tweede tab**: `navigator.locks.request('casino-' + spel, {ifAvailable:true})`; lukt dat niet: "Dit spel is open in een ander
  tabblad." met "Hier verder spelen". Saldo via `BroadcastChannel('ow-casino')`. De server staat één eenklapsronde tegelijk toe.
- **Hervatten**: slots, kraslot en rad gaan verder vanaf `getoond_stap` ("Verder kijken" of "Toon de uitslag"); tafels en Mijnenveld
  tonen de stand uit `zicht`; Hoogvlieger loopt verder of toont de uitslag.
- **Afronden** (taak `casino-af`, elke minuut, ook in "Zo werkt het"):

| Spel | Wanneer | Wat de bank doet | Melding |
|---|---|---|---|
| Blackjack | 24 uur open | speelt af met het Spiekbriefje, alleen kaart en pas | "Je hand van gisteren is afgemaakt door de bank: kaart, pas. −€500." |
| Videopoker | 24 uur | ruilt met de beste keuze uit `vp-beste.bin` | idem |
| Hold'em | 24 uur | kiest volgens de vuistregel; meespelen kan, het geld staat al opzij | idem |
| Mijnenveld | 24 uur | betaalt uit wat er staat; zonder open vakje de inzet terug in dezelfde kleuren | "Je ronde is afgesloten: €1.210 bijgeschreven." |
| Hoogvlieger | `tKnal + W + 5 s` | sluit af met het doel | alleen in de geschiedenis |
| Slots, kraslot, rad | 24 uur niet bekeken | `getoond_stap = eind` | uit "Jouw spellen", wel "Bekijk opnieuw" |

### 4.6 Gegevens (aanvulling op het schema van ontwerp 02)

```
casino_zaad        + soort ENUM('volgend','actief','onthuld')
casino_ronde       munt vervalt; + inzet_wit, inzet_zwart, uit_wit, uit_zwart, saldo_wit_na, saldo_zwart_na  (BIGINT, centen)
                   + soort ENUM('gewoon','gratis','toernooi'); CHECK (inzet_wit + inzet_zwart = inzet AND inzet >= 0
                   AND uit_wit + uit_zwart = uit); inzet = 0 alleen bij gratis en toernooi; UNIQUE (zaad_id, nonce)
casino_speler      account_id PK, bevestigd_op, pauze_tot, uit_sinds, limieten JSON, limieten_vanaf JSON, punten, kaart,
                   favorieten JSON, voorkeur JSON (snelheid, Spiekbriefje, geluid), stempels, rad_dag
casino_speler_dag  account_id, dag (05:00 Amsterdam), ingezet_wit, ingezet_zwart, uit_wit, uit_zwart, verwacht_verlies,
                   punten, rondes, speeltijd_s, gratis_uit, uitdagingen JSON   PK(account_id, dag)
casino_week        week, spel, account_id, score, rondes, t   PK(week, account_id)   (eerste update)
accounts           + geboren DATE (maand en jaar, dag = 1)
tegoed, grootboek  rekening `fiches` vervalt (witwassen via de kassa loopt via de witwastabel)
```

`casino_ronde` blijft het grootboek van het casino. Afstemming per account en kleur: `tegoed = Σ grootboek + Σ (uit − inzet)`
tot op de cent. Rad, uitdagingen en toernooiprijzen zijn bronnen in `grootboek` (wit). Rondes ouder dan 30 dagen gaan weg, behalve
de laatste 50 per spel per account.

---

## 5. Economieregels

Alle regels staan in `casino-data.js` en worden bij het opstarten gecontroleerd; `casino-sim/alles.js` controleert dezelfde.

### 5.1 RTP

- Elk spel en elke inzetsoort **94,0% ≤ RTP ≤ 99,6%** bij de beste keuze. Slots 96,00%, Hoogvlieger en Mijnenveld 97,00%,
  krasloten 95,00%. Geen spel met 0% huisvoordeel.
- Bonus kopen betaalt nooit beter dan draaien. Geen opslag op casinowinst uit kleding of iets anders (`luckBonus` weg).

### 5.2 Kaartgeld

Bestaat niet. De kaart geeft gemak en uiterlijk (§3.3).

### 5.3 Limieten (U = uurinkomen, I = daginkomen van de rang; lidK 1 / 1,25 / 1,5)

```
maxUit   = 25 · U(r) · lidK                                          per ronde
maxInzet = min( g(spel) · U(r) · lidK , maxUit / maxMult(spel) )      naar beneden op de ladder
minInzet = max( €1 , 0,0005 · U(r) )                                  naar beneden op de ladder
dagWinst = 1 · I(r) · lidK        netto sinds 05:00 (beide kleuren, zonder gratis); daarboven geen nieuwe ronde
dagVerlies = 2 · I(r) · lidK      hard; eigen grens standaard 0,5 · I(r), strenger direct, ruimer na 24 uur
```

| Spel | g (U per ronde) | maxMult | Bindend bij lidK 1 |
|---|---|---|---|
| Suikerbaron, Gouden Draak | 0,005 | 5.000 / 2.000 | 0,005 U |
| Visdief | 0,005 | 10.000 | 0,0025 U (door maxUit) |
| Hoogvlieger | 0,01 | 1.000 | 0,01 U |
| Mijnenveld | 0,005 | 5.000 | 0,005 U |
| Krasloten | 0,005 | 1.000 | 0,005 U |
| Roulette (per draai) | 0,025 | 36 | 0,025 U |
| Blackjack (hoofdinzet), Baccarat Speler/Bank | 0,05 | 8 / 2 | 0,05 U |
| Hold'em (ante) | 0,02 | 105 | 0,02 U |
| Videopoker | 0,02 | 800 | 0,02 U |
| Bijzetten, Baccarat Gelijk | 0,005 | 101 / 10 | 0,005 U |

Omdat de inzet al begrensd is door maxUit / maxMult, wordt een uitbetaling nooit afgekapt; de dagwinst kapt nooit een lopende ronde.
In euro's (gratis; VIP × 1,25, High roller × 1,5, naar beneden op de ladder):

| Rang | U | I | Min | Slots | Visdief | Hoogvl. | Mijnenv./Kras | Roulette | Blackjack | Hold'em/VP | Max uit | Dagwinst |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2 | 1.014 | 16.900 | 1 | 5 | 2 | 10 | 5 | 25 | 50 | 20 | 25.350 | 16.900 |
| 6 | 2.896 | 48.268 | 1 | 10 | 5 | 25 | 10 | 50 | 100 | 50 | 72.402 | 48.268 |
| 10 | 8.272 | 137.858 | 2 | 25 | 20 | 50 | 25 | 200 | 250 | 100 | 206.788 | 137.858 |
| 14 | 23.624 | 393.738 | 10 | 100 | 50 | 200 | 100 | 500 | 1.000 | 250 | 590.606 | 393.738 |
| 19 | 87.715 | 1.461.920 | 25 | 250 | 200 | 500 | 250 | 2.000 | 2.500 | 1.000 | 2.192.880 | 1.461.920 |

**Verlies per uur** op de maximale inzet en het snelste tempo dat de regels toelaten, als deel van het eigen uurinkomen
(nagerekend in §9): roulette 0,61, Gouden Draak 0,48, Suikerbaron 0,47, kraslot 0,45, Hold'em met de vuistregel 0,38,
baccarat 0,37, Hoogvlieger en Mijnenveld 0,27, Visdief 0,24, blackjack 0,09, videopoker 0,06. Regel: nooit boven 0,75.

### 5.4 Kleur van het geld en witwassen

- Wie met zwart inzet, wint zwart; wie met wit inzet, wint wit (§4.4). Het casino wast niet.
- **Fiches wisselen** (witwasroute 3 van ontwerp 01, vervangt de heffing op fiches): bij de kassa zwart naar wit met 12% kosten,
  30 minuten × L wachten, per dag hooguit `min(20 × verwacht verlies vandaag, 0,5 × I(r) × lidK)`. Geboekt via de witwastabel,
  niet als casinoronde. Echte prijs ±17% in elk spel en met elk inzetpatroon.
- Alles wat omzet meet, meet verwacht verlies (punten, kassaplafond), zodat afdekken (rood en zwart, speler en bank) niets oplevert.

### 5.5 Wat dit kost en oplevert

Een uur Suikerbaron op de maximale inzet (gratis, 0,005 U per spin, 2.400 spins) is 12 U ingezet en gemiddeld 0,47 U verlies: een
half uur inkomen. Het beste 5% van twee uur spelen haalt ongeveer een kwart daginkomen (A10). Rad, uitdagingen en toernooi samen
leveren hooguit 3% van een daginkomen. Het casino is een kleine, vrijwillige put die met de rang meegroeit.

---

## 6. Lidmaatschap in het casino

| | Gratis | VIP | High roller |
|---|---|---|---|
| Inzetlimieten, max uitbetaling, dagwinst en dagverlies | ×1 | ×1,25 | ×1,5 |
| Uiterlijk | | gouden rand om je kaart, VIP-fiches | zwarte rand, eigen fiches, lakenkleur, gouden lobbythema |
| RTP, kansen, spellen, rad, uitdagingen, toernooi, snelheid, overslaan, automatisch, geschiedenis, statistieken, punten | gelijk | gelijk | gelijk |

Tekst voor de lidmaatschapspagina (A07 tekst F): "En in het casino? Je mag hoger inzetten en krijgt een eigen kaartkleur. De
kansen zijn voor iedereen precies gelijk. Het casino is alleen spelgeld en voor 18+: je kunt niets winnen of uitbetalen, ook niet
met een lidmaatschap."

---

## 7. Verantwoord spelen

- **Leeftijd**: bij registreren vraagt het spel geboortemaand en -jaar (geen vooringevuld jaar). Het casino gaat open op de
  eerste dag van de maand na je geboortemaand, 18 jaar later. Daarvoor staat het casino niet in het menu en geeft elke casinoroute
  403 `leeftijd`. Correctie alleen via hulp.
- **Eerste bezoek**: "Het casino is voor 18 jaar en ouder. Je speelt met spelgeld. Dat heeft geen waarde: je kunt het niet kopen,
  niet uitbetalen en niet aan iemand anders geven. Een lidmaatschap verandert niets aan je kansen." Knoppen "Naar het casino" en
  "Liever niet". Bewaard als `casino_speler.bevestigd_op`.
- **Spelgeldregel** vast in de lobby en bij elk saldo: "Spelgeld · 18+ · Je kunt hier geen echt geld inzetten, winnen of opnemen."
- **Pauze**: 1 uur, 24 uur, 7 dagen of 30 dagen; eerder openen kan niet. "Je casino is dicht tot zaterdag 14:00. Eerder openen
  kan niet. De rest van het spel speel je gewoon."
- **Casino voor altijd uit**: weer aan alleen via hulp en na minstens 7 dagen.
- **Eigen grenzen**: verlies per dag (standaard 0,5 × I), inzet per ronde, speeltijd per dag, herinnering elke 15, 30 of 60
  minuten (standaard **60** voor nieuwe spelers). Strenger direct, ruimer na 24 uur. Na 2 uur onafgebroken casino één keer per
  sessie een herinnering, ook zonder eigen grens: "Je speelt nu 2 uur. Netto vandaag: −€12.400 spelgeld. Doorgaan of even
  stoppen?" met "Stoppen" (groot, links) en "Doorgaan".
- **Eerlijke statistieken** (§3.5), **Eerlijk spel** (zaden en "Controleer", §4.2), **hulp**: openovergokken.nl in "Zo werkt het",
  bij Pauze en op `/casino`.
- **Geen opjagen**: geen "Nog één keer", geen "Bijna!", geen aftelklokken, geen meldingen buiten het spel over het casino, geen
  reclame voor VIP na verlies, bij leeg saldo: "Je saldo is op. De bank vind je onder Geld."
- **Signaal voor beheer**: 7 dagen achter elkaar meer dan 3 uur casino geeft één rustige melding en een vlag in het beheerpaneel.

---

## 8. Spelverloop per soort ronde

- **Eenklapsrondes** (slots, kraslot, roulette, baccarat, rad): klik → `ronde` → antwoord met stappen → animatie → `gezien` mee
  in het volgende verzoek. Rollen draaien meteen en stoppen op zijn vroegst na 650 ms (1×).
- **Keuzerondes** (blackjack, videopoker, Hold'em, Mijnenveld): elke keuze is één `actie` met `stap`. Dubbel tikken stuurt
  dezelfde stap: één kaart. De animatie begint al terwijl het antwoord onderweg is.
- **Hoogvlieger**: `ronde` met `keuze:{auto, rtt}` → server zet `t_start = nu + 120 ms`, timers op het doel en op `tKnal + W` →
  browser tekent `m(performance.now() − t0)` en houdt `wacht` open → `actie uit` met `x_gezien`.

---

## 9. Doorrekening

Scripts in `docs/revamp/ontwerp/casino-sim/` (Node, geen afhankelijkheden), straks `scripts/casino-sim/`:

| Bestand | Wat |
|---|---|
| `params.js` | alle ontwerpgetallen; wordt `gedeeld/casino/casino-data.js` |
| `rng.js` | zaaibare generator (sfc32) voor de simulaties |
| `slots-motor.js` | referentiemotoren van de drie slots, rechtstreeks uit de tabellen, alles in hele getallen |
| `slots-exact.js` | exacte RTP van Visdief en Gouden Draak (lijnen opgeteld, bonus als keten, Wald) |
| `slots.js` | Suikerbaron gelaagd (twee zaden), afkap door de max win, motor tegen rekenmodel, σ en gevoel per slot |
| `tafels.js` | blackjack (simulatie), Perfect Pairs en 21+3, baccarat, videopoker (exact), roulette met la partage, Hold'em |
| `snel.js` | Mijnenveld (exact in centen), Hoogvlieger (exact met BigInt, venster met vertraging), krasloten met kaartmaker, rad |
| `alles.js` | draait alles, controleert de regels van §5 en schrijft `uit-alles.json` en `uit-alles.txt`; code 1 bij een fout |

`node alles.js` duurt ±2,5 minuten (2 kernen). Uitkomst van de laatste run:

| Spel en inzetsoort | RTP | ± 2 se | Bron |
|---|---|---|---|
| Suikerbaron | 96,07% (zes runs: 95,99%) | 0,18 | gelaagde simulatie, twee zaden |
| Suikerbaron bonus kopen (103×) | 95,00% | 0,27 | idem |
| Visdief | 95,99% | 0,03 | exact min de afkap |
| Visdief bonus kopen (72×) | 95,75% | 0,03 | idem |
| Gouden Draak | 96,00% | | exact |
| Gouden Draak gratis spins kopen (53×) / muntenbonus (40×) | 95,70% / 95,85% | | exact |
| Mijnenveld, elke stap | 97,00% (laagste bij €1: 96,25%, bij €10: 96,94%) | | exact |
| Hoogvlieger, elk doel | 97,00% | | exact (afwijking < 10⁻¹³) |
| Krasloten | 95,00% | | exact; 1 mln. kaarten zonder fout of bijna-prijs |
| Blackjack, basisstrategie | 99,58% | 0,05 | simulatie 20 mln. handen |
| Perfect Pairs / 21+3 | 97,11% / 95,38% | | exact |
| Roulette / kansvakken met la partage | 97,30% / 98,65% | | exact |
| Baccarat Speler / Bank / Gelijk | 98,76% / 98,94% / 95,16% | | exact |
| Videopoker 9/6, beste keuze | 99,54% | | exact |
| Hold'em per ante, beste keuze | 97,84% | | referentie; geneste grenzen 1,80 tot 2,35% huisvoordeel |
| Rad (geen inzet) | 0,179 U per draai | | exact |

Werkwijze Suikerbaron: de tumbles zijn niet op te tellen. Elke run legt de eerste val vast op het aantal lolly's (exacte
binomiale kans) en simuleert per laag; in de bonus worden de kauwgomballen vervangen door hun verwachting en het aantal spins
volgt uit Wald. Eén run heeft ±0,13% standaardfout; de staart van de bonus maakt runs onrustig, daarom twee zaden. Voor de
lancering draait de bouwer `alles.js --groot` (±25 min): Suikerbaron moet binnen 96,00 ± 0,1 liggen.

---

## 10. Tekenen en prestaties

- **Eén `<canvas>` per speelveld** (`bord.js`, ook voor Mijnenveld en kraslot), `alpha:false`. Buiten de DOM: atlas met per symbool
  scherp, veeg (7 kopieën met `globalAlpha`, geen `filter`) en gloed; basisbuffer met het stilstaande bord; labelcache (LRU 64)
  voor bedragen op het doek. Per frame alleen bewegende kolommen, binnen `clip`.
- **Lus** met vaste klokstap van 1/120 s; posities uit de klok, niet uit het aantal frames. Een rol kent zijn uitkomst pas bij
  het remmen; de vulling erboven komt uit een lokale generator met de `ronde_id` als zaad. Topsnelheid 22 / 30 / 36 cel/s,
  remmen 300 / 200 / 140 ms, stagger 150 / 90 / 50 ms (1× / 2× / 3×). Geen extra wachttijd na twee scatters.
- **Vieren**: x = uitbetaling / inzet (bij kopen / koopprijs). x ≤ 1: grijs bedrag, geen gloed, geluid `casino.terug` of stil;
  1-5 lijnen oplichten; 5-20 plus munten; 20-100 "Grote winst"; 100-500 "Megawinst"; vanaf 500 "Enorme winst". De viering
  blokkeert nooit: tik = klaar, Draai = klaar en meteen de volgende. Stapgeluiden zijn neutraal.
- **Geluid** (`geluid.js`): één `AudioContext`, één ruisbuffer van 1 s, alle geluiden gepland op de audioklok via
  `getOutputTimestamp()` met 100 ms vooruit; geen `setTimeout` voor geluid.
- **Resolutie**: `min(devicePixelRatio, 1,5)` op aanraakschermen, 2 op de computer, doek ≤ 0,5 MP telefoon. Is p90 van de
  frametijd in de eerste twee draaien boven 20 ms, dan één keer naar DPR 1 en de lichte stand.
- **Tafels** in DOM met een vaste set elementen; een kaart erbij is één element met `el.animate()` op `transform`.
  Hoogvlieger en roulette op canvas met de achtergrond op een aparte laag. Globale timers van het klikspel staan stil tijdens een ronde.
- **Toegankelijk**: na elke ronde een zin in een `aria-live`-gebied ("17 rood. Je krijgt €3.600 terug, netto plus €3.500.").

**Eisen** (telefoon 390 × 844, DPR 3, 4× CPU-vertraging; computer 2560 × 1440):

| Wat | Eis |
|---|---|
| Fps tijdens draai, tumbles, viering, vlucht, wiel, krassen | gemiddeld ≥ 58, p95 ≤ 20 ms, ≤ 1% frames boven 33 ms; bij 6× vertraging ≥ 50 fps |
| Lange frames (LoAF) tijdens een ronde | 0 boven 50 ms |
| Tik tot drukbeeld / tot beweging | ≤ 50 ms / ≤ 1 frame daarna |
| Stil scherm 5 s | 0 rAF-aanroepen |
| Lobby tot speelbaar spel | ≤ 300 ms warm, ≤ 1 s koud op 4G |
| Atlas bakken | ≤ 300 ms, geen stuk boven 30 ms, ≤ 4 MB telefoon, ≤ 12 MB computer |
| Heap na 50 draaien | ≤ +2 MB |
| Geluid tegen beeld bij landen | ≤ 20 ms |
| DOM-knopen spelscherm | ≤ 150 |
| Bundel `casino` | ≤ 140 KB brotli; geen `filter`, `ctx.filter`, `shadowBlur`, `backdrop-filter`, `setInterval`, `offsetWidth` |
| Server | `ronde` p95 ≤ 80 ms lokaal, motor p99 ≤ 10 ms |

---

## Raakvlakken

| Ontwerp | Ik heb nodig | Ik lever |
|---|---|---|
| 02 Techniek | spelgeld in centen; schemawijzigingen van §4.6 in migratie 001; servertijd; lidmaatschap van de server; long-poll; rem per account; `/api/test/zaad` | protocol, motoren per versie, `casino-sim` als `npm run casino:sim`, foutcodes |
| 01 Economie | U(r) en I(r) in code (`uTabel.js`); dagwissel 05:00; casinorij van de menukaart wordt ×1 / ×1,25 / ×1,5; witwasroute 3 wordt Fiches wisselen; rekening `fiches` weg | casino als put die met U meegroeit, kleur volgt het geld, bronnen rad, uitdaging en toernooi |
| 03 UI | spelschil, tokens, `geluid.js`-kanaal Casino, winstregel, woordenlijst | lobby en schermen per spel, covers, teksten |
| 05 Stad | casinogebouw en kiosk als plek | dezelfde casinomodule als overlay; krasloten bij de kiosk |
| 06 Kleding | | geen opslag op casinowinst uit kleding (`luckBonus` weg) |
| 08 Website | registratie met geboortemaand en -jaar; eindredactie | `casino-data.js` voor `/casino` en `/casino/<spel>`; teksten A tot I van A07; oude adressen van geschrapte spellen naar `/casino` (301) |

## Bouwvolgorde

1. **Regels en data** (3 dagen): `gedeeld/casino/casino-data.js` uit `params.js`, `rng.js`, motoren uit `slots-motor.js` en de
   tafels naar `gedeeld/casino/<spel>/v1.js`, `poker.js`; `scripts/casino-sim/` met `npm run casino:sim`.
2. **Server** (7): `server/lib/casino.js`, `routes/casino.js`, `taken/casino-af.js`, migratie; tests `tests/server/casino-*.test.js`.
3. **Browser-kern** (6): `klik/src/casino/{kern,geluid,bord}.js`, spelschil.
4. **Lobby, verantwoord spelen, statistieken, kaart en uitdagingen** (12): `lobby.js`, `grenzen.js`, `stats.js`, `eerlijk.js`,
   `kaart.js`, covers.
5. **Spellen** in deze volgorde: Roulette (5), Suikerbaron (6, eerste canvasslot), Gouden Draak (5), Visdief (4 + 2 rekenwerk),
   Blackjack (5), Hold'em (3), Mijnenveld (2), Hoogvlieger (5), Krasloten (3), Rad (2). Per spel `spel-<naam>.js` en css.
6. **Prestatiemeting en storingstests** (3), dan de lanceringsrun `alles.js --groot`.
7. **Eerste update**: Videopoker (2), Baccarat (2), Weektoernooi (4, met `casino_week`).
8. **Opruimen**: weg `pages/{casino,caskaart,kluiskraker,visdief,draak,zoetebuit,tafels,holdem,roulette,munt,mines,vlucht,skins}.js`,
   `slot.js`, `zoet.js`, `vis.js`, `draak.js` uit `public/js`, casinodelen van `state.js` en `witwas.js`, `luckBonus` in `look.js`.

Samen 73 bouwersdagen voor de lancering, 81 met de eerste update.

## Hoe we testen dat het af is

1. `npm run casino:sim` eindigt met "Alle regels kloppen": elke RTP 94% tot 99,6%; Visdief en Draak 96,00 ± 0,05 exact;
   Suikerbaron binnen 3 standaardfouten van 96% (lanceringsrun: ± 0,1); kopen niet beter dan draaien; motor tegen rekenmodel
   binnen 4 standaardfouten; kaartmaker zonder fouten en bijna-prijzen; Hoogvlieger exact en een script wint 0%; verlies per
   uur ≤ 0,75 × uurinkomen.
2. Motoren: vast zaad geeft dezelfde 10.000 rondes in Node, Chromium, Firefox en WebKit; grep in `gedeeld/casino/spellen/`
   vindt geen `Math.random`, `Date.now`, `Math.exp`, `Math.log`, `Math.pow`, `**` of `sort(`; alle gewichten en `h` zijn hele
   getallen; voor elke inzet uit de ladder is elke uitbetaling een heel aantal centen (Mijnenveld: `floor`).
3. Handwaardering: alle 2.598.960 handen van 5 kaarten (4 / 36 / 624 / 3.744 / 5.108 / 10.200 / 54.912 / 123.552 / 1.098.240 /
   1.302.540); 7 kaarten (133.784.560) in de lanceringsrun; randgevallen uit A04 §5.
4. Blackjack: tabeltests van A02 §4.2 (3:2 op €5 is €12,50 terug, opgeven geeft de helft, gesplitste azen één kaart, geen
   opgeven na splitsen); Spiekbriefje gelijk aan `bj-strategie.json` en verandert niet als de dichte kaart verandert.
5. Geen geheimen: Playwright speelt blackjack, videopoker, Hold'em, Mijnenveld en Hoogvlieger en vindt in geen enkel antwoord
   (ook 409, 429, 500 en `wacht`), geen kop en niet in `window` een bom, dichte kaart, reservekaart, dealerkaart, turn, river of
   knalpunt zolang de ronde open is.
6. Idempotent: zelfde `ronde_id` drie keer is één afschrijving; andere inzet onder dezelfde id `id_anders`; 121 s oud `verlopen`;
   50 slotverzoeken tegelijk geven nonces 1 tot 50 zonder gat; twee keer Mijnenveld tegelijk: één 200, één 409.
7. Storing per spel (A09 §3.5): verbinding weg na de tik en terug geeft dezelfde uitslag en één afschrijving; verversen midden in een
   ronde en midden in een bonus geeft dezelfde stand en verraadt de bonus niet in het saldo; tweede tab krijgt het slot.
8. Hoogvlieger met nepklok (c = 2,41): uit op `tKnal + W − 1 ms` met x = 2,40 wint; op `tKnal + W + 1 ms` verliest; `x_gezien`
   boven `m(t_a)` wordt teruggezet; `wacht` antwoordt niet vóór `tKnal + W`; een script dat `wacht` afwacht wint 0 van 10.000.
9. Kleur: 10⁶ rondes met gemengde inzet, verdubbelen en splitsen: nooit `uit_wit > uit × inzet_wit / inzet`; afstemming per
   kleur tot op de cent na 200.000 API-rondes per spel.
10. Grenzen: inzet boven het maximum, onder 18, casino uit, in pauze, boven dagwinst of dagverlies, te snel, beide kanten bij
    baccarat: de juiste foutcode en een ongewijzigd saldo.
11. Gelijk: een gratis account en een High roller met hetzelfde zaad krijgen dezelfde uitkomsten en uitbetalingen (bij gelijke inzet).
12. Vieren: in alle speltests wordt nooit een winstgeluid of -beeld gelogd bij uitbetaling ≤ inzet (bij kopen: koopprijs);
    de laatste rol stopt nooit later dan het vaste ritme; de rij naast het venster bevat nooit een scatter.
13. Prestaties: de eisen van §10 in `tests/prestatie/casino-*.spec.js` met CDP-vertraging; één keer per mijlpaal met de hand op
    een middenklasse Android.
14. Teksten: geen "—", geen woorden uit de Engelse lijst (free spins, cashback, side bets, hit, stand), overal "je".
15. `/verhaal` werkt nog (rooktest uit de koers).

## Vragen voor de eigenaar

1. Mag het casino 73 bouwersdagen kosten voor de lancering (twee bouwers ±7,5 weken), met Videopoker, Baccarat en het
   weektoernooi 2 tot 3 weken later? Anders gaat ook Visdief naar de eerste update.
2. Snelheid 3× en overslaan voor iedereen (B1) maakt rondes korter dan echte casino's toestaan. Akkoord, met de ondergrens van
   1 s per ronde?
3. Automatisch spelen hooguit 25 rondes voor iedereen. Akkoord, of een ander getal?

## Bezwaar tegen de koers

Geen. Wel een aanscherping die ook in versie 1 stond: "het casino krijgt zijn toeval van de server" (koers 2.5) is niet genoeg;
de server boekt ook inzet en uitbetaling en houdt alles wat geheim is bij zich. En koers 2.6 noemt hele euro's niet, maar
ontwerp 01 en 02 doen dat wel: het casino heeft centen nodig (bespreking §22, punt 1).
