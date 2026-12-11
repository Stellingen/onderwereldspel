/*
 * gedeeld/mg/check.js (pakket M2-MG, groep 3): de logica van het klus-minigame Nakijken (tabel-id `check`).
 *
 * Het spel: een controlepost van de douane bij nacht. Jouw vrachtbrief moet kloppen met wat er in het register staat. Op
 * het papier staan vier vakken naast elkaar: links het register, rechts jouw brief. In precies één vak wijkt jouw brief af
 * (twee cijfers omgedraaid, een letter anders, een andere naam). Tik dat vak aan of druk 1 tot 4 voordat de douanier kijkt.
 * Eén keuze per ronde; elke ronde komt er een nieuwe vrachtwagen.
 *   - het afwijkende vak binnen de antwoordtijd: raak;
 *   - een ander vak: fout (telt met de gokcorrectie van de tabel);
 *   - niets gekozen voor de tijd op is: mis door de tijd (geen fout);
 *   - sneller dan ANTWOORD.kortst van de tabel na het begin (geen mens leest zo snel): te vroeg, een fout.
 * Een keuze in de pauze tussen twee rondes, of een tik naast de vakken, telt niet en krijgt de melding `wacht`.
 *
 * Alles komt uit de stand van de tabel (ctx.st): rondes, pauze, antwoord (null bij Ruime timing: geen klok), opties en de
 * score (treffers, fouten met de gokcorrectie, snelheid uit de speelduur). De papieren komen uit het zaad.
 *
 * Vorm (ontwerp 02 §4.1): maak(ctx) → { stap(dt), invoer(ev), staat(), open(t), papieren() }. Geen DOM en geen canvas.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak(function () {
    if (wortel.OW && wortel.OW.mg && wortel.OW.mg.tabel) return wortel.OW.mg.tabel;
    if (typeof require === 'function') return require('./tabel.js');
    throw new Error('check: de minigametabel ontbreekt');
  });
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.mg = wortel.OW.mg || {};
    wortel.OW.mg.check = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function (tabel) {
  'use strict';

  var SPELING = 400;
  var VAKKEN = 4;
  // Het veld in spel-eenheden (doek 360 × 640): vier rijen over de hele breedte van het papier. Een tik op een rij (met een
  // randje erbij) kiest dat vak; het tekenen gebruikt dezelfde maten.
  var VELD = Object.freeze({
    B: 360, H: 640, rand: 5,
    rijen: Object.freeze([0, 1, 2, 3].map(function (i) { return Object.freeze({ x: 14, y: 384 + i * 60, b: 332, h: 54 }); }))
  });
  function vakVan(x, y) {
    if (typeof x !== 'number' || typeof y !== 'number') return null;
    for (var i = 0; i < VELD.rijen.length; i++) {
      var r = VELD.rijen[i], m = VELD.rand;
      if (x >= r.x - m && x <= r.x + r.b + m && y >= r.y - m && y <= r.y + r.h + m) return i;
    }
    return null;
  }

  // ---- de vakken van een vrachtbrief: naam en een maker die (rng) → {echt, vals} geeft ----
  var LETTERS = 'B D F G H J K L N P R S T V X Z'.split(' ').join('');
  var VOORLETTERS = 'A B D E H J K L M N P R S T W'.split(' ').join('');
  var ACHTERNAMEN = ['de Vries', 'Bakker', 'Visser', 'Smit', 'Meijer', 'de Boer', 'Mulder', 'Bos', 'Vos', 'Peters',
    'Hendriks', 'Dekker', 'Brouwer', 'Kok', 'Jacobs', 'Willems', 'Schouten', 'Kuipers', 'Verbeek', 'Postma'];
  // namen die op elkaar lijken: de valse brief heeft de buurnaam
  var BUREN = { 'de Vries': 'de Fries', Bakker: 'Bakkers', Visser: 'Vissers', Smit: 'Smits', Meijer: 'Meier', 'de Boer': 'de Boe',
    Mulder: 'Molder', Bos: 'Bosch', Vos: 'Voss', Peters: 'Pieters', Hendriks: 'Hendrix', Dekker: 'Decker', Brouwer: 'Brouwers',
    Kok: 'Kock', Jacobs: 'Jakobs', Willems: 'Willemse', Schouten: 'Schoute', Kuipers: 'Kuiper', Verbeek: 'Verbeke', Postma: 'Postman' };
  var LADING = [['Tulpen', 'Rozen'], ['Kaas', 'Boter'], ['Tegels', 'Stenen'], ['Kabels', 'Buizen'], ['Banden', 'Velgen'],
    ['Koffie', 'Cacao'], ['Schoenen', 'Laarzen'], ['Tomaten', 'Paprika'], ['Hout', 'Triplex'], ['Wijn', 'Bier']];

  function kies(r, lijst) { return lijst[Math.floor(r() * lijst.length)]; }
  function cijfers(r, n) { var s = String(1 + Math.floor(r() * 9)); while (s.length < n) s += Math.floor(r() * 10); return s; }
  // twee buurcijfers omdraaien die verschillen
  function draai(r, s) {
    var kan = [];
    for (var i = 0; i < s.length - 1; i++) if (s[i] !== s[i + 1] && !(i === 0 && s[i + 1] === '0')) kan.push(i);
    if (!kan.length) return s.slice(0, -1) + ((+s[s.length - 1] + 3) % 10);
    var k = kan[Math.floor(r() * kan.length)];
    return s.slice(0, k) + s[k + 1] + s[k] + s.slice(k + 2);
  }
  function duizend(s) { return s.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }

  var VAK_NAMEN = Object.freeze(['Kenteken', 'Chauffeur', 'Lading', 'Gewicht']);
  var MAKERS = [
    function kenteken(r) {
      var a = kies(r, LETTERS.split('')) + kies(r, LETTERS.split('')), c = cijfers(r, 3), b = kies(r, LETTERS.split(''));
      var echt = a + ' ' + c + ' ' + b;
      var vals = r() < 0.6 ? a + ' ' + draai(r, c) + ' ' + b : a + ' ' + c + ' ' + LETTERS[(LETTERS.indexOf(b) + 1 + Math.floor(r() * 3)) % LETTERS.length];
      return { echt: echt, vals: vals };
    },
    function chauffeur(r) {
      var v = kies(r, VOORLETTERS.split('')), n = kies(r, ACHTERNAMEN);
      var echt = v + '. ' + n;
      var vals = r() < 0.6 ? v + '. ' + BUREN[n] : VOORLETTERS[(VOORLETTERS.indexOf(v) + 1 + Math.floor(r() * 4)) % VOORLETTERS.length] + '. ' + n;
      return { echt: echt, vals: vals };
    },
    function lading(r) {
      var p = kies(r, LADING), n = 12 + Math.floor(r() * 21), wat = p[0];
      var echt = n + ' pallets ' + wat.toLowerCase();
      var vals = r() < 0.5 ? n + ' pallets ' + p[1].toLowerCase() : (n + (r() < 0.5 ? 2 : -2)) + ' pallets ' + wat.toLowerCase();
      return { echt: echt, vals: vals };
    },
    function gewicht(r) {
      var c = cijfers(r, 5);
      return { echt: duizend(c) + ' kg', vals: duizend(draai(r, c)) + ' kg' };
    }
  ];

  function maakBrief(r) {
    var afwijk = Math.floor(r() * VAKKEN);
    var vakken = [];
    for (var i = 0; i < VAKKEN; i++) {
      var v = MAKERS[i](r);
      if (v.vals === v.echt) v.vals = v.echt + '0';             // nooit gelijk (komt in de praktijk niet voor)
      vakken.push({ naam: VAK_NAMEN[i], register: v.echt, brief: i === afwijk ? v.vals : v.echt });
    }
    return { afwijk: afwijk, vakken: vakken, wagen: Math.floor(r() * 1000) };
  }

  function maak(ctx) {
    var st = ctx.st;
    var N = st.rondes;
    var pauze = st.pauze * 1000;
    var D = st.antwoord == null ? null : st.antwoord * 1000;
    var KORTST = tabel().ANTWOORD.kortst * 1000;        // sneller kan een mens niet lezen en kiezen: dat is rammen
    var brieven = [];
    for (var i = 0; i < N; i++) brieven.push(maakBrief(ctx.rng));

    var ronde = 0, begin = pauze, einde = D == null ? Infinity : begin + D;
    var treffers = 0, fouten = 0, tijd = 0, klaar = false;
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
    function uitslag(soort, gekozen, ev, t, waarde) {
      var goed = soort === 'raak';
      if (goed) treffers++; else if (soort === 'fout' || soort === 'vroeg') fouten++; else tijd++;
      uitslagen[ronde] = soort;
      laatste = { soort: soort, t: t, fout: 0, id: ev ? ev.id : null, ronde: ronde, gekozen: gekozen, goed: brieven[ronde].afwijk };
      ctx.melding(soort, waarde || 0);
      ctx.geluid(goed ? 'raak' : 'mis');
    }

    return {
      open: function (t) { return !klaar && t >= begin; },
      invoer: function (ev) {
        if (klaar || ev.actie !== 'kies' || ev.los) return;
        var gekozen = typeof ev.waarde === 'number' ? ev.waarde : vakVan(ev.x, ev.y);
        if (gekozen == null || gekozen < 0 || gekozen >= VAKKEN) { ctx.melding('wacht', 0); return; }
        if (ev.t < begin) {
          laatste = { soort: 'wacht', t: ctx.t, fout: 0, id: ev.id, ronde: ronde, gekozen: gekozen, goed: null };
          ctx.melding('wacht', 0);
          return;
        }
        var t = Math.min(ev.t, einde);
        if (ev.t > einde) uitslag('tijd', gekozen, ev, t);
        else if (ev.t - begin < KORTST - 1) uitslag('vroeg', gekozen, ev, t, KORTST - (ev.t - begin));
        else uitslag(gekozen === brieven[ronde].afwijk ? 'raak' : 'fout', gekozen, ev, t);
        volgende(t);
      },
      stap: function () {
        if (klaar) return;
        if (ctx.t > einde + SPELING) {
          uitslag('tijd', null, null, einde);
          volgende(einde);
        }
      },
      staat: function () {
        var B = brieven[Math.min(ronde, N - 1)];
        return {
          fase: klaar ? 'klaar' : ctx.t < begin ? 'pauze' : 'ronde',
          ronde: ronde, rondes: N, begin: begin, einde: einde, antwoordMs: D, zonderKlok: D == null,
          goed: B.afwijk, vakken: B.vakken, wagen: B.wagen,
          treffers: treffers, fouten: fouten, tijd: tijd,
          uitslagen: uitslagen.slice(), laatste: laatste
        };
      },
      // alle papieren van dit spel (het tekenen zet de teksten vóór het spelen klaar)
      papieren: function () { return brieven.map(function (b) { return { afwijk: b.afwijk, vakken: b.vakken.slice(), wagen: b.wagen }; }); }
    };
  }

  // de invoer voor het raamwerk: 1 tot 4 uit de tabel, en een tik op het veld (het vak volgt uit x en y)
  function acties(T) {
    var k = T.SPELLEN.check.invoer.kies;
    return { kies: { codes: k.codes, n: k.n, tik: 'veld' } };
  }

  return Object.freeze({ maak: maak, tabel: 'check', SPELING: SPELING, VELD: VELD, vakVan: vakVan, VAK_NAMEN: VAK_NAMEN, maakBrief: maakBrief, acties: acties });
});
