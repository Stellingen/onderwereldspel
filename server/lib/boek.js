'use strict';
// Grootboek (M1-05, ontwerp 02 §6.2 en §7.1, 01 §14.1, advies 02-database §1 punt 3).
//
// Elke geldbeweging is precies één regel in `grootboek` met het saldo erna; `tegoed` en `grootboek` veranderen samen in
// dezelfde transactie. Een boeking wordt nooit gewijzigd of verwijderd; corrigeren is een nieuwe regel (soort 'correctie').
// Bedragen zijn hele centen (xp: punten) als gewoon JavaScript-getal. Elk saldo blijft tussen 0 en SALDO_MAX (1e15 cent,
// gedeeld/grenzen.js): ruim binnen wat JavaScript exact telt. Een boeking die daarbuiten komt, wordt geweigerd.
//
// boek() verwacht een open transactie en vergrendelt de rij in `tegoed` zelf (FOR UPDATE); gaat alles via
// lib/opdracht.js, dan heeft die het slot al en kost dat niets extra.

const { MUNTEN, isMunt, isSoort, isHerkomst } = require('../../gedeeld/bronnen');
const { G: GRENS } = require('../../gedeeld/grenzen');
const rangen = require('../../gedeeld/regels/rangen');

const PLAFOND = GRENS.SALDO_MAX;

// Fout die de speler mag zien: status, code en een korte tekst. Routes sturen {fout, code, ...extra}.
class SpelFout extends Error {
  constructor(status, code, tekst, extra) {
    super(tekst || code);
    this.name = 'SpelFout';
    this.status = status;
    this.code = code;
    this.tekst = tekst || 'Dat ging niet.';
    this.extra = extra || {};
    this.expose = true;
  }
}

// Een BIGINT uit de database als exact getal (mysql2 geeft boven 2^53 een tekst; dat mag nooit voorkomen).
function getal(x) {
  const n = typeof x === 'number' ? x : Number(x);
  if (!Number.isSafeInteger(n)) throw new Error(`bedrag uit de database is geen exact geheel getal: ${x}`);
  return n;
}

// rijen van een query, voor een verbinding (c.query) en voor de db van de server (db.q)
async function rijen(x, sql, params) {
  if (typeof x.q === 'function') return x.q(sql, params);
  const [r] = await x.query(sql, params);
  return r;
}

/*
 * Eén boeking. opt = { ref, opdracht (sleutel), herkomst ('speler'|'server'|'beheer'), detail (object), t (ms of Date) }.
 * Geeft { id, munt, bedrag, saldo }. Gooit SpelFout 'te_weinig' (onder nul), 'plafond' (boven SALDO_MAX) of een gewone
 * fout bij een programmeerfout (onbekende munt of soort, geen heel getal).
 */
async function boek(c, accountId, munt, bedrag, soort, opt = {}) {
  if (!isMunt(munt)) throw new Error(`onbekende munt: ${munt}`);
  if (!isSoort(soort)) throw new Error(`onbekende soort boeking: ${soort} (zie gedeeld/bronnen.js)`);
  if (!Number.isSafeInteger(bedrag) || bedrag === 0 || Math.abs(bedrag) > PLAFOND) {
    throw new Error(`bedrag moet een geheel getal zijn, niet 0 en hooguit ${PLAFOND}: ${bedrag}`);
  }
  const herkomst = opt.herkomst || 'server';
  if (!isHerkomst(herkomst)) throw new Error(`onbekende herkomst: ${herkomst}`);
  if (opt.ref != null && String(opt.ref).length > 40) throw new Error('ref langer dan 40 tekens');
  const t = opt.t instanceof Date ? opt.t : new Date(opt.t || Date.now());

  const r = await rijen(c, `SELECT ${munt} AS saldo, xp FROM tegoed WHERE account_id = ? FOR UPDATE`, [accountId]);
  if (!r.length) throw new SpelFout(404, 'geen_tegoed', 'Dit account heeft nog geen tegoed.');
  const voor = getal(r[0].saldo);
  const na = voor + bedrag;
  if (na < 0) throw new SpelFout(409, 'te_weinig', 'Daar heb je niet genoeg geld voor.', { munt, saldo: voor, nodig: -bedrag });
  if (na > PLAFOND) throw new SpelFout(409, 'plafond', 'Meer past er niet op deze rekening.', { munt, saldo: voor });

  if (munt === 'xp') {
    const rang = rangen.stand(na).rang;
    await rijen(c, 'UPDATE tegoed SET xp = ?, rang = ?, bijgewerkt_op = ? WHERE account_id = ?', [na, rang, t, accountId]);
  } else {
    await rijen(c, `UPDATE tegoed SET ${munt} = ?, bijgewerkt_op = ? WHERE account_id = ?`, [na, t, accountId]);
  }
  const uit = await rijen(c,
    'INSERT INTO grootboek (account_id, t, munt, bedrag, saldo_na, soort, ref, opdracht, herkomst, detail) VALUES (?,?,?,?,?,?,?,?,?,?)',
    [accountId, t, munt, bedrag, na, soort, opt.ref == null ? null : String(opt.ref), opt.opdracht || null, herkomst,
      opt.detail == null ? null : JSON.stringify(opt.detail)]);
  telBoeking(accountId);
  return { id: Number(uit.insertId), munt, bedrag, saldo: na };
}

// Haak "bij elke 50e boeking per speler" (02 §6.3): de bewaker kijkt dan buiten de transactie naar die speler. De telling
// staat in het geheugen van dit proces (een herstart begint opnieuw; de nachtelijke run dekt de rest). server/index.js
// zet de haak buiten de testmodus: zetHaak(accountId => ...).
const HAAK_ELKE = 50;
const HAAK_WACHT_MS = 2000;                  // na de commit van de lopende transactie
const geteld = new Map();
let haak = null;
function zetHaak(fn) { haak = typeof fn === 'function' ? fn : null; geteld.clear(); }
function telBoeking(accountId) {
  if (!haak) return;
  const n = (geteld.get(accountId) || 0) + 1;
  if (n < HAAK_ELKE) { geteld.set(accountId, n); return; }
  geteld.delete(accountId);
  const fn = haak;
  setTimeout(() => { Promise.resolve().then(() => fn(accountId)).catch(() => { /* de nacht vangt het op */ }); }, HAAK_WACHT_MS).unref();
}

/*
 * De gewone weg voor het casino (integrator, 12 dec): een ronde verschuift bank (wit) en zwart in het tegoed zonder een
 * grootboekregel, want casino_ronde is het grootboek van het casino (02 §6.5, lib/tegoed.js afstem telt die rondes mee).
 * Dezelfde controles als boek(): de rij vergrendeld (FOR UPDATE), hele centen, nooit onder nul (409 te_weinig) en nooit
 * boven het plafond (409 plafond). delta = { bank, zwart } in centen (0 mag). Geeft het saldo erna { bank, zwart }.
 */
async function verschuifCasino(c, accountId, delta, opt = {}) {
  const d = { bank: delta && delta.bank != null ? delta.bank : 0, zwart: delta && delta.zwart != null ? delta.zwart : 0 };
  for (const m of ['bank', 'zwart']) {
    if (!Number.isSafeInteger(d[m]) || Math.abs(d[m]) > PLAFOND) throw new Error(`casino: ${m} moet een geheel getal zijn: ${d[m]}`);
  }
  const t = opt.t instanceof Date ? opt.t : new Date(opt.t || Date.now());
  const r = await rijen(c, 'SELECT bank, zwart FROM tegoed WHERE account_id = ? FOR UPDATE', [accountId]);
  if (!r.length) throw new SpelFout(404, 'geen_tegoed', 'Dit account heeft nog geen tegoed.');
  const na = { bank: getal(r[0].bank) + d.bank, zwart: getal(r[0].zwart) + d.zwart };
  for (const m of ['bank', 'zwart']) {
    if (na[m] < 0) throw new SpelFout(409, 'te_weinig', 'Daar heb je niet genoeg geld voor.', { munt: m, saldo: na[m] - d[m], nodig: -d[m] });
    if (na[m] > PLAFOND) throw new SpelFout(409, 'plafond', 'Meer past er niet op deze rekening.', { munt: m, saldo: na[m] - d[m] });
  }
  if (d.bank || d.zwart) await rijen(c, 'UPDATE tegoed SET bank = ?, zwart = ?, bijgewerkt_op = ? WHERE account_id = ?', [na.bank, na.zwart, t, accountId]);
  return na;
}

// Meer boekingen na elkaar in dezelfde transactie; faalt er één, dan faalt de hele transactie.
async function boekAlles(c, accountId, regels, opt = {}) {
  const uit = [];
  for (const r of regels) uit.push(await boek(c, accountId, r.munt, r.bedrag, r.soort, Object.assign({}, opt, r.opt)));
  return uit;
}

module.exports = { boek, boekAlles, verschuifCasino, SpelFout, PLAFOND, MUNTEN, getal, rijen, zetHaak, HAAK_ELKE };
