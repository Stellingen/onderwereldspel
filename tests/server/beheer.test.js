'use strict';
// M0-07: beheer-basis op een eigen server (poort 3251, eigen database, bekende geheimen voor maak-beheerder.js).
// - maak-beheerder.js maakt een account met geboortemaand, geeft de rol en een TOTP-geheim (versleuteld met OW_SLEUTEL);
// - beheer zonder TOTP komt nergens: geen code, foute code, oude code, account zonder geheim, een gewone speler en een
//   spelerssessie op /api/beheer/* krijgen allemaal niets;
// - met wachtwoord en code: aparte sessie (owb, SameSite=Strict), spelers zoeken, opnieuw bevestigen, uitloggen.

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const M = require('../../server/db/migreer');
const TOTP = require('../../server/lib/totp');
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
  assert.equal((await post('/api/beheer/inloggen', { naam: 'Speler_een', ww: 'paars konijn op de fiets', code: '000000' })).status, 401,
    'beheerrol zonder TOTP-geheim');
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
  assert.deepEqual(Object.keys(een).sort(), ['gemaakt_op', 'gezien_op', 'id', 'naam', 'rol', 'status', 'straatnaam', 'tier', 'verdacht']);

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
