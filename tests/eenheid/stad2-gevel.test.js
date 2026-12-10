// E1: de bouwdoos voor het Amsterdamse grachtenpand (public/stad2/src/bouw/gevel.js) houdt zich aan de plafonds
// per module uit 04 §5.8 (raam ≤ 30 driehoeken, voordeur ≤ 28, kroonlijst ≤ 34, gevels 165/96/98, dakkapel ≤ 40,
// pand ≤ 1.190, gemiddeld ±750) en bouwt elke keer hetzelfde uit hetzelfde zaad. Draait in Node: één grammatica.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const SRC = path.join(__dirname, '..', '..', 'public', 'stad2', 'src');
const laad = rel => import(pathToFileURL(path.join(SRC, rel)).href);

test('stad2 E1: grachtenpanden blijven binnen de plafonds per module', async () => {
  const THREE = await import(pathToFileURL(path.join(SRC, '..', 'vendor', 'three.module.min.js')).href);
  const { GB, zaad } = await laad('bouw/gb.js');
  const { pand, maakRecept, telling, PLAFOND } = await laad('bouw/gevel.js');
  const r = zaad(2026);
  telling.aan = true; telling.modules.length = 0;
  const totalen = [], perStijl = {};
  for (let i = 0; i < 300; i++) {
    const gb = { opaak: new GB(), glas: new GB(), proxy: new GB() };
    const recept = maakRecept(r, undefined, { luifel: i % 7 === 3 });
    const m = new THREE.Matrix4().makeTranslation(i * 8, 0, 0);
    const uit = pand(gb, m, recept);
    totalen.push(uit.driehoeken);
    perStijl[recept.bekroning] = (perStijl[recept.bekroning] || 0) + 1;
    assert.ok(uit.driehoeken <= PLAFOND.pand, `pand ${i} heeft ${uit.driehoeken} driehoeken (plafond ${PLAFOND.pand})`);
    assert.ok(uit.proxy >= 12 && uit.proxy <= 75, `LOD1-proxy ${uit.proxy} driehoeken (24-75 verwacht)`);
    assert.strictEqual(uit.deuren.length, 1);
    assert.ok(uit.hoogte > recept.lagen * 3, 'hoogte past bij het aantal lagen');
  }
  telling.aan = false;
  const max = {};
  for (const m of telling.modules) max[m.naam] = Math.max(max[m.naam] || 0, m.driehoeken);
  for (const [naam, n] of Object.entries(max)) assert.ok(n <= PLAFOND[naam], `${naam}: ${n} driehoeken, plafond ${PLAFOND[naam]}`);
  for (const s of ['lijst', 'hals', 'klok', 'trap']) assert.ok(perStijl[s] > 20, `stijl ${s} komt voor (${perStijl[s]})`);
  const gem = totalen.reduce((a, b) => a + b, 0) / totalen.length;
  assert.ok(gem > 400 && gem < 1000, `gemiddeld ${gem.toFixed(0)} driehoeken per pand (±750)`);
  console.log(`# grachtenpand: gemiddeld ${gem.toFixed(0)}, max ${Math.max(...totalen)} driehoeken; modules max ${JSON.stringify(max)}`);
});

test('stad2 E1: zelfde zaad, zelfde pand', async () => {
  const THREE = await import(pathToFileURL(path.join(SRC, '..', 'vendor', 'three.module.min.js')).href);
  const { GB, zaad } = await laad('bouw/gb.js');
  const { pand, maakRecept } = await laad('bouw/gevel.js');
  const bouw = () => { const gb = { opaak: new GB(), glas: new GB(), proxy: new GB() }; pand(gb, new THREE.Matrix4(), maakRecept(zaad(99))); return gb.opaak.p.concat(gb.glas.p); };
  assert.deepStrictEqual(bouw(), bouw());
});
