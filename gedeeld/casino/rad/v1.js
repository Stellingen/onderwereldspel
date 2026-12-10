/*
 * gedeeld/casino/rad/v1.js (pakket M4-01)
 * Dagelijks rad, motor versie 1 (ontwerp 07 §2.12). Gratis, één draai per speldag (dat telt de server), geen inzet.
 * 20 gelijke vakken; waarden in duizendsten van U (uurinkomen van je rang). Gouden vak: bonusrad met 10 gelijke vakken.
 * Gratis kraslot: de waarde (20/1.000 U) staat in `kraslot`; de server speelt dat later als eigen ronde met een eigen nonce.
 *
 * Volgorde van trekken: één kies(20 gelijke vakken); bij het Gouden vak één kies(10 gelijke vakken).
 *   start(r, params, 0, {U})   U = uurinkomen in hele centen (de server rondt naar beneden af)
 *
 * Draait in Node (CommonJS) en in de browser (OW.casino.motor['rad@1']). Geen DOM, geen klok.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak(wortel);
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.casino = wortel.OW.casino || {};
    wortel.OW.casino.motor = wortel.OW.casino.motor || {};
    wortel.OW.casino.motor[mod.MOTOR] = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function (wortel) {
  'use strict';

  function neem(naam) {
    if (typeof module === 'object' && module && module.exports && typeof require === 'function') return require('../' + naam);
    return wortel.OW.casino[naam];
  }
  var kern = neem('kern');

  var SPEL = 'rad', VERSIE = 1;

  function gelijk(n) { var w = []; for (var i = 0; i < n; i++) w.push(1); return w; }

  // trekt het vak (en zo nodig het bonusvak); waarde in duizendsten U, of 'kras'
  function draai(r, R) {
    var vak = r.kies(gelijk(R.vakken.length), R.vakken.length);
    var v = R.vakken[vak], bonusVak = null;
    if (v === 'goud') { bonusVak = r.kies(gelijk(R.bonus.length), R.bonus.length); v = R.bonus[bonusVak]; }
    return { vak: vak, bonusVak: bonusVak, waarde: v };
  }

  function start(r, R, inzet, keuze) {
    if (inzet !== 0) throw kern.fout('inzet', 'het rad heeft geen inzet');
    var U = keuze && keuze.U;
    if (!kern.isCent(U) || U === 0) throw kern.fout('keuze', 'U in hele centen');
    var d = draai(r, R);
    var t = kern.nieuw(SPEL, VERSIE, 0);
    t.vak = d.vak;
    t.bonusVak = d.bonusVak;
    t.kraslot = d.waarde === 'kras' ? Math.floor(U * R.kraslot / 1000) : 0;
    return kern.klaar(t, d.waarde === 'kras' ? 0 : Math.floor(U * d.waarde / 1000));
  }

  var ZICHT_KLAAR = ['spel', 'motor', 'status', 'inzet', 'vak', 'bonusVak', 'kraslot', 'uit'];
  function zicht(t) { return kern.kies(t, ZICHT_KLAAR); }
  function actie() { throw kern.fout('actie', 'het rad heeft geen acties'); }
  function afronden(t) { return kern.kopie(t); }

  return {
    SPEL: SPEL, VERSIE: VERSIE, MOTOR: SPEL + '@' + VERSIE, EENKLAP: true,
    ZICHT_OPEN: ZICHT_KLAAR, ZICHT_KLAAR: ZICHT_KLAAR,
    start: start, actie: actie, zicht: zicht, afronden: afronden,
    _: { draai: draai }
  };
});
