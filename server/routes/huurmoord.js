'use strict';
// De opdracht tegen een computerdoelwit, als ticket (M2-11, ontwerp 01 §3, §5 en §11, advies 01-spel/08 §3.7,
// FEITEN §2 en §3.1). In het bouwplan heet dit pakket "huurmoord"; hier alleen de spelmechaniek.
//
//   GET  /api/huurmoord                                 contracten, je lopende opdracht, wachttijden, het wraakvenster
//   POST /api/huurmoord/aannemen {contract, opdracht}   een contract aannemen: de voorbereiding loopt op de klok van de server
//   POST /api/huurmoord/afzeggen {opdracht}             een opdracht in voorbereiding afzeggen
//   POST /api/huurmoord/start    {ruim?, opdracht}      na de voorbereiding: energie eraf, ticket open met een zaad
//   POST /api/huurmoord/einde    {ticket, s, duur_ms, treffers, missers, fouten, precies, invoer?, opdracht}
//   POST /api/huurmoord/stop     {ticket, keuze: 'overslaan'|'opgeven', opdracht}   Overslaan (s 0,3) of Stoppen (s 0,2) in
//                                het spel, zoals klus/stop; een ticket dat al dicht is geeft de bewaarde uitslag
//   POST /api/huurmoord/wraak    {keuze: 'reageren'|'weigeren', opdracht}
//
// Doelwitten
// - Een doelwit is altijd een van de CONTRACTEN hieronder (computerdoelwitten, 01 §11). Een account kan nooit doelwit zijn:
//   bij de lancering zijn er geen opdrachten tegen echte spelers (01 §11, advies 08 §3.7). Een verzoek dat een speler,
//   account of naam als doelwit noemt, krijgt 403 geen_spelers. Zo kan niemand een nieuwe of offline speler raken, en
//   kan geen enkele uitkomst geld of iets anders naar een ander account brengen.
// - Contracten vanaf Soldaat (rang 10); elk contract heeft een eigen rang.
//
// Verloop
// 1. aannemen: rang, niet in de cel of het ziekenhuis, wachttijd 'huurmoord:nieuw' voorbij (huurmoordNieuw ×L na elke
//    afgeronde of afgezegde opdracht), hooguit één open opdracht. De voorbereiding duurt huurmoordVoorbereiding ×L
//    (20 tot 60 min per contract).
// 2. start: voorbereiding voorbij, niet in cel, ziekenhuis of onderduiken, energie 2 × en(r) (r = rang van het contract).
//    Een klusticket dat nog open staat, rondt de klusroute eerst af als weggelopen. Het ticket staat in klus_ticket met
//    soort 'huurmoord'.
// 3. einde: zoals de klus (server/routes/klus.js): de server meet de speelduur met zijn eigen klok; onder 0,9 × minDuur of
//    na 15 minuten telt s = 0,2; anders rekent de server s na met gedeeld/mg/tabel.js. Dan gooit de server de dobbelsteen.
//    kans = basis + 30 × (s − 0,5) + 0,4 × Schieten − hitte/5 (− 10 bij gezondheid onder 30), begrensd 5..95.
//    Geslaagd: buit 1,5 × W(r) × energie / kRef (kRef = kans bij s = 0,6) × (0,85 + 0,4 s) / 1,09 × spreiding, zwart;
//    XP 80 × X(r). Mislukt: XP × 0,25, gezondheid −SCHADE, met kans PAK × (1,3 − 0,6 s) de cel (straf CEL_MIN minuten
//    door de celformule, beslag via lib/bron). Altijd hitte +15. Daarna de wachttijd tot een nieuw contract.
//    Wie de minigame ervoor nog niet heeft (M2-MG huurmoordspel), speelt een van de bestaande spellen uit de tabel.
// 4. wraak: na een geslaagde opdracht met kans WRAAK_KANS. Het venster (TIMERS.wraak, 30 min) loopt alleen terwijl de
//    speler actief is: elke aanroep van deze route telt als activiteit; een gat van meer dan ONLINE_GAT telt als offline
//    en kost geen venstertijd, en na zo'n gat is er altijd nog minstens TIMERS.wraak.offline (10 min) over.
//    Reageren kost energie en is een worp; weigeren of laten verlopen kost geen geld (de eer-straf hoort bij families).
//
// Alles loopt door lib/opdracht.js: zelfde sleutel = zelfde antwoord, één boeking. Klok = ctx.klok(), worp = ctx.worp().

const crypto = require('crypto');
const zlib = require('zlib');
const express = require('express');
const E = require('../../gedeeld/regels/eenheden');
const Mis = require('../../gedeeld/regels/misdaden');
const T = require('../../gedeeld/regels/tijden');
const RANG = require('../../gedeeld/regels/rangen');
const R = require('../../gedeeld/bronnen');
const MG = require('../../gedeeld/mg/tabel');
const { G: GRENS } = require('../../gedeeld/grenzen');
const opdracht = require('../lib/opdracht');
const tegoed = require('../lib/tegoed');
const bron = require('../lib/bron');
const wacht = require('../lib/wacht');
const klus = require('./klus');
const VELDEN = require('../lib/velden');
const { SpelFout, rijen } = require('../lib/boek');
const { sessie } = require('../mw/sessie');
const { vereisApparaat } = require('../mw/apparaat');

const MIN = 60 * 1000;

const OPDR = Object.freeze({
  VANAF_RANG: 10,
  ENERGIE_X: 2,                // energie = 2 × en(r)
  BUIT_W: 1.5,
  BUIT_SPREIDING: [0.9, 1.1],
  XP_X: 80, XP_MISLUKT: 0.25,
  HITTE: 15,
  CEL_MIN: 45,
  PAK: 0.5,
  SCHADE: 40,
  KANS_MIN: 5, KANS_MAX: 95, S_PUNTEN: 30, SCHIETEN: 0.4, HITTE_DEEL: 5, HP_GRENS: 30, HP_MIN: 10,
  WRAAK_KANS: 0.2,
  WRAAK_KANS_BASIS: 0.6, WRAAK_SCHADE: 30, WRAAK_XP_X: 15,
  ONLINE_GAT_MS: 5 * MIN,
  OVERSLAAN_S: 0.3             // Overslaan in het spel telt als s = 0,3 (01 §6.2, zoals de bajesspellen); Stoppen als weglopen
});

// Velden die een speler als doelwit zouden aanwijzen; die bestaan hier niet.
const SPELER_VELDEN = Object.freeze(['doelwit', 'speler', 'account', 'account_id', 'accountId', 'naam', 'straatnaam', 'id']);

// [id, rang, spel uit gedeeld/mg/tabel.js, basiskans, voorbereiding in minuten (gratis)]
const CONTRACTEN = Object.freeze([
  ['c01', 10, 'sneak', 62, 20], ['c02', 10, 'follow', 60, 25], ['c03', 11, 'peek', 60, 30], ['c04', 11, 'route', 58, 30],
  ['c05', 12, 'sneak', 60, 35], ['c06', 13, 'follow', 58, 40], ['c07', 14, 'peek', 58, 40], ['c08', 15, 'route', 56, 45],
  ['c09', 16, 'sneak', 58, 50], ['c10', 17, 'follow', 56, 55], ['c11', 18, 'peek', 56, 60], ['c12', 19, 'route', 55, 60]
].map(([id, rang, spel, kans, voorbereiding]) => Object.freeze({ id, rang, spel, kans, voorbereiding })));
const contract = id => CONTRACTEN.find(c => c.id === id) || null;

// Het uitvoeren van een contract speelt altijd het spel `opdracht` (gedeeld/mg/tabel.js; leent de stand van sneak). Het spel
// van het contract zelf (sneak, follow, peek, route) is de voorbereiding; een contract gaat pas open als dat spel er is
// (regels in gedeeld/mg/tabel.js én een tekenaar in public/klik/src/mg/teken/), anders toont de pagina "spel volgt".
const SPEL = 'opdracht';
const TEKEN = require('path').join(__dirname, '..', '..', 'public', 'klik', 'src', 'mg', 'teken');
const spelBestaat = spel => !!(MG.SPELLEN && MG.SPELLEN[spel]) && require('fs').existsSync(require('path').join(TEKEN, spel + '.js'));
// een contract kan alleen als zowel zijn voorbereiding als het uitvoeren (`opdracht`) speelbaar is
const spelKlaar = c => spelBestaat(c.spel) && spelBestaat(SPEL);

const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());
const rond = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
const klem = (x, a, b) => (x < a ? a : x > b ? b : x);

function leesJson(x) {
  if (x == null) return null;
  if (Buffer.isBuffer(x)) x = x.toString('utf8');
  if (typeof x === 'object') return x;
  try { return JSON.parse(String(x)); } catch (e) { return null; }
}

function energie(c) { return OPDR.ENERGIE_X * Mis.energie(c.rang, 'kraak'); }

/*
 * De uitslag zonder database en zonder klok. c = contract, sp = { schieten, hitte, hp }, s = 0..1, worp() in [0, 1).
 */
function reken(c, sp, s, worp) {
  const en = energie(c);
  let k = c.kans + OPDR.S_PUNTEN * (s - 0.5) + OPDR.SCHIETEN * klem(sp.schieten || 0, 0, 25) - (sp.hitte || 0) / OPDR.HITTE_DEEL;
  if ((sp.hp == null ? 100 : sp.hp) < OPDR.HP_GRENS) k -= OPDR.HP_MIN;
  k = klem(k, OPDR.KANS_MIN, OPDR.KANS_MAX);
  const gelukt = worp() * 100 < k;
  const xpVol = OPDR.XP_X * E.X(c.rang);
  const uit = { kans: k, gelukt, buit: 0, xp: 0, hitte: OPDR.HITTE, schade: 0, opgepakt: false, en };
  if (gelukt) {
    const kRef = (c.kans + OPDR.S_PUNTEN * 0.1) / 100;
    const sp_ = OPDR.BUIT_SPREIDING[0] + (OPDR.BUIT_SPREIDING[1] - OPDR.BUIT_SPREIDING[0]) * worp();
    uit.buit = E.centen(OPDR.BUIT_W * E.W(c.rang) * en / kRef * (0.85 + 0.4 * s) / 1.09 * sp_);
    uit.xp = Math.round(xpVol);
    uit.wraak = worp() < OPDR.WRAAK_KANS;
  } else {
    uit.xp = Math.round(xpVol * OPDR.XP_MISLUKT);
    uit.schade = OPDR.SCHADE;
    uit.opgepakt = worp() < OPDR.PAK * (1.3 - 0.6 * s);
  }
  return uit;
}

// Wat een geslaagd contract hooguit en minstens oplevert (s = 0 met de laagste spreiding, s = 1 met de hoogste), en wat de
// politie bij een arrestatie hooguit neemt: 5% van je contant, maar nooit meer dan 3 × de hoogste beloning van dit
// contract (besluit groepseigenaar 18 dec, zoals bij klussen). Dezelfde getallen staan vooraf op het contractblad.
const BESLAG_MAX_BUIT = 3;
function beloning(c) {
  const en = energie(c);
  const kRef = (c.kans + OPDR.S_PUNTEN * 0.1) / 100;
  const b = (s, sp) => E.centen(OPDR.BUIT_W * E.W(c.rang) * en / kRef * (0.85 + 0.4 * s) / 1.09 * sp);
  const hi = b(1, OPDR.BUIT_SPREIDING[1]);
  return { buit: [b(0, OPDR.BUIT_SPREIDING[0]), hi], beslagMax: BESLAG_MAX_BUIT * hi };
}
const beslagNu = (c, zwart) => Math.min(Math.floor(Math.max(0, zwart || 0) * R.B.BESLAG), beloning(c).beslagMax);

async function schietenVan(q, id) {
  const r = await rijen(q, "SELECT niveau FROM vaardigheid WHERE account_id = ? AND soort = 'training' AND sleutel = 'schieten'", [id]);
  return r.length ? Number(r[0].niveau) : 0;
}

async function openOpdracht(c, id, slot = false) {
  const r = await rijen(c, `SELECT * FROM opdracht_doel WHERE account_id = ? AND status IN ('voorbereiding','bezig')${slot ? ' FOR UPDATE' : ''}`, [id]);
  return r[0] || null;
}

function opdrachtBeeld(r) {
  if (!r) return null;
  return { id: Number(r.id), contract: r.contract, status: r.status, aangenomen: ms(r.aangenomen_op), klaar: ms(r.klaar_op),
    ticket: r.ticket || null };
}

// ---------------------------------------------------------------- wraakvenster op actieve tijd

/*
 * Het venster bijwerken op tijdstip nu (binnen een opdracht). Een gat tot ONLINE_GAT telt als spelen en gaat van het
 * venster af; een groter gat was offline: dat kost niets, en daarna is er minstens TIMERS.wraak.offline over.
 * Geeft de bijgewerkte rij als beeld, of null.
 */
async function tikWraak(o) {
  const r = (await rijen(o.c, "SELECT * FROM wraak WHERE account_id = ? AND status = 'open' FOR UPDATE", [o.accountId]))[0];
  if (!r) return null;
  const gat = Math.max(0, o.nu - ms(r.laatst_op));
  let rest = Number(r.resterend_ms);
  if (gat <= OPDR.ONLINE_GAT_MS) rest -= gat;
  else rest = Math.max(rest, T.TIMERS.wraak.offline * 1000);
  if (rest <= 0) {
    await rijen(o.c, "UPDATE wraak SET status = 'verlopen', resterend_ms = 0, laatst_op = ?, afgerond_op = ?, uitslag = ? WHERE id = ?",
      [new Date(o.nu), new Date(o.nu), JSON.stringify({ gevolg: 'verlopen' }), r.id]);
    return { id: Number(r.id), status: 'verlopen', resterendMs: 0 };
  }
  await rijen(o.c, 'UPDATE wraak SET resterend_ms = ?, laatst_op = ? WHERE id = ?', [Math.round(rest), new Date(o.nu), r.id]);
  return { id: Number(r.id), status: 'open', resterendMs: Math.round(rest), begin: ms(r.begin_op) };
}

// ---------------------------------------------------------------- afronden van een ticket

/*
 * Een open ticket afronden (binnen opdracht.voer; st = bron.laad op o.nu).
 * inv = { s, telt: 'gespeeld'|'te_snel'|'te_laat'|'weggelopen', duurMs, invoer }.
 */
async function afronden(o, st, rij, inv, worp) {
  const id = o.accountId;
  const c = contract(rij.ref);
  if (!c) throw new Error(`ticket ${rij.id} heeft een onbekend contract: ${rij.ref}`);
  const sp = { schieten: await schietenVan(o.c, id), hitte: st.hitte.w, hp: st.hp.w };
  const s = klem(typeof inv.s === 'number' && isFinite(inv.s) ? inv.s : 0, 0, 1);
  const r = reken(c, sp, s, worp);
  const ref = rij.id.slice(-12);
  const begin = (leesJson(rij.uitslag) || {})._start || {};

  R.hitteErbij(st, r.hitte);
  if (r.buit > 0) { const x = await o.boek('zwart', r.buit, 'huurmoord', { ref, detail: { contract: c.id } }); o.tegoed.zwart = x.saldo; }
  if (r.xp > 0) {
    const x = await o.boek('xp', r.xp, 'huurmoord', { ref, detail: { contract: c.id } });
    o.tegoed.xp = x.saldo; o.tegoed.rang = RANG.stand(x.saldo).rang;
  }
  let cel = null, ziekenhuis = null;
  if (r.opgepakt) {
    // beslagMax ligt vast bij de start (wat het blad toen beloofde); oude tickets zonder: de grens van het contract
    const beslagMax = begin.beslagMax != null ? begin.beslagMax : beloning(c).beslagMax;
    const z = await bron.zetCel(o, st, { straf: OPDR.CEL_MIN, beslagMax, reden: 'opdracht:' + c.id });
    cel = { tot: z.celTot, duurS: Math.round(z.duurS), beslag: z.beslag };
  }
  if (r.schade > 0) { const z = await bron.schade(o, st, r.schade); ziekenhuis = z.ziekenhuis ? z.ziekenhuis.tot : null; }

  let wraak = null;
  if (r.gelukt && r.wraak) {
    const duur = T.duur('wraak', st.tier) * 1000;
    const w = await rijen(o.c, `INSERT IGNORE INTO wraak (account_id, opdracht_id, status, begin_op, resterend_ms, laatst_op)
      SELECT ?, id, 'open', ?, ?, ? FROM opdracht_doel WHERE ticket = ?`, [id, new Date(o.nu), Math.round(duur), new Date(o.nu), rij.id]);
    if (w.affectedRows) wraak = { resterendMs: Math.round(duur) };
  }

  const wachtTot = await wacht.zetTimer(o.c, id, 'huurmoord:nieuw', 'huurmoordNieuw', st.tier, o.nu);
  await bron.bewaar(o.c, id, st, o.nu);

  const uitslag = {
    // xp zoals bij een klus (afspraak met A2-1): alles wat erbij kwam, xpExtra apart. Een boost (extra XP) telt alleen op
    // klussen (routes/doelen.js boostVerreken), dus hier is xpExtra 0
    ticket: rij.id, contract: c.id, telt: inv.telt, s, kans: rond(r.kans, 1), gelukt: r.gelukt, buit: r.buit, xp: r.xp, xpKlus: r.xp, xpExtra: 0,
    hitte: r.hitte, gezondheid: -r.schade, opgepakt: r.opgepakt, cel, ziekenhuis, wraak, wachtTot
  };
  const invoer = inv.invoer == null ? null : zlib.gzipSync(Buffer.from(JSON.stringify(inv.invoer)));
  await rijen(o.c, 'UPDATE klus_ticket SET status = ?, s = ?, duur_ms = ?, invoer = ?, uitslag = ?, klaar_op = ? WHERE id = ?',
    [inv.telt === 'weggelopen' ? 'verlopen' : 'klaar', s, inv.duurMs == null ? null : klem(Math.round(inv.duurMs), 0, 4294967295),
      invoer, JSON.stringify(Object.assign({ _start: begin }, uitslag)), new Date(o.nu), rij.id]);
  await rijen(o.c, "UPDATE opdracht_doel SET status = 'klaar', afgerond_op = ?, uitslag = ? WHERE ticket = ?",
    [new Date(o.nu), JSON.stringify(uitslag), rij.id]);
  return uitslag;
}

// Een open opdrachtticket afronden als weggelopen (tabblad dicht, te lang open). Voor taken/tickets-af.js en GET.
async function rondWeg(o, ticketId, worp = klus.veiligeWorp) {
  const r = await rijen(o.c, 'SELECT * FROM klus_ticket WHERE id = ? AND account_id = ? FOR UPDATE', [ticketId, o.accountId]);
  if (!r.length || r[0].status !== 'open' || r[0].soort !== 'huurmoord') return null;
  const st = await bron.laad(o.c, o.accountId, o.nu);
  return afronden(o, st, r[0], { s: GRENS.KLUS_WEGLOPEN_S, telt: 'weggelopen', duurMs: o.nu - ms(r[0].start_op) }, worp);
}

// ---------------------------------------------------------------- handelingen

function eisGeenSpeler(body) {
  for (const v of SPELER_VELDEN) {
    if (body[v] !== undefined) throw new SpelFout(403, 'geen_spelers', 'Opdrachten gaan alleen over doelwitten uit de lijst.');
  }
}

async function overzicht(q, id, nu, t, wraakBeeld) {
  const teg = t || await tegoed.lees(q, id);
  const rang = teg ? teg.rang : 0;
  const od = await openOpdracht(q, id);
  const tier = await require('../lib/lid').tier(q, id, nu);
  let w = wraakBeeld;
  if (w === undefined) {
    const r = (await rijen(q, "SELECT * FROM wraak WHERE account_id = ? AND status = 'open'", [id]))[0];
    w = r ? { id: Number(r.id), status: 'open', resterendMs: Number(r.resterend_ms), begin: ms(r.begin_op) } : null;
  }
  return {
    nu, vanafRang: OPDR.VANAF_RANG, open: rang >= OPDR.VANAF_RANG,
    // per contract ook de voorbereidingstijd voor jouw lidmaatschap (×L) en de basiskans (bij s = 0,5, zonder Schieten en hitte)
    contracten: CONTRACTEN.map(c => ({ id: c.id, rang: c.rang, spel: c.spel, open: rang >= Math.max(c.rang, OPDR.VANAF_RANG) && spelKlaar(c),
      energie: energie(c), kans: c.kans, spelKlaar: spelKlaar(c), uitvoeren: SPEL,
      buit: beloning(c).buit, beslagMax: beloning(c).beslagMax, beslagDeel: R.B.BESLAG, beslag: beslagNu(c, teg ? teg.zwart : 0),
      voorbereidingMs: Math.round(T.duur('huurmoordVoorbereiding', tier, { basis: c.voorbereiding * 60 }) * 1000) })),
    opdracht: opdrachtBeeld(od),
    nieuwTot: (await wacht.tot(q, id, 'huurmoord:nieuw')) || null,
    wraak: w && w.status === 'open' ? w : null,
    tegoed: tegoed.voorBrowser(teg)
  };
}

async function aannemen(o, body) {
  eisGeenSpeler(body);
  const c = contract(body.contract);
  if (!c) throw new SpelFout(404, 'onbekend_contract', 'Dit contract ken ik niet.');
  const nodig = Math.max(c.rang, OPDR.VANAF_RANG);
  if (o.tegoed.rang < nodig) throw new SpelFout(403, 'rang_te_laag', 'Dit contract is nog niet voor jou.', { rang: nodig });
  if (!spelKlaar(c)) throw new SpelFout(409, 'spel_volgt', 'Het spel van dit contract komt nog. Kies een ander contract.');
  const st = await bron.laad(o.c, o.accountId, o.nu);
  bron.eisVrij(st, o.nu);
  const w = await tikWraak(o);
  await wacht.eis(o.c, o.accountId, 'huurmoord:nieuw', o.nu);
  if (await openOpdracht(o.c, o.accountId, true)) throw new SpelFout(409, 'al_bezig', 'Je hebt al een opdracht.');
  const duur = T.duur('huurmoordVoorbereiding', st.tier, { basis: c.voorbereiding * 60 }) * 1000;
  const klaar = o.nu + Math.round(duur);
  await rijen(o.c, "INSERT INTO opdracht_doel (account_id, contract, status, aangenomen_op, klaar_op) VALUES (?, ?, 'voorbereiding', ?, ?)",
    [o.accountId, c.id, new Date(o.nu), new Date(klaar)]);
  await bron.bewaar(o.c, o.accountId, st, o.nu);
  return Object.assign({ aangenomen: { contract: c.id, klaar } }, await overzicht(o.c, o.accountId, o.nu, o.tegoed, w));
}

async function afzeggen(o) {
  const od = await openOpdracht(o.c, o.accountId, true);
  if (!od || od.status !== 'voorbereiding') throw new SpelFout(409, 'geen_opdracht', 'Er is niets om af te zeggen.');
  const w = await tikWraak(o);
  const st = await bron.laad(o.c, o.accountId, o.nu);
  await rijen(o.c, "UPDATE opdracht_doel SET status = 'afgezegd', afgerond_op = ? WHERE id = ?", [new Date(o.nu), od.id]);
  const wachtTot = await wacht.zetTimer(o.c, o.accountId, 'huurmoord:nieuw', 'huurmoordNieuw', st.tier, o.nu);
  await bron.bewaar(o.c, o.accountId, st, o.nu);
  return Object.assign({ afgezegd: { contract: od.contract, wachtTot } }, await overzicht(o.c, o.accountId, o.nu, o.tegoed, w));
}

async function start(o, body, worp) {
  eisGeenSpeler(body);
  const id = o.accountId;
  const od = await openOpdracht(o.c, id, true);
  if (!od) throw new SpelFout(409, 'geen_opdracht', 'Neem eerst een contract aan.');
  if (od.status !== 'voorbereiding') throw new SpelFout(409, 'al_bezig', 'Deze opdracht loopt al.', { ticket: od.ticket });
  if (ms(od.klaar_op) > o.nu) throw new SpelFout(429, 'wacht', 'De voorbereiding loopt nog.', { tot: ms(od.klaar_op) });
  const c = contract(od.contract);
  const w = await tikWraak(o);

  // een ander ticket dat nog open staat: een klus rondt de klusroute af als weggelopen (dat blijft staan, ook als deze
  // start daarna niet doorgaat); iets anders moet eerst af
  const oud = (await rijen(o.c, "SELECT id, soort FROM klus_ticket WHERE account_id = ? AND status = 'open' FOR UPDATE", [id]))[0];
  let afgerond = null;
  if (oud) {
    if (oud.soort !== 'klus') throw new SpelFout(409, 'ander_ticket', 'Rond eerst af waar je mee bezig bent.');
    afgerond = await klus.rondWeg(o, oud.id, worp);
  }
  const st = await bron.laad(o.c, id, o.nu);
  const en = energie(c);
  try {
    bron.eisVrij(st, o.nu);
    const odk = await wacht.tot(o.c, id, 'onderduiken');
    if (odk > o.nu) throw new SpelFout(409, 'ondergedoken', 'Je bent ondergedoken.', { tot: odk });
    if (st.energie.w + 1e-9 < en) throw new SpelFout(409, 'energie', 'Je hebt te weinig energie.', { nodig: en });
  } catch (e) {
    if (afgerond && e instanceof SpelFout) {
      return Object.assign({ status: e.status, fout: e.tekst, code: e.code, afgerond }, e.extra,
        await overzicht(o.c, id, o.nu, o.tegoed, w));
    }
    throw e;
  }
  R.neemEnergie(st, en);
  const mg = { rangKlus: c.rang, rang: o.tegoed.rang, sterren: 0, ruim: body.ruim === true };
  const mgSt = MG.stand(SPEL, mg);
  const ticket = klus.maakUlid(o.nu);
  const zaad = crypto.randomInt(0, 2 ** 32);
  await rijen(o.c, `INSERT INTO klus_ticket (id, account_id, soort, ref, bron, spel, motor, zaad, start_op, status, uitslag)
    VALUES (?, ?, 'huurmoord', ?, 'klik', ?, 1, ?, ?, 'open', ?)`,
  [ticket, id, c.id, SPEL, zaad, new Date(o.nu), JSON.stringify({ _start: { mg, en, beslagMax: beloning(c).beslagMax } })]);
  await rijen(o.c, "UPDATE opdracht_doel SET status = 'bezig', ticket = ? WHERE id = ?", [ticket, od.id]);
  await bron.bewaar(o.c, id, st, o.nu);
  return Object.assign({
    ticket, zaad, nu: o.nu, contract: c.id, spel: SPEL, mg, minDuurMs: mgSt.minDuurMs, rondes: mgSt.rondes, afgerond,
    bronnen: R.beeld(st, o.nu)
  }, await overzicht(o.c, id, o.nu, o.tegoed, w));
}

const TICKET = /^[0-9A-HJKMNP-TV-Z]{26}$/;

async function signaalTempo(c, accountId, detail, getallen, nu) {
  await rijen(c, `INSERT INTO signalen (account_id, soort, detail, getallen, aantal, eerst_op, laatst_op, afgehandeld)
    VALUES (?, 'tempo', ?, ?, 1, ?, ?, 0)
    ON DUPLICATE KEY UPDATE aantal = aantal + 1, detail = VALUES(detail), getallen = VALUES(getallen),
      laatst_op = VALUES(laatst_op), afgehandeld = 0`,
  [accountId, String(detail).slice(0, 300), JSON.stringify(getallen), new Date(nu), new Date(nu)]);
}

async function einde(o, body, worp) {
  const id = o.accountId;
  if (typeof body.ticket !== 'string' || !TICKET.test(body.ticket)) throw new SpelFout(400, 'ongeldig', 'Dit kaartje ken ik niet.');
  const r = await rijen(o.c, 'SELECT * FROM klus_ticket WHERE id = ? AND account_id = ? FOR UPDATE', [body.ticket, id]);
  if (!r.length || r[0].soort !== 'huurmoord') throw new SpelFout(404, 'geen_ticket', 'Dit kaartje ken ik niet.');
  const rij = r[0];
  const w = await tikWraak(o);
  if (rij.status !== 'open') {
    const u = leesJson(rij.uitslag) || {};
    delete u._start;
    return Object.assign({ uitslag: u, al: true }, await overzicht(o.c, id, o.nu, o.tegoed, w));
  }
  const st = await bron.laad(o.c, id, o.nu);
  const c = contract(rij.ref);
  const begin = (leesJson(rij.uitslag) || {})._start || {};
  const mgSt = MG.stand(SPEL, begin.mg || { rangKlus: c.rang });
  const duur = o.nu - ms(rij.start_op);
  let inv, fout = null;
  if (duur > GRENS.KLUS_OPEN_MAX_MS) {
    inv = { s: GRENS.KLUS_WEGLOPEN_S, telt: 'te_laat' };
    fout = { status: 422, code: 'te_laat', fout: 'Je was te lang weg. Het telt als slordig gespeeld.' };
  } else if (duur < GRENS.KLUS_EINDE_MIN_DEEL * mgSt.minDuurMs) {
    inv = { s: GRENS.KLUS_WEGLOPEN_S, telt: 'te_snel' };
    fout = { status: 422, code: 'te_snel', fout: 'Dit ging sneller dan kan. Het telt als slordig gespeeld.' };
    if (duur < GRENS.KLUS_TEMPO_DEEL * mgSt.minDuurMs) {
      await signaalTempo(o.c, id, `opdracht ${c.id}: ${duur} ms, minDuur ${mgSt.minDuurMs} ms`,
        { contract: c.id, spel: SPEL, duurMs: duur, minDuurMs: mgSt.minDuurMs, ticket: rij.id }, o.nu);
    }
  } else {
    // de server speelt de opname na (server/lib/naspelen.js)
    const n = await require('../lib/naspelen').einde({ c: o.c, accountId: id, nu: o.nu, tabel: SPEL, logica: SPEL,
      mg: begin.mg || { rangKlus: c.rang }, zaad: Number(rij.zaad), body, duurServerMs: duur, wat: 'opdracht ' + c.id });
    inv = n.inv;
    fout = n.fout;
  }
  inv.duurMs = duur;
  inv.invoer = body.invoer === undefined ? null : body.invoer;
  const uitslag = await afronden(o, st, rij, inv, worp);
  return Object.assign(fout || {}, { uitslag, bronnen: R.beeld(st, o.nu) }, await overzicht(o.c, id, o.nu, o.tegoed));
}

/*
 * Overslaan of Stoppen in het spel (zoals klus/stop): overslaan telt als s = 0,3, opgeven als weggelopen (s = 0,2), allebei
 * meteen afgerond met dobbelsteen, buit en gevolg. Een ticket dat al dicht is, geeft de bewaarde uitslag (zoals einde).
 */
async function stop(o, body, worp) {
  const id = o.accountId;
  if (typeof body.ticket !== 'string' || !TICKET.test(body.ticket)) throw new SpelFout(400, 'ongeldig', 'Dit kaartje ken ik niet.');
  if (body.keuze !== 'overslaan' && body.keuze !== 'opgeven') throw new SpelFout(400, 'ongeldig', 'Kies overslaan of opgeven.');
  const r = await rijen(o.c, 'SELECT * FROM klus_ticket WHERE id = ? AND account_id = ? FOR UPDATE', [body.ticket, id]);
  if (!r.length || r[0].soort !== 'huurmoord') throw new SpelFout(404, 'geen_ticket', 'Dit kaartje ken ik niet.');
  const rij = r[0];
  const w = await tikWraak(o);
  if (rij.status !== 'open') {
    const u = leesJson(rij.uitslag) || {};
    delete u._start;
    return Object.assign({ uitslag: u, al: true }, await overzicht(o.c, id, o.nu, o.tegoed, w));
  }
  const st = await bron.laad(o.c, id, o.nu);
  const inv = body.keuze === 'overslaan'
    ? { s: OPDR.OVERSLAAN_S, telt: 'overgeslagen' }
    : { s: GRENS.KLUS_WEGLOPEN_S, telt: 'opgegeven' };
  inv.duurMs = o.nu - ms(rij.start_op);
  const uitslag = await afronden(o, st, rij, inv, worp);
  return Object.assign({ uitslag, bronnen: R.beeld(st, o.nu) }, await overzicht(o.c, id, o.nu, o.tegoed));
}

async function wraakKies(o, body, worp) {
  if (body.keuze !== 'reageren' && body.keuze !== 'weigeren') throw new SpelFout(400, 'ongeldig', 'Reageren of weigeren?');
  const w = await tikWraak(o);
  if (!w || w.status !== 'open') throw new SpelFout(409, 'geen_wraak', 'Er is niets om op te reageren.');
  const st = await bron.laad(o.c, o.accountId, o.nu);
  let uitslag;
  if (body.keuze === 'weigeren') {
    uitslag = { keuze: 'weigeren' };
    await rijen(o.c, "UPDATE wraak SET status = 'geweigerd', afgerond_op = ?, uitslag = ? WHERE id = ?", [new Date(o.nu), JSON.stringify(uitslag), w.id]);
  } else {
    bron.eisVrij(st, o.nu);
    const r = o.tegoed.rang;
    const en = Mis.energie(r, 'kraak');
    const n = R.neemEnergie(st, en);
    if (!n.ok) throw new SpelFout(409, 'energie', 'Je hebt te weinig energie.', { nodig: en });
    const k = klem(OPDR.WRAAK_KANS_BASIS + OPDR.SCHIETEN / 100 * klem(await schietenVan(o.c, o.accountId), 0, 25)
      - st.hitte.w / OPDR.HITTE_DEEL / 100, OPDR.KANS_MIN / 100, OPDR.KANS_MAX / 100);
    const gelukt = worp() < k;
    uitslag = { keuze: 'reageren', kans: rond(k * 100, 1), gelukt, xp: 0, gezondheid: 0, ziekenhuis: null };
    if (gelukt) {
      uitslag.xp = Math.round(OPDR.WRAAK_XP_X * E.X(r));
      const x = await o.boek('xp', uitslag.xp, 'huurmoord', { ref: 'wraak:' + w.id });
      o.tegoed.xp = x.saldo; o.tegoed.rang = RANG.stand(x.saldo).rang;
    } else {
      const z = await bron.schade(o, st, OPDR.WRAAK_SCHADE);
      uitslag.gezondheid = -OPDR.WRAAK_SCHADE;
      uitslag.ziekenhuis = z.ziekenhuis ? z.ziekenhuis.tot : null;
    }
    await rijen(o.c, "UPDATE wraak SET status = 'gereageerd', afgerond_op = ?, uitslag = ? WHERE id = ?", [new Date(o.nu), JSON.stringify(uitslag), w.id]);
  }
  await bron.bewaar(o.c, o.accountId, st, o.nu);
  return Object.assign({ wraakUitslag: uitslag, bronnen: R.beeld(st, o.nu) }, await overzicht(o.c, o.accountId, o.nu, o.tegoed, null));
}

// GET: wraakvenster bijwerken en een ticket dat te lang open staat afronden (server, zonder sleutel).
async function kijk(o, worp) {
  const oud = (await rijen(o.c, "SELECT id, start_op FROM klus_ticket WHERE account_id = ? AND status = 'open' AND soort = 'huurmoord'", [o.accountId]))[0];
  let afgerond = null;
  if (oud && o.nu - ms(oud.start_op) > GRENS.KLUS_OPEN_MAX_MS) afgerond = await rondWeg(o, oud.id, worp);
  const w = await tikWraak(o);
  return Object.assign({ afgerond }, await overzicht(o.c, o.accountId, o.nu, o.tegoed, w));
}

function stuurFout(res, e) {
  res.status(e.status).set('Cache-Control', 'no-store').json(Object.assign({ fout: e.tekst, code: e.code }, e.extra));
}

function stuur(res, antwoord) {
  const a = Object.assign({}, antwoord);
  const status = a.status || 200;
  delete a.status;
  res.status(status).set('Cache-Control', 'no-store').json(a);
}

function huurmoord(app, ctx) {
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
  const worp = () => (typeof ctx.worp === 'function' ? ctx.worp() : klus.veiligeWorp());
  const json = express.json({ limit: '64kb' });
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
  const post = (pad, route, velden, fn) => app.post(pad, schrijven, doe(async (req, res) => {
    const id = speler(req);
    const b = req.body || {};
    VELDEN.eis(b, velden.concat(SPELER_VELDEN, pad === '/api/huurmoord/einde' ? require('../lib/naspelen').VELDEN : []));      // een doelwitveld geeft 403 geen_spelers (eisGeenSpeler)
    const verzoek = {};
    for (const v of velden) verzoek[v] = b[v];
    for (const v of SPELER_VELDEN) if (b[v] !== undefined) verzoek[v] = b[v];
    const uit = await opdracht.voer(ctx.db, { accountId: id, sleutel: b.opdracht, herkomst: 'speler', route, verzoek, nu: klok() },
      o => fn(o, b));
    stuur(res, uit.antwoord);
  }));

  app.get('/api/huurmoord', sessie(ctx), doe(async (req, res) => {
    const id = speler(req);
    const uit = await opdracht.voer(ctx.db, { accountId: id, sleutel: null, herkomst: 'server', route: 'huurmoord/kijk', verzoek: {}, nu: klok() },
      o => kijk(o, worp));
    stuur(res, uit.antwoord);
  }));
  post('/api/huurmoord/aannemen', 'huurmoord/aannemen', ['contract'], aannemen);
  post('/api/huurmoord/afzeggen', 'huurmoord/afzeggen', [], o => afzeggen(o));
  post('/api/huurmoord/start', 'huurmoord/start', ['ruim'], (o, b) => start(o, b, worp));
  post('/api/huurmoord/einde', 'huurmoord/einde', ['ticket', 's', 'duur_ms', 'treffers', 'missers', 'fouten', 'precies', 'invoer'],
    (o, b) => einde(o, b, worp));
  post('/api/huurmoord/stop', 'huurmoord/stop', ['ticket', 'keuze'], (o, b) => stop(o, b, worp));
  post('/api/huurmoord/wraak', 'huurmoord/wraak', ['keuze'], (o, b) => wraakKies(o, b, worp));
}

module.exports = huurmoord;
module.exports.OPDR = OPDR;
module.exports.CONTRACTEN = CONTRACTEN;
module.exports.reken = reken;
module.exports.rondWeg = rondWeg;
module.exports.energie = energie;
module.exports.beloning = beloning;
