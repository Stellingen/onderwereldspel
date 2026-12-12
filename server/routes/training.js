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
//
// Oefenen bij een training (01 §4.3, bijgesteld door de groepseigenaar op 12 dec: trainen mag de wachttijd nooit in één keer
// wegnemen, want wachttijd en het tempovoordeel van leden zijn de kern van het spel;
// spel `oefen` van M2-MG groep 5), als ticket zoals de klus (klus_ticket, soort 'training', ref = id van de training):
//   POST /api/training/oefen/start {plek, ruim?, opdracht}  → {ticket, zaad, spel: 'oefen', tabel, mg, minDuurMs, ...}
//   POST /api/training/oefen/einde {ticket, s, duur_ms, treffers, missers, fouten, precies, invoer, opdracht}
//   POST /api/training/oefen/stop  {ticket, keuze: 'overslaan'|'opgeven', opdracht}
// Eén keer per level dat op een plek loopt, zonder kosten en zonder energie. De server rekent s na (gedeeld/mg/tabel.js).
// Gespeeld met s ≥ 0,5: een derde van de resterende tijd eraf. Gespeeld met s lager: 10% van de resterende tijd eraf.
// Overslaan, opgeven, weglopen, te snel of te laat: de training loopt gewoon door (vaste uitkomst).
// Nog niet hier: weekendje weg, de woning bij thuis uitrusten (M2-03).

const crypto = require('crypto');
const zlib = require('zlib');
const express = require('express');
const MG = require('../../gedeeld/mg/tabel');
const { G: GRENS } = require('../../gedeeld/grenzen');
const signalen = require('../lib/signalen');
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
const VELDEN = require('../lib/velden');
const { SpelFout, rijen } = require('../lib/boek');
const { sessie } = require('../mw/sessie');
const { vereisApparaat } = require('../mw/apparaat');

const json = express.json({ limit: '4kb' });
const jsonSpel = express.json({ limit: '64kb' });

// oefenen (01 §4.3); de rij in de tabel heet 'oefen' (leent de stand van sneak)
// besluit groepseigenaar 12 dec: s ≥ DREMPEL haalt HOOG_DEEL van de resterende tijd eraf, lager LAAG_DEEL; nooit het hele level
const OEFEN = Object.freeze({ SPEL: 'oefen', DREMPEL: 0.5, HOOG_DEEL: 1 / 3, LAAG_DEEL: 0.1 });
const OEFEN_TABEL = MG.SPELLEN[OEFEN.SPEL] ? OEFEN.SPEL : require('../../gedeeld/mg/oefen').tabel;
const TICKET = /^[0-9A-HJKMNP-TV-Z]{26}$/;
const klem = (x, a, b) => (x < a ? a : x > b ? b : x);
function leesJson(x) {
  if (x == null) return null;
  if (Buffer.isBuffer(x)) x = x.toString('utf8');
  if (typeof x === 'object') return x;
  try { return JSON.parse(String(x)); } catch (e) { return null; }
}
const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());

// XP zonder energie die samen onder de daggrens van rangen.xpBuitenKlus valt (01 §3).
const XP_BUITEN = ['training_xp', 'dagdoel', 'contract', 'familie_xp', 'huurmoord'];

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
  const geoefend = new Set(rij.length ? (await rijen(o.c, `SELECT ref FROM klus_ticket WHERE account_id = ? AND soort = 'training'
    AND ref IN (${rij.map(() => '?').join(',')})`, [id, ...rij.map(r => String(r.id))])).map(x => x.ref) : []);
  const open = (await rijen(o.c, "SELECT id, ref, start_op FROM klus_ticket WHERE account_id = ? AND soort = 'training' AND status = 'open'", [id]))[0];
  const aantal = LID.trainingPlekken[tier], rijMax = LID.trainingWachtrij[tier];
  const hoogste = rij.reduce((m, r) => Math.max(m, Number(r.plek)), 0);
  const plekken = [];
  for (let p = 1; p <= Math.max(aantal, hoogste); p++) {
    const lijst = rij.filter(r => Number(r.plek) === p);
    const vorm = r => ({ id: Number(r.id), vaardigheid: r.vaardigheid, naar: Number(r.niveau) + 1, start: ms(r.start_op), klaar: ms(r.klaar_op),
      geoefend: geoefend.has(String(r.id)) });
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
    oefen: { drempel: OEFEN.DREMPEL, deel: OEFEN.LAAG_DEEL,
      open: open ? { ticket: open.id, training: Number(open.ref), start: ms(open.start_op), verloopt: ms(open.start_op) + GRENS.KLUS_OPEN_MAX_MS } : null },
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

// ---------------------------------------------------------------------------------------------- oefenen bij een training

/*
 * Een open oefenticket afronden (binnen opdracht.voer). inv = { s, telt, duurMs, invoer }. Alleen 'gespeeld' heeft een
 * gevolg voor de training. Geeft de uitslag.
 */
async function oefenAf(o, rij, inv, tier) {
  const s = klem(typeof inv.s === 'number' && isFinite(inv.s) ? inv.s : 0, 0, 1);
  const tr = (await rijen(o.c, 'SELECT * FROM training WHERE id = ? AND account_id = ? FOR UPDATE', [Number(rij.ref), o.accountId]))[0];
  const u = { ticket: rij.id, spel: OEFEN.SPEL, telt: inv.telt, s: Math.round(s * 1000) / 1000, overslaan: inv.telt === 'overgeslagen',
    gevolg: 'niets', vaardigheid: tr ? tr.vaardigheid : null, naar: tr ? Number(tr.niveau) + 1 : null, klaarVoor: tr ? ms(tr.klaar_op) : null, klaarNa: null };
  if (tr && tr.start_op != null && ms(tr.klaar_op) > o.nu && inv.telt === 'gespeeld') {
    const voor = ms(tr.klaar_op);
    const deel = s >= OEFEN.DREMPEL ? OEFEN.HOOG_DEEL : OEFEN.LAAG_DEEL;
    const na = Math.round(voor - (voor - o.nu) * deel);
    await rijen(o.c, 'UPDATE training SET klaar_op = ? WHERE id = ?', [new Date(na), tr.id]);
    u.gevolg = 'sneller';
    u.deel = Math.round(deel * 1000) / 1000;
    u.goed = s >= OEFEN.DREMPEL;
    u.klaarNa = na;
  } else if (tr) u.klaarNa = ms(tr.klaar_op);
  const invoer = inv.invoer == null ? null : zlib.gzipSync(Buffer.from(JSON.stringify(inv.invoer)));
  await rijen(o.c, 'UPDATE klus_ticket SET status = ?, s = ?, duur_ms = ?, invoer = ?, uitslag = ?, klaar_op = ? WHERE id = ?',
    [inv.telt === 'weggelopen' ? 'verlopen' : 'klaar', u.s, inv.duurMs == null ? null : klem(Math.round(inv.duurMs), 0, 4294967295), invoer,
      JSON.stringify(Object.assign({ _start: (leesJson(rij.uitslag) || {})._start || {} }, u)), new Date(o.nu), rij.id]);
  u.afgerond = await bijwerken(o, tier);
  return u;
}

// Een open oefenticket afronden als weggelopen (nieuwe start, GET na 15 minuten, taken/tickets-af.js).
async function rondWeg(o, ticketId) {
  const r = await rijen(o.c, 'SELECT * FROM klus_ticket WHERE id = ? AND account_id = ? FOR UPDATE', [ticketId, o.accountId]);
  if (!r.length || r[0].status !== 'open' || r[0].soort !== 'training') return null;
  return oefenAf(o, r[0], { s: GRENS.KLUS_WEGLOPEN_S, telt: 'weggelopen', duurMs: o.nu - ms(r[0].start_op) });
}

async function oefenStart(o, body) {
  const id = o.accountId;
  if (!(Number.isInteger(body.plek) && body.plek >= 1)) throw new SpelFout(400, 'ongeldig', 'Deze plek ken ik niet.');
  const tier = await tierVan(o.c, id, o.nu);
  await bijwerken(o, tier);
  const laatst = await rijen(o.c, "SELECT MAX(start_op) AS t FROM klus_ticket WHERE account_id = ? AND soort = 'training'", [id]);
  const t0 = ms(laatst[0].t);
  if (t0 != null && o.nu - t0 < GRENS.KLUS_START_MS) throw new SpelFout(429, 'te_snel', 'Rustig aan. Even wachten.', { tot: t0 + GRENS.KLUS_START_MS });
  const ander = await rijen(o.c, "SELECT id, soort FROM klus_ticket WHERE account_id = ? AND status = 'open' FOR UPDATE", [id]);
  let afgerond = null;
  for (const x of ander) {
    if (x.soort !== 'training') throw new SpelFout(409, 'ander_ticket', 'Rond eerst af waar je mee bezig bent.', { soort: x.soort });
    afgerond = await rondWeg(o, x.id);
  }
  const tr = (await rijen(o.c, 'SELECT * FROM training WHERE account_id = ? AND plek = ? AND start_op IS NOT NULL FOR UPDATE', [id, body.plek]))[0];
  if (!tr || ms(tr.klaar_op) <= o.nu) throw new SpelFout(409, 'geen_training', 'Op deze plek loopt geen training.');
  const al = await rijen(o.c, "SELECT 1 AS er FROM klus_ticket WHERE account_id = ? AND soort = 'training' AND ref = ? LIMIT 1", [id, String(tr.id)]);
  if (al.length) throw new SpelFout(409, 'al_geoefend', 'Voor dit level heb je al geoefend.');
  const mg = { rangKlus: o.tegoed.rang, ruim: body.ruim === true };
  const mgSt = MG.stand(OEFEN_TABEL, mg);
  const ticket = require('./klus').maakUlid(o.nu);
  const zaad = crypto.randomInt(0, 2 ** 32);
  await rijen(o.c, `INSERT INTO klus_ticket (id, account_id, soort, ref, bron, spel, motor, zaad, start_op, status, uitslag)
    VALUES (?, ?, 'training', ?, 'klik', ?, 1, ?, ?, 'open', ?)`,
  [ticket, id, String(tr.id), OEFEN_TABEL, zaad, new Date(o.nu), JSON.stringify({ _start: { mg, tabel: OEFEN_TABEL, plek: body.plek } })]);
  const st = await bron.bekijk(o.c, id, o.nu);
  return Object.assign({ ticket, zaad, nu: o.nu, spel: OEFEN.SPEL, tabel: OEFEN_TABEL, mg, minDuurMs: mgSt.minDuurMs, rondes: mgSt.rondes,
    training: { id: Number(tr.id), vaardigheid: tr.vaardigheid, naar: Number(tr.niveau) + 1, klaar: ms(tr.klaar_op) }, oefenAfgerond: afgerond },
  await overzicht(o, st, tier));
}

async function oefenTicket(o, body) {
  if (typeof body.ticket !== 'string' || !TICKET.test(body.ticket)) throw new SpelFout(400, 'ongeldig', 'Dit kaartje ken ik niet.');
  const r = await rijen(o.c, 'SELECT * FROM klus_ticket WHERE id = ? AND account_id = ? FOR UPDATE', [body.ticket, o.accountId]);
  if (!r.length || r[0].soort !== 'training') throw new SpelFout(404, 'geen_ticket', 'Dit kaartje ken ik niet.');
  return r[0];
}
const bewaard = rij => { const u = leesJson(rij.uitslag) || {}; delete u._start; return u; };

async function oefenEinde(o, body) {
  const rij = await oefenTicket(o, body);
  const tier = await tierVan(o.c, o.accountId, o.nu);
  const klaar = async extra => Object.assign(extra, await overzicht(o, await bron.bekijk(o.c, o.accountId, o.nu), tier));
  if (rij.status !== 'open') return klaar({ uitslag: bewaard(rij), al: true });
  const begin = (leesJson(rij.uitslag) || {})._start || {};
  const tabel = begin.tabel || OEFEN_TABEL;
  const mgSt = MG.stand(tabel, begin.mg || {});
  const duur = o.nu - ms(rij.start_op);
  let inv, fout = null;
  if (duur > GRENS.KLUS_OPEN_MAX_MS) {
    inv = { s: GRENS.KLUS_WEGLOPEN_S, telt: 'te_laat' };
    fout = { status: 422, code: 'te_laat', fout: 'Je was te lang weg. Je training loopt gewoon door.' };
  } else if (duur < GRENS.KLUS_EINDE_MIN_DEEL * mgSt.minDuurMs) {
    inv = { s: GRENS.KLUS_WEGLOPEN_S, telt: 'te_snel' };
    fout = { status: 422, code: 'te_snel', fout: 'Dit ging sneller dan kan. Je training loopt gewoon door.' };
    if (duur < GRENS.KLUS_TEMPO_DEEL * mgSt.minDuurMs) {
      await signalen.schrijf(o.c, { accountId: o.accountId, soort: 'tempo', detail: `oefenen: ${duur} ms, minDuur ${mgSt.minDuurMs} ms`,
        getallen: { spel: OEFEN.SPEL, duurMs: duur, minDuurMs: mgSt.minDuurMs, ticket: rij.id }, nu: o.nu });
    }
  } else {
    // de server speelt de opname na (server/lib/naspelen.js)
    const n = await require('../lib/naspelen').einde({ c: o.c, accountId: o.accountId, nu: o.nu, tabel, logica: OEFEN.SPEL,
      mg: begin.mg || {}, zaad: Number(rij.zaad), body, duurServerMs: duur, wat: 'oefenen' });
    inv = n.inv;
    fout = n.fout ? Object.assign({}, n.fout, { fout: 'Deze uitslag past niet bij wat je speelde. Je training loopt gewoon door.' }) : null;
  }
  inv.duurMs = duur;
  inv.invoer = body.invoer === undefined ? null : body.invoer;
  const uitslag = await oefenAf(o, rij, inv, tier);
  return klaar(Object.assign(fout || {}, { uitslag }));
}

async function oefenStop(o, body) {
  if (body.keuze !== 'overslaan' && body.keuze !== 'opgeven') throw new SpelFout(400, 'ongeldig', 'Kies overslaan of opgeven.');
  const rij = await oefenTicket(o, body);
  const tier = await tierVan(o.c, o.accountId, o.nu);
  let uitslag;
  if (rij.status !== 'open') uitslag = bewaard(rij);
  else uitslag = await oefenAf(o, rij, { s: 0, telt: body.keuze === 'overslaan' ? 'overgeslagen' : 'opgegeven', duurMs: o.nu - ms(rij.start_op) }, tier);
  return Object.assign({ uitslag, al: rij.status !== 'open' }, await overzicht(o, await bron.bekijk(o.c, o.accountId, o.nu), tier));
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
      // een oefenticket dat te lang openstaat: weggelopen (de training loopt gewoon door)
      const oud = (await rijen(o.c, "SELECT id, start_op FROM klus_ticket WHERE account_id = ? AND soort = 'training' AND status = 'open'", [id]))[0];
      if (oud && o.nu - ms(oud.start_op) > GRENS.KLUS_OPEN_MAX_MS) await rondWeg(o, oud.id);
      const klaar = await bijwerken(o, tier);
      const st = await bron.bekijk(o.c, id, o.nu);
      return Object.assign({ afgerond: klaar }, await overzicht(o, st, tier));
    });
    stuur(res, uit.antwoord);
  }));

  const schrijvenSpel = [sessie(ctx), vereisApparaat(ctx), jsonSpel];
  const spel = (stap, velden, fn) => app.post('/api/training/oefen/' + stap, schrijvenSpel, doe(async (req, res) => {
    const id = speler(req);
    const b = req.body || {};
    const verzoek = {};
    for (const v of velden) verzoek[v] = b[v];
    VELDEN.eis(b, stap === 'einde' ? velden.concat(require('../lib/naspelen').VELDEN) : velden);
    const uit = await opdracht.voer(ctx.db, { accountId: id, sleutel: b.opdracht, herkomst: 'speler', route: 'training/oefen-' + stap, verzoek, nu: klok() },
      o => fn(o, b));
    const a = Object.assign({}, uit.antwoord);
    const status = a.status || 200;
    delete a.status;
    res.status(status).set('Cache-Control', 'no-store').json(a);
  }));
  spel('start', ['plek', 'ruim'], oefenStart);
  spel('einde', ['ticket', 's', 'duur_ms', 'treffers', 'missers', 'fouten', 'precies', 'invoer'], oefenEinde);
  spel('stop', ['ticket', 'keuze'], oefenStop);

  app.post('/api/training/start', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const b = req.body || {};
    VELDEN.eis(b, ['vaardigheid', 'plek']);
    const uit = await opdracht.voer(ctx.db, {
      accountId: id, sleutel: b.opdracht, herkomst: 'speler', route: 'training/start', verzoek: { vaardigheid: b.vaardigheid, plek: b.plek }, nu: klok()
    }, o => start(o, b));
    stuur(res, uit.antwoord);
  }));

  app.post('/api/training/opkikker', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const b = req.body || {};
    VELDEN.eis(b, ['soort']);
    const uit = await opdracht.voer(ctx.db, {
      accountId: id, sleutel: b.opdracht, herkomst: 'speler', route: 'training/opkikker', verzoek: { soort: b.soort }, nu: klok()
    }, o => opkikker(o, b));
    stuur(res, uit.antwoord);
  }));
}

module.exports = training;
module.exports.bijwerken = bijwerken;
module.exports.rondWeg = rondWeg;              // voor taken/tickets-af.js (soort 'training')
module.exports.OEFEN = OEFEN;
module.exports.XP_BUITEN = XP_BUITEN;   // ook voor routes/doelen.js
