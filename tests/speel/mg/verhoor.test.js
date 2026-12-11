'use strict';
// M2-MG groep 5: verhoor (gedeeld/mg/verhoor.js, public/klik/src/mg/teken/verhoor.js). Zie mg-groep5-hulp.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('./mg-groep5-hulp');
const ID = 'verhoor';
const L = require('../../../gedeeld/mg/verhoor.js');

test('Node: verhoor: perfect wint altijd, niets verliest altijd, blind gokken loont niet', () => { G.proefBots(ID); });
test('Node: verhoor: de bot mens binnen de band, 9 tot 18 s', () => { assert.deepEqual(G.proefMens(ID), []); });
test('Node: verhoor: tekst-check zonder fouten', () => { G.tekstCheck(['gedeeld/mg/verhoor.js', 'public/klik/src/mg/teken/verhoor.js']); });
test('Node: verhoor: het goede antwoord klopt met je verhaal, de andere twee niet; nooit twee keer hetzelfde onderdeel', () => {
  for (let z = 1; z <= 200; z++) {
    const V = L.maakVerhoor(G.T.rng(z), 5);
    assert.equal(new Set(V.vragen.map(v => v.deel)).size, 5);
    for (const v of V.vragen) {
      const D = L.DELEN.find(d => d.id === v.deel);
      assert.equal(v.opties[v.goed].tekst, D.antwoord(V.verhaal[v.deel]));
      assert.equal(new Set(v.opties.map(o => o.tekst)).size, 3);
      for (const [i, o] of v.opties.entries()) if (i !== v.goed) assert.notEqual(o.tekst, D.antwoord(V.verhaal[v.deel]));
    }
  }
});
G.browserProeven(test, ID, { pauzeToets: 'Digit1' });
