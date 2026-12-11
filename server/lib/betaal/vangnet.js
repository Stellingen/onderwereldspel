'use strict';
// Vangnet van betalen (M5-06, ontwerp 02 §6.6): een taak {naam, elkeMs, doe} voor de planner (server/taken/planner.js).
// Elk kwartier:
//   1. open betalingen tussen 10 minuten en 30 dagen oud opnieuw bij de provider navragen (een gemiste webhook);
//   2. webhooks die binnenkwamen maar niet verwerkt raakten (een fout of een herstart), opnieuw;
//   3. betalingen zonder kenmerk (checkout nooit gelukt) na een uur op geannuleerd;
//   4. incasso's die aan de beurt zijn starten (verlengen per maand);
//   5. opgezegde lidmaatschappen voorbij hun einddatum op gestopt.
// De status komt altijd van de provider (kern.verwerk → haal). Met OW_BETAAL=uit doet de taak niets.

const { rijen } = require('../boek');
const { van: betaalVan } = require('./index');
const K = require('./kern');

const ELKE_MS = 15 * 60e3;
const MIN_OUD = 10 * 60e3;
const MAX_OUD = 30 * 864e5;
const STUK = 200;

async function doe(ctx, nu) {
  const B = betaalVan(ctx);
  if (!B.aan) return { uit: true };
  const log = ctx.log || { fout() {} };
  const uit = { nagevraagd: 0, bijgewerkt: 0, webhooks: 0, geannuleerd: 0, incasso: 0, gestopt: 0, fouten: 0 };

  const open = await rijen(ctx.db, `SELECT pid FROM betalingen WHERE provider = ? AND status IN ('nieuw','open') AND pid IS NOT NULL
    AND gemaakt_op <= ? AND gemaakt_op >= ? ORDER BY gemaakt_op LIMIT ?`, [B.naam, new Date(nu - MIN_OUD), new Date(nu - MAX_OUD), STUK]);
  for (const { pid } of open) {
    uit.nagevraagd++;
    try { if ((await K.verwerk(ctx, pid, { nu })).nieuw) uit.bijgewerkt++; } catch (e) {
      uit.fouten++;
      log.fout('vangnet: betaling navragen mislukt', { status: e.status || null });
    }
  }

  const hooks = await rijen(ctx.db, `SELECT id, extern_id FROM webhook_events WHERE provider = ? AND verwerkt_op IS NULL AND laatst_op <= ?
    ORDER BY laatst_op LIMIT ?`, [B.naam, new Date(nu - 5 * 60e3), STUK]);
  for (const h of hooks) {
    try {
      await K.verwerk(ctx, h.extern_id, { nu });
      await rijen(ctx.db, 'UPDATE webhook_events SET verwerkt_op = ?, fout = NULL WHERE id = ?', [new Date(nu), h.id]);
      uit.webhooks++;
    } catch (e) { uit.fouten++; }
  }

  const r = await rijen(ctx.db, `UPDATE betalingen SET status = 'geannuleerd', reden = 'checkout' WHERE status = 'nieuw' AND pid IS NULL
    AND gemaakt_op < ?`, [new Date(nu - 60 * 60e3)]);
  uit.geannuleerd = Number(r.affectedRows || 0);

  uit.incasso = (await K.verleng(ctx, { nu })).gestart;

  const s = await rijen(ctx.db, `UPDATE abonnementen SET status = 'gestopt', stop_reden = 'opgezegd' WHERE status = 'opgezegd'
    AND periode_eind <= ?`, [new Date(nu)]);
  uit.gestopt = Number(s.affectedRows || 0);
  return uit;
}

module.exports = { naam: 'betaal', elkeMs: ELKE_MS, doe };
