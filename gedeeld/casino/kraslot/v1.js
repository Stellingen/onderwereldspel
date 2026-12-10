/*
 * gedeeld/casino/kraslot/v1.js (pakket M4-01)
 * Krasloten, motor versie 1 (ontwerp 07 §2.6, advies 07-casino/05 §5). 9 vakjes (vak = rij × 3 + kolom), drie gelijke
 * bedragen = dat bedrag × de inzet.
 *
 * Volgorde van trekken:
 * 1. kies op 60.000 (de prijzen en daarna "geen prijs").
 * 2. Prijs: schud(9, 3) = de vakjes van de prijs; de overige 6 vakjes oplopend uit schud(pot, 6).
 *    Geen prijs: vakje 0..8 uit schud(pot, 9).
 *    De pot: de lage bedragen (1, 2, 5, 10) elk twee keer en de hoge (20, 100, 1.000) elk één keer, oplopend, zonder het
 *    prijsbedrag. Zo is er nooit een tweede drietal en nooit twee keer een hoog bedrag.
 * Gratis kraslot (rad, uitdaging): inzet 0 en keuze.waarde = de waarde in centen; de uitbetaling is prijs × waarde.
 *
 * Draait in Node (CommonJS) en in de browser (OW.casino.motor['kraslot@1']). Geen DOM, geen klok.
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

  var SPEL = 'kraslot', VERSIE = 1;

  function gewichten(K) {
    var w = [], s = 0;
    for (var i = 0; i < K.prijzen.length; i++) { w.push(K.prijzen[i][1]); s += K.prijzen[i][1]; }
    w.push(K.noemer - s);
    return w;
  }

  function pot(K, zonder) {
    var p = [];
    for (var i = 0; i < K.laag.length; i++) if (K.laag[i] !== zonder) p.push(K.laag[i], K.laag[i]);
    for (i = 0; i < K.hoog.length; i++) if (K.hoog[i] !== zonder) p.push(K.hoog[i]);
    return p;
  }

  // de kaart: {prijs (× inzet, 0 = geen), vak[9]}
  function kaart(r, K) {
    var i = r.kies(gewichten(K), K.noemer);
    var prijs = i < K.prijzen.length ? K.prijzen[i][0] : 0;
    var vak = new Array(K.vakken), p = pot(K, prijs);
    if (prijs) {
      var pos = r.schud(K.vakken, 3);
      var isPrijs = [];
      for (var j = 0; j < 3; j++) { vak[pos[j]] = prijs; isPrijs[pos[j]] = true; }
      r.schudLijst(p, K.vakken - 3);
      var n = 0;
      for (j = 0; j < K.vakken; j++) if (!isPrijs[j]) vak[j] = p[n++];
    } else {
      r.schudLijst(p, K.vakken);
      for (j = 0; j < K.vakken; j++) vak[j] = p[j];
    }
    return { prijs: prijs, vak: vak };
  }

  function start(r, K, inzet, keuze) {
    kern.eisInzet(inzet, true);
    var basis = inzet;
    if (inzet === 0) {
      basis = keuze && keuze.waarde;
      if (!kern.isCent(basis) || basis === 0) throw kern.fout('keuze', 'een gratis kraslot heeft een waarde in centen');
    }
    var k = kaart(r, K);
    var t = kern.nieuw(SPEL, VERSIE, inzet);
    t.basis = basis;
    t.prijs = k.prijs;
    t.vak = k.vak;
    return kern.klaar(t, k.prijs * basis);
  }

  var ZICHT_KLAAR = ['spel', 'motor', 'status', 'inzet', 'basis', 'prijs', 'vak', 'uit'];
  function zicht(t) { return kern.kies(t, ZICHT_KLAAR); }
  function actie() { throw kern.fout('actie', 'een kraslot heeft geen acties'); }
  function afronden(t) { return kern.kopie(t); }

  return {
    SPEL: SPEL, VERSIE: VERSIE, MOTOR: SPEL + '@' + VERSIE, EENKLAP: true,
    ZICHT_OPEN: ZICHT_KLAAR, ZICHT_KLAAR: ZICHT_KLAAR,
    start: start, actie: actie, zicht: zicht, afronden: afronden,
    _: { kaart: kaart, pot: pot, gewichten: gewichten }
  };
});
