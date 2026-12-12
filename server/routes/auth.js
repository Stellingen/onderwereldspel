'use strict';
// Account en inloggen (M0-06, overgenomen en afgemaakt door M5-03). Bronnen: 02 §8.1 tot §8.6, ontwerp 08 §8,
// advies 02-techniek/03, 08-website/09, 08-teksten/15-account.md, FEITEN §4.
//
// Dit bestand laadt als eerste (volgorde 5) en zet daarom ook de middleware voor alle latere routes:
//   mw/veilig.js (kopteksten en CSP met nonce), mw/ip.js (req.owIp, req.owIpHash) en mw/csrf.js (alles behalve GET/HEAD).
// Het zet ook ctx.mail (lib/mail, M5-05): elke route die mailt, gebruikt ctx.mail.stuur(soort, adres, waarden).
//
// API (JSON, elke POST met X-OW: 1; fouten als {fout, code, veld, tekst}):
//   POST /api/registreer   {naam, ww, maand, jaar}    → 201 {naam, straatnaam, herstelcode, naar} + sessiecookie;
//                                                       met de beginstand (lib/beginstand.js) in dezelfde transactie
//   POST /api/inloggen     {naam, ww, houden?}        → 200 {naam, straatnaam, naar} + sessiecookie;
//                                                       verwijderd account met juist wachtwoord: 403 {code:'verwijderd', houden}
//   POST /api/uitloggen    {overal?}                  → 200 {ok}; trekt ook de verhaalsleutels in (D21)
//   GET  /api/ik                                      → 200 {naam, straatnaam, rol, tier, casino, apparaat_hier} of 401
//   GET  /api/naam-vrij?naam=                         → {vrij} of {vrij:false, code, tekst, voorstel}
//   GET  /api/naam-verzin                             → {naam} een vrije naam (knop "Verzin er een")
//   POST /api/herstel      {naam, code, ww}           → 200 {naam, herstelcode}; alle sessies weg, oude code ongeldig
//   POST /api/herstelcode  {ww}  (ingelogd)           → 200 {herstelcode}; oude code ongeldig
//
// Pagina’s (HTML van de server met het site-sjabloon, noindex; ook zonder JavaScript, ontwerp 08 §8). Een formulier post
// als gewoon formulier naar hetzelfde adres; mw/csrf.js laat die paden toe met verplichte Sec-Fetch-Site of Origin
// (csrf.formulier), zonder X-OW. Fouten komen terug in dezelfde pagina, bij het veld.
//   /registreren, /inloggen, /uitloggen (POST), /wachtwoord-vergeten (herstelcode of mail), /wachtwoord-herstellen (link),
//   /gebruikersnaam-vergeten, /account (+ /account/verwijderen, /account/gegevens.json), /herroepen, /e-mail-bevestigen,
//   POST /herstelcode.txt (download van de herstelcode zonder script).
// Het cookie ow_in=1 (FEITEN §12, geen inhoud) zegt de site dat er iemand ingelogd is; site.js vraagt dan /api/ik.
//
// Nog niet: rekenklus achter REG_POW, stille verlenging van de sessie na 7 dagen, het telefoonvenster (<dialog>) van het
// klikspel. Aankoop herroepen zelf (bedrag, terugbetalen, mail 10) is van M5-06; /herroepen legt het verzoek vast.

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');
const opdracht = require('../lib/opdracht');
const WW = require('../lib/wachtwoord');
const HERSTEL = require('../lib/herstel');
const S = require('../mw/sessie');
const REM = require('../mw/rem');
const CSRF = require('../mw/csrf');
const { maakVeilig } = require('../mw/veilig');
const { maakIp } = require('../mw/ip');
const { claim, apparaatId } = require('../mw/apparaat');
const { maakBeginstand } = require('../lib/beginstand');
const { maakMail, geldigAdres } = require('../lib/mail');
const F = require('../../gedeeld/site/feiten');

const NAAM = { min: 3, max: 20 };
const VOORWAARDEN_VERSIE = 1;
const LFT_MS = 24 * 36e5;
const DAG = 864e5;
const HERSTEL_LINK_MS = 30 * 60e3;          // 08 §8: link 30 minuten, eenmalig
const BEVESTIG_LINK_MS = 24 * 36e5;         // 24 uur
const GELIJKE_TIJD_MS = 600;                // antwoord bij herstel per mail altijd even snel (08 §8)
const KAART = { min: 3e3, max: DAG };       // formulierkaart: minstens 3 s, hooguit 24 uur oud

// alle meldingen voor de speler (08-teksten/15-account.md, 08-lidmaatschap.md); één bron voor API en pagina’s
const TEKST = {
  naam_leeg: 'Vul een gebruikersnaam in.',
  naam_kort: `Te kort: minstens ${NAAM.min} tekens.`,
  naam_lang: `Te lang: hooguit ${NAAM.max} tekens.`,
  naam_teken: 'Alleen letters, cijfers en _ mogen. Spaties ook niet.',
  naam_verboden: 'Deze naam kun je niet kiezen. Probeer een andere.',
  naam_bezet: 'Deze naam is al van iemand anders. Kies een van deze, of verzin zelf iets:',
  naam_vrij: 'Deze naam is nog vrij.',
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
  inlog_hulp: 'Lukt het niet? Kijk of Caps Lock aanstaat, of [kies een nieuw wachtwoord met je herstelcode](/wachtwoord-vergeten).',
  verbannen: reden => `Dit account is gesloten. Reden: ${reden || 'niet opgegeven'}. Denk je dat dit niet klopt? Neem contact op.`,
  verwijderd: datum => `Je account wordt op ${datum} verwijderd. Wil je het toch houden?`,
  code_leeg: 'Vul je herstelcode in.',
  code_fout: 'Deze combinatie van naam en herstelcode kennen we niet. Controleer de code. Streepjes en spaties maken niet uit.',
  ww_fout: 'Dit wachtwoord klopt niet.',
  bevestig_fout: 'Dit wachtwoord of deze herstelcode klopt niet.',
  link_weg: 'Deze link is verlopen of al gebruikt.',
  mail_leeg: 'Vul je e-mailadres in.',
  mail_vorm: 'Dit is geen e-mailadres. Controleer het nog eens.',
  wie_leeg: 'Vul je gebruikersnaam of je e-mailadres in.',
  bewijs_leeg: 'Vul het bewijsnummer uit je mail in.',
  herroep_fout: 'We vinden geen aankoop bij deze gegevens. Controleer het bewijsnummer in je mail. Lukt het niet, [stuur ons een bericht](/contact?onderwerp=betaling).',
  gegevens_rem: 'Je kunt drie keer per dag je gegevens downloaden. Morgen kan het weer.',
  ongeldig: 'Het verzoek klopt niet.',
  druk: 'Even druk. Probeer het zo opnieuw.',
  rem: s => REM.remTekst(s)
};

const tekstVan = (code, n) => (typeof TEKST[code] === 'function' ? TEKST[code](n) : TEKST[code]);
const fout = (res, status, veld, code, extra) => {
  const t = tekstVan(code, extra && extra.n);
  return res.status(status).json(Object.assign({ fout: t, code, veld, tekst: t }, extra && extra.json));
};
// een uitkomst van de gedeelde logica: {status, veld, code, tekst, ...}
const mis = (status, veld, code, extra) => Object.assign({ status, veld, code, tekst: tekstVan(code, extra && extra.n) }, extra && extra.json);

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

async function vrijeNamen(db, kandidaten) {
  const uniek = [...new Set(kandidaten)].filter(k => !naamVorm(k) && !naamVerboden(k));
  if (!uniek.length) return [];
  const bezet = new Set((await db.q('SELECT naam_klein FROM accounts WHERE naam_klein IN (?)', [uniek.map(k => k.toLowerCase())])).map(r => r.naam_klein));
  return uniek.filter(k => !bezet.has(k.toLowerCase()));
}

async function voorstellen(db, naam) {
  const basis = naam.slice(0, NAAM.max - 4);
  const kandidaten = [];
  for (let i = 0; i < 4; i++) kandidaten.push(basis.slice(0, NAAM.max - 2) + String(crypto.randomInt(10, 100)));
  for (const net of ['_020', '_010', '_030']) kandidaten.push(basis + net);
  return (await vrijeNamen(db, kandidaten)).slice(0, 3);
}

// "Verzin er een": twee woorden uit de stad, met een getal als dat moet
const VERZIN_A = ['Stille', 'Snelle', 'Gladde', 'Koele', 'Natte', 'Late', 'Rappe', 'Slimme', 'Donkere', 'Brutale', 'Kale', 'Zware'];
const VERZIN_B = ['Vos', 'Kraai', 'Rat', 'Brug', 'Steeg', 'Kade', 'Haven', 'Sluis', 'Gracht', 'Kat', 'Meeuw', 'Reiger'];
async function verzinNaam(db) {
  const kies = a => a[crypto.randomInt(a.length)];
  const k = [];
  for (let i = 0; i < 6; i++) k.push(`${kies(VERZIN_A)}${kies(VERZIN_B)}`, `${kies(VERZIN_A)}${kies(VERZIN_B)}${crypto.randomInt(10, 100)}`);
  const vrij = await vrijeNamen(db, k);
  return vrij[0] || `Speler${crypto.randomInt(1000, 100000)}`;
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

// ---------------------------------------------------------------- kleine hulpjes

// getekende waarde met een tijd erin: formulierkaart en "account houden"
function teken(geheim, soort, inhoud, t = Date.now()) {
  const h = crypto.createHmac('sha256', geheim).update(`${soort}:${t}:${inhoud}`).digest('base64url').slice(0, 27);
  return `${t}.${h}`;
}
function tekenOuderdom(geheim, soort, inhoud, waarde, nu = Date.now()) {
  const m = typeof waarde === 'string' && /^(\d{13})\.([A-Za-z0-9_-]{27})$/.exec(waarde);
  if (!m) return null;
  const goed = Buffer.from(teken(geheim, soort, inhoud, +m[1]));
  const kreeg = Buffer.from(waarde);
  if (goed.length !== kreeg.length || !crypto.timingSafeEqual(goed, kreeg)) return null;
  return nu - +m[1];
}

const sha = s => crypto.createHash('sha256').update(String(s)).digest();
const ZONE = 'Europe/Amsterdam';
const datumTekst = d => new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: ZONE }).format(d);
const tijdTekst = d => new Intl.DateTimeFormat('nl-NL', { hour: '2-digit', minute: '2-digit', timeZone: ZONE }).format(d);
const dagSleutel = d => new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }).format(d);
function wanneerTekst(d, nu = new Date()) {
  const dagen = Math.round((Date.parse(dagSleutel(nu)) - Date.parse(dagSleutel(d))) / DAG);
  if (dagen <= 0) return `vandaag om ${tijdTekst(d)}`;
  if (dagen === 1) return `gisteren om ${tijdTekst(d)}`;
  if (dagen < 14) return `${dagen} dagen geleden`;
  return `op ${datumTekst(d)}`;
}
// alleen een pad op deze site; anders het spel
function veiligTerug(t, standaard = '/game') {
  return typeof t === 'string' && /^\/(?![/\\])[^\s]*$/.test(t) && t.length < 200 ? t : standaard;
}
const slaap = ms => new Promise(r => setTimeout(r, ms));

const VIEW = path.join(__dirname, '..', '..', 'public', 'site');
const laadView = naam => { const p = path.join(VIEW, naam); return fs.existsSync(p) ? require(p) : null; };

// ---------------------------------------------------------------- route
module.exports = function auth(app, ctx) {
  const { config, log } = ctx;
  const geheim = config.geheimen.OW_GEHEIM;

  // middleware voor alles wat hierna komt
  app.use(maakVeilig(ctx));
  app.use(maakIp(ctx));
  app.use(CSRF.maakCsrf(config));

  // Rem op de hele API (02 §8.4 "Overige API: 300 per minuut per account"): per spelsessie (het cookie; bij twee sessies
  // telt elke apart, daarom ook ruim per adres: een school achter één adres moet kunnen spelen). Webhooks van de betaaldienst
  // en het casino (eigen remmen) niet. In de tests × 100.
  // (misbruikronde 12 dec: er was geen algemene rem, alleen losse op inloggen, registreren, codes, markt en contact)
  const apiSessie = REM.maakTeller({ max: 300 * (config.test ? 100 : 1), ms: 60e3 });
  const apiAdres = REM.maakTeller({ max: 3000 * (config.test ? 100 : 1), ms: 60e3 });
  app.use('/api/', (req, res, next) => {
    // het casino heeft zijn eigen, strengere remmen per seconde (routes/casino.js: ronde 4 per s, actie 10 per s)
    if (req.path.startsWith('/betaal/webhook/') || req.path.startsWith('/casino/')) return next();
    const token = S.leesCookieToken(req, 'spel', config);
    const a = token ? apiSessie.raak(crypto.createHash('sha256').update(String(token)).digest('base64url')) : { ok: true, wacht: 0 };
    const b = apiAdres.raak(String(req.owIp || (req.socket && req.socket.remoteAddress) || '?'));
    if (a.ok && b.ok) return next();
    const wacht = Math.max(a.wacht, b.wacht);
    res.set('Retry-After', String(wacht));
    res.status(429).json({ fout: 'Rustig aan. Probeer het zo opnieuw.', code: 'rem', tekst: 'Rustig aan. Probeer het zo opnieuw.', wacht });
  });

  // mail voor alle pakketten (M5-05)
  if (!ctx.mail) ctx.mail = maakMail({ config, log });

  const json = express.json({ limit: '16kb', type: 'application/json', strict: true });
  const form = express.urlencoded({ extended: false, limit: '16kb', parameterLimit: 20 });
  const metDb = (req, res, next) => (ctx.db ? next() : res.status(503).json({ fout: TEKST.druk, code: 'druk' }));
  const velden = toegestaan => (req, res, next) => {
    const b = req.body;
    if (!b || typeof b !== 'object' || Array.isArray(b) || Object.keys(b).some(k => !toegestaan.includes(k))) {
      return res.status(400).json({ fout: TEKST.ongeldig, code: 'ongeldig' });
    }
    next();
  };
  const asyncR = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
  const str = v => (typeof v === 'string' ? v : '');

  // rem op registreren (FEITEN §4, D32): 10 per uur per IP (/64), 200 per uur voor de site; in de tests ×100
  const schaal = config.test ? 100 : 1;
  const regIp = REM.maakTeller({ max: 10 * schaal, ms: 36e5 });
  const regSite = REM.maakTeller({ max: 200 * schaal, ms: 36e5 });
  const regRem = REM.remMiddleware([regIp, regSite], (req, t) => (t === regIp ? req.owIp : 'site'));
  const regWacht = req => Math.max(...[regIp.raak(req.owIp), regSite.raak('site')].map(r => r.wacht));
  // rem op mail sturen (herstel en naam vergeten) en op de naamcontrole; per IP, in het geheugen
  const mailRem = REM.maakTeller({ max: 5 * schaal, ms: 15 * 60e3 });
  const naamRem = REM.maakTeller({ max: 60 * schaal, ms: 60e3 });
  const gegevensRem = REM.maakTeller({ max: 3, ms: DAG });
  const herroepRem = REM.maakTeller({ max: 5 * schaal, ms: 15 * 60e3 });
  const kaartMin = config.test ? 0 : KAART.min;

  async function mailNaar(accountId, soort, waarden) {
    const a = (await ctx.db.q('SELECT naam, email, email_ok_op FROM accounts WHERE id = ?', [accountId]))[0];
    if (!a || !a.email || !a.email_ok_op) return { ok: false };
    return ctx.mail.stuur(soort, a.email, Object.assign({ naam: a.naam }, waarden));
  }

  function zetIngelogd(res, token) {
    S.zetCookie(res, 'spel', token, config);
    res.cookie('ow_in', '1', { httpOnly: false, secure: !!config.productie, sameSite: 'lax', path: '/', maxAge: S.DUUR.spel.vast });
  }
  function wisIngelogd(res) {
    S.wisCookie(res, 'spel', config);
    res.clearCookie('ow_in', { httpOnly: false, secure: !!config.productie, sameSite: 'lax', path: '/' });
  }

  // ================================================================ gedeelde logica (API en formulieren)

  async function registreer(req, b) {
    if (b.url) return mis(400, null, 'bot');                                       // honingpot
    const teJong = () => mis(403, 'geboren', 'te_jong', { json: { titel: TEKST.te_jong_titel } });
    if (lftGeldig(req, geheim)) return teJong();
    const nf = naamVorm(b.naam);
    if (nf) return mis(400, 'naam', nf);
    const naam = b.naam.trim();
    const wf = WW.vorm(b.ww);
    if (wf) return mis(400, 'ww', wf.code, { n: wf.n });
    const g = geborenUit(b.maand, b.jaar);
    if (g.code) return mis(400, g.veld, g.code);
    if (!S.magVanaf(g.geboren, 16)) {
      // niets in de database; alleen het cookie zodat een nieuwe poging hetzelfde geeft (08-website/09 R3)
      return Object.assign(teJong(), { lft: true });
    }
    if (naamVerboden(naam)) return mis(400, 'naam', 'naam_verboden');
    const klein = naam.toLowerCase();
    const bezet = async () => mis(409, 'naam', 'naam_bezet', { json: { voorstel: await voorstellen(ctx.db, naam) } });
    if ((await ctx.db.q('SELECT 1 FROM accounts WHERE naam_klein = ?', [klein])).length) return bezet();
    const wr = WW.controleer(b.ww, naam);
    if (wr) return mis(400, 'ww', wr.code, { n: wr.n });

    const wwHash = await WW.maakHash(b.ww);
    const code = HERSTEL.maakCode();
    const herstelHash = HERSTEL.hash(code, geheim);
    for (const straatnaam of straatnaamKandidaten(naam)) {
      try {
        const gemaakt = await ctx.db.tx(async c => {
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
        log.info('account gemaakt', { account: gemaakt.id });
        return { ok: true, naam, straatnaam: gemaakt.straatnaam, code, sessie: gemaakt.sessie };
      } catch (e) {
        if (e.errno === 1062 && /u_straatnaam/.test(e.message)) continue;
        if (e.errno === 1062) return bezet();
        throw e;
      }
    }
    return bezet();
  }

  // {ok, a, sessie} | {code:'verwijderd', datum, houden} | {code:'verbannen'} | fout
  async function inloggen(req, b) {
    // "Account houden": het getekende antwoord op de vraag (15 minuten geldig, alleen gemaakt na een juist wachtwoord)
    if (typeof b.houden === 'string' && b.houden && !b.ww && typeof b.naam === 'string') {
      const a = (await ctx.db.q('SELECT id, naam, straatnaam, status FROM accounts WHERE naam_klein = ?', [b.naam.trim().toLowerCase().slice(0, 32)]))[0];
      const oud = a ? tekenOuderdom(geheim, 'houden', a.id, b.houden) : null;
      if (!a || a.status !== 'verwijderd' || oud === null || oud > 15 * 60e3) return mis(401, 'ww', 'inlog_fout');
      const op = await verwijderOp(a.id);
      if (!op || op.getTime() <= Date.now()) return mis(401, 'ww', 'inlog_fout');
      await ctx.db.q("UPDATE accounts SET status = 'actief' WHERE id = ? AND status = 'verwijderd'", [a.id]);
      await ctx.db.q("INSERT INTO beheer_log (door, account_id, actie, reden, t) VALUES (?, ?, 'account_houden', 'speler logde in binnen de termijn', ?)",
        [a.id, a.id, new Date()]);
      log.info('account teruggedraaid', { account: a.id });
      return aanmelden(req, a);
    }
    if (typeof b.naam !== 'string' || !b.naam.trim()) return Object.assign(mis(400, 'naam', 'naam_leeg'), { tekst: TEKST.log_naam_leeg });
    if (typeof b.ww !== 'string' || !b.ww) return Object.assign(mis(400, 'ww', 'ww_leeg'), { tekst: TEKST.log_ww_leeg });
    if (b.ww.length > 256) return mis(401, 'ww', 'inlog_fout');
    const klein = b.naam.trim().toLowerCase().slice(0, 32);
    const sleutels = REM.inlogSleutels('', klein, req.owIpHash);
    const wacht = await REM.inlogControleer(ctx.db, sleutels);
    if (wacht) return { status: 429, veld: 'ww', code: 'rem', tekst: REM.remTekst(wacht), wacht };

    const rijen = await ctx.db.q('SELECT id, naam, straatnaam, ww_hash, status, ban_reden FROM accounts WHERE naam_klein = ?', [klein]);
    const a = rijen[0];
    // een verwijderd account telt mee: wie binnen de termijn inlogt, kan het terugdraaien (08-teksten/15)
    const uit = a ? await WW.klopt(b.ww, a.ww_hash) : await WW.nepControle(b.ww);
    if (!uit.ok) {
      await REM.inlogFout(ctx.db, sleutels);
      return mis(401, 'ww', 'inlog_fout');
    }
    await REM.inlogGoed(ctx.db, sleutels);
    if (uit.opnieuw) await ctx.db.q('UPDATE accounts SET ww_hash = ? WHERE id = ?', [await WW.maakHash(b.ww), a.id]);
    if (a.status === 'verbannen') {
      const t = TEKST.verbannen(a.ban_reden);
      return { status: 403, code: 'verbannen', veld: null, tekst: t };
    }
    if (a.status === 'verwijderd') {
      const op = await verwijderOp(a.id);
      if (!op || op.getTime() <= Date.now()) return mis(401, 'ww', 'inlog_fout');
      const datum = datumTekst(op);
      return { status: 403, code: 'verwijderd', veld: null, tekst: TEKST.verwijderd(datum), datum, houden: teken(geheim, 'houden', a.id) };
    }
    return aanmelden(req, a);
  }

  async function aanmelden(req, a) {
    // een oude sessie in deze browser vervalt; de nieuwe krijgt een nieuw token
    const oud = S.leesCookieToken(req, 'spel', config);
    if (oud) await S.trekIn(ctx.db, oud);
    const s = await S.maakSessie(ctx.db, { accountId: a.id, soort: 'spel', req });
    req.sessie = s; req.account = { id: a.id };
    await claim(ctx.db, req);
    await ctx.db.q('UPDATE accounts SET gezien_op = ? WHERE id = ?', [new Date(), a.id]);
    return { ok: true, a, sessie: s };
  }

  async function uitloggen(req, overal) {
    const token = S.leesCookieToken(req, 'spel', config);
    const gevonden = token ? await S.zoekSessie(ctx.db, token, 'spel') : null;
    if (!gevonden) return;
    if (overal) await S.trekAllesIn(ctx.db, gevonden.account.id, { soorten: ['spel', 'verhaal'] });
    else {
      await S.trekIn(ctx.db, token);
      await S.trekAllesIn(ctx.db, gevonden.account.id, { soorten: ['verhaal'] });          // D21: verhaalsleutels mee
    }
  }

  async function herstelMetCode(req, b) {
    if (typeof b.naam !== 'string' || !b.naam.trim()) return Object.assign(mis(400, 'naam', 'naam_leeg'), { tekst: TEKST.log_naam_leeg });
    if (typeof b.code !== 'string' || !b.code.trim()) return mis(400, 'code', 'code_leeg');
    const wf = WW.vorm(b.ww);
    if (wf) return mis(400, 'ww', wf.code, { n: wf.n });
    const klein = b.naam.trim().toLowerCase().slice(0, 32);
    const sleutels = REM.inlogSleutels('h', klein, req.owIpHash);
    const wacht = await REM.inlogControleer(ctx.db, sleutels);
    if (wacht) return { status: 429, veld: 'code', code: 'rem', tekst: REM.remTekst(wacht), wacht };

    const a = (await ctx.db.q("SELECT id, naam, herstel_hash FROM accounts WHERE naam_klein = ? AND status <> 'verwijderd'", [klein]))[0];
    if (!HERSTEL.klopt(b.code, a ? a.herstel_hash : null, geheim)) {
      await REM.inlogFout(ctx.db, sleutels);
      return mis(401, 'code', 'code_fout');
    }
    const wr = WW.controleer(b.ww, a.naam);
    if (wr) return mis(400, 'ww', wr.code, { n: wr.n });
    const nieuw = HERSTEL.maakCode();
    const wwHash = await WW.maakHash(b.ww);
    try {
      await ctx.db.tx(async c => {
        // alleen als de code intussen niet al gebruikt is (twee verzoeken tegelijk)
        const [r] = await c.query('UPDATE accounts SET ww_hash = ?, herstel_hash = ? WHERE id = ? AND herstel_hash = ?',
          [wwHash, HERSTEL.hash(nieuw, geheim), a.id, a.herstel_hash]);
        if (!r.affectedRows) throw Object.assign(new Error('code al gebruikt'), { codeGebruikt: true });
        await S.trekAllesIn(ctx.db, a.id, { verbinding: c });
      });
    } catch (e) {
      if (e.codeGebruikt) return mis(401, 'code', 'code_fout');
      throw e;
    }
    await REM.inlogGoed(ctx.db, sleutels);
    log.info('wachtwoord hersteld met herstelcode', { account: a.id });
    const nu = new Date();
    mailNaar(a.id, 'ww_veranderd', { datum: datumTekst(nu), tijd: tijdTekst(nu) }).catch(() => {});
    return { ok: true, naam: a.naam, code: nieuw };
  }

  // herstellen per mail: altijd hetzelfde antwoord in dezelfde tijd (08 §8). Gooit niets; geeft niets terug.
  async function herstelPerMail(req, wie) {
    const start = Date.now();
    try {
      const w = str(wie).trim().slice(0, 254);
      if (w && mailRem.raak(req.owIp).ok) {
        const a = (await ctx.db.q(
          `SELECT id, naam, email FROM accounts WHERE status = 'actief' AND email IS NOT NULL AND email_ok_op IS NOT NULL
             AND (naam_klein = ? OR email = ?) LIMIT 1`, [w.toLowerCase().slice(0, 32), w.toLowerCase()]))[0];
        if (a) {
          const token = crypto.randomBytes(32).toString('base64url');
          await ctx.db.q("INSERT INTO email_tokens (id, account_id, doel, verloopt_op) VALUES (?, ?, 'herstel', ?)",
            [sha(token), a.id, new Date(Date.now() + HERSTEL_LINK_MS)]);
          await ctx.mail.stuur('herstel', a.email, { naam: a.naam, link: `${ctx.mail.site}/wachtwoord-herstellen?t=${token}` });
        }
      }
    } catch (e) {
      log.fout('herstel per mail', { melding: e.message });
    }
    const rest = GELIJKE_TIJD_MS - (Date.now() - start);
    if (rest > 0) await slaap(rest);
  }

  async function naamPerMail(req, adres) {
    const start = Date.now();
    try {
      if (mailRem.raak(req.owIp).ok) {
        const a = (await ctx.db.q(
          "SELECT naam, email FROM accounts WHERE status = 'actief' AND email = ? AND email_ok_op IS NOT NULL", [adres.toLowerCase()]))[0];
        if (a) await ctx.mail.stuur('naam', a.email, { naam: a.naam });
      }
    } catch (e) {
      log.fout('naam per mail', { melding: e.message });
    }
    const rest = GELIJKE_TIJD_MS - (Date.now() - start);
    if (rest > 0) await slaap(rest);
  }

  // een token uit een maillink: de rij als hij geldig is, anders null
  async function zoekToken(token, doel) {
    if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
    const r = (await ctx.db.q(
      `SELECT t.id, t.account_id, t.nieuw_email, t.verloopt_op, t.gebruikt_op, a.naam FROM email_tokens t
         JOIN accounts a ON a.id = t.account_id WHERE t.id = ? AND t.doel = ? AND a.status = 'actief'`, [sha(token), doel]))[0];
    if (!r || r.gebruikt_op || r.verloopt_op.getTime() <= Date.now()) return null;
    return r;
  }

  async function herstelMetLink(req, b) {
    const t = await zoekToken(b.t, 'herstel');
    if (!t) return { status: 410, code: 'link_weg', veld: null, tekst: TEKST.link_weg };
    const wr = WW.controleer(b.ww, t.naam);
    if (wr) return mis(400, 'ww', wr.code, { n: wr.n });
    const wwHash = await WW.maakHash(b.ww);
    const gelukt = await ctx.db.tx(async c => {
      const [r] = await c.query('UPDATE email_tokens SET gebruikt_op = ? WHERE id = ? AND gebruikt_op IS NULL', [new Date(), t.id]);
      if (!r.affectedRows) return false;
      await c.query('UPDATE accounts SET ww_hash = ? WHERE id = ?', [wwHash, t.account_id]);
      await S.trekAllesIn(ctx.db, t.account_id, { verbinding: c });
      return true;
    });
    if (!gelukt) return { status: 410, code: 'link_weg', veld: null, tekst: TEKST.link_weg };
    log.info('wachtwoord hersteld met maillink', { account: t.account_id });
    const nu = new Date();
    mailNaar(t.account_id, 'ww_veranderd', { datum: datumTekst(nu), tijd: tijdTekst(nu) }).catch(() => {});
    return { ok: true, naam: t.naam };
  }

  // Een account dat dichtgaat, verlaat zijn familie: de stoel gaat terug naar de computerbaas en het lid telt niet meer mee
  // voor de kas (taken/familie-periode.js deelt uit aan de leden met de meeste eer). Via opdracht.voer, zodat de sloten in
  // de vaste volgorde gaan (tegoed, familie_lid, fam_stoel). Wie binnen de termijn terugkomt, kiest opnieuw een familie.
  async function uitFamilie(accountId) {
    const FAMR = require('./familie');
    await opdracht.voer(ctx.db, { accountId, sleutel: null, herkomst: 'server', route: 'account/verwijderd', nu: Date.now() }, async o => {
      await FAMR.stoelVrij(o.c, accountId);
      await o.c.query('DELETE FROM familie_lid WHERE account_id = ?', [accountId]);
    });
  }

  // wanneer een verwijderd account voorgoed weg is: het moment van verwijderen plus verwijder_dagen (beheer_log)
  const verwijderDagen = () => +F.feiten().verwijder_dagen;
  async function verwijderOp(accountId) {
    const r = (await ctx.db.q("SELECT t FROM beheer_log WHERE account_id = ? AND actie = 'account_verwijderen' ORDER BY t DESC LIMIT 1", [accountId]))[0];
    return r ? new Date(r.t.getTime() + verwijderDagen() * DAG) : null;
  }

  // ingelogd zijn voor een pagina: {sessie, account} of null (cookie weg als hij niet meer geldt)
  async function ikVanCookie(req, res) {
    const token = S.leesCookieToken(req, 'spel', config);
    const g = token ? await S.zoekSessie(ctx.db, token, 'spel') : null;
    if (!g || g.account.status !== 'actief') { if (token || S.leesCookies(req).ow_in) wisIngelogd(res); return null; }
    g.sessie.token = token;
    return g;
  }

  // ================================================================ JSON-API

  app.post('/api/registreer', metDb, json, velden(['naam', 'ww', 'maand', 'jaar', 'url']), regRem, asyncR(async (req, res) => {
    const r = await registreer(req, req.body);
    if (r.lft) {
      const tot = Date.now() + LFT_MS;
      res.cookie('ow_lft', lftWaarde(geheim, tot), { httpOnly: true, secure: config.productie, sameSite: 'lax', path: '/', maxAge: LFT_MS });
    }
    if (!r.ok) return res.status(r.status).json(Object.assign({ fout: r.tekst }, r, { status: undefined, lft: undefined }));
    zetIngelogd(res, r.sessie.token);
    res.status(201).json({ naam: r.naam, straatnaam: r.straatnaam, herstelcode: r.code, naar: '/game' });
  }));

  app.post('/api/inloggen', metDb, json, velden(['naam', 'ww', 'houden']), asyncR(async (req, res) => {
    const r = await inloggen(req, req.body);
    if (r.status === 429) return REM.stuurRem(res, r.wacht, r.veld);
    if (!r.ok) {
      const lijf = { fout: r.tekst, code: r.code, veld: r.veld, tekst: r.tekst };
      if (r.code === 'verwijderd') Object.assign(lijf, { datum: r.datum, houden: r.houden });
      return res.status(r.status).json(lijf);
    }
    zetIngelogd(res, r.sessie.token);
    res.json({ naam: r.a.naam, straatnaam: r.a.straatnaam, naar: '/game' });
  }));

  app.post('/api/uitloggen', metDb, json, velden(['overal']), asyncR(async (req, res) => {
    await uitloggen(req, req.body.overal === true);
    wisIngelogd(res);
    res.set('Clear-Site-Data', '"cookies"');                                                // nooit "storage" (D21)
    res.json({ ok: true });
  }));

  app.get('/api/ik', metDb, S.sessie(ctx, { soort: 'spel' }), (req, res) => {
    const a = req.account;
    res.json({
      naam: a.naam, straatnaam: a.straatnaam, rol: a.rol, tier: a.tier,
      casino: S.magVanaf(a.geboren, 18), apparaat_hier: a.apparaat === apparaatId(req.sessie)
    });
  });

  // naamcontrole terwijl je typt (08 §8): 400 ms na de laatste toets, vanaf drie tekens
  app.get('/api/naam-vrij', metDb, asyncR(async (req, res) => {
    if (!naamRem.raak(req.owIp).ok) return res.status(429).json({ code: 'rem' });
    const naam = str(req.query.naam).trim();
    const nf = naamVorm(naam);
    if (nf) return res.json({ vrij: false, code: nf, tekst: tekstVan(nf) });
    if (naamVerboden(naam)) return res.json({ vrij: false, code: 'naam_verboden', tekst: TEKST.naam_verboden });
    if ((await ctx.db.q('SELECT 1 FROM accounts WHERE naam_klein = ?', [naam.toLowerCase()])).length) {
      return res.json({ vrij: false, code: 'naam_bezet', tekst: TEKST.naam_bezet, voorstel: await voorstellen(ctx.db, naam) });
    }
    res.json({ vrij: true, tekst: TEKST.naam_vrij });
  }));

  app.get('/api/naam-verzin', metDb, asyncR(async (req, res) => {
    if (!naamRem.raak(req.owIp).ok) return res.status(429).json({ code: 'rem' });
    res.json({ naam: await verzinNaam(ctx.db) });
  }));

  app.post('/api/herstel', metDb, json, velden(['naam', 'code', 'ww']), asyncR(async (req, res) => {
    const r = await herstelMetCode(req, req.body);
    if (r.status === 429) return REM.stuurRem(res, r.wacht, r.veld);
    if (!r.ok) return res.status(r.status).json({ fout: r.tekst, code: r.code, veld: r.veld, tekst: r.tekst });
    res.json({ naam: r.naam, herstelcode: r.code });
  }));

  async function nieuweCode(req, accountId, ww) {
    const sleutels = REM.inlogSleutels('c', String(accountId), req.owIpHash);
    const wacht = await REM.inlogControleer(ctx.db, sleutels);
    if (wacht) return { status: 429, veld: 'ww', code: 'rem', tekst: REM.remTekst(wacht), wacht };
    const a = (await ctx.db.q('SELECT ww_hash FROM accounts WHERE id = ?', [accountId]))[0];
    const uit = typeof ww === 'string' && ww && ww.length <= 256 ? await WW.klopt(ww, a.ww_hash) : { ok: false };
    if (!uit.ok) {
      await REM.inlogFout(ctx.db, sleutels);
      return mis(401, 'ww', 'ww_fout');
    }
    await REM.inlogGoed(ctx.db, sleutels);
    const nieuw = HERSTEL.maakCode();
    await ctx.db.q('UPDATE accounts SET herstel_hash = ? WHERE id = ?', [HERSTEL.hash(nieuw, geheim), accountId]);
    return { ok: true, code: nieuw };
  }

  app.post('/api/herstelcode', metDb, S.sessie(ctx, { soort: 'spel' }), json, velden(['ww']), asyncR(async (req, res) => {
    const r = await nieuweCode(req, req.account.id, req.body.ww);
    if (r.status === 429) return REM.stuurRem(res, r.wacht, r.veld);
    if (!r.ok) return fout(res, r.status, r.veld, r.code);
    res.json({ herstelcode: r.code });
  }));

  // ================================================================ pagina’s

  const VT = laadView('v-toegang.js');
  const VA = laadView('v-account.js');
  const PAD = {
    registreren: '/registreren', inloggen: '/inloggen', uitloggen: '/uitloggen', vergeten: '/wachtwoord-vergeten',
    herstellen: '/wachtwoord-herstellen', naam: '/gebruikersnaam-vergeten', account: '/account',
    verwijderen: '/account/verwijderen', gegevens: '/account/gegevens.json', herroepen: '/herroepen',
    bevestigen: '/e-mail-bevestigen', bestand: '/herstelcode.txt'
  };
  // posten zonder script: zelfde-site verplicht (Sec-Fetch-Site of Origin), geen X-OW (mw/csrf.js)
  for (const p of [PAD.registreren, PAD.inloggen, PAD.uitloggen, PAD.vergeten, PAD.herstellen, PAD.naam, PAD.account,
    PAD.verwijderen, PAD.herroepen, PAD.bestand]) CSRF.formulier(p);

  function stuurPagina(res, status, { pad, titel, beschrijving, main }) {
    const site = ctx.site;
    if (!site || !site.losPagina) return res.status(503).type('text/plain').send(TEKST.druk);
    const html = site.losPagina({ pad, titel, beschrijving, main });
    res.status(status).set({
      'Content-Security-Policy': site.csp, 'Content-Language': 'nl', 'Referrer-Policy': 'same-origin',
      'X-Robots-Tag': 'noindex, follow', 'Cache-Control': 'no-store'
    }).type('html').send(html);
  }
  // render: (view, naam van de pagina in de view, data) → html-pagina
  function toon(res, status, view, naam, data) {
    const site = ctx.site;
    if (!view || !site) return res.status(503).type('text/plain').send(TEKST.druk);
    const hp = Object.assign({}, site.h);
    const p = view[naam](hp, data || {});
    stuurPagina(res, status, p);
  }
  const kaart = () => teken(geheim, 'kaart', 'reg');
  const pagina = (req, res, next) => (ctx.db ? next() : res.status(503).type('text/plain').send(TEKST.druk));
  const metForm = [pagina, form];

  // ---- registreren
  app.get(PAD.registreren, pagina, asyncR(async (req, res) => {
    if (lftGeldig(req, geheim)) return toon(res, 200, VT, 'teJong', {});
    toon(res, 200, VT, 'registreren', { waarden: {}, fouten: {}, kaart: kaart() });
  }));

  app.post(PAD.registreren, metForm, asyncR(async (req, res) => {
    const b = req.body || {};
    const waarden = { naam: str(b.naam), maand: str(b.maand), jaar: str(b.jaar) };
    const opnieuw = (status, fouten, extra) => toon(res, status, VT, 'registreren', Object.assign({ waarden, fouten, kaart: kaart() }, extra));
    const wacht = regWacht(req);
    if (wacht) return opnieuw(429, { algemeen: REM.remTekst(wacht) });
    const oud = tekenOuderdom(geheim, 'kaart', 'reg', str(b.kaart));
    if (oud === null || oud < kaartMin || oud > KAART.max) return opnieuw(400, { algemeen: TEKST.bot });
    // zonder script: alle vormfouten tegelijk, elk bij zijn eigen veld
    if (!str(b.url) && !lftGeldig(req, geheim)) {
      const fouten = {};
      const nf = naamVorm(str(b.naam));
      if (nf) fouten.naam = tekstVan(nf);
      else if (naamVerboden(str(b.naam).trim())) fouten.naam = TEKST.naam_verboden;
      const wf = WW.vorm(str(b.ww)) || (!nf ? WW.controleer(str(b.ww), str(b.naam).trim()) : null);
      if (wf) fouten.ww = tekstVan(wf.code, wf.n);
      const g = geborenUit(str(b.maand), str(b.jaar));
      if (g.code) fouten[g.veld] = tekstVan(g.code);
      if (Object.keys(fouten).length) return opnieuw(400, fouten);
    }
    const r = await registreer(req, { naam: str(b.naam), ww: str(b.ww), maand: str(b.maand), jaar: str(b.jaar), url: str(b.url) });
    if (r.lft) {
      const tot = Date.now() + LFT_MS;
      res.cookie('ow_lft', lftWaarde(geheim, tot), { httpOnly: true, secure: config.productie, sameSite: 'lax', path: '/', maxAge: LFT_MS });
    }
    if (r.code === 'te_jong') return toon(res, 403, VT, 'teJong', {});
    if (!r.ok) {
      const veld = r.veld === 'maand' || r.veld === 'jaar' ? r.veld : (r.veld || 'algemeen');
      return opnieuw(r.status, { [veld]: r.tekst }, { voorstel: r.voorstel || [] });
    }
    zetIngelogd(res, r.sessie.token);
    toon(res, 201, VT, 'herstelcode', { soort: 'nieuw', naam: r.naam, code: r.code, datum: datumTekst(new Date()), naar: '/game' });
  }));

  // ---- de herstelcode als bestand, zonder script (de code staat al op het scherm; hier niets bewaard)
  app.post(PAD.bestand, metForm, (req, res) => {
    const b = req.body || {};
    const code = HERSTEL.normaliseer(str(b.code));
    if (!code || naamVorm(str(b.naam))) return res.status(400).type('text/plain').send(TEKST.ongeldig);
    res.set({ 'Content-Disposition': 'attachment; filename="onderwereld-herstelcode.txt"', 'Cache-Control': 'no-store' })
      .type('text/plain; charset=utf-8')
      .send(VT.herstelBestand(ctx.site.h, { naam: str(b.naam).trim(), code: code.match(/.{4}/g).join('-'), datum: datumTekst(new Date()), site: ctx.mail.site }));
  });

  // ---- inloggen
  app.get(PAD.inloggen, pagina, asyncR(async (req, res) => {
    const terug = veiligTerug(str(req.query.terug));
    if (await ikVanCookie(req, res)) return res.redirect(303, terug);
    toon(res, 200, VT, 'inloggen', { waarden: {}, fouten: {}, terug, verlopen: req.query.verlopen === '1' });
  }));

  app.post(PAD.inloggen, metForm, asyncR(async (req, res) => {
    const b = req.body || {};
    const terug = veiligTerug(str(b.terug));
    const pogingen = Math.min(9, (+str(b.pogingen) || 0));
    const r = await inloggen(req, { naam: str(b.naam), ww: str(b.ww), houden: str(b.houden) || undefined });
    if (!r.ok) {
      const fouten = {};
      if (r.code === 'verwijderd') return toon(res, 403, VT, 'inloggen', { waarden: { naam: str(b.naam) }, fouten, terug, verwijderd: { datum: r.datum, houden: r.houden } });
      if (r.code === 'verbannen') fouten.algemeen = r.tekst;
      else fouten[r.veld || 'algemeen'] = r.tekst;
      const nog = r.code === 'inlog_fout' ? pogingen + 1 : pogingen;
      if (r.status === 429) res.set('Retry-After', String(r.wacht));
      return toon(res, r.status, VT, 'inloggen', { waarden: { naam: str(b.naam) }, fouten, terug, pogingen: nog });
    }
    zetIngelogd(res, r.sessie.token);
    res.redirect(303, terug);
  }));

  app.post(PAD.uitloggen, metForm, asyncR(async (req, res) => {
    await uitloggen(req, str((req.body || {}).overal) === '1');
    wisIngelogd(res);
    res.set('Clear-Site-Data', '"cookies"').redirect(303, '/');
  }));

  // ---- wachtwoord vergeten: met de herstelcode (bovenaan) of met een maillink
  app.get(PAD.vergeten, pagina, (req, res) => toon(res, 200, VT, 'vergeten', { code: { waarden: {}, fouten: {} }, mail: { waarden: {}, fouten: {} } }));

  app.post(PAD.vergeten, metForm, asyncR(async (req, res) => {
    const b = req.body || {};
    if (str(b.soort) === 'mail') {
      const wie = str(b.wie).trim();
      if (!wie) return toon(res, 400, VT, 'vergeten', { code: { waarden: {}, fouten: {} }, mail: { waarden: {}, fouten: { wie: TEKST.wie_leeg } } });
      await herstelPerMail(req, wie);
      return toon(res, 200, VT, 'vergeten', { code: { waarden: {}, fouten: {} }, mail: { waarden: {}, fouten: {}, verstuurd: true } });
    }
    const r = await herstelMetCode(req, { naam: str(b.naam), code: str(b.code), ww: str(b.ww) });
    if (!r.ok) {
      if (r.status === 429) res.set('Retry-After', String(r.wacht));
      return toon(res, r.status, VT, 'vergeten', {
        code: { waarden: { naam: str(b.naam), code: str(b.code) }, fouten: { [r.veld || 'algemeen']: r.tekst } }, mail: { waarden: {}, fouten: {} }
      });
    }
    wisIngelogd(res);
    toon(res, 200, VT, 'herstelcode', { soort: 'hersteld', naam: r.naam, code: r.code, datum: datumTekst(new Date()), naar: '/inloggen' });
  }));

  // ---- nieuw wachtwoord via de link uit de mail
  app.get(PAD.herstellen, pagina, asyncR(async (req, res) => {
    const t = await zoekToken(str(req.query.t), 'herstel');
    if (!t) return toon(res, 410, VT, 'herstellen', { weg: true });
    toon(res, 200, VT, 'herstellen', { t: str(req.query.t), naam: t.naam, fouten: {} });
  }));

  app.post(PAD.herstellen, metForm, asyncR(async (req, res) => {
    const b = req.body || {};
    const r = await herstelMetLink(req, { t: str(b.t), ww: str(b.ww) });
    if (r.code === 'link_weg') return toon(res, 410, VT, 'herstellen', { weg: true });
    if (!r.ok) return toon(res, r.status, VT, 'herstellen', { t: str(b.t), naam: str(b.naam), fouten: { ww: r.tekst } });
    wisIngelogd(res);
    toon(res, 200, VT, 'herstellen', { gelukt: true });
  }));

  // ---- gebruikersnaam vergeten
  app.get(PAD.naam, pagina, (req, res) => toon(res, 200, VT, 'naamVergeten', { waarden: {}, fouten: {} }));

  app.post(PAD.naam, metForm, asyncR(async (req, res) => {
    const adres = str((req.body || {}).email).trim();
    if (!adres) return toon(res, 400, VT, 'naamVergeten', { waarden: {}, fouten: { email: TEKST.mail_leeg } });
    if (!geldigAdres(adres)) return toon(res, 400, VT, 'naamVergeten', { waarden: { email: adres }, fouten: { email: TEKST.mail_vorm } });
    await naamPerMail(req, adres);
    toon(res, 200, VT, 'naamVergeten', { waarden: {}, fouten: {}, verstuurd: true });
  }));

  // ---- herroepen zonder in te loggen (08-lidmaatschap.md): altijd dezelfde bevestiging, behalve voor een ingelogde speler
  app.get(PAD.herroepen, pagina, (req, res) => toon(res, 200, VA, 'herroepen', { waarden: {}, fouten: {} }));

  app.post(PAD.herroepen, metForm, asyncR(async (req, res) => {
    const b = req.body || {};
    const waarden = { naam: str(b.naam).trim(), email: str(b.email).trim(), bewijs: str(b.bewijs).trim().toUpperCase() };
    const fouten = {};
    if (!waarden.naam) fouten.naam = TEKST.log_naam_leeg;
    if (!waarden.email) fouten.email = TEKST.mail_leeg;
    else if (!geldigAdres(waarden.email)) fouten.email = TEKST.mail_vorm;
    if (!waarden.bewijs) fouten.bewijs = TEKST.bewijs_leeg;
    if (Object.keys(fouten).length) return toon(res, 400, VA, 'herroepen', { waarden, fouten });
    const start = Date.now();
    let gevonden = null;
    if (herroepRem.raak(req.owIp).ok) {
      gevonden = (await ctx.db.q(
        `SELECT b.id, b.account_id FROM betalingen b JOIN accounts a ON a.id = b.account_id
          WHERE a.naam_klein = ? AND a.email = ? AND b.bewijs_nr = ? AND b.status = 'betaald' AND b.herroepen_op IS NULL
            AND b.betaald_op > ?`,
        [waarden.naam.toLowerCase().slice(0, 32), waarden.email.toLowerCase(), waarden.bewijs.slice(0, 20),
          new Date(Date.now() - (+F.feiten().bedenktijd_dagen) * DAG)]))[0] || null;
      if (gevonden) await vraagHerroepen(gevonden, 'herroepen zonder inloggen');
    }
    const rest = GELIJKE_TIJD_MS - (Date.now() - start);
    if (rest > 0) await slaap(rest);
    const ik = await ikVanCookie(req, res);
    if (ik && !gevonden) return toon(res, 404, VA, 'herroepen', { waarden, fouten: { algemeen: TEKST.herroep_fout } });
    toon(res, 200, VA, 'herroepen', { binnen: true });
  }));

  // Het verzoek vastleggen. Het bedrag en de terugbetaling zijn van M5-06 (lib/betaal/herroep.js, met mail 10); is dat er
  // nog niet, dan komt het als melding bij het beheer.
  async function vraagHerroepen(betaling, waarom) {
    let H = null;
    try { H = require('../lib/betaal/herroep'); } catch (e) { H = null; }
    if (H && typeof H.herroep === 'function') return H.herroep(ctx, { betalingId: betaling.id, accountId: betaling.account_id, bron: waarom });
    await ctx.db.q("INSERT INTO meldingen (account_id, soort, tekst, t) VALUES (?, 'betaling', ?, ?)",
      [betaling.account_id, `Herroeping gevraagd (${waarom}) voor betaling ${betaling.id}.`, new Date()]);
    log.info('herroeping gevraagd', { account: betaling.account_id, betaling: betaling.id });
  }

  // ---- e-mailadres bevestigen (link uit mail 1, 24 uur)
  app.get(PAD.bevestigen, pagina, asyncR(async (req, res) => {
    const token = str(req.query.t);
    const t = (await zoekToken(token, 'bevestig')) || (await zoekToken(token, 'wijzig'));
    if (!t || !t.nieuw_email) return toon(res, 410, VA, 'bevestigd', { weg: true });
    try {
      await ctx.db.tx(async c => {
        const [r] = await c.query('UPDATE email_tokens SET gebruikt_op = ? WHERE id = ? AND gebruikt_op IS NULL', [new Date(), t.id]);
        if (!r.affectedRows) throw Object.assign(new Error('al gebruikt'), { weg: true });
        await c.query('UPDATE accounts SET email = ?, email_ok_op = ? WHERE id = ?', [t.nieuw_email.toLowerCase(), new Date(), t.account_id]);
      });
    } catch (e) {
      if (e.weg || e.errno === 1062) return toon(res, 410, VA, 'bevestigd', { weg: true });
      throw e;
    }
    res.redirect(303, '/account?gedaan=email#toegang');
  }));

  // ---- Mijn account
  const naarInloggen = (res, terug) => res.redirect(303, `/inloggen?terug=${encodeURIComponent(terug)}`);

  async function accountData(ik) {
    const a = (await ctx.db.q(
      `SELECT id, naam, straatnaam, email, email_ok_op, ranglijst_uit, profiel_publiek, gemaakt_op, geboren
         FROM accounts WHERE id = ?`, [ik.account.id]))[0];
    const sessies = (await ctx.db.q(
      "SELECT id, apparaat, gezien_op, gemaakt_op FROM sessies WHERE account_id = ? AND soort = 'spel' AND verloopt_op > ? ORDER BY gezien_op DESC LIMIT 20",
      [a.id, new Date()])).map(s => ({
      id: Buffer.from(s.id).toString('hex').slice(0, 16), apparaat: s.apparaat || 'Onbekend apparaat',
      wanneer: wanneerTekst(s.gezien_op), hier: Buffer.compare(Buffer.from(s.id), Buffer.from(ik.sessie.id)) === 0
    }));
    const LID = require('../lib/lid');
    const st = await LID.stand(ctx.db, a.id, Date.now());
    const bedenk = (await ctx.db.q(
      "SELECT id FROM betalingen WHERE account_id = ? AND status = 'betaald' AND herroepen_op IS NULL AND betaald_op > ? LIMIT 1",
      [a.id, new Date(Date.now() - (+F.feiten().bedenktijd_dagen) * DAG)]))[0];
    // lopend lidmaatschap per maand (of opgezegd), zodat /account zonder script "Opgezegd" en Toch doorgaan kan tonen (M5-07)
    const abo = (await ctx.db.q(`SELECT a.status, a.periode_eind FROM abonnementen a
      WHERE a.account_id = ? AND a.status IN ('actief','achterstand','opgezegd') ORDER BY a.id DESC LIMIT 1`, [a.id]))[0];
    return {
      naam: a.naam, email: a.email && a.email_ok_op ? a.email : null, ranglijst_uit: !!a.ranglijst_uit,
      profiel_publiek: !!a.profiel_publiek, sessies,
      lid: { tier: st.tier, tot: st.tot ? datumTekst(new Date(st.tot)) : null, herroepen: !!bedenk,
        abonnement: abo ? { status: abo.status, einde: abo.periode_eind ? datumTekst(new Date(abo.periode_eind)) : null } : null }
    };
  }

  async function toonAccount(req, res, ik, status, extra) {
    const data = Object.assign(await accountData(ik), { fouten: {}, gedaan: str(req.query.gedaan) }, extra);
    toon(res, status, VA, 'account', data);
  }

  app.get(PAD.account, pagina, asyncR(async (req, res) => {
    const ik = await ikVanCookie(req, res);
    if (!ik) return naarInloggen(res, '/account');
    await toonAccount(req, res, ik, 200);
  }));

  app.post(PAD.account, metForm, asyncR(async (req, res) => {
    const ik = await ikVanCookie(req, res);
    if (!ik) return naarInloggen(res, '/account');
    const b = req.body || {};
    const id = ik.account.id;
    const klaar = (gedaan, anker) => res.redirect(303, `/account?gedaan=${gedaan}#${anker}`);
    switch (str(b.doe)) {
      case 'sessie': {                                                       // één apparaat uitloggen
        const h = str(b.sessie);
        if (!/^[0-9a-f]{16}$/.test(h)) return klaar('niets', 'apparaten');
        await ctx.db.q("DELETE FROM sessies WHERE account_id = ? AND soort = 'spel' AND LEFT(HEX(id), 16) = UPPER(?) AND id <> ?", [id, h, ik.sessie.id]);
        return klaar('sessie', 'apparaten');
      }
      case 'anderen': {
        await S.trekAllesIn(ctx.db, id, { soorten: ['spel', 'verhaal'], behalve: ik.sessie.id });
        return klaar('anderen', 'apparaten');
      }
      case 'ww': {
        const sleutels = REM.inlogSleutels('w', String(id), req.owIpHash);
        const wacht = await REM.inlogControleer(ctx.db, sleutels);
        if (wacht) return toonAccount(req, res, ik, 429, { fouten: { huidig: REM.remTekst(wacht) }, open: 'ww' });
        const a = (await ctx.db.q('SELECT naam, ww_hash FROM accounts WHERE id = ?', [id]))[0];
        const huidig = str(b.huidig);
        const uit = huidig && huidig.length <= 256 ? await WW.klopt(huidig, a.ww_hash) : { ok: false };
        if (!uit.ok) {
          await REM.inlogFout(ctx.db, sleutels);
          return toonAccount(req, res, ik, 401, { fouten: { huidig: huidig ? TEKST.ww_fout : TEKST.log_ww_leeg }, open: 'ww' });
        }
        await REM.inlogGoed(ctx.db, sleutels);
        const wr = WW.controleer(str(b.nieuw), a.naam);
        if (wr) return toonAccount(req, res, ik, 400, { fouten: { nieuw: tekstVan(wr.code, wr.n) }, open: 'ww' });
        await ctx.db.q('UPDATE accounts SET ww_hash = ? WHERE id = ?', [await WW.maakHash(str(b.nieuw)), id]);
        if (str(b.overal) === '1') await S.trekAllesIn(ctx.db, id, { soorten: ['spel', 'verhaal'], behalve: ik.sessie.id });
        const nu = new Date();
        mailNaar(id, 'ww_veranderd', { datum: datumTekst(nu), tijd: tijdTekst(nu) }).catch(() => {});
        return klaar('ww', 'toegang');
      }
      case 'herstelcode': {
        const r = await nieuweCode(req, id, str(b.ww));
        if (!r.ok) return toonAccount(req, res, ik, r.status, { fouten: { codeww: r.tekst }, open: 'code' });
        return toon(res, 200, VT, 'herstelcode', { soort: 'opnieuw', naam: ik.account.naam, code: r.code, datum: datumTekst(new Date()), naar: '/account#toegang' });
      }
      case 'voorkeur': {
        await ctx.db.q('UPDATE accounts SET ranglijst_uit = ?, profiel_publiek = ? WHERE id = ?',
          [str(b.ranglijst_uit) === '1' ? 1 : 0, str(b.profiel_publiek) === '1' ? 1 : 0, id]);
        return klaar('voorkeur', 'gegevens');
      }
      default:
        return klaar('niets', 'inhoud');
    }
  }));

  // ---- account verwijderen: eerst een eigen scherm met de uitleg, dan bevestigen met wachtwoord of herstelcode
  app.get(PAD.verwijderen, pagina, asyncR(async (req, res) => {
    const ik = await ikVanCookie(req, res);
    if (!ik) return naarInloggen(res, '/account');
    toon(res, 200, VA, 'verwijderen', { fouten: {} });
  }));

  app.post(PAD.verwijderen, metForm, asyncR(async (req, res) => {
    const ik = await ikVanCookie(req, res);
    if (!ik) return naarInloggen(res, '/account');
    const b = req.body || {};
    if (str(b.doe) !== 'verwijderen') return res.redirect(303, '/account');      // Houden
    const id = ik.account.id;
    const sleutels = REM.inlogSleutels('v', String(id), req.owIpHash);
    const wacht = await REM.inlogControleer(ctx.db, sleutels);
    if (wacht) return toon(res, 429, VA, 'verwijderen', { fouten: { bevestig: REM.remTekst(wacht) } });
    const a = (await ctx.db.q('SELECT naam, ww_hash, herstel_hash FROM accounts WHERE id = ?', [id]))[0];
    const invoer = str(b.bevestig);
    let goed = false;
    if (invoer && invoer.length <= 256) {
      goed = HERSTEL.normaliseer(invoer) ? HERSTEL.klopt(invoer, a.herstel_hash, geheim) : false;
      if (!goed) goed = (await WW.klopt(invoer, a.ww_hash)).ok;
    }
    if (!goed) {
      await REM.inlogFout(ctx.db, sleutels);
      return toon(res, 401, VA, 'verwijderen', { fouten: { bevestig: invoer ? TEKST.bevestig_fout : TEKST.log_ww_leeg } });
    }
    await REM.inlogGoed(ctx.db, sleutels);
    const nu = new Date();
    await ctx.db.tx(async c => {
      await c.query("UPDATE accounts SET status = 'verwijderd' WHERE id = ?", [id]);
      await c.query("INSERT INTO beheer_log (door, account_id, actie, reden, ip_hash, t) VALUES (?, ?, 'account_verwijderen', 'speler zelf via /account', ?, ?)",
        [id, id, req.owIpHash || null, nu]);
      await S.trekAllesIn(ctx.db, id, { verbinding: c });
    });
    // uit je familie: een verwijderd account houdt geen stoel bezet en deelt niet meer mee in de kas (misbruikronde 12 dec)
    await uitFamilie(id);
    log.info('account dicht', { account: id });
    const datum = datumTekst(new Date(nu.getTime() + verwijderDagen() * DAG));
    mailNaar(id, 'verwijderd', { datum }).catch(() => {});
    wisIngelogd(res);
    res.set('Clear-Site-Data', '"cookies"');
    toon(res, 200, VA, 'verwijderd', { datum });
  }));

  // ---- mijn gegevens: alles wat we van je hebben, als JSON (3 per dag)
  app.get(PAD.gegevens, pagina, asyncR(async (req, res) => {
    const ik = await ikVanCookie(req, res);
    if (!ik) return naarInloggen(res, '/account');
    if (!gegevensRem.raak(String(ik.account.id)).ok) return toonAccount(req, res, ik, 429, { fouten: { gegevens: TEKST.gegevens_rem } });
    const id = ik.account.id;
    const een = async (sql) => (await ctx.db.q(sql, [id]))[0] || null;
    const veel = async (sql) => ctx.db.q(sql, [id]);
    const uit = {
      gemaakt_op: new Date().toISOString(),
      account: await een(`SELECT naam, straatnaam, email, email_ok_op, geboren, geboren_op, voorwaarden_versie, status, tier, tier_tot,
        profiel_publiek, ranglijst_uit, proef_gebruikt, gemaakt_op, gezien_op FROM accounts WHERE id = ?`),
      sessies: await veel("SELECT soort, apparaat, gemaakt_op, gezien_op, verloopt_op FROM sessies WHERE account_id = ?"),
      tegoed: await een('SELECT * FROM tegoed WHERE account_id = ?'),
      lidmaatschap: await veel('SELECT tier, van, tot, bron FROM lid_periode WHERE account_id = ?'),
      betalingen: await veel('SELECT plan, soort, bedrag_cent, btw_cent, status, periode_van, periode_tot, bewijs_nr, betaald_op, herroepen_op FROM betalingen WHERE account_id = ?'),
      spelstand: await een('SELECT versie, stand, bijgewerkt_op FROM spelstand WHERE account_id = ?')
    };
    if (uit.tegoed) delete uit.tegoed.account_id;
    res.set({ 'Content-Disposition': 'attachment; filename="onderwereld-mijn-gegevens.json"', 'Cache-Control': 'no-store' })
      .type('application/json').send(JSON.stringify(uit, (k, v) => (typeof v === 'bigint' ? String(v) : v), 2));
  }));
};

module.exports.volgorde = 5;
module.exports.TEKST = TEKST;
module.exports.naamVorm = naamVorm;
module.exports.naamVerboden = naamVerboden;
module.exports.straatSleutel = straatSleutel;
module.exports.straatnaamKandidaten = straatnaamKandidaten;
module.exports.geborenUit = geborenUit;
module.exports.veiligTerug = veiligTerug;
