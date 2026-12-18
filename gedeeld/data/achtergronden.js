/*
 * gedeeld/data/achtergronden.js (pakket M3-08)
 * De acht achtergronden: waar je vandaan komt, met een klein voordeel en een klein nadeel die het hele spel meetellen
 * (ontwerp 06 §7, advies 06-karakter/09 §3, FEITEN §8 en §5.1, D58, D59, D73).
 *
 * - Gekozen na de eerste klus, als opdracht van Mo. Tot dan geen achtergrond: alles 0.
 * - Het effect telt BUITEN het kledingplafond (D58): `fx(id, soort)` geeft dezelfde sleutels als `Persoon.fx().eff`
 *   (positief is altijd goed voor de speler: "heat 5" is 5% minder hitte, "cd 5" 5% kortere wachttijd), met kans alleen op
 *   de eigen klussoort (0..4, `gedeeld/regels/kans.js` G.ACHTERGROND). Daarnaast regels die anders laten spelen
 *   (`regels`): pakkans, schade, boete, deal, buurtprijs, witwassen, familie-eer, training, reizen.
 * - Leden en gratis spelers krijgen precies hetzelfde: niets hier kent een lidmaatschap.
 * - Wisselen: 72 uur na de eerste keuze gratis en onbeperkt; daarna 1 × I(r) wit, hooguit eens per 30 dagen, en de nieuwe
 *   werkt pas na 24 uur (de oude stopt meteen). `wissel(...)` rekent dat uit; de server (routes/uiterlijk.js) bewaakt het.
 * - Croupier: de casinoregel van 06 §7 vervalt (D73, het casino is voor iedereen gelijk); daarvoor in de plaats een 25%
 *   lagere boete na een mislukte fraudeklus.
 * - Balans: in de eigen speelstijl ligt elke achtergrond tussen 1,96 en 2,04% van het inkomen over 90 dagen (advies 09
 *   §3.2, `BALANS`); wie anders speelt haalt minder. Student is overal een beetje goed in en nergens de beste.
 *
 * Teksten zonder plaats of herkomst (advies 09 §4). Draait in Node en in de browser (OW.data.achtergronden). Geen DOM.
 * In de browser staat dit bestand vóór gedeeld/regels/ in de bundel: regels pas lezen als een functie draait.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak(wortel);
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.data = wortel.OW.data || {};
    wortel.OW.data.achtergronden = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function (wortel) {
  'use strict';

  var inNode = typeof module === 'object' && module && module.exports && typeof require === 'function';
  function regel(naam) { return inNode ? require('../regels/' + naam) : wortel.OW.regels[naam]; }

  var UUR = 3600 * 1000, DAG = 24 * UUR;
  var WISSEL = Object.freeze({
    gratisMs: 72 * UUR,          // na de eerste keuze gratis en onbeperkt wisselen
    wachtMs: 30 * DAG,           // daarna hooguit eens per 30 dagen
    actiefNaMs: 24 * UUR,        // de nieuwe werkt pas na 24 uur
    prijsI: 1,                   // 1 × I(r), wit (bank)
    munt: 'bank'
  });
  var EFFECTEN = ['kans', 'buit', 'ink', 'xp', 'en', 'cd', 'vl', 'heat'];
  var KLUSSOORTEN = ['straat', 'kraak', 'geweld', 'fraude', 'smokkel', 'invloed'];
  var KANS_MAX = 4;              // gedeeld/regels/kans.js G.ACHTERGROND[1]

  /*
   * De acht. soort: kanspunten per klussoort; fx: de rest in de sleutels van Persoon.fx (positief = goed voor jou);
   * regels: wat anders laat spelen (zie REGELS hieronder); start: vier stukken startkleren zonder effect (advies 09 §3.4); sinds 18 dec eenvoudig en donker, geen werkpak.
   * tekst: twee zinnen voor de kaart; goed, minder, speel: de drie regels in woorden; open: rang waarop de speelstijl opengaat.
   */
  var LIJST = [
    { id: 'zakkenroller', naam: 'Zakkenroller', stijl: 'straat', soort: { straat: 4, kraak: 4 }, fx: { buit: -2 },
      regels: { pakkans: -0.25 }, start: ['muts', 'zhoodie', 'spijker', 'gympen'], open: 0,
      tekst: 'Je werkte jaren op drukke pleinen en in volle trams. Je weet wanneer iemand niet oplet, en wanneer je beter kunt doorlopen.',
      goed: 'Straat- en kraakklussen lukken vaker. Gaat het mis, dan word je minder snel opgepakt.',
      minder: 'Je neemt per klus iets minder mee.',
      speel: 'Je doet vooral straat- en kraakklussen.' },
    { id: 'bokser', naam: 'Bokser', stijl: 'geweld', soort: { geweld: 3 }, fx: { cd: -12, heat: -15 },
      regels: { schade: -5 }, start: ['hemd', 'jogging', 'bokswraps', 'grof'], open: 0,
      tekst: 'Je stond jaren in de ring en daarna aan de deur van een club. Een klap vang je op, maar onopvallend ben je niet.',
      goed: 'Geweldklussen lukken vaker en een mislukte geweldklus kost je minder gezondheid.',
      minder: 'Je wacht langer tussen klussen en valt sneller op bij de politie.',
      speel: 'Je doet vooral de zware klussen.' },
    { id: 'croupier', naam: 'Croupier', stijl: 'fraude', soort: { fraude: 4, invloed: 4 }, fx: { vl: -14 },
      regels: { boete: -0.25 }, start: ['trouw', 'katoenhemd', 'pantalon', 'instappers'], open: 0,
      tekst: 'Je deelde kaarten aan een speeltafel en zag elke avond hoeveel geld er langs ging. Je leest mensen en cijfers, maar hard wegrennen is niets voor jou.',
      goed: 'Fraude- en invloedklussen lukken vaker. Mislukt een fraudeklus, dan valt de boete lager uit.',
      minder: 'Vluchten lukt je minder vaak.',
      speel: 'Je doet vooral fraude en later invloed.' },
    { id: 'koerier', naam: 'Koerier', stijl: 'smokkel', soort: { smokkel: 3 }, fx: { vl: 15, heat: -15 },
      regels: { reizen: -0.30, rijden: 0.10 }, start: ['windjack', 'tee', 'jogging', 'sneakers'], open: 0,
      tekst: 'Je kent elke straat van de stad vanaf je scooter, met een pakketje achterop. Je bent snel weg, alleen kent de halve stad je gezicht.',
      goed: 'Smokkelklussen lukken vaker en je ontkomt makkelijker. In de Pixelstad reis en rijd je sneller.',
      minder: 'Je valt sneller op bij de politie.',
      speel: 'Je doet vooral smokkel en je rijdt veel.' },
    { id: 'markthandelaar', naam: 'Markthandelaar', stijl: 'handel', soort: {}, fx: { buit: -4, heat: -15 },
      regels: { deal: 0.03, buurtprijs: 0.5 }, start: ['bodywarmer', 'tee', 'werkbroek', 'werkschoen'], open: 2,
      tekst: 'Om vijf uur stond je kraam en om zes uur wist je wat alles moest kosten. Handelen gaat je goed af, zelf iets weghalen minder.',
      goed: 'Je krijgt meer voor wat je verkoopt bij het dealen, en de prijs in de buurt zakt minder hard door jou.',
      minder: 'Je neemt per klus minder mee en valt sneller op.',
      speel: 'Je verdient vooral met dealen.' },
    { id: 'boekhouder', naam: 'Boekhouder', stijl: 'zaken', soort: {}, fx: { ink: 2, vl: -5 },
      regels: { witwas: -3 }, start: ['leesbril', 'katoenhemd', 'chino', 'instappers'], open: 2,
      tekst: 'Je deed de boeken voor bedrijven die liever niet alles opschreven. Je weet hoe geld schoon wordt, maar een achtervolging is niets voor jou.',
      goed: 'Je zaken leveren iets meer op en witwassen kost je minder.',
      minder: 'Vluchten lukt je minder vaak.',
      speel: 'Je bouwt aan zaken en wast veel geld wit.' },
    { id: 'barkeeper', naam: 'Barkeeper', stijl: 'familie', soort: {}, fx: { cd: 15, buit: 1.5, heat: -10 },
      regels: { eer: 0.25, gesprek: 1 }, start: ['tee', 'spijker', 'canvas', 'oorring'], open: 2,
      tekst: 'Je stond achter de bar waar de hele buurt een keer binnenkomt. Mensen vertellen je dingen en gunnen je wat, maar iedereen kent je gezicht.',
      goed: 'Je wacht korter tussen klussen, neemt iets meer mee en krijgt meer eer in je familie.',
      minder: 'Je valt sneller op bij de politie.',
      speel: 'Je speelt veel met en voor je familie.' },
    { id: 'student', naam: 'Student', stijl: 'gemengd', soort: {}, fx: { xp: 2.5, en: -1 },
      regels: { training: -0.15, peetvaderBuit: 4 }, start: ['pet', 'sweater', 'spijker', 'canvas'], open: 0,
      tekst: 'Je stopte halverwege je studie omdat er buiten meer te leren viel. Je pikt alles snel op, maar de lange nachten kosten je wat.',
      goed: 'Je krijgt meer XP en traint sneller. Als Peetvader wordt dat extra buit.',
      minder: 'Je energie komt iets langzamer terug.',
      speel: 'Je doet van alles een beetje.' }
  ];

  // Regels die geen kledingeffect zijn: wat ze doen en hoe je ze leest (voor de pagina en de klusroute).
  var REGELS = {
    pakkans: { uitleg: function (x) { return pct(-x) + ' minder kans dat je wordt opgepakt na een mislukte klus'; } },
    schade: { uitleg: function (x) { return 'een mislukte geweldklus kost ' + (-x) + ' gezondheid minder'; } },
    boete: { uitleg: function (x) { return 'de boete na een mislukte fraudeklus is ' + pct(-x) + ' lager'; } },
    reizen: { uitleg: function (x) { return 'reizen tussen stadsdelen ' + pct(-x) + ' korter'; } },
    rijden: { uitleg: function (x) { return 'je fiets en scooter ' + pct(x) + ' harder in de Pixelstad'; } },
    deal: { uitleg: function (x) { return pct(x) + ' meer voor wat je verkoopt bij het dealen'; } },
    buurtprijs: { uitleg: function (x) { return 'jouw verkoop drukt de buurtprijs half zo hard'; } },
    witwas: { uitleg: function (x) { return 'witwassen kost ' + (-x) + ' procentpunt minder'; } },
    eer: { uitleg: function (x) { return pct(x) + ' meer familie-eer'; } },
    gesprek: { uitleg: function () { return 'bij het toelatingsgesprek van een familie mag één antwoord fout'; } },
    training: { uitleg: function (x) { return 'training ' + pct(-x) + ' korter'; } },
    peetvaderBuit: { uitleg: function (x) { return 'als Peetvader wordt je XP-voordeel ' + getal(x) + '% meer buit'; } }
  };
  // Effecten in woorden, met het getal zoals de kaart het bij aantikken toont.
  var EFFECT_WOORD = {
    kans: function (x, soorten) { return teken(x) + ' kans op ' + soortWoord(soorten); },
    buit: function (x) { return teken(x) + '% buit'; },
    ink: function (x) { return teken(x) + '% inkomen uit zaken'; },
    xp: function (x) { return teken(x) + '% XP'; },
    en: function (x) { return teken(x) + '% energie terug'; },
    cd: function (x) { return x > 0 ? getal(x) + '% kortere wachttijd' : getal(-x) + '% langere wachttijd'; },
    vl: function (x) { return x > 0 ? getal(x) + '% makkelijker vluchten' : getal(-x) + '% moeilijker vluchten'; },
    heat: function (x) { return x > 0 ? getal(x) + '% minder hitte' : getal(-x) + '% meer hitte'; }
  };
  var SOORT_WOORD = { straat: 'straat', kraak: 'kraak', geweld: 'geweld', fraude: 'fraude', smokkel: 'smokkel', invloed: 'invloed' };

  function getal(x) { return String(Math.round(Math.abs(x) * 100) / 100).replace('.', ','); }
  function pct(x) { return getal(x * 100) + '%'; }
  function teken(x) { return (x < 0 ? '−' : '+') + getal(x); }
  function soortWoord(soorten) {
    var w = soorten.map(function (s) { return SOORT_WOORD[s]; });
    return (w.length > 1 ? w.slice(0, -1).join('-, ') + '- en ' + w[w.length - 1] : w[0]) + 'klussen';
  }

  /*
   * Doorrekening van advies 09 §3.2: waarde in % van het totale inkomen over dag 0 tot 90, per manier van spelen
   * (kolommen in STIJLEN_BALANS). De eigen stijl staat in `stijl`. Croupier rekende met de oude casinoregel; die telt in
   * de kolom fraude niet mee, dus de waarde in de eigen stijl blijft gelijk (D73).
   */
  var STIJLEN_BALANS = ['gemengd', 'straat', 'geweld', 'fraude', 'smokkel', 'handel', 'zaken', 'familie'];
  var BALANS = {
    zakkenroller: [1.09, 2.03, 0.48, 0.48, 0.39, 0.68, 1.09, 1.09],
    bokser: [0.38, -0.08, 2.03, -0.18, -0.25, 0.23, 0.38, 0.38],
    croupier: [0.42, 0.03, -0.05, 1.99, -0.12, 0.29, 0.42, 0.42],
    koerier: [0.72, 0.55, 0.51, 0.51, 2.02, 0.45, 0.72, 0.72],
    markthandelaar: [-1.33, -1.33, -1.33, -1.33, -1.33, 1.99, -1.33, -1.33],
    boekhouder: [1.29, 1.29, 1.29, 1.29, 1.29, 1.38, 1.96, 1.29],
    barkeeper: [1.44, 1.44, 1.44, 1.44, 1.44, 1.04, 1.44, 2.0],
    student: [2.04, 2.04, 2.04, 2.04, 2.04, 1.98, 2.04, 2.04]
  };
  // Wat één eenheid waard is over dag 0 tot 90, gemengd profiel (advies 09 §3.2, eerste rij van de tabel), in % inkomen.
  var EENHEID = { kans: 2.24, buit: 0.6, ink: 0.2, xp: 1.6, en: 2.0, vl: 0.048, heat: 0.03, cd: 0.03 };

  var PER_ID = {};
  LIJST.forEach(function (a) { PER_ID[a.id] = a; });
  var IDS = LIJST.map(function (a) { return a.id; });

  function vind(id) { return Object.prototype.hasOwnProperty.call(PER_ID, id) ? PER_ID[id] : null; }
  function leeg() { var e = {}; EFFECTEN.forEach(function (k) { e[k] = 0; }); return e; }

  /*
   * Het effect van een achtergrond bij een klus van soort `soort` (of null voor de algemene effecten).
   *   o = { rang } (Student vanaf Peetvader: het XP-voordeel wordt buit)
   * Geeft { id, eff: {kans, buit, ink, xp, en, cd, vl, heat}, regels: {...} }. Zonder (geldige) achtergrond: alles 0.
   * Gelijk voor leden en gratis spelers; er gaat bewust geen lidmaatschap in.
   */
  function fx(id, soort, o) {
    var a = vind(id), eff = leeg(), r = {};
    if (!a) return { id: null, eff: eff, regels: r };
    Object.keys(a.fx).forEach(function (k) { eff[k] = a.fx[k]; });
    if (soort && a.soort[soort]) eff.kans = Math.min(KANS_MAX, a.soort[soort]);
    Object.keys(a.regels).forEach(function (k) { r[k] = a.regels[k]; });
    var rang = o && typeof o.rang === 'number' ? o.rang : 0;
    if (a.id === 'student' && rang >= peetvaderRang()) { eff.buit += a.regels.peetvaderBuit; eff.xp = 0; }
    return { id: a.id, eff: eff, regels: r };
  }
  function peetvaderRang() { return regel('rangen').RANGEN.length - 1; }

  // De effecten van een achtergrond als regels in woorden: [{tekst, goed}] (voordelen eerst).
  function inWoorden(id) {
    var a = vind(id);
    if (!a) return [];
    var uit = [];
    var groepen = {};
    Object.keys(a.soort).forEach(function (s) { var n = a.soort[s]; (groepen[n] = groepen[n] || []).push(s); });
    Object.keys(groepen).forEach(function (n) { uit.push({ tekst: EFFECT_WOORD.kans(Number(n), groepen[n]), goed: true }); });
    Object.keys(a.fx).forEach(function (k) { uit.push({ tekst: EFFECT_WOORD[k](a.fx[k]), goed: a.fx[k] > 0 }); });
    Object.keys(a.regels).forEach(function (k) { uit.push({ tekst: REGELS[k].uitleg(a.regels[k]), goed: true, regel: true }); });
    return uit.filter(function (x) { return x.goed; }).concat(uit.filter(function (x) { return !x.goed; }));
  }

  /*
   * Mag deze speler nu (anders) kiezen, en wat kost het? Alles in ms servertijd.
   *   s = { huidig (id of null), klussen (afgerond), gratisTot (ms of 0), wisselVanaf (ms of 0), rang, nu }
   * Geeft { mag, reden (null | 'eerst_klus' | 'wacht'), gratis, prijs (cent), vanaf (ms), actiefNa (ms vanaf nu, 0 = meteen) }.
   */
  function wissel(s) {
    var nu = s.nu;
    if (!s.huidig) {
      if (!(s.klussen >= 1)) return { mag: false, reden: 'eerst_klus', gratis: true, prijs: 0, vanaf: 0, actiefNa: 0 };
      return { mag: true, reden: null, gratis: true, prijs: 0, vanaf: 0, actiefNa: 0 };
    }
    if (s.gratisTot && nu < s.gratisTot) return { mag: true, reden: null, gratis: true, prijs: 0, vanaf: 0, actiefNa: 0 };
    var prijs = prijsVoor(s.rang || 0);
    if (s.wisselVanaf && nu < s.wisselVanaf) return { mag: false, reden: 'wacht', gratis: false, prijs: prijs, vanaf: s.wisselVanaf, actiefNa: WISSEL.actiefNaMs };
    return { mag: true, reden: null, gratis: false, prijs: prijs, vanaf: 0, actiefNa: WISSEL.actiefNaMs };
  }
  // 1 × I(r) in hele centen, afgerond op hele euro's
  function prijsVoor(rang) {
    var E = regel('eenheden');
    return Math.round(WISSEL.prijsI * E.I(Math.max(0, Math.min(19, rang | 0))) / 100) * 100;
  }

  // Ruwe waarde van de kledingachtige effecten in de eigen soort (alleen voor de controle in de test, nooit in beeld).
  function ruweWaarde(id) {
    var a = vind(id), w = 0;
    if (!a) return 0;
    Object.keys(a.fx).forEach(function (k) { w += a.fx[k] * EENHEID[k]; });
    return w;
  }

  var vries = function (o) { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.keys(o).forEach(function (k) { vries(o[k]); }); } return o; };
  vries(LIJST); vries(BALANS); vries(PER_ID);

  var api = {
    LIJST: LIJST, IDS: IDS, PER_ID: PER_ID, WISSEL: WISSEL, EFFECTEN: EFFECTEN, KLUSSOORTEN: KLUSSOORTEN, KANS_MAX: KANS_MAX,
    BALANS: BALANS, STIJLEN_BALANS: STIJLEN_BALANS, EENHEID: EENHEID, REGELS: REGELS,
    vind: vind, fx: fx, inWoorden: inWoorden, wissel: wissel, prijsVoor: prijsVoor, ruweWaarde: ruweWaarde
  };
  // Op het personagemodel, naast Persoon.fx (kleding): dezelfde vorm, buiten het kledingplafond.
  var Persoon = inNode ? null : (wortel.OW && wortel.OW.Persoon);
  if (inNode) { try { Persoon = require('../persoon/persoon.js'); } catch (e) { Persoon = null; } }
  if (Persoon && !Persoon.achtergrondFx) Persoon.achtergrondFx = fx;
  return api;
});
