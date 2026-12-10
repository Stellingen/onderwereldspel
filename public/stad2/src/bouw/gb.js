// Geometriebouwer (GB): alles van één materiaal in één buffer. Draait in de browser en in Node (één grammatica, 04 §1).
// Per vertex: positie, normaal, uv (wereldmeters / S, of eigen uv), kleur (lineair, met gebakken AO), laag (welke tegel in
// de textuurarray) en masker (opaak: lampgloed 0..1; glas: raamzaad 0..1 voor aan/uit per raam).
// Gebaseerd op `GB` uit de proef (proef-stad/index.html), uitgebreid met laag, masker en een driehoekenteller.
import * as THREE from '../../vendor/three.module.min.js';

const _v = new THREE.Vector3(), _n = new THREE.Vector3();

export class GB {
  constructor(S = 4) {
    this.p = []; this.n = []; this.u = []; this.c = []; this.l = []; this.m = [];
    this.M = null; this.N = null; this.S = S; this._laag = 0; this._masker = 0;
  }
  zet(m) { this.M = m; this.N = m ? new THREE.Matrix3().getNormalMatrix(m) : null; return this; }
  laag(n) { this._laag = n; return this; }
  masker(v) { this._masker = v; return this; }
  get driehoeken() { return this.p.length / 9; }

  vert(x, y, z, n, c, t) {
    const S = this.S, ax = Math.abs(n[0]), ay = Math.abs(n[1]);
    if (this.M) { _v.set(x, y, z).applyMatrix4(this.M); _n.set(n[0], n[1], n[2]).applyMatrix3(this.N).normalize(); }
    else { _v.set(x, y, z); _n.set(n[0], n[1], n[2]); }
    // uv in wereldmaten na de matrix, zodat gespiegelde en verschoven panden naadloos doorlopen
    const u = t ? t[0] : (Math.abs(_n.x) > .5 ? _v.z : _v.x) / S;
    const v = t ? t[1] : (Math.abs(_n.y) > .5 ? _v.z : _v.y) / S;
    void ax; void ay;
    this.p.push(_v.x, _v.y, _v.z); this.n.push(_n.x, _n.y, _n.z); this.u.push(u, v); this.c.push(c.r, c.g, c.b);
    this.l.push(this._laag); this.m.push(this._masker);
  }
  tri(a, b, c, n, ca, cb, cc) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const d = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2];
    if (d < 0) { const t = b; b = c; c = t; const tc = cb; cb = cc; cc = tc; }
    this.vert(a[0], a[1], a[2], n, ca); this.vert(b[0], b[1], b[2], n, cb); this.vert(c[0], c[1], c[2], n, cc);
  }
  // vierhoek a-b-c-d; k2 = kleur van c en d (verloop, bijvoorbeeld AO onderaan)
  quad(a, b, c, d, n, k, k2) {
    const kb = k2 || k;
    this.tri(a, b, c, n, k, k2 ? kb : k, k2 ? kb : k); this.tri(a, c, d, n, k, k2 ? kb : k, k);
  }
  // vlak in het xy-vlak (normaal -z) met eigen uv van 0 tot nu × nv (ruitjes per vak)
  ruit(x0, y0, x1, y1, z, k, nu, nv) {
    const n = [0, 0, -1];
    this.vert(x0, y0, z, n, k, [0, 0]); this.vert(x1, y1, z, n, k, [nu, nv]); this.vert(x1, y0, z, n, k, [nu, 0]);
    this.vert(x0, y0, z, n, k, [0, 0]); this.vert(x0, y1, z, n, k, [0, nv]); this.vert(x1, y1, z, n, k, [nu, nv]);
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
    const alle = v2.concat(...g2), f = THREE.ShapeUtils.triangulateShape(v2, g2);
    for (const [a, b, c] of f) this.tri([alle[a].x, alle[a].y, z], [alle[b].x, alle[b].y, z], [alle[c].x, alle[c].y, z], [0, 0, nz], k, k, k);
  }
  // bestaande three-geometrie erbij (eigen matrix, één kleur)
  geo(g, m, k) {
    g = g.index ? g.toNonIndexed() : g; const P = g.attributes.position, N = g.attributes.normal;
    const oud = this.M, mm = oud ? oud.clone().multiply(m) : m; this.zet(mm);
    for (let i = 0; i < P.count; i++) this.vert(P.getX(i), P.getY(i), P.getZ(i), [N.getX(i), N.getY(i), N.getZ(i)], k);
    this.zet(oud);
  }
  // voegt een andere bouwer toe (zelfde soort materiaal)
  voeg(b) {
    this.p.push(...b.p); this.n.push(...b.n); this.u.push(...b.u); this.c.push(...b.c); this.l.push(...b.l); this.m.push(...b.m);
    return this;
  }
  bouw() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aLaag', new THREE.Float32BufferAttribute(this.l, 1));
    g.setAttribute('aMasker', new THREE.Float32BufferAttribute(this.m, 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
  // bytes op de GPU (voor de eigen boekhouding in kern/meten.js)
  get bytes() { return (this.p.length + this.n.length + this.u.length + this.c.length + this.l.length + this.m.length) * 4; }
}

// kleur uit een sRGB-hexwaarde, lineair (zoals THREE.Color dat doet)
export const kleur = h => new THREE.Color(h);

// zaadbare toevalsgenerator (mulberry32), zodat een straat elke keer hetzelfde wordt gebouwd
export function zaad(s) {
  let t0 = s >>> 0;
  const r = () => { t0 = (t0 + 0x6D2B79F5) >>> 0; let t = t0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.kies = a => a[Math.floor(r() * a.length)];
  r.weeg = tabel => { let x = r() * Object.values(tabel).reduce((s, v) => s + v, 0); for (const [k, v] of Object.entries(tabel)) { x -= v; if (x <= 0) return k; } return Object.keys(tabel)[0]; };
  return r;
}
