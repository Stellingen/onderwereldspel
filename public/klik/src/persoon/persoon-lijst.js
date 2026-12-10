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
      grond: 0, 'haar-achter': 15, 'hoofddoek-achter': 17, benen: 30, romp: 34, schoenen: 40, broek: 44, nek: 50, bovenlijf: 54,
      armen: 56, 'hoofddoek-om': 58, mouwen: 60, jas: 66, jasmouwen: 68, handen: 72, pols: 74, oren: 78, hoofd: 80, baard: 82,
      gezicht: 84, mond: 85, kraag: 86, 'haar-voor': 92, 'hoofddoek-rand': 93, hoofddoek: 94, hoofddeksel: 98,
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
  const STEMMINGEN = ['rustig', 'blij', 'boos', 'gespannen', 'bang', 'pijn'];
  // Ontwerp 06 §3.6 (advies 03 §3.6), + is omhoog. hoek = [links, rechts] in beeld. tanden: 0 geen, 1 boven, 2 op elkaar, 3 beide.
  const STEMMING = {
    rustig: { bi: 0, bo: 0, lid: 1, onder: 0, hoek: [0, 0], open: 0, tanden: 0, breed: 1, iris: 1 },
    blij: { bi: 1, bo: 1, lid: 0.82, onder: 1.3, hoek: [2.2, 2.2], open: 1.6, tanden: 1, breed: 1.12, iris: 1, wang: 1 },
    boos: { bi: -3, bo: 0.8, lid: 0.72, onder: 0.9, hoek: [-1.2, -1.2], open: 0, tanden: 0, breed: 0.94, iris: 1, dun: 0.6, frons: 1, neus: 0.6 },
    gespannen: { bi: 2.6, bo: 0.2, lid: 1.2, onder: 0.5, hoek: [-0.5, -0.5], open: 1.35, tanden: 2, breed: 1.22, iris: 1, zweet: 1 },

    bang: { bi: 3, bo: 1.5, lid: 1.32, onder: 0, hoek: [-0.6, -0.6], open: 3.2, tanden: 1, breed: 0.86, iris: 0.85 },
    pijn: { bi: 2, bo: -1, lid: 0.22, onder: 1.5, hoek: [-1.2, 0.5], open: 2, tanden: 3, breed: 1.1, iris: 1, frons: 1 },
  };
  // Rustgezicht uit `uitstraling` (koel trekt de mondhoek niet omlaag, alleen de oogleden 15% lager).
  function rustUit(u) {
    const s = Object.assign({}, STEMMING.rustig);
    if (u === 'vrolijk') { s.hoek = [0.9, 0.9]; s.onder = 0.4; s.bi = 0.3; s.bo = 0.3; }
    else if (u === 'koel') s.lid = 0.85;
    else if (u === 'nors') { s.hoek = [-0.9, -0.9]; s.bi = -1.2; s.lid = 0.92; }
    return s;
  }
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
  const HOOFDLAGEN = new Set(['oren', 'hoofd', 'baard', 'gezicht', 'mond', 'haar-voor', 'haar-achter', 'hoofddoek', 'hoofddoek-rand']);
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
  function geo(k, spec) {
    const g = spec.gezicht, ld = spec.lijf.leeftijd, fig = spec.lijf.figuur;
    const B = k.B + ({ rond: 0.8, hoekig: 0.4, lang: -0.8, hart: 0, peer: 0.2, ovaal: 0 })[g.vorm];
    const lang = g.vorm === 'lang' ? 1 : 0;
    const G = { B, lang, ld, fig };
    G.kinY = 26 + lang * 3.4 + (g.vorm === 'rond' ? -1.2 : 0) + (g.kin === 'spits' ? 1.8 : 0) + (ld >= 3 ? 0.8 : 0);
    G.oy = 0.6 + lang * 1.2 + (g.vorm === 'rond' ? 0.8 : 0);
    G.dx = k.draai;
    G.oa = { dicht: 5.9, gewoon: 7.4, wijd: 8.9 }[g.oogAfstand];
    G.ny = G.oy + 11.2 + lang * 1.4 + ({ lang: 2.8, stomp: -1.6, haak: 0.8 }[g.neus] || 0) + (ld >= 3 ? 0.4 : 0);
    G.nb = { recht: 3.2, breed: 4.9, smal: 2.2, haak: 3.3, stomp: 4.0, lang: 3.0 }[g.neus];
    G.my = Math.min(G.ny + 6.1 + lang * 0.6, G.kinY - 6.6);
    G.mw = { gewoon: 5.2, breed: 7.0, smal: 3.6, scheef: 5.4, klein: 4.3 }[g.mond];
    G.lip = { dun: 0.62, gewoon: 1, vol: 1.45 }[g.lippen] - (ld >= 2 ? 0.14 : 0);
    G.by = G.oy - (fig === 'v' ? 7.2 : fig === 'n' ? 6.6 : 6.0) + (ld >= 3 ? 1 : 0);
    G.bw = { dun: 1.6, gewoon: 2.4, dik: 3.4 }[g.brauwDikte] * (g.wenkbrauw === 'borstelig' ? 1.25 : g.wenkbrauw === 'getekend' ? 0.75 : 1);
    return G;
  }
  // Gezichtsomtrek uit vorm, kaak, kin en jukbeen (advies 03 §3.1): elke keuze ≥ 3 eenheden van de buur.
  function gezichtOmtrek(G, g) {
    const B = G.B, v = g.vorm;
    const kaak = { smal: -2.5, gewoon: 0, breed: 2.6 }[g.kaak];
    const jawIn = { ovaal: 3.6, rond: 1.8, hoekig: 1.0, lang: 3.4, hart: 4.3, peer: -0.8 }[v];
    let kinW = { ovaal: 6, rond: 7.6, hoekig: 8.2, lang: 5.6, hart: 3.6, peer: 8.6 }[v];
    if (g.kin === 'spits') kinW *= 0.85; if (g.kin === 'gespleten') kinW = Math.max(kinW, 7);
    const jb = { vlak: -0.5, gewoon: 0, hoog: 0.7 }[g.jukbeen], jby = { vlak: 1, gewoon: -3, hoog: -5.5 }[g.jukbeen];
    const wang = { rond: B + 0.6, hart: B - 2, peer: B - 0.4 }[v] || B - 0.6;
    const scherp = v === 'hoekig' || v === 'peer' || g.kaak === 'breed' ? 1 : 0;
    let jx = B - jawIn + kaak, jy = G.kinY - 12 + G.lang;
    if (G.ld >= 3) { jx -= 0.7; jy += 1.5; }
    const helft = [[0, -26], [B * 0.62, -24.3], [B * 0.95, -16], [B + jb, jby], [wang, 5.5], [jx, jy, G.ld >= 3 ? 0 : scherp], [kinW, G.kinY - 2.4]];
    const R = helft.map(([x, y, s]) => [x * (x > 0 ? 1 - G.dx * 0.012 : 1), y, s]);
    const Lh = helft.map(([x, y, s]) => [-x * (1 + G.dx * 0.004), y, s]).reverse();
    const kin = g.kin === 'gespleten' ? [[1.2, G.kinY - 0.1], [0, G.kinY - 0.9], [-1.2, G.kinY - 0.1]] : [[0, G.kinY]];
    return { P: R.concat(kin, Lh.slice(0, -1)), jx, jy, kinW, wang, jby };
  }

  function hoofd(V, k, spec, T, stm) {
    const g = spec.gezicht, G = geo(k, spec), H = k.H, sk = T.huid, lg = V.lodG;
    const hp = (x, y) => H(x, y), P = (pts) => pts.map(([x, y, s]) => { const q = H(x, y); if (s) q.push(1); return q; });
    const hoog = lg >= 2, mid = lg >= 1, laag = lg === 0;
    const vg = laag ? 1.3 : 1;          // stemming en mond groter op kleine maat (advies 03 §3.8)
    const ex = G.dx * 0.9, nx = G.dx * 1.45, mx = G.dx * 1.05;
    const om = gezichtOmtrek(G, g);
    const hb = spec.haar.hoofdbedekking;

    /* oren (achter de gezichtsomtrek) */
    const oorS = 0.9 * { klein: 0.82, gewoon: 1, groot: 1.2, afstaand: 1.06 }[g.oren]
, oorX = g.oren === 'afstaand' ? 2 : 0;
    for (const sg of [-1, 1]) {
      const kx = sg > 0 ? 1 - G.dx * 0.09 : 1, x = sg * (G.B - 0.8), s = oorS * kx, top = G.oy - 3.4, bot = G.ny + 1.2;
      const o = [[x, top + 0.4], [x + sg * (3.4 + oorX) * s, top - 1.2], [x + sg * (4.8 + oorX) * s, top + 3.4], [x + sg * (4.2 + oorX * 0.9) * s, (top + bot) / 2 + 2],
        [x + sg * (2.6 + oorX * 0.6) * s, bot - 0.6], [x + sg * 0.8 * s, bot + 0.6], [x - sg * 0.8, bot - 1]];
      const inn = [S(pad(H).M(x + sg * 1.2 * s, top + 1.2).Q(x + sg * 4 * s, top + 1.4, x + sg * 3.4 * s, top + 6).Q(x + sg * 2.6 * s, bot - 3, x + sg * 1.2 * s, bot - 2.4).d, sk.s, laag ? 1.1 : 0.9, 0.9),
        F(ellips(...hp(x + sg * 1.6 * s, (top + bot) / 2 + 0.5), 1.1 * s, 2.6 * s), sk.d, 0.45)];
      V.vorm('oren', glad(P(o), true), sk, { sx: sg > 0 ? 1.8 : 1.2, sy: 0.8, hx: 0.6, hy: 0.4, rw: 0.8, lod: lg, in: inn, deel: 'oren' });
    }

    /* gezicht en schedel */
    const fd = glad(P(om.P), true);
    const inn = [];
    // oogkassen, voorhoofd, jukbeen, schaduw onder het jukbeen, kin
    inn.push(F(ellips(ex - G.oa - 0.4, G.oy - 1.2, 5.6, 3.8, H), sk.s, 0.26), F(ellips(ex + G.oa + 0.3, G.oy - 1.2, 5.8, 3.9, H), sk.s, 0.36));
    inn.push(F(ellips(-5.5, -17, 8.5, 4.4, H), sk.h, 0.42));
    inn.push(F(ellips(ex - G.oa - 2.6, G.oy + 5 + om.jby * 0.25, 3.2, 2.4, H), sk.h, 0.4));
    const jbd = pad(H).M(G.B - 0.6, om.jby + 3).Q(ex + G.oa + 3, G.oy + 6 + om.jby * 0.3, ex + G.oa + 1, G.oy + 11).Q(ex + G.oa + 4, G.oy + 13, om.wang - 1, G.oy + 15).Z().d;
    inn.push(F(jbd, sk.s, g.jukbeen === 'hoog' ? 0.5 : g.jukbeen === 'vlak' ? 0.2 : 0.34));
    inn.push(F(ellips(mx - 1.2, G.kinY - 4, 3.4, 2, H), sk.h, 0.3));
    // slapen en de kaaklijn rechts in de schaduw
    inn.push(F(pad(H).M(G.B * 0.95, -16).Q(G.B - 3, -6, G.B, -2).L(G.B + 2, -14).Z().d, sk.s, 0.3));
    // glans (puntjes op neusrug en voorhoofd, 35%)
    if (mid) inn.push(F(ellips(nx - 0.5, G.oy + 4.2, 0.7, 1.9, H), sk.gl, 0.38), F(ellips(-6.5, -19.6, 2.6, 1, H), sk.gl, 0.32));
    // blos: radiaal op lichte huid; op donkere huid een warme band langs de jukbeenschaduw (advies 03 §3.2)
    const blos = g.makeup.blos;
    if (blos !== 'uit' || stm.wang) {
      const sterk = blos === 'sterk' ? 0.34 : blos === 'zacht' ? 0.24 : 0.14;
      if (sk.L > 55) {
        const a = hp(ex - G.oa - 1.6, G.oy + 7), b = hp(ex + G.oa + 1.6, G.oy + 7);
        inn.push(RG(a[0], a[1], 5.2, sk.blos, sterk), RG(b[0], b[1], 5.2, sk.blos, sterk * 0.85));
      } else {
        inn.push(S(pad(H).M(ex + G.oa + 5, G.oy + 4).Q(ex + G.oa + 3, G.oy + 8.6, ex + G.oa - 1, G.oy + 9.6).d, sk.blos, 2.4, sterk));
        inn.push(S(pad(H).M(ex - G.oa - 5, G.oy + 4).Q(ex - G.oa - 3, G.oy + 8.6, ex - G.oa + 1, G.oy + 9.6).d, sk.blos, 2.4, sterk * 0.8));
      }
    }
    // leeftijd via vorm (stijlregel 9): dertiger neus-mondplooi, veertiger wallen, vijftiger zachtere kaak
    const ld = G.ld;
    const plooi = (sg) => pad(H).M(nx + sg * (G.nb + 1.6), G.ny - 1.2).Q(nx + sg * (G.nb + 3.8 + stm.hoek[sg < 0 ? 0 : 1] * 0.4), G.ny + 3, mx + sg * (G.mw * stm.breed + 1.2), G.my + 1.2).d;
    if (ld >= 1 || stm.wang) for (const sg of [-1, 1]) inn.push(S(plooi(sg), sk.s, laag ? 1.1 : 1, Math.min(0.75, (ld >= 2 ? 0.55 : 0.38) + (stm.wang ? 0.25 : 0)) * (sg > 0 ? 1.1 : 0.9)));
    if (ld >= 2) for (const sg of [-1, 1]) inn.push(F(pad(H).M(ex + sg * G.oa - 3.6, G.oy + 2.6).Q(ex + sg * G.oa, G.oy + 5.8, ex + sg * G.oa + 3.8, G.oy + 2.4).Q(ex + sg * G.oa, G.oy + 4, ex + sg * G.oa - 3.6, G.oy + 2.6).Z().d, sk.s, 0.5));
    if (ld >= 3) for (const sg of [-1, 1]) inn.push(F(pad(H).M(sg * (om.jx - 1), om.jy - 4).Q(sg * (om.jx - 0.5), om.jy + 3, sg * (om.kinW + 2.4), G.kinY - 3).L(sg * (om.kinW + 3), G.kinY - 7).Z().d, sk.s, sg > 0 ? 0.45 : 0.35));
    if (hoog && ld >= 2) inn.push(S(pad(H).M(-7, -15.5).Q(0, -16.6, 7, -15.5).d, sk.s, 0.6, 0.3));
    if (g.kin === 'gespleten') inn.push(S(pad(H).M(mx - 0.1, G.kinY - 3.6).L(mx, G.kinY - 1.2).d, sk.s, 0.9, 0.7));
    if (stm.frons) inn.push(S(pad(H).M(ex - 1.3, G.by - 1).L(ex - 0.6, G.by + 2.6).M(ex + 1.3, G.by - 1).L(ex + 0.8, G.by + 2.4).d, sk.s, laag ? 1 : 0.8, 0.75));
    // kenmerken op de huid, kleuren uit de eigen tint (advies 03 §3.2)
    for (const km of spec.kenmerken) {
      if (km.soort === 'sproeten') {
        const n = laag ? 6 : km.mate === 'veel' ? 26 : 16, r = laag ? 0.75 : 0.5;
        let dd = '';
        for (let i = 0; i < n; i++) {
          const sg = i % 2 ? 1 : -1, t = Math.floor(i / 2) / (n / 2);
          const x = ex + sg * (2.4 + t * 9 + ruis(i, 3) * 1.4), y = G.oy + 4 + Math.sin(t * 3.1) * 1.6 + ruis(i, 7) * 2.2;
          dd += ellips(x, y, r, r, H);
        }
        inn.push(F(dd, sk.d, 0.6));
      }
      if (km.soort === 'moedervlek') { const pl = { wang: [ex + 8.5, G.oy + 9], mondhoek: [mx + G.mw + 2, G.my - 1.6], kin: [mx - 2.5, G.kinY - 4] }[km.plek]; inn.push(F(ellips(pl[0], pl[1], 0.8, 0.8, H), sk.d, 0.9)); }
      if (km.soort === 'litteken') {
        const lc = sk.L > 55 ? mix(sk.b, '#f0c4b8', 0.5) : mix(sk.h, sk.b, 0.3);
        const lp = { wang: [[ex + 11, G.oy + 2], [ex + 7.5, G.oy + 11]], wenkbrauw: [[ex - G.oa - 2.2, G.by - 3], [ex - G.oa - 0.6, G.by + 3]],
          neusbrug: [[nx - 3, G.oy - 1], [nx + 3, G.oy + 2]], lip: [[mx + 2, G.my - 3], [mx + 3, G.my + 2]], kin: [[mx - 3, G.kinY - 5], [mx + 2, G.kinY - 3]] }[km.plek];
        if (lp) inn.push(S(pad(H).M(...lp[0]).L(...lp[1]).d, lc, 1.5, 0.95), S(pad(H).M(lp[0][0] + 0.7, lp[0][1] + 0.3).L(lp[1][0] + 0.7, lp[1][1] + 0.3).d, sk.d, 0.6, 0.6));
      }
    }
    V.vorm('hoofd', fd, sk, { sx: 5, sy: 1.6, hx: 1.6, hy: 1.4, rw: sk.L <= 42 ? 1.9 : 1.4, lod: lg, in: inn });

    /* baard (onder de mond) */
    baard(V, k, spec, G, T, stm);

    /* ogen */
    const lidM = stm.lid * (ld >= 3 ? 0.9 : 1);
    const oogB = 3.5 * (laag ? 1.12 : 1);
    const vormO = g.ogenVorm;
    const hT0 = { amandel: 1.75, rond: 2.35, smal: 1.15, hangend: 1.6, opgetrokken: 1.5 }[vormO];
    const hB0 = { amandel: 1.0, rond: 1.5, smal: 0.7, hangend: 1.1, opgetrokken: 0.85 }[vormO];
    const tilt = { hangend: -1.3, opgetrokken: 1.4 }[vormO] || 0.35;
    const wimp = g.makeup.wimpers, liner = g.makeup.liner, os = g.makeup.oogschaduw;
    for (const sg of [-1, 1]) {
      const kx = sg > 0 ? 1 - G.dx * 0.035 : 1, w = oogB * kx, x = ex + sg * G.oa * (sg > 0 ? 1 - G.dx * 0.02 : 1), y = G.oy;
      const hT = hT0 * lidM, hB = Math.max(0.3, hB0 - stm.onder * 0.4);
      const binnen = [x - sg * w, y + 0.35], buiten = [x + sg * w, y - tilt], top = [x - sg * 0.5, y - hT * 2], bod = [x + sg * 0.3, y + hB * 2];
      const witD = pad(H).M(...binnen).Q(...top, ...buiten).Q(...bod, ...binnen).Z().d;
      // oogschaduw (make-up) onder alles van het oog
      if (os) V.vlak('gezicht', pad(H).M(x - sg * w, y - 0.6).Q(x, y - hT * 2 - 4.4, x + sg * (w + 1.6), y - tilt - 1).Q(x, y - hT * 2 - 1.2, x - sg * w, y - 0.6).Z().d, os.c, 0.65);
      const ir = w * 0.5 * stm.iris * (laag ? 1.08 : 1), ixL = x + sg * 0.15 + G.dx * 0.3, iyL = y + 0.1 + (stm.lid < 0.5 ? 0.4 : 0);
      const [ix, iy] = hp(ixL, iyL);
      const ok = tonenVlak(g.oog.c);
      const ogin = [];
      if (lidM > 0.35) {
        ogin.push(F(ellips(ix, iy, ir, ir), ok.b));
        if (mid) ogin.push(F(ellips(ix + 0.25, iy + 0.45, ir * 0.62, ir * 0.62), ok.h, 0.5));
        ogin.push(S(ellips(ix, iy, ir, ir), ok.l, laag ? 0.5 : 0.45, 0.9));
        ogin.push(F(ellips(ix, iy, ir * 0.45, ir * 0.45), '#0c0a0c'));
        if (hoog || (mid && lg >= 1)) ogin.push(F(ellips(ix - ir * 0.38, iy - ir * 0.38, ir * 0.24, ir * 0.24), '#ffffff', 0.95));
      }
      // schaduw van het bovenlid op de oogbol
      ogin.push(S(pad(H).M(...binnen).Q(...top, ...buiten).d, sk.d, 2.4, 0.4));
      V.zet('gezicht', { t: 'v', d: witD, k: { b: sk.oogwit, h: sk.oogwit, s: mix(sk.oogwit, sk.s, 0.35), r: sk.oogwit, l: sk.wimper }, sx: 1.2, sy: 0.6, hx: 0, hy: 0, rw: 0, lw: 0, gl: false, in: ogin });
      // bovenlid als taps vlak: dikker aan de buitenkant (1,5× het onderlid)
      const dik = (wimp === 'natuurlijk' ? 0.85 : wimp === 'vol' ? 1.1 : 1.25) * (laag ? 1.3 : 1);
      const lidD = pad(H).M(...binnen).Q(...top, ...buiten).L(buiten[0] + sg * 0.5, buiten[1] - dik * 0.7).Q(top[0] + sg * 0.3, top[1] - dik * 1.6, binnen[0] + sg * 0.2, binnen[1] - 0.5).Z().d;
      V.vlak('gezicht', lidD, sk.wimper, 0.95);
      if (wimp !== 'natuurlijk' && mid) V.lijn('gezicht', pad(H).M(buiten[0], buiten[1] - 0.3).L(buiten[0] + sg * 1.6, buiten[1] - 1.5).M(x + sg * w * 0.45, y - hT * 1.75).L(x + sg * w * 0.62, y - hT * 1.75 - 1.4).d, sk.wimper, wimp === 'lang' ? 0.75 : 0.6, 0.95);
      if (liner) V.lijn('gezicht', pad(H).M(x + sg * w * 0.3, y - hT * 1.85).Q(buiten[0], buiten[1] - 0.4, buiten[0] + sg * (liner === 'vleugel' ? 2.8 : 1.2), buiten[1] - (liner === 'vleugel' ? 1.9 : 0.6)).d, '#140c0e', 1.05, 0.95);
      // ooglid: dubbele plooi, enkel ooglid of overhangend
      if (g.ooglid === 'dubbel' && lidM > 0.4 && mid) V.lijn('gezicht', pad(H).M(x - sg * w * 0.7, y - hT * 2 - 0.6).Q(x, y - hT * 2 - 2.5 - (stm.lid > 1 ? 0.8 : 0), x + sg * w * 0.95, y - tilt - 1.3).d, sk.s, 0.8, 0.85);
      else if (g.ooglid === 'overhangend') V.vlak('gezicht', pad(H).M(x - sg * w * 0.5, y - hT * 2 - 1.2).Q(x + sg * w * 0.5, y - hT * 2 - 1.8, x + sg * (w + 1), y - tilt - 0.1).Q(x + sg * w * 0.35, y - hT * 2 + 0.4, x - sg * w * 0.5, y - hT * 2 - 1.2).Z().d, sk.s, 0.75);
      // onderlid
      if (mid || stm.onder > 0.8) V.lijn('gezicht', pad(H).M(x - sg * w * 0.6, y + hB * 1.5).Q(x, y + hB * 2 + 0.5, x + sg * w * 0.75, y + hB * 1.35 - tilt * 0.3).d, sk.s, laag ? 0.8 : 0.6, ld >= 2 || stm.onder > 0.8 ? 0.85 : 0.5);
      if (stm.lid < 0.35) V.lijn('gezicht', pad(H).M(...binnen).Q(x, y + 1.2, ...buiten).d, sk.wimper, 1.1, 0.95);   // dichtgeknepen
    }
    // zweetdruppel bij gespannen
    if (stm.zweet && lg >= 1) {
      const zx = -G.B + 2.2, zy = -9;
      V.zet('gezicht', { t: 'v', d: pad(H).M(zx, zy - 3).Q(zx + 1.8, zy, zx + 1.4, zy + 1.4).Q(zx, zy + 2.6, zx - 1.4, zy + 1.4).Q(zx - 1.8, zy, zx, zy - 3).Z().d, k: tonenVlak('#cfe6f5'), sx: 0.6, sy: 0.4, hx: 0.4, hy: 0.3, rw: 0.3, lw: 1, gl: false, in: [F(ellips(...hp(zx - 0.5, zy + 0.4), 0.4, 0.7), '#ffffff', 0.9)] });
    }

    /* wenkbrauwen: taps vlak, kleur uit het haar, kleine asymmetrie */
    const hk = spec.haar.kleur, hL = L_van(hk.b);
    const bc = hL > 0.62 ? mix(hk.b, '#3a2a20', 0.5) : hL < 0.3 ? mix(hk.b, sk.b, 0.06) : mix(hk.b, '#1c140e', 0.25);
    const wv = g.wenkbrauw, bwS = G.bw * (laag ? 1.4 : 1);
    const boog = { recht: 0.6, boog: 1.9, hoekig: 1.7, rond: 2.1, borstelig: 0.9, getekend: 2.4 }[wv];
    for (const sg of [-1, 1]) {
      const x = ex + sg * G.oa, y = G.by - (sg > 0 ? 0.5 : 0);
      const ib = stm.bi * vg * 0.9, ob = stm.bo * vg * 0.9;
      // middenlijn: kop (binnen) laag en stomp, boog op ±60%, staart dun en iets lager dan de kop
      const xi = x - sg * 3.9, xo = x + sg * (5.4 + (wv === 'getekend' ? 0.6 : 0)), yi = y + 0.5 - ib, yo = y + 1.1 - ob;
      const tpx = wv === 'hoekig' ? 0.66 : 0.6;
      const mlijn = [[xi, yi], [lerp(xi, xo, 0.3), lerp(yi, yo, 0.3) - boog * 0.62], [lerp(xi, xo, tpx), lerp(yi, yo, tpx) - boog], [xo, yo]];
      const dk = [bwS * 0.95, bwS, bwS * 0.82, bwS * 0.28];
      const scherp = wv === 'hoekig' ? 1 : 0;
      const boven = mlijn.map(([px, py], i) => [px, py - dk[i] * 0.55, i === 2 ? scherp : 0]);
      const onder = mlijn.map(([px, py], i) => [px + (i === 3 ? sg * 0.3 : 0), py + dk[i] * 0.45]).reverse();
      const bd = glad(P(boven.concat(onder)), true);
      V.vlak('gezicht', bd, bc, 0.94);
      if (wv === 'borstelig' && mid) V.lijn('gezicht', glad(P(boven.slice(0, 3)), false), bc, 0.8, 0.6, null, { dash: [0.6, 0.7] });
    }

    /* neus: licht op de rug, schaduwvlak rechts, vleugels, slagschaduw */
    const ny = G.ny, nb = G.nb * (stm.neus ? 1.12 : 1);
    const haak = g.neus === 'haak';
    V.vlak('gezicht', pad(H).M(nx + 0.9, G.oy - 2.6).Q(nx + 1.8 + (haak ? 1.1 : 0), ny - 7, nx + nb * 0.7, ny - 2.6).Q(nx + nb + 0.8, ny - 1.4, nx + nb + 0.4, ny - 0.2).L(nx + 0.8, ny - 1.6).Q(nx + 0.2, ny - 7, nx - 0.1, G.oy - 2).Z().d, sk.s, 0.4);
    if (mid) V.lijn('gezicht', pad(H).M(nx - 0.8, G.oy - 2.8).Q(nx - 1.2 + (haak ? 0.7 : 0), ny - 7, nx - 0.9, ny - 4.6).d, sk.h, 1.1, 0.5);
    V.vlak('gezicht', ellips(...hp(nx - 0.5, ny - 2.4), 1.2, 1, ), sk.h, 0.45);
    if (haak) V.lijn('gezicht', pad(H).M(nx + 0.6, G.oy + 1.4).Q(nx + 1.8, G.oy + 4, nx + 1, ny - 3.4).d, sk.l, 0.8, 0.55);
    // onderkant: vleugels, neusgaten, tussenschot
    const nbd = pad(H).M(nx - nb, ny - 2.2).Q(nx - nb - 0.8, ny + 0.4, nx - nb + 1.4, ny + 0.5).Q(nx - 0.9, ny + 0.2, nx, ny + 0.9).Q(nx + 0.9, ny + 0.2, nx + nb - 1.4, ny + 0.5).Q(nx + nb + 0.8, ny + 0.4, nx + nb, ny - 2.2).d;
    V.lijn('gezicht', nbd, sk.l, laag ? 1.1 : 0.9, laag ? 0.75 : 0.8);
    if (mid) V.vlak('gezicht', ellips(...hp(nx - nb * 0.45, ny), nb * 0.26, 0.55) + ellips(...hp(nx + nb * 0.45, ny), nb * 0.24, 0.5), sk.d, 0.65);
    V.vlak('gezicht', pad(H).M(nx - 0.4, ny + 1.1).Q(nx + nb * 0.6, ny + 3.2, nx + nb + 1.6, ny + 1).Q(nx + nb * 0.4, ny + 1.6, nx - 0.4, ny + 1.1).Z().d, sk.s, 0.45);
    if (mid) for (const sg of [-1, 1]) V.lijn('gezicht', pad(H).M(nx + sg * (nb - 0.4), ny - 3.4).Q(nx + sg * (nb + 0.6), ny - 2.2, nx + sg * (nb - 0.1), ny - 0.6).d, sg > 0 ? sk.d : sk.s, 0.7, 0.6);

    /* mond */
    mond(V, k, spec, G, sk, stm, mx, vg);

    /* haar en hoofdbedekking */
    haar(V, k, spec, G, T);
    if (hb) hoofddoek(V, k, spec, G, T, hb);
  }

  // Mond uit één geometrie: mondlijn (bovenste binnenrand) en onderste binnenrand als kwadratische bogen door de hoeken,
  // lippen als banden erboven en eronder, de opening (met tanden) ertussen. Werkt voor dicht en open.
  function mond(V, k, spec, G, sk, stm, mx, vg) {
    const g = spec.gezicht, H = k.H, lg = V.lodG, mid = lg >= 1, hoog = lg >= 2;
    const lipC = g.lip.c, lipF = G.lip * (stm.dun || 1);
    const mw = G.mw * stm.breed * (lg === 0 ? 1.12 : 1);
    const hl = stm.hoek[0] * vg, hr = stm.hoek[1] * vg + (g.mond === 'scheef' ? 0.9 : 0);
    const my = G.my, open = stm.open * vg, lach = Math.max(0, (hl + hr) / 2);
    const L = [mx - mw, my - hl], R = [mx + mw, my - hr];
    const boog = (midY) => { const c = 2 * midY - (L[1] + R[1]) / 2; return (t) => [(1 - t) * (1 - t) * L[0] + 2 * (1 - t) * t * mx + t * t * R[0], (1 - t) * (1 - t) * L[1] + 2 * (1 - t) * t * c + t * t * R[1]]; };
    const B = boog(my), D = boog(my + open * 1.55);
    const TS = [0, 0.12, 0.3, 0.42, 0.5, 0.58, 0.7, 0.88, 1];
    const rondje = (t) => Math.pow(Math.sin(Math.PI * t), 0.75);
    // bovenlip met cupidoboog; bij een lach dunner (uitgerekt)
    const dikB = 2.0 * lipF * (1 - Math.min(0.35, lach * 0.1));
    const boven = TS.map((t) => { const [x, y] = B(t); const dip = Math.abs(t - 0.5) < 0.01 ? 0.55 * lipF : 0; return [x, y - dikB * rondje(t) + dip]; });
    const onderB = TS.map((t) => { const [x, y] = D(t); return [x + (t - 0.5) * -0.6, y + 2.5 * lipF * Math.pow(Math.sin(Math.PI * t), 0.9)]; });
    const lijnB = TS.map(B), lijnD = TS.map(D);
    const HP = (pts) => pts.map(([x, y]) => H(x, y));
    const bovenD = glad(HP(boven), false) + 'L' + pt(H(...R)) + glad(HP(lijnB.slice().reverse()), false).replace(/^M/, 'L') + 'Z';
    const onderD = glad(HP(lijnD), false) + glad(HP(onderB.slice().reverse()), false).replace(/^M/, 'L') + 'Z';
    const ot = tonenVlak(lipC);
    // onderlip
    V.zet('mond', { t: 'v', d: onderD, k: ot, sx: 1, sy: 0.8, hx: 0.3, hy: 0.4, rw: 0, lw: 0, gl: false,
      in: [F(ellips(...H(mx - 1.4, D(0.45)[1] + 1.25 * lipF), Math.min(2, mw * 0.35), 0.5), '#ffffff', hoog ? 0.3 : 0.22)] });
    if (open > 0.25) {
      const tand = mix('#f4efe8', sk.b, 0.08), tin = [];
      const th = Math.min(open * 1.55 * 0.55, 1.9);
      const bandOnder = (f, h) => glad(HP(TS.map(f)), false) + glad(HP(TS.map((t) => { const [x, y] = f(t); return [x, y + h * rondje(t) + h * 0.3]; }).reverse()), false).replace(/^M/, 'L') + 'Z';
      if (stm.tanden === 2) {
        tin.push(F(glad(HP(lijnB), false) + glad(HP(lijnD.slice().reverse()), false).replace(/^M/, 'L') + 'Z', tand));
        tin.push(S(glad(HP(TS.map((t) => { const a = B(t), b = D(t); return [a[0], (a[1] + b[1]) / 2]; })), false), mix(tand, '#4a2a2a', 0.5), 0.45, 0.85));
        if (mid) { let s = ''; for (let i = 1; i < 6; i++) { const a = B(i / 6), b = D(i / 6); s += pad(H).M(a[0], a[1]).L(b[0], b[1]).d; } tin.push(S(s, mix(tand, '#4a2a2a', 0.35), 0.3, 0.6)); }
      } else {
        if (stm.tanden === 1 || stm.tanden === 3) tin.push(F(bandOnder(B, th), tand));
        if (stm.tanden === 3) tin.push(F(glad(HP(TS.map(D)), false) + glad(HP(TS.map((t) => { const [x, y] = D(t); return [x, y - th * 0.8 * rondje(t) - 0.3]; }).reverse()), false).replace(/^M/, 'L') + 'Z', mix(tand, sk.s, 0.12)));
        if (open > 1.5) tin.push(F(ellips(...H(mx + 0.3, D(0.5)[1] - 0.2), mw * 0.42, open * 0.32), '#a2464a', 0.75));   // tong
      }
      const binnenD = glad(HP(lijnB), false) + glad(HP(lijnD.slice().reverse()), false).replace(/^M/, 'L') + 'Z';
      V.zet('mond', { t: 'v', d: binnenD, k: { b: '#3a1418', h: '#3a1418', s: '#2a0c10', r: '#3a1418', l: mix(sk.lijn, '#1c0c0c', 0.3) }, sx: 0.5, sy: 0.6, hx: 0, hy: 0, rw: 0, lw: 0.9, gl: false, in: tin });
    }
    // bovenlip (in de schaduw: licht komt van boven), dan de mondlijn
    V.zet('mond', { t: 'v', d: bovenD, k: tonenVlak(mix(lipC, sk.s, 0.32)), sx: 0.7, sy: 0.3, hx: 0, hy: 0, rw: 0, lw: 0, gl: false });
    if (open <= 0.25) V.lijn('mond', glad(HP([[L[0] - 0.4, L[1] + 0.1]].concat(lijnB.slice(1, -1), [[R[0] + 0.4, R[1] + 0.1]])), false), mix(sk.lijn, lipC, 0.2), lg === 0 ? 1.1 : 0.8, 0.9);
    // mondhoeken (kuiltjes) en schaduw onder de onderlip
    if (mid) V.lijn('mond', pad(H).M(L[0] - 0.2, L[1] - 1).Q(L[0] - 1.1, L[1] - 0.2, L[0] - 0.5, L[1] + 0.6).M(R[0] + 0.2, R[1] - 1).Q(R[0] + 1.1, R[1] - 0.2, R[0] + 0.5, R[1] + 0.6).d, sk.s, 0.7, 0.4 + lach * 0.1);
    V.vlak('mond', ellips(...H(mx + 0.6, D(0.5)[1] + 2.5 * lipF + 1.5), 3, 0.9), sk.s, 0.3);
  }

  /* ---------------------------------------------------------------- baard ---- */
  function baard(V, k, spec, G, T, stm) {
    const t = spec.haar.baard; if (t === 'geen') return;
    const H = k.H, lg = V.lodG, bk = tonenHaar(spec.haar.baardKleur), sk = T.huid, tex = spec.haar.textuur;
    const mx = G.dx * 1.05, my = G.my, B = G.B, om = gezichtOmtrek(G, spec.gezicht);
    if (t === 'stoppels-licht' || t === 'stoppels-zwaar') {
      const zw = t === 'stoppels-zwaar';
      const d = pad(H).M(-B + 0.6, 0).Q(-om.jx - 0.6, om.jy + 2, -om.kinW, G.kinY - 1.2).Q(mx, G.kinY + 1.4, om.kinW, G.kinY - 1.2).Q(om.jx + 0.6, om.jy + 2, B - 0.6, 0)
        .Q(B - 3.4, G.ny + 1, mx + G.mw + 3.8, my - 3.4).Q(mx, my - 5.4, mx - G.mw - 3.8, my - 3.4).Q(-B + 3.4, G.ny + 1, -B + 0.6, 0).Z().d;
      V.vlak('baard', d, mix(sk.b, bk.b, 0.6), zw ? 0.38 : 0.2);
      if (lg >= 1) {
        let dd = ''; const n = zw ? 150 : 90;
        for (let i = 0; i < n; i++) {
          const u = ruis(i, 11) * 2 - 1, v = ruis(i, 23);
          const x = u * (B - 1.5) * (1 - v * 0.45), y = lerp(G.ny - 1, G.kinY - 1, v) + (Math.abs(u) < 0.45 && v < 0.35 ? 0 : 0);
          if (Math.abs(x - mx) < G.mw + 0.6 && y > my - 2.4 && y < my + 2.8) continue;
          if (Math.abs(x) > B - 1 - Math.max(0, (y - om.jy) * 0.9)) continue;
          dd += ellips(x, y, 0.26, 0.26, H);
        }
        V.vlak('baard', dd, bk.b, zw ? 0.75 : 0.55);
      }
      return;
    }
    const rand = (pts) => textuurRand(pts, tex, 5, true);
    const snorD = pad(H).M(mx - G.mw - 1.4, my + 0.4).Q(mx - G.mw, my - 3.6, mx - 1.2, my - 3.2).Q(mx, my - 2.6, mx + 1.2, my - 3.2).Q(mx + G.mw, my - 3.6, mx + G.mw + 1.4, my + 0.4)
      .Q(mx + G.mw * 0.6, my - 1.4, mx, my - 1.6).Q(mx - G.mw * 0.6, my - 1.4, mx - G.mw - 1.4, my + 0.4).Z().d;
    const bopt = { sx: 1.6, sy: 0.9, hx: 0.8, hy: 0.6, rw: 0.8, lod: lg };
    const glans = (d) => (tex === 'steil' || tex === 'golvend') && lg >= 1 ? [S(d, bk.h, 0.8, 0.45)] : [F(ellips(...H(mx - 3, G.kinY - 2), 3, 1.6), bk.h, 0.25)];
    if (t === 'snor' || t === 'potloodsnor') {
      V.vorm('baard', snorD, bk, Object.assign({ in: [S(pad(H).M(mx - G.mw + 0.6, my - 2.6).Q(mx - 2, my - 3.2, mx - 0.8, my - 2.6).d, bk.h, 0.6, 0.5)] }, bopt));
      return;
    }
    if (t === 'kaakbaard' || t === 'kortebaard' || t === 'volle-baard') {
      const vol = t === 'volle-baard' ? 4 : t === 'kortebaard' ? 1.8 : 1.2;
      // buitenrand langs de kaak (iets buiten de omtrek), binnenrand langs wang en onder de mond
      const buiten = [[-B + 0.4, 2.5], [-om.wang - 0.4, 7], [-om.jx - 0.9 - vol * 0.3, om.jy + 1], [-om.kinW - 1, G.kinY + vol * 0.5], [mx, G.kinY + vol], [om.kinW + 1, G.kinY + vol * 0.5], [om.jx + 0.9 + vol * 0.3, om.jy + 1], [om.wang + 0.4, 7], [B - 0.4, 2.5]];
      const kaakAlleen = t === 'kaakbaard';
      const binnenR = kaakAlleen
        ? [[B - 3, -1], [om.jx - 3.4, om.jy - 2], [om.kinW - 1.6, G.kinY - 5.6], [mx, G.kinY - 4.2], [-om.kinW + 1.6, G.kinY - 5.6], [-om.jx + 3.4, om.jy - 2], [-B + 3, -1]]
        : [[B - 2.4, 2.8], [B - 4.6, G.ny + 1.5], [mx + G.mw + 2.6, my - 0.6], [mx + G.mw + 0.6, my + 2.6], [mx, my + 3.4 + G.lip * 2], [mx - G.mw - 0.6, my + 2.6], [mx - G.mw - 2.6, my - 0.6], [-B + 4.6, G.ny + 1.5], [-B + 2.4, 2.8]];
      const ruw = rand(buiten);
      const d = glad(ruw.map(([x, y]) => H(x, y)).concat(binnenR.map(([x, y]) => H(x, y))), true, 0.9);
      const strepen = [];
      if (lg >= 1) {
        let s = '';
        for (let i = 0; i < 9; i++) { const u = (i / 8) * 2 - 1, x = u * (om.jx - 2), y = lerp(om.jy, G.kinY, 1 - Math.abs(u)) - 1; s += pad(H).M(x, y - 3).Q(x + u * 1.2, y, x + u * 0.6, y + 2.4).d; }
        strepen.push(S(s, tex === 'kroes' || tex === 'krullend' ? bk.d : bk.s, 0.55, 0.3));
      }
      V.vorm('baard', d, bk, Object.assign({ sx: 2.4, sy: 1.4, in: strepen.concat(glans(pad(H).M(-om.jx + 2, om.jy).Q(-om.kinW, G.kinY, mx - 2, G.kinY - 0.6).d)), lijnD: glad(ruw.map(([x, y]) => H(x, y)), false, 0.9) }, bopt));
      if (!kaakAlleen) V.vorm('baard', snorD, bk, Object.assign({ in: [S(pad(H).M(mx - G.mw + 0.6, my - 2.6).Q(mx - 2, my - 3.2, mx - 0.8, my - 2.6).d, bk.h, 0.6, 0.45)] }, bopt));
      return;
    }
    if (t === 'sik' || t === 'kinbaardje' || t === 'hoefijzer') {
      const sik = pad(H).M(mx - 3.8, my + 3 + G.lip).Q(mx, my + 2 + G.lip, mx + 3.8, my + 3 + G.lip).L(mx + 3, G.kinY + 1.6).Q(mx, G.kinY + 3, mx - 3, G.kinY + 1.6).Z().d;
      V.vorm('baard', sik, bk, bopt);
      if (t !== 'kinbaardje') V.vorm('baard', snorD, bk, bopt);
      return;
    }
    // lange baard en overige: als volle baard
    V.vorm('baard', pad(H).M(-B + 0.4, 0).Q(-om.jx - 2, om.jy + 6, mx, G.kinY + 12).Q(om.jx + 2, om.jy + 6, B - 0.4, 0).L(B - 3, 0).Q(mx + G.mw + 3, my, mx, my + 3).Q(mx - G.mw - 3, my, -B + 3, 0).Z().d, bk, bopt);
    V.vorm('baard', snorD, bk, bopt);
  }

  /* ---------------------------------------------------------------- haar ---- */
  // Rand met textuur (advies 03 §3.3): steil glad, golvend golf, krullend schulpen, kroes fijne onregelmatige schulpen.
  // Werkt op een open lijn in lokale hoofdeenheden; de bulten wijzen weg van het hoofdmidden.
  function textuurRand(pts, tex, zaad, open) {
    if (tex === 'steil') return pts;
    const stap = tex === 'golvend' ? 5 : tex === 'krullend' ? 3.1 : 2.0, amp = tex === 'golvend' ? 0.7 : tex === 'krullend' ? 1.25 : 0.85;
    const uit = [];
    let teller = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / stap));
      for (let j = 0; j < n; j++) {
        const t = j / n, x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t);
        const cxn = x, cyn = y + 6, ln = Math.hypot(cxn, cyn) || 1;
        const f = tex === 'golvend' ? Math.sin(teller * 1.7) : (teller % 2 ? 1 : -0.35) * (tex === 'kroes' ? 0.6 + ruis(teller, zaad) * 0.8 : 1);
        uit.push([x + cxn / ln * amp * f, y + cyn / ln * amp * f]);
        teller++;
      }
    }
    uit.push(pts[pts.length - 1]);
    return uit;
  }
  const HAAR_LAGEN = { voor: 'haar-voor', achter: 'haar-achter' };

  function haar(V, k, spec, G, T) {
    const h = spec.haar, kap = h.kapsel, tex = h.textuur, H = k.H, lg = V.lodG, mid = lg >= 1, hoog = lg >= 2;
    const ht = tonenHaar(h.kleur), sk = T.huid, B = G.B;
    const vol = { steil: 1, golvend: 1.05, krullend: 1.15, kroes: 1.25 }[tex];
    const zaad = hash(spec.persoon) % 97;
    const HP = (pts) => pts.map(([x, y, s]) => { const q = H(x, y); if (s) q.push(1); return q; });
    const glansband = (y0, br) => ((tex === 'steil' || tex === 'golvend') && lg >= 1
      ? [S(pad(H).M(-B * br, y0 + 4).Q(-B * 0.2, y0 - 1.5, B * 0.55 * br, y0 + 1.4).d, ht.gl, 2.6 * (lg >= 2 ? 1.2 : 1), 0.45), S(pad(H).M(-B * br * 0.8, y0 + 5).Q(-B * 0.2, y0 + 0.2, B * 0.4 * br, y0 + 2.6).d, ht.h, 1.2, 0.35)]
      : [F(ellips(-B * 0.3, y0 + 1, B * 0.55, 3.6, H), ht.h, 0.32)]);
    // Strengen, golven, krullen of korrel binnen een vlak (lijnen in één pad: één opdracht)
    function textuur(gebied, n, zaad2) {
      if (lg === 0) return [];
      const [x0, y0, x1, y1] = gebied; let a = '', b = '';
      for (let i = 0; i < n; i++) {
        const x = lerp(x0, x1, ruis(i, zaad2)), y = lerp(y0, y1, ruis(i + 50, zaad2));
        if (tex === 'steil') a += pad(H).M(x, y).Q(x + 1.2, y + 4, x + 0.6, y + 8).d;
        else if (tex === 'golvend') a += pad(H).M(x, y).Q(x + 1.6, y + 2, x, y + 4).Q(x - 1.6, y + 6, x, y + 8).d;
        else if (tex === 'krullend') { const r = 1.2 + ruis(i, 9) * 0.6; a += pad(H).M(x - r, y).Q(x - r, y - r * 1.3, x, y - r).Q(x + r * 1.1, y - r * 0.6, x + r * 0.5, y + r * 0.5).d; }
        else { const r = 0.7 + ruis(i, 9) * 0.4; a += pad(H).M(x - r, y).Q(x, y - r * 1.4, x + r, y).d; if (i % 3 === 0) b += ellips(x + 0.8, y + 1, 0.35, 0.35, H); }
      }
      const uit = [S(a, i2kl(), tex === 'kroes' ? 0.5 : 0.7, tex === 'kroes' ? 0.55 : 0.5)];
      if (b && hoog) uit.push(F(b, ht.h, 0.5));
      return uit;
    }
    function i2kl() { return tex === 'kroes' || tex === 'krullend' ? ht.d : ht.s; }
    function lichteRand(d) { return [S(d, ht.b, 2.2, 0.35), S(verschuif(d, 0, 1.4), sk.s, 2.4, 0.22)]; }
    // Haarlijn (zonder lijn: zachte overgang van haar naar huidschaduw, advies 03 §3.3) en de buitenrand met omtrek.
    function kapVorm(buiten, haarlijn, inn, laag, opt) {
      const bt = textuurRand(buiten, tex, zaad);
      const all = HP(bt).concat(HP(haarlijn));
      const d = glad(all, true, 0.85);
      const lijnD = glad(HP(bt), false, 0.85);
      if (laag === 'haar-voor' && haarlijn.length > 2) {
        const hl = glad(HP(haarlijn), false, 0.85);
        V.lijn('hoofd', verschuif(hl, 0, 0.8), sk.s, 2.6, 0.24);
      }
      return V.vorm(laag || 'haar-voor', d, ht, Object.assign({ sx: 4, sy: 1.6, hx: 1.4, hy: 1, rw: 1.3, lod: lg, lijnD, in: inn.concat(laag === 'haar-voor' ? [] : []) }, opt || {}));
    }
    const schedel = (tk, top) => [[-B - 0.4 - tk * 0.4, -1], [-B - 0.5 - tk * 0.7, -10], [-B * 0.86 - tk, -20], [-B * 0.45 - tk * 0.5, -25.6 - tk * 0.8], [0, -26.6 - (top != null ? top : tk)], [B * 0.45 + tk * 0.5, -25.6 - tk * 0.8], [B * 0.86 + tk, -20], [B + 0.5 + tk * 0.7, -10], [B + 0.4 + tk * 0.4, -1]];
    const haarlijnStd = (inham, y0) => [[B - 0.6, 0.5], [B - 1.4, -6], [B - 2.6 - inham, -11.2], [B * 0.45, -14.8 - (y0 || 0) + inham * 0.4], [0, -15.6 - (y0 || 0)], [-B * 0.45, -14.8 - (y0 || 0) + inham * 0.4], [-B + 2.6 + inham, -11.2], [-B + 1.4, -6], [-B + 0.6, 0.5]];
    const inham = k.fig === 'm' && G.ld >= 2 ? 1.4 : 0;

    if (kap === 'kaal') {
      V.vlak('haar-voor', ellips(...H(-5.4, -21.5), 5.2, 2.4), sk.gl, 0.42);
      V.vlak('haar-voor', ellips(...H(-3.4, -23), 1.8, 0.8), '#ffffff', 0.35);
      if (lg >= 1) V.lijn('haar-voor', pad(H).M(-B + 1, -6).Q(-B + 0.6, -14, -B + 3, -18).d, sk.h, 1.2, 0.4);
      return;
    }
    if (kap === 'millimeter' || kap === 'kalend') {
      V.vlak('haar-voor', glad(HP(schedel(0.3).concat(haarlijnStd(kap === 'kalend' ? 3 : inham).reverse().reverse())), true), mix(sk.b, ht.b, 0.62), 0.9);
      return;
    }
    if (kap === 'fade') {
      // zijkant verloopt naar huid (twee banden), bovenop het eigenlijke haar; kroes met een scherpe lijn (line-up)
      // geschoren kap van haarlijn tot kruin in een mengtint, boven de oren donkerder (het verloop naar de huid)
      V.vlak('haar-voor', glad(HP(schedel(0.3).concat(haarlijnStd(inham, 0.6))), true, 0.85), mix(sk.b, ht.b, 0.42), 0.92);
      V.vlak('haar-voor', glad(HP(schedel(0.4).filter((p) => p[1] < -8).concat([[B + 0.6, -8], [B - 2.2, -8], [0, -17.5], [-B + 2.2, -8], [-B - 0.6, -8]])), true, 0.85), mix(sk.b, ht.b, 0.72), 0.9);
      const tk = tex === 'kroes' ? 3.4 : tex === 'krullend' ? 3 : 2.4;
      const buiten = [[-B + 0.4, -10], [-B - 0.2, -17], [-B * 0.8 - 0.4, -24.2 - tk * 0.4], [-B * 0.35, -26.6 - tk], [0, -26.9 - tk], [B * 0.35, -26.6 - tk], [B * 0.8 + 0.4, -24.2 - tk * 0.4], [B + 0.2, -17], [B - 0.4, -10]];
      const lijn = tex === 'kroes' ? [[B - 1.8, -10.5, 1], [B - 3.4, -15.4, 1], [0, -16.6], [-B + 3.4, -15.4, 1], [-B + 1.8, -10.5, 1]] : [[B - 1.4, -11], [B - 3.4, -14.6], [0, -16.4], [-B + 3.4, -14.6], [-B + 1.4, -11]];
      kapVorm(buiten, lijn, textuur([-B + 2, -27, B - 2, -17], tex === 'kroes' ? 40 : 14, zaad).concat(glansband(-24, 0.7)), 'haar-voor', { sx: 3, sy: 1.2 });
      if (tex === 'kroes' && lg >= 1) V.lijn('haar-voor', glad(HP(lijn), false), ht.d, 0.5, 0.6);
      return;
    }
    if (kap === 'kort-klassiek' || kap === 'zijscheiding' || kap === 'undercut') {
      const tk = 2.6 * vol, part = -5.5;
      const buiten = [[-B - 0.2, -2], [-B - 0.8, -10], [-B * 0.88 - 1.6, -19.5], [-B * 0.5 - 1, -26 - tk], [part, -27.2 - tk], [B * 0.3, -27.8 - tk], [B * 0.8 + 1.4, -24 - tk * 0.6], [B + 1.2, -15], [B + 0.7, -5], [B + 0.2, -1]];
      const lijn = [[B - 0.8, 0], [B - 1.6, -6], [B - 2.6 - inham, -11.4], [B * 0.62, -13.2], [B * 0.25, -14.2], [part + 1, -16.2], [-B * 0.55, -14.8], [-B + 2.6 + inham, -11.4], [-B + 1.4, -6], [-B + 0.6, -0.5]];
      let st = '';
      if (lg >= 1) for (let i = 0; i < 6; i++) { const x0 = part + 1 + i * 0.6, y0 = -26 + i * 1.8; st += pad(H).M(x0, y0 - tk * 0.4).Q(B * 0.35 + i, y0 - 2 + i * 0.4, B * 0.8 + i * 0.3, y0 + 7 + i * 0.8).d; }
      const inn = [S(st, ht.s, 0.7, 0.6)].concat(glansband(-23, 0.75));
      if (lg >= 1) inn.push(S(pad(H).M(part, -27.6 - tk).Q(part + 0.4, -22, part + 1, -16.4).d, mix(sk.s, ht.d, 0.4), 0.8, 0.8));   // scheiding (huid)
      if (lg >= 1) inn.push(S(pad(H).M(part - 1, -26 - tk).Q(-B * 0.6, -22, -B + 1.8, -13).d, ht.s, 0.7, 0.55));
      kapVorm(buiten, lijn, inn, 'haar-voor');
      return;
    }
    if (kap === 'krullen-kort' || kap === 'kort-natuurlijk' || kap === 'afro' || kap === 'afro-fade') {
      const groot = kap === 'afro' ? 1 : kap === 'afro-fade' ? 0.7 : 0.3;
      const tk = 2.6 + groot * 7 * vol, zij = 1 + groot * 5;
      if (kap === 'afro-fade') V.vlak('haar-voor', glad(HP([[-B - 0.5, -2], [-B - 0.6, -12], [B + 0.6, -12], [B + 0.5, -2], [B - 1, 0], [-B + 1, 0]]), true), mix(sk.b, ht.b, 0.55), 0.8);
      const buiten = [[-B - zij * 0.4, -4], [-B - zij, -14], [-B * 0.9 - zij, -22 - tk * 0.3], [-B * 0.5 - zij * 0.6, -26 - tk * 0.85], [0, -26.6 - tk], [B * 0.5 + zij * 0.6, -26 - tk * 0.85], [B * 0.9 + zij, -22 - tk * 0.3], [B + zij, -14], [B + zij * 0.4, -4]];
      kapVorm(buiten, haarlijnStd(0, 0.6), textuur([-B - zij + 2, -26 - tk, B + zij - 2, -13], 30 + groot * 30, zaad).concat(glansband(-25 - tk * 0.5, 0.8)), 'haar-voor');
      return;
    }
    if (kap === 'knot' || kap === 'paardenstaart') {
      const inn = [];
      if (lg >= 1) { let s = ''; for (let i = -3; i <= 3; i++) s += pad(H).M(i * 4.4, -14.5).Q(i * 3.2, -22, i * 1.2, -27).d; inn.push(S(s, ht.s, 0.7, 0.55)); }
      kapVorm(schedel(1.3 * vol), haarlijnStd(0), inn.concat(glansband(-22, 0.7)), 'haar-voor', { sx: 3.2 });
      if (kap === 'knot') {
        const r = 6.2 * vol, kx = 1.2, ky = -27.6 - 1.3 * vol - r * 0.55;
        const pts = []; for (let i = 0; i < 18; i++) { const a = Math.PI * 2 * i / 18; pts.push([kx + Math.cos(a) * r, ky + Math.sin(a) * r * 0.85]); }
        const rnd = textuurRand(pts.concat([pts[0]]), tex, zaad + 3).slice(0, -1);
        V.vorm('haar-voor', glad(HP(rnd), true, 0.85), ht, { sx: 2.6, sy: 1.4, hx: 1, hy: 0.8, rw: 1, lod: lg, in: [S(pad(H).M(kx - r * 0.6, ky - 1).Q(kx, ky - r * 0.9, kx + r * 0.6, ky - 0.6).d, tex === 'steil' || tex === 'golvend' ? ht.gl : ht.h, 1.1, 0.5)].concat(textuur([kx - r + 1, ky - r * 0.7, kx + r - 1, ky + r * 0.6], 10, zaad + 1)) });
        V.vorm('haar-voor', glad(HP([[kx - r * 0.75, ky + r * 0.6], [kx, ky + r * 0.95], [kx + r * 0.75, ky + r * 0.6], [kx + r * 0.5, ky + r * 1.25], [kx - r * 0.5, ky + r * 1.25]]), true), ht, { sx: 1, sy: 0.6, hx: 0.4, hy: 0.3, rw: 0.5, lod: lg, lw: 1 });
      }
      return;
    }
    if (kap === 'halflang-los' || kap === 'bob' || kap === 'lang-los') {
      const bob = kap === 'bob', lang = kap === 'lang-los';
      const tot = bob ? 16 : lang ? 52 : 22, br = (bob ? 4.4 : 4.4) * vol + (tex === 'kroes' ? 3 : tex === 'krullend' ? 1.5 : 0);
      // achterlaag: volume om het hoofd tot de kaak (geen gordijnrand: losse punten)
      const pts = [[0, -27.6 - br * 0.55], [B * 0.62 + br * 0.6, -25 - br * 0.4], [B + br, -14], [B + br * 1.05, 0], [B + br * (bob ? 0.8 : 1.05), tot - 6]];
      const eind = [];
      const n = bob ? 4 : 7;
      for (let i = 0; i <= n; i++) {
        const t = i / n, x = lerp(B + br * (bob ? 0.6 : 0.95), -B - br * (bob ? 0.6 : 0.95), t);
        const y = tot + (bob ? (Math.abs(t - 0.5) * -2) : ((i % 2) ? -3.2 : 0.6) - ruis(i, zaad) * 2) ;
        eind.push([x, y]);
      }
      const achter = textuurRand(pts.concat(eind.slice(0, 1)), tex, zaad).concat(eind.slice(1), textuurRand([[-B - br * (bob ? 0.8 : 1.05), tot - 6], [-B - br * 1.05, 0], [-B - br, -14], [-B * 0.62 - br * 0.6, -25 - br * 0.4], [0, -27.6 - br * 0.55]], tex, zaad + 5));
      const ainn = [F(ellips(0, tot - 10, B + br * 0.4, 14, H), ht.d, 0.5)].concat(textuur([-B - br + 1, -10, B + br - 1, tot - 5], 18, zaad + 7));
      V.vorm('haar-achter', glad(HP(achter), true, 0.85), ht, { sx: 4, sy: 2, hx: 1.2, hy: 0.8, rw: 1.2, lod: lg, in: ainn });
      // voorlaag: bovenop met scheiding en lokken langs het gezicht die voor de oren vallen
      const part = bob ? -5 : 0.5;
      const buiten = [[-B - br * 0.75, tot - (bob ? 0.5 : 7)], [-B - br * 0.95, 0], [-B - br * 0.85, -13], [-B * 0.62 - br * 0.6, -24.6 - br * 0.4], [part, -27.6 - br * 0.55], [B * 0.62 + br * 0.6, -24.6 - br * 0.4], [B + br * 0.85, -13], [B + br * 0.95, 0], [B + br * 0.75, tot - (bob ? 0.5 : 7)]];
      const binnen = [[B + br * 0.15 - (bob ? 1.6 : 0), tot - (bob ? 0 : 4), 1], [B - (bob ? 1.6 : 0.4), 6], [B - 1.2, -4], [B * 0.55, -12.6 - (bob ? 2 : 0)], [part + 1.4, -16.4], [part - 1, -16.6], [-B * 0.55, -12.4], [-B + 1.2, -4], [-B + (bob ? 1.6 : 0.4), 6], [-B - br * 0.15 + (bob ? 1.6 : 0), tot - (bob ? 0 : 4), 1]];
      const lokken = []; let st = '';
      if (lg >= 1) {
        for (const sg of [-1, 1]) for (let i = 0; i < 3; i++) { const x0 = part + sg * (2 + i * 3); st += pad(H).M(x0, -26 + i).Q(sg * (B * 0.7 + i), -20 + i * 2, sg * (B + br * 0.4 - i * 0.6), -4 + i * 3).Q(sg * (B + br * 0.5), tot - 12, sg * (B + br * 0.2 + i * 0.5), tot - 6).d; }
        lokken.push(S(st, tex === 'krullend' || tex === 'kroes' ? ht.d : ht.s, 0.75, 0.5));
      }
      const vin = lokken.concat(textuur([-B - br + 1, -26, B + br - 1, tot - 6], tex === 'steil' ? 6 : 20, zaad + 2), glansband(-23, 0.85));
      kapVorm(buiten, binnen, vin, 'haar-voor', { sx: 3.6 });
      return;
    }
    if (kap === 'locs' || kap === 'box-braids' || kap === 'twists' || kap === 'cornrows') {
      const vlecht = kap === 'box-braids' || kap === 'cornrows';
      const dik = kap === 'locs' ? 2.6 : kap === 'twists' ? 2.2 : 1.6;
      const tot = kap === 'locs' ? 56 : kap === 'box-braids' ? 74 : kap === 'twists' ? 22 : 0;
      // kap met wortels; cornrows blijven plat
      const cap = schedel(kap === 'cornrows' ? 0.8 : 2.2);
      const inn = [];
      if (lg >= 1) {
        let s = '';
        if (kap === 'cornrows') for (let i = -3; i <= 3; i++) s += pad(H).M(i * 4.6, -15).Q(i * 4, -22, i * 2.2, -27.6).d;
        else for (let i = 0; i < 9; i++) { const a = -Math.PI * (0.12 + i * 0.095); s += pad(H).M(Math.cos(a) * 4, -22 + Math.sin(a) * 2).L(Math.cos(a) * (B + 1), -10 + Math.sin(a) * 14).d; }
        inn.push(S(s, kap === 'cornrows' ? mix(sk.s, ht.d, 0.3) : ht.d, kap === 'cornrows' ? 0.9 : 0.6, 0.7));
        if (kap === 'cornrows') { let v = ''; for (let i = -3; i <= 3; i++) v += pad(H).M(i * 4.6 + 2.2, -15.4).Q(i * 4 + 2, -22, i * 2.2 + 1.1, -27.4).d; inn.push(S(v, ht.h, 1.2, 0.4, { dash: [0.9, 1.1] })); }
      }
      kapVorm(cap, haarlijnStd(0, 0.4), inn.concat(glansband(-22, 0.7)), 'haar-voor', { sx: 3 });
      if (!tot) return;
      // strengen: achter het lijf en een paar voor de schouders; per groep één pad (omtrek, basis, licht, ribbels)
      const achterS = [], voorS = [];
      const nA = kap === 'box-braids' ? 22 : 14;
      for (let i = 0; i < nA; i++) {
        const t = i / (nA - 1), a = Math.PI * (1.08 - t * 1.16);
        const rx = Math.cos(a) * (B + 1.2), ry = -10 - Math.sin(a) * 12;
        const sg = rx < 0 ? -1 : 1, lengte = tot - ruis(i, zaad) * 10;
        const x1 = rx + sg * (4 + ruis(i + 3, zaad) * 6 + (kap === 'box-braids' ? 3 : 0)), y1 = ry + lengte;
        achterS.push([[rx, ry], [rx + sg * 2.5, ry + lengte * 0.3], [x1, y1]]);
      }
      for (const sg of [-1, 1]) for (let i = 0; i < (kap === 'box-braids' ? 4 : 3); i++) {
        const rx = sg * (B - 3 + i * 1.4), ry = -14 + i * 1.6, lengte = tot * (0.82 - i * 0.06);
        voorS.push([[rx, ry], [sg * (B + 2.4 + i * 1.6), ry + 16], [sg * (B + 3 + i * 2.6), ry + lengte]]);
      }
      const strengPad = (lijst) => lijst.map((p) => glad(HP(p), false)).join('');
      const groep = (laag, lijst) => {
        const d = strengPad(lijst);
        V.lijn(laag, d, ht.l, dik + 1.1, 1, null, { cap: 'round' });
        V.lijn(laag, d, ht.b, dik, 1, null, { cap: 'round' });
        if (lg >= 1) {
          V.lijn(laag, lijst.map((p) => glad(HP(p.map(([x, y]) => [x - dik * 0.22, y])), false)).join(''), ht.h, dik * 0.32, 0.5, null, { cap: 'round' });
          V.lijn(laag, d, vlecht ? ht.d : ht.s, dik * 0.9, 0.55, null, { dash: vlecht ? [0.7, 1.3] : [0.6, 2.4] });
        }
      };
      V.vlak('haar-achter', glad(HP([[-B - 3, -6], [-B - 6, tot * 0.5], [-B - 4, tot - 8], [B + 4, tot - 8], [B + 6, tot * 0.5], [B + 3, -6], [0, -20]]), true), ht.d, 1);
      groep('haar-achter', achterS);
      groep('haar-voor', voorS);
      return;
    }
    // overige kapsels (pakket 2 of nog niet getekend): een korte kap, nooit kaal
    kapVorm(schedel(1.6 * vol), haarlijnStd(inham), textuur([-B, -27, B, -16], 12, zaad).concat(glansband(-22, 0.7)), 'haar-voor');
  }

  /* ---------------------------------------------------------------- hoofddoek ---- */
  function hoofddoek(V, k, spec, G, T, hb) {
    const H = k.H, B = G.B, cx = k.cx, sd = tonenStof(hb.kleur.c), lg = V.lodG, mid = lg >= 1;
    const W2 = (x, y) => k.warp(x, y);
    // om het hoofd en over de schouders (achter het gezicht, over het shirt), met een bult van de knot erachter
    const top = [[-B - 3.6, 12], [-B - 4.4, -2], [-B - 3.8, -14], [-B * 0.75 - 2.6, -24.8], [-B * 0.3, -29.8], [B * 0.25, -30.6], [B * 0.75, -29], [B + 2.6, -24], [B + 4.2, -13], [B + 4.6, -2], [B + 3.8, 12]].map(([x, y]) => H(x, y));
    const sch = [W2(cx + k.SW - 7, k.yS + 7), W2(cx + k.SW * 0.55, k.yS + 22), W2(cx + 6, k.yS + 30), W2(cx - 6, k.yS + 30), W2(cx - k.SW * 0.55, k.yS + 22), W2(cx - k.SW + 7, k.yS + 7)];
    const d = glad(top.concat(sch), true);
    const inn = [
      F(ellips(...H(G.dx + 1, 32), 9, 4), sd.d, 0.45),

      S(glad([H(-6, 28), W2(cx - 10, k.yS + 12), W2(cx - 4, k.yS + 26)]), sd.s, 1.2, 0.6),
      S(glad([H(8, 28), W2(cx + 14, k.yS + 10), W2(cx + 9, k.yS + 25)]), sd.s, 1.2, 0.65),
      S(glad([W2(cx - k.SW + 10, k.yS + 9), W2(cx - k.SW * 0.5, k.yS + 18), W2(cx - 14, k.yS + 24)]), sd.s, 1, 0.5),
      F(ellips(...H(-B * 0.5, -22), 6, 3), sd.h, 0.45),
    ];
    V.vorm('hoofddoek-om', d, sd, { sx: 5, sy: 2, hx: 1.6, hy: 1, rw: 1.5, in: inn });
    // ring om het gezicht en onder de kin door (buiten tegen de klok in, binnen met de klok mee: een gat met nonzero)
    const om = gezichtOmtrek(G, spec.gezicht);
    const buiten = [[0, -29], [-B * 0.74 - 1.8, -23], [-B - 2.4, -12], [-B - 2.8, 0], [-om.jx - 2.6, om.jy + 2], [-om.kinW - 2, G.kinY + 3.4], [G.dx, G.kinY + 5.2], [om.kinW + 2, G.kinY + 3.4], [om.jx + 2.6, om.jy + 2], [B + 2.8, 0], [B + 2.4, -12], [B * 0.74 + 1.8, -23]];
    const binnen = om.P.map(([x, y]) => [x * 0.95, y < -12 ? -15.4 + Math.pow(Math.abs(x) / B, 2) * 4.5 : y + (y > G.kinY - 1 ? 0.8 : 0)]).filter((p, i, r) => i === 0 || Math.abs(p[0] - r[i - 1][0]) + Math.abs(p[1] - r[i - 1][1]) > 0.5);
    const HP = (pts) => pts.map(([x, y, s]) => { const q = H(x, y); if (s) q.push(1); return q; });
    V.lijn('hoofddoek-rand', glad(HP(binnen), true), sk(T).s, 3.2, 0.32);
    const rd = glad(HP(buiten), true) + glad(HP(binnen), true);
    V.vorm('hoofddoek', rd, sd, { sx: 3.2, sy: 1.2, hx: 1.4, hy: 0.8, rw: 1.3, lod: lg, in: [
      S(glad(HP([[-B * 0.5, -21], [0, -24.4], [B * 0.6, -21.4]]), false), sd.s, 1, mid ? 0.55 : 0),
      S(glad(HP([[-B + 0.4, -9], [-B - 0.4, 2], [-B + 0.6, 12]]), false), sd.h, 1, mid ? 0.4 : 0),
      S(glad(HP([[-om.kinW, G.kinY + 1.6], [G.dx, G.kinY + 3], [om.kinW + 1, G.kinY + 1.4]]), false), sd.s, 1.1, mid ? 0.5 : 0),
    ] });
  }
  const sk = (T) => T.huid;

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
    const stm = STEMMING[o.stemming] ? STEMMING[o.stemming] : rustUit(spec.gezicht.uitstraling);
    const aan = o.aan || basisKleding(spec);
    const V = new Verzamel({ lod: beeld === 'hoofd' ? Math.min(lod, lodG) : lod, lodG, kant });
    const T = { huid: tonenHuid(spec.huid) };
    lichaam(V, k, spec, aan, T);
    hoofd(V, k, spec, T, stm);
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
      lod: ['laag', 'midden', 'hoog'][V.lod], lodGezicht: ['laag', 'midden', 'hoog'][lodG], stemming: STEMMING[o.stemming] ? o.stemming : null,
      // het ene zachte verloop over de hele figuur: 8% licht linksboven tot 12% donker bij de voeten (stijlregel 3)
      verloop: [k.cx - 70, k.yKruin - 20, k.cx + 60, k.vloer],
      pre: 'p' + (hash(spec.sleutel + beeld + (o.stemming || '')) % 46656).toString(36) + '_',
      items,
    };
  }

  const uit = { lijst, basisKleding, STEMMINGEN, Z, BEDEKT, BEELDEN, tonenStof, tonenHuid, tonenHaar, tonenVlak, verschuif, omhulsel, glad, ellips, mix };

  if (NODE) module.exports = uit;
  else Object.assign(M, uit);
}(typeof globalThis !== 'undefined' ? globalThis : this));
