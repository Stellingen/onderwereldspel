/*
 * gedeeld/mg/lookout.js (pakket M1-14): de logica van het klus-minigame Uitkijken (tabel-id `lookout`).
 *
 * Het spel: jij staat op de uitkijk terwijl je ploeg aan het werk is. Er zijn vier plekken (twee ramen boven, een deur en
 * een steeg onder). Na een onverwachte wachttijd duikt op één plek iemand op. Kies die plek zo snel je kunt: tik erop of
 * druk 1 tot 4 (1 en 2 boven, 3 en 4 onder). Eén keuze per ronde.
 *   - op tijd en de goede plek: raak (snel genoeg = de precisiepunten);
 *   - de verkeerde plek: fout (telt met de gokcorrectie van de tabel);
 *   - kiezen voordat er iemand is: te vroeg (ook een fout: stampen loont niet);
 *   - te laat of niets: mis.
 * Een keuze in de pauze tussen twee rondes telt niet en krijgt de melding `wacht`.
 *
 * Alles komt uit de stand van de tabel (ctx.st): rondes, wacht, pauze, reactie (toets, tik, precies; met de extra tijd
 * voor het kiezen van de plek al erin) en de score. De plek van een tik volgt uit VELD (spel-eenheden van het doek).
 *
 * Vorm (ontwerp 02 §4.1): maak(ctx) → { stap(dt), invoer(ev), staat(), open(t) }. Geen DOM en geen canvas.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.lookout = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var SPELING = 400;
  // Het speelveld in spel-eenheden: vier plekken in een raster van 2 × 2. Een tik telt voor het vak waar hij valt; onder
  // de straat (waar jij staat) telt de onderste rij. Het tekenen gebruikt dezelfde maten.
  var VELD = Object.freeze({
    B: 360, H: 720, midden: 180, rij: 322,
    plekken: Object.freeze([
      Object.freeze({ x: 18, y: 84, b: 152, h: 214, soort: 'raam' }),
      Object.freeze({ x: 190, y: 84, b: 152, h: 214, soort: 'raam' }),
      Object.freeze({ x: 18, y: 346, b: 152, h: 214, soort: 'deur' }),
      Object.freeze({ x: 190, y: 346, b: 152, h: 214, soort: 'steeg' })
    ])
  });
  function plekVan(x, y) {
    if (typeof x !== 'number' || typeof y !== 'number') return null;
    return (y < VELD.rij ? 0 : 2) + (x < VELD.midden ? 0 : 1);
  }

  function maak(ctx) {
    var st = ctx.st;
    var N = st.rondes;
    var pauze = st.pauze * 1000;
    var Lmax = Math.max(st.reactie.toets, st.reactie.tik);
    var rondes = [];
    var vorige = -1;
    for (var i = 0; i < N; i++) {
      var w = Math.round((st.wacht[0] + (st.wacht[1] - st.wacht[0]) * ctx.rng()) * 1000);
      var p = Math.floor(ctx.rng() * 4);
      if (p === vorige) p = (p + 1 + Math.floor(ctx.rng() * 3)) % 4;   // nooit twee keer achter elkaar dezelfde plek
      vorige = p;
      rondes.push({ wacht: w, plek: p, wie: Math.floor(ctx.rng() * 4) });
    }

    var ronde = 0, begin = pauze, teken = begin + rondes[0].wacht;
    var treffers = 0, precies = 0, fouten = 0, tijd = 0, klaar = false;
    var uitslagen = [];                                 // per ronde: {soort, plek, gekozen, rt}
    var laatste = null;

    function eindeSpel() {
      klaar = true;
      ctx.einde({
        treffers: treffers, missers: N - treffers, fouten: fouten, precies: precies,
        reden: treffers === 0 && tijd === N ? 'tijd' : treffers * 2 < N ? 'fouten' : 'klaar'
      });
    }
    function volgende(tEind) {
      ronde++;
      if (ronde >= N) { eindeSpel(); return; }
      begin = tEind + pauze;
      teken = begin + rondes[ronde].wacht;
    }
    function venster(bron) { return bron === 'tik' ? st.reactie.tik : st.reactie.toets; }

    function uitslag(soort, gekozen, rt, ev, waarde) {
      var R = rondes[ronde];
      uitslagen[ronde] = { soort: soort, plek: R.plek, gekozen: gekozen, rt: rt };
      laatste = { soort: soort, t: ctx.t, fout: waarde, id: ev ? ev.id : null, ronde: ronde, plek: R.plek, wie: R.wie, gekozen: gekozen, rt: rt };
      if (soort === 'raak' || soort === 'precies') { treffers++; if (soort === 'precies') precies++; }
      else if (soort === 'fout' || soort === 'vroeg') fouten++;
      else if (soort === 'tijd') tijd++;
      ctx.melding(soort, waarde);
      ctx.geluid(soort === 'raak' || soort === 'precies' ? 'raak' : 'mis');
    }

    return {
      open: function (t) { return !klaar && t >= begin; },
      invoer: function (ev) {
        if (klaar || ev.actie !== 'kies' || ev.los) return;
        var gekozen = typeof ev.waarde === 'number' ? ev.waarde : plekVan(ev.x, ev.y);
        if (gekozen == null || gekozen < 0 || gekozen > 3) { ctx.melding('wacht', 0); return; }
        if (ev.t < begin) {
          laatste = { soort: 'wacht', t: ctx.t, fout: 0, id: ev.id, ronde: ronde, plek: null, gekozen: gekozen, rt: null };
          ctx.melding('wacht', 0);
          return;
        }
        var R = rondes[ronde];
        var rt = ev.t - teken;
        if (rt < 0) uitslag('vroeg', gekozen, rt, ev, -rt);
        else if (rt > venster(ev.bron)) uitslag('laat', gekozen, rt, ev, rt - venster(ev.bron));
        else if (gekozen !== R.plek) uitslag('fout', gekozen, rt, ev, 0);
        else uitslag(rt <= st.reactie.precies ? 'precies' : 'raak', gekozen, rt, ev, rt);
        volgende(Math.max(begin, ev.t));
      },
      stap: function () {
        if (klaar) return;
        if (ctx.t > teken + Lmax + SPELING) {
          uitslag('tijd', null, null, null, 0);
          volgende(teken + Lmax);
        }
      },
      staat: function () {
        var R = rondes[Math.min(ronde, N - 1)];
        var t = ctx.t;
        return {
          fase: klaar ? 'klaar' : t < begin ? 'pauze' : t < teken ? 'wacht' : 'zicht',
          ronde: ronde, rondes: N, begin: begin, teken: teken, plek: R.plek, wie: R.wie,
          tot: teken + Lmax, venster: { toets: st.reactie.toets, tik: st.reactie.tik, precies: st.reactie.precies },
          treffers: treffers, precies: precies, fouten: fouten, tijd: tijd,
          uitslagen: uitslagen.slice(), laatste: laatste
        };
      }
    };
  }

  // de invoer die het raamwerk krijgt: de cijfers uit de tabel, en een tik op het veld (de plek volgt uit x en y)
  function acties(T) {
    var k = T.SPELLEN.lookout.invoer.kies;
    return { kies: { codes: k.codes, n: k.n, tik: 'veld' } };
  }

  return Object.freeze({ maak: maak, tabel: 'lookout', SPELING: SPELING, VELD: VELD, plekVan: plekVan, acties: acties });
});
