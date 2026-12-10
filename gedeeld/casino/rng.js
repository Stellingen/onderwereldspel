/*
 * gedeeld/casino/rng.js (pakket M4-01)
 * Het toeval van het casino (ontwerp 07 §4.2, advies 07-casino/09 §3.1 en §3.2).
 *
 * - Een bron is een functie die bij elke aanroep het volgende gehele getal van 32 bits geeft (0 tot en met 2³² − 1).
 *   De server gebruikt `hmacBron`: HMAC-SHA256(serverzaad als 32 bytes, "klant_zaad:nonce:blok"), 4 bytes per getal,
 *   big-endian, blok 0, 1, 2, … De eerste ronde heeft nonce 1.
 *   De rekenscripts en tests gebruiken `proefBron` (sfc32): snel en zaaibaar, NIET voor de server.
 * - `stroom(bron)` maakt daar de bouwstenen van die de motoren gebruiken, alleen met hele getallen:
 *     int(k)          0 ≤ x < k, met afwijzen (nooit modulo-scheef)
 *     kies(w, som)    index uit een lijst gehele gewichten: t = int(som), dan aflopen
 *     drempel(n, p)   int(n) < p, een kans van p op n
 *     schud(n, k)     gedeeltelijke Fisher-Yates op [0..n−1], de eerste k posities liggen vast
 *     schudLijst(a,k) idem op een bestaande lijst (in place)
 *     u52()           52 bits als BigInt: a · 2²⁰ + (b >>> 12)
 *     schoen(n)       luie schoen: trek() geeft positie k van een Fisher-Yates over n kaarten, één voor één
 * - SHA-256 en HMAC staan hier in gewone JavaScript, zodat de stroom in Node en in de browser synchroon en gelijk is.
 *
 * Geen klok, geen Math.random, geen globale staat. Draait in Node (CommonJS) en in de browser (OW.casino.rng).
 */
(function (wortel, maak) {
  'use strict';
  var mod = maak();
  if (typeof module === 'object' && module && module.exports) module.exports = mod;
  else {
    wortel.OW = wortel.OW || {};
    wortel.OW.casino = wortel.OW.casino || {};
    wortel.OW.casino.rng = mod;
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  var TWEE32 = 4294967296;

  function fout(code, tekst) {
    var e = new Error(tekst || code);
    e.code = code;
    return e;
  }

  // ---------------------------------------------------------------- SHA-256 (FIPS 180-4), op bytes
  var K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  // bytes: lijst of Uint8Array met waarden 0..255; geeft een Uint8Array van 32 bytes
  function sha256(bytes) {
    var n = bytes.length;
    var blokken = ((n + 9 + 63) >>> 6);
    var m = new Uint8Array(blokken * 64);
    for (var i = 0; i < n; i++) m[i] = bytes[i];
    m[n] = 0x80;
    // lengte in bits, big-endian, in de laatste 8 bytes (n < 2²⁹, dus de bovenste 4 bytes blijven 0)
    var bits = n * 8;
    var eind = m.length;
    m[eind - 4] = (bits >>> 24) & 255;
    m[eind - 3] = (bits >>> 16) & 255;
    m[eind - 2] = (bits >>> 8) & 255;
    m[eind - 1] = bits & 255;
    m[eind - 5] = Math.floor(n / 536870912) & 255;   // bits boven 2³²: n · 8 / 2³²

    var h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    var h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    var w = new Int32Array(64);
    for (var b = 0; b < blokken; b++) {
      var o = b * 64;
      for (var t = 0; t < 16; t++) {
        w[t] = (m[o + 4 * t] << 24) | (m[o + 4 * t + 1] << 16) | (m[o + 4 * t + 2] << 8) | m[o + 4 * t + 3];
      }
      for (t = 16; t < 64; t++) {
        var x = w[t - 15], y = w[t - 2];
        var s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
        var s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
      }
      var a = h0, bb = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (t = 0; t < 64; t++) {
        var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        var ch = (e & f) ^ (~e & g);
        var t1 = (h + S1 + ch + K[t] + w[t]) | 0;
        var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        var maj = (a & bb) ^ (a & c) ^ (bb & c);
        var t2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
      }
      h0 = (h0 + a) | 0; h1 = (h1 + bb) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
      h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
    }
    var uit = new Uint8Array(32);
    var hs = [h0, h1, h2, h3, h4, h5, h6, h7];
    for (i = 0; i < 8; i++) {
      uit[4 * i] = (hs[i] >>> 24) & 255;
      uit[4 * i + 1] = (hs[i] >>> 16) & 255;
      uit[4 * i + 2] = (hs[i] >>> 8) & 255;
      uit[4 * i + 3] = hs[i] & 255;
    }
    return uit;
  }

  function hmacSha256(sleutel, bericht) {
    var k = sleutel.length > 64 ? sha256(sleutel) : sleutel;
    var ip = new Uint8Array(64 + bericht.length);
    var op = new Uint8Array(64 + 32);
    for (var i = 0; i < 64; i++) {
      var kb = i < k.length ? k[i] : 0;
      ip[i] = kb ^ 0x36;
      op[i] = kb ^ 0x5c;
    }
    for (i = 0; i < bericht.length; i++) ip[64 + i] = bericht[i];
    var binnen = sha256(ip);
    for (i = 0; i < 32; i++) op[64 + i] = binnen[i];
    return sha256(op);
  }

  // UTF-8 van een tekst (zonder TextEncoder, zodat het overal gelijk is)
  function utf8(s) {
    var uit = [];
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
        var d = s.charCodeAt(i + 1);
        if (d >= 0xdc00 && d <= 0xdfff) { c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00); i++; }
      }
      if (c < 0x80) uit.push(c);
      else if (c < 0x800) uit.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) uit.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else uit.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return uit;
  }

  function vanHex(hex) {
    if (typeof hex !== 'string' || hex.length % 2 || /[^0-9a-f]/i.test(hex)) throw fout('zaad', 'geen geldige hex');
    var uit = new Uint8Array(hex.length / 2);
    for (var i = 0; i < uit.length; i++) uit[i] = parseInt(hex.substr(2 * i, 2), 16);
    return uit;
  }

  function naarHex(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
    return s;
  }

  // vingerafdruk van een serverzaad (64 hex-tekens): sha256 van de 32 ruwe bytes, in hex
  function zaadHash(serverZaadHex) {
    var z = vanHex(serverZaadHex);
    if (z.length !== 32) throw fout('zaad', 'serverzaad moet 32 bytes zijn');
    return naarHex(sha256(z));
  }

  // ---------------------------------------------------------------- bronnen

  // De stroom van de server: HMAC-SHA256(serverzaad, "klant_zaad:nonce:blok"), 8 getallen per blok, big-endian.
  function hmacBron(serverZaadHex, klantZaad, nonce) {
    var sleutel = vanHex(serverZaadHex);
    if (sleutel.length !== 32) throw fout('zaad', 'serverzaad moet 32 bytes zijn');
    if (!Number.isSafeInteger(nonce) || nonce < 0) throw fout('zaad', 'nonce moet een geheel getal ≥ 0 zijn');
    var blok = 0, pos = 8, buf = null;
    return function () {
      if (pos === 8) {
        buf = hmacSha256(sleutel, utf8(String(klantZaad) + ':' + nonce + ':' + blok));
        blok++;
        pos = 0;
      }
      var i = 4 * pos++;
      return ((buf[i] << 24) | (buf[i + 1] << 16) | (buf[i + 2] << 8) | buf[i + 3]) >>> 0;
    };
  }

  // Snelle zaaibare bron (sfc32) voor rekenscripts en tests. Niet voor de server.
  function proefBron(zaad) {
    var s = String(zaad);
    var h = 1779033703 ^ s.length;
    for (var i = 0; i < s.length; i++) {
      h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    function meng() {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      return (h ^= h >>> 16) >>> 0;
    }
    var a = meng(), b = meng(), c = meng(), d = meng();
    function volgende() {
      var t = (a + b) | 0;
      a = b ^ (b >>> 9);
      b = (c + (c << 3)) | 0;
      c = (c << 21) | (c >>> 11);
      d = (d + 1) | 0;
      t = (t + d) | 0;
      c = (c + t) | 0;
      return t >>> 0;
    }
    for (i = 0; i < 20; i++) volgende();
    return volgende;
  }

  // Een vaste lijst getallen als bron (tests): na het eind een fout, zodat een test die te veel trekt meteen faalt.
  function lijstBron(getallen) {
    var i = 0;
    return function () {
      if (i >= getallen.length) throw fout('bron_op', 'lijstbron is op');
      return getallen[i++] >>> 0;
    };
  }

  // ---------------------------------------------------------------- de stroom met hele getallen
  function stroom(bron) {
    if (typeof bron !== 'function') throw fout('bron', 'stroom heeft een bron nodig');
    var r = { geteld: 0 };

    r.getal = function () { r.geteld++; return bron(); };

    // 0 ≤ x < k met afwijzen: alleen getallen onder het grootste veelvoud van k tellen
    r.int = function (k) {
      if (!Number.isSafeInteger(k) || k < 1 || k > TWEE32) throw fout('int', 'int(k) met k = ' + k);
      if (k === 1) return 0;
      var grens = TWEE32 - (TWEE32 % k);
      for (;;) {
        var x = r.getal();
        if (x < grens) return x % k;
      }
    };

    r.kies = function (w, som) {
      var t = r.int(som);
      for (var i = 0; i < w.length; i++) {
        if (t < w[i]) return i;
        t -= w[i];
      }
      throw fout('kies', 'gewichten tellen niet op tot ' + som);
    };

    r.drempel = function (n, p) { return r.int(n) < p; };

    r.schudLijst = function (a, k) {
      var n = a.length;
      if (k > n) k = n;
      for (var i = 0; i < k; i++) {
        var j = i + r.int(n - i);
        var t = a[i]; a[i] = a[j]; a[j] = t;
      }
      return a;
    };

    r.schud = function (n, k) {
      var a = new Array(n);
      for (var i = 0; i < n; i++) a[i] = i;
      return r.schudLijst(a, k);
    };

    r.u52 = function () {
      var a = r.getal(), b = r.getal();
      return BigInt(a) * 1048576n + BigInt(b >>> 12);
    };

    // luie schoen: positie k is pas bekend als hij getrokken wordt; zelfde getallen als schud(n, …)
    r.schoen = function (n) {
      var a = null, k = 0;
      return {
        trek: function () {
          if (k >= n) throw fout('schoen_op', 'schoen is op');
          if (a === null) { a = new Int16Array(n); for (var i = 0; i < n; i++) a[i] = i; }
          var j = k + r.int(n - k);
          var t = a[k]; a[k] = a[j]; a[j] = t;
          return a[k++];
        },
        get getrokken() { return k; }
      };
    };

    return r;
  }

  // gemak: stroom van de server in één aanroep
  function serverStroom(serverZaadHex, klantZaad, nonce) {
    return stroom(hmacBron(serverZaadHex, klantZaad, nonce));
  }

  return {
    sha256: sha256,
    hmacSha256: hmacSha256,
    utf8: utf8,
    vanHex: vanHex,
    naarHex: naarHex,
    zaadHash: zaadHash,
    hmacBron: hmacBron,
    proefBron: proefBron,
    lijstBron: lijstBron,
    stroom: stroom,
    serverStroom: serverStroom,
    fout: fout
  };
});
