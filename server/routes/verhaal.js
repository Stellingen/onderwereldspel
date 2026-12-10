'use strict';
// Routes voor het bevroren verhaal De Bezorger (M0-05, BOUWPLAN §3.2 punt 3 tot 7). Geen enkel verhaalbestand verandert;
// dit bestand bedient alleen de adressen die public/verhaal.html al gebruikt.
//
//   GET  /verhaal                 public/verhaal.html ingevuld zoals page() in de oude server.js, met eigen CSP (punt 3)
//   GET  /verhaal.html            301 naar /verhaal
//   GET  /game  (fetch)           de bevroren lijst server/verhaal/game-lijst.html (punt 4); een navigatie gaat door
//                                 naar het nieuwe klikspel (server/routes/spel.js, M1-01)
//   de oude /api-adressen         server/verhaal/compat.js (punt 5)
//   POST /api/verhaal/sleutel     met sessiecookie: nieuwe verhaalsleutel {token} (punt 6)
//   GET  /verhaal/start           kleine pagina (strikte CSP, nonce) die de sleutel in localStorage.ow_token zet (punt 6)
//   GET  /?login=1                302 naar /verhaal/start of naar /inloggen?terug=/verhaal/start (punt 7; tot M5-02 hier)
//   GET  /manifest.webmanifest    het manifest dat verhaal.html laadt, met de merknaam zoals de oude server

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const compat = require('../verhaal/compat');
const { stuur, pagina } = require('../mw/fouten');

const ROOT = path.join(__dirname, '..', '..');
const PUBLIC = path.join(ROOT, 'public');
const VERHAAL_HTML = path.join(PUBLIC, 'verhaal.html');
const MANIFEST = path.join(PUBLIC, 'manifest.webmanifest');

// eigen beveiligingsbeleid van /verhaal: inline script, Google Fonts en new Function (stad-cars.js) moeten blijven werken
const CSP_VERHAAL = "script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
  "font-src 'self' https://fonts.gstatic.com; connect-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; " +
  "worker-src 'self' blob:; frame-ancestors 'none'";

const escH = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// merknaam uit brand.json, met dezelfde standaard en BRAND_NAME als de oude server.js
function leesMerk(env = process.env) {
  const def = { name: 'Onderwereld', short: 'Onderwereld', genre: 'Nederlandstalige maffia-browsergame', tagline: 'Van rookie tot peetvader', url: 'https://mob.lunxa.com' };
  let merk;
  try { merk = Object.assign(def, JSON.parse(fs.readFileSync(path.join(ROOT, 'brand.json'), 'utf8'))); } catch (e) { merk = def; }
  if (env.BRAND_NAME) merk.name = merk.short = env.BRAND_NAME;
  merk.site = String(env.SITE_URL || merk.url).replace(/\/+$/, '');
  return merk;
}

// public/verhaal.html invullen zoals page() in server.js:346-364: {{TITLE}} en {{BRAND_JSON}} met dezelfde escaping
function vulVerhaal(sjabloon, merk) {
  const titel = `De Bezorger · ${merk.name}`;
  const brandJs = JSON.stringify({ name: merk.name, short: merk.short, genre: merk.genre, tagline: merk.tagline, url: merk.site })
    .replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/</g, '\\u003c');
  const map = { TITLE: escH(titel), BRAND_JSON: brandJs };
  return sjabloon.replace(/\{\{([A-Z_]+)\}\}/g, (alles, k) => (k in map ? map[k] : alles));
}

function startPagina(nonce) {
  return `<!doctype html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>De Bezorger · Onderwereld</title>
<style nonce="${nonce}">html,body{margin:0;min-height:100vh;background:#08090b;color:#e8e4da;font:16px/1.5 system-ui,sans-serif}
main{min-height:100vh;display:grid;place-items:center;text-align:center;padding:24px;box-sizing:border-box}
span{display:block;color:#f2c230;letter-spacing:.2em;font-size:13px;font-weight:700}a{color:#f2c230}[hidden]{display:none}</style>
</head>
<body>
<main><div><span>DE BEZORGER</span><p id="tekst">Het verhaal wordt geladen.</p><p id="fout" hidden>Dat lukte niet. <a href="/verhaal/start">Probeer het opnieuw</a>.</p></div></main>
<script nonce="${nonce}">
(function () {
  function mis() { document.getElementById('tekst').hidden = true; document.getElementById('fout').hidden = false; }
  fetch('/api/verhaal/sleutel', { method: 'POST', credentials: 'same-origin', headers: { 'X-OW': '1' } })
    .then(function (r) {
      if (r.status === 401) { location.replace('/inloggen?terug=/verhaal/start'); return null; }
      return r.ok ? r.json() : null;
    })
    .then(function (j) {
      if (!j) return;
      if (!j.token) return mis();
      try { localStorage.setItem('ow_token', j.token); } catch (e) { return mis(); }
      location.replace('/verhaal');
    })
    .catch(mis);
})();
</script>
</body>
</html>
`;
}

// kleine CSRF-controle tot server/mw/csrf.js (M0-06) er is: kop X-OW: 1, en geen verzoek van een andere site
function zelfdeSite(req) {
  if (req.get('x-ow') !== '1') return false;
  const site = req.get('sec-fetch-site');
  if (site && site !== 'same-origin') return false;
  const origin = req.get('origin');
  if (origin) {
    try { if (new URL(origin).host !== req.get('host')) return false; } catch (e) { return false; }
  }
  return true;
}

module.exports = function verhaal(app, ctx) {
  const merk = leesMerk();
  let verhaalHtml = null;
  const asyncR = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

  // punt 3: de verhaalpagina
  app.get('/verhaal.html', (req, res) => res.redirect(301, '/verhaal'));
  app.get('/verhaal', (req, res) => {
    if (verhaalHtml === null) verhaalHtml = vulVerhaal(fs.readFileSync(VERHAAL_HTML, 'utf8'), merk);
    res.status(200).set({
      'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', 'Content-Security-Policy': CSP_VERHAAL,
      'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Robots-Tag': 'noindex, nofollow'
    }).send(verhaalHtml);
  });

  // punt 4: fetch('/game') uit het verhaal krijgt de bevroren lijst; al het andere gaat door naar het klikspel
  app.get('/game', (req, res, next) => (compat.isLijstVerzoek(req) ? compat.stuurLijst(req, res) : next()));

  // punt 5: de oude API-adressen
  compat.koppelOudeApi(app, ctx);

  // punt 6: verhaalsleutel
  app.post('/api/verhaal/sleutel', asyncR(async (req, res) => {
    if (!ctx.db) return stuur(req, res, 503, 'druk');
    if (!zelfdeSite(req)) return res.status(403).json({ fout: 'Dat verzoek kan hier niet.', code: 'csrf' });
    const acc = await compat.spelSessie(ctx, req);
    if (!acc || acc.status === 'verwijderd') return res.status(401).json({ fout: 'Log eerst in.', code: 'niet_ingelogd' });
    if (acc.status === 'verbannen') return res.status(403).json({ fout: 'Dit profiel is verbannen.', code: 'verbannen' });
    const token = await compat.maakVerhaalSessie(ctx.db, acc.id, { apparaat: req.get('user-agent') });
    res.set('Cache-Control', 'no-store').json({ token });
  }));

  app.get('/verhaal/start', asyncR(async (req, res) => {
    const acc = ctx.db ? await compat.spelSessie(ctx, req) : null;
    if (!acc || acc.status === 'verwijderd') return res.redirect(302, '/inloggen?terug=/verhaal/start');
    if (acc.status === 'verbannen') {
      return res.status(403).set('Cache-Control', 'no-store').type('html')
        .send(pagina('Dit profiel is verbannen', 'Je kunt met dit profiel niet meer spelen.'));
    }
    const nonce = crypto.randomBytes(16).toString('base64');
    res.status(200).set({
      'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin', 'X-Robots-Tag': 'noindex, nofollow',
      'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; ` +
        "connect-src 'self'; img-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
    }).send(startPagina(nonce));
  }));

  // punt 7: het verhaal stuurt bij een ontbrekende of verlopen sleutel naar /?login=1 (tot M5-02 hier)
  app.get('/', asyncR(async (req, res, next) => {
    if (req.query.login !== '1') return next();
    const acc = ctx.db ? await compat.spelSessie(ctx, req) : null;
    res.set('Cache-Control', 'no-store');
    res.redirect(302, acc && acc.status === 'actief' ? '/verhaal/start' : '/inloggen?terug=/verhaal/start');
  }));

  // het manifest dat verhaal.html laadt; merknaam zoals de oude server.js
  if (fs.existsSync(MANIFEST)) {
    app.get('/manifest.webmanifest', (req, res) => {
      let man = {};
      try { man = JSON.parse(fs.readFileSync(MANIFEST, 'utf8')); } catch (e) { man = {}; }
      man.name = merk.name; man.short_name = merk.short; man.description = merk.tagline + '. ' + merk.genre + '.';
      res.set('Cache-Control', 'no-cache').type('application/manifest+json').send(JSON.stringify(man, null, 2));
    });
  }
};

// vóór de andere routes: /game (fetch) en /?login=1 moeten hier eerst langs; de rest gaat met next() door
module.exports.volgorde = 20;
module.exports.vulVerhaal = vulVerhaal;
module.exports.leesMerk = leesMerk;
module.exports.CSP_VERHAAL = CSP_VERHAAL;
