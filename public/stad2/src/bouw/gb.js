// Geometriebouwer (GB): alles van één materiaal in één buffer. Draait in de browser, in de worker en in Node (één grammatica,
// 04 §1). Per vertex: positie, normaal, uv (wereldmeters / S, of eigen uv), kleur (lineair, met gebakken AO), laag (welke
// tegel in de textuurarray) en masker (opaak: lampgloed 0..1; glas: raamzaad 0..1 voor aan/uit per raam).
// Gebaseerd op `GB` uit de proef (proef-stad/index.html), uitgebreid met laag, masker en een driehoekenteller.
// E2: geïndexeerd (een vierhoek = 4 vertices en 6 indexen) in groeiende typed arrays, met de matrix uitgeschreven: de worker
// bouwt hiermee de panden van een chunk uit hun recepten (doel ≤ 15 ms per chunk op een telefoon, 04 §3.5).
import * as THREE from '../../vendor/three.module.min.js';

const _n = new THREE.Vector3(), _m3 = new THREE.Matrix3();

function groei(a, nodig) {
  if (a.length >= nodig) return a;
  let n = a.length * 2; while (n < nodig) n *= 2;
  const b = new a.constructor(n); b.set(a); return b;
}

export class GB {
  constructor(S = 4, start = 1024) {
    this.S = S; this._laag = 0; this._masker = 0; this.M = null; this.N = null;
    this.P = new Float32Array(start * 3); this.Nn = new Float32Array(start * 3); this.U = new Float32Array(start * 2);
    this.C = new Float32Array(start * 3); this.L = new Uint8Array(start); this.K = new Float32Array(start);
    this.I = new Uint32Array(start * 2);
    this.nV = 0; this.nI = 0;
    this._e = null; this._ne = null;
  }
  // matrix van wat volgt (null = geen); de normaalmatrix één keer per zet
  zet(m) {
    this.M = m;
    if (m) { this._e = m.elements; this.N = _m3.getNormalMatrix(m).clone(); this._ne = this.N.elements; }
    else { this._e = null; this.N = null; this._ne = null; }
    return this;
  }
  laag(n) { this._laag = n; return this; }
  masker(v) { this._masker = v; return this; }
  get driehoeken() { return this.nI / 3; }
  // vlakke kopie van de posities (alleen voor tests en vergelijken)
  get p() { return Array.from(this.P.subarray(0, this.nV * 3)); }

  _ruimte(nv, ni) {
    const v = this.nV + nv, i = this.nI + ni;
    if (v * 3 > this.P.length) {
      this.P = groei(this.P, v * 3); this.Nn = groei(this.Nn, v * 3); this.U = groei(this.U, v * 2);
      this.C = groei(this.C, v * 3); this.L = groei(this.L, v); this.K = groei(this.K, v);
    }
    if (i > this.I.length) this.I = groei(this.I, i);
  }
  // één vertex; geeft zijn nummer. t = eigen uv [u, v], anders wereldmeters / S
  vert(x, y, z, n, c, t) {
    this._ruimte(1, 0);
    let px = x, py = y, pz = z, nx = n[0], ny = n[1], nz = n[2];
    const e = this._e;
    if (e) {
      px = e[0] * x + e[4] * y + e[8] * z + e[12]; py = e[1] * x + e[5] * y + e[9] * z + e[13]; pz = e[2] * x + e[6] * y + e[10] * z + e[14];
      const q = this._ne;
      const ax = q[0] * nx + q[3] * ny + q[6] * nz, ay = q[1] * nx + q[4] * ny + q[7] * nz, az = q[2] * nx + q[5] * ny + q[8] * nz;
      nx = ax; ny = ay; nz = az;
    }
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l;
    const i = this.nV++, i3 = i * 3, i2 = i * 2;
    this.P[i3] = px; this.P[i3 + 1] = py; this.P[i3 + 2] = pz;
    this.Nn[i3] = nx; this.Nn[i3 + 1] = ny; this.Nn[i3 + 2] = nz;
    // uv in wereldmaten na de matrix, zodat gespiegelde en verschoven panden naadloos doorlopen
    if (t) { this.U[i2] = t[0]; this.U[i2 + 1] = t[1]; }
    else {
      // vlak op de dominante as (E2b): vloer xz, wand langs x (pz, py) of langs z (px, py). Een dakvlak van 45° kiest de wand,
      // zodat de pannenrijen evenwijdig aan de nok lopen (vroeger u = v op schuine vlakken: diagonale strepen en moiré)
      const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
      if (ay > ax + .02 && ay > az + .02) { this.U[i2] = px / this.S; this.U[i2 + 1] = pz / this.S; }
      else if (ax >= az) { this.U[i2] = pz / this.S; this.U[i2 + 1] = py / this.S; }
      else { this.U[i2] = px / this.S; this.U[i2 + 1] = py / this.S; }
    }
    this.C[i3] = c.r; this.C[i3 + 1] = c.g; this.C[i3 + 2] = c.b;
    this.L[i] = this._laag; this.K[i] = this._masker;
    return i;
  }
  _idx(a, b, c) { this._ruimte(0, 3); const I = this.I, j = this.nI; I[j] = a; I[j + 1] = b; I[j + 2] = c; this.nI = j + 3; }
  // draairichting zo dat de voorkant naar n wijst (in lokale maten, vóór de matrix)
  static _voor(a, b, c, n) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    return (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] >= 0;
  }
  tri(a, b, c, n, ca, cb, cc) {
    const ia = this.vert(a[0], a[1], a[2], n, ca), ib = this.vert(b[0], b[1], b[2], n, cb), ic = this.vert(c[0], c[1], c[2], n, cc);
    if (GB._voor(a, b, c, n)) this._idx(ia, ib, ic); else this._idx(ia, ic, ib);
  }
  // vierhoek a-b-c-d; k2 = kleur van b en c (verloop, bijvoorbeeld AO onderaan)
  quad(a, b, c, d, n, k, k2) {
    const kb = k2 || k;
    const ia = this.vert(a[0], a[1], a[2], n, k), ib = this.vert(b[0], b[1], b[2], n, kb), ic = this.vert(c[0], c[1], c[2], n, kb), id = this.vert(d[0], d[1], d[2], n, k);
    if (GB._voor(a, b, c, n)) { this._idx(ia, ib, ic); this._idx(ia, ic, id); } else { this._idx(ia, ic, ib); this._idx(ia, id, ic); }
  }
  // vlak in het xy-vlak (normaal -z) met eigen uv van 0 tot nu × nv (ruitjes per vak)
  ruit(x0, y0, x1, y1, z, k, nu, nv) {
    const n = [0, 0, -1];
    const a = this.vert(x0, y0, z, n, k, [0, 0]), b = this.vert(x1, y0, z, n, k, [nu, 0]), c = this.vert(x1, y1, z, n, k, [nu, nv]), d = this.vert(x0, y1, z, n, k, [0, nv]);
    this._idx(a, c, b); this._idx(a, d, c);
  }
  // kist; zonder = vlakken die weg mogen ('px','nx','py','ny','pz','nz'); onder = donkerder onderkant (gebakken AO)
  kist(x0, y0, z0, x1, y1, z1, k, zonder = '', onder) {
    const kb = onder ? k.clone().multiplyScalar(onder) : k;
    if (!zonder.includes('px')) this.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0], kb, k);
    if (!zonder.includes('nx')) this.quad([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [-1, 0, 0], kb, k);
    if (!zonder.includes('py')) this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], k);
    if (!zonder.includes('ny')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], kb);
    if (!zonder.includes('pz')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], kb, k);
    if (!zonder.includes('nz')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1], kb, k);
  }
  // veelhoek in het xy-vlak op diepte z (met gaten), normaal (0,0,nz)
  veelhoek(pts, gaten, z, k, nz = -1) {
    const v2 = pts.map(p => new THREE.Vector2(p[0], p[1])), g2 = gaten.map(g => g.map(p => new THREE.Vector2(p[0], p[1])));
    const alle = v2.concat(...g2), f = THREE.ShapeUtils.triangulateShape(v2, g2), n = [0, 0, nz];
    const idx = alle.map(p => this.vert(p.x, p.y, z, n, k));
    for (const [a, b, c] of f) {
      const A = [alle[a].x, alle[a].y, z], B = [alle[b].x, alle[b].y, z], C = [alle[c].x, alle[c].y, z];
      if (GB._voor(A, B, C, n)) this._idx(idx[a], idx[b], idx[c]); else this._idx(idx[a], idx[c], idx[b]);
    }
  }
  // vlak met n punten (x, z) op hoogte y (normaal omhoog), driehoeken uit triangulateShape; voor grond, water en daken
  grondvlak(pts, y, k, gaten = []) {
    const v2 = pts.map(p => new THREE.Vector2(p[0], p[1])), g2 = gaten.map(g => g.map(p => new THREE.Vector2(p[0], p[1])));
    const alle = v2.concat(...g2), f = THREE.ShapeUtils.triangulateShape(v2, g2), n = [0, 1, 0];
    const idx = alle.map(p => this.vert(p.x, y, p.y, n, k));
    for (const [a, b, c] of f) {
      const A = [alle[a].x, y, alle[a].y], B = [alle[b].x, y, alle[b].y], C = [alle[c].x, y, alle[c].y];
      if (GB._voor(A, B, C, n)) this._idx(idx[a], idx[b], idx[c]); else this._idx(idx[a], idx[c], idx[b]);
    }
  }
  // bestaande three-geometrie erbij (eigen matrix, één kleur)
  geo(g, m, k) {
    const P = g.attributes.position, N = g.attributes.normal, oud = this.M, mm = oud ? oud.clone().multiply(m) : m;
    this.zet(mm);
    const basis = this.nV;
    for (let i = 0; i < P.count; i++) this.vert(P.getX(i), P.getY(i), P.getZ(i), [N.getX(i), N.getY(i), N.getZ(i)], k);
    if (g.index) { const I = g.index; for (let i = 0; i < I.count; i += 3) this._idx(basis + I.getX(i), basis + I.getX(i + 1), basis + I.getX(i + 2)); }
    else for (let i = 0; i < P.count; i += 3) this._idx(basis + i, basis + i + 1, basis + i + 2);
    this.zet(oud);
  }
  // voegt een andere bouwer toe (zelfde soort materiaal)
  voeg(b) {
    this._ruimte(b.nV, b.nI);
    const v = this.nV;
    this.P.set(b.P.subarray(0, b.nV * 3), v * 3); this.Nn.set(b.Nn.subarray(0, b.nV * 3), v * 3); this.U.set(b.U.subarray(0, b.nV * 2), v * 2);
    this.C.set(b.C.subarray(0, b.nV * 3), v * 3); this.L.set(b.L.subarray(0, b.nV), v); this.K.set(b.K.subarray(0, b.nV), v);
    for (let i = 0; i < b.nI; i++) this.I[this.nI + i] = b.I[i] + v;
    this.nV += b.nV; this.nI += b.nI;
    return this;
  }
  leeg() { this.nV = 0; this.nI = 0; return this; }
  bouw() {
    const g = new THREE.BufferGeometry(), v = this.nV;
    g.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, v * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.Nn.slice(0, v * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(this.U.slice(0, v * 2), 2));
    g.setAttribute('color', new THREE.BufferAttribute(this.C.slice(0, v * 3), 3));
    g.setAttribute('aLaag', new THREE.BufferAttribute(Float32Array.from(this.L.subarray(0, v)), 1));
    g.setAttribute('aMasker', new THREE.BufferAttribute(this.K.slice(0, v), 1));
    g.setIndex(new THREE.BufferAttribute(v < 65536 ? Uint16Array.from(this.I.subarray(0, this.nI)) : this.I.slice(0, this.nI), 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
  // bytes op de GPU (voor de eigen boekhouding in kern/meten.js)
  get bytes() { return this.nV * (12 + 12 + 8 + 12 + 4 + 4) + this.nI * (this.nV < 65536 ? 2 : 4); }
}

// kleur uit een sRGB-hexwaarde, lineair (zoals THREE.Color dat doet). Altijd een eigen kopie (de bouwdoos vermenigvuldigt
// erop), maar de tekst wordt één keer ontleed: dat scheelt in de worker een derde van de tijd.
const _kleuren = new Map();
export const kleur = h => { let c = _kleuren.get(h); if (!c) { c = new THREE.Color(h); _kleuren.set(h, c); } return c.clone(); };

// zaadbare toevalsgenerator (mulberry32), zodat een straat elke keer hetzelfde wordt gebouwd
export function zaad(s) {
  let t0 = s >>> 0;
  const r = () => { t0 = (t0 + 0x6D2B79F5) >>> 0; let t = t0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.kies = a => a[Math.floor(r() * a.length)];
  r.weeg = tabel => { let x = r() * Object.values(tabel).reduce((s, v) => s + v, 0); for (const [k, v] of Object.entries(tabel)) { x -= v; if (x <= 0) return k; } return Object.keys(tabel)[0]; };
  return r;
}
