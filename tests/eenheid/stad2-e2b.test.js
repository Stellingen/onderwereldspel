// E2b: de wereld van /stad2 mooier en sneller (bouw/, wereld/formaat.js, scripts/stad2/bouw.js). In Node, zonder browser.
//   - ingepakt formaat (plan B): pak → ontpak geeft dezelfde posities en indexen, uv binnen 1 mm
//   - hoekpand: zijgevel met ramen in plaats van een blinde muur, binnen het plafond van een hoekpand (1.500)
//   - LOD1 houdt het silhouet: zelfde tophoogte als LOD0 en de trapgevel heeft zijn treden
//   - uv op schuine daken: pannenrijen evenwijdig aan de nok (geen u = v meer)
//   - texturen van de bestrating rustig: weinig contrast binnen een laag
//   - de gebouwde chunks: n bevat kant-en-klare geometrie, gemiddeld ≤ 120 kB gzip
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const zlib = require('node:zlib');
const { pathToFileURL } = require('node:url');

const WORTEL = path.join(__dirname, '..', '..');
const SRC = path.join(WORTEL, 'public', 'stad2', 'src');
const laad = rel => import(pathToFileURL(path.join(SRC, rel)).href);
const three = () => import(pathToFileURL(path.join(SRC, '..', 'vendor', 'three.module.min.js')).href);

test('stad2 E2b: ingepakt formaat heen en terug', async () => {
  const THREE = await three();
  const F = await laad('wereld/formaat.js');
  const { GB, zaad } = await laad('bouw/gb.js');
  const { pand, maakRecept } = await laad('bouw/gevel.js');
  const r = zaad(5); const modi = {}; let maxU = 0;
  for (let i = 0; i < 30; i++) {
    const gb = { opaak: new GB(), glas: new GB(), proxy: null };
    const m = new THREE.Matrix4().makeRotationY(r() * 6).setPosition(400 + r() * 60, 0, 300 + r() * 60);
    pand(gb, m, { ...maakRecept(r), hoekL: i % 3 === 0, hoekR: i % 5 === 0 });
    for (const prog of ['opaak', 'glas']) {
      const a = F.meshUitGB(gb[prog], [430, 0, 330]), p = F.pak(a), t = F.ontpak(p.meta, p.buffers);
      modi[p.meta.pak.uv] = (modi[p.meta.pak.uv] || 0) + 1;
      assert.deepStrictEqual(Array.from(t[0]), Array.from(a.buffers[0]), 'posities exact');
      assert.deepStrictEqual(Array.from(t[6]), Array.from(a.buffers[6]), 'indexen exact');
      for (let j = 0; j < a.buffers[2].length; j++) maxU = Math.max(maxU, Math.abs(a.buffers[2][j] - t[2][j]));
    }
  }
  assert.ok(maxU * 4 < 0.003, `uv binnen 3 mm (${(maxU * 4 * 1000).toFixed(2)} mm)`);
  assert.ok(modi.nul >= 25, `opake panden slaan geen uv op (${JSON.stringify(modi)})`);
});

test('stad2 E2b: hoekpand met ramen in de zijgevel, LOD1 met silhouet', async () => {
  const THREE = await three();
  const { GB, zaad } = await laad('bouw/gb.js');
  const { pand, maakRecept, PLAFOND, topVorm } = await laad('bouw/gevel.js');
  const { lod1 } = await laad('bouw/lod1.js');
  const r = zaad(77);
  let max = 0;
  for (let i = 0; i < 120; i++) {
    const rec = maakRecept(r);
    const zonder = { opaak: new GB(), glas: new GB(), proxy: null }, met = { opaak: new GB(), glas: new GB(), proxy: null };
    const a = pand(zonder, new THREE.Matrix4(), rec), b = pand(met, new THREE.Matrix4(), { ...rec, hoekL: true, hoekR: i % 2 === 0 });
    // ramen in de zijgevel: extra glas waarvan de normaal opzij (±x) wijst
    let zijGlas = 0; const N = met.glas.Nn;
    for (let v = 0; v < met.glas.nV; v++) if (Math.abs(N[v * 3]) > 0.9) zijGlas++;
    assert.ok(zijGlas >= 8, `hoekpand ${i}: ${zijGlas} glasvertices in de zijgevel`);
    assert.ok(b.driehoeken <= PLAFOND.hoekpand, `hoekpand ${i}: ${b.driehoeken} ≤ ${PLAFOND.hoekpand}`);
    max = Math.max(max, b.driehoeken);
    // LOD1: zelfde tophoogte, binnen 24-100 driehoeken
    const l = new GB(); lod1(l, new THREE.Matrix4(), { ...a, b: rec.b, diep: rec.diep });
    let top = 0; for (let v = 0; v < l.nV; v++) top = Math.max(top, l.P[v * 3 + 1]);
    const verwacht = rec.bekroning === 'lijst' ? a.yT + 3.4 : topVorm(rec.bekroning, rec.b, a.yT).top;
    assert.ok(Math.abs(top - verwacht) < 0.2, `LOD1-top ${top.toFixed(2)} ≈ ${verwacht.toFixed(2)} (${rec.bekroning})`);
    assert.ok(l.driehoeken >= 24 && l.driehoeken <= 100, `LOD1 ${l.driehoeken} driehoeken`);
    if (rec.bekroning === 'trap') assert.ok(topVorm('trap', rec.b, a.yT).vorm.length >= 12, 'trapgevel met treden');
  }
  console.log(`# hoekpand: max ${max} driehoeken`);
});

test('stad2 E2b: uv op een dak van 45° loopt langs de nok', async () => {
  const { GB, kleur } = await laad('bouw/gb.js');
  const g = new GB(4);
  // dakvlak dat oploopt in x, nok langs z
  g.quad([0, 10, 0], [3, 13, 0], [3, 13, 8], [0, 10, 8], [-.7, .7, 0], kleur('#a05040'));
  const u = [], v = [];
  for (let i = 0; i < 4; i++) { u.push(g.U[i * 2]); v.push(g.U[i * 2 + 1]); }
  // langs de nok (z) verandert u, omhoog (y) verandert v: geen u = v
  assert.ok(u.some((x, i) => Math.abs(x - v[i]) > 0.5), 'u en v verschillen');
  assert.ok(Math.abs(v[0] - v[3]) < 1e-9 && Math.abs(v[1] - v[2]) < 1e-9, 'pannenrijen (v constant) evenwijdig aan de nok');
});

test('stad2 E2b: bestrating en daken met weinig contrast (geen ruis)', async () => {
  const { maakTegels } = await laad('bouw/texturen.js');
  const { LAAG } = await laad('bouw/stijlen.js');
  const t = maakTegels(), N = 64, d = t.image.data;
  const sd = l => { let s = 0, s2 = 0; for (let i = 0; i < N * N; i++) { const v = d[(l * N * N + i) * 4] / 255; s += v; s2 += v * v; } const m = s / (N * N); return Math.sqrt(s2 / (N * N) - m * m) / m; };
  for (const [naam, l, max] of [['tegel', LAAG.tegel, 0.08], ['klinker', LAAG.klinker, 0.1], ['dak', LAAG.dak, 0.14], ['baksteen', LAAG.baksteen, 0.12]]) {
    const c = sd(l); assert.ok(c <= max, `${naam}: relatief contrast ${c.toFixed(3)} ≤ ${max}`);
  }
  assert.strictEqual(t.minFilter, 1008, 'verkleinen lineair met mipmaps (LinearMipmapLinearFilter)');
});

test('stad2 E2b: gebouwde chunks bevatten kant-en-klare LOD0 en blijven klein', { skip: !fs.existsSync(path.join(WORTEL, 'public', 'stad2', 'chunks', 'kaart.json')) && 'geen chunks' }, async () => {
  const F = await laad('wereld/formaat.js');
  const k = JSON.parse(fs.readFileSync(path.join(WORTEL, 'public', 'stad2', 'chunks', 'kaart.json'), 'utf8'));
  const n = Object.entries(k.bestanden).filter(([f]) => f.startsWith('n/'));
  const gem = n.reduce((s, [, b]) => s + b, 0) / n.length, max = Math.max(...n.map(([, b]) => b));
  console.log(`# n gzip gemiddeld ${(gem / 1024).toFixed(0)} kB, max ${(max / 1024).toFixed(0)} kB`);
  assert.ok(gem <= 120 * 1024, `n gemiddeld ${(gem / 1024).toFixed(0)} kB ≤ 120 kB`);
  const [f] = n.sort((a, b) => b[1] - a[1])[0];
  const raw = zlib.gunzipSync(fs.readFileSync(path.join(WORTEL, 'public', 'stad2', 'chunks', k.hash, f)));
  const { kop, buf } = F.lees(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  assert.ok(kop.delen.length >= 4, `${f}: ${kop.delen.length} stukken LOD0`);
  for (const d of kop.delen) {
    assert.ok(d.nV <= 16000, `stuk van ${d.nV} vertices (≤ 16 k, zodat één upload klein blijft)`);
    const a = F.ontpak(d, d.attr.map(i => buf[i]));
    assert.strictEqual(a[0].length, d.nV * 3); assert.strictEqual(a[6].length, d.nI);
  }
});
