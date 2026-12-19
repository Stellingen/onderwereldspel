'use strict';
// M1-24 op de server: straatnaam, personage en Mo's eerste dag (server/lib/eerste-dag.js, server/routes/eerste-dag.js).
// De route draait in een eigen kleine app op poort 3291 met een eigen tijdelijke database (ow_eerstedag_...). Accounts en
// sessies maakt de test zelf, met de beginstand van een nieuw account (server/lib/beginstand.js). De klok van de server is
// een getal dat de test verzet.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const route = require('../../server/routes/eerste-dag');
const ED = require('../../server/lib/eerste-dag');
const { maakBeginstand } = require('../../server/lib/beginstand');
const opdracht = require('../../server/lib/opdracht');
const Persoon = require('../../gedeeld/persoon/persoon');
const TEKST = require('../../public/klik/src/teksten/eerste-dag');

const POORT = 3291;
const URL = `http://127.0.0.1:${POORT}`;
const UUR = 3600e3;

let tdb, db, server, nr = 0;
let klok = Date.UTC(2026, 11, 10, 12, 0, 0);
const ctx = { log: maakLog({ stil: true }), klok: () => klok, config: { productie: false, test: true } };
const koekje = new Map();

async function account({ straatnaam } = {}) {
  nr++;
  const naam = `ed_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const sn = straatnaam || `Speler ${nr} ${crypto.randomBytes(2).toString('hex')}`;
  const id = await db.tx(async c => {
    const [r] = await c.query('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: sn, straatnaam_sleutel: ED.sleutel(sn),
      ww_hash: 'x', geboren: '2000-03-01', voorwaarden_versie: 1, gemaakt_op: new Date(klok) }]);
    await maakBeginstand(c, r.insertId, klok);
    return r.insertId;
  });
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  await db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [sid, id]);
  await db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
  koekje.set(id, 'ow=' + token);
  return id;
}

async function vraag(pad, { id, body } = {}) {
  const headers = {};
  if (id) headers.cookie = koekje.get(id);
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(URL + pad, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, json: await r.json() };
}
const stand = async id => { const r = await db.q('SELECT stand, rev FROM spelstand WHERE account_id = ?', [id]); return { stand: JSON.parse(r[0].stand), rev: Number(r[0].rev) }; };
const acc = async id => (await db.q('SELECT straatnaam, straatnaam_sleutel FROM accounts WHERE id = ?', [id]))[0];
const bewaar = (id, persoon, straatnaam, extra = {}) => vraag('/api/persoon', { id, body: Object.assign({ persoon, straatnaam, opdracht: crypto.randomUUID().replace(/-/g, '').slice(0, 26).toUpperCase() }, extra) });

test.before(async () => {
  tdb = await tijdelijkeDb('eerstedag');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 6 });
  ctx.db = db;
  const app = express();
  route(app, ctx);
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(ctx.log));
  await new Promise((ja, nee) => { server = app.listen(POORT, '127.0.0.1', ja).on('error', nee); });
});
test.after(async () => {
  if (server) await new Promise(r => server.close(r));
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

test('de opdrachten van Mo staan in de server en in de teksten in dezelfde volgorde', () => {
  assert.deepEqual(TEKST.mo.opdrachten.map(o => o.id), ED.OPDRACHTEN);
});

test('straatnaam: vorm, ongepast (ook verstopt) en gereserveerd; onschuldige namen gaan door', () => {
  for (const n of ['Kees de Mol', 'Zoë van Zuid', 'Jan-Willem', 'O\'Neil', 'Peter Ingram', 'Catering Kees', 'Nazir', 'Kees 2']) assert.equal(ED.straatnaamOordeel(n), null, n);
  for (const n of ['ab', ' Kees', 'Kees  Mol', '1Kees', 'Gl@d', 'Kees de Mol van Zuid', '']) assert.equal(ED.straatnaamOordeel(n), 'vorm', n);
  for (const n of ['K4nker Kees', 'Kan Ker', 'Tyfus Teun', 'kut', 'Kees de Hoer']) assert.equal(ED.straatnaamOordeel(n), 'ongepast', n);
  for (const n of ['Admin123', 'Mo de Baas', 'Straatschoffie', 'Politie', 'Onderwereld Bob', 'Google Gijs']) assert.equal(ED.straatnaamOordeel(n), 'gereserveerd', n);
  assert.equal(ED.sleutel('K3es de M0l'), ED.sleutel('kees-demol'));
  // de bedachte namen zijn zelf altijd toegestaan en hooguit 16 tekens
  for (const n of ED.kandidaten('', 7)) { assert.equal(ED.straatnaamOordeel(n), null, n); assert.ok(n.length <= 16, n); }
});

test('GET /api/straatnaam: vrij, eigen, bezet met drie vrije voorstellen, ongepast, gereserveerd; hooguit 20 per minuut', async () => {
  assert.equal((await vraag('/api/straatnaam?n=Kees')).status, 401);
  const ander = await account({ straatnaam: 'Stille Bram' });
  const id = await account();
  assert.ok(ander);
  assert.deepEqual((await vraag('/api/straatnaam?n=' + encodeURIComponent('Gladde Gijs'), { id })).json, { vrij: true });
  const eigen = (await acc(id)).straatnaam;
  assert.deepEqual((await vraag('/api/straatnaam?n=' + encodeURIComponent(eigen), { id })).json, { vrij: true, eigen: true });
  const b = (await vraag('/api/straatnaam?n=' + encodeURIComponent('St1lle br4m'), { id })).json;
  assert.equal(b.vrij, false);
  assert.equal(b.reden, 'bezet');
  assert.equal(b.voorstel.length, 3);
  for (const v of b.voorstel) assert.equal((await vraag('/api/straatnaam?n=' + encodeURIComponent(v), { id })).json.vrij, true, v);
  assert.equal((await vraag('/api/straatnaam?n=' + encodeURIComponent('K4nker Kees'), { id })).json.reden, 'ongepast');
  assert.equal((await vraag('/api/straatnaam?n=Moderator', { id })).json.reden, 'gereserveerd');
  assert.equal((await vraag('/api/straatnaam?n=ab', { id })).json.reden, 'vorm');
  let laatste;
  for (let i = 0; i < 20; i++) laatste = await vraag('/api/straatnaam?n=Gladde%20Gijs', { id });
  assert.equal(laatste.status, 429);
  assert.equal(laatste.json.code, 'te_vaak');
});

test('POST /api/persoon: de keuzes en een vrije naam worden de man in spelstand en account; rev omhoog; Mo begint', async () => {
  const id = await account();
  const voor = await stand(id);
  assert.deepEqual(voor.stand.profiel.char, {}, 'een nieuw account heeft nog geen personage');
  // één model (besluit eigenaar 18 december): alleen de keuzes van de speler gaan mee
  const p = { huid: 'h09', snit: 'kaal', haarkleur: 'zwart', baard: 'kort', tattoo: 'nek', motief: 'anker' };
  const r = await bewaar(id, p, 'Slimme Sanne');
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.straatnaam, 'Slimme Sanne');
  assert.equal(r.json.rev, voor.rev + 1);
  assert.equal(r.json.gratis_tot, klok + 24 * UUR);
  assert.equal(r.json.eerste_dag.stap, 1);
  assert.equal(r.json.eerste_dag.opdracht, 'klus1');
  const na = await stand(id);
  assert.equal(na.rev, voor.rev + 1);
  assert.equal(na.stand.profiel.gids, 1);
  const ch = na.stand.profiel.char;
  assert.equal(ch.huid, 'h09');
  assert.equal(ch.naam, 'Slimme Sanne');
  assert.equal(Persoon.controle(ch).ok, true);
  assert.equal(Persoon.isMan(ch), true, 'het is de man');
  assert.deepEqual(Persoon.keuzes(ch), Object.assign({}, Persoon.KEUZE_STD, p, { litteken: 'geen' }));
  assert.equal(ch.lijf.leeftijd, 0, 'rang 0: de jongste trap');
  assert.deepEqual(r.json.stand, na.stand);
  const a = await acc(id);
  assert.deepEqual([a.straatnaam, a.straatnaam_sleutel], ['Slimme Sanne', 'slimmesanne']);
  // de achtergrond kiest de speler later; die neemt deze route niet over uit de browser
  const r2 = await bewaar(id, Object.assign({}, p, { achtergrond: 'bokser' }), 'Slimme Sanne');
  assert.equal(r2.status, 200);
  assert.equal((await stand(id)).stand.profiel.char.achtergrond, null);
  // een heel (ook oud) persoon mag ook: het wordt de man
  const oud = Persoon.maak({ figuur: 'v', bouw: 'smal', huid: 'h12', kapsel: 'bob', haarkleur: 'blond' });
  assert.equal((await bewaar(id, oud, 'Slimme Sanne')).status, 200);
  const ch2 = (await stand(id)).stand.profiel.char;
  assert.equal(Persoon.isMan(ch2), true);
  assert.deepEqual([ch2.lijf.figuur, ch2.huid, Persoon.keuzes(ch2).haarkleur], ['m', Persoon.KEUZE_STD.huid, 'blond']);
});

test('POST /api/persoon: oude of onbekende waarden vallen stil terug op de standaard; alleen geen object wordt geweigerd', async () => {
  const id = await account();
  const voor = await stand(id);
  const r0 = await bewaar(id, 'Kees', 'Rustige Rik');
  assert.deepEqual([r0.status, r0.json.code], [422, 'persoon']);
  const na0 = await stand(id);
  assert.equal(na0.rev, voor.rev);
  assert.deepEqual(na0.stand.profiel.char, {});
  assert.notEqual((await acc(id)).straatnaam, 'Rustige Rik');
  const goed = Persoon.VOORBEELDEN[0];
  const rommel = [
    Object.assign({}, goed, { huid: 'h99' }),
    Object.assign({}, goed, { extra: 1 }),
    Object.assign({}, goed, { haar: Object.assign({}, goed.haar, { kapsel: 'kuif' }) }),
    Object.assign({}, goed, { kenmerken: [{ soort: 'tattoo', plek: 'voorhoofd', motief: 'ster' }] }),
    (() => { const x = JSON.parse(JSON.stringify(goed)); delete x.lijf; return x; })(),
    { snit: 'hanenkam', baard: 99, lijf: { figuur: 'v', leeftijd: 4 } }
  ];
  for (const x of rommel) {
    const r = await bewaar(id, x, 'Rustige Rik');
    assert.equal(r.status, 200, JSON.stringify(x).slice(0, 80) + ' ' + JSON.stringify(r.json).slice(0, 120));
    const ch = (await stand(id)).stand.profiel.char;
    assert.equal(Persoon.isMan(ch), true);
    assert.equal(ch.lijf.leeftijd, 0, 'de leeftijd zet de server uit de rang, nooit de browser');
  }
  // onbekende velden in het verzoek: 400
  assert.equal((await vraag('/api/persoon', { id, body: { persoon: goed, straatnaam: 'Rustige Rik', geld: 5 } })).status, 400);
});

test('POST /api/persoon: bezette of ongepaste naam geweigerd met voorstellen; de vooraf ingevulde naam lost zichzelf op', async () => {
  const ander = await account({ straatnaam: 'Vlugge Floor' });
  assert.ok(ander);
  const id = await account();
  const p = Persoon.VOORBEELDEN[1];
  const b = await bewaar(id, p, 'Vlugge Fl00r');
  assert.equal(b.status, 409);
  assert.equal(b.json.code, 'bezet');
  assert.equal(b.json.voorstel.length, 3);
  const o = await bewaar(id, p, 'K4nker Kees');
  assert.deepEqual([o.status, o.json.code], [422, 'ongepast']);
  assert.ok(o.json.voorstel.length >= 1);
  assert.deepEqual((await bewaar(id, p, 'Admin Kees')).json.code, 'gereserveerd');
  assert.deepEqual((await stand(id)).stand.profiel.char, {}, 'niets bewaard');
  // naam_auto: de server kiest zelf een vrije naam, één druk is genoeg
  const a = await bewaar(id, p, 'Vlugge Floor', { naam_auto: true });
  assert.equal(a.status, 200, JSON.stringify(a.json));
  assert.equal(a.json.gekozen_naam, true);
  assert.notEqual(ED.sleutel(a.json.straatnaam), ED.sleutel('Vlugge Floor'));
  assert.equal(ED.straatnaamOordeel(a.json.straatnaam), null);
  assert.equal((await acc(id)).straatnaam, a.json.straatnaam);
});

test('POST /api/persoon: na 24 uur geen ander uiterlijk meer, een andere naam eens per 30 dagen; hetzelfde opslaan mag', async () => {
  const id = await account();
  const p = Persoon.VOORBEELDEN[3];
  assert.equal((await bewaar(id, p, 'Koele Kofi')).status, 200);
  klok += 25 * UUR;
  try {
    const r = await bewaar(id, Object.assign({}, p, { huid: 'h02' }), 'Koele Kofi');
    assert.deepEqual([r.status, r.json.code], [403, 'te_laat']);
    assert.equal((await bewaar(id, p, 'Koele Kofi')).status, 200);
    // de straatnaam mag eens per 30 dagen anders (gaten.test.js toetst dit uitgebreid)
    assert.equal((await bewaar(id, p, 'Taaie Tess')).status, 200);
    assert.deepEqual((await bewaar(id, p, 'Koele Kofi')).json.code, 'naam_te_vroeg');
  } finally { klok -= 25 * UUR; }
});

test('POST /api/persoon alleen vanaf het actieve apparaat', async () => {
  const id = await account();
  await db.q("UPDATE accounts SET apparaat = 'eenanderapparaatxxxxxxxx' WHERE id = ?", [id]);
  const r = await bewaar(id, Persoon.VOORBEELDEN[0], 'Kleine Kees');
  assert.deepEqual([r.status, r.json.code], [409, 'ander_apparaat']);
});

test('GET /api/eerste-dag: Mo volgt wat er echt gebeurde, één opdracht tegelijk', async () => {
  const id = await account();
  const st = async () => (await vraag('/api/eerste-dag', { id })).json;
  let s = await st();
  assert.deepEqual([s.stap, s.opdracht, s.persoon, s.klaar], [0, 'persoon', false, false]);
  assert.equal((await bewaar(id, Persoon.VOORBEELDEN[0], 'Handige Henk')).status, 200);
  s = await st();
  assert.deepEqual([s.stap, s.opdracht], [1, 'klus1']);
  const klus = async (status = 'klaar') => db.q(`INSERT INTO klus_ticket (id, account_id, soort, ref, bron, zaad, start_op, status, klaar_op)
    VALUES (?, ?, 'klus', 'bedelen', 'klik', 1, ?, ?, ?)`, [crypto.randomBytes(13).toString('hex'), id, new Date(klok), status, new Date(klok)]);
  await klus('open');
  assert.equal((await st()).stap, 1, 'een open kluskaartje telt niet');
  await db.q("UPDATE klus_ticket SET status = 'klaar' WHERE account_id = ?", [id]);
  s = await st();
  assert.deepEqual([s.stap, s.opdracht, s.tellers.klussen], [2, 'klus3', 1]);
  await klus(); await klus('verlopen');
  s = await st();
  assert.deepEqual([s.stap, s.opdracht], [3, 'rang1']);
  await opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/eerste-dag', nu: klok }, o => o.boek('xp', 200, 'start'));
  s = await st();
  assert.deepEqual([s.stap, s.opdracht, s.tellers.rang], [4, 'train1', 1]);
  await db.q(`INSERT INTO training (account_id, plek, vaardigheid, niveau, prijs, besteld_op, start_op, klaar_op) VALUES (?, 1, 'kracht', 0, 100, ?, ?, ?)`,
    [id, new Date(klok), new Date(klok), new Date(klok + UUR)]);
  s = await st();
  // daarna gaat Mo verder (A2-9 deel 4): één opdracht per onderdeel dat opengaat, tot het eerste bezit, elk met een kleine
  // beloning in XP die de server één keer boekt. Hertest punt 4 (besluit 18 dec): Mo vraagt alleen wat op jouw rang al kan,
  // in de volgorde waarin het opengaat. Als Straatschoffie kan er nog niets (alles gaat open bij Loopjongen): dan is de
  // opdracht die rang. Eerder vroeg Mo hier om een kluis, die je als Straatschoffie niet kunt betalen.
  assert.deepEqual([s.stap, s.opdracht, s.wachtRang, s.klaar], [5, null, 2, false]);
  const kluis = s.opdrachten.find(x => x.id === 'kluis1');
  assert.deepEqual([kluis.vanafRang, kluis.beloond, kluis.beloning.xp > 0], [2, false, true]);
  assert.ok(s.opdrachten.every(x => !x.vanafRang || x.vanafRang >= 2));
  await opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/eerste-dag', nu: klok }, o => o.boek('xp', 60, 'start'));
  s = await st();
  assert.deepEqual([s.tellers.rang, s.opdracht, s.opdrachtNr, s.wachtRang], [2, 'familie1', 5, null]);
  const geef = soort => opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/eerste-dag', nu: klok }, async o => {
    if (soort === 'kluis_in') { await o.boek('zwart', 100000, 'start'); await o.boek('zwart', -50000, 'kluis_in'); await o.boek('kluis', 50000, 'kluis_in'); }
    else if (soort === 'stort') { await o.boek('bank', 100000, 'start'); await o.boek('bank', -50000, 'stort'); }
    else { await o.boek('bank', 100000, 'start'); await o.boek('bank', -100000, soort); }
  });
  const xpVoor = Number((await db.q('SELECT xp FROM tegoed WHERE account_id = ?', [id]))[0].xp);
  await db.q("INSERT INTO familie_lid (account_id, familie_id, eer, sinds, actief_op) VALUES (?, 'garde', 0, NOW(), NOW())", [id]);
  s = await st();
  assert.deepEqual([s.stap, s.opdracht], [6, 'casino1']);
  assert.deepEqual(s.beloond.map(x => x.id), ['familie1']);
  assert.equal((await st()).beloond.length, 0, 'één keer');
  // het casino is voor 18+: wie jonger is, slaat het over (zonder beloning)
  await db.q("UPDATE accounts SET geboren = '2015-03-01' WHERE id = ?", [id]);
  s = await st();
  assert.deepEqual([s.stap, s.opdracht, s.opdrachten.find(x => x.id === 'casino1').nvt], [7, 'bank1', true]);
  await geef('stort');
  s = await st();
  assert.deepEqual([s.stap, s.opdracht], [8, 'kluis1']);
  await geef('kluis_in');
  s = await st();
  assert.deepEqual([s.stap, s.opdracht], [9, 'zaak1']);
  await geef('zaak_koop');
  s = await st();
  assert.deepEqual([s.stap, s.opdracht, s.klaar, s.wachtRang], [10, null, true, null]);
  const mo = await db.q("SELECT ref, bedrag FROM grootboek WHERE account_id = ? AND soort = 'mo' ORDER BY id", [id]);
  assert.deepEqual(mo.map(x => x.ref), ['mo:familie1', 'mo:bank1', 'mo:kluis1', 'mo:zaak1']);
  // samen ver onder een daginkomen: hooguit 100 × X(r) XP, terwijl een dag klussen ±1.000 × X(r) geeft
  const E = require('../../gedeeld/regels/eenheden');
  assert.ok(mo.reduce((x, r) => x + Number(r.bedrag), 0) <= 100 * E.X(2) + 4);
  assert.equal(Number((await db.q('SELECT xp FROM tegoed WHERE account_id = ?', [id]))[0].xp), xpVoor + mo.reduce((x, r) => x + Number(r.bedrag), 0));
});
