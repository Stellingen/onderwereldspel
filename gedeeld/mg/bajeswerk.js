/*
 * gedeeld/mg/bajeswerk.js (pakket M2-MG groep 5): de logica van het bajeswerk, vier korte klusjes in de cel (ontwerp 01
 * §7.3: elk 2 min straf eraf bij een goed resultaat, betaalt wit geld; inventaris 04: wasserij, keuken, werkplaats,
 * bibliotheek). Elke variant leent de stand van een spel van dezelfde soort uit de tabel:
 *
 *   was     (stand `sort`, keuze uit 2)   De wasserij: kleding komt over de band. Oranje overall naar links (1, ←, tik links),
 *                                         wit beddengoed naar rechts (2, →, tik rechts). Een fout telt met de gokcorrectie.
 *   keuken  (stand `deal`, timing)        De keuken: een dienblad schuift onder de pollepel door. Schep op (spatie, Enter,
 *                                         tik) als het bord precies onder de lepel staat. Eén doorgang per blad.
 *   werk    (stand `saw`, timing)         De werkplaats: de pers stampt nummerborden, niet altijd even snel. Druk op elke slag
 *                                         als de stempel de plaat raakt. Een gemiste slag telt als te laat.
 *   boek    (stand `memory`, keuze uit 3) De bibliotheek: op de kar liggen boeken met elk een vak in de kast. Onthoud ze
 *                                         (eerder klaar met spatie of de knop), daarna per boek: in welk vak hoort het?
 *
 * Bajeswerk is een klusje in de cel en groeit niet mee met je rang: de pagina speelt het op rang 0 (MG.speel(id, {rangKlus: 0}));
 * dan blijft elk klusje tussen 9 en 18 s. Op rang 19 zou de wasserij 12 rondes en ±19 s duren.
 * Alles komt uit de stand van de tabel (ctx.st): rondes, pauze, vensters, antwoordtijd en score. Vooraf vast uit het zaad.
 * Vorm (ontwerp 02 §4.1): VARIANTEN[v].maak(ctx) → { stap, invoer, staat, open, … }. Geen DOM, geen canvas
 * (OW.mg.bajeswerk). acties(T, v) geeft de invoer voor het raamwerk.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.bajeswerk = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var SPELING = 400;
  var MIDDEN_X = 180;                     // wasserij: een tik links van het midden is oranje (0), rechts wit (1)

  function schud(r, lijst) {
    var a = lijst.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; }
    return a;
  }
  function eindVan(ctx, N, treffers, fouten, precies, tijd) {
    ctx.einde({
      treffers: treffers, missers: N - treffers, fouten: fouten, precies: precies,
      reden: treffers === 0 && tijd === N ? 'tijd' : treffers * 2 < N ? 'fouten' : 'klaar'
    });
  }

  // =================================================================================================== wasserij (keuze 2)
  var WAS = ['overall', 'shirt', 'broek', 'laken', 'handdoek', 'sok'];
  function maakWas(ctx) {
    var st = ctx.st, N = st.rondes, r = ctx.rng;
    var pauze = st.pauze * 1000;
    var antwoord = st.antwoord == null ? null : st.antwoord * 1000;
    var stukken = [], rij = [];
    for (var i = 0; i < N; i++) {
      var wit = r() < 0.5;
      if (rij.length >= 2 && rij[rij.length - 1] === wit && rij[rij.length - 2] === wit) wit = !wit;   // nooit drie op rij
      rij.push(wit);
      var vorm = wit ? WAS[3 + Math.floor(r() * 3) % 3] : WAS[Math.floor(r() * 3) % 3];
      stukken.push({ goed: wit ? 1 : 0, kleur: wit ? 'wit' : 'oranje', vorm: vorm, draai: Math.round((r() - 0.5) * 16) });
    }
    var ronde = 0, begin = pauze, deadline = antwoord == null ? Infinity : begin + antwoord;
    var treffers = 0, fouten = 0, tijd = 0, klaar = false, uitslagen = [], laatste = null;
    function volgende(tEind) {
      ronde++;
      if (ronde >= N) { klaar = true; eindVan(ctx, N, treffers, fouten, 0, tijd); return; }
      begin = tEind + pauze;
      deadline = antwoord == null ? Infinity : begin + antwoord;
    }
    function uitslag(soort, gekozen, ev) {
      if (soort === 'raak') treffers++; else if (soort === 'fout') fouten++; else tijd++;
      uitslagen.push(soort);
      laatste = { soort: soort, t: ctx.t, id: ev ? ev.id : null, ronde: ronde, gekozen: gekozen, goed: stukken[ronde].goed, stuk: stukken[ronde] };
      ctx.melding(soort, 0);
      ctx.geluid(soort === 'raak' ? 'raak' : 'mis');
    }
    return {
      stukken: stukken,
      open: function (t) { return !klaar && t >= begin; },
      rest: function (t) { return klaar || t < begin || antwoord == null ? null : Math.max(0, Math.min(1, (deadline - t) / antwoord)); },
      invoer: function (ev) {
        if (klaar || ev.actie !== 'kies' || ev.los) return;
        var w = typeof ev.waarde === 'number' ? ev.waarde : (typeof ev.x === 'number' ? (ev.x < MIDDEN_X ? 0 : 1) : null);
        if (w == null || w < 0 || w > 1 || ev.t < begin) {
          laatste = { soort: 'wacht', t: ctx.t, id: ev.id, ronde: ronde, gekozen: w, goed: null, stuk: null };
          ctx.melding('wacht', 0);
          return;
        }
        if (ev.t > deadline) { uitslag('tijd', null, ev); volgende(deadline); return; }
        uitslag(w === stukken[ronde].goed ? 'raak' : 'fout', w, ev);
        volgende(Math.max(begin, ev.t));
      },
      stap: function () {
        if (klaar) return;
        if (ctx.t > deadline + SPELING) { uitslag('tijd', null, null); volgende(deadline); }
      },
      staat: function () {
        return {
          fase: klaar ? 'klaar' : ctx.t < begin ? 'pauze' : 'vraag', ronde: ronde, rondes: N, begin: begin, deadline: deadline,
          zonderKlok: antwoord == null, stuk: stukken[Math.min(ronde, N - 1)], goed: stukken[Math.min(ronde, N - 1)].goed,
          treffers: treffers, fouten: fouten, tijd: tijd, laatste: laatste, uitslagen: uitslagen.slice()
        };
      }
    };
  }

  // =================================================================================================== keuken (één doorgang)
  var GERECHT = ['stamppot', 'rijst', 'soep', 'pasta', 'bonen'];
  function maakKeuken(ctx) {
    var st = ctx.st, N = st.rondes;
    var pauze = st.pauze * 1000;
    var klok = st.rondeKlok == null ? null : st.rondeKlok * 1000;
    var plan = [];
    for (var i = 0; i < N; i++) {
      plan.push({ doelNa: Math.round((st.doelNa[0] + (st.doelNa[1] - st.doelNa[0]) * ctx.rng()) * 1000),
        gerecht: GERECHT[Math.floor(ctx.rng() * GERECHT.length) % GERECHT.length] });
    }
    var ronde = 0, begin = pauze, doel = begin + plan[0].doelNa, einde = klok == null ? Infinity : begin + klok;
    var treffers = 0, precies = 0, tijd = 0, klaar = false, uitslagen = [], laatste = null;
    function volgende(tEind) {
      ronde++;
      if (ronde >= N) { klaar = true; eindVan(ctx, N, treffers, 0, precies, tijd); return; }
      begin = tEind + pauze;
      doel = begin + plan[ronde].doelNa;
      einde = klok == null ? Infinity : begin + klok;
    }
    // plek van het bord: 1 bij het begin, 0 onder de lepel, negatief erna; null in de pauze
    function blad(t) { return klaar || t < begin ? null : (doel - t) / (doel - begin); }
    return {
      blad: blad,
      venster: function (bron) { return ctx.venster(bron); },
      open: function (t) { return !klaar && t >= begin; },
      invoer: function (ev) {
        if (klaar || ev.actie !== 'druk' || ev.los) return;
        if (ev.t < begin) { laatste = { soort: 'wacht', t: ctx.t, fout: 0, id: ev.id, ronde: ronde }; ctx.melding('wacht', 0); return; }
        var r = ctx.oordeel(doel, ev);
        var soort = r.raak ? (r.precies ? 'precies' : 'raak') : r.kant;
        if (r.raak) { treffers++; if (r.precies) precies++; }
        uitslagen.push(soort);
        laatste = { soort: soort, t: ctx.t, fout: r.fout, id: ev.id, ronde: ronde, blad: blad(ev.t), gerecht: plan[ronde].gerecht };
        ctx.melding(soort, r.fout);
        ctx.geluid(r.raak ? 'raak' : 'mis');
        volgende(Math.max(begin, ev.t));
      },
      stap: function () {
        if (klaar) return;
        if (ctx.t > einde + SPELING) {
          tijd++;
          uitslagen.push('tijd');
          laatste = { soort: 'tijd', t: ctx.t, fout: 0, id: null, ronde: ronde, blad: null, gerecht: plan[ronde].gerecht };
          ctx.melding('tijd', 0);
          ctx.geluid('mis');
          volgende(einde);
        }
      },
      staat: function () {
        return {
          fase: klaar ? 'klaar' : ctx.t < begin ? 'pauze' : 'ronde', ronde: ronde, rondes: N, begin: begin, doel: doel, einde: einde,
          gerecht: plan[Math.min(ronde, N - 1)].gerecht, treffers: treffers, precies: precies, tijd: tijd,
          laatste: laatste, uitslagen: uitslagen.slice()
        };
      }
    };
  }

  // =================================================================================================== werkplaats (ritme)
  // De pers stampt niet in een vaste maat: elke slag duurt een eigen tijd (slagVariatie uit de tabel, saw: 0,8 tot 1,2 × de
  // maat, vooraf vast uit het zaad) en de eerste slag komt na een aanloop van 0 tot 1 slag, zodat je moet kijken waar de
  // stempel is. Een metronoom die op de gemiddelde maat drukt, verliest (tests/speel/stromen/bajes.test.js). De stempel
  // zakt in elke slag van boven naar de plaat (het doel) en veert terug.
  var WERK_VAR = [0.8, 1.2];
  function variatie(st) {
    if (st.slagVariatie) return st.slagVariatie;
    var T = typeof module === 'object' && module && module.exports && typeof require === 'function' ? require('./tabel')
      : (typeof globalThis === 'object' && globalThis.OW && globalThis.OW.mg && globalThis.OW.mg.tabel) || null;
    var rij = T && T.SPELLEN && (T.SPELLEN[st.spel] || T.SPELLEN.saw);
    return (rij && rij.slagVariatie) || WERK_VAR;
  }
  function maakWerk(ctx) {
    var st = ctx.st, N = st.rondes, V = variatie(st);
    var P = st.doelNa[0] * 1000;                          // gemiddelde duur van één slag (tabel)
    var start = Math.max(st.pauze * 1000, 0) + Math.round(P * ctx.rng());   // aanloop van 0 tot 1 slag
    var duur = [], doelen = [];
    var som = start;
    for (var i = 0; i < N; i++) {
      duur.push(Math.round(P * (V[0] + (V[1] - V[0]) * ctx.rng())));
      som += duur[i];
      doelen.push(som);
    }
    var ronde = 0, treffers = 0, precies = 0, tijd = 0, afgelopen = false, klaar = false;
    var uitslagen = [], laatste = null;
    function doel(k) { return doelen[Math.max(0, Math.min(N - 1, k))]; }
    function begin(k) { return k <= 0 ? start : doelen[k - 1]; }
    // de slag waar tijd t bij hoort: de slag met het dichtstbijzijnde doel (grens halverwege twee doelen)
    function slagVan(t) {
      for (var k = 0; k < N - 1; k++) if (t < (doelen[k] + doelen[k + 1]) / 2) return k;
      return N - 1;
    }
    function tel(soort, ev, fout) {
      if (soort === 'precies' || soort === 'raak') { treffers++; if (soort === 'precies') precies++; }
      else if (soort === 'tijd') tijd++;
      uitslagen.push(soort);
      laatste = { soort: soort, t: ctx.t, fout: fout || 0, id: ev ? ev.id : null, ronde: ronde, doel: doel(ronde) };
      ctx.melding(soort, fout || 0);
      ctx.geluid(soort === 'precies' || soort === 'raak' ? 'raak' : 'mis');
      ronde++;
      if (ronde >= N) afgelopen = true;
    }
    function sluit() { if (!klaar) { klaar = true; eindVan(ctx, N, treffers, 0, precies, tijd); } }
    function grensNa(k) { return k >= N - 1 ? doel(k) + duur[k] / 2 : (doelen[k] + doelen[k + 1]) / 2; }
    return {
      P: P,
      doel: doel,
      duur: function (k) { return duur[Math.max(0, Math.min(N - 1, k))]; },
      // stand van de stempel: 1 boven, 0 op de plaat (het doel); zakt naar elk doel en veert daarna terug
      stempel: function (t) {
        if (t <= start) return 1;
        if (t >= doelen[N - 1]) return Math.min(1, (t - doelen[N - 1]) / (0.35 * P));
        var k = 0;
        while (t > doelen[k]) k++;
        var van = begin(k), naar = doelen[k];
        var op = k > 0 ? 0.35 * duur[k] : 0;              // na de vorige slag eerst terugveren
        if (t < van + op) return (t - van) / op;
        return Math.max(0, Math.min(1, (naar - t) / Math.max(1, naar - van - op)));
      },
      venster: function (bron) { return ctx.venster(bron); },
      open: function (t) { return !afgelopen && t >= start && slagVan(t) >= ronde; },
      invoer: function (ev) {
        if (afgelopen || ev.actie !== 'druk' || ev.los) return;
        if (ev.t < start + duur[0] / 2) { laatste = { soort: 'wacht', t: ctx.t, fout: 0, id: ev.id, ronde: ronde, doel: doel(ronde) }; ctx.melding('wacht', 0); return; }
        var k = slagVan(ev.t);
        if (k < ronde) {
          laatste = { soort: 'wacht', t: ctx.t, fout: 0, id: ev.id, ronde: ronde - 1, doel: doel(ronde - 1) };
          ctx.melding('wacht', 0);
          return;
        }
        while (ronde < k) tel('tijd', null, 0);
        var r = ctx.oordeel(doel(ronde), ev);
        tel(r.raak ? (r.precies ? 'precies' : 'raak') : r.kant, ev, r.fout);
        if (afgelopen && ctx.t >= doel(N - 1)) sluit();
      },
      stap: function () {
        if (klaar) return;
        if (afgelopen) { if (ctx.t >= doel(N - 1)) sluit(); return; }
        while (!afgelopen && ctx.t > grensNa(ronde) + SPELING) tel('tijd', null, 0);
        if (afgelopen && ctx.t >= doel(N - 1)) sluit();
      },
      staat: function () {
        var k = Math.min(ronde, N - 1);
        return {
          fase: klaar ? 'klaar' : afgelopen ? 'uit' : ctx.t < start ? 'pauze' : 'ronde', ronde: ronde, rondes: N, P: P, start: start,
          begin: begin(k), doel: doel(k), duur: duur[k], treffers: treffers, precies: precies, tijd: tijd, laatste: laatste, uitslagen: uitslagen.slice()
        };
      }
    };
  }

  // =================================================================================================== bibliotheek (onthouden)
  var BOEK = Object.freeze({
    B: 360, H: 640, rand: 6,
    knoppen: Object.freeze([0, 1, 2].map(function (i) { return Object.freeze({ x: 14 + i * 114, y: 470, b: 104, h: 96 }); })),
    klaar: Object.freeze({ x: 90, y: 488, b: 180, h: 56 })
  });
  var KLEUREN = ['rood', 'blauw', 'groen', 'geel', 'paars', 'oranje', 'bruin'];
  var VAKKEN = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  function knopVan(x, y) {
    if (typeof x !== 'number' || typeof y !== 'number') return null;
    for (var i = 0; i < BOEK.knoppen.length; i++) {
      var k = BOEK.knoppen[i], r = BOEK.rand;
      if (x >= k.x - r && x <= k.x + k.b + r && y >= k.y - r && y <= k.y + k.h + r) return i;
    }
    return null;
  }
  function opKlaar(x, y) {
    var k = BOEK.klaar, r = BOEK.rand;
    return typeof x === 'number' && typeof y === 'number' && x >= k.x - r && x <= k.x + k.b + r && y >= k.y - r && y <= k.y + k.h + r;
  }
  function maakBoek(ctx) {
    var st = ctx.st, N = st.rondes, r = ctx.rng;
    var pauze = st.pauze * 1000;
    var D = st.antwoord == null ? null : st.antwoord * 1000;
    var toon = st.toon * 1000, toonMin = st.toonMin * 1000;
    var kl = schud(r, KLEUREN), vk = schud(r, VAKKEN);
    var boeken = [];
    for (var i = 0; i < N; i++) boeken.push({ kleur: kl[i], vak: vk[i] });
    var volgorde = schud(r, boeken.map(function (b, j) { return j; }));
    var vragen = volgorde.map(function (k) {
      var goed = boeken[k].vak;
      var anders = schud(r, boeken.filter(function (x, m) { return m !== k; }).map(function (x) { return x.vak; }))
        .concat(schud(r, vk.slice(N)));
      var antwoorden = schud(r, [goed].concat(anders.slice(0, 2)));
      return { boek: k, kleur: boeken[k].kleur, antwoorden: antwoorden, goed: antwoorden.indexOf(goed) };
    });
    var kijkEind = toon, ronde = 0, begin = kijkEind + pauze, einde = D == null ? Infinity : begin + D;
    var treffers = 0, fouten = 0, tijd = 0, klaar = false, uitslagen = [], laatste = null;
    function zetBegin(b) { begin = b; einde = D == null ? Infinity : begin + D; }
    function volgende(tEind) {
      ronde++;
      if (ronde >= N) { klaar = true; eindVan(ctx, N, treffers, fouten, 0, tijd); return; }
      zetBegin(tEind + pauze);
    }
    function uitslag(soort, gekozen, ev) {
      var V = vragen[ronde];
      if (soort === 'raak') treffers++; else if (soort === 'fout') fouten++; else tijd++;
      uitslagen.push(soort);
      laatste = { soort: soort, t: ctx.t, id: ev ? ev.id : null, ronde: ronde, gekozen: gekozen, goed: V.goed, boek: V.boek };
      ctx.melding(soort, 0);
      ctx.geluid(soort === 'raak' ? 'raak' : 'mis');
    }
    function wacht(ev, gekozen) {
      laatste = { soort: 'wacht', t: ctx.t, id: ev.id, ronde: ronde, gekozen: gekozen, goed: null, boek: null };
      ctx.melding('wacht', 0);
    }
    return {
      boeken: boeken,
      vragen: vragen,
      open: function (t) { return !klaar && (t < kijkEind ? t >= toonMin : t >= begin); },
      rest: function (t) { return klaar || t < begin || D == null ? null : Math.max(0, Math.min(1, (einde - t) / D)); },
      invoer: function (ev) {
        if (klaar || ev.los) return;
        var kijken = ev.t < kijkEind;
        var isKlaar = ev.actie === 'klaar' || (kijken && ev.actie === 'kies' && ev.waarde == null && opKlaar(ev.x, ev.y));
        if (isKlaar) {
          if (kijken && ev.t >= toonMin) {
            kijkEind = Math.max(toonMin, ev.t);
            zetBegin(kijkEind + pauze);
            laatste = { soort: 'dicht', t: kijkEind, id: ev.id, ronde: 0, gekozen: null, goed: null, boek: null };
          } else wacht(ev, null);
          return;
        }
        if (ev.actie !== 'kies') return;
        var w = typeof ev.waarde === 'number' ? ev.waarde : knopVan(ev.x, ev.y);
        if (w == null || w < 0 || w > 2 || ev.t < begin) { wacht(ev, w); return; }
        if (ev.t > einde) { uitslag('tijd', w, ev); volgende(einde); return; }
        uitslag(w === vragen[ronde].goed ? 'raak' : 'fout', w, ev);
        volgende(Math.max(begin, ev.t));
      },
      stap: function () {
        if (klaar) return;
        if (ctx.t > einde + SPELING) { uitslag('tijd', null, null); volgende(einde); }
      },
      staat: function () {
        var V = vragen[Math.min(ronde, N - 1)], t = ctx.t;
        return {
          fase: klaar ? 'klaar' : t < kijkEind ? 'kijk' : t < begin ? 'pauze' : 'vraag', ronde: ronde, rondes: N,
          kijkEind: kijkEind, toonMin: toonMin, toon: toon, begin: begin, einde: einde, zonderKlok: D == null,
          boek: V.boek, kleur: V.kleur, antwoorden: V.antwoorden, goed: V.goed,
          treffers: treffers, fouten: fouten, tijd: tijd, laatste: laatste, uitslagen: uitslagen.slice()
        };
      }
    };
  }

  var VARIANTEN = Object.freeze({
    was: Object.freeze({ id: 'bajes-was', tabel: 'sort', maak: maakWas }),
    keuken: Object.freeze({ id: 'bajes-keuken', tabel: 'deal', maak: maakKeuken }),
    werk: Object.freeze({ id: 'bajes-werk', tabel: 'saw', maak: maakWerk }),
    boek: Object.freeze({ id: 'bajes-boek', tabel: 'memory', maak: maakBoek })
  });

  // de invoer voor het raamwerk per variant (cijfers en pijlen uit de tabel; een tik op het veld, de plek beslist)
  function acties(T, v) {
    if (v === 'was') {
      var k = T.SPELLEN.sort.invoer.kies;
      return { kies: { codes: k.codes, n: k.n, extra: k.extra, tik: 'veld' } };
    }
    if (v === 'boek') {
      var I = T.SPELLEN.memory.invoer;
      return { kies: { codes: I.kies.codes, n: I.kies.n, tik: 'veld' }, klaar: { codes: I.klaar.codes } };
    }
    return { druk: { codes: T.SPELLEN.deal.invoer.druk.codes, tik: 'veld' } };
  }

  return Object.freeze({ VARIANTEN: VARIANTEN, SPELING: SPELING, MIDDEN_X: MIDDEN_X, BOEK: BOEK, knopVan: knopVan, opKlaar: opKlaar,
    WAS: WAS, GERECHT: GERECHT, KLEUREN: KLEUREN, acties: acties });
});
