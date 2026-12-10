'use strict';
// Auto's stelen (M2-10, ontwerp 01 §5, §9.9 en §11, FEITEN §2 en §3.1).
//
//   GET  /api/autos                    pogingen vandaag, wachttijd, garage, kans
//   POST /api/autos/stelen {opdracht}  één poging: de server gooit de dobbelsteen
//
// Een gestolen auto is een rij in `bezit` met soort 'auto', ref = de klasse (gedeeld/data/autos.js), inleg = de basis
// van die klasse in centen en data = { staat, gestolen: true, model: null }. Zo werken de heler, de sloop en witwasroute 6
// (auto met papieren) uit server/routes/bezit.js en witwas.js er meteen mee; dit bestand verkoopt zelf niets.
//
// Regels
// - Vanaf rang 3 (FEITEN §2). Geen energie; wachttijd autoStelen ×L (TIMERS) na elke poging; hooguit PER_DAG pogingen
//   per speldag, voor iedereen gelijk, zodat een lid niet meer per dag kan halen (alleen sneller achter elkaar).
// - Niet in de cel of het ziekenhuis, niet met een volle garage (LID.garage): dan telt de poging niet.
// - Kans = KANS + RIJDEN_KANS × Rijden − hitte / HITTE_DEEL, begrensd. Geslaagd: hitte +HITTE_GELUKT en een auto.
//   Mislukt: hitte +HITTE_MISLUKT en met kans PAK de cel (straf van een kraakklus van je rang, beslag via lib/bron).
// - Welke auto: een van de twee hoogste klassen die op je rang open zijn. De staat wordt zo getrokken dat de waarde
//   (basis × klasse-index van de markt × staat) rond DOEL_W × W(r) / 0,70 ligt: bij de heler levert een poging gemiddeld
//   DOEL_W × W(r) op. Rijden geeft +1% waarde per level (01 §4.3). Nooit meer dan de klasse nieuw waard is.

const crypto = require('crypto');
const express = require('express');
const E = require('../../gedeeld/regels/eenheden');
const M = require('../../gedeeld/regels/misdaden');
const LID = require('../../gedeeld/regels/lid');
const R = require('../../gedeeld/bronnen');
const AUTOS = require('../../gedeeld/data/autos');
const TIJD = require('../../gedeeld/tijd');
const markt = require('../lib/markt');
const opdracht = require('../lib/opdracht');
const tegoed = require('../lib/tegoed');
const bron = require('../lib/bron');
const wacht = require('../lib/wacht');
const { SpelFout, rijen } = require('../lib/boek');
const { sessie } = require('../mw/sessie');
const { vereisApparaat } = require('../mw/apparaat');

const AUTO = Object.freeze({
  VANAF_RANG: 3,
  PER_DAG: 12,
  KANS: 0.65, RIJDEN_KANS: 0.01, HITTE_DEEL: 500, KANS_MIN: 0.05, KANS_MAX: 0.9,
  PAK: 0.3,
  HITTE_GELUKT: 2, HITTE_MISLUKT: 6,
  DOEL_W: 5,
  SPREIDING: [0.6, 1.4],
  RIJDEN_WAARDE: 0.01,
  HOOGSTE_KANS: 0.7,           // kans op de hoogste open klasse, anders de klasse eronder
  STAAT_MIN: 0.0001
});

const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());

async function rijdenVan(q, id) {
  const r = await rijen(q, "SELECT niveau FROM vaardigheid WHERE account_id = ? AND soort = 'training' AND sleutel = 'rijden'", [id]);
  return r.length ? Number(r[0].niveau) : 0;
}

function kans(rijden, hitte) {
  const k = AUTO.KANS + AUTO.RIJDEN_KANS * Math.max(0, Math.min(25, rijden)) - Math.max(0, hitte) / AUTO.HITTE_DEEL;
  return Math.min(AUTO.KANS_MAX, Math.max(AUTO.KANS_MIN, k));
}

// Klasse en staat van een gestolen auto (zonder database). index(id) geeft de klasse-index; worp() in [0, 1).
function trek(r, rijden, index, worp) {
  const open = AUTOS.KLASSEN.filter(k => k.rang <= r);
  const k = open.length > 1 && worp() >= AUTO.HOOGSTE_KANS ? open[open.length - 2] : open[open.length - 1];
  const spreid = AUTO.SPREIDING[0] + (AUTO.SPREIDING[1] - AUTO.SPREIDING[0]) * worp();
  const doel = AUTO.DOEL_W * E.W(r) / AUTOS.A.HELER * spreid * (1 + AUTO.RIJDEN_WAARDE * Math.max(0, Math.min(25, rijden)));
  const nieuw = k.basis * index(k.index);
  const staat = Math.max(AUTO.STAAT_MIN, Math.min(1, Math.floor(doel / nieuw * 10000) / 10000));
  return { klasse: k, staat, waarde: AUTOS.waarde({ basis: k.basis, staat, sinds: 0 }, index(k.index), 0) };
}

async function pogingenOp(q, id, dag) {
  const r = await rijen(q, 'SELECT COUNT(*) AS n FROM auto_poging WHERE account_id = ? AND dag = ?', [id, dag]);
  return Number(r[0].n);
}

async function tierVan(q, id) {
  const r = await rijen(q, 'SELECT tier FROM accounts WHERE id = ?', [id]);
  if (!r.length) throw new SpelFout(404, 'geen_account', 'Dit account bestaat niet.');
  return LID.tier(Number(r[0].tier));
}

async function overzicht(q, id, nu, t, st) {
  const teg = t || await tegoed.lees(q, id);
  const rang = teg ? teg.rang : 0;
  const tier = await tierVan(q, id);
  const b = st || await bron.bekijk(q, id, nu);
  const garage = await rijen(q, "SELECT COUNT(*) AS n FROM bezit WHERE account_id = ? AND soort = 'auto'", [id]);
  return {
    nu, vanafRang: AUTO.VANAF_RANG, open: rang >= AUTO.VANAF_RANG,
    perDag: AUTO.PER_DAG, vandaag: await pogingenOp(q, id, TIJD.dag(nu)), volgendeDag: TIJD.volgendeWissel(nu),
    wachtTot: (await wacht.tot(q, id, 'auto:stelen')) || null,
    garage: { max: LID.garage[tier], bezet: Number(garage[0].n) },
    kans: Math.round(kans(await rijdenVan(q, id), b.hitte.w) * 1000) / 1000,
    tegoed: tegoed.voorBrowser(teg)
  };
}

async function stelen(o, worp) {
  const id = o.accountId;
  if (o.tegoed.rang < AUTO.VANAF_RANG) throw new SpelFout(403, 'rang_te_laag', 'Dit is nog niet voor jou.', { rang: AUTO.VANAF_RANG });
  const st = await bron.laad(o.c, id, o.nu);
  bron.eisVrij(st, o.nu);
  await wacht.eis(o.c, id, 'auto:stelen', o.nu);
  const dag = TIJD.dag(o.nu);
  const al = await pogingenOp(o.c, id, dag);
  if (al >= AUTO.PER_DAG) throw new SpelFout(409, 'plafond', 'Vandaag lukt dit niet meer.', { perDag: AUTO.PER_DAG, tot: TIJD.volgendeWissel(o.nu) });
  const garage = await rijen(o.c, "SELECT id FROM bezit WHERE account_id = ? AND soort = 'auto' FOR UPDATE", [id]);
  if (garage.length >= LID.garage[st.tier]) throw new SpelFout(409, 'garage_vol', 'Je garage is vol.', { max: LID.garage[st.tier] });

  const rijden = await rijdenVan(o.c, id);
  const k = kans(rijden, st.hitte.w);
  const gelukt = worp() < k;
  const uitslag = { gelukt, kans: Math.round(k * 1000) / 1000, auto: null, opgepakt: false, cel: null };
  let bezitId = null;
  if (gelukt) {
    const idx = {};
    for (const kl of AUTOS.KLASSEN) idx[kl.index] = await markt.index(o.c, kl.index);
    const a = trek(o.tegoed.rang, rijden, i => idx[i], worp);
    const r = await rijen(o.c, `INSERT INTO bezit (account_id, soort, ref, inleg, sinds, data) VALUES (?, 'auto', ?, ?, ?, ?)`,
      [id, a.klasse.id, a.klasse.basis, new Date(o.nu), JSON.stringify({ staat: a.staat, gestolen: true, model: null })]);
    bezitId = Number(r.insertId);
    uitslag.auto = { id: bezitId, klasse: a.klasse.id, staat: a.staat, waarde: a.waarde, heler: AUTOS.afzet(a.waarde, 'heler') };
    R.hitteErbij(st, AUTO.HITTE_GELUKT);
  } else {
    R.hitteErbij(st, AUTO.HITTE_MISLUKT);
    if (worp() < AUTO.PAK) {
      const c = await bron.zetCel(o, st, { straf: M.celstraf(o.tegoed.rang, 'kraak'), reden: 'auto' });
      uitslag.opgepakt = true;
      uitslag.cel = { tot: c.celTot, duurS: Math.round(c.duurS), beslag: c.beslag };
    }
  }
  await rijen(o.c, 'INSERT INTO auto_poging (account_id, dag, t, gelukt, bezit_id, uitslag) VALUES (?, ?, ?, ?, ?, ?)',
    [id, dag, new Date(o.nu), gelukt ? 1 : 0, bezitId, JSON.stringify(uitslag)]);
  uitslag.wachtTot = await wacht.zetTimer(o.c, id, 'auto:stelen', 'autoStelen', st.tier, o.nu);
  await bron.bewaar(o.c, id, st, o.nu);
  return Object.assign({ uitslag, bronnen: R.beeld(st, o.nu) }, await overzicht(o.c, id, o.nu, o.tegoed, st));
}

function stuurFout(res, e) {
  res.status(e.status).set('Cache-Control', 'no-store').json(Object.assign({ fout: e.tekst, code: e.code }, e.extra));
}

function autos(app, ctx) {
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
  const worp = () => (typeof ctx.worp === 'function' ? ctx.worp() : crypto.randomInt(0, 2 ** 32) / 2 ** 32);
  const json = express.json({ limit: '4kb' });

  function speler(req) {
    const id = req.account && Number(req.account.id);
    if (!Number.isInteger(id) || id <= 0) throw new SpelFout(401, 'niet_ingelogd', 'Log eerst in.');
    if (!ctx.db) throw new SpelFout(503, 'druk', 'Even druk. Probeer het zo opnieuw.');
    return id;
  }
  const doe = fn => (req, res, next) => {
    res.set('X-OW-Tijd', String(klok()));
    Promise.resolve().then(() => fn(req, res)).catch(e => (e instanceof SpelFout ? stuurFout(res, e) : next(e)));
  };

  app.get('/api/autos', sessie(ctx), doe(async (req, res) => {
    const id = speler(req);
    res.set('Cache-Control', 'no-store').json(await overzicht(ctx.db, id, klok(), null, null));
  }));
  app.post('/api/autos/stelen', sessie(ctx), vereisApparaat(ctx), json, doe(async (req, res) => {
    const id = speler(req);
    const b = req.body || {};
    const uit = await opdracht.voer(ctx.db, { accountId: id, sleutel: b.opdracht, herkomst: 'speler', route: 'autos/stelen', verzoek: {}, nu: klok() },
      o => stelen(o, worp));
    res.set('Cache-Control', 'no-store').json(uit.antwoord);
  }));
}

module.exports = autos;
module.exports.AUTO = AUTO;
module.exports.kans = kans;
module.exports.trek = trek;
