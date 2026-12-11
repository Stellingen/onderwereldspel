'use strict';
// Betalen fase 1 (M5-06, ontwerp 02 §6.6 en 08 §9, FEITEN §3.3). De logica staat in server/lib/betaal/.
//
// Speler (sessie spel; schrijven ook met het actieve apparaat):
//   GET  /api/betaal                     {aan, fase, plannen, kan, abonnement, herroepbaar, lid}; met aan=false geen koopknop
//   POST /api/betaal/koop {plan, direct} {betaling, url}: naar de betaalpagina van de provider
//   GET  /api/betaal/status/:id          {status, tier, tot} voor de pagina na het betalen
//   POST /api/betaal/opzeggen            {einddatum}: het lidmaatschap loopt tot de einddatum, er wordt niets meer afgeschreven
//   POST /api/betaal/doorgaan            opzeggen terugdraaien (tot de einddatum)
//   GET  /api/betaal/herroep/:id         het bedrag vooraf
//   POST /api/betaal/herroepen {betaling} herroepen binnen de bedenktijd, terug naar rato
// Provider:
//   POST /api/betaal/webhook/:provider   alleen het kenmerk telt; de status halen we zelf op. Altijd 200, behalve bij een
//                                        interne fout (500, dan probeert de provider het later opnieuw). Elke ontvangst
//                                        staat in webhook_events.
// Alleen met OW_BETAAL=nep (nooit in productie):
//   GET  /dev/betaal/:pid                nagemaakte betaalpagina met Betaald, Mislukt, Verlopen, Geannuleerd, Teruggeboekt
//   POST /dev/betaal {pid, uitkomst}     kiest de uitkomst, stuurt zichzelf de webhook en gaat terug naar de site
//
// Met OW_BETAAL=uit (fase 0, de standaard) geeft kopen 409 {code: 'betalen_uit'} met een nette tekst.

const express = require('express');
const CSRF = require('../mw/csrf');
const { sessie } = require('../mw/sessie');
const { vereisApparaat } = require('../mw/apparaat');
const { SpelFout, rijen } = require('../lib/boek');
const { van: betaalVan } = require('../lib/betaal');
const K = require('../lib/betaal/kern');
const H = require('../lib/betaal/herroep');

const json = express.json({ limit: '4kb', type: 'application/json', strict: true });
const hookLijf = [express.urlencoded({ extended: false, limit: '4kb', parameterLimit: 10 }), express.json({ limit: '16kb', strict: true })];
const form = express.urlencoded({ extended: false, limit: '2kb', parameterLimit: 5 });
const UITKOMSTEN = { betaald: 'Betaald', mislukt: 'Mislukt', verlopen: 'Verlopen', geannuleerd: 'Geannuleerd', teruggeboekt: 'Teruggeboekt' };

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function betaalRoutes(app, ctx) {
  const B = betaalVan(ctx);
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
  const log = ctx.log || { info() {}, let() {}, fout() {} };
  const lezen = [sessie(ctx)];
  const schrijven = [sessie(ctx), vereisApparaat(ctx), json];
  const doe = fn => (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    Promise.resolve().then(() => fn(req, res)).catch(e => {
      if (e instanceof SpelFout) return res.status(e.status).json(Object.assign({ fout: e.tekst, code: e.code }, e.extra));
      next(e);
    });
  };
  const velden = (b, toegestaan) => {
    if (!b || typeof b !== 'object' || Array.isArray(b) || Object.keys(b).some(k => !toegestaan.includes(k))) {
      throw new SpelFout(400, 'ongeldig', 'Dit verzoek klopt niet.');
    }
  };
  const nummer = x => {
    const n = typeof x === 'number' ? x : typeof x === 'string' && /^\d{1,10}$/.test(x) ? Number(x) : NaN;
    if (!Number.isInteger(n) || n <= 0) throw new SpelFout(404, 'geen_betaling', 'Deze betaling bestaat niet.');
    return n;
  };

  // ------------------------------------------------------------------------------------------------ speler
  app.get('/api/betaal', lezen, doe(async (req, res) => {
    res.json(await K.overzicht(ctx, req.account.id, klok()));
  }));

  app.post('/api/betaal/koop', schrijven, doe(async (req, res) => {
    const b = req.body || {};
    velden(b, ['plan', 'direct', 'opdracht']);
    res.json(await K.koop(ctx, { accountId: req.account.id, plan: b.plan, direct: b.direct, nu: klok() }));
  }));

  app.get('/api/betaal/status/:id', lezen, doe(async (req, res) => {
    res.json(await K.status(ctx, req.account.id, nummer(req.params.id), klok()));
  }));

  app.post('/api/betaal/opzeggen', schrijven, doe(async (req, res) => {
    velden(req.body || {}, ['opdracht']);
    const r = await K.opzeggen(ctx, { accountId: req.account.id, nu: klok() });
    res.json({ opgezegd: true, einddatum: r.einddatum, tier: r.tier, terugbetaling: r.terugbetaling });
  }));

  app.post('/api/betaal/doorgaan', schrijven, doe(async (req, res) => {
    velden(req.body || {}, ['opdracht']);
    const r = await K.doorgaan(ctx, { accountId: req.account.id, nu: klok() });
    res.json({ opgezegd: false, einddatum: r.einddatum, tier: r.tier });
  }));

  app.get('/api/betaal/herroep/:id', lezen, doe(async (req, res) => {
    const r = await H.voorbeeld(ctx, { betalingId: nummer(req.params.id), accountId: req.account.id, nu: klok() });
    if (!r.ok) throw new SpelFout(r.status, r.code, r.tekst);
    res.json(r);
  }));

  app.post('/api/betaal/herroepen', schrijven, doe(async (req, res) => {
    const b = req.body || {};
    velden(b, ['betaling', 'opdracht']);
    const r = await H.herroep(ctx, { betalingId: nummer(b.betaling), accountId: req.account.id, bron: 'speler', nu: klok() });
    if (!r.ok) throw new SpelFout(r.status, r.code, r.tekst);
    res.json(r);
  }));

  // ------------------------------------------------------------------------------------------------ webhook
  for (const naam of ['nep', 'mollie']) CSRF.vrij(`/api/betaal/webhook/${naam}`);

  app.post('/api/betaal/webhook/:provider', hookLijf, (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!ctx.db || !B.aan || req.params.provider !== B.naam) return res.status(404).json({ fout: 'Niet gevonden.', code: 'niet_gevonden' });
    const ids = B.provider.leesWebhook(req).slice(0, 10);
    (async () => {
      for (const pid of ids) {
        const nu = klok();
        await rijen(ctx.db, `INSERT INTO webhook_events (provider, extern_id, aantal, eerst_op, laatst_op) VALUES (?, ?, 1, ?, ?)
          ON DUPLICATE KEY UPDATE aantal = aantal + 1, laatst_op = VALUES(laatst_op)`, [B.naam, pid, new Date(nu), new Date(nu)]);
        let r;
        try { r = await K.verwerk(ctx, pid, { nu }); } catch (e) {
          await rijen(ctx.db, 'UPDATE webhook_events SET verwerkt_op = NULL, fout = ? WHERE provider = ? AND extern_id = ?',
            [`verwerken mislukt (${e.status || e.code || 'fout'})`.slice(0, 300), B.naam, pid]).catch(() => {});
          throw e;
        }
        await rijen(ctx.db, 'UPDATE webhook_events SET verwerkt_op = ?, fout = ? WHERE provider = ? AND extern_id = ?',
          [new Date(nu), r.onbekend ? 'onbekende betaling' : null, B.naam, pid]);
      }
    })().then(() => res.status(200).end(), e => {
      log.fout('webhook niet verwerkt', { provider: B.naam, status: e.status || null, code: e.code || null });
      res.status(500).end();
    });
  });

  // ------------------------------------------------------------------------------------------------ nep-betaalpagina
  if (B.fase !== 'nep' || (ctx.config && ctx.config.productie)) return;
  CSRF.formulier('/dev/betaal');

  app.get('/dev/betaal/:pid', doe(async (req, res) => {
    const pid = String(req.params.pid);
    if (!B.provider.bestaat(pid)) return res.status(404).type('text/plain').send('Deze nep-betaling bestaat niet.');
    const p = await B.provider.haal(pid);
    const knoppen = Object.entries(UITKOMSTEN).map(([k, v]) =>
      `<button name="uitkomst" value="${k}" style="min-height:44px;margin:4px;padding:0 16px">${esc(v)}</button>`).join('');
    res.type('html').send(`<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Nep-betaling</title></head><body style="font:16px/1.5 system-ui,sans-serif;max-width:480px;margin:40px auto;padding:0 16px">
<h1>Nep-betaling</h1><p>Alleen lokaal. Er gaat geen geld over.</p>
<p>Bedrag: ${esc(K.euro(p.bedrag_cent))} · status: ${esc(p.status)}${p.teruggeboekt ? ' · teruggeboekt' : ''}</p>
<form method="post" action="/dev/betaal"><input type="hidden" name="pid" value="${esc(pid)}">${knoppen}</form></body></html>`);
  }));

  app.post('/dev/betaal', form, doe(async (req, res) => {
    const b = req.body || {};
    const pid = typeof b.pid === 'string' ? b.pid : '';
    if (!B.provider.bestaat(pid) || !Object.prototype.hasOwnProperty.call(UITKOMSTEN, b.uitkomst)) {
      return res.status(400).type('text/plain').send('Onbekende betaling of uitkomst.');
    }
    if (b.uitkomst === 'teruggeboekt') B.provider.terugboeken(pid);
    else B.provider.zet(pid, b.uitkomst);
    // zoals de echte provider: een webhook met alleen het kenmerk
    await K.verwerk(ctx, pid, { nu: klok() });
    const p = await B.provider.haal(pid);
    const id = Number(p.meta && p.meta.betaling);
    res.redirect(303, Number.isInteger(id) && id > 0 ? `/lidmaatschap/betaald?betaling=${id}` : '/lidmaatschap');
  }));
}

module.exports = betaalRoutes;
