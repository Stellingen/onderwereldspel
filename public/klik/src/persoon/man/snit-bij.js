/* De man, tassen en handschoenen (PC7, 18 december).
 *
 * Tassen (plek tas): heuptas (heuptas, leerheup, slingtas: schuin over de borst of de rug), rugzak, sporttas (ook de weekendtas
 * van Dukaat) en aktetas (aktetas, codetas). Een tas in de hand hangt recht naar beneden aan de vuist, zwaar: de hengsels strak,
 * de hand sluit erom (de man tekent de hand na `arm`; wij zetten de handvorm op `houd`). Van voren in zijn rechterhand,
 * van opzij in de nabije hand.
 * Handschoenen (plek handen): handschoen (breihand, wegwerp, werkhand, lederhand, knokkelhand, rijhand, goudhand, meesterhand)
 * en wraps (bokswraps). Een handschoen is de hand van PC5 (`Man.handVorm`) in de tonen van zijn stof, iets ruimer, met boord,
 * naden en wat het stuk bijzonder maakt. Zo past hij in elke handvorm (los, vuist, grijp, houd) en elke houding.
 */
(function (wortel) {
  'use strict';
  const Man = wortel.OW.Man;
  const { mix, donker, tonen, glad, ellips, lijnPad, zachtVlak, zachtLijn, omtrek, lijn, vlak, vorm } = Man.k;
  // Gereedschap uit snit-onder.js; de bundel laadt op alfabet, dus pas opvragen bij het tekenen.
  const O = new Proxy({}, { get: (_, k) => (Man.onder || {})[k] });
  const meld = (naam, def) => { if (typeof Man.snit === 'function') Man.snit(naam, def); else (Man.wachtrij = Man.wachtrij || []).push([naam, def]); };
  const R = (s) => (s > 0 ? 'l' : 'r');

  /* ================================================================ hand ==== */
  // Het assenstelsel van de hand zoals Man.lijf hem tekent: oorsprong de pols, y langs de onderarm, x dwars (− = duimkant).
  function handAssen(m, s) {
    const a = m.a, k = R(s), W = a.pols[k], E = a.elleboog[k];
    const d = Math.hypot(W[0] - E[0], W[1] - E[1]) || 1, u = [(W[0] - E[0]) / d, (W[1] - E[1]) / d];
    const sx = m.kant === 'zij' ? 1 : s, px = [u[1] * sx, -u[0] * sx];
    const naar = (x, y) => [W[0] + px[0] * x + u[0] * y, W[1] + px[1] * x + u[1] * y];
    return { W, u, px, k, naar, vormNaam: (a.handVorm && a.handVorm[k]) || 'los' };
  }

  /* ================================================================ handschoenen ==== */
  const HANDSCHOEN = {
    breihand: { std: '#3a3d42', brei: true, boord: 12 },
    wegwerp: { std: '#1c1c1f', dun: true, glans: 0.6, boord: 3 },
    werkhand: { std: '#1c1c1f', werk: true, boord: 9 },
    lederhand: { std: '#1c1c1f', leer: true, glans: 1, boord: 5 },
    knokkelhand: { std: '#1c1c1f', knokkel: true, glans: 0.4, boord: 9 },
    rijhand: { std: '#94562b', leer: true, glans: 0.8, rij: true, boord: 4 },
    goudhand: { std: '#1c1c1f', leer: true, glans: 1, goud: true, boord: 6 },
    meesterhand: { std: '#121214', leer: true, glans: 1.2, naadloos: true, boord: 4 },
    bokswraps: { std: '#1c1c1f', wraps: true },
  };
  function handschoenArm(ctx, m, stuk, s) {
    const H = handAssen(m, s);
    if (H.vormNaam === 'zak') return;
    const U = HANDSCHOEN[stuk && stuk.id] || HANDSCHOEN.lederhand;
    let kl = O.stofKleur(stuk, U.std, { verzadig: 0.8, ver: m.ver });
    if (U.leer || U.dun) kl = mix(kl, '#141210', 0.12);
    const T = tonen(kl, U.glans ? { glans: U.glans } : undefined);
    const fijn = m.fijn == null ? 3 : m.fijn, zij = m.kant === 'zij';
    const vuist = H.vormNaam === 'vuist' || H.vormNaam === 'houd';
    const lang = vuist ? 22 : 25;
    ctx.save();
    ctx.transform(H.px[0], H.px[1], H.u[0], H.u[1], H.W[0], H.W[1]);
    if (U.wraps) { wraps(ctx, m, T, lang, fijn); ctx.restore(); return; }
    // de handschoen: de hand van PC5 in stof, iets ruimer (dikte van de stof)
    ctx.save(); ctx.translate(0, 2); ctx.scale(U.dun ? 1.03 : 1.08, U.dun ? 1.02 : 1.05); ctx.translate(0, -2);
    Man.handVorm(ctx, m, T, H.vormNaam, zij);
    ctx.restore();
    // boord om de pols: over de mouw heen tot een stuk de onderarm op
    const bh = U.boord || 5;
    const boord = glad([[-10.8, -bh - 4, 1], [10.6, -bh - 4, 1], [11.4, 3], [-11.6, 3]], false, 1);
    vorm(ctx, boord, U.brei ? tonen(donker(kl, 0.08)) : T, { kern: 0.7, rand: 0, lijn: 0.8, boven: 0.25, binnen: (g, t) => {
      if (U.brei && fijn > 1) for (let x = -10; x <= 10; x += 2.2) lijn(g, lijnPad([[x, -bh - 3], [x, 2]]), t.d, 0.55, 0.45);
      if (U.werk) { vlak(g, glad([[-11.4, -3], [11.4, -3], [11.4, 1.6], [-11.4, 1.6]], false, 1), mix(t.b, '#55585c', 0.4), 0.9); }   // klittenband
      if (U.dun) zachtLijn(g, lijnPad([[-11, -bh - 2.6], [11, -bh - 2.6]]), t.l, 0.5, 1.4, 0.8);                                   // opgerolde rand
    } });
    if (H.vormNaam === 'grijp') { ctx.restore(); return; }
    // details op de rug van de hand (alleen als ze lezen)
    if (fijn > 0.9) {
      if (U.brei) {
        const r = Man.k.rng(7);
        for (let i = 0; i < 40 && fijn > 1.4; i++) { const x = -9 + r() * 19, y = 4 + r() * (lang - 2); zachtVlak(ctx, ellips(x, y, 1.1, 0.8), r() < 0.5 ? T.l : T.d, 0.35, 0.3); }
      }
      if (U.leer && !U.naadloos) for (const x of [-5, 0, 5]) zachtLijn(ctx, lijnPad([[x * 0.7, 4], [x, lang - 3]]), T.d, 0.45, 0.6, 0.3);   // drie naden over de rug
      if (U.naadloos) zachtLijn(ctx, lijnPad([[-9, 6], [0, 2], [9, 7]]), mix(T.l, '#ffffff', 0.4), 0.5, 0.6, 0.3);                      // een fijne glanslijn
      if (U.dun) zachtVlak(ctx, ellips(-3, 12, 5, 7), '#ffffff', 0.12, 3);
      if (U.werk) {
        // versterkte knokkels: een stuk ander leer met stiksel
        const p = glad([[-10, lang - 6], [10, lang - 6], [11, lang + 1], [-11, lang + 1]], false, 1);
        vorm(ctx, p, tonen(mix(kl, '#4a4a4e', 0.3)), { kern: 0.7, rand: 0, lijn: 0.6, boven: 0.25 });
        if (fijn > 1.4) { ctx.save(); ctx.setLineDash([1, 0.9]); lijn(ctx, glad([[-9, lang - 5], [9, lang - 5], [10, lang], [-10, lang]], false, 1), '#8a8680', 0.3, 0.6, 'butt'); ctx.restore(); }
      }
      if (U.knokkel) {
        // harde knokkelstukken: vier blokken met licht op de bolling
        for (const x of [7.5, 2.6, -2.4, -7.2]) {
          const p = glad([[x - 2.6, lang - 4.5], [x + 2.6, lang - 4.5], [x + 3, lang + 2.6], [x - 3, lang + 2.6]], false, 1);
          vorm(ctx, p, tonen(donker(kl, 0.25), { glans: 1 }), { kern: 0.7, rand: 0, lijn: 0.6, boven: 0.45 });
        }
      }
      if (U.goud) for (const x of [7.5, 2.6, -2.4, -7.2]) {
        vlak(ctx, ellips(x, lang - 0.5, 1.8, 1.4), '#8a6a24'); vlak(ctx, ellips(x - 0.3, lang - 0.9, 1.3, 1), '#c9a54a'); vlak(ctx, ellips(x - 0.7, lang - 1.4, 0.5, 0.4), '#fff2c8', 0.9);
      }
      if (U.rij) {
        // open rug met een ovaal gat, gaatjes op de vingers
        const T0 = Man.handTonen ? Man.handTonen(m) : m.huid;
        vorm(ctx, ellips(0.5, 11, 5.4, 6.4), T0, { kern: 0.7, rand: 0, lijn: 0.7 });
        if (fijn > 1.3) for (const x of [7.5, 2.6, -2.4, -7.2]) for (const dy of [3, 6]) vlak(ctx, ellips(x, lang + dy, 0.45, 0.45), T.d, 0.9);
        lijn(ctx, glad([[-6, 3], [6, 3], [6.6, 19], [-5.6, 19]], false, 1), T.d, 0.5, 0.5);
      }
    }
    ctx.restore();
  }
  // Bokswraps: banden om pols en middenhand, de vingers vrij, de banden kruisen over de rug van de hand.
  function wraps(ctx, m, T, lang, fijn) {
    const banden = [[-6, 3], [2, 7], [10, 14], [16, 20]];
    const kl = T.b;
    for (const [y0, y1] of banden.concat([[lang - 6, lang + 1]])) {
      const p = glad([[-11.2, y0, 1], [11.2, y0 - 0.8, 1], [12.4, y1, 1], [-12.2, y1 + 0.8, 1]], false, 1);
      vorm(ctx, p, T, { kern: 0.7, rand: 0, lijn: 0.7, boven: 0.25 });
    }
    // kruisende band over de rug
    for (const [x0, x1] of [[-11, 11], [11, -11]]) {
      const p = glad([[x0, 2], [x0 + Math.sign(x1 - x0) * 5, 2], [x1, lang], [x1 - Math.sign(x1 - x0) * 5, lang]], false, 1);
      vorm(ctx, p, tonen(mix(kl, '#ffffff', 0.04)), { kern: 0.7, rand: 0, lijn: 0.6 });
    }
    if (fijn > 1.3) zachtLijn(ctx, lijnPad([[-11, 10], [11, 9]]), T.d, 0.4, 0.6, 0.4);
  }

  /* ================================================================ tas in de hand ==== */
  const TAS = {
    heuptas: { soort: 'borst', std: '#1c1c1f', b: 22, h: 14 },
    leerheup: { soort: 'borst', std: '#1c1c1f', b: 22, h: 14, leer: true },
    slingtas: { soort: 'sling', std: '#1c1c1f', b: 30, h: 58 },
    rugzak: { soort: 'rug', std: '#1c1c1f' },
    sporttas: { soort: 'hand', vorm: 'duffel', std: '#1c1c1f', l: 104, h: 46 },
    weekendtas: { soort: 'hand', vorm: 'duffel', std: '#1c1c1f', l: 110, h: 50, leer: true, briefjes: true },
    aktetas: { soort: 'hand', vorm: 'akte', std: '#1c1c1f', l: 84, h: 60, d: 14, leer: true },
    codetas: { soort: 'hand', vorm: 'akte', std: '#1c1c1f', l: 86, h: 62, d: 16, leer: true, slot: true },
  };
  const uitvoering = (stuk) => Object.assign({ id: (stuk && stuk.id) || 'sporttas' }, TAS[stuk && stuk.id] || (stuk && stuk.snit && TAS[{ heuptas: 'heuptas', rugzak: 'rugzak', sporttas: 'sporttas', aktetas: 'aktetas' }[stuk.snit]]) || TAS.sporttas);
  function tasTonen(U, stuk, m) {
    let kl = O.stofKleur(stuk, U.std, { verzadig: 0.8, ver: m.ver });
    if (U.leer) kl = mix(kl, '#141210', 0.1);
    return tonen(kl, U.leer ? { glans: 1 } : undefined);
  }
  // Welke hand de tas draagt: van voren zijn rechter (links op het scherm), van achteren rechts op het scherm, van opzij de nabije.
  function tasHand(m) { return m.kant === 'zij' ? 1 : m.kant === 'achter' ? 1 : -1; }

  function tasInHand(ctx, m, stuk, s) {
    const U = uitvoering(stuk);
    if (U.soort !== 'hand' || s !== tasHand(m)) return;
    const H = handAssen(m, s);
    if (H.vormNaam === 'zak') return;
    if (m.a.handVorm && H.vormNaam === 'los') m.a.handVorm[H.k] = 'houd';   // de hand sluit om het hengsel (de man tekent hem hierna)
    const F = H.naar(0, 29), t = tasTonen(U, stuk, m), fijn = m.fijn == null ? 3 : m.fijn;
    const zij = m.kant === 'zij';
    // de tas hangt loodrecht onder de vuist; van opzij zie je de lange kant, van voren en achteren de kopse kant
    const top = F[1] + (U.vorm === 'akte' ? 12 : 16);
    if (U.vorm === 'akte') {
      const L = zij ? U.l : U.d + 4, h = U.h, x0 = F[0] - L / 2;
      // hengsel: een stijve beugel, de vingers erom
      const hg = zij ? lijnPad([[F[0] - 10, top], [F[0] - 9, F[1] - 2], [F[0] + 9, F[1] - 2], [F[0] + 10, top]]) : lijnPad([[F[0] - 2, top], [F[0] - 2, F[1] - 2], [F[0] + 2, F[1] - 2], [F[0] + 2, top]]);
      lijn(ctx, hg, t.d, 3.6, 1); lijn(ctx, hg, t.b, 2, 1);
      const p = glad([[x0 + 2, top, 1], [x0 + L - 2, top, 1], [x0 + L, top + 3], [x0 + L, top + h - 2, 1], [x0, top + h - 2, 1], [x0, top + 3]], false, 1);
      zachtVlak(ctx, ellips(F[0] + 4, top + h + 2, L * 0.6, 4), '#000000', 0.25, 4);
      vorm(ctx, p, t, { kern: zij ? 0.72 : 0.6, rand: 1.6, lijn: 1, boven: 0.2, onder: 0.3, binnen: (g, tt) => {
        if (zij) {
          // klep over de bovenkant, twee sloten, naad langs de rand
          zachtLijn(g, lijnPad([[x0 + 2, top + h * 0.38], [x0 + L - 2, top + h * 0.38]]), tt.d, 0.6, 1.2, 0.6);
          zachtLijn(g, lijnPad([[x0 + 3, top + h * 0.38 + 1.4], [x0 + L - 3, top + h * 0.38 + 1.4]]), tt.l, 0.25, 0.8, 0.5);
          for (const fx of [0.22, 0.78]) {
            const sx = x0 + L * fx, sy = top + h * 0.38;
            vorm(g, glad([[sx - 4, sy - 2.6, 1], [sx + 4, sy - 2.6, 1], [sx + 4, sy + 3, 1], [sx - 4, sy + 3, 1]], false, 1), O.metaalTonen(U.slot ? '#c0c4c8' : '#b9a46a'), { kern: 0.7, rand: 0, lijn: 0.6, boven: 0.4 });
            if (U.slot && fijn > 1.2) for (let i = -1; i <= 1; i++) vlak(g, glad([[sx + i * 2.4 - 0.9, sy - 1.6], [sx + i * 2.4 + 0.9, sy - 1.6], [sx + i * 2.4 + 0.9, sy + 2], [sx + i * 2.4 - 0.9, sy + 2]], false, 1), '#55585c', 0.9);
          }
          if (fijn > 1.2) { g.save(); g.setLineDash([1.1, 1]); lijn(g, glad([[x0 + 2.4, top + 2.4, 1], [x0 + L - 2.4, top + 2.4, 1], [x0 + L - 2.4, top + h - 4.4, 1], [x0 + 2.4, top + h - 4.4, 1]], false, 1), tt.l, 0.35, 0.4, 'butt'); g.restore(); }
          zachtVlak(g, ellips(x0 + L * 0.3, top + h * 0.62, L * 0.18, h * 0.16), mix(tt.l, '#ffffff', 0.2), 0.35, 4);
        } else {
          // de smalle kant: een vouwbalg in het midden
          zachtLijn(g, lijnPad([[F[0], top + 4], [F[0], top + h - 4]]), tt.d, 0.6, 1.4, 1);
        }
        if (U.slot) for (const [cx, cy] of [[x0, top], [x0 + L, top], [x0, top + h - 2], [x0 + L, top + h - 2]]) vlak(g, ellips(cx, cy, 3.6, 3.6), '#a7aaae', 0.95);
      } });
      return;
    }
    // sporttas: een liggende cilinder met twee hengsels die samenkomen in de vuist
    const L = zij ? U.l : U.h * 0.95, h = U.h, x0 = F[0] - L / 2;
    const e0 = zij ? [x0 + 16, top + 2] : [F[0] - 10, top + 2], e1 = zij ? [x0 + L - 16, top + 2] : [F[0] + 10, top + 2];
    const hengsel = (q) => { const p = lijnPad([q, [(q[0] + F[0]) / 2, (q[1] + F[1]) / 2 - 2], [F[0], F[1] - 1]]); lijn(ctx, p, t.d, 3.4, 1); lijn(ctx, p, t.b, 1.9, 1); };
    zachtVlak(ctx, ellips(F[0] + 4, top + h + 2, L * 0.6, 4), '#000000', 0.25, 4);
    const p = zij
      ? glad([[x0 + 6, top + 2], [x0 + L - 6, top + 2], [x0 + L + 1, top + h * 0.45], [x0 + L - 4, top + h], [x0 + 4, top + h], [x0 - 1, top + h * 0.45]], false, 1)
      : glad([[x0 + 4, top + 3], [x0 + L - 4, top + 3], [x0 + L + 1, top + h * 0.5], [x0 + L - 5, top + h], [x0 + 5, top + h], [x0 - 1, top + h * 0.5]], false, 1);
    hengsel(e0); hengsel(e1);
    vorm(ctx, p, t, { kern: 0.66, rand: 1.6, lijn: 1, boven: 0.2, onder: 0.4, binnen: (g, tt) => {
      // het gewicht: de bodem zakt, plooien van de hengsels naar beneden
      zachtLijn(g, lijnPad([[x0 + 6, top + h - 4], [F[0], top + h - 1], [x0 + L - 6, top + h - 4]]), tt.d, 0.5, 2.4, 2);
      if (zij) {
        // rits over de lengte, eindstukken, een zijvak
        const open = U.briefjes;
        if (open) {
          const g0 = glad([[x0 + 22, top + 3], [x0 + 62, top + 3], [x0 + 58, top + 9], [x0 + 26, top + 9]], false, 1);
          vlak(g, g0, '#0b0a09', 0.9);
          for (const [bx, br] of [[30, -0.2], [40, 0.15], [50, -0.1]]) vorm(g, glad([[x0 + bx - 5, top - 3], [x0 + bx + 5, top - 4], [x0 + bx + 5.5, top + 7], [x0 + bx - 4.5, top + 7.6]], false, 1), tonen(br > 0 ? '#7fae94' : '#9cc7b0'), { kern: 0.7, rand: 0, lijn: 0.5 });
        }
        zachtLijn(g, lijnPad([[x0 + (open ? 62 : 10), top + 5], [x0 + L - 10, top + 5]]), tt.d, 0.7, 1.4, 0.4);
        if (fijn > 1.2) lijn(g, lijnPad([[x0 + (open ? 62 : 10), top + 5], [x0 + L - 10, top + 5]]), '#8a8680', 0.4, 0.6);
        vlak(g, ellips(x0 + (open ? 64 : L - 12), top + 7, 1.4, 2.6), '#a7aaae', 0.95);
        for (const xx of [x0 + 8, x0 + L - 8]) zachtLijn(g, lijnPad([[xx, top + 6], [xx, top + h - 4]]), tt.d, 0.45, 1.2, 0.8);
        if (!U.leer) { const zp = glad([[x0 + 30, top + h * 0.4], [x0 + L - 30, top + h * 0.4], [x0 + L - 30, top + h * 0.85], [x0 + 30, top + h * 0.85]], false, 1); zachtLijn(g, zp, tt.d, 0.4, 1, 0.5); }
        if (stuk && stuk.c2) zachtLijn(g, lijnPad([[x0 + 12, top + h * 0.3], [x0 + L - 12, top + h * 0.3]]), O.stofKleur({ c: stuk.c2 }, '#ecebe6'), 0.85, 2.4, 0.4);
        zachtVlak(g, ellips(x0 + L * 0.35, top + h * 0.35, L * 0.2, h * 0.14), mix(tt.l, '#ffffff', U.leer ? 0.25 : 0.05), U.leer ? 0.45 : 0.25, 5);
      } else {
        // de kopse kant: een rond eindstuk met een bies
        omtrek(g, glad([[x0 + 5, top + 5], [x0 + L - 5, top + 5], [x0 + L - 2, top + h * 0.5], [x0 + L - 6, top + h - 3], [x0 + 6, top + h - 3], [x0 + 2, top + h * 0.5]], false, 1), tt.d, 0.8, 0.6);
        zachtVlak(g, ellips(F[0] - 5, top + h * 0.4, L * 0.18, h * 0.2), tt.l, 0.3, 4);
        if (U.briefjes) vorm(g, glad([[F[0] - 4, top - 2], [F[0] + 4, top - 3], [F[0] + 4.4, top + 5], [F[0] - 3.6, top + 5.6]], false, 1), tonen('#9cc7b0'), { kern: 0.7, rand: 0, lijn: 0.5 });
      }
    } });
  }

  /* ================================================================ tas op het lijf ==== */
  function band(ctx, pts, t, w, fijn) {
    const p = lijnPad(pts);
    zachtLijn(ctx, p, '#000000', 0.35, w + 1.6, 1.6);
    lijn(ctx, p, t.k, w + 0.8, 1); lijn(ctx, p, t.b, w, 1);
    zachtLijn(ctx, p, t.l, 0.25, w * 0.35, 0.6);
    if (fijn > 1.4 && w > 3) { ctx.save(); ctx.setLineDash([1.1, 1]); lijn(ctx, p, mix(t.l, '#999', 0.3), 0.35, 0.45, 'butt'); ctx.restore(); }
  }
  function gespje(ctx, x, y, hoek, t) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(hoek);
    vorm(ctx, glad([[-4, -3.6, 1], [4, -3.6, 1], [4, 3.6, 1], [-4, 3.6, 1]], false, 1), tonen(mix(t.b, '#0b0b0c', 0.4)), { kern: 0.7, rand: 0, lijn: 0.6, boven: 0.4 });
    lijn(ctx, lijnPad([[-1, -3], [-1, 3]]), t.d, 0.6, 0.8);
    ctx.restore();
  }
  // Schoudertas schuin over de borst (heuptas, leerheup) of slingtas schuin op de rug, van voren.
  function tasVoor(ctx, m, stuk) {
    const U = uitvoering(stuk);
    if (U.soort === 'hand') return;
    const a = m.a, b = a.b, t = tasTonen(U, stuk, m), fijn = m.fijn == null ? 3 : m.fijn;
    const n = Man.hoofdOud ? Man.hoofdOud(m).nek : b.nek;
    const achter = m.kant === 'achter';
    if (U.soort === 'rug') {
      if (achter) return rugzakAchter(ctx, m, U, t, fijn);
      for (const s of [-1, 1]) {
        const x = (v) => v * s;
        // band over de schouder, langs de borst naar onder de oksel; verstelgesp en het loshangende eind
        const pts = [[x(n + 9), 118], [x(n + 16), 132], [x(n + 22), 170], [x(b.borst - 14), 228], [x(b.borst - 6), 262]];
        band(ctx, pts, t, 7, fijn);
        gespje(ctx, x(b.borst - 15), 236, s * 0.45, t);
        lijn(ctx, lijnPad([[x(b.borst - 14), 240], [x(b.borst - 18), 262]]), t.b, 2.6, 1);
      }
      band(ctx, [[-(n + 21), 192], [n + 21, 192]], t, 3, fijn);                  // borstband
      gespje(ctx, 0, 192, 0, t);
      return;
    }
    // band van zijn rechterschouder (links op het scherm) schuin over de borst naar zijn linkerheup
    const S = [-(n + 14), 120], E = [b.taille - 4, a.taille[1] + 8];
    const tasM = U.soort === 'sling' ? null : [26, 236];
    const strap = tasM ? [[S[0], S[1]], [-(n + 2), 140], [tasM[0] - 18, tasM[1] - 14]] : [[S[0], S[1]], [-(n + 2), 140], [6, 210], [E[0], E[1]]];
    if (achter) {
      // van achteren: de band loopt de andere kant op; de slingtas hangt op de rug
      band(ctx, [[n + 14, 120], [n + 2, 140], [-20, 230], [-(b.taille - 4), a.taille[1] + 8]], t, 4.6, fijn);
      if (U.soort === 'sling') pakje(ctx, [-4, 226], U.h, U.b, 0.95, t, U, fijn);
      return;
    }
    band(ctx, strap, t, 4.6, fijn);
    if (tasM) {
      band(ctx, [[tasM[0] + 18, tasM[1] + 10], [b.borst - 6, 250], [b.taille + 2, a.taille[1] - 2]], t, 4.6, fijn);
      pakje(ctx, tasM, U.b * 2, U.h * 2, 0.5, t, U, fijn);
      gespje(ctx, -(n + 6), 150, 0.9, t);
    } else gespje(ctx, -2, 196, 0.85, t);
  }
  // Het tasje zelf: een afgerond blok met een rits, gedraaid langs de band, met gewicht (schaduw eronder).
  function pakje(ctx, M, B, H, hoek, t, U, fijn) {
    ctx.save(); ctx.translate(M[0], M[1]); ctx.rotate(-hoek);
    zachtVlak(ctx, ellips(2, H * 0.55, B * 0.5, 4), '#000000', 0.4, 4);
    const p = glad([[-B / 2 + 3, -H / 2], [B / 2 - 3, -H / 2], [B / 2, -H / 2 + 4], [B / 2 - 1, H / 2 - 2], [B / 2 - 5, H / 2], [-B / 2 + 5, H / 2], [-B / 2 + 1, H / 2 - 2], [-B / 2, -H / 2 + 4]], false, 1);
    vorm(ctx, p, t, { kern: 0.68, rand: 1.2, lijn: 1, boven: 0.3, onder: 0.35, binnen: (g, tt) => {
      zachtLijn(g, lijnPad([[-B / 2 + 4, -H / 2 + 4], [B / 2 - 4, -H / 2 + 4]]), tt.d, 0.7, 1.2, 0.4);
      if (fijn > 1.2) lijn(g, lijnPad([[-B / 2 + 4, -H / 2 + 4], [B / 2 - 4, -H / 2 + 4]]), '#7a7670', 0.35, 0.7);
      vlak(g, glad([[B / 2 - 9, -H / 2 + 2.6], [B / 2 - 6, -H / 2 + 2.6], [B / 2 - 6.4, -H / 2 + 9], [B / 2 - 8.6, -H / 2 + 9]], false, 1), '#a7aaae', 0.95);
      if (U.leer) zachtVlak(g, ellips(-B * 0.2, -H * 0.05, B * 0.25, H * 0.18), mix(tt.l, '#ffffff', 0.3), 0.5, 3);
      else zachtLijn(g, lijnPad([[-B / 2 + 4, H * 0.1], [B / 2 - 4, H * 0.1]]), tt.d, 0.35, 1, 0.6);
    } });
    ctx.restore();
  }
  // Rugzak van achteren: het hele blok met een voorvak en twee ritsen.
  function rugzakAchter(ctx, m, U, t, fijn) {
    const top = 146, bodem = 300, w = 44;
    zachtVlak(ctx, ellips(4, bodem + 2, w, 6), '#000000', 0.3, 5);
    const p = glad([[-w + 8, top], [w - 8, top], [w, top + 14], [w + 2, bodem - 10], [w - 6, bodem], [-w + 6, bodem], [-w - 2, bodem - 10], [-w, top + 14]], false, 1);
    vorm(ctx, p, t, { kern: 0.68, rand: 2, lijn: 1, boven: 0.25, binnen: (g, tt) => {
      const vak = glad([[-w + 10, 226], [w - 10, 226], [w - 6, bodem - 8], [-w + 6, bodem - 8]], false, 1);
      vorm(g, vak, tt, { kern: 0.68, rand: 0, lijn: 0.8, boven: 0.3 });
      for (const y of [top + 10, 230]) { zachtLijn(g, lijnPad([[-w + 10, y], [0, y - 3], [w - 10, y]]), tt.d, 0.6, 1.2, 0.4); vlak(g, ellips(w - 14, y + 1.5, 1.3, 2.6), '#a7aaae'); }
      zachtVlak(g, ellips(-16, 190, 16, 30), tt.l, 0.2, 10);
    } });
    // handvat bovenop
    lijn(ctx, lijnPad([[-8, top + 1], [-6, top - 7], [6, top - 7], [8, top + 1]]), t.k, 3, 1);
  }
  function tasEerst(ctx, m, stuk) {
    // van voren: de bovenkant van de rugzak steekt net boven de schouders uit
    const U = uitvoering(stuk);
    if (U.soort !== 'rug' || m.kant !== 'voor') return;
    const t = tasTonen(U, stuk, Object.assign({}, m, { ver: true }));
    const n = Man.hoofdOud ? Man.hoofdOud(m).nek : m.b.nek;
    vorm(ctx, glad([[-n - 26, 150], [-n - 18, 128], [-n - 4, 124], [n + 4, 124], [n + 18, 128], [n + 26, 150]], false, 1), t, { kern: 0.7, rand: 0, lijn: 0.8 });
  }
  // Van opzij (hij kijkt naar links): borsttasje voor op de borst, slingtas en rugzak op de rug.
  function tasZij(ctx, m, stuk) {
    const U = uitvoering(stuk);
    if (U.soort === 'hand') return;
    const t = tasTonen(U, stuk, m), fijn = m.fijn == null ? 3 : m.fijn, L = m.L || Man.LEEFTIJD[1], bk = L.buik || 0;
    if (U.soort === 'rug') {
      const x0 = 44 + (L.val || 0), top = 146, bodem = 300;
      const p = glad([[x0, top + 6], [x0 + 14, top - 2], [x0 + 32, top + 4], [x0 + 38, top + 40], [x0 + 38, bodem - 14], [x0 + 30, bodem], [x0 + 2, bodem], [x0 - 2, top + 60]], false, 1);
      zachtVlak(ctx, ellips(x0 + 16, bodem + 2, 22, 5), '#000000', 0.3, 5);
      vorm(ctx, p, t, { kern: 0.62, rand: 2.2, lijn: 1, boven: 0.25, binnen: (g, tt) => {
        vorm(g, glad([[x0 + 22, 228], [x0 + 40, 232], [x0 + 40, bodem - 8], [x0 + 24, bodem - 4]], false, 1), tt, { kern: 0.6, rand: 0, lijn: 0.8, boven: 0.3 });
        zachtLijn(g, lijnPad([[x0 + 6, top + 2], [x0 + 26, top + 4], [x0 + 37, top + 30]]), tt.d, 0.6, 1.2, 0.4);
        zachtVlak(g, ellips(x0 + 14, 200, 8, 30), tt.l, 0.25, 8);
      } });
      // de schouderband over de schouder naar voren en onder de arm terug
      band(ctx, [[x0 + 6, top + 8], [20, 128], [-14, 140], [-30 - bk * 2, 196], [-26, 250], [6, 286], [x0 + 4, bodem - 30]], t, 6, fijn);
      gespje(ctx, -27, 238, 1.4, t);
      return;
    }
    if (U.soort === 'sling') {
      band(ctx, [[22, 126], [36, 160], [44, 196]], t, 4.6, fijn);
      pakje(ctx, [47, 226], U.h * 0.85, U.b * 0.7, -1.3, t, U, fijn);
      band(ctx, [[22, 126], [-10, 136], [-38 - bk * 4, 220], [-40 - bk * 8, 290]], t, 4.6, fijn);
      return;
    }
    // borsttasje: steekt voor de borst uit, de band over de schouder naar de rug
    band(ctx, [[30, 132], [4, 126], [-28, 150], [-46 - bk * 2, 216]], t, 4.6, fijn);
    band(ctx, [[-44 - bk * 2, 248], [-30 - bk * 6, 290], [20, 330]], t, 4.6, fijn);
    pakje(ctx, [-52 - bk * 3, 234], U.h * 1.6, U.b * 1.7, -1.4, t, U, fijn);
  }

  /* ================================================================ registreren ==== */
  const niets = () => {};
  meld('handschoen', { plek: 'handen', arm: handschoenArm, voor: niets, zij: niets, achter: niets });
  meld('wraps', { plek: 'handen', arm: handschoenArm, voor: niets, zij: niets, achter: niets });
  for (const snit of ['heuptas', 'rugzak', 'sporttas', 'aktetas']) {
    meld(snit, { plek: 'tas', voor: tasVoor, rug: tasVoor, zij: tasZij, eerst: tasEerst, arm: tasInHand });
  }
  Man.onder = Man.onder || {};
  Object.assign(Man.onder, { handschoenArm, tasVoor, tasZij, tasInHand, HANDSCHOEN, TAS });
}(typeof globalThis !== 'undefined' ? globalThis : this));
