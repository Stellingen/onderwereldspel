'use strict';
// De Express-app van de nieuwe server (M0-02). Vervangt server.js, die tot M8 ongebruikt blijft staan.
//
// Routes: elk bestand in server/routes/ exporteert `function (app, ctx)` en wordt op alfabetische volgorde geladen.
// Een bestand dat met '_' begint wordt overgeslagen. Een module met `module.exports.alleenTest = true` laadt alleen bij
// OW_TEST=1. Een module met `module.exports.volgorde = <getal>` laadt eerder (lager) of later (hoger); standaard 50.
// Zo hoeft niemand dit bestand aan te passen om een route toe te voegen (BOUWPLAN §1 punt 5).
//
// ctx = { config, log, db, migratieMap } wordt aan elke route doorgegeven. db kan null zijn (geen database ingesteld).

const fs = require('fs');
const path = require('path');
const express = require('express');
const compression = require('compression');
const { verzoekLog } = require('./log');
const fouten = require('./mw/fouten');

const ROOT = path.join(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const ROUTES = path.join(__dirname, 'routes');

// Statische mappen voor het bevroren verhaal (BOUWPLAN §3.2 punt 2): no-cache met ETag, nooit immutable.
// Alleen deze mappen; public/ als geheel wordt niet geserveerd.
const STATISCH = [
  ['/js', 'js'], ['/css', 'css'], ['/stad/vendor', 'stad/vendor'], ['/audio', 'audio'],
  ['/img', 'img'], ['/media', 'media'], ['/icons', 'icons'], ['/fonts', 'fonts']
];

function laadRoutes(app, ctx, map = ROUTES) {
  if (!fs.existsSync(map)) return [];
  const mods = fs.readdirSync(map)
    .filter(f => f.endsWith('.js') && !f.startsWith('_'))
    .map(f => ({ f, mod: require(path.join(map, f)) }))
    .filter(({ f, mod }) => {
      if (typeof mod !== 'function') throw new Error(`server/routes/${f} exporteert geen functie (app, ctx)`);
      return !mod.alleenTest || ctx.config.test;
    })
    .sort((a, b) => ((a.mod.volgorde ?? 50) - (b.mod.volgorde ?? 50)) || a.f.localeCompare(b.f));
  for (const { mod } of mods) mod(app, ctx);
  return mods.map(m => m.f);
}

function maakApp(ctx) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', false);         // het echte adres bepaalt mw/ip.js (M0-06), niet Express
  app.set('etag', 'strong');

  app.use(verzoekLog(ctx.log));
  app.use(fouten.onderhoud(ctx.config));
  app.use(compression());
  app.use((req, res, next) => { if (req.path.startsWith('/api/')) res.set('Cache-Control', 'no-store'); next(); });

  for (const [url, map] of STATISCH) {
    app.use(url, express.static(path.join(PUBLIC, map), {
      etag: true, lastModified: true, cacheControl: false, index: false, redirect: false, dotfiles: 'ignore',
      fallthrough: true, setHeaders: res => res.setHeader('Cache-Control', 'no-cache')
    }));
  }

  ctx.betaal = ctx.betaal || require('./lib/betaal').maak(ctx);   // M5-06: OW_BETAAL uit|nep|mollie, gedeeld door auth.js en betaal.js
  ctx.routes = laadRoutes(app, ctx, ctx.routesMap || ROUTES);

  app.use(fouten.nietGevonden);
  app.use(fouten.maakFoutAfhandeling(ctx.log));
  return app;
}

module.exports = { maakApp, laadRoutes, STATISCH, PUBLIC };
