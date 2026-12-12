/*
 * gedeeld/mg/plankgas.js (pakket M2-MG groep 4): de logica van Plankgas, vluchten met de auto. Een reactiespel.
 *
 * Het spel: je rijdt van boven gezien over een weg met drie rijstroken, 's nachts, met de politie achter je. Per ronde
 * gebeurt er voor je iets:
 *   auto  een auto remt op jouw strook (en soms staat er een naast): stuur naar de vrije strook (←/→, A/D, tik links of
 *         rechts; elke druk is één strook). Raak: op het moment van de doorkomst sta je op de vrije strook en je kwam er
 *         binnen de reactietijd (+ coyote). Precies: binnen st.reactie.precies. Laat: je kwam er na de doorkomst. Fout: je
 *         stond op een andere strook, of je slingerde (meer dan MAX_WISSELS keer sturen na het teken). Tijd: niet gestuurd.
 *   blok  een vrachtwagen steekt over op het kruispunt voor je: rem (↓, S, spatie, tik in het midden; vasthouden mag).
 *         Remmen op tijd is raak; sturen na het teken is fout (je ramt hem), ook als je eerst remde.
 * Rammen loont nooit: slingeren is fout, en remmen helpt alleen bij een vrachtwagen (hooguit een derde van de rondes).
 * Wie al op de vrije strook staat of al remde, krijgt zijn oordeel op het moment van de doorkomst; anders valt het kort
 * daarna (langste reactietijd + coyote + VERWERK), zodat late invoer nog meetelt. Het rooster verandert daar niet door.
 *
 * Getallen uit de tabel: Plankgas heeft (nog) geen eigen rij en leent de stand van `route` (reactie, drie banen, extra
 * 330 ms voor kiezen en sturen, coyote 60 ms). Het rooster ligt vooraf vast uit het zaad.
 * Voor het beeld houdt de logica ook snelheid en afgelegde weg bij (remmen kost snelheid); het oordeel hangt daar niet van af.
 *
 * Vorm (ontwerp 02 §4.1): maak(ctx) → { stap, invoer, staat, open, voortgang, wissels, reactie, rit }. Geen DOM, geen canvas.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.plankgas = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var BANEN = 3;
  var VERWERK = 120;
  var MAX_WISSELS = 3;                       // meer stuurbewegingen na het teken is slingeren: fout
  var RIT = { V0: 31, VREM: 17, REM: 22, GAS: 7 };   // m/s en m/s²: 112 km/u, remmen tot 61 km/u

  function maak(ctx) {
    var st = ctx.st;
    var N = st.rondes;
    var pauze = st.pauze * 1000;
    var coyote = st.coyote || 0;
    var Lmax = Math.max(st.reactie.toets, st.reactie.tik);
    var nBlok = Math.round(N / 3);
    var soorten = [];
    for (var i = 0; i < N; i++) soorten.push(i < nBlok ? 'blok' : 'auto');
    for (var j = N - 1; j > 0; j--) { var k = Math.floor(ctx.rng() * (j + 1)) % (j + 1), x = soorten[j]; soorten[j] = soorten[k]; soorten[k] = x; }
    var rooster = [];
    for (i = 0; i < N; i++) {
      rooster.push({
        wacht: Math.round((st.wacht[0] + (st.wacht[1] - st.wacht[0]) * ctx.rng()) * 1000),
        soort: soorten[i],
        stap: 1 + Math.floor(ctx.rng() * 2) % 2,           // vrij = (strook bij het teken + stap) mod 3
        naast: ctx.rng() < 0.5,                           // staat er ook een auto op de derde strook
        kleur: Math.floor(ctx.rng() * 6)
      });
    }

    var baan = 1, ronde = 0, begin = pauze, teken = begin + rooster[0].wacht, oordeel = teken + Lmax + coyote + VERWERK;
    var vrij = null, vanBaan = null, aankomst = null, nWissels = 0, eerste = null;      // bij een vrachtwagen telt elke stuurbeweging
    var treffers = 0, precies = 0, fouten = 0, tijd = 0, klaar = false;
    var uitslagen = [];
    var laatste = null;
    var wissels = [];                                    // {t, van, naar} voor het sturen met gewicht in beeld
    var rem = false, remSinds = null;
    var v = RIT.V0, weg = 0;                             // snelheid (m/s) en afgelegde weg (m)
    var gemist = 0;

    function venster(bron) { return bron === 'tik' ? st.reactie.tik : st.reactie.toets; }
    function zetVrij() {
      if (vrij != null) return;
      vanBaan = baan;
      vrij = rooster[ronde].soort === 'auto' ? (baan + rooster[ronde].stap) % BANEN : -1;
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
      vrij = null; vanBaan = null; aankomst = null; nWissels = 0; eerste = null;
      if (ronde >= N) { eindeSpel(); return; }
      begin = tEind + pauze;
      teken = begin + rooster[ronde].wacht;
      oordeel = teken + Lmax + coyote + VERWERK;
    }

    function beoordeel() {
      var R = rooster[ronde], soort, rt = null, L = null, bron = null;
      if (R.soort === 'auto') {
        if (nWissels > MAX_WISSELS) soort = 'fout';
        else if (baan === vrij && aankomst) {
          rt = aankomst.t - teken; L = venster(aankomst.bron); bron = aankomst.bron;
          soort = rt <= L + coyote + 1e-9 ? (rt <= st.reactie.precies + 1e-9 ? 'precies' : 'raak') : 'laat';
        } else soort = nWissels > 0 ? 'fout' : 'tijd';
      } else {
        if (!eerste) soort = 'tijd';
        else if (eerste.actie !== 'rem' || nWissels > 0) soort = 'fout';
        else {
          rt = eerste.t - teken; L = venster(eerste.bron); bron = eerste.bron;
          soort = rt <= L + coyote + 1e-9 ? (rt <= st.reactie.precies + 1e-9 ? 'precies' : 'raak') : 'laat';
        }
      }
      if (soort === 'precies' || soort === 'raak') { treffers++; if (soort === 'precies') precies++; }
      else { gemist++; if (soort === 'fout') fouten++; else if (soort === 'tijd') tijd++; }
      uitslagen.push(soort);
      laatste = { soort: soort, t: ctx.t, ronde: ronde, gebeurtenis: R.soort, vrij: vrij, van: vanBaan, baan: baan, rt: rt, L: L,
        teken: teken, stap: R.stap, naast: R.naast, kleur: R.kleur, bron: bron, slingeren: nWissels > MAX_WISSELS };
      ctx.melding(soort, soort === 'laat' ? rt - L : 0);
      ctx.geluid(soort === 'raak' || soort === 'precies' ? 'raak' : 'mis');
      volgende(oordeel);
    }

    // de doorkomst van wie al iets deed: dan staat de uitslag vast
    function klaarVoorOordeel(t) {
      var R = rooster[ronde];
      // teken + de langste reactietijd: voor elke bron hetzelfde moment, zoals het naspelen op de server
      if (R.soort === 'auto') return !!aankomst && baan === vrij && t >= teken + Lmax;
      return !!eerste && t >= teken + Lmax;
    }

    function wissel(naar, ev) {
      naar = Math.max(0, Math.min(BANEN - 1, naar));
      if (naar === baan) return;
      if (ev.t >= teken) {
        zetVrij();
        if (!eerste) eerste = { actie: 'stuur', t: ev.t, bron: ev.bron };
        nWissels++;
        aankomst = naar === vrij ? { t: ev.t, bron: ev.bron } : null;
      }
      wissels.push({ t: ev.t, van: baan, naar: naar });
      if (wissels.length > 6) wissels.shift();
      baan = naar;
    }

    return {
      BANEN: BANEN,
      rooster: rooster,
      baan: function () { return baan; },
      wissels: function () { return wissels; },
      // snelheid, weg en rem voor het beeld
      rit: function () { return { v: v, weg: weg, rem: rem, remSinds: remSinds }; },
      voortgang: function (t, bron) {
        if (klaar || t < teken) return null;
        return (t - teken) / venster(bron);
      },
      reactie: function (bron) { return { tot: venster(bron), precies: st.reactie.precies, coyote: coyote }; },
      open: function () { return !klaar; },
      invoer: function (ev) {
        if (klaar) return;
        if (ev.actie === 'rem') {
          if (ev.los) { rem = false; return; }
          rem = true; remSinds = ev.t;
          if (ev.t >= teken && !eerste) { zetVrij(); eerste = { actie: 'rem', t: ev.t, bron: ev.bron }; }
          return;
        }
        if (ev.los) return;
        if (ev.actie === 'links') wissel(baan - 1, ev);
        else if (ev.actie === 'rechts') wissel(baan + 1, ev);
      },
      stap: function (dt) {
        if (klaar) return;
        var s = dt / 1000;
        if (rem) v = Math.max(RIT.VREM, v - RIT.REM * s); else v = Math.min(RIT.V0, v + RIT.GAS * s);
        weg += v * s;
        if (ctx.t >= teken) zetVrij();
        // al gestuurd naar de vrije strook of al geremd: het oordeel valt zodra de auto of de vrachtwagen bij je is (dan zie
        // je het ook); verder niets gedaan of verkeerd gestuurd: kort daarna, zodat late invoer nog meetelt
        if (ctx.t >= oordeel || (!klaar && klaarVoorOordeel(ctx.t))) beoordeel();
      },
      staat: function () {
        var t = ctx.t, R = rooster[Math.min(ronde, N - 1)];
        return {
          fase: klaar ? 'klaar' : t < begin ? 'pauze' : t < teken ? 'wacht' : 'zicht',
          ronde: ronde, rondes: N, begin: begin, teken: teken, oordeel: oordeel, baan: baan, vrij: vrij, van: vanBaan,
          gebeurtenis: R.soort, stap: R.stap, naast: R.naast, kleur: R.kleur, eerste: eerste, wissels: nWissels, rem: rem,
          v: v, weg: weg, gemist: gemist,
          venster: { toets: st.reactie.toets, tik: st.reactie.tik, precies: st.reactie.precies, coyote: coyote },
          treffers: treffers, precies: precies, fouten: fouten, tijd: tijd, uitslagen: uitslagen, laatste: laatste
        };
      }
    };
  }

  var ACTIES = {
    links: { codes: ['ArrowLeft', 'KeyA'], tik: 'zone:links' },
    rechts: { codes: ['ArrowRight', 'KeyD'], tik: 'zone:rechts' },
    rem: { codes: ['ArrowDown', 'KeyS', 'Space'], tik: 'zone:midden', vasthouden: true }
  };

  return Object.freeze({ maak: maak, tabel: 'route', BANEN: BANEN, VERWERK: VERWERK, MAX_WISSELS: MAX_WISSELS, RIT: RIT, ACTIES: ACTIES });
});
