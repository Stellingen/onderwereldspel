/*
 * gedeeld/bronnen.js (pakket M1-06)
 * Energie, gezondheid, hitte, cel en ziekenhuis als regels zonder klok (ontwerp 01 §4.1, §4.2, §7; FEITEN §3.1), plus de
 * vaste lijsten van het grootboek (munten, soorten, herkomst; 02 §7.1, 01 §14.1).
 *
 * Elke bron staat opgeslagen als {w, t}: waarde w op tijdstip t (ms). Wat hij nu is, rekent `nu(staat, t)` uit met de
 * tijd die de aanroeper geeft. De server geeft altijd zijn eigen klok; de browser mag dezelfde functie gebruiken om af
 * te tellen, maar wat hij uitrekent telt nergens voor.
 *
 * Getallen die al in gedeeld/regels/ staan, komen daarvandaan: de tank per lidmaatschap (LID.basistank), de snelheden
 * (TIMERS energie, gezondheid, hitte, cel, ziekenhuis, de wachttijd tussen opkikkers), de rangwaarde W(r). Hier staan
 * alleen de getallen die nergens anders staan (tankgroei, pot Uitgerust, opkikkers, sterren, borg, ziekenhuiskosten,
 * recidive). De simulatie (scripts/sim/economie.js) leest de pot en de opkikkers ook hier.
 *
 * staat = {
 *   tier: 'gratis'|'vip'|'hr', rang: 0..19, conditie: niveau 0..25, charisma: niveau 0..25, woning: 0..60 (extra tank),
 *   enBonus: 0..0,10 (kleding `en`), hpBonus: 0..1 (woning), beginnersdagTot: ms of 0,
 *   energie: {w, t}, pot: getal (Uitgerust, op hetzelfde tijdstip als energie.t), hp: {w, t}, hitte: {w, t},
 *   cel: null | {tot, sinds, reden}, ziekenhuis: null | tot, arrestaties: [ms, ...]
 * }
 *
 * Draait in Node (CommonJS) en in de browser (OW.bronnen). Geen DOM.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak(wortel);
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.bronnen = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function (wortel) {
  'use strict';

  function neem(naam) {
    if (typeof module === 'object' && module && module.exports && typeof require === 'function') return require('./regels/' + naam);
    return wortel.OW.regels[naam];
  }

  // ---------------------------------------------------------------- grootboek: vaste lijsten

  // Rekeningen in tegoed en grootboek (D23: geen fiches). xp telt in punten, de rest in hele centen.
  var MUNTEN = Object.freeze(['zwart', 'kluis', 'bank', 'xp']);
  var HERKOMST = Object.freeze(['speler', 'server', 'beheer']);

  // Soorten boekingen. Een nieuwe soort komt hier bij (eigenaar van dit bestand of de integrator), nooit los in een route.
  var SOORTEN = Object.freeze([
    // begin en beheer
    'start', 'beheer', 'correctie', 'terugdraai',
    // klussen en straf
    'klus', 'klus_xp', 'klus_inleg', 'steekpenning', 'boete', 'aangifte', 'beslag', 'controle', 'fiod',
    // justitie en zorg
    'borg', 'advocaat', 'omkoop', 'onderduiken', 'ziekenhuis', 'ontslag', 'kliniek', 'bajeswerk',
    // bronnen en training
    'opkikker', 'training', 'training_xp',
    // bank en kluis
    'stort', 'haal', 'kluis_in', 'kluis_uit', 'kluis_koop', 'deposito_in', 'deposito_uit', 'rente', 'dividend',
    'lening_in', 'lening_aflos', 'woeker_in', 'woeker_aflos',
    // witwassen
    'witwas_in', 'witwas_uit',
    // bezit
    'winkel_koop', 'winkel_verkoop', 'uiterlijk', 'achtergrond', 'status', 'mo', 'zaak_koop', 'zaak_verkoop', 'zaak_bouw', 'zaak_kas', 'pand_koop', 'pand_verkoop',
    'huur', 'auto_koop', 'auto_verkoop', 'heler', 'woning_koop', 'woning_verkoop', 'reis',
    // belasting en onderhoud
    'belasting', 'belasting_vermogen', 'onderhoud',
    // handel
    'markt_koop', 'markt_verkoop', 'deal_in', 'deal_uit', 'baantje', 'huurmoord',
    // doelen en beloningen
    'dagdoel', 'contract', 'seizoen', 'rangbeloning', 'lidbeloning', 'code', 'missie',
    // familie
    'familie_in', 'familie_uit', 'familie_xp'
  ]);
  var SOORT_SET = Object.create(null);
  SOORTEN.forEach(function (s) { SOORT_SET[s] = true; });

  function isMunt(m) { return MUNTEN.indexOf(m) >= 0; }
  function isSoort(s) { return typeof s === 'string' && SOORT_SET[s] === true; }
  function isHerkomst(h) { return HERKOMST.indexOf(h) >= 0; }

  // ---------------------------------------------------------------- vaste getallen van de bronnen

  var B = Object.freeze({
    // tank = LID.basistank + rang + 2 × Conditie + woning (01 §4.1)
    TANK_PER_RANG: 1, TANK_RANG_MAX: 19, CONDITIE_PER_NIVEAU: 2, CONDITIE_MAX: 50, WONING_MAX: 60,
    // Uitgerust (FEITEN §3.1): de pot loopt op tot 3 volle tanks. Tot 1 tank kost elk uitgegeven energiepunt 1 uit de
    // pot, daarboven 0,4 (zie potAf).
    POT_TANKS: 3, POT_TRAAG_VANAF: 1, POT_TRAAG: 0.4,
    HP_MAX: 100,
    HITTE_MAX: 100,
    STERREN: Object.freeze([20, 40, 60, 80, 95]),   // ★ tot ★★★★★ (01 §7.1)
    // cel (01 §7.3): straf × (1 + hitte/200) × recidive × (1 − kortingen) × L, begrensd (TIMERS.cel)
    CEL_HITTE_DEEL: 200,
    RECIDIVE_PER: 0.10, RECIDIVE_MAX: 0.50, RECIDIVE_VENSTER_MS: 24 * 3600 * 1000,
    CEL_KORTING_MAX: 0.40,
    HITTE_NA_CEL: 20,                 // na vrijkomen hitte −20
    BESLAG: 0.05,                     // 5% van het zwart in je zak bij een arrestatie (01 §7.2)
    // borg (01 §7.4): resterende minuten × W(r) × (1 − 1% × Charisma), Charisma hooguit −25%; zwart via advocaat ×1,5
    CHARISMA_PER_NIVEAU: 0.01, CHARISMA_MAX: 0.25, ADVOCAAT: 1.5,
    // ziekenhuis (01 §7.6): eigen risico 30 × W(r) van de bank, direct ontslag 60 × W(r), daarna gezondheid 50
    EIGEN_RISICO_W: 30, ONTSLAG_W: 60, HP_NA_ZIEKENHUIS: 50
  });

  /*
   * Opkikkers (01 §4.1, FEITEN §3.1): samen hooguit DAG_MAX energie per speldag (dagwissel 05:00), betaald met zwart
   * tegen PRIJS_PER_PUNT_W × W(r) per punt. De wachttijd tot de volgende staat in TIMERS onder `wacht`. Thuis uitrusten
   * is gratis, geeft een deel van de tank (5% zonder woning, tot 20% met de beste woning), plus 20 gezondheid, en telt
   * mee in het dagmaximum. Rusten vult de tank nooit: thuis uitrusten brengt je hooguit tot de tank, nooit erboven.
   * Weekendje weg (tank vol, buiten het dagmaximum) hoort bij de woning en de XP-boost en staat hier nog niet.
   */
  var OPKIKKERS = Object.freeze({
    DAG_MAX: 180,
    PRIJS_PER_PUNT_W: 0.5,
    soorten: Object.freeze([                         // grootste eerst
      Object.freeze({ id: 'sauna', en: 60, perDag: 1, wacht: 'sauna' }),
      Object.freeze({ id: 'broodje', en: 30, perDag: 2, wacht: 'broodje' }),
      Object.freeze({ id: 'koffie', en: 15, perDag: 4, wacht: 'koffie' }),
      Object.freeze({ id: 'thuis', deel: Object.freeze([0.05, 0.20]), hp: 20, gratis: true, wacht: 'thuisUitrusten' })
    ])
  });

  var LID = function () { return neem('lid'); };
  var T = function () { return neem('tijden'); };

  function getal(x, anders) { return typeof x === 'number' && isFinite(x) ? x : anders; }
  function binnen(x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; }

  // ---------------------------------------------------------------- tank en snelheden

  function tank(st) {
    var basis = LID().basistank[LID().tier(st.tier)];
    var rang = binnen(Math.floor(getal(st.rang, 0)), 0, B.TANK_RANG_MAX) * B.TANK_PER_RANG;
    var cond = binnen(Math.floor(getal(st.conditie, 0)) * B.CONDITIE_PER_NIVEAU, 0, B.CONDITIE_MAX);
    var won = binnen(getal(st.woning, 0), 0, B.WONING_MAX);
    return basis + rang + cond + won;
  }

  // seconden per energiepunt op een moment (beginnersdag 3 × zo snel, in de cel half zo snel; kleding `en` erbovenop)
  function energieInterval(st, opt) {
    var s = T().duur('energie', st.tier, { beginnersdag: !!opt.beginnersdag, inCel: !!opt.inCel });
    return s / (1 + Math.max(0, getal(st.enBonus, 0)));
  }

  function inCelOp(st, t) { return !!(st.cel && st.cel.tot > t && (st.cel.sinds == null || st.cel.sinds <= t)); }
  function inZiekenhuisOp(st, t) { return !!(st.ziekenhuis && st.ziekenhuis > t); }

  // ---------------------------------------------------------------- energie met de pot Uitgerust

  function potMax(tankGrootte) { return tankGrootte * B.POT_TANKS; }

  /*
   * De pot na `en` uitgegeven energiepunten (FEITEN §3.1). Tot POT_TRAAG_VANAF tanks kost elk punt 1 uit de pot,
   * daarboven POT_TRAAG. Zonder klok; de server (neemEnergie) en de simulatie gebruiken deze ene functie.
   */
  function potAf(pot, tankGrootte, en) {
    if (!(pot > 0) || !(en > 0)) return Math.max(0, getal(pot, 0));
    var grens = B.POT_TRAAG_VANAF * tankGrootte;
    var boven = Math.max(0, pot - grens);
    var traag = Math.min(en, boven / B.POT_TRAAG);
    return Math.max(0, pot - traag * B.POT_TRAAG - (en - traag));
  }

  // energie en pot op tijdstip t (ms), zonder iets te wijzigen. De aanvulling loopt in stukken: de grenzen zijn het
  // einde van de beginnersdag en het einde van de cel.
  function energieOp(st, t) {
    var e = getal(st.energie.w, 0), p = getal(st.pot, 0);
    var van = st.energie.t;
    if (!(t > van)) return { w: e, pot: p };
    var T_ = tank(st), pm = potMax(T_);
    var grenzen = [t];
    if (st.beginnersdagTot > van && st.beginnersdagTot < t) grenzen.push(st.beginnersdagTot);
    if (st.cel && st.cel.tot > van && st.cel.tot < t) grenzen.push(st.cel.tot);
    if (st.cel && st.cel.sinds > van && st.cel.sinds < t) grenzen.push(st.cel.sinds);
    grenzen.sort(function (a, b) { return a - b; });
    var a = van;
    for (var i = 0; i < grenzen.length; i++) {
      var b = grenzen[i];
      if (b <= a) continue;
      var iv = energieInterval(st, { beginnersdag: a < st.beginnersdagTot, inCel: inCelOp(st, a) });
      var erbij = (b - a) / 1000 / iv;
      if (e >= T_) p = Math.min(pm, p + erbij);       // overloop boven de tank blijft staan, aanvulling gaat de pot in
      else {
        var ruimte = T_ - e;
        if (erbij <= ruimte) e += erbij;
        else { e = T_; p = Math.min(pm, p + erbij - ruimte); }
      }
      a = b;
    }
    return { w: e, pot: p };
  }

  // ---------------------------------------------------------------- gezondheid en hitte

  function hpOp(st, t) {
    if (inZiekenhuisOp(st, t)) return 0;
    var w = getal(st.hp.w, B.HP_MAX);
    if (!(t > st.hp.t) || w >= B.HP_MAX) return Math.min(w, B.HP_MAX);
    var iv = T().duur('gezondheid', st.tier) / (1 + Math.max(0, getal(st.hpBonus, 0)));
    return Math.min(B.HP_MAX, w + (t - st.hp.t) / 1000 / iv);
  }

  function hitteOp(st, t) {
    var w = getal(st.hitte.w, 0);
    if (!(t > st.hitte.t)) return binnen(w, 0, B.HITTE_MAX);
    return binnen(w - (t - st.hitte.t) / 1000 / T().duur('hitte', st.tier), 0, B.HITTE_MAX);
  }

  function sterren(hitte) {
    var n = 0;
    for (var i = 0; i < B.STERREN.length; i++) if (hitte >= B.STERREN[i]) n = i + 1;
    return n;
  }

  // ---------------------------------------------------------------- vastzetten: alles op tijdstip t, met wat ertussen afliep

  function kopie(st) {
    var k = {};
    Object.keys(st).forEach(function (x) { k[x] = st[x]; });
    k.energie = { w: st.energie.w, t: st.energie.t };
    k.hp = { w: st.hp.w, t: st.hp.t };
    k.hitte = { w: st.hitte.w, t: st.hitte.t };
    k.cel = st.cel ? { tot: st.cel.tot, sinds: st.cel.sinds, reden: st.cel.reden } : null;
    k.arrestaties = (st.arrestaties || []).slice();
    return k;
  }

  // Elke bron vooruit naar tijdstip t; een bron waarvan t al later ligt (gezondheid tijdens het ziekenhuis), blijft staan.
  function zetOp(st, t) {
    if (t > st.energie.t) { var e = energieOp(st, t); st.energie = { w: e.w, t: t }; st.pot = e.pot; }
    if (t > st.hp.t) st.hp = { w: hpOp(st, t), t: t };
    if (t > st.hitte.t) st.hitte = { w: hitteOp(st, t), t: t };
  }

  /*
   * Nieuwe staat op tijdstip t (ms). Wat tussen de vorige t en deze t afliep, gebeurt op zijn eigen moment: cel voorbij
   * (hitte −20), ziekenhuis voorbij (gezondheid 50). Geeft een kopie; `gebeurd` noemt wat er afliep.
   */
  function nu(st0, t) {
    var st = kopie(st0);
    var gebeurd = [];
    for (;;) {
      var volgende = null;
      if (st.cel && st.cel.tot <= t) volgende = { t: st.cel.tot, wat: 'cel' };
      if (st.ziekenhuis && st.ziekenhuis <= t && (!volgende || st.ziekenhuis < volgende.t)) volgende = { t: st.ziekenhuis, wat: 'ziekenhuis' };
      if (!volgende) break;
      var te = volgende.t;
      zetOp(st, te);
      if (volgende.wat === 'cel') {
        st.cel = null;
        st.hitte.w = Math.max(0, st.hitte.w - B.HITTE_NA_CEL);
      } else {
        st.ziekenhuis = null;
        st.hp = { w: Math.max(st.hp.t > te ? 0 : st.hp.w, B.HP_NA_ZIEKENHUIS), t: te };
      }
      gebeurd.push({ wat: volgende.wat, t: volgende.t });
    }
    zetOp(st, t);
    var grens = t - B.RECIDIVE_VENSTER_MS;
    st.arrestaties = st.arrestaties.filter(function (a) { return a > grens; });
    st.gebeurd = gebeurd;
    return st;
  }

  // Wat de speler ziet (ook voor de browser): hele punten, tank, sterren, tot wanneer cel en ziekenhuis.
  function beeld(st0, t) {
    var st = nu(st0, t);
    var iv = energieInterval(st, { beginnersdag: t < st.beginnersdagTot, inCel: inCelOp(st, t) });
    return {
      nu: t,
      energie: Math.floor(st.energie.w + 1e-9), tank: tank(st), uitgerust: Math.floor(st.pot + 1e-9),
      energiePerPuntS: iv,
      gezondheid: Math.floor(st.hp.w + 1e-9), hitte: Math.ceil(st.hitte.w - 1e-9), sterren: sterren(st.hitte.w),
      cel: st.cel ? { tot: st.cel.tot, reden: st.cel.reden || null } : null,
      ziekenhuis: st.ziekenhuis ? { tot: st.ziekenhuis } : null
    };
  }

  // ---------------------------------------------------------------- wijzigen (op een staat die al op tijdstip t staat)

  // Energie uitgeven. Gooit niet; geeft false als er te weinig is. De pot loopt leeg volgens potAf.
  function neemEnergie(st, n) {
    if (!(n > 0)) return { ok: true, uitgerust: false };
    if (st.energie.w + 1e-9 < n) return { ok: false, uitgerust: false };
    var uit = st.pot > 1e-9;
    st.energie.w = Math.max(0, st.energie.w - n);
    st.pot = potAf(st.pot, tank(st), n);
    return { ok: true, uitgerust: uit };
  }

  // Energie erbij (opkikker, beloning). Boven de tank blijft staan; de aanvulling stopt dan vanzelf.
  function geefEnergie(st, n) { if (n > 0) st.energie.w += n; }

  // ---------------------------------------------------------------- opkikkers

  function opkikker(id) {
    for (var i = 0; i < OPKIKKERS.soorten.length; i++) if (OPKIKKERS.soorten[i].id === id) return OPKIKKERS.soorten[i];
    return null;
  }

  // Deel van de tank bij thuis uitrusten: woningDeel 0..1 (0 = geen woning, 1 = de beste).
  function thuisDeel(woningDeel) {
    var d = opkikker('thuis').deel;
    return d[0] + (d[1] - d[0]) * binnen(getal(woningDeel, 0), 0, 1);
  }

  /*
   * Hoeveel energie een opkikker nu geeft (staat op tijdstip t). Betaalde opkikkers geven hun vaste aantal, ook boven de
   * tank (dat blijft staan, zoals elke overloop). Thuis uitrusten geeft een deel van de tank, maar nooit boven de tank.
   * Daarna nooit meer dan er vandaag nog onder het dagmaximum past (`alVandaag` = energie uit opkikkers deze speldag).
   */
  function opkikkerEnergie(st, id, alVandaag, woningDeel) {
    var o = opkikker(id);
    if (!o) return 0;
    var en = o.en;
    if (o.deel) en = Math.min(thuisDeel(woningDeel) * tank(st), Math.max(0, tank(st) - st.energie.w));
    return Math.max(0, Math.min(en, OPKIKKERS.DAG_MAX - Math.max(0, getal(alVandaag, 0))));
  }

  // Prijs in hele centen (zwart): energie × PRIJS_PER_PUNT_W × W(r). Thuis uitrusten is gratis.
  function opkikkerPrijs(id, rang) {
    var o = opkikker(id);
    if (!o || o.gratis) return 0;
    return neem('eenheden').centen(o.en * OPKIKKERS.PRIJS_PER_PUNT_W * neem('eenheden').W(rang));
  }

  function hitteErbij(st, h) { st.hitte.w = binnen(st.hitte.w + getal(h, 0), 0, B.HITTE_MAX); }

  function hpErbij(st, d) { st.hp.w = binnen(st.hp.w + getal(d, 0), 0, B.HP_MAX); return st.hp.w; }

  // ---------------------------------------------------------------- cel, borg en ziekenhuis

  function recidive(st, t) {
    var grens = t - B.RECIDIVE_VENSTER_MS;
    var n = (st.arrestaties || []).filter(function (a) { return a > grens && a <= t; }).length;
    return 1 + Math.min(B.RECIDIVE_MAX, n * B.RECIDIVE_PER);
  }

  function charismaKorting(niveau) {
    return binnen(Math.floor(getal(niveau, 0)) * B.CHARISMA_PER_NIVEAU, 0, B.CHARISMA_MAX);
  }

  /*
   * Celstraf in seconden (01 §7.3). o = { straf: minuten (klus.cel × vlucht- of praatfactor), hitte, korting (kleding,
   * familie; Charisma telt hier vanzelf mee), tier }, st voor recidive en Charisma. Begrensd zoals TIMERS.cel.
   */
  function celDuurS(st, o, t) {
    var straf = Math.max(0, getal(o.straf, 0));
    if (!straf) return 0;
    var korting = binnen(getal(o.korting, 0) + charismaKorting(st.charisma), 0, B.CEL_KORTING_MAX);
    var m = straf * (1 + binnen(getal(o.hitte, st.hitte.w), 0, B.HITTE_MAX) / B.CEL_HITTE_DEEL) * recidive(st, t) * (1 - korting);
    return T().duur('cel', st.tier, { klus: { cel: m } });
  }

  // Borg in hele centen voor de rest van de straf (01 §7.4). rekening 'bank' of 'zwart' (advocaat, ×1,5).
  function borg(st, t, rekening) {
    if (!st.cel || st.cel.tot <= t) return 0;
    var minuten = Math.ceil((st.cel.tot - t) / 60000);
    var x = minuten * neem('eenheden').W(st.rang) * (1 - charismaKorting(st.charisma));
    if (rekening === 'zwart') x *= B.ADVOCAAT;
    return neem('eenheden').centen(x);
  }

  function ziekenhuisDuurS(st) { return T().duur('ziekenhuis', st.tier); }
  function eigenRisico(st) { return neem('eenheden').centen(B.EIGEN_RISICO_W * neem('eenheden').W(st.rang)); }
  function ontslag(st) { return neem('eenheden').centen(B.ONTSLAG_W * neem('eenheden').W(st.rang)); }

  // Waarom deze speler nu niets mag doen wat een klus is: 'in_cel', 'in_ziekenhuis' of null.
  function bezet(st, t) {
    if (st.cel && st.cel.tot > t) return 'in_cel';
    if (st.ziekenhuis && st.ziekenhuis > t) return 'in_ziekenhuis';
    return null;
  }

  // Nieuwe staat voor een speler zonder rij: volle tank, volle gezondheid, geen hitte.
  function begin(o, t) {
    var st = {
      tier: o.tier || 'gratis', rang: o.rang || 0, conditie: o.conditie || 0, charisma: o.charisma || 0, woning: o.woning || 0,
      enBonus: o.enBonus || 0, hpBonus: o.hpBonus || 0, beginnersdagTot: o.beginnersdagTot || 0,
      pot: 0, hp: { w: B.HP_MAX, t: t }, hitte: { w: 0, t: t }, cel: null, ziekenhuis: null, arrestaties: []
    };
    st.energie = { w: tank(st), t: t };
    return st;
  }

  return {
    MUNTEN: MUNTEN, HERKOMST: HERKOMST, SOORTEN: SOORTEN, isMunt: isMunt, isSoort: isSoort, isHerkomst: isHerkomst,
    B: B, OPKIKKERS: OPKIKKERS,
    tank: tank, potMax: potMax, potAf: potAf,
    opkikker: opkikker, thuisDeel: thuisDeel, opkikkerEnergie: opkikkerEnergie, opkikkerPrijs: opkikkerPrijs, energieInterval: energieInterval, energieOp: energieOp, hpOp: hpOp, hitteOp: hitteOp, sterren: sterren,
    nu: nu, beeld: beeld, begin: begin, bezet: bezet,
    neemEnergie: neemEnergie, geefEnergie: geefEnergie, hitteErbij: hitteErbij, hpErbij: hpErbij,
    recidive: recidive, charismaKorting: charismaKorting, celDuurS: celDuurS, borg: borg,
    ziekenhuisDuurS: ziekenhuisDuurS, eigenRisico: eigenRisico, ontslag: ontslag
  };
});
