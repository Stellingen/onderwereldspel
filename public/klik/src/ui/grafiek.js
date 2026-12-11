/* ui/grafiek.js (M2-14, ontwerp 03 §4.4 "Grafiek" en §8): de koersgrafiek, zonder bibliotheek.
 *
 *   OW.grafiek(doel, { hoogte, koers(p), tijd(t, lang) }) → { zet(punten, {naam, periode}), voeg([t, p]), weg() }
 *       punten   [[t (ms), prijs], …], oudste eerst
 *       koers    prijs → tekst ("€ 12,95"); tijd: ms → tekst ("14:32" of "3 dec 14:32")
 *   OW.grafiek.lttb(punten, n)   uitdunnen tot n punten (Largest Triangle Three Buckets), houdt eerste en laatste
 *   OW.grafiek.vonk(punten, {breed, hoog})   een vonklijntje als SVG-tekst (lijst op de beurs)
 *
 * SVG op de echte pixelmaat (ResizeObserver, viewBox = breedte × hoogte in px, geen preserveAspectRatio="none"), zodat
 * lijnen scherp blijven. Uitdunnen tot 1 punt per 2 px. As: alleen hoogste en laagste waarde, begin- en eindtijd. Groen
 * als de periode hoger eindigt, rood als lager (met het woord in de zin ernaast). Een nieuwe koers zet alleen de `d` van
 * lijn en vlak opnieuw; het eindpunt schuift met transform en geeft één puls. De schaal blijft staan zolang de nieuwe
 * koers erin past, zodat de lijn niet bij elke tik verspringt.
 * Slepen (touch-action: pan-y) of de pijltjes tonen koers en tijd onder de vinger; Home en End springen naar begin en
 * eind. De tekening is aria-hidden; ernaast staat een zin en een knop "Toon als tabel".
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const TX = () => OW.teksten.beurs.grafiek;
  const NS = 'http://www.w3.org/2000/svg';
  let volg = 0;

  // ---------------------------------------------------------------- uitdunnen (LTTB)
  function lttb(p, n) {
    if (!p || p.length <= n || n < 3) return p ? p.slice() : [];
    const uit = [p[0]];
    const emmer = (p.length - 2) / (n - 2);
    let a = 0;
    for (let i = 0; i < n - 2; i++) {
      // gemiddelde van de volgende emmer
      const v0 = Math.floor((i + 1) * emmer) + 1, v1 = Math.min(p.length, Math.floor((i + 2) * emmer) + 1);
      let gx = 0, gy = 0;
      for (let j = v0; j < v1; j++) { gx += p[j][0]; gy += p[j][1]; }
      const m = Math.max(1, v1 - v0);
      gx /= m; gy /= m;
      const b0 = Math.floor(i * emmer) + 1, b1 = Math.floor((i + 1) * emmer) + 1;
      let beste = b0, max = -1;
      for (let j = b0; j < b1; j++) {
        const opp = Math.abs((p[a][0] - gx) * (p[j][1] - p[a][1]) - (p[a][0] - p[j][0]) * (gy - p[a][1]));
        if (opp > max) { max = opp; beste = j; }
      }
      uit.push(p[beste]);
      a = beste;
    }
    uit.push(p[p.length - 1]);
    return uit;
  }

  const r1 = x => Math.round(x * 10) / 10;

  // ---------------------------------------------------------------- vonklijntje (vast formaat, tekst voor in een rij)
  function vonk(punten, o) {
    o = o || {};
    const B = o.breed || 72, H = o.hoog || 28;
    if (!punten || punten.length < 2) return `<svg class="vonk" width="${B}" height="${H}" viewBox="0 0 ${B} ${H}" aria-hidden="true" focusable="false"><line x1="0" x2="${B}" y1="${H / 2 + 0.5}" y2="${H / 2 + 0.5}" class="vonk__leeg"/></svg>`;
    const p = lttb(punten, Math.floor(B / 2));
    let lo = Infinity, hi = -Infinity;
    for (const x of p) { if (x[1] < lo) lo = x[1]; if (x[1] > hi) hi = x[1]; }
    const t0 = p[0][0], t1 = p[p.length - 1][0] || t0 + 1;
    const span = hi - lo || hi * 0.01 || 1;
    const X = t => r1(1 + (t - t0) / Math.max(1, t1 - t0) * (B - 2));
    const Y = v => r1(2 + (hi - v) / span * (H - 4));
    const d = p.map((x, i) => (i ? 'L' : 'M') + X(x[0]) + ' ' + Y(x[1])).join('');
    const op = p[p.length - 1][1] >= p[0][1];
    return `<svg class="vonk vonk--${op ? 'op' : 'neer'}" width="${B}" height="${H}" viewBox="0 0 ${B} ${H}" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;
  }

  // ---------------------------------------------------------------- de grote grafiek
  function grafiek(doel, o) {
    o = o || {};
    const n = ++volg;
    const H = o.hoogte || 220;
    const BOVEN = 26, ONDER = 22, RECHTS = 10;
    const koers = o.koers || (p => String(p));
    const tijd = o.tijd || (t => OW.tijd.klok(t));
    const st = { punten: [], getekend: [], breed: 0, lo: 0, hi: 1, naam: '', periode: '', cursor: -1, tabel: false };

    const wortel = document.createElement('div');
    wortel.className = 'grafiek';
    OW.morph(wortel, h`<div class="grafiek__doek" tabindex="0" role="group" aria-roledescription="grafiek" aria-describedby="gf${n}-z gf${n}-b">
        <svg class="grafiek__svg" aria-hidden="true" focusable="false" xmlns="${NS}">
          <defs><linearGradient id="gf${n}-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".26"/><stop offset=".9" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
          <line class="grafiek__hulp grafiek__hulp--hoog" x1="0"/><line class="grafiek__hulp grafiek__hulp--laag" x1="0"/>
          <path class="grafiek__vlak" fill="url(#gf${n}-v)"/>
          <path class="grafiek__lijn"/>
          <line class="grafiek__wijzer" y1="0"/>
          <g class="grafiek__eind"><circle class="grafiek__puls" r="5"/><circle class="grafiek__stip" r="4"/></g>
          <circle class="grafiek__cursor" r="5"/>
        </svg>
        <span class="grafiek__as grafiek__as--hoog"></span><span class="grafiek__as grafiek__as--laag"></span>
        <span class="grafiek__tip" hidden><b></b><small></small></span>
      </div>
      <div class="grafiek__tijden" aria-hidden="true"><span></span><span></span></div>
      <p class="grafiek__zin" id="gf${n}-z"></p>
      <p class="vh" id="gf${n}-b">${TX().bediening}</p>
      <p class="vh grafiek__lees" aria-live="polite"></p>
      <button type="button" class="link grafiek__tabelknop" aria-expanded="false" aria-controls="gf${n}-t">${TX().toonTabel}</button>
      <div class="tabel-wrap grafiek__tabel" id="gf${n}-t" hidden></div>`.html);
    const doel_ = typeof doel === 'string' ? document.querySelector(doel) : doel;
    doel_.replaceChildren(wortel);

    const $ = s => wortel.querySelector(s);
    const doek = $('.grafiek__doek'), svg = $('svg'), lijn = $('.grafiek__lijn'), vlak = $('.grafiek__vlak');
    const hoog = $('.grafiek__hulp--hoog'), laag = $('.grafiek__hulp--laag');
    const eind = $('.grafiek__eind'), puls = $('.grafiek__puls'), wijzer = $('.grafiek__wijzer'), cursor = $('.grafiek__cursor');
    const asHoog = $('.grafiek__as--hoog'), asLaag = $('.grafiek__as--laag'), tip = $('.grafiek__tip');
    const tijden = $('.grafiek__tijden').children, zin = $('.grafiek__zin'), lees = $('.grafiek__lees');
    const tabelKnop = $('.grafiek__tabelknop'), tabel = $('.grafiek__tabel');
    svg.setAttribute('height', H);
    doek.style.blockSize = H + 'px';

    const zetT = (el, t) => { if (el.textContent !== t) el.textContent = t; };
    const pw = () => Math.max(10, st.breed - RECHTS);
    const ph = () => H - BOVEN - ONDER;
    const X = t => {
      const p = st.punten, t0 = p[0][0], t1 = p[p.length - 1][0];
      return t1 > t0 ? (t - t0) / (t1 - t0) * pw() : pw();
    };
    const Y = v => BOVEN + (st.hi - v) / ((st.hi - st.lo) || 1) * ph();

    // schaal: blijft staan zolang de koersen erin passen en hem nog redelijk vullen
    function schaal(lo, hi, opnieuw) {
      const span = hi - lo;
      const ruim = Math.max(span * 0.08, hi * 0.002, 1e-4);
      const past = lo >= st.lo && hi <= st.hi && span >= (st.hi - st.lo) * 0.55;
      if (!opnieuw && past) return;
      st.lo = lo - ruim; st.hi = hi + ruim;
    }

    function teken(opnieuw) {
      const p = st.punten;
      if (!st.breed) return;
      svg.setAttribute('width', st.breed);
      svg.setAttribute('viewBox', `0 0 ${st.breed} ${H}`);
      if (p.length < 1) {
        lijn.setAttribute('d', ''); vlak.setAttribute('d', ''); wortel.classList.add('is-leeg');
        zetT(asHoog, ''); zetT(asLaag, ''); zetT(tijden[0], ''); zetT(tijden[1], '');
        return;
      }
      let lo = Infinity, hi = -Infinity, iLo = 0, iHi = 0;
      for (let i = 0; i < p.length; i++) { const v = p[i][1]; if (v < lo) { lo = v; iLo = i; } if (v > hi) { hi = v; iHi = i; } }
      schaal(lo, hi, opnieuw);
      const d = st.getekend = lttb(p, Math.max(8, Math.floor(st.breed / 2)));
      let pad = '';
      for (let i = 0; i < d.length; i++) pad += (i ? 'L' : 'M') + r1(X(d[i][0])) + ' ' + r1(Y(d[i][1]));
      if (d.length === 1) pad += 'L' + r1(pw()) + ' ' + r1(Y(d[0][1]));
      lijn.setAttribute('d', pad);
      vlak.setAttribute('d', pad + `L${r1(d.length === 1 ? pw() : X(d[d.length - 1][0]))} ${H - ONDER}L0 ${H - ONDER}Z`);
      const op = p[p.length - 1][1] >= p[0][1];
      wortel.classList.toggle('grafiek--op', op);
      wortel.classList.toggle('grafiek--neer', !op);
      // hulplijnen op de hoogste en laagste koers, op een halve pixel voor een scherpe lijn
      const yh = Math.round(Y(hi)) + 0.5, yl = Math.round(Y(lo)) + 0.5;
      for (const [l, y] of [[hoog, yh], [laag, yl]]) { l.setAttribute('x2', st.breed); l.setAttribute('y1', y); l.setAttribute('y2', y); }
      zetT(asHoog, koers(hi)); zetT(asLaag, koers(lo));
      // label boven de hoogste lijn, onder de laagste; aan de kant waar het minst in de weg zit
      const links = (i) => X(p[i][0]) > pw() * 0.55;
      asHoog.style.transform = `translate(${links(iHi) ? 0 : st.breed - asHoog.offsetWidth}px, ${Math.max(0, yh - 20)}px)`;
      asLaag.style.transform = `translate(${links(iLo) ? 0 : st.breed - asLaag.offsetWidth}px, ${Math.min(H - 18, yl + 3)}px)`;
      const lang = p[p.length - 1][0] - p[0][0] > 864e5 * 1.01;
      zetT(tijden[0], tijd(p[0][0], lang)); zetT(tijden[1], tijd(p[p.length - 1][0], lang));
      const lx = r1(d.length === 1 ? pw() : X(p[p.length - 1][0])), ly = r1(Y(p[p.length - 1][1]));
      wortel.classList.remove('is-leeg');
      eind.style.transform = `translate(${lx}px, ${ly}px)`;
      // zin en tabel
      zetT(zin, TX().zin(st.naam, st.periode, koers(p[0][1]), koers(p[p.length - 1][1]), koers(hi), koers(lo)));
      if (st.tabel) tekenTabel();
      if (st.cursor >= 0) toonCursor(Math.min(st.cursor, d.length - 1), false);
    }

    function tekenTabel() {
      const p = st.punten;
      const n = Math.min(12, p.length);
      const rij = [];
      for (let i = 0; i < n; i++) rij.push(p[Math.round(i * (p.length - 1) / Math.max(1, n - 1))]);
      const lang = p.length > 1 && p[p.length - 1][0] - p[0][0] > 864e5 * 1.01;
      OW.morph(tabel, h`<table class="tabel"><caption class="vh">${zin.textContent}</caption>
        <thead><tr><th scope="col">${TX().tijd}</th><th scope="col" class="r">${TX().koers}</th></tr></thead>
        <tbody>${rij.map(x => h`<tr><td>${tijd(x[0], lang)}</td><td class="r">${koers(x[1])}</td></tr>`)}</tbody></table>`.html);
    }

    // ---------------------------------------------------------------- wijzer onder de vinger of met de pijltjes
    function toonCursor(i, zeg) {
      const d = st.getekend;
      if (!d.length) return;
      i = Math.max(0, Math.min(d.length - 1, i));
      st.cursor = i;
      const x = r1(X(d[i][0])), y = r1(Y(d[i][1]));
      wijzer.setAttribute('x1', x); wijzer.setAttribute('x2', x); wijzer.setAttribute('y2', H - ONDER);
      wijzer.style.opacity = '1';
      cursor.setAttribute('cx', x); cursor.setAttribute('cy', y); cursor.style.opacity = '1';
      const lang = st.punten[st.punten.length - 1][0] - st.punten[0][0] > 864e5 * 1.01;
      const k = koers(d[i][1]), tk = tijd(d[i][0], lang);
      zetT(tip.firstChild, k); zetT(tip.lastChild, tk);
      tip.hidden = false;
      const b = tip.offsetWidth;
      tip.style.transform = `translate(${Math.round(Math.max(0, Math.min(st.breed - b, x - b / 2)))}px, 0)`;
      wortel.classList.add('is-wijst');
      if (zeg) zetT(lees, k + ', ' + tk);
    }
    function verbergCursor() {
      st.cursor = -1;
      wijzer.style.opacity = '0'; cursor.style.opacity = '0';
      tip.hidden = true;
      wortel.classList.remove('is-wijst');
    }
    function indexBij(px) {
      const d = st.getekend;
      let a = 0, b = d.length - 1;
      while (b - a > 1) { const m = (a + b) >> 1; if (X(d[m][0]) < px) a = m; else b = m; }
      return Math.abs(X(d[a][0]) - px) <= Math.abs(X(d[b][0]) - px) ? a : b;
    }
    const opPunt = e => {
      if (!st.getekend.length) return;
      const r = doek.getBoundingClientRect();
      toonCursor(indexBij(e.clientX - r.left), false);
    };
    doek.addEventListener('pointerdown', opPunt);
    doek.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) opPunt(e); });
    doek.addEventListener('pointerleave', () => { if (document.activeElement !== doek) verbergCursor(); });
    doek.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') setTimeout(verbergCursor, 1600); });
    doek.addEventListener('blur', verbergCursor);
    doek.addEventListener('keydown', e => {
      const d = st.getekend;
      if (!d.length) return;
      const nu = st.cursor < 0 ? d.length - 1 : st.cursor;
      let i = null;
      if (e.code === 'ArrowLeft') i = st.cursor < 0 ? nu : nu - (e.shiftKey ? 10 : 1);
      else if (e.code === 'ArrowRight') i = nu + (e.shiftKey ? 10 : 1);
      else if (e.code === 'Home') i = 0;
      else if (e.code === 'End') i = d.length - 1;
      else if (e.code === 'Escape' && st.cursor >= 0) { verbergCursor(); e.stopPropagation(); e.preventDefault(); return; }
      if (i === null) return;
      e.preventDefault();
      toonCursor(i, true);
    });
    tabelKnop.addEventListener('click', () => {
      st.tabel = !st.tabel;
      tabel.hidden = !st.tabel;
      tabelKnop.setAttribute('aria-expanded', String(st.tabel));
      tabelKnop.textContent = st.tabel ? TX().verbergTabel : TX().toonTabel;
      if (st.tabel) tekenTabel();
    });

    // vaste pixelmaat: alleen opnieuw tekenen als de breedte echt verandert
    const ro = new ResizeObserver(lijst => {
      const b = Math.round(lijst[0].contentRect.width);
      if (b && b !== st.breed) { st.breed = b; teken(true); }
    });
    ro.observe(doek);

    return {
      el: wortel,
      zet(punten, meta) {
        st.punten = (punten || []).filter(x => x && isFinite(x[1]));
        if (meta) { st.naam = meta.naam || st.naam; st.periode = meta.periode || st.periode; }
        verbergCursor();
        if (!st.punten.length) zetT(zin, TX().geenPunten);
        if (!st.breed) st.breed = Math.round(doek.clientWidth);
        teken(true);
      },
      // één nieuwe koers: lijn en vlak opnieuw, het eindpunt schuift en geeft één puls
      voeg(punt, houd) {
        if (!punt || !isFinite(punt[1])) return;
        const p = st.punten;
        if (p.length && punt[0] <= p[p.length - 1][0]) {
          if (punt[0] === p[p.length - 1][0] && punt[1] === p[p.length - 1][1]) return;
          p[p.length - 1] = [Math.max(punt[0], p[p.length - 1][0]), punt[1]];
        } else {
          p.push(punt);
          // het venster schuift mee: wat ouder is dan de periode valt eraf
          if (houd) while (p.length > 2 && p[0][0] < punt[0] - houd) p.shift();
        }
        teken(false);
        if (puls.animate && !(w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
          puls.animate([{ transform: 'scale(1)', opacity: 0.55 }, { transform: 'scale(3)', opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.05,.7,.1,1)' });
        }
      },
      weg() { ro.disconnect(); wortel.remove(); }
    };
  }

  grafiek.lttb = lttb;
  grafiek.vonk = vonk;
  OW.grafiek = grafiek;
})(globalThis);
