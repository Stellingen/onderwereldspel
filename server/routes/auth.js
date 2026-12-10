'use strict';
// Inloggen (M0-06): registreren met vier velden, herstelcode, inloggen, uitloggen, herstellen met de herstelcode.
// Bronnen: 02 §8.1 tot §8.6, advies 02-techniek/03, 08-website/09, 08-teksten/15-account.md, FEITEN §4.
//
// Dit bestand laadt als eerste (volgorde 5) en zet daarom ook de middleware voor alle latere routes:
//   mw/veilig.js (kopteksten en CSP met nonce), mw/ip.js (req.owIp, req.owIpHash) en mw/csrf.js (alles behalve GET/HEAD).
//
// API (JSON, elke POST met X-OW: 1; fouten als {fout, code, veld, tekst}):
//   POST /api/registreer   {naam, ww, maand, jaar}    → 201 {naam, straatnaam, herstelcode, naar} + sessiecookie;
//                                                       met de beginstand (lib/beginstand.js) in dezelfde transactie
//   POST /api/inloggen     {naam, ww}                 → 200 {naam, straatnaam, naar} + sessiecookie
//   POST /api/uitloggen    {overal?}                  → 200 {ok}; trekt ook de verhaalsleutels in (D21)
//   GET  /api/ik                                      → 200 {naam, straatnaam, rol, tier, casino, apparaat_hier} of 401
//   POST /api/herstel      {naam, code, ww}           → 200 {naam, herstelcode}; alle sessies weg, oude code ongeldig
//   POST /api/herstelcode  {ww}  (ingelogd)           → 200 {herstelcode}; oude code ongeldig
// Nog niet (M5-03): naamcontrole terwijl je typt, formulierkaart en rekenklus, stille verlenging na 7 dagen,
// e-mailherstel, "Waar je bent ingelogd", posten zonder script.

const crypto = require('crypto');
const express = require('express');
const WW = require('../lib/wachtwoord');
const HERSTEL = require('../lib/herstel');
const S = require('../mw/sessie');
const REM = require('../mw/rem');
const { maakVeilig } = require('../mw/veilig');
const { maakIp } = require('../mw/ip');
const { maakCsrf } = require('../mw/csrf');
const { claim, apparaatId } = require('../mw/apparaat');
const { maakBeginstand } = require('../lib/beginstand');

const NAAM = { min: 3, max: 20 };
const VOORWAARDEN_VERSIE = 1;
const LFT_MS = 24 * 36e5;

// alle spelersteksten van dit pakket (08-teksten/15-account.md); M5-01 verhuist ze naar gedeeld/site/teksten/
const TEKST = {
  naam_leeg: 'Vul een gebruikersnaam in.',
  naam_kort: `Te kort: minstens ${NAAM.min} tekens.`,
  naam_lang: `Te lang: hooguit ${NAAM.max} tekens.`,
  naam_teken: 'Alleen letters, cijfers en _ mogen. Spaties ook niet.',
  naam_verboden: 'Deze naam kun je niet kiezen. Probeer een andere.',
  naam_bezet: 'Deze naam is al van iemand anders. Kies een van deze, of verzin zelf iets:',
  ww_leeg: 'Vul een wachtwoord in.',
  ww_kort: n => `Je wachtwoord moet minstens ${WW.LENGTE.min} tekens hebben. Nog ${n} te gaan.`,
  ww_lang: `Je wachtwoord mag hooguit ${WW.LENGTE.max} tekens hebben.`,
  ww_naam: 'Je wachtwoord mag je gebruikersnaam niet bevatten.',
  ww_zwak: 'Dit wachtwoord gebruiken heel veel mensen, dus het is makkelijk te raden. Kies een ander, bijvoorbeeld een zin van een paar woorden.',
  maand_leeg: 'Kies je geboortemaand.',
  jaar_leeg: 'Vul je geboortejaar in.',
  jaar_vorm: 'Vul het jaar in met vier cijfers.',
  jaar_vreemd: 'Controleer het jaar. Dit kan niet kloppen.',
  te_jong_titel: 'Nog even geduld',
  te_jong: 'Onderwereld is voor spelers vanaf 16 jaar. Je kunt nog geen account maken.',
  bot: 'We konden je account niet aanmaken. Laad de pagina opnieuw en probeer het nog eens.',
  log_naam_leeg: 'Vul je gebruikersnaam in.',
  log_ww_leeg: 'Vul je wachtwoord in.',
  inlog_fout: 'Deze combinatie van naam en wachtwoord kennen we niet. Let op hoofdletters.',
  verbannen: reden => `Dit account is gesloten. Reden: ${reden || 'niet opgegeven'}. Denk je dat dit niet klopt? Neem contact op.`,
  code_leeg: 'Vul je herstelcode in.',
  code_fout: 'Deze combinatie van naam en herstelcode kennen we niet. Controleer de code. Streepjes en spaties maken niet uit.',
  ww_fout: 'Dit wachtwoord klopt niet.',
  ongeldig: 'Het verzoek klopt niet.',
  druk: 'Even druk. Probeer het zo opnieuw.'
};

const fout = (res, status, veld, code, extra) => {
  const t = typeof TEKST[code] === 'function' ? TEKST[code](extra && extra.n) : TEKST[code];
  return res.status(status).json(Object.assign({ fout: t, code, veld, tekst: t }, extra && extra.json));
};

// ---------------------------------------------------------------- namen

const CIJFER_LETTER = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's' };
const VERBODEN_DEEL = ['beheer', 'admin', 'moderator', 'onderwereld', 'systeem'];
const VERBODEN_HEEL = ['hulp', 'politie', 'support'];

function naamVorm(naam) {
  if (typeof naam !== 'string' || !naam.trim()) return 'naam_leeg';
  const n = naam.trim();
  if (/[^A-Za-z0-9_]/.test(n)) return 'naam_teken';
  if (n.length < NAAM.min) return 'naam_kort';
  if (n.length > NAAM.max) return 'naam_lang';
  return null;
}

function naamVerboden(naam) {
  const k = naam.toLowerCase().replace(/[0134578]/g, c => CIJFER_LETTER[c]).replace(/_/g, '');
  return VERBODEN_DEEL.some(v => k.includes(v)) || VERBODEN_HEEL.includes(k);
}

// sleutel van de straatnaam (06 §5.5): kleine letters, accenten weg, cijferwissels, alleen a-z0-9
function straatSleutel(s) {
  return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[0134578@$]/g, c => CIJFER_LETTER[c]).replace(/[^a-z0-9]/g, '').slice(0, 24);
}

// straatnaam bij registreren: gelijk aan de gebruikersnaam waar dat kan (D105); _ wordt een spatie, hooguit 16 tekens,
// begint met een letter. Lukt dat niet of is de sleutel bezet, dan cijfers erachter.
function straatnaamKandidaten(naam) {
  let basis = naam.replace(/_+/g, ' ').trim().replace(/\s+/g, ' ').slice(0, 16).trim();
  if (!/^[A-Za-z]/.test(basis) || straatSleutel(basis).length < 3) basis = ('Speler ' + basis.replace(/^[^A-Za-z]+/, '')).slice(0, 16).trim();
  const uit = [basis];
  for (let i = 0; i < 6; i++) {
    const getal = String(crypto.randomInt(10, i < 3 ? 100 : 10000));
    uit.push(basis.slice(0, 16 - getal.length).trim() + getal);
  }
  return uit;
}

async function voorstellen(db, naam) {
  const basis = naam.slice(0, NAAM.max - 4);
  const kandidaten = [];
  for (let i = 0; i < 4; i++) kandidaten.push(basis.slice(0, NAAM.max - 2) + String(crypto.randomInt(10, 100)));
  for (const net of ['_020', '_010', '_030']) kandidaten.push(basis + net);
  const uniek = [...new Set(kandidaten)].filter(k => !naamVorm(k) && !naamVerboden(k));
  const bezet = new Set((await db.q('SELECT naam_klein FROM accounts WHERE naam_klein IN (?)', [uniek.map(k => k.toLowerCase())])).map(r => r.naam_klein));
  return uniek.filter(k => !bezet.has(k.toLowerCase())).slice(0, 3);
}

// ---------------------------------------------------------------- leeftijd en het cookie ow_lft
function geborenUit(maand, jaar, nu = new Date()) {
  const m = typeof maand === 'string' && /^\d{1,2}$/.test(maand) ? +maand : maand;
  if (!Number.isInteger(m) || m < 1 || m > 12) return { veld: 'maand', code: 'maand_leeg' };
  const js = jaar === undefined || jaar === null ? '' : String(jaar).trim();
  if (!js) return { veld: 'jaar', code: 'jaar_leeg' };
  if (!/^\d{4}$/.test(js)) return { veld: 'jaar', code: 'jaar_vorm' };
  const j = +js;
  if (j < 1900 || j > nu.getUTCFullYear() || S.magVanaf(new Date(Date.UTC(j, m - 1, 1)), 100, nu)) return { veld: 'jaar', code: 'jaar_vreemd' };
  return { geboren: new Date(Date.UTC(j, m - 1, 1)), tekst: `${js}-${String(m).padStart(2, '0')}-01` };
}

function lftWaarde(geheim, tot) {
  const h = crypto.createHmac('sha256', geheim).update('lft:' + tot).digest('base64url').slice(0, 32);
  return `${tot}.${h}`;
}
function lftGeldig(req, geheim, nu = Date.now()) {
  const v = S.leesCookies(req).ow_lft;
  const m = v && /^(\d{13})\.([A-Za-z0-9_-]{32})$/.exec(v);
  if (!m || +m[1] < nu) return false;
  const goed = Buffer.from(lftWaarde(geheim, m[1]));
  const kreeg = Buffer.from(v);
  return goed.length === kreeg.length && crypto.timingSafeEqual(goed, kreeg);
}

// ---------------------------------------------------------------- route
module.exports = function auth(app, ctx) {
  const { config, log } = ctx;
  const geheim = config.geheimen.OW_GEHEIM;

  // middleware voor alles wat hierna komt
  app.use(maakVeilig(ctx));
  app.use(maakIp(ctx));
  app.use(maakCsrf(config));

  const json = express.json({ limit: '16kb', type: 'application/json', strict: true });
  const metDb = (req, res, next) => (ctx.db ? next() : res.status(503).json({ fout: TEKST.druk, code: 'druk' }));
  const velden = toegestaan => (req, res, next) => {
    const b = req.body;
    if (!b || typeof b !== 'object' || Array.isArray(b) || Object.keys(b).some(k => !toegestaan.includes(k))) {
      return res.status(400).json({ fout: TEKST.ongeldig, code: 'ongeldig' });
    }
    next();
  };
  const asyncR = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

  // rem op registreren (FEITEN §4, D32): 10 per uur per IP (/64), 200 per uur voor de site; in de tests ×100
  const schaal = config.test ? 100 : 1;
  const regIp = REM.maakTeller({ max: 10 * schaal, ms: 36e5 });
  const regSite = REM.maakTeller({ max: 200 * schaal, ms: 36e5 });
  const regRem = REM.remMiddleware([regIp, regSite], (req, t) => (t === regIp ? req.owIp : 'site'));

  // ------------------------------------------------ registreren
  app.post('/api/registreer', metDb, json, velden(['naam', 'ww', 'maand', 'jaar', 'url']), regRem, asyncR(async (req, res) => {
    const b = req.body;
    if (b.url) return fout(res, 400, null, 'bot');                                    // honingpot
    if (lftGeldig(req, geheim)) {
      return res.status(403).json({ fout: TEKST.te_jong, code: 'te_jong', veld: 'geboren', titel: TEKST.te_jong_titel, tekst: TEKST.te_jong });
    }
    const nf = naamVorm(b.naam);
    if (nf) return fout(res, 400, 'naam', nf);
    const naam = b.naam.trim();
    const wf = WW.vorm(b.ww);
    if (wf) return fout(res, 400, 'ww', wf.code, { n: wf.n });
    const g = geborenUit(b.maand, b.jaar);
    if (g.code) return fout(res, 400, g.veld, g.code);
    if (!S.magVanaf(g.geboren, 16)) {
      // niets in de database; alleen het cookie zodat een nieuwe poging hetzelfde geeft (08-website/09 R3)
      const tot = Date.now() + LFT_MS;
      res.cookie('ow_lft', lftWaarde(geheim, tot), { httpOnly: true, secure: config.productie, sameSite: 'lax', path: '/', maxAge: LFT_MS });
      return res.status(403).json({ fout: TEKST.te_jong, code: 'te_jong', veld: 'geboren', titel: TEKST.te_jong_titel, tekst: TEKST.te_jong });
    }
    if (naamVerboden(naam)) return fout(res, 400, 'naam', 'naam_verboden');
    const klein = naam.toLowerCase();
    const bezet = async () => fout(res, 409, 'naam', 'naam_bezet', { json: { voorstel: await voorstellen(ctx.db, naam) } });
    if ((await ctx.db.q('SELECT 1 FROM accounts WHERE naam_klein = ?', [klein])).length) return bezet();
    const wr = WW.controleer(b.ww, naam);
    if (wr) return fout(res, 400, 'ww', wr.code, { n: wr.n });

    const wwHash = await WW.maakHash(b.ww);
    const code = HERSTEL.maakCode();
    const herstelHash = HERSTEL.hash(code, geheim);
    let gemaakt = null;
    for (const straatnaam of straatnaamKandidaten(naam)) {
      try {
        gemaakt = await ctx.db.tx(async c => {
          const [r] = await c.query(
            `INSERT INTO accounts (naam, naam_klein, straatnaam, straatnaam_sleutel, ww_hash, herstel_hash, geboren, voorwaarden_versie, gezien_op)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [naam, klein, straatnaam, straatSleutel(straatnaam), wwHash, herstelHash, g.tekst, VOORWAARDEN_VERSIE, new Date()]);
          // tegoed met startgeld (grootboek), bron, justitie en spelstand: in deze transactie, dus alles of niets
          await maakBeginstand(c, r.insertId);
          const s = await S.maakSessie(ctx.db, { accountId: r.insertId, soort: 'spel', req, verbinding: c });
          await c.query('UPDATE accounts SET apparaat = ? WHERE id = ?', [apparaatId(s), r.insertId]);
          return { id: r.insertId, straatnaam, sessie: s };
        });
        break;
      } catch (e) {
        if (e.errno === 1062 && /u_straatnaam/.test(e.message)) continue;
        if (e.errno === 1062) return bezet();
        throw e;
      }
    }
    if (!gemaakt) return fout(res, 409, 'naam', 'naam_bezet', { json: { voorstel: await voorstellen(ctx.db, naam) } });
    S.zetCookie(res, 'spel', gemaakt.sessie.token, config);
    log.info('account gemaakt', { account: gemaakt.id });
    res.status(201).json({ naam, straatnaam: gemaakt.straatnaam, herstelcode: code, naar: '/game' });
  }));

  // ------------------------------------------------ inloggen
  app.post('/api/inloggen', metDb, json, velden(['naam', 'ww']), asyncR(async (req, res) => {
    const b = req.body;
    if (typeof b.naam !== 'string' || !b.naam.trim()) return res.status(400).json({ fout: TEKST.log_naam_leeg, code: 'naam_leeg', veld: 'naam', tekst: TEKST.log_naam_leeg });
    if (typeof b.ww !== 'string' || !b.ww) return res.status(400).json({ fout: TEKST.log_ww_leeg, code: 'ww_leeg', veld: 'ww', tekst: TEKST.log_ww_leeg });
    if (b.ww.length > 256) return fout(res, 401, 'ww', 'inlog_fout');
    const klein = b.naam.trim().toLowerCase().slice(0, 32);
    const sleutels = REM.inlogSleutels('', klein, req.owIpHash);
    const wacht = await REM.inlogControleer(ctx.db, sleutels);
    if (wacht) return REM.stuurRem(res, wacht, 'ww');

    const rijen = await ctx.db.q('SELECT id, naam, straatnaam, ww_hash, status, ban_reden FROM accounts WHERE naam_klein = ?', [klein]);
    const a = rijen[0];
    const uit = a && a.status !== 'verwijderd' ? await WW.klopt(b.ww, a.ww_hash) : await WW.nepControle(b.ww);
    if (!uit.ok) {
      await REM.inlogFout(ctx.db, sleutels);
      return fout(res, 401, 'ww', 'inlog_fout');
    }
    await REM.inlogGoed(ctx.db, sleutels);
    if (uit.opnieuw) await ctx.db.q('UPDATE accounts SET ww_hash = ? WHERE id = ?', [await WW.maakHash(b.ww), a.id]);
    if (a.status === 'verbannen') {
      const t = TEKST.verbannen(a.ban_reden);
      return res.status(403).json({ fout: t, code: 'verbannen', veld: null, tekst: t });
    }
    // een oude sessie in deze browser vervalt; de nieuwe krijgt een nieuw token
    const oud = S.leesCookieToken(req, 'spel', config);
    if (oud) await S.trekIn(ctx.db, oud);
    const s = await S.maakSessie(ctx.db, { accountId: a.id, soort: 'spel', req });
    req.sessie = s; req.account = { id: a.id };
    await claim(ctx.db, req);
    await ctx.db.q('UPDATE accounts SET gezien_op = ? WHERE id = ?', [new Date(), a.id]);
    S.zetCookie(res, 'spel', s.token, config);
    res.json({ naam: a.naam, straatnaam: a.straatnaam, naar: '/game' });
  }));

  // ------------------------------------------------ uitloggen
  app.post('/api/uitloggen', metDb, json, velden(['overal']), asyncR(async (req, res) => {
    const token = S.leesCookieToken(req, 'spel', config);
    const gevonden = token ? await S.zoekSessie(ctx.db, token, 'spel') : null;
    if (gevonden) {
      if (req.body.overal === true) await S.trekAllesIn(ctx.db, gevonden.account.id, { soorten: ['spel', 'verhaal'] });
      else {
        await S.trekIn(ctx.db, token);
        await S.trekAllesIn(ctx.db, gevonden.account.id, { soorten: ['verhaal'] });          // D21: verhaalsleutels mee
      }
    }
    S.wisCookie(res, 'spel', config);
    res.set('Clear-Site-Data', '"cookies"');                                                // nooit "storage" (D21)
    res.json({ ok: true });
  }));

  // ------------------------------------------------ wie ben ik
  app.get('/api/ik', metDb, S.sessie(ctx, { soort: 'spel' }), (req, res) => {
    const a = req.account;
    res.json({
      naam: a.naam, straatnaam: a.straatnaam, rol: a.rol, tier: a.tier,
      casino: S.magVanaf(a.geboren, 18), apparaat_hier: a.apparaat === apparaatId(req.sessie)
    });
  });

  // ------------------------------------------------ herstellen met de herstelcode
  app.post('/api/herstel', metDb, json, velden(['naam', 'code', 'ww']), asyncR(async (req, res) => {
    const b = req.body;
    if (typeof b.naam !== 'string' || !b.naam.trim()) return res.status(400).json({ fout: TEKST.log_naam_leeg, code: 'naam_leeg', veld: 'naam', tekst: TEKST.log_naam_leeg });
    if (typeof b.code !== 'string' || !b.code.trim()) return fout(res, 400, 'code', 'code_leeg');
    const wf = WW.vorm(b.ww);
    if (wf) return fout(res, 400, 'ww', wf.code, { n: wf.n });
    const klein = b.naam.trim().toLowerCase().slice(0, 32);
    const sleutels = REM.inlogSleutels('h', klein, req.owIpHash);
    const wacht = await REM.inlogControleer(ctx.db, sleutels);
    if (wacht) return REM.stuurRem(res, wacht, 'code');

    const a = (await ctx.db.q("SELECT id, naam, herstel_hash FROM accounts WHERE naam_klein = ? AND status <> 'verwijderd'", [klein]))[0];
    if (!HERSTEL.klopt(b.code, a ? a.herstel_hash : null, geheim)) {
      await REM.inlogFout(ctx.db, sleutels);
      return fout(res, 401, 'code', 'code_fout');
    }
    const wr = WW.controleer(b.ww, a.naam);
    if (wr) return fout(res, 400, 'ww', wr.code, { n: wr.n });
    const nieuw = HERSTEL.maakCode();
    const wwHash = await WW.maakHash(b.ww);
    await ctx.db.tx(async c => {
      // alleen als de code intussen niet al gebruikt is (twee verzoeken tegelijk)
      const [r] = await c.query('UPDATE accounts SET ww_hash = ?, herstel_hash = ? WHERE id = ? AND herstel_hash = ?',
        [wwHash, HERSTEL.hash(nieuw, geheim), a.id, a.herstel_hash]);
      if (!r.affectedRows) throw Object.assign(new Error('code al gebruikt'), { codeGebruikt: true });
      await S.trekAllesIn(ctx.db, a.id, { verbinding: c });
    }).then(async () => {
      await REM.inlogGoed(ctx.db, sleutels);
      log.info('wachtwoord hersteld met herstelcode', { account: a.id });
      res.json({ naam: a.naam, herstelcode: nieuw });
    }, e => {
      if (e.codeGebruikt) return fout(res, 401, 'code', 'code_fout');
      throw e;
    });
  }));

  // ------------------------------------------------ nieuwe herstelcode (ingelogd, met wachtwoord)
  app.post('/api/herstelcode', metDb, json, velden(['ww']), S.sessie(ctx, { soort: 'spel' }), asyncR(async (req, res) => {
    const sleutels = REM.inlogSleutels('c', String(req.account.id), req.owIpHash);
    const wacht = await REM.inlogControleer(ctx.db, sleutels);
    if (wacht) return REM.stuurRem(res, wacht, 'ww');
    const a = (await ctx.db.q('SELECT ww_hash FROM accounts WHERE id = ?', [req.account.id]))[0];
    const uit = typeof req.body.ww === 'string' && req.body.ww.length <= 256 ? await WW.klopt(req.body.ww, a.ww_hash) : { ok: false };
    if (!uit.ok) {
      await REM.inlogFout(ctx.db, sleutels);
      return fout(res, 401, 'ww', 'ww_fout');
    }
    const nieuw = HERSTEL.maakCode();
    await ctx.db.q('UPDATE accounts SET herstel_hash = ? WHERE id = ?', [HERSTEL.hash(nieuw, geheim), req.account.id]);
    res.json({ herstelcode: nieuw });
  }));
};

module.exports.volgorde = 5;
module.exports.TEKST = TEKST;
module.exports.naamVorm = naamVorm;
module.exports.naamVerboden = naamVerboden;
module.exports.straatSleutel = straatSleutel;
module.exports.straatnaamKandidaten = straatnaamKandidaten;
module.exports.geborenUit = geborenUit;
