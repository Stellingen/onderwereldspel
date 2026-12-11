/* mg/mg-decor.js (M1-09 afwerkronde, bouw/STIJL.md §2 en §3): bouwstenen voor het decor van een minigame.
 *
 * Alles hier tekent in een laag die één keer vooraf gemaakt wordt (tk.laag(naam, fn) in teken.voorbereid). Daarom mogen
 * verlopen, gloed en spiegeling: ze kosten alleen tijd bij het opbouwen, nooit tijdens het spelen. Nooit in teken.beeld.
 * Een nacht in een grachtenstad: diep blauwzwart, warm licht uit ramen en lantaarns, natte straat die het licht spiegelt,
 * hoogbouw in de verte. Eén licht van linksboven voor de vormen; de lampen zelf geven warm licht.
 *
 *   MG.decor.rng(zaad)                                     vaste toevalsstroom (zelfde decor bij elk spel)
 *   MG.decor.lucht(g, b, h, {maan: {x, y, r}, sterren})    nachtlucht met gloed van de stad aan de horizon
 *   MG.decor.skyline(g, b, {basis, hoog, zaad})            verre hoogbouw met verlichte ramen en rode lampjes
 *   MG.decor.gevels(g, x0, x1, basis, {zaad, hoog, licht}) een rij grachtenpanden met trap-, hals- en klokgevels
 *   MG.decor.raam(g, x, y, b, h, {aan, gordijn, kruis})    één raam met kozijn, warm of donker
 *   MG.decor.gloed(g, x, y, r, kleur, sterkte)             zachte lichtvlek (optellend)
 *   MG.decor.lantaarn(g, x, voet, {hoog, kegel})           grachtenlantaarn met lichtkegel en een plas licht op de grond
 *   MG.decor.straat(g, y, b, h, {zaad})                    klinkers in perspectief, donker en nat
 *   MG.decor.spiegel(g, as, hoog, {sterkte, golf, b})      spiegelt wat erboven staat in natte grond of water (onder de as)
 *   MG.decor.water(g, y, b, h)                             grachtwater (daarna spiegel)
 *   MG.decor.weerschijn(g, x, y, h, {kleur, b})            lange lichtstreep van een lamp in natte grond of water
 *   MG.decor.fiets(g, x, y, {kleur, s})                    fiets van opzij, x = achterwiel, y = grond
 *   MG.decor.reclame(g, x, y, b, h, {tekst, kleur})        lichtbak of neon
 *   MG.decor.snoer(g, x0, y0, x1, y1, {n, zak})            lichtsnoer met lampjes (terras)
 *   MG.decor.regen(g, b, h, {zaad, n})                     fijne regen
 *   MG.decor.mist(g, y, b, h, sterkte)                     nevel op een hoogte
 *   MG.decor.schaduw(g, x, y, rb, rh, sterkte)             zachte grondschaduw
 *   MG.decor.vignet(g, b, h, sterkte)                      donkere randen
 *   MG.decor.KLEUR                                         het palet (beeld)
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG = w.MG || {};
  const PI2 = Math.PI * 2;

  // ---- beeld: het palet van de nachtstad (kleurladders licht, basis, schaduw, diep) ----
  const K = {
    lucht: ['#060A14', '#0E1730', '#24264A', '#4A3550'],
    horizon: '#7A4A4E',
    ster: '#F3E7C8', maan: '#F3E7C8',
    ver: ['#0E1626', '#111B2E', '#152238'], verRaam: '#D9B15E', verLamp: '#FF4A4A',
    gevels: [
      { l: '#4A2C28', b: '#3A221F', s: '#2A1816', d: '#1C100F' },   // donkerrode baksteen
      { l: '#33404E', b: '#26313D', s: '#1B232C', d: '#11171D' },   // leisteen blauw
      { l: '#4C3E2C', b: '#3B3022', s: '#2B2318', d: '#1C170F' },   // oker in de nacht
      { l: '#2E3B36', b: '#222D29', s: '#18201D', d: '#0F1513' },   // donkergroen
      { l: '#45302F', b: '#352524', s: '#261A1A', d: '#181010' }    // bruin
    ],
    kozijn: '#D8CFC0', kozijnS: '#8C8374',
    raamAan: ['#FFE3A0', '#F4B85A', '#B9742E'], raamUit: ['#1B2A3C', '#121D2A'],
    gordijn: '#8A3B2E',
    lamp: '#FFD88A', lampKern: '#FFF6DA', paal: '#1A2420', paalL: '#3A4A44',
    klinker: ['#141C23', '#19232B', '#0F151A'], voeg: '#0A0F13',
    water: ['#0B1824', '#081119'],
    fiets: '#1E2A30', fietsL: '#5E7480',
    regen: 'rgba(190,210,230,0.16)', mist: 'rgba(120,140,170,',
    schaduw: 'rgba(0,0,0,'
  };

  function rng(zaad) {
    let a = (zaad >>> 0) || 1;
    return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  function lin(g, x0, y0, x1, y1, stops) {
    const v = g.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((s, i) => (Array.isArray(s) ? v.addColorStop(s[0], s[1]) : v.addColorStop(i / Math.max(1, stops.length - 1), s)));
    return v;
  }
  function alfa(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  function gloed(g, x, y, r, kleur, sterkte) {
    const v = g.createRadialGradient(x, y, 0, x, y, r);
    v.addColorStop(0, alfa(kleur, sterkte == null ? 0.5 : sterkte));
    v.addColorStop(0.35, alfa(kleur, (sterkte == null ? 0.5 : sterkte) * 0.35));
    v.addColorStop(1, alfa(kleur, 0));
    g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = v;
    g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore();
  }

  function lucht(g, b, h, o) {
    o = o || {};
    g.fillStyle = lin(g, 0, 0, 0, h, [[0, K.lucht[0]], [0.45, K.lucht[1]], [0.8, K.lucht[2]], [1, K.lucht[3]]]);
    g.fillRect(0, 0, b, h);
    const r = rng(o.zaad || 7);
    const n = o.sterren == null ? 40 : o.sterren;
    for (let i = 0; i < n; i++) {
      const x = r() * b, y = r() * h * 0.7, a = 0.25 + r() * 0.6;
      g.fillStyle = alfa(K.ster, a); g.fillRect(x, y, r() < 0.15 ? 2 : 1, r() < 0.15 ? 2 : 1);
    }
    if (o.maan) {
      const { x, y, r: mr } = o.maan;
      gloed(g, x, y, mr * 5, K.maan, 0.18);
      g.fillStyle = K.maan; g.beginPath(); g.arc(x, y, mr, 0, PI2); g.fill();
      g.fillStyle = alfa('#C9BC9A', 0.5); g.beginPath(); g.arc(x + mr * 0.3, y + mr * 0.15, mr * 0.28, 0, PI2); g.fill();
      g.beginPath(); g.arc(x - mr * 0.25, y - mr * 0.3, mr * 0.16, 0, PI2); g.fill();
    }
    // gloed van de stad aan de horizon
    g.fillStyle = lin(g, 0, h * 0.6, 0, h, [[0, alfa(K.horizon, 0)], [1, alfa(K.horizon, 0.45)]]);
    g.fillRect(0, h * 0.6, b, h * 0.4);
  }

  function skyline(g, b, o) {
    o = o || {};
    const r = rng(o.zaad || 11), basis = o.basis, hoog = o.hoog || 160;
    for (let laag = 0; laag < 2; laag++) {
      let x = -10 + r() * 20;
      while (x < b + 10) {
        const tb = 18 + r() * (laag ? 34 : 26), th = hoog * (laag ? 0.35 + r() * 0.5 : 0.55 + r() * 0.45);
        const y = basis - th;
        g.fillStyle = K.ver[laag ? 1 : 0];
        g.beginPath();
        const top = r();
        if (top < 0.25) { g.moveTo(x, y + 10); g.lineTo(x + tb, y); g.lineTo(x + tb, basis); g.lineTo(x, basis); }
        else if (top < 0.4) { g.moveTo(x, y); g.lineTo(x + tb, y); g.lineTo(x + tb, basis); g.lineTo(x, basis); g.rect(x + tb * 0.45, y - 14, 2, 14); }
        else g.rect(x, y, tb, th);
        g.fill();
        // ramen: een raster dat hier en daar aan is
        for (let yy = y + 6; yy < basis - 4; yy += 6) for (let xx = x + 3; xx < x + tb - 3; xx += 5) {
          if (r() < (laag ? 0.12 : 0.08)) { g.fillStyle = alfa(K.verRaam, 0.35 + r() * 0.45); g.fillRect(xx, yy, 2, 2); }
        }
        if (th > hoog * 0.8 && r() < 0.7) { g.fillStyle = K.verLamp; g.fillRect(x + tb / 2 - 1, y - 2, 2, 2); gloed(g, x + tb / 2, y - 1, 6, K.verLamp, 0.5); }
        x += tb + (laag ? 2 + r() * 10 : r() * 6);
      }
    }
    mist(g, basis - 40, b, 50, 0.22);
  }

  function raam(g, x, y, b, h, o) {
    o = o || {};
    g.fillStyle = o.kozijnKleur || K.kozijn; g.fillRect(x - 2, y - 2, b + 4, h + 4);
    g.fillStyle = K.kozijnS; g.fillRect(x + b, y - 2, 2, h + 4); g.fillRect(x - 2, y + h, b + 4, 2);
    if (o.aan) {
      g.fillStyle = lin(g, x, y, x, y + h, [K.raamAan[0], K.raamAan[1], K.raamAan[2]]);
      g.fillRect(x, y, b, h);
      if (o.gordijn) { g.fillStyle = alfa(K.gordijn, 0.85); g.fillRect(x, y, b * 0.28, h); g.fillRect(x + b * 0.72, y, b * 0.28, h); }
      if (o.silhouet) { g.fillStyle = alfa('#2A1A10', 0.7); g.beginPath(); g.arc(x + b * 0.55, y + h * 0.45, b * 0.14, 0, PI2); g.fill(); g.fillRect(x + b * 0.36, y + h * 0.58, b * 0.38, h * 0.42); }
    } else {
      g.fillStyle = lin(g, x, y, x + b, y + h, [K.raamUit[0], K.raamUit[1]]);
      g.fillRect(x, y, b, h);
      g.fillStyle = 'rgba(150,180,210,0.10)';
      g.beginPath(); g.moveTo(x, y + h * 0.6); g.lineTo(x + b * 0.6, y); g.lineTo(x + b * 0.8, y); g.lineTo(x, y + h * 0.85); g.fill();
    }
    if (o.kruis !== false) {
      g.fillStyle = o.kozijnKleur || K.kozijn;
      g.fillRect(x + b / 2 - 1, y, 2, h);
      if (h > b * 0.9) g.fillRect(x, y + h * 0.42, b, 2);
    }
    if (o.aan && o.licht !== false) gloed(g, x + b / 2, y + h / 2, Math.max(b, h) * 1.1, K.raamAan[1], 0.22);
  }

  function gevels(g, x0, x1, basis, o) {
    o = o || {};
    const r = rng(o.zaad || 3), maxH = o.hoog || 220, kans = o.licht == null ? 0.45 : o.licht;
    let x = x0;
    const uit = [];
    while (x < x1) {
      const pb = 44 + Math.round(r() * 26), ph = maxH * (0.72 + r() * 0.28);
      const L = K.gevels[Math.floor(r() * K.gevels.length)];
      const top = basis - ph, soort = Math.floor(r() * 3);
      g.save();
      // romp met de gevel erop
      g.beginPath();
      g.moveTo(x, basis); g.lineTo(x, top + 26);
      if (soort === 0) {                                   // trapgevel
        const tr = 4, sb = pb / (2 * tr + 1);
        for (let i = 0; i < tr; i++) { g.lineTo(x + i * sb, top + 26 - i * 7); g.lineTo(x + (i + 1) * sb, top + 26 - i * 7); }
        g.lineTo(x + tr * sb, top - 2); g.lineTo(x + (tr + 1) * sb, top - 2);
        for (let i = tr - 1; i >= 0; i--) { g.lineTo(x + pb - (i + 1) * sb, top + 26 - i * 7); g.lineTo(x + pb - i * sb, top + 26 - i * 7); }
      } else if (soort === 1) {                            // halsgevel
        g.lineTo(x + pb * 0.22, top + 26); g.quadraticCurveTo(x + pb * 0.3, top + 6, x + pb * 0.32, top);
        g.lineTo(x + pb * 0.68, top); g.quadraticCurveTo(x + pb * 0.7, top + 6, x + pb * 0.78, top + 26); g.lineTo(x + pb, top + 26);
      } else {                                             // klokgevel
        g.bezierCurveTo(x + pb * 0.05, top + 8, x + pb * 0.3, top + 14, x + pb * 0.32, top);
        g.lineTo(x + pb * 0.68, top); g.bezierCurveTo(x + pb * 0.7, top + 14, x + pb * 0.95, top + 8, x + pb, top + 26);
      }
      g.lineTo(x + pb, basis); g.closePath();
      g.fillStyle = lin(g, x, 0, x + pb, 0, [[0, L.l], [0.18, L.b], [0.82, L.b], [1, L.s]]);
      g.fill();
      g.strokeStyle = L.d; g.lineWidth = 1.5; g.stroke();
      g.clip();
      // baksteen: fijne voegen
      g.fillStyle = alfa(L.d, 0.35);
      for (let yy = top; yy < basis; yy += 5) g.fillRect(x, yy, pb, 1);
      // lijsten en de hijsbalk
      g.fillStyle = L.d; g.fillRect(x, top + 26, pb, 3);
      g.fillStyle = L.l; g.fillRect(x + pb / 2 - 1, top + 4, 2, 8);
      g.restore();
      // ramen in rijen
      const rijen = Math.max(2, Math.floor((ph - 50) / 44)), kol = pb > 58 ? 3 : 2;
      const rb = Math.round((pb - 10 - (kol - 1) * 6) / kol), rh = 26;
      for (let ri = 0; ri < rijen; ri++) {
        const ry = top + 38 + ri * 44;
        if (ry + rh > basis - (o.plint || 30)) break;
        for (let k = 0; k < kol; k++) {
          const rx = x + 5 + k * (rb + 6);
          const aan = r() < kans;
          raam(g, rx, ry, rb, rh, { aan, gordijn: aan && r() < 0.35, silhouet: aan && r() < 0.08, licht: aan });
          uit.push({ x: rx + rb / 2, y: ry + rh / 2, aan });
        }
      }
      x += pb + 1;
    }
    return uit;
  }

  function lantaarn(g, x, voet, o) {
    o = o || {};
    const hoog = o.hoog || 150, kop = voet - hoog;
    if (o.kegel !== false) {
      g.save(); g.globalCompositeOperation = 'lighter';
      g.fillStyle = lin(g, 0, kop + 14, 0, voet, [[0, alfa(K.lamp, 0.22)], [1, alfa(K.lamp, 0.02)]]);
      g.beginPath(); g.moveTo(x - 8, kop + 14); g.lineTo(x + 8, kop + 14); g.lineTo(x + hoog * 0.42, voet); g.lineTo(x - hoog * 0.42, voet); g.closePath(); g.fill();
      g.restore();
      // plas licht op de grond
      g.save(); g.translate(x, voet); g.scale(1, 0.22); gloed(g, 0, 0, hoog * 0.55, K.lamp, 0.4); g.restore();
    }
    schaduw(g, x, voet, 10, 3, 0.5);
    g.fillStyle = K.paal; g.fillRect(x - 3, kop + 18, 6, hoog - 18);
    g.fillRect(x - 6, voet - 12, 12, 12);
    g.fillStyle = K.paalL; g.fillRect(x - 3, kop + 18, 2, hoog - 30);
    // de kap: vier ruitjes met warm licht
    g.fillStyle = K.paal;
    g.beginPath(); g.moveTo(x - 9, kop + 4); g.lineTo(x + 9, kop + 4); g.lineTo(x + 6, kop - 4); g.lineTo(x - 6, kop - 4); g.closePath(); g.fill();
    g.fillRect(x - 1.5, kop - 9, 3, 6);
    g.fillStyle = K.lamp; g.fillRect(x - 7, kop + 4, 14, 13);
    g.fillStyle = K.lampKern; g.fillRect(x - 3, kop + 7, 6, 8);
    g.fillStyle = K.paal; g.fillRect(x - 0.75, kop + 4, 1.5, 13); g.fillRect(x - 8, kop + 16, 16, 3);
    gloed(g, x, kop + 10, 46, K.lamp, 0.55);
    gloed(g, x, kop + 10, 14, K.lampKern, 0.6);
  }

  function straat(g, y, b, h, o) {
    o = o || {};
    g.fillStyle = lin(g, 0, y, 0, y + h, [K.klinker[2], K.klinker[0], K.klinker[1]]);
    g.fillRect(0, y, b, h);
    // klinkers: rijen die naar voren groter worden
    let yy = y + 2, rh = 3, rij = 0;
    while (yy < y + h) {
      const sb = rh * 2.6;
      g.fillStyle = alfa(K.voeg, 0.55);
      g.fillRect(0, yy, b, 1);
      for (let xx = (rij % 2) * sb / 2; xx < b; xx += sb) g.fillRect(xx, yy, 1, rh);
      g.fillStyle = 'rgba(160,185,205,0.05)';
      for (let xx = (rij % 2) * sb / 2 + 1; xx < b; xx += sb) g.fillRect(xx, yy + 1, sb - 3, 1);
      yy += rh + 1; rh = Math.min(14, rh * 1.18 + 0.3); rij++;
    }
  }

  function water(g, y, b, h) {
    g.fillStyle = lin(g, 0, y, 0, y + h, [K.water[0], K.water[1]]);
    g.fillRect(0, y, b, h);
  }

  // spiegelt de strook [as - hoog, as] van wat al in deze laag staat naar onder de as, in golvende stroken, en dooft het
  function spiegel(g, as, hoog, o) {
    o = o || {};
    const sterkte = o.sterkte == null ? 0.45 : o.sterkte, golf = o.golf == null ? 1.5 : o.golf;
    const m = g.getTransform ? g.getTransform() : { a: 1, d: 1 };
    const sx = m.a || 1, sy = m.d || 1, b = o.b || g.canvas.width / sx;
    const stap = 2;
    g.save();
    g.globalAlpha = sterkte;
    for (let d = 0; d < hoog; d += stap) {
      const bronY = as - d - stap, dx = Math.sin(d * 0.55) * golf * (0.4 + d / hoog);
      if (bronY < 0) break;
      g.drawImage(g.canvas, 0, Math.round(bronY * sy), Math.round(b * sx), Math.max(1, Math.round(stap * sy)), dx, as + d, b, stap);
    }
    g.restore();
    // donkerder naar beneden en wat blauw
    g.fillStyle = lin(g, 0, as, 0, as + hoog, [[0, 'rgba(8,14,22,0.15)'], [1, 'rgba(8,14,22,0.75)']]);
    g.fillRect(0, as, b, hoog);
    if (o.glans !== false) {
      const r = rng(o.zaad || 5);
      g.fillStyle = 'rgba(200,220,240,0.06)';
      for (let i = 0; i < 26; i++) g.fillRect(r() * b, as + r() * hoog, 6 + r() * 24, 1);
    }
  }

  function weerschijn(g, x, y, h, o) {
    o = o || {};
    const kl = o.kleur || K.lamp, bb = o.b || 10, r = rng(Math.round(x * 7 + y));
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let d = 0; d < h; d += 1.5) {
      const f = 1 - d / h, wb = bb * (0.7 + 0.5 * r()) * (0.5 + d / h);
      g.fillStyle = alfa(kl, 0.16 * f * f * (0.5 + 0.5 * r()));
      g.fillRect(x - wb / 2 + (r() - 0.5) * 2.5, y + d, wb, 1.5);
    }
    g.restore();
  }

  function fiets(g, x, y, o) {
    o = o || {};
    const s = o.s || 1, R = 13 * s, kl = o.kleur || K.fiets;
    schaduw(g, x + 18 * s, y, 26 * s, 3, 0.45);
    g.lineWidth = 2.2 * s; g.strokeStyle = kl;
    for (const cx of [x, x + 36 * s]) {
      g.beginPath(); g.arc(cx, y - R, R, 0, PI2); g.stroke();
      g.save(); g.lineWidth = 0.6 * s; g.strokeStyle = alfa(K.fietsL, 0.5);
      for (let i = 0; i < 6; i++) { const h = i * Math.PI / 6; g.beginPath(); g.moveTo(cx - Math.cos(h) * R, y - R - Math.sin(h) * R); g.lineTo(cx + Math.cos(h) * R, y - R + Math.sin(h) * R); g.stroke(); }
      g.restore();
    }
    g.lineWidth = 2.6 * s; g.strokeStyle = kl;
    const tr = [x + 16 * s, y - R];
    g.beginPath(); g.moveTo(x, y - R); g.lineTo(tr[0], tr[1]); g.lineTo(x + 31 * s, y - R - 17 * s); g.lineTo(x + 12 * s, y - R - 17 * s); g.closePath();
    g.moveTo(x + 12 * s, y - R - 17 * s); g.lineTo(x + 10 * s, y - R - 22 * s);
    g.moveTo(x + 31 * s, y - R - 17 * s); g.lineTo(x + 36 * s, y - R); g.moveTo(x + 31 * s, y - R - 17 * s); g.lineTo(x + 30 * s, y - R - 24 * s);
    g.moveTo(x, y - R); g.lineTo(x + 12 * s, y - R - 17 * s);
    g.stroke();
    g.fillStyle = kl; g.fillRect(x + 5 * s, y - R - 24 * s, 11 * s, 3 * s); g.fillRect(x + 26 * s, y - R - 26 * s, 9 * s, 2.5 * s);
    g.strokeStyle = alfa(K.fietsL, 0.8); g.lineWidth = 0.8 * s;
    g.beginPath(); g.moveTo(x + 13 * s, y - R - 18 * s); g.lineTo(x + 30 * s, y - R - 18 * s); g.stroke();
    if (o.krat) { g.fillStyle = o.krat; g.fillRect(x + 30 * s, y - R - 30 * s, 12 * s, 8 * s); }
  }

  function reclame(g, x, y, b, h, o) {
    o = o || {};
    const kl = o.kleur || '#FF5C8A';
    g.fillStyle = '#0B0F14'; g.fillRect(x - 2, y - 2, b + 4, h + 4);
    g.fillStyle = '#151B22'; g.fillRect(x, y, b, h);
    gloed(g, x + b / 2, y + h / 2, Math.max(b, h) * 0.9, kl, 0.35);
    g.save();
    g.font = `700 ${Math.round(h * 0.56)}px ${o.font || 'Georgia, serif'}`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = kl; g.shadowBlur = h * 0.6;
    g.fillStyle = kl; g.fillText(o.tekst || '', x + b / 2, y + h / 2 + 1);
    g.shadowBlur = 0; g.fillStyle = alfa('#FFFFFF', 0.75); g.fillText(o.tekst || '', x + b / 2, y + h / 2 + 1);
    g.restore();
    g.fillStyle = '#0B0F14'; g.fillRect(x + 6, y + h + 2, 2, 8); g.fillRect(x + b - 8, y + h + 2, 2, 8);
  }

  function snoer(g, x0, y0, x1, y1, o) {
    o = o || {};
    const n = o.n || 9, zak = o.zak || 16;
    g.strokeStyle = '#0B0F14'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + zak * 2, x1, y1); g.stroke();
    for (let i = 1; i < n; i++) {
      const t = i / n, x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * (x0 + x1) / 2 + t * t * x1;
      const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * ((y0 + y1) / 2 + zak * 2) + t * t * y1 + 3;
      g.fillStyle = K.lampKern; g.beginPath(); g.arc(x, y, 1.8, 0, PI2); g.fill();
      gloed(g, x, y, 12, K.lamp, 0.45);
    }
  }

  function regen(g, b, h, o) {
    o = o || {};
    const r = rng(o.zaad || 17), n = o.n || 140;
    g.strokeStyle = K.regen; g.lineWidth = 0.8;
    g.beginPath();
    for (let i = 0; i < n; i++) { const x = r() * (b + 40), y = r() * h, l = 6 + r() * 10; g.moveTo(x, y); g.lineTo(x - l * 0.25, y + l); }
    g.stroke();
  }

  function mist(g, y, b, h, sterkte) {
    const a = sterkte == null ? 0.2 : sterkte;
    g.fillStyle = lin(g, 0, y, 0, y + h, [[0, K.mist + '0)'], [0.5, K.mist + a + ')'], [1, K.mist + '0)']]);
    g.fillRect(0, y, b, h);
  }

  function schaduw(g, x, y, rb, rh, sterkte) {
    const v = g.createRadialGradient(x, y, 0, x, y, rb);
    v.addColorStop(0, K.schaduw + (sterkte == null ? 0.45 : sterkte) + ')');
    v.addColorStop(1, K.schaduw + '0)');
    g.save(); g.translate(x, y); g.scale(1, rh / rb); g.translate(-x, -y);
    g.fillStyle = v; g.beginPath(); g.arc(x, y, rb, 0, PI2); g.fill(); g.restore();
  }

  function vignet(g, b, h, sterkte) {
    const v = g.createRadialGradient(b / 2, h * 0.48, Math.min(b, h) * 0.35, b / 2, h * 0.5, Math.max(b, h) * 0.72);
    v.addColorStop(0, 'rgba(3,6,10,0)');
    v.addColorStop(1, `rgba(3,6,10,${sterkte == null ? 0.6 : sterkte})`);
    g.fillStyle = v; g.fillRect(0, 0, b, h);
  }

  MG.decor = { KLEUR: K, rng, alfa, lin, gloed, lucht, skyline, gevels, raam, lantaarn, straat, water, spiegel, weerschijn, fiets, reclame, snoer, regen, mist, schaduw, vignet };
})(globalThis);
