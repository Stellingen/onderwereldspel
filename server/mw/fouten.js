'use strict';
// Foutafhandeling (02 §8.9). API-fouten altijd JSON {fout, code}; pagina's krijgen een eenvoudige foutpagina.
// De pagina's in de stijl van de site komen met M5; dit is het vangnet.

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const isApi = req => req.path === '/api' || req.path.startsWith('/api/');

function pagina(titel, tekst, extra = '') {
  return `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${esc(titel)} · Onderwereld</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#08090b;color:#e8e4da;font:16px/1.5 system-ui,sans-serif}
main{max-width:420px;padding:24px}h1{font-size:24px;margin:0 0 8px}a{color:#f2c230}</style></head>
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
  const verwijzing = code === 'niet_gevonden' ? '<p><a href="/">Naar de voorpagina</a></p>'
    : (extra.req ? `<p>Kenmerk: ${esc(extra.req)}</p>` : '');
  res.type('html').send(pagina(titel, tekst, verwijzing));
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
