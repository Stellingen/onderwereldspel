# 06-karakter / 04: de kledinglijn

Specialist kledingcatalogus. Gelezen: `BRIEF.md`, `00-koers.md`, inventaris 05, ontwerp 06 (vooral 3.6, 6.1-6.5, 7, 8),
`proef-persoon/catalogus.md`, `catalogus.json` en de shots `01-overzicht.png` en `02-groot.png`. Over effecten, prijzen en
setbonussen zeg ik niets: dat doet een andere specialist. Ik lever stijl, plek, zeldzaamheid, rang, snit en varianten.

## 1. Wat de beste praktijk is

- **Silhouet eerst, kleur daarna.** Een figuur moet in grijstinten, van ver en in beweging te lezen zijn; kleur versterkt
  de vorm maar vervangt hem niet. Grote kleurvlakken helpen, maar figuren met gelijke vorm en kleur lopen in groepen in
  elkaar over ([Character readability in TF2 en Overwatch](https://medium.com/@xavierck/character-readability-in-team-fortress-2-and-overwatch-68c41d454465),
  [Shape language in game character design](https://rocketbrush.com/blog/shape-language-in-game-character-design-how-to-make-characters-readable-and-consistent)).
  Voor ons: een nieuw stuk telt pas als *ander silhouet* als het op 96 px (minigame-sprite) anders oogt.
- **Silhouetten zijn een vaste woordenschat**: koker, A-lijn, recht, zandloper, Y (breed boven), ei, wijd, trompet
  ([Dress silhouettes](https://sewguide.com/dress-silhouettes/)). Met lengte (heup, dij, knie, enkel) en pasvorm (strak,
  recht, ruim) maak je uit één tekening drie echte vormen. Dat is goedkoper dan nieuwe snitten en echter dan een kleur.
- **Kleding los van geslacht, lichaam apart.** De Sims 4 (2016), Saints Row (2022) en OlliOlli World laten alles door
  iedereen dragen; het lichaam bepaalt de pasvorm, niet wat je mag aantrekken
  ([EA: Adding more choices](https://www.ea.com/en-gb/news/the-sims-4-adding-more-choices),
  [Saints Row customization](https://blog.playstation.com/2022/04/20/saints-row-customization-uncovered/),
  [OlliOlli World character creator](https://gamedeveloper.com/design/express-yourself-designing-an-inclusive-character-creator-for-i-olliolli-world-i-)).
  OlliOlli World geeft gewone kleding meteen vrij en houdt alleen het opvallende achter uitdagingen.
- **Lagen**: een jas moet over elk bovenstuk passen en dat bovenstuk deels verbergen (OlliOlli liep vast op een mouwloze
  donsjas over een vast T-shirt; Roblox stapelt tot 6 lagen die zich aan elk lichaam aanpassen,
  [Layered clothing](https://about.roblox.com/newsroom/2022/04/layers-genius-behind-layered-clothing)). Ontwerp 06 §3.5
  regelt dit al goed; jurk, regenpak en tas moeten erbij.
- **Zeldzaam moet je zien.** Wat moeilijk te krijgen is, moet er rijker uitzien: meer detail, metaal, een eigen vorm. Een
  dure herkleuring voelt als oplichterij ([PC Gamer: premium cosmetics look premium](https://www.pcgamer.com/premium-cosmetics-diablo-4),
  [Naavik: Selling cosmetics](https://naavik.co/f2p-mobile/selling-cosmetics-part-2/)). Naavik waarschuwt ook dat
  verdwijnende tijdgebonden stukken frustreren.
- **Verzonnen merken**: verwarring wordt beoordeeld op het totaalbeeld (beeld, klank, betekenis) en één opvallend element kan
  genoeg zijn ([BOIP beslissing 2014300](https://www.boip.int/system/files/publication/tmod/2014300%20STOUT.pdf)). Een kleur
  op een vaste plek kan zelf een merk zijn: de rode zool van Louboutin won in Den Haag van Van Haren
  ([Rechtspraak](https://www.rechtspraak.nl/organisatie-en-contact/organisatie/rechtbanken/rechtbank-den-haag/nieuws/2019/02/rode-zool-damesschoen-van-haren-inbreuk-op-merkrecht-louboutin),
  [HvJ EU persbericht](https://curia.europa.eu/jcms/upload/docs/application/pdf/2018-02/cp180011nl.pdf)).

## 2. Toets

### 2.1 Grote lijnen

1. **Minder in plaats van meer.** Nu zijn er 154 draagbare stukken (inventaris 05 r.17); het ontwerp gaat naar 126. De
   eigenaar vraagt om meer. Doel: ruim 200.
2. **Snit en variant lopen door elkaar.** Eén snit voor veel stukken die op 96 px gelijk zijn: 9× `ring`, 8× `ketting`,
   7× `handschoen`, 7× `horloge`, 4× `trench` (lange zwarte jas, trenchcoat, regenjas, kasjmier overjas), 4× `cargo`,
   3× `jack` (spijkerjack, windjack, werkjas). Op de shots (01, 02) hebben pak, leren jack, fluwelen colbert en trenchcoat
   hetzelfde rechte blokje; Yara draagt het herenjasje. Vrouwensilhouetten (getailleerd, rok, jurk, wijd) ontbreken.
3. **Vrouw en neutraal te mager.** Van 126 stukken zijn er drie duidelijk voor vrouwen (satijnen blouse, kanten handschoenen,
   hakken). Geen rok, jurk, legging, handtas, oorbel, hoge laars of hoofddoek.
4. **Herkenbaar Nederlands ontbreekt deels**: geen heuptasje of schoudertasje (hét straatstuk), geen winterjas, regenpak,
   koerier, beveiliger, kakker (oud geld), motorpak of feestkleding. Maatpak, patser en bouw zijn wel goed geraakt.
5. **Rang**: rang 6, 11, 16 en 19 hebben 0 of 1 stuk; rang 15-19 samen 12. Wie bovenaan staat heeft weinig nieuws te zien.
6. **Varianten zijn alleen een getal** (`varianten: 4`), zonder namen of soort. 29 stukken hebben 1 variant.
7. **Merkrisico**: zie 2.5.

### 2.2 Per stijl

| Stijl | Nu → straks | Oordeel |
|---|---|---|
| Grijze muis | 15 → 22 | Goed idee, nu alleen basics in donker. Mist winterjas en vrouwenstukken; lange zwarte jas is de vierde trench. |
| Atleet | 14 → 24 | Het trainingspak klopt (trainingsjack plus broek), maar het merk Noorderzon is een bestaand festival. Motor ontbreekt: wordt lijn Toerental. |
| Patser | 21 → 29 | Het sterkst herkenbaar (Amsterdamse patser). Te veel goud met één variant; het Casa Bruno designershirt is op 200k een gewoon T-shirt. Mist parka met bontrand, monogramtas, naamketting. |
| Zakenman | 19 → 27 | Maatpak goed. Kantoor voor vrouwen mist (kokerrok, getailleerde blazer, enkellaarsjes), driedelig en smoking ook. |
| Tactisch | 12 → 10 | Weinig Nederlands, eerder airsoft. Kogelwerend vest "onder je shirt" zie je niet. Klein houden. |
| Nachtvlinder | 13 → 27 | Nachtleven klopt, maar zonder één jurk. Krijgt jurken, wijde broek, hoge laarzen, clutch. |
| Dievenpak | 11 → 12 | Sterk thema. Stukken met 1 variant (allemaal zwart) krijgen minstens zwart en antraciet. |
| Straatvechter | 13 → 19 | Mist het trainingspak-met-tasje-gevoel: schoudertasje, koptelefoon, grove sneakers, croptop. |
| Werkvolk | 8 → 21 | Bouwvakker goed. Wordt de stijl voor **werk als vermomming**: lijnen bouw (Grachtwerk), bezorging (Snelbord), beveiliging (Uitkijk), schoonmaak (Schoonschip). |
| Oud geld (nieuw) | 0 → 15 | Kakker en oud geld zijn in Nederland direct herkenbaar: waxjas, kabeltrui, bootschoenen, chino, parels. Polo, chino en zilveren zegelring verhuizen hierheen. |

### 2.3 Per plek

| Plek | Nu → straks | Oordeel |
|---|---|---|
| hoofd | 14 → 23 | Goede spreiding van vormen. Mist bouwhelm, hoofddoek, koptelefoon, platte pet, brede rand. |
| gezicht | 10 → 14 | Vooral brillen, prima. Mist grote zonnebril, hoornen bril, skibril. |
| oor (nieuw) | 0 → 6 | Oorbellen nu alleen als kenmerk zonder keuze. Klein te tekenen, groot effect op het portret. |
| nek | 12 → 17 | Acht kettingen met dezelfde snit: geef `ketting` parameters (dikte, lengte, hanger). Paracord-koord eruit. |
| bovenlijf | 16 → 26 | Geen jurk, trui of sweater. Designershirt krijgt een eigen snit. |
| jas | 16 → 27 | Vier trenches en drie jacks gelijk. Mist winter (dons, parka), regen (pak, poncho), hesje, motorjas, smoking. |
| handen | 8 → 12 | Zeven gelijke handschoenen: parameters lengte (pols/elleboog), kap, dun. Wanten erbij. |
| pols | 12 → 15 | Horloges vallen alleen op in de hand-sprite en paspop; dat is genoeg. Stappenteller weg. |
| ring | 9 → 10 | Twee pixels groot. Niet laten groeien. |
| tas (nieuw) | 0 → 12 | Grootste gat. Tas verandert het silhouet (rugzak, bezorgbox, heuptas schuin over de borst). |
| broek | 14 → 21 | Geen rok, legging, wijde broek, zwembroek. |
| schoenen | 15 → 23 | Mist hoge laarzen, regenlaarzen, klompen, grove sneakers, bootschoenen. |

### 2.4 Merken met beeldmerk in woorden

Regel: naam plus beeldmerk plus vaste plek op het stuk plus huiskleur. Nooit op de plek waar een echt merk zijn teken zet.

| Merk | Stijl / lijn | Beeldmerk | Plek op het stuk | Huiskleur |
|---|---|---|---|---|
| Stille Willem | Grijze muis | twee puntjes met een liggend streepje eronder (een dichte mond) | klein label aan de zoom | antraciet |
| Kwiek | Atleet | haas in sprong, schuin naar links | borst links, op schoen de neus | groen |
| Zwaluw | Atleet | zwaluw als twee bogen en een gevorkte staart | hielstuk, nooit de zijkant | wit op rood |
| Polderpijl (was Noorderzon) | Atleet, trainingspak | pijl die over een liggende streep (de dijk) schiet | borst en één bies over mouw en pijp | marine/oranje |
| Toerental | Atleet, motor | halve wijzerplaat met de naald in het rode deel | schouder, tank van de helm | zwart/rood |
| Kade 13 | Straatvechter | het getal 13 in een havenbolder | borst groot, klep van de pet | zwart/geel |
| Asfalt | Patser, sneakers | stippellijn van een weg die een A vormt | hiel en tong | wit/goud |
| Casa Bruno | Patser | huisje met een dak van de letters C en B; monogram: CB in een schuin rooster | monogram als allover | bruin/goud |
| Dukaat | Patser, sieraden | munt met kartelrand en een D | sluiting, hanger | goud |
| Maison Lupo | Zakenman | wolvenkop in profiel in een ovaal | voering, knopen | nachtblauw |
| Tijdgenoot | Zakenman, horloges | zandloper uit twee T's | wijzerplaat boven | staal |
| IJzerkop | Tactisch | helm van voren met een kijkspleet | klittenbandpatch | coyote |
| Fluweel & Zn | Nachtvlinder | nachtvlinder met gevouwen vleugels onder een maansikkel | voering, gesp | paars |
| Nachtwacht | Dievenpak | lantaarn | binnenkant kraag, onzichtbaar van buiten | zwart |
| Grachtwerk | Werkvolk, bouw | brugboog boven drie golflijntjes, sjabloonletters | rug groot, borst klein | oranje/grijs |
| Snelbord | Werkvolk, bezorging | bord met vork en twee snelheidsstreepjes | box en rug | mosterd/donkerblauw |
| Uitkijk | Werkvolk, beveiliging | verrekijker in een zeshoek | rug in letters UITKIJK, pet | zwart/wit |
| Schoonschip | Werkvolk, schoonmaak | bootje boven een druppel | borst | wit/blauw |
| Ter Hoeve | Oud geld | hek met een eikel erboven, klein geborduurd | borst links, klein | flessengroen |

### 2.5 Wat op een bestaand merk lijkt (aanpassen)

| Nu | Probleem | Wordt |
|---|---|---|
| Noorderzon (trainingsjack, -broek) | Noorderzon is een festival in Groningen ([Wikipedia](https://en.wikipedia.org/wiki/Noorderzon)) | Polderpijl |
| Asfalt Air Hi | "Air" verwijst naar een bekende sneakerlijn | Asfalt Hoogbouw |
| Hakken met rode zool | rode zool is een merk ([Rechtspraak](https://www.rechtspraak.nl/organisatie-en-contact/organisatie/rechtbanken/rechtbank-den-haag/nieuws/2019/02/rode-zool-damesschoen-van-haren-inbreuk-op-merkrecht-louboutin)) | Lakpumps van Fluweel & Zn met gouden hak |
| Borsalino | bestaande hoedenmaker ([Wikipedia](https://en.Wikipedia.com/wiki/Borsalino)) | Vilten hoed met lint |
| Gouden presidentshorloge | bijnaam van een bestaand horloge | Gouden Tijdgenoot Regent |

Nooit tekenen: drie evenwijdige strepen op mouw of pijp (Polderpijl heeft één bies), een vinkje of golf op de zijkant van een
schoen, krokodil, paard met speler of lauwerkrans op de borst, rond embleem op de bovenarm, kroon op een horloge, rode zool,
ruit in beige/zwart/rood/wit, monogram met bloemetjes, groen-rood-groene band, de KNVB-leeuw op een oranje shirt, de oranje
muts van de nieuwjaarsduik. Bezorgkleuren: geen oranje, geen turquoise, geen groen met zwart (bestaande bezorgers). Laat vóór
de lancering elke merknaam zoeken in het register van BOIP en EUIPO in klasse 25 (kleding), 14 (sieraden) en 18 (tassen).

## 3. Aanbevelingen

### 3.1 Snit, vorm en variant: drie lagen

1. **Snit** = tekening (`jurk`, `rok`, `tas`). **Vorm** = parameters op een snit die het silhouet echt veranderen:
   `pasvorm` strak/recht/ruim, `lengte` heup/dij/knie/enkel, `kraag`, `mouw` kort/lang/geen. Een `colbert` met
   `pasvorm:getailleerd` voor de blazer of `kraag:sjaal` voor de smoking. **Variant** = alleen kleur, patroon, materiaal of slijt.
2. Elke variant krijgt een **naam** en een **soort**: `{naam:'krijtstreep', soort:'patroon', c, c2, pat, mat}`. In de winkel
   staat "6 kleuren, 1 patroon" in plaats van "7 varianten".
3. **Regel voor zeldzaamheid**: Gewoon en Ongewoon mogen een bestaande snit delen. Zeldzaam vraagt een eigen vorm of een
   eigen materiaal. Episch en Legendarisch hebben een detail dat op 64 px zichtbaar is (bontrand, monogram, metaalglans,
   sleep, briefjes uit de tas). Legendarisch mag 1 variant hebben ("uniek"); alle andere minstens 2, de meeste 4-6.
4. De aanvulling vraagt 58 nieuwe snit-ids. Dat zijn ±30 tekeningen: de vier jurken delen één lijfje met vier rokken, de
   drie rokken één band, de vijf oorstukken zijn een paar pixels, en tassen zijn vaste vormen zonder plooien.

### 3.2 Plekken: van 10 naar 12

- **tas** (nieuw): getekend over de jas, op de rug, schuin over de borst of aan de hand. Regel `tasPlek: rug|schuin|heup|hand`.
  In 3D één blok aan het juiste bot. In de stad zie je een bezorger aan zijn box: dat is de vermomming.
- **oor** (nieuw): oorbel of oortje; verborgen onder lang haar aan die kant, onder helm en skimasker.
- **Jurk** zit op plek bovenlijf met `bedekt: ['broek-boven']`: op plek broek blijft alleen een legging zichtbaar, of niets.
  **Regenpak** en **beschermpak** zitten op jas en bedekken bovenlijf en broek, zoals de dievenoverall.

### 3.3 Vrouw, man, neutraal

Alles is door iedereen te dragen. Elk stuk krijgt een veld `voor: v|m|n` dat alleen bepaalt wat vooraan staat in de winkel
en wat de maker voorstelt. De tekenaar heeft per snit een v-pasvorm (borst, taille, heup) en een m-pasvorm; n is het
gemiddelde. Doel per plek tot rang 5: minstens twee stukken met `v`, twee met `m` of `n`. Met de aanvulling haalt elke plek
waar het zin heeft dat. Van de bestaande stukken zet je satijnen blouse, kanten handschoenen, lakpumps en tennisarmband op `v`,
das, borsalino, zegelring op `m`, de rest op `n`.

### 3.4 Beginner en hoogste rang

- **Rang 0-2**: 33 → 62 stukken. Iedereen kan in de eerste uren al een eigen look maken: hoofddoek, croptop, legging,
  sweater, heuptas, rugzak, ringetjes, hesje, regenpak. Startoutfit blijft de set van je achtergrond (ontwerp 06 §5.3) plus
  één basisstuk naar keuze uit zes (pet, hoofddoek, beanie, ringetjes, heuptas, rugzak) in twee kleuren.
- **Rang 15-19**: 12 → 19 stukken, Legendarisch 9 → 13, met elk een eigen silhouet: avondjurk met split, Tijdgenoot met
  open uurwerk, weekendtas vol briefjes, zegelring van de Peetvader, smoking, ruiterlaarzen.

### 3.5 Seizoen en gebeurtenis

| Moment | Stukken | Regel |
|---|---|---|
| Carnaval (feb) | carnavalsmasker | |
| Koningsdag (27 apr) | oranje hoge hoed, verenboa, klompen; oranje variant van het voetbalshirt | |
| Zomer, festival, EK/WK | zonnehoed, zwembroek, printhemd, zomerjurk, regenponcho; oranje fanvariant | |
| Herfst | regenpak, regenlaarzen | |
| Winter | donsjas, parka, wanten, gebreide sjaal, skibril; kerstvariant van de gebreide muts | |
| Kerst, oud en nieuw | foute kersttrui, glitterjurk | |

Seizoensstukken liggen in hun periode plus twee weken vooraan in de winkel en zijn daarna gewoon te koop. Alleen
seizoens*varianten* (oranje, kerst) komen terug in hun periode. Nooit een Legendarisch stuk dat je maar één keer kunt halen.

## 4. Wat eruit kan en wat moet blijven

| Weg (6) | Waarom |
|---|---|
| Stappenteller (pols) | zelfde snit en rol als het digitale horloge, onzichtbaar |
| Titanium ring (ring) | geen herkenbaar beeld; Tactisch heeft geen ring nodig |
| Kogelwerend vest onder je shirt (bovenlijf) | onzichtbaar volgens zijn eigen naam; IJzerkop vest met vakken blijft |
| Paracord-koord (nek) | op 96 px niet te lezen |
| Zwarte cargobroek (broek) | vierde cargo; wordt de zwarte stretchbroek (#200) |
| Lange zwarte jas (jas) | vierde trench; Grijze muis krijgt de zwarte donsjas (#167) |

Ook aanpassen: designershirt van Casa Bruno wordt snit `overhemd` met open kraag en barokprint; zwarte hoodie, zachte gympen,
Zwaluw Tag Stealth en de gouden kettingen krijgen 2 varianten; spijkerjack, windjack en werkjas krijgen elk een eigen `vorm`
(lengte heup, ruim met capuchon, recht met strepen). Verhuizen naar Oud geld: piqué polo, chino, zilveren zegelring.

**Blijft**: de pakken, het leren jack, de hoodie, slippers met witte sokken, de skimasker, de bodywarmer, alle Patser-goud
(dat is de herkenning). Die zijn op de shots het best gelukt.

## 5. Ontbrekend en de aanvulling (86 stukken, #127-212)

Ontbrekend, samengevat: tassen (12), oorbellen (6), jurken (4), rokken (3), legging en wijde broek, winter- en regenkleding (9),
uniformen voor klussen (bouw, bezorger, beveiliger, schoonmaak: 11), oud geld (12 nieuw plus 3 verhuisd), motor (5), feest en
seizoen (18, deels overlappend). Na de aanvulling: **206 stukken, 721 varianten**, 12 plekken, 10 stijlen. Per zeldzaamheid
G 60, O 57, Z 50, E 26, L 13. Per rangband 0-2: 62, 3-5: 49, 6-9: 43, 10-14: 33, 15-19: 19. Rang 16 (2) en 11 (4) blijven
dun: die vult de effecten-specialist door rangen van bestaande stukken met één of twee te verschuiven.

★ = nieuwe snit. Voor: v, m of n (wie het vooraan ziet), plus het seizoen als dat er is. Rang zoals in catalogus.md;
prijs volgt uit `basis × 1,38^rang` (ontwerp 06 §6.3). Effecten bewust leeg.

| # | Plek | Stuk | Stijl | Zeldz. | Rang | Snit | Varianten | Voor |
|---|---|---|---|---|---|---|---|---|
| 127 | hoofd | Hoofddoek van jersey | Grijze muis | Gewoon | 0 | ★ hoofddoek | 8: zwart, zand, bordeaux, flessengroen, marine, oudroze, grijs, bloemprint | v |
| 128 | hoofd | Grachtwerk bouwhelm met stickers | Werkvolk | Gewoon | 1 | ★ bouwhelm | 4: wit, geel, oranje, blauw | n |
| 129 | hoofd | Polderpijl fietshelm | Atleet | Gewoon | 2 | ★ fietshelm | 4: zwart, wit, signaalgeel, mat grijs | n |
| 130 | hoofd | Platte pet van tweed | Oud geld | Gewoon | 2 | ★ flatcap | 4: visgraat grijs, tweed bruin, marine, ruit groen | m |
| 131 | hoofd | Grote koptelefoon over de oren | Straatvechter | Ongewoon | 3 | ★ koptelefoon | 5: zwart, wit, zand, rood, camouflage | n |
| 132 | hoofd | Oranje hoge hoed met kroontje | Nachtvlinder | Ongewoon | 4 | ★ hogehoed | 2: oranje, oranje/wit/blauw | n · Koningsdag |
| 133 | hoofd | Zonnehoed met brede rand | Nachtvlinder | Ongewoon | 5 | ★ breedrand | 4: stro, zwart, room, kameel | v · zomer |
| 134 | hoofd | Uitkijk beveiligingspet | Werkvolk | Ongewoon | 6 | ★ kepie | 2: zwart, donkerblauw | n |
| 135 | hoofd | Toerental open helm met stofbril | Atleet | Zeldzaam | 11 | ★ jethelm | 3: room, zwart, olijf | n |
| 136 | gezicht | Hoornen bril | Oud geld | Gewoon | 1 | bril (dik montuur) | 4: schildpad, zwart, honing, doorzichtig | n |
| 137 | gezicht | Grote zonnebril met kattenoog | Nachtvlinder | Ongewoon | 4 | ★ zonnebril-groot | 4: zwart, schildpad, wit, rood | v |
| 138 | gezicht | Skibril op je voorhoofd | Atleet | Ongewoon | 5 | ★ skibril | 4: spiegel blauw, spiegel goud, zwart, roze | n · winter |
| 139 | gezicht | Carnavalsmasker met veren | Nachtvlinder | Zeldzaam | 9 | ★ oogmasker | 3: goud/zwart, rood/goud, zilver/wit | n · carnaval |
| 140 | oor | Zilveren ringetjes | Grijze muis | Gewoon | 0 | ★ oorring | 3: zilver, goud, zwart staal | n |
| 141 | oor | Draadloze oordopjes | Atleet | Gewoon | 1 | ★ oordop | 3: wit, zwart, mint | n |
| 142 | oor | Grote gouden creolen | Patser | Ongewoon | 3 | oorring (groot) | 3: goud, rosé, zilver | v |
| 143 | oor | Oortje met krulsnoer van Uitkijk | Werkvolk | Ongewoon | 6 | ★ oortje | 2: zwart, doorzichtig | n |
| 144 | oor | Parelhangers | Oud geld | Zeldzaam | 8 | ★ oorhanger | 3: witte parel, grijze parel, goud | v |
| 145 | oor | Diamanten knopjes | Nachtvlinder | Zeldzaam | 10 | ★ oorknop | 2: wit, zwart | n |
| 146 | nek | Koord met toegangspasje | Werkvolk | Gewoon | 0 | ★ lanyard | 4: blauw, rood, groen, zwart | n |
| 147 | nek | Dikke gebreide sjaal | Grijze muis | Gewoon | 1 | sjaal (dik) | 6: antraciet, kameel, bordeaux, flessengroen, ruit grijs, mosterd | n · winter |
| 148 | nek | Naamketting | Patser | Gewoon | 1 | ketting (naamplaatje) | 3: goud, zilver, rosé | n |
| 149 | nek | Oranje verenboa | Nachtvlinder | Gewoon | 1 | ★ boa | 1: oranje | n · Koningsdag |
| 150 | nek | Gestreepte das | Zakenman | Gewoon | 2 | das | 6: marine/rood, groen/goud, bordeaux/marine, grijs/zwart, blauw/wit, zwart effen | m |
| 151 | nek | Parelketting met één streng | Oud geld | Zeldzaam | 7 | ketting (parels) | 3: wit, roze, grijs | v |
| 152 | bovenlijf | Kort topje | Straatvechter | Gewoon | 0 | ★ croptop | 5: wit, zwart, grijs gemêleerd, lila, rood | v |
| 153 | bovenlijf | Sweater met ronde hals | Grijze muis | Gewoon | 1 | ★ sweater | 7: grijs gemêleerd, marine, zwart, zand, flessengroen, bordeaux, oudroze | n |
| 154 | bovenlijf | Foute kersttrui | Straatvechter | Gewoon | 2 | sweater | 4: rood met rendier, groen met boom, marine met sneeuw, zwart met lampjes | n · kerst |
| 155 | bovenlijf | Zomerjurk met bloemen | Grijze muis | Ongewoon | 3 | ★ jurk-a | 6: bloem blauw, bloem rood, effen geel, stip zwart/wit, effen olijf, ruit | v · zomer |
| 156 | bovenlijf | Kabeltrui van Ter Hoeve | Oud geld | Ongewoon | 4 | ★ kabeltrui | 5: room, marine, flessengroen, kameel, grijs | n |
| 157 | bovenlijf | Blouse met strik | Zakenman | Ongewoon | 4 | blouse (strik) | 4: wit, zwart, bordeaux, lichtblauw | v |
| 158 | bovenlijf | Casa Bruno overhemd met korte mouw en print | Patser | Ongewoon | 5 | ★ overhemd-km | 5: bladprint, barokprint zwart/goud, tijgerprint, effen wit, zeeprint | n · zomer |
| 159 | bovenlijf | Kokerjurk tot de knie | Zakenman | Zeldzaam | 8 | ★ jurk-koker | 5: zwart, marine, bordeaux, kameel, krijtstreep | v |
| 160 | bovenlijf | Korte glitterjurk | Nachtvlinder | Zeldzaam | 9 | ★ jurk-mini | 4: zilver, goud, zwart, roze | v · oud en nieuw |
| 161 | bovenlijf | Gilet van een driedelig pak | Zakenman | Zeldzaam | 11 | ★ gilet | 4: antraciet, marine, krijtstreep, tweed bruin | m |
| 162 | bovenlijf | Lange avondjurk met split van Fluweel & Zn | Nachtvlinder | Legendarisch | 19 | ★ jurk-lang | 2: nachtblauw fluweel, bordeaux satijn | v |
| 163 | jas | Uitkijk veiligheidshesje | Werkvolk | Gewoon | 0 | ★ hesje | 3: geel, oranje, geel met opdruk | n |
| 164 | jas | Regenpak (jas en broek) | Werkvolk | Gewoon | 0 | ★ regenpak | 4: geel, marine, groen, doorzichtig | n · herfst |
| 165 | jas | Regenponcho | Grijze muis | Gewoon | 1 | ★ poncho | 4: doorzichtig, zwart, legergroen, signaaloranje | n · festival |
| 166 | jas | Snelbord bezorgjas | Werkvolk | Ongewoon | 3 | jack | 2: mosterd/donkerblauw, zwart | n |
| 167 | jas | Zwarte donsjas zonder logo | Grijze muis | Ongewoon | 4 | ★ donsjas | 6: zwart, olijf, marine, room, glans zwart, zilver | n · winter |
| 168 | jas | Waxjas met ribfluwelen kraag van Ter Hoeve | Oud geld | Ongewoon | 5 | ★ waxjas | 3: olijf, marine, bruin | n |
| 169 | jas | Getailleerde blazer | Zakenman | Ongewoon | 5 | colbert (getailleerd) | 5: zwart, marine, kameel, ruit grijs, wit | v |
| 170 | jas | Toerental motorjas met beschermers | Atleet | Zeldzaam | 8 | ★ motorjas | 4: zwart, zwart/rood, bruin vintage, wit/blauw | n |
| 171 | jas | Parka met bontrand | Patser | Zeldzaam | 9 | ★ parka | 4: zwart, marine, olijf, rood | n · winter |
| 172 | jas | Tweed colbert met elleboogstukken | Oud geld | Zeldzaam | 10 | colbert (stukken) | 3: tweed bruin, tweed groen, visgraat grijs | n |
| 173 | jas | Schoonschip beschermpak met capuchon | Werkvolk | Episch | 13 | overall (capuchon) | 1: wit | n |
| 174 | jas | Smoking met satijnen revers van Maison Lupo | Zakenman | Episch | 16 | colbert (sjaalkraag) | 3: zwart, nachtblauw, wit | n |
| 175 | handen | Gebreide wanten | Grijze muis | Gewoon | 0 | ★ want | 5: antraciet, rood, marine, mosterd, noors patroon | n · winter |
| 176 | handen | Wegwerphandschoenen | Werkvolk | Gewoon | 1 | handschoen (dun) | 3: blauw, wit, zwart | n |
| 177 | handen | Toerental motorhandschoenen | Atleet | Ongewoon | 6 | handschoen (kap) | 3: zwart, bruin, zwart/rood | n |
| 178 | handen | Lange satijnen handschoenen | Nachtvlinder | Episch | 15 | ★ handschoen-lang | 3: zwart, wit, bordeaux | v |
| 179 | pols | Kralenarmbandjes | Straatvechter | Gewoon | 0 | band (stapel) | 6: zwart, houtkleur, turquoise, wit/goud, regenboog, tijgeroog | n |
| 180 | pols | Gouden schakelarmband | Patser | Ongewoon | 6 | band (schakel) | 2: goud, rosé | n |
| 181 | pols | Klein gouden horloge van Tijdgenoot | Oud geld | Zeldzaam | 9 | horloge (klein) | 3: goud, staal, goud/staal | v |
| 182 | pols | Tijdgenoot met open uurwerk | Zakenman | Legendarisch | 19 | horloge | 1: platina | n |
| 183 | ring | Cocktailring met grote steen | Nachtvlinder | Ongewoon | 6 | ring (groot) | 4: robijn, smaragd, saffier, onyx | v |
| 184 | ring | Zegelring van de Peetvader | Patser | Legendarisch | 19 | ring (zegel groot) | 1: goud met onyx | n |
| 185 | tas | Kade 13 schoudertasje | Straatvechter | Gewoon | 0 | ★ heuptas | 6: zwart, camouflage, reflecterend zilver, kaki, wit, rood nylon | n |
| 186 | tas | Zwarte rugzak zonder opdruk | Grijze muis | Gewoon | 0 | ★ rugzak | 5: zwart, antraciet, marine, olijf, kameel | n |
| 187 | tas | Polderpijl sporttas | Atleet | Gewoon | 1 | ★ sporttas | 5: zwart/wit, marine/rood, grijs, signaaloranje, flessengroen | n |
| 188 | tas | Grachtwerk gereedschapsriem | Werkvolk | Gewoon | 1 | ★ gereedschapsriem | 3: bruin leer, zwart canvas, kaki | n |
| 189 | tas | Snelbord bezorgrugzak | Werkvolk | Gewoon | 2 | ★ bezorgbox | 3: mosterd/donkerblauw, wit, zwart zonder opdruk | n |
| 190 | tas | Canvas shopper van Ter Hoeve | Oud geld | Ongewoon | 3 | ★ shopper | 4: naturel, marine, flessengroen, streep marine/wit | v |
| 191 | tas | Avondtasje aan een kettinkje | Nachtvlinder | Ongewoon | 5 | ★ clutch | 6: zwart lak, zilver glitter, bordeaux fluweel, goud, roze satijn, slangenleer | v |
| 192 | tas | IJzerkop dijtas | Tactisch | Ongewoon | 6 | ★ dijtas | 3: zwart, coyote, camouflage | n |
| 193 | tas | Nachtwacht slingtas met één band | Dievenpak | Zeldzaam | 7 | heuptas (groot) | 2: zwart, antraciet | n |
| 194 | tas | Aktekoffer met cijferslot | Zakenman | Zeldzaam | 11 | ★ koffer | 3: zwart leer, aluminium, cognac | n |
| 195 | tas | Handtas met CB-monogram van Casa Bruno | Patser | Episch | 13 | ★ handtas | 4: monogram bruin, monogram zwart, lak wit, krokoprint groen | v |
| 196 | tas | Weekendtas van Dukaat, rits half open | Patser | Legendarisch | 19 | sporttas | 1: zwart leer met briefjes | n |
| 197 | broek | Legging | Atleet | Gewoon | 0 | ★ legging | 6: zwart, grijs, marine, bordeaux, camouflage, olijf | v |
| 198 | broek | Zwembroek tot de knie | Atleet | Gewoon | 0 | ★ zwemshort | 6: marine, rood, palmprint, zwart, turquoise, oranje | n · zomer |
| 199 | broek | Geruite plooirok | Oud geld | Ongewoon | 3 | ★ rok-plooi | 4: ruit groen/marine, ruit rood/zwart, effen marine, grijs | v |
| 200 | broek | Zwarte stretchbroek | Dievenpak | Ongewoon | 4 | skinny | 2: zwart, antraciet | n |
| 201 | broek | Kokerrok | Zakenman | Ongewoon | 4 | ★ rok-koker | 5: zwart, marine, antraciet, kameel, krijtstreep | v |
| 202 | broek | Leren minirok | Nachtvlinder | Ongewoon | 5 | ★ rok-mini | 3: zwart, bordeaux, bruin | v |
| 203 | broek | Wijde broek met hoge taille | Nachtvlinder | Zeldzaam | 8 | ★ wijd | 5: zwart, room, kameel, krijtstreep, satijn groen | n |
| 204 | broek | Toerental motorbroek met kniestukken | Atleet | Zeldzaam | 10 | skinny (kniestuk) | 2: zwart, zwart/rood | n |
| 205 | schoenen | Regenlaarzen | Werkvolk | Gewoon | 0 | ★ regenlaars | 5: groen, zwart, geel, marine, bloemprint | n · herfst |
| 206 | schoenen | Klompen | Werkvolk | Gewoon | 1 | ★ klomp | 3: geel, oranje beschilderd, wit | n · Koningsdag |
| 207 | schoenen | Grove sneakers | Straatvechter | Ongewoon | 3 | ★ sneaker-grof | 5: wit/grijs, zwart, room/groen, wit/rood, zilver | n |
| 208 | schoenen | Bootschoenen | Oud geld | Ongewoon | 4 | net (veter rond) | 4: bruin, marine, cognac, wit | n |
| 209 | schoenen | Enkellaarsjes met blokhak | Zakenman | Ongewoon | 5 | ★ laars-hak | 4: zwart, cognac, suède kameel, bordeaux | v |
| 210 | schoenen | Laarzen tot de knie | Nachtvlinder | Zeldzaam | 9 | ★ laars-hoog | 4: zwart leer, zwart lak, bruin suède, wit | v |
| 211 | schoenen | Toerental motorlaarzen | Atleet | Zeldzaam | 11 | kist (hoog, gesp) | 2: zwart, bruin | n |
| 212 | schoenen | Ruiterlaarzen van Ter Hoeve | Oud geld | Episch | 15 | laars-hoog | 3: cognac, zwart, donkerbruin | n |

## 6. Vijf beslispunten

1. **Twee plekken erbij (tas, oor).** Advies: ja. Tas is het meest gemiste Nederlandse straatstuk en verandert het silhouet;
   oor is goedkoop en maakt het portret persoonlijk. Risico als we het niet doen: geen schoudertasje, geen bezorger met box,
   en vrouwen zonder oorbellen. (Wie sets telt, moet weten dat er dan 12 plekken zijn.)
2. **Snit, vorm en variant scheiden (3.1)** met benoemde varianten. Advies: ja, vóór de tekenaar gebouwd wordt. Risico: 206
   stukken die er als 60 uitzien, en dure stukken die een herkleuring zijn.
3. **Oud geld als tiende stijl, Werkvolk als stijl voor werkuniformen met vier merken.** Advies: ja. Risico: kakker en
   koerier, twee van de herkenbaarste Nederlandse looks, ontbreken; uniformen worden losse stukken zonder thema.
4. **Iedereen draagt alles, `voor` alleen voor de volgorde.** Advies: ja, met v- en m-pasvorm per snit. Risico: een
   vrouwelijk personage in een herenjasje (shot 02, Yara) of spelers die stukken niet vinden.
5. **Merknamen en tekens nalopen**: Noorderzon, Asfalt Air, rode zool, Borsalino en presidentshorloge vervangen, de lijst
   "nooit tekenen" in de tekenaar opnemen, registercheck vóór de lancering. Advies: ja. Risico: een sommatiebrief na de
   lancering en kleding die er als nep uitziet.

## Bronnen

- [Character readability in TF2 en Overwatch](https://medium.com/@xavierck/character-readability-in-team-fortress-2-and-overwatch-68c41d454465)
- [Shape language in game character design (RocketBrush)](https://rocketbrush.com/blog/shape-language-in-game-character-design-how-to-make-characters-readable-and-consistent)
- [Dress silhouettes (Sew Guide)](https://sewguide.com/dress-silhouettes/)
- [The Sims 4: Adding more choices (EA)](https://www.ea.com/en-gb/news/the-sims-4-adding-more-choices)
- [Saints Row customization uncovered (PlayStation Blog)](https://blog.playstation.com/2022/04/20/saints-row-customization-uncovered/)
- [Designing an inclusive character creator for OlliOlli World (Game Developer)](https://gamedeveloper.com/design/express-yourself-designing-an-inclusive-character-creator-for-i-olliolli-world-i-)
- [Layers of genius behind layered clothing (Roblox)](https://about.roblox.com/newsroom/2022/04/layers-genius-behind-layered-clothing)
- [Selling cosmetics, part 2 (Naavik)](https://naavik.co/f2p-mobile/selling-cosmetics-part-2/)
- [Premium cosmetics look like premium cosmetics (PC Gamer)](https://www.pcgamer.com/premium-cosmetics-diablo-4)
- [BOIP oppositiebeslissing 2014300](https://www.boip.int/system/files/publication/tmod/2014300%20STOUT.pdf)
- [Rode zool damesschoen Van Haren inbreuk op merkrecht Louboutin (Rechtspraak)](https://www.rechtspraak.nl/organisatie-en-contact/organisatie/rechtbanken/rechtbank-den-haag/nieuws/2019/02/rode-zool-damesschoen-van-haren-inbreuk-op-merkrecht-louboutin)
- [HvJ EU persbericht C-163/16](https://curia.europa.eu/jcms/upload/docs/application/pdf/2018-02/cp180011nl.pdf)
