/* De man van opzij, echt in profiel: hij kijkt naar links (de neus wijst naar −x). Zelfde eenheden en leeftijden als van
 * voren. Het licht komt van linksboven, dus van voren op zijn gezicht en borst; de rug en het achterhoofd liggen in de
 * schaduw, met een koele rand van licht langs de rug. Het verre been staat een stukje achter het nabije, donkerder.
 */
(function (wortel) {
  'use strict';
  const Man = wortel.OW.Man;
  const { mix, rgba, donker, tonen, glad, ellips, lijnPad, sikkel, zachtVlak, zachtLijn, omtrek, lijn, vlak, vorm, grondschaduw } = Man.k;

  /* ================================================================ hoofd ==== */
  function kopZij(L) {
    const z = L.zak, k = L.kaak - 31;
    return glad([
      [2, 0], [-14, 3.2], [-25, 10.5], [-31.5, 21], [-34, 32], [-36.6, 40.5, 1], [-34.6, 46.5], [-36.4, 52], [-41, 61], [-45.6, 66.2],
      [-44.6, 70.2], [-41, 71.6], [-36.6, 72.4, 1], [-37.4, 76.6], [-35.6, 80.8], [-36.4, 83.6], [-33.8, 87.6], [-35.4, 93], [-33.6, 99],
      [-28, 102 + z], [-14, 102 + z * 1.6], [0, 97 + z], [10 + k, 89], [16, 84], [30, 79], [40, 66], [45, 50], [44.4, 34], [38.6, 17], [26, 5.4],
    ], false, 1);
  }
  function hoofdZij(ctx, c) {
    const H = c.huid, L = c.L, kop = kopZij(L);
    ctx.save(); ctx.clip(kop);
    const g = ctx.createRadialGradient(-26, 38, 4, -10, 48, 66);
    g.addColorStop(0, H.l); g.addColorStop(0.35, mix(H.l, H.b, 0.6)); g.addColorStop(0.7, H.b); g.addColorStop(1, H.s);
    ctx.fillStyle = g; ctx.fill(kop);
    zachtVlak(ctx, sikkel(kop, -34, 0), mix(H.s, H.d, 0.5), 0.75, 8, 'evenodd');
    zachtVlak(ctx, ellips(-2, 82, 14, 12, 0.3), H.s, 0.45, 6);
    zachtLijn(ctx, lijnPad([[-30, 100], [-12, 99], [4, 93], [11, 86], [12, 72]]), H.d, 0.45, 2.6, 2);
    zachtVlak(ctx, sikkel(kop, 0, -5), H.d, 0.35, 3, 'evenodd');
    zachtVlak(ctx, ellips(-20, 57, 9, 4.6, -0.2), H.l, 0.35, 4);
    zachtVlak(ctx, ellips(-26, 48, 7, 5), mix(H.s, H.d, 0.4), 0.8, 2.6);          // oogkas onder de wenkbrauwboog
    zachtVlak(ctx, ellips(-12, 34, 6, 10), H.s, 0.3, 5);
    zachtLijn(ctx, lijnPad([[-16, 64], [-9, 72], [-6, 80]]), H.s, 0.4 - L.wang * 0.04, 5, 4);
    baardZij(ctx, c, kop);
    zachtVlak(ctx, glad([[-39, 64], [-34, 63.6], [-32, 67.4], [-34, 71], [-39.4, 70.6]], false, 1), H.s, 0.5, 1.2);
    zachtLijn(ctx, lijnPad([[-38.6, 64], [-33.6, 64.4], [-32.2, 67.6], [-34.4, 70.6]]), H.d, 0.5, 0.8, 0.6);
    zachtVlak(ctx, ellips(-39, 70.6, 2.6, 0.9, 0.15), mix(H.d, '#100604', 0.3), 0.7, 0.5);
    zachtVlak(ctx, ellips(-44, 65.4, 1.8, 1.4), H.l, 0.45, 1);
    if (c.spec.baard !== 'kort') {
      lijn(ctx, lijnPad([[-35.8, 80.9], [-32, 81.3], [-28.6, 81.8]]), mix(H.d, '#140806', 0.3), 0.9, 0.9);
      zachtVlak(ctx, ellips(-34, 79, 3, 1.3), mix(H.lip, H.d, 0.35), 0.5, 0.8);
      zachtVlak(ctx, ellips(-34.4, 87.2, 2.4, 1.4), H.s, 0.5, 1);
    }
    // oog: een smalle wig, bovenlid half dicht
    const oog = glad([[-31.6, 49.6, 1], [-28.6, 48.4], [-25.4, 48.8, 1], [-27.4, 50.8]], false, 1);
    vlak(ctx, oog, mix('#bfb6ac', H.s, 0.55));
    ctx.save(); ctx.clip(oog); vlak(ctx, ellips(-30.4, 49.8, 1.5, 2.2), '#22180f'); ctx.restore();
    lijn(ctx, lijnPad([[-31.8, 49.4], [-28.6, 48.2], [-25.4, 48.8]]), mix(H.d, '#0e0805', 0.5), 1.2, 0.95);
    zachtLijn(ctx, lijnPad([[-31.6, 46.8], [-27, 46.2], [-23.4, 47.4]]), H.d, 0.5, 0.9, 0.8);
    const wb = glad([[-36, 42.6], [-30, 41], [-20, 41.6], [-19, 43.6], [-29, 44.2], [-35.4, 45]], false, 1);
    zachtVlak(ctx, wb, mix(c.haar.b, '#121010', 0.15), 0.8, 0.8);
    if (L.lijn > 0.3) {
      for (const dy of [-1.2, 1, 3]) zachtLijn(ctx, lijnPad([[-24, 49 + dy * 0.6], [-19, 49 + dy * 1.4]]), H.d, (L.lijn - 0.25) * 0.5, 0.6, 0.5);
      for (const y of [22, 27, 32]) zachtLijn(ctx, lijnPad([[-33, y], [-26, y - 1]]), H.d, (L.lijn - 0.25) * 0.35, 0.6, 0.6);
    }
    zachtLijn(ctx, lijnPad([[-34.5, 69.5], [-31, 76], [-29.4, 84]]), H.d, 0.1 + L.lijn * 0.4, 1, 1);
    if (L.wal > 0) zachtLijn(ctx, lijnPad([[-29.4, 53.4], [-25.4, 54.4]]), H.d, L.wal * 0.4, 0.8, 0.8);
    zachtVlak(ctx, sikkel(kop, 2.4, 0.4), H.r, 0.4, 1.2, 'evenodd');
    ctx.restore();
    omtrek(ctx, kop, H.k, 1, 0.8);
    const oor = glad([[5, 44], [10, 41.4 - L.zak], [17, 43], [19, 52], [17, 62], [12, 70 + L.zak], [7, 70], [5.4, 62], [7.4, 55], [4.4, 50]], false, 1);
    vorm(ctx, oor, H, { kern: 0.8, rand: 0, lijn: 1, binnen: (g2) => {
      zachtVlak(g2, ellips(11, 54, 3.4, 7), H.d, 0.55, 1.6);
      zachtLijn(g2, lijnPad([[8, 45], [14.4, 45], [16.4, 52], [14.6, 62]]), H.d, 0.4, 0.9, 0.7);
    } });
    haarZij(ctx, c, kop);
  }

  function baardZij(ctx, c) {
    const soort = c.spec.baard, H = c.huid, T = c.baard;
    if (soort === 'glad') return;
    const vl = glad([[0, 58], [4, 70], [11, 85], [0, 96], [-14, 102], [-30, 102], [-34.6, 94], [-34, 87], [-37, 83], [-36.6, 76], [-37, 73.4], [-30, 74], [-20, 70], [-8, 62]], false, 1);
    const waas = H.L > 0.45 ? mix(T.b, '#3a4450', 0.35) : mix(T.b, '#0c0a08', 0.3);
    if (soort === 'kort') {
      zachtVlak(ctx, vl, T.b, 0.85, 2);
      ctx.save(); ctx.clip(vl);
      zachtVlak(ctx, ellips(-24, 86, 14, 10), T.l, 0.3, 5);
      zachtVlak(ctx, ellips(4, 86, 12, 12), T.d, 0.45, 5);
      ctx.restore();
      if (c.fijn > 1.6) {
        const r = Man.k.rng(51);
        for (let i = 0; i < 900; i++) {
          const x = -38 + r() * 52, y = 56 + r() * 48, l = 1.6 + r() * 1.4, h = 1.6 + (r() - 0.5) * 0.6;
          ctx.strokeStyle = rgba(r() < 0.5 ? T.l : T.d, 0.25 + r() * 0.3); ctx.lineWidth = 0.35;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(h) * l, y + Math.sin(h) * l); ctx.stroke();
        }
      }
      return;
    }
    zachtVlak(ctx, vl, waas, 0.36, 3.5);
    if (soort === 'snor') zachtVlak(ctx, glad([[-38, 73.4], [-28, 74], [-27, 78], [-37, 79]], false, 1), T.b, 0.9, 0.8);
  }

  function haarZij(ctx, c, kop) {
    const L = c.L, snit = c.spec.haar.snit, T = c.haar, TZ = c.haarSlaap, H = c.huid;
    const st = Man.HAAR_STIJL[snit] || Man.HAAR_STIJL.opgeschoren;
    const w = L.wijk, t = st.top || 0;
    if (st.kaal) {
      ctx.save(); ctx.clip(kop);
      zachtVlak(ctx, glad([[0, 36], [20, 30], [40, 40], [44, 62], [32, 78], [4, 62]], false, 1), mix(TZ.b, H.s, 0.4), 0.3, 3);
      zachtVlak(ctx, ellips(-8, 8, 16, 5, -0.2), H.glans, 0.5, 5);
      ctx.restore();
      return;
    }
    const onder = st.onder || 40, nekY = 66 + (onder - 30) * 0.3;
    const massa = glad([
      [-27.5 + w * 0.2, 13 + w * 0.6], [-28.5 - t * 0.6, 9 - t * 0.5], [-16, 1.6 - t], [2, -1.2 - t], [24, 3.6 - t * 0.8], [39 + t * 0.5, 16 - t * 0.3], [45.4 + t * 0.2, 34],
      [46.2 + (st.rand || 1) * 0.4, 50], [42.4, nekY], [34, nekY + 4], [24, 54], [16, 42], [3, 38], [-1.4, 46], [-3.4, 34], [-12, 24], [-22, 16 + w * 0.6],
    ], false, 1);
    Man.k.laag(ctx, [-50, -16, 56, 90], (g) => {
      zachtVlak(g, massa, T.b, st.dek || 1, 0.7);
      g.save(); g.clip(massa);
      const gr = g.createLinearGradient(-26, 0, 44, 50);
      gr.addColorStop(0, T.l); gr.addColorStop(0.4, T.b); gr.addColorStop(1, T.d);
      g.fillStyle = gr; g.fill(massa);
      zachtVlak(g, ellips(14, 46, 14, 12), TZ.b, Math.min(1, L.slaap + 0.2), 4);
      if (L.dun > 0) zachtVlak(g, ellips(-6, 4, 18, 6), H.b, L.dun * 0.8, 5);
      zachtVlak(g, ellips(-10, 2, 16, 4), T.l, 0.4, 4);
      if (st.glans) zachtLijn(g, lijnPad([[-24, 6], [-4, -1], [22, 3]]), mix(T.l, '#ffffff', 0.35), 0.4, 2, 1.4);
      if (c.fijn > 1.4) {
        const r = Man.k.rng(777);
        g.lineCap = 'round';
        for (let i = 0; i < 700 * Math.min(1, c.fijn / 4); i++) {
          const x = -30 + r() * 78, y = -10 + r() * 76;
          if (st.krul) { g.strokeStyle = rgba(r() < 0.5 ? T.l : T.d, 0.5); g.lineWidth = 0.5; g.beginPath(); g.arc(x, y, 1 + r(), r() * 6, r() * 6 + 3.4); g.stroke(); continue; }
          const h = (st.richting === -2.5 ? 0.15 : 0.05) + y * 0.012 + (r() - 0.5) * 0.3, l = Math.min(st.l || 2, 6) * (0.6 + r());
          g.strokeStyle = rgba(r() < 0.5 ? T.l : T.d, 0.25 + r() * 0.35); g.lineWidth = 0.3;
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(h) * l, y + Math.sin(h) * l); g.stroke();
        }
      }
      g.restore();
      g.globalCompositeOperation = 'destination-out';
      zachtVlak(g, glad([[-10, onder - 2], [60, onder - 10], [60, 96], [-10, 96]], false, 1), '#000000', 1 - (st.zij || 0.5), 3);
      g.globalCompositeOperation = 'source-over';
    });
    omtrek(ctx, lijnPad([[-28.5 - t * 0.6, 9 - t * 0.5], [-16, 1.6 - t], [2, -1.2 - t], [24, 3.6 - t * 0.8], [39 + t * 0.5, 16 - t * 0.3], [45.4 + t * 0.2, 34]]), T.k, 0.8, 0.5);
  }

  /* ================================================================ lichaam ==== */
  function nekZij(ctx, c) {
    const H = c.huid, L = c.L, n = L.nek - 21;
    const p = glad([[-16 - n * 0.3, 92], [-15 - n * 0.6, 104], [-14 - n, 124], [-16, 140], [32, 140], [32 + n, 124], [28 + n * 0.5, 100], [30, 80], [4, 82]], false, 1);
    vorm(ctx, p, H, { kern: 0.6, rand: 1.4, binnen: (g) => {
      zachtVlak(g, ellips(-6, 100, 16, 6, -0.2), H.d, 0.75, 3);
      zachtLijn(g, lijnPad([[10, 84], [0, 110], [-10, 132]]), H.s, 0.4, 4, 3);
      zachtVlak(g, ellips(-15, 112, 2.6, 4), H.s, 0.4, 2);
    } });
  }
  function rompZijPad(a, L, o) {
    const e = o.e || 0, z = o.zoom, bk = L.buik, v = L.val;
    const voor = o.zoomVoor != null ? o.zoomVoor : -38 - e - bk * 10;
    return glad([
      [o.halsX || -14, o.halsY || 118], [-30 - e, 138], [-44 - e - bk, 170], [-49 - e - bk * 2, 204], [-44 - e - bk * 6, 250], [-38 - e - bk * 12, 318],
      [voor, z - 2], [voor + 1, z, 1], [(o.zoomAchter || 40 + e), z, 1],
      [38 + e, z - 30], [32 + e, 320], [38 + e + v * 0.4, 262], [45 + e + v, 200], [42 + e + v * 1.2, 154], [30 + v, 126], [22 + v * 0.5, o.halsY || 116],
    ], false, 1);
  }
  function pijpZijPad(o) {
    const e = o.e || 0, z = o.zoom || 728, top = o.top || 360;
    return glad([
      [-34 - e, top], [-34 - e, 404], [-31 - e, 460], [-24 - e, 548], [-20 - e, 580], [-17 - e * 1.1, 650], [-11 - e * 1.3, z - 6], [-11 - e * 1.3, z, 1],
      [19 + e * 1.3, z + 1, 1], [19 + e * 1.2, z - 10], [23 + e, 650], [26 + e, 610], [19 + e, 562], [23 + e, 480], [38 + e, 420], [42 + e, 392], [38, top],
    ], false, 1);
  }
  // mouw met een lichte buiging in de elleboog: de onderarm komt iets naar voren
  function mouwZijPad(o) {
    const e = o.e || 0, eind = 404 + (o.lang || 0);
    return glad([
      [-4, 128 - e * 0.4], [-15 - e, 146], [-18 - e, 186], [-12 - e, 286], [-17 - e, 330], [-19 - e * 0.8, eind - 6], [-19 - e * 0.8, eind, 1],
      [4 + e * 0.8, eind + 2, 1], [6 + e * 0.8, eind - 10], [20 + e, 320], [27 + e, 290], [28 + e, 200], [25 + e, 146], [14, 130],
    ], false, 1);
  }
  function handZij(ctx, c) {
    const H0 = c.huid, H = Object.assign({}, H0, { b: mix(H0.b, H0.s, 0.42), l: mix(H0.l, H0.s, 0.3), s: mix(H0.s, H0.d, 0.3) });
    // ontspannen vuist, rug van de hand naar de kijker
    const hand = glad([[-18, 402], [3, 404], [6, 420], [4, 436], [-4, 448], [-16, 450], [-23, 442], [-24, 426], [-21, 412]], false, 1);
    vorm(ctx, hand, H, { kern: 0.72, rand: 1.2, onder: 0.35, binnen: (g) => {
      for (let i = 0; i < 3; i++) zachtLijn(g, lijnPad([[-23, 430 + i * 5.6], [-10, 431 + i * 5.6], [4, 428 + i * 5]]), H.d, 0.35, 0.8, 0.7);
      zachtLijn(g, lijnPad([[-22, 424], [-8, 422], [5, 420]]), H.l, 0.3, 1.4, 1.2);
      zachtVlak(g, ellips(-7, 404, 12, 4), H.d, 0.45, 2.5);
    } });
    const duim = glad([[-20, 410], [-27, 420], [-27, 432], [-22, 436], [-19, 424]], false, 1);
    vorm(ctx, duim, H, { kern: 0.7, rand: 0, lijn: 1 });
  }
  function schoenZij(ctx, soort, dx, ver) {
    const y = 750, x = (v) => v + (dx || 0);
    const dim = (t, o) => (ver ? tonen(donker(t, 0.35), o) : tonen(t, o));
    if (soort === 'sneaker') {
      const boven = glad([[x(24), y - 8], [x(23), y - 31], [x(14), y - 35], [x(1), y - 31], [x(-14), y - 23], [x(-36), y - 15], [x(-44), y - 9], [x(-40), y - 6]], false, 1);
      vorm(ctx, boven, dim('#1d1e21'), { kern: 0.7, rand: 1.2, binnen: (g, t) => {
        for (let i = 0; i < 4; i++) zachtLijn(g, lijnPad([[x(-2 - i * 5), y - 28 + i * 2.6], [x(-6 - i * 5), y - 25 + i * 2.6]]), '#8b8780', 0.55, 0.9, 0.3);
        zachtLijn(g, lijnPad([[x(-30), y - 14], [x(-10), y - 18], [x(14), y - 16]]), t.l, 0.25, 1.4, 1);
      } });
      vorm(ctx, glad([[x(26), y - 10], [x(-42), y - 10], [x(-47), y - 4], [x(-44), y + 0.5, 1], [x(25), y + 0.5, 1]], false, 1), dim('#aaa59b'), { kern: 0.9, rand: 0, boven: 0.25, onder: 0.35 });
      return;
    }
    if (soort === 'laars') {
      const l = glad([[x(20), y - 4], [x(19), y - 48], [x(-6), y - 48], [x(-8), y - 27], [x(-24), y - 19], [x(-40), y - 12], [x(-46), y - 6], [x(-45), y + 0.5, 1], [x(22), y + 0.5, 1]], false, 1);
      vorm(ctx, l, dim('#2b2119', { glans: 1 }), { kern: 0.7, rand: 1.4, binnen: (g, t) => {
        zachtVlak(g, ellips(x(-26), y - 15, 8, 3), mix(t.l, '#ffffff', 0.25), 0.5, 2);
        zachtLijn(g, lijnPad([[x(-45), y - 4.5], [x(22), y - 4.5]]), t.d, 0.8, 1.6, 0.4);
      } });
      return;
    }
    const n = glad([[x(20), y - 4], [x(19), y - 21], [x(6), y - 23], [x(-10), y - 19], [x(-32), y - 11], [x(-48), y - 5], [x(-47), y + 0.5, 1], [x(21), y + 0.5, 1]], false, 1);
    vorm(ctx, n, dim('#151311', { glans: 1 }), { kern: 0.7, rand: 1.2, binnen: (g) => {
      zachtVlak(g, ellips(x(-32), y - 10, 9, 2.4, 0.2), '#d9d4cc', 0.45, 1.6);
      zachtLijn(g, lijnPad([[x(-47), y - 3], [x(20), y - 3]]), '#000000', 0.6, 1.4, 0.4);
    } });
  }

  /* ================================================================ outfits van opzij ==== */
  function zij(ctx, c) {
    const L = c.L, o = c.spec.outfit, a = c.a;
    if (c.beeld === 'heel') grondschaduw(ctx, -4, 750, 60);
    const broek = o === 'straat' ? '#2e3747' : o === 'midden' ? '#23272f' : '#23262d';
    const schoen = o === 'straat' ? 'sneaker' : o === 'midden' ? 'laars' : 'net';
    const zoom = o === 'straat' ? 730 : o === 'midden' ? 712 : 736;
    // verre been: een stap achter het nabije, donkerder
    ctx.save(); ctx.translate(10, 0);
    schoenZij(ctx, schoen, 0, true);
    vorm(ctx, pijpZijPad({ e: 2, zoom }), tonen(donker(broek, 0.35)), { kern: 0.6, rand: 0, lijn: 0.8 });
    ctx.restore();
    const pijp = pijpZijPad({ e: o === 'straat' ? 3 : 1.5, zoom });
    vorm(ctx, pijp, tonen(broek), { kern: 0.66, rand: 2, binnen: (g, t) => {
      zachtLijn(g, lijnPad([[-22, 548], [-8, 556], [6, 552]]), t.d, 0.35, 1.6, 1.4);
      zachtLijn(g, lijnPad([[26, 412], [12, 420], [-6, 418]]), t.d, 0.35, 1.8, 1.8);
      if (o !== 'top') for (let i = 0; i < 3; i++) zachtLijn(g, lijnPad([[-16, zoom - 6 - i * 9], [0, zoom - 2 - i * 9], [18, zoom - 8 - i * 9]]), t.d, 0.45, 1.5, 1.2);
      else zachtLijn(g, lijnPad([[-27, 410], [-22, 548], [-12, 720]]), t.l, 0.3, 1, 0.6);
      zachtVlak(g, ellips(-20, 470, 6, 40), t.l, 0.15, 8);
    } });
    schoenZij(ctx, schoen, 0, false);
    nekZij(ctx, c);
    const S = (k, x) => tonen(k, x);
    if (o === 'straat') {
      const hood = S('#2e3034'), bom = S('#2a2e27');
      vorm(ctx, glad([[4, 112], [22, 96], [40, 104], [46, 124], [36, 140], [14, 134]], false, 1), hood, { kern: 0.6, rand: 1.2 });
      const romp = rompZijPad(a, L, { e: 6, zoom: 382, halsX: -12, halsY: 122 });
      vorm(ctx, romp, bom, { kern: 0.72, rand: 2.6, binnen: (g, t) => {
        vlak(g, glad([[-70, 366], [70, 366], [70, 384], [-70, 384]], false, 1), t.s, 0.5);
        for (let x = -60; x < 60; x += 2.6) lijn(g, lijnPad([[x, 367], [x, 383]]), t.d, 0.5, 0.35);
        zachtLijn(g, lijnPad([[-32, 352], [-10, 340], [14, 344]]), t.d, 0.35, 2.4, 2.4);
        zachtVlak(g, ellips(-26, 196, 14, 30), t.l, 0.25, 12);
        zachtLijn(g, lijnPad([[-38, 126], [-54, 210], [-49, 368]]), t.d, 0.6, 1.4, 0.6);
        zachtLijn(g, lijnPad([[-36.5, 126], [-52.5, 210], [-47.5, 368]]), t.l, 0.25, 0.8, 0.5);
      } });
      vorm(ctx, glad([[-16, 112], [-4, 108], [16, 112], [18, 128], [-14, 130]], false, 1), bom, { kern: 0.6, rand: 0 });
      vorm(ctx, mouwZijPad({ e: 6, lang: 2 }), bom, { kern: 0.7, rand: 2.6, binnen: (g, t) => {
        for (const [y, d] of [[284, 0], [296, 1], [310, -1]]) zachtLijn(g, lijnPad([[-16, y], [2 + d * 2, y + 4], [24, y - 4]]), t.d, 0.45, 1.6, 1.4);
        vlak(g, glad([[-28, 392], [14, 394], [14, 408], [-28, 408]], false, 1), t.s, 0.5);
        zachtVlak(g, glad([[-4, 176], [14, 176], [14, 200], [-4, 200]], false, 1), t.d, 0.3, 1);
      } });
      handZij(ctx, c);
    } else if (o === 'midden') {
      const col = S('#25272b'), leer = S('#1d1b1a', { glans: 1 });
      vorm(ctx, rompZijPad(a, L, { e: 2, zoom: 372, halsX: -14, halsY: 100 }), col, { kern: 0.72, rand: 1 });
      vorm(ctx, glad([[-19, 92], [24, 88], [28, 124], [-17, 128]], false, 1), col, { kern: 0.7, rand: 1.2, binnen: (g, t) => {
        for (let y = 95; y < 126; y += 4) zachtLijn(g, lijnPad([[-18, y], [26, y - 2]]), t.d, 0.25, 0.7, 0.6);
      } });
      lijn(ctx, lijnPad([[-17, 124], [-27, 150], [-29, 160]]), '#cfccc4', 0.6, 0.8);
      vorm(ctx, rompZijPad(a, L, { e: 4.5, zoom: 392, halsX: -8, halsY: 120 }), leer, { kern: 0.72, rand: 2.8, binnen: (g, t) => {
        zachtVlak(g, ellips(-28, 200, 10, 28), mix(t.l, '#ffffff', 0.2), 0.5, 8);
        zachtVlak(g, ellips(32, 220, 8, 30), t.r, 0.2, 8);
        zachtLijn(g, lijnPad([[-32, 336], [-8, 326], [16, 332]]), t.d, 0.55, 2.4, 2);
        zachtLijn(g, lijnPad([[-40, 140], [-52, 200], [-48, 390]]), '#000000', 0.5, 1.4, 0.8);
        zachtLijn(g, lijnPad([[10, 150], [14, 260], [12, 390]]), t.d, 0.4, 1, 0.5);
      } });
      vorm(ctx, glad([[-22, 116], [-8, 112], [18, 116], [22, 132], [-4, 140], [-28, 152]], false, 1), leer, { kern: 0.6, rand: 1.2, boven: 0.3 });
      vorm(ctx, mouwZijPad({ e: 3.5, lang: 6 }), leer, { kern: 0.7, rand: 2.6, binnen: (g, t) => {
        zachtVlak(g, ellips(-6, 190, 7, 30), mix(t.l, '#ffffff', 0.2), 0.45, 6);
        zachtVlak(g, ellips(-10, 350, 5, 26), t.l, 0.3, 5);
        for (const [y, d] of [[282, 0], [294, 1], [308, -1]]) zachtLijn(g, lijnPad([[-16, y], [2 + d * 2, y + 4], [24, y - 4]]), t.d, 0.55, 1.6, 1.4);
      } });
      handZij(ctx, c);
    } else {
      const pak = S('#23262d'), hemd = S('#d8d4cb'), jas = S('#2f2d2b');
      vorm(ctx, rompZijPad(a, L, { e: 1, zoom: 380, halsX: -16, halsY: 106 }), hemd, { kern: 0.7, rand: 0 });
      vorm(ctx, rompZijPad(a, L, { e: 3, zoom: 404, halsX: -10, halsY: 114 }), pak, { kern: 0.72, rand: 1.6 });
      vorm(ctx, glad([[-18, 100], [4, 98], [6, 116], [-14, 122]], false, 1), hemd, { kern: 0.6, rand: 0, boven: 0.25 });
      // overjas tot net onder de knie, recht vallend, de voorkant open
      const oj = rompZijPad(a, L, { e: 9, zoom: 586, halsX: -4, halsY: 118, zoomVoor: -48 - L.buik * 10, zoomAchter: 52 });
      const open = glad([[-80, 150], [-34, 160], [-40, 400], [-44, 600], [-80, 600]], false, 1);
      const metGat = new Path2D(); metGat.addPath(oj); metGat.addPath(open);
      ctx.save(); ctx.clip(metGat, 'evenodd');
      vorm(ctx, oj, jas, { kern: 0.72, rand: 2.8, lijn: 0, onder: 0.3, binnen: (g, t) => {
        zachtLijn(g, lijnPad([[10, 420], [14, 500], [16, 584]]), t.d, 0.45, 3, 3);
        zachtLijn(g, lijnPad([[-10, 430], [-12, 584]]), t.l, 0.15, 3, 3);
        zachtLijn(g, lijnPad([[32, 420], [38, 584]]), t.d, 0.35, 3, 3);
        zachtVlak(g, ellips(-22, 200, 12, 30), t.l, 0.25, 10);
        zachtLijn(g, lijnPad([[44, 470], [46, 586]]), '#000000', 0.5, 1.2, 0.6);     // split
      } });
      ctx.restore();
      omtrek(ctx, oj, jas.k, 1, 0.85);
      zachtLijn(ctx, lijnPad([[-34, 160], [-40, 400], [-44, 586]]), '#000000', 0.45, 2.4, 1.6);
      vorm(ctx, glad([[-10, 112], [4, 108], [22, 114], [26, 134], [-2, 146], [-32, 164], [-24, 140]], false, 1), jas, { kern: 0.6, rand: 1.4, boven: 0.3 });
      const m = glad([[-4, 124], [-17, 146], [-20, 186], [-15, 288], [-22, 330], [-30, 404, 1], [-8, 416, 1], [6, 340], [28, 296], [31, 200], [27, 146], [14, 126]], false, 1);
      vorm(ctx, m, jas, { kern: 0.7, rand: 2.6, as: 0.15, binnen: (g, t) => {
        for (const [y, d] of [[290, 0], [304, 1]]) zachtLijn(g, lijnPad([[-14, y], [4 + d * 2, y + 6], [26, y - 2]]), t.d, 0.45, 1.8, 1.6);
      } });
      zachtLijn(ctx, lijnPad([[-34, 402], [-10, 416]]), '#000000', 0.55, 2.4, 1.6);
    }
    hoofdZij(ctx, c);
  }

  Man.zij = zij;
  Man.hoofdZij = hoofdZij;
}(typeof globalThis !== 'undefined' ? globalThis : this));
