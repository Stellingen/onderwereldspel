/*
 * gedeeld/casino/visdief/v1.js (pakket M4-01)
 * Visdief, motor versie 1 (ontwerp 07 §2.2). 5 rollen × 4 rijen, 20 vaste lijnen van links naar rechts. Boei = scatter,
 * hooguit één per rol; 3 / 4 / 5 boeien = 10 / 12 / 15 gratis spins. In de gratis spins heeft elke vis een waarde en pakt
 * elke Visdief (wild) alle vissen; 4, 8 of 12 gevangen Visdieven geven een nieuwe ronde van 10 spins met ×2, ×3 en ×10.
 *
 * Volgorde van trekken (advies 07-casino/09 §3.2), vakje i = rol × 4 + rij:
 * 1. 20 × kies(gewichten). In de bonus wordt een vis direct gevolgd door kies(viswaarden van de ronde).
 * 2. Alleen in het basisspel: per rol 0..4 de boeidrempel (77 op 1.000); bij kopen eerst schud(5, 3) voor drie rollen,
 *    dan voor de overige rollen in volgorde dezelfde drempel.
 * 3. Per rol met een boei, oplopend: int(4) voor de rij.
 * 4. De bonusspins zoals stap 1.
 * Grens 10.000× over basis en bonus samen; hooguit 300 gratis spins.
 *
 * Vakcodes: 0-8 symbool (volgorde van de tabel, 8 = vis), 9 Visdief (wild), 10 boei.
 * Draait in Node (CommonJS) en in de browser (OW.casino.motor['visdief@1']). Geen DOM, geen klok.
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

  var SPEL = 'visdief', VERSIE = 1;
  var WILD = 9, BOEI = 10;

  function som(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s; }

  function voorbereid(V) {
    var S = V.symbolen, ns = S.length, VIS = -1;
    for (var i = 0; i < ns; i++) if (S[i].id === 'vis') VIS = i;
    if (ns !== WILD || VIS < 0) throw kern.fout('params', 'visdief v1 verwacht 9 symbolen met een vis');
    var wB = S.map(function (s) { return s.w; });
    var wF = [], tF = [];
    for (var wl = 0; wl < V.bonus.wild.length; wl++) {
      var w = S.map(function (s, j) { return j === VIS ? V.bonus.visW : s.w; }).concat([V.bonus.wild[wl]]);
      wF.push(w); tF.push(som(w));
    }
    var visW = [], visT = [];
    for (var rd = 0; rd < V.bonus.rondeX.length; rd++) {
      var vw = V.bonus.vissen.map(function (v) { return v[2] ? v[2][rd] : v[1]; });
      visW.push(vw); visT.push(som(vw));
    }
    return { V: V, ns: ns, VIS: VIS, R: V.rijen, N: V.rollen * V.rijen, wB: wB, tB: som(wB), wF: wF, tF: tF, visW: visW, visT: visT,
      cap: V.maxWin * 100 };
  }

  // lijnwinst in h; tab 'h' of 'hb'
  function lijn(P, g, tab) {
    var V = P.V, R = P.R, L = V.lijnen, S = V.symbolen, tot = 0;
    for (var l = 0; l < L.length; l++) {
      var Ln = L[l], sym = -1, n = 0;
      for (var c = 0; c < 5; c++) {
        var x = g[c * R + Ln[c]];
        if (x === BOEI) break;
        if (x === WILD) { n++; continue; }
        if (sym < 0) { sym = x; n++; continue; }
        if (x === sym) { n++; continue; }
        break;
      }
      if (sym < 0 && n >= 3) sym = V.wildBetaaltAls;
      if (sym >= 0 && n >= 3) tot += S[sym][tab][n - 3];
    }
    return tot;
  }

  // basisspin: rooster en boeien; geeft {g, win, sc}
  // ante (eenvoudronde C1): kans op een boei per rol ante.p op 10.000 in plaats van boei op 1.000; kost 1,25 × de inzet
  function spin(r, P, koop, ante) {
    var V = P.V, R = P.R, g = new Array(P.N);
    for (var i = 0; i < P.N; i++) g[i] = r.kies(P.wB, P.tB);
    var boei = [false, false, false, false, false];
    if (koop) {
      var drie = r.schud(5, 3);
      boei[drie[0]] = boei[drie[1]] = boei[drie[2]] = true;
      for (var c = 0; c < 5; c++) if (!boei[c] && r.drempel(1000, V.koop.p)) boei[c] = true;
    } else {
      for (c = 0; c < 5; c++) if (ante ? r.drempel(10000, V.ante.p) : r.drempel(1000, V.boei)) boei[c] = true;
    }
    var sc = 0;
    for (c = 0; c < 5; c++) if (boei[c]) { g[c * R + r.int(R)] = BOEI; sc++; }
    return { g: g, win: koop ? 0 : lijn(P, g, 'h'), sc: sc };
  }

  function startSpins(V, sc) {
    var n = 0;
    for (var i = 0; i < V.bonus.start.length; i++) if (sc >= V.bonus.start[i][0]) n = V.bonus.start[i][1];
    return n;
  }

  // de gratis spins met rondes; cap in h
  function gratis(r, P, start, cap, log) {
    var V = P.V, B = V.bonus, over = start, tot = 0, gevangen = 0, ronde = 0, n = 0, afgekapt = false;
    while (n < V.maxSpins) {
      if (over <= 0) {
        if (ronde < B.rondeX.length - 1 && gevangen >= (ronde + 1) * B.perRonde) { ronde++; over = B.nieuweRonde; }
        else break;
      }
      over--; n++;
      var wl = Math.min(B.wild.length - 1, Math.floor(gevangen / B.perRonde)), x = B.rondeX[ronde];
      var g = new Array(P.N), waarde = log ? new Array(P.N).fill(0) : null, nw = 0, vs = 0;
      for (var i = 0; i < P.N; i++) {
        var k = r.kies(P.wF[wl], P.tF[wl]);
        g[i] = k;
        if (k === WILD) nw++;
        else if (k === P.VIS) {
          var v = B.vissen[r.kies(P.visW[ronde], P.visT[ronde])][0];
          vs += v;
          if (waarde) waarde[i] = v;
        }
      }
      var lw = lijn(P, g, 'hb'), h = (lw + nw * vs) * x;
      tot += h;
      gevangen += nw;
      if (log) log.push({ spin: n, ronde: ronde + 1, x: x, r: g, vis: waarde, lijn: lw, vangst: nw * vs, h: h, gevangen: gevangen });
      if (tot >= cap) { tot = cap; afgekapt = true; break; }
    }
    return { tot: tot, ronde: ronde, n: n, afgekapt: afgekapt };
  }

  function ronde(r, P, koop, log, ante) {
    var V = P.V;
    var s = spin(r, P, koop, ante);
    var tot = Math.min(P.cap, s.win), bon = null;
    if (s.sc >= 3 && tot < P.cap) {
      var bl = log ? [] : null;
      var b = gratis(r, P, startSpins(V, s.sc), P.cap - tot, bl);
      tot += b.tot;
      bon = { spins: b.n, rondes: b.ronde + 1, h: b.tot, stappen: bl };
    }
    if (log) { log.basis = { r: s.g, h: s.win, boeien: s.sc }; log.bonus = bon; }
    return { tot: tot, bon: !!bon, basis: s.win };
  }

  function start(r, params, inzet, keuze) {
    kern.eisInzet(inzet);
    keuze = keuze || {};
    var koop = !!keuze.koop, ante = !!keuze.ante;
    if (koop && ante) throw kern.fout('keuze', 'Ante en bonus kopen gaan niet samen');
    var P = voorbereid(params);
    var log = [];
    var u = ronde(r, P, koop, log, ante);
    var t = kern.nieuw(SPEL, VERSIE, koop ? inzet * params.koop.prijs : ante ? inzet * params.ante.prijs / 100 : inzet);
    t.basis = inzet;
    t.koop = koop;
    if (ante) t.ante = true;
    t.h = u.tot;
    t.stappen = { basis: log.basis, bonus: log.bonus };
    return kern.klaar(t, kern.uitH(inzet, u.tot));
  }

  var ZICHT_KLAAR = ['spel', 'motor', 'status', 'inzet', 'basis', 'koop', 'ante', 'h', 'uit', 'stappen'];
  function zicht(t) { return kern.kies(t, ZICHT_KLAAR); }
  function actie() { throw kern.fout('actie', 'Visdief heeft geen acties'); }
  function afronden(t) { return kern.kopie(t); }

  return {
    SPEL: SPEL, VERSIE: VERSIE, MOTOR: SPEL + '@' + VERSIE, EENKLAP: true,
    ZICHT_OPEN: ZICHT_KLAAR, ZICHT_KLAAR: ZICHT_KLAAR,
    start: start, actie: actie, zicht: zicht, afronden: afronden,
    _: { voorbereid: voorbereid, lijn: lijn, spin: spin, gratis: gratis, ronde: ronde, startSpins: startSpins, WILD: WILD, BOEI: BOEI }
  };
});
