/*
 * gedeeld/data/uiterlijk.js (pakket M3-09)
 * Kapper, kliniek en tatoeëerder: wat elke zaak aan je uiterlijk verandert en wat dat kost (ontwerp 06 §5.4, FEITEN §8 en
 * §7.5). Na de eerste 24 uur is alleen uitstraling, make-up, hoofdbedekking, houding en bril nog gratis (de maker, M3-06);
 * de rest is betaald werk hier.
 *
 *   kapper       haar: kapsel, structuur, kleur, tint, baard, baardkleur, bakkebaarden     0,02 × I(r) per bezoek
 *   kliniek      gezicht (vorm, ogen, neus, mond, ...), figuur, bouw, littekens en huidkenmerken, gouden tand
 *                                                                                           0,25 × I(r) per behandeling
 *   tatoeeerder  tattoos en piercings                                                       0,05 × I(r) per stuk, weghalen hetzelfde
 * Nooit: lengte, leeftijd en huidtint. Bedragen in hele centen, afgerond op hele euro's.
 *
 *   U.verschil(oud, nieuw, zaak)  → { ok, zaak, stukken, buiten: [pad], niets } wat er voor deze zaak veranderde
 *   U.prijs(zaak, rang, stukken)  → cent
 *   U.MOTIEVEN                    tattoomotieven die het spel kent (geen religieuze symbolen; de test bewaakt dat)
 *
 * Draait in Node en in de browser (OW.data.uiterlijk). Geen DOM. De regels pas lezen als
 * een functie draait: in de browser staat dit bestand vóór gedeeld/regels/ in de bundel.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak(wortel);
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.data = wortel.OW.data || {};
    wortel.OW.data.uiterlijk = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function (wortel) {
  'use strict';

  var inNode = typeof module === 'object' && module && module.exports && typeof require === 'function';
  function eenheden() { return inNode ? require('../regels/eenheden') : wortel.OW.regels.eenheden; }

  var ZAKEN = ['kapper', 'kliniek', 'tatoeeerder'];
  // PERSOON_PRIJS uit 06 §5.4: veelvoud van I(r)
  var PRIJS = Object.freeze({ kapper: 0.02, kliniek: 0.25, tatoeeerder: 0.05 });
  var PER_STUK = Object.freeze({ kapper: false, kliniek: false, tatoeeerder: true });
  // Waarmee je betaalt: de kliniek wit, de kapper en de tatoeëerder ook contant (zoals de Lange Markt).
  var MUNTEN = Object.freeze({ kapper: ['bank', 'zwart'], kliniek: ['bank'], tatoeeerder: ['bank', 'zwart'] });

  // Velden per zaak (paden in het personage). Kenmerken gaan per soort.
  var VELDEN = Object.freeze({
    kapper: ['haar.kapsel', 'haar.textuur', 'haar.kleur', 'haar.verf', 'haar.tint', 'haar.baard', 'haar.baardKleur', 'haar.bakkebaarden'],
    kliniek: ['lijf.figuur', 'lijf.bouw', 'gezicht.vorm', 'gezicht.kaak', 'gezicht.kin', 'gezicht.jukbeen', 'gezicht.ogenVorm',
      'gezicht.ooglid', 'gezicht.oogAfstand', 'gezicht.oogKleur', 'gezicht.wenkbrauw', 'gezicht.brauwDikte', 'gezicht.neus',
      'gezicht.mond', 'gezicht.lippen', 'gezicht.oren', 'gezicht.preset'],
    tatoeeerder: []
  });
  var KENMERKEN = Object.freeze({
    kapper: [], kliniek: ['litteken', 'sproeten', 'moedervlek', 'pigment', 'gouden-tand'], tatoeeerder: ['tattoo', 'piercing']
  });
  // Altijd gratis (06 §5.4; gelijk aan VRIJ in server/routes/profiel.js) en nooit te veranderen.
  var VRIJ = ['lijf.houding', 'gezicht.uitstraling', 'gezicht.lip', 'gezicht.makeup', 'haar.hoofdbedekking'];
  var VRIJ_KENMERK = ['bril'];
  var NOOIT = ['lijf.lengte', 'lijf.leeftijd', 'huid'];

  // Tattoomotieven: gelijk aan Persoon.KENMERKEN.tattoo.motief. Geen religieuze symbolen (stijlbesluit 11 december).
  var MOTIEVEN = ['zwaluw', 'anker', 'roos', 'ster', 'dolk', 'hart', 'schedel', 'kompas', 'slang', 'letters'];
  var VERBODEN_MOTIEF = ['kruis', 'kruisje', 'crucifix', 'rozenkrans', 'davidster', 'halve maan', 'hamsa', 'om', 'ichthus',
    'pentagram', 'boeddha', 'engel', 'heilige', 'madonna', 'maria', 'jezus', 'koran', 'bijbel', 'tora', 'gebed', 'hand van fatima'];

  function lees(o, pad) { var x = o; var d = pad.split('.'); for (var i = 0; i < d.length; i++) { if (x == null) return undefined; x = x[d[i]]; } return x; }
  var tekst = function (x) { return JSON.stringify(x === undefined ? null : x); };
  function kSleutel(k) { return k.soort + ':' + (k.plek || ''); }
  function kVan(p, soorten) {
    var m = {};
    (p.kenmerken || []).forEach(function (k) { if (soorten.indexOf(k.soort) >= 0) m[kSleutel(k)] = tekst(k); });
    return m;
  }

  /*
   * Wat verandert er tussen oud en nieuw, gezien vanuit deze zaak?
   *   stukken   kapper en kliniek: 1 als er iets van hen veranderde, anders 0; tatoeëerder: het aantal tattoos en piercings
   *             dat erbij kwam, weg ging of anders werd (elk 1)
   *   buiten    paden die deze zaak niet doet (een andere zaak, of nooit); ok = false als er iets in staat
   *   niets     true als er voor deze zaak niets veranderde
   * Wat altijd gratis is (houding, uitstraling, make-up, hoofdbedekking, bril) mag meekomen en kost niets.
   */
  function verschil(oud, nieuw, zaak) {
    var buiten = [], stukken = 0;
    var alle = VELDEN.kapper.concat(VELDEN.kliniek, NOOIT);
    alle.forEach(function (pad) {
      if (tekst(lees(oud, pad)) === tekst(lees(nieuw, pad))) return;
      if (VELDEN[zaak].indexOf(pad) >= 0) { if (!PER_STUK[zaak]) stukken = 1; } else buiten.push(pad);
    });
    var soortenAlle = KENMERKEN.kapper.concat(KENMERKEN.kliniek, KENMERKEN.tatoeeerder);
    soortenAlle.forEach(function (soort) {
      var a = kVan(oud, [soort]), b = kVan(nieuw, [soort]);
      var sl = {};
      Object.keys(a).concat(Object.keys(b)).forEach(function (k) { sl[k] = true; });
      Object.keys(sl).forEach(function (k) {
        if (a[k] === b[k]) return;
        if (KENMERKEN[zaak].indexOf(soort) >= 0) stukken = PER_STUK[zaak] ? stukken + 1 : 1;
        else buiten.push('kenmerken.' + soort);
      });
    });
    return { ok: buiten.length === 0, zaak: zaak, stukken: stukken, buiten: uniek(buiten), niets: stukken === 0 };
  }
  function uniek(l) { var s = {}; return l.filter(function (x) { if (s[x]) return false; s[x] = true; return true; }); }

  // Welke zaak hoort bij een pad (voor een foutmelding in gewone woorden)
  function zaakVan(pad) {
    if (NOOIT.indexOf(pad) >= 0) return null;
    for (var i = 0; i < ZAKEN.length; i++) {
      var z = ZAKEN[i];
      if (VELDEN[z].indexOf(pad) >= 0) return z;
      if (pad.indexOf('kenmerken.') === 0 && KENMERKEN[z].indexOf(pad.slice(10)) >= 0) return z;
    }
    return null;
  }

  // Prijs in hele centen, afgerond op hele euro's: f × I(r) (× stukken bij de tatoeëerder)
  function prijs(zaak, rang, stukken) {
    var E = eenheden();
    var r = Math.max(0, Math.min(19, rang | 0));
    var een = Math.round(PRIJS[zaak] * E.I(r) / 100) * 100;
    return PER_STUK[zaak] ? een * Math.max(0, stukken | 0) : (stukken > 0 ? een : 0);
  }
  function prijsPerStuk(zaak, rang) { return prijs(zaak, rang, 1); }

  function religieus(t) {
    return VERBODEN_MOTIEF.some(function (w) { return new RegExp('(^|[^a-zà-ÿ])' + w + '($|[^a-zà-ÿ])', 'i').test(String(t)); });
  }

  return {
    ZAKEN: ZAKEN, PRIJS: PRIJS, PER_STUK: PER_STUK, MUNTEN: MUNTEN, VELDEN: VELDEN, KENMERKEN: KENMERKEN, VRIJ: VRIJ,
    VRIJ_KENMERK: VRIJ_KENMERK, NOOIT: NOOIT, MOTIEVEN: MOTIEVEN, VERBODEN_MOTIEF: VERBODEN_MOTIEF,
    verschil: verschil, zaakVan: zaakVan, prijs: prijs, prijsPerStuk: prijsPerStuk, religieus: religieus
  };
});
