// LOD1 van een pand (04 §5.8): doos met het echte silhouet van de bekroning (trap-, hals- en klokgevel uit dezelfde
// topVorm als LOD0), 24-75 driehoeken; de gevel krijgt de laag `gevel1` (één raamvak per as en verdieping) zodat het pand op
// afstand zijn raamritme houdt; een hoekpand ook op zijn zijgevel. Werpt ook de zonschaduw.
// Kleuren en maten komen uit pand() van gevel.js (zelfde recept, zelfde zaad), zodat de wissel LOD0 → LOD1 niet verkleurt.
import { LAAG } from './stijlen.js';
import { kleur } from './gb.js';
import { topVorm, zijMatrix } from './gevel.js';

// rasterwand: u = assen, v = verdiepingen vanaf de begane grond (bg 3,75 m, dan 3 m)
const vRaster = y => y < 3.75 ? y / 3.75 : 1 + (y - 3.75) / 3;
function rasterWand(b, w, yT, assen, k) {
  const n = [0, 0, -1], ia = b.vert(0, 0, 0, n, k, [0, 0]), ib = b.vert(w, 0, 0, n, k, [assen, 0]), ic = b.vert(w, yT, 0, n, k, [assen, vRaster(yT)]), id = b.vert(0, yT, 0, n, k, [0, vRaster(yT)]);
  b._idx(ia, ic, ib); b._idx(ia, id, ic);
}

export function lod1(b, m, info, metGevel = true) {
  const w = info.b, d = info.diep, yT = info.yT, top = info.hoogte, k = info.kleuren.wand, dak = info.kleuren.dak;
  const zij = k.clone().multiplyScalar(.9), ach = k.clone().multiplyScalar(.82);
  b.zet(m);
  b.laag(metGevel ? LAAG.gevel1 : info.kleuren.wandLaag);
  rasterWand(b, w, yT, info.kol, k);
  b.laag(info.kleuren.wandLaag);
  for (const kant of [0, 1]) {
    if (metGevel && (kant ? info.hoekR : info.hoekL)) {
      // zijgevel van een hoekpand: zelfde raamvakken (2-3 assen over de diepte)
      b.zet(zijMatrix(m, kant, w, d)); b.laag(LAAG.gevel1); rasterWand(b, d, yT, d >= 12 ? 3 : 2, zij); b.zet(m); b.laag(info.kleuren.wandLaag);
    } else if (kant) b.quad([w, 0, 0], [w, yT, 0], [w, yT, d], [w, 0, d], [1, 0, 0], zij);
    else b.quad([0, 0, 0], [0, yT, 0], [0, yT, d], [0, 0, d], [-1, 0, 0], zij);
  }
  b.quad([0, 0, d], [w, 0, d], [w, yT, d], [0, yT, d], [0, 0, 1], ach);
  if (info.stijl === 'lijst') {
    const nok = yT + 3.4;
    b.laag(LAAG.effen); b.kist(-.02, yT - .1, -.38, w + .02, yT + .32, .2, kleur('#e4ded0'), 'pzny', .75);
    b.laag(LAAG.dak);
    b.quad([w, yT + .3, -.1], [w, nok, d / 2], [0, nok, d / 2], [0, yT + .3, -.1], [0, .75, -.66], dak.clone().multiplyScalar(.84), dak.clone().multiplyScalar(1.06));
    b.quad([w, yT, d], [w, nok, d / 2], [0, nok, d / 2], [0, yT, d], [0, .75, .66], dak.clone().multiplyScalar(.76), dak.clone().multiplyScalar(.98));
    // dakkapel als blok: van boven en van opzij blijft het dak herkenbaar
    b.laag(LAAG.effen); b.kist(w / 2 - .7, yT + 1.0, 1.0, w / 2 + .7, yT + 2.45, 2.6, kleur('#d8d2c4'), 'pzny');
    b.laag(info.kleuren.wandLaag);
    b.tri([0, yT, 0], [0, nok, d / 2], [0, yT, d], [-1, 0, 0], zij, zij, zij); b.tri([w, yT, 0], [w, nok, d / 2], [w, yT, d], [1, 0, 0], zij, zij, zij);
  } else {
    const nok = top - .4, cx = w / 2;
    // het echte silhouet (trap, hals of klok) met een witte rand eromheen bij hals en klok
    b.laag(info.kleuren.wandLaag);
    const vorm = topVorm(info.stijl, w, yT).vorm;
    if (info.stijl !== 'trap') b.laag(LAAG.effen).veelhoek(vorm.map(p => [p[0] + (p[1] > yT + .01 ? (p[0] < cx ? -.12 : p[0] > cx ? .12 : 0) : 0), p[1] + (p[1] > yT + .01 ? .12 : 0)]), [], .03, kleur('#e4ded0'));
    b.laag(info.kleuren.wandLaag).veelhoek(vorm, [], 0, k);
    b.laag(LAAG.dak);
    b.quad([0, yT, .4], [cx, nok, .4], [cx, nok, d], [0, yT, d], [-.7, .7, 0], dak.clone().multiplyScalar(.82), dak.clone().multiplyScalar(1.05));
    b.quad([cx, nok, .4], [w, yT, .4], [w, yT, d], [cx, nok, d], [.7, .7, 0], dak.clone().multiplyScalar(1.0), dak.clone().multiplyScalar(.8));
    b.laag(info.kleuren.wandLaag); b.tri([0, yT, d], [cx, nok, d], [w, yT, d], [0, 0, 1], ach, ach, ach);
  }
  b.zet(null);
}
