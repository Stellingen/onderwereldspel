'use strict';
// "Wie ben jij?" en Mo's eerste dag (M1-24). De regels staan in server/lib/eerste-dag.js; dit bestand is alleen de deur.
//
//   GET  /api/eerste-dag            Mo's opdrachten: {stap, klaar, opdracht, opdrachten, tellers, persoon, gratis_tot}
//   GET  /api/straatnaam?n=…        controle tijdens het typen (06 §5.5): {vrij:true, eigen?} of {vrij:false, reden, voorstel}.
//                                   Hooguit 20 per minuut per account (429 met Retry-After).
//   POST /api/persoon               {persoon, straatnaam, naam_auto, opdracht} → {rev, stand, straatnaam, gratis_tot,
//                                   gekozen_naam, eerste_dag}. 422 bij een ongeldig personage (met de fouten) of een
//                                   straatnaam die niet mag (met voorstellen), 409 als hij bezet is (met voorstellen),
//                                   403 te_laat voor een ander uiterlijk na de 24 uur gratis veranderen, 403 naam_te_vroeg
//                                   (met vanaf) voor een andere straatnaam binnen 30 dagen na de vorige wissel.
//                                   Alleen vanaf het actieve apparaat.
// Elk antwoord heeft X-OW-Tijd (servertijd; ctx.klok() als die er is).

const express = require('express');
const ED = require('../lib/eerste-dag');
const TEKST = require('../../public/klik/src/teksten/eerste-dag');
const { sessie } = require('../mw/sessie');
const { vereisApparaat } = require('../mw/apparaat');
const { maakTeller } = require('../mw/rem');

const json = express.json({ limit: '16kb', type: 'application/json', strict: true });
const VELDEN = new Set(['persoon', 'straatnaam', 'naam_auto', 'opdracht']);

module.exports = function eersteDag(app, ctx) {
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
  const teller = maakTeller({ max: 20, ms: 60e3, nu: klok });
  const asyncR = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
  const tijd = (req, res, next) => { res.set('X-OW-Tijd', String(klok())); next(); };
  const nee = (res, status, code, fout, extra) => res.status(status).set('X-OW-Tijd', String(klok())).json(Object.assign({ fout, code }, extra));

  app.get('/api/eerste-dag', tijd, sessie(ctx), asyncR(async (req, res) => {
    // eerst de beloningen van Mo voor wat net klaar is (één keer per opdracht, in een opdracht van de server)
    const beloond = (await require('../lib/opdracht').voer(ctx.db, { accountId: req.account.id, sleutel: null, herkomst: 'server',
      route: 'eerste-dag/beloon', nu: klok() }, o => ED.beloon(o))).antwoord;
    const st = await ED.stand(ctx.db, req.account.id);
    res.set('X-OW-Tijd', String(klok())).json(Object.assign(st, { straatnaam: req.account.straatnaam, beloond,
      tegoed: require('../lib/tegoed').voorBrowser(await require('../lib/tegoed').lees(ctx.db, req.account.id)) }));
  }));

  app.get('/api/straatnaam', tijd, sessie(ctx), asyncR(async (req, res) => {
    const n = typeof req.query.n === 'string' ? req.query.n.normalize('NFC') : '';
    if (!n || n.length > 40) return nee(res, 400, 'ongeldig', 'Het verzoek klopt niet.');
    const r = teller.raak(req.account.id);
    if (!r.ok) { res.set('Retry-After', String(r.wacht)); return nee(res, 429, 'te_vaak', TEKST.naam.teVaak, { wacht: r.wacht }); }
    const uit = await ED.bekijk(ctx.db, req.account.id, n);
    res.set('X-OW-Tijd', String(klok())).json(uit);
  }));

  app.post('/api/persoon', tijd, sessie(ctx), vereisApparaat(ctx), json, asyncR(async (req, res) => {
    const b = req.body;
    if (!b || typeof b !== 'object' || Array.isArray(b) || Object.keys(b).some(k => !VELDEN.has(k))) return nee(res, 400, 'ongeldig', 'Het verzoek klopt niet.');
    if (b.naam_auto != null && typeof b.naam_auto !== 'boolean') return nee(res, 400, 'ongeldig', 'Het verzoek klopt niet.', { veld: 'naam_auto' });
    let uit;
    try {
      uit = await ED.bewaarPersoon(ctx.db, req.account, b, klok());
    } catch (e) {
      if (e instanceof ED.EersteDagFout) return nee(res, e.status, e.code, e.tekst, e.extra);
      throw e;
    }
    req.account.straatnaam = uit.straatnaam;
    const st = await ED.stand(ctx.db, req.account.id);
    res.set('X-OW-Tijd', String(klok())).json(Object.assign(uit, { eerste_dag: st }));
  }));
};
