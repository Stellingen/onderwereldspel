# Inventaris 05: karakter en kleding

Doorgelicht op 10 december 2026, alleen gelezen, geen spelcode veranderd. Paden zijn relatief aan `public/js/` tenzij anders
vermeld. Telling van de kleding gedaan in Chromium (Playwright) met `game.html` offline geopend (de server weigerde een nieuw
testaccount met 429). Maten van het 3D-poppetje zijn uit de code berekend (`stad.html` start niet zonder server); de getallen
staan erbij zodat iedereen ze kan narekenen. Schermafbeeldingen van de huidige maker: `/tmp/claude-0/kar-shots/01..07`.

## 0. Kort

- **De maker is één venster met zeven keuzes** (huid 8, kapsel 8, haarkleur 8, uitstraling 4, ogen 6, mond 4, baard 6) plus een
  gratis startoutfit (5 keuzes). Geen geslacht, lichaamsbouw, lengte, leeftijd, gezichtsvorm, neus, littekens, tatoeages, bijnaam
  of achtergrond. Het pixelportret (`KAR.face`) kan al veel meer (14 kapsels, kaakvorm, gezichtsbreedte, leeftijd, sproeten,
  litteken, tatoeage, bril, oorbel) maar de maker biedt dat niet aan.
- **Er zijn vijf losse tekenaars voor hetzelfde personage** (SVG-pop, 48×48-pixelportret, 24×24-portretje, 3D-blokpoppetje,
  het gedetailleerde 3D-poppetje van het verhaal) en minstens **zes losse vertalingen** van "wat je draagt" naar een uiterlijk.
  Ze zijn het onderling niet eens (kettingen, sjaals, kapsels, tanktop).
- **Kleding**: 154 draagbare stukken (+11 gelukspullen), 9 stijlen (7 met setbonus), 3 winkelstraten. Nadelen bestaan alleen als
  "meer hitte" (28 stukken) of "hogere borg" (2 stukken). De bonussen tellen zonder plafond op (behalve herkenning): de beste
  stukken per plek geven samen **+64% inkomen**, +40% buit, +10 punten slaagkans, nog vóór de setbonus.
- **Verhoudingen in de stad kloppen niet**: het poppetje is **2,43 m tot de kruin en 2,56 m met haar**, 1,2 m breed over de armen.
  Een sedan is 1,54 m hoog, een bestelbus 2,22 m. Het hoofd is een kwart van de lengte (4,1 koppen; in 2D 7,4 koppen).
- **Minigames**: vlucht (achtervolging te voet), carjacken (jackgames) en huurmoord tonen niet je eigen personage: vaste of
  willekeurige huidskleur, standaard haar, eigen kleding alleen in de vlucht. Verhoor (arrest.js) en knokken in de stad tonen
  helemaal geen personage.
- **Fout**: de rem op "Later" in de maker staat in commentaar (karakter.js:355); bestaande spelers krijgen de maker elke sessie.

## 1. De karaktermaker nu

### 1.1 Wanneer en hoe hij opent
- Nieuw account: meteen na het laden, vóór de rondleiding (karakter.js:9, `karNew` :233, `karPending` :235, `autoTry` :355-360).
  In de modus `new` is er geen kruisje en geen Esc (karakter.js:266, 270, 297).
- Bestaand account zonder karakter: één keer per sessie, met knop "Later" (`later`, karakter.js:341). Bedoeld: hooguit
  `KAR_ASK=3` keer (karakter.js:22). Zie fout 5.1.
- Daarna via profiel (pages/profiel.js:12), de outfitpagina (pages/look.js:531, knop "Uiterlijk") en in de Pixelstad via de
  telefoon. In het verhaal opent hij nooit (`__VERHAAL__`, karakter.js:355).
- In de Pixelstad pauzeert de maker de wereld en sluit telefoon en gesprek (karakter.js:335).

### 1.2 Stappen
1. **Uiterlijk** (`ctlLook`, karakter.js:279-280): zeven groepen onder elkaar in één scrollende kolom. Links een groot voorbeeld
   (klikspel: SVG-pop ingezoomd op hoofd en schouders, `vb 46 4 108 150`, karakter.js:309; Pixelstad: draaibaar 3D-poppetje,
   karakter.js:315-329) met rechtsboven het 48×48-pixelportret (karakter.js:261, 306). Knop "Willekeurig" (karakter.js:310-312).
   Bij kapsel, uitstraling, mond en baard een miniatuur van je eigen gezicht met die keuze (`thumbs`, karakter.js:301-304).
2. **Startoutfit** (alleen de eerste keer, `ctlFit`, karakter.js:281-286): vijf kaarten met pop, stukken en bonus. Bestaande
   spelers kunnen ook "Wat je nu draagt" of een eigen set van 3+ stukken kiezen (`ownSets`, karakter.js:240-247).
3. Opslaan (`finish`, karakter.js:345-352): `S.char`, `S.charDone`, `S.charStart`; startstukken in de kast en aan.

### 1.3 Alle opties (karakter.js:13-21, standaard :21)
| Groep | Opties |
|---|---|
| Huidskleur | 8: heel licht, licht, lichtbruin, getint (standaard), bruin, donkerbruin, donker, heel donker |
| Kapsel | 8: kort, kuif, geschoren, lang, krullen, afro, knot, kaal |
| Haarkleur | 8: zwart, donkerbruin, bruin, lichtbruin, blond, rood, grijs, wit |
| Uitstraling | 4: vrolijk, rustig, koel, boos (wenkbrauwen, oogleden, mond) |
| Ogen | 6 kleuren: bruin, donker, hazel, groen, blauw, grijs |
| Mond | 4: gewoon, breed, smal, vol |
| Baard | 6: geen, stoppels, snor, sik, ringbaard, baard |
| Startoutfit | 5: Zakenman, Straatvechter, Schim, Coureur, Charmeur (data.js:586-591) |

Combinaties: 8×8×8×4×6×4×6 = 294.912, maar in beeld verschillen mond-varianten nauwelijks (screenshot 02) en alle
gezichten hebben dezelfde vorm, neus, oren en dezelfde mannelijke bouw.

### 1.4 Wat de tekenaars al kunnen maar de maker niet aanbiedt
`KAR.face` (karakter.js:33-40) kent: kapsels `zij, bob, staart, kalend, hanenkam, vlecht`; `fw` gezichtsbreedte (16/18/20);
`jaw` rond/hoekig/spits; `age` 0-2 (rimpels); `nose` breed/lang; `v` (wimpers, blos); `acc` met bril, zonnebril, oorbel,
litteken (`lit`), sproeten (`spr`), moedervlek (`mv`), tatoeage in nek of bij het oog (`tat`), koptelefoon, gouden tand,
pleister, zweetband. Het verhaal-poppetje (stad/stad-leeftijd.js:413-479) kent daarnaast rimpels in vier stappen, wallen,
grijs haar, inhammen tot kaal, oortje, zes mondstanden en dertien kapsels. De SVG-pop (`dollHead`, karakter.js:171-223) kent
alleen de 8 maker-kapsels: een ander kapsel valt daar weg (er is geen tak voor bijvoorbeeld `zij` of `bob`).

### 1.5 Wat ontbreekt
- Geslacht of lichaamspresentatie, lichaamsbouw (smal, stevig, breed), lengte, leeftijd.
- Gezichtsvorm, neus, oren, wenkbrauwvorm, oogvorm; lippenkleur of make-up.
- Littekens, tatoeages, sproeten, moedervlek, piercings, bril als kenmerk (nu alleen als kledingstuk met bonus).
- Meer kapsels (dreads, vlechten, fade, buzzcut, pony, paardenstaart), twee tinten haar, aparte baardkleur.
- Bijnaam (de spelersnaam is de accountnaam) en een achtergrondverhaal met een kleine startbonus en een klein nadeel.
- Een overzicht aan het eind ("zo zien anderen je"), ongedaan maken, en vastzetten per groep bij Willekeurig.
- Het 3D-voorbeeld bestaat alleen in de Pixelstad; in het klikspel zie je je stadspoppetje nooit.

## 2. Hoe het personage getekend wordt

### 2.1 Overzicht van de tekenaars
| Tekenaar | Waar | Bestand |
|---|---|---|
| SVG-pop `dollSvg(wear,opts)` met `KAR.dollHead` | outfit, kast, winkels, maker, profiel, menu, dossier, bajesontsnapping, achtervolging met auto, politieverhoor | pages/look.js:276-437, karakter.js:171-229 |
| Pixelportret 48×48 `KAR.face(look,mood)` | maker (klein), Pixelstad-gesprekken, HUD, krant | karakter.js:41-159, stad/stad-face.js:14 |
| Portretje 24×24 `K.portrait` | Pixelstad-meldingen, terugval | stad/stad-kit.js:11-12, stad-face.js:17-31 |
| 3D-blokpoppetje `STAD.avatarMake` | Pixelstad (jij), 3D-voorbeeld in de maker, fiets | stad/stad-avatar.js:31-123 |
| 3D-NPC's (instanced) | voetgangers in de stad | stad/stad-gfx.js:22-28, 378 |
| 3D-verhaalpoppetje `bouwCine` | alleen verhaal "De Bezorger" (Luca en cast) | stad/stad-leeftijd.js:224-488 |
| Canvas-renner `flDrawRunner` | vluchten te voet | flee-art.js:65-67 |
| Canvas-figuur `hitPerson` | huurmoord | pages/hits.js:244-289 |
| SVG-mannetje `jgMan` | carjacken | jackgames.js:125-129 |

### 2.2 De SVG-pop (klikspel)
- Doek `viewBox 0 0 200 372` (pages/look.js:431). Schaduw-ellips onder de voeten (:433).
- Lagen in deze volgorde (:434-437): achterkant (capuchon, hoedrand) → haar achter → benen → schoenen → bovenlijf met armen →
  hoofd (nek, oren, gezicht, baard, ogen, wenkbrauwen, haar voor) → gezichtsstukken (bril, grill) → hoofddeksel → nek →
  pols → ring.
- Skelet als vaste lijnen: armen `M64 104 L53 166 L48 218` met lijndikte 14, benen `M88 198 L86 276 L85 346` met dikte 23
  (:279, 303, 321). Handen zijn cirkels met r=7 (:350). Romp is één pad van schouder (y≈92) tot heup (y≈202-206) (:316).
- Hoofd: ellips rx 19, ry 23 rond (100,50) (karakter.js:181), nek 14×24 (:179). Verhouding: kruin y≈21 tot voeten y≈362, dus
  ±7,4 koppen; schouders 72 breed (1,9 hoofdbreedte). Dat oogt lang en dun; de nek is opvallend lang (screenshot 01, 02).
- Detail: vlakke kleuren, één halfdoorzichtige schaduw op de rechterwang (karakter.js:181), een paar donkere lijnen per kledingstuk,
  glinsters als CSS-animatie (`fit-spark`). Geen verloop, geen plooien, geen omtreklijn, geen licht/schaduw op kleding.
- Ogen: wit, iris in je kleur, pupil en lichtpunt, leden en wenkbrauwen per uitstraling (karakter.js:200-210). Dit is het
  meest uitgewerkte deel.
- De huidskleur gaat via een globale `DOLL.body` die tijdelijk wordt overschreven (pages/look.js:427-429).
- Kledingstukken komen langs **drie codepaden** (:295-422): oude stukken met de hand per id (`g('pak')`, `g('bont')` ...),
  stukken met `look.k` (`LK`), en stukken van november 2026 met `look.kind` (`DR`, :299, :347). Een nieuwe stijl of soort
  vergt dus werk op drie plekken.
- `karBust` (karakter.js:227-229) is dezelfde pop ingezoomd, met een cache van 40 stuks (menu en dossier tekenen elke seconde).

### 2.3 Het pixelportret 48×48
- Canvas met `fillRect` per pixel (karakter.js:41-159). Gezicht 18 pixels breed, 22 hoog; schouders en kraag per kledingsoort
  (`col`: shirt, pak, hoodie, uniform, schort, leer, tank, trui, blouse, track, werk; :66-81).
- `pixLook` (karakter.js:163-167) vertaalt je kleding naar dit portret; kettingen herkent hij met een eigen regex op het id.

### 2.4 Het 3D-poppetje in de Pixelstad (stad/stad-avatar.js)
- Opbouw uit losse `BoxGeometry`-blokken met `MeshLambertMaterial`, elk blok een eigen mesh met schaduw (:8-12). Gedeelde
  geometrie en materialen per maat en kleur, maar wel ±60-100 losse meshes per poppetje.
- Skelet (alle maten in meter, vóór de schaal): benen 0,26×0,84×0,30 met heup op y=0,84 (:35-37), romp 0,62×0,72×0,36 (:40),
  armen 0,20×0,66×0,24 op x=±0,41 (:58-61), hoofd 0,50×0,50×0,48 op y=1,56 (:72-73), haar tot 0,07-0,24 boven de kruin
  (:107-118). Alles wordt met **1,18** geschaald (:33). NPC's gebruiken dezelfde blokmaten en dezelfde 1,18 (stad/stad-gfx.js:26-27, 378).
- Gerekend: kruin 2,06 × 1,18 = **2,43 m**; met kort haar 2,17 × 1,18 = **2,56 m**; kuif 2,71 m; afro 2,88 m; hoed 2,76 m.
  Breedte over de armen 1,02 × 1,18 = **1,20 m**; hoofd 0,59 m breed. Hoofd = 0,5/2,06 = **4,1 koppen**.
- Ter vergelijking (stad/stad-cars.js:9, hoogte = 0,32 + bak + kap): stadsauto 3,5×1,7×1,56 m, sedan 4,5×1,85×**1,54 m**,
  suv 4,6×2×1,94 m, bestelbus 5×2×**2,22 m**. Verdieping 3,4 m (stad/stad-map.js:17). Het poppetje is dus 1,6× zo hoog als
  een sedan, hoger dan een bestelbus en 75% van een verdieping. Een echt mens (1,80 m, 0,45-0,50 m breed) is 1,2× een sedan.
- Gezicht: ogen met wit, iris en pupil, wenkbrauwen per stemming, mond in vier standen, baard (:76-97). Haar per kapsel uit
  blokken (:104-118). Animatie: lopen, rennen, ademen, rondkijken, knipperen, tien emotes en veertien bezigheden (:135-211).
- Het verhaal heeft al een **veel rijker** poppetje (stad/stad-leeftijd.js:224-488): alle blokjes van één lichaamsdeel in één
  buffer met vertexkleuren (`Vox`, :224-233), geschilderde schaduw en licht op het gezicht, oogkassen, wimperlijn, neusvleugels,
  rimpels, zes mondvormen om mee te praten, kragen, ritsen, plooien. Het gebruikt hetzelfde skelet. Voor de speler wordt het
  niet gebruikt.

### 2.5 Hoe een outfit in 2D en 3D getekend wordt
- **Contract**: `outfitLook(wear)` geeft per plek `{kind,c,c2,id}` voor hoofd, bovenlijf, benen en schoenen (pages/look.js:222-229).
  Soorten: hoofd `skimask cap beanie hood hat none`, bovenlijf `tee hoodie jacket suit tracksuit thief`, benen `jeans track suit thief`,
  schoenen `sneaker boot dress` (:146-149). Kleuren staan in een tekstblok (:152-176).
- **2D**: per soort een vaste vorm plus eigen kleuren (`dollTop` :281-288, `dollLegs` :290-294); oude stukken met de hand per id.
  Sieraden per id (ketting :352-364, horloges :397-407, ringen :409-414).
- **3D**: per soort een paar extra blokken (pak: overhemd, das, revers; hoodie: capuchon, buidelzak; trainingspak: strepen)
  (stad-avatar.js:41-47). Sieraden via regex op het id (:49-54). Ringen worden niet getekend, broeksoorten alleen verschillend
  bij `track`, `thief`-bovenkleding is alleen een kleur plus handschoenen (:27).

## 3. Kleding nu

### 3.1 Aantallen (gemeten in de browser)
- 165 stukken in `OUTFITS`: **154 draagbaar** (waarvan 20 startstukken) en 11 gelukspullen (5 dobbelstenen, 6 geldklemmen).
- Per plek: hoofd 28, kleding (bovenlijf) 36, broek 13, schoenen 29, ketting 16, pols 18, ring 14.
- Per stijl: Grijze muis 24, Atleet 23, Patser 29, Zakenman 31, Tactisch 9, Nachtvlinder 9, Dievenpak 9, Start 20.
- Per straat: laag 60, midden 43, hoog 31, start 20 (niet te koop). Prijzen €90 tot €2.500.000, mediaan €9.000.
- Bronnen: `OUTFITS` (pages/look.js:20-144), `FIT_NEW` met eigen merken Zwaluw, Kwiek, Asfalt, Kade 13, Noorderzon,
  Grachtwerk, Casa Bruno, Maison Lupo, Nachtwacht (:177-218), `START_ITEMS` (data.js:592-612).

### 3.2 Plekken (slots)
`FIT_SLOTS` (pages/look.js:8): hoofd, kleding, broek, schoenen, nek (ketting), pols, ring, plus geluk en zaken (geldklem) die je
"gebruikt" in plaats van draagt (:9-10). Er is geen aparte jas-laag (jas en overhemd zitten op dezelfde plek), geen gezicht
(bril en grill zitten op hoofd, dus een bril en een pet tegelijk kan niet), geen handen (handschoenen zitten op pols), geen tas.

### 3.3 Stijlen en setbonussen (pages/look.js:12-19)
| Stijl | 3 stukken | 5 stukken |
|---|---|---|
| Grijze muis | +2 kans, −6% hitte, −4% herkend | +4 kans, −12% hitte, −8% herkend |
| Atleet | +8% vluchten, +4% energie | +15% vluchten, +8% energie |
| Patser | +4% buit, +4% inkomen, **+4% hitte** | +6% buit, +8% inkomen, **+6% hitte** |
| Zakenman | +5% inkomen, −8% borg | +8% inkomen, −15% borg, +3% XP |
| Tactisch | +2 kans, +8% ontsnappen | +3 kans, +15% ontsnappen, +6% vluchten |
| Nachtvlinder | −5% wachttijd, +3% XP | −10% wachttijd, +5% XP, **+3% hitte** |
| Dievenpak | −8% herkend, −3% hitte | −15% herkend, −5% hitte, +4% ontsnappen |

Telt per stijl over 7 plekken (`FIT_STYLE_SLOTS`, :11). Startstukken hebben een eigen stijl zonder setbonus (:468).

### 3.4 Effecten en waar ze werken
| Sleutel | Betekenis | Gebruikt in |
|---|---|---|
| `kans` | procentpunten slaagkans | state.js:239 (`chanceRaw`), crimegames.js:33 |
| `buit` | fractie meer buit | state.js:206 (`lootMult`) |
| `inc` | fractie meer inkomen van zaken | state.js:350 |
| `xp` | fractie meer XP | state.js:369 |
| `bail` | fractie lagere borg | state.js:249 |
| `cd` | fractie kortere wachttijd | state.js:341 |
| `flee` | makkelijker vluchten | flee.js:40, carchase.js:23 |
| `en` | sneller energie terug | main.js:15 |
| `car` | meer geld voor auto's | pages/autos.js:67 |
| `esc` | kans om uit de bajes te ontsnappen | state.js:331 |
| `heat` | minder hitte (negatief = meer) | state.js:182, pages/werk.js:91, `wantMod` pages/look.js:266 |
| `herken` | minder herkend (plafond 0,6) | state.js:178-182, arrest.js:30-32, pages/carjack.js:94 |

Grootte per stuk: kans 1-3 punten, buit 2-8%, inkomen 2-15%, XP 2-5%, borg −10% tot +12%, wachttijd 2-6%, vluchten 2-12%,
energie 1-5%, autowaarde 1-4%, ontsnappen 1-10%, hitte −8% tot +8%, herkend tot 18%.
**Beste stuk per plek opgeteld** (zonder set, gemeten): inkomen +64%, buit +40%, kans +10 punten, borg −43%, vluchten +36%,
ontsnappen +34%, hitte −30%, XP +29%, energie +24%, wachttijd −18%, autowaarde +12%, herkend −52%.
Alleen `herken` heeft een plafond (`FIT_CAP`, :248); de rest telt gewoon op in `fitTotals` (:261-262).

### 3.5 Nadelen (nerfs)
- Ja, maar smal: 30 van de 154 stukken. 28 keer "meer hitte" (alle Patser-stukken plus clubjas, onyx, nachtkijkerpet) en
  2 keer "hogere borg" (bivakmuts −10%, pruik −5%; pages/look.js:25, 29). Geen stuk maakt je trager, vermoeider, minder
  geloofwaardig of slechter in een bepaald soort klus.
- In beeld: groene en rode chips met een teken (`fitFxTxt`, :268-272); de winkel toont wat er verandert als je iets aantrekt (`fitDiff`, :477-480).

### 3.6 Winkels, prijzen en rang
- Drie straten op rang (pages/look.js:462-465): Albert Cuypmarkt (Rookie tot Dief), Kalverstraat (Boef tot Huurmoordenaar),
  P.C. Hooftstraat (Capo tot Peetvader). De rang van een stuk wordt eerst omgezet van de oude naar de nieuwe schaal (`rkRemap`, :466).
- Boven je rang kopen kan met toeslag: +40% en +25% per gemiste rangstap (`fitPrice`, :471). Kopen trekt het stuk meteen aan (:558-559).
- Omkleden is gratis; verkopen kan niet. Kledingkast met plekken rond de pop (`fitWardrobe`, :489-508).
- Gelukspullen: dobbelsteen 15 minuten +4% tot +25% op de winst in vier gokkasten (visdief, zoetebuit, draak, kluiskraker),
  maximaal de prijs extra, 8 uur rust (:230-241); geldklem 2 uur +10% tot ×2 inkomen, 8 uur rust (:232).

### 3.7 Startoutfits (data.js:582-612)
Vijf sets van vier stukken (hoofd, kleding, broek, schoenen), samen ongeveer een kwart van een goedkope winkelset:
Zakenman +4% inkomen −3% borg, Straatvechter +3% energie +4% ontsnappen, Schim +1 kans −4% herkend, Coureur +4% vluchten
+3% autowaarde, Charmeur +2% XP −3% wachttijd. Gratis, één keer, nooit te koop (pages/look.js:467-470). Geen nadelen.

## 4. Waar het personage verschijnt

| Plek | Wat je ziet | Eigen karakter? | Eigen outfit? | Bewijs |
|---|---|---|---|---|
| Menu, zijbalk, dossier | borstbeeld | ja | ja | ui.js:75, 152, 289 |
| Profiel (eigen) | borstbeeld | ja | ja | pages/profiel.js:12 |
| Profiel van een ander | hele pop | ja (huid, haar, ogen, kapsel, mond, baard) | ja | pages/profiel.js:90, server.js:271-277 |
| Outfit, winkels, kast | hele pop, passen bij hover | ja | ja | pages/look.js:475, 497, 531, 535, 551 |
| Miniaturen van kledingstukken | stukje pop | nee, kale etalagepop | alleen dat stuk | pages/look.js:448 (`fitThumb` zonder `char`) |
| Maker | pop en pixelportret; 3D in de stad | ja | ja | karakter.js:306-309 |
| Ontsnappen uit de bajes | pop in cel, gang, muur | ja | ja | jailbreak.js:48, 71, 137, 231, 264 |
| Achtervolging met auto (tussenfilmpje) | pop naast de auto | ja | ja | carchase.js:67, 80 |
| Politieverhoor (bureau) | pop aan tafel | ja | ja | pages/politie.js:181 |
| Vluchten te voet | renner van achteren | **nee**: huid vast `#c99b7a`, haar vast | ja (hoofd, bovenlijf, benen, schoenen) | flee-art.js:67, flee.js:191, 213 |
| Carjacken (jackgames) | zijaanzicht-mannetje | **nee**: huid `#c69a7a`, vaste donkere jas en capuchon | nee | jackgames.js:126-129, 144, 152, 173, 179 |
| Huurmoord | figuur van opzij | **nee**: willekeurige huid en haar per spel, jas `#262d38` | nee | pages/hits.js:251-255, 263, 512 |
| Verhoor na arrestatie | vragen en meters | **geen personage** | nee | arrest.js (geen tekening, alleen `ar-*`-tegels) |
| Misdaadpuzzels, kluiskraker, autokraak | puzzels | geen personage (niet nodig) | n.v.t. | crimegames.js, crimegames2.js, carheist.js |
| Pixelstad, jij | 3D-poppetje | ja | ja | stad/stad-avatar.js:126-127 |
| Pixelstad HUD, telefoon, krant | pixelportret | ja | deels (kraag, pet) | stad/stad-ui.js:63, stad-phone.js:40, stad-nieuws.js:76 |
| Pixelstad fiets | 3D-poppetje op de fiets | ja | ja | stad/stad-fiets.js:180, 291 |
| Pixelstad knokken (`G.mini.vecht`) | alleen balken | **geen personage** | nee | stad/stad-mini.js:95-97 |
| Verhaal | Luca (vast gezicht) | bewust nee | eigen garderobe | stad/stad-leeftijd.js:1-13 |

**Nog niet het eigen karakter**: vluchten te voet, carjacken, huurmoord, verhoor na arrestatie, knokken in de stad, en de
miniaturen in de winkel (kale pop). Brief punt 7 vraagt dit voor elke minigame waarin je jezelf ziet.

## 5. Fouten en zwakke punten

### 5.1 Fouten
1. **"Later" werkt niet zoals bedoeld.** In karakter.js:355 staat de regel `const nw=karNew();if(!nw&&((S.charAsk||0)>=KAR_ASK||window.__karLater))return;`
   achter `// ... geen karaktermaker` op dezelfde regel, dus als commentaar. Gevolg: een bestaand account zonder karakter krijgt
   de maker bij elke paginalading, ook na drie keer "Later".
2. **Kettingen en sjaals in 3D.** stad-avatar.js:51 zoekt `/ketting|zilver|goud|chain|schakel/` in het **id**; ids als
   `cuban`, `diamant`, `iced`, `medaillon`, `platkruis`, `dogtag`, `neon`, `tackoord` vallen erbuiten en zijn in de stad onzichtbaar.
   Regel 54 tekent een sjaal in de kleur van je **hoofddeksel** (`hd.c`) en alleen voor het id `sjaal`; `bandana` en `nekwarmer`
   (soort `scarf`) ontbreken. pixLook gebruikt weer een andere regex (karakter.js:166).
3. **Kapsels die niet in elke tekenaar bestaan.** `dollHead` kent geen `zij, bob, staart, kalend, hanenkam, vlecht`
   (karakter.js:215-222): met zo'n kapsel (verhaal, of later in de maker) is de 2D-pop kaal.
4. **Wit hemd**: in het portret een tanktop (`sttank`→`tank`, karakter.js:165), op de pop en in 3D een T-shirt (data.js:597, kind `tee`).
5. **Opmerkingen kloppen niet met de code**: "Zes plekken" (pages/look.js:2) terwijl het er zeven plus twee gelukspullen zijn;
   dobbelsteen "10 minuten ... 5 uur rust ... Kluiskraker en Visdief" (:4-5, :131) terwijl het 15 minuten en 8 uur is (:230) en in
   vier gokkasten werkt.
6. **Huidskleur in de stad via `localStorage`** als tweede bron (stad/stad-game.js:20, karakter.js:343, 367, state.js:154). Kan
   uit de pas lopen met `S.char` op een ander apparaat totdat het karakter opnieuw is toegepast.
7. **Huurmoord**: je eigen figuur krijgt elk spel een willekeurige huidskleur en haarkleur (pages/hits.js:251-252).

### 5.2 Zwakke punten
- **Balans kleding**: geen plafond behalve herkenning. +64% inkomen en +10 punten slaagkans alleen uit kleding is te veel naast
  rang, familie, uitrusting en training (die allemaal in dezelfde formules zitten, state.js:206, 239, 350). Nadelen zijn bijna
  alleen hitte, dus de keuze is "Patser of niet". Er is geen reden om een stuk ooit uit te trekken behalve een beter stuk.
- **Veel gelijke stukken**: vaak drie stukken met bijna dezelfde bonus op verschillende prijzen (bijvoorbeeld de inkomen-stukken
  van Zakenman). Weinig karakter per stuk.
- **Eén plek voor alles boven de broek**: geen hemd onder een jas, geen bril met een pet.
- **Zes vertalers van kleding naar uiterlijk**: `outfitLook` (pages/look.js:223), `flLookOwn`/`runnerLook` met eigen
  kleurtabellen (flee.js:183-218), `pixLook` (karakter.js:163), `spec` (stad-avatar.js:18-30), `playerLook` in stad-game.js:18 en
  in stad-phone.js:40. Elk met eigen uitzonderingen.
- **Drie codepaden in de SVG-pop** (zie 2.2) en een globale variabele voor de huidskleur.
- **Verhoudingen**: 2D 7,4 koppen met lange nek, 3D 4,1 koppen en 2,4-2,9 m. Pop en stadspoppetje lijken niet op elkaar.
- **Weinig detail in 2D-kleding**: vlak, zonder plooien, licht of materiaal; leer, fluweel en goud zien er hetzelfde uit op de
  kleur na. Het 3D-verhaalpoppetje laat zien dat het team meer detail kan.
- **3D-prestaties**: elk blok een eigen mesh; het verhaalpoppetje voegt ze samen. `ensure()` maakt elke 2 seconden een
  JSON-sleutel van je hele uiterlijk (stad-avatar.js:126, 214).
- **Geen vrouwelijke of andere lichaamsvorm** voor de speler, terwijl NPC's en de cast die wel hebben (`v`, `w`, `h`).
- **Startoutfit** is de enige "achtergrond"-keuze en heeft geen nadeel.

## 6. Voorstel

### 6.1 Eén personage-model, overal hergebruikt
Eén bestand `public/js/persoon.js` (geladen door klikspel, stad en verhaal) met:
- `persoonSpec(char, wear)` → een vast, gecontroleerd object: lichaam (bouw, lengte, presentatie, leeftijd), gezicht (vorm,
  neus, ogen, wenkbrauwen, mond, oren), haar, gezichtshaar, kenmerken, en per kledinglaag `{soort, kleur1, kleur2, patroon,
  materiaal}`. Alle lezers hierboven gaan weg en lezen alleen deze spec.
- Elk kledingstuk beschrijft zijn uiterlijk **één keer** (soort, kleuren, materiaal, details zoals strepen, revers, capuchon), niet
  per tekenaar of per id.
- Tekenaars die de spec lezen:
  - `persoonSvg(spec, {view, pose, lod})`: views voor, driekwart, zij en achter; poses staan, lopen, rennen, zitten, handen omhoog;
    lod `hoog` (borstbeeld, maker), `midden` (hele pop), `laag` (≤ 64 px in minigames).
  - `persoonPix(spec, mood, size)`: het huidige 48×48-portret, plus 24×24 uit dezelfde code (vervangt `K.portrait`).
  - `persoon3d(spec, {lod})`: de bouwer van het verhaalpoppetje (`Vox`, `hoofd`, `romp`, `arm`, `been`) als basis, met
    samengevoegde geometrie, drie lod-niveaus (dichtbij vol detail, midden zoals nu, ver instanced zoals de NPC's).
  - `persoonCanvas(ctx, spec, {view, pose, t})`: voor canvas-minigames (vluchten, huurmoord), dezelfde vormen als de SVG.
- Verhaal: Luca blijft een vaste spec uit stad-leeftijd.js; die gaat door dezelfde tekenaars. Niets aan het verhaal zelf verandert.

### 6.2 Tekenstijl "cartoon met een realistischere toets"
- **Verhoudingen** (2D en 3D gelijk): 6,5 koppen hoog. Volwassene gemiddeld 1,80 m: hoofd 0,28 m hoog en 0,22 m breed,
  schouders 0,48 m, heup op 0,95 m, armen tot halverwege de dij. Bouw smal/gemiddeld/stevig/breed verandert schouders, taille en
  armdikte met ±12%; lengte 1,65-1,95 m alleen in 3D zichtbaar en in 2D ±4%.
- **3D in de stad**: schaal zo dat het poppetje 1,80 m wordt in plaats van 2,43-2,56 m (ongeveer ×0,72 ten opzichte van nu),
  armen tegen het lichaam (buitenkant ±0,28 m in plaats van ±0,60 m). Dan is een sedan 1,54 m en de speler 1,80 m, een bus 2,22 m:
  personages zijn kleiner dan auto's in alle richtingen behalve iets boven het dak van een lage auto, zoals in het echt.
  Gevolgen om mee te nemen (andere teams): camera-afstand en ooghoogte in first person, deuren en interieurs (stad-binnen.js),
  botsstraal, fiets, dozen dragen (stad-draag.js:12 rekent met 1/1,18), cutscène-camera's, NPC-schaal (stad-gfx.js:378).
  Eén constante `PERSOON_SCHAAL` op één plek.
- **Licht en schaduw in 2D**: elk vlak een zacht verloop van linksboven (licht) naar rechtsonder (schaduw), één schaduwlaag op
  multiply (15-25%) onder kraag, oksels, tussen de benen en onder de kin, een smal randlicht aan één kant, omtrek 1-1,5 px in een
  donkere tint van de eigen kleur (geen zwart). Plooien: per soort twee of drie vaste paden (elleboog, knie, taille). Materiaal
  als kleine set: katoen (mat), denim (fijn patroon), leer (scherp lichtvlak), fluweel (zacht glanzend), satijn, wol (korrel),
  goud/zilver (metaalverloop). Geen foto-realisme: vlakke vormen blijven herkenbaar, net als de huidige pop.
- **Gezicht**: oogkassen en oogleden, iris met donkere rand, wimperlijn, neus met licht op de rug en schaduw aan één kant,
  lippen in twee tinten, oren met binnenkant, kaaklijn. Het verhaalpoppetje (stad-leeftijd.js:413-479) is het voorbeeld.
- **3D-afwerking**: vertexkleuren met geschilderd licht (zoals `Vox`), randlicht, en contactschaduw onder de voeten. Geen
  ronde vormen nodig; blokjes blijven de stijl van de stad.

### 6.3 Nieuwe karaktermaker
Eén venster, links een groot live voorbeeld met wissel "2D / 3D" (3D laadt three.js pas als je erop klikt, ook in het klikspel;
zonder WebGL alleen 2D), draaibaar, met knoppen "voor / opzij / achter" en "in je kleding / zonder jas". Rechts stappen met
een voortgangsbalk; elke stap heeft "Willekeurig" met een slotje per groep.

1. **Lichaam**: presentatie (man, vrouw, neutraal: bepaalt alleen de standaard bouw en welke kapsels vooraan staan, alles blijft
   kiesbaar), bouw (4), lengte (5 standen), leeftijd (jong, dertiger, veertiger, vijftiger: rimpels en grijs zoals in het verhaal),
   huidskleur (12 tinten met warme en koele ondertoon).
2. **Gezicht**: vorm (rond, ovaal, hoekig, smal, breed), kaak (3), neus (5), ogen (vorm 4, kleur 8), wenkbrauwen (5),
   mond (5) en lipkleur, oren (3).
3. **Haar**: 24 kapsels (de 14 van het portret plus fade, buzzcut, dreads, cornrows, paardenstaart, pony, lang los, krullen
   kort, man bun, kuif opzij), haarkleur 12 plus "twee tinten", gezichtshaar 9 (plus bakkebaarden, kort, lang) met eigen kleur.
4. **Kenmerken** (zonder bonus): littekens (wenkbrauw, wang, lip), tatoeages (nek, hand, onderarm, klein bij het oog; zichtbaar
   bij korte mouwen of tanktop), sproeten, moedervlek, oorbel, neuspiercing, gouden tand, bril (alleen uiterlijk).
5. **Wie ben je**: bijnaam (straatnaam, filter op scheldwoorden, los van je accountnaam) en een **achtergrond** met één klein
   voordeel én één klein nadeel, plus de bijpassende startoutfit:

| Achtergrond | Voordeel | Nadeel | Startoutfit |
|---|---|---|---|
| Straatkind uit de Bijlmer | +3% vluchten, +2% energie | +3% borg | Atleet-basis |
| Monteur uit Rotterdam-Zuid | +4% autowaarde, +1 kans bij autoklussen | −2% inkomen | werkjas en kisten |
| Rechtenstudent uit Utrecht | −5% borg, +2% XP | −3% vluchten | colbert en instappers |
| Ex-bokser | +5% knokken, +3% ontsnappen | −2% XP | wit hemd en joggingbroek |
| Barman van de nachtclub | −3% wachttijd, +2% inkomen | −3% energie | zijden overhemd |
| Zakkenroller van de Dam | +1 kans bij straatklussen, −3% herkend | −2% buit bij grote klussen | donkere hoodie |

   Kleiner dan nu (startoutfit samen 4-5 punten) en elk met een nadeel. Achtergrond is één keer gratis te wijzigen.
6. **Overzicht**: alles op een rij met je portret, borstbeeld, hele pop en 3D; "Terug naar stap", "Opslaan".

Later aanpassen kan altijd voor uiterlijk (gratis) en voor kapsel en baard in de stad bij de kapper (klein bedrag, gezellig
gebouw); achtergrond en bijnaam alleen tegen betaling of één keer per maand.

### 6.4 Kledingsysteem

**Plekken (10)**: hoofd, gezicht (bril, masker, grill), bovenlijf (shirt, hemd, trui), jas (laag eroverheen, mag leeg), broek,
schoenen, handen, ketting, pols, ring. Gelukspullen blijven apart.

**Zeldzaamheid (5)**, met de kleuren die wapenskins al gebruiken (pages/skins.js:7-13): Gewoon, Ongewoon, Zeldzaam, Episch,
Legendarisch. Gewoon en Ongewoon op de markt, Zeldzaam en Episch in de Kalverstraat en de P.C. Hooftstraat, Legendarisch alleen
als beloning (missie, ranglijst, seizoen) of in een speciale stadswinkel voor High roller. Geen kisten of loten voor kleding
met bonus; alleen kleurvarianten mogen zeldzaam vallen.

**Variaties**: elk stuk 2-4 kleurstellingen met dezelfde bonus, en per stijl een paar patronen (krijtstreep, camouflage,
ruit, slangenleer). Dat maakt 50 basisstukken al tot ±150 looks zonder extra balanswerk.

**Elk stuk heeft een bonus en een nadeel.** Waarde per eenheid: slaagkans 2,0 per punt; buit, inkomen en XP 1,0 per %;
wachttijd en hitte 0,8; vluchten en celstraf 0,6; borg, ontsnappen, autowaarde, energie en knokken 0,5; herkend 0,4.
Netto waarde (bonus min nadeel) per zeldzaamheid: Gewoon ±2, Ongewoon ±4, Zeldzaam ±6, Episch ±8, Legendarisch ±10.
Een stuk mag sterker zijn als het nadeel groter is, maar netto blijft het binnen de band (±1,5). De kolom "Netto" hieronder is
met die gewichten uitgerekend (los script, niet in de repo).

**Voorbeeldtabel (51 stukken)**. Prijs = basisprijs; "−% borg/wachttijd/hitte/herkend" is goed, "+" daarvan is een nadeel.
Knokken = het vechtspel in de stad; celstraf = kortere straf.

| # | Slot | Stuk | Zeldzaamheid | Prijs | Bonus | Nadeel | Stijl | Netto |
|---|---|---|---|---|---|---|---|---|
| 1 | Hoofd | Grijze gebreide muts | Gewoon | € 300 | −6% herkend | −1% inkomen | Grijze muis | 1.4 |
| 2 | Hoofd | Zwarte pet, klep laag | Gewoon | € 450 | −4% hitte | −1% XP | Grijze muis | 2.2 |
| 3 | Hoofd | Snapback met gouden logo | Ongewoon | € 1.800 | +6% buit | +2% hitte, +2% herkend | Patser | 3.6 |
| 4 | Hoofd | Bivakmuts | Zeldzaam | € 6.500 | +2 slaagkans, −15% herkend | +5% borg, +2% hitte | Dievenpak | 5.9 |
| 5 | Hoofd | Motorhelm met donker vizier | Zeldzaam | € 9.000 | +8% vluchten, −10% herkend | −4% energie | Atleet | 6.8 |
| 6 | Hoofd | Borsalino | Episch | € 85.000 | +6% inkomen, +4% XP | −3% vluchten | Zakenman | 8.2 |
| 7 | Gezicht | Leesbril met dun montuur | Gewoon | € 200 | +3% XP | −1% vluchten | Zakenman | 2.4 |
| 8 | Gezicht | Pilotenzonnebril | Ongewoon | € 2.400 | −8% herkend, +2% buit | −0.5 slaagkans | Patser | 4.2 |
| 9 | Gezicht | Mondkapje | Gewoon | € 150 | −6% herkend | −0.5% inkomen | Grijze muis | 1.9 |
| 10 | Gezicht | Gouden grill | Zeldzaam | € 28.000 | +5% buit, +3% inkomen | +6% herkend | Patser | 5.6 |
| 11 | Bovenlijf | Wit hemd | Gewoon | € 120 | +6% energie | +3% borg | Straatvechter | 1.5 |
| 12 | Bovenlijf | Zwarte hoodie zonder logo | Ongewoon | € 900 | +1 slaagkans, −8% herkend | +2% borg | Dievenpak | 4.2 |
| 13 | Bovenlijf | Voetbalshirt met nummer 10 | Ongewoon | € 1.500 | +8% vluchten | −1% inkomen | Atleet | 3.8 |
| 14 | Bovenlijf | Zijden overhemd | Zeldzaam | € 12.000 | −6% wachttijd, +3% XP | −4% energie | Nachtvlinder | 5.8 |
| 15 | Bovenlijf | Coltrui van merinowol | Zeldzaam | € 18.000 | +5% inkomen, −4% borg | −3% vluchten | Zakenman | 5.2 |
| 16 | Bovenlijf | Kevlarvest onder je overhemd | Episch | € 140.000 | +12% ontsnappen, +2 slaagkans, −5% celstraf | −6% vluchten, −4% energie | Tactisch | 8.4 |
| 17 | Jas | Spijkerjack | Gewoon | € 450 | +1 slaagkans | −1% buit | Grijze muis | 1 |
| 18 | Jas | Werkjas met reflectiestrepen | Ongewoon | € 2.200 | +1 slaagkans, +6% autowaarde | −2% vluchten | Grijze muis | 3.8 |
| 19 | Jas | Bomberjack | Ongewoon | € 2.600 | +6% vluchten, −2% wachttijd | −1% inkomen | Atleet | 4.2 |
| 20 | Jas | Lange zwarte jas | Zeldzaam | € 30.000 | +2 slaagkans, −4% hitte | −4% vluchten | Grijze muis | 4.8 |
| 21 | Jas | Trenchcoat | Zeldzaam | € 32.000 | +5% inkomen, −6% borg | −3% vluchten | Zakenman | 6.2 |
| 22 | Jas | Bontjas | Episch | € 150.000 | +9% buit, +7% inkomen | +6% hitte, −4% vluchten | Patser | 8.8 |
| 23 | Jas | Kasjmier overjas | Legendarisch | € 420.000 | +8% inkomen, −6% borg, +2% XP | −5% vluchten | Zakenman | 10 |
| 24 | Jas | Krokodillenleren jas | Legendarisch | € 600.000 | +10% inkomen, +7% buit | +6% hitte, +8% herkend | Patser | 8.8 |
| 25 | Broek | Grijze joggingbroek | Gewoon | € 150 | +5% energie | +2% borg | Atleet | 1.5 |
| 26 | Broek | Cargobroek met zakken | Ongewoon | € 2.600 | +5% buit | −2% vluchten | Tactisch | 3.8 |
| 27 | Broek | Wollen pantalon | Zeldzaam | € 15.000 | −8% borg, +3% inkomen | −3% vluchten | Zakenman | 5.2 |
| 28 | Broek | Leren broek | Zeldzaam | € 24.000 | −6% wachttijd, +3% XP | −4% energie | Nachtvlinder | 5.8 |
| 29 | Schoenen | Witte sneakers | Gewoon | € 180 | +5% vluchten | +3% herkend | Atleet | 1.8 |
| 30 | Schoenen | Badslippers met witte sokken | Gewoon | € 90 | +8% energie | −4% vluchten | Atleet | 1.6 |
| 31 | Schoenen | Hardloopschoenen | Ongewoon | € 1.800 | +10% vluchten | +4% borg | Atleet | 4 |
| 32 | Schoenen | Zwarte gympen met zachte zool | Ongewoon | € 4.500 | +1 slaagkans, +4% vluchten | −1% XP | Dievenpak | 3.4 |
| 33 | Schoenen | Legerkisten | Ongewoon | € 2.400 | +8% ontsnappen, +5% knokken | −2% vluchten | Tactisch | 5.3 |
| 34 | Schoenen | Italiaanse instappers | Zeldzaam | € 20.000 | +5% inkomen, −6% borg | −5% vluchten | Zakenman | 5 |
| 35 | Schoenen | Hoge hakken met rode zool | Episch | € 75.000 | +6% inkomen, −6% wachttijd | −5% vluchten | Nachtvlinder | 7.8 |
| 36 | Schoenen | Laarzen van slangenleer | Episch | € 95.000 | +8% buit, +3% XP | +2% hitte, −2% vluchten | Patser | 8.2 |
| 37 | Handen | Dunne leren handschoenen | Ongewoon | € 2.400 | −8% herkend, +1 slaagkans | −2% autowaarde | Dievenpak | 4.2 |
| 38 | Handen | Bokswraps | Ongewoon | € 900 | +10% knokken | −1.5% inkomen | Straatvechter | 3.5 |
| 39 | Nek | Klein kruisje van je oma | Gewoon | € 300 | +4% ontsnappen, −2% celstraf | −1% buit | Grijze muis | 2.2 |
| 40 | Nek | Zilveren schakelketting | Gewoon | € 1.200 | +3% buit | +1% hitte | Patser | 2.2 |
| 41 | Nek | Paracord-koord | Ongewoon | € 900 | +9% ontsnappen | −0.5% inkomen | Tactisch | 4 |
| 42 | Nek | Kasjmier sjaal | Zeldzaam | € 16.000 | +5% inkomen, +2% XP | −2% vluchten | Zakenman | 5.8 |
| 43 | Nek | Cubaanse schakelketting | Zeldzaam | € 70.000 | +5% inkomen, +5% buit | +3% hitte, +4% herkend | Patser | 6 |
| 44 | Pols | Digitaal horloge met stopwatch | Gewoon | € 90 | −3% wachttijd | −0.5% inkomen | Atleet | 1.9 |
| 45 | Pols | Stalen duikhorloge | Ongewoon | € 2.200 | −4% wachttijd, +1 slaagkans | +1% hitte | Grijze muis | 4.4 |
| 46 | Pols | Gouden presidentshorloge | Episch | € 240.000 | +8% inkomen, +4% XP | +3% hitte, +4% herkend | Zakenman | 8 |
| 47 | Pols | Iced-out horloge | Legendarisch | € 1.200.000 | +9% buit, +8% inkomen | +5% hitte, +10% herkend | Patser | 9 |
| 48 | Ring | Gladde trouwring | Gewoon | € 400 | −4% hitte | −1% buit | Grijze muis | 2.2 |
| 49 | Ring | Titanium ring | Zeldzaam | € 4.800 | +10% ontsnappen, −3% herkend | −0.5% buit | Tactisch | 5.7 |
| 50 | Ring | Familiering | Episch | € 45.000 | +5% XP, −8% borg | +5% herkend | Zakenman | 7 |
| 51 | Ring | Onyx clubring | Zeldzaam | € 21.000 | +3% XP, −4% wachttijd | −3% energie | Nachtvlinder | 4.7 |

Halve waarden (0,5% of 0,5 punt) zijn bedoeld als "net merkbaar"; in het spel worden ze afgerond of als 1% getoond met een
lager gewicht. Prijzen van de duurste stukken liggen in lijn met nu (pages/look.js: kroko €500.000, icedw €1.200.000).

**Situaties (in de stad en per soort klus)**: een paar stukken krijgen een voorwaarde, zodat de keuze afhangt van wat je gaat
doen. Voorbeelden: regenjas +energie bij regen; zonnebril −1 slaagkans 's nachts; reflectiejas +slaagkans bij inbraak en
diefstal maar +herkend bij overvallen; hakken −vluchten maar +inkomen bij clubbezoek. Dit vraagt een categorie per misdaad
(straat, inbraak, auto, overval, fraude); die bestaat nu niet in `CRIMES` (data.js:34 e.v.). De stad heeft al weer en een klok.

**Sets**: 8 stijlen (de 7 van nu plus Straatvechter). Setbonus bij 3 en 5 stukken, maar kleiner dan nu en altijd met een
themanadeel: Patser 5 = +6% buit, +6% inkomen, +6% hitte; Zakenman 5 = +6% inkomen, −10% borg, −6% vluchten; Atleet 5 =
+12% vluchten, +6% energie, −4% inkomen; enzovoort.

### 6.5 Waarom dit de balans niet breekt
1. **Plafond per effect voor de hele outfit, inclusief set**: slaagkans +6 punten, buit +15%, inkomen +15%, XP +10%, wachttijd
   −12%, vluchten +25%, ontsnappen +25%, borg −25%, hitte −20%, herkend −60% (zoals nu), energie +15%, autowaarde +10%.
   Nu haal je +64% inkomen; daarna maximaal +15%. Het plafond staat in beeld ("max") zoals nu bij herkenning (pages/look.js:272).
2. **Afnemende meeropbrengst tot het plafond**: `totaal = plafond × (1 − e^(−ruw/plafond))`. Het tweede stuk met dezelfde
   bonus levert minder op dan het eerste, dus spreiden loont meer dan stapelen.
3. **Netto-waarde per zeldzaamheid** (tabel): een stuk kan alleen sterker zijn als het ook een echt nadeel heeft. Een volle
   outfit van tien Episch-stukken is netto ±80 punten, verdeeld over meerdere effecten; met de plafonds en de nadelen blijft de
   winst in één richting begrensd.
4. **Nadelen die ertoe doen**: vluchten, energie, hitte en borg zitten in de achtervolging, de energie-aanvulling en de bajes; wie
   in een Patser-outfit misdaden doet, wordt vaker gepakt en vlucht slechter. Zo kiest de speler per situatie, niet één keer.
5. **Prijs volgt de rang** (zoals `fitPrice` nu, pages/look.js:471): Gewoon is binnen een uur te betalen in de eerste rangen,
   Episch kost ongeveer een dag inkomen van een Capo. Legendarisch is niet te koop met geld alleen.
6. **Kleur en variant zijn gratis te wisselen**, bonus niet: geen druk om dezelfde stukken in tien kleuren te kopen.
7. **Lidmaatschap** (brief punt 9): VIP en High roller krijgen meer kleurvarianten, een eigen winkel in de stad en een extra
   outfitslot om snel te wisselen, maar geen hogere plafonds. Zo blijft gratis spelen eerlijk.
8. **Bestaande spelers**: database mag gereset worden (brief punt 4). Zo niet: oude ids omzetten naar het nieuwe stuk met dezelfde
   rol, en het verschil in prijs terugstorten.

### 6.6 Eigen personage in elke minigame (brief punt 7)
| Minigame | Nu | Voorstel |
|---|---|---|
| Vluchten te voet | eigen kleding, vaste huid | `persoonCanvas` view achter, pose rennen/springen/bukken, lod laag |
| Carjacken | vast mannetje | `persoonSvg` view zij, lod laag; capuchon alleen als je die draagt |
| Huurmoord | willekeurig | `persoonCanvas` view zij, met je outfit; doelwit en burgers blijven anoniem |
| Verhoor na arrestatie | niemand | borstbeeld tegenover de agent, stemming volgt de meters (bang, koel, boos) |
| Knokken in de stad | balken | jij en de tegenstander als 2D-borstbeeld of klein 3D-poppetje, pose per actie |
| Bajes, achtervolging met auto, politieverhoor | eigen pop | blijft, maar via de nieuwe tekenaar |
| Winkelminiaturen | kale pop | jouw pop met alleen dat stuk erbij (gecachet) |

Regel voor iedereen die een minigame bouwt: nooit een eigen poppetje tekenen voor de speler; altijd `persoon*` met
`persoonSpec(karGet(), S.fit.wear)`. Lod `laag` is goedkoop genoeg voor 60 beelden per seconde op een telefoon (vormen
voorgerenderd naar een offscreen-canvas per pose).

### 6.7 Volgorde
1. `persoon.js` met spec en de SVG-tekenaar (vervangt dollSvg en dollHead, zelfde aanroepen als nu).
2. Nieuwe kledingdata (één lijst, één look per stuk) en effecten met plafond en afnemende meeropbrengst.
3. 3D-bouwer op basis van stad-leeftijd.js, schaal naar 1,80 m, samen met het stadsteam.
4. Maker in zes stappen.
5. Minigames omzetten (tabel 6.6).
6. Fouten uit 5.1 verdwijnen vanzelf met de nieuwe code; tot die tijd is 5.1.1 een fix van één regel.
