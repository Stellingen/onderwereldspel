/* ui/uitleg.js (M1-20, ontwerp 03 §6 "Uitleg op het moment", advies 03-ui/09): tipvak, wijzer en het vraagteken.
 *
 *   OW.uitleg.tipvak(sleutel, {titel, tekst})   Ruw voor bovenaan een onderdeel dat net opengaat ("Nieuw: Training.
 *                                              Hier word je blijvend beter.") met de knop Begrepen; '' als al gezien
 *                                              of als er deze sessie al genoeg uitleg was
 *   OW.uitleg.wijzer(sleutel, el, tekst, {klasse})  klein ballonnetje onder el, de eerste keer dat een begrip ertoe doet;
 *                                              geeft een sluitfunctie of null
 *   OW.uitleg.vraag(begrip)                    Ruw: een knop "?" die een blad met twee of drie zinnen opent
 *   OW.uitleg.gezien(sleutel)                  of de speler dit al zag
 *   OW.uitleg.sluitWijzers()                   wijzers weg en als gezien bewaren (een tik elders of een andere pagina)
 *   OW.uitleg.opnieuw()                        alles weer tonen ("Uitleg opnieuw tonen" in Instellingen)
 *   OW.uitleg.BEGRIPPEN                        de teksten achter het vraagteken
 *
 * Tipvak en wijzer samen: hooguit één per sessie (besluit 19 december: er praat niets meer
 * tussendoor). Gezien staat in S.ui.uitleg[sleutel] (tijdstip);
 * de sleutel 'postvak' is van het postvak in de schil en blijft staan bij opnieuw.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const PER_SESSIE = 1;
  let getoond = 0;                 // tipvakken en wijzers deze sessie
  let zichtbaar = null;            // sleutel van wat nu in beeld staat
  const deze = new Set();          // deze sessie al getoond (een tipvak tekent opnieuw bij elke ronde: telt één keer)

  const BEGRIPPEN = {
    energie: { titel: 'Energie', tekst: ['Elke klus kost energie.', 'Je tank vult vanzelf weer bij, ook als je niet speelt.', 'Met een opkikker of wat rust gaat het sneller.'] },
    wachttijd: { titel: 'Wachttijd', tekst: ['Na een klus staat die klus even op wacht.', 'Kies zolang een andere klus. De tijd loopt ook door als je weg bent.'] },
    kans: { titel: 'Kans', tekst: ['De kans zegt hoe vaak een klus lukt.', 'Speel je het spel goed, dan gaat je kans omhoog.', 'Mislukt het, dan krijg je een boete of cel.'] },
    hitte: { titel: 'Hitte en sterren', tekst: ['Hitte zegt hoe hard de politie je zoekt. Vijf bolletjes is een klopjacht.', 'Hitte zakt vanzelf. Met meer sterren word je sneller opgepakt.'] },
    zwart: { titel: 'Zwart geld', tekst: ['Zwart geld verdien je met klussen.', 'Op de bank kan het pas als je het hebt witgewassen.'] },
    wit: { titel: 'Wit geld', tekst: ['Wit geld staat op je bank.', 'Wat op de bank staat, raak je niet kwijt als je wordt opgepakt.'] },
    bajes: { titel: 'De bajes', tekst: ['Word je opgepakt, dan zit je een tijdje in de bajes.', 'Je kunt borg betalen of proberen te ontsnappen. De rest van het spel werkt gewoon door.'] }
  };

  const ui = () => (w.S && w.S.ui ? w.S.ui : null);
  function gezien(sleutel) { const u = ui(); return !!(u && u.uitleg && u.uitleg[sleutel]); }
  function markeer(sleutel) {
    const u = ui();
    if (!u) return;
    if (!u.uitleg) u.uitleg = {};
    u.uitleg[sleutel] = Math.floor(OW.nu());
    if (zichtbaar === sleutel) zichtbaar = null;
    OW.na();
  }
  function magTonen(sleutel) {
    if (deze.has(sleutel)) return true;
    if (gezien(sleutel) || getoond >= PER_SESSIE || (zichtbaar && zichtbaar !== sleutel)) return false;
    deze.add(sleutel);
    getoond++;
    zichtbaar = sleutel;
    return true;
  }

  const ico = n => OW.ruw(`<svg class="ico" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);

  function tipvak(sleutel, o) {
    if (gezien(sleutel) || !magTonen(sleutel)) return OW.ruw('');
    return h`<div class="tipvak" data-k="tip-${sleutel}">${ico('info')}<p class="tipvak__tekst"><b>${o.titel || ''}</b> ${o.tekst || ''}</p>
      <button type="button" class="knop knop--klein knop--stil" data-actie="uitleg-gezien" data-arg="${sleutel}">Begrepen</button></div>`;
  }

  function wijzer(sleutel, el, tekst, o) {
    if (!el || !el.isConnected || gezien(sleutel) || !magTonen(sleutel)) return null;
    const b = document.createElement('div');
    b.className = 'wijzer' + (o && o.klasse ? ' ' + o.klasse : '');
    b.setAttribute('role', 'note');
    OW.morph(b, h`<p class="wijzer__tekst">${tekst}</p><button type="button" class="knop knop--klein knop--stil" data-actie="uitleg-gezien" data-arg="${sleutel}">Begrepen</button>`.html);
    // één meting vooraf, nooit in een tekenronde
    const r = el.getBoundingClientRect();
    const breed = Math.min(300, w.innerWidth - 32);
    const links = Math.max(16, Math.min(w.innerWidth - breed - 16, r.left + r.width / 2 - breed / 2));
    b.style.cssText = `--x:${Math.round(links)}px;--y:${Math.round(r.bottom + w.scrollY + 8)}px;--pijl:${Math.round(r.left + r.width / 2 - links)}px;inline-size:${breed}px`;
    document.body.append(b);
    OW.zeg && OW.zeg(tekst);
    const sluit = () => { b.remove(); if (zichtbaar === sleutel) zichtbaar = null; };
    b.__sluit = sluit;
    b.setAttribute('data-wijzer', sleutel);
    return sluit;
  }

  function vraag(begrip) {
    const b = BEGRIPPEN[begrip];
    if (!b) return OW.ruw('');
    return h`<button type="button" class="vraag" data-actie="uitleg-vraag" data-arg="${begrip}"><span aria-hidden="true">?</span><span class="vh">Wat is ${b.titel.toLowerCase()}?</span></button>`;
  }

  // een wijzer zegt het één keer: een tik ergens anders of naar een andere pagina gaan telt als gezien
  function sluitWijzers() {
    for (const b of document.querySelectorAll('[data-wijzer]')) {
      const sl = b.getAttribute('data-wijzer');
      if (!gezien(sl)) markeer(sl);
      if (b.__sluit) b.__sluit(); else b.remove();
    }
  }
  if (OW.klik) OW.klik(e => { if (e.target.closest && !e.target.closest('[data-wijzer]') && document.querySelector('[data-wijzer]')) sluitWijzers(); });

  OW.actie('uitleg-gezien', sleutel => {
    markeer(sleutel);
    const wz = document.querySelector(`[data-wijzer="${CSS.escape(sleutel)}"]`);
    if (wz && wz.__sluit) wz.__sluit();
  });
  OW.actie('uitleg-vraag', (begrip, el) => {
    const b = BEGRIPPEN[begrip];
    if (!b || !OW.venster) return;
    OW.venster({ titel: b.titel, vorm: 'midden', opener: el, inhoud: h`<div class="stapel">${b.tekst.map(z => h`<p>${z}</p>`)}</div>`, knoppen: [{ tekst: 'Sluiten', soort: 'stil' }] });
  });

  OW.uitleg = {
    tipvak, wijzer, vraag, gezien, sluitWijzers, BEGRIPPEN,
    opnieuw() {
      const u = ui();
      if (!u || !u.uitleg) return;
      for (const k of Object.keys(u.uitleg)) if (k !== 'postvak') delete u.uitleg[k];
      getoond = 0; deze.clear(); zichtbaar = null;
      OW.na();
    }
  };
})(globalThis);
