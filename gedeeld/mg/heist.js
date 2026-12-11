/*
 * gedeeld/mg/heist.js (pakket M2-MG, groep 1): de logica van Overval, een keuzespel.
 *
 * Het spel: je staat in de kluisgang. Steeds gebeurt er iets: de kluis gaat open, de bewaker pakt zijn portofoon, de camera
 * draait naar je toe of er komt iemand de gang in. Druk binnen de antwoordtijd de knop die erbij hoort (1 tot 4, of tik op
 * de knop): Grijpen, Handen omhoog, Bukken of Deur dicht. De vier knoppen staan altijd op dezelfde plek; wat er gebeurt,
 * zie je in beeld (de plek licht op) en lees je in de balk. Een verkeerde knop telt met de gokcorrectie van de tabel;
 * sneller kiezen geeft het tempodeel van de score.
 *
 * Elke ronde: pauze (de reactie op je vorige keuze blijft staan), dan de gebeurtenis tot begin + antwoordtijd. Een druk in
 * de pauze geeft "Wacht"; niets doen is na de antwoordtijd mis. De gebeurtenissen liggen vooraf vast uit het zaad, nooit
 * twee keer dezelfde na elkaar. staat().goed is de testhaak voor de bots.
 *
 * Vorm (ontwerp 02 §4.1): maak(ctx) → { stap, invoer, staat, open, rest }. Geen DOM, geen canvas.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.heist = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var SPELING = 400;

  // De vier knoppen (vaste volgorde) met de gebeurtenissen die erbij horen; per gebeurtenis een paar zinnen voor de balk,
  // en wat er gebeurt als je goed of fout kiest.
  var ACTIES = Object.freeze([
    Object.freeze({ id: 'kluis', knop: 'Grijpen', bij: 'Kluis open',
      zinnen: Object.freeze(['De kluisdeur zwaait open.', 'Er ligt geld in het vak.', 'Het slot springt los.']),
      goed: 'Je propt de tas vol.', fout: 'Het geld blijft liggen.' }),
    Object.freeze({ id: 'bewaker', knop: 'Handen omhoog', bij: 'Bewaker beweegt',
      zinnen: Object.freeze(['De bewaker pakt zijn portofoon.', 'De bewaker reikt naar zijn riem.', 'De bewaker doet een stap.']),
      goed: 'Hij steekt zijn handen op.', fout: 'Hij roept om hulp.' }),
    Object.freeze({ id: 'camera', knop: 'Bukken', bij: 'Camera draait',
      zinnen: Object.freeze(['De camera draait jouw kant op.', 'Het rode lampje gaat aan.', 'De camera zoomt in.']),
      goed: 'Je blijft uit beeld.', fout: 'Je staat op de band.' }),
    Object.freeze({ id: 'deur', knop: 'Deur dicht', bij: 'Iemand komt eraan',
      zinnen: Object.freeze(['Er komen voetstappen de gang in.', 'De klapdeur gaat open.', 'Iemand roept in de gang.']),
      goed: 'Je gooit de deur dicht.', fout: 'Er staat iemand in de deur.' })
  ]);

  // De knoppen in spel-eenheden (doek 360 × 640): twee rijen van twee onderaan. Een tik binnen een knop of de rand eromheen.
  var VELD = Object.freeze({
    B: 360, H: 640, rand: 4,
    knoppen: Object.freeze([
      Object.freeze({ x: 10, y: 470, b: 166, h: 76 }),
      Object.freeze({ x: 184, y: 470, b: 166, h: 76 }),
      Object.freeze({ x: 10, y: 554, b: 166, h: 76 }),
      Object.freeze({ x: 184, y: 554, b: 166, h: 76 })
    ])
  });
  function knopVan(x, y) {
    if (typeof x !== 'number' || typeof y !== 'number') return null;
    for (var i = 0; i < VELD.knoppen.length; i++) {
      var k = VELD.knoppen[i], r = VELD.rand;
      if (x >= k.x - r && x <= k.x + k.b + r && y >= k.y - r && y <= k.y + k.h + r) return i;
    }
    return null;
  }

  // de gebeurtenissen van één spel, vooraf uit het zaad
  function maakGebeurtenissen(rng, N) {
    var uit = [], vorig = -1;
    for (var r = 0; r < N; r++) {
      var a;
      do { a = Math.floor(rng() * 4) % 4; } while (a === vorig);
      vorig = a;
      var zinnen = ACTIES[a].zinnen;
      uit.push({ goed: a, zin: zinnen[Math.floor(rng() * zinnen.length) % zinnen.length] });
    }
    return uit;
  }

  function maak(ctx) {
    var st = ctx.st;
    var N = st.rondes;
    var pauze = st.pauze * 1000;
    var D = st.antwoord == null ? null : st.antwoord * 1000;
    var lijst = maakGebeurtenissen(ctx.rng, N);

    var ronde = 0, begin = pauze, einde = D == null ? Infinity : begin + D;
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
      einde = D == null ? Infinity : begin + D;
    }
    function uitslag(soort, gekozen, ev) {
      if (soort === 'raak') treffers++; else if (soort === 'fout') fouten++; else tijd++;
      uitslagen[ronde] = { soort: soort, gekozen: gekozen };
      var g = lijst[ronde];
      laatste = { soort: soort, t: ctx.t, id: ev ? ev.id : null, ronde: ronde, gekozen: gekozen, goed: g.goed, zin: g.zin };
      ctx.melding(soort, 0);
      ctx.geluid(soort === 'raak' ? 'raak' : 'mis');
    }

    return {
      gebeurtenissen: lijst,
      open: function (t) { return !klaar && t >= begin; },
      rest: function (t) {
        if (klaar || t < begin || D == null) return null;
        return Math.max(0, Math.min(1, (einde - t) / D));
      },
      invoer: function (ev) {
        if (klaar || ev.actie !== 'kies' || ev.los) return;
        var gekozen = typeof ev.waarde === 'number' ? ev.waarde : knopVan(ev.x, ev.y);
        if (gekozen == null || !(gekozen >= 0 && gekozen < 4)) { ctx.melding('wacht', 0); return; }
        if (ev.t < begin) {
          laatste = { soort: 'wacht', t: ctx.t, id: ev.id, ronde: ronde, gekozen: gekozen, goed: null, zin: null };
          ctx.melding('wacht', 0);
          return;
        }
        if (ev.t > einde) uitslag('tijd', gekozen, ev);
        else uitslag(gekozen === lijst[ronde].goed ? 'raak' : 'fout', gekozen, ev);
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
        var g = lijst[Math.min(ronde, N - 1)];
        return {
          fase: klaar ? 'klaar' : ctx.t < begin ? 'pauze' : 'ronde',
          ronde: ronde, rondes: N, begin: begin, einde: einde, antwoordMs: D, zonderKlok: D == null,
          goed: g.goed, zin: g.zin, treffers: treffers, fouten: fouten, tijd: tijd,
          uitslagen: uitslagen.slice(), laatste: laatste
        };
      }
    };
  }

  function acties(T) {
    var k = T.SPELLEN.heist.invoer.kies;
    return { kies: { codes: k.codes, n: k.n, tik: 'veld' } };
  }

  return Object.freeze({ maak: maak, tabel: 'heist', SPELING: SPELING, ACTIES: ACTIES, VELD: VELD, knopVan: knopVan,
    maakGebeurtenissen: maakGebeurtenissen, acties: acties });
});
