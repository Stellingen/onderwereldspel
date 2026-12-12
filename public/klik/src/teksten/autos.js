/* teksten/autos.js (M2-18, ontwerp 03 §4.3, 01 §9.9 en §11): de teksten van Straat › Auto’s (stelen, garage, verkopen).
 * Klassen en bedragen komen uit gedeeld/data/autos.js en van de server; hier alleen woorden.
 *
 * In de browser: OW.teksten.autos. In Node: require. Alles gaat door scripts/tekst-check.js.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.teksten = wortel.OW.teksten || {};
    wortel.OW.teksten.autos = mod;
    if (wortel.OW.gestart && wortel.OW.na) wortel.OW.na(false);
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  return Object.freeze({
    titel: 'Auto’s',
    zin: 'Steel een auto, zet hem in je garage en verkoop hem aan de heler voor zwart geld.',
    tabs: Object.freeze({ stelen: 'Stelen', garage: 'Garage', verkopen: 'Verkopen' }),
    beeldChip: Object.freeze({
      garage: function (n, max) { return n + ' van ' + max + ' in je garage'; },
      vandaag: function (n, max) { return n + ' van ' + max + ' pogingen vandaag'; }
    }),
    slot: function (rang, xp) { return 'Auto’s stelen gaat open bij ' + rang + '. Je hebt nog ' + xp + ' XP nodig.'; },
    slotGarage: 'Je garage kun je altijd bekijken. Een auto kopen doe je bij Geld, Bezit.',

    // ---------------------------------------------------------------- stelen
    stelen: Object.freeze({
      kop: 'Een auto stelen',
      sub: 'Je loopt de straat af tot er een auto staat die je wilt. De klasse past bij je rang.',
      kans: 'Kans',
      kansUitleg: 'Zonder spel. Rijden maakt het makkelijker, hitte moeilijker.',
      kansSpel: function (perfect, snel) { return 'Speel je het goed, dan loopt je kans op tot ' + perfect + '. Snel zonder spel is het ' + snel + '.'; },
      aanpakKop: 'Hoe pak je het aan?',
      knopSpel: function (aanpak) { return 'Steel bij ' + aanpak.toLowerCase(); },
      spelLaden: 'Het spel wordt nog geladen. Een tel geduld.',
      bezig: 'Even geduld, je poging loopt.',
      pogingen: 'Vandaag',
      pogingenTekst: function (n, max) { return n + ' van ' + max; },
      pogingenUitleg: 'Om 5:00 begint een nieuwe dag.',
      garage: 'Garage',
      garageTekst: function (n, max) { return n + ' van ' + max; },
      knop: 'Snel, zonder spel',
      wacht: 'Weer proberen over',
      risico: 'Lukt het, dan stijgt je hitte een beetje. Mislukt het, dan stijgt hij meer en kun je worden opgepakt.',
      vol: 'Je garage is vol. Verkoop of sloop er een, dan is er weer plek.',
      naarVerkopen: 'Naar verkopen',
      op: function (tijd) { return 'Je hebt alle pogingen van vandaag gedaan. Over ' + tijd + ' kan het weer.'; },
      lid: 'Wachttijd en garage per lidmaatschap',
      lidWacht: 'Na een poging',
      lidGarage: 'Garage'
    }),

    // ---------------------------------------------------------------- uitslag
    uitslag: Object.freeze({
      gelukt: 'Gelukt',
      mislukt: 'Mislukt',
      gepakt: 'Gepakt!',
      auto: function (klasse, staat) { return 'Een ' + klasse.toLowerCase() + ', staat ' + staat + '.'; },
      waarde: function (w, h) { return 'Waard ' + w + '. De heler geeft je ' + h + '.'; },
      misluktZin: 'De eigenaar kwam net terug. Je liep weg voor het opviel.',
      gepaktZin: function (min) { return 'Een agent zag je bezig. ' + min + ' minuten cel.'; },
      beslag: function (bedrag) { return 'In beslag genomen: ' + bedrag + '.'; },
      kans: function (pct) { return 'Je kans was ' + pct + '.'; },
      naarHeler: function (bedrag) { return 'Naar de heler voor ' + bedrag; },
      houden: 'In de garage laten',
      naarBajes: 'Naar de bajes',
      meldGelukt: function (klasse) { return klasse + ' gestolen'; },
      meldMislukt: 'Auto stelen mislukt',
      meldGepakt: 'Opgepakt bij het stelen',
      spelGelukt: function (klasse) { return 'Gelukt: de ' + klasse.toLowerCase() + ' staat in je garage.'; },
      garageVol: 'Gelukt, maar je garage was intussen vol. De auto bleef staan.',
      gespeeld: function (aanpak, oordeel, score, kans, kansVoor) {
        return (aanpak ? aanpak + ': ' : '') + (oordeel || 'Gespeeld').toLowerCase() + ' gespeeld (' + score + ' van 100). Je kans was ' + kans + ' (zonder spel ' + kansVoor + ').';
      },
      overgeslagen: function (hoe, kans) { return hoe + ' Je kans was ' + kans + '.'; },
      telt: Object.freeze({
        overgeslagen: 'Zonder spel.',
        opgegeven: 'Gestopt, dat telt als zonder spel.',
        weggelopen: 'Je liep weg, dat telt als zonder spel.',
        te_snel: 'Dat ging sneller dan kan, dat telt als zonder spel.',
        te_laat: 'Je was te lang weg, dat telt als zonder spel.',
        klopt_niet: 'Je uitslag klopte niet, dat telt als zonder spel.'
      })
    }),

    // ---------------------------------------------------------------- de zes aanpakken (carjackspellen)
    aanpakken: Object.freeze({
      tank: Object.freeze({ naam: 'Pomp', wat: 'Hij rekent af bij de kassa en de sleutel zit nog in de auto.', vraagt: 'sluip een stap dichterbij zodra hij zich omdraait' }),
      bezorger: Object.freeze({ naam: 'Bezorger', wat: 'De motor draait, hij rent de trap op met een pakje.', vraagt: 'tik wat oplicht voor hij terug is' }),
      licht: Object.freeze({ naam: 'Stoplicht', wat: 'Hij staat voor rood en zijn deur zit niet op slot.', vraagt: 'druk als de streep in het groene stuk staat' }),
      garage: Object.freeze({ naam: 'Garage', wat: 'Een parkeergarage zonder mensen, wel met camera’s.', vraagt: 'druk als de naald in het groene stuk staat, pin voor pin' }),
      tik: Object.freeze({ naam: 'Tikje', wat: 'Een tikje tegen zijn bumper, hij stapt uit en jij stapt in.', vraagt: 'druk als je auto in het groene stuk is' }),
      oprit: Object.freeze({ naam: 'Oprit', wat: 'Keyless bij een villa: de sleutel ligt binnen in de gang.', vraagt: 'kies de golf die gelijk is aan het signaal van de sleutel' })
    }),
    soorten: Object.freeze({ timing: 'Timing', reactie: 'Snel reageren', keuze: 'Goed kijken' }),
    open: Object.freeze({
      kop: function (aanpak) { return 'Je poging bij ' + aanpak.toLowerCase() + ' loopt nog.'; },
      zin: 'Speel hem af, of laat hem lopen. Laten lopen telt als zonder spel.',
      verder: 'Speel verder',
      laat: 'Laat maar'
    }),

    // ---------------------------------------------------------------- garage en verkopen
    garage: Object.freeze({
      kop: 'Je garage',
      leeg: 'Je garage is leeg',
      leegZin: function (klasse) { return 'Steel je eerste auto: op jouw rang wordt dat meestal een ' + klasse.toLowerCase() + '.'; },
      leegZinSlot: function (rang) { return 'Vanaf ' + rang + ' steel je auto’s. Kopen kan ook, bij Geld, Bezit.'; },
      naarStelen: 'Naar stelen',
      naarBezit: 'Naar Bezit',
      waarde: 'Waarde',
      staat: 'Staat',
      gestolen: 'Gestolen',
      papieren: 'Met papieren',
      vrij: 'Vrije plek',
      plekken: function (n, max) { return n + ' van ' + max + ' plekken bezet'; },
      stalling: 'Elke auto kost elke dag een klein beetje stalling van je bank, en wordt elke dag iets minder waard.'
    }),
    verkopen: Object.freeze({
      kop: 'Verkopen',
      sub: 'De heler betaalt direct, zwart. De sloop betaalt minder, maar haalt hitte van je af.',
      heler: 'Heler',
      helerZin: '70% van de waarde, zwart',
      sloop: 'Sloop',
      sloopZin: '40% van de waarde, zwart, en minder hitte',
      particulier: 'Particulier',
      particulierZin: '75% van de waarde, wit op je bank',
      papieren: 'Een gestolen auto krijgt papieren bij Witwassen.',
      naarWitwassen: 'Naar Witwassen',
      knopHeler: function (bedrag) { return 'Heler ' + bedrag; },
      knopSloop: function (bedrag) { return 'Sloop ' + bedrag; },
      knopParticulier: function (bedrag) { return 'Verkopen ' + bedrag; },
      label: function (via, klasse, bedrag) { return klasse + ' via ' + via + ' voor ' + bedrag; },
      vraag: function (klasse) { return klasse + ' verkopen?'; },
      vraagZin: function (bedrag, waarde) { return 'Je krijgt ' + bedrag + ' voor een auto van ' + waarde + '. Weg is weg.'; },
      vraagKnop: function (bedrag) { return 'Verkopen voor ' + bedrag; },
      houden: 'Houden',
      leeg: 'Er staat niets in je garage om te verkopen.',
      meld: function (klasse, bedrag) { return klasse + ' verkocht voor ' + bedrag; },
      meldSloop: function (klasse, bedrag) { return klasse + ' gesloopt voor ' + bedrag; }
    }),

    lidNamen: Object.freeze({ gratis: 'Gratis', vip: 'VIP', hr: 'High roller' }),
    jij: 'jij',
    wat: 'Wat',
    laden: 'Auto’s laden',
    traag: 'Dit duurt langer dan normaal.',
    fout: 'Auto’s konden niet laden.',
    opnieuw: 'Opnieuw proberen',
    cel: 'Je zit in de cel. Stelen kan weer over',
    ziekenhuis: 'Je ligt in het ziekenhuis. Stelen kan weer over',
    foutAlgemeen: 'Er ging iets mis. Probeer het nog eens.',
    offline: 'Geen verbinding. Probeer het zo nog eens.'
  });
});
