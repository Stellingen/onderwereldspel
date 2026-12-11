/* Persoon: de tekenlijst (M1-17, herbouwd in M3-04 naar het stijlbesluit van 11 december, docs/revamp/bouw/STIJL.md §1).
 *
 * Persoon.lijst(spec, opties) maakt van een spec (gedeeld/persoon/persoon.js) één lijst met tekenopdrachten. Die lijst is
 * de enige bron: persoon-svg.js schrijft hem als SVG-tekst, persoon-canvas.js tekent hem met Path2D. Hier staat geen DOM.
 *
 * opties: { kant:'voor'|'zij'|'achter', houding, fase, beeld:'heel'|'buste'|'hoofd', stemming, lod:'hoog'|'midden'|'laag',
 *           maat (px), aan (kleding) }
 *   houding: 'rust' (gewicht op één been), 'zakken' (handen in de zakken), 'armen' (armen over elkaar), 'duim' (duim achter
 *            de riem), 'recht' (paspop), 'breed', of de cycli 'lopen' en 'rennen' met fase 0..7. Zonder houding volgt hij het
 *            model (lijf.houding los = rust). De hoektabellen staan in houding.js.
 *
 * ANKERS (vast; namen veranderen niet meer). Kleding en haar hangen hieraan, niet aan vaste coördinaten. Na Persoon.kader(spec,
 * opties) staat elk anker in k.anker als [x, y, d] in eenheden van de tekenlijst (x, y op het scherm; d = diepte naar de
 * kijker, groter is dichterbij). Paren hebben een eigen links (.l) en rechts (.r) van de persoon; in het vooraanzicht staat .l
 * dus rechts op het scherm.
 *   kruin                   bovenkant van het hoofd (zonder haar)
 *   nek                     nekbasis, midden
 *   schouder.l / .r         schoudergewricht (de mouwkop ligt eromheen)
 *   elleboog.l / .r
 *   pols.l / .r
 *   heup.l / .r             heupgewricht (dij begint hier)
 *   knie.l / .r
 *   enkel.l / .r
 * Daarnaast voor snitten: k.warp(x, y) zet een punt van de romp in rust (schermcoördinaten van dit aanzicht) om naar de
 * houding; k.romp(ruimte, zoom) geeft de omtrek van de romp in rust; k.H(x, y) zet lokale hoofdeenheden om (kruin −26,
 * kin +26). Een snit tekent per aanzicht en gebruikt de z-tabel Z[kant].
 *
 * Eenheden: 1 = 5 mm, vloer y = 386, midden x = 110. Het lichaam onder de kin is 0,925 van het skelet (6,5 hoofden, het
 * hoofd iets groter dan echt). Lijndiktes met `px` zijn schermpixels (stijlregel 4: niet dikker bij inzoomen).
 *
 * Tekenopdrachten (`t`):
 *   'v'  vorm: één pad met de lichtregel. Binnen het eigen knippad: lichttint (lichtband links en boven, breedte hx, hy),
 *        basis, schaduwband rechtsonder (sx, sy), koel randlicht rechts (rw), het ene gedeelde verloop, daarna de details
 *        `in`. Buiten het knippad de omtrek in de eigen diepe tint; `lo` legt er een tweede omtrek onder die alleen rechtsonder
 *        uitsteekt (dikker aan de schaduwkant).
 *   'f'  vlak (kleur, dekking)        's'  lijn (eenheden `w` of schermpixels `px`)        'rg' rond verloop (blos)
 *   'eg' zacht ovaal verloop (grondschaduw): cx, cy, rx, ry, c, a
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
  // Warm randlicht (stijlbesluit ronde 2): de lichtband links en boven krijgt een warme tint (k.w), de schaduwkant een koele rand (k.r).
  const warm = (h) => mix(h, '#ffcf86', 0.42);
  function tonenStof(c) {
    const sl = 'stof' + c; if (TONEN.has(sl)) return TONEN.get(sl);
    let [L, C, h] = naarLch(c);
    if (L < 0.27) L = 0.27;
    const t = {
      b: vanLch(L, C, h),
      h: vanLch(Math.min(0.975, L + 0.05 + (1 - L) * 0.07), C * 0.95, naar(h, 95, 8)),
      s: vanLch(L * 0.71, C * 1.08 + 0.008, naar(h, 265, 14)),
      d: vanLch(L * 0.54, C * 0.9 + 0.006, naar(h, 265, 22)),
      r: vanLch(Math.min(0.94, L + (L < 0.45 ? 0.2 : 0.09)), C * 0.5 + 0.02, naar(h, 245, 60)),
      l: vanLch(L * 0.42, C * 0.8 + 0.004, naar(h, 265, 20)),
    };
    t.w = warm(t.h);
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
    if (!t.w) t.w = warm(t.h);
    TONEN.set(sl, t); return t;
  }
  function tonenHuid(H) {
    const sl = 'huid' + H.id; if (TONEN.has(sl)) return TONEN.get(sl);
    // Koel randlicht (stijlregel 2); op donkere huid lichter en breder, zodat het silhouet niet wegvalt (advies 03 §3.2).
    const t = Object.assign({}, H, { r: H.L > 55 ? mix(H.h, '#b9cde6', 0.38) : mix(H.b, '#a9c4e4', H.L > 35 ? 0.42 : 0.5),
      oogwit: mix(M.VAST.oogwit, H.b, H.L > 40 ? 0.12 : 0.2), wimper: mix(H.l, '#120a0a', 0.55), lijn: mix(H.l, '#1c0c0c', 0.35) });
    if (!t.w) t.w = warm(t.h);
    TONEN.set(sl, t); return t;
  }
  function tonenVlak(c) {   // metaal, oog en kleine dingen: een eenvoudige ladder
    const sl = 'vlak' + c; if (TONEN.has(sl)) return TONEN.get(sl);
    const [L, C, h] = naarLch(c);
    const t = { b: c, h: vanLch(Math.min(0.98, L + 0.15), C * 0.8, h), s: vanLch(L * 0.72, C, h), d: vanLch(L * 0.5, C, h),
      r: vanLch(Math.min(0.95, L + 0.12), C * 0.5, naar(h, 240, 40)), l: vanLch(L * 0.42, C, h) };
    if (!t.w) t.w = warm(t.h);
    TONEN.set(sl, t); return t;
  }

  /* ================================================================ paden ==== */
  const r1 = (v) => Math.round(v * 10) / 10;
  // Getal met één decimaal als tekst, via gehele getallen (veel sneller dan een kommagetal omzetten; dit is de heetste plek).
  const g1 = (v) => {
    let n = Math.round(v * 10); if (n === 0) return '0';
    const neg = n < 0; if (neg) n = -n;
    const h = (n / 10) | 0, r = n - h * 10;
    return (neg ? '-' : '') + (r ? h + '.' + r : '' + h);
  };
  const pt = (p) => g1(p[0]) + ' ' + g1(p[1]);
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
    // met de hand gelezen (geen RegExp): alle getallen zijn x,y-paren
    let i = 0, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, x = 0;
    const n = d.length;
    let p = 0;
    while (p < n) {
      const c = d.charCodeAt(p);
      if ((c >= 48 && c <= 57) || c === 45 || c === 46) {
        let q = p + 1;
        while (q < n) { const e = d.charCodeAt(q); if ((e >= 48 && e <= 57) || e === 46 || e === 101 || (e === 45 && d.charCodeAt(q - 1) === 101)) q++; else break; }
        const v = +d.slice(p, q);
        if (i++ % 2 === 0) x = v; else { if (x < x0) x0 = x; if (x > x1) x1 = x; if (v < y0) y0 = v; if (v > y1) y1 = v; }
        p = q;
      } else p++;
    }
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
  // De ankers (zie de kop van dit bestand). Volgorde en namen liggen vast.
  const ANKERS = ['kruin', 'nek', 'schouder', 'elleboog', 'pols', 'heup', 'knie', 'enkel', 'borst', 'voorhoofd', 'hand'];
  // Z-tabel per aanzicht (advies 06-02 §4.2). Lagen met '-ver' liggen achter de romp (verre arm en been opzij, gekruiste
  // armen van achteren), lagen met 'voor' ervoor (gekruiste onderarmen).
  const KOP = { oren: 78, hoofd: 80, baard: 82, gezicht: 84, mond: 85, snor: 85.5, kraag: 86, 'baard-voor': 88, bril: 90, 'haar-voor': 92,
    'bedekking-rand': 93, bedekking: 94, 'bedekking-voor': 95, hoofddeksel: 98 };
  const Z = {
    voor: Object.assign({
      grond: 0, 'hoed-achter': 10, 'haar-achter': 15, 'bedekking-achter': 17, 'armen-ver': 20, 'mouwen-ver': 21, 'jasmouwen-ver': 22,
      'handen-ver': 23, 'schoenen-ver': 26, 'broek-ver': 27, benen: 30, romp: 34, schoenen: 40, broek: 44, nek: 50, bovenlijf: 54,
      armen: 56, 'bedekking-om': 58, mouwen: 60, jas: 66, jasmouwen: 68, zakrand: 70, handen: 72, pols: 73, armvoor: 74, mouwvoor: 75,
      jasmouwvoor: 76, 'handen-voor': 77,
    }, KOP),
    zij: Object.assign({}, KOP, {
      grond: 0, 'armen-ver': 4, 'mouwen-ver': 5, 'jasmouwen-ver': 6, 'handen-ver': 7, 'schoenen-ver': 10, 'broek-ver': 12, 'haar-achter': 15,
      'hoed-achter': 16, 'bedekking-achter': 17, benen: 30, schoenen: 40, broek: 44, nek: 50, bovenlijf: 54, 'bedekking-om': 58, jas: 62,
      kraag: 64, armvoor: 66, mouwvoor: 66.5, jasmouwvoor: 67, 'handen-voor': 67.5, armen: 70, mouwen: 71, jasmouwen: 72, zakrand: 73,
      handen: 74, pols: 75,
    }),
    achter: {
      grond: 0, 'armen-ver': 20, 'mouwen-ver': 21, 'jasmouwen-ver': 22, 'handen-ver': 23, 'schoenen-ver': 26, 'broek-ver': 27, benen: 30,
      schoenen: 40, broek: 44, nek: 50, bovenlijf: 54, armen: 56, mouwen: 60, jas: 66, jasmouwen: 68, zakrand: 70, handen: 72, pols: 73,
      armvoor: 74, mouwvoor: 75, jasmouwvoor: 76, 'handen-voor': 77, kraag: 78, hoofd: 80, oren: 81, gezicht: 82, baard: 83, 'haar-voor': 90,
      'haar-achter': 91, 'bedekking-achter': 92, 'bedekking-om': 93, 'bedekking-rand': 93.5, bedekking: 94, 'bedekking-voor': 95, 'hoed-achter': 96,
      hoofddeksel: 98, mond: 84, snor: 84, 'baard-voor': 84, bril: 84,
    },
  };
  // Gereserveerde lagen voor kleding en blikvangers (snitfamilies M3-K): ketting op de borst, horloge en ring om pols en hand,
  // sjaal, tas (schuin over het lijf of aan de hand, achter = op de rug), zonnebril op het hoofd, en de lagen uit Snit.Z_EXTRA.
  const RESERVE = {
    voor: { 'kraag-achter': 16, 'tas-achter': 18, 'benen-ver': 25, riem: 55, ketting: 69, sjaal: 69.5, tas: 71, ring: 72.5, horloge: 73.5, 'bril-hoofd': 96 },
    zij: { 'tas-achter': 3, 'kraag-achter': 16, 'benen-ver': 11, romp: 34, riem: 55, ketting: 63, sjaal: 64.5, tas: 73.2, ring: 74.5, horloge: 75.5, 'bril-hoofd': 96 },
    achter: { 'benen-ver': 25, romp: 34, riem: 55, ketting: 51, sjaal: 69, tas: 71, ring: 72.5, horloge: 73.5, 'tas-achter': 77, 'kraag-achter': 79, 'bril-hoofd': 96 },
  };
  // lagen van kleding deel B (snit/hoed.js hulpB.ZB) die het lichaam nog niet kende
  const ZB = {"voor":{"handschoen-ver":23.2,"pols-ver":23.4,"ring-ver":23.5,"capuchon-achter":12,"tas-rug":20,"tas-rug-band":69.5,"schoen-over":46,"das":55.5,"tas-heup":70.5,"tas-hand":71,"handschoen":73,"oor":79,"grill":85.2,"masker":87,"hoed-klep":99},"zij":{"handschoen-ver":7.2,"pols-ver":7.4,"ring-ver":7.5,"capuchon-achter":13,"tas-rug":24,"schoen-over":46,"das":55.5,"tas-rug-band":69.5,"tas-heup":70.5,"tas-hand":73,"handschoen":74.5,"oor":81.5,"grill":85.2,"masker":87,"hoed-klep":99},"achter":{"hoed-klep":6,"grill":7,"das":7,"handschoen-ver":23.2,"pols-ver":23.4,"ring-ver":23.5,"tas-heup":20,"schoen-over":46,"tas-rug-band":67,"handschoen":73,"tas-hand":75.5,"oor":81.5,"tas-rug":85,"masker":93,"capuchon-achter":79,"tas-box":95.5}};
  for (const kant of Object.keys(ZB)) for (const laag of Object.keys(ZB[kant])) if (!(laag in Z[kant])) Z[kant][laag] = ZB[kant][laag];
  for (const kant of Object.keys(RESERVE)) for (const laag of Object.keys(RESERVE[kant])) if (!(laag in Z[kant])) Z[kant][laag] = RESERVE[kant][laag];
  // Dekregels als gegevens: wat een hoofdbedekking wegneemt (het haar verdwijnt niet stil: het zit eronder, 06 §3.7).
  const BEDEKT = {
    wikkel: ['haar-voor', 'haar-achter'],
    durag: ['haar-voor', 'haar-achter'],
  };
  const STEMMINGEN = ['rustig', 'blij', 'boos', 'gespannen', 'bang', 'pijn'];   // de tabel zelf staat in gezicht.js
  const LOD = { laag: 0, midden: 1, hoog: 2 };
  const KANTEN = ['voor', 'zij', 'achter'];
  // Uitsneden (viewBox). Heel: ruimte boven de kruin voor afro, knot en hoed; buste en hoofd volgen het hoofd na de houding.
  const BEELDEN = { heel: [0, -30, 220, 430], buste: [0, 0, 152, 152], hoofd: [0, 0, 78, 78] };

  /* ================================================================ basiskleding ==== */
  // Tot de snitfamilies (M3-K) er zijn: straatkleding met smaak. Een shirt (kort of lang), een jack (bomber of leer),
  // een jeans of pantalon met riem, sneakers of nette schoenen. Voor de acht voorbeeldpersonen vast, voor ieder ander uit de sleutel.
  const BASIS_VOORBEELD = [
    { boven: 'tee', onder: 'jeans', onderKleur: 'blauw', schoen: 'sneaker', schoenKleur: 'wit', jas: 'zwart', jasMat: 'bomber' },
    { boven: 'lang', onder: 'pantalon', onderKleur: 'zwart', schoen: 'sneaker', schoenKleur: 'wit' },
    { boven: 'tee', onder: 'jeans', onderKleur: 'antraciet', schoen: 'net', schoenKleur: 'cognac', jas: 'olijf', jasMat: 'bomber' },
    { boven: 'lang', onder: 'jeans', onderKleur: 'marine', schoen: 'sneaker', schoenKleur: 'room', jas: 'bordeaux', jasMat: 'bomber' },
    { boven: 'tee', onder: 'jeans', onderKleur: 'marine', schoen: 'sneaker', schoenKleur: 'zwart', jas: 'cognac', jasMat: 'leer' },
    { boven: 'tee', onder: 'jeans', onderKleur: 'lichtblauw', schoen: 'sneaker', schoenKleur: 'room' },
    { boven: 'lang', onder: 'pantalon', onderKleur: 'marine', schoen: 'net', schoenKleur: 'zwart', jas: 'zwart', jasMat: 'leer' },
    { boven: 'tee', onder: 'jeans', onderKleur: 'zwart', schoen: 'sneaker', schoenKleur: 'wit', jas: 'petrol', jasMat: 'bomber' },
  ];
  let VOORBEELD_SLEUTELS = null;
  function basisKleding(spec) {
    if (!VOORBEELD_SLEUTELS) VOORBEELD_SLEUTELS = M.VOORBEELDEN.map((p) => M.sleutel(p));
    const i = VOORBEELD_SLEUTELS.indexOf(spec.persoon);
    if (i >= 0) return Object.assign({ bovenKleur: M.START_KLEUR[i] }, BASIS_VOORBEELD[i]);
    const h = hash(spec.persoon);
    const kies = (lijst, n) => lijst[Math.floor(h / n) % lijst.length];
    const jas = (h >> 11) % 3 === 0 ? kies(['olijf', 'marine', 'zwart', 'cognac', 'petrol', 'bordeaux'], 9001) : null;
    return {
      boven: kies(['tee', 'tee', 'lang'], 1), bovenKleur: kies(M.START_KLEUR.concat(['wit', 'grijs', 'bordeaux', 'mos']), 3),
      onder: kies(['jeans', 'jeans', 'pantalon'], 37), onderKleur: kies(['blauw', 'marine', 'antraciet', 'zwart', 'kaki', 'zand'], 111),
      schoen: kies(['sneaker', 'sneaker', 'net'], 701), schoenKleur: kies(['wit', 'zwart', 'room', 'cognac'], 2111),
      jas, jasMat: jas ? (jas === 'cognac' || (h >> 5) % 4 === 0 ? 'leer' : 'bomber') : null,
    };
  }
  const stof = (id) => (M.STOF[id] ? M.STOF[id].c : id);
  // Verre ledematen (opzij, of gekruist van achteren) iets donkerder en koeler, zodat ze achter de romp wijken.
  function ver(T) {
    if (!T || T._ver) return T;
    const sl = 'ver' + T.b + T.s; if (TONEN.has(sl)) return TONEN.get(sl);
    const t = {}; for (const x of Object.keys(T)) t[x] = typeof T[x] === 'string' && T[x][0] === '#' ? mix(T[x], '#1a1f33', 0.16) : T[x];
    t._ver = true; TONEN.set(sl, t); return t;
  }

  /* ================================================================ skelet en houding ==== */
  const FB = 0.955;          // lichaam onder de kin (met het hoofd ×1,12 samen ongeveer 6,1 hoofden: krachtig, cartoon met een realistische toets)
  const HS = 1.12, HDY = 4;  // hoofd 12% groter, om de nekbasis, en 4 omlaag (kortere, stevigere nek)
  const FIGUUR = { m: { s: 1.13, b: 1.06, t: 0.9, h: 0.93, buste: 0 }, v: { s: 0.98, b: 1.03, t: 0.83, h: 1.05, buste: 1 },
    n: { s: 1.01, b: 1.01, t: 0.9, h: 0.96, buste: 0.45 } };
  let HD = null;
  function houdingen() {
    if (!HD) HD = NODE ? require('./houding.js') : M.houding;
    if (!HD) throw new Error('persoon-lijst: laad eerst houding.js');
    return HD;
  }
  function kader(spec, opties) {
    const o = opties || {};
    const Hd = houdingen();
    if (!spec || spec.soort !== 'spec') spec = M.spec(spec);
    const m = spec.maten, pu = m.punten, z = m.zone, cx = 110, vloer = 386;
    const fig = spec.lijf.figuur, Fg = FIGUUR[fig] || FIGUUR.m, s = m.s;
    // kleinere figuren (v, n) iets minder ingekort, zodat ook zij rond 6,3 tot 6,5 hoofden blijven
    const fb = FB / Math.sqrt((M.SKELET.figuurLengte || {})[fig] || 1);
    const U = (h) => h / M.SKELET.eenheid * fb;
    const kant = KANTEN.includes(o.kant) ? o.kant : 'voor';
    const hKin = U(pu.kin);
    const h = { kruin: hKin + 52, kin: hKin, nek: U(pu.nekbasis), S: U(pu.schouder), E: U(pu.elleboog), W: U(pu.pols), H: U(pu.heup),
      Kr: U(pu.kruis), Kn: U(pu.knie) * 1.08, En: U(pu.enkel) };
    const Y = (v) => vloer - v;
    const k = {
      cx, vloer, fig, s, kant, ld: spec.lijf.leeftijd, zone: z, diepte: m.diepte,
      yKruin: Y(h.kruin), yKin: Y(h.kin), yNek: Y(h.nek), yS: Y(h.S), yE: Y(h.E), yW: Y(h.W), yH: Y(h.H), yKr: Y(h.Kr), yKn: Y(h.Kn), yEn: Y(h.En),
      SW: M.SKELET.breedte2D.schouder * z.schouder * Fg.s, CW: M.SKELET.breedte2D.borst * z.borst * Fg.b,
      WW: M.SKELET.breedte2D.taille * z.taille * Fg.t, HW: M.SKELET.breedte2D.heup * z.heup * Fg.h, LW: z.ledematen,
      B: M.SKELET.breedte2D.hoofd * m.hoofdBreedte, borst: Fg.buste,
      buik: Math.max(0, z.taille - 1.04) * (fig === 'v' ? 16 : 24),
    };
    k.NW = (fig === 'v' ? 8.2 : fig === 'n' ? 9.6 : 11.2) * (0.84 + 0.16 * z.borst);
    k.hand = 1.16 * s * (fig === 'v' ? 0.9 : fig === 'n' ? 0.95 : 1) * (0.92 + 0.08 * z.ledematen);
    k.voet = 47 * s * (fig === 'v' ? 0.87 : fig === 'n' ? 0.93 : 1) * (0.93 + 0.07 * z.ledematen);
    k.armL = 1.06 * z.ledematen * (fig === 'v' ? 0.9 : fig === 'n' ? 0.95 : 1);
    k.beenL = Math.pow(z.ledematen, 0.8) * (fig === 'v' ? 0.95 : 1);
    // houding: uit de opties, anders uit het model; de standkant volgt uit de sleutel (niet iedereen leunt dezelfde kant op)
    const houding = o.houding || Hd.VAN_MODEL[spec.lijf.houding] || 'rust';
    const gew = (hash(spec.persoon) & 1) ? 1 : -1;
    const sk = Hd.skelet({ cx, vloer, yEn: h.En, yKn: h.Kn, yHeupG: h.H - 9 * s, yBekken: h.H, yS: h.S, yNek: h.nek, yKin: h.kin, yKruin: h.kruin,
      yE: h.E, yW: h.W, HW: k.HW, SW: k.SW, voet: k.voet, hand: 31 * k.hand }, { houding, fase: o.fase, kant, gew });
    Object.assign(k, { houding, gew, sk, j: sk.j, draai: sk.draai, cyclus: sk.cyclus });
    k.warp = (x, y) => { const p = sk.warp(x, y); return [p[0], p[1]]; };
    k.warpD = (x, y, zz) => sk.warp(x, y, zz);
    // hoofd: lokale eenheden, (0,0) midden tussen kruin (−26) en kin (+26), gedraaid om de nekbasis
    const hc = (k.yKruin + k.yKin) / 2, piv = k.yNek - hc, NB = sk.j.nek;
    const rot = (kant === 'zij' ? sk.buigHoofd : sk.rolHoofd) * Math.PI / 180, cr = Math.cos(rot), sr = Math.sin(rot);
    k.hc = hc; k.rot = rot;
    k.H = (x, y) => { const dy = y - piv; return [NB[0] + x * cr - dy * sr, NB[1] + x * sr + dy * cr]; };
    // het hoofd wordt na het tekenen 12% vergroot om de nekbasis (schaalHoofd); Hs geeft waar een punt dan terechtkomt
    k.HS = HS; k.HDY = HDY;
    k.Hs = (p) => [NB[0] + (p[0] - NB[0]) * HS, NB[1] + (p[1] - NB[1]) * HS + HDY];
    k.hoofdMidden = k.H(0, 0);            // in hoofdeenheden vóór het vergroten (zo rekenen gezicht, haar en snitten)
    k.hoofdBeeld = k.Hs(k.H(0, 0));       // waar het midden van het hoofd na het vergroten staat (uitsnede buste en hoofd)
    // ankers
    const j = sk.j, paar = (n) => ({ l: j[n + '1'], r: j[n + '-1'] });
    k.anker = { kruin: k.Hs(k.H(0, -26)).concat([j.kruin[2]]), voorhoofd: k.Hs(k.H(0, -13)).concat([j.kruin[2] + 8]), borst: kant === 'zij' ? sk.warp(cx + 12, k.yNek + 9) : sk.warp(cx, k.yNek + 9, 10), hand: paar('hand'), nek: j.nek, schouder: paar('schouder'), elleboog: paar('elleboog'), pols: paar('pols'),
      heup: paar('heup'), knie: paar('knie'), enkel: paar('enkel') };
    k.romp = (l, hem) => (kant === 'zij' ? rompZij(k, l || 0, hem || k.yH + 12) : rompHelft(k, l || 0, hem || k.yH + 12));
    return k;
  }
  // Schermkant van een ledemaat (1 of −1) in voor en achter; opzij altijd −1 (de achterkant is links).
  const schermZijde = (k, z) => (k.kant === 'voor' ? z : k.kant === 'achter' ? -z : -1);
  // Ligt dit deel achter de romp (verre kant), ervoor (gekruist), of ernaast?
  function plaats(k, z, deel) {
    const a = k.sk.armen[z], kruis = a && ['grijp', 'onder'].includes(a.handVorm);
    if (k.kant === 'zij') return z === 1 ? 'naast' : (deel === 'onder' && kruis ? 'voor' : 'ver');
    if (deel !== 'onder' || !a) return 'naast';
    if (kruis) return k.kant === 'voor' ? 'voor' : 'ver';
    // van achteren: een onderarm die naar de voorkant van het lijf gaat (riem, zak) verdwijnt achter de romp
    if (k.kant === 'achter' && (a.handVorm === 'riem' || a.handVorm === 'zak')) return 'ver';
    return 'naast';
  }
  const LAAG = {
    naast: { armen: 'armen', mouwen: 'mouwen', jasmouwen: 'jasmouwen', handen: 'handen' },
    voor: { armen: 'armvoor', mouwen: 'mouwvoor', jasmouwen: 'jasmouwvoor', handen: 'handen-voor' },
    ver: { armen: 'armen-ver', mouwen: 'mouwen-ver', jasmouwen: 'jasmouwen-ver', handen: 'handen-ver' },
  };

  /* ================================================================ verzamelen ==== */
  function Verzamel(o) {
    this.items = [];
    this.lod = o.lod; this.lodG = o.lodG; this.kant = o.kant || 'voor'; this.snel = !!o.snel;
  }
  const HOOFDLAGEN = new Set(['oren', 'hoofd', 'baard', 'gezicht', 'mond', 'snor', 'baard-voor', 'bril', 'haar-voor', 'haar-achter', 'bedekking',
    'bedekking-rand', 'bedekking-voor', 'hoed-achter', 'hoofddeksel']);
  Verzamel.prototype.zet = function (laag, it, deel, dz) {
    it.laag = laag; if (deel) it.deel = deel;
    // lod laag: twee vullingen (basis en schaduwband), geen lichtrand en geen randlicht (advies 06-02 §4.6)
    if (it.t === 'v' && (HOOFDLAGEN.has(laag) ? this.lodG : this.lod) === 0) { it.hx = 0; it.hy = 0; it.rw = 0; it.gl = false; }
    // snel (sprites): alleen vlakken met hun schaduwband en omtrek; kleine lijnen en vlakjes vallen weg (op ≤ 200 px onzichtbaar)
    if (this.snel) {
      if (it.t === 'v') { delete it.in; delete it.lo; }
      else if ((it.t === 's' && !(it.w >= 1.2) && !(it.px >= 1)) || (it.t === 'f' && it.a < 0.6) || it.t === 'rg') return it;
    }
    const z = Z[this.kant][laag];
    it.z = (z != null ? z : Z.voor[laag]) + (dz || 0);
    this.items.push(it);
    return it;
  };
  // vorm: o = {sx, sy, hx, hy, rw, lw(px), lo(px), lc, lijnD, in, gl, deel, lod, dz}
  Verzamel.prototype.vorm = function (laag, d, k, o) {
    o = o || {};
    const lod = o.lod != null ? o.lod : this.lod;
    const it = { t: 'v', d, k, sx: o.sx != null ? o.sx : 4, sy: o.sy != null ? o.sy : 1.5,
      hx: lod === 0 ? 0 : (o.hx != null ? o.hx : 1.3), hy: lod === 0 ? 0 : (o.hy != null ? o.hy : 0.9),
      rw: lod === 0 ? 0 : (o.rw != null ? o.rw : 1.2), lw: o.lw != null ? o.lw : (lod === 0 ? 1.6 : 1.5), gl: o.gl !== false && lod > 0 };
    if (o.lo && lod > 0 && o.lijnD == null) it.lo = o.lo;
    if (o.lc) it.lc = o.lc;
    if (o.lijnD != null) it.lijnD = o.lijnD;
    if (o.in && o.in.length) it.in = o.in.filter(Boolean);
    return this.zet(laag, it, o.deel, o.dz);
  };
  Verzamel.prototype.vlak = function (laag, d, c, a, deel) { return this.zet(laag, F(d, c, a), deel); };
  Verzamel.prototype.lijn = function (laag, d, c, w, a, deel, extra) { return this.zet(laag, S(d, c, w, a, extra), deel); };
  const F = (d, c, a) => ({ t: 'f', d, c, a: a == null ? 1 : a });
  const S = (d, c, w, a, extra) => Object.assign({ t: 's', d, c, w, a: a == null ? 1 : a }, extra || {});
  const Spx = (d, c, px, a) => ({ t: 's', d, c, px, a: a == null ? 1 : a });
  const RG = (cx, cy, r, c, a) => ({ t: 'rg', cx: r1(cx), cy: r1(cy), r: r1(r), c, a });
  const EG = (cx, cy, rx, ry, c, a) => ({ t: 'eg', cx: r1(cx), cy: r1(cy), rx: r1(rx), ry: r1(ry), c, a });
  const W = (k, pts) => pts.map((p) => { const q = k.warp(p[0], p[1]); if (p[2]) q.push(1); return q; });
  const lijnLangs = (pts) => glad(pts, false);
  // Een plooi: een korte gebogen lijn in de schaduwtint met een lichte rand erboven (licht van linksboven).
  function plooi(inn, pts, T, w, a, licht) {
    inn.push(S(glad(pts), T.s, w, a));
    if (licht) inn.push(S(glad(pts.map(([x, y]) => [x - 0.5, y - 0.9])), T.h, w * 0.7, a * 0.55));
  }

  /* ================================================================ romp ==== */
  // Rompomtrek voor en achter, rechterhelft als verschuiving vanaf het midden; l = ruimte van de stof, hem = zoom.
  // Brede schouders met een trapezius die schuin afloopt, een deltaspier, borst, taille en heup met echte vorm.
  function rompHelft(k, l, hem) {
    const v = k.borst, yT = k.yH - 21 - v * 2;
    return [
      [k.NW + 0.6 + l * 0.3, k.yNek - 4.6],
      [k.NW + 5.6 + l * 0.5, k.yNek - 0.6],
      [k.SW * 0.72 + l, k.yS - 3],
      [k.SW - 2.4 + l, k.yS + 1.2],
      [k.SW + 0.8 + l, k.yS + 9.5],
      [k.CW + 2.4 + l + v * 1.4, k.yS + 21],
      [k.CW + 0.8 + l + v * 1.2 + k.buik * 0.15, k.yS + 31],
      [lerp(k.CW, k.WW, 0.55) + l * 0.9 + k.buik * 0.35, k.yS + 41],
      [k.WW + l * 0.85 + k.buik * 0.3, yT],
      [k.HW - 0.8 + l * 0.6, k.yH - 4],
      [k.HW + 0.8 + l * 0.65, hem],
    ];
  }
  // Rompprofiel opzij: [y, voorkant, achterkant] in eenheden vanaf het midden (voor naar rechts).
  function rompZij(k, l, hem) {
    const d = k.diepte, v = k.borst, b = k.buik;
    return [
      [k.yNek - 4.6, 7.4 + l * 0.3, -8 - l * 0.3],
      [k.yNek + 1, 10 + l * 0.5, -12.6 - l * 0.5],
      [k.yS + 4, 18 * d.borst + l, -19 * d.borst - l],
      [k.yS + 18, (20 + v * 7) * d.borst + l, -19.6 * d.borst - l],
      [k.yS + 31, (18.6 + v * 2.4) * d.borst + l + b * 0.5, -17.6 * d.borst - l],
      [k.yH - 19, 15.6 * d.taille + l + b, -13.4 * d.taille - l],
      [k.yH - 4, 16.4 * d.heup + l + b * 0.6, -16.4 * d.heup - l - v * 2],
      [hem, 15.6 * d.heup + l * 0.8 + b * 0.2, -19.6 * d.heup - l - v * 3],
    ];
  }

  /* ================================================================ ledematen ==== */
  // Profiel [s, buiten, binnen] van arm en been per aanzicht; s = segment + fractie langs de keten.
  function armProfiel(k, extra, van, tot) {
    const L = k.armL, zij = k.kant === 'zij';
    const basis = zij
      ? [[0, 10, 9.6], [0.3, 7.8, 8.6], [0.7, 6.6, 7.2], [1, 5.8, 5.6], [1.25, 6.8, 6.2], [1.6, 5.6, 5.0], [2, 4.2, 4.4]]
      : [[0, 10.6, 7.4], [0.3, 8.6, 8.2], [0.7, 7.1, 7.1], [1, 5.9, 5.6], [1.22, 7.1, 6.1], [1.55, 6.0, 5.1], [2, 4.5, 4.1]];
    return profielTussen(basis, L, extra, van, tot);
  }
  function profielTussen(basis, L, extra, van, tot) {
    const opS = (s) => {
      for (let i = 0; i < basis.length - 1; i++) {
        const [s0, a0, b0] = basis[i], [s1, a1, b1] = basis[i + 1];
        if (s >= s0 && s <= s1) { const t = (s - s0) / (s1 - s0); return [s, lerp(a0, a1, t) * L + extra, lerp(b0, b1, t) * L + extra]; }
      }
      const e = basis[basis.length - 1]; return [s, e[1] * L + extra, e[2] * L + extra];
    };
    const uit = [opS(van)];
    for (const [s, a, b] of basis) if (s > van && s < tot) uit.push([s, a * L + extra, b * L + extra]);
    uit.push(opS(tot));
    return uit;
  }
  const armKeten = (k, z) => { const j = k.j; return [j['schouder' + z], j['elleboog' + z], j['pols' + z]]; };
  const beenKeten = (k, z) => {
    const j = k.j, e = j['enkel' + z], kn = j['knie' + z];
    const v = [e[0] - kn[0], e[1] - kn[1]], l = Math.hypot(v[0], v[1]) || 1;
    return [j['heup' + z], kn, e, [e[0] + v[0] / l * 40, e[1] + v[1] / l * 40]];
  };
  // Buisomtrek: buitenkant omlaag, eind, binnenkant omhoog. `eind` = [x,y] of null (dan een rechte zoom).
  function buisVorm(J, prof, zijde, o) {
    o = o || {};
    const z2 = buisZijden(J, prof, zijde), A = z2.A, B = z2.B;
    const e = A.length - 1;
    const pts = A.map((p, i) => (i === 0 && o.kop ? p : p)).concat(
      o.rond ? [[lerp(A[e][0], B[e][0], 0.5) + (o.rond[0] || 0), lerp(A[e][1], B[e][1], 0.5) + (o.rond[1] || 0)]] : [],
      B.slice().reverse());
    if (o.hoek) { pts[e].push(1); pts[e + 1 + (o.rond ? 1 : 0)].push(1); }
    return { A, B, pts };
  }

  /* ================================================================ lichaam ==== */
  function lichaam(V, k, spec, aan, T, vervangen) {
    const weg = vervangen || new Set();
    const sk = T.huid;
    /* grondschaduw: zacht, koel en donker; onder elke voet een hardere contactschaduw */
    const vL = k.j['bal1'], vR = k.j['bal-1'], hL = k.j['hiel1'], hR = k.j['hiel-1'];
    const xs = [vL[0], vR[0], hL[0], hR[0]], x0 = Math.min(...xs), x1 = Math.max(...xs);
    const gm = (x0 + x1) / 2 + 3, gb = (x1 - x0) / 2 + (k.kant === 'zij' ? 16 : 24);
    V.zet('grond', EG(gm, k.vloer + 1, gb + 10, 8.5, '#02040a', 0.62));
    if (V.lod > 0) for (const z of [1, -1]) {
      const a = k.j['hiel' + z], b = k.j['bal' + z], op = Math.max(0, k.vloer - Math.max(a[1], b[1]));
      if (op < 10) V.vlak('grond', ellips((a[0] + b[0]) / 2 + 1.5, k.vloer + 0.6, Math.abs(b[0] - a[0]) / 2 + 9, 2.6), '#02030a', 0.5 * (1 - op / 10));
    }
    const onder = tonenStof(stof(aan.onderKleur));
    if (!weg.has('broek')) { if (k.kant === 'zij') broekZij(V, k, aan, onder); else broekVoor(V, k, aan, onder); }
    if (!weg.has('schoenen')) for (const z of [1, -1]) schoen(V, k, z, aan);
    nek(V, k, sk);
    const bov = tonenStof(stof(aan.bovenKleur));
    const lang = aan.boven === 'lang';
    // huid van de armen onder een T-shirt (of de onderarm voor de romp)
    if ((!lang || weg.has('bovenlijf')) && !aan.jas) for (const z of [1, -1]) armHuid(V, k, z, sk);
    if (!weg.has('bovenlijf')) { if (k.kant === 'zij') shirtZij(V, k, aan, bov, sk); else shirtVoor(V, k, aan, bov, sk); }
    if (!weg.has('bovenlijf')) for (const z of [1, -1]) mouw(V, k, z, lang ? 2.02 : 0.56, bov, lang ? 'lang' : 'kort', 'mouwen', lang ? 1.7 : 2.3);
    if (aan.jas && !weg.has('jas')) {
      const jt = tonenStof(stof(aan.jas));
      if (k.kant === 'zij') jasZij(V, k, aan, jt, bov); else jasVoor(V, k, aan, jt, bov);
      for (const z of [1, -1]) mouw(V, k, z, 2.04, jt, 'jas', 'jasmouwen', 3.3, aan.jasMat);
    }
    for (const z of [1, -1]) hand(V, k, z, sk);
    zakken(V, k, aan, onder, aan.jas ? tonenStof(stof(aan.jas)) : bov);
  }

  /* ---------------------------------------------------------------- nek ---- */
  function nek(V, k, sk) {
    const cx = k.cx, H = (x, y) => k.Hs(k.H(x, y)), hoog = V.lod >= 2;
    if (k.kant === 'zij') {
      // nek opzij: schuin naar voren, met de schaduw onder de kaak
      const d = glad(W(k, [[cx - 6.4, k.yNek + 4], [cx - 7.4, k.yNek - 10], H(-8, 22), H(-4, 16), H(9, 20), H(9.5, 24), [...k.warp(cx + 6.8, k.yNek - 6)], [...k.warp(cx + 8, k.yNek + 4)]].map((p) => p.length > 2 ? p.slice(0, 2) : p)), true);
      V.vorm('nek', d, sk, { sx: 2.4, sy: 0.4, hx: 1, hy: 0.4, rw: 1, in: [F(glad([H(-4, 16), H(10, 21), H(9, 28), H(-2, 27)], true), sk.d, 0.55)], deel: 'nek' });
      return;
    }
    const nekTop = (sg) => H(sg * (k.NW + 0.3), 14);
    const nl = k.warp(cx - k.NW - 0.4, k.yNek - 1), nr = k.warp(cx + k.NW + 0.4, k.yNek - 1);
    const nbl = k.warp(cx - k.NW - 6.5, k.yNek + 7), nbr = k.warp(cx + k.NW + 6.5, k.yNek + 7), nm = k.warp(cx, k.yNek + 9);
    const d = glad([nekTop(-1), nl, nbl, nm, nbr, nr, nekTop(1), H(0, 12)], true);
    const inn = [];
    if (k.kant === 'voor') {
      // slagschaduw van kin en kaak, en de sternocleidomastoideus als twee zachte strepen naar het kuiltje
      inn.push(F(pad(H).M(-k.NW - 3, 13).Q(-1, 33, k.NW + 5, 17).L(k.NW + 6, 34).L(-k.NW - 3, 34).Z().d, sk.d, 0.8));
      inn.push(F(ellips(...H(k.NW * 0.8, 25), k.NW * 0.5, 8), sk.s, 0.42));
      if (V.lod >= 1) for (const sg of [-1, 1]) inn.push(S(glad([H(sg * (k.NW - 1.4), 20), lerpP(H(sg * 2.6, 30), nm, 0.4), [nm[0] + sg * 1.6, nm[1] - 1.6]]), sk.s, 0.7, sg > 0 ? 0.5 : 0.3));
      if (hoog && k.fig === 'm') inn.push(F(ellips(...H(0.5, 27), 1.5, 2.2), sk.h, 0.35));
    } else {
      // achterkant: haarlijn in de nek en een zachte groef in het midden
      inn.push(F(ellips(...H(k.NW * 0.7, 22), k.NW * 0.6, 9), sk.s, 0.4), S(glad([H(0, 16), H(0.2, 26)]), sk.s, 0.8, 0.35));
    }
    V.vorm('nek', d, sk, { sx: 3.2, sy: 0, hx: 1.2, hy: 0.4, in: inn, deel: 'nek' });
  }

  /* ---------------------------------------------------------------- armen ---- */
  function armHuid(V, k, z, sk) {
    const J = armKeten(k, z), zijde = schermZijde(k, z), mid = V.lod >= 1;
    const pl = plaats(k, z, 'onder'), los = pl === 'naast';
    const delen = los ? [[0.4, 2.02]] : [[0.4, 1.08], [0.92, 2.02]];
    delen.forEach(([van, tot], i) => {
      const p2 = i === 0 ? plaats(k, z, 'boven') : pl;
      const T = p2 === 'ver' ? ver(sk) : sk;
      const prof = armProfiel(k, 0, van, tot);
      const { A, B, pts } = buisVorm(J, prof, zijde, { rond: [0, 1.2] });
      const inn = [];
      const el = langs(J, 1);
      if (tot > 1.5) {
        inn.push(S(glad([[el.x - zijde * 3.4, el.y - 1], [el.x - zijde * 0.8, el.y + 1.4], [el.x + zijde * 1.8, el.y + 0.4]]), T.s, 0.8, mid ? 0.6 : 0));
        const p = langs(J, 1.3); inn.push(F(ellips(p.x - 2.2, p.y, 2.2, 6), T.h, 0.3));
        if (V.lod >= 2) inn.push(S(glad([langs(J, 1.45), langs(J, 1.8)].map((q) => [q.x - zijde * 1.2, q.y])), T.s, 0.5, 0.35));   // pees
      }
      const lijnD = glad(A, false) + glad(B.slice().reverse(), false);
      V.vorm(LAAG[p2].armen, glad(pts, true), T, { sx: 3.2, sy: 0.8, hx: 1.4, hy: 0.6, rw: zijde > 0 ? 1.2 : 0, lijnD, in: inn, dz: i * 0.01 });
    });
  }

  function mouw(V, k, z, tot, T0, soort, basisLaag, ruim, mat) {
    const J = armKeten(k, z), zijde = schermZijde(k, z), mid = V.lod >= 1, hoog = V.lod >= 2, leer = mat === 'leer', bomber = soort === 'jas' && !leer;
    const pl = plaats(k, z, 'onder');
    const gesplitst = tot > 1.2 && pl !== plaats(k, z, 'boven');
    const delen = gesplitst ? [[0, 1.1, plaats(k, z, 'boven')], [0.9, tot, pl]] : [[0, tot, plaats(k, z, 'boven')]];
    const zij = k.kant === 'zij';
    for (let di = 0; di < delen.length; di++) {
      const [van, eind, p2] = delen[di];
      const T = p2 === 'ver' ? ver(T0) : T0;
      const laag = LAAG[p2][basisLaag];
      const prof = armProfiel(k, ruim, van, eind);
      if (soort === 'kort') { const e = prof[prof.length - 1]; e[1] += 1.4; e[2] += 1.4; }
      if (bomber && eind > 1.8) { const e = prof[prof.length - 1]; e[1] -= 1.6; e[2] -= 1.6; }      // boord om de pols
      const z2 = buisZijden(J, prof, zijde), A = z2.A, B = z2.B;
      const e = langs(J, eind);
      const zoom = [[A[A.length - 1][0], A[A.length - 1][1], 1], [e.x + e.ux * 1.4, e.y + e.uy * 1.4], [B[B.length - 1][0], B[B.length - 1][1], 1]];
      let omtrek, lijnD;
      if (van === 0) {
        // mouwkop: binnen de schouderlijn, bol over de deltaspier
        const sh = J[0], kapB = [sh[0] + zijde * (soort === 'jas' ? 11.5 : 10.2) * (zij ? 0.6 : 1), sh[1] - 2.2];
        const kapM = [sh[0] + zijde * (zij ? 0 : 3), sh[1] - (soort === 'jas' ? 7.8 : 6.8)];
        const kapI = [sh[0] - zijde * (zij ? 9 : 5.5), sh[1] - (zij ? 3 : 5)];
        omtrek = [kapM, kapB].concat(A.slice(1, -1), zoom, B.slice(1, -1).reverse(), [kapI]);
        const binnenZicht = B.map((p, i) => [p, prof[i][0]]).slice(1, -1).filter(([, s]) => s > (zij ? 0.25 : 0.42)).map(([p]) => p).reverse();
        lijnD = glad([kapM, kapB].concat(A.slice(1, -1), zoom, binnenZicht), false);
      } else {
        const b = langs(J, van);
        omtrek = [[b.x - b.ux * 4, b.y - b.uy * 4]].concat(A.slice(0, -1), zoom, B.slice(0, -1).reverse());
        lijnD = null;
      }
      const inn = [];
      const el = langs(J, 1);
      if (eind > 1.2 && van < 1) {
        // plooien bij de elleboog: aan de binnenkant samengedrukt (drie korte), aan de buitenkant één lange boog
        plooi(inn, [[el.x - zijde * 5.4, el.y - 4.4], [el.x - zijde * 1.4, el.y - 1.8], [el.x + zijde * 3.2, el.y - 3.4]], T, 1.1, 0.75, mid);
        if (mid) plooi(inn, [[el.x - zijde * 4.6, el.y + 2.8], [el.x, el.y + 4.6], [el.x + zijde * 3.8, el.y + 2.2]], T, 0.95, 0.6, false);
        if (hoog) plooi(inn, [[el.x - zijde * 2.4, el.y - 9], [el.x + zijde * 1, el.y - 7.2], [el.x + zijde * 4.4, el.y - 9.4]], T, 0.8, 0.5, true);
        if (bomber && mid) {
          // gewatteerde bomber: twee extra zachte plooien op de bovenarm
          const q = langs(J, 0.55); plooi(inn, [[q.x - zijde * 6, q.y - 1], [q.x, q.y + 1.6], [q.x + zijde * 5, q.y - 0.6]], T, 0.9, 0.45, true);
        }
      }
      if (eind > 1.5) {
        // manchet of boord
        const mb = buisZijden(J, armProfiel(k, ruim, eind - (bomber ? 0.16 : 0.1), eind - (bomber ? 0.15 : 0.09)), zijde);
        const m0 = langs(J, eind - (bomber ? 0.16 : 0.1));
        inn.push(S(glad([mb.A[0], [m0.x + m0.ux, m0.y + m0.uy], mb.B[0]]), T.d, soort === 'jas' ? 1.3 : 0.9, 0.65));
        if (bomber && hoog) for (let i = 1; i < 5; i++) { const q = langs(J, eind - 0.16 + i * 0.032); inn.push(S(glad([[q.x - q.uy * zijde * 4, q.y + q.ux * zijde * 4], [q.x + q.uy * zijde * 4, q.y - q.ux * zijde * 4]]), T.s, 0.5, 0.35)); }
      } else if (soort === 'kort') {
        const mb = buisZijden(J, armProfiel(k, ruim + 1.4, eind - 0.08, eind - 0.07), zijde);
        inn.push(S(glad([mb.A[0], [e.x, e.y - 0.4], mb.B[0]]), T.d, 1, 0.5));
        plooi(inn, [[J[0][0] + zijde * 3.4, J[0][1] + 9], [J[0][0] + zijde * 5.4, J[0][1] + 15], [J[0][0] + zijde * 4.4, J[0][1] + 21]], T, 0.9, 0.5, mid);
      }
      if (van === 0) {
        // licht op de bovenarm aan de lichtkant; leer: korte harde glansstreep (30% van de lengte)
        const ba = langs(J, 0.32); inn.push(F(ellips(ba.x - 3.2, ba.y, 3.2, 9.5), T.h, zijde < 0 ? 0.4 : 0.22));
        if (leer) { const g0 = langs(J, 0.16), g1 = langs(J, 0.6); inn.push(S(glad([[g0.x - 2.8, g0.y], [g1.x - 3.6, g1.y]]), mix(T.h, '#ffffff', 0.55), 1.7, 0.6)); }
        if (hoog && soort !== 'kort') { const n0 = langs(J, 0.1), n1 = langs(J, 1.9); inn.push(S(glad([[n0.x + zijde * 1.5, n0.y], [el.x + zijde * 2.6, el.y], [n1.x + zijde * 1.2, n1.y]]), T.s, 0.5, 0.4)); }  // naad
      } else if (leer) { const g0 = langs(J, 1.15), g1 = langs(J, 1.5); inn.push(S(glad([[g0.x - 2, g0.y - 1.5], [g1.x - 2.4, g1.y - 1.5]]), mix(T.h, '#ffffff', 0.5), 1.4, 0.5)); }
      V.vorm(laag, glad(omtrek, true), T, { sx: zijde < 0 ? 4.8 : 4, sy: 1.4, hx: 1.6, hy: 0.9, rw: zijde < 0 ? 0 : leer ? 1.7 : 1.3, lijnD, in: inn, dz: di * 0.01, lo: lijnD ? 0 : 0.6 });
    }
  }

  /* ---------------------------------------------------------------- handen ---- */
  // Hand met losse duim (advies 10 §3.5): 0,75 kop lang, iets gedraaid zodat je de handrug schuin ziet, vingers in twee
  // groepen; vuist compact met knokkels; in de zak of onder de arm onzichtbaar.
  function hand(V, k, z, sk0) {
    const a = k.sk.armen[z], vorm = a.handVorm;
    if (vorm === 'zak' || vorm === 'onder') return;
    const zijde = schermZijde(k, z), s = k.hand;
    const pl = vorm === 'grijp' ? (k.kant === 'achter' ? 'ver' : 'voor') : plaats(k, z, 'onder');
    const sk = pl === 'ver' ? ver(sk0) : sk0;
    const pols = k.j['pols' + z], handP = k.j['hand' + z];
    let ux = handP[0] - pols[0], uy = handP[1] - pols[1]; let l = Math.hypot(ux, uy);
    if (l < 4) { const e = k.j['elleboog' + z]; ux = pols[0] - e[0]; uy = pols[1] - e[1]; l = Math.hypot(ux, uy) || 1; }
    ux /= l; uy /= l;
    const kort = Math.max(0.55, Math.min(1, l / (17 * s))) * (k.kant === 'zij' ? 0.92 : 0.86);       // naar je toe gericht: korter; vingers iets gekruld
    const smal = k.kant === 'zij' || vorm === 'grijp' ? 1 : 0.84;      // van voren zie je de duimkant: smaller
    const sg = zijde;
    const nx = uy * sg, ny = -ux * sg;
    const P = (u, v, h) => { const q = [pols[0] + (ux * u * kort + nx * v * smal) * s, pols[1] + (uy * u * kort + ny * v * smal) * s]; if (h) q.push(1); return q; };
    const mid = V.lod >= 1, hoog = V.lod >= 2, rand = sg > 0 ? 1 : 0;
    const laag = LAAG[pl].handen;
    if (vorm === 'vuist') {
      const massa = [P(-3, 5.6), P(4, 6.6), P(10, 7.4), P(15.5, 7), P(18.4, 4.6), P(19.2, 0.4), P(18, -4), P(14, -6.6), P(7, -7), P(0, -5.8), P(-3, -4.8)];
      const inn = [F(ellips(...P(9, 0.8), 4.2 * s, 5.2 * s), sk.h, 0.35)];
      if (mid) for (const v of [4.6, 1.6, -1.4]) inn.push(S(glad([P(15.4, v + 1.2), P(17.8, v - 0.2)]), sk.s, 0.7, 0.6));
      V.vorm(laag, glad(massa, true), sk, { sx: 2.6, sy: 1.1, hx: 1, hy: 0.6, rw: rand, in: inn, lo: 0.5 });
      const duim = [P(2, -5.2), P(8, -8.6), P(13, -8.6), P(16, -6.4), P(14, -4.8), P(8, -4.6)];
      V.vorm(laag, glad(duim, true), sk, { sx: 1.4, sy: 0.8, hx: 0.8, hy: 0.5, rw: 0, lijnD: glad(duim.slice(0, 5), false) });
      return;
    }
    // los, riem en grijp: de open hand (bij riem zonder duim: die zit achter de riem)
    const massa = [P(-4, 5.0), P(3, 5.9), P(9.5, 6.9), P(15, 7.0), P(19.2, 6.5), P(23, 5.5), P(25.6, 4.3), P(26.4, 3.1, 1),
      P(28.6, 2.6), P(30.0, 1.5), P(29.6, 0.7, 1), P(31.8, 0.1), P(33.0, -1.1), P(32.4, -2.1, 1), P(31.8, -3.1), P(30.4, -4.4), P(28.2, -5.2),
      P(24, -5.7), P(17, -6.5), P(10, -6.2), P(3, -5.2), P(-4, -4.6)];
    const inn = [];
    inn.push(F(ellips(...P(9.5, 1.6), 3.8 * s, 5.2 * s), sk.h, 0.4));
    if (hoog) for (const v of [4.6, 1.9, -0.9, -3.8]) inn.push(F(ellips(...P(16, v), 0.8 * s, 1.0 * s), sk.h, 0.3));
    inn.push(F(glad([P(24, -5.7), P(28.2, -5.2), P(31.8, -3.1), P(29.6, -2.6), P(25.4, -3.6)], true), sk.s, 0.5));
    inn.push(S(glad([P(21.4, 1.4), P(25.8, 1.2), P(29.6, 0.7)]), sk.d, 0.85, 0.85));
    inn.push(S(glad([P(20.6, 3.9), P(24.2, 3.6), P(26.4, 3.1)]), sk.d, 0.85, mid ? 0.8 : 0));
    inn.push(S(glad([P(21.6, -1.3), P(27.6, -1.6), P(32.4, -2.1)]), sk.d, 0.85, mid ? 0.8 : 0));
    if (mid) inn.push(S(glad([P(25, 5.2), P(28.4, 2.8), P(30.4, 0.9)]) + glad([P(27.8, 1.1), P(31.4, -0.6), P(33, -1.4)]), sk.s, 0.6, 0.55));   // vingerkootjes
    if (hoog) inn.push(S(glad([P(3.5, -1.6), P(9, -0.8), P(14.5, -0.6)]), sk.s, 0.45, 0.4), S(glad([P(4, 2.2), P(9.5, 2.8), P(14.5, 3.4)]), sk.s, 0.45, 0.3));
    V.vorm(laag, glad(massa, true, 0.9), sk, { sx: 2.4, sy: 1.1, hx: 1, hy: 0.6, rw: rand, in: inn, lijnD: glad(massa, false, 0.9) });
    if (vorm === 'riem') return;
    const duim = [P(1, -4.2), P(5.5, -7.4), P(11, -9.0), P(16, -9.2), P(20, -8.3), P(23.2, -6.6), P(24.0, -5.0), P(22.6, -4.2), P(19, -4.7), P(14.5, -4.4), P(9.5, -3.2), P(5, -2.2)];
    const dl = [F(ellips(...P(8.5, -6.2), 2.6 * s, 3.6 * s), sk.h, 0.35), F(glad([P(14.5, -4.4), P(19, -4.7), P(22.6, -4.2), P(20.5, -5.6), P(16, -5.7)], true), sk.s, 0.45)];
    if (mid) dl.push(S(glad([P(15.4, -9.1), P(16.4, -6.6), P(15.4, -4.5)]), sk.s, 0.55, 0.6));
    if (hoog) dl.push(F(glad([P(20.0, -7.9), P(22.9, -6.4), P(23.3, -5.2), P(21.2, -5.5), P(19.8, -6.8)], true), mix(sk.h, '#ffffff', 0.2), 0.6));
    V.vorm(laag, glad(duim, true), sk, { sx: 1.5, sy: 0.9, hx: 0.9, hy: 0.6, rw: rand * 0.7, in: dl, lijnD: glad(duim.slice(0, 9), false) });
  }

  /* ---------------------------------------------------------------- zakken ---- */
  // Handen in de zakken: de zakrand van wat er bovenop zit (jack of broek) valt over de pols, met een bobbel van de knokkels.
  function zakken(V, k, aan, onder, boven) {
    for (const z of [1, -1]) {
      const a = k.sk.armen[z];
      if (a.handVorm !== 'zak') continue;
      const p = k.j['pols' + z], zijde = schermZijde(k, z), T = aan.jas ? boven : onder;
      if (k.kant === 'zij' && z !== 1) continue;
      const pl = k.kant === 'achter' ? 'ver' : 'naast';
      if (pl === 'ver') continue;
      const w = 7.6 * k.s, x = p[0], y = p[1] + 1;
      const d = glad([[x - zijde * w, y - 2.6, 1], [x + zijde * w * 0.9, y - 5.4, 1], [x + zijde * w * 1.05, y + 3], [x, y + 6.2], [x - zijde * w * 1.1, y + 3.4]], true);
      const inn = [F(ellips(x + zijde * 1.5, y + 2, w * 0.7, 3.2), T.h, 0.32), S(glad([[x - zijde * w * 0.9, y + 1.8], [x + zijde * w * 0.6, y + 3.6]]), T.s, 0.8, 0.5)];
      V.vorm('zakrand', d, T, { sx: 1.6, sy: 1.2, hx: 0.8, hy: 0.6, rw: 0.6, in: inn, lijnD: glad([[x - zijde * w, y - 2.6], [x + zijde * w * 0.9, y - 5.4]], false) + glad([[x + zijde * w * 1.05, y + 3], [x, y + 6.2], [x - zijde * w * 1.1, y + 3.4]], false) });
    }
  }

  /* ---------------------------------------------------------------- shirt ---- */
  function shirtVoor(V, k, aan, T, sk) {
    const cx = k.cx, lang = aan.boven === 'lang', hoog = V.lod >= 2, mid = V.lod >= 1, achter = k.kant === 'achter';
    const ingestopt = !!aan.ingestopt || (k.houding === 'duim' && !aan.jas);
    const hem = ingestopt ? k.yH - 1 : k.yH + 12, l = 2;
    const R = rompHelft(k, l, hem);
    const hy = achter ? k.yNek - 3 : lang ? k.yNek + 0.6 : k.yNek + 3;
    const links = R.map(([x, y]) => [cx - x, y]), rechts = R.map(([x, y]) => [cx + x, y]).reverse();
    const zoom = ingestopt ? [[cx - k.HW - 1.6, hem, 1], [cx - k.HW * 0.4, hem + 0.4], [cx + k.HW * 0.4, hem + 0.4], [cx + k.HW + 1.6, hem, 1]]
      : [[cx - k.HW - 2, hem, 1], [cx - k.HW * 0.5, hem + 1.6], [cx - k.HW * 0.1, hem + 0.8], [cx + k.HW * 0.3, hem + 2], [cx + k.HW + 2, hem, 1]];
    const omtrek = [[cx - k.NW - 1.4, k.yNek - 4.6, 1]].concat(links.slice(1, -1), zoom, rechts.slice(1, -1),
      [[cx + k.NW + 1.4, k.yNek - 4.6, 1], [cx + k.NW * 0.55, hy - 0.6], [cx, hy], [cx - k.NW * 0.55, hy - 0.6]]);
    const d = glad(W(k, omtrek), true);
    const w = (x, y) => k.warp(x, y), wp = () => pad(w), inn = [];
    const gew = k.gew * (achter ? -1 : 1);
    // oksels en de slagschaduw van de armen op de zijkant (rechts dieper: daar valt geen licht)
    inn.push(F(ellips(...w(cx - k.CW + 2, k.yS + 26), 4, 10), T.d, 0.36), F(ellips(...w(cx + k.CW - 2, k.yS + 26), 4.6, 11), T.d, 0.52));
    inn.push(F(glad(W(k, [[cx + k.CW - 5, k.yS + 16], [cx + k.CW + 5, k.yS + 16], [cx + k.WW + 5, k.yH - 8], [cx + k.WW - 2.5, k.yH - 10], [cx + k.CW - 7, k.yS + 40]]), true), T.d, 0.34));
    inn.push(F(glad(W(k, [[cx - k.CW + 4, k.yS + 22], [cx - k.CW - 4, k.yS + 22], [cx - k.WW - 4, k.yH - 12], [cx - k.WW + 1.5, k.yH - 14]]), true), T.s, 0.35));
    if (!achter) {
      // borst: man twee borstspieren met een schaduw eronder; vrouw een schaduwband onder de buste en licht erboven
      if (k.borst > 0.5) {
        // buste: twee zachte vormen met licht linksboven en een schaduwsikkel eronder; geen omtrek (advies 10 §3.5)
        const r = 8 * (0.86 + 0.24 * k.zone.borst), by = k.yS + 25;
        for (const sg of [-1, 1]) {
          const bx = cx + sg * k.CW * 0.44;
          inn.push(F(wp().M(bx - r * 1.05, by + 1).Q(bx, by + r * 1.75, bx + r * 1.05, by + 1).Q(bx + r * 0.2, by + r * 1.05, bx - r * 1.05, by + 1).Z().d, T.s, sg > 0 ? 0.62 : 0.45));
          inn.push(F(ellips(...w(bx - r * 0.3, by - r * 0.25), r * 0.62, r * 0.48), T.h, sg < 0 ? 0.5 : 0.18));
        }
        inn.push(F(ellips(...w(cx + 0.6, by + r * 0.7), 1.4, r * 0.5), T.s, 0.3));
        if (mid) plooi(inn, [w(cx - k.CW + 3, by - 4), w(cx - k.CW * 0.6, by - 1), w(cx - k.CW * 0.44, by + 1)], T, 0.8, 0.35, false);
      } else {
        const by = k.yS + 27;
        inn.push(F(wp().M(cx - k.CW + 6, by + 2).Q(cx - 8, by + 7, cx - 1, by + 4.5).L(cx - 1, by + 6.5).Q(cx - 9, by + 9.5, cx - k.CW + 6, by + 4).Z().d, T.s, 0.4));
        inn.push(F(wp().M(cx + 1, by + 4.5).Q(cx + 8, by + 7, cx + k.CW - 6, by + 2).L(cx + k.CW - 6, by + 4.5).Q(cx + 9, by + 9.5, cx + 1, by + 6.5).Z().d, T.s, 0.55));
        inn.push(F(ellips(...w(cx - 11, by - 5), 8.6, 5.4), T.h, 0.36), F(ellips(...w(cx + 11, by - 5), 7.5, 5), T.h, 0.12));
      }
      // plooien vanuit de oksels naar de borst
      if (mid) for (const sg of [-1, 1]) plooi(inn, [w(cx + sg * (k.CW - 1), k.yS + 15), w(cx + sg * (k.CW - 6), k.yS + 20), w(cx + sg * (k.CW - 12), k.yS + 22)], T, 0.9, sg > 0 ? 0.55 : 0.4, sg < 0);
      // slagschaduw van een open jack op het shirt (rechts dieper), en van de kraag
      if (aan.jas) {
        for (const sg of [-1, 1]) { const vk = sg < 0 ? 7.5 : 9; inn.push(F(glad(W(k, [[cx + sg * (vk + 3), k.yS - 2], [cx + sg * (vk - 3.5), k.yS + 4], [cx + sg * (vk - 1.5), k.yS + 34], [cx + sg * (vk + 1), hem + 2], [cx + sg * (vk + 6), hem + 2]]), true), T.d, sg > 0 ? 0.75 : 0.5)); }
        inn.push(F(ellips(...w(cx + 1, hy + 2), k.NW + 6, 4.5), T.d, 0.6));
      }
      // slagschaduw van hals en kin op de borst
      inn.push(F(ellips(...w(cx + 2.4, hy + 3.2), k.NW + 4, 3.6), T.s, 0.5));
      if (k.buik > 3) inn.push(F(wp().M(cx - k.WW + 3, k.yH - 10).Q(cx, k.yH - 2, cx + k.WW - 2, k.yH - 10).Q(cx, k.yH + 1, cx - k.WW + 3, k.yH - 10).Z().d, T.s, 0.45));
    } else {
      // rug: schouderbladen, ruggengraat als zachte groef, en de trekplooi tussen de schouders
      for (const sg of [-1, 1]) inn.push(S(wp().M(cx + sg * 6, k.yS + 8).Q(cx + sg * 15, k.yS + 22, cx + sg * (k.CW - 4), k.yS + 30).d, T.s, 1, sg > 0 ? 0.5 : 0.35));
      inn.push(F(ellips(...w(cx - 12, k.yS + 12), 9, 6), T.h, 0.35), S(glad([w(cx, k.yS + 4), w(cx + 0.4, k.yS + 30), w(cx, k.yH - 8)]), T.s, 0.9, 0.4));
      inn.push(F(ellips(...w(cx + 1, k.yNek + 4), k.NW + 4, 3), T.s, 0.45));
    }
    // trekplooi van de hoge heup naar de borst (gewicht op één been) en plooien bij de zoom
    if (k.houding !== 'recht' && !k.cyclus) {
      const hx = cx + gew * (k.WW - 2), hy2 = k.yH - 14;
      plooi(inn, [w(hx, hy2), w(hx - gew * 7, hy2 - 9), w(hx - gew * 15, hy2 - 15)], T, 1.1, 0.55, mid);
      plooi(inn, [w(hx + gew, hy2 + 7), w(hx - gew * 7, hy2 + 1.5), w(hx - gew * 16, hy2 - 2)], T, 0.9, 0.45, false);
    }
    if (ingestopt) {
      // ingestopt: de stof bolt over de riem
      for (const sg of [-1, 1]) plooi(inn, [w(cx + sg * (k.HW - 3), hem - 5), w(cx + sg * (k.HW - 8), hem - 2.5), w(cx + sg * (k.HW - 13), hem - 5)], T, 0.9, 0.55, mid);
      inn.push(F(glad(W(k, [[cx - k.HW - 3, hem - 3], [cx + k.HW + 3, hem - 3], [cx + k.HW + 3, hem + 1], [cx - k.HW - 3, hem + 1]]), true), T.d, 0.4));
    } else {
      plooi(inn, [w(cx - k.HW + 2, hem - 2), w(cx - k.HW + 6, hem - 7), w(cx - k.HW + 11, hem - 1)], T, 0.9, 0.5, mid);
      plooi(inn, [w(cx + 5, hem - 1), w(cx + 9, hem - 7.5), w(cx + 15, hem - 2)], T, 0.9, 0.5, false);
      if (mid) inn.push(S(glad(W(k, [[cx - k.HW - 1.4, hem - 2.4], [cx, hem - 0.6], [cx + k.HW + 1.4, hem - 1.8]])), T.d, 0.8, 0.45));     // zoomnaad
    }
    // halsboord (rib)
    const hb = wp().M(cx - k.NW - 1.4, k.yNek - 4.6).Q(cx - k.NW * 0.4, hy + 0.4, cx, hy).Q(cx + k.NW * 0.4, hy + 0.4, cx + k.NW + 1.4, k.yNek - 4.6).d;
    inn.push(S(hb, T.d, 3.4, 0.34), S(verschuif(hb, 0, 1.6), T.h, mid ? 0.8 : 0, 0.4));
    if (hoog) inn.push(S(verschuif(hb, 0, 2.8), T.s, 0.5, 0.6));
    if (hoog) for (const sg of [-1, 1]) inn.push(S(glad(W(k, [[cx + sg * (k.NW + 4.5), k.yNek], [cx + sg * (k.SW * 0.74 + 2), k.yS - 2.4], [cx + sg * (k.SW - 0.4), k.yS + 1.6]])), T.s, 0.55, 0.5));   // schoudernaad
    V.vorm('bovenlijf', d, T, { sx: 7.5, sy: 2.4, hx: 2.6, hy: 1.6, rw: 1.6, in: inn, lo: 0.7 });
  }

  function shirtZij(V, k, aan, T) {
    const cx = k.cx, hoog = V.lod >= 2, mid = V.lod >= 1;
    const hem = k.yH + 12, rij = rompZij(k, 2, hem);
    const voor = rij.map(([y, f]) => [cx + f, y]), achter = rij.map(([y, , b]) => [cx + b, y]).reverse();
    const omtrek = voor.slice(1).concat([[cx + rij[rij.length - 1][1], hem + 1, 1], [cx, hem + 2], [achter[0][0], hem + 1, 1]], achter.slice(1, -1));
    omtrek.unshift([cx + 5, k.yNek - 2]);
    const d = glad(W(k, omtrek), true), w = (x, y) => k.warp(x, y), inn = [];
    // borst en buik in licht, rug in schaduw; de arm werpt een schaduw op de zij
    inn.push(F(ellips(...w(cx + 6, k.yS + 16), 8, 9), T.h, 0.35), F(glad(W(k, [[cx - 4, k.yS + 6], [cx + 4, k.yS + 6], [cx + 3, k.yH], [cx - 6, k.yH]]), true), T.s, 0.4));
    if (k.borst > 0.5) inn.push(F(glad(W(k, [[cx + 4, k.yS + 26], [cx + 18, k.yS + 25], [cx + 13, k.yS + 31], [cx + 4, k.yS + 30]]), true), T.s, 0.5));
    plooi(inn, [w(cx + 8, k.yH - 4), w(cx + 2, k.yH + 1), w(cx - 6, k.yH - 2)], T, 1, 0.5, mid);
    if (mid) plooi(inn, [w(cx - 10, k.yS + 34), w(cx - 6, k.yS + 40), w(cx - 8, k.yS + 48)], T, 0.9, 0.4, false);
    inn.push(S(glad(W(k, [[cx + 4, k.yNek - 3], [cx - 3, k.yNek - 1]])), T.d, 2.6, 0.4));
    if (hoog) inn.push(S(glad(W(k, [[cx - 1, k.yS + 18], [cx - 0.6, k.yH + 10]])), T.s, 0.55, 0.45));        // zijnaad
    V.vorm('bovenlijf', d, T, { sx: 6, sy: 2, hx: 2.2, hy: 1.4, rw: 1.4, in: inn, lo: 0.7 });
  }

  /* ---------------------------------------------------------------- jack ---- */
  function jasVoor(V, k, aan, T, bov) {
    const cx = k.cx, hoog = V.lod >= 2, mid = V.lod >= 1, leer = aan.jasMat === 'leer', achter = k.kant === 'achter';
    const open = !achter && (aan.jasOpen != null ? aan.jasOpen : (leer || k.houding === 'duim'));
    const hem = k.yH + (leer ? 15 : 12), l = 4.4;
    const R = rompHelft(k, l, hem);
    const w = (x, y) => k.warp(x, y), wp = () => pad(w);
    const band = !leer ? 6 : 0;                 // boord onderaan de bomber
    if (achter) {
      const pts = [[cx - k.NW - 2.6, k.yNek - 6, 1]].concat(R.slice(1, -1).map(([v, y]) => [cx - v, y]), [[cx - k.HW - 0.4 - l * 0.6, hem, 1], [cx, hem + 1.2],
        [cx + k.HW + 0.4 + l * 0.6, hem, 1]], R.slice(1, -1).reverse().map(([v, y]) => [cx + v, y]), [[cx + k.NW + 2.6, k.yNek - 6, 1], [cx, k.yNek - 7.4]]);
      const inn = [];
      for (const sg of [-1, 1]) plooi(inn, [w(cx + sg * 6, k.yS + 6), w(cx + sg * 15, k.yS + 20), w(cx + sg * (k.CW - 2), k.yS + 30)], T, 1.1, sg > 0 ? 0.55 : 0.4, sg < 0);
      inn.push(F(ellips(...w(cx - 13, k.yS + 12), 10, 7), T.h, 0.35));
      if (band) inn.push(F(glad(W(k, [[cx - k.HW - 3, hem - band], [cx + k.HW + 3, hem - band], [cx + k.HW + 3, hem + 2], [cx - k.HW - 3, hem + 2]]), true), T.s, 0.5),
        S(glad(W(k, [[cx - k.HW - 3, hem - band], [cx + k.HW + 3, hem - band]])), T.d, 1, 0.6));
      if (hoog) inn.push(S(glad(W(k, [[cx, k.yNek - 6], [cx, hem - band]])), T.s, 0.6, 0.5));
      if (leer) inn.push(S(glad(W(k, [[cx - k.CW + 6, k.yS + 12], [cx - k.CW + 9, k.yS + 26]])), mix(T.h, '#ffffff', 0.5), 1.6, 0.5));
      V.vorm('jas', glad(W(k, pts), true), T, { sx: 7, sy: 2.4, hx: 2.4, hy: 1.4, rw: leer ? 1.8 : 1.5, in: inn, lo: 0.8 });
      kraag(V, k, aan, T);
      return;
    }
    for (const sg of [1, -1]) {      // rechterpand eerst, het linker valt eroverheen
      const x = (v) => cx + sg * v;
      const vk = open ? (sg < 0 ? 7.5 : 9) : (sg < 0 ? -1.6 : 1.4);       // voorkant (dicht: de panden overlappen)
      const vkOnder = open ? vk + 5 : vk;
      const pts = [[x(k.NW + 2.6), k.yNek - 6.4, 1]].concat(R.slice(1, -1).map(([v, y]) => [x(v), y]), [[x(k.HW + 0.4 + l * 0.7), hem, 1],
        [x(vkOnder + 0.6), hem + 1.2, 1], [x(vk + (open ? 3 : 0.4)), k.yS + 30], [x(vk + (open ? 1.5 : 1)), k.yS + 6], [x(k.NW + 1.6), k.yNek - 1]]);
      const d = glad(W(k, pts), true), inn = [];
      inn.push(F(ellips(...w(x(k.CW - 1), k.yS + 27), 4.4, 10), T.d, 0.42));
      // borst licht, plooien van de oksel, de taille die trekt
      inn.push(F(ellips(...w(x(k.CW * 0.45), k.yS + 14), 8, 7), T.h, sg < 0 ? 0.38 : 0.12));
      if (mid) plooi(inn, [w(x(k.CW), k.yS + 15), w(x(k.CW - 6), k.yS + 21), w(x(k.CW - 11), k.yS + 23)], T, 1, sg > 0 ? 0.6 : 0.45, sg < 0);
      plooi(inn, [w(x(k.WW + 2), k.yS + 44), w(x(k.WW - 4), k.yS + 50), w(x(k.WW - 11), k.yS + 49)], T, 1.1, 0.55, mid);
      if (band) {
        // boord: donkerder rib met verticale streepjes, de stof bolt erboven
        inn.push(F(glad(W(k, [[x(k.HW + 6), hem - band], [x(vkOnder - 1), hem - band], [x(vkOnder - 1), hem + 2], [x(k.HW + 6), hem + 2]]), true), T.s, 0.55));
        inn.push(S(glad(W(k, [[x(k.HW + 6), hem - band], [x(vkOnder), hem - band]])), T.d, 1.1, 0.65));
        if (hoog) { let rb = ''; for (let v = vkOnder + 1.5; v < k.HW + 4; v += 2.2) { const a = w(x(v), hem - band + 0.8), b = w(x(v), hem + 0.6); rb += 'M' + pt(a) + 'L' + pt(b); } inn.push(S(rb, T.d, 0.5, 0.45)); }
        plooi(inn, [w(x(k.HW - 2), hem - band - 2), w(x(k.HW - 7), hem - band - 5), w(x(k.HW - 12), hem - band - 2)], T, 0.9, 0.5, false);
      }
      // rits of knopen langs de voorkant, schuine steekzak met paspel
      if (mid) inn.push(S(glad(W(k, [[x(vk + 1.4), k.yS + 6], [x(vk + (open ? 3.3 : 1.5)), k.yS + 30], [x(vkOnder + 1.9), hem - band]])), leer ? '#c4c8ce' : T.d, leer ? 1.1 : 0.9, 0.85));
      const zy = hem - band - 6;
      inn.push(S(wp().M(x(k.HW - 3), zy + 3).L(x(k.HW - 9), zy - 9).d, T.d, 1.5, 0.75), S(wp().M(x(k.HW - 2.2), zy + 3.4).L(x(k.HW - 8.2), zy - 8.6).d, T.h, mid ? 0.6 : 0, 0.45));
      if (hoog) inn.push(S(wp().M(x(k.NW + 4.4), k.yNek + 0.6).L(x(k.SW * 0.74 + l + 1), k.yS - 2).d, T.s, 0.6, 0.5));
      if (leer) {
        // leer: hoog contrast, korte harde glans op de bolste plek, schuine rits en een pas over de borst
        inn.push(S(glad(W(k, [[x(k.CW - 4), k.yS + 13], [x(k.CW - 6), k.yS + 29]])), mix(T.h, '#ffffff', 0.5), 1.7, 0.6));
        inn.push(F(ellips(...w(x(k.CW - 9), k.yS + 17), 2.4, 4.4), '#ffffff', 0.16));
        if (mid) inn.push(S(wp().M(x(vk + 2), k.yS + 9).Q(x(k.CW * 0.5), k.yS + 12, x(k.CW + 2), k.yS + 9).d, T.d, 0.8, 0.55));
      }
      V.vorm('jas', d, T, { sx: sg > 0 ? 7 : 5, sy: 2.2, hx: 2.4, hy: 1.4, rw: sg < 0 ? 0 : leer ? 1.9 : 1.5, in: inn, lo: sg > 0 ? 0.8 : 0 });
    }
    // open jack: de binnenkant (voering) als donkere strook langs de voorkant
    if (open) for (const sg of [-1, 1]) {
      const x = (v) => cx + sg * v, vk = sg < 0 ? 7.5 : 9;
      V.vlak('jas', glad(W(k, [[x(vk + 1.5), k.yS + 6], [x(vk - 1.5), k.yS + 8], [x(vk), k.yS + 30], [x(vk + 3.5), hem + 0.4], [x(vk + 5.6), hem + 1], [x(vk + 3), k.yS + 30]]), true), T.d, 0.9);
    }
    kraag(V, k, aan, T);
  }
  function kraag(V, k, aan, T) {
    const cx = k.cx, leer = aan.jasMat === 'leer', achter = k.kant === 'achter';
    if (achter) {
      const d = glad(W(k, [[cx - k.NW - 3, k.yNek - 9, 1], [cx + k.NW + 3, k.yNek - 9, 1], [cx + k.NW + 9, k.yNek + 1], [cx, k.yNek + 0.4], [cx - k.NW - 9, k.yNek + 1]]), true);
      V.vorm('kraag', d, T, { sx: 1.6, sy: 1.4, hx: 1, hy: 0.6, rw: 0.8, in: [S(glad(W(k, [[cx - k.NW - 6, k.yNek - 3], [cx + k.NW + 6, k.yNek - 3]])), T.s, 0.7, 0.5)] });
      return;
    }
    for (const sg of [-1, 1]) {
      const x = (v) => cx + sg * v;
      const pts = leer
        ? [[x(k.NW + 0.6), k.yNek - 8.5, 1], [x(k.NW + 6), k.yNek - 5.5], [x(k.NW + 13), k.yNek + 4], [x(k.NW + 9), k.yNek + 13, 1], [x(sg < 0 ? 9 : 11), k.yS + 14, 1], [x(k.NW + 2.6), k.yNek - 1]]
        : [[x(k.NW + 0.6), k.yNek - 8.6, 1], [x(k.NW + 5.6), k.yNek - 6.4], [x(k.NW + 8.6), k.yNek - 1.4], [x(k.NW + 6), k.yNek + 2.6, 1], [x(2.5), k.yNek + 4, 1], [x(k.NW + 1.6), k.yNek - 2.5]];
      const inn = [F(glad(W(k, [[x(k.NW + 1), k.yNek - 6], [x(k.NW + 5), k.yNek - 3], [x(k.NW + 3), k.yNek]]), true), T.d, 0.4)];
      if (!leer && V.lod >= 2) for (let i = 1; i < 5; i++) inn.push(S(glad(W(k, [[x(k.NW + 0.6 + i * 1.6), k.yNek - 7.6 + i * 0.4], [x(k.NW + i * 1.2), k.yNek + 2]])), T.s, 0.45, 0.4));
      V.vorm('kraag', glad(W(k, pts), true), leer ? T : T, { sx: 2.2, sy: 1.2, hx: 1, hy: 0.8, rw: 1, in: inn });
    }
  }
  function jasZij(V, k, aan, T) {
    const cx = k.cx, hoog = V.lod >= 2, mid = V.lod >= 1, leer = aan.jasMat === 'leer';
    const hem = k.yH + (leer ? 15 : 12), rij = rompZij(k, 4.4, hem), band = leer ? 0 : 6;
    const voor = rij.map(([y, f]) => [cx + f, y]), achter = rij.map(([y, , b]) => [cx + b, y]).reverse();
    const omtrek = [[cx + 6, k.yNek - 7]].concat(voor.slice(1), [[cx + rij[rij.length - 1][1], hem + 1, 1], [achter[0][0], hem + 1, 1]], achter.slice(1, -1), [[cx - 8, k.yNek - 8]]);
    const w = (x, y) => k.warp(x, y), inn = [];
    inn.push(F(ellips(...w(cx + 7, k.yS + 15), 8, 9), T.h, 0.35), F(glad(W(k, [[cx - 5, k.yS + 4], [cx + 3, k.yS + 4], [cx + 2, hem], [cx - 7, hem]]), true), T.s, 0.45));
    if (band) inn.push(F(glad(W(k, [[cx - 20, hem - band], [cx + 20, hem - band], [cx + 20, hem + 2], [cx - 20, hem + 2]]), true), T.s, 0.55), S(glad(W(k, [[cx - 20, hem - band], [cx + 20, hem - band]])), T.d, 1.1, 0.6));
    plooi(inn, [w(cx + 10, k.yH - 8), w(cx + 3, k.yH - 3), w(cx - 6, k.yH - 7)], T, 1.1, 0.55, mid);
    if (mid) inn.push(S(glad(W(k, [[cx + rij[3][1] + 3.6, k.yS + 8], [cx + rij[5][1] + 3.4, k.yH - 10], [cx + rij[6][1] + 3.6, hem - band]])), leer ? '#c4c8ce' : T.d, 0.9, 0.8));
    if (leer) inn.push(S(glad(W(k, [[cx + 10, k.yS + 8], [cx + 13, k.yS + 26]])), mix(T.h, '#ffffff', 0.5), 1.6, 0.55));
    if (hoog) inn.push(S(glad(W(k, [[cx - 2, k.yS + 16], [cx - 1, hem - band]])), T.s, 0.6, 0.45));
    V.vorm('jas', glad(W(k, omtrek), true), T, { sx: 6, sy: 2.2, hx: 2.2, hy: 1.4, rw: leer ? 1.8 : 1.5, in: inn, lo: 0.8 });
    // kraag opzij
    V.vorm('kraag', glad(W(k, [[cx + 7, k.yNek - 9, 1], [cx - 9.5, k.yNek - 10, 1], [cx - 10, k.yNek + 1], [cx + 9, k.yNek + 3]]), true), T, { sx: 1.6, sy: 1.2, hx: 0.8, hy: 0.6, rw: 0.8 });
  }

  /* ---------------------------------------------------------------- broek ---- */
  // Broekpijp per been (zodat elke houding en elke stap klopt), daarover het zitvlak van tailleband tot kruis.
  function broekProfiel(k, aan, zij) {
    const jeans = aan.onder === 'jeans', L = k.beenL, Lz = Math.sqrt(k.zone.heup), r = jeans ? 1.4 : 2;
    if (zij) return [[0, 17 * Lz + r, 15 * Lz + r], [0.35, 13.4 * L + r, 13.8 * L + r], [0.8, 10.4 * L + r, 10.6 * L + r], [1, 9.6 * L + r, 10.2 * L + r],
      [1.3, 10 * L + r, 8.8 * L + r], [1.75, 8.6 * L + r, 8.4 * L + r], [2.1, 9 * L + r, 9 * L + r]];
    return [[0, k.HW * 0.5 + 2.8, k.HW * 0.5 + 1.2], [0.3, 13.6 * Lz + r, 11.8 * Lz + r], [0.8, 10.8 * L + r, 10 * L + r], [1, 9.6 * L + r, 9.2 * L + r],
      [1.3, 9.8 * L + r, 9.6 * L + r], [1.75, 8.8 * L + r, 8.6 * L + r], [2.1, 9.4 * L + r, 9.2 * L + r]];
  }
  function pijp(V, k, z, aan, T0, laag, dz) {
    const zij = k.kant === 'zij', jeans = aan.onder === 'jeans', mid = V.lod >= 1, hoog = V.lod >= 2;
    const J = beenKeten(k, z), zijde = schermZijde(k, z);
    const e = k.j['enkel' + z], kn = k.j['knie' + z], hp = k.j['heup' + z];
    // de pijp valt over de schoen (een knik boven de zoom); de zoom hangt in het midden iets lager
    const tot = 2 + (zij ? 6 : 3.5) / 40;
    const prof = broekProfiel(k, aan, zij).map((p) => p.slice()); const pe = prof[prof.length - 1]; pe[0] = tot; pe[1] += 1.2; pe[2] += 1.2;
    const T = laag.endsWith('-ver') ? ver(T0) : T0;
    const z2 = buisZijden(J, prof, zijde), A = z2.A, B = z2.B, n = A.length - 1;
    const eM = langs(J, tot), zak = zij ? [eM.x + 2, eM.y + 1.6] : [eM.x, eM.y + 3.2];
    const pts = A.map((p, i) => (i === n ? [p[0], p[1], 1] : p)).concat([zak, [B[n][0], B[n][1], 1]], B.slice(0, n).reverse());
    const lijnD = glad(A.concat([zak, B[n]]), false) + glad(B.slice(1).reverse(), false);
    const inn = [];
    // knie: plooien die de buiging volgen; bij gebogen knie meer en dieper
    const buig = Math.abs(Math.atan2(kn[0] - hp[0], kn[1] - hp[1]) - Math.atan2(e[0] - kn[0], e[1] - kn[1]));
    const k1 = langs(J, 1);
    const dwars = (q, w0, w1) => [[q.x - q.uy * zijde * -w0, q.y + q.ux * zijde * -w0], [q.x, q.y + 1.2], [q.x - q.uy * zijde * w1, q.y + q.ux * zijde * w1]];
    plooi(inn, dwars(k1, 5, 4.5), T, 1, 0.55 + Math.min(0.3, buig), mid);
    if (mid) plooi(inn, dwars(langs(J, 0.9), 4, 3.5).map(([x, y]) => [x, y - 2]), T, 0.8, 0.4, false);
    if (buig > 0.35 && mid) plooi(inn, dwars(langs(J, 1.12), 5, 5), T, 1, 0.6, false);
    // ophoping op de schoen (stapelplooien)
    const o1 = langs(J, 1.82), o2 = langs(J, 1.92);
    plooi(inn, dwars(o1, 4.5, 4.5), T, 0.9, 0.55, mid);
    if (mid) plooi(inn, dwars(o2, 5, 4), T, 0.8, 0.5, false);
    // licht op de dij en het scheenbeen aan de lichtkant
    const d1 = langs(J, 0.45); inn.push(F(ellips(d1.x - 3, d1.y, 3.6, 12), T.h, zijde < 0 || zij ? 0.32 : 0.16));
    if (jeans) {
      inn.push(F(ellips(k1.x - 1.4, k1.y - 4, 4, 9), T.h, 0.24));     // slijtplek op de knie
      if (mid) inn.push(S(glad(A.slice(0, n).map((p) => [p[0] - zijde * 1.4, p[1]])), T.h, 0.6, 0.5));      // zijnaad een tint lichter
      if (hoog) { let dn = ''; const bb = omhulsel(glad(pts, true)); for (let x0 = bb[0] - 140; x0 < bb[2]; x0 += 2.6) dn += 'M' + r1(x0) + ' ' + r1(bb[3]) + 'L' + r1(x0 + (bb[3] - bb[1]) * 0.7) + ' ' + r1(bb[1]); inn.unshift(S(dn, T.h, 0.45, 0.12)); }
    } else {
      inn.push(S(glad([langs(J, 0.25), langs(J, 1), langs(J, 1.9)].map((q) => [q.x - zijde * 0.6, q.y])), T.h, 0.8, 0.5));    // vouw
    }
    V.vorm(laag, glad(pts, true), T, { sx: zij ? 4 : 4.6, sy: 1.4, hx: 1.8, hy: 0.9, rw: zijde > 0 || zij ? 1.4 : 0.6, lijnD, in: inn, dz });
  }
  function broekVoor(V, k, aan, T) {
    const cx = k.cx, jeans = aan.onder === 'jeans', mid = V.lod >= 1, hoog = V.lod >= 2, achter = k.kant === 'achter';
    // pijpen: het verste been eerst (lopen naar je toe), anders het standbeen
    const zs = [1, -1].sort((a, b) => k.j['knie' + a][2] - k.j['knie' + b][2]);
    zs.forEach((z, i) => pijp(V, k, z, aan, T, 'broek', i * 0.01));
    // zitvlak
    const hm = k.yKr + 1;
    const P = [[cx - k.HW - 1.4, k.yH - 6, 1], [cx - k.HW - 2.4, k.yH + 4], [cx - k.HW * 0.96 - 1, hm - 6], [cx - k.HW * 0.6, hm + 2],
      [cx, hm + 3.5], [cx + k.HW * 0.6, hm + 2], [cx + k.HW * 0.96 + 1, hm - 6], [cx + k.HW + 2.4, k.yH + 4], [cx + k.HW + 1.4, k.yH - 6, 1], [cx, k.yH - 4.6]];
    const pts = W(k, P);
    const w = (x, y) => k.warp(x, y), wp = () => pad(w), inn = [];
    const lijnD = glad(pts.slice(0, 3).map((p) => p.slice(0, 2)), false) + glad(pts.slice(6, 9).map((p) => p.slice(0, 2)), false);
    // kruis: schaduw tussen de benen, plooien die naar het kruis trekken
    inn.push(F(wp().M(cx - 5, hm - 4).Q(cx, hm + 4, cx + 5, hm - 4).L(cx + 4, hm + 6).L(cx - 4, hm + 6).Z().d, T.d, 0.5));
    for (const sg of [-1, 1]) plooi(inn, [w(cx + sg * 3, hm - 2), w(cx + sg * 8, hm - 8), w(cx + sg * 14, hm - 12)], T, 0.9, 0.5, mid && sg < 0);
    inn.push(F(ellips(...w(cx - k.HW * 0.5, k.yH + 6), 6, 7), T.h, 0.22));
    // slagschaduw van de zoom van shirt of jack
    const zoomY = aan.jas ? k.yH + (aan.jasMat === 'leer' ? 15 : 12) : (aan.ingestopt || (k.houding === 'duim' && !aan.jas)) ? k.yH - 1 : k.yH + 12;
    inn.push(F(glad(W(k, [[cx - k.HW - 6, zoomY - 4], [cx + k.HW + 6, zoomY - 4], [cx + k.HW + 6, zoomY + 3.6], [cx, zoomY + 5.2], [cx - k.HW - 6, zoomY + 2.6]]), true), T.d, 0.44));
    // tailleband, riemlussen, gulp en zakken
    const band = wp().M(cx - k.HW - 1.4, k.yH - 6).L(cx + k.HW + 1.4, k.yH - 6).L(cx + k.HW + 1.6, k.yH - 0.6).L(cx - k.HW - 1.6, k.yH - 0.6).Z().d;
    inn.push(F(band, T.s, 0.4), S(wp().M(cx - k.HW - 1.5, k.yH - 0.6).L(cx + k.HW + 1.5, k.yH - 0.6).d, T.d, 0.8, 0.6));
    if (!achter) {
      inn.push(S(wp().M(cx + 1.6, k.yH - 0.6).L(cx + 1.6, hm - 7).Q(cx + 1.2, hm - 2.5, cx - 2.6, hm - 3.5).d, T.d, 0.9, 0.65));
      for (const sg of [-1, 1]) inn.push(S(wp().M(cx + sg * (k.HW - 0.6), k.yH + 1).Q(cx + sg * (k.HW - 6), k.yH + 2.4, cx + sg * (k.HW - 10.5), k.yH - 0.6).d, T.d, 1, 0.75));
      if (jeans && hoog) {
        for (const sg of [-1, 1]) inn.push(S(wp().M(cx + sg * (k.HW + 0.2), k.yH + 3.4).Q(cx + sg * (k.HW - 6), k.yH + 4.6, cx + sg * (k.HW - 11.5), k.yH + 1).d, '#c79a2e', 0.45, 0.6));
        inn.push(S(wp().M(cx + 3.8, k.yH).L(cx + 3.8, hm - 7).Q(cx + 3.2, hm - 0.8, cx - 1.6, hm - 1.4).d, '#c79a2e', 0.45, 0.55));
        inn.push(S(wp().M(cx + k.HW - 9, k.yH + 1).L(cx + k.HW - 7, k.yH + 6).d, T.d, 0.6, 0.6));      // muntzakje
      }
      if (jeans && mid) inn.push(F(ellips(...w(cx + 0.4, k.yH - 3.3), 1.3, 1.3), '#b49a5a', 0.9));      // knoop
    } else {
      // achterzakken en de pas (jeans), of een enkele paspelzak (pantalon)
      for (const sg of [-1, 1]) {
        const px = cx + sg * k.HW * 0.5, py = k.yH + 5;
        if (jeans) {
          inn.push(S(glad(W(k, [[px - 6.5, py], [px - 6, py + 11], [px, py + 14], [px + 6, py + 11], [px + 6.5, py]])) + 'Z', T.d, 0.9, 0.7));
          if (hoog) inn.push(S(glad(W(k, [[px - 5.4, py + 1], [px - 5, py + 10.4], [px, py + 13], [px + 5, py + 10.4], [px + 5.4, py + 1]])), '#c79a2e', 0.45, 0.55));
        } else inn.push(S(glad(W(k, [[px - 5, py + 2], [px + 5, py + 2]])), T.d, 1.1, 0.7));
      }
      if (jeans) inn.push(S(glad(W(k, [[cx - k.HW - 1, k.yH + 2], [cx, k.yH + 6.5], [cx + k.HW + 1, k.yH + 2]])), T.d, 0.8, 0.6));
      inn.push(S(glad(W(k, [[cx, k.yH], [cx, hm - 2]])), T.d, 0.9, 0.6));
    }
    if (mid) for (const sg of [-1, 1]) for (const f of [0.18, 0.62]) inn.push(F(glad(W(k, [[cx + sg * k.HW * f - 1, k.yH - 6.6], [cx + sg * k.HW * f + 1, k.yH - 6.6], [cx + sg * k.HW * f + 1, k.yH + 0.4], [cx + sg * k.HW * f - 1, k.yH + 0.4]]), true), T.s, 0.6));   // lussen
    V.vorm('broek', glad(pts, true), T, { sx: 5, sy: 1.4, hx: 1.8, hy: 0.8, rw: 1.4, lijnD, in: inn, dz: 0.05 });
    riem(V, k, aan, false);
  }
  function riem(V, k, aan, zij) {
    const cx = k.cx, mid = V.lod >= 1;
    const zichtbaar = (aan.onder !== 'jeans') || aan.ingestopt || (k.houding === 'duim');
    if (!zichtbaar) return;
    const rm = tonenStof(stof('bruin')), w = (x, y) => k.warp(x, y);
    const x0 = zij ? cx - 16.4 * k.diepte.heup - 2.2 : cx - k.HW - 1.6, x1 = zij ? cx + 16.4 * k.diepte.heup + 2 + k.buik * 0.6 : cx + k.HW + 1.6;
    V.vorm('broek', pad(w).M(x0, k.yH - 5.8).L(x1, k.yH - 5.8).L(x1, k.yH - 1.4).L(x0, k.yH - 1.4).Z().d, rm, { sx: 1, sy: 1, hx: 0.6, hy: 0.4, rw: 0.6, lw: 1, dz: 0.1 });
    if (k.kant === 'voor' || zij) {
      const g = k.warp(zij ? x1 - 4 : cx + 0.4, k.yH - 3.6), mt = tonenVlak(M.METAAL.staal);
      V.vorm('broek', pad().M(g[0] - 3.2, g[1] - 2.8).L(g[0] + 3.2, g[1] - 2.8).L(g[0] + 3.2, g[1] + 2.8).L(g[0] - 3.2, g[1] + 2.8).Z().d, mt,
        { sx: 0.8, sy: 0.6, hx: 0.6, hy: 0.6, rw: 0.5, lw: 1, dz: 0.11, in: mid ? [F(pad().M(g[0] - 1.7, g[1] - 1.4).L(g[0] + 1.7, g[1] - 1.4).L(g[0] + 1.7, g[1] + 1.4).L(g[0] - 1.7, g[1] + 1.4).Z().d, '#3a2a1e', 0.9)] : [] });
    }
  }
  function broekZij(V, k, aan, T) {
    const cx = k.cx, jeans = aan.onder === 'jeans', mid = V.lod >= 1, hoog = V.lod >= 2;
    // verre been eerst en donkerder, dan het nabije
    pijp(V, k, -1, aan, T, 'broek-ver', 0);
    pijp(V, k, 1, aan, T, 'broek', 0);
    const d = k.diepte, v = k.borst;
    const voor = 16.4 * d.heup + 1.6 + k.buik * 0.6, rug = 16.4 * d.heup + 1.6 + v * 2, bil = 19.8 * d.heup + 1.8 + v * 3;
    const P = [[cx + voor, k.yH - 6, 1], [cx + voor + 0.6, k.yH + 4], [cx + voor - 1, k.yKr - 2], [cx + 5, k.yKr + 6], [cx - 6, k.yKr + 8], [cx - bil + 1, k.yKr - 1],
      [cx - bil, k.yH + 6], [cx - rug, k.yH - 6, 1]];
    const pts = W(k, P), w = (x, y) => k.warp(x, y), inn = [];
    inn.push(F(ellips(...w(cx - bil + 5, k.yKr - 2), 6, 5), T.s, 0.45), F(ellips(...w(cx + 4, k.yH + 6), 6, 7), T.h, 0.25));
    plooi(inn, [w(cx + voor - 2, k.yKr - 3), w(cx + 2, k.yKr + 1), w(cx - 4, k.yKr + 6)], T, 0.9, 0.5, mid);
    const band = pad(w).M(cx - rug, k.yH - 6).L(cx + voor, k.yH - 6).L(cx + voor + 0.2, k.yH - 0.6).L(cx - rug - 0.2, k.yH - 0.6).Z().d;
    inn.push(F(band, T.s, 0.4));
    if (jeans) inn.push(S(glad(W(k, [[cx - bil + 1.6, k.yH + 5], [cx - bil + 2.4, k.yH + 15], [cx - bil + 8, k.yH + 15.6]])), T.d, 0.9, 0.65));     // achterzak
    inn.push(S(glad(W(k, [[cx + voor - 1, k.yH + 1], [cx + voor - 6, k.yH + 6]])), T.d, 1, 0.7));        // voorzak
    if (hoog) inn.push(S(glad(W(k, [[cx - 1, k.yH - 1], [cx - 0.4, k.yKr + 2]])), jeans ? '#c79a2e' : T.s, 0.45, 0.6));
    V.vorm('broek', glad(pts, true), T, { sx: 4.5, sy: 1.4, hx: 1.6, hy: 0.8, rw: 1.2, lijnD: glad(pts.slice(0, 4).map((p) => p.slice(0, 2)), false) + glad(pts.slice(4).map((p) => p.slice(0, 2)), false), in: inn, dz: 0.05 });
    riem(V, k, aan, true);
  }

  /* ---------------------------------------------------------------- schoenen ---- */
  // Sneakers met een dikke tussenzool en neuskap, of nette schoenen met glans. Opzij een profiel langs de voet (hiel, bal,
  // teen uit het skelet, dus elke stap klopt); van voren en van achteren een kop- of hielaanzicht met de teen naar buiten.
  function schoen(V, k, z, aan) {
    const net = aan.schoen === 'net', mid = V.lod >= 1, hoog = V.lod >= 2;
    const zij = k.kant === 'zij', verre = zij && z === -1;
    let T = tonenStof(stof(aan.schoenKleur));
    let zt = net ? tonenStof('#2a211c') : tonenStof(mix(stof(aan.schoenKleur), '#ecebe6', aan.schoenKleur === 'zwart' ? 0.12 : 0.86));
    if (verre) { T = ver(T); zt = ver(zt); }
    const laag = verre ? 'schoenen-ver' : 'schoenen';
    let s = k.voet / 47;
    if (zij) {
      const hl = k.j['hiel' + z], tn = k.j['teen' + z];
      let ux = tn[0] - hl[0], uy = tn[1] - hl[1]; const l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l;
      // lokaal: u langs de voet vanaf de hiel (0..47), v omlaag (+); de zool ligt op v = 0
      const Q = (u, v) => [hl[0] + (ux * u - uy * v) * s, hl[1] + (uy * u + ux * v) * s];
      const boven = net
        ? [Q(-1, -3), Q(-1.6, -12), Q(2, -17), Q(9, -18), Q(15, -15.6), Q(26, -11.4), Q(38, -8), Q(45, -5.4), Q(48.5, -2.2), Q(48, 0.2), Q(-0.6, 0.2)]
        : [Q(-1.6, -3), Q(-2, -13), Q(1.6, -19.4), Q(8.6, -20), Q(13, -17), Q(24, -13.4), Q(36, -10), Q(44, -7.6), Q(49, -4), Q(49.4, -1), Q(-1, -1)];
      const inn = [];
      if (!net) {
        inn.push(F(glad([Q(30, -10.8), Q(44, -7.6), Q(49, -4), Q(49.4, -1.4), Q(40, -2.4), Q(31, -4)], true), T.s, 0.35));        // neuskap
        inn.push(S(glad([Q(4, -6.6), Q(16, -9.6), Q(30, -6.4)]), T.s, 0.9, 0.6));                                            // zijpaneel
        if (mid) for (let i = 0; i < 4; i++) inn.push(S(glad([Q(14 + i * 4.2, -16.2 + i * 1.1), Q(16.2 + i * 4.2, -14 + i * 1.1)]), T.d, 0.9, 0.8));   // veters
        inn.push(F(ellips(...Q(8, -12), 4, 3), T.h, 0.4));
      } else {
        inn.push(S(glad([Q(20, -13.4), Q(26, -10.8), Q(34, -10.4)]), T.d, 0.8, 0.6), S(glad([Q(30, -9.4), Q(42, -6.4)]), mix(T.h, '#ffffff', 0.5), 1.4, 0.6));
      }
      V.vorm(laag, glad(boven, true), T, { sx: 2.6, sy: 1.4, hx: 1, hy: 0.7, rw: 1, in: inn, lo: 0.5 });
      const zool = net ? [Q(-1, -1), Q(48.4, -0.8), Q(48.6, 1.6), Q(-0.8, 1.8)] : [Q(-2.6, -4.4), Q(4, -4.6), Q(48, -3.2), Q(51, -1.6), Q(50.4, 2.4), Q(-2, 2.6)];
      const zi = net ? [] : [S(glad([Q(-2, 0.4), Q(50.4, 0.6)]), mix(zt.d, '#202020', 0.3), 0.9, 0.7)];
      V.vorm(laag, glad(zool, true, 0.6), zt, { sx: 1.2, sy: 0.8, hx: 0.5, hy: 0.4, rw: 0.6, lw: 1.2, in: zi });
      return;
    }
    // voor en achter: van voren breder dan de voet lang lijkt (de neus komt naar je toe)
    s *= 1.3;
    const achter = k.kant === 'achter';
    const zijde = schermZijde(k, z), en = k.j['enkel' + z], tn = k.j['teen' + z], hl = k.j['hiel' + z];
    const sp = klem((tn[0] - en[0]) / (k.voet * 0.6) * zijde, -0.2, 1) + 0.25;       // hoe ver de teen naar buiten wijst
    const naarJe = achter ? 0 : klem((tn[2] - hl[2]) / k.voet, -1, 1);
    const ax = en[0], vl = Math.max(k.j['hiel' + z][1], k.j['bal' + z][1]) + 1;
    const ay = vl - 19 * s;
    const P = (u, v) => [ax + zijde * u * s, ay + v * s];
    const inn = [];
    let boven, zool;
    if (!achter) {
      const lng = 0.75 + 0.25 * naarJe;
      boven = net
        ? [P(-5.4, -2), P(5.4, -2.6), P(6.8, 4), P(6.6 + 6 * sp, 11.5), P(3.6 + 9 * sp, 16.6), P(-1.6 + 8 * sp, 17.8), P(-6.8 + 3 * sp, 15), P(-7.4, 8), P(-6.6, 2)]
        : [P(-6.4, -4.2), P(6.4, -4.8), P(8.2, 1), P(9.8, 7), P(10.8 + 4 * sp, 12), P(8.6 + 7 * sp, 16.4), P(1.4 + 8 * sp, 18), P(-6 + 4 * sp, 16.8), P(-9.8, 12.4), P(-9.6, 6), P(-8.2, 0)];
      zool = net
        ? [P(-7.8, 10), P(-7 + 3 * sp, 16.4), P(-1.6 + 8 * sp, 19.4), P(4.2 + 9 * sp, 18.6), P(7.4 + 6 * sp, 13), P(7.2 + 6 * sp, 11), P(3.8 + 9 * sp, 15.6), P(-1.6 + 8 * sp, 16.6), P(-6.4 + 3 * sp, 13.6), P(-7, 9)]
        : [P(-10.6, 12.6), P(-10.8, 17), P(-7 + 3 * sp, 20.8), P(1.4 + 8 * sp, 22.2), P(9.4 + 6 * sp, 20.8), P(11.8 + 5 * sp, 16.4), P(11.4 + 4 * sp, 12.4), P(8.6 + 7 * sp, 16.6), P(1.4 + 8 * sp, 18.4), P(-6 + 4 * sp, 17.2), P(-10, 12.4)];
      if (!net) {
        // neus (teenkap) als eigen bolle vorm, tong, veters gekruist, de wreef in schaduw
        const neus = [P(-7.4 + 3 * sp, 12.2), P(1.4 + 7 * sp, 10.6), P(9.4 + 5 * sp, 12), P(8.6 + 7 * sp, 16.4), P(1.4 + 8 * sp, 18), P(-6 + 4 * sp, 16.8)];
        inn.push(F(glad(neus, true), T.s, 0.32), S(glad(neus.slice(0, 3)), T.s, 0.9, 0.75), F(ellips(...P(-1 + 6 * sp, 13.6), 3.2 * s, 1.6 * s), T.h, 0.55));
        inn.push(F(glad([P(-3.2, -6.2), P(3.4, -6.6), P(3.6, 2.4), P(-3.4, 2.8)], true), T.h, 0.5), S(glad([P(-3.2, -6.2), P(3.4, -6.6)]), T.s, 0.8, 0.6));
        let vt = '';
        for (let i = 0; i < (mid ? 3 : 2); i++) { const v = -1.6 + i * 3.4, du = sp * (v + 2) * 0.35; vt += glad([P(-3.4 + du, v), P(3.4 + du, v + 2.2)]) + glad([P(3.4 + du, v), P(-3.4 + du, v + 2.2)]); }
        inn.push(S(vt, T.d, 0.9, 0.85));
        inn.push(F(glad([P(-9.4, 5), P(-4, 9.6), P(-6.6 + 3 * sp, 12)], true), T.s, 0.45), F(glad([P(9.6, 5), P(5, 9.4), P(9.8 + 4 * sp, 11.6)], true), T.s, 0.6));
        if (mid) inn.push(S(glad([P(-9, 10.6), P(-4, 8.4), P(1 + 4 * sp, 9.2), P(7, 8), P(10.2 + 3 * sp, 10.4)]), T.s, 0.8, 0.6));    // zijpaneel
      } else {
        inn.push(S(glad([P(-3.4, -0.4), P(0, 2.4), P(3.6, -0.8)]), T.d, 0.9, 0.7));
        inn.push(S(glad([P(-1 + 7 * sp, 11.4), P(2 + 8 * sp, 13)]), mix(T.h, '#ffffff', 0.5), 1.3, 0.65));
      }
    } else {
      // hiel: kraag, hielstuk en een lusje
      boven = net ? [P(-5.6, -2.6), P(5.6, -2.6), P(7, 6), P(6.4, 15), P(-6.4, 15), P(-7, 6)]
        : [P(-6.4, -4.4), P(6.4, -4.4), P(8.2, 5), P(8, 14), P(-8, 14), P(-8.2, 5)];
      zool = net ? [P(-6.8, 13.6), P(6.8, 13.6), P(6.8, 17.6), P(-6.8, 17.6)] : [P(-9, 12), P(9, 12), P(9.2, 18.4), P(-9.2, 18.4)];
      if (!net) { inn.push(F(glad([P(-5.6, 3), P(5.6, 3), P(6.4, 12), P(-6.4, 12)], true), T.s, 0.4)); if (mid) inn.push(F(glad([P(-1.2, -6.4), P(1.2, -6.4), P(1.2, -1), P(-1.2, -1)], true), T.d, 0.9)); }
    }
    V.vorm(laag, glad(boven, true), T, { sx: 3.6, sy: 1.8, hx: 1.1, hy: 0.7, rw: zijde > 0 ? 1 : 0.4, in: inn, lo: 0.5 });
    // tussenzool om de neus, met een donkere loopzool eronder en licht op de bovenrand
    const zin = net ? [] : [S(glad(achter ? [zool[3], zool[2]] : zool.slice(1, 6)), mix(zt.d, '#2b2d33', 0.55), 1.6, 0.85), S(glad(achter ? [zool[0], zool[1]] : zool.slice(6)), zt.h, 0.8, 0.7)];
    V.vorm(laag, glad(zool, true), zt, { sx: 1.4, sy: 0.8, hx: 0.6, hy: 0.4, rw: 0.6, lw: 1.2, in: zin });
  }

  /* ================================================================ hoofd opzij en van achteren ==== */
  // Gezicht (M3-02) en haar (M3-03) tekenen het vooraanzicht in gezicht.js en haar.js. Zolang die geen eigen zij- en
  // achteraanzicht hebben (tekenZij / tekenAchter), tekent de lijst hier een profiel en een achterhoofd met het silhouet van
  // het kapsel, zodat houdingen en cycli opzij en van achteren al kloppen.
  const LANG_HAAR = ['halflang-los', 'bob', 'lang-los', 'lang-middenscheiding', 'half-op', 'pony'];
  const STRENG = ['locs', 'box-braids', 'twists'];
  const STAART = ['paardenstaart', 'twee-vlechten', 'knot', 'manbun', 'knot-laag'];
  const VOL = ['afro', 'afro-fade', 'afro-puff', 'bantu-knots'];
  const KORT = ['kaal', 'millimeter', 'fade', 'cornrows', 'kalend'];
  function hoofdOpzij(V, k, spec, T, hoed) {
    const H = k.H, sk = T.huid, ht = tonenHaar(spec.haar.kleur), kap = spec.haar.kapsel, g = spec.gezicht, mid = V.lodG >= 1;
    const hb = spec.haar.hoofdbedekking, dekt = !!hb && (hb.soort === 'wikkel' || hb.soort === 'durag');
    const HP = (pts) => pts.map(([x, y, c]) => { const q = H(x, y); if (c) q.push(1); return q; });
    const gl = (pts, dicht, t) => glad(HP(pts), dicht, t);
    const neus = { recht: 0, breed: 0.6, smal: -0.4, haak: 1.6, stomp: -1.4, lang: 1.8 }[g.neus] || 0;
    const kaak = { smal: -1.4, gewoon: 0, breed: 1.6 }[g.kaak] || 0;
    const kin = g.kin === 'spits' ? 1.2 : 0;
    // haar achter het hoofd (lang, strengen, staart)
    if (!dekt && (LANG_HAAR.includes(kap) || STRENG.includes(kap))) {
      const tot = kap === 'bob' ? 22 : STRENG.includes(kap) ? (kap === 'box-braids' ? 92 : 70) : kap === 'lang-los' || kap === 'lang-middenscheiding' ? 84 : 52;
      const inn = STRENG.includes(kap) && mid ? [S(gl([[-12, -4], [-16, tot - 4]]) + gl([[-6, 0], [-10, tot]]) + gl([[-18, -6], [-22, tot - 8]]), ht.d, 1.2, 0.6)] : [F(ellips(...H(-14, 6), 5, 14), ht.h, 0.3)];
      V.vorm('haar-achter', gl([[2, -24], [-14, -26], [-23, -12], [-24, 8], [-25, tot * 0.6], [-22, tot], [-8, tot + 2], [-4, tot * 0.5], [-2, 14], [-6, 0]], true), ht, { sx: 3, sy: 1.2, hx: 1.2, hy: 0.8, rw: 1.2, in: inn, lod: V.lodG });
    }
    // hoofd in profiel: voorhoofd, wenkbrauwboog, neus, lippen, kin, kaak naar het oor, achterhoofd
    const kop = [[-4, -26], [8, -23.4], [14.2, -14], [15.4, -6.2], [14.8, -3.4, 1], [16.4, 0], [19 + neus * 0.7, 6.4 + neus * 0.4], [19.4 + neus, 8.6], [17, 9.8, 1],
      [16.6, 11.4], [17.4, 13.2], [16.4, 14.6, 1], [16.8, 16.6], [15.4, 18.6], [15.6 + kin * 0.4, 21.8], [13.4, 25.4 + kin], [8, 26.2 + kin * 0.6], [1 + kaak, 23 + kaak * 0.3],
      [-6, 16], [-14, 10], [-19, 2], [-20.4, -8], [-17.6, -18]];
    const inn = [];
    inn.push(F(ellips(...H(-7, 4), 4.4, 7), sk.s, 0.55), S(gl([[-8.6, -1], [-5.4, 1.4], [-6.4, 8]]), sk.d, 1, 0.75));      // oor
    inn.push(F(ellips(...H(8, -14), 6.5, 5), sk.h, 0.45), F(ellips(...H(11, 6), 4.6, 4), sk.s, 0.3));
    inn.push(F(gl([[1 + kaak, 23], [8, 26], [13.4, 25.4], [10, 21], [3, 19]], true), sk.d, 0.35));         // onder de kaak
    V.vorm('hoofd', gl(kop, true, 0.85), sk, { sx: 3.6, sy: 1.2, hx: 1.4, hy: 1, rw: sk.L <= 42 ? 1.8 : 1.3, in: inn, lod: V.lodG });
    // oog met ooglid, wenkbrauw, mond
    const ow = mix(M.VAST.oogwit, sk.b, 0.15);
    V.vlak('gezicht', pad(H).M(9.6, -2).Q(12.4, -4.2, 14.4, -2.2).Q(12, -0.6, 9.6, -2).Z().d, ow, 1);
    V.vlak('gezicht', ellips(...H(12.6, -2.1), 1.3, 1.4), g.oog.c, 1);
    V.lijn('gezicht', pad(H).M(9.2, -2.6).Q(12.4, -4.9, 14.8, -2.4).d, sk.wimper || mix(sk.l, '#120a0a', 0.55), 1.2, 0.95);
    V.lijn('gezicht', pad(H).M(8, -8.4).Q(12, -10.4, 16, -8).d, mix(spec.haar.kleur.b, '#1c140e', 0.3), 2.1, 0.95);
    V.lijn('mond', pad(H).M(13.4, 12.6).L(16.8, 12.8).d, mix(sk.l, g.lip.c, 0.3), 0.9, 0.9);
    V.vlak('mond', ellips(...H(16.2, 14.6), 1.4, 1.1), g.lip.c, 0.8);
    if (mid) V.lijn('gezicht', pad(H).M(16, 3).Q(15, 8, 17.6, 9.4).d, sk.s, 0.7, 0.6);       // neusvleugel
    baardOpzij(V, k, spec, HP, gl);
    haarOpzij(V, k, spec, ht, HP, gl, hb, dekt, hoed);
  }
  function baardOpzij(V, k, spec, HP, gl) {
    const bd = spec.haar.baard;
    if (bd === 'geen' || bd.startsWith('stoppels')) {
      if (bd.startsWith('stoppels')) V.vlak('baard', gl([[-2, 12], [6, 15], [14, 17], [16, 21], [13, 25.4], [7, 26], [0, 22]], true), tonenHaar(spec.haar.baardKleur).b, bd === 'stoppels-zwaar' ? 0.3 : 0.18);
      return;
    }
    const bk = tonenHaar(spec.haar.baardKleur);
    if (bd === 'snor' || bd === 'potloodsnor') { V.vorm('snor', gl([[13, 10.6], [18, 10.2], [17.6, 12], [13, 12.4]], true), bk, { sx: 0.8, sy: 0.6, rw: 0 }); return; }
    const lang = bd === 'lange-baard' ? 10 : bd === 'volle-baard' ? 5 : 2;
    V.vorm('baard', gl([[-6, 4], [-2, 14], [8, 18], [14, 16.4], [17.6, 18], [17, 24 + lang * 0.6], [12, 27 + lang], [4, 26 + lang * 0.7], [-2, 20], [-7, 12]], true), bk, { sx: 1.6, sy: 1, hx: 0.6, hy: 0.4, rw: 0.8 });
  }
  function haarOpzij(V, k, spec, ht, HP, gl, hb, dekt, hoed) {
    const kap = spec.haar.kapsel, mid = V.lodG >= 1;
    // onder een hoed of pet: alleen wat eronder uitsteekt (nek en slaap), nooit door de hoed heen
    if (hoed) { if (!KORT.includes(kap)) V.vorm('haar-voor', gl([[-20, -8], [-21, 4], [-15, 8], [-11, 0], [-8, -8]], true), ht, { sx: 1.6, sy: 0.8, rw: 0.8, lod: V.lodG }); return; }
    if (dekt || (hb && hb.soort === 'beanie')) {
      const t = tonenStof(hb.kleur.c);
      V.vorm('bedekking', gl([[16, -10], [14, -21], [4, -29.6], [-10, -28], [-20, -18], [-22.6, -4], [-14, -6], [-2, -11], [10, -12]], true), t, { sx: 3, sy: 1.2, hx: 1.2, hy: 0.8, rw: 1, lod: V.lodG, in: mid ? [S(gl([[-21, -6], [15, -11]]), t.d, 1.4, 0.6)] : [] });
      if (dekt) return;
    }
    if (kap === 'kaal') { V.vlak('haar-voor', ellips(...HP([[-4, -20]])[0], 7, 2.6), tonenHuid(spec.huid).gl || '#ffffff', 0.3); return; }
    const dik = VOL.includes(kap) ? 12 : KORT.includes(kap) ? 1.2 : STRENG.includes(kap) ? 4 : 3.4;
    const voorhoofd = KORT.includes(kap) ? -16 : -14;
    const pts = [[12, voorhoofd + 1], [10, -24 - dik * 0.6], [-2, -28 - dik], [-14, -25 - dik * 0.8], [-21 - dik * 0.5, -14], [-21.6 - dik * 0.3, -2], [-18, 6], [-12, 2], [-9, -6], [-5, -10], [4, -13], [11, voorhoofd + 2.6]];
    const inn = [];
    if (mid) inn.push(S(gl([[-12, -24 - dik * 0.7], [0, -27 - dik * 0.9], [9, -22 - dik * 0.4]]), ht.gl || ht.h, VOL.includes(kap) ? 1 : 1.6, 0.45));
    if (kap === 'fade' || kap === 'afro-fade') inn.push(F(gl([[-20, -6], [-14, -14], [-6, -10], [-10, 0], [-18, 4]], true), tonenHuid(spec.huid).b, 0.45));
    if (kap === 'cornrows' && mid) for (let i = 0; i < 4; i++) inn.push(S(gl([[8 - i * 1.5, -22 + i * 4], [-18 + i, -16 + i * 5]]), ht.d, 0.8, 0.7));
    V.vorm('haar-voor', gl(pts, true, 0.9), ht, { sx: 3, sy: 1.2, hx: 1.2, hy: 0.8, rw: 1.2, in: inn, lod: V.lodG });
    if (STAART.includes(kap)) {
      if (kap === 'paardenstaart' || kap === 'twee-vlechten') V.vorm('haar-voor', gl([[-18, -16], [-24, -12], [-28, 8], [-26, 28], [-21, 30], [-21, 10], [-16, -8]], true), ht, { sx: 2.4, sy: 1, rw: 1, lod: V.lodG });
      else V.vorm('haar-voor', ellips(...HP([[kap === 'knot-laag' ? -21 : -15, kap === 'knot-laag' ? 4 : -28]])[0], 7.6, 6.8), ht, { sx: 2.4, sy: 1, rw: 1, lod: V.lodG });
    }
    if (hb && !dekt && hb.soort !== 'beanie') {
      const t = tonenStof(hb.kleur.c);
      V.vorm('bedekking', gl([[15.6, -12], [11, -22], [-4, -29.6], [-19, -22], [-22, -12], [-14, -15], [-2, -18], [8, -17]], true), t, { sx: 2, sy: 1, rw: 0.8, lod: V.lodG });
    }
  }
  function hoofdAchter(V, k, spec, T, hoed) {
    const H = k.H, sk = T.huid, ht = tonenHaar(spec.haar.kleur), kap = spec.haar.kapsel, B = k.B, mid = V.lodG >= 1;
    const hb = spec.haar.hoofdbedekking, dekt = !!hb && (hb.soort === 'wikkel' || hb.soort === 'durag');
    const HP = (pts) => pts.map(([x, y, c]) => { const q = H(x, y); if (c) q.push(1); return q; });
    const gl = (pts, dicht, t) => glad(HP(pts), dicht, t);
    for (const sg of [-1, 1]) V.vorm('oren', gl([[sg * (B - 1), -4], [sg * (B + 3), -6], [sg * (B + 3.6), 2], [sg * (B + 1), 8], [sg * (B - 1), 6]], true), sk, { sx: 1.2, sy: 0.6, rw: sg > 0 ? 0.8 : 0, lod: V.lodG });
    V.vorm('hoofd', gl([[-B, -6], [-B * 0.9, -20], [0, -26.4], [B * 0.9, -20], [B, -6], [B * 0.8, 10], [B * 0.4, 20], [-B * 0.4, 20], [-B * 0.8, 10]], true, 0.9), sk, { sx: 3, sy: 1, hx: 1.2, hy: 0.8, rw: 1.4, lod: V.lodG });
    if (dekt || (hb && hb.soort === 'beanie')) {
      const t = tonenStof(hb.kleur.c);
      V.vorm('bedekking', gl([[-B - 1.4, -2], [-B - 1, -19], [0, -29], [B + 1, -19], [B + 1.4, -2], [0, 0]], true), t, { sx: 3, sy: 1.2, rw: 1, lod: V.lodG });
      if (dekt) return;
    }
    if (kap === 'kaal') return;
    if (hoed) { if (!KORT.includes(kap)) V.vorm('haar-voor', gl([[-B, -8], [B, -8], [B * 0.8, 10], [0, 14], [-B * 0.8, 10]], true), ht, { sx: 2, sy: 1, rw: 1, lod: V.lodG }); return; }
    const dik = VOL.includes(kap) ? 11 : KORT.includes(kap) ? 1 : 3;
    const lang = LANG_HAAR.includes(kap) || STRENG.includes(kap);
    const tot = kap === 'bob' ? 22 : STRENG.includes(kap) ? (kap === 'box-braids' ? 92 : 70) : lang ? (kap === 'lang-los' || kap === 'lang-middenscheiding' ? 84 : 52) : KORT.includes(kap) ? 12 : 16;
    const brd = lang ? B + 5 : B + dik * 0.7 + 0.6;
    const pts = lang
      ? [[-brd, -6], [-B - dik, -20], [0, -27 - dik], [B + dik, -20], [brd, -6], [brd + 2.6, tot * 0.55], [brd - 1, tot - 4], [brd * 0.5, tot + 1], [0, tot + 2.6], [-brd * 0.5, tot + 1], [-brd + 1, tot - 4], [-brd - 2.6, tot * 0.55]]
      : [[-brd, -6], [-B * 0.92 - dik, -20], [0, -27 - dik], [B * 0.92 + dik, -20], [brd, -6], [B * 0.8, 6], [B * 0.4, tot], [0, tot + 1], [-B * 0.4, tot], [-B * 0.8, 6]];
    const inn = [];
    if (mid) inn.push(S(gl([[-B * 0.6, -20 - dik * 0.6], [0, -24 - dik * 0.8], [B * 0.4, -21 - dik * 0.6]]), ht.gl || ht.h, 1.4, 0.4));
    if (STRENG.includes(kap) && mid) { let d = '', e = ''; for (let x = -brd + 3; x < brd; x += 4.2) { d += gl([[x * 0.8, -14], [x, 4], [x * 1.04, tot - 3]]); e += gl([[x * 0.8 - 1.2, -12], [x - 1.2, 6], [x * 1.04 - 1.2, tot - 4]]); } inn.push(S(d, ht.d, 1.3, 0.7), S(e, ht.gl || ht.h, 0.7, 0.35)); }
    if (lang && !STRENG.includes(kap) && mid) inn.push(S(gl([[-6, -14], [-7, tot * 0.6]]) + gl([[5, -12], [6, tot * 0.7]]) + gl([[-brd + 3, 0], [-brd + 1, tot * 0.8]]), ht.s, 0.9, 0.55));
    if (kap === 'fade' || kap === 'afro-fade' || kap === 'undercut') inn.push(F(gl([[-B, 0], [B, 0], [B * 0.8, 12], [-B * 0.8, 12]], true), sk.b, 0.5));
    V.vorm('haar-voor', gl(pts, true, 0.9), ht, { sx: 3.4, sy: 1.4, hx: 1.2, hy: 0.8, rw: 1.2, in: inn, lod: V.lodG });
    if (STAART.includes(kap)) V.vorm('haar-voor', kap === 'paardenstaart' || kap === 'twee-vlechten'
      ? gl([[-4, -10], [4, -10], [5, 24], [0, 32], [-5, 24]], true) : ellips(...H(0, kap === 'knot-laag' ? 6 : -26), 8, 7), ht, { sx: 2.4, sy: 1, rw: 1, lod: V.lodG });
    if (hb && !dekt && hb.soort !== 'beanie') {
      const t = tonenStof(hb.kleur.c);
      V.vorm('bedekking', gl([[-B - 1.6, -10], [-B - 0.8, -18], [B + 0.8, -18], [B + 1.6, -10]], true), t, { sx: 1.6, sy: 0.8, rw: 0.8, lod: V.lodG });
    }
  }

  /* ================================================================ hoofd (voor) ==== */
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

  /* ================================================================ hoofd groter ==== */
  // Alles wat gezicht en haar (of het profiel hier) tekenen, schalen we achteraf om de nekbasis: paden, lijndiktes en
  // lichtmaten samen, zodat de verhoudingen binnen het hoofd precies blijven.
  function schaalPad(d, cx, cy, f, dy) {
    let i = 0;
    return d.replace(NUM, (m) => g1((i++ % 2) ? cy + (+m - cy) * f + dy : cx + (+m - cx) * f));
  }
  function schaalItem(it, cx, cy, f, dy) {
    if (it.d) it.d = schaalPad(it.d, cx, cy, f, dy);
    if (it.lijnD) it.lijnD = schaalPad(it.lijnD, cx, cy, f, dy);
    if (it.w) it.w *= f;
    if (it.t === 'rg' || it.t === 'eg') { it.cx = r1(cx + (it.cx - cx) * f); it.cy = r1(cy + (it.cy - cy) * f + dy); if (it.r) it.r = r1(it.r * f); if (it.rx) { it.rx = r1(it.rx * f); it.ry = r1(it.ry * f); } }
    if (it.t === 'v') for (const x of ['sx', 'sy', 'hx', 'hy', 'rw', 'wr']) if (it[x]) it[x] *= f;
    if (it.in) for (const x of it.in) schaalItem(x, cx, cy, f, dy);
  }
  const KOPLAGEN = new Set(['oren', 'oor', 'hoofd', 'gezicht', 'mond', 'snor', 'baard', 'baard-voor', 'grill', 'masker', 'bril', 'bril-hoofd', 'haar-voor',
    'haar-achter', 'hoed-achter', 'capuchon-achter', 'hoofddeksel', 'hoed-klep', 'bedekking', 'bedekking-rand', 'bedekking-voor', 'bedekking-achter']);
  function schaalHoofd(items, van, tot, k, alleen) {
    const NB = k.j.nek;
    for (let i = van; i < tot; i++) if (!alleen || alleen.has(items[i].laag)) schaalItem(items[i], NB[0], NB[1], k.HS, k.HDY);
  }
  let SNIT;
  function snitten() {
    if (SNIT === undefined) { try { SNIT = NODE ? require('./snit/register.js') : (M.Snit || null); } catch (e) { SNIT = null; } }
    if (SNIT && SNIT.laad) SNIT.laad();
    return SNIT && SNIT.FAMILIES ? SNIT : null;
  }

  /* ================================================================ samenstellen ==== */
  // Religieuze hoofdbedekking tekenen we nergens (stijlbesluit §1); een oude opslag met zo'n waarde tekent zonder.
  const NIET = new Set(['hoofddoek', 'hoofddoek-los', 'tulband', 'keppel']);
  // Tussenopslag: dezelfde persoon in dezelfde houding en maat geeft dezelfde lijst (de lijst wordt niet gewijzigd door de
  // uitgangen). Hooguit 120 lijsten, de oudste gaat eruit. opties.vers = true slaat de opslag over.
  const LIJSTEN = new Map(), MAX_LIJSTEN = 120;
  function lijst(spec, opties) {
    const o = opties || {};
    if (!spec || spec.soort !== 'spec') spec = M.spec(spec);
    const sl = o.vers ? null : spec.sleutel + '|' + [o.beeld, o.maat, o.kant, o.houding, o.fase, o.stemming, o.lod, o.hoed, o.snel, o.deel].join('|') + (o.aan ? JSON.stringify(o.aan) : '');
    if (sl) {
      const er = LIJSTEN.get(sl);
      if (er) { LIJSTEN.delete(sl); LIJSTEN.set(sl, er); return er; }
      const l = maakLijst(spec, o);
      LIJSTEN.set(sl, l); if (LIJSTEN.size > MAX_LIJSTEN) LIJSTEN.delete(LIJSTEN.keys().next().value);
      return l;
    }
    return maakLijst(spec, o);
  }
  function maakLijst(spec, o) {
    if (spec.haar.hoofdbedekking && NIET.has(spec.haar.hoofdbedekking.soort)) spec = Object.assign({}, spec, { haar: Object.assign({}, spec.haar, { hoofdbedekking: null }) });
    const beeld = BEELDEN[o.beeld] ? o.beeld : 'heel';
    const k = kader(spec, o), kant = k.kant;
    // uitsnede
    let vb = BEELDEN[beeld].slice();
    if (beeld !== 'heel') {
      const [hx, hy] = k.hoofdBeeld;
      // buste: hoofd, kraag en schouders tot halverwege de borst; hoofd: met ruimte voor volume in het haar
      vb = beeld === 'buste' ? [hx - 76, hy - 44, 152, 152] : [hx - 39, hy - 40, 78, 78];
    }
    const maat = o.maat || (beeld === 'heel' ? 430 : beeld === 'buste' ? 248 : 96);
    const schaal = maat / vb[3];
    // detail volgt maat (stijlregel 6, ontwerp 06 §3.3): lichaam op de figuurhoogte, gezicht op de hoofdhoogte
    const figPx = 340 * k.s * schaal, hoofdPx = 52 * HS * schaal;
    const lijfPx = beeld === 'heel' ? figPx : beeld === 'buste' ? maat * 1.7 : maat;
    const lod = LOD[o.lod] != null ? LOD[o.lod] : lijfPx >= 280 ? 2 : lijfPx >= 110 ? 1 : 0;
    const lodG = LOD[o.lod] != null ? LOD[o.lod] : hoofdPx >= 140 ? 2 : hoofdPx >= 64 ? 1 : 0;
    hoofdDelen();
    const stm = GZ.stemming(o.stemming, spec.gezicht.uitstraling);
    const aan = o.aan || basisKleding(spec);
    const V = new Verzamel({ lod: beeld === 'hoofd' ? Math.min(lod, lodG) : lod, lodG, kant, snel: !!o.snel });
    const T = { huid: tonenHuid(spec.huid) };
    // kleding uit de catalogus (spec.stukken, snitfamilies M3-K): wat een stuk tekent, laat het lichaam weg
    const SN = snitten(), stukken = (spec.stukken || []).filter((st) => !st.bedekt && SN && SN.familie(st.snit));
    const vervangen = new Set(stukken.map((st) => st.plek));
    lichaam(V, k, spec, aan, T, vervangen);
    const i0 = V.items.length;
    const verbergt = new Set();
    let hoedSoort = o.hoed || (aan && aan.hoed) || null, G = null;
    if (o.deel !== 'lijf' && kant === 'voor') G = GZ.hoofd(V, k, spec, T, stm);
    const i1 = V.items.length;
    if (stukken.length) {
      const A = SN.ankers(k, kant), c = { kant, huid: T.huid, spec, G, k, stukken: spec.stukken };
      for (const st of stukken) {
        const r = SN.FAMILIES[SN.familie(st.snit)].teken(V, A, st, c) || {};
        if (r.hoedSoort) hoedSoort = r.hoedSoort;
        for (const x of r.verbergt || []) verbergt.add(x);
      }
    }
    const i2 = V.items.length;
    if (o.deel !== 'lijf') {
      if (kant === 'voor') HR.teken(V, k, spec, G, T, stm, { hoed: hoedSoort });
      else if (kant === 'zij') {
        if (GZ.hoofdZij && HR.tekenZij) HR.tekenZij(V, k, spec, GZ.hoofdZij(V, k, spec, T, stm), T, stm, { hoed: hoedSoort }); else hoofdOpzij(V, k, spec, T, hoedSoort);
      } else if (GZ.hoofdAchter && HR.tekenAchter) HR.tekenAchter(V, k, spec, GZ.hoofdAchter(V, k, spec, T, stm), T, stm, { hoed: hoedSoort }); else hoofdAchter(V, k, spec, T, hoedSoort);
    }
    // het hoofd 12% groter: alles van gezicht en haar, en van de kleding alleen wat op het hoofd zit (hoed, bril, oorbel)
    schaalHoofd(V.items, i0, i1, k);
    schaalHoofd(V.items, i1, i2, k, KOPLAGEN);
    schaalHoofd(V.items, i2, V.items.length, k);
    if (o.deel === 'hoofd') V.items = V.items.slice(i0);
    for (const x of verbergt) V.items = V.items.filter((it) => it.laag !== x);
    // dekregels (gegevens), sorteren op z (stabiel), uitsnede
    const weg = new Set();
    if (spec.haar.hoofdbedekking && BEDEKT[spec.haar.hoofdbedekking.soort]) for (const x of BEDEKT[spec.haar.hoofdbedekking.soort]) weg.add(x);
    let items = V.items.filter((it) => !weg.has(it.laag) && !weg.has(it.deel));
    items.forEach((it, i) => { it.i = i; });
    items.sort((a, b) => a.z - b.z || a.i - b.i);
    const marge = 2;
    items = items.filter((it) => {
      const bb = it.t === 'rg' ? [it.cx - it.r, it.cy - it.r, it.cx + it.r, it.cy + it.r] : it.t === 'eg' ? [it.cx - it.rx, it.cy - it.ry, it.cx + it.rx, it.cy + it.ry] : omhulsel(it.d);
      it.bb = bb.map(r1);
      delete it.i;
      // het zachte verloop alleen op vlakken vanaf 200 eenheden² (advies 06-02 §4.6)
      if (it.t === 'v' && it.gl && (bb[2] - bb[0]) * (bb[3] - bb[1]) < 200) it.gl = false;
      return bb[2] >= vb[0] - marge && bb[0] <= vb[0] + vb[2] + marge && bb[3] >= vb[1] - marge && bb[1] <= vb[1] + vb[3] + marge;
    });
    return {
      soort: 'lijst', versie: M.TEKENAAR_VERSIE, sleutel: spec.sleutel, beeld, kant, houding: k.houding, fase: k.cyclus ? k.sk.fase : null,
      vb: vb.map(r1), maat, schaal,
      lod: ['laag', 'midden', 'hoog'][V.lod], lodGezicht: ['laag', 'midden', 'hoog'][lodG], stemming: STEMMINGEN.includes(o.stemming) ? o.stemming : null,
      // het ene zachte verloop over de hele figuur: 8% licht linksboven tot 12% donker bij de voeten (stijlregel 3)
      verloop: [k.cx - 70, k.yKruin - 20, k.cx + 60, k.vloer],
      pre: 'p' + (hash(spec.sleutel + beeld + kant + (o.houding || '') + (o.fase || '') + (o.stemming || '')) % 46656).toString(36) + '_',
      anker: k.anker, nek: k.j.nek.slice(0, 2), rotHoofd: k.rot, snel: !!o.snel,
      items,
    };
  }

  // Hulpjes voor gezicht.js en haar.js (en de snitfamilies): kleur, paden en de vormen van de verzamelaar.
  const _hulp = { hexRgb, rgbHex, mix, naarLch, vanLch, naar, L_van, tonenStof, tonenHaar, tonenHuid, tonenVlak, r1, pt, glad, ellips, ID, pad,
    verschuif, omhulsel, lerp, lerpP, klem, hash, ruis, F, S, Spx, RG, EG, Z, langs, buisZijden, plooi, ver, schermZijde };
  const uit = { lijst, kader, basisKleding, STEMMINGEN, ANKERS, Z, BEDEKT, BEELDEN, KANTEN, tonenStof, tonenHuid, tonenHaar, tonenVlak, verschuif, omhulsel, glad, ellips, mix, _hulp };

  if (NODE) module.exports = uit;
  else Object.assign(M, uit);
}(typeof globalThis !== 'undefined' ? globalThis : this));
