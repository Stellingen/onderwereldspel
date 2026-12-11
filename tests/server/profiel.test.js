'use strict';
// M3-06 op de server: de maker bewaart (server/routes/profiel.js). Eigen kleine app op poort 3464 (of OW_M306_POORT) met een
// eigen tijdelijke database (ow_m306prof_...). Accounts en sessies maakt de test zelf; de klok van de server is een getal.
//
//  1. GET /api/profiel: zonder personage null; daarna het personage, gratis_tot en wat na 24 uur nog vrij is
//  2. POST /api/profiel/persoon: geldig = bewaard (rev omhoog, naam en achtergrond van de server); het eerste personage
//     vraagt een straatnaam
//  3. Persoon.controle weigert: onbekend veld, ongeldige waarde, iets uit een later pakket (nog niet te krijgen), een
//     religieuze hoofdbedekking, te veel kenmerken
//  4. na 24 uur: houding, uitstraling, make-up, hoofdbedekking en bril blijven gratis; haar, gezicht, tattoos en de naam niet
//  5. straatnaam: bezet 409 met voorstellen, ongepast 422
//  6. GET /api/profiel/:naam: het publieke deel; onbekend 404

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const route = require('../../server/routes/profiel');
const ED = require('../../server/lib/eerste-dag');
const { maakBeginstand } = require('../../server/lib/beginstand');
const Persoon = require('../../gedeeld/persoon/persoon');
const TEKST = require('../../public/klik/src/teksten/maker');

const POORT = Number(process.env.OW_M306_POORT) || 3464;
const URL = `http://127.0.0.1:${POORT}`;
const UUR = 3600e3;

let tdb, db, server, nr = 0;
let klok = Date.UTC(2026, 11, 10, 12, 0, 0);
const ctx = { log: maakLog({ stil: true }), klok: () => klok, config: { productie: false, test: true } };
const koekje = new Map();

async function account({ straatnaam } = {}) {
  nr++;
  const naam = `pf_${nr}_${crypto.randomBytes(2).toString('hex')}`;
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
const acc = async id => (await db.q('SELECT straatnaam FROM accounts WHERE id = ?', [id]))[0];
const opdracht = () => crypto.randomUUID().replace(/-/g, '').slice(0, 26).toUpperCase();
const bewaar = (id, persoon, extra = {}) => vraag('/api/profiel/persoon', { id, body: Object.assign({ persoon, opdracht: opdracht() }, extra) });
const met = (p, fn) => { const q = JSON.parse(JSON.stringify(p)); fn(q); return Persoon.schoon(q); };

// een account met een eerste personage (zoals na de Naam-tab of "Wie ben jij?")
async function metPersoon(p = Persoon.VOORBEELDEN[0]) {
  const id = await account();
  const r = await bewaar(id, p, { straatnaam: (await acc(id)).straatnaam });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  return { id, persoon: r.json.persoon };
}

test.before(async () => {
  tdb = await tijdelijkeDb('m306prof');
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

test('GET /api/profiel: zonder personage null; uitgelogd 401', async () => {
  assert.equal((await vraag('/api/profiel')).status, 401);
  const id = await account();
  const r = await vraag('/api/profiel', { id });
  assert.equal(r.status, 200);
  assert.equal(r.json.persoon, null);
  assert.equal(r.json.gratis, true);
  assert.equal(r.json.gratis_tot, klok + 24 * UUR);
  assert.deepEqual(r.json.vrij, route.VRIJ);
});

test('POST: het eerste personage vraagt een straatnaam; daarna bewaard met rev + 1, naam en achtergrond van de server', async () => {
  const id = await account();
  const p = Persoon.VOORBEELDEN[3];
  const zonder = await bewaar(id, p);
  assert.equal(zonder.status, 409);
  assert.equal(zonder.json.code, 'naam_nodig');
  assert.equal(zonder.json.fout, TEKST.server.naamNodig);
  const voor = await stand(id);
  const r = await bewaar(id, Object.assign({}, p, { naam: 'Iemand Anders', achtergrond: 'bokser' }), { straatnaam: 'Koele Kofi' });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.straatnaam, 'Koele Kofi');
  assert.equal(r.json.rev, voor.rev + 1);
  assert.equal(r.json.eerste, true);
  const na = await stand(id);
  assert.equal(na.stand.profiel.char.naam, 'Koele Kofi', 'de naam zet de server');
  assert.equal(na.stand.profiel.char.achtergrond, null, 'de achtergrond neemt de server niet over uit de browser');
  assert.equal(na.stand.profiel.gids, 1);
  assert.equal(Persoon.controle(na.stand.profiel.char).ok, true);
  assert.equal((await acc(id)).straatnaam, 'Koele Kofi');
  // daarna bewaart de maker zonder naam (vanzelf, na elke pauze)
  const r2 = await bewaar(id, met(p, q => { q.huid = 'h11'; }));
  assert.equal(r2.status, 200);
  assert.equal(r2.json.rev, voor.rev + 2);
  assert.equal((await stand(id)).stand.profiel.char.huid, 'h11');
  const g = await vraag('/api/profiel', { id });
  assert.equal(g.json.persoon.huid, 'h11');
  assert.equal(g.json.straatnaam, 'Koele Kofi');
});

test('POST: Persoon.controle weigert ongeldige en niet te krijgen keuzes (422 met de fouten)', async () => {
  const { id, persoon } = await metPersoon();
  const rev = (await stand(id)).rev;
  const geval = async (x, pad) => {
    const r = await bewaar(id, x);
    assert.equal(r.status, 422, pad + ' ' + JSON.stringify(r.json));
    assert.equal(r.json.code, 'persoon');
    assert.ok(r.json.fouten.some(f => f.pad === pad || f.pad.startsWith(pad)), pad + ': ' + JSON.stringify(r.json.fouten));
  };
  await geval(Object.assign({}, persoon, { huid: 'h99' }), 'huid');
  await geval(Object.assign(JSON.parse(JSON.stringify(persoon)), { haar: Object.assign({}, persoon.haar, { kapsel: 'kuif' }) }), 'haar.kapsel');   // pakket 2: nog niet te krijgen
  await geval(Object.assign(JSON.parse(JSON.stringify(persoon)), { haar: Object.assign({}, persoon.haar, { verf: 'blauw' }) }), 'haar.verf');
  await geval(Object.assign(JSON.parse(JSON.stringify(persoon)), { haar: Object.assign({}, persoon.haar, { hoofdbedekking: { soort: 'hoofddoek', kleur: 'zwart' } }) }), 'haar.hoofdbedekking');
  await geval(Object.assign({}, persoon, { geld: 1e9 }), '');
  await geval(Object.assign({}, persoon, { kenmerken: Array.from({ length: 7 }, (x, i) => ({ soort: 'tattoo', plek: Persoon.KENMERKEN.tattoo.plek[i], motief: 'ster' })) }), 'kenmerken');
  await geval(Object.assign(JSON.parse(JSON.stringify(persoon)), { gezicht: Object.assign({}, persoon.gezicht, { preset: 'g05' }) }), 'gezicht.preset');
  const r = await vraag('/api/profiel/persoon', { id, body: { persoon, opdracht: opdracht(), geld: 5 } });
  assert.equal(r.status, 400, 'een onbekend veld in het verzoek');
  assert.equal((await stand(id)).rev, rev, 'niets bewaard');
});

test('na 24 uur: houding, uitstraling, make-up, hoofdbedekking en bril gratis; haar, gezicht en tattoos niet; naam eens per 30 dagen', async () => {
  const { id, persoon } = await metPersoon(Persoon.VOORBEELDEN[1]);
  const was = klok;
  klok += 25 * UUR;
  try {
    const g = await vraag('/api/profiel', { id });
    assert.equal(g.json.gratis, false);
    const vrij = met(persoon, q => {
      q.lijf.houding = 'breed';
      q.gezicht.uitstraling = 'koel';
      q.gezicht.lip = 'l4';
      q.gezicht.makeup.liner = 'vleugel';
      q.haar.hoofdbedekking = { soort: 'beanie', kleur: 'bordeaux' };
      q.kenmerken.push({ soort: 'bril', vorm: 'rond' });
    });
    const r = await bewaar(id, vrij);
    assert.equal(r.status, 200, JSON.stringify(r.json));
    const st = (await stand(id)).stand.profiel.char;
    assert.deepEqual([st.lijf.houding, st.gezicht.uitstraling, st.haar.hoofdbedekking.soort, st.kenmerken.find(k => k.soort === 'bril').vorm], ['breed', 'koel', 'beanie', 'rond']);
    const nee = async (x, waar) => {
      const a = await bewaar(id, x);
      assert.equal(a.status, 402, waar + ' ' + JSON.stringify(a.json));
      assert.equal(a.json.code, 'betalen');
      assert.equal(a.json.waar, waar);
      assert.equal(a.json.fout, TEKST.server.betalen[waar]);
    };
    await nee(met(vrij, q => { q.haar.kapsel = 'bob'; }), 'kapper');
    await nee(met(vrij, q => { q.haar.kleur = 'rood'; }), 'kapper');
    await nee(met(vrij, q => { q.gezicht.neus = 'haak'; }), 'kliniek');
    await nee(met(vrij, q => { q.lijf.bouw = 'breed'; }), 'kliniek');
    await nee(met(vrij, q => { q.kenmerken.push({ soort: 'tattoo', plek: 'nek', motief: 'roos' }); }), 'tatoeeerder');
    await nee(met(vrij, q => { q.kenmerken.push({ soort: 'litteken', plek: 'wang' }); }), 'kliniek');
    // een andere straatnaam: eens per 30 dagen
    const n = await bewaar(id, vrij, { straatnaam: 'Nieuwe Naam' });
    assert.equal(n.status, 200, JSON.stringify(n.json));
    assert.equal((await acc(id)).straatnaam, 'Nieuwe Naam');
    const n2 = await bewaar(id, vrij, { straatnaam: 'Weer Een Naam' });
    assert.equal(n2.status, 403);
    assert.equal(n2.json.code, 'naam_te_vroeg');
    assert.equal(n2.json.vanaf, klok + ED.NAAM_MS);
    klok += ED.NAAM_MS + 1000;
    assert.equal((await bewaar(id, vrij, { straatnaam: 'Weer Een Naam' })).status, 200);
    // de eigen naam meesturen mag altijd
    assert.equal((await bewaar(id, vrij, { straatnaam: (await acc(id)).straatnaam })).status, 200);
  } finally { klok = was; }
});

test('straatnaam: bezet 409 met vrije voorstellen, ongepast en gereserveerd 422', async () => {
  await account({ straatnaam: 'Rode Rik' });
  const id = await account();
  const p = Persoon.VOORBEELDEN[4];
  const b = await bewaar(id, p, { straatnaam: 'R0de Rik' });
  assert.equal(b.status, 409);
  assert.equal(b.json.code, 'bezet');
  assert.equal(b.json.voorstel.length, 3);
  const o = await bewaar(id, p, { straatnaam: 'K4nker Kees' });
  assert.equal(o.status, 422);
  assert.equal(o.json.code, 'ongepast');
  assert.equal(o.json.fout, TEKST.naam.ongepast);
  assert.equal((await bewaar(id, p, { straatnaam: 'Moderator' })).json.code, 'gereserveerd');
  assert.equal((await bewaar(id, p, { straatnaam: b.json.voorstel[0] })).status, 200);
});

test('GET /api/profiel/:naam: publiek deel met sleutel; onbekend of zonder personage 404', async () => {
  const { id } = await metPersoon(Persoon.VOORBEELDEN[5]);
  const naam = (await acc(id)).straatnaam;
  const kijker = await account();
  const r = await vraag('/api/profiel/' + encodeURIComponent(naam.toUpperCase()), { id: kijker });
  assert.equal(r.status, 200);
  assert.equal(r.json.straatnaam, naam);
  assert.equal(r.json.sleutel, Persoon.sleutel(r.json.persoon));
  assert.equal(r.json.persoon.huid, Persoon.VOORBEELDEN[5].huid);
  assert.deepEqual([typeof r.json.aan, typeof r.json.toon], ['object', 'object']);
  assert.equal((await vraag('/api/profiel/Niemand%20Hier', { id: kijker })).status, 404);
  assert.equal((await vraag('/api/profiel/' + encodeURIComponent((await acc(kijker)).straatnaam), { id: kijker })).status, 404);
});
