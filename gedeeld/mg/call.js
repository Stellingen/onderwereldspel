/*
 * gedeeld/mg/call.js (pakket M1-15): de logica van het klus-minigame Bellen (tabel-id `call`).
 *
 * Het spel: een telefoongesprek. De ander zegt iets; jij kiest binnen de antwoordtijd wat je terugzegt, uit drie
 * antwoorden (1, 2 of 3, of tik op het antwoord). Eén antwoord klinkt rustig en geloofwaardig, de andere twee zijn
 * opdringerig, vreemd of in tegenspraak met wat je eerder zei. Goed: de ander ontspant. Fout: de ander wordt argwanend.
 * Niets gekozen voor de tijd op is: de ander hoort een stilte (mis, geen fout). Een keuze in de pauze tussen twee beurten
 * telt niet en krijgt de melding `wacht`.
 *
 * Alles komt uit de stand van de tabel (ctx.st): rondes, pauze, antwoord (s), opties en de score (treffers, fouten met de
 * gokcorrectie, snelheid uit de speelduur). Het gesprek komt uit GESPREKKEN: `opties.thema` of anders één uit het zaad;
 * de beurten lopen op volgorde, de volgorde van de antwoorden komt uit het zaad.
 *
 * Vorm (ontwerp 02 §4.1): maak(ctx, opties) → { stap(dt), invoer(ev), staat(), open(t) }. Geen DOM en geen canvas.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.call = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var SPELING = 400;

  // Het veld in spel-eenheden: de drie antwoordknoppen onderaan. Een tik op een knop (met een randje erbij) kiest dat
  // antwoord; het tekenen gebruikt dezelfde maten.
  var VELD = Object.freeze({
    B: 360, H: 720, rand: 6,
    knoppen: Object.freeze([
      Object.freeze({ x: 14, y: 452, b: 332, h: 78 }),
      Object.freeze({ x: 14, y: 540, b: 332, h: 78 }),
      Object.freeze({ x: 14, y: 628, b: 332, h: 78 })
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

  // Gesprekken: wie belt, reacties bij goed en fout, en per beurt [wat de ander zegt, goed antwoord, [twee slechte]].
  // Het gaat om toon en samenhang: rustig, vriendelijk en consequent tegenover opdringerig, raar of tegenstrijdig.
  var GESPREKKEN = Object.freeze({
    koper: {
      wie: 'Koper', goed: ['Dat klinkt eerlijk', 'Klinkt als een goede koop'], fout: ['Er valt een stilte', 'Dat klinkt vreemd'],
      beurten: [
        ['Ik bel over de scooter. Is hij er nog?', 'Ja, hij staat hier. Wil je komen kijken?', ['Welke scooter?', 'Misschien. Hoeveel heb je?']],
        ['Waarom is hij zo goedkoop?', 'Ik ga verhuizen en wil er snel vanaf.', ['Vraag niet zoveel.', 'Goedkoop? Hij is juist duur.']],
        ['Heb je de papieren erbij?', 'Ja, en de reservesleutel ook.', ['Papieren zijn voor watjes.', 'Die komen later wel.']],
        ['Kan ik er eerst een rondje op rijden?', 'Tuurlijk, als je even je rijbewijs laat zien.', ['Eerst betalen, dan rijden.', 'Rijden? Hij rijdt niet.']],
        ['Morgen om acht uur goed?', 'Prima, ik zet hem voor de deur.', ['Nu meteen of nooit.', 'Acht uur is te vroeg, doe drie uur in de nacht.']]
      ]
    },
    klant: {
      wie: 'Klant', goed: ['De toon wordt rustiger', 'Dat helpt'], fout: ['De toon wordt bozer', 'Nu komt er een klacht'],
      beurten: [
        ['Waar blijft mijn bestelling? Al drie weken.', 'Wat vervelend. Ik zoek het meteen voor je uit.', ['Weet ik veel.', 'Geduld is een schone zaak.']],
        ['De bezorger kent mijn adres niet.', 'Dat klopt, er was een storing. Hij staat nu goed.', ['Welk adres?', 'Dan woon je verkeerd.']],
        ['Ik wil mijn geld terug.', 'Dat mag. Je krijgt het binnen veertien dagen.', ['Geld terug? Nee hoor.', 'Dat kan nooit.']],
        ['Jullie zijn gewoon niet te vertrouwen.', 'Ik snap dat je boos bent. Je krijgt korting op de volgende.', ['En jij bent een zeur.', 'Bewijs het maar.']],
        ['Ik bel morgen nog een keer.', 'Goed. Vraag dan naar mij, dan weet ik ervan.', ['Liever niet.', 'Morgen zijn we weg.']]
      ]
    },
    afspraak: {
      wie: 'Contact', goed: ['Dat klinkt vertrouwd', 'Akkoord, zegt de stem'], fout: ['Dat klinkt niet goed', 'Bijna opgehangen'],
      beurten: [
        ['Wie is dit? Ik ken dit nummer niet.', 'Je neef gaf me je nummer. Hij zei dat je me kon helpen.', ['Dat zeg ik niet.', 'Raad eens.']],
        ['Waar wil je afspreken?', 'Bij het café op de hoek, daar is het rustig.', ['Bij jou thuis.', 'Op het politiebureau.']],
        ['Hoe herken ik je?', 'Ik draag een groene jas en zit bij het raam.', ['Je herkent me wel.', 'Ik kom vermomd.']],
        ['Kom je alleen?', 'Ja, alleen. Net als jij.', ['Met een paar vrienden.', 'Weet ik nog niet.']],
        ['Morgen om twaalf uur dan?', 'Twaalf uur. Ik ben er op tijd.', ['Misschien, misschien niet.', 'Doe maar volgende maand.']]
      ]
    },
    bank: {
      wie: 'Bank', goed: ['Dat klinkt normaal', 'Het wordt rustig genoteerd'], fout: ['Er wordt iets genoteerd', 'Dat wekt argwaan'],
      beurten: [
        ['Spreek ik met de rekeninghouder?', 'Ja, dat ben ik. Waar gaat het over?', ['Nee, nooit van gehoord.', 'Welke rekening?']],
        ['Er kwam gisteren €\u00a02.400 binnen. Van wie?', 'Van een vriend, voor mijn oude scooter.', ['Geen idee, zomaar.', 'Dat gaat je niks aan.']],
        ['Het is meteen contant opgenomen. Door jou?', 'Ja, ik heb er een nieuwe mee betaald.', ['Nee, door een kennis van me.', 'Dat weet ik niet meer.']],
        ['Heeft iemand anders je pas?', 'Nee, die zit gewoon in mijn portemonnee.', ['Even een vriend, heel kort.', 'Mag dat niet dan?']],
        ['Dan sluit ik het af. Nog vragen?', 'Nee, dank je. Fijn dat je even belde.', ['Ja, waarom bellen jullie mij?', 'Sluit maar niks af.']]
      ]
    }
  });
  var THEMAS = Object.freeze(Object.keys(GESPREKKEN));

  function maak(ctx, opties) {
    var st = ctx.st;
    var N = st.rondes;
    var pauze = st.pauze * 1000;
    var D = st.antwoord == null ? null : st.antwoord * 1000;
    var o = opties || {};
    var thema = GESPREKKEN[o.thema] ? o.thema : THEMAS[Math.floor(ctx.rng() * THEMAS.length)];
    var G = GESPREKKEN[thema];
    var beurten = [];
    for (var i = 0; i < N; i++) {
      var b = G.beurten[i % G.beurten.length];
      var goed = Math.floor(ctx.rng() * 3);
      var antwoorden = b[2].slice();
      if (ctx.rng() < 0.5) antwoorden.reverse();
      antwoorden.splice(goed, 0, b[1]);
      beurten.push({ vraag: b[0], antwoorden: antwoorden, goed: goed, reactie: Math.floor(ctx.rng() * 2) });
    }

    var ronde = 0, begin = pauze, einde = D == null ? Infinity : begin + D;
    var treffers = 0, fouten = 0, tijd = 0, klaar = false, stemming = 0;
    var uitslagen = [];
    var laatste = null;

    function eindeSpel() {
      klaar = true;
      ctx.einde({
        treffers: treffers, missers: N - treffers, fouten: fouten, precies: 0,
        reden: treffers === 0 && tijd === N ? 'tijd' : treffers * 2 < N ? 'fouten' : 'klaar'
      });
    }
    function volgende(tEind) {
      ronde++;
      if (ronde >= N) { eindeSpel(); return; }
      begin = tEind + pauze;
      einde = D == null ? Infinity : begin + D;
    }
    function uitslag(soort, gekozen, ev) {
      var B = beurten[ronde];
      var goed = soort === 'raak';
      if (goed) { treffers++; stemming = Math.min(2, stemming + 1); }
      else { stemming = Math.max(-2, stemming - 1); if (soort === 'fout') fouten++; else tijd++; }
      var r = goed ? G.goed[B.reactie] : G.fout[B.reactie];
      uitslagen[ronde] = { soort: soort, gekozen: gekozen };
      laatste = { soort: soort, t: ctx.t, fout: 0, id: ev ? ev.id : null, ronde: ronde, gekozen: gekozen, goed: B.goed, reactie: r };
      ctx.melding(soort, 0);
      ctx.geluid(goed ? 'raak' : 'mis');
    }

    return {
      open: function (t) { return !klaar && t >= begin; },
      invoer: function (ev) {
        if (klaar || ev.actie !== 'kies' || ev.los) return;
        var gekozen = typeof ev.waarde === 'number' ? ev.waarde : knopVan(ev.x, ev.y);
        if (gekozen == null || gekozen < 0 || gekozen > 2) { ctx.melding('wacht', 0); return; }
        if (ev.t < begin) {
          laatste = { soort: 'wacht', t: ctx.t, fout: 0, id: ev.id, ronde: ronde, gekozen: gekozen, goed: null, reactie: null };
          ctx.melding('wacht', 0);
          return;
        }
        if (ev.t > einde) uitslag('tijd', gekozen, ev);
        else uitslag(gekozen === beurten[ronde].goed ? 'raak' : 'fout', gekozen, ev);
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
        var B = beurten[Math.min(ronde, N - 1)];
        return {
          fase: klaar ? 'klaar' : ctx.t < begin ? 'pauze' : 'ronde',
          ronde: ronde, rondes: N, begin: begin, einde: einde, antwoordMs: D, zonderKlok: D == null,
          thema: thema, wie: G.wie, vraag: B.vraag, antwoorden: B.antwoorden, goed: B.goed,
          treffers: treffers, fouten: fouten, tijd: tijd, stemming: stemming,
          uitslagen: uitslagen.slice(), laatste: laatste
        };
      },
      // alle teksten van dit gesprek (het tekenen zet ze vóór het spelen klaar)
      gesprek: function () { return { thema: thema, wie: G.wie, goed: G.goed.slice(), fout: G.fout.slice(), beurten: beurten.map(function (b) { return { vraag: b.vraag, antwoorden: b.antwoorden.slice(), goed: b.goed }; }) }; }
    };
  }

  function acties(T) {
    var k = T.SPELLEN.call.invoer.kies;
    return { kies: { codes: k.codes, n: k.n, tik: 'veld' } };
  }

  return Object.freeze({ maak: maak, tabel: 'call', SPELING: SPELING, VELD: VELD, knopVan: knopVan, GESPREKKEN: GESPREKKEN, THEMAS: THEMAS, acties: acties });
});
