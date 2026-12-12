'use strict';
// A2-5 (afwerkronde 2): de eis van de eigenaar, "als ik op 1 moet klikken wanneer op 1 geklikt moet worden, dat het ook direct
// functioneert", voor de achttien klusspellen, in Node met de echte logica en de kern van het raamwerk (geen browser).
// Een bot drukt per ronde om en om precies op het juiste moment, 50 ms te vroeg en 50 ms te laat (tijd na de correctie van
// de bron, zoals de logica hem krijgt), op rang 0 en 19, met toets en met tik:
//   - timing (sneak, safe, deal, saw, lock): op tijd is precies; 50 ms ernaast is nog raak (de ondergrens is 60 en 75 ms);
//   - reactie (grab, lookout, route): op het teken is precies; 50 ms voor het teken is te vroeg; 50 ms erna is precies;
//   - keuze: het goede antwoord telt als raak; in check en memory telt een keuze binnen 150 ms na de vraag als te vroeg;
//   - twee drukken 15 ms na elkaar: de eerste telt, de tweede krijgt "Wacht" en telt niet dubbel.
const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('./mg-klus-hulp');
const SPELLEN = ['grab', 'sneak', 'talk', 'lock', 'lookout', 'call', 'hack', 'saw', 'heist', 'wire', 'deal', 'sort', 'peek', 'route', 'follow', 'safe', 'check', 'memory'];
const KORTST = H.TABEL.ANTWOORD.kortst * 1000;
const k = H.laadKern(SPELLEN);
const L = id => k.OW.mg[id];

// het juiste moment en de juiste invoer per spel (speltijd, na correctie)
function moment(id, st) {
  switch (id) {
    case 'grab': return st.fase === 'ronde' ? { t: st.teken, actie: 'druk', soort: 'reactie' } : null;
    case 'lookout': return st.fase === 'wacht' || st.fase === 'zicht' ? { t: st.teken, actie: 'kies', waarde: st.plek, soort: 'reactie' } : null;
    case 'route': return st.fase !== 'pauze' && st.fase !== 'klaar' && st.vrij != null ? { t: st.teken, actie: 'baan', waarde: st.vrij, soort: 'reactie' } : null;
    case 'sneak': case 'safe': case 'deal': case 'saw': case 'lock': return st.fase === 'ronde' ? { t: st.doel, actie: 'druk', soort: 'timing' } : null;
    case 'talk': case 'sort': return st.fase === 'ronde' ? { t: st.begin + KORTST, actie: 'kies', waarde: st.vraag.goed, soort: 'keuze' } : null;
    case 'peek': return st.fase === 'ronde' || st.fase === 'pauze' ? { t: st.begin + KORTST, actie: 'kies', waarde: st.vraag.goed, soort: 'keuze' } : null;
    case 'call': case 'heist': case 'wire': case 'check': return st.fase === 'ronde' || st.fase === 'pauze' ? { t: st.begin + KORTST, actie: 'kies', waarde: st.goed, soort: 'keuze' } : null;
    case 'hack': return st.fase === 'ronde' || st.fase === 'pauze' ? { t: st.begin + KORTST, actie: 'teken', waarde: st.goed, soort: 'keuze' } : null;
    case 'follow': return st.fase !== 'klaar' && st.vraag != null ? { t: st.vraag + KORTST, actie: 'kies', waarde: st.goed, soort: 'keuze' } : null;
    case 'memory': return st.fase === 'kijk' ? { t: st.toonMin * 1000, actie: 'klaar', soort: 'kijk', sleutel: 'kijk' } : st.fase !== 'klaar' ? { t: st.begin + KORTST, actie: 'kies', waarde: st.goed, soort: 'keuze' } : null;
  }
  return null;
}

function speel(id, rang, bron, verschuif, extra) {
  const def = { id, tabel: L(id).tabel || id, logica: L(id) };
  const st = H.TABEL.stand(def.tabel, { rangKlus: rang, rang, sterren: 0 });
  const meld = [];
  const sim = k.MG.maakSim({ def, id, tabelId: def.tabel, st, zaad: 7 + rang, venster: b => k.MG.venster(st, b, {}), haken: { melding: s => meld.push(s) } });
  let nr = 0, gedaan = null, ronde = 0;
  const log = [];
  while (!sim.klaar && sim.t < 120000) {
    const s = sim.spel.staat();
    const m = moment(id, s);
    const sl = m && (m.sleutel || s.ronde + ':' + (s.soort || '') + (s.adems || ''));
    if (m && sl !== gedaan && sim.t >= m.t - 200) {
      gedaan = sl;
      const off = m.soort === 'kijk' ? 0 : verschuif(ronde++);
      const drukken = [m.t + off].concat(extra ? [m.t + off + extra] : []);
      for (const t of drukken) sim.geef({ id: ++nr, actie: m.actie, waarde: m.waarde == null ? null : m.waarde, t, t_ruw: t, bron, los: false });
      const voor = meld.length;
      // route oordeelt bij de doorkomst van de controle: dan pas komt de melding
      sim.tot(Math.max(...drukken) + 30);
      if (m.soort !== 'kijk') log.push({ off, soort: m.soort, meld: meld.slice(voor) });
      continue;
    }
    sim.tot(sim.t + k.MG.STAP);
  }
  return { log, u: sim.uitslag(), st };
}

for (const id of SPELLEN) {
  test(`${id}: op tijd, 50 ms te vroeg en 50 ms te laat, rang 0 en 19, toets en tik`, () => {
    for (const rang of [0, 19]) for (const bron of ['toets', 'tik']) {
      const r = speel(id, rang, bron, i => [0, -50, 50][i % 3]);
      const wat = `${id} rang ${rang} ${bron}`;
      assert.ok(r.log.length >= 3, `${wat}: te weinig rondes gespeeld`);
      for (const x of r.log) {
        const eerste = x.meld[0];
        if (id === 'route') continue;                          // oordeel bij de doorkomst, hieronder via de uitslag
        if (x.soort === 'timing') assert.equal(eerste, x.off === 0 ? 'precies' : 'raak', `${wat}, ${x.off} ms: ${eerste}`);
        else if (x.soort === 'reactie') assert.equal(eerste, x.off < 0 ? 'vroeg' : 'precies', `${wat}, ${x.off} ms: ${eerste}`);
        // check en memory: een keuze binnen 150 ms na de vraag kan geen gelezen antwoord zijn (de vraag staat er pas vanaf
        // het begin, ook in check sinds A2-5): te vroeg. Bij de andere keuzespellen telt het goede antwoord altijd.
        else if ((id === 'check' || id === 'memory') && x.off < 0) assert.equal(eerste, 'vroeg', `${wat}, ${x.off} ms: ${eerste}`);
        else assert.equal(eerste, id === 'follow' ? 'precies' : 'raak', `${wat}, ${x.off} ms: ${eerste}`);
      }
      if (id === 'route') {
        // route oordeelt bij de doorkomst: wisselen vóór het teken telt niet als raak, op en na het teken wel
        const goed = r.log.filter(x => x.off >= 0).length;
        assert.equal(r.u.treffers, goed, `${wat}: ${r.u.treffers} raak, verwacht ${goed}`);
      }
    }
  });
}

test('twee drukken 15 ms na elkaar: de eerste telt, de tweede is "Wacht" en telt niet dubbel', () => {
  for (const id of SPELLEN) {
    const r = speel(id, 0, 'toets', () => 0, 15);
    assert.equal(r.u.treffers, r.st.rondes, `${id}: alles raak`);
    if (id === 'route') continue;
    for (const x of r.log) {
      assert.ok(['precies', 'raak'].includes(x.meld[0]), `${id}: eerste ${x.meld[0]}`);
      assert.ok(x.meld.slice(1).every(m => m === 'wacht'), `${id}: tweede druk ${x.meld.slice(1).join(',')}`);
    }
  }
});
