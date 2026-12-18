'use strict';
// PC5 (18 december): het lichaam van de man, zijn ankers, houdingen en het register van snitten (public/klik/src/persoon/man/).
// Node met een nep-canvas: alleen het rekenwerk, geen pixels (die toetst tests/visueel/persoon-teken.test.js).
//  1. ankers: elke naam bestaat in elk aanzicht en op elke leeftijd, met eindige getallen; paren hebben .l en .r; van opzij is
//     een paar ook zelf een punt (de nabije kant); de man wordt breder in de taille met de leeftijd;
//  2. houdingen: elke houding van de minigames, elk beeld van een cyclus: eindige ankers, de voet die staat op de vloer, bij
//     lopen en rennen zwaait de arm tegen het been in;
//  3. register: een snit meldt zich aan met plek; snitVan kiest id, dan snitnaam, dan het dichtstbijzijnde stuk op dezelfde plek
//     en laag; de wachtrij van vóór het register wordt leeggelezen; de volgorde van de plekken klopt;
//  4. de man tekent in elke houding en elk aanzicht zonder fout (ook met een kapotte snit: die slaat hij over).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..', '..');
const MAN = path.join(ROOT, 'public/klik/src/persoon/man');

function nepCanvas() {
  const leeg = () => {};
  class Path2D { constructor() { this.n = 0; } moveTo() { this.n++; } lineTo() { this.n++; } bezierCurveTo() { this.n++; } quadraticCurveTo() { this.n++; } closePath() {} addPath() {} ellipse() { this.n++; } rect() { this.n++; } arc() { this.n++; } }
  global.Path2D = Path2D;
  global.DOMMatrix = function DOMMatrix() {};
  const grad = { addColorStop: leeg };
  let m = { a: 2, b: 0, c: 0, d: 2, e: 0, f: 0 };
  const ctx = new Proxy({}, { get: (t, k) => {
    if (k in t) return t[k];
    if (k === 'getTransform') return () => m;
    if (/Gradient$/.test(k)) return (...a) => { if (a.some((x) => !Number.isFinite(x))) throw new Error('non-finite ' + k); return grad; };
    return leeg;
  }, set: (t, k, v) => { t[k] = v; return true; } });
  global.OffscreenCanvas = function (w, h) { return { width: w, height: h, getContext: () => ctx }; };
  return ctx;
}
let M = null, CTX = null;
function laad() {
  if (M) return M;
  CTX = nepCanvas();
  global.OW = {};
  require(path.join(ROOT, 'gedeeld/persoon/leeftijd.js'));
  // een snit die zich aanmeldt vóór het register (zoals PC6/PC7 deden): komt uit de wachtrij
  global.OW.Man = { wachtrij: [['proefwacht', { plek: 'riem', voor() {} }]] };
  for (const f of ['man-kern.js', 'man-hoofd.js', 'man-haar.js', 'man-kleding.js', 'man-lijf.js']) {
    vm.runInThisContext(fs.readFileSync(path.join(MAN, f), 'utf8'), { filename: f });
  }
  M = global.OW.Man;
  return M;
}

const NAMEN = ['kruin', 'voorhoofd', 'oog', 'oor', 'neus', 'mond', 'kin', 'nek', 'nekZij', 'schouder', 'oksel', 'borst', 'elleboog', 'pols',
  'knokkel', 'vinger', 'taille', 'heup', 'kruis', 'knie', 'enkel', 'zool', 'teen'];
const PAREN = ['oog', 'oor', 'nekZij', 'schouder', 'oksel', 'elleboog', 'pols', 'knokkel', 'vinger', 'heup', 'knie', 'enkel', 'zool', 'teen'];
const eindig = (p) => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]);

test('ankers: elke naam, elk aanzicht, elke leeftijd; paren met .l en .r', () => {
  const Man = laad();
  for (const kant of ['voor', 'zij', 'achter']) {
    for (let trap = 0; trap < 5; trap++) {
      const a = Man.ankers(trap, kant);
      for (const n of NAMEN) {
        assert.ok(a[n], `${kant} ${trap}: ${n}`);
        if (PAREN.includes(n)) {
          assert.ok(eindig(a[n].l) && eindig(a[n].r), `${kant} ${trap}: ${n}.l/.r`);
          if (kant === 'zij') assert.ok(eindig(a[n]), `zij: ${n} is ook zelf een punt`);
        } else assert.ok(eindig(a[n]), `${kant} ${trap}: ${n}`);
      }
      for (const b of ['nek', 'schouder', 'borst', 'taille', 'heup', 'bovenarm', 'onderarm', 'pols', 'dij', 'kuit', 'enkel']) assert.ok(a.b[b] > 0, b);
      assert.ok(a.vingers.l.ring && a.vingers.r.duim.length === 4, 'vingers voor ringen');
      assert.equal(a.zool.l[1], 750, 'op de vloer');
    }
  }
  assert.ok(Man.ankers(4, 'voor').b.taille > Man.ankers(0, 'voor').b.taille, 'ouder: zwaarder in de taille');
  assert.ok(Man.ankers(0, 'voor').schouder.l[0] > 0 && Man.ankers(0, 'voor').schouder.r[0] < 0, '.l rechts op het scherm');
});

test('houdingen: eindig, de voet die staat op de vloer, armen tegen de benen in', () => {
  const Man = laad();
  const KANT = { 'sp-juichen': 'voor', 'sp-juichen2': 'voor', 'sp-balen': 'voor', 'sp-balen2': 'voor' };
  for (const h of Man.HOUDINGEN) {
    for (let f = 0; f < 8; f++) {
      for (const kant of [KANT[h] || 'zij', 'voor', 'achter']) {
        const a = Man.ankers(1, kant, h, f);
        for (const n of NAMEN) {
          const p = PAREN.includes(n) ? [a[n].l, a[n].r] : [a[n]];
          for (const q of p) assert.ok(eindig(q), `${h}:${f} ${kant} ${n}`);
        }
        const laagst = Math.max(a.zool.l[1], a.zool.r[1]);
        if (h !== 'sp-springen' && h !== 'rennen') assert.ok(laagst > 738 && laagst < 790, `${h}:${f} ${kant}: voet op de vloer (${laagst.toFixed(1)})`);
      }
    }
  }
  // lopen opzij: als het nabije been naar voren staat (kleinere x), staat de nabije arm naar achteren
  for (const naam of ['lopen', 'rennen']) {
    const a = Man.ankers(1, 'zij', naam, 2);
    const beenVoor = a.enkel.l[0] < a.enkel.r[0], armVoor = a.pols.l[0] < a.pols.r[0];
    assert.notEqual(beenVoor, armVoor, `${naam}: arm tegen het been in`);
  }
  assert.equal(Man.ankers(1, 'voor', 'zakken').handVorm.l, 'zak', 'handen in de zakken');
});

test('register: aanmelden, kiezen, terugvallen, wachtrij, volgorde', () => {
  const Man = laad();
  assert.ok(Man.SNITTEN.proefwacht, 'de wachtrij is leeggelezen');
  assert.throws(() => Man.snit('zonderplek', {}), /plek/);
  for (const n of ['jeans', 'pantalon', 'sneaker', 'kist', 'net', 'hoodie', 'col', 'overhemd', 'bomber', 'leer', 'colbert', 'overjas', 'ketting', 'horloge']) assert.ok(Man.SNITTEN[n], n);
  const id = Man.snit('proef-id', { plek: 'jas', voor() {} });
  assert.equal(Man.snitVan({ plek: 'jas', id: 'proef-id', snit: 'bomber' }).def, id, 'het id gaat voor de snitnaam');
  assert.equal(Man.snitVan({ plek: 'jas', id: 'bomber', snit: 'bomber' }).naam, 'bomber');
  assert.equal(Man.snitVan({ plek: 'jas', id: 'onbekend', snit: 'leer' }).naam, 'leer', 'snitnaam');
  const terug = Man.snitVan({ plek: 'jas', id: 'gilet', snit: 'gilet', laag: 'midden' });
  assert.equal(terug.echt, false, 'geen eigen snit: terugval');
  assert.equal(terug.def.plek, 'jas', 'terugval op dezelfde plek');
  assert.equal(Man.snitVan({ plek: 'mond', id: 'grill', snit: 'grill' }), null, 'een plek zonder snit tekent niets');
  assert.equal(Man.snitVan({ plek: 'broek', id: 'x', snit: 'jas' }).def.plek, 'broek', 'een snitnaam van een andere plek telt niet');
  const L = Man.LAAG;
  assert.ok(L.schoenen < L.broek && L.broek < L.bovenlijf && L.bovenlijf < L.jas && L.jas < L.overjas && L.overjas < L.handen && L.handen < L.pols, 'volgorde');
  for (const o of ['straat', 'midden', 'top']) for (const p of ['broek', 'schoenen', 'bovenlijf']) assert.ok(Man.OUTFITS[o].some((s) => s.plek === p), `${o}: ${p}`);
  delete Man.SNITTEN['proef-id'];
});

test('de man tekent in elke houding en elk aanzicht zonder fout; een kapotte snit slaat hij over', () => {
  const Man = laad();
  Man.fouten = [];
  for (const h of [null].concat(Man.HOUDINGEN)) {
    for (const kant of ['voor', 'zij', 'achter']) {
      for (const outfit of ['straat', 'midden', 'top']) {
        const r = Man.teken(CTX, { huid: 'h07', haar: { snit: 'krul', kleur: 'zwart' }, baard: 'kort', leeftijd: 3, outfit }, { kant, houding: h, fase: 3, hoogte: 192 });
        assert.ok(Number.isFinite(r.ms));
      }
    }
  }
  assert.deepEqual(Man.fouten, [], 'geen fouten in de voorbeeldsnitten');
  Man.snit('kapot', { plek: 'nek', voor() { throw new Error('stuk'); }, zij() { throw new Error('stuk'); } });
  Man.teken(CTX, { leeftijd: 1, stukken: [{ plek: 'nek', id: 'kapot', snit: 'kapot' }] }, { hoogte: 192 });
  assert.equal(Man.fouten.length, 1, 'de fout is genoteerd, de man is getekend');
  delete Man.SNITTEN.kapot;
  Man.fouten = null;
});

test('de snitten van de kleermakers laden in elke volgorde (de bundel neemt de map op alfabet) en tekenen zonder fout', () => {
  const Man = laad();
  const snitten = fs.readdirSync(MAN).filter((f) => /^snit-.*\.js$/.test(f)).sort();
  for (const f of snitten.slice().reverse().concat(snitten)) vm.runInThisContext(fs.readFileSync(path.join(MAN, f), 'utf8'), { filename: f });
  assert.ok(Object.keys(Man.SNITTEN).length > 20, 'snitten aangemeld');
  Man.fouten = [];
  for (const kant of ['voor', 'zij', 'achter']) for (const h of [null, 'lopen', 'armen']) {
    for (const outfit of ['straat', 'midden', 'top']) Man.teken(CTX, { leeftijd: 2, outfit }, { kant, houding: h, fase: 2, hoogte: 192 });
  }
  assert.deepEqual(Man.fouten, [], 'geen fouten in de snitten');
  Man.fouten = null;
});
