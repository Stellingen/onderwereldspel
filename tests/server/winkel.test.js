'use strict';
// M3-07: uitrusting op de server (routes/winkel.js, lib/rooster.js, migratie 030).
// Eigen kleine app op poort 3287 met een eigen tijdelijke database (ow_winkel_...). De klok van de server is een getal dat
// de test verzet. Na elke test klopt het grootboek tot op de cent met het tegoed (tegoed.afstem).

const test = require('node:test');
const assert = require('node:assert/strict');
const { geefLid } = require('../hulp/lid');
const crypto = require('node:crypto');
const express = require('express');
const RANG = require('../../gedeeld/regels/rangen');
const LID = require('../../gedeeld/regels/lid');
const C = require('../../gedeeld/persoon/catalogus');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const winkel = require('../../server/routes/winkel');
const rooster = require('../../server/lib/rooster');
const opdracht = require('../../server/lib/opdracht');
const tegoed = require('../../server/lib/tegoed');

const POORT = 3287;
const URL = `http://127.0.0.1:${POORT}`;
const S = 1000, MIN = 60 * S, DAG = 24 * 60 * MIN;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

let tdb, db, server, nr = 0;
const BEGIN = Date.UTC(2026, 11, 10, 6, 0, 0);     // 10 december 2026, 07:00 Amsterdam
let klok = BEGIN;
const ctx = { log: maakLog({ stil: true }), klok: () => klok, config: { productie: false, test: true } };
const koekje = new Map();
const TIER = { gratis: 0, vip: 1, hr: 2 };

const geef = (id, munt, bedrag) => opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/winkel', nu: klok }, o => o.boek(munt, bedrag, 'start'));

async function account({ tier = 'gratis', rang = 19, bank = 1e10, zwart = 0 } = {}) {
  nr++;
  const naam = `wk_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren: '1990-03-01', voorwaarden_versie: 1, tier: TIER[tier], gemaakt_op: new Date(klok - 30 * DAG) }]);
  const id = r.insertId;
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  await db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [sid, id]);
  await db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
  koekje.set(id, 'ow=' + token);
  await geefLid(db, id, tier);                     // het lidmaatschap komt uit lid_periode (lib/lid.js), niet uit accounts.tier
  if (rang) await geef(id, 'xp', RANG.RANGEN[rang].xp);
  if (bank) await geef(id, 'bank', bank);
  if (zwart) await geef(id, 'zwart', zwart);
  return id;
}

async function vraag(pad, { id, body } = {}) {
  const headers = {};
  if (id) headers.cookie = koekje.get(id);
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(URL + pad, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, json: await r.json() };
}
const post = (pad, id, body = {}) => vraag(pad, { id, body: Object.assign({ opdracht: ulid() }, body) });
const regels = (id, soort) => db.q('SELECT munt, bedrag FROM grootboek WHERE account_id = ? AND soort = ? ORDER BY id', [id, soort]);
const saldo = async (id, munt = 'bank') => (await tegoed.lees(db, id))[munt];
const basis = id => C.PER_ID[id].varianten[0].id;
const koop = (id, stuk, extra = {}) => post('/api/uitrusting/koop', id, Object.assign({ stuk, variant: basis(stuk), winkel: C.PER_ID[stuk].winkels[0] }, extra));

test.before(async () => {
  tdb = await tijdelijkeDb('winkel');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 6 });
  ctx.db = db;
  const app = express();
  winkel(app, ctx);
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(ctx.log));
  await new Promise((ja, nee) => { server = app.listen(POORT, '127.0.0.1', ja).on('error', nee); });
});
test.afterEach(async () => {
  const a = await tegoed.afstem(db);
  assert.ok(a.ok, JSON.stringify(a.verschillen));
  klok = BEGIN;
});
test.after(async () => {
  if (server) await new Promise(r => server.close(r));
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

test('rooster: elke kleurvariant precies één keer per 28 dagen, basiskleur altijd, voor iedereen gelijk', () => {
  const n = rooster.dagNr(BEGIN);
  assert.equal(rooster.datum(n), '2026-12-10');
  assert.equal(rooster.dagNr(Date.UTC(2026, 11, 11, 3, 59)), n, 'voor 05:00 Amsterdam hoort de nacht nog bij de dag ervoor');
  assert.equal(rooster.dagNr(Date.UTC(2026, 11, 11, 4, 0)), n + 1);
  for (const w of Object.keys(C.WINKELS)) {
    for (const s of C.STUKKEN) {
      if (!s.winkels.includes(w) || !rooster.verkocht(s.id)) continue;
      for (let d = 0; d < 28; d++) assert.ok(rooster.ligtVandaag(w, s.id, s.varianten[0].id, n + d), `${s.id} basis`);
      for (const v of s.varianten.slice(1)) {
        const dagen = [];
        for (let d = 0; d < 56; d++) if (rooster.ligtVandaag(w, s.id, v.id, n + d)) dagen.push(d);
        assert.equal(dagen.length, 2, `${w} ${s.id} ${v.id}`);
        assert.equal(dagen[1] - dagen[0], 28);
        assert.equal(rooster.weer(w, s.id, v.id, n), n + dagen[0]);
      }
    }
    const tel = Array.from({ length: 28 }, (_, d) => rooster.etalage(w, n + d).length);
    assert.ok(Math.max(...tel) - Math.min(...tel) <= 1, `${w}: gelijk verdeeld over de dagen ${tel}`);
  }
  // geen religieuze kleding of symbolen (STIJL.md §1)
  for (const id of ['hoofddoek', 'kruisje']) assert.equal(rooster.verkocht(id), false);
});

test('overzicht: prijs uit de catalogus, vandaag de etalage en de basiskleur, de rest met de dag waarop hij terugkomt', async () => {
  const id = await account({ rang: 0 });
  const r = await vraag('/api/uitrusting', { id });
  assert.equal(r.status, 200);
  const d = r.json;
  assert.equal(d.plaatsen, 2);
  assert.equal(d.dag, '2026-12-10');
  assert.equal(d.wissel, Date.UTC(2026, 11, 11, 4, 0));
  assert.deepEqual(d.kast.aan, {});
  assert.equal(d.fx.eff.buit, 0);
  const lm = d.winkels.find(w => w.id === 'lange-markt');
  assert.deepEqual(lm.munten, ['zwart', 'bank']);
  assert.deepEqual(d.winkels.find(w => w.id === 'lindenstraat').munten, ['bank']);
  const tee = lm.rekken.find(x => x.stuk === 'tee' && x.basis);
  assert.equal(tee.prijs, C.PER_ID.tee.prijs);
  assert.equal(tee.prijs, 20000, 'Gewoon rang 0: € 200');
  const vandaag = new Set(rooster.etalage('lange-markt', rooster.dagNr(BEGIN)).map(x => x.stuk + '|' + x.variant));
  for (const x of lm.rekken.filter(x => !x.basis)) assert.ok(vandaag.has(x.stuk + '|' + x.variant));
  assert.equal(lm.rekken.filter(x => !x.basis).length, vandaag.size);
  for (const [stuk, l] of Object.entries(lm.later)) for (const [v, dag] of l) assert.ok(!vandaag.has(stuk + '|' + v) && dag > d.dag);
  for (const w of d.winkels) assert.ok(!w.rekken.some(x => x.stuk === 'kruisje' || x.stuk === 'hoofddoek'));
  assert.ok(!JSON.stringify(d).includes('"hoofddoek"') || d.verborgen.includes('hoofddoek'));
});

test('garderobe 18 dec: alleen wat getekend is ligt in de winkel; niet getekend is niet te kopen of te dragen; startkleren donker', async () => {
  const id = await account({ rang: 19, bank: 1e10 });
  const d = (await vraag('/api/uitrusting', { id })).json;
  const ligt = new Set(d.winkels.flatMap(w => w.rekken.map(r => r.stuk)));
  for (const s of C.ALLE) if (!s.klaar) assert.ok(!ligt.has(s.id), s.id + ' ligt in de winkel zonder snit');
  for (const x of ligt) assert.ok(C.PER_ID[x] && C.PER_ID[x].klaar, x);
  assert.ok(ligt.size > 100, 'de winkel blijft gevuld: ' + ligt.size);
  // een stuk dat niet (meer) bestaat: niet te kopen of te dragen (18 dec avond: alles getekend, alle vijftien plekken in de kast)
  let r = await post('/api/uitrusting/koop', id, { stuk: 'zomerjurk', variant: 'zwart', winkel: 'schapenstraat' });
  assert.equal(r.status, 400);
  assert.equal(r.json.code, 'ongeldig');
  r = await post('/api/uitrusting/aan', id, { aan: { riem: { id: 'zomerjurk', variant: 'zwart' } } });
  assert.equal(r.json.code, 'ongeldig');
  // startkleren: eenvoudig en donker, in je kast maar niet aan
  const uit = await opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/winkel', nu: klok },
    o => winkel.geefStartkleren(o.c, id, ['tee', 'spijker', 'sneakers', 'zhoodie', 'zomerjurk'], klok));
  const erbij = uit.antwoord || uit;
  assert.deepEqual(erbij, [{ stuk: 'tee', variant: 'zwart' }, { stuk: 'spijker', variant: 'zwart' }, { stuk: 'sneakers', variant: 'zwart' },
    { stuk: 'zhoodie', variant: 'zwart' }], 'een stuk dat niet bestaat komt er niet bij');
  const na = (await vraag('/api/uitrusting', { id })).json;
  assert.deepEqual(na.kast.aan, {}, 'startkleren trek je niet vanzelf aan');
  assert.equal(na.bezit.filter(b => b.betaald === 0).length, 4);
});

test('kopen: idempotent, één boeking in het grootboek, rang, dag van de kleur, munt en dubbel', async () => {
  const id = await account({ rang: 3, bank: 1e8, zwart: 1e6 });
  const b0 = await saldo(id);
  const sleutel = ulid();
  const lijf = { opdracht: sleutel, stuk: 'tee', variant: 'wit', winkel: 'lange-markt' };
  const [a, b, c] = await Promise.all([1, 2, 3].map(() => vraag('/api/uitrusting/koop', { id, body: lijf })));
  for (const x of [a, b, c]) assert.equal(x.status, 200, JSON.stringify(x.json));
  assert.deepEqual(a.json.gekocht, b.json.gekocht);
  assert.equal((await regels(id, 'winkel_koop')).length, 1, 'drie keer dezelfde opdracht, één boeking');
  assert.equal(await saldo(id), b0 - 20000);
  assert.ok(a.json.bezit.some(x => x.stuk === 'tee' && x.variant === 'wit'));
  assert.deepEqual(a.json.kast.aan, {}, 'kopen trekt niet meteen aan');

  // nog een keer met een nieuwe sleutel: dat heb je al
  assert.equal((await koop(id, 'tee')).json.code, 'al_van_jou');
  // boven je rang: passen wel, kopen niet
  const hoog = C.STUKKEN.find(s => s.zeldzaamheid === 'Z' && s.rang > 3 && rooster.verkocht(s.id));
  const r1 = await koop(id, hoog.id);
  assert.equal(r1.status, 403);
  assert.equal(r1.json.code, 'rang_te_laag');
  // zwart alleen op de markt
  const z = C.STUKKEN.find(s => s.winkels.includes('lange-markt') && s.rang <= 3 && s.id !== 'tee' && rooster.verkocht(s.id));
  const zw = await koop(id, z.id, { munt: 'zwart' });
  assert.equal(zw.status, 200, JSON.stringify(zw.json));
  assert.equal(await saldo(id, 'zwart'), 1e6 - z.prijs);
  const sch = C.STUKKEN.find(s => s.winkels[0] === 'schapenstraat' && s.rang <= 3);
  if (sch) assert.equal((await koop(id, sch.id, { munt: 'zwart' })).json.code, 'ongeldig');
  // een kleur die vandaag niet ligt: wanneer wel
  const n = rooster.dagNr(BEGIN);
  const later = C.STUKKEN.filter(s => s.winkels.includes('lange-markt') && s.rang <= 3).flatMap(s => s.varianten.slice(1).map(v => [s, v]))
    .find(([s, v]) => !rooster.ligtVandaag('lange-markt', s.id, v.id, n));
  const r2 = await post('/api/uitrusting/koop', id, { stuk: later[0].id, variant: later[1].id, winkel: 'lange-markt' });
  assert.equal(r2.json.code, 'niet_vandaag');
  assert.equal(r2.json.weer, rooster.datum(rooster.weer('lange-markt', later[0].id, later[1].id, n)));
  // een tweede kleur van een stuk dat je hebt kost max(€ 50, 10%)
  const v2 = rooster.etalage('lange-markt', n).find(x => C.PER_ID[x.stuk].rang <= 3 && x.stuk !== 'tee');
  await koop(id, v2.stuk);
  const voor = await saldo(id);
  const r3 = await post('/api/uitrusting/koop', id, { stuk: v2.stuk, variant: v2.variant, winkel: 'lange-markt' });
  assert.equal(r3.status, 200, JSON.stringify(r3.json));
  assert.equal(voor - await saldo(id), C.PER_ID[v2.stuk].variantPrijs);
  assert.ok(C.PER_ID[v2.stuk].variantPrijs >= 5000);
  // Legendarisch verdien je
  assert.equal((await post('/api/uitrusting/koop', id, { stuk: 'iced', variant: 'zilver', winkel: 'lindenstraat' })).json.code, 'verdienen');
  // te weinig geld
  const arm = await account({ rang: 0, bank: 100 });
  assert.equal((await koop(arm, 'tee')).json.code, 'te_weinig');
});

test('aantrekken: alleen wat je hebt; leden en gratis spelers met dezelfde kast krijgen precies hetzelfde effect', async () => {

  const ids = [];
  for (const tier of ['gratis', 'vip', 'hr']) {
    const id = await account({ tier, rang: 2 });
    for (const s of ['tee', 'pet', 'mondkap']) assert.equal((await koop(id, s)).status, 200);
    ids.push(id);
  }
  const aan = { bovenlijf: { id: 'tee', variant: basis('tee') }, hoofd: { id: 'pet', variant: basis('pet') }, gezicht: { id: 'mondkap', variant: basis('mondkap') } };
  const fx = [];
  for (const id of ids) {
    const r = await post('/api/uitrusting/aan', id, { aan });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.deepEqual(r.json.kast.aan, aan);
    fx.push(JSON.stringify(r.json.fx) + JSON.stringify(r.json.past));
    const k = await winkel.kastVoorKlus(db, id, klok + 2 * MIN, 'kraak');
    fx.push(JSON.stringify(k.eff));
  }
  assert.equal(fx[0], fx[2]); assert.equal(fx[0], fx[4]);
  assert.equal(fx[1], fx[3]); assert.equal(fx[1], fx[5]);
  assert.deepEqual(JSON.parse(fx[1]), C.fx(aan, 'kraak').eff);
  // iets wat je niet hebt, of op de verkeerde plek
  assert.equal((await post('/api/uitrusting/aan', ids[0], { aan: { jas: { id: 'bomber', variant: 'zwart' } } })).status >= 400, true);
  assert.equal((await post('/api/uitrusting/aan', ids[0], { aan: { broek: { id: 'tee', variant: basis('tee') } } })).json.code, 'ongeldig');
  assert.equal((await post('/api/uitrusting/aan', ids[0], { aan: { hoofd: { id: 'muts', variant: basis('muts') } } })).json.code, 'niet_van_jou');
  // in de cel mag je je omkleden: de bajes zegt dat het kan (speeltest eenvoud punt 12)
  await db.q('INSERT INTO justitie (account_id, cel_tot, bijgewerkt_op) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE cel_tot = VALUES(cel_tot)', [ids[1], new Date(klok + 5 * MIN), new Date(klok)]);
  const cel = await post('/api/uitrusting/aan', ids[1], { aan: { hoofd: { id: 'pet', variant: basis('pet') } } });
  assert.equal(cel.status, 200, JSON.stringify(cel.json));
  assert.deepEqual(cel.json.kast.aan, { hoofd: { id: 'pet', variant: basis('pet') } });
});

test('mond, overjas en riem (18 dec avond): in de winkel, kopen, aantrekken, terug in de kast en het effect telt mee', async () => {
  for (const p of ['mond', 'overjas', 'riem']) assert.ok(C.PLEKKEN_KLAAR.includes(p), p + ' in PLEKKEN_KLAAR');
  const id = await account({ rang: 19 });
  const d = (await vraag('/api/uitrusting', { id })).json;
  const ligt = new Set(d.winkels.flatMap(w => w.rekken.map(r => r.stuk)));
  for (const x of ['zilvergrill', 'caban', 'riem']) assert.ok(ligt.has(x), x + ' ligt in de winkel');
  for (const s of ['zilvergrill', 'caban', 'riem', 'col', 'pakjas']) assert.equal((await koop(id, s)).status, 200, s);
  const aan = { mond: { id: 'zilvergrill', variant: basis('zilvergrill') }, overjas: { id: 'caban', variant: basis('caban') },
    riem: { id: 'riem', variant: basis('riem') }, bovenlijf: { id: 'col', variant: basis('col') }, jas: { id: 'pakjas', variant: basis('pakjas') } };
  const r = await post('/api/uitrusting/aan', id, { aan });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.deepEqual(r.json.kast.aan, aan);
  const terug = (await vraag('/api/uitrusting', { id })).json;
  assert.deepEqual(terug.kast.aan, aan, 'teruglezen');
  const f = C.fx(aan, 'kraak');
  for (const x of ['zilvergrill', 'caban', 'riem']) assert.ok(f.telt.includes(x), x + ' telt mee');
  assert.deepEqual(r.json.fx.eff, JSON.parse(JSON.stringify(C.fx(aan).eff)), 'het effect zoals de catalogus het rekent');
  // verkeerde plek: een riem als overjas
  assert.equal((await post('/api/uitrusting/aan', id, { aan: { overjas: { id: 'riem', variant: basis('riem') } } })).json.code, 'ongeldig');
  // uittrekken: zonder overjas
  const zonder = Object.assign({}, aan); delete zonder.overjas;
  assert.deepEqual((await post('/api/uitrusting/aan', id, { aan: zonder })).json.kast.aan, zonder);
});

test('een outfit die minder dan 60 s voor de klusstart is gewisseld, telt niet', async () => {
  const id = await account({ rang: 2 });
  for (const s of ['tee', 'hemd', 'pet']) await koop(id, s);
  const A = { bovenlijf: { id: 'tee', variant: basis('tee') } };
  const B = { bovenlijf: { id: 'hemd', variant: basis('hemd') } };
  const Cc = { bovenlijf: { id: 'hemd', variant: basis('hemd') }, hoofd: { id: 'pet', variant: basis('pet') } };
  await post('/api/uitrusting/aan', id, { aan: A });
  let k = await winkel.kastVoorKlus(db, id, klok + 59 * S, 'straat');
  assert.equal(k.telt, false);
  assert.deepEqual(k.aan, {}, 'net aangetrokken: nog wat je daarvoor had (niets)');
  k = await winkel.kastVoorKlus(db, id, klok + 60 * S, 'straat');
  assert.equal(k.telt, true);
  assert.deepEqual(k.aan, A);
  // na 2 minuten naar B, en 30 s later naar C: A blijft tellen tot C 60 s aan is
  klok += 2 * MIN;
  await post('/api/uitrusting/aan', id, { aan: B });
  klok += 30 * S;
  await post('/api/uitrusting/aan', id, { aan: Cc });
  k = await winkel.kastVoorKlus(db, id, klok + 59 * S, 'straat');
  assert.deepEqual(k.aan, A);
  assert.deepEqual(k.eff, C.fx(A, 'straat').eff);
  k = await winkel.kastVoorKlus(db, id, klok + 60 * S, 'straat');
  assert.deepEqual(k.aan, Cc);
  // het overzicht zegt vanaf wanneer het meetelt
  const r = await vraag('/api/uitrusting', { id });
  assert.equal(r.json.kast.teltVanaf, klok + 60 * S);
  assert.deepEqual(r.json.kast.telt, A);
  // tijdens een klus kun je niet wisselen
  await db.q(`INSERT INTO klus_ticket (id, account_id, soort, ref, bron, zaad, start_op, status) VALUES (?, ?, 'klus', 'x', 'klik', 1, ?, 'open')`, [ulid(), id, new Date(klok)]);
  const w = await post('/api/uitrusting/aan', id, { aan: A });
  assert.equal(w.json.code, 'bezig');
  // hetzelfde aanhouden mag wel (geen wissel)
  assert.equal((await post('/api/uitrusting/aan', id, { aan: Cc })).status, 200);
});

test('outfits: 2 / 4 / 6 plaatsen, in één tik wisselen, boven het aantal blijft te dragen', async () => {
  const gratis = await account({ tier: 'gratis', rang: 2 });
  const hr = await account({ tier: 'hr', rang: 2 });
  for (const id of [gratis, hr]) for (const s of ['tee', 'hemd', 'pet']) await koop(id, s);
  assert.equal(LID.van('outfits', 'gratis'), 2);
  const A = { bovenlijf: { id: 'tee', variant: basis('tee') }, hoofd: { id: 'pet', variant: basis('pet') } };
  const B = { bovenlijf: { id: 'hemd', variant: basis('hemd') } };
  await post('/api/uitrusting/aan', gratis, { aan: A });
  let r = await post('/api/uitrusting/outfit', gratis, { plaats: 0, naam: 'Kraak' });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  await post('/api/uitrusting/aan', gratis, { aan: B });
  r = await post('/api/uitrusting/outfit', gratis, { plaats: 1, naam: 'Straat' });
  assert.equal(r.json.outfits.length, 2);
  assert.equal((await post('/api/uitrusting/outfit', gratis, { plaats: 2, naam: 'Derde' })).json.code, 'plaatsen');
  assert.equal((await post('/api/uitrusting/outfit', gratis, { plaats: 1, naam: '' })).json.code, 'naam');
  r = await post('/api/uitrusting/draag', gratis, { plaats: 0 });
  assert.equal(r.status, 200);
  assert.deepEqual(r.json.kast.aan, A);
  assert.equal(r.json.gedragen.naam, 'Kraak');
  // High roller: 6
  for (let i = 0; i < 6; i++) assert.equal((await post('/api/uitrusting/outfit', hr, { plaats: i, naam: 'Outfit ' + (i + 1) })).status, 200);
  assert.equal((await post('/api/uitrusting/outfit', hr, { plaats: 6, naam: 'Zeven' })).json.code, 'plaatsen');
  // lidmaatschap voorbij: de outfits blijven, de bovenste staan op slot maar zijn te dragen (D52)
  await db.q('UPDATE lid_periode SET ingetrokken_op = ? WHERE account_id = ?', [new Date(klok), hr]);
  r = await vraag('/api/uitrusting', { id: hr });
  assert.equal(r.json.outfits.length, 6);
  assert.deepEqual(r.json.outfits.map(o => o.opSlot), [false, false, true, true, true, true]);
  assert.equal((await post('/api/uitrusting/draag', hr, { plaats: 5 })).status, 200);
  assert.equal((await post('/api/uitrusting/outfit', hr, { plaats: 5, naam: 'Nieuw' })).json.code, 'plaatsen');
});

test('uiterlijk los van effect: toon verandert het beeld, niet het effect', async () => {
  const id = await account({ rang: 2 });
  for (const s of ['tee', 'hemd', 'pet']) await koop(id, s);
  const A = { bovenlijf: { id: 'tee', variant: basis('tee') }, hoofd: { id: 'pet', variant: basis('pet') } };
  const r0 = await post('/api/uitrusting/aan', id, { aan: A });
  const r = await post('/api/uitrusting/toon', id, { toon: { bovenlijf: { id: 'hemd', variant: basis('hemd') }, hoofd: false } });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.deepEqual(r.json.fx, r0.json.fx);
  assert.equal(r.json.kast.toon.hoofd, false);
  assert.equal((await post('/api/uitrusting/toon', id, { toon: { bovenlijf: false } })).json.code, 'ongeldig', 'bovenlijf kun je niet verbergen');
});

test('terugverkopen: binnen 15 minuten zonder klus 100%, anders 25% (wit); wat je draagt verkoop je niet', async () => {
  const id = await account({ rang: 2, bank: 1e7 });
  for (const s of ['tee', 'hemd', 'pet']) await koop(id, s);
  const b0 = await saldo(id);
  let r = await post('/api/uitrusting/verkoop', id, { stuk: 'tee', variant: basis('tee') });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.deepEqual(r.json.verkocht, { stuk: 'tee', variant: basis('tee'), terug: 20000, vol: true, munt: 'bank' });
  assert.equal(await saldo(id), b0 + 20000);
  // gedragen en een klus gedaan: 25%
  await post('/api/uitrusting/aan', id, { aan: { bovenlijf: { id: 'hemd', variant: basis('hemd') } } });
  await db.q(`INSERT INTO klus_ticket (id, account_id, soort, ref, bron, zaad, start_op, status) VALUES (?, ?, 'klus', 'x', 'klik', 1, ?, 'klaar')`, [ulid(), id, new Date(klok + S)]);
  assert.equal((await post('/api/uitrusting/verkoop', id, { stuk: 'hemd', variant: basis('hemd') })).json.code, 'aan');
  await post('/api/uitrusting/aan', id, { aan: {} });
  r = await post('/api/uitrusting/verkoop', id, { stuk: 'hemd', variant: basis('hemd') });
  assert.equal(r.json.verkocht.terug, Math.floor(C.PER_ID.hemd.prijs * 0.25));
  // na 15 minuten: 25%
  klok += 16 * MIN;
  r = await post('/api/uitrusting/verkoop', id, { stuk: 'pet', variant: basis('pet') });
  assert.equal(r.json.verkocht.terug, Math.floor(C.PER_ID.pet.prijs * 0.25));
  const gb = await regels(id, 'winkel_verkoop');
  assert.equal(gb.length, 3);
  assert.ok(gb.every(x => x.munt === 'bank'));
});

test('witwaslek dicht (M2-25): met zwart gekocht en binnen 15 minuten terug is zwart terug, nooit wit', async () => {
  const id = await account({ rang: 3, bank: 1e8, zwart: 1e7 });
  const z = C.STUKKEN.find(s => s.winkels.includes('lange-markt') && s.rang <= 3 && rooster.verkocht(s.id));
  const k = await koop(id, z.id, { munt: 'zwart' });
  assert.equal(k.status, 200, JSON.stringify(k.json));
  const zwart0 = await saldo(id, 'zwart'), bank0 = await saldo(id);
  const r = await post('/api/uitrusting/verkoop', id, { stuk: z.id, variant: k.json.gekocht.variant });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.verkocht.vol, true);
  assert.equal(r.json.verkocht.munt, 'zwart');
  assert.equal(await saldo(id, 'zwart'), zwart0 + z.prijs);
  assert.equal(await saldo(id), bank0, 'geen wit erbij');
  const gb = (await regels(id, 'winkel_verkoop')).slice(-1)[0];
  assert.equal(gb.munt, 'zwart');
});
