'use strict';
/*
 * scripts/sim/bronnen.js (pakket M2-25)
 * De laag van de simulatie bovenop de klussen (scripts/sim/economie.js): alle andere bronnen en putten die nu gebouwd
 * zijn, per spelerstype. economie.js roept de haken hieronder aan als een speler een `type` heeft; zonder type rekent het
 * model zoals in M1-04 (alleen klussen).
 *
 * Bronnen: baantjes, dealen, auto's stelen, opdrachten (huurmoord), training (in economie.js), dagdoelen en de reeks,
 * contracten, seizoen, familie (plek en kas, afdracht), zaken en panden, witwassen, bank (sparen, deposito) en beurs,
 * kleding en achtergrond, woning (tank), het casino als afvoer en de vermogensbelasting.
 *
 * Alle getallen komen uit de plek waar ze staan: gedeeld/regels, gedeeld/data en de vaste getallen die de routes
 * exporteren (server/routes/{klusje,dealen,autos,huurmoord,witwas}.js, server/lib/belasting.js). Een route wordt alleen
 * geladen om zijn getallen en zijn rekenfuncties zonder database (reken, kans, trek); er draait geen server.
 * Wat de routes (nog) niet exporteren, staat in ROUTE_ZONDER_EXPORT met de regel in de route waar het vandaan komt.
 *
 * Gedrag van de bot (geen spelregel) staat in TYPES: hoe lang en hoe vaak hij speelt, wat hij met zijn geld doet.
 * Bedragen in cent; tijd in seconden sinds registreren, zoals in economie.js.
 */

const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const r = (p) => require(path.join(ROOT, p));

const E = r('gedeeld/regels/eenheden.js');
const LID = r('gedeeld/regels/lid.js');
const T = r('gedeeld/regels/tijden.js');
const M = r('gedeeld/regels/misdaden.js');
const BANK = r('gedeeld/regels/bank.js');
const GR = r('gedeeld/grenzen.js').G;
const DOEL = r('gedeeld/data/doelen.js');
const FAM = r('gedeeld/data/families.js');
const ZAKEN = r('gedeeld/data/zaken.js');
const PANDEN = r('gedeeld/data/panden.js');
const WONINGEN = r('gedeeld/data/woningen.js');
const FONDSEN = r('gedeeld/data/fondsen.js');
const AG = r('gedeeld/data/achtergronden.js');
const KLEDING = r('gedeeld/persoon/catalogus.js');
const CASINO = r('gedeeld/casino/casino-data.js');
const BR = r('gedeeld/bronnen.js');

const WERK = r('server/routes/klusje.js');
const DEALEN = r('server/routes/dealen.js');
const AUTO = r('server/routes/autos.js');
const AUTOS = r('gedeeld/data/autos.js');
const HUUR = r('server/routes/huurmoord.js');
const WITWAS = r('server/routes/witwas.js');
const BELASTING = r('server/lib/belasting.js');
const WINKEL = r('server/routes/winkel.js');


// Geheugen voor functies uit gedeeld/ die bij elke aanroep een module opzoeken (neem/require): zelfde uitkomst, sneller.
function memo(f) { const m = new Map(); return function () { const k = Array.prototype.join.call(arguments, '|'); let v = m.get(k); if (v === undefined) { v = f.apply(null, arguments); m.set(k, v); } return v; }; }
const zaakPer = memo((id, n) => ZAKEN.netto(ZAKEN.zaak(id), n));
const zaakVerbouw = memo((id, n) => ZAKEN.verbouwPrijs(ZAKEN.zaak(id), n));
const zaakInleg = memo((id, n) => ZAKEN.inleg(ZAKEN.zaak(id), n));
const zaakWas = memo((id, n) => ZAKEN.witwasCapaciteit(ZAKEN.zaak(id), n));
const agFx = memo((id, soort, rang) => AG.fx(id, soort, rang));
const plafondWeek = memo((rang) => DOEL.plafondWeek(rang));
const plekBeloning = memo((plek, rT) => FAM.plekBeloning(plek, rT));
const contractGeld = memo((rang) => DOEL.beloningContract(rang).geld);
const trede = memo((t, rang) => DOEL.trede(t, rang));
const huurEnergie = memo((id) => HUUR.energie(HUUR.CONTRACTEN.find((c) => c.id === id)));

const MIN = T.MIN, UUR = T.UUR, DAG = T.DAG;
const W = E.W, I = E.I, X = E.X;

// Getallen uit routes die ze (nog) niet exporteren. De integrator haalt ze bij voorkeur naar gedeeld/ of exporteert ze;
// dan leest de simulatie ze daar en verdwijnt deze regel.
const ROUTE_ZONDER_EXPORT = Object.freeze({
  // server/routes/winkel.js: binnen 15 minuten zonder klus 100% terug in de geldsoort waarmee betaald is (M2-25), later
  // TERUG.deel naar de bank; met zwart kopen kan op de Lange Markt. Gelezen uit de export TERUG.
  kleding: Object.freeze({ terugVol: 1, terugLaat: WINKEL.TERUG.deel, terugMunt: WINKEL.TERUG.volMunt === 'betaald' ? 'betaald' : 'bank',
    laatMunt: WINKEL.TERUG.laatMunt, zwartKopen: true }),
  // gedeeld/data/doelen.js trede(): treden 5 tot 30 geven 0,1 × I(r); het getal staat als var in de functie.
  seizoen: Object.freeze({ tredeI: 0.1, elke: 5, tot: 30 })
});

// Gemiddelde RTP van de casinospellen (zonder het rad), uit casino-data.js (in 1/10.000).
const RTP = (() => {
  const s = CASINO.SPELLEN.filter((x) => x.id !== 'rad');
  return s.reduce((t, x) => t + x.rtp, 0) / s.length / 10000;
})();

// ---------------------------------------------------------------------------------------------------------------------
// Spelerstypes (gedrag, geen spelregel). minuten = speeltijd per dag in sessies.
//   uren      wanneer hij speelt; duur = minuten per sessie
//   spel      minigamebot uit economie.js; opkikkers = deel van het dagmaximum
//   doelen    dagdoelen per dag (alle drie geeft de bonus); contracten per week; slagen per familieperiode
//   kasTop    kans dat hij in een periode bij de tien met de meeste eer van zijn familie zit (kasuitkering)
//   kleding   deel van de kledingplafonds dat hij draagt (en koopt); casino = omzet per dag in I(r)
//   dealen    dealt als alle klussen op wacht staan; beleggen = ook de beurs (anders alleen sparen en deposito)
const TYPES = Object.freeze({
  gelegenheid: Object.freeze({
    naam: 'gelegenheidsspeler (20 min per dag)', minuten: 20, uren: [8, 20], duur: 10 * MIN, spel: 'mens', opkikkers: 0.25,
    doelen: 2, contracten: 1, slagen: 0, kasTop: 0, kleding: 0, casino: 0.02, dealen: false, beleggen: false, autos: true, huurmoord: true
  }),
  gewoon: Object.freeze({
    naam: 'gewone speler (±1 uur per dag)', minuten: 60, uren: [8, 12, 16, 20, 23], duur: 30 * MIN, spel: 'mens', opkikkers: 0.5,
    doelen: 3, contracten: 3, slagen: 1, kasTop: 0.3, kleding: 0.5, casino: 0.1, dealen: false, beleggen: false, autos: true, huurmoord: true
  }),
  fanatiek: Object.freeze({
    naam: 'fanatiekeling (4 uur per dag, alles perfect)', minuten: 240, uren: [8, 10, 12, 14, 16, 18, 20, 22, 24], duur: 27 * MIN,
    spel: 'perfect', opkikkers: 1, doelen: 3, contracten: 3, slagen: 3, kasTop: 1, kleding: 1, casino: 0.3, dealen: true,
    beleggen: true, autos: true, huurmoord: true
  })
});

// Gedrag van het familieleven van de bot: zoveel actieve leden per familie, de tien met de meeste eer delen de kas.
const FAMILIE_LEDEN = 30;

// Inkomstenbronnen en putten (sleutels in het rapport).
const BRONNEN = Object.freeze(['klussen', 'opdrachten', 'dealen', 'autos', 'baantjes', 'doelen', 'contracten', 'seizoen',
  'familie', 'zaken', 'panden', 'bank', 'beurs']);
const PUTTEN = Object.freeze(['training', 'opkikkers', 'witwassen', 'afdracht', 'beslag', 'kleding', 'woning', 'casino',
  'belasting', 'onderhoud']);
const PASSIEF = Object.freeze(['zaken', 'panden', 'bank', 'beurs']);
const BIJVERDIENST = Object.freeze(['doelen', 'contracten', 'seizoen']);

// ---------------------------------------------------------------------------------------------------------------------

function maak(sp, type) {
  const eco = {
    type,
    wit: 0,
    spaar: 0, deposito: 0, belegd: 0,
    zaken: [],            // {z, niveau}
    panden: [],           // {p, prijs}
    woning: WONINGEN.woning(WONINGEN.WN.START),
    kledingNiveau: 0,     // hoogste zeldzaamheidsband die hij gekocht heeft
    kleding: { kans: 0, buit: 0, xp: 0, en: 0, cd: 0 },
    achtergrond: AG.fx('zakkenroller', 'straat', 0),
    familie: null,
    // timers en dagtellers
    baantjeTot: 0, baantjeDag: -1, baantjeUren: 0,
    autoTot: 0, autoDag: -1, autoAantal: 0, papierenDag: -1, papieren: 0,
    huur: null, huurNieuwTot: 0,
    dealTot: 0,
    wwDag: -1, wwGedaan: {}, wwTot: {}, keesSom: 0,
    kasAnker: 0,
    bijWeek: -1, bijWeekSom: 0,
    seizoenPunten: 0, seizoenTreden: 0,
    reeks14: false, gewassen: 0,
    zakSessie: 0,
    // boekhouding: per rang per bron in cent
    perRang: Array.from({ length: E.RANGEN }, () => ({})),
    bijDag: [],           // per speldag: bijverdiensten in cent en I(rang)
    vermogen: [],         // per kalenderdag: vermogen in cent
    energieBuit: 0, buitW: 0,  // buit per energiepunt (klussen, opdrachten, dealen) in W van de rang
    perE: {},                  // idem per bron: {bron: [energie, buit in W]}
    lus: [],
    fouten: []
  };
  return eco;
}

// Buit per energiepunt in W van de rang, per bron die energie kost (klussen, opdrachten, dealen, slagen). Telt tot
// Peetvader, zoals de kernspeler van M1-04: daarna lopen stappen en vakmanschap door en zou wie sneller is (een lid) meer
// buit per punt lijken te krijgen, terwijl dat alleen voortgang is.
function telBuit(sp, bron, en, bedrag) {
  if (sp.rangT[sp.rangT.length - 1] !== null) return;
  const eco = sp.eco, x = eco.perE[bron] || (eco.perE[bron] = [0, 0]);
  const w = bedrag / W(sp.rang);
  x[0] += en; x[1] += w;
  eco.energieBuit += en; eco.buitW += w;
}

function boek(sp, bron, bedrag) {
  if (!bedrag) return;
  const pr = sp.eco.perRang[sp.rang];
  pr[bron] = (pr[bron] || 0) + bedrag;
}

const spelDag = (t) => Math.floor((t + 8 * UUR - 5 * UUR) / DAG);
const weekVan = (d) => Math.floor(d / 7);

// ---------------------------------------------------------------------------------------------------------------------
// Haken voor economie.js

function extraTank(sp) { return sp.eco.woning.tank; }
function regenFactor(sp) { return 1 + sp.eco.kleding.en / 100; }
function wachtFactor(sp) { return 1 - (sp.eco.kleding.cd + Math.max(0, sp.eco.achtergrond.eff.cd || 0)) / 100; }

// Extra invoer voor kans.js bij een klus: kleding (plafond uit de catalogus) en achtergrond (eigen soort, D58).
function klusInvoer(sp, k) {
  const kl = sp.eco.kleding;
  const ag = agFx(sp.eco.achtergrond.id, k.soort, sp.rang);
  return { kleding: kl.kans, kledingBuit: kl.buit / 100, kledingXp: kl.xp / 100, achtergrond: ag.eff.kans || 0,
    achtergrondBuit: (ag.eff.buit || 0) / 100 };
}

// Na een klus: buit (zwart) is al geboekt in sp.geld. Hier: de bron, de familieafdracht en de zak van deze sessie.
function naKlus(sp, k, netto, buit) {
  boek(sp, 'klussen', netto);
  sp.eco.zakSessie += Math.max(0, buit);
  if (buit > 0 && sp.eco.familie) {
    const a = FAM.afdracht(buit);
    sp.geld -= a.afdracht;
    boek(sp, 'afdracht', -a.afdracht);
    sp.eco.familie.afgedragen += a.afdracht;
  }
}

// Bij een arrestatie: beslag op het zwart in je zak (5%, gedeeld/bronnen.js). Wat al in de kluis of op de bank staat,
// telt niet; de bot zet zijn zwart aan het eind van elke sessie weg (de kluis kost wit, zie naSessie).
// max: het plafond bij een klus (3 × de hoogste buit, routes/klus.js); zonder max (opdracht, dealen, auto's) alleen de 5%
function beslag(sp, max) {
  let b = Math.floor(Math.min(sp.geld, sp.eco.zakSessie) * BR.B.BESLAG);
  if (typeof max === 'number' && max >= 0) b = Math.min(b, Math.floor(max));
  if (b > 0) { sp.geld -= b; sp.eco.zakSessie -= b; boek(sp, 'beslag', -b); }
}

// Voor de klussen van een sessie: de opdracht (huurmoord) en de familieslagen.
function voorSessie(sp, api) {
  const eco = sp.eco, ty = eco.type, t = sp.t;
  eco.zakSessie = 0;
  // opdracht
  if (ty.huurmoord && sp.rang >= HUUR.OPDR.VANAF_RANG) {
    if (eco.huur && eco.huur.klaar <= t) {
      const c = eco.huur.c, en = huurEnergie(c.id);
      if (sp.e >= en) {
        const s = api.score();
        const u = HUUR.reken(c, { schieten: sp.niveau.schieten, hitte: sp.hitte, hp: sp.hp }, s, sp.u.een);
        sp.e -= en;
        api.potAf(en);
        sp.tel.energieKlus += en;
        if (sp.vals.opdrachtBuit && u.buit > 0) u.buit = Math.round(u.buit * sp.vals.opdrachtBuit);   // proef: andere BUIT_W
        if (u.buit > 0) { sp.geld += u.buit; eco.zakSessie += u.buit; }
        boek(sp, 'opdrachten', u.buit);
        telBuit(sp, 'opdrachten', en, u.buit);
        sp.tel.xpOpdracht = (sp.tel.xpOpdracht || 0) + u.xp;
        // de XP van een opdracht telt mee in de daggrens van XP buiten klussen (besluit groepseigenaar 12 dec; de route
        // moet 'huurmoord' in XP_BUITEN van routes/training.js zetten). vals.opdrachtBuitenGrens: proef zonder
        if (sp.vals.opdrachtBuitenGrens) api.geefXp(u.xp); else api.geefBuiten(u.xp);
        sp.hitte = Math.min(100, sp.hitte + u.hitte);
        if (u.schade) sp.hp = Math.max(1, sp.hp - u.schade);
        if (!u.gelukt && sp.u.een() < HUUR.OPDR.PAK * (1.3 - 0.6 * s)) {
          const d = Math.min(60 * MIN, HUUR.OPDR.CEL_MIN * MIN) * LID.L[sp.tier];
          sp.celTot = Math.max(sp.celTot, t + d); sp.vastTot = Math.max(sp.vastTot, sp.celTot);
          beslag(sp);
        }
        eco.huur = null;
        eco.huurNieuwTot = t + T.duur('huurmoordNieuw', sp.tier);
        if (sp.u.een() < 0) eco.fouten.push('rng');
      }
    }
    if (!eco.huur && t >= eco.huurNieuwTot) {
      let c = null;
      for (const x of HUUR.CONTRACTEN) if (x.rang <= sp.rang && (!c || x.rang >= c.rang)) c = x;
      if (c) eco.huur = { c, klaar: t + T.duur('huurmoordVoorbereiding', sp.tier, { basis: c.voorbereiding * MIN }) };
    }
  }
  // familie: lid worden van de hoogste familie waar hij in mag; slagen in de oorlog (laatste 24 uur van de periode)
  if (sp.rang >= FAM.FAMILIES.reduce((m, f) => Math.min(m, f.vanafRang), 99)) {
    const dagen = sp.t / DAG;
    let beste = null;
    for (const f of FAM.FAMILIES) {
      if (f.vanafRang > sp.rang) continue;
      if (f.eisen) {
        const ok = f.eisen.every((e) => (e.soort === 'klussen' ? sp.tel.klussen >= e.aantal
          : e.soort === 'dagen' ? dagen >= e.dagen : e.soort === 'gewassen' ? eco.gewassen >= e.I * I(f.vanafRang) : false));
        if (!ok) continue;
      }
      if (!beste || f.vanafRang > beste.vanafRang) beste = f;
    }
    if (beste && (!eco.familie || eco.familie.f.vanafRang < beste.vanafRang) &&
      (!eco.familie || t - eco.familie.sinds >= T.duur('familieWisselen', sp.tier))) {
      eco.familie = { f: beste, sinds: t, afgedragen: 0, periode: -1, slagen: 0 };
    }
    const fm = eco.familie;
    if (fm && ty.slagen > 0) {
      const p = Math.floor(sp.t / (2 * DAG));
      if (p !== fm.periode) { fm.periode = p; fm.slagen = 0; fm.speelde = false; }
      while (fm.slagen < ty.slagen && sp.e >= FAM.F.SLAG_ENERGIE) {
        sp.e -= FAM.F.SLAG_ENERGIE; api.potAf(FAM.F.SLAG_ENERGIE); sp.tel.energieKlus += FAM.F.SLAG_ENERGIE;
        telBuit(sp, 'slagen', FAM.F.SLAG_ENERGIE, 0);
        fm.slagen++; fm.speelde = true;
      }
    }
  }
}

// Als alle klussen op wacht staan: een dealronde (alleen wie dealt). Geeft true als hij iets deed.
function inSessieWacht(sp, api) {
  const eco = sp.eco;
  if (!eco.type.dealen || sp.rang < DEALEN.DEAL.VANAF_RANG || sp.t < eco.dealTot || sp.e < DEALEN.DEAL.ENERGIE) return false;
  let p = null;
  for (const x of DEALEN.PRODUCTEN) if (x.rang <= sp.rang && (!p || x.rang > p.rang)) p = x;
  const n = DEALEN.DEAL.PER_RONDE;
  const G = DEALEN.reken.basis(p);                               // groothandel gemiddeld (factor 0,92 tot 1,08)
  const inkoop = Math.ceil(G * n);
  if (sp.geld < inkoop) return false;
  // de bot kiest de beste van de 14 buurten: verwachte hoogste buurtfactor uit B_SPREIDING (gelijk verdeeld)
  const b = DEALEN.DEAL.B_SPREIDING, nB = DEALEN.BUURTEN.length;
  const buurt = 1 - b + 2 * b * nB / (nB + 1);
  const S = DEALEN.DEAL.STRAAT * G * buurt;
  const kans = DEALEN.reken.pakkans(sp.hitte);
  sp.e -= DEALEN.DEAL.ENERGIE; api.potAf(DEALEN.DEAL.ENERGIE); sp.tel.energieKlus += DEALEN.DEAL.ENERGIE;
  sp.geld -= inkoop;
  let netto = -inkoop;
  if (sp.u.een() < kans) {
    const d = M.celstraf(p.rang, 'smokkel') * MIN * LID.L[sp.tier];
    sp.celTot = Math.max(sp.celTot, sp.t + d); sp.vastTot = Math.max(sp.vastTot, sp.celTot);
    beslag(sp);
  } else {
    const uit = DEALEN.reken.opbrengst(S, 0, n);
    sp.geld += uit; netto += uit; eco.zakSessie += uit;
    sp.hitte = Math.min(100, sp.hitte + DEALEN.DEAL.HITTE);
  }
  boek(sp, 'dealen', netto);
  telBuit(sp, 'dealen', DEALEN.DEAL.ENERGIE, netto);
  eco.dealTot = sp.t + T.duur('dealRonde', sp.tier);
  api.stap(15);
  return true;
}

// Na de klussen van een sessie (duur = de lengte van de sessie in seconden).
function naSessie(sp, begin, eind) {
  const eco = sp.eco, ty = eco.type, d = spelDag(sp.t), t = sp.t;
  // auto's stelen: een poging per wachttijd binnen de sessie, hooguit PER_DAG per dag
  if (ty.autos && sp.rang >= AUTO.AUTO.VANAF_RANG) {
    if (d !== eco.autoDag) { eco.autoDag = d; eco.autoAantal = 0; }
    if (d !== eco.papierenDag) { eco.papierenDag = d; eco.papieren = 0; }
    let tt = Math.max(begin, eco.autoTot);
    while (tt <= eind && eco.autoAantal < AUTO.AUTO.PER_DAG && sp.vastTot <= tt) {
      eco.autoAantal++;
      const k = AUTO.kans(sp.niveau.rijden, sp.hitte);
      if (sp.u.een() < k) {
        const a = AUTO.trek(sp.rang, sp.niveau.rijden, () => 1, sp.u.een);
        // met papieren (wit, witwasroute 6) zolang dat mag, anders de heler (zwart)
        if (eco.papieren < WITWAS.ROUTES.auto.PER_DAG && sp.rang >= WITWAS.ROUTES.auto.vanafRang) {
          eco.papieren++;
          const wit = AUTOS.afzet(a.waarde, 'particulier');
          if (sp.u.een() >= WITWAS.ROUTES.auto.RISICO) { eco.wit += wit; boek(sp, 'autos', wit); }
        } else {
          const z = AUTOS.afzet(a.waarde, 'heler');
          sp.geld += z; eco.zakSessie += z; boek(sp, 'autos', z);
        }
        sp.hitte = Math.min(100, sp.hitte + AUTO.AUTO.HITTE_GELUKT);
      } else {
        sp.hitte = Math.min(100, sp.hitte + AUTO.AUTO.HITTE_MISLUKT);
        if (sp.u.een() < AUTO.AUTO.PAK) {
          const dd = M.celstraf(sp.rang, 'kraak') * MIN * LID.L[sp.tier];
          sp.celTot = Math.max(sp.celTot, tt + dd); sp.vastTot = Math.max(sp.vastTot, sp.celTot);
          beslag(sp);
        }
      }
      tt += T.duur('autoStelen', sp.tier);
    }
    eco.autoTot = tt;
  }
  // baantje: een dienst die tot de volgende sessie loopt (1, 2, 4 of 8 uur), hooguit UREN_PER_DAG per speldag.
  // Leden met twee plekken krijgen geen uur meer per dag: het plafond geldt per speler (routes/klusje.js).
  if (d !== eco.baantjeDag) { eco.baantjeDag = d; eco.baantjeUren = 0; }
  if (t >= eco.baantjeTot) {
    const keuzes = WERK.WERK.UREN.slice().sort((a, b) => b - a);
    const ruimte = (sp.vals.baantjeUren || WERK.WERK.UREN_PER_DAG) - eco.baantjeUren;   // vals: proef met een ander plafond
    const uren = keuzes.find((u) => u <= ruimte);
    const b = WERK.BAANTJES.filter((x) => x.rang <= sp.rang);
    if (uren && b.length) {
      const loon = WERK.loon(sp.rang, uren, sp.tier);
      eco.wit += loon; boek(sp, 'baantjes', loon);
      eco.baantjeUren += uren; eco.baantjeTot = t + uren * UUR;
    }
  }
  // kas van zaken ophalen: wat sinds de vorige keer binnenkwam, tot de kas vol is (12 / 18 / 24 uur)
  const kasUren = Math.min((t - eco.kasAnker) / UUR, LID.kasVolUur[sp.tier]);
  eco.kasAnker = t;
  if (kasUren > 0) {
    let z = 0;
    for (const x of eco.zaken) z += zaakPer(x.z.id, x.niveau) * (1 + eco.kleding.ink / 100) * (sp.vals.zakenNetto || 1);
    const zk = Math.floor(z * kasUren / 24);
    if (zk > 0) { eco.wit += zk; boek(sp, 'zaken', zk); passief(sp, zk); }
  }
  witwassen(sp);
  besteden(sp);
}

function passief(sp, x) {
  const d = spelDag(sp.t);
  while (sp.dagen.length <= d) sp.dagen.push([0, 0, 0]);
  sp.dagen[d][1] += x;
}

// Zwart wit maken: houdt een buffer voor training, opkikkers en inleg; de rest via de goedkoopste route met ruimte.
function witwassen(sp) {
  const eco = sp.eco, d = spelDag(sp.t), lk = LID.witwasPlafond[sp.tier];
  if (d !== eco.wwDag) { eco.wwDag = d; eco.wwGedaan = {}; }
  const buffer = 0.3 * I(sp.rang);
  let over = sp.geld - buffer;
  if (over < WITWAS.ROUTES.kees.PLAFOND_I * 0) return;
  const R = WITWAS.ROUTES;
  const handel = Math.min(R.zaak.HANDEL_MAX, R.zaak.HANDEL_PER_NIVEAU * 0);
  const zaakNetto = eco.zaken.reduce((s, x) => s + zaakWas(x.z.id, x.niveau), 0);
  const routes = [
    { id: 'zaak', kosten: Math.max(WITWAS.KOSTEN_MIN, R.zaak.KOSTEN - handel), risico: R.zaak.CONTROLE * 0.5 * R.zaak.BESLAG,
      plafond: zaakNetto * lk, vanaf: R.zaak.vanafRang },
    { id: 'crypto', kosten: Math.max(WITWAS.KOSTEN_MIN, R.crypto.OPSLAG + R.crypto.BEURS), risico: R.crypto.RISICO * R.crypto.BOETE,
      plafond: R.crypto.PLAFOND_I * I(sp.rang) * lk, vanaf: R.crypto.vanafRang },
    { id: 'kees', kosten: Math.max(R.kees.KOSTEN_LAAGST, R.kees.KOSTEN - R.kees.BAND_STAP * Math.floor(eco.keesSom / (R.kees.BAND_SOM_I * I(sp.rang)))),
      risico: R.kees.RISICO * R.kees.TERUG, plafond: R.kees.PLAFOND_I * I(sp.rang) * lk, vanaf: R.kees.vanafRang }
  ].filter((x) => sp.rang >= x.vanaf && x.plafond > 0 && sp.t >= (eco.wwTot[x.id] || 0))
    .sort((a, b) => (a.kosten + a.risico) - (b.kosten + b.risico));
  for (const x of routes) {
    if (over <= 0) break;
    const al = eco.wwGedaan[x.id] || 0;
    const n = Math.floor(Math.min(over, x.plafond - al));
    if (n < 10000) continue;                         // BEDRAG_MIN € 100
    sp.geld -= n; over -= n;
    eco.wwGedaan[x.id] = al + n;
    let wit = Math.floor(n * (1 - x.kosten));
    wit = Math.min(wit, Math.floor(n * GR.WITWAS_MAX_DEEL));
    if (sp.u.een() < x.risico / Math.max(1e-9, x.id === 'zaak' ? R.zaak.BESLAG : x.id === 'crypto' ? R.crypto.BOETE : R.kees.TERUG)) {
      wit = Math.floor(wit * (1 - (x.id === 'zaak' ? R.zaak.BESLAG : x.id === 'crypto' ? R.crypto.BOETE : R.kees.TERUG)));
    }
    if (x.id === 'kees') eco.keesSom += n;
    eco.wit += wit;
    eco.gewassen = (eco.gewassen || 0) + wit;
    boek(sp, 'witwassen', wit - n);
    eco.wwTot[x.id] = sp.t + T.duur(R[x.id].timer, sp.tier);
  }
}

// Wit besteden: woning, kleding, zaken, panden, dan sparen, deposito en (fanatiek) beleggen.
function besteden(sp) {
  const eco = sp.eco, ty = eco.type, Ir = I(sp.rang);
  const reserve = 0.05 * Ir;
  // woning: de beste die open is, kopen als hij twee keer de prijs heeft (tank en herstel)
  for (const w of WONINGEN.WONINGEN) {
    if (w.rang > sp.rang || w.tank <= eco.woning.tank || (w.tier && w.tier !== sp.tier)) continue;
    if (eco.wit >= 2 * w.koop) {
      const terug = eco.woning.koop ? WONINGEN.terug(eco.woning) : 0;
      eco.wit -= w.koop - terug; boek(sp, 'woning', -(w.koop - terug));
      eco.woning = w;
    }
  }
  // kleding: een outfit per zeldzaamheidsband (12 plekken × deel), effect = deel × plafond
  if (ty.kleding > 0) {
    const banden = ['O', 'Z', 'E'];
    for (let i = 0; i < banden.length; i++) {
      const z = KLEDING.ZELDZAAMHEID[banden[i]];
      if (eco.kledingNiveau > i || sp.rang < z.rang[0]) continue;
      const prijs = Math.round(Math.round(12 * ty.kleding) * z.f * I(z.rang[0]));
      if (eco.wit < 2 * prijs) break;
      eco.wit -= prijs; boek(sp, 'kleding', -prijs);
      eco.kledingNiveau = i + 1;
      const P = KLEDING.PLAFOND;
      const f = ty.kleding * Math.min(1, (i + 1) / 2);   // vanaf Zeldzaam het volle deel
      eco.kleding = { kans: f * P.kans, buit: f * P.buit, xp: f * P.xp, en: f * P.en, cd: f * P.cd, ink: f * P.ink };
    }
  }
  // zaken: kopen of verbouwen met de hoogste opbrengst per euro, tot 9
  for (let veilig = 0; veilig < 30; veilig++) {
    let beste = null;
    for (const z of ZAKEN.ZAKEN) {
      if (z.rang > sp.rang) continue;
      const heb = eco.zaken.find((x) => x.z.id === z.id);
      if (!heb) {
        if (eco.zaken.length >= ZAKEN.Z.MAX) {
          // vervangen: de slechtste verkopen (60% terug) als de nieuwe dat binnen 30 dagen terugverdient
          const slecht = eco.zaken.slice().sort((a, b) => zaakPer(a.z.id, a.niveau) - zaakPer(b.z.id, b.niveau))[0];
          const winst = zaakPer(z.id, 1) - zaakPer(slecht.z.id, slecht.niveau);
          const kost = z.prijs - ZAKEN.verkoop(zaakInleg(slecht.z.id, slecht.niveau));
          if (winst > 0 && kost < 30 * winst) {
            const roi = winst / Math.max(1, kost);
            if (!beste || roi > beste.roi) beste = { roi, prijs: kost, doe: () => { eco.zaken.splice(eco.zaken.indexOf(slecht), 1); eco.zaken.push({ z, niveau: 1 }); } };
          }
          continue;
        }
        const roi = zaakPer(z.id, 1) / z.prijs;
        if (!beste || roi > beste.roi) beste = { roi, prijs: z.prijs, doe: () => eco.zaken.push({ z, niveau: 1 }) };
      } else if (heb.niveau < ZAKEN.Z.NIVEAU_MAX) {
        const n = heb.niveau + 1, prijs = zaakVerbouw(z.id, n);
        const roi = (zaakPer(z.id, n) - zaakPer(z.id, heb.niveau)) / prijs;
        if (!beste || roi > beste.roi) beste = { roi, prijs, doe: () => { heb.niveau = n; } };
      }
    }
    if (!beste || beste.roi < 0.01 || eco.wit - reserve < beste.prijs) break;
    eco.wit -= beste.prijs; boek(sp, 'zakenInleg', -beste.prijs);
    beste.doe();
  }
  // panden: netto 0,56% per dag; kopen als er na de zaken nog ruim geld is
  for (const p of PANDEN.PANDEN.slice().reverse()) {
    if (p.rang > sp.rang || eco.panden.length >= PANDEN.P.MAX || eco.panden.find((x) => x.p.id === p.id)) continue;
    const prijs = PANDEN.prijs(p, 1), kost = prijs + PANDEN.overdracht(prijs);
    if (eco.wit - reserve - 2 * Ir < kost) continue;
    eco.wit -= kost; boek(sp, 'onderhoud', -PANDEN.overdracht(prijs)); boek(sp, 'pandenInleg', -prijs);
    eco.panden.push({ p, prijs });
  }
  // de rest: spaar tot 10 × I, deposito tot 15 × I, beleggen tot 20 × I (fanatiek); een buffer blijft op de bank
  let vrij = eco.wit - 2 * Ir;
  if (vrij > 0 && sp.rang >= BANK.DEPOSITO.vanafRang) {
    const n = Math.min(vrij, BANK.DEPOSITO.plafondI * Ir - eco.deposito);
    if (n >= BANK.DEPOSITO.min) { eco.deposito += n; eco.wit -= n; vrij -= n; }
  }
  if (vrij > 0 && ty.beleggen) {
    const n = Math.min(vrij, FONDSEN.M.PLAFOND_TOTAAL_I * Ir - eco.belegd);
    if (n > 0) { eco.belegd += n; eco.wit -= n; vrij -= n; }
  }
  if (vrij > 0 && sp.rang >= BANK.SPAAR.vanafRang) {
    const n = Math.min(vrij, BANK.SPAAR.plafondI * Ir - eco.spaar);
    if (n > 0) { eco.spaar += n; eco.wit -= n; }
  }
}

// Verwachte opbrengst per dag van de beurs voor een gespreide portefeuille die 14 dagen vastgehouden wordt: mu plus
// dividend na bronheffing, min de kosten van kopen en verkopen verdeeld over de houdtijd. Alleen fondsen (geen crypto).
function beursPerDag(rang) {
  const f = FONDSEN.FONDSEN.filter((x) => x.soort === 'aandeel' || x.soort === 'obligatie' || x.soort === 'grondstof')
    .filter((x) => (x.vanafRang || 0) <= rang && x.handel !== false);
  if (!f.length) return 0;
  const houd = 14;
  return f.reduce((s, x) => s + x.model.mu + x.dividend * (1 - FONDSEN.M.BRONHEFFING) - 2 * x.kosten / houd, 0) / f.length;
}

// Eén keer per speldag (aan het eind van de dag): bank, beurs, panden, belasting, doelen, contracten, seizoen, familie,
// casino en het vermogen.
function dag(sp, dagNr) {
  const eco = sp.eco, ty = eco.type, Ir = I(sp.rang);
  // bank: sparen (laagste saldo; de bot laat het staan) en deposito (14 dagen, rente per dag uitgesmeerd)
  const sp1 = Math.floor(Math.min(eco.spaar, BANK.SPAAR.plafondI * Ir) * BANK.SPAAR.rente * (1 - BANK.BRONHEFFING));
  const dp = Math.floor(eco.deposito * BANK.DEPOSITO.looptijden[14] / 10000 / 14 * (1 - BANK.BRONHEFFING));
  if (sp1 + dp > 0) { eco.wit += sp1 + dp; boek(sp, 'bank', sp1 + dp); passief(sp, sp1 + dp); }
  // beurs (verwachte waarde)
  if (eco.belegd > 0) {
    const b = Math.floor(eco.belegd * beursPerDag(sp.rang));
    eco.belegd += b; boek(sp, 'beurs', b); passief(sp, b);
  }
  // panden: huur min onderhoud min belasting, naar de bank
  let pk = 0;
  for (const x of eco.panden) pk += PANDEN.nettoPerDag(x.prijs);
  if (pk > 0) { eco.wit += pk; boek(sp, 'panden', pk); passief(sp, pk); }
  // vermogensbelasting over wit vermogen
  const witV = eco.wit + eco.spaar + eco.deposito + eco.belegd + eco.panden.reduce((s, x) => s + x.prijs, 0) +
    eco.zaken.reduce((s, x) => s + ZAKEN.verkoop(zaakInleg(x.z.id, x.niveau)), 0);
  // sp.vals.vrijI / laag / hoog: alleen voor proeven met de poort (wat als de vermogensbelasting anders was)
  const BB = BELASTING.B, vI = sp.vals.vrijI != null ? sp.vals.vrijI : BB.VRIJ_I;
  const bel = sp.vals.vrijI == null && sp.vals.laag == null ? BELASTING.bedrag(witV, sp.rang)
    : Math.floor(Math.max(0, Math.min(witV, BB.GRENS_I * Ir) - vI * Ir) * (sp.vals.laag || BB.LAAG) + Math.max(0, witV - BB.GRENS_I * Ir) * (sp.vals.hoog || BB.HOOG));
  if (bel > 0) { neemWit(sp, bel); boek(sp, 'belasting', -bel); }
  // casino als afvoer: omzet × (1 − RTP), met zwart, vanaf Loopjongen
  if (ty.casino > 0 && sp.rang >= 2) {
    const v = Math.min(sp.geld, Math.floor(ty.casino * Ir * (1 - RTP)));
    if (v > 0) { sp.geld -= v; boek(sp, 'casino', -v); }
  }
  // dagdoelen, contracten, seizoen en reeks: wit, samen onder het weekplafond van gedeeld/data/doelen.js
  bijverdiensten(sp, dagNr);
  // familie: plek per periode (alleen wie een slag speelde) en de kas (de tien met de meeste eer)
  const fm = eco.familie;
  if (fm && dagNr % 2 === 1) {
    if (fm.speelde) {
      const plek = 1 + Math.floor(sp.u.een() * FAM.FAMILIES.length);
      const b = plekBeloning(plek, fm.f.vanafRang);
      if (b > 0) { sp.geld += b; boek(sp, 'familie', b); }
    }
    if (ty.kasTop > 0 && sp.u.een() < ty.kasTop) {
      // de kas van een periode: 70% van de afdracht van FAMILIE_LEDEN leden, gedeeld door de top tien
      const kas = (1 - FAM.F.PUT) * fm.afgedragen * FAMILIE_LEDEN / FAM.F.KAS_TOP;
      const b = Math.floor(kas);
      if (b > 0) { sp.geld += b; boek(sp, 'familie', b); }
    }
    fm.afgedragen = 0;
    fm.speelde = false;
  }
  // vermogen
  eco.vermogen[dagNr] = vermogen(sp);
}

function vermogen(sp) {
  const eco = sp.eco;
  return sp.geld + eco.wit + eco.spaar + eco.deposito + eco.belegd + eco.panden.reduce((s, x) => s + x.prijs, 0) +
    eco.zaken.reduce((s, x) => s + ZAKEN.verkoop(zaakInleg(x.z.id, x.niveau)), 0);
}

function neemWit(sp, x) {
  const eco = sp.eco;
  for (const k of ['wit', 'spaar', 'deposito', 'belegd']) {
    const n = Math.min(x, eco[k]); eco[k] -= n; x -= n;
    if (x <= 0) return;
  }
  if (x > 0) sp.geld = Math.max(0, sp.geld - x);
}

function bijverdiensten(sp, dagNr) {
  const eco = sp.eco, ty = eco.type, G = DOEL.G, Ir = I(sp.rang);
  // de eerste dagdoelen komen op de avond van dag 1 (01 §3.1)
  if (dagNr < 1) { eco.bijDag[dagNr] = { geld: 0, I: Ir }; return; }
  const wk = weekVan(dagNr);
  if (wk !== eco.bijWeek) { eco.bijWeek = wk; eco.bijWeekSom = 0; }
  const plafond = plafondWeek(sp.rang);
  const ruimte = () => Math.max(0, plafond - eco.bijWeekSom);
  let geld = 0;
  const geef = (bron, x) => { const n = Math.min(ruimte(), Math.floor(x)); if (n > 0) { eco.bijWeekSom += n; geld += n; eco.wit += n; boek(sp, bron, n); } };
  const n = Math.min(G.DOELEN_PER_DAG, ty.doelen);
  for (let i = 0; i < n; i++) geef('doelen', E.centen(G.DOEL_I * Ir));
  let punten = n * G.DOEL_PUNTEN;
  if (n === G.DOELEN_PER_DAG) { geef('doelen', E.centen(G.ALLE_I * Ir)); punten += G.ALLE_PUNTEN; }
  // reeks: 14 dagen op rij met een doel → 0,3 × I(r), één keer
  const mp = DOEL.MIJLPALEN.find((m) => m.soort === 'geld');
  if (!eco.reeks14 && n > 0 && dagNr >= mp.dagen) { eco.reeks14 = true; geef('doelen', mp.I * Ir); }
  // contracten: op dag 2, 4 en 6 van de week (zoals economie.js), hooguit ty.contracten per week
  const wd = ((dagNr % 7) + 7) % 7;
  const nr = [1, 3, 5].indexOf(wd);
  if (nr >= 0 && nr < ty.contracten) {
    geef('contracten', contractGeld(sp.rang));
    punten += G.CONTRACT_PUNTEN + (nr === G.CONTRACT_KIES - 1 ? G.CONTRACT_ALLE_PUNTEN : 0);
  }
  // seizoen: 8 weken vanaf de dag van registreren; inhaalbonus uit doelen.js
  const S = ROUTE_ZONDER_EXPORT.seizoen;
  const sw = dagNr % (G.SEIZOEN_WEKEN * 7);
  if (sw === 0) { eco.seizoenPunten = 0; eco.seizoenTreden = 0; }
  eco.seizoenPunten += DOEL.seizoenPunten(punten, eco.seizoenPunten, 1 + Math.floor(sw / 7));
  const treden = Math.min(G.TREDEN, Math.floor(eco.seizoenPunten / G.TREDE_PUNTEN));
  for (let tr = eco.seizoenTreden + 1; tr <= treden; tr++) {
    const b = trede(tr, sp.rang);
    if (b && b.geld) geef('seizoen', b.geld);
  }
  eco.seizoenTreden = treden;
  eco.bijDag[dagNr] = { geld, I: Ir, week: wk, plafond };
  if (S.tredeI <= 0) eco.fouten.push('seizoen');
}

// ---------------------------------------------------------------------------------------------------------------------
// De lussen: verwachte opbrengst per ronde als deel van de inleg, uit de getallen van de routes en gedeeld/.
// Elke lus: { id, naam, ev (deel van de inleg per ronde), begrensd (tekst als hij alleen binnen een plafond loont) }.

function lussen() {
  const uit = [];
  const add = (id, naam, ev, uitleg, begrensd) => uit.push({ id, naam, ev, uitleg, begrensd: begrensd || null });
  // heen en weer handelen op de beurs: kopen en meteen verkopen
  const kf = FONDSEN.KOSTEN || { fonds: 0.005, crypto: 0.01 };
  add('beurs-fonds', 'fonds kopen en meteen verkopen', -2 * kf.fonds, '2 × kosten (gedeeld/data/fondsen.js KOSTEN)');
  add('beurs-crypto', 'crypto kopen en meteen verkopen', -2 * kf.crypto, '2 × kosten');
  // een dag vasthouden: hoogste mu plus dividend min de kosten
  let hoog = null;
  for (const f of FONDSEN.FONDSEN) {
    if (!f.model || typeof f.model.mu !== 'number' || f.handel === false) continue;
    const ev = f.model.mu + (f.dividend || 0) * (1 - FONDSEN.M.BRONHEFFING) - 2 * f.kosten;
    if (!hoog || ev > hoog.ev) hoog = { ev, id: f.id };
  }
  add('beurs-dag', `een dag vasthouden en verkopen (beste: ${hoog.id})`, hoog.ev, 'mu + dividend × 0,8 − 2 × kosten');
  // dealen: inkopen bij de groothandel en terugverkopen
  add('deal-terug', 'dealwaar kopen en terugverkopen aan de groothandel', DEALEN.DEAL.TERUG - 1, 'TERUG × min(G, inkoop) (routes/dealen.js)');
  // kleding: kopen en binnen 15 minuten terug (100%) of later (25%)
  const KL = ROUTE_ZONDER_EXPORT.kleding;
  add('kleding-terug', 'kleding kopen en binnen 15 minuten terugverkopen', KL.terugVol - 1, 'routes/winkel.js terugVoor');
  // zaken en panden: kopen en verkopen
  add('zaak-terug', 'zaak kopen en verkopen', ZAKEN.Z.VERKOOP - 1, 'zaken.js VERKOOP');
  const houd = T.TIMERS.vastgoedHouden.s / DAG;
  const pandDag = (PANDEN.P.HUUR - PANDEN.P.ONDERHOUD) * (1 - PANDEN.P.BELASTING);
  add('pand-terug', `pand kopen, ${houd} dagen houden en verkopen`, -PANDEN.P.OVERDRACHT - PANDEN.P.NOTARIS + houd * pandDag,
    'overdracht + notaris − huur over de houdtijd (koers gemiddeld vlak)');
  add('auto-terug', 'auto kopen en met papieren verkopen', AUTOS.A.PARTICULIER - 1, 'autos.js PARTICULIER');
  // lenen en sparen of beleggen (per dag)
  const lb = BANK.LENING.bank.rente, lw = BANK.LENING.woeker.rente;
  const spaar = BANK.SPAAR.rente * (1 - BANK.BRONHEFFING);
  const depo = BANK.DEPOSITO.looptijden[14] / 10000 / 14 * (1 - BANK.BRONHEFFING);
  let beurs = -Infinity;
  for (const f of FONDSEN.FONDSEN) if (f.model && typeof f.model.mu === 'number' && f.handel !== false && f.soort !== 'munt') beurs = Math.max(beurs, f.model.mu + (f.dividend || 0) * (1 - FONDSEN.M.BRONHEFFING));
  const pandNetto = pandDag + (PANDEN.STADSDELEN ? 0.0003 : 0);
  add('lenen-sparen', 'lenen bij de bank en sparen (per dag)', spaar - lb, 'spaarrente na bronheffing − leenrente');
  add('lenen-deposito', 'lenen bij de bank en vastzetten (per dag)', depo - lb, 'deposito 14 dagen na bronheffing − leenrente (en: met een lening geen nieuw deposito)');
  add('lenen-beurs', 'lenen bij de bank en beleggen (per dag, beste fonds)', beurs - lb, 'mu + dividend − leenrente');
  add('lenen-pand', 'lenen bij de bank en een pand kopen (per dag)', pandNetto - lb, 'huur netto + indexgroei − leenrente');
  const zaakBest = Math.max(...ZAKEN.ZAKEN.map((z) => zaakPer(z.id, 1) / z.prijs));
  add('lenen-zaak', 'lenen bij de bank voor een zaak (per dag)', zaakBest - lb, 'netto per dag / prijs − leenrente',
    `begrensd: 9 zaken voor iedereen, lening 40% van het onderpand, 1 tegelijk (01 §9.3 "lenen voor een zaak loont")`);
  add('woeker-zaak', 'lenen bij de woekeraar voor een zaak (per dag)', zaakBest - lw, 'netto per dag / prijs − woekerrente',
    `begrensd: 3 × I(r), 7 dagen, 1 tegelijk, 9 zaken`);
  // witwassen in een kring: zwart → wit (goedkoopste route) → zwart (auto kopen met wit en bij de heler verkopen)
  const ww = Math.min(WITWAS.ROUTES.kassa.KOSTEN, WITWAS.KOSTEN_MIN);
  const witNaarZwart = AUTOS.A.HELER;      // auto met wit kopen, heler betaalt 70% zwart
  add('kring-auto', 'zwart wassen, met het wit een auto kopen, die bij de heler verkopen', (1 - ww) * witNaarZwart - 1,
    '(1 − 12%) × heler 70%');
  add('kring-kleding', 'zwart wassen, met het wit kleding kopen, terugverkopen', (1 - ww) * KL.terugVol - 1, 'wit blijft wit');
  // casino: elke inzet verliest gemiddeld
  const rtpMax = Math.max(...CASINO.SPELLEN.filter((x) => x.id !== 'rad').map((x) => x.rtp)) / 10000;
  add('casino', 'casino (hoogste RTP)', rtpMax - 1, 'casino-data.js rtp');
  // opkikkers: energie kopen voor 0,5 × W per punt; levert een klus op (± W per punt): bewust, begrensd
  add('opkikkers', 'energie kopen en met klussen terugverdienen', 1 / BR.OPKIKKERS.PRIJS_PER_PUNT_W - 1,
    'opbrengst W per punt / prijs 0,5 W per punt − 1', `begrensd: ${BR.OPKIKKERS.DAG_MAX} energie per dag (01 §4.1 "een put die meeschaalt")`);
  return uit;
}

// De wegen van zwart naar wit en wat ze minstens kosten (deel van het zwart). FEITEN §4: nooit onder 12%.
function witwasWegen() {
  const R = WITWAS.ROUTES;
  const KL = ROUTE_ZONDER_EXPORT.kleding;
  const uit = [
    { id: 'zaak', naam: 'eigen zaak', kosten: Math.max(WITWAS.KOSTEN_MIN, R.zaak.KOSTEN - R.zaak.HANDEL_MAX) },
    { id: 'kees', naam: 'Ome Kees', kosten: R.kees.KOSTEN_LAAGST },
    { id: 'kassa', naam: 'fiches wisselen', kosten: R.kassa.KOSTEN },
    { id: 'crypto', naam: 'crypto', kosten: Math.max(WITWAS.KOSTEN_MIN, R.crypto.OPSLAG + R.crypto.BEURS) },
    { id: 'vastgoed', naam: 'vastgoed onder de tafel', kosten: R.vastgoed.KOSTEN },
    { id: 'auto', naam: 'auto met papieren', kosten: R.auto.KOSTEN },
    { id: 'auto-gestolen', naam: 'gestolen auto naar de particulier (heler zou 70% zwart geven)', kosten: 1 - AUTOS.A.PARTICULIER / 1 },
    { id: 'kleding', naam: `kleding met zwart kopen (Lange Markt), binnen 15 minuten terug (${KL.terugMunt === 'bank' ? 'naar de bank' : 'in dezelfde geldsoort: geen weg naar wit'})`,
      kosten: KL.zwartKopen && KL.terugMunt === 'bank' ? 1 - KL.terugVol : 1 },
    { id: 'kleding-laat', naam: 'kleding met zwart kopen, later terug naar de bank', kosten: KL.zwartKopen && KL.laatMunt === 'bank' ? 1 - KL.terugLaat : 1 }
  ];
  return uit;
}

module.exports = {
  TYPES, BRONNEN, PUTTEN, PASSIEF, BIJVERDIENST, ROUTE_ZONDER_EXPORT, RTP, FAMILIE_LEDEN,
  maak, telBuit, extraTank, regenFactor, wachtFactor, klusInvoer, naKlus, beslag, voorSessie, inSessieWacht, naSessie, dag,
  vermogen, beursPerDag, lussen, witwasWegen, spelDag
};
