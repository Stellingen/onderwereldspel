/*
 * gedeeld/persoon/catalogus.js (M3-01; garderobe van één man sinds 18 december, PC2, zie docs/revamp/bouw/garderobe.md)
 * De kledingcatalogus: de garderobe van één man in drie lagen (straat, midden, top) met de effectregels van ontwerp 06 v2
 * §6.2 tot §6.6 en bespreking 06 §4 tot §6. Vertrekpunt: docs/revamp/ontwerp/proef-persoon/catalogus.js (de 184 stukken met
 * pakket 1, effecten uit de generator daar); merk Nachtwacht heet Nachtuil (D87).
 *
 * Geeft:
 *   Catalogus.ALLE, ALLE_PER_ID                 elk ontworpen stuk, ook als de snit nog niet getekend is
 *   Catalogus.STUKKEN, PER_ID                   alleen wat klaar is (getekend en op een plek die de kast kent): winkel, kast, tekenaar
 *   Catalogus.GETEKEND, PLEKKEN_KLAAR, LAGEN, PLEKKEN, STIJLEN, ZELDZAAMHEID, PLAFOND, ...   de vaste tabellen (bevroren)
 *   Catalogus.fx(aan, soort)        effecten van wat je draagt voor een klussoort, met alle plafonds (ook op de server)
 *   Catalogus.stukken(p, aan, o)    tekenregels voor `Persoon.spec` (kleuren alleen uit de paletten van het model)
 *   Catalogus.controle()            controle van de gegevens; [] als alles klopt
 * en zet `Persoon.fx` en `Persoon.stukken` op het personagemodel.
 *
 * Leden krijgen nooit meer effect: `fx` kent geen lidmaatschap. Lidmaatschap geeft alleen outfitplaatsen (`outfitPlaatsen`).
 * Bedragen in CENTEN (zoals gedeeld/regels/eenheden.js). Draait in Node (require) en in de browser (OW.Catalogus); geen DOM.
 * `node gedeeld/persoon/catalogus.js` schrijft catalogus.json naast dit bestand en eindigt met code 1 als de controle faalt.
 *
 * Effecten (positief is altijd goed voor de speler; "heat 5" = 5% minder hitte, "cd 5" = 5% kortere wachttijd):
 *   kans procentpunt slaagkans · buit % meer buit · ink % meer inkomen uit zaken · xp % meer XP
 *   en % snellere aanvulling energie · cd % kortere wachttijd · vl % makkelijker vluchten · heat % minder hitte
 */
(function (wortel, maak) {
  'use strict';
  const node = typeof module === 'object' && module && module.exports && typeof require === 'function';
  const Persoon = node ? require('./persoon.js') : wortel.OW.Persoon;
  const eenheden = node ? require('../regels/eenheden.js') : wortel.OW.regels.eenheden;
  const lid = node ? require('../regels/lid.js') : wortel.OW.regels.lid;
  const mod = maak(Persoon, eenheden, lid);
  if (node) module.exports = mod;
  else (wortel.OW = wortel.OW || {}).Catalogus = mod;
})(typeof globalThis === 'object' ? globalThis : this, function (Persoon, eenheden, lid) {
  'use strict';

  /* ---------------------------------------------------------------- regels ---- */
  const VERSIE = 1;
  const EFFECTEN = ['kans', 'buit', 'ink', 'xp', 'en', 'cd', 'vl', 'heat'];
  const EFFECT_NAAM = { kans: 'kans', buit: 'buit', ink: 'inkomen', xp: 'XP', en: 'energie', cd: 'wachttijd', vl: 'vluchten', heat: 'hitte' };
  // Plafond totaal (01 v2, FEITEN §8), het deel voor stukken en sets, en de uitstraling (±2 kans, ±5% hitte).
  const PLAFOND = { kans: 4, buit: 12, ink: 12, xp: 10, en: 10, cd: 10, vl: 20, heat: 15 };
  const PLAFOND_STUKKEN = { kans: 2, buit: 12, ink: 12, xp: 10, en: 10, cd: 10, vl: 20, heat: 10 };
  const UITSTRALING_FX = { kans: 2, heat: 5 };
  // Eén stuk geeft per effect hooguit de helft van het stukkenplafond (06 §6.4, FEITEN §8 "per stuk hooguit").
  const PER_STUK = { kans: 1, buit: 6, ink: 6, xp: 5, en: 5, cd: 5, vl: 10, heat: 5 };
  // Speelwaarde per eenheid, alleen voor de balans en nooit in beeld (06 §6.4; middenweg uit bespreking 06 §5 punt 3 tussen
  // de oude punten en de meting van advies 09 §3.2, waarin energie en XP te goedkoop en vluchten te duur waren).
  const GEWICHT = { kans: 2.5, buit: 1, ink: 0.6, xp: 1.2, en: 1.5, cd: 0.5, vl: 0.3, heat: 0.4 };

  // Zeldzaamheid: netto punten, nadeel als deel van de bruto waarde, prijsfactor f, rangband (FEITEN §8, 06 §6.4 en §6.5).
  const ZELDZAAMHEID = {
    G: { naam: 'Gewoon', netto: 2, nadeelDeel: 0.30, f: 0.02, rang: [0, 2], rand: 'grijs' },
    O: { naam: 'Ongewoon', netto: 2.75, nadeelDeel: 0.36, f: 0.06, rang: [2, 6], rand: 'groen' },
    Z: { naam: 'Zeldzaam', netto: 3.5, nadeelDeel: 0.42, f: 0.16, rang: [7, 11], rand: 'blauw' },
    E: { naam: 'Episch', netto: 4.25, nadeelDeel: 0.48, f: 0.45, rang: [12, 16], rand: 'paars' },
    L: { naam: 'Legendarisch', netto: 5, nadeelDeel: 0.52, f: null, rang: [16, 19], rand: 'goud' },
  };
  const ZELDZAAMHEID_ORDE = ['G', 'O', 'Z', 'E', 'L'];

  // 18 dec: mond (grill, los van de zonnebril), overjas (lange jas over colbert of jack) en riem erbij.
  const PLEKKEN = ['hoofd', 'gezicht', 'mond', 'oor', 'nek', 'bovenlijf', 'jas', 'overjas', 'handen', 'pols', 'ring', 'riem', 'tas', 'broek', 'schoenen'];
  // Plekken die de kast en de tekenlijst al kennen. Een stuk op een andere plek ligt nog nergens (PC4 zet ze aan).
  const PLEKKEN_KLAAR = ['hoofd', 'gezicht', 'oor', 'nek', 'bovenlijf', 'jas', 'handen', 'pols', 'ring', 'tas', 'broek', 'schoenen'];
  // Plekken die je bij "uiterlijk los van effect" mag verbergen (06 §6.7).
  const VERBERGBAAR = ['hoofd', 'gezicht', 'mond', 'oor', 'nek', 'overjas', 'handen', 'pols', 'ring', 'riem', 'tas'];
  // Drie lagen die bij de rang horen (besluit eigenaar 18 dec). De laag volgt uit de zeldzaamheid en dus uit de rangband.
  const LAGEN = {
    straat: { naam: 'Straat', zeld: ['G', 'O'], rang: [0, 6] },
    midden: { naam: 'Midden', zeld: ['Z'], rang: [7, 11] },
    top: { naam: 'Top', zeld: ['E', 'L'], rang: [12, 19] },
  };
  const laagVan = (z) => Object.keys(LAGEN).find((l) => LAGEN[l].zeld.includes(z)) || null;
  const KLUSSOORTEN = ['straat', 'kraak', 'geweld', 'fraude', 'smokkel', 'invloed'];

  // Uitstraling per klussoort (06 §6.3).
  const UITSTRALING = {
    onopvallend: { naam: 'Onopvallend', past: ['kraak'], niet: ['geweld'] },
    snel: { naam: 'Snel', past: ['straat', 'smokkel'], niet: ['fraude', 'invloed'] },
    intimiderend: { naam: 'Intimiderend', past: ['geweld'], niet: ['kraak', 'smokkel'] },
    chic: { naam: 'Chic', past: ['fraude', 'invloed'], niet: ['straat'] },
  };

  // Stijlen: voordelen, themanadeel met reden (in de kast), uitstraling, verzonnen merken, sets bij 3 en 5 stukken (06 §6.4).
  const STIJLEN = {
    grijs: { naam: 'Grijze muis', merken: ['Stille Willem'], voordelen: ['heat', 'kans'], nadeel: 'buit', uit: 'onopvallend',
      reden: 'Niemand let op je, maar je neemt ook weinig mee.', set3: { heat: 3, buit: -2 }, set5: { heat: 5, kans: 1, buit: -4 } },
    atleet: { naam: 'Atleet', merken: ['Kwiek', 'Zwaluw', 'Polderpijl', 'Toerental'], voordelen: ['vl', 'en'], nadeel: 'buit', uit: 'snel',
      reden: 'Je reist licht: minder buit.', set3: { vl: 5, buit: -2 }, set5: { vl: 8, en: 2, buit: -4 } },
    patser: { naam: 'Patser', merken: ['Casa Bruno', 'Asfalt', 'Dukaat'], voordelen: ['buit', 'ink'], nadeel: 'heat', uit: 'intimiderend',
      reden: 'Je valt op.', set3: { buit: 2, heat: -3 }, set5: { buit: 3, ink: 3, heat: -6 } },
    zaken: { naam: 'Zakenman', merken: ['Maison Lupo', 'Tijdgenoot'], voordelen: ['ink', 'xp'], nadeel: 'vl', uit: 'chic',
      reden: 'Op nette schoenen ren je niet hard.', set3: { ink: 2, vl: -5 }, set5: { ink: 3, xp: 2, vl: -8 } },
    tac: { naam: 'Tactisch', merken: ['IJzerkop'], voordelen: ['kans', 'vl'], nadeel: 'heat', uit: 'intimiderend',
      reden: 'Legerkleren vallen op.', set3: { vl: 4, heat: -3 }, set5: { kans: 1, vl: 6, heat: -6 } },
    nacht: { naam: 'Nachtvlinder', merken: ['Fluweel & Zn'], voordelen: ['cd', 'xp'], nadeel: 'en', uit: 'chic',
      reden: 'Lange nachten.', set3: { cd: 2, en: -2 }, set5: { cd: 3, xp: 2, en: -4 } },
    dief: { naam: 'Dievenpak', merken: ['Nachtuil'], voordelen: ['kans', 'heat'], nadeel: 'xp', uit: 'onopvallend',
      reden: 'Wie niet gezien wordt, leert weinig.', set3: { heat: 3, xp: -2 }, set5: { kans: 1, heat: 4, xp: -4 } },
    vechter: { naam: 'Straatvechter', merken: ['Kade 13'], voordelen: ['en', 'buit'], nadeel: 'heat', uit: 'intimiderend',
      reden: 'Je zoekt het op.', set3: { en: 2, heat: -3 }, set5: { en: 3, buit: 2, heat: -6 } },
    werk: { naam: 'Werkvolk', merken: ['Grachtwerk', 'Snelbord', 'Uitkijk', 'Schoonschip'], voordelen: ['cd', 'buit'], nadeel: 'vl', uit: 'onopvallend',
      reden: 'Werkschoenen.', set3: { cd: 2, vl: -4 }, set5: { cd: 3, buit: 2, vl: -8 } },
    oud: { naam: 'Oud geld', merken: ['Ter Hoeve'], voordelen: ['ink', 'heat'], nadeel: 'buit', uit: 'chic',
      reden: 'Je maakt je handen niet vuil.', set3: { ink: 2, buit: -2 }, set5: { ink: 3, heat: 3, buit: -4 } },
  };

  // Snitten die andere plekken bedekken: wat eronder zit telt niet, ook niet voor set en uitstraling (06 §6.2).
  const BEDEKT = { skimasker: ['gezicht', 'oor'] };
  // Een stuk dat voor set en uitstraling als meer stukken telt (06 §6.4). Sinds 18 dec geen (de Dievenoverall is weg).
  const TELT_ALS = {};
  // Waar de tas zit (06 §6.1), per snit.
  const TAS_PLEK = { rugzak: 'rug', heuptas: 'borst', sporttas: 'hand', aktetas: 'hand' };

  // Winkels in het klikspel (FEITEN §7.5, D93). Samen verkopen ze elk stuk met effect behalve Legendarisch.
  const WINKELS = {
    'lange-markt': { naam: 'Lange Markt', stad: 'Dijkmarkt', past: (s) => (s.zeldzaamheid === 'G' || s.zeldzaamheid === 'O') && s.rang <= 5 },
    schapenstraat: { naam: 'Schapenstraat', stad: 'Maatwerk', past: (s) => (s.zeldzaamheid === 'O' && s.rang >= 3 && s.rang <= 6) || s.zeldzaamheid === 'Z' },
    lindenstraat: { naam: 'Lindenstraat', stad: 'Boetiek Van Lennep', past: (s) => s.zeldzaamheid === 'E' },
  };
  // Legendarisch: alleen verdienen, elk met een route in het klikspel (06 §6.6, advies 08 §3.5).
  const VERDIENEN = {
    meesterhand: 'Haal 5 sterren op alle kraakklussen.',
    lupohoed: 'Haal de hoogste reputatie bij Madame Lin.',
    iced: 'Haal met je familie 8 keer de wijkenstrijd binnen.',
    kroko: 'Haal 10 keer de topklus van de week.',
    kasjmier: 'Speel een reeks van 90 dagen.',
    lupoloafer: 'Haal de hoogste reputatie bij alle drie de opdrachtgevers.',
    diagrill: 'Haal 30 van de 40 prestaties.',
    icedw: 'Haal Peetvader stap 5.',
    zwartdiamant: 'Maak je autoverzameling compleet.',
    peetvader: 'Seizoensbeloning, elk seizoen opnieuw te halen.',
    openwerk: 'Seizoensbeloning, elk seizoen opnieuw te halen.',
    weekendtas: 'Seizoensbeloning, elk seizoen opnieuw te halen.',
  };

  /* ---------------------------------------------------------------- standaardeffecten ----
     Per stijl en zeldzaamheid het effect van een gewoon stuk (de twee voordelen van de stijl, het nadeel van de stijl). Een
     rij met `=` neemt dit over; een rij met eigen effecten wijkt bewust af. Duurder is sterker in de voordelen van de stijl
     en zwaarder in het nadeel, nooit beter in alles (controle: geen stuk overtreft een ander op dezelfde plek in elk effect). */
  const STANDAARD = {
    grijs: { G: 'heat:4,kans:1,buit:-2', O: 'heat:3,kans:1,buit:-1', Z: 'heat:5,kans:1,cd:4,buit:-3', E: 'heat:5,kans:1,cd:5,buit:-3' },
    atleet: { G: 'vl:5,en:1,buit:-1', O: 'vl:6,en:2,buit:-2', Z: 'vl:10,en:3,buit:-4', E: 'vl:9,en:3,buit:-3' },
    patser: { G: 'buit:1,ink:3,heat:-2', O: 'buit:2,ink:4,heat:-4', Z: 'buit:3,ink:5,heat:-6', E: 'buit:6,ink:3,heat:-9', L: 'buit:6,ink:5,heat:-10' },
    zaken: { G: 'ink:3,xp:1,vl:-3', O: 'ink:3,xp:2,vl:-5', Z: 'ink:6,xp:2,vl:-8', E: 'ink:6,xp:4,vl:-14', L: 'ink:6,xp:4,cd:4,vl:-18' },
    tac: { G: 'kans:1,vl:2,heat:-2', O: 'kans:1,vl:6,heat:-4', Z: 'kans:1,vl:10,heat:-5', E: 'kans:1,vl:9,en:2,heat:-10' },
    nacht: { G: 'cd:4,xp:1,en:-1', O: 'cd:4,xp:2,en:-1', Z: 'cd:1,xp:5,en:-2', E: 'cd:5,xp:4,en:-2' },
    dief: { G: 'kans:1,heat:5,xp:-2', O: 'kans:1,heat:4,xp:-1', Z: 'kans:1,heat:5,vl:8,xp:-3', E: 'kans:1,heat:5,en:2,xp:-3' },
    vechter: { G: 'en:1,buit:1,heat:-1', O: 'en:2,buit:1,heat:-3', Z: 'en:2,buit:3,heat:-6', E: 'en:3,buit:3,heat:-8' },
    werk: { G: 'cd:4,buit:1,vl:-3', O: 'cd:4,buit:2,vl:-4', Z: 'cd:4,buit:4,vl:-8', E: 'cd:5,buit:5,vl:-10' },
    oud: { G: 'ink:3,heat:3,buit:-1', O: 'ink:3,heat:5,buit:-1', Z: 'ink:6,heat:5,buit:-2', E: 'ink:5,heat:4,xp:3,buit:-4' },
  };

  /* ---------------------------------------------------------------- getekend ----
     Ids van stukken waarvan de snit getekend is en in het spel werkt. Alleen deze stukken (op een plek uit PLEKKEN_KLAAR)
     liggen in de winkel en de kast. Tekenaar: is je snit af (voor, zij, achter, elke kleurvariant), zet het id hier en draai
     `node gedeeld/persoon/catalogus.js`. Een stuk dat hier niet staat, blijft onzichtbaar; het spel werkt dan gewoon door. */
  const GETEKEND = new Set(`
    pet muts kadecap flatcap zbeanie snapback bucket kasjmiermuts skimask leerpet vilthoed lupohoed trilby homburg
    mondkap leesbril hoornbril zonnebril sportbril nekwarmer piloot clubbril goudbril titaanbril
    zilvergrill grill steengrill diagrill
    oorring knopje goudknop knopjes zwareknop
    plaatje bandana dunketting gebreid naamketting zilver streepdas das dogtag goud sjaal muntketting vlinder medaillon cuban zijdedas iced
    tee hemd sweater hoodie zhoodie polo tracktop katoenhemd col zijde velours zwarthemd breipolo overhemd kasjmiertrui designer
    windjack spijkerjack bomber donsjas bodywarmer leer kadedons colbert parka suede tweed pakjas clubjas krijtjas smoking kroko
    trench regenjas kasjmier
    longsleeve gilet zijdegilet caban langleer overjas bontkraag
    breihand bokswraps wegwerp werkhand lederhand knokkelhand rijhand goudhand meesterhand
    digitaal kralen armband duik smart schakelarm veldhorloge zilverarm chrono steenhorloge bangle regent goudsteen icedw openwerk
    trouw duim zegel matring pink gzegel onyx drieringen famring zwartdiamant peetvader
    heuptas rugzak sporttas leerheup slingtas weekendtas aktetas codetas
    riem canvasriem gespriem goudgesp kalfsriem slangriem
    spijker jogging werkbroek trackbroek chino cargo velbroek donkerjeans pantalon leerbroek pakbroek witlinnen krijtbroek smokingbroek
    canvas gympen sneakers werkschoen grof kisten instappers laarzen kwiek chelsea zstealth brogue veterschoen asfalt lakschoen slang lupoloafer
  `.trim().split(/\s+/));

  /* ---------------------------------------------------------------- de stukken ----
     plek|id|naam|stijl|zeldzaamheid|rang|snit|effecten (`=` is STANDAARD)|kleurvarianten (de eerste is de basiskleur)[|pakket]
     Eén man, één lichaam: elk stuk is voor hem (`voor` = 'm'). De laag volgt uit de zeldzaamheid (LAGEN).
     Een kleurvariant met `@2` hoort bij pakket 2: hij staat in `later` (niet in `varianten`) tot Persoon.PAKKET zo ver is.
     Zonder pakket hoort een stuk bij de lancering (pakket 1). Een stuk uit een later pakket staat er wel, maar telt nergens
     mee en ligt in geen winkel tot Persoon.PAKKET zo ver is (BOUWPLAN M3: wat de referentietest niet haalt, gaat naar 2).
     Effecten uit de generator `maakFx` van de proef (06 §6.4), met de uitzonderingen voor de twee bedekkers. Kleurvarianten
     zijn namen; de kleuren komen uit de woordenlijst hieronder en daarmee alleen uit de paletten van het model. */
  const RIJEN = `
    hoofd|pet|Zwarte pet, klep laag|grijs|G|0|pet|=|zwart,antraciet,marine,olijf
    hoofd|muts|Gebreide muts|grijs|G|1|beanie|=|zwart,antraciet,grijs,marine,olijf
    hoofd|kadecap|Pet met platte klep|vechter|G|0|pet|=|zwart,antraciet,bordeaux
    hoofd|flatcap|Platte pet van tweed|oud|G|2|flatcap|=|visgraat grijs,tweed bruin,antraciet,marine
    hoofd|zbeanie|Dunne zwarte muts|dief|O|3|beanie|=|zwart,antraciet
    hoofd|snapback|Snapback met gouden rand|patser|O|3|pet|=|zwart,marine,bordeaux
    hoofd|bucket|Vissershoedje|werk|O|4|bucket|=|zwart,olijf,antraciet
    hoofd|kasjmiermuts|Muts van kasjmier|grijs|Z|7|beanie|=|zwart,antraciet,kameel
    hoofd|skimask|Skimasker|dief|Z|8|skimasker|kans:1,heat:5,vl:6,xp:-2|zwart,antraciet
    hoofd|leerpet|Leren platte pet|vechter|Z|9|flatcap|=|zwart leer,bruin leer
    hoofd|vilthoed|Vilten hoed met lint|zaken|E|12|gleufhoed|=|antraciet,bruin,zwart
    hoofd|trilby|Korte hoed met smalle rand|oud|E|13|trilby|=|antraciet,zwart,kameel
    hoofd|homburg|Zwarte homburg|nacht|E|15|homburg|=|zwart,antraciet
    hoofd|lupohoed|Gleufhoed van Maison Lupo|zaken|L|17|gleufhoed|ink:6,xp:4,cd:4,vl:-18|antraciet,zwart
    gezicht|mondkap|Zwart mondkapje|grijs|G|0|mondkap|=|zwart,antraciet
    gezicht|leesbril|Bril met dun montuur|zaken|G|1|bril|=|zwart,zilver,goud
    gezicht|hoornbril|Hoornen bril|oud|G|1|bril|=|schildpad,zwart
    gezicht|zonnebril|Zwarte zonnebril|grijs|G|2|zonnebril|=|zwart,antraciet,bruin
    gezicht|sportbril|Smalle sportzonnebril|atleet|O|4|sportbril|=|zwart,antraciet,staal
    gezicht|nekwarmer|Zwarte nekwarmer|dief|O|5|nekwarmer|=|zwart,antraciet
    gezicht|piloot|Pilotenzonnebril|patser|O|5|zonnebril|=|goud,zilver,zwart,staal
    gezicht|clubbril|Ronde zonnebril met rookglas|nacht|Z|8|zonnebril|=|zwart,goud,zilver
    gezicht|goudbril|Zonnebril met gouden montuur|patser|Z|9|zonnebril|=|goud,rose
    gezicht|titaanbril|Zonnebril met dun titanium montuur|zaken|E|13|zonnebril|=|zilver,goud,zwart
    mond|zilvergrill|Zilveren grill|patser|O|4|grill|=|zilver
    mond|grill|Gouden grill|patser|Z|9|grill|=|goud,rose
    mond|steengrill|Grill met steentjes|patser|E|14|grill|=|goud,zilver
    mond|diagrill|Diamanten grill|patser|L|18|grill|buit:6,ink:5,heat:-10|zilver
    oor|oorring|Zilveren ringetjes|grijs|G|0|oorring|=|zilver,goud,zwart staal
    oor|knopje|Stalen oorknopje|vechter|G|1|oorknop|=|staal,zwart staal
    oor|goudknop|Gouden oorknopje|patser|O|4|oorknop|=|goud,rose
    oor|knopjes|Diamanten knopjes|nacht|Z|10|oorknop|=|wit,zwart
    oor|zwareknop|Zware diamanten oorknoppen|patser|E|13|oorknop|=|zilver,goud
    nek|plaatje|Kettinkje met een plaatje van je oma|grijs|G|0|ketting|heat:4,kans:1,buit:-2|goud,zilver
    nek|bandana|Bandana om je nek|vechter|G|1|sjaal|=|zwart,bordeaux,antraciet,olijf
    nek|dunketting|Dun kettinkje|grijs|G|1|ketting|=|zilver,goud
    nek|gebreid|Dikke gebreide sjaal|grijs|G|1|sjaal|=|antraciet,zwart,marine,olijf
    nek|naamketting|Naamketting|patser|G|1|ketting|=|goud,zilver,rose
    nek|zilver|Zilveren schakelketting|patser|G|2|ketting|=|zilver,staal
    nek|streepdas|Gestreepte das|zaken|G|2|das|=|bordeaux/marine,grijs/zwart,marine/rood
    nek|das|Zijden das|zaken|O|4|das|=|marine,antraciet,zwart,bordeaux,staalblauw
    nek|dogtag|Hondenpenning|vechter|O|4|ketting|=|staal,zwart staal
    nek|goud|Gouden schakelketting|patser|Z|8|ketting|=|goud,rose
    nek|sjaal|Kasjmier sjaal|zaken|Z|9|sjaal|ink:4,xp:3,vl:-8|marine,antraciet,zwart,kameel,grijs
    nek|muntketting|Ketting met gouden munt|patser|Z|10|ketting|=|goud
    nek|vlinder|Vlinderdas van zijde|nacht|Z|10|vlinderdas|=|zwart,bordeaux,marine
    nek|medaillon|Medaillon met foto|grijs|E|12|ketting|=|goud,zilver
    nek|cuban|Zware Cubaanse schakel|patser|E|13|ketting|=|goud,rose
    nek|zijdedas|Das van zware zijde|zaken|E|14|das|=|zwart,bordeaux,marine
    nek|iced|Hanger vol diamanten|patser|L|17|ketting|buit:6,ink:5,heat:-10|zilver
    bovenlijf|tee|Effen T-shirt|grijs|G|0|tee|=|wit,zwart,grijs,marine,olijf,bordeaux
    bovenlijf|hemd|Wit hemd|vechter|G|0|hemd|=|wit,zwart,grijs
    bovenlijf|sweater|Sweater met ronde hals|grijs|G|1|sweater|=|antraciet,marine,zwart,olijf,bordeaux
    bovenlijf|longsleeve|Shirt met lange mouwen|tac|G|2|longsleeve|=|zwart,olijf,antraciet
    bovenlijf|hoodie|Hoodie met trekkoord|vechter|O|2|hoodie|=|zwart,antraciet,grijs,olijf,bordeaux,marine
    bovenlijf|zhoodie|Zwarte hoodie zonder logo|dief|O|3|hoodie|=|zwart,antraciet
    bovenlijf|polo|Piqué polo|oud|O|3|polo|=|zwart,marine,flessengroen,bordeaux,kameel
    bovenlijf|tracktop|Trainingsjack met streep|atleet|O|4|tracktop|=|zwart,marine,bordeaux,flessengroen,wit
    bovenlijf|katoenhemd|Overhemd van katoen|zaken|O|4|overhemd|=|wit,lichtblauw,zwart,grijsblauw
    bovenlijf|col|Coltrui van merinowol|grijs|Z|7|col|=|zwart,antraciet,grijs,marine,olijf
    bovenlijf|zijde|Zijden overhemd|nacht|Z|8|overhemd|=|zwart,bordeaux,petrol,marine,wit
    bovenlijf|velours|Velours trainingsjack|patser|Z|8|tracktop|=|bordeaux,zwart,marine,flessengroen
    bovenlijf|zwarthemd|Zwart overhemd met verborgen knopen|dief|Z|9|overhemd|=|zwart,antraciet
    bovenlijf|breipolo|Gebreide polo|oud|Z|9|polo|=|kameel,marine,zwart,bordeaux
    bovenlijf|overhemd|Maatoverhemd met manchetknopen|zaken|E|12|overhemd|=|wit,lichtblauw,zwart,room
    bovenlijf|kasjmiertrui|Fijne trui van kasjmier|oud|E|13|col|=|kameel,antraciet,zwart
    bovenlijf|designer|Overhemd met barokprint|patser|E|14|overhemd|=|zwart/goud,marine/goud,wit/goud
    jas|windjack|Windjack|vechter|G|0|jack|=|zwart,antraciet,marine,olijf
    jas|spijkerjack|Spijkerjack|grijs|G|1|jack|=|blauw,zwart
    jas|bomber|Bomberjack|atleet|O|4|bomber|=|zwart,olijf,marine,antraciet
    jas|donsjas|Zwarte donsjas zonder logo|grijs|O|4|donsjas|=|zwart,olijf,marine,antraciet
    jas|bodywarmer|Bodywarmer|werk|O|4|bodywarmer|=|zwart,antraciet,marine,olijf
    jas|leer|Zwart leren jack|vechter|Z|7|leer|=|zwart leer,bruin leer,cognac leer
    jas|kadedons|Glanzend donsjack|vechter|Z|8|donsjas|=|zwart,antraciet
    jas|colbert|Colbert met krijtstreep|zaken|Z|8|colbert|=|marine,antraciet,zwart
    jas|parka|Parka met bontrand|patser|Z|9|parka|=|zwart,marine,olijf
    jas|suede|Suède jack|oud|Z|9|jack|=|suède cognac,suède bruin,suède zwart
    jas|gilet|Wollen gilet|oud|Z|10|gilet|=|antraciet,marine,zwart,bruin
    jas|tweed|Tweed colbert met elleboogstukken|oud|Z|11|colbert|=|tweed bruin,visgraat grijs
    jas|pakjas|Donker pak, colbert|zaken|E|12|colbert|=|antraciet,marine,zwart
    jas|clubjas|Fluwelen colbert|nacht|E|12|colbert|=|zwart,bordeaux,flessengroen,marine
    jas|zijdegilet|Zijden gilet met dessin|nacht|E|14|gilet|=|bordeaux,zwart
    jas|krijtjas|Krijtstreep pak, colbert|zaken|E|15|colbert|=|antraciet krijtstreep,marine krijtstreep
    jas|smoking|Smoking met satijnen revers|zaken|E|16|colbert|=|zwart,marine
    jas|kroko|Krokodillenleren jack|patser|L|17|leer|buit:6,ink:5,heat:-10|zwart leer,cognac leer
    overjas|caban|Korte wollen overjas|grijs|Z|8|overjas|=|zwart,marine,antraciet
    overjas|trench|Trenchcoat|zaken|Z|9|trench|ink:4,xp:3,vl:-8|zwart,antraciet,kameel,marine
    overjas|langleer|Lange leren jas|vechter|Z|10|leer-lang|=|zwart leer,bruin leer
    overjas|regenjas|Lange zwarte regenjas|dief|E|12|trench|=|zwart,antraciet
    overjas|overjas|Wollen overjas|oud|E|13|overjas|=|antraciet,zwart,kameel,marine
    overjas|bontkraag|Overjas met bontkraag|patser|E|15|overjas|=|zwart,kameel
    overjas|kasjmier|Kasjmier overjas van Maison Lupo|zaken|L|18|trench|ink:6,xp:4,cd:4,vl:-18|kameel,antraciet,marine
    handen|breihand|Gebreide handschoenen|grijs|G|0|handschoen|=|antraciet,zwart,marine
    handen|bokswraps|Bokswraps|vechter|G|1|wraps|en:2,heat:-2|zwart,wit,bordeaux
    handen|wegwerp|Wegwerphandschoenen|dief|G|1|handschoen|=|zwart,wit
    handen|werkhand|Zwarte werkhandschoenen|werk|G|2|handschoen|cd:5,vl:-2|zwart,antraciet
    handen|lederhand|Dunne leren handschoenen|dief|O|5|handschoen|=|zwart leer,bruin leer
    handen|knokkelhand|Handschoenen met harde knokkels|vechter|Z|9|handschoen|=|zwart,antraciet
    handen|rijhand|Autohandschoenen van hertenleer|zaken|E|13|handschoen|=|cognac leer,bruin leer,zwart leer
    handen|goudhand|Handschoenen met gouden knokkels|patser|E|15|handschoen|=|zwart leer,bruin leer
    handen|meesterhand|Handschoenen van de meesterdief|dief|L|16|handschoen|kans:1,vl:10,en:2,xp:-3|zwart leer
    pols|digitaal|Digitaal horloge|atleet|G|0|horloge|=|zwart,antraciet
    pols|kralen|Kralenarmband|vechter|G|0|band|=|zwart,tijgeroog,houtkleur
    pols|armband|Leren armband|vechter|G|1|band|=|zwart leer,bruin leer,cognac leer
    pols|duik|Stalen duikhorloge|grijs|O|4|horloge|=|staal,zwart staal,staal/marine
    pols|smart|Slim horloge|nacht|O|5|horloge|=|zwart,antraciet
    pols|schakelarm|Gouden schakelarmband|patser|O|6|band|=|goud,rose
    pols|veldhorloge|Veldhorloge|tac|Z|8|horloge|=|zwart,olijf
    pols|zilverarm|Zilveren armband|grijs|Z|8|band|=|zilver,staal
    pols|chrono|Stalen chronograaf|zaken|Z|9|horloge|=|staal,staal/marine
    pols|steenhorloge|Horloge met steentjes in de rand|patser|Z|10|horloge|=|goud,zilver
    pols|bangle|Zware gouden armband|patser|E|13|band|=|goud,rose
    pols|regent|Dun gouden horloge|zaken|E|14|horloge|=|goud,rose
    pols|goudsteen|Gouden horloge vol stenen|patser|E|16|horloge|=|goud
    pols|icedw|Horloge vol diamanten|patser|L|18|horloge|buit:6,ink:5,heat:-10|goud
    pols|openwerk|Horloge met open uurwerk|zaken|L|19|horloge|ink:6,xp:4,cd:4,vl:-18|platina
    ring|trouw|Gladde trouwring|grijs|G|0|ring|=|goud,zilver
    ring|duim|Stalen duimring|vechter|O|3|ring|en:3,heat:-4|staal,zwart staal
    ring|zegel|Zilveren zegelring|oud|O|5|ring|=|zilver,goud
    ring|matring|Matzwarte ring|dief|Z|8|ring|=|mat zwart,mat antraciet
    ring|pink|Pinkring met zwarte steen|patser|Z|8|ring|=|goud met onyx,zilver met onyx
    ring|gzegel|Gouden zegelring|oud|Z|9|ring|=|goud
    ring|onyx|Onyx clubring|nacht|Z|10|ring|=|goud met onyx,zilver met onyx
    ring|drieringen|Ringen aan drie vingers|patser|E|13|ring|=|goud,zilver
    ring|famring|Familiering|zaken|E|14|ring|=|goud,zilver
    ring|zwartdiamant|Ring met zwarte diamant|patser|L|18|ring|buit:6,ink:5,heat:-10|zilver
    ring|peetvader|Zegelring van de Peetvader|patser|L|19|ring|buit:6,ink:5,heat:-10|goud met onyx
    riem|riem|Zwarte leren riem|grijs|G|0|riem|=|zwart leer,bruin leer
    riem|canvasriem|Canvas riem met klem|tac|G|2|riem|=|zwart,olijf
    riem|gespriem|Riem met grote zilveren gesp|vechter|O|4|riem|=|zwart leer,bruin leer
    riem|goudgesp|Riem met gouden gesp|patser|Z|8|riem|=|zwart leer,bruin leer
    riem|kalfsriem|Smalle riem van kalfsleer|zaken|Z|9|riem|=|zwart leer,cognac leer
    riem|slangriem|Riem van slangenleer|patser|E|14|riem|=|bruin,zwart
    tas|heuptas|Schoudertasje|vechter|G|0|heuptas|=|zwart,antraciet,olijf
    tas|rugzak|Zwarte rugzak zonder opdruk|grijs|G|0|rugzak|=|zwart,antraciet,marine,olijf
    tas|sporttas|Sporttas|atleet|G|1|sporttas|=|zwart,zwart/wit,marine
    tas|leerheup|Leren heuptas|patser|O|5|heuptas|=|zwart leer,bruin leer
    tas|slingtas|Slingtas met één band|dief|Z|7|heuptas|=|zwart,antraciet
    tas|aktetas|Leren aktetas|zaken|Z|9|aktetas|=|zwart leer,cognac leer
    tas|codetas|Aktetas met cijferslot|zaken|E|15|aktetas|=|zwart leer
    tas|weekendtas|Weekendtas van Dukaat, rits half open|patser|L|19|sporttas|buit:6,ink:5,heat:-10|zwart leer met briefjes
    broek|spijker|Spijkerbroek|grijs|G|0|jeans|=|blauw,zwart,marine,grijs
    broek|jogging|Joggingbroek|atleet|G|0|jogging|=|grijs,zwart,marine,antraciet
    broek|werkbroek|Werkbroek|werk|G|1|cargo|=|zwart,antraciet,marine
    broek|trackbroek|Trainingsbroek met streep|atleet|O|3|jogging|=|zwart,marine,bordeaux,flessengroen
    broek|chino|Chino|oud|O|3|pantalon|=|zwart,marine,kameel,olijf
    broek|cargo|Cargobroek|tac|O|4|cargo|=|zwart,olijf,kaki,antraciet
    broek|velbroek|Velours trainingsbroek|patser|O|4|jogging|=|bordeaux,zwart,marine,flessengroen
    broek|donkerjeans|Donkere jeans met rechte pijp|grijs|Z|7|jeans|=|zwart,marine,antraciet
    broek|pantalon|Wollen pantalon|zaken|Z|8|pantalon|=|marine,antraciet,zwart,grijs
    broek|leerbroek|Leren broek|nacht|Z|9|skinny|=|zwart leer,bruin leer
    broek|pakbroek|Donker pak, broek|zaken|E|12|pantalon|=|antraciet,marine,zwart
    broek|witlinnen|Witte linnen broek|patser|E|13|pantalon|=|wit,room
    broek|krijtbroek|Krijtstreep pak, broek|zaken|E|15|pantalon|=|antraciet krijtstreep,marine krijtstreep
    broek|smokingbroek|Smokingbroek met bies|nacht|E|16|pantalon|=|zwart,marine
    schoenen|canvas|Canvas sneakers|grijs|G|0|sneaker|=|zwart,wit,marine,room
    schoenen|gympen|Zachte zwarte gympen|dief|G|1|sneaker|=|zwart,antraciet
    schoenen|sneakers|Lage leren sneakers|atleet|G|1|sneaker|=|zwart,wit,antraciet
    schoenen|werkschoen|Werkschoenen met stalen neus|werk|G|2|kist|=|zwart,bruin
    schoenen|grof|Grove sneakers|vechter|O|3|sneaker-grof|=|zwart,wit/grijs,antraciet
    schoenen|kisten|Legerkisten|tac|O|3|kist|=|zwart,bruin
    schoenen|instappers|Suède instappers|zaken|O|5|net|=|bruin,marine,zwart
    schoenen|laarzen|Zwarte leren laarzen|vechter|Z|7|kist|=|zwart,bruin
    schoenen|kwiek|Hardloopschoenen|atleet|Z|8|sneaker|=|zwart,wit,antraciet
    schoenen|chelsea|Chelsea boots|nacht|Z|8|kist|=|zwart,bruin,cognac
    schoenen|zstealth|Zwarte sneakers met zachte zool|dief|Z|9|sneaker|=|zwart,antraciet
    schoenen|brogue|Brogues|oud|Z|10|net|=|cognac,bruin,zwart
    schoenen|veterschoen|Zwarte leren veterschoenen|zaken|E|12|net|=|zwart,bruin,cognac
    schoenen|asfalt|Hoge sneakers met gouden details|patser|E|13|sneaker|=|wit,zwart
    schoenen|lakschoen|Zwarte lakschoenen|nacht|E|14|net|=|zwart lak
    schoenen|slang|Laarzen van slangenleer|patser|E|15|kist|=|bruin,zwart
    schoenen|lupoloafer|Loafers van Maison Lupo|zaken|L|18|net|ink:6,xp:4,cd:4,vl:-18|cognac,zwart
`;

  /* ---------------------------------------------------------------- kleuren van varianten ----
     Een variantnaam is een of meer delen gescheiden door '/', elk deel woorden. Elk woord is een paletkleur (Persoon.STOF of
     Persoon.METAAL), een ander woord voor een paletkleur, een patroon, een materiaal of een vulwoord. Een onbekend woord is een
     fout in de controle; zo komt er nooit een vrije kleur in. */
  const KLEUR_ANDERS = {
    groen: 'flessengroen', donkerblauw: 'marine', nachtblauw: 'marine', donkerbruin: 'bruin', honing: 'mosterd', houtkleur: 'cognac',
    turquoise: 'petrol', tijgeroog: 'cognac', signaaloranje: 'oranje', signaalgeel: 'geel', witte: 'wit', grijze: 'lichtgrijs',
    platina: 'zilver', 'rosé': 'rose', coyote: 'kaki', legergroen: 'olijf',
  };
  const STEEN = { robijn: 'rood', smaragd: 'flessengroen', saffier: 'blauw', onyx: 'zwart' };
  // Patronen met hun kleuren als de naam geen kleur noemt (of maar één).
  const PATROON = {
    bloem: ['room', 'roze', 'flessengroen'], bloemprint: ['room', 'roze', 'flessengroen'], camouflage: ['olijf', 'kaki', 'bruin'],
    krijtstreep: ['antraciet', 'lichtgrijs'], noors: ['rood', 'wit'], regenboog: ['rood', 'geel', 'blauw'], ruit: ['grijs', 'antraciet'],
    visgraat: ['grijs', 'lichtgrijs'], tweed: ['bruin', 'kameel'], schildpad: ['bruin', 'cognac'], stip: ['zwart', 'wit'],
    rendier: ['wit', 'bruin'], boom: ['flessengroen', 'wit'], sneeuw: ['wit', 'lichtblauw'], lampjes: ['geel', 'rood'],
    gemêleerd: ['lichtgrijs', 'grijs'], briefjes: ['mint', 'mos'], opdruk: ['zwart', 'wit'],
  };
  const MATERIAAL = ['glans', 'lak', 'leer', 'mat', 'nylon', 'parel', 'reflecterend', 'satijn', 'suède', 'doorzichtig'];
  const VUL = ['effen', 'met', 'patroon'];
  const paletKleur = (id) => (Persoon.STOF[id] ? Persoon.STOF[id].c : Persoon.METAAL[id] && id !== 'zwart' ? Persoon.METAAL[id] : null);
  const slak = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  function leesVariant(naam, fouten, waar) {
    const kleuren = [], v = { id: slak(naam), naam };
    let pat = null, mat = null;
    for (const deel of naam.split('/')) {
      const w = deel.trim().split(/\s+/);
      for (let i = 0; i < w.length; i++) {
        const x = w[i];
        if (x === 'zonder') { i++; continue; }                     // "zwart zonder opdruk": het volgende woord telt niet
        if (VUL.includes(x)) continue;
        const k = KLEUR_ANDERS[x] || x;
        if (paletKleur(k)) kleuren.push(k);
        else if (STEEN[x]) { kleuren.push(STEEN[x]); mat = mat || 'steen'; }
        else if (PATROON[x]) pat = x === 'bloemprint' ? 'bloem' : x;
        else if (MATERIAAL.includes(x)) mat = x;
        else fouten.push(`${waar}: onbekend woord "${x}" in variant "${naam}"`);
      }
    }
    if (pat) {                                                     // patroon: aanvullen tot twee kleuren, of alle als er geen staat
      const doel = kleuren.length ? 2 : PATROON[pat].length;
      for (const k of PATROON[pat]) if (kleuren.length < doel && !kleuren.includes(k)) kleuren.push(k);
    }
    if (!kleuren.length && mat === 'doorzichtig') kleuren.push('lichtgrijs');   // doorzichtig plastic: lichtgrijs met lage dekking
    if (!kleuren.length) fouten.push(`${waar}: variant "${naam}" heeft geen kleur`);
    v.c = kleuren[0] || 'grijs';
    if (kleuren[1]) v.c2 = kleuren[1];
    if (kleuren[2]) v.c3 = kleuren[2];
    if (pat) v.pat = pat;
    if (!mat && Persoon.METAAL[v.c] && !Persoon.STOF[v.c]) mat = 'metaal';
    if (mat) v.mat = mat;
    return v;
  }

  /* ---------------------------------------------------------------- opbouw ---- */
  const MERKEN = [];
  for (const st of Object.values(STIJLEN)) for (const m of st.merken) MERKEN.push(m);
  const I = eenheden.I;                                            // daginkomen in cent
  // Afronden in euro: onder € 1.000 op € 10, daarboven op twee cijfers (06 §6.5). In en uit in cent.
  function rondCent(cent) {
    const e = cent / 100;
    if (e < 1000) return Math.round(e / 10) * 1000;
    const m = Math.pow(10, Math.floor(Math.log10(e)) - 1);
    return Math.round(e / m) * m * 100;
  }
  const waarde = (fx) => Object.keys(fx).reduce((s, k) => s + fx[k] * GEWICHT[k], 0);
  const doelNetto = (s) => ZELDZAAMHEID[s.zeldzaamheid].netto * (1 + 0.4 * (BEDEKT[s.snit] || []).length);

  const BOUWFOUTEN = [];
  const ALLE = RIJEN.trim().split('\n').map((regel) => {
    const [plek, id, naam, stijl, zeld, rang, snit, fxRuw, varTekst, pakTekst] = regel.trim().split('|');
    const voor = 'm';
    const fxTekst = fxRuw === '=' ? (STANDAARD[stijl] && STANDAARD[stijl][zeld]) || '' : fxRuw;
    if (!fxTekst) BOUWFOUTEN.push(id + ': geen standaardeffect voor ' + stijl + '/' + zeld);
    const fx = {};
    for (const paar of fxTekst.split(',').filter(Boolean)) { const [k, v] = paar.split(':'); fx[k] = Number(v); }
    const s = {
      id, naam, plek, stijl, merk: MERKEN.find((m) => naam.includes(m)) || STIJLEN[stijl].merken[0],
      zeldzaamheid: zeld, laag: laagVan(zeld), rang: Number(rang), snit, voor, pakket: pakTekst ? Number(pakTekst) : 1, fx,
      nadeel: Object.keys(fx).find((k) => fx[k] < 0) || null,
      netto: Math.round(waarde(fx) * 100) / 100,
      varianten: [],
    };
    // kleurvarianten; "naam@2" is een variant uit een later pakket
    for (const n of varTekst.split(',')) {
      const [vn, vp] = n.trim().split('@');
      const v = leesVariant(vn, BOUWFOUTEN, id);
      if (vp && Number(vp) > Persoon.PAKKET) { v.pakket = Number(vp); (s.later = s.later || []).push(v); } else s.varianten.push(v);
    }
    const z = ZELDZAAMHEID[zeld];
    s.prijs = z && z.f ? rondCent(z.f * I(s.rang)) : null;
    s.variantPrijs = s.prijs === null ? null : Math.max(5000, rondCent(s.prijs / 10));
    s.getekend = GETEKEND.has(id);
    s.klaar = s.getekend && PLEKKEN_KLAAR.includes(plek);
    s.winkels = s.pakket <= Persoon.PAKKET && s.klaar ? Object.keys(WINKELS).filter((w) => WINKELS[w].past(s)) : [];
    s.verdienen = VERDIENEN[id] || null;
    if (plek === 'tas') s.tasPlek = TAS_PLEK[snit] || 'rug';
    if (BEDEKT[snit]) s.bedekt = BEDEKT[snit].slice();
    if (TELT_ALS[id]) s.teltAls = TELT_ALS[id];
    return s;
  });
  // Wat klaar is: alleen dit ligt in de winkel, de kast en de tekenaar. Een stuk dat niet klaar is, bestaat voor het spel niet.
  const STUKKEN = ALLE.filter((s) => s.klaar);
  const PER_ID = {}, ALLE_PER_ID = {};
  for (const s of STUKKEN) if (!PER_ID[s.id]) PER_ID[s.id] = s;
  for (const s of ALLE) if (!ALLE_PER_ID[s.id]) ALLE_PER_ID[s.id] = s;
  for (const id of GETEKEND) if (!ALLE_PER_ID[id]) BOUWFOUTEN.push('GETEKEND noemt onbekend id ' + id);

  /* ---------------------------------------------------------------- wat je draagt ----
     `aan` is {plek: id} of {plek: {id, kleur, geenEffect}}, of een lijst ids of {id, ...}. Per plek telt één stuk; een stuk
     op een verkeerde plek, een onbekend id of een stuk uit een later pakket telt niet. `geenEffect` (startkleren, 09 §3.4)
     tekent wel maar telt nergens voor. */
  function lees(aan) {
    const uit = {};
    const zet = (plek, w) => {
      const x = typeof w === 'string' ? { id: w } : w && typeof w === 'object' ? w : null;
      if (!x || typeof x.id !== 'string' || !Object.prototype.hasOwnProperty.call(PER_ID, x.id)) return;
      const s = PER_ID[x.id];
      if (s.pakket > Persoon.PAKKET || (plek && plek !== s.plek) || uit[s.plek]) return;
      uit[s.plek] = { stuk: s, kleur: x.kleur, variant: x.variant, geenEffect: x.geenEffect === true };
    };
    if (Array.isArray(aan)) for (const w of aan) zet(null, w);
    else if (aan && typeof aan === 'object') for (const plek of PLEKKEN) if (Object.prototype.hasOwnProperty.call(aan, plek)) zet(plek, aan[plek]);
    return uit;
  }
  // Plekken die door een ander gedragen stuk bedekt zijn.
  function bedekteplekken(gelezen) {
    const weg = new Set();
    for (const plek of Object.keys(gelezen)) for (const p of BEDEKT[gelezen[plek].stuk.snit] || []) weg.add(p);
    return weg;
  }
  function uitstralingVan(telStukken) {
    const n = {};
    for (const s of telStukken) { const u = STIJLEN[s.stijl].uit; n[u] = (n[u] || 0) + (TELT_ALS[s.id] || 1); }
    const r = Object.keys(n).map((u) => [u, n[u]]).sort((a, b) => b[1] - a[1]);
    if (!r.length || r[0][1] < 4 || (r[1] && r[1][1] === r[0][1])) return { uit: null, n };
    return { uit: r[0][0], n };
  }
  const zacht = (a, p) => Math.min(p, a <= p / 2 ? a : p / 2 + (a - p / 2) / 2);
  const klem = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const netjes = (x) => { const r = Math.round(x * 1000) / 1000; return r === 0 ? 0 : r; };

  /* Persoon.fx(aan, soort) → {plus, min, eff, zone, uit, past, sets, telt, bedekt} (06 §6.2). Ook op de server.
     Er gaat bewust geen lidmaatschap in: een lid en een gratis speler met dezelfde stukken krijgen precies hetzelfde. */
  function fx(aan, soort) {
    const gelezen = lees(aan), weg = bedekteplekken(gelezen);
    const telt = [], bedekt = [];
    for (const plek of PLEKKEN) {
      const g = gelezen[plek];
      if (!g) continue;
      if (weg.has(plek)) bedekt.push(g.stuk.id);
      else if (!g.geenEffect) telt.push(g.stuk);
    }
    const plus = {}, min = {};
    for (const k of EFFECTEN) { plus[k] = 0; min[k] = 0; }
    const tel = (f) => { for (const k of Object.keys(f)) { if (f[k] > 0) plus[k] += f[k]; else min[k] -= f[k]; } };
    for (const s of telt) tel(s.fx);
    const sets = {};
    for (const s of telt) sets[s.stijl] = (sets[s.stijl] || 0) + (TELT_ALS[s.id] || 1);
    for (const st of Object.keys(sets)) {
      if (sets[st] >= 5) tel(STIJLEN[st].set5);
      else if (sets[st] >= 3) tel(STIJLEN[st].set3);
    }
    const eff = {}, zone = {};
    for (const k of EFFECTEN) {
      const p = PLAFOND_STUKKEN[k];
      eff[k] = klem(zacht(plus[k], p) - Math.min(p, min[k]), -p, p);
      zone[k] = plus[k] >= 1.5 * p ? 'max' : plus[k] > p / 2 ? 'half' : 'vol';
    }
    const { uit } = uitstralingVan(telt);
    let past = 0;
    if (uit && KLUSSOORTEN.includes(soort)) {
      past = UITSTRALING[uit].past.includes(soort) ? 1 : UITSTRALING[uit].niet.includes(soort) ? -1 : 0;
      for (const k of Object.keys(UITSTRALING_FX)) eff[k] += past * UITSTRALING_FX[k];
    }
    for (const k of EFFECTEN) { eff[k] = netjes(klem(eff[k], -PLAFOND[k], PLAFOND[k])); plus[k] = netjes(plus[k]); min[k] = netjes(min[k]); }
    return { plus, min, eff, zone, uit, past, sets, telt: telt.map((s) => s.id), bedekt };
  }

  /* ---------------------------------------------------------------- tekenen ----
     Persoon.stukken(persoon, aan, {situatie, toon}) → tekenregels voor de tekenaars, in de volgorde van PLEKKEN.
     `toon` is uiterlijk los van effect (06 §6.7): per plek een ander stuk dat je hebt, of false/null om te verbergen
     (alleen op VERBERGBAAR). In de bajes, bij zwemmen en slapen draag je geen eigen kleding (de tekenaar kleedt dan zelf). */
  function kiesVariant(s, kleur, variant) {
    const vs = s.varianten;
    return vs.find((v) => v.id === variant) || vs.find((v) => v.id === kleur) || vs.find((v) => v.c === kleur) || vs[0];
  }
  const kleurObj = (id) => (id ? { id, c: paletKleur(id) } : null);
  function stukken(persoon, aan, opties) {
    const o = opties && typeof opties === 'object' ? opties : {};
    if (o.situatie === 'bajes' || o.situatie === 'zwem' || o.situatie === 'slaap') return [];
    const toon = o.toon && typeof o.toon === 'object' ? o.toon : {};
    const gelezen = lees(aan), getoond = {};
    for (const plek of PLEKKEN) {
      if (Object.prototype.hasOwnProperty.call(toon, plek)) {
        const t = toon[plek];
        if ((t === false || t === null) && VERBERGBAAR.includes(plek)) continue;
        const los = lees({ [plek]: t })[plek];
        if (los) { getoond[plek] = los; continue; }
      }
      if (gelezen[plek]) getoond[plek] = gelezen[plek];
    }
    const weg = bedekteplekken(getoond);
    const uit = [];
    for (const plek of PLEKKEN) {
      const g = getoond[plek];
      if (!g) continue;
      const s = g.stuk, v = kiesVariant(s, g.kleur, g.variant);
      const r = { plek, id: s.id, snit: s.snit, stijl: s.stijl, zeldzaamheid: s.zeldzaamheid, voor: s.voor, variant: v.id, c: kleurObj(v.c) };
      if (v.c2) r.c2 = kleurObj(v.c2);
      if (v.c3) r.c3 = kleurObj(v.c3);
      if (v.pat) r.pat = v.pat;
      if (v.mat) r.mat = v.mat;
      if (s.tasPlek) r.tasPlek = s.tasPlek;
      if (weg.has(plek)) r.bedekt = true;
      uit.push(r);
    }
    return uit;
  }

  /* ---------------------------------------------------------------- overig ---- */
  const outfitPlaatsen = (tier) => lid.van('outfits', tier);
  // Speelwaarde van een uitkomst van fx (alleen voor de balans).
  const speelwaarde = (uitkomst, gewicht) => EFFECTEN.reduce((s, k) => s + uitkomst.eff[k] * (gewicht || GEWICHT)[k], 0);

  /* ---------------------------------------------------------------- controle ---- */
  // Aantallen van de lancering (FEITEN §9): alleen stukken uit pakket 1.
  // Sinds 18 dec: de ontworpen garderobe (ALLE), los van wat al getekend is; zo verandert de telling niet als een tekenaar
  // een stuk aanzet.
  const LANCERING = { stukken: 172, snitten: 59, varianten: 459 };
  // Stijlbesluit 11 december (docs/revamp/bouw/STIJL.md §1): geen religieuze kleding of symbolen, nergens in het spel.
  const VERBODEN = ['hoofddoek', 'wikkel', 'kruis', 'kruisje', 'keppel', 'kippa', 'tulband', 'boerka', 'niqab', 'nikab', 'sluier', 'rozenkrans',
    'davidster', 'halve maan', 'pentagram', 'bidkralen', 'tesbih', 'habijt', 'priesterboord', 'tallit', 'gebedskleed'];
  const religieus = (t) => VERBODEN.some((w) => new RegExp('(^|[^a-zà-ÿ])' + w + '($|[^a-zà-ÿ])', 'i').test(t));
  // Besluit eigenaar 18 december: één man, geen stuk dat niet bij hem hoort, en geen bestaand merk.
  const NIET_VOOR_HEM = ['jurk', 'zomerjurk', 'kokerjurk', 'rok', 'plooirok', 'kokerrok', 'mantelpak', 'hak', 'hakken', 'pump', 'pumps',
    'lakpumps', 'blouse', 'topje', 'croptop', 'legging', 'panty', 'beha', 'bh', 'creolen', 'parelketting', 'parels', 'parelhangers',
    'tasje', 'handtas', 'clutch', 'kanten', 'strik', 'werkpak', 'overall', 'regenpak', 'hesje', 'kersttrui'];
  const ECHT_MERK = ['nike', 'adidas', 'puma', 'gucci', 'louis vuitton', 'rolex', 'lacoste', 'ralph lauren', 'burberry', 'moncler',
    'canada goose', 'stone island', 'carhartt', 'dickies', 'timberland', 'ray-ban', 'oakley', 'casio', 'cartier', 'versace', 'prada',
    'chanel', 'hermès', 'louboutin', 'the north face', 'patagonia', 'fila', 'kappa', 'champion', 'balenciaga', 'armani', 'hugo boss',
    'dior', 'fendi', 'supreme', 'off-white', 'vans', 'converse', 'new balance', 'reebok', 'tommy hilfiger', 'diesel', 'g-star', 'levi', 'levis'];
  const woordIn = (lijst, t) => lijst.some((w) => new RegExp('(^|[^a-zà-ÿ0-9])' + w.replace(/[-]/g, '\\-') + '($|[^a-zà-ÿ0-9])', 'i').test(t));
  const nietVoorHem = (t) => woordIn(NIET_VOOR_HEM, t);
  const echtMerk = (t) => woordIn(ECHT_MERK, t);
  function controle() {
    const f = BOUWFOUTEN.slice();
    const ids = new Set(), namen = new Set();
    let varianten = 0;
    const snitten = new Set();
    for (const s of ALLE) {
      const w = s.id;
      if (ids.has(s.id)) f.push('dubbel id ' + s.id);
      if (namen.has(s.naam)) f.push('dubbele naam ' + s.naam);
      ids.add(s.id); namen.add(s.naam);
      if (!PLEKKEN.includes(s.plek)) f.push(w + ': onbekende plek');
      if (!STIJLEN[s.stijl]) { f.push(w + ': onbekende stijl'); continue; }
      const z = ZELDZAAMHEID[s.zeldzaamheid];
      if (!z) { f.push(w + ': onbekende zeldzaamheid'); continue; }
      if (!Number.isInteger(s.rang) || s.rang < z.rang[0] || s.rang > z.rang[1]) f.push(`${w}: rang ${s.rang} buiten ${z.rang.join('-')}`);
      if (!s.snit) f.push(w + ': geen snit');
      if (!['v', 'm', 'n'].includes(s.voor)) f.push(w + ': voor');
      if (!MERKEN.includes(s.merk)) f.push(w + ': onbekend merk ' + s.merk);   // een merk mag een stuk in een andere stijl maken
      snitten.add(s.snit);
      varianten += s.varianten.length;
      if (!s.varianten.length) f.push(w + ': geen variant');
      if (new Set(s.varianten.map((v) => v.id)).size !== s.varianten.length) f.push(w + ': dubbele variant');
      for (const v of s.varianten) for (const k of ['c', 'c2', 'c3']) if (v[k] !== undefined && !paletKleur(v[k])) f.push(`${w}: kleur ${v[k]} niet in het palet`);
      const ks = Object.keys(s.fx);
      if (ks.some((k) => !EFFECTEN.includes(k) || !Number.isFinite(s.fx[k]) || s.fx[k] === 0)) f.push(w + ': onbekend of leeg effect');
      const neg = ks.filter((k) => s.fx[k] < 0), pos = ks.filter((k) => s.fx[k] > 0);
      if (neg.length !== 1) f.push(`${w}: ${neg.length} nadelen`);
      if (pos.length < 1 || pos.length > 3) f.push(`${w}: ${pos.length} voordelen`);
      for (const k of pos) if (s.fx[k] > PER_STUK[k]) f.push(`${w}: ${EFFECT_NAAM[k]} ${s.fx[k]} boven het halve plafond`);
      for (const k of neg) if (-s.fx[k] > PLAFOND_STUKKEN[k]) f.push(`${w}: nadeel boven het plafond`);
      if (!BEDEKT[s.snit] && Math.abs(s.netto - doelNetto(s)) > 0.6) f.push(`${w}: netto ${s.netto}, doel ${doelNetto(s)}`);
      if (s.zeldzaamheid === 'L') {
        if (s.prijs !== null || !s.verdienen) f.push(w + ': Legendarisch is alleen te verdienen');
      } else {
        if (!Number.isInteger(s.prijs) || s.prijs <= 0) f.push(w + ': geen prijs');
        if (s.pakket <= Persoon.PAKKET && s.klaar && !s.winkels.length) f.push(w + ': in geen winkel te koop');
      }
      if (!Number.isInteger(s.pakket) || s.pakket < 1) f.push(w + ': pakket');
      if (s.pakket > Persoon.PAKKET && s.winkels.length) f.push(w + ': ligt in een winkel maar hoort bij een later pakket');
      for (const t of [s.id, s.naam, s.snit].concat(s.varianten.concat(s.later || []).map((v) => v.naam))) {
        if (religieus(t)) f.push(`${w}: religieus stuk of symbool ("${t}")`);
        if (nietVoorHem(t)) f.push(`${w}: past niet bij één man in een misdaadspel (“${t}”)`);
        if (echtMerk(t)) f.push(`${w}: bestaand merk (“${t}”)`);
      }
      if (s.voor !== 'm') f.push(w + ': elk stuk is voor hem');
      if (!s.laag) f.push(w + ': geen laag');
    }
    // Geen stuk is alleen maar beter: op dezelfde plek overtreft geen stuk een ander in elk effect (nadelen meegeteld).
    for (const a of ALLE) for (const b of ALLE) {
      if (a === b || a.plek !== b.plek) continue;
      const ks = new Set(Object.keys(a.fx).concat(Object.keys(b.fx)));
      let beter = false, slechter = false;
      for (const k of ks) { const x = a.fx[k] || 0, y = b.fx[k] || 0; if (x > y) beter = true; if (x < y) slechter = true; }
      if (beter && !slechter) f.push(`${a.id} is op ${a.plek} in alles minstens zo goed als ${b.id}`);
    }
    // Prijzen stijgen met de laag: het duurste stuk van een laag kost minder dan het goedkoopste van de volgende.
    const lagen = Object.keys(LAGEN);
    for (let i = 0; i + 1 < lagen.length; i++) {
      const p = (l) => ALLE.filter((s) => s.laag === l && s.prijs !== null).map((s) => s.prijs);
      if (p(lagen[i]).length && p(lagen[i + 1]).length && Math.max(...p(lagen[i])) >= Math.min(...p(lagen[i + 1]))) f.push(`prijzen ${lagen[i]} en ${lagen[i + 1]} overlappen`);
    }
    for (const p of PLEKKEN_KLAAR) if (!PLEKKEN.includes(p)) f.push('PLEKKEN_KLAAR kent ' + p + ' niet');
    const nu = ALLE.filter((s) => s.pakket <= Persoon.PAKKET);
    const nSnit = new Set(nu.map((s) => s.snit)).size, nVar = nu.reduce((n, s) => n + s.varianten.length, 0);
    if (nu.length !== LANCERING.stukken) f.push(`${nu.length} stukken bij de lancering, FEITEN §9 zegt ${LANCERING.stukken}`);
    if (nSnit !== LANCERING.snitten) f.push(`${nSnit} snitten bij de lancering, FEITEN §9 zegt ${LANCERING.snitten}`);
    if (nVar !== LANCERING.varianten) f.push(`${nVar} kleurvarianten bij de lancering, FEITEN §9 zegt ${LANCERING.varianten}`);
    return f;
  }

  // De gegevens zoals in catalogus.json (bron voor wie geen JavaScript draait; de test bewaakt dat ze gelijk blijven).
  function alsJson() {
    const stijlen = {};
    for (const k of Object.keys(STIJLEN)) stijlen[k] = Object.assign({}, STIJLEN[k]);
    const zeld = {};
    for (const k of ZELDZAAMHEID_ORDE) zeld[k] = Object.assign({}, ZELDZAAMHEID[k]);
    const winkels = {};
    for (const k of Object.keys(WINKELS)) winkels[k] = { naam: WINKELS[k].naam, stad: WINKELS[k].stad };
    return JSON.parse(JSON.stringify({
      versie: VERSIE, bedragen: 'cent', effecten: EFFECTEN, plafond: PLAFOND, plafondStukken: PLAFOND_STUKKEN,
      perStuk: PER_STUK, uitstralingEffect: UITSTRALING_FX, gewicht: GEWICHT, zeldzaamheid: zeld, stijlen, uitstraling: UITSTRALING,
      plekken: PLEKKEN, plekkenKlaar: PLEKKEN_KLAAR, verbergbaar: VERBERGBAAR, lagen: LAGEN, standaard: STANDAARD,
      bedekt: BEDEKT, teltAls: TELT_ALS, winkels, start: START,
      prijs: 'rond(f[zeldzaamheid] × I(rang van het stuk)); variant max(€ 50, 10%); Legendarisch alleen verdienen',
      klaar: 'alleen stukken met klaar: true liggen in de winkel en de kast (getekend en op een plek uit plekkenKlaar)',
      stukken: ALLE,
    }));
  }

  // Wat een nieuwe speler draagt zolang hij niets anders koos: eenvoudig, donker en normaal (besluit eigenaar 18 dec).
  // Voor de tekenlijst en de maker als basiskleding; deze stukken zijn gratis en zonder effect (geenEffect).
  const START = {
    bovenlijf: { id: 'tee', variant: 'zwart', geenEffect: true },
    broek: { id: 'spijker', variant: 'marine', geenEffect: true },
    schoenen: { id: 'sneakers', variant: 'zwart', geenEffect: true },
  };

  const vries = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const k of Object.keys(o)) vries(o[k]); } return o; };
  const api = {
    VERSIE, EFFECTEN, EFFECT_NAAM, PLAFOND, PLAFOND_STUKKEN, PER_STUK, UITSTRALING_FX, GEWICHT, ZELDZAAMHEID, ZELDZAAMHEID_ORDE,
    PLEKKEN, PLEKKEN_KLAAR, VERBERGBAAR, LAGEN, KLUSSOORTEN, UITSTRALING, STIJLEN, STANDAARD, MERKEN, BEDEKT, TELT_ALS, WINKELS,
    STUKKEN, PER_ID, ALLE, ALLE_PER_ID, GETEKEND: Object.freeze([...GETEKEND]), LANCERING, VERBODEN, NIET_VOOR_HEM, ECHT_MERK, START,
    fx, stukken, lees, outfitPlaatsen, speelwaarde, controle, alsJson, prijsRond: rondCent, religieus, nietVoorHem, echtMerk,
  };
  for (const k of Object.keys(api)) if (k === k.toUpperCase() || k === 'PER_ID' || k === 'ALLE_PER_ID') vries(api[k]);

  // Op het personagemodel: Persoon.fx voor de effecten (klikspel en server), Persoon.stukken voor `spec`.
  Persoon.fx = fx;
  Persoon.stukken = stukken;

  // node gedeeld/persoon/catalogus.js: schrijf catalogus.json en controleer.
  if (typeof require === 'function' && typeof module === 'object' && require.main === module) {
    const fs = require('fs'), path = require('path');
    fs.writeFileSync(path.join(__dirname, 'catalogus.json'), JSON.stringify(alsJson(), null, 1) + '\n');
    const fouten = controle();
    const tel = (k, l) => { const t = {}; for (const s of l || ALLE) t[s[k]] = (t[s[k]] || 0) + 1; return t; };
    const lanc = ALLE.filter((s) => s.pakket <= Persoon.PAKKET);
    console.log(`garderobe: ${lanc.length} stukken, ${new Set(lanc.map((s) => s.snit)).size} snitten, ` +
      `${lanc.reduce((n, s) => n + s.varianten.length, 0)} kleurvarianten; klaar (winkel en kast): ${STUKKEN.length}`);
    console.log('nog niet klaar', ALLE.filter((s) => !s.klaar).map((s) => s.id + (s.getekend ? ' (plek ' + s.plek + ')' : '')).join(', '));
    console.log('per plek', tel('plek'));
    console.log('per laag', tel('laag'));
    console.log('per stijl', tel('stijl'));
    console.log('per zeldzaamheid', tel('zeldzaamheid'));
    console.log(fouten.length ? 'FOUTEN:\n' + fouten.join('\n') : 'controle: alles in orde');
    if (fouten.length) process.exitCode = 1;
  }
  return api;
});
