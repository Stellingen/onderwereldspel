/*
 * gedeeld/mg/peek.js (pakket M2-MG): de logica van Meekijken, een keuzespel met tien antwoorden.
 *
 * Het spel: eerst kijk je mee hoe iemand de code van het alarmpaneel intoetst; elk cijfer licht kort op op het toetsenblok.
 * Daarna toets jij dezelfde code in, cijfer voor cijfer (cijfertoetsen, numpad, of tik op het toetsenblok). Elk cijfer is
 * een ronde met zijn eigen antwoordtijd. Een fout cijfer telt met de gokcorrectie van de tabel; sneller is meer score.
 *
 * Tijdlijn: kijken van 0 tot st.toon (elk cijfer een vak van st.toon / rondes; het licht brandt in het eerste deel van het
 * vak), dan per cijfer: pauze, dan de vraag tot begin + antwoordtijd. Een druk tijdens het kijken of in de pauze geeft
 * "Wacht". De code ligt vooraf vast uit het zaad; nooit twee keer achter elkaar hetzelfde cijfer.
 * staat().vraag.goed (de waarde van de goede toets) en .cijfer zijn de testhaak voor de bots.
 *
 * Waarden: het raamwerk geeft voor de cijfertoetsen 1 tot en met 9 de waarde 0 tot en met 8 en voor 0 de waarde 9
 * (MG.cijfers(10)). Een tik geeft x en y; het cijfer volgt uit VELD (spel-eenheden van het doek, zelfde maten als het beeld).
 *
 * Vorm (ontwerp 02 §4.1): maak(ctx) → { stap, invoer, staat, open, rest, licht }. Geen DOM, geen canvas.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.peek = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var SPELING = 400;
  var LICHT = 0.62;                   // deel van het vak waarin het cijfer oplicht
  // Het toetsenblok in spel-eenheden: 3 kolommen en 4 rijen (1 2 3 / 4 5 6 / 7 8 9 / 0). De raakzone van een toets is zijn
  // hele cel tot het midden van de voeg; de onderste rij is over de volle breedte de 0.
  var VELD = Object.freeze({
    x: 22, y: 384, b: 316, h: 244, kolom: 3, rij: 4, voeg: 10,
    toetsen: Object.freeze(['1', '2', '3', '4', '5', '6', '7', '8', '9', null, '0', null])
  });
  function toetsRect(i) {
    var kb = (VELD.b - (VELD.kolom - 1) * VELD.voeg) / VELD.kolom, kh = (VELD.h - (VELD.rij - 1) * VELD.voeg) / VELD.rij;
    var c = i % VELD.kolom, r = Math.floor(i / VELD.kolom);
    return { x: VELD.x + c * (kb + VELD.voeg), y: VELD.y + r * (kh + VELD.voeg), b: kb, h: kh };
  }
  // cijfer ('0' tot '9') onder een tik; null boven het blok
  function cijferVan(x, y) {
    if (typeof x !== 'number' || typeof y !== 'number') return null;
    if (y < VELD.y - VELD.voeg) return null;
    var kh = (VELD.h - (VELD.rij - 1) * VELD.voeg) / VELD.rij;
    var r = Math.max(0, Math.min(VELD.rij - 1, Math.floor((y - VELD.y + VELD.voeg / 2) / (kh + VELD.voeg))));
    if (r === VELD.rij - 1) return '0';
    var kb = (VELD.b - (VELD.kolom - 1) * VELD.voeg) / VELD.kolom;
    var c = Math.max(0, Math.min(VELD.kolom - 1, Math.floor((x - VELD.x + VELD.voeg / 2) / (kb + VELD.voeg))));
    return VELD.toetsen[r * VELD.kolom + c];
  }
  // waarde van het raamwerk (0..9) ↔ cijfer
  function cijferUitWaarde(w) { return String((w + 1) % 10); }
  function waardeVan(cijfer) { var d = +cijfer; return d === 0 ? 9 : d - 1; }

  function maak(ctx) {
    var st = ctx.st;
    var N = st.rondes;
    var pauze = st.pauze * 1000;
    var antwoord = st.antwoord == null ? null : st.antwoord * 1000;
    var toon = st.toon * 1000, vak = toon / N;
    var code = [];
    while (code.length < N) {
      var d = String(Math.floor(ctx.rng() * 10) % 10);
      if (code[code.length - 1] !== d) code.push(d);
    }

    var ronde = 0, begin = toon + pauze, deadline = antwoord == null ? Infinity : begin + antwoord;
    var treffers = 0, fouten = 0, tijd = 0, klaar = false;
    var uitslagen = [], ingetoetst = [];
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
      tijd++;
      uitslagen.push('tijd');
      ingetoetst.push(null);
      laatste = { soort: 'tijd', t: ctx.t, id: ev ? ev.id : null, ronde: ronde, gekozen: null, cijfer: code[ronde] };
      ctx.melding('tijd', 0);
      ctx.geluid('mis');
      volgende(deadline);
    }

    // welk cijfer (plek in de code) op tijd t oplicht tijdens het kijken; anders -1
    function licht(t) {
      if (t < 0 || t >= toon) return -1;
      var i = Math.floor(t / vak);
      return t - i * vak < vak * LICHT ? i : -1;
    }

    return {
      code: code,
      licht: licht,
      toon: toon,
      open: function (t) { return !klaar && t >= begin; },
      rest: function (t) {
        if (klaar || t < begin || antwoord == null) return null;
        return Math.max(0, Math.min(1, (deadline - t) / antwoord));
      },
      invoer: function (ev) {
        if (klaar || ev.actie !== 'kies' || ev.los) return;
        var c = typeof ev.waarde === 'number' ? cijferUitWaarde(ev.waarde) : cijferVan(ev.x, ev.y);
        if (c == null) { ctx.melding('wacht', 0); return; }
        if (ev.t < begin) {
          laatste = { soort: 'wacht', t: ctx.t, id: ev.id, ronde: ronde, gekozen: c, cijfer: null };
          ctx.melding('wacht', 0);
          return;
        }
        if (ev.t > deadline) { teLaat(ev); return; }
        var goed = c === code[ronde];
        if (goed) treffers++; else fouten++;
        uitslagen.push(goed ? 'raak' : 'fout');
        ingetoetst.push(c);
        laatste = { soort: goed ? 'raak' : 'fout', t: ctx.t, id: ev.id, ronde: ronde, gekozen: c, cijfer: code[ronde], na: ev.t - begin };
        ctx.melding(goed ? 'raak' : 'fout', 0);
        ctx.geluid(goed ? 'raak' : 'mis');
        volgende(Math.max(begin, ev.t));
      },
      stap: function () {
        if (klaar) return;
        if (ctx.t > deadline + SPELING) teLaat(null);
      },
      staat: function () {
        var t = ctx.t, i = Math.min(ronde, N - 1);
        return {
          fase: klaar ? 'klaar' : t < toon ? 'kijk' : t < begin ? 'pauze' : 'ronde',
          ronde: ronde, rondes: N, begin: begin, deadline: deadline, toon: toon, zonderKlok: antwoord == null,
          vraag: { goed: waardeVan(code[i]), cijfer: code[i] }, licht: licht(t),
          gezien: t < 0 ? 0 : t >= toon ? N : Math.min(N, Math.floor(t / vak) + 1),
          ingetoetst: ingetoetst.slice(), treffers: treffers, fouten: fouten, tijd: tijd,
          laatste: laatste, uitslagen: uitslagen
        };
      }
    };
  }

  // de invoer voor het raamwerk: de cijfers uit de tabel, en een tik op het veld (het cijfer volgt uit x en y)
  function acties(T) {
    var k = T.SPELLEN.peek.invoer.kies;
    return { kies: { codes: k.codes, n: k.n, tik: 'veld' } };
  }

  return Object.freeze({ maak: maak, tabel: 'peek', SPELING: SPELING, LICHT: LICHT, VELD: VELD, toetsRect: toetsRect,
    cijferVan: cijferVan, waardeVan: waardeVan, cijferUitWaarde: cijferUitWaarde, acties: acties });
});
