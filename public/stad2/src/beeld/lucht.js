// Lucht (04 §5.2 `lucht`): een koepel met verloop en zonnegloed, zonder mist, altijd achter alles. Plus de omgevingskaart
// voor glas en lak: één keer de lucht in een kubus van 64², opnieuw alleen bij een tijd- of weerwissel (zelfde programma).
import * as THREE from '../../vendor/three.module.min.js';

export function maakLucht(U, renderer, meten) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: true,
    uniforms: U,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 uLuchtTop, uLuchtHor, uZon, uZonKleur; uniform float uLampen; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); float h = clamp(d.y, 0., 1.);
        vec3 c = mix(uLuchtHor, uLuchtTop, pow(h, .55));
        c = mix(c, uLuchtHor * .55, clamp(-d.y * 4., 0., 1.));            // onder de horizon: donkerder waas
        float s = max(dot(d, uZon), 0.);
        c += uZonKleur * (pow(s, 24.) * .12 + pow(s, 900.) * (1. - uLampen) * 2.);
        gl_FragColor = vec4(c, 1.); }`,
  });
  const koepel = new THREE.Mesh(new THREE.SphereGeometry(1000, 24, 12), mat);
  koepel.renderOrder = -1; koepel.frustumCulled = false; koepel.matrixAutoUpdate = false;

  const kubusRT = new THREE.WebGLCubeRenderTarget(64, { type: THREE.HalfFloatType });
  const kubusCam = new THREE.CubeCamera(1, 2000, kubusRT);
  const kubusScene = new THREE.Scene();
  const kopie = new THREE.Mesh(koepel.geometry, mat); kopie.frustumCulled = false; kubusScene.add(kopie);
  meten?.gpu('omgeving', 64 * 64 * 6 * 8 * 1.33);

  return {
    koepel, omgeving: kubusRT.texture,
    // camera volgen: de koepel staat altijd om de camera
    volg(cam) { koepel.position.copy(cam.position); koepel.updateMatrix(); koepel.updateMatrixWorld(); },
    bijwerken() { kubusCam.update(renderer, kubusScene); },
  };
}
