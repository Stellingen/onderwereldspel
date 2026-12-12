'use strict';
// Lidmaatschap op de server (M2-12, ontwerp 02 §6.6, advies 02-techniek/07 §3.3 en §3.6, FEITEN §3, D45, D52).
//
// De ene plek waar de server bepaalt welk lidmaatschap een speler NU heeft. Bron is alleen `lid_periode`:
//   tier = hoogste tier met van <= nu < tot (en niet ingetrokken), op de klok van de server. Alles wat de browser meestuurt
//   (tier, dagen, einddatum, bron) telt nergens: geen functie hier leest een verzoek.
// accounts.tier en accounts.tier_tot zijn een afgeleide kopie (herbereken) voor lijsten en de sessie; tier_tot is het einde
// van de aaneengesloten reeks periodes met minstens die tier. Wie de kopie leest, gebruikt uitAccount(): voorbij tier_tot is
// het gratis, dus de kopie geeft nooit te lang voordeel. Wie zeker wil zijn (elke actie met waarde), vraagt tier().
//
// Afloop (D52, advies 05-stad-wereld/10 §3.7): een periode die afloopt, raakt nooit bezit, tegoed of grootboek. Alleen de
// tier verandert; wat boven de grens van Gratis ligt, blijft staan en gaat op slot (dat regelt de route die de grens leest).
//
// Afspraak met andere pakketten (deze namen blijven):
//   tier(q, accountId, nu)          → 'gratis' | 'vip' | 'hr'           (q = db van de server of een verbinding)
//   stand(q, accountId, nu)         → { tier, nr (0..2), tot (ms | null), bron }
//   uitAccount(acc, nu)             → 'gratis' | 'vip' | 'hr' uit req.account (tier, tier_tot), zonder database
//   herbereken(q, accountId, nu)    accounts.tier en tier_tot bijwerken uit lid_periode
//   toekennen(c, {...})             een periode erbij (beheer, cadeau, code, compensatie, proef); geeft de periode
//   intrekken(c, {...})             een periode stoppen (beheer)
//   startProef(c, accountId, nu)    de proefweek High roller, één keer per account (binnen opdracht.voer)
//   compensatie(db, {...})          alle actieve leden N dagen erbij
//   periodes(q, accountId, nu)      lopende en komende periodes voor weergave

const LID = require('../../gedeeld/regels/lid');
const RANG = require('../../gedeeld/regels/rangen');
const { SpelFout, rijen } = require('./boek');
const { tx } = require('../db/tx');

const DAG = 864e5;
const NAAM = ['gratis', 'vip', 'hr'];
const NR = { gratis: 0, vip: 1, hr: 2 };
const BRONNEN = Object.freeze(['abonnement', 'los', 'cadeau', 'code', 'beheer', 'compensatie', 'proef']);
const MAX_DAGEN = 3660;                    // toekennen door beheer: hooguit 10 jaar in één keer
const PROEF_DAGEN = LID.proef.dagen;       // 7 (FEITEN §3.3, D45)
const PROEF_RANG = (() => {               // Sjacheraar (D101); de rang komt uit rangen.js, niet uit een los getal
  const i = RANG.RANGEN.findIndex(r => r.naam === 'Sjacheraar');
  return i >= 0 ? i : LID.proef.rang;
})();

const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());
const tierNr = t => (t === 1 || t === 'vip' ? 1 : t === 2 || t === 'hr' ? 2 : 0);

// De periodes die op `nu` lopen, hoogste tier eerst.
const LOPEND = `SELECT id, tier, van, tot, bron FROM lid_periode
  WHERE account_id = ? AND van <= ? AND tot > ? AND ingetrokken_op IS NULL ORDER BY tier DESC, tot DESC`;

/*
 * De stand op `nu` (ms, de klok van de server). tot = einde van de aaneengesloten reeks periodes met minstens deze tier
 * (een periode die precies aansluit of overlapt, telt mee), zodat "VIP tot" klopt als er twee achter elkaar liggen.
 */
async function stand(q, accountId, nu = Date.now()) {
  const t = new Date(nu);
  const lopend = await rijen(q, LOPEND, [accountId, t, t]);
  if (!lopend.length) return { tier: 'gratis', nr: 0, tot: null, bron: null };
  const nr = Number(lopend[0].tier);
  const verder = await rijen(q, `SELECT van, tot FROM lid_periode WHERE account_id = ? AND tier >= ? AND tot > ?
    AND ingetrokken_op IS NULL ORDER BY van`, [accountId, nr, t]);
  let tot = Math.max(...lopend.filter(r => Number(r.tier) >= nr).map(r => ms(r.tot)));
  for (let veranderd = true; veranderd;) {
    veranderd = false;
    for (const r of verder) {
      if (ms(r.van) <= tot && ms(r.tot) > tot) { tot = ms(r.tot); veranderd = true; }
    }
  }
  return { tier: NAAM[nr], nr, tot, bron: lopend[0].bron };
}

async function tier(q, accountId, nu = Date.now()) { return (await stand(q, accountId, nu)).tier; }

// Uit de kopie in accounts (req.account van mw/sessie.js). Voorbij tier_tot (of zonder tier_tot) is het gratis.
function uitAccount(acc, nu = Date.now()) {
  const nr = tierNr(acc && Number(acc.tier));
  if (!nr) return 'gratis';
  const tot = ms(acc.tier_tot);
  if (tot == null || !(tot > nu)) return 'gratis';
  return NAAM[nr];
}

async function herbereken(q, accountId, nu = Date.now()) {
  const st = await stand(q, accountId, nu);
  await rijen(q, 'UPDATE accounts SET tier = ?, tier_tot = ? WHERE id = ?', [st.nr, st.tot == null ? null : new Date(st.tot), accountId]);
  return st;
}

// Waar een nieuwe periode van deze tier begint: na de lopende en aansluitende periodes met dezelfde of een hogere tier
// (stapelen, zoals los kopen in 02 §6.6). Een hogere tier dan wat er loopt, begint meteen en loopt ernaast.
async function beginVoor(q, accountId, nr, nu) {
  const r = await rijen(q, `SELECT van, tot FROM lid_periode WHERE account_id = ? AND tier >= ? AND tot > ?
    AND ingetrokken_op IS NULL ORDER BY van`, [accountId, nr, new Date(nu)]);
  let begin = nu;
  for (let veranderd = true; veranderd;) {
    veranderd = false;
    for (const x of r) if (ms(x.van) <= begin && ms(x.tot) > begin) { begin = ms(x.tot); veranderd = true; }
  }
  return begin;
}

/*
 * Een periode toekennen. o = { accountId, tier (1|2|'vip'|'hr'), dagen | tot (ms), van (ms, standaard: stapelen),
 *   bron, bronId, reden, door, nu }. Alle waarden komen van de server (beheer, code, proef), nooit uit een spelersverzoek.
 * Geeft { id, tier, van, tot, bron }. Werkt daarna accounts.tier en tier_tot bij.
 */
async function toekennen(c, o) {
  const nu = typeof o.nu === 'number' ? o.nu : Date.now();
  const nr = tierNr(o.tier);
  if (nr < 1) throw new Error('tier moet vip of hr zijn');
  if (!BRONNEN.includes(o.bron)) throw new Error(`onbekende bron: ${o.bron}`);
  if (!Number.isInteger(o.accountId) || o.accountId <= 0) throw new Error('accountId ontbreekt');
  const van = typeof o.van === 'number' ? o.van : await beginVoor(c, o.accountId, nr, nu);
  let tot;
  if (typeof o.tot === 'number') tot = o.tot;
  else if (Number.isInteger(o.dagen) && o.dagen > 0 && o.dagen <= MAX_DAGEN) tot = van + o.dagen * DAG;
  else throw new Error('dagen (1..' + MAX_DAGEN + ') of tot ontbreekt');
  if (!(tot > van)) throw new Error('tot moet na van liggen');
  const r = await rijen(c, `INSERT INTO lid_periode (account_id, tier, van, tot, bron, bron_id, reden, door)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [o.accountId, nr, new Date(van), new Date(tot), o.bron, o.bronId == null ? null : o.bronId,
    o.reden == null ? null : String(o.reden).slice(0, 200), o.door == null ? null : o.door]);
  await herbereken(c, o.accountId, nu);
  return { id: Number(r.insertId), tier: NAAM[nr], van, tot, bron: o.bron };
}

// Een periode stoppen: vanaf nu telt hij niet meer. o = { periodeId, accountId (controle), door, nu }.
async function intrekken(c, o) {
  const nu = typeof o.nu === 'number' ? o.nu : Date.now();
  const r = await rijen(c, 'SELECT id, account_id, tier, van, tot, bron, ingetrokken_op FROM lid_periode WHERE id = ? FOR UPDATE', [o.periodeId]);
  if (!r.length || (o.accountId != null && Number(r[0].account_id) !== o.accountId)) {
    throw new SpelFout(404, 'geen_periode', 'Deze periode bestaat niet.');
  }
  if (r[0].ingetrokken_op || ms(r[0].tot) <= nu) throw new SpelFout(409, 'al_voorbij', 'Deze periode loopt al niet meer.');
  await rijen(c, 'UPDATE lid_periode SET ingetrokken_op = ?, ingetrokken_door = ? WHERE id = ?', [new Date(nu), o.door || null, o.periodeId]);
  const accountId = Number(r[0].account_id);
  await herbereken(c, accountId, nu);
  return { id: Number(r[0].id), accountId, tier: NAAM[Number(r[0].tier)], van: ms(r[0].van), tot: ms(r[0].tot), bron: r[0].bron };
}

/*
 * De proefweek High roller (D45): één keer per account, vanaf Sjacheraar, 7 dagen, zonder betaalgegevens, zelf gestart.
 * Binnen opdracht.voer (o.c met tegoed vergrendeld, o.tegoed.rang van de server). Eén voorwaardelijke UPDATE op
 * accounts.proef_gebruikt maakt dat twee gelijktijdige verzoeken samen één proefweek geven.
 */
async function startProef(o) {
  const id = o.accountId;
  if (o.tegoed.rang < PROEF_RANG) {
    throw new SpelFout(403, 'rang_te_laag', `De proefweek kan vanaf ${RANG.RANGEN[PROEF_RANG].naam}.`, { vanafRang: PROEF_RANG });
  }
  const nu = await stand(o.c, id, o.nu);
  if (nu.nr >= NR.hr) throw new SpelFout(409, 'al_hr', 'Je bent al High roller. Bewaar je proefweek voor later.');
  const r = await rijen(o.c, 'UPDATE accounts SET proef_gebruikt = 1 WHERE id = ? AND proef_gebruikt = 0', [id]);
  if (!r.affectedRows) throw new SpelFout(409, 'proef_gebruikt', 'Je proefweek heb je al gehad.');
  // Een VIP neemt de proefweek ook één keer (besluit groepseigenaar 12 dec, FEITEN §13). De VIP-tijd die onder de proefweek
  // valt, gaat niet verloren: die komt er na afloop achteraan (een VIP-periode met bron 'proef'), zodat je terugkomt als VIP
  // met dezelfde resterende tijd als toen je begon.
  const proef = await toekennen(o.c, { accountId: id, tier: 'hr', van: o.nu, dagen: PROEF_DAGEN, bron: 'proef', reden: 'proefweek', nu: o.nu });
  if (nu.nr === NR.vip && nu.tot != null) {
    const onder = Math.min(PROEF_DAGEN * DAG, nu.tot - o.nu);
    if (onder > 0) {
      const van = await beginVoor(o.c, id, NR.vip, o.nu);
      await toekennen(o.c, { accountId: id, tier: 'vip', van, tot: van + onder, bron: 'proef', reden: 'VIP-tijd onder de proefweek', nu: o.nu });
    }
  }
  return proef;
}

/*
 * Compensatie na een storing: elk account met een lopende periode krijgt `dagen` erbij in zijn huidige tier, achter zijn
 * eigen reeks. o = { dagen, reden, door, nu }. Geeft het aantal accounts. Eén transactie per account.
 */
async function compensatie(db, o) {
  const nu = typeof o.nu === 'number' ? o.nu : Date.now();
  if (!Number.isInteger(o.dagen) || o.dagen < 1 || o.dagen > 31) throw new SpelFout(400, 'ongeldig', 'Kies 1 tot 31 dagen.');
  const pool = db.pool || db;
  const ids = await rijen(pool, `SELECT DISTINCT account_id FROM lid_periode WHERE van <= ? AND tot > ? AND ingetrokken_op IS NULL`,
    [new Date(nu), new Date(nu)]);
  let n = 0;
  for (const { account_id: a } of ids) {
    const accountId = Number(a);
    const klaar = await tx(pool, async c => {
      await rijen(c, 'SELECT id FROM accounts WHERE id = ? FOR UPDATE', [accountId]);
      const st = await stand(c, accountId, nu);
      if (!st.nr) return false;
      await toekennen(c, { accountId, tier: st.nr, dagen: o.dagen, bron: 'compensatie', reden: o.reden, door: o.door, nu });
      return true;
    });
    if (klaar) n++;
  }
  return n;
}

// Lopende en komende periodes (voor de speler en beheer). Ingetrokken en voorbij blijven weg, tenzij alles = true.
async function periodes(q, accountId, nu = Date.now(), { alles = false } = {}) {
  const r = await rijen(q, `SELECT id, tier, van, tot, bron, bron_id, reden, door, ingetrokken_op FROM lid_periode WHERE account_id = ?
    ${alles ? '' : 'AND tot > ? AND ingetrokken_op IS NULL'} ORDER BY van, id`, alles ? [accountId] : [accountId, new Date(nu)]);
  return r.map(x => ({
    id: Number(x.id), tier: NAAM[Number(x.tier)], van: ms(x.van), tot: ms(x.tot), bron: x.bron,
    loopt: ms(x.van) <= nu && ms(x.tot) > nu && !x.ingetrokken_op,
    ...(alles ? { bronId: x.bron_id == null ? null : Number(x.bron_id), reden: x.reden, door: x.door == null ? null : Number(x.door), ingetrokken: ms(x.ingetrokken_op) } : {})
  }));
}

module.exports = {
  tier, stand, uitAccount, herbereken, beginVoor, toekennen, intrekken, startProef, compensatie, periodes,
  NAAM, NR, BRONNEN, PROEF_DAGEN, PROEF_RANG, MAX_DAGEN, tierNr
};
