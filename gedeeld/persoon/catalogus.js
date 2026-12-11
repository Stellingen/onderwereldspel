/*
 * gedeeld/persoon/catalogus.js (M3-01)
 * De kledingcatalogus van de lancering (183 stukken, 85 snitten, 654 kleurvarianten; plus wat al klaarstaat voor pakket 2) met de effectregels van ontwerp 06 v2
 * §6.2 tot §6.6 en bespreking 06 §4 tot §6. Vertrekpunt: docs/revamp/ontwerp/proef-persoon/catalogus.js (de 184 stukken met
 * pakket 1, effecten uit de generator daar); merk Nachtwacht heet Nachtuil (D87).
 *
 * Geeft:
 *   Catalogus.STUKKEN, PER_ID, PLEKKEN, STIJLEN, ZELDZAAMHEID, PLAFOND, ...   de vaste tabellen (bevroren)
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

  const PLEKKEN = ['hoofd', 'gezicht', 'oor', 'nek', 'bovenlijf', 'jas', 'handen', 'pols', 'ring', 'tas', 'broek', 'schoenen'];
  // Plekken die je bij "uiterlijk los van effect" mag verbergen (06 §6.7).
  const VERBERGBAAR = ['hoofd', 'gezicht', 'oor', 'nek', 'handen', 'pols', 'ring', 'tas'];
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
  const BEDEKT = { overall: ['bovenlijf', 'broek'], regenpak: ['bovenlijf', 'broek'], beschermpak: ['bovenlijf', 'broek'], skimasker: ['gezicht', 'oor'] };
  // De Dievenoverall telt als drie Dievenpak-stukken voor set en uitstraling (06 §6.4).
  const TELT_ALS = { dievenoverall: 3 };
  // Waar de tas zit (06 §6.1), per snit.
  const TAS_PLEK = { rugzak: 'rug', bezorgbox: 'rug', heuptas: 'borst', sporttas: 'hand' };

  // Winkels in het klikspel (FEITEN §7.5, D93). Samen verkopen ze elk stuk met effect behalve Legendarisch.
  const WINKELS = {
    'lange-markt': { naam: 'Lange Markt', stad: 'Dijkmarkt', past: (s) => (s.zeldzaamheid === 'G' || s.zeldzaamheid === 'O') && s.rang <= 5 },
    schapenstraat: { naam: 'Schapenstraat', stad: 'Maatwerk', past: (s) => (s.zeldzaamheid === 'O' && s.rang >= 3 && s.rang <= 6) || s.zeldzaamheid === 'Z' },
    lindenstraat: { naam: 'Lindenstraat', stad: 'Boetiek Van Lennep', past: (s) => s.zeldzaamheid === 'E' },
  };
  // Legendarisch: alleen verdienen, elk met een route in het klikspel (06 §6.6, advies 08 §3.5).
  const VERDIENEN = {
    dievenoverall: 'Haal 5 sterren op alle kraakklussen.',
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

  /* ---------------------------------------------------------------- de stukken ----
     plek|id|naam|stijl|zeldzaamheid|rang|snit|voor (v/m/n)|effecten|kleurvarianten (de eerste is de basiskleur)[|pakket]
     Een kleurvariant met `@2` hoort bij pakket 2: hij staat in `later` (niet in `varianten`) tot Persoon.PAKKET zo ver is.
     Zonder pakket hoort een stuk bij de lancering (pakket 1). Een stuk uit een later pakket staat er wel, maar telt nergens
     mee en ligt in geen winkel tot Persoon.PAKKET zo ver is (BOUWPLAN M3: wat de referentietest niet haalt, gaat naar 2).
     Effecten uit de generator `maakFx` van de proef (06 §6.4), met de uitzonderingen voor de twee bedekkers. Kleurvarianten
     zijn namen; de kleuren komen uit de woordenlijst hieronder en daarmee alleen uit de paletten van het model. */
  const RIJEN = `
    hoofd|pet|Zwarte pet, klep laag|grijs|G|0|pet|n|heat:4,kans:1,buit:-2|zwart,antraciet,marine,olijf
    hoofd|muts|Gebreide muts|grijs|G|1|beanie|n|heat:4,kans:1,buit:-2|zwart,antraciet,grijs,marine,zand,olijf
    hoofd|kadecap|Kade 13 cap|vechter|G|0|pet|n|en:1,buit:1,heat:-1|zwart,rood,wit,geel,antraciet
    hoofd|zwaluwband|Zwaluw zweetband|atleet|G|1|zweetband|n|vl:5,en:1,buit:-1|wit,zwart,rood,blauw,marine
    hoofd|zbeanie|Nachtuil beanie|dief|O|3|beanie|n|kans:1,heat:4,xp:-1|zwart,antraciet
    hoofd|bucket|Vissershoedje|werk|O|4|bucket|n|cd:4,buit:2,vl:-4|oranje,geel,marine,grijs
    hoofd|helm|Motorhelm met donker vizier|atleet|Z|7|helm|n|vl:10,en:3,buit:-4|wit,zwart,rood
    hoofd|skimask|Skimasker|dief|Z|8|skimasker|n|kans:1,heat:5,vl:6,xp:-2|zwart,antraciet
    hoofd|tacpet|IJzerkop pet met nachtkijker|tac|Z|10|pet|n|kans:1,vl:10,heat:-5|zwart,kaki
    hoofd|snapback|Snapback met gouden logo|patser|O|3|pet|n|buit:2,ink:4,heat:-4|zwart,wit,rood,marine
    hoofd|baret|Fluwelen baret|nacht|Z|9|baret|n|cd:1,xp:5,en:-2|zwart,paars,bordeaux,petrol
    hoofd|vilthoed|Vilten hoed met lint|zaken|E|12|gleufhoed|m|ink:6,xp:4,vl:-14|antraciet,bruin,zwart
    hoofd|bontmuts|Bontmuts|patser|E|14|bontmuts|n|buit:6,ink:3,heat:-9|bruin,zwart
    hoofd|lupohoed|Gleufhoed van Maison Lupo|zaken|L|17|gleufhoed|n|ink:6,xp:4,cd:4,vl:-18|antraciet,zwart
    gezicht|leesbril|Leesbril met dun montuur|zaken|G|1|bril|n|ink:3,xp:1,vl:-3|zwart,goud,zilver,bruin
    gezicht|mondkap|Zwart mondkapje|grijs|G|0|mondkap|n|heat:4,kans:1,buit:-2|zwart,wit,antraciet
    gezicht|sportbril|Kwiek sportbril|atleet|O|4|sportbril|n|vl:6,en:2,buit:-2|zwart,wit,rood,blauw
    gezicht|piloot|Pilotenzonnebril|patser|O|5|zonnebril|n|buit:2,ink:4,heat:-4|goud,zilver,zwart,staal
    gezicht|nekwarmer|Nachtuil nekwarmer|dief|O|5|nekwarmer|n|kans:1,heat:4,xp:-1|zwart,antraciet
    gezicht|grill|Gouden grill|patser|Z|9|grill|n|buit:3,ink:5,heat:-6|goud,rosé
    gezicht|clubbril|Ronde clubbril|nacht|Z|8|zonnebril|n|cd:1,xp:5,en:-2|zwart,goud,roze,lila
    gezicht|veiligheid|Grachtwerk veiligheidsbril|werk|G|2|veiligheidsbril|n|cd:2,buit:2,vl:-3|lichtgrijs,geel
    gezicht|tacbril|IJzerkop schietbril|tac|E|13|sportbril|n|kans:1,vl:9,en:2,heat:-10|zwart,kaki
    gezicht|diagrill|Diamanten grill|patser|L|18|grill|n|buit:6,ink:5,heat:-10|zilver
    nek|plaatje|Kettinkje met een plaatje van je oma|grijs|G|0|ketting|n|heat:4,kans:1,buit:-2|goud,zilver
    nek|bandana|Bandana|vechter|G|1|sjaal|n|en:1,buit:1,heat:-1|zwart,rood,wit,geel,antraciet,olijf
    nek|zilver|Zilveren schakelketting|patser|G|2|ketting|n|buit:1,ink:3,heat:-2|zilver,staal
    nek|das|Zijden das|zaken|O|4|das|m|ink:3,xp:2,vl:-5|marine,antraciet,zwart,kameel,grijs,bordeaux,room,staalblauw
    nek|dogtag|Hondenpenning|vechter|O|4|ketting|n|en:2,buit:1,heat:-3|staal,zwart staal
    nek|sjaal|Kasjmier sjaal|zaken|Z|9|sjaal|n|ink:4,xp:3,vl:-8|marine,antraciet,zwart,kameel,grijs
    nek|vlinder|Vlinderdas van zijde|nacht|Z|10|vlinderdas|n|cd:1,xp:5,en:-2|zwart,paars,bordeaux,petrol,roze
    nek|goud|Gouden schakelketting|patser|Z|8|ketting|n|buit:3,ink:5,heat:-6|goud,rosé
    nek|cuban|Cubaanse schakel van Dukaat|patser|E|13|ketting|n|buit:6,ink:3,heat:-9|goud,rosé
    nek|medaillon|Medaillon met foto|grijs|E|12|ketting|n|heat:5,kans:1,cd:5,buit:-3|goud,zilver
    nek|iced|Hanger vol diamanten|patser|L|17|ketting|n|buit:6,ink:5,heat:-10|zilver
    bovenlijf|hemd|Wit hemd|vechter|G|0|hemd|n|en:1,buit:1,heat:-1|wit,zwart,grijs
    bovenlijf|tee|Effen T-shirt|grijs|G|0|tee|n|heat:4,kans:1,buit:-2|wit,zwart,grijs,marine,rood,flessengroen,zand,lichtblauw
    bovenlijf|voetbal|Voetbalshirt nummer 10|atleet|G|1|tee|n|vl:5,en:1,buit:-1|wit,zwart,rood,blauw,marine,oranje
    bovenlijf|werkshirt|Grachtwerk werkshirt|werk|G|1|overhemd|n|cd:4,buit:1,vl:-3|oranje,geel,marine,grijs
    bovenlijf|hoodie|Kade 13 hoodie|vechter|O|2|hoodie|n|en:2,buit:1,heat:-3|zwart,rood,wit,geel,antraciet,olijf,kaki,blauw
    bovenlijf|zhoodie|Zwarte hoodie zonder logo|dief|O|3|hoodie|n|kans:1,heat:4,xp:-1|zwart,antraciet
    bovenlijf|polo|Piqué polo|oud|O|3|polo|n|ink:3,heat:5,buit:-1|flessengroen,marine,kameel,room,bordeaux,bruin
    bovenlijf|tracktop|Polderpijl trainingsjack|atleet|O|4|tracktop|n|vl:6,en:2,buit:-2|wit,zwart,rood,blauw,marine,oranje
    bovenlijf|col|Coltrui van merinowol|grijs|Z|7|col|n|heat:5,kans:1,cd:4,buit:-3|zwart,antraciet,grijs,marine,zand,olijf
    bovenlijf|zijde|Zijden overhemd|nacht|Z|8|overhemd|n|cd:1,xp:5,en:-2|zwart,wit,bordeaux,paars,petrol,roze
    bovenlijf|tacshirt|IJzerkop gevechtsshirt|tac|Z|9|tacshirt|n|kans:1,vl:10,heat:-5|zwart,kaki,olijf
    bovenlijf|overhemd|Maatoverhemd met manchetknopen|zaken|Z|10|overhemd|n|ink:6,xp:2,vl:-8|marine,antraciet,zwart,kameel,grijs
    bovenlijf|velours|Velours trainingsjack|patser|Z|8|tracktop|n|buit:3,ink:5,heat:-6|bordeaux,zwart,marine,flessengroen
    bovenlijf|satijn|Satijnen blouse|nacht|E|12|blouse|v|cd:5,xp:4,en:-2|zwart,wit,bordeaux,roze,lila
    bovenlijf|designer|Casa Bruno overhemd met barokprint|patser|E|14|overhemd|n|buit:6,ink:3,heat:-9|zwart/goud,wit/goud,marine/goud
    jas|spijkerjack|Spijkerjack|grijs|G|1|jack|n|heat:4,kans:1,buit:-2|blauw,lichtblauw,zwart
    jas|windjack|Kade 13 windjack|vechter|G|0|jack|n|en:1,buit:1,heat:-1|zwart,rood,wit,geel,antraciet
    jas|werkjas|Werkjas met reflectiestrepen|werk|O|3|jack|n|cd:5,buit:2,vl:-6|oranje,geel,marine
    jas|bodywarmer|Grachtwerk bodywarmer|werk|O|4|bodywarmer|n|cd:4,buit:2,vl:-4|oranje,geel,marine,grijs,kaki
    jas|bomber|Bomberjack|atleet|O|4|bomber|n|vl:6,en:2,buit:-2|wit,zwart,rood,blauw,marine
    jas|leer|Leren jack|vechter|Z|7|leer|n|en:2,buit:3,heat:-6|zwart leer,bruin leer,cognac leer,bordeaux leer
    jas|tacvest|IJzerkop vest met vakken|tac|Z|9|tacvest|n|kans:1,vl:10,heat:-5|zwart,kaki,olijf
    jas|trench|Trenchcoat|zaken|Z|9|trench|n|ink:4,xp:3,vl:-8|marine,antraciet,zwart,kameel
    jas|colbert|Colbert met krijtstreep|zaken|Z|8|colbert|n|ink:6,xp:2,vl:-8|marine,antraciet,zwart,kameel,grijs,bordeaux
    jas|clubjas|Fluwelen clubjas|nacht|E|12|colbert|n|cd:5,xp:4,en:-2|zwart,paars,bordeaux,petrol,flessengroen
    jas|regenjas|Nachtuil regenjas|dief|E|12|trench|n|kans:1,heat:5,vl:7,xp:-2|zwart,antraciet
    jas|bont|Bontjas|patser|E|14|bontjas|n|buit:6,ink:3,heat:-9|room,bruin,zwart
    jas|kroko|Krokodillenleren jas|patser|L|17|leer|n|buit:6,ink:5,heat:-10|zwart leer,cognac leer
    jas|kasjmier|Kasjmier overjas van Maison Lupo|zaken|L|18|trench|n|ink:6,xp:4,cd:4,vl:-18|kameel,antraciet,marine
    jas|dievenoverall|Dievenoverall van Nachtuil|dief|L|16|overall|n|kans:1,heat:5,vl:10,xp:-3|zwart
    handen|bokswraps|Bokswraps|vechter|G|1|wraps|n|en:2,heat:-2|zwart,rood,wit,geel
    handen|werkhand|Werkhandschoenen|werk|G|2|handschoen|n|cd:5,vl:-2|oranje,geel,marine
    handen|fietshand|Kwiek fietshandschoenen|atleet|O|4|handschoen|n|vl:6,en:2,buit:-2|wit,zwart,rood,blauw
    handen|lederhand|Dunne leren handschoenen|dief|O|5|handschoen|n|kans:1,heat:4,xp:-1|zwart leer,bruin leer
    handen|tachand|IJzerkop handschoenen|tac|Z|9|handschoen|n|kans:1,vl:10,heat:-5|zwart,kaki
    handen|kanthand|Kanten handschoenen|nacht|Z|10|handschoen|v|cd:1,xp:5,en:-2|zwart,wit,bordeaux|2
    handen|rijhand|Autohandschoenen van hertenleer|zaken|E|13|handschoen|n|ink:6,xp:4,vl:-14|cognac leer,bruin leer,zwart leer
    handen|goudhand|Handschoenen met gouden knokkels|patser|E|15|handschoen|n|buit:6,ink:3,heat:-9|zwart leer,bruin leer
    pols|digitaal|Digitaal horloge met stopwatch|atleet|G|0|horloge|n|vl:5,en:1,buit:-1|zwart,wit,rood,blauw
    pols|armband|Leren armband|vechter|G|1|band|n|en:1,buit:1,heat:-1|zwart leer,bruin leer,cognac leer
    pols|duik|Stalen duikhorloge|grijs|O|4|horloge|n|heat:3,kans:1,buit:-1|staal,zwart staal,staal/marine
    pols|smart|Slim horloge|nacht|O|5|horloge|n|cd:4,xp:2,en:-1|zwart,wit,roze,lila
    pols|tacwatch|IJzerkop veldhorloge|tac|Z|8|horloge|n|kans:1,vl:10,heat:-5|zwart,kaki
    pols|chrono|Chronograaf van Tijdgenoot|zaken|Z|9|horloge|n|ink:6,xp:2,vl:-8|staal,goud,staal/marine
    pols|zilverarm|Zilveren armband|grijs|Z|8|band|n|heat:5,kans:1,cd:4,buit:-3|zilver,staal
    pols|tennis|Tennisarmband met steentjes|nacht|E|12|band|v|cd:5,xp:4,en:-2|zilver,goud
    pols|regent|Gouden Tijdgenoot Regent|zaken|E|14|horloge|n|ink:6,xp:4,vl:-14|goud,rosé
    pols|bangle|Gouden bangle|patser|E|13|band|n|buit:6,ink:3,heat:-9|goud,rosé
    pols|icedw|Horloge vol diamanten|patser|L|18|horloge|n|buit:6,ink:5,heat:-10|goud
    ring|trouw|Gladde trouwring|grijs|G|0|ring|n|heat:4,kans:1,buit:-2|goud,zilver
    ring|silicoon|Siliconen ring|atleet|G|1|ring|n|vl:10,buit:-1|zwart,wit,rood,blauw,mos
    ring|duim|Stalen duimring|vechter|O|3|ring|n|en:3,heat:-4|staal,zwart staal
    ring|zegel|Zilveren zegelring|oud|O|5|ring|m|ink:6,buit:-1|zilver,goud
    ring|matring|Matzwarte ring|dief|Z|8|ring|n|kans:1,heat:5,xp:-1|mat zwart,mat antraciet
    ring|onyx|Onyx clubring|nacht|Z|10|ring|n|cd:1,xp:5,en:-2|goud met onyx,zilver met onyx
    ring|famring|Familiering|zaken|E|14|ring|n|ink:6,xp:4,vl:-14|goud,zilver
    ring|zwartdiamant|Ring met zwarte diamant|patser|L|18|ring|n|buit:6,ink:5,heat:-10|zilver
    broek|spijker|Spijkerbroek|grijs|G|0|jeans|n|heat:4,kans:1,buit:-2|blauw,lichtblauw,zwart,marine,grijs
    broek|jogging|Grijze joggingbroek|atleet|G|0|jogging|n|vl:5,en:1,buit:-1|grijs,zwart,marine,antraciet,wit
    broek|werkbroek|Grachtwerk werkbroek|werk|G|1|cargo|n|cd:4,buit:1,vl:-3|oranje,geel,marine
    broek|kort|Korte sportbroek|vechter|G|0|kort|n|en:1,buit:1,heat:-1|zwart,rood,wit,geel,antraciet
    broek|cargo|Cargobroek|tac|O|4|cargo|n|kans:1,vl:6,heat:-4|zwart,kaki,olijf,antraciet
    broek|trackbroek|Polderpijl trainingsbroek|atleet|O|3|jogging|n|vl:6,en:2,buit:-2|wit,zwart,rood,blauw,marine,oranje
    broek|chino|Chino|oud|O|3|pantalon|n|ink:3,heat:5,buit:-1|flessengroen,marine,kameel,room,bordeaux,bruin
    broek|velbroek|Velours broek|patser|O|4|jogging|n|buit:2,ink:4,heat:-4|bordeaux,zwart,marine,flessengroen
    broek|pantalon|Wollen pantalon|zaken|Z|8|pantalon|n|ink:6,xp:2,vl:-8|marine,antraciet,zwart,kameel,grijs
    broek|leerbroek|Leren broek|nacht|Z|9|skinny|n|cd:1,xp:5,en:-2|zwart leer,bruin leer,bordeaux leer
    broek|tacbroek|IJzerkop broek met kniestukken|tac|Z|10|cargo|n|kans:1,vl:10,heat:-5|zwart,kaki
    broek|witlinnen|Witte linnen broek van Casa Bruno|patser|E|13|pantalon|n|buit:6,ink:3,heat:-9|wit,room
    broek|lupobroek|Zijden pantalon van Maison Lupo|zaken|E|15|pantalon|n|ink:6,xp:4,vl:-14|marine,antraciet,zwart
    schoenen|slippers|Badslippers met witte sokken|vechter|G|0|slipper|n|en:1,buit:1,heat:-1|zwart,blauw,rood
    schoenen|gympen|Zachte zwarte gympen|dief|G|1|sneaker|n|kans:1,heat:5,xp:-2|zwart,antraciet
    schoenen|canvas|Canvas sneakers|grijs|G|0|sneaker|n|heat:4,kans:1,buit:-2|wit,zwart,marine,rood,room,olijf
    schoenen|werkschoen|Werkschoenen met stalen neus|werk|G|2|kist|n|cd:4,buit:1,vl:-3|oranje,geel
    schoenen|zwaluw|Zwaluw Tag|atleet|O|2|sneaker|n|vl:6,en:2,buit:-2|wit,zwart,rood,blauw,marine,oranje
    schoenen|kisten|Legerkisten|vechter|O|3|kist|n|en:2,buit:1,heat:-3|zwart,rood,wit
    schoenen|instappers|Suède instappers|zaken|O|5|net|n|ink:3,xp:2,vl:-5|kameel,bruin,marine,zwart
    schoenen|kwiek|Kwiek Runner 9|atleet|Z|8|sneaker|n|vl:10,en:3,buit:-4|wit,zwart,rood,blauw,marine
    schoenen|tackist|IJzerkop kisten|tac|Z|9|kist|n|kans:1,vl:10,heat:-5|zwart,kaki
    schoenen|chelsea|Chelsea boots|nacht|Z|8|kist|n|cd:1,xp:5,en:-2|zwart,bruin,bordeaux,cognac
    schoenen|zstealth|Zwaluw Tag Stealth|dief|Z|9|sneaker|n|kans:1,heat:5,xp:-1|zwart,antraciet
    schoenen|lakpumps|Lakpumps van Fluweel & Zn met gouden hak|nacht|E|12|hak|v|cd:5,xp:4,en:-2|zwart lak,bordeaux lak,roze lak,paars lak
    schoenen|asfalt|Asfalt Hoogbouw|patser|E|13|sneaker|n|buit:6,ink:3,heat:-9|wit,zwart,bordeaux
    schoenen|slang|Laarzen van slangenleer|patser|E|15|kist|n|buit:6,ink:3,heat:-9|bruin,zwart
    schoenen|lupoloafer|Loafers van Maison Lupo|zaken|L|18|net|n|ink:6,xp:4,cd:4,vl:-18|cognac,zwart
    hoofd|hoofdbandana|Bandana om je hoofd|grijs|G|0|bandana|n|heat:4,kans:1,buit:-2|zwart,zand,bordeaux,flessengroen,marine,oudroze,grijs,bloemprint
    hoofd|bouwhelm|Grachtwerk bouwhelm met stickers|werk|G|1|bouwhelm|n|cd:2,buit:2,vl:-3|wit,geel,oranje,blauw
    hoofd|flatcap|Platte pet van tweed|oud|G|2|flatcap|m|ink:3,heat:3,buit:-1|visgraat grijs,tweed bruin,marine,ruit groen
    hoofd|kepie|Uitkijk beveiligingspet|werk|O|6|kepie|n|cd:4,buit:2,vl:-4|zwart,donkerblauw
    gezicht|hoornbril|Hoornen bril|oud|G|1|bril|n|ink:3,heat:3,buit:-1|schildpad,zwart,honing,doorzichtig
    gezicht|katoog|Grote zonnebril met kattenoog|nacht|O|4|zonnebril-groot|v|cd:4,xp:2,en:-1|zwart,schildpad,wit,rood
    oor|oorring|Zilveren ringetjes|grijs|G|0|oorring|n|heat:4,kans:1,buit:-2|zilver,goud,zwart staal
    oor|oordop|Draadloze oordopjes|atleet|G|1|oordop|n|vl:10,buit:-1|wit,zwart,mint
    oor|creolen|Grote gouden creolen|patser|O|3|oorring|v|buit:4,heat:-3|goud,rosé,zilver
    oor|parels|Parelhangers|oud|Z|8|oorhanger|v|ink:6,heat:5,buit:-2|witte parel,grijze parel,goud
    oor|knopjes|Diamanten knopjes|nacht|Z|10|oorknop|n|cd:1,xp:5,en:-2|wit,zwart
    nek|lanyard|Koord met toegangspasje|werk|G|0|lanyard|n|cd:2,buit:2,vl:-3|blauw,rood,groen,zwart
    nek|gebreid|Dikke gebreide sjaal|grijs|G|1|sjaal|n|heat:4,kans:1,buit:-2|antraciet,kameel,bordeaux,flessengroen,ruit grijs,mosterd
    nek|naamketting|Naamketting|patser|G|1|ketting|n|buit:1,ink:3,heat:-2|goud,zilver,rosé
    nek|streepdas|Gestreepte das|zaken|G|2|das|m|ink:3,xp:1,vl:-3|marine/rood,groen/goud,bordeaux/marine,grijs/zwart,blauw/wit,zwart effen
    nek|parelketting|Parelketting met één streng|oud|Z|7|ketting|v|ink:6,heat:5,buit:-2|wit,roze,grijs
    bovenlijf|croptop|Kort topje|vechter|G|0|croptop|v|en:1,buit:1,heat:-1|wit,zwart,grijs gemêleerd,lila,rood
    bovenlijf|sweater|Sweater met ronde hals|grijs|G|1|sweater|n|heat:4,kans:1,buit:-2|grijs gemêleerd,marine,zwart,zand,flessengroen,bordeaux,oudroze
    bovenlijf|kersttrui|Foute kersttrui|vechter|G|2|sweater|n|en:1,buit:1,heat:-1|rood met rendier,groen met boom,marine met sneeuw,zwart met lampjes
    bovenlijf|zomerjurk|Zomerjurk met bloemen|grijs|O|3|jurk-a|v|heat:3,kans:1,buit:-1|bloem blauw,bloem rood,effen geel,stip zwart/wit,effen olijf,ruit
    bovenlijf|strikblouse|Blouse met strik|zaken|O|4|blouse|v|ink:3,xp:2,vl:-5|wit,zwart,bordeaux,lichtblauw
    bovenlijf|kokerjurk|Kokerjurk tot de knie|zaken|Z|8|jurk-koker|v|ink:6,xp:2,vl:-8|zwart,marine,bordeaux,kameel,krijtstreep
    jas|hesje|Uitkijk veiligheidshesje|werk|G|0|hesje|n|cd:4,buit:1,vl:-3|geel,oranje,geel met opdruk
    jas|regenpak|Regenpak (jas en broek)|werk|G|0|regenpak|n|cd:4,buit:3,vl:-5|geel,marine,groen,doorzichtig@2
    jas|bezorgjas|Snelbord bezorgjas|werk|O|3|jack|n|cd:4,buit:2,vl:-4|mosterd/donkerblauw,zwart
    jas|donsjas|Zwarte donsjas zonder logo|grijs|O|4|donsjas|n|heat:3,kans:1,buit:-1|zwart,olijf,marine,room,glans zwart,zilver
    jas|blazer|Getailleerde blazer|zaken|O|5|colbert|v|ink:3,xp:2,vl:-5|zwart,marine,kameel,ruit grijs,wit
    jas|parka|Parka met bontrand|patser|Z|9|parka|n|buit:3,ink:5,heat:-6|zwart,marine,olijf,rood
    jas|tweed|Tweed colbert met elleboogstukken|oud|Z|10|colbert|n|ink:6,heat:5,buit:-2|tweed bruin,tweed groen,visgraat grijs
    jas|smoking|Smoking met satijnen revers van Maison Lupo|zaken|E|16|colbert|n|ink:6,xp:4,vl:-14|zwart,nachtblauw,wit
    handen|wanten|Gebreide wanten|grijs|G|0|want|n|heat:4,kans:1,buit:-2|antraciet,rood,marine,mosterd,noors patroon
    handen|wegwerp|Wegwerphandschoenen|werk|G|1|handschoen|n|cd:5,vl:-2|blauw,wit,zwart
    handen|motorhand|Toerental motorhandschoenen|atleet|O|6|handschoen|n|vl:6,en:2,buit:-2|zwart,bruin,zwart/rood
    pols|kralen|Kralenarmbandjes|vechter|G|0|band|n|en:1,buit:1,heat:-1|zwart,houtkleur,turquoise,wit/goud,regenboog,tijgeroog
    pols|schakelarm|Gouden schakelarmband|patser|O|6|band|n|buit:2,ink:4,heat:-4|goud,rosé
    pols|damesgoud|Klein gouden horloge van Tijdgenoot|oud|Z|9|horloge|v|ink:6,heat:5,buit:-2|goud,staal,goud/staal
    pols|openwerk|Tijdgenoot met open uurwerk|zaken|L|19|horloge|n|ink:6,xp:4,cd:4,vl:-18|platina
    ring|cocktail|Cocktailring met grote steen|nacht|O|6|ring|v|cd:4,xp:2,en:-1|robijn,smaragd,saffier,onyx
    ring|peetvader|Zegelring van de Peetvader|patser|L|19|ring|n|buit:6,ink:5,heat:-10|goud met onyx
    tas|heuptas|Kade 13 schoudertasje|vechter|G|0|heuptas|n|en:1,buit:1,heat:-1|zwart,camouflage,reflecterend zilver,kaki,wit,rood nylon
    tas|rugzak|Zwarte rugzak zonder opdruk|grijs|G|0|rugzak|n|heat:4,kans:1,buit:-2|zwart,antraciet,marine,olijf,kameel
    tas|sporttas|Polderpijl sporttas|atleet|G|1|sporttas|n|vl:5,en:1,buit:-1|zwart/wit,marine/rood,grijs,signaaloranje,flessengroen
    tas|bezorgbox|Snelbord bezorgrugzak|werk|G|2|bezorgbox|n|cd:4,buit:1,vl:-3|mosterd/donkerblauw,wit,zwart zonder opdruk
    tas|slingtas|Nachtuil slingtas met één band|dief|Z|7|heuptas|n|kans:1,heat:5,xp:-1|zwart,antraciet
    tas|weekendtas|Weekendtas van Dukaat, rits half open|patser|L|19|sporttas|n|buit:6,ink:5,heat:-10|zwart leer met briefjes
    broek|legging|Legging|atleet|G|0|legging|v|vl:5,en:1,buit:-1|zwart,grijs,marine,bordeaux,camouflage,olijf
    broek|plooirok|Geruite plooirok|oud|O|3|rok-plooi|v|ink:3,heat:5,buit:-1|ruit groen/marine,ruit rood/zwart,effen marine,grijs
    broek|stretch|Zwarte stretchbroek|dief|O|4|skinny|n|kans:1,heat:4,xp:-1|zwart,antraciet
    broek|kokerrok|Kokerrok|zaken|O|4|rok-koker|v|ink:3,xp:2,vl:-5|zwart,marine,antraciet,kameel,krijtstreep
    broek|wijd|Wijde broek met hoge taille|nacht|Z|8|wijd|n|cd:1,xp:5,en:-2|zwart,room,kameel,krijtstreep,satijn groen
    broek|motorbroek|Toerental motorbroek met kniestukken|atleet|Z|10|skinny|n|vl:10,en:3,buit:-4|zwart,zwart/rood
    schoenen|regenlaars|Regenlaarzen|werk|G|0|regenlaars|n|cd:4,buit:1,vl:-3|groen,zwart,geel,marine,bloemprint
    schoenen|grof|Grove sneakers|vechter|O|3|sneaker-grof|n|en:2,buit:1,heat:-3|wit/grijs,zwart,room/groen,wit/rood,zilver
    schoenen|bootschoen|Bootschoenen|oud|O|4|net|n|ink:3,heat:5,buit:-1|bruin,marine,cognac,wit
    schoenen|enkellaars|Enkellaarsjes met blokhak|zaken|O|5|laars-hak|v|ink:3,xp:2,vl:-5|zwart,cognac,suède kameel,bordeaux
    schoenen|kniehoog|Laarzen tot de knie|nacht|Z|9|laars-hoog|v|cd:1,xp:5,en:-2|zwart leer,zwart lak,bruin suède,wit
    schoenen|motorlaars|Toerental motorlaarzen|atleet|Z|11|kist|n|vl:10,en:3,buit:-4|zwart,bruin
    schoenen|ruiter|Ruiterlaarzen van Ter Hoeve|oud|E|15|laars-hoog|n|ink:5,heat:4,xp:3,buit:-4|cognac,zwart,donkerbruin
    jas|winterwerk|Grachtwerk winterwerkjas|werk|Z|7|jack|n|cd:4,buit:4,vl:-8|oranje/grijs,marine,zwart
    schoenen|gwkisten|Grachtwerk kisten|werk|Z|8|kist|n|cd:4,buit:4,vl:-8|bruin,zwart,geel
    hoofd|gwhelm|Grachtwerk veiligheidshelm met vizier|werk|Z|9|bouwhelm|n|cd:4,buit:4,vl:-8|wit,oranje,mat zwart
    jas|kadedons|Kade 13 donsjack|vechter|Z|8|donsjas|n|en:2,buit:3,heat:-6|zwart,geel/zwart,rood,camouflage
    schoenen|kadehoog|Kade 13 grove sneakers, hoog|vechter|Z|9|sneaker-grof|n|en:2,buit:3,heat:-6|zwart/geel,wit,rood,zilver
    bovenlijf|kampioen|Polderpijl kampioensjack|atleet|E|13|tracktop|n|vl:9,en:3,buit:-3|marine/oranje,zwart/goud,wit/rood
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
  const STUKKEN = RIJEN.trim().split('\n').map((regel) => {
    const [plek, id, naam, stijl, zeld, rang, snit, voor, fxTekst, varTekst, pakTekst] = regel.trim().split('|');
    const fx = {};
    for (const paar of fxTekst.split(',')) { const [k, v] = paar.split(':'); fx[k] = Number(v); }
    const s = {
      id, naam, plek, stijl, merk: MERKEN.find((m) => naam.includes(m)) || STIJLEN[stijl].merken[0],
      zeldzaamheid: zeld, rang: Number(rang), snit, voor, pakket: pakTekst ? Number(pakTekst) : 1, fx,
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
    s.winkels = s.pakket <= Persoon.PAKKET ? Object.keys(WINKELS).filter((w) => WINKELS[w].past(s)) : [];
    s.verdienen = VERDIENEN[id] || null;
    if (plek === 'tas') s.tasPlek = TAS_PLEK[snit] || 'rug';
    if (BEDEKT[snit]) s.bedekt = BEDEKT[snit].slice();
    if (TELT_ALS[id]) s.teltAls = TELT_ALS[id];
    return s;
  });
  const PER_ID = {};
  for (const s of STUKKEN) if (!PER_ID[s.id]) PER_ID[s.id] = s;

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
  const LANCERING = { stukken: 183, snitten: 85, varianten: 654 };
  // Stijlbesluit 11 december (docs/revamp/bouw/STIJL.md §1): geen religieuze kleding of symbolen, nergens in het spel.
  const VERBODEN = ['hoofddoek', 'wikkel', 'kruis', 'kruisje', 'keppel', 'kippa', 'tulband', 'boerka', 'niqab', 'nikab', 'sluier', 'rozenkrans',
    'davidster', 'halve maan', 'pentagram', 'bidkralen', 'tesbih', 'habijt', 'priesterboord', 'tallit', 'gebedskleed'];
  const religieus = (t) => VERBODEN.some((w) => new RegExp('(^|[^a-zà-ÿ])' + w + '($|[^a-zà-ÿ])', 'i').test(t));
  function controle() {
    const f = BOUWFOUTEN.slice();
    const ids = new Set(), namen = new Set();
    let varianten = 0;
    const snitten = new Set();
    for (const s of STUKKEN) {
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
        if (s.pakket <= Persoon.PAKKET && !s.winkels.length) f.push(w + ': in geen winkel te koop');
      }
      if (!Number.isInteger(s.pakket) || s.pakket < 1) f.push(w + ': pakket');
      if (s.pakket > Persoon.PAKKET && s.winkels.length) f.push(w + ': ligt in een winkel maar hoort bij een later pakket');
      for (const t of [s.id, s.naam, s.snit].concat(s.varianten.concat(s.later || []).map((v) => v.naam))) if (religieus(t)) f.push(`${w}: religieus stuk of symbool ("${t}")`);
    }
    const nu = STUKKEN.filter((s) => s.pakket <= Persoon.PAKKET);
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
      plekken: PLEKKEN, verbergbaar: VERBERGBAAR, bedekt: BEDEKT, teltAls: TELT_ALS, winkels,
      prijs: 'rond(f[zeldzaamheid] × I(rang van het stuk)); variant max(€ 50, 10%); Legendarisch alleen verdienen',
      stukken: STUKKEN,
    }));
  }

  const vries = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const k of Object.keys(o)) vries(o[k]); } return o; };
  const api = {
    VERSIE, EFFECTEN, EFFECT_NAAM, PLAFOND, PLAFOND_STUKKEN, PER_STUK, UITSTRALING_FX, GEWICHT, ZELDZAAMHEID, ZELDZAAMHEID_ORDE,
    PLEKKEN, VERBERGBAAR, KLUSSOORTEN, UITSTRALING, STIJLEN, MERKEN, BEDEKT, TELT_ALS, WINKELS, STUKKEN, PER_ID, LANCERING, VERBODEN,
    fx, stukken, lees, outfitPlaatsen, speelwaarde, controle, alsJson, prijsRond: rondCent, religieus,
  };
  for (const k of Object.keys(api)) if (k === k.toUpperCase() || k === 'PER_ID') vries(api[k]);

  // Op het personagemodel: Persoon.fx voor de effecten (klikspel en server), Persoon.stukken voor `spec`.
  Persoon.fx = fx;
  Persoon.stukken = stukken;

  // node gedeeld/persoon/catalogus.js: schrijf catalogus.json en controleer.
  if (typeof require === 'function' && typeof module === 'object' && require.main === module) {
    const fs = require('fs'), path = require('path');
    fs.writeFileSync(path.join(__dirname, 'catalogus.json'), JSON.stringify(alsJson(), null, 1) + '\n');
    const fouten = controle();
    const tel = (k) => { const t = {}; for (const s of STUKKEN) t[s[k]] = (t[s[k]] || 0) + 1; return t; };
    const lanc = STUKKEN.filter((s) => s.pakket <= Persoon.PAKKET);
    console.log(`lancering: ${lanc.length} stukken, ${new Set(lanc.map((s) => s.snit)).size} snitten, ` +
      `${lanc.reduce((n, s) => n + s.varianten.length, 0)} kleurvarianten; later: ` +
      STUKKEN.filter((s) => s.pakket > Persoon.PAKKET).map((s) => `${s.id} (pakket ${s.pakket})`).join(', '));
    console.log('per plek', tel('plek'));
    console.log('per stijl', tel('stijl'));
    console.log('per zeldzaamheid', tel('zeldzaamheid'));
    console.log(fouten.length ? 'FOUTEN:\n' + fouten.join('\n') : 'controle: alles in orde');
    if (fouten.length) process.exitCode = 1;
  }
  return api;
});
