'use strict';
// Naspelen op de server (A2-9, server/lib/naspelen.js). Zonder database.
//   1. Een gespeelde ronde zoals de browser hem speelt (de lus van mg-lus.js met beelden van ±16,7 ms, drukken die met een
//      vertraging binnenkomen en pas bij het volgende beeld verwerkt worden, toetsenbord en aanraking, met en zonder
//      kalibratie) geeft op de server precies dezelfde uitslag: geen treffer minder, dezelfde score. Voor elk spel van de
//      klussen, huurmoord, de bajes (ontsnappen, verhoor, bajeswerk) en oefenen, over veel zaden.
//   2. Een verzonnen perfecte uitslag zonder passende opname wordt geweigerd; een opname met drukken in de toekomst, te veel
//      drukken of rommel ook.
// De opname is precies wat het raamwerk vastlegt (MG.drukRegel); de hulp hieronder speelt in Node met dezelfde bestanden.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const N = require('../../server/lib/naspelen');
const T = require('../../gedeeld/mg/tabel');
const M = require('../../gedeeld/regels/misdaden');

const ROOT = path.join(__dirname, '..', '..');

// De browser: de raamwerkbestanden in een eigen vm (los van die van de server), zoals tests/speel/mg/mg-klus-hulp.js.
function browserKern() {
  const mg = { tabel: T };
  for (const f of fs.readdirSync(path.join(ROOT, 'gedeeld/mg'))) if (f.endsWith('.js') && f !== 'tabel.js') mg[f.slice(0, -3)] = require(path.join(ROOT, 'gedeeld/mg', f));
  const ctx = { OW: { mg }, Math, JSON, Object, Array, Number, String, Error, Map, Set, isFinite };
  vm.createContext(ctx);
  for (const f of ['mg-oordeel.js', 'mg-lus.js']) new vm.Script(fs.readFileSync(path.join(ROOT, 'public/klik/src/mg', f), 'utf8')).runInContext(ctx);
  return ctx;
}
const B = browserKern();

// vaste stroom toeval per zaad
function rng(z) { let a = z >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/*
 * Eén ronde zoals in de browser: beelden op ±16,7 ms; een druk heeft een echt tijdstip, komt `vertraging` later binnen (de
 * handler zet ev.t = binnenkomst − correctie) en wordt pas bij het volgende beeld door de lus verwerkt. De speler drukt
 * willekeurig, maar af en toe precies op een goed moment (uit de staat van het spel), zodat er treffers, missers en fouten
 * zijn. Geeft {u (de uitslag van de browser), kalibratie, opties}.
 */
function speelInBrowser(tabel, logica, zaad, bron, gekalibreerd) {
  const r = rng(zaad * 7919 + (bron === 'tik' ? 3 : 1));
  const opties = { rangKlus: Math.floor(r() * 12), rang: 6, sterren: 0, klusNr: 20, ruim: false, zaad, mg: tabel };
  const st = T.stand(tabel, opties);
  const kalibratie = { ruw: false, toets: { ms: 18, gekalibreerd }, tik: { ms: 50, gekalibreerd }, muis: { ms: 18, gekalibreerd } };
  const verwerkt = new Map();
  const sim = B.MG.maakSim({ def: { logica }, id: tabel, tabelId: tabel, st, zaad, opties,
    venster: b => B.MG.venster(st, b, { gekalibreerd: kalibratie[b].gekalibreerd, ruw: false }),
    haken: { verwerkt: ev => verwerkt.set(ev.id, Math.round(sim.t * 10) / 10) } });
  const inv = T.SPELLEN[tabel].invoer;
  const acties = Object.keys(inv);
  // de helft van de zaden: een druk direct na het aftellen; na de correctie van de bron staat er dan een negatieve t (A2-6)
  let t = 0, id = 0, volgendeDruk = zaad % 2 === 0 ? -(30 + r() * 60) : 300 + r() * 600;
  const wachtrij = [];
  while (!sim.klaar && t < 300000) {
    t += 16.7 + (r() - 0.5) * 4;                                          // een beeld
    // drukken die nu binnen zijn
    while (wachtrij.length && wachtrij[0].binnen <= t) sim.geef(wachtrij.shift().ev);
    sim.tot(t);
    if (t >= volgendeDruk) {
      const actie = acties[Math.floor(r() * acties.length)];
      const a = inv[actie] || {};
      const n = a.n || (a.tekens ? a.tekens.length : 0);
      let waarde = null;
      if (a.tekens) waarde = a.tekens[Math.floor(r() * a.tekens.length)];
      else if (n && (bron === 'toets' || r() < 0.5)) waarde = Math.floor(r() * n);
      const x = bron === 'tik' ? Math.round(r() * 3600) / 10 : null, y = bron === 'tik' ? Math.round(r() * 6400) / 10 : null;
      const echt = volgendeDruk;
      const vertraging = (bron === 'tik' ? 40 : 12) + r() * 30;
      const ev = { id: ++id, actie, waarde, t: Math.round(echt * 10) / 10, t_ruw: echt + vertraging, bron, x, y, los: false };
      wachtrij.push({ binnen: echt + vertraging, ev });
      wachtrij.sort((p, q) => p.binnen - q.binnen);
      volgendeDruk = echt + 120 + r() * (r() < 0.3 ? 2500 : 700);
    }
  }
  const u = sim.uitslag();
  // v: de speltijd van de stap waarin de logica de druk kreeg (het verzoek aan A2-5: een achtste veld in MG.drukRegel)
  //    (null: de lus gaf hem nooit door, het spel was al klaar)
  //    (sinds A2-5 zet mg-lus.js v zelf; alleen bij een ouder raamwerk vult de test hem aan)
  u.drukken = u.drukken.map((d, k) => (d.length >= 8 ? d : d.concat([verwerkt.has(k + 1) ? verwerkt.get(k + 1) : null])));
  return { u, kalibratie, opties };
}

// alle spellen die de server naspeelt: tabel-id en logica
function spellen() {
  const uit = new Map();
  for (const k of M.KLUSSEN) if (k.spel && T.SPELLEN[k.spel]) uit.set(k.spel, k.spel);
  for (const x of ['ontsnap', 'verhoor', 'oefen', 'opdracht', 'rennen', 'plankgas']) uit.set(x, x);
  const lijst = [...uit].map(([tabel, l]) => ({ tabel, logica: l, L: N.logicaVan(l) }));
  for (const v of ['was', 'keuken', 'werk', 'boek']) lijst.push({ tabel: 'bajes-' + v, logica: { bajeswerk: v }, L: N.logicaVan({ bajeswerk: v }) });
  return lijst;
}

test('1. een gespeelde ronde uit de browser geeft op de server dezelfde uitslag (elk spel, toets en tik, veel zaden)', () => {
  const lijst = spellen();
  assert.ok(lijst.length >= 20, 'alle spellen: ' + lijst.map(x => x.tabel).join(' '));
  const verslag = [];
  for (const sp of lijst) {
    assert.ok(sp.L, 'logica voor ' + sp.tabel);
    let treffers = 0, rondes = 0;
    for (let zaad = 1; zaad <= 12; zaad++) {
      for (const bron of ['toets', 'tik']) {
        const { u, kalibratie, opties } = speelInBrowser(sp.tabel, sp.L, zaad, bron, zaad % 3 === 0);
        if (u.reden === 'bezig') continue;                               // de browser werd nooit klaar (geen klok, Ruim)
        rondes++;
        const n = N.beoordeel({ tabel: sp.tabel, logica: sp.logica, opties, zaad, drukken: u.drukken, kalibratie,
          claim: { treffers: u.treffers, fouten: u.fouten, precies: u.precies }, duurServerMs: u.duur_ms + 4000 });
        const wat = `${sp.tabel} zaad ${zaad} ${bron}: browser ${JSON.stringify([u.treffers, u.fouten, u.precies, u.duur_ms, u.s])}, server ${JSON.stringify(n)}`;
        assert.equal(n.ok, true, wat);
        assert.deepEqual([n.u.treffers, n.u.fouten, n.u.precies, n.u.duur_ms], [u.treffers, u.fouten, u.precies, u.duur_ms], wat);
        const sBrowser = T.score(sp.tabel, Object.assign({}, u, { duur_ms: Math.max(u.duur_ms, T.stand(sp.tabel, opties).minDuurMs || 0) }), T.stand(sp.tabel, opties));
        assert.equal(n.u.s, sBrowser, wat);
        treffers += u.treffers;
      }
    }
    verslag.push(`${sp.tabel} ${rondes}/${treffers}`);
    assert.ok(rondes > 0, sp.tabel + ': geen enkele ronde klaar');
  }
  console.log('# rondes/treffers per spel: ' + verslag.join(', '));
});

test('2. een verzonnen perfecte uitslag zonder passende opname wordt geweigerd', () => {
  for (const sp of spellen()) {
    const { u, kalibratie, opties } = speelInBrowser(sp.tabel, sp.L, 5, 'toets', false);
    if (u.reden === 'bezig') continue;
    const st = T.stand(sp.tabel, opties);
    const perfect = { treffers: st.rondes, fouten: 0, precies: st.rondes };
    const basis = { tabel: sp.tabel, logica: sp.logica, opties, zaad: 5, kalibratie, duurServerMs: u.duur_ms + 4000 };
    // geen opname, een lege opname, of de echte opname met een betere uitslag
    assert.equal(N.beoordeel(Object.assign({}, basis, { drukken: null, claim: perfect })).ok, false, sp.tabel + ' zonder opname');
    const leeg = N.beoordeel(Object.assign({}, basis, { drukken: [], claim: perfect }));
    assert.ok(!leeg.ok || leeg.u.treffers === 0, sp.tabel + ' leeg');
    const n = N.beoordeel(Object.assign({}, basis, { drukken: u.drukken, claim: perfect }));
    if (st.rondes - u.treffers > N.VERSCHIL.TREFFERS) assert.deepEqual([n.ok, n.reden], [false, 'meer_dan_gespeeld'], sp.tabel);
    // een klein verschil (één treffer) is geen overtreding: de uitslag van de server geldt (FEITEN §13)
    const klein = N.beoordeel(Object.assign({}, basis, { drukken: u.drukken, claim: { treffers: u.treffers + 1, fouten: u.fouten, precies: u.precies } }));
    if (u.treffers < st.rondes) assert.deepEqual([klein.ok, klein.u.treffers], [true, u.treffers], sp.tabel + ' klein verschil');
    // drukken na het inleveren (in de toekomst), te veel drukken, rommel
    const toekomst = u.drukken.map(d => [d[0], d[1] + 600000].concat(d.slice(2)));
    if (toekomst.length) assert.equal(N.beoordeel(Object.assign({}, basis, { drukken: toekomst, claim: null })).ok, false, sp.tabel + ' toekomst');
    const veel = Array.from({ length: N.MAX_DRUKKEN + 1 }, (x, i) => ['druk', i]);
    assert.deepEqual(N.beoordeel(Object.assign({}, basis, { drukken: veel })).reden, 'opname');
    assert.deepEqual(N.beoordeel(Object.assign({}, basis, { drukken: [['druk', 'nu']] })).reden, 'opname');
    assert.deepEqual(N.beoordeel(Object.assign({}, basis, { drukken: [{ actie: 'druk' }] })).reden, 'opname');
  }
});

test('3. de duur: een opname die langer speelt dan het ticket open stond, telt niet', () => {
  const sp = spellen().find(x => x.tabel === 'lock');
  const { u, kalibratie, opties } = speelInBrowser('lock', sp.L, 3, 'toets', true);
  const n = N.beoordeel({ tabel: 'lock', logica: 'lock', opties, zaad: 3, drukken: u.drukken, kalibratie, duurServerMs: Math.max(0, u.duur_ms - 5000) });
  assert.equal(n.ok, false);
});
