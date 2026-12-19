'use strict';
// M0-07: beheer-basis op een eigen server (poort 3251, eigen database, bekende geheimen voor maak-beheerder.js).
// - maak-beheerder.js maakt een account met geboortemaand, geeft de rol en een TOTP-geheim (versleuteld met OW_SLEUTEL);
// - beheer zonder TOTP komt nergens: geen code, foute code, oude code, account zonder geheim, een gewone speler en een
//   spelerssessie op /api/beheer/* krijgen allemaal niets;
// - met wachtwoord en code: aparte sessie (owb, SameSite=Strict), spelers zoeken, opnieuw bevestigen, uitloggen.
// M2-13: het paneel (tweede test, poort 3252): de pagina, elke handeling met reden, bevestiging en CSRF, alles in beheer_log,
// spelers bekijken met grootboek en filter, sessies, ban, verdacht, terugdraaien, signalen, lidmaatschap, codes, taken,
// cijfers, logboek; en in geen enkel antwoord een hash of geheim.

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const M = require('../../server/db/migreer');
const TOTP = require('../../server/lib/totp');
const { STARTGELD_CENT } = require('../../gedeeld/regels/eenheden');
const { tijdelijkeDb, dbEnv, geheimenEnv } = require('../hulp/omgeving');
const { startServer, schoneEnv } = require('../hulp/server');

const SCRIPT = path.join(__dirname, '..', '..', 'scripts', 'maak-beheerder.js');
const ZELF = { 'Content-Type': 'application/json', 'X-OW': '1', 'Sec-Fetch-Site': 'same-origin' };
const WW = 'lange zin voor de chef hier';

function maakBeheerder(env, args, extra = {}) {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { env: schoneEnv(Object.assign({}, env, extra)), encoding: 'utf8', timeout: 30000 });
  return { code: r.status, uit: r.stdout + r.stderr };
}

const koekje = r => r.headers.getSetCookie().map(c => c.split(';')[0]).filter(c => !/=$/.test(c)).join('; ');

test('beheer: TOTP verplicht, aparte sessie, spelers zoeken', async t => {
  const db = await tijdelijkeDb('beh');
  await M.migreer(db.pool);
  const env = Object.assign(geheimenEnv(), dbEnv(db.naam), { OW_DEV: '0' });
  const s = await startServer({ poort: 3251, env });
  t.after(async () => { await s.stop(); await db.weg(); });
  const post = (pad, lijf, koppen = {}) => fetch(s.url + pad, { method: 'POST', headers: Object.assign({}, ZELF, koppen), body: JSON.stringify(lijf || {}) });
  const get = (pad, koppen = {}) => fetch(s.url + pad, { headers: koppen });

  // --- het script
  const zonderGeboren = maakBeheerder(env, ['Baas'], { OW_BEHEER_WW: WW });
  assert.equal(zonderGeboren.code, 1);
  assert.match(zonderGeboren.uit, /--geboren JJJJ-MM/);
  const teJong = maakBeheerder(env, ['Baas', '--geboren', `${new Date().getUTCFullYear() - 17}-01`], { OW_BEHEER_WW: WW });
  assert.equal(teJong.code, 1);
  const zonderSleutel = maakBeheerder(Object.assign({}, env, { OW_SLEUTEL: '' }), ['Baas', '--geboren', '1980-04'], { OW_BEHEER_WW: WW });
  assert.equal(zonderSleutel.code, 1);
  assert.match(zonderSleutel.uit, /OW_SLEUTEL/);
  const goed = maakBeheerder(env, ['Baas', '--geboren', '1980-04'], { OW_BEHEER_WW: WW });
  assert.equal(goed.code, 0, goed.uit);
  assert.ok(!goed.uit.includes(WW), 'wachtwoord niet in de uitvoer');
  const geheim = TOTP.uitBase32(/sleutel: ([A-Z2-7]+)/.exec(goed.uit)[1]);
  assert.match(goed.uit, /otpauth:\/\/totp\/Onderwereld%3ABaas\?secret=/);
  const [[acc]] = await db.pool.query("SELECT id, rol, geboren, totp_geheim FROM accounts WHERE naam_klein = 'baas'");
  assert.equal(acc.rol, 'beheer');
  assert.equal(acc.geboren.toISOString().slice(0, 10), '1980-04-01');
  assert.ok(!Buffer.from(acc.totp_geheim).includes(geheim), 'geheim versleuteld opgeslagen');

  // --- een gewone speler en een beheerder zonder TOTP
  const sp = await post('/api/registreer', { naam: 'Speler_een', ww: 'paars konijn op de fiets', maand: 6, jaar: '1990' });
  assert.equal(sp.status, 201);
  const spelerCookie = koekje(sp);
  for (const pad of ['/api/beheer/ik', '/api/beheer/spelers?q=baas']) {
    const r = await get(pad, { Cookie: spelerCookie });
    assert.equal(r.status, 401, `spelerssessie op ${pad}`);
    assert.equal((await r.json()).code, 'beheer_inloggen');
  }
  // spelerstoken in de beheercookie: ook niets
  const spelerToken = /ow=([^;]+)/.exec(spelerCookie)[1];
  assert.equal((await get('/api/beheer/ik', { Cookie: `owb=${spelerToken}` })).status, 401);
  assert.equal((await get('/api/beheer/bestaat-niet')).status, 401, 'ook onbekende beheeradressen');
  assert.equal((await post('/api/beheer/inloggen', { naam: 'Speler_een', ww: 'paars konijn op de fiets', code: TOTP.code(geheim) })).status, 401, 'speler');
  await db.pool.query("UPDATE accounts SET rol = 'beheer' WHERE naam_klein = 'speler_een'");
  // beheerrol zonder TOTP-geheim: geen sessie; met het juiste wachtwoord alleen de vraag om de app te koppelen (beheer-eigenaar.test.js)
  const zonder = await post('/api/beheer/inloggen', { naam: 'Speler_een', ww: 'paars konijn op de fiets', code: '000000' });
  assert.equal(zonder.status, 409, 'beheerrol zonder TOTP-geheim');
  assert.equal((await zonder.json()).code, 'totp_koppelen');
  assert.equal(zonder.headers.getSetCookie().length, 0);
  assert.equal((await post('/api/beheer/inloggen', { naam: 'Speler_een', ww: 'verkeerd wachtwoord hier', code: '' })).status, 401);
  assert.equal((await get('/api/beheer/ik', { Cookie: spelerCookie })).status, 401, 'rol beheer met spelerssessie');

  // --- inloggen zonder of met een foute code
  assert.equal((await post('/api/beheer/inloggen', { naam: 'Baas', ww: WW })).status, 400, 'zonder code');
  const andere = TOTP.codeVoorStap(geheim, Math.floor(Date.now() / 30000) + 5);
  const fout = await post('/api/beheer/inloggen', { naam: 'Baas', ww: WW, code: andere });
  assert.equal(fout.status, 401);
  assert.equal(fout.headers.getSetCookie().length, 0);
  assert.equal((await post('/api/beheer/inloggen', { naam: 'Baas', ww: 'verkeerd wachtwoord', code: TOTP.code(geheim) })).status, 401);
  // CSRF geldt ook hier
  assert.equal((await post('/api/beheer/inloggen', { naam: 'Baas', ww: WW, code: TOTP.code(geheim) }, { 'Sec-Fetch-Site': 'cross-site' })).status, 403);

  // --- goed: aparte sessie met SameSite=Strict. Codes van de stappen N-1, N en N+1 gelden nu allemaal; elke code werkt
  // één keer en daarna alleen een latere. Begin dus vroeg in een stap, zodat N-1 de hele test geldig blijft.
  const inStap = (Date.now() / 1000) % 30;
  if (inStap > 18) await new Promise(r => setTimeout(r, (30 - inStap) * 1000 + 50));
  const N = Math.floor(Date.now() / 30000);
  const code = TOTP.codeVoorStap(geheim, N - 1);
  const ok = await post('/api/beheer/inloggen', { naam: 'Baas', ww: WW, code });
  assert.equal(ok.status, 200, await ok.clone().text());
  const c = ok.headers.getSetCookie().find(x => x.startsWith('owb='));
  assert.ok(c); assert.match(c, /HttpOnly/); assert.match(c, /SameSite=Strict/); assert.match(c, /Max-Age=43200/);
  const beheer = { Cookie: c.split(';')[0] };
  assert.equal((await post('/api/beheer/inloggen', { naam: 'Baas', ww: WW, code })).status, 401, 'dezelfde code werkt één keer');
  const ik = await get('/api/beheer/ik', beheer);
  assert.equal(ik.status, 200);
  assert.equal(ik.headers.get('cache-control'), 'no-store');
  assert.equal(ik.headers.get('x-robots-tag'), 'noindex');
  assert.deepEqual(await ik.json(), { naam: 'Baas', rol: 'beheer', bevestigd_tot: null });
  // de beheercookie is geen spelerssessie
  assert.equal((await get('/api/ik', { Cookie: `ow=${/owb=([^;]+)/.exec(c)[1]}` })).status, 401);

  // --- spelers zoeken
  const zoek = async q => (await (await get('/api/beheer/spelers?q=' + encodeURIComponent(q), beheer)).json()).spelers;
  assert.deepEqual((await zoek('speler')).map(x => x.naam), ['Speler_een']);
  assert.deepEqual((await zoek('Speler e')).map(x => x.naam), ['Speler_een'], 'op straatnaam');
  assert.deepEqual((await zoek('#' + acc.id)).map(x => x.naam), ['Baas']);
  assert.deepEqual(await zoek('%'), [], 'jokers tellen niet');
  assert.deepEqual(await zoek(''), []);
  const een = (await zoek('speler'))[0];
  assert.deepEqual(Object.keys(een).sort(), ['geld', 'gemaakt_op', 'gezien_op', 'id', 'naam', 'rang', 'rol', 'status', 'straatnaam', 'tier', 'verdacht']);

  // --- opnieuw bevestigen (gevoelige acties 15 minuten)
  assert.equal((await post('/api/beheer/bevestig', { code: '123456' }, beheer)).status, 401);
  const volgende = TOTP.codeVoorStap(geheim, N);
  const bev = await post('/api/beheer/bevestig', { code: volgende }, beheer);
  assert.equal(bev.status, 200);
  const tot = new Date((await bev.json()).bevestigd_tot).getTime();
  assert.ok(tot > Date.now() + 14 * 60e3 && tot <= Date.now() + 15 * 60e3 + 1000);
  const [log] = await db.pool.query('SELECT actie FROM beheer_log WHERE door = ? ORDER BY id', [acc.id]);
  assert.deepEqual(log.map(r => r.actie), ['rol', 'inloggen', 'bevestig']);

  // --- 1 uur stil of 12 uur oud: weg
  await db.pool.query("UPDATE sessies SET gezien_op = UTC_TIMESTAMP(3) - INTERVAL 61 MINUTE WHERE soort = 'beheer'");
  assert.equal((await get('/api/beheer/ik', beheer)).status, 401, 'een uur stil');

  // --- opnieuw inloggen en uitloggen
  assert.equal((await post('/api/beheer/inloggen', { naam: 'Baas', ww: WW, code: volgende })).status, 401, 'al gebruikt bij bevestigen');
  const opnieuw = await post('/api/beheer/inloggen', { naam: 'Baas', ww: WW, code: TOTP.codeVoorStap(geheim, N + 1) });
  assert.equal(opnieuw.status, 200);
  const b2 = { Cookie: opnieuw.headers.getSetCookie().find(x => x.startsWith('owb=')).split(';')[0] };
  assert.equal((await post('/api/beheer/uitloggen', {}, b2)).status, 200);
  assert.equal((await get('/api/beheer/ik', b2)).status, 401);

  // --- een nieuw geheim via het script maakt oude beheersessies ongeldig
  const ander = maakBeheerder(env, ['Speler_een', '--eigenaar']);
  assert.equal(ander.code, 0, ander.uit);
  const [[sp1]] = await db.pool.query("SELECT rol, totp_geheim IS NOT NULL AS t FROM accounts WHERE naam_klein = 'speler_een'");
  assert.equal(sp1.rol, 'eigenaar'); assert.equal(sp1.t, 1);
  assert.ok(!s.uitvoer().includes(WW));
});

// ---------------------------------------------------------------------------------------------------- M2-13 het paneel
const { tx } = require('../../server/db/tx');
const { boek } = require('../../server/lib/boek');
const signalenLib = require('../../server/lib/signalen');
const TIJD = require('../../gedeeld/tijd');

test('beheerpaneel: lezen, handelingen met reden en bevestiging, logboek, geen geheimen', async t => {
  const db = await tijdelijkeDb('behp');
  await M.migreer(db.pool);
  const env = Object.assign(geheimenEnv(), dbEnv(db.naam), { OW_DEV: '0' });
  const s = await startServer({ poort: 3252, env });
  t.after(async () => { await s.stop(); await db.weg(); });
  const antwoorden = [];
  const bewaar = async r => { const tekst = await r.clone().text(); antwoorden.push(tekst); return r; };
  const post = (pad, lijf, koppen = {}) => fetch(s.url + pad, { method: 'POST', headers: Object.assign({}, ZELF, koppen), body: JSON.stringify(lijf || {}) }).then(bewaar);
  const get = (pad, koppen = {}) => fetch(s.url + pad, { headers: koppen }).then(bewaar);
  const q = (sql, p) => db.pool.query(sql, p).then(r => r[0]);

  const uit = maakBeheerder(env, ['Opzichter', '--geboren', '1979-02'], { OW_BEHEER_WW: WW });
  assert.equal(uit.code, 0, uit.uit);
  const geheim = TOTP.uitBase32(/sleutel: ([A-Z2-7]+)/.exec(uit.uit)[1]);
  const [[chef]] = await db.pool.query("SELECT id FROM accounts WHERE naam_klein = 'opzichter'");

  // een speler met een sessie, wat geld, een klusboeking en een signaal
  const SPELER_WW = 'blauwe tram door de nacht';
  const reg = await post('/api/registreer', { naam: 'Proef_speler', ww: SPELER_WW, maand: 3, jaar: '1992' });
  assert.equal(reg.status, 201);
  const spelerCookie = koekje(reg);
  const [[sp]] = await db.pool.query("SELECT id FROM accounts WHERE naam_klein = 'proef_speler'");
  await q("UPDATE accounts SET email = 'proef.speler@voorbeeld.nl' WHERE id = ?", [sp.id]);
  await tx(db.pool, c => boek(c, sp.id, 'zwart', 50000, 'klus', { ref: 'kaartje-1', herkomst: 'server' }));
  await tx(db.pool, c => boek(c, sp.id, 'xp', 40, 'klus_xp', { ref: 'kaartje-1', herkomst: 'server' }));
  await signalenLib.schrijf(db.pool, { accountId: sp.id, soort: 'invariant', detail: 'proef: boven de grens', getallen: { geboekt: 50000, toegestaan: 9000 } });

  // --- de pagina
  const pagina = await get('/beheer');
  assert.equal(pagina.status, 200);
  const html = await pagina.text();
  const scripts = [...html.matchAll(/<script src="\/beheer\/([a-z0-9-]+\.js)" defer><\/script>/g)].map(m => m[1]);
  assert.equal(scripts[0], 'kern.js', 'kern eerst');
  for (const f of ['spelers.js', 'signalen.js', 'lidmaatschap.js', 'codes.js', 'taken.js', 'cijfers.js', 'logboek.js']) assert.ok(scripts.includes(f), f);
  assert.ok(!/<script>/.test(html), 'geen inline script');
  assert.match(pagina.headers.get('content-security-policy'), /script-src 'self'/);
  assert.equal(pagina.headers.get('cache-control'), 'no-store');
  const kern = await get('/beheer/kern.js');
  assert.equal(kern.status, 200);
  assert.match(kern.headers.get('content-type'), /javascript/);
  assert.ok(!/\bconfirm\(|\balert\(/.test(await kern.text()), 'geen confirm of alert');
  assert.equal((await get('/beheer/beheer.css')).status, 200);
  assert.equal((await get('/beheer/index.html')).status, 404, 'alleen js en css los');
  assert.equal((await get('/beheer/..%2Fpackage.json')).status, 404);
  const oud = await fetch(s.url + '/admin', { redirect: 'manual' });
  assert.equal(oud.status, 301);
  assert.equal(new URL(oud.headers.get('location'), s.url).pathname, '/beheer');

  // --- zonder beheersessie: niets
  for (const pad of [`/api/beheer/speler/${sp.id}`, `/api/beheer/speler/${sp.id}/grootboek`, '/api/beheer/signalen', '/api/beheer/lidmaatschap',
    '/api/beheer/taken', '/api/beheer/cijfers', '/api/beheer/log']) {
    assert.equal((await get(pad, { Cookie: spelerCookie })).status, 401, pad);
  }
  assert.equal((await post('/api/beheer/speler/verdacht', { account: sp.id, aan: true, reden: 'proef' }, { Cookie: spelerCookie })).status, 401);

  // --- inloggen
  const inStap = (Date.now() / 1000) % 30;
  if (inStap > 18) await new Promise(r => setTimeout(r, (30 - inStap) * 1000 + 50));
  const N = Math.floor(Date.now() / 30000);
  const inl = await post('/api/beheer/inloggen', { naam: 'Opzichter', ww: WW, code: TOTP.codeVoorStap(geheim, N - 1) });
  assert.equal(inl.status, 200);
  const B = { Cookie: inl.headers.getSetCookie().find(x => x.startsWith('owb=')).split(';')[0] };
  const bpost = (pad, lijf, koppen = {}) => post(pad, lijf, Object.assign({}, B, koppen));
  const bget = pad => get(pad, B);

  // --- lezen: spelers en één speler
  const recent = await (await bget('/api/beheer/spelers?lijst=recent')).json();
  assert.ok(recent.spelers.some(x => x.id === sp.id));
  const rij = recent.spelers.find(x => x.id === sp.id);
  assert.equal(rij.geld, STARTGELD_CENT + 50000, 'startgeld plus de klus');
  const d = await (await bget('/api/beheer/speler/' + sp.id)).json();
  assert.equal(d.account.straatnaam.length > 0, true);
  assert.equal(d.account.email, 'p•••@voorbeeld.nl', 'e-mail half');
  assert.equal(d.tegoed.zwart, STARTGELD_CENT + 50000);
  assert.equal(d.tegoed.xp, 40);
  assert.equal(d.sessies.length, 1);
  assert.equal(d.sessies[0].soort, 'spel');
  assert.match(d.sessies[0].sleutel, /^[0-9a-f]{16}$/);
  assert.equal(d.signalen.length, 1);
  assert.equal(d.lid.tier, 'gratis');
  assert.equal((await bget('/api/beheer/speler/999999')).status, 404);
  assert.equal((await bget('/api/beheer/speler/abc')).status, 400);

  // grootboek met filter
  const gb = async qs => (await (await bget(`/api/beheer/speler/${sp.id}/grootboek${qs}`)).json());
  const alles = await gb('');
  assert.deepEqual(alles.regels.map(r => r.soort).sort(), ['klus', 'klus_xp', 'start']);
  assert.deepEqual((await gb('?soort=klus')).regels.map(r => r.bedrag), [50000]);
  assert.deepEqual((await gb('?munt=xp')).regels.map(r => r.soort), ['klus_xp']);
  assert.equal((await gb('?herkomst=beheer')).regels.length, 0);
  assert.equal((await gb('?van=' + new Date(Date.now() + 60e3).toISOString())).regels.length, 0);
  const eerste = await gb('?n=1');
  assert.equal(eerste.regels.length, 1); assert.equal(eerste.meer, true);
  assert.equal((await gb('?n=5&voor=' + eerste.regels[0].id)).regels.length, 2, 'verder bladeren');
  assert.equal((await bget(`/api/beheer/speler/${sp.id}/grootboek?soort=bestaatniet`)).status, 400);

  // --- elke handeling: bevestiging, reden, CSRF
  const verdacht = { account: sp.id, aan: true, reden: 'tempo te hoog bij klussen' };
  const nietBev = await bpost('/api/beheer/speler/verdacht', verdacht);
  assert.equal(nietBev.status, 403);
  assert.equal((await nietBev.json()).code, 'bevestig');
  assert.equal((await bpost('/api/beheer/bevestig', { code: TOTP.codeVoorStap(geheim, N) })).status, 200);
  assert.equal((await bpost('/api/beheer/speler/verdacht', { account: sp.id, aan: true })).status, 400, 'zonder reden');
  assert.equal((await bpost('/api/beheer/speler/verdacht', { account: sp.id, aan: true, reden: 'ab' })).status, 400, 'te korte reden');
  assert.equal((await bpost('/api/beheer/speler/verdacht', Object.assign({ extra: 1 }, verdacht))).status, 400, 'onbekend veld');
  assert.equal((await bpost('/api/beheer/speler/verdacht', verdacht, { 'Sec-Fetch-Site': 'cross-site' })).status, 403, 'CSRF');
  assert.equal((await bpost('/api/beheer/speler/verdacht', verdacht, { 'X-OW': '' })).status, 403, 'zonder X-OW');
  assert.equal((await q('SELECT verdacht FROM accounts WHERE id = ?', [sp.id]))[0].verdacht, 0, 'niets veranderd');

  // verdacht aan en uit
  assert.equal((await bpost('/api/beheer/speler/verdacht', verdacht)).status, 200);
  assert.deepEqual((await q('SELECT a.verdacht, t.zichtbaar FROM accounts a JOIN tegoed t ON t.account_id = a.id WHERE a.id = ?', [sp.id]))[0], { verdacht: 1, zichtbaar: 0 });
  assert.equal((await bpost('/api/beheer/speler/verdacht', { account: sp.id, aan: false, reden: 'nagekeken, klopt' })).status, 200);
  assert.deepEqual((await q('SELECT a.verdacht, t.zichtbaar FROM accounts a JOIN tegoed t ON t.account_id = a.id WHERE a.id = ?', [sp.id]))[0], { verdacht: 0, zichtbaar: 1 });

  // terugdraaien: een tegenboeking, tweede keer niets dubbel
  const td = { account: sp.id, vanaf: new Date(Date.now() - 3600e3).toISOString(), soorten: ['klus'], reden: 'buit boven de grens' };
  const t1 = await (await bpost('/api/beheer/speler/terugdraai', td)).json();
  assert.equal(t1.regels, 1); assert.equal(t1.som.zwart, -50000);
  assert.equal((await q('SELECT zwart FROM tegoed WHERE account_id = ?', [sp.id]))[0].zwart, String(STARTGELD_CENT));
  assert.equal((await (await bpost('/api/beheer/speler/terugdraai', td)).json()).regels, 0);
  assert.equal((await bpost('/api/beheer/speler/terugdraai', Object.assign({}, td, { soorten: ['correctie'] }))).status, 400);
  assert.equal((await gb('?herkomst=beheer')).regels.length, 1, 'tegenboeking met herkomst beheer');

  // signalen
  const sig = await (await bget('/api/beheer/signalen')).json();
  const inv = sig.signalen.find(x => x.soort === 'invariant' && x.accountId === sp.id);
  assert.ok(inv); assert.equal(inv.getallen.geboekt, 50000);
  assert.ok(sig.signalen.some(x => x.soort === 'terugdraai'), 'terugdraaien schrijft zelf een signaal');
  assert.equal((await (await bget('/api/beheer/signalen?soort=invariant')).json()).signalen.length, 1);
  assert.equal((await bpost('/api/beheer/signalen/afhandelen', { id: inv.id, reden: 'teruggedraaid, klaar' })).status, 200);
  assert.equal((await (await bget('/api/beheer/signalen?soort=invariant')).json()).signalen.length, 0);
  assert.equal((await bpost('/api/beheer/signalen/afhandelen', { id: 999999, reden: 'bestaat niet' })).status, 404);

  // sessies: één intrekken, dan is de speler uit
  assert.equal((await get('/api/ik', { Cookie: spelerCookie })).status, 200);
  assert.equal((await bpost('/api/beheer/speler/sessies', { account: sp.id, sessie: d.sessies[0].sleutel, reden: 'telefoon kwijt' })).status, 200);
  assert.equal((await get('/api/ik', { Cookie: spelerCookie })).status, 401);
  assert.equal((await bpost('/api/beheer/speler/sessies', { account: sp.id, sessie: d.sessies[0].sleutel, reden: 'nog eens' })).status, 404);
  // de eigen beheersessie blijft bij "alle sessies" van jezelf
  assert.equal((await bpost('/api/beheer/speler/sessies', { account: chef.id, reden: 'alles opschonen' })).status, 200);
  assert.equal((await bget('/api/beheer/ik')).status, 200, 'eigen sessie blijft');

  // ban: alleen spelers; trekt sessies in; opheffen zet terug
  const in2 = await post('/api/inloggen', { naam: 'Proef_speler', ww: SPELER_WW });
  assert.equal(in2.status, 200);
  assert.equal((await bpost('/api/beheer/speler/ban', { account: chef.id, aan: true, reden: 'mag niet' })).status, 403);
  const ban = await (await bpost('/api/beheer/speler/ban', { account: sp.id, aan: true, reden: 'botgebruik bewezen' })).json();
  assert.equal(ban.status, 'verbannen'); assert.equal(ban.sessies, 1);
  assert.equal((await get('/api/ik', { Cookie: koekje(in2) })).status, 401);
  assert.deepEqual((await q('SELECT a.status, a.ban_reden, t.zichtbaar FROM accounts a JOIN tegoed t ON t.account_id = a.id WHERE a.id = ?', [sp.id]))[0],
    { status: 'verbannen', ban_reden: 'botgebruik bewezen', zichtbaar: 0 });
  assert.equal((await bpost('/api/beheer/speler/ban', { account: sp.id, aan: false, reden: 'bezwaar toegekend' })).status, 200);
  assert.deepEqual((await q('SELECT a.status, t.zichtbaar FROM accounts a JOIN tegoed t ON t.account_id = a.id WHERE a.id = ?', [sp.id]))[0], { status: 'actief', zichtbaar: 1 });

  // lidmaatschap (routes van M2-12) en het overzicht
  const toe = await bpost('/api/beheer/lid/toekennen', { account: sp.id, tier: 'vip', dagen: 30, reden: 'prijs winactie' });
  assert.equal(toe.status, 200, await toe.clone().text());
  const lo = await (await bget('/api/beheer/lidmaatschap')).json();
  assert.equal(lo.leden.vip, 1); assert.equal(lo.leden.hr, 0);
  assert.equal(lo.periodes[0].straatnaam, d.account.straatnaam); assert.equal(lo.periodes[0].loopt, true);
  assert.equal((await bpost('/api/beheer/lid/intrekken', { periode: lo.periodes[0].id, reden: 'per ongeluk' })).status, 200);
  assert.equal((await (await bget('/api/beheer/lidmaatschap')).json()).leden.vip, 0);

  // codes (routes van M2-12)
  assert.equal((await bpost('/api/beheer/codes/promo', { code: 'proefgeld', soort: 'geld', waarde: { bedrag: 2500, munt: 'zwart' }, reden: 'proef' })).status, 200);
  assert.equal((await bpost('/api/beheer/codes/promo/uit', { code: 'PROEFGELD', reden: 'klaar met proef' })).status, 200);

  // taken: wat de planner opschreef, ook een fout
  await q("INSERT INTO server_kv (k, v, bijgewerkt_op) VALUES ('taak:proef-taak', ?, UTC_TIMESTAMP(3))",
    [JSON.stringify({ t: Date.now() - 5000, ms: 12, ok: false, uit: null, fout: 'verbinding weg' })]);
  const tk = await (await bget('/api/beheer/taken')).json();
  const proef = tk.taken.find(x => x.naam === 'proef-taak');
  assert.deepEqual([proef.ok, proef.fout, proef.ms, proef.geladen], [false, 'verbinding weg', 12, false]);
  assert.ok(tk.taken.some(x => x.naam === 'markt-tik' && x.elkeMs > 0 && x.geladen), 'taken uit de map');
  assert.ok(Array.isArray(tk.fouten));

  // cijfers: casino per spel per speldag, markt per speldag
  const nu = new Date();
  const ronde = (id, inzet, uitb, i) => q(`INSERT INTO casino_ronde (account_id, ronde_id, spel, motor, zaad_id, nonce, verzoek_hash, inzet, inzet_zwart,
    uit, uit_zwart, status, saldo_wit_na, saldo_zwart_na, t, klaar_op) VALUES (?, ?, 'roulette', 1, 1, ?, ?, ?, ?, ?, ?, 'klaar', 0, 0, ?, ?)`,
  [sp.id, id, i, Buffer.alloc(16, i), inzet, inzet, uitb, uitb, nu, nu]);
  await ronde('R1', 1000, 0, 1);
  await ronde('R2', 3000, 3600, 2);
  await q(`INSERT INTO markt_handel (account_id, fonds_id, kant, aantal, prijs, kosten, opdracht, t) VALUES (?, 'ABC', 'koop', 2.5, 40.0000, 50, 'x', ?)`, [sp.id, nu]);
  const cij = await (await bget('/api/beheer/cijfers?dagen=7')).json();
  assert.deepEqual(cij.casino.map(c => [c.dag, c.spel, c.naam, c.rondes, c.inzet, c.uit]), [[TIJD.dag(Date.now()), 'roulette', 'Roulette', 2, 4000, 3600]]);
  assert.equal(cij.casino[0].rtpDoel, 9730);
  assert.deepEqual(cij.markt, [{ dag: TIJD.dag(Date.now()), handel: 1, koop: 10000, verkoop: 0, kosten: 50 }]);

  // logboek: elke handeling met reden, door wie, filter op speler en actie
  const lg = await (await bget('/api/beheer/log?account=' + sp.id)).json();
  const acties = lg.log.map(x => x.actie);
  for (const a of ['verdacht_aan', 'verdacht_uit', 'terugdraai', 'signaal_af', 'sessies_in', 'ban', 'ban_uit', 'lid_toekennen', 'lid_intrekken']) {
    assert.ok(acties.includes(a), a);
  }
  assert.equal(acties.filter(a => a === 'terugdraai').length, 2);
  assert.ok(lg.log.every(x => x.reden && x.reden.length >= 3 && x.doorId === chef.id && x.door));
  assert.equal(lg.log.find(x => x.actie === 'ban').reden, 'botgebruik bewezen');
  assert.deepEqual((await (await bget('/api/beheer/log?actie=promo_uit')).json()).log.map(x => x.detail.code), ['PROEFGELD']);
  const [[telLog]] = await db.pool.query("SELECT COUNT(*) AS n FROM beheer_log WHERE door = ? AND actie NOT IN ('rol', 'inloggen', 'bevestig')", [chef.id]);
  // 2 verdacht + 2 terugdraai + 1 signaal + 2 sessies + 2 ban + 2 lid + 2 code
  assert.equal(Number(telLog.n), 13);

  // --- in geen enkel antwoord een hash, geheim of het hele e-mailadres
  const [[a1]] = await db.pool.query('SELECT ww_hash, HEX(totp_geheim) AS t FROM accounts WHERE id = ?', [chef.id]);
  const allesTekst = antwoorden.join('\n');
  assert.ok(!allesTekst.includes(a1.ww_hash) && !/scrypt\$/.test(allesTekst), 'geen wachtwoord-hash');
  assert.ok(!allesTekst.toUpperCase().includes(a1.t), 'geen TOTP-geheim');
  assert.ok(!/ww_hash|totp_geheim|herstel_hash|ip_hash|sessie_hash/.test(allesTekst), 'geen geheime velden');
  assert.ok(!allesTekst.includes('proef.speler@voorbeeld.nl'), 'geen volledig e-mailadres');
  assert.ok(!s.uitvoer().includes(WW) && !s.uitvoer().includes(SPELER_WW));
});
