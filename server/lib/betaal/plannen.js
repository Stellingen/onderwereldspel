'use strict';
// Plannen en rekenregels van betalen (M5-06, FEITEN §3.3, D28, D29, D55, ontwerp 02 §6.6 en 08 §9).
//
// Alle bedragen in hele centen. De prijzen komen uit PRIJS in gedeeld/regels/lid.js (één plek); de rijen in de tabel
// `plannen` (migratie 060) zijn er een kopie van voor de sleutels, en de test controleert dat ze gelijk zijn.
//
//   PLANNEN[id] → {id, tier (1|2), tierNaam, soort ('abonnement'|'los'), maanden, prijs_cent, verlengen ('maand'|'los'|'jaar')}
//   plusMaanden(ms, n)        kalendermaanden erbij in UTC (31 januari + 1 = 28 of 29 februari)
//   btw(bedrag)               bedrag − round(bedrag / 1,21)
//   omrekenen(restMs)         D55: resterende VIP-tijd als High roller-dagen, × 5,99 / 7,99, naar beneden afgerond
//   naarRato({bedrag, van, tot, nu})  D29: {gebruikt, dagen, ingehouden, terug}

const LID = require('../../../gedeeld/regels/lid');

const DAG = 864e5;
const P = LID.prijs;
const BEDENKTIJD_DAGEN = +require('../../../gedeeld/site/feiten').feiten().bedenktijd_dagen;   // 14 (FEITEN §3.3), zoals auth.js

const plan = (id, tierNaam, soort, maanden, prijs, verlengen) =>
  Object.freeze({ id, tier: tierNaam === 'vip' ? 1 : 2, tierNaam, soort, maanden, prijs_cent: prijs, verlengen });

// D28: fase 1 los kopen (maand en jaar), en per maand met machtiging (loopt door tot je opzegt).
// Een jaar is tien keer de maandprijs voor twaalf maanden.
const PLANNEN = Object.freeze({
  vip_maand: plan('vip_maand', 'vip', 'abonnement', 1, P.vip.maand, 'maand'),
  hr_maand: plan('hr_maand', 'hr', 'abonnement', 1, P.hr.maand, 'maand'),
  vip_maand_los: plan('vip_maand_los', 'vip', 'los', 1, P.vip.los, 'los'),
  hr_maand_los: plan('hr_maand_los', 'hr', 'los', 1, P.hr.los, 'los'),
  vip_jaar_los: plan('vip_jaar_los', 'vip', 'los', 12, P.vip.jaar, 'jaar'),
  hr_jaar_los: plan('hr_jaar_los', 'hr', 'los', 12, P.hr.jaar, 'jaar')
});

function plusMaanden(ms, n) {
  const d = new Date(ms);
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + n;
  const laatste = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return Date.UTC(y, m, Math.min(d.getUTCDate(), laatste), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), d.getUTCMilliseconds());
}

function btw(bedrag) {
  if (!Number.isInteger(bedrag) || bedrag < 0) throw new Error('bedrag moet een geheel aantal centen zijn');
  return bedrag - Math.round(bedrag / 1.21);
}

// D55: restMs VIP wordt floor(restMs / dag × vip / hr) dagen High roller.
function omrekenen(restMs) {
  if (!(restMs > 0)) return 0;
  return Math.floor((restMs * P.vip.maand) / (P.hr.maand * DAG));
}

/*
 * D29 en 08 §9: gebruikt = max(1, ceil((nu − van) / dag)); terug = bedrag − ceil(bedrag × gebruikt / dagen in de periode).
 * Een periode die nog niet begon (gestapeld achter een andere), is nog geen dag gebruikt.
 */
function naarRato({ bedrag, van, tot, nu }) {
  if (!Number.isInteger(bedrag) || bedrag <= 0) throw new Error('bedrag ontbreekt');
  const dagen = Math.max(1, Math.round((tot - van) / DAG));
  const gebruikt = nu < van ? 0 : Math.min(dagen, Math.max(1, Math.ceil((nu - van) / DAG)));
  const ingehouden = Math.min(bedrag, Math.ceil((bedrag * gebruikt) / dagen));
  return { gebruikt, dagen, ingehouden, terug: bedrag - ingehouden };
}

module.exports = { PLANNEN, DAG, BEDENKTIJD_DAGEN, plusMaanden, btw, omrekenen, naarRato };
