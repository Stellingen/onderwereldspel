'use strict';
// Bezit (M2-03, ontwerp 01 §9.8 en §9.9, FEITEN §4, §7.4 en §9): zaken, panden, auto's, woning en de kas.
//
//   GET  /api/bezit                                   alles wat je hebt en kunt kopen, met de kas op de klok van de server
//   POST /api/bezit/zaak/koop      {zaak, opdracht}   een zaak kopen (bank); elke zaak één keer, hooguit 9 voor iedereen
//   POST /api/bezit/zaak/verbouw   {zaak, opdracht}   naar niveau 2 of 3 (bank); het nieuwe netto telt na de bouwtijd
//   POST /api/bezit/zaak/verkoop   {zaak, opdracht}   kas eerst naar de bank, dan 60% van de inleg
//   POST /api/bezit/ophalen        {opdracht}         de kas van alle zaken en de huur van alle panden naar de bank
//   POST /api/bezit/pand/koop      {pand, zwart?, opdracht}   prijs × index, 4% overdracht; zwart = witwasroute 5
//   POST /api/bezit/pand/verkoop   {id, opdracht}     na 72 uur, 1% notaris
//   POST /api/bezit/auto/koop      {klasse, opdracht} van de bank, zolang de garage niet vol is
//   POST /api/bezit/auto/verkoop   {id, via, opdracht}   heler (zwart 70%), sloop (zwart 40%, hitte −10), particulier (wit 75%)
//   POST /api/bezit/woning         {woning, wijze, opdracht}  huren (per dag) of kopen; wie vertrekt uit een koopwoning verkoopt hem
//   POST /api/bezit/status/koop    {ding, opdracht}   statusbezit (gedeeld/data/status.js): wit, niet te verkopen, geen vermogen
//
// De kas: opbrengst loopt per zaak (en per pand) op de klok van de server: floor(netto × verstreken tijd / dag) min wat al
// is opgehaald (gedeeld/data/zaken.js opbrengst). Daardoor is een dag weg precies gelijk aan een dag lang elk uur ophalen,
// en verdient een lid niets meer dan een gratis speler. "Kas vol" (LID.kasVolUur) is alleen het moment van de melding:
// er gaat nooit opbrengst verloren (afwijking van 01 §5 "daarna stopt de kas"; zie het eindverslag van M2-03).
// Wit staat op de bank: kopen gaat van de bank, opbrengst gaat naar de bank. Zwart is contant.
// Elke POST loopt door lib/opdracht.js: zelfde sleutel = zelfde antwoord, één boeking. Tijd = de klok van de server.

const express = require('express');
const LID = require('../../gedeeld/regels/lid');
const T = require('../../gedeeld/regels/tijden');
const RANG = require('../../gedeeld/regels/rangen');
const R = require('../../gedeeld/bronnen');
const ZAKEN = require('../../gedeeld/data/zaken');
const PANDEN = require('../../gedeeld/data/panden');
const AUTOS = require('../../gedeeld/data/autos');
const WONINGEN = require('../../gedeeld/data/woningen');
const STATUS = require('../../gedeeld/data/status');
const opdracht = require('../lib/opdracht');
const tegoed = require('../lib/tegoed');
const belasting = require('../lib/belasting');
const bron = require('../lib/bron');
const lid = require('../lib/lid');
const witwas = require('./witwas');
const TIJD = require('../../gedeeld/tijd');
const VELDEN = require('../lib/velden');
const { SpelFout, rijen, getal } = require('../lib/boek');
const { sessie } = require('../mw/sessie');
const { vereisApparaat } = require('../mw/apparaat');

const json = express.json({ limit: '4kb' });
const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());
const leesJson = belasting.leesJson;

function stuurFout(res, e) {
  res.status(e.status).set('Cache-Control', 'no-store').json(Object.assign({ fout: e.tekst, code: e.code }, e.extra));
}

// lidmaatschap uit één plek (lib/lid.js, lid_periode op de klok van de server)
async function tierVan(c, id, nu) { return lid.tier(c, id, nu); }

function eisRang(rang, nodig) {
  if (rang < nodig) throw new SpelFout(403, 'rang_te_laag', `Dit kan pas vanaf ${RANG.RANGEN[nodig].naam}.`, { rang: nodig });
}

async function bezitVan(c, id, soort, slot = false) {
  return rijen(c, `SELECT * FROM bezit WHERE account_id = ? AND soort = ? ORDER BY id${slot ? ' FOR UPDATE' : ''}`, [id, soort]);
}

// ---------------------------------------------------------------- kas van zaken en panden

function zaakStaat(r) {
  const d = leesJson(r.data) || {};
  return { id: r.ref, niveau: Number(r.niveau), anker: ms(r.kas_sinds), betaald: d.betaald || 0, open: d.open || 0,
    bouwNaar: d.bouwNaar || null, bouwKlaar: d.bouwKlaar || null };
}

// Kas van een zaakrij op tijdstip t (zie ZAKEN.kasOp), plus de data om terug te schrijven.
function zaakKas(r, t) {
  const st = zaakStaat(r);
  const k = ZAKEN.kasOp(st, t);
  const data = Object.assign({}, leesJson(r.data) || {}, { betaald: k.betaald, open: k.open });
  if (k.klaar) { delete data.bouwNaar; delete data.bouwKlaar; }
  return { kas: k.kas, niveau: k.niveau, anker: k.anker, data, bouwt: !k.klaar && !!st.bouwNaar };
}

function pandKas(r, t) {
  const d = leesJson(r.data) || {};
  const netto = PANDEN.nettoPerDag(getal(r.inleg));
  return { kas: ZAKEN.opbrengst(netto, ms(r.kas_sinds), t) - (d.betaald || 0), netto, data: d };
}

// Bewaar een zaak op tijdstip t na het uitbetalen van `betaal` centen uit de kas.
async function bewaarZaak(c, r, k, betaal) {
  const data = Object.assign({}, k.data);
  // betaal komt eerst uit `open` (stuk van voor een verbouwing), dan uit het lopende stuk
  const uitOpen = Math.min(data.open || 0, betaal);
  data.open = (data.open || 0) - uitOpen;
  data.betaald = (data.betaald || 0) + (betaal - uitOpen);
  await rijen(c, 'UPDATE bezit SET niveau = ?, kas_sinds = ?, data = ? WHERE id = ?', [k.niveau, new Date(k.anker), JSON.stringify(data), r.id]);
}

// Kas van één zaak uitbetalen naar de bank (binnen een opdracht). Geeft het bedrag.
async function haalZaak(o, r) {
  const k = zaakKas(r, o.nu);
  if (k.kas > 0) await o.boek('bank', k.kas, 'zaak_kas', { ref: 'zaak:' + r.ref, detail: { zaak: r.ref, niveau: k.niveau } });
  await bewaarZaak(o.c, r, k, Math.max(0, k.kas));
  return Math.max(0, k.kas);
}

async function haalPand(o, r) {
  const k = pandKas(r, o.nu);
  if (k.kas > 0) {
    await o.boek('bank', k.kas, 'huur', { ref: 'pand:' + r.id, detail: { pand: r.ref } });
    await rijen(o.c, 'UPDATE bezit SET data = ? WHERE id = ?', [JSON.stringify(Object.assign({}, k.data, { betaald: (k.data.betaald || 0) + k.kas })), r.id]);
  }
  return Math.max(0, k.kas);
}

// ---------------------------------------------------------------- woning

async function woningRij(c, id, slot = false) {
  const r = await rijen(c, `SELECT * FROM bezit WHERE account_id = ? AND soort = 'woning' ORDER BY id LIMIT 1${slot ? ' FOR UPDATE' : ''}`, [id]);
  return r[0] || null;
}

// Effect van de woning voor de bronnen: { woning (extra tank), hpBonus, kluisMax }. Voor lib/bron.js.
async function woningEffect(q, id) {
  const r = await woningRij(q, id);
  return WONINGEN.effect(r ? r.ref : WONINGEN.WN.START);
}

// ---------------------------------------------------------------- overzicht

async function overzicht(o, tier) {
  const id = o.accountId, nu = o.nu, rang = o.tegoed.rang;
  const zr = await bezitVan(o.c, id, 'zaak');
  const pr = await bezitVan(o.c, id, 'pand');
  const ar = await bezitVan(o.c, id, 'auto');
  const wr = await woningRij(o.c, id);
  const volUur = LID.kasVolUur[tier];

  const eigen = new Map(zr.map(r => [r.ref, r]));
  const zaken = ZAKEN.ZAKEN.map(z => {
    const r = eigen.get(z.id);
    const uit = { id: z.id, naam: z.naam, rij: z.rij, vanafRang: z.rang, open: rang >= z.rang, prijs: z.prijs, netto: ZAKEN.netto(z, 1),
      terugDagen: z.terugDagen };
    if (!r) return uit;
    const k = zaakKas(r, nu);
    const netto = ZAKEN.netto(z, k.niveau);
    return Object.assign(uit, {
      van: true, niveau: k.niveau, netto, omzet: ZAKEN.omzet(z, k.niveau), kas: k.kas,
      kasVol: k.kas >= Math.floor(netto * volUur / 24), inleg: getal(r.inleg), verkoop: ZAKEN.verkoop(getal(r.inleg)),
      verbouw: k.niveau < ZAKEN.Z.NIVEAU_MAX && !k.bouwt ? { naar: k.niveau + 1, prijs: ZAKEN.verbouwPrijs(z, k.niveau + 1) } : null,
      bouwt: k.bouwt ? { naar: (leesJson(r.data) || {}).bouwNaar, klaar: (leesJson(r.data) || {}).bouwKlaar } : null,
      witwas: ZAKEN.witwasCapaciteit(z, k.niveau)
    });
  });

  const idx = await belasting.indexen(o.c, [...Object.values(PANDEN.STADSDELEN).map(s => s.index), ...AUTOS.KLASSEN.map(k => k.index)]);
  const pw = await belasting.waarden(o.c, pr, nu);
  const panden = {
    max: PANDEN.P.MAX,
    soorten: PANDEN.PANDEN.map(p => ({ id: p.id, naam: p.naam, stadsdeel: p.stadsdeel, vanafRang: p.rang, open: rang >= p.rang,
      prijs: PANDEN.prijs(p, idx[PANDEN.indexFonds(p)]), overdracht: PANDEN.overdracht(PANDEN.prijs(p, idx[PANDEN.indexFonds(p)])) })),
    van: pr.map((r, i) => {
      const k = pandKas(r, nu);
      return { id: Number(r.id), pand: r.ref, aankoop: getal(r.inleg), waarde: pw[i], netto: k.netto, kas: k.kas,
        verkopenVanaf: ms(r.sinds) + T.duur('vastgoedHouden', tier) * 1000 };
    })
  };

  const aw = await belasting.waarden(o.c, ar, nu);
  const autos = {
    garage: LID.garage[tier],
    klassen: AUTOS.KLASSEN.map(k => ({ id: k.id, naam: k.naam, vanafRang: k.rang, open: rang >= k.rang, prijs: Math.floor(k.basis * idx[k.index]) })),
    van: ar.map((r, i) => {
      const d = leesJson(r.data) || {};
      return { id: Number(r.id), klasse: r.ref, model: d.model || null, gestolen: !!d.gestolen, staat: typeof d.staat === 'number' ? d.staat : 1, waarde: aw[i],
        heler: AUTOS.afzet(aw[i], 'heler'), sloop: AUTOS.afzet(aw[i], 'sloop'), particulier: d.gestolen ? null : AUTOS.afzet(aw[i], 'particulier') };
    })
  };

  const wd = wr ? leesJson(wr.data) || {} : {};
  const woning = {
    nu: wr ? { id: wr.ref, wijze: wd.wijze || 'gratis', achterstand: wd.achterstand || 0 } : { id: WONINGEN.WN.START, wijze: 'gratis', achterstand: 0 },
    soorten: WONINGEN.WONINGEN.map(w => ({ id: w.id, naam: w.naam, vanafRang: w.rang, open: rang >= w.rang && (!w.tier || w.tier === tier),
      koop: w.koop, huur: w.huur, tank: w.tank, herstel: w.herstel, kluisMax: w.kluisMax, alleen: w.tier }))
  };

  const bel = await belasting.morgen(o.c, id, rang, nu);
  return {
    nu, zaken: { max: ZAKEN.Z.MAX, aantal: zr.length, kasVolUur: volUur, lijst: zaken },
    status: await statusVan(o.c, id, rang),
    panden, autos, woning,
    belasting: { morgen: bel.bedrag, vermogen: bel.vermogen.totaal, vrijstelling: bel.vrijstelling, dagWissel: TIJD.volgendeWissel(nu) },
    tegoed: tegoed.voorBrowser(o.tegoed)
  };
}

// ---------------------------------------------------------------- statusbezit (gedeeld/data/status.js)
// Wat je hebt, wat er te koop is, je titel en rand. Geeft { lijst: [{id, naam, vanafRang, open, prijs, max, aantal}], titel,
// rand, uitgegeven }. Telt niet als vermogen (lib/belasting.js neemt alleen zaken, panden en auto's) en is niet te verkopen.
async function statusVan(q, id, rang) {
  const r = await rijen(q, "SELECT ref, aantal FROM bezit WHERE account_id = ? AND soort = 'status'", [id]);
  const heb = Object.fromEntries(r.map(x => [x.ref, Number(x.aantal)]));
  const h = STATUS.hoogste(Object.keys(heb));
  return {
    lijst: STATUS.lijst().map(d => ({ id: d.id, naam: d.naam, vanafRang: d.rang, open: rang >= d.rang, prijs: d.prijs, max: d.max,
      aantal: heb[d.id] || 0, titel: d.titel, rand: d.rand })),
    titel: h ? h.titel : null, rand: h ? h.rand : null,
    uitgegeven: STATUS.lijst().reduce((x, d) => x + (heb[d.id] || 0) * d.prijs, 0), terug: STATUS.S.TERUG
  };
}

// Een statusding kopen met wit geld van de bank (idempotent via de opdracht). Niet te verkopen.
async function statusKoop(o, b, tier) {
  const d = STATUS.ding(b.ding);
  if (!d) throw new SpelFout(400, 'ongeldig', 'Dit ken ik niet.');
  eisRang(o.tegoed.rang, d.rang);
  const r = await rijen(o.c, "SELECT id, aantal FROM bezit WHERE account_id = ? AND soort = 'status' AND ref = ? FOR UPDATE", [o.accountId, d.id]);
  const heb = r.length ? Number(r[0].aantal) : 0;
  if (heb >= d.max) throw new SpelFout(409, 'al_van_jou', d.max > 1 ? `Je hebt er al ${d.max}.` : 'Dit heb je al.', { max: d.max });
  if (d.prijs > o.tegoed.bank) throw new SpelFout(409, 'te_weinig', 'Daar heb je niet genoeg geld voor op de bank.', { munt: 'bank', saldo: o.tegoed.bank, nodig: d.prijs });
  const x = await o.boek('bank', -d.prijs, STATUS.S.SOORT, { ref: 'status:' + d.id, detail: { ding: d.id, nr: heb + 1 } });
  o.tegoed.bank = x.saldo;
  if (r.length) await rijen(o.c, 'UPDATE bezit SET aantal = aantal + 1, inleg = inleg + ? WHERE id = ?', [d.prijs, r[0].id]);
  else await rijen(o.c, "INSERT INTO bezit (account_id, soort, ref, aantal, inleg, sinds) VALUES (?, 'status', ?, 1, ?, ?)", [o.accountId, d.id, d.prijs, new Date(o.nu)]);
  return Object.assign({ gekocht: { ding: d.id, prijs: d.prijs, aantal: heb + 1 } }, await overzicht(o, tier));
}

// ---------------------------------------------------------------- acties

async function zaakKoop(o, b, tier) {
  const z = ZAKEN.zaak(b.zaak);
  if (!z) throw new SpelFout(400, 'ongeldig', 'Deze zaak ken ik niet.');
  eisRang(o.tegoed.rang, z.rang);
  const zr = await bezitVan(o.c, o.accountId, 'zaak', true);
  if (zr.some(r => r.ref === z.id)) throw new SpelFout(409, 'al_van_jou', 'Deze zaak is al van jou.');
  if (zr.length >= ZAKEN.Z.MAX) throw new SpelFout(409, 'max', `Je hebt al ${ZAKEN.Z.MAX} zaken. Meer kan niet.`, { max: ZAKEN.Z.MAX });
  const x = await o.boek('bank', -z.prijs, 'zaak_koop', { ref: 'zaak:' + z.id, detail: { zaak: z.id } });
  o.tegoed.bank = x.saldo;
  await rijen(o.c, `INSERT INTO bezit (account_id, soort, ref, niveau, inleg, sinds, kas_sinds, data) VALUES (?, 'zaak', ?, 1, ?, ?, ?, ?)`,
    [o.accountId, z.id, z.prijs, new Date(o.nu), new Date(o.nu), JSON.stringify({ betaald: 0, open: 0 })]);
  return Object.assign({ gekocht: { zaak: z.id, prijs: z.prijs } }, await overzicht(o, tier));
}

async function eigenZaak(o, id) {
  const z = ZAKEN.zaak(id);
  if (!z) throw new SpelFout(400, 'ongeldig', 'Deze zaak ken ik niet.');
  const r = await rijen(o.c, "SELECT * FROM bezit WHERE account_id = ? AND soort = 'zaak' AND ref = ? FOR UPDATE", [o.accountId, z.id]);
  if (!r.length) throw new SpelFout(404, 'niet_van_jou', 'Deze zaak is niet van jou.');
  return { z, r: r[0] };
}

async function zaakVerbouw(o, b, tier) {
  const { z, r } = await eigenZaak(o, b.zaak);
  const k = zaakKas(r, o.nu);
  if (k.bouwt) throw new SpelFout(409, 'bezig', 'Er wordt al verbouwd.');
  if (k.niveau >= ZAKEN.Z.NIVEAU_MAX) throw new SpelFout(409, 'max', 'Verder verbouwen kan niet.');
  const naar = k.niveau + 1;
  const prijs = ZAKEN.verbouwPrijs(z, naar);
  const x = await o.boek('bank', -prijs, 'zaak_bouw', { ref: 'zaak:' + z.id, detail: { zaak: z.id, naar } });
  o.tegoed.bank = x.saldo;
  const klaar = o.nu + Math.round(T.duur(ZAKEN.Z.BOUW[naar - 1], tier) * 1000);
  // de kas loopt door op het oude niveau tot de bouw klaar is
  const data = Object.assign({}, k.data, { bouwNaar: naar, bouwKlaar: klaar });
  await rijen(o.c, 'UPDATE bezit SET niveau = ?, kas_sinds = ?, inleg = inleg + ?, data = ? WHERE id = ?',
    [k.niveau, new Date(k.anker), prijs, JSON.stringify(data), r.id]);
  return Object.assign({ verbouw: { zaak: z.id, naar, prijs, klaar } }, await overzicht(o, tier));
}

// Zaken en panden zijn het onderpand van een lening bij de bank (routes/bank.js): zolang die loopt, verkoop je ze niet
// (misbruikronde 12 dec: lenen op je zaken en ze dan verkopen liet de bank met lege handen staan).
async function eisGeenLening(o) {
  const l = await rijen(o.c, "SELECT id FROM lening WHERE account_id = ? AND soort = 'bank' AND status IN ('open', 'achterstand') AND open_bedrag > 0 LIMIT 1", [o.accountId]);
  if (l.length) throw new SpelFout(409, 'onderpand', 'Dit is het onderpand van je lening bij de bank. Los eerst af.');
}
async function zaakVerkoop(o, b, tier) {
  const { z, r } = await eigenZaak(o, b.zaak);
  await eisGeenLening(o);
  const kas = await haalZaak(o, r);
  const terug = ZAKEN.verkoop(getal(r.inleg));
  if (terug > 0) await o.boek('bank', terug, 'zaak_verkoop', { ref: 'zaak:' + z.id, detail: { zaak: z.id, inleg: getal(r.inleg) } });
  await rijen(o.c, 'DELETE FROM bezit WHERE id = ?', [r.id]);
  o.tegoed = await tegoed.slot(o.c, o.accountId, o.nu);
  return Object.assign({ verkocht: { zaak: z.id, kas, terug } }, await overzicht(o, tier));
}

async function ophalen(o, tier) {
  let zaken = 0, panden = 0;
  for (const r of await bezitVan(o.c, o.accountId, 'zaak', true)) zaken += await haalZaak(o, r);
  for (const r of await bezitVan(o.c, o.accountId, 'pand', true)) panden += await haalPand(o, r);
  o.tegoed = await tegoed.slot(o.c, o.accountId, o.nu);
  return Object.assign({ opgehaald: { zaken, panden, samen: zaken + panden } }, await overzicht(o, tier));
}

async function pandKoop(o, b, tier, worp) {
  const p = PANDEN.pand(b.pand);
  if (!p) throw new SpelFout(400, 'ongeldig', 'Dit pand ken ik niet.');
  eisRang(o.tegoed.rang, p.rang);
  const zwart = b.zwart === undefined ? 0 : b.zwart;
  if (!Number.isSafeInteger(zwart) || zwart < 0) throw new SpelFout(400, 'ongeldig', 'Dat bedrag klopt niet.');
  const pr = await bezitVan(o.c, o.accountId, 'pand', true);
  if (pr.length >= PANDEN.P.MAX) throw new SpelFout(409, 'max', `Je hebt al ${PANDEN.P.MAX} panden. Meer kan niet.`, { max: PANDEN.P.MAX });
  const koopsom = PANDEN.prijs(p, await belasting.index(o.c, PANDEN.indexFonds(p)));
  const overdracht = PANDEN.overdracht(koopsom);
  const max = PANDEN.zwartMax(koopsom);
  if (zwart > max) throw new SpelFout(409, 'plafond', 'Hooguit 30% van de koopsom kan zwart.', { plafond: max });
  const gedektMax = Math.floor(zwart * (1 - witwas.ROUTES.vastgoed.KOSTEN));
  const bankNodig = koopsom - gedektMax + overdracht;
  if (bankNodig > o.tegoed.bank) throw new SpelFout(409, 'te_weinig', 'Daar heb je niet genoeg op de bank voor.', { munt: 'bank', saldo: o.tegoed.bank, nodig: bankNodig });

  const ww = await witwas.vastgoed(o, { pandId: p.id, koopsom, zwart }, worp);
  if (!ww.gelukt) {
    // de notaris valt door de mand: het zwarte deel is weg en de koop gaat niet door
    return Object.assign({ mislukt: { pand: p.id, zwart, reden: 'notaris' } }, await overzicht(o, tier));
  }
  const x = await o.boek('bank', -(koopsom - ww.gedekt), 'pand_koop', { ref: 'pand:' + p.id, detail: { pand: p.id, koopsom, zwart, gedekt: ww.gedekt } });
  const y = await o.boek('bank', -overdracht, 'belasting', { ref: 'pand:' + p.id, detail: { soort: 'overdracht', koopsom } });
  o.tegoed.bank = y.saldo;
  void x;
  await rijen(o.c, `INSERT INTO bezit (account_id, soort, ref, inleg, zwart_deel, sinds, kas_sinds, data) VALUES (?, 'pand', ?, ?, ?, ?, ?, ?)`,
    [o.accountId, p.id, koopsom, zwart, new Date(o.nu), new Date(o.nu), JSON.stringify({ betaald: 0 })]);
  return Object.assign({ gekocht: { pand: p.id, koopsom, overdracht, zwart, gedekt: ww.gedekt } }, await overzicht(o, tier));
}

async function pandVerkoop(o, b, tier) {
  if (!Number.isSafeInteger(b.id)) throw new SpelFout(400, 'ongeldig', 'Welk pand?');
  const r = (await rijen(o.c, "SELECT * FROM bezit WHERE id = ? AND account_id = ? AND soort = 'pand' FOR UPDATE", [b.id, o.accountId]))[0];
  if (!r) throw new SpelFout(404, 'niet_van_jou', 'Dit pand is niet van jou.');
  const vanaf = ms(r.sinds) + T.duur('vastgoedHouden', tier) * 1000;
  if (o.nu < vanaf) throw new SpelFout(409, 'te_vroeg', 'Een pand verkoop je pas na 72 uur.', { vanaf });
  await eisGeenLening(o);
  const huur = await haalPand(o, r);
  const waarde = (await belasting.waarden(o.c, [r], o.nu))[0];
  const terug = waarde - PANDEN.notaris(waarde);
  if (terug > 0) await o.boek('bank', terug, 'pand_verkoop', { ref: 'pand:' + r.ref, detail: { pand: r.ref, waarde } });
  await rijen(o.c, 'DELETE FROM bezit WHERE id = ?', [r.id]);
  o.tegoed = await tegoed.slot(o.c, o.accountId, o.nu);
  return Object.assign({ verkocht: { id: Number(r.id), pand: r.ref, waarde, terug, huur } }, await overzicht(o, tier));
}

async function autoKoop(o, b, tier) {
  const k = AUTOS.klasse(b.klasse);
  if (!k) throw new SpelFout(400, 'ongeldig', 'Deze auto ken ik niet.');
  eisRang(o.tegoed.rang, k.rang);
  const ar = await bezitVan(o.c, o.accountId, 'auto', true);
  if (ar.length >= LID.garage[tier]) throw new SpelFout(409, 'garage_vol', 'Je garage is vol.', { max: LID.garage[tier] });
  const prijs = Math.floor(k.basis * await belasting.index(o.c, k.index));
  const x = await o.boek('bank', -prijs, 'auto_koop', { ref: 'auto:' + k.id, detail: { klasse: k.id } });
  o.tegoed.bank = x.saldo;
  await rijen(o.c, `INSERT INTO bezit (account_id, soort, ref, inleg, sinds, data) VALUES (?, 'auto', ?, ?, ?, ?)`,
    [o.accountId, k.id, k.basis, new Date(o.nu), JSON.stringify({ staat: 1, gestolen: false })]);
  return Object.assign({ gekocht: { klasse: k.id, prijs } }, await overzicht(o, tier));
}

async function autoVerkoop(o, b, tier) {
  if (!Number.isSafeInteger(b.id)) throw new SpelFout(400, 'ongeldig', 'Welke auto?');
  if (!['heler', 'sloop', 'particulier'].includes(b.via)) throw new SpelFout(400, 'ongeldig', 'Verkopen kan via de heler, de sloop of een particulier.');
  const r = (await rijen(o.c, "SELECT * FROM bezit WHERE id = ? AND account_id = ? AND soort = 'auto' FOR UPDATE", [b.id, o.accountId]))[0];
  if (!r) throw new SpelFout(404, 'geen_auto', 'Deze auto staat niet in je garage.');
  const d = leesJson(r.data) || {};
  if (b.via === 'particulier' && d.gestolen) throw new SpelFout(409, 'witwassen', 'Zonder papieren koopt niemand hem. Dat regel je bij Witwassen.');
  const waarde = (await belasting.waarden(o.c, [r], o.nu))[0];
  const bedrag = AUTOS.afzet(waarde, b.via);
  const munt = b.via === 'particulier' ? 'bank' : 'zwart';
  const soort = b.via === 'heler' ? 'heler' : 'auto_verkoop';
  await rijen(o.c, 'DELETE FROM bezit WHERE id = ?', [r.id]);
  if (bedrag > 0) await o.boek(munt, bedrag, soort, { ref: 'auto:' + r.id, detail: { klasse: r.ref, via: b.via, waarde } });
  if (b.via === 'sloop') {
    const st = await bron.laad(o.c, o.accountId, o.nu);
    R.hitteErbij(st, AUTOS.A.SLOOP_HITTE);
    await bron.bewaar(o.c, o.accountId, st, o.nu);
  }
  o.tegoed = await tegoed.slot(o.c, o.accountId, o.nu);
  return Object.assign({ verkocht: { id: Number(r.id), via: b.via, munt, bedrag } }, await overzicht(o, tier));
}

async function woningKies(o, b, tier) {
  const w = WONINGEN.woning(b.woning);
  if (!w) throw new SpelFout(400, 'ongeldig', 'Deze woning ken ik niet.');
  const wijze = w.koop === 0 ? 'gratis' : b.wijze;
  if (!['huur', 'koop', 'gratis'].includes(wijze)) throw new SpelFout(400, 'ongeldig', 'Huren of kopen?');
  eisRang(o.tegoed.rang, w.rang);
  if (w.tier && w.tier !== tier) throw new SpelFout(403, 'lid', 'Deze woning is alleen voor High roller.');
  const oud = await woningRij(o.c, o.accountId, true);
  const od = oud ? leesJson(oud.data) || {} : {};
  if (oud && oud.ref === w.id && (od.wijze || 'gratis') === wijze) throw new SpelFout(409, 'al', 'Hier woon je al.');

  let terug = 0;
  if (oud && od.wijze === 'koop') {
    terug = WONINGEN.terug(WONINGEN.woning(oud.ref));
    if (terug > 0) await o.boek('bank', terug, 'woning_verkoop', { ref: 'woning:' + oud.ref, detail: { woning: oud.ref } });
  }
  if (oud) await rijen(o.c, 'DELETE FROM bezit WHERE id = ?', [oud.id]);
  const data = { wijze, achterstand: 0 };
  let betaald = 0;
  if (wijze === 'koop') {
    betaald = w.koop;
    await o.boek('bank', -w.koop, 'woning_koop', { ref: 'woning:' + w.id, detail: { woning: w.id } });
  } else if (wijze === 'huur') {
    betaald = w.huur;
    await o.boek('bank', -w.huur, 'huur', { ref: 'woning:' + w.id, detail: { woning: w.id, dag: TIJD.dag(o.nu) } });
    data.betaaldTot = TIJD.dag(o.nu);
  }
  await rijen(o.c, `INSERT INTO bezit (account_id, soort, ref, inleg, sinds, data) VALUES (?, 'woning', ?, ?, ?, ?)`,
    [o.accountId, w.id, wijze === 'koop' ? w.koop : 0, new Date(o.nu), JSON.stringify(data)]);
  o.tegoed = await tegoed.slot(o.c, o.accountId, o.nu);
  return Object.assign({ woning: { id: w.id, wijze, betaald, terug } }, await overzicht(o, tier));
}

// ---------------------------------------------------------------- routes

function bezit(app, ctx) {
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
  const worp = () => (typeof ctx.worp === 'function' ? ctx.worp() : witwas.veiligeWorp());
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

  app.get('/api/bezit', lezen, doe(async (req, res) => {
    const id = speler(req);
    const nu = klok();
    const t = await tegoed.lees(ctx.db, id);
    const o = { c: ctx.db, accountId: id, nu, tegoed: t || { zwart: 0, kluis: 0, bank: 0, xp: 0, rang: 0 } };
    stuur(res, await overzicht(o, await tierVan(ctx.db, id, nu)));
  }));

  // POST-routes: [pad, routenaam voor de opdracht, velden van het verzoek, handler]
  const acties = [
    ['/api/bezit/zaak/koop', 'bezit/zaak/koop', ['zaak'], (o, b, tier) => zaakKoop(o, b, tier)],
    ['/api/bezit/zaak/verbouw', 'bezit/zaak/verbouw', ['zaak'], (o, b, tier) => zaakVerbouw(o, b, tier)],
    ['/api/bezit/zaak/verkoop', 'bezit/zaak/verkoop', ['zaak'], (o, b, tier) => zaakVerkoop(o, b, tier)],
    ['/api/bezit/ophalen', 'bezit/ophalen', [], (o, b, tier) => ophalen(o, tier)],
    ['/api/bezit/pand/koop', 'bezit/pand/koop', ['pand', 'zwart'], (o, b, tier) => pandKoop(o, b, tier, worp)],
    ['/api/bezit/pand/verkoop', 'bezit/pand/verkoop', ['id'], (o, b, tier) => pandVerkoop(o, b, tier)],
    ['/api/bezit/auto/koop', 'bezit/auto/koop', ['klasse'], (o, b, tier) => autoKoop(o, b, tier)],
    ['/api/bezit/auto/verkoop', 'bezit/auto/verkoop', ['id', 'via'], (o, b, tier) => autoVerkoop(o, b, tier)],
    ['/api/bezit/woning', 'bezit/woning', ['woning', 'wijze'], (o, b, tier) => woningKies(o, b, tier)],
    ['/api/bezit/status/koop', 'bezit/status/koop', ['ding'], (o, b, tier) => statusKoop(o, b, tier)]
  ];
  for (const [pad, route, velden, fn] of acties) {
    app.post(pad, schrijven, doe(async (req, res) => {
      const id = speler(req);
      const b = req.body || {};
      const verzoek = {};
      for (const v of velden) verzoek[v] = b[v];
      VELDEN.eis(b, velden);
      const uit = await opdracht.voer(ctx.db, { accountId: id, sleutel: b.opdracht, herkomst: 'speler', route, verzoek, nu: klok() },
        async o => fn(o, b, await tierVan(o.c, id, o.nu)));
      stuur(res, uit.antwoord);
    }));
  }
}

module.exports = bezit;
module.exports.woningEffect = woningEffect;
module.exports.zaakKas = zaakKas;
module.exports.pandKas = pandKas;
module.exports.woningRij = woningRij;
module.exports.haalZaak = haalZaak;
module.exports.haalPand = haalPand;
module.exports.statusVan = statusVan;
