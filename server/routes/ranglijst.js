'use strict';
// Ranglijsten en rivalen (M2-09; ontwerp 01 §11 "Ranglijst", advies 01-spel/08 §3.4 en §3.6, 03-ui/08 H, 02-database §3.5).
//
//   GET /api/ranglijst?lijst=seizoen|altijd|week|vermogen|families[&gratis=1][&na=<plek>|&rond=mij]
//       Een pagina van 50 uit de momentopname van server/taken/ranglijst.js, verder bladeren met `na` (de laatste plek van
//       de vorige pagina): WHERE soort = ? AND plek > ? ORDER BY plek LIMIT 50, nooit OFFSET. `rond=mij` geeft de pagina
//       waar je zelf op staat. Elk antwoord heeft `jij` (je eigen plek, altijd, ook als je niet op de pagina staat of de
//       taak je nog niet telde) en `buurt` (5 boven en 5 onder je).
//   GET /api/ranglijst/rivalen
//       De twaalf computerrivalen: voor iedereen dezelfde, met label "computer", groei met een plafond per seizoen dat
//       nooit boven Consigliere komt. Ze staan nooit tussen de echte spelers.
//
// Wie meetelt, staat in de taak. Accounts jonger dan 24 uur staan op de lijst maar niet op het podium (podium: false).
// Het label van het lidmaatschap komt uit accounts.tier, nooit uit iets wat de browser zegt.
//
// Uiterlijk: elke rij heeft `persoon`, het personage uit de spelstand (spelstand.stand.profiel.char) als de ene man
// (Persoon.man) met de leeftijd van zijn rang (lijf.leeftijd); zonder personage null (de pagina tekent dan een vaste persoon). Naam en achtergrond gaan er niet
// mee (naam staat al in de rij). Het uitlezen gebeurt alleen voor de rijen van de pagina en de buurt (JSON_EXTRACT in de
// query, met een kleine cache op de tekst), dus de snelheid hangt niet af van het aantal spelers.
// Rivalen krijgen een vast uiterlijk uit de data: Persoon.willekeurigMan met een vast zaad per rivaal (RIVALEN[i].persoon).

const FAM = require('../../gedeeld/data/families');
const Persoon = require('../../gedeeld/persoon/persoon');
const LID = require('../../gedeeld/regels/lid');
const RANGEN = require('../../gedeeld/regels/rangen');
const taak = require('../taken/ranglijst');
const { SpelFout, rijen, getal } = require('../lib/boek');
const { sessie } = require('../mw/sessie');

const PAGINA = 50;
const BUURT = 5;
const DAG = 864e5;
const LIJSTEN = ['seizoen', 'altijd', 'week', 'vermogen', 'aanzien', 'families'];   // aanzien: statusbezit dit seizoen (A2-9)

// ---------------------------------------------------------------- rivalen

// Twaalf namen, voor iedereen dezelfde. Plafond van 6.500 (Ritselaar) tot 280.000 XP (Onderbaas), tijdconstante van 3 tot
// 12 dagen; elk seizoen beginnen ze opnieuw. xp(t) = plafond × (1 − e^(−t / tau)).
const RIVALEN = Object.freeze([
  'Sjaak de Kraker', 'Frenkie Fluit', 'Kleine Johnny', 'Lola V.', 'Nico Stiletto', 'Stille Henk',
  'Big Dre', 'Tante Truus', 'Ricardo B.', 'Joop Kortlont', 'Vito de Haai', 'Yasmina R.'
].map((naam, i) => Object.freeze({
  nr: i, naam,
  plafond: Math.round(6500 * Math.pow(280000 / 6500, i / 11)),
  tau: 3 + 9 * i / 11,
  persoon: Object.freeze(Persoon.willekeurigMan(0x52495600 + i))   // vast zaad: 'RIV' + i; dezelfde man als iedereen (18 dec)
})));
const RIVAAL_MAX_XP = RANGEN.RANGEN ? RANGEN.RANGEN[18].xp : 427000;   // nooit boven Consigliere

function rivalen(nu) {
  const s = taak.seizoen(nu);
  const dagen = Math.max(0, (nu - s.start) / DAG);
  return RIVALEN.map(r => {
    const xp = Math.min(RIVAAL_MAX_XP - 1, Math.floor(r.plafond * (1 - Math.exp(-dagen / r.tau))));
    const st = RANGEN.stand(xp);
    return { naam: r.naam, computer: true, xp, rang: st.rang, rangNaam: st.naam, persoon: Persoon.metLeeftijd(r.persoon, st.rang) };
  }).sort((a, b) => b.xp - a.xp);
}

// ---------------------------------------------------------------- spelerslijst

const soortVan = (lijst, gratis) => lijst + (gratis ? '_g' : '');

// personage uit de tekst van profiel.char: de ene man (oude waarden worden de standaard), zonder naam en achtergrond, met
// de leeftijdstrap van zijn rang (besluit eigenaar 18 december); zonder rang (jij) de trap die er stond
const PERSOON_CACHE = new Map();
function uiterlijk(ch, rang) {
  if (ch == null || ch === '' || ch === 'null') return null;
  const tekst = (typeof ch === 'string' ? ch : JSON.stringify(ch)) + '|' + (rang == null ? '' : rang);
  if (PERSOON_CACHE.has(tekst)) return PERSOON_CACHE.get(tekst);
  let uit = null;
  try {
    const x = typeof ch === 'string' ? JSON.parse(ch) : ch;
    if (x && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).length) {
      const m = Object.assign({}, Persoon.man(x), { naam: null, achtergrond: null });
      uit = rang == null ? m : Persoon.metLeeftijd(m, rang);
    }
  } catch (e) { uit = null; }
  if (PERSOON_CACHE.size >= 2000) PERSOON_CACHE.clear();
  PERSOON_CACHE.set(tekst, uit);
  return uit;
}

function statusVan(lijst) {
  const h = require('../../gedeeld/data/status').hoogste(lijst ? String(lijst).split(',') : []);
  return h || { rand: null, titel: null };
}

async function rijenVan(q, soort, waar, params, nu) {
  const r = await rijen(q, `SELECT r.plek, r.account_id, r.waarde, r.rang, r.tier, a.straatnaam, a.gemaakt_op, l.familie_id,
    JSON_EXTRACT(s.stand, '$.profiel.char') AS ch,
    (SELECT GROUP_CONCAT(b.ref) FROM bezit b WHERE b.account_id = r.account_id AND b.soort = 'status') AS status
    FROM ranglijst r JOIN accounts a ON a.id = r.account_id LEFT JOIN familie_lid l ON l.account_id = r.account_id
    LEFT JOIN spelstand s ON s.account_id = r.account_id
    WHERE r.soort = ? AND ${waar} ORDER BY r.plek LIMIT ?`, [soort, ...params]);
  return r.map(x => {
    const nieuw = new Date(x.gemaakt_op).getTime() > nu - DAG;
    const f = x.familie_id ? FAM.familie(x.familie_id) : null;
    return { plek: Number(x.plek), naam: x.straatnaam, waarde: getal(x.waarde), rang: Number(x.rang),
      rangNaam: RANGEN.RANGEN ? RANGEN.RANGEN[Number(x.rang)].naam : null, lid: LID.tier(Number(x.tier)),
      familie: f ? f.naam : null, nieuw, podium: Number(x.plek) <= 3 && !nieuw, persoon: uiterlijk(x.ch, Number(x.rang)), id: Number(x.account_id),
      // statusbezit (gedeeld/data/status.js): de rand en de titel van het duurste ding, of null
      rand: statusVan(x.status).rand, titel: statusVan(x.status).titel };
  });
}

// je eigen waarde nu, voor als de momentopname je nog niet heeft
async function eigenWaarde(q, id, lijst, nu) {
  const t = await rijen(q, 'SELECT xp, vermogen FROM tegoed WHERE account_id = ?', [id]);
  if (!t.length) return 0;
  if (lijst === 'altijd') return getal(t[0].xp);
  if (lijst === 'vermogen') return getal(t[0].vermogen);
  if (lijst === 'aanzien') {
    const s = taak.seizoen(nu);
    const g = await rijen(q, "SELECT COALESCE(-SUM(bedrag), 0) AS s FROM grootboek WHERE account_id = ? AND soort = 'status' AND t >= ?", [id, new Date(s.start)]);
    return Math.max(0, getal(g[0].s));
  }
  if (lijst === 'seizoen') {
    const s = taak.seizoen(nu);
    const r = await rijen(q, 'SELECT xp_start FROM rang_seizoen WHERE seizoen = ? AND account_id = ?', [s.nr, id]);
    if (r.length) return Math.max(0, getal(t[0].xp) - getal(r[0].xp_start));
    const g = await rijen(q, "SELECT COALESCE(SUM(bedrag), 0) AS s FROM grootboek WHERE account_id = ? AND munt = 'xp' AND t >= ?", [id, new Date(s.start)]);
    return Math.max(0, Math.min(getal(t[0].xp), getal(g[0].s)));
  }
  const w = await rijen(q, 'SELECT buit FROM rang_week WHERE week = ? AND account_id = ?', [taak.weekDatum(nu), id]);
  return w.length ? getal(w[0].buit) : 0;
}

// je plek: uit de momentopname, anders geteld (wie heeft meer) en dan `geschat`
async function jouwPlek(q, id, lijst, soort, nu) {
  const r = await rijen(q, 'SELECT plek, waarde FROM ranglijst WHERE account_id = ? AND soort = ?', [id, soort]);
  if (r.length) return { plek: Number(r[0].plek), waarde: getal(r[0].waarde), geschat: false };
  const waarde = await eigenWaarde(q, id, lijst, nu);
  const n = await rijen(q, 'SELECT COUNT(*) AS n FROM ranglijst WHERE soort = ? AND waarde > ?', [soort, waarde]);
  return { plek: Number(n[0].n) + 1, waarde, geschat: true };
}

async function lijstSpelers(q, id, lijst, gratis, opt, nu) {
  const soort = soortVan(lijst, gratis);
  const kv = await rijen(q, "SELECT v FROM server_kv WHERE k = 'ranglijst:t'");
  const t = kv.length ? (typeof kv[0].v === 'string' ? JSON.parse(kv[0].v) : kv[0].v).t : null;
  const totaal = await rijen(q, 'SELECT plek FROM ranglijst WHERE soort = ? ORDER BY plek DESC LIMIT 1', [soort]);
  const aantal = totaal.length ? Number(totaal[0].plek) : 0;

  const jij = await jouwPlek(q, id, lijst, soort, nu);
  const acc = await rijen(q, `SELECT a.straatnaam, a.tier, a.ranglijst_uit, JSON_EXTRACT(s.stand, '$.profiel.char') AS ch
    FROM accounts a LEFT JOIN spelstand s ON s.account_id = a.id WHERE a.id = ?`, [id]);
  Object.assign(jij, { naam: acc.length ? acc[0].straatnaam : null, lid: LID.tier(acc.length ? Number(acc[0].tier) : 0),
    persoon: acc.length ? uiterlijk(acc[0].ch) : null,
    zichtbaar: !(acc.length && Number(acc[0].ranglijst_uit)), van: Math.max(aantal, jij.plek) });
  if (gratis && acc.length && Number(acc[0].tier) > 0) jij.nietInDezeLijst = true;

  let na = 0;
  if (opt.rond === 'mij') na = Math.max(0, jij.plek - Math.floor(PAGINA / 2) - 1);
  else if (opt.na != null) {
    na = Number(opt.na);
    if (!Number.isSafeInteger(na) || na < 0) throw new SpelFout(400, 'ongeldig', 'Die pagina bestaat niet.');
  }
  const pagina = await rijenVan(q, soort, 'r.plek > ?', [na, PAGINA], nu);
  const buurt = await rijenVan(q, soort, 'r.plek BETWEEN ? AND ?', [Math.max(1, jij.plek - BUURT), jij.plek + BUURT, 2 * BUURT + 1], nu);
  const zelf = x => { x.jij = x.id === id; delete x.id; return x; };
  return {
    lijst, gratis: !!gratis, t, aantal,
    rijen: pagina.map(zelf),
    volgende: pagina.length === PAGINA && pagina[pagina.length - 1].plek < aantal ? pagina[pagina.length - 1].plek : null,
    vorige: na > 0 ? Math.max(0, na - PAGINA) : null,
    jij, buurt: buurt.map(zelf)
  };
}

async function lijstFamilies(q, id) {
  const fam = await rijen(q, 'SELECT id, macht, plek, periode, leden FROM familie ORDER BY plek, nr');
  const lid = id ? await rijen(q, 'SELECT familie_id FROM familie_lid WHERE account_id = ?', [id]) : [];
  const mijn = lid.length ? lid[0].familie_id : null;
  const rij = fam.map(x => {
    const f = FAM.familie(x.id);
    return { plek: Number(x.plek), naam: f.naam, id: f.id, macht: Number(x.macht), leden: Number(x.leden), jij: x.id === mijn };
  });
  return { lijst: 'families', periode: fam.length ? (fam[0].periode == null ? null : Number(fam[0].periode)) : null,
    aantal: rij.length, rijen: rij, volgende: null, vorige: null, jij: rij.find(x => x.jij) || null, buurt: [] };
}

// ---------------------------------------------------------------- routes

function ranglijst(app, ctx) {
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
  const lezen = [sessie(ctx)];

  const doe = fn => (req, res, next) => {
    res.set('X-OW-Tijd', String(klok()));
    Promise.resolve().then(() => fn(req, res)).catch(e => (e instanceof SpelFout
      ? res.status(e.status).set('Cache-Control', 'no-store').json(Object.assign({ fout: e.tekst, code: e.code }, e.extra))
      : next(e)));
  };
  function speler(req) {
    const id = req.account && Number(req.account.id);
    if (!Number.isInteger(id) || id <= 0) throw new SpelFout(401, 'niet_ingelogd', 'Log eerst in.');
    if (!ctx.db) throw new SpelFout(503, 'druk', 'Even druk. Probeer het zo opnieuw.');
    return id;
  }

  app.get('/api/ranglijst', lezen, doe(async (req, res) => {
    const id = speler(req);
    const lijst = String(req.query.lijst || 'seizoen');
    if (!LIJSTEN.includes(lijst)) throw new SpelFout(400, 'ongeldig', 'Deze lijst bestaat niet.');
    const uit = lijst === 'families' ? await lijstFamilies(ctx.db, id)
      : await lijstSpelers(ctx.db, id, lijst, req.query.gratis === '1', { na: req.query.na, rond: req.query.rond }, klok());
    res.status(200).set('Cache-Control', 'no-store').json(uit);
  }));

  app.get('/api/ranglijst/rivalen', lezen, doe(async (req, res) => {
    speler(req);
    res.status(200).set('Cache-Control', 'no-store').json({ rivalen: rivalen(klok()), label: 'computer' });
  }));
}

module.exports = ranglijst;
module.exports.rivalen = rivalen;
module.exports.RIVALEN = RIVALEN;
module.exports.lijstSpelers = lijstSpelers;
module.exports.PAGINA = PAGINA;
module.exports.uiterlijk = uiterlijk;
