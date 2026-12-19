/* kern/api.js (M1-02, ontwerp 02 §3.2, §3.6, §3.8 en §8.1).
 *
 *   OW.api.get(url)                    → JSON
 *   OW.api.post(url, lijf, opties)     → JSON. Voegt een ULID als `opdracht` toe (tenzij opties.opdracht === false of het
 *                                        lijf er al een heeft) en stuurt X-OW: 1. Geen antwoord (netwerk, 502/503/504):
 *                                        opnieuw met dezelfde sleutel na 0,5, 1, 2, 4 … s plus tot 30% willekeurig, tot 30 s.
 *                                        opties.keepalive: fetch met keepalive (bij het sluiten van het tabblad), één poging.
 *   OW.api.Fout                        fout met {status, code, fout}; fout is een tekst voor de speler
 *   OW.ulid()                          26 tekens, tijd uit OW.nu()
 *
 * Elk antwoord: de kop X-OW-Tijd zet de klok gelijk; zit er tegoed of bronnen in, dan neemt OW.tegoed.neem het over (de
 * enige plek die T schrijft). 401: naar inloggen. 409 ander_apparaat: de balk "Je speelt op een ander apparaat verder."
 * 409 beheer: de pagina herlaadt.
 */
(function (w) {
  'use strict';
  const OW = w.OW;

  // ---------------------------------------------------------------- ULID (Crockford base32: 10 tekens tijd, 16 willekeurig)
  const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  OW.ulid = function () {
    let t = Math.floor(OW.nu());
    let tijd = '';
    for (let i = 0; i < 10; i++) { tijd = B32[t % 32] + tijd; t = Math.floor(t / 32); }
    const r = new Uint8Array(16);
    w.crypto.getRandomValues(r);
    let rest = '';
    for (let i = 0; i < 16; i++) rest += B32[r[i] & 31];
    return tijd + rest;
  };

  class Fout extends Error {
    constructor(status, code, tekst, lijf) {
      super(tekst || 'Er ging iets mis. Probeer het nog eens.');
      this.name = 'ApiFout';
      this.status = status; this.code = code || null; this.fout = this.message; this.lijf = lijf || null;
    }
  }

  const slaap = ms => new Promise(r => setTimeout(r, ms));
  const OPNIEUW = new Set([502, 503, 504]);
  const MAX_MS = 30000;

  let misluktOpRij = 0;
  const api = OW.api = { Fout, stats: { verzoeken: 0, opnieuw: 0 } };

  async function verzoek(methode, url, lijf, opties) {
    opties = opties || {};
    const kop = { 'Accept': 'application/json' };
    let body;
    if (methode !== 'GET') {
      kop['X-OW'] = '1';
      if (lijf !== undefined) {
        kop['Content-Type'] = 'application/json';
        body = JSON.stringify(lijf);
      }
    }
    const begin = OW.klok.lokaal();
    let poging = 0;
    for (;;) {
      const start = OW.klok.lokaal();
      let r;
      try {
        api.stats.verzoeken++;
        r = await fetch(url, { method: methode, headers: kop, body, credentials: 'same-origin', cache: 'no-store', keepalive: !!opties.keepalive });
      } catch (e) {
        r = null;
      }
      const ontvangen = OW.klok.lokaal();
      if (r && !OPNIEUW.has(r.status)) {
        misluktOpRij = 0;
        const t = +r.headers.get('x-ow-tijd');
        if (t) OW.klok.zet(t, ontvangen - start, ontvangen);
        return verwerk(r);
      }
      misluktOpRij++;
      if (misluktOpRij >= 3 && OW.offline) OW.offline(true);
      if (opties.keepalive || OW.klok.lokaal() - begin > MAX_MS || opties.opnieuw === false) {
        throw new Fout(r ? r.status : 0, 'geen_verbinding', 'Geen verbinding. Probeer het zo nog eens.');
      }
      const ms = 500 * Math.pow(2, poging++);
      api.stats.opnieuw++;
      await slaap(Math.min(ms, 8000) * (1 + Math.random() * 0.3));
    }
  }

  async function verwerk(r) {
    let lijf = null;
    const type = r.headers.get('content-type') || '';
    if (r.status !== 204 && /json/.test(type)) { try { lijf = await r.json(); } catch (e) { lijf = null; } }
    if (r.ok) {
      if (lijf && typeof lijf === 'object' && OW.tegoed) OW.tegoed.neem(lijf);
      if (OW.offline) OW.offline(false);
      return lijf;
    }
    const code = lijf && lijf.code;
    if (r.status === 401) {
      const terug = location.pathname.startsWith('/game') ? location.pathname : '/game';
      location.assign('/inloggen?terug=' + encodeURIComponent(terug));
    } else if (r.status === 409 && code === 'ander_apparaat') {
      if (OW.anderApparaat) OW.anderApparaat();
    } else if (r.status === 409 && code === 'beheer') {
      location.reload();
    }
    throw new Fout(r.status, code, lijf && lijf.fout, lijf);
  }

  api.get = (url, opties) => verzoek('GET', url, undefined, opties);
  // OW.api.naPost(fn): fn(url, antwoord) na elke geslaagde POST (bijvoorbeeld Mo die opnieuw kijkt wat er klaar is)
  const naPost = new Set();
  api.naPost = fn => { naPost.add(fn); return () => naPost.delete(fn); };
  api.post = function (url, lijf, opties) {
    opties = opties || {};
    let b = lijf;
    if (opties.opdracht !== false && (!b || !b.opdracht)) b = Object.assign({}, b, { opdracht: OW.ulid() });
    return verzoek('POST', url, b, opties).then(a => {
      for (const fn of naPost) { try { fn(url, a); } catch (e) { if (OW.fout) OW.fout(e, 'naPost'); } }
      return a;
    });
  };
})(globalThis);
