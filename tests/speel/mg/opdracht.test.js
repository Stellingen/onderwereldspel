'use strict';
// M2-MG groep 5: opdracht (gedeeld/mg/opdracht.js, public/klik/src/mg/teken/opdracht.js).
// Node: perfect wint 20 van 20 zaden (toets en tik), niets verliest, rammen loont niet (ook makkelijk, rang 19 en ruim); de
// bot mens scoort binnen de band van de tabel en een spel duurt 9 tot 18 s; de spelersteksten gaan door tekst-check.
// Chromium op de nep-klok: perfect wint, elke druk meteen in beeld; niets verliest met je personage in beeld en zonder
// bouwen; pauze, Overslaan en Ruime timing (mg-groep5-hulp.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('./mg-groep5-hulp');
const ID = 'opdracht';

test(`Node: ${ID}: perfect wint altijd, niets verliest altijd, rammen loont niet`, () => { G.proefBots(ID); });
test(`Node: ${ID}: de bot mens binnen de band, 9 tot 18 s`, () => { assert.deepEqual(G.proefMens(ID), []); });
test(`Node: ${ID}: tekst-check zonder fouten`, () => { G.tekstCheck([`gedeeld/mg/${ID}.js`, `public/klik/src/mg/teken/${ID}.js`]); });

test('Node: opdracht: één kans per schijf; een tweede druk in de pauze telt niet', () => {
  const k = G.H.laadKern([]);
  const D = G.def(ID);
  let ronde = -1;
  const u = k.MG.sim(D, { zaad: 2 }, st => {
    if (st.fase !== 'ronde' || st.ronde === ronde) return null;
    ronde = st.ronde;
    return [{ actie: 'druk', t: st.doel }, { actie: 'druk', t: st.doel + 30 }];
  });
  assert.equal(u.treffers, u.st.rondes, 'de tweede druk valt in de pauze en kost niets');
  assert.equal(D.tabel, 'sneak', 'dezelfde stand als een contract met spel sneak op de server');
});
G.browserProeven(test, ID);
