# 04-09 · Botsingen en navigatie in de nieuwe stad

Specialist botsingen en navigatie bij `04-stad-engine.md`. Gelezen: BRIEF, koers, inventaris 06 en 07, ontwerp 04 en 05,
en `public/js/stad/` (`stad-map.js`, `stad-game.js`, `stad-cars.js`, `stad-police.js`, `stad-missions.js`).

## 1. Wat de beste praktijk is
1. **Geen natuurkundebibliotheek, wel een kinematische regelaar**: bewegen, raken, terugduwen langs de normaal en de rest
   van de beweging langs het vlak houden ("botsen en glijden", Fauerby). Snelle dingen krijgen substappen, anders schieten
   ze door dunne muren (Catto). Voor een 2,5D-stad is dit genoeg: alles staat op een vloer, alleen de hoogte verschilt.
2. **Gestapelde vloeren per cel**: Recast maakt een "compact heightfield", per rastercel een lijst vloerstukken (spans) met
   vrije hoogte erboven. Een figuur staat op het stuk binnen zijn staphoogte. Zo bestaan werf onder straat, brugdek boven
   water en tunnel onder rivier naast elkaar (Mononen). Dat idee nemen we over, de navmesh niet.
3. **Raster voor kort, abstracte graaf voor lang**: HPA* legt ingangen op de randen van vakken en rekent de kosten ertussen
   vooraf; zoeken is A* op een kleine graaf plus verfijnen van alleen het begin (Botea e.a.). Werkt ook als verre vakken
   niet geladen zijn.
4. **Routezoeken spreiden**: vast budget per beeld, wachtrij, A* die kan pauzeren, buffers zonder allocaties (Rabin en
   Sturtevant, Game AI Pro h. 17).
5. **Stroomveld bij één doel voor velen**: één Dijkstra vanaf het doel, elke agent leest de richting uit zijn cel
   (Emerson, Game AI Pro h. 23; Red Blob Games; Treuille e.a.). Precies de politie die de speler zoekt.
6. **Voorspellend ontwijken**: ORCA/RVO2 is de norm; goedkoper en voor voetgangers even geloofwaardig is een kracht op de
   tijd tot botsing (Karamouzas, Skinner, Guy), bovenop Reynolds' sturen.
7. **Raster boven boom**: bij gelijkmatig verdeelde, even grote objecten is een uniform raster of hash sneller en elke stap
   goedkoop opnieuw te vullen (Teschner e.a.).
8. **Vooraf bewijzen dat niets vastloopt**: bereikbaarheid en randen controleren in het bouwscript, plus een "laatste goede
   plek" tijdens het spelen.

## 2. Toets
**Goed in de huidige code**: botsen per as met glijden, kleinere straal om los te komen, na 0,5 s naar een vrije plek
(`stad-game.js:271-275`); kleine dingen als echte cirkels in emmers van 4 m (`stad-map.js:216-219`); A* met hergebruikte
typed arrays, stempelteller en gladtrekken (`stad-map.js:315-335`); auto als rechthoek met uitduwen, SAT tussen auto's en
`unstick` via de eigen rijstrook (`stad-cars.js:148-236`); politietoestanden zien, laatst bekende plek, zoeken
(`stad-police.js:100-110`).

**Fout of zwak in de huidige code**
- Muren op een 1-m-raster: schuine gevels worden trappetjes; `canStand` test vier hoekpunten (`stad-map.js:310`), dunne
  palen ertussen worden gemist.
- `findPath` mag 420.000 stappen in één aanroep (`stad-map.js:325`): een onmogelijk doel is een lange taak. Elke agent te voet
  vraagt elke 0,8-1,2 s een volledige route (`stad-police.js:96`): zes agenten, zes pieken.
- Politieauto: Dijkstra met `Set` en lineair minimum, O(n²), elke 0,8-1,6 s per auto; `roadPoint`/`nearNode` lopen alles
  af (`stad-police.js:20-23`). Raakt hij de wegrand, dan springt hij naar de weg (`:85`).
- Voetgangers dwalen in vier richtingen (`stad-game.js:161-163`) en ontwijken alleen de speler. Drie zichtlijncodes
  (inventaris 07, punt 21). Geen hoogte: nergens op of onder (inventaris 06, 1.7).

**Concept-ontwerp 04**
- Goed: nav-raster 0,5 m per chunk met bits, `bots.cirkel/obb/straal`, camera tegen veelhoeken, rijlogica overnemen,
  kaartcontrole "elke loopbare plek bereikbaar" (3.6).
- **Fout**: 3.5 geeft één vloerhoogte per cel. Dan kan een werfkelder niet onder de straat, een boot niet onder een brug
  waar mensen overheen lopen, een tunnel niet onder de Maas. 5.9 belooft "twee hoogtes"; het formaat levert dat niet.
- **Fout**: 5 cm vanaf −6 m reikt tot +6,75 m; tuibrug, viaducten en Maastunnel vallen erbuiten.
- Zwak: `nav.route` synchroon, geen budget voor routes in 11.1, niets over ongeladen chunks behalve de laadring, geen
  beweegbare bruggen (ontwerp 05 1.3 en 6.1 laten De Hef en ophaalbruggen opengaan), geen veegtest voor auto's tot
  160 km/h (0,74 m per stap).
- Ongelijk met 05: kaart 2048 × 1408 tegen 2400 × 1600, lopen/rennen 2,0/5,5 tegen 2,2/6,0. Het aantal chunks (176 of 247)
  bepaalt de grootte van de abstracte graaf; graag één keuze.

## 3. De aanpak
### 3.1 Drie lagen
| laag | vorm | waarvoor |
|---|---|---|
| vloer | raster 0,5 m met gestapelde spans | hoogte, wie mag waar (lopen, rijden, varen), routes, stroomveld |
| muren | eenzijdige lijnen, cirkels, gedraaide dozen, elk met hoogteband; emmers van 4 m | botsen van iedereen, camera, zicht |
| beweeglijk | ruimtelijke hash van 4 m, elke stap opnieuw | mensen en voertuigen onderling, aanrijden, ontwijken |

Het raster zegt *waar* je mag zijn, de lijnen zorgen dat je er *netjes* langs schuift. Het bouwscript maakt de lijnen uit
het raster: elke overgang loopbaar/niet-loopbaar en elk hoogteverschil boven 0,35 m krijgt een lijn (kademuur, werfrand,
reling). Een rand zonder lijn kan dus niet bestaan.

### 3.2 Gegevensvormen
```
c_07_04.nav   (los van .sch; gzip ±60-130 kB, in het geheugen ±200-260 kB)
kop     { cx, cz, versie, nSpan, nVlak, nLijn, nCirkel, nDoos, nPortaal, poorten:[...] }
cel     Uint8 [256*256]  laagste vloer: 0 lopen 1 rijden 2 varen 3 stoep 4 oversteek 5 noodrijden 6 deur 7 meer
vloer   Uint8 [256*256]  index in vlakken (0 = geen vloer)
ruimte  Uint8 [256*256]  afstand tot de dichtstbijzijnde lijn in 0,1 m (afstandstransformatie)
plafond Uint8 [256*256]  vrije hoogte in 0,1 m (255 = open lucht): kelders, boten onder bruggen
vlakken Float32 [n*3]    a, bx, bz -> h = a + bx*lx + bz*lz   (≤ 255 per chunk: trap, helling, brugboog)
extra   Uint16 cel[n] · Uint8 bits[n] · vloer[n] · ruimte[n] · plafond[n]   gesorteerd op cel, dan hoogte
lijnen  Float32 [n*4] x0,z0,x1,z1 · Int16 [n*2] yMin,yMax (cm) · Uint8 soort (gevel, kade, reling, muur, laag)
cirkels Float32 [n*3] x,z,r · Int16 yMin,yMax      dozen Float32 [n*5] x,z,ry,hl,hb · Int16 yMin,yMax
emmers  Uint16 [32*32+1] begin · Uint16 [m] verwijzing (2 hoogste bits: lijn/cirkel/doos)
portalen [{rand, laag, van, tot, h}] · Uint16 [p*p] afstand tussen portalen in dm
poorten  [{id:'de-hef', cellen:Uint16Array, aan, uit, lijnen:[...]}]
```
- Lijnen zijn **eenzijdig** (vrije kant links van x0→x1): uitduwen gaat altijd naar de vrije kant, ook als een auto er een
  stap doorheen schoot. Goedkoopste bescherming tegen door muren rijden.
- De basiscel is de **laagste** vloer (kelder, water onder de brug, tunnelbuis), `extra` ligt erboven (straat, brugdek,
  maaiveld). Hoogte via vlakken: vloeiend over een brugboog, elk bereik (tunnel −20 m, tuibrugdek +14 m).
- `kaart.json` krijgt de **abstracte graaf** (alle portalen, ±40 per chunk, 7.000-10.000 knopen, ±250 kB ongezipt) en de
  **stoepgraaf** op hoog niveau. Die is er altijd, ook voor ongeladen chunks.

Agent: `{ x, z, y, r, hoogte, soort:'voet'|'auto'|'boot', vx, vz, mag, goed:{x,z,y,t}, vastT, route:{punten, versies, i}, veld }`

### 3.3 Bewegen en botsen (elke stap van 1/60 s)
```
beweeg(a, dx, dz):
  n = max(1, ceil(hypot(dx,dz) / (0.5 * a.rKlein)))       // auto: rKlein = halve breedte, 1-3 substappen
  herhaal n keer:
    kx, kz = a.x + dx/n, a.z + dz/n
    s = span(kx, kz, a.y, staphoogte[a.soort])            // lopen 0,35 · auto 0,25 · boot 0
    als !s of !(s.bits & a.mag): glij per as langs de rasterrand; volgende
    3 keer: duw uit lijnen/cirkels/dozen met yMin < a.y + a.hoogte en yMax > a.y + staphoogte
    a.x, a.z = kx, kz;  a.yDoel = hoogte(s)
  a.y: omhoog direct tot staphoogte, omlaag met 9 m/s² (alleen een trede, nooit een val)
  vrij (overlap ≤ 2 cm) en s geldig: a.goed = {x,z,y,t};  na 3 mislukte pogingen: terug naar a.goed
```
- **Speler**: straal 0,28 m (schouders 0,46), hoogte 1,80, staphoogte 0,35 (stoepje en trede 0,17). Op 7,5 m/s is een stap
  0,125 m, kleiner dan de straal: geen substappen nodig.
- **Voetgangers** < 30 m als de speler; verder weg zonder muurtest langs stoeplijnen die vooraf vrij zijn.
- **Auto's**: rechthoek tegen lijnen, cirkels en dozen met SAT, uitduwen en impuls uit `stad-cars.js:148-236`; substappen
  zodra `v·dt > 0,4 m` (vanaf 86 km/h); hoogte en kanteling uit de vloer onder de vier wielen.
- **Boten**: cirkel (sloep) of twee cirkels, alleen `varen`, en `plafond ≥ boothoogte` (sloep 1,2, speedboot 1,6 m, zoals
  04 7.2). Te laag: de brug is een muur, melding "Te hoog voor deze brug".
- **Vallen kan niet**: hoogte komt altijd uit een span; water, werfrand en reling zijn lijnen (beslispunt 5).
- **Trap** = hellend vlak (17 cm per 0,29 m); **kelder** = basisspan met plafond 2,4 m onder een straatspan; **tunnel**
  idem met alleen `rijden`. De camera gebruikt `plafond` om in kelder of tunnel dichterbij te komen.
- **Beweegbaar**: een ophaalbrug of De Hef zet zijn `poort` om (bits uit, tijdelijke lijnen aan, abstracte rand op
  oneindig) en hoogt `versie` op; routes met een oude versie worden opnieuw gezocht. Pont en waterbus zijn platforms: wie
  erop staat krijgt `op: platformId` en lokale coördinaten.

### 3.4 Ruimtelijke indeling
- **Statisch**: emmers van 4 × 4 m (32 × 32 per chunk), vooraf gevuld; een cirkel tot r 2 m kijkt in hooguit 4 emmers
  (dichtste Amsterdamse straat ±10-25 dingen per emmer).
- **Beweeglijk**: één hash over de wereld, `kop Int32Array(4096)`, `volgende Int32Array(512)`, sleutel
  `((ix*73856093) ^ (iz*19349663)) & 4095` (Teschner); auto's in elke emmer die hun omhullende raakt.
- **Stralen** (camera, zicht): DDA door de emmers (Amanatides-Woo), alleen lijnen met `yMax` boven ooghoogte − 0,3 m. Eén
  functie `bots.zicht(a, b, ooghoogte)` voor politie, getuigen en missies.
- Geen boom: de stad is gelijkmatig vol; een raster heeft vaste kosten en geen onderhoud bij verplaatsen.

### 3.5 Routes
| wie | hoe | hoe vaak |
|---|---|---|
| voorbijgangers | **stoepgraaf**: middellijnen van stoepen, pleinpaden, werven en trappen, oversteken bij zebra's en kruisingen; wandelen zonder terugkeren, soms een doel (etalage, bank, halte) | bij elke knoop, geen A* |
| missiefiguren, getuigen, klikken op de kaart | HPA*: abstracte graaf, dan raster-A* hooguit twee chunks vooruit, gladtrekken met `ruimte ≥ r` | eenmalig; opnieuw bij nieuwe versie of vast |
| agenten te voet | **stroomveld** naar de speler (gezien) of laatst bekende plek, venster 64 × 64 m (128 × 128 cellen) rond het doel; daarbuiten HPA* tot de rand | nieuw veld per 0,25 s als het doel > 1 m verschoof, gespreid over 4 stappen |
| politieauto's | A* op de rijstrookgraaf plus **noodrijden** over stoep en plein waar het mag (geen paaltjes, ≥ 2,6 m breed), kosten × 3 | elke 1 s of als de speler van weg wisselt |
| politie in zicht en < 40 m | geen route: achtervolgen op het onderscheppingspunt (Reynolds "pursuit", vooruit `d / v`, max 1,5 s) met drie voelsprieten | elke stap |
| boten | A* op een grof varen-raster van 1 m per waterlichaam | eenmalig |

- **Stroomveld**: Dial (emmerwachtrij, kosten 10 recht, 14 schuin, niet schuin langs hoeken), `+20` waar `ruimte < 0,6 m`
  zodat niemand langs gevels schuurt. Richting bilineair uit vier cellen (geen zigzag). Werkt over spans: trap op, kelder in.
- **Wachtrij**: `nav.verzoek(van, naar, opties) → belofte`, budget 0,5 ms per beeld (telefoon midden), gemeten per 64
  uitbreidingen; een onafgemaakte A* gaat volgend beeld verder. Wie wacht, loopt recht op het doel af bij vrij zicht,
  anders kijkt hij even rond.
- **Begrensd**: raster-A* stopt na 6.000 uitbreidingen en valt terug op de abstracte route. Onmogelijke doelen ziet de
  abstracte graaf al (andere component) en kosten bijna niets.
- **Buffers**: pool van 2 zoektochten met `Float32Array g`, `Int32Array van`, `Uint32Array stempel` voor 2 chunks; hoop
  in twee typed arrays, geen `[a,b]=[b,a]`.

### 3.6 Ontwijken
- Voorbijgangers houden rechts (0,4-0,8 m van de middellijn) met de tijd-tot-botsing-kracht `k·e^(−τ/τ0)/τ²`, τ0 = 3 s,
  hooguit 6 buren binnen 4 m, op 10 Hz; scheiding als iemand toch binnen 0,6 m komt. Daarna altijd de muurtest.
- Achtervolgers: dezelfde kracht, maar de speler is geen obstakel.
- Auto's onderling: IDM en voorrang (specialist verkeer), hier alleen de SAT-impuls. Voetganger op de stoep die een auto
  binnen 1,5 s ziet komen springt opzij (met muurtest); boven 4,5 m/s omver zoals nu (`stad-cars.js:239`).

### 3.7 Als een chunk nog niet geladen is
1. **Nav eerst**: `.nav` wordt een ring verder geladen dan LOD0 (5 × 5 rond het focus plus 2 s vooruit) en als eerste
   uitgepakt in de worker. Geheugen 25 × 260 kB ≈ 6,5 MB.
2. **Speler en eigen voertuig**: een ongeladen chunk is een zachte muur. Topsnelheid `√(2·9·(d − 5))` met `d` de afstand
   tot de rand in de rijrichting: de auto remt af, botst niet. Het debugpaneel telt het als fout.
3. **AI in verre chunks** loopt als schaduw op 2 Hz over de abstracte graaf en de wegengraaf uit `kaart.json`, zonder botsen;
   bij `chunk:geladen` landt iedereen met `nav.dichtstbijVrij` op een geldige span.
4. **Routes naar ongeladen gebied**: abstract deel direct, verfijnen na `chunk:geladen`.
5. **Opgeslagen plek**: wachten op `chunks.klaar(x,z,1)` en altijd controleren met `dichtstbijVrij` (een kaartupdate kan
   er een muur op hebben gezet).

### 3.8 Nooit vast
- **Laatste goede plek** elke vrije stap (`a.goed`), plus een ring van 8 plekken om de 0,25 s.
- **Vast** = invoer of route (> 30%) maar < 10% van de verwachte verplaatsing gedurende 1,0 s (voertuig 1,5 s). Dan
  breedte-eerst naar de dichtstbijzijnde cel met `ruimte ≥ r + 0,05` op dezelfde hoogte (± 0,5 m), max 12 m; anders de
  ring; anders de dichtstbijzijnde stoepknoop. Auto: eerst de eigen rijstrook vooruit en achteruit (zoals `unstick`).
- **Bouwscript bewijst het**: vulling vanaf de start bereikt elke loopbare span; geen loopbaar eiland < 4 m² zonder deur;
  elke deur op een span met `ruimte ≥ 0,5`; elk hoogteverschil > 0,35 m heeft een lijn; elke trap sluit aan beide
  kanten aan binnen staphoogte; aangrenzende portalen hebben dezelfde hoogte.
- **Fuzzer** `scripts/stad2/dwaal.js`: 200 dwaalbots per chunk, 20.000 stappen, lopend en rijdend; fout = overlap > 5 cm,
  stap zonder span, of 3 s vast.

## 4. Rekenbudget per beeld (telefoon midden, 30 fps, 8 ms CPU)
Meting hier (Node, kleine rekentest): stroomveld 128 × 128 met Dial 1,0 ms; raster-A* op 256 × 256 gemiddeld 2.200
uitbreidingen in 1,9 ms (0,8 µs per uitbreiding, inclusief allocaties). Voor een telefoon reken ik × 4.

| onderdeel (ms) | normaal | achtervolging, 5 sterren |
|---|---|---|
| speler botsen en vloer · eigen voertuig met substappen | 0,2 | 0,25 |
| hash vullen · camerastraal | 0,07 | 0,07 |
| voorbijgangers: 12 met muurtest, 48 op lijnen, ontwijken op 10 Hz | 0,45 | 0,45 |
| routes (wachtrij, vast budget) | ≤ 0,5 | ≤ 0,5 |
| stroomveld politie (±4 ms per veld, over 4 stappen, 4 velden per s) | 0 | 0,5 |
| politieauto's en agenten (A* rijstroken 1 Hz, achtervolgen) · zichtlijnen (max 12 per stap) | 0,05 | 0,4 |
| **totaal** | **≤ 1,3** | **≤ 2,2** |

Past binnen "speler/voertuigen 1, verkeer 1, voetgangers 1,5" van 04 11.1. `nav` en `bots` zijn eigen systemen in het
debugpaneel; geen navigatie-aanroep mag een beeld meer dan 2 ms kosten (meetscript faalt daarop).

## 5. Wat eruit kan en wat moet blijven
**Eruit**: het 1-m-muurraster met `walkP`/`canStand` op vier hoeken; `findPath` met 420.000 stappen ineens; Dijkstra met
`Set` en `roadPoint` over alle wegen; per agent een volledige route elke 0,8 s; de terugspringende politieauto; dwalen in
vier richtingen; drie zichtlijncodes.
**Blijven**: glijden langs muren; kleinere straal om los te komen; "vast = naar de dichtstbijzijnde vrije plek"; cirkels in
emmers; stempelbuffers en gladtrekken; SAT en impuls voor auto's; `unstick` via de rijstrook; de politietoestanden;
aanrijden vanaf 4,5 m/s.
**Niet doen**: een natuurkundebibliotheek (Rapier, Ammo, Cannon: 0,5-1,5 MB, geen vrije lichamen nodig); recast-navigation-js
(WASM ±1 MB, extra bouwstap) zolang het raster dit kan; ORCA met lineair programmeren (de TTC-kracht volstaat).

## 6. Testgevallen
Automatisch met node:test op de echte `.nav`-bestanden, tenzij anders vermeld.
1. Speler loopt 10 s onder 45° tegen een schuine gevel: glijdt, overlap nooit > 2 cm.
2. Twee paaltjes 1,6 m hart op hart: speler past, auto niet.
3. Stoepje van twee treden op en af; een trede van 0,40 m blokkeert met een lijn.
4. Werf: trap af, kelder in (plafond 2,4), onder de straat door, andere trap op; `y` steeds binnen 5 cm van de vloer;
   nergens van de werfrand af.
5. Speler op het brugdek terwijl een sloep eronder vaart: geen botsing (andere hoogteband).
6. Speedboot (1,6 m) tegen een brug met doorvaart 1,5 m: muur en melding; sloep (1,2 m) kan erdoor.
7. Auto met 44 m/s op een kademuur, 1.000 keer onder willekeurige hoek: nooit aan de waterkant.
8. Auto door de tunnel: `y` volgt de helling zonder sprong > 5 cm per stap; de straat erboven telt niet.
9. Ophaalbrug open: routes erover worden binnen 0,5 s omgelegd; wie op het dek staat gaat naar de dichtste kant; dicht = weer open voor routes.
10. Speler in een gevel gezet (scène, uitstappen): binnen 1,0 s op een vrije plek ≤ 12 m.
11. Opgeslagen plek die na een kaartupdate in een muur ligt: bij laden op de dichtstbijzijnde vrije plek.
12. Onmogelijk doel (dichte binnenplaats): antwoord binnen 1 beeld via de abstracte graaf, geen raster-A*.
13. Route over drie chunks, laatste niet geladen: abstract deel direct, verfijnen na `chunk:geladen`.
14. 200 willekeurige routes per stadsdeel: geen beeld met > 0,5 ms routezoeken.
15. Zes agenten achter de speler een steeg met een hoek in: binnen 3 s allemaal om de hoek, niemand vast.
16. Speler verstopt in de kelder: agenten volgen het veld de trap af; uit zicht gaan ze naar de laatst bekende plek, niet naar de echte.
17. Politieauto volgt de speler over plein en brede stoep: nooit door paaltjes of gevels, nooit een sprong > 1 m per stap.
18. 60 voorbijgangers in twee richtingen op een stoep van 2,2 m, 60 s: overlap ≤ 0,15 m, niemand > 3 s stil.
19. 30 m/s richting een chunk die 3 s te laat laadt: de auto remt voor de rand, botst niet.
20. Fuzzer en kaartcontrole (3.8) op alle chunks: 0 fouten.
21. Playwright bij 15 fps (CPU-vertraging), achtervolging met 5 sterren: p95 van `nav` + `bots` ≤ 2,5 ms.
22. Echte telefoon, 20 minuten door drie stadsdelen: geen enkele keer vast (handtest met teller in het debugpaneel).

## 7. Vijf beslispunten
1. **Gestapelde vloeren (spans) met vlakken voor de hoogte, in plaats van één hoogte per cel.** Advies: ja. Zonder:
   werfkelders, bruggen met boten eronder en tunnels kunnen niet of worden losse uitzonderingen, terwijl ontwerp 05 erop
   leunt (A4, A8, goudreserve, smokkel per boot).
2. **Muren als eenzijdige lijnen, cirkels en dozen met hoogteband; raster alleen voor vloer en routes.** Advies: ja.
   Zonder: haken aan schuine gevels zoals nu, auto's die bij hoge snelheid door een rasterhoek schieten.
3. **`.nav` als apart bestand, een ring verder geladen dan het beeld.** Advies: ja (±6,5 MB). Zonder: een snelle auto
   botst tegen een onzichtbare rand of staat op een plek zonder vloer.
4. **Politie: stroomveld te voet, rijstroken-A* met noodrijden voor auto's, één wachtrij met 0,5 ms budget, geen
   navmesh-bibliotheek.** Advies: ja. Zonder: pieken van tientallen ms bij 4-5 sterren, juist op het spannendste moment.
5. **Geen vallen, zwemmen of auto in het water bij de lancering**; kades, werfranden en relingen zijn harde randen.
   Advies: ja, later eventueel "in het water = op de kade wakker worden met schade". Als we het wel doen: verdrinken,
   bergen, camera onder water en een nieuwe manier van vastzitten, allemaal vlak voor de lancering.

## Bronnen
- Botea, Müller, Schaeffer, *Near Optimal Hierarchical Path-Finding*: https://webdocs.cs.ualberta.ca/~mmueller/ps/hpastar.pdf
- Harabor, Grastien, *Online Graph Pruning for Pathfinding on Grid Maps* (JPS; niet gekozen: wij hebben kosten per cel): https://ojs.aaai.org/index.php/AAAI/article/view/7994
- Emerson, *Crowd Pathfinding and Steering Using Flow Field Tiles* (Game AI Pro h. 23): https://www.taylorfrancis.com/books/9780429100277/chapters/10.1201/b16725-29
- Rabin, Sturtevant, *Pathfinding Architecture Optimizations* (Game AI Pro h. 17): http://www.gameaipro.com/
- Red Blob Games, flow fields: https://www.redblobgames.com/pathfinding/tower-defense/ · https://www.redblobgames.com/blog/2024-04-27-flow-field-pathfinding
- Treuille, Cooper, Popović, *Continuum Crowds*: https://grail.cs.washington.edu/projects/crowd-flows/78-treuille.pdf
- van den Berg e.a., ORCA / RVO2: https://gamma.cs.unc.edu/RVO2/
- Karamouzas, Skinner, Guy, *Universal Power Law Governing Pedestrian Interactions*: https://motion.cs.umn.edu/PowerLaw/KSG-PowerLaw.pdf
- Reynolds, *Steering Behaviors for Autonomous Characters*: https://ics-websites.science.uu.nl/docs/vakken/mcrws/papers_new/Reynolds%20-%201999%20-%20Steering%20behaviors%20for%20autonomous%20characters.pdf
- Teschner e.a., *Optimized Spatial Hashing for Collision Detection of Deformable Objects*: https://cgweb.informatik.uni-freiburg.de/publications/2003_VMV_collisionDetectionHashing.pdf
- Fauerby/Nettle, botsen en glijden en de valkuilen: https://arxiv.org/pdf/1211.0059 · https://www.gamedev.net/forums/topic/674540-annoying-things-about-fauerbys-and-nettles-sphere-mesh-collision-detection-guides/
- Catto, *Continuous Collision* (GDC 2013): https://box2d.org/files/ErinCatto_ContinuousCollision_GDC2013.pdf
- Mononen, *Loose Navigation Grids*, *Path Corridor Optimizations*: https://digestingduck.blogspot.com/2012/01/loose-navigation-grids.html · https://digestingduck.blogspot.com/2010/11/path-corridor-optimizations.html
- recast-navigation-js (heightfield en crowd, ter vergelijking): https://www.npmjs.com/package/recast-navigation
