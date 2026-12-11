/* teksten/stad-kijk.js: de teksten van /game/stad, de Pixelstad in aanbouw (besluit eigenaar 12 dec, docs/revamp/bouw/STIJL.md).
 * De datum komt kant-en-klaar binnen uit LID.STAD_OPENT (gedeeld/regels/lid.js); hier staat geen datum en geen getal.
 * Geen koopdruk en geen belofte die verder gaat dan de datum. "Laat het me weten" bewaart alleen een vlag; er gaat niets weg.
 *
 * In de browser: OW.teksten.stadKijk (paginas/stad-kijk.js). In Node: require. Alles gaat door scripts/tekst-check.js.
 */
(function (wortel, maak) {
  'use strict';
  var t = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = t;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.teksten = wortel.OW.teksten || {};
    wortel.OW.teksten.stadKijk = t;
    if (wortel.OW.gestart && wortel.OW.na) wortel.OW.na(false);
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  function mv(n, een, meer) { return n + ' ' + (n === 1 ? een : meer); }

  return Object.freeze({
    titel: 'De Pixelstad',
    chip: 'In aanbouw',

    // voor de datum
    kop: 'De Pixelstad is in aanbouw',
    zin: 'Achter het hek wordt nog gebouwd. De kranen draaien, de steigers staan en in de eerste panden brandt al licht.',
    opent: 'De poort gaat open op',
    om: function (tijd) { return 'om ' + tijd; },
    nog: 'Nog',
    dagen: function (n) { return n === 1 ? 'dag' : 'dagen'; },
    uur: 'uur',
    nogZin: function (d, u) { return 'Nog ' + mv(d, 'dag', 'dagen') + ' en ' + u + ' uur.'; },

    // na de datum: nooit een verlopen datum
    kopKlaar: 'De Pixelstad komt eraan',
    zinKlaar: 'De laatste steigers gaan eraf. De bouwers leggen de laatste hand aan de straten.',
    klaarKop: 'Bijna zover',
    klaarTekst: 'De stad is zo goed als klaar. Kijk snel weer op deze pagina.',

    // laat het me weten: alleen een voorkeur in je instellingen
    weten: 'Laat het me weten',
    wetenUit: 'Zet dit aan als je erbij wilt zijn. We bewaren het bij je instellingen en sturen je geen mail.',
    wetenAan: 'Staat aan. We onthouden dat je erbij wilt zijn.',

    // wat er komt en voor wie
    watKop: 'Wat er komt',
    wat: Object.freeze([
      Object.freeze({ ico: 'rennen', kop: 'Lopen en rijden', tekst: 'Loop en rij zelf door de straten, van de grachten tot de haven.' }),
      Object.freeze({ ico: 'pin', kop: 'Klussen op locatie', tekst: 'Je klussen doe je op de plek zelf: bij de winkel, op de kade, in de garage.' }),
      Object.freeze({ ico: 'kroon', kop: 'Voor VIP en High roller', tekst: 'De stad is er voor leden. Het klikspel blijft gratis, met alle klussen.' })
    ]),

    knop: 'Terug naar de klussen',

    // het bord op het bouwhek (in het beeld; de pagina zet boven en naam in hoofdletters)
    bord: Object.freeze({
      boven: 'Bouwplaats',
      naam: 'Pixelstad',
      onder: function (datum) { return 'Opent ' + datum; },
      klaar: 'Bijna klaar'
    })
  });
});
