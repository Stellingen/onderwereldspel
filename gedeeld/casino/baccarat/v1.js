/*
 * gedeeld/casino/baccarat/v1.js (pakket M4-01)
 * Baccarat (punto banco), motor versie 1 (ontwerp 07 §2.11, advies 07-casino/02 §4.4). 8 kaartspellen, elke hand geschud,
 * vaste trekregels. Speler 1:1, Bank 0,95:1 (95 cent per euro), Gelijk 9:1; bij gelijkspel Speler en Bank terug.
 * Speler en Bank tegelijk kan niet (fout 'beide_kanten').
 *
 * Volgorde van trekken: luie schoen van 416. Speler 1, Bank 1, Speler 2, Bank 2, dan zo nodig Speler 3 en Bank 3.
 *   start(r, params, inzet, {speler, bank, gelijk})   bedragen in centen; inzet = de som (of weglaten)
 *
 * Draait in Node (CommonJS) en in de browser (OW.casino.motor['baccarat@1']). Geen DOM, geen klok.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak(wortel);
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.casino = wortel.OW.casino || {};
    wortel.OW.casino.motor = wortel.OW.casino.motor || {};
    wortel.OW.casino.motor[mod.MOTOR] = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function (wortel) {
  'use strict';

  function neem(naam) {
    if (typeof module === 'object' && module && module.exports && typeof require === 'function') return require('../' + naam);
    return wortel.OW.casino[naam];
  }
  var kern = neem('kern');

  var SPEL = 'baccarat', VERSIE = 1;

  // punten van een kaart: 2-9 hun waarde, 10 en plaatjes 0, aas 1
  function punten(id) { var w = (id % 52) % 13; return w <= 7 ? w + 2 : w === 12 ? 1 : 0; }

  // trekt de bank een derde kaart? b = banktotaal, s3 = punten van de derde kaart van de speler (−1 = geen)
  function bankTrekt(b, s3) {
    if (s3 < 0) return b <= 5;
    if (b <= 2) return true;
    if (b === 3) return s3 !== 8;
    if (b === 4) return s3 >= 2 && s3 <= 7;
    if (b === 5) return s3 >= 4 && s3 <= 7;
    if (b === 6) return s3 === 6 || s3 === 7;
    return false;
  }

  // speel een hand uit een schoen; geeft {speler:[ids], bank:[ids], s, b}
  function hand(s) {
    var S = [s.trek()], B = [s.trek()];
    S.push(s.trek()); B.push(s.trek());
    var ps = (punten(S[0]) + punten(S[1])) % 10, pb = (punten(B[0]) + punten(B[1])) % 10;
    if (ps < 8 && pb < 8) {
      var s3 = -1;
      if (ps <= 5) { S.push(s.trek()); s3 = punten(S[2]); ps = (ps + s3) % 10; }
      if (bankTrekt(pb, s3)) { B.push(s.trek()); pb = (pb + punten(B[B.length - 1])) % 10; }
    }
    return { speler: S, bank: B, s: ps, b: pb };
  }

  function start(r, P, inzet, keuze) {
    keuze = keuze || {};
    var sp = keuze.speler || 0, ba = keuze.bank || 0, ge = keuze.gelijk || 0;
    if (!kern.isCent(sp) || !kern.isCent(ba) || !kern.isCent(ge)) throw kern.fout('keuze', 'bedragen in hele centen');
    if (sp > 0 && ba > 0) throw kern.fout('beide_kanten', 'Speler en Bank tegelijk kan niet');
    var totaal = sp + ba + ge;
    if (inzet != null && inzet !== totaal) throw kern.fout('inzet', 'inzet is niet de som van de vakken');
    kern.eisInzet(totaal);
    var h = hand(r.schoen(52 * P.spellen));
    var uit = 0;
    if (h.s > h.b) uit += 2 * sp;
    else if (h.b > h.s) uit += ba + Math.floor(ba * P.bankPer100 / 100);
    else uit += sp + ba + ge * (P.gelijkspel + 1);
    var t = kern.nieuw(SPEL, VERSIE, totaal);
    t.keuze = { speler: sp, bank: ba, gelijk: ge };
    t.speler = h.speler.map(function (c) { return c % 52; });
    t.bank = h.bank.map(function (c) { return c % 52; });
    t.punten = { speler: h.s, bank: h.b };
    t.winnaar = h.s > h.b ? 'speler' : h.b > h.s ? 'bank' : 'gelijk';
    return kern.klaar(t, uit);
  }

  var ZICHT_KLAAR = ['spel', 'motor', 'status', 'inzet', 'keuze', 'speler', 'bank', 'punten', 'winnaar', 'uit'];
  function zicht(t) { return kern.kies(t, ZICHT_KLAAR); }
  function actie() { throw kern.fout('actie', 'baccarat heeft geen acties'); }
  function afronden(t) { return kern.kopie(t); }

  return {
    SPEL: SPEL, VERSIE: VERSIE, MOTOR: SPEL + '@' + VERSIE, EENKLAP: true,
    ZICHT_OPEN: ZICHT_KLAAR, ZICHT_KLAAR: ZICHT_KLAAR,
    start: start, actie: actie, zicht: zicht, afronden: afronden,
    _: { punten: punten, bankTrekt: bankTrekt, hand: hand }
  };
});
