/* teksten/start.js (M1-22, ontwerp 03 §4.1 en §6, adviezen 03-ui/09 en 10): de teksten van Start.
 *
 * Een functie geeft een zin met de getallen erin; bedragen komen als tekst binnen (OW.geld.tekst), tijden als afteller
 * (de pagina zet die achter de zin). Draait in Node (tekst-check, tests) en in de browser (OW.teksten.start).
 */
(function (wortel, maak) {
  'use strict';
  const t = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = t;
  else { wortel.OW = wortel.OW || {}; wortel.OW.teksten = wortel.OW.teksten || {}; wortel.OW.teksten.start = t; }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const meer = (n, een, veel) => (n === 1 ? een : veel);

  return {
    titel: 'Start',
    straat: 'Jouw straat',
    groet: (groet, naam) => (naam ? `${groet}, ${naam}.` : `${groet}.`),

    // de zin onder de groet: hoe het er nu voor staat
    status: {
      rustig: 'Je bent vrij en de wijk is rustig.',
      gezocht: 'Je bent vrij, maar de politie let op je.',
      heet: 'De politie zoekt je actief. Doe het even rustig aan.',
      cel: 'Je zit in de bajes. De rest van het spel werkt gewoon.',
      ziekenhuis: 'Je ligt in het ziekenhuis en knapt op.',
      energie: n => (n >= 2 ? `Je hebt energie voor ongeveer ${n} klussen.` : n === 1 ? 'Je hebt energie voor één klus.' : 'Je energie is op.')
    },
    maanden: ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'],
    weekdagen: ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'],
    dagdelen: { nacht: 'nacht', ochtend: 'ochtend', middag: 'middag', avond: 'avond' },
    rangChip: (naam, stap) => `${naam}, stap ${stap}`,

    // de kaart met wat je nu doet (één hoofdknop)
    nu: {
      klusTitel: 'Doe een klus',
      klusSub: 'Deze levert nu het meest op per energiepunt.',
      eersteTitel: 'Je eerste klus',
      eersteSub: mo => `${mo} wil zien wat je kunt. Speel het spel: hoe beter je speelt, hoe meer buit.`,
      knopEerste: 'Speel je eerste klus',
      kans: k => `${k}% kans`,
      bereik: (a, b) => `${a} tot ${b}`,
      knopKlus: 'Doe deze klus',
      knopAlle: 'Alle klussen',
      opTitel: 'Je energie is op',
      opZin: 'Genoeg energie voor je volgende klus over',
      opSub: 'Je tank vult vanzelf bij, ook als je niet speelt.',
      knopTrainen: 'Trainen en bijkomen',
      knopBijkomen: 'Bijkomen',
      wachtTitel: 'Je klussen staan even op wacht',
      wachtZin: 'De eerste kan weer over',
      geldTitel: 'Je hebt te weinig contant',
      geldZin: 'De klussen die over zijn, vragen een inleg of steekpenning vooraf.',
      celTitel: 'Je zit in de bajes',
      celZin: 'Vrij over',
      knopBajes: 'Naar de bajes',
      zhTitel: 'Je ligt in het ziekenhuis',
      zhZin: 'Beter over'
    },

    // bij energie op of alles op wacht: wat je intussen kunt doen
    intussen: {
      kop: 'Intussen kun je',
      rustTitel: 'Bijkomen',
      rustSub: 'Thuis uitrusten is gratis. Koffie geeft meteen energie.',
      achtergrondTitel: 'Je achtergrond kiezen',
      achtergrondSub: 'Geeft je een voordeel bij sommige klussen.',
      winkelTitel: 'Kleding passen',
      winkelSub: 'Meer kans of meer buit bij je klussen.'
    },

    loopt: {
      titel: 'Loopt nog',
      wachtSub: 'kan weer over',
      leegTitel: 'Er loopt niets voor je',
      leegZin: 'Een training loopt door terwijl jij weg bent.',
      leegKnop: 'Start een training'
    },

    geld: {
      titel: 'Je geld',
      naarBank: 'Naar de bank',
      totaal: 'Alles bij elkaar',
      contant: 'Contant, zwart',
      kluis: 'In je kluis',
      bank: 'Op de bank',
      gespaard: 'Gespaard en belegd'
    },

    rang: {
      titel: (naam, stap, van) => `${naam}, stap ${stap} van ${van}`,
      nieuw: (rang, wat) => `Als ${rang} krijg je: ${wat}.`,
      top: 'Je bent Peetvader. Elke stap en ster geeft je wat meer buit.',
      meter: (xp, tot) => `${xp} van ${tot} XP`,
      klussen: n => `ongeveer ${n} ${meer(n, 'klus', 'klussen')}`
    },

    stad: {
      titel: 'Naar de Pixelstad',
      titelDicht: 'De Pixelstad',
      zin: 'Loop zelf door de stad en doe je klussen op straat.',
      dicht: datum => (datum ? `De stad is in aanbouw en opent op ${datum}.` : 'De stad is in aanbouw.'),
      chip: 'VIP',
      chipVh: ', voor leden',
      chipDicht: 'In aanbouw'
    }
  };
});
