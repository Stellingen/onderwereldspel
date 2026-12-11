'use strict';
// Aankoop herroepen (M5-06, ontwerp 08 §9, FEITEN §3.3, D29).
//
// Per betaling 14 dagen bedenktijd vanaf het moment van betalen. Terug naar rato (lib/betaal/plannen.js naarRato):
//   gebruikt = max(1, ceil((nu − periode_van) / dag)), terug = bedrag − ceil(bedrag × gebruikt / dagen in de periode).
// Ook een overstap naar High roller en een jaar hebben eigen bedenktijd; een gewone verlenging niet.
// Herroepen stopt de periode van deze betaling meteen, stopt een lidmaatschap per maand, geeft bij een overstap de
// omgerekende VIP-tijd terug (tot waar die liep) en betaalt terug via de provider. Lukt terugbetalen niet vanzelf, dan
// komt er een melding bij het beheer; het bedrag staat dan al vast in betalingen.terug_cent.
//
//   herroep(ctx, {betalingId, accountId, bron, nu}) → {ok: true, terug_cent, ingehouden, dagen_lid, ...}
//                                                    | {ok: false, status, code, tekst}       (gooit niet bij een weigering)
//   voorbeeld(ctx, {betalingId, accountId, nu})       het bedrag vooraf, zonder iets te veranderen
//   lijst(ctx, accountId, nu)                         herroepbare aankopen van een speler
// routes/auth.js (/herroepen zonder inloggen) en routes/betaal.js roepen herroep() aan.

const lid = require('../lid');
const { rijen } = require('../boek');
const { tx } = require('../../db/tx');
const { PLANNEN, DAG, BEDENKTIJD_DAGEN, plusMaanden, naarRato } = require('./plannen');

const TEKST = {
  geen: 'We vinden geen aankoop bij deze gegevens.',
  al: 'Deze aankoop heb je al herroepen.',
  bedenktijd: `De bedenktijd van ${BEDENKTIJD_DAGEN} dagen is voorbij. Opzeggen kan nog wel.`,
  verlenging: 'Een gewone verlenging heeft geen bedenktijd. Opzeggen kan wel.',
  omgezet: 'Deze aankoop is omgezet in High roller. Herroep de overstap als je je bedacht hebt.',
  teruggeboekt: 'Deze betaling is al teruggeboekt door je bank.'
};

const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());
const klokVan = ctx => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
const nee = (status, code) => ({ ok: false, status, code, tekst: TEKST[code] });

// Mag deze betaling herroepen worden? Geeft null als het mag, anders de weigering.
function weiger(b, nu) {
  if (!b || b.status !== 'betaald') return nee(404, 'geen');
  if (b.herroepen_op) return nee(409, 'al');
  if (b.teruggeboekt_op) return nee(409, 'teruggeboekt');
  if (b.soort === 'verlenging') return nee(409, 'verlenging');
  if (b.omgezet_in) return nee(409, 'omgezet');
  if (!(ms(b.betaald_op) + BEDENKTIJD_DAGEN * DAG > nu)) return nee(409, 'bedenktijd');
  return null;
}

// Het bedrag. De dagen in de periode zijn de betaalde dagen; omgerekende VIP-dagen (D55) tellen daar niet bij.
function bereken(b, nu) {
  const plan = PLANNEN[b.plan];
  const van = ms(b.periode_van) || ms(b.betaald_op);
  const tot = (ms(b.periode_tot) || plusMaanden(van, plan ? plan.maanden : 1)) - (Number(b.omgerekend_dagen) || 0) * DAG;
  return naarRato({ bedrag: Number(b.bedrag_cent), van, tot, nu });
}

async function voorbeeld(ctx, { betalingId, accountId, nu = klokVan(ctx) }) {
  const b = (await rijen(ctx.db, 'SELECT * FROM betalingen WHERE id = ? AND account_id = ?', [betalingId, accountId]))[0];
  const w = weiger(b, nu);
  if (w) return w;
  const r = bereken(b, nu);
  return { ok: true, betaling: Number(b.id), plan: b.plan, bedrag_cent: Number(b.bedrag_cent), terug_cent: r.terug, ingehouden: r.ingehouden,
    dagen_lid: r.gebruikt, gekocht: ms(b.betaald_op), bewijs: b.bewijs_nr };
}

async function lijst(ctx, accountId, nu = klokVan(ctx)) {
  const r = await rijen(ctx.db, `SELECT * FROM betalingen WHERE account_id = ? AND status = 'betaald' AND herroepen_op IS NULL
    AND soort <> 'verlenging' AND betaald_op > ? ORDER BY betaald_op DESC LIMIT 20`, [accountId, new Date(nu - BEDENKTIJD_DAGEN * DAG)]);
  return r.filter(b => !weiger(b, nu)).map(b => {
    const x = bereken(b, nu);
    return { betaling: Number(b.id), plan: b.plan, bedrag_cent: Number(b.bedrag_cent), terug_cent: x.terug, dagen_lid: x.gebruikt,
      gekocht: ms(b.betaald_op), herroepenTot: ms(b.betaald_op) + BEDENKTIJD_DAGEN * DAG };
  });
}

async function herroep(ctx, { betalingId, accountId = null, bron = 'speler', nu = klokVan(ctx) }) {
  const K = require('./kern');
  const id = Number(betalingId);
  if (!Number.isInteger(id) || id <= 0) return nee(404, 'geen');
  const kop = (await rijen(ctx.db, 'SELECT account_id FROM betalingen WHERE id = ?', [id]))[0];
  if (!kop || kop.account_id == null || (accountId != null && Number(kop.account_id) !== Number(accountId))) return nee(404, 'geen');
  const eigenaar = Number(kop.account_id);
  const na = [];

  const uit = await tx(ctx.db.pool || ctx.db, async c => {
    await rijen(c, 'SELECT id FROM accounts WHERE id = ? FOR UPDATE', [eigenaar]);
    const b = (await rijen(c, 'SELECT * FROM betalingen WHERE id = ? FOR UPDATE', [id]))[0];
    const w = weiger(b, nu);
    if (w) return w;
    const r = bereken(b, nu);

    // de periode van deze betaling stopt nu
    const p = (await rijen(c, 'SELECT id, tot, ingetrokken_op FROM lid_periode WHERE betaling_id = ?', [id]))[0];
    if (p && !p.ingetrokken_op && ms(p.tot) > nu) await lid.intrekken(c, { periodeId: Number(p.id), accountId: eigenaar, nu });
    // een overstap (D55): de VIP-tijd die werd omgerekend, komt terug tot waar hij liep
    if (Number(b.omgerekend_dagen) > 0 && ms(b.omgerekend_tot) > nu) {
      await lid.toekennen(c, { accountId: eigenaar, tier: 'vip', van: nu, tot: ms(b.omgerekend_tot), bron: 'los',
        reden: `VIP terug na herroepen van betaling ${id}`, nu });
    }
    // een lidmaatschap per maand stopt
    if (b.abonnement_id) {
      const a = (await rijen(c, 'SELECT id, status, klant, mandaat FROM abonnementen WHERE id = ? FOR UPDATE', [b.abonnement_id]))[0];
      if (a && a.status !== 'gestopt') {
        await rijen(c, "UPDATE abonnementen SET status = 'gestopt', stop_reden = 'herroepen', incasso_op = NULL WHERE id = ?", [a.id]);
        if (a.mandaat) na.push(() => K.trekMandaatIn(ctx, a.klant, a.mandaat));
      }
    }
    await rijen(c, 'UPDATE betalingen SET herroepen_op = ?, terug_cent = ? WHERE id = ?', [new Date(nu), r.terug, id]);
    na.push(() => K.terugbetalen(ctx, b, r.terug, 'herroepen'));
    const plan = PLANNEN[b.plan];
    na.push(() => K.mail(ctx, eigenaar, 'herroeping', {
      datum: K.datumTekst(nu), tijd: K.tijdTekst(nu), lidnaam: K.lidNaam(plan ? plan.tier : 1), datum_aankoop: K.datumTekst(ms(b.betaald_op)),
      bewijsnummer: b.bewijs_nr || `betaling ${id}`, dagen_lid: r.gebruikt, ingehouden: K.euro(r.ingehouden), terug_bedrag: K.euro(r.terug),
      datum_terug: K.datumTekst(nu + BEDENKTIJD_DAGEN * DAG)
    }));
    return { ok: true, betaling: id, terug_cent: r.terug, ingehouden: r.ingehouden, dagen_lid: r.gebruikt, bron };
  });
  for (const f of na) await f();
  if (uit.ok && ctx.log) ctx.log.info('aankoop herroepen', { betaling: id, account: eigenaar, bron });
  return uit;
}

module.exports = { herroep, voorbeeld, lijst, bereken, weiger, TEKST };
