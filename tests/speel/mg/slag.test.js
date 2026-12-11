'use strict';
// M2-MG groep 5: de slag en het duel van de families (gedeeld/mg/slag.js, public/klik/src/mg/teken/slag.js).
// De regels komen uit gedeeld/data/families.js: de tikken van het spel geven bij de server (speelNa) dezelfde uitslag.
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('./mg-groep5-hulp');
const FAM = require('../../../gedeeld/data/families.js');
const ID = 'slag';

test('Node: slag: perfect wint altijd (ook met de laagste marge), niets verliest altijd, rammen loont niet', () => {
  G.proefBots(ID);
  G.proefBots(ID, { extra: { marge: -80 } });
});
test('Node: slag: de tikken geven bij de server dezelfde uitslag; valse start, duel en marge', () => {
  const k = G.H.laadKern([]);
  const D = G.def(ID);
  for (let zaad = 1; zaad <= 60; zaad++) {
    const marge = [-80, 0, 40, 80][zaad % 4];
    const r = G.T.rng(zaad);
    let ronde = -1, sim = null;
    const u = k.MG.sim(D, { zaad, marge }, st => {
      if ((st.fase !== 'rood' && st.fase !== 'groen') || st.ronde === ronde) return null;
      ronde = st.ronde;
      return [{ actie: 'druk', t: st.signaal + (r() < 0.15 ? -200 : 60 + r() * 380) }];
    });
    // opnieuw met dezelfde bot om de staat te lezen
    const st = (() => { const s = k.MG.maakSim({ def: D, id: ID, tabelId: D.tabel, st: u.st, zaad, opties: { marge }, venster: () => null }); sim = s; return s; })();
    void st;
    const r2 = G.T.rng(zaad); let ronde2 = -1;
    while (!sim.klaar && sim.t < 60000) {
      const s = sim.spel.staat();
      if ((s.fase === 'rood' || s.fase === 'groen') && s.ronde !== ronde2) {
        ronde2 = s.ronde;
        const t = s.signaal + (r2() < 0.15 ? -200 : 60 + r2() * 380);
        sim.geef({ id: ronde2 + 1, actie: 'druk', t, t_ruw: t, bron: 'toets', los: false });
      }
      sim.tot(sim.t + 1000 / 120);
    }
    const s = sim.spel.staat();
    const server = FAM.speelNa(zaad, s.tikken, marge);
    assert.equal(server.gewonnen, s.gewonnen, `zaad ${zaad}`);
    assert.equal(server.uitslag, s.uitslag);
    assert.equal(u.treffers, s.gewonnen);
  }
  // duel: meer gewonnen dan teVerslaan
  const p = k.MG.maakSim({ def: D, id: ID, tabelId: D.tabel, st: G.T.stand('lock', {}), zaad: 9, opties: { teVerslaan: 5 }, venster: () => null });
  let r3 = -1;
  while (!p.klaar && p.t < 60000) {
    const s = p.spel.staat();
    if ((s.fase === 'rood' || s.fase === 'groen') && s.ronde !== r3) { r3 = s.ronde; p.geef({ id: r3 + 1, actie: 'druk', t: s.signaal + 125, t_ruw: s.signaal + 125, bron: 'toets', los: false }); }
    p.tot(p.t + 1000 / 120);
  }
  const e = p.spel.staat();
  assert.equal(e.duel, true);
  assert.equal(e.duelGewonnen, true);
  assert.equal(e.gewonnen, 6);
});
test('Node: slag: de bot mens (meting; de moeilijkheid is de regel van families.js)', () => {
  // geen band van de tabel: de tegenpartij reageert in 200 tot 380 ms (families.js), de gewone speler van het model in
  // 360 ± 80 ms. De getallen staan in het logboek en in het overleg (vraag aan de groepseigenaar).
  G.proefMens(ID, { banden: [['gemiddeld', 'toets', 0, null], ['geoefend', 'toets', 0, null], ['gemiddeld', 'toets', 0, null]], duur: [9000, 18000], n: 200 });
  G.proefMens(ID, { extra: { marge: 80 }, banden: [['gemiddeld', 'toets', 0, null]], n: 200 });
});
test('Node: slag: tekst-check zonder fouten', () => { G.tekstCheck(['gedeeld/mg/slag.js', 'public/klik/src/mg/teken/slag.js']); });
G.browserProeven(test, ID);
