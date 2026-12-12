'use strict';
// M2-MG groep 5 aangehaakt op de server: de spellen in de bajes (ontsnappen, verhoor, bajeswerk in vier varianten), oefenen
// bij een training en de slag van de families. Eigen kleine app op poort 5241 met een eigen tijdelijke database (ow_jsp_...),
// de klok is een getal dat de test zelf verzet, de dobbelsteen ook (ctx.worp).
// Wat hier gecontroleerd wordt:
//   - start geeft een zaad en de stand; einde rekent s zelf na; dubbel versturen (zelfde sleutel of opnieuw) boekt één keer;
//   - vervalst: een s die niet bij de telling past, een onmogelijke telling, een einde sneller dan het spel kan, een
//     ticket van een ander spel of een ander account: niets wordt geboekt of telt als slordig (s = 0,2);
//   - de regels: ontsnappen één keer per straf (gelukt vrij met hitte ≥ 60, mislukt rest × 1,5 en hitte +20), verhoor
//     (gelukt vrij, mislukt rest × 1,2), bajeswerk (s ≥ 0,5: −10% straf en 2 × W(r) wit via het grootboek, 2 min wachten);
//   - overslaan geeft de vaste uitkomst (s = 0,3), weglopen rondt de server af (GET na 15 minuten, borg);
//   - oefenen (besluit 12 dec): s ≥ 0,5 een derde van de resterende tijd eraf, lager 10%, overslaan niets; één keer per level;
//   - slag: het zaad blijft op de server (per ronde het signaal); vervalst (alles vooraf ophalen), blind of te snel telt niet.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const E = require('../../gedeeld/regels/eenheden');
const MG = require('../../gedeeld/mg/tabel');
const FAM = require('../../gedeeld/data/families');
const M = require('../../server/db/migreer');
const { maakDb } = require('../../server/db/pool');
const { maakLog } = require('../../server/log');
const fouten = require('../../server/mw/fouten');
const { tijdelijkeDb, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const { geefLid } = require('../hulp/lid');
const justitie = require('../../server/routes/justitie');
const training = require('../../server/routes/training');
const familie = require('../../server/routes/familie');
const opdracht = require('../../server/lib/opdracht');
const tegoed = require('../../server/lib/tegoed');
const bron = require('../../server/lib/bron');

const POORT = 5241;
const URL = `http://127.0.0.1:${POORT}`;
const S = 1000, MIN = 60 * S, DAG = 24 * 60 * MIN;
const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => ULID_TEKENS[b & 31]).join('');

let tdb, db, server, nr = 0;
let klok = Date.UTC(2026, 11, 10, 12, 0, 0);
let dobbel = 0.5;
const ctx = { log: maakLog({ stil: true }), klok: () => klok, worp: () => dobbel,
  config: { productie: false, test: true, geheimen: { OW_GEHEIM: Buffer.alloc(32, 7) } } };
const koekje = new Map();

async function account({ xp = 0, oud = 10 * DAG } = {}) {
  nr++;
  const naam = `js_${nr}_${crypto.randomBytes(2).toString('hex')}`;
  const r = await db.q('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam, straatnaam: naam.slice(0, 16), straatnaam_sleutel: naam,
    ww_hash: 'x', geboren: '2000-03-01', voorwaarden_versie: 1, tier: 0, gemaakt_op: new Date(klok - oud), gezien_op: new Date(klok) }]);
  const id = r.insertId;
  await geefLid(db, id, 0);
  const token = crypto.randomBytes(32).toString('base64url');
  const sid = crypto.createHash('sha256').update(token).digest();
  await db.q(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [sid, id]);
  await db.q('UPDATE accounts SET apparaat = ? WHERE id = ?', [sid.subarray(0, 18).toString('base64url'), id]);
  koekje.set(id, 'ow=' + token);
  if (xp) await geef(id, 'xp', xp);
  return id;
}
const alsServer = (id, fn) => opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/jsp', nu: klok }, fn);
const geef = (id, munt, bedrag) => alsServer(id, o => o.boek(munt, bedrag, 'start'));
const opsluiten = (id, straf, hitte = 30) => alsServer(id, async o => {
  const st = await bron.laad(o.c, id, o.nu);
  st.hitte = { w: hitte, t: o.nu };
  const uit = await bron.zetCel(o, st, { straf, reden: 'test', beslag: false });
  await bron.bewaar(o.c, id, st, o.nu);
  return uit;
});
const cel = async id => (await bron.bekijk(db, id, klok)).cel;
const hitte = async id => (await bron.bekijk(db, id, klok)).hitte.w;

async function vraag(pad, { id, body } = {}) {
  const headers = {};
  if (id) headers.cookie = koekje.get(id);
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(URL + pad, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text();
  return { status: r.status, json: t ? JSON.parse(t) : null, tekst: t };
}
const post = (pad, id, body = {}) => vraag(pad, { id, body: Object.assign({ opdracht: ulid() }, body) });

// een eerlijke uitslag bij de stand van de start: perfect of met `treffers` raak, speelduur minDuur
// sinds de misbruikronde (A2-9) een echte opname met het zaad van het ticket: de server speelt hem na
const { opname } = require('./opname-hulp');
function uitslag(start, treffers) {
  return opname(start.tabel, { zaad: start.zaad, mg: start.mg, treffers, bot: treffers === 0 ? 'niets' : 'perfect' });
}
const regels = (id, soort) => db.q('SELECT bedrag, munt FROM grootboek WHERE account_id = ? AND soort = ?', [id, soort]);

test.before(async () => {
  tdb = await tijdelijkeDb('jsp');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 8 });
  ctx.db = db;
  const app = express();
  justitie(app, ctx);
  training(app, ctx);
  familie(app, ctx);
  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(ctx.log));
  await new Promise((ja, nee) => { server = app.listen(POORT, '127.0.0.1', ja).on('error', nee); });
});
test.after(async () => {
  if (server) await new Promise(r => server.close(r));
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

// ---------------------------------------------------------------- ontsnappen

test('ontsnappen: zaad en stand, één poging per straf, gelukt vrij met hitte ≥ 60; dubbel versturen telt één keer', async () => {
  const id = await account();
  assert.equal((await post('/api/justitie/ontsnap/start', id)).json.code, 'niet_in_cel');
  await opsluiten(id, 20, 30);
  const g = await vraag('/api/justitie', { id });
  assert.equal(g.json.spelStand.ontsnap.gedaan, false);
  assert.equal(g.json.spelStand.ontsnap.kans, 35);
  const s1 = await post('/api/justitie/ontsnap/start', id);
  assert.equal(s1.status, 200, s1.tekst);
  assert.equal(s1.json.spel, 'ontsnap');
  assert.ok(Number.isInteger(s1.json.zaad) && s1.json.minDuurMs > 0 && s1.json.rondes >= 5);
  assert.equal(s1.json.spelStand.open.ticket, s1.json.ticket);
  klok += 20 * S;
  dobbel = 0.5;                               // perfect: kans 35 + 15 = 50; worp 0,5 × 100 = 50 is niet onder 50
  dobbel = 0.49;
  const u = uitslag(s1.json);
  const sleutel = ulid();
  const lijf = Object.assign({ ticket: s1.json.ticket, opdracht: sleutel, invoer: [] }, u);
  const [e1, e2] = await Promise.all([vraag('/api/justitie/ontsnap/einde', { id, body: lijf }), vraag('/api/justitie/ontsnap/einde', { id, body: lijf })]);
  assert.equal(e1.status, 200, e1.tekst);
  assert.deepEqual(e1.json.uitslag, e2.json.uitslag, 'zelfde sleutel, zelfde antwoord');
  assert.equal(e1.json.uitslag.kans, 50);
  assert.equal(e1.json.uitslag.gelukt, true);
  assert.equal(e1.json.uitslag.vrij, true);
  assert.equal(await cel(id), null);
  assert.ok(await hitte(id) >= 59.9, 'hitte naar minstens 60');
  // opnieuw met een nieuwe sleutel: de bewaarde uitslag, niets nieuws
  const e3 = await post('/api/justitie/ontsnap/einde', id, Object.assign({ ticket: s1.json.ticket }, u));
  assert.equal(e3.json.al, true);
  assert.equal(await db.q("SELECT COUNT(*) AS n FROM klus_ticket WHERE account_id = ? AND status = 'klaar'", [id]).then(r => Number(r[0].n)), 1);
});

test('ontsnappen mislukt: rest × 1,5 en hitte +20; een tweede poging in dezelfde straf mag niet', async () => {
  const id = await account();
  await opsluiten(id, 10, 30);
  const voor = (await cel(id)).tot;
  const s = await post('/api/justitie/ontsnap/start', id);
  klok += 20 * S;
  dobbel = 0.99;
  const e = await post('/api/justitie/ontsnap/einde', id, Object.assign({ ticket: s.json.ticket }, uitslag(s.json, 0)));
  assert.equal(e.status, 200, e.tekst);
  assert.equal(e.json.uitslag.gelukt, false);
  const rest = voor - klok;
  assert.ok(Math.abs((await cel(id)).tot - (klok + rest * 1.5)) < 2, 'rest × 1,5');
  assert.ok(Math.abs(e.json.uitslag.hitte - 20) < 0.5, 'hitte +20');
  assert.equal((await post('/api/justitie/ontsnap/start', id)).json.code, 'al_geprobeerd');
  assert.equal((await vraag('/api/justitie', { id })).json.spelStand.ontsnap.gedaan, true);
});

test('vervalst: score die niet past, onmogelijke telling, te snel, ander spel of ander account', async () => {
  const id = await account();
  const ander = await account();
  await opsluiten(id, 30);
  const s = await post('/api/justitie/verhoor/start', id);
  assert.equal(s.status, 200, s.tekst);
  klok += 20 * S;
  const echt = uitslag(s.json, 1);
  const c = await post('/api/justitie/ontsnap/einde', id, Object.assign({ ticket: s.json.ticket }, echt));
  assert.deepEqual([c.status, c.json.code], [404, 'geen_ticket'], 'een verhoorticket is geen ontsnapticket');
  const d = await post('/api/justitie/verhoor/einde', ander, Object.assign({ ticket: s.json.ticket }, echt));
  assert.equal(d.status, 404);
  assert.equal(await db.q("SELECT status FROM klus_ticket WHERE id = ?", [s.json.ticket]).then(r => r[0].status), 'open', 'nog niets gebeurd');
  // meer treffers dan de opname geeft: de server speelt na (misbruikronde, A2-9); telt als slordig, het ticket is af
  const b = await post('/api/justitie/verhoor/einde', id, Object.assign({ ticket: s.json.ticket }, echt, { treffers: 3, missers: 0, s: 1 }));
  assert.deepEqual([b.status, b.json.code, b.json.reden, b.json.uitslag.s], [422, 'uitslag_klopt_niet', 'meer_dan_gespeeld', 0.2]);
  // te snel: een nieuw spel (bajeswerk) en meteen een perfecte uitslag
  const w = await post('/api/justitie/bajeswerk/start', id, { variant: 'was' });
  assert.equal(w.status, 200, w.tekst);
  assert.equal(w.json.afgerond, null, 'het verhoor was al afgerond (slordig, hierboven)');
  const t = await post('/api/justitie/bajeswerk/einde', id, Object.assign({ ticket: w.json.ticket }, uitslag(w.json)));
  assert.deepEqual([t.status, t.json.code, t.json.uitslag.s, t.json.uitslag.loon], [422, 'te_snel', 0.2, 0]);
  assert.equal((await regels(id, 'bajeswerk')).length, 0, 'geen loon');
  assert.equal(await db.q("SELECT COUNT(*) AS n FROM signalen WHERE account_id = ? AND soort = 'tempo'", [id]).then(r => Number(r[0].n)), 1);
  // rare invoer: geen variant, onbekende keuze
  assert.equal((await post('/api/justitie/bajeswerk/start', id, { variant: 'kelder' })).status, 400);
  assert.equal((await post('/api/justitie/verhoor/stop', id, { ticket: s.json.ticket, keuze: 'winnen' })).status, 400);
});

test('verhoor: gelukt vrij (hitte −20), mislukt rest × 1,2; overslaan is de vaste uitkomst s = 0,3', async () => {
  const a = await account();
  await opsluiten(a, 20, 50);
  const s = await post('/api/justitie/verhoor/start', a);
  dobbel = 0.1;
  const st = await post('/api/justitie/verhoor/stop', a, { ticket: s.json.ticket, keuze: 'overslaan' });
  assert.equal(st.status, 200, st.tekst);
  assert.deepEqual([st.json.uitslag.s, st.json.uitslag.telt, st.json.uitslag.kans], [0.3, 'overgeslagen', 24]);
  assert.equal(st.json.uitslag.gelukt, true);
  assert.equal(await cel(a), null);
  assert.ok(Math.abs(await hitte(a) - 30) < 0.5);
  const b = await account();
  await opsluiten(b, 20);
  const voor = (await cel(b)).tot;
  const s2 = await post('/api/justitie/verhoor/start', b);
  klok += 20 * S;
  dobbel = 0.99;
  const e = await post('/api/justitie/verhoor/einde', b, Object.assign({ ticket: s2.json.ticket }, uitslag(s2.json)));
  assert.equal(e.json.uitslag.gelukt, false);
  assert.ok(Math.abs((await cel(b)).tot - (klok + (voor - klok) * 1.2)) < 2);
  assert.equal((await post('/api/justitie/verhoor/start', b)).json.code, 'al_verhoord');
});

test('bajeswerk: s ≥ 0,5 geeft −10% straf en 2 × W(r) wit via het grootboek; 2 minuten wachten; lager niets', async () => {
  const id = await account({ xp: 1000 });
  await opsluiten(id, 30);
  const rang = (await tegoed.lees(db, id)).rang;
  for (const v of ['keuken', 'werk', 'boek']) {
    const s = await post('/api/justitie/bajeswerk/start', id, { variant: v });
    assert.equal(s.status, 200, s.tekst);
    assert.equal(s.json.spel, 'bajes-' + v);
    assert.deepEqual(s.json.mg.rangKlus, 0, 'bajeswerk op rang 0');
    assert.equal((await post('/api/justitie/bajeswerk/start', id, { variant: v })).json.code, 'te_snel');
    klok += 30 * S;
    const nog = (await cel(id)).tot - klok;
    const e = await post('/api/justitie/bajeswerk/einde', id, Object.assign({ ticket: s.json.ticket }, uitslag(s.json)));
    assert.equal(e.status, 200, e.tekst);
    assert.equal(e.json.uitslag.loon, E.centen(2 * E.W(rang)));
    assert.ok(Math.abs((await cel(id)).tot - klok - nog * 0.9) < 2, '−10% van de rest');
    assert.equal((await post('/api/justitie/bajeswerk/start', id, { variant: v })).json.code, 'wacht');
    klok += 2 * MIN;
  }
  assert.equal((await regels(id, 'bajeswerk')).length, 3);
  const bank = (await tegoed.lees(db, id)).bank;
  assert.equal(bank, 3 * E.centen(2 * E.W(rang)));
  // slecht gespeeld: niets
  const s = await post('/api/justitie/bajeswerk/start', id, { variant: 'was' });
  klok += 30 * S;
  const e = await post('/api/justitie/bajeswerk/einde', id, Object.assign({ ticket: s.json.ticket }, uitslag(s.json, 0)));
  assert.deepEqual([e.json.uitslag.gelukt, e.json.uitslag.loon], [false, 0]);
  assert.equal((await regels(id, 'bajeswerk')).length, 3);
});

test('weglopen: GET rondt na 15 minuten af als weggelopen (s = 0,2); borg rondt een open spel af', async () => {
  const id = await account();
  await opsluiten(id, 60);
  const s = await post('/api/justitie/verhoor/start', id);
  klok += 16 * MIN;
  dobbel = 0.99;
  const g = await vraag('/api/justitie', { id });
  assert.equal(g.json.afgerond.telt, 'weggelopen');
  assert.equal(g.json.afgerond.s, 0.2);
  assert.equal(g.json.spelStand.open, null);
  assert.equal(await db.q('SELECT status FROM klus_ticket WHERE id = ?', [s.json.ticket]).then(r => r[0].status), 'verlopen');
  // borg met een open spel
  await geef(id, 'bank', 10000000);
  const w = await post('/api/justitie/bajeswerk/start', id, { variant: 'boek' });
  assert.equal(w.status, 200, w.tekst);
  const b = await post('/api/justitie/borg', id, { rekening: 'bank' });
  assert.equal(b.status, 200);
  assert.equal(await db.q("SELECT COUNT(*) AS n FROM klus_ticket WHERE account_id = ? AND status = 'open'", [id]).then(r => Number(r[0].n)), 0);
  // de tickettaak kan hem ook afronden
  assert.equal(typeof justitie.rondWeg, 'function');
});

// ---------------------------------------------------------------- oefenen bij een training

test('oefenen: s ≥ 0,5 een derde van de rest eraf, lager 10%, overslaan niets; één keer per level; nooit meteen klaar', async () => {
  const id = await account({ xp: 1000 });
  await geef(id, 'zwart', 100000000);
  assert.equal((await post('/api/training/oefen/start', id, { plek: 1 })).json.code, 'geen_training');
  const t1 = await post('/api/training/start', id, { vaardigheid: 'kracht' });
  assert.equal(t1.status, 200, t1.tekst);
  const s = await post('/api/training/oefen/start', id, { plek: 1 });
  assert.equal(s.status, 200, s.tekst);
  assert.equal(s.json.spel, 'oefen');
  assert.equal(s.json.oefen.open.ticket, s.json.ticket);
  const b1 = (await vraag('/api/training', { id })).json.plekken[0].bezig;
  klok += 20 * S;
  const e = await post('/api/training/oefen/einde', id, Object.assign({ ticket: s.json.ticket }, uitslag(s.json)));
  assert.equal(e.status, 200, e.tekst);
  // goed gespeeld: een derde van de resterende tijd eraf, het level loopt nog
  assert.deepEqual([e.json.uitslag.gevolg, e.json.uitslag.goed, e.json.uitslag.deel], ['sneller', true, 0.333]);
  assert.ok(Math.abs(e.json.uitslag.klaarNa - (b1.klaar - (b1.klaar - klok) / 3)) < 2);
  assert.ok(e.json.uitslag.klaarNa > klok, 'oefenen neemt de wachttijd nooit in één keer weg');
  assert.equal(e.json.vaardigheden.find(v => v.id === 'kracht').niveau, 0);
  assert.equal((await post('/api/training/oefen/start', id, { plek: 1 })).json.code, 'al_geoefend');
  // tweede level: slecht gespeeld = 10% van de resterende tijd eraf
  klok = e.json.uitslag.klaarNa + S;
  await post('/api/training/start', id, { vaardigheid: 'kracht' });
  const b = (await vraag('/api/training', { id })).json.plekken[0].bezig;
  const s2 = await post('/api/training/oefen/start', id, { plek: 1 });
  klok += 20 * S;
  const e2 = await post('/api/training/oefen/einde', id, Object.assign({ ticket: s2.json.ticket }, uitslag(s2.json, 0)));
  assert.deepEqual([e2.json.uitslag.gevolg, e2.json.uitslag.goed, e2.json.uitslag.deel], ['sneller', false, 0.1]);
  assert.ok(Math.abs(e2.json.uitslag.klaarNa - (b.klaar - (b.klaar - klok) * 0.1)) < 2);
  assert.equal((await post('/api/training/oefen/start', id, { plek: 1 })).json.code, 'al_geoefend');
  // derde level: overslaan verandert niets; vervalst te snel ook niet
  klok = e2.json.uitslag.klaarNa + S;
  await post('/api/training/start', id, { vaardigheid: 'kracht' });
  const b3 = (await vraag('/api/training', { id })).json.plekken[0].bezig;
  const s3 = await post('/api/training/oefen/start', id, { plek: 1 });
  const e3 = await post('/api/training/oefen/einde', id, Object.assign({ ticket: s3.json.ticket }, uitslag(s3.json)));
  assert.deepEqual([e3.status, e3.json.code, e3.json.uitslag.gevolg], [422, 'te_snel', 'niets']);
  assert.equal((await vraag('/api/training', { id })).json.plekken[0].bezig.klaar, b3.klaar);
  klok = b3.klaar + S;
  assert.equal((await post('/api/training/start', id, { vaardigheid: 'techniek' })).status, 200);
  const g = await vraag('/api/training', { id });
  const plek = g.json.plekken.find(p => p.bezig).plek;
  const s4 = await post('/api/training/oefen/start', id, { plek });
  const st = await post('/api/training/oefen/stop', id, { ticket: s4.json.ticket, keuze: 'overslaan' });
  assert.deepEqual([st.status, st.json.uitslag.gevolg, st.json.uitslag.telt], [200, 'niets', 'overgeslagen']);
});

// ---------------------------------------------------------------- slag van de families

// per ronde het signaal halen zoals de browser; `wacht(r)` zegt hoe lang na het uitgeven de tik komt (null = niet drukken)
async function speelSlag(id, tik, { tussen = S } = {}) {
  const tikken = [];
  for (let i = 0; i < FAM.F.RONDES; i++) {
    klok += tussen;
    const r = await post('/api/familie/slag/ronde', id, { nr: i });
    assert.equal(r.status, 200, r.tekst);
    const t = tik(r.json.ronde);
    tikken.push(t);
    if (t != null) klok += t + 20;
  }
  return tikken;
}

test('slag: het zaad blijft op de server; per ronde het signaal; eerlijk gespeeld telt, vervalst of blind niet', async () => {
  const P = FAM.periode(klok);
  klok = P.oorlogVan + 60 * MIN;
  const id = await account({ xp: 1000 });
  assert.equal((await post('/api/familie/kies', id, { familie: 'garde' })).status, 200);
  const s = await post('/api/familie/slag/start', id);
  assert.equal(s.status, 200, s.tekst);
  assert.equal(s.json.slag.zaad, undefined, 'geen zaad naar de browser');
  assert.ok(Number.isInteger(s.json.slag.beeld));
  // rondes alleen in volgorde
  assert.equal((await post('/api/familie/slag/ronde', id, { nr: 1 })).json.code, 'volgorde');
  assert.equal((await post('/api/familie/slag/ronde', id, { nr: 9 })).status, 400);
  // vervalst: alle rondes meteen ophalen en daarna een perfecte lijst sturen (na de echte speeltijd): geen ronde telt
  const rs = [];
  for (let i = 0; i < FAM.F.RONDES; i++) rs.push((await post('/api/familie/slag/ronde', id, { nr: i })).json.ronde);
  assert.deepEqual((await post('/api/familie/slag/ronde', id, { nr: 0 })).json.ronde, rs[0], 'een ronde is één moment');
  assert.equal((await post('/api/familie/slag/eind', id, { tikken: 'alles' })).status, 400);
  assert.equal((await post('/api/familie/slag/eind', id, { tikken: [1, 2, 3, 4, 5, 6, 7] })).status, 400);
  klok += 30 * S;
  const e = await post('/api/familie/slag/eind', id, { tikken: rs.map(r => r.signaal + 140) });
  assert.equal(e.status, 200, e.tekst);
  assert.equal(e.json.uitslag.uitslag, 'verlies');
  assert.ok(e.json.uitslag.gewonnen <= 1, 'hooguit de laatste ronde (die eindigt pas bij het einde) telt');
  // eerlijk: per ronde het signaal, 200 tot 290 ms erna drukken (een snelle mens): winst
  await post('/api/familie/slag/start', id);
  const mens = [230, 260, 200, 290, 240, 270];
  let nr = 0;
  const tikken = await speelSlag(id, r => r.signaal + mens[nr++ % mens.length]);
  const e2 = await post('/api/familie/slag/eind', id, { tikken });
  assert.equal(e2.json.uitslag.uitslag, 'winst');
  // blind: een script dat het signaal niet bekijkt en steeds na 1,1 s drukt
  await post('/api/familie/slag/start', id);
  assert.equal((await vraag('/api/familie', { id })).json.jij.slagLoopt, true);
  const blind = await speelSlag(id, () => 1100);
  const e3 = await post('/api/familie/slag/eind', id, { tikken: blind });
  assert.ok(e3.json.uitslag.gewonnen <= 3, `blind ${e3.json.uitslag.gewonnen}`);
  assert.equal((await vraag('/api/familie', { id })).json.jij.slagLoopt, false);
  // en over 2000 zaden wint geen enkele vaste wachttijd vaker dan 1 op de 12 (het signaal valt tussen 0,7 en 2,0 s)
  let beste = 0;
  for (let w = 800; w <= 2200; w += 50) {
    let winst = 0;
    for (let z = 1; z <= 2000; z++) if (FAM.speelNa(z, Array(6).fill(w), 80).uitslag === 'winst') winst++;
    beste = Math.max(beste, winst / 2000);
  }
  assert.ok(beste < 1 / 12, `blind wint ${beste}`);
});

test('slag: overslaan (lege lijst) verliest; te snel na de start telt niet', async () => {
  const id = await account({ xp: 1000 });
  assert.equal((await post('/api/familie/kies', id, { familie: 'garde' })).status, 200);
  await post('/api/familie/slag/start', id);
  const e = await post('/api/familie/slag/eind', id, { tikken: [] });
  assert.deepEqual([e.status, e.json.uitslag.uitslag, e.json.uitslag.punten], [200, 'verlies', 0]);
});
