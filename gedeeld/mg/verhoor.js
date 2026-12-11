/*
 * gedeeld/mg/verhoor.js (pakket M2-MG groep 5): de logica van het Verhoor, een keuzespel (stand van `call` in de tabel: drie
 * vragen op elke rang, zodat een verhoor ook op rang 19 binnen 18 s blijft).
 *
 * Het spel: je zit in de verhoorkamer onder de lamp. Op tafel ligt je verhaal voor gisteravond (waar je was, met wie, tot
 * hoe laat, hoe je ging en wat je deed). De rechercheur stelt per ronde één vraag over een van die dingen. Kies binnen de
 * antwoordtijd het antwoord dat klopt met je verhaal (1, 2, 3 of tik op een antwoord). De andere twee zijn een antwoord dat
 * je verhaal tegenspreekt en een zenuwachtige uitval. Kalm blijven en bij je verhaal blijven is goed; je hartslag laat zien
 * hoe je erbij zit. Een fout telt met de gokcorrectie van de tabel; sneller antwoorden geeft het tempodeel van de score.
 *
 * Elke ronde: pauze (de reactie op je vorige antwoord blijft staan), dan de vraag tot begin + antwoordtijd (st.antwoord, null
 * bij Ruime timing zonder klok: dan telt snelheid niet). Een keuze in de pauze geeft "Wacht". Alles ligt vooraf vast uit het
 * zaad. staat().vraag.goed is de testhaak voor de bots; het beeld gebruikt hem pas na het antwoord.
 *
 * Vorm (ontwerp 02 §4.1): maak(ctx) → { stap, invoer, staat, open, rest }. Geen DOM, geen canvas (OW.mg.verhoor).
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.verhoor = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var SPELING = 400;
  var OPTIES = 3;
  // Het speelveld (spel-eenheden van het doek 360 × 640): drie antwoorden onder elkaar. Een tik telt voor het vak waar hij
  // valt, met een ruime rand; het beeld tekent dezelfde maten.
  var VELD = Object.freeze({
    B: 360, H: 640, rand: 5,
    knoppen: Object.freeze([0, 1, 2].map(function (i) { return Object.freeze({ x: 14, y: 456 + i * 58, b: 332, h: 52 }); }))
  });
  function knopVan(x, y) {
    if (typeof x !== 'number' || typeof y !== 'number') return null;
    for (var i = 0; i < VELD.knoppen.length; i++) {
      var k = VELD.knoppen[i], r = VELD.rand;
      if (x >= k.x - r && x <= k.x + k.b + r && y >= k.y - r && y <= k.y + k.h + r) return i;
    }
    return null;
  }

  // Je verhaal: per onderdeel de mogelijke waarden, hoe het op het kaartje staat, de vragen van de rechercheur en hoe jij
  // antwoordt. Een fout antwoord is een andere waarde uit hetzelfde onderdeel (je spreekt jezelf tegen).
  var DELEN = [
    { id: 'waar', kop: 'Waar', waarden: ['thuis', 'bij mijn moeder', 'in de sportschool', 'bij een vriend', 'op mijn werk'],
      vragen: ['Waar was je gisteravond om tien uur?', 'Je was dus de hele avond op straat?', 'Waar zat je toen het gebeurde?'],
      antwoord: function (x) { return 'Ik was ' + x + '.'; } },
    { id: 'wie', kop: 'Met', waarden: ['Sanne', 'Mo', 'Kees', 'Lotte', 'Daan'],
      vragen: ['Wie kan dat bevestigen?', 'Was je alleen?', 'Wie was er bij je?'],
      antwoord: function (x) { return x + ' was erbij.'; } },
    { id: 'tijd', kop: 'Tot', waarden: ['22:00', '22:30', '23:00', '23:30', '23:45'],
      vragen: ['Hoe laat ging je slapen?', 'Tot hoe laat was je daar?', 'Hoe laat lag je in bed?'],
      antwoord: function (x) { return 'Rond ' + x + '.'; } },
    { id: 'vervoer', kop: 'Vervoer', waarden: ['op de fiets', 'met de tram', 'lopend', 'met de bus', 'met de taxi'],
      vragen: ['Hoe ben je daar gekomen?', 'Je reed toch in een grijze bestelbus?', 'Hoe ging je naar huis?'],
      antwoord: function (x) { return x.charAt(0).toUpperCase() + x.slice(1) + '.'; } },
    { id: 'wat', kop: 'Gedaan', waarden: ['film gekeken', 'gekookt', 'gegamed', 'gekaart', 'voetbal gekeken'],
      vragen: ['Wat deed je die avond?', 'Wat heb je daar precies gedaan?', 'Waarmee was je bezig?'],
      antwoord: function (x) { return 'We hebben ' + x + '.'; } }
  ];
  // zenuwachtige uitvallen: nooit goed, wel verleidelijk als je geen antwoord weet
  var UITVAL = ['Dat gaat je niks aan.', 'Eh, dat weet ik niet meer.', 'Waarom vraag je dat steeds?', 'Ik zeg helemaal niks.',
    'Wat maakt dat nou uit?'];
  // gezichten die het beeld vooraf maakt: rustig tijdens de vraag, boos als je je verhaal goed houdt, blij als je je verspreekt
  var GEZICHTEN = ['rustig', 'boos', 'blij'];
  var HART = { begin: 72, fout: 18, goed: -5, min: 64, max: 150 };

  function schud(r, lijst) {
    var a = lijst.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; }
    return a;
  }
  function kiesUit(r, lijst) { return lijst[Math.floor(r() * lijst.length) % lijst.length]; }

  // het verhaal en de vragen van één spel, vooraf uit het zaad; nooit twee keer hetzelfde onderdeel
  function maakVerhoor(r, N) {
    var verhaal = {};
    DELEN.forEach(function (D) { verhaal[D.id] = kiesUit(r, D.waarden); });
    var volgorde = schud(r, DELEN.map(function (D, i) { return i; }));
    while (volgorde.length < N) volgorde = volgorde.concat(schud(r, DELEN.map(function (D, i) { return i; })));
    var uitvallen = schud(r, UITVAL);
    var vragen = [];
    for (var k = 0; k < N; k++) {
      var D = DELEN[volgorde[k]];
      var goedWaarde = verhaal[D.id];
      var fout = kiesUit(r, D.waarden.filter(function (x) { return x !== goedWaarde; }));
      var lijst = schud(r, [
        { soort: 'goed', tekst: D.antwoord(goedWaarde) },
        { soort: 'tegen', tekst: D.antwoord(fout) },
        { soort: 'uitval', tekst: uitvallen[k % uitvallen.length] }
      ]);
      var goed = 0;
      for (var j = 0; j < lijst.length; j++) if (lijst[j].soort === 'goed') goed = j;
      vragen.push({ deel: D.id, kop: D.kop, vraag: kiesUit(r, D.vragen), opties: lijst, goed: goed });
    }
    return { verhaal: verhaal, vragen: vragen };
  }

  function maak(ctx) {
    var st = ctx.st;
    var N = st.rondes;
    var pauze = st.pauze * 1000;
    var antwoord = st.antwoord == null ? null : st.antwoord * 1000;
    var V = maakVerhoor(ctx.rng, N);
    var vragen = V.vragen;

    var ronde = 0, begin = pauze, deadline = antwoord == null ? Infinity : begin + antwoord;
    var treffers = 0, fouten = 0, tijd = 0, klaar = false, hart = HART.begin;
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
    function uitslag(soort, gekozen, ev, t) {
      var v = vragen[ronde];
      if (soort === 'raak') { treffers++; hart += HART.goed; }
      else { if (soort === 'fout') fouten++; else tijd++; hart += HART.fout; }
      hart = Math.max(HART.min, Math.min(HART.max, hart));
      uitslagen.push(soort);
      laatste = { soort: soort, t: ctx.t, id: ev ? ev.id : null, ronde: ronde, gekozen: gekozen, goed: v.goed, vraag: v,
        na: ev ? t - begin : null };
      ctx.melding(soort, 0);
      ctx.geluid(soort === 'raak' ? 'raak' : 'mis');
    }

    return {
      verhaal: V.verhaal,
      vragen: vragen,
      open: function (t) { return !klaar && t >= begin; },
      // hoeveel van de antwoordtijd nog over is (1 bij het begin, 0 op de grens); null zonder klok of tussen rondes
      rest: function (t) {
        if (klaar || t < begin || antwoord == null) return null;
        return Math.max(0, Math.min(1, (deadline - t) / antwoord));
      },
      invoer: function (ev) {
        if (klaar || ev.actie !== 'kies' || ev.los) return;
        var w = typeof ev.waarde === 'number' ? ev.waarde : knopVan(ev.x, ev.y);
        if (w == null || !(w >= 0 && w < OPTIES) || ev.t < begin) {
          laatste = { soort: 'wacht', t: ctx.t, id: ev.id, ronde: ronde, gekozen: w, goed: null, vraag: null };
          ctx.melding('wacht', 0);
          return;
        }
        if (ev.t > deadline) { uitslag('tijd', null, ev, deadline); volgende(deadline); return; }
        uitslag(w === vragen[ronde].goed ? 'raak' : 'fout', w, ev, ev.t);
        volgende(Math.max(begin, ev.t));
      },
      stap: function () {
        if (klaar) return;
        if (ctx.t > deadline + SPELING) { uitslag('tijd', null, null, deadline); volgende(deadline); }
      },
      staat: function () {
        return {
          fase: klaar ? 'klaar' : ctx.t < begin ? 'pauze' : 'vraag',
          ronde: ronde, rondes: N, begin: begin, deadline: deadline, zonderKlok: antwoord == null,
          vraag: vragen[Math.min(ronde, N - 1)], verhaal: V.verhaal, hart: hart,
          treffers: treffers, fouten: fouten, tijd: tijd, laatste: laatste, uitslagen: uitslagen.slice()
        };
      }
    };
  }

  function acties(T) {
    var k = T.SPELLEN.call.invoer.kies;
    return { kies: { codes: k.codes, n: k.n, tik: 'veld' } };
  }

  return Object.freeze({ maak: maak, tabel: 'call', SPELING: SPELING, VELD: VELD, knopVan: knopVan, DELEN: DELEN, UITVAL: UITVAL,
    GEZICHTEN: GEZICHTEN, HART: HART, maakVerhoor: maakVerhoor, acties: acties });
});
