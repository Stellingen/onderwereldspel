/* teksten/bajes.js (M1-25): de teksten van de bajes, het gezocht-blad en de controle (ontwerp 03 §4.10, 01 §7, adviezen
 * 03-ui/09 en 10). De bajes is de plek, cel is de straf ("4 minuten cel"). Een aftelling staat als 4:05, in een zin
 * voluit ("4 minuten"). Bedragen en tijden vult de pagina in; hier staan alleen de woorden.
 *
 * In de browser: OW.teksten.bajes (paginas/bajes.js en ui/gezocht.js lezen dit bij elk tekenen). In Node: require.
 * Alles gaat door scripts/tekst-check.js.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.teksten = wortel.OW.teksten || {};
    wortel.OW.teksten.bajes = mod;
    if (wortel.OW.gestart && wortel.OW.na) wortel.OW.na(false);
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  return Object.freeze({
    // ---------------------------------------------------------------- de pagina Bajes
    titel: 'Bajes',
    zin: 'Hoe lang nog en wat je intussen kunt doen.',
    nogVast: 'Nog vast',
    vrijOm: function (klok) { return 'Vrij om ' + klok; },
    straf: function (duur) { return 'Je straf: ' + duur + ' cel'; },
    reden: Object.freeze({
      klus: function (naam) { return 'Gepakt bij ' + naam; },
      vlucht: function (naam) { return 'Op de vlucht gepakt: ' + naam; },
      auto: 'Gepakt bij het stelen van een auto',
      deal: 'Gepakt bij het dealen',
      opdracht: 'Gepakt bij een contract',
      controle: 'Opgepakt bij een controle',
      inval: 'Opgepakt bij een inval',
      anders: 'Opgepakt'
    }),
    celdeur: 'Je personage achter de deur van je cel',

    borgTitel: 'Borg betalen',
    borgUitleg: function (perMinuut) {
      return 'Borg kost ' + perMinuut + ' per minuut die je nog moet zitten. Betaal je, dan ben je meteen vrij en zakt je hitte met 20.';
    },
    borgBank: function (bedrag) { return 'Borg betalen: ' + bedrag; },
    borgBankSub: 'Van je bank',
    borgZwart: function (bedrag) { return 'Via een advocaat: ' + bedrag; },
    borgZwartSub: 'Met zwart geld, anderhalf keer zo duur',
    borgTeWeinigBank: function (heb, kost) { return 'Je hebt ' + heb + ' op de bank en de borg is ' + kost + '.'; },
    borgTeWeinigZwart: function (heb, kost) { return 'Je hebt ' + heb + ' zwart en de advocaat kost ' + kost + '.'; },
    borgLaden: 'De prijs van de advocaat wordt opgehaald.',
    borgGeen: 'Borg lukt nu niet: daarvoor heb je te weinig op de bank en te weinig zwart geld. Wat wel kan: werken in je cel (geld op je bank en korter zitten), ontsnappen, het verhoor, of je straf uitzitten.',
    keuzesLaden: 'Wat het kost, wordt opgehaald.',
    borgBetaald: 'Borg betaald. Je bent vrij.',
    advocaatBetaald: 'De advocaat heeft je vrij gekregen.',

    intussenTitel: 'Wat je intussen kunt doen',
    intussen: Object.freeze([
      Object.freeze({ naar: '/game/jij/trainen', ico: 'halter', titel: 'Trainen', sub: 'Een training loopt gewoon door. Opkikkers kunnen pas als je vrij bent.' }),
      Object.freeze({ naar: '/game/geld/bank', ico: 'bank', titel: 'Bank', sub: 'Sparen en je bank gaan gewoon door.' }),
      Object.freeze({ naar: '/game/jij/uitrusting', ico: 'hanger', titel: 'Uitrusting', sub: 'Kleding kopen en aantrekken.' })
    ]),
    energieHalf: 'In je cel vult je energie half zo snel bij.',

    vrijTitel: 'Je bent vrij',
    vrijTekst: 'Je bent vrij. Je hitte is met 20 gezakt.',
    vrijKnop: 'Naar de klussen',
    nietVastTitel: 'Je zit niet vast',
    nietVastTekst: 'Word je opgepakt, dan zie je hier hoe lang je cel duurt, wat borg kost en wat je intussen kunt doen.',
    nietVastKnop: 'Naar de klussen',

    // ---------------------------------------------------------------- spellen in de bajes (ontsnappen, werken, verhoor)
    spel: Object.freeze({
      titel: 'In je cel',
      zin: 'Ontsnappen en het verhoor kun je één keer per straf proberen. Werken kan steeds opnieuw.',
      ontsnapTitel: 'Ontsnappen',
      ontsnapSub: function (kans, max) { return 'Kans ' + kans + '%, met een goed spel tot ' + max + '%.'; },
      ontsnapGevolg: 'Lukt het, dan ben je vrij, maar je hitte gaat naar 60. Lukt het niet, dan zit je de helft langer en stijgt je hitte met 20.',
      ontsnapKnop: 'Ontsnappen',
      verhoorTitel: 'Verhoor',
      verhoorSub: function (kans, max) { return 'Kans ' + kans + '%, met een goed spel tot ' + max + '%.'; },
      verhoorGevolg: 'Gelooft de rechercheur je, dan ben je vrij. Anders zit je een vijfde langer.',
      verhoorKnop: 'Verhoor',
      alGedaan: 'Dat heb je deze straf al gedaan.',
      werkTitel: 'Werken in je cel',
      werkSub: function (loon) { return 'Goed gedaan levert ' + loon + ' op je bank op en 10% minder straf.'; },
      werkWacht: 'Weer werken over',
      varianten: Object.freeze({ was: 'Wasserij', keuken: 'Keuken', werk: 'Werkplaats', boek: 'Bibliotheek' }),
      bezig: 'Het spel loopt.',
      geenSpel: 'Het spel kon niet laden. Probeer het zo nog eens.',
      // de uitslag (na het spel, na overslaan of na een onderbreking)
      uitslagKop: Object.freeze({
        ontsnapGelukt: 'Ontsnapt', ontsnapMis: 'Gepakt bij de muur',
        verhoorGelukt: 'Vrijgelaten', verhoorMis: 'Je verhaal klopt niet',
        werkGoed: 'Goed gewerkt', werkMis: 'Niet goed genoeg', alVrij: 'Je was al vrij'
      }),
      ontsnapGelukt: 'Je bent over de muur. Je hitte staat nu op 60 of hoger.',
      ontsnapMis: function (min) { return 'Je straf is de helft langer: nog ' + min + '. Je hitte steeg met 20.'; },
      verhoorGelukt: 'De rechercheur gelooft je verhaal. Je bent vrij en je hitte zakte met 20.',
      verhoorMis: function (min) { return 'Je zit een vijfde langer: nog ' + min + '.'; },
      werkGoed: function (loon) { return loon + ' op je bank en je straf is 10% korter.'; },
      werkMis: 'Dit werk leverde niets op. Over 2 minuten kun je weer.',
      kans: function (k) { return 'Je kans was ' + k + '%.'; },
      telt: Object.freeze({
        overgeslagen: 'Overgeslagen: dat telt als matig gespeeld.',
        opgegeven: 'Gestopt: dat telt als slordig gespeeld.',
        weggelopen: 'Je liep weg uit het spel: dat telt als slordig gespeeld.'
      }),
      onderbroken: 'Je spel werd onderbroken. Dat telt als gestopt.',
      score: function (n) { return 'Je score: ' + n + ' van 100.'; },
      sluiten: 'Oké',
      // korte zin op het eindscherm van het spel
      kort: Object.freeze({
        ontsnapGelukt: 'Ontsnapt. Je bent vrij.', ontsnapMis: 'Gepakt bij de muur. Je zit langer.',
        verhoorGelukt: 'Vrijgelaten.', verhoorMis: 'Je verhaal klopt niet. Je zit langer.',
        werkGoed: function (loon) { return 'Goed gewerkt: ' + loon + '.'; }, werkMis: 'Niet goed genoeg.'
      })
    }),

    // ---------------------------------------------------------------- lidmaatschap: één rustige regel (advies 03-ui/09 §3.4)
    lidGratis: function (vip, hr) {
      return 'Als VIP zit je 20% korter, als High roller 35%. Deze cel had dan ' + vip + ' of ' + hr + ' geduurd.';
    },
    lidVip: function (hr) { return 'Als High roller zit je 35% korter dan Gratis in plaats van 20%. Deze cel had dan ' + hr + ' geduurd.'; },
    lidKnop: 'Bekijk lidmaatschap',
    lidWeg: 'Niet nu',

    // ---------------------------------------------------------------- het gezocht-blad (ontwerp 03 §4.10)
    gezochtTitel: 'Gezocht',
    woorden: Object.freeze(['niemand zoekt je', 'licht gezocht', 'gezocht', 'actief gezocht', 'zwaar gezocht', 'klopjacht']),
    sterren: function (n, woord) { return n + ' van 5: ' + woord; },
    hitte: function (h) { return 'Hitte ' + h + ' van 100'; },
    zakt: function (per) { return 'Zakt vanzelf, 1 punt per ' + per + '.'; },
    sterMinder: function (t) { return 'Over ' + t + ' heb je een ster minder.'; },
    nulOver: function (t) { return 'Over ' + t + ' zoekt niemand je meer.'; },
    kansMin: function (n) { return 'Je kans op klussen is nu ' + n + ' punten lager.'; },
    pakKeer: function (x) { return 'Mislukt een klus, dan word je ' + x + ' keer zo vaak opgepakt.'; },
    wachtKnop: 'Train intussen',
    misdadenHeet: function (t, n) { return 'Je bent gezocht. Laat het afkoelen: nog ' + t + ' tot ' + n + (n === 1 ? ' ster.' : ' sterren.'); },
    misdadenHeetKnop: 'Wat kan ik doen',
    sterUitlegTitel: 'Wat elke ster doet',
    sterUitleg: Object.freeze([
      'Bij 1 ster heb je bij elke klus 3% kans op een controle.',
      'Bij 2 sterren is die kans 6%.',
      'Bij 3 sterren is die kans 9% en wordt dealen riskanter.',
      'Bij 4 sterren word je bij een mislukte klus vaker opgepakt (vanaf Gangster altijd) en duurt je cel een kwart langer.',
      'Bij 5 sterren kan de politie elk kwartier bij je thuis binnenvallen, tenzij je ondergedoken bent.'
    ]),

    onderduikenTitel: 'Onderduiken',
    onderduikenUitleg: 'Je hitte zakt meteen. Zolang je ondergedoken bent, doe je geen klussen. Je bank en je training lopen gewoon door.',
    onderduikKnop: function (minuten) { return minuten + ' minuten'; },
    onderduikSub: function (prijs, hitte) { return prijs + ', hitte ' + hitte + ' lager'; },
    ondergedoken: function (t) { return 'Je bent ondergedoken. Nog ' + t + '.'; },
    geenHitte: 'Niemand zoekt je. Onderduiken is nu niet nodig.',
    onderduikTeWeinig: function (heb, kost) { return 'Je hebt ' + heb + ' zwart, dit kost ' + kost + '.'; },
    onderduikCel: 'In de bajes kun je niet onderduiken.',
    ondergedokenMelding: function (minuten) { return 'Ondergedoken voor ' + minuten + ' minuten'; },

    omkopenTitel: 'Omkopen',
    omkopenUitleg: function (prijs, n) {
      return 'Bij een controle kun je de agent omkopen. Met ' + n + (n === 1 ? ' ster' : ' sterren') + ' kost dat ' + prijs + '.';
    },
    omkopenKans: 'Tot 3 sterren lukt het altijd, daarboven 7 van de 10 keer. Lukt het niet, dan ben je het geld kwijt en ga je mee.',

    beslagTitel: 'Beslag',
    beslagTekst: 'Word je opgepakt, dan neemt de politie 5% van het zwart in je zak. Wat in je kluis of op de bank staat, blijft van jou.',

    // ---------------------------------------------------------------- de controle (venster met de keuzes die er al zijn)
    controleTitel: 'Controle',
    controleUitleg: 'Een agent houdt je staande. Je kiest nu, of de controle verloopt vanzelf.',
    controleTot: function (t) { return 'Nog ' + t + ' om te kiezen.'; },
    meewerkenKnop: function (boete) { return 'Meewerken: ' + boete + ' boete'; },
    meewerkenSub: 'Je betaalt 5% van het zwart in je zak en je hitte zakt met 10.',
    omkopenKnop: function (prijs) { return 'Omkopen voor ' + prijs; },
    omkopenZeker: 'Dit lukt altijd bij jouw sterren.',
    omkopenRisico: 'Dit lukt 7 van de 10 keer. Anders ben je het geld kwijt en ga je mee.',
    meegewerkt: function (boete) { return 'Je werkte mee: ' + boete + ' boete, hitte 10 lager'; },
    omgekocht: function (prijs) { return 'Omgekocht voor ' + prijs; },
    omkopenMislukt: 'Omkopen mislukt. Je bent opgepakt.'
  });
});
