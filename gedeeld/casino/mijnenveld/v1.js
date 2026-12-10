/*
 * gedeeld/casino/mijnenveld/v1.js (pakket M4-01)
 * Mijnenveld, motor versie 1 (ontwerp 07 §2.5, advies 07-casino/03).
 *
 * 5 × 5 vakjes (vak = rij × 5 + kolom), 1 tot 24 bommen. Trekking bij de start: schud(25, m), de eerste m posities zijn
 * bommen; daarna geen toeval meer. Na k veilige vakjes is de vermenigvuldiger 0,97 / P(k), P(k) = C(25 − m, k) / C(25, k),
 * als exacte breuk. Uitbetaling floor(inzet × 97 × C(25, k) / (100 × C(25 − m, k))) in BigInt.
 * Alle veilige vakjes open, of de volgende stap boven 5.000×: automatisch uitbetaald.
 *
 *   start(r, params, inzet, {bommen})
 *   actie(t, {soort:'open', vak}) en actie(t, {soort:'uit'})
 *   afronden(t): uitbetalen wat er staat; zonder open vakje de inzet terug
 *
 * Draait in Node (CommonJS) en in de browser (OW.casino.motor['mijnenveld@1']). Geen DOM, geen klok.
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

  var SPEL = 'mijnenveld', VERSIE = 1;

  function C(n, k) {
    if (k < 0 || k > n) return 0n;
    var r = 1n;
    for (var i = 0; i < k; i++) r = r * BigInt(n - i) / BigInt(i + 1);
    return r;
  }

  // breuk van de vermenigvuldiger na k veilige vakjes: teller / noemer
  function breuk(M, m, k) {
    return { teller: BigInt(M.rtp) * C(M.vakken, k), noemer: 100n * C(M.vakken - m, k) };
  }
  // uitbetaling in centen na k veilige vakjes
  function uitNa(M, inzet, m, k) {
    var b = breuk(M, m, k);
    return Number(BigInt(inzet) * b.teller / b.noemer);
  }
  // vermenigvuldiger in honderdsten, naar beneden (wat het scherm toont)
  function getoond(M, m, k) {
    var b = breuk(M, m, k);
    return Number(100n * b.teller / b.noemer);
  }
  // mag stap k nog (≤ maxMult)?
  function stapMag(M, m, k) {
    if (k > M.vakken - m) return false;
    var b = breuk(M, m, k);
    return b.teller <= BigInt(M.maxMult) * b.noemer;
  }
  // de hele ladder voor m bommen: [{k, getoond}]
  function ladder(M, m) {
    var uit = [];
    for (var k = 1; stapMag(M, m, k); k++) uit.push({ k: k, getoond: getoond(M, m, k) });
    return uit;
  }

  function start(r, M, inzet, keuze) {
    kern.eisInzet(inzet);
    var m = keuze && keuze.bommen;
    if (!Number.isSafeInteger(m) || m < M.bommen[0] || m > M.bommen[1]) throw kern.fout('keuze', 'bommen van 1 tot 24');
    var t = kern.nieuw(SPEL, VERSIE, inzet);
    t.m = m;
    t.bommen = r.schud(M.vakken, m).slice(0, m);
    t.open = [];
    t.bom = null;
    t.params = { rtp: M.rtp, vakken: M.vakken, maxMult: M.maxMult };
    return t;
  }

  function betaal(t, M) {
    return kern.klaar(t, uitNa(M, t.inzet, t.m, t.open.length));
  }

  function actie(t0, a) {
    kern.eisOpen(t0);
    var t = kern.kopie(t0), M = t.params;
    if (a && a.soort === 'open') {
      var v = a.vak;
      if (!Number.isSafeInteger(v) || v < 0 || v >= M.vakken) throw kern.fout('actie', 'geen vakje');
      if (t.open.indexOf(v) >= 0) throw kern.fout('actie', 'vakje is al open');
      if (t.bommen.indexOf(v) >= 0) { t.bom = v; return kern.klaar(t, 0); }
      t.open.push(v);
      var k = t.open.length;
      if (k === M.vakken - t.m || !stapMag(M, t.m, k + 1)) return betaal(t, M);
      return t;
    }
    if (a && a.soort === 'uit') {
      if (t.open.length === 0) throw kern.fout('stap', 'open eerst een vakje');
      return betaal(t, M);
    }
    throw kern.fout('actie', "actie is 'open' of 'uit'");
  }

  function afronden(t0) {
    if (t0.status !== 'open') return kern.kopie(t0);
    var t = kern.kopie(t0);
    if (t.open.length === 0) return kern.klaar(t, t.inzet);
    return betaal(t, t.params);
  }

  function beeld(t) {
    var k = t.open.length, M = t.params;
    return {
      spel: t.spel, motor: t.motor, status: t.status, inzet: t.inzet, uit: t.uit, m: t.m, open: t.open.slice(),
      x: k > 0 ? getoond(M, t.m, k) : 100,
      volgende: t.status === 'open' && stapMag(M, t.m, k + 1) ? getoond(M, t.m, k + 1) : null,
      bommen: t.bommen, bom: t.bom
    };
  }

  var ZICHT_OPEN = ['spel', 'motor', 'status', 'inzet', 'uit', 'm', 'open', 'x', 'volgende'];
  var ZICHT_KLAAR = ['spel', 'motor', 'status', 'inzet', 'uit', 'm', 'open', 'x', 'bommen', 'bom'];
  function zicht(t) { return kern.kies(beeld(t), t.status === 'open' ? ZICHT_OPEN : ZICHT_KLAAR); }

  return {
    SPEL: SPEL, VERSIE: VERSIE, MOTOR: SPEL + '@' + VERSIE, EENKLAP: false,
    ZICHT_OPEN: ZICHT_OPEN, ZICHT_KLAAR: ZICHT_KLAAR,
    start: start, actie: actie, zicht: zicht, afronden: afronden,
    ladder: ladder, getoond: getoond, uitNa: uitNa,
    _: { C: C, breuk: breuk, uitNa: uitNa, stapMag: stapMag, getoond: getoond }
  };
});
