// E3 · Mensen in de stad: de aanhaakplek voor start.js. Vervangt het blokpoppetje door je eigen personage (uit het
// personagemodel, met skelet en animatie) en zet de menigte op de stoepen.
//   const mensen = await maakMensen({ scene, mat, U, sp, cam, systemen, meten, stand, vloer, Q })
// - De speler: sp.mesh wordt een groep met het 3D-personage en de markering voor de bovenstand; de camera zet die groep
//   zichtbaar of niet zoals voorheen. In de eerste persoon blijft het lijf zichtbaar maar valt het hoofd weg (bot op 0).
// - De animatie leest de snelheid en draaiing van de speler van dit beeld: geen eigen vertraging bovenop de invoer.
// - De menigte: aantal per stand (FEITEN §11.6: laag 30, midden 50, hoog 80), ?mensen=N om te meten (0 = uit).
import * as THREE from '../../vendor/three.module.min.js';
import { laadPersoonModel, spelerPersoon } from './bron.js';
import { persoon3d } from './persoon3d.js';
import { maakAnimator } from './animatie.js';
import { beenMaten, BOT } from './skelet.js';
import { maakMenigte } from './menigte.js';
import { BIT } from '../wereld/vloer.js';

export const MENSEN_PER_STAND = { laag: 30, midden: 50, hoog: 80, ultra: 140 };

function maakMarkering(mat) {
  // ring op de grond met een punt naar voren: messing binnen, donkere rand buiten (leesbaar op lichte en donkere stenen);
  // aMasker = 1 laat hem 's nachts zacht gloeien. Zelfde programma als het blokpoppetje had (opaak, personentoon).
  const pos = [], kl = [], idx = [], n = 28;
  const goud = new THREE.Color('#f2c14e'), rand = new THREE.Color('#14161c');
  const v = (x, z, c) => { pos.push(x, 0, z); kl.push(c.r, c.g, c.b); return pos.length / 3 - 1; };
  const band = (r0, r1, c) => {
    const s = pos.length / 3;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; v(Math.sin(a) * r0, -Math.cos(a) * r0, c); v(Math.sin(a) * r1, -Math.cos(a) * r1, c); }
    for (let i = 0; i < n; i++) { const a = s + i * 2, b = s + ((i + 1) % n) * 2; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  };
  band(0.5, 0.62, rand); band(0.53, 0.59, goud);
  // punt naar voren (−z)
  const p0 = v(0, -0.86, rand), p1 = v(-0.14, -0.64, rand), p2 = v(0.14, -0.64, rand);
  idx.push(p0, p1, p2);
  const q0 = v(0, -0.81, goud), q1 = v(-0.09, -0.665, goud), q2 = v(0.09, -0.665, goud);
  idx.push(q0, q1, q2);
  const g = new THREE.BufferGeometry(), nV = pos.length / 3;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(nV).fill(0).flatMap(() => [0, 1, 0]), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(kl, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(nV * 2), 2));
  g.setAttribute('aLaag', new THREE.BufferAttribute(new Uint8Array(nV), 1));
  const m = new Uint8Array(nV); for (let i = 0; i < nV; i++) m[i] = kl[i * 3] > 0.5 ? 255 : 0;
  g.setAttribute('aMasker', new THREE.BufferAttribute(m, 1, true));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, mat.persoon);
  mesh.renderOrder = 3; mesh.position.y = 0.035; mesh.castShadow = false; mesh.receiveShadow = false;
  return mesh;
}

export async function maakMensen({ scene, mat, U, sp, cam, systemen, meten, stand, vloer, Q }) {
  const Persoon = await laadPersoonModel();
  if (!Persoon) return null;                                                 // blokpoppetje blijft
  const persoon = spelerPersoon(Persoon, Q);
  const spec = Persoon.spec(persoon);
  const p = persoon3d.maak(spec, Persoon, mat.persoon, { lod: 0 });
  meten?.gpu('speler', p.bytes);
  const groep = new THREE.Group();
  groep.add(p.mesh);
  const markering = maakMarkering(mat);
  groep.add(markering);
  // het blokpoppetje eruit, de groep ervoor in de plaats
  const oud = sp.mesh;
  scene.remove(oud);
  p.mesh.castShadow = oud.castShadow; p.mesh.receiveShadow = true;
  sp.mesh = groep; scene.add(groep);
  groep.position.copy(sp.nu); groep.rotation.y = -sp.ry;

  const been = beenMaten(spec);
  const anim = maakAnimator(spec, been);
  const hoofd = p.botten[BOT.hoofd];
  let ryVorige = sp.ryTeken, eerste = false;

  // ---- menigte ----
  const n = Q && Q.has('mensen') ? Math.max(0, Math.min(160, +Q.get('mensen') || 0)) : (MENSEN_PER_STAND[stand.naam] ?? 50);
  let menigte = null;
  if (vloer && n > 0) {
    const wereldVoor = {
      stoep: (x, z) => { const s = vloer.span(x, z, 0.3, 3, BIT.STOEP); return !!s; },
      hoogte: (x, z, y) => vloer.hoogte(x, z, y ?? 0.3, 0.5),
      ruimte: (x, z) => { const s = vloer.span(x, z, 0.3, 3, BIT.STOEP); return s ? s.ruimte / 10 : 0; },
    };
    menigte = maakMenigte({ scene, mat, U, Persoon, n, wereld: wereldVoor, meten });
    menigte.opwarmen(true, sp.nu);
  }
  const spelerCtx = { x: 0, y: 0, z: 0, vx: 0, vz: 0 };
  let begin = true;

  const mensen = {
    persoon: p, spec, anim, menigte, markering, Persoon,
    info() { return { driehoekenSpeler: p.driehoeken, kleding: p.kleding.bron, menigte: menigte ? menigte.info() : null }; },
  };

  // speler: pose uit de snelheid en draaiing van dit beeld (na de interpolatie, vóór de camera)
  systemen.voeg({ naam: 'mensen-speler', fase: 'na', prio: 10, beeld(alpha, dt) {
    const t0 = performance.now();
    if (globalThis.S2 && !globalThis.S2.mensen) globalThis.S2.mensen = mensen;
    groep.position.copy(sp.teken); groep.rotation.y = -sp.ryTeken;
    let d = sp.ryTeken - ryVorige; d = ((d + Math.PI * 3) % (Math.PI * 2)) - Math.PI; ryVorige = sp.ryTeken;
    const v = Math.hypot(sp.vx, sp.vz);
    persoon3d.pose(p, anim.beeld(dt, { v, draai: dt > 0 ? d / dt : 0 }));
    groep.updateMatrixWorld(true);
    meten?.zet('mensen-speler', performance.now() - t0);
  } });
  if (menigte) systemen.voeg({ naam: 'menigte', fase: 'na', prio: 20, beeld(alpha, dt) {
    const t0 = performance.now();
    spelerCtx.x = sp.teken.x; spelerCtx.y = sp.teken.y; spelerCtx.z = sp.teken.z; spelerCtx.vx = sp.vx; spelerCtx.vz = sp.vz;
    menigte.beeld(dt, { camera: cam.camera, speler: spelerCtx, begin });
    begin = false;
    meten?.zet('menigte', performance.now() - t0);
  } });
  // na de camera: eerste persoon zonder hoofd (het lijf blijft), markering alleen in de bovenstand
  systemen.voeg({ naam: 'mensen-zicht', fase: 'teken', prio: -5, beeld() {
    const nu = cam.huidige === 'eerste' && !cam.inOvergang;
    if (nu) groep.visible = true;
    if (nu !== eerste) { eerste = nu; hoofd.scale.setScalar(nu ? 1e-3 : 1); groep.updateMatrixWorld(true); }
    const boven = cam.huidige === 'boven' || (cam.st.overgang && (cam.st.overgang.van === 'boven' || cam.st.overgang.naar === 'boven'));
    markering.visible = !!boven;
    if (boven) { const z = Math.max(1, (cam.st.bovenZoom || 36) / 24); markering.scale.setScalar(z); }
  } });
  return mensen;
}
