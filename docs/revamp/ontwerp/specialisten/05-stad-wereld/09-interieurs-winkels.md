# 05 · Specialist binnenruimtes en winkels

Gelezen: BRIEF, koers, inventaris 07, ontwerpen 04 (§8-9), 05, 06 (§5.4, §6.5-6.8), `stad-binnen.js`, `stad-interieur.js`,
`stad-ui.js`. Maten in meters; mens 1,80, deur 2,10 × 1,00, verdieping 3,05 (04 §1).

## 1. Wat de beste praktijk is

1. **Bouwdozen met harde maatregels.** Bethesda maakte met zeven bouwdozen meer dan 400 binnenruimtes voor Skyrim: vaste
   voetafdrukken die veelvouden van elkaar zijn, één deurmaat, smalste doorgang twee personages breed, eerst "werkend maar lelijk",
   nee tegen lapstukken. Herhaling valt bij kleine spullen eerder op dan bij muren: identiteit zit in aankleding en licht.
   [Skyrim's Modular Approach to Level Design](https://gamedeveloper.com/design/skyrim-s-modular-approach-to-level-design),
   [Building huge open worlds: modularity, kits, art fatigue](https://80.lv/articles/building-huge-open-worlds-modularity-kits-art-fatigue).
2. **Laden verstoppen achter een sluis.** Eerst een kleine tussenruimte (portiek, lift, sas); de uitgang naar het nieuwe deel
   opent pas als dat klaar is; kleine handelingen kopen tijd.
   [Creative airlocking: streaming in action games](https://www.mapcore.org/articles/development/creative-airlocking-streaming-in-action-games-r87),
   [Elevators That Mask Loading Times](https://giantbomb.com/wiki/Concepts/Elevators_That_Mask_Loading_Times).
3. **Camera binnen.** Bekende fouten: stuiteren tegen muren, geblokkeerd zicht, schoudercamera die deuropeningen lastig maakt.
   Wat werkt: geometrie bij de camera wegditheren in plaats van botsen, opnieuw centreren bij een deur, vaste standpunten waar het
   te krap is, nooit achter een dichte deur blijven hangen.
   [Third person camera: common problems and solutions](https://www.gamedeveloper.com/design/third-person-camera-view-in-games-a-record-of-the-most-common-problems-in-modern-games-solutions-taken-from-new-and-retro-games),
   [Real-time cameras: navigation and occlusion](https://gamedeveloper.com/design/real-time-cameras---navigation-and-occlusion).
4. **Interface in de wereld, met maat.** Minder uit het spel getrokken, maar te veel wordt onleesbaar (Dead Space: drie à vier
   dingen tegelijk; Risk of Rain 2 houdt een gewone lijst ernaast). Dus: de handeling in de wereld, de cijfers in één rustig paneel.
   [User interface design in video games](https://gamedeveloper.com/design/user-interface-design-in-video-games),
   [The diegetic dilemma](https://indieklem.substack.com/p/19-the-diegetic-dilemma-benefits).
5. **Passen op je eigen personage.** Animal Crossing NH: weinig per dag in het rek, in de paskamer ook de rest passen en kopen.
   GTA IV: naar het rek lopen om te passen; San Andreas: een outfit levert respect op.
   [Able Sisters (Nookipedia)](https://nookipedia.com/wiki/Able_Sisters), [How GTA created the blueprint for virtual fashion](https://hypebeast.com/2023/12/grand-theft-auto-virtual-fashion-legacy-lookback).
6. **Woning die meegroeit.** Stardew Valley: elke uitbreiding een vaste functie (keuken met koelkast als opslag, kelder), vloer en
   behang per kamer vrij. Vaste functieplekken plus vrije aankleding. [Farmhouse (Stardew Valley Wiki)](https://wiki.stardewvalley.net/Farmhouse).

## 2. Toets

**Huidige code (`stad-binnen.js`, `stad-interieur.js`): het idee is goed, de vorm schaalt niet.**
- Goed (gaat mee naar `spel/binnen.js`): irisovergang rond je poppetje, je loopt de deur in en zet binnen nog een paar stappen
  (`stad-binnen.js:134-170`); bouwen terwijl het beeld zwart is (`:158`); muren aan de camerakant zakken weg in de bovenstand
  (`:263-266`); camera draait in krappe ruimtes zelf naar de vrije kant (`:235`); poppetje verdwijnt als de camera erin zit (`:242`);
  actieplekken (`spot`, `plek`, `verstop`); toestanden zoals het feest in Sahara (`stad-interieur.js:182-197`).
- Fout of zwak: elk interieur is 60-140 regels handgeschreven blokjescode (`stad-interieur.js:59-213`), voor 60 ruimtes onhaalbaar;
  bouwen in één keer op de hoofdthread (`build`, `:54`), op een telefoon lang zwart; interieurs op x ≥ 5000 in de stadsscène,
  de stad verborgen door alle scènekinderen af te lopen (`hideOutside`, `:148`); deuren elke 3 s opnieuw gezocht (`:276`);
  `hoger` tilt plafonds 0,6-1,0 m op omdat de poppetjes "ruim 2,7 m" zijn (`:57-60`) en de ruimtes zijn mee opgeblazen (Sahara
  26 × 36, flat 19 × 16): bij mens 1,80 m alles maal ±0,67 en `hoger` weg; licht met de hand vermenigvuldigd (`LMUL`, `:17`).
- In de stad opent een deur nog het klikspelscherm over de wereld, met "Hier is nog niets te doen" (`stad-ui.js:120-135`).

**Concept 05 en 04: goede richting, maar de getallen kloppen niet met elkaar.**
- Goed: B, H en –; dichte deur zegt waarom; HR-deur met blik door het raam, zonder verkooppraat; paneel in plaats van klikspel
  (05 §10.5); pauze met één vlag; voorladen op 25 m, eigen scène, ramen met vooraf gemaakt beeld, poppenhuiscamera (04 §9).
- **Tellingen kloppen niet.** 05 §2.1 noemt "50 plekken met een deur", maar zeven zijn "–" zonder deur (#3, 14, 18, 21, 24, 25,
  28) en #44 bundelt vier of vijf deuren. Ik tel 37 B en 9 H voor VIP plus 10 B voor HR: **47 echte interieurs**. 04 §9.1 rekent
  op 14-16, 05 §13.1 op "±30 B en ±30 H" in 34 bd. Volgens 04 zijn Notaris, Wasserette en Gokhal B, volgens 05 H.
- **Plekken ontbreken.** Klussen uit 05 §3.3 spelen op plekken buiten de plekkenlijst: avondwinkel De Kaap (overval: B nodig),
  internetcafé, e-bikewinkel, snackstraat, loods van een rivaal. 06 noemt zes kledingwinkels, een kapper per stadsdeel, tatoeëerder
  en kliniek; 05 heeft alleen Maatwerk, en Atelier Lupo (HR) mist in 05 §2.2. 06 gebruikt echte straatnamen (Kalverstraat,
  P.C. Hooftstraat, Albert Cuypmarkt), de stad verzonnen namen.
- **Paneel dekt het personage af**: 440 px rechts en een onderblad van 75% vallen precies over de spiegel. Geen cameraregel in 05.
- **"Binnen ben je veilig voor de politie"** (05 §2, H): met vijf sterren de bakker in en ze zijn weg. Botst met 05 §6.1.
- **Missies binnen** vragen achterkamer, kluis, tweede uitgang en een nachttoestand; dat staat nergens als eis. En 05 §7 zegt
  "de inrichting uit het klikspel staat er echt" zonder te zeggen welke stukken een functie hebben.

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
chunk**: daar komen de trein en de eerste minuut binnen. H-hallen in de chunk geven 's avonds verlichte winkels met mensen erin;
kosten 1.500-3.000 driehoeken en 2-3 draw calls per hal, alleen in LOD0.

### 3.2 Overgang naar een B zonder laadscherm

```
≤ 25 m en je loopt erheen → binnen.voorladen(id) in de worker, bouwen in brokken ≤ 4 ms per beeld, shaders vooraf
E bij de deur → 0,40 s deur open, stap de portiek in (straatgeluid via lowpass gedempt in 0,5 s)
              → 0,25 s geditherde iris dicht rond het personage (idee stad-binnen.js:139, patroon van 04)
              → scènewissel (klaar; anders zwart, na 2 s "Even geduld") → 0,30 s iris open, 1,4 m de kamer in
totaal ≤ 1,0 s; muziek en gedempte straat lopen door, zodat het voelt als één ruimte
```
- **Sas-regel**: elk B begint met een portiek of sas van 2-3 m diep. Het eerste beeld binnen is dichtbij en rustig, de camera kijkt
  de ruimte in (nooit naar de deur), en zware spullen achterin mogen pas in de eerste 0,5 s verschijnen.
- **Geheugen**: telefoon hooguit 2 B tegelijk, desktop 4 (LRU, ≤ 3 MB per stuk volgens 04 §9.2). In straten met veel deuren
  (De Gordel) bepaalt een score `afstand × (1,5 − richting)` welke deur voorlaadt.
- **Uit**: zelfde sluis omgekeerd, stoepje, camerastand van daarvoor. Uit een garage rijd je door de rolpoort, de wipe loopt mee.

### 3.3 Camera binnen

| Ruimte | Standaard | Waarom |
|---|---|---|
| ≤ 6 m breed (hal, kamer, cel) | vaste schuine camera, 50°, 9 m, muren aan de camerakant zakken weg (bestaand), geen plafond | geen botsing, op de telefoon altijd overzicht |
| 6-14 m (winkel, café, kantoor) | derde persoon op 2,6 m (04); dingen binnen 0,6 m van de camera ditheren weg in plaats van botsen; bij elke deuropening opnieuw centreren | geen gestuiter |
| > 14 m (casino, museum, loods) | derde persoon op 3,6 m, zoals buiten | ruimte genoeg |
| eerste persoon | blijft overal mogelijk, met plafond | bestaande wens van de eigenaar |

**Functieplekken hebben een eigen shot** (overgang 0,45 s, 04 §8.1): spiegel (2,2 m voor je, driekwart, ooghoogte 1,5), kappersstoel
(buste 0,9 m), loket (over de schouder naar de medewerker), speeltafel (van schuin boven), kluis (handen dichtbij). **Ontwerpregel
voor de bouwdoos**: achter elke functieplek is in de richting van zijn shot 3 m vrij.

### 3.4 Winkelpaneel dat in de wereld blijft

- **Camera schuift opzij**: bij een open paneel staat je personage midden in het vrije deel (desktop: paneel 440 px rechts,
  personage op 30% van de breedte; telefoon: onderblad **45%** voor winkel, kapper en kast, personage in de bovenste 55%; alleen
  lange lijsten zoals bank en vastgoed 75%).
- **Direct**: tik = je personage draagt het meteen (onderdelen vooraf geladen, < 100 ms), effectregel en prijs in hetzelfde beeld.
  Geen vraagvenster onder 10% van je contant geld; **60 s terugbrengen** met alles terug in plaats van bevestigen.
- **Het rek is het filter**: 9 rekken, één per stijl, merkbord erboven, 4-6 stukken die echt hangen (instanced, in hun kleur).
  E bij een rek opent het paneel op dat rek; in de paskamer de hele catalogus. Wat hangt wisselt per speldag (Animal Crossing).
- **Mensen reageren**: de verkoper zegt in één zin wat een outfit doet ("Mooi pak. De politie kijkt ook graag."), een deurman
  (De Kroon, feest op een dak) beoordeelt je outfit op 4 m.
- **Stelen kan** bij Gewoon en Ongewoon: met het stuk aan door het poortje = vorm Graaien van klus `winkeldief`, met sterren.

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

**Ongezien** binnen: de sterrentimer loopt door, alleen een schuilplaats wist sterren (05 §6.1). **Gezien** binnen: in een H komt
na 4 s een agent, in een B volgt de politie je; uitweg is de achterdeur (3.7). Met ≥ 1 ster helpt een winkelier je niet ("Niet met
dat blauw voor de deur"); een ster kwijt door om te kleden (05 §6.1) kan alleen in de paskamer en alleen als je ongezien binnenkwam.

### 3.7 De bouwdoos

**Raster en maten** (vastzetten vóór er één interieur gebouwd wordt):
- Raster 1 m (muren) en 0,25 m (spullen); muren 0,2 m binnen, 0,3 m buiten; stukken van 1, 2 en 4 m. Plafond: woning 2,6, winkel
  en café 3,2, hal en bank 4,5, grote zaal 6-8 m. Trap 3,05 m in 17 treden, 1,2 m breed. Deur 1,0 × 2,1, dubbel 1,8 × 2,4,
  winkelpui 2,3 m. Gang ≥ 1,4 m (twee personages plus camera), hoofdroute ≥ 2,0 m.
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
  "deuren":[{"x":6,"z":5}], "uit":[{"x":3,"z":8,"anker":"deur"},{"x":9,"z":6,"anker":"deur2"}],
  "spul":[["vitrine-glas",1.5,2,0],["vitrine-glas",4.5,2,0],["kluis-tijdslot",8,5,90]],
  "functie":[{"id":"toonbank","x":3,"z":3,"shot":"loket","paneel":"juwelier"}], "mensen":[{"rol":"vangelder","x":3,"z":2}],
  "toestand":{"nacht":{"licht":"nood","mensen":[],"bewaker":"ronde-1"},"overval":{"klanten":2,"alarm":"knop-toonbank"}},
  "cam":"midden", "raam":"gracht-dag" }
```
`toestand` is het Sahara-feest als gegevens: één interieur speelt dagbezoek, inbraak, overval en razzia. Een **voorbeeldpagina**
(`scripts/stad2/binnen-kijk.html`, top-down en 3D naast elkaar, herladen bij opslaan) maakt het tempo van 3.8 haalbaar.

### 3.8 Interieurs voor de lancering, met prioriteit

P1 = nodig voor de eerste tien minuten en de kernlussen; P2 = lancering, er speelt een klus of het is van HR; P3 = update 1, bij
de lancering als H of buiten. Werk: held 4 bd, standaard 1,5 bd, variant van een bestaande 0,5 bd, H 0,25 bd.

| P | Interieur (doos, werk) |
|---|---|
| P1 | Café Het Gat (café M + achterkamer na A8, held) · Onderbank hoofdkantoor (kantoor L, held) · Kledingzaak Maatwerk + kapper (winkel M) · woning S, M (grachtenpand), L (villa met garage) · Politiebureau (kantoor M + verhoor + 4 cellen) · Garage Van der Plaat (loods) · Casino Royaal (grote zaal, held) · De Bajes (speciaal, held) · Werfkelders (kelder, schuilplaats + pokerkelder) |
| P1 HR | Penthouse De Wolk (woning XL, held) · Privéclub De Kroon (café L, held) · Autosalon Prestige (winkel L) · Suite Amstelhof (variant woning M) |
| P2 | Café De Vuurtoren (café S) · Juwelier Van Gelder (winkel S) · Stadsmuseum (grote zaal) · Club Neon (café L) · Veilinghuis (variant museum) · Paleis (variant museum) · Hotel Holland lobby + zaal (grote zaal) · Kogel & Zn + schietbaan (winkel S + loods) · De Kooi (loods) · varianten: avondwinkel De Kaap, apotheek, drogist Hoog Kwartier, MegaPixel, Onderbank filiaal, Centrale Bank (−2 en −4), Atrium-kantoor, stadhuis, beurs, studentenflat, kraakpand De Wolf, drukkerij, Havenloods 7, sportschool, Familiehuis, Gouden Draak met kelder, loods rivaal, Molen De Hoop, Boetiek Van Lennep, Nachtmarkt Loods 3 (3.9) |
| P2 HR | Polderveld terminal + hangar 3 (grote zaal + loods) · jacht De Zwaluw (speciaal) · Gouden Lepel (variant café) · Kelderbank (variant kelder) · Datacentrum (variant loods) · Atelier De Schaduw (variant winkel) · Atelier Lupo (variant winkel S, zie 3.9) |
| P2 reis | Kluiszaal, Landhuis (05 §3.2), elk een variant van kantoor L en villa |
| H (chunk) | Yilmaz, Notaris, Justitie, 3 ziekenhuisposten, Universiteit, Douane, Wasserette (trap naar boekhouder als paneel), Het Contact, internetcafé, 3 snackbars, kapper Lombok, barbier en tatoeëerder De Kaap, kliniek Zuidkant, Grachtwerk werkwinkel |
| P3 | Maasstadion gangen (klus `stadion` bij de lancering in de kassagang buiten), Maaswerf (kantoor als H, het jacht op de helling buiten), Markthal en stations als overdekt buitendeel (geen interieur) |

**Totaal**: 53 B (6 helden 24 bd, 17 standaard 25,5 bd, 30 varianten 15 bd), 18 H 4,5 bd, bouwdoos met catalogus en
voorbeeldpagina 20 bd, HR-achterkamers (3.9) 3 bd: **±92 bd**, bijna drie keer de 34 bd van 05 §13.1. Moet het minder: eerst
varianten zonder missie binnen naar H (±8 bd). P1 en alle HR-plekken blijven.

### 3.9 High roller: meer gebouwen, goedkoop en zichtbaar

1. De **10 HR-plekken** uit 05 §2.2 blijven, plus **Atelier Lupo** als H11 (06 §6.5): winkel in een werfkelder, Domkwartier.
2. **Zes HR-achterkamers in VIP-gebouwen**, elk 0,5 bd, met koord en portier die VIP ziet:
   Salon privé in Casino Royaal (hogere maximale inzet, eigen croupier, nooit betere kansen) · Privékamer in de Onderbank (adviseur,
   geen wachtrij, kluisloket) · VIP-loge in Club Neon (daar speelt Kroonklus Gastenlijst al, 05 §4.2) · Maatkamer bij Maatwerk
   (alle stukken uit je kast en de winkel tegelijk combineren, sets opslaan) · Bovenzaal in Het Gat (crewtafel voor 2 crewleden) ·
   Dakterras van Hotel Holland (gebeurtenis "feest op een dak", 05 §4.5). Zo ziet VIP elke dag wat High roller extra heeft.
3. **Kledingwinkels in de stad** (06 §6.5, met verzonnen namen): marktkraam op de Kanaalmarkt (kraam) · Kledingzaak Maatwerk,
   De Gordel (P1) · Boetiek Van Lennep, De Zuidkant (variant winkel M, de "P.C. Hooftstraat") · Nachtmarkt in Loods 3, Waalhaven,
   22:00-04:00 (variant loods, alleen stad) · Grachtwerk werkwinkel, Stationskwartier (H, alleen stad) · Atelier Lupo (HR, alleen stad).
   Kapper: in Maatwerk (Gordel), Kapsalon Lombok (H), barbier De Kaap (H, samen met de tatoeëerder).

## 4. Wat eruit kan en wat moet blijven

**Eruit**: klikspelscherm achter een deur (`stad-ui.js:120-135`); handgeschreven bouwcode; `hoger`, `LMUL`; interieurs op
x ≥ 5000 in de stadsscène; deuren zoeken met `setInterval`; stations en Markthal als interieur; "binnen = veilig" in elke H.
**Blijven**: iris rond het personage met stappen de kamer in; wegzakkende muren; camera die zelf draait in krappe ruimtes;
actieplekken; toestanden; `F.*` als begin van de catalogus; de zeven dozen (05 §12); voorladen, poppenhuiscamera en ramen (04 §9).

## 5. Vijf beslispunten voor de hoofdontwerper

1. **H-hallen in de chunk, zonder scènewissel.** Advies: ja, alleen B krijgt een eigen scène met sluis. Risico: tientallen wipes
   per sessie voor één balie; de stad voelt als een menu met deuren ervoor.
2. **Eén interieurlijst en een eerlijk budget.** Advies: tabel 3.8 (53 B, 18 H, ±92 bd) vervangt 04 §9.1 en 05 §2 en §13.1.
   Risico: iedereen rekent met een ander getal; klussen zonder plek (avondwinkel, internetcafé) bij de lancering.
3. **Eerst bouwdoos en voorbeeldpagina, dan interieurs.** Advies: maten uit 3.7 vastzetten, 20 bd voor dozen, catalogus en
   voorbeeldpagina, proef met Het Gat, Onderbank en woning S. Risico: handwerk zoals nu, en een latere maatwijziging breekt alles.
4. **Zes HR-achterkamers in VIP-gebouwen.** Advies: ja, 3 bd. Risico: VIP ziet het verschil alleen op plekken waar hij nooit
   komt, en de goedkope stap naar High roller (brief punt 9) verkoopt zichzelf niet.
5. **Binnen is niet vanzelf veilig.** Advies: regels uit 3.6. Risico: elke achtervolging eindigt bij de bakker, en sterren,
   schuilplaatsen en overspuiten verliezen hun waarde.
