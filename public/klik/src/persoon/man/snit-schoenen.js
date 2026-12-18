/* De man, schoenmaker (PC7, 18 december): alle schoenen, van voren en van opzij.
 *
 * Snitten (catalogus, plek schoenen): sneaker, sneaker-grof, kist, net. Het stuk-id kiest de uitvoering:
 *   sneaker       canvas (stof, rubberen neus), gympen (dunne zool), sneakers (leer, dikke witte zool), kwiek (hardloop, verende zool),
 *                 zstealth (alles zwart, zachte zool), asfalt (hoog, goud)
 *   sneaker-grof  grof (hoge golvende zool, panelen)
 *   kist          werkschoen (stalen neus), kisten (hoge schacht, haken), laarzen (gladde laars met rits), chelsea (elastiek), slang (schubben)
 *   net           instappers (suède, mocassinnaad), brogue (gaatjes), veterschoen (gesloten vetering), lakschoen (lak), lupoloafer (bit)
 * Een schoen staat plat op de vloer (y 750) en draait mee met de lijn enkel → teen uit m.a (looppas). De pijp van de broek valt
 * eroverheen; teken schoenen dus vóór de broek. Op 48 px lezen ze als: witte dikke zool (sneaker), hoge zware zool met schacht (kist),
 * laag en smal met glans en hak (net).
 */
(function (wortel) {
  'use strict';
  const Man = wortel.OW.Man;
  const { mix, donker, tonen, glad, ellips, lijnPad, zachtVlak, zachtLijn, omtrek, lijn, vlak, vorm } = Man.k;
  // Gereedschap uit snit-onder.js; de bundel laadt op alfabet, dus pas opvragen bij het tekenen.
  const O = new Proxy({}, { get: (_, k) => (Man.onder || {})[k] });
  const meld = (naam, def) => { if (typeof Man.snit === 'function') Man.snit(naam, def); else (Man.wachtrij = Man.wachtrij || []).push([naam, def]); };

  /* ================================================================ uitvoeringen ==== */
  // zh zool, hak (hoogte, 0 = plat), kraag (hoogte van de schacht boven de vloer), w (halve breedte van voren), neus (hoogte van de neus)
  const SOORT = {
    canvas: { fam: 'sneaker', zh: 6.5, kraag: 27, w: 14, neus: 11, zool: '#d9d5cb', stof: true, veters: 5, rubberneus: true },
    gympen: { fam: 'sneaker', zh: 3.6, kraag: 24, w: 13.5, neus: 10, zool: null, stof: true, veters: 4 },
    sneakers: { fam: 'sneaker', zh: 8.5, kraag: 30, w: 15, neus: 12, zool: '#dcd8cf', veters: 5, leer: true },
    kwiek: { fam: 'sneaker', zh: 11, kraag: 28, w: 14, neus: 10, zool: '#d6d4cf', veters: 6, kwiek: true },
    zstealth: { fam: 'sneaker', zh: 7, kraag: 28, w: 14.5, neus: 11, zool: null, veters: 5 },
    asfalt: { fam: 'sneaker', zh: 9, kraag: 46, w: 15.5, neus: 12, zool: '#dcd8cf', veters: 8, leer: true, goud: true },
    grof: { fam: 'grof', zh: 14, kraag: 32, w: 17, neus: 13, zool: '#d3cfc6', veters: 5, leer: true },
    werkschoen: { fam: 'kist', zh: 10, hak: 0, kraag: 40, w: 17, neus: 15, zool: '#1b1a18', veters: 5, stalen: true, lugs: true },
    kisten: { fam: 'kist', zh: 9.5, hak: 0, kraag: 62, w: 16, neus: 14, zool: '#1b1a18', veters: 9, lugs: true, haken: true },
    laarzen: { fam: 'kist', zh: 7, hak: 3, kraag: 52, w: 15, neus: 12.5, zool: '#1d1a17', rits: true },
    chelsea: { fam: 'kist', zh: 5.5, hak: 3.5, kraag: 48, w: 14, neus: 11.5, zool: '#1d1a17', elastiek: true },
    slang: { fam: 'kist', zh: 6.5, hak: 5, kraag: 54, w: 14.5, neus: 11, zool: '#1d1a17', slang: true, punt: true },
    instappers: { fam: 'net', zh: 3, hak: 2, kraag: 17, w: 13, neus: 9.5, suede: true, mocassin: true },
    brogue: { fam: 'net', zh: 4.2, hak: 4, kraag: 21, w: 13.5, neus: 10, veters: 4, brogue: true },
    veterschoen: { fam: 'net', zh: 4, hak: 4, kraag: 21, w: 13, neus: 10, veters: 4 },
    lakschoen: { fam: 'net', zh: 4, hak: 4, kraag: 20, w: 12.5, neus: 9.5, veters: 4, lak: true },
    lupoloafer: { fam: 'net', zh: 3.6, hak: 3.5, kraag: 17, w: 13, neus: 9.5, bit: true },
  };
  const STD = { sneaker: 'sneakers', 'sneaker-grof': 'grof', kist: 'laarzen', net: 'veterschoen' };
  function uitvoering(snit, stuk) {
    const id = stuk && stuk.id;
    return Object.assign({ id: id || STD[snit] }, SOORT[id] || SOORT[STD[snit]] || SOORT.sneakers);
  }
  function kleuren(S, stuk) {
    const std = S.fam === 'net' || S.fam === 'kist' ? '#1c1c1f' : '#1c1c1f';
    let b = O.stofKleur(stuk, std, { verzadig: 0.78 });
    if (S.fam === 'net' || S.fam === 'kist' || S.leer) b = mix(b, '#151311', 0.15);
    const glans = S.lak ? 2 : S.suede || S.stof ? 0 : S.fam === 'net' ? 1.2 : S.fam === 'kist' ? 1 : S.leer ? 0.5 : 0.2;
    const t = tonen(b, glans ? { glans } : undefined);
    const cid = O.kleurId(stuk && stuk.c);
    let zool = S.zool;
    if (stuk && stuk.c2 && S.fam === 'grof') zool = mix(O.stofKleur({ c: stuk.c2 }, '#b9bbbe'), '#d3cfc6', 0.4);
    if (!zool) zool = S.fam === 'net' ? donker(b, 0.25) : mix(b, '#000000', 0.15);
    // een witte schoen krijgt een gebroken witte zool met een iets koelere tint, zodat zool en bovenkant los lezen
    if (S.zool && (cid === 'wit' || cid === 'room')) zool = '#c9c6bf';
    const veter = S.fam === 'sneaker' && (cid === 'wit' || cid === 'room') ? '#efece5' : S.stof || S.id === 'sneakers' ? '#d8d4cb' : mix(b, '#000', 0.3);
    return { t, b, zool: tonen(zool), veter, glans };
  }

  /* ================================================================ van voren ==== */
  // In rust tekenen rond de zool; de context wordt gedraaid naar de stand van de voet.
  function voorVoet(ctx, m, s, S, K, fijn) {
    const B = O.been(m, s, 'voor');
    const Z = O.kies(B.r, 'zool', s), y = 750;
    const cx = Z[0] + 3 * s, w = S.w * 1.15, zh = S.zh;
    ctx.save();
    if (!B.stil) { ctx.translate(B.A[0], B.A[1]); ctx.rotate(B.voet); ctx.translate(-B.A0[0], -B.A0[1]); }
    // de zool: van iets boven gezien, de voorrand bolt naar de kijker
    const zb = w + (S.fam === 'grof' ? 2.6 : S.fam === 'kist' ? 1.8 : 1.2);
    const zool = glad([[cx - zb, y - zh, 1], [cx, y - zh + 1.6], [cx + zb, y - zh, 1], [cx + zb + 0.6, y - zh * 0.4], [cx + zb - 1.2, y - 0.4], [cx, y + 1.2], [cx - zb + 1.2, y - 0.4], [cx - zb - 0.6, y - zh * 0.4]], false, 1);
    // de bovenkant: smal bij de enkel, breed bij de bal, de neus rond
    const kh = Math.min(S.kraag, 60), nw = S.punt ? 0.78 : S.fam === 'net' ? 0.86 : 1;
    const enkel = w * (S.fam === 'kist' ? 0.78 : 0.6);
    // lage schoen: een donkere sok tot onder de broek (bij een joggingboord zie je de enkel)
    if (kh < 40) {
      const sok = glad([[cx - w * 0.5, 680, 1], [cx + w * 0.5, 680, 1], [cx + w * 0.52, y - kh + 4], [cx - w * 0.52, y - kh + 4]], false, 1);
      vorm(ctx, sok, tonen('#1d1d20'), { kern: s > 0 ? 0.6 : 0.8, rand: 0.8, lijn: 0.7, binnen: (g, t) => { if (fijn > 1.4) for (let xx = -w * 0.45; xx < w * 0.5; xx += 2) lijn(g, lijnPad([[cx + xx, 682], [cx + xx, y - kh + 2]]), t.d, 0.4, 0.4); } });
    }
    // de schacht (of de kraag) gaat vloeiend over in de wreef, die naar de neus toe breder wordt en bolt
    const yw = y - zh - S.neus * 1.5, ym = Math.min(yw - 4, y - kh * 0.5);
    const boven = glad([
      [cx - enkel, y - kh, 1]].concat(kh < 40 ? [[cx, y - kh + 3.5]] : [], [[cx + enkel, y - kh, 1], [cx + enkel + 0.6, ym]], [ [cx + w * nw * 0.9, yw], [cx + w * nw, y - zh - S.neus * 0.55],
      [cx + w * nw - 0.8, y - zh + 0.8], [cx, y - zh + 2.4], [cx - w * nw + 0.8, y - zh + 0.8], [cx - w * nw, y - zh - S.neus * 0.55], [cx - w * nw * 0.9, yw], [cx - enkel - 0.6, ym],
    ]), false, 1);
    vorm(ctx, boven, K.t, { kern: s > 0 ? 0.6 : 0.78, rand: 1.3, lijn: 0.9, onder: 0.25, binnen: (g, t) => {
      // de neus vangt licht van boven; leer glanst in één punt, lak sterk, suède nauwelijks
      const ga = K.glans >= 2 ? 0.95 : K.glans >= 1 ? 0.65 : K.glans > 0.3 ? 0.35 : 0.18;
      // glans als een smalle sikkel op de bolling van de neus, aan de lichte kant
      zachtVlak(g, ellips(cx - w * 0.3, y - zh - S.neus * 0.62, w * 0.26, S.neus * 0.16, -0.15), mix(t.l, '#ffffff', K.glans >= 1 ? 0.45 : 0.1), ga, K.glans >= 1 ? 1.2 : 3);
      zachtVlak(g, ellips(cx - w * 0.2, y - zh - S.neus * 0.2, w * 0.7, S.neus * 0.3), t.d, 0.25, 2);
      if (K.glans >= 2 && fijn > 1) zachtVlak(g, ellips(cx - w * 0.32, y - zh - S.neus * 0.72, 2, 0.8, -0.3), '#ffffff', 0.95, 0.4);
      // de wreef: tong en veters, of de bit, of het elastiek
      const wy = y - zh - S.neus, wt = y - Math.min(kh, 34);
      if (S.veters) {
        const tong = glad([[cx - w * 0.3, wt - 1], [cx + w * 0.3, wt - 1], [cx + w * 0.26, wy], [cx - w * 0.26, wy]], false, 1);
        zachtVlak(g, tong, t.d, 0.45, 1.2);
        // veters kruisen over de tong, dun, in de kleur van de veter
        const n = Math.min(S.veters, 5), vw = S.fam === 'net' ? 0.5 : 0.75;
        for (let i = 0; i < n - 1; i++) {
          const y0 = wt + 2 + (wy - wt - 3) * i / Math.max(1, n - 1), y1 = wt + 2 + (wy - wt - 3) * (i + 1) / Math.max(1, n - 1), bw = w * (0.22 + i * 0.02);
          lijn(g, lijnPad([[cx - bw, y0], [cx + bw, y1]]), K.veter, vw, 0.85);
          lijn(g, lijnPad([[cx + bw, y0], [cx - bw, y1]]), K.veter, vw, 0.6);
        }
      }
      if (S.bit) { vlak(g, glad([[cx - w * 0.4, wy - 1], [cx + w * 0.4, wy - 1], [cx + w * 0.4, wy + 1.4], [cx - w * 0.4, wy + 1.4]], false, 1), '#c9b98a', 0.95); vlak(g, ellips(cx - 1, wy - 0.4, 1.2, 0.6), '#ffffff', 0.7); }
      if (S.mocassin) zachtLijn(g, lijnPad([[cx - w * 0.55, wy + 3], [cx, wy - 1.6], [cx + w * 0.55, wy + 3]]), t.d, 0.6, 0.9, 0.4);
      if (S.elastiek) for (const k of [-1, 1]) zachtVlak(g, glad([[cx + k * enkel * 0.95, y - kh], [cx + k * (enkel + 0.6), y - kh], [cx + k * (enkel + 1.2), y - kh * 0.45], [cx + k * enkel * 0.6, y - kh * 0.45]], false, 1), mix(t.b, '#5a5a5e', 0.4), 0.8, 0.6);
      if (S.rubberneus) zachtVlak(g, glad([[cx - w, y - zh - 3.4], [cx + w, y - zh - 3.4], [cx + w, y - zh + 1], [cx - w, y - zh + 1]], false, 1), K.zool.b, 0.9, 0.5);
      if (S.stalen) zachtLijn(g, lijnPad([[cx - w * 0.9, y - zh - S.neus * 0.9], [cx, y - zh - S.neus * 1.05], [cx + w * 0.9, y - zh - S.neus * 0.9]]), t.d, 0.6, 1, 0.5);
      if (S.brogue && fijn > 1.2) for (let i = -4; i <= 4; i++) vlak(g, ellips(cx + i * w * 0.18, y - zh - S.neus * 0.75 - Math.abs(i) * 0.35, 0.45, 0.45), t.d, 0.9);
      if (S.goud) { vlak(g, ellips(cx + w * 0.3, y - kh + 4, 1.4, 1.4), '#c9a54a'); vlak(g, ellips(cx - w * 0.3, y - kh + 4, 1.4, 1.4), '#c9a54a'); }
      if (S.slang) { const r = Man.k.rng(3 + s); for (let i = 0; i < 26; i++) zachtVlak(g, ellips(cx + (r() - 0.5) * w * 1.6, y - zh - r() * (kh - zh), 1.4, 1.1), r() < 0.5 ? t.l : t.d, 0.4, 0.4); }
      if (S.kwiek) zachtLijn(g, lijnPad([[cx - w * 0.7, y - zh - 4], [cx, y - zh - 6], [cx + w * 0.7, y - zh - 4]]), mix(t.l, '#ffffff', 0.2), 0.35, 1, 0.6);
    } });
    // zool erover, zodat de bovenkant er net in staat
    vorm(ctx, zool, K.zool, { kern: 0.8, rand: 0, lijn: 0.8, boven: 0.3, onder: 0.45, binnen: (g, t) => {
      zachtLijn(g, lijnPad([[cx - zb + 0.6, y - zh + 0.8], [cx, y - zh + 2.4], [cx + zb - 0.6, y - zh + 0.8]]), t.d, 0.45, 0.9, 0.5);
      if (S.fam === 'grof') for (const f of [0.35, 0.68]) zachtLijn(g, lijnPad([[cx - zb, y - zh * f], [cx - zb * 0.4, y - zh * f + 1.2], [cx + zb * 0.4, y - zh * f + 0.2], [cx + zb, y - zh * f + 1.4]]), t.d, 0.4, 0.8, 0.5);
      if (S.lugs && fijn > 1) for (let i = -3; i <= 3; i++) lijn(g, lijnPad([[cx + i * zb * 0.28, y - 2.6], [cx + i * zb * 0.28, y + 1]]), '#000000', 0.8, 0.6);
      if (S.kwiek) zachtLijn(g, lijnPad([[cx - zb, y - zh * 0.5], [cx - zb * 0.3, y - zh * 0.6], [cx + zb * 0.3, y - zh * 0.4], [cx + zb, y - zh * 0.5]]), t.d, 0.35, 0.8, 0.4);
      if (S.fam === 'net' && fijn > 1.4) { g.save(); g.setLineDash([0.9, 0.8]); lijn(g, lijnPad([[cx - zb + 1, y - zh + 1.6], [cx, y - zh + 3], [cx + zb - 1, y - zh + 1.6]]), mix(t.l, '#c8a874', 0.3), 0.35, 0.6, 'butt'); g.restore(); }
    } });
    ctx.restore();
  }

  /* ================================================================ van opzij ==== */
  // Hij kijkt naar links. Rust: enkel [6, 718], zool [−4, 750], teen [−34, 748]. Hiel op x ≈ 21, neus op x ≈ −42.
  function zijVoet(ctx, m, S, K, fijn, ver) {
    const s = ver ? -1 : 1;
    const B = O.been(m, s, 'zij');
    const y = 750, zh = S.zh, hak = S.hak || 0, kh = S.kraag, nh = S.neus;
    const hx = 21, tx = S.punt ? -45 : S.fam === 'net' ? -44 : S.fam === 'grof' ? -43 : -42;
    ctx.save();
    if (B.los) ctx.translate(10, 0);
    if (!B.stil) { ctx.translate(B.A[0], B.A[1]); ctx.rotate(B.voet); ctx.translate(-B.A0[0], -B.A0[1]); }
    const t = ver ? tonen(donker(K.b, 0.35), K.glans ? { glans: K.glans * 0.6 } : undefined) : K.t;
    const zt = ver ? tonen(donker(K.zool.b, 0.35)) : K.zool;
    // lage schoen: de sok tot onder de broek
    if (kh < 40) {
      const sok = glad([[-9, 680, 1], [17, 680, 1], [17.5, y - kh + 4], [-9.5, y - kh + 6]], false, 1);
      vorm(ctx, sok, tonen(ver ? '#121214' : '#1d1d20'), { kern: 0.7, rand: ver ? 0 : 0.8, lijn: 0.7 });
    }
    // de bovenkant
    let pts;
    if (S.fam === 'kist' || kh > 40) {
      // schacht recht omhoog, voor iets naar voren, dan de wreef naar de neus
      pts = [[hx - 0.5, y - zh - hak, 1], [hx + 2, y - zh - hak - 10], [hx + 0.5, y - 28], [hx - 1, y - kh + 2], [hx - 3, y - kh, 1], [-6, y - kh, 1], [-7.5, y - kh + 4],
        [-8, y - 32], [-13, y - zh - nh - 9], [-26, y - zh - nh - 1], [tx + 5, y - zh - nh * 0.7], [tx, y - zh - nh * 0.35], [tx + 0.6, y - zh + 0.6, 1]];
    } else {
      pts = [[hx - 0.5, y - zh - hak, 1], [hx + 2, y - zh - hak - 8], [hx + 0.5, y - kh + 4], [hx - 3, y - kh, 1], [8, y - kh + 2.5], [-3, y - kh + 1],
        [-10, y - kh + 6], [-20, y - zh - nh - 2.5], [tx + 8, y - zh - nh * 0.85], [tx, y - zh - nh * 0.45], [tx + 0.6, y - zh + 0.6, 1]];
    }
    const boven = glad(pts, false, 1);
    vorm(ctx, boven, t, { kern: 0.72, rand: ver ? 0 : 1.2, lijn: 0.9, onder: 0.2, binnen: (g, tt) => {
      if (ver) return;
      const ga = K.glans >= 2 ? 0.95 : K.glans >= 1 ? 0.6 : K.glans > 0.3 ? 0.3 : 0.14;
      zachtVlak(g, ellips(tx + 12, y - zh - nh * 0.62, 8, 2.6, 0.15), mix(tt.l, '#ffffff', K.glans >= 1 ? 0.4 : 0.1), ga, K.glans >= 1 ? 1.4 : 3);
      if (K.glans >= 2 && fijn > 1) { zachtVlak(g, ellips(tx + 10, y - zh - nh * 0.7, 3, 1), '#ffffff', 0.9, 0.5); zachtLijn(g, lijnPad([[-10, y - kh + 8], [4, y - kh + 4], [hx, y - 12]]), '#ffffff', 0.35, 0.8, 0.6); }
      // hielstuk en naad van de neus
      zachtLijn(g, lijnPad([[hx - 9, y - zh - hak], [hx - 7, y - Math.min(kh, 30) + 6], [hx - 1, y - Math.min(kh, 30) + 2]]), tt.d, 0.45, 0.9, 0.5);
      if (S.fam !== 'net' || S.brogue) zachtLijn(g, lijnPad([[tx + 16, y - zh], [tx + 14, y - zh - nh * 0.6], [tx + 18, y - zh - nh - 1]]), tt.d, 0.45, 0.9, 0.5);
      if (S.veters) {
        // ogen langs de wreef met de veter erdoor
        const n = S.veters, y0 = y - Math.min(kh - 3, 58), y1 = y - zh - nh - (S.fam === 'net' ? 1 : 4);
        const x0 = S.fam === 'kist' || kh > 40 ? -7 : -5, x1 = S.fam === 'net' ? -14 : -18;
        for (let i = 0; i < n; i++) {
          const f = i / Math.max(1, n - 1), xx = x0 + (x1 - x0) * f * f, yy = y0 + (y1 - y0) * f;
          if (S.haken && i < 4) lijn(g, lijnPad([[xx + 0.6, yy + 1.4], [xx - 1.6, yy - 0.4]]), '#8a8680', 0.8, 0.9);
          else vlak(g, ellips(xx + 0.5, yy, S.fam === 'net' ? 0.55 : 0.85, 0.75), S.goud ? '#c9a54a' : mix(tt.d, '#000', 0.4), 0.95);
          lijn(g, lijnPad([[xx + 0.4, yy], [xx - 2.6, yy + 1.4]]), K.veter, S.fam === 'net' ? 0.55 : 0.85, 0.85);
        }
        if (S.fam !== 'net') zachtLijn(g, lijnPad([[-3, y - kh + 1], [-4, y - kh - 3], [-8, y - kh - 2.5]]), tt.l, 0.3, 1, 0.6);   // de tong steekt uit
      }
      if (S.fam === 'sneaker' && !S.kwiek) zachtLijn(g, lijnPad([[hx - 12, y - zh - 2], [-6, y - zh - 12], [-14, y - kh + 7]]), tt.d, 0.35, 0.9, 0.6);   // zijpaneel
      if (S.kwiek) { zachtLijn(g, lijnPad([[hx - 2, y - zh - 6], [0, y - zh - 10], [-20, y - zh - 4]]), mix(tt.l, '#ffffff', 0.3), 0.45, 1.6, 0.8); vlak(g, glad([[hx - 2, y - kh + 6], [hx + 1, y - kh + 6], [hx + 1.6, y - zh - 6], [hx - 1.4, y - zh - 6]], false, 1), '#cfd4d8', 0.6); }
      if (S.goud) { vlak(g, glad([[hx - 4, y - kh + 1], [hx + 0.4, y - kh + 1], [hx + 1, y - kh + 12], [hx - 3.4, y - kh + 12]], false, 1), '#c9a54a', 0.95); zachtVlak(g, ellips(hx - 2, y - kh + 4, 1, 1.4), '#fff2c8', 0.8, 0.5); }
      if (S.rits) { zachtLijn(g, lijnPad([[hx - 6, y - kh + 2], [hx - 7, y - zh - 8]]), '#000000', 0.6, 1.4, 0.4); if (fijn > 1.2) lijn(g, lijnPad([[hx - 6.5, y - kh + 2], [hx - 7.3, y - zh - 8]]), '#8a8680', 0.4, 0.7); vlak(g, glad([[hx - 8, y - kh + 2], [hx - 5, y - kh + 2], [hx - 5.4, y - kh + 8], [hx - 7.6, y - kh + 8]], false, 1), '#9a958c', 0.9); }
      if (S.elastiek) zachtVlak(g, glad([[2, y - kh], [12, y - kh], [8, y - zh - 16], [6, y - zh - 16]], false, 1), mix(tt.b, '#56575b', 0.5), 0.9, 0.6);
      if (S.elastiek || S.fam === 'kist') vlak(g, glad([[hx - 4, y - kh - 5], [hx - 0.6, y - kh - 5], [hx - 0.6, y - kh + 1], [hx - 4, y - kh + 1]], false, 1), tt.s, 0.9);   // lusje
      if (S.stalen) zachtVlak(g, ellips(tx + 8, y - zh - nh * 0.55, 8, nh * 0.55), tt.l, 0.3, 2);
      if (S.slang) { const r = Man.k.rng(11); for (let i = 0; i < 70; i++) { const xx = -8 + r() * (hx + 6), yy = y - zh - r() * (kh - zh - 4); zachtVlak(g, ellips(xx, yy, 1.6, 1.2), r() < 0.5 ? tt.l : tt.d, 0.35, 0.4); } }
      if (S.brogue && fijn > 1.1) { for (let i = 0; i < 10; i++) vlak(g, ellips(tx + 14 - i * 0.2 + i * 0.1, y - zh - 1.5 - i * (nh / 10), 0.45, 0.45), tt.d, 0.9); for (let i = 0; i < 9; i++) vlak(g, ellips(tx + 18 + i * 3.2, y - zh - nh - 1 + i * 0.4, 0.45, 0.45), tt.d, 0.9); }
      if (S.mocassin) zachtLijn(g, lijnPad([[tx + 6, y - zh - nh * 0.9], [-12, y - zh - nh - 2], [-6, y - kh + 2]]), tt.d, 0.6, 0.9, 0.4);
      if (S.bit) { lijn(g, lijnPad([[-14, y - zh - nh - 1.6], [-4, y - kh + 4]]), '#c9b98a', 1.3, 0.95); zachtVlak(g, ellips(-9, y - kh + 1.6, 1.4, 0.8), '#ffffff', 0.7, 0.5); }
      if (S.stof && fijn > 1.4) for (let x = tx + 6; x < hx; x += 2) lijn(g, lijnPad([[x, y - zh - 1], [x + 2, y - zh - 9]]), tt.d, 0.25, 0.3);
    } });
    // de zool, met hak en een holle wreef voor nette schoenen en laarzen
    let zp;
    if (hak > 0) {
      zp = glad([[tx + 0.4, y - zh, 1], [hx + 1, y - zh - hak, 1], [hx + 1.4, y - 0.2, 1], [hx - 13, y - 0.2, 1], [hx - 13.6, y - hak + 0.4], [-10, y - hak * 0.75], [-16, y - 0.6], [tx + 8, y - 0.2], [tx + 1, y - 2.2], [tx - 0.8, y - zh * 0.55]], false, 1);
    } else {
      zp = glad([[tx + 0.4, y - zh, 1], [hx + 1.2, y - zh, 1], [hx + 1.8, y - 2], [hx, y, 1], [tx + 8, y, 1], [tx + 1, y - 2.4], [tx - 1, y - zh * 0.55]], false, 1);
    }
    vorm(ctx, zp, zt, { kern: 0.85, rand: 0, lijn: 0.8, boven: 0.3, onder: 0.4, binnen: (g, tt) => {
      if (ver) return;
      if (S.fam === 'sneaker' || S.fam === 'grof') zachtLijn(g, lijnPad([[tx + 2, y - zh * 0.5], [hx, y - zh * 0.5]]), tt.d, 0.4, 0.8, 0.4);
      if (S.fam === 'grof') zachtLijn(g, lijnPad([[tx + 4, y - zh * 0.25], [-24, y - zh * 0.5], [-8, y - zh * 0.2], [6, y - zh * 0.55], [hx, y - zh * 0.3]]), tt.d, 0.45, 0.9, 0.5);
      if (S.kwiek) { zachtLijn(g, lijnPad([[tx + 3, y - zh * 0.4], [-20, y - zh * 0.7], [0, y - zh * 0.35], [hx, y - zh * 0.65]]), tt.d, 0.4, 0.8, 0.5); }
      if (S.lugs && fijn > 0.8) for (let x = tx + 4; x < hx; x += 4.2) lijn(g, lijnPad([[x, y - 3], [x, y + 0.5]]), '#000000', 1, 0.7);
      if (S.fam === 'net' && fijn > 1.2) { g.save(); g.setLineDash([0.9, 0.8]); lijn(g, lijnPad([[tx + 2, y - zh + 1.1], [hx - 1, y - zh - hak + 1.1]]), mix(tt.l, '#c8a874', 0.35), 0.35, 0.6, 'butt'); g.restore(); }
      if (S.rubberneus) zachtVlak(g, glad([[tx - 1, y - zh - 3], [tx + 12, y - zh - 3], [tx + 12, y - zh], [tx - 1, y - zh]], false, 1), tt.b, 0.9, 0.4);
    } });
    ctx.restore();
  }

  function schoenVoor(snit) {
    return function (ctx, m, stuk) {
      const S = uitvoering(snit, stuk), K = kleuren(S, stuk), fijn = m.fijn == null ? 3 : m.fijn;
      for (const s of [1, -1]) voorVoet(ctx, m, s, S, K, fijn);
    };
  }
  function schoenZij(snit) {
    return function (ctx, m, stuk, opt) {
      const S = uitvoering(snit, stuk), K = kleuren(S, stuk), fijn = m.fijn == null ? 3 : m.fijn;
      const wie = opt && opt.been;
      if (wie !== 'nabij') zijVoet(ctx, m, S, K, fijn, true);
      if (wie !== 'ver') zijVoet(ctx, m, S, K, fijn, false);
    };
  }

  // Van achteren: de hielkap, de zool en (bij een hak) de hak; de schacht van een laars loopt de broek in.
  function achterVoet(ctx, m, s, S, K) {
    const B = O.been(m, s, 'voor');
    const Z = O.kies(B.r, 'zool', s), y = 750, cx = Z[0] - 1 * s, w = S.w * 0.82, zh = S.zh + (S.hak || 0);
    ctx.save();
    if (!B.stil) { ctx.translate(B.A[0] - B.A0[0], B.A[1] - B.A0[1]); }
    const kh = Math.min(S.kraag, 60);
    const kap = glad([[cx - w * 0.7, y - kh, 1], [cx + w * 0.7, y - kh, 1], [cx + w * 0.95, y - kh * 0.5], [cx + w, y - zh, 1], [cx - w, y - zh, 1], [cx - w * 0.95, y - kh * 0.5]], false, 1);
    vorm(ctx, kap, K.t, { kern: s > 0 ? 0.62 : 0.8, rand: 1.2, lijn: 0.9, binnen: (g, t) => {
      zachtLijn(g, lijnPad([[cx, y - kh + 1], [cx, y - zh]]), t.d, 0.5, 0.9, 0.5);
      zachtVlak(g, ellips(cx - 3 * s, y - kh * 0.45, w * 0.4, kh * 0.25), t.l, K.glans >= 1 ? 0.45 : 0.15, 3);
      if (S.fam !== 'net') vlak(g, glad([[cx - 2.4, y - kh - 4], [cx + 2.4, y - kh - 4], [cx + 2.4, y - kh + 4], [cx - 2.4, y - kh + 4]], false, 1), t.s, 0.9);
    } });
    const zb = w + 1;
    const zp = S.hak ? glad([[cx - zb, y - zh, 1], [cx + zb, y - zh, 1], [cx + zb - 0.6, y, 1], [cx - zb + 0.6, y, 1]], false, 1)
      : glad([[cx - zb, y - S.zh, 1], [cx + zb, y - S.zh, 1], [cx + zb + 0.4, y - 1], [cx + zb - 1, y, 1], [cx - zb + 1, y, 1], [cx - zb - 0.4, y - 1]], false, 1);
    vorm(ctx, zp, K.zool, { kern: 0.8, rand: 0, lijn: 0.8, boven: 0.3, onder: 0.45 });
    ctx.restore();
  }
  function schoenBeen(snit) {
    return function (ctx, m, stuk, s) {
      const S = uitvoering(snit, stuk), K = kleuren(S, stuk), fijn = m.fijn == null ? 3 : m.fijn;
      if (m.kant === 'zij') return zijVoet(ctx, m, S, K, fijn, s < 0);
      if (m.kant === 'achter') return achterVoet(ctx, m, s, S, K);
      voorVoet(ctx, m, s, S, K, fijn);
    };
  }
  const niets = () => {};
  for (const snit of ['sneaker', 'sneaker-grof', 'kist', 'net']) meld(snit, { plek: 'schoenen', been: schoenBeen(snit), voor: niets, zij: niets, achter: niets });
  Man.onder = Man.onder || {};
  Object.assign(Man.onder, { schoenVoor, schoenZij, schoenBeen, SCHOEN: SOORT, SCHOENSNIT: ['sneaker', 'sneaker-grof', 'kist', 'net'] });
  void omtrek;
}(typeof globalThis !== 'undefined' ? globalThis : this));
