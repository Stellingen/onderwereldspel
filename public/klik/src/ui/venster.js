/* ui/venster.js (M1-20, ontwerp 03 §5 "Blad", advies 03-ui/07 T-18 tot T-21): één venster voor alles wat de pagina
 * blokkeert, op <dialog> met showModal().
 *
 *   OW.venster({ titel, uitleg, inhoud, knoppen, vorm, opener, veilig, kop, klasse, bijSluiten, bijOpen })
 *       titel      kop van het venster (h2, aria-labelledby)
 *       uitleg     één zin onder de kop (aria-describedby)
 *       inhoud     Ruw of html-tekst, een Node, of een functie (doos) die de inhoud zelf vult
 *       knoppen    [{ tekst, soort: 'hoofd'|'stil'|'gevaar'|'geld', doe(v), actie, arg, blijf }] onderin; zonder blijf
 *                  sluit een knop het venster na doe(). actie/arg: een gewone data-actie (kern/actie.js)
 *       vorm       'blad' (standaard: van onderen op de telefoon, paneel rechts op de computer), 'midden' (vraag),
 *                  'moment' (groot moment: schermvullend, één tik sluit)
 *       opener     het element dat het venster opende; krijgt de focus terug (anders de h1 van de pagina)
 *       veilig     index van de knop die bij openen de focus krijgt (een vraag met risico: de veilige keuze);
 *                  zonder: de kop
 *       kop        extra Ruw in de kopregel (bijvoorbeeld "Alles gelezen")
 *   → { el, doos, sluit() }
 *   OW.venster.open        het bovenste open venster of null
 *   OW.moment({ titel, kop, tekst, beloning, knop, doe, bijSluiten })   groot moment (promotie): kaart met je personage;
 *                          kop staat klein boven de titel
 *
 * Gedrag: de rest van de pagina is inert (showModal); Tab blijft in het venster en loopt rond; Escape en de sluitknop
 * sluiten; een tik op de donkere achtergrond ook (niet bij een vraag). Sluiten geeft meteen de focus terug: niets wacht
 * op een animatie. Binnenkomen beweegt alleen met transform en opacity (css 20-schil/blad.css).
 *
 * Snel openen (afwerkronde 2): showModal() maakt de hele pagina inert en dat kost een volledige stijlberekening (bij een
 * 4 × trage telefoon 90 tot 330 ms, gemeten op Start en Klussen). Daarom gaat het venster eerst open met show(): het blad
 * staat er in het eerstvolgende beeld. Direct na dat beeld wordt het modaal (close + showModal in één taak, zonder beeld
 * ertussen, dus zonder flits); de focus blijft waar hij stond.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  let volg = 0;
  const open = [];

  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);

  function focusbaar(root) {
    return Array.from(root.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'))
      .filter(el => !el.closest('[hidden]') && el.getClientRects().length);
  }

  function terugNaar(opener) {
    if (opener && opener.isConnected && typeof opener.focus === 'function' && !opener.closest('[inert]')) { opener.focus({ preventScroll: true }); return; }
    const kop = document.querySelector('#pagina h1');
    if (kop) { if (!kop.hasAttribute('tabindex')) kop.setAttribute('tabindex', '-1'); kop.focus({ preventScroll: true }); return; }
    const p = document.getElementById('pagina');
    if (p) p.focus({ preventScroll: true });
  }

  function venster(o) {
    o = o || {};
    const id = 'v' + (++volg);
    const vorm = o.vorm === 'midden' || o.vorm === 'moment' ? o.vorm : 'blad';
    const d = document.createElement('dialog');
    d.className = 'blad blad--' + vorm + (o.klasse ? ' ' + o.klasse : '');
    d.setAttribute('aria-labelledby', id + '-t');
    if (o.uitleg) d.setAttribute('aria-describedby', id + '-u');
    const knoppen = o.knoppen || [];
    OW.morph(d, h`<div class="blad__kop">
        <div class="blad__titels"><h2 id="${id}-t" tabindex="-1">${o.titel || ''}</h2>${o.uitleg ? h`<p id="${id}-u" class="blad__uitleg">${o.uitleg}</p>` : ''}</div>
        ${o.kop || ''}
        ${vorm === 'moment' ? '' : h`<button type="button" class="knop knop--stil knop--icoon" data-sluit aria-label="Sluiten">${ico('kruis')}</button>`}
      </div>
      <div class="blad__inhoud"></div>
      ${knoppen.length ? h`<div class="blad__voet">${knoppen.map((k, i) => h`<button type="button" class="knop${k.soort ? ' knop--' + k.soort : ''}${vorm === 'moment' ? ' knop--groot' : ''}" data-knop="${i}"${k.actie ? h` data-actie="${k.actie}" data-arg="${k.arg || ''}"` : ''}>${k.tekst}</button>`)}</div>` : ''}`.html);
    const doos = d.querySelector('.blad__inhoud');
    const inh = o.inhoud;
    if (typeof inh === 'function') inh(doos);
    else if (inh instanceof w.Node) doos.append(inh);
    else if (inh != null) OW.morph(doos, inh instanceof OW.Ruw ? inh.html : String(inh));
    if (!doos.firstChild) doos.hidden = true;

    const opener = o.opener || document.activeElement;
    let dicht = false;
    const api = { el: d, doos, sluit };

    function sluit() {
      if (dicht) return;
      dicht = true;
      const i = open.indexOf(api);
      if (i >= 0) open.splice(i, 1);
      try { if (d.open) d.close(); } catch (e) { /* al dicht */ }
      d.remove();
      terugNaar(opener);
      if (o.bijSluiten) { try { o.bijSluiten(api); } catch (e) { OW.fout(e, 'venster sluiten'); } }
      if (OW.na) OW.na(false);
    }

    d.addEventListener('cancel', e => { e.preventDefault(); sluit(); });
    d.addEventListener('click', e => {
      const t = e.target;
      if (t.closest('[data-sluit]')) { sluit(); return; }
      const k = t.closest('[data-knop]');
      if (k && d.contains(k)) {
        const def = knoppen[+k.getAttribute('data-knop')];
        if (def && def.doe) { try { def.doe(api, k); } catch (f) { OW.fout(f, 'venster knop'); } }
        if (def && !def.blijf) { sluit(); tikSchild(); }
        return;
      }
      // tik op de donkere achtergrond: de dialog zelf, buiten zijn kader
      if (t === d && vorm !== 'midden') {
        const r = d.getBoundingClientRect();
        if (vorm === 'moment' || e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) sluit();
      } else if (vorm === 'moment' && !t.closest('a,button,input,select,textarea')) sluit();
    });
    // focus blijft in het venster: Tab loopt rond
    d.addEventListener('keydown', e => {
      if (e.code !== 'Tab' && e.key !== 'Tab') return;
      const lijst = focusbaar(d);
      if (!lijst.length) { e.preventDefault(); return; }
      const eerste = lijst[0], laatste = lijst[lijst.length - 1];
      const nu = document.activeElement;
      if (e.shiftKey && (nu === eerste || !d.contains(nu) || nu === d.querySelector('h2'))) { e.preventDefault(); laatste.focus(); }
      else if (!e.shiftKey && (nu === laatste || !d.contains(nu))) { e.preventDefault(); eerste.focus(); }
    });

    // eerst alleen zichtbaar: het attribuut open (show() en focus() dwingen allebei meteen een stijlberekening af)
    d.classList.add('blad--eerst');
    d.setAttribute('open', '');
    document.body.append(d);
    open.push(api);
    const knop = typeof o.veilig === 'number' ? d.querySelector(`[data-knop="${o.veilig}"]`) : null;
    const focusDoel = knop || (vorm === 'moment' && d.querySelector('[data-knop="0"]')) || d.querySelector('h2');
    // na het beeld: modaal maken (inert, Escape, top layer) en de focus in het venster
    let modaalGedaan = false;
    // tot het venster modaal is, vuurt Escape geen cancel (de focus staat dan nog buiten het venster): toch meteen sluiten,
    // anders valt een snelle Escape na het openen weg (gemist op een trage telefoon, en in schil-ui.test.js)
    const vroegEsc = e => {
      if (e.key !== 'Escape' || modaalGedaan || dicht || open[open.length - 1] !== api) return;
      e.preventDefault();
      sluit();
    };
    document.addEventListener('keydown', vroegEsc, true);
    const modaal = () => {
      document.removeEventListener('keydown', vroegEsc, true);
      if (modaalGedaan || dicht || !d.isConnected) return;
      modaalGedaan = true;
      const f = document.activeElement;                 // zette bijOpen of de pagina de focus al in het venster?
      try { d.close(); d.showModal(); } catch (e) { /* blijft gewoon open */ }
      d.classList.remove('blad--eerst');
      ((f && f !== d && d.contains(f)) ? f : focusDoel).focus({ preventScroll: true });
    };
    api.modaal = modaal;
    if (w.requestAnimationFrame) w.requestAnimationFrame(() => setTimeout(modaal, 0)); else setTimeout(modaal, 0);
    if (o.bijOpen) { try { o.bijOpen(api); } catch (e) { OW.fout(e, 'venster openen'); } }
    return api;
  }

  Object.defineProperty(venster, 'open', { get: () => open[open.length - 1] || null });
  venster.sluitAlles = () => { for (const v of open.slice().reverse()) v.sluit(); };
  OW.venster = venster;
  // Na een knop die het blad sluit: een korte doorzichtige laag over alles, zodat de tweede tik van een dubbele tik niet op
  // wat eronder ligt valt (de tabbalk zit precies onder de knoppen van een blad; hertest punt 11)
  const SCHILD_MS = 650;
  function tikSchild(ms) {
    const el = document.createElement('div');
    el.className = 'tik-schild';
    el.setAttribute('aria-hidden', 'true');
    document.body.append(el);
    setTimeout(() => el.remove(), ms || SCHILD_MS);
  }
  venster.tikSchild = tikSchild;

  // ---------------------------------------------------------------- groot moment (trede 3: promotie, eerste keer VIP)
  OW.moment = function (m) {
    m = m || {};
    return venster({
      vorm: 'moment', titel: m.titel, uitleg: m.kop, opener: m.opener,
      inhoud: doos => {
        OW.morph(doos, h`<div class="moment">
          <canvas class="moment__persoon" width="1" height="1" aria-hidden="true"></canvas>
          ${m.tekst ? h`<p class="moment__tekst">${m.tekst}</p>` : ''}
          ${m.beloning ? h`<p class="moment__beloning">${m.beloning}</p>` : ''}
        </div>`.html);
        const doek = doos.querySelector('canvas');
        // een trap ouder (B4): het oude gezicht gaat rustig over in het nieuwe (ui/man-kiezer.js, OW.manLeeftijd)
        if (m.ouder && OW.manLeeftijd && OW.manLeeftijd(doek, Object.assign({ maat: 260 }, m.ouder))) { /* het toneel tekent */ }
        else if (OW.schil && OW.schil.tekenPersoon) OW.schil.tekenPersoon(doek, { beeld: 'heel', maat: 260 });
        else doek.hidden = true;
      },
      knoppen: [{ tekst: m.knop || 'Verder', soort: 'hoofd', doe: m.doe }],
      bijSluiten: m.bijSluiten
    });
  };
})(globalThis);
