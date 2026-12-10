// E2: de pijplijn van kaartbron naar chunks (scripts/stad2/bouw.js) in Node, zonder te schrijven.
// Toetst de eisen die geen browser nodig hebben (04 bouwvolgorde M2):
//   - kaartcontrole 0 fouten: knoophoek ≥ 60°, knoopafstand ≥ 12 m, elke knoop met 3+ armen een doorgaande weg of plein,
//     elke loopbare span bereikbaar vanaf de start, deuren op een loopbare plek met ruimte, buren nooit gelijk, doorvaart
//   - gatentest wegdek 0 (elke cel van 0,25 m in de ideale strook precies één driehoek, niets erbuiten)
//   - dwaalbots 0 fouten (hier 15 per chunk × 1.500 stappen; de volle 200 × 20.000 draait met `node scripts/stad2/bouw.js`)
//   - budgetten van bouw.js: LOD0 ≤ 25 k per vak, het formaat heen en terug, vloer en botsing doen wat ze moeten
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const WORTEL = path.join(__dirname, '..', '..');
const laad = rel => import(pathToFileURL(path.join(WORTEL, 'public', 'stad2', 'src', rel)).href);

test('stad2 E2: kaartbron → chunks zonder fouten', { timeout: 120000 }, async () => {
  const { bouw } = require('../../scripts/stad2/bouw.js');
  const r = await bouw({ schrijf: false, dwaalBots: 15, dwaalStappen: 1500 });
  const s = r.rapport.samenvatting;
  console.log('# stad2 E2 bouw ' + JSON.stringify({ ...s, panden: r.stats.panden, props: r.stats.props, ms: r.stats.ms, bytes: r.uitvoer.reduce((t, u) => t + u.data.length, 0) }));
  assert.deepStrictEqual(r.fouten, [], 'geen fouten in de bouw of de kaartcontrole');
  assert.ok(s.minKnoophoek >= 60, `knoophoek ${s.minKnoophoek}°`);
  assert.deepStrictEqual([s.gatentest.gaten, s.gatentest.dubbel, s.gatentest.buiten], [0, 0, 0], 'gatentest wegdek');
  assert.ok(s.gatentest.cellen > 500000, 'de gatentest telde echt iets');
  assert.strictEqual(s.bereik.los, 0, 'geen loopbare eilanden');
  assert.strictEqual(s.deuren.slecht, 0, 'elke deur bereikbaar');
  assert.strictEqual(s.dwaal.fouten, 0, `dwaalbots: ${JSON.stringify(s.dwaal.voorbeelden)}`);
  assert.ok(s.dwaal.stappen > 300000, 'de dwaalbots liepen echt');
  // 4 × 4 chunks met elk n, m, a; v voor de omgeving
  for (const soort of ['n', 'm', 'a']) assert.strictEqual(r.uitvoer.filter(u => u.pad.startsWith(soort + '/')).length, 16, `16 ${soort}-bestanden`);
  for (const [k, c] of Object.entries(r.stats.chunks)) assert.ok(Math.max(...c.lod0) <= 25000, `${k}: LOD0 ${Math.max(...c.lod0)} ≤ 25 k per vak`);
  assert.ok(r.stats.panden > 600, `${r.stats.panden} panden`);
});

test('stad2 E2: formaat, recept en instance heen en terug', async () => {
  const THREE = await import(pathToFileURL(path.join(WORTEL, 'public', 'stad2', 'vendor', 'three.module.min.js')).href);
  const F = await laad('wereld/formaat.js');
  const { GB, kleur } = await laad('bouw/gb.js');
  const g = new GB(); g.kist(10, 0, 20, 14, 3, 22, kleur('#806040'));
  const m = F.meshUitGB(g, [12, 0, 21], { prog: 'opaak' }), b = F.maakBundel(), meta = b.mesh(m);
  const bin = F.schrijf({ v: 2, soort: 'm', mesh: [meta] }, b.buffers);
  const { kop, buf } = F.lees(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength));
  const pos = buf[kop.mesh[0].attr[0]];
  for (let i = 0; i < g.nV * 3; i++) assert.ok(Math.abs(pos[i] / 32767 * F.SCHAAL + [12, 0, 21][i % 3] - g.P[i]) < 0.005, 'positie binnen 5 mm');
  const dv = new DataView(new ArrayBuffer(32)), rec = { x: 300.37, z: 410.91, ry: 2.2, b: 6.25, diep: 14.5, stijl: 0, lagen: 4, zaad: 123456789, bekroning: 'klok', luifel: true };
  F.schrijfRecept(dv, 0, rec, [320, 448]);
  const terug = F.leesRecept(dv, 0, [320, 448]);
  assert.ok(Math.abs(terug.x - rec.x) < 0.006 && Math.abs(terug.z - rec.z) < 0.006 && Math.abs(terug.ry - rec.ry) < 1e-3);
  assert.deepStrictEqual([terug.b, terug.diep, terug.lagen, terug.zaad, terug.bekroning, terug.luifel], [6.25, 14.5, 4, 123456789, 'klok', true]);
  const pm = F.pandMatrix(THREE, terug), v = new THREE.Vector3(1, 0, 0).applyMatrix4(pm);
  assert.ok(Math.abs(v.x - (terug.x + Math.cos(terug.ry))) < 1e-9 && Math.abs(v.z - (terug.z + Math.sin(terug.ry))) < 1e-9, 'x van het pand loopt langs de gevel');
});

test('stad2 E2: vloer met spans en botsen tegen chunkdata', async () => {
  const { maakVloer, BIT, sleutel } = await laad('wereld/vloer.js');
  const { maakBotsing } = await laad('wereld/botsing.js');
  // één chunk: overal water op −1,4 met een brugdek op +1,0 in de middelste strook, en een stoep links
  const N = 256, a = { cx: 0, cz: 0, x0: 0, z0: 0, cel: new Uint8Array(N * N), vloer: new Uint8Array(N * N), ruimte: new Uint8Array(N * N).fill(50), plafond: new Uint8Array(N * N).fill(255),
    vlakken: new Float32Array([0, 0, 0, -1.4, 0, 0, 0.12, 0, 0, 1.0, 0, 0]) };
  const extra = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = j * N + i;
    if (i < 40) { a.cel[c] = BIT.LOPEN | BIT.STOEP; a.vloer[c] = 2; } else { a.cel[c] = BIT.VAREN; a.vloer[c] = 1; if (j >= 100 && j < 116) { a.cel[c] |= BIT.MEER; extra.push(c); } }
  }
  Object.assign(a, { ecel: Uint16Array.from(extra), ebits: new Uint8Array(extra.length).fill(BIT.LOPEN), evloer: new Uint8Array(extra.length).fill(3), eruimte: new Uint8Array(extra.length).fill(20), eplafond: new Uint8Array(extra.length).fill(255),
    lijnen: new Float32Array([20, 0, 20, 128]), lijnY: new Int16Array([-100, 300]), cirkels: new Float32Array([5, 5, 0.3]), cirkelY: new Int16Array([-100, 600]) });
  const emL = Array.from({ length: 32 * 32 }, () => []);
  for (let j = 0; j < 32; j++) emL[j * 32 + 5].push(0);
  emL[1 * 32 + 1].push(1);
  a.emOff = new Uint32Array(32 * 32 + 1); let t = 0; emL.forEach((l, i) => { a.emOff[i] = t; t += l.length; }); a.emOff[1024] = t;
  a.emIdx = Uint16Array.from(emL.flat());
  const vloer = maakVloer(); vloer.zet(sleutel(0, 0), a);
  assert.strictEqual(+vloer.hoogte(10, 10, 0).toFixed(2), 0.12, 'stoep');
  assert.strictEqual(vloer.hoogte(60, 10, 0), null, 'water is niet loopbaar');
  assert.strictEqual(+vloer.hoogte(60, 54, 1).toFixed(2), 1, 'brugdek als extra span boven het water');
  assert.strictEqual(vloer.spans(60, 54).length, 2, 'twee spans boven elkaar');
  const bots = maakBotsing({ vloer }); bots.zetChunk(sleutel(0, 0), a);
  const ag = { x: 15, y: 0.12, z: 30, r: 0.28, h: 1.8, goedX: 15, goedZ: 30 };
  for (let i = 0; i < 100; i++) bots.beweeg(ag, 0.1, 0);
  assert.ok(ag.x <= 20 - 0.28 + 1e-6 && ag.x > 19, `stopt voor de lijn (${ag.x.toFixed(3)})`);
  const b2 = { x: 2, y: 0.12, z: 30, r: 0.28, h: 1.8, goedX: 2, goedZ: 30 };
  for (let i = 0; i < 100; i++) bots.beweeg(b2, 0, 0); assert.ok(b2.x === 2);
  // zonder vloer onder de voeten: niet het water in
  const bots2 = maakBotsing({ vloer }); const c3 = { x: 19.5, y: 0.12, z: 60, r: 0.28, h: 1.8 };
  for (let i = 0; i < 50; i++) bots2.beweeg(c3, 0.2, 0);
  assert.ok(c3.x < 20 + 0.01, `blijft op de stoep (${c3.x.toFixed(2)})`);
  assert.ok(bots.straal({ x: 15, y: 1.5, z: 30 }, { x: 25, y: 1.5, z: 30 }, 0.22) < 0.5, 'camerastraal stopt bij de lijn');
});
