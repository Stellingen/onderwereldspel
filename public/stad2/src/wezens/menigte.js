// De menigte (04 §6.3): voorbijgangers als InstancedMesh per lichaamsvorm (6 vormen, elk met eigen haar en snit), de
// beweging gebakken in één botTextuur (per vorm 32 beelden lopen en 32 beelden staan, 15 botten × 4 texels). Per instance
// alleen een matrix (plek, draaiing, lengte en bouw) en twee vec4's: zes kleuren (huid, haar, shirt, jas, broek, schoenen,
// elk 24 bit in een float) en de rij en fase in de botTextuur. Blobschaduw onder iedereen in één call.
// Calls: hooguit 6 + 1. Alleen wie in beeld is gaat naar de GPU (elk beeld opnieuw gevuld, voor naar achter).
//   const mg = maakMenigte({ THREE, scene, mat, U, Persoon, n, wereld, zaad }); mg.beeld(dt, ctx); mg.zetAantal(n); mg.info()
import * as THREE from '../../vendor/three.module.min.js';
import { MIST_PARS } from '../bouw/materialen.js';
import { bouwVorm, DEEL } from './vorm.js';
import { maakBotten } from './persoon3d.js';
import { AANTAL, beenMaten } from './skelet.js';
import { nieuwePose, gang, staan, pasLengte } from './cyclus.js';
import { maakVoetgangers } from './voetganger.js';

const BEELDEN = 32, V_REF = 1.35;
// zes vormen: figuur, bouw, kapsel, bovenlijf, jas, broek, schoen, hoofddeksel (kleuren komen per instance)
const VORMEN = [
  { figuur: 'm', bouw: 'gemiddeld', kapsel: 'kort-klassiek', textuur: 'golvend', kl: { boven: 'tee', jas: 'bomber', broek: 'jeans', schoen: 'sneaker' } },
  { figuur: 'v', bouw: 'gemiddeld', kapsel: 'lang-los', textuur: 'steil', kl: { boven: 'lang', broek: 'jeans', schoen: 'sneaker' } },
  { figuur: 'm', bouw: 'breed', kapsel: 'fade', textuur: 'kroes', kl: { boven: 'hoodie', broek: 'jogging', schoen: 'sneaker' } },
  { figuur: 'v', bouw: 'smal', kapsel: 'paardenstaart', textuur: 'golvend', kl: { boven: 'lang', jas: 'lang', broek: 'pantalon', schoen: 'net' } },
  { figuur: 'm', bouw: 'smal', kapsel: 'krullen-kort', textuur: 'krullend', kl: { boven: 'tee', broek: 'jeans', schoen: 'kist', hoofd: 'pet' } },
  { figuur: 'v', bouw: 'stevig', kapsel: 'afro', textuur: 'kroes', kl: { boven: 'tee', jas: 'leer', broek: 'jeans', schoen: 'sneaker' } },
];
// kledingkleuren met smaak: gedekt voor grote vlakken, een enkel accent (paletten van het personagemodel)
const BOVEN_K = ['wit', 'room', 'grijs', 'antraciet', 'zwart', 'marine', 'bordeaux', 'flessengroen', 'mosterd', 'oudroze', 'lichtblauw', 'rood', 'kameel', 'petrol'];
const JAS_K = ['zwart', 'antraciet', 'marine', 'olijf', 'kameel', 'cognac', 'bruin', 'grijsblauw', 'flessengroen', 'bordeaux'];
const BROEK_K = ['blauw', 'marine', 'antraciet', 'zwart', 'zwart', 'kaki', 'zand', 'grijs', 'lichtblauw'];
const SCHOEN_K = ['wit', 'wit', 'zwart', 'zwart', 'room', 'cognac', 'grijs', 'bruin'];
const HAAR_K = [['zwart', 6], ['donkerbruin', 5], ['bruin', 4], ['kastanje', 1.5], ['lichtbruin', 1.5], ['donkerblond', 1.2], ['blond', 1], ['grijs', 0.8], ['rood', 0.4]];

const pak = hex => { const n = parseInt(hex.slice(1), 16); return n; };     // 24 bit sRGB in een float (exact tot 2^24)

function menigteMateriaal(U, toon, tBot) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, { tBot: { value: tBot }, uToon: toon });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aSkin; attribute vec4 aKleurA; attribute vec4 aKleurB; uniform highp sampler2D tBot; varying vec3 vS2Wereld;
mat4 s2Bot(float b, float rij){ int x = int(b + .5) * 4, y = int(rij + .5);
  return mat4(texelFetch(tBot, ivec2(x, y), 0), texelFetch(tBot, ivec2(x + 1, y), 0), texelFetch(tBot, ivec2(x + 2, y), 0), texelFetch(tBot, ivec2(x + 3, y), 0)); }
vec3 s2Uit(float p){ p = floor(p + .5); vec3 c = vec3(floor(p / 65536.), mod(floor(p / 256.), 256.), mod(p, 256.)) / 255.; return pow(c, vec3(2.2)); }`)
      .replace('#include <beginnormal_vertex>', `
	float s2f0 = floor(aKleurB.w), s2t = aKleurB.w - s2f0, s2f1 = mod(s2f0 + 1., ${BEELDEN}.);
	float s2r0 = aKleurB.z + mod(s2f0, ${BEELDEN}.), s2r1 = aKleurB.z + s2f1;
	mat4 s2m1 = s2Bot(aSkin.x, s2r0) * (1. - s2t) + s2Bot(aSkin.x, s2r1) * s2t;
	mat4 s2m2 = s2Bot(aSkin.y, s2r0) * (1. - s2t) + s2Bot(aSkin.y, s2r1) * s2t;
	mat4 s2Skin = s2m1 * aSkin.z + s2m2 * (1. - aSkin.z);
	vec3 objectNormal = normalize(mat3(s2Skin) * normal);
	#ifdef USE_TANGENT
	vec3 objectTangent = vec3(tangent.xyz);
	#endif`)
      .replace('#include <begin_vertex>', 'vec3 transformed = (s2Skin * vec4(position, 1.0)).xyz;')
      .replace('#include <color_vertex>', `#include <color_vertex>
	{ int d = int(aSkin.w + .5); vec3 k = vec3(1.);
	  if (d == 0) k = s2Uit(aKleurA.x); else if (d == 1) k = s2Uit(aKleurA.y); else if (d == 2) k = s2Uit(aKleurA.z);
	  else if (d == 3) k = s2Uit(aKleurA.w); else if (d == 4) k = s2Uit(aKleurB.x); else if (d == 5) k = s2Uit(aKleurB.y);
	  vColor.rgb *= k; }`)
      .replace('#include <project_vertex>', '#include <project_vertex>\n\tvS2Wereld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uToon; varying vec3 vS2Wereld;' + MIST_PARS)
      .replace('#include <lights_lambert_pars_fragment>', THREE.ShaderChunk.lights_lambert_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
        `float s2nl = dot( geometryNormal, directLight.direction );
	float dotNL = mix( clamp( ( s2nl + 0.2 ) / 1.2, 0.0, 1.0 ), smoothstep( 0.0, 0.12, s2nl ), uToon );`))
      .replace('#include <fog_fragment>', '{ vec3 s2mk; float s2f = s2Mist( vS2Wereld, s2mk ); gl_FragColor.rgb = mix( gl_FragColor.rgb, s2mk, s2f ); }');
  };
  m.customProgramCacheKey = () => 's2-menigte';
  return m;
}

export function maakMenigte({ scene, mat, U, Persoon, n, wereld, zaad = 11, meten, stoppen = true }) {
  const K = VORMEN.length;
  // ---- vormen bouwen en de beweging bakken ----
  const rijen = K * BEELDEN * 2, data = new Float32Array(AANTAL * 4 * 4 * rijen);
  const tBot = new THREE.DataTexture(data, AANTAL * 4, rijen, THREE.RGBAFormat, THREE.FloatType);
  tBot.minFilter = tBot.magFilter = THREE.NearestFilter; tBot.generateMipmaps = false; tBot.needsUpdate = true;
  const materiaal = menigteMateriaal(U, mat.toon.persoon, tBot);
  const meshes = [], pose = nieuwePose(), _m = new THREE.Matrix4(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
  let driehoekenPer = [], bytes = data.byteLength;
  VORMEN.forEach((vd, vi) => {
    const p = Persoon.maak({ figuur: vd.figuur, bouw: vd.bouw, kapsel: vd.kapsel, textuur: vd.textuur, lengte: 2, houding: 'los' });
    const spec = Persoon.spec(p);
    const kl = { boven: { snit: vd.kl.boven, c: '#888888' }, jas: vd.kl.jas ? { snit: vd.kl.jas, c: '#888888', mat: vd.kl.jas === 'leer' ? 'leer' : null } : null,
      broek: { snit: vd.kl.broek, c: '#888888' }, schoen: { snit: vd.kl.schoen, c: '#888888', zool: vd.kl.schoen === 'sneaker' ? '#e4e2dc' : '#2a2522' },
      hoofd: vd.kl.hoofd ? { snit: vd.kl.hoofd, c: '#2b3340' } : null };
    const vorm = bouwVorm(spec, kl, { lod: 1, modus: 'deel' });
    driehoekenPer.push(vorm.nT);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(vorm.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(vorm.nrm, 3));
    g.setAttribute('color', new THREE.BufferAttribute(vorm.kleur, 3));
    const skin = new Float32Array(vorm.nV * 4);
    for (let i = 0; i < vorm.nV; i++) { skin[i * 4] = vorm.bot[i * 2]; skin[i * 4 + 1] = vorm.bot[i * 2 + 1]; skin[i * 4 + 2] = vorm.gew[i]; skin[i * 4 + 3] = vorm.deel[i] === DEEL.vast ? 6 : vorm.deel[i]; }
    g.setAttribute('aSkin', new THREE.BufferAttribute(skin, 4));
    g.setIndex(new THREE.BufferAttribute(vorm.index, 1));
    bytes += vorm.nV * 52 + vorm.index.byteLength;
    // bakken: per beeld de botmatrices (wereld × inverse rust) van deze vorm
    const botten = maakBotten(spec), wortel = new THREE.Group(); wortel.add(botten[0]); wortel.updateMatrixWorld(true);
    const skel = new THREE.Skeleton(botten);
    const been = beenMaten(spec);
    for (let clip = 0; clip < 2; clip++) for (let f = 0; f < BEELDEN; f++) {
      if (clip === 0) gang(pose, f / BEELDEN, V_REF, 0, been); else staan(pose, (f / BEELDEN) * 3.8, been, { kant: vi % 2 ? 1 : -1, houding: 'los' });
      for (let b = 0; b < AANTAL; b++) { _e.set(pose.rot[b * 3], pose.rot[b * 3 + 1], pose.rot[b * 3 + 2], 'YXZ'); botten[b].quaternion.setFromEuler(_e); }
      botten[0].position.set(botten[0].userData.rust.x + pose.wortel[0], botten[0].userData.rust.y + pose.wortel[1], botten[0].userData.rust.z + pose.wortel[2]);
      wortel.updateMatrixWorld(true);
      const rij = (vi * 2 + clip) * BEELDEN + f;
      for (let b = 0; b < AANTAL; b++) {
        _m.multiplyMatrices(botten[b].matrixWorld, skel.boneInverses[b]);
        data.set(_m.elements, (rij * AANTAL * 4 + b * 4) * 4);
      }
    }
    const mesh = new THREE.InstancedMesh(g, materiaal, 160);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const A = new THREE.InstancedBufferAttribute(new Float32Array(160 * 4), 4), Bk = new THREE.InstancedBufferAttribute(new Float32Array(160 * 4), 4);
    A.setUsage(THREE.DynamicDrawUsage); Bk.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aKleurA', A); g.setAttribute('aKleurB', Bk);
    mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
    mesh.userData.rijBasis = vi * 2 * BEELDEN;
    scene.add(mesh); meshes.push(mesh);
  });
  meten?.gpu('menigte', bytes);
  const blob = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.95, 0.95).rotateX(-Math.PI / 2), mat.blob, 160);
  blob.frustumCulled = false; blob.renderOrder = 2; blob.count = 0; blob.matrixAutoUpdate = false; scene.add(blob);

  const vg = maakVoetgangers({ n, wereld, zaad, stoppen, varianten: K, pas: pasLengte(V_REF, 0) });
  // kleuren per agent, vast uit zijn kleurzaad
  const kleurCache = new Map();
  const kies = (lijst, h) => lijst[h % lijst.length];
  function kleurenVan(a) {
    let k = kleurCache.get(a.kleur);
    if (k) return k;
    let h = a.kleur >>> 0; const nx = () => { h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0; h ^= h >>> 15; return h; };
    const huid = Object.keys(Persoon.HUID)[nx() % 12];
    let som = 0; for (const [, w] of HAAR_K) som += w; let x = (nx() % 1000) / 1000 * som, haar = 'zwart';
    for (const [id, w] of HAAR_K) { if ((x -= w) < 0) { haar = id; break; } }
    const st = id => Persoon.STOF[id].c;
    k = [pak(Persoon.HUID[huid].b), pak(Persoon.HAAR[haar].b), pak(st(kies(BOVEN_K, nx()))), pak(st(kies(JAS_K, nx()))), pak(st(kies(BROEK_K, nx()))), pak(st(kies(SCHOEN_K, nx())))];
    if (kleurCache.size > 400) kleurCache.clear();
    kleurCache.set(a.kleur, k);
    return k;
  }

  const frustum = new THREE.Frustum(), _pv = new THREE.Matrix4(), _bol = new THREE.Sphere(new THREE.Vector3(), 1.1);
  const _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0);
  const tel = new Int32Array(K), zicht = (x, y, z) => { _bol.center.set(x, y, z); return frustum.intersectsSphere(_bol); };
  const zichtbaar = [];
  const mg = {
    vg, meshes, blob, materiaal, tBot, driehoekenPer,
    zetAantal(k) { vg.zetAantal(k); },
    aan: true,
    // per beeld: simulatie (koers op 10 Hz binnenin), dan in beeld zetten, voor naar achter
    beeld(dt, { camera, speler, begin = false, maxAfstand = 120 }) {
      camera.updateMatrixWorld();
      _pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(_pv);
      if (mg.aan) vg.stap(dt, { speler, zicht, begin });
      tel.fill(0); zichtbaar.length = 0;
      if (mg.aan) for (const a of vg.lijst) {
        if (!a.actief) continue;
        const dx = a.x - camera.position.x, dz = a.z - camera.position.z, d2 = dx * dx + dz * dz;
        if (d2 > maxAfstand * maxAfstand || !zicht(a.x, a.y + 0.9, a.z)) continue;
        a._d2 = d2; zichtbaar.push(a);
      }
      zichtbaar.sort((p, q) => p._d2 - q._d2);
      let nb = 0;
      for (const a of zichtbaar) {
        const vi = a.variant, mesh = meshes[vi], i = tel[vi]++;
        if (i >= 160) continue;
        _q.setFromAxisAngle(_y, -a.ry); _s.set(a.schaal * a.breed, a.schaal, a.schaal * (0.5 + 0.5 * a.breed)); _p.set(a.x, a.y, a.z);
        _m.compose(_p, _q, _s); mesh.setMatrixAt(i, _m);
        const kl = kleurenVan(a), A = mesh.geometry.attributes.aKleurA.array, B = mesh.geometry.attributes.aKleurB.array;
        A[i * 4] = kl[0]; A[i * 4 + 1] = kl[1]; A[i * 4 + 2] = kl[2]; A[i * 4 + 3] = kl[3];
        B[i * 4] = kl[4]; B[i * 4 + 1] = kl[5]; B[i * 4 + 2] = mesh.userData.rijBasis + a.clip * BEELDEN; B[i * 4 + 3] = a.fase * BEELDEN;
        _m.makeTranslation(a.x, a.y + 0.02, a.z); blob.setMatrixAt(nb++, _m);
      }
      for (let vi = 0; vi < K; vi++) {
        const mesh = meshes[vi]; mesh.count = Math.min(160, tel[vi]); mesh.visible = mesh.count > 0;
        if (mesh.count) { mesh.instanceMatrix.needsUpdate = true; mesh.geometry.attributes.aKleurA.needsUpdate = true; mesh.geometry.attributes.aKleurB.needsUpdate = true; }
      }
      blob.count = nb; blob.visible = nb > 0; if (nb) blob.instanceMatrix.needsUpdate = true;
    },
    info() {
      let getekend = 0, tris = 0; meshes.forEach((m, i) => { if (m.visible) { getekend += m.count; tris += m.count * driehoekenPer[i]; } });
      return { actief: vg.lijst.filter(a => a.actief).length, getekend, driehoeken: tris, calls: meshes.filter(m => m.visible).length + (blob.visible ? 1 : 0) };
    },
    // opwarmen: één instance per vorm zichtbaar zetten zodat het programma achter het laadscherm compileert
    opwarmen(aan, plek) {
      for (const m of meshes) { m.count = aan ? 1 : m.count; m.visible = aan || m.count > 0; if (aan) { _m.makeTranslation(plek.x, plek.y, plek.z); m.setMatrixAt(0, _m); m.instanceMatrix.needsUpdate = true; } }
    },
  };
  return mg;
}
