/* ui/teller.js (M1-20, ontwerp 03 §2.7 regel 5, advies 03-ui/06 §3.4): een getal dat naar zijn nieuwe waarde loopt.
 *
 *   OW.teller(el, naar, {opmaak, van})
 *       el     element met alleen een tekstknoop (die knoop wordt bijgewerkt, niets anders)
 *       naar   de nieuwe waarde (een getal; voor geld in centen)
 *       opmaak functie getal → tekst (standaard OW.geld.tekst)
 *       van    begin als er nog niets in beeld stond; zonder: springt meteen naar `naar`
 *       schaal 100 (standaard: centen, de duur hangt af van het aantal euro's) of 1 voor gewone getallen
 *   OW.teller.zet(el, waarde, opmaak)   zonder lopen (eerste keer tekenen)
 *   OW.teller.af()                      alle lopende tellers meteen naar hun eindwaarde (een nieuwe actie)
 *   OW.teller.stats                     {gestart, gesprongen, stappen}
 *
 * Loopt vanaf wat nu in beeld staat; een nieuwe wijziging tijdens het lopen gaat van de tussenwaarde verder. Omhoog
 * 350 tot 1200 ms naar grootte, omlaag in 250 ms. Bij minder beweging, een verborgen tabblad of zonder verschil springt
 * hij. Tijdens het lopen: tabelcijfers (.is-telt), de zichtbare knoop is voor de schermlezer verborgen en een tweelingknoop
 * (.vh) draagt meteen de eindwaarde; de uitslag zelf wordt nergens voorgelezen. Een stap leest geen layout.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const stats = { gestart: 0, gesprongen: 0, stappen: 0 };
  const lopend = new Set();

  const standaard = n => (OW.geld ? OW.geld.tekst(n, { soort: 'bezit' }) : String(Math.round(n)));

  function minderBeweging() {
    const html = document.documentElement;
    const b = html.getAttribute('data-beweging');
    if (b === 'weinig') return true;
    if (b === 'vol') return false;
    return !!(w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function tekstKnoop(el) {
    const k = el.firstChild;
    if (k && k.nodeType === 3 && !k.nextSibling) return k;
    const t = document.createTextNode('');
    el.replaceChildren(t);
    return t;
  }

  function schrijf(el, v, opmaak) {
    el.__toon = v;
    const t = (opmaak || el.__opmaak || standaard)(v);
    const k = tekstKnoop(el);
    if (k.nodeValue !== t) k.nodeValue = t;
  }

  function tweeling(el) {
    let t = el.__tweeling;
    if (!t || !t.isConnected) {
      t = document.createElement('span');
      t.className = 'vh';
      el.after(t);
      el.__tweeling = t;
    }
    return t;
  }

  function stop(el, eind) {
    if (el.__raf) { w.cancelAnimationFrame(el.__raf); el.__raf = 0; }
    lopend.delete(el);
    if (eind) {
      schrijf(el, el.__naar);
      el.classList.remove('is-telt');
      el.removeAttribute('aria-hidden');
      if (el.__tweeling) el.__tweeling.textContent = '';
    }
  }

  function zet(el, waarde, opmaak) {
    if (opmaak) el.__opmaak = opmaak;
    el.__naar = waarde;
    stop(el, false);
    schrijf(el, waarde);
    el.classList.remove('is-telt');
    el.removeAttribute('aria-hidden');
    if (el.__tweeling) el.__tweeling.textContent = '';
  }

  function teller(el, naar, opties) {
    if (!el) return;
    const o = opties || {};
    if (o.opmaak) el.__opmaak = o.opmaak;
    naar = +naar || 0;
    const van = typeof el.__toon === 'number' ? el.__toon : (typeof o.van === 'number' ? o.van : naar);
    el.__naar = naar;
    const d = Math.abs(naar - van);
    if (!d || minderBeweging() || document.hidden) { stats.gesprongen++; zet(el, naar); return; }
    stats.gestart++;
    if (el.__raf) w.cancelAnimationFrame(el.__raf);
    // geld in centen: de duur hangt af van het aantal euro's (o.schaal: 1 voor gewone getallen)
    if (o.schaal) el.__schaal = o.schaal;
    const schaal = el.__schaal || 100;
    const ms = naar < van ? 250 : Math.min(1200, 350 + 160 * Math.log10(1 + d / schaal));
    const t0 = w.performance.now();
    el.classList.add('is-telt');
    el.setAttribute('aria-hidden', 'true');
    tweeling(el).textContent = (el.__opmaak || standaard)(naar);
    lopend.add(el);
    const stap = t => {
      const p = Math.min(1, Math.max(0, (t - t0) / ms));
      const e = 1 - Math.pow(1 - p, 3);
      stats.stappen++;
      if (p >= 1) { el.__raf = 0; stop(el, true); return; }
      schrijf(el, Math.round(van + (naar - van) * e));
      el.__raf = w.requestAnimationFrame(stap);
    };
    el.__raf = w.requestAnimationFrame(stap);
  }

  teller.zet = zet;
  teller.af = () => { for (const el of Array.from(lopend)) stop(el, true); };
  teller.stats = stats;
  teller.minderBeweging = minderBeweging;
  OW.teller = teller;
})(globalThis);
