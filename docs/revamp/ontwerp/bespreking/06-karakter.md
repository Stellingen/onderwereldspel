# Bespreking 06: karakter en kleding

Voorzitter van de bespreekronde voor het vakgebied karakter en kleding. Gelezen: `BRIEF.md`, `00-koers.md`,
`LEESMIJ-ontwerpers.md`, het concept `06-karakter-kleding.md` (v1), de tekenproef (`proef-persoon/`, code en alle zeven
beelden), alle tien adviezen in `specialisten/06-karakter/`, `01-spel-economie.md` versie 2 (§3.1, §4.1, §6.2, §13, raakvlakken),
`specialisten/03-ui/09-instap-lege-toestanden.md` en `specialisten/04-stad-engine/06-personages-3d.md` (hierna **E**).

De eigenaar vraagt zes dingen: een veel betere maker, kleding die er veel beter uitziet met meer stukken en varianten, voor- en
nadelen per outfit, het eigen personage in elke minigame waarin je iemand ziet, cartoon met een realistischere toets, en
nergens lag. Per onderwerp staat hieronder wat het concept zegt, wat elke specialist ervan vindt, en mijn voorstel. De zes
besluiten die de groepseigenaar al nam, staan vast en zijn verwerkt; daarover gaat dit stuk niet.

**Wat ik zelf deed.** `proef-persoon/catalogus.js` is herschreven naar de regels hieronder (212 stukken, balanscontrole die
faalt als een regel breekt; alle controles slagen). De tekenproef is verbeterd op de punten uit advies 03 en 10 met het meeste
effect (hoofdstuk 12); de nieuwe beelden staan in `proef-persoon/shots/` (01, 02, 03-kaart-2/5/6/8/9, 05, 06). Het concept is
bijgewerkt tot versie 2.

Afkortingen: **01** = ontwerp 01 v2, **UX** = advies 01, **SVG** = 02, **GH** = 03 (gezicht, haar), **CAT** = 04 (catalogus),
**FX** = 05 (bonussen en nadelen), **SPR** = 06 (sprites), **3D** = 07, **WIN** = 08 (zeldzaamheid, winkels), **ACH** = 09
(achtergronden), **STIJL** = 10, **INST** = 03-ui/09.

---

## 0. De voorstellen in het kort

| # | Onderwerp | Voorstel | Bron |
|---|---|---|---|
| 1 | Model | Eén `PERSOON.SKELET` (uit de 2D-proef) en één maattabel voor 2D en 3D; de 23 verschillen van 3D §6 opgelost zoals in hoofdstuk 1. Lengte schaalt het hoofd niet, bouw werkt per zone. | 3D, E |
| 2 | Begin | Vast: "Wie ben jij?" met 8 personen, maker met vijf tabs (Lijf, Haar, Gezicht, Kenmerken, Naam). Gezicht begint met 12 kant-en-klare gezichten, de 66 losse keuzes onder Details. | UX, INST, GH |
| 3 | Huid | 12 tinten met vier ondertonen en een eigen schaduw-, licht-, glans-, blos-, lip- en omtrekkleur per tint. Geen blos op h07-h12. | GH |
| 4 | Haar | Veld `textuur` (steil, golvend, krullend, kroes) en 30 kapsels, waarvan 20 bij de lancering (met alle 8 kroes- en krulmodellen). 12 baarden. Hoofdbedekking (6) als vaste keuze zonder effect. Hoedprofielen. | GH |
| 5 | Catalogus | 12 plekken (tas en oor erbij). Lancering 184 stukken, 658 kleurvarianten, 85 snitten; eerste update 212 stukken, 756 varianten, 113 snitten. Tien stijlen (Oud geld erbij). | CAT, WIN |
| 6 | Effecten | Plafonds van 01; daarbinnen kans 2 en hitte 10 voor stukken, de rest voor de uitstraling (±2 kans, ±5% hitte). Nadelen tellen vol. Per stuk hooguit half plafond. Zeldzaamheid netto 2 tot 5. Bedekte stukken tellen niet. | FX, 01 |
| 7 | Weging | Nieuwe speelwaarde per eenheid voor de balans (kans 2,5 · buit 1 · inkomen 0,6 · XP 1,2 · energie 1,5 · wachttijd 0,5 · vluchten 0,3 · hitte 0,4), na te rekenen met het model van 01. | ACH, FX |
| 8 | Wisselen | Outfit telt na 60 s (01) en wordt bij de klusstart vastgelegd; inkomen uit zaken telt per uur met de outfit die dat uur het langst aan was. De wisseltimer van 5 minuten vervalt. | FX, 01 |
| 9 | Prijzen | `prijs = f × I(rang van het stuk)`, f 0,02 / 0,06 / 0,16 / 0,45; Legendarisch alleen verdienen. Alleen kleurvarianten wisselen (rooster van 28 dagen), elk effectstuk altijd te koop in het klikspel. Uiterlijk los van effect (`toon`) bij de lancering. | WIN |
| 10 | Achtergronden | De acht van ACH (speelstijl, zonder plaatsnamen), na de eerste klus, buiten het kledingplafond, startkleren zonder effect. | ACH |
| 11 | Tekenen | Tekenlijst met twee uitgangen (SVG en canvas), lagen als z-tabel, snitten als families met parameters. Lijsten tonen bitmaps. Sprites uit losse ledematen, maat naar de echte schermhoogte. Geen driekwart bij de lancering. | SVG, SPR, 3D |
| 12 | Omvang | ±540 tekeningen voor de lancering (waarvan ±300 echt nieuw padwerk), ±125 in de eerste update, ±200 later. | hoofdstuk 10 |
| 13 | Test | Elke minigame uit de tabel toont het eigen personage: test met een felgroene testkleur, pixelcontrole, 0 SVG tijdens het spelen. | SPR, concept |

---

## 1. Het model: één skelet en één set maten

**Concept.** Eén model `persoon`, één `spec` voor vier tekenaars (§1.3). Maten staan in §2.4 (3D, ±0,90 m tot de heup, factor
0,9/1/1,1/1,22 voor bouw) en in `skelet()` van de proef.

**Specialisten.**
- *3D*: goed dat er één `spec` is; fout dat de maten op drie plekken staan met drie getallen (knie 0,44 tegen 0,48 m, pols 0,81
  tegen 0,88). Een brede man is in 2D een peer en in 3D een opgeblazen doos. Telt 23 verschillen en zegt per verschil wat geldt.
- *E* (engine): low-poly met 15 botten en twee gewichten op de gewrichten, geen voxels; ≤ 2.000 driehoeken voor LOD0.
- *SVG*: de proef schaalt het hoofd mee met de lengte en heeft vaste ids; beide eruit.
- *STIJL*: 6,9 koppen houden; proportiecheck 2D tegen 3D tot op 5%.

**Waar ze botsen.** 3D wil bouw per zone (schouder, borst, taille, heup, ledematen), E één factor per bouw. 3D wijkt in twee
haarvormen af van E (opgeschoren als kuif, krullen-lang bij lang).

**Voorstel.** Eén tabel `PERSOON.SKELET` in `persoon-model.js` met de gewrichtshoogtes van de proef (kruin 1,80 · kin 1,54 ·
schouder 1,42 · elleboog 1,10 · heup 0,93 · knie 0,44 · pols 0,81 · enkel 0,09). Bouw per zone, omdat dat in 2D al zo werkt en de
eigenaar die tekening goedkeurde; in 3D kost het vijf getallen per persoon (`uZone`). Lengte schaalt alles onder de nek. De
23 verschillen worden zoals 3D §6 in de kolom "Geldt" zegt, met deze punten expliciet:

| # | Onderwerp | Besluit |
|---|---|---|
| 1 | snitten | tellen uit de catalogus (nu 85 bij de lancering, 113 na de update), nooit een los getal in de tekst |
| 3-4 | kapsels, baarden | 30 kapsels (20 bij de lancering), 12 baarden inclusief geen (hoofdstuk 2) |
| 5-7 | 3D-techniek | low-poly met skelet, 15 botten, twee gewichten (E) |
| 8 | hoofd | 0,26 m, 6,9 koppen in 2D, 6,7 in 3D |
| 9-10 | lengte | m 1,71 tot 1,89, v × 0,93; het hoofd schaalt niet mee |
| 11-14 | bouw, figuur, gewrichten, schouders | per zone uit de proef; ontwerp 04 neemt deze getallen over |
| 15 | sedan | 1,45 m (04) |
| 16-18 | LOD | 12 / 45 / 120 m, 1 draw call plus schaduw, LOD2 met vier kleuren (haar of hoed, bovenste laag, broek, schoenen) |
| 19 | mondstanden | 8 in een flipboek |
| 20-21 | patronen, materiaal | in de textuur; materiaal in een aparte maskertextuur, niet in alfa (3D toont waarom alfa niet werkt) |
| 22 | haar onder een hoed | klemmen op de hoedrand; opgeschoren wordt undercut (kuifvorm), krullen-lang valt onder lang plus textuur |
| 23 | snit `top` | bestaat niet; wordt `hemd` of `croptop` |

**Wat eruit kan**: voxels voor de stad, het oude botnet zonder knie en elleboog, `Math.random` in ids, de kopie in
`proto/persoon.js`. **Wat moet blijven**: één `spec` als enige invoer, vaste paletten, `tonen()` als enige kleurbron.

---

## 2. Gezicht, huid en haar

**Concept.** 10 gezichtsgroepen met 47 keuzes, 12 huidtinten "met wisselende ondertoon", 24 kapsels, 9 baarden, geen
hoofdbedekking. Proef: 11 kapsels.

**Specialisten.**
- *GH*: iedereen heeft hetzelfde gezicht met een andere pruik (ogen bij alle acht op dezelfde plek; op 48 px is het verschil
  tussen mondvormen 1,8 px). Voorstel: 66 keuzes in 16 groepen, elk minstens 3 eenheden van de buurkeuze. Het palet heeft geen
  ondertonen (gemeten: één oranjebruine lijn); schaduw maakt lichte huid modderig en verdwijnt op h11-h12; blos wordt op h12 een
  blauwe plek. Haar heeft geen textuur: kroeshaar alleen als afro en cornrows is het bekende fout patroon. Voorstel: veld
  `textuur`, 30 kapsels waaronder twists, locs, box braids, bantu knots, afro puff; hoofdbedekking (hoofddoek, wikkel, tulband,
  durag) als vaste keuze zonder effect, ook in de bajes; hoedprofielen zodat een hoed zich aan het haar aanpast.
- *UX*: tien vragen met vaktermen is precies wat de literatuur afraadt. Gezicht begint met 12 kant-en-klare gezichten, de
  onderdelen onder Details. Oren eruit (onder het haar onzichtbaar). Baardkleur en tint niet als eigen groep.
- *STIJL*: iris 45% van de oogbreedte (nu ±60%: kinderlijk), dikker bovenlid, leeftijd via vorm in plaats van lijnen, kleine
  asymmetrie, geen blosrondjes op donkere huid.
- *3D*: gezicht in 3D uit dezelfde paden (flipboek), dus elke gezichtskeuze moet ook als textuur werken.

**Waar ze botsen.** GH wil 66 keuzes, UX wil er minder in beeld. Dat botst niet echt: UX zegt "eerst een geheel, dan pas
onderdelen", GH zegt "als je onderdelen toont, moeten ze verschillen". Oren: UX eruit, GH vier keuzes met "afstaand".

**Voorstel.**
- Tab Gezicht: 12 kant-en-klare gezichten, oogkleur, uitstraling en make-up in beeld; de 66 keuzes van GH onder Details. Een
  keuze in Details zet het gezicht op "Eigen". Oren blijven onder Details: het is één schaalgetal, en "afstaand" leest als
  karakter (Kees in proef 2). Wenkbrauw "gebroken" vervalt (dat is het litteken).
- Huidpalet en schaduwtabel van GH (ook als vertexkleur in 3D). Ingebouwd in proef 2; op h11 en h12 houdt het koele randlicht
  het silhouet los van de donkere achtergrond, en de blos is daar een warme band langs de jukbeenschaduw.
- Haartextuur en 30 kapsels. Bij de lancering 20: kaal, millimeter, kalend, fade, kort klassiek, zijscheiding, undercut, krullen
  kort, kort natuurlijk, bob, halflang los, afro, afro met fade, twists, locs, cornrows, box braids, lang los, paardenstaart,
  knot. Daarmee zitten alle acht kroes- en krulmodellen erin; de overige tien (kuif, hanenkam, pony, afro puff, bantu knots,
  lang middenscheiding, twee vlechten, manbun, knot laag, half op) in de eerste update.
- 12 baarden, bakkebaarden als vinkje. Hoofdbedekking (6) bij de lancering, met de vraag van GH aan de eigenaar om het één keer
  te laten nalezen door iemand die zelf een hoofddoek draagt.
- Make-up als groep in Gezicht, voor elke figuur, gratis te wisselen. Wimpers en blos hangen niet meer aan figuur v.

**Wat eruit kan**: de vaste oogpositie, het ene schaduwrecept voor alle huid, het vaste blosrood, "stekels", "opgeschoren",
"golvend" en "krullen-lang" als losse kapsels. **Wat moet blijven**: het oog (wit, iris, rand, lichtpunt, plooi), losse
baardkleur, 12 haarkleuren, kenmerken zonder effect.

---

## 3. De maker en het begin

**Concept.** Zes verplichte stappen vóór de eerste klus, zonder sluitknop; achtergrond en startoutfit in stap 5.

**Specialisten.** *UX* en *INST*: één scherm "Wie ben jij?" met voorbeelden, de volledige maker achter een knop, achtergrond na
de eerste vlucht. *UX* geeft het budget voor het voorbeeld (tik 50 ms, pop 120 ms, INP 200 ms), het voorbeeld als `<img>` met
dubbele buffer, draaien als wissel tussen vooraf gemaakte beelden, miniaturen via een wachtrij, straatnaam uniek op een
genormaliseerde sleutel met voorstellen. *ACH*: achtergrond na de eerste vlucht, rond minuut 7.

**Vast besluit 1** regelt het begin en de vijf tabs. Wat ik toevoeg:
- De acht voorbeelden van UX, met twee wijzigingen zodat elke speler zich ergens in herkent: nummer 2 krijgt box braids,
  nummer 4 een hoofddoek. Figuur n (nummer 6) blijft.
- De achtergrond komt als opdracht van Mo nadat de eerste klus gedaan is (besluit 1). 01 §3.1 legt dat moment rond minuut 7
  na de eerste vlucht; beide passen, want de kaart komt nooit vóór de eerste klus.
- Draaien in de maker: voor, zij, achter. Geen driekwart (hoofdstuk 8).
- 3D in de maker alleen in de stad, zoals UX zegt.

**Wat eruit kan**: de lange kolom van nu, de grijze knop zonder uitleg, de startoutfit in de maker. **Wat moet blijven**:
miniaturen met je eigen hoofd, de dobbelsteen met slotjes, 50 stappen ongedaan, 24 uur gratis wijzigen, kapper, kliniek en
tatoeëerder als één onderdeel met standen.

---

## 4. De catalogus

**Concept.** 10 plekken, 9 stijlen, 126 stukken, 415 varianten, "35 snitten" (de lijst telt er 54).

**Specialisten.**
- *CAT*: de eigenaar vraagt om meer, het concept gaat van 154 naar 126. Snit en variant lopen door elkaar (9 ringen, 8
  kettingen en 4 trenches met dezelfde vorm). Vrouwensilhouetten ontbreken (geen rok, jurk, legging). Tas en oor als nieuwe
  plekken, Oud geld als tiende stijl, Werkvolk als werk-als-vermomming (bouw, bezorging, beveiliging, schoonmaak). 86 nieuwe
  stukken, 6 eruit: 206. Zeldzaam vraagt een eigen vorm of materiaal. Merknamen die op echte merken lijken: Noorderzon, Asfalt
  Air, rode zool, Borsalino, presidentshorloge.
- *WIN*: 6 stukken worden nergens verkocht; Werkvolk stopt bij Ongewoon, Straatvechter bij Zeldzaam. Zes stukken erbij.
- *3D*: elke snit krijgt een regel in `SNIT3D` met een terugval; varianten krijgen `{c, c2, c3, pat, mat}` en een naam.
- *SVG*: snitten als ±10 families met parameters, anders 54 × 3 aanzichten = 160 losse tekeningen.

**Waar ze botsen.** CAT wil 206 stukken bij de lancering; dat is ook ±113 snitten, en de tekenaars (SVG, SPR, 3D) waarschuwen
dat elke snit drie aanzichten, een 3D-vorm en een textuuruitslag vraagt. Zie hoofdstuk 10.

**Voorstel.** De volledige lijst van CAT plus de zes van WIN: 212 stukken, in twee pakketten (veld `pakket` in de catalogus).
Bij de lancering 184 stukken op 85 snitten: alle bestaande snitten, plus de nieuwe die de belofte waarmaken (hoofddoek, oor,
tassen, jurken, rokken, legging, wijde broek, donsjas, parka, hesje, regenpak, laarzen, grove sneakers). Dat is meer dan de 154
van nu en meer dan het dubbele aan varianten (658 tegen 415). De eerste update voegt 28 stukken op 28 snitten toe (onder andere
avondjurk, glitterjurk, kabeltrui, waxjas, motorjas, clutch, handtas, koffer, skibril, carnavalsmasker). Merknamen aangepast:
Polderpijl, Asfalt Hoogbouw, Lakpumps met gouden hak, Vilten hoed met lint, Gouden Tijdgenoot Regent; "Iced-out" wordt "vol
diamanten" (brief: geen Engels waar Nederlands gewoon is). De zes stukken die CAT eruit haalt, zijn eruit.

**Wat eruit kan**: stappenteller, titanium ring, kogelwerend vest onder je shirt, paracord-koord, zwarte cargobroek, lange
zwarte jas. **Wat moet blijven**: pakken, leren jack, hoodie, slippers met witte sokken, skimasker, bodywarmer, alle Patser-goud.

---

## 5. Effecten: wat een outfit doet

**Concept.** Acht effecten, plafond per effect met halve opbrengst boven de helft, nadelen door dezelfde functie, elk stuk één
voordeel en één nadeel, netto 2 tot 8 punten. Beste gemengde outfit 50,5 punten zonder set.

**Specialisten.**
- *FX*: de beste outfit (Atleet-set) haalt 96% bij alle zes klussoorten: een dominante optie. Nadelen zijn bijna gratis omdat
  ze eerst verrekend worden. Losse stukken vullen een heel plafond (+13% buit, +4 kans in één ring). Wat bedekt is, telt mee.
  Voorstel: uitstraling per klussoort (onopvallend, snel, intimiderend, chic) met ±2 kans en ±10% hitte bij vier stukken,
  nadelen vol, per stuk hooguit half plafond, netto 2 tot 5, momentopname bij klusstart in plaats van de wisseltimer.
- *WIN*: Legendarisch niet sterker dan Episch (netto 6,5 = 6,5).
- *ACH*: de punten kloppen niet met 01. In het model van 01 is 1% energie over 90 dagen ±3× zoveel waard als 1% buit, 1% XP
  ±2,5×, en vluchten, hitte en wachttijd een twintigste. Daardoor is de catalogus scheef zonder dat iemand het ziet.
- *01 v2* (vast besluit 4): kans −4..+4, buit +12%, inkomen +12%, XP +10%, energie +10% (aanvulling), wachttijd −10%,
  vluchten +20%, hitte −15%.

**Waar ze botsen.**
1. *Uitstraling tegen het kansplafond.* FX zet ±2 kans en ±10% hitte buiten het plafond; 01 v2 laat kleding hooguit −4..+4 kans.
   Voorstel: binnen de getallen van 01 blijven. Stukken en sets samen hooguit kans 2 en hitte 10%, de uitstraling ±2 kans en
   ±5% hitte, alles samen begrensd op 4 en 15. Zo klopt de formule van 01 §6.2 zonder wijziging en blijft de uitstraling het
   enige dat van de klus afhangt.
2. *Legendarisch.* FX zegt netto 5, WIN zegt gelijk aan Episch. Voorstel: de band van 2 tot 5 (FX): Gewoon 2, Ongewoon 2,75,
   Zeldzaam 3,5, Episch 4,25, Legendarisch 5. Het verschil tussen Episch en Legendarisch is na de plafonds klein (gemeten:
   Episch 98%, met Legendarisch 97%, dus binnen de ruis van het zoeken), en Legendarisch is alleen te verdienen, nooit te kopen
   of uit de stad alleen (besluit 3). Het risico waar WIN voor waarschuwde (HR-missies) is daarmee weg.
3. *Weging.* ACH's meting maakt vluchten, hitte en wachttijd bijna waardeloos (0,05 tot 0,08 van buit). Dat komt uit een model
   met 4 tot 6 korte sessies en zonder de vluchtminigame; ACH zegt dat zelf. Voorstel: een middenweg als speelwaarde voor de
   balans (kans 2,5, buit 1, inkomen 0,6, XP 1,2, energie 1,5, wachttijd 0,5, vluchten 0,3, hitte 0,4). Dat haalt de scheve
   weging eruit die ACH vond (energie en XP waren te goedkoop, vluchten te duur), zonder drie effecten weg te gooien. De
   simulatie van 01 (`scripts/sim/economie.js`) rekent dit na zodra hij bestaat; de gewichten staan op één plek in de catalogus.

**Nagerekend** (`node catalogus.js`, alle 212 stukken, 12 plekken, 9 doelen):

| Toets | v1 (concept) | v2 |
|---|---|---|
| Alleskunner over de zes klussoorten | 96% bij alle zes (FX) | straat 100, kraak 82, geweld 101, fraude 99, smokkel 89, invloed 99%: wie van klussoort wisselt, wisselt van outfit |
| Beste outfit per soort | één Atleet-set overal | per soort een andere uitstraling: kraak onopvallend, smokkel snel, fraude en invloed chic, geweld intimiderend |
| Losse stukken boven het halve plafond | 6 | 0 (controle) |
| Stukken met precies één nadeel | alle | alle (controle) |
| Alleen Gewoon / t/m Ongewoon / Zeldzaam / Episch | 61 / 83 / 88 / 94% | 59 / 80 / 93 / 98% |
| Stukken die in hun rangband bij geen doel binnen 5% komen | niet gemeten | 3: Skimasker, Dievenoverall (bedekkers, gekozen om uitstraling en set), Lange avondjurk (94,8%) |

Eerlijk over twee punten. (a) FX kwam met netto 2 tot 5 op 80% voor alleen Gewoon; ik haal 59%. Het verschil zit in de regel
"per stuk hooguit half plafond" samen met de kleine kansruimte (1 per stuk): Gewone stukken vullen de plafonds niet. Ik zet de
grens in de controle op 55% voor Gewoon en 75% voor Ongewoon en leg het voor (vraag 3 hieronder). Gewone stukken kosten € 200
en zijn de eerste twee rangen alles wat er is; daarna doet de rang het werk. (b) Een paar stukken zitten in bijna elke beste
outfit (IJzerkop schietbril, Oortje van Uitkijk, Stalen duimring). Dat is geen fout van een regel maar van de verdeling over
plekken (oor en ring hebben weinig keus); de catalogustest meldt het, de bouwer stelt bij als de echte simulatie het bevestigt.

**Overig.**
- *Bedekt telt niet* (FX 4.5): ja. De Dievenoverall telt als drie Dievenpak-stukken voor set en uitstraling (FX).
- *Sets*: blijven bij 3 en 5, met het themanadeel vol geteld. Atleet krijgt nadeel buit (FX: inkomen telde tijdens het klussen
  nauwelijks), Tactisch nadeel hitte en uitstraling intimiderend.
- *Wisselen*: 01 v2 zegt "telt mee na 60 s" (de server neemt alleen kleding die ≥ 60 s aan is). FX wil een momentopname bij
  de klusstart en voor zaken 60 minuten. Voorstel: beide in één regel. Voor een klus geldt de outfit die bij de start ≥ 60 s aan
  was, vastgelegd voor die klus en wat eruit volgt (vlucht, verhoor). Inkomen uit zaken telt per uur met de outfit die dat uur het
  langst aan was. Dan helpt wisselen vlak voor het ophalen van de kas niet (route 34 van 01-spel/10 dicht), zonder timer.
- *Leden* (besluit 3): geen effect, alleen bewaarplekken en gemak. 01 v2 zegt 1 / 3 / 6 outfits. FX en WIN vinden één te
  weinig voor gratis spelers nu een outfit per klussoort ertoe doet. Voorstel 2 / 4 / 6 (vraag 1). High roller: outfit kiezen
  in het klusvenster met één tik.

---

## 6. Prijzen en winkels

**Concept.** `basis × 1,38^rang`, zes winkels, Zwarte markt en Atelier alleen in de stad, verkopen 25% terug.

**Specialisten.** *WIN*: twee exponenten lopen uit elkaar (1,38 tegen 1,3), en `nice()` rondt € 120 af naar € 100. Prijs als
deel van het daginkomen; 6 stukken nergens te koop; Tactisch en Dievenpak alleen in de stad is betalen voor kracht; geen
aftelklokken (ACM-boete aan Epic); alleen kleurvarianten wisselen, effectstukken altijd te koop; uiterlijk los van effect bij de
lancering; spijtregel 15 minuten; namaak, bedrukking en maatwerk als stadfuncties zonder effect. *CAT*: seizoensstukken liggen
daarna gewoon in de winkel, nooit een stuk dat je één keer kunt halen.

**Voorstel.** Alles van WIN, met één aanpassing: 01 v2 maakte `I(r) = 1.000 × W(r)` (was 750). De factoren worden daarom
f = 0,02 / 0,06 / 0,16 / 0,45 (Gewoon tot Episch), zodat een Gewoon stuk op rang 0 € 200 kost en een Episch stuk op rang 12
€ 100.000. Afronden onder € 1.000 op € 10, daarboven op twee cijfers. Kleurvariant 10% (minstens € 50). De klikspelwinkels
verkopen samen elk stuk met effect; stadwinkels voegen uiterlijk en stadfuncties toe (besluit 3). Het wisselrooster van 28 dagen
met kalender, zonder klokken, zonder "nog 2 op voorraad". Uiterlijk los van effect (`S.kast.toon`) bij de lancering; het
profiel van een ander toont "Wat draagt hij echt".

**Wat eruit kan**: `nice()`, kopen boven je rang, kopen trekt meteen aan, toeval in dagkist en reeks. **Wat moet blijven**: 25%
terug, Legendarisch alleen verdienen, passen op je eigen pop, kleur en tekst voor zeldzaamheid.

---

## 7. Achtergronden

**Concept.** Acht achtergronden met een klein plus en min onder het kledingplafond, plaatsnamen in de teksten
(Bijlmer, Rotterdam-Zuid, de Pijp, Westland, de Dam), startoutfit met effect, wisselen € 2.500 × (1 + rang).

**Specialisten.** *ACH*: plaatsnamen eruit (een eigenschap hoort niet aan een buurt of herkomst, en "Teler uit het Westland"
leest als wietteelt in een echte regio). Achtergrond als speelstijl met soortkans en één regel die anders laat spelen; na de
kledingplafonds optellen zodat het voordeel niet verdwijnt bij wie zijn kleding stapelt; startkleren zonder effect; wisselen
72 uur gratis, daarna 1 × I(r) en eens per 30 dagen. Doorgerekend: in de eigen stijl alle acht tussen 1,96 en 2,04% van het
inkomen over 90 dagen. *01 v2* §3.1: "eerste 7 dagen één keer gratis wisselen".

**Waar ze botsen.** ACH telt de achtergrond buiten het kledingplafond, met tot +4 kans op één klussoort; 01 v2 §6.2 heeft geen
term voor de achtergrond. 01 en ACH verschillen in de wisselregel.

**Voorstel.** De acht van ACH (Zakkenroller, Bokser, Croupier, Koerier, Markthandelaar, Boekhouder, Barkeeper, Student) met
hun teksten. Buiten het kledingplafond, want anders gaat het nadeel verloren in een vol plafond; 01 §6.2 krijgt daarvoor een
term `achtergrond (0..4, alleen op die klussoort)` (vraag 2). Wisselen zoals ACH: de vaste prijs van het concept is op hoge rang
gratis, en "7 dagen één keer" geeft een beginner maar één kans terwijl casino en familie pas bij Loopjongen opengaan.

---

## 8. Tekenen en prestaties

**Concept.** SVG-tekenaar, portret als gerasterde SVG, sprites via SVG → Blob → bitmap (≤ 150 ms per set), cache van 60
strings, vier aanzichten.

**Specialisten.**
- *SVG* (gemeten): één heel figuur naar bitmap kost 191 ms bij 4× vertraging, dus een set van 12 beelden ruim 2 s; 20 bustes
  inline in een lijst 727 ms op een trage telefoon. Voorstel: tekenlijst (`Persoon.lijst`) met twee uitgangen, SVG en canvas
  (`Path2D`); lagen en bedekken als z-tabel in gegevens; snitten als families; lijsten alleen met gecachete bitmaps; geen
  driekwart.
- *SPR*: `createImageBitmap` van een SVG-blob werkt in geen browser; delen rasteren, beelden samenstellen uit losse ledematen
  met hoekvarianten, volbeeld alleen voor buste, handen en uitersten; hoogte H uit de echte schermmaat (96 tot 384 in stappen van
  32) in plaats van vast 96; schijfcache van bladen; agenten, bewakers, doelwitten en omstanders uit hetzelfde model.
- *3D*: textuur uit dezelfde tekencode (gezicht via `Path2D`, kleding als uitslag), schilderen in een worker, upload vóór het
  figuur in beeld komt.
- *UX*: voorbeeld in de maker als `<img>` met dubbele buffer, vier vooraf gemaakte kanten.
- *STIJL*: detail volgt maat (tabel 3.3), omtrek dun in de eigen kleur.

**Waar ze botsen.** Driekwart: UX wil vier kanten in de maker, STIJL wil de rusthouding "met driekwart-kant", SVG wil driekwart
schrappen omdat het een vierde set rompen, hoofden en kapsels kost en geen minigame erom vraagt. Proef 2 laat zien dat een
vooraanzicht met het gewicht op één been en het hoofd een paar graden gedraaid al het grootste deel van de levendigheid geeft.

**Voorstel.**
- Tekenlijst met twee uitgangen vanaf de eerste bouwstap (SVG, SPR en 3D zijn het hierover eens).
- Lijsten (ranglijst, familie, krant, berichten) tonen een vooraf gemaakt plaatje uit de cache (besluit 6); tot het klaar is een
  silhouet in de huidskleur.
- Sprites uit losse ledematen (SPR), H naar de echte schermmaat, bouwen in de uitlegfase, tijdens het spelen niets.
- Driekwart niet bij de lancering; rusthouding in vooraanzicht met gewicht op één been en hoofd gedraaid; maker draait voor, zij,
  achter. Driekwart in "later" (hoofdstuk 10).
- Budgetten: tik 50 ms, pop 120 ms, INP 200 ms (maker); eigen spritebladen ≤ 150 ms CPU en ≤ 600 ms na de tik; geen taak boven
  16 ms tijdens het bouwen; 0 SVG en 0 decode tijdens het spelen; geheugen in bytes (eigen bladen ≤ 8 MB telefoon).

---

## 9. De test dat elke minigame het eigen personage toont

**Concept** §9: tabel per minigame en een test met een felgroene variant. **SPR**: dezelfde tabel uitgewerkt met beelden,
hoogtes en bladmaten per spel, NPC's uit hetzelfde model, en een test in drie lagen: zonder browser (elk spel heeft een plan, de
oude tekencode met vaste huidkleuren is weg, een omstander krijgt nooit jouw sleutel), Playwright per spel (testpersoon h12,
platina haar, bovenlijf `#00ff7f`: ≥ 1% pixels in die kleur, ≥ 0,5% huid, 0 pixels in de oude vaste huidkleuren; daarna
magenta en een andere sleutel; tijdens spelen 0 SVG en geen lange taak boven 50 ms), en één keer per mijlpaal in WebKit.

**Voorstel.** Overnemen zoals SPR het schrijft. Eén toevoeging: de tabel `PERSOON_IN_SPEL` staat als gegevens in de code en de
test faalt als een minigame met een persoon in beeld er niet in staat. Zo valt een nieuwe minigame die zijn eigen poppetje
tekent meteen op.

---

## 10. De omvang van het tekenwerk

Een **tekening** is hier één vorm in één aanzicht: een snit van voren, een kapsel van opzij, een gezichtsonderdeel, een
sleutelhouding, een 3D-vorm. Families met parameters (SVG §4.4) maken dat niet elke tekening nieuw padwerk is; de tweede kolom
schat wat echt nieuw getekend moet worden.

### 10.1 Telling

| Onderdeel | Lancering | waarvan nieuw padwerk | Eerste update | Later |
|---|---|---|---|---|
| Lichaam: romp, hoofd, voeten per aanzicht (voor, zij, achter), handen in het lichaam | 12 | 12 | | driekwart: 4 |
| Gezicht: 38 onderdelen vooraan, 12 in profiel, 6 stemmingen, 4 make-up, 12 kenmerken | 72 | 50 | | |
| Kapsels × 3 aanzichten, plus 4 textuurranden | 20 × 3 + 4 = 64 | 40 | 10 × 3 = 30 | driekwart: 30 |
| Baarden × 2 (voor, zij) | 24 | 24 | | |
| Hoofdbedekking × 3 | 18 | 18 | | |
| Kleding, grote plekken (hoofd, bovenlijf, jas, broek, schoenen, tas) × 3 | 62 × 3 = 186 | ±95 | 23 × 3 = 69 | driekwart: 85 |
| Kleding, kleine plekken (gezicht, oor, nek, handen, pols, ring) × 2 | 23 × 2 = 46 | ±25 | 5 × 2 = 10 | |
| Uniformen die niet te koop zijn (politie, bewaker, schort) × 3 | 9 | 6 | | |
| Handen in close-up: 2 kanten × (5 grepen + 9 gereedschappen) | 28 | 20 | | |
| Houdingen: 3 generatoren (lopen, rennen, sluipen) + 22 sleutelhoudingen | 25 | 25 | | emotes en extra klussen: ±15 |
| 3D: ±40 kledingvormen, 12 haarvormen, 4 hoofdbedekkingvormen | 56 | 56 | ±15 | ±10 |
| **Samen** | **±540** | **±370** | **±125** | **±200** |

Daarnaast, afgeleid en niet geteld: 85 textuuruitslagen voor 3D (dezelfde parameters als de 2D-snit), 658 kleurvarianten
(gegevens), alle schaduw, patronen en materialen (code die al in de proef staat).

### 10.2 De drie pakketten

**Lancering (helemaal af, geen bèta).** Dit pakket maakt elke regel van de eigenaar waar:
- *Maker veel beter*: "Wie ben jij?" met 8 personen, maker met vijf tabs, 12 gezichten plus 66 keuzes, 12 huidtinten met
  ondertoon, 20 kapsels in vier texturen (alle kroes- en krulmodellen), 12 baarden, 6 hoofdbedekkingen, make-up, kenmerken,
  straatnaam; voor, zij, achter; ongedaan, slotjes, dobbelsteen; kapper, kliniek, tatoeëerder.
- *Meer kleding, mooier, meer variaties*: 184 stukken (nu 154) op 85 snitten, 658 kleurvarianten (nu 415), 12 plekken, 10
  stijlen; elk stuk met voor-, zij- en achteraanzicht, patroon en materiaal; uiterlijk los van effect.
- *Perks en nerfs*: alle effectregels, uitstraling per klussoort, sets, achtergronden, balanstest in de bouw.
- *Eigen personage in elke minigame*: alle spellen uit de tabel, NPC's uit hetzelfde model, de pixeltest.
- *Stijl*: de tien stijlregels, huidpalet, rusthouding, omtrek en verloop zoals proef 2.
- *Geen lag*: tekenlijst, bitmaps in lijsten, sprites uit delen, budgetten met metingen in de test.
- *Stad*: 3D-persoon met dezelfde maten, textuur, 4 LOD-kleuren, de herkenningstest.

**Eerste update** (±125 tekeningen): 10 kapsels, 28 stukken op 28 snitten (avondjurk, glitterjurk, kabeltrui, gilet, printhemd,
waxjas, motorjas, poncho, beschermpak, zes tassen, minirok, zwemshort, klompen, vijf hoofddeksels, skibril, carnavalsmasker,
oortje, boa, lange handschoenen), 4 haarverfkleuren, de vierde en vijfde stemming in de buste (gespannen, pijn) als die bij de
lancering niet af zijn. Seizoensstukken die in de update zitten, komen in hun eigen periode (Koningsdag, zomer, carnaval).

**Later** (±200): driekwart-aanzicht voor romp, hoofd, kapsels en snitten; extra emotes en klushoudingen in de stad;
seizoensvarianten van bestaande stukken; nieuwe stijlen alleen als de catalogustest een gat laat zien.

### 10.3 Wat het lanceringspakket haalbaar maakt

1. **Families eerst.** SVG §4.4: ±12 generatoren dekken 85 snitten. Een nieuwe snit is eerst een parameterset; een nieuwe
   generator alleen bij een echt ander silhouet. Dat brengt 186 grote kledingtekeningen terug naar ±95 stuks nieuw padwerk.
2. **Ledematen delen alles.** Houdingen zijn hoektabellen; mouwen, pijpen en handschoenen volgen het bot. Een nieuwe houding is
   een rij getallen, geen nieuwe tekening per snit.
3. **Zij en achter zijn eenvoudiger dan voor**: geen gezicht, minder sluiting en knopen. Achter is voor de stad het
   belangrijkste beeld (3D), dus het komt vóór de 3D-bouw.
4. **Referentietest per snit** (SVG regel 6): 2 figuren × 4 bouw × 3 kanten als beeld, knopentelling, geen dubbele ids. Een snit
   die niet slaagt, schuift naar de update in plaats van de lancering op te houden; de catalogus heeft daarvoor het veld
   `pakket`. Zo blijft de lancering af: wat erin zit is klaar, wat niet klaar is staat er niet half in.

---

## 11. Stijl

Besluit 2: de tien stijlregels van STIJL zijn de stijlgids. Wat dat voor dit ontwerp betekent, staat in v2 §3. Twee punten waar
een specialist iets toevoegt: GH's huidtabel vervangt de algemene huidschaduw van STIJL regel 3 voor huid (zelfde richting,
per tint uitgerekend), en STIJL regel 4 (omtrek vast 1,5 px) geldt voor de echte tekenaar met `non-scaling-stroke`; de proef doet
het met een lichtere omtrekkleur, omdat de beelden op verschillende maten worden getoond.

---

## 12. De proef: wat er veranderd is en wat het oplevert

Gemaakt (`persoon-proef.html`, beelden in `shots/`):

| Punt | Hoe | Te zien in |
|---|---|---|
| Huidpalet met ondertonen | tabel van GH per tint: schaduw, diep, licht, glans, blos, lip, omtrek; koel randlicht op h09-h12 | 01, 02 (Ricardo, Yara), 05 |
| Gezichten die verschillen | `geo()`: oogafstand, ooghoogte, neuslengte en -breedte, mondhoogte en -breedte, lipdikte, kin, wenkbrauwdikte, ooglid, oren uit de keuzes | 05 (negen portretten op 48 en 96 px) |
| Gewicht op één been | bekken 3 eenheden opzij, romp 2,2° gekanteld, vrij been met de knie naar binnen, hoofd iets gedraaid | 01, 02, 03 |
| Kleinere iris | 45% van de oogbreedte, dikker bovenlid, oogwit getint naar de huid | 02 (Dennis) |
| Taps toelopende ledematen | bovenarm met deltaspier, pols 62% van de bovenarm, smallere knie | 02 |
| Geen blos op donkere huid | blos alleen bij L* > 55 als zacht verloop; daaronder een warme band langs de jukbeenschaduw | 02 (Yara), 05 |
| Afro binnen beeld | viewBox met 30 eenheden kruinruimte, afro ±1,4 keer de hoofdbreedte met onregelmatige rand, geen band | 02, 03-kaart-7 in 01 |
| Negende persoon, figuur n | Noor: h07, halflang krullend, enkel ooglid, gespleten kin, wimpers natuurlijk | 03-kaart-9 |
| Erbij | stoppels als stippels, staart onder een muts wordt een lage knot, borst zonder getekende contour, verloop 8/12%, vaste ids, model en proef gelijk (`kaak: smal`, lip `l0..l5`, tattoo `onderarm-l/-r`) | 03-kaart-2, 06 |

Mijn eigen kritiek na het bekijken: de rusthouding is goed zichtbaar in de benen en de schouders, maar in het hele lichaam op
150 px nog bescheiden; armen mogen in de echte tekenaar meer buigen. De afro is nu netjes en binnen beeld, maar nog wat
gelijkmatig van vorm. Handen zijn nog wanten zonder losse duim (STIJL 3.5), voeten nog kort. De stemmingen "rustig" en
"vrolijk" verschillen op 96 px te weinig; GH §3.6 geeft de getallen om dat in de echte tekenaar op te lossen. Vergelijking
proef 1 met proef 2: `shots/06-proef1-proef2.png`.

---

## Voor de groepseigenaar

1. **Outfitplaatsen 2 / 4 / 6 in plaats van 1 / 3 / 6** (01 v2 §13). Nu een outfit per klussoort ertoe doet, is één plek voor
   een gratis speler te weinig. Het blijft gemak, geen kracht (besluit 3). Ontwerp 01 moet de tabel aanpassen als u akkoord gaat.
2. **Achtergrond als eigen term in de kansformule van 01 §6.2** (`achtergrond 0..4`, alleen op de eigen klussoort), buiten het
   kledingplafond, en wisselen 72 uur gratis, daarna 1 × I(r) eens per 30 dagen (in plaats van "7 dagen één keer gratis").
3. **Grens voor "alleen Gewone kleding"**: 59% van het beste in plaats van de 80% die advies 05 noemde. Ik stel voor dit te
   accepteren (Gewoon is de eerste twee rangen alles wat er is); het alternatief is Gewone stukken sterker maken, wat de stap
   naar Ongewoon kleiner maakt.
4. **Speelwaarde per effect** (§5, botsing 3) laten narekenen door de simulatie van 01 zodra die er is; tot dan gelden de
   gewichten in `catalogus.js`.
5. **Omvang van de lancering**: ±540 tekeningen, ±370 echt nieuw. Als dat niet past in de planning, schuiven eerst snitten naar
   de update (het veld `pakket`), nooit de minigames, de maker of de prestaties. Wilt u bij de lancering minder dan 184 stukken,
   dan is 154 (gelijk aan nu) de ondergrens, want de eigenaar vroeg om meer.
6. **Voor de eigenaar** (op `docs/revamp/vragen.md` zetten): mag figuur later bij de kliniek wisselen (voorstel ja); laat de
   hoofddoek, de tulband en de kroeshaarmodellen één keer nalezen door mensen die ze zelf dragen; laat de merknamen vóór de
   lancering opzoeken in het register van BOIP en EUIPO (klasse 14, 18 en 25).
7. **Ontwerp 04 en E rechtzetten**: botlijst, LOD0 ≤ 2.000 driehoeken, maten uit `PERSOON.SKELET`, lengte 1,59 tot 1,89 m,
   bouw per zone, materiaal in een aparte maskertextuur.
8. **Ontwerp 03 en 05**: de stadwinkels verkopen geen stuk met effect dat in het klikspel niet te koop is; stadkoffers geven een
   uiterlijk met het effect van een bestaand Ongewoon stuk.
