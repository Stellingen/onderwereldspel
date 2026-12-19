'use strict';
/*
 * scripts/sim/economie.js (pakket M1-04)
 * Het rekenmodel van de economie: één speler, dag voor dag, klus voor klus, op een vast zaad.
 *
 * Bron: ontwerp 01 versie 2 (§1 tot §7, §12) met bespreking 01 §3, §4 en §18, FEITEN §1 tot §5, advies 01-spel/10 en
 * 02-techniek/08. Alle getallen van het spel komen uit `gedeeld/regels/` (eenheden, rangen, lid, tijden, misdaden, kans).
 *
 * DE GRENS. Een paar regels die het tempo bepalen staan wel in FEITEN en ontwerp 01, maar nog niet in `gedeeld/regels/`:
 * tankgroei, de pot Uitgerust, opkikkers, vakmanschap, training, XP buiten klussen en de XP-boost. Die staan hieronder in
 * `BUITEN_REGELS`, elk met de bron en het pakket dat ze in de code moet zetten. Zodra dat pakket er is, leest de simulatie
 * ze daar en verdwijnt de regel hier. Met `alleenRegels: true` rekent het model zonder dit blok.
 * Inmiddels in de code: de tankgroei, de pot Uitgerust en de opkikkers (gedeeld/bronnen.js), vakmanschap en training
 * (gedeeld/regels/vaardigheid.js). Die blokken lezen hun getallen daar; ze staan nog in BUITEN_REGELS zodat
 * `alleenRegels` hetzelfde blijft betekenen als in M1-04 (het model zonder deze uitbreidingen).
 * Zonder spelerstype (de stijlen van M1-04) rekent het model alleen met klussen: geen passieve bron, zwart en wit één pot.
 * Met een spelerstype (`opt.type`, M2-25) haakt scripts/sim/bronnen.js aan: baantjes, dealen, auto's, opdrachten,
 * dagdoelen en reeks, contracten, seizoen, familie, zaken en panden, witwassen, bank en beurs, kleding, achtergrond,
 * woning, casino en belasting, met zwart (sp.geld) en wit (sp.eco.wit) apart. Nog niet in het model: uitrusting uit de
 * winkel (wapens), de familiebonus op kans en buit, controles bij sterren, ontsnappen, FIOD en de stad.
 *
 * Tijd in seconden sinds registreren. De speler registreert om 08:00 (klok van de dag: `t + 8 uur`); dag 1 is die dag.
 * Bedragen in cent.
 */

const path = require('path');
const REGELS = path.join(__dirname, '..', '..', 'gedeeld', 'regels');
const E = require(path.join(REGELS, 'eenheden.js'));
const R = require(path.join(REGELS, 'rangen.js'));
const LID = require(path.join(REGELS, 'lid.js'));
const T = require(path.join(REGELS, 'tijden.js'));
const M = require(path.join(REGELS, 'misdaden.js'));
const K = require(path.join(REGELS, 'kans.js'));
const V = require(path.join(REGELS, 'vaardigheid.js'));
const BR = require(path.join(__dirname, '..', '..', 'gedeeld', 'bronnen.js'));
// De laag met alle andere bronnen (M2-25), alleen geladen voor spelers met een `type` (hij laadt de getallen van de routes).
let BRON_ = null;
const BRON = () => BRON_ || (BRON_ = require('./bronnen.js'));

const MIN = T.MIN, UUR = T.UUR, DAG = T.DAG;
const START_KLOK = 8 * UUR;           // registreren om 08:00 (keuze van de bot, niet van het spel)
const DAGWISSEL = 5 * UUR;            // 05:00 (FEITEN §1); staat nog niet als getal in gedeeld/regels (komt in gedeeld/tijd.js, M1-02)

// ---------------------------------------------------------------------------------------------------------------------
// Grens: wat nog niet in gedeeld/regels staat. Geen eigen getallen: alles komt letterlijk uit de genoemde bron.

const BUITEN_REGELS = Object.freeze({
  tank: Object.freeze({
    perRang: BR.B.TANK_PER_RANG, perRangMax: BR.B.TANK_RANG_MAX, perConditie: BR.B.CONDITIE_PER_NIVEAU,
    bron: '01 §4.1, FEITEN §3.1', wordt: 'gedeeld/bronnen.js (B), staat er al'
  }),
  // Pot Uitgerust: overloop tot 3 volle tanks. Tot 1 tank kost elk klus-energiepunt 1 uit de pot, daarboven 0,4. Zo
  // houdt wie een paar uur wegblijft zijn bonus langer, en wint wie om de 2 uur kijkt hooguit een paar procent (01 test 4).
  // Getallen en de functie potAf staan in gedeeld/bronnen.js; de server gebruikt dezelfde.
  pot: Object.freeze({ tanks: BR.B.POT_TANKS, bron: '01 §4.1, FEITEN §3.1 (pot Uitgerust)', wordt: 'gedeeld/bronnen.js (B, potAf), staat er al' }),
  opkikkers: Object.freeze({
    // grootste eerst; de wachttijd tot de volgende staat in TIMERS. Thuis uitrusten speelt de bot niet.
    soorten: Object.freeze(BR.OPKIKKERS.soorten.filter((o) => !o.gratis)),
    dagMax: BR.OPKIKKERS.DAG_MAX, prijsPerPuntW: BR.OPKIKKERS.PRIJS_PER_PUNT_W,
    bron: '01 §4.1, FEITEN §3.1', wordt: 'gedeeld/bronnen.js (OPKIKKERS), staat er al'
  }),
  vakmanschap: Object.freeze({ drempels: V.VAK.DREMPELS, bron: '01 §4.2', wordt: 'gedeeld/regels/vaardigheid.js (VAK), staat er al' }),
  training: Object.freeze({
    niveauMax: V.TRAINING.NIVEAU_MAX, kansPerNiveau: V.TRAINING.KANS_PER_NIVEAU, xpPerNiveauX: V.TRAINING.XP_PER_NIVEAU_X,
    prijs: V.prijs,
    soort: V.TRAINING.SOORT,              // welke vaardigheid kans geeft op welke soort klus
    vanafRang: V.TRAINING.VANAF_RANG,
    bron: '01 §4.3, rangen.js (training vanaf Straatschoffie)', wordt: 'gedeeld/regels/vaardigheid.js (TRAINING), staat er al'
  }),
  xpBuiten: Object.freeze({
    dagdoelX: 40, dagdoelen: 3, familieX: 100, familieVanafRang: 2, contractX: 400, contractenPerWeek: 3,
    bron: '01 §2.1 en §3', wordt: 'doelen, contracten en families (M2)'
  }),
  xpBoost: Object.freeze({ factor: 1.25, duur: 30 * MIN, bron: 'FEITEN §3.2 (aantallen uit LID.xpBoost)', wordt: 'gedeeld/regels/lid.js' })
});

const VAARDIGHEDEN = ['conditie', 'kracht', 'behendigheid', 'techniek', 'charisma', 'rijden', 'schieten'];

// ---------------------------------------------------------------------------------------------------------------------
// Toeval: sfc32 met een zaad uit een tekst. Herhaalbaar; alleen voor de simulatie.

function maakRng(zaad) {
  let h = 1779033703 ^ String(zaad).length;
  const s = String(zaad);
  for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  const g = () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; };
  let a = g(), b = g(), c = g(), d = g();
  const r = () => {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    let t = (a + b) | 0; a = b ^ (b >>> 9); b = (c + (c << 3)) | 0; c = (c << 21) | (c >>> 11); d = (d + 1) | 0;
    t = (t + d) | 0; c = (c + t) | 0; return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 20; i++) r();
  return r;
}

// ---------------------------------------------------------------------------------------------------------------------
// Speelstijlen. Dit is gedrag van de bot, geen spelregel.
//   ritme   wanneer de speler kijkt (uren van de dag); de eerste sessie is het eerste uur, aan één stuk
//   spel    hoe hij de minigame speelt (de vier bots van 02-techniek/08 plus overslaan)

const RITMES = Object.freeze({
  // 01 §3: "op 5 vaste momenten per dag (8, 12, 16, 20, 23 uur) zijn tank leegspeelt en de helft van zijn opkikkers gebruikt"
  vast5: Object.freeze({ uren: [8, 12, 16, 20, 23], opkikkers: 0.5 }),
  // 01 §3: "af en toe (2 keer per dag)"
  tweemaal: Object.freeze({ uren: [8, 20], opkikkers: 0.5 }),
  // 01 §3: "om de 2 uur kijken"
  elke2uur: Object.freeze({ uren: [8, 10, 12, 14, 16, 18, 20, 22, 24], opkikkers: 0.5 })
});

// Score s per klus. `mens` speelt gemiddeld op het ijkpunt van de buit (misdaden.F.S_IJK = 0,6).
const SPELERS = Object.freeze({
  perfect: Object.freeze({ s: (u) => 0.95 + 0.05 * u.een() }),                 // 02-techniek/08: score ≥ 0,95
  mens: Object.freeze({ s: (u) => K.score(M.F.S_IJK + 0.15 * u.normaal()) }), // spreiding 0,15 is een keuze van de bot
  stamper: Object.freeze({ s: (u) => 0.35 * u.een() }),                         // altijd "Slordig" (kans.oordeel < 0,35)
  niets: Object.freeze({ s: () => 0 }),                                         // doet niets: score 0
  overslaan: Object.freeze({ overslaan: true })                                 // slaat elke minigame over
});

const BOT = Object.freeze({
  klusDuur: 25,              // seconden per klus: minigame 8-20 s (01 §2) plus starten en uitslag lezen
  sessieMax: 30 * MIN,       // langer wacht een speler niet op een klus die op wacht staat
  eersteSessie: 60 * MIN,    // het eerste uur speelt hij door (01 §3.1, M1-27)
  kandidaatRangen: 4,        // klussen tot 4 rangen lager blijven de moeite (01 §6.1)
  contractDagen: [1, 3, 5]   // drie contracten per week, af op dag 2, 4 en 6 van de week
});

// ---------------------------------------------------------------------------------------------------------------------
// Hulp

const W = (r) => E.W(r);
const X = (r) => E.X(r);
const klokVan = (t) => t + START_KLOK;
const kalenderDag = (t) => Math.floor(klokVan(t) / DAG) + 1;           // dag 1 = de dag van registreren
const spelDag = (t) => Math.floor((klokVan(t) - DAGWISSEL) / DAG);     // wisselt om 05:00

// Verwachte netto opbrengst van één klus in cent (buit bij slagen min inleg, steekpenning en verwachte boete).
// o = invoer voor kans.js (klus, rang, stap, s, overslaan, sterren, training, hitte, gezondheid, misOpRij, klusNr).
function verwachtNetto(o) {
  const k = o.klus;
  const p = K.kans(o) / 100;
  const b = K.boete(o);
  return p * K.verwachteBuit(o) - k.inleg - k.steekpenning - (1 - p) * b.kans * b.bedrag;
}

// Verwachte klus-XP (zonder Uitgerust en boost).
function verwachteXp(o) {
  const p = K.kans(o) / 100;
  return p * K.xp(Object.assign({}, o, { gelukt: true })) + (1 - p) * K.xp(Object.assign({}, o, { gelukt: false }));
}

// De beste klus op een trede (rang, stap) bij score s, zonder training, sterren of hitte. Voor de vaste regels.
// `eigen` = alleen de klussen van rang `rang` zelf (zo is W(r) gedefinieerd, 01 §0).
function besteKlus(rang, stap, s, overslaan, eigen) {
  let beste = null;
  for (const k of M.KLUSSEN) {
    if (k.rang > rang || (eigen && k.rang !== rang)) continue;
    const o = { klus: k, rang, stap, s, overslaan: !!overslaan, klusNr: Infinity };
    const v = verwachtNetto(o) / k.en;
    if (!beste || v > beste.perEnergie) beste = { klus: k, perEnergie: v };
  }
  return beste;
}

// ---------------------------------------------------------------------------------------------------------------------
// Eén speler

function nieuweSpeler(opt) {
  const tier = LID.tier(opt.tier);
  const rng = maakRng(opt.zaad);
  let spaar = null;
  const u = {
    een: rng,
    normaal() {                      // Box-Muller, één getal per keer
      if (spaar !== null) { const x = spaar; spaar = null; return x; }
      let a = rng(); if (a < 1e-12) a = 1e-12;
      const b = rng(), m = Math.sqrt(-2 * Math.log(a));
      spaar = m * Math.sin(2 * Math.PI * b);
      return m * Math.cos(2 * Math.PI * b);
    }
  };
  const B = opt.alleenRegels ? null : BUITEN_REGELS;
  const type = opt.type ? BRON().TYPES[opt.type] : null;
  if (opt.type && !type) throw new Error('onbekend spelerstype: ' + opt.type);
  const sp = {
    tier, u, B, vals: opt.vals || {},
    ritme: type ? { uren: type.uren, opkikkers: type.opkikkers, duur: type.duur } : RITMES[opt.ritme],
    speler: SPELERS[type ? type.spel : opt.spel], keuze: opt.keuze || 'geld',
    t: 0, xp: 0, rang: 0, stap: 1,
    e: LID.basistank[tier], pot: 0,
    hitte: 0, hp: 100, celTot: 0, vastTot: 0, misOpRij: 0, klusNr: 0,
    klaar: new Float64Array(M.KLUSSEN.length),
    gelukt: new Uint32Array(M.KLUSSEN.length),
    niveau: Object.fromEntries(VAARDIGHEDEN.map((v) => [v, 0])),
    plekken: Array.from({ length: LID.trainingPlekken[tier] }, () => ({ tot: 0, vaardigheid: null, rij: [] })),
    geld: 0,
    boostTot: 0, boostDag: -1, boostOver: 0,
    buitenDag: -1, buitenAl: 0, doelDag: -1, contractDag: -1,
    opkDag: -1, opkGebruikt: {}, opkTotaal: 0, opkKlaar: {},
    lijst: null, lijstTrede: -1,
    rangT: new Array(R.RANGEN.length).fill(null),
    eersteLeeg: null,
    tel: {
      klussen: 0, gelukt: 0, overslaan: 0, cel: 0, celSec: 0, ziekenhuis: 0,
      energieKlus: 0, energieOpk: 0, energieGevangen: 0, energieWeg: 0,
      xpKlus: 0, xpBuiten: 0, xpBuitenRuw: 0,
      buit: 0, inleg: 0, boete: 0, opkikkers: 0, training: 0, passief: 0,
      buitNorm: 0, energieNorm: 0, trainingNiveaus: 0, speelSec: 0, xpOpdracht: 0, fouten: []
    },
    // per speldag: [netto actief, passief, energie klussen]
    dagen: []
  };
  sp.rangT[0] = 0;
  if (type) sp.eco = BRON().maak(sp, type);
  return sp;
}

function tank(sp) {
  let t = LID.basistank[sp.tier];
  if (sp.B) t += Math.min(sp.B.tank.perRangMax, sp.rang) * sp.B.tank.perRang + sp.B.tank.perConditie * sp.niveau.conditie;
  if (sp.eco) t += BRON().extraTank(sp);
  return t;
}
function potMax(sp) { return sp.B ? BR.potMax(tank(sp)) : 0; }

// Energie uit de pot halen bij een klus: dezelfde regel als de server (gedeeld/bronnen.js potAf).
function potAf(sp, en) {
  if (sp.pot <= 0) return;
  sp.pot = BR.potAf(sp.pot, tank(sp), en);
}

function regenPerSec(sp) {
  return LID.energiePerUur[sp.tier] / UUR * (sp.eco ? BRON().regenFactor(sp) : 1);
}

// Aanvulling over [a, b) zonder grens binnen het stuk: beginnersdag en cel staan in TIMERS.energie.
function aanvulling(sp, a, b) {
  const basis = regenPerSec(sp);
  const E0 = T.TIMERS.energie;
  let som = 0;
  const grenzen = [a, b];
  if (E0.beginnersdagDuur > a && E0.beginnersdagDuur < b) grenzen.splice(1, 0, E0.beginnersdagDuur);
  grenzen.sort((x, y) => x - y);
  for (let i = 0; i + 1 < grenzen.length; i++) {
    const x = grenzen[i], y = grenzen[i + 1];
    // binnen de cel: half zo snel
    let celDeel = 0;
    if (sp.celTot > x) celDeel = Math.min(y, sp.celTot) - x;
    let f = x < E0.beginnersdagDuur ? E0.beginnersdag : 1;
    som += basis * f * ((y - x - celDeel) + celDeel * E0.cel);
  }
  return som;
}

// De klok vooruit naar t: energie (met overloop naar de pot), hitte, gezondheid, training.
function naar(sp, t) {
  if (t <= sp.t) return;
  // training die tussendoor klaar is, in volgorde
  for (;;) {
    let eerst = null;
    for (const p of sp.plekken) if (p.vaardigheid && p.tot <= t && (!eerst || p.tot < eerst.tot)) eerst = p;
    if (!eerst) break;
    stapTijd(sp, eerst.tot);
    trainingKlaar(sp, eerst);
  }
  stapTijd(sp, t);
}

function stapTijd(sp, t) {
  const dt = t - sp.t;
  if (dt <= 0) return;
  const erbij = aanvulling(sp, sp.t, t);
  const max = tank(sp);
  sp.tel.energieGevangen += Math.max(0, Math.min(erbij, max - sp.e));
  if (sp.e + erbij > max) {
    const over = sp.e < max ? sp.e + erbij - max : erbij;
    if (sp.e < max) sp.e = max;
    const pm = potMax(sp);
    const inPot = Math.min(over, Math.max(0, pm - sp.pot));
    sp.pot += inPot;
    sp.tel.energieWeg += over - inPot;
  } else sp.e += erbij;
  sp.hitte = Math.max(0, sp.hitte - dt / (sp.duurHitte || (sp.duurHitte = T.duur('hitte', sp.tier))));
  sp.hp = Math.min(100, sp.hp + dt / (sp.duurHp || (sp.duurHp = T.duur('gezondheid', sp.tier))));
  sp.t = t;
}

// XP erbij en de rang bijwerken.
function geefXp(sp, xp) {
  sp.xp += xp;
  const st = R.stand(sp.xp);
  if (st.rang !== sp.rang || st.stap !== sp.stap) {
    for (let r = sp.rang + 1; r <= st.rang; r++) if (sp.rangT[r] === null) sp.rangT[r] = sp.t;
    sp.rang = st.rang; sp.stap = st.stap;
  }
}

// XP zonder energie, met de daggrens uit rangen.js.
function geefBuiten(sp, ruw) {
  const d = spelDag(sp.t);
  if (d !== sp.buitenDag) { sp.buitenDag = d; sp.buitenAl = 0; }
  const telt = R.xpBuitenKlus(sp.rang, sp.buitenAl, ruw);
  sp.buitenAl += telt;
  sp.tel.xpBuiten += telt; sp.tel.xpBuitenRuw += ruw;
  geefXp(sp, telt);
}

// ---------------------------------------------------------------------------------------------------------------------
// Training (achter de grens)

function trainingBonus(sp, soort) {
  if (!sp.B) return 0;
  let b = 0;
  for (const v of sp.B.training.soort[soort]) b += sp.B.training.kansPerNiveau * sp.niveau[v];
  return b;
}

function gepland(sp, v) {
  let n = sp.niveau[v];
  for (const p of sp.plekken) { if (p.vaardigheid === v) n++; for (const q of p.rij) if (q === v) n++; }
  return n;
}

function kiesVaardigheid(sp) {
  const nuttig = ['conditie'];
  const lijst = sp.lijst || [];
  for (let i = 0; i < Math.min(3, lijst.length); i++) {
    for (const v of sp.B.training.soort[lijst[i].klus.soort]) if (nuttig.indexOf(v) < 0) nuttig.push(v);
  }
  let beste = null, bn = Infinity;
  for (const v of nuttig) { const n = gepland(sp, v); if (n < sp.B.training.niveauMax && n < bn) { beste = v; bn = n; } }
  return beste ? { v: beste, niveau: bn } : null;
}

function prijsTraining(sp, niveau) { return sp.B.training.prijs(niveau); }

function trainingBij(sp) {
  if (!sp.B || sp.rang < sp.B.training.vanafRang) return;
  const rijMax = LID.trainingWachtrij[sp.tier];
  for (const p of sp.plekken) {
    for (;;) {
      const vrij = !p.vaardigheid;
      if (!vrij && p.rij.length >= rijMax) break;
      const keuze = kiesVaardigheid(sp);
      if (!keuze) return;
      const prijs = prijsTraining(sp, keuze.niveau);
      if (sp.geld < prijs) return;
      sp.geld -= prijs; sp.tel.training += prijs;
      if (vrij) { p.vaardigheid = keuze.v; p.tot = sp.t + T.duur('training', sp.tier, { niveau: sp.niveau[keuze.v] }); }
      else p.rij.push(keuze.v);
    }
  }
}

function trainingKlaar(sp, p) {
  const v = p.vaardigheid;
  sp.niveau[v]++;
  sp.tel.trainingNiveaus++;
  p.vaardigheid = null;
  geefBuiten(sp, sp.B.training.xpPerNiveauX * X(sp.rang));
  if (p.rij.length) {
    const nv = p.rij.shift();
    p.vaardigheid = nv;
    p.tot = sp.t + T.duur('training', sp.tier, { niveau: sp.niveau[nv] });
  }
  sp.lijstTrede = -1; // kans is veranderd
}

// ---------------------------------------------------------------------------------------------------------------------
// Klussen kiezen en spelen

function sterrenVan(sp, i) {
  if (!sp.B) return 0;
  const g = sp.gelukt[i], d = sp.B.vakmanschap.drempels;
  let n = 0; while (n < d.length && g >= d[n]) n++;
  return n;
}

function invoer(sp, k, i, extra) {
  return Object.assign({
    klus: k, rang: sp.rang, stap: sp.stap, sterren: sterrenVan(sp, i),
    training: trainingBonus(sp, k.soort), misOpRij: sp.misOpRij, hitte: sp.hitte, gezondheid: sp.hp,
    klusNr: sp.klusNr + 1,
    lijn: LID.lijn[sp.tier]                // geld per klus × de lijn van het lidmaatschap (19 dec)
  }, sp.eco ? BRON().klusInvoer(sp, k) : null, extra);
}

// De kandidaten op volgorde van verwachte opbrengst per energie (zoals de speler ze op het overzicht ziet).
function lijstBij(sp) {
  const trede = R.trede(sp.rang, sp.stap);
  if (sp.lijstTrede === trede && sp.lijst) return sp.lijst;
  const s = sp.speler.overslaan ? 0 : M.F.S_IJK;
  const lijst = [];
  for (let i = 0; i < M.KLUSSEN.length; i++) {
    const k = M.KLUSSEN[i];
    if (k.rang > sp.rang || k.rang < sp.rang - BOT.kandidaatRangen) continue;
    const o = invoer(sp, k, i, { s, overslaan: !!sp.speler.overslaan, hitte: 0, gezondheid: 100, misOpRij: 0, klusNr: Infinity });
    lijst.push({ i, klus: k, waarde: (sp.keuze === 'xp' ? verwachteXp(o) : verwachtNetto(o)) / k.en });
  }
  lijst.sort((a, b) => b.waarde - a.waarde || b.klus.rang - a.klus.rang);
  sp.lijst = lijst; sp.lijstTrede = trede;
  return lijst;
}

function kanBetalen(sp, k) { return sp.geld >= k.inleg + k.steekpenning; }

function kies(sp) {
  const lijst = lijstBij(sp);
  for (const c of lijst) {
    if (sp.klaar[c.i] <= sp.t && c.klus.en <= sp.e && kanBetalen(sp, c.klus)) return c;
  }
  return null;
}

function speelKlus(sp, c) {
  const k = c.klus, i = c.i, u = sp.u;
  const overslaan = !!sp.speler.overslaan;
  const s = overslaan ? 0 : sp.speler.s(u);
  const o = invoer(sp, k, i, { s, overslaan });
  const dag = spelDag(sp.t);
  const dagRij = dagBoek(sp, dag);

  // vooraf: inleg (smokkel) en steekpenning (invloed)
  const vooraf = k.inleg + k.steekpenning;
  sp.geld -= vooraf; sp.tel.inleg += vooraf;

  sp.e -= k.en;
  const uitgerust = sp.pot > 0;
  potAf(sp, k.en);
  sp.tel.energieKlus += k.en;
  sp.klusNr++; sp.tel.klussen++;
  if (overslaan) sp.tel.overslaan++;

  let kansNu = K.kans(o);
  if (sp.vals.lidKans && sp.tier !== 'gratis') kansNu = Math.min(95, kansNu + sp.vals.lidKans);
  const ok = u.een() * 100 < kansNu;
  let buitLijn = 0;
  let netto = -vooraf;
  let wacht = T.duur('klusWacht', sp.tier, { klus: k });
  if (sp.eco) wacht *= BRON().wachtFactor(sp);

  let xp = K.xp({ klus: k, s, overslaan, gelukt: ok, uitgerust, kledingXp: o.kledingXp });
  if (sp.B && sp.t < sp.boostTot) xp *= sp.B.xpBoost.factor;

  if (ok) {
    let b = K.buit(o, u.een());
    if (sp.vals.lidBuit && sp.tier !== 'gratis') b = E.centen(b * sp.vals.lidBuit);
    sp.geld += b; sp.tel.buit += b; netto += b;
    buitLijn = b - b / LID.lijn[sp.tier];       // het deel van de buit dat de lijn van het lid gaf
    sp.tel.gelukt++;
    if (!overslaan) {
      const voor = sterrenVan(sp, i);
      sp.gelukt[i]++;
      if (sterrenVan(sp, i) !== voor) sp.lijstTrede = -1;   // nieuwe ster: de volgorde kan veranderen
    }
    sp.misOpRij = 0;
  } else {
    sp.misOpRij++;
    const bt = K.boete(o);
    if (bt.kans > 0 && u.een() < bt.kans) {
      const bedrag = Math.min(bt.bedrag, Math.max(0, sp.geld));
      sp.geld -= bedrag; sp.tel.boete += bedrag; netto -= bedrag;
    } else if (k.weggestuurd) {
      wacht = T.duur('weggestuurd', sp.tier, { klus: k });
    }
    if (k.gezondheid) sp.hp = Math.max(0, sp.hp - k.gezondheid);
    const pak = K.pakkans(o);
    if (pak > 0 && u.een() < pak && k.cel > 0) {
      const d = T.duur('cel', sp.tier, { klus: k });
      sp.celTot = Math.max(sp.celTot, sp.t + d);
      sp.vastTot = Math.max(sp.vastTot, sp.celTot);
      sp.tel.cel++; sp.tel.celSec += d;
      // beslag hooguit 3 × de hoogste buit van de klus (besluit groepseigenaar 12 dec; server/routes/klus.js BESLAG_MAX_BUIT)
      if (sp.eco) BRON().beslag(sp, 3 * E.centen(k.hi * Math.max(K.buitFactor(Object.assign({}, o, { s: 1, overslaan: false })), K.buitFactor(Object.assign({}, o, { overslaan: true })))));
    }
    if (sp.hp <= 0) {
      const d = T.duur('ziekenhuis', sp.tier);
      sp.vastTot = Math.max(sp.vastTot, sp.t + d);  // niet spelen; energie vult normaal (01 §4.1)
      sp.tel.ziekenhuis++;
      sp.hp = 50;                                   // 01 §7.6: daarna gezondheid 50
    }
  }
  // hitte zoals de server (routes/klus.js): met de rang en de hitte van nu, zodat het plafond op rang 0 en 1
  // (K.G.HITTE_ZONDER_CEL, geen cel, 01 §6.1) ook hier geldt
  sp.hitte = Math.min(K.G.HITTE[1], sp.hitte + K.hitte({ klus: k, s, overslaan, gelukt: ok, rang: o.rang, hitte: sp.hitte }));
  sp.klaar[i] = sp.t + wacht;

  // boekhouding: buit per energiepunt gemeten in W van de eigen rang, zonder de lijn van het lid (geld per klus × 1,2 / 1,4,
  // besluit 19 dec): wat overblijft, moet voor lid en gratis gelijk zijn
  sp.tel.buitNorm += (netto - buitLijn) / W(sp.rang);
  sp.tel.energieNorm += k.en;
  dagRij[0] += netto; dagRij[2] += k.en;
  sp.tel.xpKlus += xp;
  geefXp(sp, xp);
  if (sp.eco) { BRON().naKlus(sp, k, netto, ok ? Math.max(0, netto + vooraf) : 0); BRON().telBuit(sp, 'klussen', k.en, netto - buitLijn); }

  if (sp.e < 0 || !isFinite(sp.e) || !isFinite(sp.geld) || !isFinite(sp.xp)) sp.tel.fouten.push(`ongeldige stand op t=${sp.t}`);
  if (sp.geld < 0) sp.tel.fouten.push(`negatief geld op t=${sp.t}: ${sp.geld}`);
  stapTijd(sp, sp.t + BOT.klusDuur);
}

function dagBoek(sp, d) {
  while (sp.dagen.length <= d) sp.dagen.push([0, 0, 0]);
  return sp.dagen[d];
}

// Opkikker kopen als de tank leeg is (achter de grens). Het ritme bepaalt welk deel van het dagmaximum hij neemt.
function opkikker(sp) {
  if (!sp.B) return false;
  const d = spelDag(sp.t);
  if (d !== sp.opkDag) { sp.opkDag = d; sp.opkGebruikt = {}; sp.opkTotaal = 0; }
  const deel = sp.ritme.opkikkers;
  for (const o of sp.B.opkikkers.soorten) {
    // vandaag toegestaan: verdeelt deel × max over de dagen (0,5 × 1 sauna = om de dag één)
    const mag = Math.floor(o.perDag * deel * (d + 1)) - Math.floor(o.perDag * deel * d);
    const gebruikt = sp.opkGebruikt[o.id] || 0;
    if (gebruikt >= mag) continue;
    if (sp.opkTotaal + o.en > sp.B.opkikkers.dagMax) continue;
    if ((sp.opkKlaar[o.id] || 0) > sp.t) continue;
    const prijs = E.centen(o.en * sp.B.opkikkers.prijsPerPuntW * W(sp.rang));
    if (sp.geld < prijs) continue;
    sp.geld -= prijs; sp.tel.opkikkers += prijs;
    dagBoek(sp, d)[0] -= prijs;
    sp.e += o.en; sp.tel.energieOpk += o.en;
    sp.opkGebruikt[o.id] = gebruikt + 1; sp.opkTotaal += o.en;
    sp.opkKlaar[o.id] = sp.t + T.duur(o.id, sp.tier);
    return true;
  }
  return false;
}

// Dagdoelen, familieklus en contracten (achter de grens). De bot speelt ze in de loop van de dag vol en haalt ze op in
// de avond (vanaf 20:00 tot de dagwissel). De eerste dagdoelen komen pas op de avond van dag 1 (01 §3.1): die telt niet.
function doelen(sp) {
  if (!sp.B) return;
  const d = spelDag(sp.t);
  const uur = Math.floor(klokVan(sp.t) % DAG / UUR);
  if (d <= spelDag(0) || (uur < 20 && uur >= DAGWISSEL / UUR)) return;
  const X0 = sp.B.xpBuiten;
  const ty = sp.eco ? sp.eco.type : null;
  if (d !== sp.doelDag) {
    sp.doelDag = d;
    geefBuiten(sp, (ty ? Math.min(ty.doelen, X0.dagdoelen) : X0.dagdoelen) * X0.dagdoelX * X(sp.rang));
    if (sp.rang >= X0.familieVanafRang) geefBuiten(sp, X0.familieX * X(sp.rang));
  }
  // contracten: X0.contractenPerWeek per week, verspreid over de dagen in BOT.contractDagen
  const wd = ((d % 7) + 7) % 7;
  const cnr = BOT.contractDagen.indexOf(wd);
  if (sp.contractDag !== d && cnr >= 0 && cnr < (ty ? ty.contracten : X0.contractenPerWeek) && BOT.contractDagen.length === X0.contractenPerWeek) {
    sp.contractDag = d;
    geefBuiten(sp, X0.contractX * X(sp.rang));
  }
}

function boost(sp) {
  if (!sp.B) return;
  const b = LID.xpBoost[sp.tier];
  const d = spelDag(sp.t);
  if (b.per === 'dag') {
    if (d !== sp.boostDag) { sp.boostDag = d; sp.boostOver = b.aantal; }
  } else if (b.per === 'week') {
    const w = Math.floor(d / 7);
    if (w !== sp.boostDag) { sp.boostDag = w; sp.boostOver = b.aantal; }
  }
  if (sp.boostOver > 0 && sp.t >= sp.boostTot) { sp.boostOver--; sp.boostTot = sp.t + sp.B.xpBoost.duur; }
}

// Eén sessie: van `begin` tot hooguit `begin + duur`. `door` = ook wachten op energie (het eerste uur).
function sessie(sp, begin, duur, door) {
  if (sp.vastTot > begin) begin = sp.vastTot; // nog vast: de sessie begint als hij vrij is
  const eind = begin + duur;
  if (begin >= eind) return;
  naar(sp, begin);
  boost(sp);
  trainingBij(sp);
  const api = sp.eco ? {
    score: () => sp.speler.s(sp.u), potAf: (en) => potAf(sp, en), geefXp: (x) => geefXp(sp, x), geefBuiten: (x) => geefBuiten(sp, x),
    stap: (s) => stapTijd(sp, sp.t + s)
  } : null;
  if (sp.eco) BRON().voorSessie(sp, api);
  for (let veilig = 0; veilig < 5000; veilig++) {
    if (sp.t >= eind) break;
    if (sp.vastTot > sp.t) {
      if (sp.vastTot >= eind) break;
      naar(sp, sp.vastTot);
      continue;
    }
    const c = kies(sp);
    if (c) { speelKlus(sp, c); continue; }
    const lijst = lijstBij(sp);
    let minEn = Infinity;
    for (const x of lijst) if (kanBetalen(sp, x.klus) && x.klus.en < minEn) minEn = x.klus.en;
    if (sp.e < minEn) {
      if (sp.eersteLeeg === null) sp.eersteLeeg = sp.t;
      if (opkikker(sp)) continue;
      if (!door) break;
      const nodig = (minEn - sp.e) / (regenPerSec(sp) * (sp.t < T.TIMERS.energie.beginnersdagDuur ? T.TIMERS.energie.beginnersdag : 1));
      const volgende = sp.t + Math.max(1, Math.ceil(nodig));
      if (volgende >= eind) break;
      naar(sp, volgende);
      continue;
    }
    // genoeg energie, maar alles wat hij kan betalen staat op wacht: dealen (wie dealt) of wachten op de eerste die klaar is
    if (sp.eco && BRON().inSessieWacht(sp, api)) continue;
    let eerst = Infinity;
    for (const x of lijst) if (x.klus.en <= sp.e && kanBetalen(sp, x.klus) && sp.klaar[x.i] < eerst) eerst = sp.klaar[x.i];
    if (!isFinite(eerst) || eerst >= eind) break;
    naar(sp, Math.max(eerst, sp.t + 1));
  }
  sp.tel.speelSec += Math.max(0, Math.min(sp.t, eind) - begin);
  doelen(sp);
  trainingBij(sp);
  if (sp.eco) BRON().naSessie(sp, begin, Math.min(eind, Math.max(sp.t, begin)));
}

/*
 * Simuleer één speler.
 * opt = { tier: 'gratis'|'vip'|'hr', ritme: 'vast5'|'tweemaal'|'elke2uur', spel: 'mens'|'perfect'|'stamper'|'niets'|'overslaan',
 *         zaad, dagen (horizon, standaard 200), totPeetvader (stop zodra rang 19 gehaald is), alleenRegels, vals }
 * `vals` is alleen voor de tests en proeven van de poort: { lidBuit: factor, lidKans: punten, passiefI: deel van I(r) per dag,
 *   zakenNetto: factor op het netto van zaken, vrijI / laag / hoog: vermogensbelasting, opdrachtInGrens: XP van een opdracht
 *   in de daggrens, baantjeUren: plafond in uren per dag (spelerstypes, M2-25) }.
 */
function simuleer(opt) {
  const sp = nieuweSpeler(opt);
  if (!sp.ritme) throw new Error('onbekend ritme: ' + opt.ritme);
  if (!sp.speler) throw new Error('onbekende speelstijl: ' + opt.spel);
  const horizon = opt.dagen || 200;
  const uren = sp.ritme.uren;
  const duur = sp.ritme.duur || BOT.sessieMax;
  for (let dag = 0; dag < horizon; dag++) {
    for (const h of uren) {
      const begin = dag * DAG + h * UUR - START_KLOK;
      if (begin < 0) continue;
      if (begin === 0) sessie(sp, 0, BOT.eersteSessie, true);
      else sessie(sp, Math.max(begin, sp.t), duur, false);
    }
    if (sp.eco) BRON().dag(sp, dag);
    // passief inkomen: in M1 geen bron. `vals.passiefI` boekt een nepbron voor de test van de poort.
    if (sp.vals.passiefI) {
      const p = sp.vals.passiefI * E.I(sp.rang);
      const rij = dagBoek(sp, spelDag((dag + 1) * DAG - START_KLOK - 1));
      rij[1] += p; sp.tel.passief += p; sp.geld += p;
    }
    if (opt.totPeetvader && sp.rangT[R.RANGEN.length - 1] !== null) break;
  }
  if (!opt.totPeetvader) naar(sp, horizon * DAG - START_KLOK);
  return uitslag(sp);
}

function uitslag(sp) {
  return {
    tier: sp.tier,
    rangT: sp.rangT.slice(),
    rangDag: sp.rangT.map((t) => (t === null ? null : kalenderDag(t))),
    eersteLeeg: sp.eersteLeeg,
    xp: sp.xp, rang: sp.rang, geld: sp.geld,
    niveau: Object.assign({}, sp.niveau),
    tel: Object.assign({}, sp.tel, { fouten: sp.tel.fouten.slice(0, 5), aantalFouten: sp.tel.fouten.length }),
    dagen: sp.dagen.map((d) => d.slice()),
    eco: sp.eco ? ecoUitslag(sp) : null
  };
}

// Wat de poort van de laag met andere bronnen nodig heeft (economie per rang, bijverdiensten, vermogen).
function ecoUitslag(sp) {
  const e = sp.eco;
  if (e.wit < 0 || !isFinite(e.wit)) e.fouten.push('wit ongeldig: ' + e.wit);
  return {
    perRang: e.perRang.map((x) => Object.assign({}, x)),
    bijDag: e.bijDag.slice(), vermogen: e.vermogen.slice(),
    energieBuit: e.energieBuit, buitW: e.buitW, perE: JSON.parse(JSON.stringify(e.perE)),
    zaken: e.zaken.map((x) => x.z.id + ':' + x.niveau), panden: e.panden.length, woning: e.woning.id,
    fouten: e.fouten.slice(0, 5)
  };
}

module.exports = {
  BUITEN_REGELS, RITMES, SPELERS, BOT, VAARDIGHEDEN,
  maakRng, simuleer, besteKlus, verwachtNetto, kalenderDag, spelDag,
  START_KLOK, DAGWISSEL,
  // voor tests
  _intern: { nieuweSpeler, naar, stapTijd, tank, potMax, sessie, opkikker, geefBuiten, lijstBij }
};
