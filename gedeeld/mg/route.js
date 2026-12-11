/*
 * gedeeld/mg/route.js (pakket M2-MG): de logica van Route, een reactiespel.
 *
 * Het spel: je rent door een straat met drie banen, van achteren gezien. Op een onverwacht moment zet de politie verderop een
 * controle neer: hekken op twee banen, één baan blijft vrij. De controle komt op je af. Ga naar de vrije baan voor hij bij je
 * is: pijl links of rechts (of A en D) schuift één baan, een tik op een baan brengt je er meteen heen.
 *
 * Het rooster ligt vooraf vast uit het zaad: per ronde de wachttijd tot de controle (st.wacht) en welke van de twee andere
 * banen vrij is. De vrije baan is altijd een andere baan dan waar je staat op het moment van het teken (je moet dus altijd
 * wisselen). De controle is bij je op teken + de reactietijd van de bron (st.reactie.toets of .tik, met de tijd voor het
 * wisselen er al in). Raak: op dat moment sta je in de vrije baan en je kwam er binnen de reactietijd (plus st.coyote: een
 * wissel tot zoveel ms na de doorkomst telt nog). Precies: je was er binnen st.reactie.precies. Te laat: je kwam er na de
 * doorkomst. Fout: je stond in een andere baan. Tijd: je bent na het teken niet gewisseld.
 * Het oordeel valt kort na de doorkomst (de langste reactietijd + coyote + VERWERK), zodat invoer die iets later binnenkomt
 * nog meetelt; het beeld laat de doorkomst al op het moment zelf zien.
 *
 * Vorm (ontwerp 02 §4.1): maak(ctx) → { stap, invoer, staat, open, baan, voortgang }. Geen DOM, geen canvas.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.route = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var BANEN = 3;
  var VERWERK = 120;                  // ms na de laatste doorkomst (tik) + coyote voor het oordeel valt
  var GRENS = [120, 240];             // een tik links van 120 is baan 0, tot 240 baan 1, daarna baan 2 (spel-eenheden)
  var CONTROLES = ['Politie', 'Wijkagent', 'Handhaving'];

  function baanVan(x) {
    if (typeof x !== 'number') return null;
    return x < GRENS[0] ? 0 : x < GRENS[1] ? 1 : 2;
  }

  function maak(ctx) {
    var st = ctx.st;
    var N = st.rondes;
    var pauze = st.pauze * 1000;
    var coyote = st.coyote || 0;
    var Lmax = Math.max(st.reactie.toets, st.reactie.tik);
    var rooster = [];
    for (var i = 0; i < N; i++) {
      rooster.push({
        wacht: Math.round((st.wacht[0] + (st.wacht[1] - st.wacht[0]) * ctx.rng()) * 1000),
        stap: 1 + Math.floor(ctx.rng() * 2) % 2,           // vrij = (baan bij het teken + stap) mod 3
        wie: Math.floor(ctx.rng() * CONTROLES.length) % CONTROLES.length
      });
    }

    var baan = 1, ronde = 0, begin = pauze, teken = begin + rooster[0].wacht, oordeel = teken + Lmax + coyote + VERWERK;
    var vrij = null, vanBaan = null, aankomst = null, gewisseld = false;
    var treffers = 0, precies = 0, fouten = 0, tijd = 0, klaar = false;
    var uitslagen = [];
    var laatste = null;
    var wissels = [];                                    // laatste wissels voor het beeld: {t, van, naar}

    function venster(bron) { return bron === 'tik' ? st.reactie.tik : st.reactie.toets; }
    function zetVrij() {
      if (vrij != null) return;
      vanBaan = baan;
      vrij = (baan + rooster[ronde].stap) % BANEN;
    }

    function eindeSpel() {
      klaar = true;
      ctx.einde({
        treffers: treffers, missers: N - treffers, fouten: fouten, precies: precies,
        reden: treffers === 0 && tijd === N ? 'tijd' : treffers * 2 < N ? 'fouten' : 'klaar'
      });
    }
    function volgende(tEind) {
      ronde++;
      vrij = null; vanBaan = null; aankomst = null; gewisseld = false;
      if (ronde >= N) { eindeSpel(); return; }
      begin = tEind + pauze;
      teken = begin + rooster[ronde].wacht;
      oordeel = teken + Lmax + coyote + VERWERK;
    }

    function beoordeel() {
      var soort, rt = null, L = null;
      if (baan === vrij && aankomst) {
        rt = aankomst.t - teken;
        L = venster(aankomst.bron);
        soort = rt <= L + coyote + 1e-9 ? (rt <= st.reactie.precies + 1e-9 ? 'precies' : 'raak') : 'laat';
      } else soort = gewisseld ? 'fout' : 'tijd';
      if (soort === 'precies' || soort === 'raak') { treffers++; if (soort === 'precies') precies++; }
      else if (soort === 'fout') fouten++;
      else if (soort === 'tijd') tijd++;
      uitslagen.push(soort);
      laatste = { soort: soort, t: ctx.t, ronde: ronde, vrij: vrij, van: vanBaan, baan: baan, rt: rt, L: L, teken: teken,
        wie: rooster[ronde].wie, bron: aankomst ? aankomst.bron : null };
      ctx.melding(soort, soort === 'laat' ? rt - L : 0);
      ctx.geluid(soort === 'raak' || soort === 'precies' ? 'raak' : 'mis');
      volgende(oordeel);
    }

    function wissel(naar, ev) {
      naar = Math.max(0, Math.min(BANEN - 1, naar));
      if (naar === baan) return;
      if (ev.t >= teken) {
        zetVrij();
        gewisseld = true;
        aankomst = naar === vrij ? { t: ev.t, bron: ev.bron } : null;
      }
      wissels.push({ t: ev.t, van: baan, naar: naar });
      if (wissels.length > 4) wissels.shift();
      baan = naar;
    }

    return {
      BANEN: BANEN,
      rooster: rooster,
      // de baan waar je nu staat en de laatste wissel (voor het schuiven in beeld)
      baan: function () { return baan; },
      wissels: function () { return wissels; },
      // hoe ver de controle is: 0 op het teken (ver weg), 1 bij jou (bron bepaalt de snelheid); null voor het teken
      voortgang: function (t, bron) {
        if (klaar || t < teken) return null;
        return (t - teken) / venster(bron);
      },
      reactie: function (bron) { return { tot: venster(bron), precies: st.reactie.precies, coyote: coyote }; },
      open: function () { return !klaar; },
      invoer: function (ev) {
        if (klaar || ev.los) return;
        if (ev.actie === 'links') wissel(baan - 1, ev);
        else if (ev.actie === 'rechts') wissel(baan + 1, ev);
        else if (ev.actie === 'baan') {
          var b = typeof ev.waarde === 'number' ? ev.waarde : baanVan(ev.x);
          if (b == null) { ctx.melding('wacht', 0); return; }
          wissel(b, ev);
        }
      },
      stap: function () {
        if (klaar) return;
        if (ctx.t >= teken) zetVrij();
        if (ctx.t >= oordeel) beoordeel();
      },
      staat: function () {
        var t = ctx.t, R = rooster[Math.min(ronde, N - 1)];
        return {
          fase: klaar ? 'klaar' : t < begin ? 'pauze' : t < teken ? 'wacht' : 'zicht',
          ronde: ronde, rondes: N, begin: begin, teken: teken, oordeel: oordeel, baan: baan, vrij: vrij, van: vanBaan,
          wie: R.wie, venster: { toets: st.reactie.toets, tik: st.reactie.tik, precies: st.reactie.precies, coyote: coyote },
          treffers: treffers, precies: precies, fouten: fouten, tijd: tijd, uitslagen: uitslagen, laatste: laatste
        };
      }
    };
  }

  // de invoer voor het raamwerk: pijlen en A/D uit de tabel; een tik op het veld kiest de baan onder je vinger
  function acties(T) {
    var I = T.SPELLEN.route.invoer;
    return { links: { codes: I.links.codes }, rechts: { codes: I.rechts.codes }, baan: { tik: 'veld' } };
  }

  return Object.freeze({ maak: maak, tabel: 'route', BANEN: BANEN, VERWERK: VERWERK, GRENS: GRENS, CONTROLES: CONTROLES,
    baanVan: baanVan, acties: acties });
});
