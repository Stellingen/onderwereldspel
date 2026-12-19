'use strict';
// Achtergrond, kapper, kliniek en tatoeëerder (M3-08 en M3-09; ontwerp 06 §5.4 en §7, advies 06-karakter/09, FEITEN §8,
// D58, D59, D73). Alles met geld loopt door lib/opdracht.js: zelfde sleutel = zelfde antwoord, één boeking.
//
//   GET  /api/achtergrond                     {huidig, actief, actiefVanaf, gratisTot, wisselVanaf, klussen, wissel, mo, rang}
//   POST /api/achtergrond/kies {achtergrond, opdracht}
//                                             → {achtergrond, betaald, rev, stand, ...de stand van GET}
//        De eerste keuze kan pas na de eerste klus (Mo's opdracht) en is gratis. Daarna 72 uur gratis en onbeperkt wisselen;
//        dan 1 × I(r) wit (bank), hooguit eens per 30 dagen, en de nieuwe werkt pas na 24 uur (de oude stopt meteen).
//   GET  /api/uiterlijk                       {persoon, gratis, gratis_tot, rang, prijzen, munten, tegoed}
//   POST /api/uiterlijk/:zaak {persoon, munt?, opdracht}     zaak = kapper | kliniek | tatoeeerder
//        persoon: de losse keuzes ({snit, haarkleur, baard, litteken, tattoo, motief}) of een heel persoon; het wordt de
//        ene man (besluit eigenaar 18 december). Kapper: snit, haarkleur, baard. Kliniek: litteken. Tatoeëerder: tattoo.
//                                             → {zaak, betaald, munt, stukken, rev, stand, persoon, tegoed}
//        Alleen wat bij deze zaak hoort mag anders zijn (plus wat altijd gratis is). Prijs uit gedeeld/data/uiterlijk.js:
//        kapper 0,02 × I(r), kliniek 0,25 × I(r), tatoeëerder 0,05 × I(r) per stuk. Binnen 24 uur na het maken van het
//        account is het gratis (net als in de maker).
//
// Opslag zonder eigen tabel: de achtergrond staat in spelstand.profiel.char.achtergrond (rev + 1; de browser neemt rev en
// stand over met OW.bewaar.zetRev). De tijden staan in `wacht`: achtergrond:gratis (tot wanneer gratis wisselen),
// achtergrond:wissel (vanaf wanneer weer betaald wisselen), achtergrond:actief (vanaf wanneer de nieuwe werkt). Een sleutel
// die de opruimtaak al weghaalde, betekent "voorbij", en dat klopt dan ook.
//
// Voor de klusroute: achtergrondVoorKlus(c, accountId, nu, soort) → {id, actief, eff, regels} (A.fx), buiten het
// kledingplafond (D58). Leden en gratis spelers krijgen precies hetzelfde.

const express = require('express');
const Persoon = require('../../gedeeld/persoon/persoon');
const SCHEMA = require('../../gedeeld/stand-schema');
const A = require('../../gedeeld/data/achtergronden');
const RANG = require('../../gedeeld/regels/rangen');
const U = require('../../gedeeld/data/uiterlijk');
const R = require('../../gedeeld/bronnen');
const ED = require('../lib/eerste-dag');
const opdracht = require('../lib/opdracht');
const tegoed = require('../lib/tegoed');
const wacht = require('../lib/wacht');
const VELDEN = require('../lib/velden');
const { SpelFout, rijen } = require('../lib/boek');
const { sessie } = require('../mw/sessie');
const { vereisApparaat } = require('../mw/apparaat');

const json = express.json({ limit: '16kb', type: 'application/json', strict: true });
const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const SL = { gratis: 'achtergrond:gratis', wissel: 'achtergrond:wissel', actief: 'achtergrond:actief' };
const ZAAK_NAAM = { kapper: 'de kapper', kliniek: 'de kliniek', tatoeeerder: 'de tatoeëerder' };
const MUNT_NAAM = { bank: 'wit geld op de bank', zwart: 'contant geld' };

// Boekingssoort: een eigen soort zodra gedeeld/bronnen.js hem kent, tot dan winkel_koop met de zaak in detail.
const soortUiterlijk = () => (R.isSoort('uiterlijk') ? 'uiterlijk' : 'winkel_koop');
const soortAchtergrond = () => (R.isSoort('achtergrond') ? 'achtergrond' : 'winkel_koop');

function stuurFout(res, e) {
  res.status(e.status).set('Cache-Control', 'no-store').json(Object.assign({ fout: e.tekst, code: e.code }, e.extra));
}

async function leesStand(q, id, slot) {
  const [ss] = await rijen(q, `SELECT stand, rev FROM spelstand WHERE account_id = ?${slot ? ' FOR UPDATE' : ''}`, [id]);
  let st = null;
  if (ss) { try { st = JSON.parse(ss.stand); } catch (e) { st = null; } }
  return { ss, stand: SCHEMA.migreer(st) };
}

// De stand terugschrijven met rev + 1 (zoals routes/profiel.js en lib/eerste-dag.js).
async function schrijfStand(c, id, ss, stand, nu) {
  const tekst = JSON.stringify(stand);
  const sc = SCHEMA.controleer(stand, tekst);
  if (!sc.ok) throw new SpelFout(422, 'stand', 'Je voortgang kon niet worden opgeslagen. Laad de pagina opnieuw.', { pad: sc.pad });
  if (ss) {
    const rev = Number(ss.rev) + 1;
    await rijen(c, 'UPDATE spelstand SET versie = ?, stand = ?, bytes = ?, rev = ?, bijgewerkt_op = ? WHERE account_id = ?',
      [SCHEMA.VERSIE, tekst, sc.bytes, rev, new Date(nu), id]);
    return rev;
  }
  await rijen(c, 'INSERT INTO spelstand (account_id, versie, stand, bytes, rev, bijgewerkt_op) VALUES (?, ?, ?, ?, 1, ?)',
    [id, SCHEMA.VERSIE, tekst, sc.bytes, new Date(nu)]);
  return 1;
}

async function klussenAf(q, id) {
  const r = await rijen(q, "SELECT COUNT(*) AS n FROM klus_ticket WHERE account_id = ? AND soort = 'klus' AND status <> 'open'", [id]);
  return Number(r[0].n);
}

// De drie tijden van de achtergrond (0 = geen of al weg)
async function tijden(q, id) {
  const r = await rijen(q, 'SELECT sleutel, tot FROM wacht WHERE account_id = ? AND sleutel IN (?, ?, ?)', [id, SL.gratis, SL.wissel, SL.actief]);
  const uit = { gratis: 0, wissel: 0, actief: 0 };
  for (const x of r) for (const k of Object.keys(SL)) if (SL[k] === x.sleutel) uit[k] = new Date(x.tot).getTime();
  return uit;
}

const huidigVan = stand => (ED.heeftPersoon(stand) && A.vind(stand.profiel.char.achtergrond) ? stand.profiel.char.achtergrond : null);

// Alles wat de pagina over de achtergrond moet weten, op de klok van de server.
async function achtergrondStand(q, id, nu, stand, rang) {
  const [t, klussen] = await Promise.all([tijden(q, id), klussenAf(q, id)]);
  const huidig = huidigVan(stand);
  const actief = !!huidig && !(t.actief > nu);
  const w = A.wissel({ huidig, klussen, gratisTot: t.gratis, wisselVanaf: t.wissel, rang, nu });
  return {
    huidig, actief, actiefVanaf: t.actief > nu ? t.actief : null, gratisTot: huidig && t.gratis > nu ? t.gratis : null,
    wisselVanaf: t.wissel > nu ? t.wissel : null, klussen, rang, wissel: w, persoon: ED.heeftPersoon(stand),
    // Mo's opdracht: na de eerste klus een achtergrond kiezen (06 §5.3)
    mo: { open: ED.heeftPersoon(stand) && !huidig && klussen >= 1, klaar: !!huidig }
  };
}

/*
 * Het achtergrondeffect voor een klus die op tijdstip nu start. Leest zonder slot; roep aan binnen de transactie van de
 * klusstart (na het slot op tegoed). Geeft { id, actief, eff, regels } met eff in de sleutels van Persoon.fx().eff; zonder
 * achtergrond, of in de 24 uur na een betaalde wissel, is alles 0.
 */
async function achtergrondVoorKlus(c, accountId, nu, soort) {
  const { stand } = await leesStand(c, accountId, false);
  const huidig = huidigVan(stand);
  const t = huidig ? await tijden(c, accountId) : { actief: 0 };
  const actief = !!huidig && !(t.actief > nu);
  const tg = await tegoed.lees(c, accountId);
  const f = A.fx(actief ? huidig : null, soort, { rang: tg ? Number(tg.rang) : 0 });
  return { id: f.id, actief, eff: f.eff, regels: f.regels };
}

// ---------------------------------------------------------------- achtergrond kiezen

async function kies(o, b) {
  const a = A.vind(b.achtergrond);
  if (!a) throw new SpelFout(400, 'ongeldig', 'Die achtergrond ken ik niet.');
  const { ss, stand } = await leesStand(o.c, o.accountId, true);
  if (!ED.heeftPersoon(stand)) throw new SpelFout(409, 'geen_persoon', 'Kies eerst wie je bent.');
  const huidig = huidigVan(stand);
  if (huidig === a.id) throw new SpelFout(409, 'al', `Je bent al ${a.naam}.`);
  const t = await tijden(o.c, o.accountId);
  const klussen = await klussenAf(o.c, o.accountId);
  const rang = Number(o.tegoed.rang) || 0;
  // een speelstijl die nog dicht is, kies je niet (hertest punt 16: Markthandelaar als Groentje lukte, de kaart zei "vanaf Loopjongen")
  if (rang < (a.open || 0)) {
    throw new SpelFout(403, 'rang_te_laag', `Deze speelstijl gaat open vanaf ${RANG.RANGEN[a.open].naam}.`, { rang: a.open });
  }
  const w = A.wissel({ huidig, klussen, gratisTot: t.gratis, wisselVanaf: t.wissel, rang, nu: o.nu });
  if (!w.mag && w.reden === 'eerst_klus') throw new SpelFout(403, 'eerst_klus', 'Doe eerst je eerste klus. Daarna vraagt Mo waar je vandaan komt.');
  if (!w.mag) throw new SpelFout(429, 'wacht', 'Je wisselde onlangs al. Wisselen kan eens per 30 dagen.', { vanaf: w.vanaf });

  let betaald = 0;
  if (!w.gratis) {
    const bank = Number(o.tegoed.bank) || 0;
    if (bank < w.prijs) throw new SpelFout(409, 'te_weinig', 'Je hebt niet genoeg wit geld op de bank om te wisselen.', { munt: 'bank', nodig: w.prijs, saldo: bank });
    const x = await o.boek('bank', -w.prijs, soortAchtergrond(), { ref: 'achtergrond:' + a.id, detail: { zaak: 'achtergrond', van: huidig, naar: a.id } });
    o.tegoed.bank = x.saldo;
    betaald = w.prijs;
    await wacht.zet(o.c, o.accountId, SL.wissel, o.nu + A.WISSEL.wachtMs);
    await wacht.zet(o.c, o.accountId, SL.actief, o.nu + A.WISSEL.actiefNaMs);
  }
  let startkleren = [];
  if (!huidig) {
    // de eerste keuze: vanaf nu 72 uur gratis wisselen, en de startkleren van deze achtergrond in de kast (routes/winkel.js)
    if (w.gratis) await wacht.zet(o.c, o.accountId, SL.gratis, o.nu + A.WISSEL.gratisMs);
    startkleren = await require('./winkel').geefStartkleren(o.c, o.accountId, a.start, o.nu);
  }
  stand.profiel.char = Persoon.metLeeftijd(Persoon.man(Object.assign({}, stand.profiel.char, { achtergrond: a.id })), rang);
  stand.profiel.achtergrond = a.id;
  const rev = await schrijfStand(o.c, o.accountId, ss, stand, o.nu);
  const na = await achtergrondStand(o.c, o.accountId, o.nu, stand, rang);
  return Object.assign({ achtergrond: a.id, betaald, rev, stand, startkleren, tegoed: heelTegoed(o.tegoed) }, na);
}

// Het hele tegoed in elk antwoord: de browser vervangt T.tegoed in zijn geheel (kern/tegoed.js). Alleen zwart en bank
// wiste xp en rang, waarna de schil bij het volgende antwoord een promotie zag en het venster "Nieuwe rang" opende.
function heelTegoed(t) {
  if (!t) return { zwart: 0, kluis: 0, bank: 0, xp: 0, rang: 0 };
  return { zwart: Number(t.zwart) || 0, kluis: Number(t.kluis) || 0, bank: Number(t.bank) || 0, xp: Number(t.xp) || 0, rang: Number(t.rang) || 0 };
}

// ---------------------------------------------------------------- kapper, kliniek, tatoeëerder

async function behandel(o, zaak, b) {
  if (!isObj(b.persoon)) throw new SpelFout(400, 'ongeldig', 'Er ging iets mis met je keuze. Probeer het nog eens.');
  const munt = b.munt === undefined ? 'bank' : b.munt;
  if (!U.MUNTEN[zaak].includes(munt)) throw new SpelFout(400, 'munt', zaak === 'kliniek' ? 'De kliniek wil wit geld van de bank.' : 'Betaal contant of met de bank.');
  const { ss, stand } = await leesStand(o.c, o.accountId, true);
  if (!ED.heeftPersoon(stand)) throw new SpelFout(409, 'geen_persoon', 'Kies eerst wie je bent.');
  // Eén model (18 dec): oud en nieuw worden allebei de man, met de leeftijd van de rang van nu (die telt dus nooit als
  // verschil). `persoon` mag de losse keuzes zijn of een heel persoon; oude of onbekende waarden worden de standaard.
  const rangNu = Number(o.tegoed.rang) || 0;
  const oud = Persoon.metLeeftijd(Persoon.man(stand.profiel.char), rangNu);
  const ctl = Persoon.controleMan(b.persoon);
  if (!ctl.ok) throw new SpelFout(422, 'persoon', 'Deze keuze kan niet. Kies iets anders en probeer het nog eens.', { fouten: ctl.fouten.slice(0, 8) });
  ctl.persoon = Persoon.manMet(oud, b.persoon);
  const v = U.verschil(oud, ctl.persoon, zaak);
  if (!v.ok) {
    const ander = v.buiten.map(U.zaakVan).find(z => z && z !== zaak);
    throw new SpelFout(422, 'andere_zaak', ander ? `Dat doet ${ZAAK_NAAM[zaak]} niet. Daarvoor ga je naar ${ZAAK_NAAM[ander]}.`
      : 'Je huidskleur kun je niet laten veranderen.', { buiten: v.buiten, zaak: ander || null });
  }
  if (v.niets) throw new SpelFout(409, 'niets', 'Je hebt nog niets veranderd.');
  const [acc] = await rijen(o.c, 'SELECT gemaakt_op FROM accounts WHERE id = ?', [o.accountId]);
  const gratis = acc && o.nu <= ED.gratisTot(acc.gemaakt_op);
  const rang = Number(o.tegoed.rang) || 0;
  const prijs = gratis ? 0 : U.prijs(zaak, rang, v.stukken);
  if (prijs > 0) {
    const heb = Number(o.tegoed[munt]) || 0;
    if (heb < prijs) throw new SpelFout(409, 'te_weinig', `Je hebt niet genoeg ${MUNT_NAAM[munt]}.`, { munt, nodig: prijs, saldo: heb });
    const bk = await o.boek(munt, -prijs, soortUiterlijk(), { ref: 'uiterlijk:' + zaak, detail: { zaak, stukken: v.stukken } });
    o.tegoed[munt] = bk.saldo;
  }
  stand.profiel.char = ctl.persoon;
  const rev = await schrijfStand(o.c, o.accountId, ss, stand, o.nu);
  return { zaak, betaald: prijs, munt: prijs ? munt : null, stukken: v.stukken, gratis: !!gratis, rev, stand, persoon: ctl.persoon,
    tegoed: heelTegoed(o.tegoed) };
}

// ---------------------------------------------------------------- routes

function uiterlijk(app, ctx) {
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
  const rangVan = t => (t ? Number(t.rang) || 0 : 0);

  app.get('/api/achtergrond', lezen, doe(async (req, res) => {
    const id = speler(req);
    const nu = klok();
    const [{ stand }, t] = await Promise.all([leesStand(ctx.db, id, false), tegoed.lees(ctx.db, id)]);
    stuur(res, Object.assign(await achtergrondStand(ctx.db, id, nu, stand, rangVan(t)), { tegoed: heelTegoed(t) }));
  }));

  app.get('/api/uiterlijk', lezen, doe(async (req, res) => {
    const id = speler(req);
    const nu = klok();
    const [{ stand }, t, [acc]] = await Promise.all([leesStand(ctx.db, id, false), tegoed.lees(ctx.db, id),
      rijen(ctx.db, 'SELECT gemaakt_op FROM accounts WHERE id = ?', [id])]);
    const rang = rangVan(t);
    const tot = acc ? ED.gratisTot(acc.gemaakt_op) : 0;
    const prijzen = {};
    for (const z of U.ZAKEN) prijzen[z] = U.prijsPerStuk(z, rang);
    stuur(res, {
      persoon: ED.heeftPersoon(stand) ? Persoon.metLeeftijd(Persoon.man(stand.profiel.char), rang) : null, gratis: nu <= tot, gratis_tot: tot, rang,
      prijzen, perStuk: U.PER_STUK, munten: U.MUNTEN, tegoed: heelTegoed(t)
    });
  }));

  const acties = [['/api/achtergrond/kies', 'achtergrond/kies', ['achtergrond'], (o, b) => kies(o, b)]];
  for (const z of U.ZAKEN) acties.push(['/api/uiterlijk/' + z, 'uiterlijk/' + z, ['persoon', 'munt'], (o, b) => behandel(o, z, b)]);
  for (const [pad, route, velden, fn] of acties) {
    app.post(pad, schrijven, doe(async (req, res) => {
      const id = speler(req);
      const b = req.body || {};
      const verzoek = {};
      for (const v of velden) verzoek[v] = b[v];
      VELDEN.eis(b, velden);
      const uit = await opdracht.voer(ctx.db, { accountId: id, sleutel: b.opdracht, herkomst: 'speler', route, verzoek, nu: klok() },
        async o => fn(o, b));
      stuur(res, uit.antwoord);
    }));
  }
}

module.exports = uiterlijk;
module.exports.achtergrondVoorKlus = achtergrondVoorKlus;
module.exports.achtergrondStand = achtergrondStand;
