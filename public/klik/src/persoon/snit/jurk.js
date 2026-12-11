/* Persoon: snitfamilie jurk en rok (M3-K deel A). Snitten: jurk-a (A-lijn, zomerjurk), jurk-koker (kokerjurk), rok-plooi
 * (plooirok) en rok-koker (kokerrok). Voor, zij en achter; de benen onder de zoom zijn bloot (huid uit de spec).
 */
(function (wortel) {
  'use strict';
  const NODE = typeof module === 'object' && module && module.exports;
  const Snit = NODE ? require('./register.js') : wortel.OW.Persoon.Snit;
  if (NODE) require('./trui.js');
  const K = Snit.kleding;
  const { op, onder, romp, halslijn, omtrek, mouw, tonen, licht, patroon, mat, lerp, lerpP, add, hard } = K;

  // lengte: deel van heup tot knie; wijd: uitlopen naar de zoom; top: niveau van de band (rok)
  const P_JURK = {
    'jurk-a': { jurk: true, lengte: 0.95, wijd: 11, ruim: 1.2, mouw: 'kap', hals: { diep: 5, breed: 2 }, ceintuur: true },
    'jurk-koker': { jurk: true, lengte: 0.92, wijd: 1, ruim: 0.8, mouw: 'kap', hals: { diep: 2.5, breed: 0.6 }, split: true, coupe: true },
    'rok-plooi': { lengte: 0.72, wijd: 9, ruim: 1.6, top: 6.55, plooien: 9 },
    'rok-koker': { lengte: 0.9, wijd: 0.5, ruim: 0.8, top: 6.45, split: true, coupe: true },
  };

  const knieAfstand = (A) => { const hp = K.niv(A, 'heup'); return (A.been[-1].knie[1] + A.been[1].knie[1]) / 2 - (hp.l[1] + hp.r[1]) / 2; };

  // Rokdeel: van een niveau op de romp (top) tot de zoom, uitlopend.
  function rokOmtrek(A, P, zoomY) {
    const zij = A.kant === 'zij', e = P.ruim;
    const tl = op(A, P.top, -1), tr = op(A, P.top, 1), hl = op(A, 7.1, -1), hr = op(A, 7.1, 1);
    const ym = lerp(hl[1], zoomY, 0.45), om = onder(A, ym), oz = onder(A, zoomY);
    const w = P.wijd, zw = zij ? 0.8 : 1;
    const L = [hard(add(tl, -e * 0.6, 0)), add(hl, -e - (zij ? 0.6 : 0), 0), [om[0] - e - w * 0.45 * zw, ym], hard([oz[0] - e - w * zw, zoomY])];
    const R = [hard(add(tr, e * 0.6, 0)), add(hr, e, 0), [om[1] + e + w * 0.45 * zw, ym], hard([oz[1] + e + w * zw, zoomY + (zij ? -1 : 0)])];
    return { L, R };
  }

  function jurk(V, A, stuk, c) {
    const h = K.hulp(c), P = Object.assign({}, P_JURK[stuk.snit]), lod = V.lod, mid = lod >= 1, hoog = lod >= 2, kant = A.kant, zij = kant === 'zij';
    const m = mat(stuk), T = tonen(h, stuk.c.c, m);
    const hp = K.niv(A, 'heup'), zoomY = (hp.l[1] + hp.r[1]) / 2 + P.lengte * knieAfstand(A);
    // blote benen onder de zoom (alleen als er geen broek onder zit)
    const onder = K.stukOp(c, 'broek');
    if (!P.jurk || !onder || Snit.familie(onder.snit) !== 'broek') K.huidBeen(V, A, c, Math.max(0.3, P.lengte * 0.7));
    let d, kanten, hals;
    if (P.jurk) {
      if (K.jasMetMouw(c) === false) for (const sg of [-1, 1]) K.huidArm(V, A, A.arm[sg], c, 0.3);
      if (P.hals.diep > 4) K.huidRomp(V, A, c, 'onderborst');
      kanten = romp(A, { ruim: P.ruim, zoom: 0, taille: 1 });
      const rk = rokOmtrek(A, Object.assign({ top: 6.6 }, P), zoomY);
      // lijf tot de taille, dan de rok
      // lijf tot en met de taille (ingesnoerd), dan de rok vanaf de heup
      const taille = (s) => { const t = K.op(A, 6, s); return [t[0] + s * (P.ruim * 0.4), t[1]]; };
      const L = kanten[-1].slice(0, 5).concat([taille(-1)], rk.L.slice(1)), R = kanten[1].slice(0, 5).concat([taille(1)], rk.R.slice(1));
      L[4] = L[4].slice(0, 2); R[4] = R[4].slice(0, 2);
      hals = halslijn(A, P.hals);
      d = h.glad(omtrek(A, { '-1': L, 1: R }, hals, zij ? 0.6 : 2.4), true);
      kanten = { '-1': L, 1: R };
    } else {
      const rk = rokOmtrek(A, P, zoomY);
      const zl = rk.L[rk.L.length - 1], zr = rk.R[rk.R.length - 1];
      d = h.glad(rk.L.concat([[lerp(zl[0], zr[0], 0.5), lerp(zl[1], zr[1], 0.5) + 2]], rk.R.slice().reverse(), [lerpP(op(A, P.top, -1), op(A, P.top, 1), 0.5)]), true);
      kanten = { '-1': rk.L, 1: rk.R };
    }
    const inn = patroon(h, stuk, T, d, lod, { zaad: 9 });
    const L = kanten[-1], R = kanten[1], zl = L[L.length - 1], zr = R[R.length - 1];
    if (P.jurk) K.plooienRomp(h, A, { '-1': L.slice(0, 6), 1: R.slice(0, 6) }, T, inn, lod, { borst: A.borst, glans: m === 'zijde' ? T.gl : null, plooien: 0.8 });
    // rokplooien: van de heup naar de zoom, waaierend; licht op de bolle kant
    const nP = P.plooien || (P.wijd > 4 ? 5 : 2);
    const top = P.jurk ? 6.9 : P.top + 0.4;
    for (let i = 1; i < nP; i++) {
      const f = i / nP, a = op(A, top + 0.2, -1 + 2 * f), b = lerpP(zl, zr, f);
      if (P.plooien) {
        inn.push(h.S(h.glad([a, b]), T.d, 0.9, 0.65));
        if (mid) inn.push(h.F(h.glad([a, add(a, 2.4, 0), add(b, 3.2 + P.wijd * 0.08, 0), b], true), i % 2 ? T.s : T.h, i % 2 ? 0.45 : 0.25));
      } else if (P.wijd > 4) {
        inn.push(h.S(h.glad([add(a, 0, 6), lerpP(a, b, 0.6), add(b, 0, -1)]), T.s, 1, 0.5));
        if (mid) inn.push(h.S(h.glad([add(a, -2, 9), add(lerpP(a, b, 0.6), -2, 0), add(b, -2.4, -1.5)]), T.h, 0.9, 0.35));
      }
    }
    if (P.wijd <= 4 && kant !== 'zij') {   // koker: trekplooien over de dijen, coupenaden
      for (const s of [-1, 1]) inn.push(h.S(h.glad([op(A, 7.3, s * 0.15), add(lerpP(op(A, 7.3, s * 0.15), s < 0 ? zl : zr, 0.5), s * 2, 0)]), T.s, 0.9, 0.45));
      if (P.coupe && mid) for (const s of [-1, 1]) inn.push(h.S(h.glad([op(A, P.jurk ? 4.8 : P.top, s * 0.45), op(A, 7, s * 0.42)]), T.d, 0.6, 0.45));
    }
    if (P.split && kant === 'achter') { const zm = lerpP(zl, zr, 0.5); inn.push(h.F(h.glad([add(zm, -1.8, 1.5), add(zm, 0, -10), add(zm, 1.8, 1.5)], true), T.d, 0.7), h.S(h.glad([op(A, 6.6, 0), add(zm, 0, -10)]), T.d, 0.7, 0.5)); }
    // golvende zoom (A-lijn, plooirok) en de zoomnaad
    if (P.wijd > 4 && mid) for (let i = 0; i < 6; i++) { const p = lerpP(zl, zr, (i + 0.5) / 6); inn.push(h.S(h.glad([add(p, -2.4, -0.4), add(p, 0, 1.2), add(p, 2.4, -0.4)]), T.d, 0.7, 0.5)); }
    if (hoog) inn.push(h.S(h.glad([add(zl, 1, -2), add(lerpP(zl, zr, 0.5), 0, 0), add(zr, -1, -2)]), T.d, 0.5, 0.45));
    // band (rok) of ceintuur (jurk)
    if (!P.jurk || P.ceintuur) {
      const t = P.jurk ? 6.15 : P.top, a = add(op(A, t, -1), -P.ruim, 0), b = add(op(A, t, 1), P.ruim, 0);
      inn.push(h.F(h.glad([hard(a), hard(b), hard(add(b, 0, 3.6)), hard(add(a, 0, 3.6))], true), P.jurk && stuk.c2 ? stuk.c2.c : T.s, P.jurk ? 0.7 : 0.5), h.S(h.glad([add(a, 0, 3.6), add(b, 0, 3.6)]), T.d, 0.8, 0.6));
    }
    if (zij && mid) inn.push(h.S(h.glad([op(A, P.jurk ? 3.2 : P.top, -0.05), op(A, 7, -0.1), [lerp(zl[0], zr[0], 0.42), zl[1]]]), T.d, 0.7, 0.45));
    const Lt = licht(m, { sx: 5.5, sy: 2, hx: 1.6, hy: 1, rw: 1.4 });
    V.vorm(P.jurk ? 'bovenlijf' : 'broek', d, T, { sx: Lt.sx, sy: Lt.sy, hx: Lt.hx, hy: Lt.hy, rw: Lt.rw, in: inn });
    if (P.jurk) {
      for (const sg of [-1, 1]) mouw(V, A, A.arm[sg], { tot: 0.3, ruim: 0.9, T, laag: 'mouwen', soort: 'kap', mat: m, stuk }, h);
    }
    if (!P.jurk && K.ingestopt(c)) K.riem(V, A, h, add(op(A, P.top, -1), -P.ruim, 0), add(op(A, P.top, 1), P.ruim, 0), true);
  }

  Snit.zet('jurk', { snitten: Object.keys(P_JURK), teken: jurk, P: P_JURK });
  if (NODE) module.exports = { teken: jurk, P: P_JURK };
}(typeof globalThis !== 'undefined' ? globalThis : this));
