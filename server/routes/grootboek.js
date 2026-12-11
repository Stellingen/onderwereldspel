'use strict';
// Je eigen grootboek (servergat van de paginabouwers; ontwerp 02 §7.1 en §6.5, FEITEN §1).
//
//   GET /api/grootboek?van=&tot=&soort=&munt=&na=
//       van, tot   ms (servertijd); standaard de laatste 90 dagen tot nu. tot is exclusief.
//       soort      een soort uit gedeeld/bronnen.js (SOORTEN); munt: zwart, kluis, bank of xp.
//       na         de cursor `volgende` van de vorige pagina ("<t>_<id>"). Bladeren gaat op (t, id) met de index
//                  k_account_t: WHERE (t < ? OR (t = ? AND id < ?)) ORDER BY t DESC, id DESC LIMIT 50, nooit OFFSET.
//   → { regels: [{id, t, munt, bedrag, saldo, soort, ref, detail}], volgende, samenvatting }
//
// Alleen je eigen regels: het account komt uit de sessie, nooit uit het verzoek.
// samenvatting = { vandaag, d7, d30, d90 }, elk { van, munten: {zwart, kluis, bank, xp: {in, uit}} } (uit als positief
// getal). De dagen zijn speldagen (wissel 05:00, gedeeld/tijd.js): vandaag = sinds de laatste dagwissel, d7 = vandaag plus de
// zes speldagen ervoor, enzovoort. Het casino boekt geen regel per ronde in het grootboek (casino_ronde is zijn eigen
// grootboek, 02 §6.5); de samenvatting telt de rondes wel mee (inzet als uit, uitbetaling als in, per kleur), zodat
// in − uit over een periode gelijk is aan wat je saldo veranderde. De lijst zelf toont alleen grootboekregels.

const R = require('../../gedeeld/bronnen');
const TIJD = require('../../gedeeld/tijd');
const { SpelFout, rijen, getal } = require('../lib/boek');
const { sessie } = require('../mw/sessie');

const PAGINA = 50;
const DAG = 864e5;
const BEWAAR_DAGEN = 90;
const PERIODES = [['vandaag', 1], ['d7', 7], ['d30', 30], ['d90', 90]];
const MUNTEN = ['zwart', 'kluis', 'bank', 'xp'];
const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());

// begin van de speldag n − 1 dagen terug (n = 1: vandaag), ook rond de klokwissel
function periodeBegin(nu, n) {
  let s = TIJD.dagBegin(nu);
  for (let i = 1; i < n; i++) s = TIJD.dagBegin(s - 1);
  return s;
}

function leesTijd(x, naam) {
  if (x == null || x === '') return null;
  const n = Number(x);
  if (!/^\d{1,15}$/.test(String(x)) || !Number.isSafeInteger(n)) throw new SpelFout(400, 'ongeldig', 'Die periode klopt niet.', { veld: naam });
  return n;
}

function leesCursor(x) {
  if (x == null || x === '') return null;
  const m = /^(\d{1,15})_(\d{1,19})$/.exec(String(x));
  if (!m) throw new SpelFout(400, 'ongeldig', 'Die pagina bestaat niet.', { veld: 'na' });
  return { t: Number(m[1]), id: m[2] };
}

function leesDetail(d) {
  if (d == null) return null;
  if (typeof d === 'object') return d;
  try { return JSON.parse(d); } catch (e) { return null; }
}

async function regels(q, id, f) {
  const waar = ['account_id = ?', 't >= ?', 't < ?'];
  const p = [id, new Date(f.van), new Date(f.tot)];
  if (f.soort) { waar.push('soort = ?'); p.push(f.soort); }
  if (f.munt) { waar.push('munt = ?'); p.push(f.munt); }
  if (f.na) { waar.push('(t < ? OR (t = ? AND id < ?))'); p.push(new Date(f.na.t), new Date(f.na.t), f.na.id); }
  p.push(PAGINA + 1);
  const r = await rijen(q, `SELECT id, t, munt, bedrag, saldo_na, soort, ref, detail FROM grootboek
    WHERE ${waar.join(' AND ')} ORDER BY t DESC, id DESC LIMIT ?`, p);
  const meer = r.length > PAGINA;
  const uit = r.slice(0, PAGINA).map(x => ({
    id: Number(x.id), t: ms(x.t), munt: x.munt, bedrag: getal(x.bedrag), saldo: getal(x.saldo_na), soort: x.soort,
    ref: x.ref == null ? null : x.ref, detail: leesDetail(x.detail)
  }));
  const laatste = uit[uit.length - 1];
  return { regels: uit, volgende: meer && laatste ? `${laatste.t}_${laatste.id}` : null };
}

async function samenvatting(q, id, nu) {
  const begin = PERIODES.map(([, n]) => periodeBegin(nu, n));
  const oudst = new Date(begin[begin.length - 1]);
  const kolommen = [];
  const p = [];
  begin.forEach((b, i) => {
    kolommen.push(`COALESCE(SUM(CASE WHEN t >= ? AND bedrag > 0 THEN bedrag END), 0) AS in${i}`,
      `COALESCE(SUM(CASE WHEN t >= ? AND bedrag < 0 THEN -bedrag END), 0) AS uit${i}`);
    p.push(new Date(b), new Date(b));
  });
  const gb = await rijen(q, `SELECT munt, ${kolommen.join(', ')} FROM grootboek
    WHERE account_id = ? AND t >= ? AND t <= ? GROUP BY munt`, [...p, id, oudst, new Date(nu)]);

  // casino: inzet is uit, uitbetaling is in, per kleur (wit = bank, zwart = zwart)
  const ck = [];
  const cp = [];
  begin.forEach((b, i) => {
    ck.push(`COALESCE(SUM(CASE WHEN t >= ? THEN uit_zwart END), 0) AS iz${i}`, `COALESCE(SUM(CASE WHEN t >= ? THEN inzet_zwart END), 0) AS uz${i}`,
      `COALESCE(SUM(CASE WHEN t >= ? THEN uit_wit END), 0) AS iw${i}`, `COALESCE(SUM(CASE WHEN t >= ? THEN inzet_wit END), 0) AS uw${i}`);
    cp.push(new Date(b), new Date(b), new Date(b), new Date(b));
  });
  let cas = [];
  try {
    cas = await rijen(q, `SELECT ${ck.join(', ')} FROM casino_ronde WHERE account_id = ? AND t >= ? AND t <= ?`, [...cp, id, oudst, new Date(nu)]);
  } catch (e) { cas = []; }    // zonder casinotabel (oude database): alleen het grootboek

  const uit = {};
  PERIODES.forEach(([naam], i) => {
    const munten = {};
    for (const m of MUNTEN) munten[m] = { in: 0, uit: 0 };
    for (const x of gb) if (munten[x.munt]) { munten[x.munt].in += getal(x['in' + i]); munten[x.munt].uit += getal(x['uit' + i]); }
    if (cas[0]) {
      munten.zwart.in += getal(cas[0]['iz' + i]); munten.zwart.uit += getal(cas[0]['uz' + i]);
      munten.bank.in += getal(cas[0]['iw' + i]); munten.bank.uit += getal(cas[0]['uw' + i]);
    }
    uit[naam] = { van: begin[i], munten };
  });
  return uit;
}

function grootboek(app, ctx) {
  const klok = () => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
  const doe = fn => (req, res, next) => {
    res.set('X-OW-Tijd', String(klok()));
    Promise.resolve().then(() => fn(req, res)).catch(e => (e instanceof SpelFout
      ? res.status(e.status).set('Cache-Control', 'no-store').json(Object.assign({ fout: e.tekst, code: e.code }, e.extra))
      : next(e)));
  };

  app.get('/api/grootboek', sessie(ctx), doe(async (req, res) => {
    const id = req.account && Number(req.account.id);
    if (!Number.isInteger(id) || id <= 0) throw new SpelFout(401, 'niet_ingelogd', 'Log eerst in.');
    if (!ctx.db) throw new SpelFout(503, 'druk', 'Even druk. Probeer het zo opnieuw.');
    const nu = klok();
    const qy = req.query || {};
    const tot = leesTijd(qy.tot, 'tot') ?? nu + 1;
    const van = leesTijd(qy.van, 'van') ?? nu - BEWAAR_DAGEN * DAG;
    if (van >= tot) throw new SpelFout(400, 'ongeldig', 'Die periode klopt niet.', { veld: 'van' });
    let soort = null, munt = null;
    if (qy.soort != null && qy.soort !== '') {
      if (!R.isSoort(qy.soort)) throw new SpelFout(400, 'ongeldig', 'Die soort boeking ken ik niet.', { veld: 'soort' });
      soort = qy.soort;
    }
    if (qy.munt != null && qy.munt !== '') {
      if (!MUNTEN.includes(qy.munt)) throw new SpelFout(400, 'ongeldig', 'Die munt ken ik niet.', { veld: 'munt' });
      munt = qy.munt;
    }
    const na = leesCursor(qy.na);
    const [lijst, sam] = await Promise.all([regels(ctx.db, id, { van, tot, soort, munt, na }), samenvatting(ctx.db, id, nu)]);
    res.status(200).set('Cache-Control', 'no-store').json(Object.assign({ nu, van, tot, soort, munt }, lijst, { samenvatting: sam }));
  }));
}

module.exports = grootboek;
module.exports.periodeBegin = periodeBegin;
module.exports.PAGINA = PAGINA;
