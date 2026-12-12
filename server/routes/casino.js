'use strict';
// Casino-routes (M4-02, ontwerp 07 v2 §4.3). Het casino speelt alleen met spelgeld; er wordt nergens om echt geld gespeeld.
//
//   GET  /api/casino/zaad                     {actief:{zaad_id, hash, klant_zaad, nonce}, volgend:{hash}, open:[spel]}
//   POST /api/casino/zaad        {klant_zaad} {onthuld:{zaad_id, server_zaad, hash, klant_zaad, nonce_tot}, actief, volgend}
//   POST /api/casino/ronde       {ronde_id, spel, motor, inzet, keuze, betaal, gezien:[[ronde_id, tot]]}   → Ronde
//   POST /api/casino/actie       {ronde_id, stap, actie, arg?, x_gezien?}                                 → Ronde
//   GET  /api/casino/ronde/:id                                                                            → Ronde
//   GET  /api/casino/ronde/:id/wacht?stap=    long-poll, alleen Hoogvlieger, ≤ 60 s                       → Ronde
//   POST /api/casino/gezien      {gezien}     {}
//   GET  /api/casino/open                     Ronde[] (open of nog niet bekeken)
//   GET  /api/casino/geschiedenis?spel=&voor= 50 per pagina
//   GET  /api/casino/controle/:id             na onthulling; anders 409 nog_niet_onthuld; van een ander 404
//   GET  /api/casino/speler                   grenzen, limieten, kaart, vandaag, uit_sinds, bedenktijd, uitdagingen
//   POST /api/casino/{bevestig, grenzen, pauze, uit, rad, favoriet}
//   GET  /api/casino/stats                    per spel, per speldag en totaal over vandaag, 7, 30 dagen en alles (dagtabellen)
//   GET  /api/casino/uitdagingen              {dag, lijst:[{id, spel, tekst, doel, stand, klaar, opgehaald}], alle, beloning}
//   POST /api/casino/uitdaging   {id, dag?}   beloning ophalen: één keer, daarna hetzelfde antwoord met herhaald: true
//
// Ronde = {ronde_id, spel, motor, soort, status, stap, zicht, stappen, getoond, inzet, uit, x, tegoed:{wit, zwart},
//          nog_te_zien, zaad:{id, hash, klant_zaad, nonce}, t}. Fouten: {fout, code, ...} met bij open_ronde en stap de ronde.
// Elke route: 403 leeftijd onder de 18 (uit geboortemaand en -jaar, op de klok van de server).
// Remmen: ronde 4 per s en 600 per 10 min, actie 10 per s, wacht 2 tegelijk per account (429). De spelregel van het
// tempo (1 s, Hoogvlieger 4 s, Mijnenveld 2 s) zit in lib/casino.js (409 te_snel).

const express = require('express');
const casino = require('../lib/casino');
const { SpelFout } = require('../lib/boek');
const { sessie } = require('../mw/sessie');
const { vereisApparaat } = require('../mw/apparaat');
const { maakTeller } = require('../mw/rem');
const velden = require('../lib/velden');

// Alleen bekende velden (lib/velden.js, zoals elke schrijfroute): de velden die lib/casino.js per route leest
const VELDEN = {
  zaad: ['klant_zaad'],
  ronde: ['ronde_id', 'spel', 'motor', 'inzet', 'keuze', 'betaal', 'gezien'],
  actie: ['ronde_id', 'stap', 'actie', 'arg', 'x_gezien'],
  gezien: ['gezien'],
  bevestig: [],
  grenzen: casino.GRENS_SLEUTELS,
  pauze: ['duur'],
  uit: ['zeker'],
  favoriet: ['spel', 'aan'],
  rad: ['ronde_id'],
  uitdaging: ['id', 'dag']
};

const WACHT_MAX_MS = 60000;
const WACHT_STAP_MS = 250;
const slaap = ms => new Promise(r => setTimeout(r, ms));

function stuurFout(res, e) {
  res.status(e.status).set('Cache-Control', 'no-store').json(Object.assign({ fout: e.tekst, code: e.code }, e.extra));
}

// de casinolaag van deze server (één per ctx), ook voor de taak casino-af
function vanCtx(ctx) {
  if (!ctx._casino) {
    const sleutel = ctx.config && ctx.config.geheimen && ctx.config.geheimen.OW_CASINO_SLEUTEL;
    ctx._casino = casino.maak({ db: ctx.db, sleutel, log: ctx.log });
  }
  return ctx._casino;
}

function routes(app, ctx) {
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
  const json = express.json({ limit: '16kb' });
  const lib = () => vanCtx(ctx);

  const remRonde = maakTeller({ max: 4, ms: 1000, nu: klok });
  const remRonde10 = maakTeller({ max: 600, ms: 600000, nu: klok });
  const remActie = maakTeller({ max: 10, ms: 1000, nu: klok });
  const wachtend = new Map();

  function leeftijd(req, res, next) {
    try { casino.eisLeeftijd(req.account, klok()); next(); } catch (e) { stuurFout(res, e); }
  }
  const lezen = [sessie(ctx), leeftijd];
  const schrijven = [sessie(ctx), leeftijd, vereisApparaat(ctx), json];

  const rem = (...tellers) => (req, res, next) => {
    for (const t of tellers) {
      const r = t.raak(req.account.id);
      if (!r.ok) return res.status(429).set('Retry-After', String(r.wacht)).json({ fout: 'Rustig aan. Probeer het zo opnieuw.', code: 'rem', wacht: r.wacht });
    }
    next();
  };
  // schrijfroute: eerst de velden van het lijf (400 onbekend_veld), dan de route
  const veld = (naam, fn) => (req, res) => { velden.eis(req.body, VELDEN[naam]); return fn(req, res); };
  const doe = fn => (req, res, next) => {
    res.set('X-OW-Tijd', String(klok()));
    if (!ctx.db) return res.status(503).json({ fout: 'Even druk. Probeer het zo opnieuw.', code: 'druk' });
    Promise.resolve().then(() => fn(req, res)).then(uit => {
      if (uit !== undefined && !res.headersSent) res.status(200).set('Cache-Control', 'no-store').json(uit);
    }).catch(e => (e instanceof SpelFout ? stuurFout(res, e) : next(e)));
  };

  app.get('/api/casino/zaad', lezen, doe(req => lib().zaadLees(req.account, klok())));
  app.post('/api/casino/zaad', schrijven, doe(veld('zaad', req => lib().zaadWissel(req.account, req.body, klok()))));

  app.post('/api/casino/ronde', schrijven, rem(remRonde, remRonde10), doe(veld('ronde', async req => (await lib().ronde(req.account, req.body, klok())).ronde)));
  app.post('/api/casino/actie', schrijven, rem(remActie), doe(veld('actie', async req => (await lib().actie(req.account, req.body, klok())).ronde)));

  app.get('/api/casino/ronde/:id', lezen, doe(req => lib().haal(req.account, req.params.id, klok())));

  // long-poll voor Hoogvlieger: antwoordt als de vlucht klaar is (automatisch op het doel, of geknald en het venster voorbij),
  // als de stap verder is, of na 60 s met de open vlucht (zonder knalpunt)
  app.get('/api/casino/ronde/:id/wacht', lezen, doe(async (req, res) => {
    const acc = req.account;
    const stap = Number.isSafeInteger(Number(req.query.stap)) ? Number(req.query.stap) : 0;
    const n = wachtend.get(acc.id) || 0;
    if (n >= 2) throw new SpelFout(429, 'rem', 'Rustig aan. Probeer het zo opnieuw.');
    wachtend.set(acc.id, n + 1);
    let weg = false;
    req.on('close', () => { weg = true; });
    try {
      const tot = Date.now() + WACHT_MAX_MS;
      for (;;) {
        const r = await lib().haal(acc, req.params.id, klok());
        if (r.spel !== 'hoogvlieger' || r.status !== 'open' || r.stap > stap || Date.now() >= tot || weg) {
          // servertijd van het antwoord, niet van de aankomst: de browser zet zijn klok hierop (en de test op het venster)
          res.set('X-OW-Tijd', String(klok()));
          return r;
        }
        const op = await lib().wachtTot(acc, req.params.id);
        const rest = op == null ? 0 : op - klok();
        await slaap(Math.max(5, Math.min(rest + 1, WACHT_STAP_MS, tot - Date.now())));
        if (res.headersSent) return undefined;
      }
    } finally {
      const m = (wachtend.get(acc.id) || 1) - 1;
      if (m > 0) wachtend.set(acc.id, m); else wachtend.delete(acc.id);
    }
  }));

  app.post('/api/casino/gezien', schrijven, doe(veld('gezien', req => lib().gezien(req.account, req.body && req.body.gezien, klok()))));
  app.get('/api/casino/open', lezen, doe(req => lib().openRondes(req.account, klok())));
  app.get('/api/casino/geschiedenis', lezen, doe(req => {
    const voor = req.query.voor == null ? null : Number(req.query.voor);
    return lib().geschiedenis(req.account, req.query.spel || null, voor);
  }));
  app.get('/api/casino/controle/:id', lezen, doe(req => lib().controle(req.account, req.params.id)));

  app.get('/api/casino/speler', lezen, doe(req => lib().speler(req.account, klok())));
  app.post('/api/casino/bevestig', schrijven, doe(veld('bevestig', req => lib().bevestig(req.account, klok()))));
  app.post('/api/casino/grenzen', schrijven, doe(veld('grenzen', req => lib().zetGrenzen(req.account, req.body, klok()))));
  app.post('/api/casino/pauze', schrijven, doe(veld('pauze', req => lib().pauze(req.account, req.body, klok()))));
  app.post('/api/casino/uit', schrijven, doe(veld('uit', req => lib().zetUit(req.account, req.body, klok()))));
  app.post('/api/casino/favoriet', schrijven, doe(veld('favoriet', req => lib().favoriet(req.account, req.body, klok()))));
  app.post('/api/casino/rad', schrijven, rem(remRonde), doe(veld('rad', async req => (await lib().rad(req.account, req.body, klok())).ronde)));

  app.get('/api/casino/stats', lezen, doe(req => lib().stats(req.account, klok())));
  app.get('/api/casino/uitdagingen', lezen, doe(req => lib().uitdagingen(req.account, klok())));
  app.post('/api/casino/uitdaging', schrijven, rem(remActie), doe(veld('uitdaging', req => lib().uitdaging(req.account, req.body, klok()))));
}

module.exports = routes;
module.exports.vanCtx = vanCtx;
