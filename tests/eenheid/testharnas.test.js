'use strict';
// M0-01: het testharnas zelf. Quarantaine (hooguit 3 tests, 7 dagen, verlopen is rood), geen .only, lagen van 02 §10.1.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const H = require('../../scripts/test');

test('quarantaine: geldig, te veel, verlopen, te lang en onvolledig', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ow-q-'));
  try {
    const f = path.join(tmp, 'q.json');
    const nu = new Date('2026-12-10T12:00:00Z');
    const regel = (test, tot) => ({ test, reden: 'wisselvallig', eigenaar: 'M0-01', tot });
    const met = lijst => { fs.writeFileSync(f, JSON.stringify(lijst)); return H.leesQuarantaine(f, nu); };

    assert.deepStrictEqual(met([]).fouten, []);
    assert.deepStrictEqual(met([regel('tests/a.test.js', '2026-12-15')]).fouten, []);
    assert.match(met([1, 2, 3, 4].map(i => regel(`t${i}`, '2026-12-12'))).fouten.join(), /hooguit 3/);
    assert.match(met([regel('a', '2026-12-09')]).fouten.join(), /verlopen/);
    assert.match(met([regel('a', '2026-12-31')]).fouten.join(), /langer dan 7 dagen/);
    assert.match(met([{ test: 'a', tot: '2026-12-11' }]).fouten.join(), /mist/);
    fs.writeFileSync(f, '{kapot');
    assert.match(H.leesQuarantaine(f, nu).fouten.join(), /geen geldige JSON/);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('de echte quarantainelijst is geldig', () => {
  assert.deepStrictEqual(H.leesQuarantaine().fouten, []);
});

test('.only wordt gevonden', () => {
  const tmp = fs.mkdtempSync(path.join(__dirname, '..', 'uit', 'only-'));
  try {
    const rel = p => path.relative(path.join(__dirname, '..', '..'), p);
    // tekst in stukken, anders ziet het harnas dit bestand zelf als een .only
    const a = path.join(tmp, 'a.test.js'); fs.writeFileSync(a, 'test' + ".only('x', () => {})");
    const b = path.join(tmp, 'b.test.js'); fs.writeFileSync(b, "test('x', { " + 'only' + ': true }, () => {})');
    const c = path.join(tmp, 'c.test.js'); fs.writeFileSync(c, "test('alleen dit', () => {}) // only in commentaar");
    assert.deepStrictEqual(H.zoekOnly([rel(a), rel(b), rel(c)]), [rel(a), rel(b)]);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('lagen van 02 §10.1 en opdrachten', () => {
  const namen = H.LAGEN.map(l => l.naam);
  assert.deepStrictEqual(namen, ['eenheid', 'server', 'verhaal', 'speel', 'speel-mg', 'visueel', 'aap', 'stromen', 'lang', 'sim', 'prestatie']);
  assert.deepStrictEqual(H.LAGEN.find(l => l.naam === 'lang').in, ['alles']);   // de 20.000 casinorondes (integratie)
  const inTest = H.LAGEN.filter(l => l.in.includes('test')).map(l => l.naam);
  assert.deepStrictEqual(inTest, ['eenheid', 'server', 'verhaal', 'speel', 'speel-mg', 'visueel']);
  assert.deepStrictEqual(H.LAGEN.filter(l => l.in.includes('snel')).map(l => l.naam), ['eenheid', 'server']);
  assert.strictEqual(H.LAGEN.find(l => l.naam === 'eenheid').parallel, 2);
  // speel claimt mg en aap niet
  const speel = H.LAGEN.find(l => l.naam === 'speel');
  assert.ok(speel.zonder.includes('tests/speel/mg') && speel.zonder.includes('tests/speel/aap.test.js') && speel.zonder.includes('tests/speel/stromen'));
  // deze test zelf hoort bij de eenheden
  assert.ok(H.zoekBestanden(H.LAGEN[0]).includes('tests/eenheid/testharnas.test.js'));
  assert.deepStrictEqual(H.leesArgs(['node', 'x', 'een', 'tests/a.test.js', '--herhaal', '20']),
    { soort: 'een', bestanden: ['tests/a.test.js'], herhaal: 20, houd: false, bijwerken: false });
});
