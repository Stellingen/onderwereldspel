'use strict';
// M1-07: klus met ticket (start, einde, overslaan, weglopen, signaal tempo) en de takenplanner met tickets-af.
// De route draait in een eigen kleine app op poort 3271 met een eigen tijdelijke database (ow_klus_...). Accounts en
// sessies maakt de test zelf rechtstreeks in de database, zoals tests/server/justitie.test.js. De klok van de server is
// een getal dat de test verzet; de dobbelsteen van de server (ctx.worp) volgt in sommige tests een vaste reeks, anders
// een vast zaad. Onderaan: tienduizend gesimuleerde klussen per klus met de rekenfunctie van de route.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const E = require('../../gedeeld/regels/eenheden');
const MIS = require('../../gedeeld/regels/misdaden');
const K = require('../../gedeeld/regels/kans');
const MG = require('../../gedeeld/mg/tabel');
const { G: GRENS } = require('../../gedeeld/grenzen');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const { geefLid } = require('../hulp/lid');
const klus = require('../../server/routes/klus');
const planner = require('../../server/taken/planner');
const ticketsAf = require('../../server/taken/tickets-af');
const opdracht = require('../../server/lib/opdracht');
const tegoed = require('../../server/lib/tegoed');
const bron = require('../../server/lib/bron');

const POORT = 3271;
const URL = `http://127.0.0.1:${POORT}`;
const S = 1000, MIN = 60 * S;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

let tdb, db, server, nr = 0;
let klok = Date.UTC(2026, 11, 10, 20, 0, 0);
// de dobbelsteen: eerst wat in `worpen` staat, daarna een vast zaad
const worpen = [];
const zaadRng = MG.rng(7);
const ctx = {
  log: maakLog({ stil: true }), klok: () => klok, config: { productie: false, test: true },
  worp: () => (worpen.length ? worpen.shift() : zaadRng())
};
const koekje = new Map();

async function account({ tier = 0, xp = 0, klussen = 0 } = {}) {
  nr++;
  const naam = `kl_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren: '2000-03-01', voorwaarden_versie: 1, tier, gemaakt_op: new Date(klok - 7 * 24 * 3600 * S) }]);
  const id = r.insertId;
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  await db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [sid, id]);
  await db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
  koekje.set(id, 'ow=' + token);
  if (xp) await geef(id, 'xp', xp);
  // eerdere klussen (voorbij de zachte start), lang geleden en allemaal gelukt
  for (let i = 0; i < klussen; i++) {
    await db.q(`INSERT INTO klus_ticket (id, account_id, soort, ref, bron, spel, zaad, start_op, status, uitslag, klaar_op)
      VALUES (?, ?, 'klus', 'bedelen', 'klik', 'talk', 1, ?, 'klaar', ?, ?)`,
    [klus.maakUlid(klok - 86400 * S + i), id, new Date(klok - 86400 * S + i), JSON.stringify({ gelukt: true }), new Date(klok - 86400 * S + i)]);
  }
  return id;
}

const server_ = (id, fn) => opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/klus', nu: klok }, fn);
const geef = (id, munt, bedrag) => server_(id, o => o.boek(munt, bedrag, 'start'));

async function vraag(pad, { id, body, kop = {} } = {}) {
  const headers = Object.assign({}, kop);
  if (id) headers.cookie = koekje.get(id);
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(URL + pad, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, kop: r.headers, json: await r.json() };
}

const start = (id, k, extra = {}) => vraag('/api/klus/start', { id, body: Object.assign({ klus: k, opdracht: ulid() }, extra) });
const overslaan = (id, k) => vraag('/api/klus/overslaan', { id, body: { klus: k, opdracht: ulid() } });

// een eerlijk, foutloos gespeeld spel volgens de stand van het ticket. Met het antwoord van de start (t) een echte opname
// met het zaad van het ticket (tests/server/opname-hulp.js; de server speelt hem na) en de klok tot na de speelduur;
// zonder t alleen de tellingen (genoeg voor te snel, te laat en een dicht ticket).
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
const eindeBody = (t, u, extra = {}) => Object.assign({ ticket: t.ticket, opdracht: ulid() }, u, extra);

const regels = (id, soort) => db.q('SELECT bedrag FROM grootboek WHERE account_id = ? AND soort = ?', [id, soort]);
const ticket = async id => (await db.q('SELECT * FROM klus_ticket WHERE id = ?', [id]))[0];
const openTickets = async id => Number((await db.q("SELECT COUNT(*) AS n FROM klus_ticket WHERE account_id = ? AND status = 'open'", [id]))[0].n);

test.before(async () => {
  tdb = await tijdelijkeDb('klus');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 6 });
  ctx.db = db;
  const app = express();
  klus(app, ctx);
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(ctx.log));
  await new Promise((ja, nee) => { server = app.listen(POORT, '127.0.0.1', ja).on('error', nee); });
});
test.after(async () => {
  if (server) await new Promise(r => server.close(r));
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

test('zonder account 401; onbekende klus 404; zonder sleutel 400', async () => {
  assert.equal((await vraag('/api/klus')).status, 401);
  const id = await account();
  assert.deepEqual([(await start(id, 'bestaatniet')).status, (await start(id, 'bestaatniet')).json.code], [404, 'onbekende_klus']);
  const z = await vraag('/api/klus/start', { id, body: { klus: 'bedelen' } });
  assert.deepEqual([z.status, z.json.code], [400, 'opdracht_ontbreekt']);
  const r = await start(id, 'fiets');
  assert.deepEqual([r.status, r.json.code], [403, 'rang_te_laag']);
  assert.equal(await openTickets(id), 0);
});

test('start: energie eraf, ticket open met zaad op de klok van de server; in de cel geen ticket', async () => {
  const id = await account();
  const k = MIS.klus('bedelen');
  const a = await start(id, 'bedelen');
  assert.equal(a.status, 200);
  assert.match(a.json.ticket, /^[0-9A-HJKMNP-TV-Z]{26}$/);
  assert.equal(a.json.nu, klok);
  assert.equal(a.json.spel, 'talk');
  assert.ok(Number.isInteger(a.json.zaad));
  assert.equal(a.json.mg.klusNr, 1);
  assert.equal(a.json.minDuurMs, MG.stand('talk', a.json.mg).minDuurMs);
  assert.equal(a.json.bronnen.energie, 180 - k.en);
  const t = await ticket(a.json.ticket);
  assert.equal(t.status, 'open');
  assert.equal(t.start_op.getTime(), klok);
  const g = await vraag('/api/klus', { id });
  assert.equal(g.json.open.ticket, a.json.ticket);
  assert.equal(g.json.open.verloopt, klok + 15 * MIN);

  // een speler in de cel krijgt geen ticket
  const b = await account();
  await server_(b, async o => {
    const st = await bron.laad(o.c, b, o.nu);
    await bron.zetCel(o, st, { straf: 10, reden: 'test', beslag: false });
    await bron.bewaar(o.c, b, st, o.nu);
  });
  const c = await start(b, 'bedelen');
  assert.deepEqual([c.status, c.json.code], [409, 'in_cel']);
  assert.equal(await openTickets(b), 0);
  assert.equal((await bron.bekijk(db, b, klok)).energie.w, 180, 'geen energie eraf');
  const o = await overslaan(b, 'bedelen');
  assert.deepEqual([o.status, o.json.code], [409, 'in_cel']);
});

test('één open ticket: binnen 2 s 429; een nieuwe start rondt het oude af als weggelopen (niets gedaan: mislukt); de index houdt er één', async () => {
  const id = await account();
  const a = await start(id, 'bedelen');
  assert.equal(a.status, 200);
  // tegelijk twee starts: één open ticket, de rest 429
  const tegelijk = await Promise.all([start(id, 'zakkenrollen'), start(id, 'winkeldief'), start(id, 'bedelen')]);
  assert.ok(tegelijk.every(r => r.status === 429 && r.json.code === 'te_snel'));
  assert.equal(await openTickets(id), 1);

  klok += 3 * S;
  const b = await start(id, 'zakkenrollen');
  assert.equal(b.status, 200);
  assert.equal(b.json.afgerond.ticket, a.json.ticket);
  assert.equal(b.json.afgerond.telt, 'weggelopen');
  assert.equal(b.json.afgerond.s, 0.2);
  assert.equal(b.json.afgerond.oordeel, 'Slordig');
  assert.deepEqual([b.json.afgerond.kans, b.json.afgerond.gelukt, b.json.afgerond.buit], [0, false, 0], 'weglopen levert nooit buit op');
  assert.equal((await ticket(a.json.ticket)).status, 'verlopen');
  assert.equal(await openTickets(id), 1);
  // de database zelf laat geen tweede open ticket toe
  await assert.rejects(db.q(`INSERT INTO klus_ticket (id, account_id, soort, ref, bron, spel, zaad, start_op, status)
    VALUES (?, ?, 'klus', 'bedelen', 'klik', 'talk', 1, ?, 'open')`, [klus.maakUlid(klok), id, new Date(klok)]), /Duplicate/);
  // einde van het oude ticket: de bewaarde uitslag, niets nieuws
  const st = MG.stand('talk', a.json.mg);
  const e = await vraag('/api/klus/einde', { id, body: eindeBody(a.json, perfect(st)) });
  assert.equal(e.status, 200);
  assert.equal(e.json.al, true);
  assert.deepEqual(e.json.uitslag, b.json.afgerond);
});

test('hetzelfde einde drie keer: één uitslag en één boeking; een nieuwe sleutel geeft dezelfde uitslag', async () => {
  const id = await account();
  const a = await start(id, 'bedelen');
  const st = MG.stand('talk', a.json.mg);
  klok += st.minDuurMs + 2 * S;
  worpen.push(0.01, 0.5);                                   // gelukt, buit in het midden
  const body = eindeBody(a.json, perfect(st, a.json));
  const uit = [];
  for (let i = 0; i < 3; i++) uit.push(await vraag('/api/klus/einde', { id, body }));
  assert.deepEqual(uit.map(u => u.status), [200, 200, 200]);
  assert.deepEqual(uit[1].json, uit[0].json);
  assert.deepEqual(uit[2].json, uit[0].json);
  const u = uit[0].json.uitslag;
  assert.equal(u.telt, 'gespeeld');
  assert.equal(u.gelukt, true);
  assert.equal(u.s, body.s);
  assert.ok(u.buit > 0);
  assert.equal(u.kans, K.kans({ klus: 'bedelen', rang: 0, klusNr: 1, s: u.s }));
  assert.ok(u.kans >= 90, 'goed gespeeld: boven 90%');
  // de eerste buit: uit het beginnersbereik (€ 100 tot € 150 bij rang 0), goed gespeeld in het bovenste deel, rond de helft van het startgeld
  assert.equal(u.buit, K.buit({ klus: 'bedelen', rang: 0, stap: 1, s: u.s, klusNr: 1 }, 0.5));
  assert.ok(u.buit > K.buit({ klus: 'bedelen', rang: 0, stap: 1, overslaan: true, klusNr: 1 }, 0.999999), 'goed gespeeld: meer dan het hoogste van Snel');
  assert.ok(u.buit >= E.STARTGELD_CENT * 0.4 && u.buit <= E.STARTGELD_CENT * 0.7, `eerste buit ${u.buit}`);
  assert.equal(u.wachtTot, klok + 15 * S);
  assert.equal(uit[0].json.wacht_tot, klok + 15 * S);
  assert.equal((await regels(id, 'klus')).length, 1);
  assert.equal((await regels(id, 'klus_xp')).length, 1);
  assert.equal((await tegoed.lees(db, id)).zwart, u.buit);

  const weer = await vraag('/api/klus/einde', { id, body: Object.assign({}, body, { opdracht: ulid() }) });
  assert.equal(weer.status, 200);
  assert.deepEqual(weer.json.uitslag, u);
  assert.equal((await regels(id, 'klus')).length, 1);
  // vakmanschap telt de gelukte klus
  assert.equal(Number((await db.q("SELECT punten FROM vaardigheid WHERE account_id = ? AND soort = 'vak' AND sleutel = 'bedelen'", [id]))[0].punten), 1);
  // wachttijd: dezelfde klus meteen weer kan niet
  klok += 3 * S;
  assert.deepEqual([(await start(id, 'bedelen')).status], [429]);
  assert.ok((await tegoed.afstem(db, id)).ok);
});

test('te snel: onder 0,5 × minDuur s = 0,2 en signaal tempo; tussen 0,5 en 0,9 × minDuur s = 0,2 zonder signaal; te laat: mislukt', async () => {
  const id = await account({ klussen: 10 });
  const a = await start(id, 'bedelen');
  const st = MG.stand('talk', a.json.mg);
  klok += Math.floor(0.3 * st.minDuurMs);
  const u = perfect(st);
  const e = await vraag('/api/klus/einde', { id, body: eindeBody(a.json, Object.assign(u, { s: 1 })) });
  assert.equal(e.status, 422);
  assert.equal(e.json.code, 'te_snel');
  assert.equal(e.json.uitslag.s, 0.2);
  assert.equal(e.json.uitslag.telt, 'te_snel');
  assert.equal((await ticket(a.json.ticket)).status, 'klaar');
  assert.equal(Number((await ticket(a.json.ticket)).s), 0.2);
  const sig = await db.q("SELECT aantal, getallen FROM signalen WHERE account_id = ? AND soort = 'tempo'", [id]);
  assert.equal(sig.length, 1);
  assert.equal(Number(sig[0].aantal), 1);

  // dezelfde opdracht nog eens: dezelfde 422, niets nieuws
  klok += 70 * S;
  const b = await start(id, 'zakkenrollen');
  const st2 = MG.stand('grab', b.json.mg);
  klok += Math.ceil(0.7 * st2.minDuurMs);
  const e2 = await vraag('/api/klus/einde', { id, body: eindeBody(b.json, perfect(st2)) });
  assert.deepEqual([e2.status, e2.json.code, e2.json.uitslag.s], [422, 'te_snel', 0.2]);
  assert.equal(Number((await db.q("SELECT aantal FROM signalen WHERE account_id = ? AND soort = 'tempo'", [id]))[0].aantal), 1,
    'boven 0,5 × minDuur geen tweede signaal');

  // te laat (na 15 minuten, voordat de taak er was): niets gedaan, mislukt
  klok += 70 * S;
  const c = await start(id, 'winkeldief');
  klok += 15 * MIN + S;
  const e3 = await vraag('/api/klus/einde', { id, body: eindeBody(c.json, perfect(MG.stand('sneak', c.json.mg))) });
  assert.deepEqual([e3.status, e3.json.code, e3.json.uitslag.s, e3.json.uitslag.gelukt, e3.json.uitslag.buit], [422, 'te_laat', 0.2, false, 0]);
});

test('de uitslag moet kloppen: de server speelt de opname na; een betere uitslag dan gespeeld telt als slordig (422)', async () => {
  // sinds de misbruikronde (A2-9) speelt de server de opname na met het zaad van het ticket; wat de browser over treffers
  // zegt, is alleen een controle. Een uitslag die niet past, rondt het ticket af als slordig gespeeld (s 0,2) met een
  // signaal `score`, zoals te snel; opnieuw proberen met een andere bewering kan dus niet meer.
  const id = await account({ klussen: 10 });
  const a = await start(id, 'zakkenrollen');
  const st = MG.stand('grab', a.json.mg);
  const echt = opname('grab', { zaad: a.json.zaad, mg: a.json.mg, treffers: 2 });
  klok = Math.max(klok, a.json.nu + echt.duur_ms + 300);
  const vals = await vraag('/api/klus/einde', { id, body: eindeBody(a.json, Object.assign({}, echt, { treffers: st.rondes, missers: 0, s: 1 })) });
  assert.deepEqual([vals.status, vals.json.code, vals.json.uitslag.s, vals.json.uitslag.telt], [422, 'uitslag_klopt_niet', 0.2, 'klopt_niet']);
  assert.equal((await ticket(a.json.ticket)).status, 'klaar');
  assert.equal((await db.q("SELECT COUNT(*) AS n FROM signalen WHERE account_id = ? AND soort = 'score'", [id]))[0].n, 1);
  // een eerlijke opname: de server rekent de score zelf uit, ook als de browser een andere s noemt
  klok += 70 * S;
  const b = await start(id, 'zakkenrollen');
  const u = perfect(MG.stand('grab', b.json.mg), b.json);
  const ok = await vraag('/api/klus/einde', { id, body: eindeBody(b.json, Object.assign({}, u, { s: 0.1 })) });
  assert.equal(ok.status, 200, ok.tekst);
  assert.equal(ok.json.uitslag.s, u.s);
  // zonder opname: niets na te spelen, dus slordig
  klok += 70 * S;
  const c = await start(id, 'zakkenrollen');
  const zonder = perfect(MG.stand('grab', c.json.mg), c.json);
  delete zonder.drukken;
  const z = await vraag('/api/klus/einde', { id, body: eindeBody(c.json, zonder) });
  assert.deepEqual([z.status, z.json.code], [422, 'uitslag_klopt_niet']);
});

test('de klok van de browser een dag vooruit verandert niets', async () => {
  const id = await account({ klussen: 10 });
  const morgen = klok + 24 * 3600 * S;
  const vals = { 'X-OW-Tijd': String(morgen), 'X-OW-Klok': String(morgen), Date: new Date(morgen).toUTCString() };
  // een tijd in het lijf wordt geweigerd (lib/velden.js); met alleen de koppen telt de klok van de server
  const a0 = await vraag('/api/klus/start', { id, kop: vals, body: { klus: 'bedelen', opdracht: ulid(), nu: morgen, start_op: morgen } });
  assert.deepEqual([a0.status, a0.json.code], [400, 'onbekend_veld']);
  const a = await vraag('/api/klus/start', { id, kop: vals, body: { klus: 'bedelen', opdracht: ulid() } });
  assert.equal(a.status, 200);
  assert.equal(a.json.nu, klok);
  assert.equal(a.kop.get('x-ow-tijd'), String(klok));
  assert.equal((await ticket(a.json.ticket)).start_op.getTime(), klok);
  // een einde met een duur van een dag en tijden van morgen: de server meet zelf, dus te snel
  const st = MG.stand('talk', a.json.mg);
  const u = Object.assign(perfect(st), { duur_ms: 24 * 3600 * S });
  u.s = MG.score('talk', u, st);
  assert.equal((await vraag('/api/klus/einde', { id, kop: vals, body: eindeBody(a.json, u, { nu: morgen, klaar_op: morgen }) })).status, 400);
  const e = await vraag('/api/klus/einde', { id, kop: vals, body: eindeBody(a.json, u) });
  assert.deepEqual([e.status, e.json.code, e.json.uitslag.s], [422, 'te_snel', 0.2]);
  assert.equal(e.json.uitslag.wachtTot, klok + 15 * S, 'wachttijd vanaf de klok van de server');
  // de wachttijd loopt niet af door de browserklok
  klok += 3 * S;
  const b = await vraag('/api/klus/start', { id, kop: vals, body: { klus: 'bedelen', opdracht: ulid() } });
  assert.deepEqual([b.status, b.json.code], [429, 'wacht']);
  assert.equal(await openTickets(id), 0);
});

test('tabblad dicht: tickets-af rondt na 15 minuten af als weggelopen (mislukt), via de planner met een slot', async () => {
  const id = await account({ klussen: 10 });
  const a = await start(id, 'bedelen');
  const p = planner.maak(ctx, { taken: [ticketsAf] });
  klok += 14 * MIN;
  let r = await p.draai('tickets-af');
  assert.equal(r.gedraaid, true);
  assert.equal((await ticket(a.json.ticket)).status, 'open');

  klok += MIN + S;
  // twee keer tegelijk: één run (slot), één afronding
  const [x, y] = await Promise.all([p.draai('tickets-af'), planner.maak(ctx, { taken: [ticketsAf] }).draai('tickets-af')]);
  assert.equal([x, y].filter(z => z.gedraaid).length >= 1, true);
  const t = await ticket(a.json.ticket);
  assert.equal(t.status, 'verlopen');
  assert.equal(Number(t.s), 0.2);
  const u = JSON.parse(t.uitslag);
  assert.equal(u.telt, 'weggelopen');
  assert.equal(u.oordeel, 'Slordig');
  assert.deepEqual([u.gelukt, u.buit], [false, 0]);
  assert.equal((await regels(id, 'klus_xp')).length, 1);
  const kv = await db.q("SELECT v FROM server_kv WHERE k = 'taak:tickets-af'");
  assert.equal(kv.length, 1);
  assert.equal(JSON.parse(kv[0].v).ok, true);
  // nog een run: niets meer te doen
  r = await p.draai('tickets-af');
  assert.deepEqual(r.uit, { gevonden: 0, afgerond: 0, fouten: 0 }, 'alle oude tickets zijn dicht');
  // het einde van de speler daarna: de bewaarde uitslag
  const e = await vraag('/api/klus/einde', { id, body: eindeBody(a.json, perfect(MG.stand('talk', a.json.mg))) });
  assert.equal(e.json.al, true);
  assert.equal(e.json.uitslag.telt, 'weggelopen');
  assert.equal((await regels(id, 'klus_xp')).length, 1);
  assert.ok((await tegoed.afstem(db, id)).ok);
  // de planner laadt tickets-af uit de map
  assert.ok(planner.laadTaken().map(t2 => t2.naam).includes('tickets-af'));
});

test('Snel (overslaan): de kans vooraf, buit × 1,0, XP × 0,66; pechbuffer na twee keer mis; ook rang 0 kan na de zachte start de cel in', async () => {
  const id = await account({ klussen: 10 });
  const k = MIS.klus('bedelen');
  const snel = K.kansVoor({ klus: k, rang: 0 });
  assert.ok(snel >= 45 && snel <= 65, `Snel ${snel}`);
  worpen.push(0.99);                                         // mislukt
  worpen.push(0.99);                                         // niet opgepakt
  const a = await overslaan(id, 'bedelen');
  assert.equal(a.status, 200);
  assert.equal(a.json.uitslag.overslaan, true);
  assert.equal(a.json.uitslag.s, null);
  assert.equal(a.json.uitslag.kans, snel);
  assert.equal(a.json.uitslag.gelukt, false);
  assert.equal(a.json.uitslag.opgepakt, false);
  assert.equal(a.json.uitslag.boete, 0, 'geen boete meer op rang 0');
  assert.equal(a.json.uitslag.weggestuurd, undefined);
  assert.equal(a.json.uitslag.cel, null);
  assert.equal(a.json.uitslag.wachtTot, klok + 15 * S, 'wachttijd 15 s');
  assert.equal(a.json.bronnen.energie, 180 - k.en);
  assert.equal((await ticket(a.json.uitslag.ticket)).status, 'klaar');
  assert.equal((await ticket(a.json.uitslag.ticket)).spel, null);

  klok += 20 * S;
  worpen.push(0.99, 0.99);                                   // weer mislukt, niet opgepakt
  const b = await overslaan(id, 'bedelen');
  assert.equal(b.json.uitslag.gelukt, false);
  assert.equal(b.json.uitslag.wachtTot, klok + 15 * S);

  klok += 20 * S;
  worpen.push(0.0, 0.0);                                     // gelukt, laagste buit
  const h = (await bron.bekijk(db, id, klok)).hitte.w;
  const c = await overslaan(id, 'bedelen');
  assert.equal(c.json.uitslag.pech, true);
  const zonderPech = K.kans({ klus: k, rang: 0, hitte: h, misOpRij: 0, klusNr: 13, overslaan: true });
  assert.equal(c.json.uitslag.kans, Math.round((zonderPech + 6) * 10) / 10, 'pechbuffer +6 na twee keer mis');
  assert.equal(c.json.uitslag.gelukt, true);
  assert.equal(c.json.uitslag.buit, K.buit({ klus: k, rang: 0, stap: 1, overslaan: true, klusNr: 13 }, 0), 'laagste buit van Snel (± 6% rond het midden)');
  assert.equal(c.json.uitslag.xp, Math.round(k.xp * 0.66));
  assert.equal((await db.q("SELECT * FROM vaardigheid WHERE account_id = ? AND soort = 'vak'", [id])).length, 0, 'overslaan telt niet voor vakmanschap');
  assert.ok((await tegoed.afstem(db, id)).ok);

  // rang 0 na de zachte start: mislukt en opgepakt; na Snel kies je eerst of je vlucht (tests/server/vlucht.test.js)
  klok += 20 * S;
  worpen.push(0.99, 0.0);
  const d = await overslaan(id, 'bedelen');
  assert.equal(d.json.uitslag.gelukt, false);
  assert.equal(d.json.uitslag.opgepakt, true);
  assert.ok(d.json.uitslag.vlucht && d.json.uitslag.vlucht.ticket, 'vluchten, advocaat of meegaan');
  assert.ok(k.cel >= 1);
});

test('gevolgen: tot klus 5 geen cel of boete; daarna cel met beslag; inleg vooraf; aangifte; geweld kost gezondheid', async () => {
  // zachte start: kraak op klus 5, opgepakt kan niet
  const nieuw = await account({ xp: 330, klussen: 4 });
  await geef(nieuw, 'zwart', 10000);
  worpen.push(0.99);
  const z = await overslaan(nieuw, 'autokraak');
  assert.equal(z.json.uitslag.gelukt, false);
  assert.equal(z.json.uitslag.nieuw, true);
  assert.equal(z.json.uitslag.opgepakt, false);
  assert.equal(z.json.uitslag.cel, null);

  // na de zachte start: opgepakt, cel volgens de formule, 5% beslag op het zwart in je zak. Na een gespeelde of overgeslagen
  // klus kies je eerst of je vlucht (tests/server/vlucht.test.js); wie het spel opgeeft, gaat meteen de cel in
  const id = await account({ xp: 330, klussen: 10 });
  await geef(id, 'zwart', 10000);
  const k = MIS.klus('autokraak');
  const a = await start(id, 'autokraak');
  const st = MG.stand('lock', a.json.mg);
  klok += st.minDuurMs + S;
  worpen.push(0.99, 0.0);                                    // mislukt, opgepakt
  const e = await vraag('/api/klus/stop', { id, body: { ticket: a.json.ticket, keuze: 'opgeven', opdracht: ulid() } });
  assert.equal(e.status, 200);
  const u = e.json.uitslag;
  assert.equal(u.gelukt, false);
  assert.equal(u.opgepakt, true);
  assert.equal(u.cel.beslag, 500);
  // de cel is wat het klusblad bij de start beloofde: met de hitte van een mislukte klus met het slechtste spel (s = 0),
  // niet met de score van daarna (speeltest desktop punt 1: één getal voor blad, meegaan en bajes)
  assert.equal(a.json.vooruitzicht.celS, u.cel.duurS);
  const hitte = K.hitte({ klus: k, s: 0, gelukt: false });
  // op de lage rangen met een grens: ook een mislukte vlucht (× 1,25) blijft binnen 2 minuten (speeltest eenvoud punt 20)
  const duurS = Math.min(k.cel * 60 * (1 + hitte / 200), MIS.celKapS(k.rang) / klus.VLUCHT.CEL_MIS);
  assert.ok(MIS.celKapS(k.rang) === 120 && duurS < k.cel * 60, 'de grens werkt hier');
  assert.equal(u.cel.duurS, Math.round(duurS));
  assert.ok(Math.abs(e.json.bronnen.cel.tot - (klok + Math.round(duurS) * S)) <= 1);
  assert.equal(e.json.tegoed.zwart, 9500);
  klok += 60 * S;
  assert.deepEqual([(await start(id, 'envelop')).json.code], ['in_cel']);
  klok += 60 * S;                                            // na 2 minuten weer vrij

  // smokkel: inleg vooraf van het zwart; zonder genoeg zwart geen ticket
  const sm = await account({ xp: 330, klussen: 10 });
  const env = MIS.klus('envelop');
  const geen = await start(sm, 'envelop');
  assert.deepEqual([geen.status, geen.json.code], [409, 'te_weinig']);
  assert.equal((await bron.bekijk(db, sm, klok)).energie.w, 180 + 2, 'geen energie eraf');
  await geef(sm, 'zwart', env.inleg);
  klok += 3 * S;
  const ok = await start(sm, 'envelop');
  assert.equal(ok.status, 200);
  assert.equal(ok.json.tegoed.zwart, 0);
  assert.deepEqual((await regels(sm, 'klus_inleg')).map(r => Number(r.bedrag)), [-env.inleg]);

  // fraude: aangifte in plaats van cel
  const fr = await account({ xp: 190, klussen: 10 });
  worpen.push(0.99);
  const t = await overslaan(fr, 'tikkie');
  assert.equal(t.json.uitslag.cel, null);
  assert.equal(t.json.uitslag.aangifte.bedrag, MIS.klus('tikkie').boete);
  assert.equal(t.json.uitslag.aangifte.tot, klok + 24 * 3600 * S);
  const j = (await db.q('SELECT aangiftes FROM justitie WHERE account_id = ?', [fr]))[0];
  assert.equal(JSON.parse(j.aangiftes).length, 1);

  // geweld: gezondheid eraf bij mislukken (15 bij de energie van 01, nu naar verhouding van de energie)
  const gw = await account({ xp: 1000, klussen: 10 });
  const sb = MIS.klus('snackbar');
  assert.equal(sb.gezondheid, Math.round(15 * MIS.deel(sb.rang, sb.soort, sb.en)));
  worpen.push(0.99, 0.99);                                   // mislukt, niet opgepakt
  const g = await overslaan(gw, 'snackbar');
  assert.equal(g.json.uitslag.gezondheid, -sb.gezondheid);
  assert.equal(g.json.bronnen.gezondheid, 100 - sb.gezondheid);
  for (const x of [nieuw, id, sm, fr, gw]) assert.ok((await tegoed.afstem(db, x)).ok);
});

test('punt 27: de allereerste klus lukt altijd, ook met Snel en met de slechtste worp, met de beginnersbuit; de tweede niet vanzelf', async () => {
  const id = await account();
  const k = MIS.klus('bedelen');
  worpen.push(0.999999, 0.999999);                           // de slechtste worp: zou bij elke kans onder 100 mislukken
  const a = await overslaan(id, 'bedelen');
  assert.equal(a.status, 200);
  const u = a.json.uitslag;
  assert.equal(u.klusNr, 1);
  assert.equal(u.kans, 100);
  assert.equal(u.gelukt, true);
  const bereik = K.buitBereik({ klus: k, klusNr: 1 });
  assert.ok(u.buit >= bereik[0] * 0.9 && u.buit <= bereik[1], `beginnersbuit ${u.buit} in ${bereik}`);
  assert.ok(u.buit >= 10000, 'de grote beginnersbuit (minstens € 100)');
  // nummer twee: gewoon de kans van Snel, ook mislukken kan (maar zonder cel)
  klok += 20 * S;
  worpen.push(0.999999);                                     // mislukt (zachte start: geen worp voor de cel)
  const b = await overslaan(id, 'bedelen');
  assert.equal(b.json.uitslag.klusNr, 2);
  assert.ok(b.json.uitslag.kans < 100);
  assert.equal(b.json.uitslag.gelukt, false);
  assert.equal(b.json.uitslag.cel, null);
  // de regel zelf: alleen klus 1, en niets doen in het spel blijft 0
  assert.equal(K.kans({ klus: k, rang: 0, klusNr: 1, overslaan: true }), 100);
  assert.equal(K.kans({ klus: k, rang: 0, klusNr: 1, s: 0.2 }), 100);
  assert.equal(K.kans({ klus: k, rang: 0, klusNr: 1, s: 0.05 }), 0);
  assert.equal(K.kans({ klus: k, rang: 0, klusNr: 1, niets: true }), 0);
  assert.ok(K.kans({ klus: k, rang: 0, klusNr: 2, overslaan: true }) < 100);
  assert.ok((await tegoed.afstem(db, id)).ok);
});

test('punt 24: "hoogste buit" uit de lijst wordt nooit overschreden: ook in de zachte start, met nieuwe kleding en voor een speler die hoger begint', async () => {
  const lijst = async id => (await vraag('/api/klus', { id })).json.klussen;
  // een Onderbaas zonder klussen: de lijst en de uitslag rekenen allebei met de zachte start
  const baas = await account({ xp: 240000 });
  await geef(baas, 'zwart', 100000000);                        // inleg en steekpenning
  for (const kid of ['aanbesteding', 'geneve', 'zuidamerika', 'casinokraak', 'privejet', 'onlinecasino', 'aanbesteding']) {
    klok += 60 * MIN;                                          // energie en wachttijd
    const v = (await lijst(baas))[kid];
    assert.ok(v && v.hoogsteBuit > 0, kid);
    worpen.push(0.0, 0.999999);                                // gelukt, de hoogste worp voor de buit
    const ov = await overslaan(baas, kid);
    assert.equal(ov.status, 200, JSON.stringify(ov.json));
    const u = ov.json.uitslag;
    assert.equal(u.gelukt, true, `${kid} klus ${u.klusNr}`);
    assert.ok(u.buit <= v.hoogsteBuit, `${kid} klus ${u.klusNr}: ${u.buit} boven ${v.hoogsteBuit}`);
    assert.ok(u.buit <= v.buitSnel[1], `${kid}: Snel binnen zijn eigen bereik`);
    assert.ok(v.hoogsteGewoon > 0 && v.hoogsteGewoon <= K.buitMax({ klus: kid }));
  }
  // kleding die net aan is (nog geen 60 s): de lijst rekent er al mee, de klus straks ook
  const C = require('../../gedeeld/persoon/catalogus');
  const aan = { hoofd: { id: 'leerpet', variant: 'zwart-leer' } };
  assert.ok(C.fx(aan, 'straat').eff.buit > 0, 'de leren pet geeft buit');
  const id = await account({ klussen: 10 });
  await geef(id, 'zwart', 100);                              // het tegoed bestaat (zoals bij elke echte speler)
  await db.q(`INSERT INTO kast (account_id, aan, toon, sinds, telt, telt_sinds, outfits, bijgewerkt_op)
    VALUES (?, ?, '{}', ?, '{}', ?, '[]', ?)`, [id, JSON.stringify(aan), new Date(klok - 10 * S), new Date(klok - 10 * S), new Date(klok)]);
  const lv = await vraag("/api/klus", { id });
  assert.equal(lv.status, 200, JSON.stringify(lv.json).slice(0, 300));
  const v = lv.json.klussen.bedelen;
  assert.ok(v, JSON.stringify(lv.json).slice(0, 400));
  klok += 2 * MIN;
  worpen.push(0.0, 0.999999);
  const u = (await overslaan(id, 'bedelen')).json.uitslag;
  assert.equal(u.gelukt, true);
  assert.ok(u.buit <= v.hoogsteBuit, `met kleding: ${u.buit} boven ${v.hoogsteBuit}`);
  assert.ok(u.buit <= v.buitSnel[1], `met kleding: Snel ${u.buit} boven ${v.buitSnel[1]}`);
});

test('punt 20: op de lage rangen maakt hoge hitte (vier sterren) een mislukte klus niet altijd raak; vanaf rang 8 wel', () => {
  const r = MG.rng(20); const N = 4000;
  const telPak = (id, rang) => {
    let pak = 0, mis = 0;
    for (let i = 0; i < N; i++) {
      const u = klus.reken(MIS.klus(id), { rang, stap: 1, sterren: 0, training: 0, hitte: 90, hp: 100, misOpRij: 0, klusNr: 50 }, { overslaan: true }, r);
      if (!u.gelukt) { mis++; if (u.opgepakt) pak++; }
    }
    return pak / mis;
  };
  const laag = telPak('autokraak', 2);
  assert.ok(laag < 0.2, `rang 2 bij vier sterren: ${laag.toFixed(2)} van de mislukte klussen raak`);
  assert.ok(telPak('villa', 4) > laag, 'oplopend met de rang');
  assert.equal(telPak('juwelier', 8), 1, 'vanaf rang 8: vier sterren is altijd raak (01 §7.1)');
});

test('tienduizend gesimuleerde klussen per klus op een vast zaad: slaagkans binnen vier standaardfouten van de formule', () => {
  const r = MG.rng(20261210);
  const N = 10000;
  for (const k of MIS.KLUSSEN) {
    let gelukt = 0, verwacht = 0, variantie = 0, buitTe = 0;
    for (let i = 0; i < N; i++) {
      const sp = {
        rang: Math.min(19, k.rang + Math.floor(r() * 5)), stap: 1 + Math.floor(r() * 5), sterren: Math.floor(r() * 6),
        training: r() * 10, hitte: r() * 80, hp: 20 + r() * 80, misOpRij: Math.floor(r() * 3), klusNr: 1 + Math.floor(r() * 20)
      };
      const inv = r() < 0.15 ? { overslaan: true } : { s: r() };
      const kans = K.kans(Object.assign({ klus: k, gezondheid: sp.hp, s: inv.s, overslaan: inv.overslaan }, sp));
      const p = kans / 100;
      const u = klus.reken(k, sp, inv, r);
      if (u.gelukt) gelukt++;
      if (u.buit > K.buitMax({ klus: k, klusNr: sp.klusNr })) buitTe++;
      assert.equal(u.kans, kans);
      verwacht += p;
      variantie += p * (1 - p);
    }
    const se = Math.sqrt(variantie);
    assert.ok(Math.abs(gelukt - verwacht) <= 4 * se, `${k.id}: ${gelukt} gelukt, verwacht ${verwacht.toFixed(1)} ± ${se.toFixed(1)}`);
    assert.equal(buitTe, 0);
  }
});

test('de dobbelsteen van de server: crypto, gelijkmatig in [0, 1)', () => {
  let som = 0;
  for (let i = 0; i < 2000; i++) { const u = klus.veiligeWorp(); assert.ok(u >= 0 && u < 1); som += u; }
  assert.ok(Math.abs(som / 2000 - 0.5) < 0.03);
  assert.equal(klus.vakSterren(4), 0);
  assert.equal(klus.vakSterren(5), 1);
  assert.equal(klus.vakSterren(250), 5);
  assert.equal(GRENS.KLUS_WEGLOPEN_S, 0.2);
});

test('stop na een gestarte minigame: overslaan telt als snel gedaan, opgeven meteen als weggelopen; dubbel is één uitslag', async () => {
  const k = MIS.klus('bedelen');
  // overslaan in het spel: zoals snel doen, zonder s; energie maar één keer eraf
  const id = await account({ klussen: 10 });
  const a = await start(id, 'bedelen');
  assert.equal(a.status, 200);
  klok += 3 * S;
  const sleutel = ulid();
  worpen.push(0.0, 0.5);                                     // gelukt (anders kan rang 0 nu ook opgepakt worden: vlucht)
  const o = await vraag('/api/klus/stop', { id, body: { ticket: a.json.ticket, keuze: 'overslaan', opdracht: sleutel } });
  assert.equal(o.status, 200);
  assert.equal(o.json.uitslag.telt, 'overgeslagen');
  assert.equal(o.json.uitslag.overslaan, true);
  assert.equal(o.json.uitslag.s, null);
  assert.equal(o.json.uitslag.kans, K.kansVoor({ klus: k, rang: 0 }));
  assert.equal(o.json.bronnen.energie, 180 - k.en, 'energie alleen bij de start');
  assert.equal((await ticket(a.json.ticket)).status, 'klaar');
  assert.equal(await openTickets(id), 0);
  // zelfde sleutel: zelfde antwoord; nieuwe sleutel: de bewaarde uitslag, niets nieuws
  const o2 = await vraag('/api/klus/stop', { id, body: { ticket: a.json.ticket, keuze: 'overslaan', opdracht: sleutel } });
  assert.deepEqual(o2.json.uitslag, o.json.uitslag);
  const o3 = await vraag('/api/klus/stop', { id, body: { ticket: a.json.ticket, keuze: 'opgeven', opdracht: ulid() } });
  assert.equal(o3.json.al, true);
  assert.deepEqual(o3.json.uitslag, o.json.uitslag);
  assert.equal((await regels(id, 'klus_xp')).length, 1);
  assert.ok((await tegoed.afstem(db, id)).ok);

  // opgeven: s = 0,2 (Slordig) en niets gedaan (mislukt, geen buit), ticket klaar, geen wachten op tickets-af
  const b = await account({ klussen: 10 });
  const c = await start(b, 'bedelen');
  worpen.push(0.0, 0.99);                                    // de worp telt niet (kans 0), niet opgepakt
  const g = await vraag('/api/klus/stop', { id: b, body: { ticket: c.json.ticket, keuze: 'opgeven', opdracht: ulid() } });
  assert.equal(g.status, 200);
  assert.equal(g.json.uitslag.telt, 'opgegeven');
  assert.equal(g.json.uitslag.s, 0.2);
  assert.equal(g.json.uitslag.oordeel, 'Slordig');
  assert.deepEqual([g.json.uitslag.kans, g.json.uitslag.gelukt, g.json.uitslag.buit], [0, false, 0]);
  assert.equal((await ticket(c.json.ticket)).status, 'klaar');

  // fouten: onbekende keuze, onbekend of andermans ticket
  const x = await vraag('/api/klus/stop', { id: b, body: { ticket: c.json.ticket, keuze: 'winnen', opdracht: ulid() } });
  assert.deepEqual([x.status, x.json.code], [400, 'ongeldig']);
  const y = await vraag('/api/klus/stop', { id: b, body: { ticket: a.json.ticket, keuze: 'opgeven', opdracht: ulid() } });
  assert.deepEqual([y.status, y.json.code], [404, 'geen_ticket']);

  // een open ticket van een andere soort: een klusstart zegt 409 ander_ticket (geen 500)
  const h = await account({ klussen: 10 });
  await db.q(`INSERT INTO klus_ticket (id, account_id, soort, ref, bron, spel, zaad, start_op, status)
    VALUES (?, ?, 'huurmoord', 'test', 'klik', 'talk', 1, ?, 'open')`, [klus.maakUlid(klok), h, new Date(klok)]);
  const z = await start(h, 'bedelen');
  assert.deepEqual([z.status, z.json.code], [409, 'ander_ticket']);
  assert.equal((await bron.bekijk(db, h, klok)).energie.w, 180, 'geen energie eraf');
});

test('kleding bij de start: dezelfde kast geeft leden en gratis spelers dezelfde uitkomst; korter dan 60 s aan telt niet', async () => {
  const C = require('../../gedeeld/persoon/catalogus');
  const k = MIS.klus('bedelen');
  const aan = { hoofd: { id: 'pet', variant: 'zwart' } };
  const eff = C.fx(aan, k.soort).eff;
  assert.ok(eff.kans > 0, 'de pet geeft kans');
  const kast = async (id, sindsMs) => db.q(`INSERT INTO kast (account_id, aan, toon, sinds, telt, telt_sinds, outfits, bijgewerkt_op)
    VALUES (?, ?, '{}', ?, '{}', ?, '[]', ?)`, [id, JSON.stringify(aan), new Date(klok - sindsMs), new Date(klok - sindsMs), new Date(klok)]);
  const uit = [];
  for (const tier of [0, 2]) {
    const id = await account({ tier, klussen: 10 });
    await geefLid(db, id, tier);
    await kast(id, 5 * MIN);
    worpen.push(0.5, 0.5, 0.5, 0.5);
    const a = await overslaan(id, 'bedelen');
    assert.equal(a.status, 200);
    uit.push(a.json.uitslag);
    const t = await ticket(a.json.uitslag.ticket);
    assert.deepEqual(JSON.parse(t.uitslag)._start.kast.eff, eff, 'de kast staat in het ticket');
  }
  const kern = u => [u.kans, u.gelukt, u.xp, u.hitte];
  assert.deepEqual(kern(uit[1]), kern(uit[0]), 'High roller en gratis: dezelfde uitkomst');
  // alleen het geld verschilt: × de lijn (besluit 19 dec), en de uitslag zegt het
  assert.ok(Math.abs(uit[1].buit - uit[0].buit * 1.4) <= 1, `${uit[1].buit} is 1,4 × ${uit[0].buit}`);
  assert.deepEqual([uit[0].lid, uit[0].lijn, uit[1].lid, uit[1].lijn], ['gratis', 1, 'hr', 1.4]);
  assert.equal(uit[0].kans, K.kansVoor({ klus: k, rang: 0 }) + eff.kans, 'kans met de kleding erbij');
  // net aangetrokken (30 s): telt nog niet, de vorige outfit (niets) telt
  const id = await account({ klussen: 10 });
  await kast(id, 30 * 1000);
  worpen.push(0.5, 0.5, 0.5, 0.5);
  const b = await overslaan(id, 'bedelen');
  assert.equal(b.json.uitslag.kans, K.kansVoor({ klus: k, rang: 0 }));
});

test('achtergrond bij de start: zakkenroller geeft straatklussen +4 kans, voor leden en gratis spelers gelijk', async () => {
  const Persoon = require('../../gedeeld/persoon/persoon');
  const SCHEMA = require('../../gedeeld/stand-schema');
  const k = MIS.klus('bedelen');
  const uit = [];
  for (const tier of [0, 1]) {
    const id = await account({ tier, klussen: 10 });
    await geefLid(db, id, tier);
    const stand = SCHEMA.leeg();
    stand.profiel.char = Persoon.schoon(Object.assign(Persoon.maak({}), { naam: 'Zakkie' + tier, achtergrond: 'zakkenroller' }));
    await db.q(`INSERT INTO spelstand (account_id, versie, stand, bytes, rev, bijgewerkt_op) VALUES (?, ?, ?, ?, 1, ?)`,
      [id, SCHEMA.VERSIE, JSON.stringify(stand), 100, new Date(klok)]);
    worpen.push(0.5, 0.5, 0.5, 0.5);
    const a = await overslaan(id, 'bedelen');
    assert.equal(a.status, 200);
    uit.push(a.json.uitslag);
    const t = JSON.parse((await ticket(a.json.uitslag.ticket)).uitslag);
    assert.equal(t._start.achtergrond.id, 'zakkenroller');
  }
  assert.equal(uit[0].kans, K.kansVoor({ klus: k, rang: 0 }) + 4, 'kans met de achtergrond');
  assert.deepEqual([uit[1].kans, uit[1].gelukt, uit[1].xp], [uit[0].kans, uit[0].gelukt, uit[0].xp]);
  assert.ok(Math.abs(uit[1].buit - uit[0].buit * 1.2) <= 1, 'VIP: geld × 1,2 (de lijn)');
});
