/* De man: wat op en voor het hoofd zit (PC8). Plek hoofd (petten, mutsen, hoeden, het skimasker) en plek gezicht (brillen,
 * zonnebrillen, mondkapje, nekwarmer). Van voren en in profiel (hij kijkt naar links), getekend na het hoofd van PC1.
 *
 * Maten van het hoofd (man-hoofd.js, man-haar.js; het hoofd is op elke leeftijd 100 hoog):
 *   van voren  kruin (0, 0), schedel Man.haarDeel.SCHEDEL (slaap ±33,4 op y 22 tot 30, breedste ±36,6 op y 46), ogen (±16,4; 50),
 *              oren y 43 tot 71 op x ±34 tot ±40, mond y 81, kin y 101
 *   opzij      voorhoofd x −33 (y 31), kruin (2, 0), achterhoofd x 45 (y 34 tot 50), oor x 5 tot 19 (y 43 tot 71), oog (−29, 50), neuspunt (−45, 66)
 * `def.hoed = { soort, band, top }` (PC5 zet hem als `m.hoed` vóór het hoofd; ook in de fase `eerst`): het haar van PC1 valt eronder
 * weg. soort pet | muts | hoed | kap (kap: geen haar), band = y van de onderrand bij de slaap, top = hoeveel haar bovenop blijft.
 *
 * Een pet heeft een klep met een onderkant in de schaduw en zet de ogen in de schaduw; een muts heeft een omslag in ribbels; een
 * gleufhoed een deuk in de bol, twee knijpplekken en een donker lint. Geen merken, geen logo's, geen religieuze hoofdbedekking.
 */
(function (wortel) {
  'use strict';
  const Man = wortel.OW.Man;
  const K = Man.k;
  const { mix, donker, licht, tonen, glad, ellips, lijnPad, zachtVlak, zachtLijn, omtrek, lijn, vlak, vorm } = K;
  const S = () => Man.sieraad || {};

  /* ================================================================ kleur ==== */
  const STOF = { zwart: '#1d1d20', antraciet: '#383b40', grijs: '#6f7277', lichtgrijs: '#a9abae', marine: '#1f283d', bordeaux: '#521c26',
    olijf: '#4d5130', kameel: '#94784f', bruin: '#4e3423', cognac: '#7f4b27', staal: '#7d848c' };
  function kleur(stuk, std, n) {
    const c = n === 2 ? stuk.c2 : stuk.c;
    if (c && c.c) return K.verzadig(mix(c.c, '#20232a', 0.12), 0.82);
    if (c && STOF[c.id]) return STOF[c.id];
    const delen = String(stuk.variant || '').split('-');
    const v = delen[n === 2 ? 1 : 0];
    if (STOF[v]) return STOF[v];
    for (const d of delen) if (STOF[d]) return STOF[d];
    return std;
  }
  const stofT = (m, stuk, std, o) => {
    let h = kleur(stuk, std);
    if (m && m.ver) h = donker(h, 0.3);
    return tonen(h, o);
  };
  const leer = (stuk) => /leer/.test(String(stuk.variant || '')) || stuk.mat === 'leer';

  /* ================================================================ register ==== */
  const DEFS = {};
  function meld(id, def) {
    def.id = def.std || id;
    const uit = { plek: def.plek, naam: id };
    for (const k of Object.keys(def)) {
      const v = def[k];
      uit[k] = typeof v === 'function' ? function (ctx, m, stuk, s) { return v(ctx, m, stuk || { id }, DEFS[stuk && stuk.id] || def, s); } : v;
    }
    if (!def.std) DEFS[id] = def;
    if (typeof Man.snit === 'function') Man.snit(id, uit);
    else (Man._snitWacht = Man._snitWacht || []).push([id, uit]);
    return uit;
  }
  // de kop als knippad (voor de schaduw van een klep op het gezicht)
  const kopVoor = (m) => (Man.kopPad ? Man.kopPad(m) : ellips(0, 50, 36, 51));
  const kopZij = (m) => (Man.profielPad ? Man.profielPad(m) : ellips(6, 50, 40, 51));
  function schaduwOpGezicht(ctx, m, kop, y0, y1, a, x0, x1) {
    if (m.los) return;                                                // los in de winkel: geen gezicht
    ctx.save(); ctx.clip(kop);
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, 'rgba(8,6,6,' + a + ')'); g.addColorStop(0.55, 'rgba(8,6,6,' + a * 0.45 + ')'); g.addColorStop(1, 'rgba(8,6,6,0)');
    ctx.fillStyle = g; ctx.fillRect(x0 == null ? -60 : x0, y0, (x1 == null ? 60 : x1) - (x0 == null ? -60 : x0), y1 - y0);
    if (x1 != null) {                                                   // in profiel: naar achteren zacht uitlopen, geen harde rand
      for (let i = 0; i < 8; i++) { ctx.globalAlpha = 1 - (i + 1) / 9; ctx.fillRect(x1 + i * 4, y0, 4, y1 - y0); }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  // Van opzij: de onderrand van een hoofddeksel werpt een schaduw op het hoofd achter het oor en in de nek (anders licht de kale
  // huid tussen oor en rand op). pts = de onderrand van voor naar achter.
  function randSchaduwZij(ctx, m, pts) {
    if (m.los) return;
    ctx.save(); ctx.clip(kopZij(m));
    const ond = pts.map((q) => [q[0], q[1] + 5]);
    zachtLijn(ctx, lijnPad(ond), '#0a0606', 0.5, 9, 4);
    zachtVlak(ctx, glad([[14, pts[0][1] + 2], [52, pts[pts.length - 1][1]], [52, 62], [22, 56]], false, 1), '#0a0606', 0.28, 6);
    ctx.restore();
  }
  const spiegelH = (half) => half.concat(half.slice(0, -1).reverse().map((q) => [-q[0], q[1], q[2]]));
  // textuur: ribbels (gebreid), gemêleerd (tweed), visgraat
  function ribbels(g, x0, x1, y0, y1, t, stap, a) {
    for (let x = x0; x <= x1; x += stap) { lijn(g, lijnPad([[x, y0], [x, y1]]), t.d, stap * 0.32, a); lijn(g, lijnPad([[x + stap * 0.45, y0], [x + stap * 0.45, y1]]), t.l, stap * 0.18, a * 0.6); }
  }
  function spikkels(g, bb, t, n, zaad, kl) {
    const r = K.rng(zaad || 3);
    for (let i = 0; i < n; i++) {
      const x = bb[0] + r() * (bb[2] - bb[0]), y = bb[1] + r() * (bb[3] - bb[1]);
      g.fillStyle = r() < 0.5 ? (kl || t.l) : t.d; g.globalAlpha = 0.35 + r() * 0.3; g.fillRect(x, y, 0.7, 0.5);
    }
    g.globalAlpha = 1;
  }

  /* ================================================================ pet ==== */
  // soort: laag (gebogen klep, laag over de ogen), plat (platte rechte klep, stijve voorkant), snap (hoog, platte klep, gouden rand)
  const PET = { pet: { klep: 'krom', hoog: 0 }, kadecap: { klep: 'plat', hoog: 2 }, snapback: { klep: 'plat', hoog: 3.5, goud: true } };
  function petVoor(ctx, m, stuk, def) {
    const p = PET[def.id], t = stofT(m, stuk, '#1d1d20'), h = p.hoog, f = m.fijn || 1, rug = m.kant === 'achter';
    const band = 26.5;
    const kroon = glad(spiegelH([[36.4, 30], [37, 22], [35.2, 12], [31, 2.5 - h * 0.4], [23.5, -3.8 - h * 0.7], [12.5, -7.2 - h], [0, -8.2 - h]]).concat([[-24, band + 0.6], [0, band], [24, band + 0.6]]), false, 1);
    // klep
    let klep, onder;
    if (p.klep === 'krom') {
      klep = glad([[-33.5, 29.6, 1], [-24, band + 0.4], [0, band - 0.2], [24, band + 0.4], [33.5, 29.6, 1], [32, 35.4], [22, 35.6], [0, 35.2], [-22, 35.6], [-32, 35.4]], false, 1);
      onder = glad([[-31.5, 31.4], [0, 30.8], [31.5, 31.4], [31, 35], [0, 34.8], [-31, 35]], false, 1);
    } else {
      klep = glad([[-38, band + 1.6, 1], [38, band + 1.6, 1], [38, band + 5.4, 1], [-38, band + 5.4, 1]], false, 1);
      onder = glad([[-37, band + 2.8, 1], [37, band + 2.8, 1], [37, band + 5.2, 1], [-37, band + 5.2, 1]], false, 1);
    }
    // de klep zet de ogen in de schaduw (van achteren: geen klep, wel de opening met de verstelband boven de nek)
    if (!rug) schaduwOpGezicht(ctx, m, kopVoor(m), band, p.klep === 'krom' ? 60 : 56, 0.62);
    const rugPad = glad([[-36.6, 22], [36.6, 22], [37, 36], [0, 37.6], [-37, 36]], false, 1);
    if (rug) vorm(ctx, rugPad, t, { kern: 0.72, rand: 1.2 });   // achter zakt de rand tot boven de nek
    vorm(ctx, kroon, t, { kern: 0.72, rand: 1.4, boven: 0.16, binnen: (g, tt) => {
      // naden: midden voor, de zijpanelen, de knoop bovenop, de luchtgaatjes
      zachtLijn(g, lijnPad([[0, -8 - h], [0.4, 10], [0, band]]), tt.d, 0.55, 0.8, 0.5);
      for (const s of [-1, 1]) {
        zachtLijn(g, lijnPad([[s * 3, -8 - h], [s * 20, 2], [s * 30, band + 2]]), tt.d, 0.4, 0.7, 0.5);
        if (f > 1.2) vlak(g, ellips(s * 17, 4 - h * 0.5, 1, 0.8), tt.d, 0.8);
      }
      if (p.klep === 'plat') zachtVlak(g, glad([[-20, band], [20, band], [16, -2 - h], [-16, -2 - h]], false, 1), tt.l, 0.12, 3);   // stijve voorkant
      zachtVlak(g, ellips(-14, 2 - h, 12, 8), tt.l, 0.22, 6);
    } });
    vorm(ctx, ellips(0, -8 - h, 2.2, 1.1), t, { kern: 0.6, rand: 0, lijn: 0.6 });
    if (rug) {
      // de opening met de verstelband boven de nek
      vlak(ctx, glad([[-9, 37.4], [-8, 30], [0, 26.6], [8, 30], [9, 37.4]], false, 1), '#000000', 0.6);
      lijn(ctx, lijnPad([[-10, 34.4], [10, 34.4]]), t.d, 1.6, 0.85);
      zachtLijn(ctx, lijnPad([[-10, 33.6], [10, 33.6]]), t.l, 0.3, 0.6, 0.4);
      return;
    }
    // klep: de bovenrand vangt licht, de onderkant ligt in de schaduw
    vorm(ctx, klep, t, { kern: 0.7, rand: 0.6, boven: 0.4 });
    vlak(ctx, onder, t.d, 0.85);
    zachtLijn(ctx, lijnPad(p.klep === 'krom' ? [[-31, band + 1.5], [0, band + 0.8], [31, band + 1.5]] : [[-37, band + 2], [37, band + 2]]), t.l, 0.45, 0.8, 0.4);
    if (f > 1.6 && p.klep === 'krom') for (const d of [1.6, 3]) lijn(ctx, lijnPad([[-30, band + 1.5 + d], [0, band + 1 + d], [30, band + 1.5 + d]]), t.d, 0.25, 0.4);
    if (p.goud) {
      const T = S().METAAL ? S().METAAL.goud : { b: '#c99a3c', l: '#f7df92', d: '#3e290a', g: '#fff' };
      lijn(ctx, lijnPad([[-38, band + 5.2], [38, band + 5.2]]), T.d, S().minW ? S().minW(m, 0.9, 1) : 0.9, 1);
      lijn(ctx, lijnPad([[-37.6, band + 4.9], [37.6, band + 4.9]]), T.b, S().minW ? S().minW(m, 0.5, 0.6) : 0.5, 1);
      if (S().glinster) S().glinster(ctx, m, -24, band + 4.8, 0.5, T);
    }
  }
  function petZij(ctx, m, stuk, def) {
    if (m.kant === 'zij' || m.kant == null) randSchaduwZij(ctx, m, [[-30, 29], [10, 33.2], [30, 37], [49, 39.5]]);
    const p = PET[def.id], t = stofT(m, stuk, '#1d1d20'), h = p.hoog;
    const kroon = glad([[-37.5, 27.5], [-36, 18], [-29, 6 - h * 0.4], [-16, -2 - h], [2, -5 - h], [27, 0.5 - h * 0.5], [41.5, 13], [48.6, 30], [49.2, 39.5, 1],
      [30, 37], [10, 33.2], [-20, 29.4]], false, 1);
    let klep, onder;
    if (p.klep === 'krom') {
      klep = glad([[-36.5, 25.4], [-50, 25.6], [-61.5, 28], [-65.5, 30.8, 1], [-62, 32.2], [-50, 30], [-36.5, 29.8]], false, 1);
      onder = glad([[-63.5, 31.4], [-50, 29.2], [-37, 29.4], [-37, 30.4], [-50, 30.4], [-62, 32.4]], false, 1);
    } else {
      klep = glad([[-37, 25, 1], [-67, 25.6, 1], [-67, 28.6, 1], [-37, 29, 1]], false, 1);
      onder = glad([[-66, 27.6, 1], [-37, 28, 1], [-37, 29, 1], [-66, 28.6, 1]], false, 1);
    }
    schaduwOpGezicht(ctx, m, kopZij(m), 27, 58, 0.55, -70, -6);
    vorm(ctx, kroon, t, { kern: 0.66, rand: 1.4, boven: 0.16, binnen: (g, tt) => {
      zachtLijn(g, lijnPad([[2, -5 - h], [12, 12], [16, 34]]), tt.d, 0.45, 0.8, 0.5);
      zachtLijn(g, lijnPad([[-6, -4 - h], [-22, 10], [-28, 28]]), tt.d, 0.35, 0.7, 0.5);
      vlak(g, ellips(-2, 6 - h * 0.6, 1, 0.8), tt.d, 0.8);
      // de verstelband achter boven de nek
      zachtVlak(g, glad([[40, 33], [49, 34], [49, 39], [38, 38]], false, 1), tt.d, 0.5, 0.8);
      zachtVlak(g, ellips(-16, 4 - h, 14, 7), tt.l, 0.2, 6);
    } });
    vorm(ctx, klep, t, { kern: 0.6, rand: 0, boven: 0.45 });
    vlak(ctx, onder, t.d, 0.85);
    if (p.goud) {
      const T = S().METAAL.goud;
      lijn(ctx, lijnPad(p.klep === 'krom' ? [[-36.5, 29.8], [-62, 32.2]] : [[-37, 28.8], [-67, 28.6]]), T.b, S().minW(m, 0.5, 0.7), 1);
      S().glinster(ctx, m, -56, 28.6, 0.5, T);
    }
  }

  /* ================================================================ muts ==== */
  // muts: gebreid, met een omslag in ribbels · zbeanie: dun, strak, zonder omslag, raakt de oren · kasjmiermuts: losser, zacht, mat
  const MUTS = { muts: { omslag: true, los: 1, rib: 1.5 }, zbeanie: { omslag: false, los: 0, rib: 1.1 }, kasjmiermuts: { omslag: true, los: 3, rib: 0, zacht: true } };
  function mutsVoor(ctx, m, stuk, def) {
    const p = MUTS[def.id], t = stofT(m, stuk, '#2a2c30'), f = m.fijn || 1, l = p.los;
    const rand = p.omslag ? 33 : 36;
    const romp = glad(spiegelH([[36.8, rand + 9], [37.6, 30], [36.4, 18], [32.6, 6 - l], [25.5, -2.5 - l * 1.4], [14, -7.2 - l * 1.8], [0, -8.4 - l * 2]]).concat([[-26, rand + 2.6], [0, rand], [26, rand + 2.6]]), false, 1);
    vorm(ctx, romp, t, { kern: 0.72, rand: 1.6, boven: 0.14, binnen: (g, tt) => {
      if (p.rib && f > 1.3) {
        g.save(); g.clip(romp);
        for (let x = -38; x <= 38; x += p.rib) {
          const b = Math.cos(x / 40) ;
          lijn(g, lijnPad([[x, rand + 10], [x * (0.96 + 0.04 * b), 12], [x * 0.72, -2 - l], [x * 0.3, -8 - l * 2]]), tt.d, p.rib * 0.28, 0.45);
        }
        g.restore();
      }
      if (l > 1) { zachtLijn(g, lijnPad([[-24, 4], [-8, -2], [10, 0]]), tt.d, 0.35, 2.4, 2.4); zachtLijn(g, lijnPad([[-6, -6], [12, -4], [24, 2]]), tt.d, 0.3, 2, 2.4); }
      zachtVlak(g, ellips(-15, 2 - l, 13, 9), tt.l, p.zacht ? 0.3 : 0.2, 7);
    } });
    if (p.omslag) {
      // de omslag: een dikkere band in ribbels, rond het hoofd
      const om = glad([[-37.6, 17.2], [-24, 15], [0, 14.2], [24, 15], [37.6, 17.2], [38, rand + 9.4], [26, rand + 3], [0, rand + 0.6], [-26, rand + 3], [-38, rand + 9.4]], false, 1);
      vorm(ctx, om, t, { kern: 0.72, rand: 1.2, boven: 0.3, binnen: (g, tt) => {
        if (!p.zacht && f > 0.9) {
          g.save(); g.clip(om);
          for (let x = -38; x <= 38; x += p.rib * 1.4) lijn(g, lijnPad([[x, 12], [x * 1.02, rand + 10]]), tt.d, p.rib * 0.5, 0.55);
          g.restore();
        }
        zachtLijn(g, lijnPad([[-36, 17.4], [0, 15], [36, 17.4]]), tt.l, 0.4, 1, 0.8);
        zachtLijn(g, lijnPad([[-37, rand + 8], [0, rand + 0.2], [37, rand + 8]]), tt.d, 0.5, 1.4, 1);
      } });
    } else {
      zachtLijn(ctx, lijnPad([[-36.8, rand + 9], [-26, rand + 2.6], [0, rand], [26, rand + 2.6], [36.8, rand + 9]]), t.d, 0.6, 1.2, 0.8);
    }
    // de rand drukt op het voorhoofd: een zachte schaduw eronder
    if (m.kant === 'achter' || m.los) return;
    ctx.save(); ctx.clip(kopVoor(m));
    zachtLijn(ctx, lijnPad([[-36, rand + 10.6], [0, rand + 2.2], [36, rand + 10.6]]), '#000000', 0.3, 2.4, 2);
    ctx.restore();
  }
  function mutsZij(ctx, m, stuk, def) {
    if (m.kant === 'zij' || m.kant == null) randSchaduwZij(ctx, m, [[-30, 34], [14, 41], [28, 46], [47, 54]]);
    const p = MUTS[def.id], t = stofT(m, stuk, '#2a2c30'), f = m.fijn || 1, l = p.los;
    const v = p.omslag ? 33 : 36;
    const romp = glad([[-36, v - 1], [-35.4, 18], [-28.5, 5.5 - l], [-16, -3 - l * 1.4], [2, -6.5 - l * 2], [24, -2.5 - l * 2], [40, 10 - l], [48, 28], [49.4, 46], [47, 54, 1],
      [28, 46], [14, 41], [-10, 34]], false, 1);
    vorm(ctx, romp, t, { kern: 0.66, rand: 1.6, boven: 0.14, binnen: (g, tt) => {
      if (p.rib && f > 1.3) { g.save(); g.clip(romp); for (let x = -40; x < 52; x += p.rib) lijn(g, lijnPad([[x, 60], [x * 0.94 + 2, 10], [x * 0.6 + 2, -8]]), tt.d, p.rib * 0.28, 0.4); g.restore(); }
      zachtVlak(g, ellips(-16, 2 - l, 15, 8), tt.l, p.zacht ? 0.3 : 0.2, 7);
    } });
    if (p.omslag) {
      const om = glad([[-36.6, 18], [-12, 22.6], [14, 28.4], [38, 34.8], [49.6, 37], [48.6, 54.6, 1], [28, 47], [14, 42], [-10, 35], [-36.6, v]], false, 1);
      vorm(ctx, om, t, { kern: 0.66, rand: 1.2, boven: 0.3, binnen: (g, tt) => {
        if (!p.zacht && f > 0.9) { g.save(); g.clip(om); for (let x = -40; x < 52; x += p.rib * 1.4) lijn(g, lijnPad([[x, 10], [x + 3, 60]]), tt.d, p.rib * 0.5, 0.55); g.restore(); }
        zachtLijn(g, lijnPad([[-36, 18.6], [14, 29], [49, 37.6]]), tt.l, 0.4, 1, 0.8);
      } });
    }
  }

  /* ================================================================ platte pet ==== */
  function flatcapVoor(ctx, m, stuk, def) {
    const l = leer(stuk), t = stofT(m, stuk, '#4e4a44', l ? { glans: 1 } : undefined), f = m.fijn || 1;
    const t2 = stuk.c2 || /tweed|visgraat/.test(stuk.variant || '') ? tonen(kleur(stuk, '#8a7a60', 2)) : null;
    // de bol ligt plat en valt naar voren over de klep: breed en laag
    const bol = glad([[-38.6, 27], [-39.4, 18], [-35.4, 6.4], [-24, -0.4], [0, -2.2], [24, -0.4], [35.4, 6.4], [39.4, 18], [38.6, 27], [26, 25.4], [0, 25.8], [-26, 25.4]], false, 1);
    const klep = glad([[-30, 25.6, 1], [0, 26.2], [30, 25.6, 1], [28.6, 30.4], [0, 31.4], [-28.6, 30.4]], false, 1);
    if (m.kant !== 'achter') {
      schaduwOpGezicht(ctx, m, kopVoor(m), 25, 52, 0.5);
      vorm(ctx, klep, t, { kern: 0.7, rand: 0.4, boven: 0.4 });
      vlak(ctx, glad([[-28, 28.6], [0, 29.4], [28, 28.6], [28, 30.4], [0, 31.4], [-28, 30.4]], false, 1), t.d, 0.8);
    }
    vorm(ctx, bol, t, { kern: 0.72, rand: 1.6, boven: 0.2, binnen: (g, tt) => {
      if (t2 && f > 1) spikkels(g, [-40, -3, 40, 27], t2, Math.round(260 * Math.min(1.6, f / 2)), 11, t2.l);
      if (/visgraat/.test(stuk.variant || '') && f > 1.6) for (let x = -36; x < 38; x += 3.2) for (let y = 0; y < 26; y += 3) lijn(g, lijnPad([[x, y], [x + 1.6, y + 1.4], [x + 3.2, y]]), tt.d, 0.3, 0.35);
      // de bol is voor aan de klep vastgenaaid: een naad en een plooi
      zachtLijn(g, lijnPad([[-34, 22], [0, 19.6], [34, 22]]), tt.d, 0.45, 1.6, 1.4);
      zachtLijn(g, lijnPad([[-30, 21], [0, 18.4], [30, 21]]), tt.l, 0.2, 1.2, 1.2);
      if (l) zachtLijn(g, lijnPad([[-24, 4], [-4, 0.4], [16, 1.4]]), mix(tt.l, '#ffffff', 0.35), 0.55, 1.6, 1.2);
      zachtVlak(g, ellips(-14, 8, 14, 6), tt.l, l ? 0.25 : 0.18, 6);
    } });
  }
  function flatcapZij(ctx, m, stuk, def) {
    if (m.kant === 'zij' || m.kant == null) randSchaduwZij(ctx, m, [[-30, 26], [10, 33.4], [30, 36.4], [48.6, 38]]);
    const l = leer(stuk), t = stofT(m, stuk, '#4e4a44', l ? { glans: 1 } : undefined), f = m.fijn || 1;
    const t2 = stuk.c2 || /tweed|visgraat/.test(stuk.variant || '') ? tonen(kleur(stuk, '#8a7a60', 2)) : null;
    // laag achter, plat bovenop, naar voren over de klep gezakt
    const bol = glad([[48.6, 38, 1], [47, 22], [40, 9], [24, 0.6], [0, -1.6], [-24, 3], [-40, 10.6], [-47.6, 17.6], [-46, 22.6], [-37.6, 24.2], [-20, 28.4], [10, 33.4], [30, 36.4]], false, 1);
    const klep = glad([[-37, 23.6], [-49.6, 23.6], [-52.4, 26.4, 1], [-50, 28], [-37, 28]], false, 1);
    schaduwOpGezicht(ctx, m, kopZij(m), 25, 52, 0.45, -70, -6);
    vorm(ctx, klep, t, { kern: 0.6, rand: 0, boven: 0.4 });
    vorm(ctx, bol, t, { kern: 0.66, rand: 1.6, boven: 0.2, binnen: (g, tt) => {
      if (t2 && f > 1) spikkels(g, [-48, -2, 49, 38], t2, Math.round(300 * Math.min(1.6, f / 2)), 12, t2.l);
      zachtLijn(g, lijnPad([[-44, 20], [-30, 16], [-10, 15], [16, 20]]), tt.d, 0.4, 1.6, 1.6);
      if (l) zachtLijn(g, lijnPad([[-30, 6], [-6, 0], [20, 1.4]]), mix(tt.l, '#ffffff', 0.35), 0.55, 1.6, 1.2);
      zachtVlak(g, ellips(-16, 6, 16, 5), tt.l, 0.2, 6);
    } });
  }

  /* ================================================================ vissershoedje ==== */
  function bucketVoor(ctx, m, stuk) {
    const t = stofT(m, stuk, '#2a2c30'), f = m.fijn || 1;
    const bol = glad([[-35.6, 22], [-35.8, 6], [-31, -3.4], [-18, -7.4], [0, -8.2], [18, -7.4], [31, -3.4], [35.8, 6], [35.6, 22]], false, 1);
    const rand = glad([[-36, 20, 1], [-24, 18.6], [0, 18.2], [24, 18.6], [36, 20, 1], [44.4, 33.6], [47.4, 37.4], [30, 38.4], [0, 36.4], [-30, 38.4], [-47.4, 37.4], [-44.4, 33.6]], false, 1);
    if (m.kant !== 'achter') schaduwOpGezicht(ctx, m, kopVoor(m), 28, 58, 0.5);
    vorm(ctx, bol, t, { kern: 0.72, rand: 1.4, boven: 0.16, binnen: (g, tt) => {
      zachtLijn(g, lijnPad([[-34.6, 4], [-18, -4.6], [0, -5.4], [18, -4.6], [34.6, 4]]), tt.d, 0.45, 0.8, 0.5);
      zachtVlak(g, ellips(-14, 2, 12, 8), tt.l, 0.2, 6);
      if (f > 1.6) for (const s of [-1, 1]) vlak(g, ellips(s * 26, 10, 1, 1), tt.d, 0.8);
    } });
    vorm(ctx, rand, t, { kern: 0.72, rand: 0.8, boven: 0.25, binnen: (g, tt) => {
      vlak(g, glad([[-46, 34], [-30, 34.6], [0, 32.4], [30, 34.6], [46, 34], [47.4, 37.4], [30, 38.4], [0, 36.4], [-30, 38.4], [-47.4, 37.4]], false, 1), tt.d, 0.6);
      if (f > 1.4) for (const d of [3.4, 6.6, 9.8]) lijn(g, lijnPad([[-36 - d * 0.6, 20 + d], [0, 18.2 + d * 0.9], [36 + d * 0.6, 20 + d]]), tt.d, 0.25, 0.5);
    } });
  }
  function bucketZij(ctx, m, stuk) {
    if (m.kant === 'zij' || m.kant == null) randSchaduwZij(ctx, m, [[-30, 22], [10, 22], [47, 24]]);
    const t = stofT(m, stuk, '#2a2c30');
    const bol = glad([[-36.6, 22], [-35.6, 4], [-26, -5.6], [4, -8.2], [32, -4.4], [44.6, 8], [47, 24]], false, 1);
    const rand = glad([[-37.6, 19.6], [10, 21.4], [47.4, 23], [57, 36.4], [59.4, 40.6, 1], [44, 37], [10, 34], [-40, 34], [-56, 37.6, 1], [-53, 33]], false, 1);
    schaduwOpGezicht(ctx, m, kopZij(m), 30, 58, 0.5, -70, -6);
    vorm(ctx, bol, t, { kern: 0.66, rand: 1.4, boven: 0.16, binnen: (g, tt) => zachtVlak(g, ellips(-12, 0, 16, 6), tt.l, 0.2, 6) });
    vorm(ctx, rand, t, { kern: 0.66, rand: 0.8, boven: 0.25, binnen: (g, tt) => zachtLijn(g, lijnPad([[-54, 36], [0, 33.6], [56, 38]]), tt.d, 0.5, 2, 1.6) });
  }

  /* ================================================================ hoeden met rand ==== */
  // gleufhoed (vilthoed, lupohoed): deuk in de bol, knijpplekken voor, breed, de rand voor iets omlaag
  // trilby: korter, smalle rand, achter opgeslagen · homburg: hoge ronde bol met één gleuf, de rand rondom opgerold
  const HOED = {
    vilthoed: { bol: 25, rand: 57, deuk: 1, knijp: true, lint: '#141416' },
    lupohoed: { bol: 25.6, rand: 56, deuk: 1, knijp: true, lint: '#101012', fijn: true },
    trilby: { bol: 18, rand: 46, deuk: 1, knijp: true, lint: '#151517', smal: true },
    homburg: { bol: 27.6, rand: 52, deuk: 0.7, knijp: false, rol: true, lint: '#0f0f11' },
  };
  function hoedVoor(ctx, m, stuk, def) {
    const p = HOED[def.id], t = stofT(m, stuk, '#2f3034', { glans: 0.15 }), f = m.fijn || 1;
    const B = 17;                                                       // de onderkant van het lint, op het voorhoofd
    const top = B - 8 - p.bol, R = p.rand;
    // de bol: smaller naar boven, bovenkant met een gleuf in het midden
    const d = p.deuk;
    const bol = glad([[-37.6, B + 1, 1], [-36.6, B - 10], [-33, top + 9], [-26, top + 1.6], [-12, top - 0.4], [-4, top + 3 * d], [0, top + 4 * d], [4, top + 3 * d], [12, top - 0.4], [26, top + 1.6], [33, top + 9], [36.6, B - 10], [37.6, B + 1, 1]], false, 1);
    // de rand van onderen: een smalle ellips, voor iets omlaag (snap) of rondom opgerold (homburg)
    const randPad = p.rol
      ? glad([[-R, B - 4, 1], [-R + 6, B + 0.6], [-30, B + 3.6], [0, B + 5], [30, B + 3.6], [R - 6, B + 0.6], [R, B - 4, 1], [R - 2, B + 1.4], [30, B + 7.4], [0, B + 8.6], [-30, B + 7.4], [-R + 2, B + 1.4]], false, 1)
      : glad([[-R, B + 1.6, 1], [-30, B + 0.6], [0, B + 0.4], [30, B + 0.6], [R, B + 1.6, 1], [R - 4, B + 4.6], [30, B + 7], [0, B + (p.smal ? 7.6 : 9.4)], [-30, B + 7], [-R + 4, B + 4.6]], false, 1);
    if (m.kant !== 'achter') schaduwOpGezicht(ctx, m, kopVoor(m), B, B + 34, 0.68);
    vorm(ctx, randPad, t, { kern: 0.72, rand: 0.6, boven: 0.3, binnen: (g, tt) => {
      vlak(g, glad([[-R + 2, B + 2.6], [0, B + 3.4], [R - 2, B + 2.6], [R - 4, B + 4.6], [30, B + 7], [0, B + 9.4], [-30, B + 7], [-R + 4, B + 4.6]], false, 1), tt.d, 0.7);
      if (p.rol) zachtLijn(g, lijnPad([[-R + 1, B - 2.6], [-30, B + 4.6], [0, B + 6], [30, B + 4.6], [R - 1, B - 2.6]]), tt.l, 0.45, 1.2, 0.8);
      if (p.fijn) zachtLijn(g, lijnPad([[-R + 2, B + 1.8], [0, B + 1.2], [R - 2, B + 1.8]]), mix(tt.l, '#ffffff', 0.3), 0.5, 0.8, 0.5);
    } });
    vorm(ctx, bol, t, { kern: 0.72, rand: 1.6, boven: 0.18, binnen: (g, tt) => {
      // deuk en knijpplekken: schaduw met een lichte rand erboven
      zachtLijn(g, lijnPad([[-10, top + 1.4], [0, top + 4 * d + 1], [10, top + 1.4]]), tt.d, 0.55, 1.6, 1.4);
      zachtLijn(g, lijnPad([[-10, top + 0.4], [0, top + 4 * d], [10, top + 0.4]]), tt.l, 0.25, 0.8, 0.8);
      if (p.knijp && m.kant !== 'achter') for (const s of [-1, 1]) {
        zachtVlak(g, ellips(s * 11, top + 9, 3.6, 7, s * 0.25), tt.d, 0.55, 2.6);
        zachtVlak(g, ellips(s * 15.5, top + 9, 1.6, 6, s * 0.25), tt.l, 0.25, 1.6);
      }
      if (p.rol) zachtLijn(g, lijnPad([[0, top + 3], [0, top + 12]]), tt.d, 0.5, 1.4, 1.2);
      zachtVlak(g, ellips(-20, top + 10, 9, 12), tt.l, 0.2, 7);
      // het lint
      const lint = glad([[-38, B - 7], [0, B - 7.4], [38, B - 7], [38, B + 1], [0, B + 0.8], [-38, B + 1]], false, 1);
      const lt = tonen(p.lint, { glans: 0.6 });
      vorm(g, lint, lt, { kern: 0.72, rand: 0, lijn: 0, boven: 0.35 });
      zachtLijn(g, lijnPad([[-38, B - 6.6], [38, B - 6.6]]), lt.l, 0.35, 0.6, 0.4);
      if (f > 1.6) { vorm(g, glad([[22, B - 7], [28, B - 7.2], [28.6, B + 0.6], [22.4, B + 0.8]], false, 1), lt, { kern: 0.6, rand: 0, lijn: 0.4 }); }   // de strik opzij
    } });
  }
  function hoedZij(ctx, m, stuk, def) {
    if (m.kant === 'zij' || m.kant == null) randSchaduwZij(ctx, m, [[-30, 19], [10, 19.5], [46, 20]]);
    const p = HOED[def.id], t = stofT(m, stuk, '#2f3034', { glans: 0.15 }), f = m.fijn || 1;
    const B = 18, top = B - 8 - p.bol, R = p.rand, d = p.deuk;
    const voor = -R - 8, achter = R + 2;
    const bol = glad([[-38, B + 1, 1], [-35.6, B - 12], [-30, top + 5], [-20, top], [-2, top + 2.6 * d], [10, top + 3.4 * d], [26, top + 1.4], [38, top + 6], [44.6, B - 10], [46, B + 2, 1]], false, 1);
    const randPad = p.rol
      ? glad([[voor + 6, B - 3, 1], [voor + 10, B + 1.6], [-30, B + 3], [10, B + 4.4], [achter - 10, B + 2.6], [achter - 2, B - 4.6, 1], [achter - 4, B + 4.6], [10, B + 8], [-30, B + 6.6], [voor + 8, B + 4.6]], false, 1)
      : glad([[voor, B + 6.4, 1], [voor + 12, B + 3.2], [-30, B + 1.4], [10, B + 1.6], [achter - 12, B + (p.smal ? -1 : 0.6)], [achter, B - (p.smal ? 6 : 3), 1],
        [achter - 6, B + (p.smal ? 2 : 3.6)], [10, B + 4.8], [-30, B + 4.6], [voor + 10, B + 7]], false, 1);
    schaduwOpGezicht(ctx, m, kopZij(m), B, B + 34, 0.6, -80, -4);
    vorm(ctx, randPad, t, { kern: 0.66, rand: 0.4, boven: 0.35, binnen: (g, tt) => zachtLijn(g, lijnPad([[voor + 4, B + 6.2], [-30, B + 4], [10, B + 4.4], [achter - 6, B + 2.6]]), tt.d, 0.6, 1.4, 1) });
    vorm(ctx, bol, t, { kern: 0.66, rand: 1.6, boven: 0.18, binnen: (g, tt) => {
      zachtLijn(g, lijnPad([[-18, top + 1.6], [0, top + 3 * d + 1.4], [24, top + 2.4]]), tt.d, 0.5, 1.6, 1.4);
      if (p.knijp) zachtVlak(g, ellips(-28, top + 10, 3, 7, -0.3), tt.d, 0.5, 2.4);
      zachtVlak(g, ellips(-16, top + 8, 10, 8), tt.l, 0.2, 7);
      const lt = tonen(p.lint, { glans: 0.6 });
      vorm(g, glad([[-40, B - 7], [48, B - 6], [48, B + 2], [-40, B + 1.4]], false, 1), lt, { kern: 0.66, rand: 0, lijn: 0, boven: 0.35 });
      if (f > 1.4) vorm(g, glad([[30, B - 6.6], [37, B - 7], [38, B + 1.4], [31, B + 1.6]], false, 1), lt, { kern: 0.6, rand: 0, lijn: 0.4 });
    } });
  }

  /* ================================================================ skimasker ==== */
  function maskerPad(m, zij) {
    const O = S().oudVan ? S().oudVan(m) : { nek: 24, kaak: 30, kin: 12 };
    const n = O.nek || 24, k = O.kaak || 30;
    if (zij) return glad([[-36.4, 30], [-33.6, 18], [-26.6, 7], [-14.6, -0.8], [2, -3.6], [28, 2.8], [41.6, 15.6], [47.8, 33], [48.4, 52], [44, 68], [36, 84], [34, 104], [36, 124, 1],
      [-18, 124, 1], [-19, 108], [-30, 104.4], [-37.6, 96], [-38.8, 84], [-39, 74], [-47.8, 67.4], [-47, 62], [-42, 54], [-38.6, 44]], false, 1);
    return glad(spiegelH([[0, -3.4], [14.6, -1.8], [24.6, 3.6], [31.6, 11], [35.6, 20.6], [36.4, 30], [38.4, 42], [41.6, 52], [41, 66], [37.6, 74], [k + 2.6, 84], [k - 2, 94],
      [n + 3, 104], [n + 4, 112], [n + 6, 124, 1]]).concat([[0, 124]]).slice(0, -1), false, 1);
  }
  function skimaskVoor(ctx, m, stuk) {
    const t = stofT(m, stuk, '#1b1b1e'), f = m.fijn || 1;
    const pad = maskerPad(m, false);
    if (m.kant === 'achter') {
      vorm(ctx, pad, t, { kern: 0.72, rand: 1.8, boven: 0.12, binnen: (g, tt) => { if (f > 1.2) ribbels(g, -48, 48, -6, 126, tt, 1.6, 0.35); zachtVlak(g, ellips(14, 14, 16, 12), tt.l, 0.2, 8); } });
      return;
    }
    const oog = glad([[-28.6, 50.6, 1], [-26, 43.4], [-12, 42], [0, 44.6], [12, 42], [26, 43.4], [28.6, 50.6, 1], [24, 57.4], [12, 58.4], [0, 55.4], [-12, 58.4], [-24, 57.4]], false, 1);
    const mond = ellips(0, 83, 9.4, 5.8);
    const metGat = new Path2D(); metGat.addPath(pad); metGat.addPath(oog); metGat.addPath(mond);
    ctx.save(); ctx.clip(metGat, 'evenodd');
    vorm(ctx, pad, t, { kern: 0.72, rand: 1.8, lijn: 0, boven: 0.12, binnen: (g, tt) => {
      if (f > 1.2) ribbels(g, -48, 48, -6, 126, tt, 1.6, 0.35);
      zachtVlak(g, ellips(-16, 12, 16, 12), tt.l, 0.22, 8);
      // de stof plooit bij de hals en spant over neus en jukbeenderen
      for (const y of [106, 112, 118]) zachtLijn(g, lijnPad([[-24, y + 2], [0, y - 1], [24, y + 2]]), tt.d, 0.4, 1.6, 1.4);
      zachtVlak(g, ellips(0, 66, 5, 8), tt.l, 0.22, 3);
      for (const s of [-1, 1]) zachtVlak(g, ellips(s * 24, 62, 8, 5), tt.l, s < 0 ? 0.18 : 0.06, 4);
    } });
    ctx.restore();
    // de randen van de openingen: dik gebreid, iets lichter, met schaduw naar binnen
    for (const o of [oog, mond]) { lijn(ctx, o, t.l, 1.6, 0.35); lijn(ctx, o, t.d, 0.7, 0.9); }
    ctx.save(); ctx.clip(oog); zachtLijn(ctx, oog, '#000000', 0.4, 3, 2); ctx.restore();
    const buiten = new Path2D(); buiten.rect(-100, -40, 200, 163.6);
    ctx.save(); ctx.clip(buiten); omtrek(ctx, pad, t.k, 1, 0.85); ctx.restore();
  }
  function skimaskZij(ctx, m, stuk) {
    const t = stofT(m, stuk, '#1b1b1e'), f = m.fijn || 1;
    const pad = maskerPad(m, true);
    const oog = glad([[-38.4, 44], [-30, 42.4], [-20, 44.6], [-19.4, 55], [-28, 57.6], [-36.6, 55]], false, 1);
    const mond = glad([[-39.6, 76.6], [-32, 75.6], [-28, 80], [-31, 87], [-38.6, 87.4]], false, 1);
    const metGat = new Path2D(); metGat.addPath(pad); metGat.addPath(oog); metGat.addPath(mond);
    ctx.save(); ctx.clip(metGat, 'evenodd');
    vorm(ctx, pad, t, { kern: 0.62, rand: 1.6, lijn: 0, boven: 0.12, binnen: (g, tt) => {
      if (f > 1.2) ribbels(g, -50, 50, -6, 126, tt, 1.6, 0.3);
      zachtVlak(g, ellips(-12, 10, 18, 10), tt.l, 0.2, 8);
      zachtVlak(g, ellips(12, 58, 7, 11), tt.d, 0.35, 3);                          // het oor onder de stof
      for (const y of [108, 116]) zachtLijn(g, lijnPad([[-18, y], [10, y + 3], [34, y]]), tt.d, 0.4, 1.6, 1.4);
    } });
    ctx.restore();
    for (const o of [oog, mond]) { lijn(ctx, o, t.l, 1.4, 0.3); lijn(ctx, o, t.d, 0.6, 0.9); }
    const buiten = new Path2D(); buiten.rect(-100, -40, 200, 163.6);
    ctx.save(); ctx.clip(buiten); omtrek(ctx, pad, t.k, 1, 0.85); ctx.restore();
  }

  /* ================================================================ brillen ==== */
  const BRIL = {
    leesbril: { vorm: 'recht', rand: 'metaal', glas: 'helder' },
    hoornbril: { vorm: 'recht', rand: 'hoorn', glas: 'helder', dik: 1.9 },
    zonnebril: { vorm: 'wayfarer', rand: 'kunststof', glas: 'donker', dik: 1.7 },
    sportbril: { vorm: 'schild', rand: 'kunststof', glas: 'spiegel' },
    piloot: { vorm: 'druppel', rand: 'metaal', glas: 'verloop' },
    clubbril: { vorm: 'rond', rand: 'metaal', glas: 'rook' },
    goudbril: { vorm: 'recht', rand: 'goud', glas: 'donker', dik: 2 },
    titaanbril: { vorm: 'recht', rand: 'randloos', glas: 'getint' },
  };
  function glasPad(vormNaam, s) {
    const x = (v) => v * s;
    if (vormNaam === 'rond') return ellips(x(15.6), 50.2, 6.6, 6.4);
    if (vormNaam === 'druppel') return glad([[x(8.6), 46.2], [x(16), 44.8], [x(24.8), 45.4], [x(26), 49.4], [x(23.4), 55.6], [x(17.6), 58.4], [x(11.6), 56.4], [x(8.8), 51.4]], false, 1);
    if (vormNaam === 'wayfarer') return glad([[x(8.8), 45.4, 1], [x(25.6), 44.2, 1], [x(24.4), 51.6], [x(21.2), 55.6], [x(12.6), 56.2], [x(9.8), 52]], false, 1);
    const p = new Path2D(); p.roundRect(Math.min(x(9.2), x(23.8)), 45.4, 14.6, 9.6, 2.6); p.bb = [Math.min(x(9.2), x(23.8)), 45.4, Math.max(x(9.2), x(23.8)), 55]; return p;
  }
  function glasVulling(ctx, m, p, soort, bb) {
    if (soort === 'helder') {
      vlak(ctx, p, '#c8d6e2', 0.08);
      ctx.save(); ctx.clip(p); zachtVlak(ctx, glad([[bb[0] - 2, bb[3]], [bb[0] + 5, bb[1] - 1], [bb[0] + 9, bb[1] - 1], [bb[0] + 2, bb[3]]], false, 1), '#ffffff', 0.22, 0.8); ctx.restore();
      return;
    }
    const kl = soort === 'getint' ? ['#2e2622', 0.66] : soort === 'rook' ? ['#1d1f24', 0.78] : ['#0c0d10', 0.94];
    ctx.save(); ctx.clip(p);
    const g = ctx.createLinearGradient(0, bb[1], 0, bb[3]);
    if (soort === 'verloop') { g.addColorStop(0, 'rgba(14,14,16,0.96)'); g.addColorStop(1, 'rgba(70,60,50,0.72)'); }
    else if (soort === 'spiegel') { g.addColorStop(0, 'rgba(20,24,30,0.96)'); g.addColorStop(0.5, 'rgba(58,70,86,0.95)'); g.addColorStop(1, 'rgba(14,16,20,0.96)'); }
    else { g.addColorStop(0, K.rgba(kl[0], kl[1])); g.addColorStop(1, K.rgba(licht(kl[0], 0.12), kl[1])); }
    ctx.fillStyle = g; ctx.fill(p);
    // weerspiegeling: een schuine streep licht en de lucht bovenaan
    zachtVlak(ctx, glad([[bb[0] + 1, bb[3] + 1], [bb[0] + 6, bb[1] - 1], [bb[0] + 9.4, bb[1] - 1], [bb[0] + 4.4, bb[3] + 1]], false, 1), '#ffffff', soort === 'getint' ? 0.18 : 0.26, 0.7);
    zachtVlak(ctx, ellips((bb[0] + bb[2]) / 2, bb[1] + 0.6, (bb[2] - bb[0]) * 0.5, 1.4), '#8fa6c0', 0.2, 1);
    ctx.restore();
  }
  function montuurKleur(stuk, p) {
    if (p.rand === 'goud') return 'goud';
    const v = String(stuk.variant || '');
    if (/goud/.test(v)) return 'goud';
    if (/zilver/.test(v)) return 'zilver';
    if (/staal/.test(v)) return 'staal';
    return null;
  }
  function brilVoor(ctx, m, stuk, def) {
    if (m.kant === 'achter') return;
    const p = BRIL[def.id], f = m.fijn || 1, met = montuurKleur(stuk, p);
    const T = met && S().METAAL ? S().METAAL[met] : null;
    const hoorn = p.rand === 'hoorn' || p.rand === 'kunststof';
    const kt = hoorn ? tonen(/schildpad|bruin/.test(stuk.variant || '') ? '#4a2a18' : kleur(stuk, '#151517'), { glans: 0.8 }) : null;
    const kl = T ? T.b : kt ? kt.b : '#202024';
    const w = (px) => (S().minW ? S().minW(m, px, 0.8) : px);
    // schaduw van het montuur op de huid
    if (!m.los && p.vorm !== 'schild') {
      ctx.save(); ctx.clip(kopVoor(m));
      for (const s of [-1, 1]) zachtLijn(ctx, K.verschoven(glasPad(p.vorm, s), 0.6, 1.4), '#000000', 0.25, 1.4, 1.2);
      ctx.restore();
    }
    if (p.vorm === 'schild') {
      // één gebogen glas van slaap tot slaap, met een uitsparing voor de neus
      const sch = glad([[-33.4, 47], [-27, 44], [0, 44.6], [27, 44], [33.4, 47], [30, 52.6], [20, 56.4], [6, 55.4], [3, 53], [0, 52.4], [-3, 53], [-6, 55.4], [-20, 56.4], [-30, 52.6]], false, 1);
      glasVulling(ctx, m, sch, 'spiegel', [-33, 44, 33, 56]);
      const tt = tonen(kleur(stuk, '#151517'));
      lijn(ctx, lijnPad([[-33.4, 46.8], [-27, 43.8], [0, 44.4], [27, 43.8], [33.4, 46.8]]), T ? T.b : tt.b, w(1.3), 1);
      omtrek(ctx, sch, '#000000', 0.8, 0.6);
      for (const s of [-1, 1]) if (S().glinster) S().glinster(ctx, m, s * 22 - 4, 46.6, 0.45, { g: '#ffffff' }, 0.6);
      return;
    }
    for (const s of [-1, 1]) {
      const g = glasPad(p.vorm, s);
      glasVulling(ctx, m, g, p.glas, g.bb || [s * 9, 45, s * 24, 56]);
      if (p.rand === 'randloos') { lijn(ctx, lijnPad([[s * 9.6, 45.6], [s * 23.4, 45.6]]), T ? T.b : '#9aa0a6', w(0.55), 0.95); omtrek(ctx, g, '#000000', 0.5, 0.2); continue; }
      if (T) {
        // metalen montuur: een donkere en een lichte lijn, één lichtpunt
        lijn(ctx, g, T.d, w(p.dik ? p.dik : 0.75), 1);
        lijn(ctx, g, T.b, w(p.dik ? p.dik * 0.55 : 0.4), 1);
        if (s < 0 && S().glinster) S().glinster(ctx, m, s * 21, 45.4, 0.4, T);
      } else {
        lijn(ctx, g, kt ? kt.d : '#0a0a0c', w((p.dik || 1) + 0.4), 1);
        lijn(ctx, g, kl, w(p.dik || 1), 1);
        if (/schildpad/.test(stuk.variant || '') && f > 1.6) { ctx.save(); ctx.lineWidth = p.dik || 1; ctx.strokeStyle = '#8a5a2a'; ctx.setLineDash([1.2, 2.2]); ctx.globalAlpha = 0.6; ctx.stroke(g); ctx.restore(); }
        lijn(ctx, K.verschoven(g, -0.3, -0.4), kt ? kt.l : '#555', w(0.3), 0.5);
      }
      // poot naar het oor (achter het haar langs, alleen over de slaap zichtbaar)
      lijn(ctx, lijnPad([[s * (p.vorm === 'rond' ? 22 : 24.4), 47.4], [s * 30, 47], [s * 35.4, 47.6]]), T ? T.b : kl, w(p.dik ? p.dik * 0.7 : 0.7), 0.95);
    }
    // brug
    const brug = p.vorm === 'druppel' ? [lijnPad([[-8.8, 46.6], [0, 45.4], [8.8, 46.6]]), lijnPad([[-9, 48.6], [0, 47.4], [9, 48.6]])] : [lijnPad([[-9.2, 48], [0, 46.6], [9.2, 48]])];
    for (const b of brug) { lijn(ctx, b, T ? T.d : '#0a0a0c', w(p.dik ? p.dik * 0.9 : 0.8), 1); lijn(ctx, b, kl, w(p.dik ? p.dik * 0.5 : 0.45), 1); }
  }
  function brilZij(ctx, m, stuk, def) {
    const p = BRIL[def.id], met = montuurKleur(stuk, p);
    const T = met && S().METAAL ? S().METAAL[met] : null;
    const kt = tonen(/schildpad|bruin/.test(stuk.variant || '') ? '#4a2a18' : kleur(stuk, '#151517'), { glans: 0.8 });
    const kl = T ? T.b : kt.b, w = (px) => (S().minW ? S().minW(m, px, 0.8) : px);
    // glas op de kant voor het oog; een sportbril buigt om tot de slaap
    const glas = p.vorm === 'schild' ? glad([[-38.6, 45.4], [-32, 44.4], [-22, 46.4], [-21, 51], [-30, 55.6], [-38, 54.4]], false, 1)
      : p.vorm === 'rond' ? ellips(-36, 50.2, 1.8, 6.4)
        : glad([[-38.4, 45], [-32.8, 44.6], [-32, 55.4], [-37.6, 55.8]], false, 1);
    glasVulling(ctx, m, glas, p.vorm === 'schild' ? 'spiegel' : p.glas, glas.bb || [-38, 45, -34, 56]);
    if (p.rand !== 'randloos') { lijn(ctx, glas, T ? T.d : kt.d, w(0.7), 1); }
    // de poot: van het glas langs de slaap naar het oor, achter het oor omlaag
    const poot = lijnPad([[-34.6, 47.2], [-14, 46.4], [4, 46.8], [10.6, 47.6], [14.4, 51.4]]);
    lijn(ctx, poot, T ? T.d : kt.d, w(p.dik ? p.dik : 1.1), 1);
    lijn(ctx, poot, kl, w(p.dik ? p.dik * 0.6 : 0.6), 1);
    if (T && S().glinster) S().glinster(ctx, m, -30, 46.6, 0.4, T);
  }

  /* ================================================================ mondkapje en nekwarmer ==== */
  function mondkapVoor(ctx, m, stuk) {
    if (m.kant === 'achter') return;
    const t = stofT(m, stuk, '#1b1b1e');
    const O = S().oudVan ? S().oudVan(m) : { kaak: 30 };
    const k = O.kaak || 30;
    const pad = glad([[-31, 60.6], [-16, 58.2], [0, 56.8], [16, 58.2], [31, 60.6], [k + 2.4, 72], [k + 0.6, 86], [k - 6, 96], [14, 103.4], [0, 106], [-14, 103.4], [-k + 6, 96], [-k - 0.6, 86], [-k - 2.4, 72]], false, 1);
    for (const s of [-1, 1]) {                                            // elastiek achter de oren
      lijn(ctx, lijnPad([[s * 31, 62], [s * 36, 55], [s * 38.6, 48]]), t.d, 0.9, 0.9);
      lijn(ctx, lijnPad([[s * (k + 0.6), 88], [s * 36.6, 78], [s * 37, 70]]), t.d, 0.9, 0.9);
    }
    vorm(ctx, pad, t, { kern: 0.72, rand: 1.4, boven: 0.16, binnen: (g, tt) => {
      for (const [y, a] of [[70, 0.5], [79, 0.55], [88, 0.45]]) { zachtLijn(g, lijnPad([[-30, y + 1.6], [0, y], [30, y + 1.6]]), tt.d, a, 1.4, 1.2); zachtLijn(g, lijnPad([[-30, y - 0.4], [0, y - 2], [30, y - 0.4]]), tt.l, a * 0.4, 1, 1); }
      zachtVlak(g, ellips(-2, 64, 7, 5), tt.l, 0.3, 3);                     // de neus duwt de stof op
      zachtVlak(g, ellips(-16, 74, 9, 10), tt.l, 0.15, 6);
    } });
  }
  function mondkapZij(ctx, m, stuk) {
    const t = stofT(m, stuk, '#1b1b1e');
    const pad = glad([[-47.4, 62], [-40, 58.4], [-24, 57], [2, 60], [6, 74], [4, 90], [-8, 101], [-28, 104.6], [-38.6, 96], [-42.6, 84], [-46.6, 72]], false, 1);
    lijn(ctx, lijnPad([[2, 62], [8, 52], [12, 46]]), t.d, 0.9, 0.9);
    lijn(ctx, lijnPad([[4, 86], [10, 76], [11, 69]]), t.d, 0.9, 0.9);
    vorm(ctx, pad, t, { kern: 0.62, rand: 1.2, boven: 0.16, binnen: (g, tt) => {
      for (const y of [70, 80, 90]) zachtLijn(g, lijnPad([[-44, y], [-20, y + 1], [4, y - 1]]), tt.d, 0.45, 1.4, 1.2);
      zachtVlak(g, ellips(-38, 64, 6, 5), tt.l, 0.3, 3);
    } });
  }
  function nekwarmerVoor(ctx, m, stuk) {
    if (m.kant === 'achter') return;
    const t = stofT(m, stuk, '#1b1b1e');
    const O = S().oudVan ? S().oudVan(m) : { nek: 24, kaak: 30 };
    const n = O.nek || 24, k = O.kaak || 30;
    const pad = glad([[-32.6, 62.6], [-16, 59.6], [0, 58.8], [16, 59.6], [32.6, 62.6], [k + 3.4, 80], [k + 1, 96], [n + 6, 112], [n + 10, 132, 1], [0, 136], [-n - 10, 132, 1], [-n - 6, 112], [-k - 1, 96], [-k - 3.4, 80]], false, 1);
    vorm(ctx, pad, t, { kern: 0.72, rand: 1.6, boven: 0.12, binnen: (g, tt) => {
      for (const [y, a] of [[100, 0.5], [108, 0.6], [116, 0.55], [124, 0.45]]) { zachtLijn(g, lijnPad([[-n - 6, y + 2], [0, y - 1], [n + 6, y + 2]]), tt.d, a, 1.8, 1.6); zachtLijn(g, lijnPad([[-n - 6, y - 0.4], [0, y - 3.2], [n + 6, y - 0.4]]), tt.l, a * 0.35, 1.2, 1.2); }
      zachtVlak(g, ellips(-2, 66, 7, 5), tt.l, 0.3, 3);
      zachtVlak(g, ellips(0, 103, 18, 4), tt.l, 0.2, 3);                    // over de kin
    } });
    zachtLijn(ctx, lijnPad([[-32, 62.8], [0, 59.2], [32, 62.8]]), t.l, 0.4, 1, 0.6);
  }
  function nekwarmerZij(ctx, m, stuk) {
    const t = stofT(m, stuk, '#1b1b1e');
    const pad = glad([[-47.4, 62.4], [-38, 58.6], [-22, 58.4], [4, 62], [10, 80], [26, 96], [34, 134, 1], [-24, 136, 1], [-22, 116], [-30, 106], [-39, 96], [-43, 84], [-46.8, 72]], false, 1);
    vorm(ctx, pad, t, { kern: 0.62, rand: 1.4, boven: 0.12, binnen: (g, tt) => {
      for (const y of [100, 110, 120]) zachtLijn(g, lijnPad([[-30, y], [0, y + 3], [30, y]]), tt.d, 0.5, 1.8, 1.6);
      zachtVlak(g, ellips(-38, 64, 6, 5), tt.l, 0.3, 3);
    } });
  }

  /* ================================================================ aanmelden ==== */
  // m.hoed zetten in de fase `eerst` (vóór het hoofd), voor het haar van PC1
  const hoedInfo = (info) => (ctx, m) => { m.hoed = info; };
  for (const id of Object.keys(PET)) meld(id, { plek: 'hoofd', voor: petVoor, zij: petZij, eerst: hoedInfo({ soort: 'pet', band: 26, top: 2 }), hoed: { soort: 'pet', band: 26, top: 2, anker: 28 }, kader: [-70, -30, 140, 90] });
  for (const id of Object.keys(MUTS)) meld(id, { plek: 'hoofd', voor: mutsVoor, zij: mutsZij, eerst: hoedInfo({ soort: 'muts', band: 34, top: 1.5 }), hoed: { soort: 'muts', band: 34, top: 1.5, anker: 36 }, kader: [-60, -30, 120, 90] });
  for (const id of ['flatcap', 'leerpet']) meld(id, { plek: 'hoofd', voor: flatcapVoor, zij: flatcapZij, eerst: hoedInfo({ soort: 'pet', band: 26, top: 1.5 }), hoed: { soort: 'pet', band: 26, top: 1.5, anker: 27 }, kader: [-60, -30, 120, 90] });
  meld('bucket', { plek: 'hoofd', voor: bucketVoor, zij: bucketZij, eerst: hoedInfo({ soort: 'hoed', band: 22, top: 2 }), hoed: { soort: 'hoed', band: 22, top: 2, anker: 21 }, kader: [-60, -30, 120, 90] });
  for (const id of Object.keys(HOED)) meld(id, { plek: 'hoofd', voor: hoedVoor, zij: hoedZij, eerst: hoedInfo({ soort: 'hoed', band: 18, top: 2.5 }), hoed: { soort: 'hoed', band: 18, top: 2.5, anker: 17 }, kader: [-70, -40, 140, 90] });
  meld('skimask', { plek: 'hoofd', voor: skimaskVoor, zij: skimaskZij, eerst: hoedInfo({ soort: 'kap', band: 120, top: 0 }), hoed: { soort: 'kap', band: 120, top: 0, anker: 60 }, kader: [-70, -10, 140, 140] });
  for (const id of Object.keys(BRIL)) meld(id, { plek: 'gezicht', voor: brilVoor, zij: brilZij, kader: [-42, 30, 84, 40] });
  meld('mondkap', { plek: 'gezicht', voor: mondkapVoor, zij: mondkapZij, kader: [-60, 40, 120, 80] });
  meld('nekwarmer', { plek: 'gezicht', voor: nekwarmerVoor, zij: nekwarmerZij, kader: [-60, 50, 120, 100] });
  // snitnamen uit de catalogus
  meld('beanie', { std: 'muts', plek: 'hoofd', voor: mutsVoor, zij: mutsZij, eerst: hoedInfo({ soort: 'muts', band: 34, top: 1.5 }), hoed: { soort: 'muts', band: 34, top: 1.5, anker: 36 } });
  meld('gleufhoed', { std: 'vilthoed', plek: 'hoofd', voor: hoedVoor, zij: hoedZij, eerst: hoedInfo({ soort: 'hoed', band: 18, top: 2.5 }), hoed: { soort: 'hoed', band: 18, top: 2.5, anker: 17 } });
  meld('bril', { std: 'leesbril', plek: 'gezicht', voor: brilVoor, zij: brilZij });

  Man.hoofddeksel = { DEFS, PET, MUTS, HOED, BRIL, kleur };
  void omtrek;
}(typeof globalThis !== 'undefined' ? globalThis : this));
