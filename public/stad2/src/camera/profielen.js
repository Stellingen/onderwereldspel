// Drie cameraprofielen (04 §8.1, advies 08 §3.2). Elk profiel geeft per beeld { draaipunt, yaw, pitch, afstand, schouder,
// vfov, near }; de camera = draaipunt + schouder opzij, dan `afstand` terug langs (yaw, pitch). Pitch is de hoek omlaag.
// Yaw 0 = noord (−z), 90° = oost (+x). Beeldhoek horizontaal gedacht (Hor+ met plafond), staand een eigen verticale waarde.
import * as THREE from '../../vendor/three.module.min.js';

const D = THREE.MathUtils.degToRad;
export const PROFIEL = {
  boven:  { hoogte: 1.2, vooruit: 0.3, vooruitMax: 3, afstand: 36, afstandStaand: 50, zoom: [18, 60], pitch: 52, vfov: 34, vfovStaand: 42, near: 1, kDraai: 10, kYaw: 12, kZoom: 8 },
  derde:  { hoogte: 1.55, afstand: 3.6, afstandStaand: 5.0, zoom: [2.4, 5.0], pitch: 10, pitchStaand: 16, pitchGrens: [-30, 65], schouder: 0.55, schouderStaand: 0.2, hMax: 92, vStaand: 70, near: 0.1, kHor: 18, kVert: 8, kZoom: 10, bol: 0.22, kEruit: 4, min: 0.8 },
  eerste: { oog: 1.68, voor: 0.10, pitch: 0, pitchGrens: [-80, 80], hMax: 100, vStaand: 80, near: 0.05, kVert: 14 },
};
export const DUUR = { 'boven-derde': 0.60, 'derde-eerste': 0.30, 'boven-eerste': 0.75 };

export const smootherstep = t => { t = Math.min(1, Math.max(0, t)); return t * t * t * (t * (t * 6 - 15) + 10); };
export const kortsteHoek = a => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
export const demp = (x, doel, k, dt) => x + (doel - x) * (1 - Math.exp(-k * dt));

// Hor+: de speler kiest de horizontale hoek op 16:9; breder scherm houdt de verticale hoek tot het plafond hMax
export function vfovHorPlus(hRefGraden, hMaxGraden, vStaandGraden, aspect) {
  if (aspect < 1) return vStaandGraden;
  const vRef = 2 * Math.atan(Math.tan(D(hRefGraden) / 2) / 1.778);
  const h = 2 * Math.atan(Math.tan(vRef / 2) * aspect);
  const v = h > D(hMaxGraden) ? 2 * Math.atan(Math.tan(D(hMaxGraden) / 2) / aspect) : vRef;
  return THREE.MathUtils.radToDeg(v);
}

export const nieuweUitvoer = () => ({ draaipunt: new THREE.Vector3(), yaw: 0, pitch: 0, afstand: 1, schouder: 0, vfov: 50, near: 0.1 });

export function meng(a, b, t, uit) {
  uit.draaipunt.lerpVectors(a.draaipunt, b.draaipunt, t);
  uit.yaw = a.yaw + kortsteHoek(b.yaw - a.yaw) * t;
  uit.pitch = a.pitch + (b.pitch - a.pitch) * t;
  uit.afstand = Math.exp(Math.log(Math.max(a.afstand, 0.02)) * (1 - t) + Math.log(Math.max(b.afstand, 0.02)) * t);   // logaritmisch
  if (a.afstand < 0.03 && b.afstand < 0.03) uit.afstand = 0;
  uit.schouder = a.schouder + (b.schouder - a.schouder) * t;
  uit.vfov = a.vfov + (b.vfov - a.vfov) * t;
  uit.near = a.near + (b.near - a.near) * t;
  return uit;
}
