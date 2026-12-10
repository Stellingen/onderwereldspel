'use strict';
// Taak markt-tik (M2-01, ontwerp 01 §9.4, 02 §6.4, FEITEN §1): elke MARKT_TIK_S seconden laat hij de markt bijlopen tot
// de klok van de server (server/lib/markt.js tik). Gemiste tikken na stilstand worden ingehaald (hooguit 7 dagen) zonder
// dat er tussendoor gehandeld kon worden. De planner neemt het slot van de taak; tik() neemt daarbinnen GET_LOCK('ow_markt').
// De uitkomst in server_kv (taak:markt-tik) is klein en zonder geheime staat: aantal stappen, berichten, dividenden.

const MARKT_TIK_S = 60;      // FEITEN §1, besluit B

module.exports = {
  naam: 'markt-tik',
  elkeMs: MARKT_TIK_S * 1000,
  MARKT_TIK_S,
  doe(ctx, nu) {
    return require('../lib/markt').tik(ctx.db, nu, { log: ctx.log, toeval: ctx.marktToeval });
  }
};
