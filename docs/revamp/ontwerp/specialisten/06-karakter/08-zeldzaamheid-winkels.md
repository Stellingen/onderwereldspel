# Specialist 08 (karakter): zeldzaamheid, winkels en aanbod

Gelezen: BRIEF, 00-koers, inventaris 05 (§3, §5, §6.4-6.5), ontwerp 06 (§5.3, §6, §7, §8), `proef-persoon/catalogus.js` en
`catalogus.json`, ontwerp 01 (§1-3, §8, §9.7, §12-13), specialisten 01-spel/04 en 07, ontwerp 05 (§442, §10.5) en 05-stad-wereld/09.
Rekenwerk: drie kleine scripts in mijn kladmap op `catalogus.json` (winkeldekking, sterkte per zeldzaamheid, prijzen per rang).

## 1. Wat de beste praktijk is

1. **Kleur zegt hoe zeldzaam, niet hoe sterk.** De kleurladder komt uit Diablo (via Angband). Path of Exile wil juist dat een
   blauw stuk soms beter is dan een geel, zodat spelers kijken in plaats van blind de kleur volgen; Vermintide 2 laat zeldzaamheid
   vooral méér eigenschappen betekenen, niet meer kracht. Voor ons: hogere zeldzaamheid = ander uiterlijk, andere bron, iets meer
   netto waarde, en een plafond dat de kracht snel afvlakt.
   [How color-coded loot conquered gaming (GameSpot)](https://gamespot.com/articles/how-color-coded-loot-conquered-gaming/1100-6473027/)
2. **Verkoop direct, niet via toeval.** Destiny 2 zette Eververse om naar een weekrooster dat vooraf bekend is, waar ±80% voor
   speelvaluta te koop is en je niets kunt kopen wat je al hebt. Zekerheid ("je mist niets") maakte de winkel minder irritant.
   [Destiny 2's Eververse Store Just Got Much Better (GameSpot)](https://www.gamespot.com/articles/destiny-2s-eververse-store-just-got-much-better/1100-6471965/)
3. **Geen nepschaarste, geen aftelklok, geen "koop nu".** De ACM gaf Epic €1.125.000 boete: aftelklokken bij artikelen die daarna
   gewoon bleven staan, en directe aansporingen aan kinderen. Epic haalde de klokken wereldwijd weg en toont nu de verversingstijd
   en de datum waarop iets verdwijnt. In de VS loopt er ook een groepsclaim over dezelfde klokken.
   [ACM boete Epic (ACM)](https://acm.nl/en/node/25515) ·
   [Parents are suing Epic over Fortnite item shop timers (PC Gamer)](https://www.pcgamer.com/games/battle-royale/parents-are-suing-epic-over-fortnite-item-shop-fomo-timers-they-say-are-inaccurate-and-manipulative)
4. **Kistjes zijn juridisch grijs, dus doe het niet.** De Raad van State oordeelde op 9 maart 2022 dat FIFA-packs geen zelfstandig
   kansspel zijn. Dat is één uitspraak over één spel, de discussie in Den Haag en Brussel loopt door. Een spel voor 16+ met een
   abonnement hoort daar niet in te zitten.
   [Dwangsom onterecht opgelegd: loot boxes (Raad van State)](https://www.raadvanstate.nl/actueel/nieuws/@130206/dwangsom-onterecht-opgelegd-loot-boxes/)
5. **Uiterlijk los van effect is standaard.** Guild Wars 2: elk uiterlijk dat je ooit had komt in een kast voor je hele account, je
   kunt alles vooraf passen, en het toepassen verandert alleen het uiterlijk, niet de waarden. FFXIV: een kast voor 400 stukken en
   opgeslagen "platen" met een hele outfit. Diablo IV: opgeslagen sets, de eerste gratis. Alle drie lossen hetzelfde op: de sterkste
   combinatie ziet er anders niet uit.
   [Introducing the Wardrobe System (Guild Wars 2)](https://www.guildwars2.com/en/news/introducing-the-wardrobe-system/) ·
   [Everything you need to know about Glamour in FF14 (PC Gamer)](https://www.pcgamer.com/how-to-ffxiv-glamour-prism-dresser-quest-plate) ·
   [How to unlock transmog in Diablo 4 (PC Gamer)](https://pcgamer.com/diablo-4-unlock-transmog)
6. **Passen op jezelf, ook wat niet in de winkel ligt.** In de paskamer van Animal Crossing (Able Sisters) pas je ook kleding die
   vandaag niet in de rekken hangt. Terugverkopen levert daar een kwart van de prijs op: dat is ook de 25% van ontwerp 06.
   [Able Sisters (Nookipedia)](https://nookipedia.com/wiki/Able_Sisters)
7. **Het genre zelf.** In Torn is kleding bijna alleen uiterlijk (maskers geven wat sluipen) en komt ze uit gebeurtenissen,
   landen, buit en winkeldiefstal: verdienen is het halve plezier.
   [Clothing (Torn Wiki)](https://wiki.torn.com/wiki/Clothing)
8. **Prijzen aan het inkomen hangen, met één anker** (specialist 01-spel/04 §4.1, met UO en EVE als bron): elke put een veelvoud
   van het daginkomen, geen eigen exponent per systeem.

## 2. Toets

**Goed in ontwerp 06**: plafond met halve opbrengst (§6.2) maakt elke stap omhoog kleiner. Nagerekend, beste outfit met stukken
tot en met: Gewoon 23,8 punten · Ongewoon 34,6 · Zeldzaam 42,9 · Episch 48,1 · Legendarisch 50,5. Episch is dus +12% op Zeldzaam,
Legendarisch +5% op Episch. Ook goed: geen kisten (§6.3), geen slijtage (§6.6), passen op je eigen pop en miniaturen van jezelf
(§6.7), zeldzaamheid ook als tekst, Legendarisch niet te koop, kopen boven je rang kan niet.

**Fout of zwak**

| # | Wat | Waar | Waarom |
|---|---|---|---|
| 1 | 6 stukken worden nergens verkocht: Leesbril, Zilveren schakelketting, Snapback, Piqué polo, Zachte zwarte gympen, Medaillon met foto | 06 §6.5 tegen §7 | geen winkel heeft die stijl + zeldzaamheid + rang |
| 2 | 15 stukken alleen in de stad: de hele stijl Tactisch (12) en Nachtwacht beanie, Zwarte hoodie, Nachtwacht regenjas | 06 §6.5 (Zwarte markt) | kracht achter het lidmaatschap; Tactisch geeft "kans", het zwaarste effect (gewicht 2). Botst met koers 3.5 en met 06 §6.5 zelf |
| 3 | Legendarisch ook uit "stadmissies van High roller"; stadkoffers geven een stuk "met een kleine bonus" | 06 §6.3, 05 §442 | sterkste stukken via betalen |
| 4 | Prijs `basis × 1,38^rang` tegen inkomen `I(r) = 7.500 × 1,3^r` | 06 §6.3, 01 §1 | twee exponenten lopen uit elkaar (×3 over 20 rangen); `nice()` rondt in stappen van 5 op twee cijfers (€120 wordt €100) |
| 5 | Zeldzaamheid valt samen met stijl: Werkvolk stopt bij Ongewoon (rang 4), Straatvechter bij Zeldzaam (7), Patser heeft 9 Episch en 5 Legendarisch | catalogus.json | in het late spel dwingt "hoger is beter" iedereen naar Patser en Zakenman |
| 6 | Grachtwerk verkoopt "Werkvolk Zeldzaam en Episch", die bestaan niet | 06 §6.5 | lege winkel na rang 4 |
| 7 | Geen wisselaanbod, geen "waar te koop", geen "komt terug op" | 06 §6.5 | winkel geeft geen reden om terug te komen |
| 8 | Beste outfit mengt 5 stijlen zonder set (06 §8 punt 3-4) en er is geen uiterlijk los van effect | 06 §6 | de sterkste speler ziet eruit als een clown; botst met brief punt 5 |
| 9 | Zwarte markt in zwart geld voor Episch | 06 §6.5, 01 §8 | leden slaan ±22% witwaskosten over: verborgen geldvoordeel |
| 10 | Outfitplaatsen 1/3/6 (06 §6.8, spec. 07) tegen 2/5/10 (01 §13) | | één getal kiezen |
| 11 | Dagkist "één van" drie dingen, reeks dag 30 "een Zeldzaam kledingstuk": niet gezegd of dat toeval is | 01 §2.1 | toeval in een kist is precies het kistgevoel dat we niet willen |
| 12 | Klikspel noemt echte straten, de stad verzonnen namen (Kanaalmarkt, Maatwerk, Van Lennep) | 06 §6.5, 05-wereld/09 §3 | één naam per winkel |
| 13 | Rangvenster van een winkel ("4-13"): rang van het stuk of van de speler? | 06 §6.5 | onduidelijk voor de bouwer |

Huidige code (inventaris 05 §3.6): drie straten, kopen boven je rang met toeslag, geen verkopen, kopen trekt meteen aan. Kopen
boven je rang en meteen aantrekken gaan weg; de kast rond de pop is een goed begin voor de verzamelweergave.

## 3. Aanbevelingen

### 3.1 Regels per zeldzaamheid

| | Gewoon | Ongewoon | Zeldzaam | Episch | Legendarisch |
|---|---|---|---|---|---|
| Rand en label | grijs, "Gewoon" | groen | blauw | paars | goud |
| Rang van stukken | 0-2 | 2-5 | 7-10 | 12-15 | 16-18 |
| Netto (punten) | 2 | 3,5 | 5 | 6,5 | **6,5** (was 8) |
| Uiterlijk | effen stof, 1 kleurzone | 2 kleurzones, logo of patroon | eigen materiaal (leer, fluweel, metaal), 3 zones | materiaal + detail (borduursel, steentjes), glans in 3D | eigen snitdetail dat niets anders heeft, lichte glans of beweging in de stad, naam in je profiel |
| Effectvorm | 1 bonus, 1 nadeel | 2 bonussen, 1 nadeel | 2 bonussen, 1 nadeel | 2 bonussen, 1 nadeel | als Episch, plus een titel |
| Hoe kom je eraan | markt, startoutfit | markt, Kalverstraat | Kalverstraat, P.C. Hooftstraat, reeks dag 30 (kiezen) | P.C. Hooftstraat | alleen verdienen (3.5), in klikspel én stad |
| Prijsfactor `f` (3.2) | 0,025 | 0,075 | 0,20 | 0,60 | geen |
| Terugverkopen | 25% | 25% | 25% | 25% | kan niet |

Kern: **Legendarisch is niet sterker dan Episch**. Het verschil is uiterlijk, verhaal en wie het heeft. Wie het niet haalt, mist
niets aan kracht. En: **elke stijl krijgt minstens één stuk in elke zeldzaamheid** tot Zeldzaam, zodat ook een Werkvolk- of
Straatvechter-speler in het midden een stap heeft. Concreet bij te maken: 3 Werkvolk Zeldzaam (r7-9: werkjas van waxcotton,
Grachtwerk kisten, ringbaard-veiligheidshelm), 2 Straatvechter Zeldzaam, 1 Atleet Episch. Dat zijn 6 stukken op bestaande snitten.

### 3.2 Prijsformule en tabel

```
prijs(stuk)   = rond( f[zeldzaamheid] × I(stuk.rang) )      // I(r) = 7.500 × 1,3^r, ontwerp 01 §1
variant       = max(€50, 10% × prijs(stuk))                 // kleurvariant van een stuk dat je hebt
maatwerk      = 0,05 × I(speler.rang) per stuk               // vrije kleur (3.8), groeit mee met jou, niet met het stuk
terug         = 25% van wat je betaalde, altijd wit naar de bank
rond(p)       = p < 1000 ? op €10 : twee significante cijfers
```
Eén anker, geen eigen exponent. De prijs hangt aan de rang van het **stuk**: een oud stuk wordt vanzelf goedkoop als jij stijgt.

| r | Rang | I(r) per dag | Gewoon | Ongewoon | Zeldzaam | Episch |
|---|---|---|---|---|---|---|
| 0 | Groentje | 7.500 | **190** | 560 | 1.500 | 4.500 |
| 1 | Straatschoffie | 9.800 | **240** | 730 | 2.000 | 5.900 |
| 2 | Loopjongen | 13.000 | **320** | **950** | 2.500 | 7.600 |
| 3 | Sjacheraar | 16.000 | 410 | **1.200** | 3.300 | 9.900 |
| 4 | Dief | 21.000 | 540 | **1.600** | 4.300 | 13.000 |
| 5 | Inbreker | 28.000 | 700 | **2.100** | 5.600 | 17.000 |
| 6 | Boef | 36.000 | 910 | 2.700 | 7.200 | 22.000 |
| 7 | Ritselaar | 47.000 | 1.200 | 3.500 | **9.400** | 28.000 |
| 8 | Gangster | 61.000 | 1.500 | 4.600 | **12.000** | 37.000 |
| 9 | Handhaver | 80.000 | 2.000 | 6.000 | **16.000** | 48.000 |
| 10 | Soldaat | 100.000 | 2.600 | 7.800 | **21.000** | 62.000 |
| 11 | Luitenant | 130.000 | 3.400 | 10.000 | 27.000 | 81.000 |
| 12 | Huurmoordenaar | 170.000 | 4.400 | 13.000 | 35.000 | **100.000** |
| 13 | Kapitein | 230.000 | 5.700 | 17.000 | 45.000 | **140.000** |
| 14 | Capo | 300.000 | 7.400 | 22.000 | 59.000 | **180.000** |
| 15 | Rechterhand | 380.000 | 9.600 | 29.000 | 77.000 | **230.000** |
| 16 | Onderbaas | 500.000 | 12.000 | 37.000 | 100.000 | 300.000 |
| 17 | Schaduwbaas | 650.000 | 16.000 | 49.000 | 130.000 | 390.000 |
| 18 | Consigliere | 840.000 | 21.000 | 63.000 | 170.000 | 510.000 |
| 19 | Peetvader | 1.100.000 | 27.000 | 82.000 | 220.000 | 660.000 |

Vet = rangen waar de catalogus stukken van die zeldzaamheid heeft; de rest is de formule voor nieuwe stukken.

**Dagen spelen voor een volledige outfit** (10 plekken, goedkoopste stuk per plek van die zeldzaamheid, gedeeld door I(r) van
de rang waarop de outfit compleet is; "bij 20%" = als een vijfde van je inkomen naar kleding gaat):

| Zeldzaamheid | Compleet op rang | Ontwerp 06 nu | Dagen | Voorstel | Dagen | Bij 20% van je inkomen |
|---|---|---|---|---|---|---|
| Gewoon | 1 | €1.050 | 0,1 | €1.950 | 0,2 | 1 dag |
| Ongewoon | 4 | €8.300 | 0,4 | €13.100 | 0,6 | 3 dagen |
| Zeldzaam | 9 | €97.500 | 1,2 | €116.200 | 1,5 | 7 dagen |
| Episch | 14 | €1,22 mln | 4,1 | €1,20 mln | 4,1 | 20 dagen |

Wat dit zegt: op de rang zelf zat ontwerp 06 al dicht bij goed; het probleem is de afwijkende exponent en de beginnersstukken
die bijna niets kosten. Met het voorstel kost een Gewoon stuk op rang 0 een achtste van één volle tank (150 energie × €10):
een beginner koopt na zijn eerste sessie twee of drie stukken, naast de vier gratis startstukken. Terugverdienen (punten ≈ %
buit-equivalent): Gewoon naar Ongewoon +11 punten voor 0,6 dag (dagen terug), Ongewoon naar Zeldzaam +8 voor 1,5 dag (±2 weken),
Zeldzaam naar Episch +5 voor 4 dagen (±80 dagen). Episch is dus prestige en een put, geen belegging. De hele catalogus kost €3,8
mln, ±11% van alles wat een gratis speler tot Peetvader verdient (±€34 mln); met tweede outfits, varianten en maatwerk wordt
kleding een put van 15-20%. In het late spel dragen maatwerk (groeit met jouw rang) en de veiling (01 §9.7) de put.

### 3.3 Winkels: opzet

Regel die dekking garandeert: **de klikspelwinkels verkopen samen elk stuk** (Gewoon tot Episch, alle stijlen). Stadwinkels
voegen uiterlijk en stadfuncties toe, nooit een stuk met effect dat je in het klikspel niet kunt kopen. Rangvenster = rang van
het stuk; binnenlopen kan altijd, stukken boven je rang staan er met slotje en "vanaf rang 9 (Handhaver)" en zijn te passen.

| Winkel (klikspel / stad) | Waar | Voor | Rekken (vast) | Betalen | Extra |
|---|---|---|---|---|---|
| Albert Cuypmarkt / Kanaalmarkt | klik + stad | iedereen | alle Gewoon en Ongewoon r0-5, alle stijlen | zwart of wit | dagkraam (3.4) |
| Kalverstraat / Maatwerk (Gordel) | klik + stad | iedereen | alle Ongewoon r3-5 en Zeldzaam, alle stijlen, ook Tactisch | wit | etalage van de week |
| P.C. Hooftstraat / Boetiek Van Lennep | klik + stad | iedereen | Zeldzaam r9-10 en alle Episch, alle stijlen | wit | etalage van de week |
| Nachtmarkt, Loods 3 Waalhaven, 22-04 u | stad | VIP, HR | Dievenpak en Tactisch (zelfde stukken als in klik) | zwart, ×1,25 | namaak (3.8) |
| Grachtwerk werkwinkel, Stationskwartier | stad | VIP, HR | Werkvolk (met de nieuwe Zeldzaam) | wit | bedrukking (3.8) |
| Atelier Lupo, Domkwartier | stad | HR | Zakenman en Nachtvlinder | wit | maatwerk, 40 eigen varianten (3.8) |

×1,25 in zwart op de Nachtmarkt is gelijk aan de gemiddelde witwaskosten (01 §10), zodat zwart daar niet goedkoper is dan wit
elders. De markt mag zwart nemen zonder toeslag: daar liggen alleen stukken van € 190 tot € 2.100.

### 3.4 Wisselschema

Wat **nooit** wisselt: elk stuk met effect in zijn basiskleur (variant 0). Wie een stuk nodig heeft, vindt het altijd.
Wat wel wisselt: kleurvarianten en materialen, zonder korting en zonder aantal.

| Ritme | Wanneer | Wat | Hoeveel |
|---|---|---|---|
| Dagkraam / etalage van de dag | elke dag 05:00 (01 §1) | kleurvarianten uit de pool van die winkel | 3 per winkel |
| Etalage van de week | maandag 05:00, met de contracten | één stijl per winkel: al zijn varianten te koop, paspop in de etalage | 1 stijl |
| Seizoensvarianten | vaste data per jaar (Koningsdag, zomer, Halloween, Oud en Nieuw) | oranje, zomerlinnen, enzovoort, op bestaande stukken | komen elk jaar terug |

```js
// server, één bron, voor iedereen gelijk (spelers kunnen het met elkaar over "de kraam van vandaag" hebben)
const CYCLUS = 28;                                    // dagen
function etalage(winkel, dagNr) {
  const pool = POOL[winkel];                          // alle varianten v ≥ 1 van stukken in die winkel
  const perm = schud(pool, hash(winkel + ':' + kwartaal(dagNr)));   // vaste volgorde per kwartaal
  const n = Math.ceil(pool.length / CYCLUS), d = dagNr % CYCLUS;
  return perm.slice(d * n, d * n + n);                // elke variant precies 1× per 28 dagen
}
const weerOp = (winkel, variant, dagNr) => /* eerstvolgende dag waarop etalage() hem bevat */;
```
Tekst in beeld: "Vandaag in de kraam, tot morgen 05:00" en bij elke variant "Weer te koop op 7 januari". Een kalender per winkel
toont de komende 28 dagen. **Niet**: tikkende klokken, "nog 2 op voorraad", "bijna weg", nepkorting, "Koop nu", rode stippen die
blijven trekken. Een melding mag alleen als de speler zelf een variant op zijn verlanglijst zette ("Je zwarte Borsalino ligt er").

### 3.5 Alleen te verdienen

Elk Legendarisch stuk heeft een route in het klikspel. De stad geeft een tweede route of een eigen variant, nooit de enige.
Drempels in plaats van top-zoveel, zodat het haalbaar is voor wie volhoudt.

| Stuk (rang) | Hoe |
|---|---|
| Dievenoverall van Nachtwacht (16) | 5 sterren vakmanschap op alle kraakklussen |
| Gleufhoed van Maison Lupo (17) | hoogste reputatie bij Madame Lin (contracten) |
| Iced-out hanger (17) | 8 wijkenstrijden gewonnen als lid van de winnende familie |
| Krokodillenleren jas (17) | topklus van de week 10 keer gehaald |
| Kasjmier overjas van Maison Lupo (18) | reeks van 90 dagen (pauzedagen tellen mee) |
| Loafers van Maison Lupo (18) | hoogste reputatie bij alle drie de opdrachtgevers |
| Diamanten grill (18) | 30 van de 40 prestaties |
| Iced-out horloge (18) | Peetvader level 5 |
| Ring met zwarte diamant (18) | autoverzameling compleet |

Verder te verdienen, allemaal **keuze, geen toeval**: reeks dag 7 en de dagkist kiezen één variant uit drie die je getoond
worden; reeks dag 30 kiest één Zeldzaam stuk op of onder je rang dat je nog niet hebt; contractreputatie geeft varianten in de
kleuren van die opdrachtgever; stadkoffers (05 §442) geven een **uiterlijk** per stadsdeel (havenjas, studentensjaal,
grachtenhoed) met het effect van een bestaand Ongewoon stuk, en dat effect is ook in het klikspel te koop. De veiling (01 §9.7)
verkoopt alleen unieke uiterlijken ("1 van 1", eigen naam in de kast), zonder effect.

### 3.6 Passen, terugverkopen en de kast

- **Passen**: elk stuk en elke variant, ook boven je rang, ook wat vandaag niet in de kraam ligt, ook Legendarisch ("zo zie je
  eruit als je het verdient"). Voor, zij, achter; hele outfit passen; verschilregel uit 06 §6.7. Kopen is een tweede tik met
  prijs en de vraag "Betalen met wit (bank)?"; kopen trekt níet automatisch aan.
- **Spijtregel**: binnen 15 minuten en zolang je er geen klus mee deed, krijg je 100% terug. Daarna 25%, altijd wit.
- **Kast**: onbeperkt, geen kosten. Weergave "Verzameling": alle stukken en varianten van het spel, wat je niet hebt als
  silhouet met "Te koop: Kalverstraat" of "Weer te koop op ..." of "Verdienen: ...". Per stijl een teller (bijvoorbeeld
  Werkvolk 14/22); een stijl compleet geeft een titel, geen effect.
- **Outfits**: kies 1 / 3 / 6 (gratis / VIP / HR) of 2 / 5 / 10, maar één tabel `LID.outfits`. Ik raad 2 / 4 / 6 aan: gratis
  spelers hebben er twee nodig (klus en zaken), anders voelt het als straf.

### 3.7 Uiterlijk los van effect

```js
S.kast.toon = { hoofd: { id: 'lupohoed', v: 0 }, gezicht: null };   // null = plek verbergen; ontbreekt = zelfde als aan
Persoon.spec(persoon, aan, { situatie, toon })   // tekent toon[plek] ?? aan[plek]
Persoon.fx(aan, achtergrond)                     // leest alleen aan: effect volgt wat je echt draagt
```
Regels: alleen stukken die je bezit, alleen op dezelfde plek, gratis, geen wachttijd (de 5 minuten van 06 §6.8 gelden alleen voor
`aan`). Verbergen kan bij hoofd, gezicht, nek, handen, pols en ring. Bajes en zwemmen gaan voor. Het profiel van een ander toont
het uiterlijk; een tik op "Wat draagt hij echt" toont de stukken en effecten, zodat niemand misleid wordt. **Bij de lancering:
ja.** Het kost weinig omdat alles door `Persoon.spec` loopt (één veld erbij, één knop per plek in de kast), en zonder dit ziet de
sterkste outfit (vijf stijlen door elkaar, 06 §8) er slecht uit, precies wat brief punt 5 niet wil.

### 3.8 Wat de drie stadwinkels extra bieden (VIP en HR)

| Winkel | Extra (alleen uiterlijk of stadfunctie) |
|---|---|
| Nachtmarkt (VIP, HR) | **Namaak**: het uiterlijk van een Patser- of Zakenman-stuk dat je niet hebt, voor 10% van de prijs, zonder effect (alleen bruikbaar in `toon`). Wisselt per nacht. Verkoper vertelt geruchten over klussen. |
| Grachtwerk (VIP, HR) | **Bedrukking**: je bijnaam of familienaam op de rug van werkkleding. In de stad: in volle Werkvolk val je op bouwplaatsen en in de haven minder op (gezien-meter, 05 §10). Dat is een stadfunctie, geen klikspeleffect. |
| Atelier Lupo (HR) | **Maatwerk**: elk stuk dat je hebt in twee vrije kleuren uit de 32 stofkleuren (prijs 3.2, groeit met je rang), 40 varianten die alleen hier zijn, monogram, spiegel in 3D. |

### 3.9 Geen gokken

Vaste regel in de code en op de site: geen kledingstuk, variant of kist is te koop voor echt geld, ook niet via een tussenmunt;
het enige wat je met euro's koopt is het lidmaatschap. In het spel bestaat geen beloning met een verborgen kans: wat je kunt
krijgen staat vooraf in beeld en je kiest zelf. De onderdelen die nu nog toeval hebben (dagkist, reeks) worden keuzes (3.5).

## 4. Wat eruit kan en wat moet blijven

**Eruit**: `basis × 1,38^rang` en `nice()` in stappen van 5; netto 8 voor Legendarisch; Legendarisch uit HR-stadmissies;
stadkoffers met een eigen bonus; Tactisch en Dievenpak alleen op de Zwarte markt; kopen boven je rang (toeslag, nu in de code);
kopen trekt meteen aan; toeval in dagkist en reeks.
**Blijven**: vijf zeldzaamheden met de skinkleuren en tekst, plafond met halve opbrengst, geen slijtage, 25% terug, Legendarisch
alleen verdienen, paspop op jezelf, zes winkels met drie in de stad, kleurvarianten voor 10%.
**Erbij**: prijs als `f × I(r)`, wisselrooster met kalender, verzamelweergave, spijtregel, `toon`, maatwerk, namaak, 6 nieuwe
stukken voor de dunne stijlen, één naam per winkel in klik en stad.

## 5. Vijf beslispunten

1. **Legendarisch niet sterker dan Episch (netto 6,5), het verschil zit in uiterlijk en bron.** Advies: ja. Risico als we het
   niet doen: de sterkste stukken zijn eindspel-grind, en zolang ze ook uit HR-missies komen is het betalen voor kracht.
2. **Geen effectstuk alleen in de stad.** Advies: Tactisch en Dievenpak ook in Kalverstraat en P.C. Hooftstraat; de zes
   ontbrekende stukken op de markt en in de Kalverstraat; stadwinkels alleen uiterlijk en stadfuncties. Risico: een hele stijl
   met het zwaarste effect (kans) achter €5,99, het eerste wat een gratis speler "pay to win" noemt.
3. **Prijs = f × I(stuk.rang) met f 0,025 / 0,075 / 0,20 / 0,60.** Advies: ja, in de tabel `ECO` van ontwerp 01. Risico: de
   exponent 1,38 tegen 1,3 laat kleding op hoge rang drie keer zo duur worden als bedoeld, en bij elke bijstelling van het
   inkomen moet iemand de kleding los nalopen.
4. **Alleen varianten wisselen, effectstukken altijd te koop, rooster van 28 dagen met kalender en zonder klokken.** Advies: ja.
   Risico: zonder rooster is er geen reden om terug te komen; met wisselende effectstukken of klokken komt nepschaarste terug,
   precies waar de ACM Epic voor beboette.
5. **Uiterlijk los van effect bij de lancering** (eigen stukken, zelfde plek, gratis). Advies: ja, minstens het veld `toon` in
   het model vanaf dag één. Risico: de sterkste speler loopt er als een clown bij, en wie later bouwt moet kast, profiel en
   tekenaars opnieuw openbreken.
