# Bespreking 01: spel en economie

Voorzitter van de bespreekronde voor het vakgebied spel en economie. Gelezen: `BRIEF.md`, `00-koers.md`,
`LEESMIJ-ontwerpers.md`, het concept `01-spel-economie.md` (v1), alle tien adviezen in `specialisten/01-spel/`, en voor de
raakvlakken `05-stad-wereld.md`, `06-karakter-kleding.md`, `08-website-teksten.md`, `03-ui-ux.md` (§4.9 en bezwaar),
`specialisten/03-ui/09-instap-lege-toestanden.md` en `specialisten/02-techniek/05-valsspelen.md`.

Negen van de tien adviezen zijn geschreven voordat het concept er stond. Ik heb elk advies daarom opnieuw tegen het concept
gelegd: wat het concept al doet, wat het advies beter doet, en waar ze botsen. Per onderwerp staat hieronder eerst wat het
concept zegt, dan wat elke specialist vindt, en dan mijn voorstel voor het besluit met de reden. De besluiten zijn verwerkt
in `01-spel-economie.md` versie 2.

**Rekenwerk.** Alle formules zijn op de 20 rangen nagerekend met een klein script in de scratchmap
(`/tmp/claude-0/-home-claude/d46faa7c-a7d0-52d2-adad-6f3dcc84633d/scratchpad/econ/model.js`, plus `tabel-v2.js` dat de
misdaadtabel van v2 maakt). Het script simuleert per minuut een speler met vaste sessietijden (regelmatig: 8, 12, 16, 20 en
23 uur; af en toe: 8 en 20 uur; fanatiek: om de twee uur), met tankgroei, opkikkers, Uitgerust en beginnersdag. De uitkomsten
staan in hoofdstuk 18. Het script gaat als `scripts/sim/economie.js` de repo in (bouwstap 11 van het ontwerp).

---

## 0. De besluiten in het kort

| # | Onderwerp | Voorstel | Bron |
|---|---|---|---|
| 1 | Rekeneenheid | `W(r) = 10 × 1,3^r` blijft het enige anker. Afgeleid: uurinkomen `U(r) = 60 × W(r)`, daginkomen `I(r) = 1.000 × W(r)`. Het uurloon `2.500 × 1,4^r` vervalt. | concept, 10 |
| 2 | Dagwissel | 05:00 Amsterdam voor alles, ook dagklussen in de stad. Geen speldag van 4 uur. | concept, 06 |
| 3 | Energie | Leden vullen sneller (×1,25 / ×1,5) én hebben een grotere tank; de basistank is voor iedereen 3 uur aanvulling (180 / 225 / 270). Rusten vult de tank nooit; opkikkers samen hooguit 180 per dag. Uitgerust: overloop tot 1 tank geeft +50% klus-XP, geen geld. | 02, 01, 06, concept |
| 4 | Klusenergie | 5 tot 24 per klus (was 3 tot 43): een volle tank is 9 tot 36 klussen, een sessie aan de top ±15 klussen. | 02 |
| 5 | Tempo | Peetvader op dag 85 / 70 / 59 (12 / 10 / 8,5 weken), af en toe spelen ±1,6× zo lang. Nieuwe XP-drempels. | 01, concept |
| 6 | Klussen | 60 klussen in klikspel en stad, plus 12 Kroonklussen alleen voor High roller in de stad. | concept, 05 |
| 7 | Kans | Optelformule van het concept blijft, met minigame ±15 punten. Erbij: pakkans hangt aan de score, pechbuffer, beginnersvloer, buitbonus per level boven de klus in plaats van per trede. | concept, 03, 09 |
| 8 | Stad | Stadsfactor 1,2 (niet 1,4), prestatie ×1,1 / 1,0 / 0,85, geen lidbonus op buit. | 07, 05 |
| 9 | Bank en markt | Rendementsladder: veilig levert minder dan risico, alles onder zaken; leenrente boven alles. Plafonds gelijk voor iedereen. Marktmodel van 05, nieuws nooit zeker vooraf. | 05, 04, 07 |
| 10 | Zaken | Prijs gehalveerd (`2 × I`), terugverdientijd 8 tot 16 dagen, max 9 zaken voor iedereen. | 04, 10 |
| 11 | Witwassen | Elke route kost minstens 12%. | 10 |
| 12 | Retentie | 3 dagdoelen voor iedereen (stapelen 2 dagen), reeks met 2 vrije dagen voor iedereen, contracten 3 uit 5 die doorschuiven, aangekondigde gebeurtenissen, seizoen van 8 weken zonder betaald spoor. | 06 |
| 13 | Families | 12 vaste families met een gedeelde stand op de server en één Baas per familie; beloningen in `W`. | 08 |
| 14 | Eerste dag | Eén scherm "Wie ben jij?" met voorbeelden en een knop naar de volledige maker; achtergrond na de eerste vlucht; Mo's opdrachten in plaats van de rondleiding. | 03-ui/09, 09, 06 |
| 15 | Prijzen | VIP €5,99, High roller €7,99 per maand; jaar = 10 maanden; losse maand zonder verlenging. Blijft een vraag voor de eigenaar. | 07 |
| 16 | Servergezag | Klus met ticket op de server (start en einde), alleen de score `s` komt van de browser. Bezwaar tegen de koers blijft staan. | concept, 02-tech/05, 10 |

---

## 1. Toets per advies

| Advies | Wat het concept al goed doet | Wat het advies beter doet en overgenomen wordt | Wat niet wordt overgenomen, en waarom |
|---|---|---|---|
| 01 progressie | 20 rangen × 5 levels, geen buitdip na promotie, tempo per lid via energie, geen kans voor leden | ontwerp tijd eerst en reken drempels terug; daggrens op XP zonder energie; geen XP voor kopen; sterren na Peetvader | doeltijd 10/8/6,5 weken (zie §4); seizoen van 4 weken (§12); regen 600/750/900 per dag met tank vol in 4 uur |
| 02 energie en timers | tank van uren, timers op servertijd, ziekenhuis, cel per soort en rang, borg die meeschaalt | rusten vult nooit de tank; Uitgerust; dagplafond opkikkers; ±15 klussen per tank; lege tank is geen muur | regen evenredig aan de hele tank inclusief groei (maakt energie per dag afhankelijk van training en woning, §3); trainingsplekken 3/3/4 |
| 03 misdaad en risico | basiskans per klus telt weer, minigame stuurt kans en buit, lid geen kans | pakkans hangt aan de score; pechbuffer; uitrusting per soort | logistische formule met zwaarte 1-5 en vier uitkomsten (§6); basisbuit `90 × 1,54^r` |
| 04 economie | putten in `W`, plafonds aan de rang, vermogensbelasting, grootboek | kortere terugverdientijd van zaken; meten in een dagrapport | uurloon `2.500 × 1,4^r` als anker (§1); heffing 1,5-3% per dag; deposito tot 6,7% per dag |
| 05 beleggen en markt | één servermarkt, geen seed, memecoin met verborgen lot, lenen | rendementsladder; leenrente boven elk rendement; marktmodel met onrust en sprongen; tik per minuut; vastgoed per stadsdeel; geen zeker nieuws vooraf | drift van 0,7-0,8% per dag op losse aandelen; plafond `25.000 × 1,6^r` |
| 06 retentie | dagdoelen, reeks met pauzes, contracten, gebeurtenissen, mijlpalen, 05:00 | stapelen van doelen; reeks halveert in plaats van breekt; contracten schuiven door; aangekondigde kalender; beloningen ≤ 15% van het daginkomen; geen casinodoelen | Uitgerust tot 2 tanks (1 tank is genoeg); 30 doelen als vaste pool zonder ijking in `I` |
| 07 lidmaatschap | geen kans en buit voor leden, menukaart, €2 verschil | prijzen €5,99 / €7,99 en jaar = 10×; inkomensplafonds gelijk; proefweekend; losse maand; geen buitbonus in de stad | energie gelijk voor iedereen met alleen een grotere tank (§3); boostkaart met +15% buit |
| 08 families en sociaal | families op de server, wijkenstrijd, geen NPC's in de ranglijst | 12 families met stoelen en computerbaas; stand per 48 uur door de server; beloning op deelname; NPC-paneel met plafond; wraak zonder ban | aparte lijst huurmoordenaars (vijf lijsten is genoeg) |
| 09 eerste uur | beginnersdag, rang 2 binnen 60 minuten | Mo's opdrachten, geen rondleiding; eerste 10 klussen zacht; achtergrond na de eerste vlucht; eerste rang vóór de eerste lege tank | vloer van 80% tot klus 45 (de gewone formule geeft op rang 0 al 75-83%) |
| 10 balans en misbruik | servergezag, grootboek, codes weg, simulatie | invarianten I1-I7 als tests; witwassen ≥ 12%; balans-sim met gulzige bot als poort; route 34 (kleding wisselen per actie) | witwassen via casino "50% van de winst blijft zwart" (te ingewikkeld; heffing 12% doet hetzelfde) |

---

## 2. De rekeneenheid

| | Wat er staat |
|---|---|
| **Concept** | `W(r) = 10 × 1,3^r`: verwachte zwarte buit per energiepunt van de beste klus op rang r. Daginkomen `I(r) = 750 × W(r)`. Elke put en elk plafond is een veelvoud van `W` of `I`. |
| **04 economie** | Uurloon `I(r) = 2.500 × 1,4^r` per actief uur, als enig anker in een tabel `ECO`. Afgeleid: zakenplafond `C = 6 × I`, vrijstelling `F = 20 × C`. |
| **06 retentie** | Beloningen in een referentie-inkomen per uur (`RIU`) dat de economie levert. |
| **10 misbruik** | Eén vaste tabel `U` per rang, nooit afgeleid van wat de speler echt verdiende. Groei per rang hooguit ×1,6. |
| **Casino** (`casino-sim/params.js`) | Rekent al in `U` = referentie-uurinkomen van de rang. |

**Botsing.** Twee ankers met verschillende eenheid (per energiepunt tegenover per actief uur) en verschillende groei (×1,3
tegenover ×1,4 per rang). Over 19 rangen is dat ×146 tegenover ×597.

- *Sterkste argument voor 04*: een uurloon is wat spelers voelen ("tien minuten klussen"), en ×1,4 geeft elke promotie meer
  gewicht.
- *Sterkste argument voor het concept*: energie is de echte rem, dus buit per energiepunt is het enige getal dat in elke
  klus, elke stadsklus en elk tempo hetzelfde blijft. Een uur is geen vaste maat: een speler met een volle tank verdient in
  een uur veel, zonder energie niets. Bovendien is 04's getal geijkt op het huidige spel (Peetvader ±€1,5 mln per uur, uit
  inventaris 01), dat juist exponentieel is ontspoord.

Het script laat zien dat de twee aan de top bijna gelijk uitkomen (`1.000 × W(19)` = €1,46 mln per dag, 04 €1,49 mln per uur),
maar bij de start 4 keer uit elkaar liggen (€600 per uur tegen €2.500). Het verschil zit dus in de eenheid en de groei.

**Voorstel.** `W(r)` blijft het enige anker. Twee afgeleide getallen met een vaste naam, zodat niemand een eigen anker maakt:
`U(r) = 60 × W(r)` (wat één uur aanvulling van een gratis speler oplevert; dit is de `U` van het casino en de `RIU` van 06) en
`I(r) = 1.000 × W(r)` (daginkomen van een regelmatige gratis speler, afgerond; zie §3 voor de 1.000). Groei ×1,3 per rang
blijft: 10's grens ×1,6 wordt ruim gehaald en het eindspel blijft overzichtelijk. 04's `C` en `F` gaan op in veelvouden van
`I`. Test: geen formule in `kern/regels.js` gebruikt `x^rang` behalve `W` en `X`.

## 3. Energie

| | Wat er staat |
|---|---|
| **Concept** | +1 per 60 / 50 / 40 s, basistank 150 / 200 / 250, vol na 2,5 tot 2,8 uur. Tank groeit met rang, Conditie en woning. Bijkopen: koffie, broodje, sauna voor 0,5 × W per punt, samen 180 per dag; weekendje weg 1× per week. Beginnersdag 3×. In de cel halve snelheid. |
| **01 progressie** | 600 / 750 / 900 per dag, tank vol in 4 uur; spaarreserve 50% / 50% / 75% van de overloop. Lid versnelt via energie, niet via kans. |
| **02 energie** | Tank in 3 uur vol voor iedereen, aanvulling evenredig met de hele tank (dus ook met groei), lid max ×1,25 / ×1,5. Uitgerust: overloop tot 1 tank, +50% XP. Opkikkers samen hooguit 1× max per dag. Rusten vult nooit meer de tank (nu elke 2,5 tot 5 minuten vol: de grootste fout van het huidige spel). ±15 klussen per tank. |
| **06 retentie** | Uitgerust tot 2 × max, +50% XP, geen geld. |
| **07 lidmaatschap** | Aanvulling gelijk voor iedereen, tank ×1 / ×1,5 / ×2 en langer offline inhalen. De daggrens is gelijk; leden halen hem met minder gedoe. |
| **09 eerste uur** | Eerste rang vóór de eerste lege tank. |

**Botsing 1: sneller vullen voor leden (concept, 01, 02) of alleen een grotere tank (07).**
- *Sterkste argument 07*: met een gelijke daggrens loopt een betaler nooit per dag verder uit; de ranglijst en de economie
  hoeven maar één keer afgesteld; niemand kan "pay to win" roepen.
- *Sterkste argument concept en 01*: de eigenaar vraagt letterlijk "VIP heeft betere wachttijden" en "High roller alles van
  VIP en meer". De energiebalk is de wachttijd die er echt toe doet: 01 rekende dat wachttijd per klus vrijwel nooit bindt.
  Met alleen een grotere tank is een regelmatige VIP niet sneller dan een regelmatige gratis speler, en dan verkoopt de
  menukaart alleen gemak. Torn, het genre-voorbeeld, geeft donateurs +50% tempo.

**Voorstel:** leden vullen sneller (×1,25 en ×1,5, gelijk aan de wachttijdfactoren 0,8 en 0,65 afgerond) en de basistank is
voor iedereen 3 uur aanvulling: 180 / 225 / 270. Zo hoeft niemand vaker te kijken dan een ander, en is het voordeel van een lid
een vast getal dat op de menukaart past ("25% / 50% meer energie per dag"). Wat 07 terecht bewaakt, regelen we elders: kans,
buit per energiepunt en inkomensplafonds blijven gelijk (§9, §15).

**Botsing 2: groeit de aanvulling mee met de tank (02) of alleen de tank (concept)?** Als de aanvulling meegroeit, levert
Conditie en een betere woning meer energie per dag op (tot +70% aan de top). Dat is een tweede, verborgen tempoknop die per
speler verschilt en die de economie niet kan ijken. **Voorstel:** aanvulling vast per lidmaatschap; groei (rang +1 per rang,
Conditie +2 per level, woning tot +60) maakt alleen de tank groter, zodat je langer weg kunt zonder te verliezen.

**Rusten en opkikkers.** Iedereen is het eens dat rusten de tank nooit meer vult. **Voorstel:** opkikkers van het concept
blijven (koffie +15, broodje +30, sauna +60, betaald met zwart, 0,5 × W per punt), samen hooguit 180 per dag voor iedereen
gelijk; thuis uitrusten is gratis (+5 tot +20% van de tank naar woning, eens per 3 uur) en telt mee in die 180; weekendje weg
(tank vol, eens per 7 dagen) erbuiten. Geen energie te koop voor echt geld (02, koers 3.5).

**Uitgerust.** Concept heeft het niet; 01, 02 en 06 willen het. **Voorstel:** overnemen met 02's maat: overloop gaat in een pot
tot 1 volle tank; energie die je uitgeeft terwijl de pot vol is, geeft +50% klus-XP (geen geld). Een pot van 2 tanks (06) is
niet nodig: met een tank van 3 uur en een pot van 1 tank verlies je pas na 6 uur iets, en 's nachts is de pot altijd vol. Effect
in het script: Peetvader 7 dagen eerder (dag 85 in plaats van 92), af en toe spelen verliest minder.

**Klusenergie.** Concept: 3 tot 43 per klus, dus aan de top 7 klussen per tank en ±27 per dag. 02 wil ±15 per tank. **Voorstel:**
`en = afronden((5 + 0,8 × r) × soortfactor)` (straat 0,9, kraak en fraude 1,0, geweld en smokkel 1,1, invloed 1,2): 5 tot 24.
Een tank is dan 9 tot 36 klussen, een sessie aan de top ±15 klussen en ±10 minuten. Inkomen per dag verandert niet (buit per
energiepunt blijft `W`); alleen de buit per klus wordt kleiner en er zijn meer momenten om goed te spelen.

**Energie per dag.** Regelmatige gratis speler: 900 met de basistank, tot ±1.200 met een volle tankgroei, plus opkikkers. Daarom
`I(r) = 1.000 × W(r)` als ronde referentie. VIP 1.125 tot 1.500, HR 1.350 tot 1.800.

## 4. Speeltempo, XP en eindspel

| | Wat er staat |
|---|---|
| **Concept** | Peetvader dag 90 / 75 / 62 voor iemand die 4-6 keer per dag zijn tank leegspeelt; eindspel met 5 levels tot dag ±120 en vakmanschap. |
| **01 progressie** | 10 / 8 / 6,5 weken (70 / 56 / 45 dagen); fanatiek hooguit 20% sneller; daggrens op XP zonder energie; geen XP voor kopen; sterren elke 150.000 XP; seizoenen van 4 weken; geen reset. |
| **10 misbruik** | Invariant I7: HR 1,4-1,8× sneller, VIP 1,2-1,4×. |

**Bevinding uit het script.** Het concept haalt zijn eigen 90 dagen niet. Met tankgroei, opkikkers en de ±25% XP uit andere
bronnen die het zelf noemt, komt het concept in hetzelfde sessiemodel op **dag 59 / 50 / 41**. De 750 energie per dag in het
concept telt de tankgroei niet mee: met een tank van 5 uur vangt een speler die om de 4 uur kijkt elk uur.

**Botsing: 90 dagen (concept) of 70 dagen (01).**
- *Sterkste argument 01*: wie na twee maanden nog geen top heeft, haakt af in het middenstuk; de top moet haalbaar voelen.
- *Sterkste argument concept*: er zijn 60 klussen en 3 per rang; hoe sneller de top, hoe eerder de inhoud op is. Het eindspel
  (sterren, seizoenen, families) is dun bij de lancering.

**Voorstel:** daartussen, met nieuwe drempels die het script terugrekent uit doeldagen: **Peetvader op dag 85 (gratis), 70
(VIP), 59 (HR)**, dus 12, 10 en 8,5 weken. Verhouding 1,21× en 1,44×: binnen I7. Af en toe spelen (2 keer per dag) dag 134,
fanatiek (om de 2 uur) dag 83: kijken loont nauwelijks meer, precies wat 01 vraagt. Rang 1 na 20 minuten, rang 2 binnen een
uur, rang 3 op de eerste avond. Drempels en dagen staan in §18.2.

**Overgenomen van 01:** XP zonder energie (training, dagdoelen, contracten, familie, ontsnappen) telt volledig tot
`0,4 × 1.000 × X(r)` per dag, daarboven voor 25%; nooit XP voor kopen. **Eindspel:** levels 1-5 van Peetvader tot 790.000 XP
(±dag 110), daarna een **ster** per 60.000 XP (±7 dagen gratis), sterren 1-10 elk +0,5% buit (binnen het buitplafond ×2,0),
daarna alleen cosmetica en de ranglijst "Peetvaders". Geen reset bij de lancering; een "Erfenis" pas na 3 maanden data.

## 5. Aantal klussen: 60 of 72

| | Wat er staat |
|---|---|
| **Concept** | 60 klussen, 3 per rang, in 6 soorten; 22 weg (dubbel, slachtoffer zonder klus, of opgegaan in een systeem), 8 erbij. Elke klus blijft ±4 rangen de moeite. |
| **05 stad** | Alle 72 huidige klussen, elk met een eigen vorm en plek in de stad (tabel 3.3), plus 12 Kroonklussen voor HR en 9 liquidaties. |
| **06 retentie, 07 lidmaatschap** | Noemen "alle 72" (strafblad 72 vakjes, menukaart). |

- *Sterkste argument 72*: de stad heeft elke klus al een plek en vorm gegeven; meer klussen is meer afwisseling.
- *Sterkste argument 60*: elke klus in de stad is een missie met eigen plek, vorm en test op twee telefoons (05 begroot 40
  eenheden voor de missiemotor en 15 voor testen). 12 klussen minder is 17% minder bouw- en testwerk. Drie per rang maakt de
  keuze per rang duidelijk, en de 22 die weg gaan zijn dubbel (flessen en bedelen, scooter en fiets, garagebox en kraak) of
  passen niet (deurbel is een slachtoffer, witwas is een systeem).

**Voorstel:** 60 klussen voor klikspel en stad, één lijst. In de stad komen daar de 12 Kroonklussen van High roller bij: een HR
ziet er in de stad dus 72, een VIP 60. Dat is meteen het "meer missies" uit de BRIEF. Plekken uit 05 die vrijkomen (stroom,
stadion, kasteel, scheepswerf, goudreserve, wereldbank, fruitautomaat) zijn kandidaten voor Kroonklussen en dagklussen.
De koppellijst concept-id → stadsplek staat in v2 §6.4; vijf nieuwe klussen hebben nog een plek nodig van 05 (tikkie,
plofkraak, douanier, sigaretten, zuidamerika). Dit raakt het bouwplan van 05, daarom ook op de lijst voor de groepseigenaar.

## 6. Kansformule en minigame

| | Wat er staat |
|---|---|
| **Concept** | Optelsom: `kansVoor = basis + rangvoorsprong (max 16) + 2 × sterren + training + uitrusting + kleding + familie − hitte/5 − ziek`, 5..90. Minigame `+30 × (s − 0,5)` (±15 punten), buit `× (0,85 + 0,4 s)`. Overslaan −6 en ×0,80. Buitbonus +0,5% per trede. |
| **03 risico** | Logistische S-curve van een voorsprong Δ, zwaarte 1-5 per klus, `SPEL(s) = 24 s − 10`, plafond `80 + 17 s`, vier uitkomsten (gelukt, half gelukt met 40% buit, mislukt weggekomen, betrapt), pechbuffer +6 na 2 keer mis, uitrusting relatief aan de klus. |
| **09 eerste uur** | Vloer 80% tot klus 5 (95% bij de eerste), daarna −2 per klus tot klus 45; tot klus 10 geen boete of cel. |
| **10 misbruik** | Overslaan zonder vakmanschap en bonus; minigame-meester moet 15-25% meer halen dan gemiddeld. |
| **02-tech/05** | Alleen `s` komt nog van de browser; perfect tegen gemiddeld is ±1,32×, meer kan een valsspeler niet winnen. |

**Botsing: optelformule of S-curve.**
- *Sterkste argument 03*: een S-curve laat elke bonus overal ongeveer even zwaar tellen, zonder harde plafonds, en de
  tussenuitkomst "half gelukt" maakt pech draaglijk (Meier, Solomon).
- *Sterkste argument concept*: spelers, bouwers en de eindredactie moeten de kans kunnen uitleggen ("74%, met een goed spel tot
  89%"); de test kan elke rij van de tabel exact narekenen; de plafonds per bron (06 levert kleding met eigen plafond) passen
  precies in een optelsom. De keuze tussen veilig en riskant zit al in de basiskans (52 tot 80) en de soort.

Het script bevestigt dat de optelformule doet wat 03 en 10 vragen: perfect spelen levert 1,24× tot 1,30× gemiddeld spelen (fraude
en invloed 1,38×, smokkel tot 1,58× door de vaste inleg), overslaan 0,57× tot 0,65× (smokkel 0,21× tot 0,32×). **Voorstel:**
de optelformule blijft. Uit 03 nemen we wat goedkoop is en echt helpt:
1. **Pakkans hangt aan de score**: kans op opgepakt na mislukken = soortkans × (1,3 − 0,6 × s); overslaan telt als s = 0,3.
   Goed spelen helpt dus ook bij pech (03's "half gelukt" zonder vierde uitkomst).
2. **Pechbuffer**: +6 kans na 2 mislukte klussen op rij, zichtbaar als chip, weg na een geslaagde.
3. **Uitrusting per soort** (staat al in het concept: 0 tot +8 per soort).

Niet overgenomen: zwaarte 1-5 en de vierde uitkomst (meer regels, zelfde effect), `90 × 1,54^r` als basisbuit (tweede anker).
Van 09 nemen we de **zachte eerste klussen**: eerste 5 klussen minstens 90%, tot klus 10 geen boete en geen cel (mislukken =
vluchtspel of weggestuurd). Een vloer tot klus 45 is niet nodig: de formule geeft op rang 0 al 75 tot 83% bij gemiddeld spel.

**Buitbonus per trede.** In het concept groeit de bonus tot +49,5% voor elke klus. Daardoor ligt de echte opbrengst per energie
aan de top 1,5 × W(r): `W` klopt dan niet meer als eenheid. **Voorstel:** +2% per level boven de rang van de klus (max +40%,
dus 4 rangen). Op je eigen klus +0 tot +8%, een oude klus blijft 4 rangen bruikbaar, en promotie verlaagt de buit nooit (de
nieuwe klus is 1,3× de oude en de oude krijgt er +10% bij).

**Kleding.** Concept: kans +6, buit +10%. 06 rekende met de hele catalogus: kans +4, buit +12%. **Voorstel:** 06's plafonds.

## 7. De stadsfactor

| | Wat er staat |
|---|---|
| **05 stad** | Stadsbuit = klikspelbuit × **1,4** × prestatie (schoon 1,15, gezien 1,0, met sterren 0,85), omdat een stadsklus 2-6 minuten duurt tegen 30 seconden. Daarnaast lidbonus +5% / +10% op buit in de stad. Getal ter goedkeuring. |
| **07 lidmaatschap** | Stad per uur hooguit 1,2 × het klikspel; lidbonus +5% / +10% in de stad mag. |
| **Concept** | Geen lidbonus op buit, ook niet in de stad ("graag laten vallen"). |

Rekensom (script, §18.4). Energie is de daggrens en een stadsklus kost evenveel energie als in het klikspel. De factor werkt dus
op het inkomen per dag, niet per uur. Met 1,4 en schoon spelen levert een stadsklus per energiepunt 1,48× het klikspel. Een HR
die zijn energie in de stad uitgeeft, verdient dan per dag ±1,9× een gratis speler (×1,5 energie × 1,28), met lidbonus
±2,1×. Dat is een betaalde daggrens via de achterdeur.

- *Sterkste argument 05*: zonder beloning speelt niemand een klus van 4 minuten als hij er een van 30 seconden kan doen.
- *Sterkste argument tegen*: tijd is in een energiespel geen kostenpost voor de economie; de stad is al aantrekkelijker door
  verhaal, plekken, voertuigen en dagklussen, en die zijn alleen voor leden.

**Voorstel:** stadsfactor **1,2** met prestatie 1,1 / 1,0 / 0,85: schoon 1,21×, gezien 1,10×, met sterren 0,94× het klikspel
per energiepunt. Regel voor 05: verwachte stadsbuit per energiepunt bij gemiddeld spel ≤ 1,25 × klikspel (test in de
balans-sim). Geen lidbonus op buit; de straatnaam-XP van 05 (alleen stad, geen geld) mag blijven. XP per energie in de stad
gelijk aan het klikspel. Na de speltest bijstellen; daarom staat het ook bij de groepseigenaar.

## 8. Straf: cel, borg, ziekenhuis en hitte

| Specialist | Zegt | Oordeel tegen het concept |
|---|---|---|
| 02 | Cel 3-60 min naar soort en rang, recidive +10% per arrestatie, kortingen samen max −40%, borg meeschalend, ziekenhuis bij 0 gezondheid, cel zonder energiebron, bendegevecht 4 uur zonder ban | Concept heeft cel `(2 + 1,6 r) × soort` (2-46 min), borg `minuten × W`, ziekenhuis 20 min, cel half tempo energie (geen bron). Goed. **Over:** recidive (+10% per arrestatie in 24 u, max +50%) en kortingen samen max −40%. |
| 03 | Boete aan de klus, nooit meer dan 25% van je contant; hitte naar slordigheid | Concept: beslag 5% van zwart in je zak, hitte `× (1,5 − s)`. Goed. **Over:** boete fraude 1,5× buit was te zwaar (fraude leverde zo de helft van de rest); wordt 0,5× en telt mee in de ijking. |
| 04 | Borg = 1 × I/60 per minuut, kliniek 0,1 × I/60 per hp | Zelfde idee als het concept (`W` per minuut). Concept blijft. |
| 10 | Route 29: geen kost mag per rang meer dan 2× springen | Alle putten in `W`: sprong per rang is 1,3×. Klopt. |

**Voorstel:** concept blijft, met recidive en het kortingsplafond van 02 en de lagere fraudeboete. Gedrag in de cel en
bajeswerk blijven. Getallen per rang in §18.5.

## 9. Wit en zwart, witwassen

Concept: zes routes, gemiddeld ±22% kosten, goedkoopste via een eigen zaak (15%, met Handel tot −10 punten, niet onder 10%),
casino 10% heffing plus huisvoordeel, server boekt bij de start af. 10 wil dat geen route onder 12% komt (invariant I2) en
noemt het crashspel op ×1,01 als goedkope wasstraat. 04 wil een plafond voor Kees als veelvoud van het zakenplafond.
**Voorstel:** ondergrens 12% op elke route: Handel max −3 punten op de zaakroute, casinoheffing 12% op fiches gekocht met zwart
(dan is ×1,01 uitstappen nooit goedkoper dan 12%). Dagplafonds blijven ×1 / ×1,25 / ×1,5: ze volgen de energie van het lid,
dus het aandeel dat je kunt wassen is voor iedereen gelijk. Test: ontvangen wit ≤ 0,88 × ingelegd zwart.

## 10. Bank, rente en beleggen

| | Wat er staat |
|---|---|
| **Concept** | Spaar 0,10%/dag tot 10 × I; deposito 0,40 tot 0,64%/dag, plafond 15 × I (×1 / 1,25 / 1,5); aandelen μ 0,02 tot 0,20%/dag, plafond 20 × I (×1 / 1,25 / 1,5); bank leent 0,20%/dag; markt elke 5 min (OU naar een fundament); nieuws 30 min vooruit vast, de klus `voorkennis` laat er één zien; spelersgedrag (smokkel van gisteren) duwt een fonds. |
| **05 markt** | Ladder: sparen < deposito < obligatie < vastgoed < index < aandeel < crypto, alles onder zaken; leenrente altijd boven het verwachte beleggingsrendement; model met waarde, afwijking, onrust en sprongen, tik per minuut; nieuws alleen op het moment zelf; geen marktimpact van spelers; vastgoed per stadsdeel; lid geen hogere rente. |
| **04 economie** | Spaar 1,2%/dag, deposito's tot 6,7%/dag, met plafonds als veelvoud van het zakenplafond en een heffing van 1,5 tot 3% per dag. |
| **07 lidmaatschap** | Rente, deposito, beleggen en vestigingen bewust gelijk; geen geld dat geld maakt voor betalers. |
| **10 misbruik** | Route 39: koers exogeen; route 19: deposito's als dominante strategie. |

**Fouten in het concept die het script en 05 blootleggen.**
1. *Veilig levert meer dan risico*: een deposito van 14 dagen (0,64%/dag, zonder risico) verslaat elk aandeel (μ 0,07 tot
   0,20%/dag, σ tot 4,5%). Dan belegt niemand behalve om te gokken; "investeringen die stijgen en dalen" worden versiering.
2. *Lenen om te sparen*: de bank leent voor 0,20%/dag, het deposito geeft 0,64%: gratis geld binnen het plafond.
3. *Zeker nieuws vooraf*: `voorkennis` toont een schok van tot +10% 30 minuten vooraf; met een aandelenplafond van 20 × I is
   dat tot 2 dagen inkomen per klus (de GTA-les van 05).
4. *Plafonds ×1,5 voor HR*: geld dat geld maakt voor betalers (07).

**Voorstel:** ladder per dag (gemiddeld): spaar 0,10 · deposito 0,20 (1 dag), 0,25 (3), 0,30 (7), 0,35 (14) · obligatie
0,25 · vastgoedfonds en panden ±0,55 netto · aandelen 0,30 tot 0,60 · goud 0,10 (daalt niet mee met de markt) · OnderCoin 0,50
met σ 6% · memecoins −15% verwachting. Zaken 6 tot 12%. Bank leent voor **0,70%/dag**, woekeraar 2%. Plafonds (10 × I sparen,
15 × I deposito, 20 × I beleggen, 5 × I per product) **gelijk voor iedereen**; leden krijgen meer depositoplekken binnen hetzelfde
plafond, automatisch verlengen, koersalarm en limietorders (gemak). Marktmodel van 05 met een tik per minuut. `Voorkennis`
geeft een gerucht (richting, 65% klopt, grootte onbekend). De koppeling met spelersgedrag blijft, maar alleen op het totaal van
alle spelers, hooguit ±3%, en zonder marktimpact van orders. Passief uit bank en beleggen aan de top: ±0,12 × I per dag.

## 11. Zaken, vastgoed en belasting

| Specialist | Zegt | Oordeel |
|---|---|---|
| 04 | Terugverdientijd 5-13 dagen met een zacht plafond `C = 6 × I`; heffing 1,5-3%/dag | Concept: 17-33 dagen. Te traag: op rang 2 kost de eerste zaak 4 dagen inkomen, en tegen de tijd dat hij terugverdiend is, is je inkomen 5× zo hoog. |
| 10 | Geen terugverdientijd onder 72 speluren; passief ≤ 1,5 × actief | Concept haalt dat. |
| 05 | Vastgoed als index per stadsdeel | Past bij de drie stadsdelen; panden volgen de index van hun stadsdeel. |
| 07 | Aantal vestigingen gelijk voor iedereen | Concept: max zaken 6 / 9 / 12, panden 3 / 5 / 8. Botst met "nooit buit" in de koers. |

**Voorstel:** zaakprijs `2 × I(rang van de rij) × (1 / 1,25 / 1,5)` (half van het concept), netto zoals ontworpen: terugverdienen
in 8 dagen (rij 1) tot 16 dagen (rij 6). Geen beheerdruk nodig: het aantal zaken is het plafond. **Max 9 zaken en 5 panden voor
iedereen** (concept gaf HR tot 2× zoveel passief inkomen). Vermogensbelasting van het concept blijft (0,3% tussen 30 en 150 × I,
0,6% daarboven): met de lage rentes is dat genoeg, 04's 1,5 tot 3% hoort bij zijn hoge rentes. Uitkomst (§18.3): passief is aan
de top 41% van het netto actieve inkomen (gratis), vermogen na een jaar €0,27 mrd (gratis) en €0,34 mrd (HR), evenwicht
±€0,55 en €0,62 mrd.

## 12. Retentie: doelen, reeks, contracten, gebeurtenissen, seizoen

| Onderdeel | Concept | 06 retentie (en 01, 09) | Voorstel en reden |
|---|---|---|---|
| Dagdoelen | 3 / 4 / 5 per lidmaatschap, elk 0,05 × I, dagkist 0,1 × I | 3 voor iedereen, stapelen 2 dagen (max 6 open), ruilen 1 / 2 / 3, beloning in RIU, totaal ≤ 15% van een dag, geen casinodoelen | **06.** Meer doelen voor leden is meer geld per dag. Beloning 0,02 × I per doel, alle drie +0,04 × I. |
| Reeks | pauzedagen 1 / 2 / 2 | 2 vrije dagen per week voor iedereen, derde gemiste dag halveert de reeks | **06.** Rust verkopen is een donker patroon; halveren in plaats van breken. |
| Contracten | 1 / 2 / 3 aannemen, elk 1 × I | 5 aangeboden, kies 3 (HR 4), schuiven 1 week door | **06, met 3 voor iedereen.** 1 × I per contract was 0,43 × I per dag extra; wordt 0,15 × I per contract. HR krijgt een vierde contract in de stad (Kroon-contract): inhoud, geen extra klikspelgeld. |
| Gebeurtenissen | elke 3 uur één, 30-60 min, voor iedereen tegelijk | vaste kalender, 48 u, 7 dagen vooraf aangekondigd, één regel anders | **Beide**: weekritme en jaarkalender van 06, plus 2 kleine gebeurtenissen per dag die 6 uur vooraf in de nieuwsbalk staan en 4 uur duren. Een transport van 30 minuten met ×3 buit is spelen op afspraak. |
| Seizoen | geen (vraag aan de eigenaar) | 01: 4 weken, 30 treden; 06: 8 weken, 50 treden, inhaalbonus, geen betaald spoor; 08: ranglijst per 4 weken | **8 weken**, één gratis spoor, ranglijst en familieseizoen per 8 weken, weekranglijst ernaast. 13 seizoenen per jaar met eigen cosmetica is te veel werk; de weeklijst geeft nieuwkomers vaker een kans. Op de lijst voor de groepseigenaar. |
| Volgende doel | kaart bovenaan elk scherm | 06 en 09: idem, in de eerste dag van Mo | Blijft; eerste dag vult Mo hem. |

## 13. Families, ranglijst en rivalen

| | Concept | 08 families | Voorstel |
|---|---|---|---|
| Aantal | 6 families op de server, 2 per stadsdeel | 12 vaste families met lore, toelating en eigen pagina's | **12** (4 per stadsdeel): lore, gesprekken en `/families/:id` bestaan al; met computerbazen op lege stoelen voelt een kleine bevolking niet leeg. |
| Stand | wijkenstrijd per week op eer | één stand per 48 uur door de server, oorlog in de laatste 24 uur, 3 slagen per speler, server speelt de slag na | **08** voor de stand, wijkenstrijd van het concept als stadslaag per week. |
| Leiding | Baas = meeste eer vorige week, duel | stoelen (Baas + 2 Onderbazen), computerbaas, asynchroon duel tegen het profiel, verval bij inactiviteit | **08**. |
| Geld | familiekas 2% van de buit, grote klus `8 × W × 40` | `2^T` naar `1,22^T`, bedragen in de buit van de toegangsrang | **In `W`**: missie `4 × W × en`, grote klus `8 × W(r) × en(r)` 1× per dag, plek 1/2/3 `40 / 20 / 10 × W × en`; alleen wie een slag speelde. |
| Ranglijst | weeklijsten buit, vermogen, topklus, casinowinst; per lidmaatschap apart | 4 lijsten, buurtweergave, NPC's apart met label en plafond | **Seizoen, Altijd, Week (buit), Vermogen, Families**; geen casinowinst (06: geen prikkel tot gokken); één lijst met een filter "alleen gratis" in plaats van drie lijsten. NPC-rivalen eigen paneel. |
| Wraak, premies | wraak 12 u, geen ban | wraak loopt alleen als je speelt, geen PvP-premies bij de lancering | **08**. |

## 14. Eerste dag en karaktermaker

| | Wat er staat |
|---|---|
| **Concept** | Beginnersdag (energie 3×), rang 3 de eerste avond, rang 2 binnen 60 minuten; verder niets over de instap. |
| **06 karakter** | De volledige maker van zes stappen, meteen bij een nieuw account, zonder sluitknop, met achtergrond en startoutfit in stap 5. |
| **09 eerste uur** | Zes kant-en-klare gezichten (±30 s), volledige maker pas na rang 1 bij de kapper; Mo's eerste dag in plaats van rondleiding, beginnersdossier en startoutfit; achtergrond op minuut 7 na de eerste vlucht. |
| **03-ui/09** | Eén scherm "Wie ben jij?" met 8 voorbeelden, snelle keuzes en een knop **Alles aanpassen** naar de maker van 06; hoofdknop werkt vanaf seconde één; 24 uur gratis wijzigen. |

- *Sterkste argument 06*: de eigenaar vraagt een veel betere karaktermaker; die moet je zien.
- *Sterkste argument 09*: een vijfde van de spelers is na 2 minuten weg; zes verplichte stappen vóór de eerste klus kosten
  spelers.

**Voorstel: 03-ui/09.** Het lost de botsing op: de maker van 06 staat er meteen, achter één knop op het eerste scherm, maar is
geen drempel. Achtergrond en startoutfit verhuizen naar Mo's opdracht na de eerste vlucht (±minuut 7), met de woorden die de
speler dan net heeft meegemaakt; wisselen de eerste 7 dagen één keer gratis (06). Rondleiding weg, Mo's opdrachten erin.
Getallen uit het script: rang 1 na 20 minuten, tank pas na ±32 minuten leeg (beginnersdag), dus de eerste rang valt vóór de
eerste lege tank (09). Lidmaatschap niet ongevraagd in de eerste 3 dagen (03-ui/09 §3.4).

## 15. Lidmaatschap en prijzen

**Wat de eigenaar vraagt.** Gratis is small, VIP medium en de opvuller, High roller large voor maar een beetje meer, zodat mensen
High roller kiezen. VIP heeft betere wachttijden, functies en boosts; High roller hetzelfde en meer. De pixelstad is het grote
spel voor leden. Koers 3.5: nooit kans, buit of casinokansen.

**Menukaart na de besluiten hierboven** (volledig in v2 §13):

| | Gratis | VIP | High roller |
|---|---|---|---|
| Tempo | energie 60/u, wachttijden 100% | 75/u, 80% | 90/u, 65% |
| Boosts | XP-boost 1 per week (reeks) | 1 per dag | 2 per dag |
| Functies | basismeldingen, grafiek 24 u, 1 outfit, 7 dagen geldstromen | plus wachtrij training, automatisch kluis en verlengen, koersalarm, 3 outfits, 30 dagen | plus limietorders, 6 outfits, 90 dagen en export |
| Pixelstad | rondje van 3 minuten, proefweekend | 50 plekken, 60 klussen, 24 verhaalmissies, 3 dagklussen | 60 plekken, 72 klussen (12 Kroonklussen), lijn D, 4 + 1 dagklussen, jet, jacht, heli, crew 2 |
| Gelijk | kans, buit per klus, XP per klus, casinokansen, rente, plafonds, aantal zaken en panden | | |

**Prijzen: drie voorstellen.** Script (§18.6), netto na 21% btw en €0,32 betaalkosten:

| | VIP | HR | HR / VIP | Netto VIP / HR | Gemiddeld per betaler bij 35/65 |
|---|---|---|---|---|---|
| 08 website: €4,99 / €7,99 | €4,99 | €7,99 | 1,60 (+€3) | €3,80 / €6,28 | €5,42 |
| 07 lidmaatschap: €5,99 / €7,99 | €5,99 | €7,99 | 1,33 (+€2) | €4,63 / €6,28 | €5,70 |
| Concept: €6,99 / €8,99 | €6,99 | €8,99 | 1,29 (+€2) | €5,46 / €7,11 | €6,53 |

- *€4,99 / €7,99* heeft de laagste instap, maar HR is 60% duurder dan VIP: dan is "maar een beetje meer" niet waar en kiest de
  twijfelaar VIP (07's les uit The Economist). Valt af.
- *€6,99 / €8,99* geeft de meeste opbrengst per betaler als de verdeling gelijk blijft, en de kleinste stap (29%). Maar HR komt
  op bijna €9 voor een publiek vanaf 16 jaar, ruim boven het genre (Torn ±€4,50), en de hoeveelheid betalers is onbekend.
- *€5,99 / €7,99*: bijna dezelfde kleine stap (33%, €2), het product dat we willen verkopen blijft onder €8, VIP is niet zo goedkoop
  dat hij de logische keuze wordt, en jaar = 10 maanden komt voor VIP precies op het oude €4,99 per maand uit.

**Voorstel: VIP €5,99, High roller €7,99 per 30 dagen; jaar €59,90 en €79,90; een losse maand zonder verlenging tegen dezelfde
prijs; geen kwartaal (elke extra keuze verzwakt de menukaart).** Op de kaart: "Voor €2 per maand meer heb je alles", uit `LID`
(03-ui bezwaar). Terugval als de eigenaar meer opbrengst per betaler wil: €6,99 / €8,99. Het blijft een vraag voor de eigenaar.

**Proefweekend** (07): één keer 48 uur High roller, aangeboden vanaf dag 3 en rang Sjacheraar, zonder betaalgegevens, zonder
aftelklok. Laat de stad op zijn grootst zien. Vraag voor de eigenaar (commercieel).

## 16. Servergezag en valsspelen

Concept bezwaar tegen de koers: de server gooit de dobbelsteen van elke klus (`POST /api/klus`). 02-tech/05 sluit zich daarbij
aan en rekent voor dat de emmers van 02-techniek een valsspeler ±4× een gewone speler opleveren, de server-dobbelsteen hooguit
1,32× (alleen `s`). 10 noemt dezelfde routes (31, 32, 44). **Voorstel:** bezwaar blijft, uitgewerkt met de tickets van 02-tech/05:
`/api/klus/start` (energie eraf, zaad, één open ticket) en `/api/klus/einde` (`s`, duur, treffers, missers), weglopen telt als
s = 0,2, idempotent, servertijd ≥ 0,9 × `minDuur`. Geen acties met waarde offline. Velden die kans of buit raken staan niet in
`S`. Van 10 komen de invarianten I1-I7 als tests en `balans-sim --streng` als poort voor elke economiewijziging. Van 10 ook
route 34: outfit wisselen geldt pas na 60 seconden.

## 17. Kleding en achtergrond in de formules

06 levert acht effecten met plafonds na de halve-opbrengstregel. Het concept noemde andere plafonds (kans +6, buit +10%, borg
−15%, energie +10%) en mist inkomen, XP en vluchten. **Voorstel:** de acht van 06 met hun plafonds, met één wijziging: energie
(aanvulling) hooguit **+10%** in plaats van +15%. Reden uit het script: +15% maakt Peetvader 8 dagen eerder (dag 77) en verhoogt
het daginkomen met 15%; dat is meer dan een outfit mag wegen naast het lidmaatschap. Waar ze in de formules staan: kans in
`kansVoor` (+4), buit in de vermenigvuldiger (+12%), inkomen op zaken (+12%), XP (+10%), aanvulling (+10%), wachttijd (−10%),
vluchtkans (+20% relatief), hitte (−15%). Kleding is één bron naast training, uitrusting, familie en rang, elk met een eigen
plafond.

---

## 18. Uitkomsten van het rekenscript

### 18.1 Eenheden

| r | W(r) | U(r) = 60 W | I(r) = 1.000 W | X(r) | 04: 2.500 × 1,4^r (per uur) |
|---|---|---|---|---|---|
| 0 | 10 | 600 | 10.000 | 1,0 | 2.500 |
| 2 | 17 | 1.014 | 16.900 | 1,3 | 4.900 |
| 4 | 29 | 1.714 | 28.561 | 1,6 | 9.604 |
| 6 | 48 | 2.896 | 48.268 | 2,0 | 18.824 |
| 8 | 82 | 4.894 | 81.573 | 2,5 | 36.895 |
| 10 | 138 | 8.272 | 137.858 | 3,1 | 72.314 |
| 12 | 233 | 13.979 | 232.981 | 3,9 | 141.735 |
| 14 | 394 | 23.624 | 393.738 | 4,9 | 277.800 |
| 16 | 665 | 39.925 | 665.417 | 6,1 | 544.488 |
| 18 | 1.125 | 67.473 | 1.124.554 | 7,7 | 1.067.197 |
| 19 | 1.462 | 87.715 | 1.461.920 | 8,6 | 1.494.076 |

### 18.2 Tempo (minuutsimulatie, XP-drempels van v2)

| r | XP | Gratis | VIP | HR | Gratis af en toe | HR af en toe | Gratis fanatiek |
|---|---|---|---|---|---|---|---|
| 1 | 190 | 20 min | 20 min | 20 min | 20 min | 20 min | 20 min |
| 2 | 330 | 60 min | 34 min | 34 min | 60 min | 34 min | 60 min |
| 3 | 1.000 | 1e avond | 1e avond | 1e avond | dag 1 | 1e avond | 1e avond |
| 4 | 4.700 | dag 3 | dag 2 | dag 2 | dag 5 | dag 4 | dag 2 |
| 6 | 8.800 | dag 5 | dag 4 | dag 3 | dag 9 | dag 6 | dag 4 |
| 8 | 20.000 | dag 9 | dag 7 | dag 6 | dag 16 | dag 12 | dag 8 |
| 10 | 40.000 | dag 15 | dag 12 | dag 10 | dag 26 | dag 19 | dag 13 |
| 12 | 81.000 | dag 24 | dag 20 | dag 17 | dag 42 | dag 31 | dag 22 |
| 14 | 143.000 | dag 35 | dag 29 | dag 24 | dag 59 | dag 45 | dag 33 |
| 16 | 251.000 | dag 50 | dag 41 | dag 35 | dag 82 | dag 63 | dag 48 |
| 18 | 440.000 | dag 71 | dag 58 | dag 50 | dag 114 | dag 88 | dag 69 |
| 19 | 589.000 | **dag 85** | **dag 70** | **dag 59** | dag 134 | dag 104 | dag 83 |

Ter vergelijking, zelfde model: concept v1 (tank 150/200/250, drempels v1, geen Uitgerust) dag 59 / 50 / 41; v2 zonder
Uitgerust dag 92; v2 met kleding-energie +15% dag 77. Energie gevangen per dag met basistank: gratis 900, VIP 1.125, HR 1.350
(af en toe 360), plus opkikkers tot 180; met volle tankgroei tot ±1.200 / 1.500 / 1.800.

### 18.3 Vermogen (zwart + wit + 60% van zaken, regelmatige speler, koopt steeds de beste zaak)

| Dag | 7 | 30 | 60 | 84 | 180 | 365 | 730 |
|---|---|---|---|---|---|---|---|
| Gratis | €0,1 mln | €2,9 mln | €17,9 mln | €38 mln | €142 mln | €269 mln | €330 mln |
| VIP | €0,2 mln | €4,9 mln | €26,9 mln | €57 mln | €175 mln | €307 mln | €366 mln |
| HR | €0,3 mln | €7,3 mln | €37,8 mln | €76 mln | €207 mln | €343 mln | €402 mln |
| Passief / netto actief, gratis | 1% | 91% | 41% | 40% | 41% | 41% | |

Evenwicht aan de top (instroom = vermogensbelasting): gratis ±€0,55 mrd, HR ±€0,62 mrd. Vrijstelling op Peetvader €43,9 mln.
Max 9 zaken op level 3 samen €1,43 mln netto per dag (0,98 × I(19)); bank en beleggen vol ±0,12 × I.

### 18.4 Stadsfactor (buit per energiepunt in de stad ÷ klikspel bij gemiddeld spel)

| Factor | Schoon | Gezien | Met sterren | HR in de stad ÷ gratis klikspel per dag (gezien) |
|---|---|---|---|---|
| 1,0 | 1,01 | 0,92 | 0,78 | 1,38 |
| **1,2** (v2, schoon ×1,1) | **1,21** | **1,10** | **0,94** | **1,65** |
| 1,4 (05, schoon ×1,15) | 1,48 | 1,28 | 1,09 | 1,93 |

### 18.5 Putten per rang (formules uit v2)

| r | Borg 20 min | Kliniek 50 hp | Omkopen ★★ | Ziekenhuis eigen risico | Koffie (+15) | Vrijstelling 30 × I |
|---|---|---|---|---|---|---|
| 0 | 200 | 200 | 120 | 300 | 75 | 300.000 |
| 4 | 571 | 571 | 343 | 857 | 214 | 856.830 |
| 8 | 1.631 | 1.631 | 979 | 2.447 | 612 | 2.447.192 |
| 12 | 4.660 | 4.660 | 2.796 | 6.989 | 1.747 | 6.989.426 |
| 16 | 13.308 | 13.308 | 7.985 | 19.962 | 4.991 | 19.962.498 |
| 19 | 29.238 | 29.238 | 17.543 | 43.858 | 10.964 | 43.857.609 |

Per rang 1,3× duurder, nooit een sprong (10, route 29).

### 18.6 Misdaden (alle 60 nagerekend; samenvatting)

Verwachte netto opbrengst per energiepunt bij gemiddeld spel, gedeeld door `W(r)`: straat 0,8, fraude 0,9, kraak 1,0,
geweld 1,1, smokkel en invloed 1,2 (meer risico, meer opbrengst). Perfect ÷ gemiddeld: 1,24 tot 1,30 (fraude en invloed 1,38,
smokkel 1,48 tot 1,58). Overslaan ÷ gemiddeld: 0,57 tot 0,65 (fraude 0,49, invloed 0,45, smokkel 0,21 tot 0,32: daar is
spelen het hele punt). Geen klus wijkt meer dan 5% af van zijn soortdoel. De volledige tabel staat in v2 §6.3.

---

## 19. Wat dit vraagt van de andere ontwerpen

| Ontwerp | Wat moet veranderen |
|---|---|
| 02 techniek | Klus met ticket op de server (start, einde), geen journaal met emmers en geen offline acties met waarde (02-tech/05); `bron` met `{w,t}` voor energie en pot Uitgerust; markt met tik per minuut en verborgen staat `{f,d,v,regime}`. |
| 03 UI | Lidmaatschapskaart haalt "Voor €2 per maand meer" uit `LID`; "Even geen puf"-blok bij lege tank (02); pechbuffer als chip; Uitgerust in de energiebalk. |
| 05 stad | Stadsfactor 1,2 en prestatie 1,1 / 1,0 / 0,85; lidbonus op buit weg; tabel 3.3 naar de 60 ids (koppellijst v2 §6.4) plus 12 Kroonklussen; dagklussen om 05:00. |
| 06 karakter | Energie-plafond +10%; maker als "Alles aanpassen" achter het eerste scherm; achtergrond niet in de eerste stap; outfitplekken 1 / 3 / 6 (staat al zo). |
| 08 website | Prijzen €5,99 / €7,99 (na akkoord eigenaar); weg: "{vip_buit}% meer buit" en "Hoofdstuk 1 van De Bezorger" (het verhaal blijft voor iedereen zoals het is, BRIEF); getallen uit `LID`. |
| Casino | `U(r) = 60 × W(r)` als referentie-uurinkomen; witwasheffing 12% op zwarte fiches. |

## 20. Voor de groepseigenaar

Punten waar ik geen eenduidig besluit kan voorstellen, omdat ze een ander vakgebied, de eigenaar of een speltest raken.

1. **Prijzen.** Keuzes: €4,99 / €7,99 (08), €5,99 / €7,99 (07), €6,99 / €8,99 (concept). Jaar = 10 maanden, losse maand,
   kwartaal ja of nee. *Voorkeur:* €5,99 / €7,99, jaar 10×, losse maand, geen kwartaal. Uiteindelijk beslist de eigenaar.
2. **Inkomensplafonds voor High roller.** Keuzes: gelijk voor iedereen (9 zaken, 5 panden, zelfde bank- en beleggingsplafonds),
   of HR meer zoals het concept (12 zaken, 8 panden, plafonds ×1,5). De BRIEF zegt "High roller meer", de koers "nooit buit".
   *Voorkeur:* gelijk; High roller krijgt "meer" in de stad (plekken, Kroonklussen, voertuigen) en in gemak.
3. **Stadsfactor.** Keuzes: 1,0, 1,2 of 1,4 (05). *Voorkeur:* 1,2, en na de speltest bijstellen op de regel "≤ 1,25 × klikspel
   per energiepunt". 05 moet akkoord geven.
4. **60 of 72 klussen.** Keuzes: 60 plus 12 Kroonklussen (HR ziet 72), of alle 72 van 05. Raakt het bouwplan van de stad.
   *Voorkeur:* 60 + 12.
5. **Seizoenslengte.** Keuzes: 4 weken (01, 08) of 8 weken (06). *Voorkeur:* 8 weken met een weekranglijst ernaast.
6. **Proefweekend High roller.** Keuzes: 48 uur eenmalig vanaf dag 3 en rang Sjacheraar, of geen proef (alleen het rondje van
   3 minuten). *Voorkeur:* proefweekend; de eigenaar beslist omdat het een commerciële keuze is.
7. **Servergezag over klussen.** Keuzes: tickets op de server (concept, 02-tech/05, 10) of journaal met emmers (02-techniek
   §6.2). Ligt bij techniek, maar bepaalt of de economie te bewaken is. *Voorkeur:* tickets; dit is ook het bezwaar tegen de
   koers en vraagt een besluit van de hoofdontwikkelaar.
