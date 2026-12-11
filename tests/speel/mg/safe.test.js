'use strict';
// M2-MG groep 3: het klus-minigame Kluis kraken (gedeeld/mg/safe.js, public/klik/src/mg/teken/safe.js).
// De gedeelde reeks (bots, band en duur, tekst-check, nep-klok, personage, pauze, Ruime timing, beeldsnelheid) staat in
// mg-groep3-proef.js; hier de proeven die alleen voor dit spel gelden:
//   - het streepje van het cijfer staat op het doelmoment precies onder de pijl, en gloeit dan het felst;
//   - te vroeg, op tijd en te laat worden goed beoordeeld; een druk in de pauze geeft `wacht`; geen druk is mis door de tijd.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const H = require('./mg-klus-hulp');
const { proeven } = require('./mg-groep3-proef');
const SAFE = require(path.join(H.ROOT, 'gedeeld/mg/safe.js'));
const DEF = { id: 'safe', tabel: 'safe', logica: SAFE };

test('safe Node: op het doel staat het cijfer onder de pijl; vroeg, raak, laat, tijd en wacht', () => {
  const k = H.laadKern(['safe']);
  const st = H.TABEL.stand('safe', { p: 0.3 });
  const meld = [];
  const sim = k.MG.maakSim({ def: DEF, id: 'safe', tabelId: 'safe', st, zaad: 3, venster: b => k.MG.venster(st, b, { gekalibreerd: true }), haken: { melding: s => meld.push(s) } });
  let id = 0;
  const geef = t => sim.geef({ id: ++id, actie: 'druk', t, t_ruw: t, bron: 'toets', los: false });
  const tot = t => { while (!sim.klaar && sim.t + k.MG.STAP <= t) sim.tot(t); };
  let s = sim.spel.staat();
  const hoek = sim.spel.hoek(s.doel);
  assert.ok(Math.abs((((hoek + s.cijfer * 36) % 360) + 360) % 360) < 1e-6, 'het cijfer staat op het doel onder de pijl');
  assert.equal(sim.spel.gloed(s.doel), 1);
  assert.ok(sim.spel.gloed(s.doel - 300) < 1 && sim.spel.gloed(s.doel - 1000) === 0);
  assert.notEqual(s.richting, undefined);
  geef(10); tot(20);
  assert.equal(meld.pop(), 'wacht');
  const v = k.MG.venster(st, 'toets', { gekalibreerd: true });
  geef(s.doel - v.vroeg - 20); tot(s.doel);
  assert.equal(meld.pop(), 'vroeg');
  s = sim.spel.staat();
  assert.equal(s.richting, -1, 'de tweede ronde draait de knop de andere kant op');
  geef(s.doel + v.laat - 5); tot(s.doel + v.laat);
  assert.equal(meld.pop(), 'raak');
  s = sim.spel.staat();
  geef(s.doel + v.laat + 30); tot(s.doel + v.laat + 40);
  assert.equal(meld.pop(), 'laat');
  s = sim.spel.staat();
  tot(s.einde + SAFE.SPELING + 20);
  assert.equal(meld.pop(), 'tijd');
  assert.deepEqual(sim.spel.staat().uitslagen.slice(0, 4), ['vroeg', 'raak', 'laat', 'tijd']);
});

proeven('safe', {
  plan: (spel, st) => (st.fase === 'klaar' ? null : { t: st.doel, code: 'Space', x: 180, y: 300 }),
  echt: (st, t) => (st.fase === 'ronde' && t >= st.doel ? { sleutel: 'r' + st.ronde, code: 'Space' } : null)
});
