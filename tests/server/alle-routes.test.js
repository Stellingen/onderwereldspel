'use strict';
// Alle schrijfroutes onder /api (integrator ronde 2, 12 dec). De test vindt zelf elke route (elk bestand in server/routes/
// meldt zich aan bij een nep-app) en controleert per route, tegen een echte server (server/index.js op een vrije poort tussen
// 5600 en 5699, eigen tijdelijke database):
//   1. zonder sessie 401;
//   2. met sessie maar zonder CSRF-kop (X-OW) 403 `csrf`;
//   3. een onbekend veld in het lijf: 400 (lib/velden.js), de route neemt niets aan wat hij niet kent;
//   4. hetzelfde verzoek twee keer (zelfde opdrachtsleutel) boekt hooguit één keer in het grootboek; voor de routes met een
//      voorbeeldlijf moet de eerste keer ook echt boeken, en twee tegelijk boeken ook maar één keer;
//   5. een ander account is niet te raken: met het ticket, het id of de naam van account B in het lijf verandert er niets
//      aan B (grootboek, tegoed en zijn open ticket).
// En statisch: alleen server/lib/boek.js schrijft saldi in `tegoed` en regels in `grootboek` (alles via opdracht.voer).
// Routes die (nog) niet aan 3 voldoen en van een bouwer zijn die nu nog werkt, staan in LOPEND: daar is 3 een todo met de
// eigenaar; de rest van de controles geldt wel.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const crypto = require('node:crypto');
const M = require('../../server/db/migreer');
const { tijdelijkeDb, dbEnv, geheimenEnv } = require('../hulp/omgeving');
const { startServer } = require('../hulp/server');
const { geefLid } = require('../hulp/lid');
const { maakDb } = require('../../server/db/pool');
const { SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');
const opdracht = require('../../server/lib/opdracht');

const ROOT = path.join(__dirname, '..', '..');
const ROUTES = path.join(ROOT, 'server', 'routes');
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

// ---------------------------------------------------------------- routes vinden
function vindRoutes() {
  const uit = [];
  for (const f of fs.readdirSync(ROUTES).filter(n => n.endsWith('.js') && !n.startsWith('_')).sort()) {
    const mod = require(path.join(ROUTES, f));
    const app = { use() {}, set() {}, param() {} };
    for (const m of ['get', 'post', 'put', 'patch', 'delete', 'all']) {
      app[m] = (p, ...h) => { if (typeof p === 'string' && h.length) uit.push({ bestand: f, methode: m.toUpperCase(), pad: p }); };
    }
    const ctx = { config: { test: true, productie: false, geheimen: {}, siteUrls: [] }, db: null, betaal: {},
      log: { info() {}, fout() {}, waarschuw() {}, debug() {} } };
    mod(app, ctx);
  }
  return uit.filter(r => r.pad.startsWith('/api/') && r.methode !== 'GET');
}

// Wat geen gewone spelroute is (met sessie `spel`, apparaat en CSRF), met de reden.
const OPENBAAR = {                                        // zonder account; CSRF geldt wel
  '/api/registreer': 'een account maken', '/api/inloggen': 'inloggen', '/api/herstel': 'wachtwoord herstellen met de code',
  '/api/uitloggen': 'uitloggen kan altijd (zonder sessie: niets te doen)', '/api/contact': 'contactformulier, ook zonder account'
};
const BEARER = {                                           // de oude verhaalcode (bevroren): alleen Bearer, CSRF speelt niet
  '/api/state': 'verhaal', '/api/flag': 'verhaal', '/api/redeem': 'verhaal'
};
const WEBHOOK = /^\/api\/betaal\/webhook\//;               // de betaalprovider tekent zelf
const BEHEER = /^\/api\/beheer\/(?!inloggen$)/;              // beheersessie (lib/beheer), geen spelsessie
OPENBAAR['/api/beheer/inloggen'] = 'inloggen als beheerder (eigen sessie)';
// bouwers die nu nog werken: controle 3 staat open tot zij hem afmaken (overleg/klikspel-server.md, 12 dec integrator ronde 2)
const LOPEND = {
  'autos.js': 'carjacken en vluchten (server/routes/autos.js)',
  'casino.js': 'eindronde casino (server/routes/casino.js)'
};
// eigen validatie die een onbekend veld al weigert (niet via lib/velden.js) of geen lijf heeft
const ZONDER_LIJF = new Set(['/api/spel/claim', '/api/verhaal/sleutel']);

// Voorbeeldlijven die met een rijk account echt boeken (controle 4 eist dan een boeking bij de eerste keer).
const VOORBEELD = {
  '/api/bank/stort': { bedrag: 10000 },
  '/api/bank/haal': { bedrag: 5000 },
  '/api/bank/kluis/koop': {},
  '/api/training/opkikker': { soort: 'koffie' },
  '/api/training/start': { vaardigheid: 'kracht' }
};
// andere lijven voor routes die anders niets te doen hebben (boeken mag, hoeft niet)
const LIJF = {
  '/api/klus/start': { klus: 'zakkenrollen', bron: 'klik' },
  '/api/bank/kluis': { richting: 'in', bedrag: 1000 },
  '/api/klusje/start': { baantje: 'b01', uren: 1 },
  '/api/justitie/onderduiken': { minuten: 15 },
  '/api/justitie/borg': { rekening: 'bank' },
  '/api/witwas': { route: 'kees', bedrag: 100000 },
  '/api/dealen/inkoop': { product: 'wiet', aantal: 1 },
  '/api/doelen/focus': { focus: 'geld' }
};

// ---------------------------------------------------------------- omgeving
let tdb, db, srv, URL;
const koekje = new Map();
const vrij = p => new Promise(r => { const s = net.connect({ port: p, host: '127.0.0.1' }); s.once('connect', () => { s.destroy(); r(false); }); s.once('error', () => r(true)); });
async function vrijePoort() {
  const begin = 5600 + crypto.randomInt(0, 80);
  for (let i = 0; i < 100; i++) { const p = 5600 + ((begin - 5600 + i) % 100); if (await vrij(p)) return p; }
  throw new Error('geen vrije poort tussen 5600 en 5699');
}

let nr = 0;
async function account() {
  nr++;
  const naam = `ar_${nr}_${crypto.randomBytes(3).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren: '2000-03-01', voorwaarden_versie: 1, tier: 0, gemaakt_op: new Date(Date.now() - 30 * 864e5), gezien_op: new Date() }]);
  const id = r.insertId;
  await geefLid(db, id, 0);
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  await db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [sid, id]);
  await db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
  koekje.set(id, 'ow=' + token);
  // rijk en hoog genoeg voor bijna alles: XP voor rang 12, zwart en bank
  await opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/alle-routes', nu: Date.now() }, async o => {
    await o.boek('xp', 200000, 'start');
    await o.boek('zwart', 500000000, 'start');
    await o.boek('bank', 500000000, 'start');
  });
  return { id, naam };
}

const echtPad = p => p.replace(/:[a-z_]+/gi, 'x');
async function post(pad, { id, lijf, csrf = true } = {}) {
  const headers = {};
  if (id) headers.cookie = koekje.get(id);
  if (csrf) { headers.origin = URL; headers['x-ow'] = '1'; }
  if (lijf !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(URL + echtPad(pad), { method: 'POST', headers, body: lijf === undefined ? undefined : JSON.stringify(lijf), redirect: 'manual' });
  const t = await r.text();
  let json = null;
  try { json = t ? JSON.parse(t) : null; } catch (e) { /* html */ }
  return { status: r.status, json, tekst: t.slice(0, 300) };
}
// verzoeken in stukjes van n tegelijk (de controles per route hangen niet van elkaar af)
async function inStukken(lijst, n, fn) {
  for (let i = 0; i < lijst.length; i += n) await Promise.all(lijst.slice(i, i + n).map(fn));
}
const boekingen = async id => Number((await db.q('SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ?', [id]))[0].n);
const saldi = async id => (await db.q('SELECT bank, zwart, kluis, xp FROM tegoed WHERE account_id = ?', [id]))[0];

const ALLE = vindRoutes();
const SPEL = ALLE.filter(r => !OPENBAAR[r.pad] && !BEARER[r.pad] && !WEBHOOK.test(r.pad) && !BEHEER.test(r.pad) && r.pad !== '/api/test/klok');

// In het harnas (scripts/test.js of een eigen laagrunner) is er al een testserver met zijn database (OW_TEST_URL en
// OW_TEST_DB_NAAM); los gedraaid start de test zelf een server op een vrije poort tussen 5600 en 5699 met een eigen database.
test.before(async () => {
  if (process.env.OW_TEST_URL && process.env.OW_TEST_DB_NAAM) {
    URL = process.env.OW_TEST_URL;
    db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, naam: DB_NAAM }, null, { connectionLimit: 4 });
    return;
  }
  tdb = await tijdelijkeDb('int2_routes');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 4 });
  const poort = await vrijePoort();
  srv = await startServer({ poort, env: Object.assign({ NODE_ENV: 'test', OW_TEST: '1', OW_DEV: '0', OW_BETAAL: 'nep' }, dbEnv(tdb.naam), geheimenEnv()) });
  URL = srv.url;
  assert.ok(!srv.gestopt(), 'server start niet:\n' + srv.uitvoer().slice(-2000));
}, { timeout: 120000 });
test.after(async () => {
  if (srv) await srv.stop();
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

test('de test vindt alle schrijfroutes en kent voor elke route die geen spelroute is de reden', () => {
  assert.ok(ALLE.length >= 120, `maar ${ALLE.length} routes gevonden`);
  assert.ok(SPEL.length >= 100, `maar ${SPEL.length} spelroutes`);
  for (const r of ALLE) assert.ok(['POST'].includes(r.methode), `${r.methode} ${r.pad}: alleen POST verandert iets`);
  for (const p of Object.keys(OPENBAAR).concat(Object.keys(BEARER))) assert.ok(ALLE.some(r => r.pad === p), `${p} bestaat niet meer`);
});

test('statisch: alleen lib/boek.js schrijft saldi en grootboekregels (de rest gaat via opdracht.voer)', () => {
  const fout = [];
  const loop = map => {
    for (const e of fs.readdirSync(map, { withFileTypes: true })) {
      const p = path.join(map, e.name);
      if (e.isDirectory()) { loop(p); continue; }
      if (!e.name.endsWith('.js')) continue;
      const rel = path.relative(ROOT, p).split(path.sep).join('/');
      const s = fs.readFileSync(p, 'utf8');
      if (rel === 'server/lib/boek.js') continue;
      if (/INSERT\s+INTO\s+grootboek\b/i.test(s)) fout.push(`${rel}: schrijft zelf in grootboek`);
      const m = s.match(/UPDATE\s+tegoed\b[^`'"]*SET\s+[^`'"]*\b(bank|zwart|kluis|xp)\s*=/i);
      if (m) fout.push(`${rel}: zet zelf een saldo in tegoed`);
    }
  };
  loop(path.join(ROOT, 'server'));
  // bekend en gemeld (overleg/casino.md, integrator ronde 2): het casino rekent rondes af in eigen tabellen en zet het tegoed
  const bekend = ['server/lib/casino.js: zet zelf een saldo in tegoed'];
  assert.deepEqual(fout.filter(f => !bekend.includes(f)), []);
});

test('zonder sessie 401, zonder CSRF-kop 403, voor elke schrijfroute', { timeout: 180000 }, async () => {
  const a = await account();
  const fouten = [];
  await inStukken(SPEL, 8, async r => {
    const z = await post(r.pad, { lijf: { opdracht: ulid() } });
    if (z.status !== 401) fouten.push(`${r.pad} zonder sessie: ${z.status} ${z.tekst}`);
    const c = await post(r.pad, { id: a.id, lijf: { opdracht: ulid() }, csrf: false });
    if (c.status !== 403 || !c.json || c.json.code !== 'csrf') fouten.push(`${r.pad} zonder CSRF: ${c.status} ${c.tekst}`);
  });
  for (const r of ALLE.filter(x => BEHEER.test(x.pad))) {
    const z = await post(r.pad, { lijf: {} });
    if (z.status !== 401 && z.status !== 403) fouten.push(`${r.pad} (beheer) zonder sessie: ${z.status}`);
    const s = await post(r.pad, { id: a.id, lijf: {} });
    if (s.status < 400) fouten.push(`${r.pad} (beheer) met een spelsessie: ${s.status}`);
  }
  for (const p of Object.keys(OPENBAAR)) {
    const c = await post(p, { lijf: {}, csrf: false });
    if (c.status !== 403) fouten.push(`${p} (openbaar) zonder CSRF: ${c.status}`);
  }
  for (const p of Object.keys(BEARER)) {
    const z = await post(p, { lijf: {} });
    if (z.status !== 401) fouten.push(`${p} (verhaal) zonder Bearer: ${z.status}`);
  }
  assert.deepEqual(fouten, []);
});

test('een onbekend veld in het lijf geeft 400 (behalve bij de bouwers die nog werken: todo)', { timeout: 180000 }, async t => {
  const a = await account();
  const fouten = [], open = [];
  await inStukken(SPEL.filter(r => !ZONDER_LIJF.has(r.pad)), 8, async r => {
    const x = await post(r.pad, { id: a.id, lijf: Object.assign({}, LIJF[r.pad] || VOORBEELD[r.pad] || {}, { opdracht: ulid(), xyz_onbekend: 1 }) });
    if (x.status === 400) return;
    (LOPEND[r.bestand] ? open : fouten).push(`${r.pad}: ${x.status} ${x.tekst}`);
  });
  fouten.sort(); open.sort();
  if (open.length) t.todo(`nog open bij de lopende bouwers: ${open.join(' | ')}`);
  assert.deepEqual(fouten, []);
});

test('hetzelfde verzoek twee keer boekt één keer; twee tegelijk ook', { timeout: 180000 }, async () => {
  const a = await account();
  const fouten = [];
  for (const r of SPEL) {
    if (ZONDER_LIJF.has(r.pad)) continue;
    const lijf = Object.assign({}, VOORBEELD[r.pad] || LIJF[r.pad] || {}, { opdracht: ulid() });
    const n0 = await boekingen(a.id);
    const e1 = await post(r.pad, { id: a.id, lijf });
    const n1 = await boekingen(a.id);
    const e2 = await post(r.pad, { id: a.id, lijf });
    const n2 = await boekingen(a.id);
    if (n2 !== n1) fouten.push(`${r.pad}: tweede keer ${n2 - n1} boeking(en) erbij (${e1.status}, ${e2.status})`);
    if (VOORBEELD[r.pad] && (e1.status !== 200 || n1 === n0)) fouten.push(`${r.pad}: voorbeeld boekte niet (${e1.status} ${e1.tekst})`);
    if (VOORBEELD[r.pad] && e2.status !== e1.status) fouten.push(`${r.pad}: tweede keer een ander antwoord (${e1.status}, ${e2.status})`);
  }
  // twee tegelijk met dezelfde sleutel
  const lijf = { bedrag: 777, opdracht: ulid() };
  const n0 = await boekingen(a.id);
  const [x, y] = await Promise.all([post('/api/bank/stort', { id: a.id, lijf }), post('/api/bank/stort', { id: a.id, lijf })]);
  const n1 = await boekingen(a.id);
  if (n1 - n0 !== 1) fouten.push(`bank/stort tegelijk: ${n1 - n0} boekingen (${x.status}, ${y.status})`);
  assert.deepEqual(fouten, []);
});

test('een ander account is niet te raken: zijn ticket, id of naam in het lijf verandert niets aan hem', { timeout: 180000 }, async () => {
  const a = await account();
  const b = await account();
  // B heeft een open klusticket en een baantje dat loopt
  const k = await post('/api/klus/start', { id: b.id, lijf: { klus: 'zakkenrollen', bron: 'klik', opdracht: ulid() } });
  assert.equal(k.status, 200, k.tekst);
  const w = await post('/api/klusje/start', { id: b.id, lijf: { baantje: 'b01', uren: 1, opdracht: ulid() } });
  assert.equal(w.status, 200, w.tekst);
  const baan = (await db.q("SELECT id FROM baantje WHERE account_id = ? AND status = 'loopt'", [b.id]))[0];
  const voorB = { n: await boekingen(b.id), s: await saldi(b.id) };
  // id- en ticketvelden die routes kennen, plus een account en een naam (een onbekend veld geeft toch al 400)
  const vreemd = { ticket: k.json.ticket, id: Number(baan.id), account: b.id, naam: b.naam };
  // elk vreemd veld apart (een onbekend veld moet al 400 geven; een bekend veld mag niet bij B uitkomen); routes naast elkaar
  await inStukken(SPEL.filter(r => !ZONDER_LIJF.has(r.pad)), 6, async r => {
    for (const [veld, waarde] of Object.entries(vreemd)) {
      await post(r.pad, { id: a.id, lijf: Object.assign({}, LIJF[r.pad] || VOORBEELD[r.pad] || {}, { [veld]: waarde }, /\/stop$/.test(r.pad) && veld === 'ticket' ? { keuze: 'opgeven' } : {}, { opdracht: ulid() }) });
    }
  });
  assert.equal(await boekingen(b.id), voorB.n, 'B kreeg boekingen door verzoeken van A');
  assert.deepEqual(await saldi(b.id), voorB.s);
  const t = (await db.q('SELECT status FROM klus_ticket WHERE id = ?', [k.json.ticket]))[0];
  assert.equal(t.status, 'open', 'het klusticket van B werd door A afgerond');
  assert.equal((await db.q('SELECT status FROM baantje WHERE id = ?', [baan.id]))[0].status, 'loopt', 'het baantje van B werd door A gestopt');
});
