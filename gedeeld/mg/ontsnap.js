/*
 * gedeeld/mg/ontsnap.js (pakket M2-MG groep 5): de logica van Ontsnappen, een reactiespel (stand van `grab` in de tabel).
 *
 * Het spel: je zit in de bajes en sluipt 's nachts van je cel naar de muur. Onderweg zijn er schuilplekken (een pilaar, een
 * kar, een trap, een container). Een bewaker met een zaklamp kijkt jouw kant op. Op een onverwacht moment draait hij zich om:
 * ren dan (spatie, Enter of tik) naar de volgende schuilplek, voordat hij terugkijkt. Eén druk per ronde.
 *   - op tijd: je haalt de volgende plek (snel genoeg = de precisiepunten);
 *   - te vroeg (hij kijkt nog): hij ziet je bewegen, je blijft staan (mis);
 *   - te laat of niets: hij kijkt alweer, je blijft staan (mis).
 * Haal je de helft van de plekken of meer, dan kom je over de muur (dat beslist de server met de kans; het beeld toont het).
 *
 * Alles komt uit de stand van de tabel (ctx.st van `grab`): rondes, wacht, pauze, reactie (toets, tik, precies) en de score.
 * Het rooster ligt vooraf vast uit het zaad. Het oordeel gebeurt op ev.t (na correctie). Geen druk: na de langste reactietijd
 * plus een speling is de ronde mis.
 *
 * Vorm (ontwerp 02 §4.1): maak(ctx) → { stap, invoer, staat, open, kijk }. Geen DOM, geen canvas: draait in Node en in de
 * browser (OW.mg.ontsnap).
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.ontsnap = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var SPELING = 400;
  // de schuilplekken tussen je cel (plek 0) en de buitendeur (plek N); het beeld tekent ze in deze volgorde
  var PLEKKEN = ['kar', 'kratten', 'ton', 'kast', 'trolley', 'kratten', 'ton'];

  function maak(ctx) {
    var st = ctx.st;
    var N = st.rondes;
    var pauze = st.pauze * 1000;
    var tot = { toets: st.reactie.toets, tik: st.reactie.tik };
    var langst = Math.max(tot.toets, tot.tik);
    var wacht = [];
    for (var i = 0; i < N; i++) wacht.push(Math.round((st.wacht[0] + (st.wacht[1] - st.wacht[0]) * ctx.rng()) * 1000));

    var ronde = 0, begin = pauze, teken = begin + wacht[0];
    var treffers = 0, precies = 0, tijd = 0, klaar = false;
    var uitslagen = [];
    var laatste = null;

    function venster(bron) { return bron === 'tik' ? tot.tik : tot.toets; }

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
      teken = begin + wacht[ronde];
    }

    // wat de bewaker doet op tijd t: 'pauze' (tussen rondes), 'kijkt' (naar jou), 'weg' (kijkt weg: nu rennen),
    // 'terug' (kijkt alweer); deel = hoeveel van de reactietijd voor deze bron al op is
    function kijk(t, bron) {
      if (klaar || t < begin) return { fase: 'pauze', deel: 0 };
      if (t < teken) return { fase: 'kijkt', deel: 0 };
      var L = venster(bron);
      if (t <= teken + L) return { fase: 'weg', deel: (t - teken) / L };
      return { fase: 'terug', deel: 1 };
    }

    function uitslag(soort, fout, rt, ev, L) {
      var raak = soort === 'precies' || soort === 'raak';
      var van = treffers;
      if (raak) { treffers++; if (soort === 'precies') precies++; }
      else if (soort === 'tijd') tijd++;
      uitslagen.push(soort);
      laatste = { soort: soort, t: ctx.t, fout: fout, rt: rt, id: ev ? ev.id : null, ronde: ronde, bron: ev ? ev.bron : null, L: L,
        van: van, naar: treffers };
      ctx.melding(soort, fout);
      ctx.geluid(raak ? 'raak' : 'mis');
    }

    return {
      kijk: kijk,
      reactie: function (bron) { return { tot: venster(bron), precies: st.reactie.precies }; },
      open: function (t) { return !klaar && t >= begin; },
      invoer: function (ev) {
        if (klaar || ev.actie !== 'druk' || ev.los) return;
        if (ev.t < begin) {
          laatste = { soort: 'wacht', t: ctx.t, fout: 0, id: ev.id, ronde: ronde, van: treffers, naar: treffers };
          ctx.melding('wacht', 0);
          return;
        }
        var rt = ev.t - teken, L = venster(ev.bron);
        if (rt < 0) uitslag('vroeg', rt, rt, ev, L);
        else if (rt <= L + 1e-9) uitslag(rt <= st.reactie.precies + 1e-9 ? 'precies' : 'raak', rt, rt, ev, L);
        else uitslag('laat', rt - L, rt, ev, L);
        volgende(Math.max(begin, ev.t));
      },
      stap: function () {
        if (klaar) return;
        if (ctx.t > teken + langst + SPELING) {
          uitslag('tijd', 0, null, null, langst);
          volgende(teken + langst);
        }
      },
      staat: function () {
        return {
          fase: klaar ? 'klaar' : ctx.t < begin ? 'pauze' : 'ronde',
          ronde: ronde, rondes: N, begin: begin, teken: teken, treffers: treffers, precies: precies, tijd: tijd,
          plek: treffers, plekken: N, laatste: laatste, uitslagen: uitslagen.slice(), vrij: klaar && treffers * 2 >= N
        };
      }
    };
  }

  return Object.freeze({ maak: maak, tabel: 'grab', SPELING: SPELING, PLEKKEN: PLEKKEN });
});
