/*
 * gedeeld/regels/kans.js
 * Kans en uitslag van een klus (ontwerp 01 §6.2, FEITEN §5.1, D57 en D58; eenvoudronde 19 december: je spel beslist).
 *
 *   kansVoor = Snel: 54 + ½ × (basis − 64) + 4×min(4, rang − rangKlus) + 2×sterren + training(0..10) + uitrusting(0..8)
 *            + kleding(−4..+4) + familie(0..3) + achtergrond(0..4) + pech(0 of 6) − hitte/5 − (hp<30 ? 10 : 0)
 *                                                                                  → begrensd 5..90
 *            De moeilijkheid van de klus telt half, zodat Snel rond de helft lukt: 48% bij de moeilijkste, 62% bij bedelen.
 *   kans     = Snel:  kansVoor
 *              spel:  kansVoor + (100 − kansVoor) × (s − 0,3) / 0,55                → begrensd 5..95
 *              Bij s = 0,3 even goed als Snel, daaronder slechter, vanaf s = 0,85 de top (95%).
 *              Niets doen (s onder 0,15, weglopen, opgeven): kans 0, dus nooit buit.
 *   buit     = ½(lo + hi) × (0,94 + 0,12×u) × (0,97 + 0,2×s)  Snel: × 1,0
 *            Geluk hooguit ± 6%: Snel valt in het lage deel van het bereik, perfect gespeeld altijd boven het hoogste van Snel
 *            × (1 + min(STAP_MAX, bonusKlus)) × (1 + min(BONUS_MAX, 0,01×sterren + kleding.buit ≤ 0,12 + familie ≤ 0,05 + achtergrond))
 *            × (1 + 0,005 × peetvadersterren ≤ 0,05)            totale vermenigvuldiger hooguit ×2,0
 *            De bonussen van de speler tellen op onder één plafond BONUS_MAX = 0,10; de stapbonus van 01 §3 staat op
 *            STAP_MAX = 0 (M2-25, besluit groepseigenaar 12 dec: zonder bonussen 1,00 × W, met alles goed gekozen 1,10).
 *   opgepakt = soortkans × (1,3 − 0,6×s) × laag(rang)   Snel: s telt als 0,3  (alleen bij mislukken)
 *            laag = 0,3 tot en met rang 3, dan + 0,14 per rang tot 1 (rang 8)
 *   lage rangen (tot en met 3): hitte per klus × 0,5, klussen brengen je niet boven 79 (drie sterren) en de hitte kost
 *            hooguit 10 punten kans; oplopend tot de volle regels op rang 8 (laagDeel)
 *   hitte    = hitteKlus × (1,5 − s) (s ≥ 0,9: × 0,5)  Snel × 1,2; mislukt × 3; kleding.heat hooguit −15%
 *   xp       = xpKlus × (0,9 + 0,2×s); mislukt × 0,25; Snel × 0,9; Uitgerust × 1,5; kleding.xp hooguit +10%
 *
 * Zachte start: de allereerste klus lukt altijd (kans 100, ook met Snel; niets doen in het spel blijft 0).
 * De eerste 5 klussen geen boete en geen cel, en de buit komt uit een eigen bereik (10 tot 15 × W van de
 * rang van de klus, voor rang 0 dus € 100 tot € 150; Snel € 118 tot € 132), zodat de eerste buit rond de helft van het
 * startgeld ligt.
 * Daarna kan elke klus met een celstraf (ook op rang 0) je de cel in brengen, met vluchten, advocaat of meegaan.
 * Pechbuffer: +6 na 2 mislukte klussen op rij. Snel (overslaan) kan altijd (D57).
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
    // Snel: de basiskans van de klus (52..80 in misdaden.js) telt half rond KANS_MIDDEN, en Snel ligt SNEL_MIDDEN daar
    KANS_MIDDEN: 64, SNEL_MIDDEN: 54, SNEL_DEEL: 0.5,
    PER_RANG: 4, RANGEN_MAX: 4,
    PER_STER: 2,
    TRAINING: [0, 10], UITRUSTING: [0, 8], KLEDING: [-4, 4], FAMILIE: [0, 3], ACHTERGROND: [0, 4],
    HITTE_DEEL: 5, HITTE: [0, 100],
    HP_GRENS: 30, HP_MIN: 10,
    PECH: 6, PECH_NA: 2,
    // spel: van de kans van Snel (bij S_GELIJK) naar SPEL_TOP (bij S_TOP), begrensd op KANS_MAX
    SPEL_TOP: 100, S_GELIJK: 0.3, S_TOP: 0.85,
    // niets doen in het spel (score onder NIETS_S) levert nooit buit op
    NIETS_S: 0.15,
    BUIT_S_BASIS: 0.97, BUIT_S: 0.2, OVERSLAAN_BUIT: 1.0,
    // geluk in de buit (speeltest eenvoud punt 6: goed spelen moet zichtbaar meer geven): de buit ligt binnen ± BUIT_GELUK
    // rond de verwachte buit (midden van het bereik × de factor van je spel). Snel valt zo in het lage deel van het bereik
    // en perfect gespeeld (s ≥ S_TOP) altijd boven het hoogste van Snel; de verwachting is dezelfde als bij een worp over
    // het hele bereik, dus de balans (scripts/sim) verandert niet
    BUIT_GELUK: 0.06,
    STER_BUIT: 0.01, KLEDING_BUIT_MAX: 0.12, FAMILIE_BUIT_MAX: 0.05, ACHTERGROND_BUIT: [-0.04, 0.04],
    BONUS_MAX: 0.10, STAP_MAX: 0,
    BUIT_MAX: 2.0,
    PAK_BASIS: 1.3, PAK_S: 0.6, OVERSLAAN_PAK_S: 0.3,
    // de lage rangen: minder vaak de cel in (speeltest eenvoud punt 20: hooguit 1 op de 15 klussen tot en met rang 3);
    // × PAK_LAAG tot en met rang PAK_LAAG_TOT, daarna per rang PAK_LAAG_STAP erbij tot × 1 (rang 8)
    PAK_LAAG: 0.3, PAK_LAAG_TOT: 3, PAK_LAAG_STAP: 0.14,
    // hitte op de lage rangen (speeltest eenvoud punt 28: na ±35 klussen vijf sterren en bijna alles mislukt): tot en met
    // rang 3 de helft aan hitte per klus, nooit boven HITTE_KAP_LAAG door klussen (79: drie sterren) en hooguit HITTE_KANS_LAAG
    // punten kans eraf; oplopend met dezelfde stappen als de pakkans tot de volle regels op rang 8
    HITTE_LAAG: 0.5, HITTE_KAP_LAAG: 79, HITTE_KANS_LAAG: 10,
    HITTE_BASIS: 1.5, HITTE_PERFECT_S: 0.9, HITTE_PERFECT: 0.5, OVERSLAAN_HITTE: 1.2, HITTE_MISLUKT: 3,
    KLEDING_HEAT_MAX: 0.15,
    // XP: lager dan 01 (0,9), omdat er nu meer klussen lukken en de cel korter is; Snel telt als het zwakste spel
    XP_BASIS: 0.66, XP_S: 0.2, XP_MISLUKT: 0.25, OVERSLAAN_XP: 0.66, UITGERUST: 1.5, KLEDING_XP_MAX: 0.10,
    // zachte start: de eerste BEGIN_ZACHT_TOT klussen geen cel en geen boete, buit uit BEGIN_BUIT_W × W(rang van de klus)
    BEGIN_ZACHT_TOT: 5, BEGIN_BUIT_W: [10, 15],
    // de allereerste klus lukt altijd, ook met Snel (speeltest eenvoud punt 27): alleen niets doen in het spel faalt
    BEGIN_RAAK_TOT: 1,
    // De oude lineaire kans (kansVoor + 30 × (s − 0,5), overslaan − 6). Hier niet meer gebruikt; carjacken
    // (server/routes/autos.js) rekent er nog mee en de bewaker (server/lib/bewaker.js) leidt er een bovengrens uit af.
    S_PUNTEN: 30, S_MIDDEN: 0.5, OVERSLAAN_KANS: 6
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

  // Zachte start. klusNr = het hoeveelste klus van deze speler dit is (1 = de eerste). Zonder klusNr: geen zachte start.
  function zacht(klusNr) {
    var n = typeof klusNr === 'number' && isFinite(klusNr) ? klusNr : Infinity;
    return { geenStraf: n <= G.BEGIN_ZACHT_TOT, beginBuit: n <= G.BEGIN_ZACHT_TOT, zekerRaak: n <= G.BEGIN_RAAK_TOT };
  }

  // De moeilijkheid van de klus zoals Snel hem voelt: de basiskans telt half rond KANS_MIDDEN.
  function snelBasis(basis) { return G.SNEL_MIDDEN + G.SNEL_DEEL * (basis - G.KANS_MIDDEN); }

  /*
   * Kans vóór de minigame, in procentpunten (5..90): de kans van Snel.
   * o = { klus (object of id), rang, sterren (vakmanschap 0..5), training, uitrusting, kleding, familie, achtergrond,
   *       misOpRij, hitte (0..100), gezondheid (0..100) }
   */
  function kansVoor(o) {
    var k = klusVan(o);
    var rang = binnen(o.rang, 0, 19, 0);
    var verschil = Math.min(G.RANGEN_MAX, rang - k.rang);
    var hp = binnen(o.gezondheid, 0, 100, 100);
    var x = snelBasis(k.kans)
      + G.PER_RANG * verschil
      + G.PER_STER * binnen(o.sterren, 0, 5, 0)
      + binnen(o.training, G.TRAINING[0], G.TRAINING[1], 0)
      + binnen(o.uitrusting, G.UITRUSTING[0], G.UITRUSTING[1], 0)
      + binnen(o.kleding, G.KLEDING[0], G.KLEDING[1], 0)
      + binnen(o.familie, G.FAMILIE[0], G.FAMILIE[1], 0)
      + binnen(o.achtergrond, G.ACHTERGROND[0], G.ACHTERGROND[1], 0)
      + pech(o.misOpRij)
      - hitteKans(o.hitte, k.rang)
      - (hp < G.HP_GRENS ? G.HP_MIN : 0);
    return binnen(x, G.KANS_VOOR_MIN, G.KANS_VOOR_MAX);
  }

  // De kans na het spel bij een kans vooraf `voor` en score s (zonder begrenzing van voor; voor de ijking in misdaden.js).
  function kansNa(voor, s) {
    s = score(s);
    if (s < G.NIETS_S) return 0;
    var x = voor + (G.SPEL_TOP - voor) * (s - G.S_GELIJK) / (G.S_TOP - G.S_GELIJK);
    return binnen(x, G.KANS_MIN, G.KANS_MAX);
  }

  // Slaagkans in procentpunten (0..95). o als bij kansVoor, plus s (0..1), overslaan (Snel) en niets (weggelopen of
  // opgegeven: telt als niets doen).
  function kans(o) {
    if (o.niets) return 0;
    if (zacht(o.klusNr).zekerRaak && (o.overslaan || score(o.s) >= G.NIETS_S)) return 100;
    var voor = kansVoor(o);
    return o.overslaan ? binnen(voor, G.KANS_MIN, G.KANS_MAX) : kansNa(voor, o.s);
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
    var f = o.overslaan ? G.OVERSLAAN_BUIT : G.BUIT_S_BASIS + G.BUIT_S * score(o.s);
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

  // Het bereik waaruit de buit komt, in cent: [lo, hi] van de klus, of tijdens de zachte start het beginnersbereik.
  function buitBereik(o) {
    var k = klusVan(o);
    if (!zacht(o.klusNr).beginBuit) return [k.lo, k.hi];
    var E = neem('eenheden'), w = E.W(k.rang);
    return [E.centen(G.BEGIN_BUIT_W[0] * w), E.centen(G.BEGIN_BUIT_W[1] * w)];
  }

  // De lijn van het lidmaatschap op het geld per klus (o.lijn: 1 / 1,2 / 1,4 uit LID.lijn; besluit eigenaar 19 dec). Staat
  // buiten het plafond BUIT_MAX van de speler: het is het voordeel van het lid, voor iedereen zichtbaar. Kans en XP niet.
  function lijnVan(o) {
    var L = neem('lid').lijn;
    return binnen(o && o.lijn, 1, Math.max(L.gratis, L.vip, L.hr), 1);
  }

  // Buit in hele centen: de verwachte buit × (1 − BUIT_GELUK + 2 × BUIT_GELUK × u), nooit boven hi × de factor, × de lijn.
  function buit(o, u) {
    var b = buitBereik(o);
    var w = binnen(u, 0, 1, 0);
    var basis = Math.floor((b[0] + b[1]) / 2 * (1 - G.BUIT_GELUK + 2 * G.BUIT_GELUK * w));
    if (basis > b[1]) basis = b[1];
    return neem('eenheden').centen(basis * buitFactor(o) * lijnVan(o));
  }

  function verwachteBuit(o) { var b = buitBereik(o); return (b[0] + b[1]) / 2 * buitFactor(o) * lijnVan(o); }

  // De hoogste buit die deze klus voor deze speler kan geven (cent): de bovengrens die de server controleert.
  function buitMax(o) { return buitBereik(o)[1] * G.BUIT_MAX * lijnVan(o); }

  // De factor op de pakkans voor een klus van rang r (lage rangen minder vaak de cel in).
  function pakLaag(r) { return Math.min(1, G.PAK_LAAG + Math.max(0, r - G.PAK_LAAG_TOT) * G.PAK_LAAG_STAP); }
  // Hoe ver de volle regels gelden voor een klus van rang r: 0 tot en met rang 3, 1 vanaf rang 8.
  function laagDeel(r) { return Math.max(0, Math.min(1, (pakLaag(r) - G.PAK_LAAG) / (1 - G.PAK_LAAG))); }
  // Punten kans eraf door hitte voor een klus van rang r (rang 0 tot 3 hooguit 10, vanaf rang 8 hitte/5 tot 20).
  function hitteKans(hitte, r) {
    var h = binnen(hitte, G.HITTE[0], G.HITTE[1], 0) / G.HITTE_DEEL;
    return Math.min(h, G.HITTE_KANS_LAAG + (G.HITTE[1] / G.HITTE_DEEL - G.HITTE_KANS_LAAG) * laagDeel(r));
  }
  // Tot hoever klussen van rang r je hitte laten oplopen (79 tot en met rang 3: drie sterren; 100 vanaf rang 8).
  function hitteKap(r) { return G.HITTE_KAP_LAAG + (G.HITTE[1] - G.HITTE_KAP_LAAG) * laagDeel(r); }

  // Kans om opgepakt te worden als de klus mislukt (0..1). 0 voor fraude, invloed en de zachte start.
  function pakkans(o) {
    var k = klusVan(o);
    if (!k.pak || zacht(o.klusNr).geenStraf) return 0;
    var s = o.overslaan ? G.OVERSLAAN_PAK_S : score(o.s);
    return k.pak * (G.PAK_BASIS - G.PAK_S * s) * pakLaag(k.rang);
  }

  // Boete bij mislukken, in cent, en de kans dat die er komt (fraude: aangifte, altijd; niet in de zachte start).
  function boete(o) {
    var k = klusVan(o);
    if (zacht(o.klusNr).geenStraf) return { bedrag: 0, kans: 0 };
    return { bedrag: k.boete, kans: k.boeteKans };
  }

  // Hitte erbij. o = { klus, s, overslaan, gelukt, kledingHeat (0..0,15) }
  function hitte(o) {
    var k = klusVan(o);
    var s = score(o.s);
    var f = o.overslaan ? G.OVERSLAAN_HITTE : (s >= G.HITTE_PERFECT_S ? G.HITTE_PERFECT : G.HITTE_BASIS - s);
    var d = laagDeel(k.rang);
    var h = k.hitte[0] * f * (o.gelukt === false ? G.HITTE_MISLUKT : 1) * (G.HITTE_LAAG + (1 - G.HITTE_LAAG) * d);
    h *= 1 - binnen(o.kledingHeat, 0, G.KLEDING_HEAT_MAX, 0);
    // met de hitte van nu (o.hitte): niet boven de kap van deze rang (lage rangen: afkoelen terwijl je speelt)
    if (typeof o.hitte === 'number' && isFinite(o.hitte)) h = Math.min(h, Math.max(0, hitteKap(k.rang) - o.hitte));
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
    snelBasis: snelBasis,
    kansVoor: kansVoor,
    kansNa: kansNa,
    kans: kans,
    gelukt: gelukt,
    buitFactor: buitFactor,
    buitBereik: buitBereik,
    lijnVan: lijnVan,
    buit: buit,
    verwachteBuit: verwachteBuit,
    buitMax: buitMax,
    pakkans: pakkans,
    pakLaag: pakLaag,
    laagDeel: laagDeel,
    hitteKans: hitteKans,
    hitteKap: hitteKap,
    boete: boete,
    hitte: hitte,
    xp: xp,
    oordeel: oordeel
  };
});
