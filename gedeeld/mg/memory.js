/*
 * gedeeld/mg/memory.js (pakket M2-MG, groep 3): de logica van het klus-minigame Onthouden (tabel-id `memory`).
 *
 * Het spel: een tafel met kaarten in een trustkantoor. Elke kaart is een stap van een geldstroom: een bedrag en waar het
 * heen gaat. Eerst liggen de kaarten open (st.toon seconden; na st.toonMin mag je eerder door met spatie, Enter of de knop
 * Klaar). Dan gaan ze dicht en komt per ronde een vraag over één kaart ("Stap 2: welk bedrag?") met drie antwoorden. Kies
 * met 1, 2 of 3 of tik op het antwoord. De twee foute antwoorden komen zoveel mogelijk van de andere kaarten: wie alleen de
 * bedragen onthoudt en niet bij welke stap, raadt.
 *   - het goede antwoord binnen de antwoordtijd: raak;
 *   - een ander antwoord: fout (telt met de gokcorrectie van de tabel);
 *   - niets gekozen voor de tijd op is: mis door de tijd (geen fout);
 *   - sneller dan ANTWOORD.kortst van de tabel na de vraag (geen mens leest zo snel): te vroeg, een fout.
 * Een keuze tijdens het kijken of in de pauze tussen twee vragen telt niet en krijgt de melding `wacht`; Klaar voor
 * st.toonMin ook.
 *
 * Alles komt uit de stand van de tabel (ctx.st): rondes, pauze, antwoord (null bij Ruime timing: geen klok), toon, toonMin,
 * opties en de score (snelheid uit de speelduur, dus eerder klaar met kijken telt mee). De kaarten komen uit het zaad.
 *
 * Vorm (ontwerp 02 §4.1): maak(ctx) → { stap(dt), invoer(ev), staat(), open(t), kaarten() }. Geen DOM en geen canvas.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak(function () {
    if (wortel.OW && wortel.OW.mg && wortel.OW.mg.tabel) return wortel.OW.mg.tabel;
    if (typeof require === 'function') return require('./tabel.js');
    throw new Error('memory: de minigametabel ontbreekt');
  });
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.memory = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function (tabel) {
  'use strict';

  var SPELING = 400;
  var OPTIES = 3;
  // Het veld in spel-eenheden (doek 360 × 640): drie antwoordknoppen onderaan en de knop Klaar op dezelfde plek tijdens het
  // kijken. Een tik op een knop (met een randje erbij) kiest; het tekenen gebruikt dezelfde maten.
  var VELD = Object.freeze({
    B: 360, H: 640, rand: 6,
    knoppen: Object.freeze([0, 1, 2].map(function (i) { return Object.freeze({ x: 14, y: 452 + i * 62, b: 332, h: 56 }); })),
    klaar: Object.freeze({ x: 70, y: 514, b: 220, h: 60 })
  });
  function knopVan(x, y) {
    if (typeof x !== 'number' || typeof y !== 'number') return null;
    for (var i = 0; i < VELD.knoppen.length; i++) {
      var k = VELD.knoppen[i], r = VELD.rand;
      if (x >= k.x - r && x <= k.x + k.b + r && y >= k.y - r && y <= k.y + k.h + r) return i;
    }
    return null;
  }
  function opKlaar(x, y) {
    var k = VELD.klaar, r = VELD.rand;
    return typeof x === 'number' && typeof y === 'number' && x >= k.x - r && x <= k.x + k.b + r && y >= k.y - r && y <= k.y + k.h + r;
  }

  var BESTEMMING = ['Curaçao', 'Zürich', 'Dubai', 'Malta', 'Cyprus', 'Panama', 'Jersey', 'Luxemburg', 'Monaco', 'Gibraltar'];
  var BEDRAG = [12000, 18000, 25000, 40000, 55000, 75000, 90000, 120000, 150000, 240000];
  function euro(n) { return '€ ' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }

  function schud(r, lijst) {
    var a = lijst.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; }
    return a;
  }

  function maak(ctx) {
    var st = ctx.st;
    var N = st.rondes;
    var pauze = st.pauze * 1000;
    var D = st.antwoord == null ? null : st.antwoord * 1000;
    var KORTST = tabel().ANTWOORD.kortst * 1000;        // sneller kan een mens niet lezen en kiezen: dat is rammen
    var toon = st.toon * 1000, toonMin = st.toonMin * 1000;
    var r = ctx.rng;

    // de kaarten: één per vraag, elk een andere bestemming en een ander bedrag
    var best = schud(r, BESTEMMING), bed = schud(r, BEDRAG);
    var kaarten = [];
    for (var i = 0; i < N; i++) kaarten.push({ stap: i + 1, bedrag: euro(bed[i]), bestemming: best[i] });
    // de vragen: elke kaart één keer, in een andere volgorde; om en om bedrag of bestemming (begin uit het zaad)
    var volgorde = schud(r, kaarten.map(function (k, j) { return j; }));
    var soortBegin = r() < 0.5 ? 0 : 1;
    var vragen = volgorde.map(function (k, j) {
      var soort = (j + soortBegin) % 2 === 0 ? 'bedrag' : 'bestemming';
      var goed = kaarten[k][soort];
      // fout: eerst van de andere kaarten, dan uit de rest van de lijst
      var anders = kaarten.filter(function (x, m) { return m !== k; }).map(function (x) { return x[soort]; });
      var rest = (soort === 'bedrag' ? bed.slice(N).map(euro) : best.slice(N));
      var fout = schud(r, anders).concat(schud(r, rest)).slice(0, OPTIES - 1);
      var antwoorden = schud(r, [goed].concat(fout));
      return { kaart: k, soort: soort, antwoorden: antwoorden, goed: antwoorden.indexOf(goed) };
    });

    var kijkEind = toon;                     // de kaarten gaan dicht (eerder als je na toonMin op Klaar drukt)
    var ronde = 0, begin = kijkEind + pauze, einde = D == null ? Infinity : begin + D;
    var treffers = 0, fouten = 0, tijd = 0, klaar = false, vroegKlaar = false;
    var uitslagen = [];
    var laatste = null;

    function zetBegin(b) { begin = b; einde = D == null ? Infinity : begin + D; }
    function eindeSpel() {
      klaar = true;
      ctx.einde({
        treffers: treffers, missers: N - treffers, fouten: fouten, precies: 0,
        reden: treffers === 0 && tijd === N ? 'tijd' : treffers * 2 < N ? 'fouten' : 'klaar'
      });
    }
    function volgende(tEind) {
      ronde++;
      if (ronde >= N) { eindeSpel(); return; }
      zetBegin(tEind + pauze);
    }
    function uitslag(soort, gekozen, ev, t, waarde) {
      var V = vragen[ronde];
      var goed = soort === 'raak';
      if (goed) treffers++; else if (soort === 'fout' || soort === 'vroeg') fouten++; else tijd++;
      uitslagen[ronde] = soort;
      laatste = { soort: soort, t: t, fout: 0, id: ev ? ev.id : null, ronde: ronde, gekozen: gekozen, goed: V.goed, kaart: V.kaart };
      ctx.melding(soort, waarde || 0);
      ctx.geluid(goed ? 'raak' : 'mis');
    }
    function wacht(ev, gekozen) {
      laatste = { soort: 'wacht', t: ctx.t, fout: 0, id: ev.id, ronde: ronde, gekozen: gekozen, goed: null, kaart: null };
      ctx.melding('wacht', 0);
    }

    return {
      open: function (t) { return !klaar && (t < kijkEind ? t >= toonMin : t >= begin); },
      invoer: function (ev) {
        if (klaar || ev.los) return;
        var kijken = ev.t < kijkEind;
        // Klaar met kijken: spatie of Enter, of een tik op de knop Klaar
        var isKlaar = ev.actie === 'klaar' || (kijken && ev.actie === 'kies' && ev.waarde == null && opKlaar(ev.x, ev.y));
        if (isKlaar) {
          if (kijken && ev.t >= toonMin) {
            kijkEind = Math.max(toonMin, ev.t);
            vroegKlaar = true;
            zetBegin(kijkEind + pauze);
            laatste = { soort: 'dicht', t: kijkEind, fout: 0, id: ev.id, ronde: 0, gekozen: null, goed: null, kaart: null };
          } else wacht(ev, null);
          return;
        }
        if (ev.actie !== 'kies') return;
        var gekozen = typeof ev.waarde === 'number' ? ev.waarde : knopVan(ev.x, ev.y);
        if (gekozen == null || gekozen < 0 || gekozen >= OPTIES || ev.t < begin) { wacht(ev, gekozen); return; }
        var t = Math.min(ev.t, einde);
        if (ev.t > einde) uitslag('tijd', gekozen, ev, t);
        else if (ev.t - begin < KORTST - 1) uitslag('vroeg', gekozen, ev, t, KORTST - (ev.t - begin));
        else uitslag(gekozen === vragen[ronde].goed ? 'raak' : 'fout', gekozen, ev, t);
        volgende(t);
      },
      stap: function () {
        if (klaar) return;
        if (ctx.t > einde + SPELING) {
          uitslag('tijd', null, null, einde);
          volgende(einde);
        }
      },
      staat: function () {
        var V = vragen[Math.min(ronde, N - 1)];
        var t = ctx.t;
        return {
          fase: klaar ? 'klaar' : t < kijkEind ? 'kijk' : t < begin ? 'pauze' : 'vraag',
          ronde: ronde, rondes: N, kijkEind: kijkEind, toonMin: toonMin, toon: toon, vroegKlaar: vroegKlaar,
          begin: begin, einde: einde, antwoordMs: D, zonderKlok: D == null,
          kaart: V.kaart, soort: V.soort, antwoorden: V.antwoorden, goed: V.goed,
          treffers: treffers, fouten: fouten, tijd: tijd,
          uitslagen: uitslagen.slice(), laatste: laatste
        };
      },
      // alle kaarten en vragen (het tekenen zet de teksten vóór het spelen klaar)
      kaarten: function () {
        return { kaarten: kaarten.map(function (k) { return Object.assign({}, k); }),
          vragen: vragen.map(function (v) { return { kaart: v.kaart, soort: v.soort, antwoorden: v.antwoorden.slice(), goed: v.goed }; }) };
      }
    };
  }

  // de invoer voor het raamwerk: 1 tot 3 en Klaar (spatie, Enter) uit de tabel; een tik op het veld kiest een antwoord of Klaar
  function acties(T) {
    var I = T.SPELLEN.memory.invoer;
    return { kies: { codes: I.kies.codes, n: I.kies.n, tik: 'veld' }, klaar: { codes: I.klaar.codes } };
  }

  return Object.freeze({ maak: maak, tabel: 'memory', SPELING: SPELING, VELD: VELD, knopVan: knopVan, opKlaar: opKlaar, acties: acties });
});
