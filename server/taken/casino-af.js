'use strict';
// Taak casino-af (M4-02, ontwerp 07 §4.5): elke minuut.
//   Hoogvlieger: een vlucht die volgens de klok voorbij is, wordt afgesloten (automatisch op het doel, of geknald;
//                bij een knal pas op t_knal + W + 5 s).
//   Blackjack, videopoker, Hold'em, Mijnenveld: 24 uur open → de bank rondt af met de beste keuze (lib/casino.js).
//   Slots, kraslot, rad: 24 uur niet bekeken → als bekeken gemarkeerd.
// Elke ronde in een eigen transactie met het tegoed van die speler vergrendeld (lib/casino.js afsluiten).

const { vanCtx } = require('../routes/casino');

async function doe(ctx, nu) {
  return vanCtx(ctx).afsluiten(nu);
}

module.exports = { naam: 'casino-af', elkeMs: 60 * 1000, doe };
