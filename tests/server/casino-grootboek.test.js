'use strict';
// M4-02: geld van het casino. Zwart erin is zwart eruit tot op de cent; een gratis account en een High roller met hetzelfde
// zaad krijgen dezelfde uitkomsten en verschillen alleen in de limiet; de taak casino-af rondt open rondes af.
// De 20.000 willekeurige rondes staan in tests/lang/casino-rondes-1 tot en met -10 (elk 2.000, elk eigen database; test:alles).
// Eigen app op poort 3341 met een eigen database. Toeval van de test: proefBron (vast zaad), het casino zelf: crypto.

const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../../gedeeld/casino/casino-data');
const RNG = require('../../gedeeld/casino/rng');
const TIJD = require('../../gedeeld/tijd');
const C = require('../../server/lib/casino');
const taak = require('../../server/taken/casino-af');
const { opzet, ulid, S, MIN, DAG } = require('./casino-hulp');

const { zet, dobbel, speelRonde } = require('./casino-rondes');
let h;

test.before(async () => { h = await opzet(3341); zet(h); });
test.after(async () => { if (h) await h.weg(); });

// inzetten tot een tiende van de limiet van de rang (sinds S6 zijn die hoog): 500 rondes blijven onder de eigen verliesgrens
const klein = l => Object.assign({}, l, { maxInzet: Object.fromEntries(Object.entries(l.maxInzet).map(([k, v]) => [k, Math.max(l.minInzet, Math.floor(v / 1000) * 100)])) });

test('zwart inzetten geeft zwart terug, wit inzetten wit, tot op de cent', async () => {
  const id = await h.account({ rang: 10, bank: 0, zwart: 2e8 });
  const acc = await h.acc(id);
  const d = dobbel('zwart');
  let nu = h.klok;
  const lim = klein(h.lib.limieten(acc, 10, nu));
  for (let i = 0; i < 300; i++) nu = (await speelRonde(acc, 10, nu, d, { betaal: d.kies(['auto', 'zwart']), lim })).nu;
  const s = await h.saldo(id);
  assert.equal(s.wit, 0);
  const r = await h.db.q(`SELECT CAST(SUM(uit_zwart - inzet_zwart) AS CHAR) AS z, CAST(SUM(uit_wit + inzet_wit) AS CHAR) AS w,
    SUM(uit_zwart <> uit) AS anders FROM casino_ronde WHERE account_id = ?`, [id]);
  assert.equal(s.zwart, 2e8 + Number(r[0].z));
  assert.equal(Number(r[0].w), 0);
  assert.equal(Number(r[0].anders), 0);

  // alleen wit terwijl er ook zwart is: alles wat terugkomt is wit
  const id2 = await h.account({ rang: 10, bank: 2e8, zwart: 2e8 });
  const acc2 = await h.acc(id2);
  nu = h.klok;
  for (let i = 0; i < 200; i++) nu = (await speelRonde(acc2, 10, nu, d, { betaal: 'wit', lim })).nu;
  const s2 = await h.saldo(id2);
  assert.equal(s2.zwart, 2e8);
  const r2 = await h.db.q('SELECT CAST(SUM(uit_wit - inzet_wit) AS CHAR) AS w FROM casino_ronde WHERE account_id = ?', [id2]);
  assert.equal(s2.wit, 2e8 + Number(r2[0].w));
  // te weinig zwart met "alleen zwart": geweigerd, saldo gelijk
  const id3 = await h.account({ rang: 10, bank: 1e8, zwart: 100 });
  await assert.rejects(h.lib.ronde(await h.acc(id3), { ronde_id: ulid(h.klok), spel: 'kraslot', inzet: 500, betaal: 'zwart' }, h.klok), e => e.code === 'te_weinig');
  assert.deepEqual(await h.saldo(id3), { wit: 1e8, zwart: 100 });
  // automatisch: eerst zwart, dan wit
  const r3 = (await h.lib.ronde(await h.acc(id3), { ronde_id: ulid(h.klok), spel: 'mijnenveld', inzet: 500, keuze: { bommen: 3 } }, h.klok)).ronde;
  const rij = (await h.db.q('SELECT inzet_wit, inzet_zwart FROM casino_ronde WHERE ronde_id = ?', [r3.ronde_id]))[0];
  assert.deepEqual([Number(rij.inzet_wit), Number(rij.inzet_zwart)], [400, 100]);
  const a = await h.afstem();
  assert.ok(a.ok, JSON.stringify(a.verschillen));
});

test('gratis en High roller met hetzelfde zaad: dezelfde uitkomsten, alleen de limiet verschilt', async () => {
  const g = await h.account({ tier: 'gratis', rang: 10 });
  const hr = await h.account({ tier: 'hr', rang: 10 });
  const ag = await h.acc(g), ahr = await h.acc(hr);
  await h.lib.zaadLees(ag, h.klok);
  await h.lib.zaadLees(ahr, h.klok);
  const z = (await h.db.q("SELECT server_zaad, zaad_hash, klant_zaad FROM casino_zaad WHERE account_id = ? AND soort = 'actief'", [g]))[0];
  await h.db.q("UPDATE casino_zaad SET server_zaad = ?, zaad_hash = ?, klant_zaad = ? WHERE account_id = ? AND soort = 'actief'",
    [z.server_zaad, z.zaad_hash, z.klant_zaad, hr]);
  const dg = dobbel('gelijk'), dh = dobbel('gelijk');
  let ng = h.klok, nh = h.klok;
  for (let i = 0; i < 240; i++) {
    const spel = C.SPELLEN[i % C.SPELLEN.length];
    const lim = klein(h.lib.limieten(ag, 10, ng));   // zelfde inzet: binnen de limiet van gratis (een tiende, onder de eigen verliesgrens)
    const ug = await speelRonde(ag, 10, ng, dg, { spel, betaal: 'auto', lim });
    const uh = await speelRonde(ahr, 10, nh, dh, { spel, betaal: 'auto', lim });
    ng = ug.nu; nh = uh.nu;
    assert.deepEqual(uh.ronde.zicht, ug.ronde.zicht, `${spel} ronde ${i}`);
    assert.equal(uh.ronde.uit, ug.ronde.uit);
    assert.equal(uh.ronde.zaad.nonce, ug.ronde.zaad.nonce);
  }
  // de limieten: alleen lidK verschilt (07 §6)
  const lg = h.lib.limieten(ag, 10, h.klok), lh = h.lib.limieten(ahr, 10, h.klok);
  assert.equal(lg.lidK, 1);
  assert.equal(lh.lidK, 1.4);                    // de lijn: High roller 140% (besluit eigenaar 19 dec)
  assert.deepEqual(lh, D.limieten(10, 'hr'));
  assert.deepEqual(lg, D.limieten(10, 'gratis'));
  assert.ok(Math.abs(lh.maxUit - lg.maxUit * 1.4) <= 1);
  assert.ok(Math.abs(lh.dagWinst - lg.dagWinst * 1.4) <= 1);
  assert.ok(lh.maxInzet.roulette > lg.maxInzet.roulette);
  const inzet = lh.maxInzet.roulette;
  await assert.rejects(h.lib.ronde(ag, { ronde_id: ulid(ng), spel: 'roulette', inzet, keuze: { inzetten: [['rood', inzet]] } }, ng),
    e => e.code === 'limiet' && e.extra.max === lg.maxInzet.roulette);
  const ok = await h.lib.ronde(ahr, { ronde_id: ulid(nh), spel: 'roulette', inzet, keuze: { inzetten: [['rood', inzet]] } }, nh);
  assert.equal(ok.ronde.status, 'klaar');
});

test('de taak casino-af rondt open rondes af: na 24 uur met de beste keuze, Hoogvlieger na t_knal + W + 5 s', async () => {
  const id = await h.account({ rang: 10, bank: 1e8, zwart: 1e8 });
  const acc = await h.acc(id);
  let nu = h.klok;
  const open = {};
  for (const [spel, inzet, keuze, betaal] of [['blackjack', 2000, {}, 'wit'], ['videopoker', 2000, {}, 'zwart'], ['holdem', 2000, {}, 'auto'],
    ['mijnenveld', 2000, { bommen: 5 }, 'zwart']]) {
    for (;;) {                       // een blackjack met een blackjack is meteen klaar: dan nog een
      const r = (await h.lib.ronde(acc, { ronde_id: ulid(nu), spel, inzet, keuze, betaal }, nu)).ronde;
      nu += 4001;
      if (r.status === 'open') { open[spel] = r; break; }
    }
  }
  const voor = await h.saldo(id);
  // 23 uur later: nog niets
  let u = await taak.doe(h.ctx, nu + 23 * 3600 * S);
  assert.equal((await h.db.q("SELECT COUNT(*) AS n FROM casino_ronde WHERE account_id = ? AND status = 'open'", [id]))[0].n, 4);
  // 24 uur later: alles klaar
  u = await taak.doe(h.ctx, nu + DAG + MIN);
  assert.ok(u.afgerond >= 4);
  assert.equal(u.fouten, 0);
  const rijen = await h.db.q('SELECT spel, status, inzet_wit, inzet_zwart, uit, uit_wit, uit_zwart, acties FROM casino_ronde WHERE ronde_id IN (?)',
    [Object.values(open).map(r => r.ronde_id)]);
  for (const r of rijen) {
    assert.equal(r.status, 'klaar', r.spel);
    assert.ok(JSON.parse(r.acties).some(a => a.a.afronden || a.a.soort === 'pas'), r.spel);
  }
  // Mijnenveld zonder open vakje: de inzet terug in dezelfde kleur (zwart)
  const mv = rijen.find(r => r.spel === 'mijnenveld');
  assert.deepEqual([Number(mv.uit), Number(mv.uit_zwart), Number(mv.uit_wit)], [2000, 2000, 0]);
  const na = await h.saldo(id);
  const holdem = rijen.find(r => r.spel === 'holdem');
  const hi = Number(holdem.inzet_wit) + Number(holdem.inzet_zwart);
  assert.ok(hi === 2000 || hi === 6000, 'Hold\'em: passen (ante) of meespelen (3 × ante)');
  const terug = rijen.reduce((s, r) => s + Number(r.uit), 0);
  assert.equal(na.wit + na.zwart - voor.wit - voor.zwart, terug - (hi - 2000));

  // Hoogvlieger: open vlucht met doel 1.000×; de taak sluit hem pas na t_knal + W + 5 s
  nu += DAG + 2 * MIN;
  const hv = (await h.lib.ronde(acc, { ronde_id: ulid(nu), spel: 'hoogvlieger', inzet: 1000, keuze: { doel: 100000, rtt: 100 } }, nu)).ronde;
  const st = JSON.parse((await h.db.q('SELECT toestand FROM casino_ronde WHERE ronde_id = ?', [hv.ronde_id]))[0].toestand);
  const m = C.hvMoment(st.m, st.hv);
  u = await taak.doe(h.ctx, Math.floor(m.op) + 4000);
  assert.equal(u.hoogvlieger, 0);
  u = await taak.doe(h.ctx, Math.ceil(m.op) + 5000);
  assert.equal(u.hoogvlieger, 1);
  const hr = (await h.db.q('SELECT status, uit FROM casino_ronde WHERE ronde_id = ?', [hv.ronde_id]))[0];
  assert.equal(hr.status, 'klaar');
  assert.equal(Number(hr.uit), st.m.c >= 100000 ? 1000 * 1000 : 0);

  // niet bekeken slotronde: na 24 uur als bekeken
  const s = (await h.lib.ronde(acc, { ronde_id: ulid(nu + 10000), spel: 'kraslot', inzet: 500 }, nu + 10000)).ronde;
  await taak.doe(h.ctx, nu + 10000 + DAG + MIN);
  const sr = (await h.db.q('SELECT getoond_stap, eind, antwoord FROM casino_ronde WHERE ronde_id = ?', [s.ronde_id]))[0];
  assert.equal(Number(sr.getoond_stap), Number(sr.eind));
  assert.equal(sr.antwoord, null);
  // bekijk opnieuw: opnieuw gemaakt uit zaad en nonce, zelfde zicht
  const weer = await h.lib.haal(acc, s.ronde_id, nu + 2 * DAG);
  assert.deepEqual(weer.zicht, s.zicht);
  const a = await h.afstem();
  assert.ok(a.ok, JSON.stringify(a.verschillen));
  void TIJD;
});
