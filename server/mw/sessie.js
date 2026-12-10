'use strict';
// Sessies (M0-06, 02 §8.1 en §8.3, advies 02-techniek/03 M2, D27).
//
// Een sessie is een willekeurig token van 32 bytes (base64url, 43 tekens). In de database staat alleen de sha256
// (sessies.id). Drie soorten:
//   spel     cookie `ow` (productie `__Host-ow`), SameSite=Lax, 30 dagen vast, 7 dagen stil
//   beheer   cookie `owb` (productie `__Host-owb`), SameSite=Strict, 12 uur vast, 1 uur stil (routes/beheer.js)
//   verhaal  geen cookie: het token gaat naar localStorage.ow_token en komt terug als Authorization: Bearer (BOUWPLAN §3.2)
//            30 dagen vast. Maken en lezen doet server/verhaal/ met maakSessie(..., 'verhaal') en zoekSessie(..., 'verhaal').
// Een sessie van een account dat niet 'actief' is, telt niet. gezien_op wordt hooguit eens per 5 minuten bijgewerkt.
//
// Afspraak met andere pakketten (deze namen blijven):
//   maakSessie(db, {accountId, soort, req})       → {token, id, verloopt_op}
//   zoekSessie(db, token, soort)                   → {sessie, account} of null (verlopen of stil te lang: weggegooid);
//                                                    account heeft ook profiel_publiek en gemaakt_op (voor /api/me van het verhaal)
//   trekIn(db, token)                              een sessie weg
//   trekAllesIn(db, accountId, {soorten, behalve}) alle sessies van een account weg (behalve: sessie-id als Buffer)
//   leesCookieToken(req, soort, config) · leesBearer(req) · zetCookie(res, soort, token, config) · wisCookie(res, soort, config)
//   sessie(ctx, {soort = 'spel', verplicht = true}) middleware: req.sessie, req.account (401 niet_ingelogd, 403 verbannen)
//   magVanaf(geboren, jaren, nu)                   leeftijdsregel (16 spel, 18 casino en betalen)

const crypto = require('crypto');

const DAG = 864e5;
const DUUR = {
  spel: { vast: 30 * DAG, stil: 7 * DAG },
  beheer: { vast: 12 * 36e5, stil: 36e5 },
  verhaal: { vast: 30 * DAG, stil: 30 * DAG }
};
const SOORTEN = Object.keys(DUUR);
const BIJWERKEN_MS = 5 * 60e3;

const sha = t => crypto.createHash('sha256').update(String(t)).digest();
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

function cookieNaam(soort, config) {
  const basis = soort === 'beheer' ? 'owb' : soort === 'spel' ? 'ow' : null;
  if (!basis) return null;
  return config && config.productie ? `__Host-${basis}` : basis;
}

function leesCookies(req) {
  if (req._owCookies) return req._owCookies;
  const uit = Object.create(null);
  for (const deel of String(req.headers.cookie || '').split(';')) {
    const i = deel.indexOf('=');
    if (i < 1) continue;
    const k = deel.slice(0, i).trim();
    if (!(k in uit)) uit[k] = deel.slice(i + 1).trim();
  }
  req._owCookies = uit;
  return uit;
}

function leesCookieToken(req, soort, config) {
  const naam = cookieNaam(soort, config);
  const t = naam && leesCookies(req)[naam];
  return t && TOKEN.test(t) ? t : null;
}

function leesBearer(req) {
  const m = /^Bearer\s+([A-Za-z0-9_-]{43})\s*$/.exec(req.get('authorization') || '');
  return m ? m[1] : null;
}

function zetCookie(res, soort, token, config) {
  res.cookie(cookieNaam(soort, config), token, {
    httpOnly: true, secure: !!(config && config.productie), sameSite: soort === 'beheer' ? 'strict' : 'lax',
    path: '/', maxAge: DUUR[soort].vast
  });
}

function wisCookie(res, soort, config) {
  res.clearCookie(cookieNaam(soort, config), {
    httpOnly: true, secure: !!(config && config.productie), sameSite: soort === 'beheer' ? 'strict' : 'lax', path: '/'
  });
}

// korte omschrijving van het apparaat voor "Waar je bent ingelogd" (geen volle user-agent)
function omschrijf(ua) {
  ua = String(ua || '');
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome'
    : /Safari\//.test(ua) ? 'Safari' : null;
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows'
    : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : null;
  if (browser && os) return `${browser} op ${os}`;
  return browser || os || 'Onbekend apparaat';
}

async function maakSessie(db, { accountId, soort, req, verbinding }) {
  if (!DUUR[soort]) throw new Error(`onbekende sessiesoort ${soort}`);
  const token = crypto.randomBytes(32).toString('base64url');
  const id = sha(token);
  const nu = new Date();
  const verloopt = new Date(nu.getTime() + DUUR[soort].vast);
  const ipHash = req && req.owIpHash ? req.owIpHash : null;
  const app = req ? omschrijf(req.get && req.get('user-agent')).slice(0, 60) : null;
  const sql = `INSERT INTO sessies (id, account_id, soort, gemaakt_op, verloopt_op, gezien_op, ip_hash, apparaat)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
  const p = [id, accountId, soort, nu, verloopt, nu, ipHash, app];
  if (verbinding) await verbinding.query(sql, p); else await db.q(sql, p);
  return { token, id, verloopt_op: verloopt };
}

// a.gemaakt_op krijgt een eigen naam: s.gemaakt_op (van de sessie) staat in dezelfde rij
const ACCOUNT_VELDEN = `a.id, a.naam, a.straatnaam, a.status, a.ban_reden, a.rol, a.tier, a.tier_tot, a.apparaat, a.verdacht,
  a.geboren, a.totp_geheim IS NOT NULL AS heeft_totp, a.profiel_publiek, a.gemaakt_op AS a_gemaakt_op`;

async function zoekSessie(db, token, soort, nu = Date.now()) {
  if (!token || !TOKEN.test(token) || !DUUR[soort]) return null;
  const id = sha(token);
  const rijen = await db.q(
    `SELECT s.id AS s_id, s.soort, s.gemaakt_op, s.verloopt_op, s.gezien_op, s.bevestigd_tot, ${ACCOUNT_VELDEN}
       FROM sessies s JOIN accounts a ON a.id = s.account_id WHERE s.id = ? AND s.soort = ?`, [id, soort]);
  const r = rijen[0];
  if (!r) return null;
  if (r.verloopt_op.getTime() <= nu || r.gezien_op.getTime() + DUUR[soort].stil <= nu) {
    await db.q('DELETE FROM sessies WHERE id = ?', [id]).catch(() => {});
    return null;
  }
  if (nu - r.gezien_op.getTime() > BIJWERKEN_MS) {
    db.q('UPDATE sessies SET gezien_op = ? WHERE id = ?', [new Date(nu), id]).catch(() => {});
  }
  return {
    sessie: { id, soort: r.soort, gemaakt_op: r.gemaakt_op, verloopt_op: r.verloopt_op, gezien_op: r.gezien_op, bevestigd_tot: r.bevestigd_tot },
    account: {
      id: r.id, naam: r.naam, straatnaam: r.straatnaam, status: r.status, ban_reden: r.ban_reden, rol: r.rol,
      tier: +r.tier || 0, tier_tot: r.tier_tot, apparaat: r.apparaat, verdacht: !!r.verdacht, geboren: r.geboren,
      heeft_totp: !!r.heeft_totp, profiel_publiek: !!r.profiel_publiek, gemaakt_op: r.a_gemaakt_op
    }
  };
}

async function trekIn(db, token) {
  if (!token || !TOKEN.test(token)) return 0;
  const r = await db.q('DELETE FROM sessies WHERE id = ?', [sha(token)]);
  return r.affectedRows || 0;
}

async function trekAllesIn(db, accountId, { soorten = SOORTEN, behalve = null, verbinding = null } = {}) {
  let sql = 'DELETE FROM sessies WHERE account_id = ? AND soort IN (?)';
  const p = [accountId, soorten];
  if (behalve) { sql += ' AND id <> ?'; p.push(behalve); }
  if (verbinding) { const [r] = await verbinding.query(sql, p); return r.affectedRows || 0; }
  const r = await db.q(sql, p);
  return r.affectedRows || 0;
}

// leeftijd telt vanaf de eerste dag van de maand ná de geboortemaand (08-website/09 §3.4, FEITEN §4)
function jarigVanaf(jaar, maand, n) { return new Date(Date.UTC(jaar + n, maand, 1)); }       // maand 1..12
function magVanaf(geboren, n, nu = new Date()) {
  if (!geboren) return false;
  const d = geboren instanceof Date ? geboren : new Date(geboren);
  return nu.getTime() >= jarigVanaf(d.getUTCFullYear(), d.getUTCMonth() + 1, n).getTime();
}

const NIET_INGELOGD = { fout: 'Je bent uitgelogd. Log opnieuw in om verder te spelen.', code: 'niet_ingelogd' };

function sessie(ctx, { soort = 'spel', verplicht = true } = {}) {
  return function (req, res, next) {
    if (!ctx.db) return verplicht ? res.status(503).json({ fout: 'Even druk. Probeer het zo opnieuw.', code: 'druk' }) : next();
    const token = soort === 'verhaal' ? leesBearer(req) : leesCookieToken(req, soort, ctx.config);
    if (!token) return verplicht ? res.status(401).json(NIET_INGELOGD) : next();
    zoekSessie(ctx.db, token, soort).then(gevonden => {
      if (!gevonden) {
        if (soort !== 'verhaal') wisCookie(res, soort, ctx.config);
        return verplicht ? res.status(401).json(NIET_INGELOGD) : next();
      }
      if (gevonden.account.status !== 'actief') {
        return res.status(403).json({ fout: 'Dit account is gesloten.', code: 'verbannen' });
      }
      req.sessie = Object.assign(gevonden.sessie, { token });
      req.account = gevonden.account;
      next();
    }, next);
  };
}

module.exports = {
  DUUR, SOORTEN, cookieNaam, leesCookies, leesCookieToken, leesBearer, zetCookie, wisCookie, omschrijf,
  maakSessie, zoekSessie, trekIn, trekAllesIn, sessie, jarigVanaf, magVanaf, sha, NIET_INGELOGD
};
