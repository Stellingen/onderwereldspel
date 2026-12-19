/* teksten/uitrusting.js (M3-07): de teksten van Jij › Uitrusting (ontwerp 06 §6.3 tot §6.8, 03 §4.7 en §7).
 * Wat een stuk oplevert en wat het kost, zeggen we in gewone woorden; daarnaast een korte chip met het getal. Een nadeel op
 * wachttijd of hitte is "+3% wachttijd" (06 §6.7). Geen "perks" of "nerfs". Bedragen en tijden vult de pagina in.
 *
 * In de browser: OW.teksten.uitrusting. In Node: require. Alles gaat door scripts/tekst-check.js.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.teksten = wortel.OW.teksten || {};
    wortel.OW.teksten.uitrusting = mod;
    if (wortel.OW.gestart && wortel.OW.na) wortel.OW.na(false);
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  var MIN = '−';
  var MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
  var getal = function (n) { return String(Math.round(Math.abs(n) * 10) / 10).replace('.', ','); };

  return Object.freeze({
    titel: 'Uitrusting',
    zin: 'Wat je draagt en wat het je oplevert of kost.',
    laden: 'Je kast wordt opgehaald.',
    fout: 'Je kast kon niet worden opgehaald.',
    opnieuw: 'Opnieuw proberen',
    pop: function (naam) { return naam ? naam + ' in wat je nu draagt' : 'Jij in wat je nu draagt'; },

    tabs: Object.freeze({ kast: 'Jouw kast', winkels: 'Winkels', verzameling: 'Verzameling', achtergrond: 'Achtergrond' }),
    alles: 'Alles',
    plekken: Object.freeze({
      hoofd: 'Hoofd', gezicht: 'Gezicht', mond: 'Mond', oor: 'Oor', nek: 'Nek', bovenlijf: 'Bovenlijf', jas: 'Jas', overjas: 'Overjas',
      handen: 'Handen', pols: 'Pols', ring: 'Ring', riem: 'Riem', tas: 'Tas', broek: 'Broek', schoenen: 'Schoenen'
    }),
    plekKies: 'Kies een plek',
    alleVan: function (n) { return 'Alle ' + n; },
    // drie lagen bij de rang (besluit eigenaar 18 december)
    laagKies: 'Kies een laag',
    lagen: Object.freeze({ alle: 'Alle lagen', straat: 'Straat', midden: 'Midden', top: 'Top' }),
    laagVanaf: function (rang) { return 'Vanaf ' + rang; },
    leegPlek: 'Niets',
    zeld: Object.freeze({ G: 'Gewoon', O: 'Ongewoon', Z: 'Zeldzaam', E: 'Episch', L: 'Legendarisch' }), // tekst-check: uitzondering woord naam van een zeldzaamheid (FEITEN §8)

    // ---------------------------------------------------------------- effecten
    // chip: kort met het getal; voor kans een punt, de rest in procent; hitte en wachttijd tellen andersom
    chip: function (k, n) {
      var omhoog = n > 0;
      if (k === 'kans') return (omhoog ? '+' : MIN) + getal(n) + ' kans';
      // tekst-check: uitzondering woord sleutel van een effect, geen tekst
      if (k === 'heat') return getal(n) + (omhoog ? '% minder hitte' : '% meer hitte');
      if (k === 'cd') return getal(n) + (omhoog ? '% korter wachten' : '% langer wachten');
      var naam = { buit: 'buit', ink: 'inkomen', xp: 'XP', en: 'energie', vl: 'vluchten' }[k];
      return (omhoog ? '+' : MIN) + getal(n) + '% ' + naam;
    },
    // alleen het getal, zoals in de meter en het verschil: kans '+1', hitte '−4%' (minder hitte is goed), de rest '+6%'
    waarde: function (k, n) {
      if (Math.abs(n) < 0.05) return '0';
      var omhoog = n > 0;
      if (k === 'kans') return (omhoog ? '+' : MIN) + getal(n);
      // tekst-check: uitzondering woord sleutel van een effect, geen tekst
      if (k === 'heat' || k === 'cd') return (omhoog ? MIN : '+') + getal(n) + '%';
      return (omhoog ? '+' : MIN) + getal(n) + '%';
    },
    // gewone woorden: wat het oplevert (n > 0) of wat het kost (n < 0)
    effectZin: function (k, n) {
      var x = getal(n);
      var plus = {
        kans: 'Je klussen lukken vaker (+' + x + ' kans)',
        buit: 'Je neemt ' + x + '% meer buit mee',
        ink: 'Je zaken brengen ' + x + '% meer op',
        xp: 'Je leert sneller: ' + x + '% meer XP',
        en: 'Je energie komt ' + x + '% sneller terug',
        cd: 'Je wacht ' + x + '% korter tussen klussen',
        vl: 'Vluchten gaat ' + x + '% makkelijker',
        heat: 'De politie let minder op je: ' + x + '% minder hitte'
      };
      var min = {
        kans: 'Je klussen lukken minder vaak (' + MIN + x + ' kans)',
        buit: 'Je neemt ' + x + '% minder buit mee',
        ink: 'Je zaken brengen ' + x + '% minder op',
        xp: 'Je leert trager: ' + x + '% minder XP',
        en: 'Je energie komt ' + x + '% trager terug',
        cd: 'Je wacht ' + x + '% langer tussen klussen',
        vl: 'Vluchten gaat ' + x + '% moeilijker',
        heat: 'Je valt op: ' + x + '% meer hitte'
      };
      return n > 0 ? plus[k] : min[k];
    },
    effectNaam: Object.freeze({ kans: 'Kans', buit: 'Buit', ink: 'Inkomen', xp: 'XP', en: 'Energie', cd: 'Wachttijd', vl: 'Vluchten', heat: 'Hitte' }),
    levert: 'Levert op',
    kost: 'Kost je',
    reden: function (stijl, tekst) { return stijl + ': ' + tekst; },
    bedekt: 'Telt niet, zit onder je overall.',
    halfZone: 'Boven de helft telt een voordeel half',
    vol: 'Plafond bereikt',

    // ---------------------------------------------------------------- wat je outfit doet
    totaalTitel: 'Wat je outfit doet',
    totaalLeeg: 'Je draagt nog niets met een effect. Trek iets aan uit je kast of pas iets in een winkel.',
    totaalZin: 'Zo veranderen je klussen met alles wat je nu aan hebt.',
    somTitel: 'Je outfit nu',
    somPas: 'Je outfit met dit stuk',
    somPlus: 'Voordelen',
    somMin: 'Nadelen',
    somGeenPlus: 'Nog geen voordelen.',
    somGeenMin: 'Geen nadelen.',
    somLeeg: 'Je draagt nog niets met een effect. Kies iets uit je kast of pas iets in een winkel.',
    verschilTitel: 'Vergeleken met wat je nu draagt:',
    verschilErbij: function () { return 'Je draagt hier nu niets: alles hierboven komt erbij.'; },
    verschilGeen: 'Er verandert niets aan wat je outfit doet.',
    inPlaatsVan: function (naam) { return 'In plaats van ' + naam; },
    legePlek: 'Op een lege plek',
    uittrekken: function (naam) { return 'Zonder ' + naam; },
    sets: 'Sets',
    set: function (stijl, n) { return stijl + ': ' + n + (n === 1 ? ' stuk' : ' stukken'); },
    setNog: function (n, bij) { return 'nog ' + n + ' voor de bonus bij ' + bij; },
    setBonus: function (bij) { return 'bonus bij ' + bij + ' stukken telt mee'; },

    uitstraling: Object.freeze({ onopvallend: 'Onopvallend', snel: 'Snel', intimiderend: 'Intimiderend', chic: 'Chic' }),
    uitBadge: function (naam, n) { return naam + ', ' + n + ' van 12'; },
    uitGeen: 'Nog geen uitstraling',
    uitGeenZin: 'Vanaf 4 zichtbare stukken in dezelfde sfeer krijg je een uitstraling.',
    uitPast: function (soorten) { return 'Past bij ' + soorten + ': +2 kans en 5% minder hitte'; },
    uitNiet: function (soorten) { return 'Past niet bij ' + soorten + ': ' + MIN + '2 kans en 5% meer hitte'; },
    soorten: Object.freeze({ straat: 'straat', kraak: 'kraak', geweld: 'geweld', fraude: 'fraude', smokkel: 'smokkel', invloed: 'invloed' }),
    soortLijst: function (lijst) {
      if (lijst.length <= 1) return (lijst[0] || '') + 'klussen';
      return lijst.slice(0, -1).join(', ') + ' en ' + lijst[lijst.length - 1] + 'klussen';
    },

    teltNog: 'Telt mee voor je klussen over',
    teltWel: 'Telt mee voor je klussen',
    teltUitleg: 'Een outfit telt pas als hij een minuut aan is. Begin je eerder een klus, dan telt wat je daarvoor droeg.',

    // ---------------------------------------------------------------- knoppen en standen
    aantrekken: 'Aantrekken',
    uittrekkenKnop: 'Uittrekken',
    alleenTonen: 'Alleen laten zien',
    alleenTonenUitleg: 'Je ziet er zo uit, maar het effect blijft van wat je draagt.',
    verbergen: 'Verbergen',
    zichtbaar: 'Weer laten zien',
    terug: 'Terug naar wat je draagt',
    aan: 'Aan',
    getoond: 'Te zien',
    inKast: 'In je kast',
    kopen: function (prijs) { return 'Kopen voor ' + prijs; },
    verkopen: function (prijs) { return 'Verkopen voor ' + prijs; },
    verkopenVol: function (klok) { return 'Tot ' + klok + ' krijg je alles terug.'; },
    verkopenKwart: 'Je krijgt een kwart terug, op je bank.',
    verkoopNee: 'Houden',
    verkoopVraag: function (naam) { return naam + ' verkopen?'; },
    verkoopUitleg: function (bedrag) { return 'Je krijgt ' + bedrag + ' terug op je bank. Het stuk is dan weg uit je kast.'; },
    jePast: function (naam) { return 'Je past ' + naam; },
    jeDraagt: 'Je draagt dit',
    betaalMet: 'Betalen met',
    munt: Object.freeze({ zwart: 'Contant', bank: 'Bank' }),
    teWeinig: function (heb, kost, waar) { return 'Je hebt ' + heb + (waar === 'zwart' ? ' contant' : ' op de bank') + ' en dit kost ' + kost + '.'; },
    rangSlot: function (rang) { return 'Kopen kan vanaf ' + rang + '. Passen kan wel.'; },
    kopenVanaf: function (rang) { return 'Kopen vanaf ' + rang; },
    kopenNogNiet: function (rang) { return 'Kleding kopen kan vanaf ' + rang + '.'; },
    passenWel: 'Passen kan nu al: tik op een stuk en je ziet het meteen aan je personage.',
    verdienen: function (hoe) { return 'Verdienen: ' + hoe; },
    teKoop: function (winkels) { return 'Te koop: ' + winkels; },
    kleuren: function (n) { return n === 1 ? '1 kleur' : n + ' kleuren'; },

    // ---------------------------------------------------------------- winkels
    winkelZin: Object.freeze({
      'lange-markt': 'Gewone en ongewone stukken tot Inbreker. Je betaalt contant of met de bank.',
      schapenstraat: 'Ongewone stukken en alles wat zeldzaam is. Je betaalt met de bank.',
      lindenstraat: 'De duurste stukken van de stad. Je betaalt met de bank.'
    }),
    etalage: 'Vandaag in de etalage',
    etalageTot: 'tot morgen 5:00',
    nieuweEtalage: 'Nieuwe etalage over',
    etalageUitleg: 'Elke kleur ligt één keer in de 28 dagen in de etalage, voor iedereen op dezelfde dag.',
    altijd: 'Altijd te koop',
    altijdZin: 'Elk stuk in zijn eerste kleur ligt hier elke dag.',
    weer: function (datum) { return 'Weer te koop op ' + datum; },
    datum: function (s) { var d = String(s).split('-'); return (+d[2]) + ' ' + MAANDEN[+d[1] - 1]; },
    etalageLeeg: 'Vandaag ligt hier niets extra op deze plek.',

    // ---------------------------------------------------------------- kast en verzameling
    kastLeeg: 'Je kast is nog leeg',
    kastLeegZin: function (prijs) { return 'Het goedkoopste stuk op de Lange Markt kost ' + prijs + '.'; },
    naarWinkels: 'Naar de winkels',
    plekLeeg: 'Hier heb je nog niets voor.',
    verzameling: function (n, m) { return 'Je hebt ' + n + ' van ' + m + ' stukken.'; },
    verzamelingZin: 'Een stijl compleet geeft een titel in je profiel, geen effect.',
    stijlTeller: function (n, m) { return n + ' van ' + m; },

    // ---------------------------------------------------------------- outfits
    outfitsTitel: 'Outfits',
    outfitsZin: function (n) { return 'Je kunt ' + n + ' outfits bewaren en in één tik wisselen.'; },
    outfitLeeg: 'Lege plaats',
    outfitNaam: 'Naam van je outfit',
    outfitStandaard: function (i) { return 'Outfit ' + i; },
    outfitBewaar: 'Bewaar wat je nu draagt',
    outfitBewaarKort: 'Bewaren',
    outfitDraag: 'Dragen',
    outfitDraagt: 'Draag je nu',
    outfitSlot: 'Alleen dragen. Wijzigen kan weer als lid.',
    outfitMeer: 'Met VIP 4, met High roller 6 outfits.',
    outfitStukken: function (n) { return n === 1 ? '1 stuk' : n + ' stukken'; },

    // ---------------------------------------------------------------- meldingen (één zin, zonder punt)
    gekocht: function (naam) { return 'Gekocht: ' + naam; },
    gekochtZin: 'Hij hangt in je kast. Trek hem aan om het effect te krijgen.',
    verkocht: function (prijs) { return 'Verkocht voor ' + prijs; },
    bewaard: function (naam) { return 'Outfit bewaard: ' + naam; },
    gedragen: function (naam) { return 'Je draagt nu ' + naam; }
  });
});
