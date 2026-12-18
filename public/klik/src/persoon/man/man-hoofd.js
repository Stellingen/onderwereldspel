/* De man: het hoofd (PC1). Gezicht, oren, nek, stoppels en baard, littekens en een tatoeage in de hals, van voren en in
 * profiel. Haar staat in man-haar.js.
 *
 *   Man.hoofdVoor(ctx, c)          schedel, gezicht, oren, baard, haar (van voren)
 *   Man.nekVoor(ctx, c, onderY)    nek van de kaak tot onderY (de kraag tekent eroverheen)
 *   Man.hoofdProfiel(ctx, c)       hetzelfde hoofd in profiel, kijkt naar links
 *   Man.nekProfiel(ctx, c)         nek in profiel
 *   Man.huidTonen(c)               tonen van de huid (ook voor handen): b, l, s, d, k, r, glans, lip, rood
 *
 * Eenheden: hoofd = 100 van kruin (y 0) tot kin (y 101), x = 0 het midden. Ogen op de helft (y 50). Licht van linksboven: de
 * rechterkant op het scherm ligt in de schaduw. Het gezicht staat recht, de mond is dicht, de blik kil en recht vooruit.
 * Niet symmetrisch tot op de pixel: zijn rechterwenkbrauw (links op het scherm) staat iets lager en de neus staat een fractie scheef.
 *
 * Leeftijd (c.trap; de rij OUD hieronder raakt alleen het hoofd, c.L uit man-kern geeft grijs, wijk en dun voor het haar):
 *   20 mager, strak, ingevallen wangen · 30 voller, eerste lijn tussen de wenkbrauwen · 40 kraaienpoten, neus-lippenplooi, zwaardere
 *   oogleden · 50 grijs aan de slapen, wallen, diepere groeven, begin van een onderkin · 60 grijs tot wit, dunner haar, hangende huid
 *   bij kaak en hals, ouderdomsvlekjes, grijze borstelige wenkbrauwen.
 * Kenmerken (c.spec.kenmerken, namen uit gedeeld/persoon/persoon.js KEUZE en KENMERKEN): litteken wenkbrauw | wang | lip | kin |
 *   neusbrug; tattoo nek | traan, met motief zwaluw | anker | roos | ster | dolk | hart | schedel | kompas | slang | letters.
 */
(function (wortel) {
  'use strict';
  const Man = wortel.OW.Man;
  const { rgb, hex, mix, rgba, glad, ellips, lijnPad, sikkel, zachtVlak, zachtLijn, omtrek, lijn, vlak } = Man.k;

  /* ================================================================ maten per leeftijd (alleen het hoofd) ==== */
  //  hol: ingevallen wangen · vol: vollere wangen · frons: lijn tussen de wenkbrauwen · kraai: kraaienpoten · plooi: neus-lippenplooi
  //  lid: zwaar bovenlid · wal: wallen · onderkin · hang: hangende huid bij kaak en hals · vlek: ouderdomsvlekjes · borstel: wenkbrauwen
  const OUD = [
    { hol: 1.0, vol: 0.0, frons: 0.0, kraai: 0.0, plooi: 0.08, lid: 0.0, wal: 0.0, onderkin: 0, hang: 0, vlek: 0, borstel: 0, voorhoofd: 0, kaak: 29.4, kin: 11.6, nek: 23 },
    { hol: 0.35, vol: 0.5, frons: 0.45, kraai: 0.1, plooi: 0.28, lid: 0.15, wal: 0.15, onderkin: 0, hang: 0, vlek: 0, borstel: 0.1, voorhoofd: 0.15, kaak: 30.4, kin: 12.4, nek: 25 },
    { hol: 0.15, vol: 0.7, frons: 0.65, kraai: 0.55, plooi: 0.55, lid: 0.45, wal: 0.4, onderkin: 0.1, hang: 0.1, vlek: 0, borstel: 0.3, voorhoofd: 0.45, kaak: 31, kin: 12.8, nek: 26 },
    { hol: 0.05, vol: 0.85, frons: 0.85, kraai: 0.8, plooi: 0.8, lid: 0.7, wal: 0.75, onderkin: 0.45, hang: 0.45, vlek: 0.25, borstel: 0.6, voorhoofd: 0.7, kaak: 31.6, kin: 13.2, nek: 27 },
    { hol: 0.0, vol: 0.9, frons: 1.0, kraai: 1.0, plooi: 1.0, lid: 1.0, wal: 1.0, onderkin: 0.75, hang: 1.0, vlek: 1.0, borstel: 1.0, voorhoofd: 1.0, kaak: 31.8, kin: 13.6, nek: 27.5 },
  ];
  const oud = (c) => OUD[Math.max(0, Math.min(4, c.trap | 0))];
  const OOG = { x: 16.4, y: 50 };

  /* ================================================================ huid ==== */
  const schaal = (h, f, sat) => {
    const c = rgb(h), g = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
    return hex(c.map((v) => (g + (v - g) * (sat || 1)) * f));
  };
  const HT = new Map();
  // Licht en schaduw als verhouding van de basis, zodat elke huidskleur dezelfde vorm houdt (geen witte of grijze vlekken).
  function huidTonen(c) {
    const H = c.huid || c, sl = H.id || H.b;
    if (HT.has(sl)) return HT.get(sl);
    const b = H.b, L = H.L == null ? 0.5 : H.L;
    const t = {
      id: H.id, L, b,
      l: mix(schaal(b, 1.1, 0.95), '#fff1e2', 0.12),
      s: schaal(mix(b, '#8a3020', 0.1), 0.76, 1.12),
      d: schaal(mix(b, '#6a1c10', 0.12), 0.54, 1.18),
      k: schaal(b, 0.36, 1.1),
      r: mix(b, '#9fb6d2', 0.2 + (1 - L) * 0.12),
      glans: mix(b, '#ffffff', 0.18 + (1 - L) * 0.12),
      lip: schaal(mix(b, '#8a3c34', 0.2), 0.86, 1.05),
      rood: mix(b, '#b4503a', 0.22),
    };
    HT.set(sl, t); return t;
  }

  /* ================================================================ vorm van het hoofd ==== */
  // Rechterhelft (x ≥ 0) van boven naar onder. Slapen iets ingevallen, jukbeen het breedste, wangen lopen naar een kaakhoek, kin met een vlak.
  function kopHelft(c) {
    const O = oud(c), k = O.kaak, kin = O.kin, h = O.hang, w = O.hol, v = O.vol;
    return [
      [0, 0], [13.4, 1.5], [22.6, 6], [29, 12.6], [32.8, 21], [33.4, 30], [33.6, 37], [35.4, 44], [36.8, 51], [36.6, 57],
      [35.4 - w * 1.4 + v * 0.6, 64], [33.6 - w * 1.8 + v * 0.8, 72], [k + 0.8, 80.5], [k, 85, 1], [k - 4.6 + h * 1.6, 91 + h * 1.4],
      [kin + 4.4 + h * 1.2, 97 + h * 0.6], [kin, 99.8], [kin - 3, 100.9], [0, 101.2],
    ];
  }
  function kopPad(c) {
    const half = kopHelft(c);
    const l = half.slice(1, -1).reverse().map((q) => [-q[0], q[1], q[2]]);
    return glad(half.concat(l), false, 1);
  }

  /* ================================================================ oren ==== */
  // Oorschelp van ooghoogte tot de neuspunt, tegen het hoofd. s = ±1.
  function oorVorm(c, s) {
    const g = oud(c).hang * 1.5;
    const P = (pts) => glad(pts.map((q) => [q[0] * s, q[1], q[2]]), false, 1);
    return {
      buiten: P([[34.4, 46], [36.4, 43.4], [38.8, 43.2], [40.2, 46], [40.4, 52], [39.6, 59], [38.4, 65 + g * 0.5], [37.2, 70 + g], [35.4, 71.2 + g], [34.2, 66]]),
      helix: lijnPad([[35.4, 46.2], [37.8, 44.8], [39.2, 47], [39.2, 53], [38.2, 60], [36.8, 64]].map((q) => [q[0] * s, q[1]])),
      schelp: ellips(36.6 * s, 57, 1.5, 4.6, 0.1 * s),
      lel: ellips(36.4 * s, 68.6 + g, 1.4, 2 + g * 0.4),
    };
  }
  function oren(ctx, c, T) {
    for (const s of [-1, 1]) {
      const o = oorVorm(c, s);
      ctx.save(); ctx.clip(o.buiten);
      vlak(ctx, o.buiten, s < 0 ? mix(T.b, T.rood, 0.25) : mix(T.s, T.rood, 0.2));
      zachtVlak(ctx, ellips(39 * s, 52, 2, 8), s < 0 ? T.l : T.b, 0.45, 1.6);
      zachtLijn(ctx, o.helix, T.d, 0.55, 1, 0.6);
      zachtVlak(ctx, o.schelp, T.d, 0.8, 1);
      zachtVlak(ctx, ellips(35 * s, 58, 2, 13), T.d, 0.7, 1.6);
      zachtVlak(ctx, o.lel, T.rood, 0.3, 1);
      ctx.restore();
      omtrek(ctx, o.buiten, T.k, 1, 0.75);
    }
  }

  /* ================================================================ vlakken van het gezicht ==== */
  function huidVlakken(ctx, c, kop, T) {
    const O = oud(c), k = O.kaak;
    const g = ctx.createRadialGradient(-13, 32, 3, -6, 46, 72);
    g.addColorStop(0, T.l); g.addColorStop(0.3, mix(T.l, T.b, 0.6)); g.addColorStop(0.62, T.b); g.addColorStop(1, T.s);
    ctx.fillStyle = g; ctx.fill(kop);
    // de grote schaduwkant rechts, met de grens langs slaap, jukbeen en wang
    const schaduw = glad([[8, -5], [30, -5], [44, 30], [44, 110], [6, 110], [10, 92], [18, 80], [20, 66], [26, 52], [28, 40], [24, 24], [14, 8]], false, 1);
    zachtVlak(ctx, schaduw, mix(T.s, T.d, 0.3), 0.72, 8);
    zachtVlak(ctx, sikkel(kop, -5, 0), T.d, 0.45, 3, 'evenodd');
    zachtVlak(ctx, sikkel(kop, 5, 0), T.s, 0.35, 4, 'evenodd');
    // voorhoofd en wenkbrauwboog
    zachtVlak(ctx, ellips(-9, 26, 15, 9), T.l, 0.5, 9);
    zachtVlak(ctx, ellips(-15, 40.5, 10.5, 2.8, -0.05), T.l, 0.5, 2.2);
    zachtVlak(ctx, ellips(15, 41, 9, 2.4, 0.05), T.l, 0.14, 2.2);
    zachtVlak(ctx, ellips(0, 44, 4.4, 3), T.l, 0.3, 2);
    // slapen ingevallen
    for (const s of [-1, 1]) zachtVlak(ctx, ellips(30 * s, 34, 5.5, 11, 0.1 * s), T.s, s < 0 ? 0.35 : 0.5, 5);
    // oogkassen: schaduw van de wenkbrauwboog over de ogen
    for (const s of [-1, 1]) {
      zachtVlak(ctx, ellips(OOG.x * s - 0.5 * s, 48.4, 11.5, 6.4), mix(T.s, T.d, 0.35), s < 0 ? 0.62 : 0.8, 3.4);
      zachtVlak(ctx, ellips(OOG.x * s - 1.5 * s, 46, 9.5, 2.8), T.d, s < 0 ? 0.45 : 0.6, 1.8);
      zachtVlak(ctx, ellips((OOG.x + 3) * s, 52.6, 6, 2.2, 0.15 * s), T.l, s < 0 ? 0.18 : 0.06, 2);
    }
    // jukbeen licht; daaronder de holte (jong diep)
    zachtVlak(ctx, ellips(-25, 55, 9.5, 4.6, -0.25), T.l, 0.5, 4.5);
    zachtVlak(ctx, ellips(26, 55, 7, 3.6, 0.25), T.l, 0.1, 4);
    for (const s of [-1, 1]) {
      const a = (0.22 + O.hol * 0.4) * (s > 0 ? 1.3 : 0.75);
      zachtLijn(ctx, lijnPad([[32 * s, 61], [28 * s, 67], [23 * s, 75]]), mix(T.s, T.d, 0.3), a, 6 + O.hol * 2, 4);
      if (O.hol > 0.3) zachtVlak(ctx, ellips(24 * s, 70, 5, 6), T.s, O.hol * 0.3, 4);
    }
    if (O.vol > 0) zachtVlak(ctx, ellips(-21, 67, 7, 6), T.l, O.vol * 0.18, 5);
    for (const s of [-1, 1]) zachtVlak(ctx, ellips(22 * s, 63, 8, 6), T.rood, 0.12 + O.hang * 0.08, 6);
    // kaak: harde hoek, licht op de kaaklijn links, schaduw eronder rechts
    zachtLijn(ctx, lijnPad([[-k - 1.4, 78], [-k + 0.4, 85], [-k + 6, 91]]), T.l, 0.4, 2, 1.4);
    zachtLijn(ctx, lijnPad([[k - 1, 77], [k - 1.4, 85], [k - 7, 91.5]]), T.d, 0.4, 3, 2);
    for (const s of [-1, 1]) zachtVlak(ctx, ellips((k - 3.5) * s, 77, 3.6, 8, 0.1 * s), s > 0 ? T.d : T.s, s > 0 ? 0.3 : 0.18, 3.5);
    zachtVlak(ctx, sikkel(kop, 0, -5), T.d, 0.42, 2.6, 'evenodd');
    // kin met een vlak
    zachtVlak(ctx, glad([[-8, 91], [6, 91], [8, 98], [-8, 98.5]], false, 1), T.l, 0.32, 2.4);
    zachtVlak(ctx, ellips(9, 95, 4, 5), T.s, 0.4, 2.6);
    zachtLijn(ctx, lijnPad([[-1, 94.5], [0, 98.5]]), T.s, 0.18, 1.6, 1.2);
    zachtVlak(ctx, ellips(1, 87.6, 8, 1.9), mix(T.s, T.d, 0.4), 0.62, 1.4);
    // hangende huid bij de kaak
    if (O.hang > 0) for (const s of [-1, 1]) {
      zachtVlak(ctx, ellips((k - 7) * s, 90 + O.hang, 5, 3.6, 0.4 * s), T.s, O.hang * (s > 0 ? 0.55 : 0.35), 3);
      zachtLijn(ctx, lijnPad([[(k - 2) * s, 84], [(k - 4) * s, 90], [(k - 9) * s, 94]]), T.l, O.hang * (s < 0 ? 0.25 : 0.06), 1.4, 1.4);
    }
  }

  /* ================================================================ neus ==== */
  function neus(ctx, c, T) {
    const sc = 0.6;      // de neus staat een fractie scheef: de punt iets naar rechts
    zachtLijn(ctx, lijnPad([[-1.2, 50], [-1.4, 57], [-1 + sc * 0.5, 64]]), T.l, 0.6, 2.4, 1);
    zachtLijn(ctx, lijnPad([[-0.9, 52], [-1, 60]]), T.glans, 0.3, 0.9, 0.6);
    zachtVlak(ctx, glad([[2.2, 47], [5.4, 48], [7.6, 58], [10, 66], [6.4, 67], [3.6, 60], [2.6, 52]], false, 1), mix(T.s, T.d, 0.45), 0.72, 1.5);
    zachtVlak(ctx, glad([[-2.6, 48], [-5.4, 49.5], [-7.4, 58], [-8.8, 64.6], [-5.6, 64], [-3.6, 57]], false, 1), T.s, 0.3, 2);
    zachtVlak(ctx, ellips(sc - 0.4, 66.2, 4.4, 3.4), T.l, 0.32, 2);
    zachtVlak(ctx, ellips(sc - 1.4, 65.4, 1.5, 1.1), T.glans, 0.45, 0.7);
    zachtVlak(ctx, ellips(sc - 0.2, 66.4, 4, 3), T.rood, 0.12, 2);
    for (const s of [-1, 1]) {
      const v = glad([[5.4 * s + sc, 63.6], [9.4 * s + sc, 65.6], [10.6 * s + sc, 68.8], [9.2 * s + sc, 71.6], [5.8 * s + sc, 71.8]], false, 1);
      zachtVlak(ctx, v, s > 0 ? T.s : T.b, s > 0 ? 0.6 : 0.2, 1.4);
      zachtLijn(ctx, lijnPad([[6.4 * s + sc, 64.2], [9.8 * s + sc, 66.6], [10.6 * s + sc, 69.6], [9 * s + sc, 71.8]]), T.d, s > 0 ? 0.65 : 0.5, 0.9, 0.6);
      if (s < 0) zachtVlak(ctx, ellips(-8.2 + sc, 67.4, 1.8, 1.3), T.l, 0.32, 1);
    }
    zachtVlak(ctx, ellips(sc + 0.8, 71.5, 8, 1.9), mix(T.s, T.d, 0.5), 0.75, 1.2);
    for (const s of [-1, 1]) zachtVlak(ctx, ellips(4.4 * s + sc, 71.4, 2.2, 0.9, -0.3 * s), mix(T.d, '#100604', 0.3), s > 0 ? 0.75 : 0.55, 0.55);
    zachtVlak(ctx, glad([[-2, 72.6], [9, 72.4], [11, 74.6], [4, 76.6], [-1, 75.2]], false, 1), mix(T.s, T.d, 0.45), 0.55, 1.4);
    zachtVlak(ctx, glad([[-1.6, 73.2], [1.6, 73.2], [2, 78.2], [-2, 78.2]], false, 1), T.s, 0.22, 0.8);
    for (const s of [-1, 1]) zachtLijn(ctx, lijnPad([[2.2 * s, 73.4], [2.8 * s, 78.2]]), s < 0 ? T.l : T.s, s < 0 ? 0.35 : 0.3, 1, 0.6);
  }

  /* ================================================================ mond ==== */
  function mond(ctx, c, T) {
    const O = oud(c), y = 81, w = 12.4 + O.plooi * 0.4;
    const lip = T.lip;
    const boven = glad([[-w, y + 0.1, 1], [-7, y - 1.6], [-1.8, y - 2.3], [0, y - 1.9], [1.8, y - 2.3], [7, y - 1.6], [w, y + 0.4, 1], [6, y + 0.4], [0, y + 0.2], [-6, y + 0.3]], false, 1);
    const onder = glad([[-w + 1.6, y + 0.3, 1], [-6, y + 2.4], [0, y + 2.9 - O.hang * 0.4], [6, y + 2.4], [w - 1.6, y + 0.6, 1], [0, y + 0.4]], false, 1);
    zachtVlak(ctx, boven, mix(lip, T.d, 0.45), 0.82, 0.5);
    zachtVlak(ctx, onder, mix(lip, T.b, 0.3), 0.62, 0.8);
    zachtVlak(ctx, ellips(-2.4, y + 1.8, 3.6, 0.8), T.l, 0.38, 0.8);
    zachtLijn(ctx, lijnPad([[-7, y - 1.8], [-1.6, y - 2.5], [1.6, y - 2.5], [7, y - 1.8]]), T.l, 0.18, 0.7, 0.5);
    const ml = lijnPad([[-w - 0.4, y + 0.2], [-6, y + 0.45], [0, y + 0.3], [6, y + 0.5], [w + 0.4, y + 0.55]]);
    zachtLijn(ctx, ml, T.d, 0.6, 1.6, 0.9);
    lijn(ctx, ml, mix(T.d, '#140806', 0.4), 0.55, 0.95);
    for (const s of [-1, 1]) {
      zachtVlak(ctx, ellips((w + 0.6) * s, y + 0.9, 1.4, 1.2), T.d, 0.55, 0.8);
      zachtLijn(ctx, lijnPad([[(w + 0.4) * s, y + 0.8], [(w + 1.4) * s, y + 3]]), T.d, 0.2 + O.plooi * 0.3, 0.8, 0.7);
    }
  }

  /* ================================================================ ogen ==== */
  function oog(ctx, c, T, s) {
    const O = oud(c), ex = OOG.x * s, ey = OOG.y + (s < 0 ? 0.2 : 0);
    const lid = O.lid;
    const X = (q) => [ex + q[0] * s, ey + q[1], q[2]];
    // spleet: binnenhoek iets lager, bovenlid recht en laag (dekt een derde van de iris), onderlid recht
    const boven = [[-7.4, 0.7, 1], [-4.4, -1.5], [-0.4, -2 + lid * 0.25], [3.6, -1.7 + lid * 0.4], [7.2, -0.2 + lid * 0.2, 1]];
    const onder = [[4.6, 2.1], [0.2, 2.7], [-4.4, 2.2]];
    const open = glad(boven.concat(onder).map(X), false, 1);
    ctx.save(); ctx.clip(open);
    vlak(ctx, open, mix('#d2c8bc', T.s, 0.38));
    zachtVlak(ctx, ellips(ex + 6.5 * s, ey + 0.4, 3, 3), T.s, 0.55, 1.8);
    zachtVlak(ctx, ellips(ex - 6.5 * s, ey + 0.4, 2.4, 2.4), T.s, 0.4, 1.6);
    zachtVlak(ctx, ellips(ex - 7 * s, ey + 0.8, 1.2, 1), T.rood, 0.6, 0.6);
    const ix = ex + 0.2 * s, iy = ey - 0.35, iris = c.spec.oog || '#3a2a1e';
    vlak(ctx, ellips(ix, iy, 3.4, 3.4), mix(iris, '#120c08', 0.35));
    zachtVlak(ctx, ellips(ix + 0.2, iy + 0.8, 2.3, 2.2), mix(iris, '#8a6a48', 0.3), 0.7, 0.7);
    vlak(ctx, ellips(ix, iy, 1.35, 1.35), '#0a0705');
    zachtVlak(ctx, ellips(ex, ey - 2.2, 8.4, 2.2), mix(T.d, '#000000', 0.4), 0.85, 1.1);
    vlak(ctx, ellips(ix - 1.1, iy - 0.7, 0.55, 0.5), '#f6f1ea', 0.75);
    ctx.restore();
    lijn(ctx, lijnPad(boven.map(X)), mix(T.d, '#0a0604', 0.6), 1.35, 0.95);
    zachtLijn(ctx, lijnPad(boven.map(X)), '#0a0604', 0.45, 2, 0.8);
    lijn(ctx, lijnPad([boven[4], onder[0], onder[1], onder[2], boven[0]].map(X)), T.d, 0.55, 0.5);
    zachtLijn(ctx, lijnPad([[-4, 3.1], [0.2, 3.6], [4.2, 2.9]].map(X)), T.l, 0.22, 0.9, 0.6);
    const plooi = lijnPad([[-5.6, -3.4], [-1, -4.6 + lid * 0.6], [4.4, -4 + lid * 0.8], [7.6, -1.6 + lid * 0.6]].map(X));
    zachtLijn(ctx, plooi, T.d, 0.55 + lid * 0.15, 1, 0.8);
    zachtVlak(ctx, ellips(ex - 0.5 * s, ey - 3, 5, 1), T.l, s < 0 ? 0.22 : 0.08, 0.9);
    if (lid > 0.2) zachtVlak(ctx, ellips(ex + 4.6 * s, ey - 2.6 + lid * 0.2, 3 + lid * 2.4, 1.3 + lid * 0.3, 0.12 * s), mix(T.b, T.s, 0.3), 0.5 + lid * 0.3, 0.9);
    if (O.wal > 0) {
      zachtLijn(ctx, lijnPad([[-4.6, 4.6], [0, 6 + O.wal], [5.4, 4.4]].map(X)), T.d, 0.18 + O.wal * 0.38, 0.9, 1);
      zachtLijn(ctx, lijnPad([[-3.6, 5.8], [1.2, 7.2 + O.wal]].map(X)), T.l, O.wal * 0.25, 1.4, 1);
      zachtVlak(ctx, ellips(ex + 0.4 * s, ey + 4.6, 5.2, 1.5), T.s, O.wal * 0.32, 1.4);
    }
    if (O.kraai > 0) for (const [dy, l] of [[-1.2, 5], [0.8, 5.8], [2.8, 4.6]]) {
      zachtLijn(ctx, lijnPad([[7.8, dy * 0.6], [7.8 + l, dy * 1.5]].map(X)), T.d, O.kraai * 0.4, 0.55, 0.45);
    }
  }

  /* ================================================================ wenkbrauwen ==== */
  function wenkbrauwen(ctx, c, T) {
    const O = oud(c), grijs = c.L.grijs;
    const kleur = mix(c.baard.b, '#120f0c', c.baard.L > 0.35 ? 0.25 : 0.12);
    const gat = kenmerk(c, 'litteken', 'wenkbrauw');
    for (const s of [-1, 1]) {
      const r = Man.k.rng(77 + c.trap * 13 + (s > 0 ? 5 : 0));
      const dy = s < 0 ? 0.7 : 0;
      const vorm = glad([[4.4, 46.4], [5, 44], [10, 42.6], [17, 42.2], [23, 42.9], [26.6, 44.6], [23.4, 45.6], [16.6, 45.6], [10, 46.4]].map((q) => [q[0] * s, q[1] + dy]), false, 1);
      zachtVlak(ctx, vorm, kleur, 0.28, 1.2);
      zachtVlak(ctx, ellips(9 * s, 45 + dy, 5, 1.8), kleur, 0.25, 1.2);
      if (c.fijn < 2.2) { vlak(ctx, vorm, kleur, 0.45); continue; }
      ctx.save(); ctx.lineCap = 'round';
      const n = 190 + O.borstel * 60;
      for (let i = 0; i < n; i++) {
        const t = r();
        const x = 4.6 + t * 21.8;
        if (gat && s < 0 && x > 15.2 && x < 17.8) continue;
        const ond = 46.2 - t * 1 - Math.sin(t * Math.PI) * 0.6, hoog = (3.8 - t * 2.2) * (0.9 + O.borstel * 0.15);
        const y = ond - r() * hoog + dy;
        const h = t < 0.15 ? -1.1 + r() * 0.3 : t < 0.75 ? -0.3 - r() * 0.22 : 0.05 + r() * 0.2;
        const lang = (1.6 + r() * 1.5) * (1 + (r() < O.borstel * 0.18 ? 1.4 : 0));
        const grijsHaar = r() < grijs * 0.85;
        ctx.strokeStyle = rgba(grijsHaar ? mix('#b9b6b0', kleur, 0.25) : kleur, 0.5 + r() * 0.45);
        ctx.lineWidth = 0.24 + r() * 0.22;
        const ex = x + Math.cos(h) * lang, ey2 = y + Math.sin(h) * lang;
        ctx.beginPath(); ctx.moveTo(x * s, y); ctx.quadraticCurveTo((x + ex) / 2 * s, (y + ey2) / 2 - 0.3, ex * s, ey2); ctx.stroke();
      }
      ctx.restore();
    }
  }

  /* ================================================================ lijnen van de leeftijd ==== */
  function lijnen(ctx, c, T) {
    const O = oud(c);
    for (const s of [-1, 1]) {
      const a = (0.08 + O.plooi * 0.5) * (s > 0 ? 1.1 : 0.85);
      zachtLijn(ctx, lijnPad([[10.4 * s, 68.4], [13.6 * s, 74], [15.6 * s, 80], [16.8 * s, 86]]), T.d, a, 1 + O.plooi * 0.8, 0.9 + O.plooi * 0.4);
      zachtLijn(ctx, lijnPad([[12.4 * s, 67.4], [16 * s, 73.5], [18.2 * s, 80.5]]), T.l, (0.08 + O.plooi * 0.28) * (s < 0 ? 1 : 0.35), 2.4, 1.8);
      if (O.hang > 0.3) zachtLijn(ctx, lijnPad([[14.8 * s, 83], [16.2 * s, 88], [16.8 * s, 93]]), T.d, (O.hang - 0.25) * 0.55, 0.9, 0.8);
    }
    if (O.frons > 0) {
      zachtLijn(ctx, lijnPad([[-2.2, 41], [-1.8, 44], [-2.2, 46.6]]), T.d, O.frons * 0.5, 0.65, 0.5);
      if (O.frons > 0.6) zachtLijn(ctx, lijnPad([[2.6, 41.4], [2.2, 44.4], [2.6, 46.6]]), T.d, (O.frons - 0.5) * 0.7, 0.6, 0.5);
    }
    if (O.voorhoofd > 0) {
      const v = O.voorhoofd * 0.4;
      for (const [y, w] of [[23.6, 13], [28, 15.5], [32.4, 12.5]]) {
        zachtLijn(ctx, lijnPad([[-w, y + 0.8], [-w * 0.4, y - 0.3], [w * 0.3, y + 0.2], [w, y - 0.6]]), T.d, v, 0.7, 0.6);
        zachtLijn(ctx, lijnPad([[-w * 0.9, y + 2], [w * 0.2, y + 1.4]]), T.l, v * 0.5, 0.9, 0.7);
      }
    }
    if (O.vlek > 0) {
      const r = Man.k.rng(5150);
      for (let i = 0; i < 9; i++) {
        const x = (r() - 0.5) * 56, y = 18 + r() * 52;
        if (Math.abs(x) < 9 && y > 40) continue;
        zachtVlak(ctx, ellips(x, y, 0.8 + r() * 1.2, 0.7 + r()), mix(T.d, '#5a3a20', 0.3), O.vlek * (0.18 + r() * 0.18), 0.6);
      }
    }
  }

  /* ================================================================ stoppels en baard ==== */
  // Dichtheid van de baardgroei: vol rond mond en kin, minder op de kaak, dun uitlopend op de wangen; nul boven de wanglijn.
  function wanglijn(x) { const a = Math.abs(x); return a < 9 ? 73.4 - a * 0.1 : a < 26 ? 72.5 - (a - 9) * 0.52 : 63.6 - (a - 26) * 0.9; }
  function dichtheid(x, y) {
    const a = Math.abs(x), w = wanglijn(x);
    if (y < w - 1 || a > 36) return 0;
    if (a < 13.5 && y > 78.6 && y < 84) return 0;
    let d = Math.min(1, (y - w + 1) / 9);
    const mondKin = a < 18 && y > 72 ? 1 : 0.75;
    if (a > 30) d *= Math.max(0, 1 - (a - 30) / 6) * 0.9;
    return Math.max(0, d * mondKin);
  }
  function baardVlak(c, extra) {
    const O = oud(c), k = O.kaak, kin = O.kin, h = O.hang, e = extra || 0;
    const buiten = [[36.4, 56], [35.6, 64], [33.6 + e * 0.3, 72], [k + 0.8 + e * 0.5, 80.5], [k + e * 0.8, 85], [k - 4.6 + h * 1.6 + e, 91 + h * 1.4],
      [kin + 4.4 + h * 1.2 + e, 97 + h * 0.6 + e * 0.6], [kin, 100 + e], [0, 101.4 + e * 1.4]];
    const l = buiten.slice(0, -1).reverse().map((q) => [-q[0], q[1]]);
    const boven = [];
    for (let x = -36; x <= 36; x += 4) boven.push([x, wanglijn(x) - 2]);
    return glad(buiten.concat(l, boven), false, 1);
  }
  function stoppels(ctx, c, kop, T, sterkte) {
    const B = c.baard;
    const waas = mix(B.b, T.d, 0.35);
    const vl = baardVlak(c, 0);
    ctx.save(); ctx.clip(kop);
    zachtVlak(ctx, vl, waas, 0.16 * sterkte, 4);
    zachtVlak(ctx, glad([[-31, 82], [31, 82], [26, 98], [0, 104], [-26, 98]], false, 1), waas, 0.16 * sterkte, 4);
    zachtVlak(ctx, glad([[-16, 74], [16, 74], [17, 90], [11, 101], [-11, 101], [-17, 90]], false, 1), waas, 0.18 * sterkte, 3);
    if (c.fijn > 2) {
      const r = Man.k.rng(901 + c.trap);
      const n = Math.round(5000 * Math.min(1, c.fijn / 5)), d = Math.max(0.16, 0.6 / c.fijn);
      ctx.fillStyle = rgba(mix(B.b, '#000000', 0.25), 0.3 * sterkte);
      for (let i = 0; i < n; i++) {
        const x = (r() - 0.5) * 74, y = 54 + r() * 49;
        if (r() > dichtheid(x, y)) continue;
        ctx.fillRect(x, y, d, d * 1.6);
      }
    }
    ctx.restore();
  }
  // Losse haren: de rand rafelt uit, zodat de baard uit de huid groeit.
  function haren(ctx, c, B, n, o) {
    if (c.fijn < 1.8) return;
    const r = Man.k.rng(o.zaad || 313);
    ctx.save(); ctx.lineCap = 'round';
    for (let i = 0; i < n * Math.min(1, c.fijn / 4); i++) {
      const x = (r() - 0.5) * 76, y = 52 + r() * 54;
      const d = o.dichtheid(x, y);
      if (d <= 0 || r() > d) continue;
      let h = 1.57 + x * 0.018 + (r() - 0.5) * 0.7;
      if (y > 96) h = 1.57 - x * 0.02;
      const l = (o.lengte || 2.4) * (0.6 + r() * 0.8);
      const licht = x < -6;
      ctx.strokeStyle = rgba(r() < 0.45 ? (licht ? B.l : B.b) : B.d, 0.35 + r() * 0.4);
      ctx.lineWidth = 0.26 + r() * 0.26;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(h) * l * 0.5 + 0.3, y + Math.sin(h) * l * 0.5, x + Math.cos(h) * l, y + Math.sin(h) * l); ctx.stroke();
    }
    ctx.restore();
  }
  function snorVorm() {
    return glad([[-14.6, 84.4], [-13, 78.6], [-7, 74.8], [0, 75.6], [7, 74.8], [13, 78.6], [14.6, 84.4], [12.2, 82.6], [9, 80.4], [4, 80.2], [0, 80.6], [-4, 80.2], [-9, 80.4], [-12.2, 82.6]], false, 1);
  }
  // De snor valt over de bovenlip.
  // licht: bij een baard loopt de snor over in de baard (zachter, meer losse haren, geen harde onderrand).
  function snor(ctx, c, B, licht) {
    const p = snorVorm();
    Man.k.laag(ctx, [-20, 70, 20, 88], (g) => {
      zachtVlak(g, p, mix(B.b, B.d, 0.3), licht ? 0.55 : 0.8, licht ? 1.6 : 1);
      g.save(); g.clip(p);
      const gr = g.createLinearGradient(-12, 74, 12, 82);
      gr.addColorStop(0, mix(B.l, B.b, 0.4)); gr.addColorStop(0.45, mix(B.b, B.s, 0.3)); gr.addColorStop(1, B.d);
      g.globalAlpha = 0.55; g.fillStyle = gr; g.fill(p); g.globalAlpha = 1;
      zachtVlak(g, ellips(0, 75, 14, 1.6), '#000000', 0.25, 1.4);
      zachtLijn(g, lijnPad([[0, 75.6], [0, 80]]), B.d, 0.35, 1.2, 0.8);
      if (!licht) zachtVlak(g, Man.k.sikkel(p, 0, -2.4), B.d, 0.55, 1, 'evenodd');
      zachtVlak(g, ellips(-5, 77.4, 5, 1.6), B.l, 0.3, 1.2);
      g.restore();
      haren(g, c, B, 4000, { zaad: 71, lengte: 2.6, dichtheid: (x, y) => (Math.abs(x) < 14.5 && y > 74.4 && y < 80.5 + Math.abs(x) * 0.18 ? 1 : 0) });
    });
  }
  // Ringbaard: snor en kinbaard rond de mond, de wangen geschoren.
  function ringVlak() {
    return glad([[-15.4, 80], [-16.6, 88], [-13, 97], [-6, 101.4], [0, 102.4], [6, 101.4], [13, 97], [16.6, 88], [15.4, 80], [11, 84.6], [0, 86.4], [-11, 84.6]], false, 1);
  }
  function ringDichtheid(x, y) {
    const a = Math.abs(x);
    if (a > 16.6 || y < 79 || y > 102.6) return 0;
    if (a < 13.5 && y > 78.6 && y < 84.4) return 0;
    const rand = a > 14 ? (16.6 - a) / 2.6 : 1;
    return Math.max(0, Math.min(1, rand)) * (y > 100 ? (102.6 - y) / 2.6 : 1);
  }
  // Volle baard: als de korte, maar langer onder de kin en voller op de wangen.
  function volVlak(c) {
    const O = oud(c), k = O.kaak, e = 3.4;
    const buiten = [[36.6, 56], [36.4, 64], [35 + e * 0.3, 72], [k + 2.6, 80.5], [k + 2.2, 88], [k - 2, 98], [17, 108], [8, 112.6], [0, 113.6]];
    const l = buiten.slice(0, -1).reverse().map((q) => [-q[0], q[1]]);
    const boven = [];
    for (let x = -36; x <= 36; x += 4) boven.push([x, wanglijn(x) - 2.6]);
    return glad(buiten.concat(l, boven), false, 1);
  }
  function baard(ctx, c, kop, T) {
    const soort = c.spec.baard, B = c.baard;
    if (soort === 'glad') { stoppels(ctx, c, kop, T, 0.3); return; }
    if (soort === 'stoppels') { stoppels(ctx, c, kop, T, 1); return; }
    if (soort === 'snor') { stoppels(ctx, c, kop, T, 0.75); return; }
    if (soort === 'ring') {
      stoppels(ctx, c, kop, T, 0.45);
      const vl = ringVlak();
      Man.k.laag(ctx, [-22, 72, 22, 108], (g) => {
        zachtVlak(g, vl, B.b, 0.88, 1.2);
        g.save(); g.clip(vl);
        const gr = g.createLinearGradient(-14, 84, 14, 100); gr.addColorStop(0, B.l); gr.addColorStop(0.45, B.b); gr.addColorStop(1, B.d);
        g.globalAlpha = 0.75; g.fillStyle = gr; g.fill(vl); g.globalAlpha = 1;
        zachtVlak(g, ellips(0, 87, 9, 2.2), B.d, 0.5, 1.4);
        zachtVlak(g, ellips(8, 96, 6, 5), B.d, 0.4, 3);
        g.restore();
        haren(g, c, B, 2600, { zaad: 414, lengte: 2.3, dichtheid: ringDichtheid });
      });
      return;
    }
    const vol = soort === 'vol';
    // korte baard: vol rond mond en kin, rafelt uit op de wangen, en groeit iets over de kaaklijn; de volle baard ook onder de kin door
    stoppels(ctx, c, kop, T, 0.7);
    const vl = vol ? volVlak(c) : baardVlak(c, 1.6);
    Man.k.laag(ctx, [-48, 48, 48, vol ? 120 : 108], (g) => {
      zachtVlak(g, vl, B.b, 0.9, 1.6);
      g.save(); g.clip(vl);
      const gr = g.createLinearGradient(-30, 70, 30, 100);
      gr.addColorStop(0, B.l); gr.addColorStop(0.4, B.b); gr.addColorStop(1, B.d);
      g.globalAlpha = 0.8; g.fillStyle = gr; g.fill(vl); g.globalAlpha = 1;
      zachtVlak(g, sikkel(vl, 0, -7), B.d, 0.45, 3, 'evenodd');
      zachtVlak(g, ellips(26, 84, 10, 16), B.d, 0.45, 6);
      zachtVlak(g, ellips(-20, 86, 8, 8), B.l, 0.2, 5);
      zachtVlak(g, ellips(0, 86.8, 9, 2.4), B.d, 0.45, 1.6);
      g.restore();
      g.globalCompositeOperation = 'destination-out';
      const boven = [];
      for (let x = -40; x <= 40; x += 4) boven.push([x, wanglijn(x) + 5.5]);
      boven.push([40, 40], [-40, 40]);
      zachtVlak(g, glad(boven, false, 0.6), '#000000', 0.85, 4);
      g.globalCompositeOperation = 'source-over';
      if (vol) haren(g, c, B, 5200, { zaad: 317, lengte: 4.2, dichtheid: (x, y) => (y > 100 ? (Math.abs(x) < 20 - (y - 100) * 0.9 ? 0.9 : 0) : dichtheid(x, y)) });
      else haren(g, c, B, 2600, { zaad: 313, lengte: 2.6, dichtheid: (x, y) => dichtheid(x, y) * (y > 100 ? 0.4 : 1) });
    });
  }

  /* ================================================================ open mond (grill) ==== */
  // De lippen een klein stukje van elkaar, de boventanden zichtbaar: hard, zonder glimlach. vul(ctx, opening, maat) tekent wat er in
  // de opening zit (tanden of een grill), maat = { x0, x1, yb, ym, yo }: boventanden van yb tot ym, ondertanden van ym tot yo.
  // Wordt getekend na het hoofd (van voren), over de dichte mond heen.
  function mondOpen(ctx, c, vul) {
    if (c.kant === 'zij') return mondOpenProfiel(ctx, c, vul);
    const T = huidTonen(c), O = oud(c), y = 81, w = 12.4 + O.plooi * 0.4;
    const kop = kopPad(c);
    ctx.save(); ctx.clip(kop);
    // de dichte mond toedekken
    zachtVlak(ctx, ellips(0, y + 0.8, w + 0.8, 3.2), mix(T.b, T.s, 0.25), 0.9, 1.2);
    const yb = y - 1.3, ym = y + 1.1, yo = y + 2.9;
    const opening = glad([[-w + 0.6, y + 0.2, 1], [-8, y - 1.2], [0, y - 1.5], [8, y - 1.1], [w - 0.6, y + 0.5, 1], [8, y + 2.6], [0, y + 3.1], [-8, y + 2.5]], false, 1);
    vlak(ctx, opening, '#1b0d0b');
    ctx.save(); ctx.clip(opening);
    const maat = { x0: -w + 2.6, x1: w - 2.6, yb, ym, yo };
    if (typeof vul === 'function') vul(ctx, opening, maat);
    else {
      const tand = mix('#d8cfbf', T.s, 0.25), n = 8, tb = (maat.x1 - maat.x0) / n;
      for (let i = 0; i < n; i++) {
        const mid = Math.abs(i + 0.5 - n / 2) / (n / 2);
        vlak(ctx, glad([[maat.x0 + i * tb + 0.1, yb, 1], [maat.x0 + (i + 1) * tb - 0.1, yb, 1], [maat.x0 + (i + 1) * tb - 0.1, ym, 1], [maat.x0 + i * tb + 0.1, ym, 1]], false, 1), mix(tand, '#3a2a22', mid * 0.45));
      }
    }
    zachtVlak(ctx, glad([[-w, y - 3], [w, y - 3], [w, y - 0.3], [0, y - 0.1], [-w, y - 0.5]], false, 1), '#120806', 0.5, 0.6);
    for (const s of [-1, 1]) zachtVlak(ctx, ellips(s * (w - 2), y + 0.9, 3, 2.4), '#0c0504', 0.85, 0.8);
    ctx.restore();
    // bovenlip strak en recht, onderlip iets omlaag met licht
    const boven = glad([[-w, y + 0.2, 1], [-7, y - 3.2], [-1.8, y - 3.8], [0, y - 3.4], [1.8, y - 3.8], [7, y - 3.2], [w, y + 0.5, 1], [8, y - 1.1], [0, y - 1.5], [-8, y - 1.2]], false, 1);
    const onder = glad([[-w + 1.4, y + 0.6, 1], [-8, y + 2.5], [0, y + 3.1], [8, y + 2.6], [w - 1.4, y + 0.9, 1], [7, y + 5], [0, y + 5.6 - O.hang * 0.4], [-7, y + 5]], false, 1);
    zachtVlak(ctx, boven, mix(T.lip, T.d, 0.4), 0.85, 0.5);
    zachtVlak(ctx, onder, mix(T.lip, T.b, 0.25), 0.8, 0.6);
    zachtVlak(ctx, ellips(-2.4, y + 4.2, 3.4, 0.8), T.l, 0.35, 0.8);
    zachtVlak(ctx, ellips(1, y + 7, 7.5, 1.6), mix(T.s, T.d, 0.4), 0.55, 1.2);
    ctx.restore();
    const b = c.spec.baard;
    if (b === 'kort' || b === 'snor' || b === 'vol' || b === 'ring') snor(ctx, c, c.baard, b !== 'snor');
    return { opening, maat };
  }
  function mondOpenProfiel(ctx, c, vul) {
    const T = huidTonen(c), y = 81.2;
    const open = glad([[-36.6, y - 0.8, 1], [-31, y - 0.4], [-28.6, y + 0.6, 1], [-31, y + 1.8], [-35.8, y + 2.2]], false, 1);
    vlak(ctx, open, '#1b0d0b');
    ctx.save(); ctx.clip(open);
    const maat = { x0: -36.4, x1: -32.6, yb: y - 1, ym: y + 0.7, yo: y + 2.2 };
    if (typeof vul === 'function') vul(ctx, open, maat);
    else vlak(ctx, glad([[-36.4, y - 1], [-32.6, y - 1], [-32.6, y + 0.7], [-36.4, y + 0.7]], false, 1), mix('#d8cfbf', T.s, 0.3));
    ctx.restore();
    zachtVlak(ctx, ellips(-35, y + 3, 2.6, 1.3), mix(T.lip, T.b, 0.3), 0.6, 0.6);
    return { opening: open, maat };
  }

  /* ================================================================ littekens en tatoeages ==== */
  function kenmerk(c, soort, plek) {
    for (const x of (c.spec.kenmerken || [])) if (x && x.soort === soort && (!plek || x.plek === plek)) return x;
    return null;
  }
  function litteken(ctx, c, T, pad, breed) {
    const licht = mix(T.b, '#f4dccc', T.L > 0.5 ? 0.35 : 0.22), rand = mix(T.d, T.rood, 0.3);
    zachtLijn(ctx, pad, rand, 0.45, (breed || 1.2) + 0.9, 0.7);
    zachtLijn(ctx, pad, licht, 0.85, breed || 1.2, 0.3);
    zachtLijn(ctx, pad, T.glans, 0.3, (breed || 1.2) * 0.4, 0.2);
  }
  function littekens(ctx, c, T) {
    for (const x of (c.spec.kenmerken || [])) {
      if (!x || x.soort !== 'litteken') continue;
      if (x.plek === 'wenkbrauw') litteken(ctx, c, T, lijnPad([[-15.6, 39.6], [-16.8, 44], [-17.4, 47.6]]), 1);
      else if (x.plek === 'wang') litteken(ctx, c, T, lijnPad([[21, 58], [24.4, 64], [27, 71]]), 1.3);
      else if (x.plek === 'lip') litteken(ctx, c, T, lijnPad([[-5.4, 75.6], [-5, 79], [-4.6, 83.6]]), 0.9);
      else if (x.plek === 'kin') litteken(ctx, c, T, lijnPad([[3, 96.4], [7, 95.4], [10.6, 95.8]]), 1);
      else if (x.plek === 'neusbrug') litteken(ctx, c, T, lijnPad([[-3, 55.4], [1, 54], [3.4, 54.6]]), 0.9);
    }
  }
  // Motieven als eenvoudige paden rond (0, 0), ongeveer 14 eenheden groot. Lijnmotieven hebben p.lijn (dikte).
  const MOTIEF = {
    zwaluw: () => glad([[-7, -1], [-2, -3.6], [2, -3], [5, -5.6], [7.4, -6.4], [5.6, -2.6], [7, 1.6], [3, 0.4], [0.6, 3.6], [-1, 6.6], [-2.2, 2], [-5.4, 2.6]], false, 1),
    anker: () => { const p = new Path2D(); p.moveTo(0, -6); p.lineTo(0, 6.6); p.moveTo(-3.6, -3.6); p.lineTo(3.6, -3.6); p.moveTo(-6, 2); p.quadraticCurveTo(-5, 7, 0, 7); p.quadraticCurveTo(5, 7, 6, 2); p.moveTo(1.6, -7.6); p.arc(0, -7.6, 1.6, 0, 6.3); p.lijn = 1; return p; },
    roos: () => { const p = new Path2D(); for (let i = 0; i < 3; i++) { p.moveTo(1.6 + i * 1.5, -1); p.arc(0, -1, 1.6 + i * 1.5, 0, 5 + i * 0.3); } p.moveTo(-1, 3.6); p.quadraticCurveTo(-1.6, 6, -0.4, 8); p.moveTo(-1.4, 5.6); p.quadraticCurveTo(-5, 5, -5.6, 3); p.lijn = 1; return p; },
    ster: () => { const pts = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 3 : 7, a = -Math.PI / 2 + i * Math.PI / 5; pts.push([Math.cos(a) * r, Math.sin(a) * r, 1]); } return glad(pts, false, 1); },
    dolk: () => glad([[-0.9, -7.4, 1], [0.9, -7.4, 1], [1.2, -4, 1], [3, -4.6, 1], [3.4, -3.2, 1], [1.4, -2.6, 1], [0, 8, 1], [-1.4, -2.6, 1], [-3.4, -3.2, 1], [-3, -4.6, 1], [-1.2, -4, 1]], false, 1),
    hart: () => glad([[0, -2.6], [3, -6], [6.4, -3.6], [5.6, 0.8], [0, 6.4, 1], [-5.6, 0.8], [-6.4, -3.6], [-3, -6]], false, 1),
    schedel: () => { const p = glad([[-5, -2], [-5, -6], [0, -8], [5, -6], [5, -2], [3, 0.6], [3, 4], [-3, 4], [-3, 0.6]], false, 1); p.gaten = [[-2.2, -3, 1.4], [2.2, -3, 1.4]]; return p; },
    kompas: () => { const p = new Path2D(); p.moveTo(6.6, 0); p.arc(0, 0, 6.6, 0, 6.3); p.moveTo(0, -6); p.lineTo(1.4, 0); p.lineTo(0, 6); p.lineTo(-1.4, 0); p.closePath(); p.lijn = 1; return p; },
    slang: () => { const p = new Path2D(); p.moveTo(-5, 7); p.bezierCurveTo(6, 6, 6, 1, 0, 0); p.bezierCurveTo(-6, -1, -6, -6, 3, -6.6); p.lineTo(5.6, -7.6); p.lijn = 1.3; return p; },
    letters: () => { const p = new Path2D(); p.moveTo(-6, 3); p.lineTo(-6, -3); p.lineTo(-3.6, 0); p.lineTo(-1.2, -3); p.lineTo(-1.2, 3); p.moveTo(1.4, -3); p.lineTo(2.6, 3); p.lineTo(3.8, -1); p.lineTo(5, 3); p.lineTo(6.2, -3); p.lijn = 0.9; return p; },
  };
  function tatoeage(ctx, c, T, x, y, schaal, hoek, motief) {
    const p = (MOTIEF[motief] || MOTIEF.zwaluw)();
    const inkt = T.L > 0.4 ? '#22323c' : '#121a20', a = T.L > 0.4 ? 0.62 : 0.55;
    ctx.save(); ctx.translate(x, y); ctx.rotate(hoek || 0); ctx.scale(schaal, schaal);
    if (p.lijn) zachtLijn(ctx, p, inkt, a, p.lijn, 0.35 / schaal);
    else {
      zachtVlak(ctx, p, inkt, a * 0.85, 0.3 / schaal);
      zachtLijn(ctx, p, inkt, a, 0.7, 0.2 / schaal);
      if (p.gaten) for (const [gx, gy, r] of p.gaten) zachtVlak(ctx, ellips(gx, gy, r, r), T.b, 0.8, 0.2);
    }
    ctx.restore();
  }

  /* ================================================================ nek van voren ==== */
  // Breed, spieren van achter het oor naar het borstbeen, adamsappel, een harde slagschaduw onder de kaak.
  function nekVoor(ctx, c, onderY) {
    const T = huidTonen(c), O = oud(c), n = O.nek;
    const ond = onderY || 150;
    const p = glad([[-n + 2, 70, 1], [n - 2, 70, 1], [n, 92], [n + 1.6, 106], [n + 5, 120], [n + 18, 132], [n + 26, ond], [-n - 26, ond], [-n - 18, 132], [-n - 5, 120], [-n - 1.6, 106], [-n, 92]], false, 1);
    ctx.save(); ctx.clip(p);
    const g = ctx.createLinearGradient(-n - 14, 0, n + 14, 0);
    g.addColorStop(0, mix(T.b, T.s, 0.1)); g.addColorStop(0.35, T.b); g.addColorStop(0.68, T.s); g.addColorStop(1, mix(T.s, T.r, 0.2));
    ctx.fillStyle = g; ctx.fill(p);
    const k = O.kaak;
    zachtVlak(ctx, glad([[-n - 4, 68], [n + 4, 68], [n + 4, 98], [k - 5, 103], [10, 108 + O.onderkin * 3], [-4, 109 + O.onderkin * 3], [-k + 8, 104], [-n - 4, 97]], false, 1), mix(T.s, T.d, 0.6), 0.85, 2.6);
    for (const s of [-1, 1]) {
      zachtLijn(ctx, lijnPad([[(n - 3) * s, 94], [(n - 8) * s, 110], [(n - 15) * s, 124], [5 * s, 138]]), s < 0 ? T.l : T.s, s < 0 ? 0.35 : 0.45, 4, 3);
      zachtLijn(ctx, lijnPad([[(n - 0.5) * s, 98], [(n - 4) * s, 114], [(n - 9) * s, 128], [8 * s, 140]]), T.d, s < 0 ? 0.18 : 0.32, 1.6, 1.6);
      zachtLijn(ctx, lijnPad([[(n + 2) * s, 112], [(n + 14) * s, 126], [(n + 28) * s, 134]]), T.l, s < 0 ? 0.22 : 0.08, 3, 3);
      zachtLijn(ctx, lijnPad([[6 * s, 140], [18 * s, 139], [34 * s, 136]]), T.l, s < 0 ? 0.3 : 0.12, 2, 1.6);
      zachtLijn(ctx, lijnPad([[6 * s, 142.6], [18 * s, 141.8], [34 * s, 139]]), T.d, 0.25, 1.6, 1.6);
    }
    zachtVlak(ctx, ellips(-0.6, 113, 3, 4.6), T.l, 0.3, 2);
    zachtVlak(ctx, ellips(1.6, 117, 3, 2.4), T.s, 0.4, 1.6);
    zachtVlak(ctx, ellips(0, 138, 5, 4), T.d, 0.45, 2.5);
    if (O.onderkin > 0) {
      zachtLijn(ctx, lijnPad([[-14, 104], [0, 107 + O.onderkin * 2], [14, 104]]), T.d, O.onderkin * 0.5, 1.2, 1.2);
      zachtLijn(ctx, lijnPad([[-12, 102.5], [0, 105.5 + O.onderkin * 2], [12, 102.5]]), T.l, O.onderkin * 0.2, 1.4, 1.2);
    }
    if (O.hang > 0.3) for (const [y, w] of [[112, 0.7], [120, 1]]) zachtLijn(ctx, lijnPad([[-n + 7, y + 1.4], [0, y], [n - 7, y + 1.4]]), T.d, (O.hang - 0.25) * 0.28 * w, 0.7, 1);
    if (O.hang > 0.6) for (const s of [-1, 1]) zachtLijn(ctx, lijnPad([[4 * s, 106], [5 * s, 122]]), T.d, (O.hang - 0.5) * 0.4, 0.8, 0.8);
    const tat = kenmerk(c, 'tattoo', 'nek');
    if (tat) tatoeage(ctx, c, T, n - 7, 116, 0.95, 0.15, tat.motief);
    zachtVlak(ctx, sikkel(p, -3, 0), T.r, 0.3, 1.5, 'evenodd');
    ctx.restore();
    omtrek(ctx, p, T.k, 1, 0.7);
  }

  /* ================================================================ het hoofd van voren ==== */
  function hoofdVoor(ctx, c) {
    const T = huidTonen(c);
    const kop = kopPad(c);
    oren(ctx, c, T);
    ctx.save(); ctx.clip(kop);
    huidVlakken(ctx, c, kop, T);
    ctx.restore();
    baard(ctx, c, kop, T);
    ctx.save(); ctx.clip(kop);
    lijnen(ctx, c, T);
    neus(ctx, c, T);
    mond(ctx, c, T);
    oog(ctx, c, T, -1); oog(ctx, c, T, 1);
    wenkbrauwen(ctx, c, T);
    littekens(ctx, c, T);
    if (kenmerk(c, 'tattoo', 'traan')) zachtVlak(ctx, glad([[-17.4, 55], [-16.4, 57.6], [-17.4, 59.2], [-18.4, 57.6]], false, 1), '#1c2830', 0.7, 0.3);
    zachtVlak(ctx, sikkel(kop, -2.2, 0.4), T.r, 0.45, 1.2, 'evenodd');
    ctx.restore();
    if (c.spec.baard === 'kort' || c.spec.baard === 'snor' || c.spec.baard === 'vol' || c.spec.baard === 'ring') snor(ctx, c, c.baard, c.spec.baard !== 'snor');       // over de lip
    omtrek(ctx, kop, T.k, 1, 0.75);
    if (Man.haarVoor) Man.haarVoor(ctx, c, kop, T);
  }

  /* ================================================================ het hoofd in profiel ==== */
  // Kijkt naar links. Achterhoofd en nek in de schaduw, het gezicht in het licht.
  function profielPad(c) {
    const O = oud(c), h = O.hang, k = O.kaak - 30;
    return glad([
      [2, 0], [-14, 3.2], [-24.6, 10.5], [-31, 21], [-33.4, 31], [-35.6, 40], [-36.6, 43.6, 1], [-34.6, 47.6], [-36.2, 52.4], [-40.6, 61], [-45, 66.4],
      [-44.4, 70.2], [-40.6, 71.8], [-36.6, 72.6, 1], [-37.6, 76.6], [-36, 80.9], [-36.8, 83.8], [-34, 87.8], [-35.8, 93], [-34.6, 98.6],
      [-29, 101.6 + h * 1.4], [-15, 102.6 + h * 2.4 + O.onderkin * 2], [0, 98 + h * 1.4], [10 + k, 88.6], [15, 84], [30, 79], [40.4, 66], [45.4, 50], [44.8, 34], [39, 17], [26.4, 5.4],
    ], false, 1);
  }
  function nekProfiel(ctx, c) {
    const T = huidTonen(c), O = oud(c), n = O.nek - 23;
    const p = glad([[-17 - n * 0.3, 92], [-17 - n * 0.6 - O.hang * 2, 104], [-15 - n, 124], [-18, 142], [34, 142], [34 + n, 124], [30 + n * 0.5, 100], [32, 80], [4, 82]], false, 1);
    ctx.save(); ctx.clip(p);
    const g = ctx.createLinearGradient(-20, 0, 34, 0);
    g.addColorStop(0, T.b); g.addColorStop(0.5, T.s); g.addColorStop(1, mix(T.s, T.d, 0.4));
    ctx.fillStyle = g; ctx.fill(p);
    zachtVlak(ctx, ellips(-6, 100, 17, 6, -0.2), mix(T.s, T.d, 0.5), 0.8, 2.6);
    zachtLijn(ctx, lijnPad([[12, 84], [2, 108], [-10, 134]]), T.l, 0.3, 4, 3);
    zachtLijn(ctx, lijnPad([[15, 84], [5, 108], [-7, 134]]), T.d, 0.3, 1.6, 1.6);
    zachtVlak(ctx, ellips(-16, 112, 2.6, 4.2), T.l, 0.4, 1.6);
    zachtVlak(ctx, ellips(-14, 117, 2.4, 2.4), T.s, 0.45, 1.4);
    if (O.hang > 0.3) zachtLijn(ctx, lijnPad([[-16, 104], [-12, 112], [-14, 122]]), T.d, O.hang * 0.4, 1, 1);
    const tat = kenmerk(c, 'tattoo', 'nek');
    if (tat) tatoeage(ctx, c, T, 6, 114, 0.95, -0.1, tat.motief);
    zachtVlak(ctx, sikkel(p, 2.4, 0), T.r, 0.35, 1.2, 'evenodd');
    ctx.restore();
    omtrek(ctx, p, T.k, 1, 0.7);
  }
  function hoofdProfiel(ctx, c) {
    const T = huidTonen(c), O = oud(c), kop = profielPad(c);
    ctx.save(); ctx.clip(kop);
    const g = ctx.createRadialGradient(-26, 38, 4, -10, 48, 66);
    g.addColorStop(0, T.l); g.addColorStop(0.35, mix(T.l, T.b, 0.6)); g.addColorStop(0.7, T.b); g.addColorStop(1, T.s);
    ctx.fillStyle = g; ctx.fill(kop);
    zachtVlak(ctx, glad([[-6, -6], [60, -6], [60, 110], [-2, 110], [-4, 90], [0, 70], [2, 40]], false, 1), mix(T.s, T.d, 0.4), 0.7, 9);
    zachtVlak(ctx, sikkel(kop, 0, -5), T.d, 0.4, 2.6, 'evenodd');
    zachtLijn(ctx, lijnPad([[-30, 100], [-12, 99.5], [4, 93], [11, 86], [12, 72]]), T.d, 0.55 - O.hang * 0.25, 2.6, 1.8 + O.hang * 2);
    zachtLijn(ctx, lijnPad([[-28, 98], [-12, 97], [3, 91]]), T.l, 0.3 - O.hang * 0.2, 1.6, 1.4);
    if (O.hol > 0.3) zachtVlak(ctx, ellips(-14, 72, 6, 7), mix(T.s, T.d, 0.3), O.hol * 0.4, 4);
    if (O.hang > 0) { zachtVlak(ctx, ellips(-18, 96, 8, 4, -0.2), T.s, O.hang * 0.5, 3); zachtLijn(ctx, lijnPad([[-26, 92], [-20, 97], [-12, 98]]), T.d, O.hang * 0.35, 1, 1); }
    if (O.onderkin > 0) zachtLijn(ctx, lijnPad([[-24, 104], [-12, 105 + O.onderkin * 2], [-2, 101]]), T.d, O.onderkin * 0.6, 1, 1);
    zachtVlak(ctx, ellips(-21, 57, 9, 4.6, -0.2), T.l, 0.4, 4);
    zachtLijn(ctx, lijnPad([[-16, 63], [-9, 71], [-6, 80]]), mix(T.s, T.d, 0.3), 0.3 + O.hol * 0.3, 5, 4);
    zachtVlak(ctx, ellips(-12, 34, 6, 10), T.s, 0.3, 5);
    zachtVlak(ctx, ellips(-27, 48.4, 7.4, 5), mix(T.s, T.d, 0.45), 0.85, 2.4);
    zachtVlak(ctx, ellips(-33, 40.6, 4, 2.4), T.l, 0.5, 1.6);
    zachtVlak(ctx, ellips(-22, 64, 7, 6), T.rood, 0.15, 5);
    baardProfiel(ctx, c, kop, T);
    zachtVlak(ctx, glad([[-39.4, 63.6], [-34, 63.4], [-31.6, 67.6], [-34, 71.2], [-39.6, 70.8]], false, 1), T.s, 0.55, 1.2);
    zachtLijn(ctx, lijnPad([[-38.8, 63.8], [-33.6, 64.2], [-31.8, 67.8], [-34.4, 70.8]]), T.d, 0.55, 0.8, 0.6);
    zachtVlak(ctx, ellips(-39.2, 70.8, 2.6, 0.9, 0.15), mix(T.d, '#100604', 0.3), 0.75, 0.5);
    zachtVlak(ctx, ellips(-43.6, 65.6, 1.8, 1.4), T.glans, 0.5, 1);
    zachtLijn(ctx, lijnPad([[-36.6, 52], [-40.6, 61]]), T.l, 0.4, 1.4, 1);
    if (c.spec.baard !== 'kort' && c.spec.baard !== 'snor') {
      lijn(ctx, lijnPad([[-36, 81], [-32, 81.4], [-28.6, 82]]), mix(T.d, '#140806', 0.35), 0.9, 0.95);
      zachtVlak(ctx, ellips(-34.4, 79, 3, 1.3), mix(T.lip, T.d, 0.4), 0.55, 0.8);
      zachtVlak(ctx, ellips(-35, 83.2, 2.4, 1.2), mix(T.lip, T.b, 0.3), 0.5, 0.8);
    }
    zachtVlak(ctx, ellips(-34.4, 87.6, 2.4, 1.4), T.s, 0.55, 1);
    const oog = glad([[-32, 49.8, 1], [-29, 48.6], [-25.2, 49, 1], [-27.6, 51.4]], false, 1);
    vlak(ctx, oog, mix('#c6bcb0', T.s, 0.5));
    ctx.save(); ctx.clip(oog); vlak(ctx, ellips(-30.6, 50.2, 1.6, 2.3), '#1e150e'); zachtVlak(ctx, ellips(-29, 48.8, 4, 1), '#000000', 0.6, 0.6); ctx.restore();
    lijn(ctx, lijnPad([[-32.2, 49.6], [-29, 48.4], [-25.2, 49]]), mix(T.d, '#0a0604', 0.55), 1.3, 0.95);
    zachtLijn(ctx, lijnPad([[-32, 47], [-27.6, 46.2 + O.lid * 0.6], [-23.4, 47.6 + O.lid * 0.6]]), T.d, 0.5 + O.lid * 0.2, 0.9, 0.8);
    const kleur = mix(c.baard.b, '#120f0c', c.baard.L > 0.35 ? 0.25 : 0.12);
    zachtVlak(ctx, glad([[-36.6, 43], [-30, 41.4], [-20, 42], [-19, 43.8], [-29, 44.4], [-36, 45.2]], false, 1), kleur, 0.45, 0.9);
    if (c.fijn > 2) {
      const r = Man.k.rng(91);
      ctx.save(); ctx.lineCap = 'round';
      for (let i = 0; i < 90; i++) {
        const x = -36 + r() * 16, y = 45 - r() * 3;
        ctx.strokeStyle = rgba(r() < c.L.grijs * 0.85 ? '#b9b6b0' : kleur, 0.55); ctx.lineWidth = 0.3;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 1.6 + r() * 1.4 * (1 + O.borstel), y - 0.8 - r() * 0.6); ctx.stroke();
      }
      ctx.restore();
    }
    if (O.kraai > 0) for (const dy of [-1.2, 1, 3]) zachtLijn(ctx, lijnPad([[-24, 49 + dy * 0.6], [-19, 49 + dy * 1.4]]), T.d, O.kraai * 0.45, 0.6, 0.5);
    if (O.voorhoofd > 0) for (const y of [22, 27, 32]) zachtLijn(ctx, lijnPad([[-33, y], [-26, y - 1]]), T.d, O.voorhoofd * 0.35, 0.6, 0.6);
    zachtLijn(ctx, lijnPad([[-34.6, 69.6], [-31, 76], [-29.4, 84]]), T.d, 0.08 + O.plooi * 0.45, 1, 1);
    if (O.wal > 0) { zachtLijn(ctx, lijnPad([[-30, 53.6], [-26.6, 55.2 + O.wal], [-23, 54]]), T.d, 0.15 + O.wal * 0.45, 0.8, 0.8); zachtVlak(ctx, ellips(-27, 53.6, 3.4, 1.4), T.s, O.wal * 0.35, 1.2); }
    if (O.frons > 0) zachtLijn(ctx, lijnPad([[-35.6, 44], [-34.8, 47]]), T.d, O.frons * 0.35, 0.6, 0.5);
    if (O.vlek > 0) for (const [x, y] of [[-20, 24], [-8, 30], [-26, 34], [-4, 16]]) zachtVlak(ctx, ellips(x, y, 1.2, 1), mix(T.d, '#5a3a20', 0.3), O.vlek * 0.25, 0.6);
    for (const x of (c.spec.kenmerken || [])) {
      if (!x || x.soort !== 'litteken') continue;
      if (x.plek === 'wang') litteken(ctx, c, T, lijnPad([[-18, 58], [-15, 64], [-12, 71]]), 1.3);
      if (x.plek === 'wenkbrauw') litteken(ctx, c, T, lijnPad([[-29.6, 40], [-30.4, 45]]), 1);
    }
    zachtVlak(ctx, sikkel(kop, 2.4, 0.4), T.r, 0.4, 1.2, 'evenodd');
    ctx.restore();
    // omtrek, maar niet waar de kaak in de nek overgaat
    const zonder = new Path2D(); zonder.rect(-200, -200, 400, 400); zonder.rect(-4, 84, 60, 40);
    ctx.save(); ctx.clip(zonder, 'evenodd'); omtrek(ctx, kop, T.k, 1, 0.8); ctx.restore();
    const g2 = O.hang * 1.4;
    const oor = glad([[5, 47], [8.4, 43.6], [14.4, 43], [18.4, 47.6], [19, 55], [17.4, 62], [13.6, 67.4 + g2], [9.6, 70.6 + g2], [6.6, 69.6 + g2], [6.2, 63], [7.6, 57], [5, 52]], false, 1);
    ctx.save(); ctx.clip(oor);
    vlak(ctx, oor, mix(T.s, T.rood, 0.2));
    zachtLijn(ctx, lijnPad([[7.8, 46.4], [13.6, 45.6], [17, 49], [17, 56], [14.6, 62.6]]), T.d, 0.6, 1, 0.7);
    zachtVlak(ctx, ellips(11.4, 55.6, 3, 5.6), T.d, 0.8, 1.2);
    zachtLijn(ctx, lijnPad([[9.6, 49], [14, 49.6], [14.6, 56]]), T.l, 0.3, 1, 0.7);
    zachtVlak(ctx, ellips(9, 67.6 + g2, 2.2, 2), T.rood, 0.35, 1);
    ctx.restore();
    omtrek(ctx, oor, T.k, 1, 0.75);
    if (Man.haarProfiel) Man.haarProfiel(ctx, c, kop, T);
  }
  function baardProfiel(ctx, c, kop, T) {
    const soort = c.spec.baard, B = c.baard;
    if (soort === 'glad') return;
    const vl = glad([[2, 58], [6, 70], [12, 85], [0, 97], [-14, 103], [-30, 102.6], [-35.6, 94], [-34.6, 88], [-37.8, 83.6], [-37.4, 76.6], [-38, 73.6], [-30, 74.4], [-20, 70], [-8, 62]], false, 1);
    zachtVlak(ctx, vl, mix(B.b, T.d, 0.35), soort === 'kort' ? 0.25 : 0.32, 3.4);
    if (soort !== 'stoppels') zachtVlak(ctx, glad([[-38.6, 73.6], [-29, 74.2], [-27.6, 79.4], [-38, 81]], false, 1), B.b, 0.88, 0.8);
    if (soort === 'ring') zachtVlak(ctx, glad([[-36.6, 84], [-30, 84], [-27, 92], [-24, 101], [-32, 104], [-37.6, 96]], false, 1), B.b, 0.88, 1);
    if (soort === 'kort' || soort === 'vol') {
      const bv = soort === 'vol' ? glad([[6, 60], [10, 72], [16, 88], [6, 104], [-12, 113], [-34, 112], [-39, 98], [-37, 88], [-39.6, 83], [-30, 84], [-22, 76], [-10, 66]], false, 1)
        : glad([[4, 62], [8, 72], [13, 86], [1, 99], [-14, 105], [-31, 104.4], [-37.4, 95], [-36, 88], [-38.6, 83], [-30, 84], [-22, 76], [-10, 68]], false, 1);
      Man.k.laag(ctx, [-50, 50, 26, 120], (g) => {
        zachtVlak(g, bv, B.b, 0.9, 1.4);
        g.save(); g.clip(bv);
        const gr = g.createLinearGradient(-36, 80, 14, 100); gr.addColorStop(0, B.l); gr.addColorStop(0.5, B.b); gr.addColorStop(1, B.d);
        g.globalAlpha = 0.8; g.fillStyle = gr; g.fill(bv); g.globalAlpha = 1;
        g.restore();
        g.globalCompositeOperation = 'destination-out';
        zachtVlak(g, glad([[-40, 40], [20, 40], [12, 64], [-8, 70], [-22, 74], [-30, 78]], false, 1), '#000000', 0.85, 4);
        g.globalCompositeOperation = 'source-over';
        if (c.fijn > 1.8) {
          const r = Man.k.rng(52);
          g.lineCap = 'round';
          for (let i = 0; i < 1100; i++) {
            const x = -38 + r() * 52, y = 60 + r() * 46, l = 1.6 + r() * 1.4, h = 1.7 + (r() - 0.5) * 0.6;
            g.strokeStyle = rgba(r() < 0.5 ? B.l : B.d, 0.3 + r() * 0.3); g.lineWidth = 0.32;
            g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(h) * l, y + Math.sin(h) * l); g.stroke();
          }
        }
      });
    }
    void kop;
  }

  /* ================================================================ het hoofd van achteren ==== */
  function hoofdAchter(ctx, c) {
    const T = huidTonen(c), O = oud(c), n = O.nek;
    const nek = glad([[-n, 70, 1], [n, 70, 1], [n + 1.6, 108], [n + 18, 132], [n + 26, 150], [-n - 26, 150], [-n - 18, 132], [-n - 1.6, 108]], false, 1);
    Man.k.vorm(ctx, nek, T, { kern: 0.66, rand: 1.2, binnen: (g) => {
      zachtLijn(g, lijnPad([[0, 92], [0, 140]]), T.d, 0.35, 3, 2.4);                 // de holte langs de wervels
      for (const s of [-1, 1]) zachtLijn(g, lijnPad([[6 * s, 92], [10 * s, 120], [30 * s, 140]]), s < 0 ? T.l : T.s, 0.3, 4, 3);
      zachtVlak(g, ellips(0, 84, 26, 8), T.d, 0.5, 4);                               // onder de schedel
      if (O.hang > 0.3) for (const y of [104, 112]) zachtLijn(g, lijnPad([[-n + 5, y], [0, y + 1.4], [n - 5, y]]), T.d, O.hang * 0.25, 0.7, 0.8);
    } });
    for (const s of [-1, 1]) {
      const oor = glad([[34 * s, 46], [39.6 * s, 44], [41.6 * s, 52], [40.4 * s, 62], [37.6 * s, 70], [34.6 * s, 70]], false, 1);
      Man.k.vorm(ctx, oor, { b: mix(T.s, T.rood, 0.2), l: T.b, s: T.d, d: T.d, r: T.r, k: T.k }, { kern: 0.6, rand: 0, lijn: 1 });
    }
    const kop = kopPad(c);
    Man.k.vorm(ctx, kop, T, { kern: 0.68, rand: 1.6 });
    if (Man.haarAchter) Man.haarAchter(ctx, c, kop, T);
  }

  Man.tatoeage = tatoeage;   // PC5: ook voor hand, onderarm en borst
  Object.assign(Man, { hoofdAchter, hoofdVoor, nekVoor, hoofdProfiel, nekProfiel, huidTonen, mondOpen, kopPad, profielPad, OOG, HOOFD_OUD: OUD, hoofdOud: oud });
}(typeof globalThis !== 'undefined' ? globalThis : this));
