'use strict';
// Uitrusting: kast, winkels met wisselrooster, verzameling en outfits (M3-07; ontwerp 06 §6.4 tot §6.8, 03 §4.7, FEITEN §7.5
// en §8). De server beslist alles: prijs, wat er vandaag ligt (lib/rooster.js), wat je hebt, wat je draagt en het effect
// (Persoon.fx uit gedeeld/persoon/catalogus.js). De browser rekent alleen een voorbeeld uit met dezelfde code.
//
//   GET  /api/uitrusting                                   alles voor de pagina Jij › Uitrusting
//   POST /api/uitrusting/koop     {stuk, variant, winkel, munt?, opdracht}   kopen; trekt niet meteen aan (06 §6.5)
//   POST /api/uitrusting/verkoop  {stuk, variant, opdracht}  25% terug (wit); binnen 15 minuten en zonder klus ermee 100%
//   POST /api/uitrusting/aan      {aan, opdracht}          wat je draagt ({plek: {id, variant}}; een plek weglaten = niets)
//   POST /api/uitrusting/toon     {toon, opdracht}         uiterlijk los van effect (per plek een ander stuk of false)
//   POST /api/uitrusting/outfit   {plaats, naam, opdracht} wat je nu draagt bewaren op plaats 0..(2/4/6 − 1)
//   POST /api/uitrusting/draag    {plaats, opdracht}       een bewaarde outfit aantrekken (één tik)
//
// Effect bij een klus (06 §6.8, FEITEN §5): een outfit telt pas als hij bij de klusstart minstens 60 s aan was. De kast
// bewaart daarom naast `aan` ook `telt`: de outfit die vóór de laatste wissel minstens 60 s aan was. De klusroute leest
// het effect met `kastVoorKlus(c, accountId, nu, soort)` (export onderaan) bij de start en legt het vast in het ticket;
// dat geldt dan ook voor vlucht en verhoor die uit de klus volgen.
//
// Leden en gratis spelers met dezelfde kast krijgen hetzelfde effect: fx kent geen lidmaatschap. Lidmaatschap geeft alleen
// outfitplaatsen (2 / 4 / 6); wat boven je aantal staat blijft te dragen maar niet te wijzigen (D52).
// Wisselen kan niet tijdens een klus of minigame (open kaartje) en niet in de cel.
// Elke POST loopt door lib/opdracht.js: zelfde sleutel = zelfde antwoord, één boeking. Tijd = de klok van de server.

const express = require('express');
const C = require('../../gedeeld/persoon/catalogus');
const LID = require('../../gedeeld/regels/lid');
const T = require('../../gedeeld/regels/tijden');
const RANG = require('../../gedeeld/regels/rangen');
const TIJD = require('../../gedeeld/tijd');
const rooster = require('../lib/rooster');
const opdracht = require('../lib/opdracht');
const tegoed = require('../lib/tegoed');
const VELDEN = require('../lib/velden');
const lid = require('../lib/lid');
const { SpelFout, rijen, getal } = require('../lib/boek');
const { sessie } = require('../mw/sessie');
const { vereisApparaat } = require('../mw/apparaat');

const json = express.json({ limit: '8kb' });
const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());
const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const leesJson = x => { if (x == null) return null; if (typeof x === 'object' && !Buffer.isBuffer(x)) return x; try { return JSON.parse(String(x)); } catch (e) { return null; } };

const TELT_MS = T.duur('outfitTelt', 'gratis') * 1000;     // 60 s, voor iedereen gelijk ('vast')
const VOL_TERUG_MS = 15 * 60 * 1000;                       // 06 §6.5: binnen 15 minuten en zonder klus ermee 100%
const TERUG_DEEL = 0.25;
// (geëxporteerd onderaan voor de balanspoort, scripts/sim/bronnen.js)
const NAAM_MAX = 24;
const ZWART_WINKEL = 'lange-markt';                          // 06 §6.6: alleen de markt neemt zwart geld aan

function stuurFout(res, e) {
  res.status(e.status).set('Cache-Control', 'no-store').json(Object.assign({ fout: e.tekst, code: e.code }, e.extra));
}

// lidmaatschap uit één plek (lib/lid.js, lid_periode op de klok van de server); nooit de kopie accounts.tier, die loopt
// na afloop nog even door (misbruikronde 12 dec)
async function tierVan(c, id, nu) { return lid.tier(c, id, nu); }

// ---------------------------------------------------------------- bezit en kast lezen

async function kledingVan(c, id, slot = false) {
  const r = await rijen(c, `SELECT id, ref, inleg, sinds, data FROM bezit WHERE account_id = ? AND soort = 'kleding' ORDER BY id${slot ? ' FOR UPDATE' : ''}`, [id]);
  return r.map(x => {
    const d = leesJson(x.data) || {};
    return { rij: Number(x.id), stuk: x.ref, variant: d.variant, betaald: getal(x.inleg), munt: d.munt || 'bank', t: ms(x.sinds),
      gedragen: d.gedragen || null };
  }).filter(x => bestaat({ id: x.stuk, variant: x.variant }));
}
const heeft = (bezit, stuk, variant) => bezit.some(b => b.stuk === stuk && b.variant === variant);

// Een stuk (en kleur) dat de catalogus nog kent, op zijn eigen plek. Kleding uit een oudere catalogus (de live versie had
// 183 stukken, deels vervallen of op een andere plek) valt zo stil weg uit bezit, kast en outfits: je draagt dan de
// startkleren en houdt wat nog bestaat. In de database blijft het staan; niets gaat verloren als het ooit terugkomt.
function bestaat(w, plek) {
  if (!isObj(w) || typeof w.id !== 'string' || typeof w.variant !== 'string' || !Object.prototype.hasOwnProperty.call(C.PER_ID, w.id)) return false;
  const s = C.PER_ID[w.id];
  return (!plek || s.plek === plek) && Array.isArray(s.varianten) && s.varianten.some(v => v.id === w.variant);
}
function schoonAan(aan, verbergen = false) {
  const uit = {};
  if (!isObj(aan)) return uit;
  for (const p of C.PLEKKEN) {
    const w = aan[p];
    if (w === false && verbergen && C.VERBERGBAAR.includes(p)) uit[p] = false;
    else if (bestaat(w, p)) uit[p] = { id: w.id, variant: w.variant };
  }
  return uit;
}
const schoonOutfit = o => (isObj(o) ? { naam: typeof o.naam === 'string' ? o.naam : '', aan: schoonAan(o.aan), toon: schoonAan(o.toon, true) } : null);

const LEEG = () => ({ aan: {}, toon: {}, sinds: 0, telt: {}, teltSinds: 0, outfits: [] });
async function kastVan(c, id, slot = false) {
  const r = await rijen(c, `SELECT * FROM kast WHERE account_id = ?${slot ? ' FOR UPDATE' : ''}`, [id]);
  if (!r.length) return Object.assign(LEEG(), { nieuw: true });
  const x = r[0];
  const outfits = leesJson(x.outfits);
  return {
    aan: schoonAan(leesJson(x.aan)), toon: schoonAan(leesJson(x.toon), true), sinds: ms(x.sinds), telt: schoonAan(leesJson(x.telt)),
    teltSinds: ms(x.telt_sinds), outfits: Array.isArray(outfits) ? outfits.map(schoonOutfit) : []
  };
}
async function bewaarKast(c, id, k, nu) {
  const w = [JSON.stringify(k.aan), JSON.stringify(k.toon), new Date(k.sinds), JSON.stringify(k.telt), new Date(k.teltSinds),
    JSON.stringify(k.outfits), new Date(nu)];
  await rijen(c, `INSERT INTO kast (account_id, aan, toon, sinds, telt, telt_sinds, outfits, bijgewerkt_op) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE aan = VALUES(aan), toon = VALUES(toon), sinds = VALUES(sinds), telt = VALUES(telt),
    telt_sinds = VALUES(telt_sinds), outfits = VALUES(outfits), bijgewerkt_op = VALUES(bijgewerkt_op)`, [id, ...w]);
}

// De outfit die op tijdstip nu meetelt: wat aan is als dat minstens 60 s zo is, anders de vorige die dat wel was.
function teltNu(k, nu) {
  return nu - (k.sinds || 0) >= TELT_MS ? k.aan : k.telt;
}

// ---------------------------------------------------------------- invoer controleren

const sleutelGelijk = (a, b) => JSON.stringify(normaal(a)) === JSON.stringify(normaal(b));
function normaal(aan) {
  const uit = {};
  for (const p of C.PLEKKEN) if (isObj(aan) && aan[p]) uit[p] = aan[p] === false ? false : { id: aan[p].id, variant: aan[p].variant };
  return uit;
}

// {plek: {id, variant}} met alleen stukken die je hebt, op hun eigen plek. Gooit bij iets wat niet klopt.
function eisAan(aan, bezit) {
  if (aan === undefined || aan === null) aan = {};
  if (!isObj(aan)) throw new SpelFout(400, 'ongeldig', 'Dat klopt niet.');
  const uit = {};
  for (const plek of Object.keys(aan)) {
    if (!C.PLEKKEN.includes(plek)) throw new SpelFout(400, 'ongeldig', 'Die plek ken ik niet.');
    const w = aan[plek];
    if (w === null || w === undefined) continue;
    if (!isObj(w) || typeof w.id !== 'string' || typeof w.variant !== 'string') throw new SpelFout(400, 'ongeldig', 'Dat klopt niet.');
    const s = C.PER_ID[w.id];
    if (!s || s.plek !== plek) throw new SpelFout(400, 'ongeldig', 'Dat stuk past niet op die plek.');
    if (!heeft(bezit, w.id, w.variant)) throw new SpelFout(409, 'niet_van_jou', 'Dat stuk heb je niet.');
    uit[plek] = { id: w.id, variant: w.variant };
  }
  return uit;
}

// toon: per plek een stuk dat je hebt, of false (verbergen, alleen op de plekken die dat mogen).
function eisToon(toon, bezit) {
  if (toon === undefined || toon === null) toon = {};
  if (!isObj(toon)) throw new SpelFout(400, 'ongeldig', 'Dat klopt niet.');
  const uit = {};
  for (const plek of Object.keys(toon)) {
    if (!C.PLEKKEN.includes(plek)) throw new SpelFout(400, 'ongeldig', 'Die plek ken ik niet.');
    const w = toon[plek];
    if (w === null || w === undefined) continue;
    if (w === false) {
      if (!C.VERBERGBAAR.includes(plek)) throw new SpelFout(400, 'ongeldig', 'Deze plek kun je niet verbergen.');
      uit[plek] = false;
      continue;
    }
    uit[plek] = eisAan({ [plek]: w }, bezit)[plek];
  }
  return uit;
}

// Wisselen mag niet tijdens een klus of minigame en niet in de cel (06 §6.8).
async function eisMagWisselen(c, id, nu) {
  const open = await rijen(c, "SELECT 1 FROM klus_ticket WHERE account_id = ? AND status = 'open' LIMIT 1", [id]);
  if (open.length) throw new SpelFout(409, 'bezig', 'Tijdens een klus kun je je niet omkleden.');
  const j = await rijen(c, 'SELECT cel_tot FROM justitie WHERE account_id = ?', [id]);
  const tot = j.length ? ms(j[0].cel_tot) : null;
  if (tot && tot > nu) throw new SpelFout(409, 'in_cel', 'In de cel draag je wat je krijgt.', { tot });
}

// Een nieuwe outfit aantrekken: de oude telt nog tot de nieuwe 60 s aan is.
function wissel(k, aan, nu) {
  if (sleutelGelijk(k.aan, aan)) return false;
  if (nu - (k.sinds || 0) >= TELT_MS) { k.telt = k.aan; k.teltSinds = k.sinds || 0; }
  k.aan = aan;
  k.sinds = nu;
  return true;
}

// Markeer wat je voor het eerst aantrekt (voor de terugkoop: "zonder klus ermee").
async function markeerGedragen(c, bezit, aan, nu) {
  for (const p of Object.keys(aan)) {
    const b = bezit.find(x => x.stuk === aan[p].id && x.variant === aan[p].variant);
    if (b && !b.gedragen) {
      b.gedragen = nu;
      await rijen(c, "UPDATE bezit SET data = JSON_SET(COALESCE(data, '{}'), '$.gedragen', ?) WHERE id = ?", [nu, b.rij]);
    }
  }
}

// ---------------------------------------------------------------- prijzen en terugkoop

function prijsVoor(s, bezit) {
  if (s.prijs === null) return null;
  return bezit.some(b => b.stuk === s.id) ? s.variantPrijs : s.prijs;
}

async function klusSinds(c, id, t) {
  const r = await rijen(c, "SELECT 1 FROM klus_ticket WHERE account_id = ? AND soort = 'klus' AND start_op >= ? LIMIT 1", [id, new Date(t)]);
  return r.length > 0;
}
// {bedrag, vol, volTot}: 100% binnen 15 minuten als er nog geen klus mee gedaan is, anders 25% (afgerond op hele centen)
async function terugVoor(c, id, b, nu) {
  const binnen = nu - b.t < VOL_TERUG_MS;
  const vol = binnen && !(b.gedragen && await klusSinds(c, id, b.gedragen));
  return { bedrag: vol ? b.betaald : Math.floor(b.betaald * TERUG_DEEL), vol, volTot: vol ? b.t + VOL_TERUG_MS : null };
}

// ---------------------------------------------------------------- overzicht

const PAST = s => C.KLUSSOORTEN.reduce((o, soort) => { o[soort] = C.fx(s, soort).past; return o; }, {});

async function overzicht(c, id, nu, t, tier) {
  const bezit = await kledingVan(c, id);
  const k = await kastVan(c, id);
  const dag = rooster.dagNr(nu);
  const rang = t.rang;
  const f = C.fx(k.aan);
  const tellend = teltNu(k, nu);

  const winkels = Object.keys(C.WINKELS).map(w => {
    const rekken = [];
    const later = {};
    for (const s of C.STUKKEN) {
      if (!s.winkels.includes(w) || !rooster.verkocht(s.id)) continue;
      const prijs = prijsVoor(s, bezit);
      rekken.push({ stuk: s.id, variant: s.varianten[0].id, prijs, basis: true });
      const l = [];
      for (let i = 1; i < s.varianten.length; i++) {
        const v = s.varianten[i].id;
        if (rooster.ligtVandaag(w, s.id, v, dag)) rekken.push({ stuk: s.id, variant: v, prijs, basis: false });
        else l.push([v, rooster.datum(rooster.weer(w, s.id, v, dag))]);
      }
      if (l.length) later[s.id] = l;
    }
    return { id: w, naam: C.WINKELS[w].naam, munten: w === ZWART_WINKEL ? ['zwart', 'bank'] : ['bank'], rekken, later };
  });

  const eigen = [];
  for (const b of bezit) {
    const tr = await terugVoor(c, id, b, nu);
    eigen.push({ stuk: b.stuk, variant: b.variant, betaald: b.betaald, munt: b.munt, t: b.t, terug: tr.bedrag, volTot: tr.volTot });
  }
  const plaatsen = LID.van('outfits', tier);
  return {
    nu, dag: rooster.datum(dag), wissel: TIJD.volgendeWissel(nu), rang, tier, plaatsen,
    teltNa: TELT_MS,
    bezit: eigen,
    kast: { aan: k.aan, toon: k.toon, sinds: k.sinds, teltVanaf: (k.sinds || 0) + TELT_MS, telt: tellend },
    fx: { eff: f.eff, plus: f.plus, min: f.min, zone: f.zone, uit: f.uit, sets: f.sets, telt: f.telt, bedekt: f.bedekt },
    past: PAST(k.aan),
    outfits: k.outfits.map((o, i) => (o ? { plaats: i, naam: o.naam, aan: o.aan, toon: o.toon || {}, opSlot: i >= plaatsen } : null)),
    winkels,
    verborgen: [...rooster.NIET_TONEN],
    tegoed: tegoed.voorBrowser(t),
    rangNaam: RANG.RANGEN[rang] ? RANG.RANGEN[rang].naam : ''
  };
}

// ---------------------------------------------------------------- acties

async function koop(o, b) {
  const s = typeof b.stuk === 'string' ? C.PER_ID[b.stuk] : null;
  if (!s || !rooster.verkocht(s.id)) throw new SpelFout(400, 'ongeldig', 'Dit stuk ken ik niet.');
  if (s.prijs === null) throw new SpelFout(409, 'verdienen', 'Dit stuk koop je niet, dit verdien je.', { verdienen: s.verdienen });
  const w = typeof b.winkel === 'string' && C.WINKELS[b.winkel] ? b.winkel : null;
  if (!w || !s.winkels.includes(w)) throw new SpelFout(400, 'ongeldig', 'Deze winkel verkoopt dit stuk niet.');
  const v = s.varianten.find(x => x.id === b.variant);
  if (!v) throw new SpelFout(400, 'ongeldig', 'Deze kleur ken ik niet.');
  const dag = rooster.dagNr(o.nu);
  if (!rooster.ligtVandaag(w, s.id, v.id, dag)) {
    throw new SpelFout(409, 'niet_vandaag', 'Deze kleur ligt vandaag niet in de winkel.', { weer: rooster.datum(rooster.weer(w, s.id, v.id, dag)) });
  }
  if (o.tegoed.rang < s.rang) {
    throw new SpelFout(403, 'rang_te_laag', `Dit kun je kopen vanaf ${RANG.RANGEN[s.rang].naam}. Passen kan wel.`, { rang: s.rang });
  }
  const munt = b.munt === undefined ? 'bank' : b.munt;
  if (munt !== 'bank' && !(munt === 'zwart' && w === ZWART_WINKEL)) throw new SpelFout(400, 'ongeldig', 'Hier betaal je met de bank.');
  const bezit = await kledingVan(o.c, o.accountId, true);
  if (heeft(bezit, s.id, v.id)) throw new SpelFout(409, 'al_van_jou', 'Dit heb je al.');
  const prijs = prijsVoor(s, bezit);
  const x = await o.boek(munt, -prijs, 'winkel_koop', { ref: 'kleding:' + s.id, detail: { stuk: s.id, variant: v.id, winkel: w } });
  o.tegoed[munt] = x.saldo;
  await rijen(o.c, `INSERT INTO bezit (account_id, soort, ref, inleg, zwart_deel, sinds, data) VALUES (?, 'kleding', ?, ?, ?, ?, ?)`,
    [o.accountId, s.id, prijs, munt === 'zwart' ? prijs : 0, new Date(o.nu), JSON.stringify({ variant: v.id, munt, betaald: prijs })]);
  return { gekocht: { stuk: s.id, variant: v.id, prijs, munt } };
}

async function verkoop(o, b) {
  const bezit = await kledingVan(o.c, o.accountId, true);
  const r = bezit.find(x => x.stuk === b.stuk && x.variant === b.variant);
  if (!r) throw new SpelFout(404, 'niet_van_jou', 'Dat stuk heb je niet.');
  const k = await kastVan(o.c, o.accountId, true);
  const gebruikt = m => Object.values(m || {}).some(w => w && w.id === r.stuk && w.variant === r.variant);
  if (gebruikt(k.aan) || gebruikt(k.toon)) throw new SpelFout(409, 'aan', 'Trek het eerst uit.');
  const tr = await terugVoor(o.c, o.accountId, r, o.nu);
  await rijen(o.c, 'DELETE FROM bezit WHERE id = ?', [r.rij]);
  // Binnen 15 minuten terug: in de geldsoort waarmee betaald is (zwart blijft zwart; anders was dit witwassen zonder
  // kosten, M2-25). Later terugverkopen (25%) gaat naar de bank: dat kost 75% en ligt ver boven het minimum van 12%.
  const munt = tr.vol && r.munt === 'zwart' ? 'zwart' : 'bank';
  if (tr.bedrag > 0) {
    const x = await o.boek(munt, tr.bedrag, 'winkel_verkoop', { ref: 'kleding:' + r.stuk, detail: { stuk: r.stuk, variant: r.variant, betaald: r.betaald, vol: tr.vol, munt } });
    o.tegoed[munt] = x.saldo;
  }
  return { verkocht: { stuk: r.stuk, variant: r.variant, terug: tr.bedrag, vol: tr.vol, munt } };
}

async function trekAan(o, b) {
  const bezit = await kledingVan(o.c, o.accountId, true);
  const aan = eisAan(b.aan, bezit);
  const k = await kastVan(o.c, o.accountId, true);
  if (!sleutelGelijk(k.aan, aan)) await eisMagWisselen(o.c, o.accountId, o.nu);
  const anders = wissel(k, aan, o.nu);
  // wat je uittrekt, verdwijnt ook uit het uiterlijk als het daar alleen "zelfde als aan" was: toon blijft zoals hij is
  await markeerGedragen(o.c, bezit, aan, o.nu);
  if (anders || k.nieuw) await bewaarKast(o.c, o.accountId, k, o.nu);
  return { gewisseld: anders };
}

async function zetToon(o, b) {
  const bezit = await kledingVan(o.c, o.accountId, true);
  const toon = eisToon(b.toon, bezit);
  const k = await kastVan(o.c, o.accountId, true);
  k.toon = toon;
  await bewaarKast(o.c, o.accountId, k, o.nu);
  return { toon };
}

async function bewaarOutfit(o, b, tier) {
  const plaatsen = LID.van('outfits', tier);
  if (!Number.isInteger(b.plaats) || b.plaats < 0) throw new SpelFout(400, 'ongeldig', 'Welke plaats?');
  if (b.plaats >= plaatsen) {
    throw new SpelFout(403, 'plaatsen', `Je kunt ${plaatsen} outfits bewaren. Met een lidmaatschap meer.`, { plaatsen });
  }
  const naam = typeof b.naam === 'string' ? b.naam.trim().replace(/\s+/g, ' ') : '';
  if (!naam || naam.length > NAAM_MAX || /[<>]/.test(naam)) throw new SpelFout(400, 'naam', `Geef je outfit een naam van hooguit ${NAAM_MAX} tekens.`);
  const k = await kastVan(o.c, o.accountId, true);
  while (k.outfits.length < b.plaats) k.outfits.push(null);
  k.outfits[b.plaats] = { naam, aan: normaal(k.aan), toon: k.toon };
  await bewaarKast(o.c, o.accountId, k, o.nu);
  return { bewaard: { plaats: b.plaats, naam } };
}

async function draagOutfit(o, b) {
  const k = await kastVan(o.c, o.accountId, true);
  const of = Number.isInteger(b.plaats) ? k.outfits[b.plaats] : null;
  if (!of) throw new SpelFout(404, 'geen_outfit', 'Op deze plaats staat geen outfit.');
  const bezit = await kledingVan(o.c, o.accountId, true);
  // wat je intussen verkocht, valt weg; de rest trek je aan
  const aan = {};
  for (const p of Object.keys(of.aan || {})) if (of.aan[p] && heeft(bezit, of.aan[p].id, of.aan[p].variant)) aan[p] = of.aan[p];
  const toon = {};
  for (const p of Object.keys(of.toon || {})) {
    const w = of.toon[p];
    if (w === false || (w && heeft(bezit, w.id, w.variant))) toon[p] = w;
  }
  if (!sleutelGelijk(k.aan, aan)) await eisMagWisselen(o.c, o.accountId, o.nu);
  const anders = wissel(k, eisAan(aan, bezit), o.nu);
  k.toon = eisToon(toon, bezit);
  await markeerGedragen(o.c, bezit, aan, o.nu);
  await bewaarKast(o.c, o.accountId, k, o.nu);
  return { gedragen: { plaats: b.plaats, naam: of.naam }, gewisseld: anders };
}

// ---------------------------------------------------------------- voor de klusroute

/*
 * Het kledingeffect voor een klus die op tijdstip nu start (06 §6.8). Geeft { aan, eff, uit, past, sinds, telt }:
 *   aan    de outfit die meetelt (bij een wissel van minder dan 60 s geleden: de vorige)
 *   eff    Persoon.fx(aan, soort).eff, met de uitstraling voor deze klussoort
 *   telt   true als de outfit die je nu draagt meetelt, false als hij nog geen 60 s aan is
 * Leest zonder slot; roep aan binnen de transactie van de klusstart (na het slot op tegoed) en leg het resultaat vast.
 */
async function kastVoorKlus(c, accountId, nu, soort) {
  const k = await kastVan(c, accountId);
  const telt = nu - (k.sinds || 0) >= TELT_MS;
  const aan = telt ? k.aan : k.telt;
  const f = C.fx(aan, soort);
  return { aan, eff: f.eff, uit: f.uit, past: f.past, sinds: telt ? k.sinds : k.teltSinds, telt };
}

/*
 * Startkleren (06 §7, advies 09 §3.4): bij de eerste keuze van een achtergrond krijg je de vier stukken van die achtergrond
 * (donkerste kleur, prijs 0, zonder effect) in je bezit, niet aan (je draagt wat je in "Wie ben jij?" koos). Roep aan binnen de
 * opdracht van de keuze (routes/uiterlijk.js). Geeft de lijst {stuk, variant} die erbij kwam.
 */
// Startkleren in de donkerste kleur die het stuk heeft (besluit eigenaar 18 dec: eenvoudig, donker en normaal).
const DONKER = ['zwart', 'antraciet', 'marine', 'grijs', 'bruin', 'olijf'];
const startVariant = s => (s.varianten.find(v => DONKER.includes(v.c)) || s.varianten[0]).id;

async function geefStartkleren(c, accountId, stukken, nu) {
  const bezit = await kledingVan(c, accountId, true);
  const erbij = [];
  for (const id of stukken || []) {
    const s = C.PER_ID[id];
    if (!s || !s.varianten || !s.varianten.length) continue;
    const v = startVariant(s);
    if (heeft(bezit, s.id, v)) continue;
    await rijen(c, `INSERT INTO bezit (account_id, soort, ref, inleg, zwart_deel, sinds, data) VALUES (?, 'kleding', ?, 0, 0, ?, ?)`,
      [accountId, s.id, new Date(nu), JSON.stringify({ variant: v, munt: 'start', betaald: 0, start: true })]);
    erbij.push({ stuk: s.id, variant: v, plek: s.plek });
  }
  // Niet meer vanzelf aantrekken (besluit groepseigenaar 12 dec): wat je in "Wie ben jij?" koos, is wat je draagt. Daar kies
  // je geen kleren, dus je draagt de basiskleding van je personage (een lege `aan`). De startkleren liggen in je kast; een
  // nieuwe speler staat nooit ongevraagd in het werkpak. De kast op de server blijft de enige bron.
  return erbij.map(x => ({ stuk: x.stuk, variant: x.variant }));
}

// ---------------------------------------------------------------- routes

function winkel(app, ctx) {
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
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
  const stuur = (res, a) => res.status(200).set('Cache-Control', 'no-store').json(a);

  app.get('/api/uitrusting', lezen, doe(async (req, res) => {
    const id = speler(req);
    const nu = klok();
    const t = (await tegoed.lees(ctx.db, id)) || { zwart: 0, kluis: 0, bank: 0, xp: 0, rang: 0 };
    stuur(res, await overzicht(ctx.db, id, nu, t, await tierVan(ctx.db, id, nu)));
  }));

  const acties = [
    ['/api/uitrusting/koop', 'uitrusting/koop', ['stuk', 'variant', 'winkel', 'munt'], (o, b) => koop(o, b)],
    ['/api/uitrusting/verkoop', 'uitrusting/verkoop', ['stuk', 'variant'], (o, b) => verkoop(o, b)],
    ['/api/uitrusting/aan', 'uitrusting/aan', ['aan'], (o, b) => trekAan(o, b)],
    ['/api/uitrusting/toon', 'uitrusting/toon', ['toon'], (o, b) => zetToon(o, b)],
    ['/api/uitrusting/outfit', 'uitrusting/outfit', ['plaats', 'naam'], (o, b, tier) => bewaarOutfit(o, b, tier)],
    ['/api/uitrusting/draag', 'uitrusting/draag', ['plaats'], (o, b) => draagOutfit(o, b)]
  ];
  for (const [pad, route, velden, fn] of acties) {
    app.post(pad, schrijven, doe(async (req, res) => {
      const id = speler(req);
      const b = req.body || {};
      const verzoek = {};
      for (const v of velden) verzoek[v] = b[v];
      VELDEN.eis(b, velden);
      const uit = await opdracht.voer(ctx.db, { accountId: id, sleutel: b.opdracht, herkomst: 'speler', route, verzoek, nu: klok() },
        async o => {
          const tier = await tierVan(o.c, id, o.nu);
          const a = await fn(o, b, tier);
          return Object.assign(a, await overzicht(o.c, id, o.nu, o.tegoed, tier));
        });
      stuur(res, uit.antwoord);
    }));
  }
}

module.exports = winkel;
module.exports.kastVoorKlus = kastVoorKlus;
module.exports.geefStartkleren = geefStartkleren;
module.exports.startVariant = startVariant;
module.exports.kastVan = kastVan;
module.exports.schoonAan = schoonAan;
module.exports.TELT_MS = TELT_MS;
module.exports.TERUG = Object.freeze({ deel: TERUG_DEEL, volMs: VOL_TERUG_MS, volMunt: 'betaald', laatMunt: 'bank' });
