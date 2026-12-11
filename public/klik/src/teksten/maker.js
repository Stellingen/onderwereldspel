/* teksten/maker.js (M3-06, ontwerp 06 §5.2 tot §5.5): de teksten van de maker en van server/routes/profiel.js.
 *
 * De namen van huid, kapsels, kleuren en de andere keuzes die "Wie ben jij?" ook heeft, staan in teksten/eerste-dag.js
 * (OW.teksten.eersteDag.namen); hier staat alleen wat de maker erbij heeft. Draait in Node (server, tekst-check, tests) en in
 * de browser (OW.teksten.maker).
 */
(function (wortel, maak) {
  'use strict';
  const t = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = t;
  else { wortel.OW = wortel.OW || {}; wortel.OW.teksten = wortel.OW.teksten || {}; wortel.OW.teksten.maker = t; }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  return {
    titel: 'Je personage',
    zin: 'Tik een keuze en je ziet het meteen. Alles wordt vanzelf bewaard.',
    zinNieuw: 'Tik een keuze en je ziet het meteen. Kies op het eind je straatnaam.',
    tabs: { lichaam: 'Lichaam', gezicht: 'Gezicht', haar: 'Haar', stijl: 'Stijl', naam: 'Naam' },
    // tab Stijl: je eigen kleding uit de kast (GET /api/uitrusting)
    kast: {
      titel: 'Je kleding',
      zin: 'Tik op een stuk om het aan of uit te trekken. Groen is een voordeel, rood een nadeel.',
      winkel: 'Naar de winkels',
      aan: 'Aan',
      trekAan: 'Aantrekken',
      leeg: 'Je hebt nog geen eigen kleding. In de winkels koop je stukken die je klussen beter maken.',
      laden: 'Je kast wordt opgehaald…',
      fout: 'Je kast kon niet worden opgehaald.',
      opnieuw: 'Opnieuw proberen',
      nietGelukt: 'Aantrekken lukte niet. Probeer het opnieuw.'
    },
    tabZin: {
      lichaam: 'Zo sta je op straat: je figuur, je huid en je bouw.',
      gezicht: 'Begin bij een gezicht en maak het daarna van jou.',
      haar: 'Je kapsel en je kleur. En een baard, als je wilt.',
      stijl: 'Je kleding, wat je op je hoofd en je huid draagt, en je make-up.',
      naam: 'Zo heet je op straat en op de ranglijst.'
    },

    // knoppen rond het toneel
    verras: 'Verras me',
    verrasTab: tab => `Verras me: ${tab.toLowerCase()}`,
    verrasAlles: 'Verras me helemaal',
    ongedaan: 'Ongedaan maken',
    opnieuw: 'Opnieuw',
    draaiL: 'Draai naar links',
    draaiR: 'Draai naar rechts',
    kanten: { voor: 'Voorkant', zij: 'Zijkant', achter: 'Achterkant' },
    zoomIn: 'Inzoomen op je gezicht',
    zoomUit: 'Heel lichaam',
    houdingKop: 'Houding bekijken',
    houdingen: { rust: 'Losjes', zakken: 'Handen in zakken', armen: 'Armen gekruist', duim: 'Duim in de riem' },
    pop: naam => `Zo zie je eruit${naam ? ': ' + naam : ''}`,
    details: 'Meer keuzes',
    minder: 'Minder keuzes',
    alle: n => `Alle ${n}`,
    volgende: tab => `Verder naar ${tab.toLowerCase()}`,
    sneltoetsen: 'Pijltjes kiezen, Ctrl+Z maakt ongedaan, R verrast je, Q en E draaien, Z zoomt in.',

    // bewaren
    bewaren: 'Bewaren',
    bezig: 'Even bewaren',
    bewaard: 'Bewaard',
    nietBewaard: 'Niet bewaard',
    concept: 'Nog niet bewaard: kies op het eind je straatnaam.',
    gratisTot: tijd => `Tot ${tijd} verander je alles gratis.`,
    gratisVoorbij: 'Na je eerste dag verander je hier gratis je houding, uitstraling, make-up, hoofdbedekking en bril. De rest doe je bij de kapper of in de kliniek.',
    vandaag: tijd => `vandaag ${tijd}`,
    morgen: tijd => `morgen ${tijd}`,
    slot: 'Kost geld na je eerste dag',

    // groepen die "Wie ben jij?" niet heeft
    groepen: {
      figuur: 'Figuur', huid: 'Huid', bouw: 'Bouw', leeftijd: 'Leeftijd', lengte: 'Lengte', houding: 'Zo sta je',
      gezicht: 'Gezicht', oogKleur: 'Ogen', uitstraling: 'Uitstraling',
      vorm: 'Vorm van je gezicht', kaak: 'Kaak', kin: 'Kin', jukbeen: 'Jukbeenderen', ogenVorm: 'Vorm van je ogen', ooglid: 'Ooglid',
      oogAfstand: 'Afstand tussen je ogen', wenkbrauw: 'Wenkbrauwen', brauwDikte: 'Dikte van je wenkbrauwen', neus: 'Neus', mond: 'Mond',
      lippen: 'Lippen', oren: 'Oren',
      kapsel: 'Kapsel', textuur: 'Haarstructuur', haarkleur: 'Haarkleur', tint: 'Kleurtje', baard: 'Baard', baardKleur: 'Baardkleur',
      bakkebaarden: 'Bakkebaarden',
      hoofdbedekking: 'Op je hoofd', bedekkingKleur: 'Kleur', bril: 'Bril', piercing: 'Piercings', metaal: 'Metaal',
      tattoo: 'Tattoos', motief: 'Motief', litteken: 'Littekens', sproeten: 'Sproeten', moedervlek: 'Moedervlek', pigment: 'Pigmentvlekken',
      gouden: 'Gouden tand', lip: 'Lipkleur', oogschaduw: 'Oogschaduw', liner: 'Oogpotlood', wimpers: 'Wimpers', blos: 'Blos'
    },
    namen: {
      houding: { los: 'Los', recht: 'Rechtop', breed: 'Breed' },
      vorm: { ovaal: 'Ovaal', rond: 'Rond', hoekig: 'Hoekig', lang: 'Lang', hart: 'Hart', peer: 'Peer' },
      kaak: { smal: 'Smal', gewoon: 'Gewoon', breed: 'Breed' },
      kin: { rond: 'Rond', spits: 'Spits', gespleten: 'Met kuiltje' },
      jukbeen: { vlak: 'Vlak', gewoon: 'Gewoon', hoog: 'Hoog' },
      ogenVorm: { amandel: 'Amandel', rond: 'Rond', smal: 'Smal', hangend: 'Hangend', opgetrokken: 'Opgetrokken' },
      ooglid: { dubbel: 'Dubbel', enkel: 'Enkel', overhangend: 'Overhangend' },
      oogAfstand: { dicht: 'Dicht bij elkaar', gewoon: 'Gewoon', wijd: 'Wijd' },
      wenkbrauw: { recht: 'Recht', boog: 'Boog', hoekig: 'Hoekig', rond: 'Rond', borstelig: 'Borstelig', getekend: 'Getekend' },
      brauwDikte: { dun: 'Dun', gewoon: 'Gewoon', dik: 'Dik' },
      neus: { recht: 'Recht', breed: 'Breed', smal: 'Smal', haak: 'Haakneus', stomp: 'Stomp', lang: 'Lang' },
      mond: { gewoon: 'Gewoon', breed: 'Breed', smal: 'Smal', scheef: 'Scheef', klein: 'Klein' },
      lippen: { dun: 'Dun', gewoon: 'Gewoon', vol: 'Vol' },
      oren: { klein: 'Klein', gewoon: 'Gewoon', groot: 'Groot', afstaand: 'Afstaand' },
      tint: { geen: 'Geen', uitgroei: 'Uitgroei', punten: 'Lichte punten', 'grijze-slapen': 'Grijze slapen' },
      bakkebaarden: { false: 'Nee', true: 'Ja' },
      bril: { geen: 'Geen', rond: 'Rond', rechthoek: 'Rechthoekig', dik: 'Dik montuur' },
      piercing: { oorlel: 'Oorlel', helix: 'Bovenoor', 'beide-oren': 'Beide oren', 'neus-stud': 'Neusknopje', 'neus-ring': 'Neusring',
        septum: 'Septum', wenkbrauw: 'Wenkbrauw', lip: 'Lip' },
      metaal: { goud: 'Goud', zilver: 'Zilver' },
      tattoo: { nek: 'Nek', 'hand-l': 'Linkerhand', 'hand-r': 'Rechterhand', 'onderarm-l': 'Linkeronderarm', 'onderarm-r': 'Rechteronderarm',
        traan: 'Traan onder je oog', borst: 'Borst' },
      motief: { zwaluw: 'Zwaluw', anker: 'Anker', roos: 'Roos', ster: 'Ster', dolk: 'Dolk', hart: 'Hart', schedel: 'Schedel', kompas: 'Kompas',
        slang: 'Slang', letters: 'Letters' },
      litteken: { wenkbrauw: 'Wenkbrauw', wang: 'Wang', neusbrug: 'Neusbrug', lip: 'Lip', kin: 'Kin', hand: 'Hand' },
      sproeten: { geen: 'Geen', licht: 'Een paar', veel: 'Veel' },
      moedervlek: { wang: 'Wang', mondhoek: 'Mondhoek', kin: 'Kin' },
      pigment: { gezicht: 'Gezicht', handen: 'Handen' },
      gouden: { false: 'Nee', true: 'Ja' },
      wimpers: { natuurlijk: 'Naturel', vol: 'Vol', lang: 'Lang' },
      blos: { uit: 'Geen', zacht: 'Zacht', sterk: 'Sterk' }
    },
    kenmerkTeller: (n, max) => `${n} van ${max} kenmerken`,
    kenmerkVol: max => `Je hebt al ${max} kenmerken. Haal er eerst een weg.`,

    // de straatnaam en de onthulling
    naam: {
      label: 'Je straatnaam',
      hulp: 'Drie tot zestien tekens. Begin met een letter.',
      nieuw: 'Andere naam',
      controleren: 'Even kijken of die vrij is.',
      vrij: 'Vrij',
      eigen: 'Dit is je naam nu',
      bezet: 'Die naam is al van iemand anders. Deze zijn nog vrij:',
      ongepast: 'Die naam kunnen we niet toelaten. Kies een andere.',
      gereserveerd: 'Die naam is van het spel zelf.',
      vorm: 'Een straatnaam heeft 3 tot 16 tekens: letters, cijfers, spaties, ’ en -, en begint met een letter.',
      teVaak: 'Je hebt veel namen geprobeerd. Wacht een minuut en probeer het dan opnieuw.'
    },
    klaar: 'Klaar, laat me zien',
    onthulKop: 'Dit ben jij',
    onthulZin: naam => `${naam} gaat de straat op.`,
    naarStart: 'De straat op',
    verderAanpassen: 'Nog iets aanpassen',
    achtergrondLater: 'Je achtergrond kies je zo meteen, als je weet wat vluchten en buit betekenen.',

    // meldingen
    leeg: 'Er is niets om ongedaan te maken',
    leegOpnieuw: 'Er is niets om opnieuw te doen',
    verrast: 'Nieuw uiterlijk. Ctrl+Z zet het terug.',

    // server (routes/profiel.js); de speler leest ze zoals ze hier staan
    server: {
      verzoek: 'Het verzoek klopt niet.',
      persoon: 'Dit uiterlijk klopt niet. Laad de pagina opnieuw en probeer het nog eens.',
      naamNodig: 'Kies eerst je straatnaam, dan bewaren we je personage.',
      naamTeVroeg: 'Je straatnaam verander je één keer per 30 dagen. Probeer het later nog eens.',
      stand: 'Je voortgang kon niet worden opgeslagen. Laad de pagina opnieuw.',
      teVaak: 'Je bewaart heel vaak. Wacht een minuut en probeer het dan opnieuw.',
      geenAccount: 'Dit account bestaat niet.',
      onbekend: 'Die speler kennen we niet.',
      betalen: {
        kapper: 'Je haar verander je na je eerste dag bij de kapper.',
        kliniek: 'Dit verander je na je eerste dag in de kliniek.',
        tatoeeerder: 'Tattoos en piercings verander je na je eerste dag bij de tatoeëerder.'
      }
    }
  };
});
