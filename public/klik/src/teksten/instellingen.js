/* teksten/instellingen.js (M2-21): de teksten van Jij › Profiel en instellingen (ontwerp 03 §2.2, §2.7, §2.8 en §4.8,
 * 08-teksten/15-account). Percentages vult de pagina in.
 *
 * In de browser: OW.teksten.instellingen (paginas/jij-instellingen.js). In Node: require. Gaat door scripts/tekst-check.js.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.teksten = wortel.OW.teksten || {};
    wortel.OW.teksten.instellingen = mod;
    if (wortel.OW.gestart && wortel.OW.na) wortel.OW.na(false);
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  return Object.freeze({
    titel: 'Profiel en instellingen',
    zin: 'Hoe je eruitziet en hoe het spel klinkt. Onderaan staat je account.',
    terug: 'Jij',

    profiel: Object.freeze({
      kop: 'Jouw profiel',
      rang: function (rang, stap) { return rang + ', stap ' + stap; },
      wijzig: 'Personage en straatnaam wijzigen',
      maak: 'Maak je personage',
      wijzigSub: 'Je uiterlijk en de naam die anderen zien.',
      lid: 'Lidmaatschap',
      gratis: 'Je speelt gratis',
      code: 'Code invullen',
      codeSub: 'Een cadeaucode of actiecode inwisselen.'
    }),

    geluid: Object.freeze({
      kop: 'Geluid',
      sub: 'Alleen geluidseffecten, geen muziek. Gewone knoppen maken geen geluid.',
      aan: 'Geluid aan',
      kanalen: Object.freeze([
        Object.freeze({ naam: 'Spel', sub: 'Klussen en geld' }),
        Object.freeze({ naam: 'Casino', sub: 'Kaarten en fiches' }),
        Object.freeze({ naam: 'Meldingen', sub: 'Iets is klaar of vraagt je aandacht' })
      ]),
      volume: function (naam) { return 'Volume ' + naam.toLowerCase(); },
      standaard: function (pct) { return 'Terug naar ' + pct; },
      uit: 'Het geluid staat uit. Zet het aan om de volumes te kiezen.'
    }),

    beeld: Object.freeze({
      kop: 'Beeld',
      thema: 'Thema',
      themaSub: 'Nacht is donker en rustig voor je ogen. Dag is licht, handig buiten.',
      nacht: 'Nacht',
      dag: 'Dag',
      tekst: 'Tekstgrootte',
      normaal: 'Normaal',
      groot: 'Groot',
      beweging: 'Minder beweging',
      bewegingSub: 'Geen schuiven of schudden. Tellers springen meteen naar het eind.',
      bewegingToestel: 'Je toestel vraagt al om minder beweging. Het spel volgt dat.'
    }),

    account: Object.freeze({
      kop: 'Account',
      link: 'Mijn account',
      linkSub: 'E-mailadres, wachtwoord, toegang en je gegevens.',
      uit: 'Uitloggen',
      uitSub: 'Je voortgang staat op de server. Je logt alleen op dit apparaat uit.',
      bezig: 'Je wordt uitgelogd.',
      fout: 'Uitloggen lukte niet. Controleer je verbinding en probeer het nog eens.'
    }),

    bewaard: 'Bewaard'
  });
});
