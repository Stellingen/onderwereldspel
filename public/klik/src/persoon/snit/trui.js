/* Persoon: snitfamilie trui (M3-K deel A). Snitten: hoodie, tracktop, col, sweater. Voor, zij en achter.
 * Gedeelde vormen uit shirt.js (Snit.kleding). De hoodie draagt zijn capuchon af of op (`c.capuchon`, situatie klus).
 */
(function (wortel) {
  'use strict';
  const NODE = typeof module === 'object' && module && module.exports;
  const Snit = NODE ? require('./register.js') : wortel.OW.Persoon.Snit;
  if (NODE) require('./shirt.js');
  const K = Snit.kleding;
  const { op, romp, halslijn, omtrek, mouw, tonen, licht, patroon, mat, lerp, lerpP, add, hard, rits } = K;

  const P_TRUI = {
    hoodie: { ruim: 3, zoom: 16, hals: { diep: 1.5 }, boord: true, capuchon: true, buidel: true, plooien: 1.4 },
    tracktop: { ruim: 2.2, zoom: 13, hals: { diep: 0, hoog: 1 }, boord: true, kraag: 'staand', rits: true, strepen: true },
    col: { ruim: 1.3, zoom: 14, hals: { diep: -1, hoog: 1 }, col: true, taille: 0.9 },
    sweater: { ruim: 2.5, zoom: 15, hals: { diep: 1 }, boord: true, halsBoord: true, plooien: 1.2 },
  };

  // Ellips tegen de klok in (voor een gat met nonzero: buitenrand met de klok mee, gat ertegenin).
  function ellipsTegen(h, cx, cy, rx, ry) {
    const k = 0.5523, kx = rx * k, ky = ry * k, P = (x, y) => h.r1(cx + x) + ' ' + h.r1(cy + y);
    return 'M' + P(-rx, 0) + 'C' + P(-rx, ky) + ' ' + P(-kx, ry) + ' ' + P(0, ry) + 'C' + P(kx, ry) + ' ' + P(rx, ky) + ' ' + P(rx, 0)
      + 'C' + P(rx, -ky) + ' ' + P(kx, -ry) + ' ' + P(0, -ry) + 'C' + P(-kx, -ry) + ' ' + P(-rx, -ky) + ' ' + P(-rx, 0) + 'Z';
  }
  K.ellipsTegen = ellipsTegen;

  // Boord (rib) onderaan het bovenstuk: band met verticale ribbels.
  function boordZoom(h, kanten, T, lod, hz) {
    const L = kanten[-1], R = kanten[1], zl = L[L.length - 1], zr = R[R.length - 1];
    const uit = [h.F(h.glad([hard(add(zl, -0.3, -hz)), hard(add(zr, 0.3, -hz)), hard(add(zr, 0.3, 2)), hard(add(zl, -0.3, 2))], true), T.s, 0.45),
      h.S(h.glad([add(zl, 0, -hz), lerpP(add(zl, 0, -hz), add(zr, 0, -hz), 0.5), add(zr, 0, -hz)]), T.d, 0.9, 0.6)];
    if (lod >= 1) {
      let s = '';
      const n = Math.round(Math.abs(zr[0] - zl[0]) / (lod >= 2 ? 1.8 : 3));
      for (let i = 1; i < n; i++) { const p = lerpP(zl, zr, i / n); s += 'M' + h.r1(p[0]) + ' ' + h.r1(p[1] - hz + 0.6) + 'L' + h.r1(p[0]) + ' ' + h.r1(p[1] + 1.2); }
      uit.push(h.S(s, T.d, 0.45, 0.45));
    }
    return uit;
  }
  K.boordZoom = boordZoom;

  function trui(V, A, stuk, c) {
    const h = K.hulp(c), P = P_TRUI[stuk.snit], lod = V.lod, mid = lod >= 1, hoog = lod >= 2, kant = A.kant, zij = kant === 'zij', voor = kant === 'voor';
    const m = mat(stuk), T = tonen(h, stuk.c.c, m);
    const C2 = stuk.c2 ? tonen(h, stuk.c2.c, m) : null;
    const kanten = romp(A, { ruim: P.ruim, zoom: P.zoom, taille: P.taille });
    const hals = halslijn(A, P.hals);
    const d = h.glad(omtrek(A, kanten, hals, 1), true);
    const inn = patroon(h, stuk, T, d, lod);
    if (stuk.id === 'kersttrui' && mid) inn.push(...kerstband(h, A, stuk, T, lod));
    if (stuk.id === 'kampioen' && C2) {        // pas in de tweede kleur over borst en schouders
      const pas = h.glad([op(A, 0, -1.3), op(A, 0, 1.3), op(A, 3.6, 1.3), op(A, 3.9, 0.3), op(A, 3.6, -1.3)], true);
      inn.push(h.F(pas, C2.b, 0.95), h.S(h.glad([op(A, 3.6, -1.3), op(A, 3.9, 0.3), op(A, 3.6, 1.3)]), C2.d, 0.9, 0.7));
    }
    K.plooienRomp(h, A, kanten, T, inn, lod, { borst: A.borst, plooien: P.plooien, glans: m === 'nylon' || m === 'fluweel' ? T.gl : null });
    if (P.boord) inn.push(...boordZoom(h, kanten, T, lod, 4.2));
    if (P.halsBoord) { const hl = h.glad(hals, false); inn.push(h.S(hl, T.s, 3.6, 0.6), h.S(h.verschuif(hl, 0, 1.6), T.d, 0.7, 0.55)); }
    if (P.col && hoog) {   // fijn rib in de wol
      let rb = ''; const bb = h.omhulsel(d);
      for (let x = bb[0]; x < bb[2]; x += 2.2) rb += 'M' + h.r1(x) + ' ' + h.r1(bb[1]) + 'L' + h.r1(x) + ' ' + h.r1(bb[3]);
      inn.unshift(h.S(rb, T.s, 0.4, 0.28));
    }
    if (P.buidel && voor) {   // buidelzak met schuine openingen
      const a = op(A, 6.1, -0.6), b = op(A, 6.1, 0.6), zl = kanten[-1][kanten[-1].length - 1], zr = kanten[1][kanten[1].length - 1];
      const bl = lerpP(zl, zr, 0.15), br = lerpP(zl, zr, 0.85);
      const zak = h.glad([hard(a), hard(b), hard(add(br, 0, -4.2)), hard(add(bl, 0, -4.2))], true);
      inn.push(h.F(zak, T.h, 0.12), h.S(zak, T.d, 0.8, 0.55));
      inn.push(h.S(h.glad([a, add(lerpP(a, bl, 0.65), -2, 0)]), T.d, 1.3, 0.65), h.S(h.glad([b, add(lerpP(b, br, 0.65), 2, 0)]), T.d, 1.3, 0.75));
      if (mid) inn.push(h.S(h.glad([add(a, 2, 1.5), add(lerpP(a, b, 0.5), 0, 2.5), add(b, -2, 1.5)]), T.s, 0.8, 0.45));
    }
    if (P.rits) {
      if (voor) inn.push(...rits(h, [add(A.hals, 0, -3), op(A, 4, 0), op(A, 7.2, 0), add(lerpP(kanten[-1][kanten[-1].length - 1], kanten[1][kanten[1].length - 1], 0.5), 0, 1)], T, lod));
      if (zij) inn.push(...rits(h, [add(A.hals, 0.5, -4), op(A, 4, 0.95), op(A, 7.2, 0.97), add(kanten[1][kanten[1].length - 1], -0.6, 0)], T, lod));
      if (mid && kant !== 'zij') for (const s of [-1, 1]) inn.push(h.S(h.glad([op(A, 0.6, s * 0.95), op(A, 2.4, s * 0.92), op(A, 3.3, s * 1)]), stuk.c2 ? stuk.c2.c : '#f2f0ea', 0.9, 0.9));   // bies op de schouder
    }
    if (kant === 'achter' && P.boord && mid) inn.push(h.S(h.glad([op(A, 2.2, -0.9), op(A, 2.35, 0), op(A, 2.2, 0.9)]), T.d, 0.7, 0.4));
    if (zij && mid) inn.push(h.S(h.glad([op(A, 3.2, -0.05), op(A, 5, -0.08), op(A, 7, -0.05), add(op(A, 7, -0.05), 0, P.zoom)]), T.d, 0.7, 0.5));
    const L = licht(m, { sx: 6.5, sy: 2.2, hx: 1.8, hy: 1.2, rw: 1.5 });
    V.vorm('bovenlijf', d, T, { sx: L.sx, sy: L.sy, hx: L.hx, hy: L.hy, rw: L.rw, in: inn });

    if (P.kraag) K.kraag(V, A, h, stuk.id === 'kampioen' && C2 ? C2 : T, P.kraag, lod);
    if (P.col) col(V, A, h, T, lod);
    if (P.capuchon) capuchon(V, A, h, T, lod, !!c.capuchon, stuk);
    const strepen = P.strepen ? (stuk.c2 ? stuk.c2.c : h.L_van(stuk.c.c) > 0.6 ? '#1c1c1f' : '#f2f0ea') : null;
    for (const sg of [-1, 1]) mouw(V, A, A.arm[sg], { tot: 2.05, ruim: P.ruim * 0.75, T, laag: 'mouwen', soort: 'lang', mat: m, boord: P.boord, stuk, strepen, plooien: P.plooien }, h);
  }

  // Col: een buis om de nek met twee omslagranden.
  function col(V, A, h, T, lod) {
    const nl = A.romp[0].l, nr = A.romp[0].r, top = Math.min(nl[1], nr[1]) - 12;
    const kant = A.kant;
    const pts = kant === 'zij'
      ? [hard([nl[0] - 2.2, top + 1]), hard([nr[0] + 1.4, top - 1]), [nr[0] + 2.6, A.hals[1] - 4], hard([A.hals[0] + 2.2, A.hals[1] + 1]), hard([nl[0] - 3.6, nl[1] + 2])]
      : [hard([nl[0] - 1.2, top + 2]), [lerp(nl[0], nr[0], 0.5), top + (kant === 'voor' ? 3 : 1)], hard([nr[0] + 1.2, top + 2]), [nr[0] + 2.8, nr[1] - 2], hard([nr[0] + 3.4, nr[1] + 2.6]),
        [lerp(nl[0], nr[0], 0.5), A.hals[1] + 2.2], hard([nl[0] - 3.4, nl[1] + 2.6]), [nl[0] - 2.8, nl[1] - 2]];
    const d = h.glad(pts, true), inn = [];
    const y1 = (nl[1] + nr[1]) / 2 - 5;
    inn.push(h.S(h.glad([[nl[0] - 3, y1], [lerp(nl[0], nr[0], 0.5), y1 + (kant === 'voor' ? 2 : 0.5)], [nr[0] + 3, y1]]), T.d, 1, 0.6));
    if (lod >= 1) inn.push(h.S(h.glad([[nl[0] - 3, y1 + 1.4], [lerp(nl[0], nr[0], 0.5), y1 + (kant === 'voor' ? 3.4 : 2)], [nr[0] + 3, y1 + 1.4]]), T.h, 0.7, 0.4));
    if (lod >= 2) { let rb = ''; for (let x = nl[0] - 3; x < nr[0] + 3; x += 2.2) rb += 'M' + h.r1(x) + ' ' + h.r1(top) + 'L' + h.r1(x) + ' ' + h.r1(A.hals[1] + 2); inn.unshift(h.S(rb, T.s, 0.45, 0.35)); }
    V.vorm('kraag', d, T, { sx: 2.6, sy: 1, hx: 1, hy: 0.6, rw: 0.9, lw: 1.3, in: inn });
  }

  // Capuchon: af (op de rug, achter de nek) of op (om het hoofd, het gezicht vrij).
  function capuchon(V, A, h, T, lod, opHoofd, stuk) {
    const kant = A.kant, nl = A.romp[0].l, nr = A.romp[0].r, mid = lod >= 1;
    const tl = op(A, 1, -1), tr = op(A, 1, 1);
    if (opHoofd) {
      const hd = A.hoofd, c = hd.c;
      const buiten = kant === 'zij'
        ? h.glad([[c[0] - hd.rx - 6, c[1] + 4], [c[0] - hd.rx - 4, c[1] - hd.ry + 2], [c[0] + 2, c[1] - hd.ry - 6], [c[0] + hd.rx - 2, c[1] - hd.ry + 4], [c[0] + hd.rx - 4, c[1] + 6], [nr[0] + 3, nr[1] - 2], [nl[0] - 6, nl[1] + 2]], true)
        : h.glad([[c[0], c[1] - hd.ry - 6], [c[0] + hd.rx + 6, c[1] - hd.ry * 0.4], [c[0] + hd.rx + 5, c[1] + hd.ry * 0.6], hard([tr[0] - 2, tr[1] + 2]), hard([tl[0] + 2, tl[1] + 2]), [c[0] - hd.rx - 5, c[1] + hd.ry * 0.6], [c[0] - hd.rx - 6, c[1] - hd.ry * 0.4]], true);
      V.vorm('hoed-achter', buiten, T, { sx: 5, sy: 2, hx: 1.4, hy: 1, rw: 1.2, in: [h.F(h.ellips(c[0] + 4, c[1] + 2, hd.rx, hd.ry), T.d, 0.4)] });
      if (kant === 'voor') {     // rand om het gezicht
        const rand = h.ellips(c[0], c[1] - 1, hd.rx + 4.6, hd.ry + 4.2) + ellipsTegen(h, c[0], c[1] + 2.5, hd.rx - 0.6, hd.ry - 1);
        V.vorm('hoofddeksel', rand, T, { sx: 2.4, sy: 1.4, hx: 1, hy: 0.8, rw: 1, in: mid ? [h.S(ellipsTegen(h, c[0], c[1] + 2.5, hd.rx + 0.6, hd.ry + 0.2), T.d, 1.2, 0.6)] : [], lijnD: h.ellips(c[0], c[1] - 1, hd.rx + 4.6, hd.ry + 4.2) });
      } else if (kant === 'achter') {
        V.vorm('hoofddeksel', h.glad([[c[0], c[1] - hd.ry - 5], [c[0] + hd.rx + 5, c[1] - hd.ry * 0.4], [c[0] + hd.rx + 4, c[1] + hd.ry * 0.7], [c[0], c[1] + hd.ry + 6], [c[0] - hd.rx - 4, c[1] + hd.ry * 0.7], [c[0] - hd.rx - 5, c[1] - hd.ry * 0.4]], true), T,
          { sx: 4, sy: 2, hx: 1.4, hy: 1, rw: 1.2, in: [h.S(h.glad([[c[0], c[1] - hd.ry - 4], [c[0] + 0.5, c[1]], [c[0], c[1] + hd.ry + 4]]), T.d, 0.9, 0.55)] });
      } else {
        V.vorm('hoofddeksel', h.glad([[c[0] - hd.rx - 5, c[1] + 6], [c[0] - hd.rx - 4, c[1] - hd.ry + 2], [c[0] + 2, c[1] - hd.ry - 5], [c[0] + hd.rx - 3, c[1] - hd.ry + 5], [c[0] + hd.rx - 6, c[1] - 2], [c[0] - 4, c[1] - 6], [c[0] - 8, c[1] + 10]], true), T,
          { sx: 4, sy: 2, hx: 1.4, hy: 1, rw: 1.2, in: [h.S(h.glad([[c[0] + hd.rx - 5, c[1] - hd.ry + 5], [c[0] + hd.rx - 7, c[1] - 1]]), T.d, 1.2, 0.6)] });
      }
      return;
    }
    if (kant === 'voor') {
      // achter de nek opgebold, aan de voorkant twee randen langs de hals met koorden
      V.vorm('kraag-achter', h.glad([hard(add(tl, 3, 2)), [nl[0] - 4, nl[1] - 12], [lerp(nl[0], nr[0], 0.5), nl[1] - 15], [nr[0] + 4, nr[1] - 12], hard(add(tr, -3, 2))], true), T, { sx: 3, sy: 1, hx: 1, hy: 0.8, rw: 1, in: [h.F(h.ellips(lerp(nl[0], nr[0], 0.5), nl[1] - 6, (nr[0] - nl[0]) * 0.6, 7), T.d, 0.55)] });
      for (const s of [-1, 1]) {
        const n = s < 0 ? nl : nr, t = s < 0 ? tl : tr;
        const r = h.glad([hard([n[0] + s * 0.5, n[1] - 4]), [n[0] + s * 5, n[1] - 3], [lerp(n[0], t[0], 0.6), t[1] + 1], hard([A.hals[0] + s * 2.6, A.hals[1] + 7]), [A.hals[0] + s * 1.2, A.hals[1] + 2], [n[0] - s * 0.5, n[1]]], true);
        V.vorm('bovenlijf', r, T, { sx: 1.8, sy: 1, hx: 0.9, hy: 0.6, rw: s > 0 ? 0.9 : 0, lw: 1.3, in: [h.S(h.glad([[n[0] + s * 1.6, n[1] - 2], [A.hals[0] + s * 2.4, A.hals[1] + 4]]), T.s, 0.9, 0.5)] });
      }
      if (mid) for (const s of [-1, 1]) {
        const a = add(A.hals, s * 2.2, 5), b = add(a, s * 0.6 + 0.4, 13);
        V.lijn('bovenlijf', h.glad([a, add(lerpP(a, b, 0.5), s * 0.4, 0), b]), '#ecebe6', 0.9, 0.95);
        V.vlak('bovenlijf', h.ellips(b[0], b[1] + 1, 0.7, 1.3), '#b9bdc4', 1);
      }
    } else if (kant === 'achter') {
      const m0 = lerpP(nl, nr, 0.5), br = (tr[0] - tl[0]) * 0.36;
      const d = h.glad([hard(add(nl, -3, -4)), hard(add(nr, 3, -4)), [m0[0] + br, m0[1] + 8], [m0[0] + br * 0.8, m0[1] + 26], [m0[0], m0[1] + 31], [m0[0] - br * 0.8, m0[1] + 26], [m0[0] - br, m0[1] + 8]], true);
      V.vorm('kraag', d, T, { sx: 3.5, sy: 1.6, hx: 1.2, hy: 0.8, rw: 1.2, in: [h.S(h.glad([add(m0, 0, 2), add(m0, 0.6, 16), add(m0, 0, 30)]), T.d, 0.9, 0.6), h.F(h.ellips(m0[0] - br * 0.35, m0[1] + 12, br * 0.35, 8), T.h, 0.3), h.F(h.glad([add(nl, -2, -3), add(nr, 2, -3), add(m0, 0, 6)], true), T.d, 0.45)] });
    } else {
      const d = h.glad([hard(add(nl, 2, -6)), [nl[0] - 6, nl[1] - 2], [nl[0] - 9, nl[1] + 8], [nl[0] - 6, nl[1] + 20], [nl[0] + 1, nl[1] + 16], hard([A.hals[0] - 2, A.hals[1] + 2])], true);
      V.vorm('kraag', d, T, { sx: 3, sy: 1.4, hx: 1.2, hy: 0.8, rw: 0.8, in: [h.S(h.glad([add(nl, -1, -3), add(nl, -5, 8), add(nl, -2, 15)]), T.d, 0.9, 0.55)] });
    }
  }
  K.capuchon = capuchon;

  // Foute kersttrui: band over de borst met zigzag en motieven in de tweede kleur.
  function kerstband(h, A, stuk, T, lod) {
    const c2 = stuk.c2 ? stuk.c2.c : '#f2f0ea', c3 = '#f2f0ea', uit = [];
    const y0 = 3.7, y1 = 5.3;
    let zz = '';
    for (const t of [y0, y1]) {
      const n = 14;
      for (let i = 0; i <= n; i++) { const p = op(A, t + (i % 2 ? 0.12 : 0), -1.3 + 2.6 * i / n); zz += (i ? 'L' : 'M') + h.r1(p[0]) + ' ' + h.r1(p[1]); }
    }
    uit.push(h.S(zz, c3, 1.2, 0.9));
    let mot = '';
    for (let i = 0; i < 5; i++) {
      const p = op(A, (y0 + y1) / 2 + 0.06, -0.8 + 0.4 * i), s = lod >= 2 ? 3 : 3.6;
      if (stuk.pat === 'boom') mot += 'M' + h.r1(p[0]) + ' ' + h.r1(p[1] - s * 1.4) + 'L' + h.r1(p[0] + s) + ' ' + h.r1(p[1] + s) + 'L' + h.r1(p[0] - s) + ' ' + h.r1(p[1] + s) + 'Z';
      else if (stuk.pat === 'rendier') mot += h.glad([[p[0] - s, p[1]], [p[0] + s * 0.6, p[1] - s * 0.2], [p[0] + s * 1.1, p[1] - s * 1.3], [p[0] + s * 1.4, p[1] - s * 0.1], [p[0] + s * 0.8, p[1] + s * 1.2, 1], [p[0] + s * 0.4, p[1] + s * 0.4], [p[0] - s * 0.6, p[1] + s * 0.4], [p[0] - s * 0.9, p[1] + s * 1.2, 1]], true);
      else mot += h.ellips(p[0], p[1], s * 0.7, s * 0.7);
    }
    uit.push(h.F(mot, stuk.pat === 'lampjes' ? '#e9c46a' : c2 === T.b ? c3 : c2, 0.95));
    if (stuk.pat === 'lampjes' || stuk.pat === 'sneeuw') {
      let st = '';
      for (let i = 0; i < 18; i++) { const p = op(A, 2 + 5 * h.ruis(i, 2), -1 + 2 * h.ruis(i, 9)); st += h.ellips(p[0], p[1], 0.6, 0.6); }
      uit.push(h.F(st, stuk.pat === 'lampjes' ? '#d1453b' : c3, 0.85));
    }
    return uit;
  }

  Snit.zet('trui', { snitten: Object.keys(P_TRUI), teken: trui, P: P_TRUI });
  if (NODE) module.exports = { teken: trui, P: P_TRUI };
}(typeof globalThis !== 'undefined' ? globalThis : this));
