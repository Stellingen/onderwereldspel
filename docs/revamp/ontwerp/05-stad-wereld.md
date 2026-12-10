# 05 · Pixelstad: de wereld en het spel in de stad (versie 2)

Ontwerp van wat er in de nieuwe Pixelstad (`/stad`) staat en wat je er doet. Engine, tekenwerk en prestaties staan in 04; wat
een klus is en wat hij oplevert staat in 01. Kaartschets: `05-stad-kaart.svg` (1 eenheid = 1 m). Onderbouwing van elke keuze:
`bespreking/05-stad-wereld.md` en de tien adviezen in `specialisten/05-stad-wereld/`.

## Wijzigingen in versie 2

1. Kaart 2048 × 1536 m (16 × 12 chunks) als L; Ring langs de zuidrand van de Soendabuurt; spoordijk door de wijk.
2. Amsterdams deel met vier halve ringen rond Centraal, de Amel, geen torens in het grachtzicht. Utrechts deel met De Wachter
   (achtkantige lantaarn) en werven op twee hoogtes. Rotterdams deel met de Graanbuurt als volkswijk en watertaxi's.
3. Alle plaatsnamen verzonnen (§1.9). Rivieren tellen als aardrijkskunde.
4. Geen stadsfactor, geen lidbonus, geen percentages in geld. Buit per energiepunt is in de stad gelijk aan het klikspel.
5. De 60 klussen van 01 op 8 motoren in plaats van 72 klussen in 19 vormen. 12 huurmoordcontracten, 12 Kroonklussen.
6. Eén telling plekken: VIP 58 met een deur (35 interieurs, 23 hallen), High roller 68 plus 6 achterkamers, 2 reis-sets.
7. Bewoners 49 in twee lagen plus 42 buren; gedrag in drie lagen; één prikkelbus.
8. Gezocht = hitte van 01; in de stad een aparte jacht. Tabel per ster, kenmerken, politie altijd langzamer dan je sprint.
9. HUD dynamisch, alles bovenin, actieknop met zichtbare voorrang, 8 apps.
10. High roller volledig bij de lancering, etalageregel, proefrit en proefweek, afloop zonder verlies.
11. Eén dagelijkse lijst (dagdoelen van 01), wijkaanval, tijdrit, maandlaag vanaf update 1. Respect zakt niet meer per dag.
12. Verhaalmissies leveren XP en iets blijvends, geen geld.
13. Omvang opnieuw geteld: lancering 421 bd, update 1 47 bd, later 83 bd.

**Kern in vijf regels**
1. De stad is het grote spel voor leden; het klikspel is de snelle manier. Alles wat geld oplevert kost energie, in beide even veel.
2. Altijd één doel in beeld. Wie niets kiest, krijgt een voorstel binnen 400 m.
3. Elke deur leidt naar binnen of is geen deur. Het klikspelscherm valt nooit over de wereld.
4. Elke klus speelt op een plek die bij de naam past, op een motor die bij de klus past. Goed spelen loont via de score.
5. High roller ziet zichtbaar meer: 10 eigen plekken, 6 achterkamers, lijn D, 12 Kroonklussen, eigen voertuigen.

**Eén telling**

| Wat | Aantal |
|---|---|
| Kaart | 2048 × 1536 m, 192 chunks, 3 stadsdelen, 14 wijken, 3 buurten met eigen stijl, Polderveld en Privéhaven voor HR |
| Plekken met een deur | VIP 58 (35 interieurs, 23 hallen); HR 68 plus 6 achterkamers; 2 reis-sets |
| Klussen | 60 (01) op 8 motoren; HR plus 12 Kroonklussen; 12 huurmoordcontracten; familiemissies van 01 |
| Verhaalmissies | 32: lijnen A (8), B (7), C (7), finale (2) voor VIP en HR; lijn D (8) voor HR |
| Bewoners | 49 vaste (21 hoofdpersonages, 28 wijkfiguren) en 42 buren |
| Te vinden | 36 koffers, 12 geheimen (24 na update 1), 9 uitkijkpunten, 18 vissoorten, 30 tagmuren |

## 1. De kaart

### 1.1 Opbouw

Kaart van **2048 × 1536 m** (16 × 12 chunks `c_00_00` t/m `c_15_11`). De buitenrand ligt vast: water in het westen en zuiden,
het Y in het noorden, een dijk in het oosten. Geen onzichtbare muren. Uitbreiden gebeurt binnen de rand achter bouwhekken (§1.8).

| Stadsdeel | Lijkt op | Ligging | Bouw en kleur | Soort werk |
|---|---|---|---|---|
| **Grachtengordel** | Amsterdam | noordwest, x 0-1024, z 0-656 | smalle bakstenen panden (5,5-8 m, 4-5 lagen), trap-, tuit-, hals-, klok- en lijstgevels, hoge stoepen, bruggetjes met lampjes, woonboten | kunst, luxe, casino, nachtleven |
| **Domstad** | Utrecht | noordoost, x 1064-2048, z 0-952, plus de kavels van Rijnstad-Zuid | rode en okergele baksteen met pleister, werven 3,6 m onder de straat, De Wachter, fietsen overal | geld, fraude, studenten, je eigen huis |
| **Maashaven** | Rotterdam | zuid, x 0-1408 boven de Maas en x 0-1424 eronder | lichtgele wederopbouw, beton, glas, torens aan het water, kranen, portiekwoningen | smokkel, transport, havenmacht |

### 1.2 Wijken

Kaders afgerond op 16 m; de echte grens volgt straten en water.

| Wijk | Stadsdeel | Kader (m) | ha | Sfeer | Herkenning | Straten en water |
|---|---|---|---|---|---|---|
| Overkant | Gracht. | 0-1024 × 0-112 | 11 | oude werf, kraakpanden, kunst | Kraanhotel, loodsen met graffiti, filmhuis | kade 12 m; west achter bouwhekken (§1.8) |
| Lichtkwartier | Gracht. | binnen de Binnensingel, Centraal, oude dokken x 960-1024 | 10 | druk, oud, neon in stegen | Centraal met twee torens, Damplein met Paleis, Tolpoort | stegen 1,8-3 m, burgwallen 15 m, Stationsrak 27 m |
| De Gordel | Gracht. | de ringen, de Amel, Lindenpark en Museumplein; buurt De Tuinen (x 0-240, z 208-480) | 26 | rustig, rijk, water | Noorderkerktoren, Smalle Brug, Stadsmuseum | `gracht-ams` 38-46 m, water 1,5 m onder straatpeil |
| De Zuidkant | Gracht. | x 900-1024, z 440-656 en de Lange Markt (z 585-650) | 10 | markt in het noorden, glas en geld tegen de Ring | Atrium 90 m, tweelingtorens 105 m, Casino Royaal | laan 36,5 m, Lange Markt 14 m |
| Stationskwartier | Domstad | 1064-1344 × 96-544 | 15 | spits, glas, rolkoffers | De Golf (stationsdak), Hoog Kwartier, glazen dozen van de stalling | stationsstraat 24 m |
| Domkwartier | Domstad | 1344-1728 × 96-544 | 17 | middeleeuws, werven, klokken | De Wachter, Torenplein, De Weide, Onderbank | werf 29 m (§1.5), stegen 3,5-5 m, Singel 25 m met bolwerken |
| Laankwartier | Domstad | 1728-2048 × 0-544 en 1344-1728 × 0-96 | 21 | statig, groen, studenten | Lange Laan met vier rijen linden, De Bajes, sterrenwacht | laan 36 m |
| Soendabuurt | Domstad | 1064-1728 × 544-800 | 17 | volksbuurt, markt, scooters | Kanaalmarkt, spoordijk met tunneltjes, koepel met twee torens, zaagmolen | woonstraat 9 m, winkelstraat 14 m |
| Rijnstad | Domstad | 1728-2048 × 544-952; kavels 1440-2048 × 1048-1344 | 12 + 16 | nieuwbouw, villa's aan het water | torenkraan 60 m, Rijnstadbrug | `woonstraat` 13,5 m, villakavels 30 × 40 |
| Delfshoek | Maash. | 0-352 × 688-928 | 8 | het oude havendorp | Molen De Hoop, Parkmast | kade 6 m, haventje 30 m |
| Blaakhaven | Maash. | 352-1064 × 688-928 en 1064-1408 × 800-928 | 20 | breed, licht, modern met littekens | De Etensboog, De Dobbelstenen, Blaakse Kom, Maasstation | Maasboulevard 39 m, Hofsingel 52 m, Schildersstraat 14 m |
| Wielhaven | Maash. | 0-512 × 1072-1536 | 24 | containers, kranen | 6 containerkranen, drie bekkens 48 × 300 m | havenweg 16 m |
| Kop van de Maas | Maash. | 512-832 × 1072-1536 | 15 | nieuw geld op een oude pier | Kaaitoren 140 m, Reigerbrug, Hotel Holland | pierlaan 24 m, kade 17,5 m |
| De Haak | Maash. | 832-1408 × 1072-1536; buurt Graanbuurt in het zuiden (z 1344-1536) | 27 | zeemanswijk en Zuid | De Vuurtoren, stoomschip Maasland, Maasstadion, metro op palen | straat 10 m, marktplein 180 × 20 m |
| *Polderveld* (HR) | Domstad | 1440-2048 × 1344-1536 | 12 | privévliegveld | verkeerstoren, hangars | baan 560 m op z 1480, decor buiten de rand |
| *Privéhaven* (HR) | Maash. | 560-670 × 1076-1126 | 0,5 | jachthaven met slagboom | jacht De Zwaluw | steigers 3 m |

**Water**: het Y (96 m, lichte nevel op de overkant), De Vaart (40 m), de Maas (144 m tot de Ringbrug, daarna 96 m met
uiterwaarden), vier halve grachtenringen en de Amel (45 m), Werfgracht (water 9-11 m), Singel (25 m), havenbekkens (48 m).

### 1.3 De drie stadsdelen in het kort

**Grachtengordel.** Middelpunt van de ringen is Centraal (600, 208). Binnensingel r 120 (water 20), Regentengracht r 195 (24),
Koningsgracht r 270 (28), Gravengracht r 345 (24). Spaken om de 70-90 m, één met tram (Poortstraat). De Amel komt bij de Ring
(880, 656) binnen en raakt de Binnensingel bij de Tolpoort (706, 264). Damplein (100 × 70 m) aan de Stationsrak.
**Zichtlijnregel**: binnen de Gravengracht niets hoger dan 25 m behalve vier kerktorens en het Paleis; torens alleen in de
zuidoosthoek, hooguit 105 m, getoetst met een zichtkegel vanaf elk grachtvak (`controleer.js`). Gevelverdeling per buurt en
de bouwregels (hoge stoep met hekje en souterrain, voorover 1-2%, 12% scheef, ramen naar boven lager, leven aan de gevel)
volgen specialist Amsterdam §3.4. ±60 woonboten, bruglampjes om de 0,5 m, fietsen bij elke brug, iepen boven het water.

**Domstad.** De Wachter op (1600, 380), 95 m (§1.6). De Werfgracht loopt met drie knikken van z 100 tot 540, breed met bomen
op de werf, smal in het midden met terrassen. De Weide (90 × 60 m) met de Onderbank aan de oostkant. De Singel met drie
bolwerken en een stuk van 80 m onder Hoog Kwartier. Spoor vanaf Domstation (x 1085-1135, z 352-512) als dijk van 6 m op
x 1170 door de Soendabuurt, met drie tunneltjes (4 × 2,8 m, fiets en voet) en één overweg. Fietsen: 1 per 1,2 m gevel in de
binnenstad, fietsers 45% van het verkeer, een golf van 30 na elke trein. Pleister naast baksteen (specialist Utrecht §3.2).

**Maashaven.** Wederopbouw in lichtgele baksteen met witte vloerbanden en doorlopende luifels; vier torenstijlen (stapel,
scheef, slank, noordoever) en de wederopbouwstijlen (winkelstrook, galerijflat, woonschijf, portiek) in `stijlen.json`
(specialist Rotterdam §3.3). Delfshoek laag, breed en rommelig, zonder trapgevels. Graanbuurt met portiekblokken, markt onder
de metro op palen en het stadion. Nacht: rode obstakellichten op alles boven 60 m, haven natriumoranje.

### 1.4 Verbindingen

| Soort | Naam | Waar | Wat erover gaat |
|---|---|---|---|
| Snelweg | De Ring | z 656-688 van x 0 tot De Vaart, langs de zuidrand van de Soendabuurt (z 784-816), dan op x 1408-1440 naar het zuiden | 2×2, 90 km/u; verhoogd tot De Vaart met een onderdoorgang om de 160 m |
| Over de Maas | Reigerbrug (x 736, pyloon 96 m), Rode Brug (x 1000), De Takel (x 1200, spoor en voet, gaat soms 90 s omhoog), Ringbrug (x 1424), Rijnstadbrug (x 1850) | | elke brug een eigen vorm en kleur |
| Tunnels | Maasbuis (x 250, Delfshoek ↔ Wielhaven), Y-tunnel (x 990, Lichtkwartier ↔ Overkant) | | auto's, en elk een buis voor fiets en voet |
| Over De Vaart | Noordbrug (z 60), Spoorbrug (z 200), Stationsbrug (z 420), Vaartbrug (z 620, fiets en voet), Ring | | |
| Spoor | De Sprinter | Centraal → Domstation → Maasstation → De Takel → Polderveld | snelreizen (§8) |
| Veer | 2 ponten | Centraal ↔ Overkant op x 400 en x 900 | gratis, om de 60 s, oversteek 25 s |
| Watertaxi | 8 steigers | Delfshoek, Parkmast, Blaakse Kom, Hotel Holland, Privéhaven, De Haak, Wielhaven, Rijnoever | op afroep, 20-40 s (§8) |
| Metro | op palen | Maasstation → onder de Maas → Graanbuurt → Kop van de Maas | decor bij de lancering |

**Knelpunten**: elk stadsdeel heeft minstens drie uitgangen, twee te voet. Nooit alles dicht: hooguit één open brug per
stadsdeel tegelijk, en bij 5 sterren blijft één sluiproute (werfkelders, Maasbuis-buis, sloep).

### 1.5 De werf: speelbaar op twee hoogtes

Doorsnede gevel tot gevel 29 m: straat 5,5 (±0) · balie 0,25 · werfmuur · werf 3-5 m (−3,6) · walmuur · water 9-11 m (−4,3) ·
spiegelbeeld. Werfkelder per pand: vloer −3,6, tongewelf tot −0,8, breedte volgt het pand (5-9 m). Werftrap om de 40 m en aan
weerszijden van elke brug; per kant één helling 1:8 voor fiets en scooter. Lantaarn op een console om de 12 m. Onder elke brug
loopt de werf door als pad van 1,5 m. Het nav-raster krijgt daar een tweede laag (04 §3.5).

| Regel | Uitwerking |
|---|---|
| Zicht | agenten op straat zien de werf alleen binnen 8 m van de balie en niet onder bomen of bruggen |
| Politie | geen auto's beneden; agenten nemen de trap (3 s); bij 3+ sterren posten ze bij de trappen |
| Kelders | 1 op 6 is een doorgang naar het pand en de straat, 1 op 6 is horeca, de rest is dicht (geen deur) |
| Water | sloep en rondvaartboot op −4,3; de bierboot vaart een vaste ronde en is dekking |

### 1.6 Bakens en zicht

| Stadsdeel | Groot, bijna overal zichtbaar | Middel, één per wijk |
|---|---|---|
| Grachtengordel | Noorderkerktoren 80 m (vierkante voet, drie achtkantige lantaarns, kroon als een schip) | Kraanhotel · Centraal · Atrium 90 m · Smalle Brug |
| Domstad | De Wachter 95 m: onderblok 16 × 16 tot 44 m met doorgang, middenblok 12,5 × 12,5 tot 68 m, achtkantige open lantaarn tot 90 m, spits tot 95 m | De Golf · koepel van De Bajes · koepel met twee torens · torenkraan 60 m |
| Maashaven | Kaaitoren 140 m (glazen kroon) | Molen De Hoop · De Etensboog · 6 gele kranen · Maasstadion · Reigerbrug (pyloon 96 m, geknikte omgekeerde V) |

- **Bakenmist** 0,25 × de stadsmist: overdag op 1 km 34% mist, op 1,5 km 61%. Lampen op bakens hooguit 50% mist. Elk groot
  baken heeft een eigen nachtlicht.
- **Weenie-straten**: Stationsstraat recht op De Wachter, Stationsrak op het Damplein met de Noorderkerk erachter, Maasboulevard
  met de pyloon in het verlengde.
- **Toets**: `controleer.js` schiet per 32 m loopbaar vak een straal naar de drie grote bakens; minder dan 85% met zicht op één
  ervan is een waarschuwing (stegen en werven uitgezonderd). De minikaart toont de drie grote bakens altijd als icoon aan de rand.

### 1.7 Dichtheid, snelheid en looptijden

**Snelheden** (gelijk aan 04 §7): lopen 2,0 · rennen 5,5 · sprint 7,5 m/s met 12 s adem · fiets 7 · scooter 12 · auto in de stad
gemiddeld 11 · Ring 25. De kaart oversteken (2 km) kost te voet ±17 minuten, met de auto ±3.

**Kernen.** Elke wijk heeft één kern van ±250 × 250 m met 70% van de inhoud; daarbuiten stille straten.

| Norm (getoetst per kern in `controleer.js`) | In een kern | Buiten een kern |
|---|---|---|
| Deuren (interieur of hal) | ≥ 4 | |
| Kleine dingen (bankje, automaat, kraam, kar, tagmuur, visstek, persoon met rol) per 100 m stoep | ≥ 2 | ≥ 0,7 |
| Langste route zonder iets om op E te drukken | 80 m | 200 m |
| Doelen in zicht | 2-3 | 1 |
| Voetgangers per 100 m stoep overdag | 6-10 | 1-3 |
| Verborgen hoekjes (altijd met beloning) | 2 | 1 per 10 ha |

| Rit | Doel |
|---|---|
| Perron → Het Gat | 180 m, 90 s lopen |
| Binnen een kern | ≤ 120 m |
| Het Gat → Onderbank of Casino Royaal | ≤ 90 s fiets |
| Het Gat → Café De Vuurtoren | ≤ 90 s auto |
| Overkant ↔ Polderveld | ≤ 3,5 min auto, of trein + 1 min |

"Klussen in de buurt" en "Wat nu?" stellen alleen iets binnen 400 m voor; een verhaalmissie mag over de hele kaart.

### 1.8 Waar de speler begint, en wat nog dicht is

- **Nieuwe speler**: perron 2 van Domstation (1110, 430). Het Gat staat op (1140, 600), 90 m van de zuiduitgang, tussen De Vaart
  en de spoordijk. Kanaalmarkt, Yilmaz, Apotheek, De Bokszak en Rooie Ron binnen 120 m.
- **Terugkerende speler**: waar hij het laatst veilig was, met één kaartje "Terwijl je weg was" en één knop "Verder".
- **Na de cel**: voor De Bajes. **Na het ziekenhuis**: in het dichtstbijzijnde van de drie.
- **Bouwhekken binnen de rand**: rangeerterrein Stationskwartier noord (update 1: remise, tramstart, 2 plekken) en Overkant-west
  (later: werfterrein). In de wereld een bouwplaats met hekken en kranen; over het hek klimmen mag en levert soms een koffer op.
  Geen tekst "nog niet". Rijnstad-Zuid groeit bij aankoop. Polderveld is voor VIP dicht; het platform alleen in klus `privejet`.

### 1.9 Namen

Alle plekken, wijken, straten, bruggen en gebouwen zijn verzonnen. Rivieren (de Maas) zijn aardrijkskunde. De stadsdeelnamen
Grachtengordel, Domstad en Maashaven blijven als namen van een deel van een verzonnen stad (zie Vragen).

Het Y · de Amel · Noorderkerktoren · Tolpoort · De Tuinen · Lindenpark · Lange Markt · Stationsrak · Schapenstraat ·
Regentengracht, Koningsgracht, Gravengracht · Smalle Brug · Y-tunnel · De Wachter · Torenplein · De Weide · Werfgracht ·
Soendabuurt · Laankwartier en Lange Laan · Kaaitoren · Reigerbrug · De Takel · Maasbuis · De Etensboog · De Dobbelstenen ·
Blaakse Kom met het Witte Torentje · Wielhaven · Delfshoek · De Haak · Graanbuurt · Parkmast · Schildersstraat · Hofsingel.
Geen merken op gevels, trams, auto's of reclame. Geen zinnen van voorbijgangers die naar echte plekken vragen.

## 2. Gebouwen en plekken

**Drie niveaus** (specialist interieurs §3.1):
- **Interieur**: meerdere ruimtes, mensen, missies. Eigen scène, sas van 2-3 m bij de deur, overgang ≤ 1,0 s (04 §9).
- **Hal**: één ruimte van 5 × 4 tot 8 × 6 m met één functieplek. In de chunk zelf gebouwd achter een glazen pui; voorgevel en dak
  ditheren weg als je binnenloopt. Geen scènewissel.
- **Kraam of loket**: toonbank aan de gevel of op straat, geen deur.

**Regel**: een plek wordt een interieur als er een missie binnen speelt, als je jezelf de kernhandeling ziet doen, als het van
jou is, of als het een uithangbord voor HR is. Anders een hal. Een deur leidt altijd naar een bestaand interieur of een hal; hij
kan dicht zijn met één regel uitleg (rang met voortgang, openingstijd, "Alleen voor High roller"). Een gevel zonder ingang heeft
geen deur en geen actie. Van de deur naar de functieplek is hooguit 6 m.

Openingstijden in speltijd (§5.4). De zichtbare klok is speltijd; dagdoelen en kalender volgen de echte tijd.

### 2.1 Plekken voor VIP en High roller (35 interieurs, 23 hallen)

I = interieur, H = hal, K = kraam, B = buiten of overdekt buitendeel zonder deur.

| Plek | Wijk | Soort | Wat je er doet | Klussen en verhaal |
|---|---|---|---|---|
| Domstation en Hoog Kwartier | Stationskw. | B | trein, kluisjes, fietsenstalling op drie lagen | `fiets`, ransomware (geld ophalen) |
| Drogist Hoog Kwartier | Stationskw. | I | winkelen | `winkeldief` |
| Parkeergarage Hoog Kwartier | Stationskw. | B | | `autokraak` |
| Politiebureau aan de Singel | Stationskw. | I | borg, inbeslagname terug, verhoor, 4 cellen | C7 |
| Grachtwerk werkwinkel | Stationskw. | H | werkkleding | |
| Garageboxen | Stationskw. | B | box huren als opslag | `webshop` (box als kantoor) |
| Café Het Gat (held) | Soendabuurt | I | Ome Joop, klussenbord, bar van Dirk, achterkamer na A8, bovenzaal (HR) | lijn A |
| Kanaalmarkt | Soendabuurt | K | Rooie Ron, eten, marktkraam kleding | A1, `hoimam` |
| Buurtsuper Yilmaz | Soendabuurt | H | boodschappen (gezondheid) | wijkronde |
| Apotheek De Gaper | Soendabuurt | I | verband | `apotheek` |
| Sportschool De Bokszak | Soendabuurt | H | training Conditie en Kracht | |
| Kapsalon Soendabuurt | Soendabuurt | H | kapper | |
| Kamer in de Soendabuurt | Soendabuurt | I (woning S) | eerste woning | |
| Onderbank hoofdkantoor (held) | Domkwartier | I | loket, adviseur, koersbord, kluiskelder, privékamer (HR) | C6 |
| Werfkelders | Domkwartier | I | schuilplaats, sluiproutes, pokerkelder | `pokerkelder`, A4, D5 |
| Notaris De Sleutel | Domkwartier | H | panden, woningen, zaken kopen en verkopen | |
| Stadhuis | Domkwartier | I | | `aanbesteding` |
| Paleis van Justitie | Domkwartier | H | Fatima, zittingen | `rechter` (start) |
| Beurs aan De Weide | Domkwartier | I | koersbord, training Handel | `voorkennis` |
| De Bajes (held) | Laankwartier | I | cel, bajeswerk, ontsnappen | |
| Ziekenhuis Sint-Anna | Laankwartier | H | herstel | |
| Universiteit | Laankwartier | H | training Charisma, computerzaal | `verzekeraar` |
| Studentenflat | Laankwartier | H | | `tickets` |
| Familiehuis | Laankwartier | H | familie (01 §11) | familiemissies |
| Atletiekbaan | Laankwartier | B | training Behendigheid, start tijdrit | |
| Villa aan de Rijnoever | Rijnstad | I (woning L) | villa kopen | `villa` (andere villa, zelfde indeling gespiegeld) |
| Rijtjeshuis Rijnstad | Rijnstad | I (woning M) | huis kopen | |
| Bouwplaats De Kraan | Rijnstad | B | | `koper`, A5 |
| Rijnstad woonwijk | Rijnstad | B | | `pakketjes`, `katalysator` |
| Molen De Hoop | Delfshoek | I | Ome Henk (heler), schuilplaats te huur | `havenroute` (eindpunt) |
| Visboer Ouwe Jaap | Delfshoek | K | vis verkopen, visboek | |
| Praktijk van Dokter Verbeek | Delfshoek | H | herstel zonder ziekenhuistijd, duurder | |
| De Etensboog | Blaakhaven | B | eten en ontspannen | `zakkenrollen` (tweede plek) |
| Elektronicazaak MegaPixel | Blaakhaven | I | spullen kopen | `ramkraak` |
| Onderbank filiaal Maasboulevard | Blaakhaven | I | bankzaken | `bankoverval` |
| Maasziekenhuis | Blaakhaven | H | herstel | |
| Garage Van der Plaat | Wielhaven | I | auto's, repareren, overspuiten, papieren, training Rijden | A2 |
| Autokerkhof De Sloop | Wielhaven | B | slopen, onderdelen | |
| Containerterminal | Wielhaven | B | | `uithalen`, `rotterdam`, `zuidamerika` (start) |
| Douanepost | Wielhaven | H | | `douanier`, `havenbaas`, B2 |
| Truckparking De Poort | Wielhaven | B | | `truckparking`, `sigaretten` (start) |
| Loods van een rivaal | Wielhaven | I | | `drugslab` |
| Hotel Holland | Kop v.d. Maas | I | lobby, zaal, spa (sauna), dakterras (HR) | `lobbyist` |
| Cruiseterminal | Kop v.d. Maas | H | | `monaco` (start) |
| Kaaitoren, lobby en lift | Kop v.d. Maas | B | uitkijkpunt | `chanteren` |
| Café De Vuurtoren | De Haak | I | Kees Brouwer (lijn B, ook de witwasser Ome Kees uit 01), Snelle Eddy | lijn B, `havenbaas` |
| Wasserette Schoon Geld | De Haak | H | witwassen; trustkantoor boven | `kaaiman` |
| Avondwinkel | De Haak | I | | `avondwinkel` |
| Barbier en tatoeëerder | De Haak | H | kapper, tatoeages (06) | |
| Maasstadion | Graanbuurt | B | wedstrijden, spelersgang | `matchfixing`, `tickets` (verkoop) |
| Kledingzaak Maatwerk en kapper | De Gordel | I | rekken, paskamer, spiegel, maatkamer (HR) | |
| Juwelier Van Gelder | De Gordel | I | sieraden | `juwelier` |
| Veilinghuis De Hamer | De Gordel | I | bieden | `kunstveiling`, C2 |
| Stadsmuseum | De Gordel | I | tentoonstelling | `museum`, C5 |
| Gasthuis | De Gordel | H | herstel | |
| Grachtenpand | De Gordel | I (woning M) | woning | |
| Paleis op het Damplein | Lichtkwartier | I | tentoonstelling | `kroonjuwelen` |
| Centraal | Lichtkwartier | B | trein, pont | `bedelen`, `envelop` (start) |
| Club Neon | Lichtkwartier | I | dealen, Noor, VIP-loge (HR) | C4 |
| Gokhal De Gouden Draak | Lichtkwartier | I | gokkasten, kelder | `onlinecasino` |
| Het Contact | Lichtkwartier | H | heler Oude Wim | |
| Internetcafé | Lichtkwartier | H | | `tikkie` |
| Snackstraat, 3 snackbars | Lichtkwartier | 3 H | eten | `snackbar` |
| Casino Royaal (held) | De Zuidkant | I | alle casinospellen, kassa, theehuis van Madame Lin, salon privé (HR) | `casinokraak`, lijn C |
| Atrium | De Zuidkant | I | kantoren, serverkamer op de 30e | `zuidas`, `cryptobeurs` |
| Centrale Bank | De Zuidkant | I | kluis op −2 | `centralebank` |
| Kliniek Zuidkant | De Zuidkant | H | uiterlijk (06) | |
| De Kooi | Overkant | I | vechtclub, Bram, ladder | |
| Kogel & Zn met schietbaan | Overkant | I | wapens, training Schieten | |
| Drukkerij De Pers | Overkant | I | | `vijftigjes` |
| Kraakpand De Wolf | Overkant | I | Pixel, training Techniek, schuilplaats te huur | `ransomware` |

Telling VIP: 35 interieurs (4 helden, 14 standaard, 17 varianten) en 23 hallen = **58 plekken met een deur**. Op straat zonder
gebouw: 3 parkeergarages, 18 geldautomaten, 24 bankjes, 9 uitkijkpunten, 14 visstekken, 30 tagmuren, koffiekar Luigi
(Torenplein), snackkar Ali (Maasboulevard), straatmuzikanten, één prullenbak per straatblok.

**Zaken en panden** (01 §9.8 en §9.9) hebben een gevel met je naam en een loket in de pui (kas, voorvallen); geen deur. De
8 woningen van 01 krijgen een adres: de kleinste is een slaapplek onder het Ring-viaduct, de rest gebruikt woning S, M of L.

### 2.2 Alleen High roller (10 interieurs en 6 achterkamers)

| Plek | Wijk | Wat je er doet |
|---|---|---|
| Penthouse De Wolk in de Kaaitoren (held) | Kop v.d. Maas | woning met lift, kluis, helipad, 3 outfitsets; zelfde tank en kluisruimte als de duurste woning van 01 |
| Jacht De Zwaluw in de Privéhaven | Kop v.d. Maas | schuilplaats en vluchtroute, feest geven |
| Polderveld terminal en hangar 3 | Polderveld | privéjet, reis-missies per jet |
| Privéclub De Kroon (held) | De Zuidkant, aan het casinoplein | Meneer Kroon (lijn D), pokeravond |
| Autosalon Prestige | De Zuidkant | sportauto's en motor kopen, proefrit op de Ring |
| Suite in Hotel Amstelhof | De Gordel | schuilplaats, conciërge |
| Restaurant De Gouden Lepel | De Gordel | duurste ontspanning, Kroonklus |
| De Kelderbank (werfkelder nr. 9) | Domkwartier | witwassen zonder rit, zelfde kosten (na D5) |
| Datacentrum | Overkant | tweede crewlid Pixel woont hier |
| Atelier De Schaduw | Overkant | vervalser: papieren, kentekens |

**Achterkamers in VIP-gebouwen**, met koord en portier die VIP ziet: salon privé in Casino Royaal (hogere maximale inzet uit
01, nooit betere kansen), privékamer in de Onderbank (geen wachtrij), VIP-loge in Club Neon, maatkamer bij Maatwerk, bovenzaal
in Het Gat (crewtafel voor 2), dakterras van Hotel Holland.

**Etalageregel**: elk HR-ding is te zien vanaf een plek waar VIP toch komt. De Kroon met deurman en een rij gasten naast het
casino, Autosalon met etalage aan de laan, De Zwaluw 's avonds verlicht aan de kade, de helikopter boven het Torenplein, het
penthouse 's nachts verlicht. Voor VIP is een HR-deur dicht met één regel en een blik door het raam. Geen pop-up, geen prijs.

### 2.3 Binnen

- **Overgang** naar een interieur: voorladen vanaf 25 m, deur open 0,4 s, portiek in, iris 0,25 s, wissel, iris open,
  1,4 m de kamer in. Samen ≤ 1,0 s. Telefoon hooguit 2 interieurs in het geheugen, desktop 4.
- **Camera**: ≤ 6 m breed vaste schuine camera; 6-14 m derde persoon op 2,6 m met wegditheren binnen 0,6 m; groter zoals buiten.
  Functieplekken hebben een eigen shot (spiegel, kappersstoel, loket, speeltafel, kluis) met 3 m vrij erachter.
- **Paneel**: winkel, kapper en kast een onderblad van 45% (telefoon) of 440 px rechts (desktop) met je personage in het vrije
  deel; lange lijsten (bank, vastgoed) 75%. Tik = je draagt het meteen; 60 s terugbrengen in plaats van bevestigen.
- **Woning**: vaste ankers (kamer 6, appartement 12, grachtenpand 18, villa 24, penthouse 30). Zes functiestukken doen iets (bed,
  kast, kluis, laptop, tv, albumwand); wat ze doen hangt aan de woningtrap van 01, niet aan het meubel.
- **Politie binnen**: binnen is niet vanzelf veilig (§6.5). Met sterren helpt een winkelier je niet.
- **Bouwdoos**: raster 1 m en 0,25 m, deur 1,0 × 2,1, gang ≥ 1,4 m, hoofdroute ≥ 2,0 m. Zeven dozen (hal, winkel, café, kantoor,
  woning, loods en kelder, grote zaal) in drie paletten, ±25 bouwstukken, catalogus van ±120 spullen, voorbeeldpagina
  `scripts/stad2/binnen-kijk.html`. Elk interieur met een overval, inbraak of kraak heeft een achterruimte en een tweede
  uitgang (`deur2`). Gegevensvorm `bron/stad2/binnen/<id>.json` met `toestand` (dag, nacht, overval, razzia): specialist
  interieurs §3.7.

## 3. Klussen in de stad

### 3.1 Regels voor alle klussen

- **01 is de bron** voor id, rang, soort, energie, kans, buit, wachttijd, hitte en gevolg. `KLUS_STAD` bevat precies de 60 ids
  van 01 en legt alleen plek, motor, varianten en eigen regel vast. Klus starten en eindigen gaat via de tickets van de server
  (`/api/klus/start`, `/api/klus/einde`, 02).
- **Geld**: buit per energiepunt is gelijk aan het klikspel. Geen stadsfactor, geen lidbonus. Prestatie loopt via de score `s`
  van 01 (kans ±15 punten, buit ×0,85-1,25). In de stad:
  `s = 0,5 × minigame + 0,3 × (1 − piek gezien-meter / 100) + 0,2 × (zonder fout weg ? 1 : 0)`.
- **Opbouw** in vier fasen, zichtbaar in de opdrachtregel: Erheen (≤ 60 s) · Kern (45-150 s, één werkwoord plus hooguit één
  complicatie) · Weg (20-60 s) · Uitslag. Doel: 80% van de klussen ≤ 4 minuten inclusief aanloop. Verder dan 300 m: knop
  "Snel erheen" (taxi, overgang 5 s, kost het taxitarief).
- **Moeilijkheid** op twee assen. De rangband van de klus bepaalt de opbouw (A rang 0-4: 1 stap, geen complicatie, 1 alarmtrede;
  B 5-9; C 10-14; D 15-19: 3 stappen, wisselende rondes, lasers, 3 treden). De voorsprong van de speler bepaalt de afstelling:
  `d = clamp(0, 0.9, 1 − kansVoor/100)`, `bewakers = 1 + round(2d) + (band ≥ C ? 1 : 0)`, hooguit 4 per ruimte, kegel
  `(8 + 6d)` m, 's nachts ×0,75.
- **Gezien-meter** in treden: 0-49 niets, 50-99 argwaan (bewaker loopt 4 s naar de laatste plek), 100 alarm = jacht (§6).
- **Herhaalbaar**: per klus varianten per parameter (plek, tijd, bewaking, doelpositie, complicatie, uitgang), minstens 288
  combinaties. Zaad `hash(uid, klusId, dagNr, poging)`: dezelfde poging na mislukken krijgt hetzelfde zaad; nooit twee keer
  dezelfde variant achter elkaar. Complicaties worden aangekondigd en zijn nooit direct verlies.
- **Uitkomsten**: Schoon (nooit boven argwaan) · Gelukt · Half (met sterren ontsnapt en buit deels laten vallen: 40%) · Mislukt
  (afgebroken, tijd op, ziekenhuis: geen straf, **geen wachttijd**) · Betrapt (aanhouding, §6.7). Na Mislukt één keer per klus per
  dag "Nog een keer" binnen 2 minuten met hetzelfde zaad voor halve energie. Afbreken in de aanloop kost niets.
- **Uitslagkaart** met oorzaak en plek in één zin ("De camera boven de kassa zag je. Hij draait elke 6 seconden weg."). Tweede keer
  mislukt op dezelfde plek: een pijl op de minikaart.
- **Minigame**: één per kern, die van 01. Speelt de wereld het spel al (sluipen, uitkijken, route, volgen), dan telt de wereldscore
  en komt er geen schermvullend spel bij. Schermvullend = wereld stil (`S2.lus.pauze('minispel')`). Elke minigame toont je eigen
  personage (`persoon*`). Uitleg alleen de eerste keer.
- **Eerlijke start**: bewakers staan nooit binnen 15 m van de buit of met hun kegel op de route.
- **Herladen**: zonder alarm = afgebroken zonder kosten; met een jacht zie §6.6.
- **Starten**: klussenbord in Het Gat, Het Contact en De Vuurtoren, of Telefoon → Opdrachten. Starten zet het doel.

### 3.2 Acht motoren

| Motor | Handen | Minigame | Duur kern + weg | Variantlabels |
|---|---|---|---|---|
| Gesprek | lopen, kiezen, observeren | talk, deal | 60-120 s | aanspreken, afpersen (terugkomen), handel (wie klopt er niet) |
| Scherm | tikken in een scherm, dan een stap in de wereld | call, hack, check, memory, sort | 60-90 + 30-60 s | pinautomaat met camera, afhaalpunt, glazenwasser |
| Schaduwen | binnen de afstandsring blijven, foto of grijpen | grab, foto | 90-150 s | zakkenrollen (dichtbij), invloed (op afstand) |
| Ter plekke | vasthouden of ritme, loslaten als iemand kijkt | saw, wire, lock, lookout, sort | 60-120 s | zagen, sabotage |
| Sluipen | buiten kegels lopen, wachten, zoeken, dragen | lock, peek, wire, safe | 90-240 s | graaien (buiten, 1 doel), inbraak (kamers), reis-set |
| Overval | snel kiezen, grijpen tegen de klok, vluchten | heist | 90-150 s | met voertuig, stilstaand transport |
| Rit | sturen, route kiezen, controle of staart | lock (start), route, talk | 90-180 s | slot en weg, koerier, smokkel (water of weg) |
| Grote kraak | drie delen uit de motoren hierboven | safe + per deel | 3 × 2-4 min | voorbereiden, uitvoeren, vluchten; tussenstand na elk deel |

Bouwvorm: `MOTOR[v.motor]({klus, plek, tijd, bewaking, doel, complicatie, uitgang, d, rng}) → stappen[]` op de stappenmotor van
`stad-verhaal.js`. Voorbeeld: `KLUS_STAD.pakketjes = { motor: 'terplekke', plek: ['rijnstad.woon.a','rijnstad.woon.b','rijnstad.woon.c'] }`.

### 3.3 De 60 klussen: motor, plek en wat ze eigen maakt

Naam tussen haakjes = voorstel aan 01 voor een naam die de kaart volgt.

| r | id | Motor | Plek | Eigen aan deze klus |
|---|---|---|---|---|
| 0 | bedelen | Gesprek | Centraal, stationshal | spits na elke trein; beveiliging stuurt je na 60 s weg |
| 0 | zakkenrollen (Zakkenrollen op het Damplein) | Schaduwen | Damplein; tweede plek De Etensboog | tip: "man met camera en rugzak" |
| 0 | winkeldief | Sluipen (graai) | drogist Hoog Kwartier | rekken, camera's, poortje |
| 1 | fiets | Rit | fietsenstalling Domstation | drie lagen, je fietst erdoorheen; stallingswacht |
| 1 | pakketjes | Ter plekke | Rijnstad woonwijk | volg het bezorgbusje, pak voor de deur opengaat |
| 1 | tikkie | Scherm | internetcafé Lichtkwartier, automaat Damplein | groepsapp op je eigen telefoon |
| 2 | autokraak | Ter plekke | parkeergarage Hoog Kwartier | kies de auto met spullen in zicht |
| 2 | envelop (Envelop naar de Overkant) | Rit (te voet) | Lichtkwartier → Overkant per pont | pont om de 60 s; mis je hem, dan de Y-tunnel |
| 2 | hoimam | Scherm | bankje aan de Kanaalmarkt, automaat Soendabuurt | drie gesprekken op je telefoon, dan pinnen voor de camera |
| 3 | katalysator | Ter plekke | Rijnstad, 's nachts | bewoner laat om de 3 minuten de hond uit |
| 3 | tickets | Scherm | studentenflat, verkoop bij het Maasstadion | twee delen in twee stadsdelen |
| 3 | snackbar | Gesprek (afpersen) | snackstraat Lichtkwartier | één eigenaar belt een neef; terugkomen de volgende dag |
| 4 | villa (Villa aan de Rijnoever) | Sluipen (inbraak) | villapark Rijnoever | tuin, waakhond, alarmpaneel, kluisje |
| 4 | avondwinkel | Overval | avondwinkel De Haak | klant komt binnen tijdens de overval |
| 4 | koper | Ter plekke | bouwplaats De Kraan | kabelrol dragen, bewaker met hond |
| 5 | apotheek | Sluipen (inbraak) | Apotheek De Gaper, na sluitingstijd | alarm met draden |
| 5 | webshop | Scherm | garagebox Stationskwartier, afhaalpunt Hoog Kwartier | pakketjes ophalen terwijl de camera kijkt |
| 5 | pokerkelder | Gesprek (handel) | werfkelder Domkwartier | avond hosten, kans op een inval |
| 6 | ramkraak | Overval (voertuig) | MegaPixel, Blaakhaven | bestelbus stelen, pui rammen, 45 s grijpen |
| 6 | plofkraak | Ter plekke | geldautomaat Graanbuurt, 's nachts | draden, buurman op het balkon |
| 6 | vijftigjes | Scherm | Drukkerij De Pers, daarna 3 winkels | een kassière kijkt na |
| 7 | havenroute | Rit (water) | Wielhaven → Molen De Hoop | politieboot met zoeklicht in de bekkens |
| 7 | zuidas (Kantoor leeghalen op de Zuidkant) | Sluipen (inbraak) | Atrium | pasje lenen, lift, code meekijken |
| 7 | horloge | Schaduwen | terrassen De Gordel | jij rijdt de scooter, je maat grijpt |
| 8 | uithalen (Uithalen in de Wielhaven) | Ter plekke | Containerterminal | container openen voor de straddle carrier terug is |
| 8 | juwelier (Juwelier aan de Regentengracht) | Overval | Juwelier Van Gelder | kluis met tijdslot, vlucht per sloep |
| 8 | chanteren | Schaduwen (foto) | Kaaitoren en kade, Kop van de Maas | foto's van de baron met de verkeerde mensen |
| 9 | wapenlading | Rit (weg) | Wielhaven → Overkant via Ring en Y-tunnel | controle op de Ring; omrijden per pont kan |
| 9 | truckparking | Ter plekke | Truckparking De Poort | chauffeur slaapt; lading keuren op waarde |
| 9 | kunstveiling | Gesprek (handel) | Veilinghuis De Hamer | opbieden met stromannen, een expert kijkt mee |
| 10 | matchfixing | Gesprek | spelersgang Maasstadion | keeper alleen spreken, trainer ziet alles |
| 10 | geldtransport | Overval (stilstaand) | transport bij de Onderbank, straten rond de Singel | update 1: rijdend klemrijden |
| 10 | ransomware | Scherm | kraakpand De Wolf, kluisje Domstation | trace-balk, losgeld ophalen |
| 11 | bankoverval | Grote kraak | Onderbank filiaal Maasboulevard | verkennen als klant, vlucht per auto of watertaxi |
| 11 | drugslab | Sluipen | loods van een rivaal, Wielhaven | twee bendeleden, keuren wat mee kan |
| 11 | douanier | Gesprek | Douanepost | de goede inspecteur kiezen uit drie |
| 12 | museum | Sluipen | Stadsmuseum, 's nachts | lasers, nachtwaker met vaste ronde |
| 12 | goudtransport (Goudtransport op Polderveld) | Rit | platform Polderveld (decor voor VIP) | wegversperring als je te laat bent |
| 12 | sigaretten | Rit (weg) | Truckparking → loods Rijnstad-Zuid | weegbrug onderweg |
| 13 | havenbaas | Gesprek | Douanepost en De Vuurtoren | drie kandidaten, één klopt |
| 13 | antwerpen | Sluipen (reis-set Kluiszaal) | per trein (VIP) of jet (HR) | kluis met twee sloten, crew nodig |
| 13 | verzekeraar | Scherm | computerzaal Universiteit | onderhandelen per telefoon, geld bij een afhaalpunt |
| 14 | londen | Sluipen (reis-set Landhuis) | veilingavond | gasten overal |
| 14 | voorkennis | Schaduwen | Beurs aan De Weide | gesprek in de lift afluisteren, dan op tijd handelen |
| 14 | monaco | Rit (water) | Cruiseterminal → de Maas af | jacht losgooien langs twee politieboten |
| 15 | casinokraak | Grote kraak | Casino Royaal | kluis onder de speelzaal; crew speelt een afleiding |
| 15 | privejet | Overval (stilstaand) | platform Polderveld | slagboom dicht na 60 s |
| 15 | onlinecasino | Scherm | kelder Gouden Draak | servers draaiend houden, spelers binnenhalen |
| 16 | aanbesteding | Scherm (check) | Stadhuis | stukken verwisselen terwijl de wethouder praat |
| 16 | geneve | Sluipen (reis-set Kluiszaal, andere indeling) | | codes meekijken bij een bewaker |
| 16 | zuidamerika | Rit (volgen) | Containerterminal → loods aan De Takel | volg de container zonder gezien te worden |
| 17 | centralebank | Grote kraak | Centrale Bank, kluis op −2 | tijdslot, crew |
| 17 | rechter | Schaduwen | Paleis van Justitie → bankje aan de Singel | gesprek afdwingen op zijn vaste plek |
| 17 | cryptobeurs | Scherm | serverkamer Atrium, 30e verdieping | binnen als glazenwasser |
| 18 | lobbyist | Gesprek | diner in Hotel Holland | drie gangen, de goede toon houden |
| 18 | kaaiman | Scherm (memory) | trustkantoor boven de Wasserette | geldstroom in stappen onthouden |
| 18 | tanker | Rit (water) | tanker op de Maas | vanaf een speedboot aan boord, brug innemen |
| 19 | kartelvrede | Gesprek | rondvaartboot op de grachten | gesprek terwijl de boot vaart; elke brug een kans op alarm |
| 19 | rotterdam (De haven overnemen) | Grote kraak | Containerterminal en Douanepost | drie kranen en de douane tegelijk; crew verdeelt zich |
| 19 | kroonjuwelen | Sluipen | Paleis op het Damplein | drie zalen, wisselende patrouilles, meebewegende lasers |

Telling: Gesprek 9, Scherm 11, Schaduwen 5, Ter plekke 7, Sluipen 10, Overval 5, Rit 9, Grote kraak 4. Geen twee klussen met
dezelfde motor en plek; de reis-sets krijgen per klus een eigen indeling.

### 3.4 Huurmoord, familie, dealen, training

- **Huurmoord**: de 12 contracten van 01 (vanaf Soldaat). Bij de lancering het bestaande huurmoordspel op een vaste plek in de
  stad, met je eigen personage; doelwitten met een dagschema in een ander stadsdeel komen later.
- **Familiemissies** (01 §11): gestart in het Familiehuis, gespeeld op een motor uit §3.2.
- **Dealen**: buurten Soendabuurt, Lichtkwartier, De Haak, Delfshoek, Overkant, Stationskwartier; afspraken op straat (Gesprek,
  kort). Prijzen van de server (01).
- **Training** (8 vaardigheden van 01): Conditie en Kracht in De Bokszak, Behendigheid op de atletiekbaan, Techniek in De Wolf,
  Charisma in de Universiteit, Rijden bij Van der Plaat, Schieten bij Kogel & Zn, Handel in de Beurs.
- **Ontspannen** (opkikkers van 01): koffie bij Luigi, broodje bij Ali of in De Etensboog, sauna in de spa van Hotel Holland.

### 3.5 Kroonklussen (12, alleen High roller)

Herhaalbaar, eigen rij op het klussenbord. Energie, wachttijd, kans en buit zoals een klus van 01 van dezelfde rang en soort.

| Klus (vanaf rang) | Motor en plek | Klus (vanaf rang) | Motor en plek |
|---|---|---|---|
| Valet (Groentje) | Rit: gast bij Hotel Amstelhof geeft zijn sleutel, jij brengt de auto naar Van der Plaat | Helitour (Ritselaar) | Rit: pakket per heli naar het dak van Atrium |
| Gastenlijst (Straatschoffie) | Schaduwen: VIP-loge van Club Neon | Hangar 3 (Gangster) | Ter plekke: vracht uit een vrachtvliegtuig, Polderveld |
| Kamer 412 (Loopjongen) | Sluipen: Hotel Amstelhof met een geleend pasje | De tafel (Soldaat) | Gesprek: valsspelen aan de pokertafel van De Kroon |
| Jachtfeest (Dief) | Sluipen: jacht van een gast tijdens een feest, Privéhaven | Gouden Lepel (Luitenant) | Schaduwen: afluisterapparaat tijdens een diner |
| Kunstkoerier (Boef) | Overval: vervalsing omwisselen in een busje | Kelderrun (Kapitein) | Rit: geld in 4 minuten door drie stadsdelen naar De Kelderbank |
| Wolkenkrabber (Rechterhand) | Sluipen: penthouse van een rivaal via de gevel van de Kaaitoren | Nachtvlucht (Schaduwbaas) | Grote kraak: kunst in een jet, opstijgen voor het platform dichtgaat |

## 4. Verhaal, ritme en dingen om te vinden

### 4.1 Verhaallijnen (32 missies)

Eenmalig, met tussenstand na elke stap. Openen op rang, nooit op kalender. Kosten geen energie en leveren **geen geld**: XP
(`100 × X(r)`), straatnaam en iets blijvends dat gemak of toegang is. Buit in een missie gaat naar de opdrachtgever. Stappen:
`go`, `talk`, `fight`, `car`, `drive`, `tail`, `foto`, `run`, `choice`, `mini`, `loot`, `wanted` (bestaand) plus `sneak`,
`carry`, `boat`, `hack`, `wait`, `phone`, `crew`.

Lijn A "Het Gat" (Ome Joop). Lijn B "Kees en de haven" (Kees Brouwer, opent na A2). Lijn C "Madame Lin" (theehuis achter Casino
Royaal, opent na B2). Finale F na A8, B7 en C7. Lijn D "De Kroon" (alleen HR, Meneer Kroon, opent na C1).

| # | Missie | Rang | Wat je doet | Blijvend |
|---|---|---|---|---|
| A1 | Eerste klus | Groentje | beschermgeld bij drie kramen op de Kanaalmarkt | klussenbord open |
| A2 | Wielen | Groentje | scooter uit de stalling, naar Van der Plaat | scooter van jou |
| A3 | De verklikker | Straatschoffie | Benny schaduwen door het Domkwartier, drie foto's | Rooie Ron koopt ook 's nachts en komt naar je toe |
| A4 | Kelderwerk | Loopjongen | via de werfkelders een pokeravond leeghalen | werfkelders als schuilplaats |
| A5 | Les voor de Slangen | Sjacheraar | kluis op bouwplaats De Kraan, politie afschudden | crewlid Sanne (chauffeur) |
| A6 | Wie is de mol | Dief | drie crewleden verhoren | keuze met gevolg voor A8 |
| A7 | De markt is van ons | Inbreker | Bolle Bas verslaan | Soendabuurt van jou |
| A8 | Razzia | Boef | politie valt Het Gat binnen; met de kas door de kelders weg | achterkamer van Het Gat als veilige opslag |
| B1 | Lossen | Straatschoffie | busje met drie adressen tegen de klok | busje in je garage |
| B2 | Douane | Loopjongen | hek kraken, pakket in de hangar | sluiproute door het hek van Wielhaven blijft open |
| B3 | Een rat aan boord | Sjacheraar | Wout op de pier ontmaskeren | de watertaxi komt direct |
| B4 | Nachtboot | Dief | smokkelboot door de bekkens zonder zoeklicht | sloep van jou |
| B5 | Container 7 | Boef | container omleiden met de kraan | terminal-klussen beginnen naast de kraan |
| B6 | Het stadion | Ritselaar | keeper vinden voor de rivalen dat doen | `matchfixing` begint in de spelersgang |
| B7 | De havenbaas | Gangster | bewijs in De Haak, de havenbaas laten tekenen | Wielhaven van jou |
| C1 | Fiches | Dief | pasje rollen, camera's in het casino fotograferen | geen wachtrij bij de kassa |
| C2 | Valse meester | Inbreker | vervalst schilderij via De Hamer laten verkopen | De Hamer neemt heelwaar aan |
| C3 | Rondvaart | Boef | buit per boot langs vijf bruggen | je sloep ligt klaar aan de Amel |
| C4 | Neon | Ritselaar | Club Neon overnemen zonder vechten | Club Neon als schuilplaats en ontmoetingsplek |
| C5 | Het museum | Handhaver | kunstroof met lasers | bij `museum` zie je de ronde van de nachtwaker |
| C6 | De Onderbank | Luitenant | grote kraak op het hoofdkantoor | titel "Bankier" |
| C7 | Verraad | Huurmoordenaar | Lins dossier uit het Politiebureau halen | contact Fatima (advocaat) |
| F1 | De Slang | Kapitein | sporen in alle drie de stadsdelen | |
| F2 | Drie steden | Capo | achtervolging door de hele stad, eindigt op de Reigerbrug | standbeeld op het Damplein |
| D1 | Lidmaatschap | Dief | De Kroon binnenkomen: outfit, gastenlijst, deurman | Privéclub open; VIP speelt D1 één keer als gast |
| D2 | De Zwaluw | Boef | je jacht ophalen uit de Maaswerf | jacht en Privéhaven |
| D3 | Glazenwasser | Ritselaar | via de gevel van Atrium een laptop ophalen | helikoptertaxi |
| D4 | De rechter | Gangster | rechter volgen, gesprek afdwingen | Fatima één keer per week zonder wachtrij |
| D5 | Kelderbank | Handhaver | werfkelder nr. 9 inrichten | De Kelderbank |
| D6 | Goud op Polderveld | Luitenant | goudtransport in de hangar onderscheppen | hangar 3 |
| D7 | Wolken | Capo | privéjet kapen en laten landen | reis-missies per jet |
| D8 | De kroonjuwelen | Rechterhand | crew van twee, jacht als vluchtroute, heli als afleiding | titel "Kroon" en een eigen tafel in De Kroon |

Na de finale: elke dag een klus van de familie bij de opdrachtgever die je wijken het meest nodig hebben.

### 4.2 Dag, week en maand

Eén dagelijkse lijst: de dagdoelen van 01 (3 voor iedereen, wissel 05:00 Amsterdam). Twee aparte lijsten bestaan niet meer.

| Ritme | VIP | High roller erbij |
|---|---|---|
| **Dag** | tot 2 van de 3 dagdoelen als stadsvariant ("vis 3 soorten in Maashaven"); wijkronde: beschermgeld innen in je wijken (kost energie, §4.3); gerucht van de dag; familieklus (01); 2 kleine gebeurtenissen per dag (01) krijgen een plek en tijd in de stad | Kroonklus van de dag (gewone buit per energie, +1 Kroonreputatie vanaf update 1) |
| **Week** (maandag) | 3 contracten (01), één van Joop, Kees of Lin met een stadsdeel als decor; wijkaanval (§4.3); De Kooi-ladder; tijdrit van de week (titel); zaterdag marktdag, vrijdagavond Lichtkwartier druk | Kroon-contract (reputatie, kleding, inrichting; geen geld); zondag pokeravond in De Kroon (binnen de casinolimieten); jachtfeest op zaterdag vanaf update 1 |
| **Maand** (eerste donderdag, vanaf maand 2) | Maandkraak: een grote kraak opnieuw ingedeeld met één nieuwe wending, twee nieuwe geruchten, een nieuwe tijdrit; blijft in een archief speelbaar | Kroonnacht: de zwaardere uitvoering met jet of jacht als uitgang en één inrichtingsstuk |
| **Seizoen** (8 weken, 01) | vanaf update 1 versiert het thema één stadsdeel, met één gebeurtenis en een kledingset | extra kledingvariant |

Wegblijven kost niets. Geen aftelklok, geen badge voor dagdoelen buiten de telefoon.

### 4.3 Wijken en wijkbazen

Elke wijk heeft respect (0-100) en een baas. Respect komt van klussen, tags, gebeurtenissen en het nieuws. Bij 40 daag je de baas
uit (vechtspel met je eigen personage). Een wijk van jou geeft: 40% minder getuigen die bellen, een eigen kleur op de kaart,
een wijkronde langs 3 zaken (beschermgeld, kost energie, levert `W(r)` per energiepunt zoals een straatklus), en de winkeliers
laten je achterom (tweede uitgang). Geen korting. VIP houdt 3 wijken tegelijk, HR 5.

**Respect zakt niet per dag.** Elke week claimt een rivaal één wijk van je (wijkaanval); laat je die 3 dagen liggen, dan zakt
respect naar 30 en kun je de baas opnieuw uitdagen.

Bazen: Gekke Gijs (Overkant), Zus Yasmina (Lichtkwartier), Lange Loes (De Gordel), De Advocaat (De Zuidkant), Kale Karel
(Stationskwartier), Stille Willem (Domkwartier), IJzeren Inge (Laankwartier), Bolle Bas (Soendabuurt), Rijke Rutger (Rijnstad),
Tante Truus (Delfshoek), Dikke Dries (Blaakhaven), De Kapitein (Wielhaven), Surf-Sjors (Kop van de Maas), Mooie Mo (De Haak).

### 4.4 Gebeurtenissen op straat

Hooguit één tegelijk, niet tijdens een missie, gemiddeld één per 4 minuten vrij spelen. Te negeren.

| Bij de lancering (8) | Keuze → opbrengst | Update 1 (6) |
|---|---|---|
| Houd de dief! | tackelen of laten → band, respect, kleine beloning | Straatverkoper |
| Portemonnee | terugbrengen of houden → band of geld | Ruzie op straat |
| Gevallen lading (haven, Ring) | dozen pakken voor de politie er is → heelwaar | Feest op een dak |
| Verdwaalde toerist | brengen of beroven → fooi of buit | Aanrijding |
| Brug open (Gordel, De Takel) | wachten of omrijden; in een jacht je redding | Lekke band |
| Controle (★2 en hoger) | meewerken, praten, vluchten (01 §7.1) | Geldtransport rijdt voorbij |
| Overval op jouw zaak | erheen, gevecht of gesprek | |
| Rivaal in je wijk | wegjagen → respect | |

### 4.5 Geheimen en verzamelingen

- **Geheimen**: de 12 bestaande uit `stad-geheim.js` op een nieuwe plek bij de lancering, 12 nieuwe (vier per stadsdeel) in
  update 1. Geen markering; een gerucht of krantenbericht wijst de weg.
- **Verloren koffers** (36, 12 per stadsdeel): alle 12 van één stadsdeel geeft een kledingstuk van dat stadsdeel (06).
- **Uitkijkpunten** (9): Noorderkerktoren, Kraanhotel, Atrium-dak; De Wachter, sterrenwacht, torenkraan; Kaaitoren, Parkmast,
  kraan 4 in Wielhaven. Alle 9: fotolijst thuis en snelreizen naar elk uitkijkpunt.
- **Vissen** (18 soorten) met visboek bij Ouwe Jaap. **Tags** (30 muren): alle 30 geven je tag op de Reigerbrug.
- **Gerucht van de dag** wijst elke dag naar één ongevonden ding; na 3 dagen zonder vondst naar het dichtstbijzijnde.
- **Stadsalbum** in de telefoon (onder Jij): per stadsdeel wat je vond en hoeveel er nog is, nooit waar.

## 5. Bewoners

### 5.1 Twee lagen (49) en buren

**21 hoofdpersonages** met eigen gezicht, teksten en rooster (speltijd). Regel: geen functie langer dan één dagdeel
onbereikbaar; Contacten zegt waar iemand nu is. Elk hoofdpersonage heeft één ding dat per dag verandert.

| Wie | Plek en rooster | Reden om terug te komen |
|---|---|---|
| Ome Joop | Het Gat 10-02 | lijn A, klussenbord, "Wat nu?" |
| Kees Brouwer | kade De Haak 06-10, De Vuurtoren 12-03 | lijn B, witwassen (Ome Kees uit 01), smokkeltip |
| Madame Lin | theehuis in Casino Royaal 14-04 | lijn C, casinogerucht |
| Meneer Kroon (HR) | De Kroon 20-04, overdag via de telefoon | lijn D, Kroonklussen |
| Rooie Ron | Kanaalmarkt 07-14, busje achter Het Gat 15-01 | heler; dagvraag geeft band en straatnaam |
| Ome Henk | Molen De Hoop 09-21 | dure spullen, auto-onderdelen |
| Ouwe Jaap | viskraam Delfshoek 05-13, daarna vissen op de kade | visboek, geruchten |
| Snelle Eddy | De Vuurtoren 18-04 | dobbelen met dagplafond |
| Luigi | koffiekar Torenplein 06-15 | koffie, gerucht van de dag |
| Ali | snackkar Maasboulevard 16-03 | eten in de nacht, wedstrijdroddel |
| Dirk | bar Het Gat 16-02 | achterkamer na A8 |
| Fatima Bakkali | Paleis van Justitie 09-17, daarbuiten telefoon | borg, zittingen |
| Dokter Verbeek | praktijk Delfshoek 20-06 | herstel zonder ziekenhuistijd |
| Sanne, Pixel, Bram, Noor, Oude Wim | Sanne garage Soendabuurt 08-18; Pixel De Wolf 18-08 (HR: Datacentrum); Bram De Kooi 17-01; Noor Lichtkwartier 19-05; Wim Het Contact 14-06 | crew; Ron, Henk en Wim dekken samen 24 uur heling |
| Mevrouw Bakx | Maatwerk 09-18 | eerlijk outfit-advies, nieuwe rekken per week |
| Benny | bankje Torenplein 12-20 (na A3) | één tip per dag |
| Rico | parkeerdek Maasboulevard 20-04 | start van de straatraces |

**28 wijkfiguren** uit 3 sjablonen met eigen naam en gezicht: 14 wijkagenten (streng, lui of omkoopbaar; dienst 07-19 te voet op een
ronde van 3-4 punten, koffie om 10:00) en 14 wijkbazen (vaste stek per dagdeel). **42 buren** (3 per wijk) uit een vast zaad:
gewone voorbijgangers in hun eigen wijk die band en gunsten dragen.

### 5.2 Gedrag in drie lagen

```
laag 1 ROOSTER    welk blok nu (dagdeel, weekdag, marktdag) → doel: plek-soort + rol   (1× per speluur of bij spawn)
laag 2 BEZIGHEID  actierij naar het doel: lopen, wachten, plek gebruiken              (bij lege rij)
laag 3 REACTIE    prikkel boven drempel → reactie; daarna rij hervatten of nieuw doel  (bij prikkel)
```

Voorbijgangers zijn **doel-lopers**: uit een bron buiten beeld (deur, stationsuitgang, halte) naar een doel van hun soort, onderweg
hooguit één bezigheid. Niemand verschijnt in beeld of binnen 40 m. Eén **prikkelbus** `prikkel(soort, x, z, ernst, bron)` op 10 Hz,
raster van 16 m, en één `ziet(a, b)` met cache per tick voor getuigen, politie, bewakers, herkenning en duiven. Reacties: kijken,
groeten, uitwijken, schrikken, vluchten, bukken, bellen (getuigenformule blijft, hooguit 2 bellers), filmen (8 s gefilmd = een
speluur herkend op 16 m), verzet. Een opvliegende duivenzwerm is een prikkel 2 voor bewakers binnen 15 m.

### 5.3 Budget per toestel

| Klasse | LOD0 (<15 m) | LOD1 (15-45 m) | LOD2 (45-110 m) | Brein | Decor-mensen | Fietsers | Duivenzwermen |
|---|---|---|---|---|---|---|---|
| telefoon laag | 6 | 16 | 13 | 10/5/1 Hz | 20 | 4 | 2 |
| telefoon midden | 8 | 24 | 28 | 10/5/1 Hz | 40 | 6 | 4 |
| telefoon hoog | 12 | 36 | 52 | 15/5/2 Hz | 60 | 8 | 6 |
| desktop | 12 | 50 | 78 | 15/10/2 Hz | 80 | 10 | 8 |

LOD0 is één draw call per persoon. Decor-mensen (terras, halte, bank, stadion) hebben geen brein; binnen 6 m of bij een prikkel
≥ 3 neemt een poolfiguur hun plek over in dezelfde pose.

### 5.4 Dagritme

Dagdelen in speltijd: nacht 00-06, ochtendspits 06-09, dag 09-16, avondspits 16-19, avond 19-24. Personen per 100 m stoep:

| Dagdeel | Grachtengordel | Domstad | Maashaven |
|---|---|---|---|
| nacht | 4; Lichtkwartier 12 | 3; studenten op de fiets | 2; havenploeg, De Haak 8 |
| ochtendspits | 8 | 14; fietsers ×3 | 10 |
| dag | 12; toeristen ×3 | 10; markt 24 | 9 |
| avondspits | 10 | 14 | 10 |
| avond | 11 | 7; terrassen op de werf | 6; wedstrijdpubliek |

Regen ×0,6. Soorten (12) als gegevens per stadsdeel en dagdeel. Kalender (echte tijd): op zaterdag is elke speldag een marktdag
(12 kramen, twee keer zo druk, meer dekking; geen extra buit); zondag geen forensen; wedstrijd: 30-50 figuren over de
Maasboulevard. Uiterlijk via `persoon.willekeurig(zaad, {soort, deel, dagdeel})` met een kledingfilter per soort.

### 5.5 Praten en doen

Eén actieknop (§10.4). Gesprekken: 1-3 regels, hooguit 3 keuzes plus "Laat maar", elke keuze levert één ding (band, respect,
tip, toegang). Eén gesprek met opbrengst per persoon per dag. Riskante handelingen (zakkenrollen, beroven, omkopen) alleen via het
rad. Kleding telt zichtbaar mee met een klein icoon naast de keuze (06). Band (−100 tot 100) blijft.

## 6. Politie

### 6.1 Eén schaal en een jacht

- **Hitte** (01 §7.1, op de server) is de ster: ★ 20 · ★★ 40 · ★★★ 60 · ★★★★ 80 · ★★★★★ 95. Zakt 1 per 120 / 96 / 78 s
  (gratis, VIP, HR), **niet** zolang er een jacht loopt. Dezelfde sterren in klikspel en stad.
- **Jacht** (alleen in de stad): `S.stad.jacht = {fase, lkp, r, ster, sinds}`. Tegenstand volgt de sterren op het moment van de
  melding en stijgt mee.
- **Kenmerken**: `S.stad.kenmerk = {kleding, voertuig, gezicht}`, gezet als een agent je in een jacht ziet (gezicht alleen bij ★3+,
  binnen 10 m, zonder masker). Omkleden wist kleding, ander voertuig of overspuiten wist voertuig, gezicht vervalt onder hitte 60.
- **HUD**: rood-blauw knipperende sterren = ze zien je; grijs met een ring die vol loopt = ze zoeken; wit = geen jacht. Drie kleine
  icoontjes eronder voor de kenmerken.

### 6.2 Per ster

| ★ | Aanrijden | Eenheden tegelijk | Te voet max | Agent te voet | Politieauto top | Zoekstraal | Kwijt na uit zicht |
|---|---|---|---|---|---|---|---|
| 1 | 10 s | 1 auto | 2 | 6,0 m/s | 85% gem. auto | 50 m | 12 s |
| 2 | 8 s | 2 auto's | 4 | 6,3 | 90% | 80 m | 18 s |
| 3 | 6 s | 3 auto's, 1 versperring als je rijdt | 5 | 6,6 | 95% | 120 m | 25 s |
| 4 | 6 s, heli na 20 s | 4 auto's, heli, boot, 1 versperring | 6 | 6,9 | 100% | 170 m | 35 s |
| 5 | 5 s | 4 auto's, heli, boot, 2 versperringen, ophaalbruggen | 6 | 7,2 | 100% | 230 m | 45 s |

Sprint 7,5 m/s met 12 s adem: bij volle adem loop je ★1 18 m uit, ★3 11 m, ★5 4 m. Een sportauto is altijd sneller. Geen
versnelling als je uitloopt. De **helikopter** is beeld en geluid zonder model: schaduw, rotor, 's nachts een lichtbundel (12 m)
die het zoekgebied in banen afloopt; ziet je alleen in de bundel en in de open lucht, en werkt alleen de laatste plek bij.
Ophaalbruggen (★5): alleen binnen het zoekgebied, hooguit de helft, nooit de laatste uitgang aan een kant.

### 6.3 Wat een daad oplevert

`hitte = max(hitte + h, vloer + 5)`, met h uit de klus (01 §6.3) of de vaste waarde:

| Daad (gezien door getuige, agent, alarm of tracker) | Vloer | h |
|---|---|---|
| zakkenrollen, straatroof, auto openbreken, fiets stelen | ★1 (20) | klus of +4 |
| inbraakalarm, kraak, autodiefstal met tracker, verzet bij controle | ★2 (40) | klus of +6 |
| overval, geweld, huurmoord gezien, versperring rammen | ★3 (60) | klus of +8 |
| agent aangereden, grote kraak, heli of boot ontweken met een aanrijding | ★4 (80) | +15 |
| elke nieuwe daad tijdens een ★4-jacht | | +8 |

**Herkenning zonder jacht** alleen met een passend kenmerk: ★3 binnen 6 m en 2,5 s in de kegel, ★4 10 m en 2 s, ★5 15 m en 1,5 s;
met een passend kenmerk de halve afstand. Herkend = jacht op je huidige sterren, geen extra hitte.

### 6.4 Toestanden

```
RUST --daad gezien/alarm--> MELDING (aanrijden) --eenheid ter plaatse--> ZOEKEN
ZOEKEN --zichtmeter vol--> GEZIEN      GEZIEN --0,5 s niemand ziet je--> ZOEKEN (cirkel blijft op de laatste plek)
ZOEKEN --teller ≥ kwijt(ster) | schuilplaats ongezien | overspuiten (≤ ★3)--> AFBOUW (10 s) --> RUST
GEZIEN --aanhoudmeter vol--> AANHOUDING --keuze--> cel, borg, vrij, of terug naar GEZIEN (losgerukt)
```

Teller in ZOEKEN: +1 per s, ×2 buiten de cirkel, ×1,5 in een verstopplek of ongezien binnen. **Zichtmeter** per agent: binnen 6 m
vol in 0,2 s, op 22 m (nacht 16 m) in 1,0 s, kegel ±50°, stilstaan of hurken ×0,6; rennen binnen 8 m is geluid (laatste plek naar
die plek). Zoekpunten zijn hoeken, stegen en verstopplekken binnen de cirkel, gekozen vanaf de laatste plek, nooit vanaf jou; een
verstopplek controleren duurt zichtbaar 2 s. Te voet volgen agenten één flow field vanaf de laatste plek; auto's één gedeelde
Dijkstra over het wegennet.

### 6.5 Uitwegen

| Uitweg | Bij | Effect |
|---|---|---|
| Uit zicht blijven tot de ring vol is | alle | jacht voorbij |
| Buiten de cirkel komen | alle | teller ×2 |
| Verstopplek of ongezien een interieur of hal in | alle | teller ×1,5 |
| Omkleden ongezien (winkel, thuis, schuilplaats, paskamer) | alle | teller naar 70%, kenmerk kleding weg |
| Ander voertuig, ongezien | alle | teller +30%, kenmerk voertuig weg |
| Overspuiten bij Van der Plaat, ongezien binnen | ≤ ★3 | jacht voorbij, kenmerk voertuig weg; `5 × W(r)` |
| Schuilplaats ongezien in | alle | jacht voorbij; onderduiken daar volgens 01 §7.1 |
| Watertaxi, sloep, pont | ★1-3 | de cirkel springt niet mee; vanaf ★4 wacht een politieboot |
| Werfkelder-doorgang, spoortunneltje, Maasbuis-buis | alle | auto's volgen niet |
| Wijkagent op de loonlijst | ≤ ★2 | meldingen in zijn wijk vallen weg |
| Versperring rammen | ★3+ | erdoor, hitte +8 |

Geen snelreis, taxi of tram tijdens een jacht. Gezien binnen: in een hal komt na 4 s een agent, in een interieur volgt hij je.

### 6.6 Eerlijk

1. Cirkel, eenheden en bekende verstopplekken staan op de minikaart, met een pijl naar de dichtste rand.
2. Geen kennis zonder melding of zicht (`lkp` is leeg tot dan); geen spawn in beeld, binnen 55 m of binnen 40° vóór je rijrichting.
3. Versperring alleen met een afslag ervoor en een melding; minstens één uitgang uit de cirkel open.
4. Aanhouden vraagt contact: binnen 1,5 m met zicht vult een ring om je voeten in 1,2 s; wegrennen breekt hem af. Na losrukken 4 s rust.
5. Tab weg of schermvullende minigame: wereld, teller en aanhouding stil.
6. Herladen of uitloggen in een jacht: binnen 15 minuten terug = ZOEKEN op dezelfde plek met teller 0; later = jacht voorbij,
   hitte +5.

### 6.7 Aanhouding

Personage knielt, camera dichtbij in 0,4 s, de wereld loopt door. Onderblad met grote knoppen, 8 s om te kiezen, daarna Meegaan.

| Keuze | Wanneer | Uitkomst (01 §7) |
|---|---|---|
| Meegaan | altijd | cel ×0,8 |
| Praten | altijd | kans 30 + 1,2 × Charisma; mislukt cel ×1,2 |
| Omkopen | agent omkoopbaar of op de loonlijst | `3 × W(r) × sterren²`, zeker tot ★3, daarboven 70% |
| Losrukken | ★1-3 | kans 45 + behendigheid − 6 × sterren; gelukt: jacht door, hitte +5; mislukt: cel ×1,25, −10 gezondheid |

Daarna Politiebureau: verhoor als je het kiest ("Overslaan" gaat meteen naar cel of borg). Beslag: 5% zwart in je zak, heelwaar
uit `S.stad.zak`, voertuig naar het depot in Wielhaven (ophalen `2 × W(r)`).

### 6.8 De Bajes en het ziekenhuis

**Cel** zoals 01 §7.3 (×L, hooguit 60 min), uitgezeten in De Bajes: cel, gang, binnenplaats, werkplaats. Bajeswerk (4 minigames, 01),
praten met medegevangenen (tip, crewlid), één ontsnappoging (01 §7.4) in het interieur met je eigen personage. Borg via Fatima.
Vrij = voor de poort met je doel in beeld.

**Ziekenhuis**: gezondheid 0 = wakker in het dichtstbijzijnde (Sint-Anna, Gasthuis, Maasziekenhuis), tijd en eigen risico volgens
01 §7.6, direct ontslag tegen `60 × W(r)`. Je ligt in bed met de telefoon (bank, berichten, kaart). Een lopende klus is Mislukt
zonder straf; een verhaalmissie gaat terug naar het laatste punt; de jacht is voorbij, de hitte blijft. Dokter Verbeek is de dure
weg zonder ziekenhuistijd, als je er op tijd bent.

## 7. Bezit in de stad

Bezit is van 01 (één spelstand); de stad laat het zien en geeft het een doel. Bedragen uit 01.

| Soort | Waar | Wat je ermee doet |
|---|---|---|
| Woning | 8 woningen van 01 met een adres: slaapplek onder het Ring-viaduct, kamer Soendabuurt, appartement, rijtjeshuis Rijnstad, grachtenpand, villa Rijnoever; HR penthouse | rondlopen, inrichten met ankers, kast (outfits), kluis, slapen, startplek, garage bij rijtjeshuis en villa |
| Zaak | 18 zaken van 01, elk een eigen pand met je naam op de gevel | loket in de pui: kas, voorvallen (overval, inspectie); opbrengst gelijk aan het klikspel |
| Pand | 8 soorten van 01, op hun plek in de stad | bord "van jou"; kopen bij de notaris (HR ook in de telefoon) |
| Garage | 3 openbare garages, garage bij je woning, Van der Plaat | auto's uit 01 staan er echt; laten brengen; werkplaats |
| Schuilplaats | verdiend: werfkelders (A4), achterkamer Het Gat (A8), Club Neon (C4); te huur: Molen De Hoop, kraakpand De Wolf; HR: penthouse, suite, jacht | jacht voorbij als je er ongezien in komt; heelwaar veilig; outfit wisselen |
| Bouwkavels | Rijnstad-Zuid (12 kavels) | panden verrijzen verdieping voor verdieping (`stad-lots.js`) |

VIP huurt 2 schuilplaatsen, HR 4 (plus Datacentrum en Atelier De Schaduw te huur) en heeft er 3 van zichzelf.

## 8. Voertuigen en snelreizen

- **VIP en HR**: fiets, scooter, auto's uit 01, sloep (huren, eigen na B4), trein, pont, watertaxi, taxi.
- **Alleen HR**: speedboot, jacht De Zwaluw (D2), sportauto's en motor (Autosalon), helikoptertaxi (D3) tussen vijf
  landingsplekken (penthouse, Polderveld, Atrium-dak, park Laankwartier, Wielhaven); de vlucht is een kort filmpje.
- **Tram** rijdt als decor; instappen en de motor voor VIP komen in update 1. **Metro** is decor.
- **Snelreizen** alleen naar bekende stations, uitkijkpunten en je woning; de knop zegt wat het kost en hoe lang. Trein
  `1 × W(r)` per rit (HR gratis), 12 s met uitzicht, overslaan kan. Watertaxi `1 × W(r)` (HR gratis), boot in 20-40 s. Taxi met het
  bestaande tarief (`stad-leven.js:96-100`), omgerekend naar de nieuwe maten. Eigen auto laten brengen: 60 s. Niet tijdens een jacht
  of met een missieklok.
- **Straatraces**: 3 routes bij de lancering (één per stadsdeel), 3 erbij in update 1 (stadsdelen verbinden, De Ring). Rico start ze.

## 9. De eerste tien minuten

Doel: na tien minuten kan de speler lopen, praten, een klus doen en de politie kwijtraken, en weet hij het volgende doel. Nooit meer dan één venster tegelijk. Geen rondleiding, geen keuze "Stad of Verhaal", nergens het woord "beta".

| Tijd | Wat de speler ziet | Wat hij doet |
|---|---|---|
| 0:00 | Laadscherm ≤ 5 s. Geen personage: het scherm "Wie ben jij?" (01, 03) met de knop naar de volledige maker. | personage kiezen |
| 0:30 | Filmpje van 12 s (overslaan kan): de trein over de Spoorbrug, links de Noorderkerk, vooruit De Wachter; bij stilstaan draait de camera naar het zuiden: Kaaitoren en Reigerbrug in de nevel. | kijken |
| 0:45 | Uitstappen. Telefoon trilt: "Ben je er? Café Het Gat, net onder het station. Joop". Onderin het beeld niets, bovenin: **Ga naar Café Het Gat · 180 m**. Eén hint: "WASD of de stick om te lopen". | lopen |
| 1:15 | Bij de zuiduitgang roept iemand "Mijn tas!". Een dief rent langs; de actieknop zegt **Tackel**. | optioneel tackelen |
| 2:15 | Het Gat, met een neon koffiekop boven de deur. Deur en Joop zijn twee dingen. | binnengaan, praten |
| 2:45 | Gesprek, drie regels, twee antwoorden. "Drie kramen op de markt zijn me nog wat schuldig." A1 start. | kiezen |
| 3:15 | A1 op de Kanaalmarkt, 60 m. Gesprekspel bij elke kraam; de derde weigert: dreigen of een dag uitstel. | gesprekken |
| 5:45 | Terug bij Joop: XP en het klussenbord. Joop wijst één klus aan: **Winkeldiefstal bij de drogist**, 150 m, in Hoog Kwartier. Het doel staat meteen bovenin. | klus starten |
| 6:30 | De drogist: rekken, een camera met zichtbare kegel, de gezien-meter in de opdrachtregel. Wachten tot de camera wegdraait, pakken met je eigen hand in beeld, rustig naar het poortje. | sluipen, pakken |
| 8:00 | Wordt hij gezien: één ster, de cirkel op de minikaart, hint "Uit het zicht tot de ring vol is". De Stationsbrug en het spoortunneltje liggen binnen 100 m. | ontkomen |
| 9:00 | Uitslagkaart met de score en één zin waarom. | |
| 9:30 | Joop belt: "Open je telefoon eens." Opdrachten: **A2 Wielen**, daaronder de dagdoelen en "Klussen in de buurt". | kiezen |

Hints hooguit één per minuut, alleen als de speler het nog niet deed, uit te zetten in Instellingen.

## 10. HUD, kaart en telefoon

### 10.1 Wat je ziet (standaard Dynamisch)

| Onderdeel | Zichtbaar | Plek |
|---|---|---|
| Portret 40 met rangring en contant | altijd | linksboven |
| Energie, gezondheid (icoon + balk) | bij verandering 4 s, altijd onder 25%, in een missie | onder contant |
| Opdrachtregel (icoon, stap, afstand, pijl) | altijd; klapt na 8 s lopen zonder wijziging in tot icoon + afstand | onder het statusblok (staand), midden boven (liggend, desktop) |
| Minikaart | altijd buiten | rechtsboven: 96 staand, 80 liggend, 184 desktop |
| Sterren | alleen bij hitte ≥ 20 | onder de minikaart |
| Wijk en klok | 3 s bij binnenkomen, daarna bij tikken op de minikaart | onder de minikaart |
| Gezien-meter | alleen in een missie | in de opdrachtregel |
| Actieknop | alleen als er iets binnen bereik is | rechtsonder (72 staand, 64 liggend) |
| Voertuigknop | bij een voertuig of erin | links van de actieknop |
| Telefoonknop | altijd | rechtsonder boven de actieknop (liggend naast de minikaart) |
| Stick | tijdens aanraken | waar je duim neerkomt, linkerhelft; ver duwen is rennen |

Per onderdeel Altijd / Dynamisch / Uit in Instellingen, HUD-schaal 90-130%, linkshandig spiegelt alles. Platen
`rgba(14,22,27,.90)` zonder blur; tekst ≥ 13,5 px; kleuren en iconen uit de tokens van 03, geen eigen stadspalet. Tijdens lopen
hooguit 12% van het oppervlak; staand hooguit 14% van de hoogte binnen de veilige rand. Toestanden: Missie, Gezocht (opdrachtregel
"Raak ze kwijt · 35 s uit zicht"), Voertuig (minikaart zoomt uit), Binnen met paneel, Gesprek of minigame (alles weg), Filmmodus.

### 10.2 Meldingen

Eén wachtrij (`ui/melding.js`), alles bovenin. **Groot** (midden, 2,5 s): missie gelukt of mislukt met reden, aanhouding, nieuwe
wijk. **Gewoon** (4 s): staand en liggend één onder de opdrachtregel, desktop twee onder de minikaart; hooguit één per 6 s, gelijke
samengevoegd. **Stil**: badge op de telefoonknop. Tijdens missie, jacht of rit boven 20 m/s is alles wat niet bij het doel hoort stil.
De Stadsbode is altijd stil.

### 10.3 Minikaart en grote kaart

- **Minikaart** draait mee met de camera (instelling: noorden boven). Straal volgt de snelheid: lopen 60 m, rennen 80, fiets 110,
  auto 160, Ring 240, boot 200. Hooguit 12 markeringen: jij, doel (ruit, randpijl), route, zoekcirkel, agenten met kegel bij
  sterren, bekende opdrachtgevers, plekken uit de laag Opdrachten. Tik = grote kaart.
- **Grote kaart** (M, app Kaart) met het noorden boven en drie zoomstanden (Stad, Wijk, Straat). Markering = vorm (soort) + kleur
  (onderdeel) + icoon. Onbekend staat er niet op; gehoord = stippelrand ("Gerucht: ergens bij de Kanaalmarkt"); bekend = vol;
  gedaan = vinkje. Geheimen nooit. Dicht in drie soorten, nooit alleen kleur: slot + "Vanaf Dief · nog 380 XP", klok + "Open vanaf
  20:00", kroon + "Alleen voor High roller". Lagen: Opdrachten, Winkels en diensten, Vervoer, Bezit, Wijken, Verzameld; schakelaar
  "Ook wat nog dicht is"; zoekveld.
- **Plekkaart**: naam, wijk, één zin, open of dicht met reden, afstand, knoppen **Route** en **Snelreizen** of **Taxi hierheen**.
  Eén route tegelijk; een eigen punt (lang drukken) gaat voor het missiedoel. Route als stippen op straat.

### 10.4 Actieknop

```js
// elke 100 ms; kandidaten binnen 3 m (voertuig apart)
score = P[soort] - 1.0*afstand + 1.5*cos(hoek(kijkrichting, doel))
P = { missiedoel: 6, persoonMetMissie: 5, deur: 3, persoon: 2, ding: 1 }
// winnaar wisselt pas bij ≥ 0.5 hoger én 250 ms bovenaan; riskant (beroven, zakkenrollen, omkopen) alleen via het rad
```

De winnaar krijgt een ring op de grond, de rest een stip; het label staat bij de knop ("Praat · Ome Joop"), nooit boven het doel.
Bij meer kandidaten "+2" op de knop; vasthouden (300 ms of E) opent het rad met 2-6 vakken.

### 10.5 Telefoon (J, knop)

Je personage pakt zijn telefoon en blijft zichtbaar. Staand een onderblad tot 64 px onder de rand, liggend 400 px rechts, desktop
380 × 760 rechts. **Pauze**: zonder sterren en zonder missieklok staat de wereld stil; anders loopt hij door en staat bovenin
"De tijd loopt door". Startscherm: profielkop (tik = Jij met straatnaam, talenten en album), kaart **Nu** met de actieve opdracht en
één voorstel, en 8 apps:

| App | Inhoud | Lidverschil, hooguit één regel |
|---|---|---|
| Opdrachten | Nu, Verhaal, Klussen, Dag en week; filter "Kan nu"; gesorteerd op afstand; **Volgen** | VIP: "Kroonklussen · alleen High roller" ingeklapt onderaan |
| Kaart | de grote kaart | HR-plekken grijs met kroon |
| Berichten | gesprekken, meldingen, De Stadsbode | |
| Contacten | bellen = regelen: taxi, borg, crew, heler, woekeraar; prijs in de knop | |
| Bank | saldi, laatste 20 posten, deposito's en beleggen bekijken | VIP: storten en opnemen bij een automaat of bank, met Route |
| Garage | voertuigen, laten brengen, taxi, heli (HR) | |
| Bezit | woningen, zaken, panden, schuilplaatsen, kavels | VIP: kopen bij de notaris, met Route |
| Instellingen | camera, minikaart, HUD per onderdeel, schaal, plaat, tekst, linkshandig, stick, trillen, geluid, hints, latentietest; Naar het klikspel, Verhaalmodus, Stoppen | |

Een lidverschil staat nooit in een melding, in "Wat nu?" of als badge.

### 10.6 Panelen zonder klikspelscherm

Klikspelfuncties verschijnen als paneel binnen het gebouw (§2.3), met de onderdelen van de nieuwe UI van 03. Schermvullend zijn
alleen minigames en casinospellen (met je personage aan tafel). Pauzeren gebeurt met één vlag (`S2.lus.pauze(reden)`).
Bank, deposito en beleggen in de Onderbank en het filiaal (automaten alleen storten en opnemen); kleding in Maatwerk, Grachtwerk,
de marktkraam en de kast thuis; vastgoed bij de notaris; wapens bij Kogel & Zn; witwassen in de Wasserette, De Vuurtoren, het
casino, de Beurs, bij de notaris en bij Van der Plaat (de zes routes van 01); familie in het Familiehuis. Via de telefoon kun je
alles zien; HR kan ook bankieren, vastgoed kopen en 3 opgeslagen outfits wisselen.

## 11. Lidmaatschap in de stad

### 11.1 Vijf regels

1. Energie is de enige kraan voor geld. Wat geld oplevert kost energie tegen dezelfde `W(r)` als in het klikspel.
2. Extra inhoud betaalt in iets anders dan geld: toegang, gemak, reputatie, kleding, inrichting, titels.
3. Blijvende verhaalbeloningen zijn gemak of toegang, nooit een percentage.
4. Verhaal opent op rang; herhalende inhoud wisselt op vaste tijden (05:00, maandag, maand).
5. Wegblijven kost niets; afloop van een lidmaatschap kost niets (§11.4).

### 11.2 Verdeling

| Onderdeel | Gratis | VIP | High roller |
|---|---|---|---|
| Toegang | kijkmodus, één proefrit, één proefweek | hele stad, 14 wijken | plus Polderveld en Privéhaven |
| Plekken met een deur | Soendabuurt en Stationskwartier in de proefrit | 58 | 68 plus 6 achterkamers |
| Verhaal | A1 in de proefrit | A, B, C, finale: 24, plus D1 één keer als gast | alle 32 |
| Klussen | winkeldief in de proefrit | 60 + 12 huurmoordcontracten + familie | plus 12 Kroonklussen en de Kroonklus van de dag |
| Dagdoelen en contracten | 3 en 3 (01), alleen klikspel | 3 en 3, tot 2 dagdoelen als stadsvariant | plus het Kroon-contract |
| Maandinhoud (vanaf maand 2) | ziet het in De Stadsbode | Maandkraak | plus Kroonnacht |
| Reputatie | | straatnaam (30 levels) | plus Kroonreputatie (update 1) |
| Wijken tegelijk | | 3 | 5 |
| Crew op een klus | | 1 | 2 |
| Voertuigen | | fiets, scooter, eigen auto's, sloep, trein, pont, watertaxi, taxi | plus speedboot, jacht, sportauto's en motor, heli |
| Schuilplaatsen | | 2 te huur + verdiende | 4 te huur + penthouse, suite, jacht |
| Reizen (Kluiszaal, Landhuis) | | per trein | per jet, met een extra uitgang in de set |
| Bank, vastgoed, outfits | | zien in de telefoon, handelen ter plekke | alles in de telefoon, 3 outfitsets |
| Kleding | | winkels | plus HR-lijn in De Kroon (zelfde plafonds) |
| Buit per energie, kans, XP per klus, casinokansen | gelijk | gelijk | gelijk |

Tempo (energie, wachttijden, hitte, cel) volgt de factoren van 01. Crew neemt een deel van een kraak over, maar verandert kans en
buit niet.

### 11.3 Gratis: proeven zonder de stad weg te geven

- **Kijkmodus**: tab Stad in het klikspel en op de landingspagina toont een rondvlucht van 60 s door de echte engine.
- **Proefrit** (één keer, vanaf rang 1): de eerste tien minuten (§9), alleen Soendabuurt en Stationskwartier. Wat je verdient telt.
  Aan het eind één kaart: "Dit was de Soendabuurt. De stad heeft nog dertien wijken." Knoppen **Proefweek starten** en **Terug naar
  het klikspel**.
- **Proefweek** (één keer per account, vanaf rang 3, zelf te starten): 7 dagen High roller, zonder betaalgegevens, zonder
  aftelklok. Daarna terug naar gratis, met de afloopregels.
- Geen blijvend gratis gebied in de stad.

### 11.4 Als het lidmaatschap afloopt

Gaat in bij de volgende keer laden; een lopende missie maak je af. Proefweek, VIP en HR volgen dezelfde regels.

| Wat | VIP of HR wordt gratis | HR wordt VIP |
|---|---|---|
| Verhaal | voortgang bewaard, lopende missie op tussenstand | lijn D bevroren, terug als je HR wordt |
| Woning, zaken, panden | blijven van jou en werken in het klikspel | penthouse op slot; inhoud van de kluis naar je bank |
| Voertuigen | auto's in je klikspelgarage; scooter en sloep bewaard | jacht en speedboot in de Privéhaven; sportauto's en motor rijden gewoon |
| Wijken | bevroren: geen verlies, geen wijkronde | wijk 4 en 5 slapen tot je HR bent of er zelf één loslaat |
| Heelwaar in een schuilplaats | blijft liggen | uit penthouse, suite en jacht naar de achterkamer van Het Gat |
| Crew | blijft met level | tweede crewlid wacht in het Datacentrum |
| Kleding, album, titels | blijven | HR-lijn blijft draagbaar, niet meer te kopen; Kroonreputatie groeit niet |
| Dagdoelen en contracten | stadsvarianten worden klikspelvarianten | Kroon-contract loopt de week uit |

Terugkomen: "Terwijl je weg was" met wat er weer open is. Nooit "je raakt alles kwijt".

## 12. Code: wat blijft en wat nieuw komt

Alles in `public/stad2/` (04). De verhaalmodus houdt zijn bevroren kopie.

| Bestand | Besluit | Wat precies |
|---|---|---|
| `stad-verhaal.js` | logica overzetten | stappenmotor wordt de basis van `spel/missie.js` |
| `stad-missions.js` | gedeeltelijk | `sees`, `los`, `chase`, `far` naar `spel/zicht.js`; `KIND`, `LOC`, `ZLOC` en de koeriersterugval vervallen |
| `stad-police.js`, `stad-smeer.js` | logica overzetten | kegel, laatste plek, aanrijtijd, verstoppen, versperring, omkopen naar `spel/politie.js`; `P0.lkp‖G.P`, `carTarget` op je auto, de kansworp bij verstoppen en Dijkstra per auto vervallen |
| `stad-npc.js`, `stad-volk.js` | inhoud overzetten | getuigenformule, `wallet/tough/call`, herkenning, emote-reacties naar `spel/mensen.js`; dwalen en praatmenu van 9 keuzes vervallen |
| `stad-wijk.js` | overzetten | respect, bazen, taggen, De Kooi; dagelijks respectverlies (`:134-136`) vervalt |
| `stad-doen.js` | overzetten | bankjes, automaten, vissen, uitkijken, dobbelen, foto; lidbonus (`:25-28`) vervalt |
| `stad-leven.js` | overzetten | prestaties, taxi; aparte dagklussenlijst gaat op in de dagdoelen van 01 |
| `stad-geheim.js`, `stad-events.js` | inhoud | 12 geheimen herplaatst; 4 gebeurtenissen + 4 nieuw |
| `stad-race.js`, `stad-hond.js` | overzetten | 3 routes bij de lancering; hond in update 1 |
| `stad-vastgoed.js`, `stad-lots.js` | overzetten | kopen bij de notaris, kavels die groeien |
| `stad-nieuws.js`, `stad-naam.js`, `stad-emote.js`, `stad-vak.js` | overzetten | De Stadsbode als stille melding, straatnaam (30 levels, 12 talenten), 9 emotes |
| `stad-autos.js` | logica overzetten | eigen auto, inbreken, carjacken, werkplaats |
| `stad-mini.js`, `stad-kraak.js`, `stad-kit.js` | vervangen | `MG.play` met wereldpauze; dialoogkit wordt `ui/gesprek.js` |
| `stad-ui.js`, `stad-phone.js`, `stad-kaart.js` | nieuw | HUD, telefoon, kaart; de draaiende minikaart met N-merk en de randpijl blijven als idee; eigen kleuren vervallen |
| `stad-keuze.js`, `stad-entry.js` (keuzedeel) | weg | keuze Stad/Verhaal en "Betalen kan nog niet" |
| `stad-binnen.js`, `stad-interieur.js` | concept | iris rond het personage, wegzakkende muren, actieplekken, toestanden naar `spel/binnen.js`; handgeschreven bouwcode, `hoger` en `LMUL` vervallen |

**Nieuw**: `stad2/data/` (`plekken.js`, `klussen-stad.js`, `verhaal.js`, `kroon.js`, `bewoners.js`, `geheimen.js`, `verzamel.js`,
`kernen.js`), `stad2/spel/` (`missie.js`, `motoren.js`, `actie.js`, `politie.js`, `zicht.js`, `pad.js`, `aanhouding.js`,
`prikkel.js`, `bajes.js`, `ziekenhuis.js`, `crew.js`, `voertuig.js`, `snelreis.js`, `bezit.js`, `binnen.js`, `wijk.js`,
`mensen.js`, `doen.js`, `ritme.js`, `gebeurtenis.js`, `lid.js`, `start.js`), `stad2/ui/` (`hud.js`, `paneel.js`, `melding.js`,
`telefoon.js`, `kaart.js`, `gesprek.js`, `uitslag.js`).

**Gegevensvorm** (één sleutel in de spelstand; geld, hitte, XP en lidmaatschap staan op de server):

```js
S.stad = { v: 2,
  plek: { x: 1110, z: 430, binnen: null, deel: 'dom' }, doel: 'A2',
  missie: { id: 'A2', stap: 3, cp: 2, zaad: 81723, data: {} },
  verhaal: { A: 1, B: 0, C: 0, F: 0, D: 0 },
  wijk: { soenda: { resp: 12, van: null, aanval: null } }, slaap: [],
  band: { joop: 10 }, crew: [{ id: 'sanne', lv: 1 }],
  zak: [{ soort: 'horloge', klus: 'horloge' }], schuil: ['werfkelders'],
  jacht: null, kenmerk: { kleding: false, voertuig: false, gezicht: false },
  woning: { kamer: { anker: { a3: 'bank-leer-1' }, vloer: {}, wand: {} } },
  verz: { koffer: [], kijk: [], vis: {}, tag: [], geheim: [] }, naam: { lv: 1, xp: 0, tal: [] },
  kroonRep: 0, proef: { rit: null, week: null }, maand: { id: null, klaar: [] },
  inst: { cam: 'derde', minikaart: 'draait', hud: {} } }
```

`zak` bevat geen geldwaarde: de buit is bij `/api/klus/einde` al geboekt; heelwaar die je draagt bepaalt alleen beslag en
gewicht. Toegang:

```js
function magIn(plek, lid) {                       // lid komt van de server: {tier, proefrit, proefweekTot}
  const t = lid.proefweekTot > nu() ? 2 : lid.tier;
  if (plek.hr) return t >= 2;
  if (t >= 1) return true;
  return lid.proefrit === 'bezig' && ['soenda', 'station'].includes(plek.wijk);
}
```

## 13. Fasering

Omvang in bouwersdagen (bd) voor gameplay, inhoud en UI. Engine, gevels, bakens en modellen staan in 04. Volledige telling met
de bron per regel: bespreking §14.

### 13.1 Lancering (421 bd)

| Onderdeel | bd | Onderdeel | bd |
|---|---|---|---|
| Kaart, 14 wijken, kernen met norm, knelpunten, werfregels | 30 | Missiemotoren, 60 klussen geplaatst en afgesteld, huurmoord licht, familie | 72 |
| Interieurs: bouwdoos 20, 6 helden 24, 17 standaard 25,5, 24 varianten 12, 23 hallen 5,75, achterkamers 3 | 90 | Verhaal 32 missies en D1 als gast | 49 |
| Kroonklussen 12 | 12 | Dag en week: stadsvarianten, contracten, wijkaanval, tijdrit, Kooi-ladder, pokeravond, gerucht | 9 |
| Proefrit, proefweek, kijkmodus | 6 | Gebeurtenissen (8) | 4 |
| Verzamelingen en 12 herplaatste geheimen | 8 | Politie, aanhouding, Politiebureau, Bajes, ziekenhuis | 18 |
| Bezit, schuilplaatsen, woning-ankers, afloopregels | 15 | Bewoners en voorbijgangers | 25 |
| Wijken en 14 bazen | 8 | Voertuigen, snelreizen, watertaxi | 16 |
| Straatraces (3 routes) | 2 | HUD, meldingen, telefoon, kaart, panelen | 24 |
| Eerste tien minuten | 5 | Teksten nalopen | 10 |
| Testen en balans | 18 | **Totaal** | **421** |

Met 4 bouwers ±21 weken naast de engine, met 5 ±17 weken. Als de capaciteit vastligt, staat de volgorde om hooguit 11 bd te
snijden zonder de belofte te breken in bespreking §14.2.

### 13.2 Update 1 (47 bd, ±6 weken na de lancering)

Rijdend onderscheppen (10), 12 nieuwe geheimen (5), 6 gebeurtenissen (2), Kroonreputatie (3), gereedschap maandkraak en
Kroonnacht (4), jachtfeest (1), 3 straatraces (2), tram rijdbaar en motor voor VIP (6), hond (3), rangeerterrein (4), Nachtmarkt,
Boetiek, Havenloods 7 met heftruck en Atelier Lupo voor HR (4), eerste seizoen in de stad (3).

### 13.3 Later (83 bd plus ±7 bd per maand)

Huurmoord met dagschema's (8), eigen reis-sets voor Genève en Londen (6), stadsevenementen voor iedereen tegelijk (12),
Overkant-west (6), metro rijdbaar (6), Koppen van de werf en Lichtroute (3), seizoen 2 van het verhaal (36), 6 extra
Kroonklussen (6). Elke maand de maandlaag (±7 bd).

## Raakvlakken

| Ontwerp | Ik heb nodig | Ik lever |
|---|---|---|
| 01 spel en economie | de 60 klussen en hun regels als data zonder DOM; tickets `/api/klus/start` en `/einde`; hitte op de server; `W(r)`, `X(r)`; woningen, zaken, panden; dagdoelen met stadsvariant; menukaart met 58 / 68 plekken, 60 + 12 klussen, 24 + 8 missies; geen stadsfactor; proefweek van 7 dagen | klusnamen die de kaart volgen (§3.3); missiescore `s` (§3.1); waar elke zaak, woning en pand staat (§7); jacht en kenmerken naast de hitte |
| 02 techniek | tier, hitte en geld alleen van de server; `S.stad` v2 in het schema; tabellen `proef` en `stad_maand` | zaadregel voor klussen (§3.1) |
| 03 UI | HUD-onderdelen, tokens en iconen; nieuwe iconen `kaart`, `bericht`, `contact`, `woning`, `trein`, `boot`, `route`, `noord`; akkoord op meldingen bovenin en plaat 90% in de stad | HUD-regels en schetsen (§10) |
| 04 engine | kaart 2048 × 1536 als L; werf 29 m met tweede navlaag; De Wachter met achtkantige lantaarn; Reigerbrug 96 m; Dobbelstenen in Blaakhaven; bakenmist 0,25; 35 + 10 interieurs als scène, 23 hallen in de chunk; LOD0 van een persoon één draw call; snelheden 2,0 / 5,5 / 7,5; `S2.lus.pauze` | plekkenlijst met ankers (§2), kernen (§1.7), bewonersbudget (§5.3), voertuigen (§8), kaartschets |
| 06 karakter | `persoon*` in 3D en minigames; kledingeffecten die in de stad werken (gezien-meter, getuigen, deurman); kledingfilter per soort; 3 stukken voor de koffersets | kledingwinkels met verzonnen namen (§2.1), plekken waar je jezelf ziet |
| 07 casino | casinospellen als scherm aan tafel in Casino Royaal, De Kroon en De Gouden Draak | interieurs, salon privé |
| 08 website | getallen uit `LID`; proefweek; afloopregels in de voorwaarden | tabel §11.2, kijkmodus |

## Bouwvolgorde

1. **Motor en proefwijk**: `data/plekken.js` en `data/kernen.js` voor de Soendabuurt, `spel/missie.js`, `spel/motoren.js`
   (Gesprek, Ter plekke, Scherm), `spel/actie.js`, `ui/hud.js`, `ui/melding.js`, `ui/uitslag.js`. Test: `bedelen`, `pakketjes`
   en `tikkie` spelen.
2. **Eerste tien minuten**: `spel/start.js`, A1, Het Gat (held), Rooie Ron, `spel/politie.js`, `spel/zicht.js`, `spel/pad.js` voor
   ★1-2, `spel/prikkel.js`.
3. **Bouwdoos**: maten vastzetten, catalogus, `binnen-kijk.html`; proef met Het Gat, Onderbank en woning S.
4. **Domstad compleet**: plekken, interieurs, hallen, klussen tot Inbreker, lijn A, `ui/telefoon.js`, `ui/kaart.js`,
   `ui/paneel.js`, `spel/ritme.js`, `spel/mensen.js` met de hoofdpersonages van Domstad.
5. **Maashaven**: haven, boten en watertaxi (`spel/voertuig.js`), motoren Rit en Overval, lijn B, De Haak, Wielhaven, Graanbuurt.
6. **Grachtengordel**: grachten, casino, museum, Sluipen en Schaduwen, Grote kraak, lijn C, finale, reis-sets.
7. **High roller**: 10 plekken, 6 achterkamers, lijn D, Kroonklussen, heli, jacht, `spel/crew.js` met 2 plaatsen, `spel/lid.js`
   met proefrit, proefweek en afloop.
8. **Rest**: politie ★3-5 met heli en versperringen, `spel/aanhouding.js`, `spel/bajes.js`, `spel/ziekenhuis.js`, bezit,
   wijkbazen en wijkaanval, gebeurtenissen, verzamelingen, 28 wijkfiguren en 42 buren.
9. **Eindronde**: teksten, balans, alle klussen op twee telefoons en een desktop.

## Hoe we testen dat het af is

1. Elk van de 60 klussen en 12 Kroonklussen start, speelt en eindigt (Schoon, Gelukt, Half, Mislukt, Betrapt) op telefoon en
   desktop. Script: `KLUS_STAD` heeft precies de ids van 01, geen twee met dezelfde motor en plek, minigame gelijk aan 01.
2. Balans-sim: buit per energiepunt in de stad bij gemiddeld spel ligt binnen 5% van het klikspel; geen lid heeft per energiepunt
   meer dan een gratis speler.
3. 80% van de klussen duurt ≤ 4 minuten inclusief aanloop (gemeten met een bot die de route loopt).
4. Een nieuwe speler bereikt in een Playwright-run zonder hulp binnen 10 minuten het einde van A1 en de eerste klus; nooit meer dan
   één venster open.
5. Tijdens elke schermvullende minigame beweegt geen bewaker en loopt geen teller (posities voor en na).
6. Elke deur leidt naar een interieur of hal, of zegt waarom hij dicht is; geen gevel met een actie zonder ingang; `location.hash`
   verandert nooit in `/stad`.
7. Eén sterrenschaal in klikspel en stad; sterren = hitte van de server; geen politiecode leest je positie zonder melding of zicht
   (test: agent zonder `lkp` beweegt niet naar de speler); geen spawn binnen 55 m of in beeld.
8. Agent te voet is op elke ster langzamer dan de sprint; zoekstraal en kwijt-tijd volgens §6.2.
9. VIP-account: 58 open deuren, 10 dichte HR-deuren met uitleg. HR-account: 68 en 6 achterkamers. Proefweek geeft HR, daarna
   gratis zonder verlies (afloop-test op alle regels van §11.4). Tier komt van de server.
10. Dagdoelen bevatten nooit iets wat de speler niet kan doen (Groentje zonder auto, wapen of zaak).
11. `controleer.js`: kaart 2048 × 1536, elke kern ≥ 4 deuren en ≤ 80 m zonder iets om op E te drukken; ≥ 85% van de loopbare vakken
    ziet een groot baken; geen gebouw boven 25 m in het grachtzicht; elk stadsdeel ≥ 3 uitgangen waarvan 2 te voet.
12. Geen tekst met "beta", "Nog niet binnen", "Hier is nog niets te doen", gedachtestreepjes, merken of echte plaatsnamen in de
    stad (lijst van §1.9 nagelopen door de eindredacteur).
13. HUD staand ≤ 14% van de hoogte, knoppen ≥ 44 px, niets overlapt bij 360 × 640 tot 1920 × 1080, staand en liggend.
14. Bewonersbudget per klasse (§5.3) gehaald in `meet.js`; niemand verschijnt in beeld.

## Vragen voor de eigenaar

1. **Proef**: mag een gratis speler één proefrit en één proefweek van 7 dagen High roller krijgen, zonder betaalgegevens? (01 stelde
   een proefweekend van 48 uur voor.)
2. **Stadsdeelnamen**: Grachtengordel, Domstad en Maashaven houden, of ook die verzinnen? Maashaven is ook de naam van een echte haven.
3. **Andere spelers in de stad**: willen we later spelers elkaar laten zien (samen een kraak, wijken tegen elkaar)? v2 slaat wijkbezit
   per speler op; gedeeld bezit vraagt dan een ombouw.

## Bezwaar tegen de koers

Geen. Eén kanttekening voor de planning: de lancering kost 421 bd, ruim anderhalf keer wat v1 schatte. Dat is wat een afgewerkte
stad met deze inhoud kost; de keuze is meer bouwers of een latere datum, niet een halve stad.
