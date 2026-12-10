/*
 * gedeeld/data/fondsen.js (pakket M2-01)
 * Alles wat op de markt staat: de negen fondsen, OnderCoin, de memecoins, drie vastgoedindexen en zes autoklassen
 * (ontwerp 01 §9.4 tot §9.6 en §9.9, advies 01-spel/05 §3.2, FEITEN §4 en §9 met D90).
 *
 * Wat hier staat is openbaar: namen, kosten, dividend, vanaf welke rang, en de modelgetallen per product (die staan ook in
 * het ontwerp en voorspellen niets: het toeval komt op de server uit crypto.randomBytes en de toekomst bestaat nog niet).
 * Geheim en NOOIT hier of in de browser: de toestand van het model per product (f, d, v, regime, geruchten die nog lopen)
 * in markt_staat, en het lot van een memecoin in markt_fonds.params. Die maakt server/lib/markt.js.
 *
 * Model per tik (server/lib/markt.js, 01 §9.4), dt in dagen:
 *   em = gauss × SM × √dt                                    marktfactor, voor alle producten gelijk
 *   sprong met kans lam·dt: j = gauss×js − js²/2; 60% blijvend (f), 40% tijdelijk (d); v += 1; nieuws op dat moment
 *   v  = 1 + (v − 1) × e^(−dt·ln2/0,5)
 *   f += (mu − (sf² + (b·SM)²)/2)·dt + sf·v·√dt·gauss + b·em + jf
 *   d  = d·e^(−dt·ln2/hl) + sd·v·√dt·gauss + jd, begrensd op ±0,7
 *   P  = P0 · e^(f + d)
 * mu, sf, sd per dag; hl in dagen; lam sprongen per dag; js grootte van een sprong; b gevoeligheid voor de hele markt.
 *
 * Rendement per dag = mu + dividend. De ladder (01 §9, FEITEN §4): sparen 0,10 < deposito 0,20-0,35 < obligatie 0,25 <
 * aandelen 0,30-0,60 < leenrente 0,70. tests/server/markt.test.js rekent dat na en simuleert 1.000 marktdagen.
 *
 * Draait in Node en in de browser (OW.data.fondsen). Geen DOM.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.data = wortel.OW.data || {};
    wortel.OW.data.fondsen = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var M = Object.freeze({
    SM: 0.012,                 // marktfactor per √dag
    ONRUST_HL: 0.5,            // onrust zakt met halfwaardetijd 0,5 dag
    D_MAX: 0.7,                // vangrail op de afwijking
    BLIJVEND: 0.6,             // deel van de sprongen dat in de waarde landt (feit); de rest is tijdelijk
    SPLITS: 10,                // prijs 10× de start: splitsing 10:1
    // marktbreed nieuws (advies §3.3): 0,1 per dag, sprong 5% op de marktfactor
    MARKT_LAM: 0.1, MARKT_JS: 0.05,
    // geruchten (01 §9.4): bericht nu, uitslag na 1 tot 3 dagen, 60% klopt; het gerucht zelf duwt een derde van de sprong
    GERUCHT_LAM: 0.1, GERUCHT_WAAR: 0.6, GERUCHT_DAGEN: Object.freeze([1, 3]), GERUCHT_DEEL: 1 / 3,
    // handel (FEITEN §4, D36)
    AFWIJKING: 0.02,           // prijs_gezien mag hooguit 2% afwijken, anders 409 met de nieuwe prijs
    HANDEL_PER_MIN: 30,
    PLAFOND_TOTAAL_I: 20,      // waarde van alles wat je belegt plus de aankoop ≤ 20 × I(r)
    PLAFOND_PRODUCT_I: 5,      // per product ≤ 5 × I(r)
    PLAFOND_MEME_I: 1,         // per memecoin ≤ 1 × I(r)
    BRONHEFFING: 0.20,         // over dividend (01 §9.10)
    // opslag van koersen (FEITEN §1)
    BEWAAR_1M_MS: 48 * 3600 * 1000,
    BEWAAR_15M_MS: 30 * 24 * 3600 * 1000,
    INHALEN_MAX_MS: 7 * 24 * 3600 * 1000,
    // koersen terugkijken per lidmaatschap (FEITEN §3.2): 1 / 7 / 30 dagen
    TERUGKIJKEN_DAGEN: Object.freeze({ gratis: 1, vip: 7, hr: 30 })
  });

  // Kosten per aan- of verkoop in het verschil tussen koop- en verkoopprijs (01 §9.4): koop = P × (1 + k), verkoop = P × (1 − k).
  var KOSTEN = Object.freeze({ fonds: 0.005, crypto: 0.01 });

  /*
   * soort      obligatie | aandeel | grondstof | munt | memecoin | vastgoed | auto
   * handel     te koop en te verkopen op de beurs (de indexen sturen alleen de prijs van panden en auto's)
   * vanafRang  01 §3: aandelen vanaf Inbreker (5), crypto vanaf Sjacheraar (3)
   */
  function fonds(id, naam, soort, sector, model, x) {
    x = x || {};
    return Object.freeze({
      id: id, naam: naam, soort: soort, sector: sector,
      handel: x.handel !== false,
      kosten: x.kosten != null ? x.kosten : KOSTEN.fonds,
      dividend: x.dividend || 0,
      vanafRang: x.vanafRang != null ? x.vanafRang : 5,
      model: Object.freeze(model)
    });
  }
  function m(P0, mu, sf, sd, hl, lam, js, b) {
    return { P0: P0, mu: mu, sf: sf, sd: sd, hl: hl, lam: lam, js: js, b: b };
  }

  // 01 §9.5 met de namen van D90
  var LIJST = [
    fonds('OBL', 'Staatsobligatie NL', 'obligatie', 'staat', m(100, 0.0015, 0.004, 0.004, 2, 0.1, 0.015, 0.1), { dividend: 0.0010 }),
    fonds('GVF', 'Gracht Vastgoed', 'aandeel', 'vastgoed', m(40, 0.0025, 0.012, 0.010, 3, 0.1, 0.04, 0.4), { dividend: 0.0005, vanafRang: 6 }),
    fonds('WBG', 'Werfstad Bankgroep', 'aandeel', 'bank', m(25, 0.0030, 0.018, 0.015, 1, 0.3, 0.07, 1.2), { dividend: 0.0005 }),
    fonds('LLE', 'Lage Landen Energie', 'aandeel', 'energie', m(30, 0.0030, 0.022, 0.020, 1, 0.3, 0.08, 0.6), { dividend: 0.0005 }),
    fonds('MOS', 'Maasoever Overslag', 'aandeel', 'haven', m(50, 0.0040, 0.020, 0.020, 1, 0.4, 0.07, 1.1), { dividend: 0.0003 }),
    fonds('PLV', 'Polderveld Luchtvaart', 'aandeel', 'luchtvaart', m(20, 0.0045, 0.030, 0.025, 1, 0.3, 0.10, 1.0)),
    fonds('NEO', 'Neon Uitgaansgroep', 'aandeel', 'horeca', m(15, 0.0050, 0.035, 0.025, 1, 0.3, 0.10, 0.8)),
    fonds('CDT', 'Cyberdijk Techniek', 'aandeel', 'techniek', m(60, 0.0060, 0.045, 0.030, 1, 0.4, 0.12, 1.2)),
    fonds('GOUD', 'Goud', 'grondstof', 'grondstof', m(1800, 0.0010, 0.015, 0.015, 2, 0.15, 0.04, -0.3)),
    // 01 §9.6: drift en σ per regime; wisselt rustig → stier of beer 0,15 per dag, terug 0,35 per dag
    fonds('ODC', 'OnderCoin', 'munt', 'crypto', {
      P0: 10, sd: 0.05, hl: 0.5, lam: 0.5, js: 0.15, b: 0.6,
      regimes: { rustig: [0.005, 0.06], stier: [0.05, 0.10], beer: [-0.05, 0.10] },
      wissel: { rustig: { stier: 0.15, beer: 0.15 }, stier: { rustig: 0.35 }, beer: { rustig: 0.35 } }
    }, { kosten: KOSTEN.crypto, vanafRang: 3 }),
    // 01 §9.9: drie vastgoedindexen (mu 0,03% per dag, sf 1%, hl 5 dagen); de namen volgen gedeeld/data/panden.js
    fonds('VG_MAAS', 'Vastgoedindex Maasoever', 'vastgoed', 'vastgoed', m(100, 0.0003, 0.010, 0.005, 5, 0.05, 0.05, 0.4), { handel: false }),
    fonds('VG_WERF', 'Vastgoedindex Werfstad', 'vastgoed', 'vastgoed', m(100, 0.0003, 0.010, 0.005, 5, 0.05, 0.05, 0.4), { handel: false }),
    fonds('VG_GRACHT', 'Vastgoedindex Grachtenring', 'vastgoed', 'vastgoed', m(100, 0.0003, 0.010, 0.005, 5, 0.05, 0.05, 0.4), { handel: false }),
    // 01 §9.9: zes autoklassen; de afschrijving zit in gedeeld/data/autos.js, de index schommelt alleen
    fonds('AU_BRIK', 'Autoklasse Brik', 'auto', 'auto', m(100, 0, 0.008, 0.010, 5, 0.05, 0.04, 0.3), { handel: false }),
    fonds('AU_STAD', 'Autoklasse Stadsauto', 'auto', 'auto', m(100, 0, 0.008, 0.010, 5, 0.05, 0.04, 0.3), { handel: false }),
    fonds('AU_MIDDEN', 'Autoklasse Middenklasse', 'auto', 'auto', m(100, 0, 0.008, 0.010, 5, 0.05, 0.04, 0.3), { handel: false }),
    fonds('AU_SPORT', 'Autoklasse Sport', 'auto', 'auto', m(100, 0, 0.010, 0.012, 5, 0.05, 0.05, 0.4), { handel: false }),
    fonds('AU_LUXE', 'Autoklasse Luxe', 'auto', 'auto', m(100, 0, 0.010, 0.012, 5, 0.05, 0.05, 0.5), { handel: false }),
    fonds('AU_EXOOT', 'Autoklasse Exoot', 'auto', 'auto', m(100, 0, 0.012, 0.015, 5, 0.05, 0.06, 0.5), { handel: false })
  ];
  var FONDSEN = Object.freeze(LIJST);
  var PER_ID = Object.create(null);
  FONDSEN.forEach(function (f) { PER_ID[f.id] = f; });

  /*
   * Memecoins (01 §9.6, advies §3.2): elke 6 uur één. Bij het maken trekt de server een lot dat geheim blijft:
   *   oplichting (60%): groei g per uur, σ s per √uur, kans op instorten per uur h0 + h1·ln(P/P0), instorten ×0,02 tot
   *                      ×0,10 in één tik zonder voorteken; daarna gesloten (verkopen kan nog tegen die prijs)
   *   echt (40%):       eerst 48 uur licht zakkend met dezelfde σ (het pad verraadt het lot niet), daarna een gewone munt
 *                      (mu 0,5% en σ 6% per dag); na 14 dagen van de beurs
   * Verwacht voor een koper: een uur vasthouden ±−2%, over het hele leven negatief. De naam zegt niets over het lot.
   * Getallen per uur zijn een eigen ijking van de bouwer (01 en het advies spreken elkaar tegen); zie het eindverslag.
   */
  var MEME = Object.freeze({
    ELKE_MS: 6 * 3600 * 1000,
    P0: 1,
    OPLICHTING: 0.6,
    oplichting: Object.freeze({ g: 0.10, s: 0.25, h0: 0.12, h1: 0.05, crash: Object.freeze([0.02, 0.10]) }),
    echt: Object.freeze({ g: -0.005, s: 0.25, uren: 48, mu: 0.005, sf: 0.06 }),
    LOOPTIJD_DAGEN: 14,         // een echte memecoin gaat na 14 dagen van de beurs (verkopen kan dan nog)
    kosten: KOSTEN.crypto,
    vanafRang: 3,
    NAMEN: Object.freeze(['Pindakaas', 'Stroopwafel', 'Klompje', 'Tulpje', 'Dijkgraaf', 'Haring', 'Bitterbal', 'Kaaskop',
      'Molentje', 'Fietsbel', 'Drop', 'Kroket', 'Grachtje', 'Poffertje', 'Zeehond', 'Hagelslag', 'Klokje', 'Snertje'])
  });

  // Kop van een bericht: grootte in woorden, nooit een getal dat iets voorspelt.
  function grootte(j) {
    var a = Math.abs(j);
    return a < 0.03 ? 'klein' : a < 0.08 ? 'flink' : 'groot';
  }

  // Teksten per sector en richting (minimaal twee per vak; de eindredacteur vult aan tot zes).
  var KOPPEN = Object.freeze({
    staat: { op: ['Rente op staatsleningen zakt', 'Beleggers vluchten naar staatsobligaties'], neer: ['Kabinet leent meer dan verwacht', 'Rente op staatsleningen stijgt'] },
    vastgoed: { op: ['Huren in de grachten stijgen', 'Gracht Vastgoed koopt een blok panden goedkoop'], neer: ['Leegstand in kantoren loopt op', 'Gemeente zet rem op verhuur'] },
    bank: { op: ['Werfstad Bankgroep boekt hogere winst', 'Toezichthouder keurt de bank goed'], neer: ['Werfstad Bankgroep onder vuur om witwassen', 'Grote klant trekt geld weg bij de bank'] },
    energie: { op: ['Gasprijs schiet omhoog', 'Nieuw windpark levert eerder stroom'], neer: ['Storing legt centrale stil', 'Gasprijs zakt hard'] },
    haven: { op: ['Recordaantal containers in de haven', 'Maasoever Overslag wint grote order'], neer: ['Douane verscherpt de controles', 'Staking in de haven'] },
    luchtvaart: { op: ['Vakantievluchten vol geboekt', 'Polderveld krijgt meer landingsrechten'], neer: ['Kerosine wordt duurder', 'Vliegverbod door storm'] },
    horeca: { op: ['Uitgaansleven draait als nooit tevoren', 'Neon opent een nieuwe club'], neer: ['Gemeente sluit clubs eerder', 'Razzia in het uitgaansleven'] },
    techniek: { op: ['Cyberdijk wint grote overheidsorder', 'Nieuwe chip van Cyberdijk verkoopt goed'], neer: ['Datalek bij Cyberdijk', 'Klant zegt contract met Cyberdijk op'] },
    grondstof: { op: ['Onrust op de beurs: goud gezocht', 'Centrale banken kopen goud'], neer: ['Rust op de beurs: goud minder gezocht', 'Grote goudvondst gemeld'] },
    crypto: { op: ['Grote winkelketen neemt OnderCoin aan', 'Beroemde rapper koopt OnderCoin'], neer: ['Beurs voor munten gehackt', 'Toezichthouder waarschuwt voor munten'] },
    auto: { op: ['Auto’s schaars door tekort aan onderdelen', 'Verzamelaars kopen alles op'], neer: ['Veel auto’s te koop na faillissement', 'Nieuwe milieuzone in de stad'] },
    markt: { op: ['Goed nieuws voor de hele beurs', 'Rente omlaag, beurzen omhoog'], neer: ['Grote politieactie in de drie steden', 'Paniek op de beurs'] },
    meme: { op: ['Iedereen praat over {naam}', '{naam} gaat rond op straat'], neer: ['{naam} stort in', 'Makers van {naam} zijn verdwenen'] }
  });
  var GROOTTE_WOORD = Object.freeze({ klein: 'licht', flink: 'flink', groot: 'sterk' });

  // Een kop voor een sprong j op een product (of de hele markt als f null is). n kiest de tekst (0..).
  function kop(f, j, n) {
    var sector = f ? (f.soort === 'memecoin' ? 'meme' : f.sector) : 'markt';
    var lijst = (KOPPEN[sector] || KOPPEN.markt)[j >= 0 ? 'op' : 'neer'];
    var t = lijst[Math.abs(n | 0) % lijst.length].replace('{naam}', f ? f.naam : '');
    var richting = j >= 0 ? 'omhoog' : 'omlaag';
    return (f ? f.naam + ': ' : '') + t + ' (' + GROOTTE_WOORD[grootte(j)] + ' ' + richting + ')';
  }

  function fondsVan(id) { return PER_ID[id] || null; }
  function isCrypto(f) { return f.soort === 'munt' || f.soort === 'memecoin'; }

  // Kolom soort van markt_fonds (schema 001)
  function dbSoort(f) {
    return { obligatie: 'aandeel', aandeel: 'aandeel', grondstof: 'index', munt: 'munt', memecoin: 'memecoin', vastgoed: 'vastgoed', auto: 'auto' }[f.soort];
  }

  // Verwacht rendement per dag (mu + dividend); voor crypto het gewogen gemiddelde over de regimes.
  function rendement(f) {
    var x = f.model;
    if (x.regimes) {
      var w = x.wissel, uit = w.rustig.stier + w.rustig.beer;
      var pr = w.stier.rustig / (w.stier.rustig + uit);   // stier en beer zijn even vaak (gelijke wissels)
      var ps = (1 - pr) / 2;
      return pr * x.regimes.rustig[0] + ps * x.regimes.stier[0] + ps * x.regimes.beer[0];
    }
    return x.mu + (f.dividend || 0);
  }

  // Schommeling per √dag, alles samen (voor "kans op verlies na een week")
  function sigma(f) {
    var x = f.model;
    var sf = x.regimes ? x.regimes.rustig[1] : x.sf;
    return Math.sqrt(sf * sf + Math.pow(x.b * M.SM, 2) + x.sd * x.sd + x.lam * x.js * x.js);
  }

  // Kans op verlies na n dagen, uit het model (normale benadering op de log-prijs, met de kosten van koop en verkoop)
  function kansVerlies(f, dagen) {
    var n = dagen || 7;
    var s = sigma(f) * Math.sqrt(n);
    var mu = (rendement(f) - sigma(f) * sigma(f) / 2) * n - 2 * f.kosten;
    var z = -mu / s;
    // Φ(z) met de benadering van Abramowitz en Stegun 26.2.17
    var t = 1 / (1 + 0.2316419 * Math.abs(z));
    var p = 0.3989423 * Math.exp(-z * z / 2) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return z > 0 ? 1 - p : p;
  }

  return {
    M: M, KOSTEN: KOSTEN, FONDSEN: FONDSEN, MEME: MEME, KOPPEN: KOPPEN,
    fonds: fondsVan, isCrypto: isCrypto, dbSoort: dbSoort, rendement: rendement, sigma: sigma, kansVerlies: kansVerlies,
    grootte: grootte, kop: kop
  };
});
