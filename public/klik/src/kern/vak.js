/* kern/vak.js (M1-02, ontwerp 02 §3.3, advies 02-techniek/04 §3.2).
 *
 * Een vak is een stuk scherm met een sleutelfunctie en een tekenfunctie. Na elke actie of gebeurtenis (OW.na()) loopt de
 * schil in het volgende frame alle sleutels langs en tekent alleen de vakken waarvan de sleutel anders is. Tekenen morpht
 * (kern/morph.js). Er draait niets dat de pagina opnieuw bouwt zonder dat er iets veranderde; de klok zet alleen de tekst
 * van aftellers.
 *
 *   OW.vak(el|naam, sleutel, teken)   teken geeft een string of Ruw (gemorpht) of een Node; geeft een opruimfunctie
 *   OW.tekst(el|naam, f)              textContent = f(); de tekst is zelf de sleutel
 *   OW.lijst(el|naam, items, idVan, sleutel, teken)   één knoop per id, volgorde met insertBefore; teken geeft één element
 *   OW.ververs()                      alle vakken langs (staat.js roept dit in het frame na OW.na())
 *   OW.vak.stats                      {rondes, getekend, sleutelMs} voor tests en budgetten
 *
 * Focus: verdwijnt bij het tekenen de knop met focus (Kopen wordt "Gekocht", een rij valt weg), dan valt de focus niet op
 * body maar gaat hij naar een zinnige plek in hetzelfde stuk scherm: een knop met dezelfde data-actie en data-arg, of hetzelfde
 * id; anders het eerste wat focus kan krijgen in het dichtstbijzijnde blijvende omhulsel; anders de kop van de pagina.
 *
 * Een naam is de waarde van data-vak="naam" binnen de wortel (de pagina of het document). Sleuteldelen zijn getallen,
 * strings of booleans (een object als sleutel is een stille fout en geeft een waarschuwing). Een tekenfunctie leest geen
 * layout. Een fout in één vak wordt gevangen en gemeld; de andere tekenen door. Na het tekenen verzamelt het vak zijn
 * [data-tot]-aftellers voor de klok. Vakken die niet meer in het document staan, vallen er bij de volgende ronde uit.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const vakken = [];                 // op volgorde van aanmelden: een buitenvak tekent vóór zijn binnenvakken
  const stats = { rondes: 0, getekend: 0, sleutelMs: 0, focusTerug: 0 };

  function zoekEl(v) {
    if (v.el && v.el.isConnected) return v.el;
    if (v.naam) {
      const wortel = v.wortel && v.wortel.isConnected ? v.wortel : document;
      const el = wortel.querySelector(`[data-vak="${CSS.escape(v.naam)}"]`);
      v.el = el;
      return el;
    }
    return null;
  }

  function maakSleutel(x) {
    if (Array.isArray(x)) {
      let s = '';
      for (let i = 0; i < x.length; i++) {
        const d = x[i];
        if (d !== null && typeof d === 'object') { console.warn('[OW] sleuteldeel is een object; gebruik getallen, strings of booleans'); }
        s += (i ? '\u0001' : '') + String(d);
      }
      return s;
    }
    if (x !== null && typeof x === 'object') console.warn('[OW] sleutel is een object; gebruik getallen, strings of booleans');
    return String(x);
  }

  function verzamelAftellers(el) {
    if (el.hasAttribute && el.hasAttribute('data-tot')) OW.klok.aftellers.add(el);
    const lijst = el.querySelectorAll ? el.querySelectorAll('[data-tot]') : [];
    for (let i = 0; i < lijst.length; i++) OW.klok.aftellers.add(lijst[i]);
  }

  function zet(el, uit) {
    if (uit instanceof Node) {
      if (el.firstChild !== uit || el.childNodes.length !== 1) el.replaceChildren(uit);
    } else {
      OW.morph(el, uit instanceof OW.Ruw ? uit.html : String(uit == null ? '' : uit));
    }
  }

  function meld(opties) {
    const v = Object.assign({ laatste: undefined, weg: false }, opties);
    if (typeof v.doel === 'string') v.naam = v.doel; else v.el = v.doel;
    vakken.push(v);
    if (OW.na) OW.na(false);
    return function opruimen() { v.weg = true; const i = vakken.indexOf(v); if (i >= 0) vakken.splice(i, 1); };
  }

  OW.vak = function (doel, sleutel, teken, opties) {
    return meld(Object.assign({ soort: 'vak', doel, sleutel, teken }, opties));
  };
  OW.tekst = function (doel, f, opties) {
    return meld(Object.assign({ soort: 'tekst', doel, sleutel: f, teken: null }, opties));
  };
  OW.lijst = function (doel, items, idVan, sleutel, teken, opties) {
    return meld(Object.assign({ soort: 'lijst', doel, items, idVan, sleutel, teken, knopen: new Map() }, opties));
  };

  function tekenLijst(v, el) {
    const items = typeof v.items === 'function' ? v.items() : v.items;
    const gezien = new Set();
    for (const item of items) gezien.add(String(v.idVan(item)));
    // eerst weghalen wat niet meer in de lijst staat: dan hoeven blijvende knopen (met focus) minder vaak te verhuizen
    for (const [id, r] of v.knopen) {
      if (!gezien.has(id)) { r.knoop.remove(); v.knopen.delete(id); }
    }
    let volgende = el.firstElementChild;
    for (const item of items) {
      const id = String(v.idVan(item));
      const k = maakSleutel(v.sleutel(item));
      let r = v.knopen.get(id);
      if (!r || !r.knoop.isConnected || r.knoop.parentNode !== el) {
        const frag = OW.morph.parse(String(v.teken(item)));
        const knoop = frag.firstElementChild;
        if (!knoop) continue;
        knoop.setAttribute('data-k', id);
        r = { knoop, k };
        v.knopen.set(id, r);
        stats.getekend++;
      } else if (r.k !== k) {
        const frag = OW.morph.parse(String(v.teken(item)));
        const nieuw = frag.firstElementChild;
        if (nieuw) { nieuw.setAttribute('data-k', id); OW.morph.knoop(r.knoop, nieuw); }
        r.k = k;
        r.nieuw = true;
        stats.getekend++;
      }
      if (r.knoop !== volgende) el.insertBefore(r.knoop, volgende);
      else volgende = volgende.nextElementSibling;
      if (r.nieuw !== false) { verzamelAftellers(r.knoop); r.nieuw = false; }
    }
  }

  // ---------------------------------------------------------------- focus terugzetten na een tekening
  const FOCUSBAAR = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  function focusVoor() {
    const a = document.activeElement;
    if (!a || a === document.body || a === document.documentElement) return null;
    const keten = [];
    for (let p = a.parentElement; p && p !== document.body; p = p.parentElement) keten.push(p);
    return { el: a, keten, actie: a.getAttribute('data-actie'), arg: a.getAttribute('data-arg'), id: a.id };
  }
  const zichtbaar = el => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  function focusNa(f) {
    if (!f || f.el.isConnected) return;
    const a = document.activeElement;
    if (a && a !== document.body && a !== document.documentElement) return;      // iets anders nam de focus al
    let plek = null;
    for (const p of f.keten) if (p.isConnected) { plek = p; break; }
    if (!plek) return;
    const zoek = sel => { for (const el of plek.querySelectorAll(sel)) if (zichtbaar(el)) return el; return null; };
    let doel = null;
    if (f.actie) doel = zoek(`[data-actie="${CSS.escape(f.actie)}"]${f.arg != null ? `[data-arg="${CSS.escape(f.arg)}"]` : ''}:not([disabled])`);
    if (!doel && f.id) { const el = document.getElementById(f.id); if (el && zichtbaar(el)) doel = el; }
    if (!doel) doel = zoek(FOCUSBAAR);
    if (!doel) {
      const kop = document.querySelector('#pagina h1');
      if (kop) { if (!kop.hasAttribute('tabindex')) kop.setAttribute('tabindex', '-1'); doel = kop; }
    }
    if (doel) { try { doel.focus({ preventScroll: true }); stats.focusTerug++; } catch (e) { /* niet focusbaar */ } }
  }

  OW.ververs = function () {
    const begin = w.performance.now();
    let sleutelTijd = 0;
    stats.rondes++;
    const focus = focusVoor();
    // een kopie: tekenen kan nieuwe vakken aanmelden (die komen in deze ronde nog mee) of oude opruimen
    for (let i = 0; i < vakken.length; i++) {
      const v = vakken[i];
      if (v.weg) continue;
      const el = zoekEl(v);
      if (!el) {
        if (!v.naam) { vakken.splice(i--, 1); }          // losgemaakt element: dit vak is weg
        continue;
      }
      try {
        const s0 = w.performance.now();
        if (v.soort === 'tekst') {
          const t = String(v.sleutel());
          sleutelTijd += w.performance.now() - s0;
          if (el.textContent !== t) { el.textContent = t; stats.getekend++; }
          continue;
        }
        if (v.soort === 'lijst') {
          tekenLijst(v, el);
          sleutelTijd += w.performance.now() - s0;
          continue;
        }
        const k = maakSleutel(v.sleutel());
        sleutelTijd += w.performance.now() - s0;
        if (k === v.laatste && v.el === el && v.getekendIn === el) continue;
        v.laatste = k;
        v.getekendIn = el;
        zet(el, v.teken());
        stats.getekend++;
        verzamelAftellers(el);
      } catch (e) {
        OW.fout(e, 'vak ' + (v.naam || (v.el && v.el.id) || ''));
      }
    }
    if (focus) focusNa(focus);
    stats.sleutelMs = sleutelTijd;
    stats.laatsteMs = w.performance.now() - begin;
  };
  OW.vak.stats = stats;
  OW.vak.alle = () => vakken.slice();
})(globalThis);
