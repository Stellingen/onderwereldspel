'use strict';
// M0-06 en M5-03: account en inloggen, op een eigen server (poort 3294) met een eigen tijdelijke database.
// API: registreren met vier velden en herstelcode, sessiecookie, /api/ik, uitloggen, inloggen, herstellen met de herstelcode,
// verbannen, te jong, CSRF, de inlogrem met een vervalste X-Forwarded-For, kopteksten en het actieve apparaat.
// Formulieren zonder script (M5-03): registreren, inloggen, herstellen met code en per mail, gebruikersnaam vergeten,
// /account (wachtwoord, herstelcode, apparaten, voorkeur, gegevens), verwijderen en terugdraaien, /herroepen.
// Mail gaat naar de nep-verzender (een map); er gaat nooit iets naar buiten. Elke test maakt zijn eigen account.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const express = require('express');
const { SOCKET, GEBRUIKER, dbEnv, geheimenEnv, tijdelijkeDb } = require('../hulp/omgeving');
const { startServer, wachtOp } = require('../hulp/server');

const POORT = 3294;
const ZELF = { 'Content-Type': 'application/json', 'X-OW': '1', 'Sec-Fetch-Site': 'same-origin' };
const WW = 'paars konijn op de fiets';

let db, tdb, server, URL, DB_NAAM, MAILMAP;
test.before(async () => {
  tdb = await tijdelijkeDb('auth');
  db = tdb.pool;
  DB_NAAM = tdb.naam;
  MAILMAP = fs.mkdtempSync(path.join(os.tmpdir(), 'ow-auth-mail-'));
  server = await startServer({ poort: POORT, wachtMs: 60000,
    env: Object.assign(dbEnv(tdb.naam), geheimenEnv(), { OW_DEV: '1', OW_TEST: '1', OW_MAIL_MAP: MAILMAP }) });
  if (server.gestopt()) throw new Error('server start niet: ' + server.uitvoer().slice(-800));
  URL = server.url;
  // de server luistert al voor de migraties klaar zijn: wachten tot de database bij is
  await wachtOp(() => /"database verbonden"/.test(server.uitvoer()) || server.gestopt(), { ms: 120000, stap: 100 });
});
test.after(async () => {
  // foutregels van de server bij een rode test (zonder geheimen: de server logt die nooit)
  if (server) for (const r of server.uitvoer().split('\n')) if (/"niv":"fout"/.test(r)) console.log(r.slice(0, 600));
  if (server) await server.stop();
  if (tdb) await tdb.weg();
  if (MAILMAP) fs.rmSync(MAILMAP, { recursive: true, force: true });
});

// mails die de nep-verzender in de map schreef
function mails(soort) {
  return fs.readdirSync(MAILMAP).filter(f => f.endsWith('.json')).sort()
    .map(f => JSON.parse(fs.readFileSync(path.join(MAILMAP, f), 'utf8'))).filter(m => !soort || m.soort === soort);
}

const uniek = (p = 't') => `${p}${crypto.randomBytes(5).toString('hex')}`.slice(0, 20);

// kleine browser: houdt cookies bij
function klant() {
  const pot = new Map();
  async function vraag(pad, { methode = 'GET', lijf, ruw, koppen = {} } = {}) {
    const h = Object.assign({}, methode === 'GET' ? {} : ZELF, koppen);
    for (const k of Object.keys(h)) if (h[k] === '') delete h[k];
    if (pot.size) h.Cookie = [...pot].map(([k, v]) => `${k}=${v}`).join('; ');
    const body = ruw !== undefined ? ruw : lijf === undefined ? undefined : JSON.stringify(lijf);
    const r = await fetch(URL + pad, { method: methode, headers: h, body, redirect: 'manual' });
    for (const c of r.headers.getSetCookie()) {
      const [paar] = c.split(';');
      const i = paar.indexOf('=');
      const k = paar.slice(0, i), v = paar.slice(i + 1);
      if (!v || /Expires=Thu, 01 Jan 1970/i.test(c)) pot.delete(k); else pot.set(k, v);
    }
    let d = null;
    const tekst = await r.text();
    try { d = JSON.parse(tekst); } catch (e) { d = tekst; }
    return { status: r.status, d, h: r.headers, cookies: r.headers.getSetCookie() };
  }
  return { vraag, pot, post: (pad, lijf, koppen) => vraag(pad, { methode: 'POST', lijf, koppen }) };
}

async function registreer(k, naam = uniek(), extra = {}) {
  const r = await k.post('/api/registreer', Object.assign({ naam, ww: WW, maand: 5, jaar: '1995' }, extra));
  return Object.assign(r, { naam });
}

test('registreren: vier velden geven een account, een herstelcode en een sessiecookie', async () => {
  const k = klant();
  const r = await registreer(k, uniek('Reg_'));
  assert.equal(r.status, 201, JSON.stringify(r.d));
  assert.equal(r.d.naam, r.naam);
  assert.match(r.d.herstelcode, /^[A-HJ-NP-Z2-9]{4}(-[A-HJ-NP-Z2-9]{4}){3}$/);
  assert.equal(r.d.straatnaam, r.naam.replace(/_/g, ' ').slice(0, 16).trim());
  const c = r.cookies.find(x => x.startsWith('ow='));
  assert.ok(c, 'sessiecookie ow');
  assert.match(c, /HttpOnly/); assert.match(c, /SameSite=Lax/); assert.match(c, /Path=\//);
  assert.equal(r.h.get('cache-control'), 'no-store');
  const ik = await k.vraag('/api/ik');
  assert.equal(ik.status, 200);
  assert.equal(ik.d.naam, r.naam);
  assert.equal(ik.d.casino, true, '1995: 18+');
  assert.equal(ik.d.apparaat_hier, true);
  const [[a]] = await db.query('SELECT geboren, herstel_hash, ww_hash, rol, voorwaarden_versie FROM accounts WHERE naam_klein = ?', [r.naam.toLowerCase()]);
  assert.equal(a.geboren.toISOString().slice(0, 10), '1995-05-01');
  assert.equal(a.herstel_hash.length, 32);
  assert.match(a.ww_hash, /^scrypt\$/);
  assert.equal(a.rol, 'speler');
  const [[s]] = await db.query("SELECT COUNT(*) AS n FROM sessies s JOIN accounts a ON a.id = s.account_id WHERE a.naam_klein = ? AND s.soort = 'spel'", [r.naam.toLowerCase()]);
  assert.equal(+s.n, 1);
  // het token zelf staat nergens in de database
  const token = k.pot.get('ow');
  const [[t]] = await db.query('SELECT COUNT(*) AS n FROM sessies WHERE id = ?', [crypto.createHash('sha256').update(token).digest()]);
  assert.equal(+t.n, 1);
});

test('registreren: fouten bij het veld met de afgesproken tekst', async () => {
  const k = klant();
  const geval = async (lijf, status, veld, code) => {
    const r = await k.post('/api/registreer', Object.assign({ naam: uniek(), ww: WW, maand: 5, jaar: '1995' }, lijf));
    assert.equal(r.status, status, `${code}: ${JSON.stringify(r.d)}`);
    assert.equal(r.d.code, code); assert.equal(r.d.veld, veld);
    return r.d;
  };
  assert.equal((await geval({ naam: '' }, 400, 'naam', 'naam_leeg')).tekst, 'Vul een gebruikersnaam in.');
  await geval({ naam: 'piet jan' }, 400, 'naam', 'naam_teken');
  await geval({ naam: 'Adm1n_x' }, 400, 'naam', 'naam_verboden');
  assert.equal((await geval({ ww: 'kort' }, 400, 'ww', 'ww_kort')).tekst, 'Je wachtwoord moet minstens 10 tekens hebben. Nog 6 te gaan.');
  await geval({ ww: 'x'.repeat(65) }, 400, 'ww', 'ww_lang');
  await geval({ ww: 'password123' }, 400, 'ww', 'ww_zwak');
  const naam = uniek('Ww');
  await geval({ naam, ww: `ik ben ${naam} echt` }, 400, 'ww', 'ww_naam');
  assert.equal((await geval({ maand: '' }, 400, 'maand', 'maand_leeg')).tekst, 'Kies je geboortemaand.');
  await geval({ jaar: '' }, 400, 'jaar', 'jaar_leeg');
  await geval({ jaar: '95' }, 400, 'jaar', 'jaar_vorm');
  await geval({ jaar: '1850' }, 400, 'jaar', 'jaar_vreemd');
  await geval({ url: 'http://spam' }, 400, null, 'bot');
  const vreemd = await k.post('/api/registreer', { naam: uniek(), ww: WW, maand: 5, jaar: '1995', extra: 1 });
  assert.equal(vreemd.status, 400, 'onbekend veld');
});

test('registreren: bezette naam geeft 409 met drie vrije voorstellen; twee tegelijk geeft één account', async () => {
  const naam = uniek('Bez');
  assert.equal((await registreer(klant(), naam)).status, 201);
  const r = await registreer(klant(), naam.toUpperCase());
  assert.equal(r.status, 409);
  assert.equal(r.d.code, 'naam_bezet');
  assert.equal(r.d.tekst, 'Deze naam is al van iemand anders. Kies een van deze, of verzin zelf iets:');
  assert.equal(r.d.voorstel.length, 3);
  for (const v of r.d.voorstel) assert.match(v, /^[A-Za-z0-9_]{3,20}$/);
  const tegelijk = uniek('Teg');
  const [a, b] = await Promise.all([registreer(klant(), tegelijk), registreer(klant(), tegelijk)]);
  assert.deepEqual([a.status, b.status].sort(), [201, 409]);
  // straatnaam botst op de sleutel (P1et tegen Piet): toch een account, met een andere straatnaam
  const basis = 'Q' + crypto.randomBytes(4).toString('hex').replace(/[0-9]/g, 'a');
  const een = await registreer(klant(), basis + 'ie');
  const twee = await registreer(klant(), basis + '1e');
  assert.equal(een.status, 201); assert.equal(twee.status, 201, JSON.stringify(twee.d));
  assert.notEqual(twee.d.straatnaam, basis + '1e');
});

test('te jong: geweigerd met de afgesproken tekst, niets in de database, ow_lft houdt het 24 uur vast', async () => {
  const k = klant();
  const naam = uniek('Jong');
  const nu = new Date();
  const jaar = String(nu.getUTCFullYear() - 16);
  const maand = nu.getUTCMonth() + 1;                                  // 16 in deze maand: nog niet
  const r = await registreer(k, naam, { maand, jaar });
  assert.equal(r.status, 403);
  assert.equal(r.d.code, 'te_jong');
  assert.equal(r.d.titel, 'Nog even geduld');
  assert.equal(r.d.tekst, 'Onderwereld is voor spelers vanaf 16 jaar. Je kunt nog geen account maken.');
  const lft = r.cookies.find(c => c.startsWith('ow_lft='));
  assert.ok(lft); assert.match(lft, /HttpOnly/); assert.match(lft, /Max-Age=86400/);
  const [[n]] = await db.query('SELECT COUNT(*) AS n FROM accounts WHERE naam_klein = ?', [naam.toLowerCase()]);
  assert.equal(+n.n, 0);
  // terug met een ouder jaar: zelfde uitkomst
  const opnieuw = await registreer(k, naam, { maand: 1, jaar: '1990' });
  assert.equal(opnieuw.status, 403); assert.equal(opnieuw.d.code, 'te_jong');
  // een vervalst cookie telt niet
  const vals = klant();
  vals.pot.set('ow_lft', `${Date.now() + 1e6}.${'A'.repeat(32)}`);
  assert.equal((await registreer(vals)).status, 201);
  // 16 vorige maand: welkom
  const ouder = new Date(Date.UTC(nu.getUTCFullYear() - 16, nu.getUTCMonth() - 1, 1));
  assert.equal((await registreer(klant(), uniek(), { maand: ouder.getUTCMonth() + 1, jaar: String(ouder.getUTCFullYear()) })).status, 201);
  // 16 maar geen 18: geen casino
  const k17 = klant();
  assert.equal((await registreer(k17, uniek(), { maand: 1, jaar: String(nu.getUTCFullYear() - 17) })).status, 201);
  assert.equal((await k17.vraag('/api/ik')).d.casino, false);
});

test('uitloggen: sessie weg op de server, cookie gewist, Clear-Site-Data alleen cookies, verhaalsleutels weg', async () => {
  const k = klant();
  const r = await registreer(k);
  const token = k.pot.get('ow');
  const [[a]] = await db.query('SELECT id FROM accounts WHERE naam_klein = ?', [r.naam.toLowerCase()]);
  // een verhaalsleutel (die maakt server/verhaal; hier direct in de tabel)
  await db.query("INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op) VALUES (?, ?, 'verhaal', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 1 DAY, UTC_TIMESTAMP(3))",
    [crypto.randomBytes(32), a.id]);
  const uit = await k.post('/api/uitloggen', {});
  assert.equal(uit.status, 200);
  assert.equal(uit.h.get('clear-site-data'), '"cookies"');
  assert.ok(uit.cookies.some(c => /^ow=;/.test(c)), 'cookie gewist');
  const [[n]] = await db.query('SELECT COUNT(*) AS n FROM sessies WHERE account_id = ?', [a.id]);
  assert.equal(+n.n, 0);
  // het oude token werkt niet meer, ook niet als iemand het bewaard heeft
  const dief = klant(); dief.pot.set('ow', token);
  assert.equal((await dief.vraag('/api/ik')).status, 401);
  assert.equal((await k.vraag('/api/ik')).status, 401);
});

test('inloggen: goed, fout, onbekende naam met dezelfde tekst, verbannen pas na een juist wachtwoord', async () => {
  const naam = uniek('Log');
  await registreer(klant(), naam);
  const k = klant();
  const fout = await k.post('/api/inloggen', { naam, ww: 'verkeerd wachtwoord hier' });
  assert.equal(fout.status, 401);
  assert.equal(fout.d.tekst, 'Deze combinatie van naam en wachtwoord kennen we niet. Let op hoofdletters.');
  const onbekend = await k.post('/api/inloggen', { naam: uniek('Nie'), ww: WW });
  assert.equal(onbekend.status, 401);
  assert.equal(onbekend.d.tekst, fout.d.tekst);
  assert.equal((await k.post('/api/inloggen', { naam: '', ww: WW })).d.code, 'naam_leeg');
  const goed = await k.post('/api/inloggen', { naam: naam.toLowerCase(), ww: WW });
  assert.equal(goed.status, 200);
  assert.equal(goed.d.naam, naam);
  assert.equal((await k.vraag('/api/ik')).status, 200);
  // twee apparaten: allebei ingelogd, het laatste is actief
  const k2 = klant();
  await k2.post('/api/inloggen', { naam, ww: WW });
  assert.equal((await k2.vraag('/api/ik')).d.apparaat_hier, true);
  assert.equal((await k.vraag('/api/ik')).d.apparaat_hier, false);

  await db.query("UPDATE accounts SET status = 'verbannen', ban_reden = 'valsspelen' WHERE naam_klein = ?", [naam.toLowerCase()]);
  assert.equal((await k.vraag('/api/ik')).status, 403, 'bestaande sessie stopt meteen');
  const ban = await klant().post('/api/inloggen', { naam, ww: 'verkeerd wachtwoord hier' });
  assert.equal(ban.status, 401, 'zonder juist wachtwoord geen ban-melding');
  const ban2 = await klant().post('/api/inloggen', { naam, ww: WW });
  assert.equal(ban2.status, 403);
  assert.equal(ban2.d.code, 'verbannen');
  assert.match(ban2.d.tekst, /Dit account is gesloten\. Reden: valsspelen\./);
  assert.ok(!ban2.cookies.some(c => c.startsWith('ow=') && !/^ow=;/.test(c)), 'geen sessie');
});

test('herstellen met de herstelcode: nieuw wachtwoord, alle sessies weg, oude code ongeldig, nieuwe code werkt', async () => {
  const k = klant();
  const r = await registreer(k, uniek('Her'));
  const code = r.d.herstelcode;
  const nieuwWw = 'groene appel in de regen';
  const fout = await klant().post('/api/herstel', { naam: r.naam, code: 'AAAA-BBBB-CCCC-DDDD', ww: nieuwWw });
  assert.equal(fout.status, 401);
  assert.equal(fout.d.tekst, 'Deze combinatie van naam en herstelcode kennen we niet. Controleer de code. Streepjes en spaties maken niet uit.');
  const zwak = await klant().post('/api/herstel', { naam: r.naam, code, ww: 'qwertyuiop' });
  assert.equal(zwak.d.code, 'ww_zwak');
  const goed = await klant().post('/api/herstel', { naam: r.naam.toLowerCase(), code: code.toLowerCase().replace(/-/g, ' '), ww: nieuwWw });
  assert.equal(goed.status, 200, JSON.stringify(goed.d));
  assert.notEqual(goed.d.herstelcode, code);
  assert.equal(goed.cookies.length, 0, 'niet automatisch ingelogd');
  assert.equal((await k.vraag('/api/ik')).status, 401, 'oude sessie weg');
  assert.equal((await klant().post('/api/inloggen', { naam: r.naam, ww: WW })).status, 401, 'oud wachtwoord');
  assert.equal((await klant().post('/api/herstel', { naam: r.naam, code, ww: 'nog een ander wachtwoord' })).status, 401, 'oude code');
  const k2 = klant();
  assert.equal((await k2.post('/api/inloggen', { naam: r.naam, ww: nieuwWw })).status, 200);
  // ingelogd een nieuwe code maken (met wachtwoord)
  assert.equal((await k2.post('/api/herstelcode', { ww: 'verkeerd wachtwoord hier' })).status, 401);
  const nieuw = await k2.post('/api/herstelcode', { ww: nieuwWw });
  assert.equal(nieuw.status, 200);
  assert.equal((await klant().post('/api/herstel', { naam: r.naam, code: goed.d.herstelcode, ww: 'nog een ander wachtwoord' })).status, 401, 'vorige code dood');
  assert.equal((await klant().post('/api/herstel', { naam: r.naam, code: nieuw.d.herstelcode, ww: 'nog een ander wachtwoord' })).status, 200);
});

test('CSRF: zonder X-OW, zonder JSON, van een ander domein of zonder herkomst geweigerd', async () => {
  const k = klant();
  await registreer(k);
  const probeer = koppen => k.post('/api/uitloggen', {}, koppen);
  const geweigerd = async (koppen, waarom) => {
    const r = await k.vraag('/api/uitloggen', { methode: 'POST', lijf: {}, koppen });
    assert.equal(r.status, 403, waarom);
    assert.equal(r.d.code, 'csrf', waarom);
  };
  await geweigerd({ 'X-OW': '' }, 'zonder X-OW');
  await geweigerd({ 'Content-Type': 'text/plain' }, 'tekst in plaats van JSON');
  await geweigerd({ 'Content-Type': 'application/x-www-form-urlencoded' }, 'formulier');
  await geweigerd({ 'Sec-Fetch-Site': 'cross-site' }, 'ander domein');
  await geweigerd({ 'Sec-Fetch-Site': 'same-site' }, 'subdomein');
  await geweigerd({ 'Sec-Fetch-Site': '' }, 'geen herkomst');
  await geweigerd({ 'Sec-Fetch-Site': '', Origin: 'https://evil.example' }, 'Origin van een ander');
  await geweigerd({ 'Sec-Fetch-Site': '', Origin: 'null' }, 'Origin null');
  assert.equal((await k.vraag('/api/ik')).status, 200, 'nog ingelogd');
  const r = await probeer({ 'Sec-Fetch-Site': '', Origin: URL });
  assert.equal(r.status, 200, 'zonder Sec-Fetch-Site met de eigen Origin');
  // registreren en inloggen vallen er ook onder
  const reg = await klant().vraag('/api/registreer', { methode: 'POST', lijf: { naam: uniek(), ww: WW, maand: 1, jaar: '1990' }, koppen: { 'Sec-Fetch-Site': 'cross-site' } });
  assert.equal(reg.status, 403);
  const log = await klant().vraag('/api/inloggen', { methode: 'POST', lijf: { naam: 'x', ww: 'y' }, koppen: { 'X-OW': '' } });
  assert.equal(log.status, 403);
});

test('inlogrem: 5 fouten per naam en adres, een vervalste X-Forwarded-For helpt niet, de echte wachttijd', async () => {
  const naam = uniek('Rem');
  await registreer(klant(), naam);
  const k = klant();
  for (let i = 0; i < 5; i++) {
    const r = await k.post('/api/inloggen', { naam, ww: 'verkeerd wachtwoord ' + i }, { 'X-Forwarded-For': `203.0.113.${i + 1}`, 'X-Real-IP': `198.51.100.${i + 1}` });
    assert.equal(r.status, 401, `poging ${i + 1}`);
  }
  const dicht = await k.post('/api/inloggen', { naam, ww: WW }, { 'X-Forwarded-For': '192.0.2.99', 'X-Real-IP': '192.0.2.98' });
  assert.equal(dicht.status, 429, 'ook het goede wachtwoord wacht');
  assert.equal(dicht.d.code, 'rem');
  assert.ok(dicht.d.wacht > 14 * 60 && dicht.d.wacht <= 15 * 60, `wacht ${dicht.d.wacht}`);
  assert.equal(dicht.h.get('retry-after'), String(dicht.d.wacht));
  assert.equal(dicht.d.tekst, 'Je hebt het te vaak geprobeerd. Over 15 minuten kun je het opnieuw proberen.');
  // een ander account vanaf hetzelfde adres kan gewoon
  const ander = uniek('Rem');
  await registreer(klant(), ander);
  assert.equal((await klant().post('/api/inloggen', { naam: ander, ww: WW })).status, 200);
  // succes zet naam+adres terug op 0 (alleen mislukte pogingen tellen)
  const derde = uniek('Rem');
  await registreer(klant(), derde);
  for (let i = 0; i < 4; i++) await klant().post('/api/inloggen', { naam: derde, ww: 'verkeerd wachtwoord ' + i });
  assert.equal((await klant().post('/api/inloggen', { naam: derde, ww: WW })).status, 200);
  for (let i = 0; i < 4; i++) assert.equal((await klant().post('/api/inloggen', { naam: derde, ww: 'nog eens fout ' + i })).status, 401);
  // de herstelcode heeft een eigen rem: 5 per 15 minuten per naam en adres
  for (let i = 0; i < 5; i++) await klant().post('/api/herstel', { naam: derde, code: 'AAAA-BBBB-CCCC-DDD' + 'EFGHJ'[i], ww: 'groene appel in de regen' }, { 'X-Forwarded-For': `203.0.113.${i}` });
  assert.equal((await klant().post('/api/herstel', { naam: derde, code: 'AAAA-BBBB-CCCC-DDDK', ww: 'groene appel in de regen' })).status, 429);
});

test('kopteksten: strikte CSP zonder inline script, nosniff, framing dicht, noindex en no-store op de toegangspagina\'s', async () => {
  for (const p of ['/registreren', '/inloggen', '/wachtwoord-vergeten', '/gebruikersnaam-vergeten', '/herroepen']) {
    const a = await fetch(URL + p);
    assert.equal(a.status, 200, p);
    const csp = a.headers.get('content-security-policy');
    assert.match(csp, /script-src 'self'(;|$)/, p); assert.match(csp, /object-src 'none'/); assert.match(csp, /base-uri 'none'/);
    assert.match(csp, /form-action 'self'/); assert.match(csp, /frame-ancestors 'none'/);
    assert.ok(!/unsafe-eval|unsafe-inline/.test(csp), p);
    assert.equal(a.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(a.headers.get('x-frame-options'), 'DENY');
    assert.equal(a.headers.get('referrer-policy'), 'same-origin', 'een herstellink lekt niet naar buiten');
    assert.equal(a.headers.get('cache-control'), 'no-store');
    assert.equal(a.headers.get('x-robots-tag'), 'noindex, follow');
    assert.equal(a.headers.get('x-powered-by'), null);
    assert.equal(a.headers.get('strict-transport-security'), null, 'lokaal http: geen HSTS');
    const html = await a.text();
    assert.ok(!/<script(?![^>]*\bsrc=)/.test(html), `${p}: geen inline script`);
    assert.ok(!/ style="/.test(html), `${p}: geen style-attribuut`);
    assert.match(html, /<meta name="robots" content="noindex,follow">/);
    assert.doesNotMatch(html, /[–—]/, `${p}: geen gedachtestreepje`);
  }
  assert.match(await (await fetch(URL + '/registreren')).text(), /id="regForm"/);
  assert.match(await (await fetch(URL + '/inloggen')).text(), /id="logForm"/);
  const api = await fetch(URL + '/api/ik');
  assert.equal(api.status, 401);
  assert.equal(api.headers.get('x-content-type-options'), 'nosniff');
});

test('actief apparaat: een ander apparaat krijgt 409 ander_apparaat, claimen neemt het over', async () => {
  const { maakDb } = require('../../server/db/pool');
  const S = require('../../server/mw/sessie');
  const A = require('../../server/mw/apparaat');
  const ctx = { db: maakDb({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM }, null, { connectionLimit: 2 }), config: { productie: false } };
  const app = express();
  app.post('/schrijf', S.sessie(ctx), A.vereisApparaat(ctx), (req, res) => res.json({ ok: true }));
  app.post('/claim', S.sessie(ctx), (req, res, next) => A.claim(ctx.db, req).then(id => res.json({ id }), next));
  const server = await new Promise(r => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  const adres = `http://127.0.0.1:${server.address().port}`;
  try {
    const naam = uniek('App');
    const k1 = klant(); await registreer(k1, naam);
    const k2 = klant(); await k2.post('/api/inloggen', { naam, ww: WW });
    const doe = (k, pad) => fetch(adres + pad, { method: 'POST', headers: { Cookie: `ow=${k.pot.get('ow')}` } });
    assert.equal((await doe(k2, '/schrijf')).status, 200, 'laatst ingelogd is actief');
    const r = await doe(k1, '/schrijf');
    assert.equal(r.status, 409);
    assert.deepEqual(await r.json(), { fout: 'Je speelt nu op een ander apparaat verder.', code: 'ander_apparaat' });
    assert.equal((await doe(k1, '/claim')).status, 200);
    assert.equal((await doe(k1, '/schrijf')).status, 200);
    assert.equal((await doe(k2, '/schrijf')).status, 409);
    // zonder actief apparaat claimt de eerste schrijfactie het
    await db.query('UPDATE accounts SET apparaat = NULL WHERE naam_klein = ?', [naam.toLowerCase()]);
    assert.equal((await doe(k2, '/schrijf')).status, 200);
    assert.equal((await doe(k1, '/schrijf')).status, 409);
  } finally {
    server.close();
    await ctx.db.sluit();
  }
});

// ================================================================ M5-03: formulieren zonder script

// een formulier posten zoals een browser zonder script: urlencoded, Sec-Fetch-Site same-origin, geen X-OW
function stuur(k, pad, velden, koppen = {}) {
  return k.vraag(pad, { methode: 'POST', ruw: new URLSearchParams(velden).toString(),
    koppen: Object.assign({ 'Content-Type': 'application/x-www-form-urlencoded', 'Sec-Fetch-Site': 'same-origin', 'X-OW': '' }, koppen) });
}
const main = html => String(html).replace(/^[\s\S]*<main[^>]*>|<\/main>[\s\S]*$/g, '');
const veldFout = (html, id) => (new RegExp(`id="${id}-fout"[^>]*>(?:<span class="vh">Fout: </span>)<span data-fout-tekst>([^<]*)`).exec(html) || [])[1];
async function kaart(k) { return /name="kaart" value="([^"]+)"/.exec((await k.vraag('/registreren')).d)[1]; }
async function regForm(k, naam = uniek('Frm'), extra = {}) {
  const r = await stuur(k, '/registreren', Object.assign({ kaart: await kaart(k), naam, ww: WW, maand: '5', jaar: '1995', url: '' }, extra));
  return Object.assign(r, { naam });
}
async function accountId(naam) { return (await db.query('SELECT id FROM accounts WHERE naam_klein = ?', [naam.toLowerCase()]))[0][0].id; }

test('formulier registreren: alle fouten tegelijk bij hun veld, kaart en herkomst verplicht, daarna de herstelcode en naar het spel', async () => {
  const k = klant();
  const fout = await stuur(k, '/registreren', { kaart: await kaart(k), naam: 'ab', ww: 'kort', maand: '', jaar: '', url: '' });
  assert.equal(fout.status, 400);
  assert.equal(veldFout(fout.d, 'r-naam'), 'Te kort: minstens 3 tekens.');
  assert.equal(veldFout(fout.d, 'r-ww'), 'Je wachtwoord moet minstens 10 tekens hebben. Nog 6 te gaan.');
  assert.match(fout.d, /id="r-geb-fout"><span class="vh">Fout: <\/span><span data-fout-tekst>Kies je geboortemaand\./);
  assert.match(fout.d, /id="r-naam"[^>]*aria-invalid="true"/);
  assert.match(fout.d, /id="r-naam"[^>]*value="ab"/, 'ingevulde naam blijft staan');
  assert.doesNotMatch(fout.d, /value="kort"/, 'het wachtwoord komt nooit terug in de html');
  const zonderKaart = await stuur(k, '/registreren', { naam: uniek(), ww: WW, maand: '5', jaar: '1995' });
  assert.equal(zonderKaart.status, 400);
  assert.match(main(zonderKaart.d), /We konden je account niet aanmaken\./);
  const vreemd = await stuur(k, '/registreren', { kaart: await kaart(k), naam: uniek(), ww: WW, maand: '5', jaar: '1995' }, { 'Sec-Fetch-Site': 'cross-site' });
  assert.equal(vreemd.status, 403, 'formulier van een ander domein');
  const bezet = uniek('Bez');
  await registreer(klant(), bezet);
  const dubbel = await regForm(klant(), bezet.toUpperCase());
  assert.equal(dubbel.status, 409);
  assert.equal(veldFout(dubbel.d, 'r-naam'), 'Deze naam is al van iemand anders. Kies een van deze, of verzin zelf iets:');
  assert.equal((dubbel.d.match(/data-voorstel="/g) || []).length, 3, 'drie voorstellen');

  const r = await regForm(k);
  assert.equal(r.status, 201);
  const code = /data-code[^>]*>([A-Z0-9-]{19})</.exec(r.d)[1];
  assert.match(code, /^[A-HJ-NP-Z2-9]{4}(-[A-HJ-NP-Z2-9]{4}){3}$/);
  assert.match(main(r.d), /Welkom in de onderwereld/);
  assert.match(main(r.d), /<a class="knop knop--messing formulier__knop" href="\/game" data-bewaard>Ik heb hem bewaard<\/a>/);
  assert.ok(r.cookies.some(c => /^ow=[A-Za-z0-9_-]{43};/.test(c) && /HttpOnly/.test(c)));
  assert.ok(r.cookies.some(c => /^ow_in=1;/.test(c) && !/HttpOnly/.test(c)), 'ow_in voor de site');
  assert.equal((await k.vraag('/api/ik')).d.naam, r.naam);
  // de code als bestand, zonder script
  const best = await stuur(k, '/herstelcode.txt', { naam: r.naam, code });
  assert.equal(best.status, 200);
  assert.match(best.h.get('content-disposition'), /attachment; filename="onderwereld-herstelcode.txt"/);
  assert.match(best.d, new RegExp(`Gebruikersnaam: ${r.naam}\\nHerstelcode: ${code}\\n`));
  assert.equal((await stuur(k, '/herstelcode.txt', { naam: r.naam, code: '<script>' })).status, 400);
  // te jong: geen account, het scherm in plaats van het formulier
  const jong = klant();
  const tj = await regForm(jong, uniek('Jong'), { jaar: String(new Date().getUTCFullYear() - 15) });
  assert.equal(tj.status, 403);
  assert.match(main(tj.d), /Nog even geduld/);
  assert.match(main((await jong.vraag('/registreren')).d), /Nog even geduld/, 'ow_lft houdt het vast');
});

test('formulier inloggen: fout bij het veld, na drie keer de hulp, terug alleen naar een eigen pad, uitloggen', async () => {
  const naam = uniek('Fin');
  await registreer(klant(), naam);
  const k = klant();
  let pogingen = 0, r;
  for (let i = 0; i < 3; i++) {
    r = await stuur(k, '/inloggen', { naam, ww: 'verkeerd wachtwoord ' + i, terug: '/account', pogingen: String(pogingen) });
    assert.equal(r.status, 401);
    assert.equal(veldFout(r.d, 'l-ww'), 'Deze combinatie van naam en wachtwoord kennen we niet. Let op hoofdletters.');
    pogingen = +/name="pogingen" value="(\d+)"/.exec(r.d)[1];
  }
  assert.match(r.d, /Lukt het niet\? Kijk of Caps Lock aanstaat/);
  const onbekend = await stuur(klant(), '/inloggen', { naam: uniek('Nie'), ww: WW, terug: '/account', pogingen: '0' });
  assert.equal(veldFout(onbekend.d, 'l-ww'), veldFout(r.d, 'l-ww'), 'zelfde antwoord voor een naam die niet bestaat');
  assert.equal(veldFout((await stuur(klant(), '/inloggen', { naam: '', ww: '' })).d, 'l-naam'), 'Vul je gebruikersnaam in.');
  const goed = await stuur(k, '/inloggen', { naam, ww: WW, terug: '/account' });
  assert.equal(goed.status, 303);
  assert.equal(goed.h.get('location'), '/account');
  assert.equal((await k.vraag('/inloggen?terug=/account')).status, 303, 'al ingelogd: meteen door');
  for (const vals of ['//evil.example/x', 'https://evil.example', '/\\evil.example']) {
    const k2 = klant();
    const g = await stuur(k2, '/inloggen', { naam, ww: WW, terug: vals });
    assert.equal(g.h.get('location'), '/game', vals);
  }
  const uit = await stuur(k, '/uitloggen', {});
  assert.equal(uit.status, 303);
  assert.equal(uit.h.get('location'), '/');
  assert.equal(uit.h.get('clear-site-data'), '"cookies"');
  assert.equal((await k.vraag('/api/ik')).status, 401);
});

test('wachtwoord vergeten met de herstelcode, als formulier: nieuwe code op het scherm, overal uitgelogd', async () => {
  const k = klant();
  const r = await registreer(k, uniek('Fhc'));
  const fout = await stuur(klant(), '/wachtwoord-vergeten', { soort: 'code', naam: r.naam, code: 'AAAA-BBBB-CCCC-DDDD', ww: 'groene appel in de regen' });
  assert.equal(fout.status, 401);
  assert.equal(veldFout(fout.d, 'v-code'), 'Deze combinatie van naam en herstelcode kennen we niet. Controleer de code. Streepjes en spaties maken niet uit.');
  const goed = await stuur(klant(), '/wachtwoord-vergeten', { soort: 'code', naam: r.naam, code: r.d.herstelcode.replace(/-/g, ' ').toLowerCase(), ww: 'groene appel in de regen' });
  assert.equal(goed.status, 200);
  assert.match(main(goed.d), /Je wachtwoord is veranderd/);
  const nieuw = /data-code[^>]*>([A-Z0-9-]{19})</.exec(goed.d)[1];
  assert.notEqual(nieuw, r.d.herstelcode);
  assert.equal((await k.vraag('/api/ik')).status, 401);
  assert.equal((await klant().post('/api/inloggen', { naam: r.naam, ww: 'groene appel in de regen' })).status, 200);
});

test('wachtwoord vergeten per mail: zelfde antwoord in dezelfde tijd, link 30 minuten en eenmalig, mail bij een nieuw wachtwoord', async () => {
  const naam = uniek('Mail');
  const adres = `${naam.toLowerCase()}@example.test`;
  const k = klant();
  await registreer(k, naam);
  await db.query('UPDATE accounts SET email = ?, email_ok_op = UTC_TIMESTAMP(3) WHERE naam_klein = ?', [adres, naam.toLowerCase()]);
  const zonder = uniek('Zon');
  await registreer(klant(), zonder);                                     // bestaat, maar zonder e-mailadres
  const vraag = async wie => { const t = Date.now(); const r = await stuur(klant(), '/wachtwoord-vergeten', { soort: 'mail', wie }); return Object.assign(r, { ms: Date.now() - t }); };
  const a = await vraag(naam), b = await vraag(uniek('Nie')), c = await vraag(zonder), d = await vraag('niemand@example.test');
  const tekst = 'Hoort er een bevestigd e-mailadres bij deze gegevens, dan staat er nu een link in je mailbox.';
  for (const x of [a, b, c, d]) {
    assert.equal(x.status, 200);
    assert.ok(main(x.d).includes(tekst));
    assert.ok(x.ms >= 590, `altijd minstens 600 ms (${x.ms})`);
  }
  assert.equal(main(a.d), main(b.d), 'geen verschil tussen bestaand en onbestaand');
  const m = mails('herstel').filter(x => x.aan === adres);
  assert.equal(m.length, 1, 'één mail, alleen naar het bevestigde adres');
  assert.equal(mails('herstel').length, 1);
  const link = /http:\/\/[^\s]+\/wachtwoord-herstellen\?t=([A-Za-z0-9_-]{43})/.exec(m[0].tekst);
  assert.ok(link, 'link in de mail');
  const t = link[1];
  // het token staat alleen als sha256 in de database
  const [[rij]] = await db.query('SELECT verloopt_op FROM email_tokens WHERE id = ?', [crypto.createHash('sha256').update(t).digest()]);
  assert.ok(Math.abs(rij.verloopt_op.getTime() - Date.now() - 30 * 60e3) < 60e3, 'werkt 30 minuten');
  const pagina = await k.vraag('/wachtwoord-herstellen?t=' + t);
  assert.equal(pagina.status, 200);
  assert.match(pagina.d, new RegExp(`id="n-naam"[^>]*value="${naam}"`));
  const zwak = await stuur(klant(), '/wachtwoord-herstellen', { t, ww: 'qwertyuiop' });
  assert.equal(veldFout(zwak.d, 'n-ww'), 'Dit wachtwoord gebruiken heel veel mensen, dus het is makkelijk te raden. Kies een ander, bijvoorbeeld een zin van een paar woorden.');
  const goed = await stuur(klant(), '/wachtwoord-herstellen', { t, ww: 'groene appel in de regen' });
  assert.equal(goed.status, 200);
  assert.match(main(goed.d), /Je bent op al je apparaten uitgelogd\./);
  assert.equal((await k.vraag('/api/ik')).status, 401, 'alle sessies weg');
  const weer = await stuur(klant(), '/wachtwoord-herstellen', { t, ww: 'nog een ander wachtwoord' });
  assert.equal(weer.status, 410);
  assert.match(main(weer.d), /Deze link is verlopen of al gebruikt\./);
  assert.equal((await k.vraag('/wachtwoord-herstellen?t=' + 'x'.repeat(43))).status, 410);
  assert.equal((await klant().post('/api/inloggen', { naam, ww: 'groene appel in de regen' })).status, 200);
  const veranderd = mails('ww_veranderd').filter(x => x.aan === adres);
  assert.equal(veranderd.length, 1);
  assert.match(veranderd[0].onderwerp, /Je wachtwoord is veranderd/);
});

test('gebruikersnaam vergeten: zelfde antwoord, mail alleen naar een bevestigd adres', async () => {
  const naam = uniek('Gvn');
  const adres = `${naam.toLowerCase()}@example.test`;
  await registreer(klant(), naam);
  await db.query('UPDATE accounts SET email = ?, email_ok_op = UTC_TIMESTAMP(3) WHERE naam_klein = ?', [adres, naam.toLowerCase()]);
  const leeg = await stuur(klant(), '/gebruikersnaam-vergeten', { email: '' });
  assert.equal(veldFout(leeg.d, 'g-email'), 'Vul je e-mailadres in.');
  assert.equal(veldFout((await stuur(klant(), '/gebruikersnaam-vergeten', { email: 'geen adres' })).d, 'g-email'), 'Dit is geen e-mailadres. Controleer het nog eens.');
  const a = await stuur(klant(), '/gebruikersnaam-vergeten', { email: adres.toUpperCase() });
  const b = await stuur(klant(), '/gebruikersnaam-vergeten', { email: 'niemand@example.test' });
  assert.equal(main(a.d), main(b.d));
  assert.match(main(a.d), /Hoort er een account bij dit adres, dan staat je gebruikersnaam nu in je mailbox\./);
  const m = mails('naam').filter(x => x.aan === adres);
  assert.equal(m.length, 1);
  assert.match(m[0].tekst, new RegExp(`Die is: ${naam}`));
  assert.ok(!mails().some(x => x.aan === 'niemand@example.test'));
});

test('Mijn account: alleen ingelogd, apparaten, wachtwoord, herstelcode, voorkeur en gegevens', async () => {
  assert.equal((await klant().vraag('/account')).h.get('location'), '/inloggen?terug=%2Faccount');
  const k = klant();
  const r = await registreer(k, uniek('Acc'));
  const k2 = klant();
  await k2.post('/api/inloggen', { naam: r.naam, ww: WW }, { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1' });
  const p = await k.vraag('/account');
  assert.equal(p.status, 200);
  assert.ok(main(p.d).includes(`Ingelogd als ${r.naam}`));
  assert.match(main(p.d), /Je speelt gratis\./);
  // deze server draait zonder OW_BETAAL: betalen staat uit, dan belooft de site niets over lid worden (A2-8, 12 dec)
  assert.match(main(p.d), /E-mailadres: geen\. Dat heb je nu niet nodig\./);
  assert.match(main(p.d), /Safari op iOS, laatst actief vandaag om \d\d:\d\d/);
  assert.equal((main(p.d).match(/Dit apparaat/g) || []).length, 1);
  // het andere apparaat uitloggen
  const id = /name="sessie" value="([0-9a-f]{16})"/.exec(p.d)[1];
  const weg = await stuur(k, '/account', { doe: 'sessie', sessie: id });
  assert.equal(weg.status, 303);
  assert.equal((await k2.vraag('/api/ik')).status, 401);
  assert.equal((await k.vraag('/api/ik')).status, 200, 'dit apparaat blijft');
  // wachtwoord veranderen
  const fout = await stuur(k, '/account', { doe: 'ww', huidig: 'verkeerd wachtwoord hier', nieuw: 'groene appel in de regen' });
  assert.equal(fout.status, 401);
  assert.equal(veldFout(fout.d, 'a-huidig'), 'Dit wachtwoord klopt niet.');
  assert.match(fout.d, /<details class="uitklap" open>/, 'het formulier staat open bij een fout');
  const k3 = klant(); await k3.post('/api/inloggen', { naam: r.naam, ww: WW });
  const goed = await stuur(k, '/account', { doe: 'ww', huidig: WW, nieuw: 'groene appel in de regen', overal: '1' });
  assert.equal(goed.status, 303);
  assert.equal(goed.h.get('location'), '/account?gedaan=ww#toegang');
  assert.match(main((await k.vraag('/account?gedaan=ww')).d), /Je wachtwoord is veranderd\./);
  assert.equal((await k3.vraag('/api/ik')).status, 401, 'vinkje: andere apparaten uit');
  assert.equal((await k.vraag('/api/ik')).status, 200);
  // nieuwe herstelcode
  const code = await stuur(k, '/account', { doe: 'herstelcode', ww: 'groene appel in de regen' });
  assert.equal(code.status, 200);
  const nieuw = /data-code[^>]*>([A-Z0-9-]{19})</.exec(code.d)[1];
  assert.equal((await klant().post('/api/herstel', { naam: r.naam, code: r.d.herstelcode, ww: 'nog een ander wachtwoord' })).status, 401, 'oude code dood');
  assert.notEqual(nieuw, r.d.herstelcode);
  // voorkeur
  await stuur(k, '/account', { doe: 'voorkeur', ranglijst_uit: '1' });
  const [[a]] = await db.query('SELECT ranglijst_uit, profiel_publiek FROM accounts WHERE naam_klein = ?', [r.naam.toLowerCase()]);
  assert.deepEqual([a.ranglijst_uit, a.profiel_publiek], [1, 0]);
  // gegevens: drie keer per dag
  for (let i = 0; i < 3; i++) {
    const g = await k.vraag('/account/gegevens.json');
    assert.equal(g.status, 200);
    assert.equal(g.d.account.naam, r.naam);
    assert.ok(!JSON.stringify(g.d).includes('ww_hash') && !JSON.stringify(g.d).includes('herstel_hash'));
  }
  const vierde = await k.vraag('/account/gegevens.json');
  assert.equal(vierde.status, 429);
  assert.match(main(vierde.d), /Je kunt drie keer per dag je gegevens downloaden\. Morgen kan het weer\./);
  // zonder herkomst geweigerd
  assert.equal((await stuur(k, '/account', { doe: 'anderen' }, { 'Sec-Fetch-Site': 'cross-site' })).status, 403);
});

test('account verwijderen: bevestigen met wachtwoord of herstelcode, dicht, inloggen binnen de termijn draait het terug', async () => {
  const k = klant();
  const r = await registreer(k, uniek('Weg'));
  const scherm = await k.vraag('/account/verwijderen');
  assert.match(main(scherm.d), /Account verwijderen\?/);
  assert.match(main(scherm.d), /Na 14 dagen zijn je account en je spelstand voorgoed weg\./);
  const houden = await stuur(k, '/account/verwijderen', { doe: 'houden', bevestig: '' });
  assert.equal(houden.h.get('location'), '/account');
  const fout = await stuur(k, '/account/verwijderen', { doe: 'verwijderen', bevestig: 'verkeerd wachtwoord hier' });
  assert.equal(fout.status, 401);
  assert.equal(veldFout(fout.d, 'w-bevestig'), 'Dit wachtwoord of deze herstelcode klopt niet.');
  const weg = await stuur(k, '/account/verwijderen', { doe: 'verwijderen', bevestig: r.d.herstelcode.toLowerCase() });
  assert.equal(weg.status, 200);
  assert.match(main(weg.d), /Je account is dicht\. Op \d+ \w+ \d{4} is alles weg\./);
  assert.ok(weg.cookies.some(c => /^ow=;/.test(c)));
  const id = await accountId(r.naam);
  const [[a]] = await db.query('SELECT status FROM accounts WHERE id = ?', [id]);
  assert.equal(a.status, 'verwijderd');
  const [[log]] = await db.query("SELECT COUNT(*) AS n FROM beheer_log WHERE account_id = ? AND actie = 'account_verwijderen'", [id]);
  assert.equal(+log.n, 1);
  assert.equal((await k.vraag('/api/ik')).status, 401);
  // fout wachtwoord: hetzelfde als altijd; goed wachtwoord: de vraag
  assert.equal((await klant().post('/api/inloggen', { naam: r.naam, ww: 'verkeerd wachtwoord hier' })).status, 401);
  const vraag = await stuur(klant(), '/inloggen', { naam: r.naam, ww: WW, terug: '/game' });
  assert.equal(vraag.status, 403);
  assert.match(main(vraag.d), /Je account wordt op \d+ \w+ \d{4} verwijderd\. Wil je het toch houden\?/);
  assert.match(main(vraag.d), />Account houden</);
  assert.ok(!vraag.cookies.some(c => /^ow=[A-Za-z0-9]/.test(c)), 'nog niet ingelogd');
  const token = /name="houden" value="([^"]+)"/.exec(vraag.d)[1];
  assert.equal((await stuur(klant(), '/inloggen', { naam: r.naam, houden: token.replace(/.$/, c => (c === 'A' ? 'B' : 'A')), terug: '/game' })).status, 401, 'vervalst antwoord');
  const k2 = klant();
  const terug = await stuur(k2, '/inloggen', { naam: r.naam, houden: token, terug: '/game' });
  assert.equal(terug.status, 303);
  assert.equal((await k2.vraag('/api/ik')).status, 200);
  const [[b]] = await db.query('SELECT status FROM accounts WHERE id = ?', [id]);
  assert.equal(b.status, 'actief');
  // na de termijn: weg, zoals een naam die niet bestaat
  await stuur(k2, '/account/verwijderen', { doe: 'verwijderen', bevestig: WW });
  await db.query("UPDATE beheer_log SET t = UTC_TIMESTAMP(3) - INTERVAL 15 DAY WHERE account_id = ? AND actie = 'account_verwijderen'", [id]);
  assert.equal((await klant().post('/api/inloggen', { naam: r.naam, ww: WW })).status, 401);
});

test('herroepen zonder inloggen: altijd dezelfde bevestiging, een echte aankoop komt bij het beheer; ingelogd wel de fout', async () => {
  const naam = uniek('Hrp');
  const adres = `${naam.toLowerCase()}@example.test`;
  const k = klant();
  await registreer(k, naam);
  const id = await accountId(naam);
  await db.query('UPDATE accounts SET email = ?, email_ok_op = UTC_TIMESTAMP(3) WHERE id = ?', [adres, id]);
  const bewijs = 'OW-2026-' + crypto.randomInt(100000, 999999);
  // het plan bestaat pas met migratie 060 (M5-06); hier alleen voor de sleutel
  await db.query("INSERT IGNORE INTO plannen (id, tier, maanden, soort, prijs_cent, gewijzigd_op) VALUES ('vip_maand_los', 1, 1, 'los', 599, UTC_TIMESTAMP(3))");
  await db.query(`INSERT INTO betalingen (account_id, plan, soort, provider, bedrag_cent, btw_cent, status, bewijs_nr, gemaakt_op, betaald_op)
    VALUES (?, 'vip_maand_los', 'los', 'nep', 599, 104, 'betaald', ?, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) - INTERVAL 2 DAY)`, [id, bewijs]);
  const leeg = await stuur(klant(), '/herroepen', { naam: '', email: '', bewijs: '' });
  assert.equal(leeg.status, 400);
  assert.equal(veldFout(leeg.d, 'h-bewijs'), 'Vul het bewijsnummer uit je mail in.');
  const echt = await stuur(klant(), '/herroepen', { naam, email: adres, bewijs: bewijs.toLowerCase() });
  const nep = await stuur(klant(), '/herroepen', { naam: uniek('Nie'), email: 'niemand@example.test', bewijs: 'OW-2026-000000' });
  assert.equal(echt.status, 200); assert.equal(nep.status, 200);
  assert.equal(main(echt.d), main(nep.d));
  assert.match(main(echt.d), /Je herroeping is binnen/);
  const [[m]] = await db.query("SELECT COUNT(*) AS n FROM meldingen WHERE account_id = ? AND soort = 'betaling'", [id]);
  assert.equal(+m.n, 1, 'het verzoek staat bij het beheer');
  const ingelogd = await stuur(k, '/herroepen', { naam, email: adres, bewijs: 'OW-2026-000000' });
  assert.equal(ingelogd.status, 404);
  assert.match(main(ingelogd.d), /We vinden geen aankoop bij deze gegevens\./);
});

test('naamcontrole en Verzin er een', async () => {
  const bezet = uniek('Nmc');
  await registreer(klant(), bezet);
  const k = klant();
  assert.deepEqual((await k.vraag('/api/naam-vrij?naam=' + uniek('Vry'))).d, { vrij: true, tekst: 'Deze naam is nog vrij.' });
  const b = (await k.vraag('/api/naam-vrij?naam=' + bezet.toLowerCase())).d;
  assert.equal(b.vrij, false); assert.equal(b.code, 'naam_bezet'); assert.equal(b.voorstel.length, 3);
  assert.equal((await k.vraag('/api/naam-vrij?naam=a%20b')).d.code, 'naam_teken');
  assert.equal((await k.vraag('/api/naam-vrij?naam=Beheer_1')).d.code, 'naam_verboden');
  const v = (await k.vraag('/api/naam-verzin')).d.naam;
  assert.match(v, /^[A-Za-z0-9_]{3,20}$/);
  assert.equal((await k.vraag('/api/naam-vrij?naam=' + v)).d.vrij, true);
});
