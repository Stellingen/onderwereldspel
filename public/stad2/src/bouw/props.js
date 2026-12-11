// Props van de stad als vormen (04 §11.2): één InstancedMesh per vorm. Gedeeld door de wijk (wereld/wereld.js) en het
// bouwscript (dat alleen de soortnummers en de botsvorm gebruikt). Maten 04 §4: iep tot ±11 m (stam 4,5), lantaarn Ams 5 m.
// Bomen niet als kubussen maar als 5-7 afgeschuinde klodders met een tint per laag (tekenstijl 06/10 §3.2).
import * as THREE from '../../vendor/three.module.min.js';
import { GB, kleur, zaad } from './gb.js';
import { LAAG } from './stijlen.js';

// soortnummer = plek in deze lijst (staat zo in de chunkbestanden; alleen achteraan toevoegen)
export const SOORTEN = ['boom-iep', 'lantaarn-ams', 'lantaarn-gevel', 'paaltje', 'fiets'];
export const BOTS = { 'boom-iep': 0.24, 'lantaarn-ams': 0.15, 'lantaarn-gevel': 0, 'paaltje': 0.07, 'fiets': 0 };
export const SCHADUW = { 'boom-iep': true, 'lantaarn-ams': true, 'lantaarn-gevel': false, 'paaltje': false, 'fiets': false };
export const LICHT = { 'lantaarn-ams': { y: 4.8 }, 'lantaarn-gevel': { y: 3.6 } };

// afgeschuinde klodder: een achtkant met een kleinere boven- en onderkant (18 driehoeken per laag)
function klodder(b, cx, cy, cz, rx, ry, rz, k, k2) {
  const n = 7, ring = (y, f) => { const r = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + .3; r.push([cx + Math.cos(a) * rx * f, y, cz + Math.sin(a) * rz * f]); } return r; };
  const r0 = ring(cy - ry, .55), r1 = ring(cy - ry * .25, 1), r2 = ring(cy + ry * .45, .9), top = [cx, cy + ry, cz], bot = [cx, cy - ry * 1.05, cz];
  const kd = k2 || k.clone().multiplyScalar(.72);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, mid = (a, c) => [(a[0] + c[0]) / 2 - cx, 0, (a[2] + c[2]) / 2 - cz];
    const nz = mid(r1[i], r1[j]), l = Math.hypot(nz[0], nz[2]) || 1;
    b.quad(r0[i], r0[j], r1[j], r1[i], [nz[0] / l, -.45, nz[2] / l], kd, kd);
    b.quad(r1[i], r1[j], r2[j], r2[i], [nz[0] / l, .15, nz[2] / l], kd, k);
    b.tri(r2[i], r2[j], top, [nz[0] / l * .6, .8, nz[2] / l * .6], k, k, k);
    b.tri(r0[j], r0[i], bot, [0, -1, 0], kd, kd, kd);
  }
}

export function maakVormen() {
  const r = zaad(31);
  const v = {};
  // iep: stam met twee takken, kruin uit zeven klodders in drie tinten
  {
    const b = new GB(2); b.laag(LAAG.hout);
    const stam = kleur('#4a3c30');
    b.kist(-.17, 0, -.17, .17, 4.4, .17, stam, 'ny', .7);
    b.kist(-.09, 4.0, -.09, .09, 6.2, .09, stam, 'ny'); b.kist(.05, 4.2, -.07, .9, 4.38, .07, stam, 'ny'); b.kist(-.8, 4.6, -.07, -.05, 4.76, .07, stam, 'ny');
    b.laag(LAAG.blad);
    const tinten = ['#5a8a3a', '#4d7a34', '#3f6a2e'];
    [[2.6, 1.7, 2.4, 0, 6.6, 0, 1], [2.0, 1.5, 2.0, 1.5, 7.4, .8, 0], [2.2, 1.5, 1.8, -1.4, 7.6, -.8, 1], [1.8, 1.4, 1.8, .3, 9.0, .2, 0],
      [1.6, 1.2, 1.5, -1.9, 6.6, 1.2, 2], [1.5, 1.2, 1.7, 2.0, 6.3, -1.3, 2], [1.4, 1.1, 1.4, -.5, 9.7, -.6, 0]]
      .forEach(([w, h, d, x, y, z, t]) => klodder(b, x, y, z, w / 2 + .2, h / 2 + .15, d / 2 + .2, kleur(tinten[t]).multiplyScalar(.9 + r() * .2)));
    v['boom-iep'] = b;
  }
  // lantaarn Ams 5 m, donkergroen, kap als lampgloed (masker 1)
  {
    const b = new GB(); b.laag(LAAG.effen); const pg = kleur('#1d3328');
    b.kist(-.13, 0, -.13, .13, .55, .13, pg, 'ny'); b.kist(-.06, .55, -.06, .06, 4.5, .06, pg, 'nyny'); b.kist(-.21, 4.5, -.21, .21, 4.57, .21, pg);
    b.kist(-.24, 5.06, -.24, .24, 5.16, .24, pg); b.kist(-.05, 5.16, -.05, .05, 5.35, .05, pg, 'ny');
    b.masker(1); b.kist(-.15, 4.57, -.15, .15, 5.06, .15, kleur('#f6c47c'), 'nypy'); b.masker(0);
    v['lantaarn-ams'] = b;
  }
  // gevellantaarn op een console (lokaal: gevel op z = +0,35, de lamp hangt naar −z)
  {
    const b = new GB(); b.laag(LAAG.effen); const pg = kleur('#22262a');
    b.kist(-.05, 3.55, -.05, .05, 3.6, .38, pg, 'ny'); b.kist(-.17, 3.75, -.17, .17, 3.82, .17, pg);
    b.kist(-.13, 3.3, -.13, .13, 3.35, .13, pg);
    b.masker(1); b.kist(-.1, 3.35, -.1, .1, 3.75, .1, kleur('#f6c47c'), 'ny'); b.masker(0);
    v['lantaarn-gevel'] = b;
  }
  // Amsterdammertje
  { const b = new GB(); b.laag(LAAG.effen); const k = kleur('#4a2620'); b.kist(-.06, 0, -.06, .06, .78, .06, k, 'ny', .75); b.kist(-.075, .7, -.075, .075, .8, .075, k, 'ny'); v.paaltje = b; }
  // fiets 1,75 m, wielen 0,68
  {
    const b = new GB(); b.laag(LAAG.effen); const zw = kleur('#1c1c1e'), fr = kleur('#5a1f1f');
    const wiel = new THREE.TorusGeometry(.33, .025, 4, 12);
    b.geo(wiel, new THREE.Matrix4().makeTranslation(-.55, .34, 0), zw); b.geo(wiel, new THREE.Matrix4().makeTranslation(.55, .34, 0), zw);
    b.kist(-.55, .33, -.02, .1, .37, .02, fr); b.kist(-.05, .37, -.02, -.01, .9, .02, fr); b.kist(-.05, .82, -.02, .5, .86, .02, fr); b.kist(.48, .34, -.02, .52, 1.0, .02, fr);
    b.kist(.42, .98, -.28, .5, 1.02, .28, zw); b.kist(-.16, .9, -.08, .08, .95, .08, zw);
    v.fiets = b;
  }
  return v;
}

// LOD1-boom (voor de m-laag): stam + twee klodders, ±40 driehoeken
export function boomLod1(b, x, y, z, s, k) {
  b.laag(LAAG.hout); b.kist(x - .17 * s, y, z - .17 * s, x + .17 * s, y + 4.6 * s, z + .17 * s, kleur('#4a3c30'), 'ny');
  b.laag(LAAG.blad); klodder(b, x, y + 7.2 * s, z, 2.6 * s, 2.2 * s, 2.5 * s, k);
}
