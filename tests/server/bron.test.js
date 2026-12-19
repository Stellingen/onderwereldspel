'use strict';
// M1-06: bronnen en wachttijden. De regels zonder klok (gedeeld/bronnen.js) en de rijen op de server (lib/bron.js,
// lib/wacht.js): energie vult aan volgens de tabel per lidmaatschap, met de pot Uitgerust; gezondheid en hitte over tijd;
// cel, borg en ziekenhuis; een speler in de cel kan geen klus starten. Eigen tijdelijke database (ow_bron_...).

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const R = require('../../gedeeld/bronnen');
const G = require('../../gedeeld/grenzen');
const LID = require('../../gedeeld/regels/lid');
const E = require('../../gedeeld/regels/eenheden');
const MIS = require('../../gedeeld/regels/misdaden');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const { geefLid } = require('../hulp/lid');
const opdracht = require('../../server/lib/opdracht');
const tegoed = require('../../server/lib/tegoed');
const bron = require('../../server/lib/bron');
const wacht = require('../../server/lib/wacht');
const { SpelFout } = require('../../server/lib/boek');

const T0 = Date.UTC(2026, 11, 1, 12, 0, 0);
const S = 1000, MIN = 60 * S;
const dicht = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} is geen ${b}`);
const fout = code => e => e instanceof SpelFout && e.code === code;

function staat(o = {}) {
  const st = R.begin(Object.assign({ tier: 'gratis', rang: 0 }, o), T0);
  if (o.energie !== undefined) st.energie = { w: o.energie, t: T0 };
  if (o.pot !== undefined) st.pot = o.pot;
  if (o.hp !== undefined) st.hp = { w: o.hp, t: T0 };
  if (o.hitte !== undefined) st.hitte = { w: o.hitte, t: T0 };
  if (o.cel) st.cel = o.cel;
  if (o.arrestaties) st.arrestaties = o.arrestaties;
  return st;
}

// ---------------------------------------------------------------- regels zonder klok

test('tank: basistank per lidmaatschap uit LID, plus rang, Conditie (hooguit 50) en woning', () => {
  for (const t of LID.tiers) assert.equal(R.tank({ tier: t, rang: 0 }), LID.basistank[t]);
  assert.equal(R.tank({ tier: 'vip', rang: 5, conditie: 3, woning: 10 }), 198 + 5 + 6 + 10);
  assert.equal(R.tank({ tier: 'hr', rang: 19, conditie: 40, woning: 99 }), 216 + 19 + 50 + 60);
});

test('energie vult aan volgens de tabel per lidmaatschap: 60, 66 en 72 per uur', () => {
  for (const t of LID.tiers) {
    const st = staat({ tier: t, energie: 0 });
    dicht(R.energieOp(st, T0 + 3600 * S).w, LID.energiePerUur[t]);
    dicht(R.energieOp(st, T0 + 600 * S).w, LID.energiePerUur[t] / 6);
    // tank vol na drie uur, voor iedereen
    dicht(R.energieOp(st, T0 + 3 * 3600 * S).w, LID.basistank[t]);
  }
  // beginnersdag: 3 × zo snel, tot het einde van de eerste 24 uur
  const b = staat({ energie: 0, beginnersdagTot: T0 + 300 * S });
  dicht(R.energieOp(b, T0 + 600 * S).w, 15 + 5);
  // in de cel half zo snel, tot de cel afloopt
  const c = staat({ energie: 0, cel: { tot: T0 + 300 * S, sinds: T0 - S } });
  dicht(R.energieOp(c, T0 + 600 * S).w, 2.5 + 5);
  // terug in de tijd verandert niets
  dicht(R.energieOp(staat({ energie: 7 }), T0 - 3600 * S).w, 7);
});

test('pot Uitgerust: wat bij een volle tank verloren zou gaan, tot 3 tanks; tot 1 tank kost elk punt 1, daarboven 0,4', () => {
  const st = staat({ energie: 175 });
  const a = R.energieOp(st, T0 + 600 * S);
  dicht(a.w, 180); dicht(a.pot, 5);
  dicht(R.energieOp(st, T0 + 24 * 3600 * S).pot, 3 * 180, 1e-6);
  // boven 1 tank haalt elk punt 0,4 uit de pot, eronder 1
  const vol = staat({ energie: 180, pot: 400 });
  assert.deepEqual(R.neemEnergie(vol, 20), { ok: true, uitgerust: true });
  dicht(vol.pot, 392);
  const grens = staat({ energie: 180, pot: 190 });
  R.neemEnergie(grens, 50);
  dicht(grens.pot, 155);

  const n = R.nu(st, T0 + 600 * S);
  assert.deepEqual(R.neemEnergie(n, 10), { ok: true, uitgerust: true });
  dicht(n.energie.w, 170); dicht(n.pot, 0);
  assert.deepEqual(R.neemEnergie(n, 10), { ok: true, uitgerust: false });
  assert.deepEqual(R.neemEnergie(n, 500), { ok: false, uitgerust: false });
  dicht(n.energie.w, 160);

  // boven de tank (opkikker) blijft staan; de aanvulling loopt dan de pot in
  const o = staat({ energie: 180 });
  R.geefEnergie(o, 30);
  const x = R.energieOp(o, T0 + 600 * S);
  dicht(x.w, 210); dicht(x.pot, 10);
});

test('gezondheid +1 per minuut tot 100, hitte −1 per 120 s ×L, sterren bij 20/40/60/80/95', () => {
  dicht(R.hpOp(staat({ hp: 50 }), T0 + 10 * MIN), 60);
  dicht(R.hpOp(staat({ hp: 50 }), T0 + 3 * 3600 * S), 100);
  dicht(R.hitteOp(staat({ hitte: 50 }), T0 + 1200 * S), 40);
  dicht(R.hitteOp(staat({ tier: 'hr', hitte: 50 }), T0 + 1200 * S), 50 - 1200 / (120 / 1.4));
  dicht(R.hitteOp(staat({ hitte: 5 }), T0 + 3600 * S), 0);
  assert.deepEqual([0, 19, 20, 39, 40, 60, 80, 94.9, 95, 100].map(R.sterren), [0, 0, 1, 1, 2, 3, 4, 4, 5, 5]);
});

test('nu(): cel loopt af op zijn eigen moment (hitte −20), ziekenhuis daarna gezondheid 50', () => {
  const st = staat({ hitte: 50, cel: { tot: T0 + 60 * S, sinds: T0, reden: 'klus' } });
  const n = R.nu(st, T0 + 600 * S);
  assert.equal(n.cel, null);
  dicht(n.hitte.w, 50 - 0.5 - 20 - 4.5);
  assert.deepEqual(n.gebeurd, [{ wat: 'cel', t: T0 + 60 * S }]);
  assert.equal(R.bezet(n, T0 + 600 * S), null);
  assert.equal(R.bezet(st, T0 + 30 * S), 'in_cel');

  const z = staat();
  z.ziekenhuis = T0 + 20 * MIN;
  z.hp = { w: 0, t: z.ziekenhuis };
  assert.equal(R.bezet(z, T0 + MIN), 'in_ziekenhuis');
  assert.equal(R.beeld(z, T0 + MIN).gezondheid, 0);
  dicht(R.nu(z, T0 + 30 * MIN).hp.w, 60);
});

test('celstraf: straf × (1 + hitte/200) × recidive × (1 − korting) × L, hooguit 60 minuten', () => {
  const st = staat();
  assert.equal(R.celDuurS(st, { straf: 10 }, T0), 600);
  dicht(R.celDuurS(staat({ tier: 'vip' }), { straf: 10 }, T0), 600 / 1.2);
  dicht(R.celDuurS(st, { straf: 10, hitte: 100 }, T0), 900);
  const rec = staat({ arrestaties: [T0 - 3600 * S, T0 - 7200 * S, T0 - 25 * 3600 * S] });
  dicht(R.celDuurS(rec, { straf: 10 }, T0), 600 * 1.2, 1e-6);
  const veel = staat({ arrestaties: Array.from({ length: 9 }, (_, i) => T0 - (i + 1) * MIN) });
  dicht(R.celDuurS(veel, { straf: 10 }, T0), 600 * 1.5, 1e-6);
  dicht(R.celDuurS(staat({ charisma: 10 }), { straf: 10 }, T0), 540, 1e-6);
  dicht(R.celDuurS(staat({ charisma: 25 }), { straf: 10, korting: 0.3 }, T0), 360, 1e-6);
  assert.equal(R.celDuurS(st, { straf: 100 }, T0), 3600);
  dicht(R.celDuurS(staat({ tier: 'hr' }), { straf: 100 }, T0), 3600 / 1.4);
  assert.equal(R.celDuurS(st, { straf: 0 }, T0), 0);
});

test('borg en ziekenhuis: Gangster 20 minuten is € 1.631, zwart via een advocaat ×1,5', () => {
  const st = staat({ rang: 8, cel: { tot: T0 + 20 * MIN, sinds: T0 } });
  assert.equal(R.borg(st, T0, 'bank'), Math.round(20 * E.W(8)));
  assert.equal(R.borg(st, T0, 'bank'), 163146);
  assert.equal(R.borg(st, T0, 'zwart'), Math.round(20 * E.W(8) * 1.5));
  assert.equal(R.borg(Object.assign(st, { charisma: 10 }), T0, 'bank'), Math.round(20 * E.W(8) * 0.9));
  assert.equal(R.borg(st, T0 + 19.5 * MIN, 'bank'), Math.round(E.W(8) * 0.9), 'een begonnen minuut telt');
  assert.equal(R.borg(staat(), T0, 'bank'), 0);
  assert.equal(R.eigenRisico(staat()), 30 * E.W(0));
  assert.equal(R.ontslag(staat({ rang: 3 })), Math.round(60 * E.W(3)));
  assert.equal(R.ziekenhuisDuurS(staat()), 1200);
  dicht(R.ziekenhuisDuurS(staat({ tier: 'hr' })), 1200 / 1.4);
});

test('grenzen en lijsten: sleutels, soorten, munten, plafond', () => {
  assert.ok(G.opdrachtSleutel('01HZY3K4M5N6P7Q8R9S0T1V2W3'));
  assert.ok(!G.opdrachtSleutel('01HZY3K4M5N6P7Q8R9S0T1V2WI'), 'geen I in Crockford');
  assert.ok(!G.opdrachtSleutel('kort'));
  assert.ok(G.wachtSleutel('klus:zakkenrollen') && G.wachtSleutel('reis') && !G.wachtSleutel('Klus:x') && !G.wachtSleutel('a b'));
  assert.ok(G.bedrag(1) && G.bedrag(-1e15) && !G.bedrag(0) && !G.bedrag(1e15 + 1) && !G.bedrag(0.5));
  assert.equal(G.buitMax(), 2);
  assert.deepEqual([...R.MUNTEN], ['zwart', 'kluis', 'bank', 'xp']);
  assert.equal(new Set(R.SOORTEN).size, R.SOORTEN.length);
  assert.ok(R.SOORTEN.every(s => /^[a-z_]{1,24}$/.test(s)), 'past in grootboek.soort');
});

// ---------------------------------------------------------------- op de server

let tdb, db, nr = 0;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

async function account(tier = 0, gemaakt = new Date(Date.now() - 3 * 24 * 3600 * S)) {
  nr++;
  const naam = `br_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren: '2000-03-01', voorwaarden_versie: 1, tier, gemaakt_op: gemaakt }]);
  await geefLid(db, r.insertId, tier);                    // lidmaatschap uit lid_periode (lib/lid.js)
  return r.insertId;
}
const doe = (id, nu, fn) => opdracht.voer(db, { accountId: id, sleutel: ulid(), route: 'test/bron', verzoek: { r: Math.random() }, nu }, fn);

test.before(async () => {
  tdb = await tijdelijkeDb('bron');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 6 });
});
test.after(async () => { if (db) await db.sluit(); if (tdb) await tdb.weg(); });

test('laad maakt de rijen aan met een volle tank; energie rekent met de tijd van de server', async () => {
  const id = await account(1);
  const nu = Date.now();
  const st = (await doe(id, nu, async o => {
    const s = await bron.laad(o.c, id, o.nu);
    await bron.bewaar(o.c, id, s, o.nu);
    return s;
  })).antwoord;
  assert.equal(st.energie.w, LID.basistank.vip);
  assert.equal(st.hp.w, 100);
  assert.equal(st.hitte.w, 0);

  // tank leeg tien minuten geleden: nu 11 erbij (VIP, 66 per uur)
  await db.q('UPDATE bron SET energie_w = 0, energie_t = ? WHERE account_id = ?', [new Date(nu - 600 * S), id]);
  const b = await bron.bekijk(db, id, nu);
  dicht(b.energie.w, 11, 1e-6);
  // dezelfde rij later bekeken: meer, maar nooit boven wat de tijd toelaat
  dicht((await bron.bekijk(db, id, nu + 3600 * S)).energie.w, 77, 1e-6);

  // beginnersdag op de server: een account van een uur oud vult 3 × zo snel
  const nieuw = await account(0, new Date(nu - 3600 * S));
  await doe(nieuw, nu, async o => bron.bewaar(o.c, nieuw, await bron.laad(o.c, nieuw, o.nu), o.nu));
  await db.q('UPDATE bron SET energie_w = 0, energie_t = ? WHERE account_id = ?', [new Date(nu - 600 * S), nieuw]);
  dicht((await bron.bekijk(db, nieuw, nu)).energie.w, 30, 1e-6);
});

test('arrestatie: cel volgens de formule, 5% beslag op zwart, recidive; in de cel geen klus, daarna wel', async () => {
  const id = await account(0);
  const nu = Date.now();
  await doe(id, nu, async o => { await o.boek('zwart', 10000, 'start'); });
  const klus = MIS.klus('bedelen');

  const eerst = (await doe(id, nu, async o => {
    const st = await bron.laad(o.c, id, o.nu);
    const uit = await bron.zetCel(o, st, { straf: 10, reden: 'klus:bedelen' });
    await bron.bewaar(o.c, id, st, o.nu);
    return uit;
  })).antwoord;
  assert.equal(eerst.beslag, 500);
  assert.equal(eerst.duurS, 600);
  assert.equal(eerst.celTot, nu + 600 * S);
  assert.equal((await tegoed.lees(db, id)).zwart, 9500);

  // een speler in de cel kan geen klus starten
  await assert.rejects(doe(id, nu + 5 * S, async o => wacht.eisKlus(o.c, id, await bron.laad(o.c, id, o.nu), klus.id, o.nu)),
    e => fout('in_cel')(e) && e.extra.tot === nu + 600 * S);
  // ook niet met een andere klok in de browser: de controle krijgt alleen de tijd van de server
  await assert.rejects(doe(id, nu + 599 * S, async o => wacht.eisKlus(o.c, id, await bron.laad(o.c, id, o.nu), klus.id, o.nu)), fout('in_cel'));

  // na afloop vrij, hitte −20 (niet onder 0), en de klus mag
  const na = (await doe(id, nu + 601 * S, async o => {
    const st = await bron.laad(o.c, id, o.nu);
    const k = await wacht.eisKlus(o.c, id, st, klus.id, o.nu);
    await bron.bewaar(o.c, id, st, o.nu);
    return { k: k.id, cel: st.cel, gebeurd: st.gebeurd };
  })).antwoord;
  assert.deepEqual(na, { k: 'bedelen', cel: null, gebeurd: [{ wat: 'cel', t: nu + 600 * S }] });
  const j = (await db.q('SELECT cel_tot FROM justitie WHERE account_id = ?', [id]))[0];
  assert.equal(j.cel_tot, null);

  // tweede arrestatie binnen 24 uur: +10%
  const tweede = (await doe(id, nu + 700 * S, async o => {
    const st = await bron.laad(o.c, id, o.nu);
    const uit = await bron.zetCel(o, st, { straf: 10, beslag: false });
    await bron.bewaar(o.c, id, st, o.nu);
    return uit;
  })).antwoord;
  dicht(tweede.duurS, 660, 1e-6);
  assert.equal(tweede.beslag, 0);
  assert.ok((await tegoed.afstem(db, id)).ok);
});

test('wachttijd per actie, met de lidfactor; rang en energie worden gecontroleerd', async () => {
  const id = await account(1);
  const nu = Date.now();
  const k = MIS.klus('bedelen');
  const tot = (await doe(id, nu, async o => wacht.zetTimer(o.c, id, 'klus:' + k.id, 'klusWacht', 'vip', o.nu, { klus: k }))).antwoord;
  assert.ok(Math.abs(tot - (nu + k.wacht / 1.2 * S)) <= 1, 'VIP: 15 s gedeeld door 1,2');
  const eis = t => doe(id, t, async o => wacht.eisKlus(o.c, id, await bron.laad(o.c, id, o.nu), k.id, o.nu));
  await assert.rejects(eis(nu + 10 * S), e => fout('wacht')(e) && e.extra.tot === tot && e.status === 429);
  assert.equal((await eis(tot)).antwoord.id, 'bedelen');
  assert.deepEqual(await wacht.lees(db, id, nu), { 'klus:bedelen': tot });
  assert.deepEqual(await wacht.lees(db, id, tot), {});

  await assert.rejects(doe(id, nu, async o => wacht.eisKlus(o.c, id, await bron.laad(o.c, id, o.nu), 'villa', o.nu)), fout('rang_te_laag'));
  await assert.rejects(doe(id, nu, async o => wacht.eisKlus(o.c, id, await bron.laad(o.c, id, o.nu), 'bestaatniet', o.nu)), fout('onbekende_klus'));
  await db.q('UPDATE bron SET energie_w = 2, energie_t = ? WHERE account_id = ?', [new Date(tot), id]);
  await assert.rejects(eis(tot), fout('energie'));
  await assert.rejects(doe(id, nu, async o => wacht.zet(o.c, id, 'Fout sleutel', nu)), /ongeldige wachtsleutel/);
  assert.ok(await wacht.ruimOp(db, tot + S) >= 1);
});

test('gezondheid 0: ziekenhuis ×L met eigen risico van de bank, nooit onder nul', async () => {
  const id = await account(2);
  const nu = Date.now();
  await doe(id, nu, async o => { await o.boek('bank', 10000, 'start'); });
  const uit = (await doe(id, nu, async o => {
    const st = await bron.laad(o.c, id, o.nu);
    const a = await bron.schade(o, st, 30);
    const b = await bron.schade(o, st, 500);
    await bron.bewaar(o.c, id, st, o.nu);
    return { a, b };
  })).antwoord;
  assert.deepEqual(uit.a, { hp: 70, ziekenhuis: null });
  assert.equal(uit.b.hp, 0);
  assert.ok(Math.abs(uit.b.ziekenhuis.tot - (nu + 1200 / 1.4 * S)) <= 1, 'High roller: 20 min gedeeld door 1,4');
  assert.equal(uit.b.ziekenhuis.eigenRisico, 10000, 'eigen risico is 30 × W(0) = € 300, er stond € 100');
  assert.equal((await tegoed.lees(db, id)).bank, 0);
  await assert.rejects(doe(id, nu + MIN, async o => wacht.eisKlus(o.c, id, await bron.laad(o.c, id, o.nu), 'bedelen', o.nu)), fout('in_ziekenhuis'));
  const later = await bron.bekijk(db, id, uit.b.ziekenhuis.tot + 10 * MIN);
  dicht(later.hp.w, 60, 1e-6);
  assert.equal(later.ziekenhuis, null);
  assert.ok((await tegoed.afstem(db, id)).ok);
});
