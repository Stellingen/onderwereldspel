'use strict';
// M0-06 en M0-07: de losse bouwstenen zonder server. Wachtwoordregels en scrypt, herstelcode, IP-kop, leeftijdsregel,
// namen, remteller, TOTP (vectoren uit RFC 6238) en het versleutelen van het TOTP-geheim.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const WW = require('../../server/lib/wachtwoord');
const HERSTEL = require('../../server/lib/herstel');
const TOTP = require('../../server/lib/totp');
const { clientIp } = require('../../server/mw/ip');
const S = require('../../server/mw/sessie');
const REM = require('../../server/mw/rem');
const V = require('../../server/mw/veilig');
const auth = require('../../server/routes/auth');

test('wachtwoord: regels', () => {
  assert.deepEqual(WW.vorm(''), { code: 'ww_leeg' });
  assert.deepEqual(WW.vorm('a'.repeat(9)), { code: 'ww_kort', n: 1 });
  assert.equal(WW.vorm('a'.repeat(10)), null);
  assert.equal(WW.vorm('a'.repeat(64)), null);
  assert.deepEqual(WW.vorm('a'.repeat(65)), { code: 'ww_lang' });
  assert.equal(WW.vorm('één twee drie'), null, 'spaties en accenten mogen');
  assert.deepEqual(WW.vorm('ｆｕｌｌｗｉｄｔｈ'), { code: 'ww_kort', n: 1 }, 'NFKC: 9 tekens');
  assert.deepEqual(WW.controleer('pietje1234567', 'Pietje'), { code: 'ww_naam' });
  assert.deepEqual(WW.controleer('qwertyuiop'), { code: 'ww_zwak' });
  assert.deepEqual(WW.controleer('Password123'), { code: 'ww_zwak' }, 'lijst los van hoofdletters');
  assert.deepEqual(WW.controleer('mijn onderwereld wachtwoord'), { code: 'ww_zwak' });
  assert.equal(WW.controleer('paars konijn op de fiets', 'Pietje'), null);
  assert.equal(WW.zwakkeLijst().size, 10000);
});

test('wachtwoord: scrypt-hash, vergelijken, nephash', async () => {
  const h = await WW.maakHash('paars konijn op de fiets');
  assert.match(h, /^scrypt\$32768\$8\$3\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);
  assert.ok(!h.includes('konijn'));
  assert.deepEqual(await WW.klopt('paars konijn op de fiets', h), { ok: true, opnieuw: false });
  assert.equal((await WW.klopt('paars konijn op de fietS', h)).ok, false);
  assert.equal((await WW.klopt('x', 'onzin')).ok, false);
  assert.equal((await WW.nepControle('iets')).ok, false);
  // NFKC: dezelfde tekst in een andere vorm klopt ook
  const h2 = await WW.maakHash('café latte twee');
  assert.equal((await WW.klopt('café latte twee', h2)).ok, true);
});

test('herstelcode: vorm, normaliseren, eenmalig te vergelijken', () => {
  const geheim = crypto.randomBytes(32);
  const codes = new Set();
  for (let i = 0; i < 200; i++) {
    const c = HERSTEL.maakCode();
    assert.match(c, /^[A-HJ-NP-Z2-9]{4}(-[A-HJ-NP-Z2-9]{4}){3}$/);
    codes.add(c);
  }
  assert.equal(codes.size, 200);
  const c = HERSTEL.maakCode();
  const h = HERSTEL.hash(c, geheim);
  assert.equal(h.length, 32);
  assert.ok(HERSTEL.klopt(c, h, geheim));
  assert.ok(HERSTEL.klopt(' ' + c.toLowerCase().replace(/-/g, ' ') + ' ', h, geheim), 'spaties en kleine letters');
  assert.ok(HERSTEL.klopt(c.replace(/-/g, ''), h, geheim));
  assert.ok(!HERSTEL.klopt(HERSTEL.maakCode(), h, geheim));
  assert.ok(!HERSTEL.klopt(c, null, geheim));
  assert.ok(!HERSTEL.klopt('', h, geheim));
  assert.ok(!HERSTEL.klopt(c, h, crypto.randomBytes(32)), 'ander geheim');
  assert.equal(HERSTEL.normaliseer('OOOO-1111-IIII-LLLL'), null, 'tekens buiten het alfabet');
});

test('IP: socketadres tenzij IP_HEADER, X-Forwarded-For nooit, IPv6 per /64', () => {
  const req = (kop, adres) => ({ headers: kop, socket: { remoteAddress: adres } });
  assert.equal(clientIp(req({ 'x-forwarded-for': '1.2.3.4' }, '::ffff:10.0.0.7'), null), '10.0.0.7');
  assert.equal(clientIp(req({ 'x-forwarded-for': '1.2.3.4', 'x-real-ip': '9.9.9.9' }, '10.0.0.7'), 'x-real-ip'), '9.9.9.9');
  assert.equal(clientIp(req({ 'x-real-ip': 'onzin' }, '10.0.0.7'), 'x-real-ip'), '10.0.0.7');
  assert.equal(clientIp(req({}, '2001:db8:aa:bb:1:2:3:4'), null), '2001:db8:aa:bb::/64');
  assert.equal(clientIp(req({}, '2001:db8::1'), null), '2001:db8:0:0::/64');
});

test('leeftijd: telt vanaf de eerste dag van de maand na de geboortemaand', () => {
  const g = (j, m) => new Date(Date.UTC(j, m - 1, 1));
  const nu = new Date(Date.UTC(2026, 11, 10));                       // 10 december 2026
  assert.equal(S.magVanaf(g(2010, 12), 16, nu), false, '16 deze maand: nog niet');
  assert.equal(S.magVanaf(g(2010, 11), 16, nu), true, '16 vorige maand: wel');
  assert.equal(S.magVanaf(g(2010, 11), 16, new Date(Date.UTC(2026, 10, 30, 23))), false, 'laatste dag van de maand: nog niet');
  assert.equal(S.magVanaf(g(2008, 11), 18, nu), true);
  assert.equal(S.magVanaf(g(2008, 12), 18, nu), false);
  assert.equal(S.jarigVanaf(2010, 12, 16).toISOString(), '2027-01-01T00:00:00.000Z', 'december schuift naar januari');
  assert.equal(S.jarigVanaf(2010, 1, 16).toISOString(), '2026-02-01T00:00:00.000Z');
  assert.deepEqual(auth.geborenUit('', '2000'), { veld: 'maand', code: 'maand_leeg' });
  assert.deepEqual(auth.geborenUit(3, ''), { veld: 'jaar', code: 'jaar_leeg' });
  assert.deepEqual(auth.geborenUit(3, '99'), { veld: 'jaar', code: 'jaar_vorm' });
  assert.deepEqual(auth.geborenUit(3, '1899'), { veld: 'jaar', code: 'jaar_vreemd' });
  assert.deepEqual(auth.geborenUit(3, '2099'), { veld: 'jaar', code: 'jaar_vreemd' });
  assert.equal(auth.geborenUit('7', '1990').tekst, '1990-07-01');
});

test('namen: gebruikersnaam, verboden namen, straatnaam en sleutel', () => {
  assert.equal(auth.naamVorm(''), 'naam_leeg');
  assert.equal(auth.naamVorm('ab'), 'naam_kort');
  assert.equal(auth.naamVorm('a'.repeat(21)), 'naam_lang');
  assert.equal(auth.naamVorm('piet jan'), 'naam_teken');
  assert.equal(auth.naamVorm('Piet_123'), null);
  for (const n of ['Admin', '4dm1n', 'b3h33r_x', 'Onderw3reld', 'hulp']) assert.ok(auth.naamVerboden(n), n);
  assert.ok(!auth.naamVerboden('Schulpjes'));
  assert.equal(auth.straatSleutel('Kéés de M0l'), 'keesdemol');
  assert.equal(auth.straatnaamKandidaten('Piet_de_Vries')[0], 'Piet de Vries');
  assert.equal(auth.straatnaamKandidaten('Eenheel_lange_naam20')[0], 'Eenheel lange na');
  assert.match(auth.straatnaamKandidaten('_123')[0], /^Speler/);
  for (const k of auth.straatnaamKandidaten('Pietje')) assert.ok(k.length <= 16 && /^[A-Za-z]/.test(k), k);
});

test('remteller: vaste vensters met echte wachttijd', () => {
  let t = 1000;
  const r = REM.maakTeller({ max: 2, ms: 60e3, nu: () => t });
  assert.ok(r.raak('a').ok); assert.ok(r.raak('a').ok);
  const nee = r.raak('a');
  assert.equal(nee.ok, false); assert.equal(nee.wacht, 60);
  assert.ok(r.raak('b').ok, 'andere sleutel');
  t += 60e3;
  assert.ok(r.raak('a').ok, 'nieuw venster');
  r.stop();
  assert.equal(REM.remTekst(61), 'Je hebt het te vaak geprobeerd. Over 2 minuten kun je het opnieuw proberen.');
  assert.equal(REM.remTekst(30), 'Je hebt het te vaak geprobeerd. Over 1 minuut kun je het opnieuw proberen.');
});

test('TOTP: RFC 6238-vectoren, venster van één stap, versleutelen', () => {
  const geheim = Buffer.from('12345678901234567890');
  // RFC 6238 bijlage B (SHA1, 8 cijfers); wij gebruiken de laatste 6
  for (const [s, acht] of [[59, '94287082'], [1111111109, '07081804'], [1234567890, '89005924'], [2000000000, '69279037']]) {
    assert.equal(TOTP.code(geheim, s * 1000), acht.slice(2), `t=${s}`);
  }
  const nu = 1234567890 * 1000;
  assert.notEqual(TOTP.controleer(geheim, TOTP.code(geheim, nu - 30e3), nu), null, 'één stap terug');
  assert.notEqual(TOTP.controleer(geheim, TOTP.code(geheim, nu + 30e3), nu), null, 'één stap vooruit');
  assert.equal(TOTP.controleer(geheim, TOTP.code(geheim, nu - 90e3), nu), null, 'drie stappen terug');
  assert.equal(TOTP.controleer(geheim, 'abcdef', nu), null);
  assert.equal(TOTP.base32(geheim), 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
  assert.deepEqual(TOTP.uitBase32('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'), geheim);
  const sleutel = crypto.randomBytes(32);
  const blob = TOTP.versleutel(geheim, sleutel);
  assert.ok(blob.length <= 96);
  assert.deepEqual(TOTP.ontsleutel(blob, sleutel), geheim);
  assert.throws(() => TOTP.ontsleutel(blob, crypto.randomBytes(32)));
  assert.ok(TOTP.eenmalig(-1, 100)); assert.ok(!TOTP.eenmalig(-1, 100)); assert.ok(TOTP.eenmalig(-1, 101));
});

test('kopteksten: strikte CSP zonder unsafe', () => {
  const c = V.strikt('abc');
  assert.match(c, /script-src 'self' 'nonce-abc'/);
  assert.match(c, /frame-ancestors 'none'/);
  assert.ok(!/unsafe-eval|unsafe-inline'; script|script-src[^;]*unsafe-inline/.test(c));
  assert.match(V.overgang('abc'), /script-src-elem 'self' 'nonce-abc'/);
});
