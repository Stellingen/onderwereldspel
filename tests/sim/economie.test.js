'use strict';
/*
 * tests/sim/economie.test.js (pakket M1-04)
 * Het rekenmodel van de simulatie: herhaalbaar op een vast zaad, energie en pot exact, de grens met gedeeld/regels,
 * en lidmaatschap verandert aan één klus alleen het geld (× de lijn, 19 dec).
 * Draaien: node --test tests/sim/economie.test.js
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const S = require(path.join(ROOT, 'scripts', 'sim', 'economie.js'));
const LID = require(path.join(ROOT, 'gedeeld', 'regels', 'lid.js'));
const R = require(path.join(ROOT, 'gedeeld', 'regels', 'rangen.js'));
const E = require(path.join(ROOT, 'gedeeld', 'regels', 'eenheden.js'));
const T = require(path.join(ROOT, 'gedeeld', 'regels', 'tijden.js'));
const M = require(path.join(ROOT, 'gedeeld', 'regels', 'misdaden.js'));
const I = S._intern;

const UUR = 3600, DAG = 86400;
const basis = { tier: 'gratis', ritme: 'vast5', spel: 'mens', zaad: 'test', dagen: 6 };

test('zelfde zaad geeft precies dezelfde speler; ander zaad een andere', () => {
  const a = S.simuleer(basis), b = S.simuleer(basis), c = S.simuleer(Object.assign({}, basis, { zaad: 'ander' }));
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.tel, c.tel);
});

test('toevalsgenerator is herhaalbaar en ligt in [0, 1)', () => {
  const r1 = S.maakRng('x'), r2 = S.maakRng('x');
  for (let i = 0; i < 2000; i++) { const u = r1(); assert.equal(u, r2()); assert.ok(u >= 0 && u < 1); }
});

test('energie vult met LID.energiePerUur tot de tank, de rest gaat in de pot tot één tank', () => {
  for (const tier of LID.tiers) {
    const sp = I.nieuweSpeler(Object.assign({}, basis, { tier }));
    sp.t = 2 * DAG; sp.e = 0; sp.pot = 0;          // na de beginnersdag
    const tank = I.tank(sp);
    assert.equal(tank, LID.basistank[tier]);       // rang 0, geen Conditie
    I.naar(sp, sp.t + 2 * UUR);
    assert.ok(Math.abs(sp.e - 2 * LID.energiePerUur[tier]) < 1e-9);
    I.naar(sp, sp.t + 2 * UUR);                    // 4 uur: tank vol (3 uur), 1 uur in de pot
    assert.equal(sp.e, tank);
    assert.ok(Math.abs(sp.pot - LID.energiePerUur[tier]) < 1e-9);
    I.naar(sp, sp.t + 10 * UUR);
    assert.equal(sp.pot, I.potMax(sp));
    assert.equal(I.potMax(sp), tank * S.BUITEN_REGELS.pot.tanks);
  }
});

test('beginnersdag vult 3 keer zo snel, de cel half zo snel (TIMERS.energie)', () => {
  const sp = I.nieuweSpeler(basis);
  sp.e = 0;
  I.naar(sp, 600);
  assert.ok(Math.abs(sp.e - 10 * T.TIMERS.energie.beginnersdag) < 1e-9);
  const sp2 = I.nieuweSpeler(basis);
  sp2.t = 2 * DAG; sp2.e = 0; sp2.celTot = sp2.t + 600;
  I.naar(sp2, sp2.t + 1200);
  assert.ok(Math.abs(sp2.e - (10 * T.TIMERS.energie.cel + 10)) < 1e-9);
});

test('tank groeit met rang en Conditie (achter de grens); zonder het blok alleen de basistank', () => {
  const sp = I.nieuweSpeler(basis);
  sp.rang = 19; sp.niveau.conditie = 25;
  const G = S.BUITEN_REGELS.tank;
  assert.equal(I.tank(sp), LID.basistank.gratis + G.perRangMax * G.perRang + 25 * G.perConditie);
  const kaal = I.nieuweSpeler(Object.assign({}, basis, { alleenRegels: true }));
  kaal.rang = 19; kaal.niveau.conditie = 25;
  assert.equal(I.tank(kaal), LID.basistank.gratis);
  assert.equal(I.potMax(kaal), 0);
});

test('XP buiten klussen volgt de daggrens van rangen.js', () => {
  const sp = I.nieuweSpeler(basis);
  sp.t = 2 * DAG;
  const grens = R.xpGrensDag(0);
  I.geefBuiten(sp, grens * 2);
  assert.ok(Math.abs(sp.xp - (grens + grens * 0.25)) < 1e-9);
});

test('alleen gedeeld/regels: geen training, opkikkers of XP buiten klussen', () => {
  const r = S.simuleer(Object.assign({}, basis, { alleenRegels: true, dagen: 4 }));
  assert.equal(r.tel.trainingNiveaus, 0);
  assert.equal(r.tel.energieOpk, 0);
  assert.equal(r.tel.xpBuiten, 0);
  assert.ok(r.tel.klussen > 0);
});

test('lidmaatschap verandert aan één klus alleen het geld (× de lijn): elke klus levert een lid meer op', () => {
  const uit = {};
  for (const tier of LID.tiers) {
    const sp = I.nieuweSpeler(Object.assign({}, basis, { tier, zaad: 'klus' }));
    sp.t = 3 * DAG; sp.xp = R.RANGEN[8].xp; sp.rang = 8; sp.stap = 1; sp.geld = 1e9; sp.e = 100; sp.klusNr = 50;
    uit[tier] = Object.fromEntries(I.lijstBij(sp).map((x) => [x.klus.id, x.waarde]));
  }
  // de waarde is netto: buit × de lijn min inleg of steekpenning (die groeien niet mee), dus de volgorde kan schuiven
  for (const tier of ['vip', 'hr']) {
    assert.deepEqual(Object.keys(uit[tier]).sort(), Object.keys(uit.gratis).sort());
    for (const [id, v] of Object.entries(uit[tier])) assert.ok(v > uit.gratis[id] || uit.gratis[id] <= 0, `${tier} ${id}`);
  }
});

test('opkikkers: hooguit het deel van het dagmaximum, nooit boven 180 per dag', () => {
  const r = S.simuleer(Object.assign({}, basis, { dagen: 20 }));
  const B = S.BUITEN_REGELS.opkikkers;
  const perDagMax = B.soorten.reduce((s, o) => s + o.en * o.perDag, 0) * S.RITMES.vast5.opkikkers;
  assert.ok(r.tel.energieOpk <= 21 * Math.min(B.dagMax, perDagMax) + 1e-9, `opkikkers ${r.tel.energieOpk}`);
  assert.ok(r.tel.opkikkers > 0);
});

test('invarianten: elke stijl en elk lidmaatschap houdt geld ≥ 0 en geen NaN', () => {
  for (const spel of Object.keys(S.SPELERS)) for (const tier of LID.tiers) {
    const r = S.simuleer(Object.assign({}, basis, { spel, tier, dagen: 8 }));
    assert.equal(r.tel.aantalFouten, 0, `${spel}/${tier}: ${r.tel.fouten.join('; ')}`);
    assert.ok(Number.isFinite(r.xp) && r.geld >= 0);
  }
});

test('eerste uur: rang 1 vóór de eerste lege tank', () => {
  const r = S.simuleer(Object.assign({}, basis, { dagen: 1 }));
  assert.ok(r.rangT[1] !== null && r.eersteLeeg !== null);
  assert.ok(r.rangT[1] <= r.eersteLeeg, `rang 1 na ${r.rangT[1]} s, tank leeg na ${r.eersteLeeg} s`);
});

test('beste klus en verwachte opbrengst rekenen met kans.js en misdaden.js', () => {
  const b = S.besteKlus(0, 1, M.F.S_IJK, false, true);
  assert.equal(b.klus.rang, 0);
  // op het ijkpunt levert elke klus W(r) × soort.buit per energiepunt (misdaden.js ijkt zo)
  for (const k of M.KLUSSEN) {
    const v = S.verwachtNetto({ klus: k, rang: k.rang, stap: 1, s: M.F.S_IJK, klusNr: Infinity }) / k.en;
    const doel = E.W(k.rang) * M.SOORTEN[k.soort].buit;
    assert.ok(Math.abs(v / doel - 1) < 0.05, `${k.id}: ${(v / doel).toFixed(3)}`);
  }
});

test('grens: wat in BUITEN_REGELS staat, staat nog niet in gedeeld/regels', (t) => {
  const regels = fs.readdirSync(path.join(ROOT, 'gedeeld', 'regels')).map((f) => require(path.join(ROOT, 'gedeeld', 'regels', f)));
  const namen = ['opkikkers', 'vakmanschap', 'xpBuiten', 'pot', 'trainingPrijs'];
  for (const n of namen) for (const m of regels) assert.ok(!(m && Object.prototype.hasOwnProperty.call(m, n)), `${n} staat nu in gedeeld/regels: lees het daar`);
  if (fs.existsSync(path.join(ROOT, 'gedeeld', 'bronnen.js'))) {
    t.diagnostic('gedeeld/bronnen.js bestaat: neem tank, pot en opkikkers daaruit over en haal ze uit BUITEN_REGELS');
  }
});
