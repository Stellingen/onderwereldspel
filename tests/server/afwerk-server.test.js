'use strict';
// Afwerkronde 2, tweede deel (A2-9): de besluiten van de groepseigenaar na de misbruikronde en de speeltest op desktop.
// Een echte server (server/index.js) op poort 3390 met de nep-klok en een eigen tijdelijke database.
//   1. GET /api/klus: per klus kans, buit, celS, celMeegaanS en beslag uit de server (Start, lijst en klusblad rekenen niets
//      meer zelf); beslag hooguit 3 × de hoogste buit; de start belooft dezelfde celS
//   2. proefweek: ook een VIP één keer; geen tweede; daarna weer VIP met de resterende VIP-tijd
//   3. familie: eisen 409 met de lijst; een vrije Onderbaas-stoel nemen (of de reden); `lid` per stoel
//   4. nachttaak: de bank bij, ook voor wie hem niet opent (de knokploeg komt)
//   5. beloningen op de rang van het moment van halen (rangOp); vermogensbelasting in bank en opstart; opslaan met gelijke
//      inhoud geeft geen conflict

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const M = require('../../server/db/migreer');
const { tijdelijkeDb, dbEnv, geheimenEnv, SOCKET, GEBRUIKER } = require('../hulp/omgeving');
const { startServer } = require('../hulp/server');
const { maakDb } = require('../../server/db/pool');
const opdracht = require('../../server/lib/opdracht');
const tegoed = require('../../server/lib/tegoed');
const lid = require('../../server/lib/lid');
const RANGEN = require('../../gedeeld/regels/rangen').RANGEN;
const MIS = require('../../gedeeld/regels/misdaden');
const E = require('../../gedeeld/regels/eenheden');

const POORT = 3390, DAG = 864e5;
const T = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ulid = () => Array.from(crypto.randomBytes(26), b => T[b & 31]).join('');
const WW = 'Kwartel-Vijver-' + crypto.randomBytes(4).toString('hex') + '!9';
let tdb, db, srv, URL;

test.before(async () => {
  tdb = await tijdelijkeDb('afwerk');
  await M.migreer(tdb.pool);
  db = maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: tdb.naam, naam: tdb.naam }, null, { connectionLimit: 4 });
  srv = await startServer({ poort: POORT, env: Object.assign({ NODE_ENV: 'test', OW_DEV: '0', OW_BETAAL: 'uit', OW_TEST: '1', OW_TEST_KLOK: '1' },
    dbEnv(tdb.naam), geheimenEnv()) });
  URL = srv.url;
  assert.ok(!srv.gestopt(), 'server start niet:\n' + srv.uitvoer().slice(-2000));
}, { timeout: 120000 });
test.after(async () => {
  if (srv) await srv.stop();
  if (db) await db.sluit();
  if (tdb) await tdb.weg();
});

const KOP = () => ({ 'content-type': 'application/json', origin: URL, 'x-ow': '1', 'sec-fetch-site': 'same-origin' });
async function vraag(pad, { cookie, body } = {}) {
  const headers = KOP();
  if (cookie) headers.cookie = cookie;
  const r = await fetch(URL + pad, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text();
  let json = null;
  try { json = JSON.parse(t); } catch (e) { json = null; }
  return { status: r.status, json, tekst: t.slice(0, 500) };
}
async function nieuw() {
  const naam = 'aw' + crypto.randomBytes(5).toString('hex');
  const r = await fetch(URL + '/api/registreer', { method: 'POST', headers: KOP(), body: JSON.stringify({ naam, ww: WW, maand: 3, jaar: 1990 }) });
  assert.equal(r.status, 201, await r.text());
  const cookie = r.headers.getSetCookie().map(c => c.split(';')[0]).filter(c => c.startsWith('ow=')).join('; ');
  const id = Number((await db.q('SELECT id FROM accounts WHERE naam = ?', [naam]))[0].id);
  return { id, cookie, get: p => vraag(p, { cookie }), post: (p, b = {}) => vraag(p, { cookie, body: Object.assign({ opdracht: ulid() }, b) }) };
}
const nu = async () => (await vraag('/api/test/klok')).json.nu;
const verder = async ms => { for (let x = ms; x > 0; x -= 7 * DAG) await vraag('/api/test/klok', { body: { verschuif_ms: Math.min(x, 7 * DAG) } }); };
async function boek(id, munt, bedrag, soort = 'correctie', t) {
  return opdracht.voer(db, { accountId: id, sleutel: null, route: 'test/afwerk', nu: t || await nu() }, o => o.boek(munt, bedrag, soort));
}
async function rang(id, r, t) {
  const x = await tegoed.lees(db, id);
  if (RANGEN[r].xp > x.xp) await boek(id, 'xp', RANGEN[r].xp - x.xp, 'correctie', t);
}

test('1. GET /api/klus: elk veld per klus van de server; beslag hooguit 3 × de hoogste buit; de start belooft dezelfde cel', async () => {
  const a = await nieuw();
  await rang(a.id, 6);
  await db.q('UPDATE klus_ticket SET status = status WHERE account_id = ?', [a.id]);
  const r = await a.get('/api/klus');
  assert.equal(r.status, 200, r.tekst);
  const k = r.json.klussen;
  const eigen = MIS.KLUSSEN.filter(x => x.rang <= 6);
  for (const x of eigen) {
    const v = k[x.id];
    assert.ok(v, 'klus ' + x.id);
    for (const veld of ['kansSnel', 'kansVoor', 'spelVan', 'spelTot', 'celS', 'celMeegaanS', 'beslag']) assert.equal(typeof v[veld], 'number', x.id + ' ' + veld);
    for (const veld of ['buitSnel', 'buitSpel']) assert.ok(Array.isArray(v[veld]) && v[veld].length === 2 && v[veld][0] <= v[veld][1], x.id + ' ' + veld);
    assert.ok(v.spelVan <= v.spelTot);
    assert.equal(v.celMeegaanS, Math.round(v.celS * 0.8));
  }
  // beslag: 5% van wat je bij je hebt, maar nooit meer dan 3 × de hoogste buit van de klus
  const x = eigen.find(y => y.cel > 0);
  assert.ok(x, 'een klus met cel');
  const klein = r.json.klussen[x.id];
  assert.equal(klein.beslag, Math.min(Math.floor((await tegoed.lees(db, a.id)).zwart * 0.05), 3 * klein.hoogsteBuit));
  await boek(a.id, 'zwart', 1e12);
  const rijk = (await a.get('/api/klus')).json.klussen[x.id];
  assert.equal(rijk.beslag, 3 * rijk.hoogsteBuit);
  assert.ok(rijk.beslag < Math.floor(1e12 * 0.05));
  // de start van een klus legt hetzelfde vooruitzicht vast
  const s = await a.post('/api/klus/start', { klus: x.id });
  if (s.status === 200) {
    assert.equal(s.json.vooruitzicht.celS, rijk.celS);
    assert.equal(s.json.vooruitzicht.beslagMax, 3 * rijk.hoogsteBuit);
  }
});

test('2. proefweek: ook een VIP één keer; geen tweede; daarna VIP met de resterende VIP-tijd', async () => {
  const a = await nieuw();
  await rang(a.id, 4);
  const t0 = await nu();
  await lid.toekennen(db, { accountId: a.id, tier: 'vip', van: t0, dagen: 10, bron: 'beheer', reden: 'test', nu: t0 });
  const voor = await lid.stand(db, a.id, t0);
  assert.equal(voor.tier, 'vip');
  const p = await a.post('/api/lid/proef');
  assert.equal(p.status, 200, p.tekst);
  assert.equal((await lid.stand(db, a.id, await nu())).tier, 'hr');
  const twee = await a.post('/api/lid/proef');
  assert.deepEqual([twee.status, twee.json.code], [409, 'al_hr']);
  await verder(7 * DAG + 60e3);
  const na = await lid.stand(db, a.id, await nu());
  assert.equal(na.tier, 'vip');
  assert.equal(na.tot, voor.tot + 7 * DAG, 'de VIP-tijd onder de proefweek komt erachter');
  const drie = await a.post('/api/lid/proef');
  assert.deepEqual([drie.status, drie.json.code], [409, 'proef_gebruikt']);
});

test('3. familie: eisen 409 met de lijst; een vrije Onderbaas-stoel nemen of de reden; lid per stoel', async () => {
  const a = await nieuw();
  await rang(a.id, 19);
  const k = await a.post('/api/familie/kies', { familie: 'erven' });
  assert.deepEqual([k.status, k.json.code], [409, 'eisen']);
  assert.ok(Array.isArray(k.json.eisen) && k.json.eisen.length > 0);
  assert.equal((await a.post('/api/familie/kies', { familie: 'garde' })).status, 200);
  // een week oud account nodig: eerst de reden (gemaakt op de klok van de server, die in deze test al verder staat)
  await db.q('UPDATE accounts SET gemaakt_op = ? WHERE id = ?', [new Date(await nu()), a.id]);
  const jong = await a.post('/api/familie/stoel', { stoel: 'onder1' });
  assert.deepEqual([jong.status, jong.json.code], [403, 'account_te_jong']);
  await db.q('UPDATE accounts SET gemaakt_op = gemaakt_op - INTERVAL 8 DAY WHERE id = ?', [a.id]);
  await db.q("UPDATE fam_stoel SET account_id = NULL WHERE familie_id = 'garde' AND stoel = 'onder1'");
  const ok = await a.post('/api/familie/stoel', { stoel: 'onder1' });
  assert.equal(ok.status, 200, ok.tekst);
  assert.equal((await db.q("SELECT account_id FROM fam_stoel WHERE familie_id = 'garde' AND stoel = 'onder1'"))[0].account_id, a.id);
  assert.equal((await a.post('/api/familie/stoel', { stoel: 'onder2' })).json.code, 'al_stoel');
  const g = await a.get('/api/familie');
  const garde = g.json.families.find(f => f.id === 'garde');
  const zit = garde.onderbazen.find(x => x && !x.computer);
  assert.ok(zit && zit.lid === 'gratis', JSON.stringify(garde.onderbazen));
});

test('4. nachttaak: de bank bij, ook voor wie de bank niet opent (de knokploeg komt)', async () => {
  const a = await nieuw();
  await rang(a.id, 4);
  const l = await a.post('/api/bank/lening', { soort: 'woeker', bedrag: 1000000 });
  assert.equal(l.status, 200, l.tekst);
  await verder(8 * DAG);
  const nacht = require('../../server/taken/nacht');
  await nacht.doe({ db, log: null }, await nu());
  const rij = (await db.q("SELECT status, open_bedrag FROM lening WHERE account_id = ? AND soort = 'woeker'", [a.id]))[0];
  assert.equal(rij.status, 'achterstand', 'de knokploeg kwam zonder dat de speler de bank opende');
  assert.ok((await db.q("SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ? AND soort = 'woeker_aflos'", [a.id]))[0].n > 0);
});

test('5. beloning op de rang van het moment van halen; belasting vooraf in bank en opstart; opslaan met gelijke inhoud', async () => {
  const doelen = require('../../server/routes/doelen');
  const a = await nieuw();
  const t1 = await nu();
  await rang(a.id, 2, t1);
  await rang(a.id, 12, t1 + 5 * DAG);
  assert.equal(await doelen.rangOp(db, a.id, t1 + DAG, 12), 2, 'een dag na rang 2: rang 2');
  assert.equal(await doelen.rangOp(db, a.id, t1 + 6 * DAG, 12), 12);
  assert.equal(await doelen.rangOp(db, a.id, t1 + 6 * DAG, 5), 5, 'nooit hoger dan nu');
  // belasting
  const b = await a.get('/api/bank');
  assert.equal(b.status, 200, b.tekst);
  for (const v of ['bedrag', 'vermogen', 'vrijstelling', 'moment']) assert.equal(typeof b.json.belasting[v], 'number', v);
  const o = (await a.get('/api/spel/opstart')).json;
  assert.equal(typeof o.belasting.bedrag, 'number');
  assert.equal(o.belasting.vrijstelling, E.centen(30 * E.I((await tegoed.lees(db, a.id)).rang)));
  // opslaan: dezelfde inhoud met een oude rev (keepalive van de vorige pagina na herladen) is geen conflict
  const st = o.stand;
  const r1 = await a.post('/api/spel/bewaar', { rev_basis: o.rev, stand: st });
  assert.equal(r1.status, 200, r1.tekst);
  const r2 = await a.post('/api/spel/bewaar', { rev_basis: o.rev, stand: st });
  assert.deepEqual([r2.status, r2.json.rev], [200, r1.json.rev]);
  const anders = JSON.parse(JSON.stringify(st));
  anders.inst = Object.assign({}, anders.inst, { zuinig: !(anders.inst && anders.inst.zuinig) });
  const r3 = await a.post('/api/spel/bewaar', { rev_basis: o.rev, stand: anders });
  assert.deepEqual([r3.status, r3.json.code], [409, 'rev']);
});

test('6. statusbezit: kopen met wit, idempotent, niet te verkopen, geen vermogen; titel, rand en de ranglijst Aanzien', async () => {
  const STATUS = require('../../gedeeld/data/status');
  const belasting = require('../../server/lib/belasting');
  const a = await nieuw();
  await rang(a.id, 12);
  const boot = STATUS.ding('speedboot');
  // hertest punt 10: de prijs is 20 × I(12) afgerond op twee cijfers (eerder het ruwe getal, € 4.659.617); prijs en rand
  // lopen samen op door de hele lijst
  assert.equal(boot.prijs, 470000000);
  assert.ok(Math.abs(boot.prijs - E.centen(20 * E.I(12))) / boot.prijs < 0.05);
  const RANDEN = ['brons', 'zilver', 'goud', 'platina', 'diamant'];
  STATUS.lijst().forEach((d, i, l) => {
    if (i) assert.ok(d.prijs > l[i - 1].prijs, `${d.id} is duurder dan ${l[i - 1].id}`);
    if (i) assert.ok(RANDEN.indexOf(d.rand) > RANDEN.indexOf(l[i - 1].rand), `${d.id} heeft een hogere rand`);
    assert.equal(d.prijs % 100, 0);
    assert.ok(/^\d{2}0*$/.test(String(d.prijs / 100)), `${d.id}: ${d.prijs / 100} is rond`);
  });
  // te lage rang, onbekend, te weinig geld
  assert.equal((await a.post('/api/bezit/status/koop', { ding: 'jacht' })).json.code, 'rang_te_laag');
  assert.equal((await a.post('/api/bezit/status/koop', { ding: 'raket' })).status, 400);
  assert.equal((await a.post('/api/bezit/status/koop', { ding: 'speedboot' })).json.code, 'te_weinig');
  await boek(a.id, 'bank', boot.prijs + 500);
  const v0 = (await belasting.vermogen(db, a.id, await nu())).totaal;
  // dezelfde opdracht drie keer tegelijk: één koop
  const sleutel = ulid();
  const r = await Promise.all([1, 2, 3].map(() => vraag('/api/bezit/status/koop', { cookie: a.cookie, body: { ding: 'speedboot', opdracht: sleutel } })));
  assert.deepEqual(r.map(x => x.status), [200, 200, 200]);
  assert.equal((await tegoed.lees(db, a.id)).bank, 500);
  assert.equal((await db.q("SELECT COUNT(*) AS n FROM grootboek WHERE account_id = ? AND soort = 'status'", [a.id]))[0].n, 1);
  assert.equal((await a.post('/api/bezit/status/koop', { ding: 'speedboot' })).json.code, 'al_van_jou');
  // het overzicht bij Bezit, de titel en de rand
  const bz = (await a.get('/api/bezit')).json.status;
  assert.deepEqual([bz.titel, bz.rand, bz.terug], ['Kapitein', 'brons', 0]);
  assert.equal(bz.lijst.find(x => x.id === 'speedboot').aantal, 1);
  // geen vermogen: de belasting ziet het geld als uitgegeven
  const v1 = (await belasting.vermogen(db, a.id, await nu())).totaal;
  assert.ok(v1 <= v0 - boot.prijs + 1, `vermogen ${v0} → ${v1}`);
  // niet te verkopen: er is geen route voor
  assert.equal((await a.post('/api/bezit/status/verkoop', { ding: 'speedboot' })).status, 404);
  // profiel en ranglijst
  const p = await a.post('/api/profiel/persoon', { persoon: require('../../gedeeld/persoon/persoon').willekeurig(3), straatnaam: 'Boot ' + crypto.randomBytes(2).toString('hex') });
  assert.equal(p.status, 200, p.tekst);
  const pr = await a.get('/api/profiel/' + encodeURIComponent(p.json.straatnaam));
  assert.deepEqual([pr.json.titel, pr.json.rand], ['Kapitein', 'brons']);
  await require('../../server/taken/ranglijst').doe({ db }, await nu());
  const lijst = await a.get('/api/ranglijst?lijst=aanzien');
  assert.equal(lijst.status, 200, lijst.tekst);
  const rij = (lijst.json.rijen || lijst.json.lijst || []).find(x => x.naam === p.json.straatnaam) || lijst.json.jij;
  assert.ok(rij, JSON.stringify(lijst.json).slice(0, 300));
  assert.equal(rij.waarde, boot.prijs);
});

test('7. de foutpagina van het spel: stijl met de nonce (binnen de CSP), geen inline script, een knop terug', () => {
  const { foutPagina } = require('../../server/routes/spel');
  const h = foutPagina('n0nce', 'Het spel kon niet starten', 'Er zit een fout in een bestand.');
  assert.match(h, /<style nonce="n0nce">/);
  assert.ok(!/<script/.test(h), 'geen script');
  assert.ok(!/style="/.test(h), 'geen stijl in een attribuut');
  assert.match(h, /<a class="knop" href="\/game">Opnieuw proberen<\/a>/);
  assert.match(h, /href="\/">Naar de voorpagina/);
  const g = foutPagina('x', 'Dit account is gesloten', 'Reden: test.', '', { href: '/contact', tekst: 'Contact opnemen' });
  assert.match(g, /href="\/contact">Contact opnemen/);
  assert.ok(!foutPagina('"><script>', 'a', 'b').includes('"><script>'), 'de nonce wordt ontsnapt');
});

test('8. "Wie ben jij?" is wat je draagt: startkleren in de kast, niet aan; kast in de opstart, mailBekend, stoel per onderbaas', async () => {
  const a = await nieuw();
  const p = await a.post('/api/profiel/persoon', { persoon: require('../../gedeeld/persoon/persoon').willekeurig(8), straatnaam: 'Kast ' + crypto.randomBytes(2).toString('hex') });
  assert.equal(p.status, 200, p.tekst);
  // de eerste klus is gedaan (de achtergrond kan pas daarna)
  await db.q(`INSERT INTO klus_ticket (id, account_id, soort, ref, bron, zaad, start_op, status, klaar_op) VALUES (?, ?, 'klus', 'bedelen', 'klik', 1, ?, 'klaar', ?)`,
    [crypto.randomBytes(13).toString('hex'), a.id, new Date(await nu()), new Date(await nu())]);
  const k = await a.post('/api/achtergrond/kies', { achtergrond: 'zakkenroller' });
  assert.equal(k.status, 200, k.tekst);
  assert.ok(k.json.startkleren.length > 0, 'de startkleren komen in de kast');
  const o = (await a.get('/api/spel/opstart')).json;
  assert.deepEqual(o.kast.aan, {}, 'niet vanzelf aan: je draagt wat je in "Wie ben jij?" koos (de basiskleding)');
  assert.ok(o.kast.toon && typeof o.kast.toon === 'object');
  const u = (await a.get('/api/uitrusting')).json;
  assert.ok(JSON.stringify(u).includes(k.json.startkleren[0].stuk), 'de stukken liggen in de kast');
  // lid: mailBekend
  const l = (await a.get('/api/lid')).json;
  assert.equal(l.mailBekend, false);
  await db.q('UPDATE accounts SET email = ?, email_ok_op = NOW() WHERE id = ?', [`kast${a.id}@voorbeeld.nl`, a.id]);
  assert.equal((await a.get('/api/lid')).json.mailBekend, true);
  // familie: stoel per onderbaas
  const f = (await a.get('/api/familie')).json.families;
  for (const fam of f) for (const ob of fam.onderbazen) assert.ok(ob.stoel === 'onder1' || ob.stoel === 'onder2', JSON.stringify(ob));
  assert.ok(f.some(x => Array.isArray(x.vrijeStoelen)));
});
