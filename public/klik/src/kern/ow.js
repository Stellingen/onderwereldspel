/* kern/ow.js (M1-02, ontwerp 02 §2.2 en §3.3): het eerste bestand van de bundel `kern`.
 *
 * Zet de ene globale naamruimte OW neer. Nieuwe code maakt verder alleen S, T en MG globaal (FEITEN §12); elk bestand is
 * een IIFE. Hier staan de kleine gereedschappen die elk ander bestand nodig heeft:
 *
 *   OW.h`…${x}…`         HTML met escapen; geeft een Ruw terug. Lijsten worden aan elkaar gezet, Ruw blijft ruw.
 *   OW.ruw(html)         ruwe HTML, alleen voor tekst die al veilig is
 *   OW.esc(x)            tekst voor in HTML of een attribuut
 *   OW.fout(e, waar)     fout vastleggen (console en OW.fouten); een fout tijdens het opstarten toont de noodmelding
 *   OW.melding(t, soort) korte melding onderin (de schil-UI van M1-20 vervangt de weergave)
 *   OW.balk(t, knop)     vaste balk bovenaan (opslaan lukt niet, ander apparaat); null haalt hem weg
 *   OW.yield()           even teruggeven aan de browser (scheduler.yield of setTimeout 0)
 */
(function (w) {
  'use strict';
  const OW = w.OW = w.OW || {};

  // ---------------------------------------------------------------- HTML met escapen
  class Ruw {
    constructor(html) { this.html = String(html); }
    toString() { return this.html; }
  }
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = x => (x == null || x === false ? '' : String(x).replace(/[&<>"']/g, c => ESC[c]));
  function stuk(x) {
    if (x instanceof Ruw) return x.html;
    if (Array.isArray(x)) { let s = ''; for (const y of x) s += stuk(y); return s; }
    return esc(x);
  }
  OW.Ruw = Ruw;
  OW.ruw = html => (html instanceof Ruw ? html : new Ruw(html));
  OW.esc = esc;
  OW.h = function (delen, ...waarden) {
    let s = delen[0];
    for (let i = 0; i < waarden.length; i++) s += stuk(waarden[i]) + delen[i + 1];
    return new Ruw(s);
  };

  // ---------------------------------------------------------------- fouten
  OW.fouten = [];
  OW.fout = function (e, waar) {
    const tekst = (e && (e.stack || e.message)) || String(e);
    if (OW.fouten.length < 50) OW.fouten.push({ waar: waar || '', tekst: String(tekst).slice(0, 2000) });
    try { console.error('[OW]', waar || '', e); } catch (x) { /* geen console */ }
    if (!OW.gestart) toonOpstartfout();
  };
  function toonOpstartfout() {
    const el = document.getElementById('opstartfout');
    if (el) el.classList.add('aan');
  }
  OW.toonOpstartfout = toonOpstartfout;
  w.addEventListener('error', e => OW.fout(e.error || e.message, 'venster'));
  w.addEventListener('unhandledrejection', e => OW.fout(e.reason, 'belofte'));

  // ---------------------------------------------------------------- melding en balk (eenvoudig; M1-20 maakt de echte)
  OW.melding = function (tekst, soort) {
    const doos = document.getElementById('meldingen');
    if (!doos || !tekst) return;
    const p = document.createElement('p');
    p.className = 'melding melding--' + (soort || 'info');
    p.textContent = tekst;
    doos.append(p);
    while (doos.childElementCount > 3) doos.firstElementChild.remove();
    setTimeout(() => p.remove(), 5000);
  };

  // knop: {tekst, actie, arg} (een gewone data-actie, dus via de actielaag)
  OW.balk = function (tekst, knop) {
    const el = document.getElementById('balk');
    if (!el) return;
    if (!tekst) { el.hidden = true; el.textContent = ''; return; }
    const html = OW.h`<span>${tekst}</span>${knop ? OW.h` <button type="button" class="knop" data-actie="${knop.actie}" data-arg="${knop.arg || ''}">${knop.tekst}</button>` : ''}`;
    if (OW.morph) OW.morph(el, html.html); else el.textContent = tekst;
    el.hidden = false;
  };

  OW.yield = () => (w.scheduler && typeof w.scheduler.yield === 'function' ? w.scheduler.yield() : new Promise(r => setTimeout(r, 0)));
})(globalThis);
