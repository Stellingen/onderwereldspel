# 04 · Specialist 07: voertuigen en verkeer

Advies aan de hoofdontwerper van de stad-engine (ontwerp 04, hoofdstuk 7, 11.2 en 4). Gelezen: BRIEF, koers, inventaris 06 en 07,
ontwerp 04 en 05, de proef met schermafbeeldingen, en `public/js/stad/stad-cars.js`, `stad-autos.js`, `stad-fiets.js`,
`verhaal-scooter.js`, `stad-police.js`. Alle maten in meters, snelheden in m/s tenzij km/u erbij staat.

## 1. Beste praktijk, toegespitst op deze stad

1. **Arcade-rijden is geen bandenfysica.** Monster rekent met slipshoeken en gewichtsverplaatsing: echt, maar veel knoppen.
   Toyful (Very Very Valet): een paar curves (koppel naar snelheid, grip naar slip) geven een strak arcadegevoel. Kong e.a.: het
   kinematische fietsmodel klopt zolang de dwarsversnelling laag is. Voor ons: fietsmodel + begrensde dwarsversnelling + een
   "koers volgt neus"-term voor slippen. Geen vering, geen wielen als losse lichamen.
2. **Verkeer rijdt over rails met een volgmodel.** Midtown Madness 2: splines over rijstroken, alleen naar de voorganger kijken,
   pas fysiek na een botsing; kruisen na vier "ja's" (regeling, ongeluk, ruimte op de uitgang, geen kruisend verkeer). Cities:
   Skylines: geen rijstrookwissels (gaf chaos), 4 Hz met interpolatie, vastgelopen auto's verdwijnen. IDM (Treiber): zes getallen
   voor volgen en stoppen. SUMO: wie moet wachten remt vanaf een kijkafstand, wacht op de streep, negeert na lang wachten een blokkade.
3. **Nederlandse regels zijn het straatbeeld**: voorrang van rechts, tram altijd voor op een gelijkwaardig kruispunt, geel 3,5 s
   bij 50 km/u en 3 s voor afslaand verkeer, fietsers 2 s (CROW). Snorscooter 25 km/u, blauw kenteken, helm; fietspad, maar in
   Amsterdam en Utrecht de rijbaan.
4. **Telefoon**: twee virtuele sticks blijven de voorkeur; kantelen werkt voor bewegen maar vermoeit (York). Stick standaard.
5. **Echte maten** (Golf-klasse 4,29 × 1,79 × 1,48, wielbasis 2,63; bestelbus 5,05 × 2,03 × 1,97; scooter 1,87 × 0,74, zit 0,79;
   tram 30 × 2,4 in vijf bakken) houden de mens van 1,80 naast een auto geloofwaardig.

Bronnen: Monster, *Car Physics for Games* (https://asawicki.info/Mirror/Car%20Physics%20for%20Games/Car%20Physics%20for%20Games.html) ·
Toyful Games, *Making Custom Car Physics in Unity for Very Very Valet* (https://opentools.ai/youtube-summary/making-custom-car-physics-in-unity-for-very-very-valet) ·
Kong e.a., *Kinematic and Dynamic Vehicle Models for Autonomous Driving Control Design* (https://nuhuo08.github.io/control/IV_KinematicMPC_jason.pdf) ·
*Intelligent driver model* (https://en.wikipedia.org/wiki/Intelligent_driver_model) · SUMO, *Simulation/Intersections* (https://sumo.dlr.de/docs/Simulation/Intersections.html) ·
*AI Madness: Using AI to Bring Open-City Racing to Life* (https://www.gamedeveloper.com/programming/ai-madness-using-ai-to-bring-open-city-racing-to-life) ·
*Game Design Deep Dive: Traffic systems in Cities: Skylines* (https://gamedeveloper.com/design/game-design-deep-dive-traffic-systems-in-i-cities-skylines-i-) ·
TopGear NL, CROW-geeltijden (https://topgear.nl/autonieuws/hoelang-stoplicht-geel/) · Rijksoverheid, *Veilig rijden op de snorfiets* (https://www.rijksoverheid.nl/onderwerpen/verkeersveiligheid/veilig-rijden-op-de-snorfiets) ·
Univé, *Voorrangsregels tram* (https://www.unive.nl/autoverzekering/verkeersregels-tram) · Railway Gazette, *First Urbos tram delivered to Amsterdam* (https://www.railwaygazette.com/traction-rolling-stock/2019/05/01/first-urbos-tram-delivered-to-amsterdam/) ·
York University, tilt- en touchbesturing (EC 2017, https://www.yorku.ca/mack/ec2017.html) · maten: carsized Golf 8 (https://www.carsized.com/en/cars/volkswagen-golf-2019-5-door-hatchback-gti/),
Parkers Transit Custom (https://parkers.co.uk/vans-pickups/ford/transit-custom/2024-dimensions), Ultimate Specs Primavera 50 (https://www.ultimatespecs.com/motorcycles-specs/vespa/vespa-primavera-50-2022).

## 2. Toets

**Goed, houden**
- `stad-cars.js:178-180` SAT tussen twee draaiende rechthoeken en de impuls met 1,25 (restitutie 0,25) in `:286-291`: werkt, gaat
  over. Ook de klem-ladder (`resolve` → laatste vrije plek → `unstick` naar de weg, `:174-191, :299-304`).
- Versuft na een klap ≥ 7,5 m/s (`:221-235`), alarm bij geparkeerde auto's, hitte van gestolen auto's (`:116-120, :321`), grip uit
  het weer (`:272-276`), verschijnen alleen buiten beeld en > 80 m (`:44-52`).
- Telefoonsturen "auto draait naar de stickrichting t.o.v. de camera, achteruit als je > 126° terug wijst" (`:262-264`): goed idee.
- Ontwerp 04 §7.1 lakmasker in de vertexkleur, §7.5 schade per zone zonder vertexvervorming, §7.4 geparkeerde instances die pas
  dichtbij een echt voertuig worden, §7.3 IDM: allemaal juist.

**Fout of zwak**
- **Rijgevoel nu** (`:270-275`): optrekken 9 m/s² (0-50 in 1,5 s, schokkerig), uitrollen `v·0,35^dt` (65% snelheid weg per seconde,
  voelt als modder), draaisnelheid 2,1 rad/s los van de wielbasis (draaicirkel 2,4 m bij 18 km/u: de auto pivoteert), topsnelheid uit
  de klikspel-tier (`16+tier·3,4`). Geen invoerfilter voor toetsen: sturen springt van 0 naar vol.
- **Verkeer nu**: geen voorrang en geen lichten; `busy()` (`:65-67`) laat één afslager per knoop toe; `blockedAhead` en de harde grens
  (`:68, :80`) lopen elke stap over alle auto's (O(n²)); `TRAF.slice()` en closures per beeld (garbage); politie zoekt via het
  loopraster (`:89`) in plaats van over de weg; `setInterval`-haak (`:259`); positie in `localStorage` (`:134`).
- **Modellen**: kistjes in de stadsatlas, elke auto een eigen mesh met schaduw (`:32`), politielichtbalk als twee losse meshes.
  Een pick-up hoort niet in het Nederlandse straatbeeld.
- **Proef** (`proef-stad/index.html:400-421`, `shots/2-derde-dag.png`, `3-eerste-dag.png`): de verhoudingen kloppen (schouder op
  dakhoogte, hoofd erboven), maar de auto is een blok: rechte zijkanten, geen wielkasten (banden staan als schijven tegen de flank),
  geen intrekkende ruiten (de kas is een smallere extrusie), geen afgeronde hoeken, één profiel voor alle soorten.
- **Ontwerp 04 §4**: bestelbus 5,3 × 2,0 × 2,3 is een grote bus; de gangbare stadsbus is 5,05 × 2,03 × 1,97. Tram heeft vijf bakken,
  niet drie. §7.2: 0-50 in 4,5 s is te traag voor arcade; slippen met alleen "achtergrip × 0,35" werkt niet in een kinematisch model
  (dat kan niet slippen). Instappen 1,2 s is te lang voor een spel waarin je vaak wisselt. §7.3: 6-10 fietsers is te weinig voor
  Amsterdam en Utrecht; geen geel/alles-rood, geen tramvoorrang, geen fietspadennet. §11.2: één `InstancedMesh` per soort is
  12 soorten × 2 LOD's × 2 (schaduw) = tot 48 draw calls voor verkeer alleen.

## 3. Aanbevelingen

### 3.1 Voertuiglijst (geen merken, gele platen zonder tekst; snorscooter blauw)
| soort | L × B × H | wielbasis | wiel ø | zit (H-punt) / oog | massa kg | driehoeken LOD0 / 1 / 2 |
|---|---|---|---|---|---|---|
| stadsauto | 3,60 × 1,65 × 1,50 | 2,40 | 0,58 | 0,55 / 1,22 | 950 | 1.000 / 220 / 36 |
| hatchback | 4,20 × 1,79 × 1,47 | 2,63 | 0,63 | 0,52 / 1,20 | 1.300 | 1.200 / 250 / 36 |
| sedan | 4,75 × 1,83 × 1,45 | 2,82 | 0,66 | 0,50 / 1,18 | 1.500 | 1.200 / 250 / 36 |
| stationwagen (ook taxi) | 4,70 × 1,83 × 1,50 | 2,80 | 0,66 | 0,52 / 1,20 | 1.550 | 1.250 / 260 / 36 |
| SUV | 4,55 × 1,87 × 1,66 | 2,68 | 0,72 | 0,68 / 1,38 | 1.800 | 1.250 / 260 / 36 |
| bestelbus | 5,05 × 2,03 × 1,97 | 3,10 | 0,70 | 0,80 / 1,55 | 2.100 | 1.000 / 220 / 30 |
| sportwagen (HR) | 4,45 × 1,86 × 1,28 | 2,45 | 0,68 | 0,40 / 1,05 | 1.450 | 1.400 / 280 / 36 |
| politieauto | stationwagen + lichtbalk 0,10 → H 1,60 | 2,80 | 0,66 | 0,52 / 1,20 | 1.650 | 1.350 / 270 / 36 |
| snorscooter / bromscooter | 1,87 × 0,74 × 1,15 | 1,33 | 0,50 | zit 0,79 | 110 (+80) | 500 / 120 / 16 |
| fiets (omafiets) / bakfiets | 1,85 × 0,62 × 1,05 / 2,50 × 0,90 × 1,05 | 1,15 / 1,75 | 0,70 | zadel 0,95 | 20 (+80) | 300 / 80 / 12 |
| tram (5 bakken) | 30,0 × 2,40 × 3,40 | draaistellen | 0,66 | vloer 0,35 | 40.000 | 3.000 / 600 / 60 |
| sloep / speedboot / rondvaartboot | 5,5 × 2,1 × 0,9 / 7,0 × 2,5 × 1,4 / 20 × 4,2 × 1,9 | - | - | - | 900 / 1.800 / 20.000 | 600 / 700 / 1.500 |
| decor: grote bus, vrachtwagen | 5,9 × 2,02 × 2,6 / 10 × 2,55 × 3,6 | | | | | 900 / 1.000 |

Controle met de mens van 1,80: schouder 1,47 = dak hatchback, hoofd steekt 0,3 boven een sedan uit, alleen bus en SUV zijn
even hoog of hoger. Bovenstand (pitch 52°, 36 m): hatchback ±70 × 30 spelpixels, fiets ±30 × 10: leesbaar.

### 3.2 Opbouw uit onderdelen
Per soort één **zijprofiel** van ±16 punten met **wielkasten** (halve cirkel van 6 segmenten, straal = wiel + 0,04) en een
**afschuining** van 0,04 op alle hoeken; geëxtrudeerd, daarna de bovenrand van de flank 0,03 naar binnen. De **kas** (ruiten
en dak) als tweede profiel, onderaan 0,06 en bovenaan 0,16 smaller dan de flank (intrekkende ruiten, het grootste verschil met
"blok"). Daarop kleine onderdelen, bij het bouwen samengevoegd tot één geometrie per variant:

| onderdeel | varianten |
|---|---|
| voorkant: grille + koplampen | rond, rechthoek, smalle strip (LED-dagrijlicht als emissie) |
| achterlichten | blok, strip over de hele breedte, verticaal (stationwagen) |
| velgen | staal met dop, 5-spaaks, 10-spaaks, sport donker, bestelbus wit |
| bumpers | zwart kunststof, in lakkleur |
| extra | dakrails, spoiler, taxibord, lichtbalk, imperiaal, bestelbusladder, sportspiegels |

Details (naden, handgrepen, grille, platen) als texels in `voertuigen.png` (16/m). **Lak**: vertex-alfa 1 = hoofdkleur
(instance-kleur), 0,5 = tweede kleur (dak of bumper bij tweekleur), 0 = vast. Palet per soort met gewichten zoals op straat:
grijs 24%, zwart 20%, wit 18%, blauw 12%, zilver 10%, rood 7%, groen 4%, overig (geel, oranje, bruin) 5%; sportwagen meer rood
en geel, bestelbus 60% wit. Metallic = glans 80 → 120. Politie: wit met donkerblauwe band en gele blokjes, geen bestaand logo.

**Tekenen**: alle voertuigen in **één `THREE.BatchedMesh`** (three r185 heeft die) met het materiaal `lak`: ± 40 varianten ×
3 LOD's, kleur per instance. Ruiten in dezelfde batch met een vertexvlag voor extra fresnel. Wielen die zichtbaar draaien
(< 25 m) als één `InstancedMesh`; verder weg zitten ze vast in de LOD1-geometrie. Totaal verkeer + geparkeerd: **2-3 draw calls
plus schaduw**. LOD-afstanden: LOD0 < 25 m, LOD1 25-90 m, LOD2 90-220 m, eigen auto altijd LOD0.

### 3.3 Rijmodel ("koers volgt neus"), 60 Hz
```
toestand: x, z, ψ (neus), θ (rijrichting), v (snelheid langs θ, mag negatief), ω
invoer:   gas g, rem r (0..1), stuur s (-1..1), handrem h
s_toets  → stuur volgt doel met 7/s (vol uit in 0,14 s), terug naar 0 met 10/s; stick: direct, dode zone 12%
δmax(v)  = 34° / (1 + |v|/9)                     // 50 km/u: 13°, 100 km/u: 8°
ω_kin    = v · tan(s·δmax) / wielbasis
ω_max    = ay_max · grip / max(|v|, 1)            // dwarsversnelling begrensd: onderstuur
ω        = clamp(ω_kin, ±ω_max);  met handrem: ω = ω_kin · 1,25 (oversturen)
ψ       += ω·dt
θ       += hoekverschil(ψ, θ) · min(1, Kg·grip·dt)  // Kg 12 normaal, 2,5 met handrem: driften
a        = g·a0·(1 − (v/vmax)²) − r·rem·sign(v) − 0,6·sign(v) − 0,0012·v·|v|
v       += a·dt; voorbij 0 met rem: stoppen; rem > 0,15 s vastgehouden bij |v| < 0,5 → achteruit (max 7 m/s, a 4)
x,z     += (sin θ, cos θ) · v · dt
```
| soort | a0 | vmax km/u | 0-50 / 0-100 s | rem m/s² | ay_max | Kg |
|---|---|---|---|---|---|---|
| stadsauto | 5,2 | 130 | 2,8 / 7,1 | 9 | 10 | 12 |
| hatchback | 6,0 | 150 | 2,4 / 5,6 | 9 | 11 | 12 |
| sedan, stationwagen | 6,2 | 165 | 2,3 / 5,2 | 9 | 10,5 | 11 |
| SUV | 5,6 | 150 | 2,6 / 6,0 | 8,5 | 9 | 10 |
| bestelbus | 4,2 | 130 | 3,5 / 8,8 | 7,5 | 7,5 | 9 |
| sportwagen | 8,5 | 210 | 1,7 / 3,6 | 11 | 13 | 14 |
| politie | 6,6 | 170 | 2,2 / 4,8 | 9,5 | 11 | 12 |
| bromscooter / snor | 4,5 | 45 / 25 | - | 6 | 7 | 16 |
| fiets (sprint) | 2,2 | 22 (27) | - | 4,5 | 5 | 18 |

Grip: asfalt 1,0, klinkers 0,92, tramrails 0,8 (fiets: onder < 30° over de rail = vallen), nat × 0,75, sneeuw × 0,5. Uitrollen
zonder gas: 0,6 m/s² + luchtweerstand (een hatchback rolt van 50 km/u in ±12 s uit, niet in 2 s zoals nu). Weergave: kap
duikt 2° bij remmen, carrosserie helt tot 3° in de bocht (ay/ay_max), scooter en fiets kantelen atan(ay/9,8) tot 30°.
Schade: vmax × (1 − 0,35·motorschade), Kg × (1 − 0,3·voorschade). Een upgrade bij de garage verhoogt a0 en vmax met 8% per stap
(max 3), zo verdwijnt de koppeling aan de klikspel-tier.

**Telefoon**: standaard de bestaande richtingstick (auto stuurt naar de stickrichting, uitslag = gas), knoppen Rem en Handrem
rechts. Optie "Knoppen": links ◀ ▶ (halve schermhoogte), rechts gas en rem. Optie "Kantelen" (stuur = kanteling 0-25°, dode
zone 3°). **Rijhulp** (telefoon aan, desktop uit): zonder stuurinvoer en binnen 20° van de rijstrook draait ψ met maximaal
0,5 rad/s naar de rijstrookrichting; uit bij handrem en in achtervolgingen met sterren ≥ 3. Camera achter de auto volgt met
4/s, na zelf draaien 1,5 s niet.

### 3.4 In- en uitstappen
- Bestuurdersportier links (wij rijden rechts): instappunt op (−B/2 − 0,45, +0,1·wielbasis) in autoruimte. Actie verschijnt als
  je binnen **2,2 m van het instappunt** of 1,2 m van de auto bent; de dichtstbijzijnde deur wint, ook de passagierskant
  (je schuift dan door, +0,3 s).
- Instappen **0,8 s** (lopen naar het punt max 0,4 s, deur open, zitten, deur dicht); gas en sturen werken al vanaf 0,5 s.
  Carjacken 1,6 s, ruit inslaan 0,6 s extra. Uitstappen 0,6 s; boven 30 km/u **eruit springen** (rol, 1 s, 5-15 gezondheid),
  de auto rolt uit. Fiets en scooter: op/af 0,35 s, voet aan de grond bij stilstand.
- Invoer wordt 0,25 s gebufferd: F tijdens het aanlopen telt. Deurdraaipunt en deur als los onderdeel alleen op LOD0.

### 3.5 Botsen en schade
- OBB-SAT en impuls blijven, maar met **massaverhouding**: Δv_mij = (1 + e)·v_rel·m_ander/(m_mij + m_ander), e = 0,25; tram en
  muur = oneindige massa. Fietser of scooter tegen auto: berijder valt eraf (1 s), fiets blijft liggen tot je hem opraapt.
- Schade per zone (voor, achter, links, rechts) 0-100: + (Δv_normaal − 3) × 4 × factor (bestelbus 0,8, sportwagen 1,2) in de zone
  van de normaal. Totaal = gewogen gemiddelde (voor 0,4, rest 0,2). Standen per zone: 0-24 heel, 25-59 deuk (vertexverschuiving
  3 cm + donker masker), 60+ kapot (bumper hangt 8°, lamp uit). Rook ≥ 60 totaal, vuur ≥ 90, 8 s tot uitbranden. Rook en vuur
  als één instanced deeltjeslaag (nu een mesh per wolkje, `:209`).
- Verkeersauto die geraakt wordt: 4 s **fysiek** (zelfde stap als de speler, zonder invoer), daarna terug naar de rijstrook over een
  spline van 1,5 s; lukt dat na 3 pogingen niet, dan blijft hij staan (alarm, bestuurder stapt uit) tot hij buiten beeld is.

### 3.6 Verkeersregels voor de simulatie
**Net**: het bouwscript levert rijstroken (lengte, max, soort: auto/fiets/tram/bus) en per kruising **bewegingen**
(rijstrook in → rijstrook uit, met lengte) plus een tabel `conflict[i][j]` ∈ {geen, kruist, voegt} en `wacht[i][j]` (i moet j voor laten).
Kruisingsoorten: `rechts` (gelijkwaardig), `voorrang` (haaientanden), `licht`, `rotonde` (op de rotonde gaat voor), `uitrit` (iedereen
gaat voor). Op `rechts` gaat de tram altijd voor; fietsers volgen dezelfde regels als auto's.

**Volgen (IDM)**: `a = a·[1 − (v/v0)^4 − (s*/s)²]`, `s* = s0 + v·T + v·Δv/(2√(a·b))`.
| | v0 | T | a | b | s0 |
|---|---|---|---|---|---|
| auto | snelheid weg × 0,9-1,1 | 1,2 s | 2,0 | 2,5 | 2,0 |
| bestelbus | × 0,95 | 1,4 | 1,4 | 2,2 | 2,5 |
| fietser | 4,5-6,5 (e-bike 7) | 1,0 | 1,0 | 2,0 | 1,0 |
| snorscooter / brommer | 6,9 / 12 | 1,0 | 2,0 | 3,0 | 1,5 |
| tram | 8,3 (stad), 13,9 (boulevard) | 2,0 | 1,0 | 1,3 (nood 2,8) | 4,0 |

Snelheden weg: woonstraat en gracht 30, stad 50, boulevard 50, De Ring 100 km/u. Snorscooters op de rijbaan in Grachtengordel
en Domstad, op het fietspad in Maashaven.

**Voorrang zonder veel rekenwerk (reserveringen)**: elke beweging heeft een lijstje reserveringen `[t_in, t_uit, voertuig]`.
1. Op 25 m voor de streep (kijkpunt) rekent een voertuig `t_in = afstand/v` en `t_uit = t_in + (lengte beweging + eigen lengte)/v`.
2. Mag ik? Nee als er een conflicterende beweging is waarvoor ik moet wachten, met een reservering die `[t_in − 1, t_uit + 1]` raakt,
   of met een voertuig dat binnen 15 m van zijn streep staat te wachten (voorrang van rechts), of als de uitgang geen vrije
   ruimte heeft voor mijn lengte + 2 m (niet op de kruising blijven staan), of het licht niet groen/geel-doorrijden is.
3. Ja → reserveren en doorrijden. Nee → een **virtuele voorganger** op de streep (IDM remt vanzelf).
4. Impasse: staan op een `rechts`-kruising alle armen te wachten, dan gaat wie het langst wacht na 2 s. Wacht > 8 s: conflicten
   alleen nog met voertuigen *op* de kruising. Wacht > 20 s en buiten beeld: terug in de pool.
Kosten: ≤ 16 bewegingen per kruising, gemiddeld 2-3 reserveringen; een paar µs per voertuig per stap.

**Verkeerslichten** zonder eigen toestand: `fase = (spelklok + offset) mod cyclus`. Standaard boulevard: richting A groen 22 s,
geel 3,5 s (afslaand 3), alles-rood 2 s, richting B groen 18 s, geel 3,5, alles-rood 2 → cyclus 51 s; fietslicht geel 2 s.
Tram vraagt groen 8 s voor aankomst (verlengt of vervroegt de fase). Groene golf: offset = afstand / 13,9 m/s. Bij geel stopt
een AI-auto als `v²/(2·4) < afstand tot streep`, anders rijdt hij door. Fietsers rijden door rood met 4% kans (alleen als er
binnen 30 m geen voertuig nadert), voetgangers bij zebra's krijgen voorrang als ze binnen 2 m van de zebra aan jouw kant staan.

**Geen rijstrookwissels** voor AI, behalve: bij het inrijden van een 2×2-segment de rijstrook kiezen die bij de volgende
afslag past (Cities en Midtown). Politie in achtervolging: zelfde rijmodel als de speler, sturen naar een doelpunt 12 m vooruit
op een route over het **rijstrookgraaf** (A* op het wegennet, 1× per s), niet over het loopraster.

### 3.7 Parkeren
Vakken uit de wegprofielen (langs: 5,5 × 2,0; haaks: 5,0 × 2,5). Bezet 60-75% (dag), 85% (nacht), vaste zaad, als instances in de
batch. Binnen 8 m en een handeling → echt voertuig, terug naar instance als je 150 m weg bent en hij heel is. AI parkeert in
met een vaste manoeuvre van 4 s (drie bezierstukken, langs 3 s), op 2 Hz 0,5% kans per vrij vak, hooguit één manoeuvre per
80 m; wegrijden uit een vak idem, en alleen als de rijstrook 30 m achter vrij is. Jouw auto: positie in `S.stad.voertuig`
bij uitstappen (niet `localStorage`). Gameplay kan "netjes geparkeerd" lezen: binnen 0,6 m en 10° van een vak.

### 3.8 Fietsers en scooters als straatbeeld
Eigen **fietspadgraaf** (fietspaden, fietsstraten, en de rijbaan van woonstraten en grachten als gedeelde strook rechts).
Fietsers als `menigte` (ontwerp 04 §6.1): LOD1 en LOD2 instanced, de fiets een instance in de batch, trapanimatie alleen < 25 m.
Mix per fietser: omafiets 55%, e-bike 20%, bakfiets 8% (Gordel en Domstad), racefiets 7%, met kind achterop 10%. Groepjes van 2
naast elkaar op fietspaden ≥ 2,5 m. Bel bij een voetganger binnen 6 m. Geparkeerde fietsen: 1 per 1,5 m langs rekken en
bomen (instances, bestaat in de proef). Scooters: bezorgers met een box (avond ×2), Lombok en Maashaven ×1,5.

### 3.9 Hoeveel tegelijk
| | telefoon laag | telefoon midden | desktop |
|---|---|---|---|
| rijdende auto's binnen 220 m | 14 | 24 | 45 |
| waarvan fysiek (speler, geraakt, politie) | 4 | 6 | 10 |
| fietsers + scooters | 18 + 3 | 30 + 5 | 60 + 10 |
| trams / boten | 1 / 2 | 2 / 3 | 3 / 6 |
| geparkeerd (instances in geladen ring) | 120 | 200 | 400 |
| driehoeken voertuigen in beeld incl. schaduw | ≤ 18 k | ≤ 30 k | ≤ 60 k |
| draw calls voertuigen incl. schaduw | 5 | 6 | 6 |
| CPU verkeer + fietsers | ≤ 0,8 ms | ≤ 1,0 ms | ≤ 1,0 ms |
Simulatie: < 60 m op 60 Hz, 60-220 m op 10 Hz langs de strook (posities geïnterpoleerd), daarbuiten niets (pool). Verschijnen alleen
buiten beeld én > 80 m, verdwijnen > 200 m achter de camera. Dichtheid per 100 m rijstrook: woonstraat 0,5, gracht 0,7,
stad 1,0, boulevard 1,4, De Ring 1,8; × 0,4 's nachts, × 1,3 in de spits (07-09 en 16-18 speltijd).

## 4. Wat eruit kan, wat moet blijven
**Eruit**: auto's van kistjes en een mesh per auto (`stad-cars.js:12-36`); losse lichtbalkmeshes; pick-up; topsnelheid uit de tier;
`TRAF.slice()` en `some()` over alle auto's per stap (vervangen door "voorganger op mijn strook" en een raster van 16 m);
`setInterval`-haak; `localStorage` voor de autopositie; politie-A* over het loopraster; 137 unieke geparkeerde modellen als meshes.
**Blijven**: SAT + impuls + klem-ladder, versuft, alarm, hitte, weergrip, rook/vuur (als instances), richtingstick, verschijnen
buiten beeld, aanrijden van voetgangers (duwen < 4,5 m/s, omver erboven), carjacken en inbreken uit `stad-autos.js`.

## 5. Vijf beslispunten
1. **Rijmodel "koers volgt neus" (3.3) in plaats van banden- of veringfysica.** Advies: ja, alle voertuigen, ook politie.
   Risico zonder: weken tunen, verschil tussen 30 en 60 fps, en op telefoon auto's die onbedoeld tollen.
2. **Eén `BatchedMesh` voor alle voertuigen** in plaats van een `InstancedMesh` per soort. Advies: ja, met 3 LOD's per variant.
   Risico zonder: 30-48 draw calls voor verkeer, een derde van het telefoonbudget van 110.
3. **Fietsers als volwaardige laag met een eigen fietspadgraaf** (30 op telefoon). Advies: ja; het is het herkenbaarste
   Nederlandse beeld en goedkoop als menigte. Risico zonder: een stad die op elke andere stad lijkt.
4. **Voorrang via reserveringen en stoplichten uit de spelklok** (3.6), inclusief tramvoorrang en geel volgens CROW. Advies: ja,
   en het bouwscript levert de conflicttabel. Risico zonder: opstoppingen op kruisingen of auto's die door elkaar rijden, en geen
   echte "rood licht"-gameplay voor de politie.
5. **Maten en tijden aanpassen in ontwerp 04**: bestelbus 5,05 × 2,03 × 1,97, tram vijf bakken, 0-50 in 2,4 s, instappen 0,8 s,
   en elke auto met wielkasten en intrekkende ruiten. Advies: ja, nu vastleggen vóór de modellen gebouwd worden. Risico zonder:
   de eigenaar ziet opnieuw "een blok" en de auto voelt traag.
