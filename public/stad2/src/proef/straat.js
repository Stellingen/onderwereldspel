// De proefstraat als eerste chunk, in de browser gebouwd (04 bouwvolgorde E1). Een Amsterdamse gracht van 128 m in chunk
// c_02_03 (x 256-384, z 384-512, De Gordel), met aan beide kanten grachtenpanden uit de bouwdoos, stoep, klinkers, kade,
// water, een boogbrug, iepen, lantaarns, paaltjes en fietsen. Vanaf E2 komt een chunk uit de pijplijn (bron → bouw.js →
// chunks/<hash>/n/c_CX_CZ.bin); dit bestand gaat dan weg.
import * as THREE from '../../vendor/three.module.min.js';
import { GB, kleur, zaad } from '../bouw/gb.js';
import { pand, maakRecept } from '../bouw/gevel.js';
import { LAAG, AMS } from '../bouw/stijlen.js';

export const CHUNK = { cx: 2, cz: 3, x0: 256, z0: 384, x1: 384, z1: 512 };
const MIDZ = 448;                                    // hart van de gracht
const HALF = 19.6;                                   // gevel tot hart (gevel tot gevel 39,2 m)
export const Z = {
  zuidGevel: MIDZ + HALF, noordGevel: MIDZ - HALF,
  stoep: 2.2, rijbaan: 6.2, kade: 8.6,               // afstanden vanaf de gevel
  water: -1.45,
};
export const BRUG = { x0: 316, x1: 324 };            // 8 m brede boogbrug halverwege de chunk
const STOEP_Y = 0.12, KADE_Y = 0.1;

// vloerhoogte (E1: één laag; vanaf E2 vloer.js met spans)
export function hoogteOp(x, z) {
  const zs = Z.zuidGevel, zn = Z.noordGevel;
  if (x >= BRUG.x0 && x <= BRUG.x1 && z > zn + Z.kade && z < zs - Z.kade) {
    const t = (z - (zn + Z.kade)) / ((zs - Z.kade) - (zn + Z.kade));
    return 0.2 + 0.85 * Math.sin(Math.PI * t);
  }
  const d = z > MIDZ ? zs - z : z - zn;               // afstand tot de eigen gevel
  if (d < Z.stoep) return STOEP_Y;
  if (d < Z.rijbaan) return 0;
  if (d < Z.kade) return KADE_Y;
  return Z.water;
}

export function bouwStraat({ scene, mat, bots, meten }) {
  const r = zaad(20261210);
  const gb = { opaak: new GB(), glas: new GB(), proxy: new GB() };
  const deuren = [];
  let panden = 0;
  // twee rijen panden: zuidkant kijkt naar het noorden (zoals in de bouwdoos), noordkant gespiegeld
  for (const kant of ['zuid', 'noord']) {
    let x = CHUNK.x0, i = 0;
    while (x < CHUNK.x1 - 0.5) {
      const recept = maakRecept(r, AMS, { luifel: (i++ % 7) === 3 });
      let w = recept.b; const rest = CHUNK.x1 - x - w;
      if (rest < AMS.breedte[0]) w = CHUNK.x1 - x;      // laatste pand vult de chunk
      if (w > 9.5) { w = (CHUNK.x1 - x) / 2; }
      recept.b = w;
      const m = new THREE.Matrix4();
      if (kant === 'zuid') m.makeTranslation(x, 0, Z.zuidGevel); else m.makeRotationY(Math.PI).setPosition(x + w, 0, Z.noordGevel);
      const uit = pand(gb, m, recept, AMS);
      deuren.push(...uit.deuren); panden++;
      x += w;
    }
  }

  // grond: stoep, rijbaan, kade, kaderanden en kademuur, aan beide kanten (gespiegeld om het hart van de gracht)
  const O = gb.opaak, G1 = kleur('#ffffff');
  const vlak = (laag, x0, x1, z0, z1, y, k = G1) => { O.laag(laag); O.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, 1, 0], k); };
  const XA = CHUNK.x0 - 70, XB = CHUNK.x1 + 70;
  for (const s of [1, -1]) {
    const g = s > 0 ? Z.zuidGevel : Z.noordGevel, zz = d => g - s * d;
    const z2 = (a, b) => [Math.min(zz(a), zz(b)), Math.max(zz(a), zz(b))];
    vlak(LAAG.tegel, XA, XB, ...z2(0, Z.stoep), STOEP_Y, kleur('#d8d2c8'));
    vlak(LAAG.klinker, XA, XB, ...z2(Z.stoep, Z.rijbaan), 0, kleur('#9a7464'));
    vlak(LAAG.kade, XA, XB, ...z2(Z.rijbaan, Z.kade - .3), KADE_Y, kleur('#c8c0b0'));
    O.laag(LAAG.effen);
    const [c0, c1] = z2(Z.stoep - .15, Z.stoep);
    O.kist(XA, 0, c0, XB, STOEP_Y + .01, c1, kleur('#a9a49a'), 'ny', .7);
    O.kist(XA, -.1, z2(Z.kade - .3, Z.kade)[0], BRUG.x0, .2, z2(Z.kade - .3, Z.kade)[1], kleur('#d6d0c2'), 'ny', .75);
    O.kist(BRUG.x1, -.1, z2(Z.kade - .3, Z.kade)[0], XB, .2, z2(Z.kade - .3, Z.kade)[1], kleur('#d6d0c2'), 'ny', .75);
    // kademuur tot onder water (verloop: donker onderaan)
    const zw = zz(Z.kade);
    O.laag(LAAG.baksteen); O.quad([XA, -2.6, zw], [XB, -2.6, zw], [XB, -.1, zw], [XA, -.1, zw], [0, 0, s], kleur('#6a4a40'), kleur('#9a7262'));
    // botsen: gevel, kaderand (met een gat voor de brug)
    bots.lijn(CHUNK.x0, g, CHUNK.x1, g, -1, 40);
    bots.lijn(CHUNK.x0, zw, BRUG.x0, zw, -3, 2); bots.lijn(BRUG.x1, zw, CHUNK.x1, zw, -3, 2);
  }
  // achter de panden: tuinen als vlak, zodat je vanaf boven geen gat ziet
  vlak(LAAG.effen, XA, XB, Z.zuidGevel, Z.zuidGevel + 40, -0.02, kleur('#5a6a48'));
  vlak(LAAG.effen, XA, XB, Z.noordGevel - 40, Z.noordGevel, -0.02, kleur('#5a6a48'));
  // de randen van de chunk zijn in E1 dicht (in E2 laadt hier de volgende chunk)
  bots.lijn(CHUNK.x0 + 0.5, Z.noordGevel, CHUNK.x0 + 0.5, Z.zuidGevel); bots.lijn(CHUNK.x1 - 0.5, Z.noordGevel, CHUNK.x1 - 0.5, Z.zuidGevel);

  // boogbrug, 8 m breed, met lichtjes onder de boog (masker = lampgloed)
  {
    const za = Z.noordGevel + Z.kade, zb = Z.zuidGevel - Z.kade, N = 20, bk = kleur('#8a4a36'), wt = kleur('#e2dccd');
    const dek = t => .2 + .85 * Math.sin(Math.PI * t), boog = t => { const q = (t - .14) / .72; return q < 0 || q > 1 ? -1.6 : -1.6 + 2.9 * Math.sin(Math.PI * q); };
    for (let i = 0; i < N; i++) {
      const t0 = i / N, t1 = (i + 1) / N, z0 = za + (zb - za) * t0, z1 = za + (zb - za) * t1;
      O.laag(LAAG.klinker); O.quad([BRUG.x0, dek(t0), z0], [BRUG.x1, dek(t0), z0], [BRUG.x1, dek(t1), z1], [BRUG.x0, dek(t1), z1], [0, 1, 0], kleur('#9a7464'));
      for (const x of [BRUG.x0, BRUG.x1]) {
        const s = x === BRUG.x0 ? -1 : 1;
        O.laag(LAAG.baksteen);
        O.quad([x, boog(t0), z0], [x, dek(t0) + .95, z0], [x, dek(t1) + .95, z1], [x, boog(t1), z1], [s, 0, 0], bk);
        O.quad([x - s * .3, dek(t0), z0], [x - s * .3, dek(t0) + .95, z0], [x - s * .3, dek(t1) + .95, z1], [x - s * .3, dek(t1), z1], [-s, 0, 0], bk);
        O.laag(LAAG.effen); O.quad([x, dek(t0) + .95, z0], [x - s * .3, dek(t0) + .95, z0], [x - s * .3, dek(t1) + 1.05, z1], [x, dek(t1) + 1.05, z1], [0, 1, 0], wt);
      }
      O.laag(LAAG.baksteen); O.quad([BRUG.x0, boog(t0), z0], [BRUG.x1, boog(t0), z0], [BRUG.x1, boog(t1), z1], [BRUG.x0, boog(t1), z1], [0, -1, 0], bk.clone().multiplyScalar(.5));
      if (i % 2 === 0 && boog(t0) > -1.5) { O.laag(LAAG.effen).masker(1); for (const x of [BRUG.x0 - .05, BRUG.x1 + .05]) O.kist(x - .05, boog(t0) - .05, z0 - .05, x + .05, boog(t0) + .05, z0 + .05, kleur('#ffe0b0')); O.masker(0); }
    }
    bots.lijn(BRUG.x0 + .3, za - .5, BRUG.x0 + .3, zb + .5, -3, 3); bots.lijn(BRUG.x1 - .3, za - .5, BRUG.x1 - .3, zb + .5, -3, 3);
  }

  // silhouetten voorbij de chunk (een voorproef van LOD2): blokken met een dak, zodat de straat niet in het niets eindigt
  O.laag(LAAG.baksteen);
  for (const [xa, xb] of [[XA - 40, CHUNK.x0 - 12], [CHUNK.x1 + 12, XB + 40]]) for (const s of [1, -1]) {
    let x = xa; while (x < xb) {
      const w = 6 + r() * 3, h = 12 + r() * 7, g = s > 0 ? Z.zuidGevel : Z.noordGevel, k = kleur(r.kies(AMS.baksteen)).multiplyScalar(.8);
      O.kist(x, 0, s > 0 ? g : g - 12, x + w, h, s > 0 ? g + 12 : g, k, 'ny', .8);
      x += w;
    }
  }

  // het water: één vlak met de eigen shader
  const water = new THREE.Mesh(new THREE.PlaneGeometry(XB - XA, (Z.zuidGevel - Z.kade) - (Z.noordGevel + Z.kade)).rotateX(-Math.PI / 2), mat.water);
  water.position.set((XA + XB) / 2, Z.water, MIDZ); water.receiveShadow = false; water.matrixAutoUpdate = false; water.updateMatrix();

  // ---- props als InstancedMesh, één per vorm (04 §11.2) ----
  const props = [];
  const inst = (b, posities, schaduw, doorkijk = false) => {
    const im = new THREE.InstancedMesh(b.bouw(), mat.opaak, posities.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), as = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3();
    posities.forEach((o, i) => { q.setFromAxisAngle(as, o.r || 0); sc.setScalar(o.s || 1); m.compose(p.set(o.x, o.y || 0, o.z), q, sc); im.setMatrixAt(i, m); });
    im.castShadow = schaduw; im.receiveShadow = true; im.computeBoundingSphere(); im.matrixAutoUpdate = false;
    im.userData.doorkijk = doorkijk; props.push(im); meten?.gpu('prop:' + props.length, b.bytes + posities.length * 64);
    return im;
  };
  // iep: stam 4,5 m, kruin tot ±11 m
  const stam = new GB(); stam.laag(LAAG.hout); stam.kist(-.17, 0, -.17, .17, 4.6, .17, kleur('#4a3c30'), 'ny'); stam.kist(-.1, 4.2, -.1, .1, 6.5, .1, kleur('#4a3c30'), 'ny');
  const kruin = new GB(2); kruin.laag(LAAG.blad);
  [[2.6, 1.8, 2.4, 0, 6.2, 0], [2.0, 1.6, 2.0, 1.5, 7.2, .8], [2.2, 1.6, 1.8, -1.3, 7.5, -.8], [1.8, 1.5, 1.8, .3, 8.9, .2], [1.6, 1.3, 1.5, -1.9, 6.6, 1.2],
    [1.5, 1.3, 1.7, 2.0, 6.2, -1.3], [1.4, 1.2, 1.4, -.6, 9.6, -.6], [1.6, 1.2, 1.4, .9, 8.2, -1.6], [1.3, 1.1, 1.3, -2.2, 8.0, -.2], [1.2, 1.0, 1.2, 2.3, 8.4, 1.0]]
    .forEach(([w, h, d, x, y, z]) => kruin.kist(x - w / 2, y - h / 2, z - d / 2, x + w / 2, y + h / 2, z + d / 2, kleur('#4d7a34').multiplyScalar(.85 + r() * .3), '', .55));
  const bomen = [];
  for (const s of [1, -1]) {
    const zb = (s > 0 ? Z.zuidGevel : Z.noordGevel) - s * 7.4;
    for (let x = CHUNK.x0 + 4; x < CHUNK.x1 - 2; x += 9.5) if (x < BRUG.x0 - 5 || x > BRUG.x1 + 5) bomen.push({ x: x + r(), z: zb + (r() - .5) * .3, y: KADE_Y, r: r() * 6, s: .78 + r() * .2 });
  }
  inst(stam, bomen, true); inst(kruin, bomen, true, true);
  for (const b of bomen) bots.cirkel(b.x, b.z, 0.22, -1, 6);
  // lantaarn 5 m (donkergroen) met de kap als lampgloed (masker 1)
  const paal = new GB(); paal.laag(LAAG.effen); const pg = kleur('#1d3328');
  paal.kist(-.12, 0, -.12, .12, .5, .12, pg, 'ny'); paal.kist(-.06, .5, -.06, .06, 4.5, .06, pg, 'nyny'); paal.kist(-.2, 4.5, -.2, .2, 4.56, .2, pg);
  paal.kist(-.22, 5.06, -.22, .22, 5.16, .22, pg); paal.kist(-.05, 5.16, -.05, .05, 5.35, .05, pg, 'ny');
  paal.masker(1); paal.kist(-.16, 4.56, -.16, .16, 5.06, .16, kleur('#fff0d0'), 'nypy'); paal.masker(0);
  const lampen = [];
  for (const s of [1, -1]) { const zb = (s > 0 ? Z.zuidGevel : Z.noordGevel) - s * 6.6; for (let x = CHUNK.x0 + 6; x < CHUNK.x1; x += 19) lampen.push({ x, z: zb, y: KADE_Y }); }
  inst(paal, lampen, true);
  for (const l of lampen) bots.cirkel(l.x, l.z, 0.15, -1, 6);
  // paaltjes langs de stoeprand
  const paaltje = new GB(); paaltje.laag(LAAG.effen);
  paaltje.kist(-.06, 0, -.06, .06, .78, .06, kleur('#4a2620'), 'ny'); paaltje.kist(-.075, .7, -.075, .075, .8, .075, kleur('#4a2620'), 'ny');
  const paaltjes = [];
  for (const s of [1, -1]) { const zb = (s > 0 ? Z.zuidGevel : Z.noordGevel) - s * 2.05; for (let x = CHUNK.x0 + 1; x < CHUNK.x1 - 1; x += 1.6) paaltjes.push({ x, z: zb, y: STOEP_Y }); }
  inst(paaltje, paaltjes, false);
  for (const p of paaltjes) bots.cirkel(p.x, p.z, 0.07, -1, 1);
  // fiets (1,75 m, wielen 0,68 m)
  const fiets = new GB(); fiets.laag(LAAG.effen);
  { const zw = kleur('#1c1c1e'), fr = kleur('#5a1f1f');
    const wiel = new THREE.TorusGeometry(.33, .025, 4, 14); fiets.geo(wiel, new THREE.Matrix4().makeTranslation(-.55, .34, 0), zw); fiets.geo(wiel, new THREE.Matrix4().makeTranslation(.55, .34, 0), zw);
    fiets.kist(-.55, .33, -.02, .1, .37, .02, fr); fiets.kist(-.05, .37, -.02, -.01, .9, .02, fr); fiets.kist(-.05, .82, -.02, .5, .86, .02, fr); fiets.kist(.48, .34, -.02, .52, 1.0, .02, fr);
    fiets.kist(.42, .98, -.28, .5, 1.02, .28, zw); fiets.kist(-.16, .9, -.08, .08, .95, .08, zw); }
  const fietsen = [];
  for (let x = CHUNK.x0 + 8; x < CHUNK.x1 - 8; x += 9.5) if (x < BRUG.x0 - 4 || x > BRUG.x1 + 4) fietsen.push({ x: x + 1.4, z: Z.zuidGevel - 7.0 + r() * .2, y: KADE_Y, r: .1 + r() * .3 });
  inst(fiets, fietsen, false);

  // lichtpoelen onder alle lantaarns: één InstancedMesh, additief
  const poelen = new THREE.InstancedMesh(new THREE.PlaneGeometry(18, 18).rotateX(-Math.PI / 2), mat.poel, lampen.length);
  { const m = new THREE.Matrix4(); lampen.forEach((l, i) => { m.makeTranslation(l.x, KADE_Y + .04, l.z); poelen.setMatrixAt(i, m); }); }
  poelen.computeBoundingSphere(); poelen.renderOrder = 1; poelen.matrixAutoUpdate = false;
  mat.poel.uniforms.uWaterZ.value.set(Z.noordGevel + Z.kade - .3, Z.zuidGevel - Z.kade + .3);   // niet op het water

  // samengevoegde meshes per programma (de basisroute van b04 §1, voor één chunk)
  const opaak = new THREE.Mesh(gb.opaak.bouw(), mat.opaak); opaak.receiveShadow = true; opaak.castShadow = false; opaak.userData.doorkijk = true;
  const glas = new THREE.Mesh(gb.glas.bouw(), mat.glas); glas.receiveShadow = true; glas.castShadow = false; glas.userData.doorkijk = true;
  const proxy = new THREE.Mesh(gb.proxy.bouw(), mat.opaak); proxy.castShadow = true; proxy.receiveShadow = false;   // alleen in de schaduwpas zichtbaar (renderer.schaduwAlleen)
  for (const o of [opaak, glas, proxy]) { o.matrixAutoUpdate = false; o.updateMatrix(); }
  meten?.gpu('chunk:opaak', gb.opaak.bytes); meten?.gpu('chunk:glas', gb.glas.bytes); meten?.gpu('chunk:proxy', gb.proxy.bytes);
  scene.add(opaak, glas, proxy, water, poelen, ...props);
  return {
    opaak, glas, proxy, water, poelen, props, deuren, panden,
    driehoeken: { opaak: gb.opaak.driehoeken, glas: gb.glas.driehoeken, proxy: gb.proxy.driehoeken },
    start: { x: 300, z: Z.zuidGevel - 1.2, ry: Math.PI / 2 },
  };
}
