'use strict';
// Klus met ticket (M1-07, ontwerp 02 §6.2, 01 §6.2 en §14.2, advies 02-techniek/05 §3.2 en §3.3).
//
//   GET  /api/klus                                     open ticket (als er een is), klusnummer, wachttijden
//   POST /api/klus/start {klus, bron, ruim, opdracht}  → {ticket, zaad, nu, klus, spel, mg, minDuurMs, tegoed, bronnen}
//   POST /api/klus/einde {ticket, s, duur_ms, treffers, missers, fouten, precies, invoer, stats, opdracht}
//                                                      → {uitslag, tegoed, bronnen, wacht_tot}
//   POST /api/klus/overslaan {klus, bron, opdracht}    → start en einde in één, zonder s (D33)
//   POST /api/klus/stop {ticket, keuze, opdracht}      na een start met spel: 'overslaan' (telt als snel gedaan) of
//                                                      'opgeven' (telt meteen als weggelopen: niets gedaan, mislukt) → {uitslag, ...}
//
// Vluchten (01 §7.2, integrator ronde 2): opgepakt na een gespeelde of overgeslagen klus met minder dan ★★★★ geeft geen
// cel maar een vluchtticket (klus_ticket soort 'vlucht', migratie 061); de uitslag heeft dan `vlucht: {ticket, autos, kansen}`.
//   POST /api/klus/vlucht/start {ticket, spel: 'rennen'|'plankgas', auto?, ruim?, opdracht}  → {ticket, zaad, spel, mg, ...}
//   POST /api/klus/vlucht/einde {ticket, s, duur_ms, treffers, missers, fouten, precies, invoer, stats?, opdracht}
//   POST /api/klus/vlucht/stop  {ticket, keuze: 'overslaan'|'opgeven'|'meegaan', opdracht}
// kansVoor = 45 + 0,6 × Behendigheid (rennen) of Rijden (plankgas) + autobonus (plankgas) + kleding.vl − 6 × sterren;
// kans = kansVoor + 30 × (s − 0,5), begrensd 5..95. Gelukt: geen cel, hitte +5. Mislukt: cel × 1,25 en −10 gezondheid.
// Overslaan, opgeven, weglopen, te snel, te laat of een invoer die niet klopt: de vlucht met s 0,3. Meegaan: cel × 0,8.
// De server speelt de invoer na met gedeeld/mg/{rennen,plankgas}.js en het zaad; meer treffers dan het naspelen = 422.
//
// Start: klus bestaat, hooguit 1 start per 2 s, rang, niet in cel of ziekenhuis, wachttijd voorbij, genoeg energie
// (wacht.eisKlus); energie eraf (en de pot Uitgerust), inleg of steekpenning vooraf van het zwart; ticket 'open' met een
// zaad. Staat er nog een ticket open, dan wordt dat eerst afgerond als weggelopen (niets gedaan: mislukt).
// Einde: de server meet de speelduur met zijn eigen klok. Onder 0,9 × minDuur: 422, het ticket telt met s = 0,2 (slordig;
// onder 0,5 × minDuur ook een signaal `tempo`); na 15 minuten: 422, niets gedaan (mislukt). Anders rekent de server s zelf
// na uit treffers, missers, fouten, precies en de duur (gedeeld/mg/tabel.js controleer en score). Daarna gooit de server
// de dobbelsteen (crypto) met de kans van gedeeld/regels/kans.js (Snel rond de helft, goed spelen tot 95%, niets doen 0)
// en boekt buit, XP, hitte en het gevolg van de soort: cel, boete, aangifte, gezondheid, FIOD.
// Een ticket dat 15 minuten open blijft, rondt taken/tickets-af.js af met dezelfde functie (rondWeg).
//
// Alles loopt door lib/opdracht.js: zelfde sleutel = zelfde antwoord, één boeking. Een einde voor een ticket dat al dicht
// is, geeft de bewaarde uitslag terug zonder iets te boeken. De klok is ctx.klok() als die er is, anders Date.now().
// Getallen komen uit gedeeld/regels (misdaden, kans, tijden, rangen, vaardigheid, justitie), gedeeld/bronnen.js en
// gedeeld/grenzen.js.

const crypto = require('crypto');
const zlib = require('zlib');
const express = require('express');
const R = require('../../gedeeld/bronnen');
const M = require('../../gedeeld/regels/misdaden');
const LID = require('../../gedeeld/regels/lid');
const K = require('../../gedeeld/regels/kans');
const RANG = require('../../gedeeld/regels/rangen');
const T = require('../../gedeeld/regels/tijden');
const V = require('../../gedeeld/regels/vaardigheid');
const J = require('../../gedeeld/regels/justitie');
const MG = require('../../gedeeld/mg/tabel');
const { G: GRENS } = require('../../gedeeld/grenzen');
const opdracht = require('../lib/opdracht');
const tegoed = require('../lib/tegoed');
const bron = require('../lib/bron');
const wacht = require('../lib/wacht');
const signalen = require('../lib/signalen');
const VELDEN = require('../lib/velden');
const NASPEL = require('../lib/naspelen');
const AUTOS = require('../../gedeeld/data/autos');
const L_RENNEN = require('../../gedeeld/mg/rennen');
const L_PLANKGAS = require('../../gedeeld/mg/plankgas');
const { SpelFout, rijen } = require('../lib/boek');
const { sessie } = require('../mw/sessie');
const { vereisApparaat } = require('../mw/apparaat');

const ULID_TEKENS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());
const rond = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;

// ULID op de klok van de server: 10 tekens tijd, 16 tekens toeval
function maakUlid(nu) {
  let t = Math.max(0, Math.floor(nu));
  let s = '';
  for (let i = 0; i < 10; i++) { s = ULID_TEKENS[t % 32] + s; t = Math.floor(t / 32); }
  for (const b of crypto.randomBytes(16)) s += ULID_TEKENS[b & 31];
  return s;
}

// De dobbelsteen van de server: u in [0, 1), uit crypto.
function veiligeWorp() { return crypto.randomInt(0, 2 ** 32) / 2 ** 32; }

function leesJson(x) {
  if (x == null) return null;
  if (Buffer.isBuffer(x)) x = x.toString('utf8');
  if (typeof x === 'object') return x;
  try { return JSON.parse(String(x)); } catch (e) { return null; }
}

const vakSterren = V.vakSterren;

/*
 * De uitslag van één klus, zonder database en zonder klok: alleen regels en de worp.
 *   k     de klus (gedeeld/regels/misdaden.js)
 *   sp    { rang, stap, sterren (vakmanschap), peetvaderSterren, training (kanspunten), hitte, hp, misOpRij, klusNr,
 *           uitgerust }
 *   inv   { s (0..1), overslaan }
 *   worp  functie die u in [0, 1) geeft (de server: crypto; de simulatie: een vast zaad)
 * Geeft { kansVoor, kans, gelukt, buit, xp, hitte, opgepakt, straf (min), boete, aangifte, schade, fiod }.
 * Weglopen, opgeven en te laat tellen als niets doen (inv.niets): de klus mislukt (eenvoudronde: niets doen levert nooit
 * buit op).
 */
// De invoer van de klusregels (gedeeld/regels/kans.js) voor deze speler en klus: rang, stap, vakmanschap, training, hitte,
// kleding en achtergrond zoals bij de start vastgelegd. Eén plek voor de uitslag (reken) en het vooruitzicht (Start, lijst
// en klusblad tonen dezelfde getallen; speeltest desktop punt 10).
function basisO(k, sp, inv = {}) {
  const o = {
    klus: k, rang: sp.rang, stap: sp.stap, sterren: sp.sterren, peetvaderSterren: sp.peetvaderSterren || 0,
    training: sp.training || 0, hitte: sp.hitte || 0, gezondheid: sp.hp == null ? 100 : sp.hp,
    misOpRij: sp.misOpRij || 0, klusNr: sp.klusNr, s: inv.overslaan ? undefined : K.score(inv.s), overslaan: !!inv.overslaan,
    niets: !!inv.niets,
    lijn: sp.lijn || 1                     // de lijn van het lidmaatschap op het geld (1 / 1,2 / 1,4); kans en XP niet
  };
  // kleding (06 §6.8): het effect zoals het bij de klusstart was vastgelegd (sp.kleding = kast.eff); kans in punten,
  // buit, XP en hitte in procenten. Geen lidmaatschap: dezelfde kast geeft iedereen hetzelfde.
  const kl = sp.kleding || null;
  if (kl) {
    o.kleding = kl.kans || 0;
    o.kledingBuit = Math.max(0, (kl.buit || 0) / 100);
    o.kledingXp = Math.max(0, (kl.xp || 0) / 100);
    o.kledingHeat = Math.max(0, (kl.heat || 0) / 100);
  }
  // achtergrond (06 §7, D58): kans in K.kans; buit in K.buit onder het gezamenlijke plafond BONUS_MAX (M2-25); XP en hitte
  // buiten het kledingplafond als factor op de uitkomst;
  // regels op pakkans, schade en boete. Ook hier geen lidmaatschap.
  const ag = sp.achtergrond || null;
  const agE = (ag && ag.eff) || {}, agR = (ag && ag.regels) || {};
  if (ag) { o.achtergrond = agE.kans || 0; o.achtergrondBuit = (agE.buit || 0) / 100; }   // buit via K.buit, onder BONUS_MAX (M2-25)
  return { o, agE, agR };
}

function reken(k, sp, inv, worp) {
  const { o, agE, agR } = basisO(k, sp, inv);
  const kans = K.kans(o);
  const gelukt = K.gelukt(o, worp());
  o.gelukt = gelukt;
  o.uitgerust = !!sp.uitgerust;
  const uit = {
    kansVoor: K.kansVoor(o), kans, gelukt, buit: 0, xp: Math.round(K.xp(o) * (1 + (agE.xp || 0) / 100)),
    hitte: K.hitte(o) * (1 - (agE.heat || 0) / 100),
    opgepakt: false, straf: 0, boete: 0, aangifte: 0, schade: 0, fiod: 0
  };
  if (gelukt) {
    uit.buit = Math.max(0, K.buit(o, worp()));
    if (k.fiod) uit.fiod = J.J.FIOD_GELUKT;
    return uit;
  }
  // mislukt: het gevolg van de soort (01 §6.1, §7.1, §7.2). De zachte start (de eerste 5 klussen) zit in K.pakkans en K.boete.
  const sterren = R.sterren(o.hitte);
  // vanaf vier sterren is een mislukte klus altijd raak (01 §7.1), behalve op de lage rangen: daar blijft de cel een tik op
  // de vingers, ook als je hitte hoog is (speeltest eenvoud punt 20)
  // de lage rangen (rang ≤ 3) nooit, daarna oplopend tot altijd vanaf rang 8 (K.pakLaag)
  const pakKlus = K.pakkans(o) * (1 + (agR.pakkans || 0));
  const altijd = J.pakkans(pakKlus, sterren);
  const deel = (K.pakLaag(k.rang) - K.G.PAK_LAAG) / (1 - K.G.PAK_LAAG);
  const pak = pakKlus + (altijd - pakKlus) * Math.max(0, Math.min(1, deel));
  if (pak > 0 && worp() < pak) {
    uit.opgepakt = true;
    uit.straf = J.straf(k.cel, sterren);
  }
  const b = K.boete(o);
  if (agR.boete && k.soort === 'fraude') b.bedrag = Math.round(b.bedrag * (1 + agR.boete));
  if (b.bedrag > 0) {
    if (k.aangifte) uit.aangifte = b.bedrag;                    // fraude: aangifte, de boete volgt na 24 uur
    else if (worp() < b.kans) uit.boete = b.bedrag;
  }
  uit.schade = k.gezondheid ? Math.max(0, k.gezondheid + (agR.schade || 0)) : 0;   // geweld: −15 gezondheid (bokser −5 minder)
  uit.fiod = k.fiod || 0;                                      // invloed: FIOD +25
  return uit;
}

// Het vooruitzicht van een klus voor deze speler nu: kans (snel doen, en met het spel van s = 0 tot s = 1), buit, de
// celstraf als je gepakt wordt (in seconden, de echte duur met hitte, recidive, charisma en lidmaatschap) en wat de politie
// hooguit in beslag neemt. De start legt celS en beslagMax vast in het ticket; precies die getallen gelden daarna voor de
// cel, voor "Meegaan" (× CEL_MEEGAAN) en voor een mislukte vlucht (speeltest desktop punt 1 en 2).
// sp = spelerVoor(...) plus hitte, hp, klusNr, kleding, achtergrond; st = bron.laad/bekijk op nu.
function vooruitzicht(k, sp, st, nu) {
  const { o, agE } = basisO(k, sp);
  const kans = x => rond(K.kans(Object.assign({}, o, x)), 1);
  // de bovenkant van elk bereik met de kleding die het meest geeft: wat je nu aan hebt telt pas na 60 s (routes/winkel.js),
  // dus de lijst rekent ook met die outfit, zodat "hoogste buit" nooit overschreden wordt (speeltest eenvoud punt 24)
  const oHoog = Object.assign({}, o, { kledingBuit: Math.max(o.kledingBuit || 0, Math.max(0, Number(sp.kledingBuitMax) || 0)) });
  const top = x => K.buit(Object.assign({}, oHoog, x), 1 - 1e-9);
  const hoogste = Math.max(top({ overslaan: true }), top({ s: 1 }));
  // dezelfde bovenkant zonder de zachte start: wat deze klus na je eerste vijf geeft (Start en het rangmoment)
  const hoogsteGewoon = Math.max(top({ overslaan: true, klusNr: undefined }), top({ s: 1, klusNr: undefined }));
  // de hitte na een mislukte klus met het slechtste spel: daarmee de sterren en de duur (het hoogste wat het kan worden)
  const hNa = Math.min(R.B.HITTE_MAX, st.hitte.w + K.hitte(Object.assign({}, o, { s: 0, gelukt: false })) * (1 - (agE.heat || 0) / 100));
  const sterren = R.sterren(hNa);
  const straf = k.cel ? J.straf(k.cel, sterren) : 0;
  const stNa = Object.assign({}, st, { hitte: { w: hNa, t: nu } });
  // de lage rangen hebben een grens (gedeeld/regels/misdaden.js celKapS): ook een mislukte vlucht (× CEL_MIS) blijft eronder
  const celS = straf > 0 ? Math.round(Math.min(R.celDuurS(stNa, { straf }, nu), M.celKapS(k.rang) / VLUCHT.CEL_MIS)) : 0;
  return {
    // spelVan: de kans bij het zwakste spel dat nog kan lukken (s = NIETS_S); niets doen is 0
    klus: k.id, kansVoor: rond(K.kansVoor(o), 1), kansSnel: kans({ overslaan: true }), spelVan: kans({ s: K.G.NIETS_S }), spelTot: kans({ s: 1 }),
    // het echte bereik van K.buit: Snel in het onderste deel, een spel volgens de score (perfect bovenaan)
    buitSnel: [K.buit(Object.assign({}, o, { overslaan: true }), 0), top({ overslaan: true })],
    buitSpel: [K.buit(Object.assign({}, o, { s: 0 }), 0), top({ s: 1 })], hoogsteBuit: hoogste, hoogsteGewoon,
    celS, celMeegaanS: Math.round(celS * VLUCHT.CEL_MEEGAAN), straf, beslagMax: BESLAG_MAX_BUIT * hoogste, beslagDeel: R.B.BESLAG,
    // wat de politie nu zou nemen als je gepakt wordt: 5% van je contant, hooguit 3 × de hoogste buit
    beslag: Math.min(Math.floor(Math.max(0, sp.zwart || 0) * R.B.BESLAG), BESLAG_MAX_BUIT * hoogste),
    xpSnel: Math.round(K.xp(Object.assign({}, o, { overslaan: true }))), xpSpel: [Math.round(K.xp(Object.assign({}, o, { s: 0 }))), Math.round(K.xp(Object.assign({}, o, { s: 1 })))]
  };
}
// Beslag bij een arrestatie: 5% van je contant, maar hooguit 3 × de hoogste buit van die klus (besluit groepseigenaar 12 dec)
const BESLAG_MAX_BUIT = 3;

// Alles wat vooruitzicht() per klus nodig heeft, voor alle klussen in één keer (GET /api/klus).
async function vooruitzichten(c, id, nu) {
  const t = await tegoed.lees(c, id);
  if (!t) return {};
  const st = await bron.bekijk(c, id, nu);
  const v = await rijen(c, "SELECT soort, sleutel, niveau, punten FROM vaardigheid WHERE account_id = ? AND soort IN ('training', 'vak')", [id]);
  const niveau = x => { const r = v.find(y => y.soort === 'training' && y.sleutel === x); return r ? Number(r.niveau) : 0; };
  const stand = RANG.stand(t.xp);
  const klusNr = await klusNummer(c, id);
  const per = {};
  const kast = {}, agr = {}, kastMax = {};
  for (const k of M.KLUSSEN) {
    if (k.rang > t.rang + 1) continue;
    if (!(k.soort in kast)) {
      kast[k.soort] = (await require('./winkel').kastVoorKlus(c, id, nu, k.soort)).eff;
      // wat je nu aan hebt, ook als het nog geen 60 s aan is (dan telt het bij een klus straks wel)
      const later = (await require('./winkel').kastVoorKlus(c, id, nu + 24 * 3600 * 1000, k.soort)).eff;
      kastMax[k.soort] = Math.max(0, ((later && later.buit) || 0) / 100);
      agr[k.soort] = await require('./uiterlijk').achtergrondVoorKlus(c, id, nu, k.soort);
    }
    const vak = v.find(x => x.soort === 'vak' && x.sleutel === k.id);
    const sp = { rang: t.rang, stap: stand.stap, peetvaderSterren: stand.sterren, sterren: vak ? vakSterren(Number(vak.punten)) : 0,
      training: V.kans(k.soort, niveau), hitte: st.hitte.w, hp: st.hp.w, klusNr, kleding: kast[k.soort] || null, zwart: t.zwart,
      achtergrond: agr[k.soort] && agr[k.soort].actief ? agr[k.soort] : null, kledingBuitMax: kastMax[k.soort] || 0,
      lijn: LID.lijn[LID.tier(st.tier)] };
    per[k.id] = vooruitzicht(k, sp, st, nu);
  }
  return per;
}

// ---------------------------------------------------------------------------------------------------- database

// Wat de regels van deze speler nodig hebben, uit de database (training, vakmanschap) en het vergrendelde tegoed.
async function spelerVoor(c, accountId, k, t) {
  const v = await rijen(c, `SELECT soort, sleutel, niveau, punten FROM vaardigheid WHERE account_id = ?
    AND (soort = 'training' OR (soort = 'vak' AND sleutel = ?))`, [accountId, k.id]);
  const niveau = s => { const r = v.find(x => x.soort === 'training' && x.sleutel === s); return r ? Number(r.niveau) : 0; };
  const vak = v.find(x => x.soort === 'vak');
  const training = V.kans(k.soort, niveau);
  const stand = RANG.stand(t.xp);
  return {
    rang: t.rang, stap: stand.stap, peetvaderSterren: stand.sterren,
    sterren: vak ? vakSterren(Number(vak.punten)) : 0, training
  };
}

// Het hoeveelste klus dit wordt (1 = de eerste): afgeronde kluskaartjes, overslaan inbegrepen.
async function klusNummer(c, accountId) {
  const r = await rijen(c, "SELECT COUNT(*) AS n FROM klus_ticket WHERE account_id = ? AND soort = 'klus' AND status <> 'open'", [accountId]);
  return Number(r[0].n) + 1;
}

// Mislukte klussen op rij (voor de pechbuffer; 2 is genoeg).
async function misOpRij(c, accountId) {
  const r = await rijen(c, `SELECT uitslag FROM klus_ticket WHERE account_id = ? AND soort = 'klus' AND status <> 'open'
    ORDER BY klaar_op DESC, id DESC LIMIT ?`, [accountId, K.G.PECH_NA]);
  let n = 0;
  for (const x of r) { const u = leesJson(x.uitslag); if (u && u.gelukt === false) n++; else break; }
  return n;
}

async function signaal(c, accountId, soort, detail, getallen, nu) {
  await signalen.schrijf(c, { accountId, soort, detail, getallen, nu });
}

async function openTicket(c, accountId) {
  // alleen klustickets: een open huurmoordticket (zelfde tabel) is van routes/huurmoord.js
  const r = await rijen(c, "SELECT * FROM klus_ticket WHERE account_id = ? AND soort = 'klus' AND status = 'open' FOR UPDATE", [accountId]);
  return r[0] || null;
}

// Wat de browser van een uitslag ziet (zonder de startgegevens).
function uitslagVan(rij) {
  const u = leesJson(rij.uitslag) || {};
  delete u._start;
  return u;
}

/*
 * Een open ticket afronden (binnen opdracht.voer, tegoed vergrendeld; st = bron.laad op o.nu).
 *   inv = { s, overslaan, telt: 'gespeeld'|'te_snel'|'te_laat'|'weggelopen'|'overgeslagen'|'opgegeven', duurMs, invoer }
 * Boekt alles en zet het ticket op 'klaar' (of 'verlopen' bij weglopen). Geeft de uitslag.
 */
async function afronden(o, st, rij, inv, worp) {
  const id = o.accountId;
  const k = M.klus(rij.ref);
  if (!k) throw new Error(`ticket ${rij.id} heeft een onbekende klus: ${rij.ref}`);
  const begin = (leesJson(rij.uitslag) || {})._start || {};
  const sp = await spelerVoor(o.c, id, k, o.tegoed);
  Object.assign(sp, {
    hitte: st.hitte.w, hp: st.hp.w, klusNr: begin.klusNr || await klusNummer(o.c, id),
    misOpRij: await misOpRij(o.c, id), uitgerust: !!begin.uitgerust,
    kleding: begin.kast ? begin.kast.eff : null,             // vlucht (vl) en verhoor lezen _start.kast later ook
    achtergrond: begin.achtergrond && begin.achtergrond.actief ? begin.achtergrond : null,
    lijn: LID.lijn[LID.tier(st.tier)]                       // geld per klus × de lijn (besluit 19 dec)
  });
  const r = reken(k, sp, inv, worp);
  const ref = rij.id.slice(-12);

  // buit hoort nooit boven hi × 2,0 te komen (zachte start: het beginnersbereik); gebeurt het toch, dan is de code fout en
  // boeken we niets
  if (r.buit > K.buitMax({ klus: k, klusNr: sp.klusNr, lijn: sp.lijn })) throw new Error(`buit ${r.buit} boven het plafond van ${k.id}`);

  R.hitteErbij(st, r.hitte);
  if (r.buit > 0) { await o.boek('zwart', r.buit, 'klus', { ref, detail: { klus: k.id } }); o.tegoed.zwart += r.buit; }
  // 2% voor de familiekas (routes/familie.js), in dezelfde opdracht; laat geladen om een kring te vermijden
  const fam = r.buit > 0 ? await require('./familie').afdracht(o, r.buit, { ref }) : null;
  if (r.xp > 0) { const x = await o.boek('xp', r.xp, 'klus_xp', { ref, detail: { klus: k.id } }); o.tegoed.xp = x.saldo; o.tegoed.rang = RANG.stand(x.saldo).rang; }

  let cel = null;
  // vluchten kan na een gespeelde of overgeslagen klus, onder vier sterren (01 §7.1 en §7.2); anders meteen de cel
  const sterVoor = R.sterren(sp.hitte);
  const magVluchten = r.opgepakt && sterVoor < J.J.ALTIJD_PAK_STERREN && (inv.telt === 'gespeeld' || inv.telt === 'overgeslagen');
  if (r.opgepakt && !magVluchten) {
    cel = await bron.zetCel(o, st, { straf: r.straf, duurS: begin.celS != null ? begin.celS : undefined, beslagMax: begin.beslagMax, reden: 'klus:' + k.id });
  }
  let boete = 0;
  if (r.boete > 0) {
    boete = Math.min(r.boete, o.tegoed.zwart);
    if (boete > 0) { await o.boek('zwart', -boete, 'boete', { ref, detail: { klus: k.id } }); o.tegoed.zwart -= boete; }
  }
  let aangifte = null;
  if (r.aangifte > 0) {
    const j = await rijen(o.c, 'SELECT aangiftes FROM justitie WHERE account_id = ?', [id]);
    const lijst = (j.length && Array.isArray(leesJson(j[0].aangiftes))) ? leesJson(j[0].aangiftes) : [];
    aangifte = { t: o.nu, tot: o.nu + Math.round(T.duur('aangifte', st.tier) * 1000), bedrag: r.aangifte, klus: k.id };
    lijst.push(aangifte);
    await rijen(o.c, 'UPDATE justitie SET aangiftes = ? WHERE account_id = ?', [JSON.stringify(lijst), id]);
  }
  if (r.fiod) {
    await rijen(o.c, 'UPDATE justitie SET fiod = LEAST(?, GREATEST(0, fiod + ?)) WHERE account_id = ?', [J.J.FIOD_MAX, r.fiod, id]);
  }
  let ziekenhuis = null;
  if (r.schade > 0) ziekenhuis = (await bron.schade(o, st, r.schade)).ziekenhuis;

  // vakmanschap: alleen een gespeelde, gelukte klus telt
  if (r.gelukt && !inv.overslaan) {
    await rijen(o.c, `INSERT INTO vaardigheid (account_id, soort, sleutel, niveau, punten) VALUES (?, 'vak', ?, 0, 1)
      ON DUPLICATE KEY UPDATE punten = punten + 1`, [id, k.id]);
    const p = await rijen(o.c, "SELECT punten FROM vaardigheid WHERE account_id = ? AND soort = 'vak' AND sleutel = ?", [id, k.id]);
    await rijen(o.c, "UPDATE vaardigheid SET niveau = ? WHERE account_id = ? AND soort = 'vak' AND sleutel = ?",
      [vakSterren(Number(p[0].punten)), id, k.id]);
  }

  const wachtTot = await wacht.zetTimer(o.c, id, 'klus:' + k.id, 'klusWacht', st.tier, o.nu, { klus: k });
  await bron.bewaar(o.c, id, st, o.nu);

  const s = inv.overslaan ? null : K.score(inv.s);
  const uitslag = {
    ticket: rij.id, klus: k.id, telt: inv.telt, overslaan: !!inv.overslaan, s, oordeel: s == null ? null : K.oordeel(s),
    kans: rond(r.kans, 1), gelukt: r.gelukt, buit: r.buit, xp: r.xp, hitte: rond(r.hitte, 2),
    opgepakt: r.opgepakt, cel: cel ? { tot: cel.celTot, duurS: Math.round(cel.duurS), beslag: cel.beslag } : null,
    boete, aangifte: aangifte ? { bedrag: aangifte.bedrag, tot: aangifte.tot } : null,
    gezondheid: -r.schade, ziekenhuis: ziekenhuis ? ziekenhuis.tot : null, fiod: r.fiod,
    uitgerust: sp.uitgerust, pech: K.pech(sp.misOpRij) > 0, nieuw: K.zacht(sp.klusNr).geenStraf, klusNr: sp.klusNr,
    wachtTot, familie: fam && fam.afdracht > 0 ? { afdracht: fam.afdracht } : null,
    // het voordeel van het lid op het geld (banner: "VIP +20%"); gratis 1
    lijn: sp.lijn, lid: LID.tier(st.tier)
  };
  const invoer = inv.invoer == null ? null : zlib.gzipSync(Buffer.from(JSON.stringify(inv.invoer)));
  await rijen(o.c, `UPDATE klus_ticket SET status = ?, s = ?, duur_ms = ?, invoer = ?, uitslag = ?, klaar_op = ?
    WHERE id = ?`, [inv.telt === 'weggelopen' ? 'verlopen' : 'klaar', s, inv.duurMs == null ? null : Math.max(0, Math.min(4294967295, Math.round(inv.duurMs))),
    invoer, JSON.stringify(Object.assign({ _start: begin }, uitslag)), new Date(o.nu), rij.id]);
  // het klusticket is dicht (u_open laat nu een nieuw ticket toe): het vluchtticket
  if (magVluchten) uitslag.vlucht = await maakVlucht(o, rij, k, r, sterVoor, begin);
  // extra XP als er een boost aanstond (routes/doelen.js); werkt op afgeronde tickets, dus na het bijwerken hierboven
  const boost = await require('./doelen').boostVerreken(o);
  if (boost > 0) uitslag.boostXp = boost;
  // wat je echt kreeg: de XP van de klus plus de extra XP van een boost, met de opslag apart (speeltest desktop punt 3)
  // (afspraak met A2-1): xp = alles wat erbij kwam, xpExtra = het deel extra XP, xpKlus = de XP van de klus zelf
  uitslag.xpKlus = r.xp;
  uitslag.xpExtra = Math.max(0, boost || 0);
  uitslag.xp = r.xp + uitslag.xpExtra;
  await rijen(o.c, "UPDATE klus_ticket SET uitslag = JSON_SET(uitslag, '$.xp', ?, '$.xpKlus', ?, '$.xpExtra', ?) WHERE id = ?",
    [uitslag.xp, uitslag.xpKlus, uitslag.xpExtra, rij.id]);
  return uitslag;
}

// Een open ticket afronden als weggelopen (tabblad dicht, of een nieuwe start). Voor taken/tickets-af.js.
async function rondWeg(o, ticketId, worp = veiligeWorp) {
  const r = await rijen(o.c, 'SELECT * FROM klus_ticket WHERE id = ? AND account_id = ? FOR UPDATE', [ticketId, o.accountId]);
  if (!r.length || r[0].status !== 'open' || r[0].soort !== 'klus') return null;
  const st = await bron.laad(o.c, o.accountId, o.nu);
  const u = await afronden(o, st, r[0], { s: GRENS.KLUS_WEGLOPEN_S, niets: true, telt: 'weggelopen', duurMs: o.nu - ms(r[0].start_op) }, worp);
  return u;
}

// ---------------------------------------------------------------------------------------------------- vluchten

const VLUCHT = Object.freeze({
  BASIS: 45, PER_NIVEAU: 0.6, PER_STER: 6, S_PUNTEN: 30, S_MIDDEN: 0.5, OVERSLAAN_S: 0.3, SPEL_TOP: 88,
  KANS_MIN: K.G.KANS_MIN, KANS_MAX: K.G.KANS_MAX,
  CEL_MIS: 1.25, CEL_MEEGAAN: 0.8, CEL_MAX_MIN: 60, SCHADE: 10, HITTE_GELUKT: 5,
  SPELLEN: Object.freeze({ rennen: 'behendigheid', plankgas: 'rijden' }), MAX_AUTOS: 12
});
const VLUCHT_LOGICA = { rennen: L_RENNEN, plankgas: L_PLANKGAS };

async function vluchtNiveaus(c, id) {
  const v = await rijen(c, "SELECT sleutel, niveau FROM vaardigheid WHERE account_id = ? AND soort = 'training' AND sleutel IN ('behendigheid', 'rijden')", [id]);
  const n = s => Number((v.find(x => x.sleutel === s) || {}).niveau || 0);
  return { behendigheid: n('behendigheid'), rijden: n('rijden') };
}
// kansVoor van een vlucht (zonder score); b = _start van het vluchtticket, auto = {bonus} of null
function vluchtKansVoor(b, spel, niv, auto) {
  return VLUCHT.BASIS + VLUCHT.PER_NIVEAU * (niv[VLUCHT.SPELLEN[spel]] || 0) + (spel === 'plankgas' && auto ? auto.bonus : 0)
    + (b.vl || 0) - VLUCHT.PER_STER * (b.sterren || 0);
}
// Je spel beslist ook bij een vlucht (speeltest eenvoud punt 22: 5 van 5 raak en toch gepakt, bij 48%): zoals bij een klus
// (K.kansNa) gaat de kans van kansVoor bij s = 0,3 (Snel) naar SPEL_TOP bij s = 0,85; daaronder lager, niets doen is de bodem.
const vluchtKans = (kv, s) => {
  s = K.score(s);
  const top = Math.max(VLUCHT.SPEL_TOP, kv);
  const x = s < K.G.NIETS_S ? VLUCHT.KANS_MIN : kv + (top - kv) * (s - K.G.S_GELIJK) / (K.G.S_TOP - K.G.S_GELIJK);
  return Math.min(top, VLUCHT.KANS_MAX, Math.max(VLUCHT.KANS_MIN, x));
};

// Een vluchtticket na een mislukte klus (binnen afronden). Geeft wat de browser nodig heeft om te kiezen.
async function maakVlucht(o, rij, k, r, sterren, begin) {
  const id = o.accountId;
  const autos = (await rijen(o.c, "SELECT id, ref FROM bezit WHERE account_id = ? AND soort = 'auto'", [id]))
    .map(a => ({ id: Number(a.id), klasse: a.ref, bonus: (AUTOS.klasse(a.ref) || {}).vlucht || 0 }))
    .sort((a, b) => b.bonus - a.bonus || a.id - b.id).slice(0, VLUCHT.MAX_AUTOS);
  const kleding = begin.kast && begin.kast.eff ? Number(begin.kast.eff.vl) || 0 : 0;
  const ag = begin.achtergrond && begin.achtergrond.actief && begin.achtergrond.eff ? Number(begin.achtergrond.eff.vl) || 0 : 0;
  // de cel die bij deze vlucht hoort, één keer berekend: gepakt (de cel van de klus), meegaan (× 0,8) en een mislukte vlucht
  // (× 1,25, de straf hooguit 60 minuten). Precies deze getallen staan op de knoppen en gelden daarna.
  const celS = begin.celS != null ? begin.celS : Math.round(R.celDuurS(await bron.laad(o.c, id, o.nu), { straf: r.straf }, o.nu));
  const cel = { gepaktS: celS, meegaanS: Math.round(celS * VLUCHT.CEL_MEEGAAN),
    misS: Math.round(celS * Math.min(VLUCHT.CEL_MIS, r.straf > 0 ? VLUCHT.CEL_MAX_MIN / r.straf : VLUCHT.CEL_MIS)) };
  const b = { klusTicket: rij.id, klus: k.id, straf: r.straf, sterren, vl: kleding + ag, autos, klusNr: begin.klusNr || null,
    cel, beslagMax: begin.beslagMax != null ? begin.beslagMax : null };
  const vt = maakUlid(o.nu), vz = crypto.randomInt(0, 2 ** 32);
  await rijen(o.c, `INSERT INTO klus_ticket (id, account_id, soort, ref, bron, spel, motor, zaad, start_op, status, uitslag)
    VALUES (?, ?, 'vlucht', ?, 'klik', NULL, 1, ?, ?, 'open', ?)`, [vt, id, k.id, vz, new Date(o.nu), JSON.stringify({ _start: b })]);
  return vluchtBeeld(vt, b, await vluchtNiveaus(o.c, id), o.nu);
}
function vluchtBeeld(ticket, b, niv, start) {
  // de kans met het spel ligt tussen s = 0 en s = 1; overslaan telt als s 0,3. De uitslag geeft kansVoor en kans uit
  // dezelfde vluchtKans(), dus de knop kan de band tonen en de uitslag valt er altijd in (speeltest desktop punt 10)
  // min: het zwakste spel dat nog telt (s = NIETS_S), zoals spelVan bij een klus; niets doen is de bodem
  const band = kv => ({ kansVoor: Math.round(kv), min: rond(vluchtKans(kv, K.G.NIETS_S), 1), max: rond(vluchtKans(kv, 1), 1), overslaan: rond(vluchtKans(kv, VLUCHT.OVERSLAAN_S), 1) });
  const kvR = vluchtKansVoor(b, 'rennen', niv, null);
  const kansSpel = { rennen: rond(kvR, 1) };
  const kansBand = { rennen: band(vluchtKansVoor(b, 'rennen', niv, null)),
    plankgas: b.autos.map(a => Object.assign({ auto: a.id }, band(vluchtKansVoor(b, 'plankgas', niv, a)))) };
  for (const a of b.autos) kansSpel['plankgas:' + a.id] = rond(vluchtKansVoor(b, 'plankgas', niv, a), 1);
  return {
    ticket, autos: b.autos, straf: b.straf, verloopt: start + GRENS.KLUS_OPEN_MAX_MS, cel: b.cel || null,
    // kansGewoon = de kans bij een gewoon gespeeld spel (s 0,5), per spel in kansSpel; de uitslag noemt kansVoor en de kans na
    // je spel. kans (zoals A2-1 hem leest) en kansBand zijn de band van s 0 tot s 1 per spel. Eerst stond `kans` twee keer in het
    // object (getal en band; in JSON won de band).
    kansGewoon: rond(kvR, 1), kansSpel, celMeegaanS: b.cel ? b.cel.meegaanS : null, celMisS: b.cel ? b.cel.misS : null,
    kans: kansBand, kansBand,
    kansVoor: { rennen: Math.round(vluchtKansVoor(b, 'rennen', niv, null)),
      plankgas: b.autos.map(a => ({ auto: a.id, kansVoor: Math.round(vluchtKansVoor(b, 'plankgas', niv, a)) })) }
  };
}

// De invoer van een vluchtspel naspelen met het zaad (zoals carjacken in routes/autos.js): ruimste venster, een tik zonder
// plek telt als de goede beweging (ruim). Geeft {treffers, fouten, precies, duurMs, klaar, laatsteT} of null bij rommel.
const VLUCHT_STAP = 1000 / 120, VLUCHT_MAX_INVOER = 300;
function vluchtNaspelen(spel, st, zaad, invoer, opties) {
  const L = VLUCHT_LOGICA[spel];
  if (!L) return null;
  // de opname met v (regels van MG.drukRegel, 8 velden): naspelen op de stap waarin de browser de druk aan de logica gaf,
  // met lib/naspelen.js (zoals de andere spellen; A2-9 deel 4). opties = de stand-opties van het ticket (start.mg), met
  // eventueel `kalibratie` (u.voorServer.kalibratie).
  if (Array.isArray(invoer) && invoer.length && invoer.every(r => Array.isArray(r) && r.length === 8)) {
    const o = Object.assign({}, opties || {});
    const kalibratie = o.kalibratie || null;
    delete o.kalibratie;
    const n = NASPEL.beoordeel({ tabel: spel, logica: spel, opties: Object.assign(o, { mg: spel }), zaad, drukken: invoer,
      kalibratie, claim: null, duurServerMs: 15 * 60 * 1000 });
    if (!n.u) return null;
    return { treffers: n.u.treffers, fouten: n.u.fouten, precies: n.u.precies, duurMs: n.u.duur_ms, klaar: n.ok,
      laatsteT: Math.max(0, ...invoer.map(r => r[1])) };
  }
  if (invoer == null) invoer = [];
  if (!Array.isArray(invoer) || invoer.length > VLUCHT_MAX_INVOER) return null;
  const acties = Object.keys(L.ACTIES);
  const evs = [];
  for (let i = 0; i < invoer.length; i++) {
    const x = invoer[i];
    if (!Array.isArray(x) || x.length < 2 || x.length > 3) return null;
    const [actie, t] = x;
    if (!acties.includes(actie) || typeof t !== 'number' || !isFinite(t) || t < 0 || t > GRENS.KLUS_OPEN_MAX_MS) return null;
    evs.push({ id: i + 1, actie, t, waarde: null, los: false });
  }
  evs.sort((a, b) => a.t - b.t || a.id - b.id);
  const bronR = st.reactie && st.reactie.tik >= st.reactie.toets ? 'tik' : 'toets';
  let t = 0, eind = null, eindT = null;
  const ctx = {
    get t() { return t; }, st, opties: {}, zaad: zaad >>> 0, rng: MG.rng(zaad >>> 0), telefoon: false, persoon: null,
    venster: () => null, einde(u) { if (!eind) { eind = Object.assign({}, u); eindT = t; } },
    melding() {}, geluid() {}, laag() { return null; }
  };
  const spelL = L.maak(ctx);
  let i = 0;
  while (!eind && t < 120000) {
    t += VLUCHT_STAP;
    while (i < evs.length && evs[i].t <= t + 1e-9 && !eind) {
      const ev = evs[i++];
      // rennen: een tik op de knoppen ging zonder plek mee; tel hem als de beweging die nodig is
      if (ev.actie === 'knop') ev.actie = spelL.staat().nodig;
      ev.bron = bronR;
      ev.geleden = Math.max(0, t - ev.t);
      spelL.invoer(ev);
    }
    if (!eind) spelL.stap(VLUCHT_STAP);
  }
  const laatsteT = evs.length ? evs[evs.length - 1].t : 0;
  if (!eind) return { treffers: 0, fouten: 0, precies: 0, duurMs: Math.round(t), klaar: false, laatsteT };
  return { treffers: eind.treffers | 0, fouten: eind.fouten | 0, precies: eind.precies | 0, duurMs: Math.round(eindT), klaar: true, laatsteT };
}

/*
 * Een open vluchtticket afronden (binnen opdracht.voer). inv = { s (null = overslaan), telt, meegaan, duurMs, invoer }.
 * Geeft de uitslag {ticket, klus, spel, telt, s, kansVoor, kans, ontsnapt, meegegaan, cel, gezondheid, hitte, ziekenhuis}.
 */
async function vluchtAf(o, rij, inv, worp) {
  const id = o.accountId;
  const b = (leesJson(rij.uitslag) || {})._start || {};
  const st = await bron.laad(o.c, id, o.nu);
  const spel = rij.spel === 'plankgas' ? 'plankgas' : 'rennen';
  const auto = spel === 'plankgas' ? b.auto || null : null;
  const niv = await vluchtNiveaus(o.c, id);
  const kansVoor = vluchtKansVoor(b, spel, niv, auto);
  const s = inv.s == null ? VLUCHT.OVERSLAAN_S : K.score(inv.s);
  const u = { ticket: rij.id, klus: rij.ref, spel: inv.meegaan ? null : spel, telt: inv.telt, s: inv.meegaan ? null : s,
    kansVoor: rond(kansVoor, 1), kans: null, ontsnapt: false, meegegaan: !!inv.meegaan, cel: null, gezondheid: 0, hitte: 0, ziekenhuis: null };
  let cel = null;
  if (inv.meegaan) {
    // meegaan is geen vlucht: de reden is die van de klus (speeltest desktop punt 1, afspraak met A2-1)
    cel = await bron.zetCel(o, st, { straf: b.straf * VLUCHT.CEL_MEEGAAN, duurS: b.cel ? b.cel.meegaanS : undefined, beslagMax: b.beslagMax,
      reden: 'klus:' + rij.ref });                                   // de cel van de klus, korter (A2-1: niet 'vlucht:')
  } else {
    const kans = vluchtKans(kansVoor, s);
    u.kans = rond(kans, 1);
    if (worp() * 100 < kans) {
      u.ontsnapt = true;
      u.hitte = VLUCHT.HITTE_GELUKT;
      R.hitteErbij(st, VLUCHT.HITTE_GELUKT);
    } else {
      cel = await bron.zetCel(o, st, { straf: Math.min(VLUCHT.CEL_MAX_MIN, b.straf * VLUCHT.CEL_MIS), duurS: b.cel ? b.cel.misS : undefined,
        beslagMax: b.beslagMax, reden: 'vlucht:' + rij.ref });
      u.gezondheid = -VLUCHT.SCHADE;
      const z = await bron.schade(o, st, VLUCHT.SCHADE);
      u.ziekenhuis = z && z.ziekenhuis ? z.ziekenhuis.tot : null;
    }
  }
  if (cel) u.cel = { tot: cel.celTot, duurS: Math.round(cel.duurS), beslag: cel.beslag };
  await bron.bewaar(o.c, id, st, o.nu);
  const invoer = inv.invoer == null ? null : zlib.gzipSync(Buffer.from(JSON.stringify(inv.invoer)));
  await rijen(o.c, 'UPDATE klus_ticket SET status = ?, s = ?, duur_ms = ?, invoer = ?, uitslag = ?, klaar_op = ? WHERE id = ?',
    [inv.telt === 'weggelopen' ? 'verlopen' : 'klaar', u.s, inv.duurMs == null ? null : Math.max(0, Math.min(4294967295, Math.round(inv.duurMs))),
      invoer, JSON.stringify(Object.assign({ _start: b }, u)), new Date(o.nu), rij.id]);
  return u;
}

// Een open vluchtticket afronden als weggelopen: de overslaan-uitkomst. Voor taken/tickets-af.js en GET /api/klus.
async function vluchtRondWeg(o, ticketId, worp = veiligeWorp) {
  const r = await rijen(o.c, 'SELECT * FROM klus_ticket WHERE id = ? AND account_id = ? FOR UPDATE', [ticketId, o.accountId]);
  if (!r.length || r[0].status !== 'open' || r[0].soort !== 'vlucht') return null;
  return vluchtAf(o, r[0], { s: null, telt: 'weggelopen', duurMs: o.nu - ms(r[0].start_op) }, typeof worp === 'function' ? worp : veiligeWorp);
}

async function vluchtTicket(o, body) {
  if (typeof body.ticket !== 'string' || !TICKET.test(body.ticket)) throw new SpelFout(400, 'ongeldig', 'Dit kaartje ken ik niet.');
  const r = await rijen(o.c, 'SELECT * FROM klus_ticket WHERE id = ? AND account_id = ? FOR UPDATE', [body.ticket, o.accountId]);
  if (!r.length || r[0].soort !== 'vlucht') throw new SpelFout(404, 'geen_ticket', 'Dit kaartje ken ik niet.');
  return r[0];
}
function vluchtDicht(rij) {
  const u = leesJson(rij.uitslag) || {};
  delete u._start;
  return u;
}

async function vluchtStart(o, body) {
  const rij = await vluchtTicket(o, body);
  const b = (leesJson(rij.uitslag) || {})._start || {};
  const st = await bron.bekijk(o.c, o.accountId, o.nu);
  if (rij.status !== 'open') return Object.assign({ uitslag: vluchtDicht(rij), al: true }, await beeldVan(o, st));
  if (!VLUCHT.SPELLEN[body.spel]) throw new SpelFout(400, 'ongeldig', 'Kies rennen of plankgas.');
  if (rij.spel) {
    // al gekozen (dubbel verstuurd of verversen): de bewaarde start
    const mgSt = MG.stand(rij.spel, b.mg);
    return Object.assign({ ticket: rij.id, zaad: Number(rij.zaad), nu: o.nu, spel: rij.spel, mg: b.mg, minDuurMs: mgSt.minDuurMs, rondes: mgSt.rondes,
      auto: b.auto || null, al: true }, await beeldVan(o, st));
  }
  let auto = null;
  if (body.spel === 'plankgas') {
    auto = (b.autos || []).find(a => a.id === body.auto) || null;
    if (!auto) throw new SpelFout(400, 'geen_auto', 'Met welke auto? Kies een auto uit je garage.');
  } else if (body.auto !== undefined) throw new SpelFout(400, 'ongeldig', 'Te voet heb je geen auto nodig.');
  const rang = o.tegoed.rang;
  const mg = { rangKlus: rang, rang, klusNr: b.klusNr || await klusNummer(o.c, o.accountId), ruim: body.ruim === true };
  const mgSt = MG.stand(body.spel, mg);
  const nieuw = Object.assign({}, b, { mg, auto });
  await rijen(o.c, 'UPDATE klus_ticket SET spel = ?, start_op = ?, uitslag = ? WHERE id = ?',
    [body.spel, new Date(o.nu), JSON.stringify({ _start: nieuw }), rij.id]);
  const niv = await vluchtNiveaus(o.c, o.accountId);
  return Object.assign({ ticket: rij.id, zaad: Number(rij.zaad), nu: o.nu, spel: body.spel, mg, minDuurMs: mgSt.minDuurMs, rondes: mgSt.rondes,
    auto, kansVoor: Math.round(vluchtKansVoor(nieuw, body.spel, niv, auto)) }, await beeldVan(o, st));
}

async function vluchtEinde(o, body, worp) {
  const id = o.accountId;
  const rij = await vluchtTicket(o, body);
  if (rij.status !== 'open') return Object.assign({ uitslag: vluchtDicht(rij), al: true }, await beeldVan(o, await bron.bekijk(o.c, id, o.nu)));
  if (!rij.spel) throw new SpelFout(409, 'geen_spel', 'Kies eerst rennen of plankgas.');
  const b = (leesJson(rij.uitslag) || {})._start || {};
  const mgSt = MG.stand(rij.spel, b.mg);
  const duur = o.nu - ms(rij.start_op);
  let inv, fout = null;
  if (duur > GRENS.KLUS_OPEN_MAX_MS) {
    inv = { s: null, telt: 'te_laat' };
    fout = { status: 422, code: 'te_laat', fout: 'Je was te lang weg. Het telt als overgeslagen.' };
  } else if (duur < GRENS.KLUS_EINDE_MIN_DEEL * mgSt.minDuurMs) {
    inv = { s: null, telt: 'te_snel' };
    fout = { status: 422, code: 'te_snel', fout: 'Dit ging sneller dan kan. Het telt als overgeslagen.' };
    if (duur < GRENS.KLUS_TEMPO_DEEL * mgSt.minDuurMs) {
      await signaal(o.c, id, 'tempo', `vlucht ${rij.spel}: ${duur} ms, minDuur ${mgSt.minDuurMs} ms`,
        { spel: rij.spel, duurMs: duur, minDuurMs: mgSt.minDuurMs, ticket: rij.id }, o.nu);
    }
  } else if (NASPEL.drukkenUit(body).drukken != null) {
    // de opname met v (mg-lus.js): naspelen zoals de andere spellen, op de stap waarin de browser de druk aan de logica gaf
    // (A2-9 deel 4; zo valt het oordeel op de server waar het in de browser viel)
    const n = await NASPEL.einde({ c: o.c, accountId: id, nu: o.nu, tabel: rij.spel, logica: rij.spel, mg: b.mg || {},
      zaad: Number(rij.zaad), body, duurServerMs: duur, wat: 'vlucht ' + rij.spel });
    inv = n.inv.telt === 'gespeeld' ? n.inv : { s: null, telt: 'klopt_niet' };
    fout = n.fout ? Object.assign({}, n.fout, { fout: 'Deze uitslag past niet bij wat je speelde. Het telt als overgeslagen.' }) : null;
  } else {
    // een oudere browser zonder opname met v: het oude naspelen op `invoer`
    const u = { treffers: body.treffers, missers: body.missers, fouten: body.fouten || 0, precies: body.precies || 0, duur_ms: body.duur_ms, s: body.s };
    const c = MG.controleer(rij.spel, u, mgSt);
    const n = c.ok ? vluchtNaspelen(rij.spel, mgSt, Number(rij.zaad), body.invoer) : null;
    let reden = c.ok ? null : c.reden;
    if (!reden && !n) reden = 'invoer';
    if (!reden && (u.treffers > n.treffers || (u.precies || 0) > n.precies || (u.fouten || 0) < n.fouten)) reden = 'naspelen';
    if (!reden && n.laatsteT > duur + 1000) reden = 'klok';
    if (reden) {
      inv = { s: null, telt: 'klopt_niet' };
      fout = { status: 422, code: 'uitslag_klopt_niet', fout: 'Deze uitslag klopt niet. Het telt als overgeslagen.', reden };
      await signaal(o.c, id, 'score', `vlucht ${rij.spel}: ${reden}`, { spel: rij.spel, ticket: rij.id, reden }, o.nu);
    } else {
      inv = { s: MG.score(rij.spel, Object.assign({}, u, { duur_ms: Math.max(n.duurMs, mgSt.minDuurMs) }), mgSt), telt: 'gespeeld' };
    }
  }
  inv.duurMs = duur;
  inv.invoer = body.invoer === undefined ? null : body.invoer;
  const uitslag = await vluchtAf(o, rij, inv, worp);
  return Object.assign(fout || {}, { uitslag }, await beeldVan(o, await bron.bekijk(o.c, id, o.nu)));
}

async function vluchtStop(o, body, worp) {
  if (!['overslaan', 'opgeven', 'meegaan'].includes(body.keuze)) throw new SpelFout(400, 'ongeldig', 'Kies overslaan of meegaan.');
  const rij = await vluchtTicket(o, body);
  const id = o.accountId;
  if (rij.status !== 'open') return Object.assign({ uitslag: vluchtDicht(rij), al: true }, await beeldVan(o, await bron.bekijk(o.c, id, o.nu)));
  const inv = body.keuze === 'meegaan' ? { meegaan: true, telt: 'meegegaan' } : { s: null, telt: body.keuze === 'opgeven' ? 'opgegeven' : 'overgeslagen' };
  inv.duurMs = o.nu - ms(rij.start_op);
  const uitslag = await vluchtAf(o, rij, inv, worp);
  return Object.assign({ uitslag }, await beeldVan(o, await bron.bekijk(o.c, id, o.nu)));
}

// Wat de browser bij elke stap terugkrijgt.
async function beeldVan(o, st) {
  return { tegoed: tegoed.voorBrowser(o.tegoed), bronnen: R.beeld(st, o.nu) };
}

// De minigame-instelling van een ticket (zelfde invoer = zelfde stand bij start en einde).
function mgStand(k, mg) { return MG.stand(k.spel, mg); }

/*
 * Start (of overslaan, dat start en einde in één is). Geeft het antwoord; gooit SpelFout bij een weigering.
 */
async function start(o, body, worp, overslaan) {
  const id = o.accountId;
  const k = M.klus(body.klus);
  if (!k) throw new SpelFout(404, 'onbekende_klus', 'Deze klus bestaat niet.');
  const bronSoort = body.bron === undefined ? 'klik' : body.bron;
  if (bronSoort !== 'klik' && bronSoort !== 'stad') throw new SpelFout(400, 'ongeldig', 'Onbekende plek voor deze klus.');

  // hooguit 1 start per 2 s (ook overslaan)
  const laatst = await rijen(o.c, "SELECT MAX(start_op) AS t FROM klus_ticket WHERE account_id = ? AND soort = 'klus'", [id]);
  const t0 = ms(laatst[0].t);
  if (t0 != null && o.nu - t0 < GRENS.KLUS_START_MS) {
    throw new SpelFout(429, 'te_snel', 'Rustig aan. Even wachten.', { tot: t0 + GRENS.KLUS_START_MS });
  }

  const st = await bron.laad(o.c, id, o.nu);
  // een ticket dat nog open staat: weggelopen
  let afgerond = null;
  const oud = await openTicket(o.c, id);
  if (!oud) {
    // een open ticket van een andere soort (huurmoord, ...) blokkeert een nieuwe start (u_open geldt voor de hele tabel)
    const ander = await rijen(o.c, "SELECT soort FROM klus_ticket WHERE account_id = ? AND status = 'open' LIMIT 1", [id]);
    if (ander.length) throw new SpelFout(409, 'ander_ticket', 'Rond eerst af waar je mee bezig bent.', { soort: ander[0].soort });
    // een open carjackpoging (routes/autos.js, eigen tabel) houdt een klusstart ook tegen
    const TIJD = require('../../gedeeld/tijd');
    const a = await rijen(o.c, `SELECT id FROM auto_poging WHERE account_id = ? AND dag IN (?, ?) AND JSON_VALUE(uitslag, '$.status') = 'open' LIMIT 1`,
      [id, TIJD.dag(o.nu), TIJD.dag(o.nu - 24 * 3600 * 1000)]);
    if (a.length) throw new SpelFout(409, 'ander_ticket', 'Rond eerst af waar je mee bezig bent.', { soort: 'auto' });
  }
  if (oud) {
    afgerond = await afronden(o, st, oud, { s: GRENS.KLUS_WEGLOPEN_S, niets: true, telt: 'weggelopen', duurMs: o.nu - ms(oud.start_op) }, worp);
  }

  try {
    await wacht.eisKlus(o.c, id, st, k.id, o.nu);
    // inleg (smokkel) of steekpenning (invloed): altijd vooraf, zwart. Eerst kijken, dan pas iets veranderen.
    const vooraf = k.inleg + k.steekpenning;
    if (vooraf > o.tegoed.zwart) {
      throw new SpelFout(409, 'te_weinig', 'Daar heb je niet genoeg geld voor.', { munt: 'zwart', saldo: o.tegoed.zwart, nodig: vooraf });
    }
    const n = R.neemEnergie(st, k.en);
    if (!n.ok) throw new SpelFout(409, 'energie', 'Je hebt te weinig energie.', { nodig: k.en });
    if (k.inleg > 0) { await o.boek('zwart', -k.inleg, 'klus_inleg', { detail: { klus: k.id } }); o.tegoed.zwart -= k.inleg; }
    if (k.steekpenning > 0) { await o.boek('zwart', -k.steekpenning, 'steekpenning', { detail: { klus: k.id } }); o.tegoed.zwart -= k.steekpenning; }

    const sp = await spelerVoor(o.c, id, k, o.tegoed);
    // de kast bij de start (routes/winkel.js): een outfit die korter dan 60 s aan is, telt niet; vastgelegd in het ticket
    const kast = await require('./winkel').kastVoorKlus(o.c, id, o.nu, k.soort);
    const agrond = await require('./uiterlijk').achtergrondVoorKlus(o.c, id, o.nu, k.soort);
    const klusNr = await klusNummer(o.c, id);
    const mg = { rangKlus: k.rang, rang: sp.rang, sterren: sp.sterren, klusNr, ruim: body.ruim === true };
    // het vooruitzicht met de kast en achtergrond van nu; celS en beslagMax gelden vanaf hier voor deze klus
    const vz = vooruitzicht(k, Object.assign({}, sp, { hitte: st.hitte.w, hp: st.hp.w, klusNr, uitgerust: n.uitgerust,
      kleding: kast.eff || null, achtergrond: agrond.actief ? agrond : null, zwart: o.tegoed.zwart }), st, o.nu);
    const ticket = maakUlid(o.nu);
    const zaad = crypto.randomInt(0, 2 ** 32);
    const begin = { klusNr, uitgerust: n.uitgerust, mg, en: k.en, celS: vz.celS, beslagMax: vz.beslagMax,
      kast: { eff: kast.eff, uit: kast.uit || null, past: kast.past || 0, telt: !!kast.telt },
      achtergrond: { id: agrond.id, actief: agrond.actief, eff: agrond.eff, regels: agrond.regels } };
    await rijen(o.c, `INSERT INTO klus_ticket (id, account_id, soort, ref, bron, spel, motor, zaad, start_op, status, uitslag)
      VALUES (?, ?, 'klus', ?, ?, ?, 1, ?, ?, 'open', ?)`,
    [ticket, id, k.id, bronSoort, overslaan ? null : k.spel, zaad, new Date(o.nu), JSON.stringify({ _start: begin })]);

    if (overslaan) {
      const rij = (await rijen(o.c, 'SELECT * FROM klus_ticket WHERE id = ? FOR UPDATE', [ticket]))[0];
      const uitslag = await afronden(o, st, rij, { overslaan: true, telt: 'overgeslagen', duurMs: 0 }, worp);
      return Object.assign({ uitslag, afgerond, wacht_tot: uitslag.wachtTot }, await beeldVan(o, st));
    }
    await bron.bewaar(o.c, id, st, o.nu);
    const mgSt = mgStand(k, mg);
    return Object.assign({
      ticket, zaad, nu: o.nu, klus: k.id, spel: k.spel, mg, minDuurMs: mgSt.minDuurMs, rondes: mgSt.rondes, afgerond, vooruitzicht: vz
    }, await beeldVan(o, st));
  } catch (e) {
    // het oude ticket is al afgerond; dat moet blijven staan, ook als deze start niet doorgaat
    if (afgerond && e instanceof SpelFout) {
      await bron.bewaar(o.c, id, st, o.nu);
      return Object.assign({ status: e.status, fout: e.tekst, code: e.code, afgerond }, e.extra, await beeldVan(o, st));
    }
    throw e;
  }
}

const TICKET = /^[0-9A-HJKMNP-TV-Z]{26}$/;

async function einde(o, body, worp) {
  const id = o.accountId;
  if (typeof body.ticket !== 'string' || !TICKET.test(body.ticket)) throw new SpelFout(400, 'ongeldig', 'Dit kaartje ken ik niet.');
  const r = await rijen(o.c, 'SELECT * FROM klus_ticket WHERE id = ? AND account_id = ? FOR UPDATE', [body.ticket, id]);
  if (!r.length || r[0].soort !== 'klus') throw new SpelFout(404, 'geen_ticket', 'Dit kaartje ken ik niet.');
  const rij = r[0];
  const st = await bron.laad(o.c, id, o.nu);
  if (rij.status !== 'open') {
    // al afgerond (dubbel verstuurd, weggelopen of door de taak): de bewaarde uitslag, niets nieuws
    const u = uitslagVan(rij);
    return Object.assign({ uitslag: u, al: true, wacht_tot: u.wachtTot || null }, await beeldVan(o, st));
  }
  const k = M.klus(rij.ref);
  const begin = (leesJson(rij.uitslag) || {})._start || {};
  const mgSt = mgStand(k, begin.mg || { rangKlus: k.rang });
  const duur = o.nu - ms(rij.start_op);
  const invoer = body.invoer === undefined ? null : body.invoer;

  let inv, fout = null;
  if (duur > GRENS.KLUS_OPEN_MAX_MS) {
    inv = { s: GRENS.KLUS_WEGLOPEN_S, niets: true, telt: 'te_laat' };
    fout = { status: 422, code: 'te_laat', fout: 'Je was te lang weg. De klus is mislukt.' };
  } else if (duur < GRENS.KLUS_EINDE_MIN_DEEL * mgSt.minDuurMs) {
    inv = { s: GRENS.KLUS_WEGLOPEN_S, telt: 'te_snel' };
    fout = { status: 422, code: 'te_snel', fout: 'Dit ging sneller dan kan. Het telt als slordig gespeeld.' };
    if (duur < GRENS.KLUS_TEMPO_DEEL * mgSt.minDuurMs) {
      await signaal(o.c, id, 'tempo', `klus ${k.id}: ${duur} ms, minDuur ${mgSt.minDuurMs} ms`,
        { klus: k.id, spel: k.spel, duurMs: duur, minDuurMs: mgSt.minDuurMs, ticket: rij.id }, o.nu);
    }
  } else {
    // de server speelt de opname na met het zaad van het ticket en bepaalt zelf de score (server/lib/naspelen.js)
    const n = await NASPEL.einde({ c: o.c, accountId: id, nu: o.nu, tabel: k.spel, logica: k.spel, mg: begin.mg || { rangKlus: k.rang },
      zaad: Number(rij.zaad), body, duurServerMs: duur, wat: 'klus ' + k.id });
    inv = n.inv;
    fout = n.fout;
  }
  inv.duurMs = duur;
  inv.invoer = invoer;
  const uitslag = await afronden(o, st, rij, inv, worp);
  return Object.assign(fout || {}, { uitslag, wacht_tot: uitslag.wachtTot }, await beeldVan(o, st));
}

/*
 * Overslaan of opgeven nadat de klus met een spel gestart is (de knoppen Overslaan en Stoppen in de minigame).
 *   keuze 'overslaan': telt als snel gedaan (zoals POST /api/klus/overslaan; de energie ging er bij de start al af)
 *   keuze 'opgeven':   telt als weggelopen (niets gedaan: mislukt), maar meteen, zodat de speler niet hoeft te wachten
 * Een ticket dat al dicht is, geeft de bewaarde uitslag (zoals einde).
 */
async function stop(o, body, worp) {
  const id = o.accountId;
  if (typeof body.ticket !== 'string' || !TICKET.test(body.ticket)) throw new SpelFout(400, 'ongeldig', 'Dit kaartje ken ik niet.');
  if (body.keuze !== 'overslaan' && body.keuze !== 'opgeven') throw new SpelFout(400, 'ongeldig', 'Kies overslaan of opgeven.');
  const r = await rijen(o.c, 'SELECT * FROM klus_ticket WHERE id = ? AND account_id = ? FOR UPDATE', [body.ticket, id]);
  if (!r.length || r[0].soort !== 'klus') throw new SpelFout(404, 'geen_ticket', 'Dit kaartje ken ik niet.');
  const rij = r[0];
  const st = await bron.laad(o.c, id, o.nu);
  if (rij.status !== 'open') {
    const u = uitslagVan(rij);
    return Object.assign({ uitslag: u, al: true, wacht_tot: u.wachtTot || null }, await beeldVan(o, st));
  }
  const duurMs = o.nu - ms(rij.start_op);
  const inv = body.keuze === 'overslaan'
    ? { overslaan: true, telt: 'overgeslagen', duurMs }
    : { s: GRENS.KLUS_WEGLOPEN_S, niets: true, telt: 'opgegeven', duurMs };
  const uitslag = await afronden(o, st, rij, inv, worp);
  return Object.assign({ uitslag, wacht_tot: uitslag.wachtTot }, await beeldVan(o, st));
}

function stuurFout(res, e) {
  res.status(e.status).set('Cache-Control', 'no-store').json(Object.assign({ fout: e.tekst, code: e.code }, e.extra));
}

// Een antwoord met een eigen status (422 te_snel, of een start die niet doorging na het afronden van een oud ticket).
function stuur(res, antwoord) {
  const a = Object.assign({}, antwoord);
  const status = a.status || 200;
  delete a.status;
  res.status(status).set('Cache-Control', 'no-store').json(a);
}

function klus(app, ctx) {
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
  const worp = () => (typeof ctx.worp === 'function' ? ctx.worp() : veiligeWorp());
  const json = express.json({ limit: '64kb' });
  const lezen = [sessie(ctx)];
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
  // alleen de velden van `verzoek` (en `stats` van de minigame, die de server niet gebruikt)
  const voer = (id, body, route, verzoek, fn) => {
    VELDEN.eis(body, Object.keys(verzoek).concat(NASPEL.VELDEN));
    return opdracht.voer(ctx.db, { accountId: id, sleutel: body.opdracht, herkomst: 'speler', route, verzoek, nu: klok() }, fn);
  };

  app.get('/api/klus', lezen, doe(async (req, res) => {
    const id = speler(req);
    const nu = klok();
    let r = await rijen(ctx.db, "SELECT id, soort, ref, spel, zaad, start_op, uitslag FROM klus_ticket WHERE account_id = ? AND status = 'open'", [id]);
    let open = null, vluchtAfgerond = null;
    // een vlucht die 15 minuten open staat: de overslaan-uitkomst (zoals weglopen)
    if (r.length && r[0].soort === 'vlucht' && nu - ms(r[0].start_op) > GRENS.KLUS_OPEN_MAX_MS) {
      vluchtAfgerond = (await opdracht.voer(ctx.db, { accountId: id, sleutel: null, herkomst: 'server', route: 'klus/vlucht-weg', nu },
        o => vluchtRondWeg(o, r[0].id, worp))).antwoord;
      r = [];
    }
    if (r.length && r[0].soort === 'vlucht') {
      const b = (leesJson(r[0].uitslag) || {})._start || {};
      const st = r[0].spel ? MG.stand(r[0].spel, b.mg) : null;
      open = { ticket: r[0].id, soort: 'vlucht', klus: r[0].ref, spel: r[0].spel || null, zaad: Number(r[0].zaad), start: ms(r[0].start_op),
        mg: b.mg || null, minDuurMs: st ? st.minDuurMs : null, auto: b.auto || null,
        vlucht: vluchtBeeld(r[0].id, b, await vluchtNiveaus(ctx.db, id), ms(r[0].start_op)), verloopt: ms(r[0].start_op) + GRENS.KLUS_OPEN_MAX_MS };
    } else if (r.length) {
      const begin = (leesJson(r[0].uitslag) || {})._start || {};
      const k = M.klus(r[0].ref);
      open = { ticket: r[0].id, soort: r[0].soort, klus: r[0].ref, spel: r[0].spel, zaad: Number(r[0].zaad), start: ms(r[0].start_op),
        mg: begin.mg || null, minDuurMs: k && begin.mg ? mgStand(k, begin.mg).minDuurMs : null,
        verloopt: ms(r[0].start_op) + GRENS.KLUS_OPEN_MAX_MS };
    }
    const n = await rijen(ctx.db, "SELECT COUNT(*) AS n FROM klus_ticket WHERE account_id = ? AND soort = 'klus' AND status <> 'open'", [id]);
    res.set('Cache-Control', 'no-store').json({ nu, open, vluchtAfgerond, klusNr: Number(n[0].n) + 1, wacht: await wacht.lees(ctx.db, id, nu),
      klussen: await vooruitzichten(ctx.db, id, nu) });
  }));

  app.post('/api/klus/start', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const b = req.body || {};
    const uit = await voer(id, b, 'klus/start', { klus: b.klus, bron: b.bron, ruim: b.ruim === true },
      o => start(o, b, worp, false));
    stuur(res, uit.antwoord);
  }));

  app.post('/api/klus/overslaan', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const b = req.body || {};
    const uit = await voer(id, b, 'klus/overslaan', { klus: b.klus, bron: b.bron }, o => start(o, b, worp, true));
    stuur(res, uit.antwoord);
  }));

  app.post('/api/klus/stop', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const b = req.body || {};
    const uit = await voer(id, b, 'klus/stop', { ticket: b.ticket, keuze: b.keuze }, o => stop(o, b, worp));
    stuur(res, uit.antwoord);
  }));

  app.post('/api/klus/einde', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const b = req.body || {};
    const verzoek = { ticket: b.ticket, s: b.s, duur_ms: b.duur_ms, treffers: b.treffers, missers: b.missers,
      fouten: b.fouten, precies: b.precies, invoer: b.invoer };
    const uit = await voer(id, b, 'klus/einde', verzoek, o => einde(o, b, worp));
    stuur(res, uit.antwoord);
  }));

  // vluchten na een mislukte klus (zie boven)
  app.post('/api/klus/vlucht/start', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const b = req.body || {};
    const uit = await voer(id, b, 'klus/vlucht-start', { ticket: b.ticket, spel: b.spel, auto: b.auto, ruim: b.ruim }, o => vluchtStart(o, b));
    stuur(res, uit.antwoord);
  }));
  app.post('/api/klus/vlucht/einde', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const b = req.body || {};
    const verzoek = { ticket: b.ticket, s: b.s, duur_ms: b.duur_ms, treffers: b.treffers, missers: b.missers,
      fouten: b.fouten, precies: b.precies, invoer: b.invoer };
    const uit = await voer(id, b, 'klus/vlucht-einde', verzoek, o => vluchtEinde(o, b, worp));
    stuur(res, uit.antwoord);
  }));
  app.post('/api/klus/vlucht/stop', schrijven, doe(async (req, res) => {
    const id = speler(req);
    const b = req.body || {};
    const uit = await voer(id, b, 'klus/vlucht-stop', { ticket: b.ticket, keuze: b.keuze }, o => vluchtStop(o, b, worp));
    stuur(res, uit.antwoord);
  }));
}

module.exports = klus;
module.exports.reken = reken;
module.exports.rondWeg = rondWeg;
module.exports.vluchtRondWeg = vluchtRondWeg;       // taken/tickets-af.js (soort 'vlucht')
module.exports.VLUCHT = VLUCHT;
module.exports.vluchtNaspelen = vluchtNaspelen;
module.exports.afronden = afronden;
module.exports.vakSterren = vakSterren;
module.exports.vooruitzicht = vooruitzicht;
module.exports.vooruitzichten = vooruitzichten;
module.exports.BESLAG_MAX_BUIT = BESLAG_MAX_BUIT;
module.exports.maakUlid = maakUlid;
module.exports.veiligeWorp = veiligeWorp;
