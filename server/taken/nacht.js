'use strict';
// Nachttaak (M2-04, ontwerp 01 §9.9 en §9.10): één keer per speler per speldag (wissel 05:00 Amsterdam).
//
// Draait elke 5 minuten en neemt de spelers die voor de huidige speldag nog geen rij in `nacht_dag` hebben. Per speler,
// in één opdracht (tegoed vergrendeld, herkomst 'server'):
//   1  witwasrondes die klaar zijn uitbetalen (routes/witwas.js afronden); daarna de bank bij (routes/bank.js bijwerken)
//   2  woning: huur voor vandaag van de bank (lukt dat niet: achterstand +1, na 3 dagen uitgezet naar Onder de brug),
//      of bij een koopwoning 0,05% eigenaarslasten
//   3  stalling van auto's: 0,05% van de waarde per dag
//   4  vermogensbelasting over het wit vermogen (lib/belasting.js), nooit meer dan er op de bank staat
//   5  rij in nacht_dag, in dezelfde transactie. Bestaat die rij al, dan doet de taak voor die speler niets: twee keer
//      draaien, of op twee servers tegelijk, boekt nooit dubbel.
// Daarna nog: rondes witwassen die klaar zijn bij spelers die vandaag al aan de beurt waren (wit op de bank, ook als
// de speler niet kijkt).

const opdracht = require('../lib/opdracht');
const belasting = require('../lib/belasting');
const TIJD = require('../../gedeeld/tijd');
const WONINGEN = require('../../gedeeld/data/woningen');
const AUTOS = require('../../gedeeld/data/autos');
const witwas = require('../routes/witwas');
const bank = require('../routes/bank');
const tegoed = require('../lib/tegoed');
const { rijen } = require('../lib/boek');

const STUK = 500;

// Betaal hooguit wat er op de bank staat. Geeft wat betaald is.
async function betaal(o, bedrag, soort, opt) {
  const x = Math.min(Math.max(0, bedrag), o.tegoed.bank);
  if (x > 0) {
    const b = await o.boek('bank', -x, soort, opt);
    o.tegoed.bank = b.saldo;
  }
  return x;
}

async function eenSpeler(o, dag) {
  const id = o.accountId;
  const al = await rijen(o.c, 'SELECT 1 AS er FROM nacht_dag WHERE account_id = ? AND dag = ? FOR UPDATE', [id, dag]);
  if (al.length) return null;
  const detail = { witwas: (await witwas.afronden(o)).length };
  // de bank bij: spaarrente, deposito's, rente en achterstand van leningen, de knokploeg. Ook voor wie de bank niet opent
  // (misbruikronde 12 dec: wie de bank nooit meer opende, hield een schuld buiten bereik).
  o.tegoed = await tegoed.slot(o.c, id, o.nu);
  const bk = await bank.bijwerken(o);
  if (bk.gebeurd.length) detail.bank = bk.gebeurd.map(g => g.wat);
  o.tegoed = await tegoed.slot(o.c, id, o.nu);
  o.tegoed.bank = (await rijen(o.c, 'SELECT bank FROM tegoed WHERE account_id = ?', [id])).map(r => Number(r.bank))[0];
  let lasten = 0;

  // woning
  const w = (await rijen(o.c, "SELECT * FROM bezit WHERE account_id = ? AND soort = 'woning' ORDER BY id LIMIT 1 FOR UPDATE", [id]))[0];
  if (w) {
    const d = belasting.leesJson(w.data) || {};
    const ww = WONINGEN.woning(w.ref);
    if (ww && d.wijze === 'huur' && d.betaaldTot !== dag) {
      if (o.tegoed.bank >= ww.huur) {
        lasten += await betaal(o, ww.huur, 'huur', { ref: 'woning:' + ww.id, detail: { woning: ww.id, dag } });
        d.betaaldTot = dag;
        d.achterstand = 0;
      } else {
        d.achterstand = (d.achterstand || 0) + 1;
      }
      if (d.achterstand >= WONINGEN.WN.UITZETTEN_NA) {
        await rijen(o.c, 'DELETE FROM bezit WHERE id = ?', [w.id]);
        detail.uitgezet = ww.id;
      } else {
        await rijen(o.c, 'UPDATE bezit SET data = ? WHERE id = ?', [JSON.stringify(d), w.id]);
      }
      detail.woning = { id: ww.id, achterstand: d.achterstand };
    } else if (ww && d.wijze === 'koop') {
      lasten += await betaal(o, WONINGEN.lasten(ww), 'onderhoud', { ref: 'woning:' + ww.id, detail: { woning: ww.id, dag } });
    }
  }

  // stalling van auto's
  const ar = await rijen(o.c, "SELECT * FROM bezit WHERE account_id = ? AND soort = 'auto'", [id]);
  if (ar.length) {
    const wv = await belasting.waarden(o.c, ar, o.nu);
    const stalling = wv.reduce((s, x) => s + AUTOS.stalling(x), 0);
    lasten += await betaal(o, stalling, 'onderhoud', { ref: 'stalling', detail: { autos: ar.length, dag } });
  }

  // vermogensbelasting
  const rang = o.tegoed.rang;
  const v = await belasting.vermogen(o.c, id, o.nu, o.tegoed.bank);
  const schuld = belasting.bedrag(v.totaal, rang);
  const betaald = await betaal(o, schuld, 'belasting_vermogen', { ref: 'belasting:' + dag, detail: { vermogen: v.totaal, rang, dag } });

  await rijen(o.c, `INSERT INTO nacht_dag (account_id, dag, rang, vermogen, belasting, betaald, lasten, detail, t)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, [id, dag, rang, v.totaal, schuld, betaald, lasten, JSON.stringify(detail), new Date(o.nu)]);
  return { vermogen: v.totaal, belasting: schuld, betaald, lasten };
}

async function doe(ctx, nu) {
  const dag = TIJD.dag(nu);
  const lijst = await ctx.db.q(`SELECT t.account_id FROM tegoed t LEFT JOIN nacht_dag n ON n.account_id = t.account_id AND n.dag = ?
    WHERE n.account_id IS NULL ORDER BY t.account_id LIMIT ?`, [dag, STUK]);
  let gedaan = 0, belast = 0, fouten = 0;
  for (const r of lijst) {
    try {
      const uit = await opdracht.voer(ctx.db, { accountId: Number(r.account_id), sleutel: null, herkomst: 'server', route: 'taak/nacht', nu },
        o => eenSpeler(o, dag));
      if (uit.antwoord) { gedaan++; belast += uit.antwoord.betaald; }
    } catch (e) {
      fouten++;
      if (ctx.log) ctx.log.fout('nachttaak mislukt', { account: Number(r.account_id), fout: e });
    }
  }
  // witwasrondes die klaar zijn, ook bij wie vandaag al geweest is
  const ww = await ctx.db.q(`SELECT DISTINCT account_id FROM witwas WHERE status = 'loopt' AND uitbetaald_op IS NULL AND klaar_op <= ?
    LIMIT ?`, [new Date(nu), STUK]);
  let rondes = 0;
  for (const r of ww) {
    try {
      const uit = await opdracht.voer(ctx.db, { accountId: Number(r.account_id), sleutel: null, herkomst: 'server', route: 'taak/witwas', nu },
        o => witwas.afronden(o));
      rondes += uit.antwoord.length;
    } catch (e) {
      fouten++;
      if (ctx.log) ctx.log.fout('witwas afronden mislukt', { account: Number(r.account_id), fout: e });
    }
  }
  return { dag, spelers: gedaan, belasting: belast, rondes, fouten };
}

module.exports = { naam: 'nacht', elkeMs: 5 * 60 * 1000, doe, eenSpeler };
