# 04-04 · Gebouwen uit een bouwdoos (specialist gebouwen)

Advies aan de hoofdontwerper stad-engine. Onderwerp: hoe we Nederlandse panden opbouwen uit onderdelen, op mensmaat, met
variatie zonder rommel, een atlas van 16 texels per meter, instancing, detailniveaus en deuren die echt naar binnen gaan.
Gelezen: BRIEF, koers, inventaris 06, ontwerp 04 en 05, `proef-stad/index.html` (`pand()`, `raam()`, `toren()`), de zes
schermafbeeldingen in `proef-stad/shots/` en `public/js/stad/stad-gfx.js:30-114`.

## 1. Wat de beste praktijk is
1. **Een gebouw is een grammatica, geen model.** CGA (Müller e.a. 2006) splitst een bouwmassa in gevels (`Comp`), een gevel in
   lagen en assen (`Subdiv`, `Repeat`) en zet in elk vak een module. Snaplijnen houden lagen over volumes gelijk;
   een zichtbaarheidstoets (`visible("street")`) zet de deur alleen waar je erbij kunt. Wonka e.a. (2003) voegen een
   controlegrammatica toe die per verdieping één keuze maakt, zodat een pand samenhangend blijft. Dat is precies wat we nodig hebben.
2. **Grote vormen voorspelbaar, kleine vormen vrij.** Stålberg (Townscaper) laat de massa strak volgens regels lopen en
   variëren in ramen, schoorstenen en planten. Detail wordt pas na de vorm geplaatst, tegen de vlakken aan.
3. **Bouwdoos op een vast raster.** Skyrim (Burgess, GDC 2013) en Ian London: één grondmaat, draaipunt in de hoek of het midden
   van de voetafdruk, aparte binnen- en buitenhoekstukken, herhaling van het *frame* en variatie *binnen* het frame. Spelers
   zien herhaalde details eerder dan herhaalde architectuur.
4. **Tegeltexturen plus trimsheet.** Herhalende vlakken (baksteen, pannen, golfplaat) als losse herhalende tegels; lijsten en
   profielen als stroken over de volle breedte van één atlas, zodat ze in U herhalen zonder extra textuur (Frozenbyte-wiki).
   Eén texeldichtheid overal; 25% afwijking is de grens.
5. **Interior mapping** (Van Dongen 2008): achter elk raam een kamer uit een paar straal-vlak-snijpunten in de shader, zonder
   geometrie. Goedkoop, met kamerplaatjes uit een atlas voor variatie. SimCity (2013) gebruikte het; Unreal heeft het ingebouwd.
6. **Wat de camera niet ziet, bestaat niet.** Achterkanten van kozijnen, onderkanten van lijsten en vlakken tegen de buren
   kosten driehoeken en overdraw voor niets; lange dunne driehoeken kosten extra (Cities: Skylines-optimalisatiegids).
7. **Instancing alleen waar het iets oplevert.** `InstancedMesh` voor één vorm met veel kopieën, `BatchedMesh` voor veel
   verschillende vormen met één materiaal (three.js-documentatie en forum). Voor een statische stad in chunks is samenvoegen
   per materiaal per chunk meestal beter: één draw call, culling per chunk.
8. **Nederlandse maten.** Gevelperiodes (Grachtenmuseum): trapgevel ±1600-1655, halsgevel 1640-1770, klokgevel 1660-1790,
   lijstgevel 18e-19e eeuw. Utrechtse werven: 732 werfkelders met tongewelf, perceelbreed, 96 werftrappen, werf gemiddeld
   ±3,5 m breed (14.500 m² over 4,1 km). Bouwbesluit: vrije doorgang 0,85 × 2,30 m bij nieuwbouw. Rotterdamse naoorlogse
   flats: portieken met 4 woningen per laag, bergingen in een onderhuis, gevels met glaspuien (Parkflat 1958).

## 2. Toets
**Goed**
- Proef `pand()`: echte dagkanten (0,16 m), kozijn 7 cm, stoepje van twee treden, hijsbalk, de vier bekroningen met de
  verdeling 15/25/15/45 (klopt met de geschiedenis: lijstgevels zijn de meerderheid), grijze baksteen getint met vertexkleur,
  vaste zaad. De schermafbeeldingen `2-derde-dag` en `3-eerste-dag` laten zien dat dit al "cartoon met realistischere toets" is.
- Ontwerp 04 §3.2: blokken worden automatisch gevuld uit stijl en veelhoek, plekken vervangen een stuk blok. §3.5: nav-raster op
  twee hoogtes voor werven. §4: maten op mensmaat (deur 2,10, verdieping 3,05). §5.9: de modulelijst is bijna volledig.

**Fout of zwak**
1. **Driehoeken per raam.** `raam()` bouwt elk kozijnstuk, de tussendorpel, elke roede, de lekdorpel en de strek als hele kist
   met zes vlakken: ±140 driehoeken per raam. Een pand van 3 assen en 5 lagen komt zo op ±2.300; de proef haalt 228 k in één
   straat. Ontwerp 04 §11.3 belooft 300-1.500 per pand; dat haalt deze bouwwijze niet.
2. **Detail dunner dan een pixel.** Roeden (5 cm) en kozijnen (7 cm) worden zonder anti-aliasing al op 20-30 m kleiner dan
   één spelpixel (1 px ≈ 1,04·d/450 m bij fov 55°). Ze flikkeren dan bij elke beweging.
3. **Zijmuren en achtergevel altijd helemaal** (proef regel 257-259): vlakken tegen de buren liggen dubbel (z-fighting) en kosten werk.
4. **Eentonig.** Elke begane grond 3,7 m, één raambreedte per pand, deur altijd in een buitenas, geen winkels, geen
   souterrains, geen hoekpanden, geen stegen; alle deuren zijn decor.
5. **LOD1 "gevel in de atlas" per pand** (§11.3) kan niet: duizenden panden passen niet in een atlas van 1024².
6. **Vijf gebouwmaterialen per chunk** (steen/pleister, kleur, dak, glas, glasAan): ±5 draw calls per chunk per LOD alleen voor panden.
7. **"Alleen LOD0 werpt schaduw"** (§5.5): een chunk van 128 m is groter dan de schaduwkaart (±32-40 m), dus alle LOD0 van
   de chunk gaat nog een keer door de schaduwpas.
8. **Chunkgrootte** (§3.5): 900 kB gzip voor een dichte chunk, 9 chunks bij het starten is 5-8 MB. Op 4G (±1,1 MB/s) gaat het
   doel "eerste beeld ≤ 5 s" daar al aan op.
9. **Gevelcode per stadsdeel** (`gevels-ams.js`, `-utr`, `-rdam`) verdubbelt de grammatica. Stijlen horen data te zijn.
10. Kantoortoren met stijlen van 1,5 m en lagen van 3,5 m past niet op een tegel van 64 px (zie 3.6). Ontwerp 04 noemt een
    kaart van 2048 × 1408 m, ontwerp 05 van 2400 × 1600 m: dat moet één getal worden.
11. Huidige code (`stad-gfx.js:57-107`): een dichte doos met 4 traveeën × 2 lagen erop geschilderd, verdieping 3,4 m, deur 2,6 m. Dat gaat er helemaal uit.

## 3. Aanbevelingen
### 3.1 Mensmaat en maatraster
Alles met een eigen vak in de atlas (deur, raamtegel, pui, luik, cel) heeft maten in hele texels (1/16 m = 6,25 cm), zodat de
textuur precies op de vorm valt. Vrije maten (treden, dieptes, uitsteek) mogen ertussen.

| ding | maat (m) | texels | ding | maat (m) | texels |
|---|---|---|---|---|---|
| voordeur (dagmaat) | 1,00 × 2,125 | 16 × 34 | verdieping woonhuis | 3,00 | 48 |
| bovenlicht | 1,00 × 0,50 | 16 × 8 | begane grond grachtenpand | 3,75 | 60 |
| winkeldeur | 1,00 × 2,375 | 16 × 38 | winkel / wederopbouw bg | 4,25-4,50 | 68-72 |
| dubbele deur (publiek) | 1,75 × 2,375 | 28 × 38 | flat (vloer-vloer 2,8) | 2,75 | 44 |
| roldeur loods | 4,50 × 4,50 | 72 × 72 | kantoor | 4,00 | 64 |
| borstwering raam | 0,875 | 14 | stramien vliesgevel | 2,00 | 32 |
| penant (muur tussen ramen) | ≥ 0,50 | ≥ 8 | trede | 0,17 × 0,28 | vrij |

Toets op elk model: speler 1,80 past met 32 cm ruimte onder de deur, botsstraal 0,3 m past door 1,00 m. Overdrijf alleen wat het
silhouet maakt (kroonlijst, dekstenen, luifel, dakrand) met 20-30%; houd wat schaal geeft (deur, trede, raam, verdieping) op echte maat.

### 3.2 De grammatica: plint, lagen, bekroning, dak
Eén module `bouw/gevel.js` voor alle stijlen; stijlen staan in `stijlen.json`. Per stadsdeel alleen nog code voor bakens.
```js
function pand(gb, m, p, S) {            // p = recept {stijl, b, d, lagen, zaad, hoek, buren:{l,r}, plek}
  const st = S[p.stijl], r = zaad(p.zaad);
  const lagen = stapel(st, p.lagen, r);                // [{y, h, soort:'bg'|'bel'|'verd'|'top'}], naar boven iets lager
  const assen = verdeel(p.b, st.assen, st.penant, st.rand);    // ramen altijd recht boven elkaar
  const deurAs = kiesDeur(assen, st, r);               // stijl bepaalt links/rechts/midden
  for (const L of lagen) for (const a of assen) stempel(gb, kiesModule(st, L, a === deurAs, r), a, L);
  muurvlak(gb, p.b, lagen, gaten);  plint(gb, st);  lijsten(gb, st, lagen);
  bekroning(gb, st, p, r);  dak(gb, st, p);  zijkant(gb, p.buren);   // zijmuur alleen boven de buur
  if (p.hoek) zijgevel(gb, st, p);                     // hoekpand: 1-2 assen op de zijstraat, rest blind
  return { hoogte, deuren, proxy };                    // proxy = LOD1-doos, ook schaduw
}
```
```json
"ams-gracht": { "b":[5.25,8.0], "d":[12,18], "lagen":[3,6], "bg":3.75, "bel":3.25, "verd":3.0, "af":0.0625,
  "assen":[[5.6,2],[7.6,3],[99,4]], "penant":0.5, "rand":0.4, "plint":{"h":0.3,"mat":"hardsteen"},
  "stoep":{"laag2":0.75,"hoog7":0.25}, "bekr":{"trap":15,"hals":25,"klok":15,"lijst":45},
  "raam":{"bg":"schuif66","bel":"schuif66","verd":"schuif66","top":"schuif44"}, "winkel":0.10, "pakhuis":0.10 }
```

### 3.3 Onderdelenlijst (LOD0 met weggelaten verborgen vlakken)
Regel voor geometrie: alleen wat ≥ 12 cm uitsteekt of ≥ 2 texels breed is. Roeden, deurpanelen, voegen, glas-in-lood en
brievenbussen zitten in de atlas.

| module | maten (m) | drieh. LOD0 | in LOD1 |
|---|---|---|---|
| muurvlak met gaten | per laag | (assen+3) × 2 | 2 per vak (cel) |
| schuifraam 6/6, 4/4, 2/2 (dagkant 3 vlakken, kozijnring, tussendorpel, lekdorpel, glas met roeden in textuur) | 0,875-1,25 × 1,25-2,25 | 30 (+6 strek) | cel |
| breed raam (jaren 30, flats) met bovenlicht | 1,25-2,50 × 1,50 (+0,375) | 32 | cel |
| voordeur + bovenlicht + kozijn | 1,00 × 2,125 + 0,50 | 28 | cel |
| stoep laag / hoge stoep (7 treden tot +1,20, bordes, hek als alpha, kelderdeur eronder) | 2 × 0,17 / 1,20 | 16 / 80 | 2 / 6 |
| portiek (open nis met 2-4 deuren, 3 treden) | 1,75 × 1,25 × 2,75 | 60 | 2 |
| winkelpui per as (stijlen, borstwering 0,5) | 2,5-5,0 × 3,0-3,5 | 40 | cel |
| luifel stof / beton | 1,25-1,75 diep | 6-12 | 2 |
| plint / waterlijst / betonband | 0,3 / 0,125 / 0,25 | 4 / 6 / 6 | 0 |
| kroonlijst met 4 consoles | 0,5 hoog, 0,4 uit | 34 | 6 |
| trap- / hals- / klok- / tuitgevel (silhouet, dikte 0,4, dekstenen of witte rand, topraam) | zie 3.4 | 165 / 96 / 98 / 80 | silhouet 8-16 |
| hijsbalk / schoorsteen | 0,16 × 0,9 / 0,5 × 0,9 × 1,2 | 6 / 10 | 0 |
| zadeldak / schilddak / plat met dakrand | | 6 / 8 / 26 | 4 |
| dakkapel | 1,5 × 1,375 | 40 | 0 |
| erker per laag | 2,25 × 0,625 | 40 | 6 |
| balkon (plaat + hek als alpha) | 3,0 × 1,25 | 16 | 6 (ook schaduw) |
| galerijstrook per laag (vloer, borstwering 1,0, achterwand als cellen, schot per 2 woningen) | 1,5 diep | 12 + 2/woning + 6/schot | cel |
| vliesgevelvlak + gevelband per laag | tegel 4 × 4 | 2 + 4 per laag | 2 |
| puistijl kantoorplint | 0,125 × 8,0, om de 2,0 | 6 | 0 |
| werfkelder (segmentboog, natuursteen omlijsting, sluitsteen, pui) | boog 3,25 | 90 | 10 |
| roldeur / laadperron / golfplaatwand | 4,5² / 1,25 × 3,0 / vlak | 14 / 6+4 per stootblok / 2 | cel / 2 / 2 |
| luik pakhuis / klauwstuk (alpha) | 1,0 × 1,75 / 0,75-1,5 | 10 / 2 | cel / 0 |
| spant overkapping | om de 12 | 80 | 12 |
| deurblad (beweegt, alleen betreedbare deuren) / sas erachter | 1,0 × 2,125 / 1,25 × 1,5 diep | 12 / 10 | 0 |

### 3.4 Regels per gebouwtype
| type (waar) | eenheid en lagen | gevel | bekroning, dak, bijzonder |
|---|---|---|---|
| **Grachtenpand** (Gordel, Domkwartier) | 5,25-8,0 breed, 12-18 diep; 3-6 lagen: bg 3,75, bel-etage 3,25, dan 3,0 en per laag 6 cm lager | 2/3/4 assen (< 5,6 / < 7,6 / breder); ramen bg en bel 1,125 × 2,25, verd 2,0, 3e 1,75, top 0,875 × 1,25; deur in een buitenas, bij 4 assen 30% midden ("dubbel huis") | trap 3-4 treden, top 0,3·b; hals 0,4·b breed, 3,6 hoog; klok 3,4 hoog met witte rand; lijst: kroonlijst + dakkapel; hijsbalk 0,6 onder de top; 25% hoge stoep met kelderdeur; 10% pakhuis (tuitgevel, luiken in de middenas, geen stoep) |
| **Werfpand + werfkelder** (Domkwartier) | pand als hierboven, Utrechtse steen, 3-4 lagen, 5,5-9 breed; werf op −3,75, water −4,5 | per perceel één kelder: segmentboog 3,25 breed, kruin −1,0, nis 0,375 diep, pui met deur 0,875 × 2,125 en 2 raampjes 0,75 × 1,0 | kademuur werf-water 0,75; werftrap 1,25 breed, 22 treden, om de 40 m; lantaarnconsole om de 12 m; terrassen als props; kelder 8 m diep onder de straat |
| **Jaren-30-blok** (Gordel-zuid, Lombok, Maashaven) | ensemble per straatwand 40-120 m in segmenten van 12 m; 4 lagen: bg 3,0, dan 2,875 | 4 assen per segment; brede ramen 1,75-2,25 × 1,5 met roedenbovenlicht; erkers over bg en 1e; portiek per segment; rollagen boven ramen | steil schilddak met pannen en 2 dakkapellen, of plat met 0,5 overstek; hoek afgerond of torentje +1 laag; symmetrisch: accent op beide hoeken en in het midden |
| **Portiekflat** (Lombok, Rijnstad, Waalhaven) | per portiek 12-13,5 m (2 woningen); onderbouw bergingen 2,5 + 4 woonlagen 2,75; 3-6 portieken per blok | woonkamer 2,5 × 1,5, slaapkamer 1,25 × 1,5, bergingraampjes 0,75 × 0,5 hoog in de plint; trappenhuisstrook 2,25 met glasstrook | entree dubbele deur 1,75 × 2,375 onder betonluifel 2,5 × 1,25; balkons 3,0 × 1,25; betonband per vloer; plat dak, boeiboord 0,375; kopgevel bijna blind |
| **Galerijflat / naoorlogse hoogbouw** (Maashaven, Rijnstad) | 9-12 lagen van 2,75 op een plint van 2,75 (bergingen of kolommen); woning 7,25 breed; 60-150 m lang | voorkant galerij 1,5 diep, borstwering 1,0 met gekleurde panelen, per woning deur + keukenraam; achterkant doorlopende balkons | liftkoker en trappenhuis op de kop, 1 laag boven het dak; als strook bouwen, nooit als losse modules per woning |
| **Wederopbouw winkelblok** (Blaakhaven) | eenheid 9 m; bg winkel 4,5; 3-4 woonlagen 3,0 | winkelpuien over de hele bg, woningentree tussen de winkels; betonraster: banden 0,25 en lamellen | doorlopende luifel op 3,25, 1,75 diep; plat dak met betonnen dakrand |
| **Kantoortoren** (Zuidkant, Kop van de Maas, Stationskwartier) | voet 24-40 m, 60-150 hoog, lagen 4,0, stramien 2,0; 1-3 verspringende volumes | plint 2 lagen (8 m) met echte pui (stijlen om de 2 m), entree met draaideur ø 2,5 en luifel; daarboven vliesgevel als textuur met een uitstekende band per laag (0,25, geeft schaduwlijn) | hoekstijlen; kroon met installaties 1-2 lagen terug; ramen 's nachts per vak van 2 × 4 m |
| **Havenloods** (Waalhaven, Overkant, Maaswerf) | 20-40 breed, 40-120 lang, spant 6,0; goot 7-9, dak 6-10° of shed | golfplaat in kleur; roldeur 4,5 × 4,5 per 2 vakken; loopdeur 1,0 × 2,125; kantoorkop 2 lagen van 3,0 met ramen | laadperron 1,25 hoog en 3,0 diep met stootblokken; lichtstraat; goedkoopste type (±220) |
| **Station** (Domstation, Centraal, Maasstation) | hal 40-80 breed, 12-18 hoog; perrons 0,76 boven spoor, 8-12 breed | grote pui (≥ 6 m) met 2 schuifdeuren 1,75 × 2,375 | overkapping met spanten om de 12 m, vrije hoogte 5,0, glasstrook in het dak; één per stadsdeel, eigen ontwerp per station |
| **Rijtjeshuis / villa** (Rijnstad) | 5,5 breed, 9 diep, 2 lagen 2,75 + kap 45° / villa 12-16 breed | 2 assen, deur met luifeltje; voortuin 4 m | dakkapel; villa vrijstaand met schilddak, oprit |

### 3.5 Variatie zonder rommel
Drie niveaus, elk met een eigen zaad (zaad van blok, pand, detail), zodat een wijziging in de details de massa niet verschuift.
1. **Straatwand** (≥ 30 m): periode, materiaalfamilie, 3 van de 6 kleuren uit het palet, hoogteband (bijvoorbeeld 4-5 lagen).
   Ensembletypes (jaren 30, flats, wederopbouw) zijn per wand symmetrisch met hoek- en middenaccent.
2. **Pand**: breedte, lagen, bekroning, gevelkleur (± 6% helderheid), kozijnkleur (80% wit, 15% crème, 5% groen),
   deurkleur, deurkant, stoep, winkel op de bg (gracht 10%, winkelstraat 70%, woonstraat 5%).
3. **Detail**: licht aan of uit, vitrage of gordijn (in de kamerplaatjes), bloembak 15%, luiken open of dicht.

Harde regels (controleer.js meldt ze): ramen staan recht boven elkaar; bovenste laag nooit hoger dan de laag eronder;
penant ≥ 0,5 m en rand ≥ 0,4 m; nooit twee buren met dezelfde bekroning én kleur; dezelfde bekroning hooguit 2 op rij (lijst 3);
hoogteverschil met de buur hooguit 1 laag binnen een ensemble, 2 in de Gordel; elke woning of portiek precies één voordeur aan
een loopbaar vak; per 30 m straat hooguit één opvallend accent (luifel, steiger, bijzondere gevelsteen). Hoekpanden krijgen een zijgevel.

### 3.6 Textuuratlas op 16 texels per meter
- **Tegels**: `DataArrayTexture` van 64 × 64 (4 × 4 m) met `RepeatWrapping` per laag, laagnummer als vertexattribuut. Herhalen
  en mipmaps werken zonder randen. 24 lagen: baksteen halfsteens, kruis, Vlaams, geglazuurd, pleister, natuursteen, beton glad,
  prefab beton (naden 1,2 × 2,75), golfplaat, damwand, houten delen, pan oud, pan nieuw, lei, bitumen, grind, zink, vliesgevel
  dag (2 stramienen × 1 laag), plus ruimte. Grijs getekend; kleur uit de vertexkleur. ±0,5 MB.
- **Trimsheet per stadsdeel**, 512 × 512 (32 × 32 m), 2 px rand en 3 mip-niveaus. Boven: stroken over de volle breedte
  (kroonlijst 8 px, plint 5, waterlijst 2, rollaag 3, dekstenen 3, zinken goot 3, betonrand 5, galerijrand 16, balkonhek 16,
  luifelstof 10, natuursteen omlijsting 4). Onder: deurbladen 16 × 34 (16 soorten), bovenlichten, raamtegels met roeden
  (24 soorten), winkelpuien 64 × 40 (8), roldeuren, luiken, gevelstenen, klauwstukken, uithangborden zonder tekst, en de
  **LOD1-cellen**: één cel per raamtype met muur eromheen (bijvoorbeeld 20 × 48 px).
- **Alfakanaal als masker**: 1 = tinten met vertexkleur, 0,5 = glas (gloeit 's nachts), 0 = vaste kleur. Zo kan één cel in elke
  gevelkleur, met witte kozijnen en ramen die aangaan.
- **Twee materialen voor alle gebouwen**: `gebouw` (Lambert, tegels + trimsheet) en `glas` (Phong met omgevingskaart). Licht
  aan of uit per raam uit een `Uint8`-raamzaad in de vertex en een drempel per speluur in de shader; `glasAan` vervalt.
- **Kamers achter het glas**: interior mapping op LOD0-glas met een kameratlas van 8 × 8 plaatjes (woonkamer, kantoor,
  winkel, trappenhuis). Kwaliteit hoog en ultra aan, midden een vlak kamerplaatje met parallax van één laag, laag uit.

### 3.7 Instancing en opslag: ontwerpen als instances, tekenen samengevoegd
- In de bouwdoos is elke module één keer gedefinieerd en wordt hij met een matrix **ingestempeld**. Tekenen gebeurt
  samengevoegd per chunk per materiaal per LOD (zoals ontwerp 04): 2 draw calls per chunk per LOD voor alle panden.
- In het `.sch`-bestand staat per pand een **recept** (stijl, breedte, diepte, lagen, zaad, buren, hoek, ±32 bytes); de
  chunk-worker draait `bouw/gevel.js` en maakt de buffers. Gebouwen per chunk: ±5 kB in plaats van 0,5-1 MB. Alleen unieke
  dingen (bakens, bruggen, stations) gaan als kant-en-klare geometrie mee. Doel: ≤ 15 ms per chunk in de worker op telefoon midden.
- Echte `InstancedMesh` alleen voor wat beweegt of veel voorkomt los van gevels: deurbladen van betreedbare deuren, props,
  containers. `BatchedMesh` is plan B als het geheugen te hoog blijkt (vele vormen, één materiaal, culling per object).

### 3.8 Detailniveaus en driehoeken per type
Grenzen in spelpixels: LOD0 tot de dagkant (0,16 m) kleiner wordt dan 1 px, dat is ±70 m; LOD1 tot een raamcel kleiner wordt
dan 2 px, ±260 m (fov 55°, 450 spelpixels). Torens en stations kiezen op hun hoogte op het scherm, niet op afstand.
**Schaduw**: gebouwen werpen schaduw met hun LOD1-doos (met kroonlijst, balkons en luifels als platen); de schaduw in dagkanten
wordt gebakken AO (linker- en bovendagkant × 0,7).

| type | LOD0 | LOD1 (cellen + silhouet) | LOD2 (per chunk samengevoegd) |
|---|---|---|---|
| grachtenpand (2×3 hals ... 4×6 lijst, gem. 3×4) | 380-1.190, gem. 750 | 40-65 | 8 |
| werfpand + werfkelder | 470-1.280 | 50-75 | 10 |
| pakhuis | 500-900 | 40 | 8 |
| jaren-30-blok, per segment van 12 m | 900 | 70 | 10 |
| portiekflat, per portiek | 790 | 60 | 8 |
| galerijflat 10 lagen × 100 m | 2.250 | 300 | 24 |
| wederopbouw winkelblok, per 9 m | 510 | 40 | 8 |
| kantoortoren, per volume | 1.300-2.000 | 60 | 12 |
| havenloods | 200-250 | 24 | 10 |
| station (hal + 200 m overkapping) | 3.000-4.000 | 300 | 60 |
| rijtjeshuis / villa | 230 / 600-900 | 24 / 40 | 6 / 8 |

Rekenvoorbeeld grachtstraat zoals de proef, derde persoon: ±35 panden op LOD0 (26 k), ±150 op LOD1 (7 k), verre chunks 5 k,
drie torens 5 k, schaduwproxy 3 k: **±46 k voor gebouwen** in plaats van 228 k. Een dichte Gordel-chunk: LOD0 ±34 k, LOD1 ±2,5 k, LOD2 ±0,4 k.

### 3.9 Deuren die echt naar binnen gaan
- De grammatica geeft elke deur terug als `{x, y, z, ry, b, h, soort, pand, binnen}`; controleer.js eist een loopbaar vak
  0,6 m ervoor. Soorten: `decor` (dicht; actie "Aanbellen" met een korte reactie), `hal` en `binnen` (H en B uit ontwerp 05),
  `eigen` (woning van de speler), `kelder` (werfkelder).
- Bij betreedbare deuren zit er een echt gat in de gevel, een **deurblad** als instance dat naar binnen draait (Nederlandse
  voordeuren draaien naar binnen, 0,3 s) en een **sas** van 1,25 × 1,5 m met de kleur en het licht van het interieur. De speler
  loopt het sas in, dan volgt de ditherwipe van ontwerp 04 §9.3. Je ziet dus eerst echt binnen, ook 's nachts.
- Geen zwevende markers. Wat open is laat het zien: deur op een kier (15°), licht in het bovenlicht, uithangbord, deurmat;
  winkels tonen hun eigen kamerplaatje achter de pui. Gesloten: deur dicht, bordje, en de regel uit ontwerp 05 ("Open vanaf 20:00").

## 4. Wat eruit kan en wat moet blijven
**Eruit**: de geschilderde gevels van `stad-gfx.js:57-107` en `FL = 3,4`; kisten met zes vlakken voor kozijnen en roeden;
hele zij- en achtergevels; `glasAan` als apart materiaal; gevelcode per stadsdeel; LOD1 met een eigen gevelplaatje per pand;
kant-en-klare gebouwgeometrie in de chunks.
**Blijven**: de `GB`-bouwer (uitbreiden met `stempel` en weggelaten vlakken); `pand()` uit de proef als basis van de grammatica;
dagkanten, stoepjes, hijsbalk, de vier bekroningen en hun verdeling; grijze tegel × vertexkleur; vaste zaad; gebakken AO;
Lambert met alleen glans op glas; ontwerp 04 §4 als maattabel.

## 5. Vijf beslispunten
1. **Panden als recept in de chunk, de worker bouwt.** Advies: ja, behalve bakens en unieke gebouwen.
   Risico als we het niet doen: 5-8 MB aan chunks bij het starten, eerste beeld op 4G ruim boven 5 s.
2. **Detail kleiner dan 2 texels in de atlas, raam ≤ 30 driehoeken.** Advies: ja, met de modulelijst van 3.3 als plafond per module.
   Risico: 200 k+ driehoeken per straat zoals in de proef, en roeden en kozijnen die flikkeren.
3. **Twee gebouwmaterialen (tegels + trimsheet, glas) en ramen per raamzaad.** Advies: ja.
   Risico: ±5 draw calls per chunk per LOD alleen voor panden, dus ±50 van de 110 op een telefoon.
4. **Schaduw van gebouwen via de LOD1-doos, dagkantschaduw gebakken.** Advies: ja; LOD0-schaduw alleen op ultra.
   Risico: de schaduwpas verdubbelt de driehoeken van alles in een chunk, ook wat buiten de schaduwkaart valt.
5. **Betreedbare deuren met deurblad en sas, decordeuren dicht met "Aanbellen", interior mapping vanaf hoog.** Advies: ja.
   Risico: de belofte "elke deur leidt naar binnen" voelt leeg of de overgang voelt als een laadscherm. Interior mapping
   eerst meten op een echte telefoon; valt hij tegen, dan vlakke kamerplaatjes.

Kleinere keuzes zonder discussie: kantoortorens 4,0 m per laag en stramien 2,0 (op de tegel), één kaartmaat voor ontwerp 04
en 05, hoekpanden altijd met zijgevel.

## Bronnen
- Müller, Wonka, Haegler, Ulmer, Van Gool, *Procedural Modeling of Buildings* (SIGGRAPH 2006): https://course.ccs.neu.edu/cs5150f13/readings/muller_buildings.pdf
- Wonka, Wimmer, Sillion, Ribarsky, *Instant Architecture* (SIGGRAPH 2003): https://www.cg.tuwien.ac.at/research/vr/instantarchitecture/instant_architecture.pdf
- Van Dongen, *Interior Mapping* (2008) en toelichting: https://joostdevblog.blogspot.com/2018/09/interior-mapping-real-rooms-without.html
- Burgess, *Modular Level Design for Skyrim* (GDC 2013): https://www.slideshare.net/JoelBurgess/gdc2013-kit-buildingfinal
- London, *Modular Level Kit Design Considerations*: https://ianlondon.github.io/posts/modular-level-kit-geometry
- *How Townscaper Works* (Stålberg): https://www.gamedeveloper.com/game-platforms/how-townscaper-works-a-story-four-games-in-the-making
- Frozenbyte, *Tile Textures and Trimsheets*: https://wiki.frozenbyte.com/index.php/3D_Asset_Workflow:_Tile_Textures_and_Trimsheets
- three.js, *BatchedMesh*: https://threejs.org/docs/pages/BatchedMesh.html en forum *InstancedMesh vs BatchedMesh*: https://discourse.threejs.org/t/how-to-choose-between-instancedmesh-and-batchedmesh/81221
- *Performance and optimization for Cities: Skylines assets*: https://comradeintense.github.io/assetoptimization
- Grachtenmuseum, *Architecture in the canal district*: https://grachten.museum/en/?p=5673
- Gemeente Utrecht, *Werk aan de werf* (2008): https://erfgoed.utrecht.nl/fileadmin/uploads/documenten/zz-erfgoed/publicaties/folders-cultuurhistorie/Publieksbrochure_Werk_aan_de_werf_december_2008_NL_1_.pdf
- Bouwbesluit, vrije doorgang 0,85 × 2,3 m: https://omgevingsweb.nl/vragen/afdeling-43-vrije-doorgang-nieuwbouw-moeten-alle-toegangen-t/
- Rotterdam Woont, *Parkflat* (1958): https://rotterdamwoont.nl/app/uploads/2018/01/3.1958.1-projectblad-Parkflat-3.pdf
