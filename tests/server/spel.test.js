'use strict';
// M1-01: /game, /game/*, de bundels onder /b/, de opstartgegevens, opslaan van S en claimen (ontwerp 02 §2, §3.7, §3.8;
// BOUWPLAN §3.2 punt 4). Tegen de vaste testserver op 3199 (database ow_test). Accounts en sessies zet de test zelf in de
// database, zoals tests/server/verhaal-compat.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const mysql = require('mysql2/promise');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');
const SCHEMA = require('../../gedeeld/stand-schema');

let pool;
const gemaakt = [];
const sfx = crypto.randomBytes(3).toString('hex');
const sha = t => crypto.createHash('sha256').update(t).digest();

async function account(naam, extra = {}) {
  const v = Object.assign({ naam: naam + sfx, naam_klein: (naam + sfx).toLowerCase(), straatnaam: naam, straatnaam_sleutel: (naam + sfx).toLowerCase(),
    ww_hash: 'x', geboren: '1990-03-01', voorwaarden_versie: 1 }, extra);
  const [r] = await pool.query('INSERT INTO accounts SET ?', [v]);
  gemaakt.push(r.insertId);
  return r.insertId;
}
async function cookie(accountId) {
  const token = crypto.randomBytes(32).toString('base64url');
  await pool.query(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
    VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 30 DAY, UTC_TIMESTAMP(3))`, [sha(token), accountId]);
  return 'ow=' + token;
}
const NAV = { Accept: 'text/html,application/xhtml+xml', 'Sec-Fetch-Dest': 'document' };
const opstartUit = html => JSON.parse(html.match(/<script type="application\/json" id="opstart" nonce="[^"]+">([\s\S]*?)<\/script>/)[1]);
const post = (pad, ck, lijf) => fetch(URL + pad, {
  method: 'POST', headers: Object.assign({ 'X-OW': '1', 'Sec-Fetch-Site': 'same-origin', Cookie: ck }, lijf === undefined ? {} : { 'Content-Type': 'application/json' }),
  body: lijf === undefined ? undefined : JSON.stringify(lijf)
});

test.before(async () => {
  pool = mysql.createPool({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, connectionLimit: 2, timezone: 'Z' });
});
test.after(async () => {
  if (gemaakt.length) await pool.query('DELETE FROM accounts WHERE id IN (?)', [gemaakt]);
  await pool.end();
});

test('zonder sessie: /game en /game/* sturen naar inloggen met de weg terug', async () => {
  for (const [pad, terug] of [['/game', '/game'], ['/game/straat/klussen', '/game/straat/klussen'], ['/game/a%20b', '/game']]) {
    const r = await fetch(URL + pad, { headers: NAV, redirect: 'manual' });
    assert.equal(r.status, 302, pad);
    assert.equal(r.headers.get('location'), '/inloggen?terug=' + encodeURIComponent(terug));
    assert.equal(r.headers.get('cache-control'), 'no-store');
  }
  const r = await fetch(URL + '/game', { headers: Object.assign({ Cookie: 'ow=' + 'a'.repeat(43) }, NAV), redirect: 'manual' });
  assert.equal(r.status, 302, 'onbekende sessie');
  const oud = await fetch(URL + '/game.html', { headers: NAV, redirect: 'manual' });
  assert.equal(oud.status, 301);
  assert.equal(oud.headers.get('location'), '/game');
});

test('fetch zoals het verhaal: /game en /game/* geven de bevroren lijst, nooit het klikspel', async () => {
  const id = await account('Lijst');
  const ck = await cookie(id);
  for (const pad of ['/game', '/game/iets']) {
    for (const kop of [{ 'Sec-Fetch-Dest': 'empty', Accept: '*/*' }, { Accept: '*/*' }]) {
      const r = await fetch(URL + pad, { headers: Object.assign({ Cookie: ck }, kop) });
      assert.equal(r.status, 200);
      const t = await r.text();
      assert.match(t, /const files=\[/, `${pad} ${JSON.stringify(kop)}`);
      assert.ok(!t.includes('id="opstart"'));
    }
  }
});

test('met sessie: de HTML met opstartgegevens, strikte CSP met nonce, bundels met hash, apparaat geclaimd', async () => {
  const id = await account('Opstart');
  await pool.query('INSERT INTO tegoed (account_id, zwart, bank, xp, rang, bijgewerkt_op) VALUES (?, 12345, 500, 200, 1, UTC_TIMESTAMP(3))', [id]);
  const ck = await cookie(id);
  const voor = Date.now();
  const r = await fetch(URL + '/game/straat/klussen', { headers: Object.assign({ Cookie: ck }, NAV) });
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /^text\/html/);
  assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.ok(+r.headers.get('x-ow-tijd') >= voor, 'X-OW-Tijd');
  const csp = r.headers.get('content-security-policy');
  const nonce = /'nonce-([^']+)'/.exec(csp)[1];
  assert.match(csp, /script-src 'self' 'nonce-[^']+'; script-src-attr 'none'/);
  assert.ok(!/unsafe-inline'[^;]*;?\s*script-src-elem|script-src[^;]*unsafe-(inline|eval)/.test(csp), 'geen unsafe-inline of unsafe-eval voor scripts');
  const html = await r.text();
  assert.ok(html.includes(`nonce="${nonce}"`));
  assert.ok(!/\{\{[A-Z_]+/.test(html), 'geen plekhouders over');
  const srcs = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(m => m[1]);
  // koude start (A2-4, docs/revamp/bouw/koude-start.md): klik.js zit in kern.js; de andere bundels laadt OW.laad per pad of in rust
  assert.equal(srcs.length, 1);
  assert.match(srcs[0], /^\/b\/kern\.[0-9a-f]{10}\.js$/);
  assert.match(html, /<link rel="stylesheet" href="\/b\/klik\.[0-9a-f]{10}\.css">/);
  assert.ok(!/(src|href)="\/(js|css)\//.test(html), 'niets van het bevroren verhaal');

  const d = opstartUit(html);
  for (const k of ['ik', 'tegoed', 'bronnen', 'wacht', 'justitie', 'stand', 'rev', 'apparaat', 'nu', 'versie', 'open_tickets', 'open_rondes']) assert.ok(k in d, k);
  assert.deepEqual(d.tegoed, { zwart: 12345, kluis: 0, bank: 500, xp: 200, rang: 1 });
  assert.equal(d.ik.straatnaam, 'Opstart');
  assert.ok(!('naam' in d.ik), 'de gebruikersnaam is nooit zichtbaar');
  assert.equal(d.stand, null);
  assert.equal(d.rev, 0);
  assert.match(d.apparaat, /^[A-Za-z0-9_-]{24}$/);
  assert.match(d.versie, /^[0-9a-f]{12}$/);
  assert.ok(d.nu >= voor);
  assert.equal(typeof d.bronnen.energie, 'number');
  const [[acc]] = await pool.query('SELECT apparaat FROM accounts WHERE id = ?', [id]);
  assert.equal(acc.apparaat, d.apparaat, 'wie het spel opent, is het actieve apparaat');

  // GET /api/spel/opstart: hetzelfde als JSON
  const j = await fetch(URL + '/api/spel/opstart', { headers: { Cookie: ck } });
  assert.equal(j.status, 200);
  assert.ok(+j.headers.get('x-ow-tijd') > 0);
  const d2 = await j.json();
  assert.deepEqual(d2.tegoed, d.tegoed);
  assert.equal((await fetch(URL + '/api/spel/opstart')).status, 401);
});

test('verbannen: /game geeft 403 met de reden', async () => {
  const id = await account('Ban', { status: 'verbannen', ban_reden: 'valsspelen' });
  const r = await fetch(URL + '/game', { headers: Object.assign({ Cookie: await cookie(id) }, NAV), redirect: 'manual' });
  assert.equal(r.status, 403);
  assert.match(await r.text(), /Dit account is gesloten/);
});

test('/b/: immutable bij de goede hash, br of gzip naar keuze, ETag en 304, onbekende hash 404 no-store', async () => {
  const id = await account('Bundel');
  const html = await (await fetch(URL + '/game', { headers: Object.assign({ Cookie: await cookie(id) }, NAV) })).text();
  const kern = html.match(/src="(\/b\/kern\.[0-9a-f]{10}\.js)"/)[1];
  const ruw = await fetch(URL + kern, { headers: { 'Accept-Encoding': 'identity' } });
  assert.equal(ruw.status, 200);
  assert.equal(ruw.headers.get('cache-control'), 'public, max-age=31536000, immutable');
  assert.match(ruw.headers.get('content-type'), /^text\/javascript/);
  assert.equal(ruw.headers.get('vary'), 'Accept-Encoding');
  const tekst = await ruw.text();
  // vooraan de bundelkaart (OW.bundelKaart, A2-4), daarna als eerste bronbestand kern/ow.js
  assert.ok(tekst.startsWith('/* ==== (bundelkaart uit public/klik/bundels.json) ==== */\n'));
  assert.ok(/\n\/\* ==== public\/klik\/src\/kern\/ow\.js ==== \*\//.test(tekst.slice(0, 20000)));
  assert.equal(crypto.createHash('sha256').update(tekst).digest('hex').slice(0, 10), kern.split('.')[1], 'hash = inhoud');

  // gzip en brotli (brotli komt binnen enkele seconden na het opstarten; de testserver draait al)
  const http = require('node:http');
  const haal = enc => new Promise((ok, nee) => http.get(URL + kern, { headers: { 'Accept-Encoding': enc } }, res => {
    const delen = []; res.on('data', d => delen.push(d)); res.on('end', () => ok({ res, buf: Buffer.concat(delen) }));
  }).on('error', nee));
  const gz = await haal('gzip');
  assert.equal(gz.res.headers['content-encoding'], 'gzip');
  assert.equal(zlib.gunzipSync(gz.buf).toString(), tekst);
  let br;
  for (let i = 0; i < 100; i++) { br = await haal('br, gzip'); if (br.res.headers['content-encoding'] === 'br') break; await new Promise(r => setTimeout(r, 100)); }
  assert.equal(br.res.headers['content-encoding'], 'br');
  assert.equal(zlib.brotliDecompressSync(br.buf).toString(), tekst);
  assert.notEqual(br.res.headers.etag, gz.res.headers.etag, 'sterke ETag per variant');
  const nog = await fetch(URL + kern, { headers: { 'Accept-Encoding': 'gzip', 'If-None-Match': gz.res.headers.etag } });
  assert.equal(nog.status, 304);

  const weg = await fetch(URL + '/b/kern.0123456789.js');
  assert.equal(weg.status, 404);
  assert.equal(weg.headers.get('cache-control'), 'no-store');
  assert.equal((await fetch(URL + '/b/kern.js')).status, 404);
});

test('POST /api/spel/bewaar: rev-regel, server wint bij een andere rev, schema met pad, alleen het actieve apparaat', async () => {
  const id = await account('Bewaar');
  const ck = await cookie(id);
  const html = await (await fetch(URL + '/game', { headers: Object.assign({ Cookie: ck }, NAV) })).text();
  const d = opstartUit(html);
  const s = SCHEMA.leeg();
  s.profiel.bijnaam = 'Mo';

  let r = await post('/api/spel/bewaar', ck, { apparaat: d.apparaat, rev_basis: 0, stand: s });
  assert.equal(r.status, 200);
  assert.ok(+r.headers.get('x-ow-tijd') > 0);
  assert.equal((await r.json()).rev, 1);
  s.inst.zuinig = true;
  r = await post('/api/spel/bewaar', ck, { apparaat: d.apparaat, rev_basis: 1, stand: s });
  assert.equal((await r.json()).rev, 2);
  const [[rij]] = await pool.query('SELECT rev, bytes, stand FROM spelstand WHERE account_id = ?', [id]);
  assert.equal(rij.rev, 2);
  assert.deepEqual(JSON.parse(rij.stand), s);
  assert.equal(rij.bytes, Buffer.byteLength(JSON.stringify(s)));
  const [[kopie]] = await pool.query('SELECT rev, gz FROM spelstand_kopie WHERE account_id = ?', [id]);
  assert.equal(kopie.rev, 2);
  assert.deepEqual(JSON.parse(zlib.gunzipSync(kopie.gz)), s);

  // oude rev: 409 met de stand van de server
  r = await post('/api/spel/bewaar', ck, { apparaat: d.apparaat, rev_basis: 1, stand: SCHEMA.leeg() });
  assert.equal(r.status, 409);
  const c = await r.json();
  assert.equal(c.code, 'rev');
  assert.equal(c.rev, 2);
  assert.deepEqual(c.stand, s);

  // het schema met pad; onbekende velden; te groot; geen JSON
  const fout = SCHEMA.leeg(); fout.cash = 1e9;
  r = await post('/api/spel/bewaar', ck, { rev_basis: 2, stand: fout });
  assert.equal(r.status, 422);
  assert.deepEqual(await r.json().then(x => [x.code, x.pad]), ['stand', 'cash']);
  r = await post('/api/spel/bewaar', ck, { rev_basis: 2, stand: s, geld: 5 });
  assert.equal(r.status, 400);
  const groot = SCHEMA.leeg(); groot.profiel.char = { a: 'x'.repeat(66000) };
  r = await post('/api/spel/bewaar', ck, { rev_basis: 2, stand: groot });
  assert.equal(r.status, 422);
  const metProto = JSON.stringify({ rev_basis: 2, stand: s }).replace('"profiel":{', '"profiel":{"__proto__":{"x":1},');
  r = await fetch(URL + '/api/spel/bewaar', { method: 'POST', body: metProto,
    headers: { 'X-OW': '1', 'Sec-Fetch-Site': 'same-origin', Cookie: ck, 'Content-Type': 'application/json' } });
  assert.equal(r.status, 422);
  assert.equal((await r.json()).pad, 'profiel.__proto__');
  // zonder X-OW: CSRF
  r = await fetch(URL + '/api/spel/bewaar', { method: 'POST', headers: { Cookie: ck, 'Content-Type': 'application/json', 'Sec-Fetch-Site': 'same-origin' }, body: '{}' });
  assert.equal(r.status, 403);

  // een tweede apparaat opent het spel: het eerste mag niet meer opslaan, tot het claimt
  const ck2 = await cookie(id);
  await fetch(URL + '/game', { headers: Object.assign({ Cookie: ck2 }, NAV) });
  r = await post('/api/spel/bewaar', ck, { rev_basis: 2, stand: s });
  assert.equal(r.status, 409);
  assert.equal((await r.json()).code, 'ander_apparaat');
  r = await post('/api/spel/claim', ck);
  assert.equal(r.status, 200);
  const cl = await r.json();
  assert.equal(cl.ok, true);
  assert.equal(cl.apparaat, d.apparaat);
  r = await post('/api/spel/bewaar', ck, { rev_basis: 2, stand: s });
  assert.equal(r.status, 200);
  r = await post('/api/spel/bewaar', ck2, { rev_basis: 3, stand: s });
  assert.equal(r.status, 409, 'nu is het tweede apparaat het andere');

  // het spel opnieuw openen geeft de opgeslagen stand en rev
  const d3 = opstartUit(await (await fetch(URL + '/game', { headers: Object.assign({ Cookie: ck }, NAV) })).text());
  assert.equal(d3.rev, 3);
  assert.deepEqual(d3.stand, s);
});

test('POST /api/spel/bewaar: profiel.char moet leeg of een geldig persoon zijn; naam en achtergrond zet alleen de server', async () => {
  const Persoon = require('../../gedeeld/persoon/persoon');
  const id = await account('Char');
  const ck = await cookie(id);
  const d = opstartUit(await (await fetch(URL + '/game', { headers: Object.assign({ Cookie: ck }, NAV) })).text());
  const lees = async r => [r.status, (await r.json()).code];

  // nog geen personage: leeg mag, zelf een persoon zetten niet (dat gaat via "Wie ben jij?")
  const s = SCHEMA.leeg();
  assert.deepEqual(await lees(await post('/api/spel/bewaar', ck, { apparaat: d.apparaat, rev_basis: 0, stand: s })), [200, undefined]);
  const p = Persoon.maak({ naam: 'Char' });
  assert.ok(Persoon.controle(p).ok);
  const zelf = SCHEMA.leeg(); zelf.profiel.char = p;
  assert.deepEqual(await lees(await post('/api/spel/bewaar', ck, { apparaat: d.apparaat, rev_basis: 1, stand: zelf })), [422, 'persoon']);

  // de server zette een personage (zoals lib/eerste-dag.js)
  const goed = SCHEMA.leeg(); goed.profiel.char = p;
  await pool.query('UPDATE spelstand SET stand = ? WHERE account_id = ?', [JSON.stringify(goed), id]);

  // ongeldige waarden, onbekend veld, onvolledig: 422 met pad
  const kapot = JSON.parse(JSON.stringify(goed));
  kapot.profiel.char.huid = 'paars';
  let r = await post('/api/spel/bewaar', ck, { apparaat: d.apparaat, rev_basis: 1, stand: kapot });
  assert.equal(r.status, 422);
  const j = await r.json();
  assert.equal(j.code, 'persoon');
  assert.ok(j.fouten.some(f => f.pad === 'huid'), JSON.stringify(j.fouten));
  const extra = JSON.parse(JSON.stringify(goed)); extra.profiel.char.geld = 5;
  assert.deepEqual(await lees(await post('/api/spel/bewaar', ck, { apparaat: d.apparaat, rev_basis: 1, stand: extra })), [422, 'persoon']);
  const half = JSON.parse(JSON.stringify(goed)); delete half.profiel.char.haar;
  assert.deepEqual(await lees(await post('/api/spel/bewaar', ck, { apparaat: d.apparaat, rev_basis: 1, stand: half })), [422, 'persoon']);
  // andere naam of achtergrond, of het personage wissen: geweigerd
  const naam = JSON.parse(JSON.stringify(goed)); naam.profiel.char.naam = 'Iemand';
  assert.deepEqual(await lees(await post('/api/spel/bewaar', ck, { apparaat: d.apparaat, rev_basis: 1, stand: naam })), [422, 'persoon']);
  assert.deepEqual(await lees(await post('/api/spel/bewaar', ck, { apparaat: d.apparaat, rev_basis: 1, stand: SCHEMA.leeg() })), [422, 'persoon']);
  // hetzelfde geldige personage met een andere instelling: goed
  goed.inst.zuinig = true;
  assert.deepEqual(await lees(await post('/api/spel/bewaar', ck, { apparaat: d.apparaat, rev_basis: 1, stand: goed })), [200, undefined]);
  const [[rij]] = await pool.query('SELECT stand FROM spelstand WHERE account_id = ?', [id]);
  assert.deepEqual(JSON.parse(rij.stand).profiel.char, p);
});
