# Specialist 05-4 · Utrecht: Domstad die je in één blik herkent

Advies aan de hoofdontwerper van de stadswereld. Getoetst: `05-stad-wereld.md` (1.1-1.6, 2, 9), `05-stad-kaart.svg`,
`04-stad-engine.md` (3.3, 3.5, 4, 5.3, 5.6, 5.9). In de huidige code (`public/js/stad/`) staat nog niets Utrechts; alles is nieuw.
Alle namen hieronder zijn verzonnen. Echte gebouwen dienen alleen als bron voor gevoel, maat en materiaal, nooit als tekening.

## 1. Wat de beste praktijk is

**Herkenbaarheid zit in een paar sterke dragers, niet in volledigheid.** Lynch beschrijft hoe mensen een stad onthouden met
paden, randen, wijken, knooppunten en bakens. Bij spelers werken vooral **bakens en randen** (water, spoor), en vaste
personages als ankerpunt; namen van straten onthoudt niemand. Leg bakens bij knooppunten: het baken geeft het knooppunt
gewicht, het knooppunt geeft het baken betekenis. Voor Domstad betekent dat: één toren die je overal ziet, één gracht die je
nergens anders tegenkomt (water op een andere hoogte dan de straat), één spoorlijn die de stad doorsnijdt, en een station dat je
kent omdat je er begint.

**Wat Utrecht echt Utrecht maakt (feiten uit de bronnen):**
- De werven zijn een middeleeuws havenstelsel: ±4.100 m werf langs ±2 km Oudegracht, **732 werfkelders**, **96 werftrappen**
  (gemiddeld één per ±43 m werf), **±330 lantaarns op gebeeldhouwde consoles** in de werfmuur (één per ±12 m), 43 bruggen in
  5,5 km gracht. De kelder is een **tongewelf op muurtjes van ±1 m**, loopt onder de straat door en sluit aan op de kelder van het
  huis. De straat ligt "een paar meter" boven het water. Gebruik nu: terrassen, restaurants, een bierboot die de horeca bevoorraadt.
- Bomen staan **op de werf**, 1 tot 1,5 m uit de werfmuur, zodat hun kruinen op straathoogte naast de balie hangen. Het brede
  noorden en zuiden heeft bomen, **het smalle middendeel niet**. Linde, iep, es, esdoorn, plataan.
- De Domtoren: 112 m, gotisch (1321-1382), **twee vierkante blokken met daarboven een veel lichtere lantaarn**, geen zichtbare
  steunberen. Staat los sinds een storm in 1674 het schip wegblies; het plein ertussen draagt in de bestrating de plattegrond
  van het verdwenen schip. Klokkenspel van 50 klokken.
- De fietsenstalling onder het stationsplein: 12.500 plekken op drie lagen, je **fietst erdoorheen** (eenrichting, 15 km/u), 161
  borden tonen de vrije plekken, glazen trappenhuizen steken boven het plein uit.
- Het oude hoofdpostkantoor op de Neude (Amsterdamse School, 1924): gele baksteenreliëfs, zwarte beelden in een hal met hoge
  **parabolische bogen**, twee witte leeuwen voor de deur. Achterkant aan de gracht.
- De singel is sinds 2020 weer rond: boten varen helemaal om de binnenstad; onder het winkelcentrum zie je ze door glas varen.
- Lombok: kleine arbeidershuizen van begin 1900, levendige winkelstraat met groente, bakkers en slagers op de stoep, een moskee
  aan het begin van de winkelstraat, een zaagmolen aan het water; bereikbaar door de achterkant van het station. Gered van de
  sloop voor kantoren door verzet van de bewoners.
- De Maliebaan (1637, 740 m) werd aangelegd voor studenten en is beplant met honderden linden en iepen: lange, statige laan.

**Schaal**: comprimeer de stad, niet de bakens. Het Utrechtse centrum is ±1,5 km breed, Domkwartier in het spel ±450 m (factor 3).
Huizen blijven op echte maat (4.1 engine), de toren blijft ±7 keer zo hoog als de huizen (echt 112/15, spel 95/14). Dan klopt het
gevoel van "die toren steekt overal boven uit" zonder dat de stad leeg wordt.

## 2. Toets

**Goed**: stadsdeel met eigen werk (geld, fraude, studenten); de werven met kelders op twee hoogtes als speelbaar idee; het
postkantoor als bank; startpunt op het station; fietsen als voertuig; de werfkelders als schuilplaats en sluiproute; Utrechtse
baksteenkleuren apart in het palet (engine 5.3); `steeg-utr` en `werf-utr` als eigen wegprofielen; toren altijd op LOD2.

**Fout of zwak**:
1. **Twee kaarten spreken elkaar tegen.** Engine 0.3 en 5.9: stad 2048 × 1408 met Domstad *in het midden*; wereld 1.1: 2400 × 1600
   met Domstad *noordoost*. Toren 90 m (wereld 1.2) tegen 95 m (engine 4). Werfgracht 18 m met werven van 5 m (wereld) tegen
   profiel `werf-utr` van 33 m met water 12 m en werf 4,5 m (engine 3.3). Eén maat kiezen (zie 3.3).
2. **Verkeerde torenvorm** (engine 5.9): "drie vierkante geledingen 17 → 13 → 9 m". Het herkenningsteken is juist twee vierkante
   blokken plus een **achtkantige, open lantaarn**. Drie vierkante dozen lezen als een kerktoren uit elk dorp.
3. **De Werfgracht is een rechte lijn** van 490 m (svg, x 1825). De echte gracht buigt en knikt; recht water met kades leest als
   Amsterdam of als nieuwbouw. Ook ontbreekt het verschil tussen breed (met bomen) en smal (kaal, terrassen).
4. **De toren is onzichtbaar buiten 600 m.** Met de mist uit engine 5.6 (`FogExp2`, middag 0,0026) blijft op 600 m nog 9% over,
   op 1000 m 0%. 's Nachts (0,0062) al weg op 300 m. "Zichtbaar uit de hele stad" haalt het ontwerp zo niet.
5. **Twee hoogtes passen niet in het nav-raster.** Engine 3.5 geeft per cel van 0,5 m één vloerhoogte. Onder een brug loopt de
   werf door en boven een werfkelder ligt de straat: dat zijn twee loopvlakken op dezelfde x,z. Het raster kan dat niet.
6. **Lombok ligt niet achter het spoor.** In de svg loopt het spoor langs x 1325 en valt Lombok (x 1270-2050) er bijna helemaal
   oostelijk van, met een snelwegviaduct erdoor. Het Utrechtse gevoel "door het tunneltje onder het spoor kom je in een andere
   wereld" ontbreekt; het spoor snijdt de stad niet, het ligt aan de rand.
7. **Neude ontbreekt** als plein (wel het postkantoor). Daardoor heeft het Domkwartier maar één knooppunt (Domplein).
8. **De Singel is een afgeronde rechthoek** van 25 m. Mist bolwerken, plantsoen, het water onder het winkelcentrum door.
9. **Werfkelders "bogen van 3,2 m om de 4,5 m"** (engine 5.9) is te regelmatig: elke kelder hoort bij een pand, dus breedtes
   wisselen mee met de panden (5-9 m) en de gevels in de werfmuur verschillen (deur, raam, rolluik, grote boog voor horeca).
10. **Fietsen staan alleen in een stalling.** Het ontbreekt aan fietsen tegen elke gevel, fietsstraten in rood asfalt, fietsers
    als verkeer (de echte drukte van Utrecht), bakfietsen, studenten met kratten.
11. **Pleister ontbreekt in het palet.** Utrechtse binnenstadspanden zijn voor een flink deel gepleisterd (crème, lichtgrijs,
    okergeel) op oude kernen. Alleen oranjerode baksteen maakt het te eentonig en te veel Rotterdam-wederopbouw.
12. **Echte namen**: Domtoren, Domplein, Lombok, Maliekwartier, Neude zijn bestaande namen; de opdracht vraagt verzonnen (3.9).

## 3. Aanbevelingen

### 3.1 Kaart Domstad bijstellen (binnen het kader van wereld 1.2)
- **Werfgracht** met drie knikken (in graden 0 → 18 → −30 → 10), van z 120 tot z 640, breed noordelijk deel (werf 5 m, bomen),
  smal midden (werf 3 m, geen bomen, terrassen), breed zuidelijk deel. 5 bruggen, één per ±100 m.
- **Spoor**: van het station tot z 960 naar **x 1370** schuiven en als **spoordijk van 6 m** bouwen. Lombok krijgt daarmee een
  westrand van ±100 m tussen De Vaart en de dijk (kade, markt, één huizenrij) en de rest oostelijk, verbonden door **drie
  spoortunneltjes** (fiets en voet, 4 m breed, 2,8 m hoog, tegels met graffiti, tl-licht) en één overweg met bellen. Zo snijdt het
  spoor door de wijk en wordt het tunneltje een vluchtroute die politieauto's niet nemen.
- **De Weide** (Neude-achtig plein, 90 × 60 m) op x 1700-1790, z 230-290, met de Onderbank aan de oostkant en de achterkant
  van de Onderbank aan de Werfgracht. Tweede knooppunt naast het Torenplein.
- **Singel** met drie bolwerken (puntige uitstulpingen van 40 m), plantsoen van 15-30 m breed aan de buitenkant, en een stuk
  van 80 m dat onder Hoog Kwartier doorloopt (glazen vloer erboven).
- **Zichtassen**: drie straten zo leggen dat ze recht op de toren uitkomen (vanaf het stationsplein, vanaf De Weide, vanaf de
  Malielaan). Het eerste loopje van de nieuwe speler (wereld 9, 0:45) gaat uit de zuiduitgang en ziet de toren boven de daken.

### 3.2 Per wijk

**Stationskwartier** · sfeer: spits, haast, glas en beton, mensen met koffie en rolkoffers, fietsers in golven na elke trein.

| | |
|---|---|
| Tien details | golvend wit dak · fietsers die in de stalling *naar binnen fietsen* · gele borden met groene getallen (vrije plekken) · glazen trappenhuizen op het plein · tramhalte met lange perronkap · loopbanden in het winkelcentrum · water dat onder de glazen vloer doorvaart · stadsbussen in een rij · rolkoffers en reisgeluid · kantoorgevels met nachtverlichting per verdieping |
| Gebouwtypes | **stationshal** 76 × 90 m over de sporen op +7 m, dak 18-24 m in vijf golven · **perronkappen** 190 m, 4 perrons van 10 m · **Hoog Kwartier** 120 × 80 m, 3 lagen van 4,5 m, binnenstraten 8 m met glazen kap · **kantoortorens** 2 × 45-60 m, 3,6 m per laag · **stalling** onder het plein, 3 lagen van 3 m, 1 fietsvak 0,5 × 1,8 m in dubbele rekken |
| Wegprofiel | stationsstraat 24 m: stoep 4 · tweerichtingsfietspad 4 (rood) · busbaan 2 × 3,25 · tram 6,5 (2 sporen) · stoep 3; stationsplein 120 × 60 m in grote lichte tegels |
| Palet | dak `#f0efe9` · glas `#9fb2bf` · staal `#7d848b` · beton `#bdbab2` · fietspad `#a03c30` · bord `#f2c230` met cijfer `#4ccf6a` · tl-licht `#e6f2ff` |
| Bakens | **De Golf**: laag wit dak dat in vijf ruggen over de sporen ligt, als een opgeschud laken; 's nachts een lichtstreep onder elke rug. **Drie glazen dozen** op het plein (trappenhuizen stalling), 's nachts groen verlicht. |

**Domkwartier** · sfeer: middeleeuws, warm, smal, water diep beneden, klokken, terrassen met kaarsjes, studenten en toeristen.

| | |
|---|---|
| Tien details | boomkruinen op straathoogte naast de balie · lantaarns op gebeeldhouwde consoles in de werfmuur · kelderdeuren in de muur onder je voeten · lage gewelfde bruggen met smeedijzeren leuning · werftrappen zonder leuning aan de waterkant · bierboot die langs de werf tuft · klokkenspel elk kwartier · fietsen tegen elke gevel en in de gracht · rode klinkers in visgraat · een middeleeuws stenen huis met kantelen tussen de gewone panden |
| Gebouwtypes | **werfhuis** 6-9 m breed, 15-25 m diep, 3-4 lagen + kap, begane grond 4,0, verdieping 3,2; lijstgevel 55%, tuit- of trapgevel 20%, gepleisterde lijstgevel met kroonlijst 20%, **stadskasteel** 5% (12-14 m breed, 4 lagen, kantelen, geen kap zichtbaar) · **pakhuis** 8-10 m, 4-5 lagen, luiken, hijsbalk · **steeghuis** 4-5 m, 2-3 lagen · **Onderbank** 60 × 40 m, gele baksteen, gevel 16 m, hal met parabolische bogen van 14 m · **kerkkoor** 60 × 30 m, nok 28 m |
| Wegprofiel | werf: zie 3.3 · winkelstraat 7 m gevel tot gevel, klinkers zonder stoep, paaltjes 0,8 m · steeg 3,5-5 m (bestaand `steeg-utr`) · De Weide en Torenplein in natuursteen |
| Palet | baksteen `#9a4a34` `#b0603e` `#a86a48` · pleister `#e9e0cc` `#d9d2c0` `#d8b070` · natuursteen `#b9b1a3` · werfmuur `#8e4a36` met groene aanslag `#5d6a4a` tot 0,6 m boven het water · klinkers `#8a4c3c` · werfkeien `#8d8a82` · gracht `#22302a` (groener en bruiner dan de Amsterdamse) · parasols `#e9e2d0` `#3b4a3c` `#7a2e2a` |
| Bakens | **De Wachter** (zie 3.4) · **Onderbank** op De Weide: breed geel blok met verticale banden, twee witte stenen leeuwen voor de deur · **De Hand** midden op De Weide: bronzen hand van 3,5 m die een munt omhoog houdt (verzonnen, past bij de bank) · **Weideflat**: kale kantoorflat van 48 m uit de jaren zestig aan de rand van het plein, als lelijk tegenwicht |

**Lombok** (spelnaam zie 3.9) · sfeer: volksbuurt, druk, geur van brood en kruiden, scooters, buren op de stoep, eigen regels.

| | |
|---|---|
| Tien details | groentekratten op de stoep · spoortunneltjes met tegels en graffiti · kleine huizen met gele baksteenbanden boven de ramen · hoekpanden met winkel en schuine pui · zaagmolen aan het kanaal · stellingen met fietsen in smalle straten · luifels in rood, blauw en oker · scooters met een bezorgbox · stoelen voor de deur · gekleurde lampjes boven de winkelstraat 's avonds |
| Gebouwtypes | **arbeidershuis** 5,0-5,5 m breed, 9 m diep, 2 lagen van 2,8 m + zadeldak, voordeur direct aan de stoep · **winkelpand** 6-7 m, 3 lagen, winkel 4 m hoog, luifel 1,5 m diep · **hoekpand** 3 lagen met afgeschuinde hoek · **gebedshuis** met koepel en twee slanke torens van 36 m (decor, nooit een klusplek) · **zaagmolen** stellingmolen, romp 22 m, wieken 24 m |
| Wegprofiel | woonstraat 9 m: stoep 1,5 · parkeren 1,8 · rijbaan 4,2 eenrichting · stoep 1,5; winkelstraat 14 m: stoep 3 (kratten, uitstallingen) · laden 2 · rijbaan 5 · fietsstrook 1,5 · stoep 2,5; kade langs De Vaart 14 m met markt |
| Palet | baksteen `#8f3f2e` `#7e3a2c` · banden `#e0c58a` · kozijnen wit `#f2efe6` en groen `#2f5a40` · luifels `#c0392b` `#2b6e8a` `#e3a13a` · tegels `#a8a59c` · grijze betonklinkers `#8c8a86` |
| Bakens | **koepel met twee torens** aan het begin van de winkelstraat: ronde groene koepel, twee potloodtorens met een balkonnetje, 's avonds wit verlicht; **zaagmolen** met vier wieken boven het kanaal; **spoordijk** als lange donkere wand met tunnelmonden |

**Maliekwartier** · sfeer: rijk, stil, statig, groen, studentikoos aan de kant van de universiteit, ijzeren hekken.

| | |
|---|---|
| Tien details | vier rijen linden langs de laan · grindpad in het midden · herenhuizen met bordes en voortuin · ijzeren hekken met punten · studentenhuis met vlag, bank op de stoep en fietsen in drie lagen · sterrenwachtkoepel op een bolwerk · bajes als vesting met hoektorentjes aan de singel · roeiers op de singel · bakfietsen met kinderen · koetshuis achter de villa |
| Gebouwtypes | **herenhuis** 10-16 m breed, 3 lagen van 3,6 m + mansardekap, voortuin 6 m, bordes 4 treden · **villa** 18 × 14 m op kavel 30 × 40 m · **studentenflat** 9 lagen van 2,9 m, galerij · **universiteitsgebouw** 4 lagen, binnenhof · **De Bajes** 110 × 70 m, muur 6 m, hoektorens 14 m |
| Wegprofiel | Malielaan 36 m (wereld 1.2 zegt 26): voortuin · stoep 2 · ventweg 4,5 · bomen 2 · grindpad 4 · bomen 2 · fietsstraat 7 (rood, auto te gast) · bomen 2 · grindpad 4 · bomen 2 · ventweg 4,5 · stoep 2 |
| Palet | pleister `#f1ede2` · gele baksteen `#d6b77a` · rode baksteen `#a5503a` · leien `#4a4f58` · linde `#3d6630` · grind `#cbbf9f` · hekwerk `#1f2420` |
| Bakens | **Sterrenwacht**: witte koepel op een ronde bakstenen voet op de punt van een bolwerk (uitkijkpunt); **De Bajes**: vierkant blok met vier ronde torentjes en kantelen, gele baksteen, één groot poortgebouw aan het water |

**Rijnstad** · sfeer: nieuw, netjes, glad, verveeld, bouwhekken; de stad waar je je eigen huis koopt.
Tien details: baksteen in zwart, wit en grijs naast elkaar · platte daken met zonnepanelen · wadi's met riet · speeltuinen ·
bouwhekken met doeken · pakketbusjes · kale jonge boompjes met palen · glazen balkons · een kanaal met strakke kades · torenkraan.
Rijtjeshuis 5,4 m × 10 m, 3 lagen van 2,8 m; appartementenblok 5-8 lagen; villakavel 30 × 40 m (wereld 1.2). Woonstraat 13,5 m
(bestaand `woonstraat`). Palet `#4a4644` `#c9c2b5` `#8a5a44`, hout `#a07a52`. Baken: torenkraan van 60 m (bestaand) en de
Rijnstadbrug als witte boogbrug.

### 3.3 De werven: één maat en speelbaar op twee hoogtes

Dwarsdoorsnede **gevel tot gevel 29 m** (vervangt 18 m en 33 m):

```
gevel | straat 5,5 (±0) | balie 0,25 | werfmuur ↓3,6 | werf 3-5 (−3,6) | walmuur 0,3 | water 9-11 (−4,3) | ... spiegelbeeld
```
- Werfkelder per pand: vloer −3,6, muurtjes 1,0 m, tongewelf tot −0,8 (2,8 m vrij), 5,5 m diep onder de straat plus de
  huiskelder. Gevel in de werfmuur per pand: deur 1,4 × 2,3 met raam, rolluik, of één grote boog van 3,0 × 2,6 voor horeca.
- Werftrap om de **40 m**, afwisselend links en rechts, plus aan beide kanten van elke brug; één **helling** van 1:8 per kant
  (fiets en scooter, bevoorrading). Auto's nooit op de werf.
- Lantaarn op een console om de **12 m**; **12 consoles hebben een gebeeldhouwd gezicht** (verzameling "Koppen van de werf").
- Onder een brug loopt de werf door als pad van 1,5 m door de brugboog: donker, overdekt, de beste plek om uit zicht te raken.

| Speelregel | Uitwerking |
|---|---|
| Zicht | agenten op straat zien de werf alleen binnen 8 m van de balie en niet onder bomen of bruggen; van de werf zie je de straat niet |
| Politie | geen auto's beneden; agenten nemen de trap (3 s). Bij 3+ sterren posten ze bij de trappen; de kelderdoorgang is dan je uitweg |
| Kelders | 1 op 6 is een **doorgang** naar de huiskelder en via het pand naar de straat (sluiproute, binnenruimte); 1 op 6 horeca (open, mensen); rest dicht |
| Water | sloep en rondvaartboot op −4,3; de bierboot vaart een vaste ronde en is dekking; aanleggen bij elke trap |
| Camera | op de werf zakt de bovencamera 30% en worden bomen en balies doorzichtig (engine 8.2); minikaart kleurt de werf donkerder |
| Nachtsfeer | kelderbogen gloeien `#ffaa55`, lantaarns spiegelen in het water, terrassen met waxinelichtjes |

**Techniek**: geef het nav-raster een **tweede laag alleen waar het nodig is** (cellen onder bruggen en bij kelderingangen),
als losse lijst `{cel, vloer2}` per chunk; het bovenvlak blijft de gewone laag. De kelders zelf zijn binnenruimtes (eigen scène,
engine 9), dus geen overlap in het raster. Zonder die tweede laag moet de werf bij elke brug stoppen en dat breekt de route.

### 3.4 De Wachter (toren) in woorden en getallen
- Onderblok vierkant 16 × 16 m tot 44 m, met een **doorgang** van 6 m breed en 9 m hoog onder door; spitsboogvensters in twee
  rijen; lisenen (platte verticale banden) in plaats van steunberen; kroonlijst met borstwering en kleine hoektorentjes.
- Middenblok vierkant 12,5 × 12,5 m tot 68 m, grote galmgaten met spitsboog, klokken zichtbaar in tegenlicht.
- **Achtkantige open lantaarn** van 9 m doorsnee tot 90 m, slanke spitsbogen waar je doorheen kijkt; spits met kruis tot 95 m.
- Natuursteen lichtgeel-grijs `#a9a08a`, schaduwkant `#6e6a5e`, wijzerplaat blauw `#2a3a6a` met goud.
- Silhouet: van ver een **brede voet, een smaller midden en een kantige, lichte kroon**; anders dan de spitse kerktoren van de Gordel
  en de glazen Maastoren. Alles samen ±3.200 driehoeken op LOD2.
- Zichtbaarheid: bakens krijgen **mist × 0,2**. Dan blijft er overdag 76% over op 1000 m en 54% op 1500 m (nu 0%); 's nachts
  krijgt de toren onderlicht (emissie op de onderste 40 m) en een gloeiende lantaarn, zodat hij ook in donker te vinden is.
- Torenplein: het verdwenen kerkschip als **donkere stenen omtrek** in de lichte bestrating (60 × 30 m), het koor 50 m verder.
- Geluid: klokkenspel elk kwartier, een uur slaat de grote klok. Speltijd zonder HUD te horen.

### 3.5 Materiaal, bestrating, licht
- Baksteenmaat in de textuur: **kloostermop 28 × 13 × 8 cm** (4,5 texel bij 16/m) voor werfmuren, toren-omgeving en
  stadskastelen; **waalformaat 21 × 10 × 5** (3,4 texel) voor gewone panden. Het verschil is op 450 spelpixels zichtbaar.
- Bestrating: binnenstad rode gebakken klinkers in visgraat; werf grijze keien; pleinen lichte natuursteen; station grote betontegels;
  Lombok grijze betonklinkers en stoeptegels 30 × 30; overal rode fietspaden.
- Licht: lantaarns in Domstad `#ffaa55` (warmer dan de 2700 K van de rest), op 4,5 m aan de gevel of op consoles; geen hoge masten
  in de binnenstad. **Lichtkunst**: 8 verlichte kunstwerken die alleen 's nachts aan gaan (gevel, brug, toren, tunneltje) als
  verzameling "Lichtroute", met een eigen uitkijkpunt.

### 3.6 Fietsen en studenten als levende laag
- Instanced fietsen: tegen gevels 1 per 1,2 m gevel in Domkwartier en Lombok, 1 per 3 m elders; nietjes bij elke winkel; 8 fietsen
  in het water bij elke brug (vissen: "een fiets" bestaat al in 4.6).
- Fietsverkeer: in Domstad is 45% van het verkeer fiets, in de spits na elke trein een golf van 30 fietsers uit de stalling.
- Studentenhuizen: 1 op 12 panden in Domkwartier en Malie, herkenbaar aan vlag of laken uit het raam, bank op de stoep, kratten.
  Plek voor de klussen `telefoon` en `tickets` en voor gebeurtenis "feest op een dak".

### 3.7 Gebeurtenissen die alleen in Domstad passen
Bierboot blokkeert de werf (30 s), fietsendief bij de stalling (tackelen), overweg dicht (wachten of tunnel), studentenoptocht
met een ton op een kar (dekking), rondvaartboot met toeristen (zakkenrollen vanaf de werf), markt op de kade op zaterdag.

### 3.8 Plekken uit wereld 2.1 die beter kunnen
Onderbank: aan De Weide, achterdeur op de werf (kraakroute). Politiebureau: niet in Stationskwartier maar aan de singel
(waterkant geeft een tweede vluchtweg). Universiteit en bibliotheek: in Malie aan de laan, met de studentenflat erachter.
Werfkelder nr. 9 (De Kelderbank): onder het smalle middendeel, ingang onder een brug.

### 3.9 Namen
| Echt | Spel (voorstel) | Opmerking |
|---|---|---|
| Domtoren / Domplein | **De Wachter** / **Torenplein** | Domstad als stadsdeelnaam kan blijven, dat is geen plek |
| Oudegracht | Werfgracht (bestaand) | goed |
| Neude | **De Weide** | nieuw plein |
| Hoog Catharijne | Hoog Kwartier (bestaand) | goed |
| Lombok | **Soendabuurt** of **Kanaalbuurt** | als de eigenaar aardrijkskundige namen toestaat (wereld, vraag 2) mag Lombok blijven |
| Maliebaan | Malielaan (bestaand) | goed |
| Catharijnesingel | De Singel | goed |

## 4. Wat eruit kan en wat moet blijven
**Blijven**: werven met kelders, de toren als baken, Domstation als start, Onderbank in een postkantoorachtig gebouw, fietsen,
studenten, Lombok als volksbuurt met markt, de Singel, Rijnstad als plek voor je eigen huis.
**Eruit of anders**: de rechte Werfgracht; de toren met drie vierkante geledingen; het snelwegviaduct midden door Lombok (verleg
naar de zuidrand op z 880-900, met onder het viaduct garages en een skateveld); de rechthoekige singel; de vaste kelderboog
om de 4,5 m; overal dezelfde baksteen zonder pleister. Ook de echte namen, tenzij de eigenaar anders beslist.

## 5. Vijf beslispunten
1. **Eén kaart.** Advies: de kaart van wereld 1.1 (2400 × 1600, Domstad noordoost) is leidend; engine 0.3 en 5.9 aanpassen.
   Risico als we het niet doen: bouwers maken twee verschillende steden en de chunks kloppen niet met de plekken.
2. **Torenvorm en zicht.** Advies: twee vierkante blokken plus achtkantige lantaarn, 95 m, mist × 0,2 voor bakens.
   Risico: een generieke kerktoren die je buiten 600 m niet ziet, en dan is "dit is Utrecht" weg.
3. **Werf 29 m met tweede navlaag.** Advies: profiel uit 3.3 en een dunne tweede laag in het nav-raster onder bruggen.
   Risico: de werf stopt bij elke brug, de sluiproutes vallen weg en de werven worden decor in plaats van spel.
4. **Spoor door de stad.** Advies: spoordijk op x 1370 met drie tunneltjes en een overweg; Lombok aan beide kanten.
   Risico: het spoor ligt aan de rand, Lombok voelt als een gewone wijk en de beste vluchtroutes van Domstad ontbreken.
5. **Namen.** Advies: verzonnen namen uit 3.9, met de vraag aan de eigenaar of Lombok mag blijven.
   Risico: een bestaand gebouw of plein met echte naam nodigt uit tot een-op-een namaken, en dat wil de eigenaar niet.

## Bronnen
- Gemeente Utrecht, *Werk aan de werf* (publieksbrochure 2008): https://erfgoed.utrecht.nl/fileadmin/uploads/documenten/zz-erfgoed/publicaties/folders-cultuurhistorie/Publieksbrochure_Werk_aan_de_werf_december_2008_NL_1_.pdf
- Gemeente Utrecht, *Herstel werven*: https://www.utrecht.nl/wonen-en-leven/bouwprojecten-en-stedelijke-ontwikkeling/bouwprojecten/binnenstad/herstel-werven
- Gemeente Utrecht, *Rapport cultuurhistorie bomen langs de Utrechtse grachten*: https://erfgoed.utrecht.nl/fileadmin/uploads/documenten/zz-erfgoed/publicaties/rapporten-cultuurhistorie/rapport-cultuurhistorie-bomen-langs-de-utrechtse-grachten.pdf
- Wikipedia, *Dom Tower of Utrecht*: https://en.wikipedia.org/wiki/Dom_Tower_of_Utrecht
- Wikipedia, *Oudegracht*: https://en.wikipedia.org/wiki/Oudegracht
- Wikipedia, *Utrecht Post Office*: https://en.wikipedia.org/wiki/Utrecht_Post_Office
- Wikipedia, *Catharijnesingel*: https://en.wikipedia.org/wiki/Catharijnesingel
- Gemeente Utrecht, *Bicycle parking Stationsplein, largest in the world*: https://www.utrecht.nl/city-of-utrecht/mobility/cycling/bicycle-parking/bicycle-parking-stationsplein/bicycle-parking-stationsplein-utrecht-largest-in-the-world/
- Visit Utrecht Region, *The Lombok district*: https://www.visitutrechtregion.com/en/locations/854147988/lombok
- DUIC, *Catharijne op een kantelpunt: de redding van Lombok*: https://www.duic.nl/algemeen/catharijne-op-een-kantelpunt-de-redding-van-lombok/
- DUIC, *Straatnamen in Utrecht: waar komt de naam Maliebaan vandaan?*: https://www.duic.nl/algemeen/straatnamen-in-utrecht-waar-komt-de-naam-maliebaan-vandaan/
- Game Developer, *Realism and legibility in open world level design*: https://gamedeveloper.com/design/realism-and-legibility-in-open-world-level-design
- Wellesley, *The Image of the Open World Game*: https://cs.wellesley.edu/~pmwh/mvmap/papers/open_world_elements/open_world_elements.html
