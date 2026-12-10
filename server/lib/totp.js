'use strict';
// TOTP voor beheer (M0-07, 02 §8.3): RFC 6238 met HMAC-SHA1, stap 30 s, 6 cijfers, één stap ervoor of erna geldt ook.
// Het geheim (20 bytes) staat versleuteld in accounts.totp_geheim: AES-256-GCM met OW_SLEUTEL, als iv(12) tag(16) data.
// Een code werkt één keer per account (laatst gebruikte stap in het geheugen; na een herstart kan dezelfde code binnen
// zijn 90 s nog één keer, dat is de afweging tegen een extra kolom).

const crypto = require('crypto');

const STAP = 30;
const CIJFERS = 6;
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32(buf) {
  let bits = 0, waarde = 0, uit = '';
  for (const b of buf) {
    waarde = (waarde << 8) | b; bits += 8;
    while (bits >= 5) { uit += B32[(waarde >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) uit += B32[(waarde << (5 - bits)) & 31];
  return uit;
}

function uitBase32(s) {
  const kaal = String(s).toUpperCase().replace(/[\s=-]/g, '');
  let bits = 0, waarde = 0;
  const uit = [];
  for (const c of kaal) {
    const i = B32.indexOf(c);
    if (i < 0) throw new Error('geen base32');
    waarde = (waarde << 5) | i; bits += 5;
    if (bits >= 8) { uit.push((waarde >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(uit);
}

const maakGeheim = () => crypto.randomBytes(20);

function codeVoorStap(geheim, stap) {
  const teller = Buffer.alloc(8);
  teller.writeBigUInt64BE(BigInt(stap));
  const h = crypto.createHmac('sha1', geheim).update(teller).digest();
  const o = h[h.length - 1] & 15;
  const getal = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(getal % 10 ** CIJFERS).padStart(CIJFERS, '0');
}

const stapVan = ms => Math.floor(ms / 1000 / STAP);
const code = (geheim, nu = Date.now()) => codeVoorStap(geheim, stapVan(nu));

// de stap die past (binnen ±venster), of null
function controleer(geheim, invoer, nu = Date.now(), venster = 1) {
  const c = String(invoer || '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(c)) return null;
  const nuStap = stapVan(nu);
  let gevonden = null;
  for (let d = -venster; d <= venster; d++) {
    const verwacht = Buffer.from(codeVoorStap(geheim, nuStap + d));
    if (crypto.timingSafeEqual(verwacht, Buffer.from(c)) && gevonden === null) gevonden = nuStap + d;
  }
  return gevonden;
}

// laatst gebruikte stap per account: een code werkt één keer
const gebruikt = new Map();
function eenmalig(accountId, stap) {
  const vorige = gebruikt.get(accountId);
  if (vorige !== undefined && stap <= vorige) return false;
  gebruikt.set(accountId, stap);
  if (gebruikt.size > 10000) gebruikt.clear();
  return true;
}

// ---------------------------------------------------------------- versleutelen met OW_SLEUTEL
const sleutelVan = s => (s.length === 32 ? s : crypto.createHash('sha256').update(s).digest());

function versleutel(geheim, sleutel) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', sleutelVan(sleutel), iv);
  c.setAAD(Buffer.from('ow-totp'));
  const data = Buffer.concat([c.update(geheim), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]);
}

function ontsleutel(blob, sleutel) {
  const b = Buffer.from(blob);
  const d = crypto.createDecipheriv('aes-256-gcm', sleutelVan(sleutel), b.subarray(0, 12));
  d.setAAD(Buffer.from('ow-totp'));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]);
}

function otpauth(naam, geheim, uitgever = 'Onderwereld') {
  const label = encodeURIComponent(`${uitgever}:${naam}`);
  return `otpauth://totp/${label}?secret=${base32(geheim)}&issuer=${encodeURIComponent(uitgever)}&algorithm=SHA1&digits=${CIJFERS}&period=${STAP}`;
}

module.exports = { base32, uitBase32, maakGeheim, codeVoorStap, code, controleer, eenmalig, versleutel, ontsleutel, otpauth, STAP, CIJFERS };
