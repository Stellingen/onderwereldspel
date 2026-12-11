/* Persoon: sprites voor minigames, eerste versie (M1-17; ontwerp 06 v2 §2.3, advies 06-06 §3.1 tot §3.3).
 * M3-10 neemt dit bestand over (alle rijen, hoekvarianten, achteraanzicht, schijfcache).
 *
 *   Persoon.spriteMaat(schermHoogte, zoom, dpr)  → H in apparaatpixels: ceil32(hoogte × zoom × min(dpr; 1,5)), 96..384
 *   Persoon.spritesNu(spec, {H, rijen})           → { doek, beelden, sleutel, ms }         (meteen, op de hoofddraad)
 *   Persoon.sprites(spec, {H, rijen})             → Promise<{ bitmap, beelden, sleutel, ms }>
 *
 * Rijen nu: 'staan' (vooraanzicht, uit de tekenlijst), 'zij' (staan van opzij) en 'lopen' (8 beelden van opzij).
 * Het zijaanzicht komt uit losse ledematen: elk deel (hoofd, romp, boven- en onderarm met hand, boven- en onderbeen, voet)
 * wordt één keer gerasterd met dezelfde lichtregel als de tekenlijst (Persoon.naarCanvas), daarna wordt elk beeld met
 * drawImage en een draaiing per gewricht samengesteld uit de hoektabel van advies 06-06 §3.2. Verre ledematen 12% donkerder.
 * beelden['lopen:3'] = { x, y, w, h, ax, ay } met ax, ay het anker (midden tussen de voeten, op de vloer).
 */
(function (wortel) {
  'use strict';
  const P = (wortel.OW || {}).Persoon;
  if (!P || !P.naarCanvas || !P.lijst) throw new Error('persoon-sprites: laad eerst persoon-lijst.js en persoon-canvas.js');
  const { glad, ellips, mix } = P;

  const nu = () => (typeof performance !== 'undefined' ? performance : Date).now();
  function maakDoek(w, h) {
    if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w, h);
    const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
  }
  function spriteMaat(schermHoogte, zoom, dpr) {
    const h = Math.ceil(schermHoogte * (zoom || 1) * Math.min(dpr || 1, 1.5) / 32) * 32;
    return Math.max(96, Math.min(384, h));
  }

  // Looptabel (advies 06-06 §3.2), graden; + is naar voren. De andere kant loopt 4 beelden achter.
  const LOPEN = {
    heup: [25, 20, 5, -10, -12, 0, 20, 28],
    knie: [5, 18, 5, 5, 35, 60, 35, 5],
    dy: [0, -6, 2, 5, 0, -6, 2, 5],
    voet: [-10, 0, 0, 10, 25, 10, 0, -10],
  };
  const BOT = { bovenarm: 63, onderarm: 58, bovenbeen: 92, onderbeen: 70, enkel: 18, heup: 180, schouder: 103, nek: 114 };

  const V = (d, k, o) => Object.assign({ t: 'v', d, k, sx: 2.6, sy: 1, hx: 1, hy: 0.6, rw: 0.9, lw: 1.25, gl: false }, o || {});
  const F = (d, c, a) => ({ t: 'f', d, c, a: a == null ? 1 : a });
  const S = (d, c, w, a) => ({ t: 's', d, c, w, a: a == null ? 1 : a });

  /* ---------------------------------------------------------------- delen (zijaanzicht, kijkt naar rechts) ---- */
  function delen(spec, aan) {
    const huid = P.tonenHuid(spec.huid), haar = P.tonenHaar(spec.haar.kleur);
    const stof = (id) => P.tonenStof(P.STOF[id] ? P.STOF[id].c : id);
    const boven = stof(aan.bovenKleur), onder = stof(aan.onderKleur), schoen = stof(aan.schoenKleur);
    const jas = aan.jas ? stof(aan.jas) : null, mouwT = jas || boven, langeMouw = !!jas || aan.boven === 'lang';
    const z = spec.maten.zone, L0 = z.ledematen, L = L0 * 1.45, LA = L0 * 1.25;
    const d = {};
    // bovenbeen en onderbeen (broek), voet (schoen)
    d.bovenbeen = { vb: [-19, -8, 38, BOT.bovenbeen + 14], items: [V(glad([[-11 * L, -6], [10.5 * L, -6], [9.6 * L, 40], [7.6 * L, BOT.bovenbeen + 3], [-7.4 * L, BOT.bovenbeen + 3], [-10.6 * L, 44]], true), onder,
      { in: [S(glad([[3, BOT.bovenbeen - 8], [6, BOT.bovenbeen - 3]]), onder.s, 1, 0.7)] })] };
    d.onderbeen = { vb: [-17, -6, 34, BOT.onderbeen + 12], items: [V(glad([[-7.6 * L, -3], [7.4 * L, -3], [6.4 * L, 24], [6.6 * L, BOT.onderbeen + 4], [-6.8 * L, BOT.onderbeen + 4], [-9.4 * L, 22]], true), onder)] };
    d.voet = { vb: [-11, -6, 40, 26], items: [
      V(glad([[-6.5, -3], [5.5, -3], [8, 3], [18, 8], [24, 12], [24.5, 15], [-7.5, 15], [-8.5, 6]], true), schoen, { in: [S(glad([[1, 1], [4, 0], [9, 4]]), schoen.d, 0.9, 0.7)] }),
      V(glad([[-8, 13.5, 1], [25, 13.5, 1], [24.6, 17.6, 1], [-7.6, 17.6, 1]], true), P.tonenStof(aan.schoenKleur === 'zwart' || aan.schoen === 'net' ? '#2a211c' : '#e6e2da'), { sx: 0.6, sy: 0.6, hx: 0.3, hy: 0.3, rw: 0, lw: 1 })] };
    // bovenarm: mouw (lang of kort) over huid
    const arm = (w0, w1, lg) => glad([[-w0, -4], [w0, -4], [w1 + 0.4, lg * 0.55], [w1, lg + 2], [-w1, lg + 2], [-w0 - 0.4, lg * 0.5]], true);
    d.bovenarm = { vb: [-12, -12, 24, BOT.bovenarm + 18], items: langeMouw
      ? [V(arm(8.6 * LA + 1.5, 6.6 * LA + 1.5, BOT.bovenarm), mouwT)]
      : [V(arm(7.8 * LA, 6 * LA, BOT.bovenarm), huid, { rw: 0.8 }), V(glad([[-9.6 * LA, -6], [9.6 * LA, -6], [9.4 * LA, BOT.bovenarm * 0.42], [-9.4 * LA, BOT.bovenarm * 0.46]], true), mouwT)] };
    // onderarm met hand
    const hand = V(glad([[-3.6, BOT.onderarm - 1], [3.6, BOT.onderarm - 1], [4.8, BOT.onderarm + 10], [3.4, BOT.onderarm + 22], [-0.4, BOT.onderarm + 26], [-3.8, BOT.onderarm + 18]], true), huid,
      { in: [S(glad([[2.6, BOT.onderarm + 12], [1, BOT.onderarm + 20]]), huid.s, 0.8, 0.6)] });
    d.onderarm = { vb: [-11, -8, 22, BOT.onderarm + 38], items: [langeMouw
      ? V(glad([[-7.4 * LA, -4], [7.4 * LA, -4], [6.2 * LA, BOT.onderarm * 0.6], [5.6 * LA, BOT.onderarm + 1], [-5.6 * LA, BOT.onderarm + 1], [-7 * LA, BOT.onderarm * 0.4]], true), mouwT)
      : V(glad([[-6 * LA, -4], [6.4 * LA, -4], [5.4 * LA, BOT.onderarm * 0.5], [4 * LA, BOT.onderarm + 1], [-4 * LA, BOT.onderarm + 1], [-5.6 * LA, BOT.onderarm * 0.35]], true), huid, { rw: 0.8 }), hand] };
    // romp (vanaf het heupgewricht omhoog), met de broekband eronder
    const bw = z.borst, tw = z.taille, rug = (x) => 1.8 * x * (0.9 + 0.1 * bw), vo = (x) => 1.8 * x;
    const rompPunt = [[rug(-11), 10], [rug(-12), -30], [rug(-13), -72], [rug(-10), -100], [-5, -114], [5, -113], [vo(12) * bw, -92], [vo(13) * bw, -74], [vo(11) * tw, -44], [vo(12) * tw, -14], [vo(12), 10]];
    const rompItems = [V(glad([[-21, -10], [22, -10], [22, 12], [-21, 12]], true), onder, { lw: 1.25 })];
    rompItems.push(V(glad(rompPunt, true), jas || boven, { sx: 3.2, sy: 1.2, in: [F(ellips(8, -70, 8, 12), (jas || boven).h, 0.35), S(glad([[2, -60], [6, -40], [4, -20]]), (jas || boven).s, 1, 0.5)] }));
    if (jas) rompItems.push(V(glad([[12, -100], [vo(12) * bw, -90], [vo(12.5) * bw, -74], [vo(11) * tw, -44], [vo(11.5) * tw, -14], [15, 0], [16, -60]], true), boven, { sx: 1.2, rw: 0 }));
    d.romp = { vb: [-30, -122, 62, 138], items: rompItems };
    // hoofd van opzij, vanaf de nekbasis
    d.hoofd = { vb: [-30, -80, 60, 112], items: hoofdZij(spec, huid, haar, stof) };
    return d;
  }

  function hoofdZij(spec, huid, haar, stof) {
    const items = [];
    const kap = spec.haar.kapsel, hb = spec.haar.hoofdbedekking;
    const lang = ['halflang-los', 'bob', 'lang-los'].includes(kap), streng = ['locs', 'box-braids', 'twists'].includes(kap);
    const dekt = !!hb && (hb.soort === 'wikkel' || hb.soort === 'durag');   // die twee bedekken het haar helemaal
    if (!dekt && (lang || streng)) {
      const tot = kap === 'box-braids' ? 40 : kap === 'locs' ? 26 : kap === 'bob' ? -16 : kap === 'lang-los' ? 30 : -6;
      items.push(V(glad([[-4, -66], [-20, -56], [-24, -36], [-22, tot], [-8, tot + 2], [-6, -30]], true), haar, { in: streng ? [S('M-20 -40L-20 ' + tot + 'M-14 -38L-14 ' + tot + 'M-9 -34L-9 ' + (tot - 2), haar.d, 1.2, 0.7)] : [] }));
    }
    // nek en gezicht in profiel
    items.push(V(glad([[-7, 3], [-8, -14], [-4, -20], [6, -16], [7, -6], [6.5, 3]], true), huid, { in: [F(ellips(2, -10, 8, 4), huid.d, 0.5)] }));
    const kop = [[-8, -14], [-19, -32], [-20, -48], [-15, -61], [-2, -67.5], [10, -64], [16, -56], [17.6, -49], [16.8, -45.5, 1], [18, -42], [23, -34], [22.5, -32.5], [19, -31, 1], [19.4, -28], [18.6, -25.6], [19.2, -23.4], [17.6, -18], [14, -14], [8, -13]];
    const g = spec.gezicht;
    const kin = [];
    kin.push(F(ellips(-2, -41, 4.2, 7), huid.s, 0.5), S('M-3.4 -46Q-0.6 -44 -1.6 -38', huid.d, 1, 0.7));        // oor
    kin.push(F(ellips(8, -52, 7, 4), huid.h, 0.4), F(ellips(14, -36, 4, 3), huid.s, 0.3));
    items.push(V(glad(kop, true, 0.9), huid, { sx: 3.4, sy: 1, rw: huid.L <= 42 ? 1.4 : 1, in: kin }));
    // oog, wenkbrauw, mond
    items.push(F('M10 -45Q13 -47 15.6 -45Q13 -43.6 10 -45Z', huid.oogwit), F(ellips(13.4, -45.1, 1.3, 1.3), g.oog.c), S('M9.6 -45.4Q13 -47.6 15.8 -45.4', huid.wimper, 1.1));
    items.push(S('M9 -50.5Q13 -52.6 17 -50.4', mix(spec.haar.kleur.b, '#1c140e', 0.3), 2, 0.95));
    items.push(S('M16 -26.6L19 -26.4', mix(huid.lijn, g.lip.c, 0.3), 1, 0.9), F(ellips(18.2, -24.4, 1.4, 1), g.lip.c, 0.9));
    // baard van opzij
    const bd = spec.haar.baard;
    if (bd !== 'geen' && !bd.startsWith('stoppels')) items.push(V(glad([[-6, -36], [4, -28], [13, -24], [18.6, -22], [17.8, -15], [12, -11], [2, -14], [-6, -26]], true), P.tonenHaar(spec.haar.baardKleur), { sx: 1.4 }));
    // haar, en daarover de hoofdbedekking (beanie, bandana, hoofdband laten het haar eronder zien; wikkel en durag niet)
    if (dekt) {
      const t = P.tonenStof(hb.kleur.c);
      items.push(V(glad([[15, -56], [10, -67], [-4, -71], [-18, -64], [-23, -48], [-20, -36], [-14, -34], [-8, -42], [-4, -50], [4, -54], [13, -54]], true), t, { sx: 3 }));
    } else if (kap !== 'kaal') {
      const dik = kap === 'fade' ? 3.4 : kap === 'millimeter' || kap === 'cornrows' ? 1 : 2.4;
      items.push(V(glad([[15, -58], [10, -66 - dik * 0.6], [-4, -69 - dik], [-18, -62 - dik * 0.5], [-22 - dik * 0.4, -46], [-20, -32], [-14, -28], [-8, -38], [-6, -48], [2, -54], [12, -56]], true), haar,
        { in: [S('M-12 -64Q2 -70 12 -60', haar.gl || haar.h, 1.6, 0.45)] }));
      if (kap === 'knot') items.push(V(ellips(-14, -66, 7, 6.2), haar));
    } else items.push(F(ellips(-2, -62, 7, 2.4), huid.gl, 0.4));
    if (hb && !dekt) {
      const t = P.tonenStof(hb.kleur.c);
      if (hb.soort === 'beanie') items.push(V(glad([[15.6, -55], [11, -67], [-4, -71.5], [-19, -64], [-23, -50], [-12, -53], [2, -55.6]], true), t, { sx: 3 }));
      else items.push(V(glad([[15.4, -55], [10, -64], [-4, -68.6], [-18, -61], [-22, -52], [-16, -54], [-4, -58], [6, -58]], true), t, { sx: 2 }));
    }
    return items;
  }

  function rasterDeel(deel, sc, ver) {
    const [x, y, w, h] = deel.vb;
    const W = Math.max(1, Math.ceil(w * sc)), Hh = Math.max(1, Math.ceil(h * sc));
    const doek = maakDoek(W, Hh), ctx = doek.getContext('2d');
    P.naarCanvas(ctx, { vb: deel.vb, maat: Hh, verloop: [0, 0, 1, 1], items: deel.items }, { breedte: W, hoogte: Hh });
    if (ver) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = 'rgba(8,10,18,0.12)'; ctx.fillRect(0, 0, W, Hh); ctx.globalCompositeOperation = 'source-over'; }
    return { doek, ox: -x * sc, oy: -y * sc };
  }

  /* ---------------------------------------------------------------- samenstellen ---- */
  function spritesNu(x, opties) {
    const t0 = nu();
    const o = opties || {};
    const spec = x && x.soort === 'spec' ? x : P.spec(x);
    const H = Math.max(96, Math.min(384, Math.round(o.H || 192)));
    const rijen = Array.isArray(o.rijen) && o.rijen.length ? o.rijen : ['staan', 'zij', 'lopen'];
    const aan = o.aan || P.basisKleding(spec);
    const s = spec.maten.s, sc = H / 360 * s;          // pixels per eenheid van deze persoon
    const cw = Math.ceil(0.66 * H), ch = Math.ceil(1.12 * H);
    const lijst = [];
    for (const r of rijen) { const n = r === 'lopen' ? 8 : 1; for (let i = 0; i < n; i++) lijst.push(r + ':' + i); }
    const perRij = Math.max(1, Math.floor(2048 / cw)), kol = Math.min(perRij, lijst.length), rijAantal = Math.ceil(lijst.length / perRij);
    const doek = maakDoek(kol * cw, rijAantal * ch), ctx = doek.getContext('2d');
    const beelden = {};
    let D = null, Dver = null;
    if (rijen.some((r) => r !== 'staan')) {
      const dl = delen(spec, aan);
      D = {}; Dver = {};
      for (const k of Object.keys(dl)) { D[k] = rasterDeel(dl[k], sc, false); if (['bovenarm', 'onderarm', 'bovenbeen', 'onderbeen', 'voet'].includes(k)) Dver[k] = rasterDeel(dl[k], sc, true); }
    }
    const rad = Math.PI / 180;
    const plak = (deel, px, py, hoekGraden) => { ctx.save(); ctx.translate(px, py); ctx.rotate(hoekGraden * rad); ctx.drawImage(deel.doek, -deel.ox, -deel.oy); ctx.restore(); };
    lijst.forEach((naam, i) => {
      const cx0 = (i % perRij) * cw, cy0 = Math.floor(i / perRij) * ch;
      const ax = cx0 + cw / 2, ay = cy0 + ch - Math.round(0.04 * H);
      beelden[naam] = { x: cx0, y: cy0, w: cw, h: ch, ax: cw / 2, ay: ay - cy0 };
      const [rij, nr] = naam.split(':');
      if (rij === 'staan') {
        // vooraanzicht uit de tekenlijst, voeten op het anker
        const l = P.lijst(spec, { beeld: 'heel', maat: Math.round(430 * H / 360), aan });
        const sch = H / 360;
        P.naarCanvas(ctx, l, { x: ax - 110 * sch, y: ay - (386 + 30) * sch, breedte: 220 * sch, hoogte: 430 * sch });
        return;
      }
      const f = +nr;
      const g = (tab, j) => (rij === 'zij' ? (tab === LOPEN.dy ? 0 : tab === LOPEN.voet ? 0 : 0) : tab[(j + 8) % 8]);
      const dy = g(LOPEN.dy, f) * s * sc;
      const heup = [ax - 2 * sc, ay - BOT.heup * sc - dy];
      const lean = rij === 'lopen' ? 3 : 1;
      const rot = (p, a) => [p[0] * Math.cos(a * rad) - p[1] * Math.sin(a * rad), p[0] * Math.sin(a * rad) + p[1] * Math.cos(a * rad)];
      const sch = rot([0, -BOT.schouder * sc], lean), nek = rot([0, -BOT.nek * sc], lean);
      const schouder = [heup[0] + sch[0], heup[1] + sch[1]], nekP = [heup[0] + nek[0], heup[1] + nek[1]];
      const been = (j, set) => {
        const th = g(LOPEN.heup, j), kn = g(LOPEN.knie, j), vt = g(LOPEN.voet, j);
        const knie = [heup[0] + Math.sin(th * rad) * BOT.bovenbeen * sc, heup[1] + Math.cos(th * rad) * BOT.bovenbeen * sc];
        const sa = th - kn, enkel = [knie[0] + Math.sin(sa * rad) * BOT.onderbeen * sc, knie[1] + Math.cos(sa * rad) * BOT.onderbeen * sc];
        plak(set.bovenbeen, heup[0], heup[1], -th); plak(set.onderbeen, knie[0], knie[1], -sa); plak(set.voet, enkel[0], enkel[1], -sa + vt);
      };
      const armTeken = (j, set) => {
        const sh = rij === 'zij' ? 2 : -0.6 * g(LOPEN.heup, j), el = rij === 'zij' ? 8 : 12 + Math.max(0, sh);
        const elb = [schouder[0] + Math.sin(sh * rad) * BOT.bovenarm * sc, schouder[1] + Math.cos(sh * rad) * BOT.bovenarm * sc];
        plak(set.bovenarm, schouder[0], schouder[1], -sh); plak(set.onderarm, elb[0], elb[1], -(sh + el));
      };
      // verre arm en been, romp en hoofd, nabije been en arm
      armTeken(f + 4, Dver); been(f + 4, Dver);
      plak(D.romp, heup[0], heup[1], lean);
      plak(D.hoofd, nekP[0], nekP[1], lean * 0.5);
      been(f, D); armTeken(f, D);
    });
    // delen vrijgeven (geheugen meteen terug)
    if (D) for (const set of [D, Dver]) for (const k of Object.keys(set)) { set[k].doek.width = 1; set[k].doek.height = 1; }
    return { doek, beelden, sleutel: spec.sleutel + '|H' + H, H, ms: nu() - t0 };
  }

  function sprites(x, opties) {
    const r = spritesNu(x, opties);
    if (typeof createImageBitmap !== 'function') return Promise.resolve(Object.assign({ bitmap: r.doek }, r));
    return createImageBitmap(r.doek).then((bitmap) => { r.doek.width = 1; r.doek.height = 1; return { bitmap, beelden: r.beelden, sleutel: r.sleutel, H: r.H, ms: r.ms }; });
  }

  Object.assign(P, { sprites, spritesNu, spriteMaat, LOPEN });
}(typeof globalThis !== 'undefined' ? globalThis : this));
