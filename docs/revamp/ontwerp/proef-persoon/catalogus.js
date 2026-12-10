// Kledingcatalogus voor ontwerp 06 versie 2: maakt catalogus.json en catalogus.md, en rekent de balans na.
// Draaien: node catalogus.js   (schrijft catalogus.json en catalogus.md naast dit bestand; exit 1 als een controle faalt)
//
// Effecten (goed = positief; "hitte 5" betekent 5% minder hitte, "wachttijd 5" 5% kortere wachttijd):
//   kans  procentpunt slaagkans     buit  % meer buit        ink  % meer inkomen uit zaken   xp  % meer XP
//   en    % snellere aanvulling     cd    % kortere wachttijd  vl   % makkelijker vluchten     heat % minder hitte
//
// Regels van versie 2 (bespreking 06):
//  1. Plafonds uit ontwerp 01 v2 (totaal kleding): kans 4, buit 12, ink 12, xp 10, en 10, cd 10, vl 20, heat 15.
//     Binnen kans en hitte is een deel voor de uitstraling: stukken en sets samen hooguit kans 2 en hitte 10,
//     uitstraling ±2 kans en ±5% hitte, alles samen begrensd op het plafond van 01.
//  2. Voordelen tellen tot de helft van het plafond volledig, daarboven half. Nadelen tellen volledig (nooit meer dan één plafond).
//  3. Eén stuk geeft per effect hooguit de helft van het (stukken)plafond. Elk stuk: één of twee voordelen en precies één nadeel.
//  4. Netto waarde per zeldzaamheid 2 / 2,75 / 3,5 / 4,25 / 5 punten; het nadeel is een groter deel van de bruto waarde naarmate
//     het stuk zeldzamer is (30 tot 52%).
//  5. Wat bedekt is (onder een overall, regenpak of skimasker) telt niet, ook niet voor set en uitstraling.
//  6. Uitstraling: minstens 4 zichtbare stukken van één uitstraling en geen andere met evenveel. Past bij de klussoort: +2 kans,
//     5% minder hitte; past niet: −2 kans, 5% meer hitte.
//  7. Prijs = f[zeldzaamheid] × I(rang van het stuk), I(r) = 1.000 × W(r) = 10.000 × 1,3^r (ontwerp 01 v2). Legendarisch: alleen verdienen.
'use strict';
const fs=require('fs'),path=require('path');

/* ---------- regels ---------- */
// speelwaarde per eenheid (bijgesteld naar de meting van advies 09; alleen voor de balans, nooit in beeld)
const W={kans:2.5,buit:1,ink:.6,xp:1.2,en:1.5,cd:.5,vl:.3,heat:.4};
const NAAM={kans:'kans',buit:'buit',ink:'inkomen',xp:'XP',en:'energie',cd:'wachttijd',vl:'vluchten',heat:'hitte'};
const CAP={kans:4,buit:12,ink:12,xp:10,en:10,cd:10,vl:20,heat:15};          // ontwerp 01 v2
const CAP_ST={kans:2,buit:12,ink:12,xp:10,en:10,cd:10,vl:20,heat:10};       // stukken + set (rest is voor de uitstraling)
const HALF=Object.fromEntries(Object.entries(CAP_ST).map(([k,v])=>[k,Math.max(1,Math.floor(v/2))]));
const UIT_FX={kans:2,heat:5};
const RAR={G:{n:'Gewoon',net:2,nd:.30,f:.02},O:{n:'Ongewoon',net:2.75,nd:.36,f:.06},Z:{n:'Zeldzaam',net:3.5,nd:.42,f:.16},
  E:{n:'Episch',net:4.25,nd:.48,f:.45},L:{n:'Legendarisch',net:5,nd:.52,f:null}};
const I=r=>10000*Math.pow(1.3,r);
const rond=p=>p<1000?Math.round(p/10)*10:(()=>{const m=Math.pow(10,Math.floor(Math.log10(p))-1);return Math.round(p/m)*m})();

/* ---------- stijlen: voordelen (aandeel), themanadeel, uitstraling, sets ---------- */
const ST={
 grijs:  {n:'Grijze muis',m:'Stille Willem',pr:[['heat',.6],['kans',.4]],nd:'buit',uit:'onopvallend',reden:'Niemand let op je, maar je neemt ook weinig mee.',set3:{heat:3,buit:-2},set5:{heat:5,kans:1,buit:-4}},
 atleet: {n:'Atleet',m:'Kwiek, Zwaluw, Polderpijl, Toerental',pr:[['vl',.6],['en',.4]],nd:'buit',uit:'snel',reden:'Je reist licht: minder buit.',set3:{vl:5,buit:-2},set5:{vl:8,en:2,buit:-4}},
 patser: {n:'Patser',m:'Casa Bruno, Asfalt, Dukaat',pr:[['buit',.55],['ink',.45]],nd:'heat',uit:'intimiderend',reden:'Je valt op.',set3:{buit:2,heat:-3},set5:{buit:3,ink:3,heat:-6}},
 zaken:  {n:'Zakenman',m:'Maison Lupo, Tijdgenoot',pr:[['ink',.55],['xp',.45]],nd:'vl',uit:'chic',reden:'Op nette schoenen ren je niet hard.',set3:{ink:2,vl:-5},set5:{ink:3,xp:2,vl:-8}},
 tac:    {n:'Tactisch',m:'IJzerkop',pr:[['kans',.5],['vl',.5]],nd:'heat',uit:'intimiderend',reden:'Legerkleren vallen op.',set3:{vl:4,heat:-3},set5:{kans:1,vl:6,heat:-6}},
 nacht:  {n:'Nachtvlinder',m:'Fluweel & Zn',pr:[['cd',.55],['xp',.45]],nd:'en',uit:'chic',reden:'Lange nachten.',set3:{cd:2,en:-2},set5:{cd:3,xp:2,en:-4}},
 dief:   {n:'Dievenpak',m:'Nachtwacht',pr:[['kans',.5],['heat',.5]],nd:'xp',uit:'onopvallend',reden:'Wie niet gezien wordt, leert weinig.',set3:{heat:3,xp:-2},set5:{kans:1,heat:4,xp:-4}},
 vechter:{n:'Straatvechter',m:'Kade 13',pr:[['en',.5],['buit',.5]],nd:'heat',uit:'intimiderend',reden:'Je zoekt het op.',set3:{en:2,heat:-3},set5:{en:3,buit:2,heat:-6}},
 werk:   {n:'Werkvolk',m:'Grachtwerk, Snelbord, Uitkijk, Schoonschip',pr:[['cd',.55],['buit',.45]],nd:'vl',uit:'onopvallend',reden:'Werkschoenen.',set3:{cd:2,vl:-4},set5:{cd:3,buit:2,vl:-8}},
 oud:    {n:'Oud geld',m:'Ter Hoeve',pr:[['ink',.5],['heat',.5]],nd:'buit',uit:'chic',reden:'Je maakt je handen niet vuil.',set3:{ink:2,buit:-2},set5:{ink:3,heat:3,buit:-4}}};
const UITSTRALING={onopvallend:{past:['kraak'],niet:['geweld']},snel:{past:['straat','smokkel'],niet:['fraude','invloed']},
  intimiderend:{past:['geweld'],niet:['kraak','smokkel']},chic:{past:['fraude','invloed'],niet:['straat']}};
const SLOTS=['hoofd','gezicht','oor','nek','bovenlijf','jas','handen','pols','ring','tas','broek','schoenen'];
const EEN_VOORDEEL=new Set(['handen','ring','oor']);
// snitten die andere plekken bedekken (die tellen dan niet)
const BEDEKT={overall:['bovenlijf','broek'],regenpak:['bovenlijf','broek'],beschermpak:['bovenlijf','broek'],skimasker:['gezicht','oor']};
const TELT_ALS={nachtwacht:3};   // de dievenoverall telt als 3 Dievenpak-stukken voor set en uitstraling

/* ---------- de stukken ----------
   plek|id|naam|stijl|zeldzaamheid|rang|snit|kleurvarianten|voor (v/m/n)|pakket (1 lancering, 2 eerste update)|kleurnamen (optioneel)
   #1-120: concept v1 (6 eruit, 5 namen aangepast), #121-206: advies 04, #207-212: advies 08 (dunne stijlen). */
const L=`
hoofd|pet|Zwarte pet, klep laag|grijs|G|0|pet|4|n|1
hoofd|muts|Gebreide muts|grijs|G|1|beanie|6|n|1
hoofd|kadecap|Kade 13 cap|vechter|G|0|pet|5|n|1
hoofd|zwaluwband|Zwaluw zweetband|atleet|G|1|zweetband|5|n|1
hoofd|zbeanie|Nachtwacht beanie|dief|O|3|beanie|2|n|1
hoofd|bucket|Vissershoedje|werk|O|4|bucket|4|n|1
hoofd|helm|Motorhelm met donker vizier|atleet|Z|7|helm|3|n|1
hoofd|skimask|Skimasker|dief|Z|8|skimasker|2|n|1
hoofd|tacpet|IJzerkop pet met nachtkijker|tac|Z|10|pet|2|n|1
hoofd|snapback|Snapback met gouden logo|patser|O|3|pet|4|n|1
hoofd|baret|Fluwelen baret|nacht|Z|9|baret|4|n|1
hoofd|vilthoed|Vilten hoed met lint|zaken|E|12|gleufhoed|3|m|1
hoofd|bontmuts|Bontmuts|patser|E|14|bontmuts|2|n|1
hoofd|lupohoed|Gleufhoed van Maison Lupo|zaken|L|17|gleufhoed|2|n|1
gezicht|leesbril|Leesbril met dun montuur|zaken|G|1|bril|4|n|1
gezicht|mondkap|Zwart mondkapje|grijs|G|0|mondkap|3|n|1
gezicht|sportbril|Kwiek sportbril|atleet|O|4|sportbril|4|n|1
gezicht|piloot|Pilotenzonnebril|patser|O|5|zonnebril|4|n|1
gezicht|nekwarmer|Nachtwacht nekwarmer|dief|O|5|nekwarmer|2|n|1
gezicht|grill|Gouden grill|patser|Z|9|grill|2|n|1
gezicht|clubbril|Ronde clubbril|nacht|Z|8|zonnebril|4|n|1
gezicht|veiligheid|Grachtwerk veiligheidsbril|werk|G|2|veiligheidsbril|2|n|1
gezicht|tacbril|IJzerkop schietbril|tac|E|13|sportbril|2|n|1
gezicht|diagrill|Diamanten grill|patser|L|18|grill|1|n|1
nek|kruisje|Klein kruisje van je oma|grijs|G|0|ketting|2|n|1
nek|bandana|Bandana|vechter|G|1|sjaal|6|n|1
nek|zilver|Zilveren schakelketting|patser|G|2|ketting|2|n|1
nek|das|Zijden das|zaken|O|4|das|8|m|1
nek|dogtag|Hondenpenning|vechter|O|4|ketting|2|n|1
nek|sjaal|Kasjmier sjaal|zaken|Z|9|sjaal|5|n|1
nek|vlinder|Vlinderdas van zijde|nacht|Z|10|vlinderdas|5|n|1
nek|goud|Gouden schakelketting|patser|Z|8|ketting|2|n|1
nek|cuban|Cubaanse schakel van Dukaat|patser|E|13|ketting|2|n|1
nek|medaillon|Medaillon met foto|grijs|E|12|ketting|2|n|1
nek|iced|Hanger vol diamanten|patser|L|17|ketting|1|n|1
bovenlijf|hemd|Wit hemd|vechter|G|0|hemd|3|n|1
bovenlijf|tee|Effen T-shirt|grijs|G|0|tee|8|n|1
bovenlijf|voetbal|Voetbalshirt nummer 10|atleet|G|1|tee|6|n|1
bovenlijf|werkshirt|Grachtwerk werkshirt|werk|G|1|overhemd|4|n|1
bovenlijf|hoodie|Kade 13 hoodie|vechter|O|2|hoodie|8|n|1
bovenlijf|zhoodie|Zwarte hoodie zonder logo|dief|O|3|hoodie|2|n|1
bovenlijf|polo|Piqué polo|oud|O|3|polo|6|n|1
bovenlijf|tracktop|Polderpijl trainingsjack|atleet|O|4|tracktop|6|n|1
bovenlijf|col|Coltrui van merinowol|grijs|Z|7|col|6|n|1
bovenlijf|zijde|Zijden overhemd|nacht|Z|8|overhemd|6|n|1
bovenlijf|tacshirt|IJzerkop gevechtsshirt|tac|Z|9|tacshirt|3|n|1
bovenlijf|overhemd|Maatoverhemd met manchetknopen|zaken|Z|10|overhemd|5|n|1
bovenlijf|velours|Velours trainingsjack|patser|Z|8|tracktop|4|n|1
bovenlijf|satijn|Satijnen blouse|nacht|E|12|blouse|5|v|1
bovenlijf|designer|Casa Bruno overhemd met barokprint|patser|E|14|overhemd|3|n|1
jas|spijkerjack|Spijkerjack|grijs|G|1|jack|3|n|1
jas|windjack|Kade 13 windjack|vechter|G|0|jack|5|n|1
jas|werkjas|Werkjas met reflectiestrepen|werk|O|3|jack|3|n|1
jas|bodywarmer|Grachtwerk bodywarmer|werk|O|4|bodywarmer|5|n|1
jas|bomber|Bomberjack|atleet|O|4|bomber|5|n|1
jas|leer|Leren jack|vechter|Z|7|leer|4|n|1
jas|tacvest|IJzerkop vest met vakken|tac|Z|9|tacvest|3|n|1
jas|trench|Trenchcoat|zaken|Z|9|trench|4|n|1
jas|colbert|Colbert met krijtstreep|zaken|Z|8|colbert|6|n|1
jas|clubjas|Fluwelen clubjas|nacht|E|12|colbert|5|n|1
jas|regenjas|Nachtwacht regenjas|dief|E|12|trench|2|n|1
jas|bont|Bontjas|patser|E|14|bontjas|3|n|1
jas|kroko|Krokodillenleren jas|patser|L|17|leer|2|n|1
jas|kasjmier|Kasjmier overjas van Maison Lupo|zaken|L|18|trench|3|n|1
jas|nachtwacht|Dievenoverall van Nachtwacht|dief|L|16|overall|1|n|1
handen|bokswraps|Bokswraps|vechter|G|1|wraps|4|n|1
handen|werkhand|Werkhandschoenen|werk|G|2|handschoen|3|n|1
handen|fietshand|Kwiek fietshandschoenen|atleet|O|4|handschoen|4|n|1
handen|lederhand|Dunne leren handschoenen|dief|O|5|handschoen|2|n|1
handen|tachand|IJzerkop handschoenen|tac|Z|9|handschoen|2|n|1
handen|kanthand|Kanten handschoenen|nacht|Z|10|handschoen|3|v|1
handen|rijhand|Autohandschoenen van hertenleer|zaken|E|13|handschoen|3|n|1
handen|goudhand|Handschoenen met gouden knokkels|patser|E|15|handschoen|2|n|1
pols|digitaal|Digitaal horloge met stopwatch|atleet|G|0|horloge|4|n|1
pols|armband|Leren armband|vechter|G|1|band|3|n|1
pols|duik|Stalen duikhorloge|grijs|O|4|horloge|3|n|1
pols|smart|Slim horloge|nacht|O|5|horloge|4|n|1
pols|tacwatch|IJzerkop veldhorloge|tac|Z|8|horloge|2|n|1
pols|chrono|Chronograaf van Tijdgenoot|zaken|Z|9|horloge|3|n|1
pols|zilverarm|Zilveren armband|grijs|Z|8|band|2|n|1
pols|tennis|Tennisarmband met steentjes|nacht|E|12|band|2|v|1
pols|regent|Gouden Tijdgenoot Regent|zaken|E|14|horloge|2|n|1
pols|bangle|Gouden bangle|patser|E|13|band|2|n|1
pols|icedw|Horloge vol diamanten|patser|L|18|horloge|1|n|1
ring|trouw|Gladde trouwring|grijs|G|0|ring|2|n|1
ring|silicoon|Siliconen ring|atleet|G|1|ring|5|n|1
ring|duim|Stalen duimring|vechter|O|3|ring|2|n|1
ring|zegel|Zilveren zegelring|oud|O|5|ring|2|m|1
ring|matring|Matzwarte ring|dief|Z|8|ring|2|n|1
ring|onyx|Onyx clubring|nacht|Z|10|ring|2|n|1
ring|famring|Familiering|zaken|E|14|ring|2|n|1
ring|zwartdiamant|Ring met zwarte diamant|patser|L|18|ring|1|n|1
broek|spijker|Spijkerbroek|grijs|G|0|jeans|5|n|1
broek|jogging|Grijze joggingbroek|atleet|G|0|jogging|5|n|1
broek|werkbroek|Grachtwerk werkbroek|werk|G|1|cargo|3|n|1
broek|kort|Korte sportbroek|vechter|G|0|kort|5|n|1
broek|cargo|Cargobroek|tac|O|4|cargo|4|n|1
broek|trackbroek|Polderpijl trainingsbroek|atleet|O|3|jogging|6|n|1
broek|chino|Chino|oud|O|3|pantalon|6|n|1
broek|velbroek|Velours broek|patser|O|4|jogging|4|n|1
broek|pantalon|Wollen pantalon|zaken|Z|8|pantalon|5|n|1
broek|leerbroek|Leren broek|nacht|Z|9|skinny|3|n|1
broek|tacbroek|IJzerkop broek met kniestukken|tac|Z|10|cargo|2|n|1
broek|witlinnen|Witte linnen broek van Casa Bruno|patser|E|13|pantalon|2|n|1
broek|lupobroek|Zijden pantalon van Maison Lupo|zaken|E|15|pantalon|3|n|1
schoenen|slippers|Badslippers met witte sokken|vechter|G|0|slipper|3|n|1
schoenen|gympen|Zachte zwarte gympen|dief|G|1|sneaker|2|n|1
schoenen|canvas|Canvas sneakers|grijs|G|0|sneaker|6|n|1
schoenen|werkschoen|Werkschoenen met stalen neus|werk|G|2|kist|2|n|1
schoenen|zwaluw|Zwaluw Tag|atleet|O|2|sneaker|6|n|1
schoenen|kisten|Legerkisten|vechter|O|3|kist|3|n|1
schoenen|instappers|Suède instappers|zaken|O|5|net|4|n|1
schoenen|kwiek|Kwiek Runner 9|atleet|Z|8|sneaker|5|n|1
schoenen|tackist|IJzerkop kisten|tac|Z|9|kist|2|n|1
schoenen|chelsea|Chelsea boots|nacht|Z|8|kist|4|n|1
schoenen|zstealth|Zwaluw Tag Stealth|dief|Z|9|sneaker|2|n|1
schoenen|lakpumps|Lakpumps van Fluweel & Zn met gouden hak|nacht|E|12|hak|4|v|1
schoenen|asfalt|Asfalt Hoogbouw|patser|E|13|sneaker|3|n|1
schoenen|slang|Laarzen van slangenleer|patser|E|15|kist|2|n|1
schoenen|lupoloafer|Loafers van Maison Lupo|zaken|L|18|net|2|n|1
hoofd|hoofddoek|Hoofddoek van jersey|grijs|G|0|hoofddoek|8|v|1|zwart,zand,bordeaux,flessengroen,marine,oudroze,grijs,bloemprint
hoofd|bouwhelm|Grachtwerk bouwhelm met stickers|werk|G|1|bouwhelm|4|n|1|wit,geel,oranje,blauw
hoofd|fietshelm|Polderpijl fietshelm|atleet|G|2|fietshelm|4|n|2|zwart,wit,signaalgeel,mat grijs
hoofd|flatcap|Platte pet van tweed|oud|G|2|flatcap|4|m|1|visgraat grijs,tweed bruin,marine,ruit groen
hoofd|koptelefoon|Grote koptelefoon over de oren|vechter|O|3|koptelefoon|5|n|2|zwart,wit,zand,rood,camouflage
hoofd|hogehoed|Oranje hoge hoed met kroontje|nacht|O|4|hogehoed|2|n|2|oranje,oranje/wit/blauw
hoofd|breedrand|Zonnehoed met brede rand|nacht|O|5|breedrand|4|v|2|stro,zwart,room,kameel
hoofd|kepie|Uitkijk beveiligingspet|werk|O|6|kepie|2|n|1|zwart,donkerblauw
hoofd|jethelm|Toerental open helm met stofbril|atleet|Z|11|jethelm|3|n|2|room,zwart,olijf
gezicht|hoornbril|Hoornen bril|oud|G|1|bril|4|n|1|schildpad,zwart,honing,doorzichtig
gezicht|katoog|Grote zonnebril met kattenoog|nacht|O|4|zonnebril-groot|4|v|1|zwart,schildpad,wit,rood
gezicht|skibril|Skibril op je voorhoofd|atleet|O|5|skibril|4|n|2|spiegel blauw,spiegel goud,zwart,roze
gezicht|oogmasker|Carnavalsmasker met veren|nacht|Z|9|oogmasker|3|n|2|goud/zwart,rood/goud,zilver/wit
oor|oorring|Zilveren ringetjes|grijs|G|0|oorring|3|n|1|zilver,goud,zwart staal
oor|oordop|Draadloze oordopjes|atleet|G|1|oordop|3|n|1|wit,zwart,mint
oor|creolen|Grote gouden creolen|patser|O|3|oorring|3|v|1|goud,rosé,zilver
oor|oortje|Oortje met krulsnoer van Uitkijk|werk|O|6|oortje|2|n|2|zwart,doorzichtig
oor|parels|Parelhangers|oud|Z|8|oorhanger|3|v|1|witte parel,grijze parel,goud
oor|knopjes|Diamanten knopjes|nacht|Z|10|oorknop|2|n|1|wit,zwart
nek|lanyard|Koord met toegangspasje|werk|G|0|lanyard|4|n|1|blauw,rood,groen,zwart
nek|gebreid|Dikke gebreide sjaal|grijs|G|1|sjaal|6|n|1|antraciet,kameel,bordeaux,flessengroen,ruit grijs,mosterd
nek|naamketting|Naamketting|patser|G|1|ketting|3|n|1|goud,zilver,rosé
nek|boa|Oranje verenboa|nacht|G|1|boa|1|n|2|oranje
nek|streepdas|Gestreepte das|zaken|G|2|das|6|m|1|marine/rood,groen/goud,bordeaux/marine,grijs/zwart,blauw/wit,zwart effen
nek|parelketting|Parelketting met één streng|oud|Z|7|ketting|3|v|1|wit,roze,grijs
bovenlijf|croptop|Kort topje|vechter|G|0|croptop|5|v|1|wit,zwart,grijs gemêleerd,lila,rood
bovenlijf|sweater|Sweater met ronde hals|grijs|G|1|sweater|7|n|1|grijs gemêleerd,marine,zwart,zand,flessengroen,bordeaux,oudroze
bovenlijf|kersttrui|Foute kersttrui|vechter|G|2|sweater|4|n|1|rood met rendier,groen met boom,marine met sneeuw,zwart met lampjes
bovenlijf|zomerjurk|Zomerjurk met bloemen|grijs|O|3|jurk-a|6|v|1|bloem blauw,bloem rood,effen geel,stip zwart/wit,effen olijf,ruit
bovenlijf|kabeltrui|Kabeltrui van Ter Hoeve|oud|O|4|kabeltrui|5|n|2|room,marine,flessengroen,kameel,grijs
bovenlijf|strikblouse|Blouse met strik|zaken|O|4|blouse|4|v|1|wit,zwart,bordeaux,lichtblauw
bovenlijf|printhemd|Casa Bruno overhemd met korte mouw en print|patser|O|5|overhemd-km|5|n|2|bladprint,barokprint zwart/goud,tijgerprint,effen wit,zeeprint
bovenlijf|kokerjurk|Kokerjurk tot de knie|zaken|Z|8|jurk-koker|5|v|1|zwart,marine,bordeaux,kameel,krijtstreep
bovenlijf|glitterjurk|Korte glitterjurk|nacht|Z|9|jurk-mini|4|v|2|zilver,goud,zwart,roze
bovenlijf|gilet|Gilet van een driedelig pak|zaken|Z|11|gilet|4|m|2|antraciet,marine,krijtstreep,tweed bruin
bovenlijf|avondjurk|Lange avondjurk met split van Fluweel & Zn|nacht|L|19|jurk-lang|2|v|2|nachtblauw fluweel,bordeaux satijn
jas|hesje|Uitkijk veiligheidshesje|werk|G|0|hesje|3|n|1|geel,oranje,geel met opdruk
jas|regenpak|Regenpak (jas en broek)|werk|G|0|regenpak|4|n|1|geel,marine,groen,doorzichtig
jas|poncho|Regenponcho|grijs|G|1|poncho|4|n|2|doorzichtig,zwart,legergroen,signaaloranje
jas|bezorgjas|Snelbord bezorgjas|werk|O|3|jack|2|n|1|mosterd/donkerblauw,zwart
jas|donsjas|Zwarte donsjas zonder logo|grijs|O|4|donsjas|6|n|1|zwart,olijf,marine,room,glans zwart,zilver
jas|waxjas|Waxjas met ribfluwelen kraag van Ter Hoeve|oud|O|5|waxjas|3|n|2|olijf,marine,bruin
jas|blazer|Getailleerde blazer|zaken|O|5|colbert|5|v|1|zwart,marine,kameel,ruit grijs,wit
jas|motorjas|Toerental motorjas met beschermers|atleet|Z|8|motorjas|4|n|2|zwart,zwart/rood,bruin vintage,wit/blauw
jas|parka|Parka met bontrand|patser|Z|9|parka|4|n|1|zwart,marine,olijf,rood
jas|tweed|Tweed colbert met elleboogstukken|oud|Z|10|colbert|3|n|1|tweed bruin,tweed groen,visgraat grijs
jas|beschermpak|Schoonschip beschermpak met capuchon|werk|E|13|beschermpak|1|n|2|wit
jas|smoking|Smoking met satijnen revers van Maison Lupo|zaken|E|16|colbert|3|n|1|zwart,nachtblauw,wit
handen|wanten|Gebreide wanten|grijs|G|0|want|5|n|1|antraciet,rood,marine,mosterd,noors patroon
handen|wegwerp|Wegwerphandschoenen|werk|G|1|handschoen|3|n|1|blauw,wit,zwart
handen|motorhand|Toerental motorhandschoenen|atleet|O|6|handschoen|3|n|1|zwart,bruin,zwart/rood
handen|satijnhand|Lange satijnen handschoenen|nacht|E|15|handschoen-lang|3|v|2|zwart,wit,bordeaux
pols|kralen|Kralenarmbandjes|vechter|G|0|band|6|n|1|zwart,houtkleur,turquoise,wit/goud,regenboog,tijgeroog
pols|schakelarm|Gouden schakelarmband|patser|O|6|band|2|n|1|goud,rosé
pols|damesgoud|Klein gouden horloge van Tijdgenoot|oud|Z|9|horloge|3|v|1|goud,staal,goud/staal
pols|openwerk|Tijdgenoot met open uurwerk|zaken|L|19|horloge|1|n|1|platina
ring|cocktail|Cocktailring met grote steen|nacht|O|6|ring|4|v|1|robijn,smaragd,saffier,onyx
ring|peetvader|Zegelring van de Peetvader|patser|L|19|ring|1|n|1|goud met onyx
tas|heuptas|Kade 13 schoudertasje|vechter|G|0|heuptas|6|n|1|zwart,camouflage,reflecterend zilver,kaki,wit,rood nylon
tas|rugzak|Zwarte rugzak zonder opdruk|grijs|G|0|rugzak|5|n|1|zwart,antraciet,marine,olijf,kameel
tas|sporttas|Polderpijl sporttas|atleet|G|1|sporttas|5|n|1|zwart/wit,marine/rood,grijs,signaaloranje,flessengroen
tas|gereedschap|Grachtwerk gereedschapsriem|werk|G|1|gereedschapsriem|3|n|2|bruin leer,zwart canvas,kaki
tas|bezorgbox|Snelbord bezorgrugzak|werk|G|2|bezorgbox|3|n|1|mosterd/donkerblauw,wit,zwart zonder opdruk
tas|shopper|Canvas shopper van Ter Hoeve|oud|O|3|shopper|4|v|2|naturel,marine,flessengroen,streep marine/wit
tas|clutch|Avondtasje aan een kettinkje|nacht|O|5|clutch|6|v|2|zwart lak,zilver glitter,bordeaux fluweel,goud,roze satijn,slangenleer
tas|dijtas|IJzerkop dijtas|tac|O|6|dijtas|3|n|2|zwart,coyote,camouflage
tas|slingtas|Nachtwacht slingtas met één band|dief|Z|7|heuptas|2|n|1|zwart,antraciet
tas|koffer|Aktekoffer met cijferslot|zaken|Z|11|koffer|3|n|2|zwart leer,aluminium,cognac
tas|handtas|Handtas met CB-monogram van Casa Bruno|patser|E|13|handtas|4|v|2|monogram bruin,monogram zwart,lak wit,krokoprint groen
tas|weekendtas|Weekendtas van Dukaat, rits half open|patser|L|19|sporttas|1|n|1|zwart leer met briefjes
broek|legging|Legging|atleet|G|0|legging|6|v|1|zwart,grijs,marine,bordeaux,camouflage,olijf
broek|zwemshort|Zwembroek tot de knie|atleet|G|0|zwemshort|6|n|2|marine,rood,palmprint,zwart,turquoise,oranje
broek|plooirok|Geruite plooirok|oud|O|3|rok-plooi|4|v|1|ruit groen/marine,ruit rood/zwart,effen marine,grijs
broek|stretch|Zwarte stretchbroek|dief|O|4|skinny|2|n|1|zwart,antraciet
broek|kokerrok|Kokerrok|zaken|O|4|rok-koker|5|v|1|zwart,marine,antraciet,kameel,krijtstreep
broek|minirok|Leren minirok|nacht|O|5|rok-mini|3|v|2|zwart,bordeaux,bruin
broek|wijd|Wijde broek met hoge taille|nacht|Z|8|wijd|5|n|1|zwart,room,kameel,krijtstreep,satijn groen
broek|motorbroek|Toerental motorbroek met kniestukken|atleet|Z|10|skinny|2|n|1|zwart,zwart/rood
schoenen|regenlaars|Regenlaarzen|werk|G|0|regenlaars|5|n|1|groen,zwart,geel,marine,bloemprint
schoenen|klompen|Klompen|werk|G|1|klomp|3|n|2|geel,oranje beschilderd,wit
schoenen|grof|Grove sneakers|vechter|O|3|sneaker-grof|5|n|1|wit/grijs,zwart,room/groen,wit/rood,zilver
schoenen|bootschoen|Bootschoenen|oud|O|4|net|4|n|1|bruin,marine,cognac,wit
schoenen|enkellaars|Enkellaarsjes met blokhak|zaken|O|5|laars-hak|4|v|1|zwart,cognac,suède kameel,bordeaux
schoenen|kniehoog|Laarzen tot de knie|nacht|Z|9|laars-hoog|4|v|1|zwart leer,zwart lak,bruin suède,wit
schoenen|motorlaars|Toerental motorlaarzen|atleet|Z|11|kist|2|n|1|zwart,bruin
schoenen|ruiter|Ruiterlaarzen van Ter Hoeve|oud|E|15|laars-hoog|3|n|1|cognac,zwart,donkerbruin
jas|winterwerk|Grachtwerk winterwerkjas|werk|Z|7|jack|3|n|1|oranje/grijs,marine,zwart
schoenen|gwkisten|Grachtwerk kisten|werk|Z|8|kist|3|n|1|bruin,zwart,geel
hoofd|gwhelm|Grachtwerk veiligheidshelm met vizier|werk|Z|9|bouwhelm|3|n|1|wit,oranje,mat zwart
jas|kadedons|Kade 13 donsjack|vechter|Z|8|donsjas|4|n|1|zwart,geel/zwart,rood,camouflage
schoenen|kadehoog|Kade 13 grove sneakers, hoog|vechter|Z|9|sneaker-grof|4|n|1|zwart/geel,wit,rood,zilver
bovenlijf|kampioen|Polderpijl kampioensjack|atleet|E|13|tracktop|3|n|1|marine/oranje,zwart/goud,wit/rood
`.trim().split('\n').map(r=>{const [plek,id,naam,st,rar,rang,snit,v,voor,pakket,kl]=r.split('|');
  return {plek,id,naam,st,rar,rang:+rang,snit,var:+v,voor,pakket:+pakket,kleuren:kl?kl.split(','):null}});

/* ---------- effecten per stuk (generator) ---------- */
const waarde=fx=>Object.entries(fx).reduce((s,[k,v])=>s+v*W[k],0);
const BIJ={grijs:'cd',atleet:'cd',patser:'en',zaken:'cd',tac:'en',nacht:'ink',dief:'vl',vechter:'vl',werk:'xp',oud:'xp'};  // klein derde voordeel
function doelNetto(o){return RAR[o.rar].net*(1+.4*(BEDEKT[o.snit]||[]).length)}
// hoeveel punten twee voordelen van de stijl hooguit halen (kans telt voor 1)
const maxPt=(st,ks)=>ks.reduce((s,k)=>s+(k==='kans'?1:HALF[k])*W[k],0);
function maxVoordelen(o){const S=ST[o.st],T=doelNetto(o),ks=S.pr.map(p=>p[0]),ndMin=W[S.nd];
  if(EEN_VOORDEEL.has(o.plek)&&'GO'.includes(o.rar)){const k=ks.find(k=>k!=='kans')||ks[0];return maxPt(S,[k])-ndMin>=T-.4?1:2}
  return ('EL'.includes(o.rar)||BEDEKT[o.snit]||maxPt(S,ks)-ndMin<T+.4)?3:2}
// zoekt de combinatie die het dichtst bij de doelwaarde ligt, met de verhouding van de stijl en zo weinig mogelijk voordelen
function maakFx(o,i){const S=ST[o.st],R=RAR[o.rar],T=doelNetto(o),maxV=maxVoordelen(o);
  let pr=S.pr.map(x=>x.slice());if(i%2)pr=[[pr[0][0],pr[1][1]],[pr[1][0],pr[0][1]]];
  if(maxV===1){const k=pr.map(p=>p[0]).find(k=>k!=='kans')||pr[0][0];pr=[[k,1]]}
  const ks=pr.map(p=>p[0]);if(maxV===3&&!ks.includes(BIJ[o.st]))ks.push(BIJ[o.st]);
  const ndBasis=Math.min(CAP_ST[S.nd],Math.max(1,Math.round((T/(1-R.nd)-T)/W[S.nd])));let best=null;
  const rng=k=>{const a=[];for(let v=0;v<=(k==='kans'?1:HALF[k]);v++)a.push(v);return a};
  const rec=(j,cur)=>{if(j<ks.length){for(const v of rng(ks[j]))rec(j+1,Object.assign({},cur,{[ks[j]]:v}));return}
    const n=Object.values(cur).filter(v=>v>0).length;if(n<1||n>maxV)return;if(ks[0]&&!cur[ks[0]]&&ks[0]!=='kans')return;
    for(let nd=Math.max(1,ndBasis-1);nd<=Math.min(CAP_ST[S.nd],ndBasis+1);nd++){
      const fx={};Object.entries(cur).forEach(([k,v])=>{if(v>0)fx[k]=v});fx[S.nd]=-nd;
      const br=Object.entries(fx).filter(([,v])=>v>0).reduce((s,[k,v])=>s+v*W[k],0)||1;
      let afw=0;pr.forEach(([k,a])=>{afw+=Math.abs((fx[k]>0?fx[k]*W[k]:0)/br-a)});
      const kost=Math.abs(waarde(fx)-T)*6+afw+(n-1)*.3+(cur[BIJ[o.st]]&&!pr.some(p=>p[0]===BIJ[o.st])?1.5:0)+Math.abs(nd-ndBasis)*.4;
      if(!best||kost<best.k)best={k:kost,fx}}};
  rec(0,{});return best.fx}
// vaste uitzonderingen na de generator (advies 05 §5 en wat de balans hieronder vond)
// bedekkers worden gekozen om hun uitstraling en set (de overall telt als 3 Dievenpak-stukken), niet om hun punten
const UITZ={nachtwacht:{kans:1,heat:5,vl:10,xp:-3},skimask:{kans:1,heat:5,vl:6,xp:-2}};
L.forEach((o,i)=>{o.fx=UITZ[o.id]||maakFx(o,i);o.netto=Math.round(waarde(o.fx)*100)/100;
  o.prijs=RAR[o.rar].f?rond(RAR[o.rar].f*I(o.rang)):null});

/* ---------- telling van een outfit ---------- */
const zacht=(a,p)=>Math.min(p,a<=p/2?a:p/2+(a-p/2)/2);
function zichtbaar(stukken){const weg=new Set();stukken.forEach(o=>(BEDEKT[o.snit]||[]).forEach(p=>weg.add(p)));return stukken.filter(o=>!weg.has(o.plek))}
function uitstraling(stukken){const n={};stukken.forEach(o=>{const u=ST[o.st].uit;n[u]=(n[u]||0)+(TELT_ALS[o.id]||1)});
  const r=Object.entries(n).sort((a,b)=>b[1]-a[1]);if(!r.length||r[0][1]<4||(r[1]&&r[1][1]===r[0][1]))return null;return r[0][0]}
function totaal(alle,soort){const stukken=zichtbaar(alle.filter(Boolean)),plus={},min={};
  const add=fx=>Object.entries(fx||{}).forEach(([k,v])=>{if(v>0)plus[k]=(plus[k]||0)+v;else min[k]=(min[k]||0)-v});
  stukken.forEach(o=>add(o.fx));const n={};stukken.forEach(o=>{n[o.st]=(n[o.st]||0)+(TELT_ALS[o.id]||1)});
  Object.entries(n).forEach(([st,c])=>{if(c>=5)add(ST[st].set5);else if(c>=3)add(ST[st].set3)});
  const eff={};Object.keys(W).forEach(k=>{eff[k]=Math.max(-CAP_ST[k],Math.min(CAP_ST[k],zacht(plus[k]||0,CAP_ST[k])-Math.min(CAP_ST[k],min[k]||0)))});
  const u=uitstraling(stukken);let past=0;
  if(u&&soort){past=UITSTRALING[u].past.includes(soort)?1:UITSTRALING[u].niet.includes(soort)?-1:0;
    Object.entries(UIT_FX).forEach(([k,v])=>{eff[k]+=past*v})}
  Object.keys(eff).forEach(k=>{eff[k]=Math.max(-CAP[k],Math.min(CAP[k],eff[k]))});
  return {plus,min,eff,uit:u,past}}

/* ---------- doelen en zoeken ---------- */
const KLUS=['straat','kraak','geweld','fraude','smokkel','invloed'];
const DOEL={};KLUS.forEach(s=>{DOEL[s]={soort:s,w:Object.assign({},W,{ink:.15})}});
DOEL.vlucht={soort:null,w:Object.assign({},W,{vl:1.2,heat:1.2,ink:.15})};
DOEL.leren={soort:null,w:Object.assign({},W,{xp:2.4,ink:.15})};
DOEL.zaken={soort:null,w:Object.assign({},W,{ink:2.4,kans:.5,buit:.3,vl:.1,heat:.1})};
const score=(t,d)=>Object.entries(t.eff).reduce((s,[k,v])=>s+v*DOEL[d].w[k],0);
const sc=(cur,d)=>score(totaal(cur,DOEL[d].soort),d);
let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
function klim(cur,f,perSlot,vast){let v=f(cur),beter=true;
  while(beter){beter=false;for(let i=0;i<cur.length;i++){if(i===vast)continue;for(const o of perSlot[i]){if(o===cur[i])continue;const t=cur.slice();t[i]=o;const w=f(t);if(w>v+1e-9){v=w;cur=t;beter=true}}}}
  return {v,cur}}
function besteVoor(f,perSlot,starts){let b=null;for(let s=0;s<starts;s++){const st=perSlot.map(a=>a[Math.floor(rnd()*a.length)]);const r=klim(st,f,perSlot);if(!b||r.v>b.v)b=r}return b}
const plekken=(filter)=>SLOTS.map(sl=>[null].concat(L.filter(o=>o.plek===sl&&filter(o))));   // null = plek leeg

const ALLE=plekken(()=>true);
const best={};Object.keys(DOEL).forEach(d=>{best[d]=besteVoor(c=>sc(c,d),ALLE,40)});

// 1. alleskunner: de outfit met het hoogste minimum over de zes klussoorten, gemeten tegen het beste per soort
const alles=besteVoor(c=>Math.min(...KLUS.map(d=>sc(c,d)/best[d].v)),ALLE,40);
const allesPer=Object.fromEntries(KLUS.map(d=>[d,Math.round(sc(alles.cur,d)/best[d].v*100)]));
// 2. per zeldzaamheid: beste met alleen stukken tot en met die zeldzaamheid (gemiddeld over de klussoorten)
const ORDE='GOZEL';
const perRar={};for(const r of ORDE){const ps=plekken(o=>ORDE.indexOf(o.rar)<=ORDE.indexOf(r));
  perRar[r]=Math.round(KLUS.reduce((s,d)=>s+besteVoor(c=>sc(c,d),ps,12).v/best[d].v,0)/KLUS.length*100)}
// 3. dode stukken: per rangband het beste per doel; een stuk is dood als het in geen enkel doel binnen 5% komt
const BAND=[2,5,9,14,19],bandBest={},dood=[];
BAND.forEach(R=>{const ps=plekken(o=>o.rang<=R);bandBest[R]={ps,b:{}};Object.keys(DOEL).forEach(d=>{bandBest[R].b[d]=besteVoor(c=>sc(c,d),ps,10)})});
L.forEach(o=>{const R=BAND.find(R=>o.rang<=R),{ps,b}=bandBest[R],i=SLOTS.indexOf(o.plek);let top=0,waar='';
  Object.keys(DOEL).forEach(d=>{const st=b[d].cur.slice();st[i]=o;const r=klim(st,c=>sc(c,d),ps,i).v/b[d].v;if(r>top){top=r;waar=d}});
  o.top=Math.round(top*1000)/10;o.topDoel=waar;if(top<.95)dood.push(o)});
// 4. losse controles
const fouten=[];
L.forEach(o=>{const neg=Object.values(o.fx).filter(v=>v<0).length,pos=Object.values(o.fx).filter(v=>v>0).length;
  if(neg!==1)fouten.push(`${o.naam}: ${neg} nadelen`);if(pos<1||pos>maxVoordelen(o))fouten.push(`${o.naam}: ${pos} voordelen`);
  Object.entries(o.fx).forEach(([k,v])=>{if(v>HALF[k])fouten.push(`${o.naam}: ${NAAM[k]} ${v} boven half plafond`)});
  if(!UITZ[o.id]&&Math.abs(o.netto-doelNetto(o))>.6)fouten.push(`${o.naam}: netto ${o.netto}, doel ${doelNetto(o)}`)});
const ids=new Set();L.forEach(o=>{if(ids.has(o.id))fouten.push('dubbel id '+o.id);ids.add(o.id)});
const alleskunnerMin=Math.min(...Object.values(allesPer));
if(alleskunnerMin>85)fouten.push(`alleskunner haalt ${alleskunnerMin}% bij alle zes klussoorten (grens 85%)`);
if(perRar.G<55)fouten.push(`alleen Gewoon haalt ${perRar.G}% (grens 55%)`);
if(perRar.O<75)fouten.push(`tot en met Ongewoon haalt ${perRar.O}% (grens 75%)`);
if(dood.length>4)fouten.push(`${dood.length} stukken komen in geen doel binnen 5% (grens 4)`);

/* ---------- uitvoer ---------- */
const fxTxt=fx=>Object.entries(fx).filter(([,v])=>v>0).map(([k,v])=>(k==='cd'||k==='heat'?'−':'+')+v+(k==='kans'?' ':'% ')+NAAM[k]).join(', ');
const ndTxt=fx=>Object.entries(fx).filter(([,v])=>v<0).map(([k,v])=>(k==='cd'||k==='heat'?'+':'−')+(-v)+(k==='kans'?' ':'% ')+NAAM[k]).join(', ');
const eur=p=>p==null?'verdienen':'€ '+p.toLocaleString('nl-NL');
const r1=v=>Math.round(v*10)/10,effTxt=e=>Object.entries(e).filter(([,v])=>Math.abs(v)>.05).map(([k,v])=>NAAM[k]+' '+(v>0?'+':'')+r1(v)).join(', ');
let md='# Kledingcatalogus (gemaakt door `node catalogus.js`, niet met de hand bewerken)\n\n';
md+='Positief is altijd goed voor de speler. Bonus en nadeel zoals de speler ze leest. Pakket 1 = lancering, 2 = eerste update.\n\n';
md+='| # | Plek | Stuk | Stijl | Zeldz. | Rang | Prijs | Bonus | Nadeel | Netto | Snit | Kl. | Pakket |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|\n';
L.forEach((o,i)=>{md+=`| ${i+1} | ${o.plek} | ${o.naam} | ${ST[o.st].n} | ${RAR[o.rar].n} | ${o.rang} | ${eur(o.prijs)} | ${fxTxt(o.fx)} | ${ndTxt(o.fx)} | ${o.netto} | ${o.snit} | ${o.var} | ${o.pakket} |\n`});
const tel=(f,k)=>{const t={};L.filter(f).forEach(o=>{t[o[k]]=(t[o[k]]||0)+1});return t};
const pk=p=>L.filter(o=>o.pakket<=p);
md+=`\n## Aantallen\n\n- Lancering: ${pk(1).length} stukken, ${pk(1).reduce((s,o)=>s+o.var,0)} kleurvarianten, ${new Set(pk(1).map(o=>o.snit)).size} snitten.\n`;
md+=`- Na de eerste update: ${L.length} stukken, ${L.reduce((s,o)=>s+o.var,0)} kleurvarianten, ${new Set(L.map(o=>o.snit)).size} snitten.\n`;
md+=`- Per plek: ${JSON.stringify(tel(()=>1,'plek'))}\n- Per zeldzaamheid: ${JSON.stringify(tel(()=>1,'rar'))}\n- Per stijl: ${JSON.stringify(tel(()=>1,'st'))}\n`;
md+=`- Per rangband: 0-2 ${L.filter(o=>o.rang<=2).length}, 3-5 ${L.filter(o=>o.rang>=3&&o.rang<=5).length}, 6-9 ${L.filter(o=>o.rang>=6&&o.rang<=9).length}, 10-14 ${L.filter(o=>o.rang>=10&&o.rang<=14).length}, 15-19 ${L.filter(o=>o.rang>=15).length}\n`;
md+='\n## Balans\n\nBeste outfit per doel (zoeken met 40 starts, daarna per plek het beste stuk tot niets meer verbetert):\n\n| Doel | Score | Uitstraling | Effect na plafond | Outfit |\n|---|---|---|---|---|\n';
Object.keys(DOEL).forEach(d=>{const t=totaal(best[d].cur,DOEL[d].soort);md+=`| ${d} | ${r1(best[d].v)} | ${t.uit||'geen'}${t.past?(t.past>0?' (past)':' (past niet)'):''} | ${effTxt(t.eff)} | ${best[d].cur.filter(Boolean).map(o=>o.naam).join(' · ')} |\n`});
md+=`\nAlleskunner over de zes klussoorten (hoogste minimum): ${KLUS.map(d=>d+' '+allesPer[d]+'%').join(', ')}. Grens: niet overal boven 85%.\n`;
md+=`\nBeste outfit met alleen stukken tot en met (gemiddeld over de klussoorten, in % van het beste): ${[...ORDE].map(r=>RAR[r].n+' '+perRar[r]+'%').join(', ')}.\n`;
md+=`\nStukken die in hun rangband bij geen enkel doel binnen 5% van het beste komen: ${dood.length?dood.map(o=>`${o.naam} (${o.top}% bij ${o.topDoel})`).join(', '):'geen'}.\n`;
md+=`\nControles: ${fouten.length?fouten.join('; '):'alles in orde'}.\n`;
fs.writeFileSync(path.join(__dirname,'catalogus.md'),md);
fs.writeFileSync(path.join(__dirname,'catalogus.json'),JSON.stringify({versie:2,gewicht:W,plafond:CAP,plafondStukken:CAP_ST,uitstralingEffect:UIT_FX,
  zeldzaamheid:RAR,stijlen:ST,uitstraling:UITSTRALING,plekken:SLOTS,bedekt:BEDEKT,teltAls:TELT_ALS,
  prijs:'f[zeldzaamheid] × 10.000 × 1,3^rang, afgerond',
  stukken:L.map(({plek,id,naam,st,rar,rang,snit,var:v,voor,pakket,kleuren,fx,prijs})=>({plek,id,naam,st,rar,rang,snit,varianten:v,kleuren,voor,pakket,fx,prijs}))},null,1));
console.log(md.split('## Aantallen')[1]);
if(fouten.length)process.exitCode=1;
