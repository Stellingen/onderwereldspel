/* Persoon: snitfamilie ring en handen (M3-K deel B; ontwerp 06 v2 §2.1, §3.4; docs/revamp/bouw/STIJL.md §1).
 *
 * Ringen (trouwring, siliconen, duimring, zegelring, mat, onyx, familiering, zwarte diamant, cocktailring, de Peetvader) aan de
 * ringvinger van de linkerhand, en handschoenen (werk, fiets zonder vingertoppen, dun leer, tactisch, kant, rijhandschoen,
 * gouden knokkels, wegwerp, motor), bokswraps en wanten over beide handen. De vormen volgen de hand van de tekenlijst
 * (hulpB.verrijk: hand.P met dezelfde rekenregel), zodat een handschoen precies over de hand valt; een hand in de zak
 * krijgt niets.
 */
(function (wortel) {
  'use strict';
  const NODE = typeof module === 'object' && module && module.exports;
  const HB = NODE ? require('./hoed.js').hulpB : (wortel.OW.Persoon.snitB || {}).hulp;
  if (!HB) throw new Error('snit/ring-handen: laad eerst snit/hoed.js');
  const Snit = NODE ? require('./register.js') : wortel.OW.Persoon.Snit;
  const { vorm, vlak, lijn, stiksel, tonenMetaal, tonenLeer, tonenStof, kleurHex, isMetaal, glans, metaalIn, verrijk, zaadVan, mix, glad, ellips, pad, lerp, F, S } = HB;

  const SNITTEN = ['ring', 'handschoen', 'wraps', 'want'];
  // Ring per stuk: breedte van de band, kop (geen, zegel, steen), steenkleur.
  const RING = {
    trouw: { band: 0.9 }, silicoon: { band: 1.2, mat: true }, duim: { band: 1.3, duim: true }, zegel: { band: 1, kop: 'zegel' },
    matring: { band: 1.3, mat: true }, onyx: { band: 1, kop: 'steen', steen: '#141418' }, famring: { band: 1.1, kop: 'zegel', wapen: true },
    zwartdiamant: { band: 0.9, kop: 'diamant', steen: '#18181e' }, cocktail: { band: 0.9, kop: 'groot' }, peetvader: { band: 1.4, kop: 'peet', steen: '#141418' },
  };
  const STEEN = { robijn: '#a3172a', smaragd: '#1f7a4a', saffier: '#1f3f9a', onyx: '#141418' };

  function teken(V, R, stuk, c) {
    const A = verrijk(V, R, c);
    const f = TEKEN[stuk.snit];
    if (!f) return { melding: 'onbekende snit ' + stuk.snit };
    f(V, A, stuk);
    return { verbergt: [] };
  }
  const TEKEN = {};
  const linksSg = (A) => { if (A.kant === 'zij') return 1; for (const s of [-1, 1]) if (A.arm[s].z === 1) return s; return 1; };
  const laagVan = (A, sg, basis) => (A.hand[sg].zicht === 'ver' ? basis + '-ver' : basis);

  /* ---------------------------------------------------------------- ring ---- */
  TEKEN.ring = function (V, A, stuk) {
    const sg = linksSg(A), h = A.hand[sg];
    if (h.verborgen) return;
    const r = RING[stuk.id] || RING.trouw, lod = A.lod, mid = lod >= 1, hoog = lod >= 2;
    const hex = kleurHex(stuk.c, '#c9a54a');
    const metaal = !r.mat && (isMetaal(stuk.c) || stuk.mat === 'metaal' || stuk.mat === 'steen' || /goud|zilver|staal/.test((stuk.c && stuk.c.id) || ''));
    const M = metaal ? tonenMetaal(hex) : tonenLeer(r.mat ? mix(hex, '#3a3d42', 0.2) : hex);
    if (r.mat) M.glim = mix(M.b, '#ffffff', 0.25);
    const P = h.P, laag = laagVan(A, sg, 'ring');
    const vuist = h.vorm === 'vuist';
    // ringvinger: tussen de vingerlijnen op v ≈ 1,4 en 3,9 (open hand); bij een vuist op de knokkelrij
    const u = r.duim ? 15 : vuist ? 15.6 : 23.4, v0 = r.duim ? -9.2 : vuist ? 1.2 : 1.3, v1 = r.duim ? -4.6 : vuist ? 4.4 : 4.1;
    const bw = r.band * (lod === 0 ? 1.5 : 1);
    const band = glad([P(u - bw / 2, v0 - 0.2), P(u + bw / 2, v0 - 0.2), P(u + bw / 2 + 0.2, (v0 + v1) / 2), P(u + bw / 2, v1 + 0.2), P(u - bw / 2, v1 + 0.2), P(u - bw / 2 - 0.2, (v0 + v1) / 2)], true, 0.6);
    const inn = metaal ? [F(glad([P(u - bw / 2, v0), P(u + bw / 2, v0), P(u + bw / 2, (v0 + v1) / 2), P(u - bw / 2, (v0 + v1) / 2)], true), M.lucht, 0.6)] : [];
    if (mid) inn.push(S(glad([P(u - bw * 0.15, v0 + 0.4), P(u - bw * 0.15, v0 + (v1 - v0) * 0.45)]), M.glim, 0.35, 0.95));
    vorm(V, laag, band, M, { sx: 0.3, sy: 0.3, hx: 0.2, hy: 0.15, rw: 0.2, lw: 0.6, in: inn });
    if (!r.kop || h.palm) return;
    // kop op de handrug: zegel, steen of groot
    const c = P(u, (v0 + v1) / 2 - (r.duim ? 0 : 0.2)), s = h.s;
    if (r.kop === 'zegel' || r.kop === 'peet') {
      const rr = (r.kop === 'peet' ? 2.3 : 1.7) * s;
      vorm(V, laag, ellips(c[0], c[1], rr, rr * 0.9), M, { sx: 0.3, sy: 0.3, hx: 0.2, hy: 0.2, rw: 0.3, lw: 0.6, in: metaalIn(c[0], c[1], rr, rr * 0.9, M, lod) });
      if (r.kop === 'peet') { vlak(V, laag, ellips(c[0], c[1], rr * 0.62, rr * 0.55), r.steen, 1); if (mid) vlak(V, laag, ellips(c[0] - rr * 0.2, c[1] - rr * 0.2, rr * 0.18, rr * 0.14), '#ffffff', 0.8); }
      else if (mid) lijn(V, laag, r.wapen ? pad().M(c[0] - rr * 0.4, c[1] - rr * 0.4).L(c[0] + rr * 0.4, c[1] - rr * 0.4).L(c[0], c[1] + rr * 0.5).Z().d : ellips(c[0], c[1], rr * 0.55, rr * 0.5), M.d, 0.3, 0.9);
      return;
    }
    const kl = r.kop === 'groot' ? STEEN[stuk.c && stuk.c.id] || '#a3172a' : r.steen || '#141418';
    const rr = (r.kop === 'groot' ? 2.1 : r.kop === 'diamant' ? 1.4 : 1.5) * s;
    vorm(V, laag, ellips(c[0], c[1], rr + 0.4, rr * 0.9 + 0.4), M, { sx: 0.2, sy: 0.2, lw: 0.6 });
    vlak(V, laag, ellips(c[0], c[1], rr, rr * 0.9), kl, 1);
    if (mid) {
      vlak(V, laag, pad().M(c[0] - rr, c[1]).L(c[0], c[1] - rr * 0.9).L(c[0] + rr, c[1]).L(c[0], c[1] + rr * 0.9).Z().d, mix(kl, '#ffffff', 0.3), 0.45);
      vlak(V, laag, ellips(c[0] - rr * 0.35, c[1] - rr * 0.35, rr * 0.25, rr * 0.2), '#ffffff', 0.9);
    }
  };

  /* ---------------------------------------------------------------- handschoenen ---- */
  // De vormen van de hand uit de tekenlijst (open hand, duim, vuist), iets ruimer voor de stof.
  const OPEN = [[-4, 5.0], [3, 5.9], [9.5, 6.9], [15, 7.0], [19.2, 6.5], [23, 5.5], [25.6, 4.3], [26.4, 3.1, 1], [28.6, 2.6], [30.0, 1.5], [29.6, 0.7, 1], [31.8, 0.1],
    [33.0, -1.1], [32.4, -2.1, 1], [31.8, -3.1], [30.4, -4.4], [28.2, -5.2], [24, -5.7], [17, -6.5], [10, -6.2], [3, -5.2], [-4, -4.6]];
  const DUIM = [[1, -4.2], [5.5, -7.4], [11, -9.0], [16, -9.2], [20, -8.3], [23.2, -6.6], [24.0, -5.0], [22.6, -4.2], [19, -4.7], [14.5, -4.4], [9.5, -3.2], [5, -2.2]];
  const VUIST = [[-3, 5.6], [4, 6.6], [10, 7.4], [15.5, 7], [18.4, 4.6], [19.2, 0.4], [18, -4], [14, -6.6], [7, -7], [0, -5.8], [-3, -4.8]];
  const VUISTDUIM = [[2, -5.2], [8, -8.6], [13, -8.6], [16, -6.4], [14, -4.8], [8, -4.6]];
  const ruim = (pts, e) => pts.map(([u, v, h]) => [u * (1 + e * 0.01), v * (1 + e * 0.06), h]);
  const P2 = (P, pts) => pts.map(([u, v, h]) => { const q = P(u, v); if (h) q.push(1); return q; });
  // Per stuk: materiaal, manchet, vingers open, extra's.
  const HANDSCHOEN = {
    werkhand: { mat: 'stof', manchet: 5, ruim: 1.6, palm: '#c9b48a', naden: true },
    fietshand: { mat: 'stof', manchet: 2, ruim: 0.6, open: true, klitteband: true, gaas: true },
    lederhand: { mat: 'leer', manchet: 2.4, ruim: 0.4, naden: true },
    tachand: { mat: 'stof', manchet: 4, ruim: 1.2, knokkel: 'kap', open: false },
    kanthand: { mat: 'kant', manchet: 3, ruim: 0.2 },
    rijhand: { mat: 'leer', manchet: 1.6, ruim: 0.4, gaatjes: true, knokkelgat: true },
    goudhand: { mat: 'leer', manchet: 2.4, ruim: 0.6, knokkel: 'goud' },
    wegwerp: { mat: 'latex', manchet: 3.4, ruim: 0.2 },
    motorhand: { mat: 'leer', manchet: 8, ruim: 1.4, knokkel: 'kap', kap2: true },
  };
  function handen(A, f) {
    for (const sg of [-1, 1]) {
      const h = A.hand[sg];
      if (h.verborgen) continue;
      if (A.kant === 'zij' && h.zicht === 'ver' && A.lod === 0) continue;
      f(sg, h);
    }
  }
  TEKEN.handschoen = function (V, A, stuk) {
    const g = HANDSCHOEN[stuk.id] || HANDSCHOEN.lederhand, lod = A.lod, mid = lod >= 1, hoog = lod >= 2;
    const hex = kleurHex(stuk.c, '#1c1c1f');
    const T = g.mat === 'leer' || g.mat === 'latex' ? tonenLeer(hex) : tonenStof(hex);
    if (g.mat === 'latex') T.glim = '#ffffff';
    const T2 = stuk.c2 ? tonenStof(kleurHex(stuk.c2)) : null;
    handen(A, (sg, h) => {
      const P = h.P, laag = laagVan(A, sg, 'handschoen'), vuist = h.vorm === 'vuist';
      const rand = h.sg > 0 ? 0.8 : 0;
      const huid = A.huid || { b: '#c99670', s: '#af7251', d: '#975d43', h: '#dcb18d', l: '#503325', r: '#dcb18d' };
      // manchet om de pols
      const m = g.manchet;
      const man = glad(P2(P, [[-4 - m, 5.6 + g.ruim + m * 0.1], [-1, 5.8 + g.ruim], [-1, -5.2 - g.ruim], [-4 - m, -5.2 - g.ruim - m * 0.1]]), true, 0.6);
      const mi = [];
      if (g.klitteband && mid) mi.push(F(glad(P2(P, [[-4.6, 5], [-1.6, 5.2], [-1.6, -4.6], [-4.6, -4.8]]), true), T2 ? T2.b : T.d, 0.9));
      if (hoog) mi.push(stiksel(glad(P2(P, [[-1.6, 5.6], [-1.6, -5]])), T.h, 0.25, 0.6));
      if (g.mat === 'kant') mi.push(...kant(P, -4 - m, -1, -5.4, 5.6, T, lod));
      // hand
      const massa = vuist ? ruim(VUIST, g.ruim) : ruim(OPEN, g.ruim);
      const duim = vuist ? ruim(VUISTDUIM, g.ruim) : ruim(DUIM, g.ruim);
      const inn = [F(ellips(...P(9.5, 1.6), 3.8 * h.s, 5.2 * h.s), T.h, 0.4), F(glad(P2(P, [[24, -5.7], [28.2, -5.2], [31.8, -3.1], [29.6, -2.6], [25.4, -3.6]]), true), T.s, 0.5)];
      if (!vuist && mid) inn.push(S(glad(P2(P, [[21.4, 1.4], [25.8, 1.2], [29.6, 0.7]])), T.d, 0.8, 0.85), S(glad(P2(P, [[21.2, 3.9], [24.2, 3.6], [26.4, 3.1]])), T.s, 0.7, 0.75), S(glad(P2(P, [[22.4, -1.3], [27.6, -1.6], [32.4, -2.1]])), T.s, 0.7, 0.75));
      if (g.naden && hoog) inn.push(stiksel(glad(P2(P, [[4, 2.2], [9.5, 2.8], [14.5, 3.4]])), T.h, 0.25, 0.6), stiksel(glad(P2(P, [[3.5, -1.6], [9, -0.8], [14.5, -0.6]])), T.h, 0.25, 0.6));
      if (g.mat === 'leer' || g.mat === 'latex') inn.push(glans(P2(P, [[6, -2], [14, -2.6]]), T, g.mat === 'latex' ? 0.8 : 0.6, g.mat === 'latex' ? 0.8 : 0.55));
      if (g.gaas && mid) { let d = ''; for (let u = 2; u < 18; u += 1.6) for (let v = -5; v < 6; v += 1.6) d += ellips(...P(u, v), 0.3, 0.3); inn.push(F(d, T.d, 0.55)); }
      if (g.gaatjes && hoog) { let d = ''; for (let u = 18; u < 30; u += 2.4) d += ellips(...P(u, 0.4), 0.3, 0.3) + ellips(...P(u, -2.4), 0.3, 0.3); inn.push(F(d, T.d, 0.9)); }
      if (g.knokkelgat && mid && !h.palm) inn.push(F(ellips(...P(12, 0.4), 3.4 * h.s, 2.2 * h.s), huid.b, 1));
      if (g.palm && h.palm) inn.push(F(glad(P2(P, [[-2, 5], [20, 6], [20, -6], [-2, -5]]), true), g.palm, 0.8));
      if (g.mat === 'kant') inn.push(...kant(P, -1, 30, -6, 7, T, lod));
      if (g.open) {   // vingers vrij: huid vanaf de middelste kootjes
        inn.push(F(glad(P2(P, [[22, 6.8], [34, 6], [34, -6], [22, -6.4]]), true), huid.b, 1));
        if (mid) inn.push(S(glad(P2(P, [[22.4, 6.4], [22.2, -6]])), T.d, 0.9, 0.9), S(glad(P2(P, [[25.8, 1.2], [29.6, 0.7]])), huid.d, 0.6, 0.8), F(glad(P2(P, [[29, -2.6], [33, -1.2], [31.8, -3.1]]), true), huid.s, 0.5));
      }
      const kantA = g.mat === 'kant' ? 0.85 : 1;
      vorm(V, laag, man, T, { sx: 0.6, sy: 0.6, hx: 0.4, hy: 0.3, rw: rand * 0.6, in: mi });
      const handT = g.mat === 'kant' ? Object.assign({}, T, { b: mix(T.b, huid.b, 0.35), h: mix(T.h, huid.h, 0.4) }) : T;
      void kantA;
      vorm(V, laag, glad(P2(P, massa), true, 0.9), handT, { sx: 2.2, sy: 1, hx: 0.9, hy: 0.6, rw: rand, in: inn });
      // duim
      const din = [F(ellips(...P(8.5, -6.2), 2.6 * h.s, 3.6 * h.s), T.h, 0.35)];
      if (g.open && !vuist) din.push(F(glad(P2(P, [[18, -9.6], [24.6, -7], [24.6, -4.4], [18, -4.2]]), true), huid.b, 1));
      vorm(V, laag, glad(P2(P, duim), true), handT, { sx: 1.4, sy: 0.8, hx: 0.8, hy: 0.5, rw: rand * 0.7, in: din });
      // knokkels: harde kap of goud
      if (g.knokkel && !h.palm) {
        const K = g.knokkel === 'goud' ? tonenMetaal('#c9a54a') : tonenLeer(mix(hex, '#000000', 0.25));
        const ku = vuist ? 16 : 17;
        const kap = glad(P2(P, [[ku - 3, 6.4], [ku + 2.6, 6.2], [ku + 3, -5.6], [ku - 2.6, -5.8]]), true, 0.7);
        const kin = g.knokkel === 'goud' ? metaalIn(...P(ku, 0), 2.6, 4, K, lod) : [glans(P2(P, [[ku - 1.6, -4], [ku - 1.6, 2]]), K, 0.6, 0.6)];
        if (mid) for (const v of [4.4, 1.4, -1.6, -4.4]) kin.push(F(ellips(...P(ku, v), 1.1 * h.s, 1.1 * h.s), K.h, 0.5));
        vorm(V, laag, kap, K, { sx: 0.6, sy: 0.4, hx: 0.3, hy: 0.3, rw: 0.4, lw: 0.8, in: kin });
        if (g.kap2) vorm(V, laag, glad(P2(P, [[3, 5.4], [9, 5.6], [9, -5], [3, -4.8]]), true, 0.7), K, { sx: 0.6, sy: 0.4, hx: 0.3, hy: 0.3, rw: 0.4, lw: 0.8 });
      }
    });
  };
  function kant(P, u0, u1, v0, v1, T, lod) {   // kant: open bloemetjes en een schulprand (alleen vanaf midden detail)
    if (lod === 0) return [];
    let d = '';
    for (let u = u0 + 1.4; u < u1; u += 3) for (let v = v0 + 1.2; v < v1; v += 3) d += ellips(...P(u + (v % 2), v), 0.8, 0.8);
    return [S(d, T.d, lod > 1 ? 0.35 : 0.5, 0.8)];
  }

  // Bokswraps: banden schuin om pols en knokkels, vingers vrij.
  TEKEN.wraps = function (V, A, stuk) {
    const lod = A.lod, mid = lod >= 1, T = tonenStof(kleurHex(stuk.c, '#a3262a'));
    handen(A, (sg, h) => {
      const P = h.P, laag = laagVan(A, sg, 'handschoen'), vuist = h.vorm === 'vuist';
      const tot = vuist ? 17 : 20;
      const d = glad(P2(P, [[-7, 6.2], [tot, 7.4], [tot + 0.4, -6.8], [-7, -5.6]]), true, 0.6);
      const inn = [F(ellips(...P(8, 1), 4 * h.s, 5 * h.s), T.h, 0.35)];
      if (mid) { let l = ''; for (let u = -6; u < tot; u += 3.2) l += glad(P2(P, [[u, 6.4], [u + 3.6, -6]])); inn.push(S(l, T.s, 0.6, 0.8)); }
      if (mid) inn.push(S(glad(P2(P, [[-6.4, 6], [-6.4, -5.4]])), T.d, 0.7, 0.8));
      vorm(V, laag, d, T, { sx: 1.2, sy: 0.8, hx: 0.6, hy: 0.4, rw: h.sg > 0 ? 0.6 : 0, in: inn });
      if (!vuist) vorm(V, laag, glad(P2(P, [[2, -4.2], [9, -8.8], [13, -8.6], [13, -4.6], [6, -2.4]]), true, 0.7), T, { sx: 0.6, sy: 0.4, hx: 0.4, hy: 0.3, rw: 0 });
    });
  };
  // Wanten: één zak voor de vingers en een losse duim; gebreid, met een noors patroon als variant.
  TEKEN.want = function (V, A, stuk) {
    const lod = A.lod, mid = lod >= 1, hoog = lod >= 2, T = tonenStof(kleurHex(stuk.c, '#3a3d42')), T2 = stuk.c2 ? tonenStof(kleurHex(stuk.c2)) : null;
    handen(A, (sg, h) => {
      const P = h.P, laag = laagVan(A, sg, 'handschoen');
      const zak = [[-8, 7.2], [6, 8.2], [18, 8.4], [27, 7], [31.6, 3], [32.4, -1.4], [29.6, -5.6], [22, -7.4], [10, -7], [-8, -6.2]];
      const inn = [F(ellips(...P(12, 1), 6 * h.s, 6 * h.s), T.h, 0.35), F(glad(P2(P, [[22, -7.4], [29.6, -5.6], [32.4, -1.4], [27, -2], [20, -4]]), true), T.s, 0.5)];
      if (hoog) { let d = ''; for (let u = -6; u < 30; u += 2.4) for (let v = -6; v < 7; v += 2.6) d += pad().M(...P(u, v - 0.7)).L(...P(u + 1, v)).L(...P(u, v + 0.7)).d; inn.push(S(d, T.d, 0.3, 0.45)); }
      if (stuk.pat === 'noors' && mid) {
        const pc = T2 ? T2.b : '#ecebe6';
        let d = '';
        for (let u = 4; u < 26; u += 5) d += pad().M(...P(u, 0)).L(...P(u + 1.6, -2)).L(...P(u + 3.2, 0)).L(...P(u + 1.6, 2)).Z().d;
        inn.push(F(d, pc, 0.95), S(glad(P2(P, [[-2, 5.6], [-2, -5]])) + glad(P2(P, [[1, 5.8], [1, -5.2]])), pc, 0.9, 0.95));
      }
      const man = glad(P2(P, [[-9, 7.4], [-3, 7.6], [-3, -6.4], [-9, -6.4]]), true, 0.6);
      vorm(V, laag, man, T, { sx: 0.6, sy: 0.4, hx: 0.4, hy: 0.3, rw: 0, in: mid ? [S(glad(P2(P, [[-8, 7]])) + glad(P2(P, [[-6, 7.4], [-6, -6.2]])), T.s, 0.5, 0.7)] : [] });
      vorm(V, laag, glad(P2(P, zak), true, 0.9), T, { sx: 2.2, sy: 1, hx: 0.9, hy: 0.6, rw: h.sg > 0 ? 0.8 : 0, in: inn });
      vorm(V, laag, glad(P2(P, [[1, -5], [6, -9.4], [13, -10.6], [17.6, -9], [17, -6], [10, -5.4], [5, -3.6]]), true), T, { sx: 1.2, sy: 0.7, hx: 0.6, hy: 0.4, rw: 0, in: [F(ellips(...P(9, -8), 2.4 * h.s, 1.6 * h.s), T.h, 0.35)] });
    });
  };

  const uit = { teken, snitten: SNITTEN, RING, HANDSCHOEN };
  if (Snit && Snit.zet) Snit.zet('ring-handen', uit);
  if (NODE) module.exports = uit;
  else wortel.OW.Persoon.snitB['ring-handen'] = uit;
}(typeof globalThis !== 'undefined' ? globalThis : this));
