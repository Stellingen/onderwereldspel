/*
 * gedeeld/casino/suikerbaron/v1.js (pakket M4-01)
 * Suikerbaron, motor versie 1 (ontwerp 07 §2.1). 6 kolommen × 5 rijen, 8 of meer dezelfde snoepjes waar dan ook betalen,
 * tumbles, 4+ lolly's = 10 gratis spins met kauwgomballen. Uitbetaling in honderdsten van de inzet (h).
 *
 * Volgorde van trekken (advies 07-casino/09 §3.2), vakje i = kolom × 5 + rij (kolom voor kolom, van boven naar onder):
 * 1. 30 × kies(basisgewichten: 9 snoepjes + lolly).
 * 2. Bij kopen met h lolly's: schud(vakjes zonder lolly in vakvolgorde, 4 − h); die worden lolly.
 * 3. Per tumble per kolom de nieuwe vakjes van boven naar onder, elk één kies.
 * 4. Bij ≥ 4 lolly's (geteld na de laatste tumble) de gratis spins na elkaar, elk als 1 + 3 met de bonusgewichten; is het
 *    vakje een kauwgombal, dan direct kies(balgewichten).
 * Ante (eenvoudronde C1, 19 december): keuze `ante` kost 1,25 × de inzet; in het basisspel (eerste val en tumbles) weegt de
 * lolly dan `ante.lolly` in plaats van `lolly.w`, de rest is gelijk. Zonder ante trekt de motor precies wat hij altijd trok,
 * dus oude rondes blijven na te rekenen. Ante en kopen gaan niet samen.
 * Grens: zodra het rondetotaal 5.000 × de inzet haalt, stopt de ronde en betaalt precies 5.000×. Hooguit 300 gratis spins.
 *
 * Vakcodes in `stappen`: 0-8 snoepje (volgorde van de tabel), 9 lolly, 10 + i kauwgombal met waarde bal.waarden[i].
 * Draait in Node (CommonJS) en in de browser (OW.casino.motor['suikerbaron@1']). Geen DOM, geen klok.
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

  var SPEL = 'suikerbaron', VERSIE = 1;
  var LOL = 9, BAL = 10;

  function som(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s; }

  // vaste getallen uit de tabel, één keer per ronde
  function voorbereid(Z, ante) {
    var ns = Z.symbolen.length;
    if (ns !== LOL) throw kern.fout('params', 'suikerbaron v1 verwacht 9 snoepjes');
    var wS = Z.symbolen.map(function (s) { return s.w; });
    var wB = wS.concat([ante ? Z.ante.lolly : Z.lolly.w]);
    var wF = wS.concat([Z.lolly.wBonus, Z.bal.w]);
    var bw = Z.bal.waarden.map(function (v) { return v[1]; });
    return {
      Z: Z, ns: ns, N: Z.kolommen * Z.rijen, R: Z.rijen, C: Z.kolommen,
      wS: wS, tS: som(wS), wB: wB, tB: som(wB), wF: wF, tF: som(wF), bw: bw, bt: som(bw),
      cap: Z.maxWin * 100
    };
  }

  function cel(r, P, fs) {
    if (!fs) return r.kies(P.wB, P.tB);
    var i = r.kies(P.wF, P.tF);
    return i === BAL ? BAL + r.kies(P.bw, P.bt) : i;
  }

  function band(n) { return n >= 15 ? 3 : n >= 12 ? 2 : n >= 10 ? 1 : 0; }

  function lollyH(Z, sc) {
    var h = 0;
    for (var i = 0; i < Z.lolly.betaalt.length; i++) if (sc >= Z.lolly.betaalt[i][0]) h = Z.lolly.betaalt[i][1];
    return h;
  }

  function basisRooster(r, P) {
    var g = new Array(P.N);
    for (var i = 0; i < P.N; i++) g[i] = cel(r, P, false);
    return g;
  }

  // bij kopen: vul aan tot 4 lolly's op vakjes zonder lolly (schud in vakvolgorde)
  function koopLollys(r, P, g) {
    var heb = 0, vrij = [];
    for (var i = 0; i < P.N; i++) { if (g[i] === LOL) heb++; else vrij.push(i); }
    var k = P.Z.gratis.trigger - heb;
    if (k <= 0) return g;
    r.schudLijst(vrij, k);
    for (i = 0; i < k; i++) g[vrij[i]] = LOL;
    return g;
  }

  // tumbles op een gevuld rooster g. log (optioneel): lijst waar elke stap in komt
  function tumbles(r, P, g, fs, log) {
    var Z = P.Z, ns = P.ns, R = P.R, tab = fs ? 'hb' : 'h';
    var win = 0, n = 0;
    var tel = new Array(ns), weg = new Array(ns);
    for (var guard = 0; guard < Z.maxTumbles; guard++) {
      for (var s = 0; s < ns; s++) { tel[s] = 0; weg[s] = false; }
      for (var i = 0; i < P.N; i++) if (g[i] < ns) tel[g[i]]++;
      var raak = false, stapH = 0;
      for (s = 0; s < ns; s++) if (tel[s] >= Z.min) { raak = true; weg[s] = true; stapH += Z.symbolen[s][tab][band(tel[s])]; }
      if (log) log.push({ r: g.slice(), h: stapH });
      if (!raak) break;
      win += stapH;
      n++;
      var ng = new Array(P.N);
      for (var c = 0; c < P.C; c++) {
        var blijf = [];
        for (var rij = 0; rij < R; rij++) { var x = g[c * R + rij]; if (!(x < ns && weg[x])) blijf.push(x); }
        var erbij = R - blijf.length;
        for (rij = 0; rij < erbij; rij++) ng[c * R + rij] = cel(r, P, fs);
        for (var j = 0; j < blijf.length; j++) ng[c * R + erbij + j] = blijf[j];
      }
      g = ng;
    }
    var sc = 0, mult = 0, nb = 0;
    for (i = 0; i < P.N; i++) {
      if (g[i] === LOL) sc++;
      else if (g[i] >= BAL) { mult += Z.bal.waarden[g[i] - BAL][0]; nb++; }
    }
    return { tumble: win, sc: sc, mult: mult, nb: nb, tumbles: n };
  }

  // één gratis spin: winst × som van de ballen (als er winst en ballen zijn)
  function gratisSpin(r, P, log) {
    var g = new Array(P.N);
    for (var i = 0; i < P.N; i++) g[i] = cel(r, P, true);
    var s = tumbles(r, P, g, true, log);
    s.h = s.tumble > 0 && s.mult > 0 ? s.tumble * s.mult : s.tumble;
    return s;
  }

  // de gratis spins; cap = wat er nog bij mag tot de grens (in h)
  function gratis(r, P, cap, log) {
    var Z = P.Z, over = Z.gratis.start, tot = 0, n = 0, afgekapt = false;
    while (over > 0 && n < Z.maxSpins) {
      over--; n++;
      var sl = log ? [] : null;
      var s = gratisSpin(r, P, sl);
      if (s.sc >= Z.gratis.erbijBij) over += Z.gratis.erbij;
      tot += s.h;
      if (log) log.push({ spin: n, stappen: sl, h: s.h, ballen: s.mult, erbij: s.sc >= Z.gratis.erbijBij });
      if (tot >= cap) { tot = cap; afgekapt = true; break; }
    }
    return { tot: tot, n: n, afgekapt: afgekapt };
  }

  // hele ronde in h; koop: bonus gekocht
  function ronde(r, P, koop, log) {
    var Z = P.Z;
    var g = basisRooster(r, P);
    if (koop) koopLollys(r, P, g);
    var basisLog = log ? [] : null;
    var s = tumbles(r, P, g, false, basisLog);
    var basis = s.tumble + lollyH(Z, s.sc);
    var tot = Math.min(P.cap, basis), bon = null;
    if (s.sc >= Z.gratis.trigger && tot < P.cap) {
      var bl = log ? [] : null;
      var b = gratis(r, P, P.cap - tot, bl);
      tot += b.tot;
      bon = { spins: b.n, h: b.tot, stappen: bl };
    }
    if (log) { log.basis = basisLog; log.lollys = s.sc; log.lollyH = lollyH(Z, s.sc); log.bonus = bon; }
    return { tot: tot, bon: !!bon, basis: basis };
  }

  function start(r, params, inzet, keuze) {
    kern.eisInzet(inzet);
    keuze = keuze || {};
    var koop = !!keuze.koop, ante = !!keuze.ante;
    if (koop && ante) throw kern.fout('keuze', 'Ante en bonus kopen gaan niet samen');
    var P = voorbereid(params, ante);
    var log = [];
    var uitkomst = ronde(r, P, koop, log);
    var t = kern.nieuw(SPEL, VERSIE, koop ? inzet * params.koopPrijs : ante ? inzet * params.ante.prijs / 100 : inzet);
    t.basis = inzet;
    t.koop = koop;
    if (ante) t.ante = true;
    t.h = uitkomst.tot;
    t.stappen = { basis: log.basis, lollys: log.lollys, lollyH: log.lollyH, bonus: log.bonus };
    return kern.klaar(t, kern.uitH(inzet, uitkomst.tot));
  }

  var ZICHT_KLAAR = ['spel', 'motor', 'status', 'inzet', 'basis', 'koop', 'ante', 'h', 'uit', 'stappen'];
  function zicht(t) { return kern.kies(t, ZICHT_KLAAR); }
  function actie() { throw kern.fout('actie', 'Suikerbaron heeft geen acties'); }
  function afronden(t) { return kern.kopie(t); }

  return {
    SPEL: SPEL, VERSIE: VERSIE, MOTOR: SPEL + '@' + VERSIE, EENKLAP: true,
    ZICHT_OPEN: ZICHT_KLAAR, ZICHT_KLAAR: ZICHT_KLAAR,
    start: start, actie: actie, zicht: zicht, afronden: afronden,
    // voor de rekenscripts (zelfde code als het spel)
    _: { voorbereid: voorbereid, cel: cel, basisRooster: basisRooster, koopLollys: koopLollys, tumbles: tumbles,
      gratisSpin: gratisSpin, gratis: gratis, ronde: ronde, lollyH: lollyH, LOL: LOL, BAL: BAL }
  };
});
