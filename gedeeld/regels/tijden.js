/*
 * gedeeld/regels/tijden.js
 * `TIMERS`: elke timer van het klikspel één keer (FEITEN §3.1, ontwerp 01 §5).
 *
 * Elke timer heeft een basisduur in seconden (Gratis) en een schaal:
 *   'L'       × de lidfactor uit LID.L (1 / 0,8 / 0,65)
 *   'vast'    voor iedereen gelijk
 *   'energie' 3600 / LID.energiePerUur (beginnersdag 3 × zo snel, in de cel half zo snel)
 *   'lid'     de waarde staat per lidmaatschap in LID (sleutel `lid`, eenheid `eenheid` seconden)
 *   'eigen'   eigen waarde per lidmaatschap (staat alleen hier)
 * `duur(naam, tier, opt)` geeft seconden (exact; afronden doet wie toont of opslaat).
 *
 * Draait in Node (CommonJS) en in de browser (OW.regels.tijden). Geen DOM.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak(wortel);
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.regels = wortel.OW.regels || {};
    wortel.OW.regels.tijden = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function (wortel) {
  'use strict';

  function neem(naam) {
    if (typeof module === 'object' && module && module.exports && typeof require === 'function') return require('./' + naam);
    return wortel.OW.regels[naam];
  }

  var MIN = 60, UUR = 3600, DAG = 86400;
  function t(s, schaal, extra) {
    var o = { s: s, schaal: schaal };
    if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; });
    return Object.freeze(o);
  }

  var TIMERS = Object.freeze({
    // Bronnen
    energie: t(null, 'energie', { beginnersdag: 3, beginnersdagDuur: DAG, cel: 0.5 }),
    gezondheid: t(60, 'vast'),
    hitte: t(120, 'L'),                                  // hitte −1
    // Klus, cel, ziekenhuis
    klusWacht: t(null, 'L', { bron: 'klus.wacht', min: 60, max: 18 * MIN }),
    weggestuurd: t(null, 'L', { bron: 'klus.wacht', factor: 2 }),
    cel: t(null, 'L', { bron: 'klus.cel', max: 60 * MIN }),
    bajeswerk: t(2 * MIN, 'vast'),
    ziekenhuis: t(20 * MIN, 'L'),
    onderduiken: t(null, 'vast', { keuzes: [15 * MIN, 30 * MIN, 60 * MIN, 120 * MIN] }),
    // Training en werk
    training: t(10 * MIN, 'L', { bron: 'niveau', formule: '10 × (1 + niveau/4) min' }),
    baantje: t(null, 'vast', { keuzes: [UUR, 2 * UUR, 4 * UUR, 8 * UUR] }),
    // Reizen
    reisOV: t(5 * MIN, 'L'),
    reisAuto: t(3 * MIN, 'L'),
    reisVer: t(null, 'eigen', { gratis: 45 * MIN, vip: 36 * MIN, hr: 15 * MIN }),
    // Witwassen
    witwasZaak: t(60 * MIN, 'L'),
    witwasKees: t(30 * MIN, 'L'),
    witwasKassa: t(30 * MIN, 'L'),     // fiches wisselen in het casino (FEITEN §3.1)
    witwasAuto: t(120 * MIN, 'L'),
    witwasCrypto: t(6 * UUR, 'L'),
    // Bezit
    vastgoedOverdracht: t(30 * MIN, 'L'),
    vastgoedHouden: t(72 * UUR, 'vast'),
    zaakBouwen2: t(2 * UUR, 'L'),
    zaakBouwen3: t(8 * UUR, 'L'),
    kasVol: t(null, 'lid', { lid: 'kasVolUur', eenheid: UUR }),
    lening: t(14 * DAG, 'vast'),
    woekeraar: t(7 * DAG, 'vast'),
    memecoinNieuw: t(6 * UUR, 'vast'),
    memecoinMax: t(48 * UUR, 'vast'),
    // Overige systemen
    autoStelen: t(5 * MIN, 'L'),
    heler: t(30 * MIN, 'L'),
    dealRonde: t(2 * MIN, 'L'),
    huurmoordVoorbereiding: t(null, 'L', { bereik: [20 * MIN, 60 * MIN] }),
    huurmoordNieuw: t(2 * UUR, 'L'),
    wraak: t(30 * MIN, 'vast', { offline: 10 * MIN }),
    familieGesprek: t(60 * MIN, 'L'),
    familieWisselen: t(7 * DAG, 'vast'),
    familiePeriode: t(48 * UUR, 'vast'),
    // Opkikkers (tijd tot de volgende)
    koffie: t(UUR, 'vast'),
    broodje: t(3 * UUR, 'vast'),
    sauna: t(12 * UUR, 'vast'),
    thuisUitrusten: t(3 * UUR, 'vast'),
    weekendWeg: t(7 * DAG, 'vast'),
    // Overig
    outfitTelt: t(60, 'vast'),
    aangifte: t(24 * UUR, 'vast'),
    gebeurtenisVooraf: t(6 * UUR, 'vast'),
    gebeurtenisDuur: t(4 * UUR, 'vast')
  });

  /*
   * Duur in seconden.
   * opt: { klus (voor klusWacht, weggestuurd, cel), niveau (training), basis (voor timers zonder vaste duur),
   *        beginnersdag (energie), inCel (energie) }
   */
  function duur(naam, tier, opt) {
    var T = TIMERS[naam];
    if (!T) throw new Error('onbekende timer: ' + naam);
    var LID = neem('lid');
    var tr = LID.tier(tier);
    opt = opt || {};
    if (T.schaal === 'eigen') return T[tr];
    if (T.schaal === 'lid') return LID[T.lid][tr] * T.eenheid;
    if (T.schaal === 'energie') {
      var e = UUR / LID.energiePerUur[tr];
      if (opt.beginnersdag) e /= T.beginnersdag;
      if (opt.inCel) e /= T.cel;
      return e;
    }
    var s = T.s;
    if (T.bron === 'klus.wacht') s = opt.klus.wacht * (T.factor || 1);
    else if (T.bron === 'klus.cel') s = Math.min(T.max, opt.klus.cel * MIN);
    else if (T.bron === 'niveau') s = T.s * (1 + (opt.niveau || 0) / 4);
    else if (s === null) s = opt.basis;
    if (T.keuzes && T.keuzes.indexOf(s) < 0) throw new Error('timer ' + naam + ': kies uit ' + T.keuzes.join(', '));
    if (T.bereik && !(s >= T.bereik[0] && s <= T.bereik[1])) throw new Error('timer ' + naam + ' buiten ' + T.bereik.join('..'));
    if (typeof s !== 'number' || !isFinite(s)) throw new Error('timer ' + naam + ' heeft een duur nodig');

    if (T.schaal === 'L') return s * LID.L[tr];
    if (T.schaal === 'vast') return s;
    throw new Error('onbekende schaal: ' + T.schaal);
  }

  return { TIMERS: TIMERS, duur: duur, MIN: MIN, UUR: UUR, DAG: DAG };
});
