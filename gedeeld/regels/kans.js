/*
 * gedeeld/regels/kans.js
 * Kans en uitslag van een klus (ontwerp 01 §6.2, FEITEN §5.1, D57 en D58).
 *
 *   kansVoor = basis + 4×min(4, rang − rangKlus) + 2×sterren + training(0..10) + uitrusting(0..8)
 *            + kleding(−4..+4) + familie(0..3) + achtergrond(0..4) + pech(0 of 6) − hitte/5 − (hp<30 ? 10 : 0)
 *                                                                                  → begrensd 5..90
 *   kans     = kansVoor + 30×(s − 0,5)       overslaan: kansVoor − 6               → begrensd 5..95
 *   buit     = rnd(lo, hi) × (0,85 + 0,4×s)  overslaan: × 0,80
 *            × (1 + min(STAP_MAX, bonusKlus)) × (1 + min(BONUS_MAX, 0,04×sterren + kleding.buit ≤ 0,12 + familie ≤ 0,05 + achtergrond))
 *            × (1 + 0,005 × peetvadersterren ≤ 0,05)            totale vermenigvuldiger hooguit ×2,0
 *            De bonussen van de speler tellen op onder één plafond BONUS_MAX = 0,10; de stapbonus van 01 §3 staat op
 *            STAP_MAX = 0 (M2-25, besluit groepseigenaar 12 dec: zonder bonussen 1,00 × W, met alles goed gekozen 1,10).
 *   opgepakt = soortkans × (1,3 − 0,6×s)      overslaan: s telt als 0,3  (alleen bij mislukken)
 *   hitte    = hitteKlus × (1,5 − s) (s ≥ 0,9: × 0,5)  overslaan × 1,2; mislukt × 3; kleding.heat hooguit −15%
 *            Op rang 0 en 1 is er geen cel (01 §6.1): de hitte komt daar niet boven HITTE_ZONDER_CEL (net onder ★).
 *   xp       = xpKlus × (0,9 + 0,2×s); mislukt × 0,25; overslaan × 0,9; Uitgerust × 1,5; kleding.xp hooguit +10%
 *
 * Zachte start: de eerste 5 klussen hebben minstens 90% kans; tot en met klus 10 geen boete en geen cel.
 * Pechbuffer: +6 na 2 mislukte klussen op rij. Overslaan kan altijd (D57).
 *
 * Alles hier is zonder toeval: wie de dobbelsteen gooit (de server), geeft zijn getal `u` in [0, 1) mee.
 * Draait in Node (CommonJS) en in de browser (OW.regels.kans). Geen DOM.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak(wortel);
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.regels = wortel.OW.regels || {};
    wortel.OW.regels.kans = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function (wortel) {
  'use strict';

  function neem(naam) {
    if (typeof module === 'object' && module && module.exports && typeof require === 'function') return require('./' + naam);
    return wortel.OW.regels[naam];
  }

  var G = Object.freeze({
    KANS_VOOR_MIN: 5, KANS_VOOR_MAX: 90,
    KANS_MIN: 5, KANS_MAX: 95,
    PER_RANG: 4, RANGEN_MAX: 4,
    PER_STER: 2,
    TRAINING: [0, 10], UITRUSTING: [0, 8], KLEDING: [-4, 4], FAMILIE: [0, 3], ACHTERGROND: [0, 4],
    HITTE_DEEL: 5, HITTE: [0, 100],
    HP_GRENS: 30, HP_MIN: 10,
    PECH: 6, PECH_NA: 2,
    S_PUNTEN: 30, S_MIDDEN: 0.5,
    OVERSLAAN_KANS: 6,
    BUIT_S_BASIS: 0.85, BUIT_S: 0.4, OVERSLAAN_BUIT: 0.80,
    // wie het spel start en niets doet (score onder NIETS_S) krijgt minder dan wie het spel overslaat: niets doen mag niet lonen
    NIETS_S: 0.15, NIETS_BUIT: 0.70,
    STER_BUIT: 0.01, KLEDING_BUIT_MAX: 0.12, FAMILIE_BUIT_MAX: 0.05, ACHTERGROND_BUIT: [-0.04, 0.04],
    BONUS_MAX: 0.10, STAP_MAX: 0,
    BUIT_MAX: 2.0,
    PAK_BASIS: 1.3, PAK_S: 0.6, OVERSLAAN_PAK_S: 0.3,
    HITTE_BASIS: 1.5, HITTE_PERFECT_S: 0.9, HITTE_PERFECT: 0.5, OVERSLAAN_HITTE: 1.2, HITTE_MISLUKT: 3,
    KLEDING_HEAT_MAX: 0.15,
    HITTE_ZONDER_CEL: 19,     // rang 0 en 1 (misdaden F.STRAAT_BOETE_TOT_RANG): hitte hooguit 19, dus nooit een ster
    XP_BASIS: 0.9, XP_S: 0.2, XP_MISLUKT: 0.25, OVERSLAAN_XP: 0.9, UITGERUST: 1.5, KLEDING_XP_MAX: 0.10,
    BEGIN_KANS: 90, BEGIN_KANS_TOT: 5, BEGIN_ZACHT_TOT: 10
  });

  // Getal binnen [lo, hi]; wat geen eindig getal is, telt als `anders` (standaard lo).
  function binnen(x, lo, hi, anders) {
    if (typeof x !== 'number' || !isFinite(x)) x = anders === undefined ? lo : anders;
    return x < lo ? lo : x > hi ? hi : x;
  }

  function klusVan(o) {
    var k = typeof o.klus === 'string' ? neem('misdaden').klus(o.klus) : o.klus;
    if (!k) throw new Error('onbekende klus: ' + o.klus);
    return k;
  }

  // Minigamescore 0..1; ontbreekt hij of is hij geen getal, dan telt 0.
  function score(s) { return binnen(s, 0, 1, 0); }

  // Pechbuffer: +6 na 2 mislukte klussen op rij.
  function pech(misOpRij) { return misOpRij >= G.PECH_NA ? G.PECH : 0; }

  // Zachte start. klusNr = het hoeveelste klus van deze speler dit is (1 = de eerste).
  function zacht(klusNr) {
    var n = typeof klusNr === 'number' && isFinite(klusNr) ? klusNr : Infinity;
    return {
      minKans: n <= G.BEGIN_KANS_TOT ? G.BEGIN_KANS : 0,
      geenStraf: n <= G.BEGIN_ZACHT_TOT
    };
  }

  /*
   * Kans vóór de minigame, in procentpunten (5..90; tijdens de eerste 5 klussen 90).
   * o = { klus (object of id), rang, sterren (vakmanschap 0..5), training, uitrusting, kleding, familie, achtergrond,
   *       misOpRij, hitte (0..100), gezondheid (0..100), klusNr }
   */
  function kansVoor(o) {
    var k = klusVan(o);
    var rang = binnen(o.rang, 0, 19, 0);
    var verschil = Math.min(G.RANGEN_MAX, rang - k.rang);
    var hp = binnen(o.gezondheid, 0, 100, 100);
    var x = k.kans
      + G.PER_RANG * verschil
      + G.PER_STER * binnen(o.sterren, 0, 5, 0)
      + binnen(o.training, G.TRAINING[0], G.TRAINING[1], 0)
      + binnen(o.uitrusting, G.UITRUSTING[0], G.UITRUSTING[1], 0)
      + binnen(o.kleding, G.KLEDING[0], G.KLEDING[1], 0)
      + binnen(o.familie, G.FAMILIE[0], G.FAMILIE[1], 0)
      + binnen(o.achtergrond, G.ACHTERGROND[0], G.ACHTERGROND[1], 0)
      + pech(o.misOpRij)
      - binnen(o.hitte, G.HITTE[0], G.HITTE[1], 0) / G.HITTE_DEEL
      - (hp < G.HP_GRENS ? G.HP_MIN : 0);
    x = binnen(x, G.KANS_VOOR_MIN, G.KANS_VOOR_MAX);
    return Math.max(x, zacht(o.klusNr).minKans);
  }

  // Slaagkans in procentpunten (5..95). o als bij kansVoor, plus s (0..1) en overslaan (true/false).
  function kans(o) {
    var voor = kansVoor(o);
    var x = o.overslaan ? voor - G.OVERSLAAN_KANS : voor + G.S_PUNTEN * (score(o.s) - G.S_MIDDEN);
    x = binnen(x, G.KANS_MIN, G.KANS_MAX);
    return Math.max(x, zacht(o.klusNr).minKans);
  }

  // Gelukt of niet, met de worp u in [0, 1) van de server.
  function gelukt(o, u) { return binnen(u, 0, 1, 1) * 100 < kans(o); }

  /*
   * Vermenigvuldiger op de buit (hooguit ×2,0).
   * o = { klus, rang, stap (1..5), s, overslaan, sterren (vakmanschap), kledingBuit (0..0,12), familieBuit (0..0,05),
   *       achtergrondBuit (−0,04..0,04, deel), peetvaderSterren }
   */
  function buitFactor(o) {
    var k = klusVan(o);
    var R = neem('rangen');
    var rang = binnen(o.rang, 0, 19, 0);
    var stap = Math.round(binnen(o.stap, 1, R.STAPPEN, 1));
    var f = o.overslaan ? G.OVERSLAAN_BUIT : (score(o.s) < G.NIETS_S ? G.NIETS_BUIT : G.BUIT_S_BASIS + G.BUIT_S * score(o.s));
    // de stapbonus van 01 §3 telt hooguit STAP_MAX; de bonussen van de speler (vakmanschap, kleding, familie, achtergrond)
    // samen hooguit BONUS_MAX (M2-25, besluit groepseigenaar 12 dec: outfits moeten ertoe doen, samen tot +10%)
    f *= 1 + Math.min(G.STAP_MAX, R.bonusKlus(R.trede(rang, stap), k.rang));
    var bonus = G.STER_BUIT * binnen(o.sterren, 0, 5, 0)
      + binnen(o.kledingBuit, 0, G.KLEDING_BUIT_MAX, 0)
      + binnen(o.familieBuit, 0, G.FAMILIE_BUIT_MAX, 0)
      + binnen(o.achtergrondBuit, G.ACHTERGROND_BUIT[0], G.ACHTERGROND_BUIT[1], 0);
    f *= 1 + Math.min(G.BONUS_MAX, bonus);
    f *= 1 + R.sterBonus(o.peetvaderSterren);
    return Math.min(G.BUIT_MAX, f);
  }

  // Buit in hele centen. u in [0, 1) kiest het bedrag tussen lo en hi (beide inbegrepen).
  function buit(o, u) {
    var k = klusVan(o);
    var w = binnen(u, 0, 1, 0);
    var basis = k.lo + Math.floor(w * (k.hi - k.lo + 1));
    if (basis > k.hi) basis = k.hi;
    return neem('eenheden').centen(basis * buitFactor(o));
  }

  // Verwachte buit als de klus lukt, in cent (exact, voor weergave en simulatie).
  function verwachteBuit(o) { var k = klusVan(o); return (k.lo + k.hi) / 2 * buitFactor(o); }

  // Kans om opgepakt te worden als de klus mislukt (0..1). 0 voor fraude, invloed, straat op rang 0-1 en de zachte start.
  function pakkans(o) {
    var k = klusVan(o);
    if (!k.pak || zacht(o.klusNr).geenStraf) return 0;
    var s = o.overslaan ? G.OVERSLAAN_PAK_S : score(o.s);
    return k.pak * (G.PAK_BASIS - G.PAK_S * s);
  }

  // Boete bij mislukken, in cent, en de kans dat die er komt (straat rang 0-1: 30%; fraude: aangifte, altijd).
  function boete(o) {
    var k = klusVan(o);
    if (zacht(o.klusNr).geenStraf) return { bedrag: 0, kans: 0 };
    return { bedrag: k.boete, kans: k.boeteKans };
  }

  // Hitte erbij. o = { klus, s, overslaan, gelukt, kledingHeat (0..0,15), rang?, hitte? (de hitte van nu) }
  // Op rang 0 en 1 (geen cel, 01 §6.1) nooit boven HITTE_ZONDER_CEL: zonder rang telt het plafond niet.
  function hitte(o) {
    var k = klusVan(o);
    var s = score(o.s);
    var f = o.overslaan ? G.OVERSLAAN_HITTE : (s >= G.HITTE_PERFECT_S ? G.HITTE_PERFECT : G.HITTE_BASIS - s);
    var h = k.hitte[0] * f * (o.gelukt === false ? G.HITTE_MISLUKT : 1);
    h *= 1 - binnen(o.kledingHeat, 0, G.KLEDING_HEAT_MAX, 0);
    if (typeof o.rang === 'number' && o.rang <= neem('misdaden').F.STRAAT_BOETE_TOT_RANG) {
      h = Math.min(h, Math.max(0, G.HITTE_ZONDER_CEL - binnen(o.hitte, G.HITTE[0], G.HITTE[1], 0)));
    }
    return h;
  }

  // XP voor de klus (exact). o = { klus, s, overslaan, gelukt, uitgerust, kledingXp (0..0,10) }
  function xp(o) {
    var k = klusVan(o);
    var f = o.overslaan ? G.OVERSLAAN_XP : G.XP_BASIS + G.XP_S * score(o.s);
    if (o.gelukt === false) f *= G.XP_MISLUKT;
    if (o.uitgerust) f *= G.UITGERUST;
    f *= 1 + binnen(o.kledingXp, 0, G.KLEDING_XP_MAX, 0);
    return k.xp * f;
  }

  // Uitslagwoord bij een score.
  function oordeel(s) {
    s = score(s);
    return s >= 0.9 ? 'Perfect' : s >= 0.65 ? 'Goed' : s >= 0.35 ? 'Matig' : 'Slordig';
  }

  return {
    G: G,
    score: score,
    pech: pech,
    zacht: zacht,
    kansVoor: kansVoor,
    kans: kans,
    gelukt: gelukt,
    buitFactor: buitFactor,
    buit: buit,
    verwachteBuit: verwachteBuit,
    pakkans: pakkans,
    boete: boete,
    hitte: hitte,
    xp: xp,
    oordeel: oordeel
  };
});
