// Drie cameraprofielen (04 §8.1, advies 08 §3.2). Elk profiel geeft per beeld { draaipunt, yaw, pitch, afstand, schouder,
// vfov, near }; de camera = draaipunt + schouder opzij, dan `afstand` terug langs (yaw, pitch). Pitch is de hoek omlaag.
// Yaw 0 = noord (−z), 90° = oost (+x). Beeldhoek horizontaal gedacht (Hor+ met plafond), staand een eigen verticale waarde.
// De bovenstand is orthografisch (besluit groepseigenaar, b04 §10 punt 3): `ortho: true`, beeldhoogte op het draaipunt
// H = 2·afstand·tan(vfov/2) (afstand en vfov blijven de zoomknop en de maat van het beeld, zoals bij perspectief 34°/42°).
import * as THREE from '../../vendor/three.module.min.js';

const D = THREE.MathUtils.degToRad;
export const PROFIEL = {
  boven:  { ortho: true, orthoNear: -150, hoogte: 1.2, vooruit: 0.3, vooruitMax: 3, afstand: 36, afstandStaand: 50, zoom: [18, 60], pitch: 52, vfov: 34, vfovStaand: 42, near: 1, kDraai: 10, kYaw: 12, kZoom: 8 },
  derde:  { hoogte: 1.55, afstand: 3.6, afstandStaand: 5.0, zoom: [2.4, 5.0], pitch: 10, pitchStaand: 16, pitchGrens: [-30, 65], schouder: 0.55, schouderStaand: 0.2, hMax: 92, vStaand: 70, near: 0.1, kHor: 18, kVert: 8, kZoom: 10, bol: 0.22, kEruit: 4, min: 0.8,
    steeg: 1.2, steegUit: 1.4, steegPitch: 8, krap: 0.6, krapUit: 1.0, krapAfstand: 0.22, kSteeg: 8, peil: 2.0 },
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

export const nieuweUitvoer = () => ({ draaipunt: new THREE.Vector3(), yaw: 0, pitch: 0, afstand: 1, schouder: 0, vfov: 50, near: 0.1, ortho: false });

// beeldhoogte op het draaipunt (m) van een profiel
export const beeldHoogte = o => 2 * o.afstand * Math.tan(D(o.vfov) / 2);
// orthografisch als perspectief met een heel kleine beeldhoek (0,5°): het punt waar de overgang begint
export const ORTHO_HOEK = 0.5;

// Mengen van twee profielen. Afstand logaritmisch, yaw langs de kortste hoek, de rest lineair (advies 08 §3.1).
// Is één van de twee orthografisch (boven), dan mengen we in ln(beeldhoogte) en ln(tan(vfov/2)) met de orthografische kant als
// perspectief van 0,5°: de beeldhoogte loopt dan gelijkmatig van boven naar derde (geen uitzoomen halverwege) en de afstand
// (= H / 2tan) is vanzelf logaritmisch. Het beeld begint daardoor bijna orthografisch en opent zich naar perspectief.
export function meng(a, b, t, uit) {
  if (a.ortho || b.ortho) {
    const ta = Math.tan(D(a.ortho ? ORTHO_HOEK : a.vfov) / 2), tb = Math.tan(D(b.ortho ? ORTHO_HOEK : b.vfov) / 2);
    const ha = Math.max(beeldHoogte(a), 0.05), hb = Math.max(beeldHoogte(b), 0.05);
    const lt = Math.log(ta) * (1 - t) + Math.log(tb) * t, lh = Math.log(ha) * (1 - t) + Math.log(hb) * t;
    uit.draaipunt.lerpVectors(a.draaipunt, b.draaipunt, t);
    uit.yaw = a.yaw + kortsteHoek(b.yaw - a.yaw) * t;
    uit.pitch = a.pitch + (b.pitch - a.pitch) * t;
    uit.vfov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.exp(lt)));
    uit.afstand = Math.exp(lh) / (2 * Math.exp(lt));
    uit.schouder = a.schouder + (b.schouder - a.schouder) * t;
    uit.near = a.near + (b.near - a.near) * t;
    uit.ortho = (t <= 0 && a.ortho) || (t >= 1 && b.ortho);
    uit.beeldH = Math.exp(lh);
    return uit;
  }
  uit.ortho = false;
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
