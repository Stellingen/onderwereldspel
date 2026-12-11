/* Persoon: snitfamilie hoed (M3-K deel B; ontwerp 06 v2 §2.1, §3.4, §3.7; docs/revamp/bouw/STIJL.md §1).
 *
 * Tekent hoofddeksels in voor-, zij- en achteraanzicht: pet (ook cap, snapback, tactische pet), beanie, zweetband,
 * vissershoedje, motorhelm, bivakmuts (skimasker), baret, gleufhoed, bontmuts, bouwhelm, flatcap, kepie, capuchon en bandana.
 * Geen religieuze hoofdbedekking (STIJL §1): de snit `hoofddoek` tekent niets en meldt dat.
 *
 * Dit bestand draagt ook de gedeelde hulpjes van deel B (`hulpB`): de ankerpunten, de z-tabel per aanzicht voor de lagen
 * van deel B, de materiaalladders (stof, leer, metaal met glans, plastic) en de opdrachtschrijvers. De andere vijf
 * bestanden van deel B (schoenen, tas, gezicht-oor, nek-pols, ring-handen) lezen ze hier.
 *
 * Aanroep via het register (snit/register.js): teken(V, A, stuk, c) → { verbergt?:[lagen], hoedSoort?, melding? }
 *   V     verzamelaar van persoon-lijst.js (kant, lod, lodG, items)
 *   A     ankers van het register (Snit.ankers(k, kant)); deel B verrijkt ze met hoofd, hand en voet (`verrijk` hieronder)
 *   stuk  een regel uit Persoon.stukken (plek, id, snit, c, c2, mat)
 *   c     { kant, huid, spec, G }: `spec` voor het haarprofiel en `G` (gezicht.js) voor ogen, neus en oren; zonder die twee
 *         gelden gewone maten.
 * Wat de tekenlijst met de uitkomst moet doen: `hoedSoort` aan haar.js geven (hoedProfiel), lagen in `verbergt` weglaten.
 */
(function (wortel) {
  'use strict';
  const NODE = typeof module === 'object' && module && module.exports;
  const L = NODE ? require('../persoon-lijst.js') : (wortel.OW || {}).Persoon;
  if (!L || !L._hulp) throw new Error('snit/hoed: laad eerst persoon-lijst.js');
  const { mix, tonenStof, naarLch, vanLch, glad, ellips, pad, lerp, lerpP, hash, F, S } = L._hulp;

  /* ================================================================ hulpB: z-tabel ==== */
  // Lagen van deel B per aanzicht. Een laag die het lichaam zelf al kent (L.Z) gaat voor; dit vult aan.
  const ZB = {
    voor: { 'handschoen-ver': 23.2, 'pols-ver': 23.4, 'ring-ver': 23.5, grond: 0, 'hoed-achter': 10, 'capuchon-achter': 12, 'tas-rug': 20, 'tas-rug-band': 69.5, benen: 30, romp: 34, schoenen: 40,
      'schoen-over': 46, nek: 50, das: 55.5, bovenlijf: 54, armen: 56, ketting: 58.5, mouwen: 60, jas: 66, jasmouwen: 68, sjaal: 69,
      'tas-heup': 70.5, 'tas-hand': 71, handen: 72, handschoen: 73, pols: 74, ring: 76, oren: 78, oor: 79, hoofd: 80, grill: 85.2,
      masker: 87, bril: 90, 'haar-voor': 92, hoofddeksel: 98, 'hoed-klep': 99 },
    zij: { 'handschoen-ver': 7.2, 'pols-ver': 7.4, 'ring-ver': 7.5, 'schoenen-ver': 10, 'capuchon-achter': 13, 'tas-rug': 24,
      'schoen-over': 46, das: 55.5, ketting: 58.5, sjaal: 69, 'tas-rug-band': 69.5, 'tas-heup': 70.5, 'tas-hand': 73, handschoen: 74.5,
      ring: 76, oor: 81.5, grill: 85.2, masker: 87, 'hoed-klep': 99 },
    achter: { 'hoed-klep': 6, bril: 7, grill: 7, das: 7, ketting: 51, 'handschoen-ver': 23.2, 'pols-ver': 23.4, 'ring-ver': 23.5, 'tas-heup': 20, 'schoen-over': 46, 'tas-rug-band': 67, handschoen: 73,
      ring: 75, 'tas-hand': 75.5, oor: 81.5, sjaal: 82, 'tas-rug': 85, masker: 93, 'capuchon-achter': 79, 'tas-box': 95.5 },
  };
  const HOOFDLAGEN = new Set(['oren', 'oor', 'hoofd', 'grill', 'masker', 'bril', 'haar-voor', 'haar-achter', 'hoed-achter', 'capuchon-achter',
    'hoofddeksel', 'hoed-klep']);
  const Snit = NODE ? require('./register.js') : (wortel.OW.Persoon || {}).Snit;
  function zVan(kant, laag) {
    const a = L.Z && L.Z[kant] && L.Z[kant][laag];
    if (a != null) return a;
    const r = Snit && Snit.Z && Snit.Z[kant] && Snit.Z[kant][laag];
    if (r != null) return r;
    const b = (ZB[kant] || ZB.voor)[laag];
    return b != null ? b : 60;
  }

  /* ================================================================ hulpB: opdrachten ==== */
  // Zelfde vorm als Verzamel.vorm in persoon-lijst.js; z uit de tabel hierboven, lod per laag (hoofd of lijf).
  function lodVan(V, laag) { return HOOFDLAGEN.has(laag) ? (V.lodG != null ? V.lodG : V.lod) : V.lod; }
  function zet(V, laag, it, kant) {
    it.laag = laag; it.z = zVan(kant || V.kant || 'voor', laag); it.snit = 'B';
    V.items.push(it); return it;
  }
  function vorm(V, laag, d, T, o) {
    o = o || {};
    const lod = o.lod != null ? o.lod : lodVan(V, laag);
    const it = { t: 'v', d, k: T, sx: o.sx != null ? o.sx : 1.6, sy: o.sy != null ? o.sy : 0.9,
      hx: lod === 0 ? 0 : (o.hx != null ? o.hx : 0.7), hy: lod === 0 ? 0 : (o.hy != null ? o.hy : 0.5),
      rw: lod === 0 ? 0 : (o.rw != null ? o.rw : 0.8), lw: o.lw != null ? o.lw : (lod === 0 ? 1.4 : 1.2), gl: o.gl === true && lod > 0 };
    if (o.lc) it.lc = o.lc;
    if (o.lijnD != null) it.lijnD = o.lijnD;
    if (o.in && o.in.length) it.in = o.in.filter(Boolean);
    return zet(V, laag, it);
  }
  const vlak = (V, laag, d, c, a) => zet(V, laag, F(d, c, a));
  const lijn = (V, laag, d, c, w, a, extra) => zet(V, laag, S(d, c, w, a, extra));
  // stiksel: fijne streepjeslijn in een lichtere tint (alleen bij hoog detail)
  const stiksel = (d, c, w, a) => S(d, c, w || 0.35, a == null ? 0.8 : a, { dash: [(w || 0.35) * 3, (w || 0.35) * 2.4], cap: 'butt' });

  /* ================================================================ hulpB: materiaal ==== */
  const TONEN = new Map();
  // Metaal (ontwerp 06 §3.4): hoog contrast, twee harde lichtpunten, boven luchtkleur, onder grondbruin.
  function tonenMetaal(c) {
    const sl = 'm' + c; if (TONEN.has(sl)) return TONEN.get(sl);
    const [Lm, C, h] = naarLch(c);
    const t = { b: c, h: vanLch(Math.min(0.98, Lm + 0.2), C * 0.6, h), s: vanLch(Lm * 0.66, C * 1.05, h), d: vanLch(Lm * 0.44, C, h),
      r: vanLch(Math.min(0.96, Lm + 0.14), C * 0.35 + 0.02, 240), l: vanLch(Math.max(0.16, Lm * 0.36), C * 0.9, h),
      lucht: mix(vanLch(Math.min(0.95, Lm + 0.12), C * 0.5, h), '#cfe2f4', 0.4), grond: mix(vanLch(Lm * 0.55, C, h), '#5a4330', 0.35), glim: '#ffffff' };
    TONEN.set(sl, t); return t;
  }
  // Leer: stofladder met meer contrast en een warme glans; lak nog harder.
  function tonenLeer(c) {
    const sl = 'l' + c; if (TONEN.has(sl)) return TONEN.get(sl);
    const t0 = tonenStof(c), [Lm] = naarLch(t0.b);
    const t = Object.assign({}, t0, { s: mix(t0.s, t0.d, 0.35), h: mix(t0.h, '#ffffff', 0.08), glim: mix(t0.b, '#ffffff', Lm < 0.4 ? 0.55 : 0.7) });
    TONEN.set(sl, t); return t;
  }
  function tonenGlas(c) {   // donker glas en vizier: diep met koele reflectie
    const sl = 'g' + c; if (TONEN.has(sl)) return TONEN.get(sl);
    const [Lm, C, h] = naarLch(c);
    const t = { b: vanLch(Math.min(0.42, Lm * 0.7), C * 0.8, h), h: vanLch(Math.min(0.55, Lm * 0.7 + 0.12), C * 0.6, h),
      s: vanLch(Math.min(0.3, Lm * 0.5), C, h), d: vanLch(0.16, C * 0.8, h), r: '#9fc6e6', l: vanLch(0.14, C * 0.7, h), glim: '#e8f4ff' };
    TONEN.set(sl, t); return t;
  }
  const METAALNAMEN = new Set(['goud', 'rose', 'zilver', 'staal']);
  const kleurHex = (x, std) => (x && x.c ? x.c : typeof x === 'string' && x[0] === '#' ? x : std);
  const isMetaal = (x) => !!(x && (METAALNAMEN.has(x.id) || x.id === 'zwart-staal'));
  // Tonen van een stuk naar materiaal: metaal, leer, glas of stof (stof is de standaard).
  function tonen(x, mat, std) {
    const c = kleurHex(x, std || '#3a3d42');
    if (mat === 'metaal' || isMetaal(x)) return tonenMetaal(c);
    if (mat === 'leer' || mat === 'lak' || mat === 'glans') return tonenLeer(c);
    if (mat === 'glas') return tonenGlas(c);
    return tonenStof(c);
  }
  // Glansstreep (leer, lak, plastic): kort en hard, op de bolste plek.
  const glans = (pts, T, w, a) => S(glad(pts), T.glim || mix(T.h, '#ffffff', 0.6), w || 0.9, a == null ? 0.7 : a);
  // Metaalvlak: lucht boven, grond onder, twee lichtpunten (als details binnen een vorm).
  function metaalIn(cx, cy, rx, ry, T, lod) {
    const uit = [F(ellips(cx, cy + ry * 0.55, rx * 1.1, ry * 0.6), T.grond, 0.55), F(ellips(cx - rx * 0.1, cy - ry * 0.55, rx * 0.95, ry * 0.45), T.lucht, 0.55)];
    if (lod > 0) uit.push(F(ellips(cx - rx * 0.38, cy - ry * 0.35, Math.max(0.35, rx * 0.2), Math.max(0.3, ry * 0.16)), T.glim, 0.9));
    if (lod > 1) uit.push(F(ellips(cx + rx * 0.3, cy + ry * 0.2, Math.max(0.2, rx * 0.09), Math.max(0.2, ry * 0.09)), T.glim, 0.75));
    return uit;
  }

  /* ================================================================ hulpB: ankers ==== */
  // Deel B hangt aan de ankers van het register (Snit.ankers: romp, hals, arm, been, hoofd) en verrijkt ze met wat kleine
  // stukken nodig hebben. Niets staat op vaste coördinaten: alles volgt uit die punten.
  //   H(x, y)       hoofd: lokaal → figuur; kruin y −26, kin y +26; voor/achter x opzij, zij x naar voren
  //   B             halve hoofdbreedte (zij: halve diepte);  G: oy (ogen), oa, ex, ny, nb, nx, my, mw, mx, kinY, by
  //   oorlel[sg]    lokaal punt van de oorlel (zij: alleen +1)
  //   nek, NW       halsbasis midden en halve nekbreedte;  hals(sg) zijkant van de hals op de kraag
  //   borst, rug    borstbeen en midden tussen de schouderbladen;  schouder[sg], heup[sg], taille (y)
  //   arm[sg]       register-arm plus u (elleboog → pols) en n (naar buiten), zicht 'voor' | 'ver'
  //   hand[sg]      P(u, v) over de handrug (u langs de hand, v naar buiten), s, ring(t)
  //   voet[sg]      enkel, s, sp, P(u, v) (voor/achter: als de schoen van het lichaam; zij: u naar voren, v omhoog)
  // `c` van het register mag `spec` (haarprofiel, huid) en `G` (gezicht.js) meegeven; anders gelden gewone maten.
  const G_STD = { oy: 0.5, oa: 7.3, ex: 0, ny: 11.1, nb: 3.1, nx: 0, my: 16.5, mw: 5, mx: 0, kinY: 25.6, by: -5, lip: 1 };
  const SPEC_STD = { haar: { hoedprofiel: 'kort', textuur: 'steil', kleur: { b: '#2a2220' } }, huid: { d: '#5a3a28', b: '#c99670' }, lijf: { figuur: 'm' } };
  const midden = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  // Profiel opzij in lokale hoedeenheden (x naar voren, zoals A.H opzij): oog, neus, mond, kin, oor en oorlel.
  const PROFIEL = { oog: [14.5, -2], neus: [20.6, 7], mond: [18, 13.6], kin: [15.2, 24], oor: [-4.2, 3.4], lel: [-4.4, 9.6], voorhoofd: [16.6, -10] };
  const ZIJ_H = (k) => (x, y) => k.H(x * 1.05 - 2.6, y);
  // Uit het kader van de tekenlijst (k.anker en de gewrichten k.j): de benoemde ankers plus hand en voet zoals het lichaam
  // ze zelf tekent, zodat een handschoen of schoen precies past.
  function verrijkKader(V, k, c) {
    const kant = k.kant || V.kant || 'voor', spec = c.spec || SPEC_STD, zij = kant === 'zij';
    const G = Object.assign({}, G_STD, kant === 'voor' && c.G ? c.G : {});
    const an = k.anker, cx = k.cx;
    const zv = (sg) => (kant === 'voor' ? sg : kant === 'achter' ? -sg : sg);   // schermkant → z van het skelet (zij: +1 = nabij)
    const ZA = (n, sg) => { const p = an[n][zv(sg) === 1 ? 'l' : 'r']; return [p[0], p[1]]; };
    const A = { kant, spec, G, huid: c.huid || null, k, cx, vloer: k.vloer, s: k.s, fig: k.fig, zone: k.zone, lw: k.LW,
      lod: V.lod != null ? V.lod : 2, lodG: V.lodG != null ? V.lodG : (V.lod != null ? V.lod : 2), B: k.B, prof: PROFIEL };
    A.H = zij ? ZIJ_H(k) : k.H;
    if (zij) A.B = 17;
    A.oorlel = zij ? { 1: PROFIEL.lel } : kant === 'achter' ? { '-1': [-(k.B + 1.8), 7.4], 1: [k.B + 1.8, 7.4] } : { '-1': [-(G.B || k.B) - 1.5, G.ny + 1.2], 1: [(G.B || k.B) + 1.5, G.ny + 1.2] };
    if (kant === 'voor') A.B = G.B || k.B;
    // romp
    A.NW = k.NW; A.yNek = k.yNek; A.yS = k.yS; A.yH = k.yH; A.taille = k.yH - 21;
    A.SW = k.SW; A.CW = k.CW; A.WW = k.WW; A.HW = k.HW;
    A.nek = [an.nek[0], an.nek[1]];
    if (zij) {
      const R = k.romp(0), w = (dx, y) => k.warp(cx + dx, y);
      const op = (y, i) => { for (let j = 0; j < R.length - 1; j++) if (y >= R[j][0] && y <= R[j + 1][0]) { const t = (y - R[j][0]) / (R[j + 1][0] - R[j][0]); return lerp(R[j][i], R[j + 1][i], t); } return R[R.length - 1][i]; };
      A.romp = { voor: (y) => w(op(y, 1), y), achter: (y) => w(op(y, 2), y) };
      A.hals = (sg) => w(sg > 0 ? 6.6 : -7, k.yNek - 2);
      A.borst = w(op(k.yS + 18, 1) - 0.6, k.yS + 18);
      A.rug = w(op(k.yS + 18, 2) + 0.6, k.yS + 18);
      A.schouder = { '-1': w(-6, k.yS - 2), 1: w(6, k.yS - 2) };
      A.heup = { '-1': w(op(k.yH - 4, 2), k.yH - 4), 1: w(op(k.yH - 4, 1), k.yH - 4) };
    } else {
      const R = k.romp(0), w = k.warp, sp = kant === 'achter' ? -1 : 1;
      const op = (y) => { for (let j = 0; j < R.length - 1; j++) if (y >= R[j][1] && y <= R[j + 1][1]) return lerp(R[j][0], R[j + 1][0], (y - R[j][1]) / (R[j + 1][1] - R[j][1])); return R[R.length - 1][0]; };
      A.romp = { breed: op, punt: (dx, y) => w(cx + dx, y) };
      A.hals = (sg) => w(cx + sg * (k.NW + 1), k.yNek - 2);
      A.borst = w(cx, k.yS + 20);
      A.rug = w(cx, k.yS + 22);
      A.schouder = { '-1': w(cx - k.SW * 0.74, k.yS - 2.6), 1: w(cx + k.SW * 0.74, k.yS - 2.6) };
      A.heup = { '-1': w(cx - op(k.yH - 4), k.yH - 4), 1: w(cx + op(k.yH - 4), k.yH - 4) };
      void sp;
    }
    // armen en handen (dezelfde rekenregel als hand() in de tekenlijst)
    A.arm = {}; A.hand = {}; A.been = {}; A.voet = {};
    for (const sg of [-1, 1]) {
      const z = zv(sg), jn = (n) => k.j[n + z];
      const sh = ZA('schouder', sg), elb = ZA('elleboog', sg), pols = ZA('pols', sg);
      let ux = pols[0] - elb[0], uy = pols[1] - elb[1]; let l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l;
      const ver = zij ? z === -1 : false, zijde = kant === 'voor' ? z : kant === 'achter' ? -z : -1;
      const vormH = k.sk && k.sk.armen && k.sk.armen[z] ? k.sk.armen[z].handVorm : 'los';
      A.arm[sg] = { sg, z, sh, elb, pols, u: [ux, uy], n: [uy * zijde, -ux * zijde], ver, zicht: ver ? 'ver' : 'voor' };
      const hp = jn('hand') || pols;
      let hx = hp[0] - pols[0], hy = hp[1] - pols[1]; l = Math.hypot(hx, hy);
      if (l < 4) { hx = ux; hy = uy; l = 1; } else { hx /= l; hy /= l; }
      const hs = k.hand, kort = Math.max(0.55, Math.min(1, (l === 1 ? 17 * hs : l) / (17 * hs)));
      const nx = hy * zijde, ny = -hx * zijde;
      const P = (u, v) => [pols[0] + (hx * u * kort + nx * v) * hs, pols[1] + (hy * u * kort + ny * v) * hs];
      A.hand[sg] = { P, s: hs, sg: zijde, u: [hx, hy], n: [nx, ny], vorm: vormH, verborgen: vormH === 'zak' || vormH === 'onder', zicht: ver ? 'ver' : 'voor',
        ring: (t) => P(24.5 + (t || 0) * 2.2, 2.6), palm: kant === 'achter' };
      // been en voet (dezelfde rekenregel als schoen() in de tekenlijst)
      const knie = ZA('knie', sg), enkel = ZA('enkel', sg);
      A.been[sg] = { sg, z, heup: ZA('heup', sg), knie, enkel, ver };
      const s = k.voet / 47;
      const hl = jn('hiel'), bl = jn('bal'), tn = jn('teen');
      if (zij) {
        let vx = tn[0] - hl[0], vy = tn[1] - hl[1]; const vl = Math.hypot(vx, vy) || 1; vx /= vl; vy /= vl;
        const Q = (u, v) => [hl[0] + (vx * u - vy * v) * s, hl[1] + (vy * u + vx * v) * s];
        A.voet[sg] = { enkel, s: s * 1.22, sp: 0, sg, zicht: ver ? 'ver' : 'voor', P: (u, v) => Q((u + 6.6) * 1.84, -v * 1.7) };
      } else {
        const sp = Math.max(-0.2, Math.min(1, (tn[0] - enkel[0]) / (k.voet * 0.6) * zijde)) + 0.25;
        const vl = Math.max(hl[1], bl[1]) + 1, ay = vl - 19 * s;
        A.voet[sg] = { enkel, s, sp, sg: zijde, zicht: 'voor', vloer: vl, P: (u, v) => [enkel[0] + zijde * u * s, ay + v * s] };
      }
    }
    return A;
  }
  function verrijk(V, R, c) {
    c = c || {};
    if (R && R.anker && R.j) return verrijkKader(V, R, c);
    if (c.k && c.k.anker && c.k.j) return verrijkKader(V, c.k, c);
    const kant = R.kant || V.kant || 'voor', spec = c.spec || SPEC_STD;
    const G = Object.assign({}, G_STD, c.G || {});
    const romp = {};
    for (const r of R.romp || []) romp[r.n] = r;
    const A = Object.assign({}, R, { kant, spec, G, huid: c.huid || null, lod: V.lod != null ? V.lod : 2, lodG: V.lodG != null ? V.lodG : (V.lod != null ? V.lod : 2) });
    const hd = R.hoofd, zij = kant === 'zij';
    // hoofd: as van kruin naar kin; zij rechtop met het hoofdmidden als oorsprong
    if (zij) {
      A.B = hd.rx - 1;
      const sy = (hd.kin[1] - hd.kruin[1]) / 52;
      A.H = (x, y) => [hd.c[0] + x, hd.c[1] + y * sy];
    } else {
      A.B = hd.rx - 1;
      const dx = (hd.kin[0] - hd.kruin[0]) / 52, dy = (hd.kin[1] - hd.kruin[1]) / 52, l = Math.hypot(dx, dy) || 1;
      const rx = dy / l, ry = -dx / l;
      A.H = (x, y) => [hd.c[0] + rx * x + dx * y, hd.c[1] + ry * x + dy * y];
    }
    A.oorlel = zij ? { 1: [-2, G.ny + 1] } : { '-1': [-(A.B + 0.9), G.ny + 1], 1: [A.B + 0.9, G.ny + 1] };
    // romp
    const rp = (n) => romp[n] || romp.borst || { l: [R.cx - 20, 150], r: [R.cx + 20, 150] };
    A.NW = Math.abs(rp('nek').r[0] - rp('nek').l[0]) / 2 - (zij ? 4 : 0.4);
    A.nek = midden(rp('nek').l, rp('nek').r);
    if (zij) A.nek = [lerp(rp('nek').l[0], rp('nek').r[0], 0.55), rp('nek').l[1] + 1];
    A.hals = (sg) => (zij ? [A.nek[0] + sg * A.NW, A.nek[1] - 2] : lerpP(A.nek, sg < 0 ? rp('nek').l : rp('nek').r, 1.12).map((v, i) => v - (i ? 2 : 0)));
    A.yNek = A.nek[1] + 1;
    const br = rp('borst');
    A.borst = zij ? [br.r[0] - 1, br.r[1]] : midden(br.l, br.r);
    A.rug = zij ? [br.l[0] + 1, br.l[1] - 4] : midden(rp('oksel').l, rp('oksel').r);
    A.CW = Math.abs(br.r[0] - br.l[0]) / 2;
    A.SW = Math.abs(rp('oksel').r[0] - rp('oksel').l[0]) / 2;
    A.WW = Math.abs(rp('taille').r[0] - rp('taille').l[0]) / 2;
    A.HW = Math.abs(rp('heup').r[0] - rp('heup').l[0]) / 2;
    A.yS = rp('schouder').l[1] - 1.8;
    A.yH = rp('heup').l[1] + 4;
    A.taille = rp('taille').l[1];
    A.schouder = { '-1': rp('trap').l, 1: rp('trap').r };
    A.heup = { '-1': rp('heup').l, 1: rp('heup').r };
    A.rompN = romp;
    // rompfuncties zoals in verrijkKader: punt (voor/achter, midden + dx), voor- en achterkant opzij
    const rijen = (R.romp || []).slice().sort((x, y) => x.l[1] - y.l[1]);
    const opY = (y, kantNaam) => { for (let j = 0; j < rijen.length - 1; j++) { const a = rijen[j][kantNaam], b = rijen[j + 1][kantNaam]; if (y >= a[1] && y <= b[1]) return lerpP(a, b, (y - a[1]) / ((b[1] - a[1]) || 1)); } return rijen.length ? rijen[y < rijen[0].l[1] ? 0 : rijen.length - 1][kantNaam].slice() : [R.cx, y]; };
    A.romp = { punt: (dx, y) => { const m = midden(opY(y, 'l'), opY(y, 'r')); return [m[0] + dx, y]; }, voor: (y) => opY(y, 'r'), achter: (y) => opY(y, 'l'), breed: (y) => Math.abs(opY(y, 'r')[0] - opY(y, 'l')[0]) / 2 };
    // armen en handen
    const fig = R.fig || 'm', zl = (R.zone && R.zone.ledematen) || R.lw || 1;
    const hs = 1.08 * (R.s || 1) * (fig === 'v' ? 0.93 : fig === 'n' ? 0.965 : 1) * (0.92 + 0.08 * zl);
    A.arm = {}; A.hand = {};
    for (const sg of [-1, 1]) {
      const a = R.arm[sg];
      let ux = a.pols[0] - a.elb[0], uy = a.pols[1] - a.elb[1]; const l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l;
      const zs = zij ? 1 : sg;                       // zij: beide handen met de rug naar je toe
      A.arm[sg] = Object.assign({}, a, { u: [ux, uy], n: [uy * zs, -ux * zs], zicht: a.ver ? 'ver' : 'voor', sg });
      const dr = -zs * (a.vrij ? 0.2 : 0.1), cr = Math.cos(dr), sr = Math.sin(dr);
      const vx = ux * cr - uy * sr, vy = ux * sr + uy * cr, nx = vy * zs, ny = -vx * zs;
      const P = (u, v) => [a.pols[0] + (vx * u + nx * v) * hs, a.pols[1] + (vy * u + ny * v) * hs];
      A.hand[sg] = { P, s: hs, sg: zs, u: [vx, vy], n: [nx, ny], zicht: A.arm[sg].zicht, ring: (t) => P(24.5 + (t || 0) * 2.2, 2.6), palm: kant === 'achter' };
    }
    // voeten
    const fs = 1.22 * (R.s || 1) * (fig === 'v' ? 0.92 : fig === 'n' ? 0.96 : 1);
    A.voet = {};
    for (const sg of [-1, 1]) {
      const b = R.been[sg], enkel = b.enkel.slice();
      if (zij) {
        const vl = R.vloer - (b.ver ? 0.6 : 0);
        A.voet[sg] = { enkel, s: fs, sp: 0, sg, zicht: b.ver ? 'ver' : 'voor', vloer: vl, P: (u, v) => [enkel[0] + u * fs * 1.5, vl - v * fs] };
      } else {
        const sp = b.vrij ? 0.8 : b.stand ? 0.35 : 0.45, ay = R.vloer - 18.6 * fs + (b.vrij ? 1.6 : 0);
        A.voet[sg] = { enkel, s: fs, sp, sg, zicht: 'voor', vrij: b.vrij, vloer: R.vloer, P: (u, v) => [enkel[0] + sg * u * fs, ay + v * fs] };
      }
    }
    return A;
  }
  const HP = (A, pts) => pts.map(([x, y, h]) => { const q = A.H(x, y); if (h) q.push(1); return q; });
  const hgl = (A, pts, dicht, t) => glad(HP(A, pts), dicht, t);
  const hel = (A, x, y, rx, ry) => ellips(x, y, rx, ry, A.H);
  // Elke punt die de figuur in staat, per stuk vast (zelfde persoon, zelfde beeld).
  const zaadVan = (stuk) => hash(stuk.id + (stuk.variant || '')) % 97;

  const hulpB = { ZB, zVan, zet, vorm, vlak, lijn, stiksel, tonen, tonenMetaal, tonenLeer, tonenGlas, tonenStof, kleurHex, isMetaal, glans, metaalIn,
    verrijk, HP, hgl, hel, zaadVan, mix, glad, ellips, pad, lerp, lerpP, F, S };

  /* ================================================================ hoed ==== */
  // Welke hoedsoort haar.js moet kennen om het haar aan te passen (hoedProfiel): pet, muts, hoed, capuchon of helm.
  const HOEDSOORT = { pet: 'pet', flatcap: 'pet', kepie: 'pet', beanie: 'muts', bontmuts: 'muts', baret: 'muts', bandana: 'muts',
    zweetband: null, bucket: 'hoed', gleufhoed: 'hoed', helm: 'helm', bouwhelm: 'helm', skimasker: 'capuchon', bivakmuts: 'capuchon',
    capuchon: 'capuchon' };
  // Lagen die een stuk helemaal bedekt (het haar zit eronder; het verdwijnt niet stil: wat buiten de vorm valt blijft).
  const VERBERGT = { skimasker: ['haar-voor', 'baard-voor', 'snor'], bivakmuts: ['haar-voor', 'baard-voor', 'snor'], helm: [] };
  const SNITTEN = ['pet', 'beanie', 'zweetband', 'bucket', 'helm', 'skimasker', 'bivakmuts', 'baret', 'gleufhoed', 'bontmuts', 'bouwhelm',
    'flatcap', 'kepie', 'capuchon', 'bandana'];

  let HAAR = undefined;
  const haarJs = () => { if (HAAR === undefined) HAAR = NODE ? (() => { try { return require('../haar.js'); } catch (e) { return null; } })() : (wortel.OW.Persoon || {}).haar || null; return HAAR; };
  function maat(A, soort) {
    // De hoed past zich aan het haar aan (advies 03 §3.7): schaal en hoogte uit het hoedprofiel van haar.js als dat er is.
    let schaal = 1, hoogte = 1;
    const HR = haarJs();
    if (HR && HR.hoedProfiel && soort) { const p = HR.hoedProfiel(A.spec, soort); schaal = p.schaal || 1; hoogte = p.hoogte || 1; }
    else if (A.spec.haar.hoedprofiel === 'volume') { schaal = 1.08; hoogte = soort === 'muts' ? 1.25 : 1; }
    const pr = A.spec.haar.hoedprofiel;
    // krullen en kroes duwen de hoed iets op, ook als het profiel kort is
    const tex = A.spec.haar.textuur, kaal = pr === 'plat';
    const op = (pr === 'volume' ? 3 : tex === 'kroes' || tex === 'krullend' ? 1.2 : 0) - (kaal ? 0.6 : 0);
    return { R: (A.B + 1.4) * schaal + (kaal ? -0.4 : 0.3), schaal, hoogte, op, pr };
  }

  function teken(V, R, stuk, c) {
    const A = verrijk(V, R, c);
    const snit = stuk.snit;
    if (snit === 'hoofddoek') return { melding: 'snit hoofddoek vervalt (STIJL §1); niets getekend' };
    const T = tonen(stuk.c, stuk.mat, '#3a3d42');
    const T2 = stuk.c2 ? tonen(stuk.c2, stuk.mat) : null;
    const m = maat(A, HOEDSOORT[snit]);
    const f = TEKEN[snit] || TEKEN.pet;
    f(V, A, stuk, T, T2, m);
    return { hoedSoort: HOEDSOORT[snit] || null, verbergt: (VERBERGT[snit] || []).slice() };
  }

  /* ---------------------------------------------------------------- bouwstenen ---- */
  // Kroon van voren (of achter): rand op yR, bovenkant op top, iets breder dan het hoofd.
  function kroonPts(R, yR, top, bol) {
    const b = bol == null ? 1 : bol;
    return [[-R, yR, 1], [-R - 0.5, yR - 5], [-R * (0.78 + 0.06 * b), top + 5.5 * b], [-R * 0.42, top + 0.8], [0, top], [R * 0.42, top + 0.8],
      [R * (0.78 + 0.06 * b), top + 5.5 * b], [R + 0.5, yR - 5], [R, yR, 1], [0, yR + 1.2]];
  }
  // Kroon van opzij: achterhoofd links (−x), voorhoofd rechts (+x).
  function kroonZij(R, yR, top, voorOp) {
    const vo = voorOp || 0;
    return [[-R - 1, yR + 1.5, 1], [-R - 1.8, yR - 6], [-R * 0.75, top + 4.5], [-R * 0.1, top], [R * 0.55, top + 1.6 - vo], [R + 0.6, yR - 7 - vo * 0.5],
      [R + 0.8, yR - 1, 1], [0, yR + 0.4]];
  }
  // Schaduw van een rand of klep op voorhoofd en ogen (in de laag van de hoed, onder de klep, alleen op de huid).
  function randSchaduw(V, A, yR, diep, breed) {
    if (A.kant === 'achter') return;
    const B = A.B, x0 = A.kant === 'zij' ? A.B * 0.15 : -B + 1.2, x1 = A.kant === 'zij' ? A.B + 0.4 : B - 1.2;
    const d = hgl(A, [[x0, yR], [x1, yR], [x1 - 0.3, yR + diep * 0.8], [(x0 + x1) / 2, yR + diep], [x0 + 0.3, yR + diep * 0.8]], true, 0.8);
    vlak(V, 'masker', d, mix(A.spec.huid.d || '#4a3020', '#1a1230', 0.25), 0.28 + (breed ? 0.1 : 0));
  }
  function naden(A, pts, T, w, a) { return S(hgl(A, pts, false), T.d, w || 0.6, a == null ? 0.55 : a); }
  // Breisel: verticale ribben in een boord (beanie, bivakmuts).
  function ribben(A, x0, x1, y0, y1, n, T, lod) {
    if (lod === 0) return null;
    const p = pad(A.H);
    for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); p.M(x, y0).L(x * 1.01, y1); }
    return S(p.d, T.s, lod > 1 ? 0.55 : 0.8, 0.75);
  }
  function breisel(A, x0, x1, y0, y1, T, lod) {   // kleine v'tjes: alleen bij hoog detail
    if (lod < 2) return null;
    const p = pad(A.H);
    for (let y = y0; y < y1; y += 2.8) for (let x = x0; x < x1; x += 2.6) p.M(x - 0.7, y).L(x, y + 1).L(x + 0.7, y);
    return S(p.d, T.d, 0.32, 0.35);
  }

  /* ---------------------------------------------------------------- de snitten ---- */
  const TEKEN = {};

  // Pet: zes panelen met naden, knoop, klep. Varianten: snapback (platte klep, gouden logo), tactische pet (montage voor een
  // nachtkijker), cap van Kade 13 (lapje met nummer).
  TEKEN.pet = function (V, A, stuk, T, T2, m) {
    const lg = A.lodG, R = m.R, yR = -12.6 - m.op * 0.3, top = -30.4 - m.op - (m.hoogte - 1) * 6;
    const snap = stuk.id === 'snapback', tac = stuk.id === 'tacpet', kade = stuk.id === 'kadecap';
    const binnen = tonenStof(mix(T.b, '#000000', 0.45));
    if (A.kant === 'zij') {
      // kroon en klep naar voren; de klep buigt (snapback blijft plat)
      const kr = kroonZij(R, yR, top, 0);
      const inn = [naden(A, [[-R * 0.1, top + 0.2], [R * 0.05, yR + 0.3]], T, 0.6), naden(A, [[-R * 0.62, top + 3.2], [-R * 0.8, yR + 0.8]], T, 0.6),
        F(hel(A, R * 0.35, (top + yR) / 2 + 2, R * 0.55, 6), T.s, 0.35), F(hel(A, -R * 0.3, top + 4, R * 0.4, 2.4), T.h, 0.45)];
      if (lg > 0) inn.push(S(hgl(A, [[-R * 0.75, yR - 1.4], [R * 0.5, yR - 1.2]], false), T.d, 0.5, 0.5));
      if (lg > 1) inn.push(F(hel(A, -R * 0.65, yR - 7, 0.7, 0.7), T.d, 0.8), F(hel(A, -R * 0.2, yR - 7.5, 0.7, 0.7), T.d, 0.8));   // luchtgaatjes
      if (snap && lg > 0) inn.push(F(hel(A, R * 0.55, yR - 6.5, 2.6, 2.2), '#c9a54a', 0.95), F(hel(A, R * 0.48, yR - 7.3, 0.9, 0.6), '#fff3c4', 0.9));
      vorm(V, 'hoofddeksel', hgl(A, kr, true, 0.9), T, { sx: 2.6, sy: 1.4, hx: 1, hy: 0.8, rw: 1.1, in: inn });
      vlak(V, 'hoofddeksel', hel(A, -R * 0.08, top + 0.2, 1.3, 0.6), T.d, 0.9);
      const kl = snap ? [[R * 0.4, yR - 0.4, 1], [R + 12, yR - 0.8], [R + 12.6, yR + 1.2, 1], [R * 0.4, yR + 1.6]]
        : [[R * 0.4, yR - 0.8, 1], [R + 6, yR - 0.4], [R + 11.6, yR + 2.2], [R + 11.4, yR + 3.6, 1], [R + 5.4, yR + 2.2], [R * 0.4, yR + 1.4]];
      vorm(V, 'hoed-klep', hgl(A, kl, true, 0.8), T, { sx: 0.4, sy: 1, hx: 0.6, hy: 0.4, rw: 0.6,
        in: [F(hgl(A, [[R * 0.5, yR + 0.9], [R + 11, yR + 2.8], [R + 11, yR + 3.8], [R * 0.5, yR + 1.8]], true), binnen.b, 0.8),
          lg > 1 ? stiksel(hgl(A, [[R * 0.7, yR - 0.1], [R + 10, yR + 1.4]], false), T.h, 0.3, 0.6) : null] });
      randSchaduw(V, A, yR + 1, 5);
      if (tac) tacMontage(V, A, R, yR, top, lg);
      return;
    }
    if (A.kant === 'achter') {
      const kr = kroonPts(R, yR, top);
      const opening = [[-3.2, yR + 1.2], [-3, yR - 5], [0, yR - 7.2], [3, yR - 5], [3.2, yR + 1.2]];
      const inn = [naden(A, [[0, top], [0, yR - 7]], T, 0.6), naden(A, [[-R * 0.52, top + 1.6], [-R * 0.64, yR]], T, 0.6), naden(A, [[R * 0.52, top + 1.6], [R * 0.64, yR]], T, 0.6),
        F(hel(A, R * 0.45, (top + yR) / 2 + 1, R * 0.5, 7), T.s, 0.35), F(hel(A, -R * 0.4, top + 5, R * 0.4, 2.6), T.h, 0.4)];
      // opening boven het verstelband; daar zie je het haar (of de nek)
      inn.push(F(hgl(A, opening, true), mix(A.spec.haar.kleur.b || '#2a2220', '#000000', 0.3), 0.95));
      vorm(V, 'hoofddeksel', hgl(A, kr, true, 0.9), T, { sx: 3, sy: 1.4, hx: 1.2, hy: 0.9, rw: 1.1, in: inn });
      vlak(V, 'hoofddeksel', hel(A, 0, top + 0.5, 1.3, 0.7), T.d, 0.9);
      // verstelband: snapback met plastic noppen, de rest met een metalen gespje
      const band = hgl(A, [[-3.6, yR - 1.8], [3.6, yR - 1.8], [3.6, yR + 0.4], [-3.6, yR + 0.4]], true);
      if (snap || kade) {
        vorm(V, 'hoofddeksel', band, tonenStof(mix(T.b, '#000000', 0.25)), { sx: 0.4, sy: 0.4, lw: 0.8,
          in: lg > 0 ? [-2.2, -0.4, 1.4].map((x) => F(hel(A, x, yR - 0.7, 0.55, 0.55), T.h, 0.9)) : [] });
      } else {
        vorm(V, 'hoofddeksel', band, T, { sx: 0.4, sy: 0.4, lw: 0.8 });
        const mt = tonenMetaal('#8a9096');
        vorm(V, 'hoofddeksel', hgl(A, [[0.6, yR - 2.2], [2.8, yR - 2.2], [2.8, yR + 0.8], [0.6, yR + 0.8]], true), mt, { sx: 0.3, sy: 0.3, lw: 0.6, in: metaalIn(1.7, yR - 0.7, 1.1, 1.5, mt, lg) });
      }
      vlak(V, 'hoed-klep', hgl(A, [[-R * 0.9, yR - 0.6], [R * 0.9, yR - 0.6], [R * 0.7, yR + 3], [-R * 0.7, yR + 3]], true), T.d, 1);
      if (tac) tacMontage(V, A, R, yR, top, lg);
      return;
    }
    // voor
    const kr = kroonPts(R, yR, top);
    const inn = [F(hel(A, R * 0.48, (yR + top) / 2 + 2, R * 0.5, 7.5), T.s, 0.38), F(hel(A, -R * 0.42, top + 5, R * 0.42, 2.8), T.h, 0.45)];
    if (lg > 0) inn.push(naden(A, [[0, top], [0, yR]], T, 0.6), naden(A, [[-R * 0.5, top + 1.4], [-R * 0.62, yR]], T, 0.5), naden(A, [[R * 0.5, top + 1.4], [R * 0.62, yR]], T, 0.5));
    if (lg > 1) inn.push(stiksel(hgl(A, [[-R * 0.95, yR - 1.6], [0, yR - 2.2], [R * 0.95, yR - 1.6]], false), T.h, 0.3, 0.55));
    if (snap) {   // gouden logo: metaal met glans
      const mt = tonenMetaal('#c9a54a');
      inn.push(F(hel(A, 0, (yR + top) / 2 + 1.6, 4.2, 3.2), mt.s, 1), F(hel(A, -0.3, (yR + top) / 2 + 1.2, 3.6, 2.6), mt.b, 1));
      if (lg > 0) inn.push(F(hel(A, -1.4, (yR + top) / 2 + 0.2, 1.2, 0.6), mt.glim, 0.9), S(hgl(A, [[-2, (yR + top) / 2 + 2.6], [0, (yR + top) / 2 + 0.6], [2, (yR + top) / 2 + 2.6]], false), mt.d, 0.6, 0.8));
    }
    if (kade) {   // lapje met "13"
      const lp = T.b && naarLch(T.b)[0] > 0.6 ? '#1c1c1f' : '#ecebe6';
      inn.push(F(hgl(A, [[-3.6, yR - 9.4], [3.6, yR - 9.4], [3.6, yR - 4.4], [-3.6, yR - 4.4]], true), lp, 0.95));
      if (lg > 0) inn.push(S(pad(A.H).M(-2, yR - 8.4).L(-2, yR - 5.4).M(0, yR - 8.4).L(1.8, yR - 8.4).L(0.4, yR - 7).Q(2.2, yR - 6.9, 1.6, yR - 5.6).Q(0.6, yR - 5, -0.2, yR - 5.8).d, T.b, 0.6, 1));
    }
    vorm(V, 'hoofddeksel', hgl(A, kr, true, 0.9), T, { sx: 3.2, sy: 1.5, hx: 1.3, hy: 1, rw: 1.3, in: inn });
    vlak(V, 'hoofddeksel', hel(A, 0, top + 0.6, 1.3, 0.7), T.d, 0.95);
    // klep: naar je toe, onderkant donker; snapback recht en plat met een sticker-randje
    const kd = snap ? 2.4 : 5.6;
    const kl = [[-R * 1.02, yR - 0.6, snap ? 1 : 0], [0, yR - (snap ? 0.6 : 1.8)], [R * 1.02, yR - 0.6, snap ? 1 : 0], [R * 0.78, yR + kd * 0.75], [0, yR + kd + 0.6], [-R * 0.78, yR + kd * 0.75]];
    const kin = [F(hgl(A, [[-R * 0.72, yR + kd * 0.3], [0, yR + kd * 0.55], [R * 0.72, yR + kd * 0.3], [R * 0.6, yR + kd * 0.8], [0, yR + kd + 0.4], [-R * 0.6, yR + kd * 0.8]], true), binnen.b, 0.85)];
    if (lg > 1) kin.push(stiksel(hgl(A, [[-R * 0.8, yR + 0.2], [0, yR - 0.5], [R * 0.8, yR + 0.2]], false), T.h, 0.3, 0.6));
    if (lg > 0) kin.push(S(hgl(A, [[-R * 0.6, yR - 0.4], [-R * 0.1, yR - 1.1]], false), T.h, 0.8, 0.6));
    vorm(V, 'hoed-klep', hgl(A, kl, true, 0.9), T, { sx: 1.2, sy: 1, hx: 0.7, hy: 0.5, rw: 0.8, in: kin });
    randSchaduw(V, A, yR + kd * 0.6, snap ? 3.5 : 6.5);
    if (tac) tacMontage(V, A, R, yR, top, lg);
  };
  // Montageplaat met opgeklapte nachtkijker (mat zwart metaal, groene lens).
  function tacMontage(V, A, R, yR, top, lg) {
    const mt = tonenMetaal('#2e3034'), zij = A.kant === 'zij', ach = A.kant === 'achter';
    if (ach) { vorm(V, 'hoed-klep', hgl(A, [[-4, top - 3], [4, top - 3], [4.5, top + 3], [-4.5, top + 3]], true), mt, { lw: 0.8 }); return; }
    const x0 = zij ? R * 0.45 : 0, y0 = yR - 9.5;
    vorm(V, 'hoofddeksel', hgl(A, [[x0 - 3.2, y0 - 2.8], [x0 + 3.2, y0 - 2.8], [x0 + 3.4, y0 + 3], [x0 - 3.4, y0 + 3]], true), mt, { sx: 0.6, sy: 0.6, lw: 0.9, in: metaalIn(x0, y0, 3, 2.6, mt, lg) });
    const bx = zij ? x0 + 2 : 0, by = top - 2.4;
    const kijker = zij ? [[bx - 2, by - 3], [bx + 8, by - 3.4], [bx + 8.4, by + 2.2], [bx - 2, by + 2.6]] : [[-8.4, by - 3], [8.4, by - 3], [8.8, by + 2.6], [-8.8, by + 2.6]];
    const ki = [F(hgl(A, kijker.map(([x, y]) => [x, y + 3]), true), mt.d, 0.4)];
    if (!zij) for (const sg of [-1, 1]) ki.push(F(hel(A, sg * 4.4, by - 0.2, 2.4, 2.1), '#1a1b1e', 1), F(hel(A, sg * 4.4 - 0.5, by - 0.7, 1.3, 1.1), '#2f6b3e', 1), F(hel(A, sg * 4.4 - 0.9, by - 1.1, 0.5, 0.4), '#c8f5cf', lg > 0 ? 0.9 : 0));
    else ki.push(F(hel(A, bx + 8, by - 0.4, 1.1, 2.4), '#2f6b3e', 1));
    vorm(V, 'hoed-klep', hgl(A, kijker, true, 0.6), mt, { sx: 0.8, sy: 0.8, lw: 1, in: ki });
  }

  // Beanie: gebreide kroon met omgeslagen boord; Nachtuil heeft een klein uillapje.
  TEKEN.beanie = function (V, A, stuk, T, T2, m) {
    const lg = A.lodG, R = m.R + 0.4, yR = -11.2 - m.op * 0.2, top = -32 - m.op - (m.hoogte - 1) * 8, by = yR - 5.4;
    const zij = A.kant === 'zij';
    const kr = zij ? kroonZij(R, yR, top + 0.5, 0) : [[-R, yR, 1], [-R - 0.4, yR - 7], [-R * 0.86, top + 6.5], [-R * 0.45, top + 0.8], [0, top - 0.4], [R * 0.45, top + 0.8], [R * 0.86, top + 6.5], [R + 0.4, yR - 7], [R, yR, 1], [0, yR + 1]];
    const inn = [F(hel(A, R * 0.45, (by + top) / 2 + 2, R * 0.5, 8), T.s, 0.35), F(hel(A, -R * 0.4, top + 5, R * 0.42, 3), T.h, 0.4), breisel(A, -R, R, top + 3, by, T, lg)];
    if (lg > 0) inn.push(S(hgl(A, [[-R * 0.5, top + 2], [-R * 0.55, by]], false), T.s, 0.6, 0.4), S(hgl(A, [[R * 0.45, top + 2], [R * 0.5, by]], false), T.s, 0.6, 0.4));
    // boord
    const bd = zij ? [[-R - 1.2, by - 0.6], [R + 1.2, by - 0.4], [R + 1.1, yR + 0.8], [-R - 1.4, yR + 1.8]] : [[-R - 0.9, by - 0.4], [0, by - 1.2], [R + 0.9, by - 0.4], [R + 0.7, yR + 0.6], [0, yR + 1.6], [-R - 0.7, yR + 0.6]];
    vorm(V, 'hoofddeksel', hgl(A, kr, true, 0.9), T, { sx: 3.2, sy: 1.6, hx: 1.3, hy: 1, rw: 1.3, in: inn });
    const binn = [ribben(A, -R, R, by, yR + 1.4, zij ? 10 : 14, T, lg), S(hgl(A, [[-R, by + 0.4], [0, by - 0.4], [R, by + 0.4]], false), T.h, 0.7, 0.45)];
    if (stuk.id === 'zbeanie' && A.kant !== 'achter' && lg > 0) {
      const x = zij ? R * 0.5 : -R * 0.45, y = (by + yR) / 2;
      binn.push(F(hgl(A, [[x - 2.4, y - 2], [x + 2.4, y - 2], [x + 2.4, y + 2], [x - 2.4, y + 2]], true), '#2a2a2e', 1),
        F(hel(A, x - 0.9, y - 0.2, 0.7, 0.7), '#c9a54a', 1), F(hel(A, x + 0.9, y - 0.2, 0.7, 0.7), '#c9a54a', 1));
    }
    vorm(V, 'hoofddeksel', hgl(A, bd, true, 0.7), T, { sx: 1.6, sy: 1.2, hx: 0.8, hy: 0.6, rw: 1, in: binn });
    randSchaduw(V, A, yR + 0.8, 2.6);
  };

  // Zweetband: badstof om het voorhoofd, het haar blijft erboven zichtbaar.
  TEKEN.zweetband = function (V, A, stuk, T, T2, m) {
    const lg = A.lodG, R = A.B + 0.6 + (m.pr === 'volume' ? 1.2 : 0), y0 = -17.5, y1 = -12, zij = A.kant === 'zij';
    const d = zij ? [[-R - 0.8, y0 + 1], [R + 0.6, y0 - 0.4], [R + 0.8, y1 - 0.4], [-R - 0.6, y1 + 1.2]] : [[-R, y0 + 0.6], [0, y0 - 0.6], [R, y0 + 0.6], [R + 0.2, y1 + 0.4], [0, y1 + 1.2], [-R - 0.2, y1 + 0.4]];
    const inn = [];
    if (lg > 1) { const p = pad(A.H); for (let x = -R + 1; x < R; x += 1.8) for (let y = y0 + 0.8; y < y1; y += 1.8) p.M(x, y).L(x + 0.4, y + 0.4); inn.push(S(p.d, T.s, 0.5, 0.5)); }
    if (A.kant !== 'achter' && lg > 0) {   // zwaluwlogo in de tweede kleur of contrast
      const lc = T2 ? T2.b : naarLch(T.b)[0] > 0.6 ? '#1f2a44' : '#ecebe6', x = zij ? R * 0.4 : -R * 0.15, y = (y0 + y1) / 2;
      inn.push(F(pad(A.H).M(x - 2.6, y - 0.6).Q(x, y + 1.6, x + 2.8, y - 1.6).Q(x + 0.6, y + 0.6, x - 2.6, y - 0.6).Z().d, lc, 0.95));
    }
    vorm(V, 'hoofddeksel', hgl(A, d, true, 0.8), T, { sx: 1.4, sy: 1.2, hx: 0.6, hy: 0.5, rw: 0.9, in: inn });
  };

  // Vissershoedje: ronde kroon en een rand die rondom omlaag valt, met rondgestikte rand.
  TEKEN.bucket = function (V, A, stuk, T, T2, m) {
    const lg = A.lodG, R = m.R + 0.2, yR = -11.6 - m.op * 0.3, top = -31.2 - m.op, zij = A.kant === 'zij';
    const kr = zij ? kroonZij(R * 0.96, yR, top, 0) : [[-R * 0.98, yR, 1], [-R * 0.92, top + 6], [-R * 0.55, top + 0.6], [0, top], [R * 0.55, top + 0.6], [R * 0.92, top + 6], [R * 0.98, yR, 1]];
    const rb = R + 6.5;
    const rand = zij ? [[-rb, yR + 4.6], [-R * 0.6, yR - 1.6], [R * 0.6, yR - 1.6], [rb, yR + 4.6], [rb - 1, yR + 6.2], [0, yR + 2.4], [-rb + 1, yR + 6.2]]
      : [[-rb, yR + 4.8], [-R * 0.8, yR - 1.4], [0, yR - 2.2], [R * 0.8, yR - 1.4], [rb, yR + 4.8], [rb - 1.4, yR + 6.6], [0, yR + 5.2], [-rb + 1.4, yR + 6.6]];
    const inn = [F(hel(A, R * 0.45, (yR + top) / 2 + 2, R * 0.5, 7), T.s, 0.38), F(hel(A, -R * 0.4, top + 4.4, R * 0.42, 2.6), T.h, 0.4)];
    if (lg > 1) for (let i = 1; i <= 3; i++) inn.push(stiksel(hgl(A, [[-R * 0.9, yR - i * 2.1], [0, yR - i * 2.1 - 0.8], [R * 0.9, yR - i * 2.1]], false), T.h, 0.3, 0.5));
    // de rand achter de kroon (bij voor en achter) en ervoor
    vorm(V, 'hoofddeksel', hgl(A, rand, true, 0.8), T, { sx: 1, sy: 1.6, hx: 0.6, hy: 0.4, rw: 0.8,
      in: [F(hgl(A, rand.slice(Math.ceil(rand.length / 2)).concat([[-rb + 2, yR + 3.8]]), true), T.d, 0.5),
        lg > 1 ? stiksel(hgl(A, [[-rb + 1.4, yR + 4.6], [0, yR + 3.4], [rb - 1.4, yR + 4.6]], false), T.h, 0.3, 0.6) : null] });
    vorm(V, 'hoofddeksel', hgl(A, kr, true, 0.9), T, { sx: 2.6, sy: 1.4, hx: 1.1, hy: 0.9, rw: 1.1, in: inn });
    lijn(V, 'hoofddeksel', hgl(A, [[-R * 0.98, yR + 0.2], [0, yR + 1.4], [R * 0.98, yR + 0.2]], false), T.d, 0.8, 0.7);
    randSchaduw(V, A, yR + 4, 6, true);
  };

  // Motorhelm: bol, kinstuk en een donker vizier met spiegeling. Het hoofd zit erin.
  TEKEN.helm = function (V, A, stuk, T, T2, m) {
    const lg = A.lodG, R = A.B + 3.4, zij = A.kant === 'zij', ach = A.kant === 'achter';
    const glas = tonenGlas('#1c2436'), lak = tonenLeer(T.b);
    const top = -33, ond = 25;
    // bolle schaal: breedst op ooghoogte, onder iets ingesnoerd; opzij een kinstuk dat naar voren loopt
    const om = zij ? [[-R - 1, 6], [-R - 1.8, -10], [-R * 0.8, top + 7], [-R * 0.2, top], [R * 0.6, top + 3], [R + 2, -17], [R + 3.4, -4], [R + 3.8, 10], [R + 2, ond - 2], [R * 0.3, ond], [-R * 0.5, ond - 2], [-R - 0.4, 17]]
      : [[-R, 4], [-R - 0.4, -12], [-R * 0.78, top + 6], [-R * 0.4, top + 0.8], [0, top], [R * 0.4, top + 0.8], [R * 0.78, top + 6], [R + 0.4, -12], [R, 4], [R * 0.84, ond - 7], [R * 0.48, ond - 0.6], [0, ond + 0.6], [-R * 0.48, ond - 0.6], [-R * 0.84, ond - 7]];
    const inn = [F(hel(A, -R * 0.38, top + 9, R * 0.36, 6.5), lak.h, 0.55)];
    if (lg > 0) inn.push(glans([[-R * 0.62, top + 11], [-R * 0.28, top + 4.4]].map((p) => A.H(p[0], p[1])), lak, 1.5, 0.85));
    if (lg > 0 && !ach) inn.push(F(hel(A, R * 0.62, 2, R * 0.32, 16), lak.s, 0.45));
    if (ach && lg > 0) inn.push(S(hgl(A, [[-R * 0.75, 12], [0, 14], [R * 0.75, 12]], false), lak.d, 0.9, 0.7), F(hel(A, R * 0.4, -2, R * 0.45, 14), lak.s, 0.3));
    // streep in de tweede kleur over de kruin (wit/zwart/rood: altijd contrast)
    const sk = naarLch(lak.b)[0] > 0.55 ? '#1c1c1f' : '#a3262a';
    if (!zij) inn.push(F(hgl(A, [[-2.2, top + 0.4], [2.2, top + 0.4], [2.6, ach ? 14 : -10], [-2.6, ach ? 14 : -10]], true), sk, 0.85));
    else inn.push(F(hgl(A, [[-R * 0.6, top + 5], [R * 0.5, top + 2.2], [R * 0.6, top + 4.6], [-R * 0.55, top + 7.6]], true), sk, 0.85));
    vorm(V, 'hoofddeksel', hgl(A, om, true, 0.9), lak, { sx: 3.4, sy: 2, hx: 1.4, hy: 1.1, rw: 1.6, lw: 1.4, in: inn });
    if (ach) return;
    // vizier: brede gebogen ruit van wenkbrauw tot onder de neus, met spiegeling
    const vz = zij ? [[R * 0.05, -15], [R + 2, -16], [R + 3.6, -4], [R + 3.9, 7], [R * 0.15, 7]]
      : [[-R + 1.2, -12.6], [-R * 0.5, -15.6], [0, -16], [R * 0.5, -15.6], [R - 1.2, -12.6], [R - 0.6, 3], [R * 0.6, 7], [0, 7.8], [-R * 0.6, 7], [-R + 0.6, 3]];
    const vin = [F(hgl(A, zij ? [[R * 0.5, -14], [R + 2.4, -14.2], [R + 3.4, -8], [R * 0.5, -6]] : [[-R + 2.2, -12.6], [-R * 0.3, -15], [-R * 0.05, -6], [-R + 1.6, -3]], true), glas.h, 0.65)];
    if (lg > 0) vin.push(S(hgl(A, zij ? [[R * 0.7, -13], [R + 2.4, -12]] : [[-R + 3.4, -12], [-R * 0.3, -14.4]], false), glas.glim, 1.2, 0.85),
      S(hgl(A, zij ? [[R + 2.4, 1], [R + 4, -1]] : [[R * 0.25, 3.6], [R - 2.6, 0.4]], false), glas.r, 0.8, 0.6),
      F(hgl(A, zij ? [[R + 1, -8], [R + 4.2, -6], [R + 4.4, 0], [R + 1.2, -2]] : [[R * 0.2, -15], [R * 0.6, -15], [R * 0.9, 0], [R * 0.45, 2]], true), mix(glas.b, '#d9792b', 0.25), 0.4));
    vorm(V, 'hoofddeksel', hgl(A, vz, true, 0.8), glas, { sx: 1.6, sy: 1.6, hx: 0.6, hy: 0.6, rw: 1, lw: 1.2, in: vin });
    // kinstuk: naad en ventilatie
    if (lg > 0 && !zij) {
      lijn(V, 'hoofddeksel', hgl(A, [[-R * 0.75, 10], [0, 12.4], [R * 0.75, 10]], false), lak.d, 0.8, 0.6);
      for (const sg of [-1, 1]) for (let i = 0; i < 3; i++) vlak(V, 'hoofddeksel', hel(A, sg * (2.2 + i * 2.2), 16 + i * 0.5, 0.7, 1), lak.d, 0.9);
    }
    if (lg > 0 && zij) { vlak(V, 'hoofddeksel', hel(A, R + 2.6, 15, 1, 1.6), lak.d, 0.9); lijn(V, 'hoofddeksel', hgl(A, [[R * 0.4, 6], [R + 4.4, 7]], false), lak.d, 0.8, 0.6); }
  };

  // Bivakmuts (skimasker): gebreid, dekt hoofd en hals; één sleuf voor de ogen en een opening voor de mond.
  TEKEN.skimasker = function (V, A, stuk, T, T2, m) {
    const lg = A.lodG, R = A.B + 1.1 + (m.pr === 'volume' ? 2.6 : m.pr === 'lang' || m.pr === 'staart' ? 0.8 : 0), zij = A.kant === 'zij', ach = A.kant === 'achter';
    const G = A.G, top = -28.5 - (m.pr === 'volume' ? 3.5 : 0), ond = G.kinY + 9;
    if (zij) {
      const om = [[-R - 1, 0], [-R - 1.4, -14], [-R * 0.6, top + 2], [0, top], [R * 0.7, top + 3], [R + 0.8, -12], [R + 1.2, G.oy - 3]];
      const ogen = [[R + 1.6, G.oy + 3], [R + 3.4, G.ny - 1], [R + 4, G.ny + 1.4], [R + 1.4, G.my - 1], [R + 1.8, G.kinY + 2], [R * 0.3, ond + 2], [-R * 0.6, ond + 4], [-R - 0.6, 14]];
      // ogen open: bovendeel tot boven het oog, onderdeel vanaf onder het oog, verbonden achter het oor
      const inn = [F(hel(A, -R * 0.4, top + 6, R * 0.5, 4), T.h, 0.4), breisel(A, -R, R, top + 3, ond, T, lg), ribben(A, -R, R * 0.4, ond - 5, ond + 2, 8, T, lg)];
      vorm(V, 'masker', hgl(A, om.concat([[R * 0.6, G.oy - 3], [R * 0.4, G.oy + 3.6]], ogen), true, 0.85), T, { sx: 2.6, sy: 1.4, hx: 1.1, hy: 0.9, rw: 1.2, in: inn });
      if (lg > 0) lijn(V, 'masker', hgl(A, [[R * 0.4, G.oy - 3], [R + 1.2, G.oy - 3]], false), T.d, 0.9, 0.8);
      return;
    }
    const sg2 = ach ? 1 : 1;
    const om = [[-R, G.oy - 4], [-R - 0.8, -12], [-R * 0.82, top + 5], [-R * 0.4, top + 0.4], [0, top - 0.4], [R * 0.4, top + 0.4], [R * 0.82, top + 5], [R + 0.8, -12], [R, G.oy - 4],
      [R + 0.6, 10], [R * 0.9, G.kinY + 2], [R * 0.75 + A.NW * 0.2, ond], [0, ond + 1.5], [-R * 0.75 - A.NW * 0.2, ond], [-R * 0.9, G.kinY + 2], [-R - 0.6, 10]];
    if (ach) {
      const inn = [F(hel(A, -R * 0.35, top + 7, R * 0.45, 5), T.h, 0.4), F(hel(A, R * 0.45, 2, R * 0.45, 16), T.s, 0.35), breisel(A, -R, R, top + 3, ond, T, lg), ribben(A, -R * 0.8, R * 0.8, ond - 6, ond + 1, 12, T, lg)];
      vorm(V, 'masker', hgl(A, om, true, 0.85), T, { sx: 3, sy: 1.6, hx: 1.2, hy: 1, rw: 1.4, in: inn });
      return;
    }
    // gaten met tegengestelde draairichting (sleuf en mond), zodat ze open blijven in vulling en knippad
    const oy = G.oy, sl = [[-G.oa - 7.2, oy - 3.4], [-G.oa - 7.4, oy + 3.6], [0, oy + 3.2 * sg2], [G.oa + 7.4, oy + 3.6], [G.oa + 7.2, oy - 3.4], [0, oy - 4]];
    const mw = G.mw + 2.4, my = G.my + 0.6, mond = [[-mw, my], [0, my + 3.4], [mw, my], [0, my - 2.6]];
    const d = hgl(A, om, true, 0.85) + hgl(A, sl, true, 0.7) + hgl(A, mond, true, 0.8);
    const inn = [F(hel(A, -R * 0.4, top + 6, R * 0.45, 4.4), T.h, 0.4), F(hel(A, R * 0.55, 4, R * 0.35, 14), T.s, 0.35), breisel(A, -R, R, top + 3, ond, T, lg),
      ribben(A, -R * 0.8, R * 0.8, ond - 6, ond + 1, 12, T, lg)];
    if (lg > 0) inn.push(S(hgl(A, sl.concat([sl[0]]), false), T.d, 1.2, 0.85), S(hgl(A, mond.concat([mond[0]]), false), T.d, 1, 0.8),
      S(hgl(A, [[-G.oa - 6, oy - 4.6], [G.oa + 6, oy - 4.6]], false), T.h, 0.7, 0.4));
    vorm(V, 'masker', d, T, { sx: 3, sy: 1.6, hx: 1.2, hy: 1, rw: 1.4, in: inn });
  };
  TEKEN.bivakmuts = TEKEN.skimasker;

  // Baret: platte schijf, schuin naar één kant, klein steeltje; fluweel is donker in het midden en licht aan de rand.
  TEKEN.baret = function (V, A, stuk, T, T2, m) {
    const lg = A.lodG, R = m.R + 3.6, yR = -15.4 - m.op * 0.4, top = -29.5 - m.op, zij = A.kant === 'zij';
    const sch = zij ? 3 : A.kant === 'achter' ? -3 : 3;
    const d = [[-R + 1 - (zij ? 2 : 0), yR + 1, 1], [-R - 1.4, yR - 3 + sch * 0.3], [-R * 0.7, top + 1 + sch * 0.5], [0, top - 0.4], [R * 0.7, top + 1 - sch * 0.4], [R + 2.4, yR - 2 - sch * 0.4], [R + 1.6, yR + 1.6 - sch * 0.2], [R * 0.6, yR + 2.2], [0, yR + 1], [-R * 0.6, yR + 1.6]];
    const inn = [F(hel(A, 0, (yR + top) / 2, R * 0.6, 4), T.s, 0.45)];
    if (lg > 0) inn.push(S(hgl(A, [[-R - 0.6, yR - 3], [-R * 0.6, top + 1.6], [R * 0.4, top + 0.4]], false), T.r, 1.3, 0.55));
    vorm(V, 'hoofddeksel', hgl(A, d, true, 0.9), T, { sx: 2.4, sy: 1.6, hx: 1, hy: 0.8, rw: 1.6, in: inn });
    lijn(V, 'hoofddeksel', hgl(A, [[-R * 0.75, yR + 0.6], [0, yR + 1.6], [R * 0.85, yR + 1.2]], false), T.d, 1, 0.75);
    vlak(V, 'hoofddeksel', hgl(A, [[-0.6, top + 0.2], [-0.2, top - 2.2], [0.8, top - 2.4], [0.8, top + 0.2]], true), T.d, 1);
    randSchaduw(V, A, yR + 1, 2.2);
  };

  // Gleufhoed: kroon met middendeuk en twee knijpers, lint, brede snap-rand (van opzij voor omlaag, achter omhoog).
  TEKEN.gleufhoed = function (V, A, stuk, T, T2, m) {
    const lg = A.lodG, R = m.R + 0.4, yR = -14 - m.op * 0.4, top = -34.4 - m.op, zij = A.kant === 'zij', ach = A.kant === 'achter';
    const lupo = stuk.id === 'lupohoed';
    const lint = tonenStof(mix(T.b, '#0c0c10', 0.62));
    const rb = R * 1.5;
    if (zij) {
      const rand = [[-rb - 1, yR - 2.6], [-R * 0.6, yR - 0.2], [R * 0.6, yR + 0.4], [rb + 3, yR + 2.8], [rb + 2.6, yR + 4], [R * 0.5, yR + 2.4], [-R * 0.6, yR + 1.8], [-rb - 0.6, yR - 1.4]];
      const kr = [[-R * 0.92, yR + 0.6, 1], [-R * 0.95, top + 4.6], [-R * 0.55, top + 0.2], [R * 0.1, top + 2.2], [R * 0.65, top + 0.8], [R * 0.95, top + 6], [R * 0.92, yR + 1.2, 1]];
      vorm(V, 'hoofddeksel', hgl(A, rand, true, 0.8), T, { sx: 0.6, sy: 1.2, hx: 0.6, hy: 0.4, rw: 0.8, in: [lg > 0 ? S(hgl(A, [[-rb, yR - 2], [0, yR + 0.6], [rb + 2.4, yR + 3.2]], false), T.h, 0.7, 0.5) : null] });
      const inn = [F(hel(A, R * 0.5, (yR + top) / 2 + 2, R * 0.45, 7), T.s, 0.4), F(hel(A, -R * 0.4, top + 4, R * 0.4, 2.4), T.h, 0.45),
        F(hgl(A, [[-R * 0.93, yR - 4], [R * 0.93, yR - 3.6], [R * 0.92, yR + 1.2], [-R * 0.92, yR + 0.6]], true), lint.b, 1)];
      if (lg > 0) inn.push(S(hgl(A, [[-R * 0.93, yR - 4], [R * 0.93, yR - 3.6]], false), lint.h, 0.5, 0.6));
      if (lg > 1) inn.push(S(hgl(A, [[-R * 0.5, top + 1.2], [R * 0.1, top + 3.6], [R * 0.6, top + 2]], false), T.d, 0.8, 0.6));
      if (lupo && lg > 0) inn.push(F(hel(A, -R * 0.55, yR - 1.8, 1.2, 1.2), '#c9a54a', 1), F(hel(A, -R * 0.6, yR - 2.2, 0.45, 0.45), '#fff6d0', 0.9));
      vorm(V, 'hoofddeksel', hgl(A, kr, true, 0.9), T, { sx: 2.6, sy: 1.4, hx: 1.1, hy: 0.9, rw: 1.1, in: inn });
      randSchaduw(V, A, yR + 2, 8, true);
      return;
    }
    const rand = [[-rb, yR + 0.8], [-R * 0.9, yR - 2.2], [0, yR - 3.2], [R * 0.9, yR - 2.2], [rb, yR + 0.8], [rb - 2, yR + 2.6], [0, yR + 3.8], [-rb + 2, yR + 2.6]];
    const randIn = [F(hgl(A, [[-rb + 1, yR + 1.2], [0, yR + 1.2], [rb - 1, yR + 1.2], [rb - 2, yR + 2.6], [0, yR + 3.8], [-rb + 2, yR + 2.6]], true), T.d, ach ? 0.2 : 0.55)];
    if (lg > 0) randIn.push(S(hgl(A, [[-rb + 1, yR + 0.6], [-R, yR - 1.4]], false), T.h, 0.8, 0.5));
    if (lg > 1) randIn.push(stiksel(hgl(A, [[-rb + 2.4, yR + 1.6], [0, yR + 2.6], [rb - 2.4, yR + 1.6]], false), T.h, 0.3, 0.45));
    vorm(V, 'hoofddeksel', hgl(A, rand, true, 0.85), T, { sx: 0.8, sy: 1.2, hx: 0.6, hy: 0.4, rw: 0.8, in: randIn });
    const kr = [[-R * 0.9, yR, 1], [-R * 0.92, top + 6], [-R * 0.6, top + 0.8], [-R * 0.18, top + 2.6], [0, top + 3.6], [R * 0.18, top + 2.6], [R * 0.6, top + 0.8], [R * 0.92, top + 6], [R * 0.9, yR, 1], [0, yR + 0.8]];
    const inn = [F(hel(A, R * 0.48, (yR + top) / 2 + 2, R * 0.42, 7), T.s, 0.4), F(hel(A, -R * 0.45, top + 4, R * 0.35, 2.4), T.h, 0.45),
      F(hgl(A, [[-R * 0.92, yR - 4.6], [0, yR - 5], [R * 0.92, yR - 4.6], [R * 0.9, yR + 0.2], [0, yR + 0.8], [-R * 0.9, yR + 0.2]], true), lint.b, 1)];
    if (!ach && lg > 0) inn.push(S(hgl(A, [[-R * 0.24, top + 3], [-R * 0.3, top + 9]], false), T.d, 0.9, 0.6), S(hgl(A, [[R * 0.24, top + 3], [R * 0.3, top + 9]], false), T.d, 0.9, 0.6),
      S(hgl(A, [[0, top + 3.6], [0, yR - 6]], false), T.s, 0.8, 0.5), S(hgl(A, [[-R * 0.92, yR - 4.6], [0, yR - 5], [R * 0.92, yR - 4.6]], false), lint.h, 0.5, 0.6));
    if (!ach && lg > 1) inn.push(F(hgl(A, [[R * 0.5, yR - 4.6], [R * 0.75, yR - 4.6], [R * 0.72, yR + 0.3], [R * 0.52, yR + 0.3]], true), lint.s, 0.9));   // strik van het lint
    if (lupo && !ach && lg > 0) inn.push(F(hel(A, R * 0.62, yR - 2.2, 1.3, 1.3), '#c9a54a', 1), F(hel(A, R * 0.58, yR - 2.6, 0.5, 0.5), '#fff6d0', 0.9));
    vorm(V, 'hoofddeksel', hgl(A, kr, true, 0.9), T, { sx: 2.6, sy: 1.4, hx: 1.1, hy: 0.9, rw: 1.1, in: inn });
    if (!ach) vlak(V, 'hoed-klep', hgl(A, [[-rb + 1.4, yR + 1.6], [0, yR + 3.4], [rb - 1.4, yR + 1.6], [rb - 2, yR + 2.6], [0, yR + 3.8], [-rb + 2, yR + 2.6]], true), T.s, 0.9);
    randSchaduw(V, A, yR + 3, 7, true);
  };

  // Bontmuts: hoge vachtcilinder met rafelige rand en plukken.
  TEKEN.bontmuts = function (V, A, stuk, T, T2, m) {
    const lg = A.lodG, R = m.R + 2, yR = -10.6 - m.op * 0.3, top = -33 - m.op, zij = A.kant === 'zij';
    const z = zaadVan(stuk);
    const pts = [];
    const rand = (x, y, i) => [x + (Math.sin(i * 2.3 + z) * 0.9), y + (Math.cos(i * 1.7 + z) * 0.9)];
    const omtrek = [[-R, yR], [-R - 1.2, (yR + top) / 2], [-R * 0.86, top + 3], [0, top - 0.6], [R * 0.86, top + 3], [R + 1.2, (yR + top) / 2], [R, yR], [0, yR + 1.6]];
    for (let i = 0; i < omtrek.length; i++) {
      const a = omtrek[i], b = omtrek[(i + 1) % omtrek.length];
      for (let j = 0; j < 5; j++) pts.push(rand(lerp(a[0], b[0], j / 5), lerp(a[1], b[1], j / 5), i * 5 + j));
    }
    const inn = [F(hel(A, R * 0.4, (yR + top) / 2 + 2, R * 0.5, 9), T.s, 0.4), F(hel(A, -R * 0.4, top + 6, R * 0.45, 4), T.h, 0.45)];
    if (lg > 0) {
      let d = '';
      for (let i = 0; i < (lg > 1 ? 34 : 14); i++) {
        const x = lerp(-R + 1, R - 1, ((i * 37 + z) % 100) / 100), y = lerp(top + 2, yR - 1, ((i * 61 + z * 3) % 100) / 100);
        d += pad(A.H).M(x, y).Q(x + 0.8, y + 1.2, x + 0.2, y + 2.6).d;
      }
      inn.push(S(d, T.d, 0.5, 0.55));
      inn.push(S(hgl(A, [[-R + 0.5, yR - 6], [0, yR - 5], [R - 0.5, yR - 6]], false), T.s, 1.2, 0.5));
    }
    if (zij) inn.push(F(hel(A, -R * 0.2, (yR + top) / 2, R * 0.2, 6), T.h, 0.2));
    vorm(V, 'hoofddeksel', glad(HP(A, pts), true, 0.8), T, { sx: 2.8, sy: 1.6, hx: 1.2, hy: 1, rw: 1.4, in: inn });
    randSchaduw(V, A, yR + 1, 3);
  };

  // Bouwhelm: harde schaal met kam over het midden, rand rondom, klep voor; reflecterende band bij Grachtwerk.
  TEKEN.bouwhelm = function (V, A, stuk, T, T2, m) {
    const lg = A.lodG, R = m.R + 1.8, yR = -12 - m.op * 0.3, top = -33.5 - m.op, zij = A.kant === 'zij', ach = A.kant === 'achter';
    const pl = tonenLeer(T.b);
    const rb = R + 2.4;
    const rand = zij ? [[-rb - 1, yR - 0.4], [R * 0.5, yR - 1], [rb + 5.6, yR + 0.4], [rb + 5.6, yR + 2], [-rb - 1, yR + 1.6]] : [[-rb, yR + 0.6], [0, yR - 1.2], [rb, yR + 0.6], [rb - 0.6, yR + 2.4], [0, yR + (ach ? 2 : 4.4)], [-rb + 0.6, yR + 2.4]];
    vorm(V, 'hoofddeksel', hgl(A, rand, true, 0.8), pl, { sx: 0.6, sy: 1.2, hx: 0.5, hy: 0.4, rw: 0.8, in: [F(hgl(A, rand.slice(2).concat([[-rb + 1, yR + 1]]), true), pl.s, 0.5)] });
    const kr = zij ? kroonZij(R, yR, top, -1) : kroonPts(R, yR, top, 1.2);
    const inn = [F(hel(A, R * 0.45, (yR + top) / 2 + 2, R * 0.5, 8), pl.s, 0.4), F(hel(A, -R * 0.42, top + 5, R * 0.4, 3), pl.h, 0.55)];
    if (lg > 0) inn.push(glans([A.H(-R * 0.6, top + 9), A.H(-R * 0.3, top + 3.6)], pl, 1.3, 0.8));
    const kam = zij ? [[-R * 0.8, top + 4], [0, top - 1.6], [R * 0.7, top + 2.6], [R * 0.7, top + 4.4], [0, top + 0.8], [-R * 0.8, top + 6]] : [[-2.4, top + 0.4], [-2, top - 1.6], [2, top - 1.6], [2.4, top + 0.4], [2.2, yR - 4], [-2.2, yR - 4]];
    inn.push(F(hgl(A, kam, true), pl.h, 0.55), S(hgl(A, zij ? [[-R * 0.8, top + 6], [0, top + 0.8], [R * 0.7, top + 4.4]] : [[2.2, top], [2.2, yR - 4]], false), pl.s, 0.8, 0.7));
    if (stuk.id === 'gwhelm') {   // reflecterende band
      const rf = zij ? [[-R - 1.4, yR - 6], [R + 0.6, yR - 6.6], [R + 0.8, yR - 4], [-R - 1.6, yR - 3.4]] : [[-R - 0.4, yR - 6], [0, yR - 7], [R + 0.4, yR - 6], [R + 0.5, yR - 3.6], [0, yR - 4.6], [-R - 0.5, yR - 3.6]];
      inn.push(F(hgl(A, rf, true), '#c9cdd2', 1));
      if (lg > 0) inn.push(F(hgl(A, rf, true), '#ffffff', 0.25), S(hgl(A, rf.slice(0, Math.ceil(rf.length / 2)), false), '#ffffff', 0.5, 0.8));
    }
    if (!zij && !ach && lg > 0) inn.push(F(hgl(A, [[-3, yR - 10], [3, yR - 10], [3, yR - 6], [-3, yR - 6]], true), mix(pl.b, '#ffffff', 0.5), 0.8));
    vorm(V, 'hoofddeksel', hgl(A, kr, true, 0.9), pl, { sx: 3, sy: 1.6, hx: 1.3, hy: 1, rw: 1.4, in: inn });
    randSchaduw(V, A, yR + 2, 5, true);
  };

  // Flatcap: platte kroon die naar voren over de klep valt, één middennaad; wol met fijne korrel.
  TEKEN.flatcap = function (V, A, stuk, T, T2, m) {
    const lg = A.lodG, R = m.R + 0.8, yR = -13 - m.op * 0.3, top = -27.8 - m.op, zij = A.kant === 'zij';
    if (zij) {
      const kr = [[-R - 1, yR + 1, 1], [-R - 1.2, yR - 4], [-R * 0.5, top], [R * 0.6, top + 1.6], [R + 7, yR - 2], [R + 8.6, yR + 0.4, 1], [R * 0.3, yR + 0.8]];
      vorm(V, 'hoofddeksel', hgl(A, kr, true, 0.9), T, { sx: 2.4, sy: 1.4, hx: 1, hy: 0.8, rw: 1.1, in: [F(hel(A, -R * 0.3, top + 2, R * 0.5, 2), T.h, 0.45),
        lg > 0 ? S(hgl(A, [[-R * 0.4, top + 0.6], [R * 0.6, top + 2.2], [R + 6.6, yR - 1.6]], false), T.d, 0.7, 0.55) : null, lg > 1 ? korrel(A, -R, R + 6, top + 1, yR, T, stuk) : null] });
      vorm(V, 'hoed-klep', hgl(A, [[R * 0.4, yR, 1], [R + 8.6, yR + 0.4], [R + 8.2, yR + 1.8, 1], [R * 0.4, yR + 1.6]], true), T, { sx: 0.3, sy: 0.8, in: [F(hgl(A, [[R * 0.4, yR + 1], [R + 8.2, yR + 1.2], [R + 8.2, yR + 1.8], [R * 0.4, yR + 1.6]], true), T.d, 0.7)] });
      randSchaduw(V, A, yR + 1.4, 5);
      return;
    }
    const ach = A.kant === 'achter';
    const kr = [[-R, yR + 0.6, 1], [-R - 1.6, yR - 3], [-R * 0.9, top + 1.6], [0, top], [R * 0.9, top + 1.6], [R + 1.6, yR - 3], [R, yR + 0.6, 1], [0, yR + (ach ? 1 : 2.4)]];
    const inn = [F(hel(A, R * 0.45, (yR + top) / 2 + 1, R * 0.5, 5), T.s, 0.4), F(hel(A, -R * 0.4, top + 2.4, R * 0.5, 2), T.h, 0.5), lg > 1 ? korrel(A, -R, R, top, yR, T, stuk) : null];
    if (!ach && lg > 0) inn.push(S(hgl(A, [[0, top + 0.4], [0, yR + 1.4]], false), T.d, 0.7, 0.55), S(hgl(A, [[-R * 0.95, yR - 1], [0, yR + 0.6], [R * 0.95, yR - 1]], false), T.d, 0.6, 0.5));
    if (!ach && lg > 1) inn.push(F(hel(A, 0, top + 1.2, 1, 0.6), T.d, 0.9));
    vorm(V, 'hoofddeksel', hgl(A, kr, true, 0.9), T, { sx: 2.6, sy: 1.4, hx: 1.1, hy: 0.9, rw: 1.1, in: inn });
    if (!ach) vorm(V, 'hoed-klep', hgl(A, [[-R * 0.85, yR + 0.8], [0, yR + 2.4], [R * 0.85, yR + 0.8], [R * 0.6, yR + 3.2], [0, yR + 4], [-R * 0.6, yR + 3.2]], true), T, { sx: 0.6, sy: 1, in: [F(hgl(A, [[-R * 0.6, yR + 2.4], [0, yR + 3.2], [R * 0.6, yR + 2.4], [0, yR + 4]], true), T.d, 0.6)] });
    randSchaduw(V, A, yR + 2.6, 5);
  };
  function korrel(A, x0, x1, y0, y1, T) {   // wol: fijne korrel van kleine streepjes in twee tinten
    const p = pad(A.H);
    for (let y = y0 + 1; y < y1; y += 1.8) for (let x = x0 + 0.6; x < x1; x += 2) { const j = Math.sin(x * 3.1 + y * 1.7); p.M(x, y).L(x + 0.7, y + 0.3 * j); }
    return S(p.d, T.h, 0.35, 0.3);
  }

  // Kepie: hoge kroon met platte, voorover hellende bovenkant, harde klep en een kinriempje.
  TEKEN.kepie = function (V, A, stuk, T, T2, m) {
    const lg = A.lodG, R = m.R - 0.2, yR = -13 - m.op * 0.3, top = -30.5 - m.op, zij = A.kant === 'zij', ach = A.kant === 'achter';
    const kr = zij ? [[-R - 0.6, yR + 1, 1], [-R - 1.4, top - 0.6, 1], [R * 0.9, top + 2.4, 1], [R + 0.6, yR, 1]] : [[-R, yR + 0.6, 1], [-R - 0.8, top + 1, 1], [0, top - 0.4], [R + 0.8, top + 1, 1], [R, yR + 0.6, 1], [0, yR + 1.2]];
    const inn = [F(hel(A, R * 0.5, (yR + top) / 2 + 2, R * 0.45, 7), T.s, 0.4), F(hel(A, -R * 0.4, top + 4, R * 0.4, 3), T.h, 0.45)];
    if (lg > 0) inn.push(S(hgl(A, zij ? [[-R - 1, top + 1.4], [R * 0.9, top + 3.8]] : [[-R - 0.6, top + 2.2], [0, top + 1], [R + 0.6, top + 2.2]], false), T.d, 0.8, 0.6));
    if (lg > 1) inn.push(stiksel(hgl(A, zij ? [[-R - 0.6, yR - 3], [R + 0.4, yR - 3.6]] : [[-R, yR - 3], [0, yR - 3.6], [R, yR - 3]], false), T.h, 0.3, 0.5));
    vorm(V, 'hoofddeksel', hgl(A, kr, true, 0.7), T, { sx: 2.4, sy: 1.4, hx: 1, hy: 0.8, rw: 1.1, in: inn });
    if (ach) return;
    const kl = tonenLeer('#1c1c1f');
    const k = zij ? [[R * 0.3, yR - 0.4, 1], [R + 7.4, yR + 2.4], [R + 7, yR + 3.8, 1], [R * 0.3, yR + 1.4]] : [[-R * 0.9, yR - 0.2, 1], [0, yR - 1], [R * 0.9, yR - 0.2, 1], [R * 0.6, yR + 3], [0, yR + 4], [-R * 0.6, yR + 3]];
    vorm(V, 'hoed-klep', hgl(A, k, true, 0.8), kl, { sx: 0.5, sy: 0.9, in: [lg > 0 ? glans(HP(A, zij ? [[R * 0.6, yR + 0.4], [R + 5, yR + 2]] : [[-R * 0.5, yR + 0.6], [-R * 0.1, yR + 1.2]]), kl, 0.7, 0.8) : null] });
    // kinriempje boven de klep met twee knoopjes
    if (lg > 0) {
      lijn(V, 'hoofddeksel', hgl(A, zij ? [[-R * 0.2, yR - 1.4], [R + 0.4, yR - 1.4]] : [[-R + 0.6, yR - 1.4], [R - 0.6, yR - 1.4]], false), kl.b, 1.1, 1);
      const mt = tonenMetaal('#c9a54a');
      for (const x of zij ? [-R * 0.2] : [-R + 1, R - 1]) vorm(V, 'hoofddeksel', hel(A, x, yR - 1.4, 0.9, 0.9), mt, { sx: 0.3, sy: 0.3, lw: 0.6, in: metaalIn(x, yR - 1.4, 0.9, 0.9, mt, lg) });
    }
    randSchaduw(V, A, yR + 2.4, 5);
  };

  // Capuchon (van een hoodie of los): stof rond het gezicht met een dikke rand en koordjes; achter een punt.
  TEKEN.capuchon = function (V, A, stuk, T, T2, m) {
    const lg = A.lodG, B = A.B, r = m.pr === 'volume' ? 1.18 : m.pr === 'lang' || m.pr === 'staart' ? 1.06 : 1, zij = A.kant === 'zij', ach = A.kant === 'achter';
    const G = A.G;
    if (ach) {
      const om = [[-B - 7 * r, 22], [-B - 8.4 * r, 0], [-B - 7 * r, -18], [-B * 0.5 - 4 * r, -31 - 2 * r], [0, -33.6 - 2 * r], [B * 0.5 + 4 * r, -31 - 2 * r], [B + 7 * r, -18], [B + 8.4 * r, 0], [B + 7 * r, 22], [0, 30]];
      vorm(V, 'hoofddeksel', hgl(A, om, true, 0.9), T, { sx: 3.4, sy: 1.6, hx: 1.3, hy: 1, rw: 1.4, in: [S(hgl(A, [[0, -33 - 2 * r], [0, 26]], false), T.d, 0.8, 0.7),
        F(hel(A, B * 0.5, 0, B * 0.5, 20), T.s, 0.35), F(hel(A, -B * 0.4, -20, B * 0.4, 6), T.h, 0.4), lg > 1 ? stiksel(hgl(A, [[1.4, -32 - 2 * r], [1.4, 24]], false), T.h, 0.3, 0.5) : null] });
      return;
    }
    if (zij) {
      const om = [[-B - 9 * r, 20], [-B - 10 * r, -2], [-B - 6 * r, -24], [-B * 0.2, -33 - 2 * r], [B * 0.7, -29 - r], [B + 3.4, -18], [B + 1, -14], [B * 0.4, -16], [-B * 0.2, -2], [B * 0.2, G.kinY + 2], [B * 0.4, 30], [-B * 0.4, 32]];
      vorm(V, 'hoofddeksel', hgl(A, om, true, 0.9), T, { sx: 3.2, sy: 1.6, hx: 1.3, hy: 1, rw: 1.3, in: [F(hel(A, -B * 0.6, -4, B * 0.5, 14), T.s, 0.35),
        S(hgl(A, [[B + 2.4, -18.6], [B * 0.3, -15], [-B * 0.4, -2], [B * 0.1, G.kinY + 2]], false), T.d, 1.4, 0.7), F(hel(A, -B * 0.5, -24, B * 0.5, 4), T.h, 0.4)] });
      return;
    }
    const buiten = [[-B - 7 * r, 22], [-B - 8.2 * r, 0], [-B - 7 * r, -18], [-B * 0.6 - 4 * r, -30 - 2 * r], [0, -33 - 2 * r], [B * 0.6 + 4 * r, -30 - 2 * r], [B + 7 * r, -18], [B + 8.2 * r, 0], [B + 7 * r, 22], [B * 0.4, 30], [-B * 0.4, 30]];
    const opening = [[-B * 0.4, 26], [B * 0.4, 26], [B + 2.6 * r, 16], [B + 3.2 * r, 0], [B + 2.4 * r, -14], [B * 0.5, -22 - 2 * r], [0, -23 - 2 * r], [-B * 0.5, -22 - 2 * r], [-B - 2.4 * r, -14], [-B - 3.2 * r, 0], [-B - 2.6 * r, 16]];
    vorm(V, 'capuchon-achter', hgl(A, buiten, true, 0.9), T, { sx: 3, sy: 1, hx: 0, hy: 0, rw: 0, in: [F(hgl(A, opening, true), T.d, 0.92)] });
    // de rand: dubbel gestikt, met koordjes uit oogjes
    const randD = hgl(A, buiten, true, 0.9) + hgl(A, opening.slice().reverse(), true, 0.9);
    const inn = [S(hgl(A, opening, true, 0.9), T.h, 1.4, 0.45), F(hel(A, B + 4, -4, 3, 16), T.s, 0.4), F(hel(A, -B - 4, -18, 2.4, 6), T.h, 0.4)];
    if (lg > 1) inn.push(stiksel(hgl(A, opening.map(([x, y]) => [x * 1.08, y * 1.04]), true, 0.9), T.h, 0.3, 0.55));
    vorm(V, 'hoofddeksel', randD, T, { sx: 3.2, sy: 1.4, hx: 1.3, hy: 1, rw: 1.3, in: inn });
    if (lg > 0) {
      const kc = T2 ? T2.b : mix(T.b, '#ecebe6', 0.7);
      for (const sg of [-1, 1]) {
        lijn(V, 'hoofddeksel', hgl(A, [[sg * B * 0.5, 26], [sg * (B * 0.45), 34], [sg * (B * 0.52), 44]], false), kc, 1, 1);
        vlak(V, 'hoofddeksel', hel(A, sg * B * 0.5, 25.6, 0.9, 0.9), tonenMetaal('#c0c4c8').b, 1);
      }
    }
  };

  // Bandana om het hoofd: driehoek over de kruin met een knoop in de nek; paisley-stippen als patroon.
  TEKEN.bandana = function (V, A, stuk, T, T2, m) {
    const lg = A.lodG, R = m.R + 0.2, yR = -14.4 - m.op * 0.3, top = -28.4 - m.op, zij = A.kant === 'zij', ach = A.kant === 'achter';
    const kr = zij ? [[-R - 1.4, yR + 2, 1], [-R - 1.6, yR - 6], [-R * 0.4, top], [R * 0.6, top + 2], [R + 0.8, yR - 1, 1], [0, yR + 0.6]]
      : [[-R - 0.4, yR + 1, 1], [-R - 0.8, yR - 6], [-R * 0.6, top + 1.6], [0, top], [R * 0.6, top + 1.6], [R + 0.8, yR - 6], [R + 0.4, yR + 1, 1], [0, yR + 0.2]];
    const pc = T2 ? T2.b : naarLch(T.b)[0] > 0.6 ? '#1c1c1f' : '#ecebe6';
    const inn = [F(hel(A, R * 0.45, (yR + top) / 2 + 1, R * 0.5, 5), T.s, 0.4), F(hel(A, -R * 0.4, top + 3, R * 0.45, 2.4), T.h, 0.45)];
    if (lg > 0) {
      let d = '';
      for (let y = top + 3; y < yR; y += 3.4) for (let x = -R + 2 + ((y * 3) % 3); x < R - 1; x += 4.2) d += hel(A, x, y, 0.8, 0.6);
      inn.push(F(d, pc, lg > 1 ? 0.75 : 0.5));
      inn.push(S(hgl(A, [[-R * 0.9, yR - 1], [0, yR - 1.6], [R * 0.9, yR - 1]], false), pc, 0.5, 0.7));
    }
    if (lg > 0) inn.push(S(hgl(A, [[-R * 0.7, top + 3], [-R * 0.2, yR - 3]], false), T.s, 0.7, 0.5), S(hgl(A, [[R * 0.6, top + 3], [R * 0.25, yR - 3]], false), T.s, 0.7, 0.5));
    vorm(V, 'hoofddeksel', hgl(A, kr, true, 0.9), T, { sx: 2.2, sy: 1.3, hx: 1, hy: 0.8, rw: 1.1, in: inn });
    if (ach || zij) {   // knoop en twee punten in de nek
      const kx = zij ? -R - 1.2 : 0, ky = yR + 2;
      vorm(V, 'hoofddeksel', hel(A, kx, ky, 2.2, 1.8), T, { sx: 0.8, sy: 0.6 });
      vorm(V, 'hoofddeksel', hgl(A, [[kx - 1, ky + 1], [kx - 3.6, ky + 9], [kx - 0.6, ky + 7.4], [kx + 0.6, ky + 1.4]], true), T, { sx: 0.6, sy: 0.6 });
      vorm(V, 'hoofddeksel', hgl(A, [[kx + 1, ky + 1], [kx + 3.2, ky + 10], [kx + 0.4, ky + 8], [kx - 0.4, ky + 1.4]], true), T, { sx: 0.6, sy: 0.6 });
    }
    randSchaduw(V, A, yR + 0.4, 2);
  };

  const uit = { teken, snitten: SNITTEN, HOEDSOORT, VERBERGT, hulpB };
  if (Snit && Snit.zet) Snit.zet('hoed', uit);
  if (NODE) module.exports = uit;
  else { const P = wortel.OW.Persoon; P.snitB = Object.assign(P.snitB || {}, { hulp: hulpB, hoed: uit }); }
}(typeof globalThis !== 'undefined' ? globalThis : this));
