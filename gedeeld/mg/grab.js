/*
 * gedeeld/mg/grab.js (pakket M1-10): de logica van Grijpen, een reactiespel.
 *
 * Het spel: je staat achter iemand met een tas naast zich. Hij kijkt naar je; op een onverwacht moment draait hij zich om.
 * Grijp (spatie, Enter of tik) zodra hij wegkijkt en voordat hij terugkijkt. Te vroeg: hij ziet je hand. Te laat: hij kijkt
 * alweer. Eén druk per ronde. Snel gereageerd geeft de precisiepunten.
 *
 * Het rooster ligt vooraf vast uit het zaad (advies 02-techniek/10 §5): per ronde de wachttijd tot het wegkijken, uit
 * st.wacht. De ronde begint na de pauze; het teken komt op begin + wacht; de druk telt tot teken + de reactietijd van de bron
 * (st.reactie.toets of .tik, de ondergrens zit al in de tabel). Het oordeel gebeurt op ev.t (na correctie), niet op het
 * vorige beeld. Geen druk: na de langste reactietijd plus een speling voor invoer die later binnenkomt, is de ronde mis.
 *
 * Vorm (ontwerp 02 §4.1): maak(ctx) → { stap, invoer, staat, open, kijk, reactie }. Geen DOM, geen canvas.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.grab = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var SPELING = 400;                                    // zelfde afspraak als het proefspel van het raamwerk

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

    // wat het doelwit doet op tijd t: 'pauze' (tussen rondes), 'kijkt' (naar jou), 'weg' (kijkt weg, nu grijpen),
    // 'terug' (kijkt alweer); deel = hoeveel van de reactietijd voor deze bron al op is
    function kijk(t, bron) {
      if (klaar || t < begin) return { fase: 'pauze', deel: 0 };
      if (t < teken) return { fase: 'kijkt', deel: 0 };
      var L = venster(bron);
      if (t <= teken + L) return { fase: 'weg', deel: (t - teken) / L };
      return { fase: 'terug', deel: 1 };
    }

    return {
      kijk: kijk,
      reactie: function (bron) { return { tot: venster(bron), precies: st.reactie.precies }; },
      open: function (t) { return !klaar && t >= begin; },
      invoer: function (ev) {
        if (klaar || ev.actie !== 'druk' || ev.los) return;
        if (ev.t < begin) {
          laatste = { soort: 'wacht', t: ctx.t, fout: 0, id: ev.id, ronde: ronde };
          ctx.melding('wacht', 0);
          return;
        }
        var rt = ev.t - teken, L = venster(ev.bron), soort, fout;
        if (rt < 0) { soort = 'vroeg'; fout = rt; }
        else if (rt <= L + 1e-9) { soort = rt <= st.reactie.precies + 1e-9 ? 'precies' : 'raak'; fout = rt; }
        else { soort = 'laat'; fout = rt - L; }
        if (soort === 'precies' || soort === 'raak') { treffers++; if (soort === 'precies') precies++; }
        uitslagen.push(soort);
        laatste = { soort: soort, t: ctx.t, fout: fout, rt: rt, id: ev.id, ronde: ronde, bron: ev.bron, L: L };
        ctx.melding(soort, fout);
        ctx.geluid(soort === 'raak' || soort === 'precies' ? 'raak' : 'mis');
        volgende(Math.max(begin, ev.t));
      },
      stap: function () {
        if (klaar) return;
        if (ctx.t > teken + langst + SPELING) {
          tijd++;
          uitslagen.push('tijd');
          laatste = { soort: 'tijd', t: ctx.t, fout: 0, id: null, ronde: ronde };
          ctx.melding('tijd', 0);
          ctx.geluid('mis');
          volgende(teken + langst);
        }
      },
      staat: function () {
        return {
          fase: klaar ? 'klaar' : ctx.t < begin ? 'pauze' : 'ronde',
          ronde: ronde, rondes: N, begin: begin, teken: teken, treffers: treffers, precies: precies, tijd: tijd,
          laatste: laatste, uitslagen: uitslagen
        };
      }
    };
  }

  return Object.freeze({ maak: maak, tabel: 'grab', SPELING: SPELING });
});
