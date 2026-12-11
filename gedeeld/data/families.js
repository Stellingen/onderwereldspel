/*
 * gedeeld/data/families.js (pakket M2-08, gat G2)
 * De twaalf families (FEITEN §7.6), de periode van 48 uur, de stand, de slag als puntentelling, de stoelen en de
 * familiekas (ontwerp 01 §11 versie 2, advies 01-spel/08 §3.2 tot §3.5).
 *
 * - Families heten naar wat ze doen, nooit naar afkomst of een echte wijk (besluit J). De ids blijven die van FEITEN.
 * - Periode: 48 uur van 20:00 tot 20:00 Amsterdam; de oorlog loopt in de laatste 24 uur; 3 slagen per speler.
 * - Stand per periode (advies §3.3): macht(P+1) = 0,5 × macht(P) + 0,5 × (basis + ruis) + bijdrage,
 *   basis = 40 + 3,5 × f, ruis in [−28, 28] uit een geheim zaad van de server, bijdrage = 30 × S / (S + 40) met
 *   S = Σ over spelers min(9, slagpunten). Een grote familie kan de rest dus niet wegdrukken.
 * - Slag: 6 rondes. De server geeft het zaad; daaruit volgen per ronde het signaal en de reactie van de tegenpartij. De
 *   browser stuurt de tikmomenten, de server speelt na met dezelfde functie (speelNa). Winst 3 punten, gelijk 1, verlies 0.
 *   Een verloren slag kost niets behalve de energie bij het begin: geen geld, geen bezit, geen lidmaatschap.
 * - Beloning in W van de toegangsrang rT van de familie (01 §11): plek 1/2/3 per periode 40 / 20 / 10 × W(rT) × en(rT),
 *   alleen voor wie die periode een slag speelde. Gelijk voor iedereen: lidmaatschap verandert niets aan de opbrengst.
 * - Familiekas: 2% van de buit van leden; 30% daarvan gaat meteen op aan omkoping (put), de rest gaat bij de wissel naar
 *   de tien leden met de meeste eer, naar verhouding van hun eer.
 * - Stoelen: 1 Baas en 2 Onderbazen; leeg = computerbaas. Baas via een duel tegen het vastgelegde profiel, daarna 24 uur
 *   beschermd; verval na 5 (Baas) of 3 (Onderbaas) dagen weg; account minstens 7 dagen oud.
 *
 * Alle bedragen in hele centen. Draait in Node en in de browser (OW.data.families). Geen DOM.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak(wortel);
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.data = wortel.OW.data || {};
    wortel.OW.data.families = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function (wortel) {
  'use strict';

  var inNode = typeof module === 'object' && module && module.exports && typeof require === 'function';
  function regel(naam) { return inNode ? require('../regels/' + naam) : wortel.OW.regels[naam]; }
  function tijd() { return inNode ? require('../tijd') : wortel.OW.tijd; }

  var UUR = 3600 * 1000, DAG = 24 * UUR;

  var F = Object.freeze({
    PERIODE_UUR: 20,              // periode wisselt om 20:00 Amsterdam
    PERIODE_DAGEN: 2,             // 48 uur (TIMERS.familiePeriode)
    SLAGEN: 3,                    // per speler per periode
    SLAG_ENERGIE: 15,
    SLAG_DUUR_MS: 5 * 60 * 1000,  // geen einde binnen 5 minuten: verloren (0 punten, verder niets)
    RONDES: 6,
    PUNTEN: Object.freeze({ winst: 3, gelijk: 1, verlies: 0 }),
    PUNTEN_MAX: 9,                // per speler per periode in de stand
    BASIS: 40, BASIS_STAP: 3.5, RUIS: 28, NAIJL: 0.5,
    BIJDRAGE_MAX: 30, BIJDRAGE_HALF: 40,
    PLEK_W: Object.freeze([40, 20, 10]),
    // eer
    EER_SLAG: Object.freeze({ winst: 30, gelijk: 15, verlies: 5 }),
    EER_KLUS: 2, EER_KLUS_DAG: 20,
    // familiekas
    AFDRACHT: 0.02, PUT: 0.30, KAS_TOP: 10,
    // stoelen
    STOELEN: Object.freeze(['baas', 'onder1', 'onder2']),
    STOEL_RANG: 15,               // Rechterhand: "Onderbaas-stoel" (FEITEN §2)
    STOEL_ACCOUNT_DAGEN: 7,
    BAAS_WEG_DAGEN: 5, ONDER_WEG_DAGEN: 3,
    BESCHERMD_MS: 24 * UUR,
    DUELS_PER_DAG: 1,
    GHOST_MAX: 5,                 // een perfecte ronde van 6 verslaat elke zittende Baas
    WISSELEN_MS: 7 * DAG          // TIMERS.familieWisselen
  });

  /*
   * Extra eisen van vier families (FEITEN §7.6, goedgekeurd door de eigenaar op 11 dec): eenvoudig, eerlijk, voor gratis
   * spelers haalbaar rond de dag waarop ze de rang halen, en alleen wat de server zelf al bijhoudt. Lidmaatschap verandert
   * niets aan een eis.
   *   klussen   zoveel klussen afgerond (klus_ticket, soort klus, status klaar)
   *   dagen     je account is minstens zoveel dagen oud (accounts.gemaakt_op)
   *   gewassen  in totaal minstens I × I(rT) aan wit geld uit witwassen ontvangen (witwas.uit), rT = rang van de familie
   */
  var EISEN = Object.freeze({
    schaduw: Object.freeze([Object.freeze({ soort: 'klussen', aantal: 250 })]),
    nachtwacht: Object.freeze([Object.freeze({ soort: 'dagen', dagen: 10 })]),
    tafel: Object.freeze([Object.freeze({ soort: 'gewassen', I: 1 })]),
    erven: Object.freeze([Object.freeze({ soort: 'dagen', dagen: 21 }), Object.freeze({ soort: 'klussen', aantal: 1000 })])
  });

  // FEITEN §7.6, in die volgorde (f = 0 tot 11). `deel` is een voorstel per stadsdeel naar het soort werk (FEITEN §7.1);
  // 01 verdeelt ze definitief. `baas` is de computerbaas die de stoel houdt zolang geen speler hem heeft.
  function fam(nr, id, naam, sterk, vanaf, eisen, deel, baas) {
    return Object.freeze({ nr: nr, id: id, naam: naam, sterk: sterk, vanafRang: vanaf, eisen: eisen ? EISEN[id] : false, deel: deel, baas: baas });
  }
  var FAMILIES = Object.freeze([
    fam(0, 'garde', 'De Nieuwe Garde', 'snel en brutaal: kortere wachttijd', 2, false, 'utr', 'Snelle Sem'),
    fam(1, 'kurogumi', 'De Neonclub', 'nachtclubs: inkomen uit zaken', 3, false, 'ams', 'Mevrouw Neon'),
    fam(2, 'colombra', 'Het Gunstenboek', 'een gunst terug: lagere borg', 4, false, 'utr', 'De Boekhouder'),
    fam(3, 'volkov', 'De IJzeren Broeders', 'onverwoestbaar: vluchten en ontsnappen', 5, false, 'rdam', 'Ouwe IJzer'),
    fam(4, 'halcones', 'De Kraanvogels', 'routes door de haven: gestolen auto’s meer waard', 6, false, 'rdam', 'De Kraanmeester'),
    fam(5, 'lucchetti', 'De Kleermakers', 'advocaten en rechters: kans op seponeren', 7, false, 'utr', 'Meester Naald'),
    fam(6, 'gambrino', 'Het Grote Huis', 'de grootste naam: meer XP', 8, false, 'ams', 'De Huisheer'),
    fam(7, 'cupola', 'De Raad', 'de peetvaders: XP, inkomen, minder hitte', 9, false, 'ams', 'De Voorzitter'),
    fam(8, 'schaduw', 'Het Schaduwcontract', 'huurmoorden', 7, true, 'rdam', 'De Schim'),
    fam(9, 'nachtwacht', 'De Nachtwacht', 'tipgevers bij de politie: minder hitte, lagere borg', 8, true, 'rdam', 'De Uitkijk'),
    fam(10, 'tafel', 'De Ronde Tafel', 'schoon geld: inkomen', 10, true, 'ams', 'De Penningmeester'),
    fam(11, 'erven', 'De Twaalf Stoelen', 'XP, inkomen, kortere wachttijd', 11, true, 'utr', 'De Oudste')
  ]);
  var PER_ID = Object.create(null);
  FAMILIES.forEach(function (f) { PER_ID[f.id] = f; });
  function familie(id) { return (typeof id === 'string' && PER_ID[id]) || null; }

  function duizend(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function euroTekst(c) { return '€\u00a0' + duizend(Math.floor(c / 100)); }
  /*
   * De eisen van een familie met wat er nodig is: [{soort, nodig, tekst}] (leeg voor een familie zonder eisen).
   * nodig: klussen in aantal, dagen in dagen, gewassen in centen.
   */
  function eisenVan(f) {
    if (!f || !f.eisen) return [];
    return f.eisen.map(function (e) {
      if (e.soort === 'klussen') return { soort: 'klussen', nodig: e.aantal, tekst: duizend(e.aantal) + ' klussen afgerond' };
      if (e.soort === 'dagen') return { soort: 'dagen', nodig: e.dagen, tekst: 'Je account is minstens ' + e.dagen + ' dagen oud' };
      var c = regel('eenheden').centen(e.I * regel('eenheden').I(f.vanafRang));
      return { soort: 'gewassen', nodig: c, tekst: euroTekst(c) + ' wit gewassen' };
    });
  }
  // stand = {klussen, dagen, gewassen}: [{soort, nodig, tekst, heb, gehaald}]
  function eisenStand(f, stand) {
    return eisenVan(f).map(function (e) {
      var heb = Math.max(0, Math.floor((stand && stand[e.soort]) || 0));
      return Object.assign(e, { heb: heb, gehaald: heb >= e.nodig });
    });
  }

  // ---------------------------------------------------------------- periode

  // dagnummer van de Amsterdamse kalenderdatum (dagen sinds 1970-01-01)
  function dagIdx(d) { return Math.round(Date.UTC(d.j, d.m - 1, d.d) / DAG); }
  function wandklok(idx, uur) {
    var x = new Date(idx * DAG);
    return tijd().opWandklok(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate(), uur);
  }

  // De periode waarin ms valt: { nr, start, oorlogVan, eind } (ms). Start en eind om 20:00 Amsterdam, ook rond de klokwissel.
  function periode(ms) {
    var d = tijd().delen(ms);
    var idx = dagIdx(d) - (d.u < F.PERIODE_UUR ? 1 : 0);
    var nr = Math.floor(idx / F.PERIODE_DAGEN);
    return periodeNr(nr);
  }
  function periodeNr(nr) {
    var s = nr * F.PERIODE_DAGEN;
    return { nr: nr, start: wandklok(s, F.PERIODE_UUR), oorlogVan: wandklok(s + 1, F.PERIODE_UUR), eind: wandklok(s + F.PERIODE_DAGEN, F.PERIODE_UUR) };
  }
  function inOorlog(ms) { var p = periode(ms); return ms >= p.oorlogVan && ms < p.eind; }

  // ---------------------------------------------------------------- stand

  function basis(f) { return F.BASIS + F.BASIS_STAP * f; }
  function bijdrage(S) { S = Math.max(0, S || 0); return F.BIJDRAGE_MAX * S / (S + F.BIJDRAGE_HALF); }
  // ruis01 in [0, 1) uit het geheime zaad van de server
  function ruis(ruis01) { return (ruis01 * 2 - 1) * F.RUIS; }
  function machtNa(vorige, f, ruis01, S) {
    var v = vorige == null ? basis(f) : vorige;
    return F.NAIJL * v + (1 - F.NAIJL) * (basis(f) + ruis(ruis01)) + bijdrage(S);
  }
  // rij = [{id, macht, leden}] → zelfde rijen met plek (1 = hoogst); gelijk: kleinere familie hoger, dan de lagere f
  function plekken(rij) {
    var s = rij.slice().sort(function (a, b) {
      return (b.macht - a.macht) || ((a.leden || 0) - (b.leden || 0)) || (familie(a.id).nr - familie(b.id).nr);
    });
    return s.map(function (x, i) { return Object.assign({}, x, { plek: i + 1 }); });
  }
  // tegenstander in de oorlog: de familie direct boven je; de bovenste vecht tegen de tweede
  function tegen(stand, id) {
    var s = stand.slice().sort(function (a, b) { return a.plek - b.plek; });
    var i = s.findIndex(function (x) { return x.id === id; });
    if (i < 0 || s.length < 2) return null;
    return s[i === 0 ? 1 : i - 1].id;
  }

  // ---------------------------------------------------------------- geld

  // en(r): energie van de duurste klus op rang r (de beste klus, waar W(r) bij hoort)
  function en(r) {
    // tekst-check: uitzondering woord bestandsnaam van de regels, geen spelerstekst
    var k = regel('misdaden').vanRang(r);
    return k.reduce(function (m, x) { return Math.max(m, x.en); }, 0);
  }
  function eenheid(rT) { return regel('eenheden').W(rT) * en(rT); }
  // beloning voor plek 1, 2 of 3 per periode, per speler met een slag; 0 voor de rest
  function plekBeloning(plek, rT) {
    var f = F.PLEK_W[plek - 1];
    return f ? regel('eenheden').centen(f * eenheid(rT)) : 0;
  }
  // afdracht aan de kas over een buit: { afdracht, put, kas }
  function afdracht(buit) {
    var a = Math.floor(Math.max(0, buit) * F.AFDRACHT);
    var p = Math.round(a * F.PUT);
    return { afdracht: a, put: p, kas: a - p };
  }
  // verdeling van de kas over de top op eer: [{id, eer}] → [{id, bedrag}] (naar beneden afgerond; de rest blijft in de kas)
  function kasVerdeling(kas, leden) {
    var top = leden.filter(function (x) { return x.eer > 0; })
      .sort(function (a, b) { return (b.eer - a.eer) || (a.id - b.id); }).slice(0, F.KAS_TOP);
    var som = top.reduce(function (s, x) { return s + x.eer; }, 0);
    if (!(kas > 0) || !som) return [];
    return top.map(function (x) { return { id: x.id, bedrag: Math.floor(kas * x.eer / som) }; })
      .filter(function (x) { return x.bedrag > 0; });
  }

  // ---------------------------------------------------------------- slag en duel

  function rng(zaad) {
    var a = zaad >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // per ronde: signaal (ms na het begin van de ronde) en de reactie van de tegenpartij (ms)
  function rondes(zaad) {
    var r = rng(zaad), uit = [];
    for (var i = 0; i < F.RONDES; i++) uit.push({ signaal: 700 + Math.floor(r() * 1300), tegen: 300 + Math.floor(r() * 200) });   // 300 tot 500 ms (was 200 tot 380; M2-25, besluit groepseigenaar 12 dec)
    return uit;
  }
  // marge in ms: −80 tot +80, uit je rang tegenover de toegangsrang van je familie
  function marge(rang, rT) { return Math.max(-80, Math.min(80, 8 * ((rang || 0) - (rT || 0)))); }
  /*
   * Naspelen: tikken = 6 tijden in ms na het begin van elke ronde. Een ronde telt als gewonnen als de tik na het signaal
   * komt (minstens 120 ms, sneller kan een mens niet) en niet later dan de tegenpartij plus de marge.
   * Geeft { gewonnen (0 tot 6), uitslag: 'winst'|'gelijk'|'verlies', punten }.
   */
  function speelNa(zaad, tikken, m) {
    var rs = rondes(zaad), g = 0;
    for (var i = 0; i < F.RONDES; i++) {
      var t = Array.isArray(tikken) ? tikken[i] : null;
      if (typeof t !== 'number' || !isFinite(t)) continue;
      var reactie = t - rs[i].signaal;
      if (reactie >= 120 && reactie <= rs[i].tegen + (m || 0)) g++;
    }
    var u = g >= 4 ? 'winst' : g === 3 ? 'gelijk' : 'verlies';
    return { gewonnen: g, uitslag: u, punten: F.PUNTEN[u] };
  }
  // hoeveel rondes je in een duel moet overtreffen: een speler op de stoel met zijn vastgelegde profiel, of de computerbaas
  function ghost(profielRondes, f) {
    if (profielRondes != null) return Math.min(F.GHOST_MAX, profielRondes);
    return Math.min(F.GHOST_MAX, 3 + Math.floor(f / 4));
  }

  return {
    F: F, FAMILIES: FAMILIES, EISEN: EISEN, familie: familie, eisenVan: eisenVan, eisenStand: eisenStand,
    periode: periode, periodeNr: periodeNr, inOorlog: inOorlog,
    basis: basis, bijdrage: bijdrage, ruis: ruis, machtNa: machtNa, plekken: plekken, tegen: tegen,
    en: en, plekBeloning: plekBeloning, afdracht: afdracht, kasVerdeling: kasVerdeling,
    rng: rng, rondes: rondes, marge: marge, speelNa: speelNa, ghost: ghost
  };
});
