# 07 · Casino, specialist 4: poker tegen het huis

Vraag: is het goed dat het concept (`ontwerp/07-casino.md` §1) Three Card Poker en Texas Hold'em allebei schrapt, of hoort
er één pokerspel tegen het huis in het aanbod? Alleen spelgeld; er valt niets uit te betalen.

**Advies in één zin**: Three Card Poker schrappen, **Casino Hold'em houden** onder de naam "Hold'em" in de groep Tafels,
voor iedereen, bij de lancering, zonder bijzet. Het is het enige spel met gemeenschappelijke kaarten en een
krachtmeting met de dealer, het kost weinig extra omdat het de handwaardering van videopoker deelt, en het heeft maar één
beslissing, dus het past op 390 px. Ultimate Texas Hold'em niet: duurder om te bouwen, meer fouten mogelijk, slecht op de telefoon.

---

## 1. Beste praktijk

**De drie kandidaten** (huisvoordeel per ante, met de beste keuze):

| Spel | Beslissingen | Huisvoordeel per ante | Per ingezette euro | Gewone speler | Bron |
|---|---|---|---|---|---|
| Three Card Poker, ante-bonus 5/4/1 | 1 (spelen of passen, Q-6-4) | 3,37% | 2,01% | 3,45% (doet de dealer na), 7,65% (speelt alles) | Wizard of Odds |
| Casino Hold'em, ante 100/20/10/3/2/1 | 1 (meespelen 2× of passen) | 2,16% | ±0,82% | 4,4% (vuistregel), 7,9% (altijd mee), eigen rekenwerk §3 | Wizard of Odds + eigen script |
| Ultimate Texas Hold'em | 3 (4×/3× voor de flop, 2× na de flop, 1× of passen na de river) | 2,185% | 0,53% | 2,43% met de vereenvoudigde strategie | Wizard of Odds |

- **Bijzetten zijn in het echte casino de geldmachine**: Pair Plus 40/30/6/3/1 heeft 7,28% huisvoordeel (met kleur 4 in
  plaats van 3: 2,32%), 6-Card Bonus 8,6% tot 15,3%. De AA Bonus van Casino Hold'em: 6,4% in casino's, 2,97% met tabel
  100/50/40/30/20/10/8/7/7 (eigen script: RTP 97,03%, raak 10,88%).
- **Echte opbrengst ligt ver boven het theoretische voordeel.** Missouri, november 2025: Three Card Poker hield 39% en 53% van
  de drop in twee casino's, Ultimate Texas Hold'em 14%, blackjack 18 tot 30% (drop is niet hetzelfde als inzet, maar de
  volgorde zegt iets). Spelers maken fouten, spelen bijzetten en blijven zitten tot het geld op is; ASGAM noemt een
  gemiddelde hold van ±22% tegen 49% voor een gewone bezoeker. Voor ons spel betekent dat: een "skill"-spel met een laag
  nominaal voordeel is in de praktijk een flinke geldput. Dat is goed voor de economie, mits de lobby eerlijk zegt dat de
  RTP geldt bij de beste keuze (zoals al bij videopoker 99,54%).
- **Complexiteit kost de speler geld, maar dat verschilt per spel.** Bij videopoker kost een vereenvoudigde strategie een
  paar tienden van een procent (LVA, "How much does complexity cost"). Bij Casino Hold'em kost een vuistregel ruim 2
  procentpunt en "altijd meespelen" bijna 6 (§3). Een "Tip"-knop hoeft daarom niet; een korte vuistregel in "Zo werkt het" wel.
- **Handwaardering is een opgelost probleem**: Cactus Kev telt 7.462 verschillende 5-kaarthanden; PH Evaluator doet 5 tot 7
  kaarten met een tabel en test tegen alle handen. Voor ons is een eenvoudige telling per rang en kleur (zoals in mijn script)
  snel genoeg. Het risico zit niet in de snelheid, maar in randgevallen. Die vang je af met een volledige telling (§5).
- **Telefoon**: pokerzalen gingen over op staande schermen voor bediening met één hand (GGPoker, partypoker), met grote
  knoppen onderin. Eén beslissing met twee knoppen past daar het best bij; een keuze tussen 4×, 3×, 2×, 1× en passen in drie
  rondes niet.
- **Poker tegen spelers**: zelfs Zynga, met miljoenen spelers en alleen speelgeld, kreeg bots en een zwarte handel in
  fiches ("chip dumping"). Bots spelen zelfs op speelgeldtafels.

Bronnen:
- Wizard of Odds, *Ultimate Texas Hold'em Rules & Strategy*: https://wizardofodds.com/games/ultimate-texas-hold-em/
- Wizard of Odds, *Casino Hold 'em*: https://wizardofodds.com/games/casino-hold-em/
- Wizard of Odds, *Three Card Poker Strategy, Rules & Odds*: https://wizardofodds.com/games/three-card-poker/
- Las Vegas Advisor, *How much does complexity cost*: https://www.lasvegasadvisor.com/gambling-with-an-edge/how-much-does-complexity-cost/
- Missouri Gaming Commission, tafelresultaten per casino november 2025: https://mgc.dps.mo.gov/Casino_Gaming/rb_financials/FY26_FinReport/12_Dec/detail1125.pdf
- UNLV Center for Gaming Research, *Nevada table hold*: https://www.library.unlv.edu/sites/default/files/2026-06/nv_table_hold.pdf
- ASGAM, *Factors underpinning casino win rates*: https://asgam.com/2022/01/07/factors-underpinning-casino-win-rates/
- PokerNews, *Latest App Updates Show Big Bets on Vertical Poker Clients*: https://www.pokernews.com/news/2020/03/vertical-poker-clients-36721.htm
- PokerNews, *Report: Bots Spreading into Play Money as Well*: https://www.pokernews.com/news/2019/03/bots-spreading-play-money-33488.htm
- Henry R. Lee, *PokerHandEvaluator* (Cactus Kev, 7.462 klassen): https://www.github.com/HenryRLee/PokerHandEvaluator

---

## 2. Toets van de huidige code en het concept

**Goed**
- `pages/holdem.js` volgt de echte Casino Hold'em-regels: dealer vanaf een paar vieren (`:27`), ante-tabel 100/20/10/3/2/1
  (`:9`, de gangbare tabel 3), meespelen = 2× ante, gelijk = alles terug. Handwaardering beste 5 uit 7 via alle 21
  combinaties (`thBest`), het wiel A-2-3-4-5 klopt. De inventaris noemde het al "Goed".
- `pages/tafels.js` (TCP): Q-hoog als drempel, ante-bonus 5/4/1 ook als de dealer wint (zoals het hoort).

**Fout of zwak**
1. **Dealerkaarten en turn/river liggen vast in de browser vóór de beslissing** (`holdem.js:111-114`, `tafels.js:269-275`,
   inventaris C6). Passen bij verlies, meespelen bij winst. In het nieuwe ontwerp blijven ze op de server.
2. **AA Bonus over 7 kaarten** (`holdem.js:10`): RTP ±91,4%, onder de ondergrens van 94%. Pair Plus 92,7% en 6-Card ±89,4%
   (`tafels.js:163`) ook.
3. **Cashback per ingezette euro** (`state.js:312`, `th:.005`) tegen een huisvoordeel van ±0,82% per ingezette euro: vanaf
   factor 1,7 boven 100% (inventaris R1). Het concept lost dit op met `inzet × huisvoordeel × kaartdeel` (§5.2), **maar
   alleen als "inzet" en "huisvoordeel" bij elkaar passen**. Wie 2,16% (per ante) vermenigvuldigt met ante + meespelen
   (gemiddeld 2,62 ante), betaalt bij kaartdeel 0,5 al 2,8% van de ante terug: meer dan het huis verdient. Hetzelfde geldt
   voor blackjack (verdubbelen, splitsen). Regel: kaartgeld en kaartpunten rekenen op de **basisinzet** (ante, hoofdinzet)
   met het huisvoordeel **per basisinzet**.
4. **Te weinig saldo om mee te spelen** (`holdem.js:76`): de knop wordt grijs en je kunt alleen nog passen. Dat is een
   gedwongen verlies. Bij het delen moet 3× de ante beschikbaar zijn; de server zet 2× ante opzij.
5. `Math.random` en één nieuw deck per hand (`holdem.js:41`, `:111`): in het nieuwe ontwerp de serverstroom (concept §4).
6. **Concept §1**: "twee keer poker tegen de bank naast videopoker" klopt voor Three Card Poker (alleen eigen handen,
   bijna net zo eenzaam als videopoker), maar niet voor Hold'em. Videopoker is solitair: geen tegenstander, geen gedeelde
   kaarten, geen spanning bij het omdraaien. Hold'em is het pokerspel dat iedereen van tv kent en past bij een spel over de
   onderwereld ("pokeren in de achterkamer"). Met één pokertafel en videopoker heb je twee verschillende spellen, geen dubbel.
7. **Namen**: "Ultimate Texas Hold'em", "Three Card Poker" en "Pair Plus" zijn handelsnamen van Light & Wonder. Gebruik een
   eigen naam ("Hold'em") en eigen namen voor de knoppen.

---

## 3. Eigen doorrekening (Casino Hold'em)

Script: `/tmp/claude-0/-home-claude/d46faa7c-a7d0-52d2-adad-6f3dcc84633d/scratchpad/poker/holdem.js` (Node, geen
afhankelijkheden, ±25 s). Snelle 7-kaartwaardering per rang en kleur. Controle: alle 2.598.960 5-kaarthanden geven exact
de bekende aantallen per soort.

| Grootheid | Uitkomst | Methode |
|---|---|---|
| Dealer speelt niet (onder een paar vieren) | 24,26% | 10 mln. handen |
| Huisvoordeel, altijd meespelen | **7,86% ± 0,18** per ante | 10 mln. handen |
| Huisvoordeel, beste keuze | **1,84% tot 2,25%** (onder- en bovengrens), Wizard of Odds exact **2,16%** | 40.000 situaties × 800 vervolgen; beslissen en meten op aparte helften |
| Passen bij de beste keuze | 18,8% (Wizard of Odds: ±18%) | idem |
| Huisvoordeel met de vuistregel hieronder | **±4,4%** (passen 23%) | idem |
| Alleen meespelen met een paar of beter | ±29% | idem |
| AA Bonus over jouw 2 + flop, tabel 100/50/40/30/20/10/8/7/7 vanaf een paar azen | **RTP 97,03%** (exact), raak 10,9% | volledige telling |

De twee grenzen liggen om 2,16% heen; dat getal (exact, Wizard of Odds) gaat in `casino-data.js`. Per ante: **RTP 97,84%**,
binnen de band 94 tot 99,6%. Per ingezette euro (gemiddeld 2,62 ante): ±0,82%. Grootste uitbetaling: royal flush, 105× de
ante terug (ante 101, meespelen 4) op 3× de ante inzet.

**Vuistregel voor "Zo werkt het"** (±4,4%): meespelen met een paar of beter waar een eigen kaart in zit, een paar in je hand,
vier van een kleur, vier op een rij, een boer of hoger, een kaart hoger dan alles op tafel, of twee kaarten van 7 of hoger.
Ligt het paar alleen op tafel: meespelen met een vrouw of hoger. Anders passen. Wat een gewone speler verliest ligt dus
tussen 4 en 8% van de ante, ongeveer 2 tot 3% van wat hij inzet: duurder dan blackjack en videopoker, goedkoper dan slots.

---

## 4. Aanbeveling: Hold'em (Casino Hold'em), definitief

**Plaats**: Tafels, voor iedereen, bij de lancering. Niet in de achterzaal: de koers zegt dat het lidmaatschap extra
tafels mag geven, maar een tafelspel dat het hele pokergevoel draagt hoort niet achter een betaalmuur.

**Regels**
1. Eén deck van 52 kaarten, elke hand opnieuw geschud (stroom van de server, concept §4).
2. Zet een ante. De server controleert dat je saldo ≥ 3× ante is, boekt de ante af en zet 2× ante opzij.
3. Jij krijgt 2 kaarten open, de dealer 2 dicht, de flop (3) open.
4. Kies: **Meespelen** (2× ante erbij) of **Passen** (ante kwijt, de rest wordt toch omgedraaid om te laten zien).
5. Bij meespelen: turn en river, dealer draait om. Beste 5 uit 7 voor allebei.
6. Dealer speelt niet (onder een paar vieren): ante betaalt volgens de tabel, meespelen terug.
   Dealer speelt en jij wint: ante volgens de tabel, meespelen 1:1. Gelijk: alles terug. Dealer wint: alles kwijt.
7. Gelijke handen: alleen de beste 5 kaarten tellen, kleur telt nooit (beiden de tafel = gelijk).

**Uitbetaaltabel ante** (× ante, winst bovenop de inzet)

| Hand | Royal flush | Straat in kleur | Carré | Full house | Kleur | Straat of lager |
|---|---|---|---|---|---|---|
| Ante | 100 | 20 | 10 | 3 | 2 | 1 |

**Bijzet**: niet bij de lancering. Wil de hoofdontwerper er toch een: AA Bonus over jouw 2 kaarten en de flop met tabel
100/50/40/30/20/10/8/7/7 (royal t/m paar azen), RTP 97,03% exact. Niet de huidige 7-kaartversie.

**Gegevens voor `casino-data.js`**

```js
holdem: { groep:'tafels', rtp:0.9784, huisvoordeel:0.0216 /* per ante, beste keuze */, basis:'ante',
  maxMult:105 /* terug per ante */, inzetFactor:3 /* ante + 2x opzij */, g:0.02, volatiliteit:1,
  dealerSpeelt:'paar vieren', tabel:{royal:100, straatKleur:20, carre:10, fullHouse:3, kleur:2, rest:1} }
```
`maxInzet(ante) = min(0,02 · U · kaartK · lidK, maxUitbetaling / 105)`. Kaartgeld en punten: `ante × 0,0216 × kaartdeel`,
nooit op de meespeelinzet.

**Server** (`shared/casino/spellen/holdem.js`, zelfde vorm als de andere spellen)
- `trek(rng)`: 9 kaarten uit de stroom: speler 0-1, dealer 2-3, tafel 4-8. `publiek(staat)` geeft speler en flop, nooit
  dealer, turn of river vóór de keuze.
- `actie(staat, 'mee'|'pas')`: één keer, daarna `afrekenen`. Open ronde na 24 uur: de server kiest **meespelen** (het
  geld staat al opzij en meespelen is in 81% van de gevallen de beste keuze; passen zou een sterke hand weggooien).
- Handwaardering in `shared/casino/poker.js`: `score7(kaarten)` en `score5`, één bestand voor videopoker en Hold'em, met
  een getal als score (soort × 2²⁰ + kickers) zodat vergelijken één `>` is.

**Scherm op 390 × 844** (staand, één hand)

```
┌ 48  ← Hold'em            €12.400  ⋯ ┐
│ 20  Dealer · speelt vanaf paar vieren │
│ 78  [▒▒] [▒▒]          (56×78)        │
│ 20  Tafel · flop                      │
│ 78  [K♠][7♥][2♦][  ][  ]  5×62 + 4×6 = 334 px
│ 24  Jouw hand: Heer hoog              │  bijgewerkt na elke kaart
│ 90  [A♣] [J♦]          (64×90)        │
│ 32  Ante €100 · Meespelen €200        │
│ ±40 Uitbetaling ▾ (inklapbaar, rij van je hand licht op)
├ 72  bediening ─────────────────────────┤
│ inzetten: [−] €100 [+]   [ Delen · €100 ]      "Je hebt €300 nodig"
│ keuze:    [ Passen ]     [ Meespelen · €200 ]  50/50, meespelen rechts (duim)
│ klaar:    [ Nieuwe ronde ] [ Zelfde inzet ]
└────────────────────────────────────────┘
```
Totaal ±500 px tot de balk: past zonder scrollen, ook op 360 × 640. Tikvlakken ≥ 48 px. Tempo: delen 1,2 s, omdraaien
1,5 s (1×), half zo lang op 2×, kwart op 3×; ±8 s per hand. Na de uitslag licht de gebruikte 5 kaarten op en staat er
een bonnetje (Ante, Meespelen, Totaal). Teksten: "Meespelen", "Passen", "De dealer speelt niet", "Gelijk, je krijgt alles
terug". Geen Engelse woorden (call, fold, flop mag als pokerterm blijven).

---

## 5. Tests

1. **Handwaardering, volledig**: alle 2.598.960 handen van 5 kaarten: 4 / 36 / 624 / 3.744 / 5.108 / 10.200 / 54.912 /
   123.552 / 1.098.240 / 1.302.540 (royal t/m hoge kaart). Dezelfde test dekt videopoker.
2. **7 kaarten** (zwaar, alleen voor de lancering, ±1 min): alle 133.784.560 combinaties; royal 4.324, straat in kleur 37.260,
   carré 224.848, full house 3.473.184, kleur 4.047.644, straat 6.180.020, drie gelijk 6.461.620, twee paar 31.433.400,
   paar 58.627.800, hoge kaart 23.294.460. Dagelijks: 1 mln. willekeurige handen vergeleken met de trage 21-combinaties-versie.
3. **Randgevallen** (vaste handen): wiel A-2-3-4-5 verliest van 2-3-4-5-6; zes van een kleur kiest de hoogste vijf; straat
   en kleur in 7 kaarten maar geen straat in kleur; twee keer drie gelijk = full house; drie paren: hoogste kicker kan uit het
   derde paar komen; carré op tafel, kicker beslist; tafel speelt voor beiden = gelijk; paar vieren alleen op tafel = dealer speelt;
   paar drieën = dealer speelt niet; royal betaalt 100, niet 20.
4. **Afrekening**: tabel met alle vier uitkomsten × elke ante-soort (24 gevallen), plus passen. Som van het grootboek = som
   van de rondes tot op de cent (concept §9).
5. **RTP**: `casino-sim/tafels.js` krijgt Hold'em: altijd meespelen (10 mln., verwacht 7,86% ± 0,2), beste keuze via de
   geneste methode van §3 (grenzen moeten 2,16% insluiten), AA Bonus exact 97,03% als die er komt.
6. **Geheim**: Playwright speelt 50 handen en zoekt in alle antwoorden en in de spelstand vóór de keuze naar dealerkaarten,
   turn of river. Er mag niets gevonden worden.
7. **Saldo**: delen met minder dan 3× ante wordt geweigerd; verversen in de keuzefase toont dezelfde 5 kaarten;
   dubbelklik op Meespelen boekt één keer (`vraagId`).

---

## 6. Wat eruit kan en wat moet blijven

- **Eruit**: Three Card Poker met Pair Plus en 6-Card Bonus (`tafels.js:150-278`, TCP-deel); de AA Bonus over 7 kaarten;
  de cashback per spel (`CB_RATE.th`, `CB_RATE.tcp`); `Math.random`-schudden; dealerkaarten in de spelstand.
- **Blijven**: de regels en de ante-tabel van `holdem.js`, de handnamen (`TH_NAMES`, "Paar boeren"), het bonnetje,
  het oplichten van de gebruikte vijf kaarten. De code zelf gaat naar de nieuwe structuur; de logica in `thSettle` is goed.
- **Niet doen**: Ultimate Texas Hold'em. Drie beslismomenten en vier inzetmaten, een blind-tabel en een ante die bij een
  dealer zonder paar gelijk speelt: twee keer zoveel afrekenregels (meer kans op fouten), vijf knoppen op een telefoon, en
  een strategie die een gewone speler niet volgt.
- **Poker tegen spelers**: niet bij de lancering en niet in fase 2. Te weinig spelers tegelijk per inzetniveau, bots en
  samenspannen, en vooral **fiches doorschuiven tussen accounts** (een nieuwe witwas- en geldroute, precies wat het concept
  in §5.5 dichtgooit). Pas overwegen bij ±200 spelers tegelijk, en dan alleen toernooien met een vaste inleg, prijzen uit
  de pot min 10%, en geen geldtafels.

---

## 7. Vijf beslispunten voor de hoofdontwerper

1. **Eén pokertafel houden: Hold'em (Casino Hold'em) bij de lancering, voor iedereen.**
   Advies: ja. Risico als we het niet doen: het casino heeft geen herkenbaar pokerspel tegen een tegenstander; videopoker
   voelt voor wie "poker" zoekt als een automaat. Extra bouw: ±1 dag voor regels en server, ±1 dag voor scherm en tests,
   omdat handwaardering en keuzeronde al bestaan voor videopoker.
2. **Three Card Poker schrappen.**
   Advies: ja. Risico als we hem houden: tweede pokertafel met minder diepgang, bijzetten moeten opnieuw worden afgesteld
   (Pair Plus 92,7%), meer teksten en tests voor weinig extra speelplezier.
3. **Kaartgeld en kaartpunten op de basisinzet met het huisvoordeel per basisinzet** (ook bij blackjack).
   Advies: zo vastleggen in §5.2 van het concept. Risico: met de huidige formule en ante + meespelen als "inzet" betaalt het
   kaartgeld meer terug dan het huis verdient, hetzelfde lek als nu (inventaris R1).
4. **Geen bijzet bij de lancering; zo nodig later AA Bonus over 2 + flop (97,03%).**
   Advies: zonder bijzet beginnen. Risico als we de huidige 7-kaartversie houden: 91,4%, onder de ondergrens, en een extra
   afrekenregel die je pas na de river kunt controleren.
5. **Lobby en "Zo werkt het": RTP 97,84% "bij de beste keuze", met de vuistregel en de zin "wie altijd meespeelt verliest
   ongeveer 8% van zijn ante".**
   Advies: doen. Risico: spelers zien 97,8%, spelen alles mee en verliezen 7,9%; dat voelt als bedrog en levert klachten op.
   Ook geen Engelse handelsnamen (Ultimate, Three Card Poker, Pair Plus) in het spel.
