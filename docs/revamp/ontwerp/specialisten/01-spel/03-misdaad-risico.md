# Specialist 01-spel/03: risico en beloning bij misdaden

Specialisme: kansformule, buit, straf, vaardigheid en uitrusting, en hoe de minigame-score de uitkomst stuurt.
Gelezen: BRIEF, 00-koers, inventaris 01 en 04, `crimegames.js`, `actions.js`, `state.js`, `data.js`. Het
concept-ontwerp `ontwerp/01-spel-economie.md` bestond nog niet; dit advies is een bouwsteen daarvoor.
Rekenwerk: klein node-script (`calc3.js` in de scratchpad, map `risico/`).

## 1. Wat de beste praktijk is

1. **Kans is een S-curve van (kunnen − moeilijkheid), niet een optelsom van procenten.** Psychometrie (Rasch, 4PL)
   en spelontwerp komen op hetzelfde uit: tel vaardigheid en moeilijkheid op in punten en zet het verschil om met een
   logistische curve met een onder- en bovengrens. Een vaste bonus telt dan overal even zwaar, je loopt niet tegen
   harde plafonds aan en de moeilijkheid van de klus doet er vanzelf toe. Lankveld/"Simulating Ability" stelt precies
   dit voor als algemene regel voor spellen.
2. **Elke klus heeft een eigen moeilijkheid ten opzichte van jouw niveau.** RuneScape doet dat per activiteit met een
   lage en hoge kans tussen level 1 en 99; Torn Crimes 2.0 per subklus met een eigen vaardigheidsbalk. Bij ons zit
   de klus nu bijna niet in de kans (zie §2).
3. **Drie of vier uitkomsten in plaats van twee.** Torn (gelukt, mislukt, zwaar mislukt) en Blades in the Dark
   (vol gelukt, gelukt met een prijs, mislukt) laten zien dat een tussenuitkomst de straf draaglijk maakt en het
   gevoel van controle bewaart. Alleen de zware mislukking geeft de echte straf.
4. **Zekerheid van gepakt worden schrikt meer af dan de zwaarte van de straf** (NIJ, "Five things about deterrence").
   Voor een spel: laat hitte en slordig spelen de pakkans verhogen, en houd de straf zelf voorspelbaar en evenredig.
   Een speler die verliest, moet zien waarom.
5. **Spelers lezen percentages met hun gevoel.** Sid Meier (GDC 2010) en Jake Solomon (XCOM 2): 85% voelt als zeker,
   twee keer pech op rij voelt als bedrog. Fire Emblem toont 90% maar rolt met twee getallen (echt ±98%). Les: toon
   een eerlijke kans, maar bouw een zichtbare pechbuffer in in plaats van stiekem te liegen.
6. **Verlies weegt zwaarder dan winst** (Kahneman en Tversky, verliesaversie ±2×). Een straf die een groot deel van
   je geld pakt, voelt veel erger dan dezelfde buit goed voelt. Straf dus begrenzen en aan de klus koppelen, niet
   aan je hele vermogen.
7. **Vaardigheid moet een eigen, merkbare plek in de formule hebben.** Als de minigame achteraf wordt afgesteld op
   de kans die al vaststaat (zoals nu), is spelen alleen versiering. In browsergames met minigames (Torn, MCCodes-
   afgeleiden) is de minigame een vermenigvuldiger van de uitkomst, niet een herhaling van dezelfde worp.

Bronnen:
- "Simulating Ability: Representing Skills in Games" (4PL-model), https://arxiv.org/abs/1307.0201 ;
  Rasch-model, https://en.wikipedia.org/wiki/Rasch_model
- Old School RuneScape Wiki, "Skilling success rate", https://oldschool.runescape.wiki/w/Stat_random
- Torn Wiki, "Crimes 2.0", https://wiki.torn.com/wiki/Crimes en gids https://torn-guides.pages.dev/crimes/Crimes%202.0%20Guide%20%28Emforus%29/
- Blades in the Dark SRD, "Action roll", https://bladesinthedark.com/action-roll
- NIJ, "Five Things About Deterrence", https://nij.ojp.gov/topics/articles/five-things-about-deterrence
- "Jake Solomon explains the careful use of randomness in XCOM 2", https://www.gamedeveloper.com/design/jake-solomon-explains-the-careful-use-of-randomness-in-i-xcom-2-i-
- "GDC: Sid Meier's Lessons On Gamer Psychology", https://www.gamedeveloper.com/game-platforms/gdc-sid-meier-s-lessons-on-gamer-psychology
- Fire Emblem Wiki, "True hit", https://fireemblemwiki.org/wiki/True_hit en "Lie about probability", https://diplograph.net/notes/games/randomness/lie-about-probability
- MCCodes, "Chapter 3: Crime System" (klassieke 5-95%-formule als tegenvoorbeeld), https://makeitbigingames.com/pbbg/mccodes-tutorial/chapter-03-crime-system
- Kahneman en Tversky, "Prospect Theory" (1979), https://www.jstor.org/stable/1914185

## 2. Toets van wat er nu is

Goed:
- Professionaliteit P (vakmanschap, ervaring in de soort, training, rangvoorsprong) is een sterk groeimodel
  (`crimegames.js:5-9`, `:27-30`). Houden als één van de termen.
- Gevolg per soort (aangifte, partij kwijt, FIOD, cel) maakt soorten echt anders (`arrest.js`, `actions.js:120-127`).
- Bagatelklussen zonder cel (`sev:'A'`, `actions.js:129-133`) zijn een goede ondergrens voor beginners.
- De wiskunde om een spel op een kans af te stellen (`cgNB`, `cgSolve`, `crimegames.js:52-53`) is netjes.

Fout of zwak:
1. **De klus telt nauwelijks mee.** Basiskans weegt ×0,2 in de dobbelsteen (`crimegames.js:21` `CG_BASEK`, `:36`).
   Van bedelen (base 95) tot kroonjuwelen (base 18) scheelt dat 15 punten op de dobbelsteen en na `cgG` maar ±8
   procentpunt eindkans. Een nieuweling haalt overal ±30%.
2. **Dubbele vermenigvuldiging maakt beginners kansloos.** Eindkans = G(P) × dobbelsteen (`crimegames.js:39`), met
   G(0)=0,5. Twee factoren onder de 1 vermenigvuldigd: 0,5 × 58% = 29%.
3. **Spelen loont niet.** Het spel wordt afgesteld op precies die kans (`cgTarget`, `crimegames.js:308`), overslaan
   gooit met dezelfde kans (`crQuick`, `:42`). Alleen +8%/+4% buit voor een schone klus (`CG_CLEAN`, `:21`).
   Op een telefoon met vertraging is spelen zelfs slechter dan overslaan (inventaris 04, §5 punt 9 en 11).
4. **Spel verloren = altijd mislukt, spel gewonnen = altijd gelukt** (`actions.js:104-105`). Er is geen tussenweg.
5. **Lidmaatschap koopt kans**: dobbelsteen ×1,15 / ×1,40 (`state.js:319`, `crimegames.js:38`). Dat botst met koers 3.5
   (voordelen zijn tempo en gemak).
6. **Buitvermenigvuldigers stapelen tot ±×3** (`lootMult`, `state.js:206`) plus ×1,6 professionaliteit (`crLootK`,
   `crimegames.js:43`). Dat maakt de buit van een klus onvoorspelbaar voor de economie.
7. **Straf staat los van de klus**: verlies = min(10% cash, 2× maxbuit) (`actions.js:124`). Rijke spelers verliezen
   een fooi, arme spelers 10% van alles. Hitte is een vaste 5-10 bij mislukken, los van hoe slordig je was.
8. **Promotie verlaagt de buit** (inventaris 01 §7 punt 4): levelbonus valt terug.
9. Wapens geven absolute kanspunten (`GEAR.kans` 3-18, `data.js:271-280`): een machinegeweer helpt evenveel bij
   bedelen als bij een bankoverval.

## 3. Aanbeveling: het model

Eén getal, de **voorsprong Δ** in punten. 10 punten is één stap op de logistische schaal (van 50% naar ±73%).

```
Δ = 6                              // ijkpunt: nieuweling op een normale klus van eigen rang
  + RANG[voorsprong]               // 0, 6, 10, 12, 13 bij 0/1/2/3/4+ rangen boven de klus
  + 1,5 × (level − 1)              // level binnen je rang, 0..6
  + 18 × P                         // professionaliteit 0..1 (huidige formule, ongewijzigd)
  + uitrusting                     // 0..6, relatief aan de klus (zie onder)
  + outfit                         // −3..+3 (plafond per effect, koers 3.4)
  + familie                        // 0..3
  + focus                          // 0..2 (buff)
  + pechbuffer                     // +6 na 2 mislukte klussen op rij, weg na een geslaagde
  − hitte / 6                      // 0..16
  − ZWAARTE[z]                     // z1 −12, z2 −5, z3 +2, z4 +9, z5 +16
  + SPEL(s)                        // minigame: 24·s − 10 (s = score 0..1); overslaan −2

kans  = 3% + (plafond − 3%) × 1 / (1 + e^(−Δ/10))
plafond = 80% + 17% × s            // overslaan: 85%; perfect gespeeld: 97%
```

- **Zwaarte** vervangt `base`. Elke rang krijgt klussen van z1 tot z4; z5 alleen voor de paradepaardjes (bank,
  kasteel, diamant, casino-kraak, centrale bank, goudreserve, kroonjuwelen). Voorbeeld Rookie: bedelen 1, statiegeld 1,
  pakketjes 2, fiets 3, zakkenrollen 3, winkeldiefstal 4. Handhaver: stroom 2, veiling 3, vrachtwagen 4.
  Peetvader: kartelvrede 3, wereldbank 3, Rotterdam 4, tanker 4, goudreserve 5, kroonjuwelen 5.
- **Uitrusting relatief**: `uitr = clamp(0, 6, 3 + 1,5 × (niveau voorwerp − aanbevolen niveau klus))`, alleen als je
  iets hebt dat bij de soort past; aanbevolen niveau = `round(klusrang × 9/19)` op de huidige `r`-schaal 0..9.
  Gewicht per soort: geweld 100%, kraak 60%, straat 30%, fraude en invloed 0% (die krijgen later eigen spullen).
- **Lidmaatschap telt niet mee** in Δ en niet in het plafond.
- **Plafond hangt aan de score**: zonder spelen kom je nooit boven 85%. Zo blijft spelen ook voor een meester lonen.

### Minigame-score s (0..1)
De minigame wordt niet meer op een doelkans afgesteld (`cgTarget` vervalt). De moeilijkheid van het spel volgt uit
de klus: `niveau = clamp(0,1, 0,15 + 0,035 × (klusrang − 1) + 0,06 × (z − 3)) × (1 − 0,4 × P)`, met de vensterminima
uit inventaris 04 §6b (nooit krapper dan ±70 ms op telefoon).

```
s = 0,60 × gemiddelde kwaliteit per gehaalde poging (midden van het venster = 1, rand = 0,5; niet gehaald = 0)
  + 0,25 × (1 − fouten / (m + 1))
  + 0,15 × resterende tijd / totale tijd
spel verloren (te veel fouten of tijd op): s = min(0,2; 0,2 × gehaald/k), beste uitkomst is "half gelukt"
s ≥ 0,9 en 0 fouten: label "schone klus"
```

### Uitkomst: één worp, vier banden
Worp u tussen 0 en 1. Gelukt als u < kans. Anders r = (u − kans)/(1 − kans):
- r < 0,3 × s → **half gelukt**: 40% buit, hitte als mislukt, 2/3 XP. (Goed spelen redt je ook bij pech.)
- r > 1 − f, met f = 0,25 + 0,35 × (1 − s) (overslaan: s telt als 0,3) → **betrapt**: straf van de soort.
- daartussen → **mislukt, weggekomen**: geen buit, 1/3 XP, hitte, geen cel.

### Buit
```
buit = basisbuit(rang) × BZ[z] × (0,85 + 0,35 × s) × (1 + 0,2 × P) × min(1,5; 1 + familie + outfit + hacken + buff)
basisbuit(rang) = 90 × 1,54^(rang − 1)        // €90 bij Rookie, ±€4.400 bij Handhaver, ±€330.000 bij Peetvader
BZ = z1 0,6 · z2 0,8 · z3 1,0 · z4 1,25 · z5 1,6        overslaan: factor 0,90
spreiding: ±35% rond het gemiddelde (min = 0,65×, max = 1,35×)
```
De rangbonus `RANK_LOOT` en de levelbonus op buit vervallen: de rang zit al in de basisbuit van zwaardere klussen,
en levels tellen in Δ. Daarmee is de buitdip na een promotie weg. De exacte rangcurve is aan het economie-ontwerp.

### Straf bij "betrapt"
```
boete   = basisbuit(rang) × BZ[z] × (0,5 + 0,15 × z), eerst van zwart geld, nooit meer dan 25% van je contant
cel     = 45 + 25 × klusrang + 30 × z seconden, × (1 − kortingen, samen max 40%)      // 1,7 tot 11,5 min
hitte   = gelukt +1 + z/2 · half +3 + z · mislukt +4 + z · betrapt +6 + 2z
gevolg  = per soort zoals nu (aangifte, partij kwijt, FIOD, signalement bij geweld); z1-klussen nooit cel
```

## 4. Uitgewerkte voorbeelden (berekend met `calc3.js`)

Per regel: kans / half / betrapt, en verwachte waarde (EV) per poging inclusief boete, zonder celtijd.
"Gem." is een gemiddelde speler (s = 0,6), "perfect" s = 1.

**Rang 1 (Rookie), basisbuit €90**

| Speler en klus | Δ | Overslaan | Gem. spel | Perfect | Cel |
|---|---|---|---|---|---|
| Nieuw, bedelen (z1) | 18 | 71% / 3 / 14, EV €30 | 82% / 3 / 7, EV €45 | 93% / 2 / 2, EV €60 | geen |
| Nieuw, fiets (z3) | 4 | 48% / 5 / 26, EV €19 | 64% / 6 / 14, EV €51 | 84% / 5 / 4, EV €89 | 160 s |
| Nieuw, winkeldief (z4) | −3 | 34% / 6 / 33, EV −€3 | 50% / 9 / 20, EV €39 | 74% / 8 / 7, EV €95 | 190 s |
| Level 4, P 0,25, mes, winkeldief | 10 | 60% / 4 / 20, EV €40 | 73% / 5 / 10, EV €81 | 89% / 3 / 3, EV €125 | 190 s |

**Rang 10 (Handhaver), basisbuit ±€4.400**

| Speler en klus | Δ | Overslaan | Gem. spel | Perfect | Cel |
|---|---|---|---|---|---|
| Net gepromoveerd, P 0,05, pistool, stroom (z2) | 16 | 69% / 3 / 16, EV €1.793 | 80% / 4 / 8, EV €2.840 | 92% / 2 / 2, EV €3.912 | 355 s |
| Idem, vrachtwagen (z4) | 2 | 44% / 5 / 28, EV €616 | 60% / 7 / 16, EV €2.730 | 81% / 6 / 5, EV €5.225 | 415 s |
| Level 4, P 0,45, uzi, outfit +2, familie +2, hitte 24, vrachtwagen | 16 | 68% / 3 / 16, EV €2.785 | 80% / 4 / 8, EV €4.659 | 92% / 2 / 2, EV €6.558 | 415 s |
| Ervaren, juwelier (rang 8, 2 rangen erboven, P 0,7) | 30 | 80% / 2 / 10, EV €1.666 | 87% / 2 / 5, EV €2.336 | 96% / 1 / 1, EV €3.014 | 365 s |

**Rang 20 (Peetvader), basisbuit ±€330.000**

| Speler en klus | Δ | Overslaan | Gem. spel | Perfect | Cel |
|---|---|---|---|---|---|
| Net Peetvader, P 0,05, familie +3, kartelvrede (z3) | 14 | 66% / 3 / 17, EV €148k | 78% / 4 / 9, EV €254k | 92% / 3 / 2, EV €362k | 635 s |
| Idem, kroonjuwelen (z5) | 0 | 40% / 5 / 30, EV €5k | 56% / 8 / 17, EV €218k | 78% / 7 / 5, EV €477k | 695 s |
| Level 3, P 0,6, alles +, kroonjuwelen | 18 | 71% / 3 / 14, EV €288k | 82% / 3 / 7, EV €470k | 93% / 2 / 2, EV €653k | 695 s |
| Meester, alles maximaal, hitte 0 | 28 | 79% / 2 / 10, EV €388k | 87% / 2 / 5, EV €553k | 96% / 1 / 1, EV €720k | 695 s |
| Idem met hitte 60 | 18 | 71% | 82% | 93% | 695 s |

Wat dit laat zien:
- De klus doet ertoe: op eigen rang 82% bij een z1 tegen 50% bij een z4 (gemiddeld spel, nieuweling).
- Spelen loont: gemiddeld spelen geeft +11 tot +16 procentpunt boven overslaan, perfect +20 tot +40, plus 13-35% meer
  buit. Een gemiddelde speler heeft de helft minder kans om gepakt te worden.
- De echte keuze: voor wie overslaat is de zwaarste klus een verliespost (EV −€3 en €5k), voor wie goed speelt de
  beste (€95 en €477k). Dat is precies "risico afwegen tegen eigen kunnen".
- Een meester op zijn eigen paradeklus zit op 79-96%, nooit 99%. Hitte 60 kost hem ±8 procentpunt: afkoelen loont.

## 5. Wat eruit kan en wat moet blijven

Eruit: `CG_BASEK` en het `base`-veld (wordt `z`), `cgG` als vermenigvuldiger, `cgTarget` (afstellen op de kans),
`crQuick` = kaartkans, `CG_CLEAN` +8/+4%, `tierK` in de kans (`TIER_K`, `crimegames.js:38`), `RANK_LOOT` en
`rankLvlBonus` in de buit, `crLootK` tot +60%, `chanceRaw`/`MAST`-terugval, verlies "10% van je cash",
`chanceCap` tot 99%.

Blijven: professionaliteit P met de vier termen, rang-ontgrendeling van klussen, gevolg per soort (`arrest.js`),
bagatelklasse zonder cel, het vluchtspel na "betrapt", `cgNB`/`cgSolve` (bruikbaar om spelmoeilijkheid te ijken).

Erbij: zwaarte 1-5 per klus, score s uit elk spel, vier uitkomstbanden, pechbuffer, relatieve uitrusting,
één functie `crKans(c, s)` voor kaart, dashboard en zijbalk (lost inventaris 01 §7 punt 9 op). Kaarttekst zonder
rekenjargon: "Overslaan: 48% kans. Goed gespeeld: tot 84%." met de drie grootste factoren als chips.

## 6. Bouwschets

```js
// crimes/kans.js (bundel) – alles wat kaart, worp en uitleg nodig hebben
const RANG_UP=[0,6,10,12,13], ZW=[0,-12,-5,2,9,16], BZ=[0,.6,.8,1,1.25,1.6];
function crDelta(c){ const up=Math.min(4,crimeUp(c)), P=crP(c);
  const d={rang:RANG_UP[up], level:1.5*(rankLevel(S.xp)-1), pro:18*P, uitr:crGear(c),
    outfit:clamp(-3,3,fitFx('kans')), familie:Math.min(3,fam().chance), focus:Math.min(2,focusPct()),
    pech:(S.failRow>=2?6:0), hitte:-S.heat/6, klus:-ZW[c.z]};
  return {d, som:6+Object.values(d).reduce((a,b)=>a+b,0)} }
const crKans=(c,s)=>{ const x=crDelta(c).som+(s==null?-2:24*s-10), top=s==null?.85:.80+.17*s;
  return .03+(top-.03)/(1+Math.exp(-x/10)) };
function crUitkomst(c,s,u){ const k=crKans(c,s); if(u<k) return 'gelukt';
  const r=(u-k)/(1-k), sv=s==null?.3:s, f=.25+.35*(1-sv);
  return r<.3*sv?'half':r>1-f?'betrapt':'mislukt' }
```
De worp `u` komt van de server zodra de server-autoriteit er is (koers 2.5); de client stuurt `s` mee en de server
controleert of `s` past bij de speelduur (een "perfect" in 2 s bestaat niet).

## 7. Vijf beslispunten voor de hoofdontwerper

1. **Minigame stuurt kans, plafond en buit (formule hierboven).** Advies: ja, met SPEL(s) = 24s − 10 en plafond
   80-97%. Risico als we het niet doen: iedereen slaat over, de minigames (punt 6 van de eigenaar) zijn versiering en
   een autoclicker speelt het hele klikspel.
2. **Overslaan blijft mogelijk, maar met −2 punten, plafond 85% en 90% buit.** Advies: ja, zo blijft het spel snel
   voor wie haast heeft zonder dat het de beste keuze is. Risico bij helemaal schrappen: frustratie op telefoons met
   een slecht spel; risico bij geen nadeel: zie punt 1.
3. **Zwaarte 1-5 per klus in plaats van `base`.** Advies: ja, met de verdeling per rang uit §3 en z5 alleen voor
   paradeklussen. Risico als we het niet doen: kans blijft ±30% op alles voor beginners en er is geen keuze tussen
   veilig en riskant.
4. **Lidmaatschap uit de kans halen.** Advies: ja, VIP en High roller krijgen tempo (wachttijden) en gemak, geen
   kanspunten. Risico als we het niet doen: betalen om te winnen, in strijd met koers 3.5, en slechte reviews.
5. **Vier uitkomsten met evenredige straf (half, mislukt, betrapt) en een zichtbare pechbuffer.** Advies: ja, boete
   gekoppeld aan de klus en max 25% van je contant, cel 1,7-11,5 min. Risico als we het niet doen: elke mislukking is
   meteen cel, spelers voelen zich bestolen na een reeks pech (Meier, Solomon) en rijke spelers merken straf niet.
