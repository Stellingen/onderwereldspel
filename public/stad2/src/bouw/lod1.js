// LOD1 van een pand (04 §5.8): doos met het silhouet van de bekroning, 24-60 driehoeken; de gevel krijgt de laag `gevel1`
// (één raamvak per as en verdieping) zodat het pand op afstand dezelfde ramen houdt. Werpt ook de zonschaduw.
// Kleuren en maten komen uit pand() van gevel.js (zelfde recept, zelfde zaad), zodat de wissel LOD0 → LOD1 niet verkleurt.
import { LAAG } from './stijlen.js';
import { kleur } from './gb.js';

export function lod1(b, m, info, metGevel = true) {
  const w = info.b, d = info.diep, yT = info.yT, top = info.hoogte, k = info.kleuren.wand, dak = info.kleuren.dak;
  const zij = k.clone().multiplyScalar(.9), ach = k.clone().multiplyScalar(.82);
  b.zet(m);
  // gevel: u = assen, v = verdiepingen vanaf de begane grond (bg 3,75 m, dan 3 m)
  b.laag(metGevel ? LAAG.gevel1 : info.kleuren.wandLaag);
  const v = y => y < 3.75 ? y / 3.75 : 1 + (y - 3.75) / 3;
  const n = [0, 0, -1], ia = b.vert(0, 0, 0, n, k, [0, 0]), ib = b.vert(w, 0, 0, n, k, [info.kol, 0]), ic = b.vert(w, yT, 0, n, k, [info.kol, v(yT)]), id = b.vert(0, yT, 0, n, k, [0, v(yT)]);
  b._idx(ia, ic, ib); b._idx(ia, id, ic);
  b.laag(info.kleuren.wandLaag);
  b.quad([0, 0, 0], [0, yT, 0], [0, yT, d], [0, 0, d], [-1, 0, 0], zij);
  b.quad([w, 0, 0], [w, yT, 0], [w, yT, d], [w, 0, d], [1, 0, 0], zij);
  b.quad([0, 0, d], [w, 0, d], [w, yT, d], [0, yT, d], [0, 0, 1], ach);
  if (info.stijl === 'lijst') {
    const nok = yT + 3.4;
    b.laag(LAAG.effen); b.kist(-.02, yT - .1, -.38, w + .02, yT + .32, .2, kleur('#e4ded0'), 'pzny', .75);
    b.laag(LAAG.dak);
    b.quad([0, yT + .3, -.1], [w, yT + .3, -.1], [w, nok, d / 2], [0, nok, d / 2], [0, .75, -.66], dak);
    b.quad([0, nok, d / 2], [w, nok, d / 2], [w, yT, d], [0, yT, d], [0, .75, .66], dak.clone().multiplyScalar(.9));
    b.laag(info.kleuren.wandLaag);
    b.tri([0, yT, 0], [0, nok, d / 2], [0, yT, d], [-1, 0, 0], zij, zij, zij); b.tri([w, yT, 0], [w, nok, d / 2], [w, yT, d], [1, 0, 0], zij, zij, zij);
  } else {
    const nok = top - .4, cx = w / 2;
    b.laag(info.kleuren.wandLaag);
    // vereenvoudigde top: trapezium met punt (hals, klok, trap lijken op afstand op elkaar)
    b.veelhoek([[0, yT], [w * .2, yT + (top - yT) * .45], [w * .32, top - .2], [cx, top], [w * .68, top - .2], [w * .8, yT + (top - yT) * .45], [w, yT]], [], 0, k);
    b.laag(LAAG.dak);
    b.quad([0, yT, .4], [cx, nok, .4], [cx, nok, d], [0, yT, d], [-.7, .7, 0], dak);
    b.quad([cx, nok, .4], [w, yT, .4], [w, yT, d], [cx, nok, d], [.7, .7, 0], dak.clone().multiplyScalar(.88));
    b.laag(info.kleuren.wandLaag); b.tri([0, yT, d], [cx, nok, d], [w, yT, d], [0, 0, 1], ach, ach, ach);
  }
  b.zet(null);
}
