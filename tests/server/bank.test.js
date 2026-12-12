'use strict';
// M2-02: de bank (server/routes/bank.js, migratie 025). Eigen kleine app op poort 3292 met een eigen tijdelijke database.
//
// Wat hier gecontroleerd wordt (BOUWPLAN M2-02, ontwerp 01 §8 en §9.1 tot §9.3, FEITEN §4):
//   - lenen om te sparen of vast te zetten levert nooit winst op, nagerekend over alle looptijden (1, 3, 7, 14 dagen)
//     met de getallen uit FEITEN, en in het echt via de API
//   - een deposito keert uit op de klok van de server en is niet te versnellen; eerder stoppen kost 1%
//   - spaarrente om 05:00 over het laagste saldo van de dag, tot 10 × I(r)
//   - kluis, woekeraar met knokploeg, plafonds en plekken, dezelfde opdracht twee keer is één boeking, afstemmen

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const E = require('../../gedeeld/regels/eenheden');
const TIJD = require('../../gedeeld/tijd');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const { geefLid } = require('../hulp/lid');
const bank = require('../../server/routes/bank');
const opdracht = require('../../server/lib/opdracht');
const tegoed = require('../../server/lib/tegoed');
const bron = require('../../server/lib/bron');

const POORT = 3292;
const URL = `http://127.0.0.1:${POORT}`;
const S = 1000, MIN = 60 * S, UUR = 60 * MIN, DAG = 24 * UUR;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

let tdb, db, server, nr = 0;
let klok = Date.UTC(2026, 11, 10, 6, 0, 0);        // 07:00 in Amsterdam
const ctx = { log: maakLog({ stil: true }), klok: () => klok, config: { productie: false, test: true } };
const koekje = new Map();
const TIER = { gratis: 0, vip: 1, hr: 2 };
// XP per rang uit rangen.js (de tabel veranderde in M2-25; vaste getallen hier liepen achter)
const XP = Object.fromEntries(require('../../gedeeld/regels/rangen').RANGEN.map((r, i) => [i, r.xp]));

async function account({ rang = 3, tier = 'gratis', bank: wit = 0, zwart = 0 } = {}) {
  nr++;
  const naam = `bk_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren: '2000-03-01', voorwaarden_versie: 1, tier: TIER[tier], gemaakt_op: new Date(klok - 7 * DAG) }]);
  const id = r.insertId;
  await geefLid(db, id, TIER[tier]);                      // lidmaatschap uit lid_periode (lib/lid.js)
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  await db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [sid, id]);
  await db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
  koekje.set(id, 'ow=' + token);
  if (XP[rang]) await geef(id, 'xp', XP[rang]);
  if (wit) await geef(id, 'bank', wit);
  if (zwart) await geef(id, 'zwart', zwart);
  return id;
}
const geef = (id, munt, bedrag) => opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/bank', nu: klok }, o => o.boek(munt, bedrag, 'start'));

async function vraag(pad, { id, body, kop = {} } = {}) {
  const headers = Object.assign({}, kop);
  if (id) headers.cookie = koekje.get(id);
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(URL + pad, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text();
  return { status: r.status, json: t ? JSON.parse(t) : null, tekst: t };
}
const doe = (pad, id, body = {}, kop) => vraag('/api/bank/' + pad, { id, kop, body: Object.assign({ opdracht: ulid() }, body) });
const saldo = async id => tegoed.lees(db, id);
const kijk = id => vraag('/api/bank', { id });

test.before(async () => {
  tdb = await tijdelijkeDb('bank');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 6 });
  ctx.db = db;
  const app = express();
  bank(app, ctx);
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(ctx.log));
  await new Promise((ja, nee) => { server = app.listen(POORT, '127.0.0.1', ja).on('error', nee); });
});
test.after(async () => {
  if (server) await new Promise(r => server.close(r));
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

// ---------------------------------------------------------------- rekensom (zonder database)

test('lenen om te sparen of vast te zetten levert over geen enkele looptijd uit het ontwerp winst op', () => {
  // getallen uit FEITEN §4, hier los opgeschreven zodat de test de code narekent en niet zichzelf
  const DEPOSITO = { 1: 0.0020, 3: 0.0075, 7: 0.0210, 14: 0.0490 };
  const SPAAR = 0.0010, BANK = 0.0070, WOEKER = 0.02, HEFFING = 0.20;
  const h = 100000000;                                          // € 1 mln geleend
  for (const dagen of [1, 3, 7, 14]) {
    const opbrengstDeposito = Math.floor(h * DEPOSITO[dagen] * (1 - HEFFING));
    const opbrengstSparen = dagen * Math.floor(h * SPAAR * (1 - HEFFING));   // zelfs als het geleende geld meteen rente gaf
    const kostBank = Math.ceil(h * (Math.pow(1 + BANK, dagen) - 1));
    const kostWoeker = Math.ceil(h * (Math.pow(1 + WOEKER, Math.min(dagen, 7)) - 1));
    for (const [naam, kost] of [['bank', kostBank], ['woeker', kostWoeker]]) {
      assert.ok(opbrengstDeposito < kost, `${dagen} dagen deposito met ${naam}: ${opbrengstDeposito} tegen ${kost}`);
      assert.ok(opbrengstSparen < kost, `${dagen} dagen sparen met ${naam}`);
    }
    // de code rekent hetzelfde
    assert.equal(bank.depositoRente(h, dagen), opbrengstDeposito);
    assert.ok(bank.leenSchuld('bank', h, dagen) - h >= kostBank - dagen);
    assert.ok(bank.leenSchuld('bank', h, dagen) - h > opbrengstDeposito);
    // per dag: sparen < deposito < leenrente (de ladder)
    assert.ok(SPAAR < DEPOSITO[dagen] / dagen && DEPOSITO[dagen] / dagen < BANK);
  }
  // langere looptijd geeft per dag meer, nooit minder
  assert.ok(0.0020 / 1 < 0.0075 / 3 && 0.0075 / 3 < 0.0210 / 7 && 0.0210 / 7 < 0.0490 / 14);
  assert.deepEqual(Object.assign({}, bank.BANK.DEPOSITO.looptijden), { 1: 20, 3: 75, 7: 210, 14: 490 });
  assert.equal(bank.BANK.LENING.bank.rente, BANK);
  assert.equal(bank.BANK.LENING.woeker.rente, WOEKER);
  assert.equal(bank.BANK.SPAAR.rente, SPAAR);
});

// ---------------------------------------------------------------- deposito's

test('een deposito keert uit op de klok van de server; de klok van de browser versnelt niets', async () => {
  assert.equal((await kijk()).status, 401);
  const id = await account({ rang: 3, bank: 10000000 });
  const a = await doe('deposito', id, { dagen: 1, bedrag: 1000000 });
  assert.equal(a.status, 200, a.tekst);
  assert.equal(a.json.geopend.eind, klok + DAG);
  assert.equal((await saldo(id)).bank, 9000000);
  // de browser zegt dat het morgen is: kop, veld en datum
  const morgen = klok + 2 * DAG;
  const vals = { 'x-ow-tijd': String(morgen), date: new Date(morgen).toUTCString() };
  const b = await vraag('/api/bank', { id, kop: vals });
  assert.equal(b.status, 200);
  assert.equal(b.json.deposito.lopend.length, 1);
  assert.equal((await saldo(id)).bank, 9000000);
  // velden die de route niet kent (een tijd, "klaar") worden geweigerd (lib/velden.js); met alleen de kop telt de servertijd
  const c0 = await doe('stort', id, { bedrag: 1, nu: morgen, klaar: true }, vals);
  assert.deepEqual([c0.status, c0.json.code], [400, 'onbekend_veld']);
  const c = await doe('stort', id, { bedrag: 1 }, vals);
  assert.equal(c.json.deposito.lopend.length, 1);
  // een minuut voor het einde nog niets, op het einde wel: bedrag terug plus 0,20% min 20% bronheffing
  klok += DAG - MIN;
  assert.equal((await kijk(id)).json.deposito.lopend.length, 1);
  klok += MIN;
  const d = await kijk(id);
  assert.equal(d.json.deposito.lopend.length, 0);
  assert.ok(d.json.gebeurd.some(g => g.wat === 'deposito' && g.rente === 1600));
  assert.equal((await saldo(id)).bank, 9000000 - 1 + 1000000 + 1600);
  // nog eens kijken keert niet nog eens uit
  await kijk(id);
  assert.equal((await saldo(id)).bank, 9000000 - 1 + 1000000 + 1600);
  assert.deepEqual((await tegoed.afstem(db, id)).verschillen, []);
});

test('deposito: rang, minimum, plekken per lidmaatschap, plafond 15 × I(r), eerder stoppen kost 1% en geen rente', async () => {
  const laag = await account({ rang: 2, bank: 1e7 });
  assert.deepEqual([(await doe('deposito', laag, { dagen: 1, bedrag: 100000 })).json.code], ['rang_te_laag']);
  const id = await account({ rang: 3, bank: 1e8 });
  assert.equal((await doe('deposito', id, { dagen: 1, bedrag: 99999 })).json.code, 'te_klein');
  assert.equal((await doe('deposito', id, { dagen: 2, bedrag: 100000 })).json.code, 'ongeldig');
  const plafond = E.centen(15 * E.I(3));
  assert.equal((await doe('deposito', id, { dagen: 7, bedrag: plafond + 1 })).json.code, 'plafond');
  assert.equal((await doe('deposito', id, { dagen: 7, bedrag: 100000 })).status, 200);
  assert.equal((await doe('deposito', id, { dagen: 14, bedrag: 200000 })).status, 200);
  const vol = await doe('deposito', id, { dagen: 3, bedrag: 100000 });
  assert.deepEqual([vol.status, vol.json.code, vol.json.plekken], [409, 'plekken_vol', 2]);
  const vip = await account({ rang: 3, tier: 'vip', bank: 1e8 });
  for (let i = 0; i < 4; i++) assert.equal((await doe('deposito', vip, { dagen: 1, bedrag: 100000 })).status, 200);
  assert.equal((await doe('deposito', vip, { dagen: 1, bedrag: 100000 })).json.code, 'plekken_vol');
  // eerder stoppen
  const voor = (await saldo(id)).bank;
  const dep = (await kijk(id)).json.deposito.lopend.find(d => d.dagen === 14);
  klok += 3 * DAG;
  const stop = await doe('deposito/stop', id, { id: dep.id });
  assert.equal(stop.status, 200, stop.tekst);
  assert.deepEqual(stop.json.gestopt, { id: dep.id, terug: 198000, boete: 2000 });
  const rente = (await db.q("SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ? AND ref = ? AND soort = 'rente'", [id, 'deposito:' + dep.id]))[0].n;
  assert.equal(Number(rente), 0);
  assert.equal((await saldo(id)).bank, voor + 198000);
  assert.equal((await doe('deposito/stop', id, { id: dep.id })).json.code, 'onbekend');
});

test('VIP verlengt vanzelf: elke periode rente, het bedrag blijft staan', async () => {
  const id = await account({ rang: 3, tier: 'vip', bank: 1e7 });
  const a = await doe('deposito', id, { dagen: 3, bedrag: 1000000, verlengen: true });
  assert.equal(a.json.geopend.verlengen, true);
  klok += 7 * DAG;
  const b = await kijk(id);
  const lop = b.json.deposito.lopend;
  assert.equal(lop.length, 1);
  assert.equal(lop[0].eind, a.json.geopend.eind + 6 * DAG);
  assert.equal((await saldo(id)).bank, 9000000 + 2 * Math.floor(1000000 * 0.0075 * 0.8));
  // gratis mag niet verlengen
  const g = await account({ rang: 3, bank: 1e7 });
  assert.equal((await doe('deposito', g, { dagen: 1, bedrag: 100000, verlengen: true })).json.geopend.verlengen, false);
});

// ---------------------------------------------------------------- sparen

test('sparen: rente om 05:00 over het laagste saldo van de dag, tot 10 × I(r); in en uit op één dag levert niets', async () => {
  klok = TIJD.dagBegin(klok) + 2 * UUR;
  const id = await account({ rang: 2, bank: 1e8 });
  assert.equal((await doe('stort', id, { bedrag: 5000000 })).status, 200);
  // eerste wissel: het laagste saldo van gisteren was 0
  klok = TIJD.volgendeWissel(klok) + MIN;
  let b = await kijk(id);
  assert.equal(b.json.spaar.saldo, 5000000);
  assert.ok(!b.json.gebeurd.some(g => g.wat === 'spaarrente'));
  // halverwege de dag even alles eruit en terug: die dag telt het laagste saldo (0)
  assert.equal((await doe('haal', id, { bedrag: 5000000 })).status, 200);
  assert.equal((await doe('stort', id, { bedrag: 5000000 })).status, 200);
  klok = TIJD.volgendeWissel(klok) + MIN;
  b = await kijk(id);
  assert.ok(!b.json.gebeurd.some(g => g.wat === 'spaarrente'));
  // nu een volle dag met € 50.000: 0,10% min 20%
  klok = TIJD.volgendeWissel(klok) + MIN;
  b = await kijk(id);
  assert.deepEqual(b.json.gebeurd.find(g => g.wat === 'spaarrente'), { wat: 'spaarrente', bedrag: 4000, dagen: 1 });
  // boven 10 × I(2) geen rente meer
  const plafond = E.centen(10 * E.I(2));
  assert.equal(b.json.spaar.plafond, plafond);
  assert.equal((await doe('stort', id, { bedrag: plafond })).status, 200);
  klok = TIJD.volgendeWissel(klok) + MIN;
  klok = TIJD.volgendeWissel(klok) + MIN;
  b = await kijk(id);
  // twee dagen: de eerste over 5.000.000 (laagste), de tweede over het plafond
  const r = b.json.gebeurd.find(g => g.wat === 'spaarrente');
  assert.equal(r.bedrag, Math.floor(5000000 * 0.001 * 0.8) + Math.floor(plafond * 0.001 * 0.8));
  assert.equal(r.dagen, 2);
  // sparen pas vanaf Loopjongen; meer halen dan er staat kan niet
  const jong = await account({ rang: 1, bank: 1e6 });
  assert.equal((await doe('stort', jong, { bedrag: 100 })).json.code, 'rang_te_laag');
  assert.equal((await doe('haal', id, { bedrag: 1e12 })).json.code, 'te_weinig');
  assert.deepEqual((await tegoed.afstem(db, id)).verschillen, []);
});

test('dezelfde opdracht twee keer is één boeking', async () => {
  const id = await account({ rang: 2, bank: 1e6 });
  const body = { bedrag: 1000, opdracht: ulid() };
  const a = await vraag('/api/bank/stort', { id, body });
  const b = await vraag('/api/bank/stort', { id, body });
  assert.equal(a.status, 200);
  assert.deepEqual(a.json, b.json);
  const r = await db.q("SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ? AND soort = 'stort'", [id]);
  assert.equal(Number(r[0].n), 1);
  assert.equal((await vraag('/api/bank/stort', { id, body: { bedrag: 1000 } })).json.code, 'opdracht_ontbreekt');
});

// ---------------------------------------------------------------- lenen

async function metOnderpand(id, inleg) {
  await db.q("INSERT INTO bezit (account_id, soort, ref, aantal, niveau, inleg, zwart_deel, sinds) VALUES (?, 'zaak', 'test', 1, 1, ?, 0, ?)", [id, inleg, new Date(klok)]);
}

test('lenen om te sparen in het echt: met een lening geen deposito, en sparen met geleend geld kost geld', async () => {
  const id = await account({ rang: 11, bank: 2e7 });
  await metOnderpand(id, 1e9);                     // € 10 mln aan zaken: onderpand € 6 mln, lenen tot € 2,4 mln
  const ov = await kijk(id);
  assert.equal(ov.json.lenen.bank.max, Math.floor(1e9 * 0.6 * 0.4));
  assert.equal((await doe('lening', id, { soort: 'bank', bedrag: 240000001 })).json.code, 'te_veel');
  const start = (await saldo(id)).bank;
  const l = await doe('lening', id, { soort: 'bank', bedrag: 100000000 });
  assert.equal(l.status, 200, l.tekst);
  assert.equal(l.json.lening.open, 100700000, 'de eerste dag rente staat er meteen op');
  assert.equal((await doe('lening', id, { soort: 'bank', bedrag: 1000 })).json.code, 'lening_open');
  const dep = await doe('deposito', id, { dagen: 14, bedrag: 100000000 });
  assert.deepEqual([dep.status, dep.json.code], [409, 'lening_open']);
  // dan maar sparen met het geleende geld, 14 dagen
  const st = await doe('stort', id, { bedrag: 100000000 });
  assert.equal(st.status, 200, st.tekst);
  klok += 14 * DAG;
  assert.equal((await doe('haal', id, { bedrag: 100000000 })).status, 200);
  const af = await doe('aflos', id, { soort: 'bank' });
  assert.equal(af.status, 200, af.tekst);
  assert.equal(af.json.afgelost.open, 0);
  const eind = (await saldo(id)).bank;
  assert.ok(eind < start, `na 14 dagen sparen met geleend geld: ${eind - start} cent`);
  assert.equal(af.json.afgelost.bedrag, bank.leenSchuld('bank', 100000000, 14));
  // meteen lenen en meteen aflossen kost een dag rente
  const b0 = (await saldo(id)).bank;
  await doe('lening', id, { soort: 'bank', bedrag: 1000000 });
  await doe('aflos', id, { soort: 'bank' });
  assert.equal((await saldo(id)).bank, b0 - 7000);
  assert.deepEqual((await tegoed.afstem(db, id)).verschillen, []);
});

test('bank te laat: +0,5% per dag na 14 dagen, na 3 dagen achterstand; lening pas vanaf Luitenant', async () => {
  const laag = await account({ rang: 5, bank: 1e6 });
  await metOnderpand(laag, 1e8);
  assert.equal((await doe('lening', laag, { soort: 'bank', bedrag: 1000 })).json.code, 'rang_te_laag');
  // de bank haalt een achterstand van je rekening (misbruikronde 12 dec: eerst bleef hij voor altijd staan, gratis geld)
  const id = await account({ rang: 11, bank: 1e6 });
  await metOnderpand(id, 1e8);
  await doe('lening', id, { soort: 'bank', bedrag: 1000000 });
  klok += 17 * DAG + MIN;
  const b = await kijk(id);
  let open = 1000000;
  for (let p = 1; p <= 18; p++) open = Math.ceil(open * (1 + 0.007 + (p > 14 ? 0.005 : 0)));
  assert.equal(open, bank.leenSchuld('bank', 1000000, 18));
  const g = b.json.gebeurd.find(x => x.wat === 'geind');
  assert.ok(g, JSON.stringify(b.json.gebeurd));
  assert.deepEqual([g.geind, g.open], [open, 0]);
  assert.equal(b.json.leningen.length, 0, 'afgelost');
  assert.equal((await saldo(id)).bank, 2e6 - open);
  assert.deepEqual((await tegoed.afstem(db, id)).verschillen, []);
});

test('woekeraar: vanaf Dief, 3 × I(r) zwart, 2% per dag; na 7 dagen de knokploeg en 7 dagen geen woekeraar', async () => {
  const dief = await account({ rang: 3, zwart: 1e6 });
  assert.equal((await doe('lening', dief, { soort: 'woeker', bedrag: 1000 })).json.code, 'rang_te_laag');
  const id = await account({ rang: 4, zwart: 0 });
  const max = E.centen(3 * E.I(4));
  assert.equal((await doe('lening', id, { soort: 'woeker', bedrag: max + 1 })).json.code, 'te_veel');
  const l = await doe('lening', id, { soort: 'woeker', bedrag: 1000000 });
  assert.equal(l.status, 200, l.tekst);
  assert.equal((await saldo(id)).zwart, 1000000);
  // een deel in de kluis, de rest uitgegeven: de knokploeg haalt het uit zak en kluis
  await db.q('INSERT INTO bank_rekening (account_id, spaar, spaar_laagste, spaar_dag, kluis_niveau, bijgewerkt_op) VALUES (?, 0, 0, ?, 2, ?) ON DUPLICATE KEY UPDATE kluis_niveau = 2', [id, new Date(TIJD.dagBegin(klok)), new Date(klok)]);
  assert.equal((await doe('kluis', id, { richting: 'in', bedrag: 600000 })).status, 200);
  klok += 7 * DAG;
  const b = await kijk(id);
  const k = b.json.gebeurd.find(g => g.wat === 'knokploeg');
  assert.ok(k, JSON.stringify(b.json.gebeurd));
  const schuld = Math.ceil(bank.leenSchuld('woeker', 1000000, 7) * 1.5);
  assert.equal(k.schuld, schuld);
  assert.equal(k.geind, 1000000);
  const t = await saldo(id);
  assert.deepEqual([t.zwart, t.kluis], [0, 0]);
  const st = await bron.bekijk(db, id, klok);
  assert.ok(st.hp.w <= 60, 'gezondheid −40');
  // de rest blijft staan (misbruikronde 12 dec: eerst werd hij kwijtgescholden); zolang is er geen nieuwe lening
  const weer = await doe('lening', id, { soort: 'woeker', bedrag: 1000 });
  assert.equal(weer.json.code, 'lening_open');
  const lr = (await kijk(id)).json.leningen.find(x => x.soort === 'woeker');
  assert.equal(lr.open, schuld - 1000000);
  // wat er later binnenkomt, haalt de knokploeg bij het volgende bezoek; daarna nog 7 dagen geen woekeraar
  await opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/bank', nu: klok }, o => o.boek('zwart', schuld, 'klus'));
  const na = await kijk(id);
  assert.ok(na.json.gebeurd.some(x => x.wat === 'knokploeg' && x.geind === schuld - 1000000), JSON.stringify(na.json.gebeurd));
  assert.equal((await saldo(id)).zwart, 1000000);
  const blok = await doe('lening', id, { soort: 'woeker', bedrag: 1000 });
  assert.deepEqual([blok.json.code, blok.json.tot], ['geblokkeerd', klok + 7 * DAG]);
  klok += 7 * DAG;
  assert.equal((await doe('lening', id, { soort: 'woeker', bedrag: 1000 })).status, 200);
  assert.deepEqual((await tegoed.afstem(db, id)).verschillen, []);
});

// ---------------------------------------------------------------- kluis

test('kluis: kopen met wit, zwart erin tot de ruimte, eruit wanneer je wilt', async () => {
  const id = await account({ rang: 1, bank: 2200000, zwart: 5000000 });
  assert.equal((await doe('kluis', id, { richting: 'in', bedrag: 100 })).json.code, 'geen_kluis');
  const k = await doe('kluis/koop', id);
  assert.equal(k.status, 200, k.tekst);
  assert.deepEqual(k.json.kluisGekocht, { niveau: 1, kosten: 200000 });
  assert.equal((await saldo(id)).bank, 2000000);
  assert.equal((await doe('kluis', id, { richting: 'in', bedrag: 1000001 })).json.code, 'kluis_vol');
  assert.equal((await doe('kluis', id, { richting: 'in', bedrag: 1000000 })).status, 200);
  assert.equal((await doe('kluis', id, { richting: 'uit', bedrag: 400000 })).status, 200);
  const t = await saldo(id);
  assert.deepEqual([t.zwart, t.kluis], [4400000, 600000]);
  assert.equal((await doe('kluis/koop', id)).json.code, 'te_weinig');       // niveau 2 kost € 25.000
  const nul = await account({ rang: 0, bank: 1e6 });
  assert.equal((await doe('kluis/koop', nul)).json.code, 'rang_te_laag');
  assert.deepEqual((await tegoed.afstem(db, id)).verschillen, []);
});
