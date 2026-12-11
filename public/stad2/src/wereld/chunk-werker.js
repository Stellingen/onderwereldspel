// Chunkworker (04 §3.5): fetch → DecompressionStream('gzip') → kop → views → props naar matrices → postMessage met
// overdraagbare buffers. Eén worker (module, zonder three). De tijd die telt voor de eis "≤ 15 ms p95 per n" is `werk`:
// alles na het binnenkomen van de bytes (uitpakken, lezen, omzetten).
//   in:  { id, url, soort }  of  { stop: id }
//   uit: { id, ok, soort, kop, delen, ms: { haal, werk } }
import * as F from './formaat.js';

const lopend = new Map();
const meshUit = (meta, buf, trans) => { const attr = F.ontpak(meta, meta.attr.map(i => buf[i])); if (meta.pak && trans) for (const a of attr) if (a.buffer.byteLength === a.byteLength) trans.push(a.buffer); return { meta, attr }; };

async function haal(m) {
  const ac = new AbortController(); lopend.set(m.id, ac);
  const t0 = performance.now();
  const res = await fetch(m.url, { signal: ac.signal });
  if (!res.ok) throw new Error(`${m.url}: ${res.status}`);
  const gz = await res.arrayBuffer();
  const t1 = performance.now();
  const ab = await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return { ab, haal: t1 - t0, t1, uitpak: performance.now() - t1 };
}

// n: de LOD0-geometrie staat kant-en-klaar in het bestand (plan B, E2b: de grammatica in de worker haalde de 15 ms p95 niet;
// meting en besluit in docs/revamp/bouw/overleg/stad.md, E2b). Hier alleen uitpakken, views en de props naar matrices.
function bouwN(kop, buf) {
  const trans = [], delen = kop.delen.map(l => meshUit(l, buf, trans));
  // props: per soort en per vak een Float32Array met matrices (props staan alleen in vakken die LOD0 tonen)
  const props = {}, pdv = new DataView(buf[kop.props.off].buffer, buf[kop.props.off].byteOffset, buf[kop.props.off].byteLength);
  const x0 = kop.kader[0], z0 = kop.kader[1], per = new Map();
  for (let i = 0; i < kop.props.n; i++) {
    const p = F.leesInstance(pdv, i * 12, [kop.midden[0], kop.midden[2]]);
    const k = p.soort + ':' + ((p.x - x0 >= 64 ? 1 : 0) + (p.z - z0 >= 64 ? 2 : 0)); if (!per.has(k)) per.set(k, []); per.get(k).push(p);
  }
  for (const [k, l] of per) {
    const a = new Float32Array(l.length * 16);
    // draaiing om y en gelijke schaal, kolomsgewijs zoals THREE.Matrix4 (zonder three: de worker start zo sneller)
    l.forEach((p, i) => { const c = Math.cos(p.r), sn = Math.sin(p.r), sc = p.s || 1, o = i * 16;
      a[o] = c * sc; a[o + 2] = -sn * sc; a[o + 5] = sc; a[o + 8] = sn * sc; a[o + 10] = c * sc; a[o + 12] = p.x; a[o + 13] = p.y; a[o + 14] = p.z; a[o + 15] = 1; });
    props[k] = a; trans.push(a.buffer);
  }
  return { delen, props, trans };
}

onmessage = async e => {
  const m = e.data;
  if (m.stop !== undefined) { lopend.get(m.stop)?.abort(); return; }
  try {
    const { ab, haal: tHaal, t1, uitpak } = await haal(m);
    const { kop, buf } = F.lees(ab);
    let uit;
    if (kop.soort === 'n') { const r = bouwN(kop, buf); postMessage({ id: m.id, ok: true, soort: 'n', kop, delen: r.delen, props: r.props, ms: { haal: tHaal, uitpak, werk: performance.now() - t1 } }, [ab, ...r.trans]); return; }
    const trans = [ab];
    if (kop.soort === 'm') uit = { grond: meshUit(kop.grond, buf, trans), water: meshUit(kop.water, buf, trans), lod1: kop.lod1.map(l => meshUit(l, buf, trans)), nacht: buf[kop.nacht] };
    else if (kop.soort === 'a') { uit = { a: { cx: kop.cx, cz: kop.cz, x0: kop.x0, z0: kop.z0 } }; for (const [k, i] of Object.entries(kop.velden)) uit.a[k] = buf[i]; }
    else if (kop.soort === 'v') uit = { mesh: kop.mesh.map(l => meshUit(l, buf, trans)), bodem: kop.bodem || null };
    postMessage({ id: m.id, ok: true, soort: kop.soort, kop, ...uit, ms: { haal: tHaal, werk: performance.now() - t1 } }, trans);
  } catch (err) {
    postMessage({ id: m.id, ok: false, afgebroken: err.name === 'AbortError', fout: String(err && err.message || err) });
  } finally { lopend.delete(m.id); }
};
