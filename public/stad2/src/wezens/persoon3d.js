// Een 3D-persoon als THREE.SkinnedMesh (04 §2.3 `persoon3d.maak(spec, {lod})`, `persoon3d.kleed(p, spec)`).
// Eén mesh, één call plus schaduw; 15 botten; het materiaal is het personenprogramma van de stad (opaak met de toonstap
// van personen), met botten erbij: één programma meer, gecompileerd achter het laadscherm.
import * as THREE from '../../vendor/three.module.min.js';
import { BOT, OUDER, AANTAL, botKoppen } from './skelet.js';
import { bouwVorm } from './vorm.js';
import { kleding } from './kleding.js';

const _e = new THREE.Euler(0, 0, 0, 'YXZ');

export function geometrieVan(vorm, { metSkin = true } = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(vorm.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(vorm.nrm, 3));
  g.setAttribute('color', new THREE.BufferAttribute(vorm.kleur, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(vorm.nV * 2), 2));
  g.setAttribute('aLaag', new THREE.BufferAttribute(new Uint8Array(vorm.nV), 1));        // tegel 'effen'
  g.setAttribute('aMasker', new THREE.BufferAttribute(new Uint8Array(vorm.nV), 1));
  if (metSkin) {
    const si = new Uint16Array(vorm.nV * 4), sw = new Float32Array(vorm.nV * 4);
    for (let i = 0; i < vorm.nV; i++) { si[i * 4] = vorm.bot[i * 2]; si[i * 4 + 1] = vorm.bot[i * 2 + 1]; sw[i * 4] = vorm.gew[i]; sw[i * 4 + 1] = 1 - vorm.gew[i]; }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  }
  g.setIndex(new THREE.BufferAttribute(vorm.index, 1));
  g.computeBoundingSphere();
  return g;
}

export function maakBotten(spec) {
  const koppen = botKoppen(spec), botten = [];
  for (let i = 0; i < AANTAL; i++) {
    const b = new THREE.Bone(); b.name = Object.keys(BOT)[i];
    const o = OUDER[i], k = koppen[i], ok = o >= 0 ? koppen[o] : [0, 0, 0];
    b.position.set(k[0] - ok[0], k[1] - ok[1], k[2] - ok[2]);
    b.userData.rust = b.position.clone();
    if (o >= 0) botten[o].add(b);
    botten.push(b);
  }
  return botten;
}

export const persoon3d = {
  // spec uit Persoon.spec; Persoon = het model (voor de basiskleding); mat = het personenmateriaal
  maak(spec, Persoon, mat, { lod = 0 } = {}) {
    const kl = kleding(spec, Persoon);
    const vorm = bouwVorm(spec, kl, { lod, modus: 'echt' });
    const geo = geometrieVan(vorm);
    const mesh = new THREE.SkinnedMesh(geo, mat);
    const botten = maakBotten(spec);
    mesh.add(botten[0]);
    mesh.bind(new THREE.Skeleton(botten));
    mesh.frustumCulled = false;                 // de speler is altijd in beeld; de animatie verlegt de grenzen
    mesh.receiveShadow = true;
    const p = { mesh, botten, spec, kleding: kl, vorm, driehoeken: vorm.nT, bytes: vorm.nV * (12 + 12 + 12 + 8 + 2 + 8 + 16) + vorm.index.byteLength };
    return p;
  },
  kleed(p, spec, Persoon) {
    const kl = kleding(spec, Persoon);
    const vorm = bouwVorm(spec, kl, { lod: 0, modus: 'echt' });
    p.mesh.geometry.dispose(); p.mesh.geometry = geometrieVan(vorm);
    p.spec = spec; p.kleding = kl; p.vorm = vorm; p.driehoeken = vorm.nT;
  },
  // pose (cyclus.js) op de botten zetten
  pose(p, pose) {
    const b = p.botten, r = pose.rot;
    for (let i = 0; i < AANTAL; i++) { _e.set(r[i * 3], r[i * 3 + 1], r[i * 3 + 2], 'YXZ'); b[i].quaternion.setFromEuler(_e); }
    const w = b[0];
    w.position.set(w.userData.rust.x + pose.wortel[0], w.userData.rust.y + pose.wortel[1], w.userData.rust.z + pose.wortel[2]);
  },
};
