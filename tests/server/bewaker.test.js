'use strict';
// M2-05: de bewaker (server/lib/bewaker.js) en signalen (server/lib/signalen.js), alleen het serverdeel.
// Bron voor "eerlijk" is de simulatie (scripts/sim/economie.js): de bots `perfect` en `mens` spelen klussen volgens de
// regels; de test vangt per poging wat de server op het kaartje zou schrijven (klus, rang, vakmanschap, kans, s, buit).
// - geen enkel venster van een eerlijke speler (gewoon of perfect, gratis of High roller) komt boven de grens
//   Σ EV_perfect × (1 + 1,2/√N); een speler die dubbel geboekt krijgt, wel;
// - in de database: de nacht laat eerlijke accounts met rust, markeert boven de grens en elke boeking die niet bij zijn
//   kaartje past, zet verdacht bij 3 keer te snel, en bant nooit;
// - terugdraaien maakt tegenboekingen (nooit wissen), twee keer terugdraaien boekt niets dubbel, en het grootboek blijft
//   kloppen met het tegoed, ook als de speler het geld al uitgaf.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const K = require('../../gedeeld/regels/kans');
const MIS = require('../../gedeeld/regels/misdaden');
const MG = require('../../gedeeld/mg/tabel');
const sim = require('../../scripts/sim/economie');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const bewaker = require('../../server/lib/bewaker');
const signalen = require('../../server/lib/signalen');
const opdracht = require('../../server/lib/opdracht');
const tegoed = require('../../server/lib/tegoed');
const { SpelFout } = require('../../server/lib/boek');

const UUR = 36e5, DAG = 24 * UUR;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

// ---------------------------------------------------------------------------------------------------- simulatie

// Speel de simulatie en vang elke poging zoals de klusroute hem zou opschrijven. De simulatie roept per poging
// K.kans(o), dan K.xp({..., gelukt, uitgerust}) en bij succes K.buit(o, u); overzichten roepen K.xp met `rang` erin.
function vang(opt) {
  const oud = { kans: K.kans, xp: K.xp, buit: K.buit };
  let laatst = null;
  const lijst = [];
  K.kans = o => { const k = oud.kans(o); laatst = { o, k }; return k; };
  K.xp = o => {
    if ('uitgerust' in o && !('rang' in o) && laatst && laatst.o.klus === o.klus) {
      lijst.push({ klus: o.klus.id, rang: laatst.o.rang, sterren: laatst.o.sterren, klusNr: laatst.o.klusNr, kans: Math.round(laatst.k * 10) / 10,
        s: o.overslaan ? null : K.score(o.s), overslaan: !!o.overslaan, buit: 0, lijn: laatst.o.lijn || 1 });
    }
    return oud.xp(o);
  };
  K.buit = (o, u) => { const b = oud.buit(o, u); lijst[lijst.length - 1].buit = b; return b; };
  try { sim.simuleer(opt); } finally { Object.assign(K, oud); }
  return lijst;
}

// Grootste verhouding geboekt / toegestaan over alle aaneengesloten vensters van N pogingen.
function vensters(lijst, lengtes, factor = 1) {
  const ev = lijst.map(bewaker.evPerfect);
  const pe = [0], pb = [0];
  for (let i = 0; i < lijst.length; i++) { pe.push(pe[i] + ev[i]); pb.push(pb[i] + lijst[i].buit * factor); }
  const uit = {};
  for (const N of lengtes) {
    let max = 0, boven = 0, n = 0;
    const f = 1 + 1.2 / Math.sqrt(N);
    for (let i = 0; i + N <= lijst.length; i++) {
      const r = (pb[i + N] - pb[i]) / ((pe[i + N] - pe[i]) * f);
      n++;
      if (r > max) max = r;
      if (r > 1) boven++;
    }
    uit[N] = { max, boven, n };
  }
  return uit;
}

const SPELERS = {};
test.before(() => {
  for (const spel of ['perfect', 'mens']) {
    for (const tier of ['gratis', 'hr']) SPELERS[`${spel}-${tier}`] = vang({ tier, ritme: 'elke2uur', spel, zaad: `bewaker-${spel}-${tier}`, dagen: 40 });
  }
});

test('grens: geen venster van een eerlijke speler komt erboven (gewoon en perfect, gratis en High roller)', () => {
  for (const [naam, lijst] of Object.entries(SPELERS)) {
    assert.ok(lijst.length > 2000, `${naam}: ${lijst.length} pogingen`);
    assert.ok(lijst.some(k => k.buit > 0) && lijst.some(k => k.buit === 0), naam);
    const v = vensters(lijst, [1, 2, 5, 10, 20, 50, 100, 150]);
    for (const [N, x] of Object.entries(v)) assert.equal(x.boven, 0, `${naam}, N = ${N}: ${x.boven} van ${x.n} vensters boven de grens (max ${x.max.toFixed(3)})`);
  }
  // de grens zelf: Σ EV_perfect × (1 + 1,2/√N)
  const vijf = SPELERS['perfect-gratis'].slice(0, 5);
  const g = bewaker.grens(vijf);
  assert.ok(Math.abs(g.toegestaan - vijf.reduce((x, p) => x + bewaker.evPerfect(p), 0) * (1 + 1.2 / Math.sqrt(5))) < 1e-6);
  const k = { klus: 'bedelen', rang: 0, sterren: 0, kans: 80, s: 0.6 };
  assert.ok(Math.abs(bewaker.grens([k, k, k, k]).factor - 1.6) < 1e-12);
  assert.equal(bewaker.grens([]).toegestaan, 0);
  // perfect telt als s = 1: hoger dan de kans die er stond, nooit lager
  const ev = bewaker.evPerfect(k);
  const klus = MIS.klus('bedelen');
  assert.ok(ev > 0.80 * (klus.lo + klus.hi) / 2 * K.buitFactor({ klus, rang: 0, s: 0.6 }));
});

test('grens: een perfecte speler die alles dubbel geboekt krijgt, valt op', () => {
  const lijst = SPELERS['perfect-gratis'];
  const v = vensters(lijst, [20, 50, 100], 2);
  assert.ok(v[20].boven / v[20].n > 0.95, `N = 20: ${v[20].boven} van ${v[20].n}`);
  assert.equal(v[50].boven, v[50].n);
  assert.equal(v[100].boven, v[100].n);
});

// ---------------------------------------------------------------------------------------------------- database

let tdb, db, nr = 0;
const NU = Date.UTC(2026, 11, 11, 4, 0, 0);
const ctx = { log: maakLog({ stil: true }) };

async function account() {
  nr++;
  const naam = `bw_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren: '1990-03-01', voorwaarden_versie: 1 }]);
  await tegoed.maakAan(db.pool, r.insertId, NU - 2 * DAG);
  return r.insertId;
}

/*
 * Zet pogingen als kaartjes in klus_ticket en boek de buit zoals de klusroute doet (soort 'klus', ref = einde van het
 * kaartje). o = { boekKeer: 1 (2 = dubbele boeking), kaartjeFactor: 1 (de server rekent verkeerd), duurMs }.
 */
async function speel(id, pogingen, o = {}) {
  const n = pogingen.length;
  const ids = [];
  for (let i = 0; i < n; i++) {
    const p = pogingen[i];
    const k = MIS.klus(p.klus);
    const t = NU - 23 * UUR + Math.floor(i * (22 * UUR) / n);
    const ticket = ulid();
    const buit = Math.round(p.buit * (o.kaartjeFactor || 1));
    const mg = { rangKlus: k.rang, rang: p.rang, sterren: p.sterren, klusNr: 100, ruim: false };
    const uitslag = { _start: { klusNr: 100, mg, en: k.en }, ticket, klus: k.id, telt: p.overslaan ? 'overgeslagen' : 'gespeeld',
      overslaan: p.overslaan, s: p.s, kans: p.kans, gelukt: p.buit > 0, buit, lijn: p.lijn || 1 };   // de lijn van het lid (19 dec)
    const duur = o.duurMs != null ? o.duurMs : p.overslaan ? 0 : MG.stand(k.spel, mg).minDuurMs + 2000;
    await db.q(`INSERT INTO klus_ticket (id, account_id, soort, ref, bron, spel, motor, zaad, start_op, status, s, duur_ms, uitslag, klaar_op)
      VALUES (?, ?, 'klus', ?, 'klik', ?, 1, 1, ?, 'klaar', ?, ?, ?, ?)`,
    [ticket, id, k.id, p.overslaan ? null : k.spel, new Date(t - duur), p.s, duur, JSON.stringify(uitslag), new Date(t)]);
    if (buit > 0) {
      await opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/klus', nu: t }, async x => {
        for (let j = 0; j < (o.boekKeer || 1); j++) await x.boek('zwart', buit, 'klus', { ref: ticket.slice(-12), detail: { klus: k.id } });
      });
    }
    ids.push(ticket);
  }
  return ids;
}

// Een dag uit de simulatie: de pogingen van speldag `dag` (zo veel als een speler op een dag doet).
function dagVan(lijst, vanaf, aantal) { return lijst.slice(vanaf, vanaf + aantal); }

const signaal = async (id, soort) => db.q('SELECT * FROM signalen WHERE account_id = ? AND soort = ?', [id, soort]);

test('database: de nacht laat eerlijke spelers met rust en markeert wie boven de grens verdient', async t => {
  tdb = await tijdelijkeDb('bewaker');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 6 });
  ctx.db = db;
  t.after(async () => { await db.sluit(); await tdb.weg(); });

  const gewoon = await account(), perfect = await account(), dubbel = await account(), fout = await account();
  await speel(gewoon, dagVan(SPELERS['mens-gratis'], 1500, 120));
  await speel(perfect, dagVan(SPELERS['perfect-hr'], 1500, 120));
  await speel(dubbel, dagVan(SPELERS['perfect-gratis'], 1500, 120), { boekKeer: 2 });
  await speel(fout, dagVan(SPELERS['perfect-gratis'], 1700, 120), { kaartjeFactor: 2 });

  const uit = await bewaker.nacht(ctx, NU);
  assert.equal(uit.accounts, 4);
  for (const id of [gewoon, perfect]) {
    assert.equal((await db.q('SELECT COUNT(*) AS n FROM signalen WHERE account_id = ?', [id]))[0].n, 0, `eerlijk account ${id}`);
    const c = await bewaker.controleer(db, id, NU, { schrijven: false });
    assert.equal(c.klus.boven, false);
    assert.ok(c.klus.geboekt > 0 && c.klus.geboekt < c.klus.toegestaan);
    assert.deepEqual(c.afwijkend, []);
  }
  // dubbel geboekt: boven de grens en elke boeking wijkt af van zijn kaartje
  const d = await bewaker.controleer(db, dubbel, NU, { schrijven: false });
  assert.equal(d.klus.boven, true);
  assert.ok(d.afwijkend.length > 50);
  const sd = await signaal(dubbel, 'invariant');
  assert.equal(sd.length, 1);
  assert.equal(Number(sd[0].afgehandeld), 0);
  // de server rekende zelf te veel (kaartje en boeking zijn het eens): alleen de grens vangt het
  const f = await bewaker.controleer(db, fout, NU, { schrijven: false });
  assert.deepEqual([f.klus.boven, f.afwijkend.length], [true, 0]);
  assert.equal((await signaal(fout, 'invariant')).length, 1);
  assert.match((await signaal(fout, 'invariant'))[0].detail, /boven de grens/);
  // tegoed en grootboek kloppen overal; de bewaker bant nooit en zet niemand op verdacht hiervoor
  assert.ok((await tegoed.afstem(db)).ok);
  const a = await db.q('SELECT status, verdacht FROM accounts WHERE id IN (?)', [[gewoon, perfect, dubbel, fout]]);
  for (const r of a) assert.deepEqual([r.status, Number(r.verdacht)], ['actief', 0]);
  // twee keer draaien: hetzelfde signaal telt op, geen tweede rij
  await bewaker.nacht(ctx, NU);
  const sd2 = await signaal(dubbel, 'invariant');
  assert.equal(sd2.length, 1);
  assert.equal(Number(sd2[0].aantal), 4, 'grens en kaartjes, twee nachten: één rij die optelt');
  // beheer ziet ze, de taak draait één keer per speldag
  const open = await signalen.open(db, { soort: 'invariant' });
  assert.deepEqual(new Set(open.map(s => s.accountId)), new Set([dubbel, fout]));
  const t1 = await bewaker.taak.doe(ctx, NU);
  const t2 = await bewaker.taak.doe(ctx, NU + UUR);
  assert.ok(t1.accounts === 4 && t2.overgeslagen);
  assert.ok(await signalen.afhandelen(db, open[0].id));
  assert.equal((await signalen.open(db, { soort: 'invariant' })).length, 1);

  // ---------------------------------------------------------------- tempo: 3 keer onder 0,5 × minDuur → verdacht
  const snel = await account(), bijna = await account();
  const kort = dagVan(SPELERS['mens-gratis'], 100, 40).filter(p => !p.overslaan);
  await speel(snel, kort.slice(0, 3), { duurMs: 100 });
  await speel(bijna, kort.slice(3, 5), { duurMs: 100 });
  await speel(bijna, kort.slice(5, 20));
  await bewaker.nacht(ctx, NU);
  const s = (await db.q('SELECT a.status, a.verdacht, t.zichtbaar FROM accounts a JOIN tegoed t ON t.account_id = a.id WHERE a.id = ?', [snel]))[0];
  assert.deepEqual([s.status, Number(s.verdacht), Number(s.zichtbaar)], ['actief', 1, 0]);
  assert.equal((await signaal(snel, 'verdacht_auto')).length, 1);
  const b = (await db.q('SELECT verdacht FROM accounts WHERE id = ?', [bijna]))[0];
  assert.equal(Number(b.verdacht), 0);
  // beheer zet het weer uit
  await signalen.zetVerdacht(db, snel, false);
  const s2 = (await db.q('SELECT a.verdacht, t.zichtbaar FROM accounts a JOIN tegoed t ON t.account_id = a.id WHERE a.id = ?', [snel]))[0];
  assert.deepEqual([Number(s2.verdacht), Number(s2.zichtbaar)], [0, 1]);

  // ---------------------------------------------------------------- terugdraaien
  const voor = await tegoed.lees(db, dubbel);
  const klusRegels = await db.q("SELECT id, bedrag FROM grootboek WHERE account_id = ? AND soort = 'klus'", [dubbel]);
  const som = klusRegels.reduce((x, r) => x + Number(r.bedrag), 0);
  await assert.rejects(bewaker.terugdraai(db, { accountId: dubbel, vanaf: NU - DAG, soorten: ['terugdraai'], door: 1, reden: 'x', nu: NU }), SpelFout);
  await assert.rejects(bewaker.terugdraai(db, { accountId: dubbel, vanaf: NU + DAG, soorten: ['klus'], door: 1, reden: 'x', nu: NU }), SpelFout);
  const tr = await bewaker.terugdraai(db, { accountId: dubbel, vanaf: NU - DAG, soorten: ['klus'], door: 1, reden: 'dubbele boekingen', nu: NU });
  assert.deepEqual([tr.regels, tr.som.zwart, tr.tekort.zwart], [klusRegels.length, -som, 0]);
  assert.equal((await tegoed.lees(db, dubbel)).zwart, voor.zwart - som);
  // niets gewist: de oude regels staan er nog, de tegenboekingen ernaast
  assert.equal((await db.q("SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ? AND soort = 'klus'", [dubbel]))[0].n, klusRegels.length);
  const tegen = await db.q("SELECT ref, bedrag, herkomst FROM grootboek WHERE account_id = ? AND soort = 'terugdraai' ORDER BY id", [dubbel]);
  assert.equal(tegen.length, klusRegels.length);
  assert.ok(tegen.every(r => r.herkomst === 'beheer' && /^gb:\d+$/.test(r.ref)));
  assert.deepEqual(new Set(tegen.map(r => r.ref)), new Set(klusRegels.map(r => 'gb:' + r.id)));
  assert.ok((await tegoed.afstem(db)).ok, 'grootboek klopt met tegoed na terugdraaien');
  // nog eens: niets dubbel
  const tr2 = await bewaker.terugdraai(db, { accountId: dubbel, vanaf: NU - DAG, soorten: ['klus'], door: 1, reden: 'nog eens', nu: NU });
  assert.deepEqual([tr2.regels, tr2.overgeslagen], [0, klusRegels.length]);
  assert.equal((await signaal(dubbel, 'terugdraai')).length, 1);

  // de speler gaf het geld al uit: terugdraaien gaat tot nul, het tekort staat erbij, nooit onder nul
  const uitgever = await account();
  await speel(uitgever, dagVan(SPELERS['perfect-gratis'], 1300, 30));
  const had = (await tegoed.lees(db, uitgever)).zwart;
  assert.ok(had > 1000);
  await opdracht.voer(db, { accountId: uitgever, sleutel: null, route: 'test/koop', nu: NU - UUR }, x => x.boek('zwart', -(had - 1000), 'winkel_koop'));
  const tr3 = await bewaker.terugdraai(db, { accountId: uitgever, vanaf: NU - DAG, soorten: ['klus'], door: 1, reden: 'test tekort', nu: NU });
  assert.deepEqual([tr3.som.zwart, tr3.tekort.zwart], [-1000, had - 1000]);
  assert.equal((await tegoed.lees(db, uitgever)).zwart, 0);
  assert.ok((await tegoed.afstem(db)).ok);
  const st = (await db.q("SELECT status FROM accounts WHERE id = ?", [uitgever]))[0];
  assert.equal(st.status, 'actief');
});
