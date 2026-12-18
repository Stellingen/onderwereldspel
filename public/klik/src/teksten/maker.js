/* teksten/maker.js (M3-06, ontwerp 06 §5.2 tot §5.5): de teksten van de maker en van server/routes/profiel.js.
 *
 * Eén model (besluit eigenaar 18 december). De namen van de keuzes (huid, haar, baard, litteken, tattoo) staan in
 * teksten/eerste-dag.js (OW.teksten.eersteDag.namen); hier staat alleen wat de maker erbij heeft. Draait in Node (server, tekst-check, tests) en in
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
    titel: 'Jouw man',
    zin: 'Tik een keuze en je ziet het meteen. Alles wordt vanzelf bewaard.',
    pop: naam => `Zo zie je eruit${naam ? ': ' + naam : ''}`,
    nieuw: 'Je hebt nog geen man. Kies eerst wie je bent.',
    kleding: 'Kleding kies je in Uitrusting.',
    naarKleding: 'Naar Uitrusting',
    naarKapper: 'Naar de kapper',

    // bewaren
    bezig: 'Even bewaren',
    bewaard: 'Bewaard',
    nietBewaard: 'Niet bewaard',
    gratisTot: tijd => `Tot ${tijd} verander je alles gratis.`,
    gratisVoorbij: 'Je eerste dag is voorbij. Haar en baard doe je bij de kapper, een litteken in de kliniek en een tattoo bij de tatoeëerder.',
    vandaag: tijd => `vandaag ${tijd}`,
    morgen: tijd => `morgen ${tijd}`,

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
    naamOpslaan: 'Naam opslaan',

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
        tatoeeerder: 'Een tattoo verander je na je eerste dag bij de tatoeëerder.'
      }
    }
  };
});
