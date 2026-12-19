/* casino/spel-kraslot.js (M4-S Krasloten, ontwerp 07 v2 §2.6 en §4.5): 9 vakjes, drie gelijke bedragen = dat bedrag.
 *
 * Het casino speelt alleen met spelgeld; er wordt nergens om echt geld gespeeld.
 *
 * De server trekt de kaart; het lot is een eenklapsronde. Wat onder het laagje zit komt alleen op het onderste canvas en
 * nooit in de DOM of een aria-tekst voor het vakje open is. Krassen: een canvas met folie (alpha) over de kaart;
 * pointerdown met setPointerCapture, punten uit getCoalescedEvents(), één keer per frame tekenen met destination-out
 * (lijn van 44 px), dekking per vak in een raster van 8 × 8 (geen getImageData); bij 55% valt de folie van dat vak.
 * Er loopt alleen een frame zolang je krast. "Alles open" haalt de rest weg. Je mag al krassen terwijl het lot nog
 * gekocht wordt: de kaart verschijnt eronder zodra de server antwoordt.
 * Verversen: het lot staat er weer, met de vakjes die je al open had.
 *
 * Toetsen: spatie = hoofdknop (lot kopen, of alles open), + en − = inzet, K = lot kopen, A = alles open, pijltjes en
 * Enter op een vakje = dat vakje open.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const C = OW.casino;
  const { h } = OW;
  const geld = c => OW.geld.tekst(c, c % 100 ? { centen: true } : { soort: 'gewoon' });
  const RASTER = 8, DREMPEL = 0.55, PEN = 44;

  C.spel('kraslot', { maak });

  const KLANK = {
    'ks.kras': (t, o, g) => { g.geruis(t, 0.07, { freq: 4200 + ((o && o.v) || 0) * 900, q: 1.2, sterkte: 0.1, offset: t * 13 }); },
    'ks.open': (t, o, g) => { g.toon(t, 740, 0.12, { vorm: 'triangle', sterkte: 0.08 }); g.geruis(t, 0.05, { freq: 6000, q: 3, sterkte: 0.05 }); },
    'ks.koop': (t, o, g) => { g.geruis(t, 0.08, { freq: 2600, q: 1, sterkte: 0.18 }); g.toon(t + 0.02, 520, 0.08, { vorm: 'triangle', sterkte: 0.07 }); }
  };
  const TERUG = { 'ks.kras': 'weg', 'ks.open': 'klak', 'ks.koop': 'fiche' };
  let aangemeld = false;
  function meldKlanken() { if (aangemeld || typeof C.geluid.klank !== 'function') return; for (const n in KLANK) C.geluid.klank(n, KLANK[n]); aangemeld = true; }

  function maak(schil) {
    meldKlanken();
    const K = C.data.v1.kraslot;
    const vk = schil.voorkeur();
    const eigen = typeof C.geluid.klank === 'function';
    const klank = (n, o) => schil.geluid.speel(eigen ? n : TERUG[n], Object.assign({ sterkte: 0.6 }, o));
    const breed = () => !!(w.matchMedia && w.matchMedia('(min-width: 1024px)').matches);

    let fase = 'rust';                    // rust · koop · kras · klaar
    let ronde = null;
    let gratis = false;
    let inzet = Number.isSafeInteger(vk.inzet) ? vk.inzet : 0;
    let gestopt = false;
    const dekking = [];                   // per vak een Uint8Array(64)
    const open = new Array(9).fill(false);
    for (let i = 0; i < 9; i++) dekking.push(new Uint8Array(RASTER * RASTER));

    function limieten() {
      let l = schil.limieten();
      if (!l) {
        try { const xp = (w.T && w.T.tegoed && w.T.tegoed.xp) || 0; l = C.data.limieten(Math.max(OW.regels.rangen.stand(xp).rang, 2), OW.regels.lid.tier((w.T && w.T.tier) || 0)); } catch (e) { l = { minInzet: 100, maxInzet: { kraslot: 1000 } }; }
      }
      return { min: l.minInzet, max: l.maxInzet.kraslot };
    }
    function treden() { const L = limieten(); const t = C.data.LADDER.map(e => e * 100).filter(c => c >= L.min && c <= L.max); return t.length ? t : [L.min]; }
    function zetInzet(c) { const t = treden(); if (!t.includes(c)) c = t.filter(x => x <= c).pop() || t[0]; inzet = c; vk.inzet = c; }
    zetInzet(inzet || treden()[0]);   // begin op de laagste inzet, zoals elk spel
    const aantalGratis = () => (C.speler && C.speler.gratis_kras) || 0;

    // ---------------------------------------------------------------- opbouw
    const vakken = []; for (let i = 0; i < 9; i++) vakken.push(h`<button type="button" class="ks__vak" data-vak="${i}" tabindex="${i ? -1 : 0}" aria-label="Vak ${i + 1}: nog niet gekrast"></button>`);
    OW.morph(schil.veld, h`<div class="ks" data-fase="rust">
      <div class="ks__kiosk" aria-hidden="true"><span class="ks__luifel"></span></div>
      <div class="ks__lot" data-lot>
        <div class="ks__kop"><p class="ks__merk">Gouden Lot</p><p class="ks__regel" data-regel>Drie gelijke bedragen = prijs</p></div>
        <div class="ks__vlak" data-vlak>
          <canvas class="ks__bodem" data-bodem></canvas>
          <canvas class="ks__folie" data-folie></canvas>
          <div class="ks__vakken" data-vakken>${vakken}</div>
          <div class="ks__schilfers" data-schilfers aria-hidden="true"></div>
        </div>
        <p class="ks__uit" data-ksuit hidden></p>
        <p class="ks__prijs" data-prijs></p>
      </div>
      <button type="button" class="ks__gratis" data-ks="gratis" hidden></button>
    </div>`.html);
    OW.morph(schil.balk, h`<div class="ks-balk">
      <div class="ks-balk__inzet" data-rust>
        <button type="button" class="ks-balk__stap" data-ks="lager" aria-label="Goedkoper lot">−</button>
        <p class="ks-balk__bedrag"><span>Inzet</span><b class="getal" data-inzet></b></p>
        <button type="button" class="ks-balk__stap" data-ks="hoger" aria-label="Duurder lot">+</button>
      </div>
      <button type="button" class="knop knop--hoofd knop--groot ks-balk__hoofd" data-ks="hoofd"><span class="ks-balk__woord" data-woord>Koop een lot</span><span class="ks-balk__geld getal" data-geld></span></button>
    </div>`.html);
    const q = s => schil.veld.querySelector(s);
    const el = {
      ks: q('.ks'), lot: q('[data-lot]'), vlak: q('[data-vlak]'), bodem: q('[data-bodem]'), folie: q('[data-folie]'), vakken: q('[data-vakken]'),
      schilfers: q('[data-schilfers]'), uit: q('[data-ksuit]'), prijs: q('[data-prijs]'), regel: q('[data-regel]'), gratis: q('[data-ks="gratis"]'),
      rust: schil.balk.querySelector('[data-rust]'), inzet: schil.balk.querySelector('[data-inzet]'), hoofd: schil.balk.querySelector('[data-ks="hoofd"]'),
      woord: schil.balk.querySelector('[data-woord]'), geld: schil.balk.querySelector('[data-geld]'),
      lager: schil.balk.querySelector('[data-ks="lager"]'), hoger: schil.balk.querySelector('[data-ks="hoger"]')
    };
    const vakKnop = i => el.vakken.children[i];

    // ---------------------------------------------------------------- maten en doeken
    let S = breed() ? 360 : 300;
    let dpr = Math.min(w.devicePixelRatio || 1, 2);
    const geo = () => { const pad = Math.round(S * 0.02), gat = Math.round(S * 0.02); return { pad, gat, V: (S - 2 * pad - 2 * gat) / 3 }; };
    let G = geo();
    const vakRect = i => [G.pad + (i % 3) * (G.V + G.gat), G.pad + Math.floor(i / 3) * (G.V + G.gat), G.V, G.V];
    let bctx = null, fctx = null;
    function maat() {
      S = breed() ? 360 : 300; G = geo();
      el.vlak.style.setProperty('--ks-maat', S + 'px');
      el.vlak.style.setProperty('--ks-pad', G.pad + 'px'); el.vlak.style.setProperty('--ks-gat', G.gat + 'px');
      for (const c of [el.bodem, el.folie]) { c.width = Math.round(S * dpr); c.height = Math.round(S * dpr); c.style.width = S + 'px'; c.style.height = S + 'px'; }
      bctx = el.bodem.getContext('2d', { alpha: false }); bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      fctx = el.folie.getContext('2d'); fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function rond(x, a, b, c, d, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + c, b, a + c, b + d, r); x.arcTo(a + c, b + d, a, b + d, r); x.arcTo(a, b + d, a, b, r); x.arcTo(a, b, a + c, b, r); x.closePath(); }

    // de kaart onder de folie: papier met guilloche, en (pas na het antwoord) de bedragen
    function tekenBodem(kaart, winst) {
      const x = bctx;
      x.fillStyle = '#F3E9D2'; x.fillRect(0, 0, S, S);
      for (let i = 0; i < 9; i++) {
        const [a, b, v] = vakRect(i);
        const p = x.createLinearGradient(a, b, a + v, b + v); p.addColorStop(0, '#FFF8E6'); p.addColorStop(1, '#E7D7B4');
        rond(x, a, b, v, v, v * 0.1); x.fillStyle = p; x.fill();
        // guilloche: fijne lijnen in de kleur van het papier
        x.save(); rond(x, a, b, v, v, v * 0.1); x.clip();
        x.strokeStyle = 'rgba(160,120,60,.16)'; x.lineWidth = 0.8;
        for (let r = 6; r < v; r += 7) { x.beginPath(); x.arc(a + v / 2, b + v / 2, r, 0, Math.PI * 2); x.stroke(); }
        x.restore();
        x.strokeStyle = 'rgba(120,80,30,.35)'; x.lineWidth = 1; rond(x, a + 0.5, b + 0.5, v - 1, v - 1, v * 0.1); x.stroke();
        if (!kaart) continue;
        const m = kaart.vak[i], bedrag = m * kaart.basis;
        const raak = winst && kaart.prijs && m === kaart.prijs;
        if (raak) { rond(x, a + 2, b + 2, v - 4, v - 4, v * 0.09); x.fillStyle = 'rgba(246,210,122,.55)'; x.fill(); x.lineWidth = 3; x.strokeStyle = '#C08A2A'; x.stroke(); }
        icoon(x, a + v / 2, b + v * 0.36, v * 0.2, m);
        const tekst = geld(bedrag);
        let fs = Math.round(v * 0.25); x.font = `800 ${fs}px "Big Shoulders Text", "Big Shoulders Display", sans-serif`;
        while (x.measureText(tekst).width > v * 0.86 && fs > 10) { fs--; x.font = `800 ${fs}px "Big Shoulders Text", "Big Shoulders Display", sans-serif`; }
        x.textAlign = 'center'; x.textBaseline = 'middle';
        const kl = m >= 1000 ? '#8A5F10' : m >= 100 ? '#5A2A8A' : m >= 20 ? '#9A1E28' : m >= 5 ? '#14603F' : '#2C4A7A';
        x.fillStyle = 'rgba(0,0,0,.18)'; x.fillText(tekst, a + v / 2 + 1.5, b + v * 0.74 + 1.5);
        x.fillStyle = kl; x.fillText(tekst, a + v / 2, b + v * 0.74);
      }
    }
    function icoon(x, cx, cy, r, m) {
      if (m >= 1000) {          // diamant
        x.beginPath(); x.moveTo(cx - r, cy - r * 0.3); x.lineTo(cx - r * 0.5, cy - r * 0.8); x.lineTo(cx + r * 0.5, cy - r * 0.8); x.lineTo(cx + r, cy - r * 0.3); x.lineTo(cx, cy + r); x.closePath();
        x.fillStyle = '#7FD8F0'; x.fill(); x.strokeStyle = '#1E6A80'; x.lineWidth = 1.5; x.stroke();
        x.beginPath(); x.moveTo(cx - r * 0.5, cy - r * 0.8); x.lineTo(cx - r * 0.2, cy - r * 0.3); x.lineTo(cx, cy + r); x.moveTo(cx + r * 0.5, cy - r * 0.8); x.lineTo(cx + r * 0.2, cy - r * 0.3); x.lineTo(cx, cy + r); x.moveTo(cx - r, cy - r * 0.3); x.lineTo(cx + r, cy - r * 0.3); x.stroke();
        x.fillStyle = 'rgba(255,255,255,.8)'; x.beginPath(); x.moveTo(cx - r * 0.45, cy - r * 0.7); x.lineTo(cx - r * 0.2, cy - r * 0.35); x.lineTo(cx - r * 0.7, cy - r * 0.35); x.closePath(); x.fill();
        return;
      }
      if (m >= 20) {            // goudstaven
        const staaf = (dx, dy) => { x.beginPath(); x.moveTo(cx + dx - r * 0.55, cy + dy + r * 0.25); x.lineTo(cx + dx - r * 0.35, cy + dy - r * 0.2); x.lineTo(cx + dx + r * 0.35, cy + dy - r * 0.2); x.lineTo(cx + dx + r * 0.55, cy + dy + r * 0.25); x.closePath(); x.fillStyle = m >= 100 ? '#E7B54A' : '#D49A3A'; x.fill(); x.strokeStyle = '#7A4E10'; x.lineWidth = 1.2; x.stroke(); x.fillStyle = 'rgba(255,245,200,.7)'; x.fillRect(cx + dx - r * 0.3, cy + dy - r * 0.15, r * 0.45, r * 0.08); };
        staaf(-r * 0.45, r * 0.35); staaf(r * 0.45, r * 0.35); staaf(0, -r * 0.1);
        return;
      }
      const n = m >= 10 ? 3 : m >= 5 ? 2 : 1;   // muntjes
      for (let i = 0; i < n; i++) {
        const dy = r * 0.45 - i * r * 0.32;
        x.beginPath(); x.ellipse(cx, cy + dy + 2, r * 0.7, r * 0.28, 0, 0, Math.PI * 2); x.fillStyle = '#9A6A14'; x.fill();
        x.beginPath(); x.ellipse(cx, cy + dy, r * 0.7, r * 0.28, 0, 0, Math.PI * 2); x.fillStyle = '#F0C860'; x.fill(); x.strokeStyle = '#8A5F10'; x.lineWidth = 1; x.stroke();
      }
    }
    // de folie: metaal met een glanzende baan, reliëfmuntjes en "KRAS" per vak; alleen bij een nieuw lot
    let folieBeeld = null;
    function bakFolie() {
      const c = C.bord.nieuwDoek(Math.round(S * dpr), Math.round(S * dpr)), x = c.getContext('2d');
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (let i = 0; i < 9; i++) {
        const [a, b, v] = vakRect(i);
        const g = x.createLinearGradient(a, b, a + v, b + v);
        g.addColorStop(0, '#E4E8EE'); g.addColorStop(0.35, '#AEB6C2'); g.addColorStop(0.5, '#F4F6FA'); g.addColorStop(0.65, '#9AA3B0'); g.addColorStop(1, '#6E7784');
        rond(x, a, b, v, v, v * 0.1); x.fillStyle = g; x.fill();
        x.save(); rond(x, a, b, v, v, v * 0.1); x.clip();
        for (let ry = 0; ry < 3; ry++) for (let rx = 0; rx < 3; rx++) {
          const mx = a + v * (0.2 + rx * 0.3), my = b + v * (0.2 + ry * 0.3);
          x.beginPath(); x.arc(mx + 0.8, my + 0.8, v * 0.08, 0, Math.PI * 2); x.fillStyle = 'rgba(40,46,60,.25)'; x.fill();
          x.beginPath(); x.arc(mx, my, v * 0.08, 0, Math.PI * 2); x.fillStyle = 'rgba(255,255,255,.35)'; x.fill();
        }
        x.restore();
        x.font = `800 ${Math.round(v * 0.17)}px "Big Shoulders Text", "Big Shoulders Display", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillStyle = 'rgba(30,34,44,.35)'; x.fillText('KRAS', a + v / 2 + 1, b + v / 2 + 1);
        x.fillStyle = 'rgba(255,255,255,.9)'; x.fillText('KRAS', a + v / 2, b + v / 2);
        x.strokeStyle = 'rgba(255,255,255,.65)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(a + v * 0.12, b + 1.5); x.lineTo(a + v * 0.88, b + 1.5); x.stroke();
      }
      folieBeeld = c;
    }
    function nieuweFolie() {
      if (!folieBeeld) bakFolie();
      fctx.save(); fctx.setTransform(1, 0, 0, 1, 0, 0); fctx.globalCompositeOperation = 'copy'; fctx.drawImage(folieBeeld, 0, 0); fctx.restore();
      for (let i = 0; i < 9; i++) { dekking[i].fill(0); open[i] = false; }
      zetVakken();
    }

    // ---------------------------------------------------------------- krassen
    let pen = null;                       // {id, x, y}
    const wacht = [];                     // [x0, y0, x1, y1] nog te tekenen
    let raf = 0, laatsteGeluid = 0, laatsteSchilfer = 0;
    function lokaal(e) { const r = el.folie.getBoundingClientRect(); return [(e.clientX - r.left) * S / r.width, (e.clientY - r.top) * S / r.height]; }
    function opPen(e) {
      if (fase === 'klaar' || !kanKrassen()) return;
      e.preventDefault();
      try { el.folie.setPointerCapture(e.pointerId); } catch (x) { /* niet overal */ }
      const [x, y] = lokaal(e);
      pen = { id: e.pointerId, x, y };
      if (fase === 'rust') koop(false);               // krassen op een nieuw lot = het kopen
      wacht.push([x, y, x + 0.01, y]);
      vraagFrame();
    }
    function beweegPen(e) {
      if (!pen || e.pointerId !== pen.id) return;
      const lijst = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const p of (lijst.length ? lijst : [e])) {
        const [x, y] = lokaal(p);
        wacht.push([pen.x, pen.y, x, y]);
        pen.x = x; pen.y = y;
      }
      vraagFrame();
    }
    function losPen(e) { if (pen && (!e || e.pointerId === pen.id)) pen = null; }
    function vraagFrame() { if (!raf) raf = w.requestAnimationFrame(frame); }
    function frame() {
      raf = 0;
      if (!wacht.length) return;
      const x = fctx;
      x.save(); x.globalCompositeOperation = 'destination-out'; x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = PEN; x.strokeStyle = '#000';
      x.beginPath();
      let lengte = 0;
      for (const [x0, y0, x1, y1] of wacht) { x.moveTo(x0, y0); x.lineTo(x1, y1); lengte += Math.hypot(x1 - x0, y1 - y0); dek(x0, y0, x1, y1); }
      x.stroke(); x.restore();
      const laatste = wacht[wacht.length - 1];
      wacht.length = 0;
      const nu = w.performance.now();
      if (lengte > 3 && nu - laatsteGeluid > 70) { laatsteGeluid = nu; klank('ks.kras', { v: Math.min(1, lengte / 40) }); }
      if (lengte > 3 && nu - laatsteSchilfer > 55) { laatsteSchilfer = nu; schilfer(laatste[2], laatste[3]); }
      for (let i = 0; i < 9; i++) if (!open[i] && telDek(i) >= DREMPEL) openVak(i, true);
    }
    // dekking: elk vakje in 8 × 8, een cel telt als het midden onder de pen lag
    function dek(x0, y0, x1, y1) {
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 5));
      const r2 = (PEN / 2) * (PEN / 2);
      for (let s = 0; s <= n; s++) {
        const px = x0 + (x1 - x0) * s / n, py = y0 + (y1 - y0) * s / n;
        for (let i = 0; i < 9; i++) {
          if (open[i]) continue;
          const [a, b, v] = vakRect(i);
          if (px < a - PEN / 2 || px > a + v + PEN / 2 || py < b - PEN / 2 || py > b + v + PEN / 2) continue;
          const c = v / RASTER, d = dekking[i];
          for (let gy = 0; gy < RASTER; gy++) for (let gx = 0; gx < RASTER; gx++) {
            const cx = a + (gx + 0.5) * c - px, cy = b + (gy + 0.5) * c - py;
            if (cx * cx + cy * cy <= r2) d[gy * RASTER + gx] = 1;
          }
        }
      }
    }
    function telDek(i) { let n = 0; for (const v of dekking[i]) n += v; return n / (RASTER * RASTER); }
    function kanKrassen() { return fase === 'rust' || fase === 'koop' || fase === 'kras'; }
    const schilferPool = [];
    function schilfer(px, py) {
      if (schil.minderBeweging()) return;
      let s = schilferPool.find(x => !x.bezig);
      if (!s) { if (schilferPool.length >= 10) return; const e = document.createElement('span'); e.className = 'ks__schilfer'; el.schilfers.append(e); s = { e, bezig: false }; schilferPool.push(s); }
      s.bezig = true;
      const dx = (Math.random() - 0.5) * 40, rot = (Math.random() - 0.5) * 300;
      const a = s.e.animate([{ transform: `translate(${px}px,${py}px) rotate(0deg)`, opacity: 1 }, { transform: `translate(${px + dx}px,${py + 70}px) rotate(${rot}deg)`, opacity: 0 }], { duration: 650, easing: 'cubic-bezier(.3,.1,.6,1)' });
      a.onfinish = () => { s.bezig = false; };
    }
    // een vak helemaal open: de folie eraf (alleen als de kaart er is; anders wacht hij op het antwoord)
    function openVak(i, metGeluid) {
      if (open[i]) return;
      if (!ronde) { dekking[i].fill(1); return; }            // de kaart komt nog: hij gaat open zodra hij er is
      open[i] = true;
      const [a, b, v] = vakRect(i);
      fctx.clearRect(a - 1, b - 1, v + 2, v + 2);
      if (metGeluid) klank('ks.open');
      const k = vakKnop(i);
      if (k && k.animate && !schil.minderBeweging()) k.animate([{ transform: 'scale(1.08)', opacity: 0.6 }, { transform: 'scale(1)', opacity: 0 }], { duration: 300, easing: 'ease-out' });
      zetVakken();
      bewaarOpen();
      if (open.every(Boolean)) klaar(false);
    }
    function allesOpen() {
      if (fase !== 'kras' || !ronde) return;
      const dicht = []; for (let i = 0; i < 9; i++) if (!open[i]) dicht.push(i);
      if (schil.minderBeweging()) { for (const i of dicht) openVak(i, false); return; }
      dicht.forEach((i, n) => setTimeout(() => { if (!gestopt && ronde) { const [a, b, v] = vakRect(i); schilfer(a + v / 2, b + v / 2); openVak(i, n === dicht.length - 1); } }, n * 70));
    }
    function bewaarOpen() { if (!ronde) return; try { w.sessionStorage.setItem('ow_kras_' + ronde.ronde_id, open.map(x => (x ? 1 : 0)).join('')); } catch (e) { /* uit */ } }

    // ---------------------------------------------------------------- de ronde
    function kaartVan(r) { const z = r.zicht || {}; return { vak: z.vak, prijs: z.prijs, basis: z.basis || r.inzet }; }
    async function koop(metKnop) {
      if (fase !== 'rust' && fase !== 'klaar') return;
      if (fase === 'klaar') wis();
      const isGratis = gratis;
      if (!isGratis && inzet > schil.saldo()) { schil.melding('Daar heb je niet genoeg spelgeld voor.', 'fout'); schil.geluid.speel('fout'); return; }
      fase = 'koop';
      ronde = null;
      schil.melding('');
      if (!isGratis) schil.toonSaldo(schil.saldo() - inzet);
      klank('ks.koop');
      if (metKnop && el.lot.animate && !schil.minderBeweging()) el.lot.animate([{ transform: 'translateY(-14px) rotate(-1.5deg)', opacity: 0.4 }, { transform: 'translateY(0) rotate(0)', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
      tekenBalk();
      vk.inzet = inzet; schil.bewaar();
      const r = await schil.ronde(isGratis ? { inzet: 0, keuze: { gratis: true } } : { inzet });
      if (gestopt) return;
      if (!r) { fase = 'rust'; schil.toonSaldo(null); tekenBalk(); return; }
      if (isGratis && C.speler) C.speler.gratis_kras = Math.max(0, aantalGratis() - 1);
      gratis = false;
      neemLot(r, null);
    }
    // een lot op tafel: kaart onder de folie, en de vakjes die al open waren (gekrast voor het antwoord of voor verversen)
    function neemLot(r, masker) {
      ronde = r;
      fase = 'kras';
      tekenBodem(kaartVan(r), false);
      el.regel.textContent = r.inzet ? `Lot van ${geld(r.inzet)} · drie gelijke = prijs` : `Gratis lot · drie gelijke = prijs`;
      tekenBalk();
      zetPrijs();
      for (let i = 0; i < 9; i++) if ((masker && masker[i] === '1') || telDek(i) >= DREMPEL) openVak(i, false);
    }
    function klaar(hervat) {
      if (fase === 'klaar' || !ronde) return;
      fase = 'klaar';
      const r = ronde, kaart = kaartVan(r);
      tekenBodem(kaart, true);
      fctx.clearRect(0, 0, S, S);
      const x = r.inzet > 0 ? r.uit / r.inzet : (r.uit > 0 ? 2 : 0);
      let kop, soort;
      if (r.uit > 0 && r.uit > r.inzet) { kop = `Je wint ${geld(r.uit)}`; soort = 'winst'; }
      else if (r.uit > 0 && r.uit === r.inzet) { kop = 'Inzet terug'; soort = 'terug'; }
      else { kop = 'Geen prijs'; soort = 'niets'; }
      el.uit.textContent = kop;
      el.uit.className = 'ks__uit ks__uit--' + soort;
      el.uit.hidden = false;
      el.ks.setAttribute('data-ksuit', soort);
      for (let i = 0; i < 9; i++) vakKnop(i).classList.toggle('is-raak', !!kaart.prijs && kaart.vak[i] === kaart.prijs);
      if (!hervat) {
        schil.feest(r, null);
        if (soort === 'winst' && x > 1 && !schil.minderBeweging()) for (let i = 0; i < 9; i++) if (kaart.vak[i] === kaart.prijs) { const k = vakKnop(i); k.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }], { duration: 420, delay: 80 * i, easing: 'ease-out' }); }
      }
      try { w.sessionStorage.setItem('ow_kras_' + r.ronde_id, '111111111'); } catch (e) { /* uit */ }
      const netto = r.uit - r.inzet;
      schil.klaar(r, r.uit > 0 ? `${kop}. Je krijgt ${geld(r.uit)}${r.inzet ? `, netto ${netto >= 0 ? 'plus' : 'min'} ${geld(Math.abs(netto))}` : ''}.` : `Geen prijs. Je verliest ${geld(r.inzet)}.`);
      zetVakken();
      tekenBalk();
    }
    function wis() {
      fase = 'rust'; ronde = null;
      el.uit.hidden = true; el.ks.removeAttribute('data-ksuit');
      for (let i = 0; i < 9; i++) vakKnop(i).classList.remove('is-raak');
      el.regel.textContent = 'Drie gelijke bedragen = prijs';
      tekenBodem(null, false);
      nieuweFolie();
      tekenBalk();
    }
    function toon(r, o) {
      if (!r || r.spel !== 'kraslot') return;
      if (ronde && ronde.ronde_id === r.ronde_id) return;
      // een ouder lot dat nog niet als bekeken gemeld was, terwijl je al met een nieuw bezig bent: alleen melden
      if (fase === 'koop' || (ronde && fase === 'kras')) { if (r.status === 'klaar') schil.klaar(r); return; }
      let masker = null;
      try { masker = w.sessionStorage.getItem('ow_kras_' + r.ronde_id); } catch (e) { masker = null; }
      nieuweFolie();
      neemLot(r, masker);
      if (fase === 'kras' && masker === '111111111') { klaar(true); return; }
      if (fase === 'kras' && o && o.hervat) schil.melding('Je lot van net ligt er nog. Kras verder of open alles.');
    }

    // ---------------------------------------------------------------- tekst
    function zetVakken() {
      const kaart = ronde ? kaartVan(ronde) : null;
      for (let i = 0; i < 9; i++) {
        const k = vakKnop(i);
        k.setAttribute('aria-label', open[i] && kaart ? `Vak ${i + 1}: ${geld(kaart.vak[i] * kaart.basis)}` : `Vak ${i + 1}: nog niet gekrast`);
        k.classList.toggle('is-open', open[i]);
      }
    }
    function zetPrijs() {
      const basis = ronde ? kaartVan(ronde).basis : inzet;
      el.prijs.textContent = 'Prijzen: ' + K.prijzen.slice().reverse().map(p => geld(p[0] * basis)).join(' · ');
    }
    function tekenBalk() {
      el.ks.setAttribute('data-fase', fase);
      el.inzet.textContent = geld(inzet);
      const t = treden(), vrij = fase === 'rust' || fase === 'klaar';
      el.rust.hidden = !vrij || gratis;
      el.lager.disabled = inzet <= t[0]; el.hoger.disabled = inzet >= t[t.length - 1];
      if (vrij) { el.woord.textContent = gratis ? 'Kras je gratis lot' : 'Koop een lot'; el.geld.textContent = gratis ? '' : geld(inzet); el.hoofd.disabled = false; }
      else if (fase === 'koop') { el.woord.textContent = 'Lot komt eraan'; el.geld.textContent = ''; el.hoofd.disabled = true; }
      else { el.woord.textContent = 'Alles open'; el.geld.textContent = ''; el.hoofd.disabled = false; }
      const n = aantalGratis();
      el.gratis.hidden = !(n > 0 && vrij && !gratis);
      el.gratis.textContent = n > 0 ? `Je hebt ${n === 1 ? 'een gratis lot' : n + ' gratis loten'} van het rad` : '';
      if (!ronde) zetPrijs();
    }

    // ---------------------------------------------------------------- invoer
    function bedien(wat) {
      if (wat === 'hoofd') { if (fase === 'kras') allesOpen(); else koop(true); }
      else if (wat === 'gratis') { gratis = true; if (fase === 'klaar') wis(); tekenBalk(); koop(true); }
      else if ((wat === 'lager' || wat === 'hoger') && (fase === 'rust' || fase === 'klaar')) {
        const t = treden(), i = t.indexOf(inzet) + (wat === 'hoger' ? 1 : -1);
        if (i >= 0 && i < t.length) { zetInzet(t[i]); schil.bewaar(); schil.geluid.speel('fiche'); if (fase === 'klaar') wis(); tekenBalk(); schil.zeg('Inzet ' + geld(inzet)); }
      }
    }
    function opDown(e) {
      if (e.button !== 0) return;
      const k = e.target.closest('[data-ks]');
      if (!k || k.disabled) return;
      e.preventDefault(); k.classList.add('is-druk'); bedien(k.getAttribute('data-ks'));
    }
    function opUp() { for (const b of document.querySelectorAll('.ks .is-druk, .ks-balk .is-druk')) b.classList.remove('is-druk'); }
    function opKlik(e) {
      if (e.detail !== 0) return;
      const v = e.target.closest('[data-vak]');
      if (v) { vakToets(+v.getAttribute('data-vak')); return; }
      const k = e.target.closest('[data-ks]'); if (k) bedien(k.getAttribute('data-ks'));
    }
    function vakToets(i) {
      if (fase === 'rust') { koop(true); return; }
      if (fase !== 'kras' || open[i]) return;
      const [a, b, v] = vakRect(i); schilfer(a + v / 2, b + v / 2); openVak(i, true);
    }
    function toets(e) {
      const t = e.target;
      if (t.closest && t.closest('input, select, textarea, a')) return false;
      const v = t.closest && t.closest('[data-vak]');
      if (v && /^Arrow/.test(e.code)) {
        const i = +v.getAttribute('data-vak'), d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[e.code];
        const j = Math.max(0, Math.min(8, i + d));
        e.preventDefault(); for (let n = 0; n < 9; n++) vakKnop(n).tabIndex = n === j ? 0 : -1; vakKnop(j).focus(); return true;
      }
      if (e.code === 'KeyA' && fase === 'kras') { e.preventDefault(); allesOpen(); return true; }
      if (e.code === 'KeyK' && (fase === 'rust' || fase === 'klaar')) { e.preventDefault(); koop(true); return true; }
      // zoals in elk spel: spatie (en Enter) is de hoofdknop (lot kopen, of alles openkrassen), + en − de inzet
      const opKnop = t.closest && t.closest('button');
      if ((e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') && !v && !opKnop) { e.preventDefault(); if (!e.repeat) bedien('hoofd'); return true; }
      const stap = { Equal: 'hoger', NumpadAdd: 'hoger', ArrowUp: 'hoger', Minus: 'lager', NumpadSubtract: 'lager', ArrowDown: 'lager' }[e.code];
      if (stap && !v && !e.ctrlKey && !e.metaKey) { e.preventDefault(); bedien(stap); return true; }
      return false;
    }
    el.folie.addEventListener('pointerdown', opPen);
    el.folie.addEventListener('pointermove', beweegPen);
    el.folie.addEventListener('pointerup', losPen);
    el.folie.addEventListener('pointercancel', losPen);
    el.folie.addEventListener('lostpointercapture', losPen);
    schil.veld.addEventListener('pointerdown', opDown);
    schil.balk.addEventListener('pointerdown', opDown);
    w.addEventListener('pointerup', opUp);
    w.addEventListener('pointercancel', opUp);
    schil.veld.addEventListener('click', opKlik);
    schil.balk.addEventListener('click', opKlik);

    // ---------------------------------------------------------------- eerste beeld
    maat();
    tekenBodem(null, false);
    nieuweFolie();
    tekenBalk();
    const mq = w.matchMedia ? w.matchMedia('(min-width: 1024px)') : null;
    const opMaat = () => { const oud = ronde, f = fase, masker = open.map(x => (x ? '1' : '0')).join(''); maat(); folieBeeld = null; nieuweFolie(); if (oud) { ronde = null; fase = 'rust'; neemLot(oud, masker); if (f === 'klaar') { fase = 'kras'; klaar(true); } } else tekenBodem(null, false); };
    if (mq) mq.addEventListener('change', opMaat);
    // het lettertype van de bedragen kan nog onderweg zijn
    if (document.fonts && document.fonts.load) document.fonts.load('800 20px "Big Shoulders Text"').then(() => { if (!gestopt) { folieBeeld = null; if (fase === 'rust') nieuweFolie(); if (ronde) tekenBodem(kaartVan(ronde), fase === 'klaar'); } }).catch(() => {});

    const uitleg = {
      tabel() {
        const r = ronde && ronde.zicht ? ronde.zicht.prijs : null;
        return h`<div class="tabel-wrap"><table class="tabel ks-tabel"><thead><tr><th scope="col">Drie keer</th><th scope="col" class="r">Kans</th><th scope="col" class="r">Bij een lot van ${geld(inzet)}</th></tr></thead>
          <tbody>${K.prijzen.slice().reverse().map(p => h`<tr${p[0] === r ? OW.ruw(' class="is-raak"') : ''}><th scope="row">${p[0] === 1 ? 'Inzet terug' : p[0].toLocaleString('nl-NL') + ' × je inzet'}</th><td class="r">1 op ${Math.round(K.noemer / p[1]).toLocaleString('nl-NL')}</td><td class="r">${geld(p[0] * inzet)}</td></tr>`)}</tbody></table></div>
          <p class="kleur-2">Er staat nooit meer dan één drietal op een lot, en een hoog bedrag (20 keer of meer) nooit twee keer. De uitslag ligt vast als je het lot koopt; krassen laat hem alleen zien.</p>`;
      }
    };

    return {
      toon, toets, uitleg,
      limieten() { if (fase === 'rust' || fase === 'klaar') { zetInzet(inzet); tekenBalk(); } },
      stop() {
        gestopt = true;
        if (raf) w.cancelAnimationFrame(raf);
        w.removeEventListener('pointerup', opUp); w.removeEventListener('pointercancel', opUp);
        if (mq) mq.removeEventListener('change', opMaat);
      },
      _: { fase: () => fase, ronde: () => ronde, inzet: () => inzet, open: () => open.slice(), koop, allesOpen, dekking: i => telDek(i), maat: () => S, raf: () => raf }
    };
  }
})(globalThis);
