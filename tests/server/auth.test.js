'use strict';
// M0-06: inloggen op de testserver (3199). Registreren met vier velden en herstelcode, sessiecookie, /api/ik, uitloggen,
// inloggen, herstellen met de herstelcode, verbannen, te jong, CSRF, de inlogrem met een vervalste X-Forwarded-For,
// kopteksten en het actieve apparaat. Elke test maakt zijn eigen account.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mysql = require('mysql2/promise');
const express = require('express');
const { URL, SOCKET, GEBRUIKER, DB_NAAM } = require('../hulp/omgeving');

const ZELF = { 'Content-Type': 'application/json', 'X-OW': '1', 'Sec-Fetch-Site': 'same-origin' };
const WW = 'paars konijn op de fiets';

let db;
test.before(() => { db = mysql.createPool({ socketPath: SOCKET, user: GEBRUIKER, database: DB_NAAM, connectionLimit: 2, timezone: 'Z' }); });
test.after(() => db.end());

const uniek = (p = 't') => `${p}${crypto.randomBytes(5).toString('hex')}`.slice(0, 20);

// kleine browser: houdt cookies bij
function klant() {
  const pot = new Map();
  async function vraag(pad, { methode = 'GET', lijf, koppen = {} } = {}) {
    const h = Object.assign({}, methode === 'GET' ? {} : ZELF, koppen);
    if (pot.size) h.Cookie = [...pot].map(([k, v]) => `${k}=${v}`).join('; ');
    const r = await fetch(URL + pad, { method: methode, headers: h, body: lijf === undefined ? undefined : JSON.stringify(lijf), redirect: 'manual' });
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
  assert.equal(s.n, 1);
  // het token zelf staat nergens in de database
  const token = k.pot.get('ow');
  const [[t]] = await db.query('SELECT COUNT(*) AS n FROM sessies WHERE id = ?', [crypto.createHash('sha256').update(token).digest()]);
  assert.equal(t.n, 1);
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
  assert.equal(n.n, 0);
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
  assert.equal(n.n, 0);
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

test('kopteksten: strikte CSP met nonce per verzoek, nosniff, framing dicht', async () => {
  const a = await fetch(URL + '/registreren');
  const b = await fetch(URL + '/registreren');
  assert.equal(a.status, 200);
  const csp = a.headers.get('content-security-policy');
  const n = /'nonce-([A-Za-z0-9+/=]+)'/.exec(csp)[1];
  assert.notEqual(n, /'nonce-([A-Za-z0-9+/=]+)'/.exec(b.headers.get('content-security-policy'))[1], 'nonce per verzoek');
  const html = await a.text();
  assert.ok(html.includes(`<script nonce="${n}">`) && html.includes(`<style nonce="${n}">`));
  assert.ok(!html.includes('{{NONCE}}'));
  assert.match(csp, /script-src 'self' 'nonce-/); assert.match(csp, /object-src 'none'/); assert.match(csp, /base-uri 'none'/);
  assert.ok(!/unsafe-eval/.test(csp));
  assert.equal(a.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(a.headers.get('x-frame-options'), 'DENY');
  assert.equal(a.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.equal(a.headers.get('cross-origin-opener-policy'), 'same-origin');
  assert.match(a.headers.get('permissions-policy'), /camera=\(\)/);
  assert.equal(a.headers.get('x-powered-by'), null);
  assert.equal(a.headers.get('strict-transport-security'), null, 'lokaal http: geen HSTS');
  await b.text();
  for (const p of ['/inloggen', '/wachtwoord-vergeten']) {
    const r = await fetch(URL + p);
    assert.equal(r.status, 200, p);
    assert.match(await r.text(), /id="logForm"/);
  }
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
