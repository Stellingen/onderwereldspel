/* kern/actie.js (M1-02, ontwerp 02 §3.2 en §3.10, advies 02-techniek/04 §3.5).
 *
 * Alle wijzigingen gaan via een actie met een naam. Knoppen dragen data-actie="naam" en data-arg="…"; links naar een
 * pagina van het spel data-nav. Eén luisteraar per soort gebeurtenis op document (click, input, change, submit, keydown)
 * zoekt het dichtstbijzijnde element; geen luisteraar per knop, geen inline handler, geen eval.
 * `click` op pagina's; pointerdown alleen binnen een minigame (MG). Op een telefoon start een veeg anders een klus.
 *
 *   OW.actie(naam, fn)        fn(arg, el, e) mag async zijn; geeft een afmelder. Per naam loopt één actie tegelijk (dubbel
 *                             tikken telt één keer). Meteen in dezelfde handler: aria-busy op de knop (zichtbaar via CSS),
 *                             daarna fn. Fouten: de tekst van de server, anders "Er ging iets mis. Probeer het nog eens.";
 *                             daarna altijd OW.na().
 *   OW.doe(naam, arg)         een actie zonder knop starten
 *   OW.brug(naam, object)     voor data-doe="act.crime('x')" (overgezette oude code): alleen functies onder deze namen,
 *                             alleen letterlijke argumenten (strings, getallen, true, false, null)
 *   data-doe-<soort>="…"      dezelfde brug voor input, change, submit en keydown; data-actie-<soort>="naam" idem met een actie
 *
 *   OW.klik(fn)               fn(e) bij elke klik op het document, vóór data-actie en data-nav (bijvoorbeeld iets
 *                             onthouden voor de pagina waar een link heen gaat); geeft een afmelder. Geen eigen
 *                             document.addEventListener('click', ...).
 *   OW.toets(fn)              fn(e) bij elke keydown op het document (na data-actie-keydown); geeft een afmelder. Dit is
 *                             de enige manier om toetsen op paginaniveau te horen: geen eigen document.addEventListener.
 *                             Een pagina gebruikt p.toets(fn) (kern/router.js), dan gaat hij weg bij het verlaten.
 *
 * Na elke gebeurtenis roept de luisteraar OW.na() (ook na oude code die S zelf wijzigt); keydown alleen als er een element
 * bij hoorde. Dat kost bijna niets: zonder andere sleutel tekent er niets en zonder andere S wordt er niets opgeslagen.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const acties = new Map();
  const bezig = new Set();
  const bruggen = new Map();
  const FOUT = 'Er ging iets mis. Probeer het nog eens.';
  const stats = { gestart: 0, dubbel: 0 };

  OW.actie = function (naam, fn) {
    acties.set(naam, fn);
    return () => { if (acties.get(naam) === fn) acties.delete(naam); };
  };
  OW.actie.stats = stats;
  OW.actie.bezig = naam => bezig.has(naam);

  async function voer(naam, arg, el, e) {
    const fn = acties.get(naam);
    if (!fn) { OW.fout(new Error(`onbekende actie ${naam}`), 'actie'); return; }
    if (bezig.has(naam)) { stats.dubbel++; return; }
    bezig.add(naam);
    stats.gestart++;
    if (el) { el.setAttribute('aria-busy', 'true'); el.__owBezig = true; }   // zichtbare reactie in dezelfde handler; morph laat hem staan
    try {
      await fn(arg, el, e);
    } catch (fout) {
      const eigen = fout && fout.name === 'ApiFout' && fout.status && fout.status < 500 && fout.fout;
      if (!(fout && fout.code === 'ander_apparaat')) OW.melding(eigen || FOUT, 'slecht');
      if (!eigen) OW.fout(fout, 'actie ' + naam);
    } finally {
      bezig.delete(naam);
      if (el) { el.removeAttribute('aria-busy'); el.__owBezig = false; }
      OW.na();
    }
  }
  OW.doe = (naam, arg) => voer(naam, arg, null, null);

  // ---------------------------------------------------------------- brug voor data-doe (geen eval)
  OW.brug = function (naam, obj) { bruggen.set(naam, obj); };

  const AANROEP = /^\s*([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\s*\(([\s\S]*)\)\s*;?\s*$/;
  function leesArgumenten(tekst) {
    const uit = [];
    let i = 0;
    const n = tekst.length;
    const spatie = () => { while (i < n && /\s/.test(tekst[i])) i++; };
    spatie();
    if (i >= n) return uit;
    for (;;) {
      spatie();
      const c = tekst[i];
      if (c === "'" || c === '"') {
        let s = '';
        i++;
        while (i < n && tekst[i] !== c) {
          if (tekst[i] === '\\' && i + 1 < n) { const e = tekst[i + 1]; s += e === 'n' ? '\n' : e === 't' ? '\t' : e; i += 2; }
          else s += tekst[i++];
        }
        if (tekst[i] !== c) throw new Error('string niet afgesloten');
        i++;
        uit.push(s);
      } else {
        const m = /^(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?|true|false|null)/.exec(tekst.slice(i));
        if (!m) throw new Error('alleen letterlijke waarden');
        uit.push(m[1] === 'true' ? true : m[1] === 'false' ? false : m[1] === 'null' ? null : Number(m[1]));
        i += m[1].length;
      }
      spatie();
      if (i >= n) return uit;
      if (tekst[i] !== ',') throw new Error('komma verwacht');
      i++;
    }
  }

  function brugAanroep(code, el, e) {
    const m = AANROEP.exec(code);
    if (!m) throw new Error(`data-doe niet te lezen: ${code}`);
    const pad = m[1].split('.');
    let doel = bruggen.get(pad[0]);
    if (!doel) throw new Error(`data-doe: ${pad[0]} staat niet in de brug`);
    let ctx = null;
    for (let i = 1; i < pad.length; i++) {
      if (pad[i] === '__proto__' || pad[i] === 'constructor' || pad[i] === 'prototype') throw new Error('data-doe: niet toegestaan');
      ctx = doel; doel = doel == null ? undefined : doel[pad[i]];
    }
    if (typeof doel !== 'function') throw new Error(`data-doe: ${m[1]} is geen functie`);
    return doel.apply(ctx, leesArgumenten(m[2]));
  }
  OW.brug.lees = leesArgumenten;

  // ---------------------------------------------------------------- delegatie
  const UIT = ':disabled,[aria-disabled="true"],[aria-busy="true"]';

  function opKlik(e) {
    const el = e.target.closest && e.target.closest('[data-actie],[data-doe],[data-nav]');
    if (!el || el.matches(UIT)) return;
    if (el.hasAttribute('data-nav')) {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;   // nieuw tabblad mag gewoon
      const naar = el.getAttribute('href') || el.getAttribute('data-nav');
      if (naar && OW.ga && naar.startsWith('/game')) { e.preventDefault(); OW.ga(naar); }
      return;
    }
    if (el.hasAttribute('data-actie')) {
      if (el.tagName === 'A' || (el.tagName === 'BUTTON' && el.type === 'submit')) e.preventDefault();
      voer(el.getAttribute('data-actie'), el.getAttribute('data-arg'), el, e);
      return;
    }
    try { brugAanroep(el.getAttribute('data-doe'), el, e); } catch (f) { OW.fout(f, 'data-doe'); }
  }

  function opAnders(soort, e) {
    const el = e.target.closest && e.target.closest(`[data-doe-${soort}],[data-actie-${soort}]`);
    if (!el || el.matches(UIT)) return null;
    if (soort === 'submit') e.preventDefault();
    const naam = el.getAttribute(`data-actie-${soort}`);
    if (naam) voer(naam, el.getAttribute('data-arg'), el, e);
    else { try { brugAanroep(el.getAttribute(`data-doe-${soort}`), el, e); } catch (f) { OW.fout(f, 'data-doe'); } }
    return el;
  }

  // centrale toetsafhandeling: pagina's en de schil melden zich aan met OW.toets (of p.toets) in plaats van een eigen
  // luisteraar op document
  const toetsen = new Set(), klikken = new Set();
  OW.toets = function (fn) { toetsen.add(fn); return () => { toetsen.delete(fn); }; };
  OW.klik = function (fn) { klikken.add(fn); return () => { klikken.delete(fn); }; };

  document.addEventListener('click', e => {
    for (const fn of Array.from(klikken)) { try { fn(e); } catch (f) { OW.fout(f, 'klik'); } }
    opKlik(e);
    OW.na();
  });
  for (const soort of ['input', 'change', 'submit', 'keydown']) {
    document.addEventListener(soort, e => {
      const el = opAnders(soort, e);
      if (soort === 'keydown') for (const fn of Array.from(toetsen)) { try { fn(e); } catch (f) { OW.fout(f, 'toets'); } }
      if (soort !== 'keydown' || el) OW.na();
    });
  }
})(globalThis);
