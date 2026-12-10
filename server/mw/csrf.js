'use strict';
// CSRF (M0-06, 02 §8.1, advies 02-techniek/03 M3, 08-website/09 §3.7).
// Op alles behalve GET, HEAD en OPTIONS:
//   1. Sec-Fetch-Site moet same-origin zijn; zonder die kop moet Origin gelijk zijn aan de site (OW_SITE_URL of SITE_URL,
//      lokaal zonder instelling: dezelfde host als het verzoek). Zonder beide: geweigerd.
//   2. de kop X-OW: 1 (dwingt bij een ander domein een preflight af, en die staan we niet toe) en, als er een lijf is,
//      Content-Type application/json. Een POST zonder lijf (zoals POST /api/verhaal/sleutel) hoeft geen type te hebben.
// Uitzonderingen:
//   - verzoeken met Authorization: Bearer (de oude verhaalcode, BOUWPLAN §3.2 punt 5). Een browser kan die kop vanaf een
//     ander domein niet meesturen zonder preflight, dus CSRF speelt daar niet; zulke routes lezen geen cookie.
//   - paden die zich aanmelden met csrf.vrij(pad): webhooks (de provider tekent die).
//   - de oude API-adressen van het verhaal (BOUWPLAN §3.2 punt 5): die werken alleen met Bearer en lezen nooit de cookie,
//     dus ook zonder Bearer is er niets te vervalsen; ze geven dan zelf 401.
//   - paden die zich aanmelden met csrf.formulier(pad) (straks POST /registreren en /inloggen zonder script): punt 1 blijft
//     verplicht, punt 2 niet.

const VRIJ = new Set(['/api/state', '/api/flag', '/api/redeem', '/api/me', '/api/session', '/api/version', '/api/leaderboard']);
const FORMULIER = new Set();

const GEWEIGERD = { fout: 'Dit verzoek is geweigerd. Laad de pagina opnieuw en probeer het nog eens.', code: 'csrf' };

function siteOrigins(env = process.env) {
  return String(env.OW_SITE_URL || env.SITE_URL || '').split(',').map(s => s.trim().replace(/\/+$/, '')).filter(Boolean);
}

function zelfdeSite(req, origins) {
  const site = req.get('sec-fetch-site');
  if (site) return site === 'same-origin';
  const origin = req.get('origin');
  if (!origin || origin === 'null') return false;
  if (origins.length) return origins.includes(origin);
  // geen site ingesteld (lokaal): Origin moet bij de host van dit verzoek horen
  try { return new URL(origin).host === req.get('host'); } catch (e) { return false; }
}

function maakCsrf(env = process.env) {
  const origins = siteOrigins(env);
  return function csrf(req, res, next) {
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
    if (VRIJ.has(req.path)) return next();
    if (/^Bearer\s+\S/.test(req.get('authorization') || '')) return next();
    if (!zelfdeSite(req, origins)) return res.status(403).json(GEWEIGERD);
    if (FORMULIER.has(req.path) && req.is('application/x-www-form-urlencoded')) return next();
    if (req.get('x-ow') !== '1') return res.status(403).json(GEWEIGERD);
    const lijf = req.headers['transfer-encoding'] || (req.headers['content-length'] && req.headers['content-length'] !== '0');
    if ((lijf || req.headers['content-type']) && !req.is('application/json')) return res.status(403).json(GEWEIGERD);
    next();
  };
}

module.exports = {
  maakCsrf, zelfdeSite, GEWEIGERD,
  vrij: pad => VRIJ.add(pad),
  formulier: pad => FORMULIER.add(pad)
};
