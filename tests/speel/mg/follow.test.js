'use strict';
// M2-MG groep 3: het klus-minigame Volgen (gedeeld/mg/follow.js, public/klik/src/mg/teken/follow.js).
// De gedeelde reeks staat in mg-groep3-proef.js; hier de proeven die alleen voor dit spel gelden:
//   - de wissels brengen de lading waar de logica zegt (plekken(t) na de laatste wissel);
//   - kiezen tijdens het schuiven is te vroeg (een fout), tijdens het kijken `wacht`; een tik kiest de container in zijn strook;
//   - snel en goed is precies, laat en goed is raak, een andere container is fout.
// Blind gokken: de grens staat op 0,35 en niet op 0,3. Met fout 0,25 in de tabel haalt wie meteen blind kiest gemiddeld
// ±0,32 (zie het overleg minigames, vraag aan de teammanager).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const H = require('./mg-klus-hulp');
const { proeven } = require('./mg-groep3-proef');
const FOLLOW = require(path.join(H.ROOT, 'gedeeld/mg/follow.js'));
const DEF = { id: 'follow', tabel: 'follow', logica: FOLLOW };

test('follow Node: wissels, te vroeg, wacht, tik op een container, precies, raak en fout', () => {
  const k = H.laadKern(['follow']);
  const st = H.TABEL.stand('follow', { rangKlus: 12, rang: 12 });
  const meld = [];
  const sim = k.MG.maakSim({ def: DEF, id: 'follow', tabelId: 'follow', st, zaad: 5, venster: () => null, haken: { melding: s => meld.push(s) } });
  let id = 0;
  const geef = (t, o) => sim.geef(Object.assign({ id: ++id, actie: 'kies', t, t_ruw: t, bron: 'toets', los: false }, o));
  const tot = t => { while (!sim.klaar && sim.t + k.MG.STAP <= t) sim.tot(t); };
  let s = sim.spel.staat();
  const p = sim.spel.plekken(s.vraag);
  assert.equal(p.pos[s.lading], s.goed, 'de container met de lading staat na de wissels op de goede plek');
  assert.equal(s.paren.length, st.wissels);
  geef(s.begin + 100, { waarde: 0 }); tot(s.begin + 120);
  assert.equal(meld.pop(), 'wacht', 'kiezen tijdens het kijken telt niet');
  geef(s.schuif + 50, { waarde: s.goed }); tot(s.schuif + 60);
  assert.equal(meld.pop(), 'vroeg', 'kiezen tijdens het schuiven is te vroeg');
  s = sim.spel.staat();
  const x = FOLLOW.VELD.x[s.goed];
  geef(s.vraag + 200, { waarde: null, x, y: 600, bron: 'tik' }); tot(s.vraag + 210);
  assert.equal(meld.pop(), 'precies', 'een tik in de strook van de container kiest hem');
  s = sim.spel.staat();
  geef(s.vraag + s.vlot + 300, { waarde: s.goed }); tot(s.vraag + s.vlot + 310);
  assert.equal(meld.pop(), 'raak');
  // een andere container is fout (een nieuw spel: het aantal rondes hangt aan de tabel)
  const sim2 = k.MG.maakSim({ def: DEF, id: 'follow', tabelId: 'follow', st, zaad: 6, venster: () => null, haken: { melding: s => meld.push(s) } });
  const s2 = sim2.spel.staat();
  sim2.geef({ id: 1, actie: 'kies', t: s2.vraag + 200, t_ruw: s2.vraag + 200, bron: 'toets', los: false, waarde: (s2.goed + 1) % 3 });
  while (!sim2.klaar && sim2.t + k.MG.STAP <= s2.vraag + 210) sim2.tot(s2.vraag + 210);
  assert.equal(meld.pop(), 'fout');
  assert.equal(sim2.spel.staat().fouten, 1);
});

proeven('follow', {
  gokMax: 0.35,
  drukCode: 'Digit1',
  plan: (spel, st) => (st.fase === 'klaar' ? null : { t: st.vraag + 100, code: 'Digit' + (st.goed + 1), x: [62, 180, 298][st.goed], y: 420 }),
  echt: (st, t) => (st.fase === 'vraag' && t >= st.vraag + 200 ? { sleutel: 'r' + st.ronde, code: 'Digit' + (st.goed + 1) } : null)
});
