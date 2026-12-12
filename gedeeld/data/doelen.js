/*
 * gedeeld/data/doelen.js (pakketten M2-06 en M2-07)
 * Dagdoelen, de reeks "Vaste klant", XP-boosts, weekcontracten, kleine gebeurtenissen en het seizoen als data en regels
 * zonder klok en zonder database (ontwerp 01 §2.1 en §9.7, advies 01-spel/06 §3, 03-ui/07 §7 punt 1, FEITEN §1, §3.2, §9).
 *
 * - Dagwissel 05:00 Europe/Amsterdam en de week vanaf maandag 05:00 komen uit gedeeld/tijd.js; hier alleen rekenen op
 *   speldagen als 'JJJJ-MM-DD' (kalenderrekenen in UTC, dus zonder zomer- en wintertijd).
 * - Dagdoelen: 3 per dag voor iedereen uit een pool van 30. Vak 1 klussen, vak 2 de focus die de speler kiest, vak 3
 *   afwisseling. Trekken met hash(speler, dag, vak, ruil): herladen of de klok verzetten geeft dezelfde doelen.
 *   Niet gehaalde doelen tellen nog 2 dagen door (hooguit 6 open). Ruilen per dag uit LID (1 / 2 / 3).
 *   Een doel dat Perfect eist, heeft altijd een alternatief (03-ui/07 §7 punt 1).
 * - Beloningen zijn voor iedereen gelijk; lidmaatschap verandert alleen het aantal keer ruilen en de boosts uit LID.
 * - Reeks: een dag telt als je minstens één dagdoel haalt. 2 pauzedagen per week (maandag tot maandag); pas de derde
 *   gemiste dag in een week halveert de reeks, nooit naar 0. Een behaalde mijlpaal blijft.
 * - Geld uit doelen, reeks, contracten en seizoen samen hooguit PLAFOND_DEEL × I(r) per dag, per week afgerekend
 *   (zie REKENSOM onderaan en server/routes/doelen.js `ruimte`).
 *
 * Bedragen in hele centen via eenheden.centen; I(r), U(r) en X(r) komen uit gedeeld/regels/eenheden.js.
 * Draait in Node en in de browser (OW.data.doelen). Geen DOM.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak(wortel);
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.data = wortel.OW.data || {};
    wortel.OW.data.doelen = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function (wortel) {
  'use strict';

  function isNode() { return typeof module === 'object' && module && module.exports && typeof require === 'function'; }
  function neem(naam) { return isNode() ? require('../regels/' + naam) : wortel.OW.regels[naam]; }
  function E() { return neem('eenheden'); }
  function TIJD() { return isNode() ? require('../tijd') : wortel.OW.tijd; }

  var MIN = 60000, UUR = 60 * MIN, DAG = 24 * UUR;

  // ---------------------------------------------------------------- vaste getallen

  var G = Object.freeze({
    DOELEN_PER_DAG: 3,               // FEITEN §9
    STAPEL_DAGEN: 2,                 // niet gehaald: nog 2 dagen open (06 §3.2)
    OPEN_MAX: 6,                     // hooguit 6 open doelen
    // beloning per dagdoel en voor alle drie (01 §2.1, b01 §12)
    DOEL_I: 0.02, DOEL_X: 40, DOEL_PUNTEN: 10,
    ALLE_I: 0.04, ALLE_PUNTEN: 10,
    // moeilijkheid: n = basis × (1 + 0,25 × T), T = floor(rang / 5) (06 §3.2)
    TRAP_PER: 5, TRAP_DEEL: 0.25,
    // reeks (06 §3.3)
    PAUZE_PER_WEEK: 2,
    // XP-boost (FEITEN §3.2): +25% klus-XP, 30 minuten; aantal per lidmaatschap uit LID.xpBoost
    BOOST_DEEL: 0.25, BOOST_MS: 30 * MIN, BOOST_REEKS_VANAF: 3,
    // contracten (01 §2.1, b01 §12, FEITEN §9)
    CONTRACT_AANBOD: 5, CONTRACT_KIES: 3, CONTRACT_DOOR_WEKEN: 1,
    CONTRACT_I: 0.15, CONTRACT_X: 400, CONTRACT_PUNTEN: 60, CONTRACT_ALLE_PUNTEN: 40,
    // kleine gebeurtenissen (01 §9.7, FEITEN §9): 2 per dag, 6 uur vooraf, 4 uur lang
    KLEIN_PER_DAG: 2, KLEIN_VOORAF_MS: 6 * UUR, KLEIN_DUUR_MS: 4 * UUR, EFFECT_MAX: 0.5,
    // seizoen (FEITEN §1, 06 §3.6): 8 weken, 50 treden van 60 punten, inhaalbonus
    SEIZOEN_WEKEN: 8, TREDEN: 50, TREDE_PUNTEN: 60, INHAAL_PER_WEEK: 5, INHAAL_FACTOR: 2,
    // het geld uit alle doelen samen: hooguit 15% van het daginkomen I(r) (01 §2.1, 06 §1 regel d en §6 punt 3)
    PLAFOND_DEEL: 0.15
  });

  // eerste seizoen: maandag 4 januari 2027, 05:00 Amsterdam (data vooraf bekend; daarvoor tellen de nummers terug)
  // seizoensdata: gedeeld/tijd.js (seizoen, SEIZOEN_EERSTE)
  var THEMA = Object.freeze(['Haven', 'Grachten', 'Dom']);

  // ---------------------------------------------------------------- hulp

  // FNV-1a, 32 bits: zelfde uitkomst in Node en browser
  function hash(s) {
    var h = 0x811c9dc5;
    s = String(s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h >>> 0;
  }

  // speldagen 'JJJJ-MM-DD' als dagnummer (dagen sinds 1970-01-01) en terug
  function dagNr(dag) { var p = String(dag).split('-'); return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / DAG); }
  function nrDag(n) {
    var d = new Date(n * DAG);
    var pad = function (x) { return (x < 10 ? '0' : '') + x; };
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }
  function plusDagen(dag, n) { return nrDag(dagNr(dag) + n); }
  // maandag van de week van een speldag (de week begint maandag 05:00, dus de maandag-speldag)
  function maandag(dag) { var n = dagNr(dag); var wd = (new Date(n * DAG).getUTCDay() + 6) % 7; return nrDag(n - wd); }

  function trap(rang) { return Math.max(0, Math.floor((rang || 0) / G.TRAP_PER)); }
  function schaal(basis, rang) { return Math.max(1, Math.round(basis * (1 + G.TRAP_DEEL * trap(rang)))); }

  // ---------------------------------------------------------------- dagdoelen: de pool van 30 (06 §3.2)
  //
  // meter: wat de server telt (server/routes/doelen.js METERS); null = nog niet te meten, wordt niet getrokken.
  // n: aantal bij T = 0; bij een geldbedrag is n een factor van U(r) en geldt het bedrag in centen (geld: true).
  // vanaf: { rang, zaak, tier } wanneer het doel getrokken mag worden.
  // alt: een tweede weg naar hetzelfde doel (verplicht als het doel Perfect eist).

  function doel(id, focus, tekst, meter, n, vanaf, extra) {
    var d = { id: id, focus: focus, tekst: tekst, meter: meter, n: n, vanaf: vanaf || {} };
    if (extra) Object.keys(extra).forEach(function (k) { d[k] = extra[k]; });
    return Object.freeze(d);
  }

  var FOCUS = Object.freeze(['klussen', 'autos', 'dealen', 'familie', 'training', 'wit']);

  var POOL = Object.freeze([
    doel('klus_n', 'klussen', 'Doe {n} geslaagde klussen', 'klus_gelukt', 8),
    doel('klus_zwaar', 'klussen', 'Doe {n} klussen van je eigen rang of hoger', 'klus_zwaar', 3),
    doel('klus_schoon', 'klussen', 'Haal {n} keer Perfect bij een klus, of doe {alt} klussen', 'klus_perfect', 2, null,
      { alt: Object.freeze({ meter: 'klus_gedaan', n: 6 }) }),
    doel('klus_soort', 'klussen', 'Doe {n} geslaagde inbraken', 'klus_kraak', 3, { rang: 2 }),
    doel('klus_fraude', 'klussen', 'Doe {n} fraudeklussen zonder aangifte', 'klus_fraude', 3, { rang: 1 }),
    doel('klus_buit', 'klussen', 'Haal samen {bedrag} buit binnen met klussen', 'klus_buit', 0.4, null, { geld: true }),
    doel('klus_nieuw', 'afwisseling', 'Probeer een klus die je nog nooit hebt gedaan', 'klus_nieuw', 1),
    doel('klus_plek', 'afwisseling', 'Doe 2 klussen in Rotterdam en 2 in Utrecht', null, 4, { rang: 2 }),
    doel('vlucht', 'klussen', 'Ontsnap een keer aan de politie', null, 1),
    doel('koel', 'afwisseling', 'Breng je hitte van boven 40 terug naar onder 10', null, 1),
    doel('auto_steel', 'autos', 'Steel {n} auto’s', null, 3, { rang: 3 }),
    doel('auto_zeld', 'autos', 'Steel een auto van zeldzaam of hoger', null, 1, { rang: 4 }),
    doel('auto_lever', 'autos', 'Lever {n} auto’s af of verkoop ze', 'auto_lever', 2, { rang: 3 }),
    doel('auto_nieuw', 'autos', 'Voeg een nieuw model toe aan je collectie', null, 1, { rang: 3 }),
    doel('deal_verkoop', 'dealen', 'Verkoop {n} keer aan klanten op straat', 'deal', 5, { rang: 2 }),
    doel('deal_afspraak', 'dealen', 'Rond 2 afspraken af voordat ze verlopen', null, 2, { rang: 2 }),
    doel('deal_buurt', 'dealen', 'Verkoop in 3 verschillende buurten', null, 3, { rang: 2 }),
    doel('fam_missie', 'familie', 'Haal {n} familieklussen', null, 2, { rang: 2 }),
    doel('fam_eer', 'familie', 'Verdien {n} eer voor je familie', null, 40, { rang: 2 }),
    doel('fam_auto', 'familie', 'Lever een auto af bij je familie', null, 1, { rang: 3 }),
    doel('train_1', 'training', 'Rond {n} trainingen af', 'training', 2, { rang: 1 }),
    doel('train_spel', 'training', 'Haal een training met minigame', null, 1, { rang: 1 }),
    doel('relax', 'training', 'Neem een keer rust', null, 1, { rang: 1 }),
    doel('wit_klusje', 'wit', 'Rond {n} diensten van je baantje af', 'klusje', 3),
    doel('wit_was', 'wit', 'Was {bedrag} zwart geld wit', 'witwas', 0.3, { rang: 2 }, { geld: true }),
    doel('zaak_innen', 'wit', 'Haal de opbrengst op bij {n} van je zaken', 'zaak_uniek', 2, { rang: 2, zaak: 2 }),
    doel('bank_rente', 'wit', 'Zet {bedrag} op je spaarrekening', 'bank_stort', 1, { rang: 2 }, { geld: true }),
    doel('hit_1', 'afwisseling', 'Voer een huurmoord uit', 'huurmoord', 1, { rang: 10 }),
    doel('stad_missie', 'afwisseling', 'Doe een missie in de Pixelstad', null, 1, { tier: 1 }),
    doel('stad_rit', 'autos', 'Breng een gestolen auto in de Pixelstad naar de loods', null, 1, { tier: 1 })
  ]);
  var POOL_ID = Object.create(null);
  POOL.forEach(function (d) { POOL_ID[d.id] = d; });

  // mag dit doel voor deze speler getrokken worden? sp = { rang, tier (0-2), zaken }
  function magDoel(d, sp) {
    if (!d.meter) return false;
    var v = d.vanaf;
    if (v.rang != null && (sp.rang || 0) < v.rang) return false;
    if (v.tier != null && (sp.tier || 0) < v.tier) return false;
    if (v.zaak != null && (sp.zaken || 0) < v.zaak) return false;
    return true;
  }

  // het aantal dat het doel vraagt (centen bij een geldbedrag), en het alternatief
  function doelN(d, rang) {
    if (d.geld) return E().centen(Math.round(d.n * E().U(rang) / 100) * 100);   // ronde euro’s
    return schaal(d.n, rang);
  }
  function doelAltN(d, rang) { return d.alt ? schaal(d.alt.n, rang) : null; }

  // tekst zoals de speler hem ziet; euro(centen) geeft '€ 1.234' (gedeeld/teksten/regels.js bedrag)
  function doelTekst(d, n, altN, euro) {
    return d.tekst.replace('{n}', String(n)).replace('{alt}', String(altN))
      .replace('{bedrag}', euro ? euro(n) : String(n));
  }

  /*
   * Trek het doel voor één vak. sp = { id, rang, tier, zaken, focus, recent: [ids van de laatste 3 dagen] }.
   * al = ids die al open staan (vandaag of gestapeld), die komen niet nog eens. ruil = hoeveelste ruil van dit vak (0 = eerst).
   * Vak 1 klussen, vak 2 de focus van de speler (anders klussen), vak 3 afwisseling: iets wat je de laatste 3 dagen niet had.
   */
  function trek(sp, dag, vak, al, ruil) {
    var kan = POOL.filter(function (d) { return magDoel(d, sp) && (al || []).indexOf(d.id) < 0; });
    var focus = FOCUS.indexOf(sp.focus) >= 0 ? sp.focus : 'klussen';
    var lijst;
    if (vak === 1) lijst = kan.filter(function (d) { return d.focus === 'klussen'; });
    else if (vak === 2) lijst = kan.filter(function (d) { return d.focus === focus; });
    else {
      var recent = sp.recent || [];
      lijst = kan.filter(function (d) { return d.focus !== 'klussen' && recent.indexOf(d.id) < 0; });
      if (!lijst.length) lijst = kan.filter(function (d) { return recent.indexOf(d.id) < 0; });
    }
    if (!lijst.length) lijst = kan;          // focus zonder meetbare doelen (familie): een ander doel
    if (!lijst.length) return null;
    return lijst[hash(sp.id + ':' + dag + ':' + vak + ':' + (ruil || 0)) % lijst.length];
  }

  // ---------------------------------------------------------------- beloningen (voor iedereen gelijk)

  function beloningDoel(rang) {
    return { geld: E().centen(G.DOEL_I * E().I(rang)), xp: Math.round(G.DOEL_X * E().X(rang)), punten: G.DOEL_PUNTEN };
  }
  function beloningAlle(rang) { return { geld: E().centen(G.ALLE_I * E().I(rang)), xp: 0, punten: G.ALLE_PUNTEN }; }
  function beloningContract(rang) {
    return { geld: E().centen(G.CONTRACT_I * E().I(rang)), xp: Math.round(G.CONTRACT_X * E().X(rang)), punten: G.CONTRACT_PUNTEN };
  }
  // geldplafond per week (7 dagen × PLAFOND_DEEL × I(r))
  function plafondWeek(rang) { return E().centen(7 * G.PLAFOND_DEEL * E().I(rang)); }

  // ---------------------------------------------------------------- reeks "Vaste klant"

  // mijlpalen: eenmalig en blijvend (01 §2.1); soort 'boost' geeft een reeksboost, 'geld' × I(r) wit, de rest is
  // inhoud zonder geld (kleur, kleding, titel en rand) die het profiel en de kleding later tonen.
  var MIJLPALEN = Object.freeze([
    Object.freeze({ dagen: 3, soort: 'boost' }),
    Object.freeze({ dagen: 7, soort: 'kleur' }),
    Object.freeze({ dagen: 14, soort: 'geld', I: 0.3 }),
    Object.freeze({ dagen: 30, soort: 'kleding', zeldzaamheid: 'zeldzaam' }),
    Object.freeze({ dagen: 60, soort: 'titel' }),
    Object.freeze({ dagen: 100, soort: 'titel' }),
    Object.freeze({ dagen: 200, soort: 'titel' }),
    Object.freeze({ dagen: 365, soort: 'titel' })
  ]);

  /*
   * De reeks uit de speldagen waarop een dagdoel gehaald werd. dagen: lijst 'JJJJ-MM-DD'; vandaag: de speldag nu.
   * Vandaag telt mee als hij er al in staat; nog niet gehaald is vandaag nog geen gemiste dag.
   * Geeft { lengte, beste, pauzeOver (vrije dagen die deze week nog over zijn), gemistDezeWeek, weken: [maandagen met een
   * reeksdag terwijl de reeks minstens BOOST_REEKS_VANAF was] }.
   */
  function reeks(dagen, vandaag) {
    var set = Object.create(null);
    var eerste = null;
    (dagen || []).forEach(function (d) { if (d <= vandaag) { set[d] = true; if (!eerste || d < eerste) eerste = d; } });
    var uit = { lengte: 0, beste: 0, gemistDezeWeek: 0, pauzeOver: G.PAUZE_PER_WEEK, weken: [], dagen: [] };
    // dagen: de laatste 7 speldagen tot en met vandaag, oudste eerst: {dag, stand} met stand 'gedaan', 'pauze' (gemist maar
    // binnen de pauzedagen van die week), 'gemist', 'open' (vandaag nog niet) of 'leeg' (voor je eerste dag)
    var stand = Object.create(null);
    var laatste7 = function () {
      var e = dagNr(vandaag), l = [];
      for (var k = e - 6; k <= e; k++) { var dd = nrDag(k); l.push({ dag: dd, stand: stand[dd] || (set[dd] ? 'gedaan' : dd === vandaag ? 'open' : 'leeg') }); }
      return l;
    };
    if (!eerste) { uit.dagen = laatste7(); return uit; }
    var gemist = Object.create(null);
    var weken = Object.create(null);
    var eind = dagNr(vandaag);
    for (var n = dagNr(eerste); n <= eind; n++) {
      var d = nrDag(n), wk = maandag(d);
      if (set[d]) {
        stand[d] = 'gedaan';
        uit.lengte++;
        if (uit.lengte >= G.BOOST_REEKS_VANAF) weken[wk] = true;
      } else if (n < eind) {
        gemist[wk] = (gemist[wk] || 0) + 1;
        stand[d] = gemist[wk] <= G.PAUZE_PER_WEEK ? 'pauze' : 'gemist';
        if (gemist[wk] === G.PAUZE_PER_WEEK + 1 && uit.lengte > 0) uit.lengte = Math.max(1, Math.floor(uit.lengte / 2));
      }
      if (uit.lengte > uit.beste) uit.beste = uit.lengte;
    }
    var deze = maandag(vandaag);
    uit.gemistDezeWeek = gemist[deze] || 0;
    uit.pauzeOver = Math.max(0, G.PAUZE_PER_WEEK - uit.gemistDezeWeek);
    uit.weken = Object.keys(weken).sort();
    uit.dagen = laatste7();
    return uit;
  }

  // ---------------------------------------------------------------- weekcontracten
  //
  // Opdrachtgevers uit 01 §2.1. Elk contract 2 of 3 delen; n bij T = 0, geschaald met de rangtrap.

  var OPDRACHTGEVERS = Object.freeze(['Ome Joop', 'Kees', 'Madame Lin', 'Sjaak', 'Advocaat Brouwer']);

  function deel(meter, n, tekst, extra) {
    var d = { meter: meter, n: n, tekst: tekst };
    if (extra) Object.keys(extra).forEach(function (k) { d[k] = extra[k]; });
    return Object.freeze(d);
  }
  function contract(id, naam, van, rang, delen) {
    return Object.freeze({ id: id, naam: naam, opdrachtgever: van, rang: rang, delen: Object.freeze(delen) });
  }

  var CONTRACTEN = Object.freeze([
    contract('straatwerk', 'Straatwerk', 'Ome Joop', 0, [
      deel('klus_gelukt', 20, '{n} geslaagde klussen'), deel('klus_goed', 5, '{n} klussen met Goed of beter')]),
    contract('vakman', 'Vakman', 'Ome Joop', 1, [
      deel('klus_goed', 10, '{n} klussen met Goed of beter'), deel('training', 3, '{n} trainingen afgerond')]),
    contract('buitjager', 'Buitjager', 'Madame Lin', 0, [
      deel('klus_buit', 3, '{bedrag} buit uit klussen', { geld: true }), deel('klus_gelukt', 10, '{n} geslaagde klussen')]),
    contract('nieuwsgierig', 'Nieuwsgierig', 'Madame Lin', 0, [
      deel('klus_nieuw', 2, '{n} klussen die je nog nooit deed'), deel('klus_gedaan', 15, '{n} klussen gespeeld')]),
    contract('klusjesman', 'Harde werker', 'Kees', 0, [
      deel('klusje', 6, '{n} diensten van je baantje'), deel('klus_gelukt', 10, '{n} geslaagde klussen')]),
    contract('schoon_schip', 'Schoon schip', 'Kees', 2, [
      deel('klus_gelukt', 30, '{n} geslaagde klussen'), deel('witwas_n', 5, '{n} keer witwassen')]),
    contract('papierwerk', 'Papierwerk', 'Kees', 1, [
      deel('klus_fraude', 6, '{n} fraudeklussen zonder aangifte'), deel('klus_goed', 4, '{n} klussen met Goed of beter')]),
    contract('havenlogistiek', 'Havenlogistiek', 'Sjaak', 3, [
      deel('klus_smokkel', 6, '{n} geslaagde smokkelklussen'), deel('auto_lever', 4, '{n} auto’s afgeleverd of verkocht')]),
    contract('krachtpatser', 'Krachtpatser', 'Sjaak', 3, [
      deel('klus_geweld', 6, '{n} geslaagde klussen met geweld'), deel('training', 2, '{n} trainingen afgerond')]),
    contract('grachtengordel', 'Grachtenring', 'Madame Lin', 2, [
      deel('klus_kraak', 5, '{n} geslaagde inbraken'), deel('klus_boven', 1, '{n} klus boven je rang')]),
    contract('straatnetwerk', 'Straatnetwerk', 'Ome Joop', 2, [
      deel('deal', 25, '{n} verkopen op straat'), deel('klus_gelukt', 10, '{n} geslaagde klussen')]),
    contract('onzichtbaar', 'Onzichtbaar', 'Advocaat Brouwer', 0, [
      deel('klus_vrij', 15, '{n} klussen zonder opgepakt te worden'), deel('klus_goed', 5, '{n} klussen met Goed of beter')]),
    contract('rentenier', 'Rentenier', 'Advocaat Brouwer', 2, [
      deel('zaak_kas', 4, '{n} keer de opbrengst van een zaak opgehaald', { zaak: 1 }), deel('bank_stort', 2, '{bedrag} op je spaarrekening', { geld: true })]),
    contract('grote_vis', 'Grote vis', 'Advocaat Brouwer', 12, [
      deel('huurmoord', 2, '{n} huurmoorden'), deel('klus_boven', 1, '{n} klus boven je rang')])
  ]);
  var CONTRACT_ID = Object.create(null);
  CONTRACTEN.forEach(function (c) { CONTRACT_ID[c.id] = c; });

  function magContract(c, sp) {
    if ((sp.rang || 0) < c.rang) return false;
    for (var i = 0; i < c.delen.length; i++) if (c.delen[i].zaak && (sp.zaken || 0) < c.delen[i].zaak) return false;
    return true;
  }

  function deelN(d, rang) {
    if (d.geld) return E().centen(Math.round(d.n * E().U(rang) / 100) * 100);
    return schaal(d.n, rang);
  }

  // de 5 aanbiedingen van een week, op volgorde van een vaste hash (zelfde speler en week = zelfde aanbod)
  function aanbod(sp, week) {
    var kan = CONTRACTEN.filter(function (c) { return magContract(c, sp); });
    return kan.map(function (c) { return { c: c, h: hash(sp.id + ':' + week + ':' + c.id) }; })
      .sort(function (a, b) { return a.h - b.h || (a.c.id < b.c.id ? -1 : 1); })
      .slice(0, G.CONTRACT_AANBOD).map(function (x) { return x.c; });
  }

  // ---------------------------------------------------------------- kleine gebeurtenissen (01 §9.7)
  //
  // Twee per speldag: één die begint tussen 10:00 en 13:00, één tussen 17:00 en 20:00 (Amsterdam), elk 4 uur, 6 uur
  // vooraf in de nieuwsbalk. Welke, waar en hoe laat volgt uit hash(dag): elke server plant dezelfde.
  // effect: wat er anders is; max +50% (EFFECT_MAX). De routes van klus, markt en dealen lezen het effect zelf.

  var STADSDELEN = Object.freeze(['ams', 'utr', 'rdam']);
  var KLEIN = Object.freeze([
    Object.freeze({ id: 'razzia', naam: 'Razzia', tekst: 'Razzia in {deel}: hitte loopt daar anderhalf keer zo snel op.', effect: { hitte: 0.5 }, deel: true }),
    Object.freeze({ id: 'transport', naam: 'Transport op de Ring', tekst: 'Transport op de Ring: een extra klus met één poging en anderhalf keer de buit.', effect: { buit: 0.5, pogingen: 1 } }),
    Object.freeze({ id: 'stroomstoring', naam: 'Stroomstoring', tekst: 'Stroomstoring in {deel}: inbraken hebben daar 5 punten meer kans.', effect: { kans: 5, soort: 'kraak' }, deel: true }),
    Object.freeze({ id: 'feestavond', naam: 'Feestavond', tekst: 'Feestavond in {deel}: dealprijzen 20% hoger.', effect: { dealprijs: 0.2 }, deel: true }),
    Object.freeze({ id: 'beurspaniek', naam: 'Beurspaniek', tekst: 'Beurspaniek: één sector zakt 8% en herstelt in 2 dagen.', effect: { koers: -0.08 } }),
    Object.freeze({ id: 'grote_vangst', naam: 'Grote vangst', tekst: 'Grote vangst: wie bij smokkel wordt opgepakt, zit anderhalf keer zo lang.', effect: { cel: 0.5, soort: 'smokkel' } }),
    Object.freeze({ id: 'veiling', naam: 'Veiling', tekst: 'Veiling: bied met wit geld op een kledingstuk dat later terugkomt.', effect: { veiling: true } }),
    Object.freeze({ id: 'havenstaking', naam: 'Havenstaking', tekst: 'Havenstaking: smokkelbuit 15% hoger, Maasoever Overslag 5% lager.', effect: { buit: 0.15, soort: 'smokkel', koers: -0.05, fonds: 'MOS' } })
  ]);
  var DEEL_NAAM = Object.freeze({ ams: 'Amsterdam', utr: 'Utrecht', rdam: 'Rotterdam' });

  // de twee kleine gebeurtenissen van een speldag: [{ ref, soort, deel, startUur, ... }] met tijden via tijd.js
  function kleinVanDag(dag) {
    var h = hash('klein:' + dag);
    var a = h % KLEIN.length;
    var b = (a + 1 + (Math.floor(h / KLEIN.length) % (KLEIN.length - 1))) % KLEIN.length;
    var uren = [10 + (Math.floor(h / 64) % 4), 17 + (Math.floor(h / 256) % 4)];
    var p = String(dag).split('-');
    return [KLEIN[a], KLEIN[b]].map(function (k, i) {
      var deel = k.deel ? STADSDELEN[(Math.floor(h / 1024) + i) % STADSDELEN.length] : null;
      var start = TIJD().opWandklok(+p[0], +p[1], +p[2], uren[i]);
      return {
        ref: dag + ':' + (i + 1), soort: k.id, naam: k.naam, deel: deel,
        tekst: k.tekst.replace('{deel}', deel ? DEEL_NAAM[deel] : ''),
        effect: k.effect, start: start, eind: start + G.KLEIN_DUUR_MS, aangekondigd: start - G.KLEIN_VOORAF_MS
      };
    });
  }

  // weekritme (06 §3.5): wat er elke week op vaste momenten anders is
  var WEEKRITME = Object.freeze([
    Object.freeze({ id: 'nieuwe_week', naam: 'Nieuwe week', wd: 1, tekst: 'Nieuwe contracten staan klaar.', effect: {} }),
    Object.freeze({ id: 'marktdag', naam: 'Marktdag', wd: 3, tekst: 'Marktdag: heling en dealen 15% meer opbrengst.', effect: { heling: 0.15, dealprijs: 0.15 } }),
    Object.freeze({ id: 'uitgaansavond', naam: 'Uitgaansavond', wd: 5, vanUur: 18, totUur: 27, tekst: 'Uitgaansavond: zakkenrollen en dealen 20% meer buit, hitte 20% hoger.', effect: { buit: 0.2, hitte: 0.2 } }),
    Object.freeze({ id: 'rustdag', naam: 'Rustdag', wd: 7, tekst: 'Rustdag: training 25% goedkoper.', effect: { training: -0.25 } })
  ]);

  // de weekritme-gebeurtenis(sen) van een speldag met begin en eind (ms)
  function weekritmeVanDag(dag) {
    var n = dagNr(dag), wd = (new Date(n * DAG).getUTCDay() + 6) % 7 + 1;
    var p = String(dag).split('-');
    return WEEKRITME.filter(function (w) { return w.wd === wd; }).map(function (w) {
      var van = TIJD().opWandklok(+p[0], +p[1], +p[2], w.vanUur == null ? TIJD().WISSEL_UUR : w.vanUur);
      var tot = TIJD().opWandklok(+p[0], +p[1], +p[2], w.totUur == null ? 24 + TIJD().WISSEL_UUR : w.totUur);
      return { ref: dag + ':' + w.id, soort: w.id, naam: w.naam, tekst: w.tekst, effect: w.effect, start: van, eind: tot, aangekondigd: van - 7 * DAG };
    });
  }

  // ---------------------------------------------------------------- seizoen (8 weken, data vooraf bekend)


  // seizoen op tijdstip ms: { nr (1 = het eerste; ervoor 0, −1, ...), begin, eind, week (1-8), naam }
  function seizoen(ms) {
    var s = TIJD().seizoen(ms);                                         // één plek: gedeeld/tijd.js
    return { nr: s.nr, begin: s.begin, eind: s.eind, week: s.week, naam: seizoenNaam(s.nr, s.begin) };
  }

  function seizoenNaam(nr, begin) {
    var d = TIJD().delen(begin + 12 * UUR + 4 * 7 * DAG);               // midden van het seizoen
    var tijd = d.m === 12 || d.m <= 2 ? 'winter' : d.m <= 5 ? 'voorjaar' : d.m <= 8 ? 'zomer' : 'najaar';
    var thema = THEMA[((nr - 1) % THEMA.length + THEMA.length) % THEMA.length];
    return thema + tijd + ' ' + d.j;
  }

  // punten erbij met de inhaalbonus: wie achterloopt (treden < (week − 1) × 5) krijgt dubbel tot hij bij is
  function seizoenPunten(punten, puntenNu, week) {
    var treden = Math.floor(puntenNu / G.TREDE_PUNTEN);
    var verwacht = Math.max(0, week - 1) * G.INHAAL_PER_WEEK;
    if (treden >= verwacht) return punten;
    var tekort = verwacht * G.TREDE_PUNTEN - puntenNu;                  // punten tot de inhaalgrens
    var dubbel = Math.min(punten, Math.ceil(tekort / G.INHAAL_FACTOR));
    return dubbel * G.INHAAL_FACTOR + (punten - dubbel);
  }

  /*
   * Beloning van trede t (1-50). Eén spoor, voor iedereen gelijk, geen betaald spoor.
   * Treden 5, 10, ..., 30: 0,1 × I(r) wit (samen 0,6 × I(r)); de andere treden tot 30 kleding of kleur; 31-50 cosmetica,
   * 50 de seizoenstitel. Het geld is kleiner dan 01 §2.1 (2 × I(r)) zodat alles samen binnen PLAFOND_DEEL blijft
   * (REKENSOM); voorgelegd aan de integrator.
   */
  var TREDE_GELD_ELKE = 5, TREDE_GELD_TOT = 30, TREDE_I = 0.1;
  function trede(t, rang) {
    if (!(t >= 1 && t <= G.TREDEN)) return null;
    if (t <= TREDE_GELD_TOT && t % TREDE_GELD_ELKE === 0) return { trede: t, soort: 'geld', geld: E().centen(TREDE_I * E().I(rang)) };
    if (t === G.TREDEN) return { trede: t, soort: 'titel', geld: 0 };
    if (t <= TREDE_GELD_TOT) return { trede: t, soort: t % 2 ? 'kleur' : 'kleding', geld: 0 };
    return { trede: t, soort: t % 2 ? 'rand' : 'kleur', geld: 0 };
  }

  // ---------------------------------------------------------------- de rekensom (als deel van I(r) per dag)
  //
  // Wie alles haalt: 3 doelen + alle drie elke dag, 3 contracten per week, het seizoensgeld over 8 weken, en de
  // reeksmijlpaal van 14 dagen één keer. Het plafond (PLAFOND_DEEL per dag, per week afgerekend) begrenst de rest.
  var REKENSOM = (function () {
    var dag = G.DOELEN_PER_DAG * G.DOEL_I + G.ALLE_I;                                   // 0,10
    var contract = G.CONTRACT_KIES * G.CONTRACT_I / 7;                                  // 0,0643
    var seizoenGeld = (TREDE_GELD_TOT / TREDE_GELD_ELKE) * TREDE_I / (G.SEIZOEN_WEKEN * 7);   // 0,0107
    var reeks14 = 0.3 / (G.SEIZOEN_WEKEN * 7);                                          // eenmalig, over een seizoen
    var gewoon = (5 * dag + G.CONTRACT_KIES * G.CONTRACT_I) / 7 + seizoenGeld;          // 5 van de 7 dagen
    return Object.freeze({
      dagdoelen: dag, contracten: contract, seizoen: seizoenGeld, reeksEenmalig: reeks14,
      alles: dag + contract + seizoenGeld + reeks14, gewoneSpeler: gewoon, plafond: G.PLAFOND_DEEL
    });
  })();

  return Object.freeze({
    G: G, FOCUS: FOCUS, POOL: POOL, MIJLPALEN: MIJLPALEN, OPDRACHTGEVERS: OPDRACHTGEVERS, CONTRACTEN: CONTRACTEN,
    KLEIN: KLEIN, WEEKRITME: WEEKRITME, STADSDELEN: STADSDELEN, REKENSOM: REKENSOM,
    hash: hash, dagNr: dagNr, nrDag: nrDag, plusDagen: plusDagen, maandag: maandag, trap: trap, schaal: schaal,
    doel: function (id) { return POOL_ID[id] || null; }, magDoel: magDoel, doelN: doelN, doelAltN: doelAltN,
    doelTekst: doelTekst, trek: trek,
    beloningDoel: beloningDoel, beloningAlle: beloningAlle, beloningContract: beloningContract, plafondWeek: plafondWeek,
    reeks: reeks,
    contract: function (id) { return CONTRACT_ID[id] || null; }, magContract: magContract, deelN: deelN, aanbod: aanbod,
    kleinVanDag: kleinVanDag, weekritmeVanDag: weekritmeVanDag,
    seizoen: seizoen, seizoenNaam: seizoenNaam, seizoenPunten: seizoenPunten, trede: trede
  });
});
