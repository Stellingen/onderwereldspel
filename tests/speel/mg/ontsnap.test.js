'use strict';
// M2-MG groep 5: ontsnap (gedeeld/mg/ontsnap.js, public/klik/src/mg/teken/ontsnap.js).
// Node: perfect wint 20 van 20 zaden (toets en tik), niets verliest, rammen loont niet (ook makkelijk, rang 19 en ruim); de
// bot mens scoort binnen de band van de tabel en een spel duurt 9 tot 18 s; de spelersteksten gaan door tekst-check.
// Chromium op de nep-klok: perfect wint, elke druk meteen in beeld; niets verliest met je personage in beeld en zonder
// bouwen; pauze, Overslaan en Ruime timing (mg-groep5-hulp.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('./mg-groep5-hulp');
const ID = 'ontsnap';

test(`Node: ${ID}: perfect wint altijd, niets verliest altijd, rammen loont niet`, () => { G.proefBots(ID); });
test(`Node: ${ID}: de bot mens binnen de band, 9 tot 18 s`, () => { assert.deepEqual(G.proefMens(ID), []); });
test(`Node: ${ID}: tekst-check zonder fouten`, () => { G.tekstCheck([`gedeeld/mg/${ID}.js`, `public/klik/src/mg/teken/${ID}.js`]); });

test('Node: ontsnap: je komt alleen vooruit als je op tijd rent; te vroeg is gezien', () => {
  const k = G.H.laadKern([]);
  const D = G.def(ID);
  // eerst te vroeg, daarna steeds op tijd: de eerste ronde blijf je staan
  let ronde = -1;
  const u = k.MG.sim(D, { zaad: 3 }, st => {
    if (st.fase !== 'ronde' || st.ronde === ronde) return null;
    ronde = st.ronde;
    return [{ actie: 'druk', t: st.ronde === 0 ? st.teken - 200 : st.teken + 150 }];
  });
  assert.equal(u.treffers, u.st.rondes - 1);
  const sim = k.MG.maakSim({ def: D, id: ID, tabelId: D.tabel, st: u.st, zaad: 3, venster: () => null });
  assert.equal(sim.spel.staat().plek, 0);
});
G.browserProeven(test, ID);
