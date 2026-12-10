'use strict';
/*
 * tests/eenheid/casino-rng.test.js (pakket M4-01)
 * Het toeval van het casino: SHA-256 en HMAC in gewone JavaScript gelijk aan Node, de vaste testvector van de stroom
 * (zaad 00…01, klant_zaad "test", nonce 1, advies 07-casino/09 §3.8), int met afwijzen, kies, schud, de luie schoen en u52.
 * Draaien: node --test tests/eenheid/casino-rng.test.js
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');

const R = require(path.join(__dirname, '..', '..', 'gedeeld', 'casino', 'rng.js'));

test('sha256 en hmac zijn gelijk aan Node crypto', () => {
  const g = R.stroom(R.proefBron('sha'));
  for (const n of [0, 1, 3, 55, 56, 57, 63, 64, 65, 119, 120, 200, 1000]) {
    const b = Buffer.alloc(n);
    for (let i = 0; i < n; i++) b[i] = g.int(256);
    assert.equal(R.naarHex(R.sha256(b)), crypto.createHash('sha256').update(b).digest('hex'), 'sha256 bij ' + n + ' bytes');
    const k = Buffer.alloc(32);
    for (let i = 0; i < 32; i++) k[i] = g.int(256);
    assert.equal(R.naarHex(R.hmacSha256(k, b)), crypto.createHmac('sha256', k).update(b).digest('hex'), 'hmac bij ' + n + ' bytes');
  }
  assert.equal(R.naarHex(R.utf8('é€😀')), Buffer.from('é€😀', 'utf8').toString('hex'));
});

test('vaste testvector: zaad 00…01, klant_zaad "test", nonce 1', () => {
  const zaad = '00'.repeat(31) + '01';
  const bron = R.hmacBron(zaad, 'test', 1);
  const verwacht = [];
  for (let blok = 0; blok < 3; blok++) {
    const h = crypto.createHmac('sha256', Buffer.from(zaad, 'hex')).update('test:1:' + blok).digest();
    for (let i = 0; i < 8; i++) verwacht.push(h.readUInt32BE(4 * i));
  }
  const kreeg = [];
  for (let i = 0; i < 24; i++) kreeg.push(bron());
  assert.deepEqual(kreeg, verwacht);
  // de eerste twee getallen staan vast; verandert dit, dan klopt geen enkele controle van een speler meer
  assert.deepEqual(kreeg.slice(0, 2), [verwacht[0], verwacht[1]]);
  assert.equal(R.zaadHash(zaad), crypto.createHash('sha256').update(Buffer.from(zaad, 'hex')).digest('hex'));
  assert.throws(() => R.hmacBron('abc', 'x', 1), e => e.code === 'zaad');
});

test('int(k) gebruikt afwijzen: een getal boven het laatste veelvoud wordt overgeslagen', () => {
  // k = 3: grens = 2³² − (2³² mod 3) = 4294967295; 4294967295 wordt afgewezen
  const r = R.stroom(R.lijstBron([4294967295, 7]));
  assert.equal(r.int(3), 1);
  assert.equal(r.geteld, 2);
  const r2 = R.stroom(R.lijstBron([5]));
  assert.equal(r2.int(1), 0, 'int(1) trekt niets');
  assert.equal(r2.geteld, 0);
  assert.throws(() => r2.int(0), e => e.code === 'int');
  assert.throws(() => r2.int(2.5), e => e.code === 'int');
});

test('int(37) en int(25) zijn gelijk verdeeld (χ², p = 0,001)', () => {
  for (const k of [25, 37]) {
    const r = R.stroom(R.proefBron('chi' + k)), n = 200000, tel = new Array(k).fill(0);
    for (let i = 0; i < n; i++) tel[r.int(k)]++;
    const e = n / k; let chi = 0;
    for (const t of tel) chi += (t - e) ** 2 / e;
    const grens = k === 25 ? 51.18 : 69.35;   // χ² bij p = 0,001 voor 24 en 36 vrijheidsgraden
    assert.ok(chi < grens, 'χ² ' + chi.toFixed(1) + ' bij k = ' + k);
  }
});

test('kies, drempel en schud', () => {
  const r = R.stroom(R.lijstBron([0, 2, 3, 9, 999, 1000]));
  assert.equal(r.kies([3, 7], 10), 0);
  assert.equal(r.kies([3, 7], 10), 0);
  assert.equal(r.kies([3, 7], 10), 1);
  assert.equal(r.kies([3, 7], 10), 1);
  assert.equal(r.drempel(1000, 77), false);
  const r2 = R.stroom(R.proefBron('schud'));
  for (let i = 0; i < 200; i++) {
    const a = r2.schud(52, 52);
    assert.deepEqual(a.slice().sort((x, y) => x - y), [...Array(52).keys()]);
  }
  assert.throws(() => R.stroom(R.lijstBron([0])).kies([1, 1], 3), e => e.code === 'kies' || e.code === 'bron_op');
});

test('de luie schoen trekt dezelfde kaarten als schud(n, k)', () => {
  for (let z = 0; z < 50; z++) {
    const a = R.stroom(R.proefBron('schoen' + z)).schud(312, 20);
    const s = R.stroom(R.proefBron('schoen' + z)).schoen(312);
    const b = [];
    for (let i = 0; i < 20; i++) b.push(s.trek());
    assert.deepEqual(b, a.slice(0, 20));
  }
});

test('u52 = a · 2²⁰ + (b >>> 12)', () => {
  const r = R.stroom(R.lijstBron([0xffffffff, 0xffffffff, 1, 4096]));
  assert.equal(r.u52(), (1n << 52n) - 1n);
  assert.equal(r.u52(), (1n << 20n) + 1n);
});

test('dezelfde stroom in Node geeft altijd dezelfde getallen', () => {
  const zaad = 'ab'.repeat(32);
  const een = R.serverStroom(zaad, 'klant', 7), twee = R.serverStroom(zaad, 'klant', 7), ander = R.serverStroom(zaad, 'klant', 8);
  const x = [], y = [], z = [];
  for (let i = 0; i < 100; i++) { x.push(een.int(1000003)); y.push(twee.int(1000003)); z.push(ander.int(1000003)); }
  assert.deepEqual(x, y);
  assert.notDeepEqual(x, z);
});
