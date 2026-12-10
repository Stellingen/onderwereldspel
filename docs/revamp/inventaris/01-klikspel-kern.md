# Inventaris 01: de kern van het klikspel

Doorgelicht op 10 december 2026, alleen lezend. Bestanden: `public/js/{state,data,actions,ui,main,update,tour,lore,lid-data}.js`
en `public/js/pages/{dashboard,misdaden,skills,werk,dealen,families,famwar,feud,hits,ranglijst,profiel,lid}.js`. Waar nodig
meegelezen: `crimegames.js` (kansformule), `arrest.js` (gevolgen), `game.html`, `server.js` (codes, tier). Getallen zijn
uit de code gehaald of met node uit `data.js` berekend (na `rkRemap`, dus op de 20 rangen).

---

## 1. Overzicht

### Pagina's (ui.js:56 `PAGES`, plus `lid` via pages/lid.js:7)
Menugroepen (ui.js:64 `NAV_GROUPS`): **Jij** (dash, rank, profiel, lid) · **Leven** (verblijf, skills, relax) · **Geld** (bank,
biz, casino, wit) · **Straat** (crimes, werk, hits, cars) · **Macht** (fam, shop, look) · **Overig** (jail, politie).
20 pagina's; elke pagina is een functie `V[naam]()` die één HTML-string teruggeeft (ui.js:384 `const V={}`).
Telefoon: onderbalk met 4 vaste knoppen (`MBAR=['dash','crimes','cars','casino']`, ui.js:122) plus "Meer" (bladmenu met zoeken,
`MS_FIND` ui.js:166).

### Spelsystemen in mijn gebied
| Systeem | Waar | Kern |
|---|---|---|
| Rang/XP/levels | data.js:15, state.js:156-167 | 20 rangen, 5 levels per rang |
| Energie | state.js:372-383, main.js:15 | 1 punt per 12 s, max 100 tot 500 |
| Misdaden + minigames | data.js:35-111, actions.js:3-133, crimegames.js | 72 klussen, 19 spelsoorten |
| Gevolgen bij mislukken | arrest.js:1-120 | per soort: cel, aangifte, partij kwijt, FIOD |
| Training/ontspannen/kalmte | data.js:327-408, actions.js:20-58, pages/skills.js | 12 skills tot 50, 9 ontspanningen |
| Klusjes (wit werk) | pages/werk.js:12-57,159-168 | 27 klusjes, geen risico |
| Dealen | pages/werk.js:58-103, pages/dealen.js | 6 netwerkniveaus, 13 producten, 6 buurten |
| Families | pages/families.js, data.js:116-158 | 12 families, 8 familierangen, 5 missies per dag |
| Familieoorlog/overname | pages/famwar.js | gesimuleerde stand, 3 slagen per periode, duel |
| Wraak/bendegevecht | pages/feud.js | na huurmoorden, 30 min reactietijd |
| Huurmoorden + gezocht + premiejagers | pages/hits.js | 9 contracten, 4 methodes, 3 niveaus gezocht |
| Ranglijst | pages/ranglijst.js, ui.js:265 | echte spelers gemengd met 12 lokale NPC's |
| Profiel, codes | pages/profiel.js, actions.js:30-47 | codes + rangbeloningen |
| Lidmaatschap | lid-data.js, pages/lid.js, state.js:314-336 | Gratis/VIP/HR, geen betaling |
| Rondleiding, beginnersdossier | tour.js, pages/dashboard.js:2-37 | 16 stappen, 5 beginnersstappen |

### De kernlus
- **Per minuut**: er komt 5 energie bij (12 s per punt, state.js:372). Een klus kost 3 tot 50 energie (data.js). In de praktijk
  is energie de enige echte rem: de wachttijden per klus (4 s tot 12 min) zijn kort en er zijn altijd andere klussen. Een
  speler klikt dus ±1 klus per 1-2 minuten, of spaart op en doet een reeks. Elke klus: minigame (of "Overslaan") → buit/XP of
  een arrestatieverloop. Daarnaast: klusjes (35 s-12 min wachten), dealen (45 s), autos zoeken (30 s).
- **Per uur**: ±300 energie. Bij 100 max energie (begin) is de tank na **20 minuten** vol; wie langer weg is, verliest energie.
  Dat dwingt check-ins elk ±20 min. Trainingen (12-30 min per sessie per plek), ontspannen (20 min tot 8 uur),
  huurmoorden (8-22 min), wanted-timers (12-45 min), dealafspraken (20-45 min).
- **Per dag**: 6 speldagen van 4 uur (`DAY_MS`, data.js:257). Elke speldag betalen zaken uit (state.js:353-357).
  Familiemissies per **kalenderdag** (families.js:17 `fmDay`), grote familieklus 1× per dag, familieoorlog per periode van 20 uur
  (famwar.js:10), overname eens per speldag te proberen.

Geschat tempo naar Peetvader met alleen klussen, energie-gelimiteerd (300/u, ±50% kans, mislukken geeft 1/4 XP): ±150 uur
actief opladen (eigen berekening: Straatschoffie na 0,4 u, Gangster na 13 u, Huurmoordenaar na 40 u, Capo na 61 u, Peetvader
na 150 u). Huurmoorden, familie en oorlog versnellen dit flink.

---

## 2. Voortgang

### Rangen (data.js:15-19, XP-drempel)
Rookie 0 · Straatschoffie 150 · Loopjongen 500 · Sjacheraar 900 · Dief 1.500 · Inbreker 2.600 · Boef 4.000 · Ritselaar 6.500 ·
Gangster 10.000 · Handhaver 15.000 · Soldaat 22.000 · Luitenant 32.000 · Huurmoordenaar 45.000 · Kapitein 62.000 · Capo 85.000 ·
Rechterhand 115.000 · Onderbaas 155.000 · Schaduwbaas 210.000 · Consigliere 280.000 · Peetvader 380.000.
- Oude schaal (12 rangen) leeft door: `RK` (oud→nieuw index) en `RKP`/`rkPow` (data.js:21-23) = "sterkte" voor buit, kans,
  prijzen: `[0,1,2,2.5,3,3.5,...,10,11]`. Alle data met `r` wordt bij het laden omgezet met `rkRemap` (data.js:30, 519).
- **Levels** 1-5 per rang (state.js:159-167): `level = 1+floor((xp-a)/(b-a)*5)`; +3% buit per level (`RANK_SUB_LOOT`).
  Peetvader: levels op 380k/560k/800k/1,15 mln/1,65 mln XP (`TOP_STEPS`).
- **Rangbuit** `RANK_LOOT=.06` × rkPow (data.js:113): Peetvader +66%. Let op: tussen twee nieuwe rangen stijgt rkPow vaak maar
  0,5 → +3%, terwijl je levelbonus van +12% terugvalt naar 0. **Na een promotie zakt je buit met ±9%**; de tekst geeft dat
  zelf toe (misdaden.js:183 "na een promotie kan je buit even iets zakken") en noemt daar ook nog "+6% per rang" (onjuist).
- XP-bronnen: klus `c.xp` (mislukt c.xp/4), training `3+1,5×level`, vluchten +3, praten +5, ontsnappen +15, klusjes,
  dealen `1,2×omzet^0,55` (werk.js:94), huurmoord 320-1.900, oorlog 50+25T, overname 300+120T, bendegevecht 120+60d.
  `addXp` (state.js:369) vermenigvuldigt met familieperk xp en outfit xp.

### Energie (state.js:372-383, main.js:15)
- Regen: `mins×60/12 × (1 + furnFx('enRegen') [max .75] + fitFx('en') + duur×0,006 [max .30])`. Ook in de cel en het casino.
- Max: 100 + Conditie×3 (150) + woning (0-100) + inrichting (max 98, `FURN_CAP.en`) + rang (`2×index`, Peetvader +3,5 per level)
  = 500 maximaal. Kosten per klus: `crEn = max(1, round(en×(1−duur×0,006)))` (state.js:204).
- In de cel: bij vrijkomen minstens +4% van max per minuut binnen (`EN_JAIL`, main.js:25).

### Gezondheid
- Start 100. Mislukte klus −5 tot −15 (min 10, actions.js:125), beroving bij dealen −8 tot −20, oorlog/feud/overname −3 tot −25.
- Herstel: per tick kans `mins×6×(1+hpRegen)` op **+1** (main.js:17) = ±6 per minuut online. Bug: offline krijg je hooguit +1,
  hoe lang je ook weg was (zie §7).
- Kliniek: `(100−hp)×15` euro, nooit meer dan €1.500 (dashboard.js:122). Rusten en dokter in verblijf.js.

### Hitte (heat) en gezocht
- Hitte 0-100. Klus gelukt +1-4 (+2-3 als 2+ rangen boven de klus), mislukt +5-10, via `addHeat` met korting van uitrusting,
  familie, outfit en herkenning (state.js:182). Zakt 2 per minuut (+ inrichting), onderduiken sneller.
- Effect: −1 op de "dobbelsteen" per 4 hitte (crimegames.js:33), dealrisico ×(1+hitte/80), huurmoord-opsporing, omkoopprijs
  `hitte×(40+rkPow×30)` (dashboard.js:123). **Hitte zelf brengt geen politie langs**; alleen `S.wanted` geeft controles
  (actions.js:96-99, main.js:71). De rondleiding zegt wel "word je te heet, dan komt de politie langs" (tour.js:10).
- Gezocht (hits.js:75-104): niveau 1/2/3 = 12/25/45 min, controlekans per actie ×0,45/0,75/1,05, per tick ×0,2/0,4/0,75;
  vanaf niveau 2 premiejagers. Ontsnapt uit de cel: `S.wanted=true` zonder timer.
- Politiecontrole bij gezocht: per actie 12% (casino 20%), ×0,4 ondergedoken, × wantedK; per seconde 0,4% × wantedK.

### Vaardigheden (data.js:321-374, actions.js:20-29)
12 trainingen, elk level 0-50, één sessie = één level. Kosten `base×(1+l)^1,9×1,04^l` (data.js:331): Conditie €60 → €693.150
voor level 50; alles samen ±€260 mln. Wachttijd per plek 12-30 min × lidmaatschap. Sloten en Ademhaling zijn minigames;
mislukt = niets betalen, wachten 1/3. Effecten per level (`SK`, data.js:327): o.a. Vingervlugheid +0,4 kans, Snelheid −1%
wachttijd, Hacken +0,5% buit, Rechten −1% cel, Charisma +0,9 praatkans (max 45) en −0,8% borg, Handel +0,4% inkomen.
**Kalmte** (data.js:377): punten uit ontspannen (1/3/8), level 0-10, +6% energie uit ontspannen per level.

### Families (data.js:116-158, families.js, famwar.js)
- 12 families met rang- en credit-eis (na omzetting): Nieuwe Garde Loopjongen/30 cred · Kurogumi Dief/70 · Colombra Boef/120 ·
  Volkov Gangster/200 · Halcones Soldaat/300 · Lucchetti Huurmoordenaar/450 · Gambrino Capo/700 · La Cupola Onderbaas/1.000 ·
  Schaduwcontract Huurmoordenaar/1.400/3 hits · Nachtwacht Capo/2.000/8 hits · Ronde Tafel Consigliere/3.000/15 hits ·
  Erven Morano Peetvader/4.500/25 hits.
- Toelating: gesprek met 3 meerkeuzevragen over de familiekaart (families.js:213-247), afgewezen = 15 min wachten.
- Familierangen (data.js:144): Aspirant 0 · Lid 150 · Vertrouweling 450 · Luitenant 1.000 · Rechterhand 2.000 · Erelid 3.500 ·
  Onderbaas 5.500 (+3 gewonnen slagen) · Baas 8.000 (+duel), × (1 + 0,5 × familie-index) (state.js:186).
  Bonus schaalt 50% → 100% (Erelid), leiding 125% (state.js:193).
- Eer: geslaagde klus = je straatcredit van die klus, auto +1, afleveren 2-50, missie 10-40 × (1+T/2), oorlogsslag 18×(1+T/2).
- Missies (families.js:7-45): 4 willekeurige + grote klus; minder dan 3 gehaald = −10% eer; alle 5 = bonus.
- Grote klus: kans `35 + rkPow×1,5 + uitrusting×0,8 + familie + schieten×0,3 + focus − hitte/3`, 10-85% (families.js:50).
  Buit `FAM_HEISTS[T].loot × lootMult()`: van €6-14k (Garde) tot **€10-20 mln** (Erven Morano), elke dag.

### Speldagen
`DAY_MS=4 uur` (data.js:257). `dayStart` rekent op de **lokale klok** van het toestel (state.js:354). Zaken, huur, dealers,
zaak bij justitie, locatieverbod en feud-ban rekenen in speldagen; familiemissies per kalenderdag; famwar-perioden van 20 uur
vanaf epoch (UTC).

---

## 3. Misdaden

### Kansformule (crimegames.js:20-44, state.js:239-243)
1. **Professionaliteit P** (0-1) = 0,40×M + 0,25×X + 0,20×T + 0,15×R
   - M vakmanschap = √(aantal geslaagd / 150); X ervaring in de soort (`CRX_T`, data.js:320, 10 levels);
   - T = gemiddelde van de bij het spel horende trainingen /50; R = min(1, (rangen boven de klus + (level−1)/4)/3).
2. **Dobbelsteen** = 58 + 38×P + (base−50)×0,2 + uitrusting + outfit + familie + vingervlugheid + ademhaling + schieten
   (zware klussen) + focus − hitte/4×max(.4, 1−0,1×rangen boven). Daarna × (1+tierK) (VIP 1,15, HR 1,40), begrensd 5 tot
   `chanceCap` = 95 + min(3, rangen boven) + floor(ervaringslevel/2), max 99.
3. **Kans** = round(cgG(P) × dobbelsteen), met cgG(P) = 0,5 + 0,49×(1−(1−P)^1,6).
4. Het spel wordt afgesteld op die kans (`cgTarget`, crimegames.js:308); "Overslaan" gooit met precies dezelfde kans
   (`crQuick=chance`). Spelen geeft alleen +8%/+4% buit voor een schone klus.
5. Buit = rnd(min,max) × lootMult × (1+0,6×P^1,5) × schoon. lootMult = (1+familie) × (1 + rang + level + hacken + buff +
   uitrusting + outfit) × (1+lidmaatschap) (state.js:206).

Gevolg: de basiskans per klus doet er nauwelijks toe. Een nieuweling (P=0, geen bonus): bedelen 34%, bankoverval 28%,
kroonjuwelen 26%. Met P=0,55: 75% / 66% / 62%. Beginners falen op álle klussen ±2 op 3 keer.

### Gevolg bij mislukken (actions.js:117-133, arrest.js:1-120)
- `sev:'A'` (bedelen, statiegeld): 50% boete `max(50, 2×max)`, anders weggestuurd (3× wachttijd). Geen cel.
- straat en kraak: verlies `min(10% cash, 2×max) × (1−safe)`, −5..15 hp, arrestatie met vluchtspel, praten (charisma) of
  het arrestatieverloop (piketadvocaat, verhoor, OvJ).
- geweld (overvallen): straf ×1,75, 50% kans op signalement (gezocht niveau 1).
- fraude: aangifte, zitting na 1 speldag (boete of cel).
- smokkel: partij weg, boete 50% van de gemiddelde buit, locatieverbod 1 speldag.
- invloed: FIOD-dossier +30 (meester +15), +2 bij succes, −0,5/min; 100 = inval.
- Celstraf: `jailSec` = clamp(30..600 s, straf × familie × rechten × uitrusting) + 30-60 s → **1 tot 11 minuten** (state.js:245).
- Borg: `seconden × 2×1,55^rangindex × kortingen` (state.js:248). Zie §7: niet omgezet naar 20 rangen.

### Volledige lijst (na omzetting naar 20 rangen)
Kolommen: id · naam · rang · energie · buit € · XP · base · wachttijd s · straf s (ruw) · cred · vlucht 1-5 · soort · spel.

| id | naam | rang | en | buit | xp | base | cd | straf | cr | vl | soort | spel |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| bedelen | Bedelen bij Centraal | Rookie | 3 | 5-25 | 3 | 95 | 4 | 30 | 0 | 1 | straat (A) | talk |
| flessen | Statiegeld van andermans krat | Rookie | 4 | 10-45 | 5 | 92 | 6 | 30 | 0 | 1 | straat (A) | lookout |
| zakken | Zakkenrollen op de Dam | Rookie | 5 | 20-80 | 8 | 85 | 8 | 30 | 1 | 1 | straat | grab |
| winkeldief | Winkeldiefstal bij de drogist | Rookie | 6 | 30-110 | 10 | 80 | 10 | 40 | 1 | 2 | straat | sneak |
| fiets | Fietsendiefstal bij het station | Rookie | 6 | 40-140 | 11 | 78 | 12 | 45 | 1 | 1 | straat | lock |
| pakket | Pakketjes van de stoep | Rookie | 7 | 50-180 | 13 | 75 | 14 | 50 | 1 | 1 | straat | lookout |
| spuiten | Muren taggen voor een crew | Straatschoffie | 7 | 70-240 | 15 | 76 | 15 | 50 | 1 | 1 | straat | lookout |
| deurbel | Je bankpas verhuren | Straatschoffie | 8 | 80-260 | 17 | 74 | 19 | 55 | 1 | 1 | fraude | call |
| envelop | Envelop afleveren in Noord | Straatschoffie | 8 | 100-320 | 17 | 74 | 17 | 55 | 2 | 1 | straat | route |
| telefoon | Beller voor een fraudebende | Straatschoffie | 8 | 110-360 | 18 | 72 | 18 | 60 | 2 | 1 | fraude | call |
| autokraak | Autokraak in de parkeergarage | Straatschoffie | 9 | 120-380 | 20 | 70 | 20 | 70 | 2 | 2 | kraak | lock |
| heling | Heling op Marktplaats | Loopjongen | 11 | 280-800 | 32 | 66 | 30 | 100 | 2 | 1 | fraude | deal |
| fruitautomaat | "Hoi mam, nieuw nummer" | Loopjongen | 11 | 300-950 | 32 | 65 | 30 | 105 | 2 | 1 | fraude | call |
| tickets | Valse festivaltickets | Loopjongen | 12 | 300-900 | 34 | 65 | 32 | 110 | 3 | 1 | fraude | hack |
| katalysator | Katalysatoren zagen | Loopjongen | 12 | 330-950 | 35 | 64 | 33 | 110 | 3 | 3 | straat | saw |
| koper | Koperkabel van een bouwplaats | Loopjongen | 12 | 350-1.000 | 36 | 64 | 34 | 115 | 3 | 2 | straat | saw |
| scooter | E-bikes en fatbikes | Loopjongen | 13 | 400-1.100 | 38 | 63 | 36 | 120 | 3 | 2 | straat | lock |
| inbraak | Villa inbreken in Wassenaar | Sjacheraar | 14 | 500-1.500 | 45 | 60 | 45 | 140 | 3 | 4 | kraak | lock |
| webshop | Nepwebshop met sneakers | Sjacheraar | 14 | 550-1.700 | 47 | 59 | 47 | 145 | 3 | 1 | fraude | call |
| parkeer | Koplampen en airbags | Sjacheraar | 14 | 600-1.700 | 48 | 59 | 48 | 140 | 3 | 3 | kraak | lock |
| winkel | Avondwinkel overvallen | Dief | 15 | 650-1.750 | 52 | 58 | 52 | 190 | 3 | 3 | geweld | heist |
| apotheek | Apotheek na sluitingstijd | Dief | 15 | 650-1.700 | 52 | 59 | 52 | 150 | 3 | 3 | kraak | wire |
| snackbar | Beschermingsgeld bij snackbars | Dief | 15 | 700-1.800 | 50 | 60 | 50 | 210 | 3 | 2 | geweld | talk |
| ramkraak | Ramkraak bij een elektronicazaak | Dief | 15 | 800-2.100 | 55 | 58 | 55 | 160 | 4 | 3 | kraak | heist |
| pand | Kantoor leeghalen op de Zuidas | Inbreker | 17 | 1.200-3.200 | 70 | 56 | 70 | 180 | 4 | 4 | kraak | peek |
| garagebox | Garageboxen leeghalen in Almere | Inbreker | 17 | 1.300-3.400 | 71 | 57 | 72 | 182 | 4 | 2 | kraak | peek |
| gokhal | Illegale pokerkelder runnen | Inbreker | 17 | 1.400-3.600 | 72 | 57 | 75 | 185 | 4 | 2 | smokkel | deal |
| witwas | Valse facturen schrijven | Boef | 18 | 1.500-3.800 | 75 | 58 | 80 | 180 | 4 | 2 | invloed | check |
| drukkerij | Valse briefjes van vijftig | Boef | 18 | 1.600-3.900 | 78 | 55 | 82 | 195 | 4 | 2 | fraude | sort |
| horloge | Horlogeroof op een terras | Boef | 18 | 1.800-4.200 | 80 | 54 | 85 | 270 | 5 | 3 | geweld | grab |
| smokkel | Smokkelroute via de haven | Ritselaar | 20 | 2.000-5.000 | 90 | 50 | 90 | 220 | 5 | 3 | smokkel | route |
| afpersing | Een vastgoedbaron chanteren | Ritselaar | 20 | 2.500-6.000 | 95 | 50 | 95 | 170 | 5 | 2 | geweld | call |
| bouwfraude | Zwartwerk op een bouwproject | Ritselaar | 20 | 2.600-6.200 | 97 | 50 | 97 | 225 | 5 | 1 | fraude | check |
| container | Zeecontainer omleiden | Gangster | 21 | 2.800-6.500 | 100 | 49 | 100 | 230 | 6 | 3 | smokkel | follow |
| juwelier | Juwelier in de P.C. Hooft | Gangster | 22 | 3.000-7.000 | 110 | 48 | 110 | 240 | 6 | 4 | geweld | heist |
| wapenlading | Wapenlading uit de Balkan | Gangster | 22 | 3.200-7.200 | 115 | 47 | 115 | 245 | 6 | 3 | smokkel | route |
| vrachtwagen | Ladingdiefstal op een truckparking | Handhaver | 24 | 5.000-11.000 | 150 | 45 | 140 | 280 | 6 | 3 | geweld | sort |
| stroom | Stroom aftappen voor een kwekerij | Handhaver | 24 | 5.200-11.500 | 155 | 46 | 145 | 285 | 6 | 2 | smokkel | wire |
| veiling | Vervalste kunst veilen | Handhaver | 24 | 5.500-12.000 | 155 | 46 | 145 | 285 | 6 | 2 | fraude | deal |
| matchfix | Een voetbalwedstrijd kopen | Soldaat | 24 | 5.800-12.500 | 160 | 45 | 150 | 290 | 6 | 1 | invloed | talk |
| rivaal | Opslag van een rivaal leeghalen | Soldaat | 25 | 6.000-13.000 | 165 | 44 | 155 | 295 | 7 | 4 | geweld | sort |
| transport | Geldtransport onderscheppen | Soldaat | 26 | 6.500-14.000 | 170 | 43 | 160 | 300 | 7 | 3 | geweld | heist |
| bank | Bankoverval | Luitenant | 28 | 8.000-20.000 | 200 | 40 | 180 | 360 | 8 | 5 | geweld | safe |
| kasteel | Een kasteel in de Ardennen | Luitenant | 29 | 10.000-24.000 | 230 | 39 | 200 | 390 | 8 | 4 | kraak | sneak |
| jacht | Superjacht uit Monaco | Luitenant | 29 | 11.000-26.000 | 240 | 39 | 210 | 400 | 8 | 4 | smokkel | route |
| kunst | Kunstroof uit het museum | Huurmoordenaar | 30 | 12.000-28.000 | 260 | 38 | 220 | 420 | 9 | 5 | kraak | wire |
| stadion | Stadionkassa op een topwedstrijd | Huurmoordenaar | 30 | 13.000-29.000 | 270 | 38 | 225 | 425 | 9 | 4 | kraak | grab |
| goud | Goudtransport op Schiphol | Huurmoordenaar | 30 | 14.000-30.000 | 280 | 37 | 230 | 430 | 9 | 5 | geweld | follow |
| havenbaas | De havenbaas omkopen | Kapitein | 31 | 18.000-40.000 | 320 | 38 | 260 | 460 | 10 | 2 | invloed | talk |
| diamant | Diamantroof in Antwerpen | Kapitein | 32 | 20.000-45.000 | 350 | 35 | 280 | 480 | 10 | 5 | kraak | safe |
| datalek | Losgeld van een verzekeraar | Kapitein | 32 | 21.000-46.000 | 360 | 36 | 285 | 490 | 10 | 1 | fraude | hack |
| londen | Veilinghuis in Londen | Capo | 33 | 22.000-48.000 | 370 | 35 | 290 | 500 | 10 | 5 | kraak | sneak |
| scheepswerf | Een megajacht op de werf | Capo | 33 | 23.000-50.000 | 380 | 34 | 295 | 505 | 11 | 3 | fraude | memory |
| voorkennis | Beurshandel met voorkennis | Capo | 33 | 25.000-52.000 | 390 | 36 | 300 | 510 | 11 | 1 | invloed | deal |
| casino | Casino-kraak | Rechterhand | 35 | 30.000-80.000 | 500 | 30 | 360 | 600 | 12 | 5 | kraak | safe |
| renbaan | Illegaal online casino | Rechterhand | 36 | 32.000-80.000 | 540 | 31 | 380 | 360 | 12 | 2 | invloed | hack |
| jet | Privéjet vol cash onderscheppen | Rechterhand | 36 | 35.000-85.000 | 520 | 31 | 370 | 600 | 12 | 4 | geweld | heist |
| aanbesteding | Een gemeentelijke aanbesteding | Onderbaas | 36 | 40.000-90.000 | 560 | 32 | 390 | 600 | 13 | 1 | invloed | check |
| satelliet | Een eigen ondergrondse bank | Onderbaas | 37 | 50.000-120.000 | 580 | 28 | 400 | 480 | 13 | 1 | invloed | memory |
| geneve | Vrijhavenkluis in Genève | Onderbaas | 38 | 45.000-100.000 | 600 | 29 | 410 | 600 | 13 | 5 | kraak | peek |
| centralebank | De kluis van de Centrale Bank | Schaduwbaas | 40 | 60.000-150.000 | 800 | 25 | 480 | 600 | 16 | 5 | kraak | safe |
| minister | Een lobbyist op de loonlijst | Schaduwbaas | 40 | 70.000-160.000 | 820 | 27 | 490 | 600 | 16 | 2 | invloed | talk |
| rechter | Een rechter in je zak | Schaduwbaas | 41 | 75.000-170.000 | 850 | 26 | 500 | 600 | 16 | 1 | invloed | talk |
| cryptobeurs | Een cryptobeurs laten verdwijnen | Consigliere | 41 | 80.000-180.000 | 880 | 26 | 510 | 600 | 17 | 1 | fraude | hack |
| olympisch | Vastgoed in Dubai | Consigliere | 42 | 85.000-190.000 | 900 | 25 | 520 | 450 | 17 | 2 | invloed | deal |
| kaaiman | Stichting op de Kaaimaneilanden | Consigliere | 42 | 90.000-190.000 | 920 | 25 | 530 | 600 | 17 | 2 | invloed | memory |
| kartelvrede | Vrede tussen twee kartels | Peetvader | 44 | 120.000-260.000 | 1.100 | 24 | 560 | 600 | 20 | 3 | invloed | talk |
| tanker | Een olietanker kapen | Peetvader | 46 | 150.000-320.000 | 1.250 | 22 | 590 | 600 | 22 | 5 | geweld | route |
| rotterdam | De haven van Rotterdam | Peetvader | 48 | 180.000-380.000 | 1.400 | 21 | 620 | 600 | 24 | 3 | smokkel | follow |
| goudreserve | De goudreserve van een land | Peetvader | 49 | 200.000-420.000 | 1.550 | 20 | 650 | 600 | 26 | 5 | kraak | safe |
| wereldbank | Een lening van de Wereldbank | Peetvader | 49 | 220.000-450.000 | 1.650 | 19 | 680 | 600 | 28 | 2 | invloed | memory |
| kroon | De kroonjuwelen | Peetvader | 50 | 250.000-500.000 | 1.800 | 18 | 720 | 600 | 30 | 5 | kraak | sneak |

Verdeling per rang: Rookie 6, Straatschoffie 5, Loopjongen 6, Peetvader 6, alle andere rangen 3 (Sjacheraar 3, Dief 4).
19 spelsoorten (`CG_OF`, crimegames.js; types in crimegames.js:68 en crimegames2.js:89). Ids passen vaak niet meer bij de naam
(`fruitautomaat` = "Hoi mam", `renbaan` = online casino, `satelliet` = ondergrondse bank, `olympisch` = Dubai, `deurbel` = bankpas).

### Alle timers en wachttijden (×lidmaatschap 1 / 0,75 / 0,55 waar `waitK` staat)
| Wat | Duur | Bron |
|---|---|---|
| Energie | 1 punt / 12 s | data.js:27 |
| Klus | `c.cd` 4-720 s × (1−snelheid 1%/lv) × familie cd × outfit × waitK | state.js:341 |
| Klus "weggestuurd" (klasse A) | 3× klus-cd | actions.js:132 |
| Cel | 1-11 min (+20/25% na mislukte vlucht/praat) | state.js:245 |
| Training | 12-30 min per plek (mislukt spel: 1/3) | data.js:337-372 |
| Ontspannen | 20 min (espresso) … 8 uur (Ibiza) | data.js:389-407 |
| Buffs focus/buit | 20-90 min | data.js:399-407 |
| Rusten / dokter | 5-10 s duur, 150-300 s wachten / 10 s, 600 s | data.js:444-449, 516 |
| Klusjes | 35 s - 12 min | werk.js:14-56 |
| Dealen verkopen | 45 s per product | werk.js:82 |
| Dealafspraak | verloopt na 20-45 min, nieuwe elke 5-12 min, max 3 | dealen.js:38-41 |
| Dealprijzen | blok van 45 min, verzadiging zakt ±6%/10 min | dealen.js:7,22 |
| Auto stelen | 30 s; zoektochten 6/10/15 dan 8/6/4 min rust | state.js:342, autos.js:9 |
| Huurmoord | 8-22 min | hits.js:18-26, 66 |
| Gezocht | 12 / 25 / 45 min (ondergedoken 3× sneller) | hits.js:75-78 |
| Familiegesprek | 15 min na afwijzing | families.js:210 |
| Grote familieklus mislukt | 20 min | families.js:202 |
| Familiemissies | kalenderdag (00:00 lokaal) | families.js:17 |
| Familieoorlog | periode 20 u, oorlog laatste 8 u, 3 slagen, 10 min ertussen | famwar.js:10 |
| Overname | 1 poging per speldag (4 u) | famwar.js:236 |
| Afdracht Onderbaas/Baas | spaart max 3 speldagen | famwar.js:80 |
| Bendegevecht | 30 min om te reageren; weigeren = 30 speldagen (5 dagen) ban | feud.js:6 |
| Locatieverbod smokkel / zitting fraude | 1 speldag | arrest.js:23,27 |
| FIOD | −0,5 punt per minuut | arrest.js:26 |
| Zaken uitbetaling | elke speldag om 00/04/08/12/16/20 lokale tijd | state.js:354 |
| Offline inhalen | max 12 uur per keer | main.js:14 |
| Casino-ogen / verbanning | periode 40 s / 30-20-10 min | state.js:113,120 |
| Opslaan server | ±elke 15 s, ook als je niets doet | state.js:78-84 |
| Versiecontrole | 2 min | update.js:18 |

---

## 4. Geldstromen

### Bronnen
- **Klussen** (zwart): €/energie van de beste klus per rang: Rookie €16, Dief €82, Gangster €220, Soldaat €365,
  Huurmoordenaar €638, Capo €1.047, Onderbaas €1.667, Peetvader €3.333 (ruw, vóór lootMult tot ±×3 en crLootK tot ×1,6).
  Bij 300 energie/uur en ±60% kans: begin ±€2-3k/u, midden ±€70-150k/u, eind ±€1-2 mln/u.
- **Klusjes** (wit, geen risico): €30-50 tot €122-217k per keer (werk.js).
- **Dealen** (zwart): straatprijs ×0,5-1,9; straatdealers 25k×(niveau−1) per stuk, ±30 stuks per speldag per dealer;
  lab +600 xtc +250 speed per speldag (werk.js:96-103).
- **Families**: missiegeld `1.500×2^T × (1+0,2×familierang)`, promotiegeld `5.000×2^T×rang`, grote klus tot €20 mln × lootMult
  per dag, oorlogswinst `2.400×2^T`, periode-opbrengst top 3, afdracht `1.200×2^T` per speldag (Baas).
- **Huurmoorden**: €20-36k tot €300-550k × lootMult × methode × wens × reputatie; bendegevecht 30% daarvan.
- **Zaken** (andere inventaris, maar bepalend): inkomen per speldag = prijs × 0,25×(p/5000)^−0,14 (data.js:257). Wasserette
  €5.000 → €1.250 per speldag = **150% van de prijs per echte dag**, vóór `BIZ_BOOST` 1,25 en tot ±×3,9 aan multipliers.
  Grand Casino €9 mln → €788k per speldag. Upgrades verdienen zich in ±1 dag terug. Alles op 10× level 5: ±€850 mln per speldag
  (±€5 mld per dag) voor ±€4,8 mld investering (eigen berekening).
- **Codes**: `LIVE_CODES` (data.js:416, server.js:104) samen **€4.101.500** (jackpot €1 mln, trainwreck €3 mln), voor iedereen
  leesbaar in de broncode en README. Rangbeloningen samen €1.191.550.

### Putten
Training (±€260 mln voor alles op 50), ontspannen (tot €1,82 mln Ibiza), wapens/uitrusting (duurste €1,8 mln), woningen
(tot €3,9 mln), borg, boetes, verlies bij mislukken (max 10% cash of 2×max buit), kliniek (max €1.500), omkopen (max ±€37k),
beslag op zwart geld, casino (RTP 88-96,5%). Bijna alle putten zijn **vaste bedragen**; ze groeien niet mee met inkomen.

### Per fase
- **Begin** (0-5 u): €250 start. Krap: training €60-150 per sessie, eerste wapen €250. Wie de codes kent, heeft meteen €4 mln
  en slaat de vroege fase over.
- **Midden** (Gangster-Capo): klussen €100k/u, zaken nemen het over. Familieklus en huurmoorden geven grote sprongen.
- **Eind**: zaken ±€5 mld per dag. Alle putten samen zijn eenmalig ±€0,3 mld. `fmtS` kent al "bln" (biljoen) (data.js:4-6).

### Waar het breekt
1. Zaken groeien exponentieel (terugverdientijd < 1 dag); klussen worden vanaf het midden onbelangrijk.
2. Putten schalen niet mee (kliniek max €1.500, omkopen max €37k, training eenmalig).
3. Formules die nog op 12 rangen rekenen: borg `2×1,55^index` geeft als Peetvader ±€5 mln voor 10 min cel (comment zegt
   €150.000, state.js:247-248); `bankCap=250.000×2^index` = €131 mld (bank.js:17); `jjBase=30×1,5^index` (jailjobs.js:15);
   `wwKeesCap=25.000×1,7^index` = ±€600 mln (witwas.js:45).
4. Openbare codes van €4 mln.
5. Grote familieklus geeft dagelijks tot €20 mln × lootMult; dat staat los van de rest van de curve.

---

## 5. Lidmaatschap

### Hoe tier bepaald wordt
`tier()` = `window.__TIER__` (van `/api/me`), anders 1 als `S.redeemed` de code `vip` bevat (state.js:315).
Server: `users.tier` is NULL bij nieuwe accounts (server.js:59, db.js:75) en dan geldt "heeft code vip ingewisseld → 1"
(server.js:95). **Bug: elke nieuwe speler die de openbare code `vip` intypt, wordt VIP** (en krijgt €20.000).
Er is geen betaling: koopknoppen tonen "binnenkort" (lid.js:62-72). Prijzen voorlopig €4,99 en €9,99 (lid-data.js:12).

### Wat VIP / High roller nu geven (code, niet de tabel)
| Effect | Gratis | VIP | HR | Bron |
|---|---|---|---|---|
| tierK: dobbelsteen klussen, straatcredit, vluchtzone, ontsnapkans ×(1+k) | 0 | .15 | .40 | state.js:319, 328, 331; crimegames.js:38 |
| Buit klussen | – | +10% | +25% | state.js:321 |
| Wachttijden (`waitK`) | 100% | 75% | 55% | state.js:169 |
| Klusjes loon | – | +7,5% | +20% | werk.js:159 |
| Dealen opbrengst / pakkans / afspraken | – | +3% / −4,5% / +3% | +8% / −12% / +8% | dealen.js:44,113; werk.js:91 |
| Huurmoorden: rustiger vizier / meer tijd | – | −7,5% / +15% | −20% / +40% | hits.js:47, 59 |
| Vestigingen per zaak | 10 | 12 | 15 | data.js:247 |
| Extra plekken woning | 0 | +2 | +5 | data.js:437 |
| Casino cashback | 0 | ×1 | ×1,5 | state.js:322, 338 |
| Casino verdenking / ban | ×1 / 30 min | ×.65 / 20 min | ×.35 / 10 min | state.js:113 |
| Slots RTP (Kluiskraker, Visdief, ...) | 92,5% | 94% | 95,5% | lid-data.js:61-66 |
| Pixelstad toegang / bonus | – | ja / +5% | ja / +10% | stad-entry.js:10, state.js:324 |
| Hoge inzetten slots | – | – | ja (ook code `trainwreck`) | kluiskraker.js:7 |
| Tag bij naam | – | VIP | HIGH ROLLER | state.js:333-336 |

Plekken in mijn bestanden waar tier geteld wordt: state.js (18×), actions.js (training/ontspannen-cd), crimegames.js:38,
ui.js (cashback-chip, tags), werk.js, dealen.js, families.js (gesprek-cd, familieklus-cd), famwar.js (slag-cd, overname-cd),
hits.js (vizier, tijd, cd), skills.js (weergave), misdaden.js, profiel.js, ranglijst.js, lid.js. Daarbuiten o.a. bank.js (12×),
kluiskraker.js (12×), visdief.js, zoetebuit.js, draak.js, caskaart.js, autos.js, inrichting.js.

Afwijkingen tabel ↔ code: tabel zegt "slaagkans altijd hooguit 95%" (lid-data.js:33), code gaat tot 99 (state.js:240).
"×1,4 slaagkans" geldt alleen voor de dobbelsteen, niet voor het spel-deel (cgG), en wordt afgetopt: in de praktijk minder.
Pixelstad-poort is alleen client-side (stad.html:55-57, stad-entry.js:10); `window.__TIER__=2` in de console geeft alles.

### Redeem-codes
- Algemene codes (één keer per account, `redemptions`-tabel): lotto €1.500, welkom €500, casino €5.000, vip €20.000,
  spinnetje €25.000, jackpot €1.000.000, trainwreck €3.000.000, highroller €50.000 (data.js:416 = server.js:104).
- Rangcodes = rangnaam, alleen als je die XP hebt; de server controleert met `game_state.xp`, die de client zelf opstuurt
  (server.js:122-130). Bedragen €150 tot €500.000 (data.js:411).
- Het geld wordt **op de client** bijgeschreven (`S.cash+=amount`, actions.js:45); de server registreert alleen.
- Offline (zonder token) gebruikt de client `LIVE_CODES` + `RANK_CODES` zonder controle (actions.js:44).

---

## 6. Techniek

### Vorm van S (gegroepeerd; ook velden die andere bestanden toevoegen)
- **Speler**: `name, rankV, xp, cash` (getter/setter, state.js:97-100), `zwart, bank, hp, heat, energy, _enAcc, cred, kalm`
- **Voortgang**: `skills{12}, train, trainV, mast{id:n}, crx{soort:n}, stats{crimes,fails,cars,won,lost,…}`, `guide, tour, char`
- **Tijd/staat**: `cd{sleutel:tijdstip}`, `buffs{focus,loot}`, `jailUntil, jailIn, lastSentence, wanted (false|true|{lv,until,t,sec})`,
  `hide`, `pendingArrest, pendingGame, pendingLock, pendingEsc, pendingHeist, pendingJack, pendingHit`, `last, savedAt, _rev, _dev`
- **Justitie**: `zaak, fiod, ban{plek}, invalDue`
- **Familie**: `family, fr{id,eer,since,lead,ww,trib,boss}, fm{day,fam,grace,bonus,list}, fw, fwh{f,h}, fwSeen, fwWar, fpay, famBan, feud`
- **Huurmoord**: `hm{rep,n,bh,last,bhPend}`
- **Dealen**: `dl{rep,stock,dealers,dp,day,sold,rev,bu,or,orT,sat,satT}`
- **Bezit/geld**: `biz, biz2, kas, kasDay, dep, inv, owned, home, furn, carDex, cars, gear, gearV, cb, redeemed`
- **Casino**: `cz, czT, czBan, cses, casPend, casPay, casPayV, slotRun, tbRun`
- **Overig**: `log[40], news[6], npcs[12]`, `_admin, _gearBack, __reset`

### Opslaan, laden, migraties
- `save()` (state.js:78): bij **elke** aanroep `JSON.stringify(S)` naar localStorage; `tick()` roept save() **elke seconde**
  aan (main.js:27). Serverpush gedebounced: 3 s, of 400 ms als de laatste push >15 s geleden is → in de praktijk een POST met de
  hele stand elke ±15 s, ook als je niets doet. Beacon bij `pagehide`/`freeze`/`hidden` alleen keepalive als <60 KB (state.js:57).
- `load()` (state.js:16-44): nieuwste wint op `savedAt`/`_rev`/`_dev`. Eén apparaat tegelijk via `sid` + `deviceLock`.
- Migraties staan verspreid en zonder versienummer: in `load()` (rankV, trainV, gearV, biz2, owned, familie-ids, fr, casPayV,
  char, state.js:29-43, 151-154) en "lui" in getters (`crxN` bouwt S.crx uit S.mast, state.js:234; `hm()` schat S.hm,
  hits.js:41; `dlS()` werk.js:84). De server valideert niets behalve sprongen melden (`checkJump`, server.js:163-176).

### Renderen
- `render()` (main.js:3): `#view.innerHTML = V[page]()`, plus nav, topbalk, zijbalk en `fitText()`.
- Hoofdinterval 1 s (main.js:64-76): `tick()`, `renderTop()`, `renderNav()` (bouwt ook het hele "Meer"-menu, ui.js:134-160),
  `renderRail()` (sorteert de ranglijst, `lbAll`), en op 13 pagina's de complete pagina opnieuw als string (`setHTML`
  vergelijkt strings, ui.js:87). Elke `setHTML` start `fitText` met `getComputedStyle` en `getBoundingClientRect` per element:
  geforceerde layout elke seconde.
- Andere intervallen die altijd lopen: famwar.js:73 (2 s), feud.js:90 (1 s), hits.js:98 (1 s), arrest.js:306 (1 s),
  bajes.js:100 (**250 ms**), autos.js (3 s en 1 s), witwas.js, caskaart.js, update.js (2 min). Plus een MutationObserver op body
  die bij elk nieuw element `fitText` draait (ui.js:110).
- Klikken gaan verloren als een knop net vervangen wordt; er zijn lapmiddelen (`userBusy`, `_mouse`, ui.js:113-120).

### Invoer en navigatie
- Inline `onclick="act.crime('id')"` overal; acties zitten op het globale object `act`. Navigatie via `location.hash` en
  `hashchange` (main.js:53, ui.js:217, families.js:60, lid.js:75): vier losse listeners.
- Globals: ±70 scripts delen één scope (`S, page, act, V, $, fmt, rnd, esc` …). `game.html:87-91` laadt ze **na elkaar met
  await** (72 bestanden, `onerror=res` slikt fouten), daarna 26 css-bestanden.
- Politiecontrole-wrapper (actions.js:96-99) pakt alleen de `act`-methodes die bestaan op het moment dat actions.js laadt.
  Alles wat later via `Object.assign(act,…)` komt (werk, dealen, families, famwar, autos, …) heeft geen controles.

### Wat het traag of foutgevoelig maakt (concreet)
1. Elke seconde: hele stand serialiseren, nav + menu + topbalk + zijbalk + pagina als string bouwen, en meten (fitText).
2. 72 scripts sequentieel laden; 2,3 MB js zonder bundel.
3. Geen scheiding data/logica/weergave: rekenregels zitten in templates (bv. kansuitleg in misdaden.js:107-115).
4. Alle tijd komt van `Date.now()` van het toestel: klok vooruitzetten slaat elke wachttijd, cel en uitbetaling over.
5. Tientallen `typeof x==='function'`-checks omdat de laadvolgorde niet vaststaat.

---

## 7. Fouten en risico's

### Echte bugs
1. **Code `vip` maakt je VIP**: nieuwe accounts hebben `tier` NULL (server.js:59); `/api/me` geeft dan 1 als `vip` is ingewisseld
   (server.js:95). De code staat in data.js:416.
2. **Borg niet omgezet naar 20 rangen**: `bailRate=2×1,55^rangindex` (state.js:248). Als Peetvader ±€8.300 per seconde
   (±€5 mln voor 10 min); bedoeld ±€150k. Zelfde patroon in bank.js:17, jailjobs.js:15, witwas.js:45.
3. **Gezondheid offline**: herstel is een kans op +1 per tick (main.js:17); na uren offline krijg je +1.
4. **Promotie verlaagt buit** (−9%: levelbonus valt van +12% naar 0, rang geeft +3%), terwijl de hero-tekst "+6% per rang" zegt
   (misdaden.js:183).
5. **Rondleiding klopt niet**: hitte brengt geen politie (tour.js:10); alleen `S.wanted` doet dat.
6. **Families**: stap "Missies elke speldag" (families.js:130) terwijl missies per kalenderdag wisselen (families.js:17).
7. **Politiecontroles alleen bij een deel van de acties** (zie §6).
8. **Lidmaatschapstabel** belooft max 95% en ×1,4 (lid-data.js:33); code geeft tot 99% en het ×1,4 telt maar voor een deel.
9. **"Beste klus" verschilt per plek**: dashboard (dashboard.js:59) en zijbalk (ui.js:220) sorteren zonder lootMult/crLootK,
   misdaden.js:5 met. Drie verschillende aanraders.
10. `pushState` beacon zonder keepalive bij >60 KB: de laatste seconden kunnen bij sluiten verloren gaan (state.js:57).
11. Familiestand is per speler anders: `fwSeries` telt jouw eigen slagen alleen voor jouw versie van de stad op (famwar.js:24-26).
    Twee leden van dezelfde familie zien een andere stand.

### Randgevallen en vastlopers
- Speldag op lokale klok: spelers in andere tijdzones of met verkeerde klok krijgen uitbetalingen op andere momenten.
- `S.wanted===true` (ontsnapt) heeft geen timer; alleen opgepakt worden of onderduiken tot 0 hitte haalt het weg.
- Feud bij geen reactie binnen 30 min = uit de familie en 5 dagen ban (feud.js:54-62), ook als je de app gewoon dicht had.
- Energie is na 20 min vol (bij 100 max): wie niet terugkomt, verliest opbrengst. Dat is de echte "wachttijd" van het spel.
- NPC-rivalen groeien eindeloos (main.js:23: tot ±37 XP/min voor de sterkste). Na ±1 week staan ze boven Peetvader en blijven
  ze stijgen; elk toestel heeft eigen willekeurige NPC's. De ranglijst mengt die met echte spelers (ui.js:265, ranglijst.js:6).

### Dode of dubbele code
- `act.coin`, `act.roul` ("oude roulettesnelknop"), `act.win`, `act.sell`, `act.sellAll`: nergens meer aangeroepen
  (actions.js:59-68). `act.bj*` alleen nog vanuit een oud blackjackscherm in casino.js:61.
- `news()` vult `S.news` elke ±20 s en wordt opgeslagen, maar `renderTicker` is leeg (main.js:5-11).
- `czTimeReset`, `czTimeSus`, `czShown` (state.js:129-141) zijn leeg of doorgeefluik. `chanceRaw`, `MAST`/`mastLoot` zijn
  terugval als crimegames.js ontbreekt. `CR_LOCK`/`lockChance`/`S.pendingLock` zijn in het klikspel ongebruikt
  (main.js:43 leest pendingLock, niemand zet hem).
- Dubbel: `casSesFlush()` twee keer (main.js:40 en 44); dubbele commentaarblokken (state.js:251-255); `esc` in ui.js en lid-data.js.
- `HOMES` naast `HOUSES` (data.js:423-449): twee lijsten met deels dezelfde woningen.

### Valsspeelgevoeligheid
- De hele spelstand en alle regels zitten in de browser; de server slaat op wat de client stuurt. `S.cash=1e9` in de console
  werkt; `checkJump` meldt het alleen aan beheerders boven drempels (server.js:163-176).
- `window.__TIER__=2` geeft alle HR-voordelen; de Pixelstad-poort is ook alleen client-side.
- Toestelklok vooruit: cooldowns, cel, buffs, zaken (12 u per sprong, herhaalbaar).
- Rangcodes worden gecontroleerd tegen XP die de client zelf opstuurt.
- De minigame is optioneel ("Overslaan" met dezelfde kans), dus een autoclicker kan het hele klikspel spelen;
  `/api/flag` meet alleen klikritme (main.js:31-37).

---

## 8. Teksten

### Toon
Overwegend kort, concreet en Nederlands van toon; veel Amsterdamse plekken. Bijna geen gedachtestreepjes in spelerstekst
(één `—` als lege waarde, ui.js:297). Lore (lore.js) leest goed en menselijk. Zwakke punten:

1. **Drieslagen met bijvoeglijke naamwoorden** (precies wat de brief verbiedt):
   - "Snel, brutaal en loyaal tot op het bot." (Nieuwe Garde, data.js:117)
   - "Gedisciplineerd, hard en onverwoestbaar." (Volkov, data.js:123)
   - "Klein, snel en makkelijk weg te gooien." (Vlindermes, data.js:271)
   - "Strak, licht en met een rail voor alles." (M4, data.js:575)
   - "Klein, duur en makkelijk mee te nemen." (Diamanthandel, data.js:551)
   - "Te zwaar, te luid en precies daarom gekocht." (Desert Eagle, data.js:571)
2. **Rijtjes van drie zelfstandige naamwoorden** als vaste formule: "Rook, muziek en een achterkamer zonder camera's",
   "Fades, baardolie en de roddels uit de hele wijk", "Kleermakers, advocaten en twee rechters", "Je eigen netwerk, je eigen lab
   en kilo's door de stad", "Zee, stilte en een kamer met uitzicht". Elk los prima, samen voelt het als een sjabloon.
3. **Rekenjargon in de interface**: de kansuitleg op elke kaart ("Professionaliteit 30% (Beginner) = 0,40 × vakmanschap … +
   0,15 × rang", misdaden.js:110-114), "spel 50% × 67%", "%-punt" (data.js:324), en de lange uitleg in misdaden.js:192.
4. **Stijf of reclameachtig**: "Sneller vooruit, iets meer ruimte." / "Alles van VIP, en flink meer." (lid-data.js:19,22);
   "als bedankje" (2×); "Het klikspel is en blijft gratis." Profieltekst VIP is één lange opsomming met puntjes (profiel.js:14).
5. **Engelse woorden waar Nederlands kan**: rang "Rookie", "cashback", "side bets", "RTP", "skins", "High roller-tafel",
   "Fades", "Mines", "VIP-ruimte".
6. **Feitelijke tekstfouten**: "+6% per rang" (misdaden.js:183), hitte en politie (tour.js:10), missies "elke speldag"
   (families.js:130), "hooguit 95%" (lid-data.js:33), borgcomment "Peetvader 10 minuten zo'n €150.000" (state.js:247).
7. Familiecomment "Vijf Families" (Gambrino) terwijl er twaalf zijn (data.js:129).

---

## 9. Aanbevelingen voor de herbouw

### Houden
- De opzet van 72 klussen met plek, korte beschrijving en eigen spelsoort; de Nederlandse plekken en de lore.
- Gevolg per soort misdaad (aangifte, partij kwijt, FIOD, cel): dat maakt soorten echt verschillend.
- Professionaliteit (vakmanschap + ervaring + training + rang) als groeimodel, maar eenvoudiger tonen.
- Dealen met buurten, afspraken en tips; klusjes als wit, risicoloos alternatief.
- Huurmoorden met methodes en wraak; familie met gesprek, missies en een duel om de leiding.
- Wit/zwart geld als centrale spanning.

### Schrappen
- Dode acties (`act.coin/roul/win/sell/sellAll`, oud blackjack), `news()`/`S.news`, `pendingLock`, `CR_LOCK`, lege cz-functies,
  `HOMES` dubbel met `HOUSES`, de 12-rangenlaag (`RK`, `RKP`, `rkRemap`, `RK_OLD_*`) na een database-reset.
- Openbare geldcodes van miljoenen (`jackpot`, `trainwreck`) en VIP via code `vip`.
- NPC-rivalen in de echte ranglijst (of als aparte, begrensde laag).
- Elke-seconde-hertekenen van hele pagina's en het menu.

### Veranderen
1. **Economie opnieuw rekenen** in één tabel per fase: zaken met terugverdientijd van dagen tot weken, putten die meeschalen
   (borg, kliniek, omkopen, onderhoud van zaken), geen formules exponentieel in rangindex. Grote familieklus aftoppen.
2. **Rangbuit**: geen buitverlies bij promotie (levelbonus niet resetten, of rangbonus groter dan 5 levels).
3. **Kans**: basiskans per klus weer laten tellen; beginners niet ±30% op alles. Eén "beste klus"-functie voor alle plekken.
4. **Energie/wachttijden**: hogere startmax of langzamere regen met grotere tank, zodat de tank niet na 20 min vol is;
   waitK-voordelen als menukaart (gratis/VIP/HR) in één tabel die de code ook gebruikt (geen dubbele bron zoals lid-data.js).
5. **Server-autoriteit** voor geld, XP, tier, codes en tijd (server-klok), minstens voor klussen, codes en lidmaatschap.
   Tier alleen van de server, nooit uit `S.redeemed`.
6. **Renderen**: per onderdeel bijwerken (aftellers via textContent), geen `fitText` per seconde, `requestAnimationFrame`
   alleen in minigames, één klok-interval. Invoer met `pointerdown` op stabiele elementen (event delegation, geen inline onclick).
7. **Opslaan**: alleen bij wijziging, gebundeld; versienummer voor migraties; stand opsplitsen (profiel, geld, cooldowns, log).
8. **Bundelen** van de scripts (mag volgens de brief), modules in plaats van globals; geen `typeof`-checks.
9. **Speldag** op serverklok in één tijdzone (Europe/Amsterdam); familiemissies en oorlog op dezelfde klok.
10. **Teksten** herschrijven zonder drieslagen, kansuitleg in gewone taal ("±60% kans, beter met training"), Nederlandse woorden
    voor Rookie/cashback/side bets, en alle feitelijke fouten uit §8.6 rechtzetten.
11. **Minigames** met het eigen karakter (huurmoordspellen tekenen nu anonieme figuren, hits.js:245-290); "Overslaan" een
    kleine straf geven (bv. lagere kans of geen vakmanschap), zodat spelen loont.
12. **Familiestad** gedeeld maken (server), anders is "plek in de stad" per speler anders.
