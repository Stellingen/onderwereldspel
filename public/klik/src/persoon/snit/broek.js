/* Persoon: snitfamilie broek (M3-K deel A). Snitten: jeans, jogging, cargo, kort, pantalon, skinny, legging, wijd.
 * Voor, zij en achter, ook in loop- en renhoudingen: elke pijp is een buis langs heup, knie en enkel (het verste been eerst),
 * daarover het zitvlak met band, gulp en zakken. Alles aan de ankers; gedeelde hulp uit shirt.js (Snit.kleding).
 */
(function (wortel) {
  'use strict';
  const NODE = typeof module === 'object' && module && module.exports;
  const Snit = NODE ? require('./register.js') : wortel.OW.Persoon.Snit;
  if (NODE) require('./shirt.js');
  const K = Snit.kleding;
  const { op, beenHalf, beenOp, buisZijden, langs, lerp, lerpP, add, hard, tonen, licht, patroon, mat } = K;

  // ruim: ruimte bij heup en dij; pijp: extra halve breedte onderaan (+ wijd, − smal); top: niveau van de band (6 taille, 7 heup);
  // eind: lengte langs het been (2 = enkel)
  const P_BROEK = {
    jeans: { ruim: 1.4, pijp: 1.4, top: 6.85, eind: 2.08, gulp: true, zakken: 'jeans', lussen: true },
    jogging: { ruim: 2.8, pijp: -0.4, top: 6.7, eind: 2.02, boord: true, koord: true },
    cargo: { ruim: 2.6, pijp: 2.2, top: 6.85, eind: 2.08, gulp: true, zakken: 'schuin', cargo: true, lussen: true },
    kort: { ruim: 3.2, pijp: 3, top: 6.75, eind: 0.5, koord: true, kort: true },
    pantalon: { ruim: 1.9, pijp: 2.2, top: 6.8, eind: 2.1, gulp: true, zakken: 'schuin', vouw: true, riem: true },
    skinny: { ruim: 0.5, pijp: 0.2, top: 6.85, eind: 2.04, gulp: true, zakken: 'jeans' },
    legging: { ruim: 0, pijp: 0, top: 6.55, eind: 2.02, glad: true },
    wijd: { ruim: 3.2, pijp: 9, top: 6.25, eind: 2.12, gulp: true, vouw: true, zakken: 'schuin', wijd: true },
  };

  function profiel(A, P) {
    const ts = [0, 0.3, 0.8, 1, 1.3, 1.75];
    const uit = [];
    for (const t of ts.filter((t) => t < P.eind)) uit.push(op1(A, P, t));
    uit.push(op1(A, P, P.eind));
    return uit;
  }
  function op1(A, P, t) {
    const w = beenHalf(A, t), f = t <= 0.3 ? 1 : t <= 1 ? 0.8 : 0.65;
    let e = P.ruim * f + (t > 0.3 ? P.pijp * Math.min(1, (t - 0.3) / 1.4) : 0);
    // een gewone pijp valt recht van knie naar enkel (geen kuit-taille)
    if (!P.glad && !P.boord && t > 1) e = Math.max(e, beenHalf(A, 1) + P.ruim * 0.6 - w + (t - 1) * P.pijp * 0.6);
    if (P.wijd && t > 0.3) e = Math.max(e, 13.5 - w + (t - 0.3) * 2.6);
    if (P.boord && t > 1.85) e = 0.6;
    return [t, w + e + (t === 0 ? 0.8 : 0), w * 0.94 + e * 0.85];
  }

  // Zijde van de buis op het scherm (buitenkant): voor en achter de kant van het been, opzij altijd de rug (links).
  const zijdeVan = (A, sg) => (A.kant === 'zij' ? -1 : sg);

  function broek(V, A, stuk, c) {
    const h = K.hulp(c), lod = V.lod, mid = lod >= 1, hoog = lod >= 2, kant = A.kant, zij = kant === 'zij';
    const P = Object.assign({}, P_BROEK[stuk.snit], stuk.P || {});   // stuk.P: overall en regenpak geven eigen maten
    const m = stuk.snit === 'jeans' ? 'denim' : mat(stuk), T = tonen(h, stuk.c.c, m);
    if (P.kort) K.huidBeen(V, A, c, 0.35);
    const ingestopt = K.ingestopt(c);
    const tl = op(A, P.top, -1), tr = op(A, P.top, 1);
    const eL = (s) => s * (P.ruim * 0.6 + 0.8);
    const prof = profiel(A, P), n = prof.length;
    const pijpen = {};
    // verste been eerst (opzij: het verre been op een eigen laag achter de romp)
    const volg = [-1, 1].sort((a, b) => (A.been[a].d || 0) - (A.been[b].d || 0) || (zij ? a - b : 0));
    for (const sg of volg) {
      const b = A.been[sg], J = [b.heup, b.knie, b.enkel, add(b.enkel, (b.enkel[0] - b.knie[0]) * 0.6, (b.enkel[1] - b.knie[1]) * 0.6)];
      const zijde = zijdeVan(A, sg), z2 = buisZijden(h, J, prof, zijde);
      pijpen[sg] = { J, z2, zijde, b };
      const AA = z2.A, B = z2.B;
      const pts = AA.slice(0, -1).concat([hard(AA[n - 1]), hard(B[n - 1])], B.slice(0, -1).reverse());
      const d = h.glad(pts, true);
      const lijnD = h.glad(AA.concat([B[n - 1]]), false) + h.glad(B.slice(1).reverse(), false);
      const inn = patroon(h, stuk, T, d, lod, { zaad: sg + 7 });
      if (m === 'denim' && hoog) inn.unshift(keper(h, d, T));
      pijpDetail(h, A, P, stuk, T, m, inn, pijpen[sg], prof, lod);
      const Tl = b.ver && h.ver ? h.ver(T) : T;
      const L = licht(m, { sx: 3.6, sy: 1.2, hx: 1.2, hy: 0.6, rw: zijde > 0 || zij ? 1.3 : 0.4 });
      V.vorm(b.ver ? 'broek-ver' : 'broek', d, Tl, { sx: L.sx, sy: L.sy, hx: L.hx, hy: L.hy, rw: L.rw, lijnD, in: inn });
    }

    /* zitvlak: band tot onder het kruis, over de bovenkant van beide pijpen */
    const e = (sg, s) => { const p = pijpen[sg], q = buisZijden(h, p.J, [op1(A, P, s)], p.zijde); return { A: q.A[0], B: q.B[0] }; };
    let pts;
    if (!zij) {
      const sl = A.been[-1], sr = A.been[1];
      const l3 = e(-1, Math.min(0.32, P.eind)), r3 = e(1, Math.min(0.32, P.eind));
      const kr = add(A.kruis, 0, 3.5);
      pts = [hard(add(tl, eL(-1), 0)), add(op(A, 7, -1), -P.ruim * 0.75 - 1, 0), l3.A, [lerp(l3.B[0], kr[0], 0.45), lerp(l3.B[1], kr[1], 0.6) + 1.5], kr,
        [lerp(r3.B[0], kr[0], 0.45), lerp(r3.B[1], kr[1], 0.6) + 1.5], r3.A, add(op(A, 7, 1), P.ruim * 0.75 + 1, 0), hard(add(tr, eL(1), 0)), lerpP(tl, tr, 0.5)];
      void sl; void sr;
    } else {
      const n3 = e(1, Math.min(0.34, P.eind));
      pts = [hard(add(tl, -P.ruim * 0.4 - 0.8, 0)), add(op(A, 7.2, -1), -P.ruim * 0.5 - 1.2, 2), n3.A, n3.B, add(op(A, 7.2, 1), P.ruim * 0.5 + 0.8, 0), hard(add(tr, P.ruim * 0.4 + 0.8, 0))];
    }
    const d = h.glad(pts, true);
    const inn = patroon(h, stuk, T, d, lod, { zaad: 3 });
    if (m === 'denim' && hoog) inn.unshift(keper(h, d, T));
    if (m === 'fluweel' && mid) inn.push(h.F(h.ellips(...op(A, 7.3, 0), 14, 10), T.d, 0.2));
    // slagschaduw van het bovenstuk, kruisschaduw en plooien die naar het kruis trekken
    if (!ingestopt) inn.push(h.F(h.glad([op(A, P.top - 0.1, -1.3), op(A, P.top - 0.1, 1.3), add(op(A, P.top, 1.3), 0, 7), add(op(A, P.top, 0), 0, 8.5), add(op(A, P.top, -1.3), 0, 6)], true), T.d, 0.4));
    if (!zij) {
      const kr = A.kruis;
      inn.push(h.F(h.glad([add(kr, -3, -2), add(kr, 0, 3), add(kr, 3, -2), add(kr, 0.6, 7)], true), T.d, 0.45));
      if (!P.kort && !P.glad) for (const s of [-1, 1]) inn.push(h.S(h.glad([add(kr, s * 2, 0), add(kr, s * 6, 5), add(kr, s * 8, 10)]), T.s, 0.9, 0.5));
    }
    /* band, gulp en zakken */
    const bandH = P.koord || P.glad ? 4.6 : 4;
    const bl = add(tl, zij ? -P.ruim * 0.4 - 0.8 : eL(-1), 0), br = add(tr, zij ? P.ruim * 0.4 + 0.8 : eL(1), 0);
    const band = h.pad().M(bl[0], bl[1]).L(br[0], br[1]).L(br[0], br[1] + bandH).L(bl[0], bl[1] + bandH).Z().d;
    inn.push(h.F(band, T.s, 0.45), h.S(h.pad().M(bl[0], bl[1] + bandH).L(br[0], br[1] + bandH).d, T.d, 0.8, 0.6));
    if (P.koord && kant === 'voor' && mid) {
      const m0 = lerpP(tl, tr, 0.5);
      inn.push(h.S(h.glad([add(m0, -1.4, 2), add(m0, -2.2, 9), add(m0, -1.4, 13)]), '#ecebe6', 0.8, 0.9), h.S(h.glad([add(m0, 1.4, 2), add(m0, 2.6, 8), add(m0, 2, 12)]), '#ecebe6', 0.8, 0.9));
    }
    if ((P.koord || P.glad) && mid) for (let i = 0; i < 9; i++) { const p = lerpP(bl, br, (i + 0.5) / 9); inn.push(h.S(h.glad([add(p, 0, 0.6), add(p, 0.4, bandH - 0.6)]), T.d, 0.5, 0.35)); }
    if (P.lussen && mid && !ingestopt) for (const f of zij ? [0.3, 0.7] : [0.12, 0.38, 0.62, 0.88]) { const p = lerpP(bl, br, f); inn.push(h.S(h.glad([add(p, 0, -0.4), add(p, 0, bandH + 0.6)]), T.d, 1, 0.55)); }
    if (P.gulp && kant === 'voor') {
      const m0 = lerpP(tl, tr, 0.5), kr = A.kruis;
      inn.push(h.S(h.pad().M(m0[0] + 1.4, m0[1] + bandH).L(m0[0] + 1.6, kr[1] - 6).Q(m0[0] + 1.4, kr[1] - 2, kr[0] - 2.6, kr[1] - 3).d, T.d, 0.9, 0.65));
      if (m === 'denim' && hoog) inn.push(h.S(h.pad().M(m0[0] + 3.6, m0[1] + bandH).L(m0[0] + 3.6, kr[1] - 6).Q(m0[0] + 3, kr[1] - 0.6, kr[0] - 1.6, kr[1] - 1).d, (T.st || T.h), 0.45, 0.6));
      if (m === 'denim' && mid) inn.push(h.F(h.ellips(m0[0], m0[1] + bandH / 2, 1.1, 1.1), '#b08a3a', 0.95));
    }
    if (P.zakken && kant === 'voor') {
      for (const s of [-1, 1]) {
        const a = add(s < 0 ? tl : tr, -s * 1.5, bandH), z = op(A, 7.6, s * 0.98);
        if (P.zakken === 'jeans') {
          inn.push(h.S(h.glad([a, [lerp(a[0], z[0], 0.2) - s * 4, a[1] + 4], [z[0] + s * 0.5, z[1] + 1]]), T.d, 0.9, 0.7));
          if (hoog) inn.push(h.S(h.glad([add(a, -s * 1.2, 0), [lerp(a[0], z[0], 0.2) - s * 5.2, a[1] + 5.2], [z[0] + s * 0.3, z[1] + 2.4]]), (T.st || T.h), 0.45, 0.6));
        } else inn.push(h.S(h.glad([add(a, -s * 1, 0), add(z, s * 0.2, 4)]), T.d, 0.9, 0.65));
      }
    }
    if (kant === 'achter') {
      const m0 = lerpP(tl, tr, 0.5);
      inn.push(h.S(h.glad([add(m0, 0, bandH), add(A.kruis, 0, -6), add(A.kruis, 0, 3)]), T.d, 0.9, 0.6));
      inn.push(h.F(h.ellips(...add(op(A, 7.6, -0.45), 0, 4), 8, 6), T.h, 0.25));
      for (const s of [-1, 1]) inn.push(h.S(h.glad([add(op(A, 7.3, s * 0.95), 0, 6), add(A.kruis, s * 4, 3), add(A.kruis, 0, 2)]), T.s, 1, s > 0 ? 0.55 : 0.45));
      if (mid && !P.glad && !P.koord) for (const s of [-1, 1]) {
        const p = add(op(A, 7.3, s * 0.48), 0, 1);
        if (P.zakken === 'jeans') {
          const zd = h.glad([hard(add(p, -5, 0)), hard(add(p, 5, 0)), hard(add(p, 4.5, 8)), hard(add(p, 0, 10.5)), hard(add(p, -4.5, 8))], true);
          inn.push(h.S(zd, T.d, 0.8, 0.65));
          if (hoog) inn.push(h.S(h.glad([add(p, -2.5, 3), add(p, 0, 5), add(p, 2.5, 3)]), (T.st || T.h), 0.5, 0.7), h.S(h.glad([add(p, -2.5, 4.6), add(p, 0, 6.6), add(p, 2.5, 4.6)]), (T.st || T.h), 0.5, 0.7));
        } else inn.push(h.S(h.glad([add(p, -4.5, 1), add(p, 4.5, 1)]), T.d, 1, 0.65));
      }
    }
    if (zij && mid) {
      inn.push(h.F(h.ellips(...add(op(A, 7.5, -0.7), 0, 2), 5, 7), T.h, 0.22));
      if (P.zakken && !P.glad) inn.push(h.S(h.glad([add(op(A, P.top, 0.55), 0, bandH), add(op(A, 7.5, 0.88), 0, 3)]), T.d, 0.8, 0.55));
    }
    const L = licht(m, { sx: 4.5, sy: 1.4, hx: 1.4, hy: 0.8, rw: 1.2 });
    const lijnD = zij ? h.glad(pts.slice(0, 3), false) + h.glad(pts.slice(3), false) : h.glad(pts.slice(0, 3), false) + h.glad(pts.slice(6, 9), false);
    V.vorm('broek', d, T, { sx: L.sx, sy: L.sy, hx: L.hx, hy: L.hy, rw: L.rw, lijnD, in: inn });
    if (P.riem || ingestopt) riem(V, A, h, bl, br, ingestopt);
  }

  function keper(h, d, T) {      // denim: diagonaal keperweefsel als één pad
    let dn = ''; const bb = h.omhulsel(d);
    for (let x0 = bb[0] - (bb[3] - bb[1]) * 0.7; x0 < bb[2]; x0 += 2.6) dn += 'M' + h.r1(x0) + ' ' + h.r1(bb[3]) + 'L' + h.r1(x0 + (bb[3] - bb[1]) * 0.7) + ' ' + h.r1(bb[1]);
    return h.S(dn, T.h, 0.45, 0.13);
  }

  // Plooien, naden en afwerking van één pijp.
  function pijpDetail(h, A, P, stuk, T, m, inn, p, prof, lod) {
    const mid = lod >= 1, hoog = lod >= 2, kant = A.kant, zij = kant === 'zij', { J, z2, zijde, b } = p, n = prof.length;
    const zs = zijde;
    const dwars = (q, w0, w1, dy) => [[q.x - q.uy * zs * -w0, q.y + q.ux * zs * -w0 + (dy || 0)], [q.x, q.y + 1.2 + (dy || 0)], [q.x - q.uy * zs * w1, q.y + q.ux * zs * w1 + (dy || 0)]];
    const kn = langs(h, J, 1);
    const hp = b.heup, en = b.enkel, kp = b.knie;
    const buig = Math.abs(Math.atan2(kp[0] - hp[0], kp[1] - hp[1]) - Math.atan2(en[0] - kp[0], en[1] - kp[1]));
    if (!P.kort) {
      if (kant === 'achter') {
        inn.push(h.S(h.glad(dwars(kn, 5, 5, 1.5)), T.s, 1.1, 0.6));
        if (mid) inn.push(h.S(h.glad(dwars(langs(h, J, 1.08), 4, 4, 1)), T.s, 0.9, 0.45));
      } else {
        inn.push(h.S(h.glad(dwars(kn, 5, 4.5)), T.s, 1, 0.55 + Math.min(0.3, buig)));
        if (mid) inn.push(h.S(h.glad(dwars(langs(h, J, 0.92), 4, 3.5, -2)), T.h, 0.8, 0.35));
        if (buig > 0.35 && mid) inn.push(h.S(h.glad(dwars(langs(h, J, 1.12), 5, 5)), T.s, 1, 0.6));
      }
      if (!P.glad) {
        // trekplooi aan de binnenkant van de dij
        const d1 = langs(h, J, 0.25), d2 = langs(h, J, 0.6);
        inn.push(h.S(h.glad([[d1.x + d1.uy * zs * 6, d1.y - d1.ux * zs * 6], [d2.x + d2.uy * zs * 2, d2.y]]), T.s, 0.9, 0.4));
      }
    }
    // licht op de dij en het scheenbeen aan de lichtkant
    const d1 = langs(h, J, 0.45); inn.push(h.F(h.ellips(d1.x - 3, d1.y, 3.6, 12), T.h, zs < 0 || zij ? 0.32 : 0.16));
    const AA = z2.A, B = z2.B;
    if (!P.kort && !P.boord) {        // ophoping op de schoen
      const o1 = langs(h, J, P.eind - 0.2), o2 = langs(h, J, P.eind - 0.1);
      inn.push(h.S(h.glad(dwars(o1, 4.5, 4.5)), T.s, 0.9, 0.55));
      if (mid && !P.glad) inn.push(h.S(h.glad(dwars(o2, 5, 4)), T.s, 0.8, 0.5));
      inn.push(h.S(h.glad([AA[n - 1], [lerp(AA[n - 1][0], B[n - 1][0], 0.5), lerp(AA[n - 1][1], B[n - 1][1], 0.5) - 1.5], B[n - 1]].map((q) => add(q, 0, -1.6))), T.d, 0.8, 0.5));
    }
    if (P.boord) {
      const z1 = AA[n - 2], zb = B[n - 2], z1e = AA[n - 1], zbe = B[n - 1];
      inn.push(h.S(h.glad([z1, zb]), T.d, 1.1, 0.7));
      if (mid) for (let i = 0; i < 4; i++) { const q = lerpP(z1, zb, 0.15 + i * 0.23), r = lerpP(z1e, zbe, 0.15 + i * 0.23); inn.push(h.S(h.glad([q, r]), T.s, 0.5, 0.5)); }
      if (mid) inn.push(h.S(h.glad([add(z1, 0, -4), lerpP(z1, zb, 0.5), add(zb, 0, -3)]), T.s, 0.9, 0.5));   // opbollen boven de boord
    }
    if (P.kort) {
      const z1 = AA[n - 1], zb = B[n - 1];
      inn.push(h.S(h.glad([add(z1, 0, -2), add(zb, 0, -2)]), T.d, 0.8, 0.5));
      if (mid) inn.push(h.S(h.glad([AA[0], lerpP(AA[0], z1, 0.6), add(z1, 0, -0.5)].map((q) => add(q, -zs * 1.4, 0))), stuk.c.id === 'wit' ? '#1c1c1f' : '#f2f0ea', 1.4, 0.85));
    }
    // naad langs de buitenkant (denim een tint lichter) en de vouw langs de voorkant
    if (mid && !P.glad && !zij) inn.push(h.S(h.glad(AA.slice(0, n - 1).map((q) => add(q, -zs * 1.3, 0))), m === 'denim' ? T.h : T.d, 0.6, m === 'denim' ? 0.55 : 0.4));
    if (mid && !P.glad && zij) inn.push(h.S(h.glad(AA.slice(0, n - 1).map((q, i) => lerpP(q, B[i], 0.5))), m === 'denim' ? T.h : T.d, 0.6, 0.45));
    if (P.vouw && kant !== 'achter') inn.push(h.S(h.glad(zij ? B.slice(1, n - 1).map((q) => add(q, -1.4, 0)) : [add(langs(h, J, 0.1), 0, 0), kp, langs(h, J, P.eind - 0.05)].map((q) => (q.x != null ? [q.x, q.y] : q))), T.h, 0.8, 0.45));
    if (m === 'denim') {      // slijt op dij en knie
      inn.push(h.F(h.ellips(kn.x - 1.5, kn.y - 4, 4, 9), T.h, 0.22));
      if (mid) inn.push(h.F(h.ellips(hp[0] - 1, hp[1] + 14, 4.5, 10), T.h, 0.16));
    }
    if (m === 'leer' && mid) {
      inn.push(h.S(h.glad([add(hp, -zs * 2 - 2, 10), add(lerpP(hp, kp, 0.6), -zs * 2.5 - 2, 0)]), T.gl, 1.4, 0.55));
      inn.push(h.S(h.glad([add(kp, -zs * 2 - 2, 8), add(lerpP(kp, en, 0.45), -zs * 2.2 - 2, 0)]), T.gl, 1.1, 0.45));
    }
    if ((m === 'stretch' || m === 'nylon' || m === 'zijde' || m === 'rubber') && mid) inn.push(h.S(h.glad([add(hp, -zs * 2.5 - 1.5, 8), add(kp, -zs * 2.6 - 1.5, -4), add(lerpP(kp, en, 0.5), -zs * 2 - 1.5, 0)]), T.gl || T.h, m === 'zijde' ? 2.2 : 1.2, 0.35));
    if (P.cargo && kant !== 'achter' && mid) {   // zak op de dij met klep
      const q = langs(h, J, 0.48), w = 6.5, hz = 9;
      const pp = zij ? [q.x, q.y] : [q.x - q.uy * zs * -4, q.y];
      const zd = h.pad().M(pp[0] - w / 2, pp[1]).L(pp[0] + w / 2, pp[1]).L(pp[0] + w / 2 + 0.4, pp[1] + hz).L(pp[0] - w / 2 - 0.4, pp[1] + hz).Z().d;
      inn.push(h.F(zd, T.s, 0.35), h.S(zd, T.d, 0.7, 0.65), h.F(h.pad().M(pp[0] - w / 2 - 0.4, pp[1] - 0.5).L(pp[0] + w / 2 + 0.4, pp[1] - 0.5).L(pp[0] + w / 2 + 0.4, pp[1] + 2.6).L(pp[0] - w / 2 - 0.4, pp[1] + 2.6).Z().d, T.s, 0.7));
      if (hoog) inn.push(h.S(h.glad([[pp[0] - w / 2 + 0.6, pp[1] + 2.6], [pp[0] + w / 2 - 0.6, pp[1] + 2.6]]), T.d, 0.5, 0.7, { dash: [0.6, 0.6] }));
    }
    if ((stuk.id === 'tacbroek' || stuk.id === 'motorbroek') && kant !== 'achter') {   // kniestukken
      const c0 = zij ? [kn.x + 3, kn.y] : [kn.x, kn.y];
      const kd = h.glad([[c0[0] - 5.5, c0[1] - 7], [c0[0] + 5.5, c0[1] - 7], [c0[0] + 6, c0[1] + 5], [c0[0], c0[1] + 7], [c0[0] - 6, c0[1] + 5]], true);
      inn.push(h.F(kd, T.d, 0.55), h.S(kd, T.d, 0.8, 0.8));
      if (mid) inn.push(h.S(h.glad([[c0[0] - 4.5, c0[1] - 5.5], [c0[0] + 3, c0[1] - 5.5]]), T.h, 0.7, 0.45));
    }
    if (stuk.id === 'werkbroek' && mid) {   // reflectieband op het scheenbeen
      const i = Math.max(1, n - 3), a = lerpP(AA[i], AA[i + 1], 0.4), bb = lerpP(B[i], B[i + 1], 0.4);
      inn.push(h.F(h.glad([hard(add(a, 0, -1.6)), hard(add(bb, 0, -1.6)), hard(add(bb, 0, 1.6)), hard(add(a, 0, 1.6))], true), '#c9ccd0', 0.95));
    }
    if (stuk.id === 'trackbroek' || stuk.id === 'motorbroek') {   // zijstrepen
      const kl = stuk.c2 ? stuk.c2.c : (h.L_van(stuk.c.c) > 0.6 ? '#1c1c1f' : '#f2f0ea');
      const strook = zij ? AA.slice(0, n - 1).map((q, i) => lerpP(q, B[i], 0.5)) : AA.slice(0, n - 1).map((q) => add(q, -zs * 1.8, 0));
      inn.push(h.S(h.glad(strook), kl, 1.3, 0.95));
      if (mid) inn.push(h.S(h.glad(strook.map((q) => add(q, zij ? 1.8 : -zs * 1.8, 0))), kl, 1.3, 0.95));
    }
  }

  // Riem van leer met gesp op de laag `riem` (over een ingestopt bovenstuk), anders op de broek.
  function riem(V, A, h, a0, b0, ingestopt) {
    const laag = ingestopt ? 'riem' : 'broek';
    const rm = h.tonenStof('#4a2f20'), a = add(a0, -0.3, 0.2), b = add(b0, 0.3, 0.2);
    const d = h.pad().M(a[0], a[1]).L(b[0], b[1]).L(b[0], b[1] + 3.8).L(a[0], a[1] + 3.8).Z().d;
    V.vorm(laag, d, rm, { sx: 1, sy: 0.8, hx: 0.6, hy: 0.4, rw: 0.6, lw: 1, in: V.lod >= 1 ? [h.S(h.pad().M(a[0], a[1] + 0.9).L(b[0], b[1] + 0.9).d, rm.h, 0.5, 0.4)] : [] });
    if (A.kant === 'achter') return;
    const g = A.kant === 'zij' ? lerpP(a, b, 0.86) : lerpP(a, b, 0.5), mt = h.tonenVlak('#8a9096');
    const gy = g[1] + 1.9;
    V.vorm(laag, h.pad().M(g[0] - 3, gy - 2.6).L(g[0] + 3, gy - 2.6).L(g[0] + 3, gy + 2.6).L(g[0] - 3, gy + 2.6).Z().d, mt, { sx: 0.8, sy: 0.6, hx: 0.6, hy: 0.6, rw: 0.5, lw: 1,
      in: [h.F(h.pad().M(g[0] - 1.6, gy - 1.3).L(g[0] + 1.6, gy - 1.3).L(g[0] + 1.6, gy + 1.3).L(g[0] - 1.6, gy + 1.3).Z().d, '#3a2a1e', 0.9), h.S(h.pad().M(g[0] - 2.2, gy - 1.9).L(g[0] - 0.4, gy - 1.9).d, '#ffffff', 0.6, 0.7)] });
  }
  K.riem = riem;

  Snit.zet('broek', { snitten: Object.keys(P_BROEK), teken: broek, P: P_BROEK });
  if (NODE) module.exports = { teken: broek, P: P_BROEK };
}(typeof globalThis !== 'undefined' ? globalThis : this));
