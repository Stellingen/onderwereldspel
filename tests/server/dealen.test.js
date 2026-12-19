'use strict';
// M2-10 dealen: prijsstand per uur van de server, inkoop en terugverkoop bij de groothandel, verkoopronde op straat met
// energie, wachttijd, druk op de buurtprijs en pakkans. Rekent na dat heen en weer handelen geen geld oplevert, dat
// dezelfde opdracht één boeking geeft en dat niets via een ander account loopt. Eigen app op poort 3422 met een eigen
// tijdelijke database; klok en dobbelsteen van de server zijn van de test. Na elke test klopt het grootboek.

const LID = require('../../gedeeld/regels/lid');
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const E = require('../../gedeeld/regels/eenheden');
const RANG = require('../../gedeeld/regels/rangen');
const MG = require('../../gedeeld/mg/tabel');
const R = require('../../gedeeld/bronnen');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const { geefLid } = require('../hulp/lid');
const dealen = require('../../server/routes/dealen');
const opdracht = require('../../server/lib/opdracht');
const tegoed = require('../../server/lib/tegoed');
const bron = require('../../server/lib/bron');

const { DEAL } = dealen;
const X = dealen.reken;
const POORT = 3422;
const URL = `http://127.0.0.1:${POORT}`;
const S = 1000, MIN = 60 * S, UUR = 60 * MIN;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

let tdb, db, server, nr = 0;
let klok = Date.UTC(2026, 11, 10, 12, 0, 0);
const worpen = [];
const zaad = MG.rng(11);
const ctx = { log: maakLog({ stil: true }), klok: () => klok, config: { productie: false, test: true },
  worp: () => (worpen.length ? worpen.shift() : zaad()) };
const koekje = new Map();

async function account({ tier = 0, rang = 2, zwart = 0 } = {}) {
  nr++;
  const naam = `dl_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren: '2000-03-01', voorwaarden_versie: 1, tier, gemaakt_op: new Date(klok - 7 * 24 * UUR) }]);
  const id = r.insertId;
  await geefLid(db, id, tier);                            // lidmaatschap uit lid_periode (lib/lid.js)
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  await db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [sid, id]);
  await db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
  koekje.set(id, 'ow=' + token);
  if (rang > 0) await server_(id, o => o.boek('xp', RANG.RANGEN[rang].xp, 'start'));
  if (zwart > 0) await server_(id, o => o.boek('zwart', zwart, 'start'));
  return id;
}
const server_ = (id, fn) => opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/dealen', nu: klok }, fn);
async function zetBron(id, fn) {
  await server_(id, async o => { const st = await bron.laad(o.c, id, o.nu); fn(st); await bron.bewaar(o.c, id, st, o.nu); });
}

async function vraag(pad, { id, body } = {}) {
  const headers = {};
  if (id) headers.cookie = koekje.get(id);
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(URL + pad, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, json: await r.json() };
}
const inkoop = (id, product, aantal) => vraag('/api/dealen/inkoop', { id, body: { product, aantal, opdracht: ulid() } });
const terug = (id, product, aantal) => vraag('/api/dealen/terug', { id, body: { product, aantal, opdracht: ulid() } });
const verkoop = (id, product, buurt, aantal) => vraag('/api/dealen/verkoop', { id, body: { product, buurt, aantal, opdracht: ulid() } });
const zwart = async id => (await tegoed.lees(db, id)).zwart;
const som = async (id, soort) => Number((await db.q('SELECT COALESCE(SUM(bedrag), 0) AS s FROM grootboek WHERE account_id = ? AND soort = ?', [id, soort]))[0].s);

test.before(async () => {
  tdb = await tijdelijkeDb('dealen');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 6 });
  ctx.db = db;
  const app = express();
  dealen(app, ctx);
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(ctx.log));
  await new Promise((ja, nee) => { server = app.listen(POORT, '127.0.0.1', ja).on('error', nee); });
});
test.afterEach(async () => {
  worpen.length = 0;
  const a = await tegoed.afstem(db);
  assert.equal(a.ok, true, 'grootboek en tegoed kloppen: ' + JSON.stringify(a.verschillen));
});
test.after(async () => {
  if (server) await new Promise(r => server.close(r));
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

test('weigeringen: rang, onbekend product of buurt, rare aantallen, te weinig geld', async () => {
  assert.equal((await vraag('/api/dealen')).status, 401);
  const laag = await account({ rang: 1, zwart: 1e6 });
  assert.deepEqual([(await inkoop(laag, 'p1', 1)).status, (await inkoop(laag, 'p1', 1)).json.code], [403, 'rang_te_laag']);
  const id = await account({ rang: 2, zwart: 5000 });
  assert.equal((await inkoop(id, 'p2', 1)).json.code, 'rang_te_laag', 'p2 pas vanaf rang 4');
  assert.equal((await inkoop(id, 'px', 1)).status, 404);
  for (const n of [0, -1, 1.5, '3', null, DEAL.VOORRAAD_MAX + 1, 2 ** 60]) assert.equal((await inkoop(id, 'p1', n)).status, 400, 'aantal ' + n);
  const g = await vraag('/api/dealen', { id });
  const G = g.json.prijzen.p1.groothandel;
  const te = await inkoop(id, 'p1', Math.floor(5000 / G) + 1);
  assert.deepEqual([te.status, te.json.code], [409, 'te_weinig']);
  assert.equal(await zwart(id), 5000);
  assert.equal((await verkoop(id, 'p1', 'nergens', 1)).status, 400);
  assert.deepEqual([(await verkoop(id, 'p1', 'gordel', 1)).status, (await verkoop(id, 'p1', 'gordel', 1)).json.code], [409, 'geen_voorraad']);
});

test('prijsstand: één per uur, voor iedereen gelijk, binnen de grenzen; het volgende uur een nieuwe', async () => {
  klok = Date.UTC(2026, 11, 10, 13, 5, 0);
  const a = await account();
  const b = await account();
  const pa = (await vraag('/api/dealen', { id: a })).json;
  const pb = (await vraag('/api/dealen', { id: b })).json;
  assert.deepEqual(pa.prijzen, pb.prijzen);
  assert.equal(pa.uur.van, Date.UTC(2026, 11, 10, 13, 0, 0));
  klok += 50 * MIN;
  assert.deepEqual((await vraag('/api/dealen', { id: a })).json.prijzen, pa.prijzen, 'binnen het uur verandert niets');
  const rij = (await db.q('SELECT data FROM deal_uur WHERE uur = ?', [Math.floor(pa.uur.van / UUR)]))[0];
  const st = typeof rij.data === 'string' ? JSON.parse(rij.data) : rij.data;
  for (const p of dealen.PRODUCTEN) {
    assert.ok(st.g[p.id] >= 1 - DEAL.G_SPREIDING && st.g[p.id] <= 1 + DEAL.G_SPREIDING);
    assert.equal(pa.prijzen[p.id].groothandel, Math.max(1, E.centen(X.basis(p) * st.g[p.id])));
    for (const bu of dealen.BUURTEN) assert.ok(st.b[bu][p.id] >= 1 - DEAL.B_SPREIDING && st.b[bu][p.id] <= 1 + DEAL.B_SPREIDING);
  }
  klok += 10 * MIN;
  const volgend = (await vraag('/api/dealen', { id: a })).json;
  assert.equal(volgend.uur.van, pa.uur.van + UUR);
  assert.equal(Number((await db.q('SELECT COUNT(*) AS n FROM deal_uur'))[0].n) >= 2, true);
});

test('heen en weer bij de groothandel levert nooit geld op: zelfde prijsstand, en ook over uren heen', async () => {
  klok = Date.UTC(2026, 11, 10, 15, 0, 0);
  const start = 2e6;
  const id = await account({ rang: 6, zwart: start });
  const G = (await vraag('/api/dealen', { id })).json.prijzen.p3.groothandel;
  // binnen dezelfde stand: kopen en direct terug
  const k = await inkoop(id, 'p3', 40);
  assert.equal(k.status, 200);
  assert.equal(k.json.gekocht.totaal, 40 * G);
  const t = await terug(id, 'p3', 40);
  assert.equal(t.json.terug.bedrag, Math.floor(40 * G * DEAL.TERUG));
  assert.ok(await zwart(id) < start);
  assert.deepEqual(t.json.voorraad, {});

  // willekeurige reeks over vijf uren: kopen en terugverkopen in stukjes
  const rng = MG.rng(5);
  let betaald = 0, ontvangen = 0;
  for (let i = 0; i < 60; i++) {
    if (i % 12 === 0) klok += UUR;
    const vr = (await vraag('/api/dealen', { id })).json.voorraad;
    const heb = vr.p3 ? vr.p3.aantal : 0;
    if (heb === 0 || rng() < 0.5) {
      const n = 1 + Math.floor(rng() * Math.min(30, DEAL.VOORRAAD_MAX - heb));
      if (n > 0 && heb + n <= DEAL.VOORRAAD_MAX) { const r = await inkoop(id, 'p3', n); assert.equal(r.status, 200); betaald += r.json.gekocht.totaal; }
    } else {
      const n = 1 + Math.floor(rng() * heb);
      const r = await terug(id, 'p3', n);
      assert.equal(r.status, 200);
      ontvangen += r.json.terug.bedrag;
    }
  }
  const vr = (await vraag('/api/dealen', { id })).json.voorraad;
  if (vr.p3) { const r = await terug(id, 'p3', vr.p3.aantal); ontvangen += r.json.terug.bedrag; }
  assert.ok(betaald > 0);
  assert.ok(ontvangen <= Math.floor(betaald * DEAL.TERUG), `ontvangen ${ontvangen} hooguit 80% van ${betaald}`);
  assert.equal(await som(id, 'deal_in'), -betaald - 40 * G);
  assert.equal(await som(id, 'deal_uit'), ontvangen + t.json.terug.bedrag);

  // de rekensom zelf, voor veel willekeurige gevallen: elke terugverkoop ≤ 0,8 × het inkoopdeel dat eruit gaat
  for (let i = 0; i < 20000; i++) {
    const aantal = 1 + Math.floor(rng() * 100), n = 1 + Math.floor(rng() * aantal);
    const kost = Math.floor(rng() * 1e9), Gn = 1 + Math.floor(rng() * 1e7);
    const deel = X.kostDeel(kost, aantal, n);
    assert.ok(X.terugPrijs(Gn, kost, aantal, n) <= DEAL.TERUG * deel + 1e-9);
    assert.ok(deel <= kost && deel >= 0);
  }
});

test('verkoopronde: energie, wachttijd ×L, opbrengst met druk per buurt die per uur herstelt', async () => {
  klok = Date.UTC(2026, 11, 11, 9, 0, 0);
  const id = await account({ rang: 2, zwart: 1e6 });
  await inkoop(id, 'p1', 30);
  const voor = await bron.bekijk(db, id, klok);
  const st = (await db.q('SELECT data FROM deal_uur WHERE uur = ?', [Math.floor(klok / UUR)]))[0].data;
  const stand = typeof st === 'string' ? JSON.parse(st) : st;
  const p1 = dealen.PRODUCTEN[0];
  const Sb = X.straat(p1, stand, 'blaakhaven');
  worpen.push(0.99);                                   // niet opgepakt
  const a = await verkoop(id, 'p1', 'blaakhaven', 10);
  assert.equal(a.status, 200);
  assert.equal(a.json.ronde.opgepakt, false);
  assert.equal(a.json.ronde.bedrag, X.opbrengst(Sb, 0, 10));
  assert.equal(a.json.ronde.wachtTot, klok + 120 * S);
  assert.equal((await bron.bekijk(db, id, klok)).energie.w, voor.energie.w - DEAL.ENERGIE);
  // binnen de wachttijd: 429, niets veranderd
  klok += 119 * S;
  const w = await verkoop(id, 'p1', 'blaakhaven', 10);
  assert.deepEqual([w.status, w.json.code], [429, 'wacht']);
  klok += S;
  worpen.push(0.99);
  const b = await verkoop(id, 'p1', 'blaakhaven', 10);
  const d = 10 * Math.pow(DEAL.HERSTEL, 120 / 3600);
  assert.equal(b.json.ronde.bedrag, X.opbrengst(Sb, d, 10));
  assert.ok(b.json.ronde.bedrag < a.json.ronde.bedrag, 'de buurtprijs is gedrukt');
  // een andere buurt heeft geen druk
  const ander = b.json.prijzen.p1.straat.wielhaven;
  assert.equal(ander, Math.floor(X.straat(p1, stand, 'wielhaven')));
  // na een uur is de druk 5% minder
  klok += UUR - 2 * MIN;
  const g = (await vraag('/api/dealen', { id })).json;
  const dNu = 10 * Math.pow(DEAL.HERSTEL, (UUR) / UUR) + 10 * Math.pow(DEAL.HERSTEL, (UUR - 2 * MIN) / UUR);
  const st2 = (await db.q('SELECT data FROM deal_uur WHERE uur = ?', [Math.floor(klok / UUR)]))[0].data;
  const stand2 = typeof st2 === 'string' ? JSON.parse(st2) : st2;
  assert.equal(g.prijzen.p1.straat.blaakhaven, Math.floor(X.straat(p1, stand2, 'blaakhaven') * Math.pow(DEAL.DRUK, dNu)));
  // High roller wacht ÷ 1,4 (de lijn, L1)
  const h = await account({ tier: 2, rang: 2, zwart: 1e6 });
  await inkoop(h, 'p1', 5);
  worpen.push(0.99);
  const hr = await verkoop(h, 'p1', 'gordel', 5);
  assert.equal(hr.json.ronde.wachtTot, klok + Math.round(120 * S * LID.L.hr));
  // zonder energie geen ronde
  await zetBron(h, st => { st.energie.w = 0; });
  klok += 86 * S;                                      // na de wachttijd (85,7 s); 86 s bij 50 s per punt: nog geen 2 energie
  await inkoop(h, 'p1', 1);
  const leeg = await verkoop(h, 'p1', 'gordel', 1);
  assert.deepEqual([leeg.status, leeg.json.code], [409, 'energie']);
});

test('pakkans: opgepakt = de eenheden van de ronde weg, geen opbrengst, de cel; met ★★★ × 1,5', async () => {
  klok = Date.UTC(2026, 11, 11, 15, 0, 0);
  assert.equal(X.pakkans(0), 0.04);
  assert.equal(X.pakkans(25), 0.04 * 1.5);
  assert.ok(Math.abs(X.pakkans(60) - 0.04 * (1 + 60 / 50) * 1.5) < 1e-12);
  assert.equal(X.pakkans(100), Math.min(0.5, 0.04 * 3 * 1.5));
  const id = await account({ rang: 4, zwart: 1e6 });
  await inkoop(id, 'p2', 20);
  worpen.push(0.01);
  const a = await verkoop(id, 'p2', 'haak', 10);
  assert.equal(a.status, 200);
  assert.equal(a.json.ronde.opgepakt, true);
  assert.equal(a.json.ronde.bedrag, 0);
  assert.ok(a.json.ronde.cel.tot > klok);
  assert.equal(a.json.voorraad.p2.aantal, 10);
  assert.equal(await som(id, 'deal_uit'), 0);
  // de druk telt een opgepakte ronde niet mee
  const st = (await db.q('SELECT data FROM deal_uur WHERE uur = ?', [Math.floor(klok / UUR)]))[0].data;
  const stand = typeof st === 'string' ? JSON.parse(st) : st;
  assert.equal(a.json.prijzen.p2.straat.haak, Math.floor(X.straat(dealen.PRODUCTEN[1], stand, 'haak')));
  // in de cel: geen dealen
  klok += 3 * MIN;
  const c = await inkoop(id, 'p2', 1);
  assert.deepEqual([c.status, c.json.code], [409, 'in_cel']);
});

test('dezelfde opdracht twee keer: één ronde, één boeking, één keer energie', async () => {
  klok = Date.UTC(2026, 11, 12, 9, 0, 0);
  const id = await account({ rang: 2, zwart: 1e6 });
  await inkoop(id, 'p1', 10);
  const voor = await bron.bekijk(db, id, klok);
  const body = { product: 'p1', buurt: 'gordel', aantal: 5, opdracht: ulid() };
  worpen.push(0.99, 0.99);
  const r = await Promise.all([vraag('/api/dealen/verkoop', { id, body }), vraag('/api/dealen/verkoop', { id, body })]);
  assert.deepEqual(r.map(x => x.status), [200, 200]);
  assert.deepEqual(r[0].json, r[1].json);
  assert.equal(Number((await db.q("SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ? AND soort = 'deal_uit'", [id]))[0].n), 1);
  assert.equal((await bron.bekijk(db, id, klok)).energie.w, voor.energie.w - DEAL.ENERGIE);
  const ink = { product: 'p1', aantal: 3, opdracht: ulid() };
  await vraag('/api/dealen/inkoop', { id, body: ink });
  await vraag('/api/dealen/inkoop', { id, body: ink });
  assert.equal(Number((await db.q("SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ? AND soort = 'deal_in'", [id]))[0].n), 2);
});

test('geen geld naar een ander account: voorraad van een ander verkopen kan niet, en de buurtprijs zakt alleen', async () => {
  klok = Date.UTC(2026, 11, 13, 9, 0, 0);
  const a = await account({ rang: 2, zwart: 1e6 });
  const b = await account({ rang: 2, zwart: 1e6 });
  await inkoop(a, 'p1', 50);
  const bVoor = await zwart(b);
  const bRegels = Number((await db.q('SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ?', [b]))[0].n);
  // b probeert de voorraad van a te verkopen of terug te geven
  assert.equal((await terug(b, 'p1', 10)).json.code, 'geen_voorraad');
  assert.equal((await verkoop(b, 'p1', 'gordel', 10)).json.code, 'geen_voorraad');
  // a verkoopt veel in één buurt: de prijs voor b daar wordt lager, nooit hoger
  const p0 = (await vraag('/api/dealen', { id: b })).json.prijzen.p1.straat.gordel;
  for (let i = 0; i < 5; i++) { worpen.push(0.99); await verkoop(a, 'p1', 'gordel', 10); klok += 2 * MIN; }
  const p1 = (await vraag('/api/dealen', { id: b })).json.prijzen.p1.straat.gordel;
  assert.ok(p1 < p0);
  assert.equal(await zwart(b), bVoor);
  assert.equal(Number((await db.q('SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ?', [b]))[0].n), bRegels);
  // velden die een ander account noemen, worden geweigerd (lib/velden.js) en doen dus niets
  const r = await vraag('/api/dealen/inkoop', { id: a, body: { product: 'p1', aantal: 1, account: b, naar: b, opdracht: ulid() } });
  assert.deepEqual([r.status, r.json.code], [400, 'onbekend_veld']);
  assert.equal(await zwart(b), bVoor);
});
