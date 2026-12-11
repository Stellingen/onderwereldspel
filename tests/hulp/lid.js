'use strict';
// Lidmaatschap voor testaccounts (integratie M2-12). De server leest het lidmaatschap alleen nog uit lid_periode
// (server/lib/lid.js); een test die alleen accounts.tier zet, speelt dus als Gratis. geefLid zet een periode die elke
// nep-klok van de tests dekt (2020 tot 2040) en werkt accounts.tier en tier_tot bij, zoals beheer dat doet.
//   await geefLid(db, accountId, tier)      db = maakDb(...) of een mysql2-pool; tier = 1|2|'vip'|'hr' (0 of 'gratis': niets)

const lid = require('../../server/lib/lid');

const VAN = Date.UTC(2020, 0, 1), TOT = Date.UTC(2040, 0, 1);

async function geefLid(db, accountId, tier) {
  if (!tier || tier === 'gratis' || tier === 0) return null;
  return lid.toekennen(db, { accountId: Number(accountId), tier, van: VAN, tot: TOT, bron: 'beheer', reden: 'test', nu: VAN + 1 });
}

module.exports = { geefLid };
