/*
 * gedeeld/mg/opdracht.js (pakket M2-MG groep 5): de logica van het opdrachtspel van Straat › Huurmoord, een timingspel
 * (stand van `sneak` in de tabel; dezelfde stand waarmee de server een contract met spel `sneak` naspeelt).
 *
 * Het spel: je ligt 's nachts op een dak. Aan de overkant schuift een schietschijf over een rail langs de ramen. Je vizier
 * staat stil op het gouden kruis. Druk (spatie, Enter of tik) op het moment dat het midden van de schijf door het kruis gaat.
 * Eén druk per ronde, één doorgang per schijf. Te vroeg of te laat: mis, en het beeld laat zien hoe ver de schijf ernaast
 * zat. Een abstract doel: timing en richten, geen mensen als doelwit.
 *
 * Alles uit de stand (ctx.st): rondes, pauze, doelNa (tijd van het begin van een ronde tot de schijf in het kruis is),
 * rondeKlok (geen druk: mis) en de vensters (via ctx.oordeel). Per ronde ligt vooraf vast uit het zaad: de tijd tot het
 * kruis, de kant waar de schijf vandaan komt en de rail (hoog of laag raam).
 *
 * Vorm (ontwerp 02 §4.1): maak(ctx) → { stap, invoer, staat, open, gat }. Geen DOM, geen canvas (OW.mg.opdracht).
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.opdracht = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var SPELING = 400;

  function maak(ctx) {
    var st = ctx.st;
    var N = st.rondes;
    var pauze = st.pauze * 1000;
    var klok = st.rondeKlok == null ? null : st.rondeKlok * 1000;
    var plan = [];
    for (var i = 0; i < N; i++) {
      plan.push({
        doelNa: Math.round((st.doelNa[0] + (st.doelNa[1] - st.doelNa[0]) * ctx.rng()) * 1000),
        kant: ctx.rng() < 0.5 ? -1 : 1,            // −1: van links naar rechts, 1: van rechts naar links
        rail: ctx.rng() < 0.5 ? 0 : 1               // 0 hoog, 1 laag
      });
    }

    var ronde = 0, begin = pauze, doel = begin + plan[0].doelNa, einde = klok == null ? Infinity : begin + klok;
    var treffers = 0, precies = 0, tijd = 0, klaar = false;
    var uitslagen = [];
    var laatste = null;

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

    // zonder klok (Ruime timing) komt de schijf heen en weer langs: elke 2 × (doel − begin) opnieuw door het kruis
    function doelBij(t) {
      if (klok != null) return doel;
      var p = 2 * (doel - begin);
      var k = Math.max(0, Math.round((t - doel) / p));
      return doel + k * p;
    }

    // plek van de schijf: 1 bij het begin van de ronde, 0 in het kruis, negatief erna; null tussen twee rondes
    function gat(t) {
      if (klaar || t < begin) return null;
      if (klok == null) {
        var p = 2 * (doel - begin), u = ((t - begin) % (2 * p)) / p;     // 0..2: heen en terug
        return u <= 1 ? 1 - 2 * u : -1 + 2 * (u - 1);
      }
      return (doel - t) / (doel - begin);
    }

    return {
      gat: gat,
      venster: function (bron) { return ctx.venster(bron); },
      open: function (t) { return !klaar && t >= begin; },
      invoer: function (ev) {
        if (klaar || ev.actie !== 'druk' || ev.los) return;
        if (ev.t < begin) {
          laatste = { soort: 'wacht', t: ctx.t, fout: 0, id: ev.id, ronde: ronde };
          ctx.melding('wacht', 0);
          return;
        }
        var d = doelBij(ev.t);
        var r = ctx.oordeel(d, ev);
        var soort = r.raak ? (r.precies ? 'precies' : 'raak') : r.kant;
        if (r.raak) { treffers++; if (r.precies) precies++; }
        uitslagen.push(soort);
        laatste = { soort: soort, t: ctx.t, fout: r.fout, id: ev.id, ronde: ronde, gat: gat(ev.t), bron: ev.bron,
          kant: plan[ronde].kant, rail: plan[ronde].rail };
        ctx.melding(soort, r.fout);
        ctx.geluid(r.raak ? 'raak' : 'mis');
        volgende(Math.max(begin, ev.t));
      },
      stap: function () {
        if (klaar) return;
        if (ctx.t > einde + SPELING) {
          tijd++;
          uitslagen.push('tijd');
          laatste = { soort: 'tijd', t: ctx.t, fout: 0, id: null, ronde: ronde, gat: null, kant: plan[ronde].kant, rail: plan[ronde].rail };
          ctx.melding('tijd', 0);
          ctx.geluid('mis');
          volgende(einde);
        }
      },
      staat: function () {
        var P = plan[Math.min(ronde, N - 1)];
        return {
          fase: klaar ? 'klaar' : ctx.t < begin ? 'pauze' : 'ronde',
          ronde: ronde, rondes: N, begin: begin, doel: doel, einde: einde, zonderKlok: klok == null,
          kant: P.kant, rail: P.rail, treffers: treffers, precies: precies, tijd: tijd, laatste: laatste, uitslagen: uitslagen.slice()
        };
      }
    };
  }

  return Object.freeze({ maak: maak, tabel: 'sneak', SPELING: SPELING });
});
