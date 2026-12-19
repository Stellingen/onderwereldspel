/* teksten/start.js (M1-22, eenvoudronde 19 december): de teksten van Start.
 *
 * Een functie geeft een zin met de getallen erin; bedragen komen als tekst binnen (OW.geld.tekst), tijden als afteller
 * (de pagina zet die achter de zin). Getallen komen altijd uit de regels, nooit vast in de tekst.
 * Draait in Node (tekst-check, tests) en in de browser (OW.teksten.start).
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
    groet: (groet, naam) => (naam ? `${groet}, ${naam}.` : `${groet}.`),
    maanden: ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'],

    // het rangblok
    rang: {
      nog: (xp, rang) => `Nog ${xp} XP tot ${rang}`,
      nogTop: xp => `Nog ${xp} XP tot je volgende ster`,
      naarVh: rang => `Op weg naar ${rang}`,
      topVh: 'Op weg naar je volgende ster',
      // wat de volgende rang geeft: "3 nieuwe klussen tot € 75, training, kliniek, kluis thuis"
      geeft: (n, buit, open) => {
        const klussen = n ? `${n} nieuwe ${meer(n, 'klus', 'klussen')}${buit ? ` tot ${buit}` : ''}` : '';
        const delen = [klussen, open].filter(Boolean).join(', ');
        return delen ? `Dan krijg je ${delen}.` : '';
      },
      top: 'Je bent Peetvader. Elke ster geeft je wat meer buit.'
    },
    doelen: {
      chip: (af, n) => `Doelen ${af}/${n}`,
      ophalenVh: ', er staat een beloning klaar'
    },
    vermogen: 'Totaal vermogen',

    // Klus nu
    nu: {
      kop: 'Klus nu',
      kans: k => `${k}% kans`,
      bereik: (a, b) => `${a} tot ${b}`,
      knopEerste: 'Speel je eerste klus',
      knopKlus: 'Naar Misdaden', // tekst-check: uitzondering woord Misdaden is de naam van de pagina in het menu
      knopAlle: 'Naar Misdaden', // tekst-check: uitzondering woord Misdaden is de naam van de pagina in het menu
      opTitel: 'Je energie is op',
      opZin: 'Genoeg voor je volgende klus over',
      knopTrainen: 'Trainen en bijkomen',
      knopBijkomen: 'Bijkomen',
      wachtTitel: 'Je klussen staan even op wacht',
      wachtZin: 'De eerste kan weer over',
      geldTitel: 'Je hebt te weinig contant',
      geldZin: 'De klussen die over zijn, vragen geld vooraf.',
      celTitel: 'Je zit in de bajes',
      celZin: 'Vrij over',
      knopBajes: 'Naar de bajes',
      zhTitel: 'Je ligt in het ziekenhuis',
      zhZin: 'Beter over'
    },

    // Klaar voor je: hooguit drie regels
    klaar: {
      kop: 'Klaar voor je', // tekst-check: uitzondering kop vaste naam van het blok, ook in de zijbalk (schil.js)
      mo: 'Opdracht van Mo',
      trainKlaar: 'Je training is klaar',
      trainKlaarSub: 'Zet de volgende klaar.',
      trainVrij: 'Een trainingsplek is vrij',
      trainVrijSub: 'Loopt door terwijl jij weg bent.',
      kasVol: zaak => `De kas van ${zaak} is vol`,
      kassenVol: n => `${n} kassen zijn vol`,
      kasSub: 'Haal je geld op.',
      rust: 'Bijkomen',
      rustSub: 'Uitrusten is gratis, koffie werkt meteen.',
      achtergrond: 'Je achtergrond kiezen',
      achtergrondSub: 'Voordeel bij sommige klussen.',
      winkel: 'Kleding passen',
      winkelSub: 'Meer kans of meer buit.'
    },

    // één regel onderaan
    stad: {
      dicht: datum => `De Pixelstad opent op ${datum}.`,
      open: 'Loop door de Pixelstad'
    }
  };
});
