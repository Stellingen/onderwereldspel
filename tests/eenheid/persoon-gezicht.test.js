// M3-02 en M3-03: gezicht (public/klik/src/persoon/gezicht.js) en haar (haar.js), zonder browser.
// Draaien: node --test tests/eenheid/persoon-gezicht.test.js
// Pixels (SVG tegen canvas, stemmingen op 48 px, tijd) staan in tests/visueel/persoon-gezicht.test.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

const P = require(path.join(__dirname, '..', '..', 'gedeeld', 'persoon', 'persoon.js'));
const L = require(path.join(__dirname, '..', '..', 'public', 'klik', 'src', 'persoon', 'persoon-lijst.js'));
const S = require(path.join(__dirname, '..', '..', 'public', 'klik', 'src', 'persoon', 'persoon-svg.js'));
const GZ = require(path.join(__dirname, '..', '..', 'public', 'klik', 'src', 'persoon', 'gezicht.js'));
const HR = require(path.join(__dirname, '..', '..', 'public', 'klik', 'src', 'persoon', 'haar.js'));

const KAPSELS = Object.keys(P.KAPSELS).filter((k) => P.KAPSELS[k].pakket <= P.PAKKET);
const STEMMINGEN = ['rustig', 'blij', 'boos', 'gespannen', 'bang', 'pijn'];
const HAARLAGEN = new Set(['haar-voor', 'haar-achter']);

function gaaf(l, wat) {
  for (const it of l.items) {
    assert.ok(Number.isFinite(it.z), wat + ': laag zonder z: ' + it.laag);
    for (const d of [it.d, it.lijnD].concat((it.in || []).map((x) => x.d))) if (d != null) assert.ok(!/NaN|undefined|Infinity/.test(d), wat + ': kapot pad in ' + it.laag);
  }
}

test('twintig kapsels bij de lancering, elk met een eigen tekening', () => {
  assert.equal(KAPSELS.length, 20);
  assert.deepEqual(KAPSELS.slice().sort(), HR.KAPSELS_GETEKEND.slice().sort());
});

test('elk kapsel tekent zonder fout op elke huidtint, haarkleur, textuur en tint die het model toelaat', () => {
  const tinten = ['geen', 'uitgroei', 'punten', 'grijze-slapen'];
  let n = 0;
  for (const kapsel of KAPSELS) for (const textuur of P.KAPSELS[kapsel].texturen) for (const huid of Object.keys(P.HUID)) {
    Object.keys(P.HAAR).forEach((haarkleur, i) => {
      const p = P.maak({ kapsel, textuur, huid, haarkleur, tint: tinten[i % 4], figuur: ['m', 'v', 'n'][i % 3] });
      assert.equal(p.haar.kapsel, kapsel); assert.equal(p.haar.textuur, textuur);
      const l = L.lijst(p, { beeld: 'hoofd', maat: [48, 96, 220][i % 3] });
      gaaf(l, `${kapsel}/${textuur}/${huid}/${haarkleur}`);
      if (kapsel !== 'kaal') assert.ok(l.items.some((it) => HAARLAGEN.has(it.laag)), `${kapsel}/${textuur} tekent geen haar`);
      n++;
    });
  }
  assert.ok(n > 5000, 'te weinig combinaties: ' + n);
});

test('textuur verandert het silhouet: steil, golvend, krullend en kroes geven vier verschillende kapsels', () => {
  for (const kapsel of ['bob', 'halflang-los', 'lang-los', 'paardenstaart', 'knot']) {
    const d = P.TEXTUREN.map((textuur) => L.lijst(P.maak({ kapsel, textuur }), { beeld: 'hoofd', maat: 96 }).items.filter((it) => HAARLAGEN.has(it.laag)).map((it) => it.d).join('|'));
    assert.equal(new Set(d).size, 4, kapsel);
  }
});

test('haarlijn zonder harde omtrek: de lijn van een haarvorm loopt alleen over het buitensilhouet', () => {
  for (const kapsel of ['bob', 'kort-klassiek', 'afro', 'halflang-los', 'zijscheiding']) {
    const l = L.lijst(P.maak({ kapsel, textuur: P.KAPSELS[kapsel].texturen[0] }), { beeld: 'hoofd', maat: 96 });
    const v = l.items.filter((it) => it.laag === 'haar-voor' && it.t === 'v' && it.lw);
    assert.ok(v.length, kapsel);
    for (const it of v) assert.ok(it.lijnD && it.lijnD !== it.d, kapsel + ': omtrek om de hele vorm, ook langs de haarlijn');
  }
});

test('twaalf baarden: elk anders, met textuur, en de mond ligt boven de baard', () => {
  const gezien = new Set();
  for (const baard of P.BAARDEN) {
    for (const textuur of ['steil', 'kroes']) {
      const l = L.lijst(P.maak({ baard, kapsel: 'fade', textuur, huid: 'h10', haarkleur: 'zwart' }), { beeld: 'hoofd', maat: 220 });
      gaaf(l, baard);
      const b = l.items.filter((it) => it.laag === 'baard' || it.laag === 'snor' || it.laag === 'baard-voor');
      if (baard === 'geen') { assert.equal(b.length, 0); continue; }
      assert.ok(b.length, baard + ' tekent niets');
      if (textuur === 'steil') { const k = b.map((it) => it.d).join('|'); assert.ok(!gezien.has(k), baard + ' is gelijk aan een andere baard'); gezien.add(k); }
      // stoppels als stippels (veel kleine vormen), geen grijze veeg alleen
      if (baard.startsWith('stoppels')) assert.ok(b.some((it) => it.t === 'f' && (it.d.match(/M/g) || []).length > 30), baard + ' zonder stippels');
      const zMond = L.Z.voor.mond;
      for (const it of b) if (it.laag === 'baard') assert.ok(it.z < zMond);
    }
  }
});

test('hoofdbedekking: vijf soorten plus geen, niets religieus, en het haar verdwijnt nooit stil', () => {
  assert.deepEqual(P.HOOFDBEDEKKING.slice().sort(), ['bandana', 'beanie', 'durag', 'hoofdband', 'wikkel']);
  assert.ok(!P.HOOFDBEDEKKING.some((s) => /hoofddoek|tulband|keppel/.test(s)));
  for (const soort of P.HOOFDBEDEKKING) for (const kapsel of ['lang-los', 'afro', 'paardenstaart', 'fade']) {
    const p = P.maak({ kapsel, textuur: P.KAPSELS[kapsel].texturen.includes('kroes') ? 'kroes' : 'steil', hoofdbedekking: { soort, kleur: 'marine' } });
    const l = L.lijst(p, { beeld: 'hoofd', maat: 96 });
    gaaf(l, soort + '/' + kapsel);
    assert.ok(l.items.some((it) => it.laag === 'bedekking'), soort + ' niet getekend');
    const haar = l.items.some((it) => HAARLAGEN.has(it.laag));
    // wikkel en durag bedekken het haar helemaal (dekregel); beanie, bandana en hoofdband laten haar zien
    assert.equal(haar, !L.BEDEKT[soort], `${soort}/${kapsel}: haar ${haar ? 'zichtbaar' : 'weg'}`);
  }
});

test('hoedprofielen: de hoed past zich aan het haar aan', () => {
  const sp = (kapsel) => P.spec(P.maak({ kapsel, textuur: P.KAPSELS[kapsel].texturen.includes('kroes') ? 'kroes' : 'steil' }));
  assert.equal(HR.hoedProfiel(sp('afro'), 'pet').schaal, 1.08);
  assert.equal(HR.hoedProfiel(sp('afro'), 'muts').hoogte, 1.25);
  assert.equal(HR.hoedProfiel(sp('afro'), 'helm').kiesbaar, false);
  assert.equal(HR.hoedProfiel(sp('knot'), 'muts').knot, 'laag');
  assert.equal(HR.hoedProfiel(sp('fade'), 'pet').haar, 'rand');
  assert.equal(HR.hoedProfiel(sp('lang-los'), 'hoed').haar, 'valt');
  for (const hoed of ['pet', 'muts', 'hoed', 'capuchon']) for (const kapsel of KAPSELS) {
    const p = P.maak({ kapsel, textuur: P.KAPSELS[kapsel].texturen[0] });
    const l = L.lijst(p, { beeld: 'hoofd', maat: 96, hoed });
    gaaf(l, hoed + '/' + kapsel);
    assert.ok(l.items.some((it) => it.laag === 'hoofddeksel'), hoed);
    // onder een pet, muts of hoed blijft er haar zichtbaar (behalve kaal)
    if (hoed !== 'capuchon' && kapsel !== 'kaal') assert.ok(l.items.some((it) => HAARLAGEN.has(it.laag)), `${hoed}/${kapsel}: haar weg`);
  }
});

test('twaalf kant-en-klare gezichten verschillen in vorm, ogen, neus en mond (ook bij hetzelfde haar en dezelfde huid)', () => {
  const gezien = new Set();
  for (const g of Object.keys(P.GEZICHTEN)) {
    const l = L.lijst(P.maak({ preset: g, kapsel: 'millimeter' }), { beeld: 'hoofd', maat: 96 });
    const k = l.items.filter((it) => ['hoofd', 'gezicht', 'mond', 'oren'].includes(it.laag)).map((it) => it.d).join('|');
    assert.ok(!gezien.has(k), g); gezien.add(k);
  }
});

test('elke gezichtskeuze verandert de tekening', () => {
  const basis = P.maak({ kapsel: 'millimeter' });
  const teken = (p) => L.lijst(p, { beeld: 'hoofd', maat: 96 }).items.filter((it) => ['hoofd', 'gezicht', 'mond', 'oren'].includes(it.laag)).map((it) => it.d).join('|');
  const nul = teken(basis);
  for (const veld of P.VORM_VELDEN) for (const w of P.VELDEN.find((v) => v.pad === 'gezicht.' + veld).waarden) {
    if (basis.gezicht[veld] === w) continue;
    assert.notEqual(teken(P.maak({ kapsel: 'millimeter', gezicht: { [veld]: w } })), nul, veld + ' = ' + w + ' verandert niets');
  }
});

test('stemmingen: zes standen, elk anders; rustig is de koele standaard (één mondhoek hoger)', () => {
  assert.deepEqual(Object.keys(GZ.STEMMING), STEMMINGEN);
  assert.ok(GZ.STEMMING.rustig.hoek[1] > GZ.STEMMING.rustig.hoek[0]);
  assert.ok(GZ.STEMMING.rustig.lid < 1);
  for (const p of P.VOORBEELDEN) {
    const g = STEMMINGEN.map((s) => L.lijst(p, { beeld: 'hoofd', maat: 48, stemming: s }).items.filter((it) => it.laag === 'gezicht' || it.laag === 'mond').map((it) => it.d).join('|'));
    assert.equal(new Set(g).size, 6);
  }
  // gespannen en rustig verschillen in de mond (tanden op elkaar) én in de wenkbrauwen
  const r = GZ.STEMMING.rustig, sp = GZ.STEMMING.gespannen;
  assert.ok(sp.open - r.open >= 1.5 && sp.bi - r.bi >= 3);
});

test('make-up los van figuur en kenmerken: alles tekent en verandert het beeld', () => {
  const basis = P.maak({ figuur: 'm', kapsel: 'fade' });
  const svg = (p) => S.svg(p, { beeld: 'hoofd', maat: 220 });
  const nul = svg(basis);
  const keuzes = [{ oogschaduw: 'goud' }, { liner: 'vleugel' }, { wimpers: 'lang' }, { blos: 'sterk' }, { lip: 'l4' }, { uitstraling: 'nors' }];
  for (const k of keuzes) assert.notEqual(svg(P.maak(Object.assign({ figuur: 'm', kapsel: 'fade' }, k))), nul, JSON.stringify(k));
  const kenmerken = [{ soort: 'sproeten', mate: 'veel' }, { soort: 'moedervlek', plek: 'wang' }, { soort: 'litteken', plek: 'wenkbrauw' }, { soort: 'litteken', plek: 'wang' },
    { soort: 'pigment', patroon: 'gezicht' }, { soort: 'bril', vorm: 'rond' }, { soort: 'bril', vorm: 'dik' }, { soort: 'tattoo', plek: 'traan', motief: 'ster' }]
    .concat(P.KENMERKEN.piercing.plek.map((plek) => ({ soort: 'piercing', plek, metaal: 'goud' })));
  for (const k of kenmerken) assert.notEqual(svg(P.maak({ figuur: 'm', kapsel: 'fade', kenmerken: [k] })), nul, JSON.stringify(k));
  // gouden tand: zichtbaar zodra de tanden te zien zijn
  const t = P.maak({ kenmerken: [{ soort: 'gouden-tand' }] });
  assert.notEqual(S.svg(t, { beeld: 'hoofd', stemming: 'blij' }), S.svg(P.maak({}), { beeld: 'hoofd', stemming: 'blij' }));
  // leeftijd verandert de vorm
  const ld = [0, 1, 2, 3].map((leeftijd) => svg(P.maak({ figuur: 'm', kapsel: 'fade', leeftijd })));
  assert.equal(new Set(ld).size, 4);
});

test('SVG blijft schoon: geen filter, mask of opacity op groepen, unieke ids', () => {
  for (const p of P.VOORBEELDEN.concat([P.maak({ kapsel: 'afro', textuur: 'kroes', baard: 'volle-baard', kenmerken: [{ soort: 'bril', vorm: 'rond' }] })])) {
    const svg = S.svg(p, { beeld: 'hoofd', maat: 320 });
    assert.ok(!/<(filter|mask|foreignObject)/.test(svg) && !/ opacity=/.test(svg));
    const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length);
  }
});

test('opzij en van achteren: eigen profiel en achterhoofd voor elk kapsel, elke baard en elke hoofdbedekking', () => {
  assert.equal(typeof GZ.hoofdZij, 'function'); assert.equal(typeof GZ.hoofdAchter, 'function');
  assert.equal(typeof HR.tekenZij, 'function'); assert.equal(typeof HR.tekenAchter, 'function');
  let n = 0;
  for (const kapsel of KAPSELS) for (const textuur of P.KAPSELS[kapsel].texturen) for (const kant of ['zij', 'achter']) {
    P.BAARDEN.forEach((baard, i) => {
      const hb = [null].concat(P.HOOFDBEDEKKING)[i % 6];
      const p = P.maak({ kapsel, textuur, baard, huid: Object.keys(P.HUID)[i], hoofdbedekking: hb ? { soort: hb, kleur: 'rood' } : null });
      const l = L.lijst(p, { kant, beeld: 'hoofd', maat: [48, 96, 220][i % 3] });
      gaaf(l, `${kant}/${kapsel}/${textuur}/${baard}/${hb}`);
      // het profiel heeft een neus voorbij het voorhoofd: het hoofd steekt naar rechts uit
      if (kant === 'zij') assert.ok(l.items.some((it) => it.laag === 'hoofd' && it.t === 'v'));
      if (kapsel !== 'kaal' && !(hb && L.BEDEKT[hb])) assert.ok(l.items.some((it) => HAARLAGEN.has(it.laag)), `${kant}/${kapsel}/${hb}: geen haar`);
      if (hb) assert.ok(l.items.some((it) => /^bedekking/.test(it.laag)), `${kant}/${hb} niet getekend`);
      n++;
    });
  }
  assert.ok(n > 1000);
});
