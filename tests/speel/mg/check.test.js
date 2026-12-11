'use strict';
// M2-MG groep 3: het klus-minigame Nakijken (gedeeld/mg/check.js, public/klik/src/mg/teken/check.js).
// De gedeelde reeks staat in mg-groep3-proef.js; hier de proeven die alleen voor dit spel gelden:
//   - elke brief heeft precies één afwijkend vak; de andere drie zijn gelijk aan het register;
//   - een tik op een rij kiest dat vak, een tik naast het papier geeft `wacht`, een keuze in de pauze ook.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const H = require('./mg-klus-hulp');
const { proeven } = require('./mg-groep3-proef');
const CHECK = require(path.join(H.ROOT, 'gedeeld/mg/check.js'));
const DEF = { id: 'check', tabel: 'check', logica: CHECK };

test('check Node: één afwijkend vak per brief; tik op een rij, naast het papier en in de pauze', () => {
  const r = H.TABEL.rng(77);
  for (let i = 0; i < 2000; i++) {
    const b = CHECK.maakBrief(r);
    const anders = b.vakken.filter(v => v.register !== v.brief).length;
    assert.equal(anders, 1, JSON.stringify(b));
    assert.notEqual(b.vakken[b.afwijk].register, b.vakken[b.afwijk].brief);
    for (const v of b.vakken) assert.ok(v.brief.length <= 22 && v.register.length <= 22, v.brief);
  }
  const k = H.laadKern(['check']);
  const st = H.TABEL.stand('check', { p: 0 });
  const meld = [];
  const sim = k.MG.maakSim({ def: DEF, id: 'check', tabelId: 'check', st, zaad: 3, venster: () => null, haken: { melding: s => meld.push(s) } });
  let id = 0;
  const geef = (t, o) => sim.geef(Object.assign({ id: ++id, actie: 'kies', t, t_ruw: t, bron: 'tik', los: false }, o));
  const tot = t => { while (!sim.klaar && sim.t + k.MG.STAP <= t) sim.tot(t); };
  geef(10, { waarde: 0 }); tot(20);
  assert.equal(meld.pop(), 'wacht');
  let s = sim.spel.staat();
  geef(s.begin + 400, { waarde: null, x: 180, y: 200 }); tot(s.begin + 410);
  assert.equal(meld.pop(), 'wacht', 'een tik naast het papier telt niet');
  const rij = CHECK.VELD.rijen[s.goed];
  geef(s.begin + 800, { waarde: null, x: rij.x + 300, y: rij.y + 10 }); tot(s.begin + 810);
  assert.equal(meld.pop(), 'raak');
  s = sim.spel.staat();
  geef(s.begin + 800, { waarde: (s.goed + 1) % 4 }); tot(s.begin + 810);
  assert.equal(meld.pop(), 'fout');
});

proeven('check', {
  drukCode: 'Digit1',
  plan: (spel, st) => {
    if (st.fase === 'klaar') return null;
    return { t: st.begin + 200, code: 'Digit' + (st.goed + 1), x: 180, y: 384 + st.goed * 60 + 27 };
  },
  echt: (st, t) => (st.fase === 'ronde' && t >= st.begin + 600 ? { sleutel: 'r' + st.ronde, code: 'Digit' + (st.goed + 1) } : null)
});
