'use strict';
// Betalen: kopen, verwerken, opzeggen, verlengen (M5-06, ontwerp 02 §6.6, 08 §9, FEITEN §3.3, D28, D29, D55).
//
// Regels die overal gelden:
// - De status van een betaling komt ALLEEN van de provider (haal), nooit uit een verzoek of de inhoud van een webhook.
// - Alleen vooruit: nieuw → open → betaald | mislukt | verlopen | geannuleerd. Een eindstatus verandert niet meer
//   (een terugboeking staat apart in teruggeboekt_op).
// - Elke geslaagde betaling geeft precies één lid_periode via lib/lid.js (bron los of abonnement, bron_id = betaling).
//   Volgorde van sloten: eerst accounts (FOR UPDATE), dan betalingen, dan abonnementen. Dezelfde webhook vijf keer,
//   ook tegelijk, geeft dus één periode; de unieke sleutel m60_lp_betaling is het vangnet daaronder.
// - Bedragen in hele centen; lidmaatschap boekt geen spelgeld, dus het grootboek wordt hier niet geraakt.
// - Geen kaart- of rekeninggegevens: alleen het kenmerk van de provider (pid, klant, mandaat).
//
//   koop(ctx, {accountId, plan, direct, nu})        → {betaling, url, plan}           (gooit SpelFout)
//   verwerk(ctx, pid, {nu})                         → {onbekend} | {status, ...}      (webhook en vangnet)
//   opzeggen(ctx, {accountId, nu}) / doorgaan(...)  → {einddatum, ...}                (gooit SpelFout)
//   verleng(ctx, {nu})                              incasso's die aan de beurt zijn (vangnet)
//   overzicht(ctx, accountId, nu)                   voor GET /api/betaal
//   status(ctx, accountId, betalingId, nu)          voor de pagina na het betalen

const LID = require('../../../gedeeld/regels/lid');
const lid = require('../lid');
const signalen = require('../signalen');
const { SpelFout, rijen } = require('../boek');
const { tx } = require('../../db/tx');
const { magVanaf } = require('../../mw/sessie');
const { van: betaalVan } = require('./index');
const { PLANNEN, DAG, BEDENKTIJD_DAGEN, plusMaanden, btw, omrekenen } = require('./plannen');

const ZONE = 'Europe/Amsterdam';
const EIND = ['betaald', 'mislukt', 'verlopen', 'geannuleerd'];
const INCASSO_VOORAF = 3 * DAG;              // 02 §6.6: incasso 3 dagen voor periode_eind
const NIEUWE_POGING = 3 * DAG;               // één nieuwe poging na 3 dagen
const DUBBEL_MS = 2 * 60e3;                  // een dubbele klik op kopen geeft dezelfde betaalpagina

const TEKST = {
  uit: 'Betalen kan nog niet. Je speelt gratis verder, en je kunt een cadeaucode invullen of je laten mailen zodra het kan.',
  te_jong: 'Betalen kan vanaf 18 jaar. Volgens je account ben je nog geen 18.',
  geen_email: 'Om te betalen heb je een bevestigd e-mailadres nodig. Vul het in onder Mijn account.',
  plan: 'Kies hoe je wilt betalen.',
  direct: 'Vink aan dat je meteen wilt beginnen. Zonder dat vinkje kunnen we je lidmaatschap niet starten.',
  al_abonnement: 'Je hebt al een lidmaatschap dat elke maand doorloopt.',
  opgezegd: 'Je hebt opgezegd. Met Toch doorgaan zet je het weer aan.',
  provider: 'De betaalpagina is nu niet bereikbaar. Probeer het zo opnieuw.',
  niets_op_te_zeggen: 'Je hebt geen lidmaatschap dat vanzelf doorloopt. Het stopt vanzelf op de einddatum.',
  niet_opgezegd: 'Je lidmaatschap loopt al door.',
  geen_betaling: 'Deze betaling bestaat niet.',
  account: 'Dit account kan niet betalen.'
};

const ms = d => (d == null ? null : d instanceof Date ? d.getTime() : new Date(d).getTime());
const datumTekst = t => new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: ZONE }).format(new Date(t));
const tijdTekst = t => new Intl.DateTimeFormat('nl-NL', { hour: '2-digit', minute: '2-digit', timeZone: ZONE }).format(new Date(t));
const euro = cent => require('../../../gedeeld/teksten/regels.js').bedrag(cent / 100);
const lidNaam = tier => LID.naam[tier === 1 || tier === 'vip' ? 'vip' : 'hr'];
const klokVan = ctx => (typeof ctx.klok === 'function' ? ctx.klok() : Date.now());
const poolVan = ctx => ctx.db.pool || ctx.db;
const logVan = ctx => ctx.log || { info() {}, let() {}, fout() {} };

function fout(status, code) { return new SpelFout(status, code, TEKST[code === 'betalen_uit' ? 'uit' : code]); }

// ---------------------------------------------------------------------------------------------- mail
async function mail(ctx, accountId, soort, waarden) {
  if (!ctx.mail || !accountId) return { ok: false };
  try {
    const a = (await rijen(ctx.db, 'SELECT naam, email, email_ok_op FROM accounts WHERE id = ?', [accountId]))[0];
    if (!a || !a.email || !a.email_ok_op) return { ok: false };
    return await ctx.mail.stuur(soort, a.email, Object.assign({ naam: a.naam }, waarden));
  } catch (e) {
    logVan(ctx).fout('betaalmail niet gestuurd', { soort, account: accountId, melding: e.message });
    return { ok: false };
  }
}

// ---------------------------------------------------------------------------------------------- kopen
async function koop(ctx, { accountId, plan: planId, direct, nu = klokVan(ctx) }) {
  const B = betaalVan(ctx);
  if (!B.aan) throw fout(409, 'betalen_uit');
  const plan = typeof planId === 'string' && Object.prototype.hasOwnProperty.call(PLANNEN, planId) ? PLANNEN[planId] : null;
  if (!plan) throw fout(400, 'plan');
  if (direct !== true) throw fout(400, 'direct');
  const acc = (await rijen(ctx.db, 'SELECT id, geboren, email, email_ok_op, status, voorwaarden_versie FROM accounts WHERE id = ?', [accountId]))[0];
  if (!acc || acc.status !== 'actief') throw fout(403, 'account');
  if (!magVanaf(acc.geboren, 18, new Date(nu))) throw fout(403, 'te_jong');
  if (!acc.email || !acc.email_ok_op) throw fout(409, 'geen_email');
  const rij = (await rijen(ctx.db, 'SELECT prijs_cent, actief FROM plannen WHERE id = ?', [plan.id]))[0];
  if (!rij || !Number(rij.actief)) throw fout(400, 'plan');

  // dubbele klik: dezelfde betaalpagina
  const kort = (await rijen(ctx.db, `SELECT id, checkout_url FROM betalingen WHERE account_id = ? AND plan = ? AND status = 'open'
    AND provider = ? AND checkout_url IS NOT NULL AND gemaakt_op > ? ORDER BY id DESC LIMIT 1`, [accountId, plan.id, B.naam, new Date(nu - DUBBEL_MS)]))[0];
  if (kort) return { betaling: Number(kort.id), url: kort.checkout_url, plan: plan.id, opnieuw: true };

  const nieuw = await tx(poolVan(ctx), async c => {
    await rijen(c, 'SELECT id FROM accounts WHERE id = ? FOR UPDATE', [accountId]);
    let aboId = null;
    if (plan.soort === 'abonnement') {
      const lopend = await rijen(c, `SELECT a.id, a.status, p.tier FROM abonnementen a JOIN plannen p ON p.id = a.plan
        WHERE a.account_id = ? AND a.status IN ('actief','achterstand','opgezegd') FOR UPDATE`, [accountId]);
      for (const a of lopend) {
        const t = Number(a.tier);
        if (t === plan.tier && a.status === 'opgezegd') throw fout(409, 'opgezegd');
        if (t >= plan.tier) throw fout(409, 'al_abonnement');      // VIP naar High roller mag; terug naar VIP niet zo
      }
      // een eerdere eerste betaling die nooit afkwam, telt niet meer
      await rijen(c, `UPDATE abonnementen SET status = 'gestopt', stop_reden = 'eerste_mislukt' WHERE account_id = ? AND status = 'wacht'
        AND gemaakt_op < ?`, [accountId, new Date(nu - DAG)]);
      const r = await rijen(c, `INSERT INTO abonnementen (account_id, plan, prijs_cent, status, provider, direct_beginnen_op,
        voorwaarden_versie, gemaakt_op) VALUES (?, ?, ?, 'wacht', ?, ?, ?, ?)`,
      [accountId, plan.id, plan.prijs_cent, B.naam, new Date(nu), acc.voorwaarden_versie, new Date(nu)]);
      aboId = Number(r.insertId);
    }
    const r = await rijen(c, `INSERT INTO betalingen (account_id, abonnement_id, plan, soort, provider, bedrag_cent, btw_cent, status, gemaakt_op)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'nieuw', ?)`,
    [accountId, aboId, plan.id, aboId ? 'eerste' : 'los', B.naam, plan.prijs_cent, btw(plan.prijs_cent), new Date(nu)]);
    return { id: Number(r.insertId), aboId };
  });

  let uit;
  try {
    uit = await B.provider.checkout({
      account: accountId, bedrag_cent: plan.prijs_cent, omschrijving: `Onderwereld ${lidNaam(plan.tier)}`,
      eerste: plan.soort === 'abonnement', idem: `ow-bet-${nieuw.id}`, meta: { betaling: nieuw.id, account: accountId },
      terugUrl: `/lidmaatschap/betaald?betaling=${nieuw.id}`
    });
  } catch (e) {
    logVan(ctx).fout('checkout mislukt', { betaling: nieuw.id, status: e.status || null });
    await rijen(ctx.db, "UPDATE betalingen SET status = 'geannuleerd', reden = 'checkout' WHERE id = ? AND status = 'nieuw'", [nieuw.id]);
    if (nieuw.aboId) await rijen(ctx.db, "UPDATE abonnementen SET status = 'gestopt', stop_reden = 'eerste_mislukt' WHERE id = ?", [nieuw.aboId]);
    throw fout(502, 'provider');
  }
  await rijen(ctx.db, "UPDATE betalingen SET pid = ?, checkout_url = ?, status = 'open' WHERE id = ? AND status = 'nieuw'",
    [uit.pid, String(uit.url).slice(0, 500), nieuw.id]);
  if (nieuw.aboId && uit.klant) await rijen(ctx.db, 'UPDATE abonnementen SET klant = ? WHERE id = ?', [String(uit.klant).slice(0, 64), nieuw.aboId]);
  return { betaling: nieuw.id, url: uit.url, plan: plan.id };
}

// ---------------------------------------------------------------------------------------------- bewijsnummer
// OW-2027-000123, zonder gaten: de teller loopt in dezelfde transactie als de betaling.
async function bewijsNr(c, nu) {
  const jaar = new Date(nu).getUTCFullYear();
  const naam = `bewijs-${jaar}`;
  await rijen(c, 'INSERT INTO teller (naam, waarde) VALUES (?, 1) ON DUPLICATE KEY UPDATE waarde = waarde + 1', [naam]);
  const n = Number((await rijen(c, 'SELECT waarde FROM teller WHERE naam = ?', [naam]))[0].waarde);
  return `OW-${jaar}-${String(n).padStart(6, '0')}`;
}

// ---------------------------------------------------------------------------------------------- verwerken
/*
 * Eén betaling bijwerken naar wat de provider zegt. Aangeroepen door de webhook (met alleen het kenmerk) en het vangnet.
 * Geeft {onbekend: true} voor een kenmerk dat wij niet kennen, anders {status, nieuw (true als er iets veranderde)}.
 */
async function verwerk(ctx, pid, { nu = klokVan(ctx) } = {}) {
  const B = betaalVan(ctx);
  if (!B.aan) return { uit: true };
  const kop = (await rijen(ctx.db, 'SELECT id, account_id FROM betalingen WHERE provider = ? AND pid = ?', [B.naam, String(pid).slice(0, 64)]))[0];
  if (!kop) return { onbekend: true };
  const p = await B.provider.haal(pid);
  const na = [];
  na.ctx = ctx;
  const uit = await tx(poolVan(ctx), async c => {
    if (kop.account_id) await rijen(c, 'SELECT id FROM accounts WHERE id = ? FOR UPDATE', [kop.account_id]);
    const b = (await rijen(c, 'SELECT * FROM betalingen WHERE id = ? FOR UPDATE', [kop.id]))[0];
    // eigenaar, bedrag en valuta vergelijken met onze eigen regel
    const metaId = p.meta && p.meta.betaling != null ? Number(p.meta.betaling) : null;
    if (p.pid !== b.pid || p.bedrag_cent !== Number(b.bedrag_cent) || p.valuta !== b.valuta || (metaId != null && metaId !== Number(b.id))) {
      await signalen.schrijf(c, { accountId: b.account_id, soort: 'betaling_terug', detail: 'betaling wijkt af van de provider',
        getallen: { betaling: Number(b.id), bedrag: Number(b.bedrag_cent), provider: p.bedrag_cent }, nu });
      return { status: b.status, afwijking: true, nieuw: false };
    }
    if (b.status === 'betaald') {
      if (p.teruggeboekt && !b.teruggeboekt_op) { await terugboeking(c, b, nu); return { status: 'betaald', teruggeboekt: true, nieuw: true }; }
      return { status: 'betaald', nieuw: false };
    }
    if (EIND.includes(b.status)) return { status: b.status, nieuw: false };
    if (p.status === 'open') {
      if (b.status === 'nieuw') await rijen(c, "UPDATE betalingen SET status = 'open' WHERE id = ?", [b.id]);
      return { status: 'open', nieuw: b.status === 'nieuw' };
    }
    if (p.status === 'betaald') return betaald(c, b, p, nu, na);
    return nietBetaald(c, b, p.status, nu, na);
  });
  for (const f of na) await f();
  return uit;
}

async function betaald(c, b, p, nu, na) {
  const plan = PLANNEN[b.plan];
  const accountId = b.account_id == null ? null : Number(b.account_id);
  const abo = b.abonnement_id ? (await rijen(c, 'SELECT * FROM abonnementen WHERE id = ? FOR UPDATE', [b.abonnement_id]))[0] : null;
  const methode = p.methode ? String(p.methode).slice(0, 20) : null;

  // Een verlenging die binnenkwam na opzeggen of stoppen: geen periode, alles terug (08 §9 "dan automatisch terug").
  if (b.soort === 'verlenging' && (!abo || !['actief', 'achterstand'].includes(abo.status) || b.reden === 'opgezegd')) {
    await rijen(c, "UPDATE betalingen SET status = 'betaald', betaald_op = ?, methode = ?, terug_cent = bedrag_cent, reden = 'opgezegd' WHERE id = ?",
      [new Date(nu), methode, b.id]);
    na.push(() => terugbetalen(na.ctx, b, Number(b.bedrag_cent), 'opgezegd'));
    return { status: 'betaald', nieuw: true, terug: Number(b.bedrag_cent) };
  }
  if (!accountId || !plan) {
    await rijen(c, "UPDATE betalingen SET status = 'betaald', betaald_op = ?, methode = ? WHERE id = ?", [new Date(nu), methode, b.id]);
    return { status: 'betaald', nieuw: true, geenAccount: true };
  }

  // D55: bij High roller worden de lopende betaalde VIP-dagen omgerekend (× 5,99 / 7,99, naar beneden afgerond)
  let omgerekend = 0, omgerekendTot = null;
  if (plan.tier === 2) {
    const vip = await rijen(c, `SELECT id, van, tot, betaling_id FROM lid_periode WHERE account_id = ? AND tier = 1
      AND bron IN ('los','abonnement') AND tot > ? AND ingetrokken_op IS NULL`, [accountId, new Date(nu)]);
    let rest = 0;
    for (const v of vip) {
      rest += ms(v.tot) - Math.max(ms(v.van), nu);
      omgerekendTot = Math.max(omgerekendTot || 0, ms(v.tot));
      await lid.intrekken(c, { periodeId: Number(v.id), accountId, nu });
      if (v.betaling_id) await rijen(c, 'UPDATE betalingen SET omgezet_in = ? WHERE id = ?', [b.id, v.betaling_id]);
    }
    omgerekend = omrekenen(rest);
    // een VIP die per maand doorliep, stopt: anders schrijven we straks VIP af naast High roller
    const oud = await rijen(c, `SELECT a.id, a.klant, a.mandaat FROM abonnementen a JOIN plannen pl ON pl.id = a.plan
      WHERE a.account_id = ? AND pl.tier = 1 AND a.status IN ('wacht','actief','achterstand','opgezegd') FOR UPDATE`, [accountId]);
    for (const a of oud) {
      await rijen(c, "UPDATE abonnementen SET status = 'gestopt', stop_reden = 'upgrade', incasso_op = NULL WHERE id = ?", [a.id]);
      if (a.mandaat && a.mandaat !== p.mandaat) na.push(() => trekMandaatIn(na.ctx, a.klant, a.mandaat));
    }
  }

  // de periode: een verlenging sluit aan op het einde van de vorige; anders stapelen (lib/lid.js beginVoor)
  const begin = b.soort === 'verlenging' && abo && abo.periode_eind ? ms(abo.periode_eind) : await lid.beginVoor(c, accountId, plan.tier, nu);
  const tot = plusMaanden(begin, plan.maanden) + omgerekend * DAG;
  const per = await lid.toekennen(c, { accountId, tier: plan.tier, van: begin, tot, bron: abo ? 'abonnement' : 'los', bronId: Number(b.id),
    reden: omgerekend ? `${plan.id}, ${omgerekend} dagen van VIP (D55)` : plan.id, nu });
  const bewijs = await bewijsNr(c, nu);
  await rijen(c, `UPDATE betalingen SET status = 'betaald', betaald_op = ?, methode = ?, periode_van = ?, periode_tot = ?, bewijs_nr = ?,
    omgerekend_dagen = ?, omgerekend_tot = ? WHERE id = ?`,
  [new Date(nu), methode, new Date(per.van), new Date(per.tot), bewijs, omgerekend || null, omgerekendTot ? new Date(omgerekendTot) : null, b.id]);
  if (abo) {
    await rijen(c, `UPDATE abonnementen SET status = 'actief', periode_eind = ?, incasso_op = ?, pogingen = 0,
      klant = COALESCE(?, klant), mandaat = COALESCE(?, mandaat) WHERE id = ?`,
    [new Date(per.tot), new Date(per.tot - INCASSO_VOORAF), p.klant ? String(p.klant).slice(0, 64) : null,
      p.mandaat ? String(p.mandaat).slice(0, 64) : null, abo.id]);
  }
  if (b.soort !== 'verlenging') {
    const verlengen = plan.verlengen;
    const w = {
      lidnaam: lidNaam(plan.tier), datum: datumTekst(nu), tijd: tijdTekst(nu),
      soort_betaling: { maand: 'elke maand, tot je opzegt', los: 'één maand', jaar: 'een jaar' }[verlengen],
      bedrag: euro(Number(b.bedrag_cent)), btw: euro(Number(b.btw_cent)), bewijsnummer: bewijs, verlengen,
      einddatum: datumTekst(per.tot), volgende_datum: datumTekst(per.tot - INCASSO_VOORAF), prijs: euro(plan.prijs_cent),
      datum_herroepen: datumTekst(nu + BEDENKTIJD_DAGEN * DAG)
    };
    na.push(() => mail(na.ctx, accountId, 'bewijs', w));
  }
  return { status: 'betaald', nieuw: true, periode: per, bewijs, omgerekend };
}

async function nietBetaald(c, b, status, nu, na) {
  await rijen(c, 'UPDATE betalingen SET status = ? WHERE id = ?', [status, b.id]);
  if (!b.abonnement_id) return { status, nieuw: true };
  const abo = (await rijen(c, 'SELECT * FROM abonnementen WHERE id = ? FOR UPDATE', [b.abonnement_id]))[0];
  if (b.soort === 'eerste') {
    if (abo.status === 'wacht') await rijen(c, "UPDATE abonnementen SET status = 'gestopt', stop_reden = 'eerste_mislukt' WHERE id = ?", [abo.id]);
  } else if (b.soort === 'verlenging' && ['actief', 'achterstand'].includes(abo.status)) {
    const pogingen = Number(abo.pogingen) + 1;
    if (pogingen < 2) {
      await rijen(c, "UPDATE abonnementen SET status = 'achterstand', pogingen = ?, incasso_op = ? WHERE id = ?", [pogingen, new Date(nu + NIEUWE_POGING), abo.id]);
    } else {
      await rijen(c, "UPDATE abonnementen SET status = 'gestopt', stop_reden = 'mislukt', pogingen = ?, incasso_op = NULL WHERE id = ?", [pogingen, abo.id]);
    }
    const prijs = euro(Number(b.bedrag_cent));
    na.push(() => mail(na.ctx, Number(b.account_id), 'mislukt', { prijs, link: `${(na.ctx.mail && na.ctx.mail.site) || ''}/lidmaatschap` }));
  }
  return { status, nieuw: true };
}

// Terugboeking door de bank: de periode stopt nu, een abonnement stopt, beheer krijgt een signaal.
async function terugboeking(c, b, nu) {
  await rijen(c, 'UPDATE betalingen SET teruggeboekt_op = ? WHERE id = ?', [new Date(nu), b.id]);
  const p = (await rijen(c, 'SELECT id, tot, ingetrokken_op FROM lid_periode WHERE betaling_id = ?', [b.id]))[0];
  if (p && !p.ingetrokken_op && ms(p.tot) > nu) await lid.intrekken(c, { periodeId: Number(p.id), nu });
  if (b.abonnement_id) await rijen(c, "UPDATE abonnementen SET status = 'gestopt', stop_reden = 'teruggeboekt', incasso_op = NULL WHERE id = ? AND status <> 'gestopt'", [b.abonnement_id]);
  await signalen.schrijf(c, { accountId: b.account_id, soort: 'betaling_terug', detail: 'terugboeking door de bank',
    getallen: { betaling: Number(b.id), bedrag: Number(b.bedrag_cent) }, nu });
}

// Geld terug via de provider. Lukt dat niet (of is er geen provider voor deze betaling), dan een melding voor beheer.
async function terugbetalen(ctx, b, bedrag, waarom) {
  if (!(bedrag > 0)) return { ok: true, niets: true };
  const B = betaalVan(ctx);
  if (B.aan && B.naam === b.provider && b.pid) {
    try {
      await B.provider.terug(b.pid, bedrag, { idem: `ow-terug-${b.id}-${waarom}` });
      return { ok: true };
    } catch (e) {
      logVan(ctx).fout('terugbetalen mislukt', { betaling: Number(b.id), status: e.status || null });
    }
  }
  await rijen(ctx.db, "INSERT INTO meldingen (account_id, soort, tekst, t) VALUES (?, 'betaling', ?, ?)",
    [b.account_id, `Terugbetalen (${waarom}) van ${euro(bedrag)} voor betaling ${b.id} niet vanzelf gelukt; handmatig doen.`, new Date(klokVan(ctx))]);
  return { ok: false, melding: true };
}

async function trekMandaatIn(ctx, klant, mandaat) {
  const B = betaalVan(ctx);
  if (!B.aan || !klant || !mandaat) return;
  try { await B.provider.trekIn(klant, mandaat); } catch (e) { logVan(ctx).fout('machtiging intrekken mislukt', { status: e.status || null }); }
}

// ---------------------------------------------------------------------------------------------- opzeggen
// Twee klikken (08 §9): het lidmaatschap loopt tot periode_eind; daarna wordt er niets meer afgeschreven.
async function opzeggen(ctx, { accountId, nu = klokVan(ctx) }) {
  const na = [];
  na.ctx = ctx;
  const uit = await tx(poolVan(ctx), async c => {
    await rijen(c, 'SELECT id FROM accounts WHERE id = ? FOR UPDATE', [accountId]);
    const abo = (await rijen(c, `SELECT a.*, p.tier FROM abonnementen a JOIN plannen p ON p.id = a.plan
      WHERE a.account_id = ? AND a.status IN ('actief','achterstand') ORDER BY a.id DESC LIMIT 1 FOR UPDATE`, [accountId]))[0];
    if (!abo) throw fout(409, 'niets_op_te_zeggen');
    let eind = ms(abo.periode_eind);
    let terug = 0;
    // liep er al een afschrijving voor de volgende periode?
    const liep = await rijen(c, `SELECT * FROM betalingen WHERE abonnement_id = ? AND soort = 'verlenging'
      AND (status IN ('nieuw','open') OR (status = 'betaald' AND periode_van > ? AND terug_cent = 0 AND herroepen_op IS NULL)) FOR UPDATE`, [abo.id, new Date(nu)]);
    for (const b of liep) {
      if (b.status === 'betaald') {
        const p = (await rijen(c, 'SELECT id FROM lid_periode WHERE betaling_id = ? AND ingetrokken_op IS NULL', [b.id]))[0];
        if (p) await lid.intrekken(c, { periodeId: Number(p.id), accountId, nu });
        eind = Math.min(eind, ms(b.periode_van));
        await rijen(c, "UPDATE betalingen SET terug_cent = bedrag_cent, reden = 'opgezegd' WHERE id = ?", [b.id]);
        na.push(() => terugbetalen(ctx, b, Number(b.bedrag_cent), 'opgezegd'));
      } else {
        await rijen(c, "UPDATE betalingen SET reden = 'opgezegd' WHERE id = ?", [b.id]);
      }
      terug += Number(b.bedrag_cent);
    }
    await rijen(c, "UPDATE abonnementen SET status = 'opgezegd', opgezegd_op = ?, incasso_op = NULL, periode_eind = ? WHERE id = ?",
      [new Date(nu), new Date(eind), abo.id]);
    return { einddatum: eind, tier: lid.NAAM[Number(abo.tier)], terugbetaling: terug, prijs: Number(abo.prijs_cent) };
  });
  for (const f of na) await f();
  await mail(ctx, accountId, 'opzegging', {
    datum: datumTekst(nu), tijd: tijdTekst(nu), lidnaam: lidNaam(uit.tier), einddatum: datumTekst(uit.einddatum),
    link: `${(ctx.mail && ctx.mail.site) || ''}/account`, terugbetaling: uit.terugbetaling > 0, prijs: euro(uit.prijs)
  });
  return uit;
}

// Opzeggen terugdraaien, tot de einddatum met één klik.
async function doorgaan(ctx, { accountId, nu = klokVan(ctx) }) {
  return tx(poolVan(ctx), async c => {
    await rijen(c, 'SELECT id FROM accounts WHERE id = ? FOR UPDATE', [accountId]);
    const abo = (await rijen(c, `SELECT a.*, p.tier FROM abonnementen a JOIN plannen p ON p.id = a.plan
      WHERE a.account_id = ? AND a.status = 'opgezegd' AND a.periode_eind > ? ORDER BY a.id DESC LIMIT 1 FOR UPDATE`, [accountId, new Date(nu)]))[0];
    if (!abo) throw fout(409, 'niet_opgezegd');
    const eind = ms(abo.periode_eind);
    await rijen(c, "UPDATE abonnementen SET status = 'actief', opgezegd_op = NULL, incasso_op = ? WHERE id = ?",
      [new Date(Math.max(nu, eind - INCASSO_VOORAF)), abo.id]);
    return { einddatum: eind, tier: lid.NAAM[Number(abo.tier)] };
  });
}

// ---------------------------------------------------------------------------------------------- verlengen
// Incasso's die aan de beurt zijn (incasso_op <= nu). Eén betaling per abonnement tegelijk.
async function verleng(ctx, { nu = klokVan(ctx), max = 100 } = {}) {
  const B = betaalVan(ctx);
  if (!B.aan) return { gestart: 0 };
  const lijst = await rijen(ctx.db, `SELECT id FROM abonnementen WHERE provider = ? AND status IN ('actief','achterstand')
    AND incasso_op IS NOT NULL AND incasso_op <= ? ORDER BY incasso_op LIMIT ?`, [B.naam, new Date(nu), max]);
  let gestart = 0;
  for (const { id } of lijst) {
    const nieuw = await tx(poolVan(ctx), async c => {
      const a = (await rijen(c, 'SELECT * FROM abonnementen WHERE id = ? FOR UPDATE', [id]))[0];
      if (!a || !['actief', 'achterstand'].includes(a.status) || !a.incasso_op || ms(a.incasso_op) > nu) return null;
      const open = await rijen(c, "SELECT id FROM betalingen WHERE abonnement_id = ? AND soort = 'verlenging' AND status IN ('nieuw','open')", [id]);
      if (open.length) return null;
      if (!a.klant || !a.mandaat) {
        await rijen(c, "UPDATE abonnementen SET status = 'gestopt', stop_reden = 'mislukt', incasso_op = NULL WHERE id = ?", [id]);
        return null;
      }
      const r = await rijen(c, `INSERT INTO betalingen (account_id, abonnement_id, plan, soort, provider, bedrag_cent, btw_cent, status, gemaakt_op)
        VALUES (?, ?, ?, 'verlenging', ?, ?, ?, 'nieuw', ?)`, [a.account_id, id, a.plan, B.naam, a.prijs_cent, btw(Number(a.prijs_cent)), new Date(nu)]);
      await rijen(c, 'UPDATE abonnementen SET incasso_op = NULL WHERE id = ?', [id]);
      return { betaling: Number(r.insertId), a };
    });
    if (!nieuw) continue;
    const { a } = nieuw;
    try {
      const r = await B.provider.incasso({ mandaat: a.mandaat, klant: a.klant, bedrag_cent: Number(a.prijs_cent),
        omschrijving: `Onderwereld ${lidNaam(PLANNEN[a.plan] ? PLANNEN[a.plan].tier : 1)}`, idem: `ow-bet-${nieuw.betaling}`,
        meta: { betaling: nieuw.betaling, account: a.account_id } });
      await rijen(ctx.db, "UPDATE betalingen SET pid = ?, status = 'open' WHERE id = ? AND status = 'nieuw'", [r.pid, nieuw.betaling]);
      gestart++;
      await verwerk(ctx, r.pid, { nu });
    } catch (e) {
      logVan(ctx).fout('incasso starten mislukt', { abonnement: Number(id), status: e.status || null });
      const na = [];
      na.ctx = ctx;
      await tx(poolVan(ctx), async c => {
        const b = (await rijen(c, 'SELECT * FROM betalingen WHERE id = ? FOR UPDATE', [nieuw.betaling]))[0];
        if (b.status === 'nieuw') await nietBetaald(c, b, 'mislukt', nu, na);
      });
      for (const f of na) await f();
    }
  }
  return { gestart };
}

// ---------------------------------------------------------------------------------------------- lezen
async function status(ctx, accountId, betalingId, nu = klokVan(ctx)) {
  const b = (await rijen(ctx.db, 'SELECT id, plan, status, periode_tot, bewijs_nr FROM betalingen WHERE id = ? AND account_id = ?', [betalingId, accountId]))[0];
  if (!b) throw fout(404, 'geen_betaling');
  const st = await lid.stand(ctx.db, accountId, nu);
  return { betaling: Number(b.id), plan: b.plan, status: b.status, bewijs: b.bewijs_nr || null, tier: st.tier, tot: st.tot };
}

async function overzicht(ctx, accountId, nu = klokVan(ctx)) {
  const B = betaalVan(ctx);
  const plannen = Object.values(PLANNEN).map(p => ({ id: p.id, tier: p.tierNaam, soort: p.soort, maanden: p.maanden, prijs_cent: p.prijs_cent }));
  if (!B.aan) return { aan: false, fase: 'uit', tekst: TEKST.uit, plannen, kan: { ok: false, code: 'betalen_uit', tekst: TEKST.uit } };
  const a = (await rijen(ctx.db, 'SELECT geboren, email, email_ok_op FROM accounts WHERE id = ?', [accountId]))[0] || {};
  let kan = { ok: true };
  if (!magVanaf(a.geboren, 18, new Date(nu))) kan = { ok: false, code: 'te_jong', tekst: TEKST.te_jong };
  else if (!a.email || !a.email_ok_op) kan = { ok: false, code: 'geen_email', tekst: TEKST.geen_email };
  const abo = (await rijen(ctx.db, `SELECT a.id, a.plan, a.status, a.periode_eind FROM abonnementen a WHERE a.account_id = ?
    AND a.status IN ('actief','achterstand','opgezegd') ORDER BY a.id DESC LIMIT 1`, [accountId]))[0];
  const H = require('./herroep');
  return {
    aan: true, fase: B.fase, plannen, kan,
    abonnement: abo ? { plan: abo.plan, status: abo.status, einddatum: ms(abo.periode_eind) } : null,
    herroepbaar: await H.lijst(ctx, accountId, nu),
    lid: await lid.stand(ctx.db, accountId, nu)
  };
}

module.exports = {
  koop, verwerk, opzeggen, doorgaan, verleng, status, overzicht, terugbetalen, trekMandaatIn, mail, bewijsNr,
  datumTekst, tijdTekst, euro, lidNaam, TEKST, INCASSO_VOORAF
};
