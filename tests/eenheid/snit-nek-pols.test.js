// M3-K deel B: snitfamilie nek-pols (ontwerp 06 v2 §2.1; STIJL.md §1). Draaien: node --test tests/eenheid/snit-nek-pols.test.js
// Elk stuk en elke kleurvariant uit de catalogus in deze familie tekent in voor, zij en achter zonder fout op alle figuren en
// lichaamsbouwen, met geldige paden en een z uit de tabel; ook via het register (zonder kader) en binnen een tijdsbudget.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const W = path.join(__dirname, '..', '..');
const M = require(path.join(W, 'gedeeld', 'persoon', 'persoon.js'));
const C = require(path.join(W, 'gedeeld', 'persoon', 'catalogus.js'));
const L = require(path.join(W, 'public', 'klik', 'src', 'persoon', 'persoon-lijst.js'));
const GZ = require(path.join(W, 'public', 'klik', 'src', 'persoon', 'gezicht.js'));
const Snit = require(path.join(W, 'public', 'klik', 'src', 'persoon', 'snit', 'register.js'));
const F = require(path.join(W, 'public', 'klik', 'src', 'persoon', 'snit', 'nek-pols.js'));

const PLEKKEN = ['nek', 'pols'];
const KANTEN = ['voor', 'zij', 'achter'];
const STUKKEN = C.STUKKEN.filter((s) => PLEKKEN.includes(s.plek));
// Twaalf vaste personen: drie figuren × vier bouwen, wisselende lengte, houding en kapsel.
const KAPSELS = Object.keys(M.KAPSELS).filter((k) => M.KAPSELS[k].pakket <= M.PAKKET);
const PERSONEN = [];
for (const [i, figuur] of ['m', 'v', 'n'].entries()) for (const [j, bouw] of ['smal', 'gemiddeld', 'stevig', 'breed'].entries()) {
  const p = JSON.parse(JSON.stringify(M.VOORBEELDEN[(i * 4 + j) % M.VOORBEELDEN.length]));
  p.lijf = Object.assign(p.lijf, { figuur, bouw, lengte: (i + j) % 5, houding: ['los', 'recht', 'breed'][j % 3] });
  p.haar.kapsel = KAPSELS[(i * 7 + j * 3) % KAPSELS.length];
  p.haar.textuur = M.KAPSELS[p.haar.kapsel].texturen[0];
  p.haar.hoofdbedekking = null;
  PERSONEN.push(M.schoon(p));
}
const KADERS = new Map();
function kader(i, kant) {
  const s = i + kant;
  if (!KADERS.has(s)) {
    const spec = M.spec(PERSONEN[i], {}), k = L.kader(spec, { kant });
    KADERS.set(s, { spec, k, G: kant === 'voor' ? GZ.geo(k, spec) : null, huid: L.tonenHuid(spec.huid) });
  }
  return KADERS.get(s);
}
const SLECHT = /NaN|undefined|Infinity/;
function controleer(items, waar) {
  for (const it of items) {
    assert.ok(Number.isFinite(it.z), `${waar}: laag ${it.laag} zonder z`);
    if (it.d != null) assert.ok(!SLECHT.test(it.d) && it.d.length > 4, `${waar}: ongeldig pad in ${it.laag}`);
    if (it.in) for (const x of it.in) assert.ok(!x.d || !SLECHT.test(x.d), `${waar}: ongeldig detail in ${it.laag}`);
    if (it.k) assert.match(it.k.b, /^#[0-9a-f]{6}$/i, `${waar}: kleur`);
  }
}
function stukVan(s, v) { return M.stukken(PERSONEN[0], { [s.plek]: { id: s.id, variant: v.id } }, {})[0]; }

test('nek-pols: de catalogus heeft stukken in deze familie en elke snit is bekend', () => {
  assert.ok(STUKKEN.length > 0);
  for (const s of STUKKEN) assert.ok(F.snitten.includes(s.snit) || s.snit === 'hoofddoek', `snit ${s.snit} (${s.id}) ontbreekt`);
  for (const s of new Set(STUKKEN.map((x) => x.snit))) if (s !== 'hoofddoek') assert.equal(Snit.familie(s), 'nek-pols', `register kent ${s}`);
});

test('nek-pols: elk stuk en elke variant, voor zij en achter, op alle figuren en bouwen, zonder fout', () => {
  let n = 0, leeg = 0;
  for (const s of STUKKEN) for (const v of s.varianten) {
    const st = stukVan(s, v);
    assert.ok(st, `${s.id}/${v.id} komt niet uit Persoon.stukken`);
    for (let i = 0; i < PERSONEN.length; i++) for (const kant of KANTEN) for (const lod of [0, 2]) {
      const { spec, k, G, huid } = kader(i, kant);
      const V = { kant, lod, lodG: lod, items: [] };
      const uit = F.teken(V, k, st, { kant, spec, G, huid });
      controleer(V.items, `${s.id}/${v.id} ${kant} persoon ${i}`);
      if (!V.items.length) leeg++;
      if (kant === 'voor' && i === 0 && lod === 2 && s.snit !== 'hoofddoek') assert.ok(V.items.length > 0, `${s.id} tekent niets van voren`);
      if (uit && uit.verbergt) assert.ok(Array.isArray(uit.verbergt));
      n++;
    }
  }
  assert.ok(n > 0 && leeg < n, `${n} tekeningen, ${leeg} leeg`);
});

test('nek-pols: via het register met alleen de registerankers (zonder kader) tekent ook', () => {
  for (const s of STUKKEN) {
    const st = stukVan(s, s.varianten[0]);
    for (const kant of KANTEN) {
      const { spec, k, huid } = kader(3, kant);
      const V = { kant, lod: 1, lodG: 1, items: [] };
      Snit.teken(V, Snit.ankers(k, kant), st, { kant, huid, spec });
      controleer(V.items, `register ${s.id} ${kant}`);
    }
  }
});

test('nek-pols: geen kruis of ander religieus teken; een hanger is een rond plaatje', () => {
  assert.equal(F.KETTING.kruisje.hanger, 'plaatje');
  for (const [id, kt] of Object.entries(F.KETTING)) assert.ok(!kt.hanger || ['plaatje', 'penning', 'medaillon', 'naam', 'iced'].includes(kt.hanger), id);
});

test('nek-pols: tekenen blijft snel (gemiddeld per stuk en aanzicht ≤ 3 ms: 12 plekken binnen een kwart van de pop-grens van 120 ms, FEITEN §11.4)', () => {
  const lijst = STUKKEN.map((s) => stukVan(s, s.varianten[0]));
  const { spec, k, G, huid } = kader(1, 'voor');
  for (const st of lijst) F.teken({ kant: 'voor', lod: 2, lodG: 2, items: [] }, k, st, { kant: 'voor', spec, G, huid });   // opwarmen
  const t0 = process.hrtime.bigint();
  let n = 0;
  for (let r = 0; r < 5; r++) for (const st of lijst) { F.teken({ kant: 'voor', lod: 2, lodG: 2, items: [] }, k, st, { kant: 'voor', spec, G, huid }); n++; }
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 / n;
  assert.ok(ms <= 3, `gemiddeld ${ms.toFixed(3)} ms per stuk (traag?)`);
});
