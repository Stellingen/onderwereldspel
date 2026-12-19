/* kern/morph.js (M1-02, ontwerp 02 §3.3, advies 02-techniek/04 §3.3): nieuwe HTML tegen de bestaande DOM leggen.
 *
 *   OW.morph(el, html)    de kinderen van el worden gelijk aan html; knopen die passen blijven staan
 *   OW.morph.knoop(a, b)  knoop a gelijk maken aan knoop b (attributen en kinderen)
 *   OW.morph.tel          {html, nieuw, weg}: hoe vaak er HTML geparst is en hoeveel knopen erbij of af gingen (tests)
 *
 * Passende knopen (zelfde soort en naam, en zelfde data-k) blijven staan, dus focus, selectie, scroll en een half
 * ingedrukte knop overleven een nieuwe tekening. Lijstitems met data-k worden op sleutel teruggevonden. Niet aangeraakt:
 *   - value en checked van het element met focus;
 *   - de kinderen van een element met data-vak (een binnenvak tekent zichzelf) of data-eigen (canvas, invoer);
 *   - aria-busy zolang de actielaag (kern/actie.js) de knop bezig houdt (el.__owBezig); anders volgt het de html, zodat een
 *     knop die in de html bezig was en daarna iets anders wordt, niet blijft draaien;
 *   - de tekst van een [data-tot] zolang eind en vorm gelijk blijven (die zet de klok).
 * `innerHTML =` staat alleen in dit bestand.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const tel = { html: 0, nieuw: 0, weg: 0 };
  const BEHOUD = new Set(['aria-busy']);

  function past(x, y) {
    if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) return false;
    if (x.nodeType !== 1) return true;
    return x.getAttribute('data-k') === y.getAttribute('data-k');
  }

  function attributen(x, y) {
    const actief = x === document.activeElement;
    const behoud = n => BEHOUD.has(n) && x.__owBezig;
    const ya = y.attributes;
    for (let i = 0; i < ya.length; i++) {
      const a = ya[i];
      if (behoud(a.name)) continue;
      if (actief && (a.name === 'value' || a.name === 'checked')) continue;
      if (x.getAttribute(a.name) !== a.value) x.setAttribute(a.name, a.value);
    }
    const xa = x.attributes;
    for (let i = xa.length - 1; i >= 0; i--) {
      const n = xa[i].name;
      if (behoud(n)) continue;
      if (!y.hasAttribute(n)) x.removeAttribute(n);
    }
    // de eigenschap volgt het attribuut niet vanzelf als de speler het veld al aanraakte
    if (!actief && (x.nodeName === 'INPUT' || x.nodeName === 'TEXTAREA' || x.nodeName === 'SELECT')) {
      if (x.nodeName === 'INPUT' && (x.type === 'checkbox' || x.type === 'radio')) {
        const c = y.hasAttribute('checked');
        if (x.checked !== c) x.checked = c;
      } else if (x.nodeName !== 'SELECT' && y.hasAttribute('value') && x.value !== y.getAttribute('value')) {
        x.value = y.getAttribute('value');
      }
    }
  }

  function werkBij(x, y) {
    if (x.nodeType !== 1) {
      if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue;
      return;
    }
    const tot = x.getAttribute('data-tot'), vorm = x.getAttribute('data-vorm');
    attributen(x, y);
    if (x.hasAttribute('data-vak') || x.hasAttribute('data-eigen')) return;
    if (tot !== null && y.hasAttribute('data-tot')) {
      // de klok zet de tekst elke seconde; alleen bij een ander eind of een andere vorm meteen de nieuwe tekst
      if (tot !== y.getAttribute('data-tot') || vorm !== y.getAttribute('data-vorm')) x.textContent = y.textContent;
      return;
    }
    kinderen(x, y);
  }

  function kinderen(a, b) {
    let x = a.firstChild;
    for (let y = b.firstChild, volg; y; y = volg) {
      volg = y.nextSibling;
      if (x && past(x, y)) { werkBij(x, y); x = x.nextSibling; continue; }
      const k = y.nodeType === 1 && y.getAttribute('data-k');
      let m = null;
      if (k) {
        for (let c = x; c; c = c.nextSibling) if (c.nodeType === 1 && c.getAttribute('data-k') === k && c.nodeName === y.nodeName) { m = c; break; }
      }
      if (m) { a.insertBefore(m, x); werkBij(m, y); }        // verplaatst: x blijft de volgende kandidaat
      else { a.insertBefore(y, x); tel.nieuw++; }              // nieuw: uit de template verplaatst
    }
    while (x) { const v = x.nextSibling; a.removeChild(x); tel.weg++; x = v; }
  }

  const sjabloon = document.createElement('template');
  function parse(html) {
    const t = sjabloon.cloneNode(false);
    t.innerHTML = html;
    tel.html++;
    return t.content;
  }

  function morph(el, html) {
    kinderen(el, typeof html === 'string' ? parse(html) : html);
  }
  morph.knoop = function (a, b) { werkBij(a, b); };
  morph.parse = parse;
  morph.tel = tel;
  OW.morph = morph;
})(globalThis);
