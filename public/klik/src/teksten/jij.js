/* teksten/jij.js (M2-20, ontwerp 03 §3.1 en §4.8, 01 §11, FEITEN §7.6): de teksten van Jij, Jij › Familie en
 * Jij › Ranglijst.
 *
 * Een functie geeft een zin met de getallen erin; bedragen komen als tekst binnen (OW.geld.tekst), aftellers zet de
 * pagina achter de zin. Draait in Node (tekst-check, tests) en in de browser (OW.teksten.jij).
 */
(function (wortel, maak) {
  'use strict';
  const t = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = t;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.teksten = wortel.OW.teksten || {};
    wortel.OW.teksten.jij = t;
    if (wortel.OW.gestart && wortel.OW.na) wortel.OW.na(false);
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const meer = (n, een, veel) => (n === 1 ? een : veel);
  const punten = n => String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  return Object.freeze({
    punten,
    laden: 'Laden…',
    fout: 'Dit konden we nu niet ophalen. Probeer het zo nog eens.',
    opnieuw: 'Nog een keer',
    meld: 'Melden',
    lidNamen: Object.freeze(['Gratis', 'VIP', 'High roller']),
    maanden: Object.freeze(['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']),
    datum: (dag, maand, klok) => `${dag} ${maand} om ${klok}`,
    datumKort: (dag, maand) => `${dag} ${maand}`,

    // ---------------------------------------------------------------- Jij
    hub: Object.freeze({
      titel: 'Jij',
      geenFamilie: 'Nog zonder familie',
      zoekLabel: 'Zoek in het spel',
      zoek: 'Zoek: kliniek, roulette, codes',
      zoekTip: 'Druk op / om te zoeken',
      raster: 'Alle plekken',
      gevonden: n => `${n} ${meer(n, 'plek', 'plekken')} gevonden`,
      niets: q => `Niets gevonden met “${q}”`,
      nietsTekst: 'Zoek op een deel van een woord, zoals bank of familie.',
      vanaf: naam => `vanaf ${naam}`,
      vanafLang: naam => `Dit kan vanaf ${naam}.`,
      dichtUitleg: (wat, rang, xp) => `${wat} opent vanaf ${rang}. Nog ${punten(xp)} XP.`,
      straks: 'Straks open',
      // de groepen van het raster, elk in een eigen kleur (zoals Meer in het oude spel)
      // tekst-check: uitzondering woord Misdaden is de naam van de tab (titel)
      groepen: Object.freeze({ misdaden: 'Misdaden', casino: 'Casino', geld: 'Geld', leven: 'Leven', macht: 'Macht', overig: 'Overig' }),
      // de plekken: naam op de tegel
      namen: Object.freeze({
        // tekst-check: uitzondering woord Misdaden is de naam van de tab (titel)
        klussen: 'Misdaden', werk: 'Werk', autos: 'Auto’s', huurmoord: 'Huurmoord', bajes: 'Bajes', casino: 'Casino',
        bank: 'Bank', beurs: 'Beurs', bezit: 'Bezit', witwassen: 'Witwassen', uitrusting: 'Uitrusting', uiterlijk: 'Uiterlijk',
        trainen: 'Trainen', familie: 'Familie', ranglijst: 'Ranglijst', doelen: 'Doelen', lid: 'Lidmaatschap',
        instellingen: 'Instellingen', stad: 'Pixelstad', verhaal: 'Verhaal', hulp: 'Hulp'
      }),
      // één regel stand per tegel; zolang de gegevens er niet zijn de vaste regel
      stand: Object.freeze({
        klussen: 'Klussen voor buit',
        klussenKan: n => `${n} ${meer(n, 'klus kan', 'klussen kunnen')} nu`,
        klussenWacht: 'weer over',
        vast: 'Je zit vast',
        werk: 'Baantjes voor wit loon',
        werkLoon: bedrag => `${bedrag} per uur`,
        werkKlaar: 'Loon klaar',
        werkBezig: 'klaar over',
        autos: 'Auto’s stelen',
        garage: (n, max) => `${n} van ${max} in de garage`,
        huurmoord: 'Contracten',
        contracten: n => `${n} ${meer(n, 'contract', 'contracten')}`,
        opdracht: 'Opdracht loopt',
        vrij: 'vrij',
        celTot: 'vrij over',
        spellen: n => `${n} spellen`,
        bank: bedrag => `${bedrag} op de bank`,
        belegd: bedrag => `${bedrag} belegd`,
        nietsBelegd: 'Nog niets belegd',
        bezit: n => (n ? `${n} ${meer(n, 'zaak', 'zaken')}` : 'Nog geen zaken'),
        zwart: bedrag => `${bedrag} zwart`,
        stuks: n => (n ? `${n} ${meer(n, 'stuk', 'stuks')} aan` : 'Alleen je eigen kleren'),
        uiterlijk: (haar, baard) => `${haar} en ${baard.toLowerCase()}`,
        gezond: n => `${n}% gezond`,
        trainenKlaar: 'Training klaar',
        trainenBezig: 'klaar over',
        familie: 'Kies een familie',
        ranglijst: 'Jouw plek',
        plek: n => `#${punten(n)}`,
        plekOngeveer: n => `ongeveer #${punten(n)}`,
        doelen: 'Dagdoelen',
        doelenStand: (af, n) => `${af}/${n} vandaag`,
        doelenOphalen: 'Beloning klaar',
        lid: Object.freeze(['Gratis', 'VIP', 'High roller']),
        lidTot: (naam, datum) => `${naam} tot ${datum}`,
        thema: Object.freeze({ nacht: 'Thema Nacht', dag: 'Thema Dag' }),
        stadDicht: (dag, maand) => `Opent ${dag} ${maand}`,
        stadOpen: 'Lopen en rijden',
        stadLid: 'Voor VIP en High roller',
        verhaal: 'De Bezorger',
        hulp: 'Vragen en melden'
      }),
      maandVol: Object.freeze(['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'])
    }),

    // alles wat je via zoeken vindt: [id, naam, pad, icoon, zoekwoorden, vanaf rang (of null)]
    index: Object.freeze([
      // tekst-check: uitzondering woord Misdaden is de naam van de tab (titel), misdaden een zoekwoord
      ['klussen', 'Misdaden', '/game/straat/klussen', 'straat', 'misdaden misdaad klus klussen straat buit energie', null],
      ['werk', 'Werk', '/game/straat/werk', 'zak', 'werk baantje loon wit dealen', null],
      ['dealen', 'Dealen', '/game/straat/werk', 'handel', 'dealen handel buurt straatdealer', 2],
      ['autos', 'Auto’s', '/game/straat/autos', 'auto', 'auto autos stelen garage papieren', 3],
      ['huurmoord', 'Huurmoord', '/game/straat/huurmoord', 'vizier', 'huurmoord contract doelwit', 10],
      ['bajes', 'Bajes', '/game/bajes', 'tralies', 'bajes cel borg ontsnappen', null],
      ['bank', 'Bank', '/game/geld/bank', 'bank', 'bank geld storten opnemen sparen wit kluis', null],
      ['deposito', 'Deposito’s', '/game/geld/bank', 'deposito', 'deposito rente vast', 3],
      ['lening', 'Lening en woekeraar', '/game/geld/bank', 'rente', 'lening woekeraar schuld lenen', 4],
      ['beurs', 'Beurs', '/game/geld/beurs', 'beleggen', 'beurs aandelen crypto handel koers', 3],
      ['bezit', 'Bezit', '/game/geld/bezit', 'zaak', 'bezit zaken panden woning huis vastgoed', 2],
      ['witwassen', 'Witwassen', '/game/geld/witwassen', 'witwassen', 'witwassen zwart wit belasting', null],
      ['casino', 'Casino', '/game/casino', 'casino', 'casino spellen gokken', 2],
      ['roulette', 'Roulette', '/game/casino/roulette', 'roulette', 'roulette rad casino', 2],
      ['blackjack', 'Blackjack', '/game/casino', 'kaarten', 'blackjack kaarten casino', 2],
      ['casinokaart', 'Casinokaart', '/game/casino/kaart', 'fiche', 'casinokaart punten geld terug', 2],
      ['grenzen', 'Grenzen bij het casino', '/game/casino/grenzen', 'schild', 'grenzen pauze limiet verantwoord', 2],
      ['uitrusting', 'Uitrusting', '/game/jij/uitrusting', 'hanger', 'uitrusting kleding wapens outfit kast kisten personage uiterlijk', null],
      ['achtergrond', 'Achtergrond (in Uitrusting)', '/game/jij/achtergrond', 'boek', 'achtergrond verleden zakkenroller bokser croupier koerier student', null],
      ['uiterlijk', 'Uiterlijk', '/game/jij/uiterlijk', 'pet', 'uiterlijk kapper kapsel kliniek tatoeage tatoeëerder baard', null],
      ['trainen', 'Trainen en bijkomen', '/game/jij/trainen', 'halter', 'training trainen vaardigheid energie opkikker koffie sauna uitrusten', 1],
      ['kliniek', 'Kliniek', '/game/jij/trainen', 'hart', 'kliniek ziekenhuis gezondheid herstellen', 1],
      ['familie', 'Familie', '/game/jij/familie', 'familie', 'familie families oorlog slag duel baas kas eer', null],
      ['ranglijst', 'Ranglijst', '/game/jij/ranglijst', 'trofee', 'ranglijst plek seizoen week vermogen rivalen', null],
      ['lid', 'Lidmaatschap', '/game/jij/lid', 'kroon', 'lidmaatschap vip menukaart', null], // tekst-check: uitzondering schrijfwijze zoekwoorden, geen zin
      ['instellingen', 'Profiel en instellingen', '/game/jij/instellingen', 'tandwiel', 'profiel instellingen thema donker licht tekst geluid beweging', null],
      ['codes', 'Codes verzilveren', '/game/jij/instellingen', 'sleutel', 'code codes cadeau verzilveren', null],
      ['stad', 'Pixelstad', '/game/stad', 'stad', 'Pixelstad stad lopen rijden', null],
      ['verhaal', 'Verhaal', '/verhaal/start', 'boek', 'verhaal bezorger', null],
      ['hulp', 'Hulp en contact', '/hulp', 'info', 'hulp contact spelregels vraag melden', null]
    ].map(Object.freeze)),

    // ---------------------------------------------------------------- aanzien (statusbezit)
    aanzien: Object.freeze({
      rand: Object.freeze({ brons: 'Bronzen rand', zilver: 'Zilveren rand', goud: 'Gouden rand', platina: 'Platina rand', diamant: 'Diamanten rand' })
    }),

    // ---------------------------------------------------------------- Familie
    fam: Object.freeze({
      titel: 'Familie',
      zin: 'Alleen kom je niet ver. Je hoort bij één familie tegelijk.',
      zinLid: 'Jouw familie, de stand van de stad en wie er aan tafel zit.',
      sterk: zin => `Sterk in ${zin}`,
      vanaf: naam => `Vanaf ${naam}`,
      leden: n => `${punten(n)} ${meer(n, 'lid', 'leden')}`,
      plek: n => `Plek ${n}`,
      jouwEer: 'Jouw eer',
      eerUitleg: 'Eer krijg je met klussen (tot 20 per dag) en met slagen in de oorlog.',
      sinds: datum => `Lid sinds ${datum}`,
      stoel: Object.freeze({ baas: 'Je bent de Baas', onder1: 'Je bent Onderbaas', onder2: 'Je bent Onderbaas' }),
      weggaan: 'Weggaan',
      weggaanVraag: naam => `Weg bij ${naam}?`,
      weggaanUitleg: 'Je eer in deze familie vervalt en een stoel die je hebt gaat terug naar de computer. Geld en bezit houd je.',
      weggaanJa: 'Weggaan',
      weggegaan: naam => `Je bent weg bij ${naam}.`,
      lidWorden: 'Lid worden',
      eisenLabel: 'Wat deze familie vraagt',
      eisenNog: 'Eerst de eisen hierboven',
      eisHeb: x => `jij ${x}`,
      eisHebDagen: n => `jij ${n} ${meer(n, 'dag', 'dagen')}`,
      overstappen: 'Overstappen',
      overstappenVraag: naam => `Overstappen naar ${naam}?`,
      overstappenUitleg: 'Je eer begint opnieuw en een stoel die je hebt gaat terug naar de computer. Daarna kun je een week niet wisselen.',
      welkom: naam => `Welkom bij ${naam}.`,
      jouwFamilie: 'Jouw familie',
      teLaag: naam => `Vanaf ${naam}`,
      wisselVanaf: tijd => `Wisselen kan vanaf ${tijd}`,
      wisselVanafZin: tijd => `Overstappen naar een andere familie kan vanaf ${tijd}.`,
      alleFamilies: 'Alle families',
      alleZin: 'Twaalf families, vier in elk stadsdeel. Elk is ergens sterk in.',
      kiesZin: 'Kies er een die je nu al binnen kunt. Wisselen kan daarna eens per week.',
      nogGeen: naam => `Vanaf ${naam} kun je bij een familie. Met klussen kom je daar.`,
      // de stadsdelen van de stad van het spel (zoals bij Bezit en op de beurs), geen echte steden
      delen: Object.freeze({ ams: 'Grachtenring', utr: 'Werfstad', rdam: 'Maasoever' }),
      lidWordenVraag: naam => `Lid worden van ${naam}?`,
      lidWordenUitleg: 'Daarna kun je een week niet wisselen van familie.',

      // periode en stand
      periode: 'De strijd om de stad',
      periodeZin: 'Elke 48 uur. De laatste 24 uur is het oorlog. Eindig je familie bij de beste drie en vocht je mee, dan deel je in de beloning.',
      vrede: 'Voorbereiding',
      oorlog: 'Oorlog',
      oorlogOver: 'De oorlog begint over',
      eindOver: 'De periode eindigt over',
      macht: 'macht',
      jouw: 'jij',
      tegen: 'jullie tegenstander',

      // slag en duel
      slag: 'Slag',
      slagZin: (n, en) => `Drie slagen per periode, ${en} energie per slag. Verliezen kost je niets anders.`,
      slagenOver: (n, van) => `${n} van ${van} slagen over`,
      slagKnop: 'Slag beginnen',
      slagWachtOorlog: 'Een slag kan alleen in de oorlog.',
      slagNogNiet: 'Het spel van de slag is nog niet klaar. Zodra het er is, kun je hier meevechten.',
      slagGespeeld: Object.freeze({ winst: 'gewonnen', gelijk: 'gelijk', verlies: 'verloren', verlopen: 'niet afgemaakt', loopt: 'bezig', klaar: 'gespeeld' }),
      duel: 'Duel om de Baas',
      duelZin: 'Versla de Baas en de stoel is van jou, met 24 uur bescherming. Eén duel per dag.',
      duelEis: naam => `Vanaf ${naam}, met een account van minstens een week oud.`,
      duelKnop: 'Duel beginnen',
      duelNogNiet: 'Het spel van het duel is nog niet klaar.',
      duelVandaag: 'Je hebt vandaag al een duel gespeeld.',
      // het spel van de slag en het duel (gedeeld/mg/slag.js) en de uitslag
      slagKlaarZin: 'Zes rondes: druk zodra de lamp groen wordt, sneller dan hun voorman. Vier rondes of meer is winst.',
      slagGeenOver: 'Je hebt je drie slagen van deze periode gespeeld.',
      duelAccount: datum => `Een duel kan vanaf ${datum}, als je account een week oud is.`,
      duelKlaarZin: teVerslaan => `Haal meer dan ${teVerslaan} van de zes rondes en de stoel is van jou.`,
      slagUit: Object.freeze({
        winst: (g, eer) => `Gewonnen: ${g} van 6 rondes. 3 punten voor je familie, ${eer} eer voor jou.`,
        gelijk: (g, eer) => `Gelijk: ${g} van 6 rondes. 1 punt voor je familie, ${eer} eer voor jou.`,
        verlies: (g, eer) => `Verloren: ${g} van 6 rondes. Geen punten, ${eer} eer voor jou.`,
        telt: 'Deze slag duurde te lang en telt niet.'
      }),
      slagKort: Object.freeze({ winst: 'Gewonnen, 3 punten.', gelijk: 'Gelijk, 1 punt.', verlies: 'Verloren, geen punten.' }),
      duelUit: Object.freeze({
        gewonnen: g => `Je won ${g} van 6 rondes. De stoel van de Baas is van jou, 24 uur beschermd.`,
        verloren: (g, nodig) => `Je won ${g} van 6 rondes, je moest er meer dan ${nodig} winnen. De Baas blijft zitten.`,
        te_laat: g => `Je won ${g} van 6 rondes, maar een ander was je net voor.`,
        verlopen: 'Dit duel duurde te lang en telt niet.'
      }),
      // hertest punt 6: de server telde de rondes niet; het eindscherm zegt waarom in plaats van "100 van 100" en verloren
      geenMens: 'Dit telde niet. Je reageerde elke keer precies even snel, en zo speelt geen mens. Speel op je eigen tempo, dan telt het.',
      teSnel: 'Dit telde niet. Het ging sneller dan de rondes kunnen duren.',
      onderbroken: 'Je spel werd onderbroken. Dat telt als verloren.',
      overgeslagen: 'Overgeslagen: dat telt als verloren.',
      geenSpel: 'Het spel kon niet laden. Probeer het zo nog eens.',

      // stoelen
      stoelen: 'Aan tafel',
      baas: 'Baas',
      onderbaas: 'Onderbaas',
      vrij: 'Vrij',
      vrijZin: 'Niemand zit hier',
      computer: 'computer',
      beschermd: 'Beschermd nog',
      stoelEis: naam => `Een stoel kan vanaf ${naam}.`,
      stoelAl: 'Je hebt al een stoel aan deze tafel.',
      stoelNeem: 'Ga zitten',
      stoelGenomen: 'Je bent Onderbaas. Aan het eind van de periode kiest de familie de twee leden met de meeste eer opnieuw.',

      // kas
      kas: 'Familiekas',
      kasZin: 'Van elke buit van een lid gaat 2% naar de kas. Een deel gaat op aan omkoping, de rest gaat bij de wissel naar de tien leden met de meeste eer.',
      beloningen: 'Jouw uitbetalingen',
      beloning: Object.freeze({ plek: 'Beloning voor de stand', kas: 'Uit de familiekas' }),
      periodeNr: nr => `periode ${nr}`,
      betaald: 'betaald',
      komt: 'komt eraan'
    }),

    // ---------------------------------------------------------------- Ranglijst
    rl: Object.freeze({
      titel: 'Ranglijst',
      zin: 'Alleen echte spelers. De lijst wordt elke vijf minuten bijgewerkt.',
      lijsten: Object.freeze({ seizoen: 'Seizoen', altijd: 'Altijd', week: 'Week', vermogen: 'Vermogen', aanzien: 'Aanzien', families: 'Families' }),
      uitleg: Object.freeze({
        seizoen: 'XP die je dit seizoen verdiende.',
        altijd: 'Al je XP sinds je begon.',
        week: 'Buit van deze week, sinds maandag 5.00 uur.',
        vermogen: 'Alles wat je hebt, met je bezit erbij.',
        aanzien: 'Wat je dit seizoen uitgaf aan statusbezit. Dat levert niets op, behalve aanzien.',
        families: 'De macht van de families in deze periode.'
      }),
      gratis: 'Alleen gratis spelers',
      jouwPlek: 'Jouw plek',
      jouwBuurt: 'Om je heen',
      inLijst: 'Je staat met je buren al in de lijst.',
      plek: n => `${punten(n)}`,
      van: n => `van ${punten(n)}`,
      ongeveer: 'ongeveer, de lijst telt je bij de volgende ronde mee',
      nietInLijst: 'Je staat niet in deze lijst, want je bent lid. Zet het filter uit om jezelf te zien.',
      verborgen: 'Anderen zien jou niet op de lijst. Dat zet je aan bij Profiel en instellingen.',
      naarMij: 'Naar mij',
      top: 'De lijst',
      meer: 'Meer laden',
      eind: 'Dat was iedereen.',
      leeg: 'Nog niemand op deze lijst',
      leegAanzien: 'Nog niemand heeft aanzien dit seizoen',
      leegAanzienZin: (ding, rang) => `Aanzien krijg je met statusbezit, te beginnen met een ${ding} vanaf ${rang}. Je koopt het bij Bezit. Het levert niets op, maar je krijgt een titel en een rand om je portret.`,
      naarBezit: 'Naar Bezit',
      podiumVrij: 'Nog vrij',
      podiumWie: 'Voor wie al een dag speelt',
      leegZin: 'De lijst wordt elke vijf minuten bijgewerkt. Kijk zo nog eens.',
      bijgewerkt: klok => `Bijgewerkt om ${klok}`,
      nieuw: 'nieuw',
      nieuwUitleg: 'Account jonger dan een dag: wel op de lijst, niet op het podium.',
      jij: 'jij',
      xp: n => `${punten(n)} XP`,
      macht: n => `${punten(n)} macht`,
      leden: n => `${punten(n)} ${meer(n, 'lid', 'leden')}`,
      rivalen: 'Rivalen',
      rivalenZin: 'Twaalf namen van de computer, voor iedereen dezelfde. Ze groeien elk seizoen opnieuw en staan nooit tussen de echte spelers. Hier telt al je XP, ook die van eerdere seizoenen.',
      computer: 'computer',
      rivaalVoor: n => `${n} ${meer(n, 'rivaal', 'rivalen')} achter je gelaten`
    })
  });
});
