'use strict';
// Taak tickets-af (M1-07, ontwerp 02 §6.2): elke minuut. Een klusticket dat 15 minuten open staat (tabblad dicht,
// verbinding weg) wordt afgerond alsof er slordig gespeeld is: s = 0,2, met dobbelsteen, buit, hitte en gevolg zoals bij
// een gewoon einde. Elk ticket in een eigen opdracht (tegoed van die speler vergrendeld, herkomst 'server'), zodat een
// fout bij één speler de rest niet tegenhoudt. Een ticket dat intussen door de speler zelf is afgerond, blijft zoals het is.
// Soorten 'klus' (routes/klus.js) en 'huurmoord' (routes/huurmoord.js), elk met zijn eigen rondWeg; dealen, ontsnappen en de
// rest komen hier bij met hun eigen afronding.

const opdracht = require('../lib/opdracht');
const { G: GRENS } = require('../../gedeeld/grenzen');
const klus = require('../routes/klus');
const huurmoord = require('../routes/huurmoord');

const AFRONDEN = { klus: klus.rondWeg, huurmoord: huurmoord.rondWeg };

const STUK = 200;

async function doe(ctx, nu) {
  const grens = new Date(nu - GRENS.KLUS_OPEN_MAX_MS);
  const rijen = await ctx.db.q(`SELECT id, account_id, soort FROM klus_ticket WHERE status = 'open' AND soort IN ('klus', 'huurmoord')
    AND start_op <= ? ORDER BY start_op LIMIT ?`, [grens, STUK]);
  const worp = typeof ctx.worp === 'function' ? ctx.worp : klus.veiligeWorp;
  let afgerond = 0, fouten = 0;
  for (const r of rijen) {
    try {
      const uit = await opdracht.voer(ctx.db, { accountId: Number(r.account_id), sleutel: null, herkomst: 'server', route: 'taak/tickets-af', nu },
        o => AFRONDEN[r.soort](o, r.id, worp));
      if (uit.antwoord) afgerond++;
    } catch (e) {
      fouten++;
      if (ctx.log) ctx.log.fout('ticket afronden mislukt', { ticket: r.id, fout: e });
    }
  }
  return { gevonden: rijen.length, afgerond, fouten };
}

module.exports = { naam: 'tickets-af', elkeMs: 60 * 1000, doe };
