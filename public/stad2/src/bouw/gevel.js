// Gebouwen uit een bouwdoos (04 §5.8), eerste stijl: het Amsterdamse grachtenpand.
// pand(gb, matrix, recept, stijl) → { hoogte, deuren, driehoeken, proxy }
//   gb     = { opaak: GB, glas: GB, proxy: GB }  (proxy = LOD1-doos, werpt de zonschaduw)
//   matrix = THREE.Matrix4 van het pand: gevel in het vlak z = 0, straat aan de kant −z, het pand loopt naar +z
//   recept = { b, lagen, diep, bekroning: 'lijst'|'hals'|'klok'|'trap', zaad, luifel }
// Regel: geometrie alleen als iets ≥ 12 cm uitsteekt of ≥ 2 texels breed is; roeden en panelen zitten in de textuur.
// Plafonds per module (driehoeken LOD0): raam ≤ 30, voordeur ≤ 28, kroonlijst ≤ 34, trapgevel ≤ 165, halsgevel ≤ 96,
// klokgevel ≤ 98, dakkapel ≤ 40. Grachtenpand gemiddeld ±750, hooguit 1.190. De test `tests/eenheid/stad2-gevel.test.js` telt dat na.
import * as THREE from '../../vendor/three.module.min.js';
import { kleur, zaad } from './gb.js';
import { LAAG, AMS } from './stijlen.js';

export const PLAFOND = { raam: 30, deur: 28, kroonlijst: 34, trap: 165, hals: 96, klok: 98, dakkapel: 40, dak: 64, pand: 1190, hoekpand: 1500 };
const _zm = new THREE.Matrix4(), _zr = new THREE.Matrix4();

// silhouet van de topgevel (hals, klok, trap) in het gevelvlak; gedeeld met LOD1, zodat het pand op afstand zijn vorm houdt
export function topVorm(stijl, w, yT) {
  let vorm, top;
  if (stijl === 'trap') {
    const k = w < 6 ? 3 : 4, H = w * .95, ins = (w - w * .3) / 2, dx = ins / k, dy = H / (k + 1); vorm = [[0, yT]];
    for (let i = 0; i < k; i++) vorm.push([i * dx, yT + (i + 1) * dy], [(i + 1) * dx, yT + (i + 1) * dy]);
    vorm.push([ins, yT + H], [w - ins, yT + H]);
    for (let i = k - 1; i >= 0; i--) vorm.push([w - (i + 1) * dx, yT + (i + 1) * dy], [w - i * dx, yT + (i + 1) * dy]);
    vorm.push([w, yT]); top = yT + H;
    return { vorm, top, k, dx, dy, H, ins };
  }
  if (stijl === 'hals') {
    const n0 = w * .3, n1 = w * .7, H = 3.6; top = yT + H + .7;
    vorm = [[0, yT], [0, yT + .5], [w * .17, yT + .5], [w * .23, yT + .85], [n0, yT + 1.5], [n0, yT + H], [w / 2, yT + H + .7], [n1, yT + H], [n1, yT + 1.5], [w * .77, yT + .85], [w * .83, yT + .5], [w, yT + .5], [w, yT]];
    return { vorm, top };
  }
  const H = 3.4; top = yT + H + .25;
  vorm = [[0, yT], [0, yT + .4], [w * .12, yT + .45], [w * .19, yT + .8], [w * .23, yT + 1.5], [w * .25, yT + 2.5], [w * .3, yT + 3.1], [w * .4, yT + H], [w * .5, yT + H + .25],
    [w * .6, yT + H], [w * .7, yT + 3.1], [w * .75, yT + 2.5], [w * .77, yT + 1.5], [w * .81, yT + .8], [w * .88, yT + .45], [w, yT + .4], [w, yT]];
  return { vorm, top };
}

// matrix van een zijgevel: lokaal x langs de diepte, gevelvlak z = 0 met de normaal naar buiten (−z lokaal), zoals de voorgevel
export function zijMatrix(m, kant, w, diep, uit = _zm) {
  return uit.copy(m).multiply(kant ? _zr.makeTranslation(w, 0, 0).multiply(new THREE.Matrix4().makeRotationY(-Math.PI / 2)) : _zr.makeTranslation(0, 0, diep).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)));
}

// zijgevel van een hoekpand (E2b): geen blinde muur aan de straat, maar ramen in hetzelfde ritme als de voorgevel en een plint
function zijgevel(gb, m, kant, w, diep, verd, yT, wk, kz, metBaksteen, r, S, PLINT, beide = false) {
  const O = gb.opaak, G = gb.glas, M = zijMatrix(m, kant, w, diep);
  O.zet(M); G.zet(M);
  const n = Math.max(1, Math.min(diep >= 12 ? 3 : 2, Math.floor((beide ? 9 : 12) / verd))), rw = S.raam.b, gaten = [], ramen = [];
  for (let i = 0; i < n; i++) {
    const cx = 1.6 + (diep - 3.2) * (n === 1 ? .5 : i / (n - 1));
    for (let v = 0; v < verd; v++) {
      const hgt = v === 0 ? S.raam.bg : v === 1 ? S.raam.bg : v === 2 ? S.raam.verd : S.raam.derde;
      const y0 = v === 0 ? 1.0 : S.bg + (v - 1) * S.verdieping + (S.verdieping - hgt) * 0.55;
      const g = { x0: cx - rw / 2, x1: cx + rw / 2, y0, y1: y0 + hgt }; gaten.push(g); ramen.push([g, [2, v < verd - 1 ? 3 : 2]]);
    }
  }
  O.laag(metBaksteen ? LAAG.baksteen : LAAG.pleister); muur(O, 0, diep, 0, yT, 0, gaten, wk);
  for (const [g, rd] of ramen) raam(gb, g, kz, metBaksteen, rd, r, S);
  O.laag(LAAG.effen); O.kist(0, 0, -.03, diep, .32, 0.01, PLINT, 'pz', .6);
  O.zet(m); G.zet(m);
}

// telt wat een module kostte (alleen gebruikt door de test)
export const telling = { aan: false, modules: [] };
function tel(naam, gb, voor) {
  if (!telling.aan) return;
  telling.modules.push({ naam, driehoeken: gb.opaak.driehoeken + gb.glas.driehoeken - voor });
}
const som = gb => gb.opaak.driehoeken + gb.glas.driehoeken;

// muur in het vlak z met rechthoekige gaten; normaal −z (naar de straat)
function muur(b, x0, x1, y0, y1, z, gaten, k) {
  const ys = [y0, y1]; for (const g of gaten) ys.push(g.y0, g.y1);
  const Y = [...new Set(ys)].filter(y => y >= y0 && y <= y1).sort((a, c) => a - c);
  for (let i = 0; i < Y.length - 1; i++) {
    const a = Y[i], c = Y[i + 1], m = (a + c) / 2;
    const dicht = gaten.filter(g => g.y0 <= m && g.y1 >= m).sort((p, q) => p.x0 - q.x0); let x = x0;
    for (const g of dicht) { if (g.x0 > x) b.quad([x, a, z], [g.x0, a, z], [g.x0, c, z], [x, c, z], [0, 0, -1], k); x = Math.max(x, g.x1); }
    if (x < x1) b.quad([x, a, z], [x1, a, z], [x1, c, z], [x, c, z], [0, 0, -1], k);
  }
}

// raam in 26 driehoeken: dagkanten (3 vlakken), kozijnring en tussendorpel als voorvlakken, twee glasvlakken met de
// roeden in de textuur, lekdorpel (2 vlakken) en bij baksteen een strek (1 vlak). Glasmasker = raamzaad (aan of uit).
function raam(gb, g, kozijn, metStrek, roeden, r, S) {
  const voor = som(gb), O = gb.opaak, d = S.raam.dagkant, f = S.raam.kozijn;
  const dag = kleur(S.dagkant), steen = kleur(S.steen);
  O.laag(LAAG.effen);
  O.quad([g.x0, g.y0, 0], [g.x0, g.y1, 0], [g.x0, g.y1, d], [g.x0, g.y0, d], [1, 0, 0], dag);
  O.quad([g.x1, g.y0, 0], [g.x1, g.y1, 0], [g.x1, g.y1, d], [g.x1, g.y0, d], [-1, 0, 0], dag);
  O.quad([g.x0, g.y1, 0], [g.x1, g.y1, 0], [g.x1, g.y1, d], [g.x0, g.y1, d], [0, -1, 0], dag.clone().multiplyScalar(.7));
  const zk = d - 0.05;
  const vlak = (x0, y0, x1, y1, zz, k) => O.quad([x0, y0, zz], [x1, y0, zz], [x1, y1, zz], [x0, y1, zz], [0, 0, -1], k);
  vlak(g.x0, g.y0, g.x0 + f, g.y1, zk, kozijn); vlak(g.x1 - f, g.y0, g.x1, g.y1, zk, kozijn);
  vlak(g.x0 + f, g.y1 - f, g.x1 - f, g.y1, zk, kozijn); vlak(g.x0 + f, g.y0, g.x1 - f, g.y0 + f, zk, kozijn);
  const mid = g.y0 + (g.y1 - g.y0) * 0.56; vlak(g.x0 + f, mid - .04, g.x1 - f, mid + .04, zk - .01, kozijn);
  const [nx, ny] = roeden, tint = kleur(r.kies(S.glas));
  gb.glas.masker(r());
  gb.glas.ruit(g.x0 + f, g.y0 + f, g.x1 - f, mid - .04, d, tint, nx, 1);
  gb.glas.ruit(g.x0 + f, mid + .04, g.x1 - f, g.y1 - f, d, tint, nx, ny);
  O.quad([g.x0 - .06, g.y0, -.07], [g.x1 + .06, g.y0, -.07], [g.x1 + .06, g.y0, d], [g.x0 - .06, g.y0, d], [0, 1, 0], steen);
  vlak(g.x0 - .06, g.y0 - .07, g.x1 + .06, g.y0, -.07, steen.clone().multiplyScalar(.8));
  if (metStrek) vlak(g.x0 - .1, g.y1, g.x1 + .1, g.y1 + .2, -.02, steen);
  tel('raam', gb, voor);
}

// voordeur in 24 driehoeken: drie dagkanten, deurblad, twee panelen (alleen voorvlak), stoeptrede (5 vlakken), knop
function deur(gb, dg, dk, S) {
  const voor = som(gb), O = gb.opaak.laag(LAAG.effen), dag = kleur('#a69e90'), steen = kleur(S.steen), t = 0.22;
  O.quad([dg.x0, dg.y0, 0], [dg.x0, dg.y1, 0], [dg.x0, dg.y1, t], [dg.x0, dg.y0, t], [1, 0, 0], dag);
  O.quad([dg.x1, dg.y0, 0], [dg.x1, dg.y1, 0], [dg.x1, dg.y1, t], [dg.x1, dg.y0, t], [-1, 0, 0], dag);
  O.quad([dg.x0, dg.y1, 0], [dg.x1, dg.y1, 0], [dg.x1, dg.y1, t], [dg.x0, dg.y1, t], [0, -1, 0], dag.clone().multiplyScalar(.7));
  const vlak = (x0, y0, x1, y1, z, k) => O.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, -1], k);
  vlak(dg.x0, dg.y0, dg.x1, dg.y1, t - .02, dk);
  const lk = dk.clone().multiplyScalar(1.18);
  vlak(dg.x0 + .12, dg.y0 + .2, dg.x1 - .12, dg.y0 + .95, t - .05, lk);
  vlak(dg.x0 + .12, dg.y0 + 1.1, dg.x1 - .12, dg.y1 - .15, t - .05, lk);
  vlak(dg.x1 - .2, dg.y0 + 1.0, dg.x1 - .14, dg.y0 + 1.08, t - .07, kleur('#c9a440'));
  O.kist(dg.x0 - .2, 0, -.5, dg.x1 + .2, dg.y0, 0, steen, 'pz', .7);
  tel('deur', gb, voor);
}

// nokvorst: een donkere rug op de nok (van boven de lijn die het dak leest), 6 driehoeken
function nokVorst(O, [a, b], dakK) {
  const k = dakK.clone().multiplyScalar(.62), dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l * .12, nz = dx / l * .12;
  O.laag(LAAG.effen);
  O.quad([a[0] - nx, a[1] - .02, a[2] - nz], [b[0] - nx, b[1] - .02, b[2] - nz], [b[0], b[1] + .1, b[2]], [a[0], a[1] + .1, a[2]], [-nx, .8, -nz], k);
  O.quad([a[0] + nx, a[1] - .02, a[2] + nz], [b[0] + nx, b[1] - .02, b[2] + nz], [b[0], b[1] + .1, b[2]], [a[0], a[1] + .1, a[2]], [nx, .8, nz], k.clone().multiplyScalar(.85));
  O.laag(LAAG.dak);
}
// schoorsteen in baksteen met een donkere afdekplaat, 18 driehoeken
function schoorsteen(O, x, z, y0, y1, r, S) {
  const k = kleur(r.kies(S.schoorsteen)), b = .3;
  O.laag(LAAG.baksteen); O.kist(x - b, y0, z - b * 1.3, x + b, y1, z + b * 1.3, k, 'nypy', .8);
  O.laag(LAAG.effen); O.kist(x - b - .06, y1, z - b * 1.3 - .06, x + b + .06, y1 + .12, z + b * 1.3 + .06, kleur('#3a3634'), 'ny');
}

export function pand(gb, m, recept, S = AMS) {
  const r = zaad(recept.zaad || 1), O = gb.opaak, G = gb.glas, P = gb.proxy;
  const startO = O.driehoeken, startG = G.driehoeken;
  O.zet(m); G.zet(m); if (P) P.zet(m);
  const w = recept.b, verd = recept.lagen, diep = recept.diep || 12, stijl = recept.bekroning || 'lijst';
  const metBaksteen = stijl !== 'lijst' || r() < .4;
  const wandLaag = metBaksteen ? LAAG.baksteen : LAAG.pleister;
  // ±6% helderheid per pand uit het zaad (04 §5.3)
  const wk = kleur(r.kies(metBaksteen ? S.baksteen : S.pleister)).multiplyScalar(0.94 + r() * 0.12);
  const kz = kleur(r.kies(S.kozijn)), WIT = kleur(S.wit), PLINT = kleur(S.plint);
  const h0 = S.bg, fh = S.verdieping, yT = h0 + (verd - 1) * fh;
  const kol = w < 5.6 ? 2 : w < 7.6 ? 3 : 4, rw = Math.min(S.raam.b, w / kol * .55);
  const gaten = [], ramen = [], deuren = [];
  const deurKol = r() < .5 ? 0 : kol - 1;
  for (let i = 0; i < kol; i++) {
    const cx = w * (i + .5) / kol;
    if (i === deurKol) {
      gaten.push({ x0: cx - S.deur.b / 2, x1: cx + S.deur.b / 2, y0: .17, y1: .17 + S.deur.h, deur: 1 },
        { x0: cx - S.deur.b / 2, x1: cx + S.deur.b / 2, y0: 2.5, y1: 3.1, boven: 1 });
    } else {
      const g = { x0: cx - rw / 2, x1: cx + rw / 2, y0: 1.0, y1: 1.0 + S.raam.bg }; gaten.push(g); ramen.push([g, [2, 3]]);
    }
    for (let v = 1; v < verd; v++) {
      const hgt = v === 1 ? S.raam.bg : v === 2 ? S.raam.verd : S.raam.derde;
      const y0 = h0 + (v - 1) * fh + (fh - hgt) * 0.55;
      const g = { x0: cx - rw / 2, x1: cx + rw / 2, y0, y1: y0 + hgt }; gaten.push(g); ramen.push([g, [2, v < verd - 1 ? 3 : 2]]);
    }
  }
  O.laag(wandLaag); muur(O, 0, w, 0, yT, 0, gaten, wk);
  for (const [g, rd] of ramen) raam(gb, g, kz, metBaksteen, rd, r, S);
  for (const g of gaten.filter(g => g.boven)) raam(gb, g, kz, false, [3, 1], r, S);
  const dg = gaten.find(g => g.deur);
  deur(gb, dg, kleur(r.kies(S.deurKleur)), S);
  deuren.push({ x: (dg.x0 + dg.x1) / 2, y: 0, z: -0.5, b: S.deur.b, h: S.deur.h, soort: 'decor' });

  // plint en (bij lijstgevels) waterlijsten; achterkant tegen de muur weggelaten
  O.laag(LAAG.effen); O.kist(0, 0, -.03, w, .32, 0.01, PLINT, 'pz', .6);
  if (stijl === 'lijst') for (let v = 1; v < verd; v++) O.kist(0, h0 + (v - 1) * fh - .08, -.12, w, h0 + (v - 1) * fh + .04, 0, WIT, 'pzny');
  // zijmuren (alleen boven de buren zichtbaar, maar goedkoop) en achtergevel
  O.laag(wandLaag);
  const hoekL = !!recept.hoekL, hoekR = !!recept.hoekR;
  if (hoekL) zijgevel(gb, m, 0, w, diep, verd, yT, wk.clone().multiplyScalar(.95), kz, metBaksteen, r, S, PLINT, hoekR);
  else O.quad([0, 0, 0], [0, yT, 0], [0, yT, diep], [0, 0, diep], [-1, 0, 0], wk.clone().multiplyScalar(.92));
  O.laag(wandLaag);
  if (hoekR) zijgevel(gb, m, 1, w, diep, verd, yT, wk.clone().multiplyScalar(.95), kz, metBaksteen, r, S, PLINT, hoekL);
  else O.quad([w, 0, 0], [w, yT, 0], [w, yT, diep], [w, 0, diep], [1, 0, 0], wk.clone().multiplyScalar(.92));
  O.laag(wandLaag);
  O.quad([0, 0, diep], [w, 0, diep], [w, yT, diep], [0, yT, diep], [0, 0, 1], wk.clone().multiplyScalar(.85));

  // bekroning
  let top = yT, nok;
  const dakK = kleur(r.kies(S.dak));
  if (stijl === 'lijst') {
    let voor = som(gb);
    O.laag(LAAG.effen);
    O.kist(-.02, yT - .1, -.38, w + .02, yT + .32, .2, WIT, 'pz', .75);
    O.kist(-.02, yT + .32, -.2, w + .02, yT + .44, .2, WIT, 'pzny');
    tel('kroonlijst', gb, voor);
    nok = yT + 3.4; top = nok; const zn = diep / 2;
    voor = som(gb);
    // dakvlakken met een zacht verloop: goot donkerder (beschut), nok lichter (open lucht); nokvorst, goot, schoorsteen
    O.laag(LAAG.dak);
    O.quad([w, yT + .3, -.1], [w, nok, zn], [0, nok, zn], [0, yT + .3, -.1], [0, .75, -.66], dakK.clone().multiplyScalar(.84), dakK.clone().multiplyScalar(1.06));
    O.quad([w, yT, diep], [w, nok, zn], [0, nok, zn], [0, yT, diep], [0, .75, .66], dakK.clone().multiplyScalar(.76), dakK.clone().multiplyScalar(.98));
    nokVorst(O, [[0, nok, zn], [w, nok, zn]], dakK);
    O.laag(LAAG.effen); O.kist(-.02, yT - .16, diep - .02, w + .02, yT + .04, diep + .2, kleur(S.goot), 'ny');
    schoorsteen(O, w * (.25 + r() * .5), zn + 1.4, nok - .2 - 1.4 * 3.4 / (diep - zn), nok + .9, r, S);
    tel('dak', gb, voor);
    O.laag(wandLaag);
    for (const x of [0, w]) { const s = x ? 1 : -1; O.tri([x, yT, -.1], [x, nok, zn], [x, yT, diep], [s, 0, 0], wk.clone().multiplyScalar(.92), wk.clone().multiplyScalar(.92), wk.clone().multiplyScalar(.92)); }
    // dakkapel
    voor = som(gb);
    const dx = w / 2; O.laag(LAAG.effen); O.kist(dx - .7, yT + 1.0, 1.0, dx + .7, yT + 2.3, 2.6, WIT, 'pzny');
    O.laag(LAAG.dak); O.kist(dx - .85, yT + 2.3, .9, dx + .85, yT + 2.45, 2.7, dakK, 'pz');
    G.masker(r()); G.ruit(dx - .5, yT + 1.15, dx + .5, yT + 2.15, .98, kleur('#3a4654'), 2, 2);
    tel('dakkapel', gb, voor);
  } else {
    const voor = som(gb);
    O.laag(LAAG.effen);
    const tv = topVorm(stijl, w, yT), vorm = tv.vorm; top = tv.top;
    if (stijl === 'trap') {
      const { k, dx, dy, H, ins } = tv;
      // stenen dekplaten op de treden (achter- en onderkant vallen weg)
      for (let i = 0; i < k; i++) {
        O.kist(i * dx - .05, yT + (i + 1) * dy, -.06, (i + 1) * dx + .02, yT + (i + 1) * dy + .12, .42, WIT, 'pzny');
        O.kist(w - (i + 1) * dx - .02, yT + (i + 1) * dy, -.06, w - i * dx + .05, yT + (i + 1) * dy + .12, .42, WIT, 'pzny');
      }
      O.kist(ins - .05, yT + H, -.06, w - ins + .05, yT + H + .14, .42, WIT, 'pzny');
    }
    const cx = w / 2, luik = [[cx - .44, yT + .7], [cx + .44, yT + .7], [cx + .44, yT + 1.95], [cx - .44, yT + 1.95]];
    O.laag(wandLaag); O.veelhoek(vorm, [luik], 0, wk);
    const voorRaam = som(gb);
    raam(gb, { x0: cx - .44, x1: cx + .44, y0: yT + .7, y1: yT + 1.95 }, kz, false, [2, 2], r, S);
    const raamKost = som(gb) - voorRaam;
    // witte rand om hals- en klokgevel: dezelfde vorm iets groter, net achter de gevel
    if (stijl !== 'trap') {
      const opp = vorm.reduce((s, p, i) => { const q = vorm[(i + 1) % vorm.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) > 0 ? 1 : -1;
      const rand = vorm.map((p, i) => {
        const a = vorm[(i - 1 + vorm.length) % vorm.length], c = vorm[(i + 1) % vorm.length];
        const n1 = [(p[1] - a[1]), -(p[0] - a[0])], n2 = [(c[1] - p[1]), -(c[0] - p[0])], l1 = Math.hypot(...n1) || 1, l2 = Math.hypot(...n2) || 1;
        let nx = n1[0] / l1 + n2[0] / l2, ny = n1[1] / l1 + n2[1] / l2; const l = Math.hypot(nx, ny) || 1; nx *= opp * .16 / l; ny *= opp * .16 / l;
        return [p[0] + (p[1] > yT + .01 ? nx : 0), p[1] + (p[1] > yT + .01 ? ny : 0)];
      });
      O.laag(LAAG.effen); O.veelhoek(rand, [], .03, WIT);
    }
    // dikte van de top: alleen de schuine en verticale randen boven de dakvoet
    O.laag(wandLaag);
    for (let i = 0; i < vorm.length - 1; i++) {
      const a = vorm[i], c = vorm[i + 1]; if (a[1] <= yT + .01 && c[1] <= yT + .01) continue;
      const nx = c[1] - a[1], ny = -(c[0] - a[0]), l = Math.hypot(nx, ny) || 1;
      O.quad([a[0], a[1], 0], [c[0], c[1], 0], [c[0], c[1], .4], [a[0], a[1], .4], [-nx / l || 0, -ny / l || 0, 0], wk.clone().multiplyScalar(.85));
    }
    // hijsbalk
    O.laag(LAAG.hout); O.kist(cx - .08, top - .85, -.95, cx + .08, top - .68, .05, kleur('#2a2620'), 'pz');
    if (telling.aan) telling.modules.push({ naam: stijl, driehoeken: som(gb) - voor - raamKost });
    // dak met de nok haaks op de straat
    nok = top - .4;
    const vd = som(gb);
    O.laag(LAAG.dak);
    O.quad([0, yT, .4], [cx, nok, .4], [cx, nok, diep], [0, yT, diep], [-.7, .7, 0], dakK.clone().multiplyScalar(.82), dakK.clone().multiplyScalar(1.05));
    O.quad([cx, nok, .4], [w, yT, .4], [w, yT, diep], [cx, nok, diep], [.7, .7, 0], dakK.clone().multiplyScalar(1.0), dakK.clone().multiplyScalar(.8));
    nokVorst(O, [[cx, nok, .4], [cx, nok, diep]], dakK);
    // goten tussen de buren: een donkere lijn langs beide dakvoeten (van boven leesbaar als scheiding tussen de panden)
    O.laag(LAAG.effen); const gk = kleur(S.goot);
    for (const x0 of [0, w - .2]) O.quad([x0, yT + .07, .4], [x0 + .2, yT + .07, .4], [x0 + .2, yT + .07, diep], [x0, yT + .07, diep], [0, 1, 0], gk);
    { const off = .5 + r() * .4; schoorsteen(O, cx + (r() < .5 ? -1 : 1) * off, Math.max(1.6, diep - 2.2 - r() * 2), nok - (off + .45) * (nok - yT) / cx, nok + .8, r, S); }
    tel('dak', gb, vd);
    O.laag(wandLaag); O.tri([0, yT, diep], [cx, nok, diep], [w, yT, diep], [0, 0, 1], wk, wk, wk);
  }
  // luifel bij een café
  if (recept.luifel) {
    const lk = kleur(r.kies(S.luifel)); const g = gaten.find(g => !g.deur && !g.boven && g.y0 < 2);
    if (g) {
      O.laag(LAAG.effen);
      O.quad([g.x0 - .3, 3.35, 0], [g.x1 + .3, 3.35, 0], [g.x1 + .3, 2.75, -1.3], [g.x0 - .3, 2.75, -1.3], [0, .9, -.4], lk);
      O.quad([g.x0 - .3, 2.75, -1.3], [g.x1 + .3, 2.75, -1.3], [g.x1 + .3, 2.5, -1.3], [g.x0 - .3, 2.5, -1.3], [0, 0, -1], lk.clone().multiplyScalar(.8));
    }
  }
  // LOD1-proxy: doos met dak, werpt de zonschaduw (04 §5.5: gebouwen werpen schaduw met hun LOD1-proxy)
  let proxy = 0;
  if (P) {
    const k = kleur('#808080'), p0 = P.driehoeken;
    P.kist(0, 0, 0, w, yT, diep, k, 'ny');
    const n = stijl === 'lijst' ? yT + 3.4 : top - .4;
    if (stijl === 'lijst') {
      P.quad([0, yT, 0], [w, yT, 0], [w, n, diep / 2], [0, n, diep / 2], [0, .7, -.7], k);
      P.quad([0, n, diep / 2], [w, n, diep / 2], [w, yT, diep], [0, yT, diep], [0, .7, .7], k);
    } else {
      P.veelhoek([[0, yT], [w / 2, top], [w, yT]], [], 0, k);
      P.quad([0, yT, 0], [w / 2, n, 0], [w / 2, n, diep], [0, yT, diep], [-.7, .7, 0], k);
      P.quad([w / 2, n, 0], [w, yT, 0], [w, yT, diep], [w / 2, n, diep], [.7, .7, 0], k);
    }
    proxy = P.driehoeken - p0;
    P.zet(null);
  }
  // deuren naar wereldcoördinaten (buitenkant van de deur, kijkrichting naar de straat)
  const v = new THREE.Vector3(), n = new THREE.Vector3(0, 0, -1).transformDirection(m);
  for (const d of deuren) { v.set(d.x, d.y, d.z).applyMatrix4(m); d.x = v.x; d.y = v.y; d.z = v.z; d.ry = Math.atan2(n.x, -n.z); }
  O.zet(null); G.zet(null);
  return { b: w, hoogte: top, diep, deuren, proxy, driehoeken: (O.driehoeken - startO) + (G.driehoeken - startG),
    kleuren: { wand: wk, dak: dakK, wandLaag, kozijn: kz }, yT, kol, stijl, verd, hoekL, hoekR };
}

// recept uit een zaad en de stijl (straatwand → pand)
export function maakRecept(r, S = AMS, extra = {}) {
  return {
    b: Math.round((S.breedte[0] + r() * (S.breedte[1] - S.breedte[0])) * 16) / 16,  // hele texels
    lagen: S.lagen[0] + Math.floor(r() * (S.lagen[1] - S.lagen[0] + 1)),
    diep: S.diep[0] + Math.floor(r() * (S.diep[1] - S.diep[0] + 1)),
    bekroning: r.weeg(S.bekroning),
    zaad: Math.floor(r() * 1e9),
    ...extra,
  };
}
