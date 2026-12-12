'use strict';
// Lidmaatschap fase 0 (M2-12, ontwerp 02 §6.6 en §8.10, advies 02-techniek/07 §3.6, FEITEN §3, D45).
//
// Speler (sessie spel):
//   GET  /api/lid                       { tier, naam, tot, periodes, proef: {kan, gebruikt, vanafRang, dagen}, betalen, mailLid }
//   POST /api/lid/proef {opdracht}      de proefweek High roller: 7 dagen, één keer per account, vanaf Sjacheraar
//                                       → het overzicht van GET plus gestart: {van, tot}
//   POST /api/lid/mail {aan, opdracht}  "Mail me als het kan" (accounts.mail_lid)
// Beheer (beheersessie met TOTP, zoals routes/beheer.js; toekennen, intrekken en compensatie ook opnieuw bevestigd):
//   GET  /api/beheer/lid/:account                        alle periodes van een speler en de stand nu
//   POST /api/beheer/lid/toekennen {account, tier, dagen | tot, reden}
//   POST /api/beheer/lid/intrekken {periode, reden}
//   POST /api/beheer/lid/compensatie {dagen, reden}      alle actieve leden N dagen erbij
//
// Geen enkele route van de speler leest een tier, een aantal dagen, een einddatum of een bron uit het verzoek: de proefweek
// is altijd High roller voor PROEF_DAGEN dagen vanaf de klok van de server. Elke actie komt in beheer_log met een reden.
// Betalen staat in fase 0 uit (OW_BETAAL=uit); kopen komt in M5-06 (routes/betaal.js).

const express = require('express');
const LID = require('../../gedeeld/regels/lid');
const lid = require('../lib/lid');
const opdracht = require('../lib/opdracht');
const { tx } = require('../db/tx');
const VELDEN = require('../lib/velden');
const { SpelFout, rijen } = require('../lib/boek');
const { sessie } = require('../mw/sessie');
const { vereisApparaat } = require('../mw/apparaat');
const beheer = require('./beheer');

const json = express.json({ limit: '4kb', type: 'application/json', strict: true });
const DAG = 864e5;

function stuurFout(res, e) {
  res.status(e.status).set('Cache-Control', 'no-store').json(Object.assign({ fout: e.tekst, code: e.code }, e.extra));
}

function reden(b) {
  const r = typeof b.reden === 'string' ? b.reden.trim() : '';
  if (r.length < 3 || r.length > 300) throw new SpelFout(400, 'reden', 'Geef een reden (3 tot 300 tekens).');
  return r;
}

function accountNr(x) {
  const n = typeof x === 'number' ? x : typeof x === 'string' && /^#?\d{1,10}$/.test(x) ? Number(x.replace('#', '')) : NaN;
  if (!Number.isInteger(n) || n <= 0) throw new SpelFout(400, 'ongeldig', 'Kies een speler.');
  return n;
}

async function overzicht(q, acc, nu) {
  const st = await lid.stand(q, acc.id, nu);
  const a = (await rijen(q, `SELECT a.proef_gebruikt, a.mail_lid, a.email, a.email_ok_op, t.rang FROM accounts a LEFT JOIN tegoed t ON t.account_id = a.id
    WHERE a.id = ?`, [acc.id]))[0] || {};
  const gebruikt = !!Number(a.proef_gebruikt);
  return {
    tier: st.tier, naam: LID.naam[st.tier], tot: st.tot,
    periodes: await lid.periodes(q, acc.id, nu),
    proef: { kan: !gebruikt && Number(a.rang || 0) >= lid.PROEF_RANG && st.nr < 2, gebruikt, vanafRang: lid.PROEF_RANG, dagen: lid.PROEF_DAGEN },
    // mailBekend: een bevestigd e-mailadres (zonder adres biedt de kaart "Mail me als het kan" niet aan; A2-3)
    betalen: 'uit', mailLid: !!Number(a.mail_lid), mailBekend: !!(a.email && a.email_ok_op), nu
  };
}

function lidRoutes(app, ctx) {
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
  const schrijven = [sessie(ctx), vereisApparaat(ctx), json];
  const doe = fn => (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    Promise.resolve().then(() => fn(req, res)).catch(e => (e instanceof SpelFout ? stuurFout(res, e) : next(e)));
  };

  // ------------------------------------------------------------------------------------------------ speler
  app.get('/api/lid', sessie(ctx), doe(async (req, res) => {
    res.json(await overzicht(ctx.db, req.account, klok()));
  }));

  app.post('/api/lid/proef', schrijven, doe(async (req, res) => {
    const b = req.body || {};
    VELDEN.eis(b, []);
    const uit = await opdracht.voer(ctx.db, {
      accountId: req.account.id, sleutel: b.opdracht, herkomst: 'speler', route: 'lid/proef', verzoek: {}, nu: klok()
    }, async o => {
      const p = await lid.startProef(o);
      return Object.assign(await overzicht(o.c, req.account, o.nu), { gestart: { van: p.van, tot: p.tot } });
    });
    res.json(uit.antwoord);
  }));

  app.post('/api/lid/mail', schrijven, doe(async (req, res) => {
    const b = req.body || {};
    VELDEN.eis(b, ['aan']);
    if (typeof b.aan !== 'boolean') throw new SpelFout(400, 'ongeldig', 'Kies aan of uit.');
    await rijen(ctx.db, 'UPDATE accounts SET mail_lid = ? WHERE id = ?', [b.aan ? 1 : 0, req.account.id]);
    res.json({ mailLid: b.aan });
  }));

  // ------------------------------------------------------------------------------------------------ beheer
  const isBeheer = [beheer.vereisBeheer(ctx)];
  const gevoelig = [beheer.vereisBeheer(ctx), beheer.vereisBevestigd(), json];
  const pool = () => ctx.db.pool || ctx.db;

  app.get('/api/beheer/lid/:account', isBeheer, doe(async (req, res) => {
    const id = accountNr(req.params.account);
    const nu = klok();
    const a = await rijen(ctx.db, 'SELECT id, straatnaam, tier, tier_tot, proef_gebruikt, mail_lid FROM accounts WHERE id = ?', [id]);
    if (!a.length) throw new SpelFout(404, 'geen_account', 'Deze speler bestaat niet.');
    res.json({
      account: { id, straatnaam: a[0].straatnaam, proefGebruikt: !!Number(a[0].proef_gebruikt), mailLid: !!Number(a[0].mail_lid) },
      stand: await lid.stand(ctx.db, id, nu), periodes: await lid.periodes(ctx.db, id, nu, { alles: true })
    });
  }));

  app.post('/api/beheer/lid/toekennen', gevoelig, doe(async (req, res) => {
    const b = req.body || {};
    const id = accountNr(b.account);
    const r = reden(b);
    const nr = lid.tierNr(b.tier);
    if (nr < 1 || !(b.tier === 1 || b.tier === 2 || b.tier === 'vip' || b.tier === 'hr')) throw new SpelFout(400, 'ongeldig', 'Kies VIP of High roller.');
    const nu = klok();
    let dagen, tot;
    if (b.dagen !== undefined) {
      if (!Number.isInteger(b.dagen) || b.dagen < 1 || b.dagen > lid.MAX_DAGEN) throw new SpelFout(400, 'ongeldig', `Kies 1 tot ${lid.MAX_DAGEN} dagen.`);
      dagen = b.dagen;
    } else {
      tot = typeof b.tot === 'string' || typeof b.tot === 'number' ? new Date(b.tot).getTime() : NaN;
      if (!Number.isFinite(tot) || tot <= nu || tot > nu + lid.MAX_DAGEN * DAG) throw new SpelFout(400, 'ongeldig', 'Kies een einddatum in de toekomst.');
    }
    const a = await rijen(ctx.db, 'SELECT id FROM accounts WHERE id = ?', [id]);
    if (!a.length) throw new SpelFout(404, 'geen_account', 'Deze speler bestaat niet.');
    const p = await tx(pool(), async c => {
      await rijen(c, 'SELECT id FROM accounts WHERE id = ? FOR UPDATE', [id]);
      // met een einddatum begint de periode nu; met dagen stapelt hij achter wat er al loopt
      return lid.toekennen(c, { accountId: id, tier: nr, dagen, tot, van: tot === undefined ? undefined : nu, bron: 'beheer', reden: r, door: req.account.id, nu });
    });
    await beheer.logBeheer(ctx.db, req, { actie: 'lid_toekennen', reden: r, accountId: id, detail: p });
    res.json({ periode: p, stand: await lid.stand(ctx.db, id, nu) });
  }));

  app.post('/api/beheer/lid/intrekken', gevoelig, doe(async (req, res) => {
    const b = req.body || {};
    const r = reden(b);
    if (!Number.isInteger(b.periode) || b.periode <= 0) throw new SpelFout(400, 'ongeldig', 'Kies een periode.');
    const nu = klok();
    const p = await tx(pool(), c => lid.intrekken(c, { periodeId: b.periode, door: req.account.id, nu }));
    await beheer.logBeheer(ctx.db, req, { actie: 'lid_intrekken', reden: r, accountId: p.accountId, detail: p });
    res.json({ periode: p, stand: await lid.stand(ctx.db, p.accountId, nu) });
  }));

  app.post('/api/beheer/lid/compensatie', gevoelig, doe(async (req, res) => {
    const b = req.body || {};
    const r = reden(b);
    const n = await lid.compensatie(ctx.db, { dagen: b.dagen, reden: r, door: req.account.id, nu: klok() });
    await beheer.logBeheer(ctx.db, req, { actie: 'lid_compensatie', reden: r, detail: { dagen: b.dagen, accounts: n } });
    res.json({ accounts: n, dagen: b.dagen });
  }));
}

module.exports = lidRoutes;
