'use strict';
// De bewaker (M2-05, ontwerp 02 §6.3, advies 02-techniek/05 §3.4 en §3.6).
//
// De bewaker controleert de EIGEN boekingen van de server, nooit claims van de browser. Elke nacht (taak hieronder) per
// account dat de laatste 24 uur klussen deed:
//   1  klusbuit tegen de grens  toegestaan = Σ EV_perfect(klus, rang) × (1 + 1,2/√N)    N = klussen in het venster
//      EV_perfect is de verwachte buit van één poging als de speler perfect speelt (s = 1) met alles wat hij nu eerlijk
//      kan hebben: de slaagkans van het kaartje zelf (de server schreef hem op) zoals die met s = 1 was geweest, zijn rang
//      en vakmanschap van het kaartje, de hoogste stap van die rang en de hoogste bonus van kleding, familie en
//      Peetvadersterren. Een eerlijke perfecte speler komt er praktisch nooit boven (05 §3.4: 99,9e percentiel); wie er
//      boven zit, heeft geld dat de regels niet geven: een fout in de servercode of misbruik. Signaal `invariant`.
//   2  elk kaartje tegen het grootboek: per kaartje is de geboekte buit (soort 'klus', ref = einde van het kaartje,
//      min tegenboekingen) precies wat het kaartje zegt. Een dubbele of losse boeking: signaal `invariant`.
//   3  tempo: 3 of meer kaartjes in 24 uur onder 0,5 × minDuur → verdacht (niveau 2, lib/signalen.js).
// En voor alle accounts: tegoed tegen grootboek (lib/tegoed.js afstem); elk verschil is een signaal `invariant`.
//
// Straffen in lagen (02 §6.3): onmogelijke acties weigeren de routes meteen; de bewaker schrijft alleen signalen en zet
// hooguit `verdacht`. Terugdraaien (niveau 3) doet beheer met terugdraai(): tegenboekingen in het grootboek, nooit een
// regel wissen of wijzigen. Bannen (niveau 4) kan alleen beheer; dat staat niet hier.
//
// Afspraak met andere pakketten:
//   evPerfect(k)                    k = {klus, rang, sterren, kans, s, overslaan, klusNr} → verwachte buit in cent
//   grens(kaartjes)                 → {n, ev, factor, toegestaan}
//   controleer(db, accountId, nu)   → {klus: {...}, kaartjes: [...afwijkingen], tempo: {...}}; schrijft signalen
//   nacht(ctx, nu)                  alles van één nacht; geeft een kleine samenvatting
//   terugdraai(db, {accountId, vanaf, tot, soorten, door, reden, nu}) → {regels, per munt, tekort}
//   taak                            {naam: 'bewaker', elkeMs, doe}: één keer per speldag (na 05:00 Amsterdam)

const M = require('../../gedeeld/regels/misdaden');
const K = require('../../gedeeld/regels/kans');
const RANG = require('../../gedeeld/regels/rangen');
const MG = require('../../gedeeld/mg/tabel');
const TIJD = require('../../gedeeld/tijd');
const { isSoort } = require('../../gedeeld/bronnen');
const opdracht = require('./opdracht');
const tegoed = require('./tegoed');
const signalen = require('./signalen');
const { SpelFout, rijen, getal } = require('./boek');

const VENSTER_MS = 24 * 3600e3;
const FACTOR = 1.2;                         // 1 + 1,2/√N (05 §3.4)
const TEMPO_DEEL = 0.5;                     // onder 0,5 × minDuur
const TEMPO_PER_DAG = 3;                    // 3 keer in 24 uur: verdacht
const PEETVADER_STERREN_MAX = 10;           // rangen.sterBonus telt hooguit 10 sterren
const VAK_STERREN_MAX = 5;
const STUK = 500;
// Wat nooit teruggedraaid wordt: een tegenboeking zelf en correcties van beheer.
const NIET_TERUG = new Set(['terugdraai', 'correctie', 'beheer']);

function leesJson(x) {
  if (x == null) return null;
  if (Buffer.isBuffer(x)) x = x.toString('utf8');
  if (typeof x === 'object') return x;
  try { return JSON.parse(String(x)); } catch (e) { return null; }
}
const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());

// ---------------------------------------------------------------------------------------------------- de grens

/*
 * Verwachte buit (cent) van één poging, perfect gespeeld.
 *   k = { klus (id), rang, sterren (vakmanschap; ontbreekt: 5), kans (slaagkans die de server gebruikte, in punten),
 *         s (score die telde; null bij overslaan), overslaan }
 * Zonder opgeschreven kans: de kans met s = 1 en alle eerlijke bonussen op hun hoogst.
 */
function evPerfect(k) {
  const klus = M.klus(k.klus);
  if (!klus) return 0;
  const rang = Math.max(0, Math.min(19, Math.floor(Number(k.rang) || 0)));
  const sterren = Number.isFinite(Number(k.sterren)) && k.sterren != null ? Math.min(VAK_STERREN_MAX, Math.max(0, Number(k.sterren))) : VAK_STERREN_MAX;
  let p;
  if (Number.isFinite(k.kans)) {
    // dezelfde kans, maar dan met s = 1: gespeeld + 30 × (1 − s); overgeslagen + 6 + 15
    const erbij = k.overslaan ? K.G.OVERSLAAN_KANS + K.G.S_PUNTEN * (1 - K.G.S_MIDDEN) : K.G.S_PUNTEN * (1 - K.score(k.s));
    p = Math.min(K.G.KANS_MAX, Math.max(k.kans, k.kans + erbij));
  } else {
    p = K.kans({ klus, rang, s: 1, sterren, training: K.G.TRAINING[1], uitrusting: K.G.UITRUSTING[1], kleding: K.G.KLEDING[1],
      familie: K.G.FAMILIE[1], achtergrond: K.G.ACHTERGROND[1], misOpRij: K.G.PECH_NA });
  }
  const f = K.buitFactor({ klus, rang, stap: RANG.STAPPEN, s: 1, sterren, kledingBuit: K.G.KLEDING_BUIT_MAX,
    familieBuit: K.G.FAMILIE_BUIT_MAX, peetvaderSterren: rang >= RANG.RANGEN.length - 1 ? PEETVADER_STERREN_MAX : 0 });
  // het bereik van de buit hangt ook van het klusnummer af: de eerste klussen geven het beginnersbereik (K.zacht)
  const b = K.buitBereik({ klus, klusNr: Number.isFinite(Number(k.klusNr)) && k.klusNr != null ? Number(k.klusNr) : undefined });
  // het lid krijgt geld per klus × de lijn (uitslag.lijn, besluit 19 dec); oude kaartjes zonder lijn tellen als 1
  return (p / 100) * ((b[0] + b[1]) / 2) * f * K.lijnVan(k);
}

// De grens over een venster: Σ EV_perfect × (1 + 1,2/√N).
function grens(kaartjes) {
  const n = kaartjes.length;
  if (!n) return { n: 0, ev: 0, factor: 0, toegestaan: 0 };
  let ev = 0;
  for (const k of kaartjes) ev += evPerfect(k);
  const factor = 1 + FACTOR / Math.sqrt(n);
  return { n, ev, factor, toegestaan: ev * factor };
}

// Een kaartje uit klus_ticket in de vorm van evPerfect.
function kaartjeVan(rij) {
  const u = leesJson(rij.uitslag) || {};
  const mg = (u._start && u._start.mg) || {};
  return {
    id: rij.id, klus: rij.ref, rang: mg.rang, sterren: mg.sterren, kans: Number.isFinite(u.kans) ? u.kans : undefined,
    klusNr: u._start && u._start.klusNr != null ? u._start.klusNr : mg.klusNr,
    s: u.s == null ? null : Number(u.s), overslaan: !!u.overslaan, buit: Number(u.buit) || 0, telt: u.telt,
    duurMs: rij.duur_ms == null ? null : Number(rij.duur_ms), spel: rij.spel, mg, lijn: Number(u.lijn) || 1
  };
}

// ---------------------------------------------------------------------------------------------------- per account

async function controleer(db, accountId, nu = Date.now(), { schrijven = true } = {}) {
  const van = new Date(nu - VENSTER_MS), tot = new Date(nu);
  const rij = await rijen(db, `SELECT id, ref, spel, duur_ms, uitslag FROM klus_ticket
    WHERE account_id = ? AND soort = 'klus' AND status <> 'open' AND klaar_op > ? AND klaar_op <= ? ORDER BY klaar_op`, [accountId, van, tot]);
  const kaartjes = rij.map(kaartjeVan);

  // wat de server werkelijk boekte, per kaartje (ref = laatste 12 tekens van het kaartje), min tegenboekingen
  const gb = await rijen(db, `SELECT id, ref, bedrag FROM grootboek WHERE account_id = ? AND soort = 'klus' AND munt = 'zwart'
    AND t > ? AND t <= ?`, [accountId, van, tot]);
  const terug = gb.length ? await rijen(db, `SELECT ref, bedrag FROM grootboek WHERE account_id = ? AND soort = 'terugdraai'
    AND ref IN (?)`, [accountId, gb.map(g => 'gb:' + g.id)]) : [];
  const terugPer = new Map(terug.map(t => [t.ref, getal(t.bedrag)]));
  const perRef = new Map();
  let geboekt = 0;
  for (const g of gb) {
    const netto = getal(g.bedrag) + (terugPer.get('gb:' + g.id) || 0);
    geboekt += netto;
    perRef.set(g.ref, (perRef.get(g.ref) || 0) + netto);
  }

  // 1  de grens
  const gr = grens(kaartjes);
  const boven = gr.n > 0 ? geboekt > gr.toegestaan : geboekt > 0;
  // 2  elk kaartje tegen het grootboek
  const afwijkend = [];
  const gezien = new Set();
  for (const k of kaartjes) {
    const ref = k.id.slice(-12);
    gezien.add(ref);
    const b = perRef.get(ref) || 0;
    if (b !== k.buit) afwijkend.push({ kaartje: k.id, klus: k.klus, kaartjeZegt: k.buit, geboekt: b });
  }
  for (const [ref, b] of perRef) if (!gezien.has(ref) && b !== 0) afwijkend.push({ kaartje: null, ref, kaartjeZegt: 0, geboekt: b });
  // 3  tempo
  let teSnel = 0;
  for (const k of kaartjes) {
    if (k.overslaan || !k.spel || k.duurMs == null) continue;
    let min;
    try { min = MG.stand(k.spel, k.mg).minDuurMs; } catch (e) { continue; }
    if (min > 0 && k.duurMs < TEMPO_DEEL * min) teSnel++;
  }

  const uit = {
    accountId, klus: { n: gr.n, ev: Math.round(gr.ev), toegestaan: Math.round(gr.toegestaan), geboekt, boven },
    afwijkend, tempo: { teSnel, verdacht: teSnel >= TEMPO_PER_DAG }
  };
  if (schrijven) {
    if (boven) {
      await signalen.schrijf(db, { accountId, soort: 'invariant', nu,
        detail: `klusbuit 24 uur € ${Math.round(geboekt / 100)} boven de grens € ${Math.round(gr.toegestaan / 100)} (N = ${gr.n})`,
        getallen: { bron: 'klus', n: gr.n, ev: uit.klus.ev, toegestaan: uit.klus.toegestaan, geboekt } });
    }
    if (afwijkend.length) {
      await signalen.schrijf(db, { accountId, soort: 'invariant', nu,
        detail: `${afwijkend.length} klusboeking(en) wijken af van het kaartje`, getallen: { bron: 'kaartje', afwijkend: afwijkend.slice(0, 10) } });
    }
    if (uit.tempo.verdacht) {
      const a = await rijen(db, 'SELECT verdacht FROM accounts WHERE id = ?', [accountId]);
      if (a.length && !Number(a[0].verdacht)) {
        await signalen.zetVerdacht(db, accountId, true, { nu });
        await signalen.schrijf(db, { accountId, soort: 'verdacht_auto', nu,
          detail: `${teSnel} klussen in 24 uur onder ${TEMPO_DEEL} × minDuur`, getallen: { teSnel } });
      }
    }
  }
  return uit;
}

// ---------------------------------------------------------------------------------------------------- de nacht

async function nacht(ctx, nu = Date.now()) {
  const db = ctx.db;
  const ids = await rijen(db, `SELECT DISTINCT account_id FROM klus_ticket WHERE soort = 'klus' AND status <> 'open'
    AND klaar_op > ? AND klaar_op <= ?`, [new Date(nu - VENSTER_MS), new Date(nu)]);
  let boven = 0, afwijkend = 0, verdacht = 0;
  for (const { account_id: a } of ids) {
    const r = await controleer(db, Number(a), nu);
    if (r.klus.boven) boven++;
    if (r.afwijkend.length) afwijkend++;
    if (r.tempo.verdacht) verdacht++;
  }
  const af = await tegoed.afstem(db);
  const per = new Map();
  for (const v of af.verschillen) { if (!per.has(v.accountId)) per.set(v.accountId, []); per.get(v.accountId).push(v); }
  for (const [accountId, v] of per) {
    await signalen.schrijf(db, { accountId, soort: 'invariant', nu, detail: 'tegoed wijkt af van het grootboek',
      getallen: { bron: 'afstem', verschillen: v } });
  }
  return { accounts: ids.length, boven, afwijkend, verdacht, afstem: per.size };
}

// ---------------------------------------------------------------------------------------------------- terugdraaien

/*
 * Niveau 3, alleen door beheer: tegenboekingen voor de gekozen soorten vanaf `vanaf` (tot `tot`, standaard nu). Per
 * grootboekregel één tegenboeking (soort 'terugdraai', ref 'gb:<id>', herkomst 'beheer'); een regel die al een
 * tegenboeking heeft, slaat hij over, dus twee keer terugdraaien boekt niets dubbel. Geld dat de speler al uitgaf, kan
 * niet onder nul: dan boekt hij wat er is en staat het tekort in de uitkomst en in de regel. Tegoed en grootboek blijven
 * gelijk (alles gaat via lib/boek.js in één transactie). Bezit wordt niet aangeraakt.
 *   o = { accountId, vanaf (ms), tot (ms), soorten: ['klus', ...], door, reden, nu }
 */
async function terugdraai(db, o) {
  const nu = typeof o.nu === 'number' ? o.nu : Date.now();
  const soorten = Array.isArray(o.soorten) ? [...new Set(o.soorten)] : [];
  if (!soorten.length || soorten.some(s => !isSoort(s) || NIET_TERUG.has(s))) throw new SpelFout(400, 'ongeldig', 'Kies de soorten die teruggedraaid worden.');
  if (!Number.isFinite(o.vanaf) || o.vanaf > nu) throw new SpelFout(400, 'ongeldig', 'Kies een tijdstip in het verleden.');
  const tot = Number.isFinite(o.tot) ? Math.min(o.tot, nu) : nu;
  const reden = String(o.reden || '').slice(0, 200);
  const uit = await opdracht.voer(db, { accountId: o.accountId, sleutel: null, herkomst: 'beheer', route: 'bewaker/terugdraai', nu }, async x => {
    const regels = await rijen(x.c, `SELECT id, munt, bedrag, soort, t FROM grootboek WHERE account_id = ? AND t >= ? AND t <= ?
      AND soort IN (?) AND herkomst <> 'beheer' ORDER BY id`, [o.accountId, new Date(o.vanaf), new Date(tot), soorten]);
    const al = regels.length ? new Set((await rijen(x.c, `SELECT ref FROM grootboek WHERE account_id = ? AND soort = 'terugdraai' AND ref IN (?)`,
      [o.accountId, regels.map(r => 'gb:' + r.id)])).map(r => r.ref)) : new Set();
    const saldo = { zwart: x.tegoed.zwart, kluis: x.tegoed.kluis, bank: x.tegoed.bank, xp: x.tegoed.xp };
    // eerst wat de speler terugkrijgt (een teruggedraaide uitgave), dan wat eraf gaat: zo blijft het tekort zo klein mogelijk
    const lijst = regels.filter(r => !al.has('gb:' + r.id)).map(r => ({ id: Number(r.id), munt: r.munt, soort: r.soort, bedrag: getal(r.bedrag) }));
    lijst.sort((a, b) => (a.bedrag < 0 ? 0 : 1) - (b.bedrag < 0 ? 0 : 1) || a.id - b.id);
    const som = { zwart: 0, kluis: 0, bank: 0, xp: 0 }, tekort = { zwart: 0, kluis: 0, bank: 0, xp: 0 };
    let n = 0;
    for (const r of lijst) {
      const tegen = -r.bedrag;
      let x2 = tegen;
      if (tegen < 0) x2 = Math.max(tegen, -saldo[r.munt]);
      const kort = x2 - tegen;
      if (x2 === 0) { tekort[r.munt] += kort; continue; }
      const b = await x.boek(r.munt, x2, 'terugdraai', { ref: 'gb:' + r.id, detail: { van: r.id, soort: r.soort, bedrag: r.bedrag, tekort: kort, reden } });
      saldo[r.munt] = b.saldo;
      som[r.munt] += x2; tekort[r.munt] += kort; n++;
    }
    return { regels: n, overgeslagen: regels.length - lijst.length, som, tekort };
  });
  const a = uit.antwoord;
  await signalen.schrijf(db, { accountId: o.accountId, soort: 'terugdraai', nu,
    detail: `teruggedraaid door beheer vanaf ${new Date(o.vanaf).toISOString()}: ${soorten.join(', ')}`.slice(0, 300),
    getallen: { door: o.door || null, regels: a.regels, som: a.som, tekort: a.tekort } });
  return a;
}

// ---------------------------------------------------------------------------------------------------- taak

// Eén keer per speldag, bij de eerste run na de wissel van 05:00 (Amsterdam). Hangt in de planner zodra er een bestand
// server/taken/bewaker.js is met `module.exports = require('../lib/bewaker').taak;` (of nacht.js roept nacht() aan).
const taak = {
  naam: 'bewaker',
  elkeMs: 15 * 60e3,
  async doe(ctx, nu) {
    const dag = TIJD.dag(nu);
    const kv = await rijen(ctx.db, "SELECT v FROM server_kv WHERE k = 'bewaker:dag'");
    const laatste = kv.length ? (leesJson(kv[0].v) || {}).dag : null;
    if (laatste === dag) return { overgeslagen: dag };
    const uit = await nacht(ctx, nu);
    await rijen(ctx.db, `INSERT INTO server_kv (k, v, bijgewerkt_op) VALUES ('bewaker:dag', ?, ?)
      ON DUPLICATE KEY UPDATE v = VALUES(v), bijgewerkt_op = VALUES(bijgewerkt_op)`, [JSON.stringify({ dag }), new Date(nu)]);
    return Object.assign({ dag }, uit);
  }
};

module.exports = { evPerfect, grens, kaartjeVan, controleer, nacht, terugdraai, taak, VENSTER_MS, TEMPO_PER_DAG, TEMPO_DEEL };
