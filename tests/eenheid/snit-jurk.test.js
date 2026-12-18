// M3-K deel A: snitfamilie jurk (public/klik/src/persoon/snit/jurk.js).
// Draaien: node --test tests/eenheid/snit-jurk.test.js
// Elke snit en elke kleurvariant uit de catalogus tekent in voor, zij en achter op vier lichaamsbouwen zonder fout; de vormen
// zijn geldig voor beide uitgangen (SVG en canvas); de stof dekt de ankers (geen gaten bij schouder, taille en benen);
// laag en midden detail werken; een volledige persoon blijft binnen het tijdsbudget.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

const R = path.join(__dirname, '..', '..');
const P = require(path.join(R, 'gedeeld', 'persoon', 'persoon.js'));
const C = require(path.join(R, 'gedeeld', 'persoon', 'catalogus.js'));
const L = require(path.join(R, 'public', 'klik', 'src', 'persoon', 'persoon-lijst.js'));
const Sn = require(path.join(R, 'public', 'klik', 'src', 'persoon', 'snit', 'register.js'));
require(path.join(R, 'public', 'klik', 'src', 'persoon', 'snit', 'jurk.js'));

const FAMILIE = 'jurk';
const KANTEN = ['voor', 'zij', 'achter'];
const BOUWEN = [
  P.maak({ figuur: 'm', bouw: 'smal', lengte: 4, huid: 'h02' }),
  P.maak({ figuur: 'v', bouw: 'gemiddeld', lengte: 0, huid: 'h07' }),
  P.maak({ figuur: 'm', bouw: 'stevig', lengte: 2, huid: 'h12', houding: 'breed' }),
  P.maak({ figuur: 'v', bouw: 'breed', lengte: 3, huid: 'h05' }),
];
const GETAL = /-?\d*\.?\d+(?:e-?\d+)?/g;
const h = L._hulp;
const snitten = Sn.FAMILIES[FAMILIE].snitten;
const STUKKEN = C.STUKKEN.filter((s) => snitten.includes(s.snit));

function teken(persoon, aan, kant, lod) {
  const spec = P.spec(persoon, aan);
  const k = L.kader(spec, { kant });
  const V = Sn.verzamel(kant, lod, L.Z);
  const rest = Sn.tekenAlles(V, k, spec, { kant, h, huid: L.tonenHuid(spec.huid), spec });
  return { V, rest, spec, A: Sn.ankers(k, kant) };
}
function geldig(it, waar) {
  assert.ok(Number.isFinite(it.z), `${waar}: laag ${it.laag} zonder z`);
  assert.ok(['v', 'f', 's'].includes(it.t), `${waar}: onbekende opdracht ${it.t}`);
  const pad = (d, w) => {
    assert.ok(typeof d === 'string' && /^M/.test(d), `${w}: pad begint niet met M`);
    assert.ok(!/NaN|undefined|Infinity/.test(d), `${w}: kapot pad`);
    assert.ok(!/[AaHhVvSsTtmlcqz]/.test(d.replace(/e-?\d/g, '')), `${w}: relatieve of niet te verschuiven opdracht`);
    assert.equal((d.match(GETAL) || []).length % 2, 0, `${w}: oneven aantal getallen`);
  };
  pad(it.d, `${waar} ${it.laag}`);
  if (it.lijnD) pad(it.lijnD, `${waar} ${it.laag} lijn`);
  if (it.t === 'v') for (const c of ['b', 'h', 's', 'd', 'r', 'l']) assert.match(it.k[c], /^#[0-9a-f]{6}$/, `${waar}: kleur ${c}`);
  else assert.match(it.c, /^#[0-9a-f]{6}$/, `${waar}: kleur`);
  for (const x of it.in || []) {
    if (x.t === 'f' || x.t === 's') { pad(x.d, `${waar} ${it.laag} detail`); assert.match(x.c, /^#[0-9a-f]{6}$/); assert.ok(x.a >= 0 && x.a <= 1); }
  }
}
// Een pad als veelhoek (de bezierpunten liggen dicht bij de kromme: glad() maakt korte bogen).
function veelhoeken(d) {
  const uit = []; let cur = null;
  for (const m of d.matchAll(/([MLCQZ])([^MLCQZ]*)/g)) {
    const g = (m[2].match(GETAL) || []).map(Number);
    if (m[1] === 'M') { cur = []; uit.push(cur); }
    for (let i = 0; i + 1 < g.length; i += 2) cur.push([g[i], g[i + 1]]);
  }
  return uit;
}
function binnen(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const gedekt = (p, items) => items.some((it) => veelhoeken(it.d).some((poly) => binnen(p, poly)));
const aanVoor = (s, v) => { const a = { [s.plek]: { id: s.id, variant: v.id } }; return a; };

// Besluit eigenaar 18 dec: één man, geen jurken of rokken meer in de catalogus (PC2). De snitten blijven tot de tekenaars ze opruimen.
const GEEN = STUKKEN.length ? false : 'geen jurken of rokken meer in de catalogus (besluit eigenaar 18 dec)';
test(`${FAMILIE}: elke snit en elke variant tekent in voor, zij en achter op vier bouwen`, { skip: GEEN }, () => {
  assert.ok(STUKKEN.length > 0, 'geen stukken in deze familie');
  let n = 0;
  for (const s of STUKKEN) for (const v of s.varianten) for (const p of BOUWEN) for (const kant of KANTEN) {
    const waar = `${s.id}/${v.id}/${p.lijf.figuur}-${p.lijf.bouw}/${kant}`;
    const { V, rest } = teken(p, aanVoor(s, v), kant, 2);
    assert.equal(rest.length, 0, `${waar}: snit ${s.snit} niet getekend`);
    assert.ok(V.items.some((it) => it.t === 'v' && it.deel !== 'huid'), `${waar}: geen stof getekend`);
    for (const it of V.items) geldig(it, waar);
    n++;
  }
  assert.ok(n >= STUKKEN.length * 12);
});

test(`${FAMILIE}: laag en midden detail (96 en 200 px) tekenen, laag zonder randlicht en met minder detail`, () => {
  for (const s of STUKKEN) for (const kant of KANTEN) {
    const v = s.varianten[s.varianten.length - 1];
    const laag = teken(BOUWEN[1], aanVoor(s, v), kant, 0).V, midden = teken(BOUWEN[1], aanVoor(s, v), kant, 1).V, hoog = teken(BOUWEN[1], aanVoor(s, v), kant, 2).V;
    for (const it of laag.items.concat(midden.items)) geldig(it, `${s.id}/${kant}`);
    assert.ok(laag.items.filter((it) => it.t === 'v').every((it) => !it.rw && !it.hx), `${s.id}/${kant}: randlicht op laag detail`);
    const tel = (V) => V.items.reduce((a, it) => a + 1 + (it.in ? it.in.length : 0), 0);
    assert.ok(tel(laag) <= tel(hoog), `${s.id}/${kant}: laag detail tekent meer dan hoog`);
  }
});

test(`${FAMILIE}: de stof dekt de ankers (geen gaten bij schouder, taille en benen)`, () => {
  const K = Sn.kleding;
  for (const s of STUKKEN) for (const p of BOUWEN) for (const kant of KANTEN) {
    const { V, A } = teken(p, aanVoor(s, s.varianten[0]), kant, 1);
    const stof = V.items.filter((it) => it.t === 'v' && it.deel !== 'huid');
    const punten = [];
    const romp = s.plek !== 'broek' && !/^rok/.test(s.snit);
    if (romp && !/^(croptop)$/.test(s.snit)) {
      const onder = /hemd|bodywarmer|tacvest|hesje/.test(s.snit) ? 3.6 : 2.6;
      for (const t of [onder, 4.5, 5.5, 6.5]) for (const u of kant === 'zij' ? [-0.6, 0, 0.6] : [-0.7, -0.3, 0, 0.3, 0.7]) {
        if (kant === 'voor' && /jack|bomber|leer|bontjas|hesje/.test(s.snit) && Math.abs(u) < 0.35) continue;   // open jas
        if (kant === 'voor' && s.snit === 'colbert' && Math.abs(u) < 0.3 && t < 5.5) continue;                    // V van het revers
        if (kant === 'voor' && s.snit === 'trench' && Math.abs(u) < 0.4 && t < 4.5) continue;
        if (kant === 'voor' && s.snit === 'blouse' && Math.abs(u) < 0.3 && t < 5) continue;
        punten.push(K.op(A, t, u));
      }
    }
    if (s.plek === 'broek' || s.snit === 'overall' || s.snit === 'regenpak') {
      const P2 = (Sn.FAMILIES.broek && Sn.FAMILIES.broek.P[s.snit]) || {};
      const eind = /^rok/.test(s.snit) ? 0.45 : P2.eind ? Math.min(1.85, P2.eind - 0.15) : 1.85;
      for (const sg of [-1, 1]) for (let t = 0.15; t <= eind; t += 0.3) punten.push(K.beenOp(A.been[sg], t));
    }
    for (const q of punten) assert.ok(gedekt(q, stof), `${s.id}/${p.lijf.figuur}-${p.lijf.bouw}/${kant}: gat bij ${q.map((x) => x.toFixed(1))}`);
  }
});

test(`${FAMILIE}: volledige persoon binnen het tijdsbudget van de tekenaar`, () => {
  // Budget van de tekenaartest (tests/visueel/persoon-teken.test.js): tekenlijst ≤ 16 ms bij 4× vertraging. De kleding krijgt
  // daarvan een kwart: ≤ 6 ms in Node zonder vertraging, gemiddelde processortijd over 15 keer na opwarmen, voor de zwaarste variant van elk stuk.
  const extra = { bovenlijf: { id: 'tee', variant: 'wit' }, broek: { id: 'spijker', variant: 'blauw' }, jas: { id: 'bomber', variant: 'zwart' } };
  for (const s of STUKKEN) {
    const v = s.varianten.find((x) => x.pat) || s.varianten[0];
    const aan = Object.assign({}, extra, aanVoor(s, v));
    const spec = P.spec(BOUWEN[0], aan), k = L.kader(spec, { kant: 'voor' }), huid = L.tonenHuid(spec.huid);
    const ctx = { kant: 'voor', h, huid, spec };
    for (let i = 0; i < 5; i++) Sn.tekenAlles(Sn.verzamel('voor', 2, L.Z), k, spec, ctx);     // opwarmen
    // processortijd van dit proces (niet de wandklok): op een drukke machine telt alleen ons eigen werk
    const c0 = process.cpuUsage();
    for (let i = 0; i < 15; i++) Sn.tekenAlles(Sn.verzamel('voor', 2, L.Z), k, spec, ctx);
    const c1 = process.cpuUsage(c0), ms = (c1.user + c1.system) / 1000 / 15;
    assert.ok(ms <= 6, `${s.id}/${v.id}: kleding ${ms.toFixed(2)} ms (traag als de machine druk is)`);
  }
});
