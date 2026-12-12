'use strict';
// Witwassen (M2-04, ontwerp 01 §10, FEITEN §4, D37, D38; advies 01-spel/10 routes 7, 8, 9, 23, 24).
//
//   GET  /api/witwas                              routes met kosten, dagplafond, wat vandaag al ging, lopende rondes
//   POST /api/witwas {route, bedrag, opdracht}    een ronde starten (zaak, kees, kassa, crypto); route auto met {id}
//
// Zwart wordt alleen wit via de server. Eén regel voor alle routes, zodat de oude dubbele afschrijving niet terug kan komen:
//   start:  zwart −bedrag (soort witwas_in), precies één keer; de uitkomst wordt nu getrokken en in witwas.plan bewaard
//   klaar:  bank +wit (soort witwas_uit), precies één keer (uitbetaald_op); verversen of opnieuw vragen verandert niets
// Geen route kost minder dan 12%: ontvangen wit ≤ 0,88 × ingelegd (D37). Bij een mislukte ronde is het minder.
// Route vastgoed (5) loopt via de aankoop van een pand (server/routes/bezit.js), met vastgoed() hieronder.
// Dagplafonds van routes 1 tot 4 × LID.witwasPlafond (1 / 1,25 / 1,5): het volgt de energie van het lid, zodat het deel
// van je buit dat je kunt wassen voor iedereen gelijk is (01 §10). Kosten en risico zijn voor iedereen gelijk.
// Tijden: TIMERS in gedeeld/regels/tijden.js, op de klok van de server. Toeval: crypto (ctx.worp alleen in tests).
//
// Nog niet hier: de minigame "boeken" die de controlekans bij route 1 halveert, en de verdenking van het casino bij de
// kassa (07 §5.4, ontwerp casino). Kassa heeft de timer witwasKassa (30 min × L).

const crypto = require('crypto');
const express = require('express');
const E = require('../../gedeeld/regels/eenheden');
const LID = require('../../gedeeld/regels/lid');
const T = require('../../gedeeld/regels/tijden');
const RANG = require('../../gedeeld/regels/rangen');
const TIJD = require('../../gedeeld/tijd');
const ZAKEN = require('../../gedeeld/data/zaken');
const AUTOS = require('../../gedeeld/data/autos');
const PANDEN = require('../../gedeeld/data/panden');
const opdracht = require('../lib/opdracht');
const tegoed = require('../lib/tegoed');
const lid = require('../lib/lid');
const belasting = require('../lib/belasting');
const VELDEN = require('../lib/velden');
const { SpelFout, rijen, getal } = require('../lib/boek');
const { sessie } = require('../mw/sessie');
const { vereisApparaat } = require('../mw/apparaat');

const json = express.json({ limit: '4kb' });
const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());

// Nooit minder dan 12% kosten: ontvangen wit ≤ 0,88 × ingelegd zwart (FEITEN §4, D37).
const { G } = require('../../gedeeld/grenzen');
const KOSTEN_MIN = Math.round((1 - G.WITWAS_MAX_DEEL) * 100) / 100;   // 0,12
const BEDRAG_MIN = 10000;            // € 100 per ronde

/*
 * De zes routes (01 §10). kosten(o) geeft het kostendeel voor deze speler; plafond(o) het dagplafond in centen
 * (route auto: in auto's). risico = kans op een mislukte ronde.
 */
const ROUTES = Object.freeze({
  zaak: Object.freeze({
    nr: 1, naam: 'Eigen zaak', timer: 'witwasZaak', vanafRang: 0, lid: true,
    KOSTEN: 0.15, HANDEL_PER_NIVEAU: 0.0012, HANDEL_MAX: 0.03,
    CONTROLE: 0.02, BESLAG: 0.40, FIOD: 20
  }),
  kees: Object.freeze({
    nr: 2, naam: 'Ome Kees', timer: 'witwasKees', vanafRang: 2, lid: true,
    KOSTEN: 0.35, BAND_STAP: 0.01, BAND_SOM_I: 1, KOSTEN_LAAGST: 0.25, PLAFOND_I: 1,
    RISICO: 0.03, TERUG: 0.50
  }),
  kassa: Object.freeze({
    nr: 3, naam: 'Fiches wisselen', timer: 'witwasKassa', vanafRang: 2, lid: true, volwassen: true,
    KOSTEN: 0.12, PLAFOND_I: 0.5, VERLIES_MAAL: 20
  }),
  crypto: Object.freeze({
    nr: 4, naam: 'Crypto', timer: 'witwasCrypto', vanafRang: 3, lid: true,
    OPSLAG: 0.08, BEURS: 0.01, KOERS_MAX: 0.08, PLAFOND_I: 0.5, RISICO: 0.04, BOETE: 0.40
  }),
  vastgoed: Object.freeze({
    nr: 5, naam: 'Vastgoed onder de tafel', timer: null, vanafRang: 6, lid: false,
    KOSTEN: 0.12, RISICO: 0.05
  }),
  auto: Object.freeze({
    nr: 6, naam: 'Auto met papieren', timer: 'witwasAuto', vanafRang: 4, lid: false,
    KOSTEN: 0.25, PER_DAG: 2, RISICO: 0.03
  })
});

function veiligeWorp() { return crypto.randomInt(0, 2 ** 32) / 2 ** 32; }

function stuurFout(res, e) {
  res.status(e.status).set('Cache-Control', 'no-store').json(Object.assign({ fout: e.tekst, code: e.code }, e.extra));
}

async function account(c, id, nu) {
  const r = await rijen(c, 'SELECT geboren FROM accounts WHERE id = ?', [id]);
  if (!r.length) throw new SpelFout(404, 'geen_account', 'Dit account bestaat niet.');
  return { tier: await lid.tier(c, id, nu), geboren: r[0].geboren };   // lidmaatschap uit lib/lid.js
}

// 18 jaar vanaf de eerste dag van de maand na de geboortemaand (FEITEN §4, D106). geboren is dag 1 van die maand.
function volwassen(geboren, nu) {
  const g = geboren instanceof Date ? geboren : new Date(String(geboren).slice(0, 10) + 'T00:00:00Z');
  return nu >= Date.UTC(g.getUTCFullYear() + 18, g.getUTCMonth() + 1, 1);
}

// Afgerond kostendeel nooit onder KOSTEN_MIN; wie hier ooit een lager getal invult, krijgt een fout en geen gratis wit.
function eisKosten(k) {
  if (!(k >= KOSTEN_MIN - 1e-12)) throw new Error(`witwaskosten onder 12%: ${k}`);
  return k;
}
// Wit uit een bedrag na kosten, naar beneden afgerond: altijd ≤ 0,88 × bedrag.
function witNa(bedrag, k) { return Math.floor(bedrag * (1 - eisKosten(k))); }

async function zakenVan(c, id) {
  const r = await rijen(c, "SELECT ref, niveau, data FROM bezit WHERE account_id = ? AND soort = 'zaak'", [id]);
  return r.filter(x => ZAKEN.zaak(x.ref));
}

async function handelNiveau(c, id) {
  const r = await rijen(c, "SELECT niveau FROM vaardigheid WHERE account_id = ? AND soort = 'training' AND sleutel = 'handel'", [id]);
  return r.length ? Number(r[0].niveau) : 0;
}

// Wat er al via Ome Kees gewassen is (de band werkt op de som, niet op het aantal rondes; advies 10 route 24).
async function keesSom(c, id) {
  const r = await rijen(c, "SELECT COALESCE(SUM(bedrag), 0) AS som FROM witwas WHERE account_id = ? AND route = 'kees'", [id]);
  return getal(r[0].som);
}

// Kostendeel van een route voor deze speler nu (zonder het koersdeel van crypto, dat bij de start getrokken wordt).
async function kosten(c, id, route, rang) {
  const R = ROUTES[route];
  if (route === 'zaak') return R.KOSTEN - Math.min(R.HANDEL_MAX, (await handelNiveau(c, id)) * R.HANDEL_PER_NIVEAU);
  if (route === 'kees') {
    const stappen = Math.floor((await keesSom(c, id)) / (R.BAND_SOM_I * E.I(rang)));
    return Math.max(R.KOSTEN_LAAGST, R.KOSTEN - stappen * R.BAND_STAP);
  }
  if (route === 'crypto') return Math.max(KOSTEN_MIN, R.OPSLAG + R.BEURS);
  return R.KOSTEN;
}

// Dagplafond in centen (route auto: aantal auto's). lidK = LID.witwasPlafond voor routes 1 tot 4.
async function plafond(c, id, route, rang, tier, nu) {
  const R = ROUTES[route];
  const k = R.lid ? LID.witwasPlafond[tier] : 1;
  if (route === 'zaak') {
    const z = await zakenVan(c, id);
    let cap = 0;
    for (const x of z) cap += ZAKEN.witwasCapaciteit(ZAKEN.zaak(x.ref), Number(x.niveau));
    return Math.floor(cap * k);
  }
  if (route === 'kees' || route === 'crypto') return E.centen(R.PLAFOND_I * E.I(rang) * k);
  if (route === 'kassa') {
    let verlies = 0;
    try {
      const r = await rijen(c, 'SELECT verwacht_verlies FROM casino_speler_dag WHERE account_id = ? AND dag = ?', [id, TIJD.dag(nu)]);
      verlies = r.length ? getal(r[0].verwacht_verlies) : 0;
    } catch (e) { verlies = 0; }
    return Math.min(R.VERLIES_MAAL * verlies, E.centen(R.PLAFOND_I * E.I(rang) * k));
  }
  if (route === 'auto') return R.PER_DAG;
  return 0;
}

// Wat er vandaag (speldag) al via deze route ging: som van de bedragen en het aantal rondes.
async function vandaag(c, id, route, nu) {
  const r = await rijen(c, 'SELECT COALESCE(SUM(bedrag), 0) AS som, COUNT(*) AS n FROM witwas WHERE account_id = ? AND route = ? AND dag = ?',
    [id, route, TIJD.dag(nu)]);
  return { som: getal(r[0].som), aantal: Number(r[0].n) };
}

/*
 * Rondes afronden die op de klok van de server klaar zijn (binnen opdracht.voer, tegoed vergrendeld). Elke ronde boekt
 * één keer: uitbetaald_op wordt in dezelfde transactie gezet. Geeft de afgeronde rondes.
 */
async function afronden(o) {
  const r = await rijen(o.c, `SELECT * FROM witwas WHERE account_id = ? AND status = 'loopt' AND uitbetaald_op IS NULL AND klaar_op <= ?
    ORDER BY klaar_op, id FOR UPDATE`, [o.accountId, new Date(o.nu)]);
  const klaar = [];
  for (const w of r) {
    const plan = belasting.leesJson(w.plan) || { uitkomst: 'gelukt', wit: 0 };
    const ref = 'witwas:' + w.id;
    // het saldo na de boeking meteen in o.tegoed, zodat het antwoord (overzicht) het saldo van ná het afronden toont
    if (plan.wit > 0) o.tegoed.bank = (await o.boek('bank', plan.wit, 'witwas_uit', { ref, detail: { route: w.route, uitkomst: plan.uitkomst } })).saldo;
    if (plan.zwartTerug > 0) o.tegoed.zwart = (await o.boek('zwart', plan.zwartTerug, 'witwas_uit', { ref, detail: { route: w.route, uitkomst: plan.uitkomst } })).saldo;
    if (plan.fiod > 0) {
      await rijen(o.c, `INSERT INTO justitie (account_id, fiod, bijgewerkt_op) VALUES (?, ?, ?)
        ON DUPLICATE KEY UPDATE fiod = fiod + VALUES(fiod), bijgewerkt_op = VALUES(bijgewerkt_op)`, [o.accountId, plan.fiod, new Date(o.nu)]);
    }
    await rijen(o.c, 'UPDATE witwas SET status = ?, uit = ?, uitbetaald_op = ? WHERE id = ?', [plan.uitkomst, plan.wit, new Date(o.nu), w.id]);
    klaar.push({ id: Number(w.id), route: w.route, bedrag: getal(w.bedrag), uitkomst: plan.uitkomst, wit: plan.wit, zwartTerug: plan.zwartTerug || 0 });
  }
  return klaar;
}

function vormRonde(w) {
  const loopt = w.status === 'loopt';
  const plan = belasting.leesJson(w.plan) || {};
  return {
    id: Number(w.id), route: w.route, bedrag: getal(w.bedrag), start: ms(w.start_op), klaar: ms(w.klaar_op), status: w.status,
    verwacht: getal(w.bedrag) - getal(w.kosten),
    // de uitkomst pas als hij geboekt is
    wit: loopt ? null : getal(w.uit), zwartTerug: loopt ? null : (plan.zwartTerug || 0)
  };
}

async function overzicht(o, acc) {
  const id = o.accountId, rang = o.tegoed.rang, nu = o.nu;
  const routes = [];
  const z = await zakenVan(o.c, id);
  const open = await rijen(o.c, "SELECT route FROM witwas WHERE account_id = ? AND status = 'loopt'", [id]);
  for (const naam of Object.keys(ROUTES)) {
    const R = ROUTES[naam];
    let beschikbaar = rang >= R.vanafRang, waarom = beschikbaar ? null : 'rang';
    if (naam === 'zaak' && !z.length) { beschikbaar = false; waarom = 'geen_zaak'; }
    if (naam === 'kassa' && !volwassen(acc.geboren, nu)) { beschikbaar = false; waarom = 'leeftijd'; }
    const k = await kosten(o.c, id, naam, rang);
    const cap = naam === 'vastgoed' ? null : await plafond(o.c, id, naam, rang, acc.tier, nu);
    const al = await vandaag(o.c, id, naam, nu);
    routes.push({
      id: naam, nr: R.nr, naam: R.naam, vanafRang: R.vanafRang, beschikbaar, waarom,
      kosten: k, kostenMax: naam === 'crypto' ? R.OPSLAG + R.BEURS + R.KOERS_MAX : k,
      duurS: R.timer ? T.duur(R.timer, acc.tier) : 0, risico: R.RISICO || (naam === 'zaak' ? R.CONTROLE : 0),
      plafond: cap, vandaag: naam === 'auto' ? al.aantal : al.som,
      ruimte: cap == null ? null : Math.max(0, cap - (naam === 'auto' ? al.aantal : al.som)),
      loopt: open.some(x => x.route === naam)
    });
  }
  const recent = await rijen(o.c, 'SELECT * FROM witwas WHERE account_id = ? ORDER BY id DESC LIMIT 20', [id]);
  return { nu, dagWissel: TIJD.volgendeWissel(nu), routes, rondes: recent.map(vormRonde), tegoed: tegoed.voorBrowser(o.tegoed) };
}

// Een ronde starten (routes zaak, kees, kassa, crypto, auto).
async function start(o, body, worp) {
  const id = o.accountId, nu = o.nu;
  const route = body.route;
  const R = Object.prototype.hasOwnProperty.call(ROUTES, route) ? ROUTES[route] : null;
  if (!R) throw new SpelFout(400, 'ongeldig', 'Deze route ken ik niet.');
  if (route === 'vastgoed') throw new SpelFout(400, 'via_pand', 'Vastgoed onder de tafel gaat bij het kopen van een pand.');
  const acc = await account(o.c, id, o.nu);
  const afgerond = await afronden(o);
  const rang = o.tegoed.rang;
  if (rang < R.vanafRang) {
    throw new SpelFout(403, 'rang_te_laag', `Dit kan pas vanaf ${RANG.RANGEN[R.vanafRang].naam}.`, { rang: R.vanafRang });
  }
  if (R.volwassen && !volwassen(acc.geboren, nu)) throw new SpelFout(403, 'leeftijd', 'Het casino is alleen voor 18 jaar en ouder.');
  const loopt = await rijen(o.c, "SELECT id FROM witwas WHERE account_id = ? AND route = ? AND status = 'loopt' FOR UPDATE", [id, route]);
  if (loopt.length) throw new SpelFout(409, 'loopt', 'Er loopt al een ronde via deze route.', { ronde: Number(loopt[0].id) });

  const cap = await plafond(o.c, id, route, rang, acc.tier, nu);
  const al = await vandaag(o.c, id, route, nu);
  const dag = TIJD.dag(nu);
  const klaarOp = nu + Math.round(T.duur(R.timer, acc.tier) * 1000);
  let bedrag, k, ref = null, autoRij = null;

  if (route === 'auto') {
    if (!Number.isSafeInteger(body.id) || body.id <= 0) throw new SpelFout(400, 'ongeldig', 'Welke auto?');
    const a = await rijen(o.c, "SELECT * FROM bezit WHERE id = ? AND account_id = ? AND soort = 'auto' FOR UPDATE", [body.id, id]);
    if (!a.length) throw new SpelFout(404, 'geen_auto', 'Deze auto staat niet in je garage.');
    const d = belasting.leesJson(a[0].data) || {};
    if (!d.gestolen) throw new SpelFout(409, 'niet_gestolen', 'Deze auto heeft al papieren. Verkopen kan bij Bezit.');
    if (al.aantal + 1 > cap) throw new SpelFout(409, 'plafond', `Vandaag kun je hooguit ${cap} auto’s van papieren voorzien.`, { plafond: cap, vandaag: al.aantal });
    autoRij = a[0];
    bedrag = (await belasting.waarden(o.c, [a[0]], nu))[0];
    ref = String(a[0].id);
    k = R.KOSTEN;
    if (!(bedrag > 0)) throw new SpelFout(409, 'waardeloos', 'Deze auto is niets meer waard.');
  } else {
    bedrag = body.bedrag;
    if (!Number.isSafeInteger(bedrag) || bedrag < BEDRAG_MIN || bedrag > E.PLAFOND_CENT) {
      throw new SpelFout(400, 'ongeldig', 'Kies een bedrag van minstens € 100.', { min: BEDRAG_MIN });
    }
    if (route === 'zaak') {
      const z = await zakenVan(o.c, id);
      if (!z.length) throw new SpelFout(409, 'geen_zaak', 'Hiervoor heb je een eigen zaak nodig.');
      ref = z[0].ref;
    }
    if (al.som + bedrag > cap) {
      throw new SpelFout(409, 'plafond', 'Zoveel kun je vandaag niet meer wassen via deze route.', { plafond: cap, vandaag: al.som, ruimte: Math.max(0, cap - al.som) });
    }
    if (bedrag > o.tegoed.zwart) throw new SpelFout(409, 'te_weinig', 'Zoveel zwart geld heb je niet bij je.', { munt: 'zwart', saldo: o.tegoed.zwart, nodig: bedrag });
    k = await kosten(o.c, id, route, rang);
    if (route === 'crypto') k = Math.max(KOSTEN_MIN, R.OPSLAG + R.BEURS + worp() * R.KOERS_MAX);
  }

  // de uitkomst, nu getrokken en bewaard
  const wit = witNa(bedrag, k);
  let plan = { uitkomst: 'gelukt', wit, zwartTerug: 0, fiod: 0 };
  const w = worp();
  if (route === 'zaak') {
    if (w < R.CONTROLE * Math.min(1, bedrag / Math.max(1, cap))) {
      plan = { uitkomst: 'mislukt', wit: Math.max(0, wit - Math.floor(bedrag * R.BESLAG)), zwartTerug: 0, fiod: R.FIOD, reden: 'controle' };
    }
  } else if (route === 'kees') {
    if (w < R.RISICO) plan = { uitkomst: 'mislukt', wit: 0, zwartTerug: Math.floor(bedrag * R.TERUG), fiod: 0, reden: 'kees_weg' };
  } else if (route === 'crypto') {
    if (w < R.RISICO) plan = { uitkomst: 'mislukt', wit: Math.max(0, wit - Math.floor(bedrag * R.BOETE)), zwartTerug: 0, fiod: 0, reden: 'fiscus' };
  } else if (route === 'auto') {
    if (w < R.RISICO) plan = { uitkomst: 'mislukt', wit: 0, zwartTerug: 0, fiod: 0, reden: 'beslag' };
  }

  const ins = await rijen(o.c, `INSERT INTO witwas (account_id, route, ref, bedrag, kosten, uit, start_op, klaar_op, dag, status, plan)
    VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, 'loopt', ?)`,
  [id, route, ref, bedrag, bedrag - wit, new Date(nu), new Date(klaarOp), dag, JSON.stringify(Object.assign({ kosten: k }, plan))]);
  const rondeId = Number(ins.insertId);

  // precies één afschrijving: het zwart (of de auto) gaat er bij de start af
  if (autoRij) {
    await rijen(o.c, 'DELETE FROM bezit WHERE id = ?', [autoRij.id]);
  } else {
    const b = await o.boek('zwart', -bedrag, 'witwas_in', { ref: 'witwas:' + rondeId, detail: { route } });
    o.tegoed.zwart = b.saldo;
  }

  const ronde = { id: rondeId, route, bedrag, kosten: bedrag - wit, verwacht: wit, start: nu, klaar: klaarOp };
  return Object.assign({ gestart: ronde, afgerond }, await overzicht(o, acc));
}

/*
 * Route 5, aangeroepen door bezit.js bij het kopen van een pand (in dezelfde opdracht). zwart = deel van de koopsom dat
 * zwart betaald wordt (hooguit 30%). Boekt zwart −zwart (witwas_in) en legt de ronde vast. Geeft { gelukt, gedekt }:
 * gedekt = het deel van de koopsom dat het zwart betaalt (88%: de 12% kosten), of 0 als de notaris door de mand valt.
 */
async function vastgoed(o, { pandId, koopsom, zwart }, worp = veiligeWorp) {
  const R = ROUTES.vastgoed;
  if (!Number.isSafeInteger(zwart) || zwart < 0) throw new SpelFout(400, 'ongeldig', 'Dat bedrag klopt niet.');
  if (zwart === 0) return { gelukt: true, gedekt: 0, ronde: null };
  if (o.tegoed.rang < R.vanafRang) throw new SpelFout(403, 'rang_te_laag', `Dit kan pas vanaf ${RANG.RANGEN[R.vanafRang].naam}.`, { rang: R.vanafRang });
  const max = PANDEN.zwartMax(koopsom);
  if (zwart > max) throw new SpelFout(409, 'plafond', 'Hooguit 30% van de koopsom kan zwart.', { plafond: max });
  if (zwart > o.tegoed.zwart) throw new SpelFout(409, 'te_weinig', 'Zoveel zwart geld heb je niet bij je.', { munt: 'zwart', saldo: o.tegoed.zwart, nodig: zwart });
  const gedekt = witNa(zwart, R.KOSTEN);
  const gelukt = !(worp() < R.RISICO);
  const plan = { uitkomst: gelukt ? 'gelukt' : 'mislukt', wit: gelukt ? gedekt : 0, zwartTerug: 0, fiod: 0, kosten: R.KOSTEN, reden: gelukt ? null : 'notaris' };
  const ins = await rijen(o.c, `INSERT INTO witwas (account_id, route, ref, bedrag, kosten, uit, start_op, klaar_op, dag, status, plan, uitbetaald_op)
    VALUES (?, 'vastgoed', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  [o.accountId, pandId, zwart, zwart - gedekt, plan.wit, new Date(o.nu), new Date(o.nu), TIJD.dag(o.nu), plan.uitkomst, JSON.stringify(plan), new Date(o.nu)]);
  const b = await o.boek('zwart', -zwart, 'witwas_in', { ref: 'witwas:' + ins.insertId, detail: { route: 'vastgoed', pand: pandId } });
  o.tegoed.zwart = b.saldo;
  return { gelukt, gedekt: plan.wit, ronde: Number(ins.insertId) };
}

function witwas(app, ctx) {
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
  const worp = () => (typeof ctx.worp === 'function' ? ctx.worp() : veiligeWorp());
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
  const stuur = (res, a) => res.status(200).set('Cache-Control', 'no-store').json(a);

  app.get('/api/witwas', lezen, doe(async (req, res) => {
    const id = speler(req);
    const uit = await opdracht.voer(ctx.db, { accountId: id, sleutel: null, herkomst: 'server', route: 'witwas/bij', nu: klok() }, async o => {
      const afgerond = await afronden(o);
      return Object.assign({ afgerond }, await overzicht(o, await account(o.c, id, o.nu)));
    });
    stuur(res, uit.antwoord);
  }));

  app.post('/api/witwas', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const b = req.body || {};
    VELDEN.eis(b, ['route', 'bedrag', 'id']);
    const uit = await opdracht.voer(ctx.db, {
      accountId: id, sleutel: b.opdracht, herkomst: 'speler', route: 'witwas/start', verzoek: { route: b.route, bedrag: b.bedrag, id: b.id }, nu: klok()
    }, o => start(o, b, worp));
    stuur(res, uit.antwoord);
  }));
}

module.exports = witwas;
module.exports.ROUTES = ROUTES;
module.exports.KOSTEN_MIN = KOSTEN_MIN;
module.exports.afronden = afronden;
module.exports.vastgoed = vastgoed;
module.exports.veiligeWorp = veiligeWorp;
