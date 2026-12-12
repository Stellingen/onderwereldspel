/*
 * gedeeld/mg/hack.js (pakket M2-MG, groep 1): de logica van Hacken, een keuzespel.
 *
 * Het spel: op het scherm staat een code van tekens (0 tot 9 en A tot F). Typ hem teken voor teken over voordat het spoor
 * je vindt. Elk teken is één ronde met zijn eigen antwoordtijd uit de tabel (st.antwoord); een verkeerd teken telt als fout
 * (met de gokcorrectie van de tabel) en het spel gaat door naar het volgende teken. Sneller typen geeft het tempodeel van s.
 *
 * Invoer: cijfers op e.code (Digit en Numpad, dus ook op een AZERTY zonder shift), A tot F op e.key (een AZERTY-speler
 * typt dan gewoon A), en een tik op een van de zestien toetsen in beeld (het veld zet de plek om naar een teken, met een
 * ruime rand). Een druk tussen twee tekens geeft "Wacht".
 *
 * Vorm (ontwerp 02 §4.1): maak(ctx) → { stap, invoer, staat, open, rest }. Geen DOM, geen canvas. staat().goed is de
 * testhaak voor de bots; het beeld gebruikt de code zelf (die staat ook op het scherm van de speler).
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.hack = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var SPELING = 400;                                    // zelfde afspraak als de andere spellen van het raamwerk
  var TEKENS = '0123456789ABCDEF';

  // Het toetsenblok in spel-eenheden (doek 360 × 640): vier rijen van vier, zoals een rekenmachine met A tot F rechts.
  // Een tik binnen een toets of binnen de halve tussenruimte eromheen kiest die toets: het hele blok is raakzone.
  var RIJEN = ['123A', '456B', '789C', '0DEF'];
  var VELD = (function () {
    var x0 = 10, y0 = 404, b = 79, h = 52, tx = 8, ty = 8, toetsen = [];
    for (var r = 0; r < 4; r++) for (var k = 0; k < 4; k++) {
      toetsen.push(Object.freeze({ teken: RIJEN[r][k], x: x0 + k * (b + tx), y: y0 + r * (h + ty), b: b, h: h }));
    }
    return Object.freeze({ B: 360, H: 640, rand: 4, toetsen: Object.freeze(toetsen) });
  })();
  function toetsVan(x, y) {
    if (typeof x !== 'number' || typeof y !== 'number') return null;
    for (var i = 0; i < VELD.toetsen.length; i++) {
      var k = VELD.toetsen[i], r = VELD.rand;
      if (x >= k.x - r && x <= k.x + k.b + r && y >= k.y - r && y <= k.y + k.h + r) return k.teken;
    }
    return null;
  }

  // De code van één spel, vooraf uit het zaad: nooit twee keer hetzelfde teken na elkaar.
  function maakCode(rng, N) {
    var uit = '', vorig = '';
    for (var i = 0; i < N; i++) {
      var c;
      do { c = TEKENS[Math.floor(rng() * 16) % 16]; } while (c === vorig);
      uit += c; vorig = c;
    }
    return uit;
  }

  function maak(ctx) {
    var st = ctx.st;
    var N = st.rondes;
    var pauze = st.pauze * 1000;
    var D = st.antwoord == null ? null : st.antwoord * 1000;
    var code = maakCode(ctx.rng, N);

    var ronde = 0, begin = pauze, einde = D == null ? Infinity : begin + D;
    var treffers = 0, fouten = 0, tijd = 0, klaar = false;
    var uitslagen = [];                                 // per teken: {soort, gekozen}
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
      einde = D == null ? Infinity : begin + D;
    }
    function uitslag(soort, gekozen, ev) {
      if (soort === 'raak') treffers++; else if (soort === 'fout') fouten++; else tijd++;
      uitslagen[ronde] = { soort: soort, gekozen: gekozen };
      laatste = { soort: soort, t: ctx.t, id: ev ? ev.id : null, ronde: ronde, gekozen: gekozen, goed: code[ronde] };
      ctx.melding(soort, 0);
      ctx.geluid(soort === 'raak' ? 'raak' : 'mis');
    }

    return {
      code: code,
      open: function (t) { return !klaar && t >= begin; },
      // hoeveel van de tijd voor dit teken nog over is (1 bij het begin, 0 op de grens); null zonder klok of tussen tekens
      rest: function (t) {
        if (klaar || t < begin || D == null) return null;
        return Math.max(0, Math.min(1, (einde - t) / D));
      },
      invoer: function (ev) {
        if (klaar || ev.actie !== 'teken' || ev.los) return;
        var gekozen = typeof ev.waarde === 'string' && ev.waarde.length === 1 ? ev.waarde.toUpperCase() : toetsVan(ev.x, ev.y);
        if (gekozen == null || TEKENS.indexOf(gekozen) < 0) { ctx.melding('wacht', 0); return; }
        if (ev.t < begin) {
          laatste = { soort: 'wacht', t: ctx.t, id: ev.id, ronde: ronde, gekozen: gekozen, goed: null };
          ctx.melding('wacht', 0);
          return;
        }
        if (ev.t > einde) uitslag('tijd', gekozen, ev);
        else uitslag(gekozen === code[ronde] ? 'raak' : 'fout', gekozen, ev);
        volgende(Math.max(begin, Math.min(ev.t, einde)));
      },
      stap: function () {
        if (klaar) return;
        if (ctx.t > einde + SPELING) {
          uitslag('tijd', null, null);
          volgende(einde);
        }
      },
      staat: function () {
        return {
          fase: klaar ? 'klaar' : ctx.t < begin ? 'pauze' : 'ronde',
          ronde: ronde, rondes: N, begin: begin, einde: einde, antwoordMs: D, zonderKlok: D == null,
          code: code, goed: code[Math.min(ronde, N - 1)],
          treffers: treffers, fouten: fouten, tijd: tijd, uitslagen: uitslagen.slice(), laatste: laatste
        };
      }
    };
  }

  // de acties voor het raamwerk: cijfers op e.code, A tot F op e.key, tikken op het veld (de logica zoekt de toets)
  function acties() {
    var codes = [], waarde = {};
    for (var i = 0; i < 10; i++) {
      codes.push('Digit' + i, 'Numpad' + i);
      waarde['Digit' + i] = String(i); waarde['Numpad' + i] = String(i);
    }
    return { teken: { codes: { codes: codes, waarde: waarde }, tekens: TEKENS.slice(10), tik: 'veld' } };
  }

  return Object.freeze({ maak: maak, tabel: 'hack', SPELING: SPELING, TEKENS: TEKENS, VELD: VELD, toetsVan: toetsVan,
    maakCode: maakCode, acties: acties });
});
