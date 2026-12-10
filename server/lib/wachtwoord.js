'use strict';
// Wachtwoorden (M0-06, 02 §8.2, advies 02-techniek/03 M4, 08-website/09 §3.3).
// - scrypt uit node:crypto: N = 2^15, r = 8, p = 3, in de threadpool; opgeslagen als scrypt$N$r$p$zout$hash (base64).
// - hooguit twee berekeningen tegelijk (2 kernen); de rest wacht in de rij.
// - vergelijken met timingSafeEqual; bij een onbekende naam toch een berekening tegen een nephash (gelijke tijd).
// - regels: 10 tot 64 tekens na NFKC, spaties tellen, nooit afkappen; niet de naam erin, niet "onderwereld",
//   niet in server/lib/zwak-ww.txt (10.000 veelgebruikte wachtwoorden van 10 tekens of meer, kleine letters).
// Wachtwoorden komen nooit in een log of foutmelding.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const P = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 2 ** 20 };
const LENGTE = { min: 10, max: 64 };
const TEGELIJK = 2;

// ---------------------------------------------------------------- rij: hooguit TEGELIJK berekeningen
let bezig = 0;
const rij = [];
function metPlek(fn) {
  return new Promise((ja, nee) => {
    const start = () => {
      bezig++;
      Promise.resolve().then(fn).then(ja, nee).finally(() => {
        bezig--;
        const volgende = rij.shift();
        if (volgende) volgende();
      });
    };
    if (bezig < TEGELIJK) start(); else rij.push(start);
  });
}

const schoon = ww => String(ww).normalize('NFKC');

function kdf(ww, zout, o) {
  return metPlek(() => new Promise((ja, nee) => {
    crypto.scrypt(schoon(ww), zout, 32, { N: o.N, r: o.r, p: o.p, maxmem: P.maxmem }, (e, k) => (e ? nee(e) : ja(k)));
  }));
}

async function maakHash(ww) {
  const zout = crypto.randomBytes(16);
  const k = await kdf(ww, zout, P);
  return `scrypt$${P.N}$${P.r}$${P.p}$${zout.toString('base64')}$${k.toString('base64')}`;
}

// { ok, opnieuw }: opnieuw = bij succes de hash vervangen (oudere, zwakkere instellingen)
async function klopt(ww, opgeslagen) {
  const delen = String(opgeslagen || '').split('$');
  if (delen.length !== 6 || delen[0] !== 'scrypt') return { ok: false, opnieuw: false };
  const [, N, r, p, z, h] = delen;
  const o = { N: +N, r: +r, p: +p };
  if (!Number.isInteger(o.N) || !Number.isInteger(o.r) || !Number.isInteger(o.p) || o.N > P.N * 4) return { ok: false, opnieuw: false };
  const verwacht = Buffer.from(h, 'base64');
  const k = await kdf(ww, Buffer.from(z, 'base64'), o);
  const ok = k.length === verwacht.length && crypto.timingSafeEqual(k, verwacht);
  return { ok, opnieuw: ok && (o.N < P.N || o.r !== P.r || o.p !== P.p) };
}

// nephash: één keer per proces gemaakt, voor onbekende namen
let nep = null;
async function nepControle(ww) {
  if (!nep) nep = maakHash(crypto.randomBytes(18).toString('base64'));
  await klopt(ww, await nep);
  return { ok: false, opnieuw: false };
}

// ---------------------------------------------------------------- regels
let zwak = null;
function zwakkeLijst() {
  if (!zwak) {
    zwak = new Set(fs.readFileSync(path.join(__dirname, 'zwak-ww.txt'), 'utf8').split('\n').map(s => s.trim()).filter(Boolean));
  }
  return zwak;
}

const lengte = s => [...s].length;

// vormregels die de browser ook kent: { code, n? } of null
function vorm(ww) {
  if (ww === undefined || ww === null || ww === '') return { code: 'ww_leeg' };
  if (typeof ww !== 'string') return { code: 'ww_leeg' };
  const s = schoon(ww);
  const n = lengte(s);
  if (n < LENGTE.min) return { code: 'ww_kort', n: LENGTE.min - n };
  if (n > LENGTE.max) return { code: 'ww_lang' };
  return null;
}

// alle regels: vorm, de naam erin, de merknaam, de lijst
function controleer(ww, naam) {
  const f = vorm(ww);
  if (f) return f;
  const klein = schoon(ww).toLowerCase();
  if (naam && klein.includes(String(naam).normalize('NFKC').toLowerCase())) return { code: 'ww_naam' };
  if (klein.includes('onderwereld') || zwakkeLijst().has(klein)) return { code: 'ww_zwak' };
  return null;
}

module.exports = { maakHash, klopt, nepControle, controleer, vorm, LENGTE, P, zwakkeLijst };
