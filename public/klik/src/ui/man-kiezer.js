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
        <div class="mk2__draai" role="group" aria-label="Bekijk je man">
          <button type="button" class="mk2__draaiknop" data-mk2-draai="-1" title="Draai naar links"><svg class="ico ico--s" aria-hidden="true" focusable="false"><use href="#i-pijl-l"/></svg><span class="vh">Draai naar links</span></button>
          <button type="button" class="mk2__draaiknop" data-mk2-draai="1" title="Draai naar rechts"><svg class="ico ico--s" aria-hidden="true" focusable="false"><use href="#i-pijl-r"/></svg><span class="vh">Draai naar rechts</span></button>
        </div>
        <button type="button" class="mk2__zoom" data-mk2-zoom aria-pressed="false" hidden><svg class="ico ico--s" aria-hidden="true" focusable="false"><use href="#i-zoek"/></svg><span>Hele man</span></button>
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
    // de man staat op het toneel (OW.manToneel): hij leeft, draait om en zoomt in op zijn hoofd bij haar en baard
    const T = manToneel(doek, { maat, dpr });
    ctl.toneel = T;
    const HOOFD = { snit: 1, haarkleur: 1, baard: 1, litteken: 1 };
    let zoomGroep = null, zoomUit = false;
    function teken(lod, overgang) {
      const spec = specNu(), a = aan();
      ctl.spec = spec;
      const sl = [spec.sleutel, maat(), dpr(), a ? JSON.stringify(a) : ''].join('|');
      if (sl !== laatst) {
        try { T.zet(spec, a, { lod: lod || 'midden', overgang: overgang || 'geen' }); } catch (e) { OW.fout(e, 'man-kiezer'); return; }
        laatst = sl;
        stats.getekend++;
      }
      doek.setAttribute('data-sleutel', spec.sleutel);
      doek.setAttribute('data-trap', String(spec.leeftijd));
      doek.setAttribute('data-man', JSON.stringify(spec.man));
      const d = dpr();
      doek.style.setProperty('--mk2-b', Math.round(doek.width / d) + 'px');
      doek.style.setProperty('--mk2-h', Math.round(doek.height / d) + 'px');
    }
    function zetZoom() {
      const plek = zoomGroep && HOOFD[zoomGroep] && !zoomUit ? 'hoofd' : null;
      if (T.zoomNu() !== plek) T.zoom(plek);
      const z = wortel.querySelector('[data-mk2-zoom]');
      if (z) {
        z.hidden = !(zoomGroep && HOOFD[zoomGroep]);
        z.setAttribute('aria-pressed', T.zoomNu() ? 'true' : 'false');
        z.querySelector('span').textContent = T.zoomNu() ? 'Hele man' : 'Inzoomen';
      }
    }
    function planFijn() { /* de tekenaar kent geen detailstanden meer: één beeld is genoeg */ }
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
      teken('midden', 'stuk');                  // meteen, in deze taak: de tik verandert het beeld direct
      zoomGroep = groep; zetZoom();             // bij haar, baard en litteken: inzoomen op het hoofd
      if (t0) { stats.tik.push(Math.round(performance.now() - t0)); if (stats.tik.length > 100) stats.tik.shift(); }
      if (OW.zeg && TK()) OW.zeg(TK().gekozen(TK().groepen[groep], naam(groep, v)));
      if (typeof o.opWijzig === 'function') o.opWijzig(ctl.keuzes, groep);
    }
    wortel.addEventListener('click', e => {
      const d = e.target.closest('[data-mk2-draai]');
      if (d && wortel.contains(d)) { T.draai(+d.getAttribute('data-mk2-draai') < 0 ? -1 : 1); return; }
      if (e.target.closest('[data-mk2-zoom]')) { zoomUit = !!T.zoomNu(); zetZoom(); return; }
      const b = e.target.closest('[data-mk2-groep]');
      if (b && wortel.contains(b)) { if (zoomGroep !== b.getAttribute('data-mk2-groep')) zoomUit = false; kies(b, performance.now()); }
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

  /* ================================================================ het toneel: de levende man (B4, 19 december) ====
   * Eén doek waarop je man staat zoals in de kast, de winkel, de maker en de kapper: hij leeft rustig (ademen, knipperen, af
   * en toe het gewicht verplaatsen), je draait hem om (voor, opzij, achter, de andere kant), hij zoomt in op een plek (een ring:
   * de hand; een grill: het gezicht) en een nieuw stuk komt er met een korte overgang in.
   *
   *   const t = OW.manToneel(doek, {maat() → hoogte in css-px, dpr(), verhouding() → breedte / hoogte (standaard de hele man)})
   *   t.zet(spec, aan, {lod, overgang: 'stuk'|'geen', gebaar: true})   meteen tekenen (in deze taak); het leven volgt in rust
   *   t.draai(±1) / t.kant('voor'|'zij'|'achter'|'zij-r')                omdraaien, met een korte draai (±260 ms)
   *   t.zoom(plek|null)                                                   inzoomen op een plek uit de catalogus (of terug)
   *   t.bereid(spec, aan)                                                 alvast tekenen (rust, geen beeld)
   *   t.stop()                                                            weg (geen klok meer)
   *   t.stats  {getekend, beelden, tikken}  t.kantNu()  t.zoomNu()
   *
   * Regels: elke reactie begint in dezelfde taak als de tik (het nieuwe beeld staat er meteen, de overgang loopt erover heen);
   * een nieuwe tik breekt een lopende overgang af. Stil (het rustbeeld) bij minder beweging, als het tabblad verborgen is of
   * het doek niet meer in de pagina staat. Het leven kost geen tekenwerk: vier beelden in het geheugen, ±10 keer per seconde
   * hooguit twee drawImage, en niets als er niets verandert. */
  const KANTEN = ['voor', 'zij', 'achter', 'zij-r'];
  // waar de camera op een plek kijkt: [anker(s), zichtbare hoogte in eenheden van de man (hij is 812 hoog in beeld)]
  const ZOOM = {
    hoofd: [['kruin', 'kin'], 210], gezicht: [['oog.l', 'oog.r', 'mond'], 170], mond: [['mond'], 130], oor: [['oor.l', 'oor.r', 'neus'], 170],
    nek: [['kin', 'borst'], 250], pols: [['pols.l'], 190], ring: [['vinger.l'], 150], handen: [['knokkel.l'], 210],
    schoenen: [['zool.l', 'zool.r'], 230], riem: [['taille'], 260], tas: [['pols.r', 'heup.r'], 330],
  };
  const KADER_HEEL = [-175, -32, 350, 812];
  const zachtUit = (t) => { t = Math.max(0, Math.min(1, t)); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  function minderBeweging() {
    try {
      if (P() && typeof P().minderBeweging === 'function') return P().minderBeweging();
      const d = document.documentElement;
      return d.getAttribute('data-beweging') === 'weinig' || !!(w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) { return false; }
  }

  function manToneel(doek, o) {
    o = o || {};
    const M = () => OW.Man;
    const cache = new Map();                    // sleutel → doek; hooguit 30
    const stats = { getekend: 0, beelden: 0, tikken: 0, ms: [] };
    let spec = null, aan = null, lod = 'midden', kant = 'voor', zoomPlek = null, weg = false;
    let rust = null;                            // {sl, a: [rust, in, knipper, links]} van wat er nu staat
    let anim = null;                            // lopende overgang: {t0, duur, teken(t), klaar()}
    let klok = 0, levenT0 = 0, laatsteLeven = '', rustTimer = 0, gebaarTimer = 0;
    const maat = () => Math.max(80, Math.round((typeof o.maat === 'function' ? o.maat() : o.maat) || 300));
    const dprNu = () => (typeof o.dpr === 'function' ? o.dpr() : o.dpr) || dpr();
    const nu = () => performance.now();
    const breedte = (h) => Math.round(h * ((typeof o.verhouding === 'function' ? o.verhouding() : o.verhouding) || 220 / 430));

    // ------------------------------------------------ tekenen (eigen, zodat we houding, zoom en kant zelf kiezen)
    const STAAN = () => !!(M() && M().houding && M().houding.van && (() => { try { return M().houding.van('staan', 0); } catch (e) { return null; } })());
    function sleutel(x) {
      return [spec.sleutel, aan ? JSON.stringify(aan) : '-', x.kant, x.houding ? (typeof x.houding === 'string' ? x.houding : JSON.stringify(x.houding)) : '',
        x.fase || 0, x.zoom || '', maat(), dprNu()].join('|');
    }
    // het beeld voor (kant, houding, fase, zoom): een doek van precies de maat van het toneel
    function beeld(x) {
      const sl = sleutel(x);
      let d = cache.get(sl);
      if (d) { cache.delete(sl); cache.set(sl, d); return d; }
      const t0 = nu();
      const h = maat(), b = breedte(h), r = dprNu();
      d = document.createElement('canvas'); d.width = Math.round(b * r); d.height = Math.round(h * r);
      const g = d.getContext('2d');
      g.scale(r, r);
      const kt = x.kant === 'zij-r' ? 'zij' : x.kant;
      const manSpec = P().manSpec(spec, aan ? { aan } : {});
      const opt = { beeld: 'heel', kant: kt, houding: x.houding || null, fase: x.fase || 0 };
      const f = x.zoom ? focus(x.zoom, kt, manSpec) : null;
      if (f) {
        // de camera op de plek: de man groter, het brandpunt in het midden van het doek (en nooit voorbij zijn rand)
        const sch = h / f.hz, W = KADER_HEEL[2] * sch, H = KADER_HEEL[3] * sch;
        let ox = b / 2 - (f.x - KADER_HEEL[0]) * sch, oy = h * 0.5 - (f.y - KADER_HEEL[1]) * sch;
        ox = Math.min(0, Math.max(b - W, ox)); oy = Math.min(0, Math.max(h - H, oy));
        M().teken(g, manSpec, Object.assign(opt, { x: ox, y: oy, hoogte: H, breedte: W }));
      } else M().teken(g, manSpec, Object.assign(opt, { x: 0, y: 0, hoogte: h, breedte: b }));
      stats.getekend++;
      stats.ms.push(Math.round((nu() - t0) * 10) / 10); if (stats.ms.length > 60) stats.ms.shift();
      cache.set(sl, d);
      while (cache.size > 30) { const [k, x2] = cache.entries().next().value; cache.delete(k); if (x2 && x2.width) { x2.width = 1; x2.height = 1; } }
      return d;
    }
    // brandpunt van een plek in eenheden van het hele beeld (de ankers van de man op zijn leeftijd, in dit aanzicht)
    function focus(plek, kt, manSpec) {
      const z = ZOOM[plek];
      if (!z || !M().ankers) return null;
      let A;
      try { A = M().ankers(manSpec.leeftijd != null ? manSpec.leeftijd : 1, kt === 'achter' ? 'voor' : kt); } catch (e) { return null; }
      const pt = [];
      for (const n of z[0]) {
        const [naam, z2] = n.split('.');
        let p = A[naam];
        if (p && z2) p = p[z2];
        if (Array.isArray(p)) pt.push(p);
      }
      if (!pt.length) return null;
      let x = pt.reduce((s, p) => s + p[0], 0) / pt.length, y = pt.reduce((s, p) => s + p[1], 0) / pt.length;
      if (kt === 'achter') x = -x;                // van achteren staat zijn linkerkant links op het scherm
      return { x, y, hz: z[1] };
    }
    const RUSTH = () => (STAAN() ? 'staan' : null);
    const basis = (x) => Object.assign({ kant, zoom: zoomPlek, houding: RUSTH(), fase: 0 }, x || {});

    // ------------------------------------------------ op het doek
    function maatDoek() {
      const h = maat(), b = breedte(h), r = dprNu();
      const W = Math.round(b * r), H = Math.round(h * r);
      if (doek.width !== W) doek.width = W;
      if (doek.height !== H) doek.height = H;
      doek.style.setProperty('--toneel-b', b + 'px');
      doek.style.setProperty('--toneel-h', h + 'px');
    }
    // een beeld op het doek, gespiegeld voor de andere kant; sx: smaller (draaien), a: dekking
    function plak(g, bron, a, sx, spiegel) {
      if (!bron || a <= 0.004) return;
      const W = doek.width, H = doek.height;
      g.save();
      g.globalAlpha = Math.min(1, a);
      g.translate(W / 2, 0);
      g.scale((spiegel ? -1 : 1) * (sx == null ? 1 : sx), 1);
      g.drawImage(bron, -W / 2, 0, W, H);
      g.restore();
    }
    const gespiegeld = (k) => k === 'zij-r';
    function toon(bron, k) {
      const g = doek.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, doek.width, doek.height);
      plak(g, bron, 1, 1, gespiegeld(k == null ? kant : k));
    }

    // ------------------------------------------------ overgangen (één tegelijk; een nieuwe breekt de oude af)
    function speel(duur, stap, klaar) {
      anim = { t0: nu(), duur, stap, klaar };
      laatsteLeven = '';
      stap(0);                                   // het eerste beeld nu, in dezelfde taak als de tik
      const ga = () => {
        if (!anim || anim.stap !== stap || weg) return;
        const t = Math.min(1, (nu() - anim.t0) / duur);
        stap(t);
        if (t < 1) w.requestAnimationFrame(ga);
        else { anim = null; if (klaar) klaar(); planLeven(); }
      };
      w.requestAnimationFrame(ga);
    }
    function breekAf() { anim = null; clearTimeout(gebaarTimer); }

    // ------------------------------------------------ zetten
    function zet(nSpec, nAan, x) {
      x = x || {};
      if (weg) return;
      const t0 = nu();
      const oudSl = spec ? sleutel(basis()) : null;
      const oud = oudSl && cache.get(oudSl);
      const oudSpec = spec, oudAan = aan;
      spec = nSpec; aan = nAan || null; lod = x.lod || 'midden';
      // hetzelfde beeld (het antwoord van de server, een andere detailstand): niets doen, het leven en een overgang lopen door
      if (oudSl && oudSl === sleutel(basis()) && doek.width === Math.round(breedte(maat()) * dprNu()) && !x.opnieuw) { void oudSpec; void oudAan; return 0; }
      maatDoek();
      breekAf();
      const nieuw = beeld(basis());
      doek.setAttribute('data-sleutel', spec.sleutel + '|' + JSON.stringify(aan || {}));
      doek.setAttribute('data-trap', String(spec.leeftijd));
      doek.setAttribute('data-kant', kant);
      const anders = oud && oud !== nieuw;
      if (anders && x.overgang === 'leeftijd' && !minderBeweging()) {
        // een trap ouder: het oude gezicht gaat langzaam over in het nieuwe (1,6 s), rustig, zonder flits
        speel(1600, (t) => {
          const g = doek.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, doek.width, doek.height);
          const u = zachtUit(t);
          plak(g, oud, 1, 1, gespiegeld(kant)); plak(g, nieuw, u, 1, gespiegeld(kant));
        }, x.klaar);
      } else if (anders && x.overgang === 'stuk' && !minderBeweging()) {
        // het stuk komt erin: het oude beeld vervaagt onder het nieuwe (kort, en het nieuwe staat er meteen half)
        speel(200, (t) => {
          const g = doek.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, doek.width, doek.height);
          const u = zachtUit(t);
          plak(g, oud, 1 - u, 1, gespiegeld(kant)); plak(g, nieuw, 0.35 + 0.65 * u, 1, gespiegeld(kant));
        });
        if (x.gebaar) planGebaar();
      } else toon(nieuw);
      stats.tikken++;
      rust = null;
      planRust();
      return nu() - t0;
    }

    // ------------------------------------------------ omdraaien
    function zetKant(naar, richting) {
      if (!spec || naar === kant || !KANTEN.includes(naar)) return;
      breekAf();
      const vanK = kant, A = cache.get(sleutel(basis())) || beeld(basis());
      kant = naar;
      const B = beeld(basis());
      doek.setAttribute('data-kant', kant);
      rust = null;
      if (minderBeweging()) { toon(B); planRust(); return; }
      // de schouders draaien mee: het oude beeld wordt smaller en vervaagt, het nieuwe komt van smal naar vol (±260 ms)
      speel(260, (t) => {
        const g = doek.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, doek.width, doek.height);
        const u = zachtUit(t);
        plak(g, A, 1 - Math.min(1, u * 1.5), 1 - 0.24 * Math.min(1, u * 1.6), gespiegeld(vanK));
        plak(g, B, Math.min(1, Math.max(0, u * 1.6 - 0.25)), 0.78 + 0.22 * u, gespiegeld(kant));
      });
      void richting;
      planRust();
    }
    function draai(stap) { const i = KANTEN.indexOf(kant); zetKant(KANTEN[(i + (stap > 0 ? 1 : -1) + KANTEN.length) % KANTEN.length], stap); }

    // ------------------------------------------------ inzoomen
    function zoom(plek) {
      const naar = plek && ZOOM[plek] ? plek : null;
      if (!spec || naar === zoomPlek) return;
      breekAf();
      const A = cache.get(sleutel(basis())) || beeld(basis());
      const vanF = zoomPlek ? focus(zoomPlek, kant === 'zij-r' ? 'zij' : kant, P().manSpec(spec, aan ? { aan } : {})) : null;
      zoomPlek = naar;
      doek.setAttribute('data-zoom', zoomPlek || '');
      rust = null;
      const B = beeld(basis());
      if (minderBeweging()) { toon(B); planRust(); return; }
      // camera: van het oude beeld naar het nieuwe kader, met het oude beeld vergroot; het scherpe beeld vloeit erin
      const naarF = naar ? focus(naar, kant === 'zij-r' ? 'zij' : kant, P().manSpec(spec, aan ? { aan } : {})) : null;
      const W = doek.width, H = doek.height;
      const sch = (f) => (f ? KADER_HEEL[3] / f.hz : 1);
      speel(300, (t) => {
        const g = doek.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
        const u = zachtUit(t);
        // hoe ver het oude beeld meegroeit (of krimpt) naar het nieuwe kader
        const s = naarF && !vanF ? 1 + (sch(naarF) - 1) * u : vanF && !naarF ? 1 / (1 + (sch(vanF) - 1) * u) : 1;
        const fx = naarF && !vanF ? (naarF.x - KADER_HEEL[0]) / KADER_HEEL[2] * W : W / 2;
        const fy = naarF && !vanF ? (naarF.y - KADER_HEEL[1]) / KADER_HEEL[3] * H : H / 2;
        g.save(); g.globalAlpha = 1 - u * u;
        g.translate(fx + (W / 2 - fx) * u, fy + (H / 2 - fy) * u); g.scale(s * (gespiegeld(kant) ? -1 : 1), s); g.translate(-fx, -fy);
        g.drawImage(A, 0, 0, W, H); g.restore();
        plak(g, B, u * u, 1, gespiegeld(kant));
      });
      planRust();
    }

    // ------------------------------------------------ gebaar bij een nieuw stuk: even de manchet rechttrekken
    // Pas als je even niet tikt (500 ms), van voren en niet ingezoomd; de beelden worden pas dan getekend.
    function planGebaar() {
      clearTimeout(gebaarTimer);
      gebaarTimer = setTimeout(() => {
        if (weg || anim || kant !== 'voor' || zoomPlek || minderBeweging() || !zichtbaar() || !M().houding || !M().houding.arm) return;
        const Hd = M().houding;
        const vol = { al: Hd.arm(30, 95, 'los', 0), ar: Hd.arm(40, 100, 'grijp', 0), adem: 0.5 };
        let half;
        try { half = Hd.meng(STAAN() ? ['staan', 0] : Hd.RUST, vol, 0.5); } catch (e) { half = null; }
        const R0 = cache.get(sleutel(basis())) || beeld(basis());
        const H1 = half ? beeld(basis({ houding: half })) : null, H2 = beeld(basis({ houding: vol }));
        const reeks = [R0, H1 || R0, H2, H2, H1 || H2, R0];
        const n = reeks.length - 1;
        speel(1100, (t) => {
          const p = t * n, i = Math.min(n - 1, Math.floor(p)), u = zachtUit(Math.min(1, (p - i) * 1.6));
          const g = doek.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, doek.width, doek.height);
          plak(g, reeks[i], 1, 1, false);
          if (reeks[i + 1] !== reeks[i]) plak(g, reeks[i + 1], u, 1, false);
        });
      }, 500);
    }

    // ------------------------------------------------ leven
    const zichtbaar = () => !(typeof document !== 'undefined' && document.visibilityState === 'hidden');
    function planRust() {
      clearTimeout(rustTimer);
      // de drie andere beelden pas als het een halve seconde rustig is (nooit vlak na een tik), één per taak
      rustTimer = setTimeout(function stap() {
        if (weg || !spec) return;
        if (anim) { rustTimer = setTimeout(stap, 300); return; }
        const sl = sleutel(basis());
        if (!rust || rust.sl !== sl) rust = { sl, a: [cache.get(sl) || beeld(basis()), null, null, null] };
        if (!STAAN() || minderBeweging()) return;
        const i = rust.a.indexOf(null);
        if (i < 0) { levenT0 = nu(); planLeven(); return; }
        rust.a[i] = beeld(basis({ fase: [0, 2, 5, 6][i] }));
        stats.beelden++;
        rustTimer = setTimeout(stap, 60);
      }, 500);
    }
    function planLeven() { if (!klok && !weg) klok = setTimeout(tik, 100); }
    function tik() {
      klok = 0;
      if (weg) return;
      if (!doek.isConnected) { stop(); return; }
      if (anim || !rust || rust.a.includes(null)) return;            // een overgang tekent zelf; zonder beelden geen leven
      if (rust.sl !== sleutel(basis())) return;
      if (minderBeweging() || !zichtbaar()) { if (laatsteLeven !== 'rust') { toon(rust.a[0]); laatsteLeven = 'rust'; } klok = setTimeout(tik, 1000); return; }
      const l = P().levenOp ? P().levenOp(nu() - levenT0) : { a: 'leven:0', b: 'leven:0', t: 0 };
      const ia = +String(l.a).split(':')[1] || 0, ib = +String(l.b).split(':')[1] || 0;
      const sl = ia + '|' + ib + '|' + (ia === ib ? 0 : Math.round(l.t * 32));
      if (sl !== laatsteLeven) {
        laatsteLeven = sl;
        const g = doek.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, doek.width, doek.height);
        plak(g, rust.a[ia], 1, 1, gespiegeld(kant));
        if (ia !== ib && l.t > 0.02) plak(g, rust.a[ib], l.t, 1, gespiegeld(kant));
      }
      klok = setTimeout(tik, 100);
    }
    const wakker = () => { if (zichtbaar()) planLeven(); };
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', wakker);
    function stop() {
      weg = true; breekAf(); clearTimeout(klok); clearTimeout(rustTimer); klok = 0;
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', wakker);
    }

    // ------------------------------------------------ vegen: opzij vegen draait hem om (pijltjes doen hetzelfde)
    let veeg = null;
    doek.addEventListener('pointerdown', (e) => { veeg = { x: e.clientX, y: e.clientY, t: nu(), id: e.pointerId }; }, { passive: true });
    doek.addEventListener('pointerup', (e) => {
      if (!veeg || veeg.id !== e.pointerId) return;
      const dx = e.clientX - veeg.x, dy = e.clientY - veeg.y;
      veeg = null;
      if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.4) draai(dx < 0 ? 1 : -1);
    }, { passive: true });
    doek.addEventListener('pointercancel', () => { veeg = null; }, { passive: true });

    return {
      zet, draai, kant: zetKant, zoom, stop, stats,
      kantNu: () => kant, zoomNu: () => zoomPlek,
      bereid(s2, a2) { const s0 = spec, a0 = aan; spec = s2; aan = a2 || null; try { beeld(basis()); } finally { spec = s0; aan = a0; } },
      heeft(s2, a2) { const s0 = spec, a0 = aan; spec = s2; aan = a2 || null; try { return cache.has(sleutel(basis())); } finally { spec = s0; aan = a0; } },
      _cache: cache,
    };
  }
  OW.manToneel = manToneel;

  // Het portret in de bovenbalk: hoofd en schouders (de uitsnede 'portret'), zodat hij op 36 tot 48 px als een man leest en
  // niet als een los gezicht. Zolang OW.Man de uitsnede niet zelf kent (B1, man-kern.js KADER) zet dit hem erbij.
  OW.manPortret = function () {
    const K = OW.Man && OW.Man.KADER;
    if (K && !K.portret) K.portret = [-74, -6, 148, 148];
    return 'portret';
  };

  // Bij een promotie naar een nieuwe leeftijdstrap (venster "Nieuwe rang", ui/venster.js): eerst dichtbij zijn gezicht zoals
  // het was, dan wordt hij rustig ouder, en daarna gaat de camera terug naar de hele man. Bij minder beweging meteen de man
  // van nu. o = {van: rang, naar: rang, maat: hoogte in px}
  OW.manLeeftijd = function (doek, o) {
    o = o || {};
    const ch = w.S && w.S.profiel && w.S.profiel.char;
    if (!doek || !P() || !OW.Man || !ch) return null;
    const T = manToneel(doek, { maat: () => o.maat || 260 });
    const oud = P().spec(ch, {}, { rang: o.van }), nieuw = P().spec(ch, {}, { rang: o.naar });
    const aan = kledingNu();
    doek.hidden = false;
    if (minderBeweging()) { T.zet(nieuw, aan); return T; }
    T.zet(oud, aan);
    setTimeout(() => { if (doek.isConnected) T.zoom('gezicht'); }, 350);
    setTimeout(() => {
      if (!doek.isConnected) { T.stop(); return; }
      T.zet(nieuw, aan, { overgang: 'leeftijd', klaar: () => setTimeout(() => { if (doek.isConnected) T.zoom(null); }, 700) });
    }, 1300);
    return T;
  };
  OW.manToneel.ZOOM = ZOOM;
  OW.manToneel.KANTEN = KANTEN;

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
