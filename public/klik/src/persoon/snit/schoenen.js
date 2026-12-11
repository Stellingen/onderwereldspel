/* Persoon: snitfamilie schoenen (M3-K deel B; ontwerp 06 v2 §2.1, §3.4; docs/revamp/bouw/STIJL.md §1).
 *
 * Eén parametrische schoen voor alle snitten: sneaker, grove sneaker, kist, nette schoen, pump, slipper, regenlaars,
 * enkellaars met hak en hoge laars. Per stuk een vorm (hoogte van de schacht, zool, neus, hak, sluiting, materiaal), in
 * voor-, zij- en achteraanzicht. De schoen hangt aan de voet- en beenankers (hoed.js `hulpB.verrijk`), nooit aan vaste
 * coördinaten. Laag `schoenen` ligt onder de broek; een schacht die over de broek gaat (regenlaars, hoge laars) in
 * `schoen-over`. Zij: de verre voet in `schoenen-ver`.
 */
(function (wortel) {
  'use strict';
  const NODE = typeof module === 'object' && module && module.exports;
  const HB = NODE ? require('./hoed.js').hulpB : (wortel.OW.Persoon.snitB || {}).hulp;
  if (!HB) throw new Error('snit/schoenen: laad eerst snit/hoed.js');
  const Snit = NODE ? require('./register.js') : wortel.OW.Persoon.Snit;
  const { vorm, vlak, lijn, stiksel, tonen, tonenMetaal, tonenLeer, tonenStof, kleurHex, glans, metaalIn, verrijk, mix, glad, ellips, pad, lerp, lerpP, F, S } = HB;

  /* ---------------------------------------------------------------- vormen per stuk ----
     hoog: schachthoogte in eenheden boven de enkel (0 laag, 10 enkel, 34 halverwege de kuit, 52 tot de knie)
     zool: dikte; zk: zoolkleur ('wit', 'gum', 'zwart', 'eigen'); neus: rond, breed, spits; hak: hakhoogte; sl: sluiting
     (veters, haken, elastiek, gesp, bit, geen, rond); over: schacht over de broek; mat: leer, lak, suede, rubber, canvas, mesh */
  const VORM = {
    sneaker: { hoog: 2, zool: 3.4, zk: 'wit', neus: 'rond', sl: 'veters', mat: 'mesh', streep: true },
    gympen: { hoog: 0, zool: 2.2, zk: 'eigen', neus: 'rond', sl: 'veters', mat: 'canvas' },
    canvas: { hoog: 1, zool: 2.6, zk: 'wit', neus: 'rond', sl: 'veters', mat: 'canvas', kap: true },
    zwaluw: { hoog: 2, zool: 3.4, zk: 'wit', neus: 'rond', sl: 'veters', mat: 'leer', streep: true },
    kwiek: { hoog: 1.5, zool: 4.2, zk: 'wit', neus: 'rond', sl: 'veters', mat: 'mesh', streep: true, loop: true },
    zstealth: { hoog: 2, zool: 3.4, zk: 'zwart', neus: 'rond', sl: 'veters', mat: 'leer', streep: true },
    asfalt: { hoog: 9, zool: 3.6, zk: 'wit', neus: 'rond', sl: 'veters', mat: 'leer', streep: true, enkelband: true },
    'sneaker-grof': { hoog: 3, zool: 6, zk: 'wit', neus: 'breed', sl: 'veters', mat: 'leer', streep: true, grof: true },
    kadehoog: { hoog: 12, zool: 6, zk: 'wit', neus: 'breed', sl: 'veters', mat: 'leer', streep: true, grof: true, enkelband: true },
    kist: { hoog: 14, zool: 3.8, zk: 'zwart', neus: 'breed', sl: 'haken', mat: 'leer', profiel: true },
    werkschoen: { hoog: 8, zool: 4.6, zk: 'zwart', neus: 'breed', sl: 'veters', mat: 'leer', profiel: true, stalen: true },
    kisten: { hoog: 18, zool: 4, zk: 'zwart', neus: 'breed', sl: 'haken', mat: 'leer', profiel: true },
    tackist: { hoog: 20, zool: 4.2, zk: 'zwart', neus: 'breed', sl: 'haken', mat: 'leer', profiel: true, mesh: true },
    chelsea: { hoog: 12, zool: 2.6, zk: 'eigen', neus: 'rond', sl: 'elastiek', mat: 'leer', hak: 1.6 },
    slang: { hoog: 22, zool: 2.6, zk: 'eigen', neus: 'spits', sl: 'geen', mat: 'leer', hak: 3, slang: true },
    motorlaars: { hoog: 30, zool: 4, zk: 'zwart', neus: 'breed', sl: 'gesp', mat: 'leer', profiel: true },
    gwkisten: { hoog: 16, zool: 4.6, zk: 'gum', neus: 'breed', sl: 'haken', mat: 'leer', profiel: true },
    net: { hoog: 0, zool: 1.8, zk: 'eigen', neus: 'rond', sl: 'geen', mat: 'suede', hak: 1 },
    instappers: { hoog: 0, zool: 1.8, zk: 'eigen', neus: 'rond', sl: 'geen', mat: 'suede', hak: 1, mocassin: true },
    lupoloafer: { hoog: 0, zool: 1.8, zk: 'eigen', neus: 'rond', sl: 'bit', mat: 'leer', hak: 1.2, mocassin: true },
    bootschoen: { hoog: 0, zool: 2.4, zk: 'wit', neus: 'rond', sl: 'rond', mat: 'leer', mocassin: true },
    hak: { hoog: -2, zool: 1, zk: 'eigen', neus: 'spits', sl: 'pump', mat: 'lak', hak: 13, goudHak: true },
    slipper: { hoog: -3, zool: 3, zk: 'eigen', neus: 'rond', sl: 'slipper', mat: 'rubber', sok: true },
    regenlaars: { hoog: 40, zool: 3.2, zk: 'eigen', neus: 'rond', sl: 'geen', mat: 'rubber', over: true },
    'laars-hak': { hoog: 12, zool: 1.8, zk: 'eigen', neus: 'rond', sl: 'rits', mat: 'leer', hak: 7, blokhak: true },
    'laars-hoog': { hoog: 54, zool: 1.8, zk: 'eigen', neus: 'rond', sl: 'rits', mat: 'leer', hak: 6, over: true },
    ruiter: { hoog: 56, zool: 2, zk: 'eigen', neus: 'rond', sl: 'geen', mat: 'leer', hak: 3, over: true, ruiter: true },
  };
  const SNITTEN = ['sneaker', 'sneaker-grof', 'kist', 'net', 'hak', 'slipper', 'regenlaars', 'laars-hak', 'laars-hoog'];
  function vormVan(stuk) {
    const v = Object.assign({}, VORM[stuk.snit] || VORM.sneaker, VORM[stuk.id] || {});
    if (stuk.mat === 'lak') v.mat = 'lak';
    if (stuk.mat === 'suède') v.mat = 'suede';
    if (stuk.mat === 'metaal') v.mat = 'metaal';
    if (stuk.mat === 'leer' && v.mat !== 'lak') v.mat = 'leer';
    if (stuk.pat === 'bloem') v.bloem = true;
    return v;
  }
  const ZOOL = { wit: '#e9e6de', gum: '#b07a3e', zwart: '#24242a' };

  function teken(V, R, stuk, c) {
    const A = verrijk(V, R, c);
    const v = vormVan(stuk);
    const hex = kleurHex(stuk.c, '#3a3d42');
    const T = v.mat === 'lak' || v.mat === 'rubber' || v.mat === 'leer' ? tonenLeer(hex) : v.mat === 'metaal' ? tonenMetaal(hex) : tonenStof(hex);
    if (v.mat === 'lak' || v.mat === 'rubber') T.glim = '#ffffff';
    const T2 = stuk.c2 ? tonenStof(kleurHex(stuk.c2)) : null;
    const zh = v.zk === 'eigen' ? (v.hak && v.goudHak ? '#2a211c' : mix(T.d, '#1a1410', 0.45)) : ZOOL[v.zk];
    const Z = tonenLeer(v.zk === 'zwart' && naarDonker(hex) ? '#34343a' : zh);
    for (const sg of [-1, 1]) {
      const vt = A.voet[sg];
      if (A.kant === 'zij') zij(V, A, vt, v, T, T2, Z, stuk, c);
      else voor(V, A, vt, v, T, T2, Z, stuk, c, A.kant === 'achter');
    }
    return { verbergt: [] };
  }
  const naarDonker = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16 & 255) + (n >> 8 & 255) + (n & 255)) < 120; };

  /* ---------------------------------------------------------------- schacht ---- */
  // De schacht volgt het been van de enkel naar de knie; breedte iets ruimer dan de broekspijp als hij erover gaat.
  function schacht(A, sg, hoogte, extra, kant) {
    const b = A.been[sg], vt = A.voet[sg], lw = (A.zone && A.zone.ledematen) || A.lw || 1;
    const e = vt.enkel, kn = b.knie;
    const lengte = Math.hypot(kn[0] - e[0], kn[1] - e[1]) || 1, t = Math.min(1.05, hoogte / lengte);
    const top = lerpP(e, kn, t);
    let ux = (kn[0] - e[0]) / lengte, uy = (kn[1] - e[1]) / lengte; const nx = -uy, ny = ux;
    const wE = 7.6 * lw + extra, wT = (t > 0.6 ? 9.8 : 8 + t * 3) * lw + extra * 1.1;
    const kuit = lerpP(e, kn, t * 0.6);
    const wK = (t > 0.5 ? 10.4 : 8.6) * lw + extra;
    const bot = [e[0], e[1] + 2.2];
    // ramp naar de voet, kuit bol aan de buitenkant
    const P = [[bot[0] - nx * wE * 1.05, bot[1] - ny * wE * 0.2], [kuit[0] - nx * wK, kuit[1] - ny * wK], [top[0] - nx * wT, top[1] - ny * wT, 1],
      [top[0] + nx * wT, top[1] + ny * wT, 1], [kuit[0] + nx * wK * 0.95, kuit[1] + ny * wK], [bot[0] + nx * wE * 1.05, bot[1] + ny * wE * 0.2]];
    return { P, top, wT, ux, uy, nx, ny, e, bot };
  }

  /* ---------------------------------------------------------------- voor en achter ---- */
  function voor(V, A, vt, v, T, T2, Z, stuk, c, achter) {
    const sg = vt.sg, sp = vt.sp, P = vt.P, lod = A.lod, mid = lod >= 1, hoog = lod >= 2;
    const laag = 'schoenen';
    const hk = v.hak || 0, hakU = hk * 0.35;       // de hak tilt de hiel; van voren wordt de schoen korter en de wreef steiler
    const spits = v.neus === 'spits' ? 1 : 0, breed = v.neus === 'breed' ? 1 : 0, grof = v.grof ? 1 : 0;
    const zd = v.zool;
    const neusV = 17.4 - hakU * 0.4;
    // bovenwerk: kraag bij de enkel, wreef, neus naar je toe
    let boven;
    if (!achter) {
      boven = [P(-5.6 - breed * 0.6, -3.6), P(5.4 + breed * 0.6, -4.2), P(7.2 + breed + grof, 2), P(6.8 + 6 * sp + breed * 1.4 + grof * 1.6, 10 - hakU),
        P(3.4 + 9 * sp + breed * 0.8 - spits * 1.5, neusV - 1.6 + spits * 1.4), P(-1.6 + 8 * sp, neusV + spits * 1.8), P(-6.8 + 3 * sp - breed * 0.8 + spits * 1.2, neusV - 2.8 + spits * 0.4),
        P(-7.8 - breed - grof, 8 - hakU * 0.4), P(-6.8 - breed * 0.6, 1.4)];
    } else {
      boven = [P(-5.6, -3.6), P(5.6, -3.6), P(7.4 + grof, 4), P(7.6 + grof, 12 - hakU), P(4.2, 15.8 - hakU), P(-4.2, 15.8 - hakU), P(-7.6 - grof, 12 - hakU), P(-7.4 - grof, 4)];
    }
    const inn = [];
    if (!achter) {
      // licht op de neus, schaduw aan de binnenkant van de voet
      inn.push(F(ellips(...P(-1.4 + 6 * sp, neusV - 5.4), 3.6 * vt.s, 2.4 * vt.s), T.h, 0.5));
      inn.push(F(glad([P(-7.8, 7), P(-4, 9), P(-2 + 6 * sp, neusV), P(-6.6 + 3 * sp, neusV - 2.8)], true), T.s, 0.45));
    } else {
      inn.push(F(ellips(...P(-2.4, 6), 3 * vt.s, 5 * vt.s), T.h, 0.4), F(ellips(...P(3.6, 9), 3 * vt.s, 6 * vt.s), T.s, 0.45));
    }
    if (v.mat === 'leer' || v.mat === 'lak' || v.mat === 'rubber') {
      inn.push(glans(achter ? [P(-3.6, 2), P(-3.8, 9)] : [P(-2 + 6 * sp, neusV - 6.4), P(1.4 + 7 * sp, neusV - 5.6)], T, v.mat === 'lak' ? 1.3 : 1, v.mat === 'leer' ? 0.6 : 0.9));
      if (mid && v.mat === 'lak') inn.push(F(ellips(...P(-2.6 + 7 * sp, neusV - 3.2), 0.9 * vt.s, 0.5 * vt.s), '#ffffff', 0.85));
    }
    if (v.mat === 'suede' && hoog) { let d = ''; for (let i = 0; i < 9; i++) d += glad([P(-5 + i * 1.4, 2 + (i % 3)), P(-4.6 + i * 1.4, 4 + (i % 3))]); inn.push(S(d, T.h, 0.35, 0.3)); }
    if (v.bloem && mid) for (let i = 0; i < 5; i++) inn.push(F(ellips(...P(-4 + i * 2.4, 2 + (i % 2) * 5), 1.1 * vt.s, 1.1 * vt.s), '#d9779a', 0.9));
    // sluitingen
    if (!achter) {
      if (v.sl === 'veters' || v.sl === 'haken') {
        const n = mid ? (v.sl === 'haken' ? 4 : 3) : 2;
        const tong = [P(-3, -4.6), P(3, -5), P(3.4 + sp * 3, 6), P(-2.6 + sp * 3, 6.4)];
        inn.push(F(glad(tong, true), T.s, 0.55));
        for (let i = 0; i < n; i++) {
          const vv = -2.4 + i * (8 / n), du = sp * (vv + 3) * 0.45;
          const vc = T2 && v.streep ? T2.b : v.mat === 'canvas' || naarDonker(T.b) ? mix(T.b, '#ecebe6', naarDonker(T.b) ? 0.25 : 0.9) : mix(T.d, '#ffffff', 0.1);
          inn.push(S(glad([P(-2.8 + du, vv + 0.6), P(2.8 + du, vv - 0.2)]), vc, mid ? 0.95 : 1.2, 0.95));
          if (hoog && v.sl === 'haken') { const mt = tonenMetaal('#8a9096'); inn.push(F(ellips(...P(-3.4 + du, vv + 0.4), 0.5, 0.5), mt.h, 1), F(ellips(...P(3.4 + du, vv - 0.4), 0.5, 0.5), mt.b, 1)); }
          else if (hoog) inn.push(F(ellips(...P(-3.2 + du, vv + 0.5), 0.35, 0.35), T.d, 0.9), F(ellips(...P(3.2 + du, vv - 0.3), 0.35, 0.35), T.d, 0.9));
        }
      } else if (v.sl === 'bit' && mid) {
        const mt = tonenMetaal('#c9a54a'), y = 4.4 - hakU * 0.3;
        inn.push(S(glad([P(-3.6 + sp * 2, y + 0.4), P(0 + sp * 2.4, y - 0.4), P(3.6 + sp * 2.6, y + 0.4)]), mt.b, 1.1, 1), S(glad([P(-3 + sp * 2, y), P(0 + sp * 2.4, y - 0.8)]), mt.glim, 0.4, 0.9));
      } else if (v.sl === 'rond' && mid) {
        inn.push(S(glad([P(-6.6, 0), P(-2, -1.6), P(3, -1.8), P(6.6, -0.2)]), mix(T.b, '#e6dcc4', 0.6), 0.8, 0.9));
        inn.push(S(glad([P(-1.4 + sp * 2, 1), P(0 + sp * 2, 4), P(1.6 + sp * 2, 1)]), mix(T.b, '#e6dcc4', 0.6), 0.7, 0.9));
      } else if (v.sl === 'elastiek') {
        inn.push(F(glad([P(5.2, -3.8), P(7, -3.6), P(7.2, 3), P(5.6, 3.6)], true), mix(T.d, '#000000', 0.3), 0.85));
        if (mid) inn.push(F(glad([P(-1.2, -5.2), P(1.2, -5.4), P(1.2, -2.6), P(-1.2, -2.4)], true), T.d, 0.8));
      }
      if (v.mocassin && mid) inn.push(S(glad([P(-5.2 + sp * 2, 6.6), P(-1 + sp * 4, 4.2), P(4 + sp * 6, 6.2)]), T.d, 0.7, 0.75), hoog ? stiksel(glad([P(-5 + sp * 2, 7.4), P(-1 + sp * 4, 5), P(3.8 + sp * 6, 7)]), T.h, 0.3, 0.6) : null);
      if (v.kap && mid) inn.push(F(glad([P(-4.4 + 7 * sp, neusV - 3.2), P(0 + 8 * sp, neusV - 4.6), P(3.6 + 8 * sp, neusV - 3), P(2.6 + 9 * sp, neusV - 0.6), P(-1.6 + 8 * sp, neusV + 0.2), P(-5 + 3 * sp, neusV - 1.6)], true), ZOOL.wit, 0.95));
      if (v.stalen && mid) inn.push(S(glad([P(-5.4 + 4 * sp, neusV - 4), P(0 + 8 * sp, neusV - 6), P(5 + 8 * sp, neusV - 4.6)]), T.d, 0.9, 0.8));
      if (v.streep && mid) {
        const sc = T2 ? T2.b : naarDonker(T.b) ? mix(T.b, '#9aa0a8', 0.55) : mix(T.b, '#1c1c1f', 0.65);
        inn.push(S(glad([P(sg > 0 ? 5.8 : -7, 3), P(sg > 0 ? 6.8 + 3 * sp : -5.8 + 2 * sp, 8), P(sg > 0 ? 5 + 6 * sp : -3.4 + 3 * sp, 12)]), sc, 1.4, 0.95));
      }
      if (v.sl === 'pump') {   // lage pump: de wreef is huid
        const sk = c && c.huid;
        if (sk) inn.push(F(glad([P(-4.8, -3.8), P(4.8, -4.2), P(5.6, 4), P(0 + sp * 3, 6), P(-5.4, 4)], true), sk.b, 1), F(glad([P(-1.2, -3.8), P(4.8, -4.2), P(5.6, 4), P(1.6 + sp * 3, 5.6)], true), sk.s, 0.5));
      }
      if (v.sl === 'slipper') {
        // witte sok over de voet, band over de wreef
        inn.push(F(glad([P(-7, -3.6), P(6.8, -4.2), P(7, 8), P(3.6 + 9 * sp, neusV - 0.6), P(-1.6 + 8 * sp, neusV + 0.2), P(-6.8 + 3 * sp, neusV - 3)], true), '#ecebe6', 1));
        inn.push(F(glad([P(-4, 10), P(3 + 6 * sp, 9), P(1 + 8 * sp, 14.4), P(-4.6 + 4 * sp, 13.6)], true), '#c9c6bd', 0.6));
        inn.push(F(glad([P(-7.6, 2.4), P(7.4, 1.6), P(7.6, 7.4), P(-7.8, 8.2)], true), T.b, 1), F(glad([P(-7.6, 6.2), P(7.6, 5.6), P(7.6, 7.4), P(-7.8, 8.2)], true), T.s, 0.9));
        if (mid) inn.push(S(glad([P(-4.6, 3.6), P(0.6, 4.6), P(3.4, 3.2)]), '#ffffff', 0.9, 0.85));
      }
    } else {
      // achter: hielkap, lus, naad
      inn.push(F(glad([P(-4.6, 6), P(4.6, 6), P(5, 14 - hakU), P(0, 15 - hakU), P(-5, 14 - hakU)], true), T.s, 0.45));
      if (mid) inn.push(S(glad([P(0, -3.4), P(0, 6)]), T.d, 0.8, 0.7));
      if (mid && v.hoog > 4 && !v.over) inn.push(F(glad([P(-1.2, -6.4), P(1.2, -6.4), P(1.2, -1.6), P(-1.2, -1.6)], true), T2 ? T2.b : T.d, 0.9));
      if (v.sl === 'slipper') inn.push(F(glad([P(-6.4, -3.6), P(6.4, -3.6), P(7, 10), P(-7, 10)], true), '#ecebe6', 1));
      if (v.sl === 'pump' && c && c.huid) inn.push(F(glad([P(-4.6, -3.6), P(4.6, -3.6), P(4.4, 3), P(-4.4, 3)], true), c.huid.b, 1));
      if (v.streep && mid) inn.push(F(glad([P(-2, 6.5), P(2, 6.5), P(2.2, 13), P(-2.2, 13)], true), T2 ? T2.b : mix(T.b, '#1c1c1f', 0.4), 0.8));
    }
    // schacht (boven de enkel); over de broek in een eigen laag
    let sch = null;
    if (v.hoog > 4) {
      sch = schacht(A, sg, v.hoog, v.over ? 2.6 : 0.6, 'voor');
      const sin = [F(glad([sch.P[3], sch.P[4], sch.P[5], lerpP(sch.P[5], sch.P[0], 0.45), lerpP(sch.P[3], sch.P[2], 0.45)], true), T.s, 0.45),
        F(ellips(...lerpP(sch.P[1], sch.P[4], 0.3), 2.2, Math.max(3, v.hoog * 0.25)), T.h, 0.35)];
      if (v.mat !== 'suede' && v.mat !== 'mesh' && v.mat !== 'canvas') sin.push(glans([lerpP(sch.P[1], sch.P[4], 0.22), lerpP(lerpP(sch.P[1], sch.P[4], 0.22), sch.top, 0.35)], T, v.mat === 'leer' ? 0.9 : 1.4, v.mat === 'leer' ? 0.55 : 0.85));
      if (mid && !achter && (v.sl === 'haken' || v.sl === 'veters')) {
        for (let i = 1; i * 4 < v.hoog - 2; i++) {
          const p = lerpP(sch.bot, sch.top, (i * 4) / v.hoog), w = 2.8;
          sin.push(S(pad().M(p[0] - sch.nx * w, p[1] - sch.ny * w + 0.6).L(p[0] + sch.nx * w, p[1] + sch.ny * w - 0.4).d, mix(T.d, '#ffffff', 0.15), 0.9, 0.9));
          if (hoog) { const mt = tonenMetaal('#8a9096'); sin.push(F(ellips(p[0] - sch.nx * 3.4, p[1] - sch.ny * 3.4, 0.55, 0.55), mt.h, 1), F(ellips(p[0] + sch.nx * 3.4, p[1] + sch.ny * 3.4, 0.55, 0.55), mt.b, 1)); }
        }
        sin.push(S(pad().M(sch.bot[0], sch.bot[1]).L(sch.top[0], sch.top[1] + 1).d, T.d, 0.7, 0.55));
      }
      if (v.sl === 'gesp') for (const f of [0.35, 0.7]) {
        const p = lerpP(sch.bot, sch.top, f), w = 10;
        sin.push(F(pad().M(p[0] - sch.nx * w, p[1] - 1.6).L(p[0] + sch.nx * w, p[1] - 1.6).L(p[0] + sch.nx * w, p[1] + 1.6).L(p[0] - sch.nx * w, p[1] + 1.6).Z().d, T.d, 0.9));
        const mt = tonenMetaal('#c0c4c8');
        sin.push(F(pad().M(p[0] + sg * 3, p[1] - 2.4).L(p[0] + sg * 6.6, p[1] - 2.4).L(p[0] + sg * 6.6, p[1] + 2.4).L(p[0] + sg * 3, p[1] + 2.4).Z().d, mt.b, 1));
        if (mid) sin.push(F(ellips(p[0] + sg * 4, p[1] - 1.2, 0.6, 0.5), mt.glim, 0.9));
      }
      if (v.sl === 'rits' && mid) sin.push(S(pad().M(...lerpP(sch.P[0], sch.P[5], 0.18)).L(...lerpP(sch.P[2], sch.P[3], 0.12)).d, achter ? tonenMetaal('#8a9096').b : T.d, 0.7, 0.6));
      if (v.ruiter && mid) sin.push(F(pad().M(...sch.P[2]).L(...sch.P[3]).L(sch.P[3][0], sch.P[3][1] + 3.2).L(sch.P[2][0], sch.P[2][1] + 3.2).Z().d, T.d, 0.5));
      if (v.slang && mid) sin.push(schubben(sch, v.hoog, T, hoog));
      if (v.enkelband && mid) { const p = lerpP(sch.bot, sch.top, 0.75); sin.push(F(pad().M(p[0] - sch.nx * 10, p[1] - 1.8).L(p[0] + sch.nx * 10, p[1] - 1.8).L(p[0] + sch.nx * 10, p[1] + 1.4).L(p[0] - sch.nx * 10, p[1] + 1.4).Z().d, T2 ? T2.b : T.d, 0.9)); }
      if (v.bloem && mid) for (let i = 0; i < 6; i++) sin.push(F(ellips(...lerpP(lerpP(sch.P[1], sch.P[4], 0.2 + (i % 3) * 0.3), sch.top, i / 8), 1.3, 1.3), '#d9779a', 0.9));
      vorm(V, v.over ? 'schoen-over' : laag, glad(sch.P, true, 0.9), T, { sx: sg > 0 ? 2.6 : 1.6, sy: 0.8, hx: 0.8, hy: 0.6, rw: sg > 0 ? 1 : 0.4, in: sin, lijnD: glad(sch.P, false, 0.9) });
    }
    // zool (rand rond de onderkant), dan het bovenwerk eroverheen
    const zool = !achter
      ? [P(-7.9 - breed - grof * 1.4, 8.6 - hakU * 0.4), P(-7.4 + 3 * sp - breed + spits, neusV - 2.2 + zd * 0.35), P(-1.6 + 8 * sp, neusV + zd * 0.55 + spits * 1.8), P(4.2 + 9 * sp + breed - spits * 1.4, neusV + zd * 0.3 - 0.4 + spits),
        P(7.6 + 6 * sp + breed * 1.4 + grof * 2, 10.6 - hakU + zd * 0.2), P(7.3 + 6 * sp + breed + grof, 9.4 - hakU), P(3.8 + 9 * sp, neusV - 1.8 + spits), P(-1.6 + 8 * sp, neusV - 1 + spits * 1.4), P(-6.4 + 3 * sp, neusV - 4), P(-7.2 - breed, 7.6 - hakU * 0.4)]
      : [P(-7.6 - grof, 12.6 - hakU), P(7.6 + grof, 12.6 - hakU), P(7.8 + grof, 13.6 - hakU + zd * 0.5), P(4.4, 15.8 - hakU + zd * 0.6), P(-4.4, 15.8 - hakU + zd * 0.6), P(-7.8 - grof, 13.6 - hakU + zd * 0.5)];
    const zin = [];
    if (v.profiel && mid) zin.push(S(glad(achter ? [P(-7, 14.4 - hakU + zd * 0.3), P(7, 14.4 - hakU + zd * 0.3)] : [P(-7, 10), P(-5.6 + 3 * sp, neusV - 0.8 + zd * 0.3), P(-1.6 + 8 * sp, neusV + zd * 0.3), P(4 + 9 * sp, neusV - 1.2 + zd * 0.2)]), mix(Z.d, '#000000', 0.2), 0.6, 0.7));
    if (hoog && (v.zk === 'wit' || v.zk === 'gum')) zin.push(stiksel(glad(achter ? [P(-7, 13.2 - hakU), P(7, 13.2 - hakU)] : [P(-7, 9), P(-6 + 3 * sp, neusV - 2.6), P(-1.6 + 8 * sp, neusV - 0.4), P(3.8 + 9 * sp, neusV - 1.4)]), Z.d, 0.3, 0.55));
    // hak: blok onder de hiel (van voren half zichtbaar achter de voet), goud bij de lakpumps
    if (hk > 0) {
      const HT = v.goudHak ? tonenMetaal('#c9a54a') : tonenLeer(Z.b);
      const hb = v.blokhak ? 3 : 1.4, yb = achter ? 15.8 - hakU : 12 - hakU;
      const hd = glad([P(-hb, yb - 1), P(hb, yb - 1), P(hb * 0.85, yb + hk * 0.55), P(-hb * 0.85, yb + hk * 0.55)].map((p, i) => (achter ? p : [p[0] - sg * 1.4 * vt.s, p[1]])), true);
      vorm(V, laag, hd, HT, { sx: 0.5, sy: 0.3, hx: 0.3, hy: 0.2, rw: 0.4, lw: 1, in: v.goudHak ? [F(ellips(...P(-hb * 0.4, yb + 1), 0.5, 1.2), '#fff4c8', 0.9)] : [] });
    }
    vorm(V, laag, glad(zool, true), Z, { sx: 1, sy: 0.5, hx: 0.5, hy: 0.3, rw: 0.5, lw: 1.1, in: zin });
    if (v.hoog > -3 || achter) vorm(V, laag, glad(boven, true), T, { sx: 2.4, sy: 1.2, hx: 1, hy: 0.7, rw: sg > 0 ? 1 : 0.5, in: inn });
    else {   // slipper van voren: voetbed, sok, band
      vorm(V, laag, glad(boven, true), tonenStof('#ecebe6'), { sx: 2.4, sy: 1.2, hx: 1, hy: 0.7, rw: 0.6, in: inn });
    }
  }
  function schubben(sch, hoog, T, fijn) {   // slangenleer: ruitjes in de lichtvorm
    let d = '';
    const n = fijn ? 8 : 4;
    for (let i = 1; i < n; i++) for (let j = -2; j <= 2; j++) {
      const p = lerpP(sch.bot, sch.top, i / n), x = p[0] + sch.nx * j * 3 + (i % 2) * 1.5 * sch.nx, y = p[1];
      d += pad().M(x - 1.3, y).L(x, y - 1).L(x + 1.3, y).L(x, y + 1).Z().d;
    }
    return S(d, T.d, 0.4, 0.55);
  }

  /* ---------------------------------------------------------------- zij ---- */
  // Profiel: hiel links, neus rechts; v omhoog vanaf de vloer.
  function zij(V, A, vt, v, T, T2, Z, stuk, c) {
    const P = vt.P, ver = vt.zicht === 'ver', lod = A.lod, mid = lod >= 1, hoog = lod >= 2;
    const laag = ver ? 'schoenen-ver' : 'schoenen';
    const hk = v.hak || 0, zd = v.zool, spits = v.neus === 'spits' ? 1 : 0, breed = v.neus === 'breed' ? 1 : 0, grof = v.grof ? 1 : 0;
    const teen = 19 + spits * 3.4 + breed * 0.6 + grof * 0.8, hiel = -6.6 - grof * 0.6;
    // zoollijn: met hak ligt de hiel hoog en de bal op de vloer
    const zy = (u) => (hk > 0 ? Math.max(0, hk * (10 - u) / 16) * (u < 10 ? 1 : 0) : 0);
    const kraag = v.hoog <= 0 ? 7 + v.hoog * 0.6 : 10.5;
    const boven = [[hiel + 0.4, zy(hiel) + zd, 1], [hiel - 0.4, zy(hiel) + zd + 4], [hiel + 0.6, kraag + 1 + zy(hiel) * 0.6], [-2, kraag + zy(-2) * 0.8], [3, kraag - 0.6 + zy(3) * 0.5],
      [6.5 + spits, 8.6 + breed - (v.hoog <= 0 ? 2 : 0)], [12 + spits * 2, 6 + breed * 0.6 + grof * 0.6], [teen - 1, zd + 3.6 + breed * 0.6 + grof - spits * 1.6], [teen, zd + 1.4, 1], [6, zd - 0.2]].map(([u, w, h]) => { const q = P(u, w); if (h) q.push(1); return q; });
    const inn = [F(glad([P(4, 7.6), P(12, 5.6), P(teen - 2, zd + 3), P(teen - 3, zd + 1.2), P(6, zd + 1.4)], true), T.s, 0.35), F(ellips(...P(-2.6, kraag - 3 + zy(-2) * 0.6), 2.4 * vt.s, 1.6 * vt.s), T.h, 0.4)];
    if (v.mat === 'leer' || v.mat === 'lak' || v.mat === 'rubber') inn.push(glans([P(8, 7.4), P(13, 5.6)], T, v.mat === 'lak' ? 1.3 : 0.9, v.mat === 'leer' ? 0.6 : 0.9), glans([P(-5.6, zy(-5) + zd + 3), P(-5.8, kraag - 2 + zy(-5) * 0.6)], T, 0.8, 0.45));
    if (mid && (v.sl === 'veters' || v.sl === 'haken')) {
      for (let i = 0; i < (hoog ? 4 : 2); i++) { const u = 3.6 + i * 2.2; inn.push(S(glad([P(u - 0.6, kraag - 1.4 - i * 0.9 + 0.8), P(u + 0.8, kraag - 1.6 - i * 0.9 - 0.2)]), mix(T.d, '#ffffff', 0.12), 0.8, 0.9)); }
      inn.push(S(glad([P(3, kraag - 0.6), P(6.5, 8.2), P(12, 5.6)]), T.d, 0.7, 0.6));
    }
    if (v.streep && mid) inn.push(S(glad([P(-1, zd + 3), P(5, zd + 5.4), P(10, zd + 2.4)]), T2 ? T2.b : naarDonker(T.b) ? mix(T.b, '#9aa0a8', 0.55) : mix(T.b, '#1c1c1f', 0.65), 1.4, 0.95));
    if (v.kap && mid) inn.push(F(glad([P(teen - 5, zd), P(teen - 4.6, zd + 3.4), P(teen, zd + 1.4)], true), ZOOL.wit, 0.95));
    if (v.mocassin && mid) inn.push(S(glad([P(6, 7.4), P(11, 6.6), P(teen - 2.6, zd + 2.8)]), T.d, 0.6, 0.7));
    if (v.sl === 'bit' && mid) { const mt = tonenMetaal('#c9a54a'); inn.push(S(glad([P(5, 7.2), P(8.6, 6.6)]), mt.b, 1.1, 1), S(glad([P(5.4, 7.4), P(7.6, 7)]), mt.glim, 0.4, 0.9)); }
    if (v.sl === 'elastiek') inn.push(F(glad([P(-2.6, kraag - 0.4), P(1.6, kraag - 0.6), P(2.4, zd + 3), P(-2, zd + 3)], true), mix(T.d, '#000000', 0.3), 0.85));
    if (v.stalen && mid) inn.push(S(glad([P(teen - 6, zd + 1), P(teen - 5.6, zd + 4.6)]), T.d, 0.8, 0.7));
    if (v.sl === 'pump' && c && c.huid) inn.push(F(glad([P(-4.6, kraag + zy(-4) * 0.8 - 0.4), P(-4, zy(-4) + zd + 6), P(6, 6.4), P(10, 7.4), P(10, 9.6), P(-5, kraag + zy(-4) + 0.6)], true), c.huid.b, 1));
    if (v.sl === 'slipper') {
      inn.push(F(glad([P(hiel, zd + 0.6), P(hiel + 0.4, 9), P(4, 9.6), P(13, 6), P(teen - 1, zd + 2.4), P(teen, zd + 0.6)], true), '#ecebe6', 1));
      inn.push(F(glad([P(1.4, zd + 0.4), P(2.4, 8), P(9.6, 6.6), P(11, zd + 0.4)], true), T.b, 1));
    }
    if (v.bloem && mid) for (let i = 0; i < 3; i++) inn.push(F(ellips(...P(i * 5, 5 + (i % 2) * 2), 1.2 * vt.s, 1.2 * vt.s), '#d9779a', 0.9));
    // schacht van opzij: recht omhoog langs het onderbeen
    if (v.hoog > 4) {
      const b = A.been[vt.sg], e = vt.enkel, kn = b.knie, l = Math.hypot(kn[0] - e[0], kn[1] - e[1]), t = Math.min(1.05, v.hoog / l);
      const top = lerpP(e, kn, t), lw = (A.zone && A.zone.ledematen) || 1, ext = v.over ? 2.4 : 0.6;
      const wA = 6.4 * lw + ext, wV = 6.8 * lw + ext;
      const kuit = lerpP(e, kn, t * 0.62), wk = t > 0.5 ? 2.6 : 1;
      const sp2 = [P(hiel + 0.2, zd + 5), [kuit[0] - wA - wk * 1.3, kuit[1]], [top[0] - wA - (t > 0.6 ? 1.2 : 0), top[1], 1], [top[0] + wV, top[1] + (v.ruiter ? -3 : 0), 1], [kuit[0] + wV, kuit[1]], P(9, 7.4)];
      const sin = [F(glad([sp2[0], sp2[1], sp2[2], lerpP(sp2[2], sp2[3], 0.35), lerpP(sp2[0], sp2[5], 0.35)], true), T.s, 0.35), F(ellips(...lerpP(top, kuit, 0.5).map((x, i) => x + (i ? 0 : 2)), 1.6, Math.max(3, v.hoog * 0.22)), T.h, 0.4)];
      if (v.mat !== 'suede' && v.mat !== 'mesh' && v.mat !== 'canvas') sin.push(glans([[kuit[0] + 1.6, kuit[1] + 4], [kuit[0] + 2.4, kuit[1] - 4]], T, 0.9, 0.6));
      if (mid && (v.sl === 'haken' || v.sl === 'veters')) for (let i = 1; i * 4 < v.hoog - 2; i++) { const p = lerpP(e, top, i * 4 / v.hoog); sin.push(S(pad().M(p[0] + wV - 3.2, p[1] + 0.6).L(p[0] + wV + 0.2, p[1] - 0.4).d, mix(T.d, '#ffffff', 0.12), 0.9, 0.9)); }
      if (v.sl === 'gesp') for (const f of [0.35, 0.7]) { const p = lerpP(e, top, f); sin.push(F(pad().M(p[0] - wA, p[1] - 1.6).L(p[0] + wV, p[1] - 1.6).L(p[0] + wV, p[1] + 1.6).L(p[0] - wA, p[1] + 1.6).Z().d, T.d, 0.9), F(pad().M(p[0] + wV - 4, p[1] - 2.4).L(p[0] + wV - 0.6, p[1] - 2.4).L(p[0] + wV - 0.6, p[1] + 2.4).L(p[0] + wV - 4, p[1] + 2.4).Z().d, tonenMetaal('#c0c4c8').b, 1)); }
      if (v.slang && mid) sin.push(schubben({ bot: e, top, nx: 1, ny: 0 }, v.hoog, T, hoog));
      if (v.enkelband && mid) { const p = lerpP(e, top, 0.75); sin.push(F(pad().M(p[0] - wA, p[1] - 1.8).L(p[0] + wV, p[1] - 1.8).L(p[0] + wV, p[1] + 1.4).L(p[0] - wA, p[1] + 1.4).Z().d, T2 ? T2.b : T.d, 0.9)); }
      if (v.ruiter && mid) sin.push(F(pad().M(top[0] - wA, top[1]).L(top[0] + wV, top[1] - 3).L(top[0] + wV, top[1] + 0.4).L(top[0] - wA, top[1] + 3.4).Z().d, T.d, 0.5));
      if (v.bloem && mid) for (let i = 0; i < 5; i++) sin.push(F(ellips(...lerpP(e, top, 0.15 + i * 0.17).map((x, j) => x + (j ? 0 : (i % 2 ? -2.6 : 2))), 1.3, 1.3), '#d9779a', 0.9));
      vorm(V, ver ? laag : v.over ? 'schoen-over' : laag, glad(sp2, true, 0.9), T, { sx: 1.6, sy: 0.8, hx: 0.8, hy: 0.6, rw: 0.8, in: sin, lijnD: glad(sp2, false, 0.9) });
    }
    // zool en hak
    const zool = [[hiel - 0.2, zy(hiel) + zd + 0.4], [hiel + 0.6, zy(hiel)], [hk > 0 ? 6 : 2, zy(6)], [teen - 2, 0], [teen + 0.6, 1.2 + spits * 0.4], [teen + 0.2, zd + 1.2], [teen - 2, zd + 0.6], [6, zy(6) + zd], [hiel + 1, zy(hiel) + zd + 0.6]].map(([u, w]) => P(u, w));
    const zin = [];
    if (v.profiel && mid) zin.push(S(glad([P(hiel + 1, zy(hiel) + 0.6), P(teen - 2, 0.6)]), mix(Z.d, '#000000', 0.2), 0.8, 0.8));
    if (hoog && (v.zk === 'wit' || v.zk === 'gum')) zin.push(stiksel(glad([P(hiel + 1, zy(hiel) + zd - 0.6), P(teen - 1.4, zd - 0.6)]), Z.d, 0.3, 0.6));
    if (v.loop && mid) zin.push(S(glad([P(-2, zd * 0.5), P(4, zd * 0.6), P(9, zd * 0.4)]), '#9aa0a8', 0.8, 0.8));
    if (hk > 0) {
      const HT = v.goudHak ? tonenMetaal('#c9a54a') : tonenLeer(Z.b), hb = v.blokhak ? 4.2 : 1.6;
      vorm(V, laag, glad([P(hiel + 0.6, zy(hiel) + 0.4), P(hiel + 0.6 + hb + 0.6, zy(hiel + hb) + 0.2), P(hiel + 0.6 + hb * (v.blokhak ? 0.9 : 0.5), 0), P(hiel + 0.4, 0)], true), HT,
        { sx: 0.5, sy: 0.3, hx: 0.3, hy: 0.2, rw: 0.4, lw: 1, in: v.goudHak ? [S(glad([P(hiel + 1, hk * 0.8), P(hiel + 1.2, hk * 0.2)]), '#fff4c8', 0.4, 0.9)] : [] });
    }
    vorm(V, laag, glad(zool, true, 0.8), Z, { sx: 0.8, sy: 0.6, hx: 0.4, hy: 0.3, rw: 0.4, lw: 1.1, in: zin });
    vorm(V, laag, glad(boven, true, 0.9), v.sl === 'slipper' ? tonenStof('#ecebe6') : T, { sx: 2, sy: 1, hx: 0.9, hy: 0.6, rw: 0.9, in: inn });
  }

  const uit = { teken, snitten: SNITTEN, VORM };
  if (Snit && Snit.zet) Snit.zet('schoenen', uit);
  if (NODE) module.exports = uit;
  else wortel.OW.Persoon.snitB.schoenen = uit;
}(typeof globalThis !== 'undefined' ? globalThis : this));
