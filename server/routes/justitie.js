'use strict';
// Justitie en bronnen (M1-06, ontwerp 01 §7, 02 §6.2).
//
//   GET  /api/justitie                         energie, gezondheid, hitte, sterren, cel met borg, ziekenhuis, wachttijden
//   POST /api/justitie/borg {opdracht, rekening: 'bank'|'zwart'}   vrij tegen borg; zwart gaat via een advocaat (×1,5)
//   POST /api/justitie/ziekenhuis {opdracht}  direct ontslag tegen 60 × W(r) van de bank
//
// Alles rekent met de klok van de server (ctx.klok() als die er is, anders Date.now()); tijden die de browser meestuurt,
// tellen niet. Elke POST loopt door lib/opdracht.js: zelfde sleutel = zelfde antwoord, één boeking.
// Wie de speler is, zet de sessielaag (M0-06, mw/sessie.js) in req.account; zonder sessie 401. Schrijven mag alleen
// vanaf het actieve apparaat (mw/apparaat.js). CSRF zet routes/auth.js voor alle routes.
// Nog niet hier: ontsnappen (ticket, na M1-07), omkopen bij een controle en onderduiken (M1-25).

const express = require('express');
const R = require('../../gedeeld/bronnen');
const opdracht = require('../lib/opdracht');
const tegoed = require('../lib/tegoed');
const bron = require('../lib/bron');
const wacht = require('../lib/wacht');
const { SpelFout } = require('../lib/boek');
const { sessie } = require('../mw/sessie');
const { vereisApparaat } = require('../mw/apparaat');

const json = express.json({ limit: '4kb' });

function stuurFout(res, e) {
  res.status(e.status).set('Cache-Control', 'no-store').json(Object.assign({ fout: e.tekst, code: e.code }, e.extra));
}

// Wat de speler ziet: bronnen, cel met borg, ziekenhuis met ontslag, wachttijden en tegoed.
function overzicht(st, t, w, nu) {
  const b = R.beeld(st, nu);
  if (b.cel) b.cel.borg = { bank: R.borg(st, nu, 'bank'), zwart: R.borg(st, nu, 'zwart') };
  if (b.ziekenhuis) b.ziekenhuis.ontslag = R.ontslag(st);
  return { nu, bronnen: b, wacht: w, tegoed: tegoed.voorBrowser(t) };
}

module.exports = function justitie(app, ctx) {
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
  const lezen = [sessie(ctx)];
  const schrijven = [sessie(ctx), vereisApparaat(ctx), json];

  function speler(req) {
    const id = req.account && Number(req.account.id);
    if (!Number.isInteger(id) || id <= 0) throw new SpelFout(401, 'niet_ingelogd', 'Log eerst in.');
    if (!ctx.db) throw new SpelFout(503, 'druk', 'Even druk. Probeer het zo opnieuw.');
    return id;
  }

  // één handler voor fouten van het spel; de rest naar de gewone foutafhandeling
  const doe = fn => (req, res, next) => {
    res.set('X-OW-Tijd', String(klok()));
    Promise.resolve().then(() => fn(req, res)).catch(e => (e instanceof SpelFout ? stuurFout(res, e) : next(e)));
  };

  app.get('/api/justitie', lezen, doe(async (req, res) => {
    const id = speler(req);
    const nu = klok();
    const st = await bron.bekijk(ctx.db, id, nu);
    const t = await tegoed.lees(ctx.db, id);
    const w = await wacht.lees(ctx.db, id, nu);
    res.set('Cache-Control', 'no-store').json(overzicht(st, t, w, nu));
  }));

  app.post('/api/justitie/borg', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const body = req.body || {};
    const rekening = body.rekening === undefined ? 'bank' : body.rekening;
    if (rekening !== 'bank' && rekening !== 'zwart') throw new SpelFout(400, 'ongeldig', 'Kies de bank of zwart geld.');
    const uit = await opdracht.voer(ctx.db, {
      accountId: id, sleutel: body.opdracht, herkomst: 'speler', route: 'justitie/borg', verzoek: { rekening }, nu: klok()
    }, async o => {
      const st = await bron.laad(o.c, id, o.nu);
      if (!st.cel) throw new SpelFout(409, 'niet_in_cel', 'Je zit niet in de cel.');
      const bedrag = R.borg(st, o.nu, rekening);
      if (bedrag > 0) {
        await o.boek(rekening, -bedrag, rekening === 'zwart' ? 'advocaat' : 'borg', { detail: { tot: st.cel.tot } });
        o.tegoed[rekening] -= bedrag;
      }
      bron.vrijlaten(st);
      await bron.bewaar(o.c, id, st, o.nu);
      const w = await wacht.lees(o.c, id, o.nu);
      return Object.assign({ betaald: { rekening, bedrag } }, overzicht(st, o.tegoed, w, o.nu));
    });
    res.set('Cache-Control', 'no-store').json(uit.antwoord);
  }));

  app.post('/api/justitie/ziekenhuis', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const body = req.body || {};
    const uit = await opdracht.voer(ctx.db, {
      accountId: id, sleutel: body.opdracht, herkomst: 'speler', route: 'justitie/ziekenhuis', verzoek: {}, nu: klok()
    }, async o => {
      const st = await bron.laad(o.c, id, o.nu);
      if (!st.ziekenhuis) throw new SpelFout(409, 'niet_in_ziekenhuis', 'Je ligt niet in het ziekenhuis.');
      const bedrag = R.ontslag(st);
      await o.boek('bank', -bedrag, 'ontslag');
      o.tegoed.bank -= bedrag;
      st.ziekenhuis = null;
      st.hp = { w: R.B.HP_NA_ZIEKENHUIS, t: o.nu };
      await bron.bewaar(o.c, id, st, o.nu);
      const w = await wacht.lees(o.c, id, o.nu);
      return Object.assign({ betaald: { rekening: 'bank', bedrag } }, overzicht(st, o.tegoed, w, o.nu));
    });
    res.set('Cache-Control', 'no-store').json(uit.antwoord);
  }));
};
