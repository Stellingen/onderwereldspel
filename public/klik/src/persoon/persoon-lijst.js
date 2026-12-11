/* Persoon: de tekenlijst (M1-17; ontwerp 06 v2 §2.1 en §3, adviezen 06-02, 06-03, 06-06 en 06-10).
 *
 * Persoon.lijst(spec, opties) maakt van een spec (gedeeld/persoon/persoon.js) één lijst met tekenopdrachten. Die lijst is
 * de enige bron: persoon-svg.js schrijft hem als SVG-tekst, persoon-canvas.js tekent hem met Path2D. Hier staat geen DOM.
 *
 * opties: { kant:'voor', beeld:'heel'|'buste'|'hoofd', stemming, lod:'hoog'|'midden'|'laag', maat (px), aan (kleding) }
 *
 * Eenheden: 1 = 5 mm, vloer y = 386, midden x = 110 (SKELET van het model). Alles in de lijst staat in absolute eenheden;
 * de uitgangen schalen alleen. Lijndiktes met `px` zijn schermpixels (stijlregel 4: niet dikker bij inzoomen).
 *
 * Tekenopdrachten (`t`):
 *   'v'  vorm: één pad met de lichtregel van ontwerp 06 §3.2. Binnen het eigen knippad: lichttint, basis (verschoven naar
 *        rechtsonder, zodat links en boven een smalle lichtrand blijft), één harde schaduwband rechtsonder (evenodd met een
 *        naar linksboven verschoven kopie), koel randlicht rechts, het ene gedeelde verloop (8% licht tot 12% donker),
 *        daarna de details `in`. Buiten het knippad de omtrek in de eigen diepe tint (`lijnD` als alleen een deel een lijn
 *        krijgt, zoals de buitenrand van haar).
 *   'f'  vlak (kleur, dekking)        's'  lijn (eenheden `w` of schermpixels `px`)        'rg' rond verloop (blos)
 * Elke opdracht heeft `z` uit de z-tabel per aanzicht en `bb` (omhullende) voor de uitsnede.
 */
(function (wortel) {
  'use strict';

  const NODE = typeof module === 'object' && module && module.exports;
  const M = NODE ? require('../../../../gedeeld/persoon/persoon.js') : ((wortel.OW || {}).Persoon);
  if (!M) throw new Error('persoon-lijst: laad eerst gedeeld/persoon/persoon.js');

  /* ================================================================ kleur ==== */
  const hexRgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const rgbHex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const A = hexRgb(a), B = hexRgb(b); return rgbHex(A.map((v, i) => v + (B[i] - v) * t)); };
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const delin = (c) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
  // OKLCH (Björn Ottosson): de kleurladder van stijlregel 5 rekent in lichtheid, chroma en tint.
  function naarLch(hex) {
    const [r, g, b] = hexRgb(hex).map(lin);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
    const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
    const B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
    const C = Math.hypot(A, B);
    return [L, C, C < 0.012 ? 250 : (Math.atan2(B, A) * 180 / Math.PI + 360) % 360];
  }
  function vanLch(L, C, h) {
    const hr = h * Math.PI / 180;
    for (let poging = 0; poging < 12; poging++) {
      const A = C * Math.cos(hr), B = C * Math.sin(hr);
      const l = Math.pow(L + 0.3963377774 * A + 0.2158037573 * B, 3);
      const m = Math.pow(L - 0.1055613458 * A - 0.0638541728 * B, 3);
      const s = Math.pow(L - 0.0894841775 * A - 1.2914855480 * B, 3);
      const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
      if (rgb.every((v) => v >= -0.001 && v <= 1.001) || poging === 11) return rgbHex(rgb.map((v) => delin(Math.max(0, Math.min(1, v)))));
      C *= 0.85;
    }
    return '#000000';
  }
  // Tint h een stukje naar doel draaien (hooguit `max` graden).
  const naar = (h, doel, max) => { const d = ((doel - h + 540) % 360) - 180; return h + Math.sign(d) * Math.min(Math.abs(d), max); };
  const L_van = (hex) => naarLch(hex)[0];

  const TONEN = new Map();
  // Stof: licht (+L, 8° naar geel), basis, schaduw (−20% L, 12° naar blauw, voller), diep (−37% L, 20° naar blauw, −15% chroma),
  // koel randlicht en de omtrek (diepste tint). Donkere stof krijgt een ondergrens en meer randlicht (advies 10 §3.5).
  function tonenStof(c) {
    const sl = 'stof' + c; if (TONEN.has(sl)) return TONEN.get(sl);
    let [L, C, h] = naarLch(c);
    if (L < 0.27) L = 0.27;
    const t = {
      b: vanLch(L, C, h),
      h: vanLch(Math.min(0.975, L + 0.05 + (1 - L) * 0.07), C * 0.95, naar(h, 95, 8)),
      s: vanLch(L * 0.79, C * 1.04 + 0.006, naar(h, 265, 12)),
      d: vanLch(L * 0.63, C * 0.85 + 0.004, naar(h, 265, 20)),
      r: vanLch(Math.min(0.94, L + (L < 0.45 ? 0.2 : 0.09)), C * 0.5 + 0.02, naar(h, 245, 60)),
      l: vanLch(L * 0.47, C * 0.8 + 0.004, naar(h, 265, 20)),
    };
    TONEN.set(sl, t); return t;
  }
  function tonenHaar(k) {
    const sl = 'haar' + k.b; if (TONEN.has(sl)) return TONEN.get(sl);
    const [L, C, h] = naarLch(k.b);
    const t = {
      b: k.b,
      s: k.s || vanLch(L * 0.74, C * 1.05, h - 3),
      d: vanLch(L * 0.55, C * 0.9, h - 5),
      h: vanLch(Math.min(0.96, L * 1.16 + 0.07), C * 0.95, naar(h, 85, 8)),
      gl: k.gl || vanLch(Math.min(0.97, L * 1.3 + 0.16), C * 0.55, L > 0.5 ? naar(h, 75, 12) : naar(h, 230, 25)),
      r: L > 0.5 ? vanLch(Math.min(0.95, L + 0.1), C * 0.7, h) : vanLch(Math.min(0.9, L + 0.15), C * 0.5 + 0.015, naar(h, 240, 50)),
      l: vanLch(L * 0.5, C * 0.8, h),
    };
    TONEN.set(sl, t); return t;
  }
  function tonenHuid(H) {
    const sl = 'huid' + H.id; if (TONEN.has(sl)) return TONEN.get(sl);
    // Koel randlicht (stijlregel 2); op donkere huid lichter en breder, zodat het silhouet niet wegvalt (advies 03 §3.2).
    const t = Object.assign({}, H, { r: H.L > 55 ? mix(H.h, '#b9cde6', 0.38) : mix(H.b, '#a9c4e4', H.L > 35 ? 0.42 : 0.5),
      oogwit: mix(M.VAST.oogwit, H.b, H.L > 40 ? 0.12 : 0.2), wimper: mix(H.l, '#120a0a', 0.55), lijn: mix(H.l, '#1c0c0c', 0.35) });
    TONEN.set(sl, t); return t;
  }
  function tonenVlak(c) {   // metaal, oog en kleine dingen: een eenvoudige ladder
    const sl = 'vlak' + c; if (TONEN.has(sl)) return TONEN.get(sl);
    const [L, C, h] = naarLch(c);
    const t = { b: c, h: vanLch(Math.min(0.98, L + 0.15), C * 0.8, h), s: vanLch(L * 0.72, C, h), d: vanLch(L * 0.5, C, h),
      r: vanLch(Math.min(0.95, L + 0.12), C * 0.5, naar(h, 240, 40)), l: vanLch(L * 0.42, C, h) };
    TONEN.set(sl, t); return t;
  }

  /* ================================================================ paden ==== */
  const r1 = (v) => Math.round(v * 10) / 10;
  const pt = (p) => r1(p[0]) + ' ' + r1(p[1]);
  // Vloeiend door punten (Catmull-Rom als Bezier). Een punt [x, y, 1] is een harde hoek.
  function glad(P, dicht, t) {
    t = t == null ? 1 : t;
    const n = P.length, g = (i) => (dicht ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))]);
    let d = 'M' + pt(P[0]);
    const N = dicht ? n : n - 1;
    for (let i = 0; i < N; i++) {
      const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
      const c1 = p1[2] ? p1 : [p1[0] + (p2[0] - p0[0]) / 6 * t, p1[1] + (p2[1] - p0[1]) / 6 * t];
      const c2 = p2[2] ? p2 : [p2[0] - (p3[0] - p1[0]) / 6 * t, p2[1] - (p3[1] - p1[1]) / 6 * t];
      d += 'C' + pt(c1) + ' ' + pt(c2) + ' ' + pt(p2);
    }
    return d + (dicht ? 'Z' : '');
  }
  const KAPPA = 0.5523;
  // Ellips als vier Bezierbogen (geen boogopdracht, zodat elk pad alleen uit x,y-paren bestaat en te verschuiven is).
  function ellips(cx, cy, rx, ry, f) {
    f = f || ID;
    const kx = rx * KAPPA, ky = ry * KAPPA, P = (x, y) => pt(f(cx + x, cy + y));
    return 'M' + P(-rx, 0) + 'C' + P(-rx, -ky) + ' ' + P(-kx, -ry) + ' ' + P(0, -ry) + 'C' + P(kx, -ry) + ' ' + P(rx, -ky) + ' ' + P(rx, 0)
      + 'C' + P(rx, ky) + ' ' + P(kx, ry) + ' ' + P(0, ry) + 'C' + P(-kx, ry) + ' ' + P(-rx, ky) + ' ' + P(-rx, 0) + 'Z';
  }
  const ID = (x, y) => [x, y];
  // Kleine padschrijver met een puntafbeelding (hoofd: draaien en verschuiven; romp: de rusthouding).
  function pad(f) {
    f = f || ID;
    let s = '';
    const o = {
      M(x, y) { s += 'M' + pt(f(x, y)); return o; },
      L(x, y) { s += 'L' + pt(f(x, y)); return o; },
      Q(a, b, x, y) { s += 'Q' + pt(f(a, b)) + ' ' + pt(f(x, y)); return o; },
      C(a, b, c, d, x, y) { s += 'C' + pt(f(a, b)) + ' ' + pt(f(c, d)) + ' ' + pt(f(x, y)); return o; },
      Z() { s += 'Z'; return o; },
      E(cx, cy, rx, ry) { s += ellips(cx, cy, rx, ry, f); return o; },
      add(d) { s += d; return o; },
      get d() { return s; },
    };
    return o;
  }
  const NUM = /-?\d*\.?\d+(?:e-?\d+)?/g;
  // Alle getallen in onze paden zijn x,y-paren (M, L, Q, C, Z), dus verschuiven is om en om optellen.
  // Onthouden (begrensd): dezelfde persoon opnieuw tekenen leest de paden niet opnieuw.
  const VERSCHOVEN = new Map();
  function verschuif(d, dx, dy) {
    const sl = dx + ',' + dy + d;
    let v = VERSCHOVEN.get(sl);
    if (v === undefined) {
      let i = 0; v = d.replace(NUM, (m) => r1(+m + (i++ % 2 ? dy : dx)));
      if (VERSCHOVEN.size > 6000) VERSCHOVEN.clear();
      VERSCHOVEN.set(sl, v);
    }
    return v;
  }

  function omhulsel(d) {
    let i = 0, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, x = 0;
    d.replace(NUM, (m) => { const v = +m; if (i++ % 2 === 0) x = v; else { if (x < x0) x0 = x; if (x > x1) x1 = x; if (v < y0) y0 = v; if (v > y1) y1 = v; } return m; });
    return [x0, y0, x1, y1];
  }
  const lerp = (a, b, t) => a + (b - a) * t;
  const lerpP = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  const klem = (v, a, b) => Math.max(a, Math.min(b, v));
  function hash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; }
  // Vaste ruis per index: zelfde persoon, zelfde haarrand.
  const ruis = (i, zaad) => { const x = Math.sin(i * 12.9898 + zaad * 78.233) * 43758.5453; return x - Math.floor(x); };

  // Buis langs een keten gewrichten (advies 06-02 §4.3): breedte haaks op het bot, zodat het in elke houding klopt.
  // prof: [[s, buiten, binnen], ...] met s = segment + fractie; `zijde` (+1/−1) zegt welke kant "buiten" is.
  function langs(J, s) {
    const n = J.length - 1, i = Math.min(n - 1, Math.max(0, Math.floor(s))), t = s - i;
    const a = J[i], b = J[i + 1];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const blend = (j, w) => { const p = J[j], q = J[j + 1]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; dx = dx * (1 - w) + (q[0] - p[0]) / l * w * Math.hypot(dx, dy); dy = dy * (1 - w) + (q[1] - p[1]) / l * w * Math.hypot(b[0] - a[0], b[1] - a[1]); };
    if (t < 0.25 && i > 0) blend(i - 1, (0.25 - t) * 1.6);
    else if (t > 0.75 && i < n - 1) blend(i + 1, (t - 0.75) * 1.6);
    const l = Math.hypot(dx, dy) || 1;
    return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, ux: dx / l, uy: dy / l };
  }
  function buisZijden(J, prof, zijde) {
    const A = [], B = [];          // A = buitenkant, B = binnenkant
    for (const [s, wb, wi] of prof) {
      const p = langs(J, s), nx = -p.uy * zijde, ny = p.ux * zijde;   // bij een bot omlaag en zijde −1 wijst n naar links
      A.push([p.x - nx * wb, p.y - ny * wb]);
      B.push([p.x + nx * wi, p.y + ny * wi]);
    }
    return { A, B };
  }

  /* ================================================================ vaste tabellen ==== */
  // Z-tabel per aanzicht (advies 06-02 §4.2). Alleen voor staat er nu; zij en achter komen in M3-04.
  const Z = {
    voor: {
      grond: 0, 'hoed-achter': 10, 'haar-achter': 15, 'hoofddoek-achter': 17, benen: 30, romp: 34, schoenen: 40, broek: 44, nek: 50, bovenlijf: 54,
      armen: 56, 'hoofddoek-om': 58, mouwen: 60, jas: 66, jasmouwen: 68, handen: 72, pols: 74, oren: 78, hoofd: 80, baard: 82,
      gezicht: 84, mond: 85, snor: 85.5, kraag: 86, 'baard-voor': 88, bril: 90, 'haar-voor': 92, 'hoofddoek-rand': 93, hoofddoek: 94,
      'hoofddoek-voor': 95, hoofddeksel: 98,
    },
  };
  // Dekregels als gegevens: wat een hoofdbedekking wegneemt (het haar verdwijnt niet stil: het zit eronder, 06 §3.7).
  const BEDEKT = {
    hoofddoek: ['haar-voor', 'haar-achter', 'oren', 'nek'],
    'hoofddoek-los': ['haar-voor', 'haar-achter', 'oren', 'nek'],
    wikkel: ['haar-voor', 'haar-achter'],
    tulband: ['haar-voor', 'haar-achter'],
    durag: ['haar-voor', 'haar-achter'],
  };
  const STEMMINGEN = ['rustig', 'blij', 'boos', 'gespannen', 'bang', 'pijn'];   // de tabel zelf staat in gezicht.js
  const LOD = { laag: 0, midden: 1, hoog: 2 };
  // Uitsneden (viewBox). Heel: 30 eenheden kruinruimte (advies 03 §3.3); buste en hoofd volgen het hoofd na de houding.
  const BEELDEN = { heel: [0, -30, 220, 430], buste: [0, 0, 124, 124], hoofd: [0, 0, 70, 70] };

  /* ================================================================ basiskleding ==== */
  // Tot de catalogus (M3) er is: een shirt, een broek, schoenen en soms een jas, in paletkleuren, zodat niemand naakt is.
  // Voor de acht voorbeeldpersonen vast (bovenlijf in START_KLEUR), voor ieder ander uit de sleutel.
  const BASIS_VOORBEELD = [
    { boven: 'tee', onder: 'jeans', onderKleur: 'blauw', schoen: 'sneaker', schoenKleur: 'wit' },
    { boven: 'lang', onder: 'pantalon', onderKleur: 'zwart', schoen: 'sneaker', schoenKleur: 'wit' },
    { boven: 'tee', onder: 'jeans', onderKleur: 'antraciet', schoen: 'net', schoenKleur: 'cognac', jas: 'olijf' },
    { boven: 'lang', onder: 'pantalon', onderKleur: 'zand', schoen: 'sneaker', schoenKleur: 'room' },
    { boven: 'tee', onder: 'jeans', onderKleur: 'marine', schoen: 'sneaker', schoenKleur: 'zwart', jas: 'cognac', jasMat: 'leer' },
    { boven: 'tee', onder: 'jeans', onderKleur: 'lichtblauw', schoen: 'sneaker', schoenKleur: 'room' },
    { boven: 'lang', onder: 'pantalon', onderKleur: 'marine', schoen: 'net', schoenKleur: 'zwart' },
    { boven: 'tee', onder: 'jeans', onderKleur: 'zwart', schoen: 'sneaker', schoenKleur: 'wit', jas: 'petrol' },
  ];
  let VOORBEELD_SLEUTELS = null;
  function basisKleding(spec) {
    if (!VOORBEELD_SLEUTELS) VOORBEELD_SLEUTELS = M.VOORBEELDEN.map((p) => M.sleutel(p));
    const i = VOORBEELD_SLEUTELS.indexOf(spec.persoon);
    if (i >= 0) return Object.assign({ bovenKleur: M.START_KLEUR[i] }, BASIS_VOORBEELD[i]);
    const h = hash(spec.persoon);
    const kies = (lijst, n) => lijst[Math.floor(h / n) % lijst.length];
    return {
      boven: kies(['tee', 'tee', 'lang'], 1), bovenKleur: kies(M.START_KLEUR.concat(['wit', 'grijs', 'bordeaux', 'mos']), 3),
      onder: kies(['jeans', 'jeans', 'pantalon'], 37), onderKleur: kies(['blauw', 'marine', 'antraciet', 'zwart', 'kaki', 'zand'], 111),
      schoen: kies(['sneaker', 'sneaker', 'net'], 701), schoenKleur: kies(['wit', 'zwart', 'room', 'cognac'], 2111),
      jas: (h >> 11) % 4 === 0 ? kies(['olijf', 'marine', 'zwart', 'cognac', 'petrol'], 9001) : null,
    };
  }
  const stof = (id) => (M.STOF[id] ? M.STOF[id].c : id);

  /* ================================================================ skelet en houding ==== */
  function kader(spec) {
    const m = spec.maten, pu = m.punten, z = m.zone, cx = 110;
    const Y = (h) => 386 - h / M.SKELET.eenheid;
    const fig = spec.lijf.figuur, hd = spec.lijf.houding;
    const k = {
      cx, fig, ld: spec.lijf.leeftijd, houding: hd, vloer: 386, s: m.s,
      yKruin: Y(pu.kruin), yKin: Y(pu.kin), yNek: Y(pu.nekbasis), yS: Y(pu.schouder), yE: Y(pu.elleboog), yW: Y(pu.pols),
      yH: Y(pu.heup), yKr: Y(pu.kruis), yKn: Y(pu.knie), yEn: Y(pu.enkel),
      SW: M.SKELET.breedte2D.schouder * z.schouder, CW: M.SKELET.breedte2D.borst * z.borst, WW: M.SKELET.breedte2D.taille * z.taille,
      HW: M.SKELET.breedte2D.heup * z.heup, LW: z.ledematen, B: M.SKELET.breedte2D.hoofd * m.hoofdBreedte,
      borst: fig === 'v' ? 1 : fig === 'n' ? 0.45 : 0, zone: z,
    };
    k.NW = (fig === 'v' ? 6.6 : fig === 'n' ? 7.2 : 7.9) * (0.82 + 0.18 * z.borst);
    k.hand = 1.08 * k.s * (fig === 'v' ? 0.93 : fig === 'n' ? 0.965 : 1) * (0.92 + 0.08 * z.ledematen);
    // Rusthouding (stijlregel 8): gewicht op één been, bekken 3 opzij, heup aan de standkant hoger, schouders ±2° tegen,
    // hoofd iets gekanteld en gedraaid. De standkant volgt uit de sleutel, zodat niet iedereen dezelfde kant op leunt.
    const gew = (hash(spec.persoon) & 1) ? 1 : -1;
    const rad = Math.PI / 180;
    const P = hd === 'recht' ? { hx: 0, aH: 0, aS: 0, shS: 0, rot: 0, draai: 0 }
      : hd === 'breed' ? { hx: 0, aH: 0, aS: 0, shS: 0, rot: 1.2 * rad * gew, draai: 1.2 }
        : { hx: gew * 4, aH: -gew * 4.2 * rad, aS: gew * 2.8 * rad, shS: -gew * 1.6, rot: -gew * 3 * rad, draai: 1.7 };
    Object.assign(k, P, { gew });
    k.warp = (x, y) => {
      const t = y <= k.yS ? 0 : y >= k.yH ? 1 : (y - k.yS) / (k.yH - k.yS);
      const a = lerp(P.aS, P.aH, t), sh = lerp(P.shS, P.hx, t);
      return [x + sh, y + (x - cx) * Math.tan(a)];
    };
    // Hoofd: lokale eenheden met (0,0) midden tussen kruin en kin (kruin −26, kin +26), gedraaid om de nekbasis.
    const hc = (k.yKruin + k.yKin) / 2, piv = k.yNek - hc, NB = k.warp(cx, k.yNek), cr = Math.cos(P.rot), sr = Math.sin(P.rot);
    k.hc = hc;
    k.H = (x, y) => { const dy = y - piv; return [NB[0] + x * cr - dy * sr, NB[1] + x * sr + dy * cr]; };
    k.hoofdMidden = k.H(0, 0);
    // Benen
    const ank = hd === 'recht' ? [[cx - 10, k.yEn], [cx + 10, k.yEn]] : hd === 'breed' ? [[cx - 20, k.yEn], [cx + 20, k.yEn]] : null;
    k.been = {};
    for (const sg of [-1, 1]) {
      const heup = k.warp(cx + sg * k.HW * 0.47, k.yH + 7);
      const vrij = hd === 'los' && sg === -gew, stand = hd === 'los' && sg === gew;
      const enkel = ank ? ank[sg < 0 ? 0 : 1] : stand ? [cx + gew * 6 + k.hx * 0.4, k.yEn] : [cx - gew * 18, k.yEn + 1.6];
      const t = (k.yKn - heup[1]) / (enkel[1] - heup[1]);
      const knie = lerpP(heup, enkel, t);
      if (vrij) { knie[0] += gew * 5; knie[1] += 2.2; }
      if (stand) knie[0] -= gew * 0.6;
      if (hd === 'breed') knie[0] -= sg * 1.5;
      k.been[sg] = { heup, knie, enkel, vrij, stand, sg };
    }
    // Armen: armen ±8° gebogen en een paar eenheden van het lijf (advies 10 §3.1 regel 8).
    k.arm = {};
    for (const sg of [-1, 1]) {
      const rust = [cx + sg * (k.SW - 9), k.yS + 6.5];
      const sh = k.warp(rust[0], rust[1]), dyS = sh[1] - rust[1];
      const vrij = hd === 'los' && sg === -gew;
      const uit = hd === 'breed' ? 11 : hd === 'recht' ? 3.5 : vrij ? 9 : 7;
      const elb = [sh[0] + sg * uit, k.yE + dyS + (vrij ? -1.5 : 0)];
      const pols = [elb[0] - sg * (vrij ? 5 : 3) + (hd === 'breed' ? sg * 1.5 : 0), k.yW + dyS - (vrij ? 6 : 1.5)];
      k.arm[sg] = { sh, elb, pols, vrij, sg };
    }
    return k;
  }

  /* ================================================================ verzamelen ==== */
  function Verzamel(o) {
    this.items = [];
    this.lod = o.lod; this.lodG = o.lodG; this.kant = o.kant || 'voor';
  }
  const HOOFDLAGEN = new Set(['oren', 'hoofd', 'baard', 'gezicht', 'mond', 'snor', 'baard-voor', 'bril', 'haar-voor', 'haar-achter', 'hoofddoek',
    'hoofddoek-rand', 'hoofddoek-voor', 'hoed-achter', 'hoofddeksel']);
  Verzamel.prototype.zet = function (laag, it, deel) {
    it.laag = laag; if (deel) it.deel = deel;
    // lod laag: twee vullingen (basis en schaduwband), geen lichtrand en geen randlicht (advies 06-02 §4.6)
    if (it.t === 'v' && (HOOFDLAGEN.has(laag) ? this.lodG : this.lod) === 0) { it.hx = 0; it.hy = 0; it.rw = 0; it.gl = false; }

    it.z = Z[this.kant][laag];
    this.items.push(it);
    return it;
  };
  // vorm: o = {sx, sy, hx, hy, rw, lw(px), lc, lijnD, in, gl, deel, lod}
  Verzamel.prototype.vorm = function (laag, d, k, o) {
    o = o || {};
    const lod = o.lod != null ? o.lod : this.lod;
    const it = { t: 'v', d, k, sx: o.sx != null ? o.sx : 4, sy: o.sy != null ? o.sy : 1.5,
      hx: lod === 0 ? 0 : (o.hx != null ? o.hx : 1.3), hy: lod === 0 ? 0 : (o.hy != null ? o.hy : 0.9),
      rw: lod === 0 ? 0 : (o.rw != null ? o.rw : 1.2), lw: o.lw != null ? o.lw : (lod === 0 ? 1.6 : 1.5), gl: o.gl !== false && lod > 0 };
    if (o.lc) it.lc = o.lc;
    if (o.lijnD != null) it.lijnD = o.lijnD;
    if (o.in && o.in.length) it.in = o.in.filter(Boolean);
    return this.zet(laag, it, o.deel);
  };
  Verzamel.prototype.vlak = function (laag, d, c, a, deel) { return this.zet(laag, F(d, c, a), deel); };
  Verzamel.prototype.lijn = function (laag, d, c, w, a, deel, extra) { return this.zet(laag, S(d, c, w, a, extra), deel); };
  const F = (d, c, a) => ({ t: 'f', d, c, a: a == null ? 1 : a });
  const S = (d, c, w, a, extra) => Object.assign({ t: 's', d, c, w, a: a == null ? 1 : a }, extra || {});
  const Spx = (d, c, px, a) => ({ t: 's', d, c, px, a: a == null ? 1 : a });
  const RG = (cx, cy, r, c, a) => ({ t: 'rg', cx: r1(cx), cy: r1(cy), r: r1(r), c, a });

  /* ================================================================ lichaam ==== */
  // Rompomtrek, rechterhelft als verschuiving vanaf het midden; l = ruimte van de stof, hem = zoom.
  function rompHelft(k, l, hem) {
    return [
      [k.NW + 0.6 + l * 0.3, k.yNek - 5],
      [k.NW + 4.5 + l * 0.6, k.yNek + 1.2],
      [k.SW * 0.7 + l, k.yS - 1.6],
      [k.SW - 3 + l, k.yS + 1.8],
      [k.SW + 0.4 + l, k.yS + 11],
      [k.CW + 1.2 + l, k.yS + 25],
      [k.CW + l, k.yS + 36],
      [k.CW - 2.2 + l * 0.9, k.yS + 48],
      [k.WW + l * 0.85, k.yH - 27],
      [k.HW + l * 0.6, k.yH - 4],
      [k.HW + 0.4 + l * 0.7, hem],
    ];
  }
  const W = (k, pts) => pts.map((p) => { const q = k.warp(p[0], p[1]); if (p[2]) q.push(1); return q; });

  // Armprofiel (buiten, binnen): deltaspier, biceps aan de binnenkant, onderarm bol aan de buitenkant, pols 60% (advies 10 §3.5).
  function armProfiel(k, extra, van, tot) {
    const L = 1.08 * k.LW * (k.fig === 'v' ? 0.95 : 1);
    const basis = [[0, 10.4, 7.2], [0.3, 8.4, 7.9], [0.7, 6.9, 6.8], [1, 6.0, 5.8], [1.22, 6.9, 5.9], [1.55, 5.8, 5.0], [2, 4.7, 4.4]];
    const uit = [];
    for (const [s, a, b] of basis) if (s > van && s < tot) uit.push([s, a * L + extra, b * L + extra]);
    const opS = (s) => { for (let i = 0; i < basis.length - 1; i++) { const [s0, a0, b0] = basis[i], [s1, a1, b1] = basis[i + 1]; if (s >= s0 && s <= s1) { const t = (s - s0) / (s1 - s0); return [s, lerp(a0, a1, t) * L + extra, lerp(b0, b1, t) * L + extra]; } } const e = basis[basis.length - 1]; return [s, e[1] * L + extra, e[2] * L + extra]; };
    return [opS(van)].concat(uit, [opS(tot)]);
  }
  function armKeten(a) { return [a.sh, a.elb, a.pols]; }

  // Hand met losse duim (advies 10 §3.5): 0,75 kop lang, iets gedraaid zodat je de handrug schuin ziet, vingers in twee
  // groepen (wijs- en middelvinger voor, ring- en pink erachter), de duim als eigen vorm aan de voorkant.
  function hand(V, k, a, kleur, sk) {
    const sg = a.sg, s = k.hand;
    let ux = a.pols[0] - a.elb[0], uy = a.pols[1] - a.elb[1]; const l = Math.hypot(ux, uy); ux /= l; uy /= l;
    // de hand hangt iets naar binnen (pols ontspannen)
    const draai = -sg * (a.vrij ? 0.2 : 0.1), cr = Math.cos(draai), sr = Math.sin(draai);
    const vx = ux * cr - uy * sr, vy = ux * sr + uy * cr;
    const nx = vy * sg, ny = -vx * sg;        // n wijst naar buiten (weg van het lijf)
    const P = (u, v, h) => { const q = [a.pols[0] + (vx * u + nx * v) * s, a.pols[1] + (vy * u + ny * v) * s]; if (h) q.push(1); return q; };
    const T = sk, mid = V.lod >= 1, hoog = V.lod >= 2;
    const rand = sg > 0 ? 0.9 : 0;          // randlicht alleen aan de rechterkant van de figuur
    // silhouet: pols, pinkkant, vingertoppen (vier kleine bogen), wijsvingerkant
    // silhouet in driekwart van de rugzijde: pols, pinkkant, vier gebogen vingers met kleine inkepingen, wijsvingerkant
    const massa = [P(-4, 5.0), P(3, 5.9), P(9.5, 6.9), P(15, 7.0), P(19.2, 6.5), P(23, 5.5), P(25.6, 4.3), P(26.4, 3.1, 1),
      P(28.6, 2.6), P(30.0, 1.5), P(29.6, 0.7, 1), P(31.8, 0.1), P(33.0, -1.1), P(32.4, -2.1, 1), P(31.8, -3.1), P(30.4, -4.4), P(28.2, -5.2),
      P(24, -5.7), P(17, -6.5), P(10, -6.2), P(3, -5.2), P(-4, -4.6)];
    const inn = [];
    // licht op de handrug en de knokkels, schaduw in de holte van de gebogen vingers
    inn.push(F(ellips(...P(9.5, 1.6), 3.8 * s, 5.2 * s), T.h, 0.4));
    if (hoog) for (const v of [4.6, 1.9, -0.9, -3.8]) inn.push(F(ellips(...P(16, v), 0.8 * s, 1.0 * s), T.h, 0.3));
    inn.push(F(glad([P(24, -5.7), P(28.2, -5.2), P(31.8, -3.1), P(29.6, -2.6), P(25.4, -3.6)], true), T.s, 0.5));
    // vingerscheidingen (twee groepen: de lijn tussen middel- en ringvinger het duidelijkst)
    inn.push(S(glad([P(21.4, 1.4), P(25.8, 1.2), P(29.6, 0.7)]), T.d, 0.85, 0.85));
    inn.push(S(glad([P(21.2, 3.9), P(24.2, 3.6), P(26.4, 3.1)]), T.s, 0.7, mid ? 0.75 : 0));
    inn.push(S(glad([P(22.4, -1.3), P(27.6, -1.6), P(32.4, -2.1)]), T.s, 0.7, mid ? 0.75 : 0));
    if (hoog) inn.push(S(glad([P(3.5, -1.6), P(9, -0.8), P(14.5, -0.6)]), T.s, 0.45, 0.4), S(glad([P(4, 2.2), P(9.5, 2.8), P(14.5, 3.4)]), T.s, 0.45, 0.3));   // pezen
    V.vorm('handen', glad(massa, true, 0.9), T, { sx: 2.4, sy: 1.1, hx: 1, hy: 0.6, rw: rand, in: inn, lijnD: glad(massa, false, 0.9) });
    // duim: bal bij de pols (vult de silhouet aan de binnenkant), het lid naar voren en omlaag langs de wijsvinger
    const duim = [P(1, -4.2), P(5.5, -7.4), P(11, -9.0), P(16, -9.2), P(20, -8.3), P(23.2, -6.6), P(24.0, -5.0), P(22.6, -4.2), P(19, -4.7), P(14.5, -4.4), P(9.5, -3.2), P(5, -2.2)];
    const dl = [F(ellips(...P(8.5, -6.2), 2.6 * s, 3.6 * s), T.h, 0.35), F(glad([P(14.5, -4.4), P(19, -4.7), P(22.6, -4.2), P(20.5, -5.6), P(16, -5.7)], true), T.s, 0.45)];
    if (mid) dl.push(S(glad([P(15.4, -9.1), P(16.4, -6.6), P(15.4, -4.5)]), T.s, 0.55, 0.6));
    if (hoog) dl.push(F(glad([P(20.0, -7.9), P(22.9, -6.4), P(23.3, -5.2), P(21.2, -5.5), P(19.8, -6.8)], true), mix(T.h, '#ffffff', 0.2), 0.6));   // nagel
    V.vorm('handen', glad(duim, true), T, { sx: 1.5, sy: 0.9, hx: 0.9, hy: 0.6, rw: rand * 0.7, in: dl, lijnD: glad(duim.slice(0, 9), false) });

    return { P };
  }

  function lichaam(V, k, spec, aan, T) {
    const cx = k.cx, sk = T.huid;
    const hoog = V.lod >= 2, mid = V.lod >= 1;
    /* grondschaduw: koel en donker, nooit zwart */
    const eL = k.been[-1].enkel, eR = k.been[1].enkel, gm = (eL[0] + eR[0]) / 2;
    V.vlak('grond', ellips(gm + 2, k.vloer + 1, (eR[0] - eL[0]) / 2 + 17, 5.2), '#06080d', 0.34);

    /* broek */
    const onder = tonenStof(stof(aan.onderKleur));
    broek(V, k, aan, onder);
    /* schoenen */
    for (const sg of [-1, 1]) schoen(V, k, k.been[sg], aan, sk);

    /* nek (huid) */
    const nekTop = (sg) => k.H(sg * (k.NW + 0.2), 14);
    const nl = k.warp(cx - k.NW - 0.4, k.yNek - 1), nr = k.warp(cx + k.NW + 0.4, k.yNek - 1);
    const nbl = k.warp(cx - k.NW - 6, k.yNek + 7), nbr = k.warp(cx + k.NW + 6, k.yNek + 7), nm = k.warp(cx, k.yNek + 9);
    const nekD = glad([nekTop(-1), nl, nbl, nm, nbr, nr, nekTop(1), k.H(0, 12)], true);
    const kinSch = pad(k.H).M(-k.NW - 3, 16).Q(-2, 31, k.NW + 5, 20).L(k.NW + 6, 33).L(-k.NW - 3, 33).Z().d;
    const nekIn = [F(kinSch, sk.d, 0.62), F(ellips(...k.H(k.NW * 0.8, 24), k.NW * 0.5, 8), sk.s, 0.4)];
    if (hoog) {
      nekIn.push(S(glad([k.H(-k.NW + 1.6, 22), lerpP(k.H(-k.NW + 2.4, 30), nm, 0.5), [nm[0] - 1.4, nm[1] - 2]]), sk.s, 0.6, 0.45));
      if (k.fig === 'm') nekIn.push(F(ellips(...k.H(0.4, 27), 1.5, 2.2), sk.h, 0.35));
    }
    V.vorm('nek', nekD, sk, { sx: 3, sy: 0, in: nekIn, deel: 'nek' });

    /* bovenlijf */
    const bov = tonenStof(stof(aan.bovenKleur));
    const lang = aan.boven === 'lang';
    // blote armen onder een T-shirt
    if (!lang && !aan.jas) {
      for (const sg of [-1, 1]) {
        const a = k.arm[sg], z2 = buisZijden(armKeten(a), armProfiel(k, 0, 0.35, 2.06), sg);
        const d = glad(z2.A.concat(z2.B.slice().reverse()), true);
        const armLijn = glad(z2.A, false) + glad(z2.B.slice().reverse(), false);     // geen lijn dwars over de pols
        const elleboog = langs(armKeten(a), 1.02);
        V.vorm('armen', d, sk, { sx: 2.8, sy: 0.6, hx: 1, hy: 0.4, rw: sg > 0 ? 1.1 : 0, lijnD: armLijn, in: [
          S(glad([[elleboog.x - sg * 3.6, elleboog.y - 1], [elleboog.x - sg * 1, elleboog.y + 1.4], [elleboog.x + sg * 1.8, elleboog.y + 0.4]]), sk.s, 0.8, mid ? 0.6 : 0),
          F(ellips(...(() => { const p = langs(armKeten(a), 1.3); return [p.x + sg * 2.2, p.y]; })(), 2.2, 6), sk.h, 0.28),
        ] });
      }
    }
    shirt(V, k, aan, bov, sk);
    // mouwen van het shirt
    for (const sg of [-1, 1]) mouw(V, k, k.arm[sg], lang ? 2.03 : 0.52, bov, lang ? 'lang' : 'kort', 'mouwen', 1.7);
    /* jas */
    if (aan.jas) {
      const jt = tonenStof(stof(aan.jas));
      jas(V, k, aan, jt, bov);
      for (const sg of [-1, 1]) mouw(V, k, k.arm[sg], 2.06, jt, 'jas', 'jasmouwen', 2.5, aan.jasMat);
    }
    /* handen */
    for (const sg of [-1, 1]) hand(V, k, k.arm[sg], sk.b, sk);
  }

  function shirt(V, k, aan, T, sk) {
    const cx = k.cx, lang = aan.boven === 'lang', hoog = V.lod >= 2, mid = V.lod >= 1;
    const hem = k.yH + 13, l = 1.8;
    const R = rompHelft(k, l, hem);
    const links = R.map(([x, y]) => [cx - x, y]), rechts = R.map(([x, y]) => [cx + x, y]).reverse();
    // hals: ronde hals (T-shirt) of iets hoger (lange mouw)
    const hy = lang ? k.yNek + 0.5 : k.yNek + 2.6;
    const omtrek = [[cx - k.NW - 1.4, k.yNek - 4.2, 1]].concat(links.slice(1, -1), [[cx - k.HW - 1.6, hem, 1], [cx, hem + 1.6], [cx + k.HW + 1.6, hem, 1]],
      rechts.slice(1, -1), [[cx + k.NW + 1.4, k.yNek - 4.2, 1], [cx + k.NW * 0.5, hy - 0.6], [cx, hy], [cx - k.NW * 0.5, hy - 0.6]]);
    const d = glad(W(k, omtrek), true);
    const w = (x, y) => k.warp(x, y), wp = pad(w);
    const sch = k.gew, inn = [];
    // oksels en de schaduw van de armen op de romp
    inn.push(F(ellips(...w(cx - k.CW + 2, k.yS + 26), 4, 10), T.d, 0.38), F(ellips(...w(cx + k.CW - 2, k.yS + 26), 4.5, 11), T.d, 0.5));
    // borst: bij v alleen een schaduwband onder de borstlijn en een licht vlak erboven, geen contour (advies 10 §3.5)
    if (k.borst) {
      const by = k.yS + 31 + k.borst * 3;
      inn.push(F(wp.M(cx - k.CW + 5, by - 1).Q(cx - 9, by + 6 * k.borst, cx, by + 2.5).Q(cx + 9, by + 6 * k.borst, cx + k.CW - 3, by - 1).Q(cx + 9, by + 8 * k.borst, cx, by + 5).Q(cx - 9, by + 8 * k.borst, cx - k.CW + 5, by - 1).Z().d, T.s, 0.42));

      inn.push(F(ellips(...w(cx - 10, by - 7), 7, 4.5), T.h, 0.35));
    } else {
      inn.push(S(pad(w).M(cx - k.CW + 7, k.yS + 33).Q(cx - 8, k.yS + 37, cx - 1, k.yS + 34).d, T.s, 1, 0.4));
      inn.push(S(pad(w).M(cx + 1, k.yS + 34).Q(cx + 8, k.yS + 37, cx + k.CW - 7, k.yS + 33).d, T.s, 1, 0.5));
      inn.push(F(ellips(...w(cx - 11, k.yS + 22), 8, 5), T.h, 0.3));
    }
    // trekplooien van de hoge heup naar de borst (gewicht op één been) en zachte plooien bij de zoom
    if (k.houding === 'los') {
      const hx = cx + sch * (k.WW - 2), hy2 = k.yH - 14;
      inn.push(S(pad(w).M(hx, hy2).Q(hx - sch * 6, hy2 - 10, hx - sch * 15, hy2 - 16).d, T.s, 1.1, 0.55));
      inn.push(S(pad(w).M(hx + sch * 1, hy2 + 7).Q(hx - sch * 7, hy2 + 1, hx - sch * 16, hy2 - 2).d, T.s, 0.9, 0.45));
      if (mid) inn.push(S(pad(w).M(hx - sch * 2, hy2 - 3).Q(hx - sch * 7, hy2 - 9, hx - sch * 13, hy2 - 12).d, T.h, 0.8, 0.35));
    }
    // slagschaduw van de armen op de zijkant van de romp (rechts dieper: daar valt geen licht)
    inn.push(F(glad(W(k, [[cx + k.CW - 5, k.yS + 18], [cx + k.CW + 4, k.yS + 18], [cx + k.WW + 4, k.yH - 10], [cx + k.WW - 2, k.yH - 12], [cx + k.CW - 6.5, k.yS + 40]]), true), T.d, 0.32));
    inn.push(F(glad(W(k, [[cx - k.CW + 4, k.yS + 22], [cx - k.CW - 4, k.yS + 22], [cx - k.WW - 4, k.yH - 12], [cx - k.WW + 1.5, k.yH - 14]]), true), T.s, 0.35));
    // schaduw van hals en kin op de borst, en van de jas op het shirt
    inn.push(F(ellips(...w(cx + 3, hy + 3), k.NW + 3, 3.4), T.s, 0.45));
    if (aan.jas) for (const sg of [-1, 1]) inn.push(F(glad(W(k, [[cx + sg * 12, k.yS], [cx + sg * 3, k.yS + 8], [cx + sg * 3.5, hem + 2], [cx + sg * 12, hem + 2]]), true), T.d, sg > 0 ? 0.5 : 0.3));
    inn.push(S(pad(w).M(cx - k.HW + 2, hem - 2).Q(cx - k.HW + 6, hem - 6, cx - k.HW + 11, hem - 1).d, T.s, 0.9, 0.5));
    inn.push(S(pad(w).M(cx + 5, hem - 1).Q(cx + 9, hem - 7, cx + 15, hem - 2).d, T.s, 0.9, 0.5));
    // halsboord
    const hb = pad(w).M(cx - k.NW - 1.4, k.yNek - 4.2).Q(cx - k.NW * 0.4, hy + 0.4, cx, hy).Q(cx + k.NW * 0.4, hy + 0.4, cx + k.NW + 1.4, k.yNek - 4.2).d;
    inn.push(S(hb, T.d, 3.2, 0.32), S(verschuif(hb, 0, 1.5), T.h, mid ? 0.7 : 0, 0.35));
    if (hoog) inn.push(S(verschuif(hb, 0, 2.6), T.s, 0.5, 0.6));
    V.vorm('bovenlijf', d, T, { sx: 6.5, sy: 2.2, hx: 1.8, hy: 1.2, rw: 1.5, in: inn });
  }

  function mouw(V, k, a, tot, T, soort, laag, ruim, mat) {
    const sg = a.sg, J = armKeten(a), mid = V.lod >= 1, hoog = V.lod >= 2;
    const prof = armProfiel(k, ruim, 0, tot);
    if (soort === 'kort') { const e = prof[prof.length - 1]; e[1] += 1.2; e[2] += 1.2; }
    const z2 = buisZijden(J, prof, sg);
    // kap: de mouw begint binnen de schouderlijn (geen opgevulde schouders)
    const kapB = [a.sh[0] + sg * (soort === 'jas' ? 10 : 9.4), a.sh[1] - 2.4], kapM = [a.sh[0] + sg * 3, a.sh[1] - 6.6];
    const kapI = [a.sh[0] - sg * 5, a.sh[1] - 5];
    const A = z2.A, B = z2.B;
    const eind = langs(J, tot);
    const zoom = [[A[A.length - 1][0], A[A.length - 1][1], 1], [eind.x + (soort === 'kort' ? 0 : 0) , eind.y + 1.2], [B[B.length - 1][0], B[B.length - 1][1], 1]];
    const omtrek = [kapM, kapB].concat(A.slice(1, -1), zoom, B.slice(1, -1).reverse(), [kapI]);
    const d = glad(omtrek, true);
    // lijn alleen langs buitenkant, zoom en binnenkant onder de oksel; niet dwars over de schouder (advies 02 §3 punt 7)
    // binnenkant alleen onder de oksel (s > 0,42): daarboven ligt de mouw binnen de romp
    const binnenZicht = B.map((p, i) => [p, prof[i][0]]).slice(1, -1).filter(([, s]) => s > 0.42).map(([p]) => p).reverse();
    const lijnD = glad([kapM, kapB].concat(A.slice(1, -1), zoom, binnenZicht), false);
    const inn = [];
    const el = langs(J, 1);
    if (tot > 1) {
      // plooien bij de elleboog (één per ledemaat bij midden, meer bij hoog)
      inn.push(S(glad([[el.x - sg * 5, el.y - 4], [el.x - sg * 1, el.y - 1.6], [el.x + sg * 3, el.y - 3]]), T.s, 1, 0.7));
      if (mid) inn.push(S(glad([[el.x - sg * 4.4, el.y + 3], [el.x, el.y + 4.6], [el.x + sg * 3.4, el.y + 2.4]]), T.s, 0.9, 0.55));
      if (hoog) inn.push(S(glad([[el.x - sg * 2, el.y - 9], [el.x + sg * 1, el.y - 7], [el.x + sg * 4, el.y - 9]]), T.d, 0.7, 0.45));
      // manchet
      const m0 = langs(J, tot - 0.12);
      const mb = buisZijden(J, armProfiel(k, ruim, tot - 0.12, tot - 0.11), sg);
      inn.push(S(glad([mb.A[0], [m0.x, m0.y + 1], mb.B[0]]), T.d, soort === 'jas' ? 1.2 : 0.9, 0.6));
    } else {
      const mb = buisZijden(J, armProfiel(k, ruim + 1.2, tot - 0.07, tot - 0.06), sg);
      inn.push(S(glad([mb.A[0], [eind.x, eind.y - 0.3], mb.B[0]]), T.d, 0.9, 0.45));
      inn.push(S(glad([[a.sh[0] + sg * 3, a.sh[1] + 8], [a.sh[0] + sg * 5, a.sh[1] + 14], [a.sh[0] + sg * 4, a.sh[1] + 20]]), T.s, 0.9, 0.5));
    }
    // licht op de bovenarm aan de lichtkant, glansstreep op leer (kort: 30% van de lengte, advies 10 §3.4)
    const ba = langs(J, 0.35);
    inn.push(F(ellips(ba.x - 3, ba.y, 3, 9), T.h, sg < 0 ? 0.35 : 0.2));
    if (mat === 'leer') {
      const g0 = langs(J, 0.2), g1 = langs(J, 0.62);
      inn.push(S(glad([[g0.x - 2.5, g0.y], [g1.x - 3.4, g1.y]]), mix(T.h, '#ffffff', 0.5), 1.6, 0.55));
    }
    V.vorm(laag, d, T, { sx: sg < 0 ? 4.4 : 3.6, sy: 1.2, hx: 0.8, hy: 0.8, rw: sg < 0 ? 0 : mat === 'leer' ? 1.6 : 1.3, lijnD, in: inn });
  }

  function jas(V, k, aan, T, bov) {
    const cx = k.cx, hem = k.yH + 17, l = 4.2, hoog = V.lod >= 2, mid = V.lod >= 1, leer = aan.jasMat === 'leer';
    const R = rompHelft(k, l, hem);
    for (const sg of [1, -1]) {      // rechterpand eerst, het linker valt eroverheen
      const x = (v) => cx + sg * v;
      const voorkant = sg < 0 ? 3.5 : 5.5;
      const pts = [[x(k.NW + 2.6), k.yNek - 6, 1]].concat(R.slice(1, -1).map(([v, y]) => [x(v), y]), [[x(k.HW + 0.4 + l * 0.7), hem, 1],
        [x(voorkant + 1.2), hem + 1.4, 1], [x(voorkant + 0.6), k.yS + 26], [x(voorkant + 2.2), k.yS + 6], [x(k.NW + 1.6), k.yNek - 1]]);
      const d = glad(W(k, pts), true);
      const w = (xx, y) => k.warp(xx, y), inn = [];
      inn.push(F(ellips(...w(x(k.CW - 1), k.yS + 27), 4, 10), T.d, 0.4));
      // rits (metaal) langs de voorkant, zak met klep, zoomband
      if (mid) inn.push(S(glad(W(k, [[x(voorkant + 1.4), k.yS + 8], [x(voorkant + 1.6), k.yS + 30], [x(voorkant + 2.2), hem]])), leer ? '#b9bdc4' : T.d, 0.9, 0.8));
      inn.push(S(pad(w).M(x(k.WW - 5), k.yH - 6).L(x(k.WW + 3), k.yH - 12).d, T.d, 1.3, 0.75));
      inn.push(F(pad(w).M(x(k.HW - 3), hem - 5).L(x(voorkant + 1.5), hem - 4).L(x(voorkant + 1.5), hem + 1).L(x(k.HW + 2), hem).Z().d, T.s, 0.55));
      inn.push(S(pad(w).M(x(k.WW + 2), k.yS + 46).Q(x(k.WW - 3), k.yS + 52, x(k.WW - 10), k.yS + 50).d, T.s, 1, 0.55));
      if (hoog) inn.push(S(pad(w).M(x(k.NW + 4), k.yNek + 1).L(x(k.SW - 3 + l), k.yS + 1.6).d, T.s, 0.6, 0.5));   // schoudernaad
      if (leer) {
        inn.push(S(glad(W(k, [[x(k.CW - 4), k.yS + 14], [x(k.CW - 6), k.yS + 30]])), mix(T.h, '#ffffff', 0.45), 1.5, 0.5));
        inn.push(F(ellips(...w(x(k.CW - 8), k.yS + 18), 2, 4), '#ffffff', 0.14));
      }
      V.vorm('jas', d, T, { sx: sg > 0 ? 6 : 4.5, sy: 2, hx: 1.8, hy: 1.1, rw: sg < 0 ? 0 : leer ? 1.8 : 1.5, in: inn });
    }
    // kraag: liggend om de nek, licht van links
    for (const sg of [-1, 1]) {
      const x = (v) => cx + sg * v;
      const kr = glad(W(k, [[x(k.NW + 0.6), k.yNek - 8, 1], [x(k.NW + 6), k.yNek - 5], [x(k.NW + 11), k.yNek + 3], [x(k.NW + 7.4), k.yNek + 9, 1], [x((sg < 0 ? 3.5 : 5.5) + 3), k.yS + 8, 1], [x(k.NW + 2.6), k.yNek - 1]]), true);
      V.vorm('kraag', kr, T, { sx: 2, sy: 1.2, hx: 1, hy: 0.8, rw: 1, in: [F(glad(W(k, [[x(k.NW + 1), k.yNek - 6], [x(k.NW + 5), k.yNek - 3], [x(k.NW + 3), k.yNek]]), true), T.d, 0.4)] });
    }
  }

  function broek(V, k, aan, T) {
    const cx = k.cx, jeans = aan.onder === 'jeans', hoog = V.lod >= 2, mid = V.lod >= 1;
    const hem = k.yEn + 2.5;
    const tw = k.HW * 0.53;      // halve dij bij de heup (buitenkant)
    const L = k.LW * (k.fig === 'v' ? 0.95 : 1);
    const Lz = Math.sqrt(k.zone.heup);
    const prof = (sg) => [[0, tw + 1.6, 12], [0.45, 15 * Lz + 1, 13 * Lz + 0.8], [1, 10.4 * L + 1, 9.4 * L + 0.8], [1.3, 11 * L + 1, 9.4 * L + 0.8],
      [1.75, 9 * L + 1, 8.2 * L + 0.8], [2.0 + (hem - k.yEn) / 70, 9.4 * L + 1, 8.6 * L + 0.8]];
    const zij = {};
    for (const sg of [-1, 1]) { const b = k.been[sg]; zij[sg] = buisZijden([b.heup, b.knie, [b.enkel[0], b.enkel[1]], [b.enkel[0], b.enkel[1] + 70]], prof(sg), sg); }
    const kruis = k.warp(cx, k.yKr + 1);
    const tl = k.warp(cx - k.HW - 1.2, k.yH - 6), tr = k.warp(cx + k.HW + 1.2, k.yH - 6), tm = k.warp(cx, k.yH - 4.4);
    const binnen = (sg) => zij[sg].B.slice(2);      // binnenkant pas onder het kruis
    const P = [[tl[0], tl[1], 1]].concat(zij[-1].A.slice(0, -1), [[...zij[-1].A[zij[-1].A.length - 1], 1], [...zij[-1].B[zij[-1].B.length - 1], 1]],
      binnen(-1).slice(0, -1).reverse(), [[kruis[0], kruis[1], 1]], binnen(1).slice(0, -1), [[...zij[1].B[zij[1].B.length - 1], 1], [...zij[1].A[zij[1].A.length - 1], 1]],
      zij[1].A.slice(0, -1).reverse(), [[tr[0], tr[1], 1], tm]);
    const d = glad(P, true);
    const w = (x, y) => k.warp(x, y), inn = [];
    // kruis, plooien bij dij en knie (iets hoekig: rechte stukken, geen worstjes), knik op de schoen
    inn.push(F(pad().M(kruis[0] - 3, kruis[1] - 2).Q(kruis[0], kruis[1] + 3, kruis[0] + 3, kruis[1] - 2).Q(kruis[0] + 1, kruis[1] + 8, kruis[0], kruis[1] + 12).Q(kruis[0] - 1, kruis[1] + 8, kruis[0] - 3, kruis[1] - 2).Z().d, T.d, 0.4));
    for (const sg of [-1, 1]) {
      const b = k.been[sg], kn = b.knie;
      // knie: één zachte plooi met licht erboven, schuin met de buiging van het been
      inn.push(S(glad([[kn[0] - 5, kn[1] - 0.5], [kn[0] - 1, kn[1] + 1.6], [kn[0] + 4, kn[1] - 0.2]]), T.s, 1, 0.55));
      if (mid) inn.push(S(glad([[kn[0] - 4, kn[1] - 2.2], [kn[0] - 0.5, kn[1] - 0.8], [kn[0] + 3, kn[1] - 2]]), T.h, 0.8, 0.35));
      inn.push(S(glad([[kruis[0] + sg * 2, kruis[1] + 1], [kruis[0] + sg * 6, kruis[1] + 7], [kruis[0] + sg * 7.5, kruis[1] + 14]]), T.s, 0.9, 0.5));
      if (b.vrij) inn.push(S(glad([[b.heup[0] - sg * 3, b.heup[1] + 8], [b.heup[0] - sg * 5, b.heup[1] + 18], [kn[0] - sg * 3, kn[1] - 12]]), T.s, 1, 0.45));

      const e = zij[sg];
      inn.push(S(glad([[e.A[5][0] + sg * 0.4, hem - 6], [b.enkel[0] + sg * 1, hem - 3.2], [e.B[5][0] - sg * 0.5, hem - 6.4]]), T.d, 0.9, 0.55));
      // knie iets lichter (slijt) op denim, en de zijnaad een tint lichter
      if (jeans) {
        inn.push(F(ellips(kn[0] - 1.5, kn[1] - 4, 4, 9), T.h, 0.22));
        if (mid) inn.push(F(ellips(b.heup[0] - 1, b.heup[1] + 14, 4.5, 10), T.h, 0.16));
        if (mid) inn.push(S(glad([e.A[0], e.A[1], e.A[2], e.A[3], e.A[4]].map((p) => [p[0] - sg * 1.4, p[1]])), T.h, 0.6, 0.55));
      } else {
        inn.push(S(glad([[b.heup[0] + sg * 1, b.heup[1] + 4], [kn[0], kn[1]], [b.enkel[0] + sg * 0.5, hem - 3]]), T.h, 0.8, 0.45));   // vouw
      }
    }
    // slagschaduw van de zoom van het shirt (of de jas) op de broek
    const zoomY = aan.jas ? k.yH + 17 : k.yH + 13;
    inn.push(F(glad(W(k, [[cx - k.HW - 6, zoomY - 4], [cx + k.HW + 6, zoomY - 4], [cx + k.HW + 6, zoomY + 3.4], [cx, zoomY + 5], [cx - k.HW - 6, zoomY + 2.4]]), true), T.d, 0.42));
    // tailleband, gulp en zakken

    const band = pad(w).M(cx - k.HW - 1.2, k.yH - 6).L(cx + k.HW + 1.2, k.yH - 6).L(cx + k.HW + 1.4, k.yH - 1).L(cx - k.HW - 1.4, k.yH - 1).Z().d;
    inn.push(F(band, T.s, 0.45), S(pad(w).M(cx - k.HW - 1.3, k.yH - 1).L(cx + k.HW + 1.3, k.yH - 1).d, T.d, 0.8, 0.6));
    inn.push(S(pad(w).M(cx + 1.4, k.yH - 1).L(cx + 1.4, k.yKr - 6).Q(cx + 1, k.yKr - 2, cx - 2.6, k.yKr - 3).d, T.d, 0.9, 0.65));
    if (jeans) {
      for (const sg of [-1, 1]) inn.push(S(pad(w).M(cx + sg * (k.HW - 1), k.yH + 1).Q(cx + sg * (k.HW - 6), k.yH + 2, cx + sg * (k.HW - 10), k.yH - 1).d, T.d, 0.9, 0.7));
      if (hoog) {
        // denim: diagonaal weefsel als één pad lijnen (advies 10 §3.4), alleen bij ≥ 300 px
        let dn = '';
        const bb = omhulsel(d);
        for (let x0 = bb[0] - 200; x0 < bb[2]; x0 += 2.6) dn += 'M' + r1(x0) + ' ' + r1(bb[3]) + 'L' + r1(x0 + (bb[3] - bb[1]) * 0.7) + ' ' + r1(bb[1]);
        inn.unshift(S(dn, T.h, 0.45, 0.13));
        // stiksels in mosterd op zakken en zijnaad
        for (const sg of [-1, 1]) inn.push(S(pad(w).M(cx + sg * (k.HW - 0.4), k.yH + 3.2).Q(cx + sg * (k.HW - 6), k.yH + 4.2, cx + sg * (k.HW - 11), k.yH + 1).d, '#c79a2e', 0.45, 0.6));
        inn.push(S(pad(w).M(cx + 3.6, k.yH).L(cx + 3.6, k.yKr - 6).Q(cx + 3, k.yKr - 0.6, cx - 1.6, k.yKr - 1).d, '#c79a2e', 0.45, 0.55));
      }
    } else {
      for (const sg of [-1, 1]) inn.push(S(pad(w).M(cx + sg * (k.HW - 1.4), k.yH + 1).L(cx + sg * (k.HW - 4.6), k.yH + 12).d, T.d, 0.9, 0.6));
      // riem van leer met metalen gesp
      const rm = tonenStof(stof('bruin'));
      V.vorm('broek', pad(w).M(cx - k.HW - 1.3, k.yH - 5.6).L(cx + k.HW + 1.3, k.yH - 5.6).L(cx + k.HW + 1.4, k.yH - 1.6).L(cx - k.HW - 1.4, k.yH - 1.6).Z().d, rm, { sx: 1, sy: 0.8, hx: 0.6, hy: 0.4, rw: 0.6, lw: 1 });
    }
    // de broek komt vóór de riem in de lijst: riem daarna, dus volgorde: broek, dan riem
    const it = V.vorm('broek', d, T, { sx: 5.5, sy: 1.4, hx: 1.6, hy: 0.8, rw: 1.4, in: inn });
    if (!jeans) { const i = V.items.indexOf(it); V.items.splice(i, 1); V.items.splice(i - 1, 0, it); }
    if (!jeans) {
      const g = k.warp(cx + 0.4, k.yH - 3.6), mt = tonenVlak(M.METAAL.staal);
      V.vorm('broek', pad().M(g[0] - 3, g[1] - 2.6).L(g[0] + 3, g[1] - 2.6).L(g[0] + 3, g[1] + 2.6).L(g[0] - 3, g[1] + 2.6).Z().d, mt, { sx: 0.8, sy: 0.6, hx: 0.6, hy: 0.6, rw: 0.5, lw: 1, in: [F(pad().M(g[0] - 1.6, g[1] - 1.3).L(g[0] + 1.6, g[1] - 1.3).L(g[0] + 1.6, g[1] + 1.3).L(g[0] - 1.6, g[1] + 1.3).Z().d, '#3a2a1e', 0.9)] });
    }
  }

  // Schoen in vooraanzicht: voeten op maat (advies 10 §3.5), wijzen iets naar buiten; de neus komt naar je toe.
  function schoen(V, k, b, aan, sk) {
    const sg = b.sg, ax = b.enkel[0], sp = b.vrij ? 0.8 : b.stand ? 0.35 : 0.45, s = 1.22 * k.s * (k.fig === 'v' ? 0.92 : k.fig === 'n' ? 0.96 : 1), ay = k.vloer - 18.6 * s + (b.vrij ? 1.6 : 0);
    const P = (u, v) => [ax + sg * u * s, ay + v * s];
    const net = aan.schoen === 'net', T = tonenStof(stof(aan.schoenKleur));
    const mid = V.lod >= 1;
    const boven = [P(-5.4, -3.6), P(5.4, -4.2), P(7, 2), P(6.8 + 6 * sp, 10.5), P(3.6 + 9 * sp, 16), P(-1.6 + 8 * sp, 17.4), P(-6.8 + 3 * sp, 14.6), P(-7.6, 8), P(-6.8, 1.4)];
    const zool = [P(-7.9, 9), P(-7.2 + 3 * sp, 15.6), P(-1.6 + 8 * sp, 19.2), P(4.2 + 9 * sp, 18.4), P(7.6 + 6 * sp, 12.6), P(7.3 + 6 * sp, 10.2), P(3.8 + 9 * sp, 15.2), P(-1.6 + 8 * sp, 16.2), P(-6.4 + 3 * sp, 13.2), P(-7.2, 8)];
    const inn = [];
    if (!net) {
      // tong en veters, neuskap, zijpaneel
      for (let i = 0; i < (mid ? 3 : 2); i++) {
        const v = 1 + i * 3.4, du = sp * v * 0.45;
        inn.push(S(glad([P(-2.4 + du, v), P(2.6 + du, v - 0.5)]), T.d, 0.9, 0.75));
      }
      inn.push(S(glad([P(-4.6 + 8 * sp, 13.6), P(0 + 8 * sp, 12), P(4.6 + 8 * sp, 13)]), T.s, 0.9, 0.7));
      inn.push(S(glad([P(-6, 6), P(-3, 9.6), P(1 + 4 * sp, 9.8)]), T.s, 0.8, mid ? 0.5 : 0));
    } else {
      inn.push(S(glad([P(-3.4, -1), P(0, 2), P(3.6, -1.4)]), T.d, 0.9, 0.7));
      inn.push(S(glad([P(-1 + 7 * sp, 11), P(2 + 8 * sp, 12.6)]), mix(T.h, '#ffffff', 0.5), 1.2, 0.6));   // korte glans
    }
    V.vorm('schoenen', glad(boven, true), T, { sx: 2.8, sy: 1.4, hx: 1, hy: 0.7, rw: 1, in: inn });
    const zt = net ? tonenStof('#2a211c') : tonenStof(mix(stof(aan.schoenKleur), '#ecebe6', aan.schoenKleur === 'zwart' ? 0.1 : 0.85));
    V.vorm('schoenen', glad(zool, true), zt, { sx: 1.4, sy: 0.6, hx: 0.6, hy: 0.4, rw: 0.6, lw: 1.2 });
  }

  /* ================================================================ hoofd ==== */
  // Gezicht (M3-02) staat in gezicht.js, haar, baard, hoofdbedekking en hoedprofielen (M3-03) in haar.js. Die twee lezen de
  // hulpjes hieronder (`_hulp`) en geven, net als het lichaam, alleen opdrachten aan de verzamelaar.
  let GZ = null, HR = null;
  function hoofdDelen() {
    if (!GZ) {
      GZ = NODE ? require('./gezicht.js') : M.gezicht;
      try { HR = NODE ? require('./haar.js') : M.haar; } catch (e) { HR = null; }
      if (!GZ) throw new Error('persoon-lijst: laad eerst gezicht.js');
      // zonder haar.js tekent het hoofd zonder haar in plaats van te breken
      if (!HR) HR = { teken() {} };
    }
  }

  /* ================================================================ samenstellen ==== */
  function lijst(spec, opties) {
    const o = opties || {};
    if (!spec || spec.soort !== 'spec') spec = M.spec(spec);
    const kant = 'voor';      // zij en achter: M3-04
    const beeld = BEELDEN[o.beeld] ? o.beeld : 'heel';
    const k = kader(spec);
    // uitsnede
    let vb = BEELDEN[beeld].slice();
    if (beeld !== 'heel') {
      const [hx, hy] = k.hoofdMidden;
      vb = beeld === 'buste' ? [hx - 62, hy - 41, 124, 124] : [hx - 35, hy - 35.5, 70, 70];
    }
    const maat = o.maat || (beeld === 'heel' ? 430 : beeld === 'buste' ? 248 : 96);
    const schaal = maat / vb[3];
    // detail volgt maat (stijlregel 6, ontwerp 06 §3.3): lichaam op de figuurhoogte, gezicht op de hoofdhoogte
    const figPx = 360 * k.s * schaal, hoofdPx = 52 * schaal;
    const lijfPx = beeld === 'heel' ? figPx : maat;
    const lod = LOD[o.lod] != null ? LOD[o.lod] : lijfPx >= 300 ? 2 : lijfPx >= 120 ? 1 : 0;
    const lodG = LOD[o.lod] != null ? LOD[o.lod] : hoofdPx >= 140 ? 2 : hoofdPx >= 64 ? 1 : 0;
    hoofdDelen();
    const stm = GZ.stemming(o.stemming, spec.gezicht.uitstraling);
    const aan = o.aan || basisKleding(spec);
    const V = new Verzamel({ lod: beeld === 'hoofd' ? Math.min(lod, lodG) : lod, lodG, kant });
    const T = { huid: tonenHuid(spec.huid) };
    lichaam(V, k, spec, aan, T);
    const G = GZ.hoofd(V, k, spec, T, stm);
    HR.teken(V, k, spec, G, T, stm, { hoed: o.hoed || (aan && aan.hoed) || null });
    // dekregels (gegevens), sorteren op z (stabiel), uitsnede
    const weg = new Set();
    if (spec.haar.hoofdbedekking && BEDEKT[spec.haar.hoofdbedekking.soort]) for (const x of BEDEKT[spec.haar.hoofdbedekking.soort]) weg.add(x);
    let items = V.items.filter((it) => !weg.has(it.laag) && !weg.has(it.deel));
    items.forEach((it, i) => { it.i = i; });
    items.sort((a, b) => a.z - b.z || a.i - b.i);
    const marge = 2;
    items = items.filter((it) => {
      const bb = it.t === 'rg' ? [it.cx - it.r, it.cy - it.r, it.cx + it.r, it.cy + it.r] : omhulsel(it.d);
      it.bb = bb.map(r1);
      delete it.i;
      // het zachte verloop alleen op vlakken vanaf 200 eenheden² (advies 06-02 §4.6)
      if (it.t === 'v' && it.gl && (bb[2] - bb[0]) * (bb[3] - bb[1]) < 200) it.gl = false;
      return bb[2] >= vb[0] - marge && bb[0] <= vb[0] + vb[2] + marge && bb[3] >= vb[1] - marge && bb[1] <= vb[1] + vb[3] + marge;

    });
    return {
      soort: 'lijst', versie: M.TEKENAAR_VERSIE, sleutel: spec.sleutel, beeld, kant, vb: vb.map(r1), maat, schaal,
      lod: ['laag', 'midden', 'hoog'][V.lod], lodGezicht: ['laag', 'midden', 'hoog'][lodG], stemming: STEMMINGEN.includes(o.stemming) ? o.stemming : null,
      // het ene zachte verloop over de hele figuur: 8% licht linksboven tot 12% donker bij de voeten (stijlregel 3)
      verloop: [k.cx - 70, k.yKruin - 20, k.cx + 60, k.vloer],
      pre: 'p' + (hash(spec.sleutel + beeld + (o.stemming || '')) % 46656).toString(36) + '_',
      items,
    };
  }

  // Hulpjes voor gezicht.js en haar.js (en later de snitfamilies): kleur, paden en de vormen van de verzamelaar.
  const _hulp = { hexRgb, rgbHex, mix, naarLch, vanLch, naar, L_van, tonenStof, tonenHaar, tonenHuid, tonenVlak, r1, pt, glad, ellips, ID, pad,
    verschuif, omhulsel, lerp, lerpP, klem, hash, ruis, F, S, Spx, RG, Z };
  const uit = { lijst, basisKleding, STEMMINGEN, Z, BEDEKT, BEELDEN, tonenStof, tonenHuid, tonenHaar, tonenVlak, verschuif, omhulsel, glad, ellips, mix, _hulp };

  if (NODE) module.exports = uit;
  else Object.assign(M, uit);
}(typeof globalThis !== 'undefined' ? globalThis : this));
