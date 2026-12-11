/*
 * gedeeld/mg/deal.js (pakket M2-MG): de logica van Dealen, een timingspel.
 *
 * Het spel: je koper doet een bod dat steeds hoger wordt. Een wijzer schuift van links naar rechts over de prijsbalk; ergens
 * op de balk ligt een groen stuk: daar is de prijs goed. Sla toe (spatie, Enter of tik) als de wijzer in het groen staat.
 * Te vroeg is te goedkoop, te laat is te duur en de koper haakt af. Eén druk per ronde (één deal per ronde).
 *
 * De wijzer is een functie van t: wijzer(t) = midden − V × (doel − t) / 1000, met V de vaste snelheid in balk per seconde.
 * Op het doelmoment staat hij precies in het midden van het groene stuk. Het groene stuk is precies zo breed als het venster
 * (vroeg × V links, laat × V rechts), zodat wat je ziet en wat telt hetzelfde is. Het oordeel gebeurt op ev.t met de
 * vensters uit de tabel (ctx.oordeel), niet op het vorige beeld.
 *
 * Alles komt uit de stand van de tabel (ctx.st): rondes, pauze, doelNa, rondeKlok, vensters en de score.
 * Vorm (ontwerp 02 §4.1): maak(ctx) → { stap, invoer, staat, open, wijzer, venster, V }. Geen DOM, geen canvas.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.deal = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var SPELING = 400;                  // zelfde afspraak als de andere spellen: late invoer telt nog voor de ronde
  var V = 0.75;                       // snelheid van de wijzer in balkbreedtes per seconde (tempo 1)
  var MIDDEN = [0.44, 0.78];          // waar het groene stuk kan liggen (deel van de balk)

  // waar het bod over gaat: wat de koper koopt en de prijs links en rechts op de balk (in hele euro's)
  var WAREN = [
    { wat: 'Een doos telefoons', van: 900, tot: 2600 },
    { wat: 'Een gestolen racefiets', van: 300, tot: 1400 },
    { wat: 'Een tas horloges', van: 1500, tot: 5200 },
    { wat: 'Een partij sneakers', van: 600, tot: 2200 },
    { wat: 'Een schilderij', van: 2500, tot: 9000 },
    { wat: 'Een kist sigaretten', van: 700, tot: 2400 },
    { wat: 'Twee laptops', van: 800, tot: 2300 }
  ];

  function maak(ctx) {
    var st = ctx.st;
    var N = st.rondes;
    var pauze = st.pauze * 1000;
    var klok = st.rondeKlok == null ? null : st.rondeKlok * 1000;
    var v = V * st.tempo / 1000;      // balk per ms
    var rondes = [], vorige = -1;
    for (var i = 0; i < N; i++) {
      var w = Math.floor(ctx.rng() * WAREN.length);
      if (w === vorige) w = (w + 1) % WAREN.length;
      vorige = w;
      rondes.push({
        doelNa: Math.round((st.doelNa[0] + (st.doelNa[1] - st.doelNa[0]) * ctx.rng()) * 1000),
        midden: Math.round((MIDDEN[0] + (MIDDEN[1] - MIDDEN[0]) * ctx.rng()) * 1000) / 1000,
        waar: w
      });
    }

    var ronde = 0, begin = pauze, doel = begin + rondes[0].doelNa, einde = klok == null ? Infinity : begin + klok;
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
      doel = begin + rondes[ronde].doelNa;
      einde = klok == null ? Infinity : begin + klok;
    }

    // plek van de wijzer op de balk (0 links, 1 rechts; mag erbuiten) op tijd t; null tussen twee rondes
    function wijzer(t) {
      if (klaar || t < begin) return null;
      return rondes[ronde].midden - v * (doel - t);
    }

    return {
      V: v,
      rondes: rondes,
      WAREN: WAREN,
      wijzer: wijzer,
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
        uitslagen.push(soort);
        var R = rondes[ronde];
        // de stand van de wijzer op het moment van de druk: het beeld zet hem daar stil
        laatste = { soort: soort, t: ctx.t, fout: r.fout, id: ev.id, ronde: ronde, bron: ev.bron, plek: R.midden - v * (doel - ev.t),
          midden: R.midden, waar: R.waar, rondeBegin: begin, rondeDoel: doel };
        ctx.melding(soort, r.fout);
        ctx.geluid(r.raak ? 'raak' : 'mis');
        volgende(Math.max(begin, ev.t));
      },
      stap: function () {
        if (klaar) return;
        if (ctx.t > einde + SPELING) {
          var R = rondes[ronde];
          tijd++;
          uitslagen.push('tijd');
          laatste = { soort: 'tijd', t: ctx.t, fout: 0, id: null, ronde: ronde, bron: null, plek: null, midden: R.midden, waar: R.waar,
            rondeBegin: begin, rondeDoel: doel };
          ctx.melding('tijd', 0);
          ctx.geluid('mis');
          volgende(einde);
        }
      },
      staat: function () {
        var R = rondes[Math.min(ronde, N - 1)];
        return {
          fase: klaar ? 'klaar' : ctx.t < begin ? 'pauze' : 'ronde',
          ronde: ronde, rondes: N, begin: begin, doel: doel, einde: einde, midden: R.midden, waar: R.waar,
          treffers: treffers, precies: precies, tijd: tijd, laatste: laatste, uitslagen: uitslagen
        };
      }
    };
  }

  // de prijs bij een plek op de balk (hele euro's, afgerond op 10)
  function prijs(waar, plek) {
    var W = WAREN[waar] || WAREN[0];
    var p = W.van + (W.tot - W.van) * Math.max(0, Math.min(1.08, plek));
    return Math.round(p / 10) * 10;
  }

  return Object.freeze({ maak: maak, tabel: 'deal', SPELING: SPELING, V: V, WAREN: WAREN, prijs: prijs });
});
