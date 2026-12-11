/*
 * gedeeld/mg/oefen.js (pakket M2-MG groep 5): de logica van Oefenen in de sportschool, een timingspel (stand van `sneak`).
 *
 * Het spel: je trainer houdt een stootkussen op. Om het kussen trekt een ring samen; sla (spatie, Enter of tik) op het
 * moment dat de ring precies om het kussen sluit. Eén slag per ronde. Na elke slag zie je hoeveel ms je te vroeg of te laat
 * was, en aan het eind je gemiddelde ("Gemiddeld 18 ms te laat", ontwerp 02 §5: oefenen telt niet mee). Zo leer je de
 * timing van je eigen toestel kennen; het raamwerk stelt daarna zelf de correctie bij als je genoeg drukt.
 *
 * Alles uit de stand (ctx.st): rondes, pauze, doelNa, rondeKlok en de vensters (via ctx.oordeel). Per ronde ligt uit het zaad
 * vast: de tijd tot het doel en of het kussen hoog of laag zit (alleen beeld).
 *
 * Vorm (ontwerp 02 §4.1): maak(ctx) → { stap, invoer, staat, open, ring }. Geen DOM, geen canvas (OW.mg.oefen).
 * verslag(ms) geeft de zin voor het eindscherm (de pagina zet hem in naAfloop).
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.oefen = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var SPELING = 400;
  var OP_TIJD = 10;                       // binnen zoveel ms gemiddeld heet het "precies op tijd"

  // de zin voor het gemiddelde van je slagen (ms; positief is te laat)
  function verslag(ms) {
    if (typeof ms !== 'number' || !isFinite(ms)) return 'Nog geen slagen om te meten.';
    var n = Math.round(Math.abs(ms));
    if (n <= OP_TIJD) return 'Gemiddeld precies op tijd. Mooi zo.';
    return 'Gemiddeld ' + n + ' ms te ' + (ms > 0 ? 'laat' : 'vroeg') + '.';
  }

  function maak(ctx) {
    var st = ctx.st;
    var N = st.rondes;
    var pauze = st.pauze * 1000;
    var klok = st.rondeKlok == null ? null : st.rondeKlok * 1000;
    var plan = [];
    for (var i = 0; i < N; i++) {
      plan.push({ doelNa: Math.round((st.doelNa[0] + (st.doelNa[1] - st.doelNa[0]) * ctx.rng()) * 1000), hoog: ctx.rng() < 0.5 });
    }

    var ronde = 0, begin = pauze, doel = begin + plan[0].doelNa, einde = klok == null ? Infinity : begin + klok;
    var treffers = 0, precies = 0, tijd = 0, klaar = false;
    var uitslagen = [], fouten = [];
    var laatste = null;

    function gemiddeld() {
      if (!fouten.length) return null;
      var s = 0;
      for (var i = 0; i < fouten.length; i++) s += fouten[i];
      return Math.round(s / fouten.length);
    }

    function volgende(tEind) {
      ronde++;
      if (ronde >= N) {
        klaar = true;
        ctx.einde({
          treffers: treffers, missers: N - treffers, fouten: 0, precies: precies,
          reden: treffers === 0 && tijd === N ? 'tijd' : treffers * 2 < N ? 'fouten' : 'klaar'
        });
        return;
      }
      begin = tEind + pauze;
      doel = begin + plan[ronde].doelNa;
      einde = klok == null ? Infinity : begin + klok;
    }

    // ring om het kussen: 1 bij het begin van de ronde, 0 als hij precies sluit, negatief daarna (te laat); null in de pauze
    function ring(t) {
      if (klaar || t < begin) return null;
      return (doel - t) / (doel - begin);
    }

    return {
      ring: ring,
      gemiddeld: gemiddeld,
      venster: function (bron) { return ctx.venster(bron); },
      open: function (t) { return !klaar && t >= begin; },
      invoer: function (ev) {
        if (klaar || ev.actie !== 'druk' || ev.los) return;
        if (ev.t < begin) {
          laatste = { soort: 'wacht', t: ctx.t, fout: 0, id: ev.id, ronde: ronde };
          ctx.melding('wacht', 0);
          return;
        }
        var r = ctx.oordeel(doel, ev);
        var soort = r.raak ? (r.precies ? 'precies' : 'raak') : r.kant;
        if (r.raak) { treffers++; if (r.precies) precies++; }
        // het gemiddelde telt alleen slagen die echt op de ring mikten (binnen 3 × het venster), geen paniekdruk
        var v = ctx.venster(ev.bron);
        if (Math.abs(r.fout) <= 3 * Math.max(v.vroeg, v.laat)) fouten.push(r.fout);
        uitslagen.push(soort);
        laatste = { soort: soort, t: ctx.t, fout: r.fout, id: ev.id, ronde: ronde, ring: ring(ev.t), bron: ev.bron, hoog: plan[ronde].hoog };
        ctx.melding(soort, r.fout);
        ctx.geluid(r.raak ? 'raak' : 'mis');
        volgende(Math.max(begin, ev.t));
      },
      stap: function () {
        if (klaar) return;
        if (ctx.t > einde + SPELING) {
          tijd++;
          uitslagen.push('tijd');
          laatste = { soort: 'tijd', t: ctx.t, fout: 0, id: null, ronde: ronde, ring: null, hoog: plan[ronde].hoog };
          ctx.melding('tijd', 0);
          ctx.geluid('mis');
          volgende(einde);
        }
      },
      staat: function () {
        var P = plan[Math.min(ronde, N - 1)];
        return {
          fase: klaar ? 'klaar' : ctx.t < begin ? 'pauze' : 'ronde',
          ronde: ronde, rondes: N, begin: begin, doel: doel, einde: einde, hoog: P.hoog,
          treffers: treffers, precies: precies, tijd: tijd, gemiddeld: gemiddeld(), metingen: fouten.length,
          laatste: laatste, uitslagen: uitslagen.slice()
        };
      }
    };
  }

  return Object.freeze({ maak: maak, tabel: 'sneak', SPELING: SPELING, verslag: verslag });
});
