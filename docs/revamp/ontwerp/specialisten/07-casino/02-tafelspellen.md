# 07 · Casino · Specialist tafelspellen met kaarten (blackjack, videopoker 9/6, baccarat)

Advies bij `docs/revamp/ontwerp/07-casino.md` (§2.7, §2.9, §2.10, §4, §5, §8.2). Het casino speelt alleen met spelgeld: er wordt
nergens om echt geld gespeeld en er valt niets uit te betalen. Gelezen: inventaris 03 (§1.8, §5), `casino-sim/tafels.js`,
`uit-alles.txt`, `public/js/pages/tafels.js`, `public/css/style.css:542-606`, specialisten 02-techniek/06 en /08.
Eigen controles (scratch, niet in de repo): `bj-oneindig.js` (exact, oneindig spel), `bj-sim6.js` (30 mln. handen, eigen
strategietabel, `crypto`), `bacc.js` (exact, alleen de kaarten die echt getrokken worden), `zij.js` (bijzetten en verzekering),
`vp.js` (exact, eigen evaluator, met variantie). Alles in de scratchmap van deze sessie.

## 1. Beste praktijk, toegespitst op dit spel

- **Regels bepalen het huisvoordeel, niet het geluk.** Per regel (meerdere spellen): dealer trekt op soft 17 −0,21%, verdubbelen
  na splitsen +0,14%, laat opgeven +0,08%, niet opnieuw splitsen −0,04%, blackjack 6:5 −1,71%, 6 spellen −0,54% t.o.v. 1 spel.
  [Calculating the House Edge for Any Number of Decks and Rules (LVA)](https://www.lasvegasadvisor.com/gambling-with-an-edge/the-house-edge-at-blackjack/)
- **Elke hand geschud** (zoals een continue schudmachine) geeft een fractie lager huisvoordeel (±0,014%) dan een schoen met
  snijkaart en maakt tellen onmogelijk; het tempo per uur is wat telt. [House advantage shuffling machine (LVA)](https://www.lasvegasadvisor.com/question/house-advantage-shuffling-machine/)
- **Kaarten trekken**: "At the start of each game and/or hand, the cards shall be drawn from a randomly shuffled deck(s)", aantal
  spellen tonen, niet tussendoor schudden tenzij de regels het zeggen; vervangende kaarten mogen vooraf getrokken zijn als ze op
  volgorde gebruikt worden (§4.4.4). Hulp bij keuzes mag, maar moet kloppen, weigerbaar zijn en altijd hetzelfde (§4.10.6);
  "recommended holds" duidelijk gemarkeerd (§4.4.5c). Onderbroken spel: inzet blijft staan, terug naar de stand vlak vóór de
  onderbreking, eerst afmaken voor een nieuwe ronde van hetzelfde spel; beslissingen van het systeem zichtbaar (§4.16).
  [GLI-19 Interactive Gaming Systems v3.0](https://gaminglabs.com/wp-content/uploads/2024/06/GLI-19-Interactive-Gaming-Systems-v3.0.pdf)
- **Eerst afmaken** voorkomt dat iemand bij verlies de verbinding verbreekt en opnieuw begint. [Game Completion (AGCO)](https://www.agco.ca/node/47416)
- **Videopoker 9/6** geeft 99,5439% bij perfecte keuze; 134.459 soorten beginhanden; de beste keuze is op twee gevallen na uniek.
  [Optimal conditional expectation at Jacks or Better (arXiv)](https://arxiv.org/pdf/1602.04171),
  [Video Poker Strategy (DataGenetics)](https://datagenetics.com/blog/july32019/index.html)
- **Een slechte keuzehulp kost de speler geld** (Oregon: een spel van 90% gaf 87% door de auto-hold); een hulp moet dus exact zijn
  of er niet zijn. [A legal case involving auto hold (LVA)](https://www.lasvegasadvisor.com/gambling-with-an-edge/a-legal-case-involving-auto-hold/)
- **Baccarat** (8 spellen): bank 1,06%, speler 1,24%, gelijk 8:1 14,4%. [Baccarat (Gambling Stats)](https://bodhi-root.github.io/gambling-stats-bookdown/casino-games/baccarat.html)
- **Verantwoord ontwerp**: geen versnelling die de uitslag eerder toont, geen winstgeluid als je minder terugkrijgt dan je inzette,
  geen meerdere spellen tegelijk, minimaal 5 s per spelronde voor casinospellen (RTS 14C/E/F/G).
  [RTS 14 Responsible product design (UKGC)](https://www.gamblingcommission.gov.uk/standards/remote-gambling-and-software-technical-standards/rts-14-responsible-product-design)
- **Eén duim**: 49% houdt de telefoon met één hand; de hoofdknoppen horen onderin het midden, tikvlakken ≥ 45 px.
  [The Thumb Zone (Smashing Magazine)](https://smashingmagazine.com/2016/09/the-thumb-zone-designing-for-mobile-users)

## 2. Nagerekend

| Spel en inzet | Ontwerp zegt | Mijn controle | Oordeel |
|---|---|---|---|
| Blackjack, ontwerpregels, basisstrategie | 99,58% ± 0,05 | oneindig spel exact **99,515%**; 6 spellen sim **99,60% ± 0,04** (30 mln.); LVA: 6 spellen ±0,07 beter dan oneindig → ±99,58 | Klopt |
| Zonder opgeven / dealer trekt op soft 17 / 6:5 / zonder dubbel na splits | | −0,086 / −0,203 / −1,353 / −0,120 procentpunt (exact, oneindig) | Klopt met LVA |
| Verzekering 2:1 (6 spellen) | weg | **92,60%**: onder de ondergrens van 94% | Terecht weg |
| Perfect Pairs 27/12/6 · 21+3 100/40/30/10/5 | 97,11 · 95,38 | 97,106 · 95,379 (exact) | Klopt |
| Videopoker 9/6, beste keuze | 99,54% | **99,5439%** exact, variantie **19,52** (8/5-tabel: 97,30%) | Klopt; volatiliteit is 2, niet 1 |
| Baccarat Speler / Bank / Gelijk 9:1 (8 spellen) | 98,76 / 98,94 / 95,16 | 98,765 / 98,942 / 95,156 (exact); kansen 44,62 / 45,86 / 9,52% | Klopt; gelijk 8:1 = 85,64% |
| Bank op €25 met uitbetaling in **hele euro's** | | **97,57%** (−1,4 procentpunt) | Fout als 02-techniek "hele euro's" wint |

## 3. Toets

**Goed in de huidige code** (`public/js/pages/tafels.js`): echte regels, dealer kijkt bij aas of 10 (`:262`), 21 na splitsen is
geen blackjack (`:225`), gesplitste azen één kaart (`:239`, `:267`), rode knop met reden als iets niet mag (`:96-100`), bonnetje
per vak (`:44-50`), dubbel klikken afgevangen. Viltkleuren, houten rand en goudtekst op vilt (`style.css:543-551`) passen bij het spel.

**Fout of zwak in de code**
- `Math.random` (`:16`), de schoen en de dichte kaart in `window.bt` en in `S.tbRun` (`:51`, `:130`): gaat weg met de server.
- `bjDraw` schudt midden in een hand als er < 78 kaarten zijn (`:57`); kan niet meer als elke hand vers geschud wordt.
- `render()` van de hele pagina per kaart (`:256`), animatie `deal` vanaf `translate(30vw,-40vh)` op elke kaart (`style.css:567`).
- Knoppen met Engelse ondertitels (hit, stand, double, split, `:101`), "Suited trips", "Straight flush", "Side bets" (`:20`, `:83`).
- Kleurtekens als tekst (♠♥♦♣, `:13`): sommige telefoons tonen die als emoji; verschilt per lettertype.
- Kaarten 64-104 px (`style.css:556`), op 390 px passen twee gesplitste handen van 5 kaarten niet zonder te krimpen.

**Concept-ontwerp 07**
- §2.7 regels kloppen, maar drie dingen staan er niet: opgeven is **laat** (na de dealercontrole) en niet na splitsen;
  verdubbelen na splitsen geldt **niet** voor gesplitste azen; volgorde van delen bij splitsen. Nodig voor "Controleer".
- §2.9 "Een knop Tip bestaat niet": ik adviseer een exacte hulp (beslispunt 2). Volatiliteit 1 is fout: variantie 19,5
  tegen ±1,3 bij blackjack, dus **2**.
- §2.10 baccarat: schudden, afronding van de commissie en tempo zonder knijpen ontbreken.
- §4.4 "na 24 uur blackjack Pas op alle handen" kost de speler veel (pas op 5 tegen een 10); "videopoker alle kaarten vast" ook.
  Beter: de bank maakt af met de **beste keuze zonder extra inzet** en zet dat in de geschiedenis (GLI §4.16.3c).
- §5.1 grens 99,6%: blackjack zit met 99,58 tot 99,60 precies op de rand; een simulatiecontrole kan daar willekeurig rood worden.
- §5.3 en 02-techniek §3.1 ("geld in hele euro's") botsen: 3:2 op €5, opgeven op €5 en 0,95× bij baccarat vragen centen.
- §5.3 maxMult blackjack 36: echte maximale teruggave is 8× (splitsen, twee keer verdubbelen, beide winnen). Geen fout, wel onnodig streng.

## 4. Aanbevelingen

### 4.1 Gemeenschappelijk voor de drie spellen

**Schudden.** Elke hand een verse schoen, lui Fisher-Yates met `r.int` (afwijzen in plaats van modulo, zoals 02-techniek/06 §3.1).
Geen snijkaart, geen brandkaart, geen kaartenteller in beeld. Vaste trekvolgorde, zodat "Controleer" elke hand kan naspelen:

| Spel | Schoen | Volgorde |
|---|---|---|
| Blackjack | 312 (6 spellen) | speler 1, dealer open, speler 2, dealer dicht; dan alle kaarten van de speler in de volgorde van zijn acties (bij splitsen eerst hand 1 af, dan krijgt hand 2 zijn tweede kaart; gesplitste azen krijgen beide meteen hun kaart); dan de dealer |
| Videopoker | 52 | kaart 1-5 de hand; vervangers zijn kaart 6, 7, 8 … van links naar rechts voor elke weggegooide kaart |
| Baccarat | 416 (8 spellen) | speler 1, bank 1, speler 2, bank 2, derde kaart speler, derde kaart bank |

**Geld in centen.** Alle uitbetalingen `floor` op een cent. Inzetladder vanaf €1 (geen €2,50 bij baccarat Bank; dan is 0,95× altijd
hele centen). Lukt centen niet in het grootboek, dan Bank alleen in veelvouden van €20 en blackjack in even euro's.

**Bediening met één duim.** Alles wat je per hand doet zit in de onderste 180 px: bovenste rij secundair (52 px hoog), onderste rij
de twee hoofdknoppen (64 px, elk de halve breedte). `touch-action: manipulation`, knop licht op bij `pointerdown`, de actie gaat bij
`click`. Na een actie zijn de knoppen 200 ms dicht (geen dubbele Kaart door een trillende duim); de `volgnr` vangt de rest.
**Direct reageren**: bij Kaart schuift er binnen hetzelfde frame een dichte kaart uit de schoen; het antwoord van de server
(meestal 50-150 ms) draait hem om. Na 400 ms zonder antwoord pulseert de kaart zacht, na 4 s de balk "Verbinding kwijt".

**Tempo.** Alleen `transform` en `opacity`, één `el.animate()` per kaart, nooit de pagina opnieuw tekenen. Tafels krijgen 1× en 2×
voor iedereen en geen 3× (beslispunt 4). Op 2× nooit sneller dan 2,5 s van tik tot uitslag. Geen automatisch spelen aan tafels;
wel "Zelfde inzet en delen" (één tik per hand). Geen winstgeluid als de teruggave ≤ de totale inzet is (RTS 14F): neutraal
"Je krijgt €… terug".

**Hulp ("Spiekbriefje").** Schakelaar in "⋯", standaard uit, onthouden per speler op de server. Aan: de beste knop krijgt een gouden
rand en een regel erboven ("Spiekbriefje: dubbelen"). Hangt alleen af van wat je ziet; de server berekent hem nooit uit de dichte
kaart. Zelfde hulp voor gratis, VIP en High roller. RTP verandert niet (de gepubliceerde RTP gaat al uit van de beste keuze) en
kaartpunten rekenen met het theoretische huisvoordeel, dus de hulp levert geen extra punten op.

**Uiterlijk.** Kaart 5:7, crème `#f3eee3`, hoek 6 px, één vaste schaduw. Hoekindex groot linksboven (rang in `--f-display` 900 op
0,34 × breedte, kleurteken als SVG eronder), zodat overlappende kaarten leesbaar blijven; midden één groot kleurteken. Boer,
Vrouw en Heer als kleine cartoonportretten uit het `persoon`-model (loopjongen met pet, dame in bontjas, peetvader), één keer naar
een sprite gerasterd. Aas schoppen met het spellogo. Rood `#c81e36`, zwart `#14161b`; optie "Vier kleuren" (ruiten `#1f5fd1`,
klaveren `#178a4a`) voor kleine schermen. Rugzijde donkerrood met logo; motief volgt je casinokaart (grijs tot zwart met goud).
Vilt: blackjack groen (huidig verloop), baccarat bordeaux (`#4a1226`, als huidige TCP), High roller-salon zwart met gouden lijnen.
Tekst op het vilt in `--f-display` hoofdletters, goud `#f3d48a`. Videopoker als kast: donker paneel, uitbetaaltabel in
`--f-mono` amber, de rij van je huidige hand oplichtend.

### 4.2 Blackjack: definitieve regels

| Regel | Keuze |
|---|---|
| Spellen, schudden | 6 spellen, elke hand vers geschud. Op het vilt: "6 kaartspellen · elke hand geschud · dealer staat op 17" |
| Dealer | staat op alle 17, ook soft; kijkt bij aas of 10 meteen of hij blackjack heeft (dan verlies je alleen je inzet) |
| Blackjack | 3:2. Tegen dealerblackjack gelijk. 21 na splitsen is gewoon 21 |
| Verdubbelen | op elke eerste twee kaarten, ook na splitsen, niet op gesplitste azen; één kaart erbij |
| Splitsen | één keer, twee kaarten van dezelfde waarde (ook heer en tien); azen krijgen elk één kaart |
| Opgeven | laat: alleen als eerste beslissing op je eerste twee kaarten, niet na splitsen; je krijgt de helft terug |
| Niet | verzekering en even money (92,6% < 94%), opnieuw splitsen (zou samen met opgeven boven 99,6% komen), vijfkaartsregels |
| Bijzetten | Perfect Pairs 27/12/6 (97,11%) en 21+3 100/40/30/10/5 (95,38%), in een uitklapvak "Bijzetten", standaard dicht |

**Huisvoordeel**: 0,42% (RTP 99,58%), basisstrategie. Hulp volgt deze tabel (kolommen 2 t/m 10, A; P splits, D dubbel anders kaart,
Ds dubbel anders pas, R opgeven anders kaart); daarmee haalt mijn simulatie 99,60 ± 0,04:

```
hard  ≤8 K · 9 K D D D D K K K K K · 10 D×8 K K · 11 D×9 K · 12 K K S S S K K K K K
      13-14 S S S S S K K K K K · 15 S S S S S K K K R K · 16 S S S S S K K R R R · ≥17 S
soft  13-14 K K K D D K… · 15-16 K K D D D K… · 17 K D D D D K… · 18 S Ds Ds Ds Ds S S K K K · ≥19 S
paar  2,2 3,3 7,7: P tot en met 7 · 4,4: P op 5 en 6 · 6,6: P tot en met 6 · 8,8 en A,A: altijd P · 9,9: P behalve 7, 10, A · 5,5 en 10,10 nooit
```
(K = kaart, S = pas.) De bouwer zet deze tabel als `tests/eenheid/tabellen/bj-strategie.json`, overgenomen van een gepubliceerde
kaart voor 6 spellen S17 DAS LS, niet uit de code.

**Tempo (1×)**: delen 4 × 180 ms, kijken 300 ms (alleen bij aas of 10), omdraaien 250 ms, dealerkaart 350 ms, uitslag 500 ms.
Met nadenken ±7 s per hand, 2× ±5 s.

**Verbinding weg**: hand blijft `open` op de server; terugkomen toont dezelfde hand met de actieve hand gemarkeerd. Dezelfde
`vraagId` geeft hetzelfde antwoord. Een nieuwe hand blackjack kan pas als deze af is; andere spellen mogen. Na 24 uur speelt de
bank af met de hulp-tabel, alleen Kaart en Pas (dubbel en splits vragen geld): "Afgemaakt door de bank: kaart, pas."

**Scherm 390 × 844** (12 px rand, veilige zone onderin erbij):
```
┌──────────────────────────── 390 ┐
│ ←  Blackjack     € 12.400    ⋯   │ 48  kopbalk
│ 6 SPELLEN · ELKE HAND GESCHUD    │ 18  regel, mono 11 px
│        DEALER  10                │ 22
│      [K♠][▒▒]                    │ 84  kaarten 60×84
│  ─ BLACKJACK BETAALT 3 TEGEN 2 ─ │ 22  boog
│      [9♥][7♣]   16 · €500        │ 110 hand; bij splitsen 2 handen naast elkaar,
│                                  │     kaarten 50×70, overlap 60%, actieve hand gouden rand
│  (PP)   (  INZET €500  )  (21+3) │ 76  vakken; bijzetten klein en alleen als uitklapvak open
│  Spiekbriefje: pas    Netto −€1k │ 22
├──────────────────────────────────┤
│ [Dubbel +€500][Splits][Opgeven]  │ 52  grijs met reden als het niet mag
│ [    KAART     ][     PAS      ] │ 64  duimzone
└──────────────────────────────────┘
Inzetfase, onderste 116 px: rij van 5 fiches (48 px) · [Wissen] [Zelfde inzet] [DELEN €550]
```

**Tests in `npm test`**
- Eenheid: `waarde()` met een tabel (A+6 soft 17, A+5+A soft 17, 10+6+A hard 17, A+A+9 21); dealer staat op A+6 en trekt op 10+6.
- Eenheid, vaste kaarten via een nep-stroom: blackjack 3:2 in centen (€5 → €12,50 terug); BJ tegen BJ gelijk; 21 na splitsen is
  geen BJ; dealer-BJ bij aas open beëindigt de hand vóór elke keuze (geen opgeven mogelijk); opgeven geeft `floor(inzet/2)`;
  gesplitste azen krijgen één kaart en geen dubbel; tweede keer splitsen geweigerd; opgeven na splitsen geweigerd.
- Eenheid: zelfde zaad en verschillende keuzes geven dezelfde volgorde van kaarten (alleen het aantal getrokken kaarten verschilt);
  naspelen uit zaad + acties geeft dezelfde uitslag.
- Eenheid: `publiek(staat)` bevat bij 2.000 zaden nooit de dichte kaart of de schoen zolang `status = 'open'`.
- Eenheid: hulp-tabel gelijk aan `bj-strategie.json` (alle cellen); hulp verandert niet als je de dichte kaart verwisselt.
- Eenheid: oneindig-spel-rekenaar op de motorregels geeft 99,515% ± 0,001; sim van 200.000 handen via `actie()` binnen 4 se van
  99,58 (de 20-mln.-run hoort in `test:alles`). Perfect Pairs en 21+3 exact 97,106 en 95,379.
- Server: Kaart twee keer met dezelfde `vraagId` is één kaart; dubbel zonder saldo geeft `fout:'saldo'`; nieuwe hand met open hand
  geweigerd; zaad wisselen met open hand geweigerd; 24-uursafronding speelt volgens de tabel en schrijft "afgemaakt door de bank".
- Speel (390 × 844): kaart zichtbaar < 100 ms na tik; alle knoppen ≥ 44 px en in de onderste 40% van het scherm; verbinding
  uit na Kaart, weer aan: zelfde hand, geen dubbele afboeking.

### 4.3 Videopoker: Jacks or Better 9/6, definitief

- 52 kaarten, elke hand geschud, één hand tegelijk. Tabel (× inzet): royal flush 800, straat in kleur 50, carré 25, full house 9,
  kleur 6, straat 4, drie gelijk 3, twee paar 2, paar boeren of hoger 1. Geen "dubbel of niks" na een winst: die heeft 0%
  huisvoordeel, precies de munt die in §1 is geschrapt. Geen bijzetten, geen meerdere handen tegelijk.
- **Huisvoordeel 0,46%** (RTP 99,5439%, exact), variantie 19,5, volatiliteit **2**. Royal ongeveer 1 op 40.000 handen.
- **Hulp**: exact. Een bouwscript schrijft voor alle 2.598.960 handen de beste keuze (5 bits) naar `vp-beste.bin` (2,6 MB, ±5 s
  rekenen, zelfde methode als `tafels.js`); de server zet `tip` in het antwoord als de hulp aan staat. Geen vaste lijst met
  vuistregels: die kost tot ±0,1% en dat is precies het Oregon-probleem.
- **Tempo (1×)**: 5 kaarten 60 ms na elkaar (0,5 s), ruilen 0,5 s, uitslag 0,4 s. "Vast" reageert in hetzelfde frame (alleen lokaal).
  Met nadenken ±4 s per hand.
- **Verbinding weg**: de eerste vijf staan op de server; welke je vast had staat in `sessionStorage` per `rondeId`. Na 24 uur:
  de bank ruilt met de beste keuze uit `vp-beste.bin` (in plaats van "alles vast").
- **Scherm 390 px**: kopbalk 48 · uitbetaaltabel 9 rijen × 20 px in twee kolommen (rij van je hand licht op) 110 · melding
  ("Nu: paar boeren") 28 · vijf kaarten 66 × 92 met 6 px tussenruimte, "VAST" erboven, vaste kaart 8 px omhoog 130 · ruimte ·
  onderin: inzet − € + (52) en één knop over de hele breedte **DELEN** / **RUILEN** (64). Tik op de kaart zelf zet vast
  (66 × 92 is ruim boven 44 px).
- **Tests**: evaluator over alle 2.598.960 handen geeft 4 / 36 / 624 / 3.744 / 5.108 / 10.200 / 54.912 / 123.552 / 337.920
  (royal … boeren of hoger); exacte RTP 0,995439044 ± 1e-9 (5 s); `vp-beste.bin` steekproef van bekende gevallen (4 naar royal
  boven een betaald paar, laag paar boven 4 naar een open straat, beide gelijkwaardige keuzes bij carré en TTJQK toegestaan);
  vervangers komen van positie 6, 7 … ongeacht welke je houdt; server weigert ruilen twee keer; verversen na delen geeft dezelfde vijf.

### 4.4 Baccarat (achterzaal), definitief

- 8 spellen, elke hand geschud, vaste trekregels punto banco (speler trekt op 0-5; bank volgens de bekende tabel). Inzet op
  Speler 1:1, Bank 0,95:1, Gelijk 9:1; bij gelijk krijg je Speler en Bank terug. Geen paren-, draken- of andere bijzetten bij de lancering.
- **Huisvoordeel**: Speler 1,235%, Bank 1,058%, Gelijk 4,844% (exact). Gelijk 8:1 zou 85,6% zijn: 9:1 is dus verplicht.
- Uitbetaling Bank in centen (`floor(inzet × 0,95)`), Bank-inzet vanaf €1 in hele euro's.
- **Tempo**: 4 kaarten 0,8 s, derde kaarten 0,5 s per stuk, uitslag 0,6 s: ±3,5 s, plus de inzet. High roller "Knijpen": de
  laatste kaart van jouw kant sleep je om (max 4 s, daarna draait hij vanzelf); de uitslag staat al vast, dus dit is geen versnelling
  of vertraging van het toeval. Uit op 2×.
- **Verbinding weg**: één-klap-ronde, al afgerekend; terugkomen toont de uitslag (via `gezien_tot`).
- **Scherm 390 px**: kopbalk 48 · uitslagenstrook (laatste 30 als rode/blauwe/groene stippen) 28 · SPELER en BANK naast elkaar
  met elk drie kaartplekken (kaart 56 × 78, derde kaart dwars) en het totaal groot eronder 170 · drie inzetvakken over de breedte
  (Speler, Gelijk smal, Bank) 88 · fiches 56 · **DELEN** 64.
- **Tests**: trekregels uitputtend (alle 10 × 10 begintotalen × derde kaart) tegen een tabel in `tests/eenheid/tabellen/baccarat.json`;
  exacte kansen 0,446247 / 0,458597 / 0,095156 ± 1e-6 uit de motor zelf; Bank €25 betaalt €23,75; gelijk geeft Speler en Bank
  terug; 8 of 9 met twee kaarten stopt; achterzaal weigert een gratis account (`fout:'achterzaal'`).

## 5. Wat eruit kan en wat moet blijven

**Eruit**: `Math.random`, schoen en dichte kaart in `window`/`S` (`tafels.js:16`, `:51`, `:130`), schudden midden in een hand,
`render()` per kaart, Engelse ondertitels, kleurtekens als tekst, verzekering, de vliegende `deal`-animatie, Three Card Poker en
Hold'em (§1 van het ontwerp), dubbel-of-niks na videopoker.
**Blijven**: de regels van nu plus laat opgeven, 3:2, dealer kijkt, het bonnetje per vak, rode knop met reden, "Zelfde inzet en
delen", het vilt met houten rand en goudtekst, de fiche-kleuren, de High roller-salon (blackjack op drie vakken: één spel,
dus binnen RTS 14C).

## 6. Vijf beslispunten

1. **Grens 99,6% en blackjack.** Advies: houd de regels (met laat opgeven) en laat de regelcontrole blackjack toetsen op de exacte
   referentie (99,515% oneindig spel, 99,58% bij 6 spellen) in plaats van op een simulatie, of zet de grens op 99,65%.
   *Risico als niet*: `alles.js` wordt af en toe rood zonder dat er iets mis is, of iemand schrapt opgeven om de test groen te krijgen.
2. **Hulp (Spiekbriefje) bij blackjack en videopoker.** Advies: ja, exact, standaard uit, voor iedereen gelijk. Het verandert de
   RTP niet, leert spelers het spel, en een speler zonder hulp verliest nu meer dan de 0,4% op het bord.
   *Risico als niet*: de beloofde 99,5% is voor de meeste spelers niet waar; ze zoeken een tabel op een andere site.
3. **Centen in het grootboek.** Advies: centen (zoals 07 §2 en §4.5), niet de hele euro's uit 02-techniek §3.1.
   *Risico als niet*: Bank bij baccarat zakt op €25 naar 97,57%, 3:2 en opgeven ronden af in het nadeel van de speler en de
   gepubliceerde RTP klopt niet meer.
4. **Geen 3× aan tafels.** Advies: 1× en 2× voor iedereen; VIP en High roller krijgen 3× alleen bij de slots.
   *Risico als niet*: een hand in minder dan 2,5 s is niet meer te volgen en werkt als turbo (RTS 14E), terwijl het lidmaatschap
   aan tafels toch al limieten en de salon geeft.
5. **Afronden na 24 uur met de beste keuze.** Advies: blackjack met de hulp-tabel (alleen Kaart en Pas), videopoker met
   `vp-beste.bin`, en de keuzes van de bank zichtbaar in de geschiedenis.
   *Risico als niet*: "Pas op alle handen" en "alles vast" kosten de speler bij een weggevallen verbinding tot de hele inzet, en
   dat voelt als straf voor een slechte verbinding.
