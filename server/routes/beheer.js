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
//   GET  /api/beheer/spelers?q=  of ?lijst=recent → {spelers: [...]}: op id, gebruikersnaam of straatnaam (begin)
// Afspraak voor latere beheerroutes: vereisBeheer(ctx) en vereisBevestigd() uit dit bestand, logBeheer(db, req, {...}).
//
// Het paneel (M2-13, 02 §8.10). De pagina /beheer (oud /admin stuurt door via routes/site.js) is public/beheer/index.html
// met de scripts uit public/beheer/: kern.js eerst, daarna elk ander .js-bestand op naam. Een later pakket (M5-07
// meldingen.js) zet alleen een bestand in de map. Lezen (alleen beheersessie):
//   GET  /api/beheer/speler/:id                   account (zonder hashes en geheimen), tegoed, justitie, stand, lid, sessies,
//                                                 open signalen, laatste beheerhandelingen
//   GET  /api/beheer/speler/:id/grootboek?munt=&soort=&herkomst=&van=&tot=&voor=&n=   regels nieuwste eerst, {regels, meer}
//   GET  /api/beheer/signalen?soort=              open signalen (lib/signalen.js)
//   GET  /api/beheer/lidmaatschap                 leden per tier en de laatste periodes
//   GET  /api/beheer/taken                        elke taak van de planner met laatste run, duur en fout; plus fout_log
//   GET  /api/beheer/cijfers?dagen=               casino per spel per speldag (inzet, uit), markt per speldag
//   GET  /api/beheer/log?actie=&account=&voor=    beheer_log, nieuwste eerst
// Veranderen (beheersessie, binnen 15 minuten bevestigd met de code, CSRF via mw/csrf.js, reden 3 tot 300 tekens,
// alles in beheer_log):
//   POST /api/beheer/speler/verdacht   {account, aan, reden}
//   POST /api/beheer/speler/ban        {account, aan, reden}         alleen spelers; trekt bij aan alle sessies in
//   POST /api/beheer/speler/sessies    {account, sessie?, reden}     één sessie (sleutel uit de lijst) of alle
//   POST /api/beheer/speler/terugdraai {account, vanaf, tot?, soorten, reden}   lib/bewaker.js terugdraai()
//   POST /api/beheer/signalen/afhandelen {id, reden}
//   POST /api/beheer/speler/geld       {account, munt: zwart|bank|kluis, bedrag (centen, + of −), reden}   grootboek 'beheer'
//   POST /api/beheer/speler/rang       {account, rang 0..19, reden}  XP naar het begin van die rang (grootboek xp 'beheer')
// Eerste inloggen zonder TOTP-geheim (rol uit OW_BEHEER, lib/beheer-geven.js): 409 totp_koppelen met sleutel, adres en een
// verzegeld bewijs; daarna inloggen met {naam, ww, code, koppel} zet het geheim bij het account.
// Lidmaatschap en codes staan in routes/lid.js en routes/codes.js (M2-12); het paneel gebruikt die.

const fs = require('fs');
const path = require('path');
const express = require('express');
const WW = require('../lib/wachtwoord');
const TOTP = require('../lib/totp');
const S = require('../mw/sessie');
const REM = require('../mw/rem');
const { straatSleutel } = require('./auth');
const signalen = require('../lib/signalen');
const bewaker = require('../lib/bewaker');
const lid = require('../lib/lid');
const TIJD = require('../../gedeeld/tijd');
const { SOORTEN: GB_SOORTEN, MUNTEN, HERKOMST } = require('../../gedeeld/bronnen');
const { SPELLEN } = require('../../gedeeld/casino/casino-data');
const { SpelFout, rijen, getal, boek } = require('../lib/boek');
const RANG = require('../../gedeeld/regels/rangen');

const PAGINA_MAP = path.join(__dirname, '..', '..', 'public', 'beheer');
const DAG_MS = 864e5;

const ROLLEN = ['beheer', 'eigenaar'];
const BEVESTIGD_MS = 15 * 60e3;
const TEKST = {
  fout: 'Deze combinatie van naam, wachtwoord en code kennen we niet.',
  leeg: 'Vul je naam, wachtwoord en code in.',
  inloggen: 'Log in als beheerder met je wachtwoord en je code.',
  bevestig: 'Bevestig eerst met je code.',
  code_fout: 'Deze code klopt niet.',
  koppelen: 'Koppel eerst je authenticator-app aan dit account.'
};
const KOPPEL_MS = 15 * 60e3;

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

  // ------------------------------------------------------------------------------------------------ de pagina
  // index.html met de nonce en een <script> per bestand: kern.js eerst, dan de rest op naam (zo voegt een later pakket
  // een tab toe door alleen een bestand neer te zetten). Geen inline script; de CSP van mw/veilig.js blijft strikt.
  const BESTAND = /^[a-z0-9-]{1,40}\.(js|css)$/;
  app.get('/beheer', (req, res, next) => {
    fs.readdir(PAGINA_MAP, (e, lijst) => {
      if (e) return next(e);
      const js = lijst.filter(f => BESTAND.test(f) && f.endsWith('.js') && f !== 'kern.js').sort();
      fs.readFile(path.join(PAGINA_MAP, 'index.html'), 'utf8', (e2, html) => {
        if (e2) return next(e2);
        const scripts = ['kern.js', ...js].map(f => `<script src="/beheer/${f}" defer></script>`).join('\n  ');
        res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }).type('html')
          .send(html.replace(/\{\{NONCE\}\}/g, res.locals.nonce || '').replace('{{SCRIPTS}}', scripts));
      });
    });
  });
  // Het thema van het spel (19 december): letters en tokens van het klikspel (Nacht), uit dezelfde bestanden, zodat het
  // paneel meekleurt als het spel verandert. beheer.css gebruikt alleen deze namen.
  const THEMA = ['01-fonts.css', '02-tokens.css'].map(f => path.join(__dirname, '..', '..', 'public', 'klik', 'src', 'css', f));
  let thema = null;
  app.get('/beheer/thema.css', (req, res, next) => {
    try {
      if (!thema || config.dev) {
        const tekst = THEMA.map(f => fs.readFileSync(f, 'utf8')).join('\n');
        thema = { tekst, etag: '"' + require('crypto').createHash('sha256').update(tekst).digest('hex').slice(0, 16) + '"' };
      }
    } catch (e) { return next(e); }
    res.set({ 'Cache-Control': 'no-cache', 'X-Robots-Tag': 'noindex', ETag: thema.etag });
    if (req.headers['if-none-match'] === thema.etag) return res.status(304).end();
    res.type('css').send(thema.tekst);
  });
  app.get('/beheer/:bestand', (req, res, next) => {
    if (!BESTAND.test(req.params.bestand)) return next();
    res.set({ 'Cache-Control': 'no-cache', 'X-Robots-Tag': 'noindex' });
    res.sendFile(path.join(PAGINA_MAP, req.params.bestand), { dotfiles: 'deny', etag: true, lastModified: true, cacheControl: false }, e => {
      if (e && !res.headersSent) next();
    });
  });

  app.post('/api/beheer/inloggen', geenStore, json, asyncR(async (req, res) => {
    if (!ctx.db) return res.status(503).json({ fout: 'Even druk. Probeer het zo opnieuw.', code: 'druk' });
    const b = req.body || {};
    // code mag leeg zijn: dan kan het alleen nog om het koppelen van de app gaan (een account met een geheim valt hieronder af)
    if (typeof b.naam !== 'string' || typeof b.ww !== 'string' || typeof b.code !== 'string' || !b.naam || !b.ww ||
        (b.koppel !== undefined && (typeof b.koppel !== 'string' || b.koppel.length > 200)) ||
        Object.keys(b).some(k => !['naam', 'ww', 'code', 'koppel'].includes(k))) {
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
    // Eerste keer (rol uit OW_BEHEER of uit maak-beheerder zonder geheim): wachtwoord klopt, nog geen geheim. Stap 1 geeft
    // een nieuw geheim voor de app plus een verzegeld bewijs ('koppel', versleuteld met OW_SLEUTEL, met het accountnummer
    // en de tijd erin); stap 2 stuurt dat bewijs terug met de eerste code. Pas dan staat het geheim bij het account.
    if (wwOk && !a.totp_geheim && ROLLEN.includes(a.rol) && a.status === 'actief') {
      const sleutel = config.geheimen.OW_SLEUTEL;
      if (b.koppel === undefined) {
        const geheim = TOTP.maakGeheim();
        const kop = Buffer.alloc(16);
        kop.writeBigUInt64BE(BigInt(a.id), 0);
        kop.writeBigUInt64BE(BigInt(Date.now()), 8);
        const koppel = TOTP.versleutel(Buffer.concat([kop, geheim]), sleutel).toString('base64url');
        ctx.log.info('beheer: app koppelen gevraagd', { account: a.id });
        return res.status(409).json({ fout: TEKST.koppelen, code: 'totp_koppelen', koppel,
          sleutel: TOTP.base32(geheim), adres: TOTP.otpauth(a.naam, geheim) });
      }
      let geheim = null;
      try {
        const x = TOTP.ontsleutel(Buffer.from(b.koppel, 'base64url'), sleutel);
        const vers = Date.now() - Number(x.readBigUInt64BE(8)) < KOPPEL_MS;
        if (Number(x.readBigUInt64BE(0)) === Number(a.id) && vers && x.length === 36) geheim = x.subarray(16);
      } catch (e) { geheim = null; }
      if (geheim) { try { stap = TOTP.controleer(geheim, b.code); } catch (e) { stap = null; } }
      if (stap !== null && TOTP.eenmalig(a.id, stap)) {
        const u = await ctx.db.q('UPDATE accounts SET totp_geheim = ? WHERE id = ? AND totp_geheim IS NULL', [TOTP.versleutel(geheim, sleutel), a.id]);
        if (!u.affectedRows) stap = null;
        else {
          await ctx.db.q("INSERT INTO beheer_log (door, account_id, actie, reden, t) VALUES (?, ?, 'totp_koppelen', ?, ?)",
            [a.id, a.id, 'authenticator-app gekoppeld bij het eerste inloggen', new Date()]);
          ctx.log.info('beheer: app gekoppeld', { account: a.id });
          stap = -1;   // al eenmalig gemaakt hierboven
        }
      } else stap = null;
      if (stap === null) {
        await REM.inlogFout(ctx.db, sleutels);
        return res.status(401).json({ fout: TEKST.code_fout, code: 'code_fout' });
      }
    }
    if (stap === null || (stap !== -1 && !TOTP.eenmalig(a.id, stap))) {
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

  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
  const gevoelig = [vereisBevestigd(), json];
  // SpelFout als {fout, code}; de rest naar de foutafhandeling
  const doe = fn => (req, res, next) => Promise.resolve().then(() => fn(req, res))
    .catch(e => (e instanceof SpelFout ? res.status(e.status).json(Object.assign({ fout: e.tekst, code: e.code }, e.extra)) : next(e)));

  app.get('/api/beheer/spelers', doe(async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 40) : '';
    const velden = `a.id, a.naam, a.straatnaam, a.status, a.rol, a.tier, a.tier_tot, a.verdacht, a.gemaakt_op, a.gezien_op,
      t.rang, t.xp, t.zwart, t.kluis, t.bank`;
    const van = 'FROM accounts a LEFT JOIN tegoed t ON t.account_id = a.id';
    let r;
    const id = /^#?(\d{1,10})$/.exec(q);
    if (!q && req.query.lijst === 'recent') {
      r = await ctx.db.q(`SELECT ${velden} ${van} ORDER BY COALESCE(a.gezien_op, a.gemaakt_op) DESC LIMIT 50`);
    } else if (!q) {
      return res.json({ spelers: [] });
    } else if (id) {
      r = await ctx.db.q(`SELECT ${velden} ${van} WHERE a.id = ?`, [+id[1]]);
    } else {
      const sleutel = straatSleutel(q);
      r = await ctx.db.q(
        `SELECT ${velden} ${van} WHERE a.naam_klein LIKE ? OR (? <> '' AND a.straatnaam_sleutel LIKE ?)
         ORDER BY (a.naam_klein = ?) DESC, a.naam_klein LIMIT 50`,
        [ZOEK_LIKE(q.toLowerCase()) + '%', sleutel, ZOEK_LIKE(sleutel) + '%', q.toLowerCase()]);
    }
    const nu = klok();
    res.json({
      spelers: r.map(x => ({
        id: x.id, naam: x.naam, straatnaam: x.straatnaam, status: x.status, rol: x.rol,
        tier: lid.NR[lid.uitAccount(x, nu)], verdacht: !!Number(x.verdacht), gemaakt_op: x.gemaakt_op, gezien_op: x.gezien_op,
        rang: x.rang == null ? null : Number(x.rang),
        geld: x.zwart == null ? null : getal(x.zwart) + getal(x.kluis) + getal(x.bank)
      }))
    });
  }));

  // ------------------------------------------------------------------------------------------------ één speler
  const accountNr = x => {
    const n = typeof x === 'number' ? x : typeof x === 'string' && /^#?\d{1,10}$/.test(x) ? Number(x.replace('#', '')) : NaN;
    if (!Number.isInteger(n) || n <= 0) throw new SpelFout(400, 'ongeldig', 'Kies een speler.');
    return n;
  };
  const reden = b => {
    const r = typeof b.reden === 'string' ? b.reden.trim() : '';
    if (r.length < 3 || r.length > 300) throw new SpelFout(400, 'reden', 'Geef een reden (3 tot 300 tekens).');
    return r;
  };
  const alleenVelden = (b, toegestaan) => {
    if (!b || typeof b !== 'object' || Array.isArray(b) || Object.keys(b).some(k => !toegestaan.includes(k))) {
      throw new SpelFout(400, 'ongeldig', 'Dit verzoek klopt niet.');
    }
    return b;
  };
  const ms = d => (d == null ? null : new Date(d).getTime());
  const json1 = x => {
    if (x == null) return null;
    if (Buffer.isBuffer(x)) x = x.toString('utf8');
    if (typeof x === 'object') return x;
    try { return JSON.parse(String(x)); } catch (e) { return null; }
  };
  // e-mail half: genoeg om een speler te herkennen, niet om hem over te nemen of te mailen
  const halfMail = e => {
    if (!e) return null;
    const [n, d] = String(e).split('@');
    return (n.slice(0, 1) || '') + '•••@' + (d || '');
  };
  async function haalAccount(id) {
    const a = (await ctx.db.q(`SELECT id, naam, straatnaam, rol, status, ban_reden, verdacht, verdacht_op, tier, tier_tot, email,
      email_ok_op, geboren, profiel_publiek, ranglijst_uit, proef_gebruikt, mail_lid, gemaakt_op, gezien_op,
      totp_geheim IS NOT NULL AS heeft_totp FROM accounts WHERE id = ?`, [id]))[0];
    if (!a) throw new SpelFout(404, 'geen_account', 'Deze speler bestaat niet.');
    return a;
  }

  app.get('/api/beheer/speler/:id', doe(async (req, res) => {
    const id = accountNr(req.params.id);
    const nu = klok();
    const a = await haalAccount(id);
    const t = (await ctx.db.q('SELECT zwart, kluis, bank, xp, vermogen, rang, zichtbaar, bijgewerkt_op FROM tegoed WHERE account_id = ?', [id]))[0];
    const j = (await ctx.db.q('SELECT cel_tot, cel_reden, borg, ziekenhuis_tot, fiod, bijgewerkt_op FROM justitie WHERE account_id = ?', [id]))[0];
    const st = (await ctx.db.q('SELECT versie, bytes, rev, bijgewerkt_op FROM spelstand WHERE account_id = ?', [id]))[0];
    const ses = await ctx.db.q(`SELECT LEFT(HEX(id), 16) AS sleutel, soort, gemaakt_op, gezien_op, verloopt_op, bevestigd_tot, apparaat
      FROM sessies WHERE account_id = ? AND verloopt_op > ? ORDER BY gezien_op DESC LIMIT 50`, [id, new Date(nu)]);
    const tel = (await ctx.db.q(`SELECT
      (SELECT COUNT(*) FROM grootboek WHERE account_id = ?) AS regels,
      (SELECT COUNT(*) FROM klus_ticket WHERE account_id = ? AND start_op > ?) AS klussen24,
      (SELECT COUNT(*) FROM casino_ronde WHERE account_id = ? AND t > ?) AS casino24`, [id, id, new Date(nu - DAG_MS), id, new Date(nu - DAG_MS)]))[0];
    const log = await ctx.db.q(`SELECT l.id, l.t, l.actie, l.reden, b.straatnaam AS door FROM beheer_log l LEFT JOIN accounts b ON b.id = l.door
      WHERE l.account_id = ? ORDER BY l.id DESC LIMIT 20`, [id]);
    res.json({
      account: {
        id: a.id, naam: a.naam, straatnaam: a.straatnaam, rol: a.rol, status: a.status, banReden: a.ban_reden,
        verdacht: !!Number(a.verdacht), verdachtOp: ms(a.verdacht_op), email: halfMail(a.email), emailBevestigd: !!a.email_ok_op,
        geboren: a.geboren ? new Date(a.geboren).toISOString().slice(0, 7) : null, profielPubliek: !!Number(a.profiel_publiek),
        ranglijstUit: !!Number(a.ranglijst_uit), proefGebruikt: !!Number(a.proef_gebruikt), mailLid: !!Number(a.mail_lid),
        heeftTotp: !!Number(a.heeft_totp), gemaakt: ms(a.gemaakt_op), gezien: ms(a.gezien_op)
      },
      tegoed: t ? { zwart: getal(t.zwart), kluis: getal(t.kluis), bank: getal(t.bank), xp: getal(t.xp), vermogen: getal(t.vermogen),
        rang: Number(t.rang), zichtbaar: !!Number(t.zichtbaar), bijgewerkt: ms(t.bijgewerkt_op) } : null,
      justitie: j ? { celTot: ms(j.cel_tot), celReden: j.cel_reden, borg: getal(j.borg), ziekenhuisTot: ms(j.ziekenhuis_tot), fiod: Number(j.fiod) } : null,
      stand: st ? { versie: Number(st.versie), bytes: Number(st.bytes), rev: Number(st.rev), bijgewerkt: ms(st.bijgewerkt_op) } : null,
      lid: await lid.stand(ctx.db, id, nu),
      sessies: ses.map(s => ({ sleutel: s.sleutel.toLowerCase(), soort: s.soort, gemaakt: ms(s.gemaakt_op), gezien: ms(s.gezien_op),
        verloopt: ms(s.verloopt_op), apparaat: s.apparaat, hier: req.sessie && Buffer.from(req.sessie.id).toString('hex').slice(0, 16) === s.sleutel.toLowerCase() })),
      signalen: await signalen.open(ctx.db, { accountId: id, limiet: 50 }),
      tellers: { regels: Number(tel.regels), klussen24: Number(tel.klussen24), casino24: Number(tel.casino24) },
      log: log.map(l => ({ id: Number(l.id), t: ms(l.t), actie: l.actie, reden: l.reden, door: l.door })),
      rangen: RANG.RANGEN.map(x => ({ nr: x.nr, naam: x.naam, xp: x.xp })),
      nu
    });
  }));

  app.get('/api/beheer/speler/:id/grootboek', doe(async (req, res) => {
    const id = accountNr(req.params.id);
    const q = req.query;
    const waar = ['account_id = ?'], p = [id];
    if (q.munt) { if (!MUNTEN.includes(q.munt)) throw new SpelFout(400, 'ongeldig', 'Onbekende munt.'); waar.push('munt = ?'); p.push(q.munt); }
    if (q.soort) { if (!GB_SOORTEN.includes(q.soort)) throw new SpelFout(400, 'ongeldig', 'Onbekende soort.'); waar.push('soort = ?'); p.push(q.soort); }
    if (q.herkomst) { if (!HERKOMST.includes(q.herkomst)) throw new SpelFout(400, 'ongeldig', 'Onbekende herkomst.'); waar.push('herkomst = ?'); p.push(q.herkomst); }
    for (const [k, op] of [['van', '>='], ['tot', '<=']]) {
      if (!q[k]) continue;
      const t = new Date(q[k]).getTime();
      if (!Number.isFinite(t)) throw new SpelFout(400, 'ongeldig', 'Ongeldige datum.');
      waar.push(`t ${op} ?`); p.push(new Date(t));
    }
    if (q.voor) { if (!/^\d{1,19}$/.test(q.voor)) throw new SpelFout(400, 'ongeldig', 'Ongeldige plek.'); waar.push('id < ?'); p.push(q.voor); }
    const n = Math.max(1, Math.min(500, parseInt(q.n, 10) || 200));
    p.push(n + 1);
    const r = await ctx.db.q(`SELECT id, t, munt, bedrag, saldo_na, soort, ref, herkomst, detail FROM grootboek WHERE ${waar.join(' AND ')}
      ORDER BY id DESC LIMIT ?`, p);
    res.json({
      regels: r.slice(0, n).map(x => ({ id: Number(x.id), t: ms(x.t), munt: x.munt, bedrag: getal(x.bedrag), saldo: getal(x.saldo_na),
        soort: x.soort, ref: x.ref, herkomst: x.herkomst, detail: json1(x.detail) })),
      meer: r.length > n, soorten: GB_SOORTEN, munten: MUNTEN
    });
  }));

  app.post('/api/beheer/speler/verdacht', gevoelig, doe(async (req, res) => {
    const b = alleenVelden(req.body, ['account', 'aan', 'reden']);
    const id = accountNr(b.account);
    const r = reden(b);
    if (typeof b.aan !== 'boolean') throw new SpelFout(400, 'ongeldig', 'Kies aan of uit.');
    await haalAccount(id);
    await signalen.zetVerdacht(ctx.db, id, b.aan, { nu: klok() });
    await logBeheer(ctx.db, req, { actie: b.aan ? 'verdacht_aan' : 'verdacht_uit', reden: r, accountId: id });
    res.json({ account: id, verdacht: b.aan });
  }));

  app.post('/api/beheer/speler/ban', gevoelig, doe(async (req, res) => {
    const b = alleenVelden(req.body, ['account', 'aan', 'reden']);
    const id = accountNr(b.account);
    const r = reden(b);
    if (typeof b.aan !== 'boolean') throw new SpelFout(400, 'ongeldig', 'Kies aan of uit.');
    const a = await haalAccount(id);
    if (a.rol !== 'speler') throw new SpelFout(403, 'geen_speler', 'Alleen spelers kun je bannen.');
    if (a.status === 'verwijderd') throw new SpelFout(409, 'verwijderd', 'Dit account is verwijderd.');
    let sessies = 0;
    if (b.aan) {
      await ctx.db.q("UPDATE accounts SET status = 'verbannen', ban_reden = ? WHERE id = ?", [r.slice(0, 200), id]);
      await ctx.db.q('UPDATE tegoed SET zichtbaar = 0 WHERE account_id = ?', [id]);
      sessies = await S.trekAllesIn(ctx.db, id);
    } else {
      await ctx.db.q("UPDATE accounts SET status = 'actief', ban_reden = NULL WHERE id = ?", [id]);
      await ctx.db.q('UPDATE tegoed SET zichtbaar = IF(?, 0, 1) WHERE account_id = ?', [Number(a.verdacht) ? 1 : 0, id]);
    }
    await logBeheer(ctx.db, req, { actie: b.aan ? 'ban' : 'ban_uit', reden: r, accountId: id, detail: { sessies } });
    res.json({ account: id, status: b.aan ? 'verbannen' : 'actief', sessies });
  }));

  app.post('/api/beheer/speler/sessies', gevoelig, doe(async (req, res) => {
    const b = alleenVelden(req.body, ['account', 'sessie', 'reden']);
    const id = accountNr(b.account);
    const r = reden(b);
    await haalAccount(id);
    let n;
    if (b.sessie == null) {
      // alles behalve de eigen beheersessie
      n = await S.trekAllesIn(ctx.db, id, { behalve: req.account.id === id ? req.sessie.id : null });
    } else {
      if (typeof b.sessie !== 'string' || !/^[0-9a-f]{16}$/.test(b.sessie)) throw new SpelFout(400, 'ongeldig', 'Kies een sessie.');
      const u = await ctx.db.q('DELETE FROM sessies WHERE account_id = ? AND LEFT(HEX(id), 16) = ? AND id <> ?',
        [id, b.sessie.toUpperCase(), req.sessie.id]);
      n = u.affectedRows || 0;
      if (!n) throw new SpelFout(404, 'geen_sessie', 'Deze sessie bestaat niet (meer).');
    }
    await logBeheer(ctx.db, req, { actie: 'sessies_in', reden: r, accountId: id, detail: { sessie: b.sessie || 'alle', aantal: n } });
    res.json({ account: id, ingetrokken: n });
  }));

  app.post('/api/beheer/speler/terugdraai', gevoelig, doe(async (req, res) => {
    const b = alleenVelden(req.body, ['account', 'vanaf', 'tot', 'soorten', 'reden']);
    const id = accountNr(b.account);
    const r = reden(b);
    const vanaf = new Date(b.vanaf).getTime();
    const tot = b.tot == null || b.tot === '' ? undefined : new Date(b.tot).getTime();
    if (!Number.isFinite(vanaf) || (tot !== undefined && !Number.isFinite(tot))) throw new SpelFout(400, 'ongeldig', 'Kies een geldig tijdstip.');
    await haalAccount(id);
    const uit = await bewaker.terugdraai(ctx.db, { accountId: id, vanaf, tot, soorten: b.soorten, door: req.account.id, reden: r, nu: klok() });
    await logBeheer(ctx.db, req, { actie: 'terugdraai', reden: r, accountId: id,
      detail: { vanaf, tot: tot || null, soorten: b.soorten, regels: uit.regels, som: uit.som, tekort: uit.tekort } });
    res.json(uit);
  }));

  // ------------------------------------------------------------------------------------------------ geld en rang
  // Geld bijboeken of afhalen (19 december): één grootboekregel, soort 'beheer', herkomst 'beheer'; nooit onder nul.
  // bedrag in hele centen, plus of min, hooguit GELD_MAX per keer.
  const GELD_MAX = 1e11;   // € 1 miljard per handeling
  app.post('/api/beheer/speler/geld', gevoelig, doe(async (req, res) => {
    const b = alleenVelden(req.body, ['account', 'munt', 'bedrag', 'reden']);
    const id = accountNr(b.account);
    const r = reden(b);
    if (!['zwart', 'bank', 'kluis'].includes(b.munt)) throw new SpelFout(400, 'ongeldig', 'Kies contant, bank of kluis.');
    if (!Number.isSafeInteger(b.bedrag) || b.bedrag === 0 || Math.abs(b.bedrag) > GELD_MAX) {
      throw new SpelFout(400, 'ongeldig', 'Kies een bedrag (niet 0, hooguit € 1 miljard).');
    }
    const a = await haalAccount(id);
    if (a.status === 'verwijderd') throw new SpelFout(409, 'verwijderd', 'Dit account is verwijderd.');
    const uit = await ctx.db.tx(c => boek(c, id, b.munt, b.bedrag, 'beheer',
      { herkomst: 'beheer', ref: 'beheer:' + req.account.id, detail: { door: req.account.id }, t: klok() }));
    await logBeheer(ctx.db, req, { actie: 'geld', reden: r, accountId: id, detail: { munt: b.munt, bedrag: b.bedrag, saldo: uit.saldo } });
    res.json({ account: id, munt: b.munt, bedrag: b.bedrag, saldo: uit.saldo });
  }));

  // Rang zetten: XP naar het begin van die rang (omhoog of omlaag), één grootboekregel in xp. Wat bij een rang hoort,
  // rekent het spel uit de XP; beloningen van tussenliggende rangen komen niet vanzelf.
  app.post('/api/beheer/speler/rang', gevoelig, doe(async (req, res) => {
    const b = alleenVelden(req.body, ['account', 'rang', 'reden']);
    const id = accountNr(b.account);
    const r = reden(b);
    if (!Number.isInteger(b.rang) || b.rang < 0 || b.rang >= RANG.RANGEN.length) {
      throw new SpelFout(400, 'ongeldig', `Kies een rang van 0 tot ${RANG.RANGEN.length - 1}.`);
    }
    const a = await haalAccount(id);
    if (a.status === 'verwijderd') throw new SpelFout(409, 'verwijderd', 'Dit account is verwijderd.');
    const doel = RANG.RANGEN[b.rang].xp;
    const uit = await ctx.db.tx(async c => {
      const t = (await rijen(c, 'SELECT xp, rang FROM tegoed WHERE account_id = ? FOR UPDATE', [id]))[0];
      if (!t) throw new SpelFout(404, 'geen_tegoed', 'Deze speler heeft nog geen tegoed.');
      const voor = { xp: getal(t.xp), rang: Number(t.rang) };
      if (RANG.stand(voor.xp).rang === b.rang) return { voor, xp: voor.xp, rang: b.rang, gelijk: true };
      const x = await boek(c, id, 'xp', doel - voor.xp, 'beheer',
        { herkomst: 'beheer', ref: 'beheer:' + req.account.id, detail: { door: req.account.id, rang: b.rang }, t: klok() });
      return { voor, xp: x.saldo, rang: b.rang };
    });
    if (!uit.gelijk) {
      await logBeheer(ctx.db, req, { actie: 'rang', reden: r, accountId: id,
        detail: { van: uit.voor.rang, naar: uit.rang, xpVoor: uit.voor.xp, xp: uit.xp } });
    }
    res.json({ account: id, rang: uit.rang, naam: RANG.RANGEN[uit.rang].naam, xp: uit.xp, veranderd: !uit.gelijk });
  }));

  // ------------------------------------------------------------------------------------------------ signalen
  app.get('/api/beheer/signalen', doe(async (req, res) => {
    const soort = typeof req.query.soort === 'string' && signalen.isSoort(req.query.soort) ? req.query.soort : null;
    res.json({ signalen: await signalen.open(ctx.db, { soort, limiet: 500 }), soorten: signalen.SOORTEN, gedrag: signalen.GEDRAG });
  }));

  app.post('/api/beheer/signalen/afhandelen', gevoelig, doe(async (req, res) => {
    const b = alleenVelden(req.body, ['id', 'reden']);
    const r = reden(b);
    if (!Number.isInteger(b.id) || b.id <= 0) throw new SpelFout(400, 'ongeldig', 'Kies een signaal.');
    const s = (await ctx.db.q('SELECT id, account_id, soort, aantal FROM signalen WHERE id = ?', [b.id]))[0];
    if (!s) throw new SpelFout(404, 'geen_signaal', 'Dit signaal bestaat niet.');
    await signalen.afhandelen(ctx.db, b.id);
    await logBeheer(ctx.db, req, { actie: 'signaal_af', reden: r, accountId: s.account_id == null ? null : Number(s.account_id),
      detail: { signaal: b.id, soort: s.soort, aantal: Number(s.aantal) } });
    res.json({ id: b.id, afgehandeld: true });
  }));

  // ------------------------------------------------------------------------------------------------ lidmaatschap
  app.get('/api/beheer/lidmaatschap', doe(async (req, res) => {
    const nu = new Date(klok());
    const leden = await ctx.db.q('SELECT tier, COUNT(*) AS n FROM accounts WHERE tier > 0 AND tier_tot > ? GROUP BY tier', [nu]);
    const r = await ctx.db.q(`SELECT p.id, p.account_id, a.straatnaam, p.tier, p.van, p.tot, p.bron, p.reden, p.ingetrokken_op, b.straatnaam AS door
      FROM lid_periode p JOIN accounts a ON a.id = p.account_id LEFT JOIN accounts b ON b.id = p.door ORDER BY p.id DESC LIMIT 200`);
    const per = { vip: 0, hr: 0 };
    for (const x of leden) per[lid.NAAM[Number(x.tier)]] = Number(x.n);
    res.json({
      leden: per,
      periodes: r.map(x => ({ id: Number(x.id), account: Number(x.account_id), straatnaam: x.straatnaam, tier: lid.NAAM[Number(x.tier)],
        van: ms(x.van), tot: ms(x.tot), bron: x.bron, reden: x.reden, door: x.door, ingetrokken: ms(x.ingetrokken_op),
        loopt: !x.ingetrokken_op && ms(x.van) <= nu.getTime() && ms(x.tot) > nu.getTime() })),
      maxDagen: lid.MAX_DAGEN, nu: nu.getTime(),
      // de lijn van het lidmaatschap (gedeeld/regels/lid.js): 1 / 1,2 / 1,4
      lijn: Object.assign({}, require('../../gedeeld/regels/lid').lijn),
      energie: Object.assign({}, require('../../gedeeld/regels/lid').energie)
    });
  }));

  // ------------------------------------------------------------------------------------------------ taken en fouten
  let takenLijst = null;
  app.get('/api/beheer/taken', doe(async (req, res) => {
    if (!takenLijst) {
      try { takenLijst = require('../taken/planner').laadTaken(undefined, !!config.test).map(t => ({ naam: t.naam, elkeMs: t.elkeMs })); }
      catch (e) { takenLijst = []; }
    }
    const kv = await ctx.db.q("SELECT k, v, bijgewerkt_op FROM server_kv WHERE k LIKE 'taak:%'");
    const per = new Map(kv.map(x => [x.k.slice(5), json1(x.v) || {}]));
    const nu = klok();
    const namen = [...new Set([...takenLijst.map(t => t.naam), ...per.keys()])].sort();
    const taken = namen.map(naam => {
      const t = takenLijst.find(x => x.naam === naam);
      const l = per.get(naam);
      const elkeMs = t ? t.elkeMs : null;
      return {
        naam, elkeMs, geladen: !!t,
        laatst: l && l.t ? l.t : null, ms: l && Number.isFinite(l.ms) ? l.ms : null, ok: l ? !!l.ok : null,
        fout: l ? l.fout || null : null, uit: l ? l.uit : null,
        laat: !!(l && l.t && elkeMs && nu - l.t > 3 * elkeMs)
      };
    });
    const fouten = await ctx.db.q('SELECT id, bron, bericht, plek, versie, aantal, eerst_op, laatst_op FROM fout_log ORDER BY laatst_op DESC LIMIT 100');
    res.json({
      taken, nu,
      fouten: fouten.map(f => ({ id: Number(f.id), bron: f.bron, bericht: f.bericht, plek: f.plek, versie: f.versie,
        aantal: Number(f.aantal), eerst: ms(f.eerst_op), laatst: ms(f.laatst_op) }))
    });
  }));

  // ------------------------------------------------------------------------------------------------ cijfers
  // Per uur optellen in SQL (de tijden staan in UTC) en daarna per speldag (05:00 Amsterdam) in JS: een uur valt
  // altijd in één speldag, want Amsterdam wijkt een heel aantal uren van UTC af.
  const uurNaarDag = u => TIJD.dag(Date.parse(String(u).replace(' ', 'T') + ':00:00Z'));
  app.get('/api/beheer/cijfers', doe(async (req, res) => {
    const dagen = Math.max(1, Math.min(60, parseInt(req.query.dagen, 10) || 14));
    const nu = klok();
    const van = new Date(TIJD.dagBegin(nu) - (dagen - 1) * DAG_MS);
    const cas = await ctx.db.q(`SELECT spel, DATE_FORMAT(t, '%Y-%m-%d %H') AS u, COUNT(*) AS n, SUM(inzet) AS inzet, SUM(uit) AS uit,
      SUM(soort <> 'gewoon') AS gratis, COUNT(DISTINCT account_id) AS spelers FROM casino_ronde WHERE status = 'klaar' AND t >= ? GROUP BY spel, u`, [van]);
    const casino = new Map();
    for (const x of cas) {
      const k = uurNaarDag(x.u) + '|' + x.spel;
      const c = casino.get(k) || { dag: uurNaarDag(x.u), spel: x.spel, rondes: 0, inzet: 0, uit: 0, gratis: 0 };
      c.rondes += Number(x.n); c.inzet += getal(x.inzet); c.uit += getal(x.uit); c.gratis += Number(x.gratis);
      casino.set(k, c);
    }
    const mk = await ctx.db.q(`SELECT fonds_id, kant, DATE_FORMAT(t, '%Y-%m-%d %H') AS u, COUNT(*) AS n,
      ROUND(SUM(aantal * prijs * 100)) AS waarde, SUM(kosten) AS kosten, COUNT(DISTINCT account_id) AS spelers
      FROM markt_handel WHERE t >= ? GROUP BY fonds_id, kant, u`, [van]);
    const markt = new Map();
    for (const x of mk) {
      const d = uurNaarDag(x.u);
      const m = markt.get(d) || { dag: d, handel: 0, koop: 0, verkoop: 0, kosten: 0 };
      m.handel += Number(x.n); m[x.kant] += getal(x.waarde); m.kosten += getal(x.kosten);
      markt.set(d, m);
    }
    const namen = Object.fromEntries(SPELLEN.map(s => [s.id, s.naam]));
    const rtp = Object.fromEntries(SPELLEN.map(s => [s.id, s.rtp]));
    res.json({
      dagen, van: van.getTime(),
      casino: [...casino.values()].sort((a, b) => b.dag.localeCompare(a.dag) || a.spel.localeCompare(b.spel))
        .map(c => Object.assign(c, { naam: namen[c.spel] || c.spel, rtpDoel: rtp[c.spel] || null })),
      markt: [...markt.values()].sort((a, b) => b.dag.localeCompare(a.dag))
    });
  }));

  // ------------------------------------------------------------------------------------------------ logboek
  app.get('/api/beheer/log', doe(async (req, res) => {
    const waar = [], p = [];
    if (typeof req.query.actie === 'string' && /^[a-z_]{1,40}$/.test(req.query.actie)) { waar.push('l.actie = ?'); p.push(req.query.actie); }
    if (req.query.account) { waar.push('l.account_id = ?'); p.push(accountNr(req.query.account)); }
    if (req.query.voor) { if (!/^\d{1,19}$/.test(req.query.voor)) throw new SpelFout(400, 'ongeldig', 'Ongeldige plek.'); waar.push('l.id < ?'); p.push(req.query.voor); }
    p.push(301);
    const r = await ctx.db.q(`SELECT l.id, l.t, l.door AS door_id, b.straatnaam AS door, l.account_id, a.straatnaam, l.actie, l.reden, l.detail
      FROM beheer_log l LEFT JOIN accounts b ON b.id = l.door LEFT JOIN accounts a ON a.id = l.account_id
      ${waar.length ? 'WHERE ' + waar.join(' AND ') : ''} ORDER BY l.id DESC LIMIT ?`, p);
    const acties = await ctx.db.q('SELECT DISTINCT actie FROM beheer_log ORDER BY actie');
    res.json({
      log: r.slice(0, 300).map(x => ({ id: Number(x.id), t: ms(x.t), doorId: Number(x.door_id), door: x.door,
        account: x.account_id == null ? null : Number(x.account_id), straatnaam: x.straatnaam, actie: x.actie, reden: x.reden, detail: json1(x.detail) })),
      meer: r.length > 300, acties: acties.map(a => a.actie)
    });
  }));
};

module.exports.vereisBeheer = vereisBeheer;
module.exports.vereisBevestigd = vereisBevestigd;
module.exports.logBeheer = logBeheer;
module.exports.TEKST = TEKST;
