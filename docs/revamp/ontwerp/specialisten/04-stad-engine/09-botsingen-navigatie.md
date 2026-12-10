# 04-09 · Botsingen en navigatie in de nieuwe stad

Specialist botsingen en navigatie voor het engine-ontwerp (`04-stad-engine.md`). Gelezen: BRIEF, koers, inventaris 06 en 07,
ontwerp 04 en 05, en de code in `public/js/stad/` (`stad-map.js`, `stad-game.js`, `stad-cars.js`, `stad-police.js`,
`stad-missions.js`). Een kleine meting op deze machine staat onder "Rekenbudget".

## 1. Wat de beste praktijk is

1. **Geen natuurkundebibliotheek, wel een kinematische regelaar.** Spellen met lopende figuren gebruiken bijna altijd
   "botsen en glijden": beweeg, zoek wat je raakt, schuif terug langs de normaal en houd de rest van de beweging langs het
   vlak (Fauerby; Nettle). Snelle dingen krijgen substappen of een veegtest, anders schieten ze door dunne muren (Catto,
   GDC 2013). Voor een 2,5D-stad is dit genoeg: alles staat op een vloer, alleen de hoogte van die vloer verschilt.
2. **Vloer als gestapelde lagen per cel.** Recast/Detour maakt van de wereld een "compact heightfield": per rastercel een
   lijst vloerstukken (spans) met hoogte en vrije ruimte erboven. Een figuur staat op het stuk dat binnen zijn staphoogte
   ligt. Zo bestaan een werf onder de straat, een brugdek boven het water en een tunnel onder de rivier naast elkaar
   (Mononen, recast-navigation). Dat idee nemen we over zonder de navmesh zelf.
3. **Raster voor routes op korte afstand, een abstracte graaf voor lange.** HPA* deelt het raster in vakken, legt
   "ingangen" op de randen en rekent de kosten tussen ingangen vooraf uit; een route zoeken is dan A* op een kleine graaf
   plus verfijnen van alleen het eerste stuk (Botea e.a.). Bijna optimaal, en het werkt ook als de verre vakken niet geladen zijn.
4. **Routezoeken spreiden over beelden.** Een vast budget per beeld, verzoeken in een wachtrij, A* die halverwege kan
   stoppen en volgende keer verder gaat, en hergebruikte buffers zonder allocaties (Rabin en Sturtevant, Game AI Pro h. 17).
5. **Stroomveld als veel agenten hetzelfde doel hebben.** Eén Dijkstra vanaf het doel, daarna leest elke agent de richting
   uit zijn cel; kosten niet per agent maar per doel (Emerson, Game AI Pro h. 23; Red Blob Games; Treuille e.a.). Precies
   de politie die de speler zoekt.
6. **Ontwijken van elkaar lokaal en voorspellend.** ORCA/RVO2 is de bekende norm; goedkoper en voor voetgangers even
   overtuigend is een kracht op de tijd tot botsing (Karamouzas, Skinner en Guy), bovenop Reynolds' sturen (zoeken,
   volgen van een pad, scheiding).
7. **Ruimtelijk raster boven boom.** Voor gelijkmatig verdeelde objecten van ongeveer dezelfde maat is een uniform raster
   of een ruimtelijke hash sneller dan een boom en elk beeld goedkoop opnieuw te vullen (Teschner e.a.). Statisch spul
   wordt vooraf in emmers gezet, beweeglijk spul elke stap opnieuw.
8. **Gegarandeerd vrij komen.** Elke speelbare stad bewaart een "laatste goede plek" en een uitweg naar de dichtstbijzijnde
   vrije plek; het bouwscript bewijst vooraf dat elke loopbare plek bereikbaar is (Mononen, "loose navigation grids").

## 2. Toets

**Goed in de huidige code (overnemen als idee)**
- Botsen per as met glijden en een kleinere straal om uit iets te stappen, daarna na 0,5 s naar een vrije plek
  (`stad-game.js:271-275`). De gedachte "nooit vast" is er al.
- Kleine ronde dingen als echte cirkels in een emmerraster van 4 m, zodat je niet aan een vierkant blijft haken
  (`stad-map.js:216-219`, `:308-311`).
- A* met hergebruikte `TypedArray`-buffers en een stempelteller in plaats van wissen, plus gladtrekken met zichtlijnen
  (`stad-map.js:315-335`).
- Auto: rechthoek tegen raster met uitduwen naar de kortste vrije kant, SAT tussen auto's, en `unstick` die eerst de eigen
  rijstrook probeert (`stad-cars.js:148-236`). Dat gaat bijna 1-op-1 over, alleen tegen lijnen in plaats van tegels.
- Politie in toestanden: zien, laatst bekende plek, zoeken in een cirkel (`stad-police.js:100-110`). Gameplay, blijft.

**Fout of zwak in de huidige code**
- Muren alleen op een 1-m-raster: schuine gevels worden trappetjes, `canStand` test vier hoekpunten (`stad-map.js:310`),
  dus dunne palen tussen de hoeken worden gemist.
- `findPath` mag 420.000 stappen doen in één aanroep op de hoofdthread (`stad-map.js:325`). Een onmogelijk doel geeft
  een lange taak van tientallen ms. Elke agent te voet vraagt elke 0,8-1,2 s een volledige route (`stad-police.js:96`):
  zes agenten zijn zes pieken.
- De politieauto rekent Dijkstra met een `Set` en een lineaire zoektocht naar het minimum, dus O(n²), elke 0,8-1,6 s
  per auto (`stad-police.js:22-23`); `roadPoint` en `nearNode` lopen alle knopen en wegen af (`:20-21`).
- Raakt de politieauto de wegrand, dan springt hij naar het dichtstbijzijnde wegpunt (`stad-police.js:85`): zichtbaar teleporteren.
- Voetgangers dwalen in vier richtingen over stoeptegels (`stad-game.js:161-163`) en ontwijken alleen de speler, niet elkaar.
- Drie zichtlijncodes (inventaris 07, punt 21); `los` bemonstert elke 0,5 m het muurraster (`stad-missions.js:46`).
- Geen hoogte: je kunt nergens op of onder (inventaris 06, 1.7).

**Concept-ontwerp 04**
- Goed: nav-raster van 0,5 m per chunk met bits, `bots.cirkel/obb/straal`, camera tegen veelhoeken, rijlogica overnemen,
  verkeer met IDM, kaartcontrole "elke loopbare plek bereikbaar" (3.6).
- **Fout**: 3.5 geeft één vloerhoogte per cel. Daarmee kan een werfkelder niet onder de straat liggen, kan een boot niet
  onder een brug door terwijl er mensen overheen lopen, en kan een tunnel niet onder de Maas. 5.9 belooft "twee hoogtes",
  het formaat levert dat niet.
- **Fout**: hoogte in stappen van 5 cm vanaf −6 m reikt tot +6,75 m. De tuibrug, viaducten en de Maastunnel vallen erbuiten.
- Zwak: `nav.route` is synchroon; er staat geen budget voor routezoeken in 11.1; niets over wat er gebeurt bij een
  chunk die nog niet geladen is, behalve de laadring; geen beweegbare bruggen terwijl ontwerp 05 (1.3, 6.1) De Hef en
  ophaalbruggen laat opengaan; geen veegtest voor auto's tot 160 km/h (0,74 m per stap).
- Ongelijk met ontwerp 05: kaart 2048 × 1408 (04) tegen 2400 × 1600 (05), lopen/rennen 2,0/5,5 (04) tegen 2,2/6,0 (05).
  Voor mij maakt het niet uit, maar het aantal chunks (176 of 247) en de abstracte graaf hangen ervan af.

## 3. De aanpak

### 3.1 Drie lagen, elk met een eigen vorm
| laag | vorm | waarvoor | waar |
|---|---|---|---|
| vloer | raster 0,5 m met gestapelde spans | op welke hoogte sta je, wie mag waar (lopen, rijden, varen), routes, stroomveld | `.nav` per chunk |
| muren | eenzijdige lijnen, cirkels, gedraaide dozen met hoogteband | botsen van speler, mensen, auto's, boten; camera; zicht | `.nav` per chunk, emmers van 4 m |
| beweeglijk | ruimtelijke hash van 4 m | mensen en voertuigen onderling, aanrijden, ontwijken | in het geheugen, elke stap opnieuw |

Het raster zegt dus *waar* je mag zijn, de lijnen zorgen dat je er *netjes* langs schuift. Het bouwscript maakt de lijnen
uit dezelfde bron als het raster: elke overgang tussen een loopbare cel en een niet-loopbare cel, en elke overgang met
een hoogteverschil boven 0,35 m, krijgt een lijn (kademuur, werfrand, brugreling). Een rand zonder lijn kan dus niet bestaan.

### 3.2 Gegevensvormen
```
c_07_04.nav   (apart van .sch, gzip ±60-130 kB, in het geheugen ±200-260 kB)
kop  { cx, cz, versie, nSpan, nVlak, nLijn, nCirkel, nDoos, nPortaal, poorten:[...] }
cel     Uint8 [256*256]  bits van de laagste vloer: 0 lopen 1 rijden 2 varen 3 stoep 4 oversteek 5 noodrijden 6 deur 7 meer
vloer   Uint8 [256*256]  index in vlakken (0 = geen vloer)
ruimte  Uint8 [256*256]  afstand tot de dichtstbijzijnde lijn in 0,1 m (afstandstransformatie, max 25,5 m)
plafond Uint8 [256*256]  vrije hoogte boven de vloer in 0,1 m (255 = open lucht); voor boten onder bruggen en de kelders
vlakken Float32 [n*3]    a, bx, bz  ->  h = a + bx*lx + bz*lz  (lx, lz lokaal in m), ≤ 255 per chunk: trap, helling, brugboog
extra   Uint16 cel[n] · Uint8 bits[n] · Uint8 vloer[n] · Uint8 ruimte[n] · Uint8 plafond[n]   gesorteerd op cel, dan hoogte
lijnen  Float32 [n*4] x0,z0,x1,z1 · Int16 [n*2] yMin,yMax (cm) · Uint8 soort (gevel, kade, reling, muur, laag)
cirkels Float32 [n*3] x,z,r · Int16 [n*2] yMin,yMax          dozen Float32 [n*5] x,z,ry,hl,hb · Int16 [n*2] yMin,yMax
emmers  Uint16 [32*32+1] begin · Uint16 [m] verwijzing (2 hoogste bits: lijn/cirkel/doos)
portalen [{rand:'n'|'o'|'z'|'w', laag, van, tot, h}] · Uint16 [p*p] afstand tussen portalen in dm (binnen de chunk)
poorten [{id:'de-hef', cellen:Uint16Array, aan:bits, uit:bits, lijnen:[...]}]
```
- Een lijn is **eenzijdig**: de vrije kant ligt links van x0→x1. Uitduwen gaat altijd naar links, ook als een auto er een
  stap doorheen schoot. Dat is de goedkoopste bescherming tegen door muren rijden.
- Volgorde van spans: de basiscel is de **laagste** vloer (werfkelder, water onder de brug, tunnelbuis), `extra` ligt
  erboven (straat boven de kelder, brugdek, maaiveld boven de tunnel). Bit 7 zegt of je in `extra` moet kijken.
- Hoogte via vlakken in plaats van een getal per cel: auto's rijden vloeiend over een brugboog, geen trapjes van 5 cm, en
  elk bereik kan (tunnel −20 m, tuibrugdek +14 m).
- `kaart.json` krijgt de **abstracte graaf** (alle portalen van alle chunks, ±40 per chunk, ±7.000-10.000 knopen, ±250 kB
  ongezipt) en de **stoepgraaf** op hoog niveau. Die is er altijd, ook voor chunks die niet geladen zijn.

Agent (speler, voetganger, agent, voertuig) in de simulatie:
```
{ x, z, y, r, hoogte, soort:'voet'|'auto'|'boot', vx, vz, mag:bits,
  goed:{x,z,y,t}, vastT, route:{punten, chunkVersies, i}, veld:null|veldId, laag:0|1 }
```

### 3.3 Bewegen en botsen (elke simulatiestap van 1/60 s)
```
beweeg(a, dx, dz):
  n = max(1, ceil(hypot(dx,dz) / (0.5 * a.r_klein)))      // auto: r_klein = halve breedte, dus 1-3 substappen
  herhaal n keer:
    kx = a.x + dx/n, kz = a.z + dz/n
    s  = span(kx, kz, a.y, staphoogte[a.soort])           // 0,35 m lopen, 0,25 m auto, 0 boot
    als !s of !(s.bits & a.mag): glij langs de rasterrand (per as, zoals nu) en ga door
    3 keer: duw uit lijnen/cirkels/dozen in de emmers waarvan yMin < a.y + a.hoogte en yMax > a.y + staphoogte
    a.x, a.z = kx, kz;  a.yDoel = hoogte(s)
  a.y volgt yDoel: omhoog direct tot de staphoogte, omlaag met 9 m/s² (geen val, alleen een trede af)
  als niets meer overlapt (> 2 cm) en s geldig: a.goed = {x,z,y,t}
  anders na 3 pogingen: terug naar a.goed
```
- **Speler**: straal 0,28 m (schouders 0,46 m), hoogte 1,80, staphoogte 0,35 (stoepje 0,17, trede 0,17). Uitduwen is
  "botsen en glijden": de snelheid langs de normaal gaat eraf, de rest blijft. Op 7,5 m/s is een stap 0,125 m, kleiner
  dan de straal, dus geen substappen nodig.
- **Voetgangers** dichtbij (< 30 m) als de speler, verder weg zonder muurtest: ze volgen een stoeplijn die vooraf vrij is.
- **Auto's**: gedraaide rechthoek tegen lijnen, cirkels en dozen met SAT, uitduwen en impuls uit `stad-cars.js:148-236`.
  Substappen zodra `v·dt > 0,4 m` (vanaf 86 km/h). Hoogte: het gemiddelde van de vloer onder de vier wielen, kanteling
  daaruit (voor de kap, niet voor de natuurkunde).
- **Boten**: cirkel (sloep) of twee cirkels (langer), alleen cellen met `varen`, en `plafond − peil ≥ boothoogte`
  (sloep 1,2 m, speedboot 1,6 m, zoals 04 7.2). Te laag: de brug is een muur, met de melding "Te hoog voor deze brug".
- **Vallen kan niet.** Hoogte komt altijd uit een span. Water, werfrand en reling zijn lijnen. Er is dus geen zwemmen en
  geen auto in de gracht (beslispunt 5).
- **Trappen, kelders, tunnels**: een trap is een rij cellen met een hellend vlak (17 cm per 0,29 m); een kelder is een
  basisspan met `plafond` 2,4 m onder een straatspan; een tunnel idem met alleen `rijden`. De camera gebruikt `plafond`
  om in een kelder of tunnel dichterbij te komen.
- **Beweegbare dingen**: een ophaalbrug of De Hef zet zijn `poort` om (bits uit, tijdelijke lijnen aan, abstracte rand op
  oneindig) en hoogt `versie` van de chunk op; routes met een oude versie worden opnieuw gezocht. Pont en waterbus zijn
  platforms: wie erop staat krijgt `op: platformId` en lokale coördinaten; het platform heeft één veelhoek als vloer.

### 3.4 Ruimtelijke indeling
- **Statisch**: emmers van 4 × 4 m per chunk (32 × 32), vooraf gevuld. Een vraag rond een cirkel met r ≤ 2 m kijkt in
  hooguit 4 emmers. Dichtste Amsterdamse straat: ±10-25 dingen per emmer.
- **Beweeglijk**: één hash van 4 m over de hele wereld, `kop Int32Array(4096)` en `volgende Int32Array(512)`, elke stap
  leeg en opnieuw gevuld (±200 dingen, 0,02-0,05 ms). Auto's gaan in elke emmer die hun omhullende raakt (meestal 2-4).
  Sleutel `((ix * 73856093) ^ (iz * 19349663)) & 4095`, zoals Teschner.
- **Stralen** (camera, zicht, kogels): stap door de emmers met DDA (Amanatides-Woo), test alleen lijnen met
  `yMax` boven ooghoogte − 0,3 m. Een zichtlijn van 22 m raakt ±7 emmers.
- **Waarom geen boom**: de stad is gelijkmatig vol, alles is ongeveer even groot, en bomen kosten bij elke verplaatsing
  onderhoud. Een raster heeft vaste kosten en geen allocaties.

### 3.5 Routes
| wie | hoe | hoe vaak | grootte |
|---|---|---|---|
| voorbijgangers | **stoepgraaf**: middellijnen van stoepen, pleinpaden, werfpaden en trappen met oversteken op zebra's en kruisingen; willekeurige wandeling zonder terugkeren, soms een doel (etalage, bank, halte) | bij elke knoop | geen A* |
| missiefiguren, getuigen, speler die op de kaart klikt | HPA*: A* op de abstracte graaf, dan raster-A* in hooguit twee chunks vooruit, gladtrekken met `ruimte ≥ r` | eenmalig, opnieuw bij nieuwe chunkversie of vast | 200-2.000 uitbreidingen |
| agenten te voet | **stroomveld** naar de speler (gezien) of de laatst bekende plek, venster 64 × 64 m (128 × 128 cellen) rond het doel; buiten het venster HPA* tot de rand | nieuw veld elke 0,25 s als het doel > 1 m is verschoven, gespreid over 4 stappen | 16.384 cellen |
| politieauto's | A* op de rijstrookgraaf (wegennet), plus **noodrijden** over stoep en plein waar het bouwscript dat toestaat (geen paaltjes, breedte ≥ 2,6 m) met kosten × 3 | elke 1 s of als de speler naar een andere weg gaat | 1.000-4.000 knopen |
| politie in zicht en < 40 m | geen route: achtervolgen op het onderscheppingspunt (Reynolds "pursuit", vooruitkijken `d / v_eigen`, max 1,5 s) met drie voelsprieten tegen lijnen | elke stap | - |
| boten | A* op het varen-raster van 1 m (grof, apart in `kaart.json` per waterlichaam) | eenmalig | klein |

- **Stroomveld**: Dial-algoritme (emmerwachtrij, kosten 10 recht en 14 schuin, niet schuin langs hoeken), extra kosten
  `+20` als `ruimte < 0,6 m` zodat agenten niet langs gevels schuren. Een agent leest de richting uit zijn cel en die van
  de drie buren (bilineair), dus geen zigzag. Het veld werkt over spans: trap op, kelder in.
- **Spreiden**: één wachtrij `nav.verzoek(van, naar, opties) → belofte`, een budget van 0,5 ms per beeld (telefoon midden),
  meting met `performance.now()` per 64 uitbreidingen. Een A* die niet af is gaat volgende beeld verder. Wie wacht, loopt
  intussen recht op het doel af als de zichtlijn vrij is, anders staat hij even "na te denken" (kijkanimatie).
- **Begrensd**: raster-A* stopt na 6.000 uitbreidingen en valt terug op de abstracte route. Onmogelijke doelen worden in
  de abstracte graaf al gezien (geen verbonden component) en kosten dus bijna niets.
- **Buffers**: per lopende zoektocht `Float32Array g`, `Int32Array van`, `Uint32Array stempel` van 2 chunks (131.072
  cellen) in een pool van 2. Binaire hoop in twee typed arrays, geen `[a,b]=[b,a]`.

### 3.6 Ontwijken van elkaar
- Voorbijgangers houden rechts (verschuiving 0,4-0,8 m van de stoepmiddellijn) en gebruiken de tijd-tot-botsing-kracht
  van Karamouzas: buren uit de hash binnen 4 m, hooguit 6, kracht `k · e^(−τ/τ0) / τ²` met τ0 = 3 s, op 10 Hz. Erbovenop
  scheiding (Reynolds) als iemand toch binnen 0,6 m komt. Daarna altijd de muurtest, zodat ontwijken nooit door een gevel duwt.
- Agenten die je achtervolgen: dezelfde kracht, maar de speler telt niet mee als obstakel (ze willen je juist raken).
- Auto's onderling: IDM en voorrang (specialist verkeer); hier alleen de SAT-impuls als het toch misgaat. Auto tegen
  voetganger: wie op de stoep staat en een auto binnen 1,5 s ziet aankomen, springt opzij (vluchtrichting = weg van de
  rijlijn, ook met muurtest); boven 4,5 m/s omver zoals nu (`stad-cars.js:239`).

### 3.7 Als een chunk nog niet geladen is
1. **Nav eerst, beeld later.** `.nav` is klein en wordt een ring verder geladen dan LOD0 (5 × 5 rond het focus plus 2 s
   vooruit in de rijrichting); de worker pakt het eerst uit. Geheugen 25 × 260 kB ≈ 6,5 MB.
2. **Speler en eigen voertuig**: een niet geladen chunk is een zachte muur. De topsnelheid wordt `√(2 · 9 · (d − 5))`
   met `d` de afstand tot de rand in de rijrichting, dus de auto remt af in plaats van te botsen. Gebeurt dat, dan telt
   het debugpaneel het als fout (het hoort niet voor te komen op 4G bij 30 m/s).
3. **AI in verre chunks** loopt als schaduw op 2 Hz over de abstracte graaf en de wegengraaf uit `kaart.json`, zonder
   botsen. Komt de chunk binnen, dan landt iedereen met `nav.dichtstbijVrij` op een geldige span.
4. **Routes naar ongeladen gebied**: het abstracte deel bestaat altijd; verfijnen wacht op `chunk:geladen`.
5. **Laden van een opgeslagen plek**: wachten op `chunks.klaar(x,z,1)` en de plek altijd controleren met
   `dichtstbijVrij`. Een kaartupdate kan er een muur op hebben gezet.

### 3.8 Nooit vast
- **Laatste goede plek**: bij elke stap waarin je vrij en op een geldige span staat (`a.goed`), plus een ring van 8
  plekken om de 0,25 s.
- **Vast** = er is invoer of een route (> 30% uitslag) maar je verplaatsing is minder dan 10% van wat het had moeten zijn,
  gedurende 1,0 s (voertuig 1,5 s). Dan `dichtstbijVrij`: breedte-eerst over het raster naar de dichtstbijzijnde cel met
  `ruimte ≥ r + 0,05` op dezelfde hoogte (± 0,5 m), hooguit 12 m; anders de laatste goede plek uit de ring; anders de
  dichtstbijzijnde stoepknoop. Auto: eerst de eigen rijstrook vooruit en achteruit (zoals `unstick` nu).
- **Bouwscript bewijst het**: vulling vanaf de start bereikt elke loopbare span; geen loopbaar eiland < 4 m² zonder deur;
  elke deur ligt op een span met `ruimte ≥ 0,5`; elke rand met hoogteverschil > 0,35 m heeft een lijn; elke trap heeft
  aan beide eind een span binnen staphoogte; elk paar portalen dat elkaar raakt, heeft dezelfde hoogte.
- **Fuzzer**: `scripts/stad2/dwaal.js` laat 200 dwaalbots per chunk 20.000 stappen lopen met willekeurige invoer, ook
  rijdend en tegen hoeken; fout = een overlap > 5 cm, een stap zonder span, of een bot dat 3 s vastzit.

## 4. Rekenbudget per beeld (telefoon midden, 30 fps, 8 ms CPU)
Gemeten op deze machine (Node, geen telefoon): stroomveld 128 × 128 met Dial 1,0 ms; raster-A* op 256 × 256 gemiddeld
2.200 uitbreidingen in 1,9 ms (0,8 µs per uitbreiding, met allocaties). Voor een telefoon reken ik × 4.

| onderdeel | normaal | achtervolging (5 sterren) |
|---|---|---|
| speler botsen en vloer | 0,05 | 0,05 |
| eigen voertuig, substappen | 0,15 | 0,2 |
| hash beweeglijk vullen | 0,05 | 0,05 |
| voorbijgangers: 12 dichtbij met muurtest, 48 op lijnen, ontwijken op 10 Hz | 0,45 | 0,45 |
| routes (wachtrij, vast budget) | ≤ 0,5 | ≤ 0,5 |
| stroomveld politie (4 ms gespreid over 4 stappen van een veld per 0,25 s) | 0 | 0,5 |
| politieauto's (A* rijstroken op 1 Hz, achtervolgen) en agenten | 0 | 0,3 |
| zichtlijnen: max 12 per stap, op beurt | 0,05 | 0,1 |
| camerastraal | 0,02 | 0,02 |
| **totaal** | **≤ 1,3 ms** | **≤ 2,2 ms** |

Dit valt binnen de regels "simulatie speler/voertuigen 1, verkeer 1, voetgangers 1,5" van 04 11.1. Het debugpaneel toont
`nav` en `bots` als eigen systemen. Geen enkele navigatie-aanroep mag een beeld > 2 ms kosten; het meetscript faalt daarop.

## 5. Wat eruit kan en wat moet blijven
**Eruit**: het 1-m-muurraster `solid` met `walkP`/`canStand` op vier hoekpunten; `findPath` met 420.000 stappen in één
keer; Dijkstra met `Set` en `roadPoint` over alle wegen; per agent een volledige route elke 0,8 s; het terugspringen van
de politieauto op de weg; dwalen in vier richtingen; drie losse zichtlijncodes (één `bots.zicht(a, b, ooghoogte)`).
**Blijven** (als idee of bijna letterlijk): glijden langs muren; kleinere straal om los te komen; "vast = naar de
dichtstbijzijnde vrije plek"; cirkels in emmers; stempelbuffers en gladtrekken; SAT en impuls voor auto's; `unstick` via
de eigen rijstrook; de politietoestanden zien, laatst bekende plek en zoeken; aanrijden vanaf 4,5 m/s.
**Niet doen**: een natuurkundebibliotheek (Rapier, Ammo, Cannon): 0,5-1,5 MB extra en we hebben geen vrije lichamen nodig.
Geen navmesh via recast-navigation-js (WASM, ±1 MB, bouwtijd in de browser of een extra bouwstap) zolang het raster dit
kan; wel het heightfield-idee eruit gebruiken. Geen ORCA met lineair programmeren: de kracht van Karamouzas is genoeg.

## 6. Testgevallen
Automatisch (node:test op de echte `.nav`-bestanden, zonder beeld) tenzij anders vermeld.
1. Speler loopt 10 s met 45° tegen een schuine gevel: glijdt, geen stilstand, overlap nooit > 2 cm.
2. Speler rent tussen twee paaltjes 1,6 m hart op hart: past (straal 0,28), auto niet.
3. Stoepje van twee treden op en af; trede van 0,40 m: geblokkeerd met een lijn.
4. Werf Domstad: trap af, werfkelder in (plafond 2,4), onder de straat door, andere trap op; op elk moment `y` binnen
   5 cm van de vloer; nergens van de werfrand af te lopen.
5. Brug: speler loopt over het dek terwijl een sloep eronder vaart; geen botsing tussen beide (andere hoogteband).
6. Speedboot (1,6 m) tegen een grachtbrug met doorvaart 1,5 m: muur plus melding; sloep (1,2 m) kan erdoor.
7. Auto met 44 m/s recht op een kademuur, 1.000 keer met willekeurige hoek: nooit aan de waterkant, nooit in het water.
8. Auto door de tunnel: `y` volgt de helling, geen sprong > 5 cm per stap, de straat erboven telt niet.
9. Ophaalbrug gaat open: agenten met een route erover zoeken binnen 0,5 s een andere; wie op het dek staat, wordt naar
   de dichtstbijzijnde kant gezet; de brug sluit en routes gaan weer erover.
10. Vastzetten: speler wordt in een gevel geteleporteerd (scène, uitstappen): binnen 1,0 s op een vrije plek ≤ 12 m.
11. Opgeslagen plek die na een kaartupdate in een muur ligt: bij het laden op de dichtstbijzijnde vrije plek.
12. Onmogelijk doel (afgesloten binnenplaats): antwoord binnen 1 beeld via de abstracte graaf, geen raster-A*.
13. Route over drie chunks waarvan de laatste niet geladen is: abstract deel direct, verfijnen na `chunk:geladen`.
14. 200 willekeurige routes per stadsdeel: geen beeld met meer dan 0,5 ms routezoeken (teller per beeld).
15. Zes agenten achter de speler door een steeg met een hoek: allemaal binnen 3 s om de hoek, geen enkele vast tegen de muur.
16. Speler verstopt zich in de kelder: agenten volgen het veld de trap af; met de speler uit zicht lopen ze naar de laatst
    bekende plek, niet naar de echte (eerlijk, geen alwetende politie).
17. Politieauto achter een auto van de speler die over een plein en een brede stoep rijdt: volgt via noodrijden,
    nooit door paaltjes of een gevel, nooit een sprong > 1 m per stap.
18. 60 voorbijgangers op een stoep van 2,2 m in twee richtingen, 60 s: geen overlap > 0,15 m, niemand > 3 s stil.
19. Speler rijdt 30 m/s richting een chunk die met opzet 3 s te laat laadt: auto remt af voor de rand, botst niet.
20. Fuzzer (3.8) op alle chunks: 0 fouten. Kaartcontrole (3.8): 0 fouten.
21. Bij 15 fps (CPU-vertraging, Playwright): achtervolging met 5 sterren houdt p95 van `nav`+`bots` ≤ 2,5 ms.
22. Op een echte telefoon: 20 minuten spelen door drie stadsdelen, niet één keer vast (handtest met teller).

## 7. Vijf beslispunten voor de hoofdontwerper
1. **Gestapelde vloeren (spans) in het nav-formaat in plaats van één hoogte per cel.** Advies: ja, met vlakken voor de
   hoogte. Risico zonder: werfkelders, bruggen met boten eronder en tunnels kunnen niet, of worden losse uitzonderingen
   die later stukgaan; ontwerp 05 leunt daar zwaar op (A4, A8, goudreserve, smokkel per boot).
2. **Muren als eenzijdige lijnen, cirkels en dozen met hoogteband; het raster alleen voor vloer en routes.** Advies: ja.
   Risico zonder: haken aan schuine gevels zoals nu, auto's die bij hoge snelheid door een raster-hoek schieten.
3. **`.nav` als apart bestand, een ring verder geladen dan het beeld.** Advies: ja (±6,5 MB). Risico zonder: een snelle
   auto botst tegen een onzichtbare rand of staat op een plek zonder vloer.
4. **Politie: stroomveld te voet, rijstroken-A* plus noodrijden voor auto's, alles via één wachtrij met 0,5 ms budget;
   geen navmesh-bibliotheek.** Advies: ja. Risico zonder: pieken van tientallen ms bij 4-5 sterren, juist op het
   spannendste moment, en agenten die tegen hoeken blijven hangen.
5. **Geen vallen, geen zwemmen, geen auto in het water bij de lancering.** Kades, werfranden en relingen zijn harde
   randen. Advies: ja; later eventueel "in het water = op de kade wakker worden, schade". Risico als we het wel doen:
   verdrinken, bergen, camera onder water en een nieuwe soort vastzitten, allemaal extra werk vlak voor de lancering.

## Bronnen
- Botea, Müller, Schaeffer, *Near Optimal Hierarchical Path-Finding* (HPA*): https://webdocs.cs.ualberta.ca/~mmueller/ps/hpastar.pdf
- Harabor, Grastien, *Online Graph Pruning for Pathfinding on Grid Maps* (JPS; niet gekozen omdat wij kosten per cel hebben): https://ojs.aaai.org/index.php/AAAI/article/view/7994
- Emerson, *Crowd Pathfinding and Steering Using Flow Field Tiles*, Game AI Pro h. 23: https://www.taylorfrancis.com/books/9780429100277/chapters/10.1201/b16725-29
- Rabin, Sturtevant, *Pathfinding Architecture Optimizations*, Game AI Pro h. 17 (spreiden, buffers): http://www.gameaipro.com/
- Red Blob Games, *Flow Field Pathfinding for Tower Defense* en *Flow field pathfinding*: https://www.redblobgames.com/pathfinding/tower-defense/ · https://www.redblobgames.com/blog/2024-04-27-flow-field-pathfinding
- Treuille, Cooper, Popović, *Continuum Crowds*: https://grail.cs.washington.edu/projects/crowd-flows/78-treuille.pdf
- van den Berg e.a., ORCA en de RVO2-bibliotheek: https://gamma.cs.unc.edu/RVO2/
- Karamouzas, Skinner, Guy, *Universal Power Law Governing Pedestrian Interactions*: https://motion.cs.umn.edu/PowerLaw/KSG-PowerLaw.pdf
- Reynolds, *Steering Behaviors for Autonomous Characters*: https://ics-websites.science.uu.nl/docs/vakken/mcrws/papers_new/Reynolds%20-%201999%20-%20Steering%20behaviors%20for%20autonomous%20characters.pdf
- Teschner e.a., *Optimized Spatial Hashing for Collision Detection of Deformable Objects*: https://cgweb.informatik.uni-freiburg.de/publications/2003_VMV_collisionDetectionHashing.pdf
- Fauerby, *Improved Collision Detection and Response* (botsen en glijden), en Nettle over de valkuilen: https://arxiv.org/pdf/1211.0059 · https://www.gamedev.net/forums/topic/674540-annoying-things-about-fauerbys-and-nettles-sphere-mesh-collision-detection-guides/
- Catto, *Continuous Collision* (GDC 2013): https://box2d.org/files/ErinCatto_ContinuousCollision_GDC2013.pdf
- Mononen, *Loose Navigation Grids* en *Path Corridor Optimizations*: https://digestingduck.blogspot.com/2012/01/loose-navigation-grids.html · https://digestingduck.blogspot.com/2010/11/path-corridor-optimizations.html
- recast-navigation-js (heightfield en crowd, als vergelijking): https://www.npmjs.com/package/recast-navigation
