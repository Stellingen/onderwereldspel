'use strict';
// M4-02: het protocol en de regels van het casino via de routes (07 §4.3, §4.4, §5.3, §7; advies 07-casino/09 §3.8).
// Idempotent (zelfde ronde_id drie keer: één afschrijving en één uitkomst), id_anders, verlopen, stap; 17 jaar krijgt geen
// enkele casinoroute; elke weigering laat het saldo staan; eigen grenzen strenger meteen, ruimer na 24 uur; zaden wisselen,
// onthullen en narekenen; het rad en het gratis kraslot. Eigen app op poort 3344.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const D = require('../../gedeeld/casino/casino-data');
const RNG = require('../../gedeeld/casino/rng');
const MOT = require('../../gedeeld/casino/motoren');
const TIJD = require('../../gedeeld/tijd');
const C = require('../../server/lib/casino');
const { opzet, ulid, S, UUR, DAG } = require('./casino-hulp');

let h;
test.before(async () => { h = await opzet(3344); });
test.after(async () => { if (h) await h.weg(); });
test.afterEach(async () => { const a = await h.afstem(); assert.ok(a.ok, JSON.stringify(a.verschillen)); });

const stap = () => { h.klok += 5 * S; };

test('de stroom van de server is gelijk aan die van de browser (rng.js)', () => {
  const zaad = '00'.repeat(31) + '01';
  const a = C.snelBron(zaad, 'test', 1), b = RNG.hmacBron(zaad, 'test', 1);
  for (let i = 0; i < 10000; i++) assert.equal(a(), b());
  const z = crypto.randomBytes(32).toString('hex');
  assert.equal(C.ontsleutel(h.sleutel, C.versleutel(h.sleutel, z)), z);
});

test('zelfde ronde_id drie keer: één afschrijving en één uitkomst; ander verzoek id_anders; 121 s oud verlopen', async () => {
  const id = await h.account();
  const voor = await h.saldo(id);
  const body = { ronde_id: ulid(h.klok), spel: 'suikerbaron', inzet: 1000, keuze: {}, betaal: 'zwart' };
  const r = await Promise.all([h.post('/api/casino/ronde', id, body), h.post('/api/casino/ronde', id, body)]);
  r.push(await h.post('/api/casino/ronde', id, body));
  for (const x of r) assert.equal(x.status, 200, x.tekst);
  assert.deepEqual(r[1].json.zicht, r[0].json.zicht);
  assert.deepEqual(r[2].json.zicht, r[0].json.zicht);
  assert.equal(r[2].json.zaad.nonce, r[0].json.zaad.nonce);
  const na = await h.saldo(id);
  assert.equal(na.zwart, voor.zwart - 1000 + r[0].json.uit);
  assert.equal((await h.db.q('SELECT COUNT(*) AS n FROM casino_ronde WHERE account_id = ?', [id]))[0].n, 1);
  const anders = await h.post('/api/casino/ronde', id, Object.assign({}, body, { inzet: 2000 }));
  assert.equal(anders.json.code, 'id_anders');

  // een keuzeronde: Mijnenveld drie keer gestart, één vakje drie keer: één afschrijving, één vakje
  stap();
  const mb = { ronde_id: ulid(h.klok), spel: 'mijnenveld', inzet: 1000, keuze: { bommen: 1 }, betaal: 'wit' };
  for (let i = 0; i < 3; i++) assert.equal((await h.post('/api/casino/ronde', id, mb)).status, 200);
  const v = [];
  for (let i = 0; i < 3; i++) v.push(await h.post('/api/casino/actie', id, { ronde_id: mb.ronde_id, stap: 1, actie: 'open', arg: 7 }));
  assert.ok(v.every(x => x.status === 200 && x.json.stap === 1));
  assert.deepEqual(v[2].json.zicht, v[0].json.zicht);
  // stap overslaan of een andere actie met dezelfde stap: 409 stap met de stand
  const x = await h.post('/api/casino/actie', id, { ronde_id: mb.ronde_id, stap: 1, actie: 'open', arg: 8 });
  assert.equal(x.json.code, 'stap');
  assert.equal(x.json.ronde.stap, 1);
  assert.equal((await h.post('/api/casino/actie', id, { ronde_id: mb.ronde_id, stap: 3, actie: 'uit' })).json.code, 'stap');
  const u = await h.post('/api/casino/actie', id, { ronde_id: mb.ronde_id, stap: 2, actie: 'uit' });
  if (u.json.status === 'klaar') assert.equal((await h.post('/api/casino/actie', id, { ronde_id: mb.ronde_id, stap: 3, actie: 'uit' })).json.code, 'stap');

  // 121 s oud en nog niet bekend: verlopen, ook bij later opnieuw; niets afgeschreven
  stap();
  const s0 = await h.saldo(id);
  const oud = { ronde_id: ulid(h.klok - 121 * S), spel: 'kraslot', inzet: 500, keuze: {} };
  assert.equal((await h.post('/api/casino/ronde', id, oud)).json.code, 'verlopen');
  h.klok += S;
  assert.equal((await h.post('/api/casino/ronde', id, oud)).json.code, 'verlopen');
  assert.deepEqual(await h.saldo(id), s0);
});

test('twee keer Mijnenveld tegelijk: één 200, één open_ronde; blackjack: één kaart per stap', async () => {
  const id = await h.account();
  const [a, b] = await Promise.all([h.ronde(id, 'mijnenveld', 500, { bommen: 3 }), h.ronde(id, 'mijnenveld', 500, { bommen: 3 })]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  assert.equal((a.status === 409 ? a : b).json.code, 'open_ronde');
  // blackjack zonder blackjack aan het begin
  let r;
  for (;;) { stap(); r = await h.ronde(id, 'blackjack', 2000, {}); if (r.json.status === 'open') break; }
  const k = { ronde_id: r.json.ronde_id, stap: 1, actie: 'kaart' };
  const [k1, k2] = await Promise.all([h.post('/api/casino/actie', id, k), h.post('/api/casino/actie', id, k)]);
  assert.deepEqual(k1.json.zicht.handen, k2.json.zicht.handen);
  assert.equal(k1.json.zicht.handen[0].k.length, 3);
  if (k1.json.status === 'open') {
    const p = await h.post('/api/casino/actie', id, { ronde_id: r.json.ronde_id, stap: 1, actie: 'pas' });
    assert.equal(p.json.code, 'stap');
  }
});

test('17 jaar: elke casinoroute 403 leeftijd; 18 vanaf de eerste dag van de maand na de geboortemaand', async () => {
  const jong = await h.account({ geboren: '2009-01-01', bevestigd: false });
  const voor = await h.saldo(jong);
  const rid = ulid(h.klok);
  const routes = [['GET', '/api/casino/zaad'], ['POST', '/api/casino/zaad', { klant_zaad: 'abcd' }],
    ['POST', '/api/casino/ronde', { ronde_id: rid, spel: 'kraslot', inzet: 500 }], ['POST', '/api/casino/actie', { ronde_id: rid, stap: 1, actie: 'uit' }],
    ['GET', `/api/casino/ronde/${rid}`], ['GET', `/api/casino/ronde/${rid}/wacht?stap=0`], ['POST', '/api/casino/gezien', { gezien: [] }],
    ['GET', '/api/casino/open'], ['GET', '/api/casino/geschiedenis'], ['GET', `/api/casino/controle/${rid}`], ['GET', '/api/casino/speler'],
    ['POST', '/api/casino/bevestig', {}], ['POST', '/api/casino/grenzen', { inzet: 1000 }], ['POST', '/api/casino/pauze', { duur: '1u' }],
    ['POST', '/api/casino/uit', { zeker: true }], ['POST', '/api/casino/rad', { ronde_id: rid }], ['POST', '/api/casino/favoriet', { spel: 'rad', aan: true }]];
  for (const [m, pad, body] of routes) {
    const r = await h.vraag(pad, { id: jong, body, methode: m });
    assert.equal(r.status, 403, `${m} ${pad}`);
    assert.equal(r.json.code, 'leeftijd');
  }
  assert.deepEqual(await h.saldo(jong), voor);
  assert.equal((await h.db.q('SELECT COUNT(*) AS n FROM casino_speler WHERE account_id = ?', [jong]))[0].n, 0);
  // in november 2008 geboren: vanaf 1 december 2026 18 (de klok staat op 10 december)
  const net = await h.account({ geboren: '2008-11-01' });
  assert.equal((await h.vraag('/api/casino/speler', { id: net })).status, 200);
  const dec = await h.account({ geboren: '2008-12-01' });
  assert.equal((await h.vraag('/api/casino/speler', { id: dec })).status, 403);
});

test('elke weigering de goede code en een ongewijzigd saldo', async () => {
  const id = await h.account({ rang: 10 });
  const lim = D.limieten(10, 'gratis');
  const voor = await h.saldo(id);
  const fout = async (verwacht, maak) => {
    h.klok += 300;                                   // onder de technische rem van 4 verzoeken per seconde
    const r = await maak();
    assert.equal(r.json && r.json.code, verwacht, r.tekst);
    assert.deepEqual(await h.saldo(id), voor);
  };
  await fout('limiet', () => h.ronde(id, 'kraslot', lim.maxInzet.kraslot * 2));
  await fout('limiet', () => h.ronde(id, 'kraslot', 300));                       // niet op de ladder
  await fout('limiet', () => h.ronde(id, 'kraslot', 100));                       // onder de minimuminzet (€ 2 op rang 10)
  await fout('inzet', () => h.ronde(id, 'kraslot', 250.5));
  await fout('inzet', () => h.ronde(id, 'kraslot', -100));
  await fout('spel', () => h.ronde(id, 'kluiskraker', 500));
  await fout('motor_oud', () => h.ronde(id, 'kraslot', 500, {}, { motor: 'kraslot@0' }));
  await fout('keuze', () => h.ronde(id, 'mijnenveld', 500, { bommen: 25 }));
  await fout('keuze', () => h.ronde(id, 'hoogvlieger', 500, { doel: 100 }));
  await fout('keuze', () => h.ronde(id, 'roulette', 500, { inzetten: [['nummer:37', 500]] }));
  await fout('beide_kanten', () => h.ronde(id, 'baccarat', undefined, { speler: 500, bank: 500 }));
  await fout('geen_gratis', () => h.ronde(id, 'kraslot', 0, { gratis: true }));
  await fout('limiet', () => h.ronde(id, 'blackjack', 2000, { pp: lim.maxInzet.bijzet * 2 }));
  // te weinig voor 3 × de ante bij Hold'em
  const arm = await h.account({ rang: 10, bank: 0, zwart: 5000 });
  const ra = await h.ronde(arm, 'holdem', 2000, {});
  assert.equal(ra.json.code, 'te_weinig');
  // rang 1 en de uitleg niet gelezen
  const laag = await h.account({ rang: 1 });
  assert.equal((await h.ronde(laag, 'kraslot', 500)).json.code, 'rang');
  const nieuw = await h.account({ bevestigd: false });
  assert.equal((await h.ronde(nieuw, 'kraslot', 500)).json.code, 'bevestig');
  assert.equal((await h.post('/api/casino/bevestig', nieuw, {})).status, 200);
  assert.equal((await h.ronde(nieuw, 'kraslot', 500)).status, 200);

  // de rem: 1 s over alle spellen, Mijnenveld 2 s
  stap();
  const t0 = h.klok;
  assert.equal((await h.ronde(id, 'kraslot', 500)).status, 200);
  h.klok = t0 + 999;
  const snel = await h.ronde(id, 'suikerbaron', 500);
  assert.equal(snel.json.code, 'te_snel');
  assert.equal(snel.json.wacht_ms, 1);
  h.klok = t0 + 1000;
  const mv = await h.ronde(id, 'mijnenveld', 500, { bommen: 1 });
  assert.equal(mv.status, 200);
  await h.post('/api/casino/actie', id, { ronde_id: mv.json.ronde_id, stap: 1, actie: 'open', arg: 3 });
  const mv1 = await h.vraag(`/api/casino/ronde/${mv.json.ronde_id}`, { id });
  if (mv1.json.status === 'open') await h.post('/api/casino/actie', id, { ronde_id: mv.json.ronde_id, stap: 2, actie: 'uit' });
  h.klok = t0 + 2999;
  assert.equal((await h.ronde(id, 'mijnenveld', 500, { bommen: 1 })).json.code, 'te_snel');
  h.klok = t0 + 3000;
  const mv2 = await h.ronde(id, 'mijnenveld', 500, { bommen: 1 });
  assert.equal(mv2.status, 200);
  await h.post('/api/casino/actie', id, { ronde_id: mv2.json.ronde_id, stap: 1, actie: 'open', arg: 3 });
  const mv3 = await h.vraag(`/api/casino/ronde/${mv2.json.ronde_id}`, { id });
  if (mv3.json.status === 'open') await h.post('/api/casino/actie', id, { ronde_id: mv2.json.ronde_id, stap: 2, actie: 'uit' });

  // dagwinst en dagverlies: netto sinds 05:00
  const s = await h.saldo(id);
  const dag = TIJD.dag(h.klok);
  await h.db.q('UPDATE casino_speler_dag SET uit_wit = ingezet_wit + ingezet_zwart - uit_zwart + ? WHERE account_id = ? AND dag = ?', [lim.dagWinst, id, dag]);
  stap();
  assert.equal((await h.ronde(id, 'kraslot', 500)).json.code, 'dagwinst_vol');
  await h.db.q('UPDATE casino_speler_dag SET uit_wit = uit_wit - ?, ingezet_wit = ingezet_wit + ? WHERE account_id = ? AND dag = ?',
    [lim.dagWinst, lim.dagVerlies, id, dag]);
  assert.equal((await h.ronde(id, 'kraslot', 500)).json.code, 'dagverlies_vol');
  assert.deepEqual(await h.saldo(id), s);
  // de volgende speldag (05:00) is alles weer open
  h.klok = TIJD.dagBegin(h.klok) + DAG + S;
  assert.equal((await h.ronde(id, 'kraslot', 500)).status, 200);
  await h.db.q('UPDATE casino_speler_dag SET uit_wit = ingezet_wit + uit_zwart - ingezet_zwart WHERE account_id = ? AND dag = ?', [id, dag]);

  // pauze: eerder open kan niet; voor altijd uit
  stap();
  const p = await h.post('/api/casino/pauze', id, { duur: '24u' });
  assert.equal(p.json.pauze_tot, h.klok + DAG);
  assert.equal((await h.post('/api/casino/pauze', id, { duur: '1u' })).json.pauze_tot, h.klok + DAG);
  const s2 = await h.saldo(id);
  assert.equal((await h.ronde(id, 'kraslot', 500)).json.code, 'pauze');
  h.klok += DAG + S;
  assert.equal((await h.ronde(id, 'kraslot', 500)).status, 200);
  stap();
  assert.equal((await h.post('/api/casino/uit', id, {})).status, 400);
  assert.equal((await h.post('/api/casino/uit', id, { zeker: true })).status, 200);
  const s3 = await h.saldo(id);
  assert.equal((await h.ronde(id, 'kraslot', 500)).json.code, 'uit');
  assert.equal((await h.post('/api/casino/rad', id, { ronde_id: ulid(h.klok) })).json.code, 'uit');
  assert.deepEqual(await h.saldo(id), s3);
  void s2;
});

test('eigen grenzen: strenger werkt meteen, ruimer pas na 24 uur', async () => {
  const id = await h.account({ rang: 10 });
  let g = await h.post('/api/casino/grenzen', id, { inzet: 1000 });
  assert.equal(g.json.grenzen.nu.inzet, 1000);
  assert.equal((await h.ronde(id, 'roulette', 2000, { inzetten: [['rood', 2000]] })).json.code, 'limiet');
  stap();
  assert.equal((await h.ronde(id, 'roulette', 1000, { inzetten: [['rood', 1000]] })).status, 200);
  // ruimer: wacht 24 uur
  g = await h.post('/api/casino/grenzen', id, { inzet: 5000 });
  assert.equal(g.json.grenzen.nu.inzet, 1000);
  assert.equal(g.json.grenzen.wacht.waarden.inzet, 5000);
  assert.equal(g.json.grenzen.wacht.vanaf, h.klok + DAG);
  const vanaf = h.klok + DAG;
  h.klok = vanaf - S;
  assert.equal((await h.ronde(id, 'roulette', 2000, { inzetten: [['rood', 2000]] })).json.code, 'limiet');
  h.klok = vanaf;
  assert.equal((await h.ronde(id, 'roulette', 2000, { inzetten: [['rood', 2000]] })).status, 200);
  assert.equal((await h.vraag('/api/casino/speler', { id })).json.grenzen.nu.inzet, 5000);
  // een strengere tijdens het wachten werkt meteen en haalt de ruimere weg
  await h.post('/api/casino/grenzen', id, { inzet: null });
  g = await h.post('/api/casino/grenzen', id, { inzet: 500 });
  assert.equal(g.json.grenzen.nu.inzet, 500);
  assert.equal(g.json.grenzen.wacht, null);
  // verliesgrens: standaard 0,5 × I; strenger meteen
  const sp = (await h.vraag('/api/casino/speler', { id })).json;
  assert.equal(sp.grenzen.nu.verlies, D.limieten(10, 'gratis').eigenVerliesStandaard);
  assert.equal(sp.grenzen.nu.herinnering, 60);
  await h.post('/api/casino/grenzen', id, { verlies: 400 });
  await h.db.q('UPDATE casino_speler_dag SET uit_wit = ingezet_wit, uit_zwart = ingezet_zwart WHERE account_id = ?', [id]);   // netto 0
  stap();
  const r = await h.ronde(id, 'kraslot', 500);
  // netto 0 vandaag; € 5 inzet kan € 5 verlies worden: boven de eigen grens van € 4
  assert.equal(r.json.code, 'dagverlies_vol');
  assert.equal(r.json.eigen, true);
  await h.post('/api/casino/grenzen', id, { herinnering: 15, speeltijd: 30 });
  assert.equal((await h.vraag('/api/casino/speler', { id })).json.grenzen.nu.herinnering, 15);
  assert.equal((await h.post('/api/casino/grenzen', id, { herinnering: 20 })).status, 400);
});

test('zaden: wisselen kan niet met een open ronde; onthullen, volgende hash, narekenen; van een ander 404', async () => {
  const id = await h.account({ rang: 10 });
  const z0 = (await h.vraag('/api/casino/zaad', { id })).json;
  assert.equal(z0.actief.nonce, 0);
  assert.equal(z0.actief.klant_zaad.length, 16);
  stap();
  const r1 = await h.ronde(id, 'videopoker', 2000, {});
  assert.equal(r1.json.status, 'open');
  assert.equal((await h.post('/api/casino/zaad', id, { klant_zaad: 'mijnzaad1' })).json.code, 'zaad_open');
  assert.equal((await h.vraag(`/api/casino/controle/${r1.json.ronde_id}`, { id })).json.code, 'nog_niet_onthuld');
  const af = await h.post('/api/casino/actie', id, { ronde_id: r1.json.ronde_id, stap: 1, actie: 'ruil', arg: 31 });
  assert.equal(af.json.status, 'klaar');
  stap();
  const r2 = await h.ronde(id, 'blackjack', 2000, { pp: 500 });
  let b = r2.json;
  while (b.status === 'open') { h.klok += S; b = (await h.post('/api/casino/actie', id, { ronde_id: b.ronde_id, stap: b.stap + 1, actie: b.zicht.kan.includes('dubbel') ? 'dubbel' : 'pas' })).json; }
  assert.equal((await h.post('/api/casino/zaad', id, { klant_zaad: '<b>' })).status, 400);
  assert.equal((await h.post('/api/casino/zaad', id, { klant_zaad: 'x'.repeat(33) })).status, 400);
  const w = await h.post('/api/casino/zaad', id, { klant_zaad: 'mijnzaad1' });
  assert.equal(w.status, 200, w.tekst);
  assert.equal(w.json.onthuld.hash, z0.actief.hash);
  assert.equal(RNG.zaadHash(w.json.onthuld.server_zaad), z0.actief.hash);
  assert.equal(w.json.onthuld.nonce_tot, 2);
  assert.equal(w.json.actief.hash, z0.volgend.hash);
  assert.equal(w.json.actief.klant_zaad, 'mijnzaad1');
  assert.equal(w.json.actief.nonce, 0);
  // narekenen met de code van de browser (rng.js), niet die van de server
  for (const r of [r1.json, b]) {
    const c = (await h.vraag(`/api/casino/controle/${r.ronde_id}`, { id })).json;
    assert.equal(c.server_zaad, w.json.onthuld.server_zaad);
    const M = MOT.motor(c.motor), P = D.v1[c.spel];
    const s = () => RNG.stroom(RNG.hmacBron(c.server_zaad, c.klant_zaad, c.nonce));
    let t = M.start(s(), P, c.inzet, c.keuze);
    for (const a of c.acties) t = a.a.afronden ? M.afronden(t, s()) : M.actie(t, a.a, s());
    assert.equal(t.uit, c.uit);
    assert.deepEqual(M.zicht(t), (await h.vraag(`/api/casino/ronde/${r.ronde_id}`, { id })).json.zicht);
  }
  // de ronde van een ander: 404, niet 403
  const ander = await h.account();
  assert.equal((await h.vraag(`/api/casino/controle/${r1.json.ronde_id}`, { id: ander })).status, 404);
  assert.equal((await h.vraag(`/api/casino/ronde/${r1.json.ronde_id}`, { id: ander })).status, 404);
  // hooguit 10 keer per uur
  for (let i = 0; i < 9; i++) assert.equal((await h.post('/api/casino/zaad', id, { klant_zaad: 'zaad' + i + 'xx' })).status, 200);
  assert.equal((await h.post('/api/casino/zaad', id, { klant_zaad: 'teveel' })).status, 429);
  h.klok += UUR + S;
  assert.equal((await h.post('/api/casino/zaad', id, { klant_zaad: 'weerok' })).status, 200);
});

test('het rad: één draai per speldag, wit; een gewonnen kraslot is een eigen gratis ronde', async () => {
  const id = await h.account({ rang: 10, bank: 1000, zwart: 1000 });
  const voor = await h.saldo(id);
  const rid = ulid(h.klok);
  const r = await h.post('/api/casino/rad', id, { ronde_id: rid });
  assert.equal(r.status, 200, r.tekst);
  assert.equal(r.json.soort, 'gratis');
  assert.equal((await h.post('/api/casino/rad', id, { ronde_id: rid })).json.uit, r.json.uit);
  assert.equal((await h.post('/api/casino/rad', id, { ronde_id: ulid(h.klok) })).json.code, 'rad_al');
  const na = await h.saldo(id);
  assert.deepEqual(na, { wit: voor.wit + r.json.uit, zwart: voor.zwart });
  // een gratis kraslot klaarzetten zoals het rad dat doet, en spelen: inzet 0, uitbetaling wit
  await h.db.q('UPDATE casino_speler SET gratis_kras = ? WHERE account_id = ?', [JSON.stringify([1500]), id]);
  stap();
  const k = await h.ronde(id, 'kraslot', 0, { gratis: true });
  assert.equal(k.status, 200, k.tekst);
  assert.equal(k.json.soort, 'gratis');
  assert.equal(k.json.inzet, 0);
  assert.equal(k.json.zicht.basis, 1500);
  assert.deepEqual(await h.saldo(id), { wit: na.wit + k.json.uit, zwart: na.zwart });
  stap();
  assert.equal((await h.ronde(id, 'kraslot', 0, { gratis: true })).json.code, 'geen_gratis');
  // morgen na 05:00 weer
  h.klok = TIJD.dagBegin(h.klok) + DAG + S;
  assert.equal((await h.post('/api/casino/rad', id, { ronde_id: ulid(h.klok) })).status, 200);
  // de dagtabel telt het gratis geld apart en niet in de dagwinst
  const d = await h.db.q('SELECT CAST(SUM(gratis_uit) AS CHAR) AS g, CAST(SUM(uit_wit) AS CHAR) AS u FROM casino_speler_dag WHERE account_id = ?', [id]);
  assert.equal(Number(d[0].u), 0);
  assert.ok(Number(d[0].g) >= r.json.uit + k.json.uit);
});

test('gezien en nog_te_zien: het saldo verraadt een onbekeken uitslag niet', async () => {
  const id = await h.account({ rang: 10 });
  const r = await h.ronde(id, 'kraslot', 2500, {});
  assert.equal(r.json.nog_te_zien, r.json.uit);
  stap();
  const o = (await h.vraag('/api/casino/open', { id })).json;
  assert.equal(o.length, r.json.uit > 0 || r.json.stappen > 0 ? 1 : 0);
  const r2 = await h.ronde(id, 'suikerbaron', 500, {}, { gezien: [[r.json.ronde_id, 1]] });
  assert.equal(r2.json.nog_te_zien, r2.json.uit);
  assert.equal((await h.post('/api/casino/gezien', id, { gezien: [[r2.json.ronde_id, r2.json.stappen]] })).status, 200);
  assert.equal((await h.vraag('/api/casino/open', { id })).json.length, 0);
  // bekeken: geen bewaard antwoord meer, toch hetzelfde zicht (opnieuw gemaakt)
  const rij = (await h.db.q('SELECT antwoord FROM casino_ronde WHERE ronde_id = ?', [r2.json.ronde_id]))[0];
  assert.equal(rij.antwoord, null);
  assert.deepEqual((await h.vraag(`/api/casino/ronde/${r2.json.ronde_id}`, { id })).json.zicht, r2.json.zicht);
  const gs = (await h.vraag('/api/casino/geschiedenis?spel=suikerbaron', { id })).json;
  assert.equal(gs.length, 1);
  assert.equal(gs[0].uit, r2.json.uit);
});
