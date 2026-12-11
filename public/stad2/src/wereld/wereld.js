// De wijk uit de pijplijn (E2, 04 §3.5 en §11.2): chunks laden en weggooien rond de speler, uploaden binnen een budget per
// beeld, LOD per vak, en tekenen via één van twee routes:
//   - snel (WEBGL_multi_draw): één BatchedMesh voor opaak, één voor glas, één voor de schaduwproxy's (LOD1)
//   - basis (zonder de extensie, of ?route=basis): gewone meshes per vak en per chunk (de worker voegt al per vak samen)
// Water en de verre laag (v) zijn op beide routes gewone meshes (water: eigen programma; v: per chunk een stuk).
// Laden (d = afstand van het focus tot het kader van de chunk, in het vlak; voorspelpunt = focus + v·3 s, 40-160 m):
//   n: d < 96 laden, > 176 en 2 s niet nodig weg · m: < 352 / > 448 · a: < 224 / > 288 · v: altijd
// Tonen: LOD0 van een vak bij d < 58 m (midden; laag 50, hoog 69), uit bij > 66 m, minstens 0,5 s per toestand.
// Wachtrij: elke 200 ms, prio = klasse·1000 + d/(1 + 0,5·inBeeld); hooguit 4 verzoeken tegelijk; niet meer gewenst = stop.
// Upload: ≤ 1 MB en ≤ 2 ms per beeld (desktop 4 MB / 3 ms); dispose ≤ 4 per beeld.
//   wereld.laad(focus) → belofte (alles rond de start binnen)   wereld.systeem   wereld.hoogteOp(x, z, y)   wereld.info()
import * as THREE from '../../vendor/three.module.min.js';
import { SCHAAL } from './formaat.js';
import { sleutel as vsleutel } from './vloer.js';
import { maakVormen, SOORTEN, SCHADUW, boomLod1 } from '../bouw/props.js';
import { GB, kleur } from '../bouw/gb.js';

const CH = 128, VAK = 64;
const STRAAL = { n: [96, 176], m: [352, 448], a: [224, 288] };
const LOD0 = { laag: [50, 58], midden: [58, 66], hoog: [69, 78] };

export function maakWereld({ scene, mat, meten, R, stand, telefoon, vloer, bots, U, bus, basis: basisRel = 'chunks/', route: routeKeuze }) {
  const basis = new URL(basisRel, location.href).href;   // de worker rekent vanaf zijn eigen map
  const gl = R.gl;
  const multi = !!gl.getExtension('WEBGL_multi_draw');
  const route = routeKeuze === 'basis' || !multi ? 'basis' : 'snel';
  const budget = telefoon ? { bytes: 1 << 20, ms: 2 } : { bytes: 4 << 20, ms: 3 };
  const lodGrens = LOD0[stand.naam] || LOD0.midden;
  let kaart = null, werker = null, volg = 1;
  const chunks = new Map();          // 'cx,cz' → toestand
  const vraag = new Map();           // id → { soort, cx, cz, prio, t0 }
  const klaar = [];                  // resultaten die op upload wachten
  const weg = [];                    // te disposen geometrieën
  const st = {
    laden: { n: 0, m: 0, a: 0, v: 0 }, weg: { n: 0, m: 0, a: 0 }, gebeurtenissen: [],   // [{t, soort, wat, cx, cz}]
    werker: { n: [], m: [], a: [], v: [] }, upload: { bytes: 0, ms: [] }, gat: 0, mis: 0, fouten: [],
  };
  // de worker meteen starten: hij laadt three en de bouwdoos terwijl de hoofdthread nog bezig is (koude start)
  werker = new Worker(new URL('./chunk-werker.js', import.meta.url), { type: 'module' });
  werker.onmessage = e => ontvang(e);
  werker.onerror = e => st.fouten.push('worker: ' + (e.message || e));
  const nieuweStukken = [];          // basisroute: één beeld onzichtbaar uploaden, daarna tonen
  const groep = new THREE.Group(); groep.name = 'wereld'; scene.add(groep);
  const sleutel = (cx, cz) => cx + ',' + cz;

  // ---------------- materialen en routes
  const onzichtbaar = new THREE.MeshBasicMaterial({ visible: false });
  const doorkijk = { aan: false };
  const matVoor = prog => prog === 'glas' ? (doorkijk.aan ? mat.glasDoorkijk : mat.glas) : (doorkijk.aan ? mat.opaakDoorkijk : mat.opaak);
  let batch = null;
  if (route === 'snel') {
    // capaciteit per stand (eigen telling in meten): genoeg voor 12 n-chunks en 16 m-chunks
    const cap = { opaak: [1500000, 2400000], glas: [200000, 300000], schaduw: [160000, 240000] };
    batch = {};
    for (const [naam, [v, i]] of Object.entries(cap)) {
      const b = new THREE.BatchedMesh(640, v, i, naam === 'glas' ? mat.glas : mat.opaak);
      b.name = 'batch-' + naam; b.frustumCulled = false; b.perObjectFrustumCulled = true; b.sortObjects = false;
      b.castShadow = naam === 'schaduw'; b.receiveShadow = naam !== 'schaduw';
      b.matrixAutoUpdate = false; b.updateMatrix();
      batch[naam] = { mesh: b, vrij: new Map(), cap: { v, i }, gebruikt: { v: 0, i: 0 } };
      if (naam === 'schaduw') { b.visible = false; R.schaduwAlleen.add(b); } else groep.add(b);
    }
    groep.add(batch.schaduw.mesh);
    // GPU: wat de BatchedMesh vooraf reserveert
    for (const [naam, b] of Object.entries(batch)) meten.gpu('batch:' + naam, b.cap.v * 22 + b.cap.i * 4 + 640 * 64);
  }
  const _mat = new THREE.Matrix4();
  // geometrie uit het compacte formaat (geen kopie: de views van de worker)
  function geometrie(d) {
    const [pos, nor, uv, kl, laag, masker, idx] = d.attr, m = d.meta;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3, true));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(kl, 3, true));
    g.setAttribute('aLaag', new THREE.BufferAttribute(laag, 1));
    g.setAttribute('aMasker', new THREE.BufferAttribute(masker, 1, true));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const s = 1 / SCHAAL, b = m.bol, md = m.midden;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3((b[0] - md[0]) * s, (b[1] - md[1]) * s, (b[2] - md[2]) * s), b[3] * s + 1e-3);
    g.boundingBox = new THREE.Box3(new THREE.Vector3((m.doos[0] - md[0]) * s, (m.doos[1] - md[1]) * s, (m.doos[2] - md[2]) * s), new THREE.Vector3((m.doos[3] - md[0]) * s, (m.doos[4] - md[1]) * s, (m.doos[5] - md[2]) * s));
    return g;
  }
  // een stuk tonen: { mesh } (basis) of { batch, gid, iid } (snel)
  function maakStuk(d, prog, { schaduw = false, batchNaam } = {}) {
    if (!d.meta.nV) return null;
    const g = geometrie(d), md = d.meta.midden;
    const bnaam = batchNaam || prog;
    if (batch && batch[bnaam]) {
      const b = batch[bnaam], klasse = Math.ceil(d.meta.nV * 1.15 / 1024) * 1024, iKlasse = Math.ceil(d.meta.nI * 1.15 / 1536) * 1536;   // slots in stappen van 1 k, 15% ruimte voor hergebruik
      // hergebruik: het kleinste vrije slot waar dit in past
      let slot = null, bestK = null;
      for (const [k, l] of b.vrij) { if (!l.length) continue; const [kv, ki] = k.split(':').map(Number); if (kv >= d.meta.nV && ki >= d.meta.nI && (!bestK || kv < bestK[0])) bestK = [kv, ki, k]; }
      if (bestK) slot = b.vrij.get(bestK[2]).pop();
      const k = klasse + ':' + iKlasse;
      try {
        if (slot) b.mesh.setGeometryAt(slot.gid, g);
        else {
          if (b.gebruikt.v + klasse > b.cap.v || b.gebruikt.i + iKlasse > b.cap.i) throw new Error('vol');
          slot = { gid: b.mesh.addGeometry(g, klasse, iKlasse), k }; b.gebruikt.v += klasse; b.gebruikt.i += iKlasse;
          slot.iid = b.mesh.addInstance(slot.gid);
        }
        _mat.makeScale(SCHAAL, SCHAAL, SCHAAL).setPosition(md[0], md[1], md[2]);
        b.mesh.setMatrixAt(slot.iid, _mat); b.mesh.setVisibleAt(slot.iid, false);
        g.dispose();
        return { batch: b, slot, bytes: d.meta.gpu, zichtbaar: false, schaduw };
      } catch (e) { if (e.message !== 'vol') throw e; st.fouten.push('batch ' + bnaam + ' vol: basisroute voor dit stuk'); }
    }
    const mesh = new THREE.Mesh(g, onzichtbaar);
    mesh.position.set(md[0], md[1], md[2]); mesh.scale.setScalar(SCHAAL);
    mesh.matrixAutoUpdate = false; mesh.updateMatrix(); mesh.frustumCulled = false;   // eerste beeld: uploaden zonder te tekenen
    mesh.userData.prog = prog; mesh.receiveShadow = prog !== 'water'; mesh.castShadow = schaduw;
    groep.add(mesh);
    const s = { mesh, bytes: d.meta.gpu, nieuw: true, zichtbaar: false, schaduw };
    nieuweStukken.push(s);
    return s;
  }
  function zetZichtbaar(s, aan) {
    if (!s || s.zichtbaar === aan) return;
    s.zichtbaar = aan;
    if (s.batch) { s.batch.mesh.setVisibleAt(s.slot.iid, aan); return; }
    if (s.nieuw) return;   // na het uploadbeeld
    s.mesh.visible = aan;
  }
  function stukWeg(s) {
    if (!s) return;
    if (s.batch) { s.batch.mesh.setVisibleAt(s.slot.iid, false); let l = s.batch.vrij.get(s.slot.k); if (!l) s.batch.vrij.set(s.slot.k, l = []); l.push(s.slot); return; }
    groep.remove(s.mesh); R.schaduwAlleen.delete(s.mesh); weg.push(s.mesh.geometry);
  }

  // ---------------- props: één InstancedMesh per vorm voor alle geladen n-chunks
  const vormen = maakVormen(), props = {};
  for (const [i, naam] of SOORTEN.entries()) {
    const g = vormen[naam].bouw();
    const im = new THREE.InstancedMesh(g, mat.opaak, 4096); im.count = 0; im.frustumCulled = true;
    im.castShadow = !!SCHADUW[naam] && naam !== 'boom-iep'; im.receiveShadow = true; im.matrixAutoUpdate = false; im.userData.doorkijk = naam === 'boom-iep';
    groep.add(im); props[i] = { im, naam, cap: 4096 };
    meten.gpu('prop:' + naam, vormen[naam].bytes + 4096 * 64);
    // bomen werpen schaduw met een eenvoudige kruin (±40 driehoeken), alleen in de schaduwpas
    if (naam === 'boom-iep') {
      const b = new GB(); boomLod1(b, 0, 0, 0, 1, kleur('#4d7a34'));
      const s = new THREE.InstancedMesh(b.bouw(), mat.opaak, 4096); s.count = 0; s.castShadow = true; s.visible = false; s.matrixAutoUpdate = false;
      s.instanceMatrix = im.instanceMatrix;   // dezelfde matrices
      groep.add(s); R.schaduwAlleen.add(s); props[i].schaduw = s;
    }
  }
  let propsVuil = false;
  function vulProps() {
    propsVuil = false;
    // grensbol uit de vakken die LOD0 tonen (computeBoundingSphere over duizenden instances kost op een telefoon ms'en)
    const doos = new THREE.Box3();
    for (const c of chunks.values()) if (c.n) for (let v = 0; v < 4; v++) if (c.vak[v].lod0) doos.union(new THREE.Box3(new THREE.Vector3(c.x0 + (v & 1) * VAK, -2, c.z0 + (v >> 1) * VAK), new THREE.Vector3(c.x0 + (v & 1) * VAK + VAK, 14, c.z0 + (v >> 1) * VAK + VAK)));
    const bol = doos.isEmpty() ? new THREE.Sphere(new THREE.Vector3(), 0.01) : doos.getBoundingSphere(new THREE.Sphere());
    for (const [i, p] of Object.entries(props)) {
      let n = 0;
      for (const c of chunks.values()) for (let v = 0; v < 4; v++) {
        if (!c.n || !c.vak[v].lod0) continue;
        const a = c.n.props?.[i + ':' + v]; if (!a) continue; const k = a.length / 16; if (n + k > p.cap) break; p.im.instanceMatrix.array.set(a, n * 16); n += k;
      }
      p.im.count = n; if (p.schaduw) { p.schaduw.count = n; p.schaduw.boundingSphere = null; } p.im.instanceMatrix.clearUpdateRanges(); p.im.instanceMatrix.addUpdateRange(0, n * 16); p.im.instanceMatrix.needsUpdate = true;
      p.im.boundingSphere = bol; if (p.schaduw) p.schaduw.boundingSphere = bol;
    }
  }

  // ---------------- nachtkaart: ringtextuur 1024² (chunk op (cx mod 4, cz mod 4))
  const nachtData = new Uint8Array(1024 * 1024 * 4);
  const nacht = new THREE.DataTexture(nachtData, 1024, 1024, THREE.RGBAFormat, THREE.UnsignedByteType);
  nacht.magFilter = THREE.LinearFilter; nacht.minFilter = THREE.LinearFilter; nacht.generateMipmaps = false; nacht.wrapS = nacht.wrapT = THREE.RepeatWrapping; nacht.needsUpdate = true;
  meten.gpu('nachtkaart', 1024 * 1024 * 4);
  U.tNacht.value = nacht; U.uNachtAan.value = 1;
  const nachtStuk = new THREE.DataTexture(new Uint8Array(256 * 256 * 4), 256, 256, THREE.RGBAFormat, THREE.UnsignedByteType);
  const _pos = new THREE.Vector2();
  function zetNacht(cx, cz, data) {
    nachtStuk.image.data = data; nachtStuk.needsUpdate = true;
    _pos.set((cx & 3) * 256, (cz & 3) * 256);
    R.renderer.copyTextureToTexture(nachtStuk, nacht, null, _pos);
  }

  // ---------------- verre laag (v): per chunk een stuk, zichtbaar waar m (nog) niet staat
  const vStukken = new Map();   // 'cx,cz' → stuk
  let bodem = null;

  // ---------------- wachtrij
  function url(soort, cx, cz) { const p = n => String(n).padStart(2, '0'); return `${basis}${kaart.hash}/${soort}/c_${p(cx)}_${p(cz)}.bin`; }
  function stuur(soort, cx, cz, prio, u) {
    const id = volg++; vraag.set(id, { soort, cx, cz, prio, t0: performance.now() });
    werker.postMessage({ id, url: u || url(soort, cx, cz), soort });
    return id;
  }
  const focus = new THREE.Vector3(), voorspel = new THREE.Vector3(), _v = new THREE.Vector3();
  let snelheid = { x: 0, z: 0 }, wachtT = 0, camera = null;
  const frustum = new THREE.Frustum(), _box = new THREE.Box3(), _pm = new THREE.Matrix4();
  const afst = (p, x0, z0, x1, z1) => Math.hypot(Math.max(x0 - p.x, 0, p.x - x1), Math.max(z0 - p.z, 0, p.z - z1));
  function inGebied(cx, cz) { const g = kaart.gebied; return cx >= g.cx[0] && cx <= g.cx[1] && cz >= g.cz[0] && cz <= g.cz[1]; }
  function chunk(cx, cz) { const k = sleutel(cx, cz); let c = chunks.get(k); if (!c) { c = { cx, cz, k, x0: cx * CH, z0: cz * CH, n: null, m: null, a: null, wil: { n: 0, m: 0, a: 0 }, bezig: {}, nodigT: { n: 0, m: 0, a: 0 }, vak: [0, 1, 2, 3].map(() => ({ lod0: false, sinds: -1e9 })) }; chunks.set(k, c); } return c; }

  function plan(nu) {
    if (camera) { _pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(_pm); }
    const vt = Math.hypot(snelheid.x, snelheid.z) * 3, lv = Math.min(160, Math.max(vt > 1 ? 40 : 0, vt));
    voorspel.copy(focus); if (vt > 1) { voorspel.x += snelheid.x / Math.hypot(snelheid.x, snelheid.z) * lv; voorspel.z += snelheid.z / Math.hypot(snelheid.x, snelheid.z) * lv; }
    const g = kaart.gebied, wens = [];
    for (let cz = g.cz[0]; cz <= g.cz[1]; cz++) for (let cx = g.cx[0]; cx <= g.cx[1]; cx++) {
      const c = chunk(cx, cz), x0 = cx * CH, z0 = cz * CH, d = Math.min(afst(focus, x0, z0, x0 + CH, z0 + CH), afst(voorspel, x0, z0, x0 + CH, z0 + CH));
      _box.min.set(x0, -5, z0); _box.max.set(x0 + CH, 40, z0 + CH);
      const inBeeld = camera ? frustum.intersectsBox(_box) : true;
      for (const soort of ['n', 'a', 'm']) {
        const [aan, uit] = STRAAL[soort];
        if (d < aan) { c.wil[soort] = 1; c.nodigT[soort] = nu; }
        else if (d > uit && nu - c.nodigT[soort] > 2000) c.wil[soort] = 0;
        if (c.wil[soort] && !c[soort] && !c.bezig[soort]) {
          const onder = d < 1;
          const klasse = onder ? 0 : soort === 'm' ? (inBeeld ? 2 : 4) : soort === 'a' ? 1 : inBeeld ? 1 : 3;
          wens.push({ c, soort, prio: klasse * 1000 + d / (1 + 0.5 * (inBeeld ? 1 : 0)), klasse });
        }
        // niet meer gewenst maar onderweg: stoppen
        if (!c.wil[soort] && c.bezig[soort]) { werker.postMessage({ stop: c.bezig[soort] }); vraag.delete(c.bezig[soort]); c.bezig[soort] = 0; }
        // weggooien
        if (!c.wil[soort] && c[soort]) gooiWeg(c, soort, nu);
      }
    }
    wens.sort((p, q) => p.prio - q.prio);
    let inDeLucht = vraag.size;
    for (const w of wens) {
      if (inDeLucht >= 4 && w.klasse > 0) break;
      w.c.bezig[w.soort] = stuur(w.soort, w.c.cx, w.c.cz, w.prio); inDeLucht++;
    }
  }
  function gebeurtenis(soort, wat, c) { st.gebeurtenissen.push({ t: performance.now(), soort, wat, cx: c.cx, cz: c.cz }); if (st.gebeurtenissen.length > 400) st.gebeurtenissen.shift(); bus?.stuur('chunk:' + (wat === 'laad' ? 'geladen' : 'weg'), { soort, cx: c.cx, cz: c.cz }); }
  function gooiWeg(c, soort, nu) {
    void nu;
    if (soort === 'n') { for (const s of c.n.stukken) stukWeg(s); c.n = null; propsVuil = true; }
    if (soort === 'm') { stukWeg(c.m.grond); stukWeg(c.m.water); for (const s of c.m.lod1) stukWeg(s); for (const s of c.m.schaduw) stukWeg(s); c.m = null; meten.gpuWeg('m:' + c.k); }
    if (soort === 'a') { vloer.weg(vsleutel(c.cx, c.cz)); bots.wegChunk(vsleutel(c.cx, c.cz)); c.a = null; }
    if (soort === 'n') meten.gpuWeg('n:' + c.k);
    st.weg[soort]++; gebeurtenis(soort, 'weg', c);
  }

  // ---------------- resultaten verwerken (binnen het uploadbudget)
  function ontvang(e) {
    const r = e.data, v = vraag.get(r.id);
    if (!v) return;   // afgebroken
    vraag.delete(r.id);
    if (!r.ok) { if (!r.afgebroken) st.fouten.push(r.fout); const c = chunks.get(sleutel(v.cx, v.cz)); if (c) c.bezig[v.soort] = 0; return; }
    st.werker[r.soort].push(+r.ms.werk.toFixed(2)); if (st.werker[r.soort].length > 300) st.werker[r.soort].shift();
    klaar.push(r);
  }
  // Een resultaat wordt een rij kleine taken (één stuk per taak), zodat een chunk over een paar beelden binnenkomt en
  // geen enkel beeld boven het budget uitschiet. De laatste taak hangt alles aan de chunk (pas dan telt hij als geladen).
  const taken = [];
  function splits(r) {
    if (r.soort === 'v') {
      for (const d of r.mesh) taken.push(() => { const s = maakStuk(d, 'opaak', { batchNaam: 'geen' }); if (s) vStukken.set(d.meta.stuk.replace('_', ','), s); return d.meta.gpu; });
      taken.push(() => {
        if (r.bodem && !bodem) {
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(r.bodem.p, 3)); g.setIndex(r.bodem.i);
          bodem = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x3c3a36 })); bodem.matrixAutoUpdate = false; bodem.frustumCulled = false;   // altijd getekend: ook bij het opwarmen gecompileerd bodem.renderOrder = -0.5; groep.add(bodem);
        }
        st.laden.v++; return 0;
      });
      return;
    }
    const c = chunk(r.kop.cx, r.kop.cz); c.bezig[r.soort] = 0;
    if (!c.wil[r.soort]) return;
    if (r.soort === 'a') { taken.push(() => { if (!c.wil.a) return 0; c.a = r.a; vloer.zet(vsleutel(c.cx, c.cz), r.a); bots.zetChunk(vsleutel(c.cx, c.cz), r.a); st.laden.a++; gebeurtenis('a', 'laad', c); return 0; }); return; }
    const gemaakt = [];
    const maak = (d, prog, o) => () => { const s = maakStuk(d, prog, o); if (s) gemaakt.push(s); d.s = s; return d.meta.gpu; };
    if (r.soort === 'm') {
      taken.push(maak(r.grond, 'opaak'), maak(r.water, 'water'));
      for (const d of r.lod1) taken.push(maak(d, 'opaak', { schaduw: !batch }));
      if (batch) r.lod1.forEach(d => taken.push(() => { const s = maakStuk(d, 'opaak', { batchNaam: 'schaduw', schaduw: true }); if (s) { gemaakt.push(s); zetZichtbaar(s, true); } d.sch = s; return 0; }));
      taken.push(() => {
        if (!c.wil.m || c.m) { for (const s of gemaakt) stukWeg(s); return 0; }
        c.m = { grond: r.grond.s, water: r.water.s, lod1: r.lod1.map(d => d.s), schaduw: r.lod1.map(d => d.sch).filter(Boolean) };
        const bytes = r.grond.meta.gpu + r.water.meta.gpu + r.lod1.reduce((s, d) => s + d.meta.gpu, 0);
        zetNacht(c.cx, c.cz, r.nacht); meten.gpu('m:' + c.k, bytes);
        st.laden.m++; gebeurtenis('m', 'laad', c); return 0;
      });
    } else if (r.soort === 'n') {
      for (const d of r.delen) taken.push(maak(d, d.meta.prog));
      taken.push(() => {
        if (!c.wil.n || c.n) { for (const s of gemaakt) stukWeg(s); return 0; }
        c.n = { vak: [[], [], [], []], stukken: gemaakt, props: r.props };
        let bytes = 0; for (const d of r.delen) if (d.s) { c.n.vak[d.meta.vak].push(d.s); bytes += d.meta.gpu; }
        propsVuil = true; meten.gpu('n:' + c.k, bytes);
        st.laden.n++; gebeurtenis('n', 'laad', c); return 0;
      });
    }
  }
  function verwerk(r) { splits(r); let b = 0; while (taken.length) b += taken.shift()() || 0; return b; }

  // ---------------- per beeld: LOD per vak, nieuwe stukken van het uploadbeeld naar zichtbaar
  function lod(nu) {
    for (const c of chunks.values()) {
      const vZicht = !c.m;
      const vs = vStukken.get(c.k); if (vs) zetZichtbaar(vs, vZicht);
      if (!c.m) continue;
      zetZichtbaar(c.m.grond, true); zetZichtbaar(c.m.water, true);
      for (let v = 0; v < 4; v++) {
        const x0 = c.x0 + (v & 1) * VAK, z0 = c.z0 + (v >> 1) * VAK, d = afst(focus, x0, z0, x0 + VAK, z0 + VAK), t = c.vak[v];
        const wil = t.lod0 ? d < lodGrens[1] : d < lodGrens[0];
        if (wil !== t.lod0 && nu - t.sinds > 500) { t.lod0 = wil; t.sinds = nu; propsVuil = true; }
        const lod0 = t.lod0 && !!c.n;
        if (c.n) for (const s of c.n.vak[v]) zetZichtbaar(s, lod0);
        const l1 = c.m.lod1[v];
        if (l1) {
          zetZichtbaar(l1, !lod0);
          // basisroute: verborgen LOD1 blijft de schaduwproxy
          if (l1.mesh) { if (lod0) R.schaduwAlleen.add(l1.mesh); else R.schaduwAlleen.delete(l1.mesh); }
        }
      }
    }
    // chunks buiten het gebied: v altijd
    for (const [k, s] of vStukken) if (!chunks.has(k)) zetZichtbaar(s, true);
  }

  // ---------------- opwarmen: van elk soort object één exemplaar in beeld, zodat alle programma's (gebatcht, instanced,
  // schaduw, doorkijk, water) achter het laadscherm compileren (04 §2.4 stap 5) en niet later tijdens het lopen
  const dummyD = () => ({ meta: { nV: 3, nI: 3, midden: [0, 0, 0], bol: [0, 0, 0, 0.01], doos: [0, 0, 0, 0.01, 0.01, 0.01], gpu: 0 },
    attr: [new Int16Array([0, 0, 0, 10, 0, 0, 0, 0, 10]), new Int8Array([0, 127, 0, 0, 127, 0, 0, 127, 0]), new Float32Array(6), new Uint8Array(9).fill(128), new Uint8Array(3), new Uint8Array(3)].concat([new Uint16Array([0, 1, 2])]) });
  const dummies = [];
  if (batch) for (const naam of ['opaak', 'glas', 'schaduw']) { const s = maakStuk(dummyD(), naam === 'glas' ? 'glas' : 'opaak', { batchNaam: naam }); if (s) dummies.push(s); }
  const waterDummy = new THREE.Mesh(geometrie(dummyD()), mat.water); waterDummy.visible = false; waterDummy.frustumCulled = false; groep.add(waterDummy);
  // basisroute: ook een gewone opaak- en glasmesh (met schaduw) als dummy
  const basisDummies = batch ? [] : ['opaak', 'glas'].map(prog => { const m = new THREE.Mesh(geometrie(dummyD()), mat[prog]); m.userData.prog = prog; m.visible = false; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; groep.add(m); return m; });
  function toonNieuwe() {
    for (const s of nieuweStukken.splice(0)) { s.nieuw = false; s.mesh.material = s.mesh.userData.prog === 'water' ? mat.water : matVoor(s.mesh.userData.prog); s.mesh.frustumCulled = true; s.mesh.visible = s.zichtbaar; if (s.schaduw) s.mesh.castShadow = true; }
  }
  function opwarmen(aan, p) {
    toonNieuwe();
    for (const m of basisDummies) { m.visible = aan; m.position.set(p.x, p.y - 50, p.z); m.updateMatrix(); }
    for (const s of dummies) { _mat.makeTranslation(p.x, p.y + 1, p.z); s.batch.mesh.setMatrixAt(s.slot.iid, _mat); zetZichtbaar(s, aan); }
    if (batch) for (const b of Object.values(batch)) b.mesh.perObjectFrustumCulled = !aan;
    waterDummy.visible = aan; waterDummy.position.set(p.x, p.y, p.z); waterDummy.updateMatrix();
    for (const q of Object.values(props)) {
      if (aan) { q._n = q.im.count; if (!q.im.count) { _mat.makeTranslation(p.x, p.y - 50, p.z); q.im.setMatrixAt(0, _mat); q.im.instanceMatrix.needsUpdate = true; q.im.count = 1; if (q.schaduw) q.schaduw.count = 1; } q.im.frustumCulled = false; if (q.schaduw) q.schaduw.frustumCulled = false; }
      else { q.im.count = q._n; if (q.schaduw) { q.schaduw.count = q._n; q.schaduw.frustumCulled = true; } q.im.frustumCulled = true; }
    }
  }

  const wereld = {
    route, st, chunks, props, nacht, opwarmen,
    get kaart() { return kaart; },
    async laad(start, k) {
      kaart = k || await (await fetch(basis + 'kaart.json', { cache: 'no-cache' })).json();
      const p = n => String(n).padStart(2, '0');
      for (const f of Object.keys(kaart.bestanden)) if (f.startsWith('v/')) { const m = f.match(/s_(\d+)_(\d+)/); stuur('v', +m[1], +m[2], 0, `${basis}${kaart.hash}/${f}`); }
      void p;
      focus.set(start.x, 0, start.z);
      // tot het eerste beeld: n, m en a onder en rond de speler, en alle v
      const t0 = performance.now();
      return new Promise((ok, mis) => {
        const kijk = () => {
          plan(performance.now());
          while (klaar.length) verwerk(klaar.shift());
          const c = chunks.get(sleutel(Math.floor(start.x / CH), Math.floor(start.z / CH)));
          const vKlaar = st.laden.v >= Object.keys(kaart.bestanden).filter(f => f.startsWith('v/')).length;
          // eerste beeld: de chunk onder de speler compleet en v (de rest komt binnen het uploadbudget, 04 §2.4 stap 7)
          if (c && c.n && c.m && c.a && vKlaar) { lod(performance.now()); return ok(performance.now() - t0); }
          if (st.fouten.length) return mis(new Error(st.fouten[0]));
          if (performance.now() - t0 > 60000) return mis(new Error('chunks laden duurt te lang'));
          setTimeout(kijk, 16);
        };
        kijk();
      });
    },
    zetFocus(p, v) { focus.set(p.x, 0, p.z); snelheid = v || snelheid; U.uDoorVoet.value.set(p.x, p.y, p.z); },
    zetCamera(c) { camera = c; },
    zetDoorkijk(aan) {
      doorkijk.aan = aan;
      if (batch) { batch.opaak.mesh.material = aan ? mat.opaakDoorkijk : mat.opaak; batch.glas.mesh.material = aan ? mat.glasDoorkijk : mat.glas; }
      for (const o of groep.children) if (o.isMesh && !o.isInstancedMesh && !o.isBatchedMesh && o.material !== onzichtbaar && o.userData.prog && o.userData.prog !== 'water') o.material = matVoor(o.userData.prog);
      for (const p of Object.values(props)) if (p.im.userData.doorkijk) p.im.material = aan ? mat.opaakDoorkijk : mat.opaak;
    },
    hoogteOp(x, z, y = 0.2) { const h = vloer.hoogte(x, z, y, 0.5); return h === null ? y : h; },
    systeem: {
      naam: 'wereld', fase: 'teken', prio: -10,
      beeld(alpha, dt) {
        const nu = performance.now();
        // stukken van het vorige beeld zijn geüpload: nu tonen met het echte materiaal
        toonNieuwe();
        wachtT -= dt * 1000; if (wachtT <= 0) { wachtT = 200; plan(nu); }
        // uploaden binnen het budget
        const t0 = performance.now(); let bytes = 0;
        let n = 0;
        while ((taken.length || klaar.length) && (n === 0 || (bytes < budget.bytes && performance.now() - t0 < budget.ms))) {
          if (!taken.length) splits(klaar.shift());
          if (taken.length) { bytes += taken.shift()() || 0; n++; }
        }
        if (bytes) { st.upload.bytes += bytes; st.upload.ms.push(+(performance.now() - t0).toFixed(2)); if (st.upload.ms.length > 300) st.upload.ms.shift(); }
        for (let i = 0; i < 4 && weg.length; i++) weg.shift().dispose();
        if (propsVuil) vulProps();
        lod(nu);
        // gatmeter: speler in een chunk zonder n (binnen het gebied)
        const c = chunks.get(sleutel(Math.floor(focus.x / CH), Math.floor(focus.z / CH)));
        if (c && !c.n) st.gat++;
      },
    },
    info() {
      const n = [...chunks.values()];
      return { route, n: n.filter(c => c.n).length, m: n.filter(c => c.m).length, a: n.filter(c => c.a).length, v: vStukken.size, inDeLucht: vraag.size, wacht: klaar.length + taken.length,
        laden: { ...st.laden }, weg: { ...st.weg }, gat: st.gat, fouten: st.fouten.slice(0, 5),
        batch: batch ? Object.fromEntries(Object.entries(batch).map(([k, b]) => [k, { v: b.gebruikt.v, i: b.gebruikt.i, instances: b.mesh.instanceCount ?? null }])) : null };
    },
    werkerP95(soort = 'n') { const a = st.werker[soort].slice().sort((p, q) => p - q); return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * 0.95))] : 0; },
  };
  return wereld;
}
