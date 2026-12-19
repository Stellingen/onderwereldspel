'use strict';
// M2-08: families op de server (gat G2). Eigen kleine app op poort 3347 met een eigen tijdelijke database.
//
// Wat hier gecontroleerd wordt (BOUWPLAN M2-08, ontwerp 01 §11, advies 01-spel/08 §3.2 tot §3.5, FEITEN §7.6):
//   - de twaalf families met precies de namen uit FEITEN §7.6, zonder afkomst of echte wijk; periode 48 uur van 20:00
//   - lid worden vanaf de rang, wisselen pas na 7 dagen
//   - slagen alleen in de oorlog, 3 per periode, 15 energie, de server speelt na; te laat = verloren en verder niets
//   - een periode sluit precies één keer af, ook als de taak twee keer en tegelijk draait; beloningen één keer betaald
//   - nooit meer dan één Baas per familie, ook als acht spelers tegelijk hun duel winnen
//   - de familiekas klopt met het grootboek (afdracht, omkoping, uitkering)
//   - wie offline was, houdt zijn familie, zijn geld en zijn bezit; leden (VIP, High roller) krijgen niet meer

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const FAM = require('../../gedeeld/data/families');
const TEKST = require('../../gedeeld/teksten/regels');
const familie = require('../../server/routes/familie');
const periodeTaak = require('../../server/taken/familie-periode');
const planner = require('../../server/taken/planner');
const opdracht = require('../../server/lib/opdracht');
const tegoed = require('../../server/lib/tegoed');

const POORT = 3347;
const URL = `http://127.0.0.1:${POORT}`;
const S = 1000, MIN = 60 * S, UUR = 60 * MIN, DAG = 24 * UUR;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');
// XP aan het begin van elke rang uit de rangentabel (die verandert met de balans)
const XP = Object.fromEntries([2, 3, 9, 11, 15].map(r => [r, require('../../gedeeld/regels/rangen').RANGEN[r].xp]));

// periode 10398: 9 december 2026 20:00 tot 11 december 20:00 (Amsterdam); oorlog vanaf 10 december 20:00
const P = FAM.periode(Date.UTC(2026, 11, 10, 12));
let klok = P.oorlogVan - 4 * UUR;               // nog geen oorlog
let tdb, db, server, nr = 0;
const ctx = { log: maakLog({ stil: true }), klok: () => klok,
  config: { productie: false, test: true, geheimen: { OW_GEHEIM: Buffer.alloc(32, 7) } } };
const koekje = new Map();

async function account({ rang = 3, tier = 0, oud = 10 * DAG, zwart = 0 } = {}) {
  nr++;
  const naam = `fa_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren: '2000-03-01', voorwaarden_versie: 1, tier, gemaakt_op: new Date(klok - oud), gezien_op: new Date(klok) }]);
  const id = r.insertId;
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  await db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [sid, id]);
  await db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
  koekje.set(id, 'ow=' + token);
  if (XP[rang]) await geef(id, 'xp', XP[rang]);
  if (zwart) await geef(id, 'zwart', zwart);
  return id;
}
// de extra eisen van schaduw, nachtwacht, tafel en erven (FAM.EISEN, gecontroleerd bij kies): oud account, genoeg
// afgeronde klussen en genoeg wit gewassen
async function metEisen(id) {
  await db.q('UPDATE accounts SET gemaakt_op = ? WHERE id = ?', [new Date(klok - 30 * DAG), id]);
  const rij = [];
  for (let i = 0; i < 1000; i++) rij.push([ulid(), id, 'klus', 'test', 'klik', 1, new Date(klok - DAG), 'klaar']);
  await db.q('INSERT INTO klus_ticket (id, account_id, soort, ref, bron, zaad, start_op, status) VALUES ?', [rij]);
  await db.q(`INSERT INTO witwas (account_id, route, bedrag, kosten, uit, start_op, klaar_op, status, uitbetaald_op)
    VALUES (?, 'kees', 1e10, 1e9, 9e9, ?, ?, 'gelukt', ?)`, [id, new Date(klok - DAG), new Date(klok - DAG), new Date(klok - DAG)]);
  return id;
}
const geef = (id, munt, bedrag) => opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/familie', nu: klok }, o => o.boek(munt, bedrag, 'start'));

async function vraag(pad, { id, body } = {}) {
  const headers = {};
  if (id) headers.cookie = koekje.get(id);
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(URL + pad, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text();
  return { status: r.status, json: t ? JSON.parse(t) : null, tekst: t };
}
const doe = (pad, id, body = {}) => vraag('/api/familie/' + pad, { id, body: Object.assign({ opdracht: ulid() }, body) });
// perfect spelen zoals de browser: per ronde het signaal ophalen als hij begint (het zaad blijft op de server) en
// snel als een goede speler drukken (220 tot 290 ms na het signaal, net onder de tegenpartij van 300 ms en meer); de klok
// loopt mee met de echte speeltijd. (Eerst steeds 130 ms: dat is een script, en dat wint sinds de misbruikronde niet meer.)
const MENS = [220, 260, 240, 290, 230, 270];
async function perfect(wat, id, reactie = MENS) {
  const tikken = [];
  for (let i = 0; i < FAM.F.RONDES; i++) {
    klok += S;
    const r = await doe(wat + '/ronde', id, { nr: i });
    assert.equal(r.status, 200, r.tekst);
    tikken.push(r.json.ronde.signaal + reactie[i]);
    klok += r.json.ronde.signaal + reactie[i] + 20;
  }
  return tikken;
}
const tel = async (sql, p = []) => Number((await db.q(sql, p))[0].n);

test.before(async () => {
  tdb = await tijdelijkeDb('familie');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 12 });
  ctx.db = db;
  const app = express();
  familie(app, ctx);
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(ctx.log));
  await new Promise((ja, nee) => { server = app.listen(POORT, '127.0.0.1', ja).on('error', nee); });
});
test.after(async () => {
  if (server) await new Promise(r => server.close(r));
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

// ---------------------------------------------------------------- zonder database

test('twaalf families met precies de namen van FEITEN §7.6, geen afkomst en geen echte wijk', () => {
  const feiten = [['garde', 'De Nieuwe Garde', 2], ['kurogumi', 'De Neonclub', 3], ['colombra', 'Het Gunstenboek', 4],
    ['volkov', 'De IJzeren Broeders', 5], ['halcones', 'De Kraanvogels', 6], ['lucchetti', 'De Kleermakers', 7],
    ['gambrino', 'Het Grote Huis', 8], ['cupola', 'De Raad', 9], ['schaduw', 'Het Schaduwcontract', 7],
    ['nachtwacht', 'De Nachtwacht', 8], ['tafel', 'De Ronde Tafel', 10], ['erven', 'De Twaalf Stoelen', 11]];
  assert.deepEqual(FAM.FAMILIES.map(f => [f.id, f.naam, f.vanafRang]), feiten);
  assert.deepEqual(FAM.FAMILIES.filter(f => f.eisen).map(f => f.id), ['schaduw', 'nachtwacht', 'tafel', 'erven']);
  for (const deel of ['ams', 'utr', 'rdam']) assert.equal(FAM.FAMILIES.filter(f => f.deel === deel).length, 4, deel);
  const verboden = [...TEKST.AFKOMST, ...TEKST.ECHTE_WIJKEN];
  for (const f of FAM.FAMILIES) {
    for (const tekst of [f.naam, f.sterk, f.baas]) {
      const laag = tekst.toLowerCase();
      for (const w of verboden) assert.ok(!laag.includes(w), `${f.id}: "${tekst}" bevat "${w}"`);
      for (const echt of Object.keys(TEKST.ECHTE_NAMEN)) assert.ok(!tekst.includes(echt), `${f.id}: "${tekst}" bevat de echte naam ${echt}`);
    }
  }
});

test('een periode duurt 48 uur van 20:00 tot 20:00 Amsterdam, de oorlog de laatste 24 uur, ook rond de klokwissel', () => {
  const T = require('../../gedeeld/tijd');
  for (const t of [Date.UTC(2026, 11, 10, 12), Date.UTC(2026, 2, 29, 3), Date.UTC(2026, 9, 25, 3), Date.UTC(2027, 5, 1, 19, 30)]) {
    const p = FAM.periode(t);
    assert.ok(p.start <= t && t < p.eind);
    assert.equal(T.klok(p.start), '20:00');
    assert.equal(T.klok(p.oorlogVan), '20:00');
    assert.equal(T.klok(p.eind), '20:00');
    assert.ok(Math.abs(p.eind - p.start - 48 * UUR) <= UUR);
    assert.equal(FAM.periode(p.eind).nr, p.nr + 1);
    assert.equal(FAM.periode(p.eind - 1).nr, p.nr);
  }
  // de stand: een familie zonder spelers blijft bij zijn basis; spelers tellen mee, maar verzadigd tot hooguit +30
  assert.equal(FAM.machtNa(null, 4, 0.5, 0), FAM.basis(4));
  assert.ok(FAM.bijdrage(10000) < 30 && FAM.bijdrage(40) === 15);
  // plekbeloning: 40 / 20 / 10 × W(rT) × en(rT), plek 4 niets; geen lidmaatschap in de formule
  const E = require('../../gedeeld/regels/eenheden');
  assert.equal(FAM.plekBeloning(1, 9), E.centen(40 * E.W(9) * FAM.en(9)));
  assert.equal(FAM.plekBeloning(3, 9) * 4, FAM.plekBeloning(1, 9));
  assert.equal(FAM.plekBeloning(4, 9), 0);
  assert.equal(FAM.plekBeloning.length, 2);
  // afdracht: 2%, waarvan 30% omkoping
  assert.deepEqual(FAM.afdracht(1000000), { afdracht: 20000, put: 6000, kas: 14000 });
});

// ---------------------------------------------------------------- lid worden

test('lid worden vanaf de rang van de familie; wisselen pas na een week', async () => {
  const id = await account({ rang: 2 });
  assert.equal((await doe('kies', id, { familie: 'kurogumi' })).json.code, 'rang_te_laag');
  assert.equal((await doe('kies', id, { familie: 'bestaat_niet' })).status, 400);
  const a = await doe('kies', id, { familie: 'garde' });
  assert.equal(a.status, 200, a.tekst);
  const b = await doe('kies', id, { familie: 'garde' });
  assert.equal(b.json.al, true);
  await geef(id, 'xp', 1000);
  assert.equal((await doe('kies', id, { familie: 'kurogumi' })).json.code, 'te_vroeg');
  klok += 7 * DAG + MIN;
  assert.equal((await doe('kies', id, { familie: 'kurogumi' })).status, 200);
  klok -= 7 * DAG + MIN;
  const g = await vraag('/api/familie', { id });
  assert.equal(g.json.jij.familie, 'kurogumi');
  assert.equal(g.json.families.length, 12);
  assert.ok(g.json.families.every(f => f.baas && f.baas.computer));
  assert.equal((await doe('verlaat', id)).status, 200);
  assert.equal((await vraag('/api/familie', { id })).json.jij, null);
  assert.equal((await vraag('/api/familie')).status, 401);
});

// ---------------------------------------------------------------- slagen

const spelers = {};       // familie → [ids met een slag]
let offline;              // lid dat de hele tijd niets doet

test('slagen alleen in de oorlog, 3 per periode, 15 energie, de server speelt na', async () => {
  // het lid dat offline is: geld, een zaak, en verder niets
  offline = await metEisen(await account({ rang: 11, zwart: 5000000 }));
  assert.equal((await doe('kies', offline, { familie: 'erven' })).status, 200);
  await db.q("INSERT INTO bezit (account_id, soort, ref, sinds) VALUES (?, 'zaak', 'snackbar', ?)", [offline, new Date(klok)]);

  const id = await metEisen(await account({ rang: 11 }));
  await doe('kies', id, { familie: 'erven' });
  const vroeg = await doe('slag/start', id);
  assert.equal(vroeg.json.code, 'geen_oorlog');
  assert.equal(vroeg.json.vanaf, P.oorlogVan);

  klok = P.oorlogVan + UUR;
  const s1 = await doe('slag/start', id);
  assert.equal(s1.status, 200, s1.tekst);
  assert.equal(s1.json.slag.nr, 1);
  assert.equal(s1.json.slag.periode, P.nr);
  assert.equal((await doe('slag/start', id)).json.code, 'slag_loopt');
  // de browser zegt dat hij alles won, met onmogelijke tijden: telt niet
  const vals = await doe('slag/eind', id, { tikken: [0, 0, 0, 0, 0, 0] });
  assert.equal(vals.json.uitslag.uitslag, 'verlies');
  assert.equal(vals.json.uitslag.punten, 0);
  // goed gespeeld
  const s2 = await doe('slag/start', id);
  const e2 = await doe('slag/eind', id, { tikken: await perfect('slag', id) });
  assert.equal(e2.json.uitslag.uitslag, 'winst');
  assert.equal(e2.json.uitslag.punten, 3);
  // te laat (na 5 minuten): verloren, verder niets
  const s3 = await doe('slag/start', id);
  klok += 6 * MIN;
  const e3 = await doe('slag/eind', id, { tikken: [] });
  void s3;
  assert.equal(e3.json.uitslag.telt, false);
  assert.equal(e3.json.uitslag.punten, 0);
  assert.equal((await doe('slag/start', id)).json.code, 'slagen_op');
  // energie: drie keer 15 bij het begin, nergens anders
  const b = (await db.q('SELECT energie_w FROM bron WHERE account_id = ?', [id]))[0];
  const R = require('../../gedeeld/bronnen');
  const sp = await require('../../server/lib/bron').bekijk(db, id, klok);
  assert.ok(Number(b.energie_w) <= R.tank(sp) - 45 + 1, 'drie slagen kosten 45 energie');
  spelers.erven = [id];

  // meer spelers in de vier sterkste families; een VIP en een gratis speler in dezelfde familie
  for (const [fam, rang, tier] of [['erven', 11, 1], ['tafel', 11, 0], ['tafel', 11, 2], ['nachtwacht', 11, 0], ['schaduw', 11, 0], ['garde', 3, 0]]) {
    const x = await account({ rang, tier });
    if (FAM.familie(fam).eisen) await metEisen(x);
    assert.equal((await doe('kies', x, { familie: fam })).status, 200);
    const s = await doe('slag/start', x);
    assert.equal(s.status, 200, s.tekst);
    const e = await doe('slag/eind', x, { tikken: await perfect('slag', x) });
    assert.equal(e.json.uitslag.punten, 3);
    (spelers[fam] = spelers[fam] || []).push(x);
  }
  assert.equal((await vraag('/api/familie', { id })).json.jij.slagenOver, 0);
});

// ---------------------------------------------------------------- de Baas

test('nooit meer dan één Baas: acht spelers winnen tegelijk hun duel, één krijgt de stoel', async () => {
  const jong = await account({ rang: 15, oud: 2 * DAG });
  await doe('kies', jong, { familie: 'cupola' });
  assert.equal((await doe('duel/start', jong)).json.code, 'account_te_jong');
  const laag = await account({ rang: 9 });
  await doe('kies', laag, { familie: 'cupola' });
  assert.equal((await doe('duel/start', laag)).json.code, 'rang_te_laag');

  const ids = [];
  for (let i = 0; i < 8; i++) {
    const x = await account({ rang: 15 });
    assert.equal((await doe('kies', x, { familie: 'cupola' })).status, 200);
    ids.push(x);
  }
  const starts = [];
  for (const x of ids) {
    const s = await doe('duel/start', x);
    assert.equal(s.status, 200, s.tekst);
    assert.equal(s.json.duel.tegen.computer, true);
    assert.equal(s.json.duel.teVerslaan, FAM.ghost(null, FAM.familie('cupola').nr));
    starts.push(await perfect('duel', x));
  }
  const uit = await Promise.all(ids.map((x, i) => doe('duel/eind', x, { tikken: starts[i] })));
  for (const u of uit) assert.equal(u.status, 200, u.tekst);
  const winnaars = uit.filter(u => u.json.duel.uitslag === 'gewonnen');
  assert.equal(winnaars.length, 1, JSON.stringify(uit.map(u => u.json.duel.uitslag)));
  assert.equal(uit.filter(u => u.json.duel.uitslag === 'te_laat').length, 7);
  assert.equal(await tel("SELECT COUNT(*) AS n FROM fam_stoel WHERE familie_id = 'cupola' AND stoel = 'baas' AND account_id IS NOT NULL"), 1);
  const baas = Number((await db.q("SELECT account_id FROM fam_stoel WHERE familie_id = 'cupola' AND stoel = 'baas'"))[0].account_id);
  assert.equal(baas, ids[uit.indexOf(winnaars[0])]);
  // tweede duel op dezelfde dag mag niet; de Baas is 24 uur beschermd
  assert.equal((await doe('duel/start', ids.find(x => x !== baas))).json.code, 'duel_gedaan');
  const nieuw = await account({ rang: 15 });
  await doe('kies', nieuw, { familie: 'cupola' });
  assert.equal((await doe('duel/start', nieuw)).json.code, 'beschermd');
  // in het overzicht: één Baas, met naam
  const g = await vraag('/api/familie', { id: baas });
  assert.equal(g.json.jij.stoel, 'baas');
  assert.equal(g.json.families.find(f => f.id === 'cupola').baas.computer, false);
  // nergens een speler op twee stoelen, nergens twee Bazen
  assert.equal(await tel('SELECT COUNT(*) AS n FROM (SELECT account_id FROM fam_stoel WHERE account_id IS NOT NULL GROUP BY account_id HAVING COUNT(*) > 1) x'), 0);
  assert.equal(await tel("SELECT COUNT(*) AS n FROM fam_stoel WHERE stoel = 'baas'"), 12);
});

test('hertest punt 6: duel; een snelle mens (190 tot 290 ms, wisselend) wint, een automatische tik krijgt geenMens terug', async () => {
  const rnd = FAM.rng(4242);
  for (const fam of ['schaduw', 'nachtwacht']) {
    const mens = await metEisen(await account({ rang: 15 }));
    const kies = await doe('kies', mens, { familie: fam });
    assert.equal(kies.status, 200, kies.tekst);
    assert.equal((await doe('duel/start', mens)).status, 200);
    const reactie = Array.from({ length: FAM.F.RONDES }, () => 190 + Math.floor(rnd() * 101));
    const u = await doe('duel/eind', mens, { tikken: await perfect('duel', mens, reactie) });
    assert.equal(u.json.duel.uitslag, 'gewonnen', `${fam} ${reactie.join(',')}: ${u.tekst}`);
    assert.equal(u.json.duel.gewonnen, 6);
    assert.ok(!u.json.duel.geenMens);
  }
  // de opzet van de tester: zes keer 193 tot 205 ms. De server telt het niet, en zegt dat (geenMens) zodat het scherm het kan uitleggen
  const auto = await metEisen(await account({ rang: 15 }));
  assert.equal((await doe('kies', auto, { familie: 'tafel' })).status, 200);
  assert.equal((await doe('duel/start', auto)).status, 200);
  const a = await doe('duel/eind', auto, { tikken: await perfect('duel', auto, [195, 205, 193, 204, 196, 195]) });
  assert.deepEqual([a.json.duel.uitslag, a.json.duel.gewonnen, a.json.duel.geenMens], ['verloren', 0, true]);
});

// ---------------------------------------------------------------- familiekas

let kasLeden = [];
test('afdracht: 2% van de buit naar de kas, 30% daarvan naar omkoping, alles ook in het grootboek', async () => {
  kasLeden = [await account({ rang: 3 }), await account({ rang: 3 })];
  for (const x of kasLeden) await doe('kies', x, { familie: 'garde' });
  const buiten = await account({ rang: 3 });       // geen familie: geen afdracht
  const klus = (id, buit) => opdracht.voer(db, { accountId: id, sleutel: ulid(), herkomst: 'speler', route: 'test/klus', nu: klok }, async o => {
    await o.boek('zwart', buit, 'klus');
    return familie.afdracht(o, buit);
  });
  assert.equal((await klus(buiten, 1000000)).antwoord, null);
  const a = (await klus(kasLeden[0], 1000000)).antwoord;
  assert.deepEqual([a.afdracht, a.put, a.kas, a.familie], [20000, 6000, 14000, 'garde']);
  const b = (await klus(kasLeden[1], 500000)).antwoord;
  assert.deepEqual([b.afdracht, b.put], [10000, 3000]);
  assert.equal((await tegoed.lees(db, kasLeden[0])).zwart, 1000000 - 20000);
  const kas = Number((await db.q("SELECT kas FROM familie WHERE id = 'garde'"))[0].kas);
  assert.equal(kas, 14000 + 7000);
  // eer uit klussen begrensd per dag
  for (let i = 0; i < 15; i++) await klus(kasLeden[1], 1000);
  const eer = Number((await db.q('SELECT eer FROM familie_lid WHERE account_id = ?', [kasLeden[1]]))[0].eer);
  assert.equal(eer, FAM.F.EER_KLUS_DAG);
  const k = await familie.kasControle(db);
  assert.ok(k.ok, JSON.stringify(k.verschillen));
});

// ---------------------------------------------------------------- de periode sluit

test('een periode sluit precies één keer af, ook twee planners en drie aanroepen tegelijk', async () => {
  const garde0 = Number((await db.q("SELECT kas FROM familie WHERE id = 'garde'"))[0].kas);
  // een verbannen lid met eer deelt niet mee in de kas (misbruikronde, A2-9)
  await db.q("UPDATE accounts SET status = 'verbannen' WHERE id = ?", [kasLeden[1]]);
  klok = P.eind + MIN;
  const p1 = planner.maak(ctx, { taken: [periodeTaak] });
  const p2 = planner.maak(ctx, { taken: [periodeTaak] });
  const uit = await Promise.all([
    periodeTaak.sluit(ctx, P.nr, klok), periodeTaak.sluit(ctx, P.nr, klok), periodeTaak.sluit(ctx, P.nr, klok),
    p1.draai('familie-periode'), p2.draai('familie-periode')
  ]);
  const echt = uit.slice(0, 3).filter(x => !x.al).length + uit.slice(3).filter(x => x.gedraaid && x.uit && x.uit.gesloten.includes(P.nr)).length;
  assert.equal(echt, 1, JSON.stringify(uit));
  // daarna nog twee keer de hele taak, tegelijk: niets nieuws
  const nog = await Promise.all([p1.draai('familie-periode'), p2.draai('familie-periode'), periodeTaak.doe(ctx, klok)]);
  for (const x of nog) assert.deepEqual((x.uit || x).gesloten || [], []);
  assert.equal(await tel('SELECT COUNT(*) AS n FROM fam_periode_af WHERE nr = ?', [P.nr]), 1);
  assert.equal(await tel('SELECT COUNT(*) AS n FROM fam_periode WHERE nr = ?', [P.nr]), 12);
  const stand = await db.q('SELECT familie_id, plek, slagpunten FROM fam_periode WHERE nr = ? ORDER BY plek', [P.nr]);
  assert.deepEqual(stand.map(x => Number(x.plek)), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.ok(Number(stand.find(x => x.familie_id === 'erven').slagpunten) >= 3);

  // beloningen: elke speler met een slag in een familie op plek 1 tot 3 krijgt precies één plekbeloning
  const top = stand.filter(x => Number(x.plek) <= 3).map(x => x.familie_id);
  const verwacht = [];
  for (const f of top) for (const id of spelers[f] || []) verwacht.push([id, FAM.plekBeloning(Number(stand.find(x => x.familie_id === f).plek), FAM.familie(f).vanafRang)]);
  assert.ok(verwacht.length > 0, 'minstens één familie met spelers staat in de top 3');
  const bel = await db.q("SELECT account_id, bedrag, familie_id FROM fam_beloning WHERE periode = ? AND soort = 'plek' ORDER BY account_id", [P.nr]);
  assert.deepEqual(bel.map(x => [Number(x.account_id), Number(x.bedrag)]).sort((a, b) => a[0] - b[0]), verwacht.sort((a, b) => a[0] - b[0]));
  // gelijk voor iedereen in een familie: VIP, High roller en gratis krijgen hetzelfde
  for (const f of top) assert.ok(new Set(bel.filter(x => x.familie_id === f).map(x => Number(x.bedrag))).size <= 1);
  // de offline speler speelde geen slag: geen beloning, maar ook niets kwijt (zie de laatste test)
  assert.ok(!bel.some(x => Number(x.account_id) === offline));

  const kasDelen = await db.q("SELECT account_id FROM fam_beloning WHERE periode = ? AND soort = 'kas'", [P.nr]);
  assert.ok(kasDelen.some(x => Number(x.account_id) === kasLeden[0]), 'het actieve lid krijgt zijn deel van de kas');
  assert.ok(!kasDelen.some(x => Number(x.account_id) === kasLeden[1]), 'het verbannen lid niet');
  await db.q("UPDATE accounts SET status = 'actief' WHERE id = ?", [kasLeden[1]]);
  // betalen: twee keer tegelijk, toch één boeking per beloning
  await Promise.all([periodeTaak.betaal(ctx, klok), periodeTaak.betaal(ctx, klok), p1.draai('familie-periode')]);
  assert.equal(await tel('SELECT COUNT(*) AS n FROM fam_beloning WHERE betaald_op IS NULL'), 0);
  const nBel = await tel('SELECT COUNT(*) AS n FROM fam_beloning WHERE periode = ?', [P.nr]);
  assert.equal(await tel("SELECT COUNT(*) AS n FROM grootboek WHERE soort = 'familie_in'"), nBel);
  const som = Number((await db.q('SELECT SUM(bedrag) AS s FROM fam_beloning WHERE periode = ?', [P.nr]))[0].s);
  assert.equal(Number((await db.q("SELECT SUM(bedrag) AS s FROM grootboek WHERE soort = 'familie_in'"))[0].s), som);

  // de kas van garde ging naar de leden met eer, naar verhouding; daarna klopt alles nog
  const kasBel = await db.q("SELECT account_id, bedrag FROM fam_beloning WHERE periode = ? AND soort = 'kas' AND familie_id = 'garde'", [P.nr]);
  const verdeeld = kasBel.reduce((s, x) => s + Number(x.bedrag), 0);
  assert.ok(verdeeld > 0 && verdeeld <= garde0);
  assert.equal(Number((await db.q("SELECT kas FROM familie WHERE id = 'garde'"))[0].kas), garde0 - verdeeld);
  const k = await familie.kasControle(db);
  assert.ok(k.ok, JSON.stringify(k.verschillen));
  const af = await tegoed.afstem(db);
  assert.ok(af.ok, JSON.stringify(af.verschillen));
  // de nieuwe stand in het overzicht en de slagen van de nieuwe periode beginnen leeg
  const g = await vraag('/api/familie', { id: spelers.erven[0] });
  assert.equal(g.json.periode.nr, P.nr + 1);
  assert.equal(g.json.jij.slagenOver, 3);
  assert.ok(g.json.jij.beloningen.every(x => x.betaald));
});

// ---------------------------------------------------------------- offline

test('wie offline was, houdt zijn familie, zijn geld en zijn bezit, ook na verloren slagen en weken weg', async () => {
  const voor = await tegoed.lees(db, offline);
  const bezit = await tel('SELECT COUNT(*) AS n FROM bezit WHERE account_id = ?', [offline]);
  // zijn familie verliest de volgende periode alle slagen; hij doet niets
  const P2 = FAM.periodeNr(P.nr + 1);
  klok = P2.oorlogVan + UUR;
  for (const id of spelers.erven) {
    const s = await doe('slag/start', id);
    assert.equal(s.status, 200, s.tekst);
    assert.equal((await doe('slag/eind', id, { tikken: [] })).json.uitslag.punten, 0);
  }
  klok = P2.eind + MIN;
  await periodeTaak.doe(ctx, klok);
  // en daarna drie weken niemand van hem gezien: verval van stoelen, wisseling van periodes
  for (let d = 0; d < 21; d += 2) { klok += 2 * DAG; await periodeTaak.doe(ctx, klok); }
  assert.equal((await db.q('SELECT familie_id FROM familie_lid WHERE account_id = ?', [offline]))[0].familie_id, 'erven');
  const na = await tegoed.lees(db, offline);
  assert.deepEqual([na.zwart, na.kluis, na.bank, na.xp], [voor.zwart, voor.kluis, voor.bank, voor.xp]);
  assert.equal(await tel('SELECT COUNT(*) AS n FROM bezit WHERE account_id = ?', [offline]), bezit);
  assert.equal(await tel("SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ? AND soort LIKE 'familie%'", [offline]), 0);
  // de Baas van cupola was ook weken weg: zijn stoel ging naar een Onderbaas of terug naar de computer; lid blijft hij
  const baas = await db.q("SELECT account_id FROM fam_stoel WHERE familie_id = 'cupola' AND stoel = 'baas'");
  assert.ok(baas[0].account_id == null || Number(baas[0].account_id) > 0);
  const leden = await db.q("SELECT account_id FROM familie_lid WHERE familie_id = 'cupola'");
  assert.equal(leden.length, 11, JSON.stringify(leden));
  const k = await familie.kasControle(db);
  assert.ok(k.ok, JSON.stringify(k.verschillen));
  assert.ok((await tegoed.afstem(db)).ok);
});

test('slag: een script dat net boven 120 ms of steeds even snel tikt, wint niet (misbruikronde, FEITEN §13)', async () => {
  const fam = require('../../server/routes/familie');
  assert.equal(fam.geenMens([125, 130, 128, 131, 126, 129]), true, 'net boven 120 ms');
  assert.equal(fam.geenMens([200, 205, 202, 208, 201, 206]), true, 'zes keer bijna even snel');
  assert.equal(fam.geenMens(MENS), false, 'een snelle mens');
  assert.equal(fam.geenMens([180, 175, 190, 240, 260, 200]), false, 'de snelste mensen');
  assert.equal(fam.geenMens([125, 130, 128]), false, 'te weinig reacties om iets te zeggen');
  // gemeten op de ruwe tijd (deel 4): een snelle speler op een telefoon, 170 ms na een tikcorrectie van 85 ms, is een mens
  assert.equal(fam.geenMens([175, 165, 170, 190, 160, 185], 85), false, 'snelle telefoonspeler');
  assert.equal(fam.geenMens([175, 165, 170, 190, 160, 185], 0), false, 'ook zonder correctie');
  assert.equal(fam.geenMens([90, 95, 100, 92, 97, 105]), true, 'ruw onder 110 ms');
  assert.equal(fam.geenMens([200, 205, 202, 208, 201, 206], 85), true, 'even snel blijft verdacht, ook met correctie');
});
