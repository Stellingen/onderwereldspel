'use strict';
// Misbruikronde (A2-9, 12 dec): wat een speler die vals wil spelen kon, en wat nu dicht is. Een echte server
// (server/index.js) op poort 3390 met een eigen tijdelijke database (ow_misbruik_...), met de nep-klok (OW_TEST_KLOK).
// Zie docs/revamp/bouw/misbruikronde.md voor de lijst.
//   1. POST /api/spel/bewaar laat het personage zoals de server het zette: geen gratis kapper, kliniek of tatoeëerder
//   2. een verlopen lidmaatschap (alleen de kopie accounts.tier staat nog) geeft geen voordeel bij werk en doelen
//   3. woekeraar: wat de knokploeg niet vindt, blijft staan (zocht ook bank en spaarrekening); bank te laat: de bank haalt
//      het van de rekening en verkoopt het onderpand; zaken verkopen kan niet zolang de lening loopt
//   4. account verwijderen: uit de familie (stoel terug naar de computerbaas), geen openbaar profiel meer
//   5. rem op de API (300 per minuut per sessie) en op opslaan (30 per minuut), op een server zonder testmodus

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const M = require('../../server/db/migreer');
const { tijdelijkeDb, dbEnv, geheimenEnv, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const { startServer } = require('../hulp/server');
const { maakDb } = require('../../server/db/pool');
const opdracht = require('../../server/lib/opdracht');
const tegoed = require('../../server/lib/tegoed');
const Persoon = require('../../gedeeld/persoon/persoon');
const SCHEMA = require('../../gedeeld/stand-schema');
const RANGEN = require('../../gedeeld/regels/rangen').RANGEN;
const LID = require('../../gedeeld/regels/lid');
const E = require('../../gedeeld/regels/eenheden');
const profiel = require('../../server/routes/profiel');

const POORT = 3390;
const DAG = 864e5;
const T = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => T[b & 31]).join('');
const WW = 'Kwartel-Vijver-' + crypto.randomBytes(4).toString('hex') + '!9';

let tdb, db, srv, URL;

async function start(env) {
  srv = await startServer({ poort: POORT, env: Object.assign({ NODE_ENV: 'test', OW_DEV: '0', OW_BETAAL: 'uit' }, env, dbEnv(tdb.naam), geheimenEnv()) });
  URL = srv.url;
  assert.ok(!srv.gestopt(), 'server start niet:\n' + srv.uitvoer().slice(-2000));
}

test.before(async () => {
  tdb = await tijdelijkeDb('misbruik');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 4 });
  await start({ OW_TEST: '1', OW_TEST_KLOK: '1' });
}, { timeout: 120000 });
test.after(async () => {
  if (srv) await srv.stop();
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

const KOP = () => ({ 'content-type': 'application/json', origin: URL, 'x-ow': '1', 'sec-fetch-site': 'same-origin' });
async function vraag(pad, { cookie, body, kop } = {}) {
  const headers = Object.assign(KOP(), kop || {});
  if (cookie) headers.cookie = cookie;
  const r = await fetch(URL + pad, { method: body === undefined ? 'GET' : 'POST', headers,
    body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)) });
  const t = await r.text();
  let json = null;
  try { json = JSON.parse(t); } catch (e) { json = null; }
  return { status: r.status, json, tekst: t.slice(0, 500) };
}
async function nieuw() {
  const naam = 'mb' + crypto.randomBytes(5).toString('hex');
  const r = await fetch(URL + '/api/registreer', { method: 'POST', headers: KOP(), body: JSON.stringify({ naam, ww: WW, maand: 3, jaar: 1990 }) });
  assert.equal(r.status, 201, await r.text());
  const cookie = r.headers.getSetCookie().map(c => c.split(';')[0]).filter(c => c.startsWith('ow=')).join('; ');
  const id = Number((await db.q('SELECT id FROM accounts WHERE naam = ?', [naam]))[0].id);
  return {
    id, naam, cookie,
    get: pad => vraag(pad, { cookie }),
    post: (pad, b = {}) => vraag(pad, { cookie, body: Object.assign({ opdracht: ulid() }, b) })
  };
}
const nu = async () => (await vraag('/api/test/klok')).json.nu;
const verder = ms => vraag('/api/test/klok', { body: { verschuif_ms: ms } });
async function boek(id, munt, bedrag) {
  return opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/misbruik', nu: await nu() }, o => o.boek(munt, bedrag, 'correctie'));
}
async function rang(id, r) {
  const t = await tegoed.lees(db, id);
  if (RANGEN[r].xp > t.xp) await boek(id, 'xp', RANGEN[r].xp - t.xp);
}

// ---------------------------------------------------------------- 1. personage via bewaren

test('1. POST /api/spel/bewaar: het personage blijft zoals de server het zette (geen gratis kapper na 24 uur)', async () => {
  const a = await nieuw();
  const p1 = Persoon.willekeurig(11);
  const m = await a.post('/api/profiel/persoon', { persoon: p1, straatnaam: 'Kees ' + a.naam.slice(2, 7) });
  assert.equal(m.status, 200, m.tekst);
  await db.q('UPDATE accounts SET gemaakt_op = gemaakt_op - INTERVAL 3 DAY WHERE id = ?', [a.id]);
  const op = await a.get('/api/spel/opstart');
  assert.equal(op.status, 200, op.tekst);
  const o = op.json;
  const oud = o.stand.profiel.char;
  // een ander kapsel en gezicht met dezelfde naam en achtergrond: bij de maker kost dat geld (402)
  const ander = JSON.parse(JSON.stringify(Persoon.willekeurig(99)));
  for (const k of Object.keys(oud)) if (!(k in ander)) ander[k] = oud[k];
  ander.naam = oud.naam; ander.achtergrond = oud.achtergrond;
  assert.ok(Persoon.controle(ander).ok);
  assert.ok(profiel.betaaldVerschil(oud, ander), 'het verschil kost geld');
  assert.equal((await a.post('/api/profiel/persoon', { persoon: ander })).status, 402);
  const st = JSON.parse(JSON.stringify(o.stand));
  st.profiel.char = ander;
  const r = await a.post('/api/spel/bewaar', { rev_basis: o.rev, stand: st });
  assert.deepEqual([r.status, r.json.code], [422, 'persoon'], 'via bewaren ging het eerst gratis');
  // dezelfde stand met hetzelfde personage en een andere instelling: gewoon bewaard
  const goed = JSON.parse(JSON.stringify(o.stand));
  goed.inst = Object.assign({}, goed.inst, { zuinig: !(goed.inst && goed.inst.zuinig) });
  assert.ok(SCHEMA.controleer(goed, JSON.stringify(goed)).ok);
  const g = await a.post('/api/spel/bewaar', { rev_basis: o.rev, stand: goed });
  assert.equal(g.status, 200, g.tekst);
  const [rij] = await db.q('SELECT stand FROM spelstand WHERE account_id = ?', [a.id]);
  assert.deepEqual(JSON.parse(rij.stand).profiel.char, oud);
});

// ---------------------------------------------------------------- 2. verlopen lidmaatschap

test('2. een verlopen lidmaatschap (alleen de kopie in accounts staat nog op High roller) geeft geen voordeel meer', async () => {
  const a = await nieuw();
  // de kopie zegt High roller tot morgen, maar er is geen lopende periode (afgelopen of ingetrokken; de taak liep nog niet)
  await db.q('UPDATE accounts SET tier = 2, tier_tot = ? WHERE id = ?', [new Date((await nu()) + DAG), a.id]);
  const w = await a.get('/api/klusje');
  assert.equal(w.status, 200, w.tekst);
  assert.equal(w.json.plekken, LID.baantjes.gratis, 'werk: één plek, niet twee');
  const d = await a.get('/api/doelen');
  assert.equal(d.status, 200, d.tekst);
  assert.equal(d.json.ruil.max, LID.dagdoelenRuilen.gratis, 'dagdoelen ruilen: zoals gratis');
  const u = await a.post('/api/uitrusting/outfit', { plaats: LID.outfits.gratis, naam: 'Extra' });
  assert.deepEqual([u.status, u.json.code], [403, 'plaatsen'], 'een outfitplaats boven die van gratis: ' + u.tekst);
});

// ---------------------------------------------------------------- 3. woekeraar en bank

test('3a. woekeraar: wat de knokploeg niet vindt, blijft staan; ook de bank en de spaarrekening tellen mee', async () => {
  const a = await nieuw();
  await rang(a.id, 4);
  const t0 = await tegoed.lees(db, a.id);
  if (t0.zwart) await boek(a.id, 'zwart', -t0.zwart);
  const l = await a.post('/api/bank/lening', { soort: 'woeker', bedrag: 1000000 });
  assert.equal(l.status, 200, l.tekst);
  // het geleende geld weg (op de bank gezet, wit), zak leeg: vroeger schold de knokploeg de rest dan kwijt
  await boek(a.id, 'zwart', -1000000);
  await boek(a.id, 'bank', 300000);
  await verder(7 * DAG);
  await verder(60e3);
  const b = await a.get('/api/bank');
  const k = b.json.gebeurd.find(x => x.wat === 'knokploeg');
  assert.ok(k, JSON.stringify(b.json.gebeurd));
  assert.equal(k.geind, 300000, 'de bank telt mee');
  assert.equal((await tegoed.lees(db, a.id)).bank, 0);
  const open = b.json.leningen.find(x => x.soort === 'woeker');
  assert.ok(open && open.open === k.schuld - 300000, JSON.stringify(b.json.leningen));
  assert.equal((await a.post('/api/bank/lening', { soort: 'woeker', bedrag: 1000 })).json.code, 'lening_open');
  // later verdiend geld haalt de knokploeg bij het volgende bezoek, zonder nieuwe klappen
  await boek(a.id, 'zwart', open.open + 500);
  const na = await a.get('/api/bank');
  assert.ok(na.json.gebeurd.some(x => x.wat === 'knokploeg' && x.geind === open.open), JSON.stringify(na.json.gebeurd));
  assert.equal((await tegoed.lees(db, a.id)).zwart, 500);
  assert.equal(na.json.leningen.find(x => x.soort === 'woeker').open, 0);
  assert.equal((await a.post('/api/bank/lening', { soort: 'woeker', bedrag: 1000 })).json.code, 'geblokkeerd');
  assert.deepEqual((await tegoed.afstem(db, a.id)).verschillen, []);
});

test('3b. bank te laat: de bank haalt het van je rekening en verkoopt je onderpand; met een lening verkoop je geen zaak', async () => {
  const a = await nieuw();
  await rang(a.id, 11);
  await boek(a.id, 'bank', 2e9);
  const zaak = require('../../gedeeld/data/zaken').ZAKEN.find(z => z.rang <= 11 && z.prijs <= 2e9);
  const k = await a.post('/api/bezit/zaak/koop', { zaak: zaak.id });
  assert.equal(k.status, 200, k.tekst);
  const max = (await a.get('/api/bank')).json.lenen.bank.max;
  assert.ok(max > 0);
  const l = await a.post('/api/bank/lening', { soort: 'bank', bedrag: max });
  assert.equal(l.status, 200, l.tekst);
  // zolang de lening loopt, is de zaak onderpand
  assert.equal((await a.post('/api/bezit/zaak/verkoop', { zaak: zaak.id })).json.code, 'onderpand');
  // alles van de bank weg (op de markt, aan kleren, wat dan ook), en dan niet aflossen
  const t = await tegoed.lees(db, a.id);
  await boek(a.id, 'bank', -t.bank);
  for (let i = 0; i < 2; i++) await verder(7 * DAG);
  await verder(3 * DAG + 60e3);
  const b = await a.get('/api/bank');
  const v = b.json.gebeurd.find(x => x.wat === 'onderpand');
  assert.ok(v, JSON.stringify(b.json.gebeurd));
  assert.equal(v.verkocht[0].ref, zaak.id);
  assert.equal((await db.q("SELECT COUNT(*) AS n FROM bezit WHERE account_id = ? AND soort = 'zaak'", [a.id]))[0].n, 0);
  const lening = b.json.leningen.find(x => x.soort === 'bank');
  const geind = b.json.gebeurd.find(x => x.wat === 'geind');
  assert.ok(geind && geind.geind > 0);
  // de zaak bracht 80% van zijn verkoopwaarde op; wat de schuld niet nodig had, staat op de bank
  if (!lening) assert.ok((await tegoed.lees(db, a.id)).bank >= 0);
  assert.deepEqual((await tegoed.afstem(db, a.id)).verschillen, []);
});

// ---------------------------------------------------------------- 4. account verwijderen

test('4. account verwijderen: uit de familie, de stoel terug naar de computerbaas, geen openbaar profiel', async () => {
  const a = await nieuw();
  const p = await a.post('/api/profiel/persoon', { persoon: Persoon.willekeurig(5), straatnaam: 'Weg ' + a.naam.slice(2, 7) });
  assert.equal(p.status, 200, p.tekst);
  const [f] = await db.q('SELECT id FROM familie ORDER BY nr LIMIT 1');
  await db.q('INSERT INTO familie_lid (account_id, familie_id, eer, sinds, actief_op) VALUES (?, ?, 500, NOW(), NOW())', [a.id, f.id]);
  await db.q("UPDATE fam_stoel SET account_id = ?, sinds = NOW() WHERE familie_id = ? AND stoel = 'baas'", [a.id, f.id]);
  const sn = encodeURIComponent(p.json.straatnaam);
  assert.equal((await a.get('/api/profiel/' + sn)).status, 200);
  const r = await fetch(URL + '/account/verwijderen', { method: 'POST', redirect: 'manual',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: URL, 'sec-fetch-site': 'same-origin', cookie: a.cookie },
    body: new URLSearchParams({ doe: 'verwijderen', bevestig: WW }).toString() });
  assert.equal(r.status, 200, await r.text());
  assert.equal((await db.q('SELECT status FROM accounts WHERE id = ?', [a.id]))[0].status, 'verwijderd');
  assert.equal((await db.q('SELECT COUNT(*) AS n FROM familie_lid WHERE account_id = ?', [a.id]))[0].n, 0);
  assert.equal((await db.q("SELECT account_id FROM fam_stoel WHERE familie_id = ? AND stoel = 'baas'", [f.id]))[0].account_id, null);
  const b = await nieuw();
  assert.equal((await b.get('/api/profiel/' + sn)).status, 404);
});

// ---------------------------------------------------------------- 5. remmen (server zonder testmodus)

test('5. rem op de API: 300 per minuut per sessie; opslaan 30 per minuut', { timeout: 120000 }, async () => {
  await srv.stop();
  await start({});
  const a = await nieuw();
  const o = (await a.get('/api/spel/opstart')).json;
  let rev = o.rev, bewaard = 0, rem = null;
  for (let i = 0; i < 31; i++) {
    const r = await a.post('/api/spel/bewaar', { rev_basis: rev, stand: o.stand });
    if (r.status === 200) { rev = r.json.rev; bewaard++; } else { rem = r; break; }
  }
  assert.equal(bewaard, 30);
  assert.deepEqual([rem.status, rem.json.code], [429, 'rem']);
  const uit = [];
  for (let i = 0; i < 300; i += 25) uit.push(...await Promise.all(Array.from({ length: 25 }, () => a.get('/api/ik'))));
  const te = uit.filter(r => r.status === 429).length;
  assert.ok(te > 0, 'na 300 verzoeken in een minuut komt 429');
  const r = await a.get('/api/ik');
  assert.equal(r.status, 429);
  assert.equal(r.json.code, 'rem');
  // een andere speler heeft er geen last van
  const b = await nieuw();
  assert.equal((await b.get('/api/ik')).status, 200);
});
