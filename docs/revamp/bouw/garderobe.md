# Garderobe van één man (18 december, PC2)

Besluit eigenaar 18 december (STIJL.md): één man, gestileerd realisme, ouder met de rang. Dit is de lijst waar de tekenaars van
tekenen en de regels van de winkel. Bron in de code: `gedeeld/persoon/catalogus.js` (rijen, `STANDAARD`, `GETEKEND`). Deze
tabel komt uit die bron; verandert de bron, schrijf hem dan opnieuw.

In totaal 172 stukken in 59 snitten met 459 kleurvarianten.
Nu klaar (getekend en op een plek die de kast kent, dus in de winkel): 172.

| Plek | Straat | Midden | Top | Samen |
|---|---|---|---|---|
| hoofd | 7 | 3 | 4 | 14 |
| gezicht | 7 | 2 | 1 | 10 |
| mond | 1 | 1 | 2 | 4 |
| oor | 3 | 1 | 1 | 5 |
| nek | 9 | 4 | 4 | 17 |
| bovenlijf | 9 | 5 | 3 | 17 |
| jas | 5 | 7 | 6 | 18 |
| overjas | 1 | 2 | 4 | 7 |
| handen | 5 | 1 | 3 | 9 |
| pols | 6 | 4 | 5 | 15 |
| ring | 3 | 4 | 4 | 11 |
| riem | 3 | 2 | 1 | 6 |
| tas | 4 | 2 | 2 | 8 |
| broek | 7 | 3 | 4 | 14 |
| schoenen | 7 | 5 | 5 | 17 |
| **samen** | 77 | 46 | 49 | 172 |

## Lagen en prijzen

- **Straat**, rang 0 tot 6 (Gewoon en Ongewoon): hoodies, bombers, trainingsjacks en -broeken, spijkerbroeken, cargo, sneakers, petten en mutsen.
- **Midden**, rang 7 tot 11 (Zeldzaam): leren jassen, coltruien, overhemden, donkere jeans, pantalons, laarzen, zonnebrillen.
- **Top**, rang 12 tot 19 (Episch, en Legendarisch dat je alleen verdient): pakken, gilets, overjassen, maatoverhemden, leren schoenen, hoeden.
- Sieraden en bijzaken lopen door alle drie de lagen: een dun kettinkje op straat, zwaar goud en stenen bovenin.
- Prijs = `f × I(rang)` (FEITEN §8): f = 0,02 / 0,06 / 0,16 / 0,45 voor Gewoon / Ongewoon / Zeldzaam / Episch, I(r) het daginkomen van de rang.
  Een stuk kost dus 2% (Gewoon) tot bijna de helft (Episch) van wat een speler van die rang op een dag verdient. Het duurste stuk van een laag kost
  altijd minder dan het goedkoopste van de laag erboven (straat tot € 2.900, midden € 10.000 tot € 29.000, top vanaf € 100.000).
- Kopen kan vanaf de rang in de tabel; passen altijd. Legendarisch koop je niet: elk stuk heeft een route in het klikspel.

## Regels voor voor- en nadelen

Het systeem bleef zoals het was (06 §6.2 tot §6.4, FEITEN §8): acht effecten, plafonds per stuk en in totaal, sets bij 3 en 5 stukken van één stijl,
uitstraling vanaf 4 zichtbare stukken. Wat de server toepast, staat in `Catalogus.fx` (ook in `kastVoorKlus` bij de klusstart).

1. **Elk stuk heeft één tot drie voordelen en precies één nadeel.** De voordelen en het nadeel komen uit de stijl van het stuk, zodat ze
   logisch zijn en je ze in één oogopslag herkent:

| Stijl | Voordelen | Nadeel | Waarom | Uitstraling (past bij) |
|---|---|---|---|---|
| Grijze muis | hitte, kans | buit | Gewone, donkere kleren: niemand onthoudt je (minder hitte, iets meer kans), maar je sjouwt niets mee. | Onopvallend (kraak) |
| Atleet | vluchten, energie | buit | Trainingspak en sneakers: je rent weg en houdt het lang vol, maar je reist licht. | Snel (straat, smokkel) |
| Patser | buit, inkomen | hitte | Zwaar goud en opvallende stukken geven aanzien (buit, inkomen) maar trekken aandacht (hitte). | Intimiderend (geweld) |
| Zakenman | inkomen, XP | vluchten | Pak, das en nette schoenen: je praat beter (inkomen, XP), maar op leren zolen ren je niet. | Chic (fraude, invloed) |
| Tactisch | kans, vluchten | hitte | Cargo, kisten, veldhorloge: praktisch en snel (kans, vluchten), maar het oogt als leger (hitte). | Intimiderend (geweld) |
| Nachtvlinder | wachttijd, XP | energie | Clubkleren: je bent overal snel binnen (wachttijd, XP), maar lange nachten kosten energie. | Chic (fraude, invloed) |
| Dievenpak | kans, hitte | XP | Hoodie, dunne handschoenen, zachte zolen: je sluipt en breekt makkelijker in (kans, minder hitte), maar wie niet gezien wordt leert weinig. | Onopvallend (kraak) |
| Straatvechter | energie, buit | hitte | Leren jack, kisten, bokswraps: je kunt veel hebben (energie, buit), maar je zoekt het op (hitte). | Intimiderend (geweld) |
| Werkvolk | wachttijd, buit | vluchten | Donkere werkkleding: je bent snel weer aan de slag (wachttijd, buit), maar zware schoenen maken je traag. | Onopvallend (kraak) |
| Oud geld | inkomen, hitte | buit | Tweed, gilet, overjas: oud geld laat zijn zaken lopen (inkomen, minder hitte) en maakt zijn handen niet vuil (minder buit). | Chic (fraude, invloed) |

2. **Duurder is sterker in iets, niet in alles.** Per laag stijgt de netto waarde (2 / 2,75 / 3,5 / 4,25 / 5 punten) en het nadeel groeit mee
   (30% tot 52% van de bruto waarde). De controle weigert een stuk dat op dezelfde plek in elk effect minstens zo goed is als een ander stuk.
3. **Per stuk hooguit de helft van het plafond** per effect (kans 1, hitte 5, vluchten 10, de rest 5 of 6). Pas met een set en de juiste
   uitstraling kom je aan het plafond, en dan alleen voor de klussoorten die bij die uitstraling passen.
4. **Standaard per stijl en laag** (`STANDAARD` in de catalogus). Een paar stukken wijken bewust af: het skimasker (bedekt gezicht en oor,
   daarom ook vluchten), de bokswraps en de duimring (alleen energie), de werkhandschoenen (alleen wachttijd), de kasjmier sjaal en de trenchcoat
   (meer XP), het plaatje (effect van het oude stuk) en de Legendarische stukken.
5. **Uiterlijk en effect blijven los te kiezen** (06 §6.7): wat je draagt telt, wat je toont is alleen beeld.

## Plekken

- Bleven: hoofd, gezicht, oor, nek, bovenlijf, jas, handen, pols, ring, tas, broek, schoenen.
- **Erbij: `mond`** (grill; zo draag je een grill en een zonnebril tegelijk), **`overjas`** (lange jas over het colbert of het leren jack;
  nodig voor de top-outfit met pak en overjas) en **`riem`**.
- Sinds 19 december staan alle vijftien plekken in `PLEKKEN_KLAAR` (kast en tekenlijst kennen ze). Laagvolgorde: bovenlijf < jas < overjas;
  riem op de broek; grill in de mond.
- Verdwenen: geen plek. De bedekker overall/regenpak is weg; alleen het skimasker bedekt nog (gezicht en oor).

## Wat de tekenaars per stuk aanzetten

Een stuk ligt alleen in de winkel, de kast en `Persoon.stukken` als zijn id in `GETEKEND` staat (bovenin `gedeeld/persoon/catalogus.js`)
en zijn plek in `PLEKKEN_KLAAR`. Is je snit af (voor, zij, achter, elke kleurvariant, 48 px leesbaar), zet het id in `GETEKEND`, draai
`node gedeeld/persoon/catalogus.js` en `node --test tests/eenheid/catalogus.test.js`. Kolom "Klaar" hieronder: **ja** = in de winkel,
**snit** = snit nog tekenen, **plek** = getekend, wacht op de plek in de kast.

Stand 19 december: alle 172 stukken zijn getekend op het nieuwe lichaam (PC6, PC7, PC8; `public/klik/src/persoon/man/`) en staan in
`GETEKEND`. Een nieuw stuk komt pas in de winkel als het daar ook bij staat.

## Vaste ids van de drie outfits (PC1)

- Straat: `zhoodie` of `bomber`, `spijker`, `sneakers`.
- Midden: `leer`, `col`, `donkerjeans`, `laarzen`, `dunketting`.
- Top: `pakjas` + `pakbroek`, `overhemd` (wit), `overjas`, `veterschoen`, `regent` (horloge).

## Startkleren

- Nieuwe speler (`Catalogus.START`, voor de basiskleding van tekenlijst en maker): zwart T-shirt (`tee`), spijkerbroek in marine (`spijker`),
  zwarte lage sneakers (`sneakers`); zonder effect.
- Per achtergrond (`gedeeld/data/achtergronden.js`, `start`) vier eenvoudige stukken, in de kast in hun donkerste kleur, niet vanzelf aan:
  wat je in "Wie ben jij?" koos, is wat je draagt. Geen werkpak, geen oranje.

## De lijst

### Hoofd

| Id | Naam | Laag | Vanaf rang | Prijs | Voordelen | Nadeel | Snit | Klaar | Tekenbriefje (vorm, stof, kleur, herkenbaar klein) | Kleuren |
|---|---|---|---|---|---|---|---|---|---|---|
| `pet` | Zwarte pet, klep laag | straat | 0 Groentje | € 200 | 4% minder hitte, 1 punt meer kans | 2% minder buit | pet | ja | Baseballpet met gebogen klep laag over de ogen, katoen, effen; op klein formaat: donkere klep die de ogen in schaduw zet. | zwart, antraciet, marine, olijf |
| `muts` | Gebreide muts | straat | 1 Straatschoffie | € 260 | 4% minder hitte, 1 punt meer kans | 2% minder buit | beanie | ja | Strak gebreide muts met omgeslagen rand, ribbelbreisel; op klein formaat: ronde kop zonder klep met lichte randlijn. | zwart, antraciet, grijs, marine, olijf |
| `kadecap` | Pet met platte klep | straat | 0 Groentje | € 200 | 1% sneller energie, 1% meer buit | 1% meer hitte | pet | ja | Pet met platte rechte klep, stijve voorkant; op klein formaat: horizontale klep, hoger dan de gewone pet. | zwart, antraciet, bordeaux |
| `flatcap` | Platte pet van tweed | straat | 2 Loopjongen | € 340 | 3% meer inkomen, 3% minder hitte | 1% minder buit | flatcap | ja | Platte pet van tweed, voorover gezakt boven de klep; op klein formaat: plat silhouet met korte klep, gemêleerde stof. | visgraat grijs, tweed bruin, antraciet, marine |
| `zbeanie` | Dunne zwarte muts | straat | 3 Sjacheraar | € 1.300 | 1 punt meer kans, 4% minder hitte | 1% minder XP | beanie | ja | Dunne zwarte muts zonder omslag, strak om het hoofd; op klein formaat: donkere kap die net de oren raakt. | zwart, antraciet |
| `snapback` | Snapback met gouden rand | straat | 3 Sjacheraar | € 1.300 | 2% meer buit, 4% meer inkomen | 4% meer hitte | pet | ja | Hoge pet met platte klep, dunne gouden rand langs de klep; op klein formaat: één goudlijn aan de klep. | zwart, marine, bordeaux |
| `bucket` | Vissershoedje | straat | 4 Dief | € 1.700 | 4% kortere wachttijd, 2% meer buit | 4% moeilijker vluchten | bucket | ja | Vissershoedje van katoen, rondom afhangende rand; op klein formaat: klokvorm met schuine rand. | zwart, olijf, antraciet |
| `kasjmiermuts` | Muts van kasjmier | midden | 7 Ritselaar | € 10.000 | 5% minder hitte, 1 punt meer kans, 4% kortere wachttijd | 3% minder buit | beanie | ja | Zachte muts van kasjmier, losser dan de gebreide, geen ribbel; op klein formaat: zacht volume, matte stof. | zwart, antraciet, kameel |
| `skimask` | Skimasker | midden | 8 Gangster | € 13.000 | 1 punt meer kans, 5% minder hitte, 6% makkelijker vluchten | 2% minder XP | skimasker | ja | Gebreid masker met gat voor ogen en mond, bedekt het hele hoofd; op klein formaat: donker hoofd met twee lichte openingen. | zwart, antraciet |
| `leerpet` | Leren platte pet | midden | 9 Handhaver | € 17.000 | 2% sneller energie, 3% meer buit | 6% meer hitte | flatcap | ja | Platte pet van glad leer; op klein formaat: zelfde vorm als de tweedpet, maar met glanslijn bovenop. | zwart leer, bruin leer |
| `vilthoed` | Vilten hoed met lint | top | 12 Huurmoordenaar | € 100.000 | 6% meer inkomen, 4% meer XP | 14% moeilijker vluchten | gleufhoed | ja | Gleufhoed van vilt met deuk in de bol en donker lint; op klein formaat: brede rand, lint als donkere band. | antraciet, bruin, zwart |
| `trilby` | Korte hoed met smalle rand | top | 13 Kapitein | € 140.000 | 5% meer inkomen, 4% minder hitte, 3% meer XP | 4% minder buit | trilby | ja | Korte hoed met smalle, achter opgeslagen rand en lint; op klein formaat: kleiner dan de gleufhoed, schuin naar achteren. | antraciet, zwart, kameel |
| `homburg` | Zwarte homburg | top | 15 Rechterhand | € 230.000 | 5% kortere wachttijd, 4% meer XP | 2% trager energie | homburg | ja | Stijve hoed met één gleuf en opgerolde rand, glad vilt; op klein formaat: hoge ronde bol en dikke randlijn. | zwart, antraciet |
| `lupohoed` | Gleufhoed van Maison Lupo | top | 17 Schaduwbaas | verdienen | 6% meer inkomen, 4% meer XP, 4% kortere wachttijd | 18% moeilijker vluchten | gleufhoed | ja | Gleufhoed van fijn vilt met zijden lint en strakke rand; op klein formaat: als de vilthoed, met een smalle lichte glans op de rand. | antraciet, zwart |

### Gezicht (brillen, maskers)

| Id | Naam | Laag | Vanaf rang | Prijs | Voordelen | Nadeel | Snit | Klaar | Tekenbriefje (vorm, stof, kleur, herkenbaar klein) | Kleuren |
|---|---|---|---|---|---|---|---|---|---|---|
| `mondkap` | Zwart mondkapje | straat | 0 Groentje | € 200 | 4% minder hitte, 1 punt meer kans | 2% minder buit | mondkap | ja | Stoffen mondkapje over neus en mond, elastiek achter de oren; op klein formaat: donker vlak onder de ogen. | zwart, antraciet |
| `leesbril` | Bril met dun montuur | straat | 1 Straatschoffie | € 260 | 3% meer inkomen, 1% meer XP | 3% moeilijker vluchten | bril | ja | Rechthoekige bril met dun metalen montuur; op klein formaat: twee dunne lijnen bij de ogen. | zwart, zilver, goud |
| `hoornbril` | Hoornen bril | straat | 1 Straatschoffie | € 260 | 3% meer inkomen, 3% minder hitte | 1% minder buit | bril | ja | Bril met dik montuur van hoorn, rechthoekig; op klein formaat: zware donkere rand rond de ogen. | schildpad, zwart |
| `zonnebril` | Zwarte zonnebril | straat | 2 Loopjongen | € 340 | 4% minder hitte, 1 punt meer kans | 2% minder buit | zonnebril | ja | Rechthoekige zonnebril, zwarte glazen en kunststof montuur; op klein formaat: één donkere balk over de ogen. | zwart, antraciet, bruin |
| `sportbril` | Smalle sportzonnebril | straat | 4 Dief | € 1.700 | 6% makkelijker vluchten, 2% sneller energie | 2% minder buit | sportbril | ja | Smalle omslaande zonnebril, één glas; op klein formaat: dunne gebogen streep die tot de slapen loopt. | zwart, antraciet, staal |
| `nekwarmer` | Zwarte nekwarmer | straat | 5 Inbreker | € 2.200 | 1 punt meer kans, 4% minder hitte | 1% minder XP | nekwarmer | ja | Buis van fleece over neus en kin getrokken; op klein formaat: donker vlak van neus tot hals. | zwart, antraciet |
| `piloot` | Pilotenzonnebril | straat | 5 Inbreker | € 2.200 | 2% meer buit, 4% meer inkomen | 4% meer hitte | zonnebril | ja | Pilotenbril met druppelglazen en dubbele brug, dun metaal; op klein formaat: twee druppels met een metaallijn erboven. | goud, zilver, zwart, staal |
| `clubbril` | Ronde zonnebril met rookglas | midden | 8 Gangster | € 13.000 | 1% kortere wachttijd, 5% meer XP | 2% trager energie | zonnebril | ja | Ronde zonnebril met rookglas, dun montuur; op klein formaat: twee kleine ronde vlekken. | zwart, goud, zilver |
| `goudbril` | Zonnebril met gouden montuur | midden | 9 Handhaver | € 17.000 | 3% meer buit, 5% meer inkomen | 6% meer hitte | zonnebril | ja | Zonnebril met dik gouden montuur, donkere glazen; op klein formaat: goudrand die licht vangt. | goud, rose |
| `titaanbril` | Titanium zonnebril | top | 13 Kapitein | € 140.000 | 6% meer inkomen, 4% meer XP | 14% moeilijker vluchten | zonnebril | ja | Randloze zonnebril met dun titanium montuur en getinte glazen; op klein formaat: lichte lijn, glazen half doorzichtig. | zilver, goud, zwart |

### Mond (grills, nieuw)

| Id | Naam | Laag | Vanaf rang | Prijs | Voordelen | Nadeel | Snit | Klaar | Tekenbriefje (vorm, stof, kleur, herkenbaar klein) | Kleuren |
|---|---|---|---|---|---|---|---|---|---|---|
| `zilvergrill` | Zilveren grill | straat | 2 Loopjongen | € 340 | 1% meer buit, 3% meer inkomen | 2% meer hitte | grill | ja | Zilveren kapjes over de onderste tanden; op klein formaat: zilver als de mond iets openstaat, anders onzichtbaar. | zilver |
| `grill` | Gouden grill | midden | 9 Handhaver | € 17.000 | 3% meer buit, 5% meer inkomen | 6% meer hitte | grill | ja | Gouden kapjes over boven- en ondertanden; op klein formaat: goudstreep in de mond. | goud, rose |
| `steengrill` | Grill met steentjes | top | 14 Capo | € 180.000 | 6% meer buit, 3% meer inkomen | 9% meer hitte | grill | ja | Gouden grill met steentjes in elke kap; op klein formaat: goudstreep met witte glinsterpunten. | goud, zilver |
| `diagrill` | Diamanten grill | top | 18 Consigliere | verdienen | 6% meer buit, 5% meer inkomen | 10% meer hitte | grill | ja | Grill helemaal bezet met diamanten, zilver; op klein formaat: witte lichtstreep in de mond. | zilver |

### Oor

| Id | Naam | Laag | Vanaf rang | Prijs | Voordelen | Nadeel | Snit | Klaar | Tekenbriefje (vorm, stof, kleur, herkenbaar klein) | Kleuren |
|---|---|---|---|---|---|---|---|---|---|---|
| `oorring` | Zilveren ringetjes | straat | 0 Groentje | € 200 | 4% minder hitte, 1 punt meer kans | 2% minder buit | oorring | ja | Kleine zilveren ringetjes door de oorlel; op klein formaat: één lichtpunt aan het oor. | zilver, goud, zwart staal |
| `knopje` | Stalen oorknopje | straat | 1 Straatschoffie | € 260 | 1% sneller energie, 1% meer buit | 1% meer hitte | oorknop | ja | Stalen oorknopje in de lel; op klein formaat: grijs puntje. | staal, zwart staal |
| `goudknop` | Gouden oorknopje | straat | 4 Dief | € 1.700 | 2% meer buit, 4% meer inkomen | 4% meer hitte | oorknop | ja | Gouden oorknopje; op klein formaat: goudpuntje. | goud, rose |
| `knopjes` | Diamanten knopjes | midden | 10 Soldaat | € 22.000 | 1% kortere wachttijd, 5% meer XP | 2% trager energie | oorknop | ja | Diamanten knopjes in beide oren; op klein formaat: wit glinsterpunt. | wit, zwart |
| `zwareknop` | Zware diamanten oorknoppen | top | 13 Kapitein | € 140.000 | 6% meer buit, 3% meer inkomen | 9% meer hitte | oorknop | ja | Grote vierkante diamanten oorknoppen; op klein formaat: groter wit punt met glans. | zilver, goud |

### Nek (kettingen, dassen, sjaals)

| Id | Naam | Laag | Vanaf rang | Prijs | Voordelen | Nadeel | Snit | Klaar | Tekenbriefje (vorm, stof, kleur, herkenbaar klein) | Kleuren |
|---|---|---|---|---|---|---|---|---|---|---|
| `plaatje` | Kettinkje met een plaatje van je oma | straat | 0 Groentje | € 200 | 4% minder hitte, 1 punt meer kans | 2% minder buit | ketting | ja | Dun kettinkje met een klein rond plaatje; op klein formaat: dunne lijn met één punt op de borst. | goud, zilver |
| `bandana` | Bandana om je nek | straat | 1 Straatschoffie | € 260 | 1% sneller energie, 1% meer buit | 1% meer hitte | sjaal | ja | Gevouwen bandana om de hals, punt naar voren; op klein formaat: driehoek onder de kin. | zwart, bordeaux, antraciet, olijf |
| `dunketting` | Dun kettinkje | straat | 1 Straatschoffie | € 260 | 4% minder hitte, 1 punt meer kans | 2% minder buit | ketting | ja | Dunne ketting zonder hanger, net zichtbaar in de hals; op klein formaat: haarlijn in metaal boven het sleutelbeen. | zilver, goud |
| `gebreid` | Dikke gebreide sjaal | straat | 1 Straatschoffie | € 260 | 4% minder hitte, 1 punt meer kans | 2% minder buit | sjaal | ja | Dikke gebreide sjaal, één keer omgeslagen; op klein formaat: volle rol om de hals. | antraciet, zwart, marine, olijf |
| `naamketting` | Naamketting | straat | 1 Straatschoffie | € 260 | 1% meer buit, 3% meer inkomen | 2% meer hitte | ketting | ja | Ketting met een naam in sierletters als hanger; op klein formaat: korte metalen balk op de borst. | goud, zilver, rose |
| `zilver` | Zilveren schakelketting | straat | 2 Loopjongen | € 340 | 1% meer buit, 3% meer inkomen | 2% meer hitte | ketting | ja | Zilveren schakelketting, middeldik; op klein formaat: lichte ketting met zichtbare schakels. | zilver, staal |
| `streepdas` | Gestreepte das | straat | 2 Loopjongen | € 340 | 3% meer inkomen, 1% meer XP | 3% moeilijker vluchten | das | ja | Das met schuine strepen; op klein formaat: smalle reep met twee kleuren. | bordeaux/marine, grijs/zwart, marine/rood |
| `das` | Zijden das | straat | 4 Dief | € 1.700 | 3% meer inkomen, 2% meer XP | 5% moeilijker vluchten | das | ja | Effen zijden das met kleine knoop; op klein formaat: smalle donkere reep met glans. | marine, antraciet, zwart, bordeaux, staalblauw |
| `dogtag` | Hondenpenning | straat | 4 Dief | € 1.700 | 2% sneller energie, 1% meer buit | 3% meer hitte | ketting | ja | Twee stalen plaatjes aan een bolletjesketting; op klein formaat: twee grijze rechthoekjes op de borst. | staal, zwart staal |
| `goud` | Gouden schakelketting | midden | 8 Gangster | € 13.000 | 3% meer buit, 5% meer inkomen | 6% meer hitte | ketting | ja | Gouden schakelketting, dik; op klein formaat: goudband om de hals. | goud, rose |
| `sjaal` | Kasjmier sjaal | midden | 9 Handhaver | € 17.000 | 4% meer inkomen, 3% meer XP | 8% moeilijker vluchten | sjaal | ja | Lange kasjmier sjaal, los om de nek, uiteinden naar voren; op klein formaat: twee stroken over de borst. | marine, antraciet, zwart, kameel, grijs |
| `muntketting` | Ketting met gouden munt | midden | 10 Soldaat | € 22.000 | 3% meer buit, 5% meer inkomen | 6% meer hitte | ketting | ja | Gouden ketting met grote ronde munt als hanger; op klein formaat: goudschijf op het borstbeen. | goud |
| `vlinder` | Vlinderdas van zijde | midden | 10 Soldaat | € 22.000 | 1% kortere wachttijd, 5% meer XP | 2% trager energie | vlinderdas | ja | Vlinderdas van zijde; op klein formaat: kleine strik onder de kin. | zwart, bordeaux, marine |
| `medaillon` | Medaillon met foto | top | 12 Huurmoordenaar | € 100.000 | 5% minder hitte, 1 punt meer kans, 5% kortere wachttijd | 3% minder buit | ketting | ja | Ovaal medaillon aan een fijne ketting; op klein formaat: ovaal punt op de borst. | goud, zilver |
| `cuban` | Zware Cubaanse schakel | top | 13 Kapitein | € 140.000 | 6% meer buit, 3% meer inkomen | 9% meer hitte | ketting | ja | Zware platte Cubaanse schakelketting; op klein formaat: brede glanzende goudband. | goud, rose |
| `zijdedas` | Das van zware zijde | top | 14 Capo | € 180.000 | 6% meer inkomen, 4% meer XP | 14% moeilijker vluchten | das | ja | Brede das van zware zijde, dikke knoop; op klein formaat: brede reep met sterke glans. | zwart, bordeaux, marine |
| `iced` | Hanger vol diamanten | top | 17 Schaduwbaas | verdienen | 6% meer buit, 5% meer inkomen | 10% meer hitte | ketting | ja | Grote hanger vol diamanten aan een zware ketting; op klein formaat: witte glinstervlek op de borst. | zilver |

### Bovenlijf

| Id | Naam | Laag | Vanaf rang | Prijs | Voordelen | Nadeel | Snit | Klaar | Tekenbriefje (vorm, stof, kleur, herkenbaar klein) | Kleuren |
|---|---|---|---|---|---|---|---|---|---|---|
| `tee` | Effen T-shirt | straat | 0 Groentje | € 200 | 4% minder hitte, 1 punt meer kans | 2% minder buit | tee | ja | Recht T-shirt met ronde hals, korte mouwen; op klein formaat: effen romp met ronde halslijn. | wit, zwart, grijs, marine, olijf, bordeaux |
| `hemd` | Wit hemd | straat | 0 Groentje | € 200 | 1% sneller energie, 1% meer buit | 1% meer hitte | hemd | ja | Wit hemd zonder mouwen met diepe armsgaten; op klein formaat: blote schouders, lichte romp. | wit, zwart, grijs |
| `sweater` | Sweater met ronde hals | straat | 1 Straatschoffie | € 260 | 4% minder hitte, 1 punt meer kans | 2% minder buit | sweater | ja | Sweater met ronde hals en boorden aan pols en zoom; op klein formaat: losser dan het shirt, dikke boorden. | antraciet, marine, zwart, olijf, bordeaux |
| `longsleeve` | Shirt met lange mouwen | straat | 2 Loopjongen | € 340 | 1 punt meer kans, 2% makkelijker vluchten | 2% meer hitte | longsleeve | ja | Strak shirt met lange mouwen, dunne stof; op klein formaat: effen armen tot de pols. | zwart, olijf, antraciet |
| `hoodie` | Hoodie met trekkoord | straat | 2 Loopjongen | € 1.000 | 2% sneller energie, 1% meer buit | 3% meer hitte | hoodie | ja | Hoodie met kap op de rug, trekkoorden en buidelzak; op klein formaat: kap achter de nek, twee koordjes. | zwart, antraciet, grijs, olijf, bordeaux, marine |
| `zhoodie` | Zwarte hoodie zonder logo | straat | 3 Sjacheraar | € 1.300 | 1 punt meer kans, 4% minder hitte | 1% minder XP | hoodie | ja | Zwarte hoodie zonder opdruk, kap op of af; op klein formaat: donkere romp met kap, geen enkel teken. | zwart, antraciet |
| `polo` | Piqué polo | straat | 3 Sjacheraar | € 1.300 | 3% meer inkomen, 5% minder hitte | 1% minder buit | polo | ja | Piqué polo met kraag en twee knopen; op klein formaat: kraagje en korte knoopsluiting. | zwart, marine, flessengroen, bordeaux, kameel |
| `tracktop` | Trainingsjack met streep | straat | 4 Dief | € 1.700 | 6% makkelijker vluchten, 2% sneller energie | 2% minder buit | tracktop | ja | Trainingsjack met rits, opstaande kraag en streep over de mouw; op klein formaat: lichte streep langs arm. | zwart, marine, bordeaux, flessengroen, wit |
| `katoenhemd` | Overhemd van katoen | straat | 4 Dief | € 1.700 | 3% meer inkomen, 2% meer XP | 5% moeilijker vluchten | overhemd | ja | Gewoon katoenen overhemd met kraag en knoopsluiting; op klein formaat: kraag en rij knoopjes. | wit, lichtblauw, zwart, grijsblauw |
| `col` | Coltrui van merinowol | midden | 7 Ritselaar | € 10.000 | 5% minder hitte, 1 punt meer kans, 4% kortere wachttijd | 3% minder buit | col | ja | Strakke coltrui tot onder de kin, fijne wol; op klein formaat: hoge hals zonder kraag. | zwart, antraciet, grijs, marine, olijf |
| `zijde` | Zijden overhemd | midden | 8 Gangster | € 13.000 | 1% kortere wachttijd, 5% meer XP | 2% trager energie | overhemd | ja | Zijden overhemd, kraag open, valt los; op klein formaat: glans op de schouders. | zwart, bordeaux, petrol, marine, wit |
| `velours` | Velours trainingsjack | midden | 8 Gangster | € 13.000 | 3% meer buit, 5% meer inkomen | 6% meer hitte | tracktop | ja | Velours trainingsjack met rits, diepe kleur; op klein formaat: zachte glans en rits in het midden. | bordeaux, zwart, marine, flessengroen |
| `zwarthemd` | Strak zwart overhemd | midden | 9 Handhaver | € 17.000 | 1 punt meer kans, 5% minder hitte, 8% makkelijker vluchten | 3% minder XP | overhemd | ja | Zwart overhemd met verborgen knoopsluiting; op klein formaat: strakke donkere romp met kraag, geen knopen. | zwart, antraciet |
| `breipolo` | Gebreide polo | midden | 9 Handhaver | € 17.000 | 6% meer inkomen, 5% minder hitte | 2% minder buit | polo | ja | Gebreide polo met open kraag, ribbelboord; op klein formaat: kraag zonder knopen en zichtbaar breisel. | kameel, marine, zwart, bordeaux |
| `overhemd` | Maatoverhemd | top | 12 Huurmoordenaar | € 100.000 | 6% meer inkomen, 4% meer XP | 14% moeilijker vluchten | overhemd | ja | Wit maatoverhemd met stevige kraag en manchetknopen; op klein formaat: lichte romp, kraag en een metalen punt aan de pols. | wit, lichtblauw, zwart, room |
| `kasjmiertrui` | Fijne trui van kasjmier | top | 13 Kapitein | € 140.000 | 5% meer inkomen, 4% minder hitte, 3% meer XP | 4% minder buit | col | ja | Fijne trui van kasjmier met ronde hals, aansluitend; op klein formaat: zacht mat vlak. | kameel, antraciet, zwart |
| `designer` | Overhemd met barokprint | top | 14 Capo | € 180.000 | 6% meer buit, 3% meer inkomen | 9% meer hitte | overhemd | ja | Overhemd met goudkleurige barokprint op donker; op klein formaat: donkere romp met gouden krullen. | zwart/goud, marine/goud, wit/goud |

### Jas (jacks, colberts, gilets)

| Id | Naam | Laag | Vanaf rang | Prijs | Voordelen | Nadeel | Snit | Klaar | Tekenbriefje (vorm, stof, kleur, herkenbaar klein) | Kleuren |
|---|---|---|---|---|---|---|---|---|---|---|
| `windjack` | Windjack | straat | 0 Groentje | € 200 | 1% sneller energie, 1% meer buit | 1% meer hitte | jack | ja | Kort windjack met rits en capuchon in de kraag; op klein formaat: kort jack, glanzende nylonstof. | zwart, antraciet, marine, olijf |
| `spijkerjack` | Spijkerjack | straat | 1 Straatschoffie | € 260 | 4% minder hitte, 1 punt meer kans | 2% minder buit | jack | ja | Spijkerjack met borstzakken en knopen; op klein formaat: blauw met lichtere naden. | blauw, zwart |
| `bomber` | Bomberjack | straat | 4 Dief | € 1.700 | 6% makkelijker vluchten, 2% sneller energie | 2% minder buit | bomber | ja | Bomberjack met boorden aan hals, pols en zoom; op klein formaat: bol rompje, strakke boorden. | zwart, olijf, marine, antraciet |
| `donsjas` | Zwarte donsjas zonder logo | straat | 4 Dief | € 1.700 | 3% minder hitte, 1 punt meer kans | 1% minder buit | donsjas | ja | Gewatteerde donsjas met horizontale vakken; op klein formaat: dikke ribbels over de romp. | zwart, olijf, marine, antraciet |
| `bodywarmer` | Bodywarmer | straat | 4 Dief | € 1.700 | 4% kortere wachttijd, 2% meer buit | 4% moeilijker vluchten | bodywarmer | ja | Gewatteerd vest zonder mouwen; op klein formaat: dik vest, armen in het shirt eronder. | zwart, antraciet, marine, olijf |
| `leer` | Zwart leren jack | midden | 7 Ritselaar | € 10.000 | 2% sneller energie, 3% meer buit | 6% meer hitte | leer | ja | Zwart leren jack met rits en brede revers; op klein formaat: glanslijnen op schouders en revers. | zwart leer, bruin leer, cognac leer |
| `kadedons` | Glanzend donsjack | midden | 8 Gangster | € 13.000 | 2% sneller energie, 3% meer buit | 6% meer hitte | donsjas | ja | Kort glanzend donsjack met hoge kraag; op klein formaat: dikke vakken met sterke glans. | zwart, antraciet |
| `colbert` | Colbert met krijtstreep | midden | 8 Gangster | € 13.000 | 6% meer inkomen, 2% meer XP | 8% moeilijker vluchten | colbert | ja | Colbert met krijtstreep, twee knopen; op klein formaat: revers en fijne verticale strepen. | marine, antraciet, zwart |
| `parka` | Parka met bontrand | midden | 9 Handhaver | € 17.000 | 3% meer buit, 5% meer inkomen | 6% meer hitte | parka | ja | Lange parka met capuchon met bontrand; op klein formaat: lange jas met lichte rand om het hoofd. | zwart, marine, olijf |
| `suede` | Suède jack | midden | 9 Handhaver | € 17.000 | 6% meer inkomen, 5% minder hitte | 2% minder buit | jack | ja | Kort suède jack met kraag; op klein formaat: mat, warm bruin vlak zonder glans. | suède cognac, suède bruin, suède zwart |
| `gilet` | Wollen gilet | midden | 10 Soldaat | € 22.000 | 6% meer inkomen, 5% minder hitte | 2% minder buit | gilet | ja | Wollen gilet met knopen, over het overhemd; op klein formaat: donker vest op een lichte romp, mouwen van het hemd. | antraciet, marine, zwart, bruin |
| `tweed` | Tweed colbert | midden | 11 Luitenant | € 29.000 | 6% meer inkomen, 5% minder hitte | 2% minder buit | colbert | ja | Tweed colbert met elleboogstukken; op klein formaat: gemêleerd vlak met donkere stukken op de ellebogen. | tweed bruin, visgraat grijs |
| `pakjas` | Donker pak, colbert | top | 12 Huurmoordenaar | € 100.000 | 6% meer inkomen, 4% meer XP | 14% moeilijker vluchten | colbert | ja | Donker colbert van het pak, rechte schouders, twee knopen; op klein formaat: strakke donkere V met wit hemd erin. | antraciet, marine, zwart |
| `clubjas` | Fluwelen colbert | top | 12 Huurmoordenaar | € 100.000 | 5% kortere wachttijd, 4% meer XP | 2% trager energie | colbert | ja | Fluwelen colbert met smalle revers; op klein formaat: diepe kleur met zachte glans. | zwart, bordeaux, flessengroen, marine |
| `zijdegilet` | Zijden gilet met dessin | top | 14 Capo | € 180.000 | 5% kortere wachttijd, 4% meer XP | 2% trager energie | gilet | ja | Zijden gilet met dessin, knopen tot de borst; op klein formaat: vest met patroon en glans. | bordeaux, zwart |
| `krijtjas` | Krijtstreep pak, colbert | top | 15 Rechterhand | € 230.000 | 6% meer inkomen, 4% meer XP | 14% moeilijker vluchten | colbert | ja | Colbert van het krijtstreeppak, brede revers; op klein formaat: zoals het pak, met fijne lichte strepen. | antraciet krijtstreep, marine krijtstreep |
| `smoking` | Smoking met satijnen revers | top | 16 Onderbaas | € 300.000 | 6% meer inkomen, 4% meer XP | 14% moeilijker vluchten | colbert | ja | Smoking met satijnen revers; op klein formaat: zwart met glanzende revers. | zwart, marine |
| `kroko` | Krokodillenleren jack | top | 17 Schaduwbaas | verdienen | 6% meer buit, 5% meer inkomen | 10% meer hitte | leer | ja | Kort jack van krokodillenleer; op klein formaat: glanzend leer met schubbenpatroon. | zwart leer, cognac leer |

### Overjas (lange jassen, nieuw)

| Id | Naam | Laag | Vanaf rang | Prijs | Voordelen | Nadeel | Snit | Klaar | Tekenbriefje (vorm, stof, kleur, herkenbaar klein) | Kleuren |
|---|---|---|---|---|---|---|---|---|---|---|
| `caban` | Korte wollen overjas | straat | 2 Loopjongen | € 340 | 4% minder hitte, 1 punt meer kans | 2% minder buit | overjas | ja | Korte wollen overjas met dubbele rij knopen, tot halverwege de dij; op klein formaat: dubbele knopenrij. | zwart, marine, antraciet |
| `trench` | Trenchcoat | midden | 9 Handhaver | € 17.000 | 4% meer inkomen, 3% meer XP | 8% moeilijker vluchten | trench | ja | Trenchcoat met ceintuur en schouderstukken, tot de knie; op klein formaat: lange jas met band om het middel. | zwart, antraciet, kameel, marine |
| `langleer` | Lange leren jas | midden | 10 Soldaat | € 22.000 | 2% sneller energie, 3% meer buit | 6% meer hitte | leer-lang | ja | Lange leren jas tot de knie; op klein formaat: lange glanzende jas, flapt bij het lopen. | zwart leer, bruin leer |
| `regenjas` | Lange zwarte regenjas | top | 12 Huurmoordenaar | € 100.000 | 1 punt meer kans, 5% minder hitte, 2% sneller energie | 3% minder XP | trench | ja | Lange zwarte regenjas, kraag omhoog; op klein formaat: lang donker silhouet met hoge kraag. | zwart, antraciet |
| `overjas` | Wollen overjas | top | 13 Kapitein | € 140.000 | 5% meer inkomen, 4% minder hitte, 3% meer XP | 4% minder buit | overjas | ja | Wollen overjas tot de knie, rechte schouders, enkele rij knopen; op klein formaat: lange donkere jas over het pak. | antraciet, zwart, kameel, marine |
| `bontkraag` | Overjas met bontkraag | top | 15 Rechterhand | € 230.000 | 6% meer buit, 3% meer inkomen | 9% meer hitte | overjas | ja | Overjas met brede bontkraag; op klein formaat: lange jas met dikke lichte kraag. | zwart, kameel |
| `kasjmier` | Kasjmier overjas van Maison Lupo | top | 18 Consigliere | verdienen | 6% meer inkomen, 4% meer XP, 4% kortere wachttijd | 18% moeilijker vluchten | trench | ja | Kasjmier overjas van Maison Lupo, soepel vallend; op klein formaat: lange jas met zachte plooien. | kameel, antraciet, marine |

### Handen

| Id | Naam | Laag | Vanaf rang | Prijs | Voordelen | Nadeel | Snit | Klaar | Tekenbriefje (vorm, stof, kleur, herkenbaar klein) | Kleuren |
|---|---|---|---|---|---|---|---|---|---|---|
| `breihand` | Gebreide handschoenen | straat | 0 Groentje | € 200 | 4% minder hitte, 1 punt meer kans | 2% minder buit | handschoen | ja | Gebreide handschoenen; op klein formaat: dikke donkere handen. | antraciet, zwart, marine |
| `bokswraps` | Bokswraps | straat | 1 Straatschoffie | € 260 | 2% sneller energie | 2% meer hitte | wraps | ja | Bandages om hand en pols; op klein formaat: lichte banden rond de knokkels. | zwart, wit, bordeaux |
| `wegwerp` | Wegwerphandschoenen | straat | 1 Straatschoffie | € 260 | 1 punt meer kans, 5% minder hitte | 2% minder XP | handschoen | ja | Dunne wegwerphandschoenen; op klein formaat: handen in een andere tint, zonder naden. | zwart, wit |
| `werkhand` | Zwarte werkhandschoenen | straat | 2 Loopjongen | € 340 | 5% kortere wachttijd | 2% moeilijker vluchten | handschoen | ja | Stevige werkhandschoenen met versterkte palm; op klein formaat: grove donkere handen. | zwart, antraciet |
| `lederhand` | Dunne leren handschoenen | straat | 5 Inbreker | € 2.200 | 1 punt meer kans, 4% minder hitte | 1% minder XP | handschoen | ja | Dunne leren handschoenen, strak om de vingers; op klein formaat: donkere handen met glans op de knokkels. | zwart leer, bruin leer |
| `knokkelhand` | Knokkelhandschoenen | midden | 9 Handhaver | € 17.000 | 2% sneller energie, 3% meer buit | 6% meer hitte | handschoen | ja | Handschoenen met harde knokkelstukken; op klein formaat: verdikking op de knokkels. | zwart, antraciet |
| `rijhand` | Autohandschoenen van hertenleer | top | 13 Kapitein | € 140.000 | 6% meer inkomen, 4% meer XP | 14% moeilijker vluchten | handschoen | ja | Autohandschoenen van hertenleer met gaatjes; op klein formaat: warme leerkleur, open rug. | cognac leer, bruin leer, zwart leer |
| `goudhand` | Handschoenen met gouden knokkels | top | 15 Rechterhand | € 230.000 | 6% meer buit, 3% meer inkomen | 9% meer hitte | handschoen | ja | Leren handschoenen met gouden knokkels; op klein formaat: goudpunten op de vuist. | zwart leer, bruin leer |
| `meesterhand` | Handschoenen van de meesterdief | top | 16 Onderbaas | verdienen | 1 punt meer kans, 10% makkelijker vluchten, 2% sneller energie | 3% minder XP | handschoen | ja | Dunne zwarte leren handschoenen zonder naad; op klein formaat: zwarte handen met fijne glanslijn. | zwart leer |

### Pols (horloges, armbanden)

| Id | Naam | Laag | Vanaf rang | Prijs | Voordelen | Nadeel | Snit | Klaar | Tekenbriefje (vorm, stof, kleur, herkenbaar klein) | Kleuren |
|---|---|---|---|---|---|---|---|---|---|---|
| `digitaal` | Digitaal horloge | straat | 0 Groentje | € 200 | 5% makkelijker vluchten, 1% sneller energie | 1% minder buit | horloge | ja | Kunststof digitaal horloge; op klein formaat: donker blokje om de pols. | zwart, antraciet |
| `kralen` | Kralenarmband | straat | 0 Groentje | € 200 | 1% sneller energie, 1% meer buit | 1% meer hitte | band | ja | Kralenarmband van hout of steen; op klein formaat: stippellijn om de pols. | zwart, tijgeroog, houtkleur |
| `armband` | Leren armband | straat | 1 Straatschoffie | € 260 | 1% sneller energie, 1% meer buit | 1% meer hitte | band | ja | Leren armband met drukknoop; op klein formaat: brede donkere band. | zwart leer, bruin leer, cognac leer |
| `duik` | Stalen duikhorloge | straat | 4 Dief | € 1.700 | 3% minder hitte, 1 punt meer kans | 1% minder buit | horloge | ja | Stalen duikhorloge met draaibare rand; op klein formaat: grijs rondje met lichte rand. | staal, zwart staal, staal/marine |
| `smart` | Slim horloge | straat | 5 Inbreker | € 2.200 | 4% kortere wachttijd, 2% meer XP | 1% trager energie | horloge | ja | Slim horloge met zwart scherm; op klein formaat: zwart rechthoekje. | zwart, antraciet |
| `schakelarm` | Gouden schakelarmband | straat | 6 Boef | € 2.900 | 2% meer buit, 4% meer inkomen | 4% meer hitte | band | ja | Gouden schakelarmband; op klein formaat: goudlijn om de pols. | goud, rose |
| `veldhorloge` | Veldhorloge | midden | 8 Gangster | € 13.000 | 1 punt meer kans, 10% makkelijker vluchten | 5% meer hitte | horloge | ja | Veldhorloge met stoffen band; op klein formaat: rond met groene of zwarte band. | zwart, olijf |
| `zilverarm` | Zilveren armband | midden | 8 Gangster | € 13.000 | 5% minder hitte, 1 punt meer kans, 4% kortere wachttijd | 3% minder buit | band | ja | Zilveren armband, glad; op klein formaat: lichte ring om de pols. | zilver, staal |
| `chrono` | Stalen chronograaf | midden | 9 Handhaver | € 17.000 | 6% meer inkomen, 2% meer XP | 8% moeilijker vluchten | horloge | ja | Stalen chronograaf met drie kleine wijzerplaten; op klein formaat: groot stalen rondje. | staal, staal/marine |
| `steenhorloge` | Horloge met steentjes | midden | 10 Soldaat | € 22.000 | 3% meer buit, 5% meer inkomen | 6% meer hitte | horloge | ja | Horloge met steentjes in de rand; op klein formaat: rondje met glinsterrand. | goud, zilver |
| `bangle` | Zware gouden armband | top | 13 Kapitein | € 140.000 | 6% meer buit, 3% meer inkomen | 9% meer hitte | band | ja | Zware gouden armband zonder sluiting; op klein formaat: dikke goudring. | goud, rose |
| `regent` | Dun gouden horloge | top | 14 Capo | € 180.000 | 6% meer inkomen, 4% meer XP | 14% moeilijker vluchten | horloge | ja | Dun gouden horloge met leren band; op klein formaat: klein goudpunt onder de manchet. | goud, rose |
| `goudsteen` | Gouden horloge vol stenen | top | 16 Onderbaas | € 300.000 | 6% meer buit, 3% meer inkomen | 9% meer hitte | horloge | ja | Gouden horloge vol stenen; op klein formaat: goud met witte glinstering. | goud |
| `icedw` | Horloge vol diamanten | top | 18 Consigliere | verdienen | 6% meer buit, 5% meer inkomen | 10% meer hitte | horloge | ja | Horloge helemaal bezet met diamanten; op klein formaat: witte flits aan de pols. | goud |
| `openwerk` | Horloge met open uurwerk | top | 19 Peetvader | verdienen | 6% meer inkomen, 4% meer XP, 4% kortere wachttijd | 18% moeilijker vluchten | horloge | ja | Platina horloge met open uurwerk; op klein formaat: licht rondje met donker binnenwerk. | platina |

### Ring

| Id | Naam | Laag | Vanaf rang | Prijs | Voordelen | Nadeel | Snit | Klaar | Tekenbriefje (vorm, stof, kleur, herkenbaar klein) | Kleuren |
|---|---|---|---|---|---|---|---|---|---|---|
| `trouw` | Gladde trouwring | straat | 0 Groentje | € 200 | 4% minder hitte, 1 punt meer kans | 2% minder buit | ring | ja | Gladde ring; op klein formaat: dun metaalpunt aan de vinger. | goud, zilver |
| `duim` | Stalen duimring | straat | 3 Sjacheraar | € 1.300 | 3% sneller energie | 4% meer hitte | ring | ja | Stalen ring om de duim; op klein formaat: grijs punt aan de duim. | staal, zwart staal |
| `zegel` | Zilveren zegelring | straat | 5 Inbreker | € 2.200 | 3% meer inkomen, 5% minder hitte | 1% minder buit | ring | ja | Zilveren zegelring met plat blad; op klein formaat: vierkant puntje aan de pink. | zilver, goud |
| `matring` | Matzwarte ring | midden | 8 Gangster | € 13.000 | 1 punt meer kans, 5% minder hitte, 8% makkelijker vluchten | 3% minder XP | ring | ja | Matzwarte ring; op klein formaat: donkere band zonder glans. | mat zwart, mat antraciet |
| `pink` | Pinkring met zwarte steen | midden | 8 Gangster | € 13.000 | 3% meer buit, 5% meer inkomen | 6% meer hitte | ring | ja | Pinkring met zwarte steen; op klein formaat: metaal met zwart middenpunt. | goud met onyx, zilver met onyx |
| `gzegel` | Gouden zegelring | midden | 9 Handhaver | € 17.000 | 6% meer inkomen, 5% minder hitte | 2% minder buit | ring | ja | Gouden zegelring; op klein formaat: goudpunt aan de pink. | goud |
| `onyx` | Onyx clubring | midden | 10 Soldaat | € 22.000 | 1% kortere wachttijd, 5% meer XP | 2% trager energie | ring | ja | Clubring met onyx; op klein formaat: grote ring met zwarte steen. | goud met onyx, zilver met onyx |
| `drieringen` | Ringen aan drie vingers | top | 13 Kapitein | € 140.000 | 6% meer buit, 3% meer inkomen | 9% meer hitte | ring | ja | Ringen aan drie vingers; op klein formaat: drie metaalpunten op een rij. | goud, zilver |
| `famring` | Familiering | top | 14 Capo | € 180.000 | 6% meer inkomen, 4% meer XP | 14% moeilijker vluchten | ring | ja | Zware familiering met wapen zonder religieus teken; op klein formaat: groot goudblok aan de vinger. | goud, zilver |
| `zwartdiamant` | Ring met zwarte diamant | top | 18 Consigliere | verdienen | 6% meer buit, 5% meer inkomen | 10% meer hitte | ring | ja | Ring met zwarte diamant; op klein formaat: zwarte steen met glanspunt. | zilver |
| `peetvader` | Zegelring van de Peetvader | top | 19 Peetvader | verdienen | 6% meer buit, 5% meer inkomen | 10% meer hitte | ring | ja | Zware gouden zegelring met onyx; op klein formaat: groot goud met zwart vlak. | goud met onyx |

### Riem (nieuw)

| Id | Naam | Laag | Vanaf rang | Prijs | Voordelen | Nadeel | Snit | Klaar | Tekenbriefje (vorm, stof, kleur, herkenbaar klein) | Kleuren |
|---|---|---|---|---|---|---|---|---|---|---|
| `riem` | Zwarte leren riem | straat | 0 Groentje | € 200 | 4% minder hitte, 1 punt meer kans | 2% minder buit | riem | ja | Zwarte leren riem met eenvoudige gesp; op klein formaat: donkere band op de heup, klein metaalpunt. | zwart leer, bruin leer |
| `canvasriem` | Canvas riem met klem | straat | 2 Loopjongen | € 340 | 1 punt meer kans, 2% makkelijker vluchten | 2% meer hitte | riem | ja | Canvas riem met kliksluiting; op klein formaat: band met platte klem. | zwart, olijf |
| `gespriem` | Riem met grote zilveren gesp | straat | 4 Dief | € 1.700 | 2% sneller energie, 1% meer buit | 3% meer hitte | riem | ja | Leren riem met grote zilveren gesp; op klein formaat: groot zilver vlak midden op de heup. | zwart leer, bruin leer |
| `goudgesp` | Riem met gouden gesp | midden | 8 Gangster | € 13.000 | 3% meer buit, 5% meer inkomen | 6% meer hitte | riem | ja | Leren riem met gouden gesp; op klein formaat: goudvlak op de heup. | zwart leer, bruin leer |
| `kalfsriem` | Smalle riem van kalfsleer | midden | 9 Handhaver | € 17.000 | 6% meer inkomen, 2% meer XP | 8% moeilijker vluchten | riem | ja | Smalle riem van kalfsleer, kleine gesp; op klein formaat: dunne lijn onder het colbert. | zwart leer, cognac leer |
| `slangriem` | Riem van slangenleer | top | 14 Capo | € 180.000 | 6% meer buit, 3% meer inkomen | 9% meer hitte | riem | ja | Riem van slangenleer; op klein formaat: band met schubbenglans. | bruin, zwart |

### Tas

| Id | Naam | Laag | Vanaf rang | Prijs | Voordelen | Nadeel | Snit | Klaar | Tekenbriefje (vorm, stof, kleur, herkenbaar klein) | Kleuren |
|---|---|---|---|---|---|---|---|---|---|---|
| `heuptas` | Schoudertasje | straat | 0 Groentje | € 200 | 1% sneller energie, 1% meer buit | 1% meer hitte | heuptas | ja | Schoudertasje schuin over de borst; op klein formaat: klein blokje op de borst met band. | zwart, antraciet, olijf |
| `rugzak` | Zwarte rugzak zonder opdruk | straat | 0 Groentje | € 200 | 4% minder hitte, 1 punt meer kans | 2% minder buit | rugzak | ja | Zwarte rugzak zonder opdruk; op klein formaat: band over de schouders, blok op de rug. | zwart, antraciet, marine, olijf |
| `sporttas` | Sporttas | straat | 1 Straatschoffie | € 260 | 5% makkelijker vluchten, 1% sneller energie | 1% minder buit | sporttas | ja | Sporttas aan de hand; op klein formaat: langwerpige tas naast het been. | zwart, zwart/wit, marine |
| `leerheup` | Leren heuptas | straat | 5 Inbreker | € 2.200 | 2% meer buit, 4% meer inkomen | 4% meer hitte | heuptas | ja | Leren heuptas schuin over de borst; op klein formaat: glanzend blokje op de borst. | zwart leer, bruin leer |
| `slingtas` | Slingtas met één band | midden | 7 Ritselaar | € 10.000 | 1 punt meer kans, 5% minder hitte, 8% makkelijker vluchten | 3% minder XP | heuptas | ja | Slingtas met één band over de schouder; op klein formaat: smalle tas schuin op de rug. | zwart, antraciet |
| `aktetas` | Leren aktetas | midden | 9 Handhaver | € 17.000 | 6% meer inkomen, 2% meer XP | 8% moeilijker vluchten | aktetas | ja | Leren aktetas met handvat; op klein formaat: rechthoek naast het been. | zwart leer, cognac leer |
| `codetas` | Aktetas met cijferslot | top | 15 Rechterhand | € 230.000 | 6% meer inkomen, 4% meer XP | 14% moeilijker vluchten | aktetas | ja | Aktetas met cijferslot en metalen hoeken; op klein formaat: stijve rechthoek met lichte hoeken. | zwart leer |
| `weekendtas` | Weekendtas vol briefjes | top | 19 Peetvader | verdienen | 6% meer buit, 5% meer inkomen | 10% meer hitte | sporttas | ja | Leren weekendtas, rits half open met briefjes; op klein formaat: tas aan de hand met groen in de opening. | zwart leer met briefjes |

### Broek

| Id | Naam | Laag | Vanaf rang | Prijs | Voordelen | Nadeel | Snit | Klaar | Tekenbriefje (vorm, stof, kleur, herkenbaar klein) | Kleuren |
|---|---|---|---|---|---|---|---|---|---|---|
| `spijker` | Spijkerbroek | straat | 0 Groentje | € 200 | 4% minder hitte, 1 punt meer kans | 2% minder buit | jeans | ja | Spijkerbroek met rechte pijp; op klein formaat: blauw of zwart met lichte naad langs het been. | blauw, zwart, marine, grijs |
| `jogging` | Joggingbroek | straat | 0 Groentje | € 200 | 5% makkelijker vluchten, 1% sneller energie | 1% minder buit | jogging | ja | Joggingbroek met boord bij de enkel; op klein formaat: losse pijp die bij de enkel samenkomt. | grijs, zwart, marine, antraciet |
| `werkbroek` | Werkbroek | straat | 1 Straatschoffie | € 260 | 4% kortere wachttijd, 1% meer buit | 3% moeilijker vluchten | cargo | ja | Stevige werkbroek met zakken op de dij; op klein formaat: rechte pijp met zakvlak. | zwart, antraciet, marine |
| `trackbroek` | Trainingsbroek met streep | straat | 3 Sjacheraar | € 1.300 | 6% makkelijker vluchten, 2% sneller energie | 2% minder buit | jogging | ja | Trainingsbroek met streep langs de pijp; op klein formaat: lichte streep van heup tot enkel. | zwart, marine, bordeaux, flessengroen |
| `chino` | Chino | straat | 3 Sjacheraar | € 1.300 | 3% meer inkomen, 5% minder hitte | 1% minder buit | pantalon | ja | Chino met rechte pijp en vouw; op klein formaat: effen broek, lichtere stof. | zwart, marine, kameel, olijf |
| `cargo` | Cargobroek | straat | 4 Dief | € 1.700 | 1 punt meer kans, 6% makkelijker vluchten | 4% meer hitte | cargo | ja | Cargobroek met grote zakken op de dij; op klein formaat: blokken halverwege het been. | zwart, olijf, kaki, antraciet |
| `velbroek` | Velours trainingsbroek | straat | 4 Dief | € 1.700 | 2% meer buit, 4% meer inkomen | 4% meer hitte | jogging | ja | Velours trainingsbroek; op klein formaat: zachte glans, boord bij de enkel. | bordeaux, zwart, marine, flessengroen |
| `donkerjeans` | Donkere jeans | midden | 7 Ritselaar | € 10.000 | 5% minder hitte, 1 punt meer kans, 4% kortere wachttijd | 3% minder buit | jeans | ja | Donkere jeans met rechte pijp, geen slijtplekken; op klein formaat: egaal donker, één naad. | zwart, marine, antraciet |
| `pantalon` | Wollen pantalon | midden | 8 Gangster | € 13.000 | 6% meer inkomen, 2% meer XP | 8% moeilijker vluchten | pantalon | ja | Wollen pantalon met vouw; op klein formaat: rechte pijp met lichte vouwlijn. | marine, antraciet, zwart, grijs |
| `leerbroek` | Leren broek | midden | 9 Handhaver | € 17.000 | 1% kortere wachttijd, 5% meer XP | 2% trager energie | skinny | ja | Leren broek, recht; op klein formaat: glanslijnen langs de dij. | zwart leer, bruin leer |
| `pakbroek` | Donker pak, broek | top | 12 Huurmoordenaar | € 100.000 | 6% meer inkomen, 4% meer XP | 14% moeilijker vluchten | pantalon | ja | Broek van het donkere pak, scherpe vouw; op klein formaat: zelfde kleur als het colbert, vouwlijn. | antraciet, marine, zwart |
| `witlinnen` | Witte linnen broek | top | 13 Kapitein | € 140.000 | 6% meer buit, 3% meer inkomen | 9% meer hitte | pantalon | ja | Witte linnen broek, los; op klein formaat: lichte pijpen met zachte kreukels. | wit, room |
| `krijtbroek` | Krijtstreep pak, broek | top | 15 Rechterhand | € 230.000 | 6% meer inkomen, 4% meer XP | 14% moeilijker vluchten | pantalon | ja | Broek van het krijtstreeppak; op klein formaat: fijne lichte strepen. | antraciet krijtstreep, marine krijtstreep |
| `smokingbroek` | Smokingbroek met bies | top | 16 Onderbaas | € 300.000 | 5% kortere wachttijd, 4% meer XP | 2% trager energie | pantalon | ja | Smokingbroek met satijnen bies; op klein formaat: glanslijn langs het been. | zwart, marine |

### Schoenen

| Id | Naam | Laag | Vanaf rang | Prijs | Voordelen | Nadeel | Snit | Klaar | Tekenbriefje (vorm, stof, kleur, herkenbaar klein) | Kleuren |
|---|---|---|---|---|---|---|---|---|---|---|
| `canvas` | Canvas sneakers | straat | 0 Groentje | € 200 | 4% minder hitte, 1 punt meer kans | 2% minder buit | sneaker | ja | Lage canvas sneakers met witte zool; op klein formaat: lichte zoolrand. | zwart, wit, marine, room |
| `gympen` | Zachte zwarte gympen | straat | 1 Straatschoffie | € 260 | 1 punt meer kans, 5% minder hitte | 2% minder XP | sneaker | ja | Zachte zwarte gympen, dunne zool; op klein formaat: platte donkere voet. | zwart, antraciet |
| `sneakers` | Lage leren sneakers | straat | 1 Straatschoffie | € 260 | 5% makkelijker vluchten, 1% sneller energie | 1% minder buit | sneaker | ja | Lage leren sneakers, effen, geen logo; op klein formaat: strakke schoen met dikke zool. | zwart, wit, antraciet |
| `werkschoen` | Werkschoenen met stalen neus | straat | 2 Loopjongen | € 340 | 4% kortere wachttijd, 1% meer buit | 3% moeilijker vluchten | kist | ja | Werkschoen met stalen neus; op klein formaat: brede neus en grove zool. | zwart, bruin |
| `grof` | Grove sneakers | straat | 3 Sjacheraar | € 1.300 | 2% sneller energie, 1% meer buit | 3% meer hitte | sneaker-grof | ja | Grove sneakers met dikke zool; op klein formaat: hoge zool en volle vorm. | zwart, wit/grijs, antraciet |
| `kisten` | Legerkisten | straat | 3 Sjacheraar | € 1.300 | 1 punt meer kans, 6% makkelijker vluchten | 4% meer hitte | kist | ja | Legerkisten tot over de enkel, veters; op klein formaat: hoge schacht en grove zool. | zwart, bruin |
| `instappers` | Suède instappers | straat | 5 Inbreker | € 2.200 | 3% meer inkomen, 2% meer XP | 5% moeilijker vluchten | net | ja | Suède instappers; op klein formaat: lage schoen zonder veters, mat. | bruin, marine, zwart |
| `laarzen` | Zwarte leren laarzen | midden | 7 Ritselaar | € 10.000 | 2% sneller energie, 3% meer buit | 6% meer hitte | kist | ja | Zwarte leren laarzen tot boven de enkel; op klein formaat: donkere schacht onder de broek, glans op de neus. | zwart, bruin |
| `kwiek` | Hardloopschoenen | midden | 8 Gangster | € 13.000 | 10% makkelijker vluchten, 3% sneller energie | 4% minder buit | sneaker | ja | Hardloopschoenen met dempende zool; op klein formaat: lichte zool, slanke vorm. | zwart, wit, antraciet |
| `chelsea` | Chelsea boots | midden | 8 Gangster | € 13.000 | 1% kortere wachttijd, 5% meer XP | 2% trager energie | kist | ja | Chelsea boots met elastiek opzij; op klein formaat: gladde laars met lichte strook. | zwart, bruin, cognac |
| `zstealth` | Stille zwarte sneakers | midden | 9 Handhaver | € 17.000 | 1 punt meer kans, 5% minder hitte, 8% makkelijker vluchten | 3% minder XP | sneaker | ja | Zwarte sneakers met zachte zool; op klein formaat: helemaal zwart, geen lichte zool. | zwart, antraciet |
| `brogue` | Brogues | midden | 10 Soldaat | € 22.000 | 6% meer inkomen, 5% minder hitte | 2% minder buit | net | ja | Brogues met gaatjespatroon; op klein formaat: warme leerkleur met stippellijn. | cognac, bruin, zwart |
| `veterschoen` | Zwarte leren veterschoenen | top | 12 Huurmoordenaar | € 100.000 | 6% meer inkomen, 4% meer XP | 14% moeilijker vluchten | net | ja | Zwarte leren veterschoen, glad; op klein formaat: smalle glanzende neus. | zwart, bruin, cognac |
| `asfalt` | Hoge sneakers met goud | top | 13 Kapitein | € 140.000 | 6% meer buit, 3% meer inkomen | 9% meer hitte | sneaker | ja | Hoge sneakers met gouden details; op klein formaat: hoge schoen met goudpunt. | wit, zwart |
| `lakschoen` | Zwarte lakschoenen | top | 14 Capo | € 180.000 | 5% kortere wachttijd, 4% meer XP | 2% trager energie | net | ja | Zwarte lakschoen; op klein formaat: sterke glans op de neus. | zwart lak |
| `slang` | Laarzen van slangenleer | top | 15 Rechterhand | € 230.000 | 6% meer buit, 3% meer inkomen | 9% meer hitte | kist | ja | Laarzen van slangenleer; op klein formaat: schubbenglans op de schacht. | bruin, zwart |
| `lupoloafer` | Loafers van Maison Lupo | top | 18 Consigliere | verdienen | 6% meer inkomen, 4% meer XP, 4% kortere wachttijd | 18% moeilijker vluchten | net | ja | Loafers van Maison Lupo met dun metalen bit; op klein formaat: lage schoen met lichte streep op de wreef. | cognac, zwart |

## Legendarisch: zo verdien je ze

- `lupohoed` Gleufhoed van Maison Lupo: Haal de hoogste reputatie bij Madame Lin.
- `diagrill` Diamanten grill: Haal 30 van de 40 prestaties.
- `iced` Hanger vol diamanten: Haal met je familie 8 keer de wijkenstrijd binnen.
- `kroko` Krokodillenleren jack: Haal 10 keer de topklus van de week.
- `kasjmier` Kasjmier overjas van Maison Lupo: Speel een reeks van 90 dagen.
- `meesterhand` Handschoenen van de meesterdief: Haal 5 sterren op alle kraakklussen.
- `icedw` Horloge vol diamanten: Haal Peetvader stap 5.
- `openwerk` Horloge met open uurwerk: Seizoensbeloning, elk seizoen opnieuw te halen.
- `zwartdiamant` Ring met zwarte diamant: Maak je autoverzameling compleet.
- `peetvader` Zegelring van de Peetvader: Seizoensbeloning, elk seizoen opnieuw te halen.
- `weekendtas` Weekendtas vol briefjes: Seizoensbeloning, elk seizoen opnieuw te halen.
- `lupoloafer` Loafers van Maison Lupo: Haal de hoogste reputatie bij alle drie de opdrachtgevers.

## Wat uit de oude catalogus vervalt (68 stukken) en waarom

- **Hoort niet bij één man** (de eigenaar wil geen jurken, rokken, mantelpakken of hakken): `zomerjurk`, `kokerjurk`, `plooirok`, `kokerrok`,
  `strikblouse`, `satijn`, `croptop`, `legging`, `wijd`, `stretch`, `blazer` (getailleerd), `lakpumps`, `enkellaars`, `kniehoog`, `katoog`,
  `creolen`, `parels`, `parelketting`, `cocktail`, `damesgoud`, `tennis`, `kanthand`.
- **Werkpak en signaalkleuren** (geen oranje werkpak; donkere werkkleding bleef: `werkbroek`, `werkschoen`, `bodywarmer`, `werkhand`):
  `werkshirt`, `werkjas`, `winterwerk`, `hesje`, `regenpak`, `bezorgjas`, `bezorgbox`, `lanyard`, `bouwhelm`, `gwhelm`, `veiligheid`, `kepie`,
  `gwkisten`, `regenlaars`.
- **Verkleedkleren en leger** (een gangster, geen soldaat; tactisch bleef met `cargo`, `kisten`, `canvasriem`, `veldhorloge`, `longsleeve`):
  `tacpet`, `tacbril`, `tacshirt`, `tacvest`, `tachand`, `tacwatch`, `tacbroek`, `tackist`, `dievenoverall` (de route gaat naar `meesterhand`).
- **Sport, motor en grappen** die het beeld van een normale man breken: `zwaluwband`, `helm`, `voetbal`, `kampioen`, `kort`, `slippers`,
  `zwaluw`, `kadehoog`, `kersttrui`, `oordop`, `silicoon`, `fietshand`, `motorhand`, `motorbroek`, `motorlaars`, `wanten`.
- **Past niet bij het donkere thema of dubbel**: `baret`, `bontmuts`, `bont`, `bootschoen`, `ruiter`, `hoofdbandana` (de bandana is al een
  hoofdbedekking in de maker), `lupobroek` (vervangen door de pakbroeken).
- Een speler die zo'n stuk had, ziet het niet meer in zijn kast; het telt niet en tekent niet (alleen de zes testers kunnen het hebben).
