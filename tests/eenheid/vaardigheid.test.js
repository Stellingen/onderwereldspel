'use strict';
// Training, vakmanschap en de regels bij vier sterren en de FIOD (gedeeld/regels/vaardigheid.js en justitie.js), en de
// pot Uitgerust en de opkikkers (gedeeld/bronnen.js). Getallen uit ontwerp 01 §4.1 tot §4.3, §7.1, §7.5 en FEITEN §3.1.

const test = require('node:test');
const assert = require('node:assert/strict');
const V = require('../../gedeeld/regels/vaardigheid');
const J = require('../../gedeeld/regels/justitie');
const E = require('../../gedeeld/regels/eenheden');
const LID = require('../../gedeeld/regels/lid');
const BR = require('../../gedeeld/bronnen');

const dicht = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} is geen ${b}`);

test('vakmanschap: sterren bij 5 / 20 / 50 / 120 / 250 geslaagde pogingen', () => {
  assert.deepEqual(V.VAK.DREMPELS, [5, 20, 50, 120, 250]);
  assert.deepEqual([0, 4, 5, 19, 20, 49, 50, 119, 120, 249, 250, 9999].map(V.vakSterren), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
});

test('training: acht vaardigheden, +0,4 kans per level op de juiste soorten, hooguit 10 per vaardigheid', () => {
  assert.deepEqual(V.VAARDIGHEDEN, ['conditie', 'kracht', 'behendigheid', 'techniek', 'charisma', 'rijden', 'schieten', 'handel']);
  // de sleutels die de klusroute leest
  for (const v of ['kracht', 'behendigheid', 'techniek', 'charisma', 'rijden', 'schieten']) assert.ok(V.isVaardigheid(v), v);
  assert.equal(V.TRAINING.KANS_PER_NIVEAU, 0.4);
  assert.deepEqual(V.TRAINING.SOORT, {
    straat: ['behendigheid'], kraak: ['behendigheid', 'techniek'], geweld: ['kracht', 'schieten'],
    fraude: ['techniek'], invloed: ['charisma'], smokkel: ['rijden']
  });
  dicht(V.kans('kraak', { behendigheid: 5, techniek: 2 }), 2.8);
  dicht(V.kans('geweld', s => (s === 'kracht' ? 25 : 0)), 10);
  dicht(V.kans('straat', { behendigheid: 99 }), 10);
  assert.equal(V.kans('onbekend', { kracht: 9 }), 0);
});

test('training: duur 10 × (1 + L/4) min ×L, prijs 100 × 1,35^L euro, XP 10 × X(r)', () => {
  assert.equal(V.duur(0, 'gratis'), 600);
  assert.equal(V.duur(24, 'gratis'), 70 * 60);
  dicht(V.duur(24, 'vip'), 70 * 60 / 1.2, 1e-6);   // de lijn: gedeeld door 1,2 en 1,4 (19 dec)
  dicht(V.duur(24, 'hr'), 70 * 60 / 1.4, 1e-6);
  assert.equal(V.prijs(0), 10000);
  assert.equal(V.prijs(1), 13500);
  assert.equal(V.prijs(24), E.centen(10000 * Math.pow(1.35, 24)));
  assert.equal(V.prijs(25), null);
  dicht(V.xp(0), 10);
  dicht(V.xp(5), 10 * E.X(5));
  assert.equal(V.TRAINING.VANAF_RANG, 1);
  // plekken en wachtrij per plek uit LID
  assert.deepEqual([LID.trainingPlekken.gratis, LID.trainingPlekken.vip, LID.trainingPlekken.hr], [1, 2, 3]);
  assert.deepEqual([LID.trainingWachtrij.gratis, LID.trainingWachtrij.vip, LID.trainingWachtrij.hr], [0, 1, 2]);
});

test('vier sterren: mislukt is altijd opgepakt en de cel ×1,25; FIOD +3 bij gelukt, tot 100', () => {
  assert.equal(J.pakkans(0.3, 3), 0.3);
  assert.equal(J.pakkans(0.3, 4), 1);
  assert.equal(J.pakkans(0, 5), 0);         // een soort zonder pakkans blijft zonder
  assert.equal(J.straf(8, 3), 8);
  assert.equal(J.straf(8, 4), 10);
  assert.equal(J.J.FIOD_GELUKT, 3);
  assert.equal(J.fiod(98, 3), 100);
  assert.equal(J.fiod(5, -10), 0);
});

test('pot Uitgerust: tot 3 tanks; tot 1 tank kost elk punt 1, daarboven 0,4', () => {
  assert.equal(BR.potMax(180), 540);
  dicht(BR.potAf(100, 180, 20), 80);           // onder 1 tank: 1 op 1
  dicht(BR.potAf(400, 180, 20), 392);          // boven 1 tank: 0,4 per punt
  dicht(BR.potAf(190, 180, 50), 155);          // 25 punten traag (10 uit de pot), 25 punten gewoon
  assert.equal(BR.potAf(5, 180, 20), 0);
  assert.equal(BR.potAf(0, 180, 20), 0);
});

test('opkikkers: koffie, broodje, sauna en thuis uitrusten; samen hooguit 180 per dag; rusten nooit boven de tank', () => {
  assert.equal(BR.OPKIKKERS.DAG_MAX, 180);
  const st = BR.begin({ tier: 'gratis', rang: 4 }, 0);
  st.energie.w = 0;
  assert.equal(BR.opkikkerEnergie(st, 'koffie', 0), 15);
  assert.equal(BR.opkikkerEnergie(st, 'broodje', 0), 30);
  assert.equal(BR.opkikkerEnergie(st, 'sauna', 0), 60);
  assert.equal(BR.opkikkerEnergie(st, 'sauna', 170), 10);
  assert.equal(BR.opkikkerEnergie(st, 'koffie', 180), 0);
  dicht(BR.opkikkerEnergie(st, 'thuis', 0), 0.05 * BR.tank(st));
  dicht(BR.opkikkerEnergie(st, 'thuis', 0, 1), 0.20 * BR.tank(st));
  st.energie.w = BR.tank(st) - 3;
  dicht(BR.opkikkerEnergie(st, 'thuis', 0), 3);
  st.energie.w = BR.tank(st) + 10;
  assert.equal(BR.opkikkerEnergie(st, 'thuis', 0), 0);
  assert.equal(BR.opkikkerPrijs('koffie', 4), E.centen(15 * 0.5 * E.W(4)));
  assert.equal(BR.opkikkerPrijs('thuis', 4), 0);
});
