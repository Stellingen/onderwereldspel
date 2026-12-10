'use strict';
// M0-05: de koppeling waarmee het bevroren verhaal op de nieuwe server werkt (BOUWPLAN §3.2 punt 3 tot 7).
// Alles tegen de vaste testserver op 3199 (database ow_test). Inloggen (M0-06) is er nog niet: de test zet zijn accounts
// en de sessie van soort 'spel' rechtstreeks in de database en haalt daarmee de verhaalsleutel op zoals /verhaal/start.
// Raakt geen verhaalbestand aan: public/game.html en public/verhaal.html worden alleen gelezen.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const mysql = require('mysql2/promise');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');
const compat = require('../../server/verhaal/compat');
const route = require('../../server/routes/verhaal');
const C = require('../../scripts/verhaal-controlesom');

const ROOT = path.join(__dirname, '..', '..');
const GAME = fs.readFileSync(path.join(ROOT, 'public', 'game.html'), 'utf8');
const VERHAAL = fs.readFileSync(path.join(ROOT, 'public', 'verhaal.html'), 'utf8');

// precies wat public/verhaal.html (regel 66 en 67) met het antwoord van /game doet
function knipZoalsVerhaal(g) {
  const m = g.match(/const files=(\[[\s\S]*?\]);/);
  const files = m ? JSON.parse(m[1].replace(/'/g, '"')) : null;
  const css = [...g.matchAll(/<link rel="stylesheet" href="(css\/[^"]+)">/g)].map(x => x[1]);
  return { files, css };
}

let pool;
const gemaakt = [];
const sfx = crypto.randomBytes(3).toString('hex');

async function account(naam, extra = {}) {
  const v = Object.assign({ naam: naam + sfx, naam_klein: (naam + sfx).toLowerCase(), straatnaam: naam, straatnaam_sleutel: (naam + sfx).toLowerCase(),
    ww_hash: 'x', geboren: '2000-03-01', voorwaarden_versie: 1 }, extra);
  const [r] = await pool.query('INSERT INTO accounts SET ?', [v]);
  gemaakt.push(r.insertId);
  return r.insertId;
}
// sessie van soort 'spel' zoals M0-06 die maakt (sha256 van het cookietoken)
async function spelCookie(accountId) {
  const token = crypto.randomBytes(32).toString('base64url');
  await pool.query(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [compat.hash(token), accountId]);
  return 'ow=' + token;
}
const sleutelVerzoek = (cookie, extra = {}) => fetch(URL + '/api/verhaal/sleutel', {
  method: 'POST', headers: Object.assign({ 'X-OW': '1', 'Sec-Fetch-Site': 'same-origin' }, cookie ? { Cookie: cookie } : {}, extra)
});
async function verhaalSleutel(accountId) {
  const r = await sleutelVerzoek(await spelCookie(accountId));
  assert.strictEqual(r.status, 200);
  const j = await r.json();
  assert.match(j.token, /^[A-Za-z0-9_-]{43}$/);
  return j.token;
}
const B = token => ({ Authorization: 'Bearer ' + token });
const zet = (token, body) => fetch(URL + '/api/state', {
  method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, B(token)), body: JSON.stringify(body)
});
const sid = () => crypto.randomBytes(12).toString('hex');

test.before(async () => {
  pool = mysql.createPool({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, connectionLimit: 2, timezone: 'Z' });
});
test.after(async () => {
  if (gemaakt.length) await pool.query('DELETE FROM accounts WHERE id IN (?)', [gemaakt]);
  await pool.end();
});

test('isLijstVerzoek: fetch krijgt de lijst, een navigatie niet', () => {
  const req = h => ({ get: n => h[n.toLowerCase()] });
  assert.strictEqual(compat.isLijstVerzoek(req({ 'sec-fetch-dest': 'empty', accept: '*/*' })), true);
  assert.strictEqual(compat.isLijstVerzoek(req({ 'sec-fetch-dest': 'document', accept: 'text/html,*/*' })), false);
  assert.strictEqual(compat.isLijstVerzoek(req({ 'sec-fetch-dest': 'document' })), false);
  assert.strictEqual(compat.isLijstVerzoek(req({ accept: '*/*' })), true);
  assert.strictEqual(compat.isLijstVerzoek(req({})), true);
  assert.strictEqual(compat.isLijstVerzoek(req({ accept: 'text/html,application/xhtml+xml' })), false);
});

test('GET /game als fetch: de bevroren lijst met dezelfde 72 scripts en 26 stylesheets als public/game.html', async () => {
  const bron = knipZoalsVerhaal(GAME);
  assert.strictEqual(bron.files.length, 72);
  assert.strictEqual(bron.css.length, 26);
  // ook gelijk aan wat de controlesom (M0-04) bewaakt
  const { groepen } = C.afgeleideLijst(C.ROOT);
  assert.deepStrictEqual(bron.files, groepen.scripts);
  assert.deepStrictEqual(bron.css, groepen.css);

  for (const kop of [{ 'Sec-Fetch-Dest': 'empty', Accept: '*/*' }, { Accept: '*/*' }]) {
    const r = await fetch(URL + '/game', { headers: kop, cache: 'no-store' });
    assert.strictEqual(r.status, 200, JSON.stringify(kop));
    assert.match(r.headers.get('content-type'), /^text\/html/);
    assert.strictEqual(r.headers.get('cache-control'), 'no-store');
    const uit = knipZoalsVerhaal(await r.text());
    assert.deepStrictEqual(uit.files, bron.files, 'scripts gelijk en op dezelfde volgorde');
    assert.deepStrictEqual(uit.css, bron.css, 'stylesheets gelijk en op dezelfde volgorde');
  }
  // het lijstbestand voert niets uit
  assert.match(compat.lijstHtml(), /<script type="text\/plain" id="verhaal-lijst">/);
  assert.ok(!/<script>/.test(compat.lijstHtml()));

  // een navigatie krijgt nooit de lijst (het nieuwe klikspel komt met M1-01)
  const nav = await fetch(URL + '/game', { headers: { 'Sec-Fetch-Dest': 'document', Accept: 'text/html' }, redirect: 'manual' });
  const tekst = await nav.text();
  assert.ok(!/const files=/.test(tekst), 'navigatie krijgt de lijst niet');
});

test('GET /verhaal: verhaal.html ingevuld zoals de oude page(), met het eigen beveiligingsbeleid', async () => {
  const r = await fetch(URL + '/verhaal');
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.headers.get('content-security-policy'),
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
    "font-src 'self' https://fonts.gstatic.com; connect-src 'self'; img-src 'self' data: blob:; media-src 'self' data: blob:; " +
    "worker-src 'self' blob:; frame-ancestors 'none'");
  assert.strictEqual(r.headers.get('cache-control'), 'no-cache');
  const html = await r.text();
  assert.ok(html.includes('<title>De Bezorger · Onderwereld</title>'));
  assert.ok(!/\{\{[A-Z_]+\}\}/.test(html), 'geen plekhouders over');
  // het BRAND-script werkt: dezelfde JSON.parse('...') als in de browser
  const m = html.match(/window\.BRAND=JSON\.parse\(('(?:[^'\\]|\\.)*')\)/);
  assert.ok(m, 'BRAND-regel');
  const brand = JSON.parse(new Function('return ' + m[1])());
  assert.strictEqual(brand.name, 'Onderwereld');
  assert.ok(brand.url && brand.tagline && brand.genre && brand.short);
  // verder byte voor byte public/verhaal.html
  const terug = html.replace('<title>De Bezorger · Onderwereld</title>', '<title>{{TITLE}}</title>').replace(m[1], "'{{BRAND_JSON}}'");
  assert.strictEqual(terug, VERHAAL);
  // escaping zoals de oude server: \ ' en <
  const lastig = "A'<b>\\\"</script>";
  const vol = route.vulVerhaal("<title>{{TITLE}}</title><script>x=JSON.parse('{{BRAND_JSON}}')</script>",
    { name: lastig, short: 'x', genre: 'g', tagline: 't', site: 'https://x' });
  assert.ok(vol.startsWith('<title>De Bezorger · A\'&lt;b&gt;\\&quot;&lt;/script&gt;</title>'), vol);
  const binnen = vol.match(/JSON\.parse\(('(?:[^'\\]|\\.)*')\)<\/script>$/);
  assert.ok(binnen, 'de lijst sluit het script niet voortijdig af');
  assert.ok(!binnen[1].includes('<'), 'geen < in het script');
  assert.strictEqual(JSON.parse(new Function('return ' + binnen[1])()).name, lastig);

  const oud = await fetch(URL + '/verhaal.html', { redirect: 'manual' });
  assert.strictEqual(oud.status, 301);
  assert.strictEqual(oud.headers.get('location'), '/verhaal');

  const man = await fetch(URL + '/manifest.webmanifest');
  assert.strictEqual(man.status, 200);
  assert.match(man.headers.get('content-type'), /application\/manifest\+json/);
  assert.strictEqual((await man.json()).name, 'Onderwereld');
});

test('verhaalsleutel: /verhaal/start, POST /api/verhaal/sleutel en /?login=1', async () => {
  const id = await account('Start');
  const cookie = await spelCookie(id);

  // zonder sessiecookie
  let r = await fetch(URL + '/verhaal/start', { redirect: 'manual' });
  assert.strictEqual(r.status, 302);
  assert.strictEqual(r.headers.get('location'), '/inloggen?terug=/verhaal/start');
  for (const q of ['/?login=1', '/?login=1&verlopen=1']) {
    r = await fetch(URL + q, { redirect: 'manual' });
    assert.strictEqual(r.status, 302, q);
    assert.strictEqual(r.headers.get('location'), '/inloggen?terug=/verhaal/start', q);
    r = await fetch(URL + q, { redirect: 'manual', headers: { Cookie: cookie } });
    assert.strictEqual(r.status, 302, q);
    assert.strictEqual(r.headers.get('location'), '/verhaal/start', q);
  }
  r = await fetch(URL + '/?login=1', { redirect: 'manual', headers: { Cookie: 'ow=' + 'x'.repeat(43) } });
  assert.strictEqual(r.headers.get('location'), '/inloggen?terug=/verhaal/start', 'onbekende cookie');

  // met sessiecookie: de startpagina met strikte CSP en nonce
  r = await fetch(URL + '/verhaal/start', { headers: { Cookie: cookie } });
  assert.strictEqual(r.status, 200);
  const csp = r.headers.get('content-security-policy');
  const nonce = (csp.match(/script-src 'nonce-([^']+)'/) || [])[1];
  assert.ok(nonce, csp);
  assert.ok(!/unsafe/.test(csp), 'geen unsafe-inline of unsafe-eval');
  assert.match(csp, /default-src 'none'/);
  const html = await r.text();
  assert.ok(html.includes(`<script nonce="${nonce}">`));
  assert.ok(html.includes("localStorage.setItem('ow_token'") && html.includes("location.replace('/verhaal')"));
  assert.ok(!/removeItem/.test(html), 'wist ow_token nooit (D03)');

  // sleutel ophalen
  assert.strictEqual((await sleutelVerzoek(null)).status, 401);
  assert.strictEqual((await sleutelVerzoek(cookie, { 'X-OW': '0' })).status, 403, 'zonder X-OW');
  assert.strictEqual((await sleutelVerzoek(cookie, { 'Sec-Fetch-Site': 'cross-site' })).status, 403, 'van een andere site');
  assert.strictEqual((await sleutelVerzoek(cookie, { Origin: 'https://boos.example' })).status, 403, 'andere Origin');
  r = await sleutelVerzoek(cookie);
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.headers.get('cache-control'), 'no-store');
  const { token } = await r.json();
  const [rij] = await pool.query('SELECT soort, TIMESTAMPDIFF(DAY, gemaakt_op, verloopt_op) AS dagen FROM sessies WHERE id = ?', [compat.hash(token)]);
  assert.strictEqual(rij.length, 1, 'alleen de sha256 staat in de database');
  assert.strictEqual(rij[0].soort, 'verhaal');
  assert.strictEqual(+rij[0].dagen, 30);
  const [rauw] = await pool.query('SELECT COUNT(*) AS n FROM sessies WHERE id = ?', [Buffer.from(token)]);
  assert.strictEqual(+rauw[0].n, 0);

  // de sleutel werkt voor /api/me; de sessiecookie en het cookietoken als Bearer niet (D06)
  assert.strictEqual((await fetch(URL + '/api/me', { headers: B(token) })).status, 200);
  assert.strictEqual((await fetch(URL + '/api/me', { headers: { Cookie: cookie } })).status, 401);
  assert.strictEqual((await fetch(URL + '/api/me', { headers: B(cookie.slice(3)) })).status, 401);
  assert.strictEqual((await fetch(URL + '/api/me', { headers: B('onzin') })).status, 401);

  // hooguit vijf sleutels per account; intrekken (voor uitloggen in auth.js) maakt ze ongeldig
  for (let i = 0; i < 6; i++) await sleutelVerzoek(cookie);
  const [n] = await pool.query("SELECT COUNT(*) AS n FROM sessies WHERE account_id = ? AND soort = 'verhaal'", [id]);
  assert.strictEqual(+n[0].n, compat.SLEUTELS_PER_ACCOUNT);
  const laatste = await (await sleutelVerzoek(cookie)).json();
  assert.strictEqual((await fetch(URL + '/api/me', { headers: B(laatste.token) })).status, 200);
  await compat.trekVerhaalSessiesIn({ q: async (s, p) => (await pool.query(s, p))[0] }, id);
  assert.strictEqual((await fetch(URL + '/api/me', { headers: B(laatste.token) })).status, 401);
  // verlopen sleutel
  const t2 = await verhaalSleutel(id);
  await pool.query('UPDATE sessies SET verloopt_op = UTC_TIMESTAMP(3) - INTERVAL 1 SECOND WHERE id = ?', [compat.hash(t2)]);
  assert.strictEqual((await fetch(URL + '/api/me', { headers: B(t2) })).status, 401);
});

test('GET /api/me en /api/version: de vorm die het verhaal verwacht', async () => {
  const id = await account('Lucaas', { tier: 2, tier_tot: new Date(Date.now() + 864e5), profiel_publiek: 1 });
  const token = await verhaalSleutel(id);
  const r = await fetch(URL + '/api/me', { headers: B(token) });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.headers.get('cache-control'), 'no-store');
  const j = await r.json();
  assert.deepStrictEqual(Object.keys(j).sort(), ['admin', 'pub', 'redeemed', 'since', 'tier', 'username']);
  assert.strictEqual(j.username, 'Lucaas', 'straatnaam, niet de gebruikersnaam');
  assert.deepStrictEqual(j.redeemed, []);
  assert.strictEqual(j.tier, 2);
  assert.strictEqual(j.admin, false);
  assert.strictEqual(j.pub, true);
  assert.ok(!isNaN(Date.parse(j.since)));
  // verlopen lidmaatschap telt niet
  await pool.query('UPDATE accounts SET tier_tot = UTC_TIMESTAMP(3) - INTERVAL 1 DAY WHERE id = ?', [id]);
  assert.strictEqual((await (await fetch(URL + '/api/me', { headers: B(token) })).json()).tier, 0);
  // zonder sleutel
  const z = await fetch(URL + '/api/me');
  assert.strictEqual(z.status, 401);

  const v = await fetch(URL + '/api/version', { cache: 'no-store' });
  assert.strictEqual(v.status, 200);
  assert.deepStrictEqual(await v.json(), { v: 'verhaal-1' });
});

test('/api/state: lezen en schrijven met rev, en een tweede apparaat', async () => {
  const id = await account('Stand');
  const token = await verhaalSleutel(id);
  const A = sid(), Bsid = sid();

  // nog geen stand
  let r = await fetch(URL + '/api/state?sid=' + A, { headers: B(token) });
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(await r.json(), { state: null, rev: 0 });

  // eerste opslag zet de sid van apparaat A
  const st = { story: { hfd: 1, geld: 120, pos: [10, 2, -4] }, xp: 50, cash: 900, _dev: 'devA', savedAt: 1000 };
  r = await zet(token, { sid: A, state: st });
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(await r.json(), { ok: true, rev: 1 });
  r = await zet(token, { sid: A, state: Object.assign({}, st, { savedAt: 2000, story: { hfd: 2, geld: 80 } }) });
  assert.deepStrictEqual(await r.json(), { ok: true, rev: 2 });

  r = await fetch(URL + '/api/state?sid=' + A, { headers: B(token) });
  let j = await r.json();
  assert.strictEqual(j.rev, 2);
  assert.deepStrictEqual(j.state.story, { hfd: 2, geld: 80 });

  // een oudere stand van hetzelfde apparaat die later binnenkomt, overschrijft niets
  r = await zet(token, { sid: A, state: Object.assign({}, st, { savedAt: 1500, story: { hfd: 9 } }) });
  assert.deepStrictEqual(await r.json(), { ok: true, rev: 2, stale: true });

  // sessie: A is actief
  assert.deepStrictEqual(await (await fetch(URL + '/api/session?sid=' + A, { headers: B(token) })).json(), { active: true, reason: 'device' });

  // apparaat B opent het verhaal: B wordt actief, A mag niet meer opslaan
  const token2 = await verhaalSleutel(id);
  r = await fetch(URL + '/api/state?sid=' + Bsid, { headers: B(token2) });
  j = await r.json();
  assert.strictEqual(j.rev, 2);
  assert.deepStrictEqual(j.state.story, { hfd: 2, geld: 80 });
  assert.deepStrictEqual(await (await fetch(URL + '/api/session?sid=' + A, { headers: B(token) })).json(), { active: false, reason: 'device' });
  assert.deepStrictEqual(await (await fetch(URL + '/api/session?sid=' + Bsid, { headers: B(token2) })).json(), { active: true, reason: 'device' });
  r = await zet(token, { sid: A, state: Object.assign({}, st, { savedAt: 3000 }) });
  assert.strictEqual(r.status, 409);
  assert.strictEqual((await r.json()).code, 'other_device');
  r = await zet(token, { sid: null, state: st });
  assert.strictEqual(r.status, 409, 'zonder sid ook niet');
  r = await zet(token2, { sid: Bsid, state: Object.assign({}, st, { _dev: 'devB', savedAt: 4000, story: { hfd: 3 } }) });
  assert.deepStrictEqual(await r.json(), { ok: true, rev: 3 });

  // beheer heeft de stand aangepast (sid begint met adm)
  await pool.query("UPDATE verhaal_stand SET sid = 'adm0000000000000' WHERE account_id = ?", [id]);
  r = await zet(token2, { sid: Bsid, state: st });
  assert.strictEqual(r.status, 409);
  assert.strictEqual((await r.json()).code, 'admin_update');
  assert.deepStrictEqual(await (await fetch(URL + '/api/session?sid=' + Bsid, { headers: B(token2) })).json(), { active: false, reason: 'admin' });

  // foute invoer
  const ander = await account('Leeg');
  const t3 = await verhaalSleutel(ander);
  assert.strictEqual((await zet(t3, { sid: sid() })).status, 400);
  assert.strictEqual((await zet(t3, { sid: sid(), state: 'tekst' })).status, 400);
  // groter dan 1 MB
  r = await zet(t3, { sid: sid(), state: { x: 'a'.repeat(1024 * 1024 + 10) } });
  assert.strictEqual(r.status, 413);
  assert.deepStrictEqual(await (await fetch(URL + '/api/state', { headers: B(t3) })).json(), { state: null, rev: 0 });
  // net onder 1 MB gaat wel
  r = await zet(t3, { state: { x: 'a'.repeat(1000 * 1000) } });
  assert.strictEqual(r.status, 200);
  // zonder sleutel
  assert.strictEqual((await fetch(URL + '/api/state')).status, 401);
  assert.strictEqual((await fetch(URL + '/api/state', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, 401);
});

test('de verhaalstand raakt nooit tegoed of grootboek', async () => {
  const id = await account('Geld');
  await pool.query('INSERT INTO tegoed SET account_id = ?, zwart = 500, kluis = 0, bank = 700, xp = 33, vermogen = 1200, bijgewerkt_op = UTC_TIMESTAMP(3)', [id]);
  const [tVoor] = await pool.query('SELECT zwart, kluis, bank, xp, vermogen, rang FROM tegoed WHERE account_id = ?', [id]);
  const [gVoor] = await pool.query('SELECT COUNT(*) AS n, COALESCE(MAX(id), 0) AS m FROM grootboek');
  const [tAlle] = await pool.query('SELECT COUNT(*) AS n FROM tegoed');
  const token = await verhaalSleutel(id);
  const s = sid();
  await fetch(URL + '/api/state?sid=' + s, { headers: B(token) });
  for (let i = 0; i < 3; i++) {
    const r = await zet(token, { sid: s, state: { cash: 1e12, bank: 5e11, xp: 9e8, bankExtra: 1e9, homeVal: 1e9, rankname: 'Peetvader',
      story: { geld: 1e9 }, savedAt: 10 + i, _dev: 'd' } });
    assert.strictEqual(r.status, 200);
  }
  assert.strictEqual((await fetch(URL + '/api/redeem', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, B(token)), body: '{"code":"jackpot"}' })).status, 410);
  await fetch(URL + '/api/flag', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, B(token)), body: '{"kind":"autoclick"}' });
  const [tNa] = await pool.query('SELECT zwart, kluis, bank, xp, vermogen, rang FROM tegoed WHERE account_id = ?', [id]);
  const [gNa] = await pool.query('SELECT COUNT(*) AS n, COALESCE(MAX(id), 0) AS m FROM grootboek');
  const [tAlleNa] = await pool.query('SELECT COUNT(*) AS n FROM tegoed');
  assert.deepStrictEqual(tNa, tVoor, 'tegoed ongewijzigd');
  assert.deepStrictEqual(gNa, gVoor, 'geen regel in het grootboek');
  assert.deepStrictEqual(tAlleNa, tAlle, 'geen nieuwe rij in tegoed');
  // ook zonder tegoed-rij komt er geen bij
  const zonder = await account('Zonder');
  const tz = await verhaalSleutel(zonder);
  await zet(tz, { state: { cash: 1e9, xp: 1e6 } });
  const [rz] = await pool.query('SELECT COUNT(*) AS n FROM tegoed WHERE account_id = ?', [zonder]);
  assert.strictEqual(+rz[0].n, 0);
  // en de code zelf noemt beide tabellen alleen in de leesquery van de ranglijst
  const code = fs.readFileSync(path.join(ROOT, 'server', 'verhaal', 'compat.js'), 'utf8').replace(/^\s*\/\/.*$/gm, '');
  assert.ok(!/grootboek/i.test(code), 'compat.js noemt grootboek niet');
  assert.strictEqual((code.match(/\btegoed\b/g) || []).length, 1, 'tegoed alleen in de ranglijstquery');
  assert.ok(!/(INSERT|UPDATE|DELETE)[^`]*\btegoed\b/i.test(code));
});

test('/api/session, /api/flag, /api/leaderboard, /api/redeem en /api/profile', async () => {
  const id = await account('Lijst');
  const token = await verhaalSleutel(id);
  // session zonder stand: actief
  assert.deepStrictEqual(await (await fetch(URL + '/api/session?sid=' + sid(), { headers: B(token) })).json(), { active: true, reason: 'device' });
  assert.strictEqual((await fetch(URL + '/api/session')).status, 401);

  // flag: 204, alleen met sleutel
  let r = await fetch(URL + '/api/flag', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, B(token)), body: JSON.stringify({ kind: 'autoclick', detail: 'x' }) });
  assert.strictEqual(r.status, 204);
  assert.strictEqual((await fetch(URL + '/api/flag', { method: 'POST' })).status, 401);

  // ranglijst uit tegoed, in de oude vorm; zonder sleutel (stad-volk.js vraagt hem zonder kop)
  const boven = await account('Topper', { tier: 1, profiel_publiek: 1 });
  const uit = await account('Verstopt', { ranglijst_uit: 1 });
  const ban = await account('Geband', { status: 'verbannen' });
  const zicht = await account('Onzichtbaar');
  const rij = (a, xp, verm, z = 1) => pool.query('INSERT INTO tegoed SET account_id = ?, xp = ?, vermogen = ?, zichtbaar = ?, bijgewerkt_op = UTC_TIMESTAMP(3)', [a, xp, verm, z]);
  await rij(boven, 9e12, 123456789);
  await rij(uit, 9e12 + 1, 1);
  await rij(ban, 9e12 + 2, 1);
  await rij(zicht, 9e12 + 3, 1, 0);
  r = await fetch(URL + '/api/leaderboard');
  assert.strictEqual(r.status, 200);
  const { players } = await r.json();
  assert.ok(Array.isArray(players) && players.length <= 25);
  const p = players[0];
  assert.deepStrictEqual(Object.keys(p).sort(), ['day', 'name', 'networth', 'pub', 'rankname', 'vip', 'xp']);
  assert.strictEqual(p.name, 'Topper');
  assert.strictEqual(p.xp, 9e12);
  assert.strictEqual(p.networth, 1234567, 'centen naar hele euro’s');
  assert.strictEqual(p.vip, 1);
  assert.strictEqual(p.pub, 1);
  assert.strictEqual(typeof p.rankname, 'string');
  assert.ok(p.day >= 1);
  for (const naam of ['Verstopt', 'Geband', 'Onzichtbaar']) assert.ok(!players.some(x => x.name === naam), naam);
  // gesorteerd op xp
  for (let i = 1; i < players.length; i++) assert.ok(players[i - 1].xp >= players[i].xp);

  // redeem: 410, geen geld
  r = await fetch(URL + '/api/redeem', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, B(token)), body: '{"code":"lotto"}' });
  assert.strictEqual(r.status, 410);
  assert.strictEqual(typeof (await r.json()).error, 'string');

  // profielen bestaan niet meer
  for (const [m, pad] of [['GET', '/api/profile/topper'], ['POST', '/api/profile/privacy'], ['GET', '/api/profile']]) {
    r = await fetch(URL + pad, { method: m, headers: B(token) });
    assert.strictEqual(r.status, 404, pad);
  }
});

test('ban: 403 op de oude adressen, sleutel en startpagina weigeren', async () => {
  const id = await account('Boef');
  const cookie = await spelCookie(id);
  const token = await verhaalSleutel(id);
  await pool.query("UPDATE accounts SET status = 'verbannen' WHERE id = ?", [id]);
  let r = await fetch(URL + '/api/me', { headers: B(token) });
  assert.strictEqual(r.status, 403);
  assert.strictEqual((await r.json()).code, 'banned');
  assert.strictEqual((await fetch(URL + '/api/state?sid=' + sid(), { headers: B(token) })).status, 403);
  assert.strictEqual((await zet(token, { sid: sid(), state: { a: 1 } })).status, 403);
  assert.strictEqual((await fetch(URL + '/api/session?sid=' + sid(), { headers: B(token) })).status, 403);
  assert.strictEqual((await sleutelVerzoek(cookie)).status, 403);
  assert.strictEqual((await fetch(URL + '/verhaal/start', { headers: { Cookie: cookie }, redirect: 'manual' })).status, 403);
  assert.strictEqual((await fetch(URL + '/?login=1', { headers: { Cookie: cookie }, redirect: 'manual' })).headers.get('location'),
    '/inloggen?terug=/verhaal/start');
  // verwijderd account: sleutel telt niet meer
  await pool.query("UPDATE accounts SET status = 'verwijderd' WHERE id = ?", [id]);
  assert.strictEqual((await fetch(URL + '/api/me', { headers: B(token) })).status, 401);
});

test('migratie 002: de database weigert een verhaalstand boven 1 MB', async () => {
  const [v] = await pool.query("SELECT naam FROM schema_versie WHERE versie = 2");
  assert.strictEqual(v[0].naam, '002-verhaal.sql');
  const id = await account('Groot');
  await assert.rejects(pool.query('INSERT INTO verhaal_stand SET account_id = ?, stand = ?, bijgewerkt_op = UTC_TIMESTAMP(3)', [id, 'a'.repeat(1048577)]),
    /CONSTRAINT|check/i);
  await pool.query('INSERT INTO verhaal_stand SET account_id = ?, stand = ?, bijgewerkt_op = UTC_TIMESTAMP(3)', [id, 'a'.repeat(1048576)]);
});
