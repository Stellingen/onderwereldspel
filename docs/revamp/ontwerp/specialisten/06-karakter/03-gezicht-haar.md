# Specialist 06-03: gezichten, haar en huid

Gelezen: `BRIEF.md`, `00-koers.md`, inventaris 05, ontwerp 06 (helemaal), `proef-persoon/persoon-proef.html` (gezicht, haar,
baard, hoofddeksel, de acht proefpersonen) en alle schermafbeeldingen in `proef-persoon/shots`. Rekenwerk aan de huidtinten
met een klein Lab-scriptje (CIELAB, D65).

## 1. Wat de beste praktijk is

1. **Herkenning zit in de grote vormen, niet in de kleine.** Op klein formaat lees je eerst silhouet (haar, hoofdvorm,
   baard, bril), dan waarde (licht/donker), pas daarna ogen, neus en mond. Regels: silhouet eerst, kenmerken groot houden,
   testen op het echte formaat en tegen de echte achtergrond, een vereenvoudigde versie maken voor kleine weergave, bij
   uitdrukkingen één ding tegelijk veranderen en de rest stil houden (Nerdbot, punt 1, 2, 5, 7, 9).
2. **Uitdrukkingen**: woede, angst, walging, verdriet en plezier worden overal herkend. Echt plezier zit ook in de ogen
   (onderooglid omhoog, kraaienpootjes), angst in een opgetrokken bovenooglid en horizontaal gerekte lippen, verdriet in
   opgetrokken binnenhoeken van de wenkbrauwen (Ekman 1993). Dat is genoeg voor vier tot zes cartoonstanden.
3. **Huidtinten**: ongeveer tien tot twaalf tinten is wat mensen nog betrouwbaar uit elkaar houden (Monk Skin Tone Scale,
   10 tinten, CC-BY). Tint is geen ras: per helderheid hoort er variatie in ondertoon (Google over de Monk-schaal).
   Schaduw op huid wordt niet grijzer maar warmer en voller; bij donkere huid licht en donker vanuit de eigen middentoon
   duwen en corrigeren met de tegenkleur (Creative Bloq). De Sims 4 moest strepen en vlekken op wangen en neus van donkere
   huid repareren en vond dat één egale basistint per lichaam schaduw pas goed leesbaar maakte (EA, skin tones update).
4. **Haar van zwarte mensen** is de plek waar spellen het vaakst fout gaan: kroeshaar met de textuur van steil haar,
   een "grappige" reuzenafro, cornrows als vlakke mat, locs zonder vorm, kale plekken in plaats van scheidingen
   (Dove/Unilever "Code My Crown"; TechRadar). Goed: echte haarlijn en scheidingen, textuurtype 1 tot 4 als leidraad,
   ongelijkmatige krullen (KQED over Curly-Cue: zonder uitschieters lijkt het "een glimmende koperen veer").
   Code My Crown noemt hoofddoek/headwrap als gewone stijlkeuze en raadt aan de scheiding eerst te tekenen.
5. **Inclusief kiezen**: genderneutrale kleding, make-up als eigen categorie, veel lichaamstypen (Xbox avatar editor).
   Hoofddoek in de karaktermaker opnemen, met zorg en zonder karikatuur, en moslims als gewone mensen laten zien
   (Game Developer, "How and why you should better represent Muslims").

## 2. Toets: wat goed is en wat zwak

**Goed in ontwerp 06 en de proef**
- Eén model en één tekenaar; huid krijgt een warme schaduw (`tonen(c,1)`) en stof een koele. Dat is de juiste richting.
- Ogen met wit, iris, rand, pupil, lichtpunt, ooglidplooi en onderooglid (`hoofd()`, r. 177-189): de basis voor
  een realistischere toets staat. Kees (boos, snor, litteken, haakneus) en Dennis (zijscheiding, blauwe ogen) zijn
  het sterkst: die herken je ook klein.
- Baardkleur los van haarkleur, wenkbrauwkleur afgeleid van haar en donkerder bij blond (`bc`, r. 191). Goed.
- De bril als kenmerk zonder bonus, en kenmerken zonder bonus in stap 4. Goed.

**Fout of zwak**
1. **Iedereen heeft hetzelfde gezicht met een andere pruik.** Ogen staan bij alle acht op `oy=51`, `x=c±7,4`;
   wenkbrauw `oy-6,2`, neusbasis `62,2`, mond `68,6` (r. 177-203). Alleen de buitencontour verschilt. Op 48 px (hoofd-
   uitsnede 68 eenheden breed, dus 0,71 px per eenheid) is het verschil tussen mond gewoon en smal 1,8 px, tussen
   wenkbrauw dun en dik 1,1 px, tussen ogen rond en smal ±1 px: onzichtbaar.
2. **Het huidpalet heeft geen ondertonen.** §3.4 zegt "ondertoon wisselt warm en olijf", maar gemeten loopt de tint
   (Lab-hoek) alleen af van 68° naar 47°: twaalf stappen van één oranjebruine lijn. Geen roze-koele lichte huid, geen
   olijf, geen koel-diepe donkere huid.
3. **Eén schaduwrecept voor alle huid.** `mix(mul(c,.8),'#7d2f27',.17)` maakt lichte huid modderig rozebruin en verdwijnt
   op h11/h12. De omtrek `mul(c,.42)` heeft op h12 tegen de kaartachtergrond (`#161a22`) een contrast van 1,2: Yara's en
   Ricardo's hoofd lossen op in het donker (shot 02). Blos `#d9624f` met vaste dekking wordt op h12 twee bruinrode vlekken
   die op blauwe plekken lijken (Yara, shot 02).
4. **Haarlijn als helm.** `haarVoor` tekent elk kapsel als gesloten vorm met volle omtrek, ook langs de haarlijn. Buzz
   (Kees) leest als muts, de afro (Yara) als koepel met een rand ervoor, de bob (Joke) als kader, lang haar (Bram) als
   gordijn. De afro valt bovendien buiten de viewBox van het hele lichaam (shot 01 en 02: kruin afgesneden).
5. **Textuur bestaat niet.** Er is geen onderscheid steil, golvend, krullend, kroes: "krullen" en "afro" zijn de enige
   niet-steile kapsels; vlechten, twists, locs en bantu knots ontbreken in de proef. Kroeshaar alleen als afro en
   cornrows is precies het tokenpatroon uit bron 4.
6. **Baarden zonder textuur.** Stoppels = `mix(baard, huid, .25)` op 32%: op Dennis grijze vegen, op donkere huid niets.
   Ricardo's volle zwarte baard op h11 is één vlak waar de mond in zweeft. Bram's sik is een bruine stip.
7. **Leeftijd zie je niet klein.** Rimpels zijn lijnen van 0,75 eenheid (0,5 px op 48 px). Joke (vijftiger) oogt veertig,
   Bram (twintiger, smal + spitse kin + lang haar) oogt het oudst.
8. **Vrouw/man zit vast aan figuur.** Wimpers en sterkere blos alleen bij `fig==='v'` (r. 163, 185); lipkleur standaard
   afhankelijk van figuur (r. 203). Figuur n bestaat in de proef niet. Make-up is maar één veld (`lip`).
9. **Stemming**: `uitstraling` koel trekt de mondhoek omlaag; Sanne oogt daardoor chagrijnig, niet koel. Gespannen
   ontbreekt, terwijl minigames juist die stand het meest nodig hebben.
10. **Geen hoofddoek, tulband of wikkel.** Ook geen regel voor haar onder hoeden behalve "pet = korte stukjes langs de
    slaap" (r. 237-240). De paardenstaart onder de beanie (Sanne) wordt een kabel langs de rechterschouder.
11. Kleinigheden: litteken heeft op elke huid dezelfde roze menging; oogwit `#efe9e2` gloeit op h12; tattoo-plek
    `onderarm` met `kant` in de proef tegenover `onderarm-l` in het model; wenkbrauw `gebroken` dubbelt met kenmerk
    litteken-wenkbrauw.

## 3. Aanbevelingen

### 3.1 Gezichtsonderdelen met aantallen

Regel: elke keuze in een groep verschilt van de buurkeuze met **minstens 3 eenheden** in de hoofduitsnede (2 px op 48 px)
op de plek waar hij het meest verschilt. Wat dat niet haalt, wordt samengevoegd. Posities worden parameters, geen
constanten: `oy`, oogafstand, neuslengte en mondhoogte volgen uit vorm en keuzes.

| Groep | Aantal | Keuzes (vet = standaard) | Wat het verschil groot maakt |
|---|---|---|---|
| Hoofdvorm | 6 | **ovaal**, rond, hoekig, lang, hart, peer | lang: kin 5 lager; peer: kaak +3 breder dan wangen |
| Kaak | 3 | smal, **gewoon**, breed | ±2,5 per kant op kaakhoek |
| Kin | 3 | **rond**, spits, gespleten | spits 3 lager; gespleten: kuiltje van 2 |
| Jukbeen | 3 | vlak, **gewoon**, hoog | lichtvlek en schaduwband 3 hoger of lager |
| Oogvorm | 5 | **amandel**, rond, smal, hangend, opgetrokken | openingshoogte 2 / 3,2 / 4,4; kanteling ±1,5 |
| Ooglid | 3 | **dubbele plooi**, enkel ooglid, overhangend | enkel: geen plooilijn, lid tot de wimperlijn; overhangend: plooi over de lijn |
| Oogafstand | 3 | dicht, **gewoon**, wijd | ±1,6 per oog (3,2 samen) |
| Oogkleur | 8 | zoals nu | |
| Wenkbrauw vorm | 6 | **recht**, boog, hoekig, rond, borstelig, getekend | |
| Wenkbrauw dikte | 3 | dun 1,6, **gewoon** 2,4, dik 3,4 | in `lod:laag` ×1,4 |
| Neus | 6 | **recht**, breed, smal, haak, stomp, lang | breedte 5 / 9,5 / 4; lang: basis 3 lager |
| Mond | 5 | **gewoon**, breed, smal, scheef, klein | breedte 10 / 14 / 7 |
| Lippen | 3 | dun, **gewoon**, vol | onderlip 2 / 3,5 / 5 hoog |
| Oren | 4 | klein, **gewoon**, groot, afstaand | afstaand: 2 verder uit het hoofd |
| Leeftijd | 4 | twintiger, **dertiger**, veertiger, vijftiger | zie 3.5 |
| Rustuitstraling | 4 | **rustig**, vrolijk, koel, nors | koel = oogleden 15% lager, mond recht; nors = mondhoeken omlaag |

Dat zijn 66 keuzes in 16 groepen in plaats van 47 in 10. Het grootste effect op herkenning hebben hoofdvorm, kaak,
oogafstand, wenkbrauwdikte, neus en lippen; daarom zijn die groter gemaakt, niet de oogkleur.

### 3.2 De 12 huidtinten met schaduw

Twaalf tinten, gelijkmatig in helderheid (L* 89 tot 17, stappen 4 tot 9), met vier ondertonen verspreid over het hele
bereik. Schaduw: donkerder, voller en roder (tinthoek −8°, bij olijf −4°), nooit grijzer. Licht: bij lichte huid warm,
bij donkere huid helder en verzadigd (geen grauwe "asgrijze" glans). Glans: puntje op neusrug, voorhoofd en jukbeen,
warm wit bij licht, koel bij donker (donkere huid toont glans sterker). Blos en lip zijn per tint uitgerekend.

| id | ondertoon | basis | schaduw (s) | diep (d) | licht (h) | glans | blos | lip (l0) | omtrek | L* |
|---|---|---|---|---|---|---|---|---|---|---|
| h01 | koel | `#f6dccd` | `#d2b4a7` | `#b3968c` | `#fff1e3` | `#ffffff` | `#fdc2bb` | `#eabaaf` | `#604b43` | 89 |
| h02 | neutraal | `#f0cfae` | `#d0a788` | `#b38c71` | `#ffe6c8` | `#fffffb` | `#ffada4` | `#f1a898` | `#604633` | 85 |
| h03 | warm | `#e7bb92` | `#ca946e` | `#af7b5b` | `#f7d4ae` | `#fff8e6` | `#ff948b` | `#ec937f` | `#5b402e` | 79 |
| h04 | olijf | `#d8b384` | `#ba8f5f` | `#a2774e` | `#eacda2` | `#fff0de` | `#f98980` | `#e48975` | `#553e29` | 75 |
| h05 | warm | `#c99670` | `#af7251` | `#975d43` | `#dcb18d` | `#edd8c6` | `#df6f68` | `#cc715e` | `#503325` | 66 |
| h06 | olijf | `#b38b58` | `#986b36` | `#84572a` | `#c8a778` | `#e2cbb7` | `#d45d57` | `#c1614e` | `#47301d` | 61 |
| h07 | warm | `#a67150` | `#8f5136` | `#7a402b` | `#bd8e68` | `#a0c0cc` | `#b74b46` | `#a7503f` | `#44271b` | 52 |
| h08 | neutraal | `#8d5e40` | `#774028` | `#65311f` | `#a57c58` | `#8facb7` | `#9c3936` | `#8d3f30` | `#3c2015` | 44 |
| h09 | olijf | `#7b5732` | `#643d17` | `#562f10` | `#93754d` | `#86a3ae` | `#8f2f2d` | `#823628` | `#351e0d` | 40 |
| h10 | koel | `#64402f` | `#50271b` | `#421c14` | `#7f5e48` | `#788c94` | `#6a2321` | `#60281e` | `#31140a` | 31 |
| h11 | neutraal | `#4c3124` | `#391b11` | `#2e1106` | `#684f3e` | `#6b7a80` | `#4f1816` | `#481d14` | `#280f02` | 23 |
| h12 | koel | `#3a261e` | `#29120a` | `#250f08` | `#574439` | `#626d71` | `#3a110e` | `#35150d` | `#220e06` | 17 |

Gebruik: blos als radiaal verloop op 22% dekking (niet 16% vaste kleur), glans op 35% en alleen als stip of streep.
Lip l0 krijgt twee tinten: buitenrand `lip`, binnenkant `mix(lip, blos, .4)`. Oogwit: `mix('#efe9e2', basis, .12)`.
Omdat de omtrek op h10-h12 tegen een donkere achtergrond wegvalt, draagt het **koele randlicht** daar het silhouet:
randlichtband rechts 1,6 breed bij h09-h12 (nu 1,4 voor alles), en portrettegels krijgen een middentoon als achtergrond
(verloop `#3a4252` → `#262c38`), nooit de kaartkleur `#161a22`. In 3D dezelfde tabel als vertexkleur per vlak.

Afgeleiden voor kenmerken:
- **Litteken**: L* > 55: `mix(basis, '#f0c4b8', .5)`; L* ≤ 55: lichter en minder verzadigd (`licht` op 70%) met aan één
  kant een `diep`-lijn van 0,6, zodat het verheven lijkt.
- **Tattoo-inkt**: `mix(mul(basis,.45), '#1d2a3c', .55)` op 85%, motief minimaal 6 eenheden; kleurinkt (rood, groen)
  alleen tot h07 echt zichtbaar, daarboven donkerder weergeven zoals in het echt.
- **Sproeten en moedervlek**: `schaduw` resp. `diep` van de eigen tint, niet `mul(sk,.72)`.

Haar: de 12 natuurkleuren blijven; voeg bij de kapper 4 verfkleuren toe (pastelroze, blauw, paars, zilver) zonder bonus.
Elke haarkleur krijgt eigen tonen: zwart `#1a161b` kan niet donkerder, dus daar schaduw op `#0e0c10` en een koele glans
`#4a5266`. Steil en golvend haar: glansband (anisotroop, 25% breed); krullend en kroes: geen band, matte lichte kruin.

### 3.3 Kapsels: textuur als eigen keuze, 30 modellen

Nieuw veld `haar.textuur`: **steil**, golvend, krullend, kroes (type 1, 2, 3, 4 van Andre Walker, als leidraad). Textuur
verandert vier dingen per kapsel: volume (×1 / 1,05 / 1,15 / 1,25), contour (glad, golf, kleine schulpen, fijne
onregelmatige schulpen), binnenlijnen (lange strengen, S-lijnen, spiralen, fijne korrel) en glans (zie 3.2). Zo kosten
30 modellen geen 120 tekeningen. Alle kapsels staan open voor elke figuur; figuur bepaalt alleen de volgorde.

| # | Kapsel | Lengte | Texturen | Beschrijving |
|---|---|---|---|---|
| 1 | kaal | - | - | glans op de kruin, schaduw van de schedel, stoppelrand optioneel |
| 2 | millimeter | kort | alle | korrel op de huid, geen omtrek langs de haarlijn |
| 3 | kalend | kort | alle | inhammen of kruin (2 standen), rest millimeter of kort |
| 4 | fade | kort | alle | boven 1-3 cm, zijkant verloopt naar huid; kroes met scherpe lijn (line-up) |
| 5 | kort klassiek | kort | steil, golvend, krullend | |
| 6 | zijscheiding | kort | steil, golvend | scheiding als lijn met huid zichtbaar |
| 7 | kuif | kort | steil, golvend | |
| 8 | undercut | kort/middel | steil, golvend | lang boven naar achter, zijkant kort (vervangt "opgeschoren") |
| 9 | krullen kort | kort | krullend, kroes | krullen boven, zijkant fade |
| 10 | kort natuurlijk | kort | kroes | rond kortgeknipt kroeshaar met een geschoren scheidingslijn |
| 11 | hanenkam | kort | steil, kroes | kroes = frohawk (vervangt "stekels") |
| 12 | bob | middel | alle | kroes-bob en krullen-bob met volume onderaan |
| 13 | pony | middel | steil, golvend | schouderlengte met rechte pony |
| 14 | halflang los | middel | alle | tot de kaak, voor elke figuur |
| 15 | afro | middel | kroes | rond, verzorgd, hooguit 1,3× hoofdbreedte; onregelmatige rand, geen helm |
| 16 | afro met fade | middel | kroes | volume boven, zijkant kort |
| 17 | afro puff | middel | krullend, kroes | één bol achter op de kruin, strak naar achter, edges optioneel |
| 18 | twists | middel | kroes | tweestrengs twists tot de kaak, elk eigen streng |
| 19 | bantu knots | kort | kroes | 5 knotjes met zichtbare scheidingen in een raster |
| 20 | locs | middel/lang | krullend, kroes | 14 tot 18 aparte locs, verschillende dikte, tot schouder of borst (2 lengtes) |
| 21 | cornrows | kort | kroes | 7 rijen recht naar achter, scheidingen als huidlijnen, vlechtpatroon per rij |
| 22 | box braids | lang | kroes | losse vlechtjes tot de borst; ook als staart (variant) |
| 23 | lang los | lang | alle | krullend en kroes breder onderaan, niet plat |
| 24 | lang middenscheiding | lang | steil, golvend | |
| 25 | paardenstaart | lang | alle | hoge en lage stand; krullend en kroes: dikke pluim |
| 26 | twee vlechten | lang | alle | |
| 27 | knot | middel | alle | hoge knot op de kruin (dot) |
| 28 | manbun | middel | alle | lage knot achter, zijkant mag fade |
| 29 | knot laag | lang | alle | strak naar achter, knot in de nek |
| 30 | half op | lang | alle | bovenste helft in een knotje, rest los |

**Hoofdbedekking** (eigen keuze in stap 3, geen kleding, geen bonus, kost niets, ligt over het kapsel): geen, **hoofddoek**
(strak om het gezicht, over de schouders), hoofddoek los (rond gewikkeld met losse punt), wikkel (headwrap, hoog
geknoopt), tulband (dastar), durag. Zes keuzes, elk in alle stofkleuren uit het palet. Hoofddoek bedekt haar, oren en
nek en blijft in elke situatie staan (ook `bajes`, `zwem`, `klus`); in de bajes wordt hij effen grijs.

Tekenregels voor haar:
- Omtrek alleen op het buitensilhouet. De haarlijn op het voorhoofd krijgt geen lijn maar een zachte overgang (verloop van
  haarkleur naar `schaduw` van de huid in 1,5 eenheid) en bij kroes optioneel **edges** (baby hairs, 3 krulletjes).
- Scheidingen zijn huid (`basis` met `schaduw`-randje), nooit een kale vlek.
- ViewBox van het hele lichaam krijgt 30 eenheden kruinruimte (`0 -30 220 430`), anders valt elke afro, knot of hoed bij
  lengte 3-4 eraf.

### 3.4 Baarden en snorren (12) en make-up

| # | Baard | Beschrijving |
|---|---|---|
| 1 | geen | |
| 2 | stoppels licht | stippelpatroon op 18% in baardkleur over kaak, kin en bovenlip |
| 3 | stoppels zwaar | zelfde patroon op 34% plus een donkere rand langs de kaaklijn |
| 4 | potloodsnor | smalle lijn langs de bovenlip |
| 5 | snor | volle snor tot de mondhoeken |
| 6 | hoefijzer | snor die langs de mondhoeken naar de kin loopt |
| 7 | sik | snor en kinbaard rond de mond (goatee) |
| 8 | kinbaardje | alleen een plukje onder de onderlip |
| 9 | kaakbaard | smalle strook langs de kaak van oor tot oor, wangen en bovenlip vrij |
| 10 | kortebaard | 1 cm vol, volgt de kaak |
| 11 | volle baard | 3 cm, 4 eenheden onder de kin |
| 12 | lange baard | tot het borstbeen, puntig of rond (2 standen) |

Bakkebaarden worden een vinkje bij elk kapsel (aan/uit), niet een baard. Baarden volgen `haar.textuur`: kroes en krullend
krijgen een onregelmatige schulprand en korrel in plaats van strengen. De mond ligt altijd boven de baard, met een
`diep`-schaduw van 1 eenheid eronder, zodat hij niet zweeft. Op donkere huid krijgt een zwarte baard de koele haarglans uit
3.2, zodat hij zich van de huid losmaakt.

**Make-up** (eigen groep in stap 2, voor elke figuur, gratis te wisselen): oogschaduw (geen + 6 kleuren), eyeliner
(geen, dun, vleugel), wimpers (natuurlijk, vol, lang), blos (uit, zacht, sterk; tint uit 3.2), lippen (huideigen + 7: nude
per tint = `lip` op 60% verzadiging, roze, rozenhout, rood, bordeaux, bruin, pruim). Wimpers en blos hangen dus niet meer
aan figuur v; de standaard bij v is wimpers "vol", blos "zacht", bij m en n "natuurlijk" en "uit".

**Kenmerken** (aanvulling op het model): litteken (wenkbrauw, wang, neusbrug, lip, kin, hand); tattoo (zoals ontwerp 06);
piercing (oorlel, oor helix, beide oren, neus stud, neus ring, septum, wenkbrauw, lip) in goud of zilver; sproeten (licht,
veel); moedervlek (3 plekken); pigmentvlekken (vitiligo, 2 patronen); gouden tand; bril. Wenkbrauw "gebroken" vervalt als
vorm: dat is het litteken op de wenkbrauw.

### 3.5 Vrouw, man en neutraal

Alle keuzes uit 3.1 tot 3.4 gelden voor alle drie. Figuur zet alleen standaarden: hoofdbreedte (m 33,6, n 32,6, v 31,6),
kaak (m gewoon, n gewoon, v smal), wenkbrauw (m gewoon, n gewoon, v dun), make-up (zie 3.4) en de volgorde van kapsels.
De proef moet een negende persoon krijgen met figuur n (bijvoorbeeld h07, halflang los krullend, kinbaardje uit, wimpers
natuurlijk) om te laten zien dat n geen "half verkleed" figuur is.

**Leeftijd zichtbaar op 48 px** door vorm en waarde, niet door lijnen: dertiger neus-mondplooi; veertiger plus wallen
(`schaduw` 30% onder het oog) en dunnere lippen (−0,5); vijftiger plus kaak 1,5 lager en zachter (wangzakjes), wenkbrauw 1
lager, oogopening 10% kleiner en grijze slapen standaard bij Willekeurig. Fijne rimpels alleen in `lod:hoog`.

### 3.6 Uitdrukkingen voor meldingen en minigames

Stemming legt verschuivingen over het rustgezicht (in eenheden, + is omhoog). Elke stand verschilt van rustig met ≥ 3
eenheden op minstens twee plekken, zodat hij op 48 px leesbaar is.

| Stemming | Wenkbrauw binnen / buiten | Bovenlid open | Onderlid | Mondhoeken | Mond open | Extra |
|---|---|---|---|---|---|---|
| rustig (neutraal) | 0 / 0 | 100% | 0 | 0 | 0 | |
| blij | +1 / +1 | 85% | +1,2 | +2 | 1,5, boventanden | wangen +1 met `licht`, kraaienpootjes vanaf dertiger |
| boos | −3 / +0,8 | 75% | +0,8 | −1 | 0 (lippen 60% dun) of 2 met tanden (schreeuw) | neusvleugels +0,5 breder, rimpel tussen de wenkbrauwen |
| gespannen | +2 / 0 | 115% | +0,5 | 0, breedte ×1,12 | 0,8, tanden op elkaar | zweetdruppel bij de slaap (alleen `lod:hoog` en `midden`) |
| bang | +3 / +1,5 | 130% | 0 | −0,5, gerekt | 3 | iris 85% |
| pijn | +2 / −1 | 25% | +1,5 | scheef −1 / +0,5 | 2 met tanden | |

Plus twee hulpframes: knipper (bovenlid 10%) en praten (mond open 1 en 2,5). Meldingen gebruiken het 48 px-portret met
stemming: blij bij winst, gespannen bij een lopende klus of hoge hitte, boos bij verlies of arrestatie, bang bij politie op
je hielen. `uitstraling` blijft alleen de rusttoestand; "koel" trekt niet meer de mondhoek omlaag (zie 3.1).

### 3.7 Haar met hoeden en capuchons

Regel: **de hoed past zich aan het haar aan, het haar verdwijnt nooit stilletjes.** Elk kapsel krijgt een hoedprofiel:

| Profiel | Kapsels | Pet / helm | Beanie / bontmuts | Gleufhoed, borsalino, baret | Capuchon |
|---|---|---|---|---|---|
| plat | 1-4, 10, 21 | haar weg, fade-rand bij slaap en nek zichtbaar | idem | idem | haar weg |
| kort | 5-9, 11, 19 | 2 eenheden onder de rand langs slaap en nek | idem | idem | pony/kuif 2 eenheden zichtbaar |
| volume | 15-18 | pet 8% groter, haar puilt bij slaap en nek uit; helm: niet kiesbaar | muts slouchy (+25% hoog) | hoed 10% groter, haar puilt onderuit | capuchon 15% ruimer, haarrand rond het gezicht |
| lang los | 12-14, 20, 22-24, 30 | haar valt onder de rand langs het gezicht en achter de schouders | idem | idem | strengen voor de schouders in de capuchon |
| staart | 25-26, 27-29 | staart door de opening achter de pet; hoge knot wordt lage knot | knot wordt lage knot onder de muts | knot laag | staart in de capuchon, niet zichtbaar |

Hoofdbedekking (3.3) met hoofddeksel: hoofddoek plus pet, beanie, helm of capuchon mag (de pet zit over de doek); hoofddoek
plus gleufhoed, baret of bontmuts toont de doek alleen. Skimasker gaat over alles heen. Tulband en durag: alleen helm en
capuchon. Een kledingstuk dat niet samengaat, staat in de kast met de tekst "Gaat niet samen met je hoofddoek" en wordt in
de spec overgeslagen, nooit stil weggelaten in de tekening.

### 3.8 Wat er aan de proef moet veranderen (per persoon)

| Persoon | Wat werkt | Wat moet anders |
|---|---|---|
| Dennis | zijscheiding, blauwe ogen, kaak | stoppels als stippels i.p.v. grijze veeg; neus-mondplooi zachter (hij oogt veertig); oren 2 hoger |
| Sanne | muts, groene ogen, oorbellen | staart onder muts volgens 3.7 (lage knot); spitse kin minder spits; "koel" zonder hangende mond |
| Mo | glimlach, pet | fade-rand onder de pet tonen; ronde ogen groter maken (nu nauwelijks anders dan amandel) |
| Ricardo | kaal hoofd met glans | baard met textuurrand en koele glans, mond boven de baard; randlicht zodat het hoofd niet wegvalt |
| Joke | bril, rode lippen, bob | wenkbrauwen dun maar met eigen, donkerder kleur; leeftijd via 3.5; bob zonder harde binnenrand; sproeten groter |
| Kees | het beste gezicht van de acht | buzz als korrel op de huid zonder omtrek; litteken met tweekleurrecept |
| Yara | lipkleur, neus, oorbellen | afro met onregelmatige rand en zonder band, binnen de viewBox; blos 22% radiaal; oogwit en amber iris minder fel; randlicht |
| Bram | bril, lang haar | haar zonder gordijnrand; sik als echte goatee; smal gezicht met gewone kin zodat hij twintig oogt |

Verder: alle acht krijgen eigen `oy`, oogafstand, neuslengte en mondhoogte uit 3.1 (nu identiek); voeg een negende (figuur
n) en een tiende (hoofddoek, h09, make-up met eyeliner) toe; maak een tweede shot met alle tien als 48 px-portret op de
middentoonachtergrond, plus de vier stemmingen van één persoon. Zet in `lod:laag` (≤ 96 px): wenkbrauw ×1,4, mondlijn ×1,3,
ogen ×1,15, geen rimpels, sproeten als 6 grotere stippen, stoppels als vlak.

**Acceptatietest** (naast die van ontwerp 06): 24 vaste portretten op 48 px in grijswaarden; drie mensen die het spel niet
kennen moeten bij 10 willekeurige paren zeggen "zelfde of andere persoon" met ≥ 90% goed. Daarnaast per huidtint één
schermafbeelding op de kaartachtergrond en op de portrettegel (randlicht zichtbaar, geen bruinrode vlekken).

## 4. Wat eruit kan en wat moet blijven

- **Eruit**: wenkbrauw "gebroken" (wordt litteken), kapsels "stekels" en "opgeschoren" (worden hanenkam en undercut),
  "krullen-lang" en "golvend" als losse kapsels (worden textuur), baard "bakkebaarden" (wordt vinkje), het vaste blos-rood,
  de ene schaduwkleur voor alle huid, wimpers en blos gekoppeld aan figuur.
- **Blijven**: het oog (wit, iris, rand, lichtpunt, plooi), warme schaduw op huid en koele op stof, losse baardkleur,
  12 haarkleuren, kenmerken zonder bonus, kapper en kliniek met prijzen uit ontwerp 06 §5.4 (hoofdbedekking en make-up
  gratis, net als uitstraling).

## 5. Vijf beslispunten voor de hoofdontwerper

1. **Nieuw huidpalet met ondertonen en een schaduwtabel per tint (3.2).** Advies: overnemen, ook als vertexkleuren in 3D.
   Risico als we het niet doen: donkere huid wordt modderig of verdwijnt in de donkere interface, lichte huid oogt vies;
   precies de klacht waar grote spellen publiekelijk op zijn afgerekend.
2. **Haartextuur als eigen veld en 30 kapsels met twaalf kroes- en krulmodellen (3.3).** Advies: ja; procedureel per
   textuur, dus ±30 vormen. Risico: kroeshaar blijft afro plus cornrows, en zwarte spelers kunnen zichzelf niet maken.
3. **Hoofdbedekking als vaste keuze zonder bonus, die in geen enkele situatie verdwijnt (3.3, 3.7).** Advies: ja, en de
   eigenaar laat het één keer nalezen door iemand die er zelf een draagt. Risico: wie een hoofddoek draagt, kan zichzelf
   niet maken, of de doek verdwijnt in de bajes en dat voelt als een sneer.
4. **Gezichtsgeometrie als parameters met een minimumverschil van 3 eenheden en een 48 px-test (3.1, 3.8).** Advies: ja,
   en `lod:laag` voor alle portretten. Risico: iedereen heeft hetzelfde gezicht onder een ander kapsel, en in ranglijst,
   familie en meldingen is niemand te herkennen.
5. **Hoedprofielen: de hoed past zich aan het haar aan (3.7).** Advies: ja, vijf profielen in één tabel, zelfde in 2D en 3D.
   Risico: afro's en knotten verdwijnen onder een pet (lijkt kaal), of steken door de hoed heen; spelers met volume kiezen
   dan geen hoofddeksels en missen de helft van de kledingbonussen.

## Bronnen

[1] Monk Skin Tone Scale (Wikipedia): https://en.wikipedia.org/wiki/Monk_Skin_Tone_Scale
[2] Dove en Unilever, Code My Crown (gids voor zwart haar in spellen): https://www.unilever.com/files/code-my-crown-dove-unilever-guide.pdf
[3] TechRadar, Black hair and black bodies in gaming: https://www.techradar.com/features/black-hair-and-black-bodies-in-gaming
[4] KQED, Curls, coils and pixels: researchers crack the code on Black hair animation: https://www.kqed.org/news/12045768/curls-coils-and-pixels-researchers-crack-the-code-on-black-hair-animation
[5] EA, The Sims 4 skin tones update: https://ea.com/games/the-sims/news/november-skin-tones-update
[6] Xbox Wire, New Avatar Editor Debuts to Xbox Insiders: https://news.xbox.com/en-us/2018/06/18/new-avatar-editor-debuts-to-xbox-insiders/
[7] Game Developer, How and why you should better represent Muslims in your games: https://gamedeveloper.com/design/how-and-why-you-should-better-represent-muslims-in-your-games
[8] Creative Bloq, 10 tips for painting skin tones: https://www.creativebloq.com/advice/painting-skin-tones
[9] Nerdbot, Character design for small images: https://nerdbot.com/2026/09/25/character-design-for-small-images/
[10] Ekman, Facial expression and emotion (American Psychologist, 1993): https://sanlab.psych.ucla.edu/wp-content/uploads/sites/31/2016/03/Ekman-American_Psychologist_1993.pdf
