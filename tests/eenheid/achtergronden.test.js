// M3-08: de acht achtergronden (gedeeld/data/achtergronden.js), ontwerp 06 §7, advies 06-karakter/09, FEITEN §8, D58, D59, D73.
// Draaien: node --test tests/eenheid/achtergronden.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../../gedeeld/data/achtergronden');
const E = require('../../gedeeld/regels/eenheden');
const K = require('../../gedeeld/regels/kans');
const P = require('../../gedeeld/persoon/persoon');
const C = require('../../gedeeld/persoon/catalogus');
const R = require('../../gedeeld/teksten/regels');

// FEITEN §8: acht namen in deze volgorde
const NAMEN = ['Zakkenroller', 'Bokser', 'Croupier', 'Koerier', 'Markthandelaar', 'Boekhouder', 'Barkeeper', 'Student'];

test('acht achtergronden zoals FEITEN §8 en het personagemodel', () => {
  assert.deepEqual(A.LIJST.map(a => a.naam), NAMEN);
  assert.deepEqual(A.IDS, P.ACHTERGRONDEN);
});

test('elk: minstens één voordeel en één nadeel, kans alleen op de eigen klussoort en binnen 0..4', () => {
  for (const a of A.LIJST) {
    const w = A.inWoorden(a.id);
    assert.ok(w.some(x => x.goed), a.id + ' voordeel');
    assert.ok(w.some(x => !x.goed), a.id + ' nadeel');
    for (const s of A.KLUSSOORTEN) {
      const f = A.fx(a.id, s);
      assert.ok(f.eff.kans >= K.G.ACHTERGROND[0] && f.eff.kans <= K.G.ACHTERGROND[1], `${a.id} ${s}`);
      assert.equal(f.eff.kans, a.soort[s] || 0);
    }
    assert.equal(A.fx(a.id, null).eff.kans, 0, 'zonder klussoort geen kans');
    // effecten blijven klein: hooguit wat advies 09 §3.3 per sleutel toelaat bovenop de kleding
    const MAX = { buit: 4, ink: 2, xp: 2.5, en: 1, cd: 15, vl: 15, heat: 15 };
    for (const k of Object.keys(a.fx)) assert.ok(Math.abs(a.fx[k]) <= MAX[k], `${a.id} ${k}`);
  }
  // geen achtergrond: alles 0
  for (const k of A.EFFECTEN) assert.equal(A.fx(null, 'straat').eff[k], 0);
});

test('balans: in de eigen stijl alle acht binnen 5% (1,96 tot 2,04% over 90 dagen), wie anders speelt haalt minder', () => {
  const eigen = A.LIJST.map(a => A.BALANS[a.id][A.STIJLEN_BALANS.indexOf(a.stijl)]);
  for (const v of eigen) assert.ok(v >= 1.96 && v <= 2.04, String(v));
  assert.ok(Math.max(...eigen) / Math.min(...eigen) <= 1.05);
  for (const a of A.LIJST) {
    const rij = A.BALANS[a.id], i = A.STIJLEN_BALANS.indexOf(a.stijl);
    rij.forEach((v, j) => { if (a.id !== 'student' && j !== i) assert.ok(v < rij[i], `${a.id} in ${A.STIJLEN_BALANS[j]}`); });
  }
  // Student is nergens de beste: in elke stijl is de eigen achtergrond minstens even goed
  A.STIJLEN_BALANS.forEach((s, j) => {
    const eig = A.LIJST.find(a => a.stijl === s);
    if (eig && eig.id !== 'student') assert.ok(A.BALANS[eig.id][j] >= A.BALANS.student[j] - 0.08, s);
  });
});

test('leden en gratis spelers: fx kent geen lidmaatschap', () => {
  assert.ok(!/tier|vip|\bhr\b|lid/i.test(A.fx.toString()));
  assert.equal(P.achtergrondFx, A.fx, 'staat op het model naast Persoon.fx');
});

test('Student als Peetvader: XP-voordeel wordt buit', () => {
  assert.equal(A.fx('student', 'straat', { rang: 18 }).eff.xp, 2.5);
  const pv = A.fx('student', 'straat', { rang: 19 }).eff;
  assert.equal(pv.buit, 4);
  assert.equal(pv.xp, 0);
});

test('wisselen: na de eerste klus, 72 uur gratis, daarna 1 × I(r) en eens per 30 dagen, werkt na 24 uur', () => {
  const nu = 1e12, U = 3600e3;
  assert.equal(A.wissel({ huidig: null, klussen: 0, nu }).reden, 'eerst_klus');
  assert.equal(A.wissel({ huidig: null, klussen: 1, nu }).gratis, true);
  assert.equal(A.wissel({ huidig: 'bokser', gratisTot: nu + U, nu }).gratis, true);
  const w = A.wissel({ huidig: 'bokser', gratisTot: nu - 1, rang: 8, nu });
  assert.equal(w.mag, true);
  assert.equal(w.prijs, Math.round(E.I(8) / 100) * 100);
  assert.equal(w.actiefNa, 24 * U);
  assert.equal(A.wissel({ huidig: 'bokser', gratisTot: 0, wisselVanaf: nu + U, rang: 8, nu }).reden, 'wacht');
  assert.equal(A.WISSEL.wachtMs, 30 * 24 * U);
});

test('startkleren bestaan in de catalogus; teksten door de tekstregels, zonder plaatsen', () => {
  for (const a of A.LIJST) {
    assert.equal(a.start.length, 4);
    for (const s of a.start) assert.ok(C.PER_ID[s] && C.PER_ID[s].pakket === 1, `${a.id}: ${s}`);
    for (const t of [a.tekst, a.goed, a.minder, a.speel].concat(A.inWoorden(a.id).map(x => x.tekst))) {
      assert.deepEqual(R.controleer(t).filter(x => x.soort === 'fout'), [], t);
      assert.ok(!/—|–| - /.test(t), 'geen gedachtestreepje: ' + t);
      assert.ok(!/Bijlmer|Rotterdam|Amsterdam|Utrecht|Pijp|Westland|Dam\b|casino/i.test(t), 'geen plaats of casino: ' + t);
    }
  }
});
