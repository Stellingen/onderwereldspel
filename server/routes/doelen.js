'use strict';
// Dagdoelen, de reeks "Vaste klant" en XP-boosts (M2-06, ontwerp 01 §2.1, advies 01-spel/06 §3.2 en §3.3, FEITEN §3.2).
//
//   GET  /api/doelen                                   doelen van vandaag en gestapelde, voortgang, reeks, boosts, plafond
//   POST /api/doelen/ophalen {dag, vak, opdracht}      beloning van een gehaald doel (en de bonus als alle drie binnen zijn)
//   POST /api/doelen/ruil {vak, opdracht}              een doel van vandaag ruilen (1 / 2 / 3 per dag uit LID)
//   POST /api/doelen/focus {focus, opdracht}           focus voor vak 2, vanaf de volgende dag
//   POST /api/doelen/boost {bron?, opdracht}           een XP-boost aanzetten (+25% klus-XP, 30 minuten)
//
// Voortgang wordt niet bijgehouden met tellers maar elke keer geteld uit de feiten: afgeronde klussen in klus_ticket en
// regels in het grootboek, met hun tijd op de klok van de server, binnen [van, tot) van het doel. Elke klus of boeking is
// één rij; dubbel insturen geeft (via lib/opdracht.js) geen tweede rij, dus elke gebeurtenis telt precies één keer per
// doel. af_op is de tijd van de gebeurtenis die het doel vol maakte; de speldag daarvan telt voor de reeks.
//
// Dagwissel 05:00 Amsterdam (gedeeld/tijd.js). Doelen van vandaag tellen vanaf het begin van de speldag; niet gehaald
// tellen ze nog 2 dagen door (tot = begin + 3 speldagen). Een geruild doel telt vanaf het ruilen. Een gehaald doel kan
// altijd worden opgehaald, ook na die drie dagen: wegblijven kost niets wat je al had.
//
// Beloningen zijn voor iedereen gelijk (gedeeld/data/doelen.js). Geld (wit, op de bank) uit dagdoelen, reeks, contracten
// en seizoen samen hooguit PLAFOND_DEEL × I(r) per dag, per week (maandag 05:00) afgerekend: `ruimte`. XP zonder energie
// telt mee in de daggrens van rangen.xpBuitenKlus, samen met training, contract en familie (zoals routes/training.js).
//
// Alles loopt door lib/opdracht.js; GET werkt bij met een opdracht van de server zelf (sleutel null, herkomst 'server').
// De helpers onderaan (meet, ruimte, xpBuiten, geefPunten, boostVerreken) gebruiken routes/contracten.js en seizoen.js.

const express = require('express');
const D = require('../../gedeeld/data/doelen');
const E = require('../../gedeeld/regels/eenheden');
const RANG = require('../../gedeeld/regels/rangen');
const LID = require('../../gedeeld/regels/lid');
const M = require('../../gedeeld/regels/misdaden');
const TIJD = require('../../gedeeld/tijd');
const TEKST = require('../../gedeeld/teksten/regels');
const opdracht = require('../lib/opdracht');
const tegoed = require('../lib/tegoed');
const VELDEN = require('../lib/velden');
const { SpelFout, rijen } = require('../lib/boek');
const { sessie } = require('../mw/sessie');
const { vereisApparaat } = require('../mw/apparaat');

const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());
const euro = c => TEKST.bedrag(c / 100);

// XP zonder energie: één lijst, in routes/training.js
const { XP_BUITEN } = require('./training');
// geld dat onder het plafond valt
const GELD_SOORTEN = ['dagdoel', 'contract', 'seizoen'];

function leesJson(x) {
  if (x == null) return null;
  if (Buffer.isBuffer(x)) x = x.toString('utf8');
  if (typeof x === 'object') return x;
  try { return JSON.parse(String(x)); } catch (e) { return null; }
}

// begin van speldag 'JJJJ-MM-DD' (05:00 Amsterdam) in ms
function dagStart(dag) {
  const p = dag.split('-');
  return TIJD.opWandklok(+p[0], +p[1], +p[2], TIJD.WISSEL_UUR);
}

// ---------------------------------------------------------------------------------------------------- meten

// grootboeksoorten die de meters lezen
const GB_SOORTEN = ['training_xp', 'baantje', 'witwas_in', 'zaak_kas', 'stort', 'deal_in', 'deal_uit',
  'auto_verkoop', 'heler', 'huurmoord'];

/*
 * Meters: uit de feiten (klussen en grootboekregels) een lijst gebeurtenissen [{t, w}] voor een speler.
 * f = { klussen: [{id, ref, t, u (uitslag), k (klus)}], nieuw: Map ref → eerste t, gb: [{soort, bedrag, ref, t}] }
 */
const isKlus = x => x.u && x.u.telt !== 'weggelopen';
const gelukt = x => isKlus(x) && x.u.gelukt === true;
const klusMeter = filter => (f, sp) => f.klussen.filter(x => filter(x, sp)).map(x => ({ t: x.t, w: 1 }));
const gbAantal = (soorten, plus) => f => f.gb.filter(g => soorten.includes(g.soort) && (!plus || g.bedrag > 0)).map(g => ({ t: g.t, w: 1 }));
const gbSom = soorten => f => f.gb.filter(g => soorten.includes(g.soort)).map(g => ({ t: g.t, w: Math.abs(g.bedrag) }));

const METERS = {
  klus_gelukt: klusMeter(gelukt),
  klus_gedaan: klusMeter(isKlus),
  klus_zwaar: klusMeter((x, sp) => gelukt(x) && x.k && x.k.rang >= sp.rang),
  klus_boven: klusMeter((x, sp) => gelukt(x) && x.k && x.k.rang > sp.rang),
  klus_perfect: klusMeter(x => isKlus(x) && x.u.oordeel === 'Perfect'),
  klus_goed: klusMeter(x => isKlus(x) && (x.u.oordeel === 'Perfect' || x.u.oordeel === 'Goed')),
  klus_kraak: klusMeter(x => gelukt(x) && x.k && x.k.soort === 'kraak'),
  klus_fraude: klusMeter(x => gelukt(x) && x.k && x.k.soort === 'fraude'),
  klus_smokkel: klusMeter(x => gelukt(x) && x.k && x.k.soort === 'smokkel'),
  klus_geweld: klusMeter(x => gelukt(x) && x.k && x.k.soort === 'geweld'),
  klus_vrij: klusMeter(x => isKlus(x) && !x.u.opgepakt),
  klus_buit: f => f.klussen.filter(x => isKlus(x) && x.u.buit > 0).map(x => ({ t: x.t, w: x.u.buit })),
  klus_nieuw: f => f.klussen.filter(x => isKlus(x) && f.nieuw.get(x.ref) === x.t).map(x => ({ t: x.t, w: 1 })),
  training: gbAantal(['training_xp']),
  klusje: gbAantal(['baantje'], true),
  witwas: gbSom(['witwas_in']),
  witwas_n: gbAantal(['witwas_in']),
  zaak_kas: gbAantal(['zaak_kas'], true),
  zaak_uniek: f => {
    const gezien = new Set();
    return f.gb.filter(g => g.soort === 'zaak_kas' && g.bedrag > 0 && !gezien.has(g.ref) && gezien.add(g.ref)).map(g => ({ t: g.t, w: 1 }));
  },
  bank_stort: gbSom(['stort']),
  deal: gbAantal(['deal_in', 'deal_uit'], true),
  auto_lever: gbAantal(['auto_verkoop', 'heler'], true),
  huurmoord: gbAantal(['huurmoord'], true)
};

// De feiten van een speler tussen van en tot (ms), in één keer.
async function feiten(c, accountId, van, tot) {
  const kl = await rijen(c, `SELECT id, ref, klaar_op, uitslag FROM klus_ticket WHERE account_id = ? AND soort = 'klus'
    AND status <> 'open' AND klaar_op >= ? AND klaar_op < ? ORDER BY klaar_op, id`, [accountId, new Date(van), new Date(tot)]);
  const klussen = kl.map(r => ({ id: r.id, ref: r.ref, t: ms(r.klaar_op), u: leesJson(r.uitslag), k: M.klus(r.ref) }));
  const nieuw = new Map();
  if (klussen.length) {
    const refs = [...new Set(klussen.map(x => x.ref))];
    const e = await rijen(c, `SELECT ref, MIN(klaar_op) AS t FROM klus_ticket WHERE account_id = ? AND soort = 'klus'
      AND status <> 'open' AND ref IN (${refs.map(() => '?').join(',')}) GROUP BY ref`, [accountId, ...refs]);
    for (const r of e) nieuw.set(r.ref, ms(r.t));
  }
  const gb = (await rijen(c, `SELECT soort, bedrag, ref, t FROM grootboek WHERE account_id = ? AND munt <> 'xp'
    AND soort IN (${GB_SOORTEN.map(() => '?').join(',')}) AND t >= ? AND t < ? ORDER BY t, id`,
  [accountId, ...GB_SOORTEN, new Date(van), new Date(tot)])).concat(
    await rijen(c, `SELECT soort, bedrag, ref, t FROM grootboek WHERE account_id = ? AND munt = 'xp' AND soort = 'training_xp'
      AND t >= ? AND t < ? ORDER BY t, id`, [accountId, new Date(van), new Date(tot)]))
    .map(r => ({ soort: r.soort, bedrag: Number(r.bedrag), ref: r.ref, t: ms(r.t) }))
    .sort((a, b) => a.t - b.t);
  return { klussen, nieuw, gb };
}

// stand van één meter in [van, tot): {waarde, af} met af = tijd waarop n gehaald werd (of null)
function stand(f, sp, meter, n, van, tot) {
  const fn = METERS[meter];
  if (!fn || !(n > 0)) return { waarde: 0, af: null };
  let som = 0, af = null;
  for (const g of fn(f, sp)) {
    if (g.t < van || g.t >= tot) continue;
    som += g.w;
    if (af == null && som >= n) af = g.t;
  }
  return { waarde: Math.min(som, n), af };
}

/*
 * Voortgang voor een lijst items [{meter, n, van, tot, alt: {meter, n}?}] tot nu. Geeft per item {waarde, altWaarde, af}.
 * Een item met delen [{meter, n}] (contract) is af als alle delen af zijn, op het laatste moment.
 */
async function meet(c, accountId, sp, items, nu) {
  if (!items.length) return [];
  const van = Math.min(...items.map(i => i.van));
  const tot = Math.min(nu + 1, Math.max(...items.map(i => i.tot)));
  const f = await feiten(c, accountId, van, Math.max(van, tot));
  return items.map(i => {
    const eind = Math.min(i.tot, nu + 1);
    if (i.delen) {
      const d = i.delen.map(x => stand(f, sp, x.meter, x.n, i.van, eind));
      const af = d.every(x => x.af != null) ? Math.max(...d.map(x => x.af)) : null;
      return { delen: d.map(x => x.waarde), af };
    }
    const a = stand(f, sp, i.meter, i.n, i.van, eind);
    const b = i.alt ? stand(f, sp, i.alt.meter, i.alt.n, i.van, eind) : { waarde: null, af: null };
    const af = a.af != null && b.af != null ? Math.min(a.af, b.af) : a.af != null ? a.af : b.af;
    return { waarde: a.waarde, altWaarde: b.waarde, af };
  });
}

// ---------------------------------------------------------------------------------------------------- gedeelde regels

// geld dat deze week (vanaf maandag 05:00) nog onder het plafond past, in centen
async function ruimte(c, accountId, rang, nu) {
  const r = await rijen(c, `SELECT COALESCE(SUM(bedrag), 0) AS som FROM grootboek WHERE account_id = ? AND munt = 'bank'
    AND soort IN (${GELD_SOORTEN.map(() => '?').join(',')}) AND t >= ?`, [accountId, ...GELD_SOORTEN, new Date(TIJD.weekBegin(nu))]);
  const plafond = D.plafondWeek(rang);
  const gebruikt = Number(r[0].som);
  return { plafond, gebruikt, ruimte: Math.max(0, plafond - gebruikt) };
}

// hoeveel XP zonder energie telt (daggrens van rangen.js, samen met training, contract en familie)
async function xpBuiten(c, accountId, rang, xp, nu) {
  if (!(xp > 0)) return 0;
  const r = await rijen(c, `SELECT COALESCE(SUM(bedrag), 0) AS som FROM grootboek WHERE account_id = ? AND munt = 'xp'
    AND soort IN (${XP_BUITEN.map(() => '?').join(',')}) AND t >= ?`, [accountId, ...XP_BUITEN, new Date(TIJD.dagBegin(nu))]);
  return Math.round(RANG.xpBuitenKlus(rang, Number(r[0].som), xp));
}

/*
 * Beloning boeken binnen een opdracht: geld (begrensd door het plafond), XP (daggrens), seizoenspunten (eenmalig per bron).
 * bel = {geld, xp, punten}; soort = 'dagdoel' | 'contract' | 'seizoen'. Geeft wat er echt geboekt is.
 */
// De rang op tijdstip t: uit het saldo XP van de laatste boeking tot en met t (het grootboek is de geschiedenis). Een
// beloning betaalt uit op de rang van het moment dat hij gehaald werd, niet van het ophalen: wie ophalen uitstelt tot een
// hogere rang, krijgt niet meer (misbruikronde 12 dec). Nooit hoger dan de rang nu.
async function rangOp(c, accountId, t, nu) {
  const r = await rijen(c, `SELECT saldo_na FROM grootboek WHERE account_id = ? AND munt = 'xp' AND t <= ? ORDER BY t DESC, id DESC LIMIT 1`,
    [accountId, new Date(t)]);
  const toen = r.length ? RANG.stand(Number(r[0].saldo_na)).rang : 0;
  return nu == null ? toen : Math.min(toen, nu);
}

async function geefBeloning(o, bel, soort, ref, bron) {
  const rang = o.tegoed.rang;
  const uit = { geld: 0, xp: 0, punten: 0 };
  if (bel.geld > 0) {
    const r = await ruimte(o.c, o.accountId, rang, o.nu);
    uit.geld = Math.min(bel.geld, r.ruimte);
    if (uit.geld > 0) { await o.boek('bank', uit.geld, soort, { ref }); o.tegoed.bank += uit.geld; }
  }
  if (bel.xp > 0) {
    uit.xp = await xpBuiten(o.c, o.accountId, rang, bel.xp, o.nu);
    if (uit.xp > 0) {
      const x = await o.boek('xp', uit.xp, soort, { ref });
      o.tegoed.xp = x.saldo;
      o.tegoed.rang = RANG.stand(x.saldo).rang;
    }
  }
  if (bel.punten > 0 && bron) uit.punten = await geefPunten(o, bron, bel.punten);
  return uit;
}

// Seizoenspunten met de inhaalbonus; elke bron één keer per speler. Geeft de toegekende punten (0 als al gegeven).
async function geefPunten(o, bron, basis) {
  const s = D.seizoen(o.nu);
  const r = await rijen(o.c, 'SELECT COALESCE(SUM(punten), 0) AS p FROM seizoen_punt WHERE account_id = ? AND seizoen = ?', [o.accountId, s.nr]);
  const punten = D.seizoenPunten(basis, Number(r[0].p), s.week);
  const x = await rijen(o.c, 'INSERT IGNORE INTO seizoen_punt (account_id, bron, seizoen, punten, basis, t) VALUES (?, ?, ?, ?, ?, ?)',
    [o.accountId, String(bron).slice(0, 40), s.nr, punten, basis, new Date(o.nu)]);
  return x.affectedRows ? punten : 0;
}

// lidmaatschap uit één plek (lib/lid.js, lid_periode op de klok van de server) als nummer 0/1/2; nooit de kopie
// accounts.tier, die na afloop nog even doorloopt (misbruikronde 12 dec: XP-boost en ruilen bleven dan)
async function tierVan(c, accountId, nu = Date.now()) {
  return (await require('../lib/lid').stand(c, accountId, nu)).nr;
}

async function spelerVan(o) {
  const tier = await tierVan(o.c, o.accountId, o.nu);
  const z = await rijen(o.c, "SELECT COUNT(*) AS n FROM bezit WHERE account_id = ? AND soort = 'zaak'", [o.accountId]);
  const f = await rijen(o.c, 'SELECT focus FROM doel_speler WHERE account_id = ?', [o.accountId]);
  return { id: o.accountId, rang: o.tegoed.rang, tier, zaken: Number(z[0].n), focus: f.length ? f[0].focus : 'klussen' };
}

// ---------------------------------------------------------------------------------------------------- boosts

/*
 * Extra XP voor klussen die afliepen terwijl een boost aanstond: BOOST_DEEL van de XP van die klus, als klus_xp.
 * Elke klus hooguit één keer (boost_klus). Werkt achteraf; GET /api/doelen roept dit aan, en de klusroute kan het na
 * elke klus aanroepen (voorstel aan M1-07). Geeft de som van de extra XP.
 */
async function boostVerreken(o) {
  const b = await rijen(o.c, `SELECT sleutel, start_op, tot FROM boost WHERE account_id = ? AND start_op IS NOT NULL
    AND start_op <= ? AND tot > ? ORDER BY start_op`, [o.accountId, new Date(o.nu), new Date(o.nu - 7 * TIJD.DAG)]);
  let som = 0;
  for (const x of b) {
    const k = await rijen(o.c, `SELECT k.id, k.uitslag FROM klus_ticket k LEFT JOIN boost_klus bk ON bk.account_id = k.account_id
      AND bk.ticket = k.id WHERE k.account_id = ? AND k.soort = 'klus' AND k.status = 'klaar' AND k.klaar_op >= ? AND k.klaar_op < ?
      AND k.klaar_op <= ? AND bk.ticket IS NULL ORDER BY k.klaar_op`, [o.accountId, x.start_op, x.tot, new Date(o.nu)]);
    for (const t of k) {
      const u = leesJson(t.uitslag) || {};
      // xpKlus: de XP van de klus zelf (sinds A2-9 is xp in de uitslag inclusief de extra XP)
      const extra = Math.round((Number(u.xpKlus != null ? u.xpKlus : u.xp) || 0) * D.G.BOOST_DEEL);
      await rijen(o.c, 'INSERT INTO boost_klus (account_id, ticket, sleutel, xp, t) VALUES (?, ?, ?, ?, ?)',
        [o.accountId, t.id, x.sleutel, Math.max(0, extra), new Date(o.nu)]);
      if (extra > 0) {
        const r = await o.boek('xp', extra, 'klus_xp', { ref: 'boost:' + t.id, detail: { boost: x.sleutel } });
        o.tegoed.xp = r.saldo;
        o.tegoed.rang = RANG.stand(r.saldo).rang;
        som += extra;
      }
    }
  }
  return som;
}

// wat er aan boosts is: { actief: {tot} | null, reeks: n ongebruikt, lid: n vandaag nog, per: 'dag'|'week' }
async function boostStand(c, accountId, tier, nu) {
  const rij = await rijen(c, 'SELECT sleutel, bron, start_op, tot FROM boost WHERE account_id = ?', [accountId]);
  const actief = rij.find(r => r.tot && ms(r.tot) > nu && ms(r.start_op) <= nu);
  const reeks = rij.filter(r => r.bron === 'reeks' && r.start_op == null).length;
  const lb = LID.xpBoost[LID.tier(tier)];
  const vandaag = 'lid:' + TIJD.dag(nu) + ':';
  const lid = lb.per === 'dag' ? Math.max(0, lb.aantal - rij.filter(r => r.sleutel.startsWith(vandaag)).length) : 0;
  return { actief: actief ? { tot: ms(actief.tot), bron: actief.bron } : null, reeks, lid, deel: D.G.BOOST_DEEL, duurMs: D.G.BOOST_MS };
}

// ---------------------------------------------------------------------------------------------------- doelen bijwerken

// Doelen van vandaag trekken als ze er nog niet zijn.
async function zorgDag(o, sp) {
  const dag = TIJD.dag(o.nu);
  const er = await rijen(o.c, 'SELECT 1 AS er FROM doel_dag WHERE account_id = ? AND dag = ?', [o.accountId, dag]);
  if (er.length) return dag;
  const begin = dagStart(dag);
  const oud = await rijen(o.c, `SELECT doel_id, af_op FROM doel WHERE account_id = ? AND dag >= ? AND dag < ?`,
    [o.accountId, D.plusDagen(dag, -D.G.STAPEL_DAGEN - 1), dag]);
  const al = oud.filter(r => r.af_op == null).map(r => r.doel_id);
  sp.recent = oud.map(r => r.doel_id);
  await rijen(o.c, 'INSERT INTO doel_dag (account_id, dag, rang, ruil, gemaakt_op) VALUES (?, ?, ?, 0, ?)', [o.accountId, dag, sp.rang, new Date(o.nu)]);
  const tot = dagStart(D.plusDagen(dag, D.G.STAPEL_DAGEN + 1));
  for (let vak = 1; vak <= D.G.DOELEN_PER_DAG; vak++) {
    const d = D.trek(sp, dag, vak, al, 0);
    if (!d) continue;
    al.push(d.id);
    await rijen(o.c, 'INSERT INTO doel (account_id, dag, vak, doel_id, n, alt_n, van, tot) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [o.accountId, dag, vak, d.id, D.doelN(d, sp.rang), D.doelAltN(d, sp.rang), new Date(begin), new Date(tot)]);
  }
  return dag;
}

const DOEL_KOL = `DATE_FORMAT(dag, '%Y-%m-%d') AS dag, vak, doel_id, n, alt_n, van, tot, af_op, opgehaald_op, beloning`;

// Doelen die nog meetellen (niet af en tot nog niet voorbij het moment van de vorige meting) bijwerken: af_op zetten.
async function werkBij(o, sp) {
  const open = await rijen(o.c, `SELECT ${DOEL_KOL} FROM doel WHERE account_id = ? AND af_op IS NULL AND tot > ?`,
    [o.accountId, new Date(o.nu - 7 * TIJD.DAG)]);
  if (!open.length) return;
  const items = open.map(r => {
    const d = D.doel(r.doel_id);
    return { meter: d ? d.meter : null, n: Number(r.n), van: ms(r.van), tot: ms(r.tot),
      alt: d && d.alt && r.alt_n ? { meter: d.alt.meter, n: Number(r.alt_n) } : null };
  });
  const st = await meet(o.c, o.accountId, sp, items, o.nu);
  for (let i = 0; i < open.length; i++) {
    if (st[i].af == null) continue;
    await rijen(o.c, 'UPDATE doel SET af_op = ?, af_dag = ? WHERE account_id = ? AND dag = ? AND vak = ? AND af_op IS NULL',
      [new Date(st[i].af), TIJD.dag(st[i].af), o.accountId, open[i].dag, open[i].vak]);
  }
}

// Reeks uitrekenen, mijlpalen en reeksboosts toekennen (eenmalig, INSERT IGNORE).
async function werkReeksBij(o) {
  const r = await rijen(o.c, "SELECT DISTINCT DATE_FORMAT(af_dag, '%Y-%m-%d') AS d FROM doel WHERE account_id = ? AND af_dag IS NOT NULL", [o.accountId]);
  const vandaag = TIJD.dag(o.nu);
  const rk = D.reeks(r.map(x => x.d), vandaag);
  const nieuw = [];
  for (const m of D.MIJLPALEN) {
    if (rk.beste < m.dagen) break;
    const bel = m.soort === 'geld' ? { geld: E.centen(m.I * E.I(o.tegoed.rang)) } : { soort: m.soort };
    const x = await rijen(o.c, 'INSERT IGNORE INTO reeks_mijlpaal (account_id, dagen, op, beloning) VALUES (?, ?, ?, ?)',
      [o.accountId, m.dagen, new Date(o.nu), JSON.stringify(bel)]);
    if (!x.affectedRows) continue;
    if (bel.geld) {
      const g = await geefBeloning(o, { geld: bel.geld }, 'dagdoel', 'reeks:' + m.dagen, null);
      await rijen(o.c, 'UPDATE reeks_mijlpaal SET beloning = ? WHERE account_id = ? AND dagen = ?',
        [JSON.stringify({ geld: g.geld }), o.accountId, m.dagen]);
    }
    nieuw.push(m.dagen);
  }
  for (const wk of rk.weken) {
    await rijen(o.c, "INSERT IGNORE INTO boost (account_id, sleutel, bron, gekregen_op) VALUES (?, ?, 'reeks', ?)",
      [o.accountId, 'reeks:' + wk, new Date(o.nu)]);
  }
  const mp = await rijen(o.c, 'SELECT dagen, op, beloning FROM reeks_mijlpaal WHERE account_id = ? ORDER BY dagen', [o.accountId]);
  const volgende = D.MIJLPALEN.find(m => m.dagen > rk.beste);
  return {
    lengte: rk.lengte, beste: rk.beste, pauzeOver: rk.pauzeOver, gemistDezeWeek: rk.gemistDezeWeek, dagen: rk.dagen,
    vandaagGeteld: r.some(x => x.d === vandaag), nieuw,
    mijlpalen: mp.map(x => ({ dagen: Number(x.dagen), op: ms(x.op), beloning: leesJson(x.beloning) })),
    volgende: volgende ? volgende.dagen : null
  };
}

// Alles bijwerken (binnen een opdracht): doelen van vandaag, voortgang, reeks, boost-XP.
async function bijwerken(o) {
  const sp = await spelerVan(o);
  const dag = await zorgDag(o, sp);
  await werkBij(o, sp);
  const reeks = await werkReeksBij(o);
  const boostXp = await boostVerreken(o);
  return { sp, dag, reeks, boostXp };
}

// Wat de speler ziet.
async function overzicht(o, b) {
  const { sp, dag } = b;
  const ouder = D.plusDagen(dag, -D.G.STAPEL_DAGEN);
  const rij = await rijen(o.c, `SELECT ${DOEL_KOL} FROM doel WHERE account_id = ?
    AND (dag >= ? OR (af_op IS NOT NULL AND opgehaald_op IS NULL)) ORDER BY dag DESC, vak`, [o.accountId, ouder]);
  // vandaag, dan gehaalde die nog opgehaald kunnen worden, dan open gestapelde (de nieuwste eerst, samen hooguit 6 open)
  const vandaag = rij.filter(r => r.dag === dag);
  const ophalen = rij.filter(r => r.dag !== dag && r.af_op != null && r.opgehaald_op == null);
  const open = rij.filter(r => r.dag !== dag && r.af_op == null && ms(r.tot) > o.nu)
    .slice(0, Math.max(0, D.G.OPEN_MAX - vandaag.filter(r => r.af_op == null).length));
  const lijst = vandaag.concat(ophalen, open);
  const nog = lijst.filter(r => r.af_op == null && D.doel(r.doel_id));
  const items = nog.map(r => {
    const d = D.doel(r.doel_id);
    return { meter: d.meter, n: Number(r.n), van: ms(r.van), tot: ms(r.tot), alt: d.alt && r.alt_n ? { meter: d.alt.meter, n: Number(r.alt_n) } : null };
  });
  const st = await meet(o.c, o.accountId, sp, items, o.nu);
  const stVan = new Map(nog.map((r, i) => [r.dag + ':' + r.vak, st[i]]));
  const ru = await ruimte(o.c, o.accountId, sp.rang, o.nu);
  // Wat je echt krijgt bij ophalen, uit dezelfde regels als ophalen(): de rang van het moment dat het doel gehaald werd,
  // geld hooguit de ruimte onder het weekplafond, XP hooguit wat de daggrens nog toelaat. Zo springt het bedrag niet bij
  // ophalen (speeltest eenvoud punt 13: eerst € 260, daarna € 200).
  const verwacht = async (rang) => {
    const x = D.beloningDoel(rang);
    return { geld: Math.min(x.geld || 0, ru.ruimte), xp: x.xp ? await xpBuiten(o.c, o.accountId, o.tegoed.rang, x.xp, o.nu) : 0, punten: x.punten || 0 };
  };
  const bel = await verwacht(sp.rang);
  const belAf = new Map();
  for (const r of lijst) {
    if (r.af_op == null || r.opgehaald_op != null) continue;
    const rg = await rangOp(o.c, o.accountId, ms(r.af_op), o.tegoed.rang);
    if (!belAf.has(rg)) belAf.set(rg, await verwacht(rg));
    belAf.set(r.dag + ':' + r.vak, belAf.get(rg));
  }
  const doelen = lijst.filter(r => D.doel(r.doel_id)).map(r => {
    const d = D.doel(r.doel_id);
    const n = Number(r.n), alt = r.alt_n == null ? null : Number(r.alt_n);
    const s = stVan.get(r.dag + ':' + r.vak) || { waarde: 0, altWaarde: null };
    const af = r.af_op != null;
    return {
      dag: r.dag, vak: Number(r.vak), id: r.doel_id, focus: d.focus, tekst: D.doelTekst(d, n, alt, euro), geld: !!d.geld,
      n, voortgang: af ? n : s.waarde, alt: alt == null ? null : { n: alt, voortgang: af ? null : s.altWaarde },
      af, afOp: ms(r.af_op), opgehaald: r.opgehaald_op != null, tot: ms(r.tot), gestapeld: r.dag !== dag,
      beloning: r.opgehaald_op != null ? leesJson(r.beloning) : belAf.get(r.dag + ':' + r.vak) || bel
    };
  });
  // de bonus voor alle drie: op de rang van het laatst gehaalde doel als ze alle drie af zijn, anders op de rang van nu
  let rangAlle = sp.rang;
  const afVandaag = vandaag.filter(r => r.af_op != null);
  if (afVandaag.length === D.G.DOELEN_PER_DAG) rangAlle = await rangOp(o.c, o.accountId, Math.max(...afVandaag.map(r => ms(r.af_op))), o.tegoed.rang);
  const alle = D.beloningAlle(rangAlle);
  const dd = await rijen(o.c, 'SELECT ruil, bonus_op FROM doel_dag WHERE account_id = ? AND dag = ?', [o.accountId, dag]);
  return {
    nu: o.nu, dag, volgendeWissel: TIJD.volgendeWissel(o.nu), focus: sp.focus, focussen: D.FOCUS,
    ruil: { gedaan: Number(dd[0].ruil), max: LID.dagdoelenRuilen[LID.tier(sp.tier)] },
    doelen,
    alleDrie: { beloning: Object.assign({}, alle, { geld: Math.min(alle.geld || 0, ru.ruimte) }), opgehaald: dd[0].bonus_op != null },
    reeks: b.reeks,
    boost: await boostStand(o.c, o.accountId, sp.tier, o.nu),
    plafond: ru
  };
}

// ---------------------------------------------------------------------------------------------------- acties

async function ophalen(o, body) {
  const dag = typeof body.dag === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.dag) ? body.dag : null;
  const vak = Number(body.vak);
  if (!dag || !(vak >= 1 && vak <= 3)) throw new SpelFout(400, 'ongeldig', 'Dit doel ken ik niet.');
  const b = await bijwerken(o);
  const r = await rijen(o.c, `SELECT ${DOEL_KOL} FROM doel WHERE account_id = ? AND dag = ? AND vak = ? FOR UPDATE`, [o.accountId, dag, vak]);
  if (!r.length) throw new SpelFout(404, 'geen_doel', 'Dit doel ken ik niet.');
  if (r[0].opgehaald_op != null) throw new SpelFout(409, 'al_opgehaald', 'Dit heb je al opgehaald.');
  if (r[0].af_op == null) throw new SpelFout(409, 'niet_af', 'Dit doel is nog niet gehaald.');
  const ref = `doel:${dag}:${vak}`;
  const uit = await geefBeloning(o, D.beloningDoel(await rangOp(o.c, o.accountId, ms(r[0].af_op), o.tegoed.rang)), 'dagdoel', ref, ref);
  await rijen(o.c, 'UPDATE doel SET opgehaald_op = ?, beloning = ? WHERE account_id = ? AND dag = ? AND vak = ? AND opgehaald_op IS NULL',
    [new Date(o.nu), JSON.stringify(uit), o.accountId, dag, vak]);
  // alle drie van die dag binnen: de bonus, één keer
  let bonus = null;
  const alle = await rijen(o.c, 'SELECT COUNT(*) AS n, SUM(opgehaald_op IS NOT NULL) AS op FROM doel WHERE account_id = ? AND dag = ?', [o.accountId, dag]);
  const dd = await rijen(o.c, 'SELECT bonus_op FROM doel_dag WHERE account_id = ? AND dag = ? FOR UPDATE', [o.accountId, dag]);
  if (Number(alle[0].n) === D.G.DOELEN_PER_DAG && Number(alle[0].op) === D.G.DOELEN_PER_DAG && dd.length && dd[0].bonus_op == null) {
    const laatst = await rijen(o.c, 'SELECT MAX(af_op) AS t FROM doel WHERE account_id = ? AND dag = ?', [o.accountId, dag]);
    bonus = await geefBeloning(o, D.beloningAlle(await rangOp(o.c, o.accountId, ms(laatst[0].t), o.tegoed.rang)), 'dagdoel', 'alle:' + dag, 'alle:' + dag);
    await rijen(o.c, 'UPDATE doel_dag SET bonus_op = ? WHERE account_id = ? AND dag = ?', [new Date(o.nu), o.accountId, dag]);
  }
  return Object.assign({ opgehaald: { dag, vak, beloning: uit }, bonus }, await overzicht(o, b), { tegoed: tegoed.voorBrowser(o.tegoed) });
}

async function ruil(o, body) {
  const vak = Number(body.vak);
  if (!(vak >= 1 && vak <= 3)) throw new SpelFout(400, 'ongeldig', 'Dit doel ken ik niet.');
  const b = await bijwerken(o);
  const dag = b.dag;
  const dd = await rijen(o.c, 'SELECT ruil FROM doel_dag WHERE account_id = ? AND dag = ? FOR UPDATE', [o.accountId, dag]);
  const max = LID.dagdoelenRuilen[LID.tier(b.sp.tier)];
  if (Number(dd[0].ruil) >= max) throw new SpelFout(409, 'ruil_op', 'Je hebt vandaag al geruild.', { max });
  const r = await rijen(o.c, `SELECT ${DOEL_KOL} FROM doel WHERE account_id = ? AND dag = ? AND vak = ? FOR UPDATE`, [o.accountId, dag, vak]);
  if (!r.length) throw new SpelFout(404, 'geen_doel', 'Dit doel ken ik niet.');
  if (r[0].af_op != null) throw new SpelFout(409, 'al_af', 'Dit doel heb je al gehaald.');
  const open = await rijen(o.c, 'SELECT doel_id FROM doel WHERE account_id = ? AND dag >= ? AND af_op IS NULL',
    [o.accountId, D.plusDagen(dag, -D.G.STAPEL_DAGEN)]);
  const nr = Number(dd[0].ruil) + 1;
  const d = D.trek(b.sp, dag, vak, open.map(x => x.doel_id).concat(r[0].doel_id), nr);
  if (!d) throw new SpelFout(409, 'geen_ander', 'Er is nu geen ander doel.');
  await rijen(o.c, 'UPDATE doel SET doel_id = ?, n = ?, alt_n = ?, van = ? WHERE account_id = ? AND dag = ? AND vak = ?',
    [d.id, D.doelN(d, b.sp.rang), D.doelAltN(d, b.sp.rang), new Date(o.nu), o.accountId, dag, vak]);
  await rijen(o.c, 'UPDATE doel_dag SET ruil = ? WHERE account_id = ? AND dag = ?', [nr, o.accountId, dag]);
  return Object.assign({ geruild: { vak, id: d.id } }, await overzicht(o, b));
}

async function focus(o, body) {
  if (!D.FOCUS.includes(body.focus)) throw new SpelFout(400, 'ongeldig', 'Deze focus ken ik niet.');
  await rijen(o.c, `INSERT INTO doel_speler (account_id, focus, bijgewerkt_op) VALUES (?, ?, ?)
    ON DUPLICATE KEY UPDATE focus = VALUES(focus), bijgewerkt_op = VALUES(bijgewerkt_op)`, [o.accountId, body.focus, new Date(o.nu)]);
  const b = await bijwerken(o);
  return Object.assign({ vanaf: TIJD.volgendeWissel(o.nu) }, await overzicht(o, b));
}

async function boostAan(o, body) {
  const b = await bijwerken(o);
  const st = await boostStand(o.c, o.accountId, b.sp.tier, o.nu);
  if (st.actief) throw new SpelFout(409, 'boost_loopt', 'Er loopt al een boost.', { tot: st.actief.tot });
  const wil = body.bron === 'reeks' || body.bron === 'lid' ? body.bron : null;
  let sleutel = null;
  if ((wil === 'reeks' || (!wil && st.reeks > 0)) && st.reeks > 0) {
    const r = await rijen(o.c, "SELECT sleutel FROM boost WHERE account_id = ? AND bron = 'reeks' AND start_op IS NULL ORDER BY sleutel LIMIT 1 FOR UPDATE", [o.accountId]);
    sleutel = r[0].sleutel;
    await rijen(o.c, 'UPDATE boost SET start_op = ?, tot = ? WHERE account_id = ? AND sleutel = ?',
      [new Date(o.nu), new Date(o.nu + D.G.BOOST_MS), o.accountId, sleutel]);
  } else if ((wil === 'lid' || !wil) && st.lid > 0) {
    const lb = LID.xpBoost[LID.tier(b.sp.tier)];
    sleutel = 'lid:' + TIJD.dag(o.nu) + ':' + (lb.aantal - st.lid + 1);
    await rijen(o.c, "INSERT INTO boost (account_id, sleutel, bron, gekregen_op, start_op, tot) VALUES (?, ?, 'lid', ?, ?, ?)",
      [o.accountId, sleutel, new Date(o.nu), new Date(o.nu), new Date(o.nu + D.G.BOOST_MS)]);
  } else {
    throw new SpelFout(409, 'geen_boost', 'Je hebt nu geen boost.');
  }
  return Object.assign({ boostAan: { sleutel, tot: o.nu + D.G.BOOST_MS } }, await overzicht(o, b));
}

// ---------------------------------------------------------------------------------------------------- routes

function stuurFout(res, e) {
  res.status(e.status).set('Cache-Control', 'no-store').json(Object.assign({ fout: e.tekst, code: e.code }, e.extra));
}

// Gedeelde opbouw voor de routes van doelen, contracten en seizoen.
function maakRouter(ctx) {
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
  // lezen: bijwerken als opdracht van de server zelf; schrijven: met de sleutel van de browser
  const server = (id, route, fn) => opdracht.voer(ctx.db, { accountId: id, sleutel: null, herkomst: 'server', route, nu: klok() }, fn);
  // alleen de velden van `verzoek` (ook voor contracten.js en seizoen.js)
  const voer = (id, body, route, verzoek, fn) => {
    VELDEN.eis(body, Object.keys(verzoek));
    return opdracht.voer(ctx.db, { accountId: id, sleutel: body.opdracht, herkomst: 'speler', route, verzoek, nu: klok() }, fn);
  };
  const stuur = (res, x) => res.set('Cache-Control', 'no-store').json(x);
  return { lezen, schrijven, speler, doe, server, voer, stuur };
}

function doelen(app, ctx) {
  const r = maakRouter(ctx);

  app.get('/api/doelen', r.lezen, r.doe(async (req, res) => {
    const id = r.speler(req);
    const uit = await r.server(id, 'doelen/kijk', async o => overzicht(o, await bijwerken(o)));
    r.stuur(res, uit.antwoord);
  }));

  app.post('/api/doelen/ophalen', r.schrijven, r.doe(async (req, res) => {
    const id = r.speler(req);
    const b = req.body || {};
    const uit = await r.voer(id, b, 'doelen/ophalen', { dag: b.dag, vak: b.vak }, o => ophalen(o, b));
    r.stuur(res, uit.antwoord);
  }));

  app.post('/api/doelen/ruil', r.schrijven, r.doe(async (req, res) => {
    const id = r.speler(req);
    const b = req.body || {};
    const uit = await r.voer(id, b, 'doelen/ruil', { vak: b.vak }, o => ruil(o, b));
    r.stuur(res, uit.antwoord);
  }));

  app.post('/api/doelen/focus', r.schrijven, r.doe(async (req, res) => {
    const id = r.speler(req);
    const b = req.body || {};
    const uit = await r.voer(id, b, 'doelen/focus', { focus: b.focus }, o => focus(o, b));
    r.stuur(res, uit.antwoord);
  }));

  app.post('/api/doelen/boost', r.schrijven, r.doe(async (req, res) => {
    const id = r.speler(req);
    const b = req.body || {};
    const uit = await r.voer(id, b, 'doelen/boost', { bron: b.bron }, o => boostAan(o, b));
    r.stuur(res, uit.antwoord);
  }));
}

module.exports = doelen;
Object.assign(module.exports, {
  METERS, meet, feiten, stand, ruimte, xpBuiten, geefBeloning, geefPunten, boostVerreken, boostStand, bijwerken,
  spelerVan, tierVan, rangOp, maakRouter, dagStart, leesJson, euro, XP_BUITEN, GELD_SOORTEN
});
