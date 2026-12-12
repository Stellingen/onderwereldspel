'use strict';
// Bronnen en justitie op de server (M1-06, ontwerp 01 §4 en §7, 02 §6.2).
//
// Energie, gezondheid en hitte staan in `bron` als {w, t}; cel en ziekenhuis in `justitie`. De regels staan in
// gedeeld/bronnen.js; dit bestand leest en schrijft alleen de rijen. De tijd is altijd `nu` van de server.
//
// Gebruik binnen lib/opdracht.js (het tegoed is dan al vergrendeld):
//   const st = await bron.laad(c, id, nu);      // vergrendelt bron en justitie, rekent alles uit tot nu
//   bron.eisVrij(st, nu);                        // gooit 409 in_cel of in_ziekenhuis
//   R.neemEnergie(st, 12); R.hitteErbij(st, 4);  // wijzigen met de regels uit gedeeld/bronnen.js
//   await bron.zetCel(ctx, st, {straf, reden});  // arrestatie: cel, beslag, recidive
//   await bron.bewaar(c, id, st, nu);            // alles terugschrijven

const R = require('../../gedeeld/bronnen');
const LID = require('../../gedeeld/regels/lid');
const { SpelFout, rijen } = require('./boek');
const lid = require('./lid');   // lidmaatschap uit één plek (lid_periode)

const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());
const datum = x => (x == null ? null : new Date(x));
const DAG_MS = 24 * 3600 * 1000;

function leesJson(x) {
  if (x == null) return null;
  if (typeof x === 'object' && !Buffer.isBuffer(x)) return x;
  try { return JSON.parse(String(x)); } catch (e) { return null; }
}

// gegevens van de speler die de regels nodig hebben: tier, rang, beginnersdag, training, woning (extra tank, hpBonus)
async function speler(c, accountId, nu = Date.now()) {
  const a = await rijen(c, `SELECT a.gemaakt_op, t.rang FROM accounts a LEFT JOIN tegoed t ON t.account_id = a.id
    WHERE a.id = ?`, [accountId]);
  if (!a.length) throw new SpelFout(404, 'geen_account', 'Dit account bestaat niet.');
  const v = await rijen(c, "SELECT sleutel, niveau FROM vaardigheid WHERE account_id = ? AND soort = 'training' AND sleutel IN ('conditie','charisma')", [accountId]);
  const niveau = s => { const r = v.find(x => x.sleutel === s); return r ? Number(r.niveau) : 0; };
  // laat geladen: routes/bezit.js laadt dit bestand zelf ook
  const w = await require('../routes/bezit').woningEffect(c, accountId);
  return {
    tier: await lid.tier(c, accountId, nu), rang: Number(a[0].rang || 0),
    beginnersdagTot: ms(a[0].gemaakt_op) + DAG_MS,
    conditie: niveau('conditie'), charisma: niveau('charisma'),
    woning: w.woning, enBonus: 0, hpBonus: w.hpBonus   // woning uit bezit (M2-03); kleding komt met M3
  };
}

function uitRijen(sp, b, j, nu) {
  if (!b) return R.begin(sp, nu);
  const st = Object.assign({}, sp, {
    energie: { w: Number(b.energie_w), t: ms(b.energie_t) }, pot: Number(b.pot_w || 0),
    hp: { w: Number(b.hp_w), t: ms(b.hp_t) }, hitte: { w: Number(b.hitte_w), t: ms(b.hitte_t) },
    cel: null, ziekenhuis: null, arrestaties: []
  });
  if (j) {
    if (j.cel_tot) st.cel = { tot: ms(j.cel_tot), sinds: ms(j.cel_sinds), reden: j.cel_reden || null };
    if (j.ziekenhuis_tot) st.ziekenhuis = ms(j.ziekenhuis_tot);
    const a = leesJson(j.arrestaties);
    st.arrestaties = Array.isArray(a) ? a.filter(Number.isFinite) : [];
  }
  return st;
}

/*
 * Laden met slot (in een transactie, ná het tegoed): maakt ontbrekende rijen aan, vergrendelt bron en justitie en geeft
 * de staat op tijdstip nu. Wat sinds de vorige keer afliep (cel, ziekenhuis) staat in st.gebeurd.
 */
async function laad(c, accountId, nu) {
  const sp = await speler(c, accountId, nu);
  // alleen aanmaken als een lezing zonder slot niets vindt (zie tegoed.slot); het tegoed is al vergrendeld
  if (!(await rijen(c, 'SELECT 1 AS er FROM bron WHERE account_id = ?', [accountId])).length) {
    const b0 = R.begin(sp, nu);
    await rijen(c, `INSERT IGNORE INTO bron (account_id, energie_w, energie_t, pot_w, hp_w, hp_t, hitte_w, hitte_t)
      VALUES (?, ?, ?, 0, ?, ?, 0, ?)`, [accountId, b0.energie.w, datum(nu), b0.hp.w, datum(nu), datum(nu)]);
  }
  if (!(await rijen(c, 'SELECT 1 AS er FROM justitie WHERE account_id = ?', [accountId])).length) {
    await rijen(c, 'INSERT IGNORE INTO justitie (account_id, bijgewerkt_op) VALUES (?, ?)', [accountId, datum(nu)]);
  }
  const b = (await rijen(c, 'SELECT * FROM bron WHERE account_id = ? FOR UPDATE', [accountId]))[0];
  const j = (await rijen(c, 'SELECT * FROM justitie WHERE account_id = ? FOR UPDATE', [accountId]))[0];
  return R.nu(uitRijen(sp, b, j, nu), nu);
}

// Lezen zonder slot en zonder schrijven (weergave). Ontbreken de rijen, dan de beginstand.
async function bekijk(q, accountId, nu) {
  const sp = await speler(q, accountId, nu);
  const b = (await rijen(q, 'SELECT * FROM bron WHERE account_id = ?', [accountId]))[0];
  const j = (await rijen(q, 'SELECT * FROM justitie WHERE account_id = ?', [accountId]))[0];
  return R.nu(uitRijen(sp, b, j, nu), nu);
}

// Alles terugschrijven (na laad(), in dezelfde transactie).
async function bewaar(c, accountId, st, nu = Date.now()) {
  await rijen(c, `UPDATE bron SET energie_w = ?, energie_t = ?, pot_w = ?, hp_w = ?, hp_t = ?, hitte_w = ?, hitte_t = ?
    WHERE account_id = ?`, [st.energie.w, datum(st.energie.t), st.pot, st.hp.w, datum(st.hp.t), st.hitte.w, datum(st.hitte.t), accountId]);
  await rijen(c, `UPDATE justitie SET cel_tot = ?, cel_sinds = ?, cel_reden = ?, ziekenhuis_tot = ?, arrestaties = ?,
    bijgewerkt_op = ? WHERE account_id = ?`, [
    st.cel ? datum(st.cel.tot) : null, st.cel ? datum(st.cel.sinds) : null, st.cel ? (st.cel.reden || null) : null,
    st.ziekenhuis ? datum(st.ziekenhuis) : null, JSON.stringify(st.arrestaties || []), datum(nu), accountId]);
}

// Gooit als de speler in de cel of het ziekenhuis ligt (409, met tot wanneer).
function eisVrij(st, nu) {
  const b = R.bezet(st, nu);
  if (b === 'in_cel') throw new SpelFout(409, 'in_cel', 'Je zit in de cel.', { tot: st.cel.tot });
  if (b === 'in_ziekenhuis') throw new SpelFout(409, 'in_ziekenhuis', 'Je ligt in het ziekenhuis.', { tot: st.ziekenhuis });
}

/*
 * Arrestatie (01 §7.2 en §7.3): cel volgens de formule, recidive, beslag van 5% van het zwart in je zak.
 *   ctx  de ctx van opdracht.voer (voor boek en nu)
 *   o    { straf: minuten (klus.cel × factor voor vluchten, praten of meegaan), reden, korting (kleding, familie),
 *          beslag: true/false (standaard true) }
 * Geeft { celTot, duurS, beslag }.
 */
async function zetCel(ctx, st, o) {
  const nu = ctx.nu;
  // o.duurS: een duur die vooraf beloofd is (klusblad, "Meegaan"); dan precies die (speeltest desktop punt 1)
  const duurS = o.duurS != null ? Math.max(0, o.duurS) : R.celDuurS(st, { straf: o.straf, korting: o.korting }, nu);
  let beslag = 0;
  if (o.beslag !== false) {
    const zwart = ctx.tegoed.zwart;
    // o.beslagMax: hooguit zoveel (klus: 3 × de hoogste buit; besluit groepseigenaar 12 dec)
    beslag = Math.floor(zwart * R.B.BESLAG);
    if (o.beslagMax != null) beslag = Math.min(beslag, Math.max(0, Math.floor(o.beslagMax)));
    if (beslag > 0) { await ctx.boek('zwart', -beslag, 'beslag', { ref: o.reden || null }); ctx.tegoed.zwart -= beslag; }
  }
  st.arrestaties.push(nu);
  if (duurS > 0) {
    const tot = nu + Math.round(duurS * 1000);
    st.cel = { tot: st.cel ? Math.max(st.cel.tot, tot) : tot, sinds: st.cel ? st.cel.sinds : nu, reden: o.reden || null };
  }
  return { celTot: st.cel ? st.cel.tot : null, duurS, beslag };
}

// Vrijlaten (borg, ontsnapt): hitte −20 zoals bij vrijkomen.
function vrijlaten(st) {
  if (!st.cel) return;
  st.cel = null;
  st.hitte.w = Math.max(0, st.hitte.w - R.B.HITTE_NA_CEL);
}

/*
 * Ziekenhuis bij gezondheid 0 (01 §7.6): duur ×L, eigen risico 30 × W(r) van de bank (zoveel als er staat; nooit onder
 * nul). Geeft { tot, eigenRisico }.
 */
async function naarZiekenhuis(ctx, st) {
  const nu = ctx.nu;
  const tot = nu + Math.round(R.ziekenhuisDuurS(st) * 1000);
  st.ziekenhuis = tot;
  st.hp = { w: 0, t: tot };
  const kosten = Math.min(R.eigenRisico(st), ctx.tegoed.bank);
  if (kosten > 0) { await ctx.boek('bank', -kosten, 'ziekenhuis'); ctx.tegoed.bank -= kosten; }
  return { tot, eigenRisico: kosten };
}

// Gezondheid eraf; bij 0 naar het ziekenhuis. Geeft { hp, ziekenhuis }.
async function schade(ctx, st, punten) {
  const hp = R.hpErbij(st, -Math.abs(punten));
  if (hp > 0) return { hp, ziekenhuis: null };
  return { hp: 0, ziekenhuis: await naarZiekenhuis(ctx, st) };
}

module.exports = { laad, bekijk, bewaar, eisVrij, zetCel, vrijlaten, naarZiekenhuis, schade, speler };
