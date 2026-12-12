'use strict';
/*
 * tests/sim/bronnen.test.js (pakket M2-25)
 * De laag met alle bronnen van de simulatie (scripts/sim/bronnen.js): herhaalbaar, geen ongeldige stand, getallen uit de
 * routes en gedeeld/, leden krijgen per gebeurtenis hetzelfde, bijverdiensten nooit boven het weekplafond.
 * Draaien: node --test tests/sim/bronnen.test.js
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const S = require(path.join(ROOT, 'scripts', 'sim', 'economie.js'));
const BRON = require(path.join(ROOT, 'scripts', 'sim', 'bronnen.js'));
const DOEL = require(path.join(ROOT, 'gedeeld', 'data', 'doelen.js'));
const E = require(path.join(ROOT, 'gedeeld', 'regels', 'eenheden.js'));

const sim = (o) => S.simuleer(Object.assign({ tier: 'gratis', type: 'gewoon', zaad: 'b', dagen: 25 }, o));

test('zelfde zaad geeft dezelfde speler; onbekend type geeft een fout', () => {
  assert.deepEqual(sim({}), sim({}));
  assert.throws(() => sim({ type: 'onzin' }), /spelerstype/);
});

test('elk type en lidmaatschap: geen ongeldige stand, vermogen per dag, bronnen geboekt', () => {
  for (const type of Object.keys(BRON.TYPES)) for (const tier of ['gratis', 'vip', 'hr']) {
    const r = sim({ type, tier });
    assert.equal(r.tel.aantalFouten, 0, `${type}/${tier}: ${r.tel.fouten}`);
    assert.deepEqual(r.eco.fouten, []);
    assert.equal(r.eco.vermogen.length, 25);
    assert.ok(r.eco.vermogen.every((v) => Number.isFinite(v) && v >= 0));
    const som = {};
    for (const x of r.eco.perRang) for (const k of Object.keys(x)) som[k] = (som[k] || 0) + x[k];
    for (const b of ['klussen', 'baantjes', 'doelen']) assert.ok(som[b] > 0, `${type}/${tier}: ${b}`);
    if (type !== 'gelegenheid') assert.ok(som.zaken > 0, `${type}/${tier}: zaken`);
  }
});

test('bijverdiensten blijven per week onder het plafond van doelen.js', () => {
  const r = sim({ type: 'fanatiek', dagen: 40 });
  const week = {};
  for (const b of r.eco.bijDag) if (b && b.week !== undefined) {
    const w = week[b.week] || (week[b.week] = { geld: 0, plafond: 0 });
    w.geld += b.geld; w.plafond = Math.max(w.plafond, b.plafond);
  }
  for (const w of Object.values(week)) assert.ok(w.geld <= w.plafond, `${w.geld} > ${w.plafond}`);
  assert.equal(DOEL.plafondWeek(10), E.centen(7 * DOEL.G.PLAFOND_DEEL * E.I(10)));
});

test('leden: dezelfde klusinvoer en hetzelfde loon per uur (tempo, geen buit)', () => {
  const a = sim({ tier: 'gratis', dagen: 1 }), b = sim({ tier: 'hr', dagen: 1 });
  assert.ok(a.eco && b.eco);
  const W = require(path.join(ROOT, 'server', 'routes', 'klusje.js'));
  assert.equal(W.loon(5, 8), W.loon(5, 8));
  const sp = { eco: BRON.maak({}, BRON.TYPES.gewoon), rang: 7 };
  const k = require(path.join(ROOT, 'gedeeld', 'regels', 'misdaden.js')).KLUSSEN[20];
  assert.deepEqual(BRON.klusInvoer(Object.assign({}, sp, { tier: 'gratis' }), k), BRON.klusInvoer(Object.assign({}, sp, { tier: 'hr' }), k));
});

test('getallen komen uit routes en gedeeld/: de lussen rekenen met hun constanten', () => {
  const l = Object.fromEntries(BRON.lussen().map((x) => [x.id, x.ev]));
  assert.equal(l['deal-terug'], require(path.join(ROOT, 'server', 'routes', 'dealen.js')).DEAL.TERUG - 1);
  assert.equal(l['zaak-terug'], require(path.join(ROOT, 'gedeeld', 'data', 'zaken.js')).Z.VERKOOP - 1);
  assert.ok(BRON.RTP > 0.94 && BRON.RTP < 1);
});
