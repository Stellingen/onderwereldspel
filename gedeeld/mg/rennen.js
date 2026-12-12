/*
 * gedeeld/mg/rennen.js (pakket M2-MG groep 4): de logica van Rennen, vluchten te voet. Een reactiespel.
 *
 * Het spel: je rent van opzij gezien door een straat bij nacht, over drie banen op de stoep (achter, midden, voor). Twee
 * agenten zitten achter je. Per ronde komt er een hindernis aan, van rechts in beeld:
 *   hek      een dranghek over de hele stoep: springen (spatie, ↑, W of de knop Spring)
 *   steiger  een steiger met een balk op hoofdhoogte: bukken en eronderdoor glijden (↓, S of de knop Buk)
 *   blok     een bouwcontainer of busje op jouw baan en een baan ernaast: uitwijken naar de vrije baan (←, →, A, D of de knop
 *            Wijk uit; je gaat altijd naar de vrije baan)
 * De eerste beweging na het teken (de hindernis komt in beeld) telt. Goed en op tijd = raak, binnen st.reactie.precies =
 * precies, een andere beweging = fout (je struikelt), te laat = laat, niets = tijd. Twee verschillende bewegingen achter
 * elkaar in één ronde is paniek: dat telt als fout. Zo loont rammen op alle knoppen nooit. Een beweging vóór het teken doe
 * je wel (je springt in het niets), maar hij telt niet.
 *
 * Alle getallen komen uit de stand van de tabel. Rennen heeft (nog) geen eigen rij: het leent de stand van `route` (zelfde
 * soort: reactie, met de tijd voor kiezen en bewegen in reactie.extra en een coyote van 60 ms). Het rooster ligt vooraf vast
 * uit het zaad: per ronde de wachttijd (st.wacht) en de soort hindernis, de soorten zo eerlijk mogelijk verdeeld (een soort
 * komt hooguit ceil(N/3) keer voor), zodat één knop indrukken nooit genoeg is om te winnen.
 *
 * Het beeld: de hindernis is bij je op teken + de reactietijd van de bron. Wie al bewoog, krijgt zijn oordeel bij de
 * doorkomst (teken + de langste reactietijd: je ziet jezelf erover of ertegenaan gaan); wie nog niets deed, kort daarna (de langste reactietijd + coyote + VERWERK),
 * zodat invoer die iets later binnenkomt nog meetelt. De volgende ronde begint in beide gevallen op hetzelfde moment.
 *
 * Vorm (ontwerp 02 §4.1): maak(ctx) → { stap, invoer, staat, open, voortgang, beweging, reactie }. Geen DOM, geen canvas.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.rennen = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var BANEN = 3;
  var VERWERK = 120;                         // ms na de laatste doorkomst (tik) + coyote voor het oordeel valt
  var SOORTEN = ['hek', 'steiger', 'blok'];
  var NODIG = { hek: 'spring', steiger: 'buk', blok: 'wijk' };
  var KNOP_Y = 548;                          // tik onder deze lijn (spel-eenheden) is een knop: Spring, Buk, Wijk uit
  var BEWEGING_MS = { spring: 560, buk: 620, wijk: 170 };

  // de knop onder een tik op het doek (360 breed): links Spring, midden Buk, rechts Wijk uit
  function knopVan(x, y) {
    if (typeof x !== 'number' || typeof y !== 'number' || y < KNOP_Y) return null;
    return x < 120 ? 'spring' : x < 240 ? 'buk' : 'wijk';
  }

  // eerlijke verdeling: elke soort hooguit ceil(N/3) keer, de volgorde uit het zaad
  function verdeling(N, rng) {
    var lijst = [];
    for (var i = 0; i < N; i++) lijst.push(SOORTEN[i % 3]);
    for (var j = lijst.length - 1; j > 0; j--) {
      var k = Math.floor(rng() * (j + 1)) % (j + 1);
      var x = lijst[j]; lijst[j] = lijst[k]; lijst[k] = x;
    }
    return lijst;
  }

  function maak(ctx) {
    var st = ctx.st;
    var N = st.rondes;
    var pauze = st.pauze * 1000;
    var coyote = st.coyote || 0;
    var Lmax = Math.max(st.reactie.toets, st.reactie.tik);
    var soorten = verdeling(N, ctx.rng);
    var rooster = [];
    for (var i = 0; i < N; i++) {
      rooster.push({
        wacht: Math.round((st.wacht[0] + (st.wacht[1] - st.wacht[0]) * ctx.rng()) * 1000),
        soort: soorten[i],
        kant: ctx.rng() < 0.5 ? -1 : 1,           // blok: aan welke kant de vrije baan ligt (als je in het midden staat)
        zaad: Math.floor(ctx.rng() * 1000)
      });
    }

    var baan = 1, ronde = 0, begin = pauze, teken = begin + rooster[0].wacht, oordeel = teken + Lmax + coyote + VERWERK;
    var vrij = null, bezet = null;               // blok: de vrije baan en de bezette banen (vast op het teken)
    var eerste = null, paniek = false;
    var treffers = 0, precies = 0, fouten = 0, tijd = 0, klaar = false;
    var uitslagen = [];
    var laatste = null;
    var bewegingen = [];                         // voor het beeld: {soort, t, tot, van, naar}
    var gemist = 0;                              // missers tot nu toe (de agenten komen dichterbij)

    function venster(bron) { return bron === 'tik' ? st.reactie.tik : st.reactie.toets; }

    function zetBlok() {
      if (vrij != null || rooster[ronde].soort !== 'blok') return;
      vrij = baan === 1 ? 1 + rooster[ronde].kant : 1;
      bezet = [];
      for (var b = 0; b < BANEN; b++) if (b !== vrij && Math.abs(b - baan) <= 1) bezet.push(b);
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
      vrij = null; bezet = null; eerste = null; paniek = false;
      if (ronde >= N) { eindeSpel(); return; }
      begin = tEind + pauze;
      teken = begin + rooster[ronde].wacht;
      oordeel = teken + Lmax + coyote + VERWERK;
    }

    function beoordeel() {
      var R = rooster[ronde], nodig = NODIG[R.soort], soort, rt = null, L = null;
      if (eerste && !paniek && eerste.soort === nodig) {
        rt = eerste.t - teken;
        L = venster(eerste.bron);
        soort = rt <= L + coyote + 1e-9 ? (rt <= st.reactie.precies + 1e-9 ? 'precies' : 'raak') : 'laat';
      } else soort = eerste ? 'fout' : 'tijd';
      if (soort === 'precies' || soort === 'raak') { treffers++; if (soort === 'precies') precies++; }
      else { gemist++; if (soort === 'fout') fouten++; else if (soort === 'tijd') tijd++; }
      uitslagen.push(soort);
      laatste = { soort: soort, t: ctx.t, ronde: ronde, hindernis: R.soort, nodig: nodig, gedaan: eerste ? eerste.soort : null,
        paniek: paniek, rt: rt, L: L, teken: teken, baan: baan, vrij: vrij, bezet: bezet, zaad: R.zaad,
        bron: eerste ? eerste.bron : null };
      ctx.melding(soort, soort === 'laat' ? rt - L : 0);
      ctx.geluid(soort === 'raak' || soort === 'precies' ? 'raak' : 'mis');
      volgende(oordeel);
    }

    // een beweging: het beeld doet hem altijd; na het teken telt de eerste, een andere erna is paniek
    function beweeg(soort, ev) {
      var tot = ev.t + BEWEGING_MS[soort];
      var van = baan, naar = baan;
      if (soort === 'wijk') {
        if (ev.t >= teken && rooster[ronde].soort === 'blok') { zetBlok(); naar = vrij; }
        else naar = baan === 1 ? 1 + rooster[ronde].kant : 1;     // zonder blok: gewoon een baan opzij
      }
      if (ev.t >= teken && !klaar) {
        if (!eerste) {
          eerste = { soort: soort, t: ev.t, bron: ev.bron };
          // een goede sprong of glijpartij duurt tot de hindernis voorbij is (het beeld), nooit korter dan de beweging zelf
          if (soort === NODIG[rooster[ronde].soort] && soort !== 'wijk') tot = Math.max(tot, teken + venster(ev.bron) + 260);
        } else if (soort !== eerste.soort) paniek = true;
        else return;                                    // dezelfde knop nog eens: je bent al bezig
      }
      baan = naar;
      bewegingen.push({ soort: soort, t: ev.t, tot: tot, van: van, naar: naar, id: ev.id });
      if (bewegingen.length > 6) bewegingen.shift();
    }

    return {
      BANEN: BANEN,
      rooster: rooster,
      baan: function () { return baan; },
      bewegingen: function () { return bewegingen; },
      // de beweging die het beeld nu toont (de laatste die nog loopt), of null
      beweging: function (t) {
        for (var i = bewegingen.length - 1; i >= 0; i--) {
          var b = bewegingen[i];
          if (t >= b.t && t < b.tot) return b;
          if (t >= b.tot) return null;
        }
        return null;
      },
      // hoe ver de hindernis is: 0 op het teken (rechts in beeld), 1 bij jou; null voor het teken
      voortgang: function (t, bron) {
        if (klaar || t < teken) return null;
        return (t - teken) / venster(bron);
      },
      reactie: function (bron) { return { tot: venster(bron), precies: st.reactie.precies, coyote: coyote }; },
      open: function () { return !klaar; },
      invoer: function (ev) {
        if (klaar || ev.los) return;
        var soort = ev.actie === 'knop' ? knopVan(ev.x, ev.y) : ev.actie;
        if (soort !== 'spring' && soort !== 'buk' && soort !== 'wijk') { ctx.melding('wacht', 0); return; }
        beweeg(soort, ev);
      },
      stap: function () {
        if (klaar) return;
        if (ctx.t >= teken) zetBlok();
        // wie al bewoog, krijgt zijn oordeel zodra de hindernis bij hem is (je ziet hem erover, eronder of ertegenaan gaan):
        // op teken + de langste reactietijd, voor elke bron hetzelfde moment, zodat het naspelen op de server (dat met de
        // ruimste bron rekent) precies dezelfde invoer meetelt. Het rooster blijft gelijk (de volgende ronde begint na
        // `oordeel`); alleen de uitslag komt niet later dan nodig.
        if (ctx.t >= oordeel || (eerste && ctx.t >= teken + Lmax)) beoordeel();
      },
      staat: function () {
        var t = ctx.t, R = rooster[Math.min(ronde, N - 1)];
        return {
          fase: klaar ? 'klaar' : t < begin ? 'pauze' : t < teken ? 'wacht' : 'zicht',
          ronde: ronde, rondes: N, begin: begin, teken: teken, oordeel: oordeel, baan: baan, vrij: vrij, bezet: bezet,
          hindernis: R.soort, nodig: NODIG[R.soort], kant: R.kant, zaad: R.zaad, eerste: eerste, paniek: paniek, gemist: gemist,
          venster: { toets: st.reactie.toets, tik: st.reactie.tik, precies: st.reactie.precies, coyote: coyote },
          treffers: treffers, precies: precies, fouten: fouten, tijd: tijd, uitslagen: uitslagen, laatste: laatste
        };
      }
    };
  }

  // de invoer voor het raamwerk: toetsen op e.code, een tik op het doek kiest de knop onder je vinger
  var ACTIES = {
    spring: { codes: ['Space', 'ArrowUp', 'KeyW'] },
    buk: { codes: ['ArrowDown', 'KeyS'] },
    wijk: { codes: ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'] },
    knop: { tik: 'veld' }
  };

  return Object.freeze({ maak: maak, tabel: 'route', BANEN: BANEN, VERWERK: VERWERK, SOORTEN: SOORTEN, NODIG: NODIG,
    KNOP_Y: KNOP_Y, BEWEGING_MS: BEWEGING_MS, knopVan: knopVan, verdeling: verdeling, ACTIES: ACTIES });
});
