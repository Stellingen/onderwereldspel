/* De man: haar (PC1), van voren en in profiel. Zes snitten die bij hem passen en elk een eigen silhouet hebben:
 *   opgeschoren  kort bovenop, de zijkanten opgeschoren: een verloop in de huid
 *   millimeter   overal even kort, de hoofdhuid schemert door, geen volume
 *   achterover   hoog en naar achteren gekamd, met glans en lange strengen
 *   scheiding    kort met een scheiding aan zijn linkerkant; het volume valt naar zijn rechterkant
 *   kaal         geschoren: glans op de schedel, een schaduw van stoppels op de zijkant
 *   krul         kort krullend, een bobbelige rand
 * Opbouw: de massa (schedel plus een dikte per kant, de haarlijn met inhammen als binnenrand) wordt in een tussenlaag getekend;
 * daarna gaat de zijkant er met een verloop af (opgeschoren: bijna tot de huid) en dunt de kruin uit bij zestig. Losse plukken
 * steken over de rand. De haarlijn wijkt met de leeftijd (c.L.wijk), de slapen worden eerst grijs (c.haarSlaap).
 */
(function (wortel) {
  'use strict';
  const Man = wortel.OW.Man;
  const { mix, rgba, glad, ellips, lijnPad, sikkel, zachtVlak, zachtLijn, omtrek } = Man.k;

  const SCHEDEL = [[36.2, 58], [36.6, 46], [35.4, 34], [33.4, 22.5], [29.4, 13.2], [23, 6.2], [13.6, 1.6], [0, 0]];
  const MIDDEN = [0, 50];
  function uit(q, d) {
    const dx = q[0] - MIDDEN[0], dy = q[1] - MIDDEN[1], l = Math.hypot(dx, dy) || 1;
    return [q[0] + dx / l * d, q[1] + dy / l * d];
  }

  // top/topL: dikte bovenop rechts en links op het scherm · rand: dikte aan de zijkant · onder: waar het verloop begint ·
  // zij: hoeveel haar er onder `onder` overblijft · n, l, richting: textuur · laag: haarlijn lager (+) of hoger (−)
  const STIJL = {
    opgeschoren: { top: 7.4, rand: 1.2, onder: 22, zij: 0.05, richting: -1.45, n: 1900, l: 2.2, pluk: 30 },
    millimeter: { top: 1, rand: 0.6, onder: 60, zij: 1, richting: -1.5, n: 3200, l: 0.8, stip: true, dek: 0.62, pluk: 0, huid: 0.3, laag: 1.5, scherp: 1 },
    fadelijn: { top: 6, rand: 1, onder: 24, zij: 0.03, richting: -1.45, n: 1800, l: 2, pluk: 10, lijn: 15, scherp: 1 },
    knot: { top: 8, rand: 2.4, onder: 40, zij: 0.55, richting: -1.58, n: 1300, l: 10, glans: 1, laag: -0.6, pluk: 14, knot: 1 },
    achterover: { top: 12.5, rand: 2.6, onder: 36, zij: 0.32, richting: -1.58, n: 1300, l: 10, glans: 1, laag: -1, pluk: 18 },
    scheiding: { top: 4.6, topL: 11.5, rand: 2.4, onder: 34, zij: 0.36, richting: -2.5, n: 1300, l: 7.5, scheiding: 12.5, pluk: 22 },
    kaal: { top: 0, rand: 0, onder: 30, zij: 0, kaal: true },
    krul: { top: 12.5, rand: 2.4, onder: 30, zij: 0.22, krul: true, n: 1100, l: 2, pluk: 0 },
  };

  function haarlijn(L, st) {
    const w = L.wijk, lg = st.laag || 0;
    if (st.scherp) return [[33.8, 58], [33, 46], [31.6, 36 - lg], [28.4 + w * 0.15, 27 + w * 0.6 - lg, 1], [22, 18.6 + w * 1.3 - lg, 1], [12, 16.2 + w * 0.95 - lg], [0, 15.6 + w * 0.62 - lg]];
    return [[33.8, 58], [33, 46], [31.6, 36 - lg], [27.6 + w * 0.15, 26 + w * 0.6 - lg], [21.4, 20.6 + w * 1.3 - lg], [14, 16.6 + w * 0.95 - lg], [6, 15 + w * 0.7 - lg], [0, 14.8 + w * 0.62 - lg]];
  }
  function buiten(st, s) {
    const top = s < 0 && st.topL ? st.topL : st.top, rand = st.rand * (st.oud == null ? 1 : st.oud);
    return SCHEDEL.map((q) => {
      const t = Math.max(0, Math.min(1, (q[1] - 6) / 30));
      const p = uit(q, top * (1 - t) + rand * t);
      return [p[0] * s, p[1]];
    });
  }
  function massa(L, st) {
    const r = buiten(st, 1), l = buiten(st, -1).slice(0, -1).reverse();
    const hl = haarlijn(L, st);
    const hlL = hl.slice(0, -1).map((q) => [-q[0], q[1]]), hlR = hl.slice(0, -1).reverse();
    const pts = r.concat(l, hlL, [hl[hl.length - 1]], hlR);
    const vorm = glad(pts, false, 1);
    if (!st.krul) return vorm;
    // bobbelige rand: kleine bogen langs de buitenkant
    const p = new Path2D(); p.addPath(vorm);
    const rand = r.concat(l);
    for (let i = 0; i < rand.length - 1; i++) {
      const a = rand[i], b = rand[i + 1];
      for (let t = 0; t < 1; t += 0.34) {
        const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
        if (y > st.onder + 4) continue;
        p.moveTo(x + 3.2, y); p.arc(x, y, 3.2, 0, Math.PI * 2, true);
      }
    }
    p.bb = [vorm.bb[0] - 3, vorm.bb[1] - 3, vorm.bb[2] + 3, vorm.bb[3]];
    return p;
  }

  /* ================================================================ van voren ==== */
  // De stijl voor deze tekening: ouder = zijkant dunner en korter; onder een hoofddeksel niet dikker dan c.hoed.top.
  function stijlVan(c) {
    const st0 = STIJL[c.spec.haar.snit] || STIJL.opgeschoren, L = c.L;
    const st = Object.assign({}, st0, { oud: 1 - L.grijs * 0.5, zij: st0.zij * (1 - L.grijs * 0.45) });
    const h = c.hoed;
    if (h) {
      st.top = Math.min(st.top, h.top); if (st.topL) st.topL = Math.min(st.topL, h.top);
      st.pluk = 0; st.knot = 0; st.glans = 0; st.lijn = 0;
      st.band = h.band;
    }
    return st;
  }
  // Onder een hoofddeksel: alles boven de band weg (de onderrand loopt iets omlaag naar achteren).
  function onderHoed(g, c, profiel) {
    const h = c.hoed; if (!h) return;
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = '#000';
    g.beginPath();
    if (profiel) { g.moveTo(-60, -40); g.lineTo(70, -40); g.lineTo(70, h.band + 6); g.lineTo(-60, h.band - 1); }
    else { g.moveTo(-60, -40); g.lineTo(60, -40); g.lineTo(60, h.band + 2); g.lineTo(-60, h.band + 2); }
    g.closePath(); g.fill();
    g.globalCompositeOperation = 'source-over';
  }

  function haarVoor(ctx, c, kop, T0) {
    const L = c.L, st = stijlVan(c), T = c.haar, TZ = c.haarSlaap;
    const H = T0 || (Man.huidTonen ? Man.huidTonen(c) : c.huid);
    if (c.hoed && c.hoed.soort === 'kap') return;
    if (st.kaal) { kaal(ctx, c, kop, H); return; }
    const p = massa(L, st), hl = haarlijn(L, st);
    const r = Man.k.rng(4242 + c.trap * 7 + (st.top * 10 | 0));
    // 1. de opgeschoren zijkant: korte haartjes als stippels in de huid
    ctx.save(); ctx.clip(kop);
    if (c.fijn > 2 && st.zij < 1) {
      for (const s of [-1, 1]) {
        ctx.fillStyle = rgba(mix(TZ.d, H.d, 0.3), 0.42);
        for (let i = 0; i < 700; i++) {
          const x = 29.5 + r() * 8, y = st.onder - 2 + r() * (60 - st.onder);
          if (x < 31 + (y - 30) * 0.05) continue;
          ctx.fillRect(x * s, y, 0.26, 0.4);
        }
      }
    }
    const lijnV = lijnPad(hl.concat(hl.slice(0, -1).reverse().map((q) => [-q[0], q[1]])).filter((q) => q[1] < st.onder + 6).map((q) => [q[0], q[1] + 1.6]));
    zachtLijn(ctx, lijnV, H.d, st.top > 6 ? 0.3 : 0.14, 2.6, 2);
    ctx.restore();
    // 2. de massa in een tussenlaag, zodat de zijkant en de kruin kunnen uitlopen
    Man.k.laag(ctx, [-52, -28, 52, 62], (g) => {
      if (st.knot) {
        const kn = ellips(2, -st.top - 3, 9, 6);
        Man.k.vorm(g, kn, T, { kern: 0.7, rand: 1, lijn: 0.8, binnen: (h) => { for (let i = 0; i < 6; i++) zachtLijn(h, lijnPad([[-6 + i * 2.6, -st.top - 7], [-4 + i * 2.6, -st.top + 1]]), T.d, 0.4, 0.6, 0.5); } });
      }
      zachtVlak(g, p, T.b, st.dek || 1, 0.6);
      g.save(); g.clip(p);
      const gr = g.createLinearGradient(-26, 0, 30, 36);
      gr.addColorStop(0, T.l); gr.addColorStop(0.38, T.b); gr.addColorStop(0.85, T.s); gr.addColorStop(1, T.d);
      g.globalAlpha = st.dek || 1; g.fillStyle = gr; g.fill(p); g.globalAlpha = 1;
      if (st.huid) { g.globalAlpha = st.huid; g.fillStyle = H.b; g.fill(p); g.globalAlpha = 1; }
      for (const s of [-1, 1]) zachtVlak(g, ellips(33 * s, 36, 5, 12), TZ.b, Math.min(1, L.slaap * 1.1), 3);
      const vorm = st.krul ? glad(buiten(st, 1).concat(buiten(st, -1).slice(0, -1).reverse()), false, 1) : p;
      zachtVlak(g, sikkel(vorm, -12, 0), T.d, 0.5, 6, 'evenodd');
      zachtVlak(g, ellips(-12, 4, 13, 5, -0.35), T.l, 0.42, 5);
      if (!st.krul) zachtVlak(g, sikkel(p, 0, 5), T.d, 0.35, 2.4, 'evenodd');
      if (st.glans) {
        zachtLijn(g, lijnPad([[-24, 14], [-12, 3], [2, -1], [14, 2]]), mix(T.l, '#ffffff', 0.35), 0.42, 2.6, 1.6);
        zachtLijn(g, lijnPad([[-28, 25], [-22, 15]]), mix(T.l, '#ffffff', 0.25), 0.3, 1.6, 1.2);
      }
      if (st.scheiding) zachtLijn(g, lijnPad([[st.scheiding - 1, 14 + L.wijk * 0.6], [st.scheiding + 1.6, -2]]), mix(H.b, T.d, 0.5), 0.75, 1.2, 0.6);
      if (st.lijn) zachtLijn(g, lijnPad([[st.lijn - 0.6, 17.6], [st.lijn + 6, 8.6], [st.lijn + 12, 4.6]]), T.d, 0.5, 1.6, 0.8);
      if (st.krul) {
        const rk = Man.k.rng(99);
        for (let i = 0; i < 70; i++) {
          const x = -34 + rk() * 68, y = -10 + rk() * 40;
          zachtVlak(g, ellips(x, y, 2.6, 2.2), T.d, 0.45, 0.8);
          zachtVlak(g, ellips(x - 0.8, y - 0.8, 1.3, 1), x < 4 ? T.l : T.b, 0.5, 0.6);
        }
      }
      if (c.fijn > 1.4) {
        const bb = p.bb, n = Math.round(st.n * Math.min(1, c.fijn / 4));
        g.lineCap = 'round';
        const zwak = T.L > 0.4 ? 0.55 : 1, peper = Man.k.haarTonen(c.spec.haar.kleur, 0).s;
        for (let i = 0; i < n; i++) {
          const x = bb[0] + r() * (bb[2] - bb[0]), y = bb[1] + r() * (bb[3] - bb[1]);
          const lichtKant = x + y * 0.5 < 2;
          if (st.krul) {
            const rr = 1.1 + r() * 1.4, a0 = r() * 6.3;
            g.strokeStyle = rgba(r() < 0.5 ? (lichtKant ? mix(T.l, '#ffffff', 0.15) : T.b) : T.d, (0.55 + r() * 0.4) * zwak);
            g.lineWidth = 0.6 + r() * 0.4;
            g.beginPath(); g.arc(x, y, rr, a0, a0 + 3.6); g.stroke();
          } else if (st.stip) {
            g.fillStyle = rgba(r() < 0.6 ? T.d : T.l, 0.35 + r() * 0.4);
            g.fillRect(x, y, 0.3, 0.3);
          } else {
            let h = st.richting + (r() - 0.5) * 0.35;
            if (st.richting === -1.58) h += x * 0.016;
            if (st.scheiding) h = x > st.scheiding ? -0.45 + (r() - 0.5) * 0.3 : -2.7 + (r() - 0.5) * 0.3 + (st.scheiding - x) * 0.008;
            const l = st.l * (0.5 + r() * 0.8);
            const donkerH = r() < 0.5;
            g.strokeStyle = rgba(donkerH ? (r() < L.grijs * 0.5 ? peper : T.d) : (lichtKant ? T.l : T.b), (0.28 + r() * 0.42) * (donkerH ? 1 : zwak));
            g.lineWidth = 0.26 + r() * 0.3;
            g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(h) * l * 0.5 + 0.5, y + Math.sin(h) * l * 0.5 - 0.4, x + Math.cos(h) * l, y + Math.sin(h) * l); g.stroke();
          }
        }
        if (st.l > 5) for (let i = 0; i < 16; i++) {
          const x = -28 + i * 3.7 + r() * 2;
          const pad = st.scheiding ? (x > st.scheiding ? lijnPad([[x, 16], [x + 4, 6], [x + 9, 3]]) : lijnPad([[x, 16], [x - 4, 6], [x - 10, 4]]))
            : lijnPad([[x * 0.8, 18], [x * 0.9, 8], [x * 1.05, -2]]);
          zachtLijn(g, pad, T.d, 0.32 + r() * 0.2, 0.8 + r() * 0.6, 0.7);
          zachtLijn(g, Man.k.verschoven(pad, -1.4, -0.4), T.l, 0.14 + r() * 0.12, 0.9, 0.7);
        }
      }
      if (!st.krul) zachtVlak(g, sikkel(p, -1.8, 0.4), T.r, 0.4, 1, 'evenodd');
      g.restore();
      g.globalCompositeOperation = 'destination-out';
      for (const s of [-1, 1]) {
        const gz = g.createLinearGradient(0, st.onder - 3, 0, st.onder + 12);
        gz.addColorStop(0, 'rgba(0,0,0,0)'); gz.addColorStop(1, 'rgba(0,0,0,' + (1 - st.zij * (1 - L.grijs * 0.45)) + ')');
        g.fillStyle = gz;
        g.beginPath(); g.moveTo(22 * s, st.onder + 6); g.lineTo(54 * s, st.onder - 6); g.lineTo(54 * s, 70); g.lineTo(22 * s, 70); g.closePath(); g.fill();
      }
      const hlPad = lijnPad(hl.concat(hl.slice(0, -1).reverse().map((q) => [-q[0], q[1]])).filter((q) => q[1] < st.onder + 4).map((q) => [q[0], q[1] - 0.6]));
      zachtLijn(g, hlPad, '#000000', 0.45 + L.dun * 0.4, 2.2 + L.dun * 3, 1.2);
      if (L.dun > 0) {
        zachtVlak(g, ellips(0, 8 + L.wijk * 0.5, 17, 8), '#000000', L.dun * 0.85, 6);
        for (const s of [-1, 1]) zachtVlak(g, ellips(19 * s, 19 + L.wijk, 6, 5), '#000000', L.dun * 0.7, 3);
      }
      if (st.lijn) { g.lineWidth = 0.9; g.strokeStyle = '#000'; g.beginPath(); g.moveTo(st.lijn, 17); g.quadraticCurveTo(st.lijn + 6, 8, st.lijn + 12, 4); g.stroke(); }
      g.globalCompositeOperation = 'source-over';
      onderHoed(g, c, false);
    });
    // 3. losse plukken over de buitenrand en aan de haarlijn
    if (c.fijn > 2 && st.pluk && !c.hoed) {
      ctx.save(); ctx.lineCap = 'round';
      const rand = buiten(st, 1).concat(buiten(st, -1).slice(0, -1).reverse()).filter((q) => q[1] < st.onder);
      for (let i = 0; i < st.pluk; i++) {
        const q = rand[Math.floor(r() * rand.length)];
        const x = q[0], y = q[1];
        const dx = x - MIDDEN[0], dy = y - MIDDEN[1], l = Math.hypot(dx, dy) || 1;
        const len = 1.6 + r() * 2.6;
        ctx.strokeStyle = rgba(x < 0 ? T.l : T.b, 0.5); ctx.lineWidth = 0.3;
        ctx.beginPath(); ctx.moveTo(x - dx / l * 1.4, y - dy / l * 1.4);
        ctx.quadraticCurveTo(x + dx / l * len * 0.5 + (r() - 0.5) * 2, y + dy / l * len * 0.5, x + dx / l * len + (r() - 0.5) * 2, y + dy / l * len);
        ctx.stroke();
      }
      for (let i = 0; i < st.pluk; i++) {
        const t = r() * (hl.length - 2), a = hl[Math.floor(t)], b = hl[Math.floor(t) + 1], f = t % 1, s = r() < 0.5 ? -1 : 1;
        const x = (a[0] + (b[0] - a[0]) * f) * s, y = a[1] + (b[1] - a[1]) * f;
        if (y > st.onder) continue;
        ctx.strokeStyle = rgba(T.b, 0.45); ctx.lineWidth = 0.25;
        ctx.beginPath(); ctx.moveTo(x, y - 1); ctx.lineTo(x + (r() - 0.5) * 1.6, y + 0.6 + r() * 1.4); ctx.stroke();
      }
      ctx.restore();
    }
    if (!c.hoed) {
      const boven = buiten(st, 1).filter((q) => q[1] < st.onder - 2), bovenL = buiten(st, -1).filter((q) => q[1] < st.onder - 2).slice(0, -1).reverse();
      omtrek(ctx, lijnPad(boven.concat(bovenL)), T.k, 0.8, st.top > 3 ? 0.45 : 0.2);
    }
  }

  function kaal(ctx, c, kop, H) {
    const L = c.L, T = c.haarSlaap;
    ctx.save(); ctx.clip(kop);
    for (const s of [-1, 1]) zachtVlak(ctx, glad([[29 * s, 24], [38 * s, 24], [38 * s, 58], [33 * s, 58], [31.6 * s, 36]], false, 1), mix(T.b, H.d, 0.35), 0.32 * (1 - L.grijs * 0.5), 2.4);
    zachtVlak(ctx, glad([[-28, 24], [-14, 14], [0, 12], [14, 14], [28, 24], [33, 14], [0, -4], [-33, 14]], false, 1), mix(T.b, H.d, 0.4), 0.14 * (1 - L.dun), 4);
    zachtVlak(ctx, ellips(-10, 9, 13, 6, -0.3), H.glans, 0.55, 5);
    zachtVlak(ctx, ellips(-12, 7, 4, 1.8, -0.4), '#ffffff', 0.3, 1.4);
    ctx.restore();
  }

  /* ================================================================ in profiel ==== */
  // Hij kijkt naar links. De haarlijn op het voorhoofd, over de kruin naar de nek; de bakkebaard voor het oor.
  function haarProfiel(ctx, c, kop, T0) {
    const L = c.L, st = stijlVan(c), T = c.haar, TZ = c.haarSlaap;
    const H = T0 || Man.huidTonen(c);
    if (c.hoed && c.hoed.soort === 'kap') return;
    const w = L.wijk, t = st.top, lg = st.laag || 0;
    if (st.kaal) {
      ctx.save(); ctx.clip(kop);
      zachtVlak(ctx, glad([[0, 36], [20, 28], [42, 36], [46, 62], [32, 80], [4, 62]], false, 1), mix(TZ.b, H.d, 0.35), 0.3, 3);
      zachtVlak(ctx, ellips(-8, 8, 16, 5, -0.2), H.glans, 0.5, 5);
      ctx.restore();
      return;
    }
    const nekY = 80;
    const voorTop = st.glans ? t * 1.15 : t;
    const m = glad([
      [-27.6 + w * 0.3, 14.6 + w * 0.6 - lg], [-29.4 - voorTop * 0.45, 9 - voorTop * 0.55], [-17, 1.4 - t], [2, -1.4 - t], [24, 3.4 - t * 0.8], [39 + t * 0.5, 15.6 - t * 0.3],
      [45.4 + t * 0.2, 33], [45.6 + st.rand * 0.3, 50], [40.8, 66], [31.4, 79.4], [26, nekY + 2], [21, 64], [20, 48], [14, 41.4], [6, 42], [3, 47], [1.4, 58], [-2.6, 58], [-4.4, 46], [-6, 34], [-13, 25], [-22, 17.6 + w * 0.6],
    ], false, 1);
    const r = Man.k.rng(777 + (t * 10 | 0));
    Man.k.laag(ctx, [-52, -28, 66, 92], (g) => {
      if (st.knot) Man.k.vorm(g, ellips(44, 14, 7, 8, 0.4), T, { kern: 0.7, rand: 1, lijn: 0.8 });
      zachtVlak(g, m, T.b, st.dek || 1, 0.6);
      g.save(); g.clip(m);
      const gr = g.createLinearGradient(-26, 0, 44, 50);
      gr.addColorStop(0, T.l); gr.addColorStop(0.4, T.b); gr.addColorStop(1, T.d);
      g.globalAlpha = st.dek || 1; g.fillStyle = gr; g.fill(m); g.globalAlpha = 1;
      zachtVlak(g, ellips(10, 44, 14, 12), TZ.b, Math.min(1, L.slaap + 0.2), 4);
      zachtVlak(g, ellips(-10, 1 - t * 0.5, 16, 4), T.l, 0.4, 4);
      if (st.glans) zachtLijn(g, lijnPad([[-26, 6], [-6, -2 - t * 0.5], [22, 1]]), mix(T.l, '#ffffff', 0.35), 0.42, 2.2, 1.4);
      zachtVlak(g, sikkel(m, -10, 0), T.d, 0.4, 5, 'evenodd');
      if (c.fijn > 1.4) {
        g.lineCap = 'round';
        const zwak = T.L > 0.4 ? 0.55 : 1;
        for (let i = 0; i < 900 * Math.min(1, c.fijn / 4); i++) {
          const x = -32 + r() * 80, y = -14 + r() * 80;
          if (st.krul) { g.strokeStyle = rgba(r() < 0.5 ? T.l : T.d, 0.5 * zwak); g.lineWidth = 0.5; const a0 = r() * 6; g.beginPath(); g.arc(x, y, 1 + r(), a0, a0 + 3.4); g.stroke(); continue; }
          if (st.stip) { g.fillStyle = rgba(r() < 0.6 ? T.d : T.l, 0.5); g.fillRect(x, y, 0.3, 0.3); continue; }
          const h = 0.05 + (y - 20) * 0.014 + (r() - 0.5) * 0.3, l = Math.min(st.l || 2, 8) * (0.6 + r());
          g.strokeStyle = rgba(r() < 0.5 ? T.l : T.d, (0.25 + r() * 0.35) * zwak); g.lineWidth = 0.3;
          g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(h) * l * 0.5, y + Math.sin(h) * l * 0.5 - 0.6, x + Math.cos(h) * l, y + Math.sin(h) * l); g.stroke();
        }
      }
      g.restore();
      g.globalCompositeOperation = 'destination-out';
      const gz = g.createLinearGradient(0, st.onder - 4, 0, st.onder + 12);
      gz.addColorStop(0, 'rgba(0,0,0,0)'); gz.addColorStop(1, 'rgba(0,0,0,' + (1 - st.zij * 0.6) + ')');
      zachtLijn(g, lijnPad([[26, 82], [21, 64], [20, 48], [14, 41.4], [6, 42], [3, 47], [1.4, 58]]), '#000000', 0.7, 3, 1.6);
      g.fillStyle = gz; g.beginPath(); g.moveTo(-8, st.onder + 6); g.lineTo(60, st.onder + 2); g.lineTo(60, 96); g.lineTo(-8, 96); g.closePath(); g.fill();
      if (L.dun > 0) zachtVlak(g, ellips(2, 2, 20, 6), '#000000', L.dun * 0.8, 5);
      if (st.lijn) { g.lineWidth = 0.9; g.strokeStyle = '#000'; g.beginPath(); g.moveTo(-6, 22); g.quadraticCurveTo(12, 16, 30, 20); g.stroke(); }
      g.globalCompositeOperation = 'source-over';
      onderHoed(g, c, true);
    });
    if (!c.hoed) omtrek(ctx, lijnPad([[-29.4 - voorTop * 0.45, 9 - voorTop * 0.55], [-17, 1.4 - t], [2, -1.4 - t], [24, 3.4 - t * 0.8], [39 + t * 0.5, 15.6 - t * 0.3], [45.6 + t * 0.2, 33]]), T.k, 0.8, t > 3 ? 0.45 : 0.2);
  }

  /* ================================================================ van achteren ==== */
  function haarAchter(ctx, c, kop, T0) {
    const L = c.L, st = stijlVan(c), T = c.haar, TZ = c.haarSlaap;
    const H = T0 || Man.huidTonen(c);
    if (c.hoed && c.hoed.soort === 'kap') return;
    if (st.kaal) {
      ctx.save(); ctx.clip(kop);
      zachtVlak(ctx, glad([[-38, 40], [38, 40], [36, 80], [0, 90], [-36, 80]], false, 1), mix(TZ.b, H.d, 0.35), 0.3, 4);
      zachtVlak(ctx, ellips(-12, 12, 14, 7, -0.3), H.glans, 0.45, 5);
      ctx.restore();
      return;
    }
    const r = buiten(st, 1), l = buiten(st, -1).slice(0, -1).reverse();
    const m = glad(r.concat(l, [[-34, 70], [-24, 84], [0, 88], [24, 84], [34, 70]]).map((q, i) => q), false, 1);
    const rng = Man.k.rng(919);
    Man.k.laag(ctx, [-56, -30, 56, 100], (g) => {
      if (st.knot) Man.k.vorm(g, ellips(0, 6, 9, 8), T, { kern: 0.7, rand: 1, lijn: 0.8 });
      zachtVlak(g, m, T.b, st.dek || 1, 0.6);
      g.save(); g.clip(m);
      const gr = g.createLinearGradient(-30, 0, 30, 70);
      gr.addColorStop(0, T.l); gr.addColorStop(0.4, T.b); gr.addColorStop(1, T.d);
      g.globalAlpha = st.dek || 1; g.fillStyle = gr; g.fill(m); g.globalAlpha = 1;
      if (st.huid) { g.globalAlpha = st.huid; g.fillStyle = H.b; g.fill(m); g.globalAlpha = 1; }
      zachtVlak(g, sikkel(m, -12, 0), T.d, 0.45, 6, 'evenodd');
      for (const s of [-1, 1]) zachtVlak(g, ellips(30 * s, 50, 8, 16), TZ.b, Math.min(1, L.slaap), 4);
      if (c.fijn > 1.4) {
        g.lineCap = 'round';
        const zwak = T.L > 0.4 ? 0.55 : 1;
        for (let i = 0; i < 1400 * Math.min(1, c.fijn / 4); i++) {
          const x = -40 + rng() * 80, y = -12 + rng() * 100;
          if (st.krul) { g.strokeStyle = rgba(rng() < 0.5 ? T.l : T.d, 0.55 * zwak); g.lineWidth = 0.55; const a0 = rng() * 6; g.beginPath(); g.arc(x, y, 1.1 + rng(), a0, a0 + 3.4); g.stroke(); continue; }
          if (st.stip) { g.fillStyle = rgba(rng() < 0.6 ? T.d : T.l, 0.45); g.fillRect(x, y, 0.3, 0.3); continue; }
          // vanaf de kruin naar buiten en omlaag (een kruin linksboven het midden)
          const h = Math.atan2(y - 10, x - 4) + (rng() - 0.5) * 0.4 + 0.3, l = Math.min(st.l || 2, 7) * (0.5 + rng() * 0.8);
          g.strokeStyle = rgba(rng() < 0.5 ? T.l : T.d, (0.25 + rng() * 0.35) * zwak); g.lineWidth = 0.3;
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(h) * l, y + Math.sin(h) * l); g.stroke();
        }
      }
      g.restore();
      g.globalCompositeOperation = 'destination-out';
      // van achteren loopt het verloop pas onder het achterhoofd, in een boog die aan de zijkant hoger ligt
      const y0 = Math.max(st.onder + 16, 50);
      for (let i = 0; i < 2; i++) {
        const gz = g.createLinearGradient(0, y0 - 4 + i * 6, 0, y0 + 12 + i * 6);
        gz.addColorStop(0, 'rgba(0,0,0,0)'); gz.addColorStop(1, 'rgba(0,0,0,' + (1 - st.zij * 0.8) * (i ? 0.5 : 0.6) + ')');
        g.fillStyle = gz; g.beginPath(); g.moveTo(-60, y0 - 14); g.quadraticCurveTo(0, y0 + 14, 60, y0 - 14); g.lineTo(60, 110); g.lineTo(-60, 110); g.closePath(); g.fill();
      }
      if (L.dun > 0) zachtVlak(g, ellips(2, 12, 18, 12), '#000000', L.dun * 0.75, 6);
      g.globalCompositeOperation = 'source-over';
      onderHoed(g, c, false);
    });
    if (!c.hoed) omtrek(ctx, lijnPad(r.filter((q) => q[1] < 40).concat(l.filter((q) => q[1] < 40))), T.k, 0.8, 0.4);
  }

  Man.haarAchter = haarAchter;
  Man.haarVoor = haarVoor;
  Man.haarOnderHoed = true;
  Man.haarProfiel = haarProfiel;
  Man.haarStijlen = Object.keys(STIJL);
  Man.HAAR_STIJL = STIJL;
  Man.haarDeel = { massa, haarlijn, buiten, uit, SCHEDEL };
}(typeof globalThis !== 'undefined' ? globalThis : this));
