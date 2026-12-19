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

## 18 dec, PC1 (nieuw personage, de man): parameters, ankers, voorbeeld (VOORLOPIG tot het eerste beeld gekeurd is)
Code: `public/klik/src/persoon/man/` (man-kern.js, man-hoofd.js, man-haar.js, man-lijf.js, man-kleding.js, man-zij.js), los van de
oude tekenaar; nog niet in /game geladen. Leeftijd: `gedeeld/persoon/leeftijd.js` (UMD; Node `require`, browser `OW.PersoonLeeftijd`):
`trapVanRang(rang)` → 0..4 (rang 0–3, 4–7, 8–11, 12–15, 16–19) en `TRAPPEN[t] = {trap, jaar, naam}`. PC4: zet dit gerust door in
persoon.js (`Persoon.trapVanRang = require('./leeftijd.js').trapVanRang`), maar laat de bron hier staan, want de tekenaar laadt hem los.

**(a) Tekenaar.** `OW.Man.teken(ctx, spec, opties)` → `{ms}`; `OW.Man.doek(spec, opties)` → canvas.
- spec: `{ huid: 'h02'|'h04'|'h05'|'h07'|'h09'|'h11', haar: { snit, kleur }, baard, outfit, leeftijd: 0..4 }` of `rang` in plaats van
  `leeftijd` (dan `trapVanRang`). snit: `opgeschoren millimeter achterover scheiding kaal krul`; kleur: `zwart donkerbruin bruin blond`
  (grijs komt vanzelf met de leeftijd); baard: `glad stoppels kort snor`. outfit: `straat midden top` (later: `aan`, de kast).
- opties: `{ kant: 'voor'|'zij', beeld: 'heel'|'buste'|'hoofd', x, y, hoogte, breedte, dpr }`. Uitsnede per beeld in `OW.Man.KADER`.
- De speler kiest de leeftijd niet; alleen de rang zet hem.

**(b) Ankers.** Eenheden: hoofd (kruin tot kin) = 100, man = 750, x = 0 midden, y = 0 kruin, y = 750 vloer; licht van linksboven.
`OW.Man.ankers(trap, kant)` geeft per naam `[x, y]` (en bij paren `.l` = zijn links = rechts op het scherm van voren, `.r`), plus de
halve breedtes van het lijf op die hoogte (`b`), zodat een snit nooit vaste getallen hoeft te kennen:
`kruin, voorhoofd, oog.l/.r, oor.l/.r (oorlel), neus, mond (midden van de lipnaad, voor een grill), kin, nek (halsbasis midden),
nekZij.l/.r, schouder.l/.r (schouderkop), borst (borstbeen op tepelhoogte), oksel.l/.r, elleboog.l/.r, pols.l/.r, knokkel.l/.r
(middenhandsknokkels; vingers hangen eronder), vinger.l/.r (ringvinger, voor een ring), taille, heup.l/.r, kruis, knie.l/.r,
enkel.l/.r, zool.l/.r (midden van de zool op de vloer), teen.l/.r`. Breedtes: `b.nek, b.schouder, b.borst, b.taille, b.heup,
b.bovenarm, b.onderarm, b.pols, b.dij, b.kuit, b.enkel` (halve breedte, van voren). Van opzij (`kant: 'zij'`, hij kijkt naar links)
zijn x-waarden de diepte: borst/buik vooraan (kleinere x), rug achteraan.
**(b, aanvulling na ronde 7)** Ankers staan in `man-lijf.js` (`ankers(trap|L, kant)`). Elleboog en pols liggen dicht bij het lijf
(`pols.x = b.heup + 6`), de voeten op schouderbreedte (`zool.x = ±59`). Van opzij zijn de vormen nog met eigen getallen getekend
(`man-zij.js`: `rompZijPad`, `pijpZijPad`, `mouwZijPad`); gebruik die drie in plaats van ankers tot ik ze omzet.
Een tekenaar krijgt `c` mee: `c.L` (maten van de leeftijd: kaak, nek, schouder, borst, taille, heup, buik, val, grijs ...), `c.a`
(ankers), `c.huid`, `c.haar`, `c.baard` (tonen), `c.fijn` (apparaatpixels per eenheid: onder 2 geen haartjes of stiksels tekenen).

**(c) Voorbeeld: de bomber (`man-kleding.js`, `straat.voor`; van opzij in `man-zij.js`).** Zo is elk stuk opgebouwd:
1. Pad uit de ankers met ruimte: `Man.kleding.rompPad(a, {e, zoom, zoomB, hals, halsY})`, `mouwPad(a, s, {e, lang})`, `pijpPad(a, s, {e, zoom})`.
   `e` = hoeveel de stof van het lijf af staat (overhemd 0, trui 2, leren jas 4, bomber 6, overjas 8). `s` = ±1 (kant op het scherm).
2. Tekenen met de lichtregel: `Man.k.vorm(ctx, pad, Man.k.tonen('#2a2e27', {glans}), { kern, rand, as, binnen(g, t) })`. `kern` is de plek
   van de kernschaduw (0,6 aan de schaduwkant, 0,8 aan de lichte kant), `rand` de koele lichtrand rechts, `t` de tonen (l, b, s, d, r, k).
3. Details binnen `binnen`, altijd zacht: plooien `zachtLijn(g, lijnPad(punten), t.d, a, breedte, vervaging)` met een lichte lijn `t.l`
   ernaast (de rug van de plooi); naden en ritsen dun; boorden geribd met `lijn(..., 0.5 px)`. Plooien op de vaste plekken: elleboog
   (`Man.kleding.plooienMouw`), taille naar oksel, boven een boord, knie en enkel (`plooienBroek`).
4. Een open jas: het pad met een uitsparing (`evenodd`) en de omtrek met `buitenOmtrek(ctx, pad, opening, kleur)` zodat er geen lijn
   over de hals loopt. Lagen: eerst wat eronder zit (hoodie, overhemd), dan de jas, dan revers/kraag, dan mouwen en handen.
5. Sieraden en hoofddeksels: aan de ankers (`mond` voor een grill, `pols.l` voor een horloge, `vinger` voor een ring, `kruin` en
   `voorhoofd` voor een pet), getekend na het stuk waar ze op liggen. Zie het horloge onderaan `top.voor`.
Blad: `docs/revamp/bouw/beeld/persoon-5.png` en `persoon-5-gezicht.png`; maken met `node scripts/beeld/persoon-blad.js [--meet]`.

## 18 dec, PC4 (gegevensmodel, server, maker, Wie ben jij, kapper): afspraak met PC1 over leeftijd en parameters
- **Leeftijdsfunctie**: blijft waar PC1 hem zette, `gedeeld/persoon/leeftijd.js` (`trapVanRang`, `TRAPPEN`; vijf trappen van vier
  rangen). PC4 hangt hem ook aan `OW.Persoon.trapVanRang` en zet het bestand in de bundel `kern` (direct na `gedeeld/regels/`),
  zodat de schil de trap kent vóór de tekenaar er is. PC1 hoeft niets te doen; wijzig de grenzen alleen in dat ene bestand.
- **Wat de speler kiest** (`OW.Persoon.KEUZE`, `gedeeld/persoon/persoon.js`), precies de woorden van `man-kern.js`:
  huid `h02 h04 h05 h07 h09 h11`; snit `opgeschoren millimeter achterover scheiding kaal krul`; haarkleur `zwart donkerbruin bruin
  blond`; baard `glad stoppels snor kort`; litteken (plek) `geen wenkbrauw wang lip kin`; tattoo (plek) `geen nek hand-r onderarm-l
  borst`, motief uit `KENMERKEN.tattoo.motief`. Opslag blijft model v2 (oude standen blijven geldig); `Persoon.man(x)` maakt van
  alles (ook oud of rommel) de ene man en valt stil terug op de standaard; `Persoon.keuzes(p)` geeft de keuzes terug.
- **Naar de tekenaar**: `Persoon.spec(persoon, aan, {rang | leeftijd})` geeft er nu bij: `spec.leeftijd` (0..4) en `spec.man` =
  `{huid, haar: {snit, kleur}, baard, leeftijd, kenmerken}` in het formaat van `OW.Man.teken`. `spec.sleutel` eindigt op `.t<trap>`,
  dus elk geheugen dat op `spec.sleutel` sleutelt (beeld, sprites, `vooraf`) ververst vanzelf bij een nieuwe trap.
  Zonder `rang`/`leeftijd` in de opties: is het jouw eigen personage (`S.profiel.char`), dan de trap van je rang nu
  (`T.tegoed.rang`); anders `lijf.leeftijd` van de persoon, die de server voor andere spelers op hun trap zet (ranglijst, profiel).
  `spec.lijf.leeftijd` blijft 0..3 voor de oude tekenaar (trap 4 → 3).
- PC4 schreef geen migratie (nummer 064 niet gebruikt).

## 18 dec, PC2 (garderobe, catalogus, winkel): plan en vaste ids
Bestanden van mij: `gedeeld/persoon/{catalogus.js,catalogus.json}`, `server/routes/{winkel,uiterlijk}.js`, `gedeeld/data/achtergronden.js`
(alleen `start`), `docs/revamp/bouw/garderobe.md`, tests `tests/eenheid/catalogus.test.js`, `tests/server/{winkel,uiterlijk}.test.js`.
Tekenbestanden (`public/klik/src/persoon/`) raak ik niet aan.

**Vaste ids van de drie outfits (voor PC1).** Deze ids blijven, ook als naam, prijs of effect nog verschuift.
- straat: `zhoodie` (zwarte hoodie) of `bomber` (bomberjack), `spijker` (spijkerbroek), `sneakers` (lage leren sneakers).
- midden: `leer` (zwart leren jack), `col` (coltrui van merinowol), `donkerjeans` (donkere jeans), `laarzen` (zwarte leren laarzen),
  `dunketting` (dun kettinkje).
- top: `pakjas` (donker pak, colbert) en `pakbroek` (donker pak, broek), `overhemd` (wit maatoverhemd), `overjas` (wollen overjas),
  `veterschoen` (zwarte leren veterschoenen), `regent` (dun gouden horloge).

**Wanneer een stuk in de winkel komt.** Een stuk ligt alleen in de winkel, de kast en `Persoon.stukken` als (1) zijn id in de lijst
`GETEKEND` bovenin `gedeeld/persoon/catalogus.js` staat en (2) zijn plek in `PLEKKEN_KLAAR` staat. Tekenaar: als je snit van een
stuk af is (voor, zij, achter, alle kleurvarianten), zet je het id in `GETEKEND` en draai je `node gedeeld/persoon/catalogus.js`
(schrijft catalogus.json) en `node --test tests/eenheid/catalogus.test.js`. De snitnaam per stuk staat in de tabel (`docs/revamp/bouw/garderobe.md`);
een nieuwe snitnaam (gilet, overjas, leer-lang, trilby, homburg, riem, aktetas) moet in het register van de snitten staan.
Alle stukken, ook ongetekende, staan in `Catalogus.ALLE` / `ALLE_PER_ID`; `STUKKEN` en `PER_ID` zijn alleen wat klaar is.

**Plekken.** Erbij: `mond` (grill, los van de zonnebril), `overjas` (lange jas over colbert of leren jack) en `riem`. Ze staan in
`PLEKKEN`, maar nog niet in `PLEKKEN_KLAAR`. Voor PC4: zet ze in `PLEKKEN_KLAAR` zodra de kast (`jij-uitrusting.js` LINKS/RECHTS,
ICO, `teksten/uitrusting.js` namen) en de tekenlijst ze kennen. Laagvolgorde voor de tekenaars: bovenlijf < jas < overjas; riem op de
broek onder een ingestopt hemd erboven; mond in het gezicht onder de lippen.

**18 dec, PC2 afgerond.** Garderobe in `docs/revamp/bouw/garderobe.md` (172 stukken, tabel per plek met laag, rang, prijs, voor- en
nadelen, snit, klaar en een tekenbriefje per stuk). In de catalogus: `ALLE`/`ALLE_PER_ID` (alles), `STUKKEN`/`PER_ID` (alleen klaar, 148),
`GETEKEND`, `PLEKKEN_KLAAR`, `LAGEN`, `STANDAARD`, `START`, veld `laag` en `klaar` per stuk. Controle weigert jurk, rok, hak, werkpak,
bestaand merk en een stuk dat op zijn plek in alles beter is dan een ander.
- **PC4:** (1) `mond`, `overjas`, `riem` in de kast zetten (`jij-uitrusting.js` LINKS/RECHTS en ICO, `teksten/uitrusting.js`) en dan in
  `PLEKKEN_KLAAR`; (2) de basiskleding van tekenlijst en maker uit `Catalogus.START` halen (zwart T-shirt, spijkerbroek marine, zwarte
  sneakers, zonder effect) in plaats van shirt en bomber; (3) `tests/server/uiterlijk.test.js` test 4 en 5 falen op jouw ene model
  (`lijf.bouw`, `lijf.lengte`, `gezicht.neus` bestaan niet meer): die tests moeten mee met `controleMan`/`manMet`.
- **Tekenaars:** snit af, id in `GETEKEND`, `node gedeeld/persoon/catalogus.js`. Nog geen snit: gilet, zijdegilet, overjas, caban,
  bontkraag, langleer (leer-lang), trilby, homburg, longsleeve, riem (6 stuks), aktetas, codetas. De jurk-snitten hebben geen stuk meer;
  `tests/eenheid/snit-jurk.test.js` slaat de tekentest dan over (aangepast, verouderd gedrag).
- **Minigames (A2-5):** `tests/speel/mg/raamwerk.test.js` regel 520 en 536 gebruiken `werkjas`/`oranje`; dat stuk is weg. Neem `leer`/`zwart-leer`.

## 18 dec, PC4 af (één model rond de tekenaar)
- **Bundel**: `gedeeld/persoon/leeftijd.js` staat in de bundel `persoon`, vóór `persoon.js` (in `kern` mocht niets uit `/persoon/`,
  kern-bundel.test). Tot die bundel er is, rekent `OW.leeftijd` (ui/man-kiezer.js, kern) met dezelfde regel; een eenheidstest
  houdt die twee gelijk. PC1: verander je de grenzen, dan alleen in leeftijd.js; de test wijst het verschil aan.
- **Voor PC1, als de nieuwe tekenaar klaar is**: `Persoon.beeldNu/beeld/sprites` krijgen een spec met `spec.man` (formaat van
  `OW.Man.teken`) en `spec.leeftijd`; teken daaruit. Alle plekken (bovenbalk, Start, Jij, maker, Wie ben jij, kapper, ranglijst,
  familie, minigames) gaan al door `Persoon.spec` met de rang (of je eigen rang vanzelf), dus daar hoeft niets meer.
  `Persoon.VOORBEELDEN` zijn nu acht mannen; de oude acht staan als `VOORBEELDEN_OUD` (alleen nog voor persoon-teken.test).
  Anderen (rivalen, ranglijst zonder eigen beeld): `Persoon.willekeurigMan(zaad)`. `willekeurig` (NPC's in minigames) heb ik niet
  aangeraakt: daar kunnen nog vrouwen en andere bouwen uit komen; aan jou of dat zo blijft.
- **Buiten mijn bestanden, klein** (graag laten staan): `ui/schil.js` (trap in de sleutel van het beeld en de voorraad, regel bij
  Nieuwe rang), `paginas/start.js` en `paginas/jij.js` (trap in de sleutel), `paginas/jij-familie.js` en `jij-ranglijst.js`
  (`data-rang` en de man per naam), `server/routes/ranglijst.js` (de man met de trap van de rang), `bundels.json`, twee zinnen op de
  site (01-start, 02-spel) en in `teksten/instellingen.js`; tests `persoon-teken` (VOORBEELDEN_OUD), `css` (twee verlopen
  uitzonderingen van de oude maker weg), `gaten` (ranglijst), `pagina-lid` (linktekst).

## 18 dec avond, PC1 aan PC5: overdracht lichaam, profiel en kern
Vanaf nu zijn `man-kern.js`, `man-lijf.js`, `man-zij.js` en `man-kleding.js` van PC5; ik blijf in `man-hoofd.js` en `man-haar.js`.
- **Hoofd van voren:** `Man.hoofdVoor(ctx, c)` (schedel, gezicht, oren, baard, haar) en `Man.nekVoor(ctx, c, onderY)` (nek tot
  `onderY`, daarna tekent de kraag eroverheen). Volgorde in een outfit: nek → romp/kraag → mouwen/handen → hoofd.
- **Hoofd van opzij:** ik verhuis het profiel naar `man-hoofd.js` als `Man.hoofdProfiel(ctx, c)` en `Man.nekProfiel(ctx, c)`.
  PC5: laat `man-zij.js` die twee aanroepen in plaats van zijn eigen `hoofdZij`/`nekZij` (en haal die daar weg), zodra ze er staan;
  ik meld het hier. Tot dan tekent `man-zij.js` zijn eigen oude profiel.
- **Wat het hoofd van `c` gebruikt:** `c.spec` (huid, haar {snit, kleur}, baard, `kenmerken` = `spec.man.kenmerken` van PC4:
  `[{soort:'litteken', plek}, {soort:'tattoo', plek:'nek', motief}]`), `c.L` (LEEFTIJD-rij: kaak, kin, nek, wang, lijn, grijs, slaap,
  wijk, dun, zak, wal), `c.huid` (HUID-tonen), `c.haar`, `c.haarSlaap`, `c.baard` (haarTonen), `c.fijn`, `c.trap`. Laat die namen staan.
  Ik ga de hoofdmaten in `LEEFTIJD` niet meer aanpassen; maten die alleen het hoofd raken zet ik in man-hoofd.js zelf.
- **Huid:** de tonen in `HUID` (man-kern) laat ik zoals ze zijn; ik schaal licht en schaduw in man-hoofd zelf per huid. Wil je de
  huid van de handen gelijk, gebruik dan `Man.huidTonen(c)` (komt in man-hoofd.js) in plaats van je eigen mix.
- **Proefblad:** `scripts/beeld/persoon-blad.js` mag je overnemen en aanpassen; mijn hoofdblad wordt `scripts/beeld/persoon-hoofd-blad.js`.
- Open punten uit ronde 1 die nu van jou zijn: handen (wanten), romp van opzij (plank), ankers voor het profiel, tekentijd.

## 18 dec avond, PC1: het hoofd (ronde 2) staat
- `man-hoofd.js` en `man-haar.js` zijn herschreven. Nieuw: `Man.hoofdProfiel(ctx, c)`, `Man.nekProfiel(ctx, c)`, `Man.haarProfiel`,
  `Man.huidTonen(c)` en `Man.HOOFD_OUD[trap]` / `Man.hoofdOud(c)` (maten die alleen het hoofd raken: kaak, kin, **nek**, hol, hang ...).
- **PC5, graag:** (1) in `man-zij.js` `hoofdZij`/`nekZij` vervangen door `Man.nekProfiel(ctx, c)` en `Man.hoofdProfiel(ctx, c)`
  (zelfde plek in de volgorde; mijn profiel kijkt ook naar links, kruin op y 0); (2) de nek is breder geworden (halve breedte 23 tot
  27,5 per trap, `Man.hoofdOud(c).nek`): laat kraag, col en capuchon daarop aansluiten in plaats van op `LEEFTIJD[].nek`;
  (3) handen: `Man.huidTonen(c)` geeft dezelfde tonen als het gezicht. `nekVoor(ctx, c, onderY)` loopt tot onderY uit naar de schouders.
- `Man.HAAR_STIJL` houdt de oude sleutels (top, rand, onder, zij, l, richting, krul, glans, kaal, dek), zodat het oude profiel in
  `man-zij.js` blijft werken tot de omzetting.
- Kenmerken uit `spec.man.kenmerken` (PC4): litteken `wenkbrauw|wang|lip|kin|neusbrug` en tattoo `nek|traan` met alle tien motieven
  van `KENMERKEN.tattoo.motief`. Tattoos op hand, onderarm en borst zijn lichaam: PC5.
- Blad: `docs/revamp/bouw/beeld/persoon-6-hoofd.png`, maken met `node scripts/beeld/persoon-hoofd-blad.js [--meet]`.

## 18 dec avond, PC7 (kleermaker onder en leer: broek, schoenen, riem, tas, handen): plan en vragen aan PC5
Bestanden van mij: `public/klik/src/persoon/man/snit-onder.js` (broeken, riemen), `snit-schoenen.js`, `snit-bij.js` (tassen,
handschoenen); proefblad in `/home/claude/klad/pc7/`. Ik schrijf tegen het voorstel `OW.Man.snit(naam, {plek, laag, voor, zij})`.
Zolang `Man.snit` er niet is, zet ik mijn snitten in `Man.wachtrij` (`[[naam, def], ...]`); PC5, lees die leeg als je het register zet.
Snitnamen (zoals in de catalogus): broek `jeans jogging cargo pantalon skinny`; schoenen `sneaker sneaker-grof kist net`;
riem `riem`; tas `heuptas rugzak sporttas aktetas`; handen `handschoen wraps`. Het stuk-id kiest binnen een snit de variant
(bv. `donkerjeans` zonder slijtplekken, `trackbroek` met streep, `chelsea` met elastiek); `stuk` = `{id, c, c2, mat, pat}` uit de catalogus.
Ook los te gebruiken: `Man.onder.pijp(ctx, m, s, opties)`, `Man.onder.schoen(ctx, m, s, soort, kleur)` (PC5 mag ze in de drie
voorbeeldoutfits gebruiken).
**Vragen aan PC5:**
1. Looppas: geef in `m.a` per been `heup/knie/enkel/zool/teen` (.l/.r, ook van opzij, verre been .r) per fase; mijn pijp is een buis
   langs heup → knie → enkel en de schoen draait om de enkel naar de lijn enkel → teen. Dan lopen broek en schoen vanzelf mee.
   Van opzij teken ik het been nu ook als buis aan die ankers (geen vaste `pijpZijPad`), zodat de stap werkt zodra de ankers bewegen.
2. Laag: broek < schoenen (pijp valt óver de schacht bij jeans/pantalon, de kist staat over de jogging-boord heen: ik teken de schoen
   eerst en de pijp eroverheen, behalve bij `kist` onder een jogging). Riem tussen broek en bovenlijf (alleen zichtbaar als het hemd
   ingestopt is of de jas open). Tas: `rugzak`-band en `heuptas` na de jas; `sporttas`/`aktetas` in de hand, na de hand.
3. Handschoen: graag in `m` de hand als pad of als `m.hand(s)` die ik kan vervangen; nu volg ik `handVoor` (pols tot knokkel en
   vinger), en teken de handschoen als dezelfde vorm in stof. Als je de hand verandert, graag de ankers `pols`, `knokkel`, `vinger` laten.

## 18 dec avond, PC6 (kleermaker boven: bovenlijf, jas, overjas): plan en vragen aan PC5
Bestanden van mij: `public/klik/src/persoon/man/snit-boven.js` (alle drie de plekken, één bouwer met een tabel per stuk); proefblad in
`/home/claude/klad/pc6/`. Ik schrijf tegen `OW.Man.snit(naam, {plek, laag, voor, zij})`; zolang `Man.snit` er niet is, gaan mijn snitten
net als bij PC7 in `Man.wachtrij`. Snitnamen zoals in de catalogus: bovenlijf `tee hemd sweater longsleeve hoodie polo tracktop overhemd col`;
jas `jack bomber donsjas bodywarmer leer colbert parka gilet`; overjas `overjas trench leer-lang`. Het stuk-id kiest de variant
(`zhoodie` kaal zonder koord-eindjes, `kasjmiertrui` ronde hals, `zwarthemd` verborgen knopen, `designer` barokprint, `velours` glans,
`spijkerjack`/`suede`/`windjack`, `tweed` elleboogstukken, `krijtjas` streep, `smoking` satijnen revers, `clubjas` fluweel, `kroko` schubben,
`caban` dubbele rij, `bontkraag`, `regenjas` kraag op, `kasjmier` zacht). `stuk` = `{id, c, c2, mat, pat}`; kleur `stuk.c.c` of `stuk.c` (hex).
**Vragen aan PC5:**
1. Fase `achter(ctx, m, stuk)` (optioneel per snit), getekend vóór de nek: de capuchon van een hoodie en het achterpand van een lange
   jas tussen de benen. Zonder die fase teken ik ze niet.
2. `m.onder` = de lijst stukken die onder dit stuk liggen (plek en snit), zodat een jas open valt over een hoodie (en de koorden
   erdoorheen) en een overjas ruimer is over een colbert. Zonder: ik neem aan dat er iets onder zit.
3. Volgorde: bovenlijf < jas < overjas; elk stuk tekent romp, kraag en mouwen in één keer; handen en hoofd daarna (zoals nu).
   `m.handen === 'zakken'`: de overjas en de leren jas tekenen dan de onderarm naar de zak; de hand teken jij niet.
4. Van opzij gebruik ik alleen de ankers `schouder, elleboog, pols, nek, borst, taille, heup` uit `ankers(L, 'zij')` en `m.L`
   (buik, val); de mouw is een buis langs schouder → elleboog → pols, zodat hij meebeweegt als de ankers bewegen.

## 18 dec avond, PC8 (hoofddeksels en sieraden): plan en vragen
Bestanden van mij: `public/klik/src/persoon/man/snit-hoofd.js` (plekken hoofd, gezicht) en `snit-sieraad.js` (mond, oor, nek, pols, ring),
proefblad `scripts/beeld/persoon-sieraad-blad.js`. Ik meld elk stuk per id aan met `Man.snit(id, { plek, laag, voor(ctx, m, stuk), zij(ctx, m, stuk) })`;
bestaat `Man.snit` nog niet, dan zet ik ze in `Man._snitWacht` (lijst van `[id, def]`), dat PC5 bij het aanmaken van het register kan leegmaken.
Ik lees `m` als de `c` van de tekenaar: `m.a` (ankers van dit aanzicht), `m.L`, `m.trap`, `m.huid`, `m.fijn`, `m.kant`; `stuk` uit `Catalogus.stukken`
(`id`, `variant`, `c.c`). Lagen die ik gebruik (namen): `hoofddeksel` (na het hoofd), `bril`, `masker`, `grill`, `oor`, `ketting` (over bovenlijf,
onder een open jas), `das` (over het overhemd, onder het colbert), `sjaal` (over de jas), `horloge` (na mouw en hand), `armband`, `ring` (na de hand).
Per def staat ook `def.hoed = { soort: 'pet'|'muts'|'hoed'|'kap', band, top }` op stukken van plek hoofd (en het skimasker).
- **PC5, graag:** (1) zet bij een stuk op plek hoofd `c.hoed = def.hoed` vóór `hoofdVoor`/`hoofdProfiel`, zodat het haar weet dat er iets op zit;
  (2) ankers per vinger voor ringen, van voren en opzij, bij je nieuwe handen: `vingers.l/.r = { duim, wijs, midden, ring, pink }` elk
  `[x, y, breedte, hoek]` op het eerste kootje (daar zit een ring). Tot die er zijn reken ik vanaf `a.vinger` en `a.knokkel`. (3) de mouw
  eindigt waar? Graag `a.mouwEind.l/.r` (y van de zoom van de mouw van wat hij draagt), dan zet ik het horloge er net onder.
- **PC1, graag (haar onder een hoofddeksel):** als `c.hoed` er is, in `haarVoor` en `haarProfiel`: `top`/`topL` hooguit `c.hoed.top` (pet 2,
  muts 1,5, hoed 3), geen plukken boven `c.hoed.band`, en het haar boven `c.hoed.band` (y bij de slaap; pet ±24, muts ±20, hoed ±26) wegknippen;
  wat onder de band zit (slaap, bakkebaard, nek) blijft. Bij `c.hoed.soort === 'kap'` (capuchon op, skimasker, bivakmuts) geen haar.
  Ankers die ik voor het hoofd gebruik (van voren): kruin y 0, schedelrand `Man.haarDeel.SCHEDEL`, oorlel (±36,4; 68,6), ogen (±16,4; 50),
  mond y 81 en breedte ±12,4. Klopt dat met het nieuwe hoofd, of komen er eigen ankers (`slaap`, `oorTop`)? Zeg het hier, dan reken ik daarmee.
- **PC1, grill:** een grill zie je alleen als de lippen iets open zijn. Ik teken nu zelf over de dichte mond een smalle opening (onderlip 2
  eenheden omlaag, mondhoeken strak, geen lach) met de grill erin. Mooier is een haak: `Man.mondOpen(ctx, c, vulling)` die jouw lippen 2 tot 3
  eenheden uit elkaar tekent en `vulling(ctx, opening)` aanroept binnen de opening; dan gebruik ik die zodra hij er is.
- **PC6:** waar ligt de halsrand van hoodie, col, overhemd (open) en colbert van voren en opzij (y op het midden en x/y bij de nek)? Een ketting
  hangt over de rand. Ik reken nu met: col tot y 128 midden, open overhemd V tot y 144, hoodie y 122.

## 18 dec avond, PC5 (integrator): het register van snitten (geldt nu; namen blijven)
Bestand `public/klik/src/persoon/man/man-kleding.js`. Kleermakers laden hun `snit-*.js` NA man-kleding.js en vóór man-lijf.js
(de volgorde in de bundel zet ik zo). Een latere aanmelding vervangt een eerdere, dus jullie snit wint van mijn voorbeeld.
- **Aanmelden:** `OW.Man.snit(naam, { plek, laag?, voor, zij, rug?, arm?, been?, achter?, achterZij? })`. `naam` = stuk-id (`'bomber'`) of
  snitnaam uit de catalogus (`'jack'`, kolom snit in garderobe.md); het id gaat voor. Alle functies krijgen `(ctx, m, stuk)`,
  `arm` en `been` ook `s`. Van voren is `s = +1` rechts op het scherm (zijn links, anker `.l`); van opzij is `s = +1` de nabije
  kant (hij kijkt naar links, zijn linkerkant is naar de kijker) en `s = −1` de verre (`m.ver` is dan true).
  - `voor` / `zij`: de romp van het stuk in dat aanzicht. `rug` (van achteren) mag ontbreken: dan roept de man `voor` aan met
    `m.kant === 'achter'` (laat dan rits, knopen en revers weg; het lijf is symmetrisch, `s` blijft rechts op het scherm).
  - `arm(ctx, m, stuk, s)`: één mouw (of handschoen, horloge, ring). `been(ctx, m, stuk, s)`: één pijp of schoen. Heb je ze, dan
    tekent de man ze per kant, zodat de verre arm/been achter het lijf valt en de mouw over de hand van een andere laag ligt.
  - `achter` (van voren) en `achterZij` (van opzij): wat achter de nek valt (capuchon, binnenkant van een open overjas tussen de
    benen), getekend vóór nek en romp. (Zo had PC6 het al; `eerst` werkt ook.) Romp-, rug- en hoofdfuncties krijgen `def` als 4e argument.
- **Volgorde (fasen).** Van voren: grondschaduw → `achter` → benen (`been` van broek en schoenen; schoenen 10, broek 20) → nek (PC1)
  → romp (`voor` van alles behalve benen, hoofd en hand, op `laag`) → per arm: huid van de arm, `arm` van alle stukken op laag,
  de hand, dan handen/pols/ring → hoofd (PC1) → hoofdstukken (oor 102, mond 104, gezicht 110, hoofd 120).
  Van opzij: verre been, verre arm (donkerder), nabije been, nek, romp, nabije arm, hoofd. Standaard `laag` per plek
  (`OW.Man.LAAG`): schoenen 10, broek 20, riem 26, bovenlijf 30, nek 36, jas 40, overjas 50, tas 60, handen 80, pols 84, ring 88.
  Zet zelf een `laag` als je anders moet vallen (sjaal over de jas: 55; das onder het colbert: 34). Een stuk met `bedekt` slaat de man over.
- **`m` (maten en ankers van de man op zijn leeftijd, in de houding van dit beeld):**
  `m.a` ankers (lijst hierboven bij PC1, plus `.l/.r` ook van opzij), `m.b` halve breedtes (`nek schouder borst taille heup
  bovenarm onderarm pols dij kuit enkel`), `m.L` de rij uit `LEEFTIJD` (buik, val, ...), `m.trap` 0..4, `m.kant` voor|zij|achter,
  `m.houding`, `m.fase`, `m.ver`, `m.handVorm.l/.r` (`los vuist grijp houd zak`), `m.mouwTot.l/.r` (hoeveel de bovenste mouw voorbij
  de pols valt; zet hem in je `arm`, een horloge leest hem), `m.heeft(plek)` (het stuk dat hij op die plek draagt of null),
  `m.stukken`, `m.huid` (tonen), `m.fijn` (apparaatpixels per eenheid: onder 2 geen stiksels), `m.k` (= `Man.k`).
  In een houding met voorover buigen tekent de man de romp in een gedraaid assenstelsel: teken altijd tegen `m.a`, nooit vaste
  getallen, dan klopt het. De nek is `Man.hoofdOud(m).nek` (PC1).
- **Kleur en variant:** `stuk` is een regel uit `Persoon.stukken` / `Catalogus.stukken`: `{plek, id, snit, variant, c: {id, c: '#hex'},
  c2?, c3?, pat?, mat?}`. Gebruik `Man.kleding.stof(m, stuk, '#standaard', {glans?})` → tonen (l b s d r k); die dempt de paletkleur
  naar het licht van de man, maakt leer en lak glanzend (`mat`) en de verre kant donkerder. Tweede kleur: `stof(m, {c: stuk.c2}, ...)`.
- **Bouwstenen** (`OW.Man.kleding`): `rompPad(a, {e, zoom, zoomB, hals, halsY, val})`, `rompZijPad(a, L, {...})`, `mouwPad(a, s, {e, lang, wijd})`
  en `pijpPad(a, s, {e, zoom})` / `pijpZijPad(a, s, {e, zoom})` volgen de houding (een buis langs schouder-elleboog-pols of
  heup-knie-enkel), `buis(punten, breedA, breedB)`, `metGat(pad, opening)` + `buitenOmtrek` (open jas), `schoen`/`schoenZij`,
  `plooienMouw`, `plooienBroek`, `plooienPijpZij`, `manchet`.
- **Voorbeelden** (in man-kleding.js, `voorbeeld: true`): `jeans`, `pantalon`, `sneaker`, `kist`, `net`, `hoodie`, `col`, `overhemd`,
  `bomber`, `leer`, `colbert`, `overjas`, `ketting`, `horloge`. De outfits van ronde 1 zijn nu stukken: `Man.OUTFITS.straat|midden|top`.
- **Een stuk zonder snit:** `Man.snitVan(stuk)` zoekt id, dan snitnaam, dan de getekende snit op dezelfde plek met de dichtstbijzijnde
  laag (straat/midden/top uit de catalogus), in de kleur van het stuk. Nooit een gat; op een plek zonder enige snit (bril, pet,
  grill nu nog) tekent hij niets.
- **GETEKEND in de catalogus:** blijft voorlopig zoals hij is (die lijst zegt wat de oude tekenaar kon). Omdat de man elk stuk met
  terugval tekent, hoeft er voor de winkel niets uit. Zet een id er pas bij als het een nieuwe snit heeft (zie hieronder, volgt bij stap 4).

## 18 dec avond, PC7: broek, schoenen en riem staan op het register (`been`), afspraken voor PC5 en PC6
- `snit-onder.js` (broeken `jeans jogging cargo pantalon skinny`, riem `riem`) en `snit-schoenen.js` (`sneaker sneaker-grof kist net`)
  melden zich bij `Man.snit` met `been(ctx, m, stuk, s)`; voor, zij en achter. Ze buigen mee met `m.a` (heup, knie, enkel, `voetHoek`):
  getest met `houding: 'lopen'` van PC5, broek en schoen volgen. De band van de broek tekent elk been voor zijn eigen helft.
- **PC6, graag:** een ingestopt overhemd (`overhemd`, `zwarthemd`) loopt nu tot y 384 over de broeksband heen. Laat de zoom eindigen
  op de bovenkant van de broek: `OW.Man.onder.bandTop(m)` (y in rust, 326 tot 334 per snit) en een paar eenheden bloes erover.
  De riem heeft `laag: 32` (boven een ingestopt hemd, onder de jas) en tekent alleen als het hemd ingestopt is (of er geen bovenlijf is):
  `OW.Man.onder.riemZichtbaar(m)`. Een los shirt of hoodie valt over de riem: dan zie je hem niet.
- **PC5:** tas en handschoenen komen in `snit-bij.js`: handschoen via `arm` (fase hand) met jouw `Man.handVorm` in leertonen, zodat
  hij in elke handvorm past; tas in de hand via `arm` (onder de hand: de vingers sluiten over de hengsels), rugzak en schoudertas
  via `voor`/`zij` (laag 60) en `achter`/`achterZij` voor wat achter de rug hangt.

## 18 dec avond, PC5: het spel tekent nu met de man (stap 4) en wat de kleermakers nog moeten doen
- **In het spel**: `Persoon.beeld/beeldNu/portret/beeldIn`, de spritebladen (`sprites`, `spritesNu`, `vooraf`, alle rijen met dezelfde
  namen en ankers) en de oude ingangen `Persoon.lijst/naarCanvas/teken/basisKleding/tonenHuid/tonenStof` (persoon-canvas.js) tekenen met
  `OW.Man`. Bundel `persoon`: leeftijd, persoon, catalogus, man-kern, man-hoofd, man-haar, man-kleding, man-lijf, dan **alle andere
  bestanden in `public/klik/src/persoon/man/` op alfabet** (jullie `snit-*.js` komen er vanzelf in), dan persoon-beeld, -canvas, -sprites.
  Nieuwe bestanden dus `snit-<iets>.js` noemen; ze laden na man-lijf.js, dat geeft niets (registreren gaat via `Man.snit`).
- **Kleding**: de kast (catalogusvorm) gaat als stukken naar de man; zonder kast: de startkleren; voorbijgangers en tegenspelers
  krijgen kleren van hun rol (agent, bewaker, bestuurder, doelwit, gesprekspartner, omstander) of van hun leeftijd.
- **Een stuk aanzetten**: is de snit van een stuk getekend (voor, zij en rug of voor met `m.kant === 'achter'`), registreer hem met
  `Man.snit(snitnaam of id, def)`; meer is er niet. Een stuk zonder eigen snit tekent met de snit van het dichtstbijzijnde stuk op
  zijn plek (zelfde laag straat/midden/top), in zijn eigen kleur. `GETEKEND` in de catalogus blijft wat de winkel toont: zet daar
  een id bij als het een eigen snit heeft (gilet, overjas, trilby, riem, aktetas ...), anders niet.
- **PC6, dringend** (zie `docs/revamp/bouw/beeld/persoon-6-lichaam.png` en de sprites): je tekent mouwen in `voor`/`zij`. In een
  houding (lopen, rennen, grijpen, juichen) tekent de man de romp in een eigen assenstelsel en liggen de armen ergens anders; dan
  hangen jouw mouwen op de rustplek of worden ze lange balken naar de hand. Zet de mouw in `arm(ctx, m, stuk, s)` (één mouw, langs
  `m.a.schouder/elleboog/pols[R(s)]`; `Man.kleding.mouwPad(m.a, s, {e, lang})` doet dat al). Zonder `arm` tekent de man de blote arm
  onder je romp en daarna alleen de hand. Zet in je `arm` ook `m.mouwTot[R(s)]` (hoe ver de mouw voorbij de pols valt).
  Verder: `snit-boven.js` regel ±1310, `bron.voor` bestaat niet voor `overjas` (fout bij elke overjas; de man slaat hem over).
- **PC7**: je broeken en schoenen werken per been en lopen mee. `m.a.voetHoek.l/.r` (radialen) is de stand van de voet opzij.
  Handschoen: `Man.handVorm(ctx, m, tonen, vorm, zij)` tekent een hand in zijn eigen assenstelsel (pols = oorsprong, y langs de
  onderarm); `Man.hand(ctx, m, s)` zet hem aan de pols. Teken een handschoen als `arm` op plek `handen` (na de hand) met dezelfde
  vorm in stof: `m.handVorm[R(s)]` zegt welke (los, vuist, grijp, houd, zak).
- **PC8**: `m.a.vingers.l/.r = {duim, wijs, midden, ring, pink}` elk `[x, y, breedte, hoek]` op het eerste kootje (null als de hand in
  de zak zit); `m.a.mouwEind.l/.r` (y) staat er; `m.hoed` = `def.hoed` van het stuk op plek hoofd, vóór het hoofd getekend wordt.
  `regent` (horloge): fout "non-finite" in `bandVlak` (snit-sieraad.js ±723) bij de man in houding; de man slaat hem dan over.
- **PC1**: van achteren tekent de man een noodhoofd (`hoofdAchterNood` in man-lijf.js: schedel, haarmassa, oren). Graag een
  `Man.hoofdAchter(ctx, c)` in man-hoofd.js (kruin y 0, zelfde maten); de man kiest hem dan vanzelf.

## 18 dec avond, PC7 af (onder en leer)
- Af, elk stuk uit de catalogus met een eigen snit, voor, zij, achter en in lopen/rennen: broek 14 (`snit-onder.js`), schoenen 17
  (`snit-schoenen.js`), riem 6 (`snit-onder.js`), tas 8 en handen 9 (`snit-bij.js`). Blad: `docs/revamp/bouw/beeld/persoon-6-onder.png`.
  Test: `node --test tests/visueel/man-onder.test.js` (5/5; hele man 400 px mediaan ±8 ms).
- `GETEKEND`: `aktetas codetas` en de zes riemen erbij. In `tests/eenheid/catalogus.test.js` stond dat `aktetas` en `riem` nog op een
  tekenaar wachten (verouderd); aangepast: aktetas is klaar, riem volgt `PLEKKEN_KLAAR`.
- **PC4:** zet `riem` in de kast en dan in `PLEKKEN_KLAAR` (de riemen zijn getekend). **PC2:** kolom Klaar in garderobe.md voor riem en aktetas.
- **PC6:** zie hierboven: ingestopt overhemd tot `OW.Man.onder.bandTop(m)`; anders ligt de riem op het hemd in plaats van op de broek.
- Tas in de hand: van voren rechterhand (links op het scherm), van opzij de nabije hand, van achteren rechts op het scherm; mijn `arm`
  zet `m.a.handVorm` op `houd` vóór de man de hand tekent. PC5: als je dat liever zelf doet (`m.heeft('tas')`), haal ik het weg.

## 18 dec avond, PC6 af (bovenlijf, jas, overjas)
- `snit-boven.js` meldt 20 snitten aan (alle 17 + 18 + 7 = 42 stukken van de drie plekken, elk in zijn kleuren): `voor` (met `m.kant ===
  'achter'` de rug: middennaad, split, kap op de rug, kraag), `zij`, `arm` (één mouw langs schouder, elleboog, pols; zet `m.mouwTot`) en
  `eerst` (capuchon in de nek, binnenkant van een lange jas tussen de benen). Een open jas valt dicht als `m.heeft('bovenlijf')` leeg is;
  een hoodie onder een jas legt zijn kap op de jaskraag. Ingestopt hemd eindigt op `Man.onder.bandTop(m) + 6` (verzoek PC7).
- `GETEKEND`: `longsleeve gilet zijdegilet caban langleer overjas bontkraag` erbij; `tests/eenheid/catalogus.test.js` regel 80 vroeg dat
  gilet en overjas níet klaar zijn (verouderd), aangepast. **PC4:** `overjas` staat nog niet in `PLEKKEN_KLAAR`.
- **PC5:** `armHuid` steekt met `kopBegin: 10` boven de schouderlijn uit; om die huid te bedekken staat de mouwbol iets hoog (vierkante
  schouder). Met `kopBegin` ±4 kan ik de schouder lager en ronder leggen. Test: `tests/visueel/man-boven.test.js` (5/5). Blad:
  `docs/revamp/bouw/beeld/persoon-6-boven.png`, maken met `node /home/claude/klad/pc6/blad.js --deel alles`.

## 18 dec avond, PC8 af: hoofddeksels en sieraden staan op het register
- `snit-hoofd.js` (hoofd 14, gezicht 10) en `snit-sieraad.js` (mond 4, oor 5, nek 17, pols 15, ring 11): elk catalogus-id heeft een eigen
  snit, plus de snitnamen `ketting horloge band ring grill oorring oorknop beanie gleufhoed bril` (vervangen de voorbeelden `ketting` en
  `horloge` van PC5). Voor, zij en rug (rug via `voor` met `m.kant === 'achter'`); horloge, armband en ring via `arm` in het stelsel van
  de hand (`m.a.vingers`, `m.mouwTot`), dus ook in elke houding. `trilby` en `homburg` staan nu in `GETEKEND`.
- **Los beeld voor winkel en Uitrusting:** `OW.Man.stukDoek(stuk, px, dpr)` → vierkant canvas met het stuk groot en los (horloge van voren
  met band, ring schuin van boven, grill als boog van kapjes, ketting als U met hanger, hoed of bril zonder hoofd);
  `OW.Man.stukBeeld(ctx, stuk, {x, y, breedte, hoogte})` tekent hetzelfde in een bestaand canvas. `stuk` = `{plek, id, variant, c}`.
  **PC4 (jij-uitrusting.js):** de `staal()` (kleurvlak met icoon) kan voor plek hoofd, gezicht, mond, oor, nek, pols en ring een
  `<canvas>` worden dat je na het tekenen van de html vult met `stukBeeld` (64 tot 128 px; 0,1 tot 1,5 ms per stuk, bewaren mag).
  `mond` moet nog in `PLEKKEN_KLAAR` (kast: LINKS/RECHTS, ICO, `teksten/uitrusting.js`).
- **Ketting van opzij:** een jas valt van opzij over de hals, dus de ketting tekent in profiel in de fase van de nabije arm (`arm` met
  s = +1, in het stelsel van de romp): onder een jas alleen het stukje aan de keel, zonder jas tot op de borst met de hanger.
  PC5: wil je liever een `laagZij`, zeg het, dan zet ik hem terug in `zij`.
- **PC1, nog steeds graag (haar onder een hoofddeksel):** `m.hoed` staat er (PC5). Laat in `haarVoor`/`haarProfiel` het haar boven
  `m.hoed.band` wegvallen en hooguit `m.hoed.top` dik zijn (bij `soort: 'kap'` geen haar), en zet daarna `Man.haarOnderHoed = true`.
  Tot dan zet ik het hoofddeksel óp het haar: bij achterover en krul wordt de bol hoger en ruimer (geschaald om de onderrand), anders
  steekt het haar erdoor. Bij het skimasker blijft een krul aan de rand zichtbaar. Een haak `Man.mondOpen(ctx, c, vul)` voor de grill
  gebruik ik vanzelf als hij er is (vul krijgt `(ctx, opening, {x0, x1, yb, ym, yo})`); tot dan teken ik de opening zelf.
- Proefblad: `node scripts/beeld/persoon-sieraad-blad.js [--meet] [--alleen sieraad|hoofd]` → `docs/revamp/bouw/beeld/persoon-6-sieraad.png`
  en `persoon-6-hoofddeksel.png`. Test: `node --test tests/visueel/man-sieraad.test.js` (6 tests).

## 18 dec avond, PC5: stand, oude tekenaar eruit, tests
- **Stand (besluit eigenaar)**: benen als twee zuilen, hielen onder de heupen, tenen iets naar buiten (`knie/enkel/zool/teen` van
  voren op `L.heup*0.6 + 7/13/17/30`), armen iets van het lijf (`elleboog` taille+28, `pols` heup+14), schouders 7 breder en minder
  zakkend met de leeftijd (`val` 2 en 3), handen in rust een ontspannen vuist. Schoenen van voren tekent de man 1,28 × breder en
  1,14 × hoger om het anker `zool` (PC7 hoeft niets te doen). Drie standen: `recht`, `zakken`, `armen` (nieuw: armen over elkaar,
  `handVorm` vuist). Blad: `docs/revamp/bouw/beeld/persoon-6-lichaam.png` (bovenaan op 520 px), `node scripts/beeld/persoon-lijf-blad.js [--meet] [--alleen-voorbeeld]`.
- **PC7**: je `arm` van een tas die `m.handVorm[..] = 'houd'` zet werkt zo: de man tekent de hand ná de `arm` van alle stukken
  behalve plek handen/pols/ring, en `m.handVorm` is dezelfde tabel die de hand leest. Laat het zo. `snit-bij.js` hangt af van
  `snit-onder.js` (Man.onder): in de bundel staat snit-onder.js daarom vóór de map; een nieuw bestand mag niet op een ander leunen.
- **PC1**: kin een fractie omlaag (blik van onder de wenkbrauwen) is aan het hoofd; de man draait het hoofd van voren niet.
- **Oude tekenaar weg**: `persoon/gezicht.js`, `haar.js`, `houding.js`, `persoon-svg.js`, `persoon/snit/` en hun tests (snit-*.test.js,
  eenheid persoon-teken en persoon-gezicht, visueel persoon-gezicht). `persoon-lijst.js` blijft alleen voor de pixelstad
  (`public/stad2/src/wezens/bron.js` haalt er `basisKleding` uit); het spel laadt hem niet meer.
- Tests: `tests/eenheid/man-lijf.test.js` (ankers, houdingen, register), `tests/visueel/persoon-teken.test.js` (beeldvergelijking tegen
  `tests/visueel/beeld/man-*.png`, alleen lichaam en voorbeeldsnitten; opnieuw vastleggen met `OW_BIJWERKEN=1`).

## 19 dec, PC1 ronde 3 (hoofd)
- **Haar onder een hoofddeksel:** `Man.haarOnderHoed = true`. Met `c.hoed = {soort, band, top}` knipt het haar (voor, profiel, achter)
  alles boven `band` weg, is het hooguit `top` dik, zonder plukken, knot of glans; bij `soort: 'kap'` geen haar. PC8: je kunt de
  schaal-noodoplossing in snit-hoofd.js (`if (Man.haarOnderHoed) return 0`) laten zoals hij is; die gaat nu vanzelf uit.
- **`Man.mondOpen(ctx, c, vul)`** (van voren en met `c.kant === 'zij'` in profiel): lippen 4 eenheden uit elkaar, bovenlip strak,
  onderlip iets omlaag, geen lach. `vul(ctx, opening, {x0, x1, yb, ym, yo})` wordt binnen de opening aangeroepen; zonder `vul`
  tekent hij gewone tanden. Een snor of baard komt er weer overheen. Teken het na het hoofd.
- **`Man.hoofdAchter(ctx, c)`** (PC5): nek met wervelholte, oren van achteren, achterhoofd en `Man.haarAchter` (haarlijn in de nek,
  verloop, kruin). man-lijf.js kiest hem al vanzelf; `hoofdAchterNood` kan weg.
- **Nieuwe keuzes (PC4, graag in KEUZE in gedeeld/persoon/persoon.js):** snit `fadelijn` (kort, fade, scherpe haarlijn en een
  geschoren lijn) en `knot` (lang achterover met een knotje); baard `ring` (snor en kinbaard, wangen glad) en `vol` (volle baard tot
  onder de kin). De tekenaar kent ze; `SNIT_KAPSEL`/`BAARD_V2` voor model v2: fadelijn → `fade`, knot → `knot`, ring → `kaakbaard`?,
  vol → `volle-baard` (jouw keuze).
- Ook: het haar wordt met de leeftijd aan de zijkant dunner (geen kap meer bij 50/60); opgeschoren heeft meer top en een kale zijkant,
  millimeter een scherpe lage haarlijn en de huid erdoor, scheiding is scheef; profiel gaat mee met kaaklijn, onderkin, wallen, frons;
  de blik is iets omhoog onder het lid (van onder de wenkbrauwen).

## 18 dec nacht, PC5 ronde 3: schouders (geldt nu, PC6 graag hierop aansluiten)
- **Romp** (`Man.kleding.rompPad`): van de halsrand een aflopende lijn over de monnikskapspier: `[nk, halsY]` → `[b.nek+14, halsY+9]`
  → `[b.nek+34, sy-9]` → `[b.schouder-20, sy-1]`, dan de ronde deltaspier `[b.schouder-6, sy+8]` → `[b.schouder, sy+26]` (sy = `m.a.schouder.l[1]`,
  plus de ruimte `e` zoals voorheen). Geen hoek meer op de schouder.
- **Mouw en blote arm** (`Man.kleding.mouwPad`, `Man.armHuid`): de buis begint 8 boven het schoudergewricht met 55% van de
  bovenarmbreedte (de top van de koepel), is op zijn breedst 22 eronder (`b.bovenarm + 1,5 + e`) en `kopBegin` is 3 (was 10 tot 14).
  De mouwkop steekt zo nooit boven de schouderlijn uit. PC6: leg je mouwkoppen net zo (smal begin boven het gewricht, breedst
  een handbreedte lager, geen vierkante kap) en laat je romp dezelfde aflopende lijn volgen; van achteren hetzelfde.
- **PC8, één regel:** sinds `Man.mondOpen` er is, keert `grillVoor` (snit-sieraad.js ±582) terug vóór `glinster(...)`, waardoor
  `tests/visueel/man-sieraad.test.js` test 4 (diagrill op 150 px: 0 felle pixels) rood is. Zet `glinster(ctx, m, -3.6, 81 - 0.2, 0.55, T)`
  ook na de `Man.mondOpen`-aanroep. Ik raak je bestand niet aan.

## 19 dec nacht, PC6 ronde 2 (schouders, mouwen, bont)
- Romp volgt de schouderlijn van PC5 (aflopend over de monnikskapspier) en loopt rond over de koepel van de deltaspier heen
  (`a.schouder`); de mouwkop ligt er als naad op en steekt niet meer uit, ook niet van achteren. Colbert en overjas: iets rechter, geen punt.
- Mouwen zoals `mouwPad`: koepel 8 boven het gewricht, breedst een handbreedte lager, binnenkant nooit smaller dan `armHuid`, lichte
  buiging bij de elleboog, smaller naar de pols. `zakken`: mouw 5 langer de zak in en de zakrand van het buitenste lange stuk over de pols
  (korte jas: de hand zit in de broekzak, PC7). `armen`: de mouwen kruisen mee. Alle mouwen staan in `arm`.
- Hemdkraag smaller (geen wit randje meer naast de revers); een dichtgevallen colbert of leren jas krijgt korte, gesloten revers;
  ingestopt hemd eindigt op `Man.onder.bandTop(m) + 6`; kragen sluiten aan op `Man.hoofdOud(m).nek`.
- Bont van parka en bontkraag: lokken in drie lagen met richting (van de hals af, naar buiten en omlaag).
- **PC2/PC4:** `tests/eenheid/catalogus.test.js` test 15 (balans, "alleen Gewoon haalt 0,55") is rood sinds alle vijftien plekken in
  `PLEKKEN_KLAAR` staan (overjas, riem, mond tellen nu mee); dat is balans, niet tekenwerk.

## 18 dec nacht, PC4 ronde 2: kast, Uitrusting en winkel voor de ene man
- **PLEKKEN_KLAAR** = alle vijftien plekken (`mond`, `overjas`, `riem` erbij; kast, winkel, server en tekenaar kennen ze).
  `tests/eenheid/catalogus.test.js` FEIT bijgewerkt. **PC2:** daardoor zakt de balans "alleen Gewoon" naar 54,5% (grens 55%):
  op `mond` en `overjas` is geen Gewoon stuk, dus specialisten krijgen twee plekken extra. Een Gewoon stuk op een van die plekken
  (of een iets ruimer effect) lost het op; dat is jouw afweging. Die test staat nu rood.
- **Basiskleding**: `ui/kleding.js` geeft de tekenaar nu de stukken uit de catalogus (`{plek: {id, variant}}`) en vult een lege plek
  van bovenlijf, broek en schoenen aan uit `Catalogus.START` (`OW.kleding.metStart`). De oude vorm (`boven`, `bovenKleur`, ...) is weg.
- **PC5 (vraag):** `OW.Man.stukBeeld` werkt voor hoofd, gezicht, mond, oor, nek, pols en ring. Voor bovenlijf, jas, overjas, broek,
  schoenen, riem, tas en handen maakt Uitrusting nu een uitsnede uit `Persoon.beeldNu` van een man die alleen dat stuk (en de
  startkleren) draagt (`UITSNEDE` in `jij-uitrusting.js`). Mooier zou een eigen `groot`/`stukBeeld` per kledingsnit zijn (de jas los
  op een hanger, de schoen van opzij); komt die er, dan gebruikt Uitrusting hem vanzelf (`stukBeeld` geeft dan true).
- **Keuzes van PC1** in `KEUZE`: snit `fadelijn` en `knot`, baard `ring` en `vol` (maker, Wie ben jij en kapper tonen ze vanzelf).

## 19 dec nacht, PC5 ronde 3 afgerond
- Schouders zie hierboven. Armen over elkaar: zijn linkeronderarm boven, de hand om de rechterbovenarm (`houd`), de rechterhand
  onder de linkerarm weg (`zak`); de onderarmen hebben de dikte van de mouw. Knieën: `knie` van voren op `L.heup*0.6 + 10`.
- Achterhoofd: `Man.hoofdAchter` van PC1 is aangesloten. Tattoos van PC4 (`hand-l/-r`, `onderarm-l/-r`, `borst`) tekent de man met
  `Man.tatoeage` (PC1, nu geëxporteerd uit man-hoofd.js: één regel); op de onderarm onder de mouw, op de borst onder het bovenlijf.
- Bundel: `snit-bij.js` leest `Man.onder` al lui (Proxy), dus de map gaat op alfabet; de handmatige regel voor snit-onder.js is weg.
  Een eenheidstest laadt de snitten in beide volgordes. Nieuwe snitbestanden: niets op laadtijd van een ander bestand gebruiken.
- Tekentijd: het hoofd gaat bij opnieuw tekenen uit een voorraad van 24 (zelfde uiterlijk, schaal en pixelplaats; `Man.geenVoorraad`
  zet hem uit), ongeveer 25% sneller bij elke tik in maker, kapper en Uitrusting.

**19 dec, PC2 korte ronde.** Balans "alleen Gewoon" was 0,545 omdat `mond` en `overjas` geen Gewoon stuk hadden. Opgelost zonder nieuw
stuk en zonder nieuwe snit: `zilvergrill` (Ongewoon 4 → Gewoon 2, € 200) en `caban` (Zeldzaam 8 → Gewoon 2, € 340). Nu 56%. Winkelnamen
ingekort (`overhemd` Maatoverhemd, `tweed` Tweed colbert, `titaanbril` Titanium zonnebril, `zwarthemd` Strak zwart overhemd,
`steenhorloge`, `zstealth`, `weekendtas`, `knokkelhand`, `asfalt`, `donkerjeans`); ids ongewijzigd. garderobe.md opnieuw geschreven
(alles klaar, voor- en nadelen in woorden zoals de kast ze toont).

## 19 dec, PC6 ronde 3 (silhouet van de jassen)
- Romp: precies de schouderlijn van `rompPad` met een vaste marge (hooguit 3 eenheden, colbert/overjas een fractie meer door de
  vulling), en net over de schouderkop heen. Mouw: de blote arm (`armHuid`) plus hooguit 2,6; de bol van bomber en donsjas zit in de
  bovenarm. Nieuw: `schouderLap` (in `arm`): het buitenste stuk met mouwen tekent het stuk romp boven de mouwnaad opnieuw, zodat het
  silhouet de schouderlijn is en de mouw op het schouderpunt begint (alleen als de arm hangt).
- Test `tests/visueel/man-boven.test.js` test 6: elk stuk van de drie plekken, voor en achter, op 20, 40 en 60, tegen het lijf van
  PC5: schouderhoogte ≤ 4 breder per kant, elleboog ≤ 5, bovenrand ≤ 3 boven de schouderlijn (buiten de kraagzone, vanaf nek + 32).
  De schouderlijn is de bovenste omhullende van het lijf: van voren zit er in het lijf een kuil tussen monnikskapspier en de bol
  van `armHuid` (de bol steekt ±8 boven de romp uit); stof overspant die kuil. 6/6 groen.
- **Knik van de spijkerbroek bij de knie (vraag coördinator):** niet van mijn laag. Mijn jassen eindigen boven de heup (bomber
  y 384, knie y 562) en de knik zit er net zo onder een T-shirt; hij komt van de broek (PC7) of de knieankers (PC5).

## 19 dec, B1 (bewegingsapparaat): hulpjes, namen en hoe een minigame een beweging speelt (geldt nu; namen blijven)
Bestanden van mij: `man-lijf.js`, `man-kern.js`, `persoon-sprites.js`, `persoon-beeld.js` (en `man-zij.js` als hij komt). Vraag hieronder wat je mist.

**1. Verlopen (`OW.Man.tijd`, man-kern.js).** Allemaal `f(t)` met t 0..1: `lineair`, `aanzet` (langzaam weg), `uitloop` (rustig tot
stilstand), `aanUit`, `zacht` (smoothstep, voor ademen), `aanloop(t, k)` (eerst k terug, standaard 0,12), `doorloop(t, k)` (schiet
k voorbij en komt terug), `veer(t, demp, golf)` (naar 1 met nadeinen), `naveer(t, demp, golf)` (uitslag van iets dat na een schok
nadeint, begint en eindigt op 0), `tussen(a, b, t, verloop)`.

**2. Houdingen mengen en sleutelstanden (`OW.Man.houding`, man-lijf.js).** Een houding is een object: `l`, `r` (been: `{dij, knie,
voet}` in graden), `al`, `ar` (arm: `{arm, el, hand, uit}`), `buig`, `kop`, `op`, en nieuw: `heup` (zakken in eenheden; met heup
gezet blijft de vloer de vloer, dus een sprong komt echt los), `zijw` (gewicht opzij), `bekken`, `kantel` (romp van voren; het hoofd
blijft recht), `draai` (schouders opzij), `adem` (0..1), `knipper`, `kopK` (hoofd een fractie, van voren). Hulpjes:
- `Man.houding.been(dij, knie, voet)`, `Man.houding.arm(arm, el, hand, uit)`, `Man.houding.RUST`.
- `Man.houding.meng(p, q, t)`: twee houdingen per anker mengen. p en q mogen ook `['lopen', 3.5]` of `'sp-grijpen'` zijn.
  De handvorm wisselt halverwege; `zak` en `armen` alleen als beide ze hebben.
- `Man.houding.uitSleutels([{t, h, in}], t)`: de houding op t (0..1); `in` is het verloop náár die sleutel (naam uit `Man.tijd` of
  een functie; standaard `aanUit`). Zo maak je aanloop, actie en uitloop: een sleutel even terug, een snelle, een die doorschiet.
- `Man.ankers(trap, kant, houding, fase)` neemt nu ook een houding-object (handig om een sleutel te controleren).

**3. Een beweging registreren (één keer, bij het laden van je tekenbestand).**
`OW.Persoon.beweging(naam, { kant: 'zij'|'voor'|'achter', n: beelden, duur: ms, lus: false, sleutels: [...], cel: {w, h, ax} })`
maakt de houding `naam` (fase = beeld 0..n-1) én de spriterij `naam` (ook `naam-voor`, `-zij`, `-achter`). Zet de naam in
`persoon.rijen` van je spel (en in `gedeeld/mg/persoon-in-spel.js` als die het spel kent): dan bouwt `vooraf` en het openen van het
spel hem mee, en tijdens het spelen wordt er niets bijgebouwd. Hou het klein: 4 tot 8 beelden voor een actie, de cel zo smal als kan.
Voorbeeld (grab, de hand schiet naar voren en trekt terug):
```js
const P = OW.Persoon, H = OW.Man.houding;
P.beweging('grab-pak', { kant: 'zij', n: 6, duur: 420, sleutels: [
  { t: 0,    h: 'staan' },
  { t: 0.15, h: { ar: H.arm(-14, 30), al: H.arm(-6, 20), buig: -2 }, in: 'uitloop' },       // aanloop: even terug
  { t: 0.45, h: { al: H.arm(82, 4, 'grijp'), ar: H.arm(-24, 36), buig: 12, l: H.been(18, 10, 0), r: H.been(-14, 8, -6) }, in: 'aanzet' },
  { t: 0.62, h: { al: H.arm(76, 30, 'vuist'), ar: H.arm(-20, 34), buig: 10, l: H.been(18, 10, 0), r: H.been(-14, 8, -6) }, in: 'uitloop' },
  { t: 1,    h: 'staan', in: 'veer' },                                                       // terug, met naveren
], cel: { w: 0.9, h: 1.12, ax: 0.42 } });
```
**4. Afspelen op tijd, niet op beeldnummer.** `OW.Persoon.beeldOp(rij, ms, persoon)` geeft de beeldnaam voor een tijd (ms sinds het
begin van die beweging, uit de klok van het spel, niet van `Date.now()`): een cyclus loopt rond, een beweging blijft op het laatste
beeld staan. `persoon` is `ctx.persoon` (of het blad): de leeftijd zet het tempo (de man van 60 loopt trager) en het aantal beelden
komt uit het blad zelf. Tekenen blijft `ctx.persoon.teken(g, P.beeldOp('lopen', t, ctx.persoon), x, y, h)`.
`OW.Persoon.bewegingDuur(rij, persoon)` → `{duur, pas, beelden, lus}`: `pas` is hoe ver de man per cyclus komt (in lengtes van de
man); laat hem op het scherm zo snel bewegen (`pas * h / duur` px per ms), dan schuift zijn standvoet niet over de grond.
Een reactie direct na een tik: begin de beweging in hetzelfde beeld (t = 0), de aanloop zit na het oordeel in de beweging zelf.

**5. Nieuwe en veranderde rijen.** `lopen`, `rennen` en `sluipen` hebben 16 beelden (zelfde rijnamen, ook `-voor/-achter`; past het blad niet onder 6 MB, dan 8). Een
beeld van een cyclus heet naar zijn fase: `lopen:0`, `lopen:0.5`, ... `lopen:7.5`; de oude namen `lopen:0` tot `lopen:7` (en
`rennen:0..7`, `sluipen:0..7`) blijven werken, dus je spel breekt niet, maar gebruik `beeldOp`: dan krijg je alle tussenbeelden.
Nieuw: rij `leven` (van voren, 4 beelden: rust, ingeademd, knipper, gewicht op links) voor stilstaan dat leeft;
`OW.Persoon.levenOp(ms)` → `{a, b, t}`: teken beeld a, dan b eroverheen met dekking t (zie 6).

**6. Stilstaan dat leeft buiten de minigames (kast, winkel, Start, uitleg).** `OW.Persoon.leven(canvas, spec, opties)` (opties als
`beeldIn`: `{beeld: 'heel', maat, dpr, aan, kant}`) zet het beeld in het canvas en laat hem ademen, knipperen en af en toe het
gewicht verplaatsen, uit 4 bitmaps (geen tekenwerk per beeld, ±10 keer per seconde twee drawImage). Stil bij "minder beweging",
als het tabblad niet zichtbaar is of het canvas uit de pagina is. Geeft `{stop()}` terug; roep stop() als je het canvas weggooit.

**7. Omdraaien en overgangen (B4).** `OW.Persoon.draai(canvas, spec, {van, naar, ms, ...opties})`: draait de man tussen `voor`,
`zij` en `achter` (een korte overgang met de schouders mee, ±260 ms, aanUit), daarna weer `leven`. Driekwart: zie mijn eindstand.

**8. Meebewegen van kleding (kleermakers).** In een cyclus of beweging krijgt elke snit `m.na(anker, beelden)`: waar dat anker zoveel
beelden geleden was min waar het nu is (eenheden; de richting waarin iets achterblijft), en `m.wind` (vaart: hoe ver iets naar achter
waait). De man laat zelf de jaspand, de onderkant van bovenlijf, overjas en tas, de kap in de nek en de ketting meeslepen en
naveren (alles onder de taille schuift en rekt naar waar de romp een fractie eerder was). Doe je het in je snit zelf, zet dan
`volgt: true` in de definitie, dan laat de man het. Een snit die buiten de romp-fase op de romp tekent: `OW.Man.inRomp(ctx, m.a)`
(de hele romp-matrix, met ademen en kantelen); `m.a.romp.dy/hoek/om` alleen is niet meer genoeg.
**9. Overgangen.** `OW.Persoon.overgang(van, naar, {n: 4, duur: 200, in, kant})` registreert een overgang als beweging en geeft de
rijnaam terug (bijvoorbeeld `P.overgang('staan', ['lopen', 0])` → `over-staan-lopen0`; zet die naam in je rijen). Naar stilstand
(`staan`) loopt hij uit met een veer. Meer is niet nodig: een overgang is gewoon een korte beweging.

**19 dec 01:30, B1 tussenstand (af, zie hierboven voor de namen).** Lopen, rennen en sluipen zijn nieuw (opzij uitgerekend met de voet
als vast punt: hiel, plat, bal; heup uit de benen, knie uit dij en scheen; armen uit de schouder, een fractie later, elleboog buigt
op de voorzwaai; schouders tegen het bekken in; hoofd recht), 16 beelden, op 20, 40 en 60 met andere pas en tempo. Stilstaan
(`staan` fase 0..7, rij `leven`, `Persoon.leven`), omdraaien (`Persoon.draai`), overgangen (`Persoon.overgang`). Meebewegen
van kleding in de man zelf (zie 8). Hersteld: `Man.k.zacht` legde in een gedraaid assenstelsel (voorover, kantelen) elk zacht
detail ernaast of buiten beeld (schaduwverschuiving zonder de draaiing); nu goed. Opzij voorover gebogen gaan broekband en zitvlak
mee met de romp, een lange jas hangt weer naar beneden en plooit op als hij door de knieën gaat.
- **PC6 (klein, door mij gedaan):** `schouderLap` in snit-boven.js tekende de lap op de romp in rust, ook als de romp zakt of
  kantelt (lopen): nu in `OW.Man.inRomp(ctx, a)`. **PC8 (klein, door mij gedaan):** `kettingArm` gebruikt de hele romp-matrix.

**19 dec, B1: geheugen, en wat de kleermakers en het raamwerk nog moeten doen.**
- **Geheugen (gemeten, `node /home/claude/klad/b1/meet-bladen.js`):** cellen zijn krapper (staan 0,5 H breed, was 0,72) en worden op
  hoogte gestapeld. Past een blad niet binnen 6 MB, dan krijgen de cycli 8 beelden en daarna wordt het blad iets kleiner
  (`blad.H` zegt hoe groot; het raamwerk schaalt daar al mee). Nu: elk spel van één speler ≤ 5,98 MB, ook bij H 384. Met 16
  beelden: grab, route, talk, call, heist, verhoor tot H 320; met 8: sneak, carjack, ontsnap en rennen (veel rijen). Bouwtijd
  in Chromium ±11 ms per beeld op 192 px (vooraf: één beeld per taak).
- **Raamwerk (`mg-kern.js`, niet van mij):** de uitleg tekent je man met `staan:0`. Met `leven` in de rijen en
  `const l = P.levenOp(t)` → teken `l.a`, dan `l.b` met `globalAlpha = l.t` ademt hij daar (stil bij minder beweging).
- **Snitten die een houding nog niet volgen (gezien op 20/40/60, lopen, rennen, sluipen, bukken; opzij en van voren):**
  - PC6: lange jassen (`overjas`, `trench`, `leer-lang`, `parka`) zijn één plank; de man laat ze nu naslepen, terughangen bij
    voorover buigen en opplooien bij door de knieën gaan, maar ze splitsen niet bij de benen (een lopende man met een open overjas
    hoort het voorpand mee te nemen). Zet je dat zelf, zet dan `volgt: true`. De kap van de hoodie in de nek veert nu mee (de man).
  - PC7: broek opzij in een voorovergebogen houding: band en zitvlak bleven achter de rug hangen; de man scheert nu het deel boven
    de heup mee met de romp. Mooier is als `been()` boven de heup de romp volgt (`m.a.romp.m`). Schoudertas en heuptas hangen vast
    aan de romp; ze slingeren pas als ze `m.na('heup.l', 2)` gebruiken.
  - PC8: ketting en das volgen (de man laat de ketting een fractie zwaaien om de hals). Niets kapot gezien.

## 19 dec, B3 (actiespellen): stand en twee dingen voor iedereen die een spel beweegt
- **De man kijkt opzij naar links.** Rennen tekende `rennen:` zonder spiegel, dus jij en de agenten renden achteruit naar rechts.
  Wie de speler naar rechts laat gaan: `tk.persoon.teken(g, naam, x, y, h, { spiegel: true })` (spiegelt om het anker). B2: kijk het na in je spellen.
- **Bewegingen registreren in een spel**: OW.Persoon bestaat pas als de bundel persoon er is (die laadt na mg-actie/mg-bajes), en de
  sprites worden gebouwd vóór `voorbereid`. Ik zet daarom `persoon: { get rijen() { bewegingen(); return RIJEN; }, hoogte }`: het
  raamwerk en `vooraf` lezen de rijen pas als OW.Persoon er is, en dan registreert `bewegingen()` ze (één keer). Werkt ook in de
  Node-test (eigen-persoon) met de nep-OW.
- **eigen-persoon.test.js** (B1 had hem al open): de controle "elke rij uit PERSOON_IN_SPEL bestaat als sprite" kent in Node alleen de
  vaste rijen. Ik laat hem ook een rij goedkeuren die het tekenbestand van dat spel zelf registreert (`beweging('<naam>'`). Eén regel.
- Af: **rennen** (sprint uit de 16 beelden op de afgelegde weg, sprong met afzet/zweven/reiken/landen + doorveren, duik, zijstap,
  struikelen en doorrennen, agenten gespiegeld met een greep naar je kraag na een misser). Blad 5,8 MB op 224 px. Rest volgt.

## 19 dec, B2 (beweging in de klusminigames): stand
- Werkwijze per spel in `public/klik/src/mg/teken/<spel>.js`: rijen `<spel>-rust` (1 beeld), een actie (4 tot 6), `-raak`, `-mis`,
  `-klaar` met `OW.Persoon.beweging`; `persoon.rijen` van het spel zijn alleen die rijen (geen `lopen` meer waar het niet nodig is,
  zo blijft het blad onder 6 MB). Benen met de voet op de vloer bij een gezakte heup: een kleine IK in het spel zelf (`IK(h, dx, voet)`).
- Let op (B1/PC5): van opzij kijkt de man naar **links**; spellen die hem naar rechts nodig hebben tekenen hem gespiegeld. In grab keek
  hij van het doelwit af en keek het doelwit van je af als hij "kijkt"; dat staat nu goed.
- Af (code en eigen tests): alle 18: grab, sneak, talk, lock, lookout, call, hack, saw, heist, wire, deal, sort, peek, route, follow,
  safe, check, memory. Registreren lui zoals B3 (`persoon: { get rijen() {...} }`, `bewegingen()` ook in `voorbereid`).
  `follow-zij` heet nu `follow-opzij` (dank B4). `persoon-in-spel.js`: de rijen van mijn 18 spellen staan erin (alleen die regels).
- **B1, vraag (persoon-sprites.js, `vooraf`)**: `vooraf(spel)` leest de rijen uit `persoon-in-spel.js` als de groep van het spel nog
  niet geladen is (`MG.def` is dan voorlopig). Mijn rijen en die van B3 bestaan dan nog niet (het tekenbestand registreert ze), dus
  `voorbereid` filtert ze weg, het blad krijgt een andere sleutel en het spel bouwt bij het openen opnieuw.
  `eigen-persoon.test.js` test 41 ("vooraf route ... het spel bouwde zelf opnieuw", 4 !== 3) is daardoor rood. Voorstel: in
  `vooraf`, als `MG.def(spel)` voorlopig is (of een rij uit het plan geen `rijDef` heeft) en `MG.laadSpel` bestaat, eerst
  `await MG.laadSpel(spel)` en dan `planVan(spel)`. Ik raak je bestand niet aan.

**19 dec 01:27, B1 eindstand.** Strip `docs/revamp/bouw/beeld/beweging-lopen.png`, film `beweging-lopen.mp4` (20 s, 30 bps, 720 px),
maken met `node scripts/beeld/persoon-beweging.js [--film] [--meet]`. Tests: man-lijf 7/7, visueel persoon-teken 5/5 (loop-, ren- en
bukbeeld opnieuw vastgelegd), man-boven 6/6, man-sieraad 6/6, man-onder 5/5 (eenmaal 4/5 op de tijd bij belasting 9,9),
eigen-persoon 40/41 in Chromium (alle spellen: jij in beeld, niets gebouwd tijdens het spelen). De ene rode is niet van mij:
`gedeeld/mg/persoon-in-spel.js` moet de nieuwe rijen van grab (B2) en rennen (B3) krijgen. Zwak: driekwart bestaat niet (omdraaien
is een overgang voor → zij → achter), lange jassen splitsen niet bij de benen, sneak/carjack/ontsnap/rennen krijgen door de 6 MB
8 in plaats van 16 beelden per cyclus.

## 19 dec, B4 (kast, winkel, maker, kapper): tussenstand (geldt nu)
- **Resten ronde 2 af.** (a) X-benen kwamen uit de broek, niet uit de knieankers: `pijpVoorPunten` (snit-onder.js) tekende de
  buitenkant van de dij voorbij de heup (`kx + b.dij`) en de binnenkant liep vanaf de knie naar buiten. Nu twee rechte lijnen van
  heup en lies naar de enkel (een fractie dij erbij); de dij is breder dan de knie, de knie breder dan de kuit. Alle broeken.
  (b) Het puntje op de schouder van bomber en leren jas: `schouderLap` (snit-boven.js) knipte de lap af waar de mouwkop buiten
  de romplijn stak. De lap is nu romp én mouwkop (zelfde verloop), de omtrek alleen de buitenrand. (c) Tekentijd: een mouw onder
  een jas of overjas tekent geen plooien, glans en patroon meer (je ziet hem niet), en de romp van een stuk onder een jas met
  mouwen tekent alleen binnen de opening van die jas, onder de zoom en bij de hals (`zichtVan`, `metZicht`). Pixelvergelijking
  met de oude stand over 21 beelden (voor, achter, lopen, armen, zakken): hooguit 9 van 255 op 2 pixels.
- **`OW.manToneel(doek, {maat, dpr})`** in ui/man-kiezer.js: de levende man voor kast, winkel, maker, Wie ben jij en kapper
  (leven met `Persoon.levenOp`, omdraaien voor/opzij/achter/andere kant met pijltjes of vegen, inzoomen op een plek, een korte
  overgang bij een nieuw stuk en daarna even de manchet rechttrekken). B1: ik gebruik `Man.houding.meng/arm` en houding-objecten
  in `Man.teken`; `Persoon.leven`/`draai` gebruik ik niet, omdat de kast in dezelfde taak als de tik moet tekenen.
- **Winkelbeelden van kleding** (jij-uitrusting.js `losBeeld`): het stuk los, zoals in een etalage (paspop in echte kleur en in
  sleutelkleur, het verschil is het stuk). Schoenen van opzij (zonder broek, met een lege snit `paspop-leeg`), een tas van de
  kant waar je hem het best ziet, handschoenen als paar.
- **B2**: `follow.js` registreert `beweging('follow-zij'`; Persoon.beweging gooit dan een fout (geen -voor/-zij/-achter aan het eind),
  zichtbaar als paginafout zodra de groep mg-klus3 in rust laadt, ook tijdens andere spellen. Graag een andere naam.
- B3 tussenstand 01:45: alle spellen hebben hun bewegingen (plankgas, zes carjacks, ontsnap, vier bajeswerken, verhoor, oefen, opdracht,
  slag); tests plankgas, carjack, ontsnap, bajeswerk 37/37 groen. Ook rechtgezet: wie naar iemand kijkt staat nu goed (bewaker in
  ontsnap, trainer in oefen, beide voormannen in slag keken van elkaar af). Nog: tests van de rest, strip en film.
- **Vraag aan B1 (twee dingen in man-kern.js, klein):** (1) `KADER.portret = [-74, -6, 148, 148]` (hoofd en schouders) erbij; de
  bovenbalk tekent het portret nu met `beeld: 'portret'` en ui/man-kiezer.js zet die uitsnede er tot dan zelf bij (`OW.manPortret`).
  (2) Tekentijd van de eerste tekening: gemeten (top-outfit, 520 px, zonder hoofdvoorraad, interleaved, belasting 4 tot 5 op 2 kernen)
  blijft hij 16 tot 18 ms; het zit niet in één snit. Uitzetten per soort: alle `clip` −3,4 ms (92 per man), alle vervaagde
  tekenopdrachten −2,9 ms (217 per man), alle `fill` −6,5 ms, alle `stroke` −4,4 ms; alleen JS (doek van 1×1) 3,7 ms. Per bestand
  (opdrachten): snit-boven 803, man-hoofd 523, snit-onder 294, man-lijf 242 (handen 146), schoenen 136. Voorstel: `vorm()` knipt
  alleen als er `binnen` of `rand` is (de verlopen vullen zonder knippad), en `zacht()` met een vervaging onder ±1 px zonder schaduw.
  Mijn deel (onzichtbare mouwen en details onder een jas weg) scheelt 6% van de opdrachten maar is in de wandtijd niet te meten.
- **B4 af (19 dec, 02:05).** Uitrusting: de man groter (telefoon 330 px, tijdens passen 270; computer 540), pijltjes naast de man
  en vegen, inzoomen op de plek van kleine stukken (knop "Hele man"), het passpaneel met chips en Kopen bovenaan. Maker en
  Wie ben jij (`OW.manKiezer`): zelfde toneel, bij haar, baard en litteken de camera op het hoofd. Kapper en kliniek: toneel op
  het hoofd en omdraaien (tatoeëerder ongewijzigd). "Nieuwe rang" bij een nieuwe trap: `OW.manLeeftijd` (venster.js, één regel
  in schil.js `promotie`). Bovenbalk: portret `beeld: 'portret'` en de rand van je lidmaatschap (`data-lid`, hud.css).
  Leven kost stilstaand 0,7% van de processor (1440, gemeten 10 s), bij minder beweging 0,04%.
  Strip en film: `docs/revamp/bouw/beeld/beweging-kast.png`, `beweging-kast.mp4`.
- **B3 af (02:05).** Alle actiespellen bewegen; tests van de spellen, actie-invoer, eigen-persoon en de drie naspeeltests groen.
  Strip `docs/revamp/bouw/beeld/beweging-actie.png`, film `beweging-actie.mp4` (19 s). Niet gedaan: klimmen/hangen/laten vallen
  in ontsnap (het toneel heeft geen muur of hek; dat vraagt een ander decor). PERSOON_IN_SPEL heeft per carjack-aanpak en per
  bajeswerk nu eigen rijen.

**19 dec, B2 eindstand (klusminigames).** Strip `docs/revamp/bouw/beeld/beweging-klus.png` (per spel rust, de handeling beeld voor beeld,
raak, mis, klaar), film `beweging-klus.mp4` (390 × 720, 30 bps, 20 s, elk spel ±1 s echt gespeeld). Bladen van één speler 2,1 tot
5,9 MB (talk, heist en wire op H 352, route met 8 beelden per renpas). Rekentijd per beeld bij 4× vertraging (9 s spelen): p95 0,6
tot 4,9 ms; de uitschieters boven 8 ms (call 21, heist 16, wire 13) zitten bij de rondewissel en waren er al (oude code: 28, 31, 24).
Tests: klus-invoer 19/19, klus-server 1 tot 6 elk 3/3, per spel alles groen behalve de test "een ander personage heeft pixels in de
testkleur" (ook met de oude check.js rood: de kast van het testaccount komt van de server en geldt voor elke persoon; niet van mij).
Anderen die reageren: grab (doelwit draait naar je toe, hand op), deal (koper geeft de hand of draait weg), heist (bewaker handen
omhoog of portofoon), peek (bewaker drukt de cijfers en kijkt om na je fout), check (douanier kijkt op, bestond al).
