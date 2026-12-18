'use strict';
// Contact, melden, beheer van berichten en meldingen, en betalen op de site (M5-07, ontwerp 08 §9 en §10,
// 08-teksten/10-contact.md, 08-lidmaatschap.md en 15-account.md).
//
// Laadt na auth.js (die zet veilig, ip en csrf voor alles), na beheer.js (die zet de beheersessie op /api/beheer) en na
// betaal.js, maar vóór site.js: daarom beantwoordt dit bestand GET /contact zelf, per verzoek (met de kaart van het
// formulier en, ingelogd, je gemaskeerde adres). Pagina’s gaan in het site-sjabloon via ctx.site.losPagina.
//
// Speler (formulieren werken zonder script; de csrf van een formulier: zelfde site verplicht, csrf.formulier):
//   GET/POST /contact                  onderwerp, bericht, e-mailadres (mag leeg), vinkje technische gegevens; honingpot,
//                                      kaart (minstens 3 s tussen tonen en versturen), rem 3 per uur per IP en per account.
//                                      Opslaan in `berichten` met nummer H-{nr} (teller 'bericht').
//   POST /api/contact {onderwerp, bericht, email?, naam?, speler?, techniek?, kaart?}     zelfde, als JSON (X-OW)
//   GET/POST /melden?soort=speler|naam|bug&over=<straatnaam>&plek=<plek>&terug=<pad>     ingelogd; de meldknop
//   POST /api/melden {soort, over?, reden?, tekst?, plek?}                                 zelfde, als JSON
//            een speler of naam → meldingen_speler; een fout → berichten (onderwerp fout). Rem: 10 per 24 uur per melder,
//            één per gemelde speler per 24 uur.
//   GET  /lidmaatschap/betaald?betaling=<id>       hoe het staat met je betaling (ververst zich zolang hij open is)
//   GET/POST /account/lidmaatschap/opzeggen        klik 2 van opzeggen; daarna "Opgezegd" met Toch doorgaan
//   POST /account/lidmaatschap/doorgaan            opzeggen terugdraaien
//   GET/POST /account/lidmaatschap/herroepen       elke herroepbare aankoop met het bedrag vooraf; Herroeping bevestigen
//            Dezelfde logica als POST /api/betaal/{opzeggen,doorgaan,herroepen} (lib/betaal/kern.js en herroep.js).
// Beheer (beheersessie; veranderen binnen 15 minuten bevestigd, reden 3 tot 300 tekens, alles in beheer_log):
//   GET  /api/beheer/meldingen?bron=&status=       berichten, meldingen van spelers en meldingen van het systeem samen
//   GET  /api/beheer/meldingen/:bron/:id           alles van één melding (en dat openen staat in beheer_log)
//   POST /api/beheer/meldingen/afhandelen {bron, id, status: 'bezig'|'klaar', besluit?, regel?, reden}
//
// meldAdres({soort, over, plek, terug}) → '/melden?…': de meldknop is overal één link.
// Mail: er is nog geen sjabloon voor de bevestiging van het formulier en nog geen hulpadres (open punt); de berichten
// staan in de database en in het beheer.

const crypto = require('crypto');
const express = require('express');
const CSRF = require('../mw/csrf');
const REM = require('../mw/rem');
const S = require('../mw/sessie');
const { geldigAdres } = require('../lib/mail');
const { SpelFout, rijen } = require('../lib/boek');
const lid = require('../lib/lid');
const { van: betaalVan } = require('../lib/betaal');
const K = require('../lib/betaal/kern');
const HR = require('../lib/betaal/herroep');
const { PLANNEN, BEDENKTIJD_DAGEN, DAG } = require('../lib/betaal/plannen');
const F = require('../../gedeeld/site/feiten');
const VC = require('../../public/site/v-contact');
const VB = require('../../public/site/v-betaald');

const UUR = 36e5;
const KAART = { min: 3e3, max: DAG };
const MELD_PER_DAG = 10;
const BRONNEN = ['bericht', 'melding', 'systeem'];
const BESLUITEN = ['niets', 'naam', 'waarschuwing', 'terugzetten', 'uitsluiten', 'ban'];
const REDEN_NAAM = { naam: 'Grove of kwetsende naam', gegevens: 'Persoonlijke gegevens', reclame: 'Reclame of handel', beheer: 'Doet zich voor als beheer',
  accounts: 'Meerdere accounts', valsspelen: 'Valsspelen', strafbaar: 'Iets strafbaars' };
const ONDERWERP_NAAM = { spel: 'Spel of account', fout: 'Fout', lid: 'Lidmaatschap', speler: 'Speler', ban: 'Ban of bezwaar', privacy: 'Privacy', overig: 'Vraag of idee' };

const TEKST = {
  onderwerp: 'Kies waar het over gaat.',
  kort: `Schrijf iets meer: minstens ${VC.BERICHT.min} tekens.`,
  lang: 'Je bericht is te lang: hooguit 2.000 tekens.',
  email: 'Dit lijkt geen e-mailadres. Controleer of je het goed hebt getypt.',
  rem: tijd => `Je hebt het afgelopen uur al drie berichten gestuurd. Over ${tijd} kun je er weer een sturen.`,
  meld_dubbel: 'Je hebt deze speler vandaag al gemeld. We kijken ernaar.',
  meld_rem: 'Je hebt vandaag al tien meldingen gedaan. Morgen kun je weer melden.',
  ongeldig: 'Dit verzoek klopt niet.'
};

// ---------------------------------------------------------------- kleine hulpjes
const str = v => (typeof v === 'string' ? v : '');
const ZONE = 'Europe/Amsterdam';
const datum = t => new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: ZONE }).format(new Date(t));
const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());
const veiligPad = (t, standaard) => (typeof t === 'string' && /^\/(?![/\\])[^\s]*$/.test(t) && t.length < 200 ? t : standaard);
const plek = s => str(s).replace(/[^a-z0-9-]/gi, '').slice(0, 40) || null;

// j***@voorbeeld.nl
function maskeer(adres) {
  const [naam, domein] = String(adres).split('@');
  return `${naam.slice(0, 1)}${'*'.repeat(Math.max(2, Math.min(5, naam.length - 1)))}@${domein}`;
}

function meldAdres({ soort = 'speler', over, plek: p, terug } = {}) {
  const q = new URLSearchParams({ soort });
  if (over) q.set('over', over);
  if (p) q.set('plek', p);
  if (terug) q.set('terug', terug);
  return `/melden?${q}`;
}

// browser en systeem uit de user-agent, kort (geen volledige string, geen IP)
function apparaatVan(ua) {
  ua = str(ua);
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'onbekend';
  const systeem = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'onbekend';
  return { browser, systeem };
}

module.exports = function contact(app, ctx) {
  const { config, log } = ctx;
  const geheim = config.geheimen.OW_GEHEIM;
  const B = betaalVan(ctx);
  VB.zetBetaal(B);
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
  const kaartMin = config.test ? 0 : KAART.min;
  const form = express.urlencoded({ extended: false, limit: '16kb', parameterLimit: 20 });
  const json = express.json({ limit: '16kb', type: 'application/json', strict: true });
  const asyncR = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
  const BEHEER = require('./beheer');

  // rem op het formulier: 3 per uur per IP en per account (alleen wat echt verstuurd wordt, telt)
  const remIp = REM.maakTeller({ max: 3, ms: UUR });
  const remAcc = REM.maakTeller({ max: 3, ms: UUR });

  for (const p of ['/contact', '/melden', '/account/lidmaatschap/opzeggen', '/account/lidmaatschap/doorgaan', '/account/lidmaatschap/herroepen']) CSRF.formulier(p);

  // de formulierkaart: tijd plus handtekening
  const teken = (t = Date.now()) => `${t}.${crypto.createHmac('sha256', geheim).update(`contact:${t}`).digest('base64url').slice(0, 27)}`;
  function kaartOud(w) {
    const m = typeof w === 'string' && /^(\d{13})\.([A-Za-z0-9_-]{27})$/.exec(w);
    if (!m) return null;
    const goed = Buffer.from(teken(+m[1])), kreeg = Buffer.from(w);
    if (goed.length !== kreeg.length || !crypto.timingSafeEqual(goed, kreeg)) return null;
    return Date.now() - +m[1];
  }
  const kaartGoed = w => { const o = kaartOud(w); return o !== null && o >= kaartMin && o <= KAART.max; };

  // ingelogd (sessie spel) of null; met e-mailadres
  async function ik(req) {
    if (!ctx.db) return null;
    const token = S.leesCookieToken(req, 'spel', config);
    const g = token ? await S.zoekSessie(ctx.db, token, 'spel') : null;
    if (!g || g.account.status !== 'actief') return null;
    const a = (await ctx.db.q('SELECT email, email_ok_op FROM accounts WHERE id = ?', [g.account.id]))[0] || {};
    g.account.email = a.email && a.email_ok_op ? a.email : null;
    return g.account;
  }

  // een pagina in het site-sjabloon; tab: de tabkleur (data-tab) en het sfeerbeeld van de banner
  function stuur(res, status, p, { tab = null, index = false } = {}) {
    const site = ctx.site;
    if (!site || !site.losPagina) return res.status(503).type('text/plain').send('Even druk. Probeer het zo opnieuw.');
    let html = site.losPagina({ pad: p.pad, titel: p.titel, beschrijving: p.beschrijving, main: p.main });
    if (tab) html = html.replace('data-tab="start"', `data-tab="${tab}"`);
    const beeld = site.h.bannerBeeld({ naam: tab || 'voet', tab: tab === 'hulp' ? null : tab, kleur: tab === 'hulp' ? 'hulp' : 'voet' });
    html = html.replace('<!--banner-beeld-->', beeld);
    const robots = index && (config.indexeer === undefined ? config.productie : config.indexeer) ? 'index, follow' : 'noindex, follow';
    if (index && (config.indexeer === undefined ? config.productie : config.indexeer)) html = html.replace('content="noindex,follow"', 'content="index,follow"');
    res.status(status).set({ 'Content-Security-Policy': site.csp, 'Content-Language': 'nl', 'Referrer-Policy': 'same-origin',
      'X-Robots-Tag': robots, 'Cache-Control': 'no-store' }).type('html').send(html);
  }
  const h = () => ctx.site.h;
  const naarInloggen = (req, res) => res.redirect(303, `/inloggen?terug=${encodeURIComponent(req.originalUrl.slice(0, 190))}`);

  // ================================================================ contact

  // gedeelde logica van formulier en API: {ok, nr, email} of {fouten}
  async function verstuur(req, b, acc) {
    const fouten = {};
    const o = VC.ONDERWERPEN.find(x => x.k === str(b.onderwerp));
    if (!o) fouten.onderwerp = TEKST.onderwerp;
    const bericht = str(b.bericht).replace(/\r\n/g, '\n').trim();
    if (bericht.length < VC.BERICHT.min) fouten.bericht = bericht ? TEKST.kort : VC.EIGEN.bericht_leeg;
    else if (bericht.length > VC.BERICHT.max) fouten.bericht = TEKST.lang;
    const email = str(b.email).trim().toLowerCase();
    if (email && !geldigAdres(email)) fouten.email = TEKST.email;
    if (Object.keys(fouten).length) return { status: 400, fouten };
    if (str(b.url)) return { status: 400, fouten: { algemeen: VC.EIGEN.opnieuw } };            // honingpot

    const ip = remIp.raak(req.owIp || 'ip');
    const ac = acc ? remAcc.raak(String(acc.id)) : { ok: true, wacht: 0 };
    if (!ip.ok || !ac.ok) {
      const wacht = Math.max(ip.wacht, ac.wacht);
      const min = Math.max(1, Math.ceil(wacht / 60));
      return { status: 429, wacht, fouten: { algemeen: TEKST.rem(min === 1 ? '1 minuut' : `${min} minuten`) } };
    }
    const adres = email || (acc && acc.email) || null;
    const context = { keuze: o.k };
    const extra = [];
    if (o.k === 'inloggen' && str(b.naam).trim()) extra.push(`Gebruikersnaam: ${str(b.naam).trim().slice(0, 32)}`);
    if (o.k === 'speler' && str(b.speler).trim()) extra.push(`Speler: ${str(b.speler).trim().slice(0, 24)}`);
    if (str(b.techniek) === '1' || b.techniek === true) {
      const st = acc ? await lid.stand(ctx.db, acc.id, klok()) : null;
      context.techniek = Object.assign(apparaatVan(req.get('user-agent')), {
        naam: acc ? acc.naam : null, lid: st ? st.tier : null, versie: config.versie || null,
        van: veiligPad(str(b.van), null), scherm: /^\d{2,5}x\d{2,5}$/.test(str(b.scherm)) ? str(b.scherm) : null
      });
    }
    const tekst = (extra.length ? extra.join('\n') + '\n\n' : '') + bericht;
    const nr = await ctx.db.tx(async c => {
      await c.query("INSERT INTO teller (naam, waarde) VALUES ('bericht', 1) ON DUPLICATE KEY UPDATE waarde = waarde + 1");
      const [[r]] = await c.query("SELECT waarde FROM teller WHERE naam = 'bericht'");
      await c.query('INSERT INTO berichten (nr, account_id, email, onderwerp, tekst, context, t) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [Number(r.waarde), acc ? acc.id : null, adres, o.db, tekst.slice(0, 4000), JSON.stringify(context), new Date(klok())]);
      return Number(r.waarde);
    });
    log.info('contactbericht', { nr, onderwerp: o.db, account: acc ? acc.id : null });
    return { ok: true, nr, email: adres ? maskeer(adres) : null };
  }

  app.get('/contact', asyncR(async (req, res) => {
    const acc = await ik(req);
    const k = str(req.query.onderwerp);
    const waarden = { onderwerp: VC.ONDERWERPEN.some(o => o.k === k) ? k : '' };
    const ref = str(req.get('referer'));
    try { const u = new URL(ref); if (u.host === req.get('host')) waarden.van = u.pathname; } catch (e) { /* geen herkomst */ }
    stuur(res, 200, VC.contact(h(), { waarden, fouten: {}, kaart: teken(), email: acc && acc.email ? maskeer(acc.email) : null }), { tab: 'hulp', index: true });
  }));

  app.post('/contact', form, asyncR(async (req, res) => {
    const b = req.body || {};
    const acc = await ik(req);
    const waarden = { onderwerp: str(b.onderwerp), bericht: str(b.bericht).slice(0, 4000), email: str(b.email).slice(0, 254), naam: str(b.naam).slice(0, 32),
      speler: str(b.speler).slice(0, 24), techniek: str(b.techniek) === '1', van: str(b.van).slice(0, 200) };
    const opnieuw = (status, fouten) => stuur(res, status, VC.contact(h(), { waarden, fouten, kaart: teken(), email: acc && acc.email ? maskeer(acc.email) : null }), { tab: 'hulp' });
    if (!ctx.db) return opnieuw(503, { algemeen: VC.EIGEN.druk });
    if (!kaartGoed(str(b.kaart))) return opnieuw(400, { algemeen: VC.EIGEN.opnieuw });
    let r;
    try { r = await verstuur(req, b, acc); } catch (e) {
      log.fout('contact niet opgeslagen', { melding: e.message });
      return opnieuw(500, { algemeen: VC.EIGEN.druk });
    }
    if (!r.ok) { if (r.wacht) res.set('Retry-After', String(r.wacht)); return opnieuw(r.status, r.fouten); }
    stuur(res, 200, VC.contact(h(), { klaar: { nr: `${r.nr}`, email: r.email } }), { tab: 'hulp' });
  }));

  app.post('/api/contact', json, asyncR(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!ctx.db) return res.status(503).json({ fout: VC.EIGEN.druk, code: 'druk' });
    const b = req.body;
    const mag = ['onderwerp', 'bericht', 'email', 'naam', 'speler', 'techniek', 'kaart', 'van', 'scherm', 'url'];
    if (!b || typeof b !== 'object' || Array.isArray(b) || Object.keys(b).some(k => !mag.includes(k))) return res.status(400).json({ fout: TEKST.ongeldig, code: 'ongeldig' });
    if (b.kaart !== undefined && !kaartGoed(str(b.kaart))) return res.status(400).json({ fout: VC.EIGEN.opnieuw, code: 'kaart' });
    const acc = await ik(req);
    const r = await verstuur(req, b, acc);
    if (!r.ok) {
      const [veld, tekst] = Object.entries(r.fouten)[0];
      if (r.wacht) res.set('Retry-After', String(r.wacht));
      return res.status(r.status).json({ fout: tekst, code: r.status === 429 ? 'rem' : 'veld', veld: veld === 'algemeen' ? null : veld, tekst, fouten: r.fouten });
    }
    res.status(201).json({ nr: `H-${r.nr}`, email: r.email });
  }));

  // ================================================================ melden

  // {ok, nr?} of {status, fouten}
  async function meld(req, b, acc) {
    const soort = ['speler', 'naam', 'bug'].includes(str(b.soort)) ? str(b.soort) : 'speler';
    const tekst = str(b.tekst).replace(/\r\n/g, '\n').trim();
    const reden = str(b.reden) || (soort === 'naam' ? 'naam' : '');
    const nu = klok();
    const fouten = {};
    if (tekst.length > VC.MELD_TEKST_MAX) fouten.tekst = VC.EIGEN.meld_tekst_lang;
    let over = null;
    if (soort === 'bug') {
      if (tekst.length < 10) fouten.tekst = VC.EIGEN.meld_bug_kort;
    } else {
      const naam = str(b.over).trim().slice(0, 24);
      if (!naam) fouten.over = VC.EIGEN.meld_naam_leeg;
      else {
        const { straatSleutel } = require('./auth');
        over = (await ctx.db.q('SELECT id, straatnaam FROM accounts WHERE straatnaam_sleutel = ? AND status <> \'verwijderd\'', [straatSleutel(naam)]))[0] || null;
        if (!over) fouten.over = VC.EIGEN.meld_naam_onbekend;
        else if (Number(over.id) === Number(acc.id)) fouten.over = VC.EIGEN.meld_zelf;
      }
      if (!VC.REDENEN.includes(reden)) fouten.reden = VC.EIGEN.meld_reden_leeg;
    }
    if (Object.keys(fouten).length) return { status: 400, fouten };
    if (str(b.url)) return { status: 400, fouten: { algemeen: VC.EIGEN.opnieuw } };

    const sinds = new Date(nu - DAG);
    const [n1] = await ctx.db.q('SELECT COUNT(*) AS n FROM meldingen_speler WHERE melder_id = ? AND t > ?', [acc.id, sinds]);
    const [n2] = await ctx.db.q("SELECT COUNT(*) AS n FROM berichten WHERE account_id = ? AND onderwerp = 'fout' AND t > ? AND JSON_EXTRACT(context, '$.melden') = TRUE", [acc.id, sinds]);
    if (Number(n1.n) + Number(n2.n) >= MELD_PER_DAG) return { status: 429, fouten: { algemeen: TEKST.meld_rem } };
    const p = plek(b.plek);
    if (soort === 'bug') {
      const context = Object.assign({ keuze: 'melden', melden: true, plek: p }, apparaatVan(req.get('user-agent')));
      const nr = await ctx.db.tx(async c => {
        await c.query("INSERT INTO teller (naam, waarde) VALUES ('bericht', 1) ON DUPLICATE KEY UPDATE waarde = waarde + 1");
        const [[r]] = await c.query("SELECT waarde FROM teller WHERE naam = 'bericht'");
        await c.query("INSERT INTO berichten (nr, account_id, email, onderwerp, tekst, context, t) VALUES (?, ?, ?, 'fout', ?, ?, ?)",
          [Number(r.waarde), acc.id, acc.email || null, tekst, JSON.stringify(context), new Date(nu)]);
        return Number(r.waarde);
      });
      return { ok: true, nr };
    }
    const dubbel = await ctx.db.q('SELECT 1 FROM meldingen_speler WHERE melder_id = ? AND over_id = ? AND t > ? LIMIT 1', [acc.id, over.id, sinds]);
    if (dubbel.length) return { status: 409, fouten: { algemeen: TEKST.meld_dubbel } };
    await ctx.db.q('INSERT INTO meldingen_speler (melder_id, over_id, reden, tekst, plek, getoond, t) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [acc.id, over.id, reden, tekst || null, p, JSON.stringify({ straatnaam: over.straatnaam }), new Date(nu)]);
    log.info('speler gemeld', { melder: acc.id, over: Number(over.id) });
    return { ok: true };
  }

  const meldData = (req, extra) => Object.assign({
    soort: ['speler', 'naam', 'bug'].includes(str(req.query.soort || (req.body || {}).soort)) ? str(req.query.soort || (req.body || {}).soort) : 'speler',
    over: str(req.query.over || (req.body || {}).over).trim().slice(0, 24) || null,
    plek: plek(req.query.plek || (req.body || {}).plek),
    terug: veiligPad(str(req.query.terug || (req.body || {}).terug), '/game'),
    kaart: teken(), fouten: {}, waarden: {}
  }, extra);

  app.get('/melden', asyncR(async (req, res) => {
    const acc = await ik(req);
    if (!acc) return naarInloggen(req, res);
    stuur(res, 200, VC.melden(h(), meldData(req)));
  }));

  app.post('/melden', form, asyncR(async (req, res) => {
    const acc = await ik(req);
    if (!acc) return naarInloggen(req, res);
    const b = req.body || {};
    const waarden = { tekst: str(b.tekst).slice(0, 1000), reden: str(b.reden), over: str(b.over).slice(0, 24) };
    // de naam staat vast als hij uit de link kwam; anders (getypt) blijft het veld zichtbaar
    const vast = str(req.query.over) || null;
    if (!kaartGoed(str(b.kaart))) return stuur(res, 400, VC.melden(h(), meldData(req, { over: vast, waarden, fouten: { algemeen: VC.EIGEN.opnieuw } })));
    const r = await meld(req, b, acc);
    if (!r.ok) return stuur(res, r.status, VC.melden(h(), meldData(req, { over: r.fouten.over ? null : (vast || str(b.over).trim() || null), waarden, fouten: r.fouten })));
    stuur(res, 200, VC.melden(h(), meldData(req, { klaar: { nr: r.nr ? `${r.nr}` : null } })));
  }));

  app.post('/api/melden', json, asyncR(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const acc = await ik(req);
    if (!acc) return res.status(401).json(S.NIET_INGELOGD);
    const b = req.body;
    const mag = ['soort', 'over', 'reden', 'tekst', 'plek', 'opdracht'];
    if (!b || typeof b !== 'object' || Array.isArray(b) || Object.keys(b).some(k => !mag.includes(k))) return res.status(400).json({ fout: TEKST.ongeldig, code: 'ongeldig' });
    const r = await meld(req, b, acc);
    if (!r.ok) {
      const [veld, tekst] = Object.entries(r.fouten)[0];
      return res.status(r.status).json({ fout: tekst, code: r.status === 429 ? 'rem' : r.status === 409 ? 'al_gemeld' : 'veld', veld: veld === 'algemeen' ? null : veld, tekst });
    }
    res.status(201).json(Object.assign({ ok: true, tekst: 'Bedankt. We kijken ernaar en laten je weten of we iets hebben gedaan.' }, r.nr ? { nr: `H-${r.nr}` } : {}));
  }));

  // ================================================================ betalen op de site

  app.get('/lidmaatschap/betaald', asyncR(async (req, res) => {
    const acc = await ik(req);
    if (!acc) return naarInloggen(req, res);
    const nu = klok();
    const id = /^\d{1,10}$/.test(str(req.query.betaling)) ? Number(req.query.betaling) : 0;
    let b = id ? (await ctx.db.q('SELECT id, plan, status, pid, gemaakt_op, bewijs_nr, abonnement_id FROM betalingen WHERE id = ? AND account_id = ?', [id, acc.id]))[0] : null;
    const d = { url: req.originalUrl };
    if (!b) d.staat = B.aan ? 'onbekend' : 'uit';
    else {
      if (['nieuw', 'open'].includes(b.status) && b.pid && B.aan) {
        try { await K.verwerk(ctx, b.pid, { nu }); } catch (e) { log.let('betaalstatus niet opgehaald', { betaling: id }); }
        b = (await ctx.db.q('SELECT id, plan, status, pid, gemaakt_op, bewijs_nr, abonnement_id FROM betalingen WHERE id = ?', [id]))[0];
      }
      const plan = PLANNEN[b.plan];
      if (b.status === 'betaald') {
        const st = await lid.stand(ctx.db, acc.id, nu);
        Object.assign(d, { staat: 'betaald', tier: plan ? plan.tierNaam : st.tier, lidnaam: K.lidNaam(plan ? plan.tier : st.tier), tot: st.tot ? datum(st.tot) : '', bewijs: b.bewijs_nr });
        if (b.abonnement_id) {
          const a = (await ctx.db.q("SELECT status, periode_eind, prijs_cent FROM abonnementen WHERE id = ?", [b.abonnement_id]))[0];
          if (a && ['actief', 'achterstand'].includes(a.status)) Object.assign(d, { volgende: datum(ms(a.periode_eind) - K.INCASSO_VOORAF), prijs: K.euro(Number(a.prijs_cent)) });
        }
      } else if (['nieuw', 'open'].includes(b.status)) {
        d.staat = nu - ms(b.gemaakt_op) > UUR ? 'lang' : 'open';
        if (d.staat === 'open') res.set('Refresh', '5');
      } else d.staat = 'mislukt';
    }
    const p = VB.betaald(h(), d);
    stuur(res, d.staat === 'onbekend' ? 404 : 200, p, { tab: 'lidmaatschap' });
  }));

  // lopend lidmaatschap per maand (of opgezegd), voor opzeggen en doorgaan
  async function abonnement(accountId) {
    return (await ctx.db.q(`SELECT a.id, a.status, a.periode_eind, a.prijs_cent, p.tier FROM abonnementen a JOIN plannen p ON p.id = a.plan
      WHERE a.account_id = ? AND a.status IN ('actief','achterstand','opgezegd') ORDER BY a.id DESC LIMIT 1`, [accountId]))[0] || null;
  }
  async function opzegStand(acc, extra) {
    const nu = klok();
    const a = await abonnement(acc.id);
    if (a && a.status !== 'opgezegd') return Object.assign({ staat: 'vraag', lidnaam: K.lidNaam(Number(a.tier)), einddatum: datum(a.periode_eind) }, extra);
    if (a && ms(a.periode_eind) > nu) return Object.assign({ staat: 'opgezegd', lidnaam: K.lidNaam(Number(a.tier)), einddatum: datum(a.periode_eind) }, extra);
    const st = await lid.stand(ctx.db, acc.id, nu);
    if (st.tier !== 'gratis') return Object.assign({ staat: 'geen', lidnaam: K.lidNaam(st.tier), einddatum: st.tot ? datum(st.tot) : '' }, extra);
    return Object.assign({ staat: 'gratis' }, extra);
  }

  app.get('/account/lidmaatschap/opzeggen', asyncR(async (req, res) => {
    const acc = await ik(req);
    if (!acc) return naarInloggen(req, res);
    stuur(res, 200, VB.opzeggen(h(), await opzegStand(acc, { terug: req.query.terug === '1' })));
  }));

  app.post('/account/lidmaatschap/opzeggen', form, asyncR(async (req, res) => {
    const acc = await ik(req);
    if (!acc) return naarInloggen(req, res);
    if (str((req.body || {}).doe) !== 'opzeggen') return res.redirect(303, '/account#lidmaatschap');      // Lid blijven
    try {
      const r = await K.opzeggen(ctx, { accountId: acc.id, nu: klok() });
      log.info('opgezegd op de site', { account: acc.id });
      return res.redirect(303, `/account/lidmaatschap/opzeggen${r.terugbetaling > 0 ? '?terug=1' : ''}`);
    } catch (e) {
      if (!(e instanceof SpelFout)) throw e;
      stuur(res, e.status, VB.opzeggen(h(), await opzegStand(acc, { fout: e.tekst })));
    }
  }));

  app.post('/account/lidmaatschap/doorgaan', form, asyncR(async (req, res) => {
    const acc = await ik(req);
    if (!acc) return naarInloggen(req, res);
    try {
      await K.doorgaan(ctx, { accountId: acc.id, nu: klok() });
      log.info('opzegging teruggedraaid op de site', { account: acc.id });
      return res.redirect(303, '/account?gedaan=lid-door#lidmaatschap');
    } catch (e) {
      if (!(e instanceof SpelFout)) throw e;
      stuur(res, e.status, VB.opzeggen(h(), await opzegStand(acc, { fout: e.tekst })));
    }
  }));

  async function herroepLijst(acc) {
    const nu = klok();
    return (await HR.lijst(ctx, acc.id, nu)).map(x => {
      const plan = PLANNEN[x.plan];
      return {
        betaling: x.betaling, lidnaam: K.lidNaam(plan ? plan.tier : 1), datum_aankoop: datum(x.gekocht), dagen_lid: String(x.dagen_lid),
        terug_bedrag: K.euro(x.terug_cent), bedrag: K.euro(x.bedrag_cent), ingehouden: K.euro(x.bedrag_cent - x.terug_cent),
        datum_herroepen: datum(x.herroepenTot - 1)
      };
    });
  }

  app.get('/account/lidmaatschap/herroepen', asyncR(async (req, res) => {
    const acc = await ik(req);
    if (!acc) return naarInloggen(req, res);
    stuur(res, 200, VB.herroepen(h(), { lijst: await herroepLijst(acc) }));
  }));

  app.post('/account/lidmaatschap/herroepen', form, asyncR(async (req, res) => {
    const acc = await ik(req);
    if (!acc) return naarInloggen(req, res);
    const b = req.body || {};
    const id = /^\d{1,10}$/.test(str(b.betaling)) ? Number(b.betaling) : 0;
    if (str(b.doe) !== 'herroepen' || !id) return res.redirect(303, '/account#lidmaatschap');
    const r = await HR.herroep(ctx, { betalingId: id, accountId: acc.id, bron: 'speler op de site', nu: klok() });
    if (!r.ok) return stuur(res, r.status, VB.herroepen(h(), { lijst: await herroepLijst(acc), fout: r.tekst }));
    stuur(res, 200, VB.herroepen(h(), { klaar: { terug_bedrag: K.euro(r.terug_cent) } }));
  }));

  // ================================================================ beheer: berichten en meldingen

  const beheer = [BEHEER.vereisBeheer(ctx)];
  const gevoelig = [BEHEER.vereisBeheer(ctx), BEHEER.vereisBevestigd(), json];
  const doe = fn => (req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' });
    Promise.resolve().then(() => fn(req, res)).catch(e => (e instanceof SpelFout ? res.status(e.status).json({ fout: e.tekst, code: e.code }) : next(e)));
  };
  const leesJson = x => { if (x == null) return null; if (Buffer.isBuffer(x)) x = x.toString('utf8'); if (typeof x === 'object') return x; try { return JSON.parse(String(x)); } catch (e) { return null; } };
  const kort = (s, n = 280) => (s && s.length > n ? s.slice(0, n) + '…' : s || '');

  // één vorm voor de lijst: {bron, id, sleutel, soort, wat, account, straatnaam, over, tekst, status, t, klaar, melders}
  const alsBericht = r => ({
    bron: 'bericht', id: Number(r.id), sleutel: `bericht/${r.id}`, soort: r.onderwerp, wat: `H-${r.nr} · ${ONDERWERP_NAAM[r.onderwerp] || r.onderwerp}`,
    account: r.account_id == null ? null : Number(r.account_id), straatnaam: r.straatnaam || null, over: null,
    tekst: r.tekst, status: r.status === 'klaar' ? 'klaar' : r.status === 'bezig' ? 'bezig' : 'open', t: ms(r.t), klaar: ms(r.klaar_op), email: r.email || null
  });
  const alsMelding = r => ({
    bron: 'melding', id: Number(r.id), sleutel: `melding/${r.id}`, soort: r.reden, wat: REDEN_NAAM[r.reden] || r.reden,
    account: r.melder_id == null ? null : Number(r.melder_id), straatnaam: r.melder || null,
    over: { id: Number(r.over_id), straatnaam: r.over || (leesJson(r.getoond) || {}).straatnaam || null }, tekst: r.tekst || '', plek: r.plek,
    status: r.klaar_op ? 'klaar' : 'open', t: ms(r.t), klaar: ms(r.klaar_op), besluit: r.besluit, regel: r.regel, melders: Number(r.melders || 1)
  });
  const alsSysteem = r => ({
    bron: 'systeem', id: Number(r.id), sleutel: `systeem/${r.id}`, soort: r.soort, wat: `Systeem · ${r.soort}`,
    account: r.account_id == null ? null : Number(r.account_id), straatnaam: r.straatnaam || null, over: null,
    tekst: r.tekst, status: r.status === 'klaar' ? 'klaar' : r.status === 'bezig' ? 'bezig' : 'open', t: ms(r.t), klaar: null
  });

  const MELDERS = `(SELECT COUNT(DISTINCT x.melder_id) FROM meldingen_speler x WHERE x.over_id = m.over_id AND x.t > m.t - INTERVAL 1 DAY AND x.t < m.t + INTERVAL 1 DAY)`;

  app.get('/api/beheer/meldingen', beheer, doe(async (req, res) => {
    const bron = BRONNEN.includes(str(req.query.bron)) ? str(req.query.bron) : null;
    const status = ['open', 'klaar', 'alles'].includes(str(req.query.status)) ? str(req.query.status) : 'open';
    const uit = [];
    if (!bron || bron === 'bericht') {
      const w = status === 'open' ? "WHERE b.status <> 'klaar'" : status === 'klaar' ? "WHERE b.status = 'klaar'" : '';
      const r = await ctx.db.q(`SELECT b.id, b.nr, b.account_id, a.straatnaam, b.email, b.onderwerp, LEFT(b.tekst, 400) AS tekst, b.status, b.t, b.klaar_op
        FROM berichten b LEFT JOIN accounts a ON a.id = b.account_id ${w} ORDER BY b.t DESC LIMIT 300`);
      uit.push(...r.map(alsBericht).map(x => Object.assign(x, { tekst: kort(x.tekst) })));
    }
    if (!bron || bron === 'melding') {
      const w = status === 'open' ? 'WHERE m.klaar_op IS NULL' : status === 'klaar' ? 'WHERE m.klaar_op IS NOT NULL' : '';
      const r = await ctx.db.q(`SELECT m.id, m.melder_id, am.straatnaam AS melder, m.over_id, ao.straatnaam AS \`over\`, m.reden, m.tekst, m.plek, m.getoond,
        m.besluit, m.regel, m.t, m.klaar_op, ${MELDERS} AS melders
        FROM meldingen_speler m LEFT JOIN accounts am ON am.id = m.melder_id LEFT JOIN accounts ao ON ao.id = m.over_id ${w} ORDER BY m.t DESC LIMIT 300`);
      uit.push(...r.map(alsMelding).map(x => Object.assign(x, { tekst: kort(x.tekst) })));
    }
    if (!bron || bron === 'systeem') {
      const w = status === 'open' ? "WHERE s.status <> 'klaar'" : status === 'klaar' ? "WHERE s.status = 'klaar'" : '';
      const r = await ctx.db.q(`SELECT s.id, s.account_id, a.straatnaam, s.soort, s.tekst, s.status, s.t FROM meldingen s LEFT JOIN accounts a ON a.id = s.account_id
        ${w} ORDER BY s.t DESC LIMIT 300`);
      uit.push(...r.map(alsSysteem).map(x => Object.assign(x, { tekst: kort(x.tekst) })));
    }
    uit.sort((a, b) => b.t - a.t);
    const tel = await ctx.db.q(`SELECT
      (SELECT COUNT(*) FROM berichten WHERE status <> 'klaar') AS berichten,
      (SELECT COUNT(*) FROM meldingen_speler WHERE klaar_op IS NULL) AS meldingen,
      (SELECT COUNT(*) FROM meldingen WHERE status <> 'klaar') AS systeem`);
    res.json({ meldingen: uit, open: { bericht: Number(tel[0].berichten), melding: Number(tel[0].meldingen), systeem: Number(tel[0].systeem) },
      besluiten: BESLUITEN, nu: klok() });
  }));

  async function haal(bron, id) {
    if (bron === 'bericht') {
      const r = (await ctx.db.q(`SELECT b.*, a.straatnaam FROM berichten b LEFT JOIN accounts a ON a.id = b.account_id WHERE b.id = ?`, [id]))[0];
      return r ? Object.assign(alsBericht(r), { context: leesJson(r.context) }) : null;
    }
    if (bron === 'melding') {
      const r = (await ctx.db.q(`SELECT m.*, am.straatnaam AS melder, ao.straatnaam AS \`over\`, ${MELDERS} AS melders FROM meldingen_speler m
        LEFT JOIN accounts am ON am.id = m.melder_id LEFT JOIN accounts ao ON ao.id = m.over_id WHERE m.id = ?`, [id]))[0];
      if (!r) return null;
      const meer = await ctx.db.q(`SELECT m.id, m.reden, m.t, m.klaar_op, m.besluit, am.straatnaam AS melder FROM meldingen_speler m
        LEFT JOIN accounts am ON am.id = m.melder_id WHERE m.over_id = ? AND m.id <> ? ORDER BY m.t DESC LIMIT 30`, [r.over_id, id]);
      return Object.assign(alsMelding(r), { getoond: leesJson(r.getoond),
        eerder: meer.map(x => ({ id: Number(x.id), reden: REDEN_NAAM[x.reden] || x.reden, t: ms(x.t), klaar: ms(x.klaar_op), besluit: x.besluit, melder: x.melder })) });
    }
    const r = (await ctx.db.q('SELECT s.*, a.straatnaam FROM meldingen s LEFT JOIN accounts a ON a.id = s.account_id WHERE s.id = ?', [id]))[0];
    return r ? alsSysteem(r) : null;
  }

  app.get('/api/beheer/meldingen/:bron/:id', beheer, doe(async (req, res) => {
    const bron = req.params.bron;
    const id = /^\d{1,10}$/.test(req.params.id) ? Number(req.params.id) : 0;
    if (!BRONNEN.includes(bron) || !id) throw new SpelFout(400, 'ongeldig', 'Kies een melding.');
    const m = await haal(bron, id);
    if (!m) throw new SpelFout(404, 'geen_melding', 'Deze melding bestaat niet.');
    await BEHEER.logBeheer(ctx.db, req, { actie: 'melding_open', reden: `${bron} ${id} geopend`, accountId: m.over ? m.over.id : m.account, detail: { bron, id } });
    res.json(m);
  }));

  app.post('/api/beheer/meldingen/afhandelen', gevoelig, doe(async (req, res) => {
    const b = req.body;
    if (!b || typeof b !== 'object' || Array.isArray(b) || Object.keys(b).some(k => !['bron', 'id', 'status', 'besluit', 'regel', 'reden'].includes(k))) {
      throw new SpelFout(400, 'ongeldig', TEKST.ongeldig);
    }
    const reden = typeof b.reden === 'string' ? b.reden.trim() : '';
    if (reden.length < 3 || reden.length > 300) throw new SpelFout(400, 'reden', 'Geef een reden van 3 tot 300 tekens.');
    if (!BRONNEN.includes(b.bron) || !Number.isInteger(b.id) || b.id <= 0) throw new SpelFout(400, 'ongeldig', 'Kies een melding.');
    const status = b.status === 'bezig' ? 'bezig' : 'klaar';
    const m = await haal(b.bron, b.id);
    if (!m) throw new SpelFout(404, 'geen_melding', 'Deze melding bestaat niet.');
    const nu = new Date(klok());
    let detail = { bron: b.bron, id: b.id, status };
    if (b.bron === 'melding') {
      if (status !== 'klaar') throw new SpelFout(400, 'ongeldig', 'Een melding over een speler handel je in één keer af.');
      if (!BESLUITEN.includes(b.besluit)) throw new SpelFout(400, 'besluit', 'Kies wat je besloot.');
      const regel = b.regel == null || b.regel === '' ? null : Number(b.regel);
      if (regel !== null && (!Number.isInteger(regel) || regel < 1 || regel > 50)) throw new SpelFout(400, 'regel', 'Kies een regel uit de spelregels.');
      await ctx.db.q('UPDATE meldingen_speler SET besluit = ?, regel = ?, door = ?, klaar_op = ? WHERE id = ?', [b.besluit, regel, req.account.id, nu, b.id]);
      detail = Object.assign(detail, { besluit: b.besluit, regel });
    } else if (b.bron === 'bericht') {
      await ctx.db.q('UPDATE berichten SET status = ?, klaar_op = ? WHERE id = ?', [status, status === 'klaar' ? nu : null, b.id]);
    } else {
      await ctx.db.q('UPDATE meldingen SET status = ? WHERE id = ?', [status, b.id]);
    }
    await BEHEER.logBeheer(ctx.db, req, { actie: status === 'klaar' ? 'melding_af' : 'melding_bezig', reden, accountId: m.over ? m.over.id : m.account, detail });
    res.json({ bron: b.bron, id: b.id, status });
  }));
};

module.exports.meldAdres = meldAdres;
module.exports.maskeer = maskeer;
module.exports.TEKST = TEKST;
