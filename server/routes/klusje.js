'use strict';
// Werk: baantjes die tijd kosten in plaats van energie (M2-10, ontwerp 01 §5 en §11, FEITEN §3.1, advies 01-spel/02 §3.2).
//
//   GET  /api/klusje                                   plekken, lopende diensten, uren vandaag, de baantjes met loon per uur
//   POST /api/klusje/start   {baantje, uren, opdracht} een dienst starten van 1, 2, 4 of 8 uur (TIMERS.baantje)
//   POST /api/klusje/ophalen {opdracht}                het loon van alle afgelopen diensten naar de bank
//   POST /api/klusje/stoppen {id, opdracht}            een lopende dienst stoppen: loon naar rato van de gewerkte tijd
//
// Regels
// - Een dienst kost geen energie en loopt door als je weg bent. De duur is vast (geen lidfactor) en loopt op de klok van
//   de server; wat de browser over tijd meestuurt, telt nergens. Te vroeg ophalen geeft niets.
// - Loon = LOON_W × W(r) per uur × de lijn van het lidmaatschap (100 / 120 / 140%, LID.loon), wit, naar de bank; r is de
//   rang bij de start en het bedrag ligt bij de start vast.
// - Plekken: LID.baantjes (1 / 1 / 2). Dat is gemak; het plafond in uren per speldag (UREN_PER_DAG) is voor iedereen
//   gelijk, zodat een tweede plek nooit meer loon per dag oplevert. Ook een gestopte dienst telt met zijn volle uren mee
//   in dat plafond, zodat starten en stoppen niets oplevert.
// - Stoppen betaalt floor(loon × gewerkt / duur): nooit meer dan uitdienen.
// - Niet starten in de cel of het ziekenhuis; een lopende dienst loopt gewoon door.
// Elke POST loopt door lib/opdracht.js: zelfde sleutel = zelfde antwoord, één boeking.

const express = require('express');
const E = require('../../gedeeld/regels/eenheden');
const LID = require('../../gedeeld/regels/lid');
const T = require('../../gedeeld/regels/tijden');
const TIJD = require('../../gedeeld/tijd');
const opdracht = require('../lib/opdracht');
const tegoed = require('../lib/tegoed');
const bron = require('../lib/bron');
const VELDEN = require('../lib/velden');
const lid = require('../lib/lid');
const { SpelFout, rijen, getal } = require('../lib/boek');
const { sessie } = require('../mw/sessie');
const { vereisApparaat } = require('../mw/apparaat');

const UUR_MS = 3600 * 1000;

// Vaste getallen van het werk. Ontwerp 01 §11: 10 baantjes, loon 9 × W(r) per uur (8,3 sinds M2-25). Het plafond in uren
// per speldag is gelijk voor iedereen: 14 (een lange en een halve dienst, en 2 uur over); was 16, verlaagd zodat klussen
// voor de gelegenheidsspeler minstens 43% van zijn inkomen blijven (FEITEN §13, integrator 12 dec).
const WERK = Object.freeze({
  LOON_W: 8.3,
  UREN_PER_DAG: 14,
  UREN: Object.freeze(T.TIMERS.baantje.keuzes.map(s => s / 3600))
});

// [id, vanaf rang]. Namen en teksten horen bij de schermen (M2-18), niet hier.
const BAANTJES = Object.freeze([
  ['b01', 0], ['b02', 0], ['b03', 1], ['b04', 2], ['b05', 4], ['b06', 6], ['b07', 8], ['b08', 10], ['b09', 12], ['b10', 14]
].map(([id, rang]) => Object.freeze({ id, rang })));
const baantje = id => BAANTJES.find(b => b.id === id) || null;

const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());

// Loon in hele centen voor een dienst van `uren` uur op rang r, maal de lijn van het lidmaatschap (100 / 120 / 140%).
function loon(r, uren, tier) { return E.centen(WERK.LOON_W * E.W(r) * uren * LID.loon[LID.tier(tier)]); }
// Loon per uur (weergave).
function loonPerUur(r, tier) { return E.centen(WERK.LOON_W * E.W(r) * LID.loon[LID.tier(tier)]); }
// Naar rato: nooit meer dan het volle loon, altijd naar beneden.
function naarRato(totaal, gewerktMs, duurMs) {
  if (!(gewerktMs > 0)) return 0;
  if (gewerktMs >= duurMs) return totaal;
  return Math.floor(totaal * gewerktMs / duurMs);
}

// lidmaatschap uit één plek (lib/lid.js), nooit de kopie accounts.tier (misbruikronde 12 dec)
async function tierVan(q, id, nu) { return lid.tier(q, id, nu); }

async function urenOp(q, id, dag) {
  const r = await rijen(q, 'SELECT COALESCE(SUM(uren), 0) AS n FROM baantje WHERE account_id = ? AND dag = ?', [id, dag]);
  return Number(r[0].n);
}

// Alle afgelopen diensten van deze speler uitbetalen (binnen opdracht.voer). Geeft [{id, ref, loon}].
async function betaalAf(o) {
  const r = await rijen(o.c, "SELECT * FROM baantje WHERE account_id = ? AND status = 'loopt' AND klaar_op <= ? FOR UPDATE",
    [o.accountId, new Date(o.nu)]);
  const uit = [];
  for (const b of r) {
    const bedrag = getal(b.loon) - getal(b.betaald);
    if (bedrag > 0) {
      const x = await o.boek('bank', bedrag, 'baantje', { ref: 'baantje:' + b.id, detail: { baantje: b.ref, uren: Number(b.uren) } });
      o.tegoed.bank = x.saldo;
    }
    await rijen(o.c, "UPDATE baantje SET status = 'klaar', betaald = loon, betaald_op = ? WHERE id = ?", [new Date(o.nu), b.id]);
    uit.push({ id: Number(b.id), baantje: b.ref, loon: bedrag });
  }
  return uit;
}

// Wat de browser ziet (zonder slot; binnen een opdracht ziet hij de eigen wijzigingen).
async function overzicht(q, id, nu, t) {
  const tier = await tierVan(q, id, nu);
  const rang = t ? t.rang : ((await tegoed.lees(q, id)) || { rang: 0 }).rang;
  const lopend = await rijen(q, "SELECT * FROM baantje WHERE account_id = ? AND status = 'loopt' ORDER BY plek", [id]);
  const dag = TIJD.dag(nu);
  return {
    nu, plekken: LID.baantjes[tier], urenPerDag: WERK.UREN_PER_DAG, urenVandaag: await urenOp(q, id, dag),
    volgendeDag: TIJD.volgendeWissel(nu), keuzes: WERK.UREN.slice(), loonPerUur: loonPerUur(rang, tier), lijn: LID.procent(tier),
    baantjes: BAANTJES.map(b => ({ id: b.id, vanafRang: b.rang, open: rang >= b.rang })),
    lopend: lopend.map(b => ({
      id: Number(b.id), plek: Number(b.plek), baantje: b.ref, uren: Number(b.uren), loon: getal(b.loon),
      start: ms(b.start_op), klaar: ms(b.klaar_op), afgelopen: ms(b.klaar_op) <= nu
    })),
    tegoed: t ? tegoed.voorBrowser(t) : tegoed.voorBrowser(await tegoed.lees(q, id))
  };
}

async function start(o, body) {
  const id = o.accountId;
  const b = baantje(body.baantje);
  if (!b) throw new SpelFout(404, 'onbekend_baantje', 'Dit baantje bestaat niet.');
  const uren = body.uren;
  if (!WERK.UREN.includes(uren)) throw new SpelFout(400, 'ongeldig', 'Kies 1, 2, 4 of 8 uur.', { keuzes: WERK.UREN.slice() });
  if (o.tegoed.rang < b.rang) throw new SpelFout(403, 'rang_te_laag', 'Dit baantje is nog niet voor jou.', { rang: b.rang });
  const st = await bron.laad(o.c, id, o.nu);
  bron.eisVrij(st, o.nu);
  const betaald = await betaalAf(o);

  const tier = st.tier;
  const plekken = LID.baantjes[tier];
  const bezet = await rijen(o.c, "SELECT plek FROM baantje WHERE account_id = ? AND status = 'loopt' FOR UPDATE", [id]);
  const vrij = [];
  for (let p = 1; p <= plekken; p++) if (!bezet.some(x => Number(x.plek) === p)) vrij.push(p);
  if (!vrij.length) throw new SpelFout(409, 'plek_bezet', 'Je bent al aan het werk.', { plekken });

  const dag = TIJD.dag(o.nu);
  const al = await urenOp(o.c, id, dag);
  if (al + uren > WERK.UREN_PER_DAG) {
    throw new SpelFout(409, 'plafond', 'Vandaag kun je niet meer uren werken.',
      { urenPerDag: WERK.UREN_PER_DAG, urenVandaag: al, tot: TIJD.volgendeWissel(o.nu) });
  }
  const duurMs = Math.round(T.duur('baantje', tier, { basis: uren * 3600 }) * 1000);
  const bedrag = loon(o.tegoed.rang, uren, tier);
  const r = await rijen(o.c, `INSERT INTO baantje (account_id, plek, ref, rang, uren, dag, loon, start_op, klaar_op)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, [id, vrij[0], b.id, o.tegoed.rang, uren, dag, bedrag, new Date(o.nu), new Date(o.nu + duurMs)]);
  await bron.bewaar(o.c, id, st, o.nu);
  return Object.assign({ gestart: { id: Number(r.insertId), plek: vrij[0], baantje: b.id, uren, loon: bedrag, klaar: o.nu + duurMs }, betaald },
    await overzicht(o.c, id, o.nu, o.tegoed));
}

async function ophalen(o) {
  const betaald = await betaalAf(o);
  const open = await rijen(o.c, "SELECT MIN(klaar_op) AS t FROM baantje WHERE account_id = ? AND status = 'loopt'", [o.accountId]);
  if (!betaald.length) {
    throw new SpelFout(409, 'nog_niet', 'Er is nog geen loon om op te halen.', { klaar: ms(open[0].t) });
  }
  return Object.assign({ betaald }, await overzicht(o.c, o.accountId, o.nu, o.tegoed));
}

async function stoppen(o, body) {
  if (!Number.isSafeInteger(body.id) || body.id <= 0) throw new SpelFout(400, 'ongeldig', 'Welke dienst?');
  const r = (await rijen(o.c, 'SELECT * FROM baantje WHERE id = ? AND account_id = ? FOR UPDATE', [body.id, o.accountId]))[0];
  if (!r) throw new SpelFout(404, 'geen_dienst', 'Deze dienst ken ik niet.');
  if (r.status !== 'loopt') throw new SpelFout(409, 'al_klaar', 'Deze dienst is al voorbij.');
  const begin = ms(r.start_op), eind = ms(r.klaar_op);
  if (eind <= o.nu) {                                         // al afgelopen: gewoon uitbetalen
    const betaald = await betaalAf(o);
    return Object.assign({ betaald, gestopt: null }, await overzicht(o.c, o.accountId, o.nu, o.tegoed));
  }
  const bedrag = naarRato(getal(r.loon), o.nu - begin, eind - begin);
  if (bedrag > 0) {
    const x = await o.boek('bank', bedrag, 'baantje', { ref: 'baantje:' + r.id, detail: { baantje: r.ref, uren: Number(r.uren), gestopt: true } });
    o.tegoed.bank = x.saldo;
  }
  await rijen(o.c, "UPDATE baantje SET status = 'gestopt', betaald = ?, betaald_op = ? WHERE id = ?", [bedrag, new Date(o.nu), r.id]);
  return Object.assign({ gestopt: { id: Number(r.id), loon: bedrag }, betaald: [] }, await overzicht(o.c, o.accountId, o.nu, o.tegoed));
}

function stuurFout(res, e) {
  res.status(e.status).set('Cache-Control', 'no-store').json(Object.assign({ fout: e.tekst, code: e.code }, e.extra));
}

function klusje(app, ctx) {
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
  const json = express.json({ limit: '4kb' });
  const lezen = [sessie(ctx)];
  const schrijven = [sessie(ctx), vereisApparaat(ctx), json];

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
  const post = (pad, route, velden, fn) => app.post(pad, schrijven, doe(async (req, res) => {
    const id = speler(req);
    const b = req.body || {};
    const verzoek = {};
    for (const v of velden) verzoek[v] = b[v];
    VELDEN.eis(b, velden);
    const uit = await opdracht.voer(ctx.db, { accountId: id, sleutel: b.opdracht, herkomst: 'speler', route, verzoek, nu: klok() },
      o => fn(o, b));
    res.set('Cache-Control', 'no-store').json(uit.antwoord);
  }));

  app.get('/api/klusje', lezen, doe(async (req, res) => {
    const id = speler(req);
    res.set('Cache-Control', 'no-store').json(await overzicht(ctx.db, id, klok(), null));
  }));
  post('/api/klusje/start', 'klusje/start', ['baantje', 'uren'], start);
  post('/api/klusje/ophalen', 'klusje/ophalen', [], o => ophalen(o));
  post('/api/klusje/stoppen', 'klusje/stoppen', ['id'], stoppen);
}

module.exports = klusje;
module.exports.WERK = WERK;
module.exports.BAANTJES = BAANTJES;
module.exports.loon = loon;
module.exports.naarRato = naarRato;
