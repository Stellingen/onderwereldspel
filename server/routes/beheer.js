'use strict';
// Beheer-basis (M0-07, 02 §8.3 en §8.10, advies 02-techniek/03 M9).
// Rechten alleen uit accounts.rol ('beheer' of 'eigenaar'); de eerste beheerder komt uit scripts/maak-beheerder.js.
// Inloggen vraagt wachtwoord én TOTP en geeft een aparte sessie (soort 'beheer', cookie owb / __Host-owb, SameSite=Strict,
// 12 uur vast, 1 uur stil). Alles onder /api/beheer/ behalve het inloggen accepteert alleen die cookie: een spelerssessie,
// een account zonder TOTP-geheim of een speler komt nergens.
//
//   POST /api/beheer/inloggen  {naam, ww, code}   → {naam, rol} + beheercookie
//   POST /api/beheer/uitloggen                    → {ok}
//   GET  /api/beheer/ik                           → {naam, rol, bevestigd_tot}
//   POST /api/beheer/bevestig  {code}             → {bevestigd_tot}: gevoelige acties 15 minuten toegestaan
//   GET  /api/beheer/spelers?q=                   → {spelers: [...]}: op id, gebruikersnaam of straatnaam (begin)
// Afspraak voor latere beheerroutes: vereisBeheer(ctx) en vereisBevestigd() uit dit bestand, logBeheer(db, req, {...}).

const express = require('express');
const WW = require('../lib/wachtwoord');
const TOTP = require('../lib/totp');
const S = require('../mw/sessie');
const REM = require('../mw/rem');
const { straatSleutel } = require('./auth');

const ROLLEN = ['beheer', 'eigenaar'];
const BEVESTIGD_MS = 15 * 60e3;
const TEKST = {
  fout: 'Deze combinatie van naam, wachtwoord en code kennen we niet.',
  leeg: 'Vul je naam, wachtwoord en code in.',
  inloggen: 'Log in als beheerder met je wachtwoord en je code.',
  bevestig: 'Bevestig eerst met je code.',
  code_fout: 'Deze code klopt niet.'
};

function vereisBeheer(ctx) {
  return function (req, res, next) {
    const nee = () => res.status(401).set('Cache-Control', 'no-store').json({ fout: TEKST.inloggen, code: 'beheer_inloggen' });
    if (!ctx.db) return nee();
    const token = S.leesCookieToken(req, 'beheer', ctx.config);
    if (!token) return nee();
    S.zoekSessie(ctx.db, token, 'beheer').then(g => {
      if (!g || g.account.status !== 'actief' || !ROLLEN.includes(g.account.rol) || !g.account.heeft_totp) return nee();
      req.sessie = Object.assign(g.sessie, { token });
      req.account = g.account;
      next();
    }, next);
  };
}

function vereisBevestigd() {
  return function (req, res, next) {
    const tot = req.sessie && req.sessie.bevestigd_tot;
    if (tot && tot.getTime() > Date.now()) return next();
    res.status(403).json({ fout: TEKST.bevestig, code: 'bevestig' });
  };
}

async function logBeheer(db, req, { actie, reden, accountId = null, detail = null }) {
  await db.q(
    'INSERT INTO beheer_log (door, account_id, actie, reden, detail, ip_hash, sessie_hash, t) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [req.account.id, accountId, actie, String(reden).slice(0, 300), detail ? JSON.stringify(detail) : null,
      req.owIpHash || null, req.sessie ? Buffer.from(req.sessie.id).subarray(0, 8) : null, new Date()]);
}

const ZOEK_LIKE = s => s.replace(/[\\%_]/g, c => '\\' + c);

module.exports = function beheer(app, ctx) {
  const { config } = ctx;
  const json = express.json({ limit: '16kb', type: 'application/json', strict: true });
  const asyncR = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
  const geenStore = (req, res, next) => { res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }); next(); };

  app.post('/api/beheer/inloggen', geenStore, json, asyncR(async (req, res) => {
    if (!ctx.db) return res.status(503).json({ fout: 'Even druk. Probeer het zo opnieuw.', code: 'druk' });
    const b = req.body || {};
    if (typeof b.naam !== 'string' || typeof b.ww !== 'string' || typeof b.code !== 'string' || !b.naam || !b.ww || !b.code ||
        Object.keys(b).some(k => !['naam', 'ww', 'code'].includes(k))) {
      return res.status(400).json({ fout: TEKST.leeg, code: 'ongeldig' });
    }
    const klein = b.naam.trim().toLowerCase().slice(0, 32);
    const sleutels = REM.inlogSleutels('b', klein, req.owIpHash);
    const wacht = await REM.inlogControleer(ctx.db, sleutels);
    if (wacht) return REM.stuurRem(res, wacht);

    const a = (await ctx.db.q('SELECT id, naam, rol, status, ww_hash, totp_geheim FROM accounts WHERE naam_klein = ?', [klein]))[0];
    const wwOk = a && b.ww.length <= 256 ? (await WW.klopt(b.ww, a.ww_hash)).ok : (await WW.nepControle(b.ww)).ok;
    let stap = null;
    if (wwOk && a.totp_geheim && ROLLEN.includes(a.rol) && a.status === 'actief') {
      try { stap = TOTP.controleer(TOTP.ontsleutel(a.totp_geheim, config.geheimen.OW_SLEUTEL), b.code); } catch (e) { stap = null; }
    }
    if (stap === null || !TOTP.eenmalig(a.id, stap)) {
      await REM.inlogFout(ctx.db, sleutels);
      ctx.log.let('beheer: inloggen geweigerd', { account: a && wwOk ? a.id : undefined });
      return res.status(401).json({ fout: TEKST.fout, code: 'beheer_fout' });
    }
    await REM.inlogGoed(ctx.db, sleutels);
    const s = await S.maakSessie(ctx.db, { accountId: a.id, soort: 'beheer', req });
    req.account = { id: a.id };
    req.sessie = { id: s.id };
    await logBeheer(ctx.db, req, { actie: 'inloggen', reden: 'inloggen met wachtwoord en code' });
    S.zetCookie(res, 'beheer', s.token, config);
    ctx.log.info('beheer: ingelogd', { account: a.id });
    res.json({ naam: a.naam, rol: a.rol });
  }));

  // alles hierna onder /api/beheer/ alleen met een geldige beheersessie
  app.use('/api/beheer', geenStore, vereisBeheer(ctx));

  app.get('/api/beheer/ik', (req, res) => {
    res.json({ naam: req.account.naam, rol: req.account.rol, bevestigd_tot: req.sessie.bevestigd_tot || null });
  });

  app.post('/api/beheer/uitloggen', json, asyncR(async (req, res) => {
    await S.trekIn(ctx.db, req.sessie.token);
    S.wisCookie(res, 'beheer', config);
    res.json({ ok: true });
  }));

  app.post('/api/beheer/bevestig', json, asyncR(async (req, res) => {
    const a = (await ctx.db.q('SELECT totp_geheim FROM accounts WHERE id = ?', [req.account.id]))[0];
    let stap = null;
    try { stap = TOTP.controleer(TOTP.ontsleutel(a.totp_geheim, config.geheimen.OW_SLEUTEL), (req.body || {}).code); } catch (e) { stap = null; }
    if (stap === null || !TOTP.eenmalig(req.account.id, stap)) return res.status(401).json({ fout: TEKST.code_fout, code: 'code_fout' });
    const tot = new Date(Date.now() + BEVESTIGD_MS);
    await ctx.db.q('UPDATE sessies SET bevestigd_tot = ? WHERE id = ?', [tot, req.sessie.id]);
    await logBeheer(ctx.db, req, { actie: 'bevestig', reden: 'opnieuw bevestigd met code' });
    res.json({ bevestigd_tot: tot });
  }));

  app.get('/api/beheer/spelers', asyncR(async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 40) : '';
    if (!q) return res.json({ spelers: [] });
    const velden = 'id, naam, straatnaam, status, rol, tier, verdacht, gemaakt_op, gezien_op';
    let rijen;
    const id = /^#?(\d{1,10})$/.exec(q);
    if (id) {
      rijen = await ctx.db.q(`SELECT ${velden} FROM accounts WHERE id = ?`, [+id[1]]);
    } else {
      const sleutel = straatSleutel(q);
      rijen = await ctx.db.q(
        `SELECT ${velden} FROM accounts WHERE naam_klein LIKE ? OR (? <> '' AND straatnaam_sleutel LIKE ?)
         ORDER BY (naam_klein = ?) DESC, naam_klein LIMIT 50`,
        [ZOEK_LIKE(q.toLowerCase()) + '%', sleutel, ZOEK_LIKE(sleutel) + '%', q.toLowerCase()]);
    }
    res.json({
      spelers: rijen.map(r => ({
        id: r.id, naam: r.naam, straatnaam: r.straatnaam, status: r.status, rol: r.rol, tier: +r.tier || 0,
        verdacht: !!r.verdacht, gemaakt_op: r.gemaakt_op, gezien_op: r.gezien_op
      }))
    });
  }));
};

module.exports.vereisBeheer = vereisBeheer;
module.exports.vereisBevestigd = vereisBevestigd;
module.exports.logBeheer = logBeheer;
module.exports.TEKST = TEKST;
