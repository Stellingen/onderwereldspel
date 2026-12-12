/*
 * gedeeld/mg/saw.js (pakket M2-MG, groep 1): de logica van Zagen (in de tabel "Ritme"), een timingspel.
 *
 * Het spel: je zaagt door een tralie. Het blad gaat heen en weer, de ene slag sneller dan de andere; druk (spatie, Enter of tik) precies op
 * het moment dat het blad aan het eind van zijn slag is. Eén druk per slag. Raak = de snede gaat dieper, mis = het blad
 * schiet uit en piept.
 *
 * Het tempo wisselt per slag: een echte zaag loopt nooit in een vaste maat. Slag k duurt f_k × P, met P = st.doelNa[0]
 * (tempo uit de tabel, ook met Ruime timing en de makkelijkste stand) en f_k tussen 0,5 en 1,5 uit het zaad: elk omkeerpunt
 * ligt 0,2 tot 0,3 × P voor of na de vaste maat (zie maakSlagen). Samen precies N × P, zodat de minimale duur van de
 * tabel blijft kloppen. Wie op een vaste
 * maat drukt zonder te kijken (een metronoom), mist dus; alleen wie het blad volgt, raakt. Het doel van slag k is zijn
 * omkeerpunt. Een druk hoort bij de slag met het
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
  var AFWIJKING = [0.2, 0.3];                        // zo ver (deel van P) ligt elk omkeerpunt voor of na de vaste maat
  var SPRONG = 0.5;                                   // twee omkeerpunten na elkaar wijken hooguit zoveel van elkaar af

  // de duur van elke slag (deel van P), vooraf uit het zaad. Omkeerpunt k ligt op (k + 1 + a_k) × P met |a_k| tussen 0,2 en
  // 0,3 (het laatste precies op N × P): een metronoom op de vaste maat zit er dus elke slag minstens 0,2 × P naast, ruim
  // buiten elk venster. Een slag duurt zo tussen 0,5 en 1,5 × P.
  function maakSlagen(rng, N) {
    var a = [], vorig = 0, f = [];
    for (var i = 0; i < N - 1; i++) {
      var x;
      do { x = (rng() < 0.5 ? -1 : 1) * (AFWIJKING[0] + (AFWIJKING[1] - AFWIJKING[0]) * rng()); } while (Math.abs(x - vorig) > SPRONG);
      a.push(x); vorig = x;
    }
    a.push(0);
    for (var k = 0; k < N; k++) f.push(1 + a[k] - (k ? a[k - 1] : 0));
    return f;
  }

  function maak(ctx) {
    var st = ctx.st;
    var N = st.rondes;
    var P = st.doelNa[0] * 1000;                        // duur van één slag in ms
    var start = st.pauze * 1000;                        // 0 in de tabel: de eerste slag begint meteen
    var duren = maakSlagen(ctx.rng, N).map(function (f) { return f * P; });
    var doelen = [];
    for (var i = 0, som = start; i < N; i++) { som += duren[i]; doelen.push(som); }
    doelen[N - 1] = start + N * P;                      // geen afrondingsfout op het laatste omkeerpunt

    var ronde = 0;                                      // de slag die nu geteld wordt
    var treffers = 0, precies = 0, tijd = 0, afgelopen = false, klaar = false;
    var uitslagen = [];                                 // per slag: 'precies' | 'raak' | 'vroeg' | 'laat' | 'tijd'
    var laatste = null;

    function doel(k) { return doelen[k]; }
    // de slag met het dichtstbijzijnde omkeerpunt
    function slagVan(t) {
      var k = 0;
      while (k < N - 1 && Math.abs(doelen[k + 1] - t) < Math.abs(doelen[k] - t)) k++;
      return k;
    }
    // de slag waar t in valt (voor het blad)
    function slagOp(t) {
      var k = 0;
      while (k < N - 1 && t >= doelen[k]) k++;
      return k;
    }
    // na zoveel ms voorbij zijn doel telt een slag zonder druk als mis: een halve volgende slag plus de speling
    function grens(k) { return doelen[k] + (k + 1 < N ? duren[k + 1] : P) / 2 + SPELING; }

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
      duren: duren,
      doel: doel,
      // de duur van de slag die op t loopt (het beeld rekent er de breedte van de eindvakken mee uit)
      slagDuur: function (t) { return duren[slagOp(t)]; },
      venster: function (bron) { return ctx.venster(bron); },
      open: function (t) { return !afgelopen && slagVan(t) >= ronde; },
      // plek van het blad: −1 links, 1 rechts; slag 0 gaat van links naar rechts
      blad: function (t) {
        if (t <= start) return -1;
        if (t >= doelen[N - 1]) return N % 2 ? 1 : -1;
        var k = slagOp(t), b = k ? doelen[k - 1] : start;
        var f = (t - b) / duren[k];
        return k % 2 === 0 ? -1 + 2 * f : 1 - 2 * f;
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
        while (!afgelopen && ctx.t > grens(ronde)) tel('tijd', null, 0);
        if (afgelopen && ctx.t >= doel(N - 1)) sluit();
      },
      staat: function () {
        var k = Math.min(ronde, N - 1);
        return {
          fase: klaar ? 'klaar' : afgelopen ? 'uit' : 'ronde',
          ronde: ronde, rondes: N, P: P, begin: doel(k) - duren[k], doel: doel(k),
          treffers: treffers, precies: precies, tijd: tijd, laatste: laatste, uitslagen: uitslagen.slice()
        };
      }
    };
  }

  return Object.freeze({ maak: maak, tabel: 'saw', SPELING: SPELING, AFWIJKING: AFWIJKING, maakSlagen: maakSlagen });
});
