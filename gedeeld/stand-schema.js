/*
 * gedeeld/stand-schema.js (pakket M1-02)
 * De vorm van `S`, de stand van de browser zonder waarde (ontwerp 02 §3.1 en §8.6). Browser en server controleren met
 * dezelfde code: de schil voor het versturen, de server bij POST /api/spel/bewaar (422 met het pad van het foute veld).
 *
 * In S staat niets wat kans, buit, geld, xp, tijd of bezit raakt; dat staat in T en op de server. Streefgrootte 16 KB,
 * hard 64 KB (als JSON-tekst in UTF-8). Onbekende velden worden geweigerd, net als `__proto__`, `constructor` en
 * `prototype` als sleutel, een diepte boven 8 en getallen die niet eindig zijn.
 *
 *   leeg()            een nieuwe stand van de huidige versie
 *   migreer(stand)    een stand van een oudere versie (of met ontbrekende velden) naar de huidige; gooit niet, maar geeft
 *                     de lege stand als er niets bruikbaars in zit
 *   controleer(stand) {ok: true, bytes} of {ok: false, pad: 'profiel.bijnaam', reden: 'te lang'}
 *   SCHEMA, VERSIE, MAX_BYTES, STREEF_BYTES
 *
 * Draait in Node (CommonJS) en in de browser (OW.standSchema). Geen DOM.
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.standSchema = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var VERSIE = 2;                          // 2: geluid begint op 60% per kanaal (FEITEN §12); stap 1 → 2 in migreer()
  var GELUID_OUD = [1, 0.8, 0.6];          // beginwaarden van versie 1
  var GELUID_START = [0.6, 0.6, 0.6];
  var MAX_BYTES = 65536;
  var STREEF_BYTES = 16384;
  var MAX_DIEPTE = 8;
  function verboden(k) { return k === '__proto__' || k === 'constructor' || k === 'prototype'; }
  var SLEUTEL = /^[A-Za-z0-9_.:-]{1,40}$/;

  // bouwstenen
  function getal(min, max, heel) { return { t: 'getal', min: min, max: max, heel: !!heel }; }
  function tekst(max, patroon) { return { t: 'tekst', max: max, patroon: patroon || null }; }
  function een() { return { t: 'een', van: Array.prototype.slice.call(arguments) }; }
  function obj(velden) { return { t: 'obj', velden: velden }; }
  function kaart(max, waarde) { return { t: 'kaart', max: max, waarde: waarde }; }
  function lijst(max, item, lengte) { return { t: 'lijst', max: max, item: item, lengte: lengte || null }; }
  function of(a, b) { return { t: 'of', opties: [a, b] }; }
  var BOOL = { t: 'bool' };
  var NUL = { t: 'nul' };
  var VRIJ = { t: 'vrij' };                // elke JSON-waarde binnen de algemene grenzen (diepte, sleutels, eindig)

  var SCHEMA = obj({
    v: getal(1, VERSIE, true),              // een stand van versie 1 (oude browser) mag nog binnen; migreer() zet hem om
    profiel: obj({
      char: kaart(64, VRIJ),               // personage-spec; gedeeld/persoon controleert de inhoud
      outfit: tekst(24, /^[a-z0-9_-]*$/),
      outfits: kaart(6, VRIJ),             // hooguit 6 bewaarde outfits (FEITEN §3.2, High roller)
      achtergrond: of(NUL, tekst(32, /^[a-z0-9_-]+$/)),
      bijnaam: tekst(24),
      gids: getal(0, 1e6, true),
      rondleiding: getal(0, 1e6, true)
    }),
    inst: obj({
      thema: een('auto', 'nacht', 'dag'),
      tekst: een('klein', 'normaal', 'groot'),
      beweging: een('vol', 'minder', 'uit'),
      geluid: lijst(3, getal(0, 1), 3),    // spel, casino, meldingen
      zuinig: of(NUL, BOOL),               // null = vanzelf (02 §9 zuinige stand)
      meldingen: kaart(40, BOOL)
    }),
    ui: obj({
      laatste: tekst(200, /^\/game(\/[A-Za-z0-9_\-\/]*)?$/),
      ingeklapt: kaart(100, BOOL),
      uitleg: kaart(200, getal(0, 1e15, true))
    }),
    log: lijst(30, obj({ m: tekst(200), c: tekst(16), t: getal(0, 1e15, true) })),
    casino: obj({ voorkeur: kaart(40, VRIJ) })
  });

  function leeg() {
    return {
      v: VERSIE,
      profiel: { char: {}, outfit: 'dagelijks', outfits: {}, achtergrond: null, bijnaam: '', gids: 0, rondleiding: 0 },
      inst: { thema: 'auto', tekst: 'normaal', beweging: 'vol', geluid: GELUID_START.slice(), zuinig: null, meldingen: {} },
      ui: { laatste: '/game', ingeklapt: {}, uitleg: {} },
      log: [],
      casino: { voorkeur: {} }
    };
  }

  var isObj = function (x) { return x !== null && typeof x === 'object' && !Array.isArray(x); };

  // ---------------------------------------------------------------- controleren

  function nee(pad, reden) { return { ok: false, pad: pad || '(stand)', reden: reden }; }

  // algemene grenzen voor vrije waarden
  function vrij(x, pad, diepte) {
    if (diepte > MAX_DIEPTE) return nee(pad, 'te diep');
    if (x === null || typeof x === 'string' || typeof x === 'boolean') return null;
    if (typeof x === 'number') return isFinite(x) ? null : nee(pad, 'geen eindig getal');
    if (Array.isArray(x)) {
      for (var i = 0; i < x.length; i++) { var f = vrij(x[i], pad + '.' + i, diepte + 1); if (f) return f; }
      return null;
    }
    if (isObj(x)) {
      for (var k in x) {
        if (!Object.prototype.hasOwnProperty.call(x, k)) continue;
        if (verboden(k) || !SLEUTEL.test(k)) return nee(pad + '.' + k, 'sleutel niet toegestaan');
        var g = vrij(x[k], pad + '.' + k, diepte + 1); if (g) return g;
      }
      return null;
    }
    return nee(pad, 'onbekend type');
  }

  function toets(s, x, pad, diepte) {
    if (diepte > MAX_DIEPTE) return nee(pad, 'te diep');
    switch (s.t) {
      case 'vrij': return vrij(x, pad, diepte);
      case 'nul': return x === null ? null : nee(pad, 'moet leeg zijn');
      case 'bool': return typeof x === 'boolean' ? null : nee(pad, 'moet waar of onwaar zijn');
      case 'getal':
        if (typeof x !== 'number' || !isFinite(x)) return nee(pad, 'moet een getal zijn');
        if (s.heel && Math.floor(x) !== x) return nee(pad, 'moet een heel getal zijn');
        if (x < s.min || x > s.max) return nee(pad, 'buiten bereik');
        return null;
      case 'tekst':
        if (typeof x !== 'string') return nee(pad, 'moet tekst zijn');
        if (x.length > s.max) return nee(pad, 'te lang');
        if (s.patroon && !s.patroon.test(x)) return nee(pad, 'ongeldige tekens');
        return null;
      case 'een': return s.van.indexOf(x) >= 0 ? null : nee(pad, 'onbekende waarde');
      case 'of':
        for (var i = 0; i < s.opties.length; i++) if (!toets(s.opties[i], x, pad, diepte)) return null;
        return nee(pad, 'onbekende waarde');
      case 'lijst':
        if (!Array.isArray(x)) return nee(pad, 'moet een lijst zijn');
        if (x.length > s.max) return nee(pad, 'te lang');
        if (s.lengte != null && x.length !== s.lengte) return nee(pad, 'verkeerde lengte');
        for (var j = 0; j < x.length; j++) { var f = toets(s.item, x[j], pad + '.' + j, diepte + 1); if (f) return f; }
        return null;
      case 'kaart': {
        if (!isObj(x)) return nee(pad, 'moet een object zijn');
        var n = 0;
        for (var k in x) {
          if (!Object.prototype.hasOwnProperty.call(x, k)) continue;
          if (verboden(k) || !SLEUTEL.test(k)) return nee(pad + '.' + k, 'sleutel niet toegestaan');
          if (++n > s.max) return nee(pad, 'te veel items');
          var g = toets(s.waarde, x[k], pad + '.' + k, diepte + 1); if (g) return g;
        }
        return null;
      }
      case 'obj': {
        if (!isObj(x)) return nee(pad, 'moet een object zijn');
        for (var veld in x) {
          if (!Object.prototype.hasOwnProperty.call(x, veld)) continue;
          if (verboden(veld) || !Object.prototype.hasOwnProperty.call(s.velden, veld)) return nee(pad ? pad + '.' + veld : veld, 'onbekend veld');
        }
        for (var v in s.velden) {
          var p = pad ? pad + '.' + v : v;
          if (!Object.prototype.hasOwnProperty.call(x, v)) return nee(p, 'ontbreekt');
          var h = toets(s.velden[v], x[v], p, diepte + 1); if (h) return h;
        }
        return null;
      }
    }
    return nee(pad, 'schemafout');
  }

  // lengte van een tekst in UTF-8 zonder Buffer of TextEncoder (werkt overal)
  function utf8Lengte(t) {
    var n = 0;
    for (var i = 0; i < t.length; i++) {
      var c = t.charCodeAt(i);
      if (c < 0x80) n += 1;
      else if (c < 0x800) n += 2;
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < t.length) { n += 4; i++; }
      else n += 3;
    }
    return n;
  }

  // json: mag al gestringifyd zijn (scheelt een tweede keer)
  function controleer(stand, json) {
    var f = toets(SCHEMA, stand, '', 0);
    if (f) return f;
    var bytes = utf8Lengte(typeof json === 'string' ? json : JSON.stringify(stand));
    if (bytes > MAX_BYTES) return nee('', 'te groot');
    return { ok: true, bytes: bytes };
  }

  // ---------------------------------------------------------------- migreren

  // Neemt van een oude of onvolledige stand alles over wat past; de rest krijgt de waarde van leeg().
  // Een nieuwe versie zet hier haar stap (v1 → v2) vóór aanvullen.
  function aanvullen(s, x, standaard) {
    if (s.t === 'obj') {
      var uit = {};
      for (var v in s.velden) {
        var w = isObj(x) && Object.prototype.hasOwnProperty.call(x, v) ? x[v] : undefined;
        uit[v] = aanvullen(s.velden[v], w, standaard[v]);
      }
      return uit;
    }
    if (x === undefined) return standaard;
    return toets(s, x, '', 1) ? standaard : x;
  }

  function migreer(stand) {
    if (!isObj(stand)) return leeg();
    var x = stand;
    if (typeof x.v !== 'number' || x.v > VERSIE) x = Object.assign({}, x, { v: VERSIE });
    // v1 → v2: wie nog precies de oude beginwaarden van het geluid had (100/80/60%), begint nu op 60% per kanaal.
    // Een eigen keuze (elke andere waarde) blijft staan.
    if (x.v < 2) {
      var g = isObj(x.inst) ? x.inst.geluid : null;
      if (Array.isArray(g) && g.length === 3 && g[0] === GELUID_OUD[0] && g[1] === GELUID_OUD[1] && g[2] === GELUID_OUD[2]) {
        x = Object.assign({}, x, { inst: Object.assign({}, x.inst, { geluid: GELUID_START.slice() }) });
      }
      x = Object.assign({}, x, { v: 2 });
    }
    var uit = aanvullen(SCHEMA, x, leeg());
    uit.v = VERSIE;
    if (uit.log.length > 30) uit.log = uit.log.slice(-30);
    return uit;
  }

  return {
    VERSIE: VERSIE, GELUID_START: GELUID_START, MAX_BYTES: MAX_BYTES, STREEF_BYTES: STREEF_BYTES, MAX_DIEPTE: MAX_DIEPTE, SCHEMA: SCHEMA,
    leeg: leeg, controleer: controleer, migreer: migreer, utf8Lengte: utf8Lengte
  };
});
