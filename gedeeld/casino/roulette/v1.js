/*
 * gedeeld/casino/roulette/v1.js (pakket M4-01)
 * Roulette, motor versie 1 (ontwerp 07 §2.8, advies 07-casino/05 §3). Europees wiel 0 tot 36, la partage: valt de 0,
 * dan krijg je op de zes kansvakken de helft terug. Uitbetaling per fiche inzet × 36 / aantal getallen (altijd hele centen).
 *
 * Trekking: één int(37).
 * Keuze: {inzetten: [[sleutel, bedrag], …]}, bedrag in centen per fiche, elke sleutel hooguit één keer.
 *   nummer:17 · split:17-20 · rij:1-2-3 · hoek:1-2-4-5 · zes:1-2-3-4-5-6 · kolom:1..3 · dozijn:1..3
 *   rood · zwart · even · oneven · laag · hoog · groep:buren|overkant|weesjes|nulspel (bedrag per fiche; 9/6/5/4 fiches)
 * Getallen in een sleutel staan oplopend; posities() geeft alle 157 geldige sleutels.
 *
 * Draait in Node (CommonJS) en in de browser (OW.casino.motor['roulette@1']). Geen DOM, geen klok.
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

  var SPEL = 'roulette', VERSIE = 1;
  var KANSEN = ['rood', 'zwart', 'even', 'oneven', 'laag', 'hoog'];

  // alle posities: sleutel → {getallen, kans}
  function posities(R) {
    var p = {};
    function zet(soort, g, kans) { p[soort + (g.length && !kans ? ':' + g.join('-') : '')] = { getallen: g, kans: !!kans }; }
    var n, i;
    for (n = 0; n <= 36; n++) p['nummer:' + n] = { getallen: [n], kans: false };
    for (n = 1; n <= 36; n++) {
      if (n % 3 !== 0) zet('split', [n, n + 1]);
      if (n <= 33) zet('split', [n, n + 3]);
    }
    zet('split', [0, 1]); zet('split', [0, 2]); zet('split', [0, 3]);
    for (n = 1; n <= 34; n += 3) zet('rij', [n, n + 1, n + 2]);
    zet('rij', [0, 1, 2]); zet('rij', [0, 2, 3]);
    for (n = 1; n <= 32; n++) if (n % 3 !== 0) zet('hoek', [n, n + 1, n + 3, n + 4]);
    zet('hoek', [0, 1, 2, 3]);
    for (n = 1; n <= 31; n += 3) zet('zes', [n, n + 1, n + 2, n + 3, n + 4, n + 5]);
    for (i = 1; i <= 3; i++) {
      var kol = [], doz = [];
      for (n = 1; n <= 36; n++) { if ((n - 1) % 3 === i - 1) kol.push(n); if (n > 12 * (i - 1) && n <= 12 * i) doz.push(n); }
      p['kolom:' + i] = { getallen: kol, kans: false };
      p['dozijn:' + i] = { getallen: doz, kans: false };
    }
    var rood = [], zwart = [], even = [], oneven = [], laag = [], hoog = [];
    for (n = 1; n <= 36; n++) {
      if (R.rood.indexOf(n) >= 0) rood.push(n); else zwart.push(n);
      if (n % 2 === 0) even.push(n); else oneven.push(n);
      if (n <= 18) laag.push(n); else hoog.push(n);
    }
    var lijst = { rood: rood, zwart: zwart, even: even, oneven: oneven, laag: laag, hoog: hoog };
    for (i = 0; i < KANSEN.length; i++) p[KANSEN[i]] = { getallen: lijst[KANSEN[i]], kans: true };
    return p;
  }

  // keuze → lijst fiches {sleutel, getallen, kans, bedrag}; gooit bij iets wat niet kan
  function fiches(R, keuze) {
    var lijst = keuze && keuze.inzetten;
    if (!Array.isArray(lijst) || lijst.length === 0 || lijst.length > 200) throw kern.fout('keuze', 'geen inzetten');
    var P = posities(R), gezien = {}, uit = [];
    for (var i = 0; i < lijst.length; i++) {
      var e = lijst[i];
      if (!Array.isArray(e) || e.length !== 2 || typeof e[0] !== 'string') throw kern.fout('keuze', 'inzet is [sleutel, bedrag]');
      var sleutel = e[0], bedrag = e[1];
      if (!kern.isCent(bedrag) || bedrag === 0) throw kern.fout('keuze', 'bedrag in hele centen boven 0');
      if (gezien[sleutel]) throw kern.fout('keuze', 'dubbele sleutel ' + sleutel);
      gezien[sleutel] = true;
      if (sleutel.indexOf('groep:') === 0) {
        var g = R.groepen[sleutel.slice(6)];
        if (!g) throw kern.fout('keuze', 'onbekende groep');
        for (var j = 0; j < g.length; j++) uit.push({ sleutel: sleutel, getallen: g[j][1], kans: false, bedrag: bedrag });
        continue;
      }
      if (!Object.prototype.hasOwnProperty.call(P, sleutel)) throw kern.fout('keuze', 'onbekende inzet ' + sleutel);
      uit.push({ sleutel: sleutel, getallen: P[sleutel].getallen, kans: P[sleutel].kans, bedrag: bedrag });
    }
    return uit;
  }

  function terug(f, getal, laPartage) {
    if (f.getallen.indexOf(getal) >= 0) return f.bedrag * 36 / f.getallen.length;
    if (getal === 0 && f.kans && laPartage) return Math.floor(f.bedrag / 2);
    return 0;
  }

  function start(r, R, inzet, keuze) {
    var lijst = fiches(R, keuze), totaal = 0;
    for (var i = 0; i < lijst.length; i++) totaal += lijst[i].bedrag;
    if (inzet != null && inzet !== totaal) throw kern.fout('inzet', 'inzet is niet de som van de fiches');
    kern.eisInzet(totaal);
    var getal = r.int(37), uit = 0, perFiche = [];
    for (i = 0; i < lijst.length; i++) { var b = terug(lijst[i], getal, R.laPartage); uit += b; perFiche.push(b); }
    var t = kern.nieuw(SPEL, VERSIE, totaal);
    t.inzetten = keuze.inzetten;
    t.getal = getal;
    t.terug = perFiche;
    return kern.klaar(t, uit);
  }

  var ZICHT_KLAAR = ['spel', 'motor', 'status', 'inzet', 'inzetten', 'getal', 'terug', 'uit'];
  function zicht(t) { return kern.kies(t, ZICHT_KLAAR); }
  function actie() { throw kern.fout('actie', 'roulette heeft geen acties'); }
  function afronden(t) { return kern.kopie(t); }

  return {
    SPEL: SPEL, VERSIE: VERSIE, MOTOR: SPEL + '@' + VERSIE, EENKLAP: true,
    ZICHT_OPEN: ZICHT_KLAAR, ZICHT_KLAAR: ZICHT_KLAAR,
    start: start, actie: actie, zicht: zicht, afronden: afronden,
    posities: posities, fiches: fiches,
    _: { terug: terug }
  };
});
