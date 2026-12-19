'use strict';
// Servergaten die de paginabouwers meldden (klikspel-server, 11 dec). Eén app met de routes die het raakt, op een eigen poort
// met een eigen tijdelijke database (ow_gaten_...). De klok van de server is een getal dat de test verzet.
//   1. GET /api/grootboek: eigen regels, bladeren op (t, id) zonder OFFSET, filters, samenvatting vandaag / 7 / 30 / 90 dagen
//   2. GET /api/witwas na het afronden: het saldo van ná de boeking
//   3. /api/bank: de spaarrente van morgen, netto, met dezelfde spaarRente() die bij de dagwissel boekt
//   4. /api/ranglijst: elke rij met het geldige personage uit de stand (of null), rivalen met een vast uiterlijk
//   5. /api/familie: de extra eisen als data en in het antwoord, gecontroleerd bij kies; de aanmaakdatum van het account
//   6. POST /api/persoon: een andere straatnaam eens per 30 dagen, met dezelfde naamcontrole
//   7. gedeeld/stand-schema.js: geluid begint op 60% per kanaal; oude beginwaarden worden omgezet
//   8. de tijdelijke pagina 'jij' is weg uit jij-trainen.js; Jij › trainen blijft bereikbaar

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const { maakBeginstand } = require('../../server/lib/beginstand');
const opdracht = require('../../server/lib/opdracht');
const ED = require('../../server/lib/eerste-dag');
const Persoon = require('../../gedeeld/persoon/persoon');
const SCHEMA = require('../../gedeeld/stand-schema');
const FAM = require('../../gedeeld/data/families');
const E = require('../../gedeeld/regels/eenheden');
const TIJD = require('../../gedeeld/tijd');
const routes = {
  grootboek: require('../../server/routes/grootboek'),
  witwas: require('../../server/routes/witwas'),
  bank: require('../../server/routes/bank'),
  ranglijst: require('../../server/routes/ranglijst'),
  familie: require('../../server/routes/familie'),
  eersteDag: require('../../server/routes/eerste-dag')
};
const rangTaak = require('../../server/taken/ranglijst');

const ROOT = path.join(__dirname, '..', '..');
const POORT = 3386;
const URL = `http://127.0.0.1:${POORT}`;
const UUR = 3600e3, DAG = 24 * UUR;
// XP per rang uit rangen.js (de tabel veranderde in M2-25; vaste getallen liepen achter)
const XP = Object.fromEntries(require('../../gedeeld/regels/rangen').RANGEN.map((r, i) => [i, r.xp]));
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

let tdb, db, server, nr = 0;
let klok = Date.UTC(2026, 11, 10, 12, 0, 0);       // 10 december 13:00 Amsterdam
let worp = 0.99;                                     // geen mislukte witwasronde
const ctx = { log: maakLog({ stil: true }), klok: () => klok, worp: () => worp, config: { productie: false, test: true } };
const koekje = new Map();

async function account({ rang = 0, oud = 0, straatnaam } = {}) {
  nr++;
  const naam = `gt_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const sn = straatnaam || `Gat ${nr} ${crypto.randomBytes(2).toString('hex')}`;
  const id = await db.tx(async c => {
    const [r] = await c.query('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: sn, straatnaam_sleutel: ED.sleutel(sn),
      ww_hash: 'x', geboren: '2000-03-01', voorwaarden_versie: 1, gemaakt_op: new Date(klok - oud) }]);
    await maakBeginstand(c, r.insertId, klok - oud);
    return r.insertId;
  });
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  await db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [sid, id]);
  await db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
  koekje.set(id, 'ow=' + token);
  if (XP[rang]) await boek(id, 'xp', XP[rang], 'start', klok - oud);
  return id;
}
const boek = (id, munt, bedrag, soort, t = klok) =>
  opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/gaten', nu: t }, o => o.boek(munt, bedrag, soort));

async function vraag(pad, { id, body } = {}) {
  const headers = {};
  if (id) headers.cookie = koekje.get(id);
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(URL + pad, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text();
  return { status: r.status, json: t ? JSON.parse(t) : null, tekst: t };
}
const post = (pad, id, body = {}) => vraag(pad, { id, body: Object.assign({ opdracht: ulid() }, body) });
const tegoedVan = async id => (await db.q('SELECT zwart, kluis, bank, xp, rang FROM tegoed WHERE account_id = ?', [id]))[0];

test.before(async () => {
  tdb = await tijdelijkeDb('gaten');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 6 });
  ctx.db = db;
  const app = express();
  for (const r of Object.values(routes)) r(app, ctx);
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(ctx.log));
  await new Promise((ja, nee) => { server = app.listen(POORT, '127.0.0.1', ja).on('error', nee); });
});
test.after(async () => {
  if (server) await new Promise(r => server.close(r));
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

// ---------------------------------------------------------------- 1. grootboek

test('1. GET /api/grootboek: alleen eigen regels, bladeren zonder OFFSET, filters en de samenvatting', async () => {
  const bron = fs.readFileSync(path.join(ROOT, 'server/routes/grootboek.js'), 'utf8').replace(/\/\/.*$/gm, '');
  assert.ok(!/\bOFFSET\b/i.test(bron), 'geen OFFSET in de query');
  assert.match(fs.readFileSync(path.join(ROOT, 'server/app.js'), 'utf8'), /readdirSync\(map\)/, 'app.js laadt de routemap vanzelf');

  const id = await account({ oud: 200 * DAG });
  const ander = await account();
  await boek(ander, 'zwart', 77700, 'klus');
  // oud (buiten 90 dagen), binnen 30 / 7 dagen, vandaag
  await boek(id, 'zwart', 50000, 'klus', klok - 100 * DAG);
  await boek(id, 'zwart', 30000, 'klus', klok - 20 * DAG);
  await boek(id, 'zwart', -10000, 'boete', klok - 20 * DAG);
  await boek(id, 'bank', 70000, 'baantje', klok - 3 * DAG);
  await boek(id, 'zwart', 2000, 'klus', klok - UUR);
  await boek(id, 'zwart', -500, 'opkikker', klok - UUR);
  await boek(id, 'xp', 40, 'klus_xp', klok - UUR);
  // 120 regels vandaag, een paar op hetzelfde tijdstip (de cursor moet ook dan kloppen)
  for (let i = 0; i < 120; i++) await boek(id, 'zwart', 100 + i, 'klus', klok - 2 * UUR + Math.floor(i / 3) * 1000);

  const eerste = await vraag('/api/grootboek', { id });
  assert.equal(eerste.status, 200, eerste.tekst);
  assert.equal(eerste.json.regels.length, 50);
  const gezien = new Set();
  let vorige = null, cursor = null, paginas = 0;
  for (let r = eerste; ; ) {
    paginas++;
    for (const x of r.json.regels) {
      assert.ok(!gezien.has(x.id), 'geen regel twee keer');
      gezien.add(x.id);
      if (vorige) assert.ok(x.t < vorige.t || (x.t === vorige.t && x.id < vorige.id), 'nieuwste eerst, op (t, id)');
      vorige = x;
      assert.notEqual(x.bedrag, 77700, 'geen regel van een ander');
    }
    cursor = r.json.volgende;
    if (!cursor) break;
    r = await vraag('/api/grootboek?na=' + cursor, { id });
    assert.equal(r.status, 200, r.tekst);
  }
  // 90 dagen: alles behalve de regel van 100 dagen terug (start van 200 dagen terug valt er ook buiten)
  assert.equal(gezien.size, 120 + 6);
  assert.equal(paginas, 3);

  // filters
  const xp = await vraag('/api/grootboek?munt=xp', { id });
  assert.deepEqual(xp.json.regels.map(x => [x.munt, x.bedrag, x.soort]), [['xp', 40, 'klus_xp']]);
  const boete = await vraag('/api/grootboek?soort=boete', { id });
  assert.deepEqual(boete.json.regels.map(x => x.bedrag), [-10000]);
  const oud = await vraag(`/api/grootboek?van=${klok - 101 * DAG}&tot=${klok - 99 * DAG}`, { id });
  assert.deepEqual(oud.json.regels.map(x => x.bedrag), [50000]);
  assert.equal(typeof oud.json.regels[0].saldo, 'number');
  assert.equal((await vraag('/api/grootboek?soort=bestaatniet', { id })).status, 400);
  assert.equal((await vraag('/api/grootboek?munt=goud', { id })).status, 400);
  assert.equal((await vraag('/api/grootboek?na=1;DROP', { id })).status, 400);
  assert.equal((await vraag(`/api/grootboek?van=${klok}&tot=${klok - 1}`, { id })).status, 400);
  assert.equal((await vraag('/api/grootboek')).status, 401);

  // samenvatting (speldagen; 13:00 is na de wissel van 05:00)
  const s = eerste.json.samenvatting;
  const vandaagIn = 2000 + Array.from({ length: 120 }, (_, i) => 100 + i).reduce((a, b) => a + b, 0);
  assert.equal(s.vandaag.van, TIJD.dagBegin(klok));
  assert.deepEqual(s.vandaag.munten.zwart, { in: vandaagIn, uit: 500 });
  assert.deepEqual(s.vandaag.munten.xp, { in: 40, uit: 0 });
  assert.deepEqual(s.d7.munten.bank, { in: 70000, uit: 0 });
  assert.deepEqual(s.d7.munten.zwart, { in: vandaagIn, uit: 500 });
  assert.deepEqual(s.d30.munten.zwart, { in: vandaagIn + 30000, uit: 10500 });
  assert.deepEqual(s.d90.munten.zwart, s.d30.munten.zwart, 'de regel van 100 dagen terug telt niet');
  assert.ok(s.d7.van < s.vandaag.van && s.d30.van < s.d7.van && s.d90.van < s.d30.van);
  assert.equal(Math.round((s.vandaag.van - s.d7.van) / DAG), 6);
});

// ---------------------------------------------------------------- 2. witwassen

test('2. GET /api/witwas na het afronden geeft het saldo van ná de boeking', async () => {
  const id = await account({ rang: 2 });
  await boek(id, 'zwart', 500000, 'klus');
  const s = await post('/api/witwas', id, { route: 'kees', bedrag: 100000 });
  assert.equal(s.status, 200, s.tekst);
  const verwacht = s.json.gestart.verwacht;
  assert.ok(verwacht > 0);
  const voor = await tegoedVan(id);
  klok += 2 * UUR;
  try {
    const g = await vraag('/api/witwas', { id });
    assert.equal(g.status, 200, g.tekst);
    assert.equal(g.json.afgerond.length, 1);
    assert.equal(g.json.afgerond[0].wit, verwacht);
    const na = await tegoedVan(id);
    assert.equal(Number(na.bank), Number(voor.bank) + verwacht);
    assert.equal(g.json.tegoed.bank, Number(na.bank), 'het antwoord toont het saldo na het afronden');
    assert.equal(g.json.tegoed.zwart, Number(na.zwart));
    // nog eens: niets meer af te ronden, zelfde saldo
    const h = await vraag('/api/witwas', { id });
    assert.equal(h.json.afgerond.length, 0);
    assert.equal(h.json.tegoed.bank, Number(na.bank));
  } finally { klok -= 2 * UUR; }
});

// ---------------------------------------------------------------- 3. bank

test('3. /api/bank geeft de spaarrente van morgen, na bronheffing, gelijk aan wat bij de dagwissel geboekt wordt', async () => {
  const id = await account({ rang: 2 });
  await boek(id, 'bank', 5000000, 'baantje');
  const st = await post('/api/bank/stort', id, { bedrag: 4000000 });
  assert.equal(st.status, 200, st.tekst);
  // geld erin geeft pas morgen rente: het laagste saldo van vandaag is 0
  assert.equal(st.json.spaar.renteMorgen, 0);
  assert.equal(st.json.spaar.bronheffing, 0.2);
  const t0 = klok;
  try {
    klok = TIJD.volgendeWissel(klok) + UUR;           // na de wissel: laagste = saldo
    const g = await vraag('/api/bank', { id });
    assert.equal(g.status, 200, g.tekst);
    const rang = g.json.tegoed.rang;
    const morgen = g.json.spaar.renteMorgen;
    assert.equal(morgen, routes.bank.spaarRente(4000000, rang));
    assert.equal(morgen, Math.floor(4000000 * 0.001 * (1 - 0.2)), '0,10% per dag, 20% bronheffing');
    const bank0 = Number((await tegoedVan(id)).bank);
    klok = TIJD.volgendeWissel(klok) + UUR;           // de volgende dagwissel boekt precies dat bedrag
    const h = await vraag('/api/bank', { id });
    const rente = h.json.gebeurd.find(x => x.wat === 'spaarrente');
    assert.ok(rente, JSON.stringify(h.json.gebeurd));
    assert.equal(rente.bedrag, morgen);
    assert.equal(Number((await tegoedVan(id)).bank), bank0 + morgen);
  } finally { klok = t0; }
});

// ---------------------------------------------------------------- 4. ranglijst

test('4. /api/ranglijst: elke rij met het eigen personage (de man, op de leeftijd van zijn rang), rivalen met een vast uiterlijk', async () => {
  const goed = await account({ rang: 11, oud: 30 * DAG, straatnaam: 'Portret Piet' });
  const fout = await account({ rang: 10, oud: 30 * DAG, straatnaam: 'Rommel Rik' });
  const leeg = await account({ rang: 2, oud: 30 * DAG, straatnaam: 'Leeg Lotte' });
  const p = Persoon.VOORBEELDEN[2];
  const r = await post('/api/persoon', goed, { persoon: p, straatnaam: 'Portret Piet' });
  assert.equal(r.status, 200, r.tekst);
  // een personage dat niet door de controle komt (oude of kapotte stand): de server stuurt het niet mee
  const st = SCHEMA.migreer(null);
  st.profiel.char = Object.assign({}, Persoon.schoon(p), { huid: 'paars' });
  await db.q('INSERT INTO spelstand (account_id, versie, stand, bytes, rev, bijgewerkt_op) VALUES (?, ?, ?, 10, 1, ?) ON DUPLICATE KEY UPDATE stand = VALUES(stand)',
    [fout, SCHEMA.VERSIE, JSON.stringify(st), new Date(klok)]);
  await rangTaak.doe(ctx, klok, { vermogen: false });

  const l = await vraag('/api/ranglijst?lijst=altijd', { id: goed });
  assert.equal(l.status, 200, l.tekst);
  const rij = naam => l.json.rijen.find(x => x.naam === naam);
  const pg = rij('Portret Piet').persoon;
  assert.ok(pg, 'personage van Piet');
  assert.equal(Persoon.controle(pg).ok, true);
  assert.equal(Persoon.zelfdeKeuzes(pg, p), true, 'hetzelfde uiterlijk als bewaard');
  assert.equal(pg.lijf.leeftijd, Persoon.trapVanRang(11), 'de leeftijd van zijn rang (besluit eigenaar 18 december)');
  assert.equal(pg.naam, null);
  assert.equal(pg.achtergrond, null);
  // een oud of kapot personage valt niet om: het wordt de man met de standaard waar iets niet klopt
  const rr = rij('Rommel Rik').persoon;
  assert.equal(Persoon.isMan(rr), true, 'ongeldig personage: de man');
  assert.equal(rr.huid, Persoon.KEUZE_STD.huid);
  assert.equal(rr.lijf.leeftijd, Persoon.trapVanRang(10));
  assert.equal(rij('Leeg Lotte').persoon, null, 'geen personage: null');
  assert.ok(l.json.rijen.every(x => 'persoon' in x));
  assert.ok(l.json.buurt.every(x => 'persoon' in x));
  assert.equal(Persoon.zelfdeKeuzes(l.json.jij.persoon, p), true, 'ook je eigen plek');
  void leeg;

  const a = await vraag('/api/ranglijst/rivalen', { id: goed });
  const b = await vraag('/api/ranglijst/rivalen', { id: fout });
  assert.equal(a.json.rivalen.length, 12);
  for (const x of a.json.rivalen) {
    assert.ok(x.persoon && Persoon.controle(x.persoon).ok && Persoon.isMan(x.persoon), x.naam);
    assert.equal(x.persoon.lijf.leeftijd, Persoon.trapVanRang(x.rang), 'rivaal op de leeftijd van zijn rang');
    assert.deepEqual(b.json.rivalen.find(y => y.naam === x.naam).persoon, x.persoon, 'voor iedereen hetzelfde');
  }
  assert.equal(new Set(a.json.rivalen.map(x => Persoon.sleutel(x.persoon))).size, 12, 'twaalf verschillende gezichten');
});

// ---------------------------------------------------------------- 5. families

test('5. families met extra eisen: data, antwoord en controle bij kies; de aanmaakdatum voor de duel-eis', async () => {
  const met = FAM.FAMILIES.filter(f => f.eisen);
  assert.deepEqual(met.map(f => f.id), ['schaduw', 'nachtwacht', 'tafel', 'erven']);
  for (const f of met) {
    const e = FAM.eisenVan(f);
    assert.ok(e.length >= 1, f.id);
    for (const x of e) {
      assert.ok(['klussen', 'dagen', 'gewassen'].includes(x.soort));
      assert.ok(Number.isSafeInteger(x.nodig) && x.nodig > 0);
      assert.ok(x.tekst && !/[—–]/.test(x.tekst), 'gewoon Nederlands, geen gedachtestreepje');
    }
  }
  assert.deepEqual(FAM.eisenVan(FAM.familie('garde')), []);
  assert.equal(FAM.eisenVan(FAM.familie('tafel'))[0].nodig, E.centen(E.I(10)));
  assert.match(FAM.eisenVan(FAM.familie('tafel'))[0].tekst, /^€ \d{1,3}(\.\d{3})* wit gewassen$/);

  const id = await account({ rang: 11, oud: 3 * DAG });
  const g = await vraag('/api/familie', { id });
  assert.equal(g.status, 200, g.tekst);
  const erven = g.json.families.find(f => f.id === 'erven');
  assert.deepEqual(erven.eisen.map(e => [e.soort, e.heb, e.gehaald]), [['dagen', 3, false], ['klussen', 0, false]]);
  assert.deepEqual(g.json.families.find(f => f.id === 'garde').eisen, []);
  const gemaakt = (await db.q('SELECT gemaakt_op FROM accounts WHERE id = ?', [id]))[0].gemaakt_op;
  assert.equal(g.json.account.gemaakt, new Date(gemaakt).getTime());
  assert.equal(g.json.account.stoelVanaf, g.json.account.gemaakt + FAM.F.STOEL_ACCOUNT_DAGEN * DAG);
  assert.equal(g.json.regels.stoelAccountDagen, 7);

  const k = await post('/api/familie/kies', id, { familie: 'erven' });
  assert.equal(k.status, 409);                 // een spelregel, geen verboden toegang (speeltest desktop punt 8)
  assert.equal(k.json.code, 'eisen');
  assert.match(k.json.fout, /De Twaalf Stoelen vraagt meer/);
  assert.equal(k.json.eisen.length, 2);
  assert.equal((await post('/api/familie/kies', id, { familie: 'nachtwacht' })).json.code, 'eisen');
  assert.equal((await post('/api/familie/kies', id, { familie: 'tafel' })).json.code, 'eisen');

  // klussen afgerond (alleen 'klaar' telt) en een ouder account
  const rij = [];
  for (let i = 0; i < 1000; i++) rij.push([ulid(), id, 'klus', 'test', 'klik', 1, new Date(klok - DAG), i < 999 ? 'klaar' : 'verlopen']);
  await db.q('INSERT INTO klus_ticket (id, account_id, soort, ref, bron, zaad, start_op, status) VALUES ?', [rij]);
  await db.q('UPDATE accounts SET gemaakt_op = ? WHERE id = ?', [new Date(klok - 21 * DAG), id]);
  assert.equal((await post('/api/familie/kies', id, { familie: 'erven' })).json.eisen.find(e => e.soort === 'klussen').heb, 999);
  await db.q("UPDATE klus_ticket SET status = 'klaar' WHERE account_id = ? AND status = 'verlopen'", [id]);
  const ok = await post('/api/familie/kies', id, { familie: 'erven' });
  assert.equal(ok.status, 200, ok.tekst);

  // tafel: wit gewassen
  const t = await account({ rang: 11, oud: 30 * DAG });
  assert.equal((await post('/api/familie/kies', t, { familie: 'tafel' })).json.code, 'eisen');
  const nodig = E.centen(E.I(10));
  await db.q(`INSERT INTO witwas (account_id, route, bedrag, kosten, uit, start_op, klaar_op, status, uitbetaald_op)
    VALUES (?, 'kees', ?, ?, ?, ?, ?, 'gelukt', ?)`, [t, nodig * 2, nodig, nodig, new Date(klok - DAG), new Date(klok - DAG), new Date(klok - DAG)]);
  assert.equal((await post('/api/familie/kies', t, { familie: 'tafel' })).status, 200);
  // een familie zonder eisen: alleen de rang
  const n = await account({ rang: 11 });
  assert.equal((await post('/api/familie/kies', n, { familie: 'cupola' })).status, 200);
});

// ---------------------------------------------------------------- 6. straatnaam

test('6. POST /api/persoon: een andere straatnaam eens per 30 dagen, met dezelfde naamcontrole', async () => {
  const id = await account();
  const p = Persoon.VOORBEELDEN[4];
  const zet = (naam, extra) => post('/api/persoon', id, Object.assign({ persoon: p, straatnaam: naam }, extra));
  assert.equal((await zet('Rappe Rinus')).status, 200);
  assert.equal((await zet('Rappe Ronnie')).status, 200, 'de eerste 24 uur vrij');
  const t0 = klok;
  try {
    klok += 25 * UUR;
    const a = await zet('Vlotte Vera');
    assert.equal(a.status, 200, a.tekst);
    assert.equal(a.json.straatnaam, 'Vlotte Vera');
    assert.equal((await db.q('SELECT straatnaam FROM accounts WHERE id = ?', [id]))[0].straatnaam, 'Vlotte Vera');
    const b = await zet('Snelle Sanne');
    assert.equal(b.status, 403);
    assert.equal(b.json.code, 'naam_te_vroeg');
    assert.equal(b.json.vanaf, klok + ED.NAAM_MS);
    assert.match(b.json.fout, /30 dagen/);
    assert.equal((await zet('Vlotte Vera')).status, 200, 'dezelfde naam opslaan mag altijd');
    klok += 30 * DAG + 1000;
    // dezelfde naamcontrole als bij het maken
    assert.equal((await zet('Kanker Kees')).json.code, 'ongepast');
    assert.equal((await zet('ab')).json.code, 'vorm');
    assert.equal((await zet('Politie')).json.code, 'gereserveerd');
    const bezet = await account({ straatnaam: 'Bezette Bas' });
    void bezet;
    assert.equal((await zet('Bezette Bas')).status, 409);
    // de server kiest na de eerste dag nooit zelf een nieuwe naam
    assert.equal((await zet('Bezette Bas', { naam_auto: true })).status, 409);
    const c = await zet('Snelle Sanne');
    assert.equal(c.status, 200, c.tekst);
    // het uiterlijk blijft vast na 24 uur
    const d = await post('/api/persoon', id, { persoon: Object.assign({}, p, { huid: 'h01' }), straatnaam: 'Snelle Sanne' });
    assert.equal(d.json.code, 'te_laat');
  } finally { klok = t0; }
});

// ---------------------------------------------------------------- 7. geluid in de stand

test('7. stand-schema: geluid begint op 60% per kanaal; oude beginwaarden gaan mee, eigen keuzes blijven', () => {
  assert.deepEqual(SCHEMA.leeg().inst.geluid, [0.6, 0.6, 0.6]);
  assert.equal(SCHEMA.controleer(SCHEMA.leeg()).ok, true);
  const oud = SCHEMA.leeg();
  oud.v = 1;
  oud.inst.geluid = [1, 0.8, 0.6];
  assert.equal(SCHEMA.controleer(oud).ok, true, 'een oude browser mag zijn stand nog bewaren');
  const m = SCHEMA.migreer(oud);
  assert.deepEqual(m.inst.geluid, [0.6, 0.6, 0.6]);
  assert.equal(m.v, SCHEMA.VERSIE);
  const eigen = Object.assign(SCHEMA.leeg(), { v: 1 });
  eigen.inst = Object.assign({}, eigen.inst, { geluid: [1, 0.8, 0.3] });
  assert.deepEqual(SCHEMA.migreer(eigen).inst.geluid, [1, 0.8, 0.3], 'eigen keuze blijft');
  // na de stap: [1, 0.8, 0.6] als eigen keuze in versie 2 blijft ook staan
  const nieuw = SCHEMA.leeg();
  nieuw.inst.geluid = [1, 0.8, 0.6];
  assert.deepEqual(SCHEMA.migreer(nieuw).inst.geluid, [1, 0.8, 0.6]);
  assert.deepEqual(SCHEMA.migreer(null).inst.geluid, [0.6, 0.6, 0.6]);
});

// ---------------------------------------------------------------- 8. Jij › trainen

test('8. de tijdelijke pagina jij is weg; Jij › trainen blijft bereikbaar', () => {
  const map = path.join(ROOT, 'public/klik/src/paginas');
  const ids = {};
  for (const f of fs.readdirSync(map).filter(x => x.endsWith('.js'))) {
    const tekst = fs.readFileSync(path.join(map, f), 'utf8');
    for (const m of tekst.matchAll(/OW\.pagina\('([^']+)',\s*\{\s*pad:\s*'([^']+)'/g)) (ids[m[1]] = ids[m[1]] || []).push({ f, pad: m[2] });
  }
  assert.deepEqual(ids.jij, [{ f: 'jij.js', pad: '/game/jij' }], "alleen paginas/jij.js meldt de pagina 'jij'");
  assert.deepEqual(ids['jij-trainen'], [{ f: 'jij-trainen.js', pad: '/game/jij/trainen' }]);
  const jij = fs.readFileSync(path.join(map, 'jij.js'), 'utf8');
  assert.match(jij, /\['trainen', '\/game\/jij\/trainen'/, 'Jij linkt naar trainen (tegel in het raster, eenvoudronde E6)');
  const tr = fs.readFileSync(path.join(map, 'jij-trainen.js'), 'utf8');
  assert.ok(!/jijRijen|OW\.pagina\('jij',/.test(tr));
  assert.match(tr, /OW\.ga\('\/game\/jij\/trainen'\)/, 'het energieblad gaat nog naar trainen');
  // de bundel neemt de map op
  const bundels = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/klik/bundels.json'), 'utf8'));
  assert.match(JSON.stringify(bundels), /paginas/);
  // de schil kent Jij › trainen als plek
  const schil = fs.readFileSync(path.join(ROOT, 'public/klik/src/ui/schil.js'), 'utf8');
  assert.match(schil, /\/game\/jij\/trainen/);
});
