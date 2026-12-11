// Nabewerking in één pas, op elke stand (04 §5.6): belichting → gloed (4 monsters midden, 8 hoog, sterkte 0 op laag) →
// contour (4 dieptemonsters, uitlopend 45-110 m) → Khronos Neutral → sRGB → LUT → vignet.
// Wat per stand verschilt is een uniform, nooit een define.
import * as THREE from '../../vendor/three.module.min.js';

export function maakPost(rt, lut) {
  const U = {
    tKleur: { value: rt.texture }, tDiep: { value: rt.depthTexture }, tLut: { value: lut.tex }, uLutN: { value: lut.n },
    uRes: { value: new THREE.Vector2(2, 2) }, uSchaal: { value: new THREE.Vector2(1, 1) },
    uNear: { value: 0.1 }, uFar: { value: 1600 }, uBel: { value: 1 }, uGloed: { value: 0.15 }, uGloedN: { value: 4 },
    uLijn: { value: 0.5 }, uVig: { value: 0.28 }, uOrtho: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `#include <packing>
      uniform sampler2D tKleur, tDiep; uniform highp sampler3D tLut; uniform vec2 uRes, uSchaal;
      uniform float uNear, uFar, uBel, uGloed, uLijn, uVig, uLutN, uOrtho; uniform int uGloedN; varying vec2 vUv;
      float ld(vec2 uv){ float z = texture2D(tDiep, uv).x;
        return -mix(perspectiveDepthToViewZ(z, uNear, uFar), orthographicDepthToViewZ(z, uNear, uFar), uOrtho); }
      vec3 neutraal(vec3 c){                                   // Khronos PBR Neutral
        const float start = 0.76, desat = 0.15;
        float x = min(c.r, min(c.g, c.b)); float off = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= off;
        float piek = max(c.r, max(c.g, c.b)); if (piek < start) return c;
        const float d = 1. - start; float nieuw = 1. - d * d / (piek + d - start); c *= nieuw / piek;
        float g = 1. - 1. / (desat * (piek - nieuw) + 1.); return mix(c, vec3(nieuw), g); }
      vec3 naarSrgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
      void main(){
        vec2 uv = vUv * uSchaal; vec2 px = uSchaal / uRes;
        vec3 c = texture2D(tKleur, uv).rgb * uBel;
        vec3 g = vec3(0.);
        for (int i = 0; i < 8; i++) { if (i >= uGloedN) break; float a = float(i) * 6.2832 / float(uGloedN);
          g += max(texture2D(tKleur, uv + vec2(cos(a), sin(a)) * px * 2.5).rgb * uBel - 1., 0.); }
        c += g * uGloed * 1.4 / float(max(uGloedN, 1));
        // contour uit de tweede afgeleide van 1/diepte (perspectief) of de diepte (orthografisch): op een vlak is die lineair
        // over het scherm, dus een schuin gezien wegdek geeft geen valse lijnen (E2b: dat was de ruis op de bestrating).
        // Alleen de voorste kant van een sprong krijgt de lijn.
        float d = ld(uv), dl = ld(uv - vec2(px.x, 0.)), dr = ld(uv + vec2(px.x, 0.)), du = ld(uv + vec2(0., px.y)), dd = ld(uv - vec2(0., px.y));
        float lap;
        if (uOrtho > .5) lap = max(dl + dr - 2. * d, du + dd - 2. * d) / 1.2;                       // sprong ≥ ±1,2 m
        else { float q = 1. / max(d, 1e-3); lap = max(2. * q - 1. / max(dl, 1e-3) - 1. / max(dr, 1e-3), 2. * q - 1. / max(du, 1e-3) - 1. / max(dd, 1e-3)) / q / .07; }
        float lijn = step(1., lap) * uLijn * mix(1. - smoothstep(45., 110., d), 1., uOrtho);   // orthografisch: overal
        c = naarSrgb(clamp(neutraal(max(c, 0.)), 0., 1.));
        c = texture(tLut, c * ((uLutN - 1.) / uLutN) + .5 / uLutN).rgb;
        c *= 1. - lijn * .55;
        vec2 q = vUv - .5; c *= 1. - dot(q, q) * uVig * 1.6;
        gl_FragColor = vec4(c, 1.); }`,
  });
  const vlak = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); vlak.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(vlak);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return { U, scene, cam, mat };
}
