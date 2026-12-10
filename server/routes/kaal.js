'use strict';
// Kale toegangspagina's voor de bouw (M0-08). M5-03 vervangt ze door de echte site; dan verdwijnt dit bestand.
//   GET /registreren                          public/site/kaal/registreren.html
//   GET /inloggen en /wachtwoord-vergeten     public/site/kaal/inloggen.html (de pagina kiest het deel op het pad)
// De pagina's posten naar de API van routes/auth.js. Strikte CSP uit mw/veilig.js: {{NONCE}} wordt per verzoek ingevuld.

const fs = require('fs');
const path = require('path');

const MAP = path.join(__dirname, '..', '..', 'public', 'site', 'kaal');
const PAGINA = { '/registreren': 'registreren.html', '/inloggen': 'inloggen.html', '/wachtwoord-vergeten': 'inloggen.html' };

module.exports = function kaal(app) {
  app.get(Object.keys(PAGINA), (req, res, next) => {
    fs.readFile(path.join(MAP, PAGINA[req.path]), 'utf8', (e, html) => {
      if (e) return next(e);
      const nonce = res.locals.nonce || '';
      res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, follow' })
        .type('html').send(html.replace(/\{\{NONCE\}\}/g, nonce));
    });
  });
};
