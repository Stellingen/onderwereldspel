'use strict';
// M2-MG groep 5: bajeswerk in vier varianten (gedeeld/mg/bajeswerk.js, public/klik/src/mg/teken/bajeswerk.js).
// Bajeswerk speelt op rang 0 (een klusje in de cel groeit niet mee met je rang). Zie mg-groep5-hulp.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('./mg-groep5-hulp');
const IDS = ['bajes-was', 'bajes-keuken', 'bajes-werk', 'bajes-boek'];
const B = G.T.BAND;
const RANG0 = [['gemiddeld', 'toets', 0, B.gemiddeld], ['gemiddeld', 'tik', 0, B.gemiddeld], ['beginner', 'tik', 0, B.beginner]];

for (const id of IDS) {
  test(`Node: ${id}: perfect wint altijd, niets verliest altijd, rammen loont niet`, () => { G.proefBots(id); });
  test(`Node: ${id}: de bot mens binnen de band, 9 tot 18 s (rang 0)`, () => { assert.deepEqual(G.proefMens(id, { banden: RANG0 }), []); });
}
test('Node: bajeswerk: tekst-check zonder fouten', () => { G.tekstCheck(['gedeeld/mg/bajeswerk.js', 'public/klik/src/mg/teken/bajeswerk.js']); });
for (const id of IDS) G.browserProeven(test, id, { opties: { rangKlus: 0 }, pauzeToets: id === 'bajes-was' || id === 'bajes-boek' ? 'Digit1' : 'Space' });
