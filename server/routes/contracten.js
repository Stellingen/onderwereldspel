'use strict';
// Weekcontracten (M2-07, ontwerp 01 §2.1, advies 01-spel/06 §3.4, FEITEN §9).
//
//   GET  /api/contracten                               aanbod van deze week, gekozen contracten met voortgang, reputatie
//   POST /api/contracten/kies {nr, opdracht}           een contract uit het aanbod van deze week nemen (hooguit 3)
//   POST /api/contracten/ophalen {week, nr, opdracht}  beloning van een af contract
//
// Maandag 05:00 (Amsterdam) staan er 5 aanbiedingen klaar, getrokken met hash(speler, week) uit wat bij je rang past.
// Iedereen kiest er 3; in het klikspel is dat voor elk lidmaatschap gelijk (het Kroon-contract van High roller hoort bij
// de stad). Voortgang telt vanaf het kiezen, uit dezelfde feiten als de dagdoelen (routes/doelen.js meet): elke klus of
// boeking één keer. Niet af aan het eind van de week: het contract loopt één week door met behoud van voortgang, daarna
// vervalt het zonder straf. Een af contract kan altijd worden opgehaald.
//
// Beloning voor iedereen gelijk: 0,15 × I(r) wit, 400 × X(r) XP (daggrens XP zonder energie), 60 seizoenspunten; alle
// gekozen contracten van een week af: +40 punten. Geld valt onder het weekplafond van routes/doelen.js (ruimte).

const D = require('../../gedeeld/data/doelen');
const TIJD = require('../../gedeeld/tijd');
const tegoed = require('../lib/tegoed');
const { SpelFout, rijen } = require('../lib/boek');
const doelen = require('./doelen');

const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());
const KOL = `DATE_FORMAT(week, '%Y-%m-%d') AS week, nr, contract_id, rang, delen, gekozen_op, tot, af_op, opgehaald_op, beloning`;

// het aanbod van deze week aanmaken als het er nog niet is
async function zorgWeek(o, sp) {
  const week = D.maandag(TIJD.dag(o.nu));
  const er = await rijen(o.c, 'SELECT 1 AS er FROM contract WHERE account_id = ? AND week = ? LIMIT 1', [o.accountId, week]);
  if (er.length) return week;
  const tot = doelen.dagStart(D.plusDagen(week, 7 * (1 + D.G.CONTRACT_DOOR_WEKEN)));
  const lijst = D.aanbod(sp, week);
  for (let i = 0; i < lijst.length; i++) {
    const c = lijst[i];
    const delen = c.delen.map(d => ({ meter: d.meter, n: D.deelN(d, sp.rang) }));
    await rijen(o.c, `INSERT IGNORE INTO contract (account_id, week, nr, contract_id, rang, delen, tot) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [o.accountId, week, i + 1, c.id, sp.rang, JSON.stringify(delen), new Date(tot)]);
  }
  return week;
}

// gekozen contracten die nog lopen: voortgang meten en af_op zetten
async function werkBij(o, sp) {
  const open = await rijen(o.c, `SELECT ${KOL} FROM contract WHERE account_id = ? AND gekozen_op IS NOT NULL AND af_op IS NULL
    AND tot > ?`, [o.accountId, new Date(o.nu - 7 * TIJD.DAG)]);
  if (!open.length) return;
  const st = await doelen.meet(o.c, o.accountId, sp,
    open.map(r => ({ delen: doelen.leesJson(r.delen), van: ms(r.gekozen_op), tot: ms(r.tot) })), o.nu);
  for (let i = 0; i < open.length; i++) {
    if (st[i].af == null) continue;
    await rijen(o.c, 'UPDATE contract SET af_op = ? WHERE account_id = ? AND week = ? AND nr = ? AND af_op IS NULL',
      [new Date(st[i].af), o.accountId, open[i].week, open[i].nr]);
  }
}

async function bijwerken(o) {
  const sp = await doelen.spelerVan(o);
  const week = await zorgWeek(o, sp);
  await werkBij(o, sp);
  return { sp, week };
}

function vorm(r, st, euro) {
  const c = D.contract(r.contract_id);
  const delen = doelen.leesJson(r.delen) || [];
  return {
    week: r.week, nr: Number(r.nr), id: r.contract_id, naam: c ? c.naam : r.contract_id, opdrachtgever: c ? c.opdrachtgever : null,
    delen: delen.map((d, i) => {
      const def = c ? c.delen[i] : null;
      const tekst = def ? def.tekst.replace('{n}', String(d.n)).replace('{bedrag}', euro(d.n)) : d.meter;
      return { tekst, n: d.n, voortgang: r.af_op != null ? d.n : st ? st.delen[i] : 0 };
    }),
    gekozen: r.gekozen_op != null, gekozenOp: ms(r.gekozen_op), tot: ms(r.tot),
    af: r.af_op != null, afOp: ms(r.af_op), opgehaald: r.opgehaald_op != null,
    beloning: r.opgehaald_op != null ? doelen.leesJson(r.beloning) : D.beloningContract(Number(r.rang))
  };
}

async function overzicht(o, b) {
  const { sp, week } = b;
  const rij = await rijen(o.c, `SELECT ${KOL} FROM contract WHERE account_id = ? AND (week = ?
    OR (gekozen_op IS NOT NULL AND af_op IS NULL AND tot > ?) OR (af_op IS NOT NULL AND opgehaald_op IS NULL))
    ORDER BY week DESC, nr`, [o.accountId, week, new Date(o.nu)]);
  const lopend = rij.filter(r => r.gekozen_op != null && r.af_op == null);
  const st = await doelen.meet(o.c, o.accountId, sp,
    lopend.map(r => ({ delen: doelen.leesJson(r.delen), van: ms(r.gekozen_op), tot: ms(r.tot) })), o.nu);
  const stVan = new Map(lopend.map((r, i) => [r.week + ':' + r.nr, st[i]]));
  const lijst = rij.map(r => Object.assign(vorm(r, stVan.get(r.week + ':' + r.nr), doelen.euro), { doorgeschoven: r.week !== week }));
  const rep = await rijen(o.c, 'SELECT contract_id, COUNT(*) AS n FROM contract WHERE account_id = ? AND opgehaald_op IS NOT NULL GROUP BY contract_id', [o.accountId]);
  const reputatie = {};
  for (const x of rep) {
    const c = D.contract(x.contract_id);
    if (c) reputatie[c.opdrachtgever] = (reputatie[c.opdrachtgever] || 0) + Number(x.n);
  }
  return {
    nu: o.nu, week, weekTot: doelen.dagStart(D.plusDagen(week, 7)),
    kiezen: { gedaan: rij.filter(r => r.week === week && r.gekozen_op != null).length, max: D.G.CONTRACT_KIES },
    aanbod: lijst.filter(x => x.week === week && !x.gekozen),
    lopend: lijst.filter(x => x.gekozen && !x.opgehaald),
    reputatie,
    plafond: await doelen.ruimte(o.c, o.accountId, sp.rang, o.nu)
  };
}

async function kies(o, body) {
  const nr = Number(body.nr);
  if (!(nr >= 1 && nr <= D.G.CONTRACT_AANBOD)) throw new SpelFout(400, 'ongeldig', 'Dit contract ken ik niet.');
  const b = await bijwerken(o);
  const rij = await rijen(o.c, `SELECT ${KOL} FROM contract WHERE account_id = ? AND week = ? FOR UPDATE`, [o.accountId, b.week]);
  const r = rij.find(x => Number(x.nr) === nr);
  if (!r) throw new SpelFout(404, 'geen_contract', 'Dit contract ken ik niet.');
  if (r.gekozen_op != null) throw new SpelFout(409, 'al_gekozen', 'Dit contract heb je al.');
  if (rij.filter(x => x.gekozen_op != null).length >= D.G.CONTRACT_KIES) {
    throw new SpelFout(409, 'kies_op', 'Je hebt deze week al drie contracten.', { max: D.G.CONTRACT_KIES });
  }
  await rijen(o.c, 'UPDATE contract SET gekozen_op = ? WHERE account_id = ? AND week = ? AND nr = ?', [new Date(o.nu), o.accountId, b.week, nr]);
  return Object.assign({ gekozen: { week: b.week, nr } }, await overzicht(o, b));
}

async function ophalen(o, body) {
  const week = typeof body.week === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.week) ? body.week : null;
  const nr = Number(body.nr);
  if (!week || !(nr >= 1 && nr <= D.G.CONTRACT_AANBOD)) throw new SpelFout(400, 'ongeldig', 'Dit contract ken ik niet.');
  const b = await bijwerken(o);
  const r = await rijen(o.c, `SELECT ${KOL} FROM contract WHERE account_id = ? AND week = ? AND nr = ? FOR UPDATE`, [o.accountId, week, nr]);
  if (!r.length) throw new SpelFout(404, 'geen_contract', 'Dit contract ken ik niet.');
  if (r[0].opgehaald_op != null) throw new SpelFout(409, 'al_opgehaald', 'Dit heb je al opgehaald.');
  if (r[0].af_op == null) throw new SpelFout(409, 'niet_af', 'Dit contract is nog niet af.');
  const ref = `contract:${week}:${nr}`;
  const rang = await doelen.rangOp(o.c, o.accountId, new Date(r[0].af_op).getTime(), o.tegoed.rang);   // rang van het moment dat het af was
  const uit = await doelen.geefBeloning(o, D.beloningContract(rang), 'contract', ref, ref);
  await rijen(o.c, 'UPDATE contract SET opgehaald_op = ?, beloning = ? WHERE account_id = ? AND week = ? AND nr = ? AND opgehaald_op IS NULL',
    [new Date(o.nu), JSON.stringify(uit), o.accountId, week, nr]);
  // alle gekozen contracten van die week opgehaald (en dat waren er drie): extra seizoenspunten, één keer
  let bonus = 0;
  const w = await rijen(o.c, `SELECT SUM(gekozen_op IS NOT NULL) AS gekozen, SUM(opgehaald_op IS NOT NULL) AS op FROM contract
    WHERE account_id = ? AND week = ?`, [o.accountId, week]);
  if (Number(w[0].gekozen) === D.G.CONTRACT_KIES && Number(w[0].op) === D.G.CONTRACT_KIES) {
    bonus = await doelen.geefPunten(o, 'contracten:' + week, D.G.CONTRACT_ALLE_PUNTEN);
  }
  return Object.assign({ opgehaald: { week, nr, beloning: uit }, bonusPunten: bonus }, await overzicht(o, b),
    { tegoed: tegoed.voorBrowser(o.tegoed) });
}

function contracten(app, ctx) {
  const r = doelen.maakRouter(ctx);

  app.get('/api/contracten', r.lezen, r.doe(async (req, res) => {
    const id = r.speler(req);
    const uit = await r.server(id, 'contracten/kijk', async o => overzicht(o, await bijwerken(o)));
    r.stuur(res, uit.antwoord);
  }));

  app.post('/api/contracten/kies', r.schrijven, r.doe(async (req, res) => {
    const id = r.speler(req);
    const b = req.body || {};
    const uit = await r.voer(id, b, 'contracten/kies', { nr: b.nr }, o => kies(o, b));
    r.stuur(res, uit.antwoord);
  }));

  app.post('/api/contracten/ophalen', r.schrijven, r.doe(async (req, res) => {
    const id = r.speler(req);
    const b = req.body || {};
    const uit = await r.voer(id, b, 'contracten/ophalen', { week: b.week, nr: b.nr }, o => ophalen(o, b));
    r.stuur(res, uit.antwoord);
  }));
}

module.exports = contracten;
module.exports.bijwerken = bijwerken;
