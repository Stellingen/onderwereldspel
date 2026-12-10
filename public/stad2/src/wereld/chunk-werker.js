// Chunkworker (04 §3.5): fetch → DecompressionStream('gzip') → kop → views → (n) panden bouwen uit hun recepten met
// gevel.js → props naar matrices → postMessage met overdraagbare buffers. Eén worker (module). De tijd die telt voor de eis
// "≤ 15 ms p95 per n" is `werk`: alles na het binnenkomen van de bytes (uitpakken, lezen, bouwen, omzetten).
//   in:  { id, url, soort }  of  { stop: id }
//   uit: { id, ok, soort, kop, delen, ms: { haal, werk } }
import * as THREE from '../../vendor/three.module.min.js';
import { GB } from '../bouw/gb.js';
import { pand } from '../bouw/gevel.js';
import { AMS } from '../bouw/stijlen.js';
import * as F from './formaat.js';

const lopend = new Map();
const gb = { opaak: new GB(4, 65536), glas: new GB(4, 16384), proxy: null };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _as = new THREE.Vector3(0, 1, 0);
const meshUit = (meta, buf) => ({ meta, attr: meta.attr.map(i => buf[i]) });

async function haal(m) {
  const ac = new AbortController(); lopend.set(m.id, ac);
  const t0 = performance.now();
  const res = await fetch(m.url, { signal: ac.signal });
  if (!res.ok) throw new Error(`${m.url}: ${res.status}`);
  const gz = await res.arrayBuffer();
  const t1 = performance.now();
  const ab = await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return { ab, haal: t1 - t0, t1 };
}

function bouwN(kop, buf) {
  const delen = [], trans = [];
  for (const vk of kop.vakken) {
    gb.opaak.leeg(); gb.glas.leeg();
    const dv = new DataView(buf[vk.recepten].buffer, buf[vk.recepten].byteOffset, buf[vk.recepten].byteLength);
    for (let i = 0; i < vk.n; i++) {
      const r = F.leesRecept(dv, i * 32, [kop.midden[0], kop.midden[2]]);
      F.pandMatrix(THREE, r, _m);
      pand(gb, _m, { b: r.b, lagen: r.lagen, diep: r.diep, bekroning: r.bekroning, zaad: r.zaad, luifel: r.luifel }, AMS);
    }
    for (const [naam, g] of [['opaak', gb.opaak], ['glas', gb.glas]]) {
      if (!g.nV) continue;
      const { meta, buffers } = F.meshUitGB(g, vk.midden, { prog: naam, vak: vk.vak, lod: 0 });
      delen.push({ meta, attr: buffers }); trans.push(...buffers.map(b => b.buffer));
    }
  }
  // props: per soort een Float32Array met matrices
  const props = {}, pdv = new DataView(buf[kop.props.off].buffer, buf[kop.props.off].byteOffset, buf[kop.props.off].byteLength);
  const lijst = [];
  for (let i = 0; i < kop.props.n; i++) lijst.push(F.leesInstance(pdv, i * 12, [kop.midden[0], kop.midden[2]]));
  // per soort en per vak (props staan alleen in vakken die LOD0 tonen)
  const x0 = kop.kader[0], z0 = kop.kader[1];
  const per = new Map();
  for (const p of lijst) { const k = p.soort + ':' + ((p.x - x0 >= 64 ? 1 : 0) + (p.z - z0 >= 64 ? 2 : 0)); if (!per.has(k)) per.set(k, []); per.get(k).push(p); }
  for (const [k, l] of per) {
    const a = new Float32Array(l.length * 16);
    l.forEach((p, i) => { _q.setFromAxisAngle(_as, p.r); _s.setScalar(p.s || 1); _m.compose(_p.set(p.x, p.y, p.z), _q, _s); _m.toArray(a, i * 16); });
    props[k] = a; trans.push(a.buffer);
  }
  return { delen, props, trans };
}

onmessage = async e => {
  const m = e.data;
  if (m.stop !== undefined) { lopend.get(m.stop)?.abort(); return; }
  try {
    const { ab, haal: tHaal, t1 } = await haal(m);
    const { kop, buf } = F.lees(ab);
    let uit;
    if (kop.soort === 'n') { const r = bouwN(kop, buf); uit = { delen: r.delen, props: r.props }; postMessage({ id: m.id, ok: true, soort: 'n', kop, ...uit, ms: { haal: tHaal, werk: performance.now() - t1 } }, r.trans); return; }
    if (kop.soort === 'm') uit = { grond: meshUit(kop.grond, buf), water: meshUit(kop.water, buf), lod1: kop.lod1.map(l => meshUit(l, buf)), nacht: buf[kop.nacht] };
    else if (kop.soort === 'a') { uit = { a: { cx: kop.cx, cz: kop.cz, x0: kop.x0, z0: kop.z0 } }; for (const [k, i] of Object.entries(kop.velden)) uit.a[k] = buf[i]; }
    else if (kop.soort === 'v') uit = { mesh: kop.mesh.map(l => meshUit(l, buf)), bodem: kop.bodem || null };
    postMessage({ id: m.id, ok: true, soort: kop.soort, kop, ...uit, ms: { haal: tHaal, werk: performance.now() - t1 } }, [ab]);
  } catch (err) {
    postMessage({ id: m.id, ok: false, afgebroken: err.name === 'AbortError', fout: String(err && err.message || err) });
  } finally { lopend.delete(m.id); }
};
