'use strict';
/*
 * tests/sim/poort.test.js (pakket M2-25)
 * De balanspoort over het hele klikspel: elke regel van toetsEco en de lusregels slaat aan op een stand die hem breekt en
 * zwijgt op een stand die hem haalt, en `--streng` stopt met exitcode 1. Of de balans van nu goed is, zegt
 * `npm run sim -- --streng` (en docs/revamp/bouw/balans.md), niet deze test.
 * Draaien: node --test tests/sim/poort.test.js
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..', '..');
const SCRIPT = path.join(ROOT, 'scripts', 'sim', 'balans.js');
const B = require(SCRIPT);
const BRON = require(path.join(ROOT, 'scripts', 'sim', 'bronnen.js'));
const BAL = require(path.join(ROOT, 'gedeeld', 'balans.js'));

const st = (gem, se = 0) => ({ n: 4, gem, se, sd: se * 2 });
// een fase met klussen 60%, zaken 25%, baantjes 15%
const fase = () => ({ klussen: 600, zaken: 250, baantjes: 150, witwassen: -50 });
function groep(o) {
  return Object.assign({
    n: 4, dagen: 365, nietGehaald: 0, peetvader: st(85, 0.5), minPerDag: st(60), buitPerE: st(1.5, 0.002), klusPerE: st(1.08, 0.01),
    fasen: [fase(), fase(), fase()], bijMax: 1, bijI: st(0.149),
    verm: BAL.VERMOGEN.dagen.map((d, i) => st(BAL.VERMOGEN.gratis[i])), eind: { zaken: 9, panden: 5, woning: 'landgoed' },
    fouten: 0, foutVoorbeeld: []
  }, o);
}
function goed() {
  const z = {};
  const dag = { gelegenheid: 200, gewoon: 85, fanatiek: 65 };
  for (const type of Object.keys(BRON.TYPES)) {
    z[type] = {
      gratis: groep({ peetvader: st(dag[type], 0.5) }),
      vip: groep({ peetvader: st(dag[type] / 1.2, 0.5), verm: BAL.VERMOGEN.dagen.map((d, i) => st(BAL.VERMOGEN.vip[i])) }),
      hr: groep({ peetvader: st(dag[type] / 1.45, 0.5), verm: BAL.VERMOGEN.dagen.map((d, i) => st(BAL.VERMOGEN.hr[i])) })
    };
  }
  return z;
}
const fout = (r) => r.filter((x) => !x.ok).map((x) => x.id);

test('een stand die alles haalt geeft geen fout', () => {
  assert.deepEqual(fout(B.toetsEco(goed())), []);
});

test('tempo: gewone speler buiten 82-88, fanatiek te snel, een lid te snel of trager dan gratis', () => {
  const a = goed(); a.gewoon.gratis.peetvader = st(95, 0.5);
  assert.ok(fout(B.toetsEco(a)).includes('eco-tempo-gewoon-gratis'));
  const b = goed(); b.fanatiek.gratis.peetvader = st(50, 0.5);     // 85/50 = 1,7 > 1,5
  assert.ok(fout(B.toetsEco(b)).includes('eco-tempo-fanatiek-gratis'));
  const c = goed(); c.gewoon.hr.peetvader = st(50, 0.5);           // 85/50 = 1,7
  assert.ok(fout(B.toetsEco(c)).includes('eco-tempo-gewoon-hr'));
  const d = goed(); d.gelegenheid.vip.peetvader = st(220, 0.5);    // lid trager dan gratis
  assert.ok(fout(B.toetsEco(d)).includes('eco-tempo-gelegenheid-vip'));
  const e = goed(); e.gelegenheid.gratis.nietGehaald = 1;
  assert.ok(fout(B.toetsEco(e)).includes('eco-tempo-gelegenheid-gratis'));
});

test('aandeel: een bron boven 40% of klussen onder 40% in een fase slaat aan', () => {
  const a = goed(); a.gewoon.gratis.fasen[2] = { klussen: 450, zaken: 500, baantjes: 50 };
  assert.deepEqual(fout(B.toetsEco(a)), ['aandeel-gewoon-gratis']);
  const b = goed(); b.gelegenheid.hr.fasen[0] = { klussen: 350, baantjes: 350, doelen: 300 };
  assert.deepEqual(fout(B.toetsEco(b)), ['aandeel-gelegenheid-hr']);
  // putten tellen niet als bron
  const p = B.aandelen({ klussen: 100, witwassen: -30 });
  assert.equal(p.aandeel.klussen, 1);
  assert.equal(p.putten.witwassen, -0.3);
});

test('een lid met meer buit per energiepunt dan gratis plus 3% slaat aan; binnen de tolerantie niet', () => {
  const a = goed(); a.gewoon.vip.buitPerE = st(1.5 * 1.05, 0.002);
  assert.deepEqual(fout(B.toetsEco(a)), ['eco-lid-buit-gewoon-vip']);
  const b = goed(); b.fanatiek.hr.buitPerE = st(1.5 * 1.02, 0.002);
  assert.deepEqual(fout(B.toetsEco(b)), []);
});

test('bijverdiensten boven het plafond slaan aan', () => {
  const a = goed(); a.gewoon.hr.bijMax = 1.05;
  assert.deepEqual(fout(B.toetsEco(a)), ['bijverdienst-gewoon']);
  const b = goed(); for (const t of ['gratis', 'vip', 'hr']) b.fanatiek[t].bijI = st(0.18);
  assert.deepEqual(fout(B.toetsEco(b)), ['bijverdienst-fanatiek']);
});

test('geldband: boven RUIMTE × de band of te snelle groei slaat aan; de fanatiekeling krijgt RUIMTE_FANATIEK', () => {
  const a = goed(); a.gewoon.gratis.verm[3] = st(BAL.VERMOGEN.gratis[3] * 1.4);
  assert.deepEqual(fout(B.toetsEco(a)), ['geldband-gewoon-gratis']);
  const b = goed(); b.fanatiek.vip.verm = b.fanatiek.vip.verm.map((x) => st(x.gem * 1.9));
  assert.deepEqual(fout(B.toetsEco(b)), []);
  // groei: van de band op dag 60 naar 1,5 × de band op dag 84 (en daarmee ook erboven)
  const c = goed(); c.gewoon.gratis.verm[3] = st(BAL.VERMOGEN.gratis[3] * 1.5);
  assert.deepEqual(fout(B.toetsEco(c)), ['geldband-gewoon-gratis']);
  assert.match(B.toetsEco(c).find((x) => x.id === 'geldband-gewoon-gratis').tekst, /groeit harder: dag 60 tot 84/);
  // een inhaalslag onder de band is geen fout
  const e = goed(); e.gewoon.vip.verm[1] = st(1e6);
  assert.deepEqual(fout(B.toetsEco(e)), []);
  // ±25% op dag 84: ook te weinig is een fout (gewone speler)
  const f = goed(); f.gewoon.hr.verm[3] = st(BAL.VERMOGEN.hr[3] * 0.6);
  assert.deepEqual(fout(B.toetsEco(f)), ['geldband-gewoon-hr']);
});

test('klussen boven 1,10 × W per energiepunt voor de gewone speler slaan aan', () => {
  const a = goed(); a.gewoon.vip.klusPerE = st(1.2, 0.01);
  assert.deepEqual(fout(B.toetsEco(a)), ['eco-klus-W-vip']);
});

test('ongeldige stand slaat aan', () => {
  const a = goed(); a.gewoon.vip.fouten = 1; a.gewoon.vip.foutVoorbeeld = ['wit ongeldig'];
  assert.deepEqual(fout(B.toetsEco(a)), ['eco-invarianten']);
});

test('lussen: een positieve lus slaat aan, tenzij hij begrensd is; een witwasweg onder 12% slaat aan', () => {
  const r = B.lusRegels([{ id: 'x', naam: 'x', ev: 0.01, uitleg: '' }, { id: 'y', naam: 'y', ev: 0.5, uitleg: '', begrensd: 'plafond' },
    { id: 'z', naam: 'z', ev: 0, uitleg: '' }], [{ id: 'w', naam: 'w', kosten: 0.05 }, { id: 'v', naam: 'v', kosten: 0.12 }]);
  assert.deepEqual(fout(r), ['lus-x', 'witwas-min']);
});

test('de lussen van nu: alleen begrensde lussen zijn positief; geen weg van zwart naar wit onder 12%', () => {
  for (const l of BRON.lussen()) assert.ok(l.ev <= 0 || l.begrensd, `${l.id}: ${l.ev}`);
  // server/routes/winkel.js betaalt binnen 15 minuten terug in de geldsoort waarmee betaald is (M2-25)
  assert.equal(BRON.ROUTE_ZONDER_EXPORT.kleding.terugMunt, 'betaald');
  assert.deepEqual(BRON.witwasWegen().filter((x) => x.kosten < 0.12).map((x) => x.id), []);
});

test('--streng stopt met exitcode 1 als een lid meer buit krijgt, en de regel staat in het rapport', () => {
  const p = spawnSync(process.execPath, [SCRIPT, '--streng', '--stijlen', 'eco', '--eco-bots', '1', '--eco-dagen', '20',
    '--kernen', '1', '--vals', 'lidBuit=1.25'], { encoding: 'utf8', timeout: 300000 });
  assert.equal(p.status, 1, p.stderr);
  assert.match(p.stdout, /FOUT {2}eco-lid-buit-gewoon-vip/);
  assert.match(p.stdout, /FOUT {2}eco-lid-buit-fanatiek-hr/);
  assert.match(p.stdout, /Geldlussen/);
});

test('--eco-bots en --eco-dagen worden gecontroleerd', () => {
  assert.throws(() => B.leesArgs(['--eco-bots', '0']), /eco-bots/);
  const a = B.leesArgs(['--snel']);
  assert.equal(a.ecoBots, 2);
  assert.equal(B.opdrachten(Object.assign(a, { stijlen: ['eco'] })).length, 2 * 9);
});
