/*
 * gedeeld/mg/talk.js (pakket M1-12): de logica van Gesprek, een keuzespel.
 *
 * Het spel: je gesprekspartner zegt iets, en aan zijn gezicht en zijn woorden zie je hoe hij erin zit (hebberig, bang,
 * ijdel, koppig of gehaast). Kies binnen de antwoordtijd de aanpak die daarbij past (1, 2, 3 of tik op een antwoord).
 * Per houding is er één goede aanpak; de zinnen wisselen per ronde, zodat je de houding leest en niet een zin onthoudt.
 * Een fout antwoord telt met de gokcorrectie van de tabel; sneller antwoorden geeft het tempodeel van de score.
 *
 * Elke ronde: pauze (de reactie op je vorige antwoord blijft staan), dan de vraag tot begin + antwoordtijd (st.antwoord).
 * Een druk in de pauze geeft "Wacht"; geen antwoord is na de antwoordtijd mis. De vragen liggen vooraf vast uit het zaad.
 * staat().vraag.goed is de testhaak voor de bots (zoals G.hint in het oude spel); het beeld gebruikt hem pas na het antwoord.
 *
 * Vorm (ontwerp 02 §4.1): maak(ctx) → { stap, invoer, staat, open }. Geen DOM, geen canvas.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.talk = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var SPELING = 400;                                    // zelfde afspraak als het proefspel van het raamwerk

  // Houdingen: id, woord, gezicht (stemming van Persoon), de aanpak die past, wat hij zegt, wat jij zegt, reactie goed en fout.
  var HOUDINGEN = [
    {
      id: 'hebberig', woord: 'Hebberig', gezicht: 'rustig', aanpak: 'Geld bieden',
      zegt: ['Wat levert het mij op?', 'Dat is wel erg weinig.', 'Ik heb ook kosten, hè.', 'Voor dat bedrag sta ik niet eens op.'],
      jij: ['Er ligt een envelop voor je klaar.', 'Noem je prijs.', 'Het dubbele, contant.'],
      goed: 'Hij pakt het geld aan.', fout: 'Hij wil eerst geld zien.'
    },
    {
      id: 'bang', woord: 'Bang', gezicht: 'bang', aanpak: 'Geruststellen',
      zegt: ['Als dit uitkomt, ben ik alles kwijt.', 'Wie weet hier nog meer van?', 'Ik heb kinderen thuis.', 'En als de krant erachter komt?'],
      jij: ['Niemand komt het ooit te weten.', 'Rustig, ik regel het netjes.', 'Jouw naam valt nergens.'],
      goed: 'Hij ontspant.', fout: 'Hij wordt nog banger.'
    },
    {
      id: 'ijdel', woord: 'IJdel', gezicht: 'blij', aanpak: 'Vleien',
      zegt: ['Weet je wel wie ik ben?', 'Zonder mij gebeurt hier niks.', 'Ik doe dit al twintig jaar.', 'Ze zouden een standbeeld voor me maken.'],
      jij: ['Zonder jou lukt het niet.', 'Jij bent de enige die dit kan.', 'Iedereen heeft het over jou.'],
      goed: 'Hij glimt.', fout: 'Hij voelt zich gepasseerd.'
    },
    {
      id: 'koppig', woord: 'Koppig', gezicht: 'boos', aanpak: 'Druk zetten',
      zegt: ['Nee. Ik doe het niet.', 'Zoek maar een ander.', 'Ik ben niet te koop.', 'Ga maar weg.'],
      jij: ['Denk nog even goed na.', 'Ik vraag het niet nog een keer.', 'Je weet wat er op het spel staat.'],
      goed: 'Hij geeft toe.', fout: 'Hij blijft bij nee.'
    },
    {
      id: 'gehaast', woord: 'Gehaast', gezicht: 'gespannen', aanpak: 'Kort houden',
      zegt: ['Ik moet mijn trein halen.', 'Geen tijd, zeg het snel.', 'Ik ben al te laat.', 'Vijf minuten, meer niet.'],
      jij: ['Eén zin: doe je mee?', 'Kort: ja of nee?', 'Ik hou het kort.'],
      goed: 'Hij knikt meteen.', fout: 'Hij loopt al door.'
    }
  ];
  // gezichten die het beeld vooraf moet hebben: elke houding, plus blij (goed) en boos (fout)
  var GEZICHTEN = ['rustig', 'bang', 'blij', 'boos', 'gespannen'];

  function kiesUit(rng, lijst) { return lijst[Math.floor(rng() * lijst.length) % lijst.length]; }
  function schud(rng, lijst) {
    var a = lijst.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var x = a[i]; a[i] = a[j]; a[j] = x; }
    return a;
  }

  // De vragen van één spel, vooraf uit het zaad: nooit twee keer achter elkaar dezelfde houding of dezelfde zin.
  function maakVragen(rng, N, opties) {
    var uit = [], vorige = -1, gehad = {};
    for (var r = 0; r < N; r++) {
      var h;
      do { h = Math.floor(rng() * HOUDINGEN.length); } while (h === vorige);
      vorige = h;
      var H = HOUDINGEN[h];
      var zinnen = H.zegt.filter(function (z) { return !gehad[z]; });
      var zin = kiesUit(rng, zinnen.length ? zinnen : H.zegt);
      gehad[zin] = true;
      var anderen = schud(rng, HOUDINGEN.map(function (x, i) { return i; }).filter(function (i) { return i !== h; })).slice(0, opties - 1);
      var lijst = schud(rng, [h].concat(anderen)).map(function (i) {
        var X = HOUDINGEN[i];
        return { houding: X.id, aanpak: X.aanpak, zin: kiesUit(rng, X.jij) };
      });
      var goed = 0;
      for (var k = 0; k < lijst.length; k++) if (lijst[k].houding === H.id) goed = k;
      uit.push({ houding: H.id, woord: H.woord, gezicht: H.gezicht, zin: zin, opties: lijst, goed: goed, reactie: { goed: H.goed, fout: H.fout }, aanpak: H.aanpak });
    }
    return uit;
  }

  function maak(ctx) {
    var st = ctx.st;
    var N = st.rondes;
    var pauze = st.pauze * 1000;
    var antwoord = st.antwoord == null ? null : st.antwoord * 1000;
    var vragen = maakVragen(ctx.rng, N, st.opties);

    var ronde = 0, begin = pauze, deadline = antwoord == null ? Infinity : begin + antwoord;
    var treffers = 0, fouten = 0, tijd = 0, klaar = false;
    var uitslagen = [];
    var laatste = null;

    function volgende(tEind) {
      ronde++;
      if (ronde >= N) {
        klaar = true;
        ctx.einde({
          treffers: treffers, missers: N - treffers, fouten: fouten, precies: 0,
          reden: treffers === 0 && tijd === N ? 'tijd' : treffers * 2 < N ? 'fouten' : 'klaar'
        });
        return;
      }
      begin = tEind + pauze;
      deadline = antwoord == null ? Infinity : begin + antwoord;
    }

    return {
      vragen: vragen,
      open: function (t) { return !klaar && t >= begin; },
      // hoeveel van de antwoordtijd nog over is (1 bij het begin, 0 op de grens); null zonder klok of tussen rondes
      rest: function (t) {
        if (klaar || t < begin || antwoord == null) return null;
        return Math.max(0, Math.min(1, (deadline - t) / antwoord));
      },
      invoer: function (ev) {
        if (klaar || ev.actie !== 'kies' || ev.los) return;
        if (ev.t < begin) { ctx.melding('wacht', 0); return; }
        var w = typeof ev.waarde === 'number' ? ev.waarde : parseInt(ev.waarde, 10);
        if (!(w >= 0 && w < st.opties)) { ctx.melding('wacht', 0); return; }
        var v = vragen[ronde];
        var goed = w === v.goed;
        if (ev.t > deadline) {                            // binnengekomen na de grens: telt als te laat
          tijd++;
          uitslagen.push('tijd');
          laatste = { soort: 'tijd', t: ctx.t, id: ev.id, ronde: ronde, gekozen: null, goed: v.goed, vraag: v };
          ctx.melding('tijd', 0);
          ctx.geluid('mis');
          volgende(deadline);
          return;
        }
        if (goed) treffers++; else fouten++;
        uitslagen.push(goed ? 'raak' : 'fout');
        laatste = { soort: goed ? 'raak' : 'fout', t: ctx.t, id: ev.id, ronde: ronde, gekozen: w, goed: v.goed, vraag: v, na: ev.t - begin };
        ctx.melding(goed ? 'raak' : 'fout', 0);
        ctx.geluid(goed ? 'raak' : 'mis');
        volgende(Math.max(begin, ev.t));
      },
      stap: function () {
        if (klaar) return;
        if (ctx.t > deadline + SPELING) {
          var v = vragen[ronde];
          tijd++;
          uitslagen.push('tijd');
          laatste = { soort: 'tijd', t: ctx.t, id: null, ronde: ronde, gekozen: null, goed: v.goed, vraag: v };
          ctx.melding('tijd', 0);
          ctx.geluid('mis');
          volgende(deadline);
        }
      },
      staat: function () {
        return {
          fase: klaar ? 'klaar' : ctx.t < begin ? 'pauze' : 'ronde',
          ronde: ronde, rondes: N, begin: begin, deadline: deadline, zonderKlok: antwoord == null,
          vraag: vragen[Math.min(ronde, N - 1)], treffers: treffers, fouten: fouten, tijd: tijd,
          laatste: laatste, uitslagen: uitslagen
        };
      }
    };
  }

  return Object.freeze({ maak: maak, tabel: 'talk', SPELING: SPELING, HOUDINGEN: HOUDINGEN, GEZICHTEN: GEZICHTEN, maakVragen: maakVragen });
});
