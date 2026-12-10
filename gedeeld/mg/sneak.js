/*
 * gedeeld/mg/sneak.js (pakket M1-11): de logica van Sluipen, een timingspel.
 *
 * Het spel: twee lichtbundels schuiven over de vloer naar je toe, met een donker gat ertussen. Stap (spatie, Enter of tik)
 * als het gat precies over de streep bij je voeten ligt. Te vroeg of te laat en je staat in het licht. Eén druk per ronde.
 * Na een goede stap schuif je door naar de volgende dekking; de buit van de klus loopt mee in de balk bovenin.
 *
 * Het doel is een functie van t: gat(t) = (doel − t) / (doel − begin) is de plek van het midden van het gat, 1 bij het begin
 * van de ronde (rechts buiten beeld), 0 op het doelmoment (op de streep), daarna negatief (links voorbij). Het oordeel gebeurt
 * op ev.t met de vensters uit de tabel (ctx.oordeel), niet op het vorige beeld. Het beeld tekent het gat precies zo breed als
 * het venster (vroeg aan de ene kant, laat aan de andere), zodat wat je ziet en wat telt hetzelfde is.
 *
 * Alles komt uit de stand van de tabel (ctx.st): rondes, pauze, doelNa, rondeKlok, vensters en de score.
 * Vorm (ontwerp 02 §4.1): maak(ctx) → { stap, invoer, staat, open, gat, venster }. Geen DOM, geen canvas.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.sneak = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  // Een druk die tot zoveel ms na zijn eigen tijdstip binnenkomt, telt nog voor de ronde (correctie ≤ 150 ms plus een
  // beeld dat hapert tot de pauzegrens van 250 ms). Zelfde afspraak als het proefspel van het raamwerk.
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
    var uitslagen = [];                                 // per ronde: 'precies' | 'raak' | 'vroeg' | 'laat' | 'tijd'
    var laatste = null;                                 // wat het beeld als uitslag van de laatste druk toont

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

    // zonder klok (Ruime timing bij een spel zonder klok) komt het gat elke 2 × (doel − begin) opnieuw langs
    function doelBij(t) {
      if (klok != null) return doel;
      var p = 2 * (doel - begin);
      var k = Math.max(0, Math.round((t - doel) / p));
      return doel + k * p;
    }

    // plek van het gat: 1 bij het begin, 0 op het doel; null tussen twee rondes
    function gat(t) {
      if (klaar || t < begin) return null;
      return (doelBij(t) - t) / (doel - begin);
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
        // de stand van het gat op het moment van de druk: het beeld zet de bundels daar even stil
        laatste = { soort: soort, t: ctx.t, fout: r.fout, id: ev.id, ronde: ronde, gat: (d - ev.t) / (doel - begin), bron: ev.bron,
          rondeBegin: begin, rondeDoel: doel };
        ctx.melding(soort, r.fout);
        ctx.geluid(r.raak ? 'raak' : 'mis');
        volgende(Math.max(begin, ev.t));
      },
      stap: function () {
        if (klaar) return;
        if (ctx.t > einde + SPELING) {
          tijd++;
          uitslagen.push('tijd');
          laatste = { soort: 'tijd', t: ctx.t, fout: 0, id: null, ronde: ronde, gat: null, rondeBegin: begin, rondeDoel: doel };
          ctx.melding('tijd', 0);
          ctx.geluid('mis');
          volgende(einde);
        }
      },
      staat: function () {
        return {
          fase: klaar ? 'klaar' : ctx.t < begin ? 'pauze' : 'ronde',
          ronde: ronde, rondes: N, begin: begin, doel: doel, einde: einde, zonderKlok: klok == null,
          treffers: treffers, precies: precies, tijd: tijd, laatste: laatste, uitslagen: uitslagen
        };
      }
    };
  }

  return Object.freeze({ maak: maak, tabel: 'sneak', SPELING: SPELING });
});
