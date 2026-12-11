/*
 * gedeeld/mg/saw.js (pakket M2-MG, groep 1): de logica van Zagen (in de tabel "Ritme"), een timingspel.
 *
 * Het spel: je zaagt door een tralie. Het blad gaat in een vaste maat heen en weer; druk (spatie, Enter of tik) precies op
 * het moment dat het blad aan het eind van zijn slag is. Eén druk per slag. Raak = de snede gaat dieper, mis = het blad
 * schiet uit en piept.
 *
 * Het ritme ligt vast: slag k loopt van k × P tot (k + 1) × P, met P = st.doelNa[0] (tempo uit de tabel, ook met Ruime
 * timing en de makkelijkste stand). Het doel van slag k is het omkeerpunt (k + 1) × P. Een druk hoort bij de slag met het
 * dichtstbijzijnde omkeerpunt: zo telt een te vroege druk als mis voor die slag en schuift de volgende niet mee, en levert
 * stampen niets op (de eerste druk in een slag is meestal ver naast het doel). Een tweede druk in een slag die al geteld is
 * geeft "Wacht". Een slag zonder druk telt als mis zodra hij een halve slag plus de speling voorbij zijn doel is.
 * Het oordeel gebeurt op ev.t met de vensters uit de tabel (ctx.oordeel). Het spel eindigt op het laatste omkeerpunt (of
 * bij de druk erna), zodat de speelduur nooit onder de minimale duur van de tabel komt.
 *
 * blad(t) geeft de plek van het blad, −1 links tot 1 rechts, als driehoeksgolf: scherp omkeren maakt het doelmoment goed te
 * zien. Vorm (ontwerp 02 §4.1): maak(ctx) → { stap, invoer, staat, open, blad, venster }. Geen DOM, geen canvas.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.saw = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var SPELING = 400;

  function maak(ctx) {
    var st = ctx.st;
    var N = st.rondes;
    var P = st.doelNa[0] * 1000;                        // duur van één slag in ms
    var start = st.pauze * 1000;                        // 0 in de tabel: de eerste slag begint meteen

    var ronde = 0;                                      // de slag die nu geteld wordt
    var treffers = 0, precies = 0, tijd = 0, afgelopen = false, klaar = false;
    var uitslagen = [];                                 // per slag: 'precies' | 'raak' | 'vroeg' | 'laat' | 'tijd'
    var laatste = null;

    function doel(k) { return start + (k + 1) * P; }
    // de slag met het dichtstbijzijnde omkeerpunt
    function slagVan(t) { return Math.max(0, Math.min(N - 1, Math.round((t - start) / P) - 1)); }

    function tel(soort, ev, fout) {
      if (soort === 'precies' || soort === 'raak') { treffers++; if (soort === 'precies') precies++; }
      else if (soort === 'tijd') tijd++;
      uitslagen.push(soort);
      laatste = { soort: soort, t: ctx.t, fout: fout || 0, id: ev ? ev.id : null, ronde: ronde, doel: doel(ronde),
        tDruk: ev ? ev.t : null, bron: ev ? ev.bron : null };
      ctx.melding(soort, fout || 0);
      ctx.geluid(soort === 'precies' || soort === 'raak' ? 'raak' : 'mis');
      ronde++;
      if (ronde >= N) afgelopen = true;
    }
    function sluit() {
      if (klaar) return;
      klaar = true;
      ctx.einde({
        treffers: treffers, missers: N - treffers, fouten: 0, precies: precies,
        reden: treffers === 0 && tijd === N ? 'tijd' : treffers * 2 < N ? 'fouten' : 'klaar'
      });
    }

    return {
      P: P,
      doel: doel,
      venster: function (bron) { return ctx.venster(bron); },
      open: function (t) { return !afgelopen && slagVan(t) >= ronde; },
      // plek van het blad: −1 links, 1 rechts; slag 0 gaat van links naar rechts
      blad: function (t) {
        var u = (t - start) / P;
        if (u <= 0) return -1;
        var f = u - Math.floor(u);
        return Math.floor(u) % 2 === 0 ? -1 + 2 * f : 1 - 2 * f;
      },
      invoer: function (ev) {
        if (afgelopen || ev.actie !== 'druk' || ev.los) return;
        var k = slagVan(ev.t);
        if (k < ronde) {                                // deze slag is al geteld: een dubbele druk
          laatste = { soort: 'wacht', t: ctx.t, fout: 0, id: ev.id, ronde: ronde - 1, doel: doel(ronde - 1), tDruk: ev.t, bron: ev.bron };
          ctx.melding('wacht', 0);
          return;
        }
        while (ronde < k) tel('tijd', null, 0);          // overgeslagen slagen
        var r = ctx.oordeel(doel(ronde), ev);
        tel(r.raak ? (r.precies ? 'precies' : 'raak') : r.kant, ev, r.fout);
        if (afgelopen && ctx.t >= doel(N - 1)) sluit();
      },
      stap: function () {
        if (klaar) return;
        if (afgelopen) { if (ctx.t >= doel(N - 1)) sluit(); return; }
        while (!afgelopen && ctx.t > doel(ronde) + P / 2 + SPELING) tel('tijd', null, 0);
        if (afgelopen && ctx.t >= doel(N - 1)) sluit();
      },
      staat: function () {
        var k = Math.min(ronde, N - 1);
        return {
          fase: klaar ? 'klaar' : afgelopen ? 'uit' : 'ronde',
          ronde: ronde, rondes: N, P: P, begin: doel(k) - P, doel: doel(k),
          treffers: treffers, precies: precies, tijd: tijd, laatste: laatste, uitslagen: uitslagen.slice()
        };
      }
    };
  }

  return Object.freeze({ maak: maak, tabel: 'saw', SPELING: SPELING });
});
