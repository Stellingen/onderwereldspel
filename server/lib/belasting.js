'use strict';
// Belasting op wit vermogen (M2-04, ontwerp 01 §9.10, FEITEN §4).
//
//   0,3% per dag over het wit vermogen tussen 30 × I(r) en 150 × I(r), 0,6% over wat daarboven zit. Onder 30 × I(r) niets.
//   Wit vermogen = bank + spaarrekening + lopende deposito's + beleggingen (koers nu) + panden (waarde nu) + zaken (60% van de inleg)
//                  + auto's die niet gestolen zijn (waarde nu). Zwart (zak en kluis) telt niet: zwart is contant.
//   De nachttaak (server/taken/nacht.js) rekent één keer per speldag af; "Belasting morgen" komt uit morgen().
//
// Ook hier: de koers van een index uit de markt (vastgoed per stadsdeel, autoklasse). De markt (M2-01) is de baas over
// koersen; zonder koers is de index 1. Een index staat op INDEX_BASIS (100) bij de start.
// Bedragen in hele centen; de rang komt uit het tegoed op het moment van afrekenen.

const E = require('../../gedeeld/regels/eenheden');
const PANDEN = require('../../gedeeld/data/panden');
const ZAKEN = require('../../gedeeld/data/zaken');
const AUTOS = require('../../gedeeld/data/autos');
const { rijen, getal } = require('./boek');

const B = Object.freeze({
  VRIJ_I: 30,           // vrijstelling = 30 × I(r)
  GRENS_I: 150,         // daarboven het hoge tarief
  LAAG: 0.003,          // 0,3% per dag
  HOOG: 0.006           // 0,6% per dag
});

const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());

function leesJson(x) {
  if (x == null) return null;
  if (Buffer.isBuffer(x)) x = x.toString('utf8');
  if (typeof x === 'object') return x;
  try { return JSON.parse(String(x)); } catch (e) { return null; }
}

// Belasting voor één dag in hele centen (naar beneden afgerond: nooit meer dan het tarief).
function bedrag(vermogen, rang) {
  const I = E.I(rang);
  const vrij = B.VRIJ_I * I, grens = B.GRENS_I * I;
  const v = Math.max(0, vermogen);
  const laag = Math.max(0, Math.min(v, grens) - vrij);
  const hoog = Math.max(0, v - grens);
  return Math.floor(laag * B.LAAG + hoog * B.HOOG);
}

function vrijstelling(rang) { return E.centen(B.VRIJ_I * E.I(rang)); }

// Indexen van de markt, als factor (1 = basis). Ontbreekt het fonds of de tabel, dan 1.
async function indexen(q, ids) {
  const uit = {};
  for (const id of ids) uit[id] = 1;
  if (!ids.length) return uit;
  try {
    const r = await rijen(q, `SELECT fonds_id, prijs FROM markt_staat WHERE fonds_id IN (${ids.map(() => '?').join(',')})`, ids);
    for (const x of r) {
      const p = Number(x.prijs);
      if (p > 0) uit[x.fonds_id] = p / PANDEN.P.INDEX_BASIS;
    }
  } catch (e) { /* markt nog niet gevuld: index 1 */ }
  return uit;
}
async function index(q, id) { return (await indexen(q, [id]))[id]; }

// Waarde van de auto's en panden in een lijst bezitsrijen (op tijdstip nu).
async function waarden(q, rijenBezit, nu) {
  const ids = new Set();
  for (const r of rijenBezit) {
    if (r.soort === 'pand' && PANDEN.pand(r.ref)) ids.add(PANDEN.indexFonds(PANDEN.pand(r.ref)));
    if (r.soort === 'auto' && AUTOS.klasse(r.ref)) ids.add(AUTOS.klasse(r.ref).index);
  }
  const idx = await indexen(q, [...ids]);
  return rijenBezit.map(r => {
    const d = leesJson(r.data) || {};
    if (r.soort === 'pand') {
      const p = PANDEN.pand(r.ref);
      return p ? PANDEN.prijs(p, idx[PANDEN.indexFonds(p)]) : 0;
    }
    if (r.soort === 'auto') {
      const k = AUTOS.klasse(r.ref);
      return k ? AUTOS.waarde({ basis: getal(r.inleg), staat: d.staat, deel: d.deel, sinds: ms(r.sinds) }, idx[k.index], nu) : 0;
    }
    if (r.soort === 'zaak') return Math.floor(getal(r.inleg) * ZAKEN.Z.VERKOOP);
    return 0;
  });
}

/*
 * Wit vermogen van één speler op tijdstip nu, per onderdeel. Leest zonder slot (binnen een opdracht staat het tegoed al
 * vast, en daarmee alles van deze speler). bank = het saldo dat de aanroeper meegeeft, of uit het tegoed.
 */
async function vermogen(q, accountId, nu, bank = null) {
  if (bank == null) {
    const t = await rijen(q, 'SELECT bank FROM tegoed WHERE account_id = ?', [accountId]);
    bank = t.length ? getal(t[0].bank) : 0;
  }
  const dep = await rijen(q, "SELECT COALESCE(SUM(bedrag), 0) AS som FROM deposito WHERE account_id = ? AND status = 'loopt'", [accountId]);
  const sp = await rijen(q, 'SELECT spaar FROM bank_rekening WHERE account_id = ?', [accountId]);
  let beleggen = 0;
  try {
    const pos = await rijen(q, `SELECT p.aantal, s.prijs FROM markt_positie p JOIN markt_staat s ON s.fonds_id = p.fonds_id
      WHERE p.account_id = ? AND p.aantal > 0`, [accountId]);
    for (const x of pos) beleggen += Math.floor(Number(x.aantal) * Number(x.prijs) * 100);
  } catch (e) { beleggen = 0; }
  const bz = await rijen(q, "SELECT id, soort, ref, inleg, sinds, data FROM bezit WHERE account_id = ? AND soort IN ('zaak','pand','auto')", [accountId]);
  const w = await waarden(q, bz, nu);
  let panden = 0, zaken = 0, autos = 0;
  bz.forEach((r, i) => {
    if (r.soort === 'pand') panden += w[i];
    else if (r.soort === 'zaak') zaken += w[i];
    else if (r.soort === 'auto' && !(leesJson(r.data) || {}).gestolen) autos += w[i];
  });
  const deel = { bank, spaar: sp.length ? getal(sp[0].spaar) : 0, deposito: getal(dep[0].som), beleggen, panden, zaken, autos };
  deel.totaal = deel.bank + deel.spaar + deel.deposito + deel.beleggen + deel.panden + deel.zaken + deel.autos;
  return deel;
}

// Wat de speler morgen om 05:00 betaalt als er niets verandert.
async function morgen(q, accountId, rang, nu) {
  const v = await vermogen(q, accountId, nu);
  return { vermogen: v, vrijstelling: vrijstelling(rang), bedrag: bedrag(v.totaal, rang) };
}

module.exports = { B, bedrag, vrijstelling, vermogen, morgen, indexen, index, waarden, leesJson };
