// Renderer (04 §5.1, §11.5, advies 10 §3.1):
// - context { antialias:false, depth:false, stencil:false, alpha:false, powerPreference:'default' } met
//   failIfMajorPerformanceCaveat; de diepte zit in het rendertarget. Lukt dat niet: "Je toestel kan de stad niet tekenen".
// - Spelpixels: dpr ≥ 2 (telefoons) gebroken schaal op de korte kant van de stand; dpr < 2 een heel getal k.
// - Rendertarget één keer op de grootste maat; bij een kleinere viewport (Safari-balk) alleen viewport en uSchaal.
//   Canvas hooguit één keer per 5 s van maat, resize met 150 ms vertraging (zonder setTimeout: in de lus afgehandeld).
// - Zonschaduw BasicShadowMap; op laag en midden in cache (opnieuw bij > 25% verschuiving van het focus of > 0,5° zon).
// - Meten: renderer.info.autoReset = false; calls en driehoeken per pas (hoofd, schaduw, post) en GL-draws.
import * as THREE from '../../vendor/three.module.min.js';
import { maakPost } from './post.js';

export function maakContext(canvas, { software = false } = {}) {
  const basis = { antialias: false, depth: false, stencil: false, alpha: false, powerPreference: 'default', preserveDrawingBuffer: false, premultipliedAlpha: false };
  let gl = canvas.getContext('webgl2', { ...basis, failIfMajorPerformanceCaveat: true });
  let viaSoftware = false;
  if (!gl && software) { gl = canvas.getContext('webgl2', basis); viaSoftware = !!gl; }
  return { gl, viaSoftware };
}

export function maakRenderer({ canvas, gl, meten, stand, telefoon, lut }) {
  meten.omwikkel(gl);
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false, depth: false, stencil: false, alpha: false, powerPreference: 'default' });
  renderer.setPixelRatio(1);
  renderer.autoClear = true;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.BasicShadowMap;
  // De schaduwpas draait in three vóór setupLights: het allereerste beeld tekent daarom zonder schaduwupdate, anders
  // ontstaan diepteprogramma's met een lege lichtstaat naast die met de echte (twee keer hetzelfde programma).
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.info.autoReset = false;
  renderer.debug.checkShaderErrors = new URLSearchParams(location.search).has('debug');

  const rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, generateMipmaps: false });
  rt.depthTexture = new THREE.DepthTexture(2, 2); rt.depthTexture.type = THREE.UnsignedIntType;
  const post = maakPost(rt, lut);
  const maat = { w: 2, h: 2, rtW: 2, rtH: 2, k: 1, schaal: 1, laatsteCanvas: -1e9, wacht: null, wachtSinds: 0 };

  // schaduwpas meten: de schaduw wordt binnen renderer.render getekend, dus de pas omwikkelen
  // (three maakt de schaduwkaart opnieuw na contextherstel; dan opnieuw omwikkelen)
  const pas = { schaduwCalls: 0, schaduwDriehoeken: 0, schaduwUpdates: 0, schaduwMs: 0 };
  function omwikkelSchaduw() {
    const sm = renderer.shadowMap, schaduwRender = sm.render.bind(sm);
    sm.autoUpdate = false; sm.type = THREE.BasicShadowMap; sm.enabled = true;
    sm.render = function (lights, scene, camera) {
      const c0 = renderer.info.render.calls, t0 = renderer.info.render.triangles, m0 = performance.now();
      // LOD1-proxy's bestaan alleen in de schaduwpas (three test lagen tegen de hoofdcamera, dus zichtbaarheid wisselen)
      for (const o of r.schaduwAlleen) o.visible = true;
      schaduwRender(lights, scene, camera);
      for (const o of r.schaduwAlleen) o.visible = false;
      if (renderer.info.render.calls > c0) { pas.schaduwUpdates++; pas.schaduwMs = performance.now() - m0; }
      pas.schaduwCalls += renderer.info.render.calls - c0; pas.schaduwDriehoeken += renderer.info.render.triangles - t0;
    };
  }
  omwikkelSchaduw();

  function spelMaat() {
    const dpr = Math.min(window.devicePixelRatio || 1, 4), w = innerWidth, h = innerHeight, kort = Math.min(w, h) * dpr;
    if (dpr >= 2) {                                   // gebroken schaal: precies het doel van de stand op de korte kant
      const doel = stand.telefoonPx, s = kort / doel;
      return { w: Math.round(w * dpr / s), h: Math.round(h * dpr / s), k: s };
    }
    const k = Math.max(1, Math.round(kort / stand.desktopPx));
    return { w: Math.ceil(w * dpr / k), h: Math.ceil(h * dpr / k), k };
  }
  function zetMaat(m) {
    maat.w = m.w; maat.h = m.h; maat.k = m.k;
    renderer.setSize(m.w, m.h, false); maat.laatsteCanvas = performance.now();
    // rendertarget alleen groter maken, nooit kleiner (Safari-balk); maat op de grootste hoogte van het scherm
    const dpr = Math.min(window.devicePixelRatio || 1, 4), sw = screen.width || innerWidth, sh = screen.height || innerHeight;
    const schermH = (m.h >= m.w ? Math.max(sw, sh) : Math.min(sw, sh)) * dpr / m.k;
    const nw = Math.max(maat.rtW, m.w), nh = Math.max(maat.rtH, m.h, Math.min(Math.round(schermH), Math.ceil(m.h * 1.3)));
    if (nw !== maat.rtW || nh !== maat.rtH) { maat.rtW = nw; maat.rtH = nh; rt.setSize(nw, nh); meten.gpu('rendertarget', nw * nh * (8 + 4)); }
    rt.viewport.set(0, 0, m.w, m.h); rt.scissor.set(0, 0, m.w, m.h); rt.scissorTest = false;
    post.U.uRes.value.set(maat.rtW, maat.rtH); post.U.uSchaal.value.set(m.w / maat.rtW, m.h / maat.rtH);
  }
  zetMaat(spelMaat());
  addEventListener('resize', () => { maat.wacht = true; maat.wachtSinds = performance.now(); }, { passive: true });

  const vang = { vraag: null, klaar: null };
  const r = {
    renderer, rt, post, maat, pas, gl,
    schaduwAlleen: new Set(),
    naHerstel() { omwikkelSchaduw(); renderer.info.autoReset = false; renderer.shadowMap.needsUpdate = false; },
    zetStand(s) { stand = s; maat.wacht = true; maat.wachtSinds = -1e9; },
    get spelpx() { return maat; },
    // per beeld: eventuele resize, schaduw, scène naar het rendertarget, nabewerking naar het scherm
    teken(scene, camera, { schaduwNodig }) {
      const nu = performance.now();
      if (maat.wacht && nu - maat.wachtSinds > 150 && nu - maat.laatsteCanvas > 5000) { maat.wacht = null; zetMaat(spelMaat()); }
      renderer.info.reset(); pas.schaduwCalls = 0; pas.schaduwDriehoeken = 0;
      if (schaduwNodig) renderer.shadowMap.needsUpdate = true;
      post.U.uNear.value = camera.near; post.U.uFar.value = camera.far; post.U.uOrtho.value = camera.isOrthographicCamera ? 1 : 0;
      renderer.setRenderTarget(rt); renderer.render(scene, camera);
      const hoofdCalls = renderer.info.render.calls - pas.schaduwCalls, hoofdTris = renderer.info.render.triangles - pas.schaduwDriehoeken;
      renderer.setRenderTarget(null); renderer.render(post.scene, post.cam);
      const b = meten.beeld, m = meten.max;
      b.calls = hoofdCalls; b.driehoeken = hoofdTris; b.schaduwCalls = pas.schaduwCalls; b.schaduwDriehoeken = pas.schaduwDriehoeken;
      b.postCalls = renderer.info.render.calls - hoofdCalls - pas.schaduwCalls; b.glDraws = meten.glDraws();
      b.totaalCalls = renderer.info.render.calls; b.programmas = renderer.info.programs.length; b.nr++;
      m.calls = Math.max(m.calls, b.calls); m.driehoeken = Math.max(m.driehoeken, b.driehoeken);
      m.schaduwCalls = Math.max(m.schaduwCalls, b.schaduwCalls); m.schaduwDriehoeken = Math.max(m.schaduwDriehoeken, b.schaduwDriehoeken);
      m.glDraws = Math.max(m.glDraws, b.glDraws); m.totaalCalls = Math.max(m.totaalCalls, b.totaalCalls);
      if (vang.vraag) {                                  // schermafbeelding op spelresolutie (alleen voor tests)
        const px = new Uint8Array(maat.w * maat.h * 4);
        gl.readPixels(0, 0, maat.w, maat.h, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const f = vang.vraag; vang.vraag = null; f({ w: maat.w, h: maat.h, px });
      }
    },
    vang() { return new Promise(res => { vang.vraag = res; }); },
  };
  return r;
}
