# Specialist 01-spel / 06: retentie zonder smerige trucs

Vakgebied: spel en economie van het klikspel. Specialisme: dagdoelen, reeksen, weekcontracten, gebeurtenissen, mijlpalen,
verzamelingen en seizoenen. Gelezen: BRIEF, 00-koers, inventaris 01. Het concept-ontwerp `ontwerp/01-spel-economie.md` bestond
bij het schrijven nog niet; alle beloningen hieronder staan daarom als fractie van een **referentie-inkomen per uur** (`RIU`) dat de
economie-ontwerper per rang vastlegt. Code gelezen: `pages/families.js`, `pages/feud.js`, `pages/autos.js`, `state.js`, `main.js`.

## 1. Beste praktijk (met bronnen)

1. **Belonen, niet straffen.** WoW gaf eerst minder XP aan wie lang speelde; spelers haatten het. Dezelfde regel als "uitgerust:
   dubbele XP na een pauze" werd geliefd. Framing telt even zwaar als de som.
   [Framing and World of Warcraft's Rest System](https://www.psychologyofgames.com/2010/03/framing-and-world-of-warcrafts-rest-system/)
2. **Dagdoelen zijn tweesnijdend.** Spelers ervaren dagelijkse beloningen tegelijk als leuk én als plicht. Frommel & Mandryk, [Daily Quests or Daily Pests?](https://deceptive.design/articles/daily-quests-or-daily-pests-the-benefits-and-pitfalls-of-engagement-rewards-in-games) (CHI PLAY 2022)
3. **Speel-op-afspraak en grind zijn erkende donkere patronen** (tijdpatronen in de indeling van Zagal, Björk en Lewis).
   [Dark Patterns in the Design of Games](https://deceptive.design/articles/dark-patterns-in-the-design-of-games);
   kritiek en uitbreiding: [DiGRA 2020](https://eprints.whiterose.ac.uk/156460/1/DiGRA_2020_paper_189.pdf)
4. **Reeksen werken, mits vergevingsgezind.** Duolingo: twee bevriezingen tegelijk gaf +0,38% dagelijkse spelers zonder dat mensen
   vaker oversloegen; mijlpaal-animaties +1,7% retentie op dag 7; de regel versimpelen (één les per dag, los van XP) werkte beter.
   [How the streak builds habit](https://blog.duolingo.com/how-duolingo-streak-builds-habit),
   [Behind the product: Duolingo streaks](https://lennysnewsletter.com/p/behind-the-product-duolingo-streaks)
5. **Nooit een harde reset, lage drempel, geen schuldgevoel in teksten, server is de bron, geen reset op UTC voor iedereen.**
   [Designing a streak system (Smashing, 2026)](https://smashingmagazine.com/2026/02/designing-streak-system-ux-psychology/)
6. **Gebeurtenissen als vaste kalender met korte, duidelijke regelwijzigingen** (meestal 48 uur, "x2 op één ding").
   Torn draait hier al 20 jaar op: [Torn Calendar](https://wiki.torn.com/wiki/Calendar)
7. **Seizoenen zonder FOMO**: oude seizoenen opnieuw speelbaar, cosmetica komt terug, gratis spoor voor iedereen.
   [Deep Rock Galactic: oude seizoenen spelen](https://www.destructoid.com/deep-rock-galactic-defeats-fomo-by-letting-you-play-old-seasons-whenever-wherever/)
8. **Voorspelbare seizoensdata en hergebruik van systemen** houden een spel jaren vers (Path of Exile, "played forever").
   [GDC 2019: Designing Path of Exile to be played forever](https://80.lv/articles/gdc-designing-path-of-exile)
9. **Motivatie komt uit autonomie, bekwaamheid en verbondenheid**, niet uit dwang. Ryan, Rigby & Przybylski, [The motivational pull of video games](https://link.springer.com/content/pdf/10.1007%2Fs11031-006-9051-8.pdf)
10. **Compulsielussen draaien op "onthouding"**: eerst iets afpakken, dan de oplossing verkopen. Dat willen we juist niet.
    [Compulsion loop is withdrawal driven](https://www.gamedeveloper.com/design/compulsion-loop-is-withdrawal-driven)

Afgeleide spelregels voor ons: (a) wegblijven kost nooit iets wat je al had; (b) elk doel is in 5 tot 15 minuten gewoon spelen
te halen; (c) altijd een keuze; (d) beloningen zijn bonus, niet de motor van de economie (samen hooguit ±15% van wat een
dagelijkse speler verdient); (e) niets exclusiefs dat nooit terugkomt; (f) tijd en dagwissel van de server, Europe/Amsterdam.

## 2. Toets van wat er nu is

**Goed**
- `famEv(ev,e)` in `pages/families.js:41` is al een kleine gebeurtenisbus (crime, car, deliver, train, heist). Uitbreiden, niet weggooien.
- De autocollectie (`S.carDex`, `pages/autos.js:119-123`) met teller "Verzameld x / y" en zichtbare kansen per zeldzaamheid
  is precies hoe een verzameling hoort: eerlijk over kansen.
- Rangen met 5 levels geven veel kleine stappen (`state.js:159`); familierangen ook.

**Fout of zwak**
- **Straf bij missen**: minder dan 3 familiemissies = −10% eer, ook degradatie mogelijk (`families.js:28-31`). Pure verliesangst.
- **Speel-op-afspraak**: bendegevecht binnen 30 minuten of 5 dagen verbannen, ook als je app dicht was (`feud.js:3-6`).
- **Energie vol na 20 minuten** (`state.js:372`, inventaris §1): wie een uur weg is, verliest 40 minuten opbrengst. Dat dwingt
  check-ins en straft een normaal leven.
- **Lokale klok** voor dagwissel (`families.js:17 fmDay`, `state.js:354`): klok verzetten geeft nieuwe missies.
- Geen weeklaag, geen gebeurtenissen, geen mijlpalen, geen seizoen. Na de familie-eis en Peetvader is er geen "volgende doel".
- Openbare codes van €4 mln en rangcodes (`data.js:411-416`) slaan de beginfase over: dat doodt de vroege mijlpalen.
- NPC-rivalen groeien eindeloos in de ranglijst (`main.js:23`): een ranglijst die je nooit kunt halen motiveert niet.
- Dode nieuwsticker (`main.js:5-11`): de plek voor "wat speelt er vandaag" bestaat, maar toont niets.

## 3. Het systeem: zes lagen

| Laag | Ritme | Wat | Beloning |
|---|---|---|---|
| Volgende stap | altijd | paneel op het overzicht: 3 dingen die je nú kunt doen (dichtstbijzijnde doel, contract, mijlpaal) | geen, alleen richting |
| Dagdoelen | dag (05:00) | 3 doelen + bonus als alle 3 af | geld, XP, seizoenspunten |
| Reeks "Vaste klant" | dag/week | dagen met minstens 1 dagdoel | mijlpaalbeloningen, titels |
| Weekcontracten | week (ma 05:00) | kies 3 uit 5 opdrachten van een opdrachtgever | groter geld, punten, verzamelstuk |
| Gebeurtenissen | 48 u, kalender | één spelregel tijdelijk anders | meer buit/XP in één hoek van het spel |
| Seizoen | 8 weken | thema per stadsdeel, spoor van 50 treden, seizoensranglijst | cosmetica, titels, kleine geldprijzen |
| Mijlpalen en verzamelingen | blijvend | dossier met brons/zilver/goud, sets van buitstukken, auto's, strafblad | straatcredit, titels, kleine blijvende bonussen (binnen plafonds) |

### 3.1 Uitgerust in plaats van een volle tank (antwoord op "continu kunnen spelen")
Energie die bij een volle tank verloren zou gaan, gaat naar **Uitgerust** (max = 2 × max energie, dus ±8 uur weg bij 100 max).
Zolang er Uitgerust is: elke klus geeft **+50% XP** en haalt de gebruikte energie ook van Uitgerust af. Wie weg was, komt terug met
een voorsprong in plaats van een verlies; wie doorspeelt, merkt niets negatiefs. Geldbuit bewust niet verhoogd (economie-rem).
```
overloop = max(0, energie + regen - maxEnergie); S.rust = min(2*maxEnergie, S.rust + overloop)
bij klus: xp *= S.rust > 0 ? 1.5 : 1; S.rust = max(0, S.rust - kosten)
```

### 3.2 Dagdoelen
- Dagwissel **05:00 Europe/Amsterdam** op servertijd (nachtbrakers verliezen hun avond niet om middernacht).
- **3 doelen per dag.** Vak 1 "kern" (klussen), vak 2 uit de **focus** die de speler zelf kiest (klussen, auto's, dealen, familie,
  training, wit werk), vak 3 "afwisseling" (iets wat je de laatste 3 dagen niet deed). Alleen doelen die je kunt doen (rang,
  familie, lidmaatschap); gratis spelers krijgen geen stad-doelen maar een gelijkwaardig klikspeldoel.
- **Stapelen**: niet-gehaalde doelen blijven 2 dagen staan, max 6 open. Een gemiste dag is dus niet weg.
- **1 keer per dag een doel ruilen** (VIP 2, High roller 3: gemak, past bij de koers).
- Moeilijkheid: `n = basis × (1 + 0,25 × T)`, T = rangtrap 0..4 (rangindex / 5, naar beneden). Elk doel ±5-15 min spelen.
- Beloning per doel: **0,15 × RIU** geld (wit) + **10 seizoenspunten** + XP = 3% van de XP tot je volgende rang, max 1 level.
  Alle 3 af: **+0,25 × RIU** en **+10 punten**. Totaal per dag ±0,7 uur inkomen: voelbaar, niet nodig.
- Generatie op de server met zaad `hash(userId, dag)`: herladen of klok verzetten geeft geen andere doelen.

**30 voorbeelden** (n bij T=0; tekst zoals de speler hem ziet)

| # | id | Tekst | n | Focus | Vanaf |
|---|---|---|---|---|---|
| 1 | klus_n | Doe 8 geslaagde klussen | 8 | klussen | start |
| 2 | klus_zwaar | Doe 3 klussen van je eigen rang of hoger | 3 | klussen | start |
| 3 | klus_schoon | Speel 4 klussen zonder over te slaan en haal een schone klus | 4 | klussen | start |
| 4 | klus_soort | Doe 3 geslaagde inbraken (soort kraak) | 3 | klussen | Straatschoffie |
| 5 | klus_fraude | Doe 3 fraudeklussen zonder aangifte | 3 | klussen | Straatschoffie |
| 6 | klus_buit | Haal samen €X buit binnen met klussen (X = 0,4 × RIU) | 1 | klussen | start |
| 7 | klus_nieuw | Probeer een klus die je nog nooit hebt gedaan | 1 | afwisseling | start |
| 8 | klus_plek | Doe 2 klussen in Rotterdam en 2 in Utrecht | 4 | afwisseling | Loopjongen |
| 9 | vlucht | Ontsnap één keer aan de politie (vluchtspel of praten) | 1 | klussen | start |
| 10 | koel | Breng je hitte van boven 40 terug naar onder 10 | 1 | afwisseling | start |
| 11 | auto_steel | Steel 3 auto's | 3 | auto's | start |
| 12 | auto_zeld | Steel een auto van zeldzaam of hoger | 1 | auto's | Dief |
| 13 | auto_lever | Lever 2 auto's af of verkoop ze | 2 | auto's | start |
| 14 | auto_nieuw | Voeg een nieuw model toe aan je collectie | 1 | auto's | start |
| 15 | deal_verkoop | Verkoop 5 keer aan klanten op straat | 5 | dealen | dealen open |
| 16 | deal_afspraak | Rond 2 afspraken af voordat ze verlopen | 2 | dealen | dealen open |
| 17 | deal_buurt | Verkoop in 3 verschillende buurten | 3 | dealen | dealen open |
| 18 | fam_missie | Haal 2 familiemissies | 2 | familie | in familie |
| 19 | fam_eer | Verdien 40 eer voor je familie | 40 | familie | in familie |
| 20 | fam_auto | Lever een auto af bij je familie | 1 | familie | in familie |
| 21 | train_1 | Rond 2 trainingen af | 2 | training | start |
| 22 | train_spel | Haal een training met minigame (sloten of ademhaling) | 1 | training | start |
| 23 | relax | Neem een keer rust (ontspannen) | 1 | training | start |
| 24 | wit_klusje | Doe 3 klusjes | 3 | wit werk | start |
| 25 | wit_was | Was €X zwart geld wit (X = 0,3 × RIU) | 1 | wit werk | witwassen open |
| 26 | zaak_innen | Haal de opbrengst op bij 2 van je zaken | 2 | wit werk | 1 zaak |
| 27 | bank_rente | Zet €X op de bank en laat het een speldag staan | 1 | wit werk | bank open |
| 28 | hit_1 | Voer een huurmoord uit | 1 | afwisseling | huurmoorden open |
| 29 | stad_missie | Doe een missie in de Pixelstad | 1 | afwisseling | VIP / HR |
| 30 | stad_rit | Breng een gestolen auto in de Pixelstad naar de loods | 1 | auto's | VIP / HR |

Casino-doelen bewust **niet**: een doel "speel 10 rondjes" duwt mensen naar gokken. Wel mag het casino een mijlpaal hebben
voor vaardigheid (bijv. een hand blackjack goed spelen), nooit voor inzet of verlies.

### 3.3 Reeks "Vaste klant"
- Een dag telt als je **minstens 1 dagdoel** haalt (lage drempel, Duolingo-les).
- **2 vrije dagen per kalenderweek automatisch**: missen kost dan niets. Pas bij de derde gemiste dag in een week zakt de reeks
  naar **de helft** (nooit naar 0). Geen bevriezing te koop.
- Mijlpalen 3, 7, 14, 30, 60, 100, 200, 365 dagen: eenmalig, blijvend, met titel en profielrand; vanaf 30 ook een vast bedrag
  (1 × RIU). Een gebroken reeks pakt geen behaalde mijlpaal af.
- Teksten zonder schuld: "Je reeks staat op 23 dagen. Mooi dat je er weer bent." Nooit "je verliest je reeks".

### 3.4 Weekcontracten
- Maandag 05:00 komen er **5 contracten** van wisselende opdrachtgevers (namen uit de lore). Je kiest er **3** (High roller: 4).
- Elk contract heeft 2 of 3 delen, samen ±1,5 tot 3 uur gewoon spelen over de week. Voortgang telt via dezelfde bus als dagdoelen.
- Niet af? Het contract **schuift één week door** met behoud van voortgang. Daarna vervalt het zonder straf.
- Beloning per contract: **2 × RIU** geld, **60 punten**, en 1 op 3 kans op een buitstuk dat je mist (zie 3.7). Alle gekozen af: +40 punten.

| # | Contract (opdrachtgever) | Delen (bij T=0, schaal × (1 + 0,25T)) | Extra |
|---|---|---|---|
| 1 | Schoon schip (Kees de Boekhouder) | 30 geslaagde klussen; 5 keer witwassen; hitte nooit boven 60 bij inleveren | kleine wasbonus 24 u |
| 2 | Havenlogistiek (Sjaak, Waalhaven) | 6 smokkelklussen; 4 auto's afleveren in Rotterdam | haven-buitstuk |
| 3 | Grachtengordel (Mevrouw Van Loon) | 5 inbraken (kraak) zonder arrestatie; 1 klus van je rang + 1 | kunst-buitstuk |
| 4 | De Dom slaat twaalf (Utrechtse vastgoedman) | 8 klussen in Utrecht; 2 zaken innen; 1 training | Utrecht-buitstuk |
| 5 | Snelle jongens (Ricardo, garage Noord) | 10 auto's stelen; 2 van zeldzaam of hoger; 1 nieuw model | auto-skin |
| 6 | Straatnetwerk (Mo uit de Pijp) | 25 verkopen; 3 buurten; geen beroving | dealvraag +10% 24 u |
| 7 | Familiezaken (je eigen familie) | 6 familiemissies; grote klus 1 keer proberen | extra eer |
| 8 | Onzichtbaar (Advocaat Brouwer) | 15 klussen zonder 1 keer gezocht te raken; 2 keer ontsnappen | 1 gratis borg |
| 9 | Vakman (Oude Henk) | 10 schone klussen (minigame gespeeld, goed resultaat); 3 trainingen | +1 vakmanschapsstap |
| 10 | Grote vis (alleen vanaf Huurmoordenaar) | 2 huurmoorden; 1 klus van Kapitein of hoger | zeldzaam buitstuk |

### 3.5 Gebeurteniskalender
Vaste regels: elke gebeurtenis **48 uur**, aangekondigd **7 dagen** vooraf in de nieuwsticker (de dode `renderTicker` krijgt hier
zijn functie), **één** spelregel anders, beloningen komen volgend jaar terug. Maximaal één grote gebeurtenis tegelijk.

**Weekritme** (elke week, klein)
| Dag | Naam | Effect |
|---|---|---|
| maandag | Nieuwe week | contracten wisselen |
| woensdag | Marktdag | heling en dealen +15% opbrengst |
| vrijdag 18:00 tot zaterdag 03:00 | Uitgaansavond | zakkenrollen, dealen en avondwinkel +20% buit, hitte +20% |
| zondag | Rustdag | training 25% goedkoper, ontspannen 25% korter |

**Jaarkalender** (groot, 48 u, data voor 2027)
| Wanneer | Gebeurtenis | Effect |
|---|---|---|
| 1-2 jan | Oud en nieuw | politie druk met vuurwerk: hitte zakt 2× zo snel |
| half feb | Valentijn op de wallen | fraude ("Hoi mam", nepwebshop) +50% buit |
| eind mrt | Grote controle (één week, 5 dagen) | pakkans +25%, maar XP +40%: risico tegen beloning |
| 26-27 apr | Koningsdag | vrijmarkt: heling ×2, zakkenrollen +30% buit, oranje kleding als beloning |
| half mei | Nacht van de musea | kunstklussen +50% buit, kunst-buitstukken 2× zo vaak |
| eind jun | Zomerfestivals | valse tickets en dealen +50%, festivalkleding |
| half jul | Bouwvak | koperkabel en bouwfraude +50%, bouwplaatsen onbewaakt |
| begin sep | Wereldhavendagen Rotterdam | smokkel en containers +40%, havenseizoen-finale |
| half okt | Amsterdam Dance Event | dealvraag ×2 in Amsterdam, uitgaansavond 4 dagen |
| eind okt | De Klassieker | matchfixing +60% buit; supporterskleding |
| laatste vr nov | Zwarte vrijdag | ramkraak en avondwinkel +50%; garage 20% korting |
| 4-5 dec | Pakjesavond | "Pakketjes van de stoep" ×3 buit, elk pakket kans op een surprise-buitstuk |
| 20-31 dec | Winterstad (stad, VIP/HR) en Winterweek (klikspel) | speurtocht naar 12 verstopte cadeaus; klikspel krijgt dezelfde 12 via dagdoelen |

### 3.6 Seizoenen
- **8 weken**, 6 per jaar, vaste data vooraf bekend. Thema per stadsdeel in een vaste ronde: Haven (Rotterdam), Grachten
  (Amsterdam), Dom (Utrecht), dan opnieuw met een andere invulling. Niet "Seizoen 1" noemen: dat woord gebruikt `/verhaal` al.
  Voorstel: "Havenwinter 2027", "Grachtenvoorjaar 2027".
- **Spoor van 50 treden à 60 punten** (3.000). Bronnen: dagdoelen ±40/dag, contracten ±220/week, gebeurtenissen ±50.
  Maximaal ±4.400 per seizoen; een speler die 5 van de 7 dagen speelt, haalt het eind ruim.
- **Inhaalbonus**: wie achter het verwachte tempo zit (treden < weken × 5), krijgt dubbele punten tot hij weer bij is.
- Eén spoor voor iedereen. Geen betaald spoor. VIP en High roller krijgen wel elke 10 treden een extra kledingvariant (extra
  inhoud, geen kracht). Treden 1-30 geven geld (samen 4 × RIU) en kleding; 31-50 alleen cosmetica en de titel.
- **Archief**: beloningen van oude seizoenen komen in het volgende jaar in hetzelfde thema terug.
- **Seizoensranglijst** naast de blijvende: gemeten in punten, alleen echte spelers. Top 100 krijgt een rand; geen geldprijzen
  (anders wordt het een sleur voor de top).
- Geen reset van rang, geld of bezit.

### 3.7 Mijlpalen en verzamelingen
**Dossier** (±120 mijlpalen in 8 hoofdstukken: Straat, Inbraak, Fraude, Smokkel, Invloed, Auto's, Familie, Leven).
Elk in brons, zilver en goud. Beloning: straatcredit (5/15/40) en bij goud een titel. Voorbeelden:
"Honderd klussen" (100/1.000/10.000) · "Schoon werk" (50/500/2.500 schone klussen) · "Nooit gepakt" (10/25/50 op rij zonder
arrestatie) · "Elke klus één keer" (alle 72) · "Uit de cel gepraat" (5/25/100) · "Witter dan wit" (€ gewassen, schaalt met RIU)
· "Eén van elk" (een auto uit elke zeldzaamheid) · "Trouw" (90 dagen bij dezelfde familie).

**Verzamelingen**
- **Auto's**: blijft zoals in `autos.js`, met mijlpalen per zeldzaamheid.
- **Strafblad**: 72 vakjes, één per klus; een vakje wordt goud na 25 keer geslaagd. Laat precies zien wat je nog niet probeerde.
- **Buitstukken**: 6 sets van 6 (Haven, Grachten, Dom, Kunst, Straat, Winter). Kans per geslaagde klus 2% in de bijpassende
  soort, met **pech-bescherming**: na 40 klussen zonder stuk is het volgende raak. Geen dubbelen: je krijgt altijd een stuk dat
  je mist. Volle set: een blijvende kleine bonus binnen de plafonds van de koers (bijv. +2% buit in die soort) plus een titel.
- Nooit te koop, nooit een loterijdoos voor echt geld.

## 4. Bouwen (pseudocode)
```
// één bus voor alles (vervangt en omvat famEv)
function ev(type, data){ famEv(type,data); doelen.ev(type,data); contracten.ev(type,data); dossier.ev(type,data) }
// typen: crime{id,soort,r,ok,schoon,g,stad}, car{zeld,nieuw}, deliver{v}, deal{buurt,g}, train{spel}, relax,
//        klusje, was{g}, zaak, hit, vlucht, stad_missie, heat{van,naar}
// server: GET /api/doelen -> {dag, doelen[3+gestapeld], ruil, reeks, contracten, seizoen}
//         POST /api/doelen/claim {id} -> server checkt voortgang tegen stats-verschil sinds uitgifte en max per minuut
```
Tabellen: `doel_dag(user_id, dag, json)`, `contract_week(user_id, week, json)`, `seizoen(user_id, seizoen_id, punten, treden)`,
`dossier(user_id, mijlpaal_id, niveau, op)`, `verzameling(user_id, set_id, stukken)`. Beloningen schrijft de server bij.

## 5. Wat eruit kan en wat moet blijven

**Eruit**: −10% eer bij minder dan 3 familiemissies (wordt: 3 van 5 = bonus, minder = gewoon niets); de 30-minutenregel met
verbanning bij bendegevechten (wordt: 8 uur om te reageren, daarna vecht de familie zonder jou en verlies je alleen die buit);
energieverlies bij een volle tank (wordt Uitgerust); dagwissel op de lokale klok; openbare geldcodes en rangcodes (worden
mijlpaalbeloningen); NPC's in de echte ranglijst.

**Blijven**: familiemissies (worden één focus binnen de dagdoelen, niet een tweede losse lijst), de autocollectie met zichtbare
kansen, rang-levels, de lore-namen als opdrachtgevers.

## 6. Vijf beslispunten voor de hoofdontwerper

1. **Uitgerust in plaats van energieverlies.** Advies: invoeren, alleen XP-bonus, geen geld. Risico als we het niet doen: het spel
   blijft spelers elke 20 minuten terugroepen; wie werkt of slaapt voelt zich gestraft en haakt af.
2. **Nooit straf voor wegblijven** (geen eerverlies, reeks hooguit halveren, contracten schuiven door). Advies: als harde regel
   in de koers. Risico: dagdoelen worden "daily pests" en spelers stoppen juist na hun eerste gemiste week.
3. **Beloningen gekoppeld aan RIU met een totaalplafond van ±15% van een dagelijks inkomen.** Advies: de economie-ontwerper
   levert RIU per rang en dit plafond komt in de servercontrole. Risico: dagdoelen worden de beste geldbron (of zijn waardeloos)
   en breken de curve.
4. **Eén gratis seizoensspoor, geen betaald spoor.** Advies: zo houden; lidmaatschap geeft gemak en extra kleding, nooit treden
   of punten. Risico: "betalen om bij te blijven" botst met de koers en met de menukaart van het lidmaatschap.
5. **Doelen en dagwissel op de server** (zaad per speler per dag, claim via API). Advies: meteen in de eerste bouwronde, samen met
   servertijd. Risico: klok verzetten of herladen geeft eindeloos nieuwe doelen en beloningen.
