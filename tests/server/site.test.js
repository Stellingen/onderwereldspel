'use strict';
// M5-02: het raamwerk van de site op de testserver (3199): routetabel, doorverwijzingen (ook /?login=1, BOUWPLAN §3.2
// punt 7), sjabloon, kop, tabbalk, voet, beveiligingsbeleid zonder nonce, gewicht (FEITEN §11.5) en de teksten op de
// gerenderde pagina’s (scripts/site-check.js: 0 fouten en 0 waarschuwingen).

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const mysql = require('mysql2/promise');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');
const SITE = require('../../server/routes/site');
const C = require('../../scripts/site-check');
const compat = require('../../server/verhaal/compat');

const br = s => zlib.brotliCompressSync(Buffer.from(s), { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }).length;
const haal = (pad, opt = {}) => fetch(URL + pad, Object.assign({ redirect: 'manual' }, opt));
const KB = 1024;

const html = {};
test.before(async () => {
  for (const p of SITE.PAGINAS) {
    const r = await haal(p.pad);
    html[p.pad] = { r, t: await r.text() };
  }
});

test('elke pagina uit de routetabel: 200, eigen titel, beschrijving, canonical en één h1, zonder JavaScript compleet', () => {
  const titels = new Set(), beschr = new Set();
  assert.equal(SITE.PAGINAS.length, 8, 'start en zeven tabs (de Pixelstad is eraf, besluit eigenaar 12 dec)');
  for (const p of SITE.PAGINAS) {
    const { r, t } = html[p.pad];
    assert.equal(r.status, 200, p.pad);
    assert.match(r.headers.get('content-type'), /^text\/html/);
    const titel = t.match(/<title>([^<]+)<\/title>/g);
    assert.equal(titel.length, 1, `${p.pad}: één title`);
    const b = t.match(/<meta name="description" content="([^"]+)">/)[1];
    titels.add(titel[0]); beschr.add(b);
    assert.match(t, new RegExp(`<link rel="canonical" href="[^"]*${p.pad.replace('/', '\\/')}">`));
    assert.equal((t.match(/<h1[ >]/g) || []).length, 1, `${p.pad}: één h1`);
    assert.match(t, /<html lang="nl"/);
    // zonder script: kop, tabbalk, banner met knop en voet staan in de html
    assert.match(t, /<nav class="tabbalk" aria-label="Onderdelen van Onderwereld">/);
    assert.match(t, /<footer class="voet">/);
    assert.match(t, /<noscript><link rel="stylesheet" href="\/site\/site\.[0-9a-f]{10}\.css"><\/noscript>/);
    assert.equal(r.headers.get('x-robots-tag'), 'noindex, nofollow', 'buiten productie nooit indexeren');
    assert.equal(r.headers.get('content-language'), 'nl');
  }
  assert.equal(titels.size, 8, 'titels uniek');
  assert.equal(beschr.size, 8, 'beschrijvingen uniek');
});

test('tabbalk: zeven tabs met een eigen adres, de actieve met aria-current', () => {
  const verwacht = [['spel', '/spel'], ['klussen', '/klussen'], ['verhaal', '/verhaalmodus'],
    ['casino', '/casino'], ['families', '/families'], ['lidmaatschap', '/lidmaatschap'], ['hulp', '/hulp']];
  for (const p of SITE.PAGINAS) {
    const t = html[p.pad].t;
    const tabs = [...t.matchAll(/<a class="tab tab--([a-z]+)" href="([^"]+)"( aria-current="page")?>/g)];
    assert.deepEqual(tabs.map(m => [m[1], m[2]]), verwacht, p.pad);
    const actief = tabs.filter(m => m[3]).map(m => m[1]);
    assert.deepEqual(actief, p.tab ? [p.tab] : [], `${p.pad}: actieve tab`);
    assert.match(t, new RegExp(`<html lang="nl" data-tab="${p.tab || 'start'}">`));
  }
});

test('beveiligingsbeleid: geen nonce, geen inline script, de kritieke css met sha256', () => {
  for (const p of SITE.PAGINAS) {
    const { r, t } = html[p.pad];
    const csp = r.headers.get('content-security-policy');
    assert.doesNotMatch(csp, /nonce|unsafe-inline|unsafe-eval/, p.pad);
    assert.match(csp, /script-src 'self'; script-src-attr 'none'/);
    const stijlen = [...t.matchAll(/<style>([\s\S]*?)<\/style>/g)];
    assert.equal(stijlen.length, 1, 'één inline style');
    const hash = crypto.createHash('sha256').update(stijlen[0][1]).digest('base64');
    assert.ok(csp.includes(`'sha256-${hash}'`), 'de hash in het beleid hoort bij de inline css');
    for (const s of t.matchAll(/<script\b([^>]*)>/g)) if (!/type="application\/ld\+json"/.test(s[1])) assert.match(s[1], /\bsrc="\/site\/site\.[0-9a-f]{10}\.js" defer/, 'elk script heeft src en defer (behalve JSON-LD, 08 §7)');
    assert.doesNotMatch(t, /\sstyle="/, 'geen style-attribuut (style-src-attr none)');
    assert.doesNotMatch(t, /\son[a-z]+="/, 'geen inline handlers');
  }
});

test('geen verzoek naar een andere host of naar /js/ en /css/ van het verhaal', () => {
  for (const p of SITE.PAGINAS) {
    const t = html[p.pad].t;
    const bronnen = [...t.matchAll(/\s(?:src|srcset|poster|data)="([^"]+)"/g)].map(m => m[1])
      .concat([...t.matchAll(/<link\b[^>]*\bhref="([^"]+)"/g)].filter(m => !/rel="canonical"/.test(m[0])).map(m => m[1]))
      .concat([...t.matchAll(/url\(([^)]+)\)/g)].map(m => m[1].replace(/["']/g, '')))
      .concat([...t.matchAll(/<use href="([^"]+)"/g)].map(m => m[1]));
    for (const b of bronnen) {
      assert.ok(/^(\/(?!\/)|#|data:)/.test(b), `${p.pad}: bron op een andere host: ${b}`);
      assert.ok(!/^\/(js|css)\//.test(b), `${p.pad}: bron uit het verhaal: ${b}`);
    }
    assert.doesNotMatch(t, /fonts\.googleapis|fonts\.gstatic/);
  }
});

test('gewicht: binnen de budgetten van FEITEN §11.5', async () => {
  const start = html['/'].t;
  const kern = start.match(/<style>([\s\S]*?)<\/style>/)[1];
  assert.ok(br(start) <= 18 * KB, `html / br ${br(start)} B ≤ 18 KB`);
  for (const p of SITE.PAGINAS) assert.ok(br(html[p.pad].t) <= 30 * KB, `${p.pad} br ≤ 30 KB`);
  assert.ok(br(kern) <= 6 * KB, `kritieke css br ${br(kern)} B ≤ 6 KB`);
  assert.ok((start.match(/<[a-z][^>]*>/g) || []).length <= 800, 'DOM ≤ 800 op /');
  const css = start.match(/\/site\/site\.[0-9a-f]{10}\.css/)[0], js = start.match(/\/site\/site\.[0-9a-f]{10}\.js/)[0];
  const cssT = await (await haal(css)).text(), jsT = await (await haal(js)).text();
  assert.ok(cssT.length + kern.length <= 50 * KB, 'css site onverpakt ≤ 50 KB (FEITEN §11.1)');
  assert.ok(br(cssT) <= 10 * KB, 'site.css br ≤ 10 KB');
  assert.ok(br(jsT) <= 8 * KB, 'site.js br ≤ 8 KB');
  assert.doesNotMatch(cssT + kern, /backdrop-filter/);
  // geen kleurwaarden in de site-css buiten de tokens: alleen --site-verhaal (FEITEN §12) is een eigen token
  const eigen = cssT + require('node:fs').readFileSync(require('node:path').join(__dirname, '../../public/site/site-kern.css'), 'utf8');
  assert.deepEqual((eigen.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/g) || []), ['#F58350']);
});

test('html, css en js: compressie, sterke ETag en de juiste cache', async () => {
  let r = await haal('/klussen', { headers: { 'Accept-Encoding': 'br' } });
  assert.equal(r.headers.get('content-encoding'), 'br');
  assert.equal(r.headers.get('cache-control'), 'no-cache');
  const etag = r.headers.get('etag');
  assert.match(etag, /^"[0-9a-f]{10}-br"$/);
  r = await haal('/klussen', { headers: { 'Accept-Encoding': 'br', 'If-None-Match': etag } });
  assert.equal(r.status, 304);
  const css = html['/'].t.match(/\/site\/site\.[0-9a-f]{10}\.css/)[0];
  r = await haal(css);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('cache-control'), 'public, max-age=31536000, immutable');
  assert.match(r.headers.get('content-type'), /^text\/css/);
  r = await haal('/site/site.0000000000.css');
  assert.equal(r.status, 404);
  assert.equal(r.headers.get('cache-control'), 'no-store', 'nooit immutable op een onbekende hash');
});

test('doorverwijzingen: één stap, 301', async () => {
  const gevallen = [
    ['/misdaden', '/klussen'], ['/rangen', '/spel#rangen'], ['/training', '/spel#training'], ['/start', '/registreren'],
    ['/index', '/'], ['/index.html', '/'], ['/families/garde', '/families#garde'], ['/casino/zoete-buit', '/casino/suikerbaron'],
    ['/Casino/', '/casino'], ['/KLUSSEN', '/klussen'], ['/spel/', '/spel'], ['/Misdaden/', '/klussen'], ['/?register=1', '/registreren'],
    ['/klussen/?via=qr', '/klussen?via=qr']
  ];
  for (const [van, naar] of gevallen) {
    const r = await haal(van);
    assert.equal(r.status, 301, van);
    assert.equal(new globalThis.URL(r.headers.get('location'), URL).href.replace(URL, ''), naar, van);
  }
  const r = await haal('/.well-known/change-password');
  assert.equal(r.status, 302);
  assert.equal(r.headers.get('location'), '/account#toegang');
  // een andere querystring geeft gewoon de pagina
  assert.equal((await haal('/klussen?via=qr')).status, 200);
});

test('/?login=1 (BOUWPLAN §3.2 punt 7): zonder sessie naar inloggen, met sessie naar /verhaal/start', async () => {
  for (const q of ['/?login=1', '/?login=1&verlopen=1']) {
    const r = await haal(q);
    assert.equal(r.status, 302, q);
    assert.equal(r.headers.get('location'), '/inloggen?terug=/verhaal/start', q);
  }
  const pool = mysql.createPool({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, connectionLimit: 1, timezone: 'Z' });
  const naam = 'Site_' + crypto.randomBytes(3).toString('hex');
  let id;
  try {
    const [a] = await pool.query('INSERT INTO accounts SET ?', [{ naam, naam_klein: naam.toLowerCase(), straatnaam: naam,
      straatnaam_sleutel: naam.toLowerCase(), ww_hash: 'x', geboren: '2000-03-01', voorwaarden_versie: 1 }]);
    id = a.insertId;
    const token = crypto.randomBytes(32).toString('base64url');
    await pool.query(`INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op)
      VALUES (?, ?, 'spel', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 1 DAY, UTC_TIMESTAMP(3))`, [compat.hash(token), id]);
    const r = await haal('/?login=1&verlopen=1', { headers: { Cookie: 'ow=' + token } });
    assert.equal(r.status, 302);
    assert.equal(r.headers.get('location'), '/verhaal/start');
    // de gewone startpagina blijft hetzelfde voor iedereen, ook met een sessie
    const t = await (await haal('/', { headers: { Cookie: 'ow=' + token } })).text();
    assert.equal(t, html['/'].t);
  } finally {
    if (id) await pool.query('DELETE FROM accounts WHERE id = ?', [id]);
    await pool.end();
  }
});

test('de teksten op de gerenderde pagina’s: site-check 0 fouten en 0 waarschuwingen, geen open punt of plaatshouder', () => {
  for (const p of SITE.PAGINAS) {
    const t = html[p.pad].t;
    const uit = C.controleerHtml(t, p.pad);
    assert.deepEqual(uit.vondsten.map(v => `[${v.regel}] ${v.stuk}`), [], p.pad);
    assert.doesNotMatch(t.replace(/<style>[\s\S]*?<\/style>/, ''), /\{[a-z_]+\}|\[\[|undefined|NaN/);
  }
  // de startpagina heeft de tekst van 08-teksten/01
  const s = html['/'].t;
  for (const stuk of ['Gratis misdaadspel in je browser', 'Zo begin je', 'Wat we niet doen', 'Je eerste klus wacht bij Centraal.',
    'Kost het iets?', 'Een Nederlands misdaadspel', 'hulp bij gokken']) assert.ok(s.includes(stuk), stuk);
});
