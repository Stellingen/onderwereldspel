# 03 · Casino (klikspel): inventaris en beoordeling

Doorgelicht op 10 december 2026, alleen gelezen en doorgerekend; er is geen code veranderd.
Bestanden: `public/js/pages/{casino,caskaart,kluiskraker,visdief,draak,zoetebuit,tafels,holdem,roulette,munt,mines,vlucht}.js`,
motoren `public/js/{slot,vis,draak,zoet,zoet-art}.js`, kern in `public/js/state.js` (betalen, verdenking, cashback),
`public/js/pages/witwas.js` (controle en ban), css `public/css/{style,draak,zoet}.css`.
Het casino werkt alleen met virtueel spelgeld (`casNote`, `pages/casino.js:3`).

Eigen controles (scripts in de scratchpad, niet in de repo):
- RTP van de vier slots met de echte motoren in Node (2 tot 3 mln. spins per lidmaatschap, Kluiskraker 600.000).
- Hoogvlieger: 100.000 vluchten per lidmaatschap met `avPlan` uit `pages/vlucht.js`.
- Side bets exact (21+3, Pair Plus) of met 400.000 handen (6-Card Bonus) in Python.
- De simulaties waar README en code naar verwijzen (`sim9.js`, `visim2.js`, `draaksim3.js`, `avsim4.js`, `aa7.js` in `/tmp`)
  staan **niet** in de repo. De claims zijn dus niet na te spelen zonder ze opnieuw te schrijven.

---

## 0. Samenvatting in tien punten

1. Elf spellen: 4 slots (Kluiskraker, Visdief, Suikerbaron, Gouden Draak), 3 "snel spel" (Mines, Hoogvlieger, Dubbel of niks),
   4 tafels (Blackjack, Three Card Poker, Texas Hold'em, Roulette). Daarnaast hangen Wapenkisten/Wapenkluis (VIP/HR) als tabblad in
   het casino (`pages/skins.js:230`).
2. Alle uitkomsten worden **in de browser** bepaald en direct op `S.cash` verrekend. De server controleert niets aan casino-uitslagen;
   `checkJump` gebruikt juist `stats.won` om geldsprongen te *verklaren* (`server.js:163-170`). Wie de console opent, wint wat hij wil.
3. Daarbovenop lekken verborgen gegevens: de slot-seed staat volledig in de spelstand (vooruit te rekenen, gratis te wisselen),
   de bommen van Mines staan in `S.mines.mines`, de dichte kaart en de rest van de schoen staan in `bt`/`tp`/`th` en in `S.tbRun`.
4. De wiskunde van de slots klopt met wat er beloofd wordt (eigen simulatie binnen ±1%). Bonus kopen geeft bij Visdief
   ±6 procentpunt meer RTP dan gewoon draaien.
5. **Dubbel of niks heeft 0% huisvoordeel** en telt mee voor de casinokaart en voor witwassen. Daarmee is het een gratis
   witwasmachine (tot ±€15 mln. per minuut voor een High roller met Zwarte kaart) en een gratis manier om de kaart op te bouwen.
6. **Cashback tilt een paar spellen boven 100%**: Mines (99,2% + tot 1,125% = ±100,3%) en Texas Hold'em (huisvoordeel ±0,8% per
   ingezette euro, cashback tot 1,125%). Het plafond `CC_CBMAX` dekt alleen Blackjack en de munt af.
7. Uitbetalingen zijn niet begrensd ten opzichte van de rest van de economie: inzet tot €1 mln., Visdief max 10.000× = €10 mld.
   per ronde; de munt tot ×1.024.
8. Sterk: Roulette, Blackjack, Suikerbaron, Visdief, Kluiskraker (inhoudelijk), Mines (spel). Zwak: Hoogvlieger (geen keuze,
   gemiddeld 33 s per vlucht, RTP 88%), Dubbel of niks (economie), Kluiskraker op de telefoon (100 vakjes van ±33 px).
   Dubbel: Kluiskraker en Suikerbaron zijn allebei tumble-slots met scatterbetaling, bonus kopen 100× en max 5.000×.
9. Prestaties: Kluiskraker bouwt per tumble ±650 DOM-knopen opnieuw op (plus een kopie van het oude bord), met `will-change` en
   `drop-shadow` op elke cel; Visdief en Draak animeren `filter: blur()` op tot 150 cellen. Grootste risico op haperen op telefoon.
10. Voorstel: uitslagen naar de server (eigen RNG met verborgen serverseed), één casinokern voor betalen/verrekenen/hervatten,
    vier slots terug naar drie, Hoogvlieger ombouwen tot echt crashspel, munt met huisvoordeel of schrappen, blackjack houden,
    erbij: dagelijks rad, krasloten, videopoker, wedden op straatraces.

---

## 1. Per spel: regels, inzet, uitbetaling, RTP, uitkomst, spelstand, verversen

### 1.0 Gemeenschappelijke kern (geldt voor alle spellen)

| Onderdeel | Werking | Bewijs |
|---|---|---|
| Betalen | `S.casPay`: Automatisch (eerst zwart, dan wit), Alleen wit, Alleen zwart. `casCash()` = speelbaar saldo min `window.slotPending` | `state.js:113-117` |
| Wit/zwart | Op de casinopagina verlaagt een uitgave het zwarte geld níet automatisch (`zwCasino()`); `zwCasinoRound` haalt de inzet daarna van het zwarte geld af. Winst is altijd wit | `state.js:96-99`, `state.js:142-146` |
| Verdenking | per ronde met zwart: (inzet/limiet ×35 + 0,04) × spel × lidmaatschap × ogen × kaart; −4%/min in het casino, −8%/min elders; 100% = ban | `state.js:110-112`, `state.js:142-146`, `pages/witwas.js:203-206` |
| Na elke ronde | `casinoRound(stake,pay,game,later)`: verdenking, speeltijd, sessie, kaartvoortgang, cashback, opslaan | `state.js:338` |
| Cashback | `CB_RATE` per spel × `ccCbF` (kaart 0 tot 1,25 + lidmaatschap 1 of 1,5, max 2,25; Blackjack max 1,5, munt 0) | `state.js:312`, `pages/caskaart.js:25`, `pages/caskaart.js:49` |
| Casinokaart | 6 kaarten, voortgang per soort (slots, snel, tafels), bepaalt max. inzet, speeltijd, pauze, cashback, `eye` | `pages/caskaart.js:8-14`, `:19-20`, `:51-56` |
| Geluksdobbelsteen | % extra op slotwinst, niet bij bonus kopen, per keer max de prijs van de dobbelsteen | `pages/look.js:236-241` |
| Rang | casino vanaf Loopjongen, slots vanaf Dief; lopende bonus mag altijd af | `pages/casino.js:6-8` |
| Politie | als je gezocht bent: elke `act.*` 20% kans op een controle in het casino | `actions.js:96-98` |

### 1.1 Kluiskraker (cluster-slot 10×10)

- **Regels**: 9 symbolen + loper (wild) + kluis (scatter) + Gouden baar. Cluster vanaf 5 aaneengesloten (horizontaal/verticaal),
  tumbles, vakjes worden gemarkeerd en daarna x2, x4 … x4096 (`slot.js:1-24`, `:99-116`, `:143`).
- **Bonus**: 3/4/5 kluizen = 10/12/14 free spins, 6+ = superbonus (8 spins, meer lopers, één baar = max win). Kluizen betalen zelf
  5×/10×/25×/100× (`slot.js:61-68`). In de gewone bonus blijven baren liggen; 3 baren = max win (`slot.js:166`). Vakjes uit de
  winnende spin gaan mee (`carry`, `slot.js:175`).
- **Bonus kopen**: 100× inzet, 3 gegarandeerde kluizen, 8 vakjes op x2, vangnet min. 20× (`slot.js:57`, `:181-183`).
- **Uitbetaling**: `b` per symbool (0,35× tot 4,5× bij 5) × `CURVE` per grootte (1 tot 150) (`slot.js:29-41`). Basisspel ×`VIP_KT`
  (1 / 0,966 / 0,89), bonus ×0,846 (`slot.js:47`, `:54`). Max win 5.000× (`slot.js:27`).
- **Inzet**: €10 tot max van de kaart, lijst tot €1 mln. (`pages/kluiskraker.js:3-9`).
- **RTP** (eigen sim, gewoon, 600.000 spins): **91,9%**, bonus 1 op 412; gekocht (30.000): **92,9%**. Belofte in het spel 92,5% / 93%
  (`pages/kluiskraker.js:65`). Binnen de ruis. VIP/HR volgens code 94 / 95,5%.
- **Uitkomst**: `SLOT.seedRng(seed.s + ':' + seed.c + ':' + n)` (`pages/kluiskraker.js:379`), seed met `crypto.getRandomValues`
  (`:117-118`). Geld wordt meteen verrekend, de animatie toont alleen wat al vaststaat (`:382-395`).
- **Spelstand**: `S.kkSeed` (s, c, n, tellers), `S.kkHist` (100 rondes), `S.slotRun` bij een bonus, `S.slotSpd`.
- **Verversen**: basisspin al verrekend, animatie weg. Bonus: `S.slotRun` + seed → `kkResumeRun` speelt verder vanaf `at`
  (`pages/kluiskraker.js:363-368`, `:325`). Klopt de herberekening niet (na een update van de motor), dan alleen een melding.

### 1.2 Visdief (5×4, 20 lijnen)

- **Regels**: lijnwinst 3/4/5 van links (`vis.js:18-30`, `:60-65`). Boei = scatter, max één per rol; 3/4/5 = 10/12/15 free spins
  (`vis.js:43`). In de bonus heeft elke vis een waarde (0,5× tot 1.000×); een Visdief (wild) pakt alle vissen (`vis.js:35`, `:76-77`).
  Elke 4 Visdieven een nieuwe ronde van 10 spins met ×2, ×3, ×10 (`vis.js:43`, `:73`).
- **Bonus kopen**: 66× (`vis.js:44`). Max win 10.000× (`vis.js:17`).
- **RTP** (eigen sim, 3 mln.): gewoon **91,6%** (bonus 1 op 200), HR **96,9%** (1 op 141); gekocht **97,5%**.
  Spel en lobby beloven ±92% (`covers.js:6`). **Bonus kopen is voor een gewone speler 6 procentpunt beter dan draaien**.
- **Uitkomst/spelstand/verversen**: zelfde opzet als Kluiskraker, seed `vis:` (`pages/visdief.js:263-268`), `S.vdSeed`,
  hervatten vanaf `at` (`pages/visdief.js:249-254`, `:229`).

### 1.3 Suikerbaron (6×5, uitbetaling overal)

- **Regels**: 8+ gelijke snoepjes waar dan ook, banden 8-9/10-11/12-14/15+ (`zoet.js:15-28`), tumbles (`zoet.js:57-66`).
  4+ lolly's = 10 free spins, lolly's betalen 3×/5×/100× (`zoet.js:33-36`). In de bonus kauwgomballen ×2 tot ×1.000, opgeteld en
  keer de winst van die spin (`zoet.js:35`, `:67-69`). 3 lolly's in de bonus = +5 spins.
- **Bonus kopen**: 100×, altijd 4 lolly's (`zoet.js:37`, `:79`). Max win 5.000×.
- **RTP** (eigen sim, 2 mln.): gewoon **95,0%** (1 op 331), HR **96,5%** (1 op 252); gekocht **95,2%**. Belofte 95 / 96 (`pages/zoetebuit.js:20`).
- **Uitkomst/spelstand/verversen**: seed `zoet:` (`pages/zoetebuit.js:231-236`), `S.zbSeed`, hervatten vanaf `at`
  (`pages/zoetebuit.js:217-222`).

### 1.4 Gouden Draak (5×3, 20 lijnen, twee bonussen)

- **Regels**: parel (wild) op rol 2-4, gong (scatter) op rol 1/3/5 (`draak.js:2-6`, `:45-52`). 3 gongs = 10 free spins met een
  reuzensymbool van 3×3 in het midden (`draak.js:70-79`). 6+ munten = Muntenbonus (hold & win, 3 spins, plakken, alle 15 vol = Mega)
  (`draak.js:81-86`). Jackpots Mini 10×, Minor 25×, Major 100×, Mega 5.000× (`draak.js:38`).
- **Bonus kopen**: free spins 54×, munten 42× (`draak.js:40`). Lidmaatschap: meer gongs, munten en jackpots (`draak.js:32-43`).
- **RTP** (eigen sim, 3 mln.): gewoon **91,6%** (een van beide bonussen 1 op 127), HR **95,5%**; kopen free spins **94,0%**, munten **94,1%**.
  Tegenstrijdig commentaar: `draak.js:13` zegt kopen ±94%, `draak.js:14` zegt ±96%.
- **Uitkomst**: seed `draak:` (`pages/draak.js:250`), `S.drSeed`.
- **Verversen**: **fout**: hervatten speelt de hele bonus opnieuw vanaf spin 1. `S.slotRun.at` telt wel op (`pages/draak.js:219`),
  maar `drResumeRun` geeft `true` mee in plaats van de spin (`pages/draak.js:240`) en `drPlay` loopt altijd vanaf het begin
  (`pages/draak.js:218`). Geen geldfout (al verrekend), wel dubbel kijken. Gouden Draak ontbreekt ook in de README-tabel (`README.md:378`).

### 1.5 Mines (5×5)

- **Regels**: 1 tot 24 bommen (standen 3/5/10/15/20/24), elk veilig vakje verhoogt de multiplier, uitcashen wanneer je wilt
  (`pages/mines.js:1-12`).
- **Uitbetaling**: multiplier = RTP × 1/kans, afgerond naar beneden op 0,01, uitbetaling naar beneden op hele euro's
  (`pages/mines.js:16`, `:63`). RTP = 95,5% + 0,15% per bom + 0,4% per extra vakje, max 99,2% (`pages/mines.js:7-8`).
  Max 10.000×. README zegt nog "98% van de echte kans, RTP 98%" en "24,5×" (`README.md:426`); de code geeft 24,77×.
- **Uitkomst**: bommen bij de start geschud met `crypto` (`pages/mines.js:53-57`).
- **Spelstand**: `S.mines = {bet, m, mines:[…], open, st, …}`. **De posities van de bommen staan in de spelstand** (`pages/mines.js:57`).
- **Verversen**: het spel staat er nog, zelfde bommen.

### 1.6 Hoogvlieger (vluchtspel)

- **Regels**: vliegtuig stijgt op en glijdt naar zee; plusjes en ×2 tot ×5 stoten omhoog, een bom halveert en duwt omlaag;
  landen op een dek = inzet × multiplier, anders alles kwijt (`pages/vlucht.js:1-9`, `:37-40`). Cap ×250. Geen enkele keuze tijdens de vlucht.
- **RTP** (eigen sim, 100.000 per lidmaatschap): gewoon **87,8%**, landt 23,1%; gemiddelde vlucht **32,8 s** op 1×.
  VIP/HR 93,6 / 92,7% (ruis ±2,5% door de ×250-staart; code belooft 91,5 / 96%, `pages/vlucht.js:9`).
- **Uitkomst**: hele vlucht vooraf doorgerekend met `crypto` (`pages/vlucht.js:21`, `:150`), direct verrekend (`:152`).
- **Spelstand**: `S.avHist` (14). **Verversen**: al verrekend, animatie weg.

### 1.7 Dubbel of niks (munt)

- **Regels**: kies kop of munt, win = pot ×2, dan pakken of doorgooien, max 10 keer (×1.024) (`pages/munt.js:1-4`).
- **RTP 100%**, geen huisvoordeel, cashback 0 (`state.js:312`).
- **Uitkomst**: `crypto` bit (`pages/munt.js:54`). **Spelstand**: `S.coin` (lopende pot), `S.cfStats`.
- **Verversen**: pot blijft staan. Maar bij verlies wordt `casinoRound` pas na de animatie aangeroepen (`pages/munt.js:66`):
  ververs je tijdens de worp, dan telt het verlies niet mee voor kaart en verdenking en blijft het zwarte geld ongemoeid.

### 1.8 Blackjack

- **Regels**: 6 kaartspellen, dealer staat op soft 17, dealer kijkt bij aas/10, BJ 3:2, verdubbelen op 2 kaarten (ook na splitsen),
  één keer splitsen, gesplitste azen één kaart, geen verzekering en geen overgeven (`pages/tafels.js:52-54`, `:85-92`, `:104-113`,
  `:259`, `:266-267`). Schudden bij <78 kaarten (75% penetratie, `:54`).
- **Inzet**: €50 tot kaartlimiet (Basis €1.000; HR-tafel tot €500k) (`pages/tafels.js:5`, `pages/caskaart.js:20`).
- **Side bets**: Perfect Pairs 27/12/6 → RTP **97,1%** (berekend); 21+3 100/40/30/10/5 → RTP **95,4%** (exact, 6 decks).
- **RTP hoofdspel**: geschat **±99,55%** (huisvoordeel ±0,45% voor deze regels met perfecte strategie).
- **Uitkomst**: `Math.random` Fisher-Yates (`pages/tafels.js:15-16`), niet `crypto` zoals de rest.
- **Spelstand / verversen**: `S.tbRun` met de **hele tafel inclusief schoen en dichte kaart** (`pages/tafels.js:130`), herstel per fase
  (`:131-135`). Inzet is al afgeschreven bij het delen (`:254`).

### 1.9 Three Card Poker

- **Regels**: ante/play (play = ante), dealer speelt vanaf vrouw-hoog, ante-bonus 5/4/1 altijd (`pages/tafels.js:163`, `:209-220`).
  Pair Plus 40/30/6/3/1 en 6-Card Bonus 1000/200/50/25/20/10/5 (`pages/tafels.js:161-163`). Eén deck, elke hand nieuw geschud (`:272`).
- **RTP**: ante/play ±96,6% van de ante (bekend 3,37%; ±2% per ingezette euro). **Pair Plus 92,7%** (exact; flush betaalt 3 in plaats
  van de gangbare 4). **6-Card Bonus ±89,4%** (400.000 handen, ±0,3%). Dat zijn de duurste inzetten van het hele casino.
- **Spelstand / verversen**: als Blackjack (`S.tbRun`, `pages/tafels.js:136-138`). In de fase "decide" staan de kaarten van de dealer al in `tp.d`.

### 1.10 Texas Hold'em (Casino Hold'em)

- **Regels**: ante, 2 kaarten + flop, meespelen = 2× ante of passen; dealer speelt vanaf een paar vieren; ante-tabel
  100/20/10/3/2/1 (`pages/holdem.js:1-10`, `:27-37`). AA Bonus over 7 kaarten 200/60/40/8/6/4/2 (`pages/holdem.js:10`).
- **RTP**: ante/call huisvoordeel ±2,16% van de ante, ±0,8% per ingezette euro; AA Bonus **±91,4%** (nagerekend met bekende
  7-kaartkansen, klopt met `pages/holdem.js:6`).
- **Uitkomst**: `Math.random`, één deck per hand (`pages/holdem.js:41`, `:111`). In "decide" liggen `th.d` en de turn/river (bovenop `th.shoe`) al vast.
- **Verversen**: `S.tbRun` (`pages/tafels.js:139-141`).

### 1.11 Roulette (Europees)

- **Regels**: alle binnen- en buiteninzetten plus wielgroepen (Buren van nul, Overkant, Weesjes, Nulspel), ongedaan maken, wissen,
  verdubbelen, herhalen (`pages/roulette.js:13-40`, `:149-166`). Uitbetaling inzet × 36/aantal getallen (`:170`).
- **RTP 97,3%** voor elke inzet; met cashback (1% × tot 2,25) **tot 99,55%**.
- **Limieten**: per nummer en buiten van de kaart (`pages/roulette.js:8-9`); `RL_LIMITS` op rang is dode code (`:6`).
- **Uitkomst**: `crypto % 37` (`pages/roulette.js:169`), direct verrekend; sessie pas bij de uitslag (`casPend`).
- **Verversen**: al verrekend, wiel en uitslag weg; `S.casPend` blijft hangen tot de volgende roulettespin (`state.js:135`).

---

## 2. Lobby, navigatie, limieten en lidmaatschap

- **Lobby** (`pages/casino.js:37-52`): kop, waarschuwing als je gezocht bent, paneel van de casinokaart (ingeklapt, onthouden in
  `localStorage`, `pages/caskaart.js:93-94`), een knop "Je bonus loopt nog", Wapenkisten (VIP/HR), en drie groepen banners: Slots
  (groot), Snel spel, Aan tafel. Illustraties uit `covers.js` (gedeeld met de website). Op slot: "Vanaf <rang>".
- **In een spel**: balk met "Alle spellen", een uitklapper met de spelnaam en een tabbalk met alle 11 spellen plus Wapenkisten
  (`pages/casino.js:35`). Wisselen kan niet tijdens een lopende ronde, wel tijdens een slotbonus (die pauzeert) (`pages/casino.js:68-69`).
- **Toegang**: rang Loopjongen voor het casino, Dief voor slots (`pages/casino.js:6-8`); ban- en pauzescherm (`:20-28`).
- **Limieten per kaart** (zonder lidmaatschap; `pages/caskaart.js:8-14`):

| Kaart | Nodig (slot/snel/tafel) | Slots | Snel | Tafel | Side | Roulette nr. | Speeltijd / pauze | Cashback-factor |
|---|---|---|---|---|---|---|---|---|
| Basis | | €500 | €500 | €1.000 | €50 | €500 | 30 / 15 min | 0 |
| Brons | 30k/20k/50k | €2.500 | €2.500 | €5.000 | €250 | €2.500 | 45 / 12 | 0,25 |
| Zilver | 150k/100k/250k | €10k | €10k | €20k | €1k | €10k | 60 / 10 | 0,5 |
| Goud | 750k/500k/1,25M | €50k | €25k | €50k | €5k | €40k | 90 / 8 | 0,75 |
| Platina | 3,6M/2,4M/6M | €200k | €100k | €100k | €20k | €100k | 150 / 6 | 1 |
| Zwart | 18M/12M/30M | €500k | €250k | €150k | €50k | €250k | 240 / 5 | 1,25 |

- **VIP / High roller bovenop de kaart** (`pages/caskaart.js:19-20`, `state.js:312-322`, `state.js:111`):
  limieten slots ×1,5/×2, snel ×2/×4 (max €1 mln.), tafel ×1,25/×1,5 (max €150k; HR-tafel tot €500k), speeltijd ×1,5/×2,
  pauze ×0,8/×0,6, cashback +1/+1,5, verdenking ×0,65/×0,35, ban 20/10 min in plaats van 30. **Betere RTP** in alle slots en
  Hoogvlieger (bonus vaker; zie tabel in 6). Hoogvlieger dekken 5/10% langer (`pages/vlucht.js:14`).
- Wie zonder lidmaatschap speelt, ziet in de casinobalk "VIP: cashback en vaker bonus" (`ui.js:349`). Het verschil VIP/HR is in het
  casino al een duidelijke ladder, wat past bij de wens van de eigenaar (HR = large).

---

## 3. Kwaliteit per spel

| Spel | Oordeel | Sterk | Zwak |
|---|---|---|---|
| Roulette | **Sterk** | Echt wiel op canvas met rollende bal, volledige tafel, wielgroepen, ongedaan maken, schermlezer-teksten (`pages/roulette.js:21-33`), alleen het geraakte vak hertekenen | 6,5 s per draai zonder snelheidsknop (`:177`) |
| Blackjack | **Sterk** | Echte regels, bonnetje per vak, rode knoppen met reden, HR-tafel, kaarten schuiven in | `render()` van de hele pagina per kaart (`pages/tafels.js:256`), geen verzekering/overgeven, Engelse knoplabels (hit/stand) als subtitel |
| Suikerbaron | **Sterk** | Eigen tekeningen in één stijl (`zoet-art.js`), spanning na 3 lolly's, kauwgombal-optelling, inzetraster met bonusprijs | Inhoudelijk een tweede tumble-slot naast Kluiskraker |
| Visdief | **Sterk** | Duidelijk thema, rondes ×2/×3/×10 geven spanning, winlijnen als vislijn | Bonus kopen veel gunstiger dan draaien; blur-animatie op alle rollen |
| Kluiskraker | **Goed, te zwaar** | Diepste mechaniek (vakjes, baren, superbonus), kluisdeur-intro, geschiedenis | 10×10 op telefoon: vakjes ±33 px, label "Loper" 8 px (`style.css:234`); traagste slot om te renderen; uitleg in lange alinea's (`pages/kluiskraker.js:107-112`) |
| Gouden Draak | **Goed, onaf** | Twee bonussen, jackpotladder, eigen stijl | Hervatten speelt alles opnieuw; ontbreekt in README en in `casBusy` |
| Mines | **Goed** | Snel, duidelijk, telefoonbalk onder het veld (`pages/mines.js:29-34`) | Oplopende RTP per vakje is ongebruikelijk en moeilijk uit te leggen; bommen zichtbaar in de stand |
| Three Card Poker | **Redelijk** | Dealer draait één voor één om, bonnetje | Pair Plus 92,7% en 6-Card ±89,4%: te duur ten opzichte van de rest |
| Texas Hold'em | **Goed** | Juiste Casino Hold'em-regels, AA Bonus toont "Nu …" | Zelfde render-aanpak als BJ |
| Hoogvlieger | **Zwak** | Mooie canvas-scène, natuurkunde | Geen keuze, gemiddeld 33 s per vlucht, laagste RTP (88%), staat bij "Snel spel" maar is het traagste spel |
| Dubbel of niks | **Zwak (economie)** | Nette 3D-munt, eerlijk | 0% huisvoordeel, max ×1.024: breekt witwassen en kaartvoortgang (zie 6) |

Algemeen:
- **Geluid**: alles met Web Audio gegenereerd, per slot een eigen palet (`sfx.js`), aan/uit-knop per slot. Goed en licht.
- **Snelheid**: slots en Hoogvlieger 1×/2×/3× (`pages/kluiskraker.js:13-23`); `prefers-reduced-motion` zet de slots op de snelste stand.
  Tafels gebruiken vaste wachttijden (`pages/tafels.js:143`). Een bonus kan niet worden overgeslagen, alleen versneld.
- **Telefoon**: vaste inzet- en draaiknop onderin bij de slots, compacte casinobalk (README 698). Op 320 px zijn Kluiskraker en de
  receipts van de tafels krap.
- **Teksten**: grotendeels gewoon Nederlands. Wisselend "u" en "je": het banscherm zegt "U bent verbannen" (`pages/casino.js:25`),
  de rest tutoyeert. Veel Engelse casinotermen (free spins, max win, cash out, side bets, hit/stand) voor de tekstronde.
- **Dode of verouderde code**: oude blackjack `bjView`/`handVal`/`cardHtml` (`pages/casino.js:58-65`) en `act.bjDeal…bjEnd`
  (`actions.js:82-91`); `kkTurbo` (`pages/kluiskraker.js:201`); `RL_LIMITS` (`pages/roulette.js:6`); commentaar "side bets €10 tot
  €50 per rang" (`pages/tafels.js:2-3`); `trainwreck` geeft geen hogere inzet meer (`pages/kluiskraker.js:7-9` gebruikt alleen `casMax`),
  terwijl README dat nog belooft (`README.md:293`); README beschrijft nog "te lang spelen valt op" terwijl `czTimeSus` 0 teruggeeft (`state.js:129`).

---

## 4. Prestaties

| Plek | Wat | Risico op telefoon | Bewijs |
|---|---|---|---|
| Kluiskraker bord | 100 cellen met inline-SVG (±4 elementen) + 100 vakjes; per tumble `innerHTML` van het hele bord; bij een nieuwe spin een **kloon** van het oude bord ernaast (±1.400 knopen tegelijk) | **Hoog** | `pages/kluiskraker.js:41`, `:218`, `:257-263` |
| Kluiskraker css | `will-change: transform` op elke cel (100 lagen) plus `drop-shadow` op elke SVG en oneindige glow op winnende cellen | Hoog (geheugen, GPU) | `style.css:226-230`, `:527` |
| Vonken | 3 elementen per geraakt vakje per tumble (uit bij 3×) | Middel | `pages/kluiskraker.js:236-239` |
| Visdief/Draak rollen | per rol tot 38 cellen met `filter: blur(2px)` in de keyframes (blur is niet te composeren) | **Hoog** op oudere Android | `pages/visdief.js:159-170`, `pages/draak.js:139-140`, `:180-181` |
| Draak reuzensymbool | `setInterval` die `innerHTML` vervangt tijdens het rollen | Middel | `pages/draak.js:146` |
| Tafels | `render()` = hele `#view` opnieuw (incl. casinobalk) per kaart en per fiche | Middel | `main.js:3`, `pages/tafels.js:248`, `:256` |
| Roulette/Hoogvlieger | canvas per frame (6,5 s / 12-60 s), Hoogvlieger tekent alle items in beeld | Laag tot middel | `pages/roulette.js:181-187`, `pages/vlucht.js:122-144` |
| Timers | `setInterval` 1 s voor de kaarttijd (`pages/caskaart.js:97`) en 1 s voor ban/pauze (`pages/witwas.js:213`), los van de vele andere globale timers in het spel | Laag | |
| Backdrop-filter | blur op topbalk, dock en pop-ups (`style.css:1339`, `:1747`, `draak.css:182`) | Middel (in combinatie met bovenstaande) | |

Conclusie: de slots zijn het zwaarste deel van het klikspel. Een herbouw moet de borden tekenen op één canvas of met een vaste set
DOM-cellen waarvan alleen de inhoud en `transform` veranderen (geen `innerHTML` per tumble, geen `filter` in animaties, `will-change`
alleen tijdens de val).

---

## 5. Fouten en risico's (met bewijs)

### 5.1 Valsspelen via de console (kritiek voor een herbouw)

| # | Wat | Bewijs | Gevolg |
|---|---|---|---|
| C1 | Hele uitkomst en saldo in de browser; server legt geen uitslag vast en verklaart elke sprong met `stats.won` | `server.js:163-170` | `S.cash+=1e12; S.stats.won+=1e12` wordt niet eens gemeld |
| C2 | **Slot-seed volledig in de stand**: `S.kkSeed.s/.c/.n` (zelfde voor vd/zb/dr). Met `SLOT.playRound(SLOT.seedRng(s+':'+c+':'+n))` weet je de volgende uitslag; "Nieuwe seed" is gratis | `pages/kluiskraker.js:117-119`, `:379`, `:373` | Alleen hoog inzetten als de volgende spin een bonus is; RTP ver boven 100% zonder één regel aan te passen |
| C3 | Motoren zijn globaal en instelbaar: `SLOT.tune`, `VISD.tune`, `ZOET.tune`, `DRAAK.tune` | `slot.js:197-199`, `vis.js:90-93`, `zoet.js:84-90`, `draak.js:95-100` | `SLOT.tune({payk:100})` |
| C4 | Mines: bommen in `S.mines.mines` | `pages/mines.js:57` | Altijd tot 10.000× |
| C5 | Blackjack: dichte kaart en volgende kaarten in `bt.dealer[1]` en `bt.shoe`; ook in `S.tbRun` (opslag en server) | `pages/tafels.js:51`, `:130` | Perfecte beslissingen |
| C6 | Three Card Poker en Hold'em: kaarten van de dealer (en turn/river) liggen vast vóór je beslissing | `pages/tafels.js:273-275`, `pages/holdem.js:112-114` | Passen als je verliest, meespelen als je wint |

### 5.2 Uitbetaling, afronding en RTP

| # | Wat | Bewijs |
|---|---|---|
| R1 | **Cashback boven het huisvoordeel**: plafond `CC_CBMAX` alleen voor bj en coin; Mines 99,2% + 0,5%×2,25 = **±100,3%**; Hold'em ±0,8% voordeel per ingezette euro tegen tot 1,125% cashback (positief vanaf factor ±1,7: VIP+Goud, HR+Brons). Het commentaar belooft "altijd onder het huisvoordeel" | `pages/caskaart.js:24-25`, `:49`, `pages/mines.js:7-8`, `state.js:312` |
| R2 | Dubbel of niks 100% RTP, telt wel voor kaart en witwassen | `pages/munt.js:1`, `:66`, `:70` |
| R3 | Pair Plus betaalt flush 3:1 (92,7%), 6-Card ±89,4%: veel duurder dan de rest, zonder dat de speler dat ziet | `pages/tafels.js:163`, `:199` |
| R4 | Visdief bonus kopen 97,5% tegen 91,6% draaien: wie het weet, koopt alleen nog | `vis.js:42`, `:86` |
| R5 | Afronding: slots naar beneden op centen (`Math.floor(total*bet*100)/100`), Mines en Hoogvlieger naar beneden op hele euro's; altijd in het voordeel van het huis, geen fout | `pages/kluiskraker.js:382`, `pages/mines.js:63`, `pages/vlucht.js:150` |
| R6 | Max win in euro's onbegrensd: €1 mln. inzet × 10.000 (Visdief) = €10 mld. | `pages/kluiskraker.js:5`, `vis.js:17`, `pages/caskaart.js:20` |

### 5.3 Dubbel klikken, timing en hervatten

| # | Wat | Bewijs | Ernst |
|---|---|---|---|
| T1 | Dubbel klikken is overal goed afgevangen: `busy`/`phase`/`flipping`/`spinning` wordt synchroon gezet vóór de eerste `await` | `pages/kluiskraker.js:375-377`, `pages/tafels.js:252-255`, `pages/munt.js:49-60` | in orde |
| T2 | Draak hervat vanaf spin 1 | `pages/draak.js:218-219`, `:240` | laag |
| T3 | `casBusy` (voor ban en pauze) kent Suikerbaron en Gouden Draak niet: ban of einde speeltijd kan midden in een spin van die twee vallen | `pages/witwas.js:196` vs `pages/casino.js:68` | laag |
| T4 | Eén gedeelde `window.slotPending` en één `S.slotRun`: wissel je tijdens een gepauzeerde bonus naar roulette, Hoogvlieger of een andere slot, dan wordt de verborgen bonuswinst overschreven (verklapt de uitslag in je saldo) of gaat het hervatten van de eerste bonus verloren | `pages/casino.js:68`, `pages/roulette.js:172`, `:188`, `pages/vlucht.js:152`, `:168`, `pages/visdief.js:262`, `:268` | laag |
| T5 | Verversen tijdens een verloren muntworp: verlies telt niet voor kaart/verdenking en zwart geld blijft staan | `pages/munt.js:52`, `:66` | laag |
| T6 | Politiecontrole-wrapper slaat oude namen over (`bjHit`, `bjStand`…), niet de nieuwe (`btHit`…); `policeRaid` breekt alleen het oude `window.bj` af | `actions.js:96`, `state.js:299-302` | laag |
| T7 | Kaartvoortgang die over de drempel gaat, vervalt bij een nieuwe kaart (`C.p` op 0) | `pages/caskaart.js:52` | cosmetisch |
| T8 | `ccPanelHtml` zet tijdelijk `S.cc.lv` om om waarden te tonen; bij een fout halverwege blijft de verkeerde kaart staan | `pages/caskaart.js:74` | laag |
| T9 | Tafels gebruiken `Math.random`, de rest `crypto`; niet erg voor spelgeld, wel inconsequent | `pages/tafels.js:16` | cosmetisch |
| T10 | Op de casinopagina telt elke uitgave als wit (`zwCasino`): ook uitgaven die niets met het casino te maken hebben (borg, pinautomaat). Nu nog onschuldig omdat de bank `wit()` gebruikt, maar breekbaar | `state.js:96-99`, `pages/bank.js:70` | middel (ontwerp) |

---

## 6. Economie

**RTP per spel en lidmaatschap** (eigen sim waar vermeld, anders code/README), zonder cashback:

| Spel | Gewoon | VIP | HR | Bonus kopen | Cashback (max) |
|---|---|---|---|---|---|
| Kluiskraker | 91,9% (sim) | 94% | 95,5% | 92,9% (sim) | 0,5% × 2,25 |
| Visdief | 91,6% (sim) | 94% | 96,9% (sim) | 97,5% (sim) | 0,5% × 2,25 |
| Suikerbaron | 95,0% (sim) | 95,7% | 96,5% (sim) | 95,2% (sim) | 0,5% × 2,25 |
| Gouden Draak | 91,6% (sim) | 93,5% | 95,5% (sim) | 94,0 / 94,1% (sim) | 0,5% × 2,25 |
| Mines | 95,5 tot 99,2% | idem | idem | | 0,5% × 2,25 → **tot ±100,3%** |
| Hoogvlieger | 87,8% (sim) | ±91,5% | ±96% | | 0,5% × 2,25 |
| Dubbel of niks | **100%** | | | | 0 |
| Blackjack | ±99,55% | | | | 0,25% × 1,5 |
| Perfect Pairs / 21+3 | 97,1% / 95,4% | | | | idem |
| TCP ante/play | ±98% per euro | | | | 0,75% × 2,25 |
| Pair Plus / 6-Card | 92,7% / ±89,4% | | | | idem |
| Hold'em | ±99,2% per euro | | | | 0,5% × 2,25 → **boven 100%** vanaf factor ±1,7 |
| AA Bonus | ±91,4% | | | | idem |
| Roulette | 97,3% | | | | 1% × 2,25 → 99,55% |

**Kan het casino de economie breken?** Ja, op drie manieren:

1. **Gratis witwassen met de munt.** Met zwart geld spelen maakt winst wit (`state.js:105`, `:144`). De munt kost gemiddeld niets.
   De enige rem is de verdenking (`state.js:144`). Rekenvoorbeeld (gemiddelde stand van de ogen ±0,9):
   - Basis, €500 per worp: ±0,86% verdenking per worp, zakt 4%/min → ±4,6 worpen/min ≈ **€2.300 per minuut**, kosteloos.
   - VIP + Zwart, €500k: ±0,33% per worp → ±12/min ≈ **€6 mln. per minuut**.
   - HR + Zwart, €1 mln.: ±0,26% per worp → ±15/min ≈ **€15 mln. per minuut**.
   Andere witwasroutes (zaak, Ome Kees) hebben kosten en risico; het casino maakt die overbodig.
2. **Gratis kaartvoortgang.** De snel-spel-eis van elke kaart kan met de munt zonder verwacht verlies. Slots en tafels kosten wel
   wat: de hele weg naar Zwart vraagt ±22,5 mln. slotinzet ≈ €1 tot 1,8 mln. verwacht verlies. Dat is weinig vergeleken met de
   limieten die je ervoor krijgt (inzet €1 mln.).
3. **Variantie zonder plafond.** Met €1 mln. inzet: munt tot €1,024 mld. (1 op 1.024), Visdief max €10 mld., Kluiskraker en
   Suikerbaron €5 mld. Ter vergelijking: de duurste spullen in het spel kosten tientallen miljoenen (geldklem €30-75 mln.,
   `README.md:705-706`). Eén gelukstreffer zet iemand bovenaan de ranglijst op vermogen; omdat de munt geen huisvoordeel heeft, kost
   het proberen gemiddeld niets. Positieve verwachting bestaat bovendien al bij Mines en Hold'em met hoge cashback (R1).

**Alles kwijtraken** kan ook: er is geen verlieslimiet, alleen speeltijd en pauze per kaart (`pages/caskaart.js:47-48`) en de
ban bij zwart geld. Er is geen bodem (zoals een klein dagelijks bedrag) om weer in het spel te komen; de misdaden vangen dat op.

**Geldvernietiging**: met RTP 88-97% is het casino nu de enige grote geldput voor wie geen munt speelt. In een herbouw moet het een
bewuste put blijven (huisvoordeel 2-6% op elk spel, cashback altijd lager dan het huisvoordeel, uitbetaling per ronde begrensd in
euro's, bijv. ×maximaal 50 mln. of gekoppeld aan rang).

---

## 7. Voorstel

### 7.1 Houden, verbeteren, samenvoegen, schrappen

| Spel | Advies | Wat moet er gebeuren |
|---|---|---|
| Roulette | **Houden** | Snelheidsknop (1×/2×/3× zoals slots), uitslag na verversen nog tonen, Franse "la partage" als optie voor HR (98,65%) |
| Blackjack | **Houden** | Verzekering en overgeven toevoegen, tot 3× splitsen, kaarten niet in de stand of in `window` laten staan zolang ze dicht liggen |
| Texas Hold'em | **Houden** | Kaarten van de dealer pas trekken na de beslissing (of op de server), cashback op de call laten vallen of verlagen |
| Three Card Poker | **Houden, tabel aanpassen** | Pair Plus flush 4:1 (97,7%), 6-Card naar een gangbare tabel (±94%) |
| Visdief | **Houden** | RTP bonus kopen gelijk trekken met draaien (±94-95%), blur uit de rolanimatie |
| Suikerbaron | **Houden** | Als hoofd-tumbleslot; de mooiste van de vier |
| Kluiskraker | **Samenvoegen** met Suikerbaron als "tweede tumble-slot" of **ombouwen** naar 7×7 | 10×10 is op een telefoon onleesbaar en het zwaarste spel; mechaniek van de vakjes is wel uniek: die kan naar een 7×7-variant |
| Gouden Draak | **Houden, afmaken** | Hervatten fixen, opnemen in README en `casBusy`; als enige "hold & win" is hij een goede aanvulling |
| Mines | **Houden** | Vaste RTP (bijv. 97%) in plaats van oplopend, bommen niet in de stand, cashback eronder |
| Hoogvlieger | **Ombouwen of schrappen** | Ombouwen tot echt crashspel: multiplier loopt op, jij drukt op "Uitstappen"; rondes van 5-15 s; RTP 96-97%. Het huidige spel kan blijven als bonusronde van een slot |
| Dubbel of niks | **Schrappen als los spel** of huisvoordeel (×1,94 per worp, max 6 keer) | Alternatief: "gok je winst" als knop na een slotwinst (kaartkleur raden), met huisvoordeel en zonder kaartvoortgang |
| Wapenkisten | Buiten dit rapport; let op dat het nu in de casinobalk staat en dus onder dezelfde 18+-regels valt | `pages/skins.js:230` |

### 7.2 Wat ontbreekt

1. **Dagelijks rad** (gratis, één keer per speldag of per dag): kleine bedragen, kans op XP, energie, een gratis bonusspin of een
   dobbelsteen. Goed voor terugkomen; VIP twee keer, HR drie keer of een groter rad. Moet op de server draaien.
2. **Krasloten**: drie prijzen (€50 / €500 / €5.000), 12 vakjes, 3 gelijke = prijs. Snel, past bij telefoon, RTP ±90%.
   Kan ook in de pixelstad bij een kiosk (alleen VIP/HR daar).
3. **Videopoker** (Jacks or Better 9/6, ±99,5%): eenvoudig, eerlijk, weinig code; goede tafelspeler-aanvulling.
4. **Wedden op straatraces** in plaats van echte sportweddenschappen: de stad heeft al auto's en races (`css/rennen.css`).
   Drie tot zes auto's met kansen uit hun waarde en de bestuurder, uitslag van de server, elke 5 minuten een race; later
   wedden op races van echte spelers. Echte sportwedstrijden passen niet bij een spel met virtueel geld en een onderwereldthema.
5. **Baccarat** (98,9%): weinig keuze, snel, past in een "high roller-zaal".
6. **Lotto/trekking** per speldag met een gedeelde pot van alle spelers (server): goed voor gemeenschap.
7. **Toernooien**: wekelijks klassement per slot (hoogste ×), prijzen in geld en een casinokaart-voortgang.
8. **Een jackpot over alle spelers** (Gouden Draak Mega als gedeelde pot) als de RNG op de server zit.

### 7.3 Hoe het casino er als afgewerkt product uit moet zien

**Techniek (randvoorwaarde voor alles):**
- **Uitslag op de server**: `POST /api/casino/<spel>` met inzet en keuze; de server trekt de uitkomst (serverseed geheim tot je
  hem wisselt, clientseed van de speler, nonce), schrijft het geld af en bij, en geeft de stappen voor de animatie terug.
  Dan pas laat de "Seed" iets zien wat klopt (achteraf controleerbaar). De motoren (`slot.js`, `vis.js`, `zoet.js`, `draak.js`)
  zijn al pure functies die in Node draaien: ze kunnen zo naar de server.
- **Eén casinokern** voor alle spellen: inzet reserveren, verrekenen, sessie, kaart, cashback, verdenking, hervatten (één
  `S.casRun` per spel in plaats van één `slotRun`, `slotPending` per spel). Nu staat dit verspreid over `state.js`,
  `caskaart.js`, `witwas.js` en elk spel apart, met verschillen (T3, T4, T5).
- **Verborgen informatie** (dichte kaarten, bommen, toekomstige kaarten) nooit in `S` of in `window`.
- **RTP-tabel als één bron** (bijv. `casino-data.js`) die de spellen, de lobby, de website en een testscript allemaal lezen;
  simulaties in de repo (`scripts/sim/*.js`) zodat elke claim na te rekenen is.
- **Economie-regels in code**: cashback ≤ 80% van het huisvoordeel per spel, max uitbetaling per ronde in euro's, geen spel met
  0% huisvoordeel, witwassen via het casino met een vaste kostprijs (bijv. 10% van wat wit wordt) in plaats van "winst is wit".

**Speler-ervaring:**
- **Lobby als echte zaal**: bovenaan je kaart en saldo, dan "Verder spelen" (laatste spel, lopende bonus), dan drie tegels
  (Slots, Snel, Tafels) met per spel: illustratie, RTP, volatiliteit (laag/middel/hoog als 1-3 bliksems), max win en min/max inzet
  van jouw kaart. Een aparte "High roller-zaal" (HR) met hogere tafels en baccarat.
- **Vaste speelindeling** voor alle slots: bord, daaronder één balk met saldo, inzet, draaien, snelheid, bonus kopen; uitleg in een
  uitklapper "Zo werkt het" met plaatjes in plaats van lange alinea's.
- **Telefoon eerst**: geen bord kleiner dan 44 px per vakje (dus max 7 kolommen), knoppen onderin binnen duimbereik, geen
  scrollen tijdens een ronde.
- **Verantwoord spelen ook in een spel met spelgeld**: speeltijd zichtbaar (bestaat), een "netto deze sessie" altijd in beeld
  (bestaat per spel, `state.js:132-138`), een zelfgekozen verlieslimiet per speldag.
- **Teksten**: één aanspreekvorm (je), Nederlandse termen waar het kan (gratis spins, maximale winst, uitstappen, bijkopen),
  alle uitleg door de tekstronde.
- **Prestatiebudget**: 60 fps op een middenklasse-Android bij 3×; per slot max ±300 DOM-knopen of één canvas; geen `filter` in
  animaties.

### 7.4 Volgorde (voorstel)

1. Server-RNG + casinokern + economie-regels (zonder dit is elke balans zinloos).
2. Munt aanpassen/schrappen, cashbackplafond, TCP-tabellen, Visdief-koop: kleine ingrepen met groot effect.
3. Prestaties slots (Kluiskraker eerst), Draak afmaken.
4. Hoogvlieger ombouwen tot crashspel.
5. Nieuwe spellen: dagelijks rad, krasloten, videopoker, straatraces.
