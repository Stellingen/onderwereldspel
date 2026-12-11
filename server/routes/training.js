'use strict';
// Training en opkikkers (M1-26, ontwerp 01 §4.1 en §4.3, FEITEN §3.1).
//
//   GET  /api/training                                 levels, plekken met wat er loopt en de wachtrij, prijzen, opkikkers
//   POST /api/training/start {vaardigheid, plek?, opdracht}   een level bestellen: zwart eraf, op een vrije plek of in de rij
//   POST /api/training/opkikker {soort, opdracht}      koffie, broodje, sauna (zwart) of thuis uitrusten (gratis)
//
// Training: een level van L naar L + 1 duurt TIMERS.training (10 × (1 + L/4) min ×L) en kost V.prijs(L), vooraf betaald.
// Plekken en wachtrij per plek komen uit LID (1/0, 2/1, 3/2). Een bestelling gaat naar een vrije plek (start meteen) of
// achter in de rij van een plek; de rij start vanzelf op het moment dat de vorige klaar is. Alle tijden zijn die van de
// server (ctx.klok() als die er is, anders Date.now()); wat de browser over tijd meestuurt, telt nergens.
// Afronden gebeurt bij elke vraag van deze speler (bijwerken): elke level die op de klok van de server klaar is, gaat in
// `vaardigheid` en geeft 10 × X(r) XP zonder energie (daggrens uit rangen.js). bijwerken() is ook los te gebruiken.
//
// Opkikkers: samen hooguit 180 energie per speldag (05:00); koffie 4×, broodje 2×, sauna 1× per dag, elk met zijn eigen
// wachttijd (TIMERS), prijs 0,5 × W(r) per punt in zwart. Thuis uitrusten: gratis, een deel van de tank plus gezondheid,
// nooit boven de tank. Een opkikker die boven het dagmaximum zou komen, wordt geweigerd. Niet in de cel of het ziekenhuis.
//
// Elke POST loopt door lib/opdracht.js: zelfde sleutel = zelfde antwoord, één boeking. GET rondt af met een opdracht van
// de server zelf (sleutel null, herkomst 'server').
// Getallen: gedeeld/regels/vaardigheid.js (training), gedeeld/bronnen.js (OPKIKKERS), gedeeld/regels/lid.js (plekken),
// gedeeld/regels/tijden.js (duur en wachttijden), gedeeld/regels/rangen.js (daggrens XP).
// Nog niet hier: training als minigame (sloten en adem), weekendje weg, de woning bij thuis uitrusten (M2-03).

const express = require('express');
const R = require('../../gedeeld/bronnen');
const V = require('../../gedeeld/regels/vaardigheid');
const LID = require('../../gedeeld/regels/lid');
const RANG = require('../../gedeeld/regels/rangen');
const TIJD = require('../../gedeeld/tijd');
const opdracht = require('../lib/opdracht');
const tegoed = require('../lib/tegoed');
const bron = require('../lib/bron');
const lid = require('../lib/lid');
const wacht = require('../lib/wacht');
const { SpelFout, rijen } = require('../lib/boek');
const { sessie } = require('../mw/sessie');
const { vereisApparaat } = require('../mw/apparaat');

const json = express.json({ limit: '4kb' });
const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());

// XP zonder energie die samen onder de daggrens van rangen.xpBuitenKlus valt (01 §3).
const XP_BUITEN = ['training_xp', 'dagdoel', 'contract', 'familie_xp'];

function stuurFout(res, e) {
  res.status(e.status).set('Cache-Control', 'no-store').json(Object.assign({ fout: e.tekst, code: e.code }, e.extra));
}

async function niveaus(c, accountId) {
  const r = await rijen(c, "SELECT sleutel, niveau FROM vaardigheid WHERE account_id = ? AND soort = 'training'", [accountId]);
  const uit = {};
  for (const v of V.VAARDIGHEDEN) uit[v] = 0;
  for (const x of r) if (V.isVaardigheid(x.sleutel)) uit[x.sleutel] = Number(x.niveau);
  return uit;
}

// lidmaatschap uit één plek (lib/lid.js, lid_periode op de klok van de server)
async function tierVan(c, accountId, nu) { return lid.tier(c, accountId, nu); }

async function xpBuitenVandaag(c, accountId, nu) {
  const r = await rijen(c, `SELECT COALESCE(SUM(bedrag), 0) AS som FROM grootboek WHERE account_id = ? AND munt = 'xp'
    AND soort IN (${XP_BUITEN.map(() => '?').join(',')}) AND t >= ?`, [accountId, ...XP_BUITEN, new Date(TIJD.dagBegin(nu))]);
  return Number(r[0].som);
}

/*
 * Afronden wat op de klok van de server klaar is (binnen opdracht.voer, tegoed vergrendeld). In volgorde van klaar_op:
 * level erbij, XP boeken, rij weg, de volgende in de rij van die plek start op het moment dat deze klaar was.
 * Geeft de lijst met afgeronde levels.
 */
async function bijwerken(o, tier) {
  const id = o.accountId;
  const rij = await rijen(o.c, 'SELECT * FROM training WHERE account_id = ? ORDER BY plek, id FOR UPDATE', [id]);
  if (!rij.length) return [];
  tier = tier || await tierVan(o.c, id, o.nu);
  const klaar = [];
  const plekken = new Map();
  for (const r of rij) {
    if (!plekken.has(r.plek)) plekken.set(r.plek, []);
    plekken.get(r.plek).push(r);
  }
  for (;;) {
    // de eerste die klaar is, over alle plekken
    let eerst = null;
    for (const lijst of plekken.values()) {
      const b = lijst.find(x => x.start_op != null);
      if (b && ms(b.klaar_op) <= o.nu && (!eerst || ms(b.klaar_op) < ms(eerst.klaar_op))) eerst = b;
    }
    if (!eerst) break;
    const t = ms(eerst.klaar_op);
    const naar = Number(eerst.niveau) + 1;
    await rijen(o.c, `INSERT INTO vaardigheid (account_id, soort, sleutel, niveau, punten) VALUES (?, 'training', ?, ?, 0)
      ON DUPLICATE KEY UPDATE niveau = GREATEST(niveau, VALUES(niveau))`, [id, eerst.vaardigheid, naar]);
    const ruw = V.xp(o.tegoed.rang);
    const telt = Math.round(RANG.xpBuitenKlus(o.tegoed.rang, await xpBuitenVandaag(o.c, id, o.nu), ruw));
    if (telt > 0) {
      const x = await o.boek('xp', telt, 'training_xp', { ref: 'training:' + eerst.id, detail: { vaardigheid: eerst.vaardigheid, niveau: naar, klaar: t } });
      o.tegoed.xp = x.saldo;
      o.tegoed.rang = RANG.stand(x.saldo).rang;
    }
    await rijen(o.c, 'DELETE FROM training WHERE id = ?', [eerst.id]);
    klaar.push({ vaardigheid: eerst.vaardigheid, niveau: naar, klaar: t, xp: telt });
    const lijst = plekken.get(eerst.plek);
    lijst.splice(lijst.indexOf(eerst), 1);
    if (lijst.length) {
      const volgende = lijst[0];
      const tot = t + Math.round(V.duur(Number(volgende.niveau), tier) * 1000);
      await rijen(o.c, 'UPDATE training SET start_op = ?, klaar_op = ? WHERE id = ?', [new Date(t), new Date(tot), volgende.id]);
      volgende.start_op = new Date(t);
      volgende.klaar_op = new Date(tot);
    }
  }
  return klaar;
}

// Wat de speler ziet (na bijwerken). st = bronnen op tijdstip nu.
async function overzicht(o, st, tier) {
  const id = o.accountId, nu = o.nu;
  const n = await niveaus(o.c, id);
  const rij = await rijen(o.c, 'SELECT * FROM training WHERE account_id = ? ORDER BY plek, id', [id]);
  const aantal = LID.trainingPlekken[tier], rijMax = LID.trainingWachtrij[tier];
  const hoogste = rij.reduce((m, r) => Math.max(m, Number(r.plek)), 0);
  const plekken = [];
  for (let p = 1; p <= Math.max(aantal, hoogste); p++) {
    const lijst = rij.filter(r => Number(r.plek) === p);
    const vorm = r => ({ vaardigheid: r.vaardigheid, naar: Number(r.niveau) + 1, start: ms(r.start_op), klaar: ms(r.klaar_op) });
    const b = lijst.find(r => r.start_op != null);
    plekken.push({ plek: p, open: p <= aantal, bezig: b ? vorm(b) : null, wachtrij: lijst.filter(r => r !== b).map(vorm) });
  }
  const gepland = v => n[v] + rij.filter(r => r.vaardigheid === v).length;
  const vaardigheden = V.VAARDIGHEDEN.map(v => {
    const g = gepland(v);
    return { id: v, niveau: n[v], gepland: g, max: V.TRAINING.NIVEAU_MAX,
      prijs: V.prijs(g), duurS: g < V.TRAINING.NIVEAU_MAX ? V.duur(g, tier) : null };
  });

  const dag = TIJD.dag(nu);
  const ok = await rijen(o.c, 'SELECT soort, aantal, energie FROM opkikker WHERE account_id = ? AND dag = ?', [id, dag]);
  const vandaag = ok.reduce((s, r) => s + Number(r.energie), 0);
  const w = await wacht.lees(o.c, id, nu);
  const opkikkers = R.OPKIKKERS.soorten.map(s => {
    const r = ok.find(x => x.soort === s.id);
    return { id: s.id, energie: R.opkikkerEnergie(st, s.id, vandaag, 0), prijs: R.opkikkerPrijs(s.id, o.tegoed.rang),
      vandaag: r ? Number(r.aantal) : 0, perDag: s.perDag || null, wachtTot: w['opkikker:' + s.id] || null };
  });

  return {
    nu, vanafRang: V.TRAINING.VANAF_RANG, vaardigheden,
    plekken, max: { plekken: aantal, wachtrij: rijMax },
    opkikkers: { vandaag: Math.round(vandaag * 100) / 100, max: R.OPKIKKERS.DAG_MAX, dagWissel: TIJD.volgendeWissel(nu), soorten: opkikkers },
    tegoed: tegoed.voorBrowser(o.tegoed), bronnen: R.beeld(st, nu)
  };
}

// Een level bestellen.
async function start(o, body) {
  const id = o.accountId;
  const v = body.vaardigheid;
  if (!V.isVaardigheid(v)) throw new SpelFout(400, 'ongeldig', 'Deze vaardigheid ken ik niet.');
  if (body.plek !== undefined && !(Number.isInteger(body.plek) && body.plek >= 1)) throw new SpelFout(400, 'ongeldig', 'Deze plek ken ik niet.');
  const tier = await tierVan(o.c, id, o.nu);
  const klaar = await bijwerken(o, tier);
  if (o.tegoed.rang < V.TRAINING.VANAF_RANG) {
    throw new SpelFout(403, 'rang_te_laag', 'Trainen kan pas vanaf Straatschoffie.', { rang: V.TRAINING.VANAF_RANG });
  }
  const n = await niveaus(o.c, id);
  const rij = await rijen(o.c, 'SELECT id, plek, vaardigheid, start_op FROM training WHERE account_id = ? ORDER BY plek, id FOR UPDATE', [id]);
  const niveau = n[v] + rij.filter(r => r.vaardigheid === v).length;
  if (niveau >= V.TRAINING.NIVEAU_MAX) throw new SpelFout(409, 'max', 'Hoger kan deze vaardigheid niet.', { max: V.TRAINING.NIVEAU_MAX });

  // een plek kiezen: de gevraagde, anders een vrije, anders de kortste rij met ruimte (laagste nummer eerst)
  const aantal = LID.trainingPlekken[tier], rijMax = LID.trainingWachtrij[tier];
  const inPlek = p => rij.filter(r => Number(r.plek) === p).length;
  const past = p => p <= aantal && inPlek(p) < 1 + rijMax;
  let plek = null;
  if (body.plek !== undefined) {
    if (!past(body.plek)) throw new SpelFout(409, 'vol', 'Op deze plek is geen ruimte meer.', { plek: body.plek });
    plek = body.plek;
  } else {
    for (let p = 1; p <= aantal; p++) if (past(p) && (plek === null || inPlek(p) < inPlek(plek))) plek = p;
    if (plek === null) throw new SpelFout(409, 'vol', 'Al je trainingsplekken en de wachtrij zijn vol.', { plekken: aantal, wachtrij: rijMax });
  }

  const prijs = V.prijs(niveau);
  if (prijs > o.tegoed.zwart) throw new SpelFout(409, 'te_weinig', 'Daar heb je niet genoeg geld voor.', { munt: 'zwart', saldo: o.tegoed.zwart, nodig: prijs });
  await o.boek('zwart', -prijs, 'training', { ref: v, detail: { vaardigheid: v, niveau } });
  o.tegoed.zwart -= prijs;

  const meteen = inPlek(plek) === 0;
  const tot = meteen ? o.nu + Math.round(V.duur(niveau, tier) * 1000) : null;
  await rijen(o.c, `INSERT INTO training (account_id, plek, vaardigheid, niveau, prijs, besteld_op, start_op, klaar_op)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [id, plek, v, niveau, prijs, new Date(o.nu), meteen ? new Date(o.nu) : null, meteen ? new Date(tot) : null]);

  const st = await bron.bekijk(o.c, id, o.nu);
  return Object.assign({ besteld: { vaardigheid: v, naar: niveau + 1, plek, prijs, start: meteen ? o.nu : null, klaar: tot }, afgerond: klaar },
    await overzicht(o, st, tier));
}

// Een opkikker nemen.
async function opkikker(o, body) {
  const id = o.accountId;
  const soort = R.opkikker(body.soort);
  if (!soort) throw new SpelFout(400, 'ongeldig', 'Deze opkikker ken ik niet.');
  const tier = await tierVan(o.c, id, o.nu);
  const klaar = await bijwerken(o, tier);
  const st = await bron.laad(o.c, id, o.nu);
  bron.eisVrij(st, o.nu);
  await wacht.eis(o.c, id, 'opkikker:' + soort.id, o.nu);

  const dag = TIJD.dag(o.nu);
  const ok = await rijen(o.c, 'SELECT soort, aantal, energie FROM opkikker WHERE account_id = ? AND dag = ? FOR UPDATE', [id, dag]);
  const vandaag = ok.reduce((s, r) => s + Number(r.energie), 0);
  const eigen = ok.find(r => r.soort === soort.id);
  const max = R.OPKIKKERS.DAG_MAX;
  const tot = TIJD.volgendeWissel(o.nu);
  if (soort.perDag && eigen && Number(eigen.aantal) >= soort.perDag) {
    throw new SpelFout(409, 'dag_max', 'Dat mag vandaag niet meer.', { tot, perDag: soort.perDag });
  }
  if (soort.en && vandaag + soort.en > max + 1e-9) {
    throw new SpelFout(409, 'dag_max', `Je hebt vandaag al genoeg opkikkers gehad. Samen hooguit ${max} energie per dag.`, { tot, vandaag, max });
  }
  const en = R.opkikkerEnergie(st, soort.id, vandaag, 0);
  if (!(en > 0)) {
    if (vandaag >= max - 1e-9) throw new SpelFout(409, 'dag_max', `Je hebt vandaag al genoeg opkikkers gehad. Samen hooguit ${max} energie per dag.`, { tot, vandaag, max });
    throw new SpelFout(409, 'tank_vol', 'Je tank is al vol. Uitrusten helpt nu niet.');
  }

  const prijs = R.opkikkerPrijs(soort.id, o.tegoed.rang);
  if (prijs > 0) {
    if (prijs > o.tegoed.zwart) throw new SpelFout(409, 'te_weinig', 'Daar heb je niet genoeg geld voor.', { munt: 'zwart', saldo: o.tegoed.zwart, nodig: prijs });
    await o.boek('zwart', -prijs, 'opkikker', { ref: soort.id, detail: { soort: soort.id, energie: en } });
    o.tegoed.zwart -= prijs;
  }
  R.geefEnergie(st, en);
  if (soort.hp) R.hpErbij(st, soort.hp);
  await rijen(o.c, `INSERT INTO opkikker (account_id, dag, soort, aantal, energie) VALUES (?, ?, ?, 1, ?)
    ON DUPLICATE KEY UPDATE aantal = aantal + 1, energie = energie + VALUES(energie)`, [id, dag, soort.id, en]);
  const volgende = await wacht.zetTimer(o.c, id, 'opkikker:' + soort.id, soort.wacht, tier, o.nu);
  await bron.bewaar(o.c, id, st, o.nu);
  return Object.assign({ genomen: { soort: soort.id, energie: en, prijs, gezondheid: soort.hp || 0, wachtTot: volgende }, afgerond: klaar },
    await overzicht(o, st, tier));
}

function training(app, ctx) {
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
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

  // lezen rondt af wat klaar is: een opdracht van de server zelf, zonder sleutel
  app.get('/api/training', lezen, doe(async (req, res) => {
    const id = speler(req);
    const uit = await opdracht.voer(ctx.db, { accountId: id, sleutel: null, herkomst: 'server', route: 'training/bij', nu: klok() }, async o => {
      const tier = await tierVan(o.c, id, o.nu);
      const klaar = await bijwerken(o, tier);
      const st = await bron.bekijk(o.c, id, o.nu);
      return Object.assign({ afgerond: klaar }, await overzicht(o, st, tier));
    });
    stuur(res, uit.antwoord);
  }));

  app.post('/api/training/start', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const b = req.body || {};
    const uit = await opdracht.voer(ctx.db, {
      accountId: id, sleutel: b.opdracht, herkomst: 'speler', route: 'training/start', verzoek: { vaardigheid: b.vaardigheid, plek: b.plek }, nu: klok()
    }, o => start(o, b));
    stuur(res, uit.antwoord);
  }));

  app.post('/api/training/opkikker', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const b = req.body || {};
    const uit = await opdracht.voer(ctx.db, {
      accountId: id, sleutel: b.opdracht, herkomst: 'speler', route: 'training/opkikker', verzoek: { soort: b.soort }, nu: klok()
    }, o => opkikker(o, b));
    stuur(res, uit.antwoord);
  }));
}

module.exports = training;
module.exports.bijwerken = bijwerken;
module.exports.XP_BUITEN = XP_BUITEN;   // ook voor routes/doelen.js
