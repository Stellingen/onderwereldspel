# Inventaris 02: geld, bezit en spullen (klikspel)

Doorgelicht op 10 december 2026, alleen gelezen, niets veranderd. Paden zijn relatief aan `public/js/` tenzij anders vermeld.
Rendementen zijn doorgerekend met de formules uit de code (node, los script in de scratchmap, niet in de repo).

## 0. Kort

- **Alles draait in de browser en vertrouwt de klok van de speler.** `now()` is `Date.now()` (data.js:10). Rente, deposito's,
  koersen, huur, kas, witwastijden, kopers voor auto's en wachttijden lezen allemaal die klok. De server slaat het JSON-blok
  zonder controle op en meldt alleen een sprong in vermogen boven `max(75 mln, 3× vorig vermogen)` (server.js:163-171).
- **Koersen en vastgoedprijzen zijn een vaste functie van de tijd**, voor iedereen gelijk en dus ook voor de toekomst uit te
  rekenen (`MK.price(f, Date.now()+3600e3)` in de console; `window.MK`, market.js:75). De crashtijd van elke memecoin
  ligt vast in `MK.coin(k).end`.
- **Witwasfout die geld maakt**: bij witwassen via een zaak en bij Ome Kees boven €500.000 gaat het zwarte deel twee keer
  van je zwart af (witwas.js:227 en :232). Nagerekend: zwart 1.500, ronde van 500 → zwart 500 en wit 1.000 in plaats van 1.000/500.
- **Balans**: zaken verdienen 2,7% tot 8% van de prijs per uur (terug in 12 tot 37 uur). Deposito's geven 0,67% tot 1,1% per uur
  zonder risico en met een maximum per deposito dat bij de hoogste rang €131 miljard is. OnderCoin groeit door "staking" 16,9%
  per dag (×108 in 30 dagen). Beleggingspanden (vastgoedmarkt) leveren minder op dan de spaarrekening. Er is geen geldafvoer
  die meegroeit: rijke spelers groeien exponentieel.

## 1. Systemen: wat kan de speler, welke getallen, hoe staat het in de spelstand

### 1.1 Geldsoorten (state.js:91-104)
- `S.cash` = contant geld; `S.zwart` = het deel daarvan dat zwart is. `wit() = cash − zwart`.
- `S.cash` heeft een setter (state.js:97-99): elke daling van `S.cash` haalt automatisch hetzelfde bedrag van `S.zwart`
  (uitgeven gaat "eerst van zwart"), behalve als `zwWit` aan staat (`spendWit`, state.js:104) of als je op de casinopagina zit.
- `S.bank` = spaarrekening. Bank, deposito's, beleggen, zaken, woningen en garage-uitbouw kosten wit geld; wapens, kleding,
  training, inrichting (contant) gaan eerst van zwart.
- Start: €250 (`GAME_CONST.startCash`, data.js:27).

### 1.2 Bank: spaarrekening (pages/bank.js)
- Rente per uur: 0,10% / 0,12% / 0,15% (gewoon / VIP / High roller), `SAV_RATE=.001` × `BANK_T=[1,1.2,1.5]` (bank.js:5,8,18).
  Per dag 2,43% / 2,92% / 3,66% met rente op rente. Geen maximum op het saldo.
- Bijgeschreven elke minuut in `bankTick(mins)`: `S.bank *= (1+r)^(mins/60)` (bank.js:58). Offline tot 12 uur: `tick()` kapt
  `mins` op 720 (main.js:14).
- Storten en opnemen alleen via de pinautomaat (overlay, bank.js:64-118, 340-356); storten alleen wit (`spendWit`, bank.js:111).
- Transacties: `S.bkTx`, laatste 30, alleen wat de spaarrekening raakt (bank.js:253-254).
- Niet kwijt bij arrestatie (opmerking bank.js:4).

### 1.3 Bank: deposito's
- Looptijden en rente (bank.js:11-15):

| Looptijd | Gewoon | VIP | High roller | Per uur (gewoon / VIP / HR) |
|---|---|---|---|---|
| 2 uur | 1,5% | 1,8% | 2,2% | 0,75 / 0,90 / 1,10% |
| 4 uur | 3,0% | 3,6% | 4,4% | 0,75 / 0,90 / 1,10% |
| 8 uur | 5,5% | 6,6% | 8,0% | 0,69 / 0,83 / 1,00% |
| 12 uur | 8,0% | 9,6% | 11,6% | 0,67 / 0,80 / 0,97% |

- Plekken: 2 / 5 / 10 (`DEP_SLOTS_T`, bank.js:8). Minimaal €1.000 (bank.js:16). Maximaal per deposito
  `250.000 × 2^rangindex` (bank.js:17): met 20 rangen is dat bij Peetvader €131 miljard (README.md:292 zegt nog €512 mln).
- Eerder opzeggen: 2% kosten, geen rente (`DEP_EARLY`, bank.js:16, 379).
- Uitbetaling als `d.t1 <= now()`: `Math.round(a*(1+r))` naar de spaarrekening (bank.js:61-62).
- Spelstand: `S.dep=[{id,n,h,a,r,t0,t1,v:2}]`; `depFix` zet oude deposito's (1u/6u/24u/72u) om (bank.js:23-24).

### 1.4 Bank: beleggen (fondsen) en koersmodel (market.js, bank.js:194-232)
- Vier fondsen (market.js:22-26):

| Fonds | Uitkering per uur `y` | Per dag | 30 dagen | Basiskoers | Kosten | Risico |
|---|---|---|---|---|---|---|
| Staatsobligaties | 0,22% | 5,4% | ×4,9 | 100 | 0,25% | 1 |
| Vastgoedfonds Zuidas | 0,32% | 8,0% | ×10 | 250 | 0,5% | 2 |
| Haven Rotterdam NV | 0,45% | 11,4% | ×25,5 | 40 | 0,75% | 3 |
| OnderCoin | 0,65% | 16,9% | ×108 | 3 | 1% | 5 |

- De uitkering wordt niet uitgekeerd maar vergroot je aantal stukken: `p.u *= 1+g` (bank.js:59). Rente op rente dus.
- Kosten bij kopen én verkopen, × (1 − 15%/40% lidmaatschap) × (1 − 1% per level Handel, tot 50 levels) (bank.js:29; data.js:328).
- Totaalplafond op de ingelegde kostprijs: €100k / €300k / €1 mln × (1 + rangkracht) (bank.js:8,26); rangkracht `RKP` loopt
  tot 11 (data.js:22), dus maximaal €1,2 / 3,6 / 12 mln. Groei door uitkering telt niet mee voor het plafond.
- Koers: `prijs = basis × e^(X − σ²/2)`, X = som van "bewegende vensters" van een Brownse beweging (W(t+L) − W(t))/√L met
  vensters van 1440, 240/168/72, 12/8/6/4 en 0,5 uur (market.js:9-33). Stap 10 seconden,
  vaste seed per fonds, epoch 1-1-2026. Geen drift: de verwachte koers is altijd de basiskoers; schommeling (σ totaal)
  ±1,8% (obligaties) tot ±65% (OnderCoin). Het rendement komt dus volledig uit de uitkering.
- Spelstand: `S.inv = {fondsId: {u: stukken, c: kostprijs, paid: ontvangen uitkering, bp: gemiddelde aankoopkoers}}`.

### 1.5 Bank: nieuwe coins (market.js:37-73)
- Elke 4 uur een nieuwe coin, start willekeurig binnen het eerste uur (`t0`). 60% meme, 40% echt (u01 < .6).
- Meme: groei per 5 min (0,24-0,38)/12 in log, σ 0,065; crashkans per uur `g×12 + 0,05 + σ²×6` ≈ 0,37; maximaal 30 uur;
  bij 50× crasht hij zeker. Bij crash: positie weg, kostprijs kwijt (bank.js:52-53).
- Laatste 4 minuten voor een crash zakt de koers al lineair naar 15% (market.js:64-65). Dat is een zichtbaar signaal om te verkopen.
- Echt: σ 0,028 per 5 min, drift (0,0012-0,0042)/12 minus σ²/2 per stap, dus ongeveer vlak tot licht dalend; na 48 uur
  verkocht tegen de laatste koers naar de spaarrekening (bank.js:54).
- Naam verraadt het type in 75-85% van de gevallen (market.js:51: meme krijgt 75% memenaam, echt 85% echte naam).
- Kosten 1,2% per kant, geen uitkering.

### 1.6 Witwassen (pages/witwas.js, uitbreiding in pages/bezit-extra.js:80-107)
- **Via je zaak**: minigame (24 s, 8-12 bonnen, verdenking; witwas.js:153-194). Belasting per soort: 9% / 21% / 25,8% / 37,8%
  (witwas.js:20-33; bezit-extra.js:81-107). Snelheid per minuut = dagomzet/240 × M (M 35-150). Per speldag maximaal 3× wat
  de zaak per speldag verdient (`WW_CAPX`, witwas.js:17,43). Duur = 45 s + bedrag/snelheid. Eén ronde tegelijk per soort zaak.
  Mislukt (verdenking 100%): 30% in beslag, +20% hitte (witwas.js:223). Gedeeltelijk: alleen `k/n` van het bedrag gaat door.
  Vastgoedzaken wassen niet (witwas.js:34).
- **Ome Kees**: 60% naar minimaal 25%: −20% × (aantal keer/60)^0,7 en −15% × rang/19 (witwas.js:18, 57-58). Tot €500.000
  meteen, daarboven 10 minuten (één tegelijk). Plafond per speldag €25.000 × 1,7^rang (witwas.js:45): Peetvader ±€600 mrd.
  Elke keer vanaf €5.000 telt voor de band.
- **Casino**: zwart inzetten, winst is wit. Verdenking per ronde `(zwart/limiet×35 + 0,04) × spel × lidmaatschap × ogen`
  (state.js:142-146). Ban 30/20/10 minuten.
- Spelstand: `S.ww={day,zaak,kees,by,hist}`, `S.wwJobs={zaakId|'kees':{a,got,t0,t1}}`, `S.kees={n,sum}`, `S.cz`.

### 1.7 Bedrijven (data.js:218-260, 521-557; state.js:346-358; pages/bezit.js)
- 46 zaken van €4.000 (Fietsverhuur) tot €9 mln (Grand Casino), zes categorieën (dienst, horeca, toerisme, auto, handel,
  vastgoed). Inkomen per speldag (4 uur) op level 1: `prijs × 0,25 × (prijs/5000)^−0,14`, vastgoed × 1,2 (data.js:257-258).
- Elke volgende vestiging × 1,25 duurder (data.js:250). Maximaal 10 / 12 / 15 vestigingen per zaak (data.js:247).
- Upgrades level 1→5: kosten 0,6 / 1,1 / 1,9 / 3,2 × prijs, inkomen ×1 / 1,5 / 2,2 / 3,1 / 4,3 (data.js:248, 251).
- Bonus op alles (state.js:348-349): ×1,25 basis × (1 + 0,5% per vestiging + 0,25% per upgrade, max +50%) × (1 + 3% per rang
  + 0,5% per level) × handel × familie × outfit × klem.
- Uitbetaling: het inkomen loopt per minuut in de kas (`S.kas`) en wordt op 00/04/08/12/16/20 uur lokale tijd uitbetaald
  als wit contant geld (state.js:354-357). Offline maximaal 12 uur.
- Spelstand: `S.biz2={zaakId:[level,level,...]}`, `S.kas`, `S.kasDay`.

### 1.8 Woningen (pages/woningen.js, data.js:423-452)
- 12 woningen van Kraakpand (€6.500, huur €180 per speldag) tot Landgoed (€3,9 mln, €32.500). Onder de brug is gratis.
- Kopen met wit geld of van de bank; huren (eerste speldag vooruit, daarna elke 4 uur van bank of wit). Na 7 speldagen
  achterstand uitzetting; schuld blijft in `S.rentOwed` (woningen.js:52-70).
- Prijs volgt een index per woningsoort per speldag (woningen.js:18-29): trend `(1+g/4)^dag` tot het plafond `cap`, stap
  `vol×z + golf − 6% terugtrek naar de trend`, begrensd op 0,65× tot 1,15× de trend. Volatiliteit 1,2% (kraak) tot 3,4% (villa)
  per speldag. Seed vast, startdag 1-11-2026, voor iedereen gelijk.
- Verkopen: marktwaarde − 5% makelaar, naar de bank (woningen.js:35, 92-97). Woningen van vóór 4-11-2026 houden minstens de
  oude groeicurve (woningen.js:34).
- Spelstand: `S.home`, `S.owned={id:{b,t,xp}}`, `S.rent={id,paid,debt,late}`, `S.rentOwed`.

### 1.9 Vastgoed als belegging (woningen.js:37-46, 98-106; bezit.js:247-277)
- Dezelfde woningen als belegging kopen, maximaal 5 per soort (`VG_MAX`), verhuurd voor 60% van de huurprijs per speldag
  op de bank (`VG_RENT`). Verkopen tegen marktprijs − 5%.
- Spelstand: `S.vg=[{id,b,t}]`, `S.vgPaid`.

### 1.10 Inrichting (pages/inrichting.js:630-690, data.js:454-513)
- 56 spullen van €60 tot €750.000, alleen effecten (energie, herstel, focus, onderduiken, vluchten), plafonds per effect
  (`FURN_CAP`, data.js:510). Plekken per woning 2 tot 15, VIP +2, High roller +5 (data.js:437).
- Kopen contant (eerst zwart) of van de bank (inrichting.js:682-685); verkopen alleen vanuit de opslag voor 50%, contant
  (inrichting.js:662, 689). Waarde verandert niet.
- Spelstand: `S.furn={id:1}` (neergezet), `S.furnStore={id:1}`.

### 1.11 Auto's en garage (pages/autos.js)
- Garage 2/4/6/8/10 plekken, uitbouw €25k / €90k / €300k / €900k wit (autos.js:3, 327).
- Auto heeft een vaste waarde `v` vanaf het moment van stelen (model `lo..hi`, bouwjaar, km, staat 0,72-1,08, skill en outfit
  erbij; autos.js:61-67). Waarde verandert daarna nooit; "nieuwprijs" is alleen tekst (`hi×1,7`, autos.js:218).
- Afzet:
  - Kopers: 3 biedingen per speluur (10 min), bod 0,68-1,10 × waarde, **wit geld**, helft naar de bank (autos.js:198-222, 330-331).
  - Heler: bestellingen per speldag, ×1,4 tot ×2,7, zwart met 0-50% wit afhankelijk van je band (autos.js:131-138, 347-349);
    spoedorder ×3; vanaf Compagnon elke auto ×1,1-1,2.
  - Inhuren: 70% van de helerprijs, 6-26 min, 3-15% mislukt (autos.js:147-165).
  - Autokerkhof (€80.000, vanaf rang RK[3]): 50% tot 73% van de waarde, zwart (autos.js:201-214).
  - Familie: 30% van de waarde (autos.js:291).
- Spelstand: `S.cars=[{id,n,v,b,c,year,km,staat,rep}]`, `S.garage`, `S.carSale={w,n}`, `S.orders`, `S.heler`, `S.helerJobs`,
  `S.sloop`, `S.sloopN`, `S.carDex`.

### 1.12 Wapens en uitrusting (pages/wapens.js, data.js:264-294, 559-577, actions.js:69)
- Vijf soorten (wapens.js:1 zegt nog "4 soorten"): 19 wapens (€250 knuppel tot €1,25 mln machinegeweer), 4 pantsers, 5 tools,
  4 communicatie, 5 vervoer (tot €1,8 mln helikopter). Per soort telt alleen het beste item.
- Kopen met contant (eerst zwart), niet onder je huidige beste, rang vereist. Geen verkoop, geen slijtage, geen waarde.
- Spelstand: `S.gear={id:true}`.

### 1.13 Wapenskins en kisten (pages/skins.js, alleen VIP en High roller)
- Vier kisten: €5.000 / €25.000 / €100.000 / €1 mln (skins.js:78-82). Verwachte waarde 88% (VIP) of 91% (HR) van de prijs
  (skins.js:83-88). Zes zeldzaamheden met vaste verkoopwaarde €1.000 tot €20 mln (skins.js:7-13).
- Verkopen kan altijd tegen de vaste waarde, naar contant (skins.js:246-252). Geen markt, geen handel tussen spelers.
- Spelstand: `S.skins=['patroon:wapen',...]`, `S.skinOn`, `S.wkLast`.

### 1.14 covers.js en gunart.js
- covers.js: alleen illustraties en teksten voor de casinospellen (lobby en voorpagina); geen geld. gunart.js: SVG-silhouetten
  voor wapens (en skins). Geen economie.

## 2. Wat stijgt en daalt, en hoe te misbruiken

| Wat | Beweegt? | Model | Misbruik |
|---|---|---|---|
| Fondsen | ja | deterministische Brownse vensters, geen drift (market.js) | toekomst uitrekenbaar; klok verzetten om te kopen/verkopen op een gekozen moment |
| Nieuwe coins | ja | vast pad per coin, crashtijd vast (`c.end`) | crashtijd uitlezen; in de UI zichtbaar dalen 4 min voor de crash; klok vooruit zetten tot net voor `end` |
| Woningprijzen / vastgoedmarkt | ja, per speldag | index met hash-ruis en sinusgolf, band 0,65-1,15× trend | morgen al bekend (`mktPrice(id, now()+DAY_MS)`); golf met periode 70-120 speldagen is te timen |
| Spaar / deposito | nee, vaste rente | tijd × rente | klok vooruit = deposito meteen klaar |
| Bedrijfsinkomen | nee | vast per level | klok heen en weer = elke keer 12 uur inkomen |
| Autowaarde | nee | vast bij stelen | klok vooruit = nieuwe biedingen (`saleWin = floor(now()/10 min)`, autos.js:219) |
| Skins | nee | vaste waarde | geen |
| Inrichting, wapens | nee | vaste prijs | geen |

Precieze misbruikroutes (alle bewijs in de code, niet in het echt geprobeerd):

1. **Klok heen en weer** (main.js:14): `dt=(t−S.last)/60000; S.last=t; mins=min(dt,720)`. Klok 12 uur vooruit: 12 uur kas,
   spaarrente, fondsuitkering en energie. Klok terug: `mins<0` wordt overgeslagen maar `S.last` gaat mee terug. Weer vooruit:
   opnieuw 12 uur. Onbeperkt herhaalbaar.
2. **Deposito's** (bank.js:61): klaar zodra `t1 <= now()`. Klok vooruit, uitbetaling, klok terug, nieuw deposito, herhalen.
3. **Huur van beleggingspanden** (woningen.js:44-46): klok 2.000 dagen vooruit geeft in één keer 500 speldagen huur
   (`n<500`). Daarna staat `S.vgPaid` in de toekomst, maar het geld is binnen.
4. **Kas**: `bizPayTick` betaalt uit bij `dayStart(t) > S.kasDay` (state.js:356-357); met de klok vooruit elke keer een uitbetaling.
5. **Koersen**: `MK` hangt aan `window` (market.js:75). `MK.coin(k).end` en `.endKind` geven de afloop van elke coin.
   Ook zonder console: de koers is voor iedereen gelijk, dus één speler kan een tabel publiceren.
6. **Kopers voor auto's**: drie biedingen per venster van 10 minuten op de klok; klok vooruit = nieuwe biedingen.
7. **Verversen**: weinig misbruik bij geld. Wapenkisten: uitslag ligt vast bij de klik (skins.js:3, 237). Witwasminigame:
   het geld gaat pas weg na de uitslag (witwas.js:222); verversen tijdens het spel laat het zwarte geld staan zonder straf.
   Een ronde met slechte uitslag ontlopen kan dus door te verversen (geen `pendingGame` zoals bij klussen, main.js:44).
8. **Console**: `S.cash=1e12` werkt; de server meldt alleen sprongen > max(75 mln, 3× vorig vermogen) (server.js:169).

## 3. Balans: rendement per euro per uur

Uitgangspunt: gewoon lidmaatschap, rang zonder bonus, bedrijfsinkomen met de vaste ×1,25 basis.

| Investering | Rendement per uur | Terugverdientijd | Risico | Schaal |
|---|---|---|---|---|
| Zaak, eerste vestiging €4.000-5.000 | 7,8-8,1% | 12-13 uur | geen | 10-15 vestigingen, ×1,25 per stuk |
| Zaak €90.000 (Nachtclub) | 5,2% | 19 uur | geen | idem |
| Zaak €900.000 (Havenloods) | 3,8% | 26,5 uur | geen | idem |
| Zaak €9 mln (Grand Casino) | 2,7% | 37 uur | geen | idem |
| Upgrade 1→2 | 0,83× het rendement van de eerste vestiging | | geen | |
| Upgrade 4→5 | 0,37× | | geen | |
| Vestiging 10 van dezelfde zaak | 0,13× | | geen | |
| Deposito 2 of 4 uur | 0,75% (VIP 0,90, HR 1,10) | n.v.t. | geen | 2/5/10 plekken, €250k × 2^rang per stuk |
| Deposito 12 uur | 0,67% (HR 0,97) | | geen | idem |
| OnderCoin | gemiddeld 0,65% (uitkering) | | koers ±65% | tot €12 mln kostprijs |
| Staatsobligaties | 0,22% | | bijna geen | idem |
| Spaarrekening | 0,10% (HR 0,15) | | geen | onbeperkt |
| Beleggingspand Kraakpand | 0,42% huur + 0,01% trend | ±60 speldagen, −5% bij verkoop | 1,2%/speldag | 5 per soort |
| Beleggingspand Villa | 0,13% huur + 0,05% trend | ±190 speldagen | 3,4%/speldag | 5 per soort |
| Eigen woning in plaats van huren | 2,8% (kraak) tot 0,83% (landgoed) huur bespaard per speldag | 36-120 speldagen | | 1 per woning |

Conclusies:
- **Dominante strategie, vroeg**: goedkope zaken kopen en verbouwen; alles verdient zich binnen een dag terug. De ×1,25 per
  vestiging en de dalende upgradewinst zorgen dat je eerst breed koopt (elke zaak 1-3 vestigingen) en pas later upgradet.
- **Dominante strategie, laat**: deposito's. Ze zijn risicoloos, schalen bijna onbeperkt (€131 mrd per deposito bij Peetvader,
  10 plekken voor HR) en geven met herbeleggen 19,6% / 23,9% / 29,8% per dag. Wie €1 mrd heeft, krijgt €7,5 tot €11 mln per uur.
  Er is niets dat dat afroomt. Daarnaast OnderCoin tot het plafond (verwacht ×108 per maand).
- **Kortste looptijd is het best**, terwijl de 12-uursoptie "meeste rente" heet (bank.js:15). Per uur is 2 of 4 uur hoger dan
  12 uur; met herbeleggen nog meer. De langere looptijd wint alleen voor wie weinig inlogt.
- **Nutteloos**: beleggingspanden (lager dan de spaarrekening bij dure panden, 5% verkoopkosten, max 5 per soort);
  Staatsobligaties naast een deposito (0,22% met koersrisico tegen 0,67-1,1% zonder); "echte" nieuwe coins (vlak, 2,4% kosten);
  de spaarrekening als belegging (alleen als buffer voor huur).
- **Drie soorten vastgoed** met totaal verschillend rendement: vastgoedzaken (Bovenwoningen enz., 1,2× een gewone zaak, ±6%
  per uur), het Vastgoedfonds Zuidas (0,32%) en beleggingspanden (0,1-0,4%). Voor de speler onlogisch.
- **Witwassen**: kosten per route: zaak 9-37,8% (maar alleen 3× dagomzet per speldag), Kees 60% → 25%, casino huisvoordeel
  plus verdenking, wapenkisten 9-12% (zwart erin, verkopen geeft wit; skins.js:83, 237, 248), auto aan kopers 0% (wit geld,
  autos.js:331), inrichting kopen en verkopen 50%. Kisten zijn voor VIP/HR de goedkoopste wasstraat.
- **Geldafvoer**: alleen huur, training, ontspannen, wapens en woningen. Allemaal vaste prijzen; niets groeit mee met vermogen
  (behalve een paar prijzen per rang). Geen onderhoud, geen belasting op vermogen, geen waardedaling van bezit.

## 4. Fouten en risico's

| # | Ernst | Wat | Bewijs |
|---|---|---|---|
| 1 | hoog | Witwassen via zaak haalt het bedrag twee keer van zwart af: `S.zwart=zwart()-part; S.cash-=part` terwijl de setter van `S.cash` zelf ook zwart verlaagt. Speler krijgt `min(part, zwart−part)` gratis wit, plus later de opbrengst. | witwas.js:227; setter state.js:97-99; nagerekend |
| 2 | hoog | Zelfde fout bij Ome Kees boven €500.000. | witwas.js:232 |
| 3 | hoog | Alle tijd komt van de klok van de speler; zie hoofdstuk 2. | data.js:10, main.js:14 |
| 4 | hoog | Toekomstige koersen en crashtijden zijn uit te rekenen. | market.js:32-75 |
| 5 | hoog | Exponentiële geldgroei zonder rem (deposito-plafond €131 mrd, onbeperkte spaarrente, OnderCoin ×108/maand). | bank.js:8,17,58-59 |
| 6 | midden | Beleggingspanden: eerste huur na aankoop is een hele speldag, ook als je één minuut voor de wissel koopt (`vgPaid` wordt elke tik op `dayStart(now())` gezet zolang je niets hebt). | woningen.js:44, 102 |
| 7 | midden | Huren: eerste speldag vooruit betaald, en de volgende afschrijving komt bij de eerstvolgende wissel; huur je om 3:59, dan betaal je twee keer binnen een minuut. | woningen.js:89 met :57 |
| 8 | midden | Witwasminigame: verversen tijdens de ronde kost niets (geen `pendingGame`). | witwas.js:220-229 tegenover main.js:44 |
| 9 | midden | Woningtekst belooft vaste groei "±g% per speldag tot cap%", maar de waarde volgt de markt en kan dalen. | bezit.js:159; verblijf.js:132 |
| 10 | midden | Vermogen voor de ranglijst telt beleggingspanden (`S.vg`), zaken, auto's en skins niet mee. | state.js:54; server.js:222 |
| 11 | laag | Foutmelding beleggen zegt "Niet genoeg op je contant" als `bk.src` op cash staat, terwijl alleen de spaarrekening telt. | bank.js:210 met :122, :368 |
| 12 | laag | "Nog €x nodig" rekent met `S.cash` in plaats van wit; met zwart geld klopt het bedrag niet. | bezit.js:138, 186, 202, 205 |
| 13 | laag | Kas betaalt uit op lokale tijdzone (`new Date(...).getHours()`); spelers in andere tijdzones hebben andere wisseltijden, zomertijd geeft een speldag van 3 of 5 uur. | state.js:354 |
| 14 | laag | README klopt niet meer: max per deposito "Peetvader €512 mln" (is €131 mrd), "kosten VIP de helft" (is −15%). | README.md:285, 292 |
| 15 | laag | Coin die crasht terwijl je offline bent: je inleg is weg zonder dat je iets kon doen; bij een echte coin wordt verkocht tegen `c.end−1`. Logisch, maar meldt pas bij de volgende tik. | bank.js:52-54 |
| 16 | laag | `fmtPx` met `maximumSignificantDigits` en `nl(v,2)` voor kleine coinkoersen geeft soms "€0,00002" naast "€0" in dezelfde kaart. | bank.js:40, 206 |
| 17 | laag | Afronding: deposito `Math.round`, beleggen geen afronding (stukken als float), fmt kapt af met `Math.floor`. Totalen kunnen €1 verschillen van de som van regels. Geen NaN-bronnen gevonden: bedragen gaan via `Math.floor(+x||0)` en `Math.max(0,...)` (bank.js:69, 120). | |
| 18 | laag | Negatieve bedragen: niet gevonden. Alle afboekingen controleren vooraf (`rentTake` neemt `min`, `atmWhy`, `depOpen`, `invBuy`). | woningen.js:50-51; bank.js:70, 376, 381 |
| 19 | laag | Dubbel uitbetalen: deposito's en witwasrondes worden bij uitbetaling verwijderd (bank.js:62, witwas.js:72); met twee tabbladen kan het wel, maar de server weigert een tweede apparaat (server.js:208-212). | |
| 20 | info | Dode code: `bkSrc`, `act.bkDep`, `bzCard`, `furnPanelHtml`, `wwAmtRow`; aliassen `act.buyBiz`, `act.moveHome`. `act.bkQuick` en `act.bkAll` worden nog door de pixelstad gebruikt (stad/stad-doen.js:123-125). | grep |

## 5. UX: overzicht, rommel en dubbelingen

- **Bank**: goed opgezet als app (overzicht, rekening, deposito's, beleggen, pinautomaat als venster). Wel dubbel: het totaal en
  de verdeling staan in de kop, in de pinautomaat en in de drie rekeningkaarten (bank.js:80-82, 280-284, 301-315). Fondsen en
  nieuwe coins staan op één lange pagina met kaarten, grafiek, feiten en kopen; op de telefoon veel scrollen. Kosten en
  risico staan per fonds, maar er is nergens een vergelijking "wat levert het per uur op" tussen deposito en fonds.
- **Waar staat mijn bezit?** Woningen koop je bij Verblijf → Huizenmarkt, maar verkoop je bij Bezit (verblijf.js:132 "verkopen doe
  je bij Bezit"). Beleggingspanden staan bij Bezit, het Vastgoedfonds bij de bank, vastgoedzaken bij Bezit → Koop meer zaken.
  Drie keer "vastgoed" op drie plekken.
- **Bezit**: 46 zaken in zes categorieën, per zaak banners met grote SVG-gevels. Veel beeld en weinig vergelijking: er is geen
  tabel "beste koop per euro". De "upgrade alles"-knop is goed. Detail per vestiging is lang bij 15 vestigingen.
- **Witwassen**: lopende rondes staan twee keer op de pagina (bovenaan "Nu in de boeken" en nogmaals in het tabblad van die
  route; witwas.js:121, 133, 145). De kosten per route staan niet naast elkaar.
- **Auto's**: lobby met vier banners plus collectie; garage, kopers, heler, inhuren, autokerkhof en familie zijn zes manieren
  om een auto kwijt te raken, verspreid over drie schermen. De keuze wit (kopers) of zwart (heler, kerkhof) wordt nergens
  uitgelegd als witwasroute.
- **Wapens**: vier winkels met gevels, per soort een ladder; overzichtelijk. Tekst "4 soorten" klopt niet (5).
- **Inrichting**: winkel met filters en een tafereel; prima. Twee betaalwijzen (contant/bank) met een schakelaar bovenaan,
  terwijl woningen kopen twee aparte knoppen heeft. Niet consequent.
- **Transacties**: alleen bankmutaties (30) en een algemeen logboek van 40 regels (state.js:367). Er is geen overzicht van
  inkomsten en uitgaven per bron (zaken, klussen, casino, huur, witwassen).

## 6. Wat ontbreekt voor een "af" spel en voorstellen

Opdracht (BRIEF punt 3): elke transactie, elke investering die stijgt of daalt, bank, beleggen. Geen fouten.

### 6.1 Moet (voor lancering)
1. **Servertijd en servergezag over geld.** Minimaal: de server geeft bij laden en elke opslag zijn tijd; het spel gebruikt
   `now() = Date.now() + verschil` en de server weigert een stand waarin `S.last` of looptijden voor zijn eigen tijd liggen.
   Beter: transacties (storten, deposito, kopen, verkopen, witwassen, uitbetalen) als API-aanroep met een grootboek in MySQL.
   Dat lost hoofdstuk 2 en de meeste fouten in één keer op. Database mag gereset worden (BRIEF punt 4).
2. **Koersen op de server** met een geheime seed en alleen verleden en heden naar de browser. Crashtijd van een coin niet in
   de client.
3. **Witwasfout 1 en 2 herstellen** (`spendWit` gebruiken of de expliciete `S.zwart`-regel weghalen).
4. **Grootboek voor de speler**: elke mutatie (bron, bedrag, wit/zwart/bank, saldo na) in een tabel `ledger`, met een scherm
   "Geldstromen" per dag/speldag: inkomsten per bron, uitgaven per soort. Dat is "elke transactie".
5. **Plafonds die meeschalen**: maximum per deposito niet ×2 per rang maar een vaste ladder (bijvoorbeeld €250k → €50 mln),
   totaal aan deposito's begrenzen, spaarrente afbouwen boven een saldo (0,10% tot €1 mln, daarboven 0,02%).

### 6.2 Anders
6. **Eén vastgoedverhaal**: vastgoedzaken, beleggingspanden en het Vastgoedfonds samenvoegen tot "Vastgoed": panden met een
   marktprijs die stijgt en daalt, huur per speldag op de bank, onderhoud per speldag, en een fonds voor wie klein wil
   beginnen. Rendement in dezelfde orde als zaken, maar zonder witwassen.
7. **Deposito's**: langere looptijd moet per uur meer opleveren (bijvoorbeeld 2u 0,5%/u, 12u 0,7%/u). De rente iets omlaag
   zodat zaken het hoofdinkomen blijven.
8. **Fondsen**: uitkering omlaag naar 0,5-4% per dag en de koers een lichte drift en echte gebeurtenissen geven
   (nieuwsberichten die koersen raken, zoals "Lading onderschept in de haven" → HAVN −8%). Het nieuws bestaat al
   (main.js:5-8) maar doet niets.
9. **Witwasroutes gelijktrekken**: kisten niet als goedkoopste wasstraat (verkoopwaarde zwart laten, of verkoop pas na
   een wachttijd); auto aan een koper = wit maar met een plafond per speldag.
10. **Zaken**: onderhoud of personeelskosten per speldag (bijvoorbeeld 30% van de omzet), en af en toe een gebeurtenis
    (inval, brand, controle) waarbij je moet kiezen. Nu is een zaak alleen een getal dat elke 4 uur binnenkomt.
11. **Autowaarde laten bewegen**: per model een vraagindex per speldag (zoals de heler-bestellingen), zodat bewaren of
    meteen verkopen een keuze is. Ook slijtage bij lang staan.
12. **Inrichting en wapens**: verkoop van wapens voor 50% (nu kan het niet); inrichting via de bank laten lopen zoals woningen.

### 6.3 Erbij
13. **Lening/krediet bij de bank** (ontbreekt helemaal): lenen tegen onderpand (woningen, zaken), rente per speldag,
    beslag bij achterstand. Geeft beginnende spelers een versnelling en rijke spelers een risico.
14. **Belasting**: een fiscus die af en toe naar je witte inkomen kijkt (aangifte per speldag, boete bij te veel wit zonder
    bron). Past bij het witwasthema en is een geldafvoer die meegroeit.
15. **Handel tussen spelers** (marktplaats voor auto's en skins) via de server, met een kleine heffing.
16. **Portefeuillescherm**: één pagina met al je bezit en de waarde per uur (zaken, deposito's, fondsen, vastgoed, auto's,
    skins), plus de vergelijking "wat levert een euro per uur op" per product.
17. **Limieten zichtbaar maken per lidmaatschap** in de menukaart (BRIEF punt 9): depositoplekken 2/5/10, rente, kosten,
    vestigingen 10/12/15, garage, kisten. Nu verspreid over vijf schermen.

### 6.4 Weg
18. "Echte" nieuwe coins (vlak, kosten, geen keuze) of ze een duidelijke drift geven.
19. Dode code uit 4.20.
20. Dubbele weergave van lopende witwasrondes en van het banktotaal.
