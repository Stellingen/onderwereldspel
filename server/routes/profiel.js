'use strict';
// De maker op de server (M3-06; ontwerp 06 §1.3, §5.2, §5.4, §5.5). De regels voor de straatnaam en de 24 uur gratis
// veranderen staan in server/lib/eerste-dag.js (M1-24); dit bestand gebruikt die en voegt toe wat de maker nodig heeft.
//
//   GET  /api/profiel               je eigen personage: {persoon (of null), straatnaam, gratis_tot, gratis, vrij}
//                                   vrij = de velden die je ook na de 24 uur zonder kosten verandert (06 §5.4)
//   POST /api/profiel/persoon       {persoon, straatnaam?, opdracht?} → {rev, stand, persoon, straatnaam, gratis_tot}
//                                   Persoon.controle beslist: een onbekend veld, een ongeldige waarde of iets uit een later
//                                   pakket (nog niet te krijgen) geeft 422 met de fouten. Naam en achtergrond zet de server.
//                                   Binnen 24 uur na het maken van het account is alles gratis. Daarna alleen uitstraling,
//                                   make-up, hoofdbedekking, houding en bril; de rest is betaald werk voor kapper, kliniek of
//                                   tatoeëerder (M3-09) en geeft 402 {code:'betalen', waar}. Een andere straatnaam: na de
//                                   eerste dag eens per 30 dagen (403 naam_te_vroeg met `vanaf`, wachtsleutel ED.NAAM_WACHT,
//                                   gelijk aan /api/persoon), bezet 409 met voorstellen, ongepast of gereserveerd 422.
//                                   Een account zonder personage moet zijn eerste personage met een straatnaam bewaren.
//                                   Hooguit 60 per minuut per account (de maker bewaart vanzelf na een pauze).
//   GET  /api/profiel/:naam         publiek: {straatnaam, persoon, sleutel, aan, toon} van een speler (06 §1.3); 404 als
//                                   de naam niet bestaat of nog geen personage heeft.
// Elk antwoord heeft X-OW-Tijd.

const express = require('express');
const Persoon = require('../../gedeeld/persoon/persoon');
const SCHEMA = require('../../gedeeld/stand-schema');
const ED = require('../lib/eerste-dag');
const TEKST = require('../../public/klik/src/teksten/maker');
const { rijen } = require('../lib/boek');
const { sessie } = require('../mw/sessie');
const { vereisApparaat } = require('../mw/apparaat');
const { maakTeller } = require('../mw/rem');

const json = express.json({ limit: '16kb', type: 'application/json', strict: true });
const VELDEN = new Set(['persoon', 'straatnaam', 'opdracht']);
const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);

// Ook na de 24 uur gratis (06 §5.4): uitstraling, make-up, hoofdbedekking, houding en bril.
const VRIJ = ['lijf.houding', 'gezicht.uitstraling', 'gezicht.lip', 'gezicht.makeup', 'haar.hoofdbedekking', 'kenmerken.bril'];

function lees(o, pad) { let x = o; for (const k of pad.split('.')) { if (!isObj(x)) return undefined; x = x[k]; } return x; }
function zet(o, pad, w) { const d = pad.split('.'); let x = o; for (let i = 0; i < d.length - 1; i++) x = x[d[i]]; x[d[d.length - 1]] = w; }
const kopie = x => JSON.parse(JSON.stringify(x));

// Het nieuwe personage met alles wat ook na 24 uur vrij is teruggezet naar het oude. Is dat gelijk aan het oude, dan
// veranderde alleen iets vrijs. Anders: welke betaalde plek hoort erbij (kapper, tatoeëerder of kliniek).
function betaaldVerschil(oud, nieuw) {
  const x = kopie(nieuw);
  for (const pad of VRIJ) if (pad !== 'kenmerken.bril') zet(x, pad, kopie(lees(oud, pad)));
  x.kenmerken = x.kenmerken.filter(k => k.soort !== 'bril').concat(oud.kenmerken.filter(k => k.soort === 'bril'));
  const a = Persoon.schoon(x), b = Persoon.schoon(oud);
  if (Persoon.sleutel(a) === Persoon.sleutel(b)) return null;
  if (JSON.stringify(a.haar) !== JSON.stringify(b.haar)) return 'kapper';
  const inkt = s => JSON.stringify(s.kenmerken.filter(k => k.soort === 'tattoo' || k.soort === 'piercing').map(k => JSON.stringify(k)).sort());
  const rest = s => Object.assign({}, s, { haar: null, kenmerken: s.kenmerken.filter(k => k.soort !== 'tattoo' && k.soort !== 'piercing').map(k => JSON.stringify(k)).sort() });
  if (inkt(a) !== inkt(b) && JSON.stringify(rest(a)) === JSON.stringify(rest(b))) return 'tatoeeerder';
  return 'kliniek';
}

class Fout extends Error {
  constructor(status, code, tekst, extra) { super(tekst); this.status = status; this.code = code; this.tekst = tekst; this.extra = extra || {}; }
}

async function leesStand(q, id, slot) {
  const [ss] = await rijen(q, `SELECT stand, rev FROM spelstand WHERE account_id = ?${slot ? ' FOR UPDATE' : ''}`, [id]);
  let st = null;
  if (ss) { try { st = JSON.parse(ss.stand); } catch (e) { st = null; } }
  return { ss, stand: SCHEMA.migreer(st) };
}

/*
 * Bewaren in één transactie. lijf = {persoon, straatnaam?}. Geeft {rev, stand, persoon, straatnaam, gratis_tot}.
 */
async function bewaar(db, account, lijf, nu) {
  if (!isObj(lijf.persoon)) throw new Fout(422, 'persoon', TEKST.server.persoon, { fouten: [{ pad: '', reden: 'geen object' }] });
  const gevraagd = typeof lijf.straatnaam === 'string' ? lijf.straatnaam.normalize('NFC').trim() : null;
  if (lijf.straatnaam != null && typeof lijf.straatnaam !== 'string') throw new Fout(400, 'ongeldig', TEKST.server.verzoek);
  if (gevraagd != null) {
    const oordeel = ED.straatnaamOordeel(gevraagd);
    if (oordeel) throw new Fout(422, oordeel, TEKST.naam[oordeel], { voorstel: oordeel === 'vorm' ? [] : await ED.voorstellen(db, gevraagd) });
  }
  return db.tx(async c => {
    const [a] = await rijen(c, 'SELECT straatnaam, straatnaam_sleutel, gemaakt_op FROM accounts WHERE id = ? FOR UPDATE', [account.id]);
    if (!a) throw new Fout(404, 'geen_account', TEKST.server.geenAccount);
    const { ss, stand } = await leesStand(c, account.id, true);
    const had = ED.heeftPersoon(stand) ? Persoon.schoon(stand.profiel.char) : null;
    const tot = ED.gratisTot(a.gemaakt_op);
    const gratis = nu <= tot;
    if (!had && gevraagd == null) throw new Fout(409, 'naam_nodig', TEKST.server.naamNodig);

    // straatnaam: alleen een andere naam kost iets (de eigen naam blijft altijd)
    let naam = a.straatnaam;
    const anders = gevraagd != null && ED.sleutel(gevraagd) !== a.straatnaam_sleutel;
    if (anders) {
      const bezet = await rijen(c, 'SELECT id FROM accounts WHERE straatnaam_sleutel = ?', [ED.sleutel(gevraagd)]);
      if (bezet.length) throw new Fout(409, 'bezet', TEKST.naam.bezet, { voorstel: await ED.voorstellen(c, gevraagd, { zonder: a.straatnaam_sleutel }) });
      naam = gevraagd;
    } else if (gevraagd != null) naam = a.straatnaam;

    // personage: precies volledig en geldig; naam en achtergrond van de server
    const x = Object.assign({}, lijf.persoon, { naam, achtergrond: had ? had.achtergrond : null });
    const ctl = Persoon.controle(x);
    if (!ctl.ok) throw new Fout(422, 'persoon', TEKST.server.persoon, { fouten: ctl.fouten.slice(0, 8) });

    if (had && !gratis) {
      const waar = betaaldVerschil(had, ctl.persoon);
      if (waar) throw new Fout(402, 'betalen', TEKST.server.betalen[waar], { waar });
    }

    // een andere straatnaam: na de eerste dag eens per 30 dagen (FEITEN §4; zelfde wachtsleutel als /api/persoon)
    if (anders && had && !gratis) {
      const [w] = await rijen(c, 'SELECT tot FROM wacht WHERE account_id = ? AND sleutel = ? FOR UPDATE', [account.id, ED.NAAM_WACHT]);
      const vanaf = w ? new Date(w.tot).getTime() : 0;
      if (vanaf > nu) throw new Fout(403, 'naam_te_vroeg', TEKST.server.naamTeVroeg, { vanaf });
      await rijen(c, 'INSERT INTO wacht (account_id, sleutel, tot) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE tot = VALUES(tot)',
        [account.id, ED.NAAM_WACHT, new Date(nu + ED.NAAM_MS)]);
    }

    if (anders) {
      try {
        await rijen(c, 'UPDATE accounts SET straatnaam = ?, straatnaam_sleutel = ? WHERE id = ?', [naam, ED.sleutel(naam), account.id]);
      } catch (e) {
        if (e.errno === 1062) throw new Fout(409, 'bezet', TEKST.naam.bezet, { voorstel: await ED.voorstellen(c, naam, { zonder: a.straatnaam_sleutel }) });
        throw e;
      }
    }

    stand.profiel.char = ctl.persoon;
    stand.profiel.gids = Math.max(stand.profiel.gids | 0, 1);
    const tekst = JSON.stringify(stand);
    const sc = SCHEMA.controleer(stand, tekst);
    if (!sc.ok) throw new Fout(422, 'stand', TEKST.server.stand, { pad: sc.pad });
    let rev;
    if (ss) {
      rev = Number(ss.rev) + 1;
      await rijen(c, 'UPDATE spelstand SET versie = ?, stand = ?, bytes = ?, rev = ?, bijgewerkt_op = ? WHERE account_id = ?',
        [SCHEMA.VERSIE, tekst, sc.bytes, rev, new Date(nu), account.id]);
    } else {
      rev = 1;
      await rijen(c, 'INSERT INTO spelstand (account_id, versie, stand, bytes, rev, bijgewerkt_op) VALUES (?, ?, ?, ?, 1, ?)',
        [account.id, SCHEMA.VERSIE, tekst, sc.bytes, new Date(nu)]);
    }
    return { rev, stand, persoon: ctl.persoon, straatnaam: naam, gratis_tot: tot, eerste: !had };
  });
}

function leesJson(x) { if (x == null) return null; if (typeof x === 'object') return x; try { return JSON.parse(x); } catch (e) { return null; } }

module.exports = function profiel(app, ctx) {
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
  const teller = maakTeller({ max: 60, ms: 60e3, nu: klok });
  const asyncR = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
  const tijd = (req, res, next) => { res.set('X-OW-Tijd', String(klok())); next(); };
  const nee = (res, status, code, fout, extra) => res.status(status).set('X-OW-Tijd', String(klok())).json(Object.assign({ fout, code }, extra));

  app.get('/api/profiel', tijd, sessie(ctx), asyncR(async (req, res) => {
    const { stand } = await leesStand(ctx.db, req.account.id, false);
    const [a] = await rijen(ctx.db, 'SELECT straatnaam, gemaakt_op FROM accounts WHERE id = ?', [req.account.id]);
    const tot = ED.gratisTot(a.gemaakt_op);
    res.set('X-OW-Tijd', String(klok())).json({
      persoon: ED.heeftPersoon(stand) ? Persoon.schoon(stand.profiel.char) : null,
      straatnaam: a.straatnaam, gratis_tot: tot, gratis: klok() <= tot, vrij: VRIJ
    });
  }));

  app.post('/api/profiel/persoon', tijd, sessie(ctx), vereisApparaat(ctx), json, asyncR(async (req, res) => {
    const b = req.body;
    if (!isObj(b) || Object.keys(b).some(k => !VELDEN.has(k))) return nee(res, 400, 'ongeldig', TEKST.server.verzoek);
    const r = teller.raak(req.account.id);
    if (!r.ok) { res.set('Retry-After', String(r.wacht)); return nee(res, 429, 'te_vaak', TEKST.server.teVaak, { wacht: r.wacht }); }
    let uit;
    try {
      uit = await bewaar(ctx.db, req.account, b, klok());
    } catch (e) {
      if (e instanceof Fout) return nee(res, e.status, e.code, e.tekst, e.extra);
      throw e;
    }
    req.account.straatnaam = uit.straatnaam;
    res.set('X-OW-Tijd', String(klok())).json(uit);
  }));

  app.get('/api/profiel/:naam', tijd, sessie(ctx), asyncR(async (req, res) => {
    const n = String(req.params.naam || '').normalize('NFC');
    if (!n || n.length > 40) return nee(res, 400, 'ongeldig', TEKST.server.verzoek);
    // een verwijderd of verbannen account heeft geen openbaar profiel meer (misbruikronde 12 dec)
    const [a] = await rijen(ctx.db, "SELECT id, straatnaam FROM accounts WHERE straatnaam_sleutel = ? AND status = 'actief'", [ED.sleutel(n)]);
    if (!a) return nee(res, 404, 'onbekend', TEKST.server.onbekend);
    const { stand } = await leesStand(ctx.db, a.id, false);
    if (!ED.heeftPersoon(stand)) return nee(res, 404, 'onbekend', TEKST.server.onbekend);
    const persoon = Persoon.schoon(stand.profiel.char);
    let aan = {}, toon = {};
    try {
      const [k] = await rijen(ctx.db, 'SELECT aan, toon FROM kast WHERE account_id = ?', [a.id]);
      if (k) { aan = leesJson(k.aan) || {}; toon = leesJson(k.toon) || {}; }
    } catch (e) { /* geen kast-tabel (M3-07 nog niet gemigreerd): zonder kleding */ }
    // statusbezit: titel en rand van het duurste ding (gedeeld/data/status.js)
    const st = await rijen(ctx.db, "SELECT ref FROM bezit WHERE account_id = ? AND soort = 'status'", [a.id]);
    const h = require('../../gedeeld/data/status').hoogste(st.map(x => x.ref));
    res.set('X-OW-Tijd', String(klok())).json({ straatnaam: a.straatnaam, persoon, sleutel: Persoon.sleutel(persoon), aan, toon,
      titel: h ? h.titel : null, rand: h ? h.rand : null });
  }));
};

module.exports.VRIJ = VRIJ;
module.exports.betaaldVerschil = betaaldVerschil;
