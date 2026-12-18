/* ui/man-kiezer.js (besluit eigenaar 18 december, docs/revamp/bouw/STIJL.md): je man kiezen, op één scherm.
 *
 * Eén model: je ziet je man groot staan, in de kleren die hij nu draagt (de kast van de server, OW.schil.kleding), en eronder
 * een paar keuzes: huid, haar, haarkleur, baard, litteken en tattoo (gedeeld/persoon/persoon.js, KEUZE). Elke tik tekent hem
 * meteen opnieuw, in dezelfde taak. Zijn leeftijd kies je niet: die volgt je rang (de tekenaar krijgt de rang mee).
 * "Wie ben jij?" (paginas/wie-ben-jij.js), de maker (paginas/maker.js) en de kapper (paginas/jij-uiterlijk.js) gebruiken dit.
 *
 *   OW.manKiezer.html(keuzes, {groepen, label, onder, na})  → h`` met het toneel en de keuzes (groepen: welke rijen, standaard
 *                                                       alle; onder: onder de man; na: onder de keuzes, zoals naam en knop)
 *   OW.manKiezer.koppel(el, {keuzes, groepen, rang, aan, maat, opWijzig, prijs})
 *        → { keuzes, spec, teken(), zet(keuzes), stats }
 *        rang()      je rang (standaard T.tegoed.rang), aan() de kleding (standaard OW.schil.kleding()), maat() de hoogte in px,
 *        opWijzig(keuzes, groep) na elke tik. Het doek draagt data-sleutel, data-trap en data-man (wat naar de tekenaar ging).
 *
 * Teksten: OW.teksten.eersteDag.groepen en .namen. Stijl: css/30-componenten/man-kiezer.css.
 *
 *   OW.leeftijd.trapNu()   je leeftijdstrap nu (0..4); OW.leeftijd.trapVan(rang); OW.leeftijd.zin(trap) de regel bij een promotie
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const P = () => OW.Persoon;
  const TK = () => (OW.teksten && OW.teksten.eersteDag) || null;
  const GROEPEN = ['huid', 'snit', 'haarkleur', 'baard', 'litteken', 'tattoo', 'motief'];
  const BOL = { huid: true, haarkleur: true };
  const dpr = () => Math.min(2, Math.max(1, Math.round(w.devicePixelRatio || 1)));

  function rangNu() {
    const t = w.T && w.T.tegoed;
    if (t && Number.isInteger(+t.rang) && t.rang !== null) return +t.rang;
    const R = OW.regels && OW.regels.rangen;
    return t && R ? R.stand(+t.xp || 0).rang : 0;
  }
  function kledingNu() {
    try { return OW.schil && typeof OW.schil.kleding === 'function' ? OW.schil.kleding() || null : null; } catch (e) { return null; }
  }
  const naam = (groep, v) => { const n = TK() && TK().namen[groep]; return (n && n[v]) || String(v); };

  function rijHtml(groep, k) {
    const tk = TK(), lijst = P().KEUZE[groep];
    const verborgen = groep === 'motief' && k.tattoo === 'geen';
    return h`<div class="mk2__rij" data-mk2-rij="${groep}"${verborgen ? OW.ruw(' hidden') : ''}>
      <p class="mk2__kop" id="mk2-k-${groep}">${tk.groepen[groep]}</p>
      <div role="radiogroup" class="mk2__tegels${BOL[groep] ? ' mk2__tegels--bol' : ''}" aria-labelledby="mk2-k-${groep}">${lijst.map(v => {
        const aan = k[groep] === v;
        return BOL[groep]
          ? h`<button type="button" role="radio" class="mk2__bol" data-mk2-groep="${groep}" data-w="${v}" aria-checked="${aan ? 'true' : 'false'}" tabindex="${aan ? '0' : '-1'}" title="${naam(groep, v)}"><span class="vh">${naam(groep, v)}</span></button>`
          : h`<button type="button" role="radio" class="mk2__chip" data-mk2-groep="${groep}" data-w="${v}" aria-checked="${aan ? 'true' : 'false'}" tabindex="${aan ? '0' : '-1'}">${naam(groep, v)}</button>`;
      })}</div>
    </div>`;
  }

  function html(keuzes, o) {
    o = o || {};
    const k = P().keuzes(keuzes);
    const groepen = (o.groepen || GROEPEN).filter(g => GROEPEN.includes(g));
    return h`<div class="mk2" data-mk2>
      <figure class="mk2__toneel">
        <canvas class="mk2__man" data-mk2-man role="img" aria-label="${o.label || ''}"></canvas>
        ${o.onder || ''}
      </figure>
      <div class="mk2__keuzes">
        ${groepen.map(g => rijHtml(g, k))}
        <p class="mk2__leeftijd">${TK().leeftijd}</p>
        ${o.na || ''}
      </div>
    </div>`;
  }

  // de kleuren van de bollen (via CSSOM: de pagina staat geen inline style toe)
  function kleurBollen(el) {
    for (const b of el.querySelectorAll('.mk2__bol')) {
      const g = b.getAttribute('data-mk2-groep'), v = b.getAttribute('data-w');
      const c = g === 'huid' ? P().HUID[v] && P().HUID[v].b : P().HAAR[v] && P().HAAR[v].b;
      if (c) b.style.setProperty('--c', c);
    }
  }

  function koppel(el, o) {
    o = o || {};
    const wortel = el.matches && el.matches('[data-mk2]') ? el : el.querySelector('[data-mk2]');
    const doek = wortel.querySelector('[data-mk2-man]');
    const cache = new Map();                   // sleutel → doek (hooguit 24)
    const stats = { getekend: 0, tik: [], fijn: 0 };
    const ctl = { keuzes: P().keuzes(o.keuzes), spec: null, stats, el: wortel, doek };
    let fijnGepland = 0, laatst = '';

    const maat = () => (typeof o.maat === 'function' ? o.maat() : o.maat) || (w.matchMedia && w.matchMedia('(min-width: 1024px)').matches ? 520 : 300);
    const rang = () => (typeof o.rang === 'function' ? o.rang() : o.rang != null ? o.rang : rangNu());
    const aan = () => (typeof o.aan === 'function' ? o.aan() : o.aan !== undefined ? o.aan : kledingNu());

    function specNu() { return P().spec(P().man(ctl.keuzes), {}, { rang: rang() }); }
    function plak(bron) {
      if (doek.width !== bron.width) doek.width = bron.width;
      if (doek.height !== bron.height) doek.height = bron.height;
      const g = doek.getContext('2d');
      g.clearRect(0, 0, doek.width, doek.height);
      g.drawImage(bron, 0, 0);
      const d = dpr();
      doek.style.setProperty('--mk2-b', Math.round(bron.width / d) + 'px');
      doek.style.setProperty('--mk2-h', Math.round(bron.height / d) + 'px');
    }
    function teken(lod) {
      const spec = specNu(), a = aan(), m = maat(), d = dpr();
      ctl.spec = spec;
      doek.setAttribute('data-sleutel', spec.sleutel);
      doek.setAttribute('data-trap', String(spec.leeftijd));
      doek.setAttribute('data-man', JSON.stringify(spec.man));
      const sl = [spec.sleutel, m, d, lod || 'midden', a ? JSON.stringify(a) : ''].join('|');
      if (sl === laatst) return;
      let bron = cache.get(sl);
      if (!bron) {
        try { bron = P().beeldNu(spec, Object.assign({ beeld: 'heel', maat: m, dpr: d, lod: lod || 'midden' }, a ? { aan: a } : {})); } catch (e) { OW.fout(e, 'man-kiezer'); return; }
        cache.set(sl, bron);
        while (cache.size > 24) { const [oud, x] = cache.entries().next().value; cache.delete(oud); if (x && x.width) { x.width = 1; x.height = 1; } }
      }
      plak(bron);
      laatst = sl;
      stats.getekend++;
      if (lod !== 'hoog') planFijn();
    }
    // daarna, als je even niets tikt, in vol detail op hetzelfde doek
    function planFijn() {
      clearTimeout(fijnGepland);
      fijnGepland = setTimeout(() => {
        const ga = () => { if (wortel.isConnected) { teken('hoog'); stats.fijn++; } };
        if (w.requestIdleCallback) w.requestIdleCallback(ga, { timeout: 1500 }); else ga();
      }, 500);
    }
    function zetRij(groep) {
      for (const b of wortel.querySelectorAll(`[data-mk2-groep="${groep}"]`)) {
        const aanW = b.getAttribute('data-w') === ctl.keuzes[groep];
        b.setAttribute('aria-checked', aanW ? 'true' : 'false');
        b.setAttribute('tabindex', aanW ? '0' : '-1');
      }
    }
    function zet(k) {
      ctl.keuzes = P().keuzes(k);
      for (const g of GROEPEN) zetRij(g);
      const mot = wortel.querySelector('[data-mk2-rij="motief"]');
      if (mot) mot.hidden = ctl.keuzes.tattoo === 'geen';
      teken();
    }
    function kies(b, t0) {
      const groep = b.getAttribute('data-mk2-groep'), v = b.getAttribute('data-w');
      if (!P().KEUZE[groep] || !P().KEUZE[groep].includes(v)) return;
      if (ctl.keuzes[groep] === v) { b.focus({ preventScroll: true }); return; }
      ctl.keuzes = Object.assign({}, ctl.keuzes, { [groep]: v });
      zetRij(groep);
      if (groep === 'tattoo') { const mot = wortel.querySelector('[data-mk2-rij="motief"]'); if (mot) mot.hidden = v === 'geen'; }
      teken();                                  // meteen, in deze taak: de tik verandert het beeld direct
      if (t0) { stats.tik.push(Math.round(performance.now() - t0)); if (stats.tik.length > 100) stats.tik.shift(); }
      if (OW.zeg && TK()) OW.zeg(TK().gekozen(TK().groepen[groep], naam(groep, v)));
      if (typeof o.opWijzig === 'function') o.opWijzig(ctl.keuzes, groep);
    }
    wortel.addEventListener('click', e => {
      const b = e.target.closest('[data-mk2-groep]');
      if (b && wortel.contains(b)) kies(b, performance.now());
    });
    wortel.addEventListener('keydown', e => {
      const b = e.target.closest && e.target.closest('[data-mk2-groep]');
      if (!b) return;
      const alle = [...b.parentElement.querySelectorAll('[data-mk2-groep]')];
      const i = alle.indexOf(b);
      const stap = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.code];
      let doel = null;
      if (stap) doel = alle[(i + stap + alle.length) % alle.length];
      else if (e.code === 'Home') doel = alle[0];
      else if (e.code === 'End') doel = alle[alle.length - 1];
      else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') doel = b;
      if (!doel) return;
      e.preventDefault();
      doel.focus();
      kies(doel, performance.now());
    });
    kleurBollen(wortel);
    ctl.teken = teken;
    ctl.zet = zet;
    teken();
    return ctl;
  }

  OW.manKiezer = { html, koppel, GROEPEN, rangNu };

  // Je leeftijdstrap nu (0..4, uit je rang). De regel staat in gedeeld/persoon/leeftijd.js (bundel persoon); tot die er is
  // dezelfde regel hier (vier rangen per trap, rang 0..19), zodat de schil de trap al kent voor de tekenaar geladen is.
  // Plekken die jou tekenen zetten hem in de sleutel van hun beeld: een promotie naar een nieuwe trap ververst het beeld.
  const trapVan = rang => (OW.PersoonLeeftijd ? OW.PersoonLeeftijd.trapVanRang(rang)
    : Math.max(0, Math.min(4, Math.floor(Math.max(0, Math.min(19, Math.floor(Number(rang) || 0))) / 4))));
  OW.leeftijd = {
    trapNu: () => trapVan(rangNu()),
    trapVan,
    zin: trap => { const t = TK(); return (t && t.jaren && t.jaren[trap]) || ''; }
  };
})(globalThis);
