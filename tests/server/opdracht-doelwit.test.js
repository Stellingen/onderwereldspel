'use strict';
// M2-11 de opdracht tegen een computerdoelwit als ticket (server/routes/huurmoord.js): rang, alleen doelwitten uit de lijst
// (nooit een account), voorbereiding en wachttijd op de klok van de server, ticket met speelduur en score van de server,
// dobbelsteen van de server, één boeking per opdracht, het wraakvenster dat alleen loopt terwijl je speelt.
// Onderaan: een speler probeert langs elke route van M2-10 en M2-11 geld of bezit naar een ander account te schuiven.
// Eigen app op poort 3424 met een eigen tijdelijke database. Na elke test klopt het grootboek.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const E = require('../../gedeeld/regels/eenheden');
const RANG = require('../../gedeeld/regels/rangen');
const MG = require('../../gedeeld/mg/tabel');
const Mis = require('../../gedeeld/regels/misdaden');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const huurmoord = require('../../server/routes/huurmoord');
const klusje = require('../../server/routes/klusje');
const dealen = require('../../server/routes/dealen');
const autos = require('../../server/routes/autos');
const klus = require('../../server/routes/klus');
const opdracht = require('../../server/lib/opdracht');
const tegoed = require('../../server/lib/tegoed');
const bron = require('../../server/lib/bron');

const { OPDR, CONTRACTEN } = huurmoord;
const POORT = 3424;
const URL = `http://127.0.0.1:${POORT}`;
const S = 1000, MIN = 60 * S, UUR = 60 * MIN;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

let tdb, db, server, nr = 0;
let klok = Date.UTC(2026, 11, 10, 9, 0, 0);
const worpen = [];
const zaad = MG.rng(21);
const ctx = { log: maakLog({ stil: true }), klok: () => klok, config: { productie: false, test: true },
  worp: () => (worpen.length ? worpen.shift() : zaad()) };
const koekje = new Map();

async function account({ tier = 0, rang = 10, zwart = 0, nieuw = false } = {}) {
  nr++;
  const naam = `od_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren: '2000-03-01', voorwaarden_versie: 1, tier, gemaakt_op: new Date(nieuw ? klok : klok - 30 * 24 * UUR) }]);
  const id = r.insertId;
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
const server_ = (id, fn) => opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/opdracht', nu: klok }, fn);

async function vraag(pad, { id, body } = {}) {
  const headers = {};
  if (id) headers.cookie = koekje.get(id);
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(URL + pad, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, json: await r.json() };
}
const post = (pad, id, body = {}) => vraag(pad, { id, body: Object.assign({ opdracht: ulid() }, body) });
const aannemen = (id, contract, extra = {}) => post('/api/huurmoord/aannemen', id, Object.assign({ contract }, extra));
const start = id => post('/api/huurmoord/start', id);
const kijk = id => vraag('/api/huurmoord', { id });

// met het startantwoord (t): een echte opname met het zaad van het ticket en de klok tot na de speelduur (de server speelt hem
// na sinds de misbruikronde, A2-9); zonder t alleen de tellingen
const { opname } = require('./opname-hulp');
function perfect(st, t) {
  if (t) {
    const o = opname(st.spel, { zaad: t.zaad, mg: t.mg });
    klok = Math.max(klok, t.nu + o.duur_ms + 300);
    return o;
  }
  const u = { treffers: st.rondes, missers: 0, fouten: 0, precies: st.soort === 'keuze' ? 0 : st.rondes, duur_ms: st.minDuurMs + 500 };
  if (st.soort === 'keuze') u.duur_ms = st.duurSnelMs;
  u.s = MG.score(st.spel, u, st);
  return u;
}

// aannemen, voorbereiding uitzitten, starten; geeft het startantwoord
async function klaarVoorEinde(id, contract = 'c01') {
  const a = await aannemen(id, contract);
  assert.equal(a.status, 200, JSON.stringify(a.json));
  klok = a.json.aangenomen.klaar;
  const s = await start(id);
  assert.equal(s.status, 200, JSON.stringify(s.json));
  return s.json;
}
async function speelPerfect(id, t, worp = []) {
  const st = MG.stand(t.spel, t.mg);
  klok += st.minDuurMs + 2 * S;
  worpen.push(...worp);
  return post('/api/huurmoord/einde', id, Object.assign({ ticket: t.ticket }, perfect(st, t)));
}
const boekingen = async id => Number((await db.q('SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ?', [id]))[0].n);

test.before(async () => {
  tdb = await tijdelijkeDb('opdracht');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 6 });
  ctx.db = db;
  const app = express();
  huurmoord(app, ctx);
  klusje(app, ctx);
  dealen(app, ctx);
  autos(app, ctx);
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

test('nieuwe spelers doen niet mee en zijn nooit doelwit: rang 10, alleen contracten uit de lijst', async () => {
  assert.equal((await kijk()).status, 401);
  const nieuw = await account({ rang: 0, nieuw: true });
  const r = await aannemen(nieuw, 'c01');
  assert.deepEqual([r.status, r.json.code], [403, 'rang_te_laag']);
  const id = await account({ rang: 10 });
  assert.equal((await aannemen(id, 'c03')).json.code, 'rang_te_laag', 'c03 pas vanaf rang 11');
  assert.equal((await aannemen(id, 'c99')).status, 404);
  // een speler als doelwit, op elke manier: 403 en niets aangemaakt
  for (const veld of ['doelwit', 'speler', 'account', 'account_id', 'accountId', 'naam', 'straatnaam', 'id']) {
    for (const waarde of [nieuw, String(nieuw), 'c01']) {
      const x = await aannemen(id, 'c01', { [veld]: waarde });
      assert.deepEqual([x.status, x.json.code], [403, 'geen_spelers'], veld);
    }
  }
  const y = await aannemen(nieuw, undefined, { doelwit: id });
  assert.equal(y.status, 403);
  assert.equal(Number((await db.q('SELECT COUNT(*) AS n FROM opdracht_doel'))[0].n), 0);
  assert.ok(CONTRACTEN.every(c => c.rang >= OPDR.VANAF_RANG && /^c\d\d$/.test(c.id)));
  const g = await kijk(id);
  assert.equal(g.json.contracten.length, 12);
  assert.deepEqual(g.json.contracten.filter(c => c.open).map(c => c.id), ['c01', 'c02']);
});

test('voorbereiding op de klok van de server; geslaagd: buit, XP, hitte, en een nieuw contract pas na 2 uur', async () => {
  const id = await account({ rang: 10 });
  const a = await aannemen(id, 'c01');
  assert.equal(a.json.aangenomen.klaar, klok + 20 * MIN);
  assert.equal((await aannemen(id, 'c02')).json.code, 'al_bezig');
  klok += 20 * MIN - 1;
  const vroeg = await start(id);
  assert.deepEqual([vroeg.status, vroeg.json.code], [429, 'wacht']);
  klok += 1;
  const voor = await bron.bekijk(db, id, klok);
  const s = await start(id);
  assert.equal(s.status, 200);
  const c = CONTRACTEN[0];
  assert.equal(voor.energie.w - (await bron.bekijk(db, id, klok)).energie.w, huurmoord.energie(c));
  const t = (await db.q('SELECT * FROM klus_ticket WHERE id = ?', [s.json.ticket]))[0];
  assert.deepEqual([t.soort, t.ref, t.status, t.start_op.getTime()], ['huurmoord', 'c01', 'open', klok]);
  // nog een start: al bezig
  assert.equal((await start(id)).json.code, 'al_bezig');

  const st = MG.stand(s.json.spel, s.json.mg);
  const u = opname(st.spel, { zaad: s.json.zaad, mg: s.json.mg });
  const verwacht = huurmoord.reken(c, { schieten: 0, hitte: 0, hp: 100 }, u.s, (() => { const w = [0, 0.5, 0.99]; return () => w.shift(); })());
  const e = await speelPerfect(id, s.json, [0, 0.5, 0.99]);
  assert.equal(e.status, 200, JSON.stringify(e.json));
  const x = e.json.uitslag;
  assert.equal(x.gelukt, true);
  assert.equal(x.buit, verwacht.buit);
  assert.equal(x.xp, Math.round(80 * E.X(10)));
  const kRef = (c.kans + 3) / 100;
  assert.ok(Math.abs(x.buit - 1.5 * E.W(10) * huurmoord.energie(c) / kRef * (0.85 + 0.4 * u.s) / 1.09) <= 1);
  assert.equal(x.wraak, null);
  assert.equal((await tegoed.lees(db, id)).zwart, x.buit);
  assert.ok(Math.abs((await bron.bekijk(db, id, klok)).hitte.w - 15) < 0.01);
  assert.equal(x.wachtTot, klok + 2 * UUR);
  // dezelfde einde-aanvraag met een nieuwe sleutel: de bewaarde uitslag, niets nieuws
  const n = await boekingen(id);
  const nog = await post('/api/huurmoord/einde', id, Object.assign({ ticket: s.json.ticket }, u));
  assert.equal(nog.json.al, true);
  assert.equal(await boekingen(id), n);
  klok += 2 * UUR - 1;
  assert.equal((await aannemen(id, 'c02')).status, 429);
  klok += 1;
  assert.equal((await aannemen(id, 'c02')).status, 200);
});

test('dezelfde opdracht drie keer: één uitslag en één boeking', async () => {
  const id = await account({ rang: 10 });
  const s = await klaarVoorEinde(id);
  const st = MG.stand(s.spel, s.mg);
  klok += st.minDuurMs + 2 * S;
  worpen.push(0, 0.5, 0.99);
  const body = Object.assign({ ticket: s.ticket, opdracht: ulid() }, perfect(st, s));
  const r = await Promise.all([1, 2, 3].map(() => vraag('/api/huurmoord/einde', { id, body })));
  assert.deepEqual(r.map(x => x.status), [200, 200, 200]);
  assert.deepEqual(r[1].json, r[0].json);
  assert.deepEqual(r[2].json, r[0].json);
  assert.equal(Number((await db.q("SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ? AND soort = 'huurmoord' AND munt = 'zwart'", [id]))[0].n), 1);
});

test('stop (integrator ronde 2): overslaan telt als s = 0,3, opgeven als s = 0,2; meteen afgerond, één boeking, alleen je eigen ticket', async () => {
  const id = await account({ rang: 10 });
  const ander = await account({ rang: 10 });
  const s = await klaarVoorEinde(id);
  assert.deepEqual([(await post('/api/huurmoord/stop', id, { ticket: s.ticket, keuze: 'weg' })).status], [400]);
  assert.equal((await post('/api/huurmoord/stop', ander, { ticket: s.ticket, keuze: 'opgeven' })).json.code, 'geen_ticket');
  klok += 5 * S;
  worpen.push(0.99, 0.5, 0.5);
  const body = { ticket: s.ticket, keuze: 'overslaan', opdracht: ulid() };
  const [x, y] = await Promise.all([vraag('/api/huurmoord/stop', { id, body }), vraag('/api/huurmoord/stop', { id, body })]);
  assert.equal(x.status, 200, JSON.stringify(x.json));
  assert.deepEqual(y.json, x.json);
  assert.deepEqual([x.json.uitslag.telt, x.json.uitslag.s], ['overgeslagen', 0.3]);
  assert.equal((await db.q('SELECT status FROM klus_ticket WHERE id = ?', [s.ticket]))[0].status, 'klaar');
  assert.equal(Number((await db.q("SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ? AND soort = 'huurmoord' AND munt = 'xp'", [id]))[0].n), 1);
  // een ticket dat al dicht is: de bewaarde uitslag
  const z = await post('/api/huurmoord/stop', id, { ticket: s.ticket, keuze: 'opgeven' });
  assert.deepEqual([z.status, z.json.al, z.json.uitslag.telt], [200, true, 'overgeslagen']);
  // opgeven bij een volgende opdracht: s = 0,2
  klok = (await kijk(id)).json.nieuwTot + S;
  const s2 = await klaarVoorEinde(id, 'c02');
  worpen.push(0.99, 0.99, 0.99);
  const o = await post('/api/huurmoord/stop', id, { ticket: s2.ticket, keuze: 'opgeven' });
  assert.deepEqual([o.status, o.json.uitslag.telt, o.json.uitslag.s], [200, 'opgegeven', 0.2]);
});

test('speelduur van de server: te snel telt als s = 0,2 met een signaal; mislukt: cel, gezondheid, minder XP', async () => {
  const id = await account({ rang: 10, zwart: 100000 });
  const s = await klaarVoorEinde(id);
  const st = MG.stand(s.spel, s.mg);
  klok += Math.floor(st.minDuurMs * 0.4);
  worpen.push(0.99, 0.0);                              // mislukt, opgepakt
  const e = await post('/api/huurmoord/einde', id, Object.assign({ ticket: s.ticket }, perfect(st), { duur_ms: 999999 }));
  assert.deepEqual([e.status, e.json.code], [422, 'te_snel']);
  assert.equal(e.json.uitslag.s, 0.2);
  assert.equal(e.json.uitslag.gelukt, false);
  assert.equal(e.json.uitslag.opgepakt, true);
  assert.equal(e.json.uitslag.cel.beslag, 5000);
  assert.equal(e.json.uitslag.xp, Math.round(80 * E.X(10) * 0.25));
  assert.equal(e.json.uitslag.gezondheid, -OPDR.SCHADE);
  const sig = await db.q("SELECT * FROM signalen WHERE account_id = ? AND soort = 'tempo'", [id]);
  assert.equal(sig.length, 1);
  // een verzonnen uitslag wordt geweigerd
  klok = Math.max(e.json.uitslag.wachtTot, e.json.uitslag.cel.tot) + MIN;
  const s2 = await klaarVoorEinde(id);
  const st2 = MG.stand(s2.spel, s2.mg);
  klok += st2.minDuurMs + 2 * S;
  const fout = await post('/api/huurmoord/einde', id, Object.assign({ ticket: s2.ticket }, perfect(st2, s2), { treffers: st2.rondes + 3 }));
  assert.deepEqual([fout.status, fout.json.code], [422, 'uitslag_klopt_niet']);
});

test('hertest punt 1: beslag bij een mislukte opdracht is 5% van je contant, hooguit 3 × de beloning, en staat vooraf in de lijst', async () => {
  const c = CONTRACTEN[0];
  const b = huurmoord.beloning(c);
  const rijk = 50 * b.beslagMax;                       // 5% daarvan is ver boven de grens
  const id = await account({ rang: 10, zwart: rijk });
  const g = (await kijk(id)).json.contracten.find(x => x.id === 'c01');
  assert.deepEqual(g.buit, b.buit);
  assert.equal(g.beslagMax, b.beslagMax);
  assert.equal(g.beslag, b.beslagMax, 'vooraf: wat de politie nu zou nemen, begrensd');
  assert.ok(b.buit[0] > 0 && b.buit[1] > b.buit[0]);
  const s = await klaarVoorEinde(id);
  worpen.push(0.99, 0.0);                              // mislukt, opgepakt
  const e = await post('/api/huurmoord/stop', id, { ticket: s.ticket, keuze: 'opgeven' });
  assert.equal(e.status, 200, JSON.stringify(e.json));
  assert.equal(e.json.uitslag.opgepakt, true);
  assert.equal(e.json.uitslag.cel.beslag, b.beslagMax);
  assert.equal((await tegoed.lees(db, id)).zwart, rijk - b.beslagMax);
  // een arme speler: gewoon 5%
  const arm = await account({ rang: 10, zwart: 100000 });
  assert.equal((await kijk(arm)).json.contracten.find(x => x.id === 'c01').beslag, 5000);
});

test('een open klusticket wordt bij de start afgerond; een open opdrachtticket rondt GET na 15 minuten af', async () => {
  const id = await account({ rang: 10 });
  await db.q(`INSERT INTO klus_ticket (id, account_id, soort, ref, bron, spel, zaad, start_op, status, uitslag)
    VALUES (?, ?, 'klus', 'bedelen', 'klik', 'talk', 1, ?, 'open', ?)`, [klus.maakUlid(klok), id, new Date(klok), JSON.stringify({ _start: { klusNr: 50 } })]);
  const s = await klaarVoorEinde(id);
  assert.equal(s.afgerond.telt, 'weggelopen');
  klok += 15 * MIN + 1;
  worpen.push(0.99, 0.99);
  const g = await kijk(id);
  assert.equal(g.status, 200);
  assert.equal(g.json.afgerond.telt, 'weggelopen');
  assert.equal(g.json.afgerond.s, 0.2);
  assert.equal(g.json.opdracht, null);
  assert.equal((await db.q('SELECT status FROM klus_ticket WHERE id = ?', [s.ticket]))[0].status, 'verlopen');
});

test('wraak: het venster loopt alleen terwijl je speelt; offline kost niets en daarna blijft er minstens 10 minuten', async () => {
  const id = await account({ rang: 10 });
  const s = await klaarVoorEinde(id);
  const e = await speelPerfect(id, s, [0, 0.5, 0.0]);  // gelukt, wraak
  assert.deepEqual(e.json.uitslag.wraak, { resterendMs: 30 * MIN });
  // drie uur offline: niets verbruikt
  klok += 3 * UUR;
  let g = await kijk(id);
  assert.equal(g.json.wraak.resterendMs, 30 * MIN);
  // 26 minuten spelen, elke 4 minuten iets doen
  for (let i = 0; i < 6; i++) { klok += 4 * MIN; g = await kijk(id); }
  klok += 2 * MIN; g = await kijk(id);
  assert.equal(g.json.wraak.resterendMs, 4 * MIN);
  // een nacht weg: weer 10 minuten na de volgende keer
  klok += 9 * UUR;
  g = await kijk(id);
  assert.equal(g.json.wraak.resterendMs, 10 * MIN);
  for (let i = 0; i < 2; i++) { klok += 4 * MIN; g = await kijk(id); }
  assert.equal(g.json.wraak.resterendMs, 2 * MIN);
  klok += 3 * MIN;
  g = await kijk(id);
  assert.equal(g.json.wraak, null);
  assert.equal((await db.q('SELECT status FROM wraak WHERE account_id = ?', [id]))[0].status, 'verlopen');
  const n = await boekingen(id);
  assert.equal((await post('/api/huurmoord/wraak', id, { keuze: 'reageren' })).json.code, 'geen_wraak');
  assert.equal(await boekingen(id), n, 'verlopen kost geen geld');
});

test('wraak: reageren is een worp met energie; weigeren kost geen geld', async () => {
  const id = await account({ rang: 10 });
  let s = await klaarVoorEinde(id);
  await speelPerfect(id, s, [0, 0.5, 0.0]);
  const voor = await bron.bekijk(db, id, klok);
  worpen.push(0.0);
  const r = await post('/api/huurmoord/wraak', id, { keuze: 'reageren' });
  assert.equal(r.json.wraakUitslag.gelukt, true);
  assert.equal(r.json.wraakUitslag.xp, Math.round(15 * E.X(10)));
  // reageren kost de energie van een kraak op je rang (eenvoudronde: 5 op rang 10, was 10+)
  assert.ok(voor.energie.w - (await bron.bekijk(db, id, klok)).energie.w >= Mis.energie(10, 'kraak') - 0.01);
  klok += 2 * UUR;
  s = await klaarVoorEinde(id);
  await speelPerfect(id, s, [0, 0.5, 0.0]);
  const zw = (await tegoed.lees(db, id)).zwart;
  const w = await post('/api/huurmoord/wraak', id, { keuze: 'weigeren' });
  assert.equal(w.status, 200);
  assert.equal((await tegoed.lees(db, id)).zwart, zw);
  assert.equal((await post('/api/huurmoord/wraak', id, { keuze: 'iets' })).status, 400);
});

test('afzeggen: niets betaald, niets terug, wel de wachttijd', async () => {
  const id = await account({ rang: 10 });
  await aannemen(id, 'c02');
  const n = await boekingen(id);
  const a = await post('/api/huurmoord/afzeggen', id);
  assert.equal(a.status, 200);
  assert.equal(a.json.afgezegd.wachtTot, klok + 2 * UUR);
  assert.equal(await boekingen(id), n);
  assert.equal((await post('/api/huurmoord/afzeggen', id)).json.code, 'geen_opdracht');
});

test('geld of bezit naar een ander account schuiven lukt langs geen enkele route', async () => {
  klok = Date.UTC(2026, 11, 20, 8, 0, 0);
  const a = await account({ rang: 12, zwart: 5e6 });
  const b = await account({ rang: 12, zwart: 1000 });
  // b doet zelf iets, zodat er ids van b bestaan
  const bt = await post('/api/klusje/start', b, { baantje: 'b01', uren: 8 });
  const bs = await klaarVoorEinde(b, 'c01');
  const bVoor = await tegoed.lees(db, b);
  const bRegels = await boekingen(b);
  const bAutos = Number((await db.q("SELECT COUNT(*) AS n FROM bezit WHERE account_id = ?", [b]))[0].n);
  const ids = { id: bt.json.gestart.id, ticket: bs.ticket, account: b, account_id: b, accountId: b, speler: b, doelwit: b,
    naar: b, ontvanger: b, naam: 'x' };
  const pogingen = [
    ['/api/klusje/start', { baantje: 'b01', uren: 1 }], ['/api/klusje/ophalen', {}], ['/api/klusje/stoppen', {}],
    ['/api/dealen/inkoop', { product: 'p1', aantal: 5 }], ['/api/dealen/terug', { product: 'p1', aantal: 1 }],
    ['/api/dealen/verkoop', { product: 'p1', buurt: 'gordel', aantal: 1 }],
    ['/api/autos/stelen', {}],
    ['/api/huurmoord/aannemen', { contract: 'c01' }], ['/api/huurmoord/start', {}], ['/api/huurmoord/einde', {}],
    ['/api/huurmoord/afzeggen', {}], ['/api/huurmoord/wraak', { keuze: 'weigeren' }]
  ];
  const statussen = [];
  for (const [pad, body] of pogingen) {
    worpen.push(0.99, 0.99, 0.99);
    const r = await post(pad, a, Object.assign({}, body, ids));
    statussen.push(pad + ' ' + r.status);
    klok += 3 * MIN;
  }
  // a mag b's ticket niet afronden, ook niet zonder de extra velden
  const st = MG.stand(bs.spel, bs.mg);
  const e = await post('/api/huurmoord/einde', a, Object.assign({ ticket: bs.ticket }, perfect(st)));
  assert.deepEqual([e.status, e.json.code], [404, 'geen_ticket']);
  const stop = await post('/api/klusje/stoppen', a, { id: bt.json.gestart.id });
  assert.deepEqual([stop.status, stop.json.code], [404, 'geen_dienst']);
  // b is onveranderd: zelfde tegoed, geen nieuwe boeking, geen nieuw bezit, ticket en dienst nog open
  assert.deepEqual(await tegoed.lees(db, b), bVoor, statussen.join(', '));
  assert.equal(await boekingen(b), bRegels);
  assert.equal(Number((await db.q("SELECT COUNT(*) AS n FROM bezit WHERE account_id = ?", [b]))[0].n), bAutos);
  assert.equal((await db.q('SELECT status FROM klus_ticket WHERE id = ?', [bs.ticket]))[0].status, 'open');
  assert.equal((await db.q('SELECT status FROM baantje WHERE id = ?', [bt.json.gestart.id]))[0].status, 'loopt');
  // en elke boeking die a's verzoeken maakten, staat op a
  const vreemd = await db.q('SELECT COUNT(*) AS n FROM grootboek g JOIN opdracht o ON o.sleutel = g.opdracht WHERE o.account_id = ? AND g.account_id <> ?', [a, a]);
  assert.equal(Number(vreemd[0].n), 0);
});
