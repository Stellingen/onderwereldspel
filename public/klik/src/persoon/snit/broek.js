/* Persoon: snitfamilie broek (M3-K deel A). Snitten: jeans, jogging, cargo, kort, pantalon, skinny, legging, wijd.
 * Voor, zij en achter; alles aan de ankers (heup, kruis, knie, enkel) en de romp-ladder. Gedeelde hulp uit shirt.js (Snit.kleding).
 */
(function (wortel) {
  'use strict';
  const NODE = typeof module === 'object' && module && module.exports;
  const Snit = NODE ? require('./register.js') : wortel.OW.Persoon.Snit;
  if (NODE) require('./shirt.js');
  const K = Snit.kleding;
  const { op, onder, beenHalf, beenOp, buisZijden, langs, lerp, lerpP, add, hard, tonen, licht, patroon, mat } = K;

  // ruim: ruimte bij de heup/dij; pijp: extra halve breedte onderaan (+ wijd, − smal); top: niveau van de tailleband (6 taille, 7 heup)
  const P_BROEK = {
    jeans: { ruim: 1.2, pijp: 0.6, top: 6.85, eind: 2.08, gulp: true, zakken: 'jeans', lussen: true },
    jogging: { ruim: 2.8, pijp: -2.8, top: 6.7, eind: 2.02, boord: true, koord: true },
    cargo: { ruim: 2.6, pijp: 1.2, top: 6.85, eind: 2.08, gulp: true, zakken: 'schuin', cargo: true, lussen: true },
    kort: { ruim: 3.2, pijp: 3, top: 6.75, eind: 0.52, koord: true, kort: true },
    pantalon: { ruim: 1.8, pijp: 1.4, top: 6.8, eind: 2.1, gulp: true, zakken: 'schuin', vouw: true, riem: true },
    skinny: { ruim: 0.4, pijp: -1.6, top: 6.85, eind: 2.04, gulp: true, zakken: 'jeans' },
    legging: { ruim: 0, pijp: -0.4, top: 6.55, eind: 2.02, glad: true },
    wijd: { ruim: 3.2, pijp: 8, top: 6.25, eind: 2.12, gulp: true, vouw: true, zakken: 'schuin', wijd: true },
  };

  function profiel(A, P, b) {
    // [t, buiten, binnen] langs het been, met de ruimte van de snit
    const ts = [0, 0.45, 1, 1.3, 1.75, P.eind];
    const uit = [];
    for (const t of ts.filter((t) => t <= P.eind)) {
      const w = beenHalf(A, t), f = t <= 0.45 ? 1 : t <= 1 ? 0.8 : 0.65;
      let e = P.ruim * f + (t > 0.45 ? P.pijp * Math.min(1, (t - 0.45) / 1.3) : 0);
      if (P.wijd && t > 0.45) e = Math.max(e, 14 - w + (t - 0.45) * 1.5);
      if (P.boord && t > 1.85) e = -0.4;
      uit.push([t, w + e + (t === 0 ? 0.6 : 0), w * 0.92 + e * 0.8]);
    }
    if (P.eind > ts[ts.length - 2] && !uit.some((p) => p[0] === P.eind)) uit.push([P.eind, beenHalf(A, P.eind) + P.ruim * 0.65, beenHalf(A, P.eind) * 0.92]);
    return uit;
  }

  function broek(V, A, stuk, c) {
    const h = c.h, lod = V.lod, mid = lod >= 1, hoog = lod >= 2, kant = A.kant, zij = kant === 'zij';
    const P = Object.assign({}, P_BROEK[stuk.snit], stuk.P || {});   // stuk.P: overall en regenpak geven eigen maten
    const m = stuk.snit === 'jeans' ? 'denim' : mat(stuk), T = tonen(h, stuk.c.c, m);
    if (P.kort) K.huidBeen(V, A, c, 0.4);
    const ingestopt = K.ingestopt(c);
    const tl = op(A, P.top, -1), tr = op(A, P.top, 1);
    const eL = (s) => s * (P.ruim * 0.6 + 0.8);
    const benen = {};
    for (const sg of [-1, 1]) { const b = A.been[sg]; benen[sg] = buisZijden(h, [b.heup, b.knie, b.enkel, add(b.enkel, b.enkel[0] - b.knie[0], b.enkel[1] - b.knie[1])], profiel(A, P, b), zij ? 1 : sg); }
    const prof = profiel(A, P);
    const n = prof.length;
    const inn = [];
    let d;
    if (!zij) {
      const kr = A.kruis;
      const binnen = (sg) => benen[sg].B.slice(2);
      const L = benen[-1], R = benen[1];
      const pts = [hard(add(tl, eL(-1), 0))].concat(L.A.slice(0, -1), [hard(L.A[n - 1]), hard(L.B[n - 1])], binnen(-1).slice(0, -1).reverse(),
        [hard(add(kr, 0, P.kort ? -1 : 0))], binnen(1).slice(0, -1), [hard(R.B[n - 1]), hard(R.A[n - 1])], R.A.slice(0, -1).reverse(), [hard(add(tr, eL(1), 0)), lerpP(tl, tr, 0.5)]);
      d = h.glad(pts, true);
    } else {
      // zij: zitvlak en het nabije been in één vorm; het verre been apart erachter
      const b = benen[1], vb = benen[-1];
      const zit = op(A, 7.15, -1), buik = op(A, 7.2, 1);
      const pts = [hard(add(tl, -P.ruim * 0.4 - 0.6, 0)), add(zit, -P.ruim * 0.5 - 0.8, 0)].concat(b.B.slice(1, -1), [hard(b.B[n - 1]), hard(b.A[n - 1])], b.A.slice(1, -1).reverse(), [add(buik, P.ruim * 0.5 + 0.6, 0), hard(add(tr, P.ruim * 0.4 + 0.6, 0))]);
      d = h.glad(pts, true);
      const vd = h.glad([vb.A[0]].concat(vb.A.slice(1, -1), [hard(vb.A[n - 1]), hard(vb.B[n - 1])], vb.B.slice(1, -1).reverse(), [vb.B[0]]), true);
      const vi = [];
      const vk = A.been[-1].knie;
      vi.push(h.S(h.glad([[vk[0] - 4, vk[1] - 1], [vk[0], vk[1] + 1.5], [vk[0] + 4, vk[1] - 0.5]]), T.s, 1, 0.5));
      if (P.boord) vi.push(h.S(h.glad([vb.A[n - 2], vb.B[n - 2]]), T.d, 1, 0.6));
      V.vorm('broek-ver', vd, T, { sx: 3, sy: 1, hx: 0.6, hy: 0.4, rw: 0.4, in: vi });
      if (P.kort) { /* bovenrand van het blote verre been wordt door de pijp bedekt */ }
    }
    for (const x of patroon(h, stuk, T, d, lod, { zaad: 5 })) inn.push(x);
    if (m === 'denim' && hoog) {      // diagonaal keperweefsel als één pad
      let dn = ''; const bb = h.omhulsel(d);
      for (let x0 = bb[0] - 220; x0 < bb[2]; x0 += 2.6) dn += 'M' + h.r1(x0) + ' ' + h.r1(bb[3]) + 'L' + h.r1(x0 + (bb[3] - bb[1]) * 0.7) + ' ' + h.r1(bb[1]);
      inn.unshift(h.S(dn, T.h, 0.45, 0.13));
    }
    if (m === 'fluweel' && mid) inn.push(h.F(h.ellips(...op(A, 7.3, 0), 18, 30), T.d, 0.18));

    /* plooien, naden en zakken per been */
    const legs = zij ? [1] : [-1, 1];
    for (const sg of legs) {
      const b = A.been[sg], kn = b.knie, e = benen[sg];
      const zs = zij ? 1 : sg;
      // knie: plooi met licht erboven; achter: plooien in de knieholte; zij: knik aan de voorkant
      if (kant === 'achter') {
        inn.push(h.S(h.glad([[kn[0] - 5, kn[1] + 2], [kn[0], kn[1] + 0.5], [kn[0] + 5, kn[1] + 2]]), T.s, 1.1, 0.6));
        if (mid) inn.push(h.S(h.glad([[kn[0] - 4, kn[1] + 5], [kn[0], kn[1] + 4], [kn[0] + 4, kn[1] + 5.5]]), T.s, 0.9, 0.45));
      } else if (!P.kort) {
        inn.push(h.S(h.glad([[kn[0] - 5, kn[1] - 0.5], [kn[0] - 1, kn[1] + 1.6], [kn[0] + 4, kn[1] - 0.2]]), T.s, 1, 0.55));
        if (mid) inn.push(h.S(h.glad([[kn[0] - 4, kn[1] - 2.2], [kn[0] - 0.5, kn[1] - 0.8], [kn[0] + 3, kn[1] - 2]]), T.h, 0.8, 0.35));
      }
      // kruisplooien (trekken naar de dij) en de plooien van de stof op de schoen
      if (!zij && !P.kort && !P.glad) inn.push(h.S(h.glad([[A.kruis[0] + sg * 2, A.kruis[1] + 1], [A.kruis[0] + sg * 6, A.kruis[1] + 7], [A.kruis[0] + sg * 7.5, A.kruis[1] + 14]]), T.s, 0.9, 0.5));
      if (b.vrij && !zij) inn.push(h.S(h.glad([[b.heup[0] - sg * 3, b.heup[1] + 8], [b.heup[0] - sg * 5, b.heup[1] + 18], [kn[0] - sg * 3, kn[1] - 12]]), T.s, 1, 0.45));
      if (!P.kort && !P.boord) {
        const z1 = e.A[n - 2], z2 = e.B[n - 2], ze = beenOp(b, P.eind - 0.1);
        inn.push(h.S(h.glad([add(z1, -zs * 0.6, 2), [ze[0], ze[1] + 3.5], add(z2, zs * 0.6, 2)]), T.d, 0.9, 0.55));
        if (mid && !P.glad) inn.push(h.S(h.glad([add(z1, -zs * 1, -4), [ze[0] + zs * 1, ze[1] - 1.5], add(z2, zs * 1.2, -2)]), T.s, 0.8, 0.45));
      }
      if (P.boord) {    // elastische boord op de enkel
        const z1 = e.A[n - 2], z2 = e.B[n - 2];
        inn.push(h.S(h.glad([z1, z2]), T.d, 1.1, 0.7));
        if (mid) for (let i = 0; i < 4; i++) { const p = lerpP(z1, z2, 0.15 + i * 0.23); inn.push(h.S(h.glad([p, add(p, 0, 5)]), T.s, 0.5, 0.5)); }
        if (mid) inn.push(h.S(h.glad([add(z1, 0, -4), lerpP(z1, z2, 0.5), add(z2, 0, -3)]), T.s, 0.9, 0.5));   // opbollen boven de boord
      }
      if (P.kort) {
        const z1 = e.A[n - 1], z2 = e.B[n - 1];
        inn.push(h.S(h.glad([add(z1, 0, -2), add(z2, 0, -2)]), T.d, 0.8, 0.5));
        if (mid) inn.push(h.S(h.glad([e.A[0], lerpP(e.A[0], z1, 0.6), add(z1, 0, -0.5)]), stuk.c.id === 'wit' ? '#1c1c1f' : '#f2f0ea', 1.4, 0.85));   // zijstreep
      }
      // naad langs de buitenkant (denim een tint lichter), vouw langs de voorkant (pantalon)
      if (mid && !P.glad) {
        const nd = e.A.slice(0, n - 1).map((p) => add(p, -zs * 1.3, 0));
        inn.push(h.S(h.glad(nd), m === 'denim' ? T.h : T.d, 0.6, m === 'denim' ? 0.55 : 0.4));
      }
      if (P.vouw && !zij) inn.push(h.S(h.glad([add(b.heup, sg * 1, 4), kn, add(beenOp(b, P.eind - 0.05), sg * 0.3, 0)]), T.h, 0.8, 0.45));
      if (P.vouw && zij) inn.push(h.S(h.glad([add(e.A[1], -1.4, 0), add(e.A[3], -1.2, 0), add(e.A[n - 1], -1.5, -1)]), T.h, 0.7, 0.4));
      if (m === 'denim') {      // slijt op dij en knie
        inn.push(h.F(h.ellips(kn[0] - 1.5, kn[1] - 4, 4, 9), T.h, 0.22));
        if (mid) inn.push(h.F(h.ellips(b.heup[0] - 1, b.heup[1] + 14, 4.5, 10), T.h, 0.16));
        if (hoog && kant === 'voor') for (const dy of [3, 6]) inn.push(h.S(h.glad([[A.kruis[0] + sg * 3, A.kruis[1] - 4 + dy], [A.kruis[0] + sg * 8, A.kruis[1] - 3 + dy]]), T.h, 0.7, 0.4));   // snorretjes
      }
      if (m === 'leer' && mid) {   // korte harde glans op dij en scheen
        inn.push(h.S(h.glad([add(b.heup, -zs * 2, 10), add(lerpP(b.heup, kn, 0.6), -zs * 2.5, 0)]), T.gl, 1.4, 0.55));
        inn.push(h.S(h.glad([add(kn, -zs * 2, 8), add(lerpP(kn, b.enkel, 0.45), -zs * 2.2, 0)]), T.gl, 1.1, 0.45));
      }
      if ((m === 'stretch' || m === 'nylon' || m === 'zijde') && mid) inn.push(h.S(h.glad([add(b.heup, -zs * 2.5, 8), add(kn, -zs * 2.6, -4), add(lerpP(kn, b.enkel, 0.5), -zs * 2, 0)]), T.gl || T.h, m === 'zijde' ? 2.2 : 1.2, 0.35));
      if (P.cargo && kant !== 'achter' && mid) {   // zakken op de dij met klep
        const p = zij ? lerpP(b.heup, kn, 0.42) : add(lerpP(b.heup, kn, 0.45), -zs * (beenHalf(A, 0.45) * 0.55), 0);
        const w = 6.5, hz = 9;
        const zd = h.pad().M(p[0] - w / 2, p[1]).L(p[0] + w / 2, p[1]).L(p[0] + w / 2 + 0.4, p[1] + hz).L(p[0] - w / 2 - 0.4, p[1] + hz).Z().d;
        inn.push(h.F(zd, T.s, 0.35), h.S(zd, T.d, 0.7, 0.65), h.F(h.pad().M(p[0] - w / 2 - 0.4, p[1] - 0.5).L(p[0] + w / 2 + 0.4, p[1] - 0.5).L(p[0] + w / 2 + 0.4, p[1] + 2.6).L(p[0] - w / 2 - 0.4, p[1] + 2.6).Z().d, T.s, 0.7));
        if (hoog) inn.push(h.S(h.glad([[p[0] - w / 2 + 0.6, p[1] + 2.6], [p[0] + w / 2 - 0.6, p[1] + 2.6]]), T.d, 0.5, 0.7, { dash: [0.6, 0.6] }));
      }
      if ((stuk.id === 'tacbroek' || stuk.id === 'motorbroek') && kant !== 'achter') {   // kniestukken
        const kd = h.glad([[kn[0] - 5.5, kn[1] - 7], [kn[0] + 5.5, kn[1] - 7], [kn[0] + 6, kn[1] + 5], [kn[0], kn[1] + 7], [kn[0] - 6, kn[1] + 5]], true);
        inn.push(h.F(kd, T.d, 0.55), h.S(kd, T.d, 0.8, 0.8));
        if (mid) inn.push(h.S(h.glad([[kn[0] - 4.5, kn[1] - 5.5], [kn[0] + 3, kn[1] - 5.5]]), T.h, 0.7, 0.45));
      }
      if (stuk.id === 'werkbroek' && mid) {   // reflectieband op het scheenbeen
        const q = beenOp(b, 1.55), w = beenHalf(A, 1.55) + P.ruim * 0.65 + P.pijp * 0.8;
        inn.push(h.F(h.pad().M(q[0] - w - 1, q[1] - 1.6).L(q[0] + w + 1, q[1] - 1.6).L(q[0] + w + 1, q[1] + 1.6).L(q[0] - w - 1, q[1] + 1.6).Z().d, '#c9ccd0', 0.95));
      }
      if (stuk.id === 'trackbroek' || stuk.id === 'motorbroek') {   // zijstrepen
        const kl = stuk.c2 ? stuk.c2.c : (h.L_van(stuk.c.c) > 0.6 ? '#1c1c1f' : '#f2f0ea');
        const strook = zij ? e.A.slice(0, n - 1).map((p, i) => lerpP(p, e.B[i], 0.5)) : e.A.slice(0, n - 1).map((p) => add(p, -zs * 1.8, 0));
        inn.push(h.S(h.glad(strook), kl, 1.3, 0.95));
        if (mid) inn.push(h.S(h.glad(strook.map((p) => add(p, -zs * 1.8, 0))), kl, 1.3, 0.95));
      }
    }
    // slagschaduw van het bovenstuk op de broek, kruisschaduw
    if (!ingestopt) inn.push(h.F(h.glad([add(op(A, 7.4, -1.2), 0, 0), add(op(A, 7.4, 1.2), 0, 0), add(op(A, 7.4, 1.2), 0, 7), add(op(A, 7.4, 0), 0, 8.5), add(op(A, 7.4, -1.2), 0, 6)], true), T.d, 0.4));
    if (!zij && !P.kort) inn.push(h.F(h.pad().M(A.kruis[0] - 3, A.kruis[1] - 2).Q(A.kruis[0], A.kruis[1] + 3, A.kruis[0] + 3, A.kruis[1] - 2).Q(A.kruis[0] + 1, A.kruis[1] + 8, A.kruis[0], A.kruis[1] + 12).Q(A.kruis[0] - 1, A.kruis[1] + 8, A.kruis[0] - 3, A.kruis[1] - 2).Z().d, T.d, 0.4));
    /* tailleband, gulp en zakken */
    const bandH = P.koord || P.glad ? 4.6 : 4;
    const band = h.pad().M(tl[0] + eL(-1), tl[1]).L(tr[0] + eL(1), tr[1]).L(tr[0] + eL(1), tr[1] + bandH).L(tl[0] + eL(-1), tl[1] + bandH).Z().d;
    inn.push(h.F(band, T.s, 0.45), h.S(h.pad().M(tl[0] + eL(-1), tl[1] + bandH).L(tr[0] + eL(1), tr[1] + bandH).d, T.d, 0.8, 0.6));
    if (P.koord && kant === 'voor' && mid) {
      const m0 = lerpP(tl, tr, 0.5);
      inn.push(h.S(h.glad([add(m0, -1.4, 2), add(m0, -2.2, 9), add(m0, -1.4, 13)]), '#ecebe6', 0.8, 0.9), h.S(h.glad([add(m0, 1.4, 2), add(m0, 2.6, 8), add(m0, 2, 12)]), '#ecebe6', 0.8, 0.9));
    }
    if (P.koord && mid) for (let i = 0; i < 9; i++) { const p = lerpP(add(tl, eL(-1), 0), add(tr, eL(1), 0), (i + 0.5) / 9); inn.push(h.S(h.glad([add(p, 0, 0.6), add(p, 0.4, bandH - 0.6)]), T.d, 0.5, 0.35)); }
    if (P.lussen && mid && !ingestopt) for (const f of [0.12, 0.38, 0.62, 0.88]) { const p = lerpP(add(tl, eL(-1), 0), add(tr, eL(1), 0), f); inn.push(h.S(h.glad([add(p, 0, -0.4), add(p, 0, bandH + 0.6)]), T.d, 1, 0.55)); }
    if (P.gulp && kant === 'voor') {
      const m0 = lerpP(tl, tr, 0.5), kr = A.kruis;
      inn.push(h.S(h.pad().M(m0[0] + 1.4, m0[1] + bandH).L(m0[0] + 1.6, kr[1] - 6).Q(m0[0] + 1.4, kr[1] - 2, kr[0] - 2.6, kr[1] - 3).d, T.d, 0.9, 0.65));
      if (m === 'denim' && hoog) inn.push(h.S(h.pad().M(m0[0] + 3.6, m0[1] + bandH).L(m0[0] + 3.6, kr[1] - 6).Q(m0[0] + 3, kr[1] - 0.6, kr[0] - 1.6, kr[1] - 1).d, T.st, 0.45, 0.6));
      if (m === 'denim' && mid) inn.push(h.F(h.ellips(m0[0], m0[1] + bandH / 2, 1.1, 1.1), '#b08a3a', 0.95));
    }
    if (P.zakken && kant === 'voor') {
      for (const s of [-1, 1]) {
        const a = add(s < 0 ? tl : tr, -s * 1.5, bandH), z = s < 0 ? op(A, 7.6, -0.98) : op(A, 7.6, 0.98);
        if (P.zakken === 'jeans') {
          inn.push(h.S(h.glad([a, [lerp(a[0], z[0], 0.2) - s * 4, a[1] + 4], [z[0] + s * 0.5, z[1] + 1]]), T.d, 0.9, 0.7));
          if (hoog) inn.push(h.S(h.glad([add(a, -s * 1.2, 0), [lerp(a[0], z[0], 0.2) - s * 5.2, a[1] + 5.2], [z[0] + s * 0.3, z[1] + 2.4]]), T.st, 0.45, 0.6));
        } else inn.push(h.S(h.glad([add(a, -s * 1, 0), add(z, s * 0.2, 4)]), T.d, 0.9, 0.65));
      }
    }
    if (kant === 'achter') {
      // zitvlak: middennaad, achterzakken (jeans met stiksel), paspelzakken (pantalon)
      const m0 = lerpP(tl, tr, 0.5);
      inn.push(h.S(h.glad([add(m0, 0, bandH), add(A.kruis, 0, -6), A.kruis]), T.d, 0.9, 0.6));
      inn.push(h.F(h.ellips(...add(op(A, 7.6, -0.45), 0, 4), 8, 6), T.h, 0.25), h.S(h.glad([op(A, 7.9, -0.95), add(A.kruis, -3, 3), add(A.kruis, 0, 1)]), T.s, 1, 0.5), h.S(h.glad([op(A, 7.9, 0.95), add(A.kruis, 3, 3), add(A.kruis, 0, 1)]), T.s, 1, 0.55));
      if (mid && !P.glad && !P.koord) for (const s of [-1, 1]) {
        const p = add(op(A, 7.3, s * 0.48), 0, 1);
        if (P.zakken === 'jeans') {
          const zd = h.glad([hard(add(p, -5, 0)), hard(add(p, 5, 0)), hard(add(p, 4.5, 8)), hard(add(p, 0, 10.5)), hard(add(p, -4.5, 8))], true);
          inn.push(h.S(zd, T.d, 0.8, 0.65));
          if (hoog) inn.push(h.S(h.glad([add(p, -2.5, 3), add(p, 0, 5), add(p, 2.5, 3)]), T.st, 0.5, 0.7), h.S(h.glad([add(p, -2.5, 4.6), add(p, 0, 6.6), add(p, 2.5, 4.6)]), T.st, 0.5, 0.7));
        } else inn.push(h.S(h.glad([add(p, -4.5, 1), add(p, 4.5, 1)]), T.d, 1, 0.65));
      }
    }
    if (zij && mid) {   // zijnaad en zitvlak
      const e = benen[1];
      inn.push(h.F(h.ellips(...add(op(A, 7.5, -0.7), 0, 2), 5, 7), T.h, 0.22));
      if (P.zakken && !P.glad) inn.push(h.S(h.glad([add(op(A, P.top, 0.55), 0, bandH), add(op(A, 7.5, 0.88), 0, 3)]), T.d, 0.8, 0.55));
      if (!P.glad) inn.push(h.S(h.glad([add(op(A, P.top, -0.1), 0, bandH)].concat(e.A.slice(1, n - 1).map((p, i) => lerpP(p, e.B[i + 1], 0.5)))), m === 'denim' ? T.h : T.d, 0.6, 0.45));
    }
    const L = licht(m, { sx: 5.5, sy: 1.4, hx: 1.6, hy: 0.8, rw: 1.4 });
    V.vorm('broek', d, T, { sx: L.sx, sy: L.sy, hx: L.hx, hy: L.hy, rw: L.rw, in: inn });
    if (P.riem || ingestopt) riem(V, A, h, tl, tr, eL, ingestopt, stuk.snit === 'jeans' || stuk.snit === 'cargo' ? T : null);
  }

  // Riem van leer met gesp (of alleen de tailleband) op de laag `riem`, zodat hij over een ingestopt bovenstuk ligt.
  function riem(V, A, h, tl, tr, eL, ingestopt, bandT) {
    const laag = ingestopt ? 'riem' : 'broek';
    const rm = h.tonenStof('#4a2f20'), a = add(tl, eL(-1) - 0.3, 0.2), b = add(tr, eL(1) + 0.3, 0.2);
    if (A.kant === 'zij') { a[0] = tl[0] - 1.4; b[0] = tr[0] + 1.2; }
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
