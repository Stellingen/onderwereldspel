'use strict';
// Justitie en bronnen (M1-06, ontwerp 01 §7, 02 §6.2).
//
//   GET  /api/justitie                         energie, gezondheid, hitte, sterren, cel met borg, ziekenhuis, wachttijden
//   POST /api/justitie/borg {opdracht, rekening: 'bank'|'zwart'}   vrij tegen borg; zwart gaat via een advocaat (×1,5)
//   POST /api/justitie/ziekenhuis {opdracht}  direct ontslag tegen 60 × W(r) van de bank
//   POST /api/justitie/onderduiken {minuten: 15|30|60|120, opdracht}   (M1-25) onderduiken tegen 0,2 × W(r) per minuut zwart
//   POST /api/justitie/controle {keuze: 'meewerken'|'omkopen', opdracht} (M1-25) een open controle afhandelen
//
// Alles rekent met de klok van de server (ctx.klok() als die er is, anders Date.now()); tijden die de browser meestuurt,
// tellen niet. Elke POST loopt door lib/opdracht.js: zelfde sleutel = zelfde antwoord, één boeking.
// Wie de speler is, zet de sessielaag (M0-06, mw/sessie.js) in req.account; zonder sessie 401. Schrijven mag alleen
// vanaf het actieve apparaat (mw/apparaat.js). CSRF zet routes/auth.js voor alle routes.
//
// Onderduiken (01 §7.1, M1-25): 15, 30, 60 of 120 minuten, kost 0,2 × W(r) per minuut (zwart), hitte −2 per minuut
// × 1 / 1,25 / 1,5 (Gratis, VIP, High roller). De hitte gaat er bij het onderduiken in één keer af (de bron hitte is een
// rechte lijn {w, t} en heeft geen tweede snelheid); de tijd zelf staat als eindtijd in `wacht` onder 'onderduiken'. Niet
// in de cel of het ziekenhuis, niet twee keer tegelijk, niet zonder hitte. Dat je ondergedoken geen klus, dealronde of
// witwasronde mag doen, controleert de route van die actie met ondergedoken() hieronder (vraag aan M1-06 en M1-07: één
// regel in wacht.eisKlus).
// Controle (01 §7.1, M1-25): staat als eindtijd in `wacht` onder 'controle' (zetControle hieronder; de klus zet hem bij
// ★ en hoger met kans 3% × sterren). Keuzes: Meewerken (boete 5% van het zwart in je zak, hitte −10) en Omkopen
// (3 × W(r) × sterren², zwart; tot ★★★ altijd raak, daarboven 70%). Mislukt omkopen: het geld is weg en je gaat mee,
// cel 5 × sterren minuten (dezelfde straf als een mislukte vlucht, 01 §7.1), met beslag. Vluchten komt als ticket met
// het minigame (M2-MG), net als ontsnappen uit de cel.
// De bedragen die de speler kan kiezen staan in het overzicht onder `keuzes`; de browser rekent ze niet zelf uit.
//
// Spellen in de bajes (M2-MG groep 5 aangehaakt, 01 §7.3 en §7.4, 03 §4.10), elk als ticket zoals de klus
// (klus_ticket, soort 'ontsnap' voor alle drie; ref = het spel: 'ontsnap', 'verhoor' of 'bajes-<variant>'):
//   POST /api/justitie/{ontsnap,verhoor,bajeswerk}/start {variant? (bajeswerk), ruim?, opdracht}
//        → {ticket, zaad, spel, tabel, mg, minDuurMs, rondes, spelStand, ...}
//   POST /api/justitie/{ontsnap,verhoor,bajeswerk}/einde {ticket, s, duur_ms, treffers, missers, fouten, precies, invoer, opdracht}
//   POST /api/justitie/{ontsnap,verhoor,bajeswerk}/stop {ticket, keuze: 'overslaan'|'opgeven', opdracht}
// De server rekent s zelf na (gedeeld/mg/tabel.js controleer en score, net als de klus); onder 0,9 × minDuur of na 15 min
// telt s = 0,2. Overslaan telt als s = 0,3 (de vaste uitkomst, zoals bij een klus), opgeven en weglopen als s = 0,2.
//   Ontsnappen (01 §7.4): één poging per straf; kans 35 + 0,6 × Behendigheid + 30 × (s − 0,5), begrensd 5..95.
//     Gelukt: vrij, hitte naar minstens 60. Mislukt: resterende cel × 1,5 (hooguit 60 min), hitte +20.
//   Verhoor (01 §7.2 Praten): één per straf; kans 30 + 1,2 × Charisma + 30 × (s − 0,5), begrensd 5..95.
//     Gelukt: vrijgelaten (hitte −20 zoals bij borg). Mislukt: resterende cel × 1,2 (hooguit 60 min).
//   Bajeswerk (01 §7.3, TIMERS.bajeswerk): vier varianten op rang 0; na elke start 2 min wachten. s ≥ 0,5: resterende
//     cel −10% en loon 2 × W(r) wit op de bank (boeking 'bajeswerk'); lager: niets.
// Een open bajesticket rondt rondWeg() af als weggelopen: bij een nieuwe start, bij borg, bij GET na 15 minuten of als de
// cel al om is, en (vraag aan de integrator) in taken/tickets-af.js.

const crypto = require('crypto');
const zlib = require('zlib');
const express = require('express');
const MG = require('../../gedeeld/mg/tabel');
const BW = require('../../gedeeld/mg/bajeswerk');
const { G: GRENS } = require('../../gedeeld/grenzen');
const signalen = require('../lib/signalen');
const R = require('../../gedeeld/bronnen');
const opdracht = require('../lib/opdracht');
const tegoed = require('../lib/tegoed');
const bron = require('../lib/bron');
const wacht = require('../lib/wacht');
const E = require('../../gedeeld/regels/eenheden');
const LID = require('../../gedeeld/regels/lid');
const TIJDEN = require('../../gedeeld/regels/tijden');
const VELDEN = require('../lib/velden');
const { SpelFout, rijen } = require('../lib/boek');
const { sessie } = require('../mw/sessie');
const { vereisApparaat } = require('../mw/apparaat');

const json = express.json({ limit: '4kb' });
const jsonSpel = express.json({ limit: '64kb' });       // einde met de invoer van het spel

function stuurFout(res, e) {
  res.status(e.status).set('Cache-Control', 'no-store').json(Object.assign({ fout: e.tekst, code: e.code }, e.extra));
}

// Getallen van onderduiken en controle (01 §7.1). Ze staan nog nergens anders; de browser krijgt ze via `keuzes`.
const J = Object.freeze({
  ONDERDUIK_MINUTEN: Object.freeze([15, 30, 60, 120]),
  ONDERDUIK_PRIJS_W: 0.2,                                   // × W(r) per minuut, zwart
  ONDERDUIK_HITTE: 2,                                       // hitte − per minuut
  ONDERDUIK_FACTOR: Object.freeze({ gratis: 1, vip: 1.25, hr: 1.5 }),
  CONTROLE_MS: 10 * 60 * 1000,                              // zo lang staat een controle open
  OMKOOP_W: 3,                                              // 3 × W(r) × sterren²
  OMKOOP_ZEKER_TOT: 3, OMKOOP_KANS: 0.7,                    // tot ★★★ altijd, daarboven 70%
  MEEWERK_BOETE: 0.05, MEEWERK_HITTE: -10,                  // 5% van het zwart in je zak, hitte −10
  OMKOOP_CEL_PER_STER: 5,                                   // mislukt: cel 5 × sterren minuten
  // spellen in de bajes (01 §7.2 tot §7.4)
  S_PUNTEN: 30, KANS_MIN: 5, KANS_MAX: 95,
  OVERSLAAN_S: 0.3,                                         // overslaan telt als s = 0,3 (zoals bij een klus: kans − 6)
  ONTSNAP_BASIS: 35, ONTSNAP_PER: 0.6, ONTSNAP_HITTE_MIN: 60, ONTSNAP_MIS_FACTOR: 1.5, ONTSNAP_MIS_HITTE: 20,
  VERHOOR_BASIS: 30, VERHOOR_PER: 1.2, VERHOOR_MIS_FACTOR: 1.2,
  WERK_DREMPEL: 0.5, WERK_KORTING: 0.10, WERK_LOON_W: 2
});

// De drie spellen: welke vaardigheid de kans draagt. Bajeswerk speelt altijd op rang 0 (besluit groepseigenaar 12 dec).
const SPELLEN = Object.freeze({
  ontsnap: Object.freeze({ basis: J.ONTSNAP_BASIS, per: J.ONTSNAP_PER, vaardigheid: 'behendigheid' }),
  verhoor: Object.freeze({ basis: J.VERHOOR_BASIS, per: J.VERHOOR_PER, vaardigheid: 'charisma' }),
  bajeswerk: Object.freeze({})
});
const VARIANTEN = Object.freeze(Object.keys(BW.VARIANTEN));
const spelId = (soort, variant) => (soort === 'bajeswerk' ? BW.VARIANTEN[variant].id : soort);
const soortVan = ref => (ref === 'ontsnap' || ref === 'verhoor' ? ref : String(ref).startsWith('bajes-') ? 'bajeswerk' : null);
// de rij in de tabel: de eigen rij van het spel, anders de stand die de logica leent
function tabelVan(ref) {
  if (MG.SPELLEN[ref]) return ref;
  if (ref.startsWith('bajes-')) return BW.VARIANTEN[ref.slice(6)].tabel;
  return require('../../gedeeld/mg/' + ref).tabel;
}
const CEL_MAX_MS = TIJDEN.TIMERS.cel.max * 1000;

const W = st => E.W(st.rang);
const onderduikPrijs = (st, minuten) => E.centen(minuten * J.ONDERDUIK_PRIJS_W * W(st));
const onderduikHitte = (st, minuten) => J.ONDERDUIK_HITTE * minuten * J.ONDERDUIK_FACTOR[st.tier];
const sterrenNu = st => Math.max(1, R.sterren(st.hitte.w));
const omkoopPrijs = st => E.centen(J.OMKOOP_W * W(st) * sterrenNu(st) ** 2);
const omkoopKans = st => (sterrenNu(st) <= J.OMKOOP_ZEKER_TOT ? 1 : J.OMKOOP_KANS);

// De dobbelsteen van de server: u in [0, 1), uit crypto (tests zetten ctx.worp).
const veiligeWorp = () => crypto.randomInt(0, 2 ** 32) / 2 ** 32;

/*
 * Wat de speler ziet: bronnen, cel met borg en begin, ziekenhuis met ontslag, wachttijden, tegoed, en onder `justitie`
 * (T.justitie in de browser) de toestand plus wat elke keuze nu kost. cel_tot, ziekenhuis_tot en borg hebben dezelfde
 * vorm als in de opstartgegevens (routes/spel.js).
 */
function overzicht(st, t, w, nu) {
  const b = R.beeld(st, nu);
  if (b.cel) {
    b.cel.borg = { bank: R.borg(st, nu, 'bank'), zwart: R.borg(st, nu, 'zwart') };
    b.cel.sinds = st.cel.sinds || null;
  }
  if (b.ziekenhuis) b.ziekenhuis.ontslag = R.ontslag(st);
  const arrestaties = (st.arrestaties || []).filter(x => x <= nu);
  const L = LID.L[st.tier];
  const justitieUit = {
    cel_tot: b.cel ? b.cel.tot : null,
    ziekenhuis_tot: b.ziekenhuis ? b.ziekenhuis.tot : null,
    borg: b.cel ? b.cel.borg.bank : 0,
    cel_sinds: b.cel ? b.cel.sinds : null,
    ondergedoken: w.onderduiken || null,
    controle: w.controle ? { tot: w.controle, sterren: sterrenNu(st) } : null,
    arrestatie: arrestaties.length ? Math.max(...arrestaties) : null,
    account_sinds: st.beginnersdagTot ? st.beginnersdagTot - 24 * 3600 * 1000 : null,
    lid: { tier: st.tier, L },
    keuzes: {
      onderduiken: J.ONDERDUIK_MINUTEN.map(m => ({ minuten: m, prijs: onderduikPrijs(st, m), hitte: Math.min(Math.ceil(b.hitte), Math.round(onderduikHitte(st, m))) })),
      omkopen: { prijs: omkoopPrijs(st), kans: omkoopKans(st), sterren: sterrenNu(st) },
      meewerken: { boete: Math.floor((t ? t.zwart : 0) * J.MEEWERK_BOETE), hitte: J.MEEWERK_HITTE },
      hitteMinS: TIJDEN.duur('hitte', st.tier)
    }
  };
  return { nu, bronnen: b, wacht: w, tegoed: tegoed.voorBrowser(t), justitie: justitieUit };
}

// Is deze speler nu ondergedoken? Geeft de eindtijd (ms) of 0. Voor de routes van klus, dealen en witwassen.
async function ondergedoken(q, accountId, nu) {
  const t = await wacht.tot(q, accountId, 'onderduiken');
  return t > nu ? t : 0;
}

// Een controle openzetten (de klus bij ★ en hoger, 01 §7.1). Binnen een opdracht; geeft de eindtijd.
async function zetControle(c, accountId, nu) {
  return wacht.zet(c, accountId, 'controle', nu + J.CONTROLE_MS);
}

// ---------------------------------------------------------------------------------------------- spellen in de bajes

const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());
const klem = (x, a, b) => (x < a ? a : x > b ? b : x);
const rond = (x, n = 1) => Math.round(x * 10 ** n) / 10 ** n;
const TICKET = /^[0-9A-HJKMNP-TV-Z]{26}$/;
function leesJson(x) {
  if (x == null) return null;
  if (Buffer.isBuffer(x)) x = x.toString('utf8');
  if (typeof x === 'object') return x;
  try { return JSON.parse(String(x)); } catch (e) { return null; }
}
const inCel = (st, nu) => !!(st.cel && st.cel.tot > nu);

async function niveau(q, id, v) {
  const r = await rijen(q, "SELECT niveau FROM vaardigheid WHERE account_id = ? AND soort = 'training' AND sleutel = ?", [id, v]);
  return r.length ? Number(r[0].niveau) : 0;
}
// kans in procentpunten bij score s
function spelKans(soort, niv, s) {
  const S = SPELLEN[soort];
  return klem(S.basis + S.per * niv + J.S_PUNTEN * (s - 0.5), J.KANS_MIN, J.KANS_MAX);
}
// al een poging van dit spel tijdens deze straf (alles wat na het begin van de cel startte)
async function alGedaan(q, id, ref, st) {
  if (!st.cel || st.cel.sinds == null) return false;
  const r = await rijen(q, "SELECT 1 AS er FROM klus_ticket WHERE account_id = ? AND soort = 'ontsnap' AND ref = ? AND start_op >= ? LIMIT 1",
    [id, ref, new Date(st.cel.sinds)]);
  return r.length > 0;
}

/*
 * Wat de pagina Bajes over de spellen weet: het open ticket, of ontsnappen en verhoor er nog in zitten (met de kans bij
 * s = 0,5 en de grenzen), wanneer het volgende bajeswerk kan, het loon, en de laatste uitslag van deze straf.
 */
async function spelStand(q, id, st, t, nu) {
  const open = (await rijen(q, "SELECT id, ref, spel, zaad, start_op, uitslag FROM klus_ticket WHERE account_id = ? AND soort = 'ontsnap' AND status = 'open'", [id]))[0];
  const cel = inCel(st, nu);
  const [beh, cha] = [await niveau(q, id, 'behendigheid'), await niveau(q, id, 'charisma')];
  const rang = t ? t.rang : 0;
  const laatst = cel && st.cel.sinds != null
    ? (await rijen(q, "SELECT uitslag FROM klus_ticket WHERE account_id = ? AND soort = 'ontsnap' AND status <> 'open' AND start_op >= ? ORDER BY klaar_op DESC LIMIT 1",
      [id, new Date(st.cel.sinds)]))[0] : null;
  const lu = laatst ? leesJson(laatst.uitslag) : null;
  if (lu) delete lu._start;
  return {
    open: open ? { ticket: open.id, spel: open.ref, soort: soortVan(open.ref), start: ms(open.start_op), verloopt: ms(open.start_op) + GRENS.KLUS_OPEN_MAX_MS } : null,
    ontsnap: { gedaan: cel ? await alGedaan(q, id, 'ontsnap', st) : false, kans: rond(spelKans('ontsnap', beh, 0.5)),
      kansMin: rond(spelKans('ontsnap', beh, 0)), kansMax: rond(spelKans('ontsnap', beh, 1)) },
    verhoor: { gedaan: cel ? await alGedaan(q, id, 'verhoor', st) : false, kans: rond(spelKans('verhoor', cha, 0.5)),
      kansMin: rond(spelKans('verhoor', cha, 0)), kansMax: rond(spelKans('verhoor', cha, 1)) },
    bajeswerk: { tot: (await wacht.tot(q, id, 'bajeswerk')) > nu ? await wacht.tot(q, id, 'bajeswerk') : null,
      loon: E.centen(J.WERK_LOON_W * E.W(rang)), korting: J.WERK_KORTING, drempel: J.WERK_DREMPEL, varianten: VARIANTEN },
    regels: { overslaanS: J.OVERSLAAN_S, ontsnapMisFactor: J.ONTSNAP_MIS_FACTOR, ontsnapMisHitte: J.ONTSNAP_MIS_HITTE,
      ontsnapHitteMin: J.ONTSNAP_HITTE_MIN, verhoorMisFactor: J.VERHOOR_MIS_FACTOR },
    laatste: lu
  };
}

/*
 * Een open bajesticket afronden (binnen opdracht.voer; st = bron.laad op o.nu). inv = { s, telt, duurMs, invoer }.
 * Past het gevolg toe als je nog vastzit; anders alleen het loon van het bajeswerk. Geeft de uitslag.
 */
async function afrondenSpel(o, st, rij, inv, worp) {
  const id = o.accountId, nu = o.nu;
  const soort = soortVan(rij.ref);
  const begin = (leesJson(rij.uitslag) || {})._start || {};
  const s = klem(typeof inv.s === 'number' && isFinite(inv.s) ? inv.s : 0, 0, 1);
  const ref = rij.id.slice(-12);
  const cel = inCel(st, nu);
  const voor = cel ? st.cel.tot : null;
  const u = { ticket: rij.id, spel: rij.ref, soort, variant: begin.variant || null, telt: inv.telt, s: Math.round(s * 1000) / 1000,
    overslaan: inv.telt === 'overgeslagen', kans: null, gelukt: false, vrij: false, alVrij: !cel, cel: null, hitte: 0, loon: 0 };
  const verleng = f => { const rest = st.cel.tot - nu; st.cel.tot = nu + Math.max(rest, Math.min(CEL_MAX_MS, Math.round(rest * f))); };

  if (soort === 'bajeswerk') {
    u.gelukt = s >= J.WERK_DREMPEL;
    if (u.gelukt) {
      u.loon = E.centen(J.WERK_LOON_W * E.W(o.tegoed.rang));
      if (u.loon > 0) { const x = await o.boek('bank', u.loon, 'bajeswerk', { ref, detail: { spel: rij.ref, s: u.s } }); o.tegoed.bank = x.saldo; }
      if (cel) st.cel.tot = nu + Math.round((st.cel.tot - nu) * (1 - J.WERK_KORTING));
    }
  } else if (cel) {
    const niv = await niveau(o.c, id, SPELLEN[soort].vaardigheid);
    u.kans = rond(spelKans(soort, niv, s));
    u.gelukt = worp() * 100 < u.kans;
    const h0 = st.hitte.w;
    if (soort === 'ontsnap') {
      if (u.gelukt) { st.cel = null; R.hitteErbij(st, Math.max(0, J.ONTSNAP_HITTE_MIN - st.hitte.w)); }
      else { verleng(J.ONTSNAP_MIS_FACTOR); R.hitteErbij(st, J.ONTSNAP_MIS_HITTE); }
    } else if (u.gelukt) bron.vrijlaten(st);
    else verleng(J.VERHOOR_MIS_FACTOR);
    u.hitte = Math.round((st.hitte.w - h0) * 100) / 100;
  }
  u.vrij = cel && !inCel(st, nu);
  if (cel) u.cel = { voor, na: st.cel ? st.cel.tot : null };
  await bron.bewaar(o.c, id, st, nu);
  const invoer = inv.invoer == null ? null : zlib.gzipSync(Buffer.from(JSON.stringify(inv.invoer)));
  await rijen(o.c, 'UPDATE klus_ticket SET status = ?, s = ?, duur_ms = ?, invoer = ?, uitslag = ?, klaar_op = ? WHERE id = ?',
    [inv.telt === 'weggelopen' ? 'verlopen' : 'klaar', u.s, inv.duurMs == null ? null : klem(Math.round(inv.duurMs), 0, 4294967295),
      invoer, JSON.stringify(Object.assign({ _start: begin }, u)), new Date(nu), rij.id]);
  return u;
}

// Een open bajesticket afronden als weggelopen (nieuwe start, borg, GET, taken/tickets-af.js).
async function rondWeg(o, ticketId, worp = veiligeWorp) {
  const r = await rijen(o.c, 'SELECT * FROM klus_ticket WHERE id = ? AND account_id = ? FOR UPDATE', [ticketId, o.accountId]);
  if (!r.length || r[0].status !== 'open' || r[0].soort !== 'ontsnap') return null;
  const st = await bron.laad(o.c, o.accountId, o.nu);
  return afrondenSpel(o, st, r[0], { s: GRENS.KLUS_WEGLOPEN_S, telt: 'weggelopen', duurMs: o.nu - ms(r[0].start_op) }, worp);
}
// alle open bajestickets van deze speler afronden (binnen een opdracht); geeft de laatste uitslag of null
async function rondAllesWeg(o, worp) {
  const r = await rijen(o.c, "SELECT id FROM klus_ticket WHERE account_id = ? AND soort = 'ontsnap' AND status = 'open' FOR UPDATE", [o.accountId]);
  let u = null;
  for (const x of r) u = await rondWeg(o, x.id, worp) || u;
  return u;
}

async function spelStart(o, body, soort, worp) {
  const id = o.accountId;
  let variant = null;
  if (soort === 'bajeswerk') {
    variant = body.variant;
    if (!VARIANTEN.includes(variant)) throw new SpelFout(400, 'ongeldig', 'Kies wasserij, keuken, werkplaats of bibliotheek.');
  }
  const laatst = await rijen(o.c, "SELECT MAX(start_op) AS t FROM klus_ticket WHERE account_id = ? AND soort = 'ontsnap'", [id]);
  const t0 = ms(laatst[0].t);
  if (t0 != null && o.nu - t0 < GRENS.KLUS_START_MS) throw new SpelFout(429, 'te_snel', 'Rustig aan. Even wachten.', { tot: t0 + GRENS.KLUS_START_MS });
  // een open ticket: een bajesspel telt als weggelopen; een ander moet eerst af
  const ander = await rijen(o.c, "SELECT id, soort FROM klus_ticket WHERE account_id = ? AND status = 'open' FOR UPDATE", [id]);
  let afgerond = null;
  for (const x of ander) {
    if (x.soort !== 'ontsnap') throw new SpelFout(409, 'ander_ticket', 'Rond eerst af waar je mee bezig bent.', { soort: x.soort });
    afgerond = await rondWeg(o, x.id, worp);
  }
  const st = await bron.laad(o.c, id, o.nu);
  const fout = async e => {
    if (!afgerond) throw e;
    await bron.bewaar(o.c, id, st, o.nu);
    return Object.assign({ status: e.status, fout: e.tekst, code: e.code, afgerond }, e.extra,
      { spelStand: await spelStand(o.c, id, st, o.tegoed, o.nu) }, overzicht(st, o.tegoed, await wacht.lees(o.c, id, o.nu), o.nu));
  };
  if (!inCel(st, o.nu)) return fout(new SpelFout(409, 'niet_in_cel', 'Je zit niet in de cel.'));
  if (soort === 'ontsnap' && await alGedaan(o.c, id, 'ontsnap', st)) return fout(new SpelFout(409, 'al_geprobeerd', 'Je hebt deze straf al een keer geprobeerd te ontsnappen.'));
  if (soort === 'verhoor' && await alGedaan(o.c, id, 'verhoor', st)) return fout(new SpelFout(409, 'al_verhoord', 'Je bent deze straf al verhoord.'));
  if (soort === 'bajeswerk') {
    const tot = await wacht.tot(o.c, id, 'bajeswerk');
    if (tot > o.nu) return fout(new SpelFout(429, 'wacht', 'Het volgende klusje kan nog niet.', { sleutel: 'bajeswerk', tot }));
    await wacht.zetTimer(o.c, id, 'bajeswerk', 'bajeswerk', st.tier, o.nu);
  }
  const ref = spelId(soort, variant);
  const tabel = tabelVan(ref);
  const mg = { rangKlus: soort === 'bajeswerk' ? 0 : o.tegoed.rang, ruim: body.ruim === true };
  const mgSt = MG.stand(tabel, mg);
  const ticket = require('./klus').maakUlid(o.nu);
  const zaad = crypto.randomInt(0, 2 ** 32);
  await rijen(o.c, `INSERT INTO klus_ticket (id, account_id, soort, ref, bron, spel, motor, zaad, start_op, status, uitslag)
    VALUES (?, ?, 'ontsnap', ?, 'klik', ?, 1, ?, ?, 'open', ?)`,
  [ticket, id, ref, tabel, zaad, new Date(o.nu), JSON.stringify({ _start: { mg, tabel, variant, celSinds: st.cel.sinds, celTot: st.cel.tot } })]);
  await bron.bewaar(o.c, id, st, o.nu);
  return Object.assign({ ticket, zaad, nu: o.nu, spel: ref, soort, variant, tabel, mg, minDuurMs: mgSt.minDuurMs, rondes: mgSt.rondes, afgerond,
    spelStand: await spelStand(o.c, id, st, o.tegoed, o.nu) }, overzicht(st, o.tegoed, await wacht.lees(o.c, id, o.nu), o.nu));
}

async function ticketVan(o, body, soort) {
  if (typeof body.ticket !== 'string' || !TICKET.test(body.ticket)) throw new SpelFout(400, 'ongeldig', 'Dit kaartje ken ik niet.');
  const r = await rijen(o.c, 'SELECT * FROM klus_ticket WHERE id = ? AND account_id = ? FOR UPDATE', [body.ticket, o.accountId]);
  if (!r.length || r[0].soort !== 'ontsnap' || soortVan(r[0].ref) !== soort) throw new SpelFout(404, 'geen_ticket', 'Dit kaartje ken ik niet.');
  return r[0];
}
async function antwoordSpel(o, st, extra) {
  return Object.assign(extra, { spelStand: await spelStand(o.c, o.accountId, st, o.tegoed, o.nu) },
    overzicht(st, o.tegoed, await wacht.lees(o.c, o.accountId, o.nu), o.nu));
}
const bewaard = rij => { const u = leesJson(rij.uitslag) || {}; delete u._start; return u; };

async function spelEinde(o, body, soort, worp) {
  const rij = await ticketVan(o, body, soort);
  const st = await bron.laad(o.c, o.accountId, o.nu);
  if (rij.status !== 'open') return antwoordSpel(o, st, { uitslag: bewaard(rij), al: true });
  const begin = (leesJson(rij.uitslag) || {})._start || {};
  const tabel = begin.tabel || tabelVan(rij.ref);
  const mgSt = MG.stand(tabel, begin.mg || {});
  const duur = o.nu - ms(rij.start_op);
  let inv, fout = null;
  if (duur > GRENS.KLUS_OPEN_MAX_MS) {
    inv = { s: GRENS.KLUS_WEGLOPEN_S, telt: 'te_laat' };
    fout = { status: 422, code: 'te_laat', fout: 'Je was te lang weg. Het telt als slordig gespeeld.' };
  } else if (duur < GRENS.KLUS_EINDE_MIN_DEEL * mgSt.minDuurMs) {
    inv = { s: GRENS.KLUS_WEGLOPEN_S, telt: 'te_snel' };
    fout = { status: 422, code: 'te_snel', fout: 'Dit ging sneller dan kan. Het telt als slordig gespeeld.' };
    if (duur < GRENS.KLUS_TEMPO_DEEL * mgSt.minDuurMs) {
      await signalen.schrijf(o.c, { accountId: o.accountId, soort: 'tempo', detail: `bajes ${rij.ref}: ${duur} ms, minDuur ${mgSt.minDuurMs} ms`,
        getallen: { spel: rij.ref, duurMs: duur, minDuurMs: mgSt.minDuurMs, ticket: rij.id }, nu: o.nu });
    }
  } else {
    const u = { treffers: body.treffers, missers: body.missers, fouten: body.fouten || 0, precies: body.precies || 0, duur_ms: body.duur_ms, s: body.s };
    const c = MG.controleer(tabel, u, mgSt);
    if (!c.ok) throw new SpelFout(422, 'uitslag_klopt_niet', 'Deze uitslag klopt niet.', { reden: c.reden });
    // de speeltijd telt minstens minDuur (zoals de klus): sneller dan kan levert geen tempo op
    inv = { s: MG.score(tabel, Object.assign({}, u, { duur_ms: Math.max(u.duur_ms, mgSt.minDuurMs) }), mgSt), telt: 'gespeeld' };
  }
  inv.duurMs = duur;
  inv.invoer = body.invoer === undefined ? null : body.invoer;
  const uitslag = await afrondenSpel(o, st, rij, inv, worp);
  return antwoordSpel(o, st, Object.assign(fout || {}, { uitslag }));
}

async function spelStop(o, body, soort, worp) {
  if (body.keuze !== 'overslaan' && body.keuze !== 'opgeven') throw new SpelFout(400, 'ongeldig', 'Kies overslaan of opgeven.');
  const rij = await ticketVan(o, body, soort);
  const st = await bron.laad(o.c, o.accountId, o.nu);
  if (rij.status !== 'open') return antwoordSpel(o, st, { uitslag: bewaard(rij), al: true });
  const inv = body.keuze === 'overslaan' ? { s: J.OVERSLAAN_S, telt: 'overgeslagen' } : { s: GRENS.KLUS_WEGLOPEN_S, telt: 'opgegeven' };
  inv.duurMs = o.nu - ms(rij.start_op);
  const uitslag = await afrondenSpel(o, st, rij, inv, worp);
  return antwoordSpel(o, st, { uitslag });
}

// Een antwoord met een eigen status (422 te_snel, of een start die niet doorging na het afronden van een oud ticket).
function stuur(res, antwoord) {
  const a = Object.assign({}, antwoord);
  const status = a.status || 200;
  delete a.status;
  res.status(status).set('Cache-Control', 'no-store').json(a);
}

module.exports = function justitie(app, ctx) {
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
  const lezen = [sessie(ctx)];
  const schrijven = [sessie(ctx), vereisApparaat(ctx), json];
  const worp = () => (typeof ctx.worp === 'function' ? ctx.worp() : veiligeWorp());

  function speler(req) {
    const id = req.account && Number(req.account.id);
    if (!Number.isInteger(id) || id <= 0) throw new SpelFout(401, 'niet_ingelogd', 'Log eerst in.');
    if (!ctx.db) throw new SpelFout(503, 'druk', 'Even druk. Probeer het zo opnieuw.');
    return id;
  }

  // één handler voor fouten van het spel; de rest naar de gewone foutafhandeling
  const doe = fn => (req, res, next) => {
    res.set('X-OW-Tijd', String(klok()));
    Promise.resolve().then(() => fn(req, res)).catch(e => (e instanceof SpelFout ? stuurFout(res, e) : next(e)));
  };

  app.get('/api/justitie', lezen, doe(async (req, res) => {
    const id = speler(req);
    const nu = klok();
    // een bajesticket dat te lang open staat, of terwijl de cel al om is: afronden als weggelopen (server, zonder sleutel)
    const open = (await rijen(ctx.db, "SELECT id, start_op FROM klus_ticket WHERE account_id = ? AND soort = 'ontsnap' AND status = 'open'", [id]))[0];
    let afgerond = null;
    if (open) {
      const st0 = await bron.bekijk(ctx.db, id, nu);
      if (nu - ms(open.start_op) > GRENS.KLUS_OPEN_MAX_MS || !inCel(st0, nu)) {
        afgerond = (await opdracht.voer(ctx.db, { accountId: id, sleutel: null, herkomst: 'server', route: 'justitie/spel-weg', verzoek: {}, nu },
          o => rondWeg(o, open.id, worp))).antwoord;
      }
    }
    const st = await bron.bekijk(ctx.db, id, nu);
    const t = await tegoed.lees(ctx.db, id);
    const w = await wacht.lees(ctx.db, id, nu);
    res.set('Cache-Control', 'no-store').json(Object.assign({ afgerond, spelStand: await spelStand(ctx.db, id, st, t, nu) }, overzicht(st, t, w, nu)));
  }));

  // spellen in de bajes: start, einde en stop voor ontsnappen, verhoor en bajeswerk
  for (const soort of Object.keys(SPELLEN)) {
    const schrijvenSpel = [sessie(ctx), vereisApparaat(ctx), jsonSpel];
    const post = (stap, velden, fn) => app.post(`/api/justitie/${soort}/${stap}`, schrijvenSpel, doe(async (req, res) => {
      const id = speler(req);
      const b = req.body || {};
      const verzoek = {};
      for (const v of velden) verzoek[v] = b[v];
      VELDEN.eis(b, velden);
      const uit = await opdracht.voer(ctx.db, { accountId: id, sleutel: b.opdracht, herkomst: 'speler', route: `justitie/${soort}-${stap}`, verzoek, nu: klok() },
        o => fn(o, b));
      stuur(res, uit.antwoord);
    }));
    post('start', ['variant', 'ruim'], (o, b) => spelStart(o, b, soort, worp));
    post('einde', ['ticket', 's', 'duur_ms', 'treffers', 'missers', 'fouten', 'precies', 'invoer'], (o, b) => spelEinde(o, b, soort, worp));
    post('stop', ['ticket', 'keuze'], (o, b) => spelStop(o, b, soort, worp));
  }

  app.post('/api/justitie/borg', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const body = req.body || {};
    VELDEN.eis(body, ['rekening']);
    const rekening = body.rekening === undefined ? 'bank' : body.rekening;
    if (rekening !== 'bank' && rekening !== 'zwart') throw new SpelFout(400, 'ongeldig', 'Kies de bank of zwart geld.');
    const uit = await opdracht.voer(ctx.db, {
      accountId: id, sleutel: body.opdracht, herkomst: 'speler', route: 'justitie/borg', verzoek: { rekening }, nu: klok()
    }, async o => {
      // een spel in de bajes dat nog openstaat, telt als weggelopen (je loopt de poort uit)
      await rondAllesWeg(o, worp);
      const st = await bron.laad(o.c, id, o.nu);
      if (!st.cel) throw new SpelFout(409, 'niet_in_cel', 'Je zit niet in de cel.');
      const bedrag = R.borg(st, o.nu, rekening);
      if (bedrag > 0) {
        await o.boek(rekening, -bedrag, rekening === 'zwart' ? 'advocaat' : 'borg', { detail: { tot: st.cel.tot } });
        o.tegoed[rekening] -= bedrag;
      }
      bron.vrijlaten(st);
      await bron.bewaar(o.c, id, st, o.nu);
      const w = await wacht.lees(o.c, id, o.nu);
      return Object.assign({ betaald: { rekening, bedrag } }, overzicht(st, o.tegoed, w, o.nu));
    });
    res.set('Cache-Control', 'no-store').json(uit.antwoord);
  }));

  app.post('/api/justitie/ziekenhuis', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const body = req.body || {};
    VELDEN.eis(body, []);
    const uit = await opdracht.voer(ctx.db, {
      accountId: id, sleutel: body.opdracht, herkomst: 'speler', route: 'justitie/ziekenhuis', verzoek: {}, nu: klok()
    }, async o => {
      const st = await bron.laad(o.c, id, o.nu);
      if (!st.ziekenhuis) throw new SpelFout(409, 'niet_in_ziekenhuis', 'Je ligt niet in het ziekenhuis.');
      const bedrag = R.ontslag(st);
      await o.boek('bank', -bedrag, 'ontslag');
      o.tegoed.bank -= bedrag;
      st.ziekenhuis = null;
      st.hp = { w: R.B.HP_NA_ZIEKENHUIS, t: o.nu };
      await bron.bewaar(o.c, id, st, o.nu);
      const w = await wacht.lees(o.c, id, o.nu);
      return Object.assign({ betaald: { rekening: 'bank', bedrag } }, overzicht(st, o.tegoed, w, o.nu));
    });
    res.set('Cache-Control', 'no-store').json(uit.antwoord);
  }));

  app.post('/api/justitie/onderduiken', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const body = req.body || {};
    VELDEN.eis(body, ['minuten']);
    const minuten = body.minuten;
    if (!J.ONDERDUIK_MINUTEN.includes(minuten)) throw new SpelFout(400, 'ongeldig', 'Kies 15, 30, 60 of 120 minuten.');
    const uit = await opdracht.voer(ctx.db, {
      accountId: id, sleutel: body.opdracht, herkomst: 'speler', route: 'justitie/onderduiken', verzoek: { minuten }, nu: klok()
    }, async o => {
      const st = await bron.laad(o.c, id, o.nu);
      bron.eisVrij(st, o.nu);
      const al = await ondergedoken(o.c, id, o.nu);
      if (al) throw new SpelFout(409, 'al_ondergedoken', 'Je bent al ondergedoken.', { tot: al });
      if (!(st.hitte.w > 0)) throw new SpelFout(409, 'geen_hitte', 'Niemand zoekt je. Onderduiken is nu niet nodig.');
      const prijs = onderduikPrijs(st, minuten);
      await o.boek('zwart', -prijs, 'onderduiken', { detail: { minuten } });
      o.tegoed.zwart -= prijs;
      const hitte = Math.min(st.hitte.w, onderduikHitte(st, minuten));
      R.hitteErbij(st, -hitte);
      const tot = await wacht.zet(o.c, id, 'onderduiken', o.nu + minuten * 60 * 1000);
      await bron.bewaar(o.c, id, st, o.nu);
      const w = await wacht.lees(o.c, id, o.nu);
      return Object.assign({ betaald: { rekening: 'zwart', bedrag: prijs }, ondergedoken: { tot, minuten, hitte: Math.round(hitte * 100) / 100 } },
        overzicht(st, o.tegoed, w, o.nu));
    });
    res.set('Cache-Control', 'no-store').json(uit.antwoord);
  }));

  app.post('/api/justitie/controle', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const body = req.body || {};
    VELDEN.eis(body, ['keuze']);
    const keuze = body.keuze;
    if (keuze !== 'meewerken' && keuze !== 'omkopen') throw new SpelFout(400, 'ongeldig', 'Kies meewerken of omkopen.');
    const worp = typeof ctx.worp === 'function' ? ctx.worp : veiligeWorp;
    const uit = await opdracht.voer(ctx.db, {
      accountId: id, sleutel: body.opdracht, herkomst: 'speler', route: 'justitie/controle', verzoek: { keuze }, nu: klok()
    }, async o => {
      const st = await bron.laad(o.c, id, o.nu);
      if (!(await wacht.tot(o.c, id, 'controle') > o.nu)) throw new SpelFout(409, 'geen_controle', 'Er is geen controle.');
      bron.eisVrij(st, o.nu);
      const sterren = sterrenNu(st);
      let afloop;
      if (keuze === 'meewerken') {
        const boete = Math.floor(o.tegoed.zwart * J.MEEWERK_BOETE);
        if (boete > 0) { await o.boek('zwart', -boete, 'controle', { detail: { keuze, sterren } }); o.tegoed.zwart -= boete; }
        R.hitteErbij(st, J.MEEWERK_HITTE);
        afloop = { keuze, gelukt: true, betaald: boete, hitte: J.MEEWERK_HITTE, cel: null };
      } else {
        const prijs = omkoopPrijs(st);
        const kans = omkoopKans(st);
        await o.boek('zwart', -prijs, 'omkoop', { detail: { sterren, kans } });
        o.tegoed.zwart -= prijs;
        const gelukt = kans >= 1 || worp() < kans;
        let cel = null;
        if (!gelukt) {
          // 5 × sterren minuten is de straf zelf; de celformule (hitte, recidive, lidmaatschap) gaat erover heen
          const c = await bron.zetCel(o, st, { straf: J.OMKOOP_CEL_PER_STER * sterren, reden: 'controle' });
          cel = { tot: c.celTot, duurS: Math.round(c.duurS), beslag: c.beslag };
        }
        afloop = { keuze, gelukt, betaald: prijs, kans, hitte: 0, cel };
      }
      await wacht.zet(o.c, id, 'controle', o.nu);
      await bron.bewaar(o.c, id, st, o.nu);
      const w = await wacht.lees(o.c, id, o.nu);
      return Object.assign({ controle: afloop }, overzicht(st, o.tegoed, w, o.nu));
    });
    res.set('Cache-Control', 'no-store').json(uit.antwoord);
  }));
};

module.exports.J = J;
module.exports.ondergedoken = ondergedoken;
module.exports.zetControle = zetControle;
module.exports.rondWeg = rondWeg;              // voor taken/tickets-af.js (soort 'ontsnap')
module.exports.SPELLEN = SPELLEN;
module.exports.spelKans = spelKans;
