/*
 * gedeeld/mg/sort.js (pakket M2-MG): de logica van Keuren, een keuzespel met twee antwoorden.
 *
 * Het spel: in de drukkerij komen biljetten van € 50 over de tafel. Kijk of het biljet goed is, of dat er een fout in zit
 * (een inktvlek, scheef gedrukt, de kleur mist, geen hologram). Afkeuren met 1 of pijl links (of tik op de linkerhelft),
 * goed met 2 of pijl rechts (of tik op de rechterhelft). Variant `lading` (truckparking): achter het zeil staat lading; neem
 * de waardevolle mee en laat de rommel staan.
 *
 * Elke ronde: pauze (het vorige biljet schuift weg, de uitslag blijft staan), dan het nieuwe biljet tot begin + antwoordtijd.
 * Een fout antwoord telt met de gokcorrectie van de tabel (bij twee antwoorden kost fout evenveel als goed oplevert, zodat
 * gokken niets oplevert); sneller antwoorden geeft het tempodeel van de score. De biljetten liggen vooraf vast uit het zaad,
 * nooit drie keer achter elkaar hetzelfde antwoord. staat().vraag.goed is de testhaak voor de bots.
 *
 * Vorm (ontwerp 02 §4.1): maak(ctx, opties) → { stap, invoer, staat, open, rest }. Geen DOM, geen canvas.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.sort = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var SPELING = 400;
  var MIDDEN_X = 180;                 // een tik links van het midden van het doek is 0 (weg), rechts 1 (goed)

  // de fouten die een vals biljet kan hebben (het beeld tekent ze)
  var FOUTEN = [
    { id: 'vlek', woord: 'Inktvlek' },
    { id: 'scheef', woord: 'Scheef gedrukt' },
    { id: 'kleur', woord: 'Kleur mist' },
    { id: 'hologram', woord: 'Geen hologram' }
  ];
  var SETS = {
    biljet: { nee: 'Afkeuren', ja: 'Goed', raakJa: 'Goed biljet', raakNee: 'Eruit', foutJa: 'Dat biljet was vals', foutNee: 'Dat biljet was goed' },
    lading: {
      nee: 'Laten staan', ja: 'Meenemen', raakJa: 'In de bus', raakNee: 'Laten staan', foutJa: 'Rommel meegenomen', foutNee: 'Waardevol laten staan',
      waarde: ['Telefoons', 'Laptops', 'Parfum', 'Sneakers', 'Horloges'],
      rommel: ['Luiers', 'Hondenvoer', 'Wc-papier', 'Tuinaarde', 'Kattenbakkorrels']
    }
  };

  function maakVragen(rng, N, set) {
    var uit = [], rij = [];
    for (var r = 0; r < N; r++) {
      var goed = rng() < 0.5;
      if (rij.length >= 2 && rij[rij.length - 1] === goed && rij[rij.length - 2] === goed) goed = !goed;
      rij.push(goed);
      var v = { goed: goed ? 1 : 0, echt: goed, kant: (rng() - 0.5) * 6 };
      if (set === 'lading') {
        var lijst = goed ? SETS.lading.waarde : SETS.lading.rommel;
        v.ding = lijst[Math.floor(rng() * lijst.length) % lijst.length];
      } else {
        v.fout = goed ? null : FOUTEN[Math.floor(rng() * FOUTEN.length) % FOUTEN.length].id;
        v.nummer = 'NL' + String(10000000 + Math.floor(rng() * 89999999));
      }
      uit.push(v);
    }
    return uit;
  }

  function maak(ctx, opties) {
    var st = ctx.st;
    var N = st.rondes;
    var set = opties && opties.set === 'lading' ? 'lading' : 'biljet';
    var pauze = st.pauze * 1000;
    var antwoord = st.antwoord == null ? null : st.antwoord * 1000;
    var vragen = maakVragen(ctx.rng, N, set);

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

    function teLaat(ev) {
      var v = vragen[ronde];
      tijd++;
      uitslagen.push('tijd');
      laatste = { soort: 'tijd', t: ctx.t, id: ev ? ev.id : null, ronde: ronde, gekozen: null, goed: v.goed, vraag: v };
      ctx.melding('tijd', 0);
      ctx.geluid('mis');
      volgende(deadline);
    }

    return {
      set: set,
      tekst: SETS[set],
      vragen: vragen,
      open: function (t) { return !klaar && t >= begin; },
      rest: function (t) {
        if (klaar || t < begin || antwoord == null) return null;
        return Math.max(0, Math.min(1, (deadline - t) / antwoord));
      },
      invoer: function (ev) {
        if (klaar || ev.actie !== 'kies' || ev.los) return;
        var w = typeof ev.waarde === 'number' ? ev.waarde : typeof ev.x === 'number' ? (ev.x < MIDDEN_X ? 0 : 1) : null;
        if (!(w === 0 || w === 1)) { ctx.melding('wacht', 0); return; }
        if (ev.t < begin) {
          laatste = { soort: 'wacht', t: ctx.t, id: ev.id, ronde: ronde, gekozen: w };
          ctx.melding('wacht', 0);
          return;
        }
        if (ev.t > deadline) { teLaat(ev); return; }
        var v = vragen[ronde];
        var goed = w === v.goed;
        if (goed) treffers++; else fouten++;
        uitslagen.push(goed ? 'raak' : 'fout');
        laatste = { soort: goed ? 'raak' : 'fout', t: ctx.t, id: ev.id, ronde: ronde, gekozen: w, goed: v.goed, vraag: v, na: ev.t - begin };
        ctx.melding(goed ? 'raak' : 'fout', 0);
        ctx.geluid(goed ? 'raak' : 'mis');
        volgende(Math.max(begin, ev.t));
      },
      stap: function () {
        if (klaar) return;
        if (ctx.t > deadline + SPELING) teLaat(null);
      },
      staat: function () {
        return {
          fase: klaar ? 'klaar' : ctx.t < begin ? 'pauze' : 'ronde',
          ronde: ronde, rondes: N, begin: begin, deadline: deadline, zonderKlok: antwoord == null, set: set,
          vraag: vragen[Math.min(ronde, N - 1)], treffers: treffers, fouten: fouten, tijd: tijd,
          laatste: laatste, uitslagen: uitslagen
        };
      }
    };
  }

  // de invoer voor het raamwerk: cijfers 1 en 2 en de pijlen uit de tabel; een tik op het veld (links of rechts van het midden)
  function acties(T) {
    var k = T.SPELLEN.sort.invoer.kies;
    return { kies: { codes: k.codes, n: k.n, extra: k.extra, tik: 'veld' } };
  }

  return Object.freeze({ maak: maak, tabel: 'sort', SPELING: SPELING, MIDDEN_X: MIDDEN_X, FOUTEN: FOUTEN, SETS: SETS,
    maakVragen: maakVragen, acties: acties });
});
