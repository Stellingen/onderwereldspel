'use strict';
// Het klikspel (M1-01, ontwerp 02 §2, §2.4, §3.5, §3.7 en §3.8; BOUWPLAN §3.2 punt 4).
//
//   GET  /b/<naam>.<hash>.<js|css>  een bundel uit het geheugen (server/lib/bundel.js). Hash klopt: een jaar immutable,
//                                   br of gzip naar keuze van de browser, sterke ETag per variant. Onbekende hash: 404
//                                   no-store (nooit immutable op iets wat deze server niet zelf maakte).
//   GET  /game en /game/*           dezelfde HTML (public/klik/game.html) met de opstartgegevens erin; no-store, strikte
//                                   CSP met nonce (mw/veilig.js). Geen sessie: 302 naar /inloggen?terug=<pad>. Verbannen: 403.
//                                   Het apparaat dat het spel opent, wordt het actieve (02 §3.8).
//                                   Een fetch('/game') van het bevroren verhaal (compat.isLijstVerzoek) krijgt de bevroren
//                                   lijst; routes/verhaal.js vangt die al eerder, dit is de tweede deur voor /game/*.
//   GET  /game.html                 301 naar /game
//   GET  /api/spel/opstart          dezelfde opstartgegevens als JSON (na een herstelde verbinding, de proefknop)
//   POST /api/spel/bewaar           {apparaat, rev_basis, stand} → {rev, nu}; stand volgens gedeeld/stand-schema.js
//                                   (422 met het pad bij een fout), ≤ 64 KB, in één transactie met de rev-regel:
//                                   een andere rev geeft 409 {code:'rev', rev, stand} en dan wint de server.
//                                   Alleen vanaf het actieve apparaat (409 ander_apparaat). Dagkopie in spelstand_kopie.
//   POST /api/spel/claim            dit apparaat wordt het actieve ("Hier verder spelen") → {ok, apparaat}
//
// Opstartgegevens: {ik, tegoed, bronnen, wacht, justitie, stand, rev, apparaat, nu, versie, open_tickets, open_rondes,
// bundels}. Elk antwoord van dit bestand heeft X-OW-Tijd (servertijd in ms; ctx.klok() als die er is).
// Een kapotte bundel: in productie start de server niet (exitcode 1, Railway houdt de oude versie); anders toont /game de
// melding met bestand en regel. Bij OW_DEV=1 wordt opnieuw gebundeld als er een bronbestand veranderde.

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const express = require('express');
const { maakBundelaar } = require('../lib/bundel');
const { maakSjabloon, appVer, jsonInScript, escH } = require('../lib/sjabloon');
const tegoedLib = require('../lib/tegoed');
const lid = require('../lib/lid');
const bron = require('../lib/bron');
const wacht = require('../lib/wacht');
const R = require('../../gedeeld/bronnen');
const SCHEMA = require('../../gedeeld/stand-schema');
const TIJD = require('../../gedeeld/tijd');
const compat = require('../verhaal/compat');
const Persoon = require('../../gedeeld/persoon/persoon');
const { stabiel } = require('../lib/opdracht');
// De kast voor de opstart: {aan, toon} (leeg = de basiskleding van je personage)
async function kastVoorOpstart(q, id) {
  try { const k = await require('./winkel').kastVan(q, id); return { aan: k.aan || {}, toon: k.toon || {} }; } catch (e) { return { aan: {}, toon: {} }; }
}
// Vermogensbelasting vooraf: het bedrag dat de nacht van de bank haalt (nooit meer dan er staat) en het moment.
async function belastingVooruit(q, id, rang, nu) {
  const B = require('../lib/belasting');
  const m = await B.morgen(q, id, rang, nu);
  return { bedrag: m.bedrag, vermogen: m.vermogen.totaal, vrijstelling: m.vrijstelling, moment: TIJD.volgendeWissel(nu),
    // het witte geld buiten je betaalrekening (hertest punt 8): Start telt het mee bij "Alles bij elkaar"
    wit: { spaar: m.vermogen.spaar, deposito: m.vermogen.deposito, beleggen: m.vermogen.beleggen } };
}
// { spaar, deposito, beleggen } voor T.wit (opstart en bank); bel = belastingVooruit(...)
const witVan = bel => (bel && bel.wit) || { spaar: 0, deposito: 0, beleggen: 0 };
const S = require('../mw/sessie');
const { claim, apparaatId, vereisApparaat } = require('../mw/apparaat');

const GAME_HTML = path.join(__dirname, '..', '..', 'public', 'klik', 'game.html');
const BUNDEL_URL = /^\/b\/([a-z][a-z0-9-]{0,23})\.([0-9a-f]{10})\.(js|css)$/;
const TERUG = /^\/game(\/[A-Za-z0-9_\-/]*)?$/;
const JAAR = 'public, max-age=31536000, immutable';

const TEKST = {
  gesloten_titel: 'Dit account is gesloten',
  gesloten: reden => `Je kunt met dit account niet meer spelen. Reden: ${reden || 'niet opgegeven'}.`,
  stand: 'Je voortgang kon niet worden opgeslagen. Laad de pagina opnieuw.',
  persoon: 'Je personage klopt niet. Laad de pagina opnieuw.',
  ongeldig: 'Het verzoek klopt niet.',
  druk: 'Even druk. Probeer het zo opnieuw.',
  kapot_titel: 'Het spel kon niet starten',
  kapot: 'Er zit een fout in een bestand van het spel.'
};

// kleine pagina voor fouten op /game, met de nonce van mw/veilig.js (de strikte CSP laat geen stijl zonder nonce toe)
function foutPagina(nonce, titel, tekst, extra = '', knop = { href: '/game', tekst: 'Opnieuw proberen' }) {
  // opmaak met de nonce van deze pagina (binnen de CSP) en een knop terug (speeltest mobiel 15, A2-4)
  return `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><meta name="color-scheme" content="dark light"><title>${escH(titel)} · Onderwereld</title>
<style nonce="${escH(nonce)}">:root{--bg:#08090b;--tekst:#e8e4da;--zacht:#a8a294;--messing:#f2c230;--rand:#2a2c31}
@media (prefers-color-scheme:light){:root{--bg:#f4f1ea;--tekst:#1b1a17;--zacht:#5c574c;--messing:#8a6a00;--rand:#d8d2c4}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--tekst);
font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;padding:16px}
main{width:100%;max-width:520px;border:1px solid var(--rand);border-radius:12px;padding:28px 24px}
h1{font-size:22px;line-height:1.3;margin:0 0 8px}p{margin:0 0 20px;color:var(--zacht)}
.knop{display:inline-block;min-height:44px;padding:11px 20px;border-radius:8px;background:var(--messing);color:#111;font-weight:600;
text-decoration:none}.knop:focus-visible{outline:3px solid var(--tekst);outline-offset:3px}.terug{margin-left:16px;color:var(--messing)}
pre{white-space:pre-wrap;color:#f0a8a0;font-size:13px}</style></head>
<body><main><h1>${escH(titel)}</h1><p>${escH(tekst)}</p>${extra}<a class="knop" href="${escH(knop.href)}">${escH(knop.tekst)}</a>
<a class="terug" href="/">Naar de voorpagina</a></main></body></html>`;
}

function kiesCodering(req, b) {
  const mag = req.acceptsEncodings(['br', 'gzip', 'identity']);
  if (mag === 'br' && b.br) return ['br', b.br];
  if ((mag === 'br' || mag === 'gzip') && b.gz && req.acceptsEncodings('gzip')) return ['gzip', b.gz];
  return ['identity', b.ruw];
}

module.exports = function spel(app, ctx) {
  const cfg = ctx.config || {};
  const log = ctx.log;
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());

  // ---------------------------------------------------------------- bundels en sjabloon, bij het opstarten
  const bundelaar = maakBundelaar({ dev: !!cfg.dev, log });
  try {
    bundelaar.bouw();
  } catch (e) {
    if (cfg.productie) throw e;                 // server start niet: exitcode 1
    bundelaar.fout = e;
    log.fout('bundel kapot', { melding: e.message });
  }
  ctx.bundelaar = bundelaar;

  let sjabloon = null;
  let ver = '';
  let sjabloonStempel = '';
  function zorgSjabloon() {
    if (cfg.dev) bundelaar.vers();
    if (bundelaar.fout) return null;
    const st = fs.statSync(GAME_HTML).mtimeMs + '|' + JSON.stringify(bundelaar.hashes());
    if (sjabloon && st === sjabloonStempel) return sjabloon;
    const tekst = fs.readFileSync(GAME_HTML, 'utf8');
    ver = appVer(bundelaar, [tekst]);
    sjabloon = maakSjabloon(tekst, { bundelaar, ver });
    sjabloonStempel = st;
    ctx.appVer = ver;
    return sjabloon;
  }
  try { zorgSjabloon(); } catch (e) {
    if (cfg.productie) throw e;
    log.fout('sjabloon /game kapot', { melding: e.message });
  }

  // ---------------------------------------------------------------- /b/: bundels
  app.get(BUNDEL_URL, (req, res) => {
    const [, naam, hash, soort] = BUNDEL_URL.exec(req.path);
    if (cfg.dev) bundelaar.vers();
    const b = bundelaar.zoek(naam, hash, soort);
    if (!b) return res.status(404).set('Cache-Control', 'no-store').type('text/plain').send('Niet gevonden');
    const [cod, buf] = kiesCodering(req, b);
    const etag = `"${b.hash}-${cod === 'identity' ? 'id' : cod === 'gzip' ? 'gz' : 'br'}"`;
    res.set({
      'Content-Type': b.type, 'Cache-Control': cfg.dev ? 'no-cache' : JAAR, 'Vary': 'Accept-Encoding', 'ETag': etag,
      'X-Content-Type-Options': 'nosniff'
    });
    if (cod !== 'identity') res.set('Content-Encoding', cod);
    const inm = req.get('if-none-match');
    if (inm && inm.split(',').map(s => s.trim()).includes(etag)) return res.status(304).end();
    res.set('Content-Length', String(buf.length));
    res.status(200).end(req.method === 'HEAD' ? undefined : buf);
  });

  // ---------------------------------------------------------------- opstartgegevens
  async function opstart(req, nu) {
    const db = ctx.db;
    const id = req.account.id;
    const [t, st, w, ss, tickets, rondes, lidNu] = await Promise.all([
      tegoedLib.lees(db, id),
      bron.bekijk(db, id, nu),
      wacht.lees(db, id, nu),
      db.q('SELECT stand, rev FROM spelstand WHERE account_id = ?', [id]),
      db.q("SELECT id, soort, ref, spel, start_op FROM klus_ticket WHERE account_id = ? AND status = 'open'", [id]),
      db.q("SELECT ronde_id, spel FROM casino_ronde WHERE account_id = ? AND status = 'open'", [id]),
      lid.stand(db, id, nu)
    ]);
    const bronnen = R.beeld(st, nu);
    const bel = await belastingVooruit(db, id, t ? t.rang : 0, nu);
    let stand = null;
    if (ss[0]) { try { stand = JSON.parse(ss[0].stand); } catch (e) { stand = null; } }
    const a = req.account;
    const bundels = {};
    for (const b of bundelaar.alle()) {
      if (b.naam === 'kern' || b.naam === 'klik') continue;            // die laadt game.html zelf
      bundels[b.soort === 'css' ? b.naam + '.css' : b.naam] = b.url;   // css onder '<naam>.css' (casino, mg; vraag M4-03)
    }
    return {
      // testfase (OW_TESTFASE=aan): Start en Jij tonen een chip "Testversie"
      testfase: !!cfg.testfase,
      // lidmaatschap uit één plek (lib/lid.js): tier als getal 0..2 zoals de browser het kent, tot in ms
      ik: { straatnaam: a.straatnaam, tier: lidNu.nr, tier_tot: lidNu.tot,
        beheer: a.rol !== 'speler', casino: S.magVanaf(a.geboren, 18, new Date(nu)) },
      tegoed: tegoedLib.voorBrowser(t) || { zwart: 0, kluis: 0, bank: 0, xp: 0, rang: 0 },
      tier: lidNu.nr,
      tier_tot: lidNu.tot,
      bronnen,
      wacht: w,
      justitie: {
        cel_tot: bronnen.cel ? bronnen.cel.tot : null,
        ziekenhuis_tot: bronnen.ziekenhuis ? bronnen.ziekenhuis.tot : null,
        borg: bronnen.cel ? R.borg(st, nu, 'bank') : 0
      },
      verdacht: false,                 // de speler ziet nooit of hij verdacht is; het veld bestaat voor de vorm van T
      stand,
      // de kast van de server (wat je draagt en wat je toont), zodat het personage bij het eerste beeld de juiste kleren heeft
      kast: await kastVoorOpstart(db, id),
      rev: ss[0] ? Number(ss[0].rev) : 0,
      apparaat: apparaatId(req.sessie),
      nu,
      versie: ver,
      open_tickets: tickets.map(k => ({ ticket: k.id, soort: k.soort, ref: k.ref, spel: k.spel, start_op: new Date(k.start_op).getTime() })),
      open_rondes: rondes.map(r => ({ ronde: r.ronde_id, spel: r.spel })),
      // vermogensbelasting van de komende nacht, zodat Start hem aankondigt (speeltest desktop punt 6), en het witte geld
      // buiten je betaalrekening voor "Alles bij elkaar" (T.wit)
      belasting: bel,
      wit: witVan(bel),
      bundels
    };
  }

  const asyncR = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

  // ---------------------------------------------------------------- /game en /game/*
  // het oude bestand wordt niet meer geserveerd (BOUWPLAN §3.3); wie het adres nog heeft, komt in het nieuwe spel
  app.get('/game.html', (req, res) => res.redirect(301, '/game'));
  app.get('/game/jij/lidmaatschap', (req, res) => res.redirect(301, '/game/jij/lid'));      // slotblik S7
  app.get(['/game', '/game/*'], asyncR(async (req, res) => {
    if (compat.isLijstVerzoek(req)) return compat.stuurLijst(req, res);
    const nonce = res.locals.nonce || '';
    res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Vary': 'Sec-Fetch-Dest, Accept' });

    const sj = (() => { try { return zorgSjabloon(); } catch (e) { bundelaar.fout = bundelaar.fout || e; return null; } })();
    if (!sj) {
      const f = bundelaar.fout;
      const extra = !cfg.productie && f ? `<pre>${escH(f.message)}</pre>` : '';
      return res.status(500).type('html').send(foutPagina(nonce, TEKST.kapot_titel, TEKST.kapot, extra));
    }
    if (!ctx.db) return res.status(503).type('html').send(foutPagina(nonce, 'Even druk', TEKST.druk));

    const token = S.leesCookieToken(req, 'spel', cfg);
    const gevonden = token ? await S.zoekSessie(ctx.db, token, 'spel') : null;
    const terug = TERUG.test(req.path) ? req.path : '/game';
    if (!gevonden) {
      if (token) S.wisCookie(res, 'spel', cfg);
      return res.redirect(302, '/inloggen?terug=' + encodeURIComponent(terug));
    }
    if (gevonden.account.status !== 'actief') {
      return res.status(403).type('html').send(foutPagina(nonce, TEKST.gesloten_titel, TEKST.gesloten(gevonden.account.ban_reden), '', { href: '/contact', tekst: 'Contact opnemen' }));
    }
    req.sessie = Object.assign(gevonden.sessie, { token });
    req.account = gevonden.account;
    await claim(ctx.db, req);                    // wie het spel opent, speelt hier (02 §3.8)
    const nu = klok();
    const data = await opstart(req, nu);
    res.set('X-OW-Tijd', String(klok()));
    res.status(200).type('html').send(sj.vul({ NONCE: escH(nonce), OPSTART: jsonInScript(data) }));
  }));

  // ---------------------------------------------------------------- API
  const metDb = (req, res, next) => (ctx.db ? next() : res.status(503).set('X-OW-Tijd', String(klok())).json({ fout: TEKST.druk, code: 'druk' }));
  const tijd = (req, res, next) => { res.set('X-OW-Tijd', String(klok())); next(); };
  const json80 = express.json({ limit: '80kb', type: 'application/json', strict: true });

  app.get('/api/spel/opstart', tijd, metDb, S.sessie(ctx), asyncR(async (req, res) => {
    zorgSjabloon();
    const data = await opstart(req, klok());
    res.set('X-OW-Tijd', String(klok())).json(data);
  }));

  app.post('/api/spel/claim', tijd, metDb, S.sessie(ctx), asyncR(async (req, res) => {
    const id = await claim(ctx.db, req);
    res.set('X-OW-Tijd', String(klok())).json({ ok: true, apparaat: id });
  }));

  const VELDEN = new Set(['apparaat', 'rev_basis', 'stand', 'opdracht']);
  // 02 §8.4: opslaan hooguit 30 per minuut per account (elke keer tot 80 kB en een dagkopie); de schil wacht bij 429
  const bewaarRem = require('../mw/rem').maakTeller({ max: 30 * (cfg.test ? 100 : 1), ms: 60e3 });
  app.post('/api/spel/bewaar', tijd, metDb, S.sessie(ctx), vereisApparaat(ctx), json80, asyncR(async (req, res) => {
    const b = req.body;
    const nee = (status, code, fout, extra) => res.status(status).set('X-OW-Tijd', String(klok())).json(Object.assign({ fout, code }, extra));
    const rem = bewaarRem.raak(String(req.account.id));
    if (!rem.ok) { res.set('Retry-After', String(rem.wacht)); return nee(429, 'rem', 'Even wachten, je voortgang wordt zo bewaard.', { wacht: rem.wacht }); }
    if (!b || typeof b !== 'object' || Array.isArray(b) || Object.keys(b).some(k => !VELDEN.has(k))) return nee(400, 'ongeldig', TEKST.ongeldig);
    if (!Number.isInteger(b.rev_basis) || b.rev_basis < 0) return nee(400, 'ongeldig', TEKST.ongeldig, { veld: 'rev_basis' });
    if (b.apparaat != null && typeof b.apparaat !== 'string') return nee(400, 'ongeldig', TEKST.ongeldig, { veld: 'apparaat' });
    const j = JSON.stringify(b.stand);
    const c = SCHEMA.controleer(b.stand, j);
    if (!c.ok) return nee(422, 'stand', TEKST.stand, { pad: c.pad, reden: c.reden });
    // profiel.char: leeg ({}, nog niet gekozen) of precies een geldig persoon (Persoon.controle); naam en achtergrond
    // zet alleen de server (lib/eerste-dag.js), dus die moeten gelijk blijven aan wat er al staat (zie hieronder)
    const ch = b.stand.profiel.char;
    const charLeeg = Object.keys(ch).length === 0;
    if (!charLeeg) {
      const pc = Persoon.controle(ch);
      if (!pc.ok) return nee(422, 'persoon', TEKST.persoon, { pad: 'profiel.char', fouten: pc.fouten.slice(0, 8) });
    }

    const id = req.account.id;
    const nu = klok();
    const uit = await ctx.db.tx(async v => {
      const [rij] = await v.query('SELECT rev, stand FROM spelstand WHERE account_id = ? FOR UPDATE', [id]);
      const huidig = rij[0] ? Number(rij[0].rev) : 0;
      if (huidig !== b.rev_basis) {
        let stand = null;
        if (rij[0]) { try { stand = JSON.parse(rij[0].stand); } catch (e) { stand = null; } }
        // precies dezelfde inhoud als wat er al staat (herladen: de keepalive van de oude pagina en de klad van de nieuwe
        // zijn hetzelfde): geen conflict, gewoon de rev van de server (verzoek kern A2-4, speeltest desktop punt 15)
        if (stand && stabiel(stand) === stabiel(b.stand)) return { rev: huidig, gelijk: true };
        return { conflict: true, rev: huidig, stand };
      }
      let oudChar = {};
      if (rij[0]) { try { oudChar = (JSON.parse(rij[0].stand).profiel || {}).char || {}; } catch (e) { oudChar = {}; } }
      const oudLeeg = !oudChar || typeof oudChar !== 'object' || Object.keys(oudChar).length === 0;
      // Het personage zet alleen de server (maker, Wie ben jij, kapper, kliniek, tatoeëerder, achtergrond): die rekenen af
      // wat na de eerste 24 uur geld kost. Hier blijft het dus precies wat er staat (misbruikronde 12 dec: via bewaren kon
      // je anders gratis naar de kapper).
      if (oudLeeg ? !charLeeg : (charLeeg || stabiel(ch) !== stabiel(oudChar))) {
        return { persoon: true };
      }
      if (!rij[0]) {
        await v.query(`INSERT INTO spelstand (account_id, versie, stand, bytes, rev, bijgewerkt_op) VALUES (?, ?, ?, ?, 1, ?)`,
          [id, SCHEMA.VERSIE, j, c.bytes, new Date(nu)]);
      } else {
        await v.query(`UPDATE spelstand SET versie = ?, stand = ?, bytes = ?, rev = rev + 1, bijgewerkt_op = ?
          WHERE account_id = ? AND rev = ?`, [SCHEMA.VERSIE, j, c.bytes, new Date(nu), id, b.rev_basis]);
      }
      // dagkopie (7 dagen; opruimen doet de nachttaak): de laatste stand van de speldag
      await v.query(`INSERT INTO spelstand_kopie (account_id, dag, rev, versie, gz) VALUES (?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE rev = VALUES(rev), versie = VALUES(versie), gz = VALUES(gz)`,
        [id, TIJD.dag(nu), b.rev_basis + 1, SCHEMA.VERSIE, zlib.gzipSync(j, { level: 6 })]);
      return { rev: b.rev_basis + 1 };
    });
    if (uit.persoon) return nee(422, 'persoon', TEKST.persoon, { pad: 'profiel.char' });
    if (uit.conflict) return nee(409, 'rev', 'Je stand is ergens anders bijgewerkt. We gaan verder met de nieuwste.', { rev: uit.rev, stand: uit.stand });
    res.set('X-OW-Tijd', String(klok())).json({ rev: uit.rev, nu: klok() });
  }));
};

// na routes/verhaal.js (20): die vangt fetch('/game') van het verhaal als eerste
module.exports.volgorde = 30;
module.exports.belastingVooruit = belastingVooruit;
module.exports.foutPagina = foutPagina;
