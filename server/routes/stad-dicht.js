'use strict';
// De Pixelstad is dicht voor spelers tot LID.STAD_OPENT (25 december 2026, 12:00 Amsterdam; besluit eigenaar 12 dec,
// docs/revamp/bouw/STIJL.md). Tot dan gaan /stad, /stad/ en alles onder /stad2 met 302 naar /game/stad (de pagina
// "in aanbouw" in het klikspel). Het bevroren verhaal gebruikt /stad/vendor/*; dat blijft open (BOUWPLAN §3.2).
// Na de datum doet deze route niets meer; de echte stadsroutes nemen het dan over.

const LID = require('../../gedeeld/regels/lid');

module.exports = function stadDicht(app, ctx) {
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
  app.use(['/stad2', '/stad'], (req, res, next) => {
    if (klok() >= LID.STAD_OPENT) return next();
    if (req.originalUrl.startsWith('/stad/vendor/')) return next();      // van het verhaal (ook al eerder statisch geserveerd)
    // alleen pagina's sturen we door; een bestand (stad-map.js, chunks) blijft gewoon 404
    if (/\.[a-z0-9]{1,8}$/i.test(req.originalUrl.split('?')[0])) return next();
    res.set('Cache-Control', 'no-store').redirect(302, '/game/stad');
  });
};
// vóór de andere routes en de statische mappen van de stad
module.exports.volgorde = 15;
