/*
 * gedeeld/casino/videopoker/v1.js (pakket M4-01)
 * Videopoker Jacks or Better 9/6, motor versie 1 (ontwerp 07 §2.9, advies 07-casino/02 §4.3).
 *
 * Trekking bij de start: schud(52, 10). Posities 0-4 zijn de hand, 5-9 de reserve. Bij Ruil krijgt elke niet-vaste
 * positie, van links naar rechts, reserve 5, 6, 7, … Een keuze bepaalt welke reservekaarten gebruikt worden, nooit welke
 * het zijn. Uitbetaling × inzet: royal 800, straat in kleur 50, carré 25, full house 9, kleur 6, straat 4, drie gelijk 3,
 * twee paar 2, paar boeren of hoger 1. Geen dubbel of niks.
 *
 *   start(r, params, inzet)
 *   actie(t, {soort:'ruil', vast}, r)   vast = bitmasker 0..31, bit i = kaart i blijft
 *   afronden(t, r)                      ruilt met de beste keuze (exact)
 *   besteVast(hand, params)             de beste keuze, exact over alle trekkingen (ook het Spiekbriefje)
 *
 * Kaart id 0..51 (waarde = id % 13, kleur = floor(id / 13)). Handwaardering uit gedeeld/casino/poker.js.
 * Draait in Node (CommonJS) en in de browser (OW.casino.motor['videopoker@1']). Geen DOM, geen klok.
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
  var poker = neem('poker');

  var SPEL = 'videopoker', VERSIE = 1;
  var BOER = 9;

  // naam van de hand voor de tabel en de uitbetaling (× inzet)
  function hand(kaarten, T) {
    var s = poker.waardeer(kaarten), k = s >> 20;
    if (k === 9) return { naam: 'royal', x: T.royal };
    if (k === 8) return { naam: 'straatKleur', x: T.straatKleur };
    if (k === 7) return { naam: 'carre', x: T.carre };
    if (k === 6) return { naam: 'fullHouse', x: T.fullHouse };
    if (k === 5) return { naam: 'kleur', x: T.kleur };
    if (k === 4) return { naam: 'straat', x: T.straat };
    if (k === 3) return { naam: 'drieGelijk', x: T.drieGelijk };
    if (k === 2) return { naam: 'tweePaar', x: T.tweePaar };
    if (k === 1 && ((s >> 16) & 15) >= BOER) return { naam: 'boerenOfBeter', x: T.boerenOfBeter };
    return { naam: null, x: 0 };
  }

  function C(n, k) {
    if (k < 0 || k > n) return 0;
    var r = 1;
    for (var i = 0; i < k; i++) r = r * (n - i) / (i + 1);
    return r;
  }

  // beste vast-masker, exact: per masker de som van alle uitbetalingen over de C(47, 5 − k) trekkingen
  function besteVast(h, P) {
    var T = P.tabel, rest = [];
    for (var id = 0; id < 52; id++) if (h.indexOf(id) < 0) rest.push(id);
    var best = -1, bestSom = 0, bestN = 1;
    for (var m = 0; m < 32; m++) {
      var vast = [];
      for (var i = 0; i < 5; i++) if ((m >> i) & 1) vast.push(h[i]);
      var nodig = 5 - vast.length, somX = 0;
      var kaart = vast.slice();
      (function loop(van, diep) {
        if (diep === nodig) { somX += hand(kaart, T).x; return; }
        for (var j = van; j <= rest.length - (nodig - diep); j++) {
          kaart.push(rest[j]);
          loop(j + 1, diep + 1);
          kaart.pop();
        }
      })(0, 0);
      var n = C(47, nodig);
      if (best < 0 || somX * bestN > bestSom * n) { best = m; bestSom = somX; bestN = n; }
    }
    return best;
  }

  function start(r, P, inzet) {
    kern.eisInzet(inzet);
    var t = kern.nieuw(SPEL, VERSIE, inzet);
    t.kaarten = r.schud(52, 10).slice(0, 10);
    t.hand = t.kaarten.slice(0, 5);
    t.vast = null;
    t.tabel = P.tabel;
    return t;
  }

  function ruil(t, vast) {
    var volgende = 5;
    for (var i = 0; i < 5; i++) if (!((vast >> i) & 1)) t.hand[i] = t.kaarten[volgende++];
    t.vast = vast;
    var u = hand(t.hand, t.tabel);
    t.naam = u.naam;
    return kern.klaar(t, t.inzet * u.x);
  }

  function actie(t0, a) {
    kern.eisOpen(t0);
    if (!a || a.soort !== 'ruil') throw kern.fout('actie', "actie is 'ruil'");
    if (!Number.isSafeInteger(a.vast) || a.vast < 0 || a.vast > 31) throw kern.fout('actie', 'vast is een getal van 0 tot 31');
    return ruil(kern.kopie(t0), a.vast);
  }

  function afronden(t0) {
    if (t0.status !== 'open') return kern.kopie(t0);
    var t = kern.kopie(t0);
    var m = besteVast(t.hand, { tabel: t.tabel });
    t = ruil(t, m);
    t.afgemaakt = true;
    return t;
  }

  function beeld(t) {
    var nu = hand(t.hand, t.tabel);
    return { spel: t.spel, motor: t.motor, status: t.status, inzet: t.inzet, uit: t.uit, hand: t.hand.slice(), vast: t.vast,
      naam: t.status === 'open' ? nu.naam : t.naam };
  }

  var ZICHT_OPEN = ['spel', 'motor', 'status', 'inzet', 'uit', 'hand', 'naam'];
  var ZICHT_KLAAR = ['spel', 'motor', 'status', 'inzet', 'uit', 'hand', 'vast', 'naam'];
  function zicht(t) { return kern.kies(beeld(t), t.status === 'open' ? ZICHT_OPEN : ZICHT_KLAAR); }

  return {
    SPEL: SPEL, VERSIE: VERSIE, MOTOR: SPEL + '@' + VERSIE, EENKLAP: false,
    ZICHT_OPEN: ZICHT_OPEN, ZICHT_KLAAR: ZICHT_KLAAR,
    start: start, actie: actie, zicht: zicht, afronden: afronden, besteVast: besteVast,
    _: { hand: hand }
  };
});
