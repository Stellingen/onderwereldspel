// Het chunkformaat (04 §3.5), gedeeld door het bouwscript (Node, schrijven) en de chunkworker (lezen).
//   'SCH2' u32 kopLengte  kop(JSON, UTF-8)  [buffers, elk uitgelijnd op 4]
//   kop.buf = [{ t: 'i16'|'u8'|…, off, n }]   (de rest van de kop verwijst met een index naar kop.buf)
// Vertex (22 B, losse attributen): positie Int16 × 3 genormaliseerd vanuit het midden van het onderdeel (mesh.scale = 160,
// stap 4,9 mm, bereik ±160 m), normaal Int8 × 3, uv Float32 × 2 (afwijking van 04: Uint16 was te grof voor uv in
// wereldmeters), kleur Uint8 × 3 (lineair, met AO), aLaag Uint8, aMasker Uint8 (lampgloed of raamzaad). Index Uint16 of Uint32.
// Recept van een pand 32 B, instance 12 B (zie onder).
export const SCHAAL = 160;
const TYPES = { i8: Int8Array, u8: Uint8Array, i16: Int16Array, u16: Uint16Array, i32: Int32Array, u32: Uint32Array, f32: Float32Array };
const naamVan = a => Object.keys(TYPES).find(k => a instanceof TYPES[k]);

export function schrijf(kop, buffers) {
  const lijst = []; let off = 0;
  for (const b of buffers) { lijst.push({ t: naamVan(b), off, n: b.length }); off += (b.byteLength + 3) & ~3; }
  const tekst = new TextEncoder().encode(JSON.stringify({ ...kop, buf: lijst }));
  const kopL = (tekst.length + 3) & ~3, start = 8 + kopL;
  const uit = new Uint8Array(start + off);
  uit.set([0x53, 0x43, 0x48, 0x32]); new DataView(uit.buffer).setUint32(4, kopL, true);
  uit.set(tekst, 8); for (let i = tekst.length; i < kopL; i++) uit[8 + i] = 0x20;
  buffers.forEach((b, i) => uit.set(new Uint8Array(b.buffer, b.byteOffset, b.byteLength), start + lijst[i].off));
  return uit;
}

export function lees(ab) {
  const u8 = new Uint8Array(ab);
  if (u8[0] !== 0x53 || u8[1] !== 0x43 || u8[2] !== 0x48 || u8[3] !== 0x32) throw new Error('geen SCH2-bestand');
  const kopL = new DataView(ab).getUint32(4, true);
  const kop = JSON.parse(new TextDecoder().decode(u8.subarray(8, 8 + kopL)));
  const start = 8 + kopL;
  const buf = kop.buf.map(b => new TYPES[b.t](ab, start + b.off, b.n));
  return { kop, buf };
}

// ---- meshes: van een GB (Float32) naar het compacte formaat en terug ----
// geeft { meta, buffers } met meta.attr = indexen in `buffers` (de schrijver telt ze bij elkaar)
export function meshUitGB(gb, midden, extra = {}) {
  const n = gb.nV, P = gb.P, N = gb.Nn, s = 32767 / SCHAAL;
  const pos = new Int16Array(n * 3), nor = new Int8Array(n * 3), uv = gb.U.slice(0, n * 2), kl = new Uint8Array(n * 3);
  const laag = gb.L.slice(0, n), masker = new Uint8Array(n);
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  const mx = midden[0], my = midden[1], mz = midden[2], C = gb.C, K = gb.K;
  // afronden met |0 op een verschoven waarde (sneller dan Math.round; posities liggen ruim binnen ±160 m)
  for (let i = 0; i < n; i++) {
    const j = i * 3, x = P[j], y = P[j + 1], z = P[j + 2];
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
    pos[j] = ((x - mx) * s + 32768.5 | 0) - 32768; pos[j + 1] = ((y - my) * s + 32768.5 | 0) - 32768; pos[j + 2] = ((z - mz) * s + 32768.5 | 0) - 32768;
    nor[j] = (N[j] * 127 + 128.5 | 0) - 128; nor[j + 1] = (N[j + 1] * 127 + 128.5 | 0) - 128; nor[j + 2] = (N[j + 2] * 127 + 128.5 | 0) - 128;
    const r = C[j], g = C[j + 1], b = C[j + 2], k = K[i];
    kl[j] = r >= 1 ? 255 : r <= 0 ? 0 : r * 255 + .5 | 0; kl[j + 1] = g >= 1 ? 255 : g <= 0 ? 0 : g * 255 + .5 | 0; kl[j + 2] = b >= 1 ? 255 : b <= 0 ? 0 : b * 255 + .5 | 0;
    masker[i] = k >= 1 ? 255 : k <= 0 ? 0 : k * 255 + .5 | 0;
  }
  const idx = n < 65536 ? Uint16Array.from(gb.I.subarray(0, gb.nI)) : gb.I.slice(0, gb.nI);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, r = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2;
  const meta = { ...extra, nV: n, nI: gb.nI, midden: [mx, my, mz], bol: n ? [cx, cy, cz, r] : [mx, my, mz, 0], doos: n ? [x0, y0, z0, x1, y1, z1] : [mx, my, mz, mx, my, mz],
    gpu: pos.byteLength + nor.byteLength + uv.byteLength + kl.byteLength + laag.byteLength + masker.byteLength + idx.byteLength };
  return { meta, buffers: [pos, nor, uv, kl, laag, masker, idx] };
}

// ---- ingepakt (E2b, plan B): de LOD0-geometrie staat kant-en-klaar in n, dus het bestand moet klein blijven ----
// positie: per as (planair) het verschil met de vorige vertex · uv: wat afwijkt van de wereld-uv (uit positie en normaal,
// dezelfde regel als GB; voor bijna alles 0) in 1/2048, of los als dat niet past · index: verschil met de vorige.
// Scheelt ±80% na gzip. De worker pakt uit naar de gewone vorm (pos, nor, uv Float32, kleur, laag, masker, index).
const UVQ = 2048;
function uvWereld(uit, o, x, y, z, nx, ny, nz, S) {
  const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
  if (ay > ax + .02 && ay > az + .02) { uit[o] = x / S; uit[o + 1] = z / S; }
  else if (ax >= az) { uit[o] = z / S; uit[o + 1] = y / S; }
  else { uit[o] = x / S; uit[o + 1] = y / S; }
}
const _uvw = new Float64Array(2);
export function pak(m, S = 4) {
  const [pos, nor, uv, kl, laag, masker, idx] = m.buffers, n = pos.length / 3, md = m.meta.midden, s = SCHAAL / 32767;
  const pd = new Int16Array(pos.length);
  for (let c = 0; c < 3; c++) { let v = 0; for (let i = 0; i < n; i++) { const q = pos[i * 3 + c]; pd[c * n + i] = q - v; v = q; } }
  let rest = new Int16Array(uv.length), modus = 'rest';
  for (let i = 0; i < n && modus === 'rest'; i++) {
    uvWereld(_uvw, 0, pos[i * 3] * s + md[0], pos[i * 3 + 1] * s + md[1], pos[i * 3 + 2] * s + md[2], nor[i * 3] / 127, nor[i * 3 + 1] / 127, nor[i * 3 + 2] / 127, S);
    for (let c = 0; c < 2; c++) { const q = Math.round((uv[i * 2 + c] - _uvw[c]) * UVQ); if (q < -32768 || q > 32767) { modus = 'los'; break; } rest[i * 2 + c] = q; }
  }
  let uvBasis = [0, 0];
  if (modus === 'los') {
    uvBasis = [0, 1].map(c => { let mn = Infinity; for (let i = c; i < uv.length; i += 2) mn = Math.min(mn, uv[i]); return Math.floor(mn); });
    for (let i = 0; i < uv.length; i++) { const q = Math.round((uv[i] - uvBasis[i & 1]) * UVQ); if (q > 65535) { modus = 'f32'; break; } rest[i] = q - 32768; }
  }
  // alles wereld-uv (afwijking alleen door het afronden van de positie, ≤ 4 mm): niets opslaan
  if (modus === 'rest' && rest.every(q => q >= -8 && q <= 8)) modus = 'nul';
  let uvUit;
  if (modus === 'f32') uvUit = uv;
  else if (modus === 'nul') uvUit = new Int16Array(0);
  else { uvUit = new Int16Array(uv.length); for (let c = 0; c < 2; c++) { let v = 0; for (let i = 0; i < n; i++) { const q = rest[i * 2 + c]; uvUit[c * n + i] = q - v; v = q; } } }
  const id = new Int16Array(idx.length); { let v = 0; for (let i = 0; i < idx.length; i++) { id[i] = idx[i] - v; v = idx[i]; } }
  if (idx instanceof Uint32Array) throw new Error('pak: hooguit 65.535 vertices per stuk');
  return { meta: { ...m.meta, pak: { uv: modus, uvBasis, S } }, buffers: [pd, nor, uvUit, kl, laag, masker, id] };
}
// terug naar de gewone vorm; geeft [pos, nor, uv, kl, laag, masker, idx]
export function ontpak(meta, attr) {
  const p = meta.pak; if (!p) return attr;
  const [pd, nor, uvIn, kl, laag, masker, id] = attr, n = pd.length / 3, md = meta.midden, s = SCHAAL / 32767;
  const pos = new Int16Array(pd.length);
  for (let c = 0; c < 3; c++) { let v = 0; for (let i = 0; i < n; i++) { v = (v + pd[c * n + i]) << 16 >> 16; pos[i * 3 + c] = v; } }
  let uv;
  if (p.uv === 'f32') uv = uvIn;
  else {
    uv = new Float32Array(n * 2);
    const r0 = new Int16Array(n * 2);
    if (p.uv !== 'nul') for (let c = 0; c < 2; c++) { let v = 0; for (let i = 0; i < n; i++) { v = (v + uvIn[c * n + i]) << 16 >> 16; r0[i * 2 + c] = v; } }
    if (p.uv === 'rest' || p.uv === 'nul') for (let i = 0; i < n; i++) {
      uvWereld(_uvw, 0, pos[i * 3] * s + md[0], pos[i * 3 + 1] * s + md[1], pos[i * 3 + 2] * s + md[2], nor[i * 3] / 127, nor[i * 3 + 1] / 127, nor[i * 3 + 2] / 127, p.S);
      uv[i * 2] = _uvw[0] + r0[i * 2] / UVQ; uv[i * 2 + 1] = _uvw[1] + r0[i * 2 + 1] / UVQ;
    } else for (let i = 0; i < n * 2; i++) uv[i] = p.uvBasis[i & 1] + (r0[i] + 32768) / UVQ;
  }
  const idx = new Uint16Array(id.length); { let v = 0; for (let i = 0; i < id.length; i++) { v = (v + id[i]) & 0xffff; idx[i] = v; } }
  return [pos, nor, uv, kl, laag, masker, idx];
}

// verzamelt meshes en andere buffers voor één bestand: elke mesh krijgt meta.attr = [indexen]
export function maakBundel() {
  const buffers = [];
  return {
    buffers,
    mesh(m) { const b = buffers.length; buffers.push(...m.buffers); return { ...m.meta, attr: [b, b + 1, b + 2, b + 3, b + 4, b + 5, b + 6] }; },
    buf(a) { buffers.push(a); return buffers.length - 1; },
  };
}

// lijst van overdraagbare ArrayBuffers (voor postMessage)
export const overdraagbaar = arr => [...new Set(arr.map(a => a.buffer))];

// ---- recept van een pand, 32 B ----
// 0 x Int16 (cm vanaf het chunkmidden) · 2 z Int16 · 4 draaiing Uint16 (2π/65536) · 6 breedte Uint8 (0,0625 m) ·
// 7 diepte Uint8 (0,125 m: grachtenpanden zijn tot 18 m diep) · 8 stijl Uint8 · 9 lagen Uint8 · 10 zaad Uint32 ·
// 14 bekroning Uint8 · 15 deur-as Uint8 · 16 buren Uint8 · 17 vlaggen Uint8 (1 luifel, 2 hoek links, 4 hoek rechts: zijgevel aan
// de straat met ramen) · 18 plek Uint16 · 20-31 vrij
// Afwijking van 04 (dm en 0,0625): positie in cm en diepte in 0,125 m, zodat buren naadloos aansluiten.
export const BEKRONING = ['lijst', 'hals', 'klok', 'trap'];
export const RECEPT = 32;
export function schrijfRecept(dv, o, r, midden) {
  dv.setInt16(o, Math.round((r.x - midden[0]) * 100), true); dv.setInt16(o + 2, Math.round((r.z - midden[1]) * 100), true);
  dv.setUint16(o + 4, Math.round(((r.ry % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) / (2 * Math.PI) * 65536) & 0xffff, true);
  dv.setUint8(o + 6, Math.round(r.b / 0.0625)); dv.setUint8(o + 7, Math.round(r.diep / 0.125));
  dv.setUint8(o + 8, r.stijl || 0); dv.setUint8(o + 9, r.lagen); dv.setUint32(o + 10, r.zaad >>> 0, true);
  dv.setUint8(o + 14, BEKRONING.indexOf(r.bekroning)); dv.setUint8(o + 15, r.deurAs ?? 255); dv.setUint8(o + 16, r.buren || 0);
  dv.setUint8(o + 17, (r.luifel ? 1 : 0) | (r.hoekL ? 2 : 0) | (r.hoekR ? 4 : 0)); dv.setUint16(o + 18, r.plek || 0, true);
}
export function leesRecept(dv, o, midden) {
  const vl = dv.getUint8(o + 17);
  return {
    x: midden[0] + dv.getInt16(o, true) / 100, z: midden[1] + dv.getInt16(o + 2, true) / 100,
    ry: dv.getUint16(o + 4, true) / 65536 * 2 * Math.PI, b: dv.getUint8(o + 6) * 0.0625, diep: dv.getUint8(o + 7) * 0.125,
    stijl: dv.getUint8(o + 8), lagen: dv.getUint8(o + 9), zaad: dv.getUint32(o + 10, true), bekroning: BEKRONING[dv.getUint8(o + 14)],
    deurAs: dv.getUint8(o + 15), buren: dv.getUint8(o + 16), luifel: !!(vl & 1), hoekL: !!(vl & 2), hoekR: !!(vl & 4), plek: dv.getUint16(o + 18, true),
  };
}
// matrix van een pand: oorsprong op de gevelhoek, x langs de gevel, z de diepte in (gevel.js-afspraak), draaiing om y
export function pandMatrix(THREE, r, m = new THREE.Matrix4()) {
  const c = Math.cos(r.ry), s = Math.sin(r.ry);
  // kolommen: x = (c, 0, s), y = (0, 1, 0), z = x × y = (-s, 0, c)
  return m.set(c, 0, -s, r.x, 0, 1, 0, 0, s, 0, c, r.z, 0, 0, 0, 1);
}

// ---- instance, 12 B: x, y, z Int16 (cm vanaf het chunkmidden) · draaiing Uint8 (1,4°) · schaal Uint8 (/100) ·
// kleur Uint8 · variant Uint8 · soort Uint16 ----
export const INSTANCE = 12;
export function schrijfInstance(dv, o, p, midden) {
  dv.setInt16(o, Math.round((p.x - midden[0]) * 100), true); dv.setInt16(o + 2, Math.round((p.y || 0) * 100), true);
  dv.setInt16(o + 4, Math.round((p.z - midden[1]) * 100), true);
  dv.setUint8(o + 6, Math.round((((p.r || 0) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) / (2 * Math.PI) * 256) & 255);
  dv.setUint8(o + 7, Math.round((p.s || 1) * 100)); dv.setUint8(o + 8, p.kleur || 0); dv.setUint8(o + 9, p.variant || 0);
  dv.setUint16(o + 10, p.soort, true);
}
export function leesInstance(dv, o, midden) {
  return { x: midden[0] + dv.getInt16(o, true) / 100, y: dv.getInt16(o + 2, true) / 100, z: midden[1] + dv.getInt16(o + 4, true) / 100,
    r: dv.getUint8(o + 6) / 256 * 2 * Math.PI, s: dv.getUint8(o + 7) / 100, kleur: dv.getUint8(o + 8), variant: dv.getUint8(o + 9), soort: dv.getUint16(o + 10, true) };
}
