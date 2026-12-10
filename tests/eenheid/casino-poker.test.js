'use strict';
/*
 * tests/eenheid/casino-poker.test.js (pakket M4-01)
 * De handwaardering voor videopoker en Hold'em (gedeeld/casino/poker.js, advies 07-casino/04 §5):
 * - alle 2.598.960 handen van 5 kaarten exact per soort; voor videopoker 337.920 keer een paar boeren of hoger;
 * - 7 kaarten: 20.000 willekeurige handen gelijk aan de beste van de 21 vijftallen;
 * - de randgevallen uit A04 §5.
 * De volledige telling van 133.784.560 handen van 7 kaarten hoort in de lanceringsrun, niet hier.
 * Draaien: node --test tests/eenheid/casino-poker.test.js
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const C = path.join(__dirname, '..', '..', 'gedeeld', 'casino');
const P = require(path.join(C, 'poker.js'));
const R = require(path.join(C, 'rng.js'));
const HE = require(path.join(C, 'holdem', 'v1.js'));
const DATA = require(path.join(C, 'casino-data.js'));

// kaart uit tekst: 'As' = aas schoppen, 'Th' = tien harten; kleuren s h d c (schoppen, harten, ruiten, klaveren)
const W = '23456789TJQKA', K = 'shdc';
const k = s => K.indexOf(s[1]) * 13 + W.indexOf(s[0]);
const h = t => t.split(' ').map(k);
const s = t => P.waardeer(h(t));

test('alle 2.598.960 handen van 5 kaarten tellen exact per soort', () => {
  const tel = new Array(10).fill(0), hand = [0, 0, 0, 0, 0];
  let boeren = 0;
  for (hand[0] = 0; hand[0] < 52; hand[0]++) for (hand[1] = hand[0] + 1; hand[1] < 52; hand[1]++)
    for (hand[2] = hand[1] + 1; hand[2] < 52; hand[2]++) for (hand[3] = hand[2] + 1; hand[3] < 52; hand[3]++)
      for (hand[4] = hand[3] + 1; hand[4] < 52; hand[4]++) {
        const sc = P.waardeer(hand);
        tel[sc >> 20]++;
        if ((sc >> 20) === 1 && ((sc >> 16) & 15) >= 9) boeren++;
      }
  // hoge kaart … royal flush
  assert.deepEqual(tel, [1302540, 1098240, 123552, 54912, 10200, 5108, 3744, 624, 36, 4]);
  assert.equal(boeren, 337920);
});

test('7 kaarten: gelijk aan de beste van de 21 vijftallen', () => {
  const r = R.stroom(R.proefBron('poker7'));
  for (let i = 0; i < 20000; i++) {
    const n = 5 + r.int(3), c = r.schud(52, n).slice(0, n);
    assert.equal(P.waardeer(c), P.waardeer(P.besteVijf(c)), c.join(','));
  }
});

test('randgevallen (A04 §5)', () => {
  assert.ok(s('Ah 2s 3d 4c 5h') < s('2h 3s 4d 5c 6h'), 'het wiel verliest van 2-3-4-5-6');
  assert.equal(s('Ah 2s 3d 4c 5h') >> 20, 4);
  assert.equal(s('2h 3h 5h 7h 9h Jh Kh'), s('5h 7h 9h Jh Kh'), 'zes of meer van een kleur: de hoogste vijf');
  assert.equal(s('5h 6h 7h 8h 9s Kh 2c') >> 20, 5, 'straat en kleur, geen straat in kleur: kleur');
  assert.equal(s('5h 5s 5d 9h 9s 9d 2c') >> 20, 6, 'twee keer drie gelijk = full house');
  assert.equal(s('5h 5s 5d 9h 9s 9d 2c'), s('9h 9s 9d 5h 5s'));
  assert.equal(s('Kh Ks Qd Qh 3s 3d Ac'), s('Kh Ks Qd Qh Ac'), 'drie paren: kicker uit de rest');
  assert.equal(s('Kh Ks Qd Qh 3s 3d 2c'), s('Kh Ks Qd Qh 3s'), 'drie paren: de kicker kan uit het derde paar komen');
  assert.ok(s('7h 7s 7d 7c Ah 2s') > s('7h 7s 7d 7c Kh 2s'), 'carré op tafel: de kicker beslist');
  assert.equal(s('Ah Kh Qh Jh Th') >> 20, 9, 'royal flush');
  assert.equal(s('9h Kh Qh Jh Th') >> 20, 8, 'straat in kleur');
  assert.ok(s('Ah As Kd Qc 2h') > s('Kh Ks Ad Qc 2h'));
  assert.equal(s('2c 2d 7h 8s 9d') >> 20, 1);
  assert.equal(P.kaartNaam(k('As')), 'schoppen aas');
});

test("Hold'em: tafel speelt voor beiden is gelijk, dealer speelt vanaf een paar vieren, royal betaalt 100", () => {
  const D = DATA.v1.holdem;
  const tafel = h('Ah Kh Qh Jh Th');
  const g = HE._.meespelen(D, h('2c 3d'), h('4s 5c'), tafel);
  assert.equal(g.terug, 3, 'gelijk: alles terug (ante en meespelen)');
  assert.equal(g.ps >> 20, 9);
  const vier = HE._.meespelen(D, h('As Ks'), h('4s 4c'), h('2h 7d 9c Jd 3s'));
  assert.equal(vier.dealerSpeelt, true, 'paar vieren: de dealer speelt');
  const drie = HE._.meespelen(D, h('As Ks'), h('3s 3c'), h('2h 7d 9c Jd 4s'));
  assert.equal(drie.dealerSpeelt, false, 'paar drieën: de dealer speelt niet');
  assert.equal(drie.terug, 1 + 1 + 2, 'dealer speelt niet: ante 1:1 en meespelen terug');
  const royal = HE._.meespelen(D, h('Ah Kh'), h('5s 5c'), h('Qh Jh Th 3d 7c'));
  assert.equal(royal.terug, 1 + 100 + 2 * 2, 'royal: ante × 100 bovenop, meespelen 1:1');
  const sf = HE._.meespelen(D, h('9h Kh'), h('5s 5c'), h('Qh Jh Th 3d 7c'));
  assert.equal(sf.terug, 1 + 20 + 4, 'straat in kleur betaalt 20');
  const verlies = HE._.meespelen(D, h('2h 3c'), h('As Ac'), h('Kd 9s 7h 5d Jc'));
  assert.equal(verlies.terug, 0);
});
