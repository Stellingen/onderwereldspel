/*
 * gedeeld/casino/poker.js (pakket M4-01)
 * Eén handwaardering voor videopoker en Hold'em (advies 07-casino/04 §4, ontwerp 07 §4.1).
 *
 * Kaart: id 0..51, waarde = id % 13 (0 = twee … 8 = tien, 9 = boer, 10 = vrouw, 11 = heer, 12 = aas),
 * kleur = floor(id / 13) (0 schoppen, 1 harten, 2 ruiten, 3 klaveren). In een schoen van meer spellen is `id % 52` de kaart.
 *
 * waardeer(kaarten) neemt 5, 6 of 7 kaarten en geeft de score van de beste 5 als één geheel getal:
 *   soort · 2²⁰ + kickers (elk 4 bits), zodat vergelijken één `>` is. Kleur telt nooit bij gelijke handen.
 * Soorten: 0 hoge kaart, 1 paar, 2 twee paar, 3 drie gelijk, 4 straat, 5 kleur, 6 full house, 7 carré,
 * 8 straat in kleur, 9 royal flush. Het wiel (aas-2-3-4-5) is een straat met de vijf als hoogste kaart.
 *
 * Alleen hele getallen en bitbewerkingen. Geen globale staat. Draait in Node (CommonJS) en in de browser (OW.casino.poker).
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.casino = wortel.OW.casino || {};
    wortel.OW.casino.poker = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var SOORT = { hoog: 0, paar: 1, tweePaar: 2, drie: 3, straat: 4, kleur: 5, fullHouse: 6, carre: 7, straatKleur: 8, royal: 9 };
  var NAMEN = ['Hoge kaart', 'Paar', 'Twee paar', 'Drie gelijk', 'Straat', 'Kleur', 'Full house', 'Carré', 'Straat in kleur',
    'Royal flush'];
  var WAARDE_NAAM = ['twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien', 'boer', 'vrouw', 'heer', 'aas'];
  var WAARDE_KORT = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'V', 'H', 'A'];
  var KLEUR_NAAM = ['schoppen', 'harten', 'ruiten', 'klaveren'];

  function waarde(id) { return (id % 52) % 13; }
  function kleur(id) { return ((id % 52) - ((id % 52) % 13)) / 13; }

  // hoogste kaart van een straat in masker m (bit w = waarde w), of −1
  function hoogStraat(m) {
    for (var h = 12; h >= 4; h--) if (((m >> (h - 4)) & 31) === 31) return h;
    if ((m & 4111) === 4111) return 3;          // aas, 2, 3, 4, 5: bits 12, 0, 1, 2, 3
    return -1;
  }
  // de n hoogste waarden uit m, elk 4 bits, de hoogste voorop; aangevuld met nullen
  function top(m, n) {
    var s = 0, k = 0;
    for (var w = 12; w >= 0 && k < n; w--) if ((m >> w) & 1) { s = (s << 4) | w; k++; }
    while (k < n) { s <<= 4; k++; }
    return s;
  }
  function hoogsteBit(m) {
    for (var w = 12; w >= 0; w--) if ((m >> w) & 1) return w;
    return -1;
  }
  function telBits(m) {
    var n = 0;
    while (m) { m &= m - 1; n++; }
    return n;
  }

  // score van de beste 5 uit 5 tot 7 kaarten
  function waardeer(kaarten) {
    var n = kaarten.length;
    if (n < 5 || n > 7) throw new Error('waardeer: 5 tot 7 kaarten, niet ' + n);
    var m1 = 0, m2 = 0, m3 = 0, m4 = 0, k0 = 0, k1 = 0, k2 = 0, k3 = 0;
    for (var i = 0; i < n; i++) {
      var id = kaarten[i] % 52, w = id % 13, b = 1 << w;
      if (m3 & b) m4 |= b; else if (m2 & b) m3 |= b; else if (m1 & b) m2 |= b; else m1 |= b;
      if (id < 13) k0 |= b; else if (id < 26) k1 |= b; else if (id < 39) k2 |= b; else k3 |= b;
    }
    var km = telBits(k0) >= 5 ? k0 : telBits(k1) >= 5 ? k1 : telBits(k2) >= 5 ? k2 : telBits(k3) >= 5 ? k3 : 0;
    if (km) {
      var sf = hoogStraat(km);
      if (sf === 12) return (9 << 20) | (12 << 16);
      if (sf >= 0) return (8 << 20) | (sf << 16);
    }
    if (m4) {
      var q = hoogsteBit(m4);
      return (7 << 20) | (q << 16) | (top(m1 & ~(1 << q), 1) << 12);
    }
    var drie = m3 & ~m4, paren = m2 & ~m3;
    if (drie) {
      var t1 = hoogsteBit(drie);
      var rest = (drie & ~(1 << t1)) | paren;
      if (rest) return (6 << 20) | (t1 << 16) | (hoogsteBit(rest) << 12);
    }
    if (km) return (5 << 20) | top(km, 5);
    var st = hoogStraat(m1);
    if (st >= 0) return (4 << 20) | (st << 16);
    if (drie) {
      var t = hoogsteBit(drie);
      return (3 << 20) | (t << 16) | (top(m1 & ~(1 << t), 2) << 8);
    }
    if (paren) {
      var p1 = hoogsteBit(paren), p2 = hoogsteBit(paren & ~(1 << p1));
      if (p2 >= 0) return (2 << 20) | (p1 << 16) | (p2 << 12) | (top(m1 & ~(1 << p1) & ~(1 << p2), 1) << 8);
      return (1 << 20) | (p1 << 16) | (top(m1 & ~(1 << p1), 3) << 4);
    }
    return top(m1, 5);
  }

  function soort(score) { return score >> 20; }
  // waarde van het paar (alleen zinvol als soort 1 is)
  function paarWaarde(score) { return (score >> 16) & 15; }

  // de vijf kaarten die de score maken (voor het oplichten); bij gelijke keuze de eerste in volgorde
  function besteVijf(kaarten) {
    var n = kaarten.length, best = -1, keus = null;
    for (var a = 0; a < n; a++) for (var b = a + 1; b < n; b++) for (var c = b + 1; c < n; c++)
      for (var d = c + 1; d < n; d++) for (var e = d + 1; e < n; e++) {
        var h = [kaarten[a], kaarten[b], kaarten[c], kaarten[d], kaarten[e]];
        var s = waardeer(h);
        if (s > best) { best = s; keus = h; }
      }
    return keus;
  }

  function naam(score) { return NAMEN[soort(score)]; }
  function kaartNaam(id) { return KLEUR_NAAM[kleur(id)] + ' ' + WAARDE_NAAM[waarde(id)]; }

  return {
    SOORT: SOORT,
    NAMEN: NAMEN,
    WAARDE_NAAM: WAARDE_NAAM,
    WAARDE_KORT: WAARDE_KORT,
    KLEUR_NAAM: KLEUR_NAAM,
    waarde: waarde,
    kleur: kleur,
    waardeer: waardeer,
    soort: soort,
    paarWaarde: paarWaarde,
    besteVijf: besteVijf,
    naam: naam,
    kaartNaam: kaartNaam,
    hoogStraat: hoogStraat
  };
});
