'use strict';
// M2-MG groep 5: oefen (gedeeld/mg/oefen.js, public/klik/src/mg/teken/oefen.js).
// Node: perfect wint 20 van 20 zaden (toets en tik), niets verliest, rammen loont niet (ook makkelijk, rang 19 en ruim); de
// bot mens scoort binnen de band van de tabel en een spel duurt 9 tot 18 s; de spelersteksten gaan door tekst-check.
// Chromium op de nep-klok: perfect wint, elke druk meteen in beeld; niets verliest met je personage in beeld en zonder
// bouwen; pauze, Overslaan en Ruime timing (mg-groep5-hulp.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('./mg-groep5-hulp');
const ID = 'oefen';

test(`Node: ${ID}: perfect wint altijd, niets verliest altijd, rammen loont niet`, () => { G.proefBots(ID); });
test(`Node: ${ID}: de bot mens binnen de band, 9 tot 18 s`, () => { assert.deepEqual(G.proefMens(ID), []); });
test(`Node: ${ID}: tekst-check zonder fouten`, () => { G.tekstCheck([`gedeeld/mg/${ID}.js`, `public/klik/src/mg/teken/${ID}.js`]); });

test('Node: oefen: het gemiddelde van je slagen en de zin voor het eindscherm', () => {
  const L = require('../../../gedeeld/mg/oefen.js');
  assert.equal(L.verslag(18), 'Gemiddeld 18 ms te laat.');
  assert.equal(L.verslag(-23.4), 'Gemiddeld 23 ms te vroeg.');
  assert.equal(L.verslag(6), 'Gemiddeld precies op tijd. Mooi zo.');
  assert.equal(L.verslag(null), 'Nog geen slagen om te meten.');
  const k = G.H.laadKern([]);
  const D = G.def(ID);
  let ronde = -1, st0 = null;
  k.MG.sim(D, { zaad: 5 }, st => {
    st0 = st;
    if (st.fase !== 'ronde' || st.ronde === ronde) return null;
    ronde = st.ronde;
    return [{ actie: 'druk', t: st.doel + 20 }];
  }, { gekalibreerd: true });
  assert.equal(st0.gemiddeld, 20);
});
G.browserProeven(test, ID);
