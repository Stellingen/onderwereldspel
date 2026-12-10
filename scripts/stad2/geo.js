'use strict';
// Kleine meetkunde voor het bouwscript (2D in x, z). Punten als [x, z].
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len = a => Math.hypot(a[0], a[1]);
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

// rechternormaal van richting (dx, dz) met x oost en z zuid: naar het oosten lopen = zuid is rechts
const rechts = d => [-d[1], d[0]];
const eenheid = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };

// verschoven polylijn (miter): o > 0 naar rechts
function verschuif(pts, o) {
  const n = pts.length, uit = [];
  for (let i = 0; i < n; i++) {
    const dIn = i > 0 ? eenheid(sub(pts[i], pts[i - 1])) : null, dUit = i < n - 1 ? eenheid(sub(pts[i + 1], pts[i])) : null;
    let nr;
    if (dIn && dUit) {
      const a = rechts(dIn), b = rechts(dUit), m = eenheid([a[0] + b[0], a[1] + b[1]]);
      const c = m[0] * a[0] + m[1] * a[1];
      nr = [m[0] / Math.max(c, 0.3), m[1] / Math.max(c, 0.3)];
    } else nr = rechts(dIn || dUit);
    uit.push([pts[i][0] + nr[0] * o, pts[i][1] + nr[1] * o]);
  }
  return uit;
}

// snijpunt van segmenten p1-p2 en p3-p4: { t, u, p } of null
function snij(p1, p2, p3, p4) {
  const d1 = sub(p2, p1), d2 = sub(p4, p3), den = d1[0] * d2[1] - d1[1] * d2[0];
  if (Math.abs(den) < 1e-12) return null;
  const w = sub(p3, p1), t = (w[0] * d2[1] - w[1] * d2[0]) / den, u = (w[0] * d1[1] - w[1] * d1[0]) / den;
  if (t < -1e-9 || t > 1 + 1e-9 || u < -1e-9 || u > 1 + 1e-9) return null;
  return { t, u, p: [p1[0] + d1[0] * t, p1[1] + d1[1] * t] };
}

function oppervlak(poly) { let s = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
function binnen(p, poly) {
  let in_ = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) in_ = !in_;
  }
  return in_;
}
function lengte(pts) { let s = 0; for (let i = 1; i < pts.length; i++) s += len(sub(pts[i], pts[i - 1])); return s; }
// punt en richting op afstand s langs een polylijn
function op(pts, s) {
  for (let i = 1; i < pts.length; i++) {
    const l = len(sub(pts[i], pts[i - 1]));
    if (s <= l || i === pts.length - 1) { const t = l > 0 ? Math.min(1, Math.max(0, s / l)) : 0; return { p: lerp(pts[i - 1], pts[i], t), d: eenheid(sub(pts[i], pts[i - 1])), i }; }
    s -= l;
  }
  return { p: pts[0], d: [1, 0], i: 1 };
}
function afstandSeg(p, a, b) {
  const d = sub(b, a), l2 = d[0] * d[0] + d[1] * d[1], t = l2 > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / l2)) : 0;
  return { d: Math.hypot(p[0] - a[0] - d[0] * t, p[1] - a[1] - d[1] * t), t };
}
function afstandLijn(p, pts) { let m = 1e9; for (let i = 1; i < pts.length; i++) m = Math.min(m, afstandSeg(p, pts[i - 1], pts[i]).d); return m; }
// straal vanaf p in richting d tot de eerste rand van poly (lengte, max m)
function straal(p, d, poly, max = 200) {
  const q = [p[0] + d[0] * max, p[1] + d[1] * max]; let best = max;
  for (let i = 0; i < poly.length; i++) { const s = snij(p, q, poly[i], poly[(i + 1) % poly.length]); if (s && s.t * max > 0.05) best = Math.min(best, s.t * max); }
  return best;
}
// driehoeken met een rand langer dan max in vieren knippen (dekking blijft precies gelijk)
function knip(tris, max) {
  const uit = [], stapel = tris.slice();
  while (stapel.length) {
    const [a, b, c] = stapel.pop();
    const lab = len(sub(a, b)), lbc = len(sub(b, c)), lca = len(sub(c, a));
    if (Math.max(lab, lbc, lca) <= max) { uit.push([a, b, c]); continue; }
    const ab = lerp(a, b, .5), bc = lerp(b, c, .5), ca = lerp(c, a, .5);
    stapel.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
  }
  return uit;
}

module.exports = { sub, len, lerp, rechts, eenheid, verschuif, snij, oppervlak, binnen, lengte, op, afstandSeg, afstandLijn, straal, knip };
