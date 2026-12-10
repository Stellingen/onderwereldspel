/*
 * gedeeld/casino/blackjack/v1.js (pakket M4-01)
 * Blackjack, motor versie 1 (ontwerp 07 §2.7, advies 07-casino/02 §4.2 en /09 §3.2).
 *
 * Regels: 6 kaartspellen, elke hand vers geschud; dealer staat op alle 17; kijkt bij aas of 10 meteen (kost geen getal);
 * blackjack 3:2, tegen dealerblackjack gelijk; verdubbelen op elke eerste twee kaarten, ook na splitsen, niet op gesplitste
 * azen; één keer splitsen (dezelfde waarde, ook heer en tien), azen krijgen elk één kaart; laat opgeven als eerste
 * beslissing, niet na splitsen, de helft terug. Bijzetten Perfect Pairs en 21+3 lezen alleen de eerste kaarten.
 *
 * Volgorde van trekken: luie schoen van 312, kaart k = positie k. Speler 1, dealer open, speler 2, dealer dicht; daarna per
 * actie de volgende positie (bij splitsen krijgt hand A meteen een kaart en hand B de kaart daarna, dan eerst A); aan het
 * eind trekt de dealer. Een keuze bepaalt hoeveel posities er gebruikt worden, nooit welke.
 *
 *   start(r, params, inzet, {pp, t213})   inzet = hoofdinzet; pp en t213 = bijzetten (0 of weglaten = geen)
 *   actie(t, {soort: 'kaart'|'pas'|'dubbel'|'splits'|'opgeven'}, r)   r = de stroom van deze ronde vanaf het begin
 *   afronden(t, r)                        de bank speelt af met het Spiekbriefje, alleen kaart en pas
 *   advies(zicht)                         het Spiekbriefje: hangt alleen af van wat je ziet
 * toestand.inzet is alles wat is ingezet (hoofdinzet, bijzetten, verdubbelen, splitsen); de server boekt het verschil af.
 *
 * Kaart: id % 52, waarde = id % 13 (0 = twee … 12 = aas), kleur = floor(id / 13).
 * Draait in Node (CommonJS) en in de browser (OW.casino.motor['blackjack@1']). Geen DOM, geen klok.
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

  var SPEL = 'blackjack', VERSIE = 1;

  function rang(id) { return (id % 52) % 13; }
  function kleur(id) { return ((id % 52) - rang(id)) / 13; }
  function punten(id) { var w = rang(id); return w <= 8 ? w + 2 : w <= 11 ? 10 : 11; }

  function waarde(kaarten) {
    var t = 0, a = 0;
    for (var i = 0; i < kaarten.length; i++) { var p = punten(kaarten[i]); t += p; if (p === 11) a++; }
    while (t > 21 && a) { t -= 10; a--; }
    return { t: t, zacht: a > 0 };
  }

  // ---------------------------------------------------------------- bijzetten
  function perfectPairs(B, a, b, bedrag) {
    if (!bedrag || rang(a) !== rang(b)) return 0;
    var ka = kleur(a), kb = kleur(b), roodA = ka === 1 || ka === 2, roodB = kb === 1 || kb === 2;
    var m = ka === kb ? B.perfectPairs.perfect : roodA === roodB ? B.perfectPairs.kleur : B.perfectPairs.gemengd;
    return bedrag * (m + 1);
  }
  function eenentwintigPlus3(B, a, b, c, bedrag) {
    if (!bedrag) return 0;
    var T = B.eenentwintigPlus3;
    var r = [rang(a), rang(b), rang(c)];
    // drie waarden oplopend zonder sort
    var lo = Math.min(r[0], r[1], r[2]), hi = Math.max(r[0], r[1], r[2]), mid = r[0] + r[1] + r[2] - lo - hi;
    var zelfdeKleur = kleur(a) === kleur(b) && kleur(b) === kleur(c);
    var drie = lo === hi;
    var straat = (lo + 1 === mid && mid + 1 === hi) || (lo === 0 && mid === 1 && hi === 12);
    var m = drie && zelfdeKleur ? T.drieGelijkKleur : straat && zelfdeKleur ? T.straatKleur : drie ? T.drieGelijk
      : straat ? T.straat : zelfdeKleur ? T.kleur : -1;
    return m < 0 ? 0 : bedrag * (m + 1);
  }

  // ---------------------------------------------------------------- Spiekbriefje (A02 §4.2: 6 spellen, S17, DAS, laat opgeven)
  // tot, zacht, paar (punten van het paar of 0), up (2..11), kanD, kanS, kanOp → 'kaart' | 'pas' | 'dubbel' | 'splits' | 'opgeven'
  function strategie(tot, zacht, paar, up, kanD, kanS, kanOp) {
    if (paar && kanS) {
      var v = paar;
      if (v === 11 || v === 8) return 'splits';
      if (v === 9 && up !== 7 && up !== 10 && up !== 11) return 'splits';
      if (v === 7 && up <= 7) return 'splits';
      if (v === 6 && up <= 6) return 'splits';
      if (v === 4 && (up === 5 || up === 6)) return 'splits';
      if ((v === 2 || v === 3) && up <= 7) return 'splits';
    }
    if (kanOp && !zacht) {
      if (tot === 16 && up >= 9 && paar !== 8) return 'opgeven';
      if (tot === 15 && up === 10) return 'opgeven';
    }
    if (zacht) {
      if (tot >= 19) return 'pas';
      if (tot === 18) { if (kanD && up >= 3 && up <= 6) return 'dubbel'; return up <= 8 ? 'pas' : 'kaart'; }
      if (tot === 17) return kanD && up >= 3 && up <= 6 ? 'dubbel' : 'kaart';
      if (tot === 15 || tot === 16) return kanD && up >= 4 && up <= 6 ? 'dubbel' : 'kaart';
      if (tot === 13 || tot === 14) return kanD && up >= 5 && up <= 6 ? 'dubbel' : 'kaart';
      return 'kaart';
    }
    if (tot >= 17) return 'pas';
    if (tot >= 13) return up <= 6 ? 'pas' : 'kaart';
    if (tot === 12) return up >= 4 && up <= 6 ? 'pas' : 'kaart';
    if (tot === 11) return kanD && up <= 10 ? 'dubbel' : 'kaart';
    if (tot === 10) return kanD && up <= 9 ? 'dubbel' : 'kaart';
    if (tot === 9) return kanD && up >= 3 && up <= 6 ? 'dubbel' : 'kaart';
    return 'kaart';
  }

  // ---------------------------------------------------------------- toestand
  function mag(t) {
    var uit = [];
    if (t.status !== 'open') return uit;
    var h = t.handen[t.actief];
    uit.push('kaart', 'pas');
    var twee = h.k.length === 2;
    if (twee && !h.azen) uit.push('dubbel');
    if (twee && t.handen.length === 1 && punten(h.k[0]) === punten(h.k[1])) uit.push('splits');
    if (twee && t.handen.length === 1) uit.push('opgeven');
    return uit;
  }

  function schoenNa(r, t) {
    var s = r.schoen(t.schoen);
    for (var i = 0; i < t.getrokken; i++) s.trek();
    return s;
  }

  function trek(t, s) { t.getrokken++; return s.trek(); }

  function afrekenen(t, s) {
    var levend = false;
    for (var i = 0; i < t.handen.length; i++) {
      var h = t.handen[i];
      if (!h.opgegeven && waarde(h.k).t <= 21) levend = true;
    }
    var d = waarde(t.dealer);
    if (levend) while (d.t < 17) { t.dealer.push(trek(t, s)); d = waarde(t.dealer); }
    var uit = t.bijzetUit.pp + t.bijzetUit.t213;
    for (i = 0; i < t.handen.length; i++) {
      h = t.handen[i];
      var p = waarde(h.k).t, b;
      if (h.opgegeven) b = Math.floor(h.inzet / 2);
      else if (p > 21) b = 0;
      else if (d.t > 21 || p > d.t) b = 2 * h.inzet;
      else if (p === d.t) b = h.inzet;
      else b = 0;
      h.terug = b;
      uit += b;
    }
    t.actief = -1;
    return kern.klaar(t, uit);
  }

  // naar de volgende hand die nog gespeeld moet worden, anders afrekenen
  function verder(t, s) {
    for (var i = 0; i < t.handen.length; i++) {
      var h = t.handen[i];
      if (!h.klaar && waarde(h.k).t >= 21) h.klaar = true;
      if (!h.klaar) { t.actief = i; return t; }
    }
    return afrekenen(t, s);
  }

  function start(r, B, inzet, keuze) {
    kern.eisInzet(inzet);
    keuze = keuze || {};
    var pp = keuze.pp || 0, t213 = keuze.t213 || 0;
    if (!kern.isCent(pp) || !kern.isCent(t213)) throw kern.fout('keuze', 'bijzet in hele centen');
    var t = kern.nieuw(SPEL, VERSIE, inzet + pp + t213);
    t.schoen = 52 * B.spellen;
    t.getrokken = 0;
    var s = r.schoen(t.schoen);
    var p1 = trek(t, s), up = trek(t, s), p2 = trek(t, s), dicht = trek(t, s);
    t.handen = [{ k: [p1, p2], inzet: inzet, klaar: false, azen: false, opgegeven: false, terug: null }];
    t.dealer = [up, dicht];
    t.bijzet = { pp: pp, t213: t213 };
    t.bijzetUit = { pp: perfectPairs(B, p1, p2, pp), t213: eenentwintigPlus3(B, p1, p2, up, t213) };
    t.actief = 0;
    var pBJ = waarde([p1, p2]).t === 21, dBJ = waarde(t.dealer).t === 21;
    if (pBJ || dBJ) {
      var h = t.handen[0];
      h.klaar = true;
      h.terug = pBJ && dBJ ? inzet : pBJ ? inzet + Math.floor(inzet * 3 / 2) : 0;
      t.blackjack = pBJ;
      t.dealerBlackjack = dBJ;
      t.actief = -1;
      return kern.klaar(t, h.terug + t.bijzetUit.pp + t.bijzetUit.t213);
    }
    return t;
  }

  function actie(t0, a, r) {
    kern.eisOpen(t0);
    var soort = a && a.soort;
    if (mag(t0).indexOf(soort) < 0) throw kern.fout('actie', 'dat kan nu niet: ' + soort);
    var t = kern.kopie(t0), s = schoenNa(r, t), h = t.handen[t.actief];
    if (soort === 'kaart') {
      h.k.push(trek(t, s));
      if (waarde(h.k).t >= 21) h.klaar = true;
    } else if (soort === 'pas') {
      h.klaar = true;
    } else if (soort === 'dubbel') {
      t.inzet += h.inzet;
      h.inzet *= 2;
      h.dubbel = true;
      h.k.push(trek(t, s));
      h.klaar = true;
    } else if (soort === 'splits') {
      var tweede = h.k.pop();
      var azen = punten(tweede) === 11;
      h.k.push(trek(t, s));
      var h2 = { k: [tweede, trek(t, s)], inzet: h.inzet, klaar: false, azen: azen, opgegeven: false, terug: null };
      t.inzet += h.inzet;
      h.azen = azen;
      t.handen.push(h2);
      if (azen) { h.klaar = true; h2.klaar = true; }
    } else if (soort === 'opgeven') {
      h.opgegeven = true;
      h.klaar = true;
    }
    return verder(t, s);
  }

  function beeld(t) {
    var open = t.status === 'open';
    return {
      spel: t.spel, motor: t.motor, status: t.status, inzet: t.inzet, uit: t.uit,
      handen: t.handen.map(function (h) {
        var w = waarde(h.k);
        return { k: h.k.map(function (c) { return c % 52; }), inzet: h.inzet, klaar: h.klaar, totaal: w.t, zacht: w.zacht,
          azen: h.azen, dubbel: !!h.dubbel, opgegeven: h.opgegeven, terug: h.terug };
      }),
      actief: t.actief,
      dealer: open ? [t.dealer[0] % 52] : t.dealer.map(function (c) { return c % 52; }),
      dealerTotaal: open ? punten(t.dealer[0]) : waarde(t.dealer).t,
      bijzet: t.bijzet, bijzetUit: t.bijzetUit, kan: mag(t),
      blackjack: !!t.blackjack, dealerBlackjack: !!t.dealerBlackjack
    };
  }

  var ZICHT_OPEN = ['spel', 'motor', 'status', 'inzet', 'uit', 'handen', 'actief', 'dealer', 'dealerTotaal', 'bijzet', 'bijzetUit',
    'kan'];
  var ZICHT_KLAAR = ZICHT_OPEN.concat(['blackjack', 'dealerBlackjack']);
  function zicht(t) { return kern.kies(beeld(t), t.status === 'open' ? ZICHT_OPEN : ZICHT_KLAAR); }

  // Spiekbriefje uit het zicht (nooit uit de dichte kaart)
  function advies(z, alleenKaartEnPas) {
    if (z.status !== 'open') return null;
    var h = z.handen[z.actief], w = waarde(h.k), up = punten(z.dealer[0]);
    var kan = z.kan, ks = !alleenKaartEnPas;
    var paar = kan.indexOf('splits') >= 0 ? punten(h.k[0]) : 0;
    return strategie(w.t, w.zacht, paar, up, ks && kan.indexOf('dubbel') >= 0, ks && paar > 0, ks && kan.indexOf('opgeven') >= 0);
  }

  function afronden(t0, r) {
    var t = kern.kopie(t0);
    var keuzes = [];
    while (t.status === 'open') {
      var a = advies(zicht(t), true);
      keuzes.push(a);
      t = actie(t, { soort: a }, r);
    }
    if (keuzes.length) t.afgemaakt = keuzes;
    return t;
  }

  return {
    SPEL: SPEL, VERSIE: VERSIE, MOTOR: SPEL + '@' + VERSIE, EENKLAP: false,
    ZICHT_OPEN: ZICHT_OPEN, ZICHT_KLAAR: ZICHT_KLAAR,
    start: start, actie: actie, zicht: zicht, afronden: afronden, advies: advies,
    _: { waarde: waarde, punten: punten, rang: rang, kleur: kleur, strategie: strategie, perfectPairs: perfectPairs,
      eenentwintigPlus3: eenentwintigPlus3, mag: mag }
  };
});
