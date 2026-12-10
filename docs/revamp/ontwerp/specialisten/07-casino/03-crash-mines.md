# Specialist 07-casino/03: crashspel (Hoogvlieger) en Mines

Gelezen: `BRIEF.md`, `00-koers.md`, `inventaris/03-casino.md` (§1.5, §1.6, R1, R5), `ontwerp/07-casino.md` (§2.4, §2.5, §4,
§5, §8.3), `02-techniek/06-server-toeval.md` (§3.1, §3.6), `01-spel/10-balans-misbruik.md` (route 38),
`03-ui/07-toegankelijkheid.md` (T-39), `casino-sim/snel.js` en `params.js`, `public/js/pages/mines.js` en `pages/vlucht.js`.
Eigen narekening: `crashmines.js` in de scratchmap (BigInt-knalpunt, duur en tempo, vertraging met en zonder genade, een
valsspeler, Mines exact en gesimuleerd). Alles in dit stuk speelt met spelgeld; er valt niets echt te winnen of uit te betalen.

## 1. Beste praktijk

1. **Knalpunt als omgekeerde verdeling met het huisvoordeel erin.** `c = max(1, floor(100·RTP/(1−U))/100)` geeft
   P(c ≥ x) = RTP/x, dus dezelfde RTP voor elk uitstappunt. Bustabit doet het met een aparte kans op direct knallen (1 op 33),
   Stake met `0,99 · 2³²/(n+1)`. Beide komen neer op hetzelfde. Bij een maximum wordt alleen de staart afgekapt.
   ([bustabit: provably fair](https://bustabit-front.vercel.app/en/blog/provably-fair),
   [Crash Minimal PAR sheet](https://dinethlive.github.io/yantra-gaming/games/crash-minimal/docs/par-sheet/),
   [Stake: game events](https://stake.com/provably-fair/game-events))
2. **Mines: bommen bij de start, Fisher-Yates uit de geheime stroom, vermenigvuldiger = RTP / kans op k keer veilig.**
   ([Stake: game events](https://stake.com/provably-fair/game-events))
3. **De server beslist over uitstappen, met zijn eigen klok.** Wat de speler op zijn scherm ziet, telt alleen als bovengrens.
   Automatisch uitstappen is de manier om reactiesnelheid en vertraging uit te schakelen.
   ([Welingelichte Kringen: telt jouw klik of de servertijd?](https://www.welingelichtekringen.nl/partnerposting/je-cash-out-bij-een-crashgame-kwam-te-laat-telt-jouw-klik-of-de-servertijd),
   een gesponsord stuk, maar de uitleg klopt met de rest; [03-ui T-39](../03-ui/07-toegankelijkheid.md))
4. **Vertraging eerlijk verwerken (lag compensation):** de server beoordeelt een actie zoals de speler die zag, maar alleen
   binnen een kort venster, en zonder de speler informatie te geven die hij nog niet mocht hebben.
   ([Gambetta: Lag Compensation](https://gabrielgambetta.com/lag-compensation.html),
   [Valve: Latency Compensating Methods](https://developer.valvesoftware.com/wiki/Latency_Compensating_Methods_in_Client/Server_In-game_Protocol_Design_and_Optimization))
5. **Klokverschil schatten met de rondetijd:** de helft van de heen-en-terugtijd, mediaan van een paar metingen, uitschieters
   eruit. ([GameDev.net: Clock synchronization of client programs](https://comic.gamedev.net/tutorials/programming/networking-and-multiplayer/clock-synchronization-of-client-programs-r2493))
6. **Animatie op de klok, niet op het aantal frames:** `requestAnimationFrame` met de tijdstempel, waarde uit een formule
   van de tijd, zodat een trage telefoon frames overslaat maar nooit achterloopt.
   ([MDN: requestAnimationFrame](https://developer.mozilla.org/docs/Web/API/Window/requestAnimationFrame))
7. **Tempo remmen.** De UKGC eist 2,5 s per ronde voor slots en 5 s voor andere casinospellen, geen turbo, één ronde per
   druk op de knop. Snellere spellen worden spannender gevonden en geven langere sessies en meer moeite met stoppen.
   ([UKGC RTS 14](https://www.gamblingcommission.gov.uk/standards/remote-gambling-and-software-technical-standards/rts-14-responsible-product-design),
   [UKGC: speed of play](https://www.gamblingcommission.gov.uk/consultation-response/online-games-design-and-reverse-withdrawals/summary-of-responses-introducing-speed-of-play-limits),
   [Harris & Griffiths: The Impact of Speed of Play in Gambling](https://pubmed.ncbi.nlm.nih.gov/28643152/))
   Wij zijn geen gokbedrijf en spelen met spelgeld, maar het is de beste maat die er is, en ons huisvoordeel per uur moet in
   de economie passen.

## 2. Toets

| Wat | Oordeel | Waar |
|---|---|---|
| Hoogvlieger nu: geen keuze, 33 s per vlucht, RTP 88%, uitkomst in de browser met `crypto` | fout, ombouwen klopt | `pages/vlucht.js:21`, `:150` |
| Mines nu: bommen in `S.mines.mines`, `u32 % n`, RTP oplopend 95,5 tot 99,2%, met kaartgeld boven 100% | fout | `pages/mines.js:7`, `:53-57` |
| Mines nu: snelle balk onder het veld, ladder met de volgende vermenigvuldigers, kans "x% veilig" | goed, houden | `pages/mines.js:28-34` |
| Concept: knalformule, RTP 97% voor elk doel, 3,96% direct knallen | klopt, exact nagerekend (§4) | `07-casino.md` §2.4 |
| Concept: `floor(100·0,97/(1−U))` in gewone kommagetallen | zwak: op 66 van ±43.000 rastergrenzen geeft het een ander knalpunt dan de exacte berekening. Niet merkbaar voor de RTP, wel voor "Controleer" als browser en server anders afronden | `snel.js:23`, `06-server-toeval` §3.1 |
| Concept: uitstappen geaccepteerd tot `m(servertijd + 0,3 s)` | onvolledig: zonder regel over wanneer de knal gemeld wordt, kan een valsspeler na het knalbericht nog uitstappen. In mijn sim levert dat 764% op | `07-casino.md` §2.4 |
| 06-server-toeval: "na de knal altijd verloren" | veilig, maar te streng: bij 100 ms vertraging zakt de RTP van wie met de hand uitstapt naar 95,4%, bij 200 ms naar 94,1% | §3.6 |
| Concept: tempo 1×, 2×, 3× voor alle spellen | fout voor Hoogvlieger: daar is de tijd het spel. 3× zou drie keer zoveel rondes per uur geven | `07-casino.md` §2 |
| Concept Mines: vermenigvuldiger op 2 decimalen naar beneden | zwak: RTP per stap 96,25% (2 bommen, 3e vakje: 1,2597 wordt 1,25) tot 97,00%. Geen "vaste 97%" | §2.5 |
| Concept: Mines vast op 1, 3, 5, 10, 15, 20, 24 | kan ruimer: elk aantal van 1 tot 24 heeft dezelfde RTP | §2.5 |
| Concept: verbinding kwijt, dan geldt de automatische grens | goed | §2.4, §8.3 |
| Concept: geen rem op het tempo behalve 0,7 s per ronde | te zwak: op 1,01× zijn dat 86 rondes per minuut en ±3,1 U verwacht verlies per uur | §4.2 |
| Witwassen op 1,01× (route 38) | opgelost door "kleur volgt het geld" (07 §5.5): zwart erin is zwart eruit | 10-balans |

## 3. Hoogvlieger: definitieve regels

**Regels.** Je kiest een inzet en "Automatisch uitstappen bij" (altijd ingesteld: standaard 2,00×, van 1,01× tot 1.000×,
stappen van 0,01). Na "Opstijgen" loopt de vermenigvuldiger op als `m(t) = e^(0,12·t)` (t in seconden servertijd). Tik op
**Uitstappen** voor de knal en je krijgt `inzet × x`. Knalt hij eerder, dan ben je je inzet kwijt. Je vliegt alleen.

**Trekking (server, exact):**

```js
// n = 52 bits uit de stroom (r.u52()), als BigInt
const T52 = 1n << 52n;
let c = (97n * T52) / (T52 - n);          // knalpunt in honderdsten, naar beneden
c = c < 100n ? 100n : c > 100000n ? 100000n : c;   // 1,00× tot 1.000×
const tKnal = Math.log(Number(c) / 100) / 0.12;    // seconden na de start
```

Uitstappen op x (honderdsten, ≥ 101) **wint als c ≥ x**. Dus: P(winst) = 0,97 / x en de RTP is **97,00% voor elk doel**.
Gelijk is gewonnen: knalt hij op 2,00× en stap je uit op 2,00×, dan krijg je 2,00×.

| Doel | 1,01 | 1,5 | 2 | 3 | 5 | 10 | 100 | 1.000 |
|---|---|---|---|---|---|---|---|---|
| Kans op winst | 96,04% | 64,67% | 48,50% | 32,33% | 19,40% | 9,70% | 0,97% | 0,097% |
| Tijd tot dat punt | 0,08 s | 3,4 s | 5,8 s | 9,2 s | 13,4 s | 19,2 s | 38,4 s | 57,6 s |
| Gemiddelde vluchtduur | 0,08 s | 2,7 s | 4,0 s | 5,4 s | 6,5 s | 7,3 s | 8,0 s | 8,1 s |

- **Direct knallen**: knalpunt 1,00× in **3,96%** van de vluchten (1 − 0,97/1,01). Mediaan knalpunt 1,94×.
- **Maximale winst** 1.000× (bereikt in 0,097% van de vluchten). Maximale inzet blijft `min(0,02·U·kaartK·lidK, maxUit/1.000)`.
- **Uitbetaling** `floor(inzet × x / 100)` in centen. x heeft twee decimalen, dus er valt hooguit één cent weg.
- **Narekening** (eigen script): exact 97,0000% op alle twaalf geteste doelen; simulatie 4 mln. vluchten 97,01% op 1,01×,
  96,98% op 1,5×, 96,92% op 2× (alle binnen 2 se). Gewone kommagetallen wijken op 66 rastergrenzen af: **BigInt verplicht**
  in `gedeeld/casino/hoogvlieger.js`, zodat browser en server hetzelfde knalpunt narekenen.

**Uitstappen, knal en de klok (de regel).** De server rekent met `t_a` = zijn eigen tijd bij aankomst van het verzoek
minus `t_start`. Hij kent per vlucht een **genade W** (zie onder). Het verzoek draagt `x_gezien` (wat op het scherm stond).

```text
x  = min(x_gezien, floor(100·m(t_a)))          // nooit meer dan je zag, nooit meer dan nu bereikt is
gewonnen  als  t_a ≤ tKnal + W  en  x ≤ c  en  x ≥ 101
anders    verloren (ook als het verzoek na tKnal + W binnenkomt)
automatisch: de server zet bij de start een timer op tijd(auto); is auto ≤ c, dan is de vlucht op dat moment
             gewonnen op `auto`. Wat het eerst komt (hand of automatisch, in servertijd) telt; het tweede krijgt het
             bewaarde antwoord.
```

- **Het knalbericht gaat pas weg op `tKnal + W`.** Dat is de hele beveiliging. Wie het bericht nog niet heeft, weet alleen
  dat de knal later dan `t − W − d` viel, en een claim die daarop leunt komt altijd na het venster binnen (sim: 0% terug).
  Komt het bericht wel meteen, dan claimt een valsspeler "knal − 0,01" (sim: 764%).
- **W per vlucht**: `W = klem(rtt_p90 / 2 + 80 ms, 150 ms, 500 ms)`. De browser meet `rtt` zelf (mediaan van de laatste vijf
  casinoverzoeken, uitschieters weg) en stuurt het mee bij `start`. Liegen helpt niet: een grotere W geeft niemand informatie
  eerder, alleen een groter overschot op het eigen scherm.
- Effect (sim, speler mikt op 2× met de hand, reactie ±150 ms):

| Vertraging per kant | Zonder genade | W = 0,25 s | W = 0,5 s |
|---|---|---|---|
| 30 ms | 96,19% | 96,96% | 96,85% |
| 100 ms | 95,40% | 96,95% | 97,04% |
| 200 ms | 94,08% | 96,96% | 97,04% |
| 400 ms | 91,94% | 94,90% | 97,00% |

- **Prijs**: het scherm loopt `W + d` door na de echte knal (bij 0,35 s is dat 4,3% boven het knalpunt). Daarom: zodra het
  bericht er is, springt de teller terug naar het knalpunt met de tekst "Geknald bij 2,31×". Wie op het scherm na het
  knalpunt tikte, verliest, en de geschiedenis laat zijn `x_gezien` naast het knalpunt zien, zodat het uit te leggen is.
- **Tijd in de browser.** Het startantwoord bevat `t_srv_verstuurd − t_start` (meestal 0). De browser zet
  `t0_lokaal = performance.now_bij_ontvangst − rtt/2 − (t_srv_verstuurd − t_start)` en tekent `m(performance.now() − t0)`.
  Geen `Date.now()`, geen wereldwijde klok nodig. Tab weg en terug: hij rekent gewoon de goede tijd uit.
- **Na uitstappen** is de vlucht klaar en gaat het knalpunt mee in het antwoord: als getal in de geschiedenisstrook, niet
  als doorvliegende animatie. "Kijk hoe ver hij nog ging" is een spijt-trucje dat tot najagen aanzet.
- **Verbinding kwijt**: de automatische grens geldt (die staat altijd aan). Wie op 1.000× staat en wegvalt, verliest bijna
  zeker; daarom toont de knop dat ook ("Automatisch uitstappen: uit (1.000×)").
- **Wijzigen tijdens de vlucht** kan niet: de automatische grens ligt vast bij de start (eenvoudig na te rekenen).

### 3.1 Protocol in stappen

1. `POST /api/casino/ronde {ronde_id, spel:'hoogvlieger', inzet, keuze:{auto:200, rtt:96}}`. Server: controles uit 06 §3.4,
   nonce +1, `n = r.u52()`, `c`, `W`, `t_start = nu + 120 ms` (klaarzetten, verdekt de vertraging van het antwoord), timers
   op `t_start + tijd(auto)` als auto ≤ c en op `t_start + tKnal + W`. Toestand `{c, W, t_start, auto}` alleen op de server.
2. Antwoord: `{status:'open', zicht:{t_start, t_srv, W_ms, auto}, tegoed}` (de inzet is afgeboekt).
3. Browser opent `GET /ronde/:id/wacht` (long-poll, uiterlijk 60 s; na een herstart rekent de server het antwoord uit
   `t_start` en `c`). Antwoord bij automatisch uitstappen (`{klaar, x:auto, c, uit}`) of op `tKnal + W` (`{klaar, x:null, c}`).
4. Uitstappen met de hand: `POST /api/casino/actie {ronde_id, stap:1, actie:'uit', arg:{x_gezien}}`. Server past de regel
   hierboven toe, boekt uit en antwoordt `{klaar, x, c, uit, tegoed}`. Het lopende `wacht` krijgt hetzelfde antwoord.
5. Tweede klik, herhaald verzoek, of automatisch en hand tegelijk: het bewaarde antwoord van stap 4 (idempotent op
   `ronde_id` en `stap`).
6. Verversen: `opstart.open_rondes` geeft `zicht`; de browser hervat de curve op de goede tijd of toont de uitslag.
   Afsluittaak: `t_start + tKnal + W + 5 s` voorbij en nog open, dan klaar volgens de regel.

### 3.2 Scherm op 390 px (portret, 844 hoog)

```
┌ 48 px  ←  Hoogvlieger            € 12.400   ⋯ ┐
│ strook 28 px: laatste 20 knalpunten (rood < 2×, wit, goud ≥ 10×), tikbaar   │
│ canvas 390 × 300: lucht, as 0..max(8 s, 1,15·t) en 1..max(2, 1,2·m)        │
│   curve m(t) als één pad van 64 punten, vliegtuig op de kop, rookspoor        │
│   teller midden 56 px: "2,37×"  (DOM, niet in het canvas)                   │
│   onder de teller 15 px: "Automatisch uit bij 3,00×"                        │
│ regel 20 px: Netto deze sessie −€ 1.200 · Spelgeld                          │
│ bedieningsbalk 72 px (ruststand):                                           │
│   [− € 500 +]  [Auto 2,00× ✎]  [ Opstijgen € 500 ]  (knop 168 × 56)         │
│ tijdens de vlucht: één knop over de volle breedte 358 × 64:                  │
│   "Uitstappen  € 1.185"  (bedrag loopt mee), na een tik: "Even wachten…"     │
│ na afloop (1,0 s): "Uitgestapt op 2,37×, je krijgt € 1.185" of               │
│   "Geknald bij 1,64×. € 500 kwijt", daarna weer de ruststand                │
└──────────────────────────────────────────────┘
```

- Tekenen: achtergrond één keer op een eigen canvas, per frame alleen curve, vliegtuig en rook (≤ 2 ms). DPR ≤ 1,5. De
  teller in de DOM verandert alleen als de waarde op 0,01 verandert. De lus stopt bij de uitslag.
- Het beeld bepaalt niets: alleen `x_gezien` gaat mee, en de server neemt het minimum met zijn eigen waarde.
- Knop "Auto" opent een paneel met snelkeuzes 1,5 · 2 · 3 · 5 · 10 en een invoerveld; geen snelheidsknop.
- `prefers-reduced-motion`: geen vliegtuig en rook, wel de curve en de teller. `aria-live` alleen bij de uitslag.

## 4. Mines: definitieve regels

**Regels.** 5×5 vakjes. Kies 1 tot 24 bommen (snelkeuze 1, 3, 5, 10, 24; − en + voor de rest). Tik vakjes open. Elk veilig
vakje verhoogt de vermenigvuldiger; "Uitbetalen" wanneer je wilt. Een bom: inzet kwijt. Alle veilige vakjes open of de
volgende stap boven 5.000×: je wordt automatisch uitbetaald.

**Vermenigvuldiger (exact, vaste 97%):**

```text
P(k) = C(25−m, k) / C(25, k)          kans dat k vakjes op rij veilig zijn bij m bommen
x(k) = 0,97 / P(k)                    als breuk bewaard (teller en noemer in BigInt)
uitbetaling = floor(inzet_centen × 97 × C(25,k) / (100 × C(25−m,k)))
getoond: x(k) naar beneden op 2 decimalen ("×1,25"); je krijgt nooit minder dan getoond × inzet
stap k+1 wordt alleen aangeboden als x(k+1) ≤ 5.000
```

- **RTP**: 97,00% bij elke stap en elk aantal bommen, op één cent na. Narekening: laagste RTP per stap 96,94% bij een inzet
  van €10, 96,999% bij €1.000. Met de oude afronding op 2 decimalen was dat 96,25%.
  Simulatie 2 mln. rondes, alle 24 aantallen, willekeurig doel: 94,66% ± 2,42 (2 se); de spreiding komt van de
  uitbetalingen tot 5.000×; de exacte som is leidend.

| Bommen | 1e vakje | 2e | 3e | Stappen | Laatste stap | Kans daarop |
|---|---|---|---|---|---|---|
| 1 | 1,01 | 1,05 | 1,10 | 24 | 24,25 | 1 op 25 |
| 3 | 1,10 | 1,25 | 1,44 | 22 | 2.231,00 | 1 op 2.300 |
| 5 | 1,21 | 1,53 | 1,95 | 18 | 2.454,10 | 1 op 2.530 |
| 10 | 1,61 | 2,77 | 4,90 | 11 | 3.167,53 | 1 op 3.265 |
| 15 | 2,42 | 6,46 | 18,59 | 7 | 3.885,66 | 1 op 4.006 |
| 20 | 4,85 | 29,10 | 223,10 | 4 | 2.454,10 | 1 op 2.530 |
| 24 | 24,25 | | | 1 | 24,25 | 1 op 25 |

- **Maximale winst** 5.000×; maximale inzet `min(0,02·U·kaartK·lidK, maxUit/5.000)`, dus nooit een uitbetaling die
  wordt afgekapt.
- **De bommen blijven op de server**: `bommen = r.schud([0..24], m).slice(0, m)` (Fisher-Yates met afwijzen, 06 §3.1). Ze
  staan in `toestand` en komen pas in `zicht` als de ronde klaar is (bom geraakt of uitbetaald), dan allemaal.

### 4.1 Protocol in stappen

1. `POST /ronde {ronde_id, spel:'mines', inzet, keuze:{bommen:5}}`: afboeken, bommen leggen. Antwoord `zicht:{m, open:[],
   stap:0, x:1, volgende:'1,21', kansVeilig:0,8}`.
2. `POST /actie {ronde_id, stap:k+1, actie:'open', arg:{vak}}`: vak 0..24 en nog dicht, anders 409. Bom: klaar, alle bommen
   in `zicht`, uit 0. Veilig: `open` erbij, `x`, `volgende`; automatisch uitbetalen als er niets meer te openen valt of de
   volgende stap boven 5.000× komt.
3. `POST /actie {ronde_id, stap:k+1, actie:'uit'}` (alleen met k ≥ 1): uitbetalen, klaar, alle bommen in `zicht`.
4. Dubbele tik: zelfde `stap` en actie geeft het bewaarde antwoord; andere actie op dezelfde stap: 409 `stap` met de toestand.
5. Snel tikken: één verzoek tegelijk; een tweede tik tijdens het wachten komt in een rij van één en gaat weg zodra het
   eerste antwoord veilig is. Het vakje draait al half om (120 ms) en toont diamant of bom pas bij het antwoord.
6. **Verversen midden in een ronde**: `open_rondes` geeft `zicht`; het veld staat er weer met dezelfde open vakjes, dezelfde
   vermenigvuldiger en knop. Wisselen van spel kan; terugkomen ook. Na 24 uur rondt de afsluittaak af: uitbetalen wat er
   staat, of de inzet terug als er nog geen vakje open is. Zaad wisselen kan niet zolang de ronde open is (06).

### 4.2 Scherm op 390 px

```
┌ 48 px kopbalk ┐
│ regel 40 px: "×1,95"  groot · "volgende ×2,53 · 72% veilig"                │
│ veld 358 × 358: 5 × 5 vakjes van 66 px met 7 px tussenruimte (canvas)       │
│ ladder 36 px: volgende vijf vermenigvuldigers, de eerste gemarkeerd           │
│ regel 20 px: Netto deze sessie · Spelgeld                                   │
│ balk 72 px ruststand: [− € 500 +]  [Bommen − 5 +]  [ Start € 500 ]           │
│   snelkeuze bommen erboven als chips van 48 px: 1 · 3 · 5 · 10 · 24          │
│ tijdens de ronde: [Willekeurig] (110 px) + [ Uitbetalen € 975 ] (240 × 56)   │
│ na afloop: alle bommen zichtbaar, "Boem. € 500 kwijt na 3 veilige vakjes"    │
│   of "Je krijgt € 975 (×1,95)", knop wordt "Nog een keer € 500"              │
└───────────────┘
```

Past zonder scrollen: 48 + 40 + 358 + 36 + 20 + 72 + 48 = 622 px plus marges, ruim onder 844 en ook binnen 667 (iPhone SE)
als de ladder daar wegvalt.

## 5. Tempo en de rem

Huisvoordeel 3% telt per ronde, niet per vakje of per seconde vliegen: het verlies per uur hangt alleen af van het aantal
rondes. Verwacht verlies per uur op maximale inzet (eigen sim; ronde = vlucht + 0,25 s start + W + 1 s uitslag + 0,4 s duim):

| Spel en speelwijze | Rondes per minuut | Verlies per uur | Met de rem |
|---|---|---|---|
| Hoogvlieger, doel 1,01× | 29 | 1,04 U | 15/min, 0,54 U |
| Hoogvlieger, doel 1,5× | 12,8 | 0,46 U | gelijk |
| Hoogvlieger, doel 2× | 10 | 0,36 U | gelijk |
| Hoogvlieger, doel 10× | 6,5 | 0,23 U | gelijk |
| Hoogvlieger zonder rem, alleen 0,7 s per verzoek | 86 | 3,09 U | |
| Mines, 1 vakje per ronde | 30 (zonder rem tot 86) | 0,54 U (1,54 U) | 30/min, 0,54 U |
| Ter vergelijking: slots op maximale inzet (07 §5.6) | 20 | 0,48 U | |

**De rem:** een vaste minimale rondetijd van start tot start, door de server afgedwongen (409 `te_snel` met `wacht_ms`, de
knop telt af in plaats van een foutmelding):

- **Hoogvlieger 4 s**, **Mines 2 s**. Daarmee blijft elk snel spel onder ±0,55 U per uur op de hoogste inzet, gelijk aan de
  slots. De meeste spelers merken het niet (een vlucht op 2× duurt al 6 s per ronde).
- **Geen snelheidsknop** voor Hoogvlieger (de klok is het spel) en voor Mines geen automatisch spelen.
- **Automatisch spelen bij Hoogvlieger** mag (50 / 100 / 250 rondes per lidmaatschap), met verplichte stopgrens op saldo,
  dezelfde 4 s, en **zonder** "inzet verhogen na verlies" of "na winst". Een inzetverdubbelaar is een verliesjager in een knop.
- De herinnering uit 07 §7 (elke 15/30/60 min met netto) geldt ook hier, plus netto deze sessie altijd zichtbaar.
- Rate limit van 06 (`ronde` 4 per s) blijft als technische grens; de rem hierboven is de spelregel.

## 6. Tests

1. `hoogvlieger.knal(n)` in Node en browser: 10.000 vaste `n`, waaronder alle 66 rastergrenzen uit mijn script, geven
   hetzelfde knalpunt. Exacte telling P(c ≥ x) voor x = 1,01 … 1.000 is 0,97/x op 2⁻⁵² na.
2. Server, 200.000 vluchten met automatisch uitstappen op 1,01 / 2 / 10: RTP binnen 3 se van 97%; direct knallen 3,96% ± 3 se.
3. Klokregel met een nepklok: uitstappen op `tKnal − 1 ms` wint; `x_gezien = c` op `tKnal + W − 1 ms` wint; op `tKnal + W + 1 ms`
   verliest; `x_gezien` hoger dan `m(t_a)` wordt teruggezet naar `m(t_a)`; `x_gezien` boven c verliest.
4. Geen enkel antwoord, ook niet `wacht`, bevat `c` of `tKnal` vóór `tKnal + W` of vóór uitstappen (zoeken in alle bodies en
   in `window`). Idem voor de bommen bij Mines zolang de ronde open is.
5. Automatisch en hand tegelijk (nepklok): één uitbetaling, beide verzoeken krijgen hetzelfde antwoord.
6. Verbinding weg na de start: de vlucht eindigt op de automatische grens; verversen toont de uitslag zonder dubbele boeking.
7. Mines: voor elke m en k is `uitbetaling(inzet)` gelijk aan `floor(inzet × 97 × C(25,k) / (100 × C(25−m,k)))`; RTP per stap
   ≥ 96,9% vanaf €10 inzet; stap boven 5.000× wordt niet aangeboden; laatste veilige vakje betaalt automatisch uit.
8. Mines: zelfde vak twee keer, vak 25, `uit` zonder open vakje, oude `stap`: 409. Verversen midden in een ronde: zelfde veld.
9. Rem: twee starts binnen 4 s (Hoogvlieger) of 2 s (Mines) geeft `te_snel`; automatisch spelen haalt nooit meer dan 15 rondes
   per minuut.
10. Prestaties (Playwright, 4× CPU-vertraging, 390 × 844): curve gemiddeld ≥ 55 fps, geen lange taak boven 50 ms in een vlucht.

## 7. Wat eruit kan en wat moet blijven

**Eruit**: heel `pages/vlucht.js` als spel (vliegdekschepen, items, natuurkunde, `avPlan`, `AVC.vipLT`); de tekening van het
vliegtuig (`avPlane`) mag mee naar het nieuwe canvas. Uit `mines.js`: `MN_RTP` met oplopende RTP, `mnRand` met `crypto`,
`S.mines`, `MN_MAX = 10000`, de tekst "RTP van 95,5% tot 99,2%". **Blijven**: de Mines-balk onder het veld, de ladder, "x%
veilig", "Willekeurig vakje", de SVG's van diamant en bom (gerasterd voor het canvas), de geschiedenisstrook van Hoogvlieger.

## 8. Vijf beslispunten voor de hoofdontwerper

1. **Genade W met uitgesteld knalbericht** in plaats van "na de knal altijd verloren" (06) of "+0,3 s" zonder uitstel
   (07). Advies: W = klem(rtt_p90/2 + 80 ms, 150, 500 ms) en het knalbericht pas op `tKnal + W`. *Risico zonder*: spelers met
   een gewone 4G-verbinding krijgen 94 tot 95% in plaats van 97%, of (zonder uitstel) een lek van honderden procenten.
2. **Mines met exacte vermenigvuldiger, uitbetaling op de cent.** Advies: ja, getoond op 2 decimalen naar beneden.
   *Risico zonder*: "vast 97%" klopt niet (tot 96,25%) en de tabel op de website is niet waar te maken.
3. **Rem van 4 s (Hoogvlieger) en 2 s (Mines) van start tot start.** Advies: ja, in `casino-data.js` als `minRonde_ms`.
   *Risico zonder*: op 1,01× of met één vakje zes keer zo veel verlies per uur als bij de slots, en het casino wordt een
   tijdverslinder voor wie al moeite heeft met stoppen.
4. **Geen snelheidsknop en geen inzetverhoger in automatisch spelen** voor deze twee spellen. Advies: ja. *Risico zonder*:
   tempo en najagen in één knop.
5. **Knalpunt met BigInt in gedeelde code**, en "Automatisch uitstappen" altijd aan. Advies: ja. *Risico zonder*: "Controleer"
   geeft af en toe een ander knalpunt dan de server, en wie wegvalt zonder grens verliest zonder uitleg.

**Bezwaar tegen de koers**: geen.
