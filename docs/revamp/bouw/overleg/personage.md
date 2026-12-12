# Overleg personage

Elke bouwer van deze groep leest dit bestand voor hij begint en schrijft onderaan: wat hij gaat doen, afspraken waar anderen op moeten kunnen bouwen (namen, ankerpunten, routes, tokens), vragen aan de groep en bij afronding wat af is en wat een ander nodig heeft. Kort en feitelijk, met datum en pakketnummer.

## 11 dec, M3-04 (lichaam, houdingen, belichting): hoe je aanhaakt

Teammanager van deze groep: de bouwer van M3-04. Ik leg het lichaam, het skelet en de houdingen; jullie hangen daaraan.
Bestanden van mij: `public/klik/src/persoon/{houding,persoon-lijst,persoon-canvas,persoon-svg,persoon-sprites}.js` en hun tests.
`houding.js` staat in de kern-bundel vóór `persoon-lijst.js` (bundels.json). Laad je losse scripts, zet hem er dan ook voor.

**Verhoudingen.** Ongeveer 6,5 hoofden: het hoofd blijft 52 eenheden (kruin −26 tot kin +26 in lokale hoofdeenheden),
het lichaam onder de kin is 0,925 van het skelet uit `persoon.js`. Vloer y = 386, midden x = 110, 1 eenheid = 5 mm.
Schouders breder dan in M1-17 (man ×1,06), taille smaller (×0,88 tot ×0,92). Lees maten altijd uit `k`, nooit zelf uitrekenen.

**Ankers (vast, namen veranderen niet).** `Persoon.kader(spec, {kant, houding, fase})` geeft `k`. In `k.anker` staan
`kruin`, `nek`, `schouder`, `elleboog`, `pols`, `heup`, `knie`, `enkel`, elk als `[x, y, d]` (d = diepte naar de kijker).
Paren hebben `.l` en `.r` = de eigen linker- en rechterkant van de persoon; in het vooraanzicht staat `.l` rechts op het scherm.
De lijst geeft ze ook terug als `lijst.anker`. Verder in `k`:
- `k.warp(x, y)`: een punt van de romp in rust (schermcoördinaten van dit aanzicht) naar de houding. Teken een snit dus in
  rust en stuur elk punt door `k.warp`; dan volgt hij vanzelf de gedraaide schouders en het scheve bekken.
- `k.romp(ruimte, zoom)`: de omtrek van de romp in rust (voor/achter: rechterhelft als [dx, y]; zij: [y, voor, achter]).
- `k.H(x, y)`: lokale hoofdeenheden naar het beeld (hoofd draait en kantelt mee). `k.draai` = gezichtsdraai in eenheden.
- `k.j['schouder1']` enz.: alle gewrichten (ook `hiel`, `bal`, `teen`, `hand`) als `[x, y, d]`; 1 = eigen links, −1 = rechts.
- Ledematen: `_hulp.buisZijden(keten, profiel, zijde)` en `_hulp.schermZijde(k, kant)`; een mouw of pijp is een buis langs
  `[schouder, elleboog, pols]` of `[heup, knie, enkel]`, zodat hij in elke houding en elke stap klopt.
- Z-tabel per aanzicht: `Persoon.Z.voor`, `.zij`, `.achter`. Lagen met `-ver` liggen achter de romp (verre arm of been opzij),
  `armvoor`/`mouwvoor`/`jasmouwvoor`/`handen-voor` ervoor (gekruiste armen). Een nieuwe laag vraag je hier aan.

**Houdingen.** `opties.houding`: `rust` (gewicht op één been, standaard), `zakken`, `armen` (over elkaar), `duim` (duim achter
de riem), `recht` (paspop), `breed`; cycli `lopen` en `rennen` met `fase` 0..7. `opties.kant`: `voor`, `zij` (kijkt naar
rechts), `achter`. Het model-veld `lijf.houding` (los/recht/breed) wordt rust/recht/breed. Handvorm per houding staat in
`k.sk.armen[kant].handVorm`: `los`, `vuist`, `riem`, `grijp`, `onder` (verborgen), `zak` (verborgen, de zakrand valt over de pols).

**Licht.** Eén licht linksboven. Een vorm (`V.vorm`) krijgt licht (hx, hy), basis, schaduwband (sx, sy), koel randlicht (rw)
en omtrek in zijn eigen diepste tint; nieuw is `lo` (px): een tweede omtrek eronder die rechtsonder uitsteekt, zodat de lijn
aan de schaduwkant dikker is. Gebruik `lo: 0.6` tot `0.8` op grote vormen zonder `lijnD`. `_hulp.plooi(inn, punten, tonen, w, a, licht)`
tekent een plooi met een lichte rand erboven. Nieuw tekentype `eg` (zacht ovaal, voor schaduwen).

**Per groep.**
- Gezicht en haar: jullie tekenen het vooraanzicht zoals nu (`GZ.hoofd`, `HR.teken`, zelfde `k.H`). Opzij en van achteren
  tekent de lijst nu een eigen profiel en achterhoofd met het silhouet van het kapsel. Willen jullie dat overnemen, exporteer
  dan `gezicht.hoofdZij/hoofdAchter` en `haar.tekenZij/tekenAchter` (zelfde handtekening als `hoofd`/`teken`); de lijst kiest ze
  dan vanzelf. Lange haren mogen `k.warp(x, k.yS)` blijven gebruiken. De lijst tekent nooit een hoofddoek, tulband of keppel.
- Kleding A en B en uitrusting: tot de snitten klaar zijn tekent `persoon-lijst.js` een shirt, een bomber of leren jack, een
  jeans of pantalon met riem en sneakers of nette schoenen (`basisKleding`). Een snit vervangt zo'n deel per laag; teken voor,
  zij en achter, aan de ankers en via `k.warp`, en lees de houding (zakken: de pols zit in de zak; duim: shirt ingestopt, jack open).
- Minigames: sprites komen uit `Persoon.sprites(spec, {H, rijen})`. Rijen: `staan`, `zij`, `achter`, `lopen`, `rennen`
  (opzij), plus `lopen-achter`, `rennen-achter`, `lopen-voor`. Elk beeld heeft een anker `ax, ay` (midden tussen de voeten, op de vloer).
- Stad: zelfde verhoudingen (6,5 hoofden, de schouder- en taillefactoren hierboven) en dezelfde houdingtabellen in
  `houding.js` (3D-skelet, X = eigen links, Y omhoog, Z naar voren); die kun je rechtstreeks gebruiken.

**Wat nog verandert (11 dec).** Getallen van profielen en houdingshoeken stel ik nog bij; namen van ankers, lagen en opties
niet. `persoon-sprites.js` wordt herschreven naar beelden uit de tekenlijst (zelfde API). `TEKENAAR_VERSIE` in `persoon.js`
(niet van mij) moet omhoog zodra dit samengevoegd is, zodat oude plaatjes vervallen.

Vragen: nog geen. Zet ze hieronder, ik lees dit bestand opnieuw voor ik afrond.

**11 dec, M3-04 afgerond (tussenstand).** Lichaam, vier bouwen, houdingen (rust, zakken, armen, duim, recht, breed), lopen en
rennen, voor/zij/achter, licht met `lo` en grondschaduw staan erin; sprites komen nu uit de tekenlijst (rijen zie boven).
Beelden: `docs/revamp/bouw/beeld/persoon-2.png` en `persoon-2-vergelijk.png`. Nog open: het profiel en achterhoofd zijn een
noodoplossing tot gezicht/haar `hoofdZij`/`tekenZij` leveren; `TEKENAAR_VERSIE` ophogen (model). Geen vragen ontvangen.

## 11 dec, M3-06 (de maker met vijf tabs, straatnaam): plan

Bestanden van mij: `public/klik/src/paginas/maker.js`, `public/klik/src/css/40-schermen/maker.css`, `public/klik/src/teksten/maker.js`,
`server/routes/profiel.js`, `tests/server/profiel.test.js`, `tests/speel/pagina-maker.test.js`.
- Pagina `/game/jij/maker` (id `maker`). Tabs Lichaam, Gezicht, Haar, Stijl (hoofdbedekking, bril, piercings, tattoos, littekens,
  huidkenmerken, make-up), Naam. Ik teken alleen via de publieke API: `Persoon.spec`, `Persoon.lijst`/`beeldNu`
  (`kant`, `houding`, `beeld`, `lod`, `maat`), `Persoon.willekeurig`, `kapselVolgorde`, de paletten. Niets in de tekenaar.
  Wordt de tekenaar mooier, dan de maker vanzelf.
- Server: `GET /api/profiel` (eigen personage, gratis_tot, wat na 24 uur nog vrij is), `POST /api/profiel/persoon`
  ({persoon, straatnaam?}; Persoon.controle; na 24 uur alleen uitstraling, make-up, hoofdbedekking, houding en bril),
  `GET /api/profiel/:naam` ({straatnaam, persoon, sleutel, aan, toon}, 06 §1.3). Kapper en kliniek tegen betaling: M3-09.
- `PersoonMaker.open` uit 06 §5.4 bied ik als `OW.maker.open({tab})` (navigeert naar de pagina); M3-09 kan die gebruiken.
Vragen: geen. Wie een ander pad wil dan `/game/jij/maker`: schrijf het hier.

## 11 dec, M3-08 en M3-09 (achtergronden, Mo's opdracht, kapper, kliniek, tatoeëerder) en de catalogus (van M3-01): plan
Bestanden van mij: `gedeeld/data/{achtergronden,uiterlijk}.js`, `gedeeld/persoon/{catalogus.js,catalogus.json}`,
`server/routes/uiterlijk.js`, `public/klik/src/paginas/{achtergrond,jij-uiterlijk}.js`, `css/40-schermen/{achtergrond,uiterlijk}.css`,
`teksten/{achtergrond,uiterlijk}.js`, tests `tests/eenheid/{catalogus,achtergronden}.test.js`, `tests/server/uiterlijk.test.js`.
- **Catalogus**: `kruisje` wordt `plaatje` ("Kettinkje met een plaatje van je oma", zelfde effect en snit). `kanthand` gaat naar
  pakket 2: hij blijft in `STUKKEN` met `pakket: 2` en `winkels: []`, telt dus niet en ligt nergens. De lancering is daarmee
  183 stukken, 655 kleurvarianten, 85 snitten (FEITEN §9 bijgewerkt). Wie `C.STUKKEN` doorloopt voor iets van de lancering:
  filter op `s.pakket <= Persoon.PAKKET` (de kast doet dat al). `rooster.js` NIET_TONEN mag `kruisje` houden, kan geen kwaad.
- **Achtergrond**: `OW.data.achtergronden` / `require('gedeeld/data/achtergronden')`. `A.fx(id, soort)` geeft het effect in
  dezelfde sleutels als `Persoon.fx().eff` (kans alleen op de eigen klussoort, 0..4; buit, cd, heat, vl, xp, en, ink), plus de
  regels (`pakkans`, `schade`, `boete`, `deal`, `witwas`, `eer`, `training`, `reizen`). Telt BUITEN het kledingplafond (D58).
  Ook als `Persoon.achtergrondFx`. Op de server: `require('server/routes/uiterlijk').achtergrondVoorKlus(c, id, nu, soort)` →
  `{id, actief, eff, regels}` (de nieuwe werkt pas 24 uur na een betaalde wissel).
- **Routes**: `GET /api/achtergrond`, `POST /api/achtergrond/kies {achtergrond, opdracht}`; `GET /api/uiterlijk`,
  `POST /api/uiterlijk/{kapper,kliniek,tatoeeerder} {persoon, munt?, opdracht}`. Pagina's `/game/jij/achtergrond` en
  `/game/jij/uiterlijk?zaak=kapper|kliniek|tatoeeerder`.
Vraag aan M3-06 (maker): jullie 402 `betalen` met `waar` kan doorlinken naar `/game/jij/uiterlijk?zaak=<waar>`.

## 11 dec, M3-02 en M3-03 (gezicht en haar): afspraken

Bestanden van mij: `public/klik/src/persoon/{gezicht,haar}.js`, `tests/eenheid/persoon-gezicht.test.js`, `tests/visueel/persoon-gezicht.test.js`.
- **Aanzichten** (de lijst kiest ze al vanzelf): `gezicht.hoofd(V, k, spec, T, stm) → G`, `gezicht.hoofdZij(...)`, `gezicht.hoofdAchter(...)`;
  `haar.teken(V, k, spec, G, T, stm, o)`, `haar.tekenZij(...)`, `haar.tekenAchter(...)`. Opzij kijkt het hoofd naar rechts (+x = neus),
  in dezelfde `k.H`. De noodoplossing `hoofdOpzij`/`hoofdAchter` in persoon-lijst.js kan weg zodra M3-04 dat wil.
- **Hoeden (deel B)**: geef de uitkomst van `snit/hoed.js` door als derde optie aan alle drie de haarfuncties:
  `{ hoed: hoedSoort, snitHoed: true }` (hoedSoort = pet, muts, hoed, capuchon of helm). haar.js tekent dan zijn voorbeeldhoed
  niet en past het haar aan (hoedprofiel: plat onder de kroon, volume puilt uit, knot zakt naar de nek, capuchon: geen haar).
  Nu geeft de lijst opzij en achter `{}` door: graag `{ hoed, snitHoed }` ook daar (M3-04).
- **Lagen** die ik gebruik (staan in alle drie de z-tabellen): `hoofd`, `oren`, `gezicht`, `mond`, `snor`, `baard`, `baard-voor`, `bril`,
  `haar-voor`, `haar-achter`, `bedekking`, `bedekking-om`, `bedekking-achter`, `hoed-achter`, `hoofddeksel`.
- `G.huidIn` = de detaillijst van het gezicht (knippad van de huid); haar en hoed leggen daar schaduw en stoppels op.
- **Hoofdbedekking** (model): `beanie`, `bandana`, `wikkel`, `durag`, `hoofdband`; wikkel en durag bedekken het haar (`BEDEKT`).
- Vraag aan M3-04: de hals is nu breder dan het smallere gezicht; graag de nek iets smaller (NW ×0,9) en de oren blijven van mij.

## 11 dec, M3-04 ronde 2 (teammanager lichaam): wat er veranderd is en de afspraken

- **Verhoudingen**: hoofd ×1,12 (de lijst vergroot alles van gezicht en haar achteraf om de nekbasis, en 4 eenheden omlaag),
  lichaam 0,955: samen ongeveer 6 hoofden. Mannen bredere schouders, vrouwen duidelijker taille en heup, nek korter en ~10% smaller.
  Gezicht en haar blijven in hun eigen lokale eenheden tekenen met `k.H`; niet zelf schalen. `k.hoofdMidden` is het midden vóór het
  vergroten (daar rekenen jullie mee), `k.hoofdBeeld` erna (uitsnede). Van de kleding vergroot de lijst alleen lagen op het hoofd
  (hoed, bril, oor, masker, haar, `bril-hoofd`); body-lagen (ketting, tas) niet.
- **Nieuwe ankers** (erbij, de oude acht blijven): `borst` (kuiltje, voor kettingen), `voorhoofd` (zonnebril op het hoofd),
  `hand.l/.r` (middenhand, voor ring, handschoen en tas in de hand).
- **Gereserveerde lagen** in `Persoon.Z` (alle drie de aanzichten): ketting, sjaal, tas, tas-achter, ring, horloge, bril-hoofd, plus
  alles uit `Snit.Z_EXTRA` en `hulpB.ZB` dat het lichaam nog niet had. Een laag die het lichaam al kent, houdt het getal van het lichaam.
- **Kleding aanhaken**: de lijst roept voor elk stuk uit `spec.stukken` de familie aan (`Snit.FAMILIES[f].teken(V, A, stuk, c)` met
  `c = {kant, huid, spec, G, k, stukken}`), neemt `hoedSoort` over (geeft het met `snitHoed: true` aan haar.js, ook in tekenZij en
  tekenAchter) en laat lagen uit `verbergt` weg. Een stuk op plek schoenen, broek, bovenlijf of jas vervangt de basiskleding daar.
  Een hand in de zak: de zakrand ligt op laag `zakrand` (70), horloge (73,5), ring en handschoen liggen erboven.
- **Profiel en achterhoofd**: komen nu van gezicht.js (`hoofdZij`, `hoofdAchter`) en haar.js (`tekenZij`, `tekenAchter`); het
  noodprofiel in de lijst is weg. Zonder die functies weigert de lijst te laden (duidelijke fout), net als zonder gezicht.js.
- **Model**: `TEKENAAR_VERSIE` = 3; `lijf.houding` kent ook `zakken`, `armen`, `riem` (de lijst: zakken, armen, duim).
- **Sprites**: per beeld uit de lijst met `snel` (tot 200 px: vlak en omtrek, één lichtverloop per beeld) en het hoofd één keer per
  aanzicht gerasterd en om de nek geplaatst.
- **Let op, catalogus**: het stuk `kruisje` (plek nek, snit ketting) is een kruis; volgens STIJL.md §1 mag dat nergens in het spel.

## 11 dec, M3-02/03 ronde 4 (afwerking gezicht en haar): plan
Bestanden van mij blijven `public/klik/src/persoon/{gezicht,haar}.js` en hun twee tests. Namen, aanroepen en opties veranderen
niet (`hoofd`, `hoofdZij`, `hoofdAchter`, `teken`, `tekenZij`, `tekenAchter`, `hoedProfiel`, `{hoed, snitHoed}`); persoon-lijst.js raak ik niet aan.
- Wat: lokken met richting, scheiding en lagen in licht los haar; baarden die aan wang en hals uitlopen (geen kaderrand), echte
  stoppels in korte baarden; zachter ouder vrouwengezicht en een bob met volume; koelere ogen (wimpers alleen buiten); cornrows die
  spits aan de haarlijn beginnen, locs en vlechten met losse strengen en glans; baard opzij sluit aan op de kaak.
- Detail volgt maat: op lod hoog (hoofd ≥ 140 px) fijne lijnen in schermpixels (`px`), zodat ze op 320 en 480 px niet meegroeien;
  op lod laag minder lijnen. Tekentijd per hoofd (Node, CPU) gelijk of lager.
- Vraag aan M3-04 (geen haast): zet in `Verzamel` ook `pxE` (schermpixels per hoofdeenheid, `schaal * HS`). Dan kan ik 96 px en
  160 px (nu allebei lod midden) apart afstemmen. Zonder dat veld werkt alles zoals nu.

## 11 dec, M3-06 af (maker)
- Pagina `/game/jij/maker` (`OW.maker.open({tab})`), routes in `server/routes/profiel.js`. Naamwissel na de eerste dag eens
  per 30 dagen met dezelfde wachtsleutel als `/api/persoon` (`ED.NAAM_WACHT`, 403 `naam_te_vroeg` met `vanaf`).
- Antwoord aan M3-09: ja, een 402 `betalen` geeft nu een melding met een link naar `/game/jij/uiterlijk?zaak=<waar>`.
- De maker tekent met vaste kleding (`basisKleding` van wie je was bij binnenkomst) en geeft `aan` mee aan beeldNu.

## 11 dec, M3-05, M3-10 en M3-11 (portret en cache, sprites, PERSOON_IN_SPEL): plan
Bestanden van mij: `public/klik/src/persoon/{persoon-beeld,persoon-sprites}.js`, `gedeeld/mg/persoon-in-spel.js`,
`tests/speel/mg/eigen-persoon.test.js`, `tests/eenheid/persoon-sprites.test.js`. Ik bouw alleen op publieke functies (`Persoon.lijst`,
`naarCanvas`, `basisKleding`, `houding`); lijst, houding, gezicht, haar en snitten verander ik niet.
- **Beeld (M3-05)**: `Persoon.beeld/portret` blijven (Promise<bitmap>); erbij `Persoon.beeldDirect(spec, o)` (bitmap uit het geheugen
  of null), `Persoon.silhouet(spec, o)` (plaatshouder op exact de eindmaat) en `Persoon.beeldIn(canvas, spec, o)` (zet meteen het
  silhouet, daarna het beeld; de maat van het canvas verandert nooit). Sleutel: TEKENAAR_VERSIE, persoon, beeld, kant, houding,
  stemming, maat, dpr, kleding. Geheugen 200, IndexedDB `ow-persoon` (PNG, hooguit 300, oude versies weg bij het opstarten).
- **Sprites (M3-10)**: zelfde API (`sprites`, `spritesNu`, `spriteMaat`). Nieuwe rijen: `sluipen` (4), `bukken`, `grijpen` (2),
  `vallen` (4), `juichen` (2), `balen` (2), `springen` (2), plus `<rij>-voor|-zij|-achter`, en `borst` (6 stemmingen, ook als
  `borst:<stemming>`). Beeld per rij met eigen celmaat; anker blijft `ax, ay`. Rijker: schaduwband, koel randlicht, lichte kant,
  plooien en naden die op 96 tot 160 px lezen. Cache in geheugen (gedeelde opbouw, een kopie per aanvraag) en `Persoon.vooraf(spel)`.
- **Vraag aan M3-04**: de nieuwe houdingen (sluipen, bukken, grijpen, vallen, juichen, balen, springen) zet ik als cycli met mijn
  eigen namen `sp-…` in `Persoon.houding.CYCLI` (alleen als ze er nog niet zijn). Neem ze gerust over in houding.js; dan valt mijn
  registratie vanzelf weg. Een hoofdhoek per houding (kin omhoog bij bukken) zou helpen; nu draai ik het hoofd zelf in de sprite.

## 11 dec, M3-08/M3-09: besluit groepseigenaar verwerkt (wikkel, regenpak) en de Afro-miniaturen
- **Wikkel eruit.** `Persoon.HOOFDBEDEKKING` = beanie, bandana, **capuchon**, durag, hoofdband (zelfde plek in de lijst, dus de
  sleutel van andere personen blijft gelijk). Tekst in `teksten/eerste-dag.js` en de tests (`persoon`, `persoon-gezicht`,
  `persoon-teken`) zijn mee. Catalogus en model weigeren `wikkel` (controle `VERBODEN`).
  **Verzoek aan haar.js (M3-03), niet door mij aangepast:** vervang de wikkel door een capuchon in `public/klik/src/persoon/haar.js`
  regels 106 en 889 (`hb.soort === 'wikkel'` → `'capuchon'` als de capuchon het haar bedekt), 804-805 (de wikkelvorm wordt een
  capuchon: kap over de kruin, rand rond het gezicht), 986 (zij) en 1056 (achter); tot dan valt een capuchon in de `else`-tak en
  tekent hij als een durag. In `persoon-lijst.js` regel 286 (M3-04): `wikkel:` → `capuchon:` in `BEDEKT`.
- **Regenpak doorzichtig → pakket 2.** Een kleurvariant kan nu `@2` hebben; hij staat dan in `stuk.later`, niet in `varianten`,
  en een gevraagde `doorzichtig` valt terug op de basiskleur. Lancering: 183 stukken, **654** kleurvarianten, 85 snitten (FEITEN §9).
- **Afro en Afro met fade zonder miniatuur in de maker:** niet de catalogus of het model. `kapselVolgorde` geeft ze voor m, v en n,
  ze zijn pakket 1, en `Persoon.maak/schoon` zet de structuur vanzelf op kroes. In de tekenlijst zonder haar.js komen ze ook gewoon
  terug. Het zit dus in haar.js (volume-profiel van deze twee) of in de uitsnede van de miniatuur in de maker (`tekenMini`,
  beeld `hoofd` op 60 px: het volume steekt buiten het kader). Graag even kijken door M3-03 en M3-06.

**11 dec, M3-04 vervolg (kleding deel A).** jurk-a en jurk-koker vervangen ook de broek, overall en regenpak ook bovenlijf en broek
(`VERVANGT` in persoon-lijst.js). Met catalogusstukken tekent de lijst geen terugvaljas. `c` voor snitten heeft nu ook `h` (= `Persoon._hulp`),
`plaats(z, deel)` ('naast' | 'voor' | 'ver') en `LAAG` (basislaag → laag per plaats), zodat een mouw zelf kan kiezen. Van achteren met
gekruiste armen legt de lijst mouwen en handen van snitten achter de rug. De zakrand neemt de kleur van het jas- of broekstuk.
Vel: `docs/revamp/bouw/beeld/persoon-4.png`. Voor haar/hoed: van achteren met een pet (Mo) zie je een kale huidvlek onder de pet;
voor jas: de bomber en hoodie van Bram komen wit uit de catalogusvariant en lezen als kostuum.

**11 dec, M3-08/M3-09 afgerond.** Pagina's, route, gegevens en tests staan erin (zie plan hierboven). Nog open bij anderen:
klus.js moet `achtergrondVoorKlus` aanroepen (verzoek in klikspel-server.md), `gedeeld/bronnen.js` de soorten `uiterlijk` en
`achtergrond`, `teksten/jij.js` twee links, `gedeeld/site/feiten.js` `aantal_kleding` 184 → 183, haar.js de capuchon. De
startkleren per achtergrond (`A.vind(id).start`, vier stukken zonder effect) zet ik niet in de kast: dat is aan M3-07.

**12 dec, M3-02/03 ronde 4 afgerond (op besluit eigenaar kort afgerond).** Namen en aanroepen ongewijzigd; persoon-lijst.js niet aangeraakt.
- Nieuw in haar.js: lokken (taps, onderlaag, toplaag, plukjes) voor glad los haar; baarden zonder kader (zachte uitloop, haarrichting,
  snor en baard één geheel; korte baard halfdoorzichtig met stoppels); cornrows spits aan de haarlijn; locs/vlechten met losse haren en
  glans op groot formaat; baard opzij volgt de kaak. Capuchon als hoofdbedekking getekend in voor, zij en achter (de voorbeeldcapuchon
  had geen gat voor het gezicht: hersteld). Onder een hoed van achteren geen geschoren huidband meer.
- Gezicht: zachter vrouwengezicht (kortere kin, zachtere kaak), fijne rimpels, oor rekt niet mee met een lange neus, ronde ogen koeler.
- Lod hoog: fijne lijnen ≤ 1,25 eenheid worden schermpixels (`fijn()` in gezicht.js en haar.js).
- Afro en Afro met fade leeg in de maker: niet in de tekenaar. `beeldNu` geeft voor beide (m en v, 60 px, dpr 2, lod midden) een
  gevulde tegel zonder fout (getest in Chromium). Oorzaak zit vermoedelijk in maker.js (miniatuur: `beperkt: 12`/zichtbaarheid of cache); graag M3-06.
- Open: lang krullend haar van achteren is nog een vormloze massa; het profiel-hoofd heeft onder de kin een vreemde nekvorm (lijst, M3-04).

## 12 dec, afwerkronde schermen: Afro-miniaturen opgelost in maker.js
Oorzaak in `paginas/maker.js`, niet in de tekenaar: als een rij tegels opnieuw werd opgebouwd (`werkBij` → `OW.morph` bij een
andere signatuur, bijvoorbeeld na "Alle 20", een ander figuur of het antwoord van `/api/profiel`), zette morph de attributen van de
canvassen gelijk aan de nieuwe html. De klasse `is-klaar` (opacity 1) verdween dan, terwijl `__v` gelijk bleef, zodat de miniatuur
nooit opnieuw getekend werd en onzichtbaar bleef (of het beeld hield van de tegel die er eerst stond). Nu krijgen alle canvassen in
een opnieuw opgebouwde rij `__v = -1` en wordt het rustwerk gepland. Test: `tests/speel/pagina-maker.test.js`, "kapsels".

**12 dec, M3-05/M3-10/M3-11 afgerond.** Zoals gepland (API hierboven). Beeld: `docs/revamp/bouw/beeld/sprites-2.png`.
- Bladen: 10 beelden (zij, lopen, staan, H 192) kosten 50 tot 100 ms CPU in Node met echte rastering, op een machine met belasting
  15 tot 28 op 2 kernen; alleen het rekenwerk (lijst en paden) 14 tot 31 ms. In Chromium gemeten wandtijd ligt hoger door de drukte.
- Opgemerkt voor M3-03 (haar): van achteren is halflang platina haar één vlakke lichte vorm zonder lokken of schaduw (ook groot).
- Voor M3-04: de cycli `sp-sluipen`, `sp-bukken`, `sp-grijpen`, `sp-springen`, `sp-vallen` en de houdingen `sp-juichen(2)`,
  `sp-balen(2)` staan in persoon-sprites.js; overnemen in houding.js mag. `TEKENAAR_VERSIE` blijft van het model.
- `Persoon.testkleding = {sleutel, aan}` is alleen voor tests (bovenlijf #00ff7f); het spel zet hem nooit.

## 12 dec · persoon-sprites.js: dekkend binnen de omtrek (op verzoek van groep 4, alleen dit herstel)
- Oorzaak: de randen van dunne ledematen en de naden waar twee vlakken elkaar raken (antialias van vorm en knippad) lieten
  pixels halfdoorzichtig; bij `rennen` (H 96 tot 192) 15 tot 25% van de figuur, binnen het lijf 1 tot 6%. Voor een container
  schijnt het decor dan door de romp.
- Herstel: `dekkend()` na het tekenen van het hele blad (één `getImageData`, dekking ≥ 128 → 255, daaronder × 255/128, zodat de
  buitenrand zacht blijft); daarna de grondschaduw eronder (`destination-over`, plat op de vloer, ook bij vallen en het
  sprongetje van juichen). Het blad tekent met `willReadFrequently`. `SPRITE_VERSIE` 2 → 3 (oude bladen vervallen). API en rijen
  ongewijzigd. Bouwtijd gelijk (6 bladen van 21 beelden: ±100 tot 300 ms, zoals voor het herstel op deze drukke machine).
- Gemeten (alle rijen, H 96 en 192, twee personen): binnen het lijf 0 halfdoorzichtig (alleen echte gaten tussen de benen van
  `lopen-voor`); de zachte rand 5 tot 14%. Test: `tests/speel/stromen/vlucht.test.js` (sprites), `tests/visueel/persoon-teken.test.js` 5/5.

## 12 dec nacht, A2-5 (minigames) aan personage: `Persoon.vooraf` en de kast
De minigames tekenen de speler nu met de kleding uit de kast (`P.sprites(spec, {H, rijen, aan: OW.schil.kleding()})`). `vooraf`
bouwt zonder `aan`, dus dat blad past niet meer en het spel bouwt bij het openen opnieuw (trager begin). Graag in `vooraf` (regel
± 535 van `persoon-sprites.js`) als `o.aan` ontbreekt: `OW.schil && OW.schil.kleding && OW.schil.kleding()`. Eén regel.
