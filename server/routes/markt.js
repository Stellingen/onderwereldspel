'use strict';
// De beurs (M2-01, ontwerp 01 §9.4 tot §9.6, 02 §6.4, D36).
//
//   GET  /api/markt                     alle producten met koers, d24, kosten en nieuws; voor iedereen hetzelfde antwoord
//   GET  /api/markt/mijn                jouw posities met waarde en winst, en je plafonds
//   GET  /api/markt/:id?res=1m|15m|1d   koersen van één product: [[t, prijs], …], terug zover je lidmaatschap toestaat
//   POST /api/markt/handel {fonds, kant, bedrag | aantal | alles, prijs_gezien, opdracht}
//
// Alles uit server/lib/markt.js; dit bestand is alleen de deur. Geen antwoord bevat params, markt_staat, het lot van een
// memecoin of iets met een tijd na nu (tests/server/markt.test.js doorzoekt de antwoorden).
// Handelen: tegen de koers van dit moment; wijkt die meer dan 2% af van prijs_gezien, dan 409 'koers_veranderd' met de
// nieuwe prijs. Rem 30 per minuut per speler. Niet in de cel of het ziekenhuis. Zelfde opdracht = zelfde antwoord.

const express = require('express');
const markt = require('../lib/markt');
const opdracht = require('../lib/opdracht');
const F = require('../../gedeeld/data/fondsen');
const VELDEN = require('../lib/velden');
const { SpelFout, rijen } = require('../lib/boek');
const { sessie } = require('../mw/sessie');
const { vereisApparaat } = require('../mw/apparaat');
const { maakTeller } = require('../mw/rem');

const json = express.json({ limit: '4kb' });

function stuurFout(res, e) {
  res.status(e.status).set('Cache-Control', 'no-store').json(Object.assign({ fout: e.tekst, code: e.code }, e.extra));
}

module.exports = function marktRoutes(app, ctx) {
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
  const lezen = [sessie(ctx)];
  const rem = maakTeller({ max: F.M.HANDEL_PER_MIN, ms: 60e3, nu: klok });
  const remHandel = (req, res, next) => {
    const r = rem.raak(String(req.account.id));
    if (r.ok) return next();
    res.set('Retry-After', String(r.wacht)).status(429).json({ fout: 'Rustig aan. Probeer het zo opnieuw.', code: 'rem', wacht: r.wacht });
  };
  const schrijven = [sessie(ctx), vereisApparaat(ctx), remHandel, json];

  function speler(req) {
    const id = req.account && Number(req.account.id);
    if (!Number.isInteger(id) || id <= 0) throw new SpelFout(401, 'niet_ingelogd', 'Log eerst in.');
    if (!ctx.db) throw new SpelFout(503, 'druk', 'Even druk. Probeer het zo opnieuw.');
    return id;
  }
  const doe = fn => (req, res, next) => {
    res.set('X-OW-Tijd', String(klok()));
    Promise.resolve().then(() => fn(req, res)).catch(e => (e instanceof SpelFout ? stuurFout(res, e) : next(e)));
  };

  app.get('/api/markt', lezen, doe(async (req, res) => {
    speler(req);
    const uit = await markt.overzicht(ctx.db, klok());
    res.set('Cache-Control', 'no-cache').json(uit);
  }));

  app.get('/api/markt/mijn', lezen, doe(async (req, res) => {
    const id = speler(req);
    const t = await rijen(ctx.db, 'SELECT rang FROM tegoed WHERE account_id = ?', [id]);
    const rang = t.length ? Number(t[0].rang) : 0;
    const pos = (await markt.posities(ctx.db, id)).map(markt.voorBrowserPositie);
    const belegd = pos.reduce((s, p) => s + p.waarde, 0);
    res.set('Cache-Control', 'no-store').json({ nu: klok(), posities: pos, belegd, plafond: markt.plafonds(rang) });
  }));

  app.get('/api/markt/:id', lezen, doe(async (req, res) => {
    const id = speler(req);
    const fonds = String(req.params.id);
    if (!/^[A-Z0-9_]{1,12}$/.test(fonds)) throw new SpelFout(400, 'ongeldig', 'Dit product ken ik niet.');
    const r = await rijen(ctx.db, 'SELECT id FROM markt_fonds WHERE id = ?', [fonds]);
    if (!r.length) throw new SpelFout(404, 'onbekend', 'Dit product ken ik niet.');
    const res_ = String(req.query.res || '1m');
    const nu = klok();
    const van = nu - markt.terugkijkenMs(await require('../lib/lid').tier(ctx.db, id, nu));
    res.set('Cache-Control', 'no-store').json({ nu, fonds, res: res_, van, punten: await markt.koersen(ctx.db, fonds, res_, van, nu) });
  }));

  app.post('/api/markt/handel', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const b = req.body || {};
    VELDEN.eis(b, ['fonds', 'kant', 'bedrag', 'aantal', 'alles', 'prijs_gezien']);
    const uit = await opdracht.voer(ctx.db, {
      accountId: id, sleutel: b.opdracht, herkomst: 'speler', route: 'markt/handel', nu: klok(),
      verzoek: { fonds: b.fonds, kant: b.kant, bedrag: b.bedrag, aantal: b.aantal, alles: b.alles, prijs_gezien: b.prijs_gezien }
    }, o => markt.handel(o, b));
    res.status(200).set('Cache-Control', 'no-store').json(uit.antwoord);
  }));
};
