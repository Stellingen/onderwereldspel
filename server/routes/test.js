'use strict';
// Nep-klok van de server voor speltests (M1-27, BOUWPLAN §2 noemt routes/test.js). Bestaat ALLEEN als OW_TEST=1 én
// OW_TEST_KLOK=1 (en nooit in productie; config.js weigert OW_TEST samen met productie al). De gewone testserver op 3199
// heeft hem dus niet: een speltest die hem nodig heeft, start een eigen server (tests/speel/stromen/eerste-uur.test.js).
//
//   GET  /api/test/klok                     → {nu, verschil}
//   POST /api/test/klok {verschuif_ms}      de klok van de server vooruit (0 tot 7 dagen per keer, nooit terug) → {nu, verschil}
//
// Alles wat de server met ctx.klok() rekent (energie, wachttijden, cel, training, tickets) loopt mee. Tijden die MariaDB zelf
// neemt (UTC_TIMESTAMP, bijvoorbeeld het verlopen van een sessie) lopen niet mee.

const express = require('express');

const MAX_MS = 7 * 24 * 3600 * 1000;

module.exports = function test(app, ctx) {
  const cfg = ctx.config || {};
  if (!cfg.test || cfg.productie || process.env.OW_TEST_KLOK !== '1') return;
  let verschil = 0;
  ctx.klok = () => Date.now() + verschil;
  const json = express.json({ limit: '1kb' });
  const stuur = res => res.set({ 'Cache-Control': 'no-store', 'X-OW-Tijd': String(ctx.klok()) }).json({ nu: ctx.klok(), verschil });
  app.get('/api/test/klok', (req, res) => stuur(res));
  app.post('/api/test/klok', json, (req, res) => {
    const ms = req.body && req.body.verschuif_ms;
    if (!Number.isInteger(ms) || ms < 0 || ms > MAX_MS) return res.status(400).json({ fout: 'verschuif_ms: 0 tot 7 dagen', code: 'ongeldig' });
    verschil += ms;
    if (ctx.log) ctx.log.info('nep-klok verschoven', { ms, verschil });
    stuur(res);
  });
};
