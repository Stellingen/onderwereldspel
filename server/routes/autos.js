'use strict';
// Auto's stelen (M2-10, ontwerp 01 §5, §6.2, §9.9 en §11, 02 §6.2, FEITEN §2 en §3.1), met carjacken als minigame.
//
//   GET  /api/autos                                     pogingen vandaag, wachttijd, garage, kans, de zes aanpakken en je
//                                                       open poging (als er een is: ga verder of laat hem lopen)
//   POST /api/autos/stelen/start {aanpak, ruim?, opdracht}
//                                                       → {ticket, zaad, spel: 'carjack-<aanpak>', aanpak, mg, minDuurMs,
//                                                          rondes, nu, ...overzicht}
//   POST /api/autos/stelen/einde {ticket, s, duur_ms, treffers, missers, fouten, precies, invoer, opdracht}
//                                                       → {uitslag, ...overzicht}
//   POST /api/autos/stelen/stop  {ticket, keuze: 'overslaan'|'opgeven', opdracht}   → {uitslag, ...overzicht}
//   POST /api/autos/stelen       {aanpak?, opdracht}    overslaan zonder spel: start en einde in één
//
// Een poging is een rij in `auto_poging` (migratie 024). Bij de start komt de rij er met in `uitslag` het ticket
// ({status: 'open', aanpak, zaad, mg}); daarmee telt hij meteen voor het dagplafond. Afronden schrijft de uitslag in dezelfde
// rij. Hooguit één open poging per speler; een klusticket dat open staat (klus_ticket, alle soorten) houdt een start tegen.
// Een gestolen auto is een rij in `bezit` met soort 'auto', ref = de klasse (gedeeld/data/autos.js), inleg = de basis
// van die klasse in centen en data = { staat, gestolen: true, model: null }. Zo werken de heler, de sloop en witwasroute 6
// (auto met papieren) uit server/routes/bezit.js en witwas.js er meteen mee; dit bestand verkoopt zelf niets.
//
// Regels
// - Vanaf rang 3 (FEITEN §2). Geen energie; wachttijd autoStelen ×L (TIMERS) na elke afgeronde poging; hooguit PER_DAG
//   pogingen per speldag (de start telt), voor iedereen gelijk.
// - Niet in de cel of het ziekenhuis, niet met een volle garage (LID.garage): dan start hij niet en telt hij niet.
// - Kans (01 §6.2, zoals een klus): kansVoor = KANS + RIJDEN_KANS × Rijden − hitte / HITTE_DEEL, begrensd 5..90%;
//   kans = kansVoor + 30 × (s − 0,5), begrensd 5..95%. Overslaan, stoppen, weglopen (15 minuten open), te snel of een
//   uitslag die niet klopt met de invoer: de vaste overslaan-uitkomst, s telt als 0,3 (dus kansVoor − 6).
//   Geslaagd: hitte +HITTE_GELUKT en een auto. Mislukt: hitte +HITTE_MISLUKT en met kans PAK × (1,3 − 0,6 × s) de cel
//   (straf van een kraakklus van je rang, beslag via lib/bron).
// - De server vertrouwt geen score uit de browser: hij speelt de invoer na met de logica van het spel
//   (gedeeld/mg/carjack.js) en het zaad van het ticket, in het ruimste venster (toets of tik, ongekalibreerd, grove klok).
//   Meer treffers of precies, of minder fouten dan het naspelen geeft, of een druk na de servertijd: de uitslag klopt niet.
//   De score rekent de server zelf (gedeeld/mg/tabel.js score) met de speelduur uit het naspelen.
// - Welke auto: een van de twee hoogste klassen die op je rang open zijn. De staat wordt zo getrokken dat de waarde
//   (basis × klasse-index van de markt × staat) rond DOEL_W × W(r) / 0,70 ligt: bij de heler levert een poging gemiddeld
//   DOEL_W × W(r) op. Rijden geeft +1% waarde per level (01 §4.3). Nooit meer dan de klasse nieuw waard is.
// Elke POST neemt alleen zijn eigen velden aan (lib/velden.js: een onbekend veld is 400 `onbekend_veld`).
// Alles loopt door lib/opdracht.js: zelfde sleutel = zelfde antwoord, één boeking; een einde of stop voor een poging die al
// dicht is, geeft de bewaarde uitslag terug.

const crypto = require('crypto');
const express = require('express');
const E = require('../../gedeeld/regels/eenheden');
const M = require('../../gedeeld/regels/misdaden');
const K = require('../../gedeeld/regels/kans');
const LID = require('../../gedeeld/regels/lid');
const R = require('../../gedeeld/bronnen');
const AUTOS = require('../../gedeeld/data/autos');
const TIJD = require('../../gedeeld/tijd');
const MG = require('../../gedeeld/mg/tabel');
const CJ = require('../../gedeeld/mg/carjack');
const { G: GRENS } = require('../../gedeeld/grenzen');
const markt = require('../lib/markt');
const opdracht = require('../lib/opdracht');
const tegoed = require('../lib/tegoed');
const bron = require('../lib/bron');
const wacht = require('../lib/wacht');
const lid = require('../lib/lid');
const signalen = require('../lib/signalen');
const VELDEN = require('../lib/velden');
const { SpelFout, rijen } = require('../lib/boek');
const { sessie } = require('../mw/sessie');
const { vereisApparaat } = require('../mw/apparaat');

const AUTO = Object.freeze({
  VANAF_RANG: 3,
  PER_DAG: 12,
  KANS: 0.65, RIJDEN_KANS: 0.01, HITTE_DEEL: 500, KANS_MIN: 0.05, KANS_MAX: 0.9,
  PAK: 0.3,
  HITTE_GELUKT: 2, HITTE_MISLUKT: 6,
  DOEL_W: 5,
  SPREIDING: [0.6, 1.4],
  RIJDEN_WAARDE: 0.01,
  HOOGSTE_KANS: 0.7,           // kans op de hoogste open klasse, anders de klasse eronder
  STAAT_MIN: 0.0001,
  STAAT: [0.35, 0.95],          // staat van een gestolen auto (geloofwaardig; de waarde komt uit `deel`, zie trek)
  OVERSLAAN_S: K.G.OVERSLAAN_PAK_S,   // 0,3: overslaan telt als s 0,3 (kansVoor − 6, 01 §6.2)
  START_MS: GRENS.KLUS_START_MS,      // hooguit 1 start per 2 s
  OPEN_MAX_MS: GRENS.KLUS_OPEN_MAX_MS // na 15 minuten open: weggelopen
});
const AANPAKKEN = Object.freeze(CJ.ids.slice());     // tank, bezorger, licht, garage, tik, oprit
const spelVan = a => 'carjack-' + a;

const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());
const rond = (x, n = 3) => Math.round(x * 10 ** n) / 10 ** n;
function leesJson(x) {
  if (x == null) return null;
  if (Buffer.isBuffer(x)) x = x.toString('utf8');
  if (typeof x === 'object') return x;
  try { return JSON.parse(String(x)); } catch (e) { return null; }
}

async function rijdenVan(q, id) {
  const r = await rijen(q, "SELECT niveau FROM vaardigheid WHERE account_id = ? AND soort = 'training' AND sleutel = 'rijden'", [id]);
  return r.length ? Number(r[0].niveau) : 0;
}

// kansVoor (0..1): vóór de minigame
function kans(rijden, hitte) {
  const k = AUTO.KANS + AUTO.RIJDEN_KANS * Math.max(0, Math.min(25, rijden)) - Math.max(0, hitte) / AUTO.HITTE_DEEL;
  return Math.min(AUTO.KANS_MAX, Math.max(AUTO.KANS_MIN, k));
}
// de kans met de score (0..1); overslaan: s = 0,3
function kansMetS(kansVoor, s) {
  const k = kansVoor + K.G.S_PUNTEN / 100 * (K.score(s) - K.G.S_MIDDEN);
  return Math.min(K.G.KANS_MAX / 100, Math.max(K.G.KANS_MIN / 100, k));
}
// pakkans bij mislukken (01 §6.2: soortkans × (1,3 − 0,6 × s))
function pakkans(s) { return AUTO.PAK * (K.G.PAK_BASIS - K.G.PAK_S * K.score(s)); }

// Klasse en staat van een gestolen auto (zonder database). index(id) geeft de klasse-index; worp() in [0, 1).
// De staat is geloofwaardig (STAAT 35 tot 95%, hoger met een betere score s, overslaan telt als 0,3); de waarde blijft
// rond het doel: wat de staat te veel zou opleveren, haalt `deel` eraf (geen papieren, AUTOS.waarde). Is de klasse nieuw
// minder waard dan het doel, dan is de staat hoger (tot 100%) en het deel 1, zoals voorheen.
function trek(r, rijden, index, worp, s) {
  const open = AUTOS.KLASSEN.filter(k => k.rang <= r);
  const k = open.length > 1 && worp() >= AUTO.HOOGSTE_KANS ? open[open.length - 2] : open[open.length - 1];
  const u = worp();                                    // één worp voor spreiding en staat (zelfde aantal worpen als voorheen)
  const spreid = AUTO.SPREIDING[0] + (AUTO.SPREIDING[1] - AUTO.SPREIDING[0]) * u;
  const doel = AUTO.DOEL_W * E.W(r) / AUTOS.A.HELER * spreid * (1 + AUTO.RIJDEN_WAARDE * Math.max(0, Math.min(25, rijden)));
  const nieuw = k.basis * index(k.index);
  const sc = typeof s === 'number' && isFinite(s) ? Math.max(0, Math.min(1, s)) : 0.3;
  const geloof = AUTO.STAAT[0] + (AUTO.STAAT[1] - AUTO.STAAT[0]) * (0.6 * sc + 0.4 * (1 - u));
  const staat = Math.floor(Math.max(geloof, Math.min(1, doel / nieuw)) * 10000) / 10000;
  const deel = Math.max(AUTO.STAAT_MIN, Math.min(1, Math.floor(doel / (nieuw * staat) * 10000) / 10000));
  return { klasse: k, staat, deel, waarde: AUTOS.waarde({ basis: k.basis, staat, deel, sinds: 0 }, index(k.index), 0) };
}

// De stand van het spel van een aanpak voor deze speler (zelfde invoer = zelfde stand bij start, einde en naspelen).
function mgVoor(rang, ruim) { return { rangKlus: Math.min(19, Math.max(0, rang)), rang, sterren: 0, ruim: ruim === true }; }
function standVan(aanpak, mg) { return MG.stand(spelVan(aanpak), mg); }

/*
 * Naspelen (zonder DOM): de logica van gedeeld/mg/carjack.js met het zaad van het ticket en de invoer uit de browser
 * ([[actie, t, waarde?], ...], t = speltijd in ms na correctie, zoals mg-lus.js hem bewaart). Het venster is het ruimste
 * dat de browser kan hebben gehad (timing: toets of tik, ongekalibreerd, grove klok; reactie: de langste reactietijd; +1 ms
 * afronding), met hetzelfde verloop van de rondes, zodat een eerlijke speler
 * nooit minder treffers krijgt dan hij zag. Een tik op het veld zonder waarde (keuze of plek) telt als de goede keuze.
 * Geeft { treffers, fouten, precies, duurMs, klaar, laatsteT } of null als de invoer geen invoer is.
 */
const STAP = 1000 / 120;
const MAX_INVOER = 300;
function naspelen(aanpak, st, zaad, invoer) {
  const V = CJ.VARIANTEN[aanpak];
  if (!V) return null;
  if (invoer == null) invoer = [];
  if (!Array.isArray(invoer) || invoer.length > MAX_INVOER) return null;
  const acties = Object.keys(V.acties);
  const evs = [];
  for (let i = 0; i < invoer.length; i++) {
    const x = invoer[i];
    if (!Array.isArray(x) || x.length < 2 || x.length > 3) return null;
    const [actie, t, waarde] = x;
    if (!acties.includes(actie) || typeof t !== 'number' || !isFinite(t) || t < 0 || t > AUTO.OPEN_MAX_MS) return null;
    if (waarde != null && !(Number.isInteger(waarde) && waarde >= 0 && waarde < 3)) return null;
    evs.push({ id: i + 1, actie, t, waarde: waarde == null ? null : waarde, los: false });
  }
  evs.sort((a, b) => a.t - b.t || a.id - b.id);
  // ruimste venster: het lenigste van toets en tik
  const ruw = MG.CORRECTIE.ruweKlok;
  const sp = Object.assign({}, st);
  let v = null;
  if (st.venster) {
    const h = Math.max(...['toets', 'tik'].map(b => Math.max(MG.TIMING.ondergrens[b], st.venster[b])));
    v = { vroeg: h + ruw + 1, laat: h * MG.CORRECTIE.laatOngekalibreerd + ruw + 1, precies: Math.max(st.precies.toets, st.precies.tik) + 1 };
  }
  // reactie: de bron met de langste reactietijd oordeelt (de rondeklok blijft gelijk, zodat het verloop hetzelfde blijft)
  let bronR = 'tik';
  if (st.reactie) {
    bronR = st.reactie.tik >= st.reactie.toets ? 'tik' : 'toets';
    sp.reactie = { toets: st.reactie.toets, tik: st.reactie.tik, precies: st.reactie.precies + 1 };
  }
  let t = 0, eind = null, eindT = null;
  const ctx = {
    get t() { return t; }, st: sp, opties: {}, zaad: zaad >>> 0, rng: MG.rng(zaad >>> 0), telefoon: false, persoon: null,
    venster: () => v,
    oordeel(tDoel, ev) {
      const fout = ev.t - tDoel;
      const raak = fout >= -v.vroeg - 1e-9 && fout <= v.laat + 1e-9;
      return { fout, raak, precies: raak && Math.abs(fout) <= v.precies + 1e-9, kant: fout < 0 ? 'vroeg' : 'laat' };
    },
    einde(u) { if (!eind) { eind = Object.assign({}, u); eindT = t; } },
    melding() {}, geluid() {}, laag() { return null; }
  };
  const spel = V.maak(ctx);
  let i = 0;
  const grens = 120000;
  while (!eind && t < grens) {
    t += STAP;
    while (i < evs.length && evs[i].t <= t + 1e-9 && !eind) {
      const ev = evs[i++];
      if (ev.waarde == null && ev.actie === 'kies') {
        // tik op het veld: de keuze ging niet mee; tel hem als de goede (ruim)
        const s = spel.staat();
        ev.waarde = V.soort === 'keuze' ? s.goed : s.plek;
      }
      ev.bron = bronR;
      ev.geleden = Math.max(0, t - ev.t);
      spel.invoer(ev);
    }
    if (!eind) spel.stap(STAP);
  }
  if (!eind) return { treffers: 0, fouten: 0, precies: 0, duurMs: Math.round(t), klaar: false, laatsteT: evs.length ? evs[evs.length - 1].t : 0 };
  return { treffers: eind.treffers | 0, fouten: eind.fouten | 0, precies: eind.precies | 0, duurMs: Math.round(eindT), klaar: true,
    laatsteT: evs.length ? evs[evs.length - 1].t : 0 };
}

async function pogingenOp(q, id, dag) {
  const r = await rijen(q, 'SELECT COUNT(*) AS n FROM auto_poging WHERE account_id = ? AND dag = ?', [id, dag]);
  return Number(r[0].n);
}

// De open poging van een speler (met slot als `slot`), of null. Een poging staat hooguit 15 minuten open; zoek daarom
// alleen op vandaag en gisteren (index m24_k_dag).
async function openPoging(q, id, nu, slot) {
  const d = TIJD.dag(nu), gister = TIJD.dag(nu - 24 * 3600 * 1000);
  const r = await rijen(q, `SELECT * FROM auto_poging WHERE account_id = ? AND dag IN (?, ?)
    AND JSON_VALUE(uitslag, '$.status') = 'open' ORDER BY id DESC LIMIT 1${slot ? ' FOR UPDATE' : ''}`, [id, d, gister]);
  return r[0] || null;
}

// Wat de browser van een open poging ziet (om na een verversing verder te spelen).
function openVoorBrowser(rij) {
  if (!rij) return null;
  const u = leesJson(rij.uitslag) || {};
  const st = standVan(u.aanpak, u.mg);
  const start = ms(rij.t);
  return { ticket: String(rij.id), aanpak: u.aanpak, spel: spelVan(u.aanpak), zaad: Number(u.zaad), mg: u.mg,
    minDuurMs: st.minDuurMs, rondes: st.rondes, start, verloopt: start + AUTO.OPEN_MAX_MS };
}

function aanpakkenVoorBrowser() {
  return AANPAKKEN.map(a => {
    const V = CJ.VARIANTEN[a], S = MG.SPELLEN[spelVan(a)];
    return { id: a, spel: spelVan(a), soort: V.soort, naam: S ? S.naam : a };
  });
}

async function overzicht(q, id, nu, t, st) {
  const teg = t || await tegoed.lees(q, id);
  const rang = teg ? teg.rang : 0;
  const b = st || await bron.bekijk(q, id, nu);
  const tier = b.tier || await lid.tier(q, id, nu);
  const garage = await rijen(q, "SELECT COUNT(*) AS n FROM bezit WHERE account_id = ? AND soort = 'auto'", [id]);
  const kv = kans(await rijdenVan(q, id), b.hitte.w);
  return {
    nu, vanafRang: AUTO.VANAF_RANG, open: rang >= AUTO.VANAF_RANG,
    perDag: AUTO.PER_DAG, vandaag: await pogingenOp(q, id, TIJD.dag(nu)), volgendeDag: TIJD.volgendeWissel(nu),
    wachtTot: (await wacht.tot(q, id, 'auto:stelen')) || null,
    garage: { max: LID.garage[tier], bezet: Number(garage[0].n) },
    kans: rond(kv), kansOverslaan: rond(kansMetS(kv, AUTO.OVERSLAAN_S)), kansPerfect: rond(kansMetS(kv, 1)),
    aanpakken: aanpakkenVoorBrowser(),
    poging: openVoorBrowser(await openPoging(q, id, nu, false)),
    tegoed: tegoed.voorBrowser(teg)
  };
}

/*
 * Een open poging afronden (binnen opdracht.voer, tegoed vergrendeld; st = bron.laad op o.nu).
 *   inv = { s (null = overslaan), telt: 'gespeeld'|'overgeslagen'|'opgegeven'|'weggelopen'|'te_snel'|'te_laat'|'klopt_niet' }
 */
async function afronden(o, st, rij, inv, worp) {
  const id = o.accountId;
  const begin = leesJson(rij.uitslag) || {};
  const overslaan = inv.s == null;
  const s = overslaan ? AUTO.OVERSLAAN_S : K.score(inv.s);
  const rijden = await rijdenVan(o.c, id);
  const kv = kans(rijden, st.hitte.w);
  const k = kansMetS(kv, s);
  const gelukt = worp() < k;
  const uitslag = {
    ticket: String(rij.id), aanpak: begin.aanpak || null, spel: begin.aanpak ? spelVan(begin.aanpak) : null, telt: inv.telt,
    overslaan, s: overslaan ? null : s, oordeel: overslaan ? null : K.oordeel(s),
    kansVoor: rond(kv), kans: rond(k), gelukt, auto: null, garageVol: false, opgepakt: false, cel: null
  };
  let bezitId = null;
  if (gelukt) {
    const garage = await rijen(o.c, "SELECT id FROM bezit WHERE account_id = ? AND soort = 'auto' FOR UPDATE", [id]);
    if (garage.length >= LID.garage[st.tier]) {
      uitslag.garageVol = true;                      // intussen vol geraakt: de auto blijft staan
    } else {
      const idx = {};
      for (const kl of AUTOS.KLASSEN) idx[kl.index] = await markt.index(o.c, kl.index);
      const a = trek(o.tegoed.rang, rijden, i => idx[i], worp, overslaan ? null : s);
      const r = await rijen(o.c, `INSERT INTO bezit (account_id, soort, ref, inleg, sinds, data) VALUES (?, 'auto', ?, ?, ?, ?)`,
        [id, a.klasse.id, a.klasse.basis, new Date(o.nu), JSON.stringify({ staat: a.staat, deel: a.deel, gestolen: true, model: null })]);
      bezitId = Number(r.insertId);
      uitslag.auto = { id: bezitId, klasse: a.klasse.id, staat: a.staat, waarde: a.waarde, heler: AUTOS.afzet(a.waarde, 'heler') };
    }
    R.hitteErbij(st, AUTO.HITTE_GELUKT);
  } else {
    R.hitteErbij(st, AUTO.HITTE_MISLUKT);
    if (worp() < pakkans(s)) {
      const c = await bron.zetCel(o, st, { straf: M.celstraf(o.tegoed.rang, 'kraak'), reden: 'auto' });
      uitslag.opgepakt = true;
      uitslag.cel = { tot: c.celTot, duurS: Math.round(c.duurS), beslag: c.beslag };
    }
  }
  uitslag.wachtTot = await wacht.zetTimer(o.c, id, 'auto:stelen', 'autoStelen', st.tier, o.nu);
  const bewaard = Object.assign({}, uitslag, { status: 'klaar', zaad: begin.zaad, mg: begin.mg, duurMs: inv.duurMs == null ? null : Math.round(inv.duurMs) });
  await rijen(o.c, 'UPDATE auto_poging SET gelukt = ?, bezit_id = ?, uitslag = ? WHERE id = ?',
    [gelukt ? 1 : 0, bezitId, JSON.stringify(bewaard), rij.id]);
  return uitslag;
}

function uitslagVan(rij) {
  const u = leesJson(rij.uitslag) || {};
  delete u.status; delete u.zaad; delete u.mg; delete u.duurMs;
  return u;
}

// Een open poging afronden als weggelopen (een nieuwe start, GET na 15 minuten, of taken/tickets-af.js).
async function rondWeg(o, ticketId, worp = veiligeWorp) {
  const r = await rijen(o.c, 'SELECT * FROM auto_poging WHERE id = ? AND account_id = ? FOR UPDATE', [ticketId, o.accountId]);
  if (!r.length || (leesJson(r[0].uitslag) || {}).status !== 'open') return null;
  const st = await bron.laad(o.c, o.accountId, o.nu);
  const u = await afronden(o, st, r[0], { s: null, telt: 'weggelopen', duurMs: o.nu - ms(r[0].t) }, worp);
  await bron.bewaar(o.c, o.accountId, st, o.nu);
  return u;
}
// Open pogingen van alle spelers die langer dan 15 minuten open staan (voor taken/tickets-af.js): [{id, account_id}]
async function oudOpen(q, nu, stuk = 200) {
  return rijen(q, `SELECT id, account_id FROM auto_poging WHERE dag IN (?, ?) AND t <= ?
    AND JSON_VALUE(uitslag, '$.status') = 'open' ORDER BY t LIMIT ?`,
  [TIJD.dag(nu), TIJD.dag(nu - 24 * 3600 * 1000), new Date(nu - AUTO.OPEN_MAX_MS), stuk]);
}

function veiligeWorp() { return crypto.randomInt(0, 2 ** 32) / 2 ** 32; }

// De controles vóór een poging (start of overslaan). Geeft st (bron.laad) en de tier.
async function eisStart(o, st) {
  const id = o.accountId;
  if (o.tegoed.rang < AUTO.VANAF_RANG) throw new SpelFout(403, 'rang_te_laag', 'Dit is nog niet voor jou.', { rang: AUTO.VANAF_RANG });
  bron.eisVrij(st, o.nu);
  await wacht.eis(o.c, id, 'auto:stelen', o.nu);
  const dag = TIJD.dag(o.nu);
  const al = await pogingenOp(o.c, id, dag);
  if (al >= AUTO.PER_DAG) throw new SpelFout(409, 'plafond', 'Vandaag lukt dit niet meer.', { perDag: AUTO.PER_DAG, tot: TIJD.volgendeWissel(o.nu) });
  const garage = await rijen(o.c, "SELECT id FROM bezit WHERE account_id = ? AND soort = 'auto' FOR UPDATE", [id]);
  if (garage.length >= LID.garage[st.tier]) throw new SpelFout(409, 'garage_vol', 'Je garage is vol.', { max: LID.garage[st.tier] });
  // één open ticket over alle soorten: een open klus, huurmoord of bajesspel eerst afronden
  const ander = await rijen(o.c, "SELECT soort FROM klus_ticket WHERE account_id = ? AND status = 'open' LIMIT 1", [id]);
  if (ander.length) throw new SpelFout(409, 'ander_ticket', 'Rond eerst af waar je mee bezig bent.', { soort: ander[0].soort });
  return dag;
}

/*
 * Start (of overslaan zonder spel). Een open poging wordt eerst afgerond als weggelopen.
 */
async function start(o, body, worp, overslaan) {
  const id = o.accountId;
  let aanpak = body.aanpak;
  if (overslaan && aanpak == null) aanpak = null;
  else if (typeof aanpak !== 'string' || !AANPAKKEN.includes(aanpak)) throw new SpelFout(400, 'aanpak', 'Kies hoe je het aanpakt.', { aanpakken: AANPAKKEN });
  // hooguit 1 start per 2 s
  const laatst = await rijen(o.c, 'SELECT MAX(t) AS t FROM auto_poging WHERE account_id = ? AND dag IN (?, ?)',
    [id, TIJD.dag(o.nu), TIJD.dag(o.nu - 24 * 3600 * 1000)]);
  const t0 = ms(laatst[0].t);
  if (t0 != null && o.nu - t0 < AUTO.START_MS) throw new SpelFout(429, 'te_snel', 'Rustig aan. Even wachten.', { tot: t0 + AUTO.START_MS });

  let st = await bron.laad(o.c, id, o.nu);
  let afgerond = null;
  const oud = await openPoging(o.c, id, o.nu, true);
  if (oud) {
    afgerond = await afronden(o, st, oud, { s: null, telt: 'weggelopen', duurMs: o.nu - ms(oud.t) }, worp);
  }
  try {
    const dag = await eisStart(o, st);
    const mg = mgVoor(o.tegoed.rang, body.ruim);
    const zaad = crypto.randomInt(0, 2 ** 32);
    const r = await rijen(o.c, 'INSERT INTO auto_poging (account_id, dag, t, gelukt, bezit_id, uitslag) VALUES (?, ?, ?, 0, NULL, ?)',
      [id, dag, new Date(o.nu), JSON.stringify({ status: 'open', aanpak, zaad, mg })]);
    const ticket = Number(r.insertId);
    if (overslaan) {
      const rij = (await rijen(o.c, 'SELECT * FROM auto_poging WHERE id = ? FOR UPDATE', [ticket]))[0];
      const uitslag = await afronden(o, st, rij, { s: null, telt: 'overgeslagen', duurMs: 0 }, worp);
      await bron.bewaar(o.c, id, st, o.nu);
      return Object.assign({ uitslag, afgerond, bronnen: R.beeld(st, o.nu) }, await overzicht(o.c, id, o.nu, o.tegoed, st));
    }
    await bron.bewaar(o.c, id, st, o.nu);
    const stand = standVan(aanpak, mg);
    return Object.assign({
      ticket: String(ticket), zaad, spel: spelVan(aanpak), aanpak, mg, minDuurMs: stand.minDuurMs, rondes: stand.rondes, afgerond,
      bronnen: R.beeld(st, o.nu)
    }, await overzicht(o.c, id, o.nu, o.tegoed, st));
  } catch (e) {
    // de oude poging is al afgerond; dat blijft staan, ook als deze start niet doorgaat
    if (afgerond && e instanceof SpelFout) {
      await bron.bewaar(o.c, id, st, o.nu);
      return Object.assign({ status: e.status, fout: e.tekst, code: e.code, afgerond, bronnen: R.beeld(st, o.nu) }, e.extra,
        await overzicht(o.c, id, o.nu, o.tegoed, st));
    }
    throw e;
  }
}

function ticketNr(x) {
  const n = typeof x === 'number' ? x : typeof x === 'string' && /^[1-9][0-9]{0,15}$/.test(x) ? Number(x) : NaN;
  if (!Number.isSafeInteger(n) || n <= 0) throw new SpelFout(400, 'ongeldig', 'Dit kaartje ken ik niet.');
  return n;
}

// Rij van deze speler (met slot); een poging die al dicht is, geeft de bewaarde uitslag.
async function pogingVan(o, body) {
  const nr = ticketNr(body.ticket);
  const r = await rijen(o.c, 'SELECT * FROM auto_poging WHERE id = ? AND account_id = ? FOR UPDATE', [nr, o.accountId]);
  if (!r.length) throw new SpelFout(404, 'geen_ticket', 'Dit kaartje ken ik niet.');
  return r[0];
}
async function alDicht(o, rij) {
  const u = uitslagVan(rij);
  return Object.assign({ uitslag: u, al: true }, await overzicht(o.c, o.accountId, o.nu, o.tegoed, null));
}

async function einde(o, body, worp) {
  const id = o.accountId;
  const rij = await pogingVan(o, body);
  const begin = leesJson(rij.uitslag) || {};
  if (begin.status !== 'open') return alDicht(o, rij);
  const st = await bron.laad(o.c, id, o.nu);
  const stand = standVan(begin.aanpak, begin.mg);
  const duur = o.nu - ms(rij.t);
  let inv, fout = null;
  if (duur > AUTO.OPEN_MAX_MS) {
    inv = { s: null, telt: 'te_laat' };
    fout = { status: 422, code: 'te_laat', fout: 'Je was te lang weg. Het telt als overgeslagen.' };
  } else if (duur < GRENS.KLUS_EINDE_MIN_DEEL * stand.minDuurMs) {
    inv = { s: null, telt: 'te_snel' };
    fout = { status: 422, code: 'te_snel', fout: 'Dit ging sneller dan kan. Het telt als overgeslagen.' };
    if (duur < GRENS.KLUS_TEMPO_DEEL * stand.minDuurMs) {
      await signalen.schrijf(o.c, { accountId: id, soort: 'tempo', detail: `carjack ${begin.aanpak}: ${duur} ms, minDuur ${stand.minDuurMs} ms`,
        getallen: { spel: spelVan(begin.aanpak), duurMs: duur, minDuurMs: stand.minDuurMs, ticket: String(rij.id) }, nu: o.nu });
    }
  } else {
    const u = { treffers: body.treffers, missers: body.missers, fouten: body.fouten || 0, precies: body.precies || 0,
      duur_ms: body.duur_ms, s: body.s };
    const c = MG.controleer(spelVan(begin.aanpak), u, stand);
    const n = c.ok ? naspelen(begin.aanpak, stand, Number(begin.zaad), body.invoer) : null;
    let reden = c.ok ? null : c.reden;
    if (!reden && !n) reden = 'invoer';
    if (!reden && (u.treffers > n.treffers || (u.precies || 0) > n.precies || (u.fouten || 0) < n.fouten)) reden = 'naspelen';
    if (!reden && n.laatsteT > duur + 1000) reden = 'klok';
    if (reden) {
      inv = { s: null, telt: 'klopt_niet' };
      fout = { status: 422, code: 'uitslag_klopt_niet', fout: 'Deze uitslag klopt niet. Het telt als overgeslagen.', reden };
      await signalen.schrijf(o.c, { accountId: id, soort: 'score', detail: `carjack ${begin.aanpak}: ${reden}`,
        getallen: { spel: spelVan(begin.aanpak), ticket: String(rij.id), reden, opgegeven: { t: u.treffers, f: u.fouten, p: u.precies },
          nagespeeld: n ? { t: n.treffers, f: n.fouten, p: n.precies } : null }, nu: o.nu });
    } else {
      // de score van de server: de tellingen die het naspelen toelaat, de speelduur uit het naspelen (minstens minDuur)
      const s = MG.score(spelVan(begin.aanpak), Object.assign({}, u, { duur_ms: Math.max(n.duurMs, stand.minDuurMs) }), stand);
      inv = { s, telt: 'gespeeld' };
    }
  }
  inv.duurMs = duur;
  const uitslag = await afronden(o, st, rij, inv, worp);
  await bron.bewaar(o.c, id, st, o.nu);
  return Object.assign(fout || {}, { uitslag, bronnen: R.beeld(st, o.nu) }, await overzicht(o.c, id, o.nu, o.tegoed, st));
}

// Overslaan of Stoppen in het spel: allebei de vaste overslaan-uitkomst (zoals weglopen).
async function stop(o, body, worp) {
  if (body.keuze !== 'overslaan' && body.keuze !== 'opgeven') throw new SpelFout(400, 'ongeldig', 'Kies overslaan of opgeven.');
  const rij = await pogingVan(o, body);
  if ((leesJson(rij.uitslag) || {}).status !== 'open') return alDicht(o, rij);
  const st = await bron.laad(o.c, o.accountId, o.nu);
  const uitslag = await afronden(o, st, rij, { s: null, telt: body.keuze === 'overslaan' ? 'overgeslagen' : 'opgegeven', duurMs: o.nu - ms(rij.t) }, worp);
  await bron.bewaar(o.c, o.accountId, st, o.nu);
  return Object.assign({ uitslag, bronnen: R.beeld(st, o.nu) }, await overzicht(o.c, o.accountId, o.nu, o.tegoed, st));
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

function autos(app, ctx) {
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
  const worp = () => (typeof ctx.worp === 'function' ? ctx.worp() : veiligeWorp());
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
  const voer = (id, body, route, verzoek, fn) => opdracht.voer(ctx.db, {
    accountId: id, sleutel: body.opdracht, herkomst: 'speler', route, verzoek, nu: klok()
  }, fn);

  app.get('/api/autos', sessie(ctx), doe(async (req, res) => {
    const id = speler(req);
    const nu = klok();
    // een poging die langer dan 15 minuten open staat: weggelopen (de overslaan-uitkomst)
    const open = await openPoging(ctx.db, id, nu, false);
    if (open && nu - ms(open.t) > AUTO.OPEN_MAX_MS) {
      await opdracht.voer(ctx.db, { accountId: id, sleutel: null, herkomst: 'server', route: 'autos/weg', nu }, o => rondWeg(o, open.id, worp));
    }
    res.set('Cache-Control', 'no-store').json(await overzicht(ctx.db, id, nu, null, null));
  }));
  app.post('/api/autos/stelen/start', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const b = req.body || {};
    VELDEN.eis(b, ['aanpak', 'ruim']);
    const uit = await voer(id, b, 'autos/stelen/start', { aanpak: b.aanpak, ruim: b.ruim === true }, o => start(o, b, worp, false));
    stuur(res, uit.antwoord);
  }));
  app.post('/api/autos/stelen/einde', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const b = req.body || {};
    const verzoek = { ticket: b.ticket, s: b.s, duur_ms: b.duur_ms, treffers: b.treffers, missers: b.missers,
      fouten: b.fouten, precies: b.precies, invoer: b.invoer };
    VELDEN.eis(b, Object.keys(verzoek).concat('stats'));      // stats van de minigame mag mee; de server gebruikt hem niet
    const uit = await voer(id, b, 'autos/stelen/einde', verzoek, o => einde(o, b, worp));
    stuur(res, uit.antwoord);
  }));
  app.post('/api/autos/stelen/stop', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const b = req.body || {};
    VELDEN.eis(b, ['ticket', 'keuze']);
    const uit = await voer(id, b, 'autos/stelen/stop', { ticket: b.ticket, keuze: b.keuze }, o => stop(o, b, worp));
    stuur(res, uit.antwoord);
  }));
  app.post('/api/autos/stelen', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const b = req.body || {};
    VELDEN.eis(b, ['aanpak']);
    const uit = await voer(id, b, 'autos/stelen', { aanpak: b.aanpak == null ? null : b.aanpak }, o => start(o, b, worp, true));
    stuur(res, uit.antwoord);
  }));
}

module.exports = autos;
module.exports.AUTO = AUTO;
module.exports.AANPAKKEN = AANPAKKEN;
module.exports.kans = kans;
module.exports.kansMetS = kansMetS;
module.exports.pakkans = pakkans;
module.exports.trek = trek;
module.exports.naspelen = naspelen;
module.exports.mgVoor = mgVoor;
module.exports.rondWeg = rondWeg;
module.exports.oudOpen = oudOpen;
