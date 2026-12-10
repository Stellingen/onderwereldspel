'use strict';
// Integrator: IP_HEADER en OW_SITE_URL worden alleen in server/config.js gelezen; mw/ip.js en mw/csrf.js krijgen ze via
// config en kijken zelf niet meer in process.env.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const config = require('../../server/config');
const { maakIp } = require('../../server/mw/ip');
const { maakCsrf } = require('../../server/mw/csrf');

const ROOT = path.join(__dirname, '..', '..');

function req(koppen, methode = 'POST', socket = '10.0.0.7') {
  const h = {};
  for (const [k, v] of Object.entries(koppen)) h[k.toLowerCase()] = v;
  return { method: methode, path: '/api/iets', headers: h, socket: { remoteAddress: socket },
    get: k => h[k.toLowerCase()], is: t => (h['content-type'] || '').includes(t) };
}
function csrfUit(mw, r) {
  let uit = 'door';
  mw(r, { status: s => ({ json: () => { uit = s; } }) }, () => {});
  return uit;
}

test('config leest IP_HEADER en OW_SITE_URL en controleert ze', () => {
  const leeg = config.laad({});
  assert.equal(leeg.ipKop, null);
  assert.deepEqual([...leeg.siteUrls], []);
  const c = config.laad({ IP_HEADER: ' X-Real-IP ', OW_SITE_URL: 'https://voorbeeld.nl/, http://127.0.0.1:3101' });
  assert.equal(c.ipKop, 'x-real-ip');
  assert.deepEqual([...c.siteUrls], ['https://voorbeeld.nl', 'http://127.0.0.1:3101']);
  assert.equal(config.laad({ SITE_URL: 'https://oud.nl' }).siteUrls[0], 'https://oud.nl', 'SITE_URL als terugval');
  assert.equal(config.laad({ OW_IP_KOP: 'cf-connecting-ip' }).ipKop, 'cf-connecting-ip');
  assert.throws(() => config.laad({ IP_HEADER: 'x real ip' }), /IP_HEADER/);
  assert.throws(() => config.laad({ OW_SITE_URL: 'voorbeeld.nl' }), /OW_SITE_URL/);
  assert.throws(() => config.laad({ OW_SITE_URL: 'https://voorbeeld.nl/pad' }), /OW_SITE_URL/);
});

test('mw/ip.js en mw/csrf.js volgen config, niet process.env', () => {
  for (const f of ['ip.js', 'csrf.js']) {
    const code = fs.readFileSync(path.join(ROOT, 'server', 'mw', f), 'utf8');
    assert.ok(!/process\.env/.test(code), `server/mw/${f} leest process.env niet`);
  }
  const oud = { IP_HEADER: process.env.IP_HEADER, OW_SITE_URL: process.env.OW_SITE_URL };
  process.env.IP_HEADER = 'x-nep';
  process.env.OW_SITE_URL = 'https://nep.example';
  try {
    const cfg = config.laad({ IP_HEADER: 'x-real-ip', OW_SITE_URL: 'https://voorbeeld.nl' });
    const ip = maakIp({ config: cfg });
    const r = req({ 'x-real-ip': '9.9.9.9', 'x-nep': '1.1.1.1', 'x-forwarded-for': '2.2.2.2' });
    ip(r, {}, () => {});
    assert.equal(r.owIp, '9.9.9.9');
    const zonder = maakIp({ config: config.laad({}) });
    const r2 = req({ 'x-real-ip': '9.9.9.9', 'x-nep': '1.1.1.1' });
    zonder(r2, {}, () => {});
    assert.equal(r2.owIp, '10.0.0.7', 'zonder IP_HEADER het socketadres');

    const csrf = maakCsrf(cfg);
    const basis = { 'x-ow': '1', host: 'voorbeeld.nl' };
    assert.equal(csrfUit(csrf, req(Object.assign({ origin: 'https://voorbeeld.nl' }, basis))), 'door');
    assert.equal(csrfUit(csrf, req(Object.assign({ origin: 'https://nep.example' }, basis))), 403);
    const lokaal = maakCsrf(config.laad({}));
    assert.equal(csrfUit(lokaal, req({ 'x-ow': '1', host: '127.0.0.1:3101', origin: 'http://127.0.0.1:3101' })), 'door');
    assert.equal(csrfUit(lokaal, req({ 'x-ow': '1', host: '127.0.0.1:3101', origin: 'https://nep.example' })), 403);
  } finally {
    for (const [k, v] of Object.entries(oud)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
});
