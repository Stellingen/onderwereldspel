/* Persoon: snitfamilie jas (M3-K deel A). Snitten: jack, bodywarmer, bomber, leer, tacvest, trench, bontjas, overall, hesje,
 * regenpak, donsjas, parka. Voor, zij en achter. `K.jasLijf` is de gedeelde jasvorm (ook voor pak.js): open of dicht, met kraag,
 * revers, sluiting, zakken, doorstikking en lengte tot de heup of de knie, alles aan de ankers.
 */
(function (wortel) {
  'use strict';
  const NODE = typeof module === 'object' && module && module.exports;
  const Snit = NODE ? require('./register.js') : wortel.OW.Persoon.Snit;
  if (NODE) { require('./shirt.js'); require('./trui.js'); require('./broek.js'); }
  const K = Snit.kleding;
  const { op, romp, halslijn, omtrek, mouw, tonen, licht, patroon, mat, lerp, lerpP, add, hard, rits, knoop } = K;

  // sluiting: 'open' (twee panden, het bovenstuk zichtbaar), 'rits' (dicht tot de hals), 'v' (dicht met een V tot vT)
  // zoomF: lengte als deel van heup tot knie; kraag: liggend, revers, staand, rib, bont, geen
  const P_JAS = {
    jack: { ruim: 4.2, zoom: 13, sluiting: 'open', kraag: 'liggend', zakken: 'klep' },
    bodywarmer: { ruim: 4.6, zoom: 13, sluiting: 'rits', kraag: 'staand', mouw: false, quilt: true, zakken: 'schuin' },
    bomber: { ruim: 5.2, zoom: 9, sluiting: 'open', kraag: 'rib', boord: true, zakken: 'schuin', mouwZak: true },
    leer: { ruim: 3.4, zoom: 11, sluiting: 'open', kraag: 'liggend', zakken: 'rits', taille: 0.9 },
    tacvest: { ruim: 4.6, zoom: 9, sluiting: 'rits', kraag: 'geen', mouw: false, zakken: 'vakken' },
    trench: { ruim: 4.6, zoomF: 1.08, wijd: 5, sluiting: 'v', vT: 3.4, kraag: 'revers', knopen: 'dubbel', ceintuur: true, epaulet: true, zakken: 'schuin' },
    bontjas: { ruim: 7, zoomF: 0.85, wijd: 5, sluiting: 'open', kraag: 'bont', bont: true },
    overall: { ruim: 2.2, zoom: 0, sluiting: 'rits', kraag: 'staand', overall: true, zakken: 'borstrits' },
    hesje: { ruim: 4, zoom: 12, sluiting: 'open', kraag: 'geen', mouw: false, reflectie: true },
    regenpak: { ruim: 5, zoom: 17, sluiting: 'rits', kraag: 'staand', capuchon: true, regen: true, zakken: 'klep' },
    donsjas: { ruim: 6.5, zoom: 14, sluiting: 'rits', kraag: 'staand', quilt: true, zakken: 'schuin' },
    parka: { ruim: 5.4, zoomF: 0.5, wijd: 2, sluiting: 'rits', kraag: 'staand', bontrand: true, zakken: 'klep', knoopstrook: true },
  };
  // Varianten per stuk binnen een snit (zelfde vorm, andere afwerking).
  const PER_ID = {
    spijkerjack: { zakken: 'borst', knopen: 'rij', zoom: 9, boordBand: true },
    windjack: { sluiting: 'rits', kraag: 'staand', zakken: 'schuin' },
    werkjas: { sluiting: 'rits', reflectie: true },
    bezorgjas: { sluiting: 'rits', kraag: 'staand', tweekleur: 'onder', reflectie: 'bies' },
    winterwerk: { sluiting: 'rits', kraag: 'staand', ruim: 5.6, tweekleur: 'pas', reflectie: true },
    kroko: { patroon: 'kroko' },
    regenjas: { knopen: null, epaulet: false, ceintuur: true, vT: 2.6 },
    kasjmier: { knopen: 'enkel', ceintuur: false, epaulet: false, vT: 4.4, zoomF: 1 },
    kadedons: {},
  };

  function rugAfstand(A) { const y = (A.been[-1].knie[1] + A.been[1].knie[1]) / 2, hp = K.niv(A, 'heup'); return y - (hp.l[1] + hp.r[1]) / 2; }

  function jasLijf(V, A, stuk, c, P, T, m) {
    const h = K.hulp(c), lod = V.lod, mid = lod >= 1, hoog = lod >= 2, kant = A.kant, zij = kant === 'zij', voor = kant === 'voor';
    const zoom = P.zoomF ? P.zoomF * rugAfstand(A) : P.zoom;
    const kanten = romp(A, { ruim: P.ruim, zoom, wijd: P.wijd, taille: P.taille == null ? 0.7 : P.taille, armsgat: P.mouw === false ? 'breed' : false });
    const zl = kanten[-1][kanten[-1].length - 1], zr = kanten[1][kanten[1].length - 1], zm = lerpP(zl, zr, 0.5);
    const vT = P.vT || 4.6, vPunt = op(A, vT, zij ? 0.95 : 0);
    const C2 = stuk.c2 ? tonen(h, stuk.c2.c, m) : null;
    const items = [];       // [pad, binnen, laag]
    if (voor && P.sluiting === 'open') {
      const gap = P.bont ? 0.2 : 0.17;
      // slagschaduw van de panden op het bovenstuk
      for (const s of [-1, 1]) V.vlak('bovenlijf', h.glad([op(A, 0.6, s * 0.25), op(A, 0.6, s * (gap + 0.06)), op(A, 7.2, s * (gap + 0.08)), add(lerpP(zm, s < 0 ? zl : zr, gap + 0.1), 0, 2), add(lerpP(zm, s < 0 ? zl : zr, gap), 0, 2), op(A, 7, s * gap)], true), '#0b0e15', s > 0 ? 0.32 : 0.2);
      for (const s of [1, -1]) {     // rechterpand eerst, het linker valt eroverheen
        const k = s < 0 ? 'l' : 'r', n = A.romp[0][k];
        const rand = [op(A, 1.3, s * gap * 1.3), op(A, 4, s * gap), op(A, 7, s * gap)];
        const pts = [hard(add(n, s * 2.6, -5))].concat(kanten[s], [hard(add(lerpP(zm, s < 0 ? zl : zr, gap), 0, 1.4)), rand[2], rand[1], rand[0], hard(add(n, s * 1.6, -1))]);
        items.push([h.glad(P.bont ? ruig(h, pts, 7 + s, 1.3) : pts, true), s]);
      }
    } else {
      const hals = P.sluiting === 'v' && kant !== 'achter'
        ? halslijn(A, { v: true, diep: vPunt[1] - A.hals[1], breed: 1.5 })
        : halslijn(A, { diep: 0, hoog: 2, breed: 1 });
      const pts = omtrek(A, kanten, hals, P.overall ? 0.5 : P.cutaway && kant === 'voor' ? -P.cutaway : 1.4);
      items.push([h.glad(P.bont ? ruig(h, pts, 9, 1.3) : pts, true), 0]);
    }
    for (const [d, s] of items) {
      const inn = patroon(h, stuk, T, d, lod, { schaal: 1.1, zaad: s + 2 });
      if (P.patroon === 'kroko' && mid) inn.push(...kroko(h, d, T, lod));
      if (P.tweekleur === 'onder' && C2) inn.push(h.F(h.glad([op(A, 5.6, -1.4), op(A, 5.6, 1.4), add(zr, 4, 4), add(zl, -4, 4)], true), C2.b, 0.95), h.S(h.glad([op(A, 5.6, -1.4), op(A, 5.6, 1.4)]), '#c9ccd0', 1.2, 0.9));
      if (P.tweekleur === 'pas' && C2) inn.push(h.F(h.glad([op(A, 0, -1.4), op(A, 0, 1.4), op(A, 3.3, 1.4), op(A, 3.3, -1.4)], true), C2.b, 0.95));
      K.plooienRomp(h, A, kanten, T, inn, lod, { borst: A.borst * 0.6, glans: T.gl && (m === 'leer' || m === 'nylon' || m === 'glans' || m === 'metaal' || m === 'rubber' || m === 'zijde' || m === 'fluweel') ? T.gl : null, plooien: P.mouw === false ? 0.8 : 1.1 });
      if (P.quilt && mid) inn.push(...quilt(h, A, kanten, T, lod));
      if (P.reflectie === true && mid) inn.push(...K.reflectie(h, A, kanten, lod));
      if (P.reflectie === 'bies' && mid) inn.push(h.S(h.glad([op(A, 3.3, -1.3), op(A, 3.3, 1.3)]), '#c9ccd0', 1, 0.9));
      if (P.boord && mid) inn.push(...K.boordZoom(h, kanten, C2 || T, lod, 4.5));
      if (P.boordBand) inn.push(h.S(h.glad([add(zl, 0, -4.5), add(zm, 0, -4.5), add(zr, 0, -4.5)]), T.d, 0.9, 0.6), ...(hoog && T.st ? [h.S(h.glad([add(zl, 0, -3.6), add(zm, 0, -3.6), add(zr, 0, -3.6)]), T.st, 0.45, 0.6)] : []));
      if (m === 'leer' && mid) {     // korte harde glans en naden van de panelen
        inn.push(h.S(h.glad([op(A, 3.6, -0.62), op(A, 4.8, -0.66)]), T.gl, 1.5, 0.55), h.F(h.ellips(...op(A, 3.4, -0.55), 1.8, 3.4), '#ffffff', 0.14));
        if (kant !== 'zij') for (const u of [-0.5, 0.5]) inn.push(h.S(h.glad([op(A, 2.4, u), op(A, 4.5, u * 1.05), op(A, 7, u * 1.1)]), T.d, 0.7, 0.55));
      }
      if (m === 'denim' && hoog) {
        let dn = ''; const bb = h.omhulsel(d);
        for (let x0 = bb[0] - 220; x0 < bb[2]; x0 += 2.6) dn += 'M' + h.r1(x0) + ' ' + h.r1(bb[3]) + 'L' + h.r1(x0 + (bb[3] - bb[1]) * 0.7) + ' ' + h.r1(bb[1]);
        inn.unshift(h.S(dn, T.h, 0.45, 0.13));
        if (kant !== 'zij') for (const u of [-0.45, 0.45]) inn.push(h.S(h.glad([op(A, 4.4, u), op(A, 7, u * 1.05), add(op(A, 7, u * 1.05), 0, zoom - 4)]), T.st, 0.45, 0.6));
      }
      if (P.bont && mid) inn.push(...bontHaar(h, d, T, lod));
      // sluiting en zakken (voor), naden (achter en zij)
      if (voor) {
        if (P.sluiting === 'rits' && !P.knoopstrook) inn.push(...rits(h, [add(A.hals, 0, -2), op(A, 4, 0), op(A, 7, 0), add(zm, 0, 1)], T, lod, P.overall ? '#c9a54a' : null));
        if (P.knoopstrook) {
          inn.push(h.F(h.glad([add(A.hals, -2.6, -1), add(A.hals, 2.6, -1), add(zm, 2.6, 1), add(zm, -2.6, 1)], true), T.s, 0.5), h.S(h.glad([add(A.hals, 2.6, -1), add(zm, 2.6, 1)]), T.d, 0.9, 0.6));
          if (mid) for (let i = 0; i < 6; i++) inn.push(...knoop(h, lerpP(add(A.hals, 0, 5), zm, i / 6 + 0.05), 1, tonen(h, '#2b2622', 'leer'), lod));
        }
        if (P.knopen === 'rij' && s !== 0 && mid) for (let i = 0; i < 5; i++) inn.push(...knoop(h, op(A, 1.8 + i * 1.3, s * 0.13), 1.05, tonen(h, '#b08a3a', 'metaal'), lod));
        if (P.knopen === 'dubbel' && mid) for (const t of [vT + 0.4, vT + 1.5, vT + 2.6]) for (const u of [-0.3, 0.3]) inn.push(...knoop(h, op(A, t, u), 1.25, tonen(h, '#2b2622', 'leer'), lod));
        if (P.knopen === 'enkel' && mid) for (const t of [vT + 0.6, vT + 1.6, vT + 2.6]) inn.push(...knoop(h, op(A, t, 0.04), 1.3, tonen(h, '#2b2622', 'leer'), lod));
        if (P.sluiting === 'v' || (P.sluiting === 'open' && s === 0)) inn.push(h.S(h.glad([vPunt, op(A, 7, 0.02), add(zm, 0.5, P.cutaway ? -P.cutaway : 1)]), T.d, 1, 0.6));
        if (P.zakken) inn.push(...zakken(h, A, P, T, lod, s, zl, zr, zoom));
      } else if (kant === 'achter') {
        if (mid) inn.push(h.S(h.glad([add(A.hals, 0, 3), op(A, 4, 0), op(A, 7, 0), add(zm, 0, 0)]), T.d, 0.8, 0.5));
        if ((P.zoomF || P.split) && mid) inn.push(h.F(h.glad([add(zm, -2.4, 1.4), add(zm, 0, -Math.min(30, zoom * 0.45)), add(zm, 2.4, 1.4)], true), T.d, 0.55));   // split
        if (P.ceintuur || P.overall) inn.push(h.S(h.glad([op(A, 2.2, -1), op(A, 2.4, 0), op(A, 2.2, 1)]), T.d, 0.7, 0.5));
        if (stuk.pat === 'opdruk' || stuk.id === 'hesje') {
          const p = op(A, 3.8, 0), w = (op(A, 3.8, 0.7)[0] - op(A, 3.8, -0.7)[0]) / 2;
          inn.push(h.F(h.pad().M(p[0] - w, p[1] - 4).L(p[0] + w, p[1] - 4).L(p[0] + w, p[1] + 4).L(p[0] - w, p[1] + 4).Z().d, '#1c1c1f', 0.85));
          if (mid) inn.push(h.S(h.pad().M(p[0] - w + 2, p[1]).L(p[0] + w - 2, p[1]).d, T.b, 2, 0.9, { dash: [2.4, 1.2] }));
        }
      } else if (mid) {
        inn.push(h.S(h.glad([op(A, 3.2, -0.1), op(A, 5, -0.12), op(A, 7, -0.1), add(op(A, 7, -0.1), 0, zoom)]), T.d, 0.7, 0.5));
        inn.push(h.S(h.glad([add(A.hals, 1, -1), op(A, 4, 0.97), op(A, 7, 0.98), add(op(A, 7, 1), 0, zoom)]), T.d, 1, 0.6));
        if (P.zakken === 'klep' || P.zakken === 'schuin') { const p = op(A, 6.9, 0.55); inn.push(h.S(h.glad([add(p, -3, 0), add(p, 3, 1)]), T.d, 1, 0.6)); }
      }
      const L = licht(m, { sx: s > 0 ? 6 : 4.5, sy: 2, hx: 1.8, hy: 1.1, rw: s < 0 ? 0 : 1.5 });
      V.vorm('jas', d, T, { sx: L.sx, sy: L.sy, hx: L.hx, hy: L.hy, rw: L.rw, in: inn, lijnD: P.bont ? undefined : undefined });
    }
    // ceintuur over de taille
    if (P.ceintuur) {
      const a = op(A, 6.2, -1), b = op(A, 6.2, 1), r = P.ruim * 0.75 + 0.5;
      const bd = h.glad([hard(add(a, -r, -1.8)), hard(add(b, r, -1.8)), hard(add(b, r, 2.2)), hard(add(a, -r, 2.2))], true);
      const inn = [];
      if (voor) { const g = op(A, 6.2, 0.05); inn.push(h.S(h.glad([add(g, -2.6, -2.4), add(g, 2.6, -2.4), add(g, 2.6, 2.6), add(g, -2.6, 2.6), add(g, -2.6, -2.4)]), '#8a7a5a', 0.9, 0.9)); }
      if (mid) inn.push(h.S(h.glad([add(a, -r, -1), add(b, r, -1)]), T.d, 0.45, 0.7, { dash: [0.6, 0.6] }));
      V.vorm('jas', bd, T, { sx: 1, sy: 0.8, hx: 0.6, hy: 0.4, rw: 0.6, lw: 1.1, in: inn });
      if (voor && mid) V.vorm('jas', h.glad([add(op(A, 6.2, 0.18), 0, 1), add(op(A, 6.2, 0.26), 0, 1), add(op(A, 7.2, 0.3), 0, 8), add(op(A, 7.2, 0.22), 0, 8)], true), T, { sx: 0.8, sy: 0.6, hx: 0.4, hy: 0.3, rw: 0.4, lw: 1 });
    }
    if (P.epaulet && kant !== 'zij') for (const s of [-1, 1]) {
      const a = op(A, 1.4, s * 0.62), b = op(A, 2.2, s * 0.98);
      V.vorm('jas', h.glad([hard(add(a, 0, -1.4)), hard(add(b, 0, -1.6)), hard(add(b, 0, 1.6)), hard(add(a, 0, 1.4))], true), T, { sx: 0.8, sy: 0.6, hx: 0.4, hy: 0.3, rw: 0.4, lw: 1, in: mid ? knoop(h, add(a, s * 1.4, 0), 0.8, T, lod) : [] });
    }
    return { kanten, zoom, vPunt };
  }

  function zakken(h, A, P, T, lod, s, zl, zr, zoom) {
    const uit = [], mid = lod >= 1, hoog = lod >= 2;
    const kanten = s === 0 ? [-1, 1] : [s];
    for (const k of kanten) {
      if (P.zakken === 'klep') {
        const p = op(A, 6.9, k * 0.56), w = 9, hz = 3;
        const kd = h.glad([hard(add(p, -w / 2, 0)), hard(add(p, w / 2, 0)), hard(add(p, w / 2 - 0.3, hz)), hard(add(p, -w / 2 + 0.3, hz))], true);
        uit.push(h.F(kd, T.s, 0.55), h.S(kd, T.d, 0.7, 0.7));
        if (hoog) uit.push(h.S(h.glad([add(p, -w / 2 + 0.7, hz - 0.8), add(p, w / 2 - 0.7, hz - 0.8)]), T.h, 0.4, 0.5, { dash: [0.6, 0.6] }));
      } else if (P.zakken === 'schuin' || P.zakken === 'rits') {
        const a = op(A, 6.1, k * 0.42), b = op(A, 7.1, k * 0.62);
        uit.push(h.S(h.glad([a, b]), T.d, P.zakken === 'rits' ? 1.4 : 1.2, 0.7));
        if (P.zakken === 'rits' && mid) uit.push(h.S(h.glad([a, b]), '#b9bdc4', 0.5, 0.9, { dash: [0.6, 0.5] }));
        else if (mid) uit.push(h.S(h.glad([add(a, k * 1, 0), add(b, k * 1, 0)]), T.h, 0.6, 0.4));
      } else if (P.zakken === 'borst') {
        const p = op(A, 3.7, k * 0.5), w = 7, hz = 7.5;
        const zd = h.glad([hard(add(p, -w / 2, 0)), hard(add(p, w / 2, 0)), hard(add(p, w / 2, hz)), hard(add(p, -w / 2, hz))], true);
        uit.push(h.S(zd, T.d, 0.8, 0.6), h.F(h.glad([hard(add(p, -w / 2 - 0.3, -0.4)), hard(add(p, w / 2 + 0.3, -0.4)), hard(add(p, w / 2 + 0.3, 2.6)), add(p, 0, 3.6), hard(add(p, -w / 2 - 0.3, 2.6))], true), T.s, 0.75));
        if (mid) uit.push(...knoop(h, add(p, 0, 2.6), 0.8, tonen(h, '#b08a3a', 'metaal'), lod));
        if (hoog && T.st) uit.push(h.S(h.glad([add(p, -w / 2 + 0.7, 0.6), add(p, -w / 2 + 0.7, hz - 0.7), add(p, w / 2 - 0.7, hz - 0.7), add(p, w / 2 - 0.7, 0.6)]), T.st, 0.45, 0.7));
      } else if (P.zakken === 'vakken') {
        for (const t of [5.6, 6.8]) for (const u of [-0.62, -0.22, 0.22, 0.62]) {
          if (s !== 0 && Math.sign(u) !== s) continue;
          const p = op(A, t, u), w = 6.4, hz = 7;
          const zd = h.glad([hard(add(p, -w / 2, -hz / 2)), hard(add(p, w / 2, -hz / 2)), hard(add(p, w / 2, hz / 2)), hard(add(p, -w / 2, hz / 2))], true);
          uit.push(h.F(zd, T.h, 0.18), h.S(zd, T.d, 0.8, 0.75), h.F(h.glad([hard(add(p, -w / 2, -hz / 2)), hard(add(p, w / 2, -hz / 2)), hard(add(p, w / 2, -hz / 2 + 2.2)), hard(add(p, -w / 2, -hz / 2 + 2.2))], true), T.s, 0.75));
        }
        if (mid) for (const t of [2.6, 3.3, 4]) uit.push(h.S(h.glad([op(A, t, -0.8), op(A, t, 0.8)]), T.d, 1, 0.55));    // molle-banden
      } else if (P.zakken === 'borstrits') {
        const a = op(A, 3.3, -0.6), b = op(A, 3.3, -0.2);
        uit.push(h.S(h.glad([a, b]), T.d, 1.4, 0.7), h.S(h.glad([a, b]), '#c9a54a', 0.5, 0.9, { dash: [0.6, 0.5] }));
      }
    }
    return uit;
  }

  // Doorgestikte banen (dons, bodywarmer): stiksel met een lichte bolling erboven.
  function quilt(h, A, kanten, T, lod) {
    const uit = [], zl = kanten[-1][kanten[-1].length - 1];
    const ys = [];
    for (let t = 2.6; t < 7.6; t += 1.05) ys.push(t);
    for (const t of ys) {
      const l = op(A, t, -1.3), r = op(A, t, 1.3);
      uit.push(h.S(h.glad([l, add(lerpP(l, r, 0.5), 0, 0.8), r]), T.d, 1, 0.7));
      if (lod >= 1) uit.push(h.S(h.glad([add(l, 0, -3.2), add(lerpP(l, r, 0.5), 0, -2.4), add(r, 0, -3.2)]), T.h, 2, 0.28));
    }
    const yl = zl[1] - 9;
    if (yl > op(A, 7.4, 0)[1]) { const l = [zl[0], yl], r = [kanten[1][kanten[1].length - 1][0], yl]; uit.push(h.S(h.glad([l, r]), T.d, 1, 0.7)); }
    return uit;
  }
  // Krokodillenleer: blokken in rijen.
  function kroko(h, d, T, lod) {
    const bb = h.omhulsel(d), st = lod >= 2 ? 4.2 : 6.2;
    let s = '';
    for (let y = bb[1], r = 0; y < bb[3]; y += st * 0.8, r++) {
      for (let x = bb[0] + (r % 2) * st / 2; x < bb[2]; x += st) {
        s += 'M' + h.r1(x) + ' ' + h.r1(y) + 'L' + h.r1(x + st - 0.7) + ' ' + h.r1(y) + 'L' + h.r1(x + st - 0.7) + ' ' + h.r1(y + st * 0.8 - 0.6) + 'L' + h.r1(x) + ' ' + h.r1(y + st * 0.8 - 0.6) + 'Z';
      }
    }
    return [h.S(s, T.d, 0.55, 0.55), h.S(s.replace(/Z/g, ''), T.h, 0.3, 0.25)];
  }
  // Bont: korte haarstreken in licht en schaduw.
  function bontHaar(h, d, T, lod) {
    const bb = h.omhulsel(d), n = lod >= 2 ? 160 : 70;
    let a = '', b = '';
    for (let i = 0; i < n; i++) {
      const x = lerp(bb[0], bb[2], h.ruis(i, 21)), y = lerp(bb[1], bb[3], h.ruis(i, 23)), l = 2.4 + 2 * h.ruis(i, 25);
      const s = 'M' + h.r1(x) + ' ' + h.r1(y) + 'Q' + h.r1(x + 1.2) + ' ' + h.r1(y + l * 0.5) + ' ' + h.r1(x + 0.4) + ' ' + h.r1(y + l);
      if (i % 2) a += s; else b += s;
    }
    return [h.S(a, T.h, 0.8, 0.45), h.S(b, T.s, 0.8, 0.45)];
  }
  // Ruige omtrek voor bont: punten langs het pad naar buiten geduwd.
  function ruig(h, pts, zaad, amp) {
    const uit = [];
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      uit.push(a);
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), stappen = Math.floor(L / 4);
      for (let j = 1; j < stappen; j++) {
        const t = j / stappen, nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L, w = amp * (0.4 + h.ruis(i * 31 + j, zaad));
        uit.push([lerp(a[0], b[0], t) + nx * w * (j % 2 ? 1 : -0.3), lerp(a[1], b[1], t) + ny * w * (j % 2 ? 1 : -0.3)]);
      }
    }
    return uit;
  }

  // Kraag van een jas. soort: liggend, revers, staand, rib, bont; satijn: tonen voor satijnen revers (smoking).
  function jasKraag(V, A, h, T, soort, lod, o) {
    o = o || {};
    const kant = A.kant, mid = lod >= 1, nl = A.romp[0].l, nr = A.romp[0].r;
    if (soort === 'geen') return;
    if (soort === 'staand') return K.kraag(V, A, h, T, 'staand', lod);
    if (soort === 'rib') {
      const pts = kant === 'zij'
        ? [hard(add(nl, -2.4, -4)), hard(add(nr, 0.8, -3)), hard(add(A.hals, 1.6, 1.5)), hard(add(nl, -3.4, 2))]
        : [hard(add(nl, -1.6, -4.4)), [lerp(nl[0], nr[0], 0.5), nl[1] - (kant === 'voor' ? 2.6 : 5)], hard(add(nr, 1.6, -4.4)), add(nr, 3.6, 0), [lerp(nl[0], nr[0], 0.5), A.hals[1] + 3.6], add(nl, -3.6, 0)];
      const inn = [];
      if (mid) { let rb = ''; const bb = h.omhulsel(h.glad(pts, true)); for (let x = bb[0]; x < bb[2]; x += lod >= 2 ? 1.6 : 2.6) rb += 'M' + h.r1(x) + ' ' + h.r1(bb[1]) + 'L' + h.r1(x) + ' ' + h.r1(bb[3]); inn.push(h.S(rb, T.d, 0.45, 0.5)); }
      return V.vorm('kraag', h.glad(pts, true), o.rib || T, { sx: 1.5, sy: 1, hx: 0.7, hy: 0.5, rw: 0.7, lw: 1.2, in: inn });
    }
    if (soort === 'bont' || soort === 'bontrand') {
      const kl = soort === 'bontrand' ? tonen(h, '#cdbfa6', 'bont') : T;
      const tl = op(A, 1, -1), tr = op(A, 1, 1);
      const pts = kant === 'voor'
        ? (soort === 'bont' ? [add(nl, -2, -8), add(nr, 2, -8), add(tr, 2, 2), op(A, 3.2, 0.24), add(op(A, 3.6, 0), 0, 0), op(A, 3.2, -0.24), add(tl, -2, 2)]
          : [add(nl, -2, -9), add(nr, 2, -9), add(nr, 7, 2), add(A.hals, 3, 3), add(A.hals, -3, 3), add(nl, -7, 2)])
        : kant === 'achter' ? [add(nl, -4, -9), add(nr, 4, -9), add(tr, 1, 3), add(lerpP(tl, tr, 0.5), 0, 6), add(tl, -1, 3)]
          : [add(nl, -5, -9), add(nr, 2, -8), add(A.hals, 3, 3), add(nl, -2, 10), add(nl, -8, 4)];
      const d = h.glad(ruig(h, pts, 4, 1.6), true);
      return V.vorm('kraag', d, kl, { sx: 2.4, sy: 1.4, hx: 1, hy: 0.8, rw: 0.8, lw: 1.1, in: bontHaar(h, d, kl, lod) });
    }
    if (kant === 'voor') {
      const vPunt = o.vPunt || op(A, 4.6, 0);
      for (const s of [-1, 1]) {
        const n = s < 0 ? nl : nr, x = (v) => n[0] + s * v;
        let pts, kraagDeel = null;
        if (soort === 'liggend') {
          const tip = op(A, 1.6, s * 0.28);
          pts = [hard([x(0.6), n[1] - 8]), [x(6), n[1] - 5], [x(11), n[1] + 3], hard([x(7.4), n[1] + 9]), hard([tip[0], tip[1]]), [x(2.6), n[1] - 1]];
        } else {   // revers met inkeping
          const breed = o.breed || 1;
          pts = [hard([x(0.4), n[1] - 7.5]), [x(4.5), n[1] - 4.5], hard([x(6.5 * breed), n[1] + 4]), hard([x(4.4 * breed), n[1] + 5.6]), hard([x(9.4 * breed), n[1] + 9]),
            [lerp(x(8.6 * breed), vPunt[0], 0.5) + s * 1.5, lerp(n[1] + 9, vPunt[1], 0.5)], hard([vPunt[0] + s * 0.8, vPunt[1]]), [lerp(x(1), vPunt[0], 0.55), lerp(n[1], vPunt[1], 0.55)], [x(1.4), n[1] + 1]];
          kraagDeel = h.glad([pts[0], pts[1], pts[2], pts[3], [x(1.6), n[1] - 0.5]], true);
        }
        const kt = soort === 'revers' && o.satijn ? o.satijn : T;
        const inn = [h.F(h.glad([pts[0], pts[1], add(pts[pts.length - 1], 0, 1.5)], true), kt.d, 0.35)];
        if (mid && soort === 'revers') inn.push(h.S(h.glad([pts[4], pts[5], pts[6]].map((p) => add(p, -s * 1.1, 0))), kt.s, 0.7, 0.55));
        if (o.satijn && mid) inn.push(h.S(h.glad([add(pts[4], -s * 3, 3), add(pts[5], -s * 1.5, 0)]), kt.gl || kt.h, 1.4, 0.45));
        if (o.knoopsgat && s < 0 && mid) inn.push(h.S(h.glad([add(pts[4], -s * 2.5, 2.4), add(pts[4], -s * 4.6, 3.4)]), kt.d, 0.6, 0.6));
        V.vorm('kraag', h.glad(pts, true), kt, { sx: 1.8, sy: 1.2, hx: 1, hy: 0.8, rw: s > 0 ? 1 : 0, lw: 1.2, in: inn });
        if (kraagDeel) V.vorm('kraag', kraagDeel, T, { sx: 1, sy: 0.8, hx: 0.6, hy: 0.4, rw: 0, lw: 1.1 });
      }
      return;
    }
    // achter en zij: een liggende band om de nek
    const hoog = soort === 'revers' ? 5 : 6;
    const pts = kant === 'zij'
      ? [hard([nl[0] - 2.6, nl[1] - hoog]), [lerp(nl[0], nr[0], 0.5), nl[1] - hoog + 1], hard([nr[0] + 1.6, nr[1] - hoog + 2]), hard(add(o.vPunt || A.hals, 1.5, 0)), [lerp(nl[0], A.hals[0], 0.4), A.hals[1] + 2], hard([nl[0] - 3.4, nl[1] + 3])]
      : [hard([nl[0] - 2.2, nl[1] - 1]), [lerp(nl[0], nr[0], 0.5), nl[1] - hoog], hard([nr[0] + 2.2, nr[1] - 1]), hard([nr[0] + 4.6, nr[1] + 4]), [lerp(nl[0], nr[0], 0.5), A.hals[1] + 4.5], hard([nl[0] - 4.6, nl[1] + 4])];
    V.vorm('kraag', h.glad(pts, true), T, { sx: 1.6, sy: 1.2, hx: 0.8, hy: 0.6, rw: 0.8, lw: 1.2, in: mid ? [h.S(h.glad([add(pts[0], 0.8, 1.5), [lerp(nl[0], nr[0], 0.5), nl[1] - hoog + 2], add(pts[2], -0.8, 1.5)]), T.d, 0.6, 0.5)] : [] });
  }

  function jas(V, A, stuk, c) {
    const h = K.hulp(c), lod = V.lod;
    const P = Object.assign({}, P_JAS[stuk.snit], PER_ID[stuk.id] || {});
    const m = mat(stuk), T = tonen(h, stuk.c.c, m);
    if (P.overall || P.regen) {
      // overall en regenpak: de broek hoort erbij
      Snit.FAMILIES.broek.teken(V, A, Object.assign({}, stuk, { snit: P.overall ? 'cargo' : 'pantalon', P: P.overall ? { ruim: 2.6, top: 6.9, lussen: false, gulp: false } : { ruim: 3.2, pijp: 1.6, vouw: false, riem: false, gulp: false, zakken: null } }), Object.assign({}, c, { stukken: [] }));
    }
    if (P.mouw === false && !K.jasMetMouw(Object.assign({}, c, { stukken: (c.stukken || []).filter((s) => s.plek !== 'jas') }))) {
      // zonder mouwen en zonder ander jack: blote armen zijn al door het bovenstuk getekend; anders niets nodig
    }
    const r = jasLijf(V, A, stuk, c, P, T, m);
    jasKraag(V, A, h, T, P.bontrand ? 'staand' : P.kraag, lod, { vPunt: r.vPunt, rib: stuk.snit === 'bomber' ? tonen(h, h.mix(stuk.c.c, '#000000', 0.25), 'tricot') : null });
    if (P.bontrand) jasKraag(V, A, h, T, 'bontrand', lod);
    if (P.capuchon) K.capuchon(V, A, h, T, lod, !!c.capuchon, stuk);
    if (P.mouw !== false) {
      for (const sg of [-1, 1]) {
        mouw(V, A, A.arm[sg], { tot: 2.06, ruim: P.ruim * 0.55 + 0.4, T, laag: 'jasmouwen', soort: 'jas', mat: m, stuk, boord: P.boord || stuk.id === 'windjack',
          zak: P.mouwZak ? T.d : null, quilt: P.quilt, strepen: P.reflectie === true ? '#c9ccd0' : null, plooien: P.bont ? 1.4 : 1 }, h);
      }
    }
  }

  K.jasLijf = jasLijf; K.jasKraag = jasKraag; K.ruig = ruig; K.bontHaar = bontHaar;
  Snit.zet('jas', { snitten: Object.keys(P_JAS), teken: jas, P: P_JAS });
  if (NODE) module.exports = { teken: jas, P: P_JAS };
}(typeof globalThis !== 'undefined' ? globalThis : this));
