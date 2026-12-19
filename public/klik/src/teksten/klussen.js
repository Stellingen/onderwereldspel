/* teksten/klussen.js (M1-23, ontwerp 03 §4.2 en §7, adviezen 03-ui/08, 09 en 10; eenvoudronde E1): de teksten van
 * Misdaden, de kluskaart, het klusblad achter de i en de keuze na een mislukte klus. De namen van de klussen staan niet hier maar in gedeeld/regels/misdaden.js.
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
    titel: 'Misdaden',
    energie: n => `${n} energie`,
    kans: 'kans',

    // de kaart van één klus (OW.klusKaart): naam, drie getallen, Speel en Snel, en na afloop de uitslag op de kaart
    kaart: {
      kans: 'kans zonder spel',
      buit: 'hoogste buit',
      energie: 'energie',
      speel: 'Speel',
      snel: 'Snel',
      info: naam => `Meer over ${naam}`,
      weerOver: 'Weer over',
      energieOver: 'Energie over',
      energieNodig: n => `${n} energie nodig`,
      tekort: b => `${b} tekort`,
      vrijOver: 'Vrij over',
      beterOver: 'Beter over',
      kiesNu: 'Kies nu',
      bajes: 'Naar de bajes',
      // de uitslag als banner op de kaart: eerst wat er gebeurde, dan wat je kreeg
      gelukt: (kop, b, xp) => `${kop}, ${b} erbij, ${xp} XP`,
      // bij een lid: het voordeel van de lijn op het geld ("VIP +20%"), het bedrag is al inclusief
      geluktLid: (kop, b, lid, xp) => `${kop}, ${b} erbij (${lid}), ${xp} XP`,
      mislukt: (kop, xp) => `${kop}, ${xp} XP`,
      gepakt: m => `Gepakt, ${m} ${meer(m, 'minuut', 'minuten')} cel`,
      gepaktKeuze: 'Gepakt! Wegkomen?',
      ontkomen: 'Ontkomen, wel wat meer hitte',
      tochGepakt: m => `Toch gepakt, ${m} ${meer(m, 'minuut', 'minuten')} cel`,
      meegegaan: m => `Meegegaan, ${m} ${meer(m, 'minuut', 'minuten')} cel`
    },

    // de pagina Misdaden
    rangKop: naam => naam,
    slot: (naam, xp) => `${naam}: nog ${xp} XP`,
    slotSub: n => `${n} ${meer(n, 'nieuwe klus', 'nieuwe klussen')}`,
    oudKnop: n => `Oudere klussen (${n})`,
    oudDicht: 'Oudere klussen verbergen',
    status: {
      cel: 'Je zit vast. Vrij over',
      ziekenhuis: 'Je ligt in het ziekenhuis. Beter over',
      energie: 'Je energie is op. Genoeg voor een klus over',
      geld: 'Je hebt te weinig contant voor deze klussen.',
      knopBajes: 'Naar de bajes',
      knopTrainen: 'Bijkomen',
      // één rustige regel over het lidmaatschap (getallen uit gedeeld/regels/lid.js)
      lidGratis: (vip, hr) => `Met VIP had je over ${vip} min weer energie, met High roller over ${hr} min.`,
      lidVip: hr => `Met High roller had je over ${hr} min weer energie.`,
      lidKnop: 'Bekijk lidmaatschap',
      lidWeg: 'Niet nu'
    },
    blokken: {
      kop: 'Meer op straat',
      werk: { naam: 'Werk', zin: 'Baantjes en dealen' },
      autos: { naam: 'Auto’s', zin: 'Stelen en verkopen' },
      huurmoord: { naam: 'Huurmoord', zin: 'Contracten voor de zware jongens' }
    },
    // per soort: naam, kop boven de groep (wat er gebeurt als het misgaat) en één zin over het werk
    soorten: {
      straat: { naam: 'Straat', mislukt: 'mislukt: geen buit, later korte cel', zin: 'Kleine klussen op straat. Weinig buit, weinig risico.' },
      kraak: { naam: 'Kraak', mislukt: 'mislukt: cel', zin: 'Ergens binnenkomen waar je niet hoort, en weer weg voor iemand het merkt.' },
      geweld: { naam: 'Geweld', mislukt: 'mislukt: langere cel en gewond', zin: 'Veel buit, maar het kan pijn doen. Gaat het mis, dan raak je gewond.' },
      fraude: { naam: 'Fraude', mislukt: 'mislukt: aangifte en boete', zin: 'Geld verdienen met praten en papierwerk. Geen cel, wel aangifte als het misgaat.' },
      smokkel: { naam: 'Smokkel', mislukt: 'mislukt: inleg kwijt', zin: 'Je legt vooraf geld in voor de partij. Lukt het, dan verdien je goed.' },
      invloed: { naam: 'Invloed', mislukt: 'mislukt: steekpenning kwijt', zin: 'Mensen op de juiste plek iets laten doen. De steekpenning betaal je vooraf.' }
    },

    // het gevolg als het misgaat, onder de naam in het klusblad
    gevolg: {
      cel: m => `Gaat het mis, dan kun je worden opgepakt${m ? `: ${m} ${meer(m, 'minuut', 'minuten')} cel` : ''}.`,
      geweld: m => `Gaat het mis, dan raak je gewond en kun je worden opgepakt${m ? `: ${m} ${meer(m, 'minuut', 'minuten')} cel` : ''}.`,
      fraude: b => `Gaat het mis, dan volgt een aangifte en een boete van ${b}.`,
      smokkel: (b, m) => `Je legt ${b} in. Gaat het mis, dan ben je dat kwijt en kun je worden opgepakt${m ? `: ${m} ${meer(m, 'minuut', 'minuten')} cel` : ''}.`,
      beslag: b => `Word je opgepakt, dan neemt de politie ook ${b} van je contant.`,
      invloed: b => `Je betaalt ${b} steekpenning. Gaat het mis, dan ben je dat kwijt en kijkt de FIOD mee.`,
      zachtNiets: 'Gaat het mis, dan ben je alleen je energie kwijt.',
      zachtInleg: b => `Je legt ${b} in. Gaat het mis, dan ben je je energie en die inleg kwijt.`,
      zacht: n => `Nieuw op straat: je krijgt even wat speling. Je eerste ${n} klussen geen boete en geen cel.`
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

    // klusblad
    blad: {
      kans: 'Kans',
      buit: 'Buit',
      kost: 'Kost',
      bereik: (a, b) => `${a} tot ${b}`,
      metSpel: (a, b) => `${a} tot ${b}%`,
      metSpelSub: 'met het spel',
      zwart: 'zwart geld',
      energie: n => `${n} energie`,
      daarna: d => `daarna ${d} wachten`,
      inleg: b => `plus ${b} inleg`,
      steek: b => `plus ${b} steekpenning`,
      spel: spel => `Speel ${spel}: hoe beter je speelt, hoe hoger je kans en je buit.`,
      snel: k => `Snel zonder spel: ${k}% kans en minder buit.`,
      risico: 'Gelukt kost je een beetje hitte, mislukt drie keer zoveel. Met vier sterren word je na een mislukte klus altijd opgepakt.',
      risicoZonderCel: 'Gelukt kost je een beetje hitte, mislukt drie keer zoveel. Hitte zakt vanzelf weer.',
      hitteNu: n => `Je hitte kost je nu ${n}% kans.`,
      knopSpel: 'Speel',
      knopSnel: 'Snel'
    },

    // regels bij de uitslag (op de kaart hooguit één, in het klusblad niet meer)
    uitslag: {
      koppen: { eerste: 'Je eerste buit!', schoon: 'Schone klus!', gelukt: 'Gelukt', mislukt: 'Mislukt', gepakt: 'Gepakt!' },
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
      perfect: 'Perfect gespeeld, dus meer buit dan met Snel.',
      zachtVoorbij: n => `Je eerste ${n} klussen hadden beginnersbuit en geen cel. Vanaf nu is de buit gewoon en kun je gepakt worden.`,
      familie: b => `${b} ging naar de kas van je familie.`,
      uitgerust: 'Uitgerust: 50% meer XP.',
      cel: m => `Je zit ${m} ${meer(m, 'minuut', 'minuten')} vast.`,
      beslag: b => `De politie nam ${b} van je contant in beslag.`,
      boete: b => `Je betaalde ${b} boete.`,
      aangifte: b => `Er is aangifte gedaan. Over 24 uur volgt een boete van ${b}.`,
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
      openKort: 'Wegrennen of meegaan?',
      openSub: 'De politie wacht.',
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
