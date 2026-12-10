'use strict';
// Koppeling voor het bevroren verhaal De Bezorger (M0-05, BOUWPLAN §3.2 punt 4 tot 6, D06, D07, D27).
//
// Het verhaal (public/verhaal.html en public/js/**) verandert nooit. Het praat met de oude adressen van server.js, met
// `Authorization: Bearer <ow_token>`. Hier staan die adressen opnieuw, op het nieuwe schema:
//   GET  /api/me           {username: straatnaam, since, redeemed: [], tier, admin: false, pub}; 403 bij een ban
//   GET  /api/state?sid=   {state, rev} uit verhaal_stand; de sid wordt het actieve apparaat
//   POST /api/state        {sid, state} → {ok, rev}; 409 other_device als een ander apparaat actief is; ≤ 1 MB
//   GET  /api/session?sid= {active, reason}
//   GET  /api/version      {v: 'verhaal-1'} (vast, zonder sleutel: het verhaal vraagt hem zonder kop op)
//   POST /api/flag         204
//   GET  /api/leaderboard  {players: [{name, xp, networth, rankname, day, pub, vip}]} uit tegoed (zonder sleutel, net als vroeger)
//   POST /api/redeem       410
//   /api/profile/*         404
// De stand van het verhaal staat alleen in verhaal_stand. Deze code schrijft nooit in tegoed of grootboek, wat er ook in de
// stand staat (cash, xp, bank): het verhaal heeft zijn eigen geld (G.story.geld) en dat telt nergens anders mee.
//
// Sleutel: een sessie van soort 'verhaal' in de tabel sessies (sha256 van het token, 30 dagen vast). De sessiecookie van het
// klikspel werkt hier niet en de verhaalsleutel werkt niet in het klikspel.

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');
const rangen = require('../../gedeeld/regels/rangen');

const LIJST_PAD = path.join(__dirname, 'game-lijst.html');
const VERSIE = 'verhaal-1';
const SLEUTEL_DAGEN = 30;
const SLEUTELS_PER_ACCOUNT = 5;          // meer verhaalsleutels per account: de oudste vervallen
const STAND_MAX = 1024 * 1024;           // verhaalstand ≤ 1 MB (FEITEN, 02 §3.1); migratie 002 bewaakt hetzelfde
const GEZIEN_ELKE_MS = 5 * 60 * 1000;
const STIL_DAGEN = 7;                    // sessiecookie van het spel: 7 dagen stil (02 §8.1)

const okSid = s => typeof s === 'string' && /^[a-f0-9]{16,40}$/.test(s);
const hash = token => crypto.createHash('sha256').update(String(token)).digest();
const nieuwToken = () => crypto.randomBytes(32).toString('base64url');

// ---------------------------------------------------------------- de lijst voor fetch('/game') (punt 4, D07)

// Een fetch() uit het verhaal: Sec-Fetch-Dest: empty, of zonder die kop een Accept zonder text/html.
// Een navigatie (document) krijgt het nieuwe klikspel.
function isLijstVerzoek(req) {
  const dest = req.get('sec-fetch-dest');
  if (dest) return dest.toLowerCase() === 'empty';
  return !/text\/html/i.test(req.get('accept') || '');
}

let lijstCache = null;
function lijstHtml() {
  if (lijstCache === null) lijstCache = fs.readFileSync(LIJST_PAD, 'utf8');
  return lijstCache;
}

function stuurLijst(req, res) {
  res.status(200).set({
    'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Vary': 'Sec-Fetch-Dest, Accept',
    'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff'
  }).send(lijstHtml());
}

// ---------------------------------------------------------------- sessies (eigen hulpfuncties tot mw/sessie.js er is)

// Sessiecookie van het klikspel lezen: __Host-ow in productie, ow lokaal (FEITEN, 02 §8.1).
// TIJDELIJK: zodra server/mw/sessie.js (M0-06) er is, vervangt die functie deze (zie het eindantwoord van M0-05).
function cookieNaam(config) { return config && config.productie ? '__Host-ow' : 'ow'; }

function leesCookie(req, naam) {
  const kop = req.headers.cookie;
  if (!kop) return null;
  for (const deel of kop.split(';')) {
    const i = deel.indexOf('=');
    if (i < 0) continue;
    if (deel.slice(0, i).trim() === naam) {
      const w = deel.slice(i + 1).trim();
      try { return decodeURIComponent(w); } catch (e) { return w; }
    }
  }
  return null;
}

// account bij de sessiecookie van het spel, of null. Geeft {id, status, straatnaam}.
async function spelSessie(ctx, req) {
  if (!ctx.db) return null;
  const token = leesCookie(req, cookieNaam(ctx.config));
  if (!token || token.length > 200) return null;
  const rijen = await ctx.db.q(
    `SELECT a.id, a.status, a.straatnaam FROM sessies s JOIN accounts a ON a.id = s.account_id
      WHERE s.id = ? AND s.soort = 'spel' AND s.verloopt_op > NOW(3) AND s.gezien_op > NOW(3) - INTERVAL ${STIL_DAGEN} DAY`,
    [hash(token)], { route: 'verhaal' });
  return rijen.length ? rijen[0] : null;
}

// nieuwe verhaalsleutel voor een account (punt 6); geeft het token, alleen de sha256 komt in de database
async function maakVerhaalSessie(db, accountId, { apparaat = null } = {}) {
  const token = nieuwToken();
  await db.q(
    `INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op, apparaat)
     VALUES (?, ?, 'verhaal', NOW(3), NOW(3) + INTERVAL ${SLEUTEL_DAGEN} DAY, NOW(3), ?)`,
    [hash(token), accountId, apparaat ? String(apparaat).slice(0, 60) : null], { route: 'verhaal' });
  // opruimen: verlopen sleutels weg, en hooguit SLEUTELS_PER_ACCOUNT per account
  await db.q("DELETE FROM sessies WHERE account_id = ? AND soort = 'verhaal' AND verloopt_op <= NOW(3)", [accountId]);
  const alle = await db.q(
    "SELECT id FROM sessies WHERE account_id = ? AND soort = 'verhaal' ORDER BY gemaakt_op DESC, id", [accountId]);
  const oud = alle.slice(SLEUTELS_PER_ACCOUNT).map(r => r.id);
  if (oud.length) await db.q("DELETE FROM sessies WHERE soort = 'verhaal' AND id IN (?)", [oud]);
  return token;
}

// alle verhaalsleutels van een account intrekken (uitloggen, ban, wachtwoord wijzigen; punt 8, D21)
async function trekVerhaalSessiesIn(db, accountId) {
  await db.q("DELETE FROM sessies WHERE account_id = ? AND soort = 'verhaal'", [accountId]);
}

// account bij een verhaalsleutel uit de Authorization-kop, of null
async function verhaalAccount(db, req) {
  const kop = req.headers.authorization || '';
  if (!kop.startsWith('Bearer ')) return null;
  const token = kop.slice(7).trim();
  if (!token || token.length > 200) return null;
  const id = hash(token);
  const rijen = await db.q(
    `SELECT a.id, a.straatnaam, a.status, a.tier, a.tier_tot, a.profiel_publiek, a.gemaakt_op, s.gezien_op
       FROM sessies s JOIN accounts a ON a.id = s.account_id
      WHERE s.id = ? AND s.soort = 'verhaal' AND s.verloopt_op > NOW(3)`, [id], { route: 'verhaal' });
  if (!rijen.length) return null;
  const acc = rijen[0];
  if (acc.status === 'verwijderd') return null;
  if (!acc.gezien_op || Date.now() - new Date(acc.gezien_op).getTime() > GEZIEN_ELKE_MS) {
    db.q('UPDATE sessies SET gezien_op = NOW(3) WHERE id = ?', [id]).catch(() => {});
  }
  return acc;
}

// tier die nu geldt (tier_tot verlopen = 0)
function tierNu(acc) {
  const t = +acc.tier || 0;
  if (t && acc.tier_tot && new Date(acc.tier_tot).getTime() < Date.now()) return 0;
  return t;
}

// ---------------------------------------------------------------- antwoorden in de oude vorm ({error, code})

const FOUT = {
  niet_ingelogd: [401, 'Niet ingelogd'],
  verlopen: [401, 'Sessie verlopen, log opnieuw in'],
  banned: [403, 'Dit profiel is verbannen. Maak een nieuw profiel aan.'],
  geen_database: [503, 'Even druk. Probeer het zo opnieuw.'],
  geen_status: [400, 'Geen status meegegeven'],
  te_groot: [413, 'Je voortgang is te groot om op te slaan.'],
  other_device: [409, 'Je speelt op een ander apparaat verder.'],
  admin_update: [409, 'Je account is bijgewerkt door een beheerder.'],
  weg: [410, 'Codes inwisselen kan niet meer.'],
  onbekend: [404, 'Onbekend adres']
};
function fout(res, code, extra) {
  const [status, error] = FOUT[code];
  return res.status(status).json(Object.assign({ error, code }, extra));
}

const asyncR = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// middleware: verhaalsleutel verplicht; zet req.verhaal = account. Ban = 403 (zoals de oude code).
function sleutel(ctx) {
  return asyncR(async (req, res, next) => {
    if (!ctx.db) return fout(res, 'geen_database');
    const h = req.headers.authorization || '';
    if (!h.startsWith('Bearer ')) return fout(res, 'niet_ingelogd');
    const acc = await verhaalAccount(ctx.db, req);
    if (!acc) return fout(res, 'verlopen');
    req.verhaal = acc;
    next();
  });
}

// ---------------------------------------------------------------- de oude adressen (punt 5)

function koppelOudeApi(app, ctx) {
  const db = ctx.db;
  const auth = sleutel(ctx);
  const json = express.json({ limit: '1mb' });
  const verbannen = acc => acc.status === 'verbannen';

  app.get('/api/version', (req, res) => res.json({ v: VERSIE }));

  app.get('/api/me', auth, (req, res) => {
    const a = req.verhaal;
    if (verbannen(a)) return fout(res, 'banned', { reason: '' });
    res.json({ username: a.straatnaam, since: a.gemaakt_op, redeemed: [], tier: tierNu(a), admin: false, pub: !!a.profiel_publiek });
  });

  app.get('/api/state', auth, asyncR(async (req, res) => {
    const a = req.verhaal;
    if (verbannen(a)) return fout(res, 'banned');
    const sid = okSid(req.query.sid) ? req.query.sid : null;
    // dit apparaat wordt het actieve (alleen als er al een stand is; anders zet de eerste opslag de sid)
    if (sid) await db.q('UPDATE verhaal_stand SET sid = ? WHERE account_id = ?', [sid, a.id]);
    const rijen = await db.q('SELECT stand, rev FROM verhaal_stand WHERE account_id = ?', [a.id]);
    let state = null;
    if (rijen.length) { try { state = JSON.parse(rijen[0].stand); } catch (e) { state = null; } }
    res.json({ state, rev: rijen.length ? +rijen[0].rev : 0 });
  }));

  app.get('/api/session', auth, asyncR(async (req, res) => {
    const a = req.verhaal;
    if (verbannen(a)) return fout(res, 'banned');
    const rijen = await db.q('SELECT sid FROM verhaal_stand WHERE account_id = ?', [a.id]);
    const sid = rijen.length ? String(rijen[0].sid || '') : '';
    res.json({ active: !sid || sid === req.query.sid, reason: sid.startsWith('adm') ? 'admin' : 'device' });
  }));

  app.post('/api/state', auth, json, asyncR(async (req, res) => {
    const a = req.verhaal;
    const body = req.body || {};
    const s = body.state;
    const sid = okSid(body.sid) ? body.sid : null;
    if (!s || typeof s !== 'object' || Array.isArray(s)) return fout(res, 'geen_status');
    if (verbannen(a)) return fout(res, 'banned');
    const tekst = JSON.stringify(s);
    if (Buffer.byteLength(tekst, 'utf8') > STAND_MAX) return fout(res, 'te_groot');

    const uit = await db.tx(async c => {
      const [cur] = await c.query('SELECT sid, rev, stand FROM verhaal_stand WHERE account_id = ? FOR UPDATE', [a.id]);
      const rij = cur[0];
      if (rij && rij.sid && rij.sid !== sid) return { code: String(rij.sid).startsWith('adm') ? 'admin_update' : 'other_device' };
      // een oudere stand van hetzelfde apparaat die later binnenkomt, overschrijft een nieuwere niet
      if (rij && rij.stand && s._dev) {
        let vorige = null;
        try { vorige = JSON.parse(rij.stand); } catch (e) { /* kapotte oude stand */ }
        if (vorige && vorige._dev === s._dev && (+s.savedAt || 0) < (+vorige.savedAt || 0)) return { ok: true, rev: +rij.rev, stale: true };
      }
      const rev = (rij ? +rij.rev : 0) + 1;
      await c.query(
        `INSERT INTO verhaal_stand (account_id, stand, rev, sid, bijgewerkt_op) VALUES (?, ?, ?, ?, NOW(3))
         ON DUPLICATE KEY UPDATE stand = VALUES(stand), rev = VALUES(rev), sid = COALESCE(sid, VALUES(sid)),
                                 bijgewerkt_op = VALUES(bijgewerkt_op)`,
        [a.id, tekst, rev, sid]);
      return { ok: true, rev };
    });
    if (uit.code) return fout(res, uit.code);
    res.json(uit);
  }));

  app.post('/api/flag', auth, (req, res) => res.status(204).end());

  // ranglijst van het klikspel (tegoed), in de oude vorm; alleen lezen. Zonder sleutel, zoals vroeger: het verhaal
  // (stad-volk.js) vraagt hem zonder Authorization-kop op.
  app.get('/api/leaderboard', asyncR(async (req, res) => {
    if (!db) return res.json({ players: [] });
    const rijen = await db.q(
      `SELECT a.straatnaam AS name, t.xp, t.vermogen, a.tier, a.tier_tot, a.profiel_publiek, a.gemaakt_op
         FROM tegoed t JOIN accounts a ON a.id = t.account_id
        WHERE t.zichtbaar = 1 AND a.status = 'actief' AND a.ranglijst_uit = 0
        ORDER BY t.xp DESC, t.account_id LIMIT 25`, [], { route: 'verhaal' });
    const nu = Date.now();
    res.json({
      players: rijen.map(r => {
        const xp = Number(r.xp) || 0;
        return {
          name: r.name,
          xp,
          networth: Math.floor((Number(r.vermogen) || 0) / 100),       // centen (D22) → hele euro's zoals vroeger
          rankname: rangen.stand(xp).naam,
          day: Math.max(1, Math.floor((nu - new Date(r.gemaakt_op).getTime()) / 864e5) + 1),
          pub: r.profiel_publiek ? 1 : 0,
          vip: tierNu(r)
        };
      })
    });
  }));

  app.post('/api/redeem', auth, (req, res) => fout(res, 'weg'));

  app.all(['/api/profile', '/api/profile/*'], (req, res) => fout(res, 'onbekend'));
}

module.exports = {
  isLijstVerzoek, lijstHtml, stuurLijst, koppelOudeApi,
  cookieNaam, leesCookie, spelSessie, maakVerhaalSessie, trekVerhaalSessiesIn, verhaalAccount, tierNu, hash,
  VERSIE, STAND_MAX, SLEUTEL_DAGEN, SLEUTELS_PER_ACCOUNT, LIJST_PAD
};
