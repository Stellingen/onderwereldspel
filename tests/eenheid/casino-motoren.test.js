'use strict';
/*
 * tests/eenheid/casino-motoren.test.js (pakket M4-01)
 * De motoren van gedeeld/casino/ (ontwerp 07 §2, §4 en "Hoe we testen" 2 en 4):
 * - dezelfde ronde met dezelfde stroom geeft altijd precies dezelfde uitkomst: per motor 200 rondes met de serverstroom,
 *   twee keer gespeeld, en een vaste vingerafdruk. Verandert die, dan is de volgorde van trekken of een regel veranderd:
 *   dat mag alleen in een nieuwe motorversie (`<spel>/v2.js`), nooit in v1;
 * - het zicht van een open ronde bevat nooit een geheim (dichte kaart, bom, reservekaart, knalpunt, turn of river);
 * - elke uitbetaling is een heel aantal centen;
 * - regels per spel met vaste kaarten (A02 §4.2, A04 §5, A05) en de foutcodes.
 * Het zware rekenwerk staat in scripts/casino-sim/ (npm run casino:sim), niet hier.
 * Draaien: node --test tests/eenheid/casino-motoren.test.js
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');

const C = path.join(__dirname, '..', '..', 'gedeeld', 'casino');
const R = require(path.join(C, 'rng.js'));
const DATA = require(path.join(C, 'casino-data.js'));
const MOTOREN = require(path.join(C, 'motoren.js'));
const D = DATA.v1;
const M = n => MOTOREN.motor(n);

const ZAAD = '5e'.repeat(32), KLANT = 'test';
const stroomVoor = n => R.serverStroom(ZAAD, KLANT, n);
const BAKS = { hoogvlieger: { doel: 237 }, mijnenveld: { bommen: 3 }, baccarat: { bank: 500, gelijk: 100 }, rad: { U: 101400 },
  roulette: { inzetten: [['rood', 500], ['nummer:17', 100], ['split:0-3', 200], ['groep:buren', 100], ['dozijn:2', 300]] } };

// speelt ronde n van een motor helemaal uit met een vaste keuze; elke stap met de stroom vanaf het begin
function speel(naam, n) {
  const m = M(naam), spel = m.SPEL, rf = () => stroomVoor(n);
  const inzet = spel === 'rad' ? 0 : spel === 'roulette' || spel === 'baccarat' ? undefined : [100, 200, 500, 1000][n % 4];
  let keuze = BAKS[spel] || {};
  if (spel === 'suikerbaron' || spel === 'visdief') keuze = { koop: n % 10 === 0 };
  if (spel === 'draak') keuze = { koop: n % 10 === 0 ? 'fs' : n % 10 === 5 ? 'munten' : false };
  if (spel === 'blackjack') keuze = n % 3 === 0 ? { pp: 100, t213: 100 } : {};
  if (spel === 'kraslot' && n % 7 === 0) return speelGratisKras(m, n);
  let t = m.start(rf(), D[spel], inzet, keuze);
  const zichten = [m.zicht(t)];
  for (let stap = 0; t.status === 'open' && stap < 30; stap++) {
    if (spel === 'blackjack') t = m.actie(t, { soort: m.advies(m.zicht(t)) }, rf());
    else if (spel === 'mijnenveld') {
      const volg = [12, 0, 24, 6, 18, 3, 21, 9, 15, 1, 2, 4];
      t = t.open.length >= 1 + (n % 4) ? m.actie(t, { soort: 'uit' }) : m.actie(t, { soort: 'open', vak: volg.find(v => !t.open.includes(v)) });
    } else if (spel === 'videopoker') t = m.actie(t, { soort: 'ruil', vast: n % 32 }, rf());
    else if (spel === 'holdem') t = m.actie(t, { soort: m.vuistregel(t.speler, t.tafel.slice(0, 3)) ? 'mee' : 'pas' });
    else if (spel === 'hoogvlieger') t = n % 2 ? m.afronden(t) : m.actie(t, { soort: 'uit', x: 150, opTijd: n % 4 === 0 });
    zichten.push(m.zicht(t));
  }
  return { t, zichten };
}
function speelGratisKras(m, n) {
  const t = m.start(stroomVoor(n), D.kraslot, 0, { waarde: 2028 });
  return { t, zichten: [m.zicht(t)] };
}

const vinger = x => crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);

// vaste vingerafdrukken van 200 rondes per motor (zaad 5e…5e, klant_zaad "test", nonce 1..200)
const VINGER = {
  'suikerbaron@1': '21ca567a84a95840',
  'visdief@1': '6a658d2d74473f33',
  'draak@1': 'cf92a612b026430a',
  'hoogvlieger@1': '59f618b8aff17092',
  'mijnenveld@1': '6589e6fa25ee884f',
  'kraslot@1': 'a60bad1ecf588186',
  'blackjack@1': 'ae2dd149a717c370',
  'roulette@1': 'b9556bc4134a635d',
  'videopoker@1': '0ed4cc708fd97c96',
  'baccarat@1': '1bf1ca12bc2a25a5',
  'holdem@1': '79abb566983b238d',
  'rad@1': 'da5b3bd4a620f5e5'
};

test('dezelfde stroom geeft precies dezelfde rondes, en de vingerafdruk van versie 1 verandert niet', () => {
  const kreeg = {};
  for (const naam of MOTOREN.alle()) {
    const een = [], twee = [];
    for (let n = 1; n <= 200; n++) { een.push(speel(naam, n)); twee.push(speel(naam, n)); }
    assert.deepEqual(een, twee, naam + ': twee keer dezelfde stroom, andere uitkomst');
    kreeg[naam] = vinger(een.map(x => [x.t, x.zichten]));
  }
  if (process.env.CASINO_VINGER) console.log(JSON.stringify(kreeg, null, 1));
  assert.deepEqual(kreeg, VINGER);
});

test('uitbetalingen zijn hele centen, de toestand is gewone JSON en klaar is klaar', () => {
  for (const naam of MOTOREN.alle()) {
    const m = M(naam);
    for (let n = 1; n <= 60; n++) {
      const { t } = speel(naam, n);
      assert.equal(t.status, 'klaar', naam);
      assert.ok(Number.isSafeInteger(t.uit) && t.uit >= 0, naam + ': uit ' + t.uit);
      assert.ok(Number.isSafeInteger(t.inzet) && t.inzet >= 0, naam + ': inzet ' + t.inzet);
      assert.deepEqual(JSON.parse(JSON.stringify(t)), t, naam + ': toestand is geen gewone JSON');
      assert.deepEqual(m.afronden(t, stroomVoor(n)), t, naam + ': afronden van een klare ronde verandert niets');
      assert.throws(() => m.actie(t, { soort: 'kaart' }, stroomVoor(n)), e => typeof e.code === 'string');
    }
  }
});

test('het zicht van een open ronde verraadt geen geheim', () => {
  const tekst = x => JSON.stringify(x);
  for (let n = 1; n <= 300; n++) {
    const r = () => stroomVoor(n);
    // blackjack: de dichte kaart (als kaart-id) staat niet in het zicht; alleen de open kaart
    const bj = M('blackjack@1'); const tb = bj.start(r(), D.blackjack, 1000, {});
    if (tb.status === 'open') {
      const z = bj.zicht(tb);
      assert.deepEqual(Object.keys(z).sort(), bj.ZICHT_OPEN.filter(k => k in z).sort());
      assert.equal(z.dealer.length, 1);
      assert.equal(z.dealer[0], tb.dealer[0] % 52);
      assert.ok(!('schoen' in z) && !('getrokken' in z));
    }
    // mijnenveld: geen bommen
    const mv = M('mijnenveld@1'); const tm = mv.start(r(), D.mijnenveld, 1000, { bommen: 1 + (n % 24) });
    const zm = mv.zicht(tm);
    assert.ok(!('bommen' in zm) && !tekst(zm).includes('"bom'));
    // videopoker: geen reservekaarten
    const vp = M('videopoker@1'); const tv = vp.start(r(), D.videopoker, 1000);
    const zv = vp.zicht(tv);
    assert.ok(!('kaarten' in zv));
    assert.deepEqual(zv.hand, tv.kaarten.slice(0, 5));
    // hoogvlieger: geen knalpunt
    const hv = M('hoogvlieger@1'); const th = hv.start(r(), D.hoogvlieger, 1000, { doel: 200 });
    const zh = hv.zicht(th);
    assert.ok(!('c' in zh) && !('x' in zh));
    // hold'em: geen dealerkaarten, turn of river
    const he = M('holdem@1'); const te = he.start(r(), D.holdem, 1000);
    const ze = he.zicht(te);
    assert.equal(ze.dealer, undefined);
    assert.equal(ze.tafel, undefined);
    assert.deepEqual(ze.flop, te.tafel.slice(0, 3));
    for (const geheim of [te.dealer[0], te.dealer[1], te.tafel[3], te.tafel[4]]) {
      assert.ok(!ze.speler.includes(geheim) && !ze.flop.includes(geheim));
    }
  }
});

// ---------------------------------------------------------------- blackjack met vaste kaarten
// Bouwt een lijstbron die de luie schoen van 312 de gewenste kaarten laat trekken (kaart = waarde, kleur: 'As', 'Th', …).
const W = '23456789TJQKA', K = 'shdc';
const kaart = s => K.indexOf(s[1]) * 13 + W.indexOf(s[0]);
function bronVoor(kaarten, n) {
  const a = [...Array(n).keys()], uit = [];
  kaarten.forEach((s, k) => {
    const doel = kaart(s); let j = k;
    while (a[j] % 52 !== doel) j++;
    uit.push(j - k);
    const t = a[k]; a[k] = a[j]; a[j] = t;
  });
  return () => R.stroom(R.lijstBron(uit));
}
// volgorde van trekken: speler 1, dealer open, speler 2, dealer dicht, daarna per actie
const bj = M('blackjack@1');

test('blackjack: 3:2 in centen, gelijk tegen dealerblackjack, dealer kijkt meteen', () => {
  let t = bj.start(bronVoor(['As', '9h', 'Kd', '7c'], 312)(), D.blackjack, 500, {});
  assert.equal(t.status, 'klaar');
  assert.equal(t.uit, 1250, 'blackjack 3:2 op € 5 is € 12,50 terug');
  t = bj.start(bronVoor(['As', 'Ah', 'Kd', 'Kc'], 312)(), D.blackjack, 500, {});
  assert.equal(t.uit, 500, 'blackjack tegen blackjack: gelijk');
  t = bj.start(bronVoor(['9s', 'Ah', '7d', 'Kc'], 312)(), D.blackjack, 500, {});
  assert.equal(t.status, 'klaar', 'dealerblackjack beëindigt de hand vóór elke keuze');
  assert.equal(t.uit, 0);
});

test('blackjack: opgeven geeft de helft, dealer staat op zacht 17', () => {
  const rf = bronVoor(['Ts', 'Th', '6d', '7c'], 312);
  let t = bj.start(rf(), D.blackjack, 500, {});
  assert.ok(bj.zicht(t).kan.includes('opgeven'));
  t = bj.actie(t, { soort: 'opgeven' }, rf());
  assert.equal(t.uit, 250);
  // dealer A+6 (zacht 17) staat; speler 18 wint
  const rf2 = bronVoor(['Ts', 'Ah', '8d', '6c'], 312);
  t = bj.actie(bj.start(rf2(), D.blackjack, 500, {}), { soort: 'pas' }, rf2());
  assert.deepEqual(t.dealer.map(c => c % 52), [kaart('Ah'), kaart('6c')]);
  assert.equal(t.uit, 1000);
  // dealer 10+6 trekt
  const rf3 = bronVoor(['Ts', 'Th', '8d', '6c', '5s'], 312);
  t = bj.actie(bj.start(rf3(), D.blackjack, 500, {}), { soort: 'pas' }, rf3());
  assert.equal(t.dealer.length, 3);
  assert.equal(t.uit, 0, 'dealer 21 tegen 18');
});

test('blackjack: gesplitste azen één kaart en geen dubbel; niet twee keer splitsen; geen opgeven na splitsen', () => {
  const rf = bronVoor(['As', '6h', 'Ad', 'Tc', 'Kh', '9c', 'Qd'], 312);
  let t = bj.start(rf(), D.blackjack, 500, {});
  t = bj.actie(t, { soort: 'splits' }, rf());
  assert.equal(t.handen.length, 2);
  assert.ok(t.handen.every(h => h.k.length === 2 && h.klaar), 'azen krijgen elk één kaart');
  assert.equal(t.status, 'klaar');
  assert.equal(t.inzet, 1000);
  // 21 na splitsen is geen blackjack: A+K tegen dealer 6+T+V (dood) betaalt 1:1, niet 3:2
  assert.equal(t.handen[0].terug, 1000);

  const rf2 = bronVoor(['8s', '6h', '8d', 'Tc', '8h', '3c'], 312);
  let u = bj.start(rf2(), D.blackjack, 500, {});
  u = bj.actie(u, { soort: 'splits' }, rf2());
  const z = bj.zicht(u);
  assert.ok(!z.kan.includes('splits'), 'geen tweede keer splitsen');
  assert.ok(!z.kan.includes('opgeven'), 'geen opgeven na splitsen');
  assert.ok(z.kan.includes('dubbel'), 'verdubbelen na splitsen mag');
  assert.throws(() => bj.actie(u, { soort: 'splits' }, rf2()), e => e.code === 'actie');
});

test('blackjack: dezelfde stroom en andere keuzes geven dezelfde volgorde van kaarten', () => {
  for (let n = 1; n <= 100; n++) {
    const rf = () => stroomVoor(n);
    const a = bj.start(rf(), D.blackjack, 500, {});
    if (a.status !== 'open') continue;
    const b = bj.actie(a, { soort: 'kaart' }, rf());
    const c = bj.actie(a, { soort: 'pas' }, rf());
    // de eerste kaart van de dealer na pas is dezelfde positie als de kaart na 'kaart'
    if (c.dealer.length > 2 && b.handen[0].k.length > 2) assert.equal(c.dealer[2], b.handen[0].k[2]);
  }
});

test('blackjack: het Spiekbriefje hangt niet af van de dichte kaart', () => {
  const t = bj.start(bronVoor(['Ts', '9h', '6d', '7c'], 312)(), D.blackjack, 500, {});
  const z = bj.zicht(t);
  const t2 = JSON.parse(JSON.stringify(t)); t2.dealer[1] = kaart('Ac');
  assert.equal(bj.advies(z), bj.advies(bj.zicht(t2)));
  assert.equal(bj.advies(z), 'opgeven', '16 tegen 9 als eerste beslissing: opgeven');
  assert.equal(bj.advies(z, true), 'kaart', 'alleen kaart en pas (afronden door de bank): kaart');
});

test('blackjack: bijzetten Perfect Pairs en 21+3', () => {
  const t = bj.start(bronVoor(['7s', '8s', '7s', '9s'], 312)(), D.blackjack, 500, { pp: 100, t213: 100 });
  assert.equal(t.bijzetUit.pp, 2800, 'perfect paar 27:1');
  assert.equal(t.bijzetUit.t213, 600, '7-7-8 in schoppen: kleur 5:1, geen straat');
  const u = bj.start(bronVoor(['7s', '8s', '9s', '2d'], 312)(), D.blackjack, 500, { pp: 100, t213: 100 });
  assert.equal(u.bijzetUit.t213, 4100, 'straat in kleur 40:1');
  assert.equal(u.bijzetUit.pp, 0);
  const v = bj.start(bronVoor(['7s', '8d', '7h', '2d'], 312)(), D.blackjack, 500, { pp: 100 });
  assert.equal(v.bijzetUit.pp, 700, 'gemengd paar (zwart en rood) 6:1');
});

// ---------------------------------------------------------------- andere spellen
test('roulette: 157 posities, uitbetaling 36 / n, la partage, groepen, foutcodes', () => {
  const ro = M('roulette@1');
  assert.equal(Object.keys(ro.posities(D.roulette)).length, 157);
  const met = getal => ro.start(R.stroom(R.lijstBron([getal])), D.roulette, undefined,
    { inzetten: [['nummer:17', 100], ['rood', 1000], ['split:17-20', 200], ['groep:nulspel', 100]] });
  let t = met(17);
  assert.equal(t.getal, 17);
  assert.deepEqual(t.terug.slice(0, 3), [3600, 0, 3600]);
  assert.equal(t.inzet, 100 + 1000 + 200 + 4 * 100);
  t = met(0);
  assert.equal(t.terug[1], 500, 'la partage: de helft terug');
  assert.equal(t.terug[3], 1800, 'nulspel: split 0-3 betaalt 18 × de fiche');
  t = met(32);
  assert.equal(t.terug[1], 2000, 'rood 1:1');
  for (const [g, n] of [['buren', 9], ['overkant', 6], ['weesjes', 5], ['nulspel', 4]]) assert.equal(ro.fiches(D.roulette, { inzetten: [['groep:' + g, 100]] }).length, n);
  const fout = k => assert.throws(() => ro.start(R.stroom(R.lijstBron([1])), D.roulette, undefined, k), e => e.code === 'keuze');
  fout({ inzetten: [['nummer:37', 100]] });
  fout({ inzetten: [['nummer:1', -100]] });
  fout({ inzetten: [['nummer:1', 100], ['nummer:1', 100]] });
  fout({ inzetten: [['split:1-5', 100]] });
  fout({ inzetten: [] });
});

test('baccarat: Bank € 25 betaalt € 23,75, gelijk geeft Speler en Bank terug, beide kanten kan niet', () => {
  const ba = M('baccarat@1');
  // speler 2+3 = 5 trekt; bank 9+K = 9 staat
  const bank = ba.start(bronVoor(['2s', '9h', '3d', 'Kc', '4s'], 416)(), D.baccarat, undefined, { bank: 2500 });
  assert.equal(bank.winnaar, 'bank');
  assert.equal(bank.uit, 2500 + 2375);
  const gelijk = ba.start(bronVoor(['9s', '9h', 'Kd', 'Qc'], 416)(), D.baccarat, undefined, { speler: 1000, gelijk: 100 });
  assert.equal(gelijk.winnaar, 'gelijk');
  assert.equal(gelijk.uit, 1000 + 1000);
  assert.throws(() => ba.start(stroomVoor(1), D.baccarat, undefined, { speler: 100, bank: 100 }), e => e.code === 'beide_kanten');
  // trekregels van de bank
  const B = ba._.bankTrekt;
  assert.equal(B(5, -1), true); assert.equal(B(6, -1), false);
  assert.equal(B(3, 8), false); assert.equal(B(3, 9), true);
  assert.equal(B(4, 1), false); assert.equal(B(4, 2), true); assert.equal(B(5, 4), true); assert.equal(B(5, 3), false);
  assert.equal(B(6, 6), true); assert.equal(B(6, 8), false); assert.equal(B(7, 0), false);
});

test('mijnenveld: uitbetaling op de cent, bom, uitbetalen en afronden', () => {
  const mv = M('mijnenveld@1');
  // bommen op 0, 1, 2 (schud(25, 3) met de eerste drie posities op hun plek)
  const rf = () => R.stroom(R.lijstBron([0, 0, 0]));
  let t = mv.start(rf(), D.mijnenveld, 100, { bommen: 3 });
  assert.deepEqual(t.bommen, [0, 1, 2]);
  t = mv.actie(t, { soort: 'open', vak: 10 });
  assert.equal(mv.zicht(t).x, 110);
  const u = mv.actie(t, { soort: 'uit' });
  assert.equal(u.uit, Math.floor(100 * 97 * 25 / (100 * 22)), 'floor(inzet × 97 × C(25,1) / (100 × C(22,1)))');
  assert.equal(mv.actie(t, { soort: 'open', vak: 1 }).uit, 0, 'bom: inzet weg');
  assert.throws(() => mv.actie(t, { soort: 'open', vak: 10 }), e => e.code === 'actie');
  assert.throws(() => mv.actie(t, { soort: 'open', vak: 25 }), e => e.code === 'actie');
  const leeg = mv.start(rf(), D.mijnenveld, 1000, { bommen: 3 });
  assert.throws(() => mv.actie(leeg, { soort: 'uit' }), e => e.code === 'stap');
  assert.equal(mv.afronden(leeg).uit, 1000, 'na 24 uur zonder open vakje: inzet terug');
  assert.equal(mv.afronden(t).uit, u.uit);
  assert.throws(() => mv.start(rf(), D.mijnenveld, 100, { bommen: 25 }), e => e.code === 'keuze');
  assert.throws(() => mv.start(rf(), D.mijnenveld, 100, { bommen: 0 }), e => e.code === 'keuze');
  // 24 bommen: één stap, meteen uitbetaald
  let v = mv.start(R.stroom(R.lijstBron(new Array(24).fill(0))), D.mijnenveld, 100, { bommen: 24 });
  v = mv.actie(v, { soort: 'open', vak: 24 });
  assert.equal(v.status, 'klaar');
  assert.equal(v.uit, 2425);
});

test('hoogvlieger: knalpunt in BigInt, venster, te laat is verloren, x boven het doel telt als het doel', () => {
  const hv = M('hoogvlieger@1'), H = D.hoogvlieger;
  assert.equal(hv.knalpunt(0n, 97, 100, 100000), 100, 'direct knallen');
  assert.equal(hv.knalpunt((1n << 52n) / 2n, 97, 100, 100000), 194);
  assert.equal(hv.knalpunt((1n << 52n) - 1n, 97, 100, 100000), 100000);
  assert.equal(hv.venster(100, H), 150);
  assert.equal(hv.venster(300, H), 230);
  assert.equal(hv.venster(5000, H), 500);
  const t = hv.start(R.stroom(R.lijstBron([0x80000000, 0])), H, 1000, { doel: 300 });
  assert.equal(t.c, 194);
  assert.equal(hv.actie(t, { soort: 'uit', x: 150, opTijd: true }).uit, 1500);
  assert.equal(hv.actie(t, { soort: 'uit', x: 150, opTijd: false }).uit, 0, 'na het venster: verloren');
  assert.equal(hv.actie(t, { soort: 'uit', x: 200, opTijd: true }).uit, 0, 'boven het knalpunt: verloren');
  assert.equal(hv.afronden(t).uit, 0, 'doel 3× boven knalpunt 1,94×');
  const t2 = hv.start(R.stroom(R.lijstBron([0xffffffff, 0xffffffff])), H, 1000, { doel: 250 });
  assert.equal(hv.actie(t2, { soort: 'uit', x: 99999, opTijd: true }).uit, 2500, 'x boven het doel telt als het doel');
  assert.throws(() => hv.actie(t2, { soort: 'uit', x: 100, opTijd: true }), e => e.code === 'stap');
  assert.throws(() => hv.start(stroomVoor(1), H, 1000, { doel: 100 }), e => e.code === 'keuze');
});

test('kraslot: precies één drietal bij een prijs, geen bij verlies, nooit twee keer een hoog bedrag', () => {
  const kr = M('kraslot@1');
  for (let n = 1; n <= 3000; n++) {
    const t = kr.start(R.stroom(R.proefBron('kras' + n)), D.kraslot, 100, {});
    const tel = {};
    for (const v of t.vak) tel[v] = (tel[v] || 0) + 1;
    const drie = Object.keys(tel).filter(v => tel[v] >= 3).map(Number);
    assert.deepEqual(drie, t.prijs ? [t.prijs] : []);
    for (const h of D.kraslot.hoog) if (h !== t.prijs) assert.ok((tel[h] || 0) <= 1);
    assert.equal(t.uit, t.prijs * 100);
  }
  const g = kr.start(stroomVoor(3), D.kraslot, 0, { waarde: 2028 });
  assert.equal(g.uit, g.prijs * 2028);
  assert.throws(() => kr.start(stroomVoor(3), D.kraslot, 0, {}), e => e.code === 'keuze');
});

test('rad: 20 gelijke vakken, Gouden vak naar het bonusrad, gratis kraslot', () => {
  const ra = M('rad@1');
  const tel = new Array(20).fill(0);
  for (let i = 0; i < 20; i++) {
    const t = ra.start(R.stroom(R.lijstBron([i, 7])), D.rad, 0, { U: 100000 });
    tel[t.vak]++;
    const v = D.rad.vakken[i];
    if (v === 'kras') { assert.equal(t.uit, 0); assert.equal(t.kraslot, 2000); }
    else if (v === 'goud') assert.equal(t.uit, 100000 * D.rad.bonus[7] / 1000);
    else assert.equal(t.uit, 100000 * v / 1000);
  }
  assert.deepEqual(tel, new Array(20).fill(1));
  assert.throws(() => ra.start(stroomVoor(1), D.rad, 100, { U: 1000 }), e => e.code === 'inzet');
});

test('videopoker: vervangers van links naar rechts, beste keuze exact', () => {
  const vp = M('videopoker@1');
  const t = vp.start(stroomVoor(9), D.videopoker, 500);
  const r = vp.actie(t, { soort: 'ruil', vast: 0b10101 }, stroomVoor(9));
  assert.deepEqual(r.hand, [t.kaarten[0], t.kaarten[5], t.kaarten[2], t.kaarten[6], t.kaarten[4]]);
  assert.throws(() => vp.actie(t, { soort: 'ruil', vast: 32 }), e => e.code === 'actie');
  // vier naar royal boven een betaald paar boeren
  const hand = ['As', 'Ks', 'Qs', 'Js', 'Jh'].map(kaart);
  assert.equal(vp.besteVast(hand, D.videopoker), 0b01111);
  // een royal houd je helemaal
  assert.equal(vp.besteVast(['Ah', 'Kh', 'Qh', 'Jh', 'Th'].map(kaart), D.videopoker), 31);
});

test("hold'em: passen, meespelen en afronden met de vuistregel", () => {
  const he = M('holdem@1');
  const t = he.start(stroomVoor(4), D.holdem, 1000);
  assert.equal(t.inzet, 1000);
  const pas = he.actie(t, { soort: 'pas' });
  assert.equal(pas.uit, 0);
  assert.equal(pas.inzet, 1000);
  const mee = he.actie(t, { soort: 'mee' });
  assert.equal(mee.inzet, 3000);
  assert.ok([0, 3000].includes(mee.uit) || mee.uit >= 4000);
  const af = he.afronden(t);
  assert.equal(af.keuze, he.vuistregel(t.speler, t.tafel.slice(0, 3)) ? 'mee' : 'pas');
  assert.equal(af.afgemaakt, true);
});

test('slots: kopen geeft altijd de bonus, uitbetaling is inzet × h / 100, de grens houdt', () => {
  for (let n = 1; n <= 40; n++) {
    const sb = M('suikerbaron@1').start(stroomVoor(n), D.suikerbaron, 200, { koop: true });
    assert.ok(sb.stappen.lollys >= 4 && sb.stappen.bonus, 'Suikerbaron: kopen geeft minstens 4 lolly\'s');
    assert.equal(sb.inzet, 200 * 103);
    assert.equal(sb.uit, 2 * sb.h);
    assert.ok(sb.h <= 500000);
    const vd = M('visdief@1').start(stroomVoor(n), D.visdief, 500, { koop: true });
    assert.ok(vd.stappen.basis.boeien >= 3 && vd.stappen.bonus);
    assert.equal(vd.uit, 5 * vd.h);
    const dr = M('draak@1').start(stroomVoor(n), D.draak, 100, { koop: 'munten' });
    assert.ok(dr.stappen.munten);
    assert.equal(dr.inzet, 4000);
    assert.ok(dr.h <= 200000);
  }
  assert.throws(() => M('draak@1').start(stroomVoor(1), D.draak, 100, { koop: 'alles' }), e => e.code === 'keuze');
});
