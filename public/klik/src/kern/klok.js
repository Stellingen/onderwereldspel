/* kern/klok.js (M1-02, ontwerp 02 §3.4 en §3.6, advies 02-techniek/04 §3.4 en 09 §3.1).
 *
 * Eén klok voor het hele klikspel.
 *   OW.nu()              servertijd in ms: performance.timeOrigin + performance.now() + verschil. Date.now() alleen hier.
 *   OW.klok.zet(server, rondreis, ontvangen)
 *                        meting uit een API-antwoord (kop X-OW-Tijd); van de laatste vijf telt die met de kortste rondreis
 *   OW.klok.op(fn)       abonnee per tik (geeft een afmelder); geen setInterval buiten dit bestand
 *   OW.tot(eind, vorm)   <span data-tot="eind" data-vorm="klok">4:59</span> als Ruw, en een wekker op eind.
 *                        Vormen: klok (aftellen), sinds (optellen vanaf eind), tijd (14:32)
 *   OW.wekker(t)         OW.na() zodra OW.nu() ≥ t
 *   OW.cdBalk(begin, eind) style-attribuut voor een balk in CSS (transform: scaleX), zonder werk per seconde
 *   OW.klok.aftellers    de verzameling [data-tot]-knopen; vak.js vult hem na elk tekenen
 *   OW.klok.tik()        één tik (voor tests en de inhaalslag)
 *   Weergave (gedeeld/tijd.js): OW.tijd.duur(ms) voor een afteller ('4:05'), OW.tijd.duurWoorden(ms) voor een vaste duur
 *                        in een zin of op een knop ('7 min', '1 uur 10 min'; {grof: true}: '3 uur'), OW.tijd.klok(ms) ('14:32').
 *
 * Per tik gebeurt alleen: van elke afteller de tekst zetten als die anders is, kijken of een wekker afgaat, abonnees.
 * Eén setTimeout die op hele seconden van OW.nu() valt. Stil als het tabblad verborgen is en terwijl MG.bezig; daarna één
 * inhaalslag. Budget: ≤ 2 ms per tik (FEITEN §11.1); 100 aftellers ±0,2 ms.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const perf = w.performance;
  const basis = perf && typeof perf.timeOrigin === 'number' ? perf.timeOrigin : Date.now() - (perf ? perf.now() : 0);
  const lokaal = () => basis + perf.now();

  let verschil = 0;
  const monsters = [];               // {verschil, rondreis}
  OW.nu = () => lokaal() + verschil;

  const klok = OW.klok = {
    aftellers: new Set(),
    abonnees: new Set(),
    tikken: 0,
    laatsteTikMs: 0,
    // server: tijd van de server (ms) bij het antwoord; rondreis: ms van verzoek tot antwoord; ontvangen: lokaal moment
    zet(server, rondreis, ontvangen) {
      if (!Number.isFinite(server)) return;
      const bekend = Number.isFinite(rondreis) && rondreis >= 0;
      const op = Number.isFinite(ontvangen) ? ontvangen : lokaal();
      // zonder rondreis (opstartgegevens in de HTML) telt het monster het minst
      monsters.push({ verschil: server + (bekend ? rondreis / 2 : 0) - op, rondreis: bekend ? rondreis : 1e9 });
      if (monsters.length > 5) monsters.shift();
      let beste = monsters[0];
      for (const m of monsters) if (m.rondreis < beste.rondreis) beste = m;
      verschil = beste.verschil;
    },
    lokaal,
    op(fn) { klok.abonnees.add(fn); return () => klok.abonnees.delete(fn); },
    tik
  };

  // ---------------------------------------------------------------- weergave van een afteller
  const VORMEN = {
    klok: ms => OW.tijd.duur(ms),             // aftellen tot eind
    sinds: ms => OW.tijd.duur(-ms),           // optellen vanaf eind (hoe lang al)
    tijd: (ms, eind) => OW.tijd.klok(eind)    // kloktijd van eind: 14:32
  };
  function tekstVan(eind, vorm) {
    const f = VORMEN[vorm] || VORMEN.klok;
    return f(eind - OW.nu(), eind);
  }
  klok.tekstVan = tekstVan;

  OW.tot = function (eind, vorm) {
    eind = Math.round(+eind || 0);
    vorm = vorm || 'klok';
    if (eind > OW.nu()) OW.wekker(eind);
    return OW.ruw(`<span data-tot="${eind}" data-vorm="${OW.esc(vorm)}">${OW.esc(tekstVan(eind, vorm))}</span>`);
  };

  OW.cdBalk = function (begin, eind) {
    const duur = Math.max(1, eind - begin);
    const al = Math.min(duur, Math.max(0, OW.nu() - begin));
    return OW.ruw(`style="animation-duration:${Math.round(duur)}ms;animation-delay:-${Math.round(al)}ms"`);
  };

  // ---------------------------------------------------------------- wekkers (gesorteerd, vroegste vooraan)
  const wekkers = [];
  OW.wekker = function (t) {
    t = +t;
    if (!Number.isFinite(t)) return;
    let i = wekkers.length;
    while (i > 0 && wekkers[i - 1] > t) i--;
    if (wekkers[i - 1] === t) return;
    wekkers.splice(i, 0, t);
  };

  // ---------------------------------------------------------------- de tik
  let timer = 0;
  function bezigMetSpel() { return !!(w.MG && w.MG.bezig); }

  function tik() {
    const begin = perf.now();
    const nu = OW.nu();
    klok.tikken++;
    for (const el of klok.aftellers) {
      if (!el.isConnected) { klok.aftellers.delete(el); continue; }
      const t = tekstVan(+el.getAttribute('data-tot'), el.getAttribute('data-vorm'));
      const tk = el.firstChild;
      if (tk && tk.nodeType === 3 && !tk.nextSibling) { if (tk.nodeValue !== t) tk.nodeValue = t; }
      else if (el.textContent !== t) el.textContent = t;
    }
    let af = false;
    while (wekkers.length && wekkers[0] <= nu + 5) { wekkers.shift(); af = true; }
    if (af && OW.na) OW.na(false);
    for (const fn of klok.abonnees) {
      try { fn(nu); } catch (e) { OW.fout(e, 'klok'); }
    }
    klok.laatsteTikMs = perf.now() - begin;
  }

  function plan() {
    clearTimeout(timer);
    timer = 0;
    if (document.hidden || bezigMetSpel()) return;
    const wacht = 1000 - (OW.nu() % 1000) + 15;         // net na de hele seconde; een timer kan iets te vroeg afgaan
    timer = setTimeout(() => { timer = 0; tik(); plan(); }, wacht);
  }
  klok.start = function () { tik(); plan(); };
  // na een pauze (verborgen tabblad, minigame): één inhaalslag en weer op de seconde
  klok.verder = function () { if (!timer) { tik(); plan(); } };
  klok.stop = function () { clearTimeout(timer); timer = 0; };

  document.addEventListener('visibilitychange', () => { if (document.hidden) klok.stop(); else klok.verder(); });
})(globalThis);
