'use strict';
// Foutafhandeling (02 §8.9). API-fouten altijd JSON {fout, code}; pagina's krijgen een eenvoudige foutpagina.
// De pagina's in de stijl van de site komen met M5; dit is het vangnet.

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const isApi = req => req.path === '/api' || req.path.startsWith('/api/');

// nonce: die van mw/veilig.js (res.locals.nonce). De CSP laat alleen een <style> met die nonce toe; zonder nonce stond de
// pagina zonder opmaak (speeltest mobiel 15, hertest). Zonder CSP (fout vóór veilig.js) werkt de stijl ook zonder nonce.
function pagina(titel, tekst, extra = '', nonce = null) {
  return `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><meta name="color-scheme" content="dark"><title>${esc(titel)} · Onderwereld</title>
<style${nonce ? ` nonce="${esc(nonce)}"` : ''}>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#08090b;color:#e8e4da;font:16px/1.5 system-ui,sans-serif}
main{max-width:420px;padding:24px}h1{font-size:24px;margin:0 0 8px}a{color:#f2c230}.knoppen{display:flex;flex-wrap:wrap;gap:12px;margin-top:20px}
.knop{display:inline-flex;align-items:center;min-height:44px;padding:0 18px;border-radius:12px;border:1px solid #2a2c31;color:#e8e4da;text-decoration:none;font-weight:600}
.knop--hoofd{background:#f2c230;border-color:#f2c230;color:#1b1a17}.klein{color:#a8a294;font-size:13px}</style></head>
<body><main><h1>${esc(titel)}</h1><p>${esc(tekst)}</p>${extra}</main></body></html>`;
}

const TEKST = {
  niet_gevonden: ['Doodlopende steeg', 'Deze pagina bestaat niet.'],
  serverfout: ['Er ging iets mis', 'Hier ging iets mis aan onze kant. We hebben het genoteerd.'],
  druk: ['Even druk', 'Even druk. Probeer het zo opnieuw.'],
  onderhoud: ['Onderhoud', 'We zijn even bezig met onderhoud. Probeer het zo opnieuw.'],
  ongeldig: ['Dat ging niet goed', 'Het verzoek klopt niet.'],
  te_groot: ['Te groot', 'Wat je stuurt is te groot.']
};

function stuur(req, res, status, code, extra = {}) {
  const [titel, tekst] = TEKST[code] || TEKST.serverfout;
  if (res.headersSent) return;
  res.status(status).set('Cache-Control', 'no-store');
  if (isApi(req)) return res.json(Object.assign({ fout: tekst, code }, extra));
  // altijd een weg terug: opnieuw proberen (dezelfde pagina) en naar het spel of de voorpagina; het kenmerk klein eronder
  const spel = req.path === '/game' || req.path.startsWith('/game/');
  const verwijzing = code === 'niet_gevonden'
    ? `<div class="knoppen"><a class="knop knop--hoofd" href="${spel ? '/game' : '/'}">${spel ? 'Terug naar het spel' : 'Naar de voorpagina'}</a></div>`
    : `<div class="knoppen"><a class="knop knop--hoofd" href="${esc(req.originalUrl || req.path || '/')}">Opnieuw proberen</a>`
      + `<a class="knop" href="${spel ? '/game' : '/'}">${spel ? 'Terug naar Start' : 'Naar de voorpagina'}</a></div>`
      + (extra.req ? `<p class="klein">Kenmerk: ${esc(extra.req)}</p>` : '');
  res.type('html').send(pagina(titel, tekst, verwijzing, res.locals && res.locals.nonce));
}

// onderhoud (OW_ONDERHOUD=1): alles 503 behalve de gezondheidscheck
function onderhoud(config) {
  return function (req, res, next) {
    if (!config.onderhoud || req.path.startsWith('/api/gezond') || req.path === '/api/health') return next();
    res.set('Retry-After', '120');
    stuur(req, res, 503, 'onderhoud');
  };
}

function nietGevonden(req, res) { stuur(req, res, 404, 'niet_gevonden'); }

function maakFoutAfhandeling(log) {
  // eslint-disable-next-line no-unused-vars
  return function (err, req, res, next) {
    if (err && (err.type === 'entity.parse.failed' || err.type === 'encoding.unsupported')) return stuur(req, res, 400, 'ongeldig');
    if (err && err.type === 'entity.too.large') return stuur(req, res, 413, 'te_groot');
    if (err && (err.name === 'DrukFout' || err.code === 'druk')) { res.set('Retry-After', '5'); return stuur(req, res, 503, 'druk'); }
    if (err && Number.isInteger(err.status) && err.status >= 400 && err.status < 500 && err.expose) {
      return stuur(req, res, err.status, err.code && TEKST[err.code] ? err.code : 'ongeldig');
    }
    log.fout('onverwachte fout', { req: req.id, route: req.path, fout: err });
    stuur(req, res, 500, 'serverfout', { req: req.id });
  };
}

module.exports = { onderhoud, nietGevonden, maakFoutAfhandeling, stuur, pagina };
