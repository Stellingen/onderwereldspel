'use strict';
// Beveiligingskopteksten (M0-06, 02 §8.5, advies 02-techniek/03 M6).
// Op elk antwoord van de routes: nosniff, X-Frame-Options, Referrer-Policy, Permissions-Policy, COOP, CORP en de strikte
// CSP met een nonce die per verzoek nieuw is (res.locals.nonce, in sjablonen {{NONCE}}). HSTS alleen in productie (lokaal
// is het http). Een route met een ander beleid (het verhaal, BOUWPLAN §3.2 punt 3) zet zijn eigen Content-Security-Policy
// over deze heen met res.set. Geen 'unsafe-eval', nergens.
// report-uri /api/csp komt erbij zodra routes/csp.js bestaat.

const crypto = require('crypto');

function strikt(n) {
  return [
    "default-src 'self'", `script-src 'self' 'nonce-${n}'`, "script-src-attr 'none'",
    `style-src 'self' 'nonce-${n}'`, "style-src-attr 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self'",
    "connect-src 'self'", "media-src 'self' blob:", "worker-src 'self' blob:", "manifest-src 'self'", "object-src 'none'",
    "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'"
  ].join('; ');
}

// overgangsbeleid (tijdens de bouw op /game): geïnjecteerde <script> draait niet, een handler wel
function overgang(n) {
  return strikt(n)
    .replace(`script-src 'self' 'nonce-${n}'`, `script-src 'self' 'unsafe-inline'; script-src-elem 'self' 'nonce-${n}'`)
    .replace("script-src-attr 'none'", "script-src-attr 'unsafe-inline'");
}

const VAST = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), fullscreen=(self)',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin'
};

function maakVeilig(ctx) {
  const productie = !!(ctx.config && ctx.config.productie);
  return function veilig(req, res, next) {
    const n = crypto.randomBytes(16).toString('base64');
    res.locals.nonce = n;
    res.set(VAST);
    if (productie) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    res.set('Content-Security-Policy', strikt(n));
    next();
  };
}

module.exports = { maakVeilig, strikt, overgang, VAST };
