# Specialist 01-spel / progressie: rangen, XP en tempo

Advies aan de ontwerper van `01-spel-economie.md`. Gelezen: BRIEF, 00-koers, inventaris 01 en 02, `data.js`, `state.js`,
`actions.js`, `pages/hits.js` en de XP-regels in `pages/*.js`. Het concept-ontwerp `01-spel-economie.md` bestond nog niet
toen dit geschreven werd; de toets gaat dus over de code en de inventaris. Rekenwerk: twee kleine node-scripts op `data.js`
(beste klus per rang, verwachte XP per energiepunt, slaagkans oplopend van 45% naar 75%).

## 1. Beste praktijk, toegespitst op dit spel

1. **Ontwerp tijd, niet XP.** Kies eerst hoe lang een rang mag duren per spelertype, reken dan de XP-drempels terug uit
   "XP per dag" (Aversa; Gamedeveloper "How to define XP thresholds"). Drempels zijn een uitkomst, geen invoer.
2. **Snel begin, daarna een rustig stijgende duur per rang.** Eerste promotie in de eerste sessie, de eerste paar binnen
   een dag; daarna groeit de duur per rang met ±15-25% per stap. Bij een vaste vermenigvuldiger (×1,4) wordt het eind
   onhaalbaar; een lineair stijgend verschil is de veilige middenweg (Gamedeveloper, "casual progression curve").
3. **Eén harde rem per dag, gelijk voor iedereen.** Torn: energie vult in 5 uur vol, gratis 100 max en 5 per 15 min,
   donateur 150 max en 5 per 10 min (×1,5 tempo). Daardoor scheelt een fanatieke speler weinig met een regelmatige, en
   betalen geeft gemak en tempo, geen andere uitkomst. Sessies zijn kort (mediaan 5-6 min, ±4 per dag, midcore 6-7;
   GameAnalytics 2025): dat ritme moet de energietank dragen.
4. **Spaarbonus voor wie weinig speelt** (WoW "rested": dubbele XP tot maximaal 1,5 level, opgebouwd tijdens afwezigheid,
   bedoeld om breaks te belonen en verslaving tegen te gaan). Voorkomt dat de check-in-dwang de casual speler wegjaagt.
5. **Na de top: oneindige, vlakke stappen plus seizoenen.** CoD Black Ops 6: 55 levels, 10 prestiges, daarna Prestige
   Master met 1.000 vlakke levels en alleen cosmetica. Seizoenspas: ±4 weken, ±30 trappen, haalbaar voor de gemiddelde
   speler, dagelijkse en wekelijkse opdrachten, inhaalmechaniek in de laatste week (Roblox; Deconstructor of Fun).
6. **Volledige reset als prestige is riskant in een spel met bezit.** Rondespellen (Made Man Mafia) merken dat spelers
   "niet opnieuw willen beginnen". Omerta laat acties meetellen na een herstart maar bezit niet. Idle-prestige
   (Cookie Clicker ∛, AdCap √) werkt alleen als de reset binnen uren terugverdiend is: dat past niet bij een maffiaspel
   van maanden.
7. **Permanente kleine bonussen met een plafond** (Torn merits: 10 stappen per eigenschap, max +30%). Langlopend doel
   zonder machtsexplosie.

## 2. Toets van de huidige code

**Goed**
- 20 rangen met 5 levels per rang (`state.js:159`): 100 kleine stappen, goed voor vaak een beloning.
- De drempels (`data.js:15`) hebben een gezonde vorm: groeifactor zakt van ×1,8 naar ×1,35 per rang.
- Elke rang opent iets: 3-6 klussen per rang, plus wapens, zaken of woningen (telling via `rkRemap`). Houden.
- XP per energiepunt van de beste klus stijgt van 1,0 (bedelen) naar 36 (kroonjuwelen): latere klussen voelen sterker.

**Fout of zwak**
1. **Tempo per lidmaatschap bestaat nauwelijks.** Energie (`enRegenS:12`, `data.js:27`) is voor iedereen gelijk en is de
   echte rem. `waitK` (75%/55%) raakt alleen de wachttijd per klus, die bijna nooit bindt. VIP en High roller zijn alleen
   sneller via de slaagkans ×1,15/×1,4 (`tierK`): gemeten **10% en 20%** sneller naar Peetvader (128 / 116 / 103 actieve
   uren). Dat is precies de verkeerde hefboom: "betere kansen" in plaats van tempo (koers §3.5).
2. **Tank na 20 minuten vol** (100 energie, 300 per uur). Wie elk kwartier kijkt, speelt ±7.200 energie per dag; wie 3
   keer per dag kijkt ±300-1.500. Verschil ×5 tot ×20 tussen spelers, terwijl betalen maar ×1,2 geeft.
3. **Buit zakt bij promotie** (−9%, `rankLvlBonus` reset, `rkPow` stijgt 0,5; inventaris 01 bug 4). Een promotie
   moet altijd voelen als vooruit.
4. **Na Peetvader is het snel op.** `TOP_STEPS` geeft nog 4 levels (tot 1,65 mln XP, ±145 actieve uren), daarna niets:
   geen doel, geen ranglijst die telt (NPC's lopen er na een week voorbij, `main.js:23`).
5. **Geld koopt XP**: inrichting `p/500` XP (`inrichting.js:685`), woning `p/1000`, zaak `√p/5`, dealen `1,2×omzet^0,55`.
   Bij een exponentiële economie (inventaris 02) wordt XP exponentieel. Inrichting kopen, opslaan, verkopen voor 50% en
   opnieuw kopen geeft steeds weer XP: €1 mln netto verlies ≈ 2.000 XP; bij €5 mrd inkomen per dag onbegrensd.
6. **XP zonder energie** (klusjes, dealen, auto's, training) heeft geen daggrens: "door kunnen blijven spelen" is goed,
   maar zo loopt de curve weg voor wie 10 uur per dag klikt.
7. **Rangbeloning als code** (`RANK_CODES`), gecontroleerd tegen XP die de client opstuurt (`server.js:122`).
8. Rangformules in de rest van het spel zijn exponentieel in de rangindex (borg, depositoplafond, Kees). Zie inventaris.

## 3. Aanbevelingen

### 3.1 Tempo vastleggen per spelertype (de kern)
Definities: **regelmatig** = vangt vrijwel alle energie (4-5 keer per dag kijken); **af en toe** = 2 keer per dag;
**fanatiek** = regelmatig plus alle bijkomende XP tot de daggrens. Doel: Peetvader voor een regelmatige gratis speler in
**±10 weken**, VIP **±8**, High roller **±6,5**. Fanatiek hooguit ±20% sneller dan regelmatig.

| Hefboom | Gratis | VIP | High roller |
|---|---|---|---|
| Energie per dag (regen) | 600 (1 per 144 s) | 750 (1 per 115 s) | 900 (1 per 96 s) |
| Tank bij de start | 100 (vol in 4 u) | 125 (4 u) | 150 (4 u) |
| Spaarreserve (overloop) | 50% tot 1 tank | 50% tot 1,5 tank | 75% tot 2 tanks |
| Wachttijd per klus | 100% | 75% | 55% |
| Slaagkans | gelijk | gelijk | gelijk |
| Tempo naar Peetvader | ×1,0 | ×1,25 | ×1,5 |

- **Beginnerstempo**: tot en met Dief blijft de huidige regen (1 per 12 s). Zo haalt iedereen 4 promoties op dag 1.
- **Spaarreserve**: energie die verloren zou gaan bij een volle tank gaat voor 50% (HR 75%) in een reserve. De reserve
  loopt leeg in de tank zodra er ruimte is. Speltekst: "Je reserve vult je tank aan als je terug bent."
- Tankgroei door Conditie, woning, inrichting en rang blijft, maar het plafond stijgt van 500 naar maximaal 400 + tier-bonus,
  zodat 4 uur vullen ongeveer blijft kloppen.
- `tierK` op de dobbelsteen gaat eruit. VIP/HR worden sneller door energie, niet door kansen. Buitbonus is aan de
  economieontwerper; hij versnelt geld, niet XP.

### 3.2 Nieuwe XP-drempels (teruggerekend)
Methode: `drempel[i+1] = drempel[i] + dagen[i] × energiePerDag × xpPerEnergie(i) × 1,3`. `xpPerEnergie(i)` = verwachte XP
per energiepunt van de beste klus die op rang i open is; 1,3 = bijdrage van huurmoord, familie, training en klusjes.

| # | Rang | Nu | Nieuw | Gratis (regelmatig) | VIP | High roller |
|---|---|---|---|---|---|---|
| 1 | Straatschoffie | 150 | 100 | 10 min | 10 min | 10 min |
| 2 | Loopjongen | 500 | 300 | 30 min | 30 min | 25 min |
| 3 | Sjacheraar | 900 | 600 | 1 u | 1 u | 50 min |
| 4 | Dief | 1.500 | 1.400 | 2 u | 2 u | 1,5 u |
| 5 | Inbreker | 2.600 | 3.200 | dag 1 | dag 1 | dag 1 |
| 6 | Boef | 4.000 | 5.400 | dag 2 | dag 2 | dag 2 |
| 7 | Ritselaar | 6.500 | 8.000 | dag 3 | dag 3 | dag 2 |
| 8 | Gangster | 10.000 | 12.500 | dag 5 | dag 4 | dag 4 |
| 9 | Handhaver | 15.000 | 18.500 | dag 7 | dag 6 | dag 5 |
| 10 | Soldaat | 22.000 | 28.000 | dag 10 | dag 8 | dag 7 |
| 11 | Luitenant | 32.000 | 40.000 | dag 13 | dag 10 | dag 9 |
| 12 | Huurmoordenaar | 45.000 | 58.000 | dag 17 | dag 14 | dag 11 |
| 13 | Kapitein | 62.000 | 84.000 | dag 22 | dag 18 | dag 15 |
| 14 | Capo | 85.000 | 117.000 | dag 27 | dag 22 | dag 18 |
| 15 | Rechterhand | 115.000 | 160.000 | dag 33 | dag 26 | dag 22 |
| 16 | Onderbaas | 155.000 | 220.000 | dag 40 | dag 32 | dag 27 |
| 17 | Schaduwbaas | 210.000 | 300.000 | dag 48 | dag 38 | dag 32 |
| 18 | Consigliere | 280.000 | 410.000 | dag 57 | dag 46 | dag 38 |
| 19 | Peetvader | 380.000 | 560.000 | dag 68 | dag 54 | dag 45 |

"Af en toe" spelen: ±1,6× zo lang (de spaarreserve houdt het onder 2×). Als de klus-XP verandert, de tabel opnieuw
rekenen met hetzelfde script; de dagenkolom is het contract, de XP-kolom niet. De vorm blijft: duur per rang ±1 dag in
week 1, ±1 week in de laatste rangen, dus in elke fase een promotie binnen een paar sessies of een level (1/5 rang)
binnen 1-2 dagen.

### 3.3 Levels binnen een rang, zonder buitval
```
stap      = 5 × rangIndex + (level − 1)          // 0 .. 99
rangBuit  = 0,008 × stap                          // Peetvader level 5: +79% (nu +78%)
```
Elke stap +0,8%, een promotie is gewoon de volgende stap. `RKP`, `rkPow` en `RANK_LOOT` vervallen; wat nu op `rkPow`
leunt (kans, prijzen) krijgt `stap/9` als sterkte (0 tot 11, zelfde bereik). Elke level-up: toast plus een klein bedrag;
elke promotie: rangbeloning automatisch, door de server bijgeschreven (geen codes meer), en een "nu open"-kaart met de
nieuwe klussen, spullen en zaken.

### 3.4 XP-bronnen begrenzen
- **Geen XP voor kopen**: inrichting, woning, zaak, upgrades geven 0 XP (wel een prestatie of medaille).
- **Daggrens bijkomende XP**: XP zonder energie (klusjes, dealen, auto's, training, casino-minigames) telt volledig tot
  `0,4 × dagdoel(rang)`, daarna 25%. `dagdoel(rang) = energiePerDag(gratis) × xpPerEnergie(rang)`. Speler ziet een balk
  "Ervaring buiten klussen vandaag". Zo kun je door blijven spelen voor geld, maar loopt de curve niet weg.
- Dealen-XP niet op omzet maar op hoeveelheid: `xp = 2 × stuks × productniveau`, binnen de daggrens.
- Huurmoorden en familieslagen blijven energie kosten en vallen onder de normale curve.
- **Server-controle**: per opslag `ΔXP ≤ 1,5 × (verstreken uren × energiePerUur(tier) × xpPerEnergie(rang) × 1,3) + reserve`.
  Meer dan dat wordt afgekapt en gemeld. Rangbeloning alleen door de server.

### 3.5 Na Peetvader: drie lagen
1. **Sterren (oneindig, vlak).** Vervangt `TOP_STEPS`. Elke 150.000 XP een ster (±6,5 dagen gratis, ±4,5 HR). Ster 1-10:
   +0,5% buit per ster (max +5%). Daarna alleen cosmetica: rand om je naam bij 10, 25, 50, 100, een eigen kleur sjaal of
   ring voor het personage bij 25 en 100. Ranglijst "Peetvaders" sorteert op sterren.
2. **Seizoenen van 4 weken** voor alle rangen. Seizoenspunten zijn rangneutraal: `punten = verdiendeXP / dagdoel(rang) × 100`,
   dus een Rookie en een Peetvader die even goed spelen krijgen evenveel. 30 trappen van 80 punten; een regelmatige
   speler haalt trap 30 rond dag 24, af en toe spelen haalt ±trap 18. Gratis baan: geld (geschaald op rang), kleding-
   varianten zonder effect, titels. VIP en High roller: een tweede baan met extra cosmetica en één exclusieve outfit-
   variant aan het eind (dezelfde perks als de gewone versie, alleen het uiterlijk is anders). Inhalen: laatste week
   ×1,5 punten. Wie halverwege VIP neemt, krijgt de VIP-trappen die hij al haalde.
   Ranglijst per seizoen in drie banden (Rookie-Ritselaar, Gangster-Capo, Rechterhand-Peetvader), top 100 per band
   krijgt een seizoensbadge.
3. **Werk dat alleen Peetvaders hebben**: Erven Morano (al op Peetvader), leiding over een familie en de familieoorlog,
   wekelijkse "opdracht van de Commissie" (één zware klus met een eigen minigame, per week, beloning in sterren-XP), en in
   de Pixelstad de missies die het stad-ontwerp voor HR openzet. Dit is de inhoud die de sterren betekenis geeft.

**Geen volledige reset bij de lancering.** Een "Erfenis" (opnieuw als Rookie, met cosmetica en +10% XP per keer, max 3)
pas overwegen na 3 maanden data, en alleen als blijkt dat Peetvaders vertrekken.

### 3.6 Wat de speler moet zien
- Altijd één regel "Volgende stap": "Nog 2.340 XP tot Boef level 3 (±2 klussen van 'Villa inbreken')".
- Op het profiel een tijdlijn van 20 rangen met wat elke rang opent; het lidmaatschapsscherm toont energie per dag
  600 / 750 / 900 in plaats van "slaagkans ×1,4".
- Bij een volle tank geen rode badge die schuldgevoel geeft, maar "Tank vol, je reserve loopt nu op".

## 4. Wat eruit kan en wat moet blijven

**Blijven**: 20 rangnamen en volgorde, 5 levels per rang, elke rang opent iets, XP-per-energie die oploopt, XP bij
mislukken (1/4), rangbeloning in geld, beginnerstempo op de eerste dag.

**Eruit**: `RK`, `RKP`, `rkPow`, `rkRemap` en de 12-rangenlaag (na de databasereset); `TOP_STEPS`; `tierK` op slaagkans;
`RANK_CODES` als codes; XP voor aankopen; XP op omzet bij dealen; NPC-rivalen in de echte ranglijst (of begrensd tot onder
Capo en apart getoond); exponentiële rangformules (`x^rangindex`) overal waar ze staan.

## 5. Vijf beslispunten voor de hoofdontwerper

1. **Doeltijd naar Peetvader: 10 / 8 / 6,5 weken (gratis / VIP / HR) voor een regelmatige speler.**
   Advies: vastleggen als contract en alle drempels daaruit rekenen.
   Risico als niet: drempels en energie worden los gesteld en niemand weet hoe lang het spel duurt; eerste spelers zijn
   na een week klaar of geven het na Gangster op.
2. **Lidmaatschap versnelt via energie per dag (×1,25 / ×1,5), niet via slaagkans.**
   Advies: `tierK` weg, regen en tank per tier.
   Risico als niet: betalen geeft maar 10-20% tempo (VIP voelt zinloos) en tegelijk "betere kansen", wat de koers verbiedt
   en wat gratis spelers als oneerlijk ervaren.
3. **Daggrens op XP zonder energie (40% van het dagdoel, daarna 25%) en geen XP voor kopen.**
   Advies: invoeren.
   Risico als niet: rijke spelers kopen rangen met geld (inrichting-lus), fanatiekelingen zijn ×5 sneller en de tabel
   uit 3.2 klopt niet meer.
4. **Na Peetvader: sterren + seizoenen van 4 weken + Peetvader-inhoud; geen reset bij lancering.**
   Advies: alle drie bouwen, seizoen 1 start op de lanceerdatum.
   Risico als niet: wie rond dag 45-70 Peetvader is, heeft niets meer te doen en vertrekt, en dat zijn je trouwste
   (en betalende) spelers.
5. **Spaarreserve bij volle tank (50% / 50% / 75%).**
   Advies: invoeren, samen met de tank die in 4 uur vult.
   Risico als niet: wie niet elk uur kijkt verliest energie, het spel voelt als een plicht, en het verschil tussen spelers
   wordt groter dan het verschil tussen lidmaatschappen.

## Bronnen
- Torn wiki, Energy: https://wiki.torn.com/wiki/Energy
- Torn wiki, Merit: https://wiki.torn.com/wiki/Merit
- Omerta (Barafranca) wiki, Rank Requirement List: https://wiki.barafranca.com/Rank_Requirement_List
- D. Aversa, "Gamedesign math: RPG level-based progression": https://davideaversa.it/blog/gamedesign-math-rpg-level-based-progression/
- Gamedeveloper, "Quantitative design: how to define XP thresholds": https://www.gamedeveloper.com/design/quantitative-design---how-to-define-xp-thresholds-
- Gamedeveloper, "Creating a casual game progression curve": https://gamedeveloper.com/design/creating-a-casual-game-progression-curve
- A. Pecorella, "The Math of Idle Games, Part III" (prestigeformules): https://www.gamedeveloper.com/design/the-math-of-idle-games-part-iii
- Made Man Mafia, "Merits and lessons of a round-based game": https://mademanmafia.com/blog/round-based-gaming
- Roblox Creator Docs, "Season pass design": https://create.roblox.com/docs/production/game-design/season-pass-design
- Deconstructor of Fun, "Battle Passes, everything you ought to know": https://deconstructoroffun.com/blog/2022/6/4/battle-passes-analysis
- Dexerto, "Black Ops 6 Prestige explained": https://dexerto.com/call-of-duty/black-ops-6-prestige-mode-explained-2767592
- Warcraft wiki, "Rested": https://warcraft.wiki.gg/wiki/Rested
- GameAnalytics benchmarks 2025 (via GameDev Reports): https://gamedevreports.substack.com/p/gameanalytics-mobile-gaming-benchmarks
