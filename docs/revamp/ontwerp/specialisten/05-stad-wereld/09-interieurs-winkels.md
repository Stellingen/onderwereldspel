# 05 · Specialist binnenruimtes en winkels

Advies aan de hoofdontwerper van de Pixelstad-wereld. Gelezen: BRIEF, `00-koers.md`, inventaris 07, ontwerpen 04 (§8-9),
05 (heel) en 06 (§5.4, §6.5-6.8), en de code `public/js/stad/stad-binnen.js`, `stad-interieur.js`, `stad-ui.js:110-139`.
Maten in meters, mens 1,80 m, deur 2,10 × 1,00 m, verdieping 3,05 m (engine 04 §1).

## 1. Wat de beste praktijk is

1. **Bouwdozen met harde maatregels.** Bethesda maakte met zeven bouwdozen meer dan 400 binnenruimtes voor Skyrim. De regels die
   dat mogelijk maakten: elk stuk binnen een vaste voetafdruk, voetafdrukken die veelvouden van elkaar zijn, één deurmaat in alle
   dozen, de smalste doorgang minstens twee personages breed, eerst "werkend maar lelijk" en pas later mooi, en nee zeggen tegen
   lapstukken. Herhaling valt bij kleine spullen eerder op dan bij muren, dus de identiteit van een ruimte zit in aankleding en
   licht, niet in de plattegrond. Bronnen: [Skyrim's Modular Approach to Level Design](https://gamedeveloper.com/design/skyrim-s-modular-approach-to-level-design),
   [Building huge open worlds: modularity, kits, art fatigue](https://80.lv/articles/building-huge-open-worlds-modularity-kits-art-fatigue).
2. **Laden verstoppen achter een sluis.** Spellen zonder laadscherm laten je eerst een kleine tussenruimte in (portiek, lift, sas):
   achter je gaat iets dicht, het oude deel gaat uit het geheugen, en de uitgang naar het nieuwe deel opent pas als dat klaar is.
   Kleine handelingen (deur openduwen, een paar stappen) kopen de tijd. Bron: [Creative airlocking: streaming in action games](https://www.mapcore.org/articles/development/creative-airlocking-streaming-in-action-games-r87),
   [Elevators That Mask Loading Times](https://giantbomb.com/wiki/Concepts/Elevators_That_Mask_Loading_Times).
3. **Camera binnen.** De bekende fouten zijn stuiteren tegen muren, zicht dat geblokkeerd wordt en een schoudercamera die
   deuropeningen lastig maakt. Wat werkt: geometrie dicht bij de camera wegditheren in plaats van de camera te laten botsen, opnieuw
   centreren bij een deur, vaste camerastandpunten waar de ruimte te krap is, en een camera die nooit achter een dichte deur blijft
   hangen. Bronnen: [Third person camera: common problems and solutions](https://www.gamedeveloper.com/design/third-person-camera-view-in-games-a-record-of-the-most-common-problems-in-modern-games-solutions-taken-from-new-and-retro-games),
   [Real-time cameras: navigation and occlusion](https://gamedeveloper.com/design/real-time-cameras---navigation-and-occlusion).
4. **Interface in de wereld, met maat.** Een scherm in de wereld trekt de speler minder uit het spel, maar te veel ervan maakt het
   onleesbaar. Dead Space laat drie à vier dingen tegelijk zien, en Risk of Rain 2 houdt naast de wereld een gewone lijst aan voor
   wie die nodig heeft. Advies: laat de handeling zich in de wereld afspelen en zet de cijfers in één rustig paneel. Bronnen:
   [User interface design in video games](https://gamedeveloper.com/design/user-interface-design-in-video-games),
   [The diegetic dilemma](https://indieklem.substack.com/p/19-the-diegetic-dilemma-benefits).
5. **Passen op je eigen personage.** Animal Crossing New Horizons heeft een paskamer waarin je ook stukken kunt passen en kopen die
   niet in het rek hangen. Er hangt maar weinig per dag, en de catalogus zit achter de paskamer. GTA IV liet je naar het rek lopen
   om iets te passen, San Andreas liet je in de paskamer doorbladeren, en in San Andreas leverde een outfit respect op. Bronnen:
   [Able Sisters (Nookipedia)](https://nookipedia.com/wiki/Able_Sisters), [How GTA created the blueprint for virtual fashion](https://hypebeast.com/2023/12/grand-theft-auto-virtual-fashion-legacy-lookback).
6. **Woning die meegroeit.** In Stardew Valley krijgt het huis per uitbreiding een vaste nieuwe functie (keuken met koelkast als
   opslag, kinderkamer, kelder met vaten). Vloer, behang en meubels zijn per kamer vrij te kiezen. Wat telt is dus vaste
   functieplekken plus vrije aankleding. Bron: [Farmhouse (Stardew Valley Wiki)](https://wiki.stardewvalley.net/Farmhouse).

## 2. Toets

**Huidige code (`stad-binnen.js`, `stad-interieur.js`): het idee is goed, de vorm schaalt niet.**
- Goed: de irisovergang rond je eigen poppetje, waarbij je echt de deur in loopt en binnen een paar stappen de kamer in zet
  (`stad-binnen.js:134-170`). Ook goed: het interieur wordt pas gebouwd terwijl het beeld zwart is (`:158`), muren aan de kant van de
  camera zakken weg in de bovenstand (`:263-266`), de camera draait in krappe ruimtes zelf naar de vrije kant (`:235`), het poppetje
  verdwijnt als de camera erin zit (`:242`), elk interieur heeft actieplekken (`spot`, `plek`, `verstop`) en er zijn toestanden zoals
  het feest in Sahara (`stad-interieur.js:182-197`). Al deze ideeën gaan mee naar `spel/binnen.js`.
- Fout of zwak:
  - Elk interieur is 60 tot 140 regels handgeschreven blokjescode (`stad-interieur.js:59-213`). Voor 60 ruimtes kan dat niet.
  - Het bouwen gebeurt in één keer op de hoofdthread (`build`, `:54`). Op een telefoon blijft het scherm dan zwart.
  - Interieurs staan in dezelfde scène op x ≥ 5000 en de stad wordt verborgen door alle kinderen van de scène af te lopen
    (`hideOutside`, `:148`). Dat is breekbaar.
  - De deuren worden elke 3 s opnieuw gezocht (`:276`).
  - `hoger` tilt plafonds 0,6-1,0 m op omdat de poppetjes "ruim 2,7 m" zijn (`:57-60`). De ruimtes zelf zijn ook opgeblazen
    (Sahara 26 × 36, de flat 19 × 16). Bij mens 1,80 m gaat alles maal ±0,67 en vervalt `hoger`.
  - Lichtsterkte wordt met de hand vermenigvuldigd (`LMUL`, `:17`).
- In de stad zelf opent een deur nog het scherm van het klikspel over de wereld (`stad-ui.js:120-135`), met "Hier is nog niets te
  doen". Dat moet helemaal weg.

**Concept 05 en 04: goede richting, maar de getallen kloppen niet met elkaar.**
- Goed: de soorten B, H en –; een dichte deur zegt waarom; HR-deuren met een blik door het raam en zonder verkooppraat; het paneel
  in plaats van het klikspel (05 §10.5); pauzeren met één vlag; voorladen vanaf 25 m, eigen scène, ramen met een vooraf gemaakt
  beeld en de poppenhuiscamera (04 §9).
- **Tellingen.** 05 §2.1 noemt "50 plekken met een deur", maar zeven daarvan zijn "–" zonder deur (#3, 14, 18, 21, 24, 25, 28).
  #44 bundelt vier of vijf deuren. Als ik tel kom ik op 37 B en 9 H voor VIP, plus 10 B voor HR: **47 echte interieurs**.
  04 §9.1 rekent op 14 tot 16, en de fasering in 05 §13.1 op "±30 B en ±30 H" in 34 bouwersdagen. Die drie getallen moeten één
  lijst worden (hoofdstuk 5).
- **Tegenstrijdig.** Volgens 04 zijn Notaris, Wasserette en Gokhal een echt interieur, volgens 05 een H.
- **Plekken die ontbreken.** In tabel 3.3 spelen klussen op plekken die niet in de plekkenlijst staan: avondwinkel De Kaap (klus
  `winkel`, een overval: B nodig), internetcafé Lichtkwartier, e-bikewinkel Lombok, snackstraat, loods van een rivaal. Ontwerp 06
  noemt zes kledingwinkels, een kapper in elk stadsdeel, een tatoeëerder en een kliniek. 05 heeft alleen Maatwerk met kapper, en
  Atelier Lupo (HR) staat niet in 05 §2.2. Ontwerp 06 gebruikt bovendien echte straatnamen (Kalverstraat, P.C. Hooftstraat,
  Albert Cuypmarkt), terwijl de stad verzonnen namen heeft.
- **Paneel en personage.** Een paneel van 440 px rechts en een onderblad van 75% op de telefoon dekken precies het personage af dat
  je in de spiegel wilt zien. Daar staat in 05 geen cameraregel voor.
- **"Binnen ben je veilig voor de politie"** (05 §2, H) is een uitweg: met vijf sterren de bakker in, en weg zijn ze. Dat botst met
  de schuilplaatsregel uit 6.1 (alleen veilig als je ongezien naar binnen gaat).
- **Missies binnen.** Overval, inbraak, sluipen en de grote kraak hebben een achterkamer, een kluis, een tweede uitgang en een
  andere toestand 's nachts nodig. Dat staat nergens als eis voor een B-interieur.
- 05 §7 zegt "de inrichting uit het klikspel staat er echt", maar niet welke stukken een functie hebben.

## 3. Aanbevelingen

### 3.1 Drie niveaus van binnen, met een vaste grens

| Niveau | Wat | Techniek | Wanneer |
|---|---|---|---|
| **Kraam / loket** | toonbank aan de gevel of op straat, geen deur | onderdeel van de chunk, paneel opent | snackkar, marktkraam, visboer, geldautomaat |
| **H · hal** | één ruimte van 5 × 4 tot 8 × 6 m, plafond 3,2 m, één functieplek, 0-2 mensen | **in de chunk zelf gebouwd** (de pui is glas); bij binnenlopen ditheren voorgevel en dak weg zoals de doorkijk in 04 §8.2. Geen wissel, geen wipe | één handeling aan een balie, geen missie binnen |
| **B · interieur** | meerdere ruimtes, mensen die iets doen, missies | eigen scène (04 §9), sluis bij de deur, wipe ≤ 0,6 s | zie de regel hieronder |

**Regel B of H.** Een plek wordt B als minstens één van deze vier geldt: (1) er speelt een missie binnen (overval, inbraak,
sluipen, kraak, verhoor); (2) je ziet jezelf de kernhandeling doen (passen, kapper, aan tafel); (3) het is een plek waar je
terugkomt en die van jou is (woning, schuilplaats); (4) het is een uithangbord voor High roller. In alle andere gevallen wordt het
een H. Volgens deze regel worden Universiteit (balie in de bibliotheek) en Ziekenhuis een H. Gokhal De Gouden Draak wordt B, omdat
klus `renbaan` in de kelder speelt. De stationshallen en de Markthal worden **geen interieur maar een overdekt buitendeel van de
chunk**: daar komen de trein en de eerste minuut binnen, dus een wissel kan daar niet.

H-hallen in de chunk geven de straat bovendien verlichte winkels met mensen erin. Dat maakt de stad 's avonds levendiger dan losse
scènes kunnen. Kosten: 1.500-3.000 driehoeken en 2-3 draw calls per hal, die alleen in LOD0 worden getekend.

### 3.2 Overgang naar een B zonder laadscherm

```
afstand ≤ 25 m en je loopt erheen (cos hoek < 0,5)  → binnen.voorladen(id): JSON + .sch in de worker,
                                                       bouwen in brokken van ≤ 4 ms per beeld, shaders vooraf compileren
deur (E)  → 0,40 s: figuur duwt de deur open en stapt in de portiek (geluid: deur, straat wordt gedempt via lowpass 0,5 s)
          → 0,25 s: geditherde iris dicht rond het personage (het iris-idee uit stad-binnen.js:139, met het patroon van 04)
          → scènewissel (scène staat al klaar; anders zwart met teller, na 2 s de tekst "Even geduld")
          → 0,30 s: iris open vanaf de sas, figuur zet nog 1,4 m de kamer in, binnengeluid komt op
totaal ≤ 1,0 s; de muziek en het straatgeluid lopen door (gedempt), daardoor voelt het als één ruimte
```
- **Sas-regel**: elk B begint met een portiek of sas van 2-3 m diep. Het eerste beeld binnen is dichtbij en rustig, de camera kijkt
  de ruimte in (nooit naar de deur), en zware spullen achterin mogen pas in de eerste 0,5 s verschijnen.
- **Geheugen**: telefoon hooguit 2 B tegelijk, desktop 4 (LRU, ≤ 3 MB per stuk volgens 04 §9.2). In straten met veel deuren
  (De Gordel) bepaalt een score `afstand × (1,5 − richting)` welke deur voorlaadt.
- **Uit** met dezelfde sluis omgekeerd. Je staat op het stoepje met de camerastand van daarvoor. Uitrijden kan uit een garage met
  een rolpoort, de wipe gaat dan over terwijl je rijdt.

### 3.3 Camera binnen

| Ruimte | Standaard | Waarom |
|---|---|---|
| ≤ 6 m breed (hal, kamer, cel) | vaste schuine camera, 50°, 9 m, muren aan de camerakant zakken weg (bestaand), geen plafond | geen botsing, op de telefoon altijd overzicht |
| 6-14 m (winkel, café, kantoor) | derde persoon op 2,6 m (04); dingen binnen 0,6 m van de camera ditheren weg in plaats van botsen; bij elke deuropening opnieuw centreren | geen gestuiter |
| > 14 m (casino, museum, loods) | derde persoon op 3,6 m, zoals buiten | ruimte genoeg |
| eerste persoon | blijft overal mogelijk, met plafond | bestaande wens van de eigenaar |

**Functieplekken hebben een eigen shot** (overgang 0,45 s, 04 §8.1): spiegel (2,2 m voor je, driekwart, ooghoogte 1,5), kappersstoel
(buste 0,9 m), loket (over de schouder naar de medewerker), speeltafel (van schuin boven), kluis (handen dichtbij). **Ontwerpregel
voor de bouwdoos**: achter elke functieplek is in de richting van zijn shot 3 m vrij. Dan staat de camera nooit in een muur.

### 3.4 Winkelpaneel dat in de wereld blijft

- **Camera schuift opzij**: als het paneel opent, schuift het shot zodat je personage midden in het vrije deel staat (desktop:
  paneel 440 px rechts, personage op 30% van de breedte; telefoon: onderblad **45%** voor winkels, kapper en kast, het personage
  staat in de bovenste 55%. Alleen lange lijsten zoals bank en vastgoed krijgen 75%).
- **Direct**: tikken = je personage draagt het meteen (vooraf geladen onderdelen, < 100 ms). Effectregel en prijs veranderen in
  hetzelfde beeld. Kopen zonder vraagvenster onder 10% van je contant geld, daarboven één bevestiging. **Terugbrengen kan 60 s**
  met alles terug: dat is beter dan een vraagvenster.
- **Het rek is het filter**: in de zaak hangen 9 rekken, één per stijl, met het merkbord erboven en 4 à 6 stukken die echt hangen
  (instanced, in de kleur van het stuk). E bij een rek opent het paneel op dat rek. In de paskamer zie je de hele catalogus van de
  winkel. Elke speldag wisselt wat er hangt (Animal Crossing), zodat terugkomen loont.
- **Mensen reageren**: de verkoper zegt in één zin wat een outfit doet ("Mooi pak. De politie kijkt ook graag."), andere klanten
  kijken naar Patser-sets, en een deurman (De Kroon, feest op een dak) beoordeelt je outfit op 4 m afstand.
- **Stelen kan** bij Gewoon en Ongewoon: met het stuk aan door het poortje lopen = de vorm Graaien uit klus `winkeldief`, met sterren.
  Daardoor is een winkel ook een plek voor misdaad.

### 3.5 Wat je binnen doet (en waarom dat beter is dan een menu)

Regel voor tempo: **van de deur naar de functieplek hooguit 3 s lopen (≤ 6 m)**. Een interieur mag nooit trager zijn dan het menu
was. Wie snel wil, gebruikt de telefoon (HR alles, VIP alleen kijken, 05 §11).

| Ruimte | Handeling in de wereld | Wat het een menu voor heeft |
|---|---|---|
| Kledingzaak | rek, passen op jezelf, paskamer met spiegelshot, verkoper geeft commentaar | je ziet je eigen personage, keuze door rond te lopen, dagvoorraad |
| Kapper | in de stoel; elke schuif verandert direct je hoofd in de spiegel; afrekenen bij het opstaan | het spiegelmoment, de kapper praat (geruchten, tip) |
| Bank | loket voor storten en opnemen, bureau van de adviseur voor deposito's (je gaat zitten), koersbord aan de wand (live van de server), kluiskelder | dezelfde zaal ken je later als doelwit: verkennen als klant werkt alleen als je er vaak was |
| Garage | je auto's staan echt in de vakken; E bij een auto: repareren of papieren; de spuitcabine spuit 3 s in de nieuwe kleur; je rijdt zo naar buiten | je ziet je bezit, overspuiten met sterren is een spannend moment |
| Casino | lopen tussen de tafels, gaan zitten = casinospel met jou aan tafel, kassa voor fiches, bar | sfeer, andere spelers als NPC, HR-salon achter een koord |
| Woning | bed (slapen), kast (outfits, spiegelshot), kluis, laptop (schermklussen thuis), tv (De Stadsbode), wand met het album, garage | het is van jou en groeit zichtbaar mee |
| Schuilplaats | deur op slot (sterren), kist (heelwaar veilig), rek (outfit wisselen), lamp die groen wordt als je veilig bent | spanning: je haalt het of niet |

**Woning inrichten**: vaste **ankers** per woning in plaats van vrij plaatsen (werkt op de telefoon en kan niet stukgaan).
Kamer 6 ankers, appartement 12, grachtenpand 18, villa 24, penthouse 30. Elk anker heeft een soort (wand, vloer, hoek, tafel). Alleen
de zes functiestukken (bed, kast, kluis, laptop, tv, albumwand) doen iets. Wat ze doen hangt af van de woningtrap, niet van het
meubel. De rest is aankleding zonder effect, zodat het geen machtsspiraal wordt. Vloer en wand per kamer vrij te kiezen (Stardew).
Opslag: `S.stad.woning[id] = {anker: {a3: 'bank-leer-1', ...}, vloer: {...}, wand: {...}}`.

### 3.6 Politie en binnen

- Ging je **ongezien** naar binnen, dan loopt de sterrentimer gewoon door. Alleen een schuilplaats wist sterren (05 §6.1).
- Ging je **gezien** naar binnen: bij een H komt er na 4 s een agent binnen. Bij een B volgt de politie je naar binnen en blijven je
  sterren staan. Uitweg: de achterdeur (zie 3.7).
- Met ≥ 1 ster helpt een winkelier je niet ("Niet met dat blauw voor de deur"). Kleding wisselen in een winkel om een ster kwijt te
  raken (05 §6.1) kan alleen via de paskamer, als je ongezien binnenkwam.

### 3.7 De bouwdoos

**Raster en maten** (vastzetten vóór er één interieur gebouwd wordt):
- Raster 1 m voor muren, 0,25 m voor spullen. Muurdikte 0,2 m binnen en 0,3 m buiten. Muurstukken van 1, 2 en 4 m.
- Plafond: woning 2,6 m, winkel en café 3,2 m, hal en bank 4,5 m, grote zaal 6-8 m. Trap 3,05 m in 17 treden, 1,2 m breed.
- Deur 1,0 × 2,1 m, dubbele deur 1,8 × 2,4 m, winkelpui 2,3 m. Gang minstens 1,4 m (twee personages plus ruimte voor de camera),
  hoofdroute minstens 2,0 m.
- **Missie-eis**: elke B waarin een overval, inbraak of kraak speelt heeft een voorruimte, een achterruimte met kassa of kluis, en
  een **tweede uitgang** naar een steeg (anker `deur2` in `kaart.json`).

**Zeven dozen** (die van 05 §12), met maten:

| Doos | Voetafdruk | Vaste delen | Gebruikt voor |
|---|---|---|---|
| hal | 5×4 tot 8×6 | balie 2,4 m, wachtbank, raam | alle H |
| winkel S / M / L | 6×8 / 9×12 / 14×18 | toonbank, 4-9 rekken 2×0,5, paskamer 1,2×1,2, spiegel, achterkamer 3×4 | kleding, juwelier, avondwinkel, apotheek, drogist, MegaPixel, wapens, autosalon (L) |
| café/club S / M / L | 8×10 / 12×14 / 16×20 | bar 5-8 m, tafels, podium of dansvloer, toiletgang 1,4, achterkamer 4×5 | Het Gat, Vuurtoren, Neon, De Kroon, Gouden Lepel, Gouden Draak |
| kantoor M / L | 10×14 / 16×22, h 4,5 | loketten, wachtrij, pasdeur, gang met kamers van 4×4, trap of lift, kluis op −1 | Onderbank (3×), politie, stadhuis, beurs, Atrium, Kelderbank |
| woning S / M / L / XL | 5×6 / 8×9 / 6×14 over 3 lagen / 14×12 + garage 6×6 / 18×14 + terras | ankers, bed, kast, kluis | kamer, appartement, grachtenpand, villa, penthouse, suite, studentenflat, Familiehuis |
| loods / kelder | 12×20 h 6 / 6×18 h 2,6 met gewelf | roldeur 4×4, stellingen, werkbank, kantoortje 3×3 op een vide | garage, Havenloods 7, Kooi, drukkerij, werf, hangar, datacentrum, werfkelders, molen |
| grote zaal | 20×30 h 6-8 | zuilen, vide, banken of vitrines, personeelsgang | casino, museum, paleis, veilinghuis, hotelzaal |

Speciaal (eigen werk, geen doos): De Bajes (cellenblok 24×10 + binnenplaats 20×20), jacht De Zwaluw (salon 14×5 op de romp).

**Onderdelen**: ±25 bouwstukken (muren, hoek, zuil, deur, raam, loket, trap, vide, plafond) in 3 paletten, één per stadsdeel
(baksteen en eiken; zandsteen en tegels; beton en staal), en een **catalogus van ±120 spullen** in 11 groepen (zitten, tafels,
balie, kast en rek, bar en keuken, kantoor, winkel, casino, woning, loods, aankleding). De meubelfuncties `F.*` uit
`stad-interieur.js:17-37` zijn een goed begin. Per interieur hooguit één "held", een stuk dat alleen daar staat (Joops jukebox, de
Domtoren-maquette in het stadhuis), pas als de rest af is.

**Gegevensvorm** (`bron/stad2/binnen/<id>.json`, uitbreiding op 04 §9.2):
```json
{ "id":"juwelier", "doos":"winkel-S", "palet":"gracht", "sas":[0,6,2,3],
  "kamers":[{"r":[0,0,6,8],"h":3.2,"vloer":"marmer","wand":"behang-groen"},{"r":[6,4,3,4],"h":2.6,"naam":"achter"}],
  "deuren":[{"tussen":["0","1"],"x":6,"z":5}], "uit":[{"x":3,"z":8,"anker":"deur"},{"x":9,"z":6,"anker":"deur2"}],
  "spul":[["vitrine-glas",1.5,2,0],["vitrine-glas",4.5,2,0],["kluis-tijdslot",8,5,90]],
  "functie":[{"id":"toonbank","x":3,"z":3,"shot":"loket","paneel":"juwelier"}],
  "mensen":[{"rol":"vangelder","x":3,"z":2},{"rol":"klant","pad":"rond"}],
  "toestand":{"nacht":{"licht":"nood","mensen":[],"bewaker":"ronde-1"},"overval":{"klanten":2,"alarm":"knop-toonbank"}},
  "cam":"midden", "raam":"gracht-dag" }
```
`toestand` is het Sahara-feestidee als gegevens. Eén interieur speelt zo dagbezoek, inbraak, overval en razzia zonder tweede
kopie. Een **voorbeeldpagina** (`scripts/stad2/binnen-kijk.html`, top-down en 3D naast elkaar, herladen bij opslaan) maakt het tempo
uit tabel 3.8 haalbaar. Zonder die pagina is elk interieur weer handwerk.

### 3.8 Interieurs voor de lancering, met prioriteit

P1 = nodig voor de eerste tien minuten en de kernlussen; P2 = lancering, er speelt een klus of het is van HR; P3 = update 1, bij
de lancering als H of buiten. Werk: held 4 bd, standaard 1,5 bd, variant van een bestaande 0,5 bd, H 0,25 bd.

| P | Interieur (doos, werk) |
|---|---|
| P1 | Café Het Gat (café M + achterkamer na A8, held) · Onderbank hoofdkantoor (kantoor L, held) · Kledingzaak Maatwerk + kapper (winkel M) · woning S, M (grachtenpand), L (villa met garage) · Politiebureau (kantoor M + verhoor + 4 cellen) · Garage Van der Plaat (loods) · Casino Royaal (grote zaal, held) · De Bajes (speciaal, held) · Werfkelders (kelder, schuilplaats + pokerkelder) |
| P1 HR | Penthouse De Wolk (woning XL, held) · Privéclub De Kroon (café L, held) · Autosalon Prestige (winkel L) · Suite Amstelhof (variant woning M) |
| P2 | Café De Vuurtoren (café S) · Juwelier Van Gelder (winkel S) · Stadsmuseum (grote zaal) · Club Neon (café L) · Veilinghuis (variant museum) · Paleis (variant museum) · Hotel Holland lobby + zaal (grote zaal) · Kogel & Zn + schietbaan (winkel S + loods) · De Kooi (loods) · varianten: avondwinkel De Kaap, apotheek, drogist Hoog Kwartier, MegaPixel, Onderbank filiaal, Centrale Bank (−2 en −4), Atrium-kantoor, stadhuis, beurs, studentenflat, kraakpand De Wolf, drukkerij, Havenloods 7, sportschool, Familiehuis, Gouden Draak met kelder, loods rivaal, Molen De Hoop |
| P2 HR | Polderveld terminal + hangar 3 (grote zaal + loods) · jacht De Zwaluw (speciaal) · Gouden Lepel (variant café) · Kelderbank (variant kelder) · Datacentrum (variant loods) · Atelier De Schaduw (variant winkel) · Atelier Lupo (variant winkel S, zie 3.9) |
| P2 reis | Kluiszaal, Landhuis (05 §3.2), elk een variant van kantoor L en villa |
| H (chunk) | Yilmaz, Notaris, Justitie, 3 ziekenhuisposten, Universiteit, Douane, Wasserette (trap naar boekhouder als paneel), Het Contact, internetcafé, 3 snackbars, kapper Lombok, barbier en tatoeëerder De Kaap, kliniek Zuidkant, Grachtwerk werkwinkel |
| P3 | Maasstadion gangen (klus `stadion` bij de lancering in de kassagang buiten), Maaswerf (kantoor als H, het jacht op de helling buiten), Markthal en stations als overdekt buitendeel (geen interieur) |

**Totaal**: 6 helden 24 bd, 14 standaard 21 bd, 30 varianten 15 bd, 20 H 5 bd, bouwdoos met catalogus en voorbeeldpagina 20 bd,
HR-achterkamers (3.9) 3 bd: **±88 bd**. Dat is ruim het dubbele van de 34 bd in 05 §13.1. Kan dat niet, dan eerst varianten naar H
(scheelt ±8 bd). De P1-lijst en alle HR-plekken blijven staan.

### 3.9 High roller: meer gebouwen, goedkoop en zichtbaar

1. De **10 HR-plekken** uit 05 §2.2 blijven, aangevuld met **Atelier Lupo** als H11 (ontwerp 06 §6.5): een winkel in een werfkelder
   in het Domkwartier met de 40 kleurvarianten.
2. **Zes HR-achterkamers in VIP-gebouwen**, elk een extra kamer van 0,5 bd met een koord en een portier die VIP ziet:
   Salon privé in Casino Royaal (hogere maximale inzet, eigen croupier, nooit betere kansen) · Privékamer in de Onderbank (adviseur,
   geen wachtrij, kluisloket) · VIP-loge in Club Neon (daar speelt Kroonklus Gastenlijst al, 05 §4.2) · Maatkamer bij Maatwerk
   (alle stukken uit je kast en de winkel tegelijk combineren, sets opslaan) · Bovenzaal in Het Gat (crewtafel voor 2 crewleden) ·
   Dakterras van Hotel Holland (gebeurtenis "feest op een dak", 05 §4.5).
   Zo ziet een VIP in zes gebouwen die hij elke dag gebruikt wat High roller extra heeft. Dat werkt beter dan tien plekken waar hij
   nooit komt.
3. **Kledingwinkels in de stad** (06 §6.5, met verzonnen namen): marktkraam op de Kanaalmarkt (kraam) · Kledingzaak Maatwerk,
   De Gordel (P1) · Boetiek Van Lennep, De Zuidkant (variant winkel M, de "P.C. Hooftstraat") · Nachtmarkt in Loods 3, Waalhaven,
   22:00-04:00 (variant loods, alleen stad) · Grachtwerk werkwinkel, Stationskwartier (H, alleen stad) · Atelier Lupo (HR, alleen stad).
   Kapper: in Maatwerk (Gordel), Kapsalon Lombok (H), barbier De Kaap (H, samen met de tatoeëerder).

## 4. Wat eruit kan en wat moet blijven

**Eruit**: het klikspelscherm achter een deur (`stad-ui.js:120-135`) en "Hier is nog niets te doen"; handgeschreven bouwcode per
interieur; `hoger` en `LMUL`; interieurs op x ≥ 5000 in de stadsscène; deuren opnieuw zoeken met `setInterval`; de stationshallen en
de Markthal als interieur; "binnen = veilig" voor elke H.
**Blijven**: iris rond het personage en de stappen de kamer in; muren die wegzakken in de bovenstand; camera die zelf draait in
krappe ruimtes; actieplekken (`spot`, `plek`, `verstop`); toestanden zoals het feest; meubelfuncties `F.*` als begin van de
catalogus; de zeven dozen uit 05 §12; voorladen op 25 m, de poppenhuiscamera en de ramen met een vooraf gemaakt beeld uit 04 §9.

## 5. Vijf beslispunten voor de hoofdontwerper

1. **H-hallen in de chunk, zonder scènewissel.** Advies: ja; alleen B krijgt een eigen scène met sluis. Risico als we het niet doen:
   per sessie tientallen wipes voor één balie, de stad voelt als een menu met deuren ervoor, en 's avonds zijn de winkels donker.
2. **Eén vaste interieurlijst en een eerlijk budget.** Advies: tabel 3.8 (±50 B, ±20 H, ±88 bd inclusief bouwdoos) vervangt de
   tellingen in 04 §9.1 en 05 §2 en §13.1. Risico: elke bouwer rekent met een ander getal; bij de lancering staan er deuren met
   "Even geduld" of klussen zonder plek (avondwinkel, internetcafé).
3. **Eerst de bouwdoos en de voorbeeldpagina, dan pas interieurs.** Advies: maten uit 3.7 vastzetten en dan 20 bd voor dozen,
   catalogus en voorbeeldpagina, met Het Gat, Onderbank en woning S als proef (de volgorde van 04 §bouwvolgorde 8). Risico: elk interieur
   wordt handwerk zoals nu (60-140 regels), en een maat later aanpassen breekt alles wat al gebouwd is.
4. **Zes HR-achterkamers in VIP-gebouwen.** Advies: ja, samen 3 bd. Risico: zonder deze kamers ziet VIP het verschil alleen op
   plekken waar hij nooit komt, en dan is High roller voor weinig extra geld (brief punt 9) niet zichtbaar.
5. **Binnen is niet vanzelf veilig.** Advies: regels uit 3.6 (ongezien blijft de timer lopen, gezien = politie volgt, niet winkelen
   met sterren). Risico: elke achtervolging eindigt bij de dichtstbijzijnde bakker, en sterren, schuilplaatsen en overspuiten
   verliezen hun waarde.
