/*
 * gedeeld/mg/follow.js (pakket M2-MG, groep 3): de logica van het klus-minigame Volgen (tabel-id `follow`).
 *
 * Het spel: balletje-balletje met containers op een kade bij nacht. Er staan drie containers naast elkaar. Eerst gaat bij
 * één container de deur open en zie je de lading (toon), dan gaat de deur dicht (verstop). Daarna ruilen telkens twee
 * containers van plek (wissels, elk wisselDuur lang). Houd de container met de lading in het oog en kies hem als ze stil
 * staan: 1, 2 of 3 (links, midden, rechts), ←, ↓ of →, of tik op de container. Eén keuze per ronde.
 *   - de goede container binnen de antwoordtijd: raak; binnen `vlot` na de vraag: precies;
 *   - een andere container: fout (telt met de gokcorrectie van de tabel);
 *   - niets gekozen voor de tijd op is: mis door de tijd (geen fout).
 * Kiezen terwijl de containers nog schuiven telt niet (melding `wacht`), maar die ronde geeft daarna geen precisiepunten
 * meer: wie raak ramt, wint niets. Een keuze in de pauze tussen twee rondes geeft ook `wacht`.
 *
 * Alles komt uit de stand van de tabel (ctx.st): rondes, pauze, tempo, wissels, wisselDuur, antwoord (null: geen klok),
 * vlot en opties; de kijktijd (toon) en de tijd van het dichtgaan (verstop) komen uit de tabel zelf (OW.mg.tabel in de
 * browser, require in Node), gedeeld door het tempo, net als in tabel.stand. Het rooster ligt vooraf vast uit het zaad.
 *
 * Vorm (ontwerp 02 §4.1): maak(ctx) → { stap(dt), invoer(ev), staat(), open(t), plekken(t) }. Geen DOM en geen canvas.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak(function () {
    if (wortel.OW && wortel.OW.mg && wortel.OW.mg.tabel) return wortel.OW.mg.tabel;
    if (typeof require === 'function') return require('./tabel.js');
    throw new Error('follow: de minigametabel ontbreekt');
  });
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.follow = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function (tabel) {
  'use strict';

  var SPELING = 400;
  var PLEKKEN = 3;
  // Het veld in spel-eenheden (doek 360 × 640): drie containers naast elkaar; een tik kiest de container in wiens strook hij
  // valt (de hele hoogte van het veld telt mee, zo is de raakzone ruim). Het tekenen gebruikt dezelfde maten.
  var VELD = Object.freeze({ B: 360, H: 640, x: Object.freeze([62, 180, 298]), b: 110, vloer: 452, hoog: 108 });
  function plekVan(x) {
    if (typeof x !== 'number' || !isFinite(x)) return null;
    return x < 121 ? 0 : x < 239 ? 1 : 2;
  }

  function maak(ctx) {
    var T = tabel();
    var S = T.SPELLEN.follow;
    var st = ctx.st;
    var N = st.rondes;
    var pauze = st.pauze * 1000;
    var toon = S.toon / st.tempo * 1000, verstop = S.verstop / st.tempo * 1000;
    var wd = st.wisselDuur * 1000;
    var D = st.antwoord == null ? null : st.antwoord * 1000;
    var vlot = st.vlot * 1000;

    // rooster: per ronde de container met de lading en de wissels (paren van plekken)
    var rooster = [];
    for (var i = 0; i < N; i++) {
      var lading = Math.floor(ctx.rng() * PLEKKEN);
      var paren = [], vorig = -1;
      for (var j = 0; j < st.wissels; j++) {
        var p = Math.floor(ctx.rng() * 3);           // 0: links en midden, 1: midden en rechts, 2: links en rechts
        if (p === vorig) p = (p + 1 + Math.floor(ctx.rng() * 2)) % 3;
        vorig = p;
        paren.push(p === 0 ? [0, 1] : p === 1 ? [1, 2] : [0, 2]);
      }
      // waar de lading eindigt (plek van de container met de lading na alle wissels)
      var plek = lading;
      for (var k = 0; k < paren.length; k++) { if (paren[k][0] === plek) plek = paren[k][1]; else if (paren[k][1] === plek) plek = paren[k][0]; }
      rooster.push({ lading: lading, paren: paren, eind: plek, kleur: Math.floor(ctx.rng() * 1000) });
    }

    var ronde = 0, klaar = false;
    var begin, dicht, schuif, vraag, einde;
    function zet(b) {
      begin = b;
      dicht = begin + toon;
      schuif = dicht + verstop;
      vraag = schuif + st.wissels * wd;
      einde = D == null ? Infinity : vraag + D;
    }
    zet(pauze);
    var treffers = 0, precies = 0, fouten = 0, tijd = 0, gerammed = false;
    var uitslagen = [];
    var laatste = null;

    // plek (als getal: 0 links, 1 midden, 2 rechts; tussenin tijdens een wissel) van elke container, en hoe ver een
    // wisselende container naar voren of naar achteren staat (diepte: −1 achter, 1 voor)
    function plekken(t) {
      var R = rooster[Math.min(ronde, N - 1)];
      var pos = [0, 1, 2], diep = [0, 0, 0];
      if (klaar || t < schuif) return { pos: pos, diep: diep };
      var n = Math.min(R.paren.length, Math.floor((t - schuif) / wd));
      var wie = [0, 1, 2];                             // wie[plek] = container
      for (var a = 0; a < n; a++) { var pr = R.paren[a], x = wie[pr[0]]; wie[pr[0]] = wie[pr[1]]; wie[pr[1]] = x; }
      for (var c = 0; c < 3; c++) pos[wie[c]] = c;
      if (n < R.paren.length) {
        var f = (t - schuif - n * wd) / wd;
        f = f * f * (3 - 2 * f);
        var P = R.paren[n], A = wie[P[0]], B = wie[P[1]];
        pos[A] = P[0] + (P[1] - P[0]) * f;
        pos[B] = P[1] + (P[0] - P[1]) * f;
        var boog = Math.sin(f * Math.PI);
        diep[A] = boog; diep[B] = -boog;              // de ene schuift voor langs, de andere achter
      }
      return { pos: pos, diep: diep };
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
      gerammed = false;
      if (ronde >= N) { eindeSpel(); return; }
      zet(tEind + pauze);
    }
    function uitslag(soort, gekozen, ev, t) {
      var R = rooster[ronde];
      uitslagen[ronde] = soort;
      laatste = { soort: soort, t: t, fout: 0, id: ev ? ev.id : null, ronde: ronde, gekozen: gekozen, goed: R.eind, rt: t - vraag };
      if (soort === 'raak' || soort === 'precies') { treffers++; if (soort === 'precies') precies++; }
      else if (soort === 'fout') fouten++;
      else tijd++;
      ctx.melding(soort, 0);
      ctx.geluid(soort === 'raak' || soort === 'precies' ? 'raak' : 'mis');
    }

    return {
      plekken: plekken,
      open: function (t) { return !klaar && t >= vraag; },
      invoer: function (ev) {
        if (klaar || ev.actie !== 'kies' || ev.los) return;
        var gekozen = typeof ev.waarde === 'number' ? ev.waarde : plekVan(ev.x);
        if (gekozen == null || gekozen < 0 || gekozen >= PLEKKEN) { ctx.melding('wacht', 0); return; }
        if (ev.t < vraag) {
          if (ev.t >= begin) gerammed = true;            // tijdens kijken of schuiven: nog niet, en geen precisie meer
          laatste = { soort: 'wacht', t: ctx.t, fout: 0, id: ev.id, ronde: ronde, gekozen: gekozen, goed: null, rt: null };
          ctx.melding('wacht', 0);
          return;
        }
        var t = Math.min(ev.t, einde);
        if (ev.t > einde) uitslag('tijd', gekozen, ev, t);
        else if (gekozen !== rooster[ronde].eind) uitslag('fout', gekozen, ev, t);
        else uitslag(!gerammed && ev.t - vraag <= vlot ? 'precies' : 'raak', gekozen, ev, t);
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
        var t = ctx.t;
        return {
          fase: klaar ? 'klaar' : t < begin ? 'pauze' : t < dicht ? 'toon' : t < schuif ? 'dicht' : t < vraag ? 'schuif' : 'vraag',
          ronde: ronde, rondes: N, begin: begin, dicht: dicht, schuif: schuif, vraag: vraag, einde: einde,
          antwoordMs: D, zonderKlok: D == null, vlot: vlot, wissels: st.wissels, wisselDuur: wd,
          lading: R.lading, goed: R.eind, paren: R.paren, kleur: R.kleur, gerammed: gerammed,
          treffers: treffers, precies: precies, fouten: fouten, tijd: tijd,
          uitslagen: uitslagen.slice(), laatste: laatste
        };
      }
    };
  }

  // de invoer voor het raamwerk: cijfers en pijlen uit de tabel, en een tik op het veld (de container volgt uit x)
  function acties(T) {
    var k = T.SPELLEN.follow.invoer.kies;
    return { kies: { codes: k.codes, n: k.n, extra: k.extra, tik: 'veld' } };
  }

  return Object.freeze({ maak: maak, tabel: 'follow', SPELING: SPELING, VELD: VELD, plekVan: plekVan, acties: acties });
});
