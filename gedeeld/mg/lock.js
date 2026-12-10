/*
 * gedeeld/mg/lock.js (pakket M1-13): de logica van het klus-minigame Slot (tabel-id `lock`).
 *
 * Het spel: een slot met een rij pinnen. Per ronde veert de pin van deze ronde op en neer (de haak in je rechterhand duwt
 * hem). Druk (spatie, Enter of tik op het veld) als de pin de gouden lijn raakt: dan zet je hem vast. Eén druk per ronde.
 * Te vroeg of te laat: de pin valt terug en de paniek loopt op. Is de paniek vol (twee missers), dan komt er eerst een
 * ademronde met dezelfde druk en dezelfde vensters: druk als de cirkel op zijn grootst is. Die telt niet mee voor de score
 * en kost alleen tijd (tabel: "vol = eerst de adem").
 *
 * Alles komt uit de stand van de tabel (ctx.st): rondes, pauze, doelNa, rondeKlok (null bij Ruime timing: geen klok), de
 * vensters (via ctx.oordeel) en de score. De pin komt elke 2 × (doel − begin) langs de lijn; elke doorgang vóór het einde
 * van de ronde is een doel (de dichtstbijzijnde telt).
 *
 * Vorm (ontwerp 02 §4.1): maak(ctx) → { stap(dt), invoer(ev), staat(), open(t), h(t) }. Geen DOM en geen canvas: draait in
 * Node (CommonJS) en in de browser (OW.mg.lock).
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.lock = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  // Een druk die tot zoveel ms na zijn eigen tijdstip binnenkomt, telt nog voor de ronde (zoals het proefspel).
  var SPELING = 400;
  var PANIEK_VOL = 2;                                   // missers tot de ademronde

  function maak(ctx) {
    var st = ctx.st;
    var N = st.rondes;
    var pauze = st.pauze * 1000;
    var klok = st.rondeKlok == null ? null : st.rondeKlok * 1000;
    function trek() { return Math.round((st.doelNa[0] + (st.doelNa[1] - st.doelNa[0]) * ctx.rng()) * 1000); }
    var doelNa = [];
    for (var i = 0; i < N; i++) doelNa.push(trek());

    var ronde = 0;                                      // index van de pin
    var soort = 'pin';                                  // 'pin' of 'adem'
    var begin = pauze, doel = begin + doelNa[0], einde = klok == null ? Infinity : begin + klok;
    var treffers = 0, precies = 0, tijd = 0, missers = 0, klaar = false, paniek = 0, adems = 0;
    var pinnen = [];                                    // per pin: 'precies' | 'raak' | 'vroeg' | 'laat' | 'tijd'
    var laatste = null;                                 // {soort, t, fout, id, ronde, wat, h}

    function eindeSpel() {
      klaar = true;
      ctx.einde({
        treffers: treffers, missers: N - treffers, fouten: 0, precies: precies,
        reden: treffers === 0 && tijd === N ? 'tijd' : treffers * 2 < N ? 'fouten' : 'klaar'
      });
    }

    function volgende(tEind) {
      if (soort === 'pin') ronde++;
      if (ronde >= N) { eindeSpel(); return; }
      begin = tEind + pauze;
      if (paniek >= PANIEK_VOL) { soort = 'adem'; adems++; doel = begin + trek(); }
      else { soort = 'pin'; doel = begin + doelNa[ronde]; }
      einde = klok == null ? Infinity : begin + klok;
    }

    // stand van de pin (of de adem): 0 onder, 0,5 op de lijn (het doel), 1 boven; heen en weer met dezelfde snelheid
    function h(t) {
      if (t < begin) return 0;
      var u = (t - begin) / (doel - begin) * 0.5;
      var f = u % 2;
      return f <= 1 ? f : 2 - f;
    }
    // de doorgang die het dichtst bij t ligt (en vóór het einde van de ronde)
    function doelBij(t) {
      var p = 2 * (doel - begin);
      var k = Math.max(0, Math.round((t - doel) / p));
      while (k > 0 && doel + k * p > einde) k--;
      return doel + k * p;
    }

    function uitslag(wat, ev, r, t) {
      var raak = wat === 'raak' || wat === 'precies';
      laatste = { soort: wat, t: ctx.t, fout: r ? r.fout : 0, id: ev ? ev.id : null, ronde: ronde, wat: soort, h: h(t) };
      if (soort === 'pin') {
        pinnen[ronde] = wat;
        if (raak) { treffers++; if (wat === 'precies') precies++; }
        else { missers++; paniek++; if (wat === 'tijd') tijd++; }
      } else {
        paniek = raak ? 0 : PANIEK_VOL - 1;              // adem raak: rustig; mis: nog gespannen, de volgende mis is weer adem
      }
      ctx.melding(wat, r ? r.fout : 0);
      ctx.geluid(raak ? 'raak' : 'mis');
    }

    return {
      h: h,
      open: function (t) { return !klaar && t >= begin; },
      invoer: function (ev) {
        if (klaar || ev.actie !== 'druk' || ev.los) return;
        if (ev.t < begin) {
          laatste = { soort: 'wacht', t: ctx.t, fout: 0, id: ev.id, ronde: ronde, wat: soort, h: 0 };
          ctx.melding('wacht', 0);
          return;
        }
        var r = ctx.oordeel(doelBij(ev.t), ev);
        uitslag(r.raak ? (r.precies ? 'precies' : 'raak') : r.kant, ev, r, ev.t);
        volgende(Math.max(begin, ev.t));
      },
      stap: function () {
        if (klaar) return;
        if (ctx.t > einde + SPELING) {
          uitslag('tijd', null, null, einde);
          volgende(einde);
        }
      },
      staat: function () {
        return {
          fase: klaar ? 'klaar' : ctx.t < begin ? 'pauze' : 'ronde', soort: soort,
          ronde: ronde, rondes: N, begin: begin, doel: doel, einde: einde, periode: 2 * (doel - begin), zonderKlok: klok == null,
          treffers: treffers, precies: precies, missers: missers, tijd: tijd, paniek: paniek, paniekVol: PANIEK_VOL, adems: adems,
          pinnen: pinnen.slice(), laatste: laatste
        };
      }
    };
  }

  return Object.freeze({ maak: maak, tabel: 'lock', SPELING: SPELING, PANIEK_VOL: PANIEK_VOL });
});
