/*
 * gedeeld/casino/hoogvlieger/v1.js (pakket M4-01)
 * Hoogvlieger (crash), motor versie 1 (ontwerp 07 §2.4, advies 07-casino/03 en /09 §3.3).
 *
 * Trekking: u52 = a · 2²⁰ + (b >>> 12) uit twee getallen van de stroom, dan in BigInt
 *   c = min(100.000, max(100, floor(97 · 2⁵² / (2⁵² − u52))))   in honderdsten.
 * Uitstappen op x (honderdsten) wint als c ≥ x; dan is P(c ≥ x) = 0,97 / x en de RTP 97,00% voor elk doel.
 *
 * Tijd zit NIET in de motor. De server meet t_a, rekent x = min(x_gezien, floor(100 · m(t_a)) / 100) met m(t) = e^(0,12·t)
 * en geeft mee of het verzoek binnen het venster kwam (t_a ≤ t_knal + W). De motor beslist daarna alleen met hele getallen.
 *   start(r, params, inzet, {doel})            doel in honderdsten, 101 tot en met 100.000 (automatisch uitstappen, altijd aan)
 *   actie(t, {soort:'uit', x, opTijd}, r)      met de hand uitstappen; x ≥ 101; x boven het doel telt als het doel
 *   afronden(t, r)                             automatisch op het doel (ook na een knal of een weggevallen verbinding)
 * venster(rttP90) geeft W in ms: klem(rtt_p90 / 2 + 80, 150, 500), naar beneden op hele ms.
 *
 * Draait in Node (CommonJS) en in de browser (OW.casino.motor['hoogvlieger@1']). Geen DOM, geen klok.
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

  var SPEL = 'hoogvlieger', VERSIE = 1;
  var T52 = 4503599627370496n;   // 2⁵²

  // knalpunt in honderdsten uit u52 (BigInt); rtp in procent (97)
  function knalpunt(u52, rtp, min, max) {
    var c = BigInt(rtp) * T52 / (T52 - u52);
    if (c < BigInt(min)) c = BigInt(min);
    if (c > BigInt(max)) c = BigInt(max);
    return Number(c);
  }

  // P(c ≥ x) als exacte breuk teller / 2⁵² (voor de rekenscripts): floor(97 · 2⁵² / x) / 2⁵²
  function kansTeller(x, rtp) { return BigInt(rtp) * T52 / BigInt(x); }

  function venster(rttP90, H) {
    var v = H ? H.venster : { min: 150, max: 500, plus: 80 };
    var rtt = Number.isFinite(rttP90) && rttP90 > 0 ? Math.floor(rttP90) : 0;
    var w = Math.floor(rtt / 2) + v.plus;
    return w < v.min ? v.min : w > v.max ? v.max : w;
  }

  function start(r, H, inzet, keuze) {
    kern.eisInzet(inzet);
    var doel = keuze && keuze.doel != null ? keuze.doel : H.standaardDoel;
    if (!Number.isSafeInteger(doel) || doel < H.minUit || doel > H.maxDoel) throw kern.fout('keuze', 'doel van 1,01× tot 1.000×');
    var c = knalpunt(r.u52(), H.rtp, H.min, H.max);
    var t = kern.nieuw(SPEL, VERSIE, inzet);
    t.doel = doel;
    t.c = c;
    t.x = null;
    t.hoe = null;
    return t;
  }

  function sluit(t, x, hoe) {
    t.hoe = hoe;
    if (x !== null && x <= t.c) { t.x = x; return kern.klaar(t, kern.uitH(t.inzet, x)); }
    t.x = null;
    return kern.klaar(t, 0);
  }

  function actie(t0, a) {
    kern.eisOpen(t0);
    if (!a || a.soort !== 'uit') throw kern.fout('actie', 'alleen uitstappen');
    var x = a.x;
    if (!Number.isSafeInteger(x) || x < 101) throw kern.fout('stap', 'x onder 1,01×');
    var t = kern.kopie(t0);
    if (x > t.doel) x = t.doel;
    if (a.opTijd !== true) return sluit(t, null, 'te_laat');
    return sluit(t, x, 'hand');
  }

  function afronden(t0) {
    if (t0.status !== 'open') return kern.kopie(t0);
    var t = kern.kopie(t0);
    return sluit(t, t.doel, 'doel');
  }

  var ZICHT_OPEN = ['spel', 'motor', 'status', 'inzet', 'doel', 'uit'];
  var ZICHT_KLAAR = ['spel', 'motor', 'status', 'inzet', 'doel', 'uit', 'c', 'x', 'hoe'];
  function zicht(t) { return kern.kies(t, t.status === 'open' ? ZICHT_OPEN : ZICHT_KLAAR); }

  return {
    SPEL: SPEL, VERSIE: VERSIE, MOTOR: SPEL + '@' + VERSIE, EENKLAP: false,
    ZICHT_OPEN: ZICHT_OPEN, ZICHT_KLAAR: ZICHT_KLAAR,
    start: start, actie: actie, zicht: zicht, afronden: afronden,
    knalpunt: knalpunt, venster: venster,
    _: { knalpunt: knalpunt, kansTeller: kansTeller, T52: T52 }
  };
});
