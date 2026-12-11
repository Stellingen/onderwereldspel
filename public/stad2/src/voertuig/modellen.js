// E4 · Voertuigen als 3D-modellen uit code (04 §7.1). Per soort een zijprofiel met wielkasten (halve cirkel van 6
// segmenten, straal wiel + 0,04), afgeschuind (0,045) en geëxtrudeerd met de bovenrand 0,03 naar binnen; de kas als tweede
// profiel, onderaan 0,06 en bovenaan 0,16 smaller. Lokaal: voorkant naar −z, wielen op de grond (y = 0), x = rechts.
// Onderdelen per soort (elk een eigen geometrie in één van de twee BatchedMeshes):
//   glas-batch (Phong met glans): lak0/lak1/lak2 (wit getekend, de kleur komt per instance), ruit (donker glas)
//   opaak-batch (Lambert, lampgloed uit aMasker): vast0/vast1 (bumpers, lampen, banden in LOD1, interieur), rem, knipL,
//   knipR (kleur per instance: aan/uit), wiel, stuur, en de berijders (bestuurder en fietser in een paar kleurvarianten)
// Driehoeken: LOD0 auto ±1.100-1.400 (lak + ruit + vast + 4 wielen + stuur + bestuurder), LOD1 ±250, LOD2 ≤ 36.
import * as THREE from '../../vendor/three.module.min.js';
import { GB, kleur } from '../bouw/gb.js';
import { SOORTEN } from './soorten.js';

const UV = [0.5, 0.5];            // glas-programma: midden van het ruitmasker (geen roede)
const NIET = 1;                   // aMasker 1 in de glas-batch: nooit een brandend raam

// ---------------------------------------------------------------- kleine bouwstenen bovenop GB
function vlak(gb, pts, c, ref, uv) {
  // pts: 3 of 4 punten [x,y,z]; normaal van ref af
  const a = pts[0], b = pts[1], d = pts[pts.length - 1], cc = pts[2];
  let nx = (b[1] - a[1]) * (cc[2] - a[2]) - (b[2] - a[2]) * (cc[1] - a[1]);
  let ny = (b[2] - a[2]) * (cc[0] - a[0]) - (b[0] - a[0]) * (cc[2] - a[2]);
  let nz = (b[0] - a[0]) * (cc[1] - a[1]) - (b[1] - a[1]) * (cc[0] - a[0]);
  if (pts.length === 4 && Math.hypot(nx, ny, nz) < 1e-9) {
    nx = (cc[1] - a[1]) * (d[2] - a[2]) - (cc[2] - a[2]) * (d[1] - a[1]); ny = (cc[2] - a[2]) * (d[0] - a[0]) - (cc[0] - a[0]) * (d[2] - a[2]); nz = (cc[0] - a[0]) * (d[1] - a[1]) - (cc[1] - a[1]) * (d[0] - a[0]);
  }
  let mx = 0, my = 0, mz = 0; for (const p of pts) { mx += p[0]; my += p[1]; mz += p[2]; } mx /= pts.length; my /= pts.length; mz /= pts.length;
  if (ref && (nx * (mx - ref[0]) + ny * (my - ref[1]) + nz * (mz - ref[2])) < 0) { nx = -nx; ny = -ny; nz = -nz; }
  const n = [nx, ny, nz], ks = Array.isArray(c) ? c : pts.map(() => c);
  const idx = pts.map((p, i) => gb.vert(p[0], p[1], p[2], n, ks[i], uv));
  const voor = GB._voor(pts[0], pts[1], pts[2], n);
  if (voor) gb._idx(idx[0], idx[1], idx[2]); else gb._idx(idx[0], idx[2], idx[1]);
  if (pts.length === 4) { if (GB._voor(pts[0], pts[2], pts[3], n)) gb._idx(idx[0], idx[2], idx[3]); else gb._idx(idx[0], idx[3], idx[2]); }
}
// doos met afgeschuinde verticale randen weg: gewoon GB.kist, maar met vaste uv als dat moet
function doos(gb, x0, y0, z0, x1, y1, z1, c, uv, zonder = '') {
  const ref = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
  const P = (x, y, z) => [x, y, z];
  if (!zonder.includes('px')) vlak(gb, [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)], c, ref, uv);
  if (!zonder.includes('nx')) vlak(gb, [P(x0, y0, z0), P(x0, y1, z0), P(x0, y1, z1), P(x0, y0, z1)], c, ref, uv);
  if (!zonder.includes('py')) vlak(gb, [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], c, ref, uv);
  if (!zonder.includes('ny')) vlak(gb, [P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1)], c, ref, uv);
  if (!zonder.includes('pz')) vlak(gb, [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], c, ref, uv);
  if (!zonder.includes('nz')) vlak(gb, [P(x0, y0, z0), P(x1, y0, z0), P(x1, y1, z0), P(x0, y1, z0)], c, ref, uv);
}
// cilinder langs de x-as (wielen, buizen): straal r, van x0 tot x1, om (cy, cz)
function cilinder(gb, x0, x1, cy, cz, r, n, c, cKap, uv) {
  const ref = [(x0 + x1) / 2, cy, cz];
  for (let i = 0; i < n; i++) {
    const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2;
    const y0 = cy + Math.cos(a0) * r, z0 = cz + Math.sin(a0) * r, y1 = cy + Math.cos(a1) * r, z1 = cz + Math.sin(a1) * r;
    vlak(gb, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1]], c, ref, uv);
    if (cKap !== null) { vlak(gb, [[x1, cy, cz], [x1, y0, z0], [x1, y1, z1]], cKap || c, [x0, cy, cz], uv); vlak(gb, [[x0, cy, cz], [x0, y0, z0], [x0, y1, z1]], cKap || c, [x1, cy, cz], uv); }
  }
}
// buis tussen twee punten (vierkante doorsnede, voor fietsframes en sturen)
function buis(gb, a, b, d, c, uv) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1;
  const t = [dx / l, dy / l, dz / l];
  let u = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let s = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]]; const ls = Math.hypot(...s); s = s.map(x => x / ls * d / 2);
  u = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]]; const lu = Math.hypot(...u); u = u.map(x => x / lu * d / 2);
  const hoek = (p, i) => { const k = [[1, 1], [-1, 1], [-1, -1], [1, -1]][i]; return [p[0] + s[0] * k[0] + u[0] * k[1], p[1] + s[1] * k[0] + u[1] * k[1], p[2] + s[2] * k[0] + u[2] * k[1]]; };
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  for (let i = 0; i < 4; i++) vlak(gb, [hoek(a, i), hoek(b, i), hoek(b, (i + 1) % 4), hoek(a, (i + 1) % 4)], c, m, uv);
}

// ---------------------------------------------------------------- profielen
// onderbak: polygoon in (s, y), tegen de klok in (s naar rechts = voorkant, y omhoog)
function onderProfiel(p, archSeg = 6, simpel = false) {
  const { L, r, wb, fo, gc, yb, yf, yt, sw, srb } = p;
  const fa = L / 2 - fo, ra = fa - wb, R = r + 0.04, h = L / 2;
  const pts = [];
  const boog = c => { pts.push([c - R, gc]); for (let i = 0; i <= archSeg; i++) { const a = Math.PI - i / archSeg * Math.PI; pts.push([c + Math.cos(a) * R, r + Math.sin(a) * R * 0.98]); } pts.push([c + R, gc]); };
  pts.push([-h + 0.16, gc]);
  boog(ra); boog(fa);
  pts.push([h - 0.16, gc], [h - 0.02, gc + 0.12], [h, gc + 0.3]);
  if (!simpel) pts.push([h, yf - 0.13], [h - 0.05, yf - 0.03]);
  pts.push([h - 0.16, yf]);
  // motorkap loopt licht bol op naar de voorruit
  if (!simpel && sw < h - 0.5) pts.push([(h - 0.16) * 0.55 + sw * 0.45, yf + (yb - yf) * 0.62 + 0.02]);
  pts.push([sw, yb]);
  pts.push([srb, yb]);
  if (srb > -h + 0.2) { pts.push([-h + 0.12, yt]); if (!simpel) pts.push([-h + 0.02, yt - 0.07]); }
  else pts.push([-h, yb]);
  pts.push([-h, gc + 0.3], [-h + 0.02, gc + 0.12]);
  return pts;
}
// polygoon naar binnen schuiven (miter), tegen de klok in
function inzet(pts, d) {
  const n = pts.length, uit = [];
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n], b = pts[i], c = pts[(i + 1) % n];
    const e1 = [b[0] - a[0], b[1] - a[1]], e2 = [c[0] - b[0], c[1] - b[1]];
    const l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1;
    const n1 = [-e1[1] / l1, e1[0] / l1], n2 = [-e2[1] / l2, e2[0] / l2];
    let m = [n1[0] + n2[0], n1[1] + n2[1]]; const lm = Math.hypot(...m) || 1; m = [m[0] / lm, m[1] / lm];
    const cos = Math.max(0.35, m[0] * n1[0] + m[1] * n1[1]);
    uit.push([b[0] + m[0] * d / cos, b[1] + m[1] * d / cos]);
  }
  return uit;
}
// geëxtrudeerd profiel: zijvlakken (ingezet), afschuining en de rondgang. w(y) = halve breedte.
function extrudeer(gb, prof, w, afschuin, kleurOp, uv) {
  const binnen = afschuin > 0 ? inzet(prof, afschuin) : prof;
  const n = prof.length;
  const P = (q, kant, dw) => [kant * (w(q[1]) - dw), q[1], -q[0]];
  const v2 = binnen.map(q => new THREE.Vector2(q[0], q[1]));
  const drie = THREE.ShapeUtils.triangulateShape(v2, []);
  for (const kant of [1, -1]) {
    const nn = [kant, 0, 0];
    const idx = binnen.map(q => gb.vert(kant * w(q[1]), q[1], -q[0], nn, kleurOp(q[1]), uv));
    for (const [a, b, c] of drie) {
      const A = P(binnen[a], kant, 0), B = P(binnen[b], kant, 0), C = P(binnen[c], kant, 0);
      if (GB._voor(A, B, C, nn)) gb._idx(idx[a], idx[b], idx[c]); else gb._idx(idx[a], idx[c], idx[b]);
    }
  }
  const ref = [0, (prof.reduce((s, q) => s + q[1], 0) / n), -(prof.reduce((s, q) => s + q[0], 0) / n)];
  for (let i = 0; i < n; i++) {
    const a = prof[i], b = prof[(i + 1) % n], ai = binnen[i], bi = binnen[(i + 1) % n];
    const ka = kleurOp(a[1]), kb = kleurOp(b[1]);
    // rondgang tussen de twee afgeschuinde randen
    vlak(gb, [P(a, 1, afschuin), P(b, 1, afschuin), P(b, -1, afschuin), P(a, -1, afschuin)], [ka, kb, kb, ka], ref, uv);
    if (afschuin > 0) for (const kant of [1, -1]) {
      // afschuining: normaal half opzij, half naar buiten
      const A = P(ai, kant, 0), B = P(bi, kant, 0), C = P(b, kant, afschuin), Dd = P(a, kant, afschuin);
      vlak(gb, [A, B, C, Dd], [ka, kb, kb, ka], [0, ref[1], ref[2]], uv);
    }
  }
}

// ---------------------------------------------------------------- auto's
const K = {
  bumper: kleur('#2b2d31'), zwart: kleur('#121315'), band: kleur('#1b1b1d'), velg: kleur('#aeb3b8'), velgDonker: kleur('#4a4e54'),
  glas: kleur('#1d2731'), koplamp: kleur('#fff1cf'), koplampRand: kleur('#3a3d42'), achter: kleur('#8a1010'), knipper: kleur('#ff9a1e'),
  plaat: kleur('#d9b02e'), plaatRand: kleur('#2a2a2a'), interieur: kleur('#2a2826'), stoel: kleur('#3a3632'), dash: kleur('#232224'),
  chroom: kleur('#9aa0a6'), wit: kleur('#ffffff'),
};
const lakKleur = (p) => y => { const f = 0.62 + 0.36 * Math.min(1, Math.max(0, (y - p.gc) / Math.max(0.3, p.yb - p.gc))); return new THREE.Color(f, f, f); };

function maakLak(p, lod) {
  const gb = new GB(4, 1024); gb.masker(NIET);
  const half = p.B / 2;
  const w = y => half - 0.03 * Math.min(1, Math.max(0, (y - (p.yb - 0.3)) / 0.3));
  if (lod === 2) {
    const c = kleur('#e8e8e8');
    doos(gb, -half, p.gc + 0.1, -p.L / 2, half, p.yb, p.L / 2, c, UV, 'ny');
    const kh = (p.B / 2 - 0.12);
    doos(gb, -kh, p.yb, -p.sw, kh, p.H, -p.srb, kleur('#9aa0a8'), UV, 'ny');
    return gb;
  }
  extrudeer(gb, onderProfiel(p, lod === 0 ? 6 : 2, lod === 1), w, lod === 0 ? 0.045 : 0, lakKleur(p), UV);
  // dak, stijlen en panelen (lak over het glas van de kas)
  const wb = half - 0.06, wt = half - 0.16, wbo = wb + 0.012, wto = wt + 0.012, c = kleur('#ebebeb');
  const zijAt = (s, y) => { const f = (y - p.yb) / (p.H - p.yb); return wbo + (wto - wbo) * f; };
  // dak (iets boven de kas, overstekend)
  const dak = (y) => [[-wto, y, -p.srf], [wto, y, -p.srf], [wto, y, -p.srr], [-wto, y, -p.srr]];
  vlak(gb, dak(p.H + 0.012), c, [0, 0, 0], UV);
  // kas-silhouet in (s, y): voet voor, dak voor, dak achter, voet achter
  const kas = [[p.sw, p.yb], [p.srf, p.H], [p.srr, p.H], [p.srb, p.yb]];
  const opLijn = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  const zijPunt = (q, kant) => [kant * zijAt(q[0], q[1]), q[1], -q[0]];
  for (const kant of [1, -1]) {
    // A-stijl: strook langs de voorruit; C-stijl langs de achterruit; dakrand
    const strook = (a, b, dikte, vooruit) => {
      const d = vooruit ? -dikte : dikte;
      vlak(gb, [zijPunt(a, kant), zijPunt(b, kant), zijPunt([b[0] + d, b[1]], kant), zijPunt([a[0] + d, a[1]], kant)], c, [0, (p.yb + p.H) / 2, 0], UV);
    };
    strook(kas[0], kas[1], 0.11, true);
    strook(kas[3], kas[2], lod === 0 ? 0.16 : 0.2, false);
    // dakrand
    vlak(gb, [zijPunt([p.srf, p.H - 0.07], kant), zijPunt([p.srr, p.H - 0.07], kant), zijPunt([p.srr, p.H], kant), zijPunt([p.srf, p.H], kant)], c, [0, 0, 0], UV);
    // B-stijl (en C-stijl bij een lange kas)
    const bs = p.zij ? null : (p.sw + p.srb) / 2 + 0.12;
    if (bs !== null) {
      const fb = (bs - p.srb) / (p.sw - p.srb);
      const voet = opLijn(kas[3], kas[0], fb);
      const top = [Math.min(p.srf, Math.max(p.srr, bs - 0.15)), p.H];
      vlak(gb, [zijPunt([voet[0] + 0.06, voet[1]], kant), zijPunt([voet[0] - 0.06, voet[1]], kant), zijPunt([top[0] - 0.06, top[1]], kant), zijPunt([top[0] + 0.06, top[1]], kant)], c, [0, 0, 0], UV);
      if (p.srr - p.srb < -0.4 || p.srb < -p.L / 2 + 0.35) {
        // stationwagen/hatch: D-stijl dikker achteraan
      }
    }
    // bestelbus: dichte zijkant achter de deur
    if (p.zij) vlak(gb, [zijPunt([p.zij[0], p.yb], kant), zijPunt([p.srb, p.yb], kant), zijPunt([p.srr, p.H], kant), zijPunt([p.zij[0], p.H], kant)], c, [0, 0, 0], UV);
  }
  // achterkant van de bestelbus: dicht
  if (p.achterRuit === false) vlak(gb, [[-wbo, p.yb, -p.srb + 0.012], [wbo, p.yb, -p.srb + 0.012], [wto, p.H, -p.srr + 0.012], [-wto, p.H, -p.srr + 0.012]], c, [0, 0, -100], UV);
  if (lod === 0) {
    // spiegels
    for (const kant of [1, -1]) doos(gb, kant * (half - 0.02), p.yb + 0.04, -(p.sw - 0.06), kant * (half + 0.16), p.yb + 0.17, -(p.sw - 0.2), c, UV, kant > 0 ? 'nx' : 'px');
  }
  return gb;
}

function maakRuit(p) {
  const gb = new GB(4, 256); gb.masker(NIET);
  const half = p.B / 2, wb = half - 0.06, wt = half - 0.16, c = K.glas, ct = kleur('#2b3a48');
  const ref = [0, (p.yb + p.H) / 2, -(p.sw + p.srb) / 2];
  const P = (s, y, kant) => { const f = (y - p.yb) / (p.H - p.yb); return [kant * (wb + (wt - wb) * f), y, -s]; };
  vlak(gb, [P(p.sw, p.yb, -1), P(p.sw, p.yb, 1), P(p.srf, p.H, 1), P(p.srf, p.H, -1)], [c, c, ct, ct], ref, UV);
  vlak(gb, [P(p.srb, p.yb, -1), P(p.srb, p.yb, 1), P(p.srr, p.H, 1), P(p.srr, p.H, -1)], [c, c, ct, ct], ref, UV);
  for (const kant of [1, -1]) vlak(gb, [P(p.sw, p.yb, kant), P(p.srb, p.yb, kant), P(p.srr, p.H, kant), P(p.srf, p.H, kant)], [c, c, ct, ct], ref, UV);
  return gb;
}

// vaste delen: bumpers, lampen, grille, platen, wielkasten, bodem, interieur (LOD0); LOD1 met banden en donkere ramen
function maakVast(p, lod) {
  const gb = new GB(4, 1024);
  const half = p.B / 2, h = p.L / 2, fa = h - p.fo, ra = fa - p.wb;
  // bodem en wielkastvoering (geen doorkijk onder de wagen)
  doos(gb, -half + 0.08, p.gc - 0.02, -(fa + 0.45), half - 0.08, p.gc + 0.06, -(ra - 0.45), K.zwart, null, 'py');
  for (const s of [fa, ra]) doos(gb, -half + 0.06, p.r - 0.05, -(s + p.r + 0.02), half - 0.06, p.r + p.r * 0.9, -(s - p.r - 0.02), K.zwart, null, 'ny');
  // bumpers
  doos(gb, -half + 0.03, p.gc + 0.02, -(h + 0.04), half - 0.03, p.gc + 0.28, -(h - 0.25), K.bumper);
  doos(gb, -half + 0.03, p.gc + 0.02, h - 0.25, half - 0.03, p.gc + 0.28, h + 0.04, K.bumper);
  // grille en kentekens (zonder tekst)
  const yg = p.gc + 0.32;
  doos(gb, -half * 0.42, yg, -(h + 0.012), half * 0.42, Math.min(p.yf - 0.12, yg + 0.16), -(h - 0.02), K.zwart, null, 'pz');
  gb.masker(0);
  doos(gb, -0.26, p.gc + 0.08, -(h + 0.05), 0.26, p.gc + 0.2, -(h + 0.04), K.plaat, null, 'pz');
  doos(gb, -0.26, p.gc + 0.3, h + 0.0, 0.26, p.gc + 0.42, h + 0.012, K.plaat, null, 'nz');
  // koplampen: gloeien 's avonds (aMasker 1)
  const yk = p.yf - 0.17;
  for (const kant of [1, -1]) {
    gb.masker(0);
    doos(gb, kant * (half - 0.43), yk - 0.075, -(h + 0.012), kant * (half - 0.09), yk + 0.075, -(h - 0.04), K.koplampRand, null, 'pz');
    gb.masker(1);
    doos(gb, kant * (half - 0.40), yk - 0.05, -(h + 0.02), kant * (half - 0.17), yk + 0.05, -(h + 0.0), K.koplamp, null, 'pz');
    // achterlichten
    gb.masker(0.45);
    const ya = (p.achterRuit === false ? 0.95 : p.yt - 0.17);
    doos(gb, kant * (half - 0.38), ya - 0.07, h - 0.03, kant * (half - 0.06), ya + 0.07, h + 0.015, K.achter, null, 'nz');
  }
  gb.masker(0);
  if (lod === 1) {
    // banden en donkere ramen in één stuk
    for (const s of [fa, ra]) for (const kant of [1, -1]) cilinder(gb, kant > 0 ? half - 0.24 : -half + 0.04, kant > 0 ? half - 0.04 : -half + 0.24, p.r, -s, p.r, 6, K.band, K.velgDonker);
    const wb = half - 0.055, wt = half - 0.155, ref = [0, (p.yb + p.H) / 2, -(p.sw + p.srb) / 2];
    const P = (s, y, kant) => { const f = (y - p.yb) / (p.H - p.yb); return [kant * (wb + (wt - wb) * f), y, -s]; };
    vlak(gb, [P(p.sw, p.yb, -1), P(p.sw, p.yb, 1), P(p.srf, p.H, 1), P(p.srf, p.H, -1)], K.glas, ref);
    vlak(gb, [P(p.srb, p.yb, -1), P(p.srb, p.yb, 1), P(p.srr, p.H, 1), P(p.srr, p.H, -1)], K.glas, ref);
    for (const kant of [1, -1]) vlak(gb, [P(p.sw, p.yb, kant), P(p.srb, p.yb, kant), P(p.srr, p.H, kant), P(p.srf, p.H, kant)], K.glas, ref);
    return gb;
  }
  // deurnaden en grepen (donker, net buiten de lak)
  for (const kant of [1, -1]) {
    const x = kant * (half + 0.003), naad = s => vlak(gb, [[x, p.gc + 0.22, -s], [x, p.gc + 0.22, -(s + 0.012)], [x, p.yb - 0.02, -(s + 0.012)], [x, p.yb - 0.02, -s]], K.zwart, [0, 0.5, -s]);
    naad(p.sw - 0.05); if (!p.zij) naad((p.sw + p.srb) / 2 + 0.1);
    doos(gb, kant * (half - 0.005), p.yb - 0.13, -(p.sw - 0.3), kant * (half + 0.012), p.yb - 0.1, -(p.sw - 0.45), K.chroom);
  }
  // interieur: dashboard, stoelen, hemel en deurpanelen naar binnen (eerste persoon)
  const wi = half - 0.1;
  doos(gb, -wi, p.yb - 0.25, -(p.sw - 0.02), wi, p.yb + 0.06, -(p.sw - 0.5), K.dash);
  const stoel = (x, s) => { doos(gb, x - 0.24, p.gc + 0.3, -(s + 0.25), x + 0.24, p.gc + 0.45, -(s - 0.25), K.stoel); doos(gb, x - 0.23, p.gc + 0.45, -(s - 0.18), x + 0.23, p.yb + 0.28, -(s - 0.3), K.stoel); };
  const sd = p.sw - 0.95;
  stoel(-0.38, sd); stoel(0.38, sd);
  if (!p.zij && p.L > 4) doos(gb, -wi + 0.05, p.gc + 0.3, -(sd - 0.75), wi - 0.05, p.gc + 0.45, -(sd - 1.25), K.stoel);
  const hb = half - 0.17;
  vlak(gb, [[-hb, p.H - 0.03, -p.srf], [hb, p.H - 0.03, -p.srf], [hb, p.H - 0.03, -p.srr], [-hb, p.H - 0.03, -p.srr]], kleur('#8d867a'), [0, 10, 0]);
  for (const kant of [1, -1]) vlak(gb, [[kant * (half - 0.07), p.gc + 0.25, -p.sw], [kant * (half - 0.07), p.yb, -p.sw], [kant * (half - 0.07), p.yb, -p.srb], [kant * (half - 0.07), p.gc + 0.25, -p.srb]], K.interieur, [kant * 10, 0.5, 0]);
  // stuurkolom
  buis(gb, [-0.38, p.yb - 0.1, -(p.sw - 0.42)], [-0.38, p.yb - 0.02, -(p.sw - 0.62)], 0.06, K.dash);
  return gb;
}

function maakLicht(p, soort) {
  const gb = new GB(4, 64), half = p.B / 2, h = p.L / 2;
  if (soort === 'rem') {
    gb.masker(0.6);
    const ya = (p.achterRuit === false ? 0.95 : p.yt - 0.17);
    for (const kant of [1, -1]) doos(gb, kant * (half - 0.35), ya - 0.05, h + 0.016, kant * (half - 0.12), ya + 0.05, h + 0.022, kleur('#ff2a1a'), null, 'nz');
    doos(gb, -0.22, p.H - 0.06, -(p.srr - 0.03), 0.22, p.H - 0.02, -(p.srr - 0.05), kleur('#ff2a1a'));   // derde remlicht
    return gb;
  }
  const kant = soort === 'knipL' ? -1 : 1;
  gb.masker(0.7);
  const yk = p.yf - 0.17, ya = (p.achterRuit === false ? 0.95 : p.yt - 0.17);
  doos(gb, kant * (half - 0.09), yk - 0.05, -(h - 0.02), kant * (half + 0.005), yk + 0.05, -(h - 0.13), K.knipper);
  doos(gb, kant * (half - 0.12), ya - 0.11, h + 0.016, kant * (half - 0.04), ya - 0.07, h + 0.024, K.knipper, null, 'nz');
  doos(gb, kant * (half + 0.0), p.yb - 0.2, -(p.sw - 0.05), kant * (half + 0.014), p.yb - 0.16, -(p.sw - 0.14), K.knipper);
  return gb;
}

// wiel: as langs x, buitenkant +x; band, velg met spaken en naaf
function maakWiel(r, bandB, fiets = false) {
  const gb = new GB(4, 256);
  if (fiets) {
    // dunne band, velgrand en spaken als twee platte kruizen
    const n = 12;
    for (let i = 0; i < n; i++) {
      const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2;
      for (const [rr, c] of [[r, K.band], [r - 0.035, K.chroom]]) {
        const p0 = [Math.cos(a0) * rr, Math.sin(a0) * rr], p1 = [Math.cos(a1) * rr, Math.sin(a1) * rr];
        const q0 = [Math.cos(a0) * (rr - 0.035), Math.sin(a0) * (rr - 0.035)], q1 = [Math.cos(a1) * (rr - 0.035), Math.sin(a1) * (rr - 0.035)];
        for (const x of [bandB / 2, -bandB / 2]) vlak(gb, [[x, p0[0], p0[1]], [x, p1[0], p1[1]], [x, q1[0], q1[1]], [x, q0[0], q0[1]]], c, [-x * 10, 0, 0]);
        vlak(gb, [[-bandB / 2, p0[0], p0[1]], [bandB / 2, p0[0], p0[1]], [bandB / 2, p1[0], p1[1]], [-bandB / 2, p1[0], p1[1]]], c, [0, 0, 0]);
      }
    }
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; buis(gb, [0, Math.cos(a) * (r - 0.07), Math.sin(a) * (r - 0.07)], [0, -Math.cos(a) * (r - 0.07), -Math.sin(a) * (r - 0.07)], 0.008, K.chroom); }
    doos(gb, -0.04, -0.03, -0.03, 0.04, 0.03, 0.03, K.velgDonker);
    return gb;
  }
  const n = 10;
  cilinder(gb, -bandB / 2, bandB / 2, 0, 0, r, n, K.band, null);
  // buitenwand: ring band → velg (de binnenkant zie je niet)
  const rv = r * 0.66, xb = bandB / 2, xv = xb - 0.03;
  for (let i = 0; i < n; i++) {
    const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    vlak(gb, [[xb, c0 * r, s0 * r], [xb, c1 * r, s1 * r], [xb, c1 * rv, s1 * rv], [xb, c0 * rv, s0 * rv]], K.band, [-10, 0, 0]);
    vlak(gb, [[xb, c0 * rv, s0 * rv], [xb, c1 * rv, s1 * rv], [xv, c1 * rv, s1 * rv], [xv, c0 * rv, s0 * rv]], K.velg, [0, 0, 0]);
    vlak(gb, [[xv, 0, 0], [xv, c0 * rv, s0 * rv], [xv, c1 * rv, s1 * rv]], K.velgDonker, [-10, 0, 0]);
  }
  // vijf spaken als platte strips, net voor de schijf
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), dc = -s * 0.035, ds = c * 0.035, x = xv + 0.01;
    vlak(gb, [[x, dc, ds], [x, c * rv * 0.95 + dc, s * rv * 0.95 + ds], [x, c * rv * 0.95 - dc, s * rv * 0.95 - ds], [x, -dc, -ds]], K.velg, [-10, 0, 0]);
  }
  doos(gb, xv, -0.045, -0.045, xv + 0.025, 0.045, 0.045, K.chroom, null, 'nx');
  return gb;
}

function maakStuur() {
  // ring in het xy-vlak (kijkt naar +z, naar de bestuurder), straal 0,18, met twee spaken
  const gb = new GB(4, 128), n = 10, r = 0.18, d = 0.028;
  for (let i = 0; i < n; i++) { const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2; buis(gb, [Math.cos(a0) * r, Math.sin(a0) * r, 0], [Math.cos(a1) * r, Math.sin(a1) * r, 0], d, K.dash); }
  buis(gb, [-r, 0, 0], [r, 0, 0], 0.03, K.dash); buis(gb, [0, 0, 0], [0, -r, 0], 0.03, K.dash);
  doos(gb, -0.05, -0.04, -0.02, 0.05, 0.04, 0.02, kleur('#3a3a3e'));
  return gb;
}

// ---------------------------------------------------------------- mensen op en in voertuigen (zittend, low-poly)
const HUID = ['#c99a78', '#8d5a3c', '#e2b896', '#5a3a28', '#b07a54', '#d8a884'];
const JAS = ['#24314a', '#3a2a22', '#5a1e1e', '#2e3b2c', '#1c1c20', '#6b5a3a', '#3b4a66', '#7a2a24'];
const BROEK = ['#2c3446', '#22252b', '#3a3a3a', '#4a3a2a', '#1e2a3a'];
const HAAR = ['#1c140e', '#2a1d14', '#4a3020', '#6b4a2a', '#151515', '#8a6a44'];
export const BERIJDERS = 6;
function mens(gb, v, houding) {
  const huid = kleur(HUID[v % HUID.length]), jas = kleur(JAS[(v * 3 + 1) % JAS.length]), broek = kleur(BROEK[(v * 2) % BROEK.length]), haar = kleur(HAAR[(v * 5 + 2) % HAAR.length]);
  const sch = kleur('#1e1e22'), helm = kleur(['#e8e8e4', '#1c1c20', '#8e1b1b', '#2a3d63'][v % 4]);
  const H = houding;   // { heup:[y,z], knie:[y,z], voet:[y,z], hand:[y,z], voorover }
  const hy = H.heup[0], hz = H.heup[1];
  // romp (iets voorover), schouders, hoofd
  const sy = hy + 0.52, sz = hz - H.voorover;
  for (const k of [1, -1]) {
    buis(gb, [k * 0.1, hy, hz], [k * 0.1, H.knie[0], H.knie[1]], 0.15, broek);
    buis(gb, [k * 0.1, H.knie[0], H.knie[1]], [k * 0.1, H.voet[0] + 0.05, H.voet[1]], 0.12, broek);
    doos(gb, k * 0.1 - 0.055, H.voet[0], H.voet[1] - 0.13, k * 0.1 + 0.055, H.voet[0] + 0.09, H.voet[1] + 0.06, sch);
    buis(gb, [k * 0.19, sy - 0.04, sz], [k * 0.21, (sy + H.hand[0]) / 2 - 0.02, (sz + H.hand[1]) / 2], 0.1, jas);
    buis(gb, [k * 0.21, (sy + H.hand[0]) / 2 - 0.02, (sz + H.hand[1]) / 2], [k * 0.2, H.hand[0], H.hand[1]], 0.085, jas);
    doos(gb, k * 0.2 - 0.04, H.hand[0] - 0.04, H.hand[1] - 0.05, k * 0.2 + 0.04, H.hand[0] + 0.04, H.hand[1] + 0.04, huid);
  }
  // romp als taps blok
  const ref = [0, (hy + sy) / 2, (hz + sz) / 2];
  const r0 = [[-0.17, hy, hz - 0.11], [0.17, hy, hz - 0.11], [0.17, hy, hz + 0.11], [-0.17, hy, hz + 0.11]];
  const r1 = [[-0.23, sy, sz - 0.12], [0.23, sy, sz - 0.12], [0.23, sy, sz + 0.12], [-0.23, sy, sz + 0.12]];
  for (let i = 0; i < 4; i++) vlak(gb, [r0[i], r0[(i + 1) % 4], r1[(i + 1) % 4], r1[i]], jas, ref);
  vlak(gb, r1, jas, ref);
  // hals, hoofd, haar of helm
  const ky = sy + 0.06, kz = sz - 0.02;
  doos(gb, -0.05, sy, kz - 0.05, 0.05, ky + 0.02, kz + 0.05, huid);
  doos(gb, -0.095, ky, kz - 0.12, 0.095, ky + 0.23, kz + 0.1, huid);
  if (H.helm) doos(gb, -0.12, ky + 0.12, kz - 0.14, 0.12, ky + 0.3, kz + 0.13, helm);
  else { doos(gb, -0.105, ky + 0.16, kz - 0.125, 0.105, ky + 0.26, kz + 0.11, haar); doos(gb, -0.105, ky + 0.05, kz + 0.04, 0.105, ky + 0.2, kz + 0.115, haar); }
  // ogen (twee donkere puntjes, voorkant −z)
  doos(gb, -0.06, ky + 0.12, kz - 0.125, -0.03, ky + 0.145, kz - 0.12, kleur('#1a1a20')); doos(gb, 0.03, ky + 0.12, kz - 0.125, 0.06, ky + 0.145, kz - 0.12, kleur('#1a1a20'));
}
// bestuurder: zit met de heup op 0 (stoel), handen naar het stuur
function maakBestuurder(v) { const gb = new GB(4, 512); mens(gb, v, { heup: [0, 0.05], knie: [0.08, -0.42], voet: [-0.3, -0.55], hand: [0.36, -0.42], voorover: -0.04 }); return gb; }
function maakFietser(v, scooter) {
  const gb = new GB(4, 512);
  if (scooter) mens(gb, v, { heup: [0.78, 0.18], knie: [0.62, -0.18], voet: [0.28, -0.22], hand: [0.98, -0.42], voorover: 0.08, helm: true });
  else mens(gb, v, { heup: [0.98, 0.32], knie: [0.62, 0.0], voet: [0.25, 0.0], hand: [1.06, -0.42], voorover: 0.2 });
  return gb;
}

// ---------------------------------------------------------------- fiets en scooter
function maakTweewieler(naam, p, lod) {
  const lak = new GB(4, 512), vast = new GB(4, 512);
  lak.masker(NIET);
  const c = kleur('#e8e8e8'), h = p.L / 2, fa = h - p.fo, ra = fa - p.wb, r = p.r;
  if (naam === 'fiets') {
    // omafiets: lage instap, zadel 0,95, stuur hoog
    const trap = [0, 0.3, -(ra + 0.42)], zadel = [0, 0.92, -(ra + 0.22)], kop = [0, 0.9, -(fa - 0.12)];
    buis(lak, [0, r, -ra], trap, 0.04, c, UV); buis(lak, trap, [0, 0.62, -(ra + 0.28)], 0.04, c, UV);
    buis(lak, [0, r, -ra], [0, 0.62, -(ra + 0.28)], 0.035, c, UV);
    buis(lak, trap, [0, 0.78, -(fa - 0.2)], 0.045, c, UV);
    buis(lak, [0, r, -fa], kop, 0.04, c, UV);
    if (lod === 0) {
      // spatborden en kettingkast in de lakkleur
      for (const [s, a0, a1] of [[fa, 0.2, 2.2], [ra, 0.9, 3.4]]) for (let i = 0; i < 5; i++) {
        const t0 = a0 + (a1 - a0) * i / 5, t1 = a0 + (a1 - a0) * (i + 1) / 5, rr = r + 0.03;
        vlak(lak, [[-0.035, r + Math.sin(t0) * rr, -s - Math.cos(t0) * rr], [0.035, r + Math.sin(t0) * rr, -s - Math.cos(t0) * rr], [0.035, r + Math.sin(t1) * rr, -s - Math.cos(t1) * rr], [-0.035, r + Math.sin(t1) * rr, -s - Math.cos(t1) * rr]], c, [0, r, -s], UV);
      }
      doos(lak, 0.03, 0.24, -(ra + 0.5), 0.07, 0.4, -(ra - 0.02), c, UV);
    }
    doos(vast, -0.08, 0.9, zadel[2] - 0.12, 0.08, 0.96, zadel[2] + 0.06, K.zwart);
    buis(vast, [0, zadel[1], zadel[2]], [0, 0.62, -(ra + 0.28)], 0.03, K.chroom);
    buis(vast, [-0.3, 1.02, kop[2] + 0.2], [0.3, 1.02, kop[2] + 0.2], 0.025, K.chroom);
    buis(vast, kop, [0, 1.02, kop[2] + 0.12], 0.03, K.chroom);
    doos(vast, -0.15, 0.62, -(ra + 0.0), 0.15, 0.66, -(ra - 0.38), K.zwart);                      // bagagedrager
    vast.masker(1); doos(vast, -0.04, 0.72, -(fa - 0.02), 0.04, 0.78, -(fa - 0.08), K.koplamp);  // lampje
    vast.masker(0.45); doos(vast, -0.03, 0.6, -(ra - 0.42), 0.03, 0.64, -(ra - 0.38), K.achter);
    if (lod === 1) for (const s of [fa, ra]) cilinder(vast, -0.02, 0.02, r, -s, r, 8, K.band, null);
  } else {
    // snorscooter: kap, treeplank, buddyseat, scherm
    const prof = [[-h + 0.05, 0.32], [-0.1, 0.32], [0.25, 0.3], [0.5, 0.45], [0.62, 0.95], [0.5, 1.0], [0.35, 0.58], [-0.1, 0.62], [-0.35, 0.72], [-h + 0.12, 0.7], [-h, 0.5]];
    extrudeer(lak, prof, y => (y < 0.4 ? 0.16 : y > 0.8 ? 0.12 : 0.2), lod === 0 ? 0.03 : 0, () => new THREE.Color(0.93, 0.93, 0.93), UV);
    doos(vast, -0.15, 0.72, -(-0.15), 0.15, 0.84, -(-0.72), K.zwart);                         // zadel
    buis(vast, [0, 0.95, -0.6], [0, 1.05, -0.5], 0.04, K.dash);
    buis(vast, [-0.32, 1.05, -0.5], [0.32, 1.05, -0.5], 0.03, K.dash);
    vast.masker(1); doos(vast, -0.07, 0.82, -(0.66), 0.07, 0.9, -(0.6), K.koplamp);
    vast.masker(0.45); doos(vast, -0.06, 0.66, h - 0.04, 0.06, 0.72, h + 0.005, K.achter);
    vast.masker(0); doos(vast, -0.18, 1.0, -0.66, 0.18, 1.28, -0.62, K.glas);              // windscherm
    if (lod === 1) for (const s of [fa, ra]) cilinder(vast, -0.05, 0.05, r, -s, r, 8, K.band, null);
  }
  return { lak, vast };
}

// ---------------------------------------------------------------- alles
export function bouwModellen() {
  const uit = {}, bytes = { n: 0 };
  const telt = gb => { bytes.n += gb.bytes; return gb; };
  for (const [naam, p] of Object.entries(SOORTEN)) {
    const h = p.L / 2, fa = h - p.fo, ra = fa - p.wb;
    if (p.klasse === 'auto') {
      const bandB = p.B > 1.95 ? 0.23 : 0.21, wx = p.B / 2 - bandB / 2 - 0.035;
      uit[naam] = {
        p, lak: [0, 1, 2].map(l => telt(maakLak(p, l))), ruit: telt(maakRuit(p)), vast: [0, 1].map(l => telt(maakVast(p, l))),
        rem: telt(maakLicht(p, 'rem')), knipL: telt(maakLicht(p, 'knipL')), knipR: telt(maakLicht(p, 'knipR')),
        wiel: telt(maakWiel(p.r, bandB)), stuur: telt(maakStuur()),
        wielen: [[wx, p.r, -fa, 1], [-wx, p.r, -fa, 1], [wx, p.r, -ra, 0], [-wx, p.r, -ra, 0]],
        stuurPos: [-0.38, p.yb + 0.02, -(p.sw - 0.66)], stoel: [-0.38, p.gc + 0.42, -(p.sw - 0.95)],
        oog: [-0.38, p.oog, -(p.sw - 1.05)], deur: [-(p.B / 2 + 0.55), -(p.sw - 0.9)],
      };
    } else {
      const lod0 = maakTweewieler(naam, p, 0), lod1 = maakTweewieler(naam, p, 1);
      uit[naam] = {
        p, lak: [telt(lod0.lak), telt(lod1.lak), telt(lod1.lak)], ruit: null, vast: [telt(lod0.vast), telt(lod1.vast)],
        wiel: telt(maakWiel(p.r, naam === 'fiets' ? 0.045 : 0.1, naam === 'fiets')),
        wielen: [[0, p.r, -fa, 1], [0, p.r, -ra, 0]], stoel: [0, 0, 0], oog: [0, naam === 'fiets' ? 1.62 : 1.5, naam === 'fiets' ? 0.05 : 0.0], deur: [-0.6, 0],
      };
    }
  }
  const bestuurder = [], fietser = [], scooteraar = [];
  for (let v = 0; v < BERIJDERS; v++) { bestuurder.push(telt(maakBestuurder(v))); fietser.push(telt(maakFietser(v, false))); scooteraar.push(telt(maakFietser(v, true))); }
  return { soorten: uit, bestuurder, fietser, scooteraar, bytes: bytes.n };
}
// driehoeken per LOD (voor tests en het verslag)
export function driehoeken(m, naam) {
  const s = m.soorten[naam], t = g => g ? g.driehoeken : 0;
  if (s.p.klasse === 'auto') return {
    lod0: t(s.lak[0]) + t(s.ruit) + t(s.vast[0]) + t(s.rem) + t(s.knipL) + t(s.knipR) + 4 * t(s.wiel) + t(s.stuur) + t(m.bestuurder[0]),
    lod1: t(s.lak[1]) + t(s.vast[1]) + t(s.rem), lod2: t(s.lak[2]),
  };
  return { lod0: t(s.lak[0]) + t(s.vast[0]) + 2 * t(s.wiel) + t(m.fietser[0]), lod1: t(s.lak[1]) + t(s.vast[1]) + t(m.fietser[0]), lod2: t(s.lak[2]) };
}
