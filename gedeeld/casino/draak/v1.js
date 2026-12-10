/*
 * gedeeld/casino/draak/v1.js (pakket M4-01)
 * Gouden Draak, motor versie 1 (ontwerp 07 §2.3). 5 rollen × 3 rijen, 20 lijnen. Parel (wild) op rol 2-4, gong (scatter)
 * op rol 1, 3 en 5: 3 gongs = 10 gratis spins met een reuzensymbool van 3 × 3. Gouden munten: 6 of meer = muntenbonus
 * (3 spins, elke nieuwe munt zet de teller terug op 3); alle 15 vakjes vol = Mega 2.000×.
 *
 * Volgorde van trekken (advies 07-casino/09 §3.2), vakje i = rol × 3 + rij:
 * 1. Per vakje: munt-drempel (115 op 1.000) → kies(munten), anders kies(symbolen van die rol).
 * 2. Rol 0, 2, 4: gong-drempel (160 op 1.000; bij gratis spins kopen altijd), dan int(3) voor de rij.
 * 3. Munten kopen: per ontbrekende munt één stap Fisher-Yates over de vrije vakjes, direct gevolgd door kies(munten).
 * 4. Gratis spins: kies(reus), dan rol 0 en rol 4 elk 3 × kies, dan de gong op rol 0 en 4 (drempel 200, int(3)).
 * 5. Muntenbonus: per spin de lege vakjes 0..14 op volgorde: drempel p(aantal vol), bij raak kies(munten).
 * Grens 2.000× over basis en bonus samen; hooguit 200 gratis spins.
 *
 * Vakcodes: 0-7 symbool, 8 parel, 9 gong, 100 + i munt met de waarde van munten[i].
 * Draait in Node (CommonJS) en in de browser (OW.casino.motor['draak@1']). Geen DOM, geen klok.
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

  var SPEL = 'draak', VERSIE = 1;
  var WILD = 8, GONG = 9, MUNT = 100;

  function som(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s; }

  function voorbereid(D) {
    var S = D.symbolen, ns = S.length;
    if (ns !== WILD) throw kern.fout('params', 'draak v1 verwacht 8 symbolen');
    var gewoon = S.map(function (s) { return s.w; });
    var wRol = [], tRol = [];
    for (var c = 0; c < 5; c++) {
      var w = c >= 1 && c <= 3 ? gewoon.concat([D.parel.w]) : gewoon.slice();
      wRol.push(w); tRol.push(som(w));
    }
    var cw = S.map(function (s) { return s.cw; }).concat([D.parel.cw, D.gong.cw]);
    var mw = D.munten.map(function (m) { return m[1]; });
    return { D: D, ns: ns, R: D.rijen, N: 5 * D.rijen, wRol: wRol, tRol: tRol, cw: cw, ct: som(cw), mw: mw, mt: som(mw),
      cap: D.maxWin * 100 };
  }

  function muntH(P, code) { return P.D.munten[code - MUNT][0]; }

  function lijn(P, g, tab) {
    var D = P.D, R = P.R, L = D.lijnen, S = D.symbolen, tot = 0;
    for (var l = 0; l < L.length; l++) {
      var Ln = L[l], sym = -1, n = 0;
      for (var c = 0; c < 5; c++) {
        var x = g[c * R + Ln[c]];
        if (x === GONG || x >= MUNT) break;
        if (x === WILD) { n++; continue; }
        if (sym < 0) { sym = x; n++; continue; }
        if (x === sym) { n++; continue; }
        break;
      }
      if (sym < 0 && n >= 3) sym = P.ns - 1;
      if (sym >= 0 && n >= 3) tot += S[sym][tab][n - 3];
    }
    return tot;
  }

  // basisrooster; dwing: null, 'fs' (gongs op rol 0, 2, 4) of 'munten' (minstens 6 munten)
  function vul(r, P, dwing) {
    var D = P.D, R = P.R, g = new Array(P.N);
    for (var c = 0; c < 5; c++) {
      for (var rij = 0; rij < R; rij++) {
        if (r.drempel(1000, D.munt.q)) g[c * R + rij] = MUNT + r.kies(P.mw, P.mt);
        else g[c * R + rij] = r.kies(P.wRol[c], P.tRol[c]);
      }
    }
    for (c = 0; c <= 4; c += 2) if (dwing === 'fs' || r.drempel(1000, D.gong.p)) g[c * R + r.int(R)] = GONG;
    if (dwing === 'munten') {
      var n = 0, vrij = [];
      for (var i = 0; i < P.N; i++) { if (g[i] >= MUNT) n++; else if (g[i] !== GONG) vrij.push(i); }
      var k = D.munt.trigger - n;
      for (i = 0; i < k; i++) {
        var j = i + r.int(vrij.length - i);
        var t = vrij[i]; vrij[i] = vrij[j]; vrij[j] = t;
        g[vrij[i]] = MUNT + r.kies(P.mw, P.mt);
      }
    }
    return g;
  }

  function spin(r, P, dwing) {
    var g = vul(r, P, dwing), sc = 0, mu = 0;
    for (var i = 0; i < P.N; i++) { if (g[i] === GONG) sc++; else if (g[i] >= MUNT) mu++; }
    return { g: g, win: dwing ? 0 : lijn(P, g, 'h'), fs: sc >= 3, munten: mu >= P.D.munt.trigger };
  }

  function gratis(r, P, cap, log) {
    var D = P.D, R = P.R, over = D.gratis.start, tot = 0, n = 0, afgekapt = false;
    while (over > 0 && n < D.maxSpins) {
      over--; n++;
      var k = r.kies(P.cw, P.ct), g = new Array(P.N);
      for (var c = 0; c <= 4; c += 4) for (var rij = 0; rij < R; rij++) g[c * R + rij] = r.kies(P.wRol[0], P.tRol[0]);
      var reus = k < P.ns ? k : k === P.ns ? WILD : GONG;
      for (c = 1; c <= 3; c++) for (rij = 0; rij < R; rij++) g[c * R + rij] = reus;
      var gong0 = false, gong4 = false;
      for (c = 0; c <= 4; c += 4) {
        if (r.drempel(1000, D.gratis.gongBuiten)) {
          g[c * R + r.int(R)] = GONG;
          if (c === 0) gong0 = true; else gong4 = true;
        }
      }
      var erbij = reus === GONG && gong0 && gong4;
      if (erbij) over += D.gratis.erbij;
      var h = lijn(P, g, 'hb');
      tot += h;
      if (log) log.push({ spin: n, reus: reus, r: g, h: h, erbij: erbij });
      if (tot >= cap) { tot = cap; afgekapt = true; break; }
    }
    return { tot: tot, n: n, afgekapt: afgekapt };
  }

  // muntenbonus: vak = lijst met h per vakje (0 = leeg)
  function munten(r, P, vak, cap, log) {
    var D = P.D, over = D.munt.spins, n = 0, vol = 0;
    for (var i = 0; i < P.N; i++) if (vak[i] > 0) vol++;
    while (over > 0 && vol < P.N && n < D.maxMuntSpins) {
      n++;
      var nieuw = [];
      for (i = 0; i < P.N; i++) {
        if (vak[i] > 0) continue;
        if (r.drempel(1000, D.munt.pk[vol])) {
          var code = MUNT + r.kies(P.mw, P.mt);
          vak[i] = muntH(P, code);
          vol++;
          nieuw.push([i, code]);
        }
      }
      over = nieuw.length ? D.munt.spins : over - 1;
      if (log) log.push({ spin: n, nieuw: nieuw, over: over });
    }
    var mega = vol === P.N, s = 0;
    for (i = 0; i < P.N; i++) s += vak[i];
    return { tot: Math.min(cap, mega ? D.mega * 100 : s), mega: mega, n: n };
  }

  function beginMunten(P, g) {
    var vak = new Array(P.N);
    for (var i = 0; i < P.N; i++) vak[i] = g[i] >= MUNT ? muntH(P, g[i]) : 0;
    return vak;
  }

  // hele ronde; koop: null, 'fs' of 'munten'
  function ronde(r, P, koop, log) {
    var s = spin(r, P, koop || null), tot = 0, fs = null, mu = null;
    if (koop === 'fs') {
      var b = gratis(r, P, P.cap, log ? (fs = { stappen: [] }).stappen : null);
      tot = b.tot;
      if (fs) { fs.spins = b.n; fs.h = b.tot; }
    } else if (koop === 'munten') {
      var m = munten(r, P, beginMunten(P, s.g), P.cap, log ? (mu = { stappen: [] }).stappen : null);
      tot = m.tot;
      if (mu) { mu.h = m.tot; mu.mega = m.mega; }
    } else {
      tot = Math.min(P.cap, s.win);
      if (s.fs && tot < P.cap) {
        var fl = log ? [] : null;
        var b2 = gratis(r, P, P.cap - tot, fl);
        tot += b2.tot;
        fs = { spins: b2.n, h: b2.tot, stappen: fl };
      }
      if (s.munten && tot < P.cap) {
        var ml = log ? [] : null;
        var m2 = munten(r, P, beginMunten(P, s.g), P.cap - tot, ml);
        tot += m2.tot;
        mu = { h: m2.tot, mega: m2.mega, stappen: ml };
      }
    }
    if (log) { log.basis = { r: s.g, h: koop ? 0 : s.win }; log.gratis = fs; log.munten = mu; }
    return { tot: tot, bon: !!(fs || mu), basis: koop ? 0 : s.win };
  }

  function start(r, params, inzet, keuze) {
    kern.eisInzet(inzet);
    keuze = keuze || {};
    var koop = keuze.koop == null || keuze.koop === false ? null : keuze.koop;
    if (koop !== null && koop !== 'fs' && koop !== 'munten') throw kern.fout('keuze', "koop is 'fs' of 'munten'");
    var P = voorbereid(params);
    var log = [];
    var u = ronde(r, P, koop, log);
    var t = kern.nieuw(SPEL, VERSIE, koop ? inzet * params.koop[koop] : inzet);
    t.basis = inzet;
    t.koop = koop;
    t.h = u.tot;
    t.stappen = { basis: log.basis, gratis: log.gratis, munten: log.munten };
    return kern.klaar(t, kern.uitH(inzet, u.tot));
  }

  var ZICHT_KLAAR = ['spel', 'motor', 'status', 'inzet', 'basis', 'koop', 'h', 'uit', 'stappen'];
  function zicht(t) { return kern.kies(t, ZICHT_KLAAR); }
  function actie() { throw kern.fout('actie', 'Gouden Draak heeft geen acties'); }
  function afronden(t) { return kern.kopie(t); }

  return {
    SPEL: SPEL, VERSIE: VERSIE, MOTOR: SPEL + '@' + VERSIE, EENKLAP: true,
    ZICHT_OPEN: ZICHT_KLAAR, ZICHT_KLAAR: ZICHT_KLAAR,
    start: start, actie: actie, zicht: zicht, afronden: afronden,
    _: { voorbereid: voorbereid, lijn: lijn, vul: vul, spin: spin, gratis: gratis, munten: munten, beginMunten: beginMunten,
      ronde: ronde, WILD: WILD, GONG: GONG, MUNT: MUNT }
  };
});
