'use strict';
// M1-20: de geldmodule (public/klik/src/kern/geld.js, ontwerp 03 §2.3, advies 03-ui/03 §3) en het volgende doel
// (public/klik/src/kern/doel.js, ontwerp 03 §3.4 en 01 §2.1).
//  - bedragen volgens de regels van gedeeld/teksten/regels.js: € met vaste spatie, punt voor duizendtallen, minteken U+2212,
//    ronde euro's zonder ,00, echt geld met centen;
//  - op het scherm gaat elk bedrag naar beneden op hele euro's, wat de soort ook is (besluit naronde, 13 dec), zodat twee
//    schermen voor hetzelfde bedrag nooit een euro verschillen; afkorten pas vanaf € 1 mln met drie cijfers;
//  - nergens anders in de schil staat een € in de code;
//  - het volgende doel: bajes gaat voor alles, een gemelde bron op zijn plek in de volgorde, anders de volgende rang.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const geld = require('../../public/klik/src/kern/geld.js');
const doel = require('../../public/klik/src/kern/doel.js');
const R = require('../../gedeeld/teksten/regels.js');

const NB = ' ', MIN = '−';
const e = s => s.replace(/ /g, NB);          // in de verwachtingen hieronder staat een gewone spatie

test('notatie: vaste spatie, punten, minteken, geen ,00', () => {
  assert.equal(geld.tekst(0), e('€ 0'));
  assert.equal(geld.tekst(1245000), e('€ 12.450'));
  assert.equal(geld.tekst(25000), e('€ 250'));
  assert.equal(geld.tekst(123456789), e('€ 1.234.567'));
  assert.equal(geld.tekst(-120000, { teken: true }), e(MIN + '€ 1.200'));
  assert.equal(geld.tekst(-120000), e(MIN + '€ 1.200'), 'een negatief bedrag krijgt altijd het minteken');
  assert.equal(geld.tekst(184000, { teken: true }), e('+€ 1.840'));
  assert.equal(geld.tekst(0, { teken: true }), e('€ 0'), 'nul zonder plus');
  assert.equal(geld.tekst(499, { centen: true }), e('€ 4,99'));
  assert.equal(geld.tekst(899, { centen: true, teken: true }), e('+€ 8,99'));
  assert.equal(geld.tekst(500, { centen: true }), e('€ 5'));
  for (const c of [0, 1, 99, 12345, -98765, 1e11, 123456789012]) {
    const t = geld.tekst(c, { ruimte: 'krap' });
    assert.ok(!/€ /.test(t), `geen gewone spatie na het euroteken: ${t}`);
    assert.ok(!t.includes('-'), `geen streepje als minteken: ${t}`);
    assert.deepEqual(R.controleer(`Je hebt ${t} contant`).filter(v => v.soort === 'fout'), [], t);
  }
  // dezelfde notatie als de tekstregels voor hele euro's
  for (const n of [0, 7, 250, 1840, 12450, 1000000]) assert.equal(geld.tekst(n * 100), R.bedrag(n));
});

test('afronden: altijd naar beneden, wat de soort ook is (naronde 13 dec)', () => {
  assert.equal(geld.tekst(12399, { soort: 'bezit' }), e('€ 123'));
  assert.equal(geld.tekst(12301, { soort: 'kosten' }), e('€ 123'));
  assert.equal(geld.tekst(12350), e('€ 123'));
  assert.equal(geld.tekst(12349), e('€ 123'));
  assert.equal(geld.tekst(-12399, { soort: 'bezit' }), e(MIN + '€ 123'), 'over de grootte: een schuld wordt niet groter');
  assert.equal(geld.tekst(-12399, { soort: 'kosten' }), e(MIN + '€ 123'));
  assert.equal(geld.tekst(40, { soort: 'bezit' }), e('€ 0'));
  assert.equal(geld.tekst(-40, { soort: 'bezit' }), e('€ 0'), 'geen −€ 0');
  assert.equal(geld.tekst(12399, { soort: 'gewoon', teken: true }), e('+€ 123'));
  assert.equal(geld.euro(12399, 'bezit'), 123);
  assert.equal(geld.euro(12301, 'kosten'), 123);
  assert.equal(geld.euro(-12350), 123);
  // hetzelfde bedrag geeft op elk scherm hetzelfde getal, en nooit meer dan er is
  for (let c = -5000; c < 5000; c += 37) {
    const een = ['bezit', 'kosten', 'gewoon', undefined].map(soort => geld.tekst(c, { soort }));
    assert.equal(new Set(een).size, 1, `${c}: ${een.join(' / ')}`);
    assert.ok(geld.euro(c) * 100 <= Math.abs(c));
    const krap = ['bezit', 'kosten', 'gewoon'].map(soort => geld.tekst(c * 99991, { soort, ruimte: 'krap' }));
    assert.equal(new Set(krap).size, 1, `${c * 99991} krap: ${krap.join(' / ')}`);
  }
  // centen alleen als je ze vraagt (casino, echt geld)
  assert.equal(geld.tekst(12350, { centen: true }), e('€ 123,50'));
});

test('afkorten vanaf € 1 mln met drie cijfers, naar beneden', () => {
  const k = (euro, o) => geld.tekst(euro * 100, Object.assign({ ruimte: 'krap' }, o));
  assert.equal(k(999999), e('€ 999.999'), 'onder een miljoen voluit');
  assert.equal(k(1249999, { soort: 'bezit' }), e('€ 1,24 mln'));
  assert.equal(k(1249999, { soort: 'kosten' }), e('€ 1,24 mln'));
  assert.equal(k(1150000), e('€ 1,15 mln'), 'geen 1,14 door een breuk');
  assert.equal(k(1200000), e('€ 1,2 mln'));
  assert.equal(k(12500000), e('€ 12,5 mln'));
  assert.equal(k(404000000), e('€ 404 mln'));
  assert.equal(k(1250000000), e('€ 1,25 mld'));
  assert.equal(k(999950000, { soort: 'kosten' }), e('€ 999 mln'), 'geen 1 mld zolang het geen miljard is');
  assert.equal(k(999999999, { soort: 'bezit' }), e('€ 999 mln'));
  assert.equal(k(1250000000000), e('€ 1.250 mld'));
  assert.equal(k(-2500000, { teken: true }), e(MIN + '€ 2,5 mln'));
  assert.equal(geld.tekst(124999999), e('€ 1.249.999'), 'zonder krap nooit afgekort');
  // afgekort: het volle bedrag staat in title en voor de schermlezer
  const html = geld.html(124999999, { soort: 'bezit', ruimte: 'krap' });
  assert.equal(html, `<data class="getal" value="1249999" title="${e('€ 1.249.999')}">${e('€ 1,24 mln')}<span class="vh"> (${e('€ 1.249.999')})</span></data>`);
  assert.equal(geld.html(-50000), `<data class="getal" value="-500">${e(MIN + '€ 500')}</data>`);
});

test('procenten zonder spatie', () => {
  assert.equal(geld.procent(0.7), '70%');
  assert.equal(geld.procent(0.034, { teken: true }), '+3,4%');
  assert.equal(geld.procent(-0.011), MIN + '1,1%');
  assert.equal(geld.procent(58, { al: true }), '58%');
});

test('alleen geld.js schrijft een euroteken in de code van de schil', () => {
  const map = path.join(__dirname, '..', '..', 'public', 'klik', 'src');
  const fout = [];
  (function loop(m) {
    for (const d of fs.readdirSync(m, { withFileTypes: true })) {
      const p = path.join(m, d.name);
      if (d.isDirectory()) { if (!['teksten', 'mg', 'casino', 'persoon'].includes(d.name)) loop(p); continue; }
      if (!d.name.endsWith('.js') || p.endsWith(path.join('kern', 'geld.js'))) continue;
      // zonder commentaar (ook achter een regel), zonder het euroteken in een zoekpatroon (een bedrag lezen: /[€\s]/) en
      // zonder het vaste teken voor een invoerveld (<span class="invoer-groep__voor">€</span>): dat zijn geen bedragen
      const s = fs.readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '')
        .replace(/\/(?:[^/\n\\]|\\.)*€(?:[^/\n\\]|\\.)*\/[gimsuy]*/g, '').replace(/aria-hidden="true">€</g, '');
      if (s.includes('€') || /toLocaleString\(/.test(s)) fout.push(path.relative(map, p));
    }
  })(map);
  assert.deepEqual(fout.filter(f => !f.startsWith('kern' + path.sep + 'proef')), []);
});

test('volgende doel: bajes gaat voor, daarna de gemelde bronnen op volgorde, anders de volgende rang', () => {
  const T = { tegoed: { xp: 200 } };    // Straatschoffie 90, Loopjongen 250 (M2-25)
  let d = doel.volgend({}, T, 1000);
  assert.deepEqual(d, { id: 'rang', tekst: 'Word Loopjongen', sub: 'nog 50 XP', voortgang: (200 - 90) / (250 - 90), naar: '/game/straat/klussen', tot: null });
  // promotie binnen 10% heeft een eigen plek in de volgorde
  assert.equal(doel.volgend({}, { tegoed: { xp: 240 } }, 0).id, 'promotie');   // binnen 10% van Loopjongen (250)
  // een bron van een ander pakket (kas vol, prio 20) gaat voor de rang, maar niet voor de bajes
  const af = doel.meld(doel.PRIO.kas, 'kas', () => ({ id: 'kas', tekst: 'Haal je kas op', sub: '€ 1.840', naar: '/game/geld/bezit', voortgang: 1 }));
  assert.equal(doel.volgend({}, T, 1000).id, 'kas');
  d = doel.volgend({}, { tegoed: { xp: 0 }, bron: { cel: { tot: 5000 } } }, 1000);
  assert.equal(d.id, 'bajes');
  assert.equal(d.tot, 5000);
  assert.equal(d.naar, '/game/bajes');
  // na de cel weer de kas; een kapotte bron breekt niets
  assert.equal(doel.volgend({}, { tegoed: { xp: 0 }, bron: { cel: { tot: 5000 } } }, 6000).id, 'kas');
  const af2 = doel.meld(1, 'kapot', () => { throw new Error('kapot'); });
  const fout = console.error; console.error = () => {};
  try { assert.equal(doel.volgend({}, T, 1000).id, 'kas'); } finally { console.error = fout; af2(); }
  af();
  assert.equal(doel.volgend({}, T, 1000).id, 'rang');
  // ziekenhuis, Peetvader en een adres buiten het spel
  assert.equal(doel.volgend({}, { tegoed: { xp: 0 }, justitie: { ziekenhuis_tot: 9000 } }, 1000).id, 'ziekenhuis');
  assert.equal(doel.volgend({}, { tegoed: { xp: 630000 } }, 0).tekst, 'Haal stap 2 van 5');   // Peetvader 630.000 (M2-25)
  assert.equal(doel.volgend({}, { tegoed: { xp: 860000 } }, 0).tekst, 'Haal ster 1');
  const af3 = doel.meld(2, 'raar', () => ({ tekst: 'Ergens heen', naar: 'https://voorbeeld.nl' }));
  assert.equal(doel.volgend({}, T, 0).naar, '/game');
  af3();
  // de teksten van het doel volgen de tekstregels
  for (const xp of [0, 250, 5000, 630000, 860000]) {
    const x = doel.volgend({}, { tegoed: { xp } }, 0);
    assert.deepEqual(R.controleer(`${x.tekst} ${x.sub}`).filter(v => v.soort === 'fout'), [], x.tekst);
  }
});
