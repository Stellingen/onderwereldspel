'use strict';
// M2-MG groep 3: het klus-minigame Onthouden (gedeeld/mg/memory.js, public/klik/src/mg/teken/memory.js).
// De gedeelde reeks staat in mg-groep3-proef.js; hier de proeven die alleen voor dit spel gelden:
//   - de kaarten hebben elk een ander bedrag en een andere bestemming; elke vraag heeft drie verschillende antwoorden met
//     het goede erbij, en de foute komen eerst van de andere kaarten;
//   - Klaar werkt pas na toonMin (eerder: `wacht`) en zet de kaarten dicht; een keuze tijdens het kijken geeft `wacht`.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const H = require('./mg-klus-hulp');
const { proeven } = require('./mg-groep3-proef');
const MEM = require(path.join(H.ROOT, 'gedeeld/mg/memory.js'));
const DEF = { id: 'memory', tabel: 'memory', logica: MEM };

test('memory Node: kaarten, vragen, Klaar na toonMin en wacht tijdens het kijken', () => {
  const k = H.laadKern(['memory']);
  for (const o of [{ p: 0 }, { rangKlus: 19, rang: 19 }]) {
    const st = H.TABEL.stand('memory', o);
    for (let zaad = 1; zaad <= 50; zaad++) {
      const sim = k.MG.maakSim({ def: DEF, id: 'memory', tabelId: 'memory', st, zaad, venster: () => null });
      const { kaarten, vragen } = sim.spel.kaarten();
      assert.equal(kaarten.length, st.rondes);
      assert.equal(new Set(kaarten.map(x => x.bedrag)).size, st.rondes);
      assert.equal(new Set(kaarten.map(x => x.bestemming)).size, st.rondes);
      for (const v of vragen) {
        assert.equal(new Set(v.antwoorden).size, 3);
        assert.equal(v.antwoorden[v.goed], kaarten[v.kaart][v.soort]);
        const anderen = kaarten.filter((x, i) => i !== v.kaart).map(x => x[v.soort]);
        assert.ok(v.antwoorden.filter((a, i) => i !== v.goed).every(a => anderen.includes(a)), 'de foute antwoorden komen van de andere kaarten');
      }
    }
  }
  const st = H.TABEL.stand('memory', { p: 0 });
  const meld = [];
  const sim = k.MG.maakSim({ def: DEF, id: 'memory', tabelId: 'memory', st, zaad: 3, venster: () => null, haken: { melding: s => meld.push(s) } });
  let id = 0;
  const geef = (t, o) => sim.geef(Object.assign({ id: ++id, t, t_ruw: t, bron: 'toets', los: false }, o));
  const tot = t => { while (!sim.klaar && sim.t + k.MG.STAP <= t) sim.tot(t); };
  geef(300, { actie: 'klaar' }); tot(310);
  assert.equal(meld.pop(), 'wacht', 'Klaar voor toonMin telt niet');
  geef(600, { actie: 'kies', waarde: 0 }); tot(610);
  assert.equal(meld.pop(), 'wacht', 'kiezen tijdens het kijken telt niet');
  const kl = MEM.VELD.klaar;
  geef(st.toonMin * 1000 + 100, { actie: 'kies', waarde: null, x: kl.x + 20, y: kl.y + 20, bron: 'tik' }); tot(st.toonMin * 1000 + 110);
  let s = sim.spel.staat();
  assert.ok(s.vroegKlaar && s.fase === 'pauze', 'een tik op Klaar zet de kaarten dicht');
  geef(s.begin + 300, { actie: 'kies', waarde: s.goed }); tot(s.begin + 310);
  assert.equal(meld.pop(), 'raak');
});

proeven('memory', {
  drukCode: 'Digit1',
  plan: (spel, st, t) => {
    if (st.fase === 'klaar') return null;
    if (st.fase === 'kijk') return { t: Math.max(st.toonMin, t + 20), code: 'Space', x: 180, y: 544 };
    return { t: st.begin + 200, code: 'Digit' + (st.goed + 1), x: 180, y: 452 + st.goed * 62 + 28 };
  },
  echt: (st, t) => (st.fase === 'kijk' && t >= st.toonMin ? { sleutel: 'k', code: 'Space' }
    : st.fase === 'vraag' && t >= st.begin + 600 ? { sleutel: 'r' + st.ronde, code: 'Digit' + (st.goed + 1) } : null)
});
