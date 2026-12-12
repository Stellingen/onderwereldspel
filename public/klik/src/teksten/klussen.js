/* teksten/klussen.js (M1-23, ontwerp 03 §4.2 en §7, adviezen 03-ui/08, 09 en 10): de teksten van Straat › Klussen, het
 * klusblad en de uitslag. De namen van de klussen staan niet hier maar in gedeeld/regels/misdaden.js.
 *
 * Een functie geeft een zin met de getallen erin; bedragen komen al als tekst binnen (OW.geld.tekst), tijden als
 * afteller (de pagina zet die achter de zin). Draait in Node (tekst-check, tests) en in de browser (OW.teksten.klussen).
 */
(function (wortel, maak) {
  'use strict';
  const t = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = t;
  else { wortel.OW = wortel.OW || {}; wortel.OW.teksten = wortel.OW.teksten || {}; wortel.OW.teksten.klussen = t; }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const meer = (n, een, veel) => (n === 1 ? een : veel);

  return {
    titel: 'Klussen',
    zin: 'Speel het spel voor een betere kans en meer buit, of doe een klus snel.',
    toon: 'Welke klussen',
    kanNu: 'Kan nu',
    alles: 'Alles',
    energie: n => `${n} energie`,
    kans: 'kans',

    // per soort: naam, kop boven de groep (wat er gebeurt als het misgaat) en één zin over het werk
    soorten: {
      straat: { naam: 'Straat', mislukt: 'mislukt: weggestuurd of boete, later korte cel', zin: 'Kleine klussen op straat. Weinig buit, weinig risico.' },
      kraak: { naam: 'Kraak', mislukt: 'mislukt: cel', zin: 'Ergens binnenkomen waar je niet hoort, en weer weg voor iemand het merkt.' },
      geweld: { naam: 'Geweld', mislukt: 'mislukt: langere cel en gewond', zin: 'Veel buit, maar het kan pijn doen. Gaat het mis, dan raak je gewond.' },
      fraude: { naam: 'Fraude', mislukt: 'mislukt: aangifte en boete', zin: 'Geld verdienen met praten en papierwerk. Geen cel, wel aangifte als het misgaat.' },
      smokkel: { naam: 'Smokkel', mislukt: 'mislukt: inleg kwijt', zin: 'Je legt vooraf geld in voor de partij. Lukt het, dan verdien je goed.' },
      invloed: { naam: 'Invloed', mislukt: 'mislukt: steekpenning kwijt', zin: 'Mensen op de juiste plek iets laten doen. De steekpenning betaal je vooraf.' }
    },

    // de kop boven een groep als alle klussen erin zonder cel zijn (de eerste rangen), of in je eerste tien klussen
    groepGevolg: {
      zacht: 'mislukt: hooguit weggestuurd',
      weg: 'mislukt: weggestuurd',
      wegOfBoete: 'mislukt: weggestuurd of een boete'
    },

    // het gevolg als het misgaat, onder de naam in het klusblad
    gevolg: {
      weggestuurd: b => `Gaat het mis, dan word je weggestuurd of krijg je een boete van ${b}.`,
      cel: m => `Gaat het mis, dan kun je worden opgepakt${m ? `: ${m} ${meer(m, 'minuut', 'minuten')} cel` : ''}.`,
      geweld: m => `Gaat het mis, dan raak je gewond en kun je worden opgepakt${m ? `: ${m} ${meer(m, 'minuut', 'minuten')} cel` : ''}.`,
      fraude: b => `Gaat het mis, dan volgt een aangifte en een boete van ${b}.`,
      smokkel: (b, m) => `Je legt ${b} in. Gaat het mis, dan ben je dat kwijt en kun je worden opgepakt${m ? `: ${m} ${meer(m, 'minuut', 'minuten')} cel` : ''}.`,
      beslag: b => `Word je opgepakt, dan neemt de politie ook ${b} van je contant.`,
      invloed: b => `Je betaalt ${b} steekpenning. Gaat het mis, dan ben je dat kwijt en kijkt de FIOD mee.`,
      zachtWeg: 'Gaat het mis, dan word je weggestuurd.',
      zachtNiets: 'Gaat het mis, dan ben je alleen je energie kwijt.',
      zachtInleg: b => `Je legt ${b} in. Gaat het mis, dan ben je je energie en die inleg kwijt.`,
      zacht: 'Nieuw op straat: je krijgt even wat speling. Tot je tiende klus geen boete en geen cel.'
    },

    // waarom een klus nu niet kan (in de rij kort, in het blad met wat je eraan doet)
    reden: {
      rang: (naam, xp) => `Gaat open bij ${naam}. Je hebt nog ${xp} XP nodig.`,
      rangKort: naam => `vanaf ${naam}`,
      cel: 'Je zit vast. Vrij over',
      ziekenhuis: 'Je ligt in het ziekenhuis. Beter over',
      wacht: 'Deze klus kan weer over',
      wachtZin: tijd => `Deze klus staat nog op wacht. Hij kan weer over ${tijd}.`,
      anderTicket: 'Je bent nog bezig met iets anders. Rond dat eerst af.',
      anderAuto: 'Je poging bij Auto’s loopt nog. Rond die eerst af.',
      wachtKort: 'nog',
      energie: (heb, kost) => `Je hebt ${heb} energie en dit kost ${kost}.`,
      energieWanneer: 'Genoeg energie over',
      energieKort: (heb, kost) => `${kost} energie nodig, je hebt ${heb}`,
      inleg: (nodig, heb, tekort) => `De inleg is ${nodig} en je hebt ${heb} contant. Je komt ${tekort} tekort.`,
      steekpenning: (nodig, heb, tekort) => `De steekpenning is ${nodig} en je hebt ${heb} contant. Je komt ${tekort} tekort.`,
      geldKort: tekort => `${tekort} tekort`,
      oplossenEnergie: 'Trainen en bijkomen',
      oplossenBajes: 'Naar de bajes'
    },

    // groepen in de lijst
    oud: n => `Oudere klussen (${n})`,
    rangGroep: (naam, n) => `${naam}: ${n} ${meer(n, 'klus', 'klussen')}`,
    rangGroepSub: xp => `vanaf ${xp} XP`,
    slotSub: (xp, n) => `Nog ${xp} XP nodig${n ? `, ongeveer ${n} klussen` : ''}`,
    rest: (rangen, klussen) => `Daarna nog ${rangen} ${meer(rangen, 'rang', 'rangen')} met ${klussen} klussen.`,

    // lege lijst bij Kan nu
    leeg: {
      titel: 'Nu kun je geen klus doen',
      energie: 'Genoeg energie voor je volgende klus over',
      wacht: 'De eerste klus kan weer over',
      cel: 'Je zit vast. Vrij over',
      ziekenhuis: 'Je ligt in het ziekenhuis. Beter over',
      geld: 'Je hebt te weinig contant voor de klussen die over zijn.',
      knopAlles: 'Alle klussen bekijken',
      knopTrainen: 'Trainen en bijkomen',
      knopBajes: 'Naar de bajes'
    },

    tip: { titel: 'Nieuw: Klussen', tekst: 'Kies een klus en kijk wat hij oplevert. Lukt het niet, dan is dat in het begin geen ramp: je wordt hooguit weggestuurd.' },

    // klusblad
    blad: {
      kans: 'Kans',
      buit: 'Buit',
      kost: 'Kost',
      bereik: (a, b) => `${a} tot ${b}`,
      metSpel: (a, b) => `met het spel ${a} tot ${b}%`,
      zonderSpel: 'zonder spel',
      zwart: 'zwart geld',
      energie: n => `${n} energie`,
      daarna: d => `daarna ${d} wachten`,
      inleg: b => `plus ${b} inleg`,
      steek: b => `plus ${b} steekpenning`,
      hoe: 'Hoe doe je de klus',
      speelTitel: spel => `Speel het: ${spel}`,
      speelSub: 'Hoe beter je speelt, hoe hoger je kans en je buit.',
      snelTitel: 'Snel doen',
      snelSub: k => `Geen spel. ${k}% kans en 80% van de buit.`,
      geenSpel: k => `Voor deze klus is er nog geen spel. Je doet hem snel: ${k}% kans en 80% van de buit.`,
      risico: 'Gelukt kost je een beetje hitte, mislukt drie keer zoveel. Met vier sterren word je na een mislukte klus altijd opgepakt.',
      risicoZonderCel: 'Gelukt kost je een beetje hitte, mislukt drie keer zoveel. Hitte zakt vanzelf weer.',
      hitteNu: n => `Je hitte kost je nu ${n}% kans.`,
      knopSpel: 'Beginnen',
      knopSnel: 'Doe de klus',
      laden: 'Laden…'
    },

    // uitslag in hetzelfde blad
    uitslag: {
      koppen: { eerste: 'Je eerste buit!', schoon: 'Schone klus!', gelukt: 'Gelukt', mislukt: 'Mislukt', gepakt: 'Gepakt!', weggestuurd: 'Weggestuurd' },
      buit: 'Buit',
      geenBuit: 'Geen buit',
      xp: n => `+${n} XP`,
      xpExtra: n => `Waarvan ${n} XP door je extra XP.`,
      hitte: n => `hitte +${n}`,
      kans: k => `Je kans was ${k}%.`,
      gespeeld: o => `Gespeeld: ${o}.`,
      snel: 'Snel gedaan, zonder spel.',
      opgegeven: 'Je gaf het spel op. Het telt als slordig gespeeld.',
      weggelopen: 'Je ging weg midden in het spel. De klus is afgerond alsof je het spel opgaf: slordig gespeeld.',
      zachtVoorbij: 'Je eerste vijf klussen had je extra kans. Vanaf nu telt je echte kans, dus die is lager.',
      familie: b => `${b} ging naar de kas van je familie.`,
      uitgerust: 'Uitgerust: 50% meer XP.',
      cel: m => `Je zit ${m} ${meer(m, 'minuut', 'minuten')} vast.`,
      beslag: b => `De politie nam ${b} van je contant in beslag.`,
      boete: b => `Je betaalde ${b} boete.`,
      aangifte: b => `Er is aangifte gedaan. Over 24 uur volgt een boete van ${b}.`,
      weggestuurd: 'Je bent weggestuurd. Deze klus staat twee keer zo lang op wacht.',
      gezondheid: n => `Je raakte gewond: ${n} gezondheid.`,
      ziekenhuis: 'Je ligt in het ziekenhuis.',
      fiod: n => `De FIOD let op je: +${n}.`,
      vorige: 'Je vorige klus stond nog open. Die telt als weggelopen.',
      gestopt: 'Je stopte het spel. De klus telt als weggelopen zodra je een nieuwe begint, of na 15 minuten.',   // alleen als de server niet antwoordt
      nogEens: 'Nog een keer',
      nogEensOver: 'Opnieuw over',
      volgende: 'Volgende klus',
      bajes: 'Naar de bajes',
      lijst: 'Terug naar de lijst',
      // melding onderin (en in het postvak): eerst wat er gebeurde, hooguit 90 tekens
      meldGelukt: b => `Gelukt: ${b} buit`,
      meldMislukt: 'Klus mislukt',
      meldGepakt: 'Gepakt na een klus',
      meldTekst: (naam, xp) => `${naam}, ${xp} XP erbij`
    },

    // vluchten na een mislukte klus (01 §7.2): rennen, plankgas met je auto, of meegaan
    vlucht: {
      kop: 'Wegkomen?',
      zin: (m, auto) => `De politie heeft je. Ren weg${auto ? ', geef plankgas met je auto' : ''} of ga mee: dan zit je ${m} ${meer(m, 'minuut', 'minuten')} vast.`,
      open: 'De politie heeft je nog vast. Kies eerst: wegrennen of meegaan.',
      openKort: 'Kies: wegrennen of meegaan',
      openSub: 'de politie wacht',
      openKnop: 'Kies nu',
      eerst: 'Kies eerst wat je doet: wegrennen of meegaan.',
      rennen: k => `Rennen, ${k}% kans`,
      plankgas: (auto, k) => `Plankgas met je ${auto}, ${k}% kans`,
      band: (min, max) => (min === max ? String(min) : `${min} tot ${max}`),
      bandUitleg: 'Hoe beter je speelt, hoe hoger je kans binnen die marge.',
      meegaan: 'Meegaan',
      verder: 'Speel verder',
      uitleg: 'Mislukt de vlucht, dan zit je langer vast en raak je gewond.',
      uitlegMin: m => `Mislukt de vlucht, dan zit je ${m} ${meer(m, 'minuut', 'minuten')} vast en raak je gewond.`,
      ontkomen: 'Je bent ontkomen. Wel wat meer hitte.',
      gepakt: 'De politie heeft je toch. Je zit langer vast en je bent gewond.',
      meegegaan: 'Je ging rustig mee. Dat scheelt in je straf.',
      kans: k => `Je vluchtkans was ${k}%.`,
      kansSpel: (voor, echt) => `Je vluchtkans was ${voor}%. Door hoe je speelde werd het ${echt}%.`,
      meldOntkomen: 'Ontkomen aan de politie',
      meldGepakt: 'Toch gepakt',
      eind: a => (a && a.uitslag ? (a.uitslag.ontsnapt ? 'Ontkomen!' : 'Gepakt.') : '')
    },

    fout: {
      algemeen: 'Dat lukte niet. Probeer het nog eens.',
      offline: 'Dat kan alleen online.'
    }
  };
});
