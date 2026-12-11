/*
 * gedeeld/mg/wire.js (pakket M2-MG, groep 1): de logica van Alarm, een keuzespel.
 *
 * Het spel: de meterkast van het alarm staat open. Bovenin zitten vier aansluitingen met een naam (Sirene, Lamp, Camera,
 * Bel); van elk loopt een draad in een eigen kleur kriskras naar een van de vier klemmen onderin. Er licht één naam op:
 * volg zijn draad naar beneden en knip hem door (1 tot 4, tik op de klem of op de knop eronder). Elke ronde liggen de
 * draden en kleuren anders. De draad van de naam die oplicht komt nooit recht onder die naam uit, dus volgen moet.
 * Een verkeerde draad telt met de gokcorrectie van de tabel; sneller knippen geeft het tempodeel van de score.
 *
 * Elke ronde: pauze (de geknipte draad blijft even zichtbaar), dan de vraag tot begin + antwoordtijd. Een druk in de pauze
 * geeft "Wacht"; niets doen is na de antwoordtijd mis. Alles ligt vooraf vast uit het zaad. staat().goed is de testhaak.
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
    wortel.OW.mg.wire = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var SPELING = 400;
  var NAMEN = Object.freeze(['Sirene', 'Lamp', 'Camera', 'Bel']);
  // draadkleuren: naam en tint; ook zonder kleur te onderscheiden door het nummer op klem en knop
  var KLEUREN = Object.freeze([
    Object.freeze({ id: 'rood', naam: 'Rood', c: '#E5484D' }),
    Object.freeze({ id: 'blauw', naam: 'Blauw', c: '#3E8EF0' }),
    Object.freeze({ id: 'geel', naam: 'Geel', c: '#F2C744' }),
    Object.freeze({ id: 'groen', naam: 'Groen', c: '#3FBF73' }),
    Object.freeze({ id: 'wit', naam: 'Wit', c: '#E8E4DA' }),
    Object.freeze({ id: 'oranje', naam: 'Oranje', c: '#F08A3C' })
  ]);

  // Het veld in spel-eenheden (doek 360 × 640): vier kolommen in de kast, vier knoppen eronder. Een tik op een knop (met
  // een rand) of op de klem onderin de kast kiest die draad.
  var VELD = Object.freeze({
    B: 360, H: 640, rand: 4,
    kolommen: Object.freeze([120, 180, 240, 300]),
    boven: 168, onder: 404,
    klem: Object.freeze({ b: 56, y: 372, h: 76 }),
    knoppen: Object.freeze([0, 1, 2, 3].map(function (i) { return Object.freeze({ x: 8 + i * 88, y: 508, b: 80, h: 118 }); }))
  });
  function klemVan(x, y) {
    if (typeof x !== 'number' || typeof y !== 'number') return null;
    var i, r = VELD.rand;
    for (i = 0; i < 4; i++) {
      var k = VELD.knoppen[i];
      if (x >= k.x - r && x <= k.x + k.b + r && y >= k.y - r && y <= k.y + k.h + r) return i;
    }
    for (i = 0; i < 4; i++) {
      var cx = VELD.kolommen[i];
      if (Math.abs(x - cx) <= VELD.klem.b / 2 + 2 && y >= VELD.klem.y && y <= VELD.klem.y + VELD.klem.h) return i;
    }
    return null;
  }

  function schud(rng, lijst) {
    var a = lijst.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var x = a[i]; a[i] = a[j]; a[j] = x; }
    return a;
  }

  // De rondes van één spel, vooraf uit het zaad. perm[i] = de klem onderin waar de draad van naam i uitkomt.
  // Hooguit één draad loopt recht naar beneden, en nooit die van de naam die oplicht.
  function maakRondes(rng, N) {
    var uit = [], vorig = -1;
    for (var r = 0; r < N; r++) {
      var doel;
      do { doel = Math.floor(rng() * 4) % 4; } while (doel === vorig);
      vorig = doel;
      var perm, recht;
      do {
        perm = schud(rng, [0, 1, 2, 3]);
        recht = perm.filter(function (p, i) { return p === i; }).length;
      } while (recht > 1 || perm[doel] === doel);
      var kleuren = schud(rng, [0, 1, 2, 3, 4, 5]).slice(0, 4);     // kleur van de draad van naam i
      uit.push({ doel: doel, perm: perm, kleuren: kleuren, goed: perm[doel] });
    }
    return uit;
  }

  function maak(ctx) {
    var st = ctx.st;
    var N = st.rondes;
    var pauze = st.pauze * 1000;
    var D = st.antwoord == null ? null : st.antwoord * 1000;
    var lijst = maakRondes(ctx.rng, N);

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
      laatste = { soort: soort, t: ctx.t, id: ev ? ev.id : null, ronde: ronde, gekozen: gekozen, goed: lijst[ronde].goed, vraag: lijst[ronde] };
      ctx.melding(soort, 0);
      ctx.geluid(soort === 'raak' ? 'raak' : 'mis');
    }

    return {
      rondes: lijst,
      open: function (t) { return !klaar && t >= begin; },
      rest: function (t) {
        if (klaar || t < begin || D == null) return null;
        return Math.max(0, Math.min(1, (einde - t) / D));
      },
      invoer: function (ev) {
        if (klaar || ev.actie !== 'kies' || ev.los) return;
        var gekozen = typeof ev.waarde === 'number' ? ev.waarde : klemVan(ev.x, ev.y);
        if (gekozen == null || !(gekozen >= 0 && gekozen < 4)) { ctx.melding('wacht', 0); return; }
        if (ev.t < begin) {
          laatste = { soort: 'wacht', t: ctx.t, id: ev.id, ronde: ronde, gekozen: gekozen, goed: null, vraag: null };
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
        var v = lijst[Math.min(ronde, N - 1)];
        return {
          fase: klaar ? 'klaar' : ctx.t < begin ? 'pauze' : 'ronde',
          ronde: ronde, rondes: N, begin: begin, einde: einde, antwoordMs: D, zonderKlok: D == null,
          vraag: v, doel: v.doel, goed: v.goed, treffers: treffers, fouten: fouten, tijd: tijd,
          uitslagen: uitslagen.slice(), laatste: laatste
        };
      }
    };
  }

  function acties(T) {
    var k = T.SPELLEN.wire.invoer.kies;
    return { kies: { codes: k.codes, n: k.n, tik: 'veld' } };
  }

  return Object.freeze({ maak: maak, tabel: 'wire', SPELING: SPELING, NAMEN: NAMEN, KLEUREN: KLEUREN, VELD: VELD,
    klemVan: klemVan, maakRondes: maakRondes, acties: acties });
});
