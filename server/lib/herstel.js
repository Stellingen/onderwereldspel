'use strict';
// Herstelcode (M0-06, 08 §8, advies 08-website/09 §3.2 en 05-privacy).
// 16 tekens in vier groepen uit ABCDEFGHJKLMNPQRSTUVWXYZ23456789 (32 tekens, 5 bits per teken, samen 80 bits),
// bijvoorbeeld K7QM-2WXA-PH9D-TR4N. Opgeslagen als HMAC-SHA256(OW_GEHEIM, code) in accounts.herstel_hash; de code zelf
// bewaren we nergens. Bij het invullen maken streepjes, spaties en kleine letters niet uit. Een nieuwe code maakt de oude
// ongeldig (de kolom wordt overschreven).

const crypto = require('crypto');

const ALFABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const LENGTE = 16;

function maakCode() {
  const b = crypto.randomBytes(LENGTE);
  let s = '';
  for (let i = 0; i < LENGTE; i++) s += ALFABET[b[i] & 31];          // 256 is een veelvoud van 32: geen scheefheid
  return s.match(/.{4}/g).join('-');
}

// invoer van de speler naar de kale vorm (16 tekens) of null
function normaliseer(invoer) {
  if (typeof invoer !== 'string' || invoer.length > 64) return null;
  const s = invoer.toUpperCase().replace(/[\s\-‐-―_.]/g, '');
  if (s.length !== LENGTE) return null;
  for (const c of s) if (!ALFABET.includes(c)) return null;
  return s;
}

function hash(code, geheim) {
  const kaal = normaliseer(code);
  if (!kaal) return null;
  return crypto.createHmac('sha256', geheim).update('herstel:' + kaal).digest();
}

// vergelijkt in vaste tijd; opgeslagen mag null zijn (geen code gemaakt)
function klopt(code, opgeslagen, geheim) {
  const h = hash(code, geheim) || crypto.createHmac('sha256', geheim).update('herstel:ongeldig').digest();
  const o = Buffer.isBuffer(opgeslagen) && opgeslagen.length === 32 ? opgeslagen : Buffer.alloc(32);
  return crypto.timingSafeEqual(h, o) && Buffer.isBuffer(opgeslagen) && normaliseer(code) !== null;
}

module.exports = { maakCode, normaliseer, hash, klopt, ALFABET, LENGTE };
