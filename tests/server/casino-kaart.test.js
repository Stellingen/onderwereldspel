'use strict';
// C1 (19 december): ante bij Suikerbaron en Visdief, en de casinokaart die stijgt met wat je inzet en je hoogste inzet
// verhoogt tot € 50.000 per ronde. De server bepaalt alles; eigen grenzen blijven gelden. Eigen app op een vrije poort
// tussen 5200 en 5299 met een eigen tijdelijke database.

const test = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const D = require('../../gedeeld/casino/casino-data');
const LID = require('../../gedeeld/regels/lid');
const { opzet, ulid } = require('./casino-hulp');

let h;
function poortVrij(p) {
  return new Promise(ja => {
    const s = net.createServer().once('error', () => ja(false)).once('listening', () => s.close(() => ja(true)));
    s.listen(p, '127.0.0.1');
  });
}
test.before(async () => {
  const start = 5200 + Math.floor(Math.random() * 90);
  for (let i = 0; i < 100; i++) {
    const p = 5200 + ((start - 5200 + i) % 100);
    if (await poortVrij(p)) { h = await opzet(p); return; }
  }
  throw new Error('geen vrije poort tussen 5200 en 5299');
});
test.after(async () => { if (h) await h.weg(); });

const ronde = (acc, nu, spel, inzet, keuze) => h.lib.ronde(acc, { ronde_id: ulid(nu), spel, inzet, keuze }, nu).then(x => x.ronde);
const weigert = (p, code) => assert.rejects(p, e => { assert.equal(e.code, code, e.message); return true; });
const sp = async id => (await h.db.q('SELECT kaart, kaart_stand FROM casino_speler WHERE account_id = ?', [id]))[0];

test('data: vijf niveaus boven Basis, oplopend, hoogste inzet € 50.000, limiet van de kaart of de rang (de hoogste)', () => {
  assert.deepEqual(D.KAART.map(k => k.naam), ['Basis', 'Brons', 'Zilver', 'Goud', 'Platina', 'Zwart']);
  for (let i = 1; i < D.KAART.length; i++) { assert.ok(D.KAART[i].vanaf > D.KAART[i - 1].vanaf); assert.ok(D.KAART[i].draai > D.KAART[i - 1].draai); }
  assert.equal(D.MAX_RONDE, 50000);
  for (let k = 0; k < D.KAART.length; k++) {
    for (const tier of ['gratis', 'vip', 'hr']) {
      const l = D.limieten(10, tier, k), r = D.limieten(10, tier);
      for (const s in l.maxInzet) {
        assert.ok(l.maxInzet[s] >= r.maxInzet[s], 'nooit lager dan de rang');
        assert.ok(l.maxInzet[s] <= Math.max(r.maxInzet[s], D.MAX_RONDE * 100), 'nooit boven € 50.000');
        assert.ok(D.opLadder(l.maxInzet[s] / 100), 'op de ladder: ' + s);
      }
    }
  }
  assert.equal(D.limieten(2, 'gratis', 5).maxInzet.suikerbaron, 5000000);
  assert.equal(D.kaartVan(D.KAART[3].vanaf - 1), 2);
  assert.equal(D.kaartVan(D.KAART[3].vanaf), 3);
  assert.equal(D.kaartTelt(10000, 'hr'), Math.floor(10000 * LID.van('casinoLimiet', 'hr')));
});

test('ante: kost 1,25 × de inzet, alleen bij Suikerbaron en Visdief, niet samen met kopen; winst rekent met de gewone inzet', async () => {
  const id = await h.account({ rang: 10, bank: 1e9, zwart: 0 });
  const acc = await h.acc(id);
  let nu = h.klok;
  for (const spel of ['suikerbaron', 'visdief']) {
    nu += 1500;
    const r = await ronde(acc, nu, spel, 1000, { ante: true });
    assert.equal(r.inzet, 1250);
    assert.equal(r.zicht.ante, true);
    assert.equal(r.zicht.basis, 1000);
    assert.equal(r.uit, Math.floor(1000 * r.zicht.h / 100));
    nu += 1500;
    await weigert(ronde(acc, nu, spel, 1000, { ante: true, koop: true }), 'keuze');
  }
  nu += 1500;
  await weigert(ronde(acc, nu, 'draak', 1000, { ante: true }), 'keuze');
  nu += 1500;
  await weigert(ronde(acc, nu, 'suikerbaron', 1000, { ante: 'ja' }), 'keuze');
});

test('kaart: stijgt met de inzet (× lidmaatschap), verhoogt de hoogste inzet, en eigen grenzen gaan voor', async () => {
  const id = await h.account({ tier: 'gratis', rang: 4, bank: 5e10, zwart: 0 });
  const acc = await h.acc(id);
  let nu = h.klok;
  const max0 = D.limieten(4, 'gratis').maxInzet.suikerbaron;
  // net onder Brons: één ronde erover
  await h.db.q('UPDATE casino_speler SET kaart_stand = ? WHERE account_id = ?', [D.KAART[1].vanaf - max0, id]);
  await weigert(ronde(acc, nu += 1500, 'suikerbaron', D.KAART[1].draai * 100, {}), 'limiet');
  await ronde(acc, nu += 1500, 'suikerbaron', max0, {});
  const s = await sp(id);
  assert.equal(Number(s.kaart), 1);
  assert.equal(Number(s.kaart_stand), D.KAART[1].vanaf);
  const r = await ronde(acc, nu += 1500, 'suikerbaron', D.KAART[1].draai * 100, {});
  assert.equal(r.inzet, D.KAART[1].draai * 100, 'na Brons mag de hogere inzet');
  // het overzicht zegt waar je staat
  const o = await h.lib.speler(acc, nu += 10);
  assert.equal(o.kaartstand.naam, 'Brons');
  assert.equal(o.kaartstand.volgende.naam, 'Zilver');
  assert.equal(o.kaartstand.volgende.nog, D.KAART[2].vanaf - o.kaartstand.stand);
  assert.equal(o.limieten.maxInzet.suikerbaron, D.KAART[1].draai * 100);
  // eigen grens per ronde gaat voor de kaart
  await h.lib.zetGrenzen(acc, { inzet: 10000 }, nu += 10);
  await weigert(ronde(acc, nu += 1500, 'suikerbaron', 20000, {}), 'limiet');
  // Zwart: € 50.000 per draai, niet meer
  await h.db.q('UPDATE casino_speler SET kaart_stand = ?, kaart = 5, limieten = NULL WHERE account_id = ?', [D.KAART[5].vanaf, id]);
  const o2 = await h.lib.speler(acc, nu += 10);
  assert.equal(o2.limieten.maxInzet.suikerbaron, 5000000);
  assert.equal(o2.limieten.maxInzet.blackjack, 5000000);
});

test('kaart: de inzet van een High roller telt zwaarder (lid.js casinoLimiet)', async () => {
  const id = await h.account({ tier: 'hr', rang: 10, bank: 1e9, zwart: 0 });
  const acc = await h.acc(id);
  let nu = h.klok + 100000;
  await ronde(acc, nu += 1500, 'kraslot', 1000, {});
  assert.equal(Number((await sp(id)).kaart_stand), Math.floor(1000 * LID.van('casinoLimiet', 'hr')));
});
