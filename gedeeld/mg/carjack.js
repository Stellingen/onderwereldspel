/*
 * gedeeld/mg/carjack.js (pakket M2-MG groep 4): de logica van carjacken, zes korte spellen, één per aanpak.
 *
 *   tank      Tankstation      reactie  Hij rekent af en de sleutel zit erin. Sluip een stap verder (spatie, Enter, tik)
 *                                       zodra hij je zijn rug toekeert en voor hij terugkijkt. Te vroeg: hij ziet je.
 *   bezorger  Bezorger         reactie  De motor draait, hij rent de trap op. Eén van drie dingen licht op (portier, contact,
 *                                       handrem): tik het of druk 1 tot 3, voor hij weer beneden is. Verkeerd = fout.
 *   licht     Stoplicht        timing   Een streep loopt over de balk naar het groene stuk; druk als hij erin staat.
 *   garage    Parkeergarage    timing   De naald draait rond het slot; druk als hij in het groene stuk staat.
 *   tik       Valse aanrijding timing   Je rolt naar zijn bumper (remmen, wachten, instappen); druk als je in het groen bent.
 *   oprit     Oprit 's nachts  keuze    Keyless: kies de golf (1 tot 3 of tik) die gelijk is aan het signaal van de sleutel.
 *
 * Alle getallen uit de tabel. Carjacken heeft (nog) geen eigen rijen; elke aanpak leent de stand van een bestaand spel van
 * dezelfde soort: tank → grab, bezorger → lookout, licht → deal, garage → safe, tik → sneak, oprit → call. Het oordeel gaat
 * zoals bij die spellen: timing met ctx.oordeel op ev.t (het groene stuk in beeld is precies het venster), reactie op de
 * tijd na het teken met st.reactie, keuze binnen st.antwoord. Rammen loont nooit: een druk vóór het moment is te vroeg, een
 * verkeerd antwoord kost (gokcorrectie van de tabel), en bij de golven telt een ronde waarin je al drukte voordat de golven er
 * stonden als fout (gokken).
 *
 * Vorm (ontwerp 02 §4.1): varianten[id].maak(ctx) → { stap, invoer, staat, open, ... }. Geen DOM, geen canvas.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.carjack = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var SPELING = 400;                       // zelfde afspraak als de klus-spellen: late invoer telt nog
  var B = 360;                             // breedte van het doek: een tik kiest de derde waar hij valt
  var DUBBEL = 250;                        // keuze: een tweede tik tot zoveel ms na een antwoord is een dubbele tik, geen gok

  function derdeVan(x) {
    if (typeof x !== 'number') return null;
    return x < B / 3 ? 0 : x < 2 * B / 3 ? 1 : 2;
  }

  function einde(ctx, N, t, f, p, tijd) {
    ctx.einde({ treffers: t, missers: N - t, fouten: f, precies: p, reden: t === 0 && tijd === N ? 'tijd' : t * 2 < N ? 'fouten' : 'klaar' });
  }

  // ------------------------------------------------------------------ timing: licht, garage, tik
  // Per ronde loopt de wijzer van 0 (begin van de ronde) naar 1 (het doel); voortgang(t) is die verhouding. Het beeld zet
  // dat om in een streep, een naald of een auto, en tekent het groene stuk zo breed als het venster.
  function maakTiming(ctx) {
    var st = ctx.st, N = st.rondes, pauze = st.pauze * 1000;
    var klok = st.rondeKlok == null ? null : st.rondeKlok * 1000;
    var rooster = [];
    for (var i = 0; i < N; i++) {
      rooster.push({ doelNa: Math.round((st.doelNa[0] + (st.doelNa[1] - st.doelNa[0]) * ctx.rng()) * 1000), plek: ctx.rng() });
    }
    var ronde = 0, begin = pauze, doel = begin + rooster[0].doelNa, eind = klok == null ? Infinity : begin + klok;
    var treffers = 0, precies = 0, tijd = 0, klaar = false, uitslagen = [], laatste = null;

    function volgende(tEind) {
      ronde++;
      if (ronde >= N) { klaar = true; einde(ctx, N, treffers, 0, precies, tijd); return; }
      begin = tEind + pauze;
      doel = begin + rooster[ronde].doelNa;
      eind = klok == null ? Infinity : begin + klok;
    }
    return {
      rooster: rooster,
      voortgang: function (t) { return klaar || t < begin ? null : (t - begin) / (doel - begin); },
      venster: function (bron) { return ctx.venster(bron); },
      open: function (t) { return !klaar && t >= begin; },
      invoer: function (ev) {
        if (klaar || ev.actie !== 'druk' || ev.los) return;
        if (ev.t < begin) { laatste = { soort: 'wacht', t: ctx.t, id: ev.id, ronde: ronde }; ctx.melding('wacht', 0); return; }
        var r = ctx.oordeel(doel, ev);
        var soort = r.raak ? (r.precies ? 'precies' : 'raak') : r.kant;
        if (r.raak) { treffers++; if (r.precies) precies++; }
        uitslagen.push(soort);
        laatste = { soort: soort, t: ctx.t, fout: r.fout, id: ev.id, ronde: ronde, bron: ev.bron, voortgang: (ev.t - begin) / (doel - begin),
          rondeBegin: begin, rondeDoel: doel, plek: rooster[ronde].plek };
        ctx.melding(soort, r.fout);
        ctx.geluid(r.raak ? 'raak' : 'mis');
        volgende(Math.max(begin, ev.t));
      },
      stap: function () {
        if (klaar || ctx.t <= eind + SPELING) return;
        tijd++;
        uitslagen.push('tijd');
        laatste = { soort: 'tijd', t: ctx.t, id: null, ronde: ronde, voortgang: null, rondeBegin: begin, rondeDoel: doel, plek: rooster[ronde].plek };
        ctx.melding('tijd', 0);
        ctx.geluid('mis');
        volgende(eind);
      },
      staat: function () {
        return { fase: klaar ? 'klaar' : ctx.t < begin ? 'pauze' : 'ronde', ronde: ronde, rondes: N, begin: begin, doel: doel,
          einde: eind, plek: rooster[Math.min(ronde, N - 1)].plek, treffers: treffers, precies: precies, tijd: tijd,
          laatste: laatste, uitslagen: uitslagen };
      }
    };
  }

  // ------------------------------------------------------------------ reactie: tank (één knop) en bezorger (één van drie)
  function maakReactie(ctx, plekken) {
    var st = ctx.st, N = st.rondes, pauze = st.pauze * 1000;
    var Lmax = Math.max(st.reactie.toets, st.reactie.tik);
    var rooster = [];
    for (var i = 0; i < N; i++) {
      rooster.push({ wacht: Math.round((st.wacht[0] + (st.wacht[1] - st.wacht[0]) * ctx.rng()) * 1000),
        plek: plekken ? Math.floor(ctx.rng() * plekken) % plekken : 0 });
    }
    var ronde = 0, begin = pauze, teken = begin + rooster[0].wacht;
    var treffers = 0, precies = 0, fouten = 0, tijd = 0, klaar = false, uitslagen = [], laatste = null;
    function L(bron) { return bron === 'tik' ? st.reactie.tik : st.reactie.toets; }
    function volgende(tEind) {
      ronde++;
      if (ronde >= N) { klaar = true; einde(ctx, N, treffers, fouten, precies, tijd); return; }
      begin = tEind + pauze;
      teken = begin + rooster[ronde].wacht;
    }
    return {
      rooster: rooster,
      // 'pauze', 'wacht' (nog niet), 'nu' (het moment; deel = hoeveel van de reactietijd op is), 'weg' (voorbij)
      moment: function (t, bron) {
        if (klaar || t < begin) return { fase: 'pauze', deel: 0 };
        if (t < teken) return { fase: 'wacht', deel: 0 };
        var l = L(bron);
        return t <= teken + l ? { fase: 'nu', deel: (t - teken) / l } : { fase: 'weg', deel: 1 };
      },
      reactie: function (bron) { return { tot: L(bron), precies: st.reactie.precies }; },
      open: function (t) { return !klaar && t >= begin; },
      invoer: function (ev) {
        if (klaar || ev.los) return;
        var plek = 0;
        if (plekken) {
          plek = typeof ev.waarde === 'number' ? ev.waarde : derdeVan(ev.x);
          if (plek == null || plek < 0 || plek >= plekken) { ctx.melding('wacht', 0); return; }
        }
        if (ev.t < begin) { laatste = { soort: 'wacht', t: ctx.t, id: ev.id, ronde: ronde }; ctx.melding('wacht', 0); return; }
        var rt = ev.t - teken, l = L(ev.bron), soort, fout = rt;
        if (rt < 0) soort = 'vroeg';
        else if (rt > l + 1e-9) { soort = 'laat'; fout = rt - l; }
        else if (plekken && plek !== rooster[ronde].plek) soort = 'fout';
        else soort = rt <= st.reactie.precies + 1e-9 ? 'precies' : 'raak';
        if (soort === 'precies' || soort === 'raak') { treffers++; if (soort === 'precies') precies++; }
        else if (soort === 'fout') fouten++;
        uitslagen.push(soort);
        laatste = { soort: soort, t: ctx.t, fout: fout, rt: rt, id: ev.id, ronde: ronde, bron: ev.bron, plek: plek, goed: rooster[ronde].plek };
        ctx.melding(soort, fout);
        ctx.geluid(soort === 'raak' || soort === 'precies' ? 'raak' : 'mis');
        volgende(Math.max(begin, ev.t));
      },
      stap: function () {
        if (klaar || ctx.t <= teken + Lmax + SPELING) return;
        tijd++;
        uitslagen.push('tijd');
        laatste = { soort: 'tijd', t: ctx.t, id: null, ronde: ronde, goed: rooster[ronde].plek };
        ctx.melding('tijd', 0);
        ctx.geluid('mis');
        volgende(teken + Lmax);
      },
      staat: function () {
        return { fase: klaar ? 'klaar' : ctx.t < begin ? 'pauze' : 'ronde', ronde: ronde, rondes: N, begin: begin, teken: teken,
          plek: rooster[Math.min(ronde, N - 1)].plek, treffers: treffers, precies: precies, fouten: fouten, tijd: tijd,
          laatste: laatste, uitslagen: uitslagen };
      }
    };
  }

  // ------------------------------------------------------------------ keuze: oprit (de golf van de sleutel)
  // Elke golf: n toppen (2 tot 6), hoogte (laag of hoog) en vorm (sinus of blok). De drie keuzes verschillen altijd in n.
  function maakKeuze(ctx) {
    var st = ctx.st, N = st.rondes, pauze = st.pauze * 1000, n = st.opties || 3;
    var D = st.antwoord == null ? Infinity : st.antwoord * 1000;
    var rooster = [];
    for (var i = 0; i < N; i++) {
      var f = [2, 3, 4, 5, 6];
      for (var j = f.length - 1; j > 0; j--) { var k = Math.floor(ctx.rng() * (j + 1)) % (j + 1), x = f[j]; f[j] = f[k]; f[k] = x; }
      var golven = [];
      for (var g = 0; g < n; g++) golven.push({ n: f[g], hoog: ctx.rng() < 0.5 ? 0.55 : 0.9, blok: ctx.rng() < 0.3 });
      rooster.push({ golven: golven, goed: Math.floor(ctx.rng() * n) % n });
    }
    var ronde = 0, begin = pauze, treffers = 0, fouten = 0, tijd = 0, klaar = false, uitslagen = [], laatste = null;
    var vorigAntwoord = -Infinity, gegokt = false;
    function volgende(tEind) {
      ronde++;
      gegokt = false;
      if (ronde >= N) { klaar = true; einde(ctx, N, treffers, fouten, 0, tijd); return; }
      begin = tEind + pauze;
    }
    return {
      rooster: rooster,
      antwoordTijd: D,
      open: function (t) { return !klaar && t >= begin; },
      invoer: function (ev) {
        if (klaar || ev.los) return;
        var keus = typeof ev.waarde === 'number' ? ev.waarde : derdeVan(ev.x);
        if (keus == null || keus < 0 || keus >= n) { ctx.melding('wacht', 0); return; }
        if (ev.t < begin) {
          // al drukken voor de golven er staan is gokken: die ronde telt als fout (een dubbele tik vlak na een antwoord niet)
          if (ev.t - vorigAntwoord > DUBBEL) gegokt = true;
          laatste = { soort: 'wacht', t: ctx.t, id: ev.id, ronde: ronde }; ctx.melding('wacht', 0); return;
        }
        vorigAntwoord = ev.t;
        var goed = keus === rooster[ronde].goed && !gegokt;
        if (goed) treffers++; else fouten++;
        var soort = goed ? 'raak' : 'fout';
        uitslagen.push(soort);
        laatste = { soort: soort, t: ctx.t, id: ev.id, ronde: ronde, keus: keus, goed: rooster[ronde].goed, bron: ev.bron, gegokt: gegokt };
        ctx.melding(soort, 0);
        ctx.geluid(goed ? 'raak' : 'mis');
        volgende(Math.max(begin, ev.t));
      },
      stap: function () {
        if (klaar || ctx.t <= begin + D + SPELING) return;
        tijd++;
        uitslagen.push('tijd');
        laatste = { soort: 'tijd', t: ctx.t, id: null, ronde: ronde, keus: null, goed: rooster[ronde].goed };
        ctx.melding('tijd', 0);
        ctx.geluid('mis');
        volgende(begin + D);
      },
      staat: function () {
        var R = rooster[Math.min(ronde, N - 1)];
        return { fase: klaar ? 'klaar' : ctx.t < begin ? 'pauze' : 'ronde', ronde: ronde, rondes: N, begin: begin,
          einde: begin + D, golven: R.golven, goed: R.goed, treffers: treffers, fouten: fouten, tijd: tijd, laatste: laatste,
          uitslagen: uitslagen };
      }
    };
  }

  var DRUK = { druk: { codes: ['Space', 'Enter'], tik: 'veld' } };
  var DRIE = { kies: { codes: 'cijfers', n: 3, tik: 'veld' } };

  // id → tabel (eigen rij `carjack-<id>` in gedeeld/mg/tabel.js; `leen` = het spel waarvan die rij de stand leent), soort, motor en invoer
  var VARIANTEN = {
    tank: { tabel: 'carjack-tank', leen: 'grab', soort: 'reactie', acties: DRUK, maak: function (ctx) { return maakReactie(ctx, 0); } },
    bezorger: { tabel: 'carjack-bezorger', leen: 'lookout', soort: 'reactie', acties: DRIE, plekken: 3, maak: function (ctx) { return maakReactie(ctx, 3); } },
    licht: { tabel: 'carjack-licht', leen: 'deal', soort: 'timing', acties: DRUK, maak: maakTiming },
    garage: { tabel: 'carjack-garage', leen: 'safe', soort: 'timing', acties: DRUK, maak: maakTiming },
    tik: { tabel: 'carjack-tik', leen: 'sneak', soort: 'timing', acties: DRUK, maak: maakTiming },
    oprit: { tabel: 'carjack-oprit', leen: 'call', soort: 'keuze', acties: DRIE, maak: maakKeuze }
  };
  Object.keys(VARIANTEN).forEach(function (k) { VARIANTEN[k].id = 'carjack-' + k; Object.freeze(VARIANTEN[k]); });

  return Object.freeze({ VARIANTEN: Object.freeze(VARIANTEN), ids: Object.freeze(Object.keys(VARIANTEN)), SPELING: SPELING, derdeVan: derdeVan });
});
