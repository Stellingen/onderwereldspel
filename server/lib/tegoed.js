'use strict';
// Tegoed (M1-05): de rij per speler in `tegoed` lezen, vergrendelen en afstemmen met het grootboek.
//
// De rij in `tegoed` is het slot van elke actie van een speler (02 §6.2): wie iets met waarde doet, begint met
// slot(c, id). Sloten altijd in deze volgorde: tegoed → rijen van dezelfde speler (bron, justitie, wacht, klus_ticket,
// bezit, ...) → nooit een rij die alle spelers delen.
//
// Afstemmen (02 §10.3, D40): per account en rekening is het saldo gelijk aan de som van het grootboek plus wat het
// casino per kleur verschoof (Σ (uit − inzet) in casino_ronde; zwart → zwart, wit → bank), tot op de cent.

const { getal, rijen } = require('./boek');
const { MUNTEN } = require('../../gedeeld/bronnen');

function naarObject(r) {
  return {
    accountId: Number(r.account_id),
    zwart: getal(r.zwart), kluis: getal(r.kluis), bank: getal(r.bank), xp: getal(r.xp),
    vermogen: getal(r.vermogen), rang: Number(r.rang), zichtbaar: !!r.zichtbaar
  };
}

const KOLOMMEN = 'account_id, zwart, kluis, bank, xp, vermogen, rang, zichtbaar';

// Zorgt dat de rij er is (alles 0). Een nieuw saldo komt er alleen via boek() bij, nooit hier.
async function zorg(c, accountId, nu = Date.now()) {
  await rijen(c, 'INSERT IGNORE INTO tegoed (account_id, bijgewerkt_op) VALUES (?, ?)', [accountId, new Date(nu)]);
}

// Vergrendelt de rij (SELECT … FOR UPDATE) in een open transactie en geeft het tegoed.
// Let op: maak de rij vooraf aan met maakAan() buiten de transactie (opdracht.voer doet dat). Een INSERT binnen een
// transactie die ook al vergrendelt, geeft bij gelijktijdige verzoeken deadlocks op het gat; en een gewone lezing vóór
// het slot zet de momentopname van de transactie te vroeg, zodat een net vastgelegde opdracht onzichtbaar blijft.
async function slot(c, accountId, nu = Date.now()) {
  const sql = `SELECT ${KOLOMMEN} FROM tegoed WHERE account_id = ? FOR UPDATE`;
  let r = await rijen(c, sql, [accountId]);
  if (!r.length) {
    await zorg(c, accountId, nu);
    r = await rijen(c, sql, [accountId]);
  }
  return naarObject(r[0]);
}

// Rij aanmaken als hij er nog niet is, in een eigen korte transactie (met opnieuw proberen bij een deadlock).
async function maakAan(pool, accountId, nu = Date.now()) {
  const { tx } = require('../db/tx');
  const er = await rijen(pool, 'SELECT 1 AS er FROM tegoed WHERE account_id = ?', [accountId]);
  if (!er.length) await tx(pool, c => zorg(c, accountId, nu));
}

// Lezen zonder slot (weergave). Geeft null als de speler nog geen tegoed heeft.
async function lees(q, accountId) {
  const r = await rijen(q, `SELECT ${KOLOMMEN} FROM tegoed WHERE account_id = ?`, [accountId]);
  return r.length ? naarObject(r[0]) : null;
}

// Wat de browser van het tegoed te zien krijgt.
function voorBrowser(t) {
  return t ? { zwart: t.zwart, kluis: t.kluis, bank: t.bank, xp: t.xp, rang: t.rang } : null;
}

/*
 * Afstemmen van één account of (zonder accountId) van alle accounts. Geeft { ok, verschillen: [{accountId, munt,
 * tegoed, grootboek, casino, verschil}] }. Een account zonder tegoed maar met boekingen is ook een verschil.
 */
async function afstem(q, accountId = null) {
  const waar = accountId == null ? '' : ' WHERE account_id = ?';
  const p = accountId == null ? [] : [accountId];
  const teg = await rijen(q, `SELECT ${KOLOMMEN} FROM tegoed${waar}`, p);
  const gb = await rijen(q, `SELECT account_id, munt, CAST(SUM(bedrag) AS CHAR) AS som FROM grootboek${waar} GROUP BY account_id, munt`, p);
  const cas = await rijen(q, `SELECT account_id, CAST(SUM(uit_zwart - inzet_zwart) AS CHAR) AS zwart,
      CAST(SUM(uit_wit - inzet_wit) AS CHAR) AS wit FROM casino_ronde${waar} GROUP BY account_id`, p);

  const per = new Map();
  const van = id => {
    const k = Number(id);
    if (!per.has(k)) per.set(k, { tegoed: null, grootboek: Object.fromEntries(MUNTEN.map(m => [m, 0])), casino: Object.fromEntries(MUNTEN.map(m => [m, 0])) });
    return per.get(k);
  };
  for (const r of teg) van(r.account_id).tegoed = naarObject(r);
  for (const r of gb) van(r.account_id).grootboek[r.munt] = getal(r.som);
  for (const r of cas) { const x = van(r.account_id); x.casino.zwart = getal(r.zwart || 0); x.casino.bank = getal(r.wit || 0); }

  const verschillen = [];
  for (const [id, x] of per) {
    for (const m of MUNTEN) {
      const saldo = x.tegoed ? x.tegoed[m] : 0;
      const som = x.grootboek[m] + x.casino[m];
      if (saldo !== som || (!x.tegoed && som !== 0)) {
        verschillen.push({ accountId: id, munt: m, tegoed: x.tegoed ? saldo : null, grootboek: x.grootboek[m], casino: x.casino[m], verschil: saldo - som });
      }
    }
  }
  return { ok: verschillen.length === 0, accounts: per.size, verschillen };
}

module.exports = { zorg, maakAan, slot, lees, voorBrowser, afstem, naarObject };
