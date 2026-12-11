/*
 * gedeeld/mg/safe.js (pakket M2-MG, groep 3): de logica van het klus-minigame Kluis kraken (tabel-id `safe`).
 *
 * Het spel: een ronde kluisdeur met een grote draaiknop. Per ronde zoek je één cijfer van de code. De knop draait (om en om
 * rechtsom en linksom, zoals bij een echte kluis) en het gloeiende streepje van het cijfer loopt naar de gouden pijl
 * bovenaan. Hoe dichter bij de pijl, hoe feller de gloed; op het doel is hij het felst. Druk (spatie, Enter of tik op het
 * veld) als het streepje onder de pijl staat: dan valt het cijfer in. Eén druk per ronde.
 *   - binnen het venster: raak (binnen het precieze venster: precies);
 *   - te vroeg of te laat: mis (de knop slaat terug), met het aantal ms;
 *   - geen druk tot het einde van de ronde (st.rondeKlok na het begin): mis door de tijd.
 * Een druk in de pauze tussen twee rondes telt niet en krijgt de melding `wacht`.
 *
 * Alles komt uit de stand van de tabel (ctx.st): rondes, pauze, doelNa, rondeKlok, de vensters (via ctx.oordeel) en de
 * score. Het rooster (wachttijd tot het doel, het cijfer en de draairichting per ronde) ligt vooraf vast uit het zaad.
 * De stand van de knop komt uit hoek(t): het tekenen en de tests gebruiken dezelfde functie, zodat het streepje precies op
 * het doelmoment onder de pijl staat.
 *
 * Vorm (ontwerp 02 §4.1): maak(ctx) → { stap(dt), invoer(ev), staat(), open(t), hoek(t), gloed(t) }. Geen DOM en geen
 * canvas: draait in Node (CommonJS) en in de browser (OW.mg.safe).
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.safe = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var SPELING = 400;                     // een druk die tot zoveel ms na zijn eigen tijdstip binnenkomt, telt nog
  var CIJFERS = 10;                      // de knop heeft tien cijfers (0 tot 9), elk 36 graden
  var DRAAI = 0.11;                      // graden per ms bij tempo 1: zo ziet je oog het streepje aankomen
  var GLOED_MS = 420;                    // de gloed begint zoveel ms voor het doel en dooft evenzo lang erna

  function maak(ctx) {
    var st = ctx.st;
    var N = st.rondes;
    var pauze = st.pauze * 1000;
    var klok = st.rondeKlok == null ? null : st.rondeKlok * 1000;
    var snel = DRAAI * st.tempo;         // graden per ms
    var rooster = [];
    for (var i = 0; i < N; i++) {
      rooster.push({
        na: Math.round((st.doelNa[0] + (st.doelNa[1] - st.doelNa[0]) * ctx.rng()) * 1000),
        cijfer: Math.floor(ctx.rng() * CIJFERS),
        richting: i % 2 === 0 ? 1 : -1  // 1 = rechtsom
      });
    }

    var ronde = 0, begin = pauze, doel = begin + rooster[0].na, einde = klok == null ? Infinity : begin + klok;
    var treffers = 0, precies = 0, tijd = 0, klaar = false;
    var uitslagen = [];                  // per ronde: 'precies' | 'raak' | 'vroeg' | 'laat' | 'tijd'
    var laatste = null;                  // {soort, t, fout, id, ronde, hoek}
    // hoek van de knop in graden (0 = het cijfer 0 onder de pijl; rechtsom positief) tijdens ronde r op tijd t
    function rondeHoek(r, t, d) {
      var R = rooster[r];
      return -R.cijfer * 36 + R.richting * snel * (t - d);
    }
    var stop = { t: 0, hoek: rondeHoek(0, begin, doel) };   // waar de knop stilstond na de vorige druk

    function hoek(t) {
      if (klaar) return stop.hoek;
      if (t >= begin) return rondeHoek(ronde, t, doel);
      // pauze: de knop draait in een vloeiende boog (de korte kant op) van waar hij stilstond naar de beginstand van de ronde
      var van = stop.hoek, naar = rondeHoek(ronde, begin, doel);
      var d = ((naar - van) % 360 + 540) % 360 - 180;
      var f = begin - stop.t <= 0 ? 1 : Math.max(0, Math.min(1, (t - stop.t) / (begin - stop.t)));
      f = f * f * (3 - 2 * f);
      return van + d * f;
    }
    // 0..1: hoe fel het streepje van het cijfer gloeit (1 op het doel)
    function gloed(t) {
      if (klaar || t < begin) return 0;
      var d = Math.abs(t - doel);
      return d >= GLOED_MS ? 0 : 1 - d / GLOED_MS;
    }

    function eindeSpel() {
      klaar = true;
      ctx.einde({
        treffers: treffers, missers: N - treffers, fouten: 0, precies: precies,
        reden: treffers === 0 && tijd === N ? 'tijd' : treffers * 2 < N ? 'fouten' : 'klaar'
      });
    }

    function volgende(tEind) {
      stop = { t: tEind, hoek: rondeHoek(ronde, tEind, doel) };
      ronde++;
      if (ronde >= N) { eindeSpel(); return; }
      begin = tEind + pauze;
      doel = begin + rooster[ronde].na;
      einde = klok == null ? Infinity : begin + klok;
    }

    function uitslag(soort, ev, r, t) {
      var raak = soort === 'raak' || soort === 'precies';
      uitslagen[ronde] = soort;
      laatste = { soort: soort, t: t, fout: r ? r.fout : 0, id: ev ? ev.id : null, ronde: ronde, hoek: rondeHoek(ronde, t, doel), cijfer: rooster[ronde].cijfer };
      if (raak) { treffers++; if (soort === 'precies') precies++; }
      else if (soort === 'tijd') tijd++;
      ctx.melding(soort, r ? r.fout : 0);
      ctx.geluid(raak ? 'raak' : 'mis');
    }

    return {
      hoek: hoek,
      gloed: gloed,
      open: function (t) { return !klaar && t >= begin; },
      invoer: function (ev) {
        if (klaar || ev.actie !== 'druk' || ev.los) return;
        if (ev.t < begin) {
          laatste = { soort: 'wacht', t: ctx.t, fout: 0, id: ev.id, ronde: ronde, hoek: null, cijfer: null };
          ctx.melding('wacht', 0);
          return;
        }
        var r = ctx.oordeel(doel, ev);
        var t = Math.max(begin, Math.min(ev.t, einde));
        uitslag(r.raak ? (r.precies ? 'precies' : 'raak') : r.kant, ev, r, t);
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
        var R = rooster[Math.min(ronde, N - 1)];
        return {
          fase: klaar ? 'klaar' : ctx.t < begin ? 'pauze' : 'ronde',
          ronde: ronde, rondes: N, begin: begin, doel: doel, einde: einde, zonderKlok: klok == null,
          cijfer: R.cijfer, richting: R.richting, code: rooster.map(function (x) { return x.cijfer; }),
          treffers: treffers, precies: precies, tijd: tijd,
          uitslagen: uitslagen.slice(), laatste: laatste
        };
      }
    };
  }

  return Object.freeze({ maak: maak, tabel: 'safe', SPELING: SPELING, CIJFERS: CIJFERS, DRAAI: DRAAI, GLOED_MS: GLOED_MS });
});
