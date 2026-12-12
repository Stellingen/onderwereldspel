'use strict';
// Dealen op de server (M2-10, ontwerp 01 §5 en §11, FEITEN §3.1 en §7.2, advies 01-spel/10 §3).
//
//   GET  /api/dealen                                      prijsstand van dit uur, druk per buurt, je voorraad, wachttijd
//   POST /api/dealen/inkoop   {product, aantal, opdracht} inkopen bij de groothandel (zwart)
//   POST /api/dealen/terug    {product, aantal, opdracht} terugverkopen aan de groothandel (zwart, met verlies)
//   POST /api/dealen/verkoop  {product, buurt, aantal, opdracht}   een verkoopronde op straat: energie, wachttijd, risico
//
// Prijzen (de prijsstand)
// - Elk uur (klok van de server) trekt de server één keer per product een groothandelsfactor en per buurt en product een
//   straatfactor (crypto). Die staan in deal_uur en veranderen dat uur niet meer.
// - Groothandel G = INKOOP_W × W(rang van het product) × factor, in hele centen per eenheid.
// - Straat S = STRAAT × INKOOP_W × W(rang) × buurtfactor × DRUK^p, met p = de druk in die buurt: elke verkochte eenheid
//   telt 1, en de druk zakt HERSTEL per uur (Σ aantal × 0,95^uren). Elke verkoop drukt de buurtprijs dus 0,2% per eenheid
//   en herstelt 5% per uur (01 §11). De druk komt uit deal_verkoop (alleen toevoegen), nooit uit een gedeelde rij.
//
// Geen geld uit heen en weer handelen
// - Kopen en verkopen aan de groothandel kan alleen met verlies: terugverkopen geeft TERUG × min(G nu, gemiddelde
//   inkoopprijs) per eenheid, naar beneden afgerond, en haalt het inkoopdeel naar boven afgerond uit de voorraad. Dus elke
//   terugverkoop levert hooguit 0,8 × het inkoopdeel op dat eruit gaat, en de som van alle inkoopdelen is nooit meer dan
//   wat er betaald is: wie alleen bij de groothandel koopt en verkoopt, houdt hooguit 80% over, in elke prijsstand en over
//   uren heen. Er is geen inkoop op straat; verkopen op straat kost energie, een wachttijd en loopt risico.
//
// Verkoopronde: hooguit PER_RONDE eenheden, ENERGIE energie, wachttijd dealRonde ×L (TIMERS). Pakkans
// PAK × (1 + hitte/50), vanaf ★★★ × 1,5, hooguit PAK_MAX. Opgepakt: de eenheden van deze ronde zijn weg en de cel volgt
// (straf van een smokkelklus van de rang van het product, met beslag via lib/bron). Niet in de cel, het ziekenhuis of
// tijdens onderduiken. Opbrengst en inkoop zijn zwart (soort deal_uit en deal_in). Voor iedereen gelijk.

const crypto = require('crypto');
const express = require('express');
const E = require('../../gedeeld/regels/eenheden');
const M = require('../../gedeeld/regels/misdaden');
const R = require('../../gedeeld/bronnen');
const opdracht = require('../lib/opdracht');
const tegoed = require('../lib/tegoed');
const bron = require('../lib/bron');
const wacht = require('../lib/wacht');
const VELDEN = require('../lib/velden');
const { SpelFout, rijen, getal } = require('../lib/boek');
const { sessie } = require('../mw/sessie');
const { vereisApparaat } = require('../mw/apparaat');

const UUR_MS = 3600 * 1000;

const DEAL = Object.freeze({
  VANAF_RANG: 2,              // FEITEN §2: dealen vanaf Loopjongen
  INKOOP_W: 0.5,              // groothandel per eenheid in W(rang product)
  STRAAT: 1.4,                // straatprijs = 1,4 × groothandel (basis): marge 0,4 × 10 eenheden = 2 W per ronde van 2 energie
  PER_RONDE: 10,
  ENERGIE: 2,                 // 01 §11: verkoopronde 2 energie
  VOORRAAD_MAX: 100,          // per product
  TERUG: 0.8,
  G_SPREIDING: 0.08,          // groothandelsfactor 0,92 .. 1,08
  B_SPREIDING: 0.15,          // buurtfactor 0,85 .. 1,15
  DRUK: 0.998,                // 01 §11: elke verkochte eenheid −0,2%
  HERSTEL: 0.95,              // 01 §11: druk −5% per uur
  DRUK_UREN: 96,              // ouder telt niet meer (0,95^96 < 0,01)
  PAK: 0.04, PAK_HITTE: 50, PAK_STERREN: 3, PAK_STER_FACTOR: 1.5, PAK_MAX: 0.5,
  HITTE: 1                    // hitte per geslaagde ronde
});

// [id, vanaf rang]; namen horen bij de schermen (M2-18).
const PRODUCTEN = Object.freeze([['p1', 2], ['p2', 4], ['p3', 6], ['p4', 9], ['p5', 12], ['p6', 15]]
  .map(([id, rang]) => Object.freeze({ id, rang })));
const product = id => PRODUCTEN.find(p => p.id === id) || null;

// De 14 wijken van FEITEN §7.2 (zonder Polderveld) als buurten.
const BUURTEN = Object.freeze(['overkant', 'lichtkwartier', 'gordel', 'zuidkant', 'stationskwartier', 'torenkwartier',
  'laankwartier', 'tunnelbuurt', 'rijnstad', 'delfshoek', 'blaakhaven', 'wielhaven', 'kopvandemaas', 'haak']);

const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());
const uurVan = nu => Math.floor(nu / UUR_MS);

function leesJson(x) {
  if (x == null) return null;
  if (Buffer.isBuffer(x)) x = x.toString('utf8');
  if (typeof x === 'object') return x;
  try { return JSON.parse(String(x)); } catch (e) { return null; }
}

// factor in [1 − s, 1 + s] in stappen van 1/10.000, uit crypto
function factor(s) { return Math.round((1 - s + 2 * s * crypto.randomInt(0, 10001) / 10000) * 10000) / 10000; }

function nieuweStand() {
  const g = {}, b = {};
  for (const p of PRODUCTEN) g[p.id] = factor(DEAL.G_SPREIDING);
  for (const x of BUURTEN) { b[x] = {}; for (const p of PRODUCTEN) b[x][p.id] = factor(DEAL.B_SPREIDING); }
  return { g, b };
}

// De prijsstand van het uur van `nu` aanmaken als hij er nog niet is: buiten de transactie van de speler, zodat niemand
// een gedeelde rij vasthoudt. Twee spelers tegelijk: INSERT IGNORE, de eerste wint, iedereen leest dezelfde.
async function zorgUur(db, nu) {
  const uur = uurVan(nu);
  const r = await rijen(db, 'SELECT 1 AS er FROM deal_uur WHERE uur = ?', [uur]);
  if (!r.length) {
    await rijen(db, 'INSERT IGNORE INTO deal_uur (uur, data, gemaakt_op) VALUES (?, ?, ?)', [uur, JSON.stringify(nieuweStand()), new Date(nu)]);
  }
}

async function stand(q, nu) {
  const r = await rijen(q, 'SELECT data FROM deal_uur WHERE uur = ?', [uurVan(nu)]);
  if (!r.length) throw new SpelFout(503, 'druk', 'Even druk. Probeer het zo opnieuw.');
  return leesJson(r[0].data);
}

// Basisprijs per eenheid (cent, exact) van een product.
function basis(p) { return DEAL.INKOOP_W * E.W(p.rang); }
// Groothandelsprijs per eenheid in hele centen.
function groothandel(p, st) { return Math.max(1, E.centen(basis(p) * st.g[p.id])); }
// Straatprijs per eenheid (exact) zonder druk.
function straat(p, st, buurt) { return DEAL.STRAAT * basis(p) * st.b[buurt][p.id]; }
// Druk p op tijdstip nu uit de verkopen: Σ aantal × HERSTEL^(uren geleden).
function druk(verkopen, nu) {
  let p = 0;
  for (const v of verkopen) p += Number(v.aantal) * Math.pow(DEAL.HERSTEL, Math.max(0, nu - ms(v.t)) / UUR_MS);
  return p;
}
// Opbrengst in hele centen van n eenheden op straat: Σ_{j<n} S × DRUK^(p+j), naar beneden afgerond.
function opbrengst(S, p, n) {
  if (!(n > 0)) return 0;
  return Math.floor(S * Math.pow(DEAL.DRUK, p) * (1 - Math.pow(DEAL.DRUK, n)) / (1 - DEAL.DRUK));
}
// Terugverkoop aan de groothandel: TERUG × min(G, gemiddelde inkoop) per eenheid, naar beneden afgerond.
function terugPrijs(G, kost, aantal, n) {
  if (!(n > 0) || !(aantal > 0)) return 0;
  const gem = kost / aantal;
  return Math.floor(n * Math.min(G, gem) * DEAL.TERUG);
}
// Het inkoopdeel dat met n van de `aantal` eenheden de voorraad uit gaat: naar boven afgerond, nooit meer dan er is.
function kostDeel(kost, aantal, n) {
  if (n >= aantal) return kost;
  return Math.min(kost, Math.ceil(kost * n / aantal));
}
function pakkans(hitte) {
  let k = DEAL.PAK * (1 + Math.max(0, hitte) / DEAL.PAK_HITTE);
  if (R.sterren(hitte) >= DEAL.PAK_STERREN) k *= DEAL.PAK_STER_FACTOR;
  return Math.min(DEAL.PAK_MAX, k);
}

async function verkopen(q, buurt, prod, nu) {
  return rijen(q, `SELECT aantal, t FROM deal_verkoop WHERE buurt = ? AND product = ? AND opgepakt = 0 AND t > ?`,
    [buurt, prod, new Date(nu - DEAL.DRUK_UREN * UUR_MS)]);
}

async function voorraad(q, id, slot = false) {
  const r = await rijen(q, `SELECT product, aantal, kost FROM deal_voorraad WHERE account_id = ?${slot ? ' FOR UPDATE' : ''}`, [id]);
  const uit = {};
  for (const x of r) uit[x.product] = { aantal: Number(x.aantal), kost: getal(x.kost) };
  return uit;
}

async function zetVoorraad(c, id, prod, aantal, kost) {
  if (aantal > 0) {
    await rijen(c, `INSERT INTO deal_voorraad (account_id, product, aantal, kost) VALUES (?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE aantal = VALUES(aantal), kost = VALUES(kost)`, [id, prod, aantal, kost]);
  } else {
    await rijen(c, 'DELETE FROM deal_voorraad WHERE account_id = ? AND product = ?', [id, prod]);
  }
}

async function overzicht(q, id, nu, t) {
  const st = await stand(q, nu);
  const teg = t || await tegoed.lees(q, id);
  const rang = teg ? teg.rang : 0;
  const vr = await voorraad(q, id);
  const alle = await rijen(q, 'SELECT buurt, product, aantal, t FROM deal_verkoop WHERE opgepakt = 0 AND t > ?',
    [new Date(nu - DEAL.DRUK_UREN * UUR_MS)]);
  const prijzen = {};
  for (const p of PRODUCTEN) {
    const buurten = {};
    for (const b of BUURTEN) {
      const p_ = druk(alle.filter(v => v.buurt === b && v.product === p.id), nu);
      buurten[b] = Math.floor(straat(p, st, b) * Math.pow(DEAL.DRUK, p_));
    }
    prijzen[p.id] = { vanafRang: p.rang, open: rang >= Math.max(p.rang, DEAL.VANAF_RANG), groothandel: groothandel(p, st), straat: buurten };
  }
  return {
    nu, uur: { van: uurVan(nu) * UUR_MS, tot: (uurVan(nu) + 1) * UUR_MS }, prijzen, buurten: BUURTEN.slice(),
    voorraad: vr, perRonde: DEAL.PER_RONDE, energie: DEAL.ENERGIE, voorraadMax: DEAL.VOORRAAD_MAX,
    wachtTot: (await wacht.tot(q, id, 'deal:ronde')) || null, tegoed: tegoed.voorBrowser(teg)
  };
}

function eisAantal(n, max) {
  if (!Number.isSafeInteger(n) || n <= 0 || n > max) throw new SpelFout(400, 'ongeldig', 'Dat aantal kan niet.', { max });
}

// Mag deze speler nu dealen? Geeft de bronnen (vergrendeld).
async function eisDealen(o, p) {
  if (!p) throw new SpelFout(404, 'onbekend_product', 'Dit product ken ik niet.');
  const nodig = Math.max(p.rang, DEAL.VANAF_RANG);
  if (o.tegoed.rang < nodig) throw new SpelFout(403, 'rang_te_laag', 'Dit is nog niet voor jou.', { rang: nodig });
  const st = await bron.laad(o.c, o.accountId, o.nu);
  bron.eisVrij(st, o.nu);
  const od = await wacht.tot(o.c, o.accountId, 'onderduiken');
  if (od > o.nu) throw new SpelFout(409, 'ondergedoken', 'Je bent ondergedoken.', { tot: od });
  return st;
}

async function inkoop(o, body) {
  const p = product(body.product);
  const st = await eisDealen(o, p);
  const vr = await voorraad(o.c, o.accountId, true);
  const nu_ = vr[p.id] || { aantal: 0, kost: 0 };
  eisAantal(body.aantal, DEAL.VOORRAAD_MAX);
  if (nu_.aantal + body.aantal > DEAL.VOORRAAD_MAX) {
    throw new SpelFout(409, 'voorraad_vol', 'Zoveel kun je niet op voorraad hebben.', { max: DEAL.VOORRAAD_MAX, aantal: nu_.aantal });
  }
  const G = groothandel(p, await stand(o.c, o.nu));
  const prijs = G * body.aantal;
  if (prijs > o.tegoed.zwart) throw new SpelFout(409, 'te_weinig', 'Daar heb je niet genoeg geld voor.', { munt: 'zwart', saldo: o.tegoed.zwart, nodig: prijs });
  const x = await o.boek('zwart', -prijs, 'deal_in', { ref: 'deal:' + p.id, detail: { product: p.id, aantal: body.aantal, prijs: G } });
  o.tegoed.zwart = x.saldo;
  await zetVoorraad(o.c, o.accountId, p.id, nu_.aantal + body.aantal, nu_.kost + prijs);
  await bron.bewaar(o.c, o.accountId, st, o.nu);
  return Object.assign({ gekocht: { product: p.id, aantal: body.aantal, prijs: G, totaal: prijs } }, await overzicht(o.c, o.accountId, o.nu, o.tegoed));
}

async function terug(o, body) {
  const p = product(body.product);
  const st = await eisDealen(o, p);
  const vr = await voorraad(o.c, o.accountId, true);
  const v = vr[p ? p.id : ''];
  eisAantal(body.aantal, DEAL.VOORRAAD_MAX);
  if (!v || v.aantal < body.aantal) throw new SpelFout(409, 'geen_voorraad', 'Zoveel heb je niet.', { aantal: v ? v.aantal : 0 });
  const G = groothandel(p, await stand(o.c, o.nu));
  const bedrag = terugPrijs(G, v.kost, v.aantal, body.aantal);
  const deel = kostDeel(v.kost, v.aantal, body.aantal);
  if (bedrag > 0) {
    const x = await o.boek('zwart', bedrag, 'deal_uit', { ref: 'deal:' + p.id, detail: { product: p.id, aantal: body.aantal, terug: true } });
    o.tegoed.zwart = x.saldo;
  }
  await zetVoorraad(o.c, o.accountId, p.id, v.aantal - body.aantal, v.kost - deel);
  await bron.bewaar(o.c, o.accountId, st, o.nu);
  return Object.assign({ terug: { product: p.id, aantal: body.aantal, bedrag } }, await overzicht(o.c, o.accountId, o.nu, o.tegoed));
}

async function verkoop(o, body, worp) {
  const p = product(body.product);
  const st = await eisDealen(o, p);
  if (!BUURTEN.includes(body.buurt)) throw new SpelFout(400, 'ongeldig', 'Deze buurt ken ik niet.');
  eisAantal(body.aantal, DEAL.PER_RONDE);
  await wacht.eis(o.c, o.accountId, 'deal:ronde', o.nu);
  const vr = await voorraad(o.c, o.accountId, true);
  const v = vr[p.id];
  if (!v || v.aantal < body.aantal) throw new SpelFout(409, 'geen_voorraad', 'Zoveel heb je niet.', { aantal: v ? v.aantal : 0 });
  const n = R.neemEnergie(st, DEAL.ENERGIE);
  if (!n.ok) throw new SpelFout(409, 'energie', 'Je hebt te weinig energie.', { nodig: DEAL.ENERGIE });

  const kans = pakkans(st.hitte.w);
  const deel = kostDeel(v.kost, v.aantal, body.aantal);
  let bedrag = 0, cel = null;
  const opgepakt = worp() < kans;
  if (opgepakt) {
    const c = await bron.zetCel(o, st, { straf: M.celstraf(p.rang, 'smokkel'), reden: 'deal:' + p.id });
    cel = { tot: c.celTot, duurS: Math.round(c.duurS), beslag: c.beslag };
  } else {
    const S = straat(p, await stand(o.c, o.nu), body.buurt);
    const d = druk(await verkopen(o.c, body.buurt, p.id, o.nu), o.nu);
    bedrag = opbrengst(S, d, body.aantal);
    if (bedrag > 0) {
      const x = await o.boek('zwart', bedrag, 'deal_uit', { ref: 'deal:' + p.id, detail: { product: p.id, aantal: body.aantal, buurt: body.buurt } });
      o.tegoed.zwart = x.saldo;
    }
    R.hitteErbij(st, DEAL.HITTE);
  }
  await rijen(o.c, 'INSERT INTO deal_verkoop (account_id, buurt, product, aantal, opbrengst, opgepakt, t) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [o.accountId, body.buurt, p.id, body.aantal, bedrag, opgepakt ? 1 : 0, new Date(o.nu)]);
  await zetVoorraad(o.c, o.accountId, p.id, v.aantal - body.aantal, v.kost - deel);
  const wachtTot = await wacht.zetTimer(o.c, o.accountId, 'deal:ronde', 'dealRonde', st.tier, o.nu);
  await bron.bewaar(o.c, o.accountId, st, o.nu);
  return Object.assign({
    ronde: { product: p.id, buurt: body.buurt, aantal: body.aantal, opgepakt, bedrag, pakkans: Math.round(kans * 1000) / 1000, cel, wachtTot },
    bronnen: R.beeld(st, o.nu)
  }, await overzicht(o.c, o.accountId, o.nu, o.tegoed));
}

function stuurFout(res, e) {
  res.status(e.status).set('Cache-Control', 'no-store').json(Object.assign({ fout: e.tekst, code: e.code }, e.extra));
}

function dealen(app, ctx) {
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
  const worp = () => (typeof ctx.worp === 'function' ? ctx.worp() : crypto.randomInt(0, 2 ** 32) / 2 ** 32);
  const json = express.json({ limit: '4kb' });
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
  const post = (pad, route, velden, fn) => app.post(pad, schrijven, doe(async (req, res) => {
    const id = speler(req);
    const b = req.body || {};
    const verzoek = {};
    for (const v of velden) verzoek[v] = b[v];
    VELDEN.eis(b, velden);
    const nu = klok();
    await zorgUur(ctx.db, nu);
    const uit = await opdracht.voer(ctx.db, { accountId: id, sleutel: b.opdracht, herkomst: 'speler', route, verzoek, nu },
      o => fn(o, b));
    res.set('Cache-Control', 'no-store').json(uit.antwoord);
  }));

  app.get('/api/dealen', lezen, doe(async (req, res) => {
    const id = speler(req);
    const nu = klok();
    await zorgUur(ctx.db, nu);
    res.set('Cache-Control', 'no-store').json(await overzicht(ctx.db, id, nu, null));
  }));
  post('/api/dealen/inkoop', 'dealen/inkoop', ['product', 'aantal'], inkoop);
  post('/api/dealen/terug', 'dealen/terug', ['product', 'aantal'], terug);
  post('/api/dealen/verkoop', 'dealen/verkoop', ['product', 'buurt', 'aantal'], (o, b) => verkoop(o, b, worp));
}

module.exports = dealen;
module.exports.DEAL = DEAL;
module.exports.PRODUCTEN = PRODUCTEN;
module.exports.BUURTEN = BUURTEN;
module.exports.reken = { groothandel, straat, druk, opbrengst, terugPrijs, kostDeel, pakkans, basis, nieuweStand };
