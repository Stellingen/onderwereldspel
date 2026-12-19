'use strict';
// De bank (M2-02, ontwerp 01 §8 en §9.1 tot §9.3, §9.10, FEITEN §4, D92, D117).
//
//   GET  /api/bank                                   overzicht; schrijft eerst bij wat op de klok van de server afliep
//   POST /api/bank/stort {bedrag, opdracht}          betaalrekening → spaarrekening
//   POST /api/bank/haal {bedrag, opdracht}           spaarrekening → betaalrekening
//   POST /api/bank/kluis {richting: 'in'|'uit', bedrag, opdracht}   zwart in je zak ↔ kluis thuis
//   POST /api/bank/kluis/koop {opdracht}             de kluis een niveau hoger (wit)
//   POST /api/bank/deposito {dagen, bedrag, verlengen?, opdracht}
//   POST /api/bank/deposito/stop {id, opdracht}      eerder stoppen: geen rente en 1% boete
//   POST /api/bank/lening {soort: 'bank'|'woeker', bedrag, opdracht}
//   POST /api/bank/aflos {soort, bedrag?, opdracht}  zonder bedrag: alles
//
// Alle tijd is die van de server (ctx.klok() als die er is). Rente, uitbetaling van deposito's, rente op leningen en de
// knokploeg van de woekeraar gebeuren in bijwerken(), bij het eerste verzoek van de speler na het moment (en later ook vanuit
// de nachttaak van M2-04, die bijwerken() kan aanroepen). Een deposito keert uit op eind_op van de server; niets wat de
// browser stuurt, maakt dat eerder. Elke POST loopt door lib/opdracht.js: zelfde sleutel = één boeking.
//
// De getallen staan in gedeeld/regels/bank.js (BANK; FEITEN §4, bron 01 §9).
// Rendement per dag: sparen 0,10% < deposito 0,20% tot 0,35% < leenrente 0,70% (bank) en 2% (woekeraar). Rente krijgt
// 20% bronheffing (01 §9.10). Lenen kost per begonnen dag rente, ook de eerste: lenen om te sparen kost altijd geld.
// Plafonds zijn gelijk voor iedereen (besluit C); leden hebben alleen meer depositoplekken en automatisch verlengen.

const express = require('express');
const E = require('../../gedeeld/regels/eenheden');
const LID = require('../../gedeeld/regels/lid');
const TIJD = require('../../gedeeld/tijd');
const opdracht = require('../lib/opdracht');
const tegoed = require('../lib/tegoed');
const bron = require('../lib/bron');
const lid = require('../lib/lid');
const VELDEN = require('../lib/velden');
const { SpelFout, rijen, getal } = require('../lib/boek');
const { sessie } = require('../mw/sessie');
const { vereisApparaat } = require('../mw/apparaat');

const json = express.json({ limit: '4kb' });
const DAG = 864e5;
const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());

const BANK = require('../../gedeeld/regels/bank');   // de getallen (FEITEN §4)

function stuurFout(res, e) {
  res.status(e.status).set('Cache-Control', 'no-store').json(Object.assign({ fout: e.tekst, code: e.code }, e.extra));
}

function eisRang(o, rang, wat) {
  if (o.tegoed.rang < rang) throw new SpelFout(403, 'rang_te_laag', `${wat} kan pas op een hogere rang.`, { rang });
}
function eisBedrag(x) {
  if (!Number.isSafeInteger(x) || x <= 0 || x > E.PLAFOND_CENT) throw new SpelFout(400, 'ongeldig', 'Kies een bedrag.');
  return x;
}

// Netto rente na bronheffing, naar beneden afgerond op hele centen
const netto = bruto => Math.floor(bruto * (1 - BANK.BRONHEFFING));
// Rente van een deposito bij afloop (netto)
function depositoRente(bedrag, dagen) { return netto(bedrag * BANK.DEPOSITO.looptijden[dagen] / 1e4); }
// Spaarrente over één dag (netto), over het laagste saldo tot het plafond
function spaarRente(laagste, rang) { return netto(Math.min(laagste, E.centen(BANK.SPAAR.plafondI * E.I(rang))) * BANK.SPAAR.rente); }
// Wat een lening na `dagen` begonnen dagen kost aan rente (hoofdsom h, zonder aflossen tussendoor), naar boven afgerond
function leenSchuld(soort, h, dagen) {
  const L = BANK.LENING[soort];
  let open = h;
  for (let p = 1; p <= Math.max(1, dagen); p++) open = Math.ceil(open * (1 + L.rente + (p > L.dagen ? (L.laat || 0) : 0)));
  return open;
}

// lidmaatschap uit één plek (lib/lid.js, lid_periode op de klok van de server)
async function tierVan(c, id, nu) { return lid.tier(c, id, nu); }

async function rekening(c, id, nu) {
  await rijen(c, 'INSERT IGNORE INTO bank_rekening (account_id, spaar, spaar_laagste, spaar_dag, kluis_niveau, bijgewerkt_op) VALUES (?, 0, 0, ?, 0, ?)',
    [id, new Date(TIJD.dagBegin(nu)), new Date(nu)]);
  const r = await rijen(c, 'SELECT spaar, spaar_laagste, spaar_dag, kluis_niveau FROM bank_rekening WHERE account_id = ? FOR UPDATE', [id]);
  return { spaar: Number(r[0].spaar), laagste: Number(r[0].spaar_laagste), dag: ms(r[0].spaar_dag), kluis: Number(r[0].kluis_niveau) };
}
async function bewaarRekening(c, id, rk, nu) {
  await rijen(c, 'UPDATE bank_rekening SET spaar = ?, spaar_laagste = ?, spaar_dag = ?, kluis_niveau = ?, bijgewerkt_op = ? WHERE account_id = ?',
    [rk.spaar, rk.laagste, new Date(rk.dag), rk.kluis, new Date(nu), id]);
}

// Hooguit `bedrag` innen van de rekeningen in `van` (volgorde telt): zwart, kluis en bank via het grootboek, spaar via de
// spaarrekening (eerst naar de bank, dan eraf; zo staat elke cent in het grootboek). Geeft wat geïnd is.
async function innen(o, rk, bedrag, van, soort, ref, detail) {
  let geind = 0;
  for (const m of van) {
    const nodig = bedrag - geind;
    if (nodig <= 0) break;
    if (m === 'spaar') {
      const x = Math.min(nodig, rk.spaar);
      if (x <= 0) continue;
      rk.spaar -= x;
      rk.laagste = Math.min(rk.laagste, rk.spaar);
      await bewaarRekening(o.c, o.accountId, rk, o.nu);
      await o.boek('bank', x, 'haal', { detail: { van: 'spaar', voor: ref } });
      await o.boek('bank', -x, soort, { ref, detail: Object.assign({ van: 'spaar' }, detail) });
      geind += x;
      continue;
    }
    const x = Math.min(nodig, o.tegoed[m]);
    if (x <= 0) continue;
    o.tegoed[m] = (await o.boek(m, -x, soort, { ref, detail })).saldo;
    geind += x;
  }
  return geind;
}

// Onderpand verkopen tot `nodig` gedekt is: zaken en panden, de grootste eerst, tegen `deel` van wat ze bij verkoop opbrengen
// (zaak: 60% van de inleg; pand: de waarde nu). De kas gaat eerst naar de bank, zoals bij gewoon verkopen.
async function verkoopOnderpand(o, nodig, deel, ref) {
  const bezit = require('./bezit');
  const ZAKEN = require('../../gedeeld/data/zaken');
  const belasting = require('../lib/belasting');
  const rij = await rijen(o.c, "SELECT * FROM bezit WHERE account_id = ? AND soort IN ('zaak', 'pand') ORDER BY inleg DESC, id FOR UPDATE", [o.accountId]);
  const verkocht = [];
  let opbrengst = 0;
  for (const r of rij) {
    if (opbrengst >= nodig) break;
    if (r.soort === 'zaak') { if (ZAKEN.zaak(r.ref)) await bezit.haalZaak(o, r); } else await bezit.haalPand(o, r);
    const waarde = r.soort === 'zaak' ? ZAKEN.verkoop(getal(r.inleg)) : (await belasting.waarden(o.c, [r], o.nu))[0];
    const x = Math.floor(waarde * deel);
    if (x > 0) await o.boek('bank', x, r.soort === 'zaak' ? 'zaak_verkoop' : 'pand_verkoop', { ref, detail: { onderpand: true, soort: r.soort, ref: r.ref, waarde } });
    await rijen(o.c, 'DELETE FROM bezit WHERE id = ?', [r.id]);
    verkocht.push({ soort: r.soort, ref: r.ref, opbrengst: x });
    opbrengst += x;
  }
  if (verkocht.length) o.tegoed = await tegoed.slot(o.c, o.accountId, o.nu);
  return { verkocht, opbrengst };
}

/*
 * Bijwerken (binnen opdracht.voer, tegoed vergrendeld): spaarrente per verstreken dagwissel, deposito's die op de klok van
 * de server af zijn, rente op leningen per begonnen dag, te laat bij de bank, knokploeg van de woekeraar.
 * Geeft { rk, gebeurd: [...] }.
 */
async function bijwerken(o, tier) {
  const id = o.accountId, nu = o.nu;
  tier = tier || await tierVan(o.c, id, o.nu);
  const gebeurd = [];
  const rk = await rekening(o.c, id, nu);

  // spaarrente: per dagwissel over het laagste saldo van die dag; daarna is het laagste saldo het saldo zelf
  let rente = 0, dagen = 0;
  for (let w = TIJD.volgendeWissel(rk.dag); w <= nu && dagen < 3660; w = TIJD.volgendeWissel(w)) {
    rente += spaarRente(rk.laagste, o.tegoed.rang);
    rk.laagste = rk.spaar;
    rk.dag = w;
    dagen++;
  }
  if (dagen) {
    if (rente > 0) {
      await o.boek('bank', rente, 'rente', { ref: 'spaar', detail: { dagen, tot: rk.dag, bronheffing: BANK.BRONHEFFING } });
      o.tegoed.bank += rente;
      gebeurd.push({ wat: 'spaarrente', bedrag: rente, dagen });
    }
    await bewaarRekening(o.c, id, rk, nu);
  }

  // deposito's die af zijn (eventueel verlengd voor VIP en High roller)
  const dep = await rijen(o.c, "SELECT * FROM deposito WHERE account_id = ? AND status = 'loopt' AND eind_op <= ? ORDER BY eind_op FOR UPDATE", [id, new Date(nu)]);
  const verlengMag = LID.van('zwartNaarKluis', tier);
  for (const d of dep) {
    const bedrag = Number(d.bedrag), n = Number(d.dagen);
    let eind = ms(d.eind_op), start = ms(d.start_op), totaal = Number(d.rente);
    for (;;) {
      const r = depositoRente(bedrag, n);
      if (r > 0) { await o.boek('bank', r, 'rente', { ref: 'deposito:' + d.id, detail: { dagen: n, eind, bronheffing: BANK.BRONHEFFING } }); o.tegoed.bank += r; }
      totaal += r;
      gebeurd.push({ wat: 'deposito', id: Number(d.id), rente: r, eind });
      if (Number(d.verlengen) && verlengMag) {
        start = eind; eind = eind + n * DAG;
        if (eind <= nu) continue;
        await rijen(o.c, 'UPDATE deposito SET start_op = ?, eind_op = ?, rente = ? WHERE id = ?', [new Date(start), new Date(eind), totaal, d.id]);
        break;
      }
      await o.boek('bank', bedrag, 'deposito_uit', { ref: 'deposito:' + d.id, detail: { dagen: n, eind } });
      o.tegoed.bank += bedrag;
      await rijen(o.c, "UPDATE deposito SET status = 'uitbetaald', rente = ?, afgerond_op = ? WHERE id = ?", [totaal, new Date(eind), d.id]);
      break;
    }
  }

  // leningen: rente per begonnen dag; bank te laat +0,5% per dag; woekeraar na 7 dagen de knokploeg
  const len = await rijen(o.c, "SELECT * FROM lening WHERE account_id = ? AND status IN ('open', 'achterstand') AND open_bedrag > 0 FOR UPDATE", [id]);
  for (const l of len) {
    const L = BANK.LENING[l.soort];
    const start = ms(l.start_op), eind = ms(l.eind_op);
    let open = Number(l.open_bedrag), gerekend = Number(l.gerekend);
    if (l.soort === 'woeker' && l.status === 'achterstand') {
      // de knokploeg kwam al; wat toen niet te halen was, halen ze bij elk volgend bezoek (zonder rente, zonder klappen)
      const geind = await innen(o, rk, open, ['zwart', 'kluis', 'bank', 'spaar'], 'woeker_aflos', 'lening:' + l.id, { knokploeg: true, rest: true });
      open -= geind;
      await rijen(o.c, 'UPDATE lening SET open_bedrag = ?, afgerond_op = ? WHERE id = ?', [open, open === 0 ? new Date(nu) : null, l.id]);
      if (geind > 0) gebeurd.push({ wat: 'knokploeg', id: Number(l.id), schuld: open + geind, geind, gezondheid: 0 });
      continue;
    }
    const tot = l.soort === 'woeker' ? Math.min(L.dagen, Math.max(1, Math.ceil((nu - start) / DAG))) : Math.max(1, Math.ceil((nu - start) / DAG));
    for (let p = gerekend + 1; p <= tot; p++) open = Math.ceil(open * (1 + L.rente + (p > L.dagen ? (L.laat || 0) : 0)));
    gerekend = Math.max(gerekend, tot);
    let status = l.status;
    if (l.soort === 'bank' && nu >= eind + L.verkoopNaDagen * DAG) {
      // te laat: de bank haalt het van je rekeningen en verkoopt daarna je onderpand (zaken en panden) tegen 80%
      // (01 §9.2). Wat dan nog openstaat, blijft staan en loopt op; bij elk bezoek haalt de bank weer wat er is.
      if (status === 'open') gebeurd.push({ wat: 'achterstand', id: Number(l.id), open });
      status = 'achterstand';
      let geind = await innen(o, rk, open, ['bank', 'spaar'], L.uit, 'lening:' + l.id, { achterstand: true });
      open -= geind;
      if (open > 0) {
        const v = await verkoopOnderpand(o, open, L.verkoopTegen, 'lening:' + l.id);
        if (v.verkocht.length) gebeurd.push({ wat: 'onderpand', id: Number(l.id), verkocht: v.verkocht, opbrengst: v.opbrengst });
        const x = await innen(o, rk, open, ['bank', 'spaar'], L.uit, 'lening:' + l.id, { achterstand: true, onderpand: true });
        open -= x; geind += x;
      }
      if (geind > 0) gebeurd.push({ wat: 'geind', id: Number(l.id), geind, open });
      await rijen(o.c, 'UPDATE lening SET open_bedrag = ?, gerekend = ?, status = ?, afgerond_op = ? WHERE id = ?',
        [open, gerekend, open === 0 ? 'afgelost' : status, open === 0 ? new Date(nu) : null, l.id]);
      continue;
    }
    if (l.soort === 'woeker' && nu >= eind) {
      // knokploeg: −40 gezondheid, schuld × 1,5 van zwart en kluis gehaald, en wat daar niet ligt van de bank en de
      // spaarrekening. Wat dan nog openstaat, blijft staan (misbruikronde 12 dec: eerst werd de rest kwijtgescholden, zodat
      // lenen, het geld wegzetten en de klappen nemen elke twee weken 3 × I(r) opleverde).
      const schuld = Math.ceil(open * L.knokFactor);
      const geind = await innen(o, rk, schuld, ['zwart', 'kluis', 'bank', 'spaar'], 'woeker_aflos', 'lening:' + l.id, { knokploeg: true });
      const st = await bron.laad(o.c, id, nu);
      await bron.schade(o, st, L.knokHp);
      await bron.bewaar(o.c, id, st, nu);
      await rijen(o.c, "UPDATE lening SET open_bedrag = ?, gerekend = ?, status = 'achterstand', afgerond_op = ? WHERE id = ?",
        [schuld - geind, gerekend, schuld - geind === 0 ? new Date(eind) : null, l.id]);
      gebeurd.push({ wat: 'knokploeg', id: Number(l.id), schuld, geind, gezondheid: -L.knokHp });
      continue;
    }
    await rijen(o.c, 'UPDATE lening SET open_bedrag = ?, gerekend = ?, status = ? WHERE id = ?', [open, gerekend, status, l.id]);
  }
  return { rk, gebeurd };
}

// Onderpand voor de bank: zaken en panden tegen 60% van hun waarde (boekwaarde `inleg` uit bezit, M2-03)
async function onderpand(c, id) {
  const r = await rijen(c, "SELECT COALESCE(SUM(inleg), 0) AS w FROM bezit WHERE account_id = ? AND soort IN ('zaak', 'pand')", [id]);
  return Math.floor(Number(r[0].w) * BANK.LENING.bank.onderpandDeel);
}

async function overzicht(o, rk, tier) {
  const id = o.accountId, nu = o.nu, rang = o.tegoed.rang;
  const I = E.I(rang);
  const dep = await rijen(o.c, "SELECT id, bedrag, dagen, rente_bp, start_op, eind_op, verlengen FROM deposito WHERE account_id = ? AND status = 'loopt' ORDER BY eind_op", [id]);
  const len = await rijen(o.c, "SELECT id, soort, hoofdsom, open_bedrag, rente_bp, start_op, eind_op, status, afgerond_op FROM lening WHERE account_id = ? AND (status IN ('open', 'achterstand') AND open_bedrag > 0 OR (soort = 'woeker' AND status = 'achterstand' AND eind_op > ?)) ORDER BY id", [id, new Date(nu - BANK.LENING.woeker.blokDagen * DAG)]);
  const pand = await onderpand(o.c, id);
  const K = BANK.KLUIS;
  // vermogensbelasting van de komende nacht (speeltest desktop punt 6): bedrag en moment, zodat de bank hem aankondigt
  const bel = await require('./spel').belastingVooruit(o.c, id, rang, nu);
  return {
    nu,
    tegoed: tegoed.voorBrowser(o.tegoed),
    belasting: bel,
    wit: bel.wit,                       // T.wit: spaar, vast en belegd (Start telt het mee; hertest punt 8)
    spaar: { saldo: rk.spaar, laagste: rk.laagste, rentePerDag: BANK.SPAAR.rente, plafond: E.centen(BANK.SPAAR.plafondI * I),
      volgendeRente: TIJD.volgendeWissel(rk.dag), vanafRang: BANK.SPAAR.vanafRang,
      // wat er bij de volgende dagwissel bijkomt als het laagste saldo van vandaag zo blijft: netto (na bronheffing), met
      // dezelfde spaarRente() die bijwerken() bij de dagwissel boekt
      renteMorgen: spaarRente(rk.laagste, rang), bronheffing: BANK.BRONHEFFING },
    kluis: { niveau: rk.kluis, ruimte: K.ruimte[rk.kluis], inhoud: o.tegoed.kluis, vanafRang: K.vanafRang,
      volgende: rk.kluis < 5 ? { niveau: rk.kluis + 1, ruimte: K.ruimte[rk.kluis + 1], kosten: K.kosten[rk.kluis + 1] } : null },
    deposito: {
      plekken: LID.van('depositoPlekken', tier), plafond: E.centen(BANK.DEPOSITO.plafondI * I), min: BANK.DEPOSITO.min,
      vanafRang: BANK.DEPOSITO.vanafRang, verlengenMag: !!LID.van('zwartNaarKluis', tier),
      looptijden: Object.keys(BANK.DEPOSITO.looptijden).map(Number).map(d => ({ dagen: d, rente: BANK.DEPOSITO.looptijden[d] / 1e4 })),
      lopend: dep.map(d => ({ id: Number(d.id), bedrag: Number(d.bedrag), dagen: Number(d.dagen), rente: Number(d.rente_bp) / 1e4,
        start: ms(d.start_op), eind: ms(d.eind_op), verlengen: !!Number(d.verlengen), uitkering: depositoRente(Number(d.bedrag), Number(d.dagen)) }))
    },
    leningen: len.map(l => ({ id: Number(l.id), soort: l.soort, hoofdsom: Number(l.hoofdsom), open: Number(l.open_bedrag),
      rentePerDag: Number(l.rente_bp) / 1e4, start: ms(l.start_op), eind: ms(l.eind_op), status: l.status,
      geblokkeerdTot: l.soort === 'woeker' && l.status === 'achterstand' ? ms(l.eind_op) + BANK.LENING.woeker.blokDagen * DAG : null })),
    lenen: {
      bank: { vanafRang: BANK.LENING.bank.vanafRang, rentePerDag: BANK.LENING.bank.rente, dagen: BANK.LENING.bank.dagen, onderpand: pand,
        max: Math.floor(pand * BANK.LENING.bank.deel) },
      woeker: { vanafRang: BANK.LENING.woeker.vanafRang, rentePerDag: BANK.LENING.woeker.rente, dagen: BANK.LENING.woeker.dagen,
        max: E.centen(BANK.LENING.woeker.maxI * I) }
    }
  };
}

// ---------------------------------------------------------------- acties

async function stort(o, b, rk) {
  eisRang(o, BANK.SPAAR.vanafRang, 'Sparen');
  const x = eisBedrag(b.bedrag);
  if (rk.spaar + x > E.PLAFOND_CENT) throw new SpelFout(409, 'plafond', 'Meer past er niet op deze rekening.');
  await o.boek('bank', -x, 'stort', { detail: { naar: 'spaar' } });
  o.tegoed.bank -= x;
  rk.spaar += x;                       // het laagste saldo van vandaag blijft staan: geld erin geeft pas morgen rente
  await bewaarRekening(o.c, o.accountId, rk, o.nu);
  return { gestort: x };
}

async function haal(o, b, rk) {
  const x = eisBedrag(b.bedrag);
  if (x > rk.spaar) throw new SpelFout(409, 'te_weinig', 'Zoveel staat er niet op je spaarrekening.', { saldo: rk.spaar });
  rk.spaar -= x;
  rk.laagste = Math.min(rk.laagste, rk.spaar);
  await o.boek('bank', x, 'haal', { detail: { van: 'spaar' } });
  o.tegoed.bank += x;
  await bewaarRekening(o.c, o.accountId, rk, o.nu);
  return { gehaald: x };
}

async function kluis(o, b, rk) {
  const x = eisBedrag(b.bedrag);
  if (b.richting === 'in') {
    eisRang(o, BANK.KLUIS.vanafRang, 'Een kluis');
    const ruimte = BANK.KLUIS.ruimte[rk.kluis] - o.tegoed.kluis;
    if (rk.kluis === 0) throw new SpelFout(409, 'geen_kluis', 'Je hebt nog geen kluis.');
    if (x > ruimte) throw new SpelFout(409, 'kluis_vol', 'Zoveel past er niet meer in je kluis.', { ruimte: Math.max(0, ruimte) });
    await o.boek('zwart', -x, 'kluis_in');
    await o.boek('kluis', x, 'kluis_in');
    o.tegoed.zwart -= x; o.tegoed.kluis += x;
    return { kluis: { in: x } };
  }
  if (b.richting === 'uit') {
    if (x > o.tegoed.kluis) throw new SpelFout(409, 'te_weinig', 'Zoveel ligt er niet in je kluis.', { saldo: o.tegoed.kluis });
    await o.boek('kluis', -x, 'kluis_uit');
    await o.boek('zwart', x, 'kluis_uit');
    o.tegoed.kluis -= x; o.tegoed.zwart += x;
    return { kluis: { uit: x } };
  }
  throw new SpelFout(400, 'ongeldig', 'Kies erin of eruit.');
}

async function kluisKoop(o, b, rk) {
  eisRang(o, BANK.KLUIS.vanafRang, 'Een kluis');
  if (rk.kluis >= 5) throw new SpelFout(409, 'max', 'Een grotere kluis is er niet.');
  const kosten = BANK.KLUIS.kosten[rk.kluis + 1];
  if (kosten > o.tegoed.bank) throw new SpelFout(409, 'te_weinig', 'Daar heb je niet genoeg geld voor op de bank.', { munt: 'bank', saldo: o.tegoed.bank, nodig: kosten });
  await o.boek('bank', -kosten, 'kluis_koop', { detail: { niveau: rk.kluis + 1 } });
  o.tegoed.bank -= kosten;
  rk.kluis += 1;
  await bewaarRekening(o.c, o.accountId, rk, o.nu);
  return { kluisGekocht: { niveau: rk.kluis, kosten } };
}

async function deposito(o, b, rk, tier) {
  eisRang(o, BANK.DEPOSITO.vanafRang, 'Een deposito');
  const dagen = Number(b.dagen);
  if (!BANK.DEPOSITO.looptijden[dagen]) throw new SpelFout(400, 'ongeldig', 'Kies 1, 3, 7 of 14 dagen.');
  const x = eisBedrag(b.bedrag);
  if (x < BANK.DEPOSITO.min) throw new SpelFout(409, 'te_klein', 'Een deposito is minimaal €\u00a01.000.', { min: BANK.DEPOSITO.min });
  const lening = await rijen(o.c, "SELECT 1 FROM lening WHERE account_id = ? AND soort = 'bank' AND status IN ('open', 'achterstand') AND open_bedrag > 0 LIMIT 1", [o.accountId]);
  if (lening.length) throw new SpelFout(409, 'lening_open', 'Met een lening bij de bank kun je geen deposito openen.');
  const lopend = await rijen(o.c, "SELECT bedrag FROM deposito WHERE account_id = ? AND status = 'loopt' FOR UPDATE", [o.accountId]);
  const plekken = LID.van('depositoPlekken', tier);
  if (lopend.length >= plekken) throw new SpelFout(409, 'plekken_vol', 'Al je depositoplekken zijn bezet.', { plekken });
  const plafond = E.centen(BANK.DEPOSITO.plafondI * E.I(o.tegoed.rang));
  const som = lopend.reduce((s, r) => s + Number(r.bedrag), 0);
  if (som + x > plafond) throw new SpelFout(409, 'plafond', 'Meer mag je op jouw rang niet vastzetten.', { plafond, vast: som });
  if (x > o.tegoed.bank) throw new SpelFout(409, 'te_weinig', 'Daar heb je niet genoeg geld voor op de bank.', { munt: 'bank', saldo: o.tegoed.bank, nodig: x });
  const verlengen = b.verlengen === true && !!LID.van('zwartNaarKluis', tier);
  const r = await rijen(o.c, `INSERT INTO deposito (account_id, bedrag, dagen, rente_bp, start_op, eind_op, verlengen, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'loopt')`, [o.accountId, x, dagen, BANK.DEPOSITO.looptijden[dagen], new Date(o.nu), new Date(o.nu + dagen * DAG), verlengen ? 1 : 0]);
  await o.boek('bank', -x, 'deposito_in', { ref: 'deposito:' + r.insertId, detail: { dagen } });
  o.tegoed.bank -= x;
  return { geopend: { id: Number(r.insertId), bedrag: x, dagen, eind: o.nu + dagen * DAG, uitkering: depositoRente(x, dagen), verlengen } };
}

async function depositoStop(o, b) {
  const did = Number(b.id);
  if (!Number.isSafeInteger(did) || did <= 0) throw new SpelFout(400, 'ongeldig', 'Welk deposito?');
  const r = await rijen(o.c, "SELECT * FROM deposito WHERE id = ? AND account_id = ? AND status = 'loopt' FOR UPDATE", [did, o.accountId]);
  if (!r.length) throw new SpelFout(404, 'onbekend', 'Dit deposito loopt niet (meer).');
  const bedrag = Number(r[0].bedrag);
  const boete = Math.ceil(bedrag * BANK.DEPOSITO.boete);
  const terug = bedrag - boete;
  await o.boek('bank', terug, 'deposito_uit', { ref: 'deposito:' + did, detail: { gestopt: true, boete } });
  o.tegoed.bank += terug;
  await rijen(o.c, "UPDATE deposito SET status = 'opgezegd', afgerond_op = ? WHERE id = ?", [new Date(o.nu), did]);
  return { gestopt: { id: did, terug, boete } };
}

async function lenen(o, b) {
  const soort = b.soort;
  const L = BANK.LENING[soort];
  if (!L) throw new SpelFout(400, 'ongeldig', 'Kies de bank of de woekeraar.');
  eisRang(o, L.vanafRang, soort === 'bank' ? 'Lenen bij de bank' : 'De woekeraar');
  const x = eisBedrag(b.bedrag);
  const open = await rijen(o.c, "SELECT id, status, eind_op, open_bedrag FROM lening WHERE account_id = ? AND soort = ? AND (status = 'open' OR (status = 'achterstand' AND (open_bedrag > 0 OR eind_op > ?))) FOR UPDATE",
    [o.accountId, soort, new Date(o.nu - (L.blokDagen || 0) * DAG)]);
  if (open.some(l => l.status === 'open' || Number(l.open_bedrag) > 0)) throw new SpelFout(409, 'lening_open', 'Je hebt hier al een lening lopen.');
  if (open.length) {
    const tot = Math.max(...open.map(l => ms(l.eind_op) + L.blokDagen * DAG));
    throw new SpelFout(409, 'geblokkeerd', 'Ome Sjors wil je voorlopig niet zien.', { tot });
  }
  const max = soort === 'bank' ? Math.floor((await onderpand(o.c, o.accountId)) * L.deel) : E.centen(L.maxI * E.I(o.tegoed.rang));
  if (x > max) throw new SpelFout(409, 'te_veel', soort === 'bank' ? 'Zoveel leent de bank je niet op jouw onderpand.' : 'Zoveel leent Ome Sjors je niet.', { max });
  const eind = o.nu + L.dagen * DAG;
  // de eerste dag rente staat er meteen op: lenen is nooit gratis, ook niet voor een paar minuten
  const meteen = Math.ceil(x * (1 + L.rente));
  const r = await rijen(o.c, `INSERT INTO lening (account_id, soort, hoofdsom, open_bedrag, rente_bp, gerekend, start_op, eind_op, status)
    VALUES (?, ?, ?, ?, ?, 1, ?, ?, 'open')`, [o.accountId, soort, x, meteen, Math.round(L.rente * 1e4), new Date(o.nu), new Date(eind)]);
  await o.boek(L.munt, x, L.in, { ref: 'lening:' + r.insertId, detail: { dagen: L.dagen, rente: L.rente } });
  o.tegoed[L.munt] += x;
  return { lening: { id: Number(r.insertId), soort, bedrag: x, open: meteen, eind } };
}

async function aflossen(o, b) {
  const L = BANK.LENING[b.soort];
  if (!L) throw new SpelFout(400, 'ongeldig', 'Kies de bank of de woekeraar.');
  const r = await rijen(o.c, "SELECT * FROM lening WHERE account_id = ? AND soort = ? AND status IN ('open', 'achterstand') AND open_bedrag > 0 ORDER BY id LIMIT 1 FOR UPDATE", [o.accountId, b.soort]);
  if (!r.length) throw new SpelFout(404, 'geen_lening', 'Je hebt hier geen lening lopen.');
  const open = Number(r[0].open_bedrag);
  const x = b.bedrag === undefined ? open : Math.min(eisBedrag(b.bedrag), open);
  if (x > o.tegoed[L.munt]) throw new SpelFout(409, 'te_weinig', 'Daar heb je niet genoeg geld voor.', { munt: L.munt, saldo: o.tegoed[L.munt], nodig: x });
  await o.boek(L.munt, -x, L.uit, { ref: 'lening:' + r[0].id });
  o.tegoed[L.munt] -= x;
  const rest = open - x;
  await rijen(o.c, 'UPDATE lening SET open_bedrag = ?, status = ?, afgerond_op = ? WHERE id = ?',
    // een woekerschuld na de knokploeg blijft 'achterstand', ook als hij af is: de 7 dagen zonder woekeraar blijven staan
    [rest, rest === 0 && !(b.soort === 'woeker' && r[0].status === 'achterstand') ? 'afgelost' : r[0].status, rest === 0 ? new Date(o.nu) : null, r[0].id]);
  return { afgelost: { id: Number(r[0].id), bedrag: x, open: rest } };
}

// ---------------------------------------------------------------- routes

function bank(app, ctx) {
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

  app.get('/api/bank', lezen, doe(async (req, res) => {
    const id = speler(req);
    const uit = await opdracht.voer(ctx.db, { accountId: id, sleutel: null, herkomst: 'server', route: 'bank/bij', nu: klok() }, async o => {
      const tier = await tierVan(o.c, id, o.nu);
      const { rk, gebeurd } = await bijwerken(o, tier);
      return Object.assign({ gebeurd }, await overzicht(o, rk, tier));
    });
    stuur(res, uit.antwoord);
  }));

  // Elke actie: eerst bijwerken (wat afliep), dan de actie, dan het nieuwe overzicht.
  function actie(pad, route, velden, fn) {
    app.post(pad, schrijven, doe(async (req, res) => {
      const id = speler(req);
      const b = req.body || {};
      const verzoek = {};
      for (const v of velden) verzoek[v] = b[v];
      VELDEN.eis(b, velden);
      const uit = await opdracht.voer(ctx.db, { accountId: id, sleutel: b.opdracht, herkomst: 'speler', route, verzoek, nu: klok() }, async o => {
        const tier = await tierVan(o.c, id, o.nu);
        const { rk, gebeurd } = await bijwerken(o, tier);
        const wat = await fn(o, b, rk, tier);
        return Object.assign(wat, { gebeurd }, await overzicht(o, rk, tier));
      });
      stuur(res, uit.antwoord);
    }));
  }

  actie('/api/bank/stort', 'bank/stort', ['bedrag'], stort);
  actie('/api/bank/haal', 'bank/haal', ['bedrag'], haal);
  actie('/api/bank/kluis', 'bank/kluis', ['richting', 'bedrag'], kluis);
  actie('/api/bank/kluis/koop', 'bank/kluis-koop', [], kluisKoop);
  actie('/api/bank/deposito', 'bank/deposito', ['dagen', 'bedrag', 'verlengen'], deposito);
  actie('/api/bank/deposito/stop', 'bank/deposito-stop', ['id'], depositoStop);
  actie('/api/bank/lening', 'bank/lening', ['soort', 'bedrag'], lenen);
  actie('/api/bank/aflos', 'bank/aflos', ['soort', 'bedrag'], aflossen);
}

module.exports = bank;
module.exports.BANK = BANK;
module.exports.bijwerken = bijwerken;
module.exports.depositoRente = depositoRente;
module.exports.spaarRente = spaarRente;
module.exports.leenSchuld = leenSchuld;
