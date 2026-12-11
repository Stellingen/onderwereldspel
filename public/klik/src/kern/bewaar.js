/* kern/bewaar.js (M1-02, ontwerp 02 §3.7, advies 02-techniek/04 §3.6 en 09 §3.5).
 *
 * S opslaan, alleen als hij echt anders is dan wat de server al heeft.
 *   OW.bewaar.later()   na een wijziging (OW.na() roept dit): 2 s na de laatste, uiterlijk 10 s na de eerste
 *   OW.bewaar.nu()      meteen (belangrijk moment)
 *   OW.bewaar.init({rev, apparaat, bekend})   bij het opstarten; bekend = JSON van de stand zoals de server hem heeft
 *   OW.bewaar.stop()    niet meer opslaan (ander apparaat of tabblad)
 *   OW.bewaar.lokaal(sleutel, waarde)  een voorkeur van dit apparaat in localStorage (waarde null: weg); de enige plek
 *                       die localStorage schrijft (geluid, casino). Geeft false als de opslag uit of vol is.
 *   OW.bewaar.rev = n   (of OW.bewaar.zetRev(n, bekend)) de server schreef zelf de stand (bijvoorbeeld POST /api/persoon) en
 *                       gaf rev n; bekend = JSON van die stand. Geen klad, geen herstart; wat S verder anders heeft, gaat
 *                       bij de volgende later() mee.
 *   OW.bewaar.stats     {verstuurd, overgeslagen, klad} voor tests
 *
 * Versturen: JSON.stringify(S) en vergelijken met het laatst verstuurde; gelijk = geen verzoek. Nooit tijdens een minigame
 * (MG.bezig), één verzoek tegelijk. POST /api/spel/bewaar {apparaat, rev_basis, stand} → {rev, nu}.
 * Mislukt het: opnieuw na 2, 4, 8 … tot 60 s; na 30 s de balk "Opslaan lukt even niet. Je voortgang staat veilig op dit
 * apparaat." Een andere rev op de server (409 rev): de server wint en S wordt zijn stand.
 * Verborgen tabblad en pagehide: meteen met keepalive, en dan (alleen dan, of als opslaan steeds mislukt) een klad in
 * localStorage `ow_klad`, gemeten; boven 3 ms een waarschuwing. Bij het opstarten gaat een klad met rev_basis gelijk aan
 * de rev van de server eerst; anders wint de server.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const KLAD = 'ow_klad';
  const NA_LAATSTE = 2000, NA_EERSTE = 10000, BALK_NA = 30000, MAX_WACHT = 60000;
  const BALK_TEKST = 'Opslaan lukt even niet. Je voortgang staat veilig op dit apparaat.';

  let rev = 0, apparaat = null, laatst = null;
  let eerste = 0, timer = 0, bezig = false, nogEens = false;
  let misluktSinds = 0, wacht = 0, balkAan = false, gestopt = false;
  const stats = { verstuurd: 0, overgeslagen: 0, klad: 0, kladMs: 0 };

  const lokaal = () => OW.klok.lokaal();
  const spelBezig = () => !!(w.MG && w.MG.bezig);

  function later() {
    if (!w.S || gestopt) return;
    const nu = lokaal();
    if (!eerste) eerste = nu;
    clearTimeout(timer);
    timer = setTimeout(verstuur, Math.max(0, Math.min(NA_LAATSTE, eerste + NA_EERSTE - nu)));
  }

  function schrijfKlad(j) {
    const begin = w.performance.now();
    try { w.localStorage.setItem(KLAD, JSON.stringify({ rev_basis: rev, stand: j })); stats.klad++; } catch (e) { /* vol of uit */ }
    const ms = w.performance.now() - begin;
    stats.kladMs = ms;
    if (ms > 3) console.warn('[OW] traag opslaan in localStorage', Math.round(ms * 10) / 10, 'ms', j.length, 'tekens');
  }
  function wisKlad() { try { w.localStorage.removeItem(KLAD); } catch (e) { /* uit */ } }

  async function verstuur() {
    clearTimeout(timer);
    timer = 0;
    eerste = 0;
    if (!w.S || gestopt) return;
    if (spelBezig()) { timer = setTimeout(verstuur, NA_LAATSTE); return; }
    if (bezig) { nogEens = true; return; }
    const j = JSON.stringify(w.S);
    if (j === laatst) { stats.overgeslagen++; return; }
    const c = OW.standSchema.controleer(w.S, j);
    if (!c.ok) { OW.fout(new Error(`stand klopt niet: ${c.pad} ${c.reden}`), 'bewaar'); laatst = j; return; }
    bezig = true;
    stats.verstuurd++;
    try {
      const a = await OW.api.post('/api/spel/bewaar', { apparaat, rev_basis: rev, stand: w.S }, { opdracht: false, opnieuw: false });
      rev = a.rev;
      laatst = j;
      misluktSinds = 0; wacht = 0;
      OW.na(false);                                   // wie de rev toont, ziet hem meteen
      if (balkAan) { balkAan = false; OW.balk(null); }
    } catch (e) {
      if (e.status === 409 && e.code === 'rev' && e.lijf) {
        // de server heeft een nieuwere stand (ander tabblad of apparaat): die wint
        rev = e.lijf.rev;
        w.S = OW.standSchema.migreer(e.lijf.stand);
        laatst = JSON.stringify(w.S);
        OW.na(false);
      } else if (e.status === 409 || e.status === 401) {
        gestopt = e.code === 'ander_apparaat' || e.status === 401;
      } else if (e.status >= 400 && e.status < 500) {
        OW.fout(e, 'bewaar');
        laatst = j;                                   // niet blijven proberen met iets wat de server weigert
      } else {
        const nu = lokaal();
        if (!misluktSinds) misluktSinds = nu;
        wacht = Math.min(MAX_WACHT, wacht ? wacht * 2 : 2000);
        if (nu - misluktSinds >= BALK_NA && !balkAan) { balkAan = true; OW.balk(BALK_TEKST); schrijfKlad(j); }
        timer = setTimeout(verstuur, wacht);
      }
    } finally {
      bezig = false;
      if (nogEens) { nogEens = false; later(); }
    }
  }

  // tabblad verborgen of weg: meteen, met keepalive (S is hooguit 64 KB, dat past)
  function sluit() {
    if (!w.S || gestopt || spelBezig()) return;
    const j = JSON.stringify(w.S);
    if (j === laatst) return;
    schrijfKlad(j);
    clearTimeout(timer); timer = 0; eerste = 0;
    stats.verstuurd++;
    OW.api.post('/api/spel/bewaar', { apparaat, rev_basis: rev, stand: w.S }, { opdracht: false, keepalive: true })
      .then(a => { rev = a.rev; laatst = j; wisKlad(); }, () => { /* de klad blijft staan */ });
  }

  document.addEventListener('visibilitychange', () => { if (document.hidden) sluit(); });
  w.addEventListener('pagehide', sluit);

  function zetRev(n, bekend) {
    if (!Number.isInteger(n) || n < 0) throw new Error('bewaar: rev moet een heel getal zijn');
    rev = n;
    if (typeof bekend === 'string') laatst = bekend;
  }

  OW.bewaar = {
    stats,
    later,
    nu: verstuur,
    get rev() { return rev; },
    set rev(n) { zetRev(n); },
    lokaal(sleutel, waarde) {
      try {
        if (waarde == null) w.localStorage.removeItem(sleutel);
        else w.localStorage.setItem(sleutel, typeof waarde === 'string' ? waarde : JSON.stringify(waarde));
        return true;
      } catch (e) { return false; }
    },
    zetRev,
    stop() { gestopt = true; clearTimeout(timer); timer = 0; },
    init(o) {
      rev = o.rev | 0;
      apparaat = o.apparaat || null;
      laatst = typeof o.bekend === 'string' ? o.bekend : null;
      // een klad van de vorige keer: alleen als de server sindsdien niets nieuws kreeg
      let klad = null;
      try { klad = JSON.parse(w.localStorage.getItem(KLAD) || 'null'); } catch (e) { klad = null; }
      if (klad && klad.rev_basis === rev && typeof klad.stand === 'string' && klad.stand !== laatst) {
        try { w.S = OW.standSchema.migreer(JSON.parse(klad.stand)); later(); } catch (e) { /* kapot: server wint */ }
      }
      if (klad) wisKlad();
    }
  };
})(globalThis);
