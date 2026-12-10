'use strict';
// Taak training-af (M1-26, ontwerp 01 §4.3, 02 §6.2): elke 30 seconden. Een training die op de klok van de server klaar
// is, telt meteen mee: het niveau gaat in `vaardigheid` (dat leest de klus voor zijn kans), de XP wordt geboekt en de
// volgende in de wachtrij van die plek start op het moment dat de vorige klaar was. Zo hoeft de speler de pagina Trainen
// niet te openen voordat een klus met het nieuwe niveau rekent; binnen een minuut na klaar_op is het verwerkt.
//
// Het afronden zelf is dezelfde functie die GET /api/training gebruikt (routes/training.js bijwerken): elke speler in een
// eigen opdracht (tegoed van die speler vergrendeld, herkomst 'server', geen sleutel), zodat een fout bij één speler de
// rest niet tegenhoudt. Wat de speler intussen zelf afrondde, staat niet meer in `training` en wordt niet nog eens geteld.

const opdracht = require('../lib/opdracht');
const training = require('../routes/training');

const STUK = 200;              // spelers per ronde; de rest komt de volgende ronde

async function doe(ctx, nu) {
  const rijen = await ctx.db.q(`SELECT account_id, MIN(klaar_op) AS eerst FROM training
    WHERE klaar_op IS NOT NULL AND klaar_op <= ? GROUP BY account_id ORDER BY eerst LIMIT ?`, [new Date(nu), STUK]);
  let spelers = 0, niveaus = 0, fouten = 0;
  for (const r of rijen) {
    try {
      const uit = await opdracht.voer(ctx.db, { accountId: Number(r.account_id), sleutel: null, herkomst: 'server', route: 'taak/training-af', nu },
        o => training.bijwerken(o));
      spelers++;
      niveaus += Array.isArray(uit.antwoord) ? uit.antwoord.length : 0;
    } catch (e) {
      fouten++;
      if (ctx.log) ctx.log.fout('training afronden mislukt', { account: Number(r.account_id), fout: e });
    }
  }
  return { gevonden: rijen.length, spelers, niveaus, fouten };
}

module.exports = { naam: 'training-af', elkeMs: 30 * 1000, doe };
