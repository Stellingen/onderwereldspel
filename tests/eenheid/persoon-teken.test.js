// M1-17: de tekenlijst van de persoon en de SVG-uitgang (public/klik/src/persoon/persoon-lijst.js en persoon-svg.js).
// Draaien: node --test tests/eenheid/persoon-teken.test.js
// De canvasuitgang, de bitmaps, de sprites, het pixelverschil SVG tegen canvas en de tijd bij 4× vertraging staan in de
// Playwright-test tests/visueel/persoon-teken.test.js (die hebben een browser nodig).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

const P = require(path.join(__dirname, '..', '..', 'gedeeld', 'persoon', 'persoon.js'));
const L = require(path.join(__dirname, '..', '..', 'public', 'klik', 'src', 'persoon', 'persoon-lijst.js'));
const S = require(path.join(__dirname, '..', '..', 'public', 'klik', 'src', 'persoon', 'persoon-svg.js'));

const BEELDEN = ['heel', 'buste', 'hoofd'];
const STEMMINGEN = ['rustig', 'blij', 'boos', 'gespannen', 'bang', 'pijn'];
const GETAL = /-?\d*\.?\d+/g;

function controleerLijst(l) {
  assert.equal(l.soort, 'lijst');
  assert.ok(l.items.length > 10, 'te weinig opdrachten: ' + l.items.length);
  let z = -Infinity;
  for (const it of l.items) {
    assert.ok(Number.isFinite(it.z), 'laag zonder z: ' + it.laag);
    assert.ok(it.z >= z, 'niet op z gesorteerd bij ' + it.laag); z = it.z;
    assert.ok(['v', 'f', 's', 'rg'].includes(it.t));
    if (it.d != null) {
      assert.ok(!/NaN|undefined|Infinity/.test(it.d), 'kapot pad in ' + it.laag);
      assert.ok(/^M/.test(it.d), 'pad begint niet met M in ' + it.laag);
      assert.ok(!/[AaHhVvSsTt]/.test(it.d.replace(/e-?\d/g, '')), 'pad met opdracht die niet te verschuiven is in ' + it.laag);
      assert.equal((it.d.match(GETAL) || []).length % 2, 0, 'oneven aantal getallen in ' + it.laag);
    }
    for (const x of it.in || []) if (x.d) assert.ok(!/NaN|undefined/.test(x.d), 'kapot detail in ' + it.laag);
    for (const kl of [it.c, it.k && it.k.b, it.k && it.k.s, it.k && it.k.l]) if (kl) assert.match(kl, /^#[0-9a-f]{6}$/);
  }
}

test('elk van de acht voorbeeldpersonen tekent zonder fout in heel, buste en hoofd, met elke stemming', () => {
  for (const p of P.VOORBEELDEN) {
    const spec = P.spec(p);
    for (const beeld of BEELDEN) {
      for (const stemming of [undefined].concat(STEMMINGEN)) {
        const l = L.lijst(spec, { beeld, stemming });
        controleerLijst(l);
        const svg = S.naarSvg(l);
        assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'));
        assert.ok(!/NaN|undefined/.test(svg));
        const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
        assert.equal(new Set(ids).size, ids.length, 'dubbele ids');
        assert.ok(!/<(filter|mask|foreignObject)/.test(svg), 'filter, mask of foreignObject in de SVG');
        assert.ok(!/ opacity=/.test(svg), 'opacity op een groep');
      }
    }
  }
});

test('zelfde persoon, zelfde tekst: de uitgang is deterministisch', () => {
  const p = P.VOORBEELDEN[3];
  assert.equal(S.svg(p, { beeld: 'heel' }), S.svg(P.spec(p), { beeld: 'heel' }));
  assert.notEqual(S.svg(P.VOORBEELDEN[3], { beeld: 'heel' }), S.svg(P.VOORBEELDEN[4], { beeld: 'heel' }));
});

test('buste en hoofd laten weg wat buiten de uitsnede valt', () => {
  for (const p of P.VOORBEELDEN) {
    const heel = L.lijst(p, { beeld: 'heel' }), buste = L.lijst(p, { beeld: 'buste' }), hoofd = L.lijst(p, { beeld: 'hoofd' });
    assert.ok(heel.items.some((it) => it.laag === 'schoenen'));
    assert.ok(!buste.items.some((it) => it.laag === 'schoenen' || it.laag === 'grond'), 'schoenen in de buste');
    assert.ok(!hoofd.items.some((it) => it.laag === 'broek' || it.laag === 'handen'), 'broek of handen in het hoofd');
    // bij hetzelfde detail tekent de buste minder (het lijf onder de borst valt weg)
    assert.ok(L.lijst(p, { beeld: 'buste', lod: 'hoog' }).items.length < L.lijst(p, { beeld: 'heel', lod: 'hoog' }).items.length);
  }
});

test('basiskleding: niemand is naakt; jas waar de voorbeeldkleding er een heeft', () => {
  P.VOORBEELDEN.forEach((p, i) => {
    const lagen = new Set(L.lijst(p, { beeld: 'heel' }).items.map((it) => it.laag));
    for (const l of ['bovenlijf', 'mouwen', 'broek', 'schoenen', 'handen', 'hoofd']) assert.ok(lagen.has(l), `voorbeeld ${i} mist ${l}`);
    assert.equal(lagen.has('jas'), !!L.basisKleding(P.spec(p)).jas);
  });
  // iemand anders krijgt ook kleren, uit de sleutel
  const w = P.willekeurig('test-17');
  const lagen = new Set(L.lijst(w).items.map((it) => it.laag));
  assert.ok(lagen.has('bovenlijf') && lagen.has('broek') && lagen.has('schoenen'));
});

test('twaalf huidtinten: gezicht in de eigen basis met de eigen schaduwtint en omtrek', () => {
  for (const id of Object.keys(P.HUID)) {
    const l = L.lijst(P.maak({ huid: id }), { beeld: 'buste' });
    const gezicht = l.items.find((it) => it.laag === 'hoofd' && it.t === 'v');
    assert.ok(gezicht, 'geen gezicht voor ' + id);
    assert.equal(gezicht.k.b, P.HUID[id].b);
    assert.equal(gezicht.k.s, P.HUID[id].s);
    assert.equal(gezicht.k.l, P.HUID[id].l);
    // koel randlicht, op donkere huid breder (advies 03 §3.2)
    assert.ok(gezicht.rw >= (P.HUID[id].L <= 42 ? 1.8 : 1.2));
  }
});

test('kapsels van de voorbeelden in alle texturen die erbij horen: altijd haar, nooit stil kaal', () => {
  const kapsels = [...new Set(P.VOORBEELDEN.map((p) => p.haar.kapsel))];
  for (const kap of kapsels) {
    for (const tex of P.KAPSELS[kap].texturen) {
      const l = L.lijst(P.maak({ kapsel: kap, textuur: tex }), { beeld: 'buste' });
      const haar = l.items.filter((it) => it.laag === 'haar-voor' || it.laag === 'haar-achter');
      assert.ok(haar.length >= 1, `${kap}/${tex} tekent geen haar`);
      if (kap !== 'kaal') assert.ok(haar.some((it) => it.t === 'v' || (it.t === 'f' && it.a > 0.5) || it.t === 's'), `${kap}/${tex} heeft geen haarvlak`);
    }
  }
  // textuur verandert de vorm van het haar
  const a = S.svg(P.maak({ kapsel: 'halflang-los', textuur: 'steil' }), { beeld: 'hoofd' });
  const b = S.svg(P.maak({ kapsel: 'halflang-los', textuur: 'kroes' }), { beeld: 'hoofd' });
  assert.notEqual(a, b);
});

test('hoofdbedekking: wikkel en durag bedekken het haar (dekregel als gegevens), bandana blijft in de bajes en wordt grijs', () => {
  const p = P.VOORBEELDEN.find((x) => x.haar.hoofdbedekking);
  const l = L.lijst(p, { beeld: 'buste' });
  assert.ok(l.items.some((it) => it.laag === 'bedekking'));
  const bajes = L.lijst(P.spec(p, {}, { situatie: 'bajes' }), { beeld: 'buste' });
  assert.equal(bajes.items.find((it) => it.laag === 'bedekking').k.b, L.tonenStof(P.STOF.grijs.c).b);
  const w = L.lijst(P.maak({ kapsel: 'afro', textuur: 'kroes', hoofdbedekking: { soort: 'wikkel', kleur: 'mosterd' } }), { beeld: 'buste' });
  assert.ok(!w.items.some((it) => it.laag === 'haar-voor' || it.laag === 'haar-achter'));
  assert.ok(!Object.keys(L.BEDEKT).some((s) => /hoofddoek|tulband/.test(s)));
});

test('de zes stemmingen verschillen van elkaar in ogen, wenkbrauwen en mond', () => {
  for (const p of [P.VOORBEELDEN[0], P.VOORBEELDEN[4]]) {
    const gezicht = {};
    for (const s of STEMMINGEN) {
      gezicht[s] = L.lijst(p, { beeld: 'hoofd', maat: 48, stemming: s }).items.filter((it) => it.laag === 'gezicht' || it.laag === 'mond').map((it) => it.d).join('|');
    }
    for (let i = 0; i < STEMMINGEN.length; i++) for (let j = i + 1; j < STEMMINGEN.length; j++) assert.notEqual(gezicht[STEMMINGEN[i]], gezicht[STEMMINGEN[j]], STEMMINGEN[i] + ' = ' + STEMMINGEN[j]);
  }
});

test('de twaalf kant-en-klare gezichten geven twaalf verschillende gezichten', () => {
  const gezien = new Set();
  for (const g of Object.keys(P.GEZICHTEN)) {
    const d = L.lijst(P.maak({ preset: g }), { beeld: 'hoofd' }).items.filter((it) => it.laag === 'hoofd' || it.laag === 'gezicht' || it.laag === 'mond').map((it) => it.d).join('|');
    assert.ok(!gezien.has(d), 'zelfde gezicht als een ander: ' + g);
    gezien.add(d);
  }
});

test('detail volgt maat: klein heel lichaam is lod laag met minder opdrachten, groot is hoog', () => {
  const p = P.VOORBEELDEN[0];
  const klein = L.lijst(p, { beeld: 'heel', maat: 110 }), groot = L.lijst(p, { beeld: 'heel', maat: 430 });
  assert.equal(klein.lod, 'laag'); assert.equal(groot.lod, 'hoog');
  const tel = (l) => l.items.reduce((n, it) => n + 1 + (it.in ? it.in.length : 0), 0);
  assert.ok(tel(klein) < tel(groot));
  assert.ok(klein.items.filter((it) => it.t === 'v').every((it) => !it.hx && !it.rw), 'lod laag: twee vullingen, geen randlicht');
});

test('z-tabel: elke laag uit de lijst staat in de tabel van het vooraanzicht', () => {
  for (const p of P.VOORBEELDEN) for (const it of L.lijst(p).items) assert.ok(it.laag in L.Z.voor, it.laag);
});

test('rusthouding: gewicht op één been (niet symmetrisch), paspop alleen bij houding recht', () => {
  const p = P.VOORBEELDEN[0];
  const voeten = (houding) => L.lijst(P.maak(Object.assign({}, { houding }, { figuur: 'm' })), { beeld: 'heel' }).items.filter((it) => it.laag === 'schoenen' && it.t === 'v').map((it) => (it.bb[0] + it.bb[2]) / 2);
  const los = voeten('los'), recht = voeten('recht');
  const scheef = (v) => Math.abs((v[0] + v[2]) / 2 - 110);
  assert.ok(scheef(los) > 1.5, 'los staat symmetrisch');
  assert.ok(scheef(recht) < 1, 'recht staat niet symmetrisch');
  assert.ok(p.lijf.houding === 'los');
});
