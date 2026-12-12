'use strict';
// Taak tickets-af (M1-07, ontwerp 02 §6.2): elke minuut. Een klusticket dat 15 minuten open staat (tabblad dicht,
// verbinding weg) wordt afgerond alsof er slordig gespeeld is: s = 0,2, met dobbelsteen, buit, hitte en gevolg zoals bij
// een gewoon einde. Elk ticket in een eigen opdracht (tegoed van die speler vergrendeld, herkomst 'server'), zodat een
// fout bij één speler de rest niet tegenhoudt. Een ticket dat intussen door de speler zelf is afgerond, blijft zoals het is.
// Soorten 'klus' (routes/klus.js), 'huurmoord' (routes/huurmoord.js), 'ontsnap' (bajesspellen, routes/justitie.js) en
// 'training' (oefenen, routes/training.js), 'vlucht' (vluchten na een klus, routes/klus.js), elk met zijn eigen rondWeg; een nieuwe soort komt hier bij met zijn afronding.
// Carjacken (routes/autos.js) heeft een eigen tabel: oudOpen() vindt de pogingen, rondWeg() rondt ze af.

const opdracht = require('../lib/opdracht');
const { G: GRENS } = require('../../gedeeld/grenzen');
const klus = require('../routes/klus');
const huurmoord = require('../routes/huurmoord');
const justitie = require('../routes/justitie');
const training = require('../routes/training');
const autos = require('../routes/autos');

const AFRONDEN = { klus: klus.rondWeg, huurmoord: huurmoord.rondWeg, ontsnap: justitie.rondWeg, training: training.rondWeg,
  vlucht: klus.vluchtRondWeg };
const SOORTEN = Object.keys(AFRONDEN);

const STUK = 200;

async function doe(ctx, nu) {
  const grens = new Date(nu - GRENS.KLUS_OPEN_MAX_MS);
  const rijen = await ctx.db.q(`SELECT id, account_id, soort FROM klus_ticket WHERE status = 'open' AND soort IN (${SOORTEN.map(() => '?').join(', ')})
    AND start_op <= ? ORDER BY start_op LIMIT ?`, [...SOORTEN, grens, STUK]);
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
  // carjacken houdt zijn pogingen in auto_poging (routes/autos.js): zelfde regel, eigen tabel
  const pogingen = typeof autos.oudOpen === 'function' ? await autos.oudOpen(ctx.db, nu, STUK) : [];
  for (const r of pogingen) {
    try {
      const uit = await opdracht.voer(ctx.db, { accountId: Number(r.account_id), sleutel: null, herkomst: 'server', route: 'taak/tickets-af', nu },
        o => autos.rondWeg(o, r.id, worp));
      if (uit.antwoord) afgerond++;
    } catch (e) {
      fouten++;
      if (ctx.log) ctx.log.fout('autopoging afronden mislukt', { poging: r.id, fout: e });
    }
  }
  return { gevonden: rijen.length + pogingen.length, afgerond, fouten };
}

module.exports = { naam: 'tickets-af', elkeMs: 60 * 1000, doe, AFRONDEN };
