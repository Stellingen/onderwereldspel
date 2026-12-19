'use strict';
// Vluchten na een mislukte klus (integrator ronde 2, 12 dec; 01 §7.2): routes/klus.js maakt bij opgepakt (gespeeld of
// overgeslagen, onder vier sterren) een vluchtticket in plaats van de cel; /api/klus/vlucht/{start,einde,stop}.
// Eigen kleine app op een vrije poort tussen 5600 en 5699, eigen tijdelijke database, klok en dobbelsteen van de test.
const test = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const crypto = require('node:crypto');
const express = require('express');
const MG = require('../../gedeeld/mg/tabel');
const L = { rennen: require('../../gedeeld/mg/rennen'), plankgas: require('../../gedeeld/mg/plankgas') };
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
const bron = require('../../server/lib/bron');
const RANG = require('../../gedeeld/regels/rangen');

const S = 1000, MIN = 60 * S, DAG = 24 * 60 * MIN;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');
const V = klus.VLUCHT;

let tdb, db, server, URL, nr = 0;
let klok = Date.UTC(2026, 11, 10, 12, 0, 0);
const worpen = [];
const ctx = { log: maakLog({ stil: true }), klok: () => klok, worp: () => (worpen.length ? worpen.shift() : 0.5),
  config: { productie: false, test: true } };
const koekje = new Map();

const vrij = p => new Promise(r => { const s = net.connect({ port: p, host: '127.0.0.1' }); s.once('connect', () => { s.destroy(); r(false); }); s.once('error', () => r(true)); });
async function vrijePoort() {
  const begin = crypto.randomInt(0, 100);
  for (let i = 0; i < 100; i++) { const p = 5600 + ((begin + i) % 100); if (await vrij(p)) return p; }
  throw new Error('geen vrije poort tussen 5600 en 5699');
}
const alsServer = (id, fn) => opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/vlucht', nu: klok }, fn);

async function account({ rang = 3, auto = null } = {}) {
  nr++;
  const naam = `vl_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren: '2000-03-01', voorwaarden_versie: 1, tier: 0, gemaakt_op: new Date(klok - 10 * DAG), gezien_op: new Date(klok) }]);
  const id = r.insertId;
  await geefLid(db, id, 0);
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  await db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [sid, id]);
  await db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
  koekje.set(id, 'ow=' + token);
  await alsServer(id, async o => { await o.boek('xp', RANG.RANGEN[rang].xp, 'start'); await o.boek('zwart', 1000000, 'start'); });
  // voorbij de zachte start (tot klus 10 geen cel)
  for (let i = 0; i < 10; i++) {
    await db.q(`INSERT INTO klus_ticket (id, account_id, soort, ref, bron, spel, zaad, start_op, status, uitslag, klaar_op)
      VALUES (?, ?, 'klus', 'bedelen', 'klik', 'talk', 1, ?, 'klaar', ?, ?)`,
    [klus.maakUlid(klok - DAG + i), id, new Date(klok - DAG + i), JSON.stringify({ gelukt: true }), new Date(klok - DAG + i)]);
  }
  if (auto) await db.q("INSERT INTO bezit (account_id, soort, ref, inleg, sinds, data) VALUES (?, 'auto', ?, 0, ?, '{}')", [id, auto, new Date(klok - DAG)]);
  return id;
}
async function post(pad, id, body = {}) {
  const r = await fetch(URL + pad, { method: 'POST', headers: { cookie: koekje.get(id), 'content-type': 'application/json' },
    body: JSON.stringify(Object.assign({ opdracht: ulid() }, body)) });
  const t = await r.text();
  return { status: r.status, json: t ? JSON.parse(t) : null, tekst: t };
}
async function get(pad, id) {
  const r = await fetch(URL + pad, { headers: { cookie: koekje.get(id) } });
  return { status: r.status, json: await r.json() };
}
const ticket = async t => (await db.q('SELECT status, soort, spel, uitslag FROM klus_ticket WHERE id = ?', [t]))[0];
const cel = async id => (await bron.bekijk(db, id, klok)).cel;

// opgepakt bij autokraak: eerst mislukt (0,99), dan opgepakt (0,0), daarna geen boete
async function opgepakt(id) {
  worpen.push(0.99, 0, 0.99, 0.99);
  const r = await post('/api/klus/overslaan', id, { klus: 'autokraak', bron: 'klik' });
  assert.equal(r.status, 200, r.tekst);
  worpen.length = 0;
  return r.json.uitslag;
}

// een bot die het vluchtspel speelt: elke ronde de goede beweging, `vertraging` ms na het teken (null = niets doen)
function invoerVoor(spel, st, zaad, vertraging) {
  if (vertraging == null) return [];
  const Lg = L[spel];
  let t = 0, eind = null;
  const ctxL = { get t() { return t; }, st, opties: {}, zaad, rng: MG.rng(zaad), einde(u) { eind = u; }, melding() {}, geluid() {}, laag() { return null; } };
  const g = Lg.maak(ctxL);
  const uit = [];
  let gedaan = -1;
  while (!eind && t < 120000) {
    t += 1000 / 120;
    const s = g.staat();
    if (s.fase === 'zicht' && gedaan !== s.ronde && t >= s.teken + vertraging) {
      gedaan = s.ronde;
      let acties;
      if (spel === 'rennen') acties = [s.nodig];
      else if (s.gebeurtenis === 'blok') acties = ['rem'];
      else { const d = s.vrij - s.baan; acties = Array(Math.abs(d)).fill(d < 0 ? 'links' : 'rechts'); }
      for (const a of acties) { const ev = { id: uit.length + 1, actie: a, t, bron: 'toets', los: false }; uit.push([a, Math.round(t)]); g.invoer(ev); }
    }
    g.stap(1000 / 120);
  }
  return uit;
}

test.before(async () => {
  tdb = await tijdelijkeDb('int2_vl');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 6 });
  ctx.db = db;
  const app = express();
  klus(app, ctx);
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(ctx.log));
  const poort = await vrijePoort();
  URL = `http://127.0.0.1:${poort}`;
  await new Promise((ja, nee) => { server = app.listen(poort, '127.0.0.1', ja).on('error', nee); });
});
test.after(async () => {
  if (server) await new Promise(r => server.close(r));
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

test('opgepakt na een overgeslagen klus: geen cel maar een vluchtticket; de volgende klus wacht op de keuze', async () => {
  const id = await account({ auto: 'sport' });
  const u = await opgepakt(id);
  assert.equal(u.opgepakt, true);
  assert.equal(u.cel, null);
  assert.ok(u.vlucht && u.vlucht.ticket);
  assert.deepEqual(u.vlucht.autos.map(a => [a.klasse, a.bonus]), [['sport', 7]]);
  assert.equal(u.vlucht.kansVoor.rennen, 45);                          // geen training, geen sterren, geen kleding
  assert.equal(u.vlucht.kansVoor.plankgas[0].kansVoor, 52);            // + autobonus 7
  assert.equal(await cel(id), null);
  const t = await ticket(u.vlucht.ticket);
  assert.deepEqual([t.status, t.soort, t.spel], ['open', 'vlucht', null]);
  klok += 2 * MIN;
  const k = await post('/api/klus/start', id, { klus: 'bedelen', bron: 'klik' });
  assert.deepEqual([k.status, k.json.code, k.json.soort], [409, 'ander_ticket', 'vlucht']);
  const g = await get('/api/klus', id);
  assert.deepEqual([g.json.open.soort, g.json.open.ticket, g.json.open.spel], ['vlucht', u.vlucht.ticket, null]);
  // plankgas zonder (of met een vreemde) auto kan niet; rennen met een auto ook niet
  assert.equal((await post('/api/klus/vlucht/start', id, { ticket: u.vlucht.ticket, spel: 'plankgas' })).json.code, 'geen_auto');
  assert.equal((await post('/api/klus/vlucht/start', id, { ticket: u.vlucht.ticket, spel: 'plankgas', auto: 99999 })).json.code, 'geen_auto');
  assert.equal((await post('/api/klus/vlucht/start', id, { ticket: u.vlucht.ticket, spel: 'vliegen' })).status, 400);
});

test('rennen perfect: de score telt in de kans (kansVoor = 45 + 0,6 × Behendigheid + kleding − 6 × sterren; van kansVoor bij s 0,3 naar 88 bij s 0,85), ontsnapt', async () => {
  const id = await account();
  await db.q("INSERT INTO vaardigheid (account_id, soort, sleutel, niveau, punten) VALUES (?, 'training', 'behendigheid', 10, 0)", [id]);
  const u = await opgepakt(id);
  assert.equal(u.vlucht.kansVoor.rennen, 51);
  const s = await post('/api/klus/vlucht/start', id, { ticket: u.vlucht.ticket, spel: 'rennen' });
  assert.equal(s.status, 200, s.tekst);
  assert.equal(s.json.spel, 'rennen');
  const st = MG.stand('rennen', s.json.mg);
  assert.equal(s.json.minDuurMs, st.minDuurMs);
  // dubbel: dezelfde start terug
  assert.equal((await post('/api/klus/vlucht/start', id, { ticket: u.vlucht.ticket, spel: 'rennen' })).json.al, true);
  const invoer = invoerVoor('rennen', st, s.json.zaad, 60);
  const n = klus.vluchtNaspelen('rennen', st, s.json.zaad, invoer);
  assert.equal(n.klaar, true, JSON.stringify({ n, invoer: invoer.slice(0, 3), mg: s.json.mg, zaad: s.json.zaad }));
  assert.equal(n.treffers, st.rondes);
  klok += n.duurMs + S;
  const lijf = { ticket: s.json.ticket, treffers: n.treffers, missers: st.rondes - n.treffers, fouten: n.fouten, precies: n.precies,
    duur_ms: n.duurMs, invoer, opdracht: ulid() };
  lijf.s = MG.score('rennen', lijf, st);
  worpen.push(0.6);                                                   // 60 < kans: goed gespeeld ruim boven 60
  const [e1, e2] = await Promise.all([post('/api/klus/vlucht/einde', id, lijf), post('/api/klus/vlucht/einde', id, lijf)]);
  assert.equal(e1.status, 200, e1.tekst);
  assert.deepEqual(e2.json.uitslag, e1.json.uitslag, 'zelfde sleutel, zelfde antwoord');
  const x = e1.json.uitslag;
  assert.equal(x.telt, 'gespeeld');
  assert.ok(x.s >= 0.9, `perfect: ${x.s}`);
  // speeltest eenvoud punt 22: je spel beslist, zoals bij een klus
  assert.equal(x.kans, Math.round(Math.min(88, Math.max(5, 51 + (88 - 51) * (x.s - 0.3) / 0.55)) * 10) / 10);
  assert.equal(x.ontsnapt, x.kans > 60);
  assert.equal(x.ontsnapt, true);
  assert.equal(await cel(id), null);
  assert.equal((await ticket(s.json.ticket)).status, 'klaar');
  klok += 2 * MIN;
  assert.equal((await post('/api/klus/start', id, { klus: 'bedelen', bron: 'klik' })).status, 200);
});

test('rennen niets: s 0, mislukt: cel × 1,25 en −10 gezondheid; vervalst (meer treffers dan de invoer) telt als overslaan', async () => {
  const id = await account();
  const u = await opgepakt(id);
  const s = await post('/api/klus/vlucht/start', id, { ticket: u.vlucht.ticket, spel: 'rennen' });
  const st = MG.stand('rennen', s.json.mg);
  klok += st.minDuurMs + 5 * S;
  // alles raak beweren zonder invoer: klopt niet → overslaan-uitkomst (s 0,3), met een signaal
  worpen.push(0.99);
  const v = await post('/api/klus/vlucht/einde', id, { ticket: s.json.ticket, treffers: st.rondes, missers: 0, fouten: 0, precies: st.rondes,
    duur_ms: st.minDuurMs, s: 1, invoer: [] });
  assert.deepEqual([v.status, v.json.code, v.json.uitslag.telt, v.json.uitslag.s], [422, 'uitslag_klopt_niet', 'klopt_niet', 0.3]);
  assert.equal(v.json.uitslag.ontsnapt, false);
  assert.ok(v.json.uitslag.cel && v.json.uitslag.cel.duurS > 0);
  assert.equal(v.json.uitslag.gezondheid, -V.SCHADE);
  assert.ok(await cel(id));
  assert.equal(Number((await db.q("SELECT COUNT(*) AS n FROM signalen WHERE account_id = ? AND soort = 'score'", [id]))[0].n), 1);
});

test('meegaan: cel × 0,8 zonder worp; overslaan: de vlucht met s 0,3; weglopen rondt de taak af als overslaan', async () => {
  const a = await account();
  const ua = await opgepakt(a);
  const m = await post('/api/klus/vlucht/stop', a, { ticket: ua.vlucht.ticket, keuze: 'meegaan' });
  assert.equal(m.status, 200, m.tekst);
  assert.deepEqual([m.json.uitslag.meegegaan, m.json.uitslag.kans, m.json.uitslag.ontsnapt], [true, null, false]);
  assert.ok(m.json.uitslag.cel);
  // één getal (speeltest desktop punt 1): de cel is precies wat de knop "Meegaan" beloofde, de reden die van de klus
  assert.ok(ua.vlucht.celMeegaanS > 0);
  // twee namen (A2-1): kans en kansBand = de band per spel (zoals de pagina hem leest), kansGewoon = het getal bij een gewoon spel
  assert.equal(typeof ua.vlucht.kansGewoon, 'number');
  assert.equal(ua.vlucht.kansGewoon, ua.vlucht.kansSpel.rennen);
  assert.deepEqual(ua.vlucht.kans, ua.vlucht.kansBand);
  assert.ok(ua.vlucht.kans.rennen.min <= ua.vlucht.kansGewoon && ua.vlucht.kansGewoon <= ua.vlucht.kans.rennen.max);
  assert.ok(Array.isArray(ua.vlucht.kans.plankgas));
  assert.equal(m.json.uitslag.cel.duurS, ua.vlucht.celMeegaanS);
  assert.ok(ua.vlucht.celMisS > ua.vlucht.celMeegaanS);
  const j = (await db.q('SELECT cel_reden FROM justitie WHERE account_id = ?', [a]))[0];
  assert.match(j.cel_reden, /^klus:/);
  // een dicht ticket: de bewaarde uitslag
  assert.equal((await post('/api/klus/vlucht/stop', a, { ticket: ua.vlucht.ticket, keuze: 'overslaan' })).json.al, true);

  const b = await account();
  const ub = await opgepakt(b);
  worpen.push(0.2);                                                    // overslaan (s 0,3): de kans vooraf, 45: 20 < 45, ontsnapt
  const o = await post('/api/klus/vlucht/stop', b, { ticket: ub.vlucht.ticket, keuze: 'overslaan' });
  assert.deepEqual([o.json.uitslag.telt, o.json.uitslag.s, o.json.uitslag.kans, o.json.uitslag.ontsnapt], ['overgeslagen', 0.3, 45, true]);

  const c = await account();
  const uc = await opgepakt(c);
  klok += 16 * MIN;
  worpen.push(0.99);
  const r = await planner.maak(ctx, { taken: [ticketsAf] }).draai('tickets-af');
  assert.equal(r.gedraaid, true);
  const t = await ticket(uc.vlucht.ticket);
  assert.equal(t.status, 'verlopen');
  assert.equal(JSON.parse(t.uitslag).s, 0.3);
});

test('vier sterren: altijd opgepakt en geen vlucht (01 §7.1); een ander account kan je vlucht niet raken', async () => {
  const id = await account();
  await alsServer(id, async o => { const st = await bron.laad(o.c, id, o.nu); st.hitte = { w: 85, t: o.nu }; await bron.bewaar(o.c, id, st, o.nu); });
  worpen.push(0.99, 0, 0.99, 0.99);
  const r = await post('/api/klus/overslaan', id, { klus: 'autokraak', bron: 'klik' });
  worpen.length = 0;
  assert.equal(r.json.uitslag.opgepakt, true);
  assert.equal(r.json.uitslag.vlucht, undefined);
  assert.ok(r.json.uitslag.cel);

  const a = await account(), b = await account();
  const ub = await opgepakt(b);
  for (const [pad, lijf] of [['/api/klus/vlucht/start', { spel: 'rennen' }], ['/api/klus/vlucht/stop', { keuze: 'meegaan' }],
    ['/api/klus/vlucht/einde', { treffers: 0, missers: 5, fouten: 0, precies: 0, duur_ms: 1, s: 0 }]]) {
    const x = await post(pad, a, Object.assign({ ticket: ub.vlucht.ticket }, lijf));
    assert.deepEqual([x.status, x.json.code], [404, 'geen_ticket'], pad);
  }
  assert.equal((await ticket(ub.vlucht.ticket)).status, 'open');
});
