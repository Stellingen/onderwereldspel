// De speler als doosfiguur van 1,80 m (E1). Vanaf E3 komt het echte personage uit PERSOON.SKELET (wezens/).
// Lopen 2,0 m/s, rennen 5,5 m/s (FEITEN §7.7), optrekken in 0,15 s, camera-relatief; botsen tegen lijnen met glijden.
// Lopen gebruikt de yaw van het begin van de stap; de wens (richting) wordt per beeld uit de invoer gelezen.
import * as THREE from '../../vendor/three.module.min.js';
import { GB, kleur } from '../bouw/gb.js';
import { LAAG } from '../bouw/stijlen.js';

export const SNELHEID = { lopen: 2.0, rennen: 5.5, sprinten: 7.5 };
export const LENGTE = 1.80;

function bouwFiguur() {
  // voorkant van de figuur is lokaal −z (yaw 0 = noord)
  const b = new GB(); b.laag(LAAG.effen);
  const huid = kleur('#d6a07a'), jas = kleur('#24314a'), broek = kleur('#3b4a66'), schoen = kleur('#2c3430'), haar = kleur('#2a1d14');
  for (const s of [-1, 1]) {
    b.kist(s * .03 - (s < 0 ? .13 : 0), .08, -.08, s * .03 + (s > 0 ? .13 : 0), .92, .08, broek, '', .8);
    b.kist(s * .03 - (s < 0 ? .13 : 0), 0, -.2, s * .03 + (s > 0 ? .13 : 0), .08, .09, schoen, '');
    b.kist(s * .2 - .055, .78, -.06, s * .2 + .055, 1.44, .06, jas, '', .85);      // arm
    b.kist(s * .2 - .045, .7, -.045, s * .2 + .045, .79, .045, huid);               // hand
  }
  b.kist(-.18, .9, -.11, .18, 1.46, .11, jas, '', .85);                              // romp
  b.kist(-.06, 1.46, -.06, .06, 1.53, .06, huid.clone().multiplyScalar(.85));        // hals
  b.kist(-.11, 1.53, -.12, .11, 1.76, .11, huid);                                     // hoofd (0,23 + haar)
  b.kist(-.12, 1.72, -.13, .12, LENGTE, .12, haar);
  b.kist(-.12, 1.56, .07, .12, 1.74, .13, haar);                                     // achterhoofd
  b.kist(-.07, 1.63, -.125, -.03, 1.66, -.12, kleur('#2a2a33')); b.kist(.03, 1.63, -.125, .07, 1.66, -.12, kleur('#2a2a33'));  // ogen
  return b;
}

export function maakSpeler({ scene, mat, bots, hoogteOp, start, meten }) {
  const fig = bouwFiguur();
  const mesh = new THREE.Mesh(fig.bouw(), mat.persoon);
  mesh.castShadow = false; mesh.receiveShadow = true;   // op laag en midden een blobschaduw (04 §5.5)
  meten?.gpu('speler', fig.bytes);
  scene.add(mesh);
  const blob = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2), mat.blob, 1);
  blob.frustumCulled = false; blob.renderOrder = 2; scene.add(blob);
  const _m = new THREE.Matrix4();

  const sp = {
    mesh, blob, lengte: LENGTE,
    agent: { x: start.x, y: hoogteOp(start.x, start.z), z: start.z, r: 0.3, h: LENGTE, goedX: start.x, goedZ: start.z },
    vorige: new THREE.Vector3(start.x, hoogteOp(start.x, start.z), start.z),
    nu: new THREE.Vector3(start.x, hoogteOp(start.x, start.z), start.z),
    teken: new THREE.Vector3(),       // geïnterpoleerde positie van dit beeld
    vx: 0, vz: 0, ry: start.ry, ryVorige: start.ry, ryTeken: start.ry,
    wens: { x: 0, z: 0, snel: 0 },
    yawStap: 0,                       // camera-yaw aan het begin van de stap
    rent: false, verplaatst: 0,
    zichtbaar: true,
    blobAan: true,
  };

  // per beeld: de wens uit de invoer en de camera-yaw (invoer → wens; het effect telt voor de vertraging)
  sp.lees = (as, yaw) => {
    const sy = Math.sin(yaw), cy = Math.cos(yaw);
    // vooruit = (sin yaw, −cos yaw), rechts = (cos yaw, sin yaw)
    const wx = as.x * cy + as.y * sy, wz = as.x * sy - as.y * cy;
    const l = Math.hypot(wx, wz);
    sp.wens.x = l > 1e-3 ? wx / Math.max(1, l) : 0; sp.wens.z = l > 1e-3 ? wz / Math.max(1, l) : 0;
    sp.wens.snel = (as.ren ? SNELHEID.rennen : SNELHEID.lopen) * Math.min(1, l);
    sp.rent = as.ren;
    // het lichaam draait in hetzelfde beeld naar de looprichting: zichtbare reactie zonder te wachten op een simstap
    if (l > 1e-3) { sp.ryDoel = Math.atan2(wx, -wz); }
    return l > 1e-3;
  };
  sp.stap = dt => {
    sp.vorige.copy(sp.nu); sp.ryVorige = sp.ry;
    const k = 1 - Math.exp(-dt / 0.05);                      // optrekken: ±0,15 s tot 95%
    sp.vx += (sp.wens.x * sp.wens.snel - sp.vx) * k; sp.vz += (sp.wens.z * sp.wens.snel - sp.vz) * k;
    if (Math.abs(sp.vx) < 1e-4 && Math.abs(sp.vz) < 1e-4) { sp.vx = 0; sp.vz = 0; }
    const a = sp.agent, x0 = a.x, z0 = a.z;
    bots.beweeg(a, sp.vx * dt, sp.vz * dt);
    sp.verplaatst += Math.hypot(a.x - x0, a.z - z0);
    const yDoel = hoogteOp(a.x, a.z); a.y += (Math.max(yDoel, -0.2) - a.y) * (1 - Math.exp(-dt * 20));
    sp.nu.set(a.x, a.y, a.z);
    if (sp.ryDoel !== undefined) {
      let d = ((sp.ryDoel - sp.ry + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      sp.ry += d * (1 - Math.exp(-dt * 14));
    }
  };
  sp.tekenAlpha = alpha => {
    sp.teken.lerpVectors(sp.vorige, sp.nu, alpha);
    let d = ((sp.ry - sp.ryVorige + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    sp.ryTeken = sp.ryVorige + d * alpha;
    mesh.position.copy(sp.teken); mesh.rotation.y = -sp.ryTeken; mesh.visible = sp.zichtbaar;
    mesh.updateMatrix(); mesh.updateMatrixWorld();
    _m.makeTranslation(sp.teken.x, hoogteOp(sp.teken.x, sp.teken.z) + 0.02, sp.teken.z);
    blob.setMatrixAt(0, _m); blob.instanceMatrix.needsUpdate = true; blob.visible = sp.blobAan;
  };
  mesh.matrixAutoUpdate = false;
  return sp;
}
