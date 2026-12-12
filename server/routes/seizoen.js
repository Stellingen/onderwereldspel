'use strict';
// Seizoen en gebeurtenissen (M2-07, ontwerp 01 §2.1, advies 01-spel/06 §3.5 en §3.6, FEITEN §1).
//
//   GET  /api/seizoen                                  seizoen (nummer, naam, week 1-8, begin, eind), punten, treden
//   POST /api/seizoen/ophalen {trede, opdracht}        beloning van een behaalde trede
//   GET  /api/gebeurtenissen                           wat nu geldt en wat aangekondigd is (nieuwsbalk)
//
// Seizoen: 8 weken vanaf maandag 05:00, data vooraf bekend (gedeeld/data/doelen.js seizoen). Eén spoor van 50 treden à
// 60 punten voor iedereen, geen betaald spoor en geen reset van rang, geld of bezit. Punten komen uit dagdoelen (10 per
// doel, 10 voor alle drie) en contracten (60, plus 40 voor alle drie), met de inhaalbonus: wie achterloopt, krijgt dubbel
// tot hij weer bij is. Elke toekenning staat in seizoen_punt met een unieke bron, dus nooit dubbel.
// Treden worden opgehaald; geld (wit) valt onder het weekplafond van routes/doelen.js. Een trede van een voorbij seizoen
// die gehaald maar niet opgehaald is, kan nog worden opgehaald (wegblijven kost niets).

const D = require('../../gedeeld/data/doelen');
const tegoed = require('../lib/tegoed');
const { SpelFout, rijen } = require('../lib/boek');
const doelen = require('./doelen');
const gebeurtenis = require('../taken/gebeurtenis');


async function stand(c, accountId, nr) {
  const p = await rijen(c, 'SELECT COALESCE(SUM(punten), 0) AS p FROM seizoen_punt WHERE account_id = ? AND seizoen = ?', [accountId, nr]);
  const t = await rijen(c, 'SELECT trede, opgehaald_op, beloning FROM seizoen_trede WHERE account_id = ? AND seizoen = ? ORDER BY trede', [accountId, nr]);
  const punten = Number(p[0].p);
  return { punten, treden: Math.min(D.G.TREDEN, Math.floor(punten / D.G.TREDE_PUNTEN)), opgehaald: t.map(x => Number(x.trede)) };
}

async function overzicht(o) {
  const s = D.seizoen(o.nu);
  const st = await stand(o.c, o.accountId, s.nr);
  const rang = o.tegoed.rang;
  const spoor = [];
  for (let t = 1; t <= D.G.TREDEN; t++) {
    const b = D.trede(t, rang);
    spoor.push({ trede: t, soort: b.soort, geld: b.geld, gehaald: t <= st.treden, opgehaald: st.opgehaald.includes(t) });
  }
  const verwacht = Math.max(0, s.week - 1) * D.G.INHAAL_PER_WEEK;
  const volgend = D.seizoen(s.eind);
  return {
    nu: o.nu,
    seizoen: { nr: s.nr, naam: s.naam, week: s.week, weken: D.G.SEIZOEN_WEKEN, begin: s.begin, eind: s.eind },
    volgende: { nr: volgend.nr, naam: volgend.naam, begin: volgend.begin },
    punten: st.punten, treden: st.treden, tredePunten: D.G.TREDE_PUNTEN, inhaal: st.treden < verwacht,
    spoor,
    plafond: await doelen.ruimte(o.c, o.accountId, rang, o.nu)
  };
}

async function ophalen(o, body) {
  const t = Number(body.trede);
  if (!Number.isInteger(t) || t < 1 || t > D.G.TREDEN) throw new SpelFout(400, 'ongeldig', 'Deze trede ken ik niet.');
  const nr = body.seizoen == null ? D.seizoen(o.nu).nr : Number(body.seizoen);
  if (!Number.isInteger(nr) || nr > D.seizoen(o.nu).nr) throw new SpelFout(400, 'ongeldig', 'Dit seizoen ken ik niet.');
  const st = await stand(o.c, o.accountId, nr);
  if (st.opgehaald.includes(t)) throw new SpelFout(409, 'al_opgehaald', 'Dit heb je al opgehaald.');
  if (t > st.treden) throw new SpelFout(409, 'niet_af', 'Deze trede heb je nog niet.');
  // de rang van het moment dat de punten de trede haalden (misbruikronde 12 dec: niet die van het ophalen)
  const pr = await rijen(o.c, 'SELECT punten, t FROM seizoen_punt WHERE account_id = ? AND seizoen = ? ORDER BY t, bron', [o.accountId, nr]);
  let som = 0, gehaald = o.nu;
  for (const x of pr) { som += Number(x.punten); if (som >= t * D.G.TREDE_PUNTEN) { gehaald = new Date(x.t).getTime(); break; } }
  const b = D.trede(t, await doelen.rangOp(o.c, o.accountId, gehaald, o.tegoed.rang));
  const uit = await doelen.geefBeloning(o, { geld: b.geld }, 'seizoen', `seizoen:${nr}:${t}`, null);
  const r = await rijen(o.c, 'INSERT IGNORE INTO seizoen_trede (account_id, seizoen, trede, opgehaald_op, beloning) VALUES (?, ?, ?, ?, ?)',
    [o.accountId, nr, t, new Date(o.nu), JSON.stringify({ soort: b.soort, geld: uit.geld })]);
  if (!r.affectedRows) throw new SpelFout(409, 'al_opgehaald', 'Dit heb je al opgehaald.');
  return Object.assign({ opgehaald: { seizoen: nr, trede: t, soort: b.soort, geld: uit.geld } }, await overzicht(o),
    { tegoed: tegoed.voorBrowser(o.tegoed) });
}

function seizoen(app, ctx) {
  const r = doelen.maakRouter(ctx);
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());

  app.get('/api/seizoen', r.lezen, r.doe(async (req, res) => {
    const id = r.speler(req);
    const uit = await r.server(id, 'seizoen/kijk', o => overzicht(o));
    r.stuur(res, uit.antwoord);
  }));

  app.post('/api/seizoen/ophalen', r.schrijven, r.doe(async (req, res) => {
    const id = r.speler(req);
    const b = req.body || {};
    const uit = await r.voer(id, b, 'seizoen/ophalen', { trede: b.trede, seizoen: b.seizoen }, o => ophalen(o, b));
    r.stuur(res, uit.antwoord);
  }));

  app.get('/api/gebeurtenissen', r.lezen, r.doe(async (req, res) => {
    r.speler(req);
    const nu = klok();
    const lijst = await gebeurtenis.aangekondigd(ctx.db, nu);
    r.stuur(res, { nu, actief: lijst.filter(g => g.start <= nu), straks: lijst.filter(g => g.start > nu) });
  }));
}

module.exports = seizoen;
module.exports.overzicht = overzicht;
