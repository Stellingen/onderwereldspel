#!/usr/bin/env node
'use strict';
/*
 * scripts/sim/balans.js (pakket M1-04, uitgebreid in M2-25 tot de balanspoort over het hele klikspel)
 * De balansbots en de poort. Rekent spelers met verschillende speelstijlen en lidmaatschappen dag voor dag door
 * (scripts/sim/economie.js) op een vast zaad, legt de uitkomst naast de vaste regels en stopt met exitcode 1 als er bij
 * `--streng` één breekt.
 *
 *   node scripts/sim/balans.js [--streng] [--zaad 7] [--bots 16] [--stijlbots 8] [--kernen 2] [--json uit.json]
 *                              [--alleen-regels] [--snel] [--vals lidBuit=1.1,lidKans=5,passiefI=2]
 *
 * Vaste regels (bron tussen haakjes):
 *   tempo        Peetvader gratis tussen dag 80 en 90; VIP 1,15-1,30× en High roller 1,35-1,55× zo snel (01 test 4)
 *   vaker        om de 2 uur kijken hooguit 5% sneller dan 5 keer per dag (01 test 4)
 *   eerste-uur   rang 1 vóór de eerste lege tank en binnen 25 min, rang 2 binnen 60 min, rang 3 op de eerste dag
 *                (01 §3.1, test 4 en 15; rangen.js)
 *   lid-buit     een lid haalt niet meer buit per energiepunt (in W van zijn rang) dan een gratis speler (01 §0.10, C);
 *                bij perfect spel 3% marge voor het tempo-effect van de kortere wachttijd (besluit groepseigenaar)
 *   passief      passief < netto actief na dag 60 (01 test 5) en passief ≤ 1,5 × actief (advies 10, I5)
 *   promotie     de beste klus levert na een promotie (en na elke stap) nooit minder per energiepunt (01 §3, test 2)
 *   beste-klus   de beste klus levert bij s = 0,6 tussen 0,8 en 1,3 × W(r) per energiepunt (01 test 2)
 *   spelen       overslaan 30-45% minder dan s = 0,6 (straat vanaf rang 2, kraak, geweld); perfect 20-40% meer, smokkel
 *                tot 60% (01 test 3)
 *   uurinkomen   U(r+1) / U(r) ≤ 1,6 (advies 10, I5)
 *   stampen      stampen, niets doen en overslaan leveren minder buit per energiepunt dan gewoon spelen; perfect meer
 *                (02-techniek/08, advies 10 route 26)
 *   invarianten  geen negatief geld, geen NaN (advies 10, I1 en route 45)
 *
 * De balanspoort over het hele klikspel (M2-25; doelen in gedeeld/balans.js, bronnen in scripts/sim/bronnen.js). Negen
 * spelerstypes: gratis, VIP en High roller, elk als gelegenheidsspeler (20 min), gewone speler (±1 uur) en fanatiekeling
 * (4 uur, perfect), met alle bronnen die gebouwd zijn:
 *   eco-tempo     dag van Peetvader per type (gewone speler: FEITEN §2; de andere als verhouding)
 *   aandeel       geen bron behalve klussen boven AANDEEL_MAX van het inkomen in een fase; klussen minstens KLUS_MIN
 *   eco-lid-buit  een lid haalt per energiepunt (klussen, opdrachten, dealen) hooguit TOLERANTIE meer dan gratis
 *   bijverdienst  dagdoelen, reeks, contracten en seizoen samen onder het plafond (doelen.js PLAFOND_DEEL × I(r))
 *   lus-*         geen geldlus met een positieve verwachte opbrengst (tenzij begrensd, met de reden erbij)
 *   witwas-min    geen weg van zwart naar wit onder 12% (grenzen.js WITWAS_MAX_DEEL)
 *   geldband      vermogen van de gewone speler ≤ RUIMTE × de band van 01 §12.2, fanatiek ≤ RUIMTE_FANATIEK × de band,
 *                 en de groei tussen twee banddagen niet sneller dan RUIMTE × die van de band
 *   eco-invarianten  geen negatief of ongeldig saldo
 *   --eco-bots N (standaard 4), --eco-dagen N (standaard 365), --zonder-eco; --stijlen eco draait alleen de types.
 * Verschillen tussen groepen tellen pas als ze groter zijn dan 4 standaardfouten; banden gelden voor het gemiddelde.
 * Alles draait op een vast zaad: dezelfde opdracht geeft altijd dezelfde uitslag.
 */

const os = require('os');
const fs = require('fs');
const path = require('path');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');

const S = require('./economie.js');
const BRON = require('./bronnen.js');
const BAL = require(path.join(__dirname, '..', '..', 'gedeeld', 'balans.js'));
const DOEL = require(path.join(__dirname, '..', '..', 'gedeeld', 'data', 'doelen.js'));
const GRENZEN = require(path.join(__dirname, '..', '..', 'gedeeld', 'grenzen.js')).G;
const TYPES = Object.keys(BRON.TYPES);
const REGELS = path.join(__dirname, '..', '..', 'gedeeld', 'regels');
const E = require(path.join(REGELS, 'eenheden.js'));
const R = require(path.join(REGELS, 'rangen.js'));
const M = require(path.join(REGELS, 'misdaden.js'));
const LID = require(path.join(REGELS, 'lid.js'));

const TIERS = LID.tiers;               // ['gratis', 'vip', 'hr']
const TOP = R.RANGEN.length - 1;       // Peetvader
const SIGMA = 4;                        // grens in standaardfouten

// De grenzen van de vaste regels. Bron per regel in de kop van dit bestand.
const GRENS = Object.freeze({
  // kernspeler (alleen klussen, M1-04): 80 tot 95. Sinds M2-25 is de gewone speler van FEITEN §2 het spelerstype
  // `gewoon` met alle bronnen (82 tot 88, gedeeld/balans.js); de XP-tabel is daarop bijgesteld (× 1,07 vanaf Dief), dus
  // de kernspeler zonder opdrachten, kleding en woning is iets trager.
  peetvaderGratis: [80, 95],
  // Lijn van het lidmaatschap (besluit 19 dec): geld × 1,2 / 1,4, XP per klus gelijk, energie × 1,1 / 1,2. Een lid haalt de
  // top niet meer dan ongeveer een derde sneller; de ondergrens volgt de energie (gemeten kern 1,07 en 1,13;
  // docs/revamp/bouw/lid-lijn.md). Was 1,15-1,30 en 1,35-1,55 bij energie 125 en 150%.
  sneller: Object.freeze({ vip: [1.05, 1.25], hr: [1.10, 1.35] }),
  vakerMax: 1.05,
  rang1Min: 15, rang2Min: 60,      // M2-25: rang 1 binnen 15 minuten (was 25; speltest eerste uur)
  passiefNaDag: 60, passiefMax: 1, passiefActiefMax: 1.5,
  besteKlus: [0.8, 1.3],
  // Perfect spel: een lid mag tot 3% meer buit per energiepunt halen. Dat is tempo, geen gekochte buit: met de kortere
  // wachttijd staat de beste klus vaker klaar. Een directe buit- of kansfactor per lidmaatschap blijft verboden; de
  // kernspeler en de andere stijlen houden de strenge toets zonder marge (besluit groepseigenaar).
  lidBuitTempoPerfect: 0.03,
  overslaan: [0.55, 0.70], perfect: [1.20, 1.40], perfectSmokkel: [1.20, 1.60],
  uurGroeiMax: 1.6
});

// Speelstijlen: ritme en minigamebot. `kern` is de speler waar de tempotabel van 01 §3 voor geldt.
const STIJLEN = Object.freeze([
  { id: 'kern', naam: '5 keer per dag, gewoon spel', ritme: 'vast5', spel: 'mens', keuze: 'geld' },
  { id: 'af-en-toe', naam: '2 keer per dag, gewoon spel', ritme: 'tweemaal', spel: 'mens', keuze: 'geld' },
  { id: 'vaker', naam: 'om de 2 uur, gewoon spel', ritme: 'elke2uur', spel: 'mens', keuze: 'geld' },
  { id: 'rangjager', naam: '5 keer per dag, kiest de klus met de meeste XP', ritme: 'vast5', spel: 'mens', keuze: 'xp' },
  { id: 'perfect', naam: '5 keer per dag, perfect spel', ritme: 'vast5', spel: 'perfect', keuze: 'geld' },
  { id: 'stamper', naam: '5 keer per dag, stampt op alle toetsen', ritme: 'vast5', spel: 'stamper', keuze: 'geld' },
  { id: 'niets', naam: '5 keer per dag, doet niets in de minigame', ritme: 'vast5', spel: 'niets', keuze: 'geld' },
  { id: 'overslaan', naam: '5 keer per dag, slaat elke minigame over', ritme: 'vast5', spel: 'overslaan', keuze: 'geld' }
]);

// ---------------------------------------------------------------------------------------------------------------------
// Argumenten

function leesArgs(argv) {
  const a = { streng: false, zaad: '7', bots: 16, stijlbots: 8, kernen: Math.min(2, os.cpus().length || 1), json: null,
    alleenRegels: false, dagen: 200, vals: null, stijlen: null, eco: true, ecoBots: 4, ecoDagen: 365 };
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i], volgende = () => argv[++i];
    if (x === '--streng') a.streng = true;
    else if (x === '--zaad') a.zaad = String(volgende());
    else if (x === '--bots') a.bots = parseInt(volgende(), 10);
    else if (x === '--stijlbots') a.stijlbots = parseInt(volgende(), 10);
    else if (x === '--kernen') a.kernen = Math.max(1, parseInt(volgende(), 10));
    else if (x === '--json') a.json = volgende();
    else if (x === '--dagen') a.dagen = parseInt(volgende(), 10);
    else if (x === '--alleen-regels') a.alleenRegels = true;
    else if (x === '--snel') { a.bots = 6; a.stijlbots = 3; a.ecoBots = 2; a.ecoDagen = 150; }
    else if (x === '--zonder-eco') a.eco = false;
    else if (x === '--eco-bots') a.ecoBots = parseInt(volgende(), 10);
    else if (x === '--eco-dagen') a.ecoDagen = parseInt(volgende(), 10);
    else if (x === '--stijlen') a.stijlen = volgende().split(',');
    else if (x === '--vals') {
      a.vals = {};
      for (const p of volgende().split(',')) { const [k, v] = p.split('='); a.vals[k] = Number(v); }
    } else throw new Error('onbekende optie: ' + x);
  }
  if (!(a.bots >= 2) || !(a.stijlbots >= 2)) throw new Error('--bots en --stijlbots moeten minstens 2 zijn');
  if (!(a.ecoBots >= 1) || !(a.ecoDagen >= 7)) throw new Error('--eco-bots moet minstens 1 en --eco-dagen minstens 7 zijn');
  return a;
}

// ---------------------------------------------------------------------------------------------------------------------
// Opdrachten en draaien

function opdrachten(a) {
  const lijst = [];
  const alleenEco = a.stijlen && a.stijlen.length === 1 && a.stijlen[0] === 'eco';
  const stijlen = alleenEco ? [] : a.stijlen ? STIJLEN.filter((s) => s.id === 'kern' || a.stijlen.includes(s.id)) : STIJLEN;
  if (a.eco && (!a.stijlen || a.stijlen.includes('eco'))) {
    for (const type of TYPES) for (const tier of TIERS) for (let i = 0; i < a.ecoBots; i++) {
      lijst.push({ nr: lijst.length, eco: true, type, tier, zaad: `${a.zaad}/eco/${type}/${tier}/${i}`, dagen: a.ecoDagen,
        totPeetvader: false, vals: a.vals });
    }
  }
  for (const st of stijlen) for (const tier of TIERS) {
    const n = st.id === 'kern' ? a.bots : a.stijlbots;
    for (let i = 0; i < n; i++) {
      lijst.push({ nr: lijst.length, stijl: st.id, tier, ritme: st.ritme, spel: st.spel, keuze: st.keuze,
        zaad: `${a.zaad}/${st.id}/${tier}/${i}`, dagen: a.dagen, totPeetvader: true, alleenRegels: a.alleenRegels,
        vals: a.vals });
    }
  }
  return lijst;
}

// Wat de poort van één speler nodig heeft (klein, zodat het goedkoop tussen threads gaat).
function kort(o, r) {
  const t = r.tel;
  let actief = 0, passief = 0;
  r.dagen.forEach((d, i) => { if (i + 1 >= GRENS.passiefNaDag) { actief += d[0]; passief += d[1]; } });
  return {
    nr: o.nr, stijl: o.stijl, tier: o.tier,
    rangDag: r.rangDag, rangMin: r.rangT.slice(0, 4).map((x) => (x === null ? null : x / 60)),
    leegMin: r.eersteLeeg === null ? null : r.eersteLeeg / 60,
    buitPerE: t.energieNorm ? t.buitNorm / t.energieNorm : 0,
    energiePerDag: t.energieKlus / Math.max(1, r.dagen.length),
    celUurPerDag: t.celSec / 3600 / Math.max(1, r.dagen.length),
    xpKlus: t.xpKlus, xpBuiten: t.xpBuiten,
    actiefNa60: actief, passiefNa60: passief, dagenGespeeld: r.dagen.length,
    fouten: t.aantalFouten, foutVoorbeeld: t.fouten
  };
}

// Wat de poort van een spelerstype nodig heeft.
function kortEco(o, r) {
  const e = r.eco;
  const fasen = BAL.FASEN.map((f) => {
    const som = {};
    for (let x = f.van; x <= f.tot; x++) for (const k of Object.keys(e.perRang[x])) som[k] = (som[k] || 0) + e.perRang[x][k];
    return som;
  });
  // bijverdiensten per week (maandag tot maandag, zoals routes/doelen.js afrekent): tegen het weekplafond en als deel van
  // I(r) per dag, met de rang aan het eind van de week (het plafond van de route volgt de rang bij het uitbetalen)
  const weken = {};
  for (const b of e.bijDag) {
    if (!b || b.week === undefined) continue;
    const w = weken[b.week] || (weken[b.week] = { geld: 0, plafond: 0, I: 0, n: 0 });
    w.geld += b.geld; w.plafond = Math.max(w.plafond, b.plafond); w.I = Math.max(w.I, b.I); w.n++;
  }
  let bijMax = 0, bijI = 0, nBij = 0;
  for (const w of Object.values(weken)) {
    bijMax = Math.max(bijMax, w.geld / w.plafond);
    if (w.n === 7) { bijI += w.geld / (7 * w.I); nBij++; }
  }
  return {
    nr: o.nr, eco: true, type: o.type, tier: o.tier, dagen: o.dagen,
    rangDag: r.rangDag, minPerDag: r.tel.speelSec / 60 / o.dagen,
    buitPerE: e.energieBuit ? e.buitW / e.energieBuit : 0,
    klusPerE: e.perE.klussen && e.perE.klussen[0] ? e.perE.klussen[1] / e.perE.klussen[0] : 0,
    fasen, bijMax, bijI: nBij ? bijI / nBij : 0,
    verm: BAL.VERMOGEN.dagen.map((d) => (d - 1 < e.vermogen.length && e.vermogen[d - 1] !== undefined ? e.vermogen[d - 1] / 100 : null)),
    eind: { zaken: e.zaken.length, panden: e.panden, woning: e.woning },
    fouten: r.tel.aantalFouten + e.fouten.length, foutVoorbeeld: r.tel.fouten.concat(e.fouten)
  };
}

function draaiLijst(lijst) { return lijst.map((o) => (o.eco ? kortEco(o, S.simuleer(o)) : kort(o, S.simuleer(o)))); }

function draai(lijst, kernen) {
  if (kernen <= 1 || lijst.length < 4) return Promise.resolve(draaiLijst(lijst));
  const delen = Array.from({ length: kernen }, () => []);
  lijst.forEach((o, i) => delen[i % kernen].push(o));
  return Promise.all(delen.map((deel) => new Promise((klaar, fout) => {
    const w = new Worker(__filename, { workerData: { deel } });
    w.once('message', klaar);
    w.once('error', fout);
    w.once('exit', (c) => { if (c !== 0) fout(new Error('werker stopte met ' + c)); });
  }))).then((stukken) => stukken.flat().sort((x, y) => x.nr - y.nr));
}

// ---------------------------------------------------------------------------------------------------------------------
// Statistiek

function stat(xs) {
  const n = xs.length;
  if (!n) return { n: 0, gem: NaN, se: NaN, sd: NaN };
  const gem = xs.reduce((s, x) => s + x, 0) / n;
  const sd = n > 1 ? Math.sqrt(xs.reduce((s, x) => s + (x - gem) * (x - gem), 0) / (n - 1)) : 0;
  return { n, gem, sd, se: sd / Math.sqrt(n) };
}

// Verhouding a/b met de standaardfout (deltamethode).
function verhouding(a, b) {
  const q = a.gem / b.gem;
  return { q, se: q * Math.sqrt(Math.pow(a.se / a.gem, 2) + Math.pow(b.se / b.gem, 2)) };
}

function groepen(uit) {
  const g = {};
  for (const x of uit) if (!x.eco) ((g[x.stijl] = g[x.stijl] || {})[x.tier] = g[x.stijl][x.tier] || []).push(x);
  return g;
}

// Samenvatting per spelerstype en lidmaatschap (de balanspoort).
function samenvattenEco(uit) {
  const s = {};
  for (const x of uit) if (x.eco) (((s[x.type] = s[x.type] || {})[x.tier]) = s[x.type][x.tier] || []).push(x);
  const z = {};
  for (const type of Object.keys(s)) {
    z[type] = {};
    for (const tier of Object.keys(s[type])) {
      const xs = s[type][tier];
      const gehaald = xs.filter((x) => x.rangDag[TOP] !== null);
      const fasen = BAL.FASEN.map((_, i) => {
        const som = {};
        for (const x of xs) for (const k of Object.keys(x.fasen[i])) som[k] = (som[k] || 0) + x.fasen[i][k];
        return som;
      });
      z[type][tier] = {
        n: xs.length, dagen: xs[0].dagen, nietGehaald: xs.length - gehaald.length,
        peetvader: stat(gehaald.map((x) => x.rangDag[TOP])),
        rangDag: R.RANGEN.map((_, r) => stat(xs.filter((x) => x.rangDag[r] !== null).map((x) => x.rangDag[r]))),
        minPerDag: stat(xs.map((x) => x.minPerDag)),
        buitPerE: stat(xs.map((x) => x.buitPerE)),
        klusPerE: stat(xs.map((x) => x.klusPerE)),
        fasen,
        bijMax: Math.max(...xs.map((x) => x.bijMax)),
        bijI: stat(xs.map((x) => x.bijI)),
        verm: BAL.VERMOGEN.dagen.map((_, i) => stat(xs.filter((x) => x.verm[i] !== null).map((x) => x.verm[i]))),
        eind: xs[0].eind,
        fouten: xs.reduce((t, x) => t + x.fouten, 0),
        foutVoorbeeld: (xs.find((x) => x.fouten) || {}).foutVoorbeeld || []
      };
    }
  }
  return z;
}

// Aandelen van de bronnen in een fase: { totaal (bruto, cent), aandeel: {bron: deel} } over de positieve bronnen.
function aandelen(som) {
  let tot = 0;
  for (const k of BRON.BRONNEN) tot += Math.max(0, som[k] || 0);
  const aandeel = {};
  for (const k of BRON.BRONNEN) if (som[k]) aandeel[k] = Math.max(0, som[k]) / (tot || 1);
  const putten = {};
  for (const k of Object.keys(som)) if (!BRON.BRONNEN.includes(k)) putten[k] = som[k] / (tot || 1);
  return { totaal: tot, aandeel, putten };
}

// Samenvatting per stijl en lidmaatschap.
function samenvatten(uit) {
  const g = groepen(uit), s = {};
  for (const stijl of Object.keys(g)) {
    s[stijl] = {};
    for (const tier of Object.keys(g[stijl])) {
      const xs = g[stijl][tier];
      const gehaald = xs.filter((x) => x.rangDag[TOP] !== null);
      s[stijl][tier] = {
        n: xs.length, nietGehaald: xs.length - gehaald.length,
        peetvader: stat(gehaald.map((x) => x.rangDag[TOP])),
        rangDag: R.RANGEN.map((_, r) => stat(xs.filter((x) => x.rangDag[r] !== null).map((x) => x.rangDag[r]))),
        rangMin: [1, 2, 3].map((r) => stat(xs.filter((x) => x.rangMin[r] !== null).map((x) => x.rangMin[r]))),
        rang1VoorLeeg: xs.filter((x) => x.rangMin[1] !== null && (x.leegMin === null || x.rangMin[1] <= x.leegMin)).length,
        rang3Dag1: xs.filter((x) => x.rangDag[3] === 1).length,
        buitPerE: stat(xs.map((x) => x.buitPerE)),
        energiePerDag: stat(xs.map((x) => x.energiePerDag)),
        celUurPerDag: stat(xs.map((x) => x.celUurPerDag)),
        aandeelBuiten: stat(xs.map((x) => x.xpBuiten / Math.max(1, x.xpBuiten + x.xpKlus))),
        actiefNa60: xs.reduce((t, x) => t + x.actiefNa60, 0),
        passiefNa60: xs.reduce((t, x) => t + x.passiefNa60, 0),
        langGenoeg: xs.filter((x) => x.dagenGespeeld >= GRENS.passiefNaDag).length,
        fouten: xs.reduce((t, x) => t + x.fouten, 0),
        foutVoorbeeld: (xs.find((x) => x.fouten) || {}).foutVoorbeeld || []
      };
    }
  }
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// Vaste regels zonder toeval (rekenen rechtstreeks op gedeeld/regels)

function vasteRegels() {
  const uit = [];
  const S06 = M.F.S_IJK;

  // promotie en stappen: de beste klus per energiepunt daalt nooit, bij elke score en bij overslaan
  const scores = [[0, false], [0.3, false], [S06, false], [0.9, false], [1, false], [0, true]];
  const dalingen = [];
  for (const [s, over] of scores) {
    let vorige = null;
    for (let r = 0; r <= TOP; r++) for (let k = 1; k <= R.STAPPEN; k++) {
      const b = S.besteKlus(r, k, s, over);
      if (vorige && b.perEnergie < vorige.perEnergie - 1e-9) {
        dalingen.push(`${over ? 'overslaan' : 's ' + s}: rang ${vorige.r} stap ${vorige.k} → rang ${r} stap ${k} ` +
          `${(vorige.perEnergie / 100).toFixed(2)} → ${(b.perEnergie / 100).toFixed(2)} euro per energiepunt`);
      }
      vorige = { r, k, perEnergie: b.perEnergie };
    }
  }
  uit.push({ id: 'promotie', ok: dalingen.length === 0,
    tekst: dalingen.length ? `promotie of stap verlaagt het inkomen: ${dalingen.slice(0, 3).join('; ')}` +
      (dalingen.length > 3 ? ` (en ${dalingen.length - 3} meer)` : '') : 'beste klus per energiepunt daalt nooit na een stap of promotie' });

  // beste klus op rang r (de klussen van die rang, 01 §0) tussen 0,8 en 1,3 × W(r) bij s = 0,6 op het ijkpunt (stap 1).
  // Ter informatie het hoogste van alle klussen die een speler op die rang kan kiezen, over alle stappen: door de
  // buitbonus en de vaste inleg van smokkel loopt dat verder op.
  const buiten = [];
  let hoogst = { q: 0 };
  for (let r = 0; r <= TOP; r++) {
    const q = S.besteKlus(r, 1, S06, false, true).perEnergie / E.W(r);
    if (q < GRENS.besteKlus[0] || q > GRENS.besteKlus[1]) buiten.push(`rang ${r}: ${q.toFixed(3)} × W`);
    for (let k = 1; k <= R.STAPPEN; k++) {
      const b = S.besteKlus(r, k, S06, false), qk = b.perEnergie / E.W(r);
      if (qk > hoogst.q) hoogst = { q: qk, r, k, id: b.klus.id };
    }
  }
  uit.push({ id: 'beste-klus', ok: buiten.length === 0,
    tekst: (buiten.length ? `beste klus buiten 0,8-1,3 × W(r): ${buiten.slice(0, 4).join('; ')}` : 'beste klus bij s = 0,6 tussen 0,8 en 1,3 × W(r)') +
      ` (ter informatie: beste beschikbare klus hooguit ${hoogst.q.toFixed(2)} × W, ${hoogst.id} op rang ${hoogst.r} stap ${hoogst.k})` });

  // overslaan en perfect tegen gewoon spel, per klus op eigen rang
  const spel = [];
  for (const kl of M.KLUSSEN) {
    const o = { klus: kl, rang: kl.rang, stap: 1, klusNr: Infinity };
    const gem = S.verwachtNetto(Object.assign({ s: S06 }, o));
    const per = S.verwachtNetto(Object.assign({ s: 0.9 }, o)) / gem;
    const pg = kl.soort === 'smokkel' ? GRENS.perfectSmokkel : GRENS.perfect;
    if (per < pg[0] - 1e-9 || per > pg[1] + 1e-9) spel.push(`${kl.id} perfect ${per.toFixed(2)}×`);
    const telt = kl.soort === 'kraak' || kl.soort === 'geweld' || (kl.soort === 'straat' && kl.rang >= 2);
    if (telt) {
      const ov = S.verwachtNetto(Object.assign({ overslaan: true }, o)) / gem;
      if (ov < GRENS.overslaan[0] - 1e-9 || ov > GRENS.overslaan[1] + 1e-9) spel.push(`${kl.id} overslaan ${ov.toFixed(2)}×`);
    }
  }
  uit.push({ id: 'spelen', ok: spel.length === 0,
    tekst: spel.length ? `minigame-verhouding buiten de band: ${spel.slice(0, 4).join('; ')}` + (spel.length > 4 ? ` (en ${spel.length - 4} meer)` : '')
      : 'overslaan 30-45% minder, perfect 20-40% meer (smokkel tot 60%)' });

  // uurinkomen groeit per rang hooguit ×1,6
  let maxGroei = 0;
  for (let r = 0; r < TOP; r++) maxGroei = Math.max(maxGroei, E.U(r + 1) / E.U(r));
  uit.push({ id: 'uurinkomen', ok: maxGroei <= GRENS.uurGroeiMax,
    tekst: `uurinkomen groeit per rang hooguit ×${maxGroei.toFixed(2)} (grens ×${GRENS.uurGroeiMax})` });
  return uit.concat(lusRegels());
}

// Geldlussen en witwaswegen (M2-25): rekenen rechtstreeks op de getallen van de routes en gedeeld/.
function lusRegels(lussen, wegen) {
  const uit = [];
  for (const l of lussen || BRON.lussen()) {
    const pct = `${l.ev >= 0 ? '+' : ''}${(100 * l.ev).toFixed(2)}%`;
    const ok = l.ev <= BAL.LUS_MAX + 1e-12 || !!l.begrensd;
    uit.push({ id: 'lus-' + l.id, ok, lus: l,
      tekst: `${l.naam}: verwachte opbrengst ${pct} per ronde (${l.uitleg})` + (l.ev > BAL.LUS_MAX && l.begrensd ? `; ${l.begrensd}` : '') });
  }
  const min = 1 - GRENZEN.WITWAS_MAX_DEEL;
  const te = (wegen || BRON.witwasWegen()).filter((w) => w.kosten < min - 1e-9);
  uit.push({ id: 'witwas-min', ok: te.length === 0,
    tekst: te.length ? `van zwart naar wit onder ${Math.round(100 * min)}%: ` + te.map((w) => `${w.naam} ${(100 * w.kosten).toFixed(0)}%`).join('; ')
      : `geen weg van zwart naar wit onder ${Math.round(100 * min)}%` });
  return uit;
}

// ---------------------------------------------------------------------------------------------------------------------
// Vaste regels uit de simulatie

const f1 = (x) => (isFinite(x) ? x.toFixed(1) : '-');
const f2 = (x) => (isFinite(x) ? x.toFixed(2) : '-');
const f3 = (x) => (isFinite(x) ? x.toFixed(3) : '-');

function toets(s) {
  const uit = [];
  const kern = s.kern;
  if (!kern) return [{ id: 'kern', ok: false, tekst: 'geen kernspelers gedraaid' }];

  // tempo
  const g = kern.gratis;
  const pg = g.peetvader;
  uit.push({ id: 'tempo-gratis', ok: g.nietGehaald === 0 && pg.gem >= GRENS.peetvaderGratis[0] && pg.gem <= GRENS.peetvaderGratis[1],
    tekst: `Peetvader gratis op dag ${f1(pg.gem)} ± ${f1(pg.se)} (band ${GRENS.peetvaderGratis.join('-')}` +
      (g.nietGehaald ? `, ${g.nietGehaald} van ${g.n} niet gehaald` : '') + ')' });
  for (const tier of ['vip', 'hr']) {
    const t = kern[tier];
    if (!t) continue;
    const v = verhouding(pg, t.peetvader);
    const band = GRENS.sneller[tier];
    uit.push({ id: 'tempo-' + tier, ok: t.nietGehaald === 0 && v.q >= band[0] && v.q <= band[1],
      tekst: `${LID.naam[tier]} ${f2(v.q)} ± ${f2(v.se)} × zo snel (dag ${f1(t.peetvader.gem)}; band ${band.join('-')})` });
  }

  // vaker kijken
  if (s.vaker) {
    for (const tier of TIERS) {
      if (!s.vaker[tier] || !kern[tier]) continue;
      const v = verhouding(kern[tier].peetvader, s.vaker[tier].peetvader);
      uit.push({ id: 'vaker-' + tier, ok: s.vaker[tier].nietGehaald === 0 && v.q <= GRENS.vakerMax,
        tekst: `${LID.naam[tier]}: om de 2 uur ${f2(v.q)} × zo snel als 5 keer per dag (hooguit ${GRENS.vakerMax})` });
    }
  }

  // eerste uur
  for (const tier of TIERS) {
    const t = kern[tier];
    if (!t) continue;
    const r1 = t.rangMin[0], r2 = t.rangMin[1];
    const ok = r1.gem <= GRENS.rang1Min && r2.gem <= GRENS.rang2Min && t.rang1VoorLeeg === t.n && t.rang3Dag1 === t.n;
    uit.push({ id: 'eerste-uur-' + tier, ok,
      tekst: `${LID.naam[tier]}: rang 1 na ${f1(r1.gem)} min (vóór lege tank ${t.rang1VoorLeeg}/${t.n}), rang 2 na ${f1(r2.gem)} min, ` +
        `rang 3 op dag 1 ${t.rang3Dag1}/${t.n}` });
  }

  // lid haalt niet meer buit per energiepunt (gemeten zonder de lijn op het geld per klus, economie.js buitNorm; 19 dec)
  for (const stijl of Object.keys(s)) {
    const gr = s[stijl].gratis;
    if (!gr) continue;
    for (const tier of ['vip', 'hr']) {
      const t = s[stijl][tier];
      if (!t) continue;
      const d = t.buitPerE.gem - gr.buitPerE.gem;
      const se = Math.sqrt(t.buitPerE.se * t.buitPerE.se + gr.buitPerE.se * gr.buitPerE.se);
      const marge = stijl === 'perfect' ? GRENS.lidBuitTempoPerfect * gr.buitPerE.gem : 0;
      const ok = !(d > SIGMA * se + marge) && isFinite(d);
      if (!ok || stijl === 'kern') {
        uit.push({ id: `lid-buit-${stijl}-${tier}`, ok,
          tekst: `${stijl}: ${LID.naam[tier]} ${f3(t.buitPerE.gem)} tegen gratis ${f3(gr.buitPerE.gem)} × W per energiepunt ` +
            `(verschil ${f3(d)}, ${SIGMA} SE = ${f3(SIGMA * se)}` + (marge ? `, plus ${Math.round(100 * GRENS.lidBuitTempoPerfect)}% voor tempo = ${f3(marge)}` : '') + ')' });
      }
    }
  }

  // passief inkomen
  for (const tier of TIERS) {
    const t = kern[tier];
    if (!t) continue;
    const q = t.actiefNa60 > 0 ? t.passiefNa60 / t.actiefNa60 : (t.passiefNa60 > 0 ? Infinity : 0);
    uit.push({ id: 'passief-' + tier, ok: t.langGenoeg > 0 && q < GRENS.passiefMax && q <= GRENS.passiefActiefMax,
      tekst: `${LID.naam[tier]}: passief / netto actief na dag ${GRENS.passiefNaDag} = ${f2(q)}` +
        (t.passiefNa60 === 0 ? ' (geen passieve bron in M1: zaken, bank en panden komen in M2)' : '') +
        (t.langGenoeg ? '' : ' (geen speler speelde 60 dagen)') });
  }

  // stampen, niets doen en overslaan lonen niet; perfect wel
  for (const tier of TIERS) {
    const m = kern[tier];
    if (!m) continue;
    for (const [stijl, beter] of [['stamper', false], ['niets', false], ['overslaan', false], ['perfect', true]]) {
      const x = s[stijl] && s[stijl][tier];
      if (!x) continue;
      const d = beter ? x.buitPerE.gem - m.buitPerE.gem : m.buitPerE.gem - x.buitPerE.gem;
      const se = Math.sqrt(x.buitPerE.se * x.buitPerE.se + m.buitPerE.se * m.buitPerE.se);
      uit.push({ id: `${beter ? 'goed-spelen' : 'stampen'}-${stijl}-${tier}`, ok: d > SIGMA * se,
        tekst: `${LID.naam[tier]}: ${stijl} ${f3(x.buitPerE.gem)} tegen gewoon spel ${f3(m.buitPerE.gem)} × W per energiepunt` +
          ` (moet ${beter ? 'meer' : 'minder'} zijn, met meer dan ${SIGMA} SE)` });
    }
  }

  // invarianten
  let fouten = 0, voorbeeld = [];
  for (const stijl of Object.keys(s)) for (const tier of Object.keys(s[stijl])) {
    fouten += s[stijl][tier].fouten;
    if (s[stijl][tier].fouten && !voorbeeld.length) voorbeeld = s[stijl][tier].foutVoorbeeld;
  }
  uit.push({ id: 'invarianten', ok: fouten === 0, tekst: fouten ? `${fouten} keer een ongeldige stand: ${voorbeeld.join('; ')}` : 'geen negatief geld, geen NaN' });
  return uit;
}

// De balanspoort over de spelerstypes (M2-25).
function toetsEco(z) {
  const uit = [];
  const B = BAL.TEMPO;
  if (!z || !Object.keys(z).length) return uit;
  const pv = (type, tier) => z[type] && z[type][tier];
  // tempo
  const g = pv('gewoon', 'gratis');
  if (g) {
    uit.push({ id: 'eco-tempo-gewoon-gratis', ok: g.nietGehaald === 0 && g.peetvader.gem >= B.gewoon.gratis[0] && g.peetvader.gem <= B.gewoon.gratis[1],
      tekst: `gewone speler gratis: Peetvader op dag ${f1(g.peetvader.gem)} ± ${f1(g.peetvader.se)} (band ${B.gewoon.gratis.join('-')}` +
        (g.nietGehaald ? `, ${g.nietGehaald} van ${g.n} niet gehaald` : '') + ')' });
  }
  for (const type of TYPES) {
    const gr = pv(type, 'gratis');
    if (!gr) continue;
    if (type === 'gelegenheid') {
      uit.push({ id: 'eco-tempo-gelegenheid-gratis', ok: gr.nietGehaald === 0 && gr.peetvader.gem <= B.gelegenheid.gratisMax,
        tekst: `gelegenheidsspeler gratis: Peetvader op dag ${f1(gr.peetvader.gem)} (hooguit ${B.gelegenheid.gratisMax}` +
          (gr.nietGehaald ? `, ${gr.nietGehaald} van ${gr.n} niet gehaald binnen ${gr.dagen} dagen` : '') + ')' });
    }
    if (type === 'fanatiek' && g) {
      const v = verhouding(g.peetvader, gr.peetvader), b = B.fanatiek.sneller;
      uit.push({ id: 'eco-tempo-fanatiek-gratis', ok: gr.nietGehaald === 0 && v.q >= b[0] && v.q <= b[1],
        tekst: `fanatiekeling gratis: Peetvader op dag ${f1(gr.peetvader.gem)}, ${f2(v.q)} × zo snel als de gewone speler (band ${b.join('-')})` });
    }
    for (const tier of ['vip', 'hr']) {
      const t = pv(type, tier);
      if (!t) continue;
      const v = verhouding(gr.peetvader, t.peetvader), band = B[type][tier];
      uit.push({ id: `eco-tempo-${type}-${tier}`, ok: t.nietGehaald === 0 && gr.nietGehaald === 0 && v.q >= band[0] && v.q <= band[1],
        tekst: `${type} ${LID.naam[tier]}: Peetvader op dag ${f1(t.peetvader.gem)}, ${f2(v.q)} × zo snel als gratis (band ${band.join('-')})` +
          (t.nietGehaald ? `, ${t.nietGehaald} van ${t.n} niet gehaald` : '') });
    }
  }
  // aandeel per bron per fase
  for (const type of TYPES) for (const tier of TIERS) {
    const t = pv(type, tier);
    if (!t) continue;
    const fout = [], info = [];
    BAL.FASEN.forEach((f, i) => {
      const a = aandelen(t.fasen[i]);
      if (!a.totaal) return;
      let top = null;
      for (const k of Object.keys(a.aandeel)) if (k !== 'klussen' && (!top || a.aandeel[k] > a.aandeel[top])) top = k;
      const kl = a.aandeel.klussen || 0;
      info.push(`${f.id}: klussen ${pct(kl)}, ${top} ${pct(a.aandeel[top] || 0)}`);
      if (kl < BAL.KLUS_MIN) fout.push(`${f.id} klussen ${pct(kl)} < ${pct(BAL.KLUS_MIN)}`);
      if (top && a.aandeel[top] > BAL.AANDEEL_MAX) fout.push(`${f.id} ${top} ${pct(a.aandeel[top])} > ${pct(BAL.AANDEEL_MAX)}`);
    });
    uit.push({ id: `aandeel-${type}-${tier}`, ok: fout.length === 0,
      tekst: `${type} ${LID.naam[tier]}: ` + (fout.length ? fout.join('; ') : info.join('; ')) });
  }
  // leden: niet meer buit per energiepunt dan gratis (binnen de tolerantie)
  for (const type of TYPES) {
    const gr = pv(type, 'gratis');
    if (!gr) continue;
    for (const tier of ['vip', 'hr']) {
      const t = pv(type, tier);
      if (!t) continue;
      // zonder de lijn op het geld per klus gemeten (bronnen.js telBuit krijgt de buit gedeeld door de lijn; 19 dec)
      const d = t.buitPerE.gem - gr.buitPerE.gem;
      const se = Math.sqrt(t.buitPerE.se * t.buitPerE.se + gr.buitPerE.se * gr.buitPerE.se);
      const marge = BAL.TOLERANTIE * gr.buitPerE.gem;
      uit.push({ id: `eco-lid-buit-${type}-${tier}`, ok: isFinite(d) && d <= marge + SIGMA * se,
        tekst: `${type}: ${LID.naam[tier]} ${f3(t.buitPerE.gem)} tegen gratis ${f3(gr.buitPerE.gem)} × W per energiepunt ` +
          `(${d >= 0 ? '+' : ''}${pct(d / gr.buitPerE.gem, 1)}; tolerantie ${pct(BAL.TOLERANTIE)} + ${SIGMA} SE = ${pct((marge + SIGMA * se) / gr.buitPerE.gem, 1)})` });
    }
  }
  // klussen leveren de gewone speler gemiddeld hooguit KLUS_W_MAX × W per energiepunt (besluit groepseigenaar 12 dec)
  for (const tier of TIERS) {
    const t = pv('gewoon', tier);
    if (!t || !t.klusPerE.n) continue;
    // zonder de lijn op het geld per klus gemeten (19 dec)
    uit.push({ id: 'eco-klus-W-' + tier, ok: t.klusPerE.gem <= BAL.KLUS_W_MAX + 1e-9,
      tekst: `gewone speler ${LID.naam[tier]}: klussen ${f3(t.klusPerE.gem)} × W per energiepunt zonder de lijn (hooguit ${BAL.KLUS_W_MAX})` });
  }
  // bijverdiensten onder het plafond
  for (const type of TYPES) {
    let max = 0, gem = 0, n = 0;
    for (const tier of TIERS) { const t = pv(type, tier); if (t) { max = Math.max(max, t.bijMax); gem += t.bijI.gem; n++; } }
    if (!n) continue;
    uit.push({ id: `bijverdienst-${type}`, ok: max <= 1 + 1e-9 && gem / n <= DOEL.G.PLAFOND_DEEL + 1e-9,
      tekst: `${type}: dagdoelen, reeks, contracten en seizoen gemiddeld ${pct(gem / n, 1)} van I(r) per dag, ` +
        `zwaarste week ${pct(max, 0)} van het weekplafond (plafond ${pct(DOEL.G.PLAFOND_DEEL)} van I(r))` });
  }
  // geldband: niveau en groei
  for (const [type, ruimte] of [['gewoon', BAL.RUIMTE], ['fanatiek', BAL.RUIMTE_FANATIEK]]) {
    for (const tier of TIERS) {
      const t = pv(type, tier);
      if (!t) continue;
      const band = geldBand(tier);
      const boven = [], groei = [], cel = [];
      let vorige = null;
      BAL.VERMOGEN.dagen.forEach((d, i) => {
        const v = t.verm[i];
        if (!v.n) return;
        cel.push(`dag ${d} ${mln(v.gem)} (band ${mln(band[i])}, ${f2(v.gem / band[i])}×)`);
        // de band van 01 is afgerond op € 0,1 mln: onder € 1 mln telt een afrondmarge van € 0,05 mln mee
        const grens = ruimte * (band[i] < 1e6 ? band[i] + 0.05e6 : band[i]);
        if (v.gem > grens) boven.push(`dag ${d} ${f2(v.gem / band[i])}×`);
        if (type === 'gewoon' && d === BAL.ONDER_DAG && v.gem < BAL.ONDER * band[i]) boven.push(`dag ${d} ${f2(v.gem / band[i])}× (onder ${f2(BAL.ONDER)})`);
        // groei pas vanaf dag 30 (de bedragen op dag 7 zijn te klein en te afgerond), en alleen als het vermogen dan boven
        // de band ligt: wie onder de band begon en hem inhaalt, groeit niet "harder dan de band"
        if (vorige && vorige.d >= 30 && v.gem > band[i]) {
          // gemeten vanaf het vorige vermogen, of vanaf de band als het daaronder lag (een inhaalslag telt niet)
          const q = v.gem / Math.max(vorige.v, band[vorige.i]), qb = band[i] / band[vorige.i];
          if (q > ruimte * qb) groei.push(`dag ${vorige.d} tot ${d} ×${f2(q)} (band ×${f2(qb)})`);
        }
        vorige = { v: v.gem, i, d };
      });
      uit.push({ id: `geldband-${type}-${tier}`, ok: boven.length === 0 && groei.length === 0,
        tekst: `${type} ${LID.naam[tier]}: ` + (boven.length || groei.length
          ? [boven.length ? `boven ${f2(ruimte)} × de band op ${boven.join(', ')}` : '', groei.length ? `groeit harder: ${groei.join(', ')}` : ''].filter(Boolean).join('; ')
          : `binnen ${f2(ruimte)} × de band`) + ` [${cel.join('; ')}]` });
    }
  }
  // invarianten
  let fouten = 0, voorbeeld = [];
  for (const type of Object.keys(z)) for (const tier of Object.keys(z[type])) {
    fouten += z[type][tier].fouten;
    if (z[type][tier].fouten && !voorbeeld.length) voorbeeld = z[type][tier].foutVoorbeeld;
  }
  uit.push({ id: 'eco-invarianten', ok: fouten === 0, tekst: fouten ? `${fouten} keer een ongeldige stand: ${voorbeeld.slice(0, 3).join('; ')}` : 'geen negatief geld, geen NaN, ook wit en bezit' });
  return uit;
}

const pct = (x, d = 0) => (isFinite(x) ? (100 * x).toFixed(d) + '%' : '-');
const mln = (euro) => (isFinite(euro) ? '€ ' + (euro / 1e6).toFixed(euro >= 1e7 ? 0 : 1) + ' mln' : '-');

// ---------------------------------------------------------------------------------------------------------------------
// Rapport

// De geldband van een lid (besluit 19 dec): de hoogste van twee. (1) De tabel van 01: die rekende met energie 125 en 150% en
// dezelfde buit per klus, en geeft in het begin veel ruimte (High roller 2,0 × gratis op dag 84), omdat vaste kosten niet
// meegroeien en sparen dus sneller dan het inkomen stijgt. (2) Gratis × wat een lid per uur meer verdient: geld per klus × de
// lijn en klussen per uur × de energiefactor (1,2 × 1,1 = 1,32 en 1,4 × 1,2 = 1,68); dat telt later (dag 180 en verder),
// waar 01 nog maar 1,1 tot 1,5 × gratis gaf.
function geldBand(tier) {
  const f = LID.lijn[tier] * LID.energie[tier];
  return BAL.VERMOGEN.gratis.map((v, i) => Math.max(BAL.VERMOGEN[tier][i], Math.round(v * f)));
}

function doelDag(r, tier) {
  const t = R.RANGEN[r].tempo[tier];
  if (!t) return '';
  if (t.min) return t.min + ' min';
  if (t.avond) return '1e avond';
  return 'dag ' + t.dag;
}

function rapportEco(a, z) {
  const r = [];
  r.push(`Balanspoort: spelerstypes met alle bronnen (${a.ecoBots} per type en lidmaatschap, ${a.ecoDagen} dagen)`);
  r.push('  type          lid          Peetvader          min/dag  buit/E   bijverd.  eind');
  for (const type of TYPES) for (const tier of TIERS) {
    const t = z[type] && z[type][tier];
    if (!t) continue;
    r.push(`  ${type.padEnd(13)} ${LID.naam[tier].padEnd(12)} ${(t.peetvader.n ? `dag ${f1(t.peetvader.gem)} ± ${f1(t.peetvader.se)}` : '-').padEnd(18)} ` +
      `${f1(t.minPerDag.gem).padStart(6)}  ${f3(t.buitPerE.gem)}   ${pct(t.bijI.gem, 1).padStart(6)}    ${t.eind.zaken} zaken, ${t.eind.panden} panden, ${t.eind.woning}`);
  }
  r.push('');
  r.push('Aandeel per bron (bruto inkomen per fase; putten als min-deel daarvan)');
  for (const type of TYPES) for (const tier of TIERS) {
    const t = z[type] && z[type][tier];
    if (!t) continue;
    BAL.FASEN.forEach((f, i) => {
      const a = aandelen(t.fasen[i]);
      if (!a.totaal) return;
      const br = Object.keys(a.aandeel).sort((x, y) => a.aandeel[y] - a.aandeel[x]).filter((k) => a.aandeel[k] >= 0.005).map((k) => `${k} ${pct(a.aandeel[k])}`).join(', ');
      const pu = Object.keys(a.putten).sort((x, y) => a.putten[x] - a.putten[y]).filter((k) => a.putten[k] <= -0.005).map((k) => `${k} ${pct(-a.putten[k])}`).join(', ');
      r.push(`  ${type} ${LID.naam[tier]}, ${f.naam}: ${br}` + (pu ? ` | putten: ${pu}` : ''));
    });
  }
  r.push('');
  r.push(`Vermogen (gemiddelde, euro) tegen de band van 01 §12.2 × ${BAL.BIJBRONNEN} (bijbronnen)`);
  r.push('  ' + 'type'.padEnd(26) + BAL.VERMOGEN.dagen.map((d) => ('dag ' + d).padStart(16)).join(''));
  for (const tier of TIERS) {
    r.push('  ' + `band ${LID.naam[tier]}`.padEnd(26) + geldBand(tier).map((v) => mln(v).padStart(16)).join(''));
    for (const type of TYPES) {
      const t = z[type] && z[type][tier];
      if (!t) continue;
      r.push('  ' + `${type} ${LID.naam[tier]}`.padEnd(26) + t.verm.map((v) => (v.n ? mln(v.gem) : '-').padStart(16)).join(''));
    }
  }
  r.push('');
  r.push('Geldlussen (verwachte opbrengst per ronde, deel van de inleg)');
  for (const l of BRON.lussen()) r.push(`  ${(l.ev >= 0 ? '+' : '') + (100 * l.ev).toFixed(2)}%`.padEnd(12) + `${l.naam}` + (l.begrensd && l.ev > 0 ? ` (${l.begrensd})` : ''));
  r.push('');
  r.push('Wegen van zwart naar wit (kosten)');
  for (const w of BRON.witwasWegen()) r.push(`  ${(100 * w.kosten).toFixed(0).padStart(4)}%  ${w.naam}`);
  return r.join('\n');
}

function rapport(a, s, regels, duur, z) {
  const r = [];
  r.push(`Balanssimulatie (M1-04 en M2-25), zaad ${a.zaad}, ${a.bots} kernspelers en ${a.stijlbots} per andere stijl per lidmaatschap` +
    `${a.alleenRegels ? ', ALLEEN gedeeld/regels (zonder het blok BUITEN_REGELS)' : ''}${a.vals ? ', MET VALSE REGEL ' + JSON.stringify(a.vals) : ''}`);
  r.push('');
  r.push('Dag van Peetvader (gemiddelde ± standaardfout; dag 1 = de dag van registreren)');
  r.push('  stijl        ' + TIERS.map((t) => LID.naam[t].padEnd(20)).join(''));
  for (const st of STIJLEN) {
    if (!s[st.id]) continue;
    const cel = TIERS.map((t) => {
      const x = s[st.id][t];
      if (!x) return ''.padEnd(20);
      const tekst = x.peetvader.n ? `${f1(x.peetvader.gem)} ± ${f1(x.peetvader.se)}` : '-';
      return (tekst + (x.nietGehaald ? ` (${x.nietGehaald}× >${a.dagen})` : '')).padEnd(20);
    }).join('');
    r.push(`  ${st.id.padEnd(12)} ${cel} ${st.naam}`);
  }
  if (s.kern) {
  r.push('');
  r.push('Tempo per rang, kernspeler (gemeten dag tegen doel uit gedeeld/regels/rangen.js)');
  for (let n = 1; n <= TOP; n++) {
    const cel = TIERS.map((t) => {
      const x = s.kern[t];
      if (!x) return '';
      const m = n <= 3 ? `${f1(x.rangMin[n - 1].gem)} min` : `dag ${f1(x.rangDag[n].gem)}`;
      return `${m} (${doelDag(n, t)})`.padEnd(22);
    }).join('');
    r.push(`  ${String(n).padStart(2)} ${R.RANGEN[n].naam.padEnd(15)} ${cel}`);
  }
  r.push('');
  r.push('Per lidmaatschap, kernspeler');
  for (const t of TIERS) {
    const x = s.kern[t];
    if (!x) continue;
    r.push(`  ${LID.naam[t].padEnd(12)} energie in klussen ${f1(x.energiePerDag.gem)} per dag, cel ${f2(x.celUurPerDag.gem)} uur per dag, ` +
      `XP buiten klussen ${f1(100 * x.aandeelBuiten.gem)}%, buit ${f3(x.buitPerE.gem)} × W per energiepunt`);
  }
  }
  if (z && Object.keys(z).length) r.push('', rapportEco(a, z));
  r.push('');
  r.push('Vaste regels');
  for (const x of regels) r.push(`  ${x.ok ? 'goed' : 'FOUT'}  ${x.id.padEnd(26)} ${x.tekst}`);
  r.push('');
  r.push('De stijlen van M1-04 rekenen alleen met klussen. De spelerstypes (M2-25) rekenen met alle bronnen uit scripts/sim/bronnen.js;');
  r.push('nog niet in het model: uitrusting (wapens), de familiebonus op kans en buit, controles bij sterren, ontsnappen, FIOD, de stad.');
  r.push('Getallen die een route (nog) niet exporteert en die de simulatie daarom zelf noemt (bronnen.js ROUTE_ZONDER_EXPORT):');
  for (const [k, v] of Object.entries(BRON.ROUTE_ZONDER_EXPORT)) r.push(`  ${k.padEnd(12)} ${JSON.stringify(v)}`);
  r.push('Wel in het model, maar achter de grens BUITEN_REGELS in economie.js (bron 01 en FEITEN, nog geen code):');
  for (const [k, v] of Object.entries(S.BUITEN_REGELS)) r.push(`  ${k.padEnd(12)} ${v.bron}; hoort in ${v.wordt}`);
  r.push('');
  const fout = regels.filter((x) => !x.ok).length;
  r.push(`${fout ? fout + ' vaste regel(s) gebroken' : 'Alle vaste regels gehaald'} (${(duur / 1000).toFixed(1)} s)`);
  return r.join('\n');
}

// ---------------------------------------------------------------------------------------------------------------------

async function hoofd(argv) {
  const a = leesArgs(argv);
  const t0 = Date.now();
  const uit = await draai(opdrachten(a), a.kernen);
  const s = samenvatten(uit);
  const z = samenvattenEco(uit);
  const regels = vasteRegels().concat(s.kern ? toets(s) : []).concat(toetsEco(z));
  const duur = Date.now() - t0;
  console.log(rapport(a, s, regels, duur, z));
  if (a.json) {
    fs.mkdirSync(path.dirname(path.resolve(a.json)), { recursive: true });
    fs.writeFileSync(a.json, JSON.stringify({ args: a, samenvatting: s, eco: z, regels, duur_ms: duur }, null, 1));
  }
  const gebroken = regels.filter((x) => !x.ok);
  return a.streng && gebroken.length ? 1 : 0;
}

if (!isMainThread) {
  parentPort.postMessage(draaiLijst(workerData.deel));
} else if (require.main === module) {
  hoofd(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (e) => { console.error(e && e.stack || e); process.exitCode = 2; });
}

module.exports = { GRENS, STIJLEN, SIGMA, leesArgs, opdrachten, draai, samenvatten, samenvattenEco, aandelen, vasteRegels, lusRegels,
  toets, toetsEco, stat, verhouding, hoofd };
