/* Persoon: snitfamilie nek en pols (M3-K deel B; ontwerp 06 v2 §2.1, §3.4; docs/revamp/bouw/STIJL.md §1).
 *
 * Nek: kettingen (schakel, cubaans, hondenpenning, medaillon, naamketting, parels, hanger vol steentjes), sjaals (bandana,
 * kasjmier, dik gebreid), das, gestreepte das, vlinderdas en een koord met pasje. Pols: horloges (digitaal, duik, slim,
 * veld, chronograaf, goud, vol steentjes, open uurwerk) en armbanden (leer, zilver, tennis, bangle, kralen, schakels).
 * Geen religieuze symbolen (STIJL §1): een hanger is een rond plaatje, een penning of een medaillon, nooit een kruis.
 * Kettingen hangen aan de hals (hulpB.verrijk: hals, nek, borst), horloges en armbanden aan de pols van de linkerarm.
 */
(function (wortel) {
  'use strict';
  const NODE = typeof module === 'object' && module && module.exports;
  const HB = NODE ? require('./hoed.js').hulpB : (wortel.OW.Persoon.snitB || {}).hulp;
  if (!HB) throw new Error('snit/nek-pols: laad eerst snit/hoed.js');
  const Snit = NODE ? require('./register.js') : wortel.OW.Persoon.Snit;
  const { vorm, vlak, lijn, stiksel, tonenMetaal, tonenLeer, tonenStof, tonenGlas, kleurHex, isMetaal, glans, metaalIn, verrijk, zaadVan, mix, glad, ellips, pad, lerp, lerpP, F, S } = HB;

  const SNITTEN = ['ketting', 'sjaal', 'das', 'vlinderdas', 'lanyard', 'horloge', 'band'];
  // Ketting per stuk: diepte onder de hals, dikte, schakel, hanger.
  const KETTING = {
    kruisje: { diep: 20, dik: 0.5, hanger: 'plaatje' },        // geen kruis (STIJL §1): een klein rond plaatje
    zilver: { diep: 15, dik: 0.9, schakel: true },
    dogtag: { diep: 25, dik: 0.55, hanger: 'penning', bolletjes: true },
    goud: { diep: 17, dik: 1.1, schakel: true },
    cuban: { diep: 12, dik: 1.9, schakel: true, plat: true },
    medaillon: { diep: 23, dik: 0.55, hanger: 'medaillon' },
    iced: { diep: 25, dik: 1.3, schakel: true, hanger: 'iced' },
    naamketting: { diep: 18, dik: 0.6, hanger: 'naam' },
    parelketting: { diep: 15, dik: 1.5, parels: true },
  };

  function teken(V, R, stuk, c) {
    const A = verrijk(V, R, c);
    const f = TEKEN[stuk.snit];
    if (!f) return { melding: 'onbekende snit ' + stuk.snit };
    f(V, A, stuk);
    return { verbergt: [] };
  }
  const TEKEN = {};
  const lijnB = (A, w) => (A.lod === 0 ? { px: Math.max(1.1, w) } : null);

  /* ---------------------------------------------------------------- ketting ---- */
  // Boog van hals naar hals door het laagste punt; voor: U, zij: van de nek schuin naar de borst, achter: over de nek.
  function boog(A, diep) {
    if (A.kant === 'zij') {
      const a = A.hals(-1), y = A.yNek + diep * 0.92, v = A.romp.voor(y);
      const p = [v[0] - 0.6, y];
      return { pts: [[a[0] + 1, a[1] + 1], [lerp(a[0], p[0], 0.5) - 1, lerp(a[1], p[1], 0.55)], p], laag: p, zij: true };
    }
    const l = A.hals(-1), r = A.hals(1), m = A.romp.punt(0, A.yNek + diep);
    if (A.kant === 'achter') { const n = A.romp.punt(0, A.yNek - 3); return { pts: [l, [n[0], n[1]], r], laag: n, achter: true }; }
    return { pts: [l, [lerp(l[0], m[0], 0.55) - 2, lerp(l[1], m[1], 0.8)], m, [lerp(r[0], m[0], 0.55) + 2, lerp(r[1], m[1], 0.8)], r], laag: m };
  }
  TEKEN.ketting = function (V, A, stuk) {
    const kt = KETTING[stuk.id] || KETTING.zilver, lod = A.lod, mid = lod >= 1, hoog = lod >= 2;
    const hex = kleurHex(stuk.c, '#c9a54a');
    const M = kt.parels ? null : tonenMetaal(stuk.c && stuk.c.id === 'zwart-staal' ? '#2a2a2e' : hex);
    const b = boog(A, kt.diep), d = glad(b.pts);
    const laag = 'ketting';
    if (kt.parels) {   // parels: losse bolletjes met een glimlicht
      const P = tonenStof(kleurHex(stuk.c, '#ecebe6'));
      const n = b.achter ? 6 : b.zij ? 9 : 17;
      const punten = [];
      for (let i = 0; i <= n; i++) { const t = i / n; punten.push(langsPad(b.pts, t)); }
      const r = 1.35;
      let dd = '', gl = '';
      for (const p of punten) { dd += ellips(p[0], p[1], r, r); gl += ellips(p[0] - 0.45, p[1] - 0.45, 0.45, 0.4); }
      vorm(V, laag, dd, Object.assign({}, P, { b: mix(P.b, '#f4efe6', 0.3), h: '#fffaf2', s: mix(P.b, '#9a9aa8', 0.35), l: mix(P.b, '#5a5560', 0.6) }), { sx: 0.5, sy: 0.5, hx: 0.3, hy: 0.3, rw: 0.4, lw: 0.6, in: mid ? [F(gl, '#ffffff', 0.9)] : [] });
      return;
    }
    const w = kt.dik;
    lijn(V, laag, d, M.d, w + 0.5, 1, lijnB(A, 1.4));
    lijn(V, laag, d, M.b, w, 1, lijnB(A, 1));
    if (mid && kt.schakel) lijn(V, laag, d, M.d, w * 0.6, 0.85, { dash: [w * 0.9, w * 0.9], cap: 'butt' });
    if (mid) lijn(V, laag, HB.verschuif ? d : d, M.glim, Math.max(0.25, w * 0.35), 0.8, { dash: [w * 0.6, w * 1.6] });
    if (kt.plat && mid) lijn(V, laag, d, M.lucht, w * 0.4, 0.6);
    if (b.achter || !kt.hanger) return;
    const h = b.laag, zij = b.zij;
    const hx = h[0] + (zij ? 0.6 : 0), hy = h[1] + 1;
    if (kt.hanger === 'plaatje') {
      vorm(V, laag, ellips(hx, hy + 2, zij ? 0.8 : 2, 2), M, { sx: 0.4, sy: 0.4, hx: 0.3, hy: 0.3, rw: 0.3, lw: 0.6, in: metaalIn(hx, hy + 2, 2, 2, M, lod) });
    } else if (kt.hanger === 'penning') {
      for (const [dx, dy, r] of [[1.6, 1, -0.2], [-0.8, 0, 0.15]]) {
        const cx = hx + dx, cy = hy + 4 + dy, ww = zij ? 1 : 3, hh = 4.8;
        const dp = glad([[cx - ww, cy - hh, 1], [cx + ww, cy - hh + r * 4, 1], [cx + ww, cy + hh + r * 4, 1], [cx - ww, cy + hh, 1]].map(([x, y, q]) => (q ? [x, y, 1] : [x, y])), true);
        vorm(V, laag, dp, M, { sx: 0.6, sy: 0.6, hx: 0.3, hy: 0.3, rw: 0.4, lw: 0.7, in: metaalIn(cx, cy, ww, hh, M, lod).concat(hoog && !zij ? [S(pad().M(cx - 1.8, cy - 1).L(cx + 1.4, cy - 1).M(cx - 1.8, cy + 0.6).L(cx + 1, cy + 0.6).M(cx - 1.8, cy + 2.2).L(cx + 1.6, cy + 2.2).d, M.d, 0.35, 0.8)] : []) });
      }
    } else if (kt.hanger === 'medaillon') {
      vorm(V, laag, ellips(hx, hy + 3.4, zij ? 1.2 : 2.8, 3.4), M, { sx: 0.6, sy: 0.6, hx: 0.3, hy: 0.3, rw: 0.4, lw: 0.7, in: metaalIn(hx, hy + 3.4, 2.8, 3.4, M, lod).concat(mid && !zij ? [S(ellips(hx, hy + 3.4, 1.9, 2.4), M.d, 0.35, 0.7)] : []) });
    } else if (kt.hanger === 'naam') {
      const ww = zij ? 1.2 : 6;
      vorm(V, laag, glad([[hx - ww, hy - 0.4], [hx + ww, hy - 0.4], [hx + ww, hy + 2.6], [hx - ww, hy + 2.6]], true, 0.4), M, { sx: 0.4, sy: 0.4, hx: 0.2, hy: 0.2, rw: 0.3, lw: 0.6,
        in: metaalIn(hx, hy + 1.1, ww, 1.5, M, lod).concat(mid && !zij ? [S(pad().M(hx - 4.6, hy + 1.8).Q(hx - 3.6, hy - 0.2, hx - 2.6, hy + 1.6).Q(hx - 1.4, hy + 0.2, hx - 0.4, hy + 1.6).Q(hx + 1, hy + 0.4, hx + 2, hy + 1.6).Q(hx + 3.4, hy + 0.2, hx + 4.4, hy + 1.4).d, M.d, 0.45, 0.85)] : []) });
    } else if (kt.hanger === 'iced') {
      const r = zij ? 1.6 : 4.4, cy = hy + r + 0.6;
      vorm(V, laag, ellips(hx, cy, zij ? 1.6 : r, r), M, { sx: 0.6, sy: 0.6, hx: 0.3, hy: 0.3, rw: 0.4, lw: 0.8, in: steentjes(hx, cy, zij ? 1.2 : r * 0.8, lod, zaadVan(stuk)) });
    }
  };
  // Punt op een polylijn op fractie t (gelijk verdeeld over de lengte).
  function langsPad(P, t) {
    let tot = 0; const l = [];
    for (let i = 0; i < P.length - 1; i++) { const d = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); l.push(d); tot += d; }
    let rest = t * tot;
    for (let i = 0; i < l.length; i++) { if (rest <= l[i] || i === l.length - 1) return lerpP(P[i], P[i + 1], Math.min(1, rest / (l[i] || 1))); rest -= l[i]; }
    return P[P.length - 1];
  }
  // Steentjes: witte facetten met een harde glinstering (alleen vanaf midden detail).
  function steentjes(cx, cy, r, lod, zaad) {
    const uit = [F(ellips(cx, cy, r, r), '#dfe9f2', 0.95)];
    if (lod === 0) return uit;
    let d = '', gl = '';
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2 + zaad, x = cx + Math.cos(a) * r * 0.6, y = cy + Math.sin(a) * r * 0.6;
      d += ellips(x, y, r * 0.28, r * 0.28);
      if (i % 2 === 0) gl += pad().M(x - r * 0.25, y).L(x + r * 0.25, y).M(x, y - r * 0.25).L(x, y + r * 0.25).d;
    }
    uit.push(F(d, '#a9bfd4', 0.55), F(ellips(cx, cy, r * 0.32, r * 0.32), '#c8d8e8', 1), S(gl, '#ffffff', 0.3, 0.95));
    return uit;
  }

  /* ---------------------------------------------------------------- sjaal en bandana ---- */
  TEKEN.sjaal = function (V, A, stuk) {
    const lod = A.lod, mid = lod >= 1, hoog = lod >= 2, id = stuk.id;
    const T = tonenStof(kleurHex(stuk.c, '#3a3d42')), T2 = stuk.c2 ? tonenStof(kleurHex(stuk.c2)) : null;
    const dik = id === 'gebreid' ? 6.4 : id === 'bandana' ? 3 : 4.6;
    const laag = 'sjaal';
    const l = A.hals(-1), r = A.hals(1);
    if (A.kant === 'zij') {
      const a = A.hals(-1), b = A.hals(1);
      const rol = glad([[a[0] - 2, a[1] - 3], [b[0] + 2, b[1] - 3.6], [b[0] + 3, b[1] + dik - 1], [lerp(a[0], b[0], 0.5), b[1] + dik + 1.4], [a[0] - 2.6, a[1] + dik]], true, 0.8);
      const inn = [F(ellips(lerp(a[0], b[0], 0.3), a[1], 3, 2), T.h, 0.4), korrelB(id, a[0] - 3, a[1] - 3, b[0] + 3, a[1] + dik + 2, T, lod)];
      vorm(V, laag, rol, T, { sx: 1.6, sy: 1, hx: 0.6, hy: 0.5, rw: 0.8, in: inn });
      if (id !== 'bandana') {
        const e = [b[0] + 2.4, b[1] + dik], lang = id === 'gebreid' ? 52 : 46;
        vorm(V, laag, glad([[e[0] - 4, e[1] - 1], [e[0] + 0.8, e[1] - 2], [e[0] + 2.6, e[1] + lang * 0.6], [e[0] + 2, e[1] + lang, 1], [e[0] - 3.4, e[1] + lang, 1], [e[0] - 3.6, e[1] + lang * 0.5]], true, 0.8), T,
          { sx: 1.4, sy: 1, hx: 0.6, hy: 0.4, rw: 0.8, in: [korrelB(id, e[0] - 4, e[1], e[0] + 3, e[1] + lang, T, lod), rand(id, e[0] - 3.4, e[0] + 2, e[1] + lang, T, mid)] });
      } else bandanaPunt(V, A, [b[0] + 2, b[1] + 1], T, T2, lod, 0.5);
      return;
    }
    if (A.kant === 'achter') {
      const n0 = A.romp.punt(0, A.yNek - 4);
      const d = glad([[l[0] - 3, l[1] - 2], [n0[0], n0[1] - 2], [r[0] + 3, r[1] - 2], [r[0] + 3.4, r[1] + dik - 1], [n0[0], n0[1] + dik], [l[0] - 3.4, l[1] + dik - 1]], true, 0.8);
      vorm(V, laag, d, T, { sx: 2, sy: 1, hx: 0.6, hy: 0.5, rw: 0.8, in: [korrelB(id, l[0] - 3, n0[1] - 3, r[0] + 3, n0[1] + dik, T, lod), mid ? S(glad([[l[0] - 2, l[1] + dik * 0.4], [n0[0], n0[1] + dik * 0.5], [r[0] + 2, r[1] + dik * 0.4]]), T.s, 0.9, 0.6) : null] });
      if (id === 'bandana') bandanaPunt(V, A, [n0[0], n0[1] + dik - 0.4], T, T2, lod, 0);
      return;
    }
    // voor: rol om de hals
    const m = A.romp.punt(0, A.yNek + 3);
    const rol = glad([[l[0] - 3.4, l[1] - 3], [m[0], m[1] - 3.4], [r[0] + 3.4, r[1] - 3], [r[0] + 4, r[1] + dik * 0.6], [m[0] + 2, m[1] + dik + 0.6], [l[0] - 4, l[1] + dik * 0.6]], true, 0.8);
    const rin = [F(ellips(m[0] + 4, m[1] + dik * 0.5, 6, dik * 0.5), T.s, 0.45), F(ellips(l[0] + 1, l[1] - 1, 3, 1.6), T.h, 0.45), korrelB(id, l[0] - 4, m[1] - 4, r[0] + 4, m[1] + dik + 1, T, lod)];
    if (mid) rin.push(S(glad([[l[0] - 2, l[1] + dik * 0.2], [m[0] - 2, m[1] + dik * 0.6], [r[0] + 2, r[1] + dik * 0.1]]), T.s, 0.9, 0.6));
    if (id === 'bandana') {
      vorm(V, laag, rol, T, { sx: 1.6, sy: 1, hx: 0.6, hy: 0.5, rw: 0.8, in: rin.concat(patroonStip(l[0] - 3, m[1] - 3, r[0] + 3, m[1] + dik, T2, T, lod)) });
      bandanaPunt(V, A, [m[0] + 1, m[1] + dik - 0.6], T, T2, lod, 0);
      return;
    }
    // twee panden hangen voor de borst, de linker over de rechter
    const lang = id === 'gebreid' ? 54 : 48, bx = m[0], by = m[1] + dik * 0.5;
    const pand = (dx, dl, w) => glad([[bx + dx - w, by], [bx + dx + w, by - 0.4], [bx + dx + w + 1.6, by + dl * 0.55], [bx + dx + w + 1.2, by + dl, 1], [bx + dx - w + 0.6, by + dl, 1], [bx + dx - w - 0.6, by + dl * 0.5]], true, 0.8);
    const w = id === 'gebreid' ? 6.4 : 5.4;
    const pR = pand(4.4, lang - 6, w), pL = pand(-3.4, lang, w);
    const ruit = stuk.pat === 'ruit';
    for (const [dpad, dx, dl, rw] of [[pR, 4.4, lang - 6, 0.8], [pL, -3.4, lang, 0]]) {
      const inn = [F(ellips(bx + dx + w * 0.5, by + dl * 0.5, w * 0.5, dl * 0.45), T.s, 0.35), korrelB(id, bx + dx - w - 1, by, bx + dx + w + 2, by + dl, T, lod), rand(id, bx + dx - w + 0.6, bx + dx + w + 1.2, by + dl, T, mid)];
      if (ruit && mid) inn.push(ruitPatroon(bx + dx - w - 1, by, bx + dx + w + 2, by + dl, T2 || T, hoog));
      if (mid) inn.push(S(glad([[bx + dx - w * 0.2, by + 4], [bx + dx, by + dl * 0.6], [bx + dx + w * 0.3, by + dl - 2]]), T.s, 0.8, 0.5));
      vorm(V, laag, dpad, T, { sx: 1.8, sy: 0.8, hx: 0.6, hy: 0.4, rw, in: inn });
    }
    vorm(V, laag, rol, T, { sx: 1.6, sy: 1, hx: 0.6, hy: 0.5, rw: 0.8, in: ruit && mid ? rin.concat([ruitPatroon(l[0] - 4, m[1] - 4, r[0] + 4, m[1] + dik + 1, T2 || T, hoog)]) : rin });
  };
  function korrelB(id, x0, y0, x1, y1, T, lod) {
    if (lod < 2) return null;
    let d = '';
    if (id === 'gebreid') { for (let y = y0 + 1; y < y1; y += 2.6) for (let x = x0 + 1; x < x1; x += 2.4) d += pad().M(x - 0.7, y).L(x, y + 1.1).L(x + 0.7, y).d; return S(d, T.d, 0.4, 0.45); }
    if (id === 'sjaal') { for (let y = y0 + 1; y < y1; y += 1.6) d += pad().M(x0, y).L(x1, y + 0.3).d; return S(d, T.h, 0.25, 0.15); }
    return null;
  }
  function rand(id, x0, x1, y, T, mid) {   // franje onderaan (kasjmier fijn, gebreid grof)
    if (!mid || id === 'bandana') return null;
    let d = '';
    const st = id === 'gebreid' ? 1.6 : 1.1, l = id === 'gebreid' ? 4.2 : 3;
    for (let x = x0 + 0.4; x < x1; x += st) d += pad().M(x, y - 0.4).L(x + 0.2, y + l).d;
    return S(d, T.b, id === 'gebreid' ? 0.8 : 0.5, 1);
  }
  function ruitPatroon(x0, y0, x1, y1, T2, hoog) {
    let d = '';
    for (let x = x0 + 2; x < x1; x += 4.2) d += pad().M(x, y0).L(x, y1).d;
    for (let y = y0 + 2; y < y1; y += 4.2) d += pad().M(x0, y).L(x1, y).d;
    return S(d, T2.s || T2.b, hoog ? 0.8 : 1.2, 0.5);
  }
  function patroonStip(x0, y0, x1, y1, T2, T, lod) {
    if (lod === 0) return [];
    const pc = T2 ? T2.b : HB.kleurHex(null, '#ecebe6');
    let d = '';
    for (let y = y0 + 1.6; y < y1; y += 3) for (let x = x0 + 1 + ((y * 7) % 3); x < x1; x += 3.6) d += ellips(x, y, 0.7, 0.55);
    return [F(d, pc, lod > 1 ? 0.8 : 0.55)];
  }
  function bandanaPunt(V, A, p, T, T2, lod, schuin) {
    const d = glad([[p[0] - 6, p[1] - 1], [p[0] + 6, p[1] - 1.4], [p[0] + 0.6 + schuin * 4, p[1] + 9, 1], [p[0] - 0.4, p[1] + 8.6, 1]], true, 0.7);
    vorm(V, 'sjaal', d, T, { sx: 1, sy: 0.6, hx: 0.5, hy: 0.4, rw: 0.6, in: [F(glad([[p[0] - 1, p[1]], [p[0] + 6, p[1] - 1], [p[0] + 0.6, p[1] + 9]], true), T.s, 0.4)].concat(patroonStip(p[0] - 6, p[1] - 1, p[0] + 6, p[1] + 9, T2, T, lod)) });
    vorm(V, 'sjaal', ellips(p[0], p[1] - 0.4, 2.2, 1.8), T, { sx: 0.6, sy: 0.4, hx: 0.3, hy: 0.2, rw: 0.4 });
  }

  /* ---------------------------------------------------------------- das en vlinderdas ---- */
  TEKEN.das = function (V, A, stuk) {
    const lod = A.lod, mid = lod >= 1, hoog = lod >= 2;
    const T = tonenLeer(kleurHex(stuk.c, '#1f2a44')), T2 = stuk.c2 ? tonenStof(kleurHex(stuk.c2)) : null;
    T.glim = mix(T.b, '#ffffff', 0.4);       // zijde: zachte glans
    if (A.kant === 'achter') return;
    const yK = A.yNek + 2, yE = A.taille + 4;
    if (A.kant === 'zij') {
      const p0 = A.romp.voor(yK + 4), p1 = A.romp.voor(yE - 6);
      vorm(V, 'das', glad([[p0[0] - 1.6, p0[1] - 2], [p0[0] + 1.2, p0[1] - 1.6], [p1[0] + 1.6, p1[1]], [p1[0] + 0.6, p1[1] + 3, 1], [p1[0] - 1, p1[1] + 1]], true, 0.7), T, { sx: 0.4, sy: 0.4, hx: 0.3, hy: 0.2, rw: 0.6 });
      return;
    }
    const P = (dx, y) => A.romp.punt(dx, y);
    // knoop onder de kraag, blad tot net boven de riem, smal bij de knoop en breed onderaan
    const knoop = glad([P(-2.6, yK - 1.6), P(2.6, yK - 1.8), P(1.8, yK + 3.6), P(-1.8, yK + 3.6)], true, 0.6);
    const blad = [P(-2, yK + 3.2), P(2, yK + 3.2), P(5, yE - 6), [...P(0.4, yE), 1], P(-4.4, yE - 6)];
    const inn = [F(glad([P(0.4, yK + 4), P(1.8, yK + 3.2), P(4.2, yE - 6), P(0.2, yE), P(0.6, yE - 8)], true), T.s, 0.45)];
    if (mid) inn.push(glans([P(-1.6, yK + 8), P(-2.4, yK + 18)], T, 0.9, 0.5));
    if (stuk.id === 'streepdas' && T2 && mid) {
      let d = '';
      for (let y = yK + 4; y < yE; y += 4.6) d += pad().M(...P(-5, y + 2.4)).L(...P(5, y - 2.4)).d;
      inn.push(S(d, T2.b, 1.4, 0.95));
    }
    if (hoog) inn.push(S(glad([P(-1.2, yE - 3), P(0.2, yE - 1.6), P(1.6, yE - 3)]), T.d, 0.3, 0.6));
    vorm(V, 'das', glad(blad, true, 0.5), T, { sx: 1.2, sy: 0.6, hx: 0.5, hy: 0.3, rw: 0.6, in: inn });
    vorm(V, 'das', knoop, T, { sx: 0.8, sy: 0.6, hx: 0.4, hy: 0.3, rw: 0.4, in: [mid ? S(glad([P(-1.4, yK + 0.4), P(0.6, yK + 2.8)]), T.s, 0.5, 0.7) : null] });
  };
  TEKEN.vlinderdas = function (V, A, stuk) {
    const lod = A.lod, T = tonenLeer(kleurHex(stuk.c, '#1c1c1f'));
    T.glim = mix(T.b, '#ffffff', 0.5);
    if (A.kant === 'achter') return;
    const y = A.yNek + 1.6;
    if (A.kant === 'zij') { const p = A.romp.voor(y + 2); vorm(V, 'das', ellips(p[0], p[1], 1.6, 2.4), T, { sx: 0.4, sy: 0.4 }); return; }
    const P = (dx, dy) => A.romp.punt(dx, y + dy);
    for (const sg of [-1, 1]) {
      const vl = glad([P(sg * 1.4, -1.2), P(sg * 6.4, -3.2), P(sg * 7.4, 0), P(sg * 6.4, 3.2), P(sg * 1.4, 1.2)], true, 0.7);
      vorm(V, 'das', vl, T, { sx: 0.8, sy: 0.6, hx: 0.4, hy: 0.3, rw: sg > 0 ? 0.6 : 0, in: lod > 0 ? [S(glad([P(sg * 2.2, -0.4), P(sg * 5.6, -1.6)]), T.glim, 0.5, 0.6), S(glad([P(sg * 2.6, 0.6), P(sg * 5.4, 1.6)]), T.s, 0.5, 0.6)] : [] });
    }
    vorm(V, 'das', glad([P(-1.6, -1.6), P(1.6, -1.6), P(1.6, 1.6), P(-1.6, 1.6)], true, 0.6), T, { sx: 0.3, sy: 0.3, hx: 0.2, hy: 0.2, rw: 0.3 });
  };

  /* ---------------------------------------------------------------- koord met pasje ---- */
  TEKEN.lanyard = function (V, A, stuk) {
    const lod = A.lod, mid = lod >= 1, kl = kleurHex(stuk.c, '#2f5596');
    const b = boog(A, 30), laag = 'ketting';
    if (A.kant === 'achter') { lijn(V, laag, glad(b.pts), kl, 1.6, 1, lijnB(A, 1.3)); return; }
    const d = b.zij ? glad(b.pts) : glad([b.pts[0], b.pts[1], [b.laag[0] - 1.2, b.laag[1] - 1]]) + glad([b.pts[4], b.pts[3], [b.laag[0] + 1.2, b.laag[1] - 1]]);
    lijn(V, laag, d, mix(kl, '#000000', 0.35), 2.2, 1, lijnB(A, 1.5));
    lijn(V, laag, d, kl, 1.5, 1, lijnB(A, 1.1));
    if (mid) lijn(V, laag, d, '#ffffff', 0.35, 0.5, { dash: [1.2, 2.4] });
    const M = tonenMetaal('#c0c4c8'), h = b.laag;
    vorm(V, laag, ellips(h[0], h[1], 1, 1.4), M, { sx: 0.2, sy: 0.2, lw: 0.6 });
    // pasje in een plastic hoesje: wit met een fotovakje en een gekleurde balk
    const zij = b.zij, w = zij ? 1 : 5.4, hh = 8, x = h[0] + (zij ? 0.6 : 0), y = h[1] + 1.2;
    const kaart = glad([[x - w, y, 1], [x + w, y, 1], [x + w, y + hh, 1], [x - w, y + hh, 1]], true);
    const inn = [];
    if (!zij && mid) inn.push(F(glad([[x - w, y + 0.2], [x + w, y + 0.2], [x + w, y + 2], [x - w, y + 2]], true), kl, 1), F(glad([[x - w + 1, y + 3], [x - w + 4, y + 3], [x - w + 4, y + 7], [x - w + 1, y + 7]], true), '#9aa0a8', 1),
      S(pad().M(x - 0.2, y + 4).L(x + w - 1, y + 4).M(x - 0.2, y + 5.6).L(x + w - 2, y + 5.6).d, '#7c7f84', 0.5, 1), S(pad().M(x - w + 0.6, y + 0.8).L(x - w + 3, y + hh - 1).d, '#ffffff', 0.5, 0.5));
    vorm(V, laag, kaart, tonenStof('#ecebe6'), { sx: 0.6, sy: 0.6, hx: 0.3, hy: 0.3, rw: 0.4, lw: 0.7, in: inn });
  };

  /* ---------------------------------------------------------------- pols ---- */
  // De linkerpols (persoon), een paar eenheden boven de hand; ligt de hand in de zak, dan zit de pols er ook in.
  function polsVan(A) {
    let sg = null;
    for (const s of [-1, 1]) if (A.arm[s].z === 1) sg = s;
    if (A.kant === 'zij') sg = 1;
    const a = A.arm[sg], h = A.hand[sg];
    if (h.verborgen) return null;
    const u = a.u, n = [-u[1], u[0]];       // u langs de onderarm naar de hand, n er haaks op
    const c = [a.pols[0] - u[0] * 3, a.pols[1] - u[1] * 3];
    const w = 4.1 * (A.lw || 1) * (A.fig === 'v' ? 0.9 : 1);
    const P = (du, dv) => [c[0] + u[0] * du + n[0] * dv, c[1] + u[1] * du + n[1] * dv];
    return { c, u, n, w, P, sg, ver: a.ver, zijde: h.sg, laag: a.ver ? 'pols-ver' : 'pols' };
  }
  function bandPad(p, du0, du1, ext) {
    const e = ext || 0;
    return glad([p.P(du0, -p.w - e), p.P(du1, -p.w - e), p.P(du1 + 0.3, 0), p.P(du1, p.w + e), p.P(du0, p.w + e), p.P(du0 - 0.3, 0)], true, 0.6);
  }
  const HORLOGE = {
    digitaal: { kast: 'recht', r: 3.4, kastKleur: 'eigen', band: 'rubber', wijzer: 'digitaal' },
    duik: { kast: 'rond', r: 3.6, kastKleur: 'metaal', band: 'schakel', wijzer: 'duik' },
    smart: { kast: 'recht', r: 3.3, kastKleur: 'eigen', band: 'rubber', wijzer: 'scherm' },
    tacwatch: { kast: 'rond', r: 3.9, kastKleur: 'eigen', band: 'stof', wijzer: 'veld' },
    chrono: { kast: 'rond', r: 3.6, kastKleur: 'metaal', band: 'leer', wijzer: 'chrono' },
    regent: { kast: 'rond', r: 3.4, kastKleur: 'metaal', band: 'schakel', wijzer: 'klassiek' },
    icedw: { kast: 'rond', r: 3.8, kastKleur: 'metaal', band: 'schakel', wijzer: 'iced' },
    damesgoud: { kast: 'rond', r: 2.5, kastKleur: 'metaal', band: 'schakel', wijzer: 'klassiek' },
    openwerk: { kast: 'rond', r: 3.7, kastKleur: 'metaal', band: 'leer', wijzer: 'open' },
  };
  TEKEN.horloge = function (V, A, stuk) {
    const p = polsVan(A);
    if (!p) return;
    const h = HORLOGE[stuk.id] || HORLOGE.duik, lod = A.lod, mid = lod >= 1, hoog = lod >= 2;
    const hex = kleurHex(stuk.c, '#8a9096');
    const metaal = h.kastKleur === 'metaal' || isMetaal(stuk.c) || stuk.mat === 'metaal';
    const K = metaal ? tonenMetaal(stuk.c && stuk.c.id === 'platina' ? '#d8dadc' : hex) : tonenLeer(hex);
    const B2 = stuk.c2 ? tonenStof(kleurHex(stuk.c2)) : null;
    // band
    const BT = h.band === 'schakel' ? K : h.band === 'leer' ? tonenLeer(metaal && B2 ? B2.b : '#3a2418') : h.band === 'stof' ? tonenStof(hex) : tonenLeer(hex);
    const bin = [];
    if (mid && h.band === 'schakel') { let d = ''; for (let du = -4.4; du < 4.6; du += 1.4) d += pad().M(...p.P(du, -p.w)).L(...p.P(du, p.w)).d; bin.push(S(d, K.d, 0.35, 0.8)); }
    if (mid && h.band === 'schakel') bin.push(...metaalIn(p.c[0], p.c[1], 2.5, p.w, K, lod));
    if (hoog && (h.band === 'leer' || h.band === 'stof')) bin.push(stiksel(glad([p.P(-4, -p.w + 0.7), p.P(-4, p.w - 0.7)]), BT.h, 0.25, 0.6));
    vorm(V, p.laag, bandPad(p, -4.6, 4.6, 0.5), BT, { sx: 0.8, sy: 0.6, hx: 0.4, hy: 0.3, rw: 0.4, lw: 0.8, in: bin });
    if (A.kant === 'achter') return;   // de kast zit aan de bovenkant van de pols: van achteren alleen de band
    // kast, naar buiten en iets naar je toe gedraaid
    const kx = p.c[0] + p.n[0] * p.zijde * 0.6, ky = p.c[1] + p.n[1] * p.zijde * 0.6, r = h.r * (A.kant === 'zij' ? 0.85 : 1);
    const kast = h.kast === 'rond' ? ellips(kx, ky, r, r) : glad([[kx - r, ky - r * 1.1, 1], [kx + r, ky - r * 1.1, 1], [kx + r, ky + r * 1.1, 1], [kx - r, ky + r * 1.1, 1]], true, 0.5);
    const kin = metaal ? metaalIn(kx, ky, r, r, K, lod) : [glans([[kx - r * 0.6, ky - r * 0.9], [kx + r * 0.2, ky - r * 1.05]], K, 0.4, 0.8)];
    if (h.wijzer === 'iced') kin.push(...steentjes(kx, ky, r, lod, zaadVan(stuk)).slice(0, 2));
    vorm(V, p.laag, kast, K, { sx: 0.6, sy: 0.6, hx: 0.3, hy: 0.3, rw: 0.5, lw: 0.9, in: kin });
    const ri = r * (h.wijzer === 'duik' || h.wijzer === 'iced' ? 0.72 : 0.82);
    const wijzer = h.wijzer === 'digitaal' ? '#8fa38a' : h.wijzer === 'scherm' ? '#0c0e14' : h.wijzer === 'open' ? '#5a5560' : h.wijzer === 'duik' ? (B2 ? B2.b : '#1c1c22') : h.wijzer === 'veld' ? '#22241e' : '#ecebe6';
    const vlakD = h.kast === 'rond' ? ellips(kx, ky, ri, ri) : glad([[kx - ri, ky - ri * 1.05, 1], [kx + ri, ky - ri * 1.05, 1], [kx + ri, ky + ri * 1.05, 1], [kx - ri, ky + ri * 1.05, 1]], true, 0.5);
    vlak(V, p.laag, vlakD, wijzer, 1);
    if (!mid) return;
    // wijzerplaat
    if (h.wijzer === 'digitaal') lijn(V, p.laag, pad().M(kx - ri * 0.6, ky).L(kx - ri * 0.1, ky).M(kx + ri * 0.1, ky).L(kx + ri * 0.6, ky).d, '#1e2a1c', 0.6, 1);
    else if (h.wijzer === 'scherm') { vlak(V, p.laag, ellips(kx, ky, ri * 0.55, ri * 0.55), '#2f6b8a', 0.8); lijn(V, p.laag, pad().M(kx - ri * 0.3, ky).L(kx + ri * 0.3, ky).d, '#d8f0ff', 0.4, 0.9); }
    else if (h.wijzer === 'open') { lijn(V, p.laag, ellips(kx - ri * 0.2, ky + ri * 0.1, ri * 0.45, ri * 0.45), '#c9a54a', 0.4, 1); lijn(V, p.laag, ellips(kx + ri * 0.3, ky - ri * 0.3, ri * 0.28, ri * 0.28), '#c0c4c8', 0.35, 1); }
    else {
      const wc = h.wijzer === 'veld' ? '#e9f0c0' : h.wijzer === 'duik' ? '#ecebe6' : '#1c1c1f';
      lijn(V, p.laag, pad().M(kx, ky).L(kx - ri * 0.1, ky - ri * 0.7).M(kx, ky).L(kx + ri * 0.5, ky + ri * 0.15).d, wc, 0.35, 1);
      if (h.wijzer === 'chrono' && hoog) for (const [dx, dy] of [[-0.4, 0.3], [0.4, 0.3]]) lijn(V, p.laag, ellips(kx + ri * dx, ky + ri * dy, ri * 0.22, ri * 0.22), '#7c7f84', 0.25, 1);
      if (hoog) { let d = ''; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; d += pad().M(kx + Math.cos(a) * ri * 0.82, ky + Math.sin(a) * ri * 0.82).L(kx + Math.cos(a) * ri * 0.95, ky + Math.sin(a) * ri * 0.95).d; } lijn(V, p.laag, d, wc, 0.25, 0.85); }
    }
    // glas: één harde weerkaatsing
    lijn(V, p.laag, pad().M(kx - ri * 0.6, ky - ri * 0.1).L(kx - ri * 0.1, ky - ri * 0.62).d, '#ffffff', 0.4, 0.75);
    if (h.wijzer === 'duik' || h.wijzer === 'iced') lijn(V, p.laag, ellips(kx, ky, (r + ri) / 2, (r + ri) / 2), h.wijzer === 'iced' ? '#e9f2fa' : (B2 ? B2.d : K.d), (r - ri) * 0.8, 0.9, h.wijzer === 'iced' ? { dash: [0.5, 0.4] } : null);
    vlak(V, p.laag, ellips(kx + p.u[0] * 0 + (h.kast === 'rond' ? r + 0.3 : r + 0.4) * (p.zijde > 0 ? 1 : -1) * Math.abs(p.n[0]) , ky + (r + 0.3) * p.n[1] * (p.zijde > 0 ? 1 : -1), 0.6, 0.6), K.b, 1);    // kroontje
  };
  TEKEN.band = function (V, A, stuk) {
    const p = polsVan(A);
    if (!p) return;
    const id = stuk.id, lod = A.lod, mid = lod >= 1, hoog = lod >= 2;
    const hex = kleurHex(stuk.c, '#c0c4c8');
    if (id === 'kralen') {   // drie strengen kralen in de varianten
      const kl = stuk.pat === 'regenboog' ? ['#a3262a', '#d9792b', '#e0c043', '#2f8a4a', '#2f5596', '#6e4f86'] : stuk.c && stuk.c.id === 'houtkleur' ? ['#8a5a32', '#6e4426', '#a0703e'] :
        stuk.c && stuk.c.id === 'tijgeroog' ? ['#8a5a1a', '#b07a2a', '#5a3a12'] : [hex, stuk.c2 ? kleurHex(stuk.c2) : mix(hex, '#000000', 0.2)];
      for (let s = 0; s < (mid ? 3 : 1); s++) {
        let i = 0;
        for (let v = -p.w; v <= p.w + 0.1; v += 1.3) {
          const q = p.P(-2 + s * 1.7, v), c = kl[(i++ + s) % kl.length];
          vlak(V, p.laag, ellips(q[0], q[1], 0.75, 0.75), c, 1);
          if (hoog) vlak(V, p.laag, ellips(q[0] - 0.25, q[1] - 0.25, 0.25, 0.25), '#ffffff', 0.7);
        }
      }
      return;
    }
    if (id === 'armband') {
      const T = tonenLeer(hex);
      vorm(V, p.laag, bandPad(p, -1.6, 1.6, 0.4), T, { sx: 0.4, sy: 0.4, hx: 0.3, hy: 0.2, rw: 0.4, lw: 0.8, in: [hoog ? stiksel(glad([p.P(-1, -p.w), p.P(-1, p.w)]), T.h, 0.25, 0.6) : null, mid ? glans([p.P(0.3, -p.w * 0.6), p.P(0.3, -p.w * 0.1)], T, 0.4, 0.6) : null] });
      const M = tonenMetaal('#c0c4c8'), q = p.P(0, p.w * p.zijde * 0.2);
      vorm(V, p.laag, ellips(q[0], q[1], 1.2, 1.2), M, { sx: 0.2, sy: 0.2, lw: 0.5, in: metaalIn(q[0], q[1], 1.2, 1.2, M, lod) });
      return;
    }
    const M = tonenMetaal(hex);
    if (id === 'bangle') {
      vorm(V, p.laag, bandPad(p, -0.9, 0.9, 1.1), M, { sx: 0.3, sy: 0.3, hx: 0.2, hy: 0.2, rw: 0.4, lw: 0.8, in: metaalIn(p.c[0], p.c[1], 1, p.w, M, lod) });
      return;
    }
    vorm(V, p.laag, bandPad(p, -1.1, 1.1, 0.45), M, { sx: 0.3, sy: 0.3, hx: 0.2, hy: 0.2, rw: 0.3, lw: 0.7, in: metaalIn(p.c[0], p.c[1], 1.1, p.w, M, lod) });
    if (!mid) return;
    if (id === 'tennis') { let d = ''; for (let v = -p.w + 0.8; v < p.w; v += 1.4) { const q = p.P(0, v); d += ellips(q[0], q[1], 0.55, 0.55); } vlak(V, p.laag, d, '#e9f2fa', 1); if (hoog) for (let v = -p.w + 0.8; v < p.w; v += 2.8) { const q = p.P(0, v); lijn(V, p.laag, pad().M(q[0] - 0.5, q[1]).L(q[0] + 0.5, q[1]).d, '#ffffff', 0.25, 1); } }
    else { let d = ''; for (let v = -p.w; v < p.w; v += 1.2) d += pad().M(...p.P(-1, v)).L(...p.P(1, v + 0.6)).d; lijn(V, p.laag, d, M.d, id === 'schakelarm' ? 0.4 : 0.3, 0.8); }
  };

  const uit = { teken, snitten: SNITTEN, KETTING, HORLOGE };
  if (Snit && Snit.zet) Snit.zet('nek-pols', uit);
  if (NODE) module.exports = uit;
  else wortel.OW.Persoon.snitB['nek-pols'] = uit;
}(typeof globalThis !== 'undefined' ? globalThis : this));
