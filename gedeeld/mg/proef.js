/*
 * gedeeld/mg/proef.js (pakket M1-09): de logica van het proefspel waarmee de test het raamwerk bewijst.
 * Geen echt spel: het hoort bij geen klus en telt niet mee in het register (mg/teken/proef.js registreert het alleen als de
 * testhaak er is). Echte spellen zijn eigen pakketten (M1-10 en verder) met dezelfde vorm.
 *
 * Het spel: een naald loopt per ronde van links naar de streep in het midden en verder. Druk (spatie, Enter of tik op het
 * veld) als hij de streep raakt. Eén druk per ronde. Alles komt uit de stand van de tabel (ctx.st) van het timingspel
 * waarvan het proefspel de regels leent (standaard `sneak`): rondes, pauze, doelNa, rondeKlok, vensters en score.
 *
 * Vorm (ontwerp 02 §4.1): maak(ctx, opties) → { stap(dt), invoer(ev), staat(), x(t), open(t) }.
 *   - het doel is een functie van t: x(t) is de plek van de naald, de streep ligt op 0,5; het oordeel gebeurt op ev.t
 *     (ctx.oordeel), dus niet op de stand van het vorige beeld;
 *   - een druk tussen twee rondes telt niet en krijgt de melding `wacht` (nooit stil negeren);
 *   - geen druk: de ronde is mis na rondeKlok (plus een speling voor invoer die later binnenkomt dan zijn tijdstip).
 * Raakt geen DOM en geen canvas: draait in Node (CommonJS) en in de browser (OW.mg.proef).
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.proef = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  // Een druk die tot zoveel ms na zijn eigen tijdstip binnenkomt, telt nog voor de ronde (correctie ≤ 150 ms plus een
  // beeld dat hapert tot de pauzegrens van 250 ms).
  var SPELING = 400;

  function maak(ctx) {
    var st = ctx.st;
    var N = st.rondes;
    var pauze = st.pauze * 1000;
    var klok = st.rondeKlok == null ? null : st.rondeKlok * 1000;
    var doelNa = [];
    for (var i = 0; i < N; i++) doelNa.push(Math.round((st.doelNa[0] + (st.doelNa[1] - st.doelNa[0]) * ctx.rng()) * 1000));

    var ronde = 0, begin = pauze, doel = begin + doelNa[0], einde = klok == null ? Infinity : begin + klok;
    var treffers = 0, precies = 0, tijd = 0, klaar = false;
    var laatste = null;                                 // {soort, t, fout, id}: wat het beeld als uitslag van de druk toont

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
      doel = begin + doelNa[ronde];
      einde = klok == null ? Infinity : begin + klok;
    }

    // plek van de naald: 0 bij het begin, 0,5 op het doelmoment, 1 daarna, en zo heen en weer
    function x(t) {
      if (t < begin) return 0;
      var u = (t - begin) / (doel - begin) * 0.5;
      var f = u % 2;
      return f <= 1 ? f : 2 - f;
    }
    // zonder klok (Ruime timing bij een spel zonder klok) komt de naald elke 2 × (doel − begin) weer langs de streep
    function doelBij(t) {
      if (klok != null) return doel;
      var p = 2 * (doel - begin);
      var k = Math.max(0, Math.round((t - doel) / p));
      return doel + k * p;
    }

    return {
      x: x,
      open: function (t) { return !klaar && t >= begin; },
      invoer: function (ev) {
        if (klaar || ev.actie !== 'druk' || ev.los) return;
        if (ev.t < begin) {
          laatste = { soort: 'wacht', t: ctx.t, fout: 0, id: ev.id };
          ctx.melding('wacht', 0);
          return;
        }
        var r = ctx.oordeel(doelBij(ev.t), ev);
        var soort = r.raak ? (r.precies ? 'precies' : 'raak') : r.kant;
        if (r.raak) { treffers++; if (r.precies) precies++; }
        laatste = { soort: soort, t: ctx.t, fout: r.fout, id: ev.id };
        ctx.melding(soort, r.fout);
        ctx.geluid(r.raak ? 'raak' : 'mis');
        volgende(Math.max(begin, ev.t));
      },
      stap: function () {
        if (klaar) return;
        if (ctx.t > einde + SPELING) {
          tijd++;
          laatste = { soort: 'tijd', t: ctx.t, fout: 0, id: null };
          ctx.melding('tijd', 0);
          ctx.geluid('mis');
          volgende(einde);
        }
      },
      staat: function () {
        return {
          fase: klaar ? 'klaar' : ctx.t < begin ? 'pauze' : 'ronde',
          ronde: ronde, rondes: N, begin: begin, doel: doel, einde: einde, zonderKlok: klok == null,
          treffers: treffers, precies: precies, tijd: tijd, laatste: laatste
        };
      }
    };
  }

  return Object.freeze({ maak: maak, tabel: 'sneak', SPELING: SPELING });
});
