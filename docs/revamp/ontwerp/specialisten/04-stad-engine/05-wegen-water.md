# Specialist 04-stad-engine/05: wegen en water

Gelezen: `BRIEF.md`, `00-koers.md`, inventaris 06, concept-ontwerp `04-stad-engine.md` (vooral 3.2-3.6, 5.7, 7.3-7.4),
`05-stad-wereld.md` (1.1-1.4), `05-stad-kaart.svg`, de proef (`proef-stad/index.html:315-355`, `:462-475`) en de shots
`1-boven-dag` en `2-derde-dag`, plus de huidige graaf in `public/js/stad/stad-map.js:382-385`. Kleine rekensom voor de
kruispuntmaten en hellingen; verder niets gedraaid.

## 1. Wat de beste praktijk is

1. **Een weg is een as plus een dwarsprofiel (lijst stroken van links naar rechts: soort, richting, breedte).** Uit die ene
   bron komen wegdek, markering, rijstroken en looplijnen. Zo doen osm2streets en StreetGen het, en het voorkomt twee waarheden.
   [osm2streets](https://github.com/a-b-street/osm2streets) · [StreetGen, Cura e.a. 2018](https://arxiv.org/pdf/1801.05741)
2. **Kruispunten maak je niet met booleaanse bewerkingen maar door wegen terug te knippen en een veelhoek te lopen.**
   A/B Street: wegen verdikken, botspunten zoeken, elke weg terugknippen tot de grootste botsing (haaks), dan de punten op
   hoek sorteren tot één veelhoek. Valkuilen: te korte wegen tussen twee knopen, "spookbotsingen" van wegen die elkaar niet
   raken, vlinderveelhoeken bij verkeerde volgorde. Oplossing: korte wegen samenvoegen en schermafbeelding-diffs als test.
   [A/B Street, Intersection geometry](https://a-b-street.github.io/docs/tech/map/geometry/index.html)
3. **Bochten als lijnstuk plus cirkelboog**, want evenwijdige randen van een boog blijven concentrisch: geen zelfsnijding,
   geen gaten tussen stroken. [Sandbox Spirit, Simple geometry of roads](https://sandboxspirit.com/blog/simple-geometry-of-roads/)
4. **Verkeer rijdt op een strookgraaf met verbindingen door het kruispunt** (SUMO: `edge` → `lane` (index 0 = rechts),
   `connection` met `fromLane/toLane/via/dir/state`, en per kruispunt een matrix `foes/response` voor voorrang).
   [SUMO Road Networks](https://sumo.dlr.de/docs/Networks/SUMO_Road_Networks.html)
5. **Routes over een graaf, niet over een fijn raster.** Raster alleen voor de laatste meters; wegennet = knopen + vakken met
   afslagkosten; hiërarchisch zoeken voor lange routes. [Amit Patel, Map representations](https://theory.stanford.edu/~amitp/GameProgramming/MapRepresentations.html)
6. **Nederlandse maten** (CROW/ASVV): GOW30 met fietsstroken 5,80-8,40 m rijbaan, fietsstrook min. 1,70 ideaal 2,20, middenrijloper
   < 3,80; GOW50 rijbaan min. 5,80, ov-route 7,00, geen fietsstroken maar vrijliggend fietspad; 30 km/u-straten **zonder
   lengtemarkering**; rotonde de voorkeur op GOW-kruispunten. Woonstraat > 4,5, fietspad tweerichting 3,5, trottoir min. 2,0.
   [CROW Handreiking GOW30 (2023)](https://www.amersfoort.nl/sites/default/files/2025-09/2023-crow-handreiking-voorlopige-inrichtingskenmerken-gow30.pdf) · [CROW-dwarsprofielen (Lochem)](https://lochem.nl/fileadmin/internet-doc/Wonen-Leven-Vervoer/Verkeer-vervoertuigen-en-wegen/koedijk/Koedijk_-_CROW_dwarsprofielen.pdf) ·
   [TU Delft tabellenblad wegontwerp](https://ocw.tudelft.nl/wp-content/uploads/Tabellenblad-tentamen.pdf) · [Verkeerskunde, Wegmarkering fietspaden](https://www.verkeerskunde.nl/Uploads/2018/12/pdf-Wegmarkering-fietspaden-PDF.pdf)
7. **Amsterdamse kade**: peil −0,40 NAP, dekzerk blauwgrijze hardsteen 0,20 × 0,50 × 1,49 m, roodbruine baksteen in kruisverband,
   drenkelingentrap om de 50-60 m, aanmeerringen om de 5 m, witte meerpalen bij woonboten.
   [Gemeente Amsterdam, Beeldkwaliteitsplan kademuren](https://openresearch.amsterdam/image/2022/1/11/beeldkwaliteitsplan_kademuren_def_vastgesteld.pdf). Utrechtse werven liggen lager dan de straat, met paden onder de bruggen door (twee lagen op één plek): [OSM-forum, Werven langs grachten te Utrecht](https://community.openstreetmap.org/t/werven-langs-grachten-te-utrecht/96141)
8. **Borden**: palen ø 48-76 mm, antraciet in binnensteden, maten volgens NEN 3381.
   [Amersfoort, Uitvoeringsvoorschrift borden](https://amersfoort.nl/sites/default/files/Uitvoeringsvoorschrift%20verkeers-%20en%20straatnaamborden%20%28pdf%20492%20kB%29_1.pdf)
9. **Tuibrug**: Erasmusbrug 802 m, hoofdoverspanning ±284 m, pyloon 139 m (verhouding ±0,5), dek 33,8 m (4 rijstroken + 2
   tramsporen tussen de liggers, fiets en voet uitkragend), doorvaart 12,5 m, basculedeel 89 m. [Wikipedia, Erasmusbrug](https://en.wikipedia.org/wiki/Erasmusbrug)
10. **Goedkoop water**: kleur op diepte, fresnel naar de horizon, schuim langs randen; diepte- en kleurtextuur, breking en
    vlakspiegeling zijn de dure delen. Schuim kan ook uit een vooraf berekende afstand tot de oever.
    [Ameye, Stylized water shader](http://ameye.dev/notes/stylized-water-shader/) · [Envato Tuts+, Toon water for the web](https://code.tutsplus.com/creating-toon-water-for-the-web-part-2--cms-30485t)

## 2. Toets

**Goed.** Vectorkaart met wegprofielen, vooraf gebouwd (04 §3.2-3.4); profielen in meters met rijstrook 3,0-3,25, rood
fietspad, spoor 1,435 (04 §3.3); voorrang van rechts in de oude kernen en verkeerslichten op boulevards (04 §7.3); IDM voor
volgen; parkeervakken uit het profiel met instances (04 §7.4); watershader op het pixelraster zonder spiegel, schuim gebakken
(04 §5.7). De proef heeft een kloppende kadesprong (water −1,45 m, `index.html:475`) en klinkers in keperverband.

**Fout of zwak.**
1. **Impliciete kruisingen** ("ontstaan vanzelf waar lijnen elkaar raken, < 0,5 m", 04 §3.2). Breekbaar (punt 2 hierboven) en
   fout zodra lijnen elkaar kruisen op verschillende hoogte: de Ring over Lombok, bruggen over werfpaden, tunnels onder het IJ.
2. **Vloerhoogte `Uint8` × 5 cm vanaf −6 m** (04 §3.5) reikt van −6 tot +6,75 m en heeft één laag. Tunnels (−12 m), Maasbruggen
   (+9 m), het Ringviaduct (+6,5 m) en De Hef passen er niet in; een werfpad onder een brug evenmin.
3. **Routes over het 0,5 m-raster** (`nav.route`, 04 §2.3): de hele kaart is 15,4 M cellen. Te duur voor een GPS-lijn of een
   politieauto die de stad doorkruist.
4. **Maten spreken elkaar tegen.** Kaart 2048 × 1408 en stadsdelen noord/midden/zuid (04 §0) tegen 2400 × 1600 en NW/NO/ZW
   (05 §1.1). Boulevard 39 m (04 §3.3) tegen 30 m (05 §1.2: 2 × 2 + tram + fietspaden + stoepen van 5 m past niet in 30 m).
   Werfgracht water 12 m (04) tegen 18 m (05). Tuibrug 280 m overspanning en pyloon 120 m (04 §4, §5.9) over een Maas van 160 m
   met pyloon 80 m (05 §1.3): de verhouding van de Erasmusbrug (0,5) geeft bij 160 m precies 80 m, dus 05 klopt.
5. **Geen regels voor markering en borden.** 04 §3.4 noemt alleen "markeringen". Een streep van 10 cm is bij 16 texels/m 1,6
   texel: dat flikkert als textuur.
6. **Water: één vlak per waterlichaam per chunk** (04 §5.7) = meerdere draw calls waar gracht, IJ en haven samenkomen; de
   vlakspiegeling op ultra is een tweede scènepas voor weinig winst in pixelstijl.
7. **Peilen niet geregeld**: De Vaart verbindt het IJ (Amsterdams peil) met de Maas (kade 3 m hoog, 05 §1.2) zonder sluis.
8. **Proef, brug** (`index.html:346-353`): de onderkant van de boog ligt op `boog(t)` tot +1,30 m, het dek op +1,05 m. Vanuit
   een sloep steekt de boog door het dek. Onderkant moet `dek(t) − 0,45`. De kade heeft een witte rand van 0,32 m; echt is
   0,50 m blauwgrijze hardsteen.
9. **Huidige code** (`stad-map.js:382-385`): haaks raster zonder stroken of richting; alleen "rechts rijden met offset" blijft.

## 3. Aanbevelingen

### 3.1 Wegprofielen (gevel tot gevel, links → rechts in de rijrichting van het vak; maten in m)
| profiel | waar | opbouw | totaal | max |
|---|---|---|---|---|
| `grachtkade-ams` | De Gordel (halve) | stoep 2,0 tegel · rijbaan 3,5 klinker keper, eenrichting · parkeer/bomen 2,2 (vak 5,5, iep om 9,5) · kadestrook 1,3 (paaltjes, fietsen, dekzerk 0,5) · water | 9,0 + water | 30 |
| `straat-ams` | dwarsstraten | stoep 1,5 · rijbaan 4,5 klinker (eenrichting, fiets tegen) · stoep 1,5; paaltjes om 1,6 | 7,5 | 30 |
| `steeg` | Lichtkwartier, Domkwartier | 3,0-5,0 klinker zonder stoep, goot 0,3 in het midden | 3-5 | 15 |
| `werf-utr` (halve) | Werfgracht | stoep 1,5 · rijbaan 3,5 klinker · walrand 0,6 met hekje 0,9 hoog · *werf 4,5 op −3,8* · water | 10,1 + water 12 | 30 |
| `woonstraat` | Lombok, Rijnstad, Delfshaven | stoep 1,8 · parkeer 2,0 · rijbaan 5,0 klinker, tweerichting · parkeer 2,0 · stoep 1,8 | 12,6 | 30 |
| `fietsstraat` | Domstad, Maliebaan | stoep 2,0 · rijbaan 4,5 rood asfalt ("auto te gast") · stoep 2,0 | 8,5 | 30 |
| `wijkweg-30` | Lombok-hoofdstraat, De Kaap | stoep 2,0 · fietsstrook 1,7 · rijloper 2,4 asfalt · fietsstrook 1,7 · stoep 2,0 | 9,8 | 30 |
| `stadsweg-50` | lanen Zuidkant | stoep 3,0 · fietspad 2,2 · berm 1,0 · rijstrook 3,1 · middenberm 2,0 · rijstrook 3,1 · berm 1,0 · fietspad 2,2 · stoep 3,0 | 20,6 | 50 |
| `stationsstraat` | Stationskwartier | stoep 2,5 · fietspad 2,2 · 0,8 · bus 3,25 · 2 × 3,1 · bus 3,25 · 0,8 · fietspad 2,2 · stoep 2,5 | 23,7 | 50 |
| `boulevard-rdam` | Maasboulevard | stoep 4,0 · fietspad 2,5 · bomen 2,0 · 2 × 3,1 · 1,0 · trambaan 6,6 (gras, h.o.h. 3,0) · 1,0 · 2 × 3,1 · bomen 2,0 · fietspad 2,5 · stoep 4,0 | 38,0 | 50 |
| `havenweg` | Waalhaven | stoep 2,0 · fietspad tweerichting 3,0 · berm 1,5 · 2 × 3,5 asfalt · berm 2,5 | 16,0 | 50 |
| `ring` | De Ring | berm 2,0 · vluchtstrook 3,0 · 2 × 3,5 · 0,5 · middenberm met rail 2,0 · 0,5 · 2 × 3,5 · vluchtstrook 3,0 · berm 2,0 | 29,0 | 90 |
| `brug-ams` | 34 bruggetjes | stoep 1,5 · rijbaan 4,5 klinker · stoep 1,5 · borstwering 2 × 0,25 | 8,0 | 30 |
| `tuibrug` | Zwaanbrug | voet 2,0 · fiets 2,5 · tuizone 1,0 · 2 × 3,1 · trambaan 6,4 · 2 × 3,1 · tuizone 1,0 · fiets 2,5 · voet 2,0 | 32,0 | 50 |
| `spoor-2` | Sprinter | ballastbed 10,0, sporen 1,435 h.o.h. 4,0, bovenleidingpalen om 60 | 10,0 | 80 |

Vaste maten: stoepband 0,12 hoog (bij zebra en inrit 0,02); goot 0,3 donkere klinkers langs elke stoepband, kolk om de
20 m; langsparkeervak 2,0 × 5,5, haaks 2,5 × 5,0; rijstrook 3,1 (stad), 3,25 (bus, tram), 3,5 (haven, Ring); tramrails 0,07 staal
in het wegdek. **Volg 05 voor de kaart (2400 × 1600, indeling NW/NO/ZW) en zet de boulevard op 38 m** (05 §1.2 aanpassen).
Materiaal per strook: `klinker-keper` (rood-bruin, Ams), `klinker-elleboog` (grijs, Utr), `klinker-rood` (plateau, fietsstraat),
`asfalt`, `asfalt-rood`, `tegel-30`, `beton-rdam`, `werfsteen`, `grasbed`, `ballast`, `dekzerk`. **Uv langs de strook**
(u = afstand langs de as, v = afstand dwars), zodat het keperverband met de weg meedraait; op het kruispuntvlak uv in de
richting van de hoofdweg.

### 3.2 Kruispunten en rotondes zonder gaten
**Knoop expliciet**: elk vak verwijst naar `van`/`naar`-knoop; kruisen zonder gedeelde knoop is een brug of tunnel (`niveau`).
Bouwen per knoop (A/B Street-methode, met vaste regels):
1. Armen sorteren op hoek. Per paar buren (a, b) met hoek θ: snijpunt van de rijbaanranden ligt op
   `s = (w_b + w_a·cos θ) / sin θ` langs a (w = halve rijbaanbreedte, zonder stoep); de boogstraal R raakt op `s + R / tan(θ/2)`.
2. Terugknippen: per arm het maximum van beide kanten + 1,0 m (stopstreep) + 3,0 m als er een zebra komt.
   Voorbeelden: haaks, w 3, R 6 → 9,0 m; arm onder 60° → 15,6 m. **Hoek < 60° tussen buren of knoopafstand < 12 m = fout** in
   `controleer.js` (samenvoegen tot één knoop, zoals A/B Street met korte wegen).
3. **Kruispuntvlak** = per arm de snijlijn (alle strookgrenzen erop als hoekpunt, dus geen T-naden) plus de boog ertussen
   (segmenten van ≤ 1,5 m). Driehoeken met earcut. Stoep = dezelfde boog met R + stoepbreedte (concentrisch), stoepband erlangs.
4. **Delen, niet plakken**: armen eindigen op exact dezelfde hoekpunten, alles eerst afgerond op het 4 mm-raster van `.sch`.
5. **Rokje**: per chunk één grondvlak op y −0,03 in donker asfalt onder alle wegen; een naad toont dan nooit de lucht.
6. Hoogtes: rijbaan 0, markering +0,008 met `polygonOffset(−1,−1)`, stoep +0,12, plateau +0,10 met hellingen van 1,0 m.
7. Test: `controleer.js` rastert de wegomtrek per 0,25 m en eist dat elke cel door precies één driehoek bedekt is (gaten én
   dubbel); plus een schermafbeelding-diff van 6 vaste kruispunten in `meet.js`.

| ontmoeting | soort knoop | uitvoering | R stoephoek |
|---|---|---|---|
| steeg/woonstraat × idem, grachtkade × brug | `gelijk` (rechts voor) | plateau in `klinker-rood`, geen markering, geen borden | 4-6 |
| 30-straat × wijkweg-30 | `voorrang` | plateau, haaientanden + B6 op de zijweg, doorgaande fietsstroken | 6 |
| wijkweg/stadsweg × idem | `rotonde` (als 40 × 40 m vrij is) | enkelstrooks, zie onder | - |
| stadsweg, boulevard, stationsstraat | `licht` | stopstreep, fietsopstelvak 4 m, voorsorteerpijlen, VRI | 8-10 |
| havenweg | `licht` of `voorrang` | grote boog voor vrachtwagens | 15 |
| Ring-afrit | `ruit` | afrit eindigt op een `licht`-knoop op de onderliggende weg | - |

**Rotonde** (`soort: "rotonde"`): buitendiameter 32 m, rijbaan 5,25, overrijdbare band 1,5 (klinkers), middeneiland ø 18,5
met gras of een kunstwerk, toerit R 12, afrit R 15, druppeleiland ≥ 2,0 breed, fietspad rondom op 5 m van de ringrand (één auto
wacht ertussen), fietsers voorrang. Minirotonde ø 20 met helemaal overrijdbaar eiland waar minder plek is. In de graaf: ring
van strookstukken met een in- en uitvoegknoop per arm, voorrang voor de ring. (Gangbare CROW-maten; de bron zelf is betaald.)
**Verkeerslichten**: fasen uit de armen (tegenover elkaar samen), groen 18 s, geel 3, alles rood 2; tram vraagt voorrang.
**Gemeenschappelijk**: bochten binnen een vak als lijnstuk + boog met as-straal ≥ halve profielbreedte + 1 m (woonstraat 8,
stadsweg 25, Ring 250), anders fout.

### 3.3 Markering en borden
Markering als **geometrie** (één mesh per chunk, materiaal `kleur`, wit `#e9e6dc`, geel `#d8b43a` alleen tijdelijk), niet in
de textuur. Spelmaat = echte maat × 1,5 en minimaal 2 texels (0,125 m), anders verdwijnt hij op 450 spelpixels.
| soort | waar | spelmaat |
|---|---|---|
| geen lengtemarkering | alle 30-profielen, klinkers | (CROW GOW30) |
| kantstreep | stadsweg, havenweg, Ring | 0,15; Ring 0,20 |
| deelstreep | tussen stroken 50 km/u | 0,15 breed, 3 m streep / 3 m gat; Ring 3 / 9 |
| fietsstrook | wijkweg-30 | 0,15 onderbroken 1 / 1, fietssymbool om de 50 m |
| fietspad tweerichting | havenweg | middenstreep 0,10 onderbroken 1 / 2 |
| stopstreep | `licht`-knoop | 0,30 doorgetrokken over de rijbaan, 1,0 m voor het kruispuntvlak |
| haaientanden | `voorrang`, `rotonde` | driehoek 0,5 breed × 0,6 diep, 0,25 tussenruimte |
| zebra | woonwijk, station, Domplein | balken 0,5 × 4,0, tussenruimte 0,5 |
| blokmarkering | busbaan, uitvoegstrook | blokken 1,0 × 0,3, gat 1,0 |
| pijlen | voorsorteren | 5,0 lang, 1,0 breed, 2 per strook |

**Borden** als instances: één paal (0,08 × 2,9, antraciet `#383e42`) plus een bordvlak met `aBord`-index in een atlas van
32 vakjes. Rond 0,6, driehoek 0,9, vierkant 0,6, onderkant 2,2 boven de stoep, 0,6 m achter de stoepband, gericht naar het
aankomend verkeer. Set: B1, B6, B7, C1, C2 + eenrichting, 30-zone-begin/eind, max 50, E1, E4 (P), G5 (erf), fietspad,
fietsstraat, zebra, tram, doodlopend, snelweg, afritborden met wijknamen, straatnaambordjes. **Automatisch geplaatst** uit
knoopsoort en profiel (B6 bij elke haaientand, C2 aan het eind van elke eenrichting). Extra realisme voor weinig geld:
putdeksels om de 35 m, kolken langs de goot, olievlekken en lapjes asfalt als instanced vlakjes (decals, 1 draw call).

### 3.4 Gegevensformaat van de graaf
**Bron** (`bron/stad2/kaart/*.json`, vervangt `wegen` uit 04 §3.2; profielen in `stijlen.json`):
```json
{ "knopen": [ { "id": "k412", "p": [402.0, 131.0], "y": 0, "soort": "gelijk|voorrang|rotonde|licht|ruit|eind|veerstoep",
                "hoofd": ["v40","v41"], "rotonde": { "D": 32 } } ],
  "vakken": [ { "id": "v40", "van": "k412", "naar": "k413", "lijn": [[402,131],[520,128]], "y": [0, 0],
                "profiel": "grachtkade-ams", "richting": "heen|beide", "max": 30, "naam": "Keizersgracht",
                "klasse": 1, "niveau": 0, "brug": null, "tunnel": null } ],
  "bruggen": [ { "id": "b-smal", "vak": "v77", "soort": "boog|ophaal|hef|tui|vast|werf", "doorvaart": 2.1,
                 "open": { "elke": 720, "duur": 60 } } ],
  "veren": [ { "id": "pont1", "van": "k800", "naar": "k801", "soort": "pont|waterbus|trein", "elke": 90, "duur": 55, "auto": true } ] }
```
`klasse` 0 steeg · 1 woon/30 · 2 wijkweg · 3 stadsweg · 4 Ring; `niveau` −1 tunnel, 0 maaiveld, 1 brug/viaduct. Profiel-stroken:
`{ "soort": "stoep|fiets|parkeer|rij|bus|tram|berm|kade|werf|spoor", "b": 3.1, "richting": 1|-1|0, "mat": "asfalt", "h": 0 }`.
**Afgeleid** (door `wereld/wegennet.js`, dezelfde code in het bouwscript en in een worker bij het laden, ±10 ms):
- `strook` `{ id: "v40:3", vak, soort, offset, lijn (Float32), lengte, max }`, index 0 = rechts (SUMO).
- `verbinding` `{ van: strook, naar: strook, via: boog (punten), dir: "s|l|r|t", knoop, wacht: [verbinding-indexen] }`;
  `wacht` = wie voor gaat, afgeleid uit knoopsoort (rechts voor, hoofdweg, ring, lichtfase). Conflicten = snijden de bogen.
- `looplijn`: middenlijn van elke stoep, verbonden over zebra's en kruispuntranden; `vaarweg`: middenlijn van water ≥ 8 m.
Opslag: **knopen en vakken komen in `kaart.json`** (±1.500 knopen, ±2.500 vakken, ±60 kB gzip): routes voor GPS, politie,
taxi en minikaart. Stroken en verbindingen worden afgeleid, niet bewaard. Wegdek, markering en borden zitten gebakken in de chunks.
**Eén graaf voor alles**: `nav.route(van, naar, {soort})` = A* op vakniveau (staat = vak + richting, afslagkosten links 4 s,
rechts 2 s, keren 20 s, wachtkosten pont 45 s), heuristiek afstand / vmax; voor lange routes eerst alleen klasse ≥ 2. Het
0,5 m-raster alleen voor de eerste en laatste 30 m en voor uitwijken. Verkeer rijdt de strooklijnen, voetgangers de looplijnen,
boten de vaarwegen, de tram de tramstroken. Brug open of wegversperring = vak tijdelijk dicht (`wegen.sluit(id, tot)`), wat
IDM ziet als stilstaand voertuig op de stopstreep. Ook de HUD-straatnaam, de minikaart (vakken met profielbreedte in
`kaart-256.png`) en de versperringen van de politie (knopen met `brugkop`/`ruit`) lezen deze graaf.

### 3.5 Hoogte, bruggen en tunnels
**Chunkformaat aanpassen**: vloerhoogte `Int16` in cm (±327 m) en een **tweede laag** als dunne lijst
`[celindex Uint16, hoogte Int16, bits Uint8]` voor de paar procent cellen met iets erboven of eronder (werf onder brug, Ring
boven Lombok, tunnelmonden). Auto's gebruiken die laag niet: zij volgen `y` van het vak. Hellingen in het spel ≤ 6% (echt 4-4,5%),
lengteprofiel als parabool.
| brug | soort | maten |
|---|---|---|
| Grachtbruggetjes (34) | vaste boog, baksteen, witte rand, lichtjes | 8 breed, overspanning = water, dek midden +1,30, onderkant boog dek − 0,45 → doorvaart 2,0 boven peil −1,4 |
| Smalle Brug (baken) | dubbele ophaalbrug, wit, houten balans op portaal | klep 2 × 6,0, open 60 s om de 12 speluur-minuten en bij 5 sterren |
| Werfbruggen | laag gewelf over de werf | dek op straatpeil; werfpad eronder door (tweede laag), doorvaart 2,4 |
| Bruggen over De Vaart (4) | basculebrug, staal | 18 breed, dek +2,0 |
| Zwaanbrug | tui, één schuine pyloon | 160 hoofdoverspanning, 60 achteroverspanning, pyloon 80, 32 tuien, dek midden +10 (doorvaart 9-10), aanbrug op land ≤ 90 m |
| Rode Brug | stalen kokerligger, 3 velden | 20 breed, dek +9 |
| De Hef | hefbrug, groen vakwerk, 2 torens 45 m | alleen spoor + voet; dek gaat 30 m omhoog voor 90 s |
| Ringbrug, Rijnstadbrug | betonnen ligger | 29 / 16 breed, dek +9 |

**Tunnels** (Maastunnel 600 m, IJtunnel ±450 m): vloer −12, open toerit tussen keerwanden 120 m, dicht deel daartussen.
In het dichte deel schakelt de engine naar **tunnelstand**: stadschunks niet tekenen behalve de twee monden (portaal), TL-band
als emissie (geen echte lampen), belichting +0,3, galm op het geluid. Snelheid 50, geen stoep, wel een vluchtdeur om de 100 m.
**Spoor** zonder overwegen in de stad (viaducten), één overweg met bomen in Rijnstad als sfeer.

### 3.6 Water
- **Waternetten met één peil** (kade = 0): Noord (IJ, grachten, De Vaart tot de sluis) −1,4; Domstad (Singel, Werfgracht) −4,6
  met werf −3,8; Zuid (Maas, havens) −3,0. **Sluis in De Vaart** bij z ±1000 (boten wachten 30 s, deuren als baken).
- **Één watermesh per chunk** voor alle water, met attributen `aSoort` (gracht/rivier/haven: kleur en golfhoogte ×1 / ×2,5),
  `aKant` (afstand tot de kade 0-3 m, gebakken), `aSchaduw` (onder bruggen 0,45) en `aStroom` (richting voor de Maas).
  Watervlak loopt 0,4 m onder de kademuur door: geen naad bij de waterlijn.
- **Shader zonder diepte- of kleurtextuur**: normaal uit vier sinussen op 8 per meter (zoals de proef), fresnel naar de lucht,
  zonglinstering, schuimband `aKant < 0,5 + 0,15·sin(...)` in `#cfd8d4`, hoogtemist. Geen vlakspiegeling, ook niet op ultra.
  Dezelfde golffunctie in JS voor het dobberen van boten.
- **Kademuren** als extrusie van de wateromtrek van 0 tot peil − 0,6: Ams baksteen `#8a4a36` met dekzerk 0,5 × 0,2 `#8e959a`,
  drenkelingentrap om de 55 m, ringen om de 5 m (instances); Utr natuursteen met werfkelderbogen 3,2 om de 4,5 en trap om de 40;
  Rdam beton met bolders om de 15 m en kade 3,0 hoog; oevers (Singel, Rijnstad) als talud 1:2 met stortsteen op de waterlijn.
- **Boten en kielzog**: kielzog als 12 instanced vlakjes achter elke boot (1 draw call voor alle boten), boeggolf als 2 vlakjes.
- **In het water vallen**: zwemmen 1,0 m/s, eruit alleen via trap, werftrap of steiger; auto erin = weg (takelen bij de garage).
- **Vaarregels**: sloep ≥ 8 m water, speedboot en rondvaart ≥ 15 m, doorvaart per brug in de graaf.

## 4. Wat eruit kan en wat moet blijven
**Eruit**: impliciete kruisingen; `Uint8`-vloerhoogte met één laag; A* over het fijne raster voor lange routes; een watervlak per
lichaam; vlakspiegeling; markering in de grondtextuur; de haakse graaf van `stad-map.js`; boulevard 30 m en tuibrug 280/120.
**Blijven**: vectorkaart met profielen en vooraf bouwen; rechts rijden met offset en IDM; voorrang van rechts in Gordel en
Domstad; parkeervakken uit het profiel; de watershader van de proef (pixelraster, geen spiegel); de kadesprong van ±1,4 m;
klinkers in keperverband; kaartregels in `controleer.js`, uitgebreid met: knoophoek ≥ 60°, knoopafstand ≥ 12 m, bochtstraal,
gatentest, elke eenrichting heeft een uitweg, elke strook bereikbaar (sterk samenhangend per soort), doorvaart per brug.

## 5. Vijf beslispunten
1. **Expliciete knopen met `niveau` in plaats van kruisingen uit aanraken.** Advies: ja. Risico als niet: spookkruisingen op
   bruggen en viaducten, gaten en vlinders in het wegdek, en verkeer dat van de Ring op Lombok afslaat.
2. **Vloerhoogte `Int16` cm plus een dunne tweede laag in `.sch`.** Advies: ja, kost ±2 kB per chunk. Risico: geen tunnels,
   geen Maasbruggen hoger dan 6,75 m, geen werfpad onder een brug, en de werven uit 05 kunnen niet.
3. **Kaart en bruggen van 05 aanhouden en 04 erop aanpassen** (2400 × 1600, Zwaanbrug 160/80), en in 05 §1.2 twee maten
   bijstellen: boulevard 30 → 38 m, Werfgracht 18 → 21 m tussen de walmuren (12 water + 2 × 4,5 werf). Advies: ja. Risico: bouwscript en kaartmakers werken met twee
   getallen; de tuibrug past niet over de Maas.
4. **Eén graaf (knopen + vakken in `kaart.json`, stroken afgeleid) voor wegdek, verkeer, routes, minikaart en politie.**
   Advies: ja. Risico: auto's die naast het getekende wegdek rijden, een GPS-route die over een open brug gaat, dubbel onderhoud.
5. **Water als één mesh per chunk met gebakken attributen, waternetten met één peil en een sluis.** Advies: ja; vlakspiegeling
   schrappen. Risico: 3-5 extra draw calls per chunk aan de waterkant, zichtbare traptreden in het water waar De Vaart de Maas
   raakt, en een duurdere stand ultra die niemand mist.
