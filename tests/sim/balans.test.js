'use strict';
/*
 * tests/sim/balans.test.js (pakket M1-04)
 * De poort: elke vaste regel slaat aan op een stand die hem breekt, de regels zonder toeval kloppen met gedeeld/regels,
 * de uitslag hangt niet af van het aantal kernen, en `--streng` stopt met exitcode 1 bij een valse regel.
 * Deze test zegt niets over of de balans van nu goed is; dat doet `npm run sim -- --streng`.
 * Draaien: node --test tests/sim/balans.test.js
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..', '..');
const SCRIPT = path.join(ROOT, 'scripts', 'sim', 'balans.js');
const B = require(SCRIPT);

// Een samenvatting die alle regels haalt; elke test maakt er één regel kapot.
function st(gem, se) { return { n: 16, gem, se, sd: se * 4 }; }
function groep(o) {
  return Object.assign({
    n: 16, nietGehaald: 0, peetvader: st(85, 0.3),
    rangDag: [], rangMin: [st(9, 0.2), st(25, 0.5), st(500, 5)], rang1VoorLeeg: 16, rang3Dag1: 16,   // rang 1 binnen 15 min (M2-25)
    buitPerE: st(1.40, 0.004), energiePerDag: st(900, 2), celUurPerDag: st(1, 0.1), aandeelBuiten: st(0.25, 0.01),
    actiefNa60: 1e9, passiefNa60: 0, langGenoeg: 16, fouten: 0, foutVoorbeeld: []
  }, o);
}
function goed() {
  return {
    kern: { gratis: groep(), vip: groep({ peetvader: st(70, 0.3) }), hr: groep({ peetvader: st(59, 0.3) }) },
    vaker: { gratis: groep({ peetvader: st(83, 0.3) }), vip: groep({ peetvader: st(69, 0.3) }), hr: groep({ peetvader: st(58, 0.3) }) },
    stamper: { gratis: groep({ buitPerE: st(0.9, 0.01) }), vip: groep({ buitPerE: st(0.9, 0.01) }), hr: groep({ buitPerE: st(0.9, 0.01) }) },
    perfect: { gratis: groep({ buitPerE: st(1.8, 0.01) }), vip: groep({ buitPerE: st(1.8, 0.01) }), hr: groep({ buitPerE: st(1.8, 0.01) }) }
  };
}
const fout = (regels) => regels.filter((x) => !x.ok).map((x) => x.id);

test('een stand die alles haalt geeft geen fout', () => {
  assert.deepEqual(fout(B.toets(goed())), []);
});

test('tempo naar Peetvader buiten de band slaat aan (gratis, VIP en High roller)', () => {
  const s = goed(); s.kern.gratis.peetvader = st(97, 0.3);      // band 80-95 sinds M2-25
  assert.ok(fout(B.toets(s)).includes('tempo-gratis'));
  const s2 = goed(); s2.kern.vip.peetvader = st(80, 0.3);      // 85/80 = 1,06: te weinig verschil
  assert.ok(fout(B.toets(s2)).includes('tempo-vip'));
  const s3 = goed(); s3.kern.hr.peetvader = st(50, 0.3);       // 85/50 = 1,7: te veel
  assert.ok(fout(B.toets(s3)).includes('tempo-hr'));
  const s4 = goed(); s4.kern.gratis.nietGehaald = 1;
  assert.ok(fout(B.toets(s4)).includes('tempo-gratis'));
});

test('vaker kijken dan 5 keer per dag mag hooguit 5% schelen', () => {
  const s = goed(); s.vaker.gratis.peetvader = st(75, 0.3);
  assert.deepEqual(fout(B.toets(s)), ['vaker-gratis']);
});

test('een lid dat meer buit per energiepunt haalt, slaat aan; binnen 4 standaardfouten niet', () => {
  const s = goed(); s.kern.hr.buitPerE = st(1.45, 0.004);
  assert.deepEqual(fout(B.toets(s)), ['lid-buit-kern-hr']);
  const s2 = goed(); s2.kern.vip.buitPerE = st(1.41, 0.004);   // verschil 0,01 < 4 × 0,0057
  assert.deepEqual(fout(B.toets(s2)), []);
});

test('passief inkomen boven de afgesproken verhouding slaat aan', () => {
  const s = goed(); s.kern.gratis.passiefNa60 = 1.2e9;
  assert.deepEqual(fout(B.toets(s)), ['passief-gratis']);
});

test('stampen dat loont en perfect spel dat niet loont slaan aan', () => {
  const s = goed(); s.stamper.vip.buitPerE = st(1.40, 0.01);
  // de stamper met VIP haalt nu ook meer dan de gratis stamper: die regel slaat terecht mee aan
  assert.deepEqual(fout(B.toets(s)).sort(), ['lid-buit-stamper-vip', 'stampen-stamper-vip']);
  const s2 = goed(); for (const t of ['gratis', 'vip', 'hr']) s2.perfect[t].buitPerE = st(1.40, 0.01);
  assert.deepEqual(fout(B.toets(s2)), ['goed-spelen-perfect-gratis', 'goed-spelen-perfect-vip', 'goed-spelen-perfect-hr']);
});

test('eerste uur en invarianten slaan aan', () => {
  const s = goed(); s.kern.gratis.rangMin[1] = st(70, 1);
  assert.deepEqual(fout(B.toets(s)), ['eerste-uur-gratis']);
  const s2 = goed(); s2.kern.vip.rang1VoorLeeg = 15;
  assert.deepEqual(fout(B.toets(s2)), ['eerste-uur-vip']);
  const s3 = goed(); s3.kern.hr.fouten = 2; s3.kern.hr.foutVoorbeeld = ['negatief geld'];
  assert.deepEqual(fout(B.toets(s3)), ['invarianten']);
});

test('regels zonder toeval: promotie verlaagt nooit, beste klus in de band, spelen loont, uurinkomen ≤ ×1,6', () => {
  const r = B.vasteRegels();
  assert.deepEqual(r.slice(0, 4).map((x) => x.id), ['promotie', 'beste-klus', 'spelen', 'uurinkomen']);
  for (const x of r.slice(0, 4)) assert.ok(x.ok, `${x.id}: ${x.tekst}`);
  // daarna de geldlussen en de witwaswegen (M2-25, tests/sim/poort.test.js)
  assert.ok(r.slice(4).every((x) => x.id.startsWith('lus-') || x.id === 'witwas-min'));
});

test('statistiek: gemiddelde, standaardfout en verhouding', () => {
  const s = B.stat([1, 2, 3, 4]);
  assert.equal(s.gem, 2.5);
  assert.ok(Math.abs(s.se - Math.sqrt(5 / 3) / 2) < 1e-12);
  const v = B.verhouding(st(85, 0), st(70, 0));
  assert.ok(Math.abs(v.q - 85 / 70) < 1e-12);
  assert.equal(v.se, 0);
});

test('de uitslag hangt niet af van het aantal kernen', async () => {
  const a = B.leesArgs(['--snel', '--stijlen', 'perfect', '--zaad', 'k']);
  const lijst = B.opdrachten(a).map((o) => Object.assign(o, { dagen: 12 }));
  const een = await B.draai(lijst, 1);
  const twee = await B.draai(lijst, 2);
  assert.deepEqual(twee, een);
});

test('--streng stopt met exitcode 1 als een lid meer buit krijgt, en de regel staat in het rapport', () => {
  const p = spawnSync(process.execPath, [SCRIPT, '--streng', '--snel', '--stijlen', 'perfect', '--dagen', '40',
    '--vals', 'lidBuit=1.25'], { encoding: 'utf8', timeout: 120000 });
  assert.equal(p.status, 1, p.stderr);
  assert.match(p.stdout, /FOUT {2}lid-buit-kern-vip/);
  assert.match(p.stdout, /FOUT {2}lid-buit-kern-hr/);
});

test('zonder --streng is de exitcode 0, ook als een regel breekt', () => {
  const p = spawnSync(process.execPath, [SCRIPT, '--snel', '--stijlen', 'perfect', '--dagen', '40', '--vals', 'passiefI=3'],
    { encoding: 'utf8', timeout: 120000 });
  assert.equal(p.status, 0, p.stderr);
  assert.match(p.stdout, /FOUT {2}passief-gratis/);
  assert.match(p.stdout, /goed {2}lid-buit-kern-vip/);   // zonder valse regel haalt een lid niet meer buit
  assert.match(p.stdout, /goed {2}lid-buit-kern-hr/);
});

test('onbekende optie geeft een duidelijke fout', () => {
  assert.throws(() => B.leesArgs(['--onzin']), /onbekende optie/);
});
