/*
 * gedeeld/casino/holdem/v1.js (pakket M4-01)
 * Hold'em tegen het huis (Casino Hold'em), motor versie 1 (ontwerp 07 §2.10, advies 07-casino/04 §4).
 *
 * Eén spel van 52 kaarten, elke hand geschud. Je zet een ante (de server controleert 3× de ante en zet 2× opzij).
 * Jij krijgt 2 kaarten open, de dealer 2 dicht, de flop (3) open. Meespelen (2× ante erbij) of passen (ante weg).
 * Bij meespelen: turn en river, beste 5 uit 7. De dealer speelt vanaf een paar vieren.
 *   dealer speelt niet: ante volgens de tabel, meespelen terug · jij wint: ante volgens de tabel, meespelen 1:1 ·
 *   gelijk: alles terug · dealer wint: alles weg.
 * Ante-tabel (winst bovenop de ante): royal 100, straat in kleur 20, carré 10, full house 3, kleur 2, de rest 1.
 *
 * Volgorde van trekken: luie schoen van 52, bij de start 9 kaarten: speler 0-1, dealer 2-3, tafel 4-8.
 *   start(r, params, ante)    actie(t, {soort:'mee'|'pas'})    afronden(t): de vuistregel kiest
 *
 * Kaart id 0..51 (waarde = id % 13, kleur = floor(id / 13)); handwaardering uit gedeeld/casino/poker.js.
 * Draait in Node (CommonJS) en in de browser (OW.casino.motor['holdem@1']). Geen DOM, geen klok.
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
  var poker = neem('poker');

  var SPEL = 'holdem', VERSIE = 1;

  function anteX(A, score) {
    var k = score >> 20;
    return k === 9 ? A.royal : k === 8 ? A.straatKleur : k === 7 ? A.carre : k === 6 ? A.fullHouse : k === 5 ? A.kleur : A.rest;
  }

  function speelt(P, ds) {
    var k = ds >> 20;
    return k > P.dealerVanaf.soort || (k === P.dealerVanaf.soort && ((ds >> 16) & 15) >= P.dealerVanaf.paar);
  }

  // uitkomst bij meespelen, in antes terug (van 3 ingezet): geeft ook de scores
  function meespelen(P, speler, dealer, tafel) {
    var ps = poker.waardeer(speler.concat(tafel)), ds = poker.waardeer(dealer.concat(tafel));
    var a = 1 + anteX(P.ante, ps), m = P.meespelen;
    var terug;
    if (!speelt(P, ds)) terug = a + m;
    else if (ps > ds) terug = a + 2 * m;
    else if (ps === ds) terug = 1 + m;
    else terug = 0;
    return { ps: ps, ds: ds, terug: terug, dealerSpeelt: speelt(P, ds) };
  }

  // de vuistregel uit "Zo werkt het": jouw 2 kaarten en de flop
  function vuistregel(hand, flop) {
    var r0 = hand[0] % 13, r1 = hand[1] % 13, bord = [flop[0] % 13, flop[1] % 13, flop[2] % 13];
    var bh = Math.max(bord[0], bord[1], bord[2]);
    if (r0 === r1) return true;
    if (bord.indexOf(r0) >= 0 || bord.indexOf(r1) >= 0) return true;
    var kb = bord[0] === bord[1] && bord[1] === bord[2] ? 3 : (bord[0] === bord[1] || bord[1] === bord[2] || bord[0] === bord[2]) ? 1 : 0;
    var k5 = poker.waardeer([hand[0], hand[1], flop[0], flop[1], flop[2]]) >> 20;
    if (k5 >= 2 && k5 > kb) return true;
    var ks = [0, 0, 0, 0], alle = [hand[0], hand[1], flop[0], flop[1], flop[2]];
    for (var i = 0; i < 5; i++) ks[poker.kleur(alle[i])]++;
    if (ks[poker.kleur(hand[0])] >= 4 || ks[poker.kleur(hand[1])] >= 4) return true;
    var m = 0;
    for (i = 0; i < 5; i++) m |= 1 << (alle[i] % 13);
    for (var lo = 0; lo <= 9; lo++) {
      if (((m >> lo) & 15) === 15 && ((r0 >= lo && r0 <= lo + 3) || (r1 >= lo && r1 <= lo + 3))) return true;
    }
    var hoog = Math.max(r0, r1), laag = Math.min(r0, r1);
    if (kb === 1) return hoog >= 10;               // paar alleen op tafel: vrouw of hoger
    return hoog >= 9 || hoog > bh || laag >= 5;    // boer of hoger, hoger dan de tafel, of twee kaarten van 7 of hoger
  }

  function start(r, P, ante) {
    kern.eisInzet(ante);
    var s = r.schoen(52), k = [];
    for (var i = 0; i < 9; i++) k.push(s.trek());
    var t = kern.nieuw(SPEL, VERSIE, ante);
    t.ante = ante;
    t.speler = [k[0], k[1]];
    t.dealer = [k[2], k[3]];
    t.tafel = [k[4], k[5], k[6], k[7], k[8]];
    t.keuze = null;
    t.params = { ante: P.ante, meespelen: P.meespelen, dealerVanaf: P.dealerVanaf };
    return t;
  }

  function sluit(t, keuze) {
    var P = t.params, u = meespelen(P, t.speler, t.dealer, t.tafel);
    t.keuze = keuze;
    t.spelerScore = u.ps;
    t.dealerScore = u.ds;
    t.dealerSpeelt = u.dealerSpeelt;
    t.spelerHand = poker.naam(u.ps);
    t.dealerHand = poker.naam(u.ds);
    if (keuze === 'pas') return kern.klaar(t, 0);
    t.inzet = t.ante * (1 + P.meespelen);
    return kern.klaar(t, t.ante * u.terug);
  }

  function actie(t0, a) {
    kern.eisOpen(t0);
    var soort = a && a.soort;
    if (soort !== 'mee' && soort !== 'pas') throw kern.fout('actie', "actie is 'mee' of 'pas'");
    return sluit(kern.kopie(t0), soort);
  }

  function afronden(t0) {
    if (t0.status !== 'open') return kern.kopie(t0);
    var t = kern.kopie(t0);
    t = sluit(t, vuistregel(t.speler, t.tafel.slice(0, 3)) ? 'mee' : 'pas');
    t.afgemaakt = true;
    return t;
  }

  function beeld(t) {
    var open = t.status === 'open';
    return {
      spel: t.spel, motor: t.motor, status: t.status, inzet: t.inzet, uit: t.uit, ante: t.ante,
      speler: t.speler.slice(), flop: t.tafel.slice(0, 3),
      tafel: open ? null : t.tafel.slice(), dealer: open ? null : t.dealer.slice(),
      jouwHand: open ? poker.naam(poker.waardeer(t.speler.concat(t.tafel.slice(0, 3)))) : t.spelerHand,
      dealerHand: open ? null : t.dealerHand, dealerSpeelt: open ? null : t.dealerSpeelt, keuze: t.keuze
    };
  }

  var ZICHT_OPEN = ['spel', 'motor', 'status', 'inzet', 'uit', 'ante', 'speler', 'flop', 'jouwHand'];
  var ZICHT_KLAAR = ['spel', 'motor', 'status', 'inzet', 'uit', 'ante', 'speler', 'flop', 'tafel', 'dealer', 'jouwHand', 'dealerHand',
    'dealerSpeelt', 'keuze'];
  function zicht(t) { return kern.kies(beeld(t), t.status === 'open' ? ZICHT_OPEN : ZICHT_KLAAR); }

  return {
    SPEL: SPEL, VERSIE: VERSIE, MOTOR: SPEL + '@' + VERSIE, EENKLAP: false,
    ZICHT_OPEN: ZICHT_OPEN, ZICHT_KLAAR: ZICHT_KLAAR,
    start: start, actie: actie, zicht: zicht, afronden: afronden, vuistregel: vuistregel,
    _: { meespelen: meespelen, speelt: speelt, anteX: anteX }
  };
});
