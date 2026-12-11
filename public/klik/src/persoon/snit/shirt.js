/* Persoon: snitfamilie shirt (M3-K deel A) en de gedeelde kledinghulp voor shirt, trui, jas, pak, jurk en broek.
 *
 * Snitten: tee, hemd, overhemd, polo, tacshirt, blouse, croptop. Elk in voor, zij en achter, op alle lichaamsbouwen.
 * Alles hangt aan de ankers van het lichaam (zie register.js); nergens een vaste coördinaat.
 *
 * Snit.kleding (K) is de gedeelde hulp:
 *   K.mat(stuk)                materiaal (variant, stuk of snit): katoen, tricot, denim, leer, wol, zijde, fluweel, nylon, ...
 *   K.tonen(h, kleur, mat)     de kleurladder (licht, basis, schaduw, diep, randlicht, lijn) met de lichtregel van het materiaal
 *   K.licht(mat, o)            de vormopties (schaduwband, lichtrand, randlicht) per materiaal
 *   K.patroon(h, stuk, T, d, lod)  patroon binnen een vorm (krijtstreep, ruit, tweed, visgraat, gemêleerd, stip, bloem, camouflage)
 *   K.romp(A, o)               omtrek van een bovenstuk (ruimte, zoom, hals, armsgat)
 *   K.mouw(V, A, a, o)         mouw langs de armketen (kort, lang, jas), met plooien bij de elleboog
 *   K.huidArm / huidRomp / huidBeen   blote huid onder kleding die iets laat zien (geen gaten, geen huid die doorprikt)
 *   K.op(A, t, u), K.onder(A, y), K.been(...)  punten op de romp en de benen
 */
(function (wortel) {
  'use strict';
  const NODE = typeof module === 'object' && module && module.exports;
  const Snit = NODE ? require('./register.js') : wortel.OW.Persoon.Snit;

  /* ================================================================ kleine wiskunde ==== */
  const lerp = (a, b, t) => a + (b - a) * t;
  const lerpP = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  const klem = (v, a, b) => Math.max(a, Math.min(b, v));
  const add = (p, dx, dy) => [p[0] + dx, p[1] + dy];
  const hard = (p) => [p[0], p[1], 1];

  /* ================================================================ hulp van de tekenlijst ==== */
  // De tekenlijst geeft haar hulpjes (Persoon._hulp: kleur, paden, F, S) mee als `c.h`, of we halen ze er zelf (pas bij het
  // tekenen, zodat er geen kringverwijzing is bij het laden).
  let HULP = null;
  function hulp(c) {
    if (c && c.h) return c.h;
    if (!HULP) HULP = NODE ? require('../persoon-lijst.js')._hulp : ((wortel.OW || {}).Persoon || {})._hulp;
    return HULP;
  }

  /* ================================================================ materiaal ==== */
  const MAT_ID = {
    zijde: 'zijde', satijn: 'zijde', designer: 'zijde', lupobroek: 'zijde', strikblouse: 'zijde',
    velours: 'fluweel', velbroek: 'fluweel', clubjas: 'fluweel',
    kasjmier: 'wol', col: 'wol', tweed: 'wol', colbert: 'wol', pantalon: 'wol', smoking: 'wol', blazer: 'wol', trench: 'gabardine',
    regenjas: 'nylon', witlinnen: 'linnen', chino: 'katoen',
    spijker: 'denim', spijkerjack: 'denim', bont: 'bont',
    donsjas: 'nylon', kadedons: 'nylon', bomber: 'nylon', windjack: 'nylon', tracktop: 'nylon', kampioen: 'nylon', trackbroek: 'nylon',
    hesje: 'nylon', regenpak: 'rubber', bezorgjas: 'nylon', motorbroek: 'nylon',
    sweater: 'tricot', kersttrui: 'tricot', hoodie: 'tricot', zhoodie: 'tricot', jogging: 'tricot', croptop: 'tricot', hemd: 'rib',
    legging: 'stretch', stretch: 'stretch', polo: 'pique',
  };
  const MAT_VARIANT = { leer: 'leer', glans: 'glans', lak: 'leer', metaal: 'metaal', satijn: 'zijde', suède: 'suede', doorzichtig: 'doorzichtig', nylon: 'nylon', mat: null };
  function mat(stuk) {
    if (stuk.mat && MAT_VARIANT[stuk.mat]) return MAT_VARIANT[stuk.mat];
    return MAT_ID[stuk.id] || 'katoen';
  }
  const GLANZEND = { leer: 1, zijde: 1, nylon: 1, glans: 1, metaal: 1, rubber: 1, doorzichtig: 1 };

  const TONEN = new Map();
  function tonen(h, kleur, m) {
    const sl = kleur + '|' + m;
    if (TONEN.has(sl)) return TONEN.get(sl);
    const b = m === 'metaal' ? h.tonenVlak(kleur) : h.tonenStof(kleur);
    const t = Object.assign({}, b);
    const wit = '#ffffff';
    if (m === 'leer') {                 // hoog contrast, korte harde glans (06 §3.4)
      t.s = h.mix(b.s, b.d, 0.45); t.d = h.mix(b.d, '#000000', 0.25); t.h = h.mix(b.h, wit, 0.12); t.gl = h.mix(b.h, wit, 0.6);
    } else if (m === 'zijde') {         // zacht vloeiend licht, brede glansbanen
      t.h = h.mix(b.h, wit, 0.2); t.r = h.mix(b.r, wit, 0.2); t.gl = h.mix(b.h, wit, 0.42);
    } else if (m === 'fluweel') {       // donker in het midden, licht op de rand
      t.b = h.mix(b.b, b.s, 0.4); t.r = h.mix(b.h, wit, 0.18); t.h = h.mix(b.h, wit, 0.08); t.gl = h.mix(b.h, wit, 0.25);
    } else if (m === 'nylon' || m === 'glans' || m === 'rubber' || m === 'doorzichtig') {
      t.gl = h.mix(b.h, wit, m === 'nylon' ? 0.3 : 0.5); t.h = h.mix(b.h, wit, 0.08);
    } else if (m === 'metaal') {
      t.gl = wit; t.s = h.mix(b.s, '#3a3226', 0.2);
    } else if (m === 'wol' || m === 'tricot' || m === 'gabardine' || m === 'bont' || m === 'suede') {
      t.r = h.mix(b.r, b.b, 0.45);      // mat: randlicht 25%, geen glans
    } else if (m === 'denim') {
      t.st = '#c79a2e';                 // stiksel in mosterd
    }
    if (!t.gl) t.gl = null;
    TONEN.set(sl, t);
    return t;
  }
  // Vormopties per materiaal: schaduwband (sx, sy), lichtrand (hx, hy) en randlicht (rw).
  function licht(m, o) {
    const r = Object.assign({ sx: 5, sy: 1.8, hx: 1.6, hy: 1, rw: 1.3 }, o || {});
    if (m === 'leer') { r.sx *= 0.8; r.rw = (o && o.rw === 0) ? 0 : 1.9; }
    else if (m === 'zijde') { r.hx *= 1.4; r.rw = (o && o.rw === 0) ? 0 : 1.6; }
    else if (m === 'fluweel') { r.rw = (o && o.rw === 0) ? 0 : 2.4; r.hx *= 0.6; }
    else if (m === 'wol' || m === 'tricot' || m === 'bont' || m === 'gabardine') { r.sx *= 1.2; if (!(o && o.rw === 0)) r.rw *= 0.75; }
    return r;
  }

  /* ================================================================ patronen ==== */
  // Patroon als detail binnen de vorm (knippad van de vorm). Alleen vanaf 120 px (lod 1, op 1,5× schaal) en groot op ≥ 300 px.
  function patroon(h, stuk, T, d, lod, o) {
    if (lod < 1 || !stuk.pat) return [];
    const sch = (lod >= 2 ? 1 : 1.5) * ((o && o.schaal) || 1);
    const bb = h.omhulsel(d), [x0, y0, x1, y1] = [bb[0] - 2, bb[1] - 2, bb[2] + 2, bb[3] + 2];
    const c2 = stuk.c2 ? stuk.c2.c : T.h, c3 = stuk.c3 ? stuk.c3.c : T.s, r1 = h.r1, uit = [];
    const zaad = (o && o.zaad) || 1;
    switch (stuk.pat) {
      case 'krijtstreep': {
        let s = '';
        for (let x = x0 + 1.5; x < x1; x += 4.4 * sch) s += 'M' + r1(x) + ' ' + r1(y0) + 'L' + r1(x + (y1 - y0) * 0.02) + ' ' + r1(y1);
        uit.push(h.S(s, h.mix(c2, '#ffffff', 0.2), 0.32, 0.75));
        break;
      }
      case 'ruit': {
        const st = 10 * sch;
        let bandH = '', bandV = '', fijn = '';
        for (let y = y0; y < y1; y += st) bandH += 'M' + r1(x0) + ' ' + r1(y) + 'L' + r1(x1) + ' ' + r1(y) + 'L' + r1(x1) + ' ' + r1(y + st * 0.32) + 'L' + r1(x0) + ' ' + r1(y + st * 0.32) + 'Z';
        for (let x = x0; x < x1; x += st) bandV += 'M' + r1(x) + ' ' + r1(y0) + 'L' + r1(x + st * 0.32) + ' ' + r1(y0) + 'L' + r1(x + st * 0.32) + ' ' + r1(y1) + 'L' + r1(x) + ' ' + r1(y1) + 'Z';
        for (let y = y0 + st * 0.66; y < y1; y += st) fijn += 'M' + r1(x0) + ' ' + r1(y) + 'L' + r1(x1) + ' ' + r1(y);
        for (let x = x0 + st * 0.66; x < x1; x += st) fijn += 'M' + r1(x) + ' ' + r1(y0) + 'L' + r1(x) + ' ' + r1(y1);
        uit.push(h.F(bandH, c2, 0.42), h.F(bandV, c2, 0.42), h.S(fijn, stuk.c3 ? c3 : h.mix(T.h, '#ffffff', 0.3), 0.45, 0.55));
        break;
      }
      case 'tweed': case 'visgraat': {
        if (lod < 2) { uit.push(...patroon(h, Object.assign({}, stuk, { pat: 'gemêleerd' }), T, d, lod, o)); break; }
        const st = 3.2 * sch, rij = 4 * sch;
        let s = '', v = '';
        for (let x = x0, k = 0; x < x1; x += st, k++) {
          for (let y = y0; y < y1; y += rij) {
            const dx = (k % 2 ? 1 : -1) * st * 0.45;
            s += 'M' + r1(x - dx) + ' ' + r1(y) + 'L' + r1(x + dx) + ' ' + r1(y + rij * 0.85);
          }
        }
        uit.push(h.S(s, T.h, 0.5, stuk.pat === 'tweed' ? 0.35 : 0.42));
        if (stuk.pat === 'tweed') {      // vlokjes in de tweede kleur
          for (let i = 0; i < 60; i++) { const x = lerp(x0, x1, h.ruis(i, 3 + zaad)), y = lerp(y0, y1, h.ruis(i, 7 + zaad)); v += 'M' + r1(x) + ' ' + r1(y) + 'L' + r1(x + 0.9) + ' ' + r1(y + 0.5); }
          uit.push(h.S(v, c2, 0.7, 0.55));
        }
        break;
      }
      case 'gemêleerd': {
        let a = '', b = '';
        const n = Math.min(260, Math.round((x1 - x0) * (y1 - y0) / (14 * sch * sch)));
        for (let i = 0; i < n; i++) {
          const x = lerp(x0, x1, h.ruis(i, 11 + zaad)), y = lerp(y0, y1, h.ruis(i, 13 + zaad)), s = 'M' + r1(x) + ' ' + r1(y) + 'L' + r1(x + 1.1) + ' ' + r1(y + 0.15);
          if (i % 2) a += s; else b += s;
        }
        uit.push(h.S(a, T.h, 0.6, 0.45), h.S(b, T.s, 0.6, 0.4));
        break;
      }
      case 'stip': {      // stippen als lijnstukjes van nul lang met ronde kap: één kort pad
        let s = '';
        const st = 6.5 * sch, pt = (x, y) => 'M' + r1(x) + ' ' + r1(y) + 'L' + r1(x) + ' ' + r1(y);
        for (let y = y0, r = 0; y < y1; y += st, r++) for (let x = x0 + (r % 2) * st / 2; x < x1; x += st) s += pt(x, y);
        uit.push(h.S(s, c2, 2.2 * sch, 0.95));
        break;
      }
      case 'bloem': {
        let bl = '', hart = '', blad = '';
        const st = 13 * sch, rr = 1.5 * sch, pt = (x, y) => 'M' + r1(x) + ' ' + r1(y) + 'L' + r1(x) + ' ' + r1(y);
        for (let y = y0, r = 0; y < y1; y += st, r++) {
          for (let x = x0 + (r % 2) * st / 2; x < x1; x += st) {
            const j = h.ruis(x * 3 + y, zaad) * 3, cx = x + j, cy = y - j * 0.5;
            for (let p = 0; p < 5; p++) { const a = p * 1.2566 + j; bl += pt(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
            hart += pt(cx, cy);
            blad += 'M' + r1(cx + rr * 1.4) + ' ' + r1(cy + rr * 1.6) + 'L' + r1(cx + rr * 3.2) + ' ' + r1(cy + rr * 2.8);
          }
        }
        uit.push(h.S(blad, '#3f6b3a', 0.9 * sch, 0.8), h.S(bl, c2, rr * 1.4, 0.95), h.S(hart, stuk.c3 ? c3 : '#e9c46a', rr * 0.9, 0.95));
        break;
      }
      case 'camouflage': {     // vlekken als veelhoeken met een ronde dikke rand in dezelfde kleur
        const kleuren = [c2, c3, stuk.c3 ? h.mix(c3, '#000000', 0.3) : h.mix(c2, '#000000', 0.35)];
        kleuren.forEach((kl, ki) => {
          let s = '';
          const st = 15 * sch;
          for (let y = y0 + ki * 5, r = 0; y < y1; y += st, r++) {
            for (let x = x0 + ((r + ki) % 2) * st / 2; x < x1; x += st) {
              for (let p = 0; p < 5; p++) {
                const a = p * 1.2566, rr = st * (0.2 + 0.18 * h.ruis(p + x + y * 7, ki + zaad));
                s += (p ? 'L' : 'M') + r1(x + Math.cos(a) * rr * 1.3) + ' ' + r1(y + Math.sin(a) * rr * 0.8);
              }
              s += 'Z';
            }
          }
          uit.push(h.F(s, kl, 0.85), h.S(s, kl, 2.4 * sch, 0.85));
        });
        break;
      }
      default: break;
    }
    return uit;
  }

  /* ================================================================ ankers lezen ==== */
  const NIV = ['nek', 'trap', 'schouder', 'oksel', 'borst', 'onderborst', 'taille', 'heup'];
  // Punt op de romp: niveau t (naam of 0..7 met fractie), u van −1 (beeldlinks, in zij de rug) tot 1.
  function op(A, t, u) {
    if (typeof t === 'string') t = NIV.indexOf(t);
    const i = klem(Math.floor(t), 0, 6), f = t - i, a = A.romp[i], b = A.romp[i + 1];
    const l = lerpP(a.l, b.l, f), r = lerpP(a.r, b.r, f);
    return lerpP(l, r, (u + 1) / 2);
  }
  const niv = (A, n) => A.romp[NIV.indexOf(n)];
  // Halve breedte van een been (t: 0 heup, 1 knie, 2 enkel) zonder stof.
  // Halve breedte van het blote been, als het lichaam van de tekenlijst (zonder de ruimte van de broek).
  function beenHalf(A, t) {
    const hp = niv(A, 'heup'), L = A.beenL || A.lw * (A.fig === 'v' ? 0.95 : 1);
    const zh = Math.sqrt(A.zone.heup || 1);
    const h0 = A.kant === 'zij' ? 13.4 * zh : (A.HW ? A.HW * 0.5 + 0.6 : (hp.r[0] - hp.l[0]) * 0.265);
    const P = A.kant === 'zij'
      ? [[0, h0], [0.35, 11.6 * L], [0.8, 9.6 * L], [1, 8.6 * L], [1.3, 9.2 * L], [1.75, 6.8 * L], [2, 5.8 * L], [2.2, 5.8 * L]]
      : [[0, h0], [0.3, 12.4 * zh], [0.8, 9.6 * L], [1, 8.4 * L], [1.3, 8.8 * L], [1.75, 6.6 * L], [2, 5.4 * L], [2.2, 5.4 * L]];
    for (let i = 0; i < P.length - 1; i++) if (t <= P[i + 1][0]) return lerp(P[i][1], P[i + 1][1], klem((t - P[i][0]) / (P[i + 1][0] - P[i][0]), 0, 1));
    return P[P.length - 1][1];
  }
  function beenOp(b, t) {
    if (t <= 1) return lerpP(b.heup, b.knie, t);
    if (t <= 2) return lerpP(b.knie, b.enkel, t - 1);
    const d = [b.enkel[0] - b.knie[0], b.enkel[1] - b.knie[1]];
    return [b.enkel[0] + d[0] * (t - 2), b.enkel[1] + d[1] * (t - 2)];
  }
  function beenT(b, y) {
    if (y <= b.heup[1]) return 0;
    if (y <= b.knie[1]) return (y - b.heup[1]) / (b.knie[1] - b.heup[1]);
    return 1 + (y - b.knie[1]) / (b.enkel[1] - b.knie[1]);
  }
  // Silhouet van het onderlijf op hoogte y (onder de heup): [links, rechts], van heup naar de benen overvloeiend.
  function onder(A, y) {
    const hp = niv(A, 'heup');
    let l = Infinity, r = -Infinity;
    for (const sg of [-1, 1]) {
      const b = A.been[sg], t = beenT(b, y), p = beenOp(b, t), w = beenHalf(A, t);
      l = Math.min(l, p[0] - w); r = Math.max(r, p[0] + w);
    }
    const yh = (hp.l[1] + hp.r[1]) / 2, f = klem((y - yh) / (A.kruis[1] + 8 - yh), 0, 1), g = f * f * (3 - 2 * f);
    return [lerp(lerp(hp.l[0], hp.r[0], 0) , l, g), lerp(hp.r[0], r, g)];
  }

  /* ================================================================ romp van een bovenstuk ==== */
  // o: { ruim, taille (0..1: hoeveel de stof de taille volgt), zoom (eenheden onder de heup; negatief = erboven),
  //      zoomNiv (niveau als het stuk boven de heup stopt, bv. 'onderborst'), wijd (uitlopen naar de zoom), armsgat (bool),
  //      hals: { diep, breed, hoog }, open: 'l'|'r' (alleen één pand, voor jassen) }
  function romp(A, o) {
    const ruim = o.ruim || 0, tl = o.taille == null ? 0.8 : o.taille;
    const F = { trap: 0.35, schouder: 0.6, oksel: 1, borst: 1, onderborst: 0.96, taille: tl, heup: 0.75 };
    const zij = A.kant === 'zij';
    const kanten = {};
    const yHeup = (s) => niv(A, 'heup')[s < 0 ? 'l' : 'r'][1];
    for (const s of [-1, 1]) {
      const k = s < 0 ? 'l' : 'r', pts = [];
      const eind = o.zoomNiv ? NIV.indexOf(o.zoomNiv) : 7;
      for (let i = 1; i <= eind; i++) {
        const n = NIV[i];
        if (o.armsgat && (n === 'trap' || n === 'schouder' || n === 'oksel')) continue;
        const p = A.romp[i][k];
        pts.push([p[0] + s * ruim * F[n] * (zij && s < 0 && n === 'heup' ? 1.35 : 1), p[1]]);
      }
      if (o.armsgat) {
        // armsgat: band over de schouder (halverwege nek en trap) en een boog naar onder de oksel; de schouder blijft bloot
        const band = lerpP(A.romp[0][k], A.romp[1][k], o.armsgat === 'breed' ? 0.95 : 0.55);
        const ok = op(A, 3.35, s * 0.86), mid = op(A, 2.2, s * (o.armsgat === 'breed' ? 0.92 : 0.8));
        pts.unshift(hard([band[0] + s * 0.4, band[1] - 0.4]), [mid[0], mid[1]], [ok[0] + s * ruim * 0.5, ok[1]]);
      }
      let zoomY;
      if (o.zoomNiv) {
        const p = pts[pts.length - 1]; zoomY = p[1] + (o.zoom || 0);
        if (o.zoom) pts.push([p[0], zoomY]);
      } else {
        zoomY = yHeup(s) + (o.zoom || 0);
        if (o.zoom > 4) {
          const ym = (yHeup(s) + zoomY) / 2;
          if (o.zoom > 14) pts.push([onder(A, ym)[s < 0 ? 0 : 1] + s * (ruim * 0.7 + (o.wijd || 0) * 0.4), ym]);
          pts.push([onder(A, zoomY)[s < 0 ? 0 : 1] + s * (ruim * 0.7 + (o.wijd || 0)), zoomY]);
        } else if (o.zoom < -0.5) {
          pts[pts.length - 1][1] = zoomY;
        }
      }
      const laatste = pts[pts.length - 1];
      pts[pts.length - 1] = hard(laatste);
      kanten[s] = pts;
    }
    return kanten;
  }
  // Halslijn van rechts naar links over de zichtkant. diep: hoe ver de hals zakt (voor), breed: extra opzij.
  function halslijn(A, o) {
    o = o || {};
    const nl = A.romp[0].l, nr = A.romp[0].r, hl = A.hals, br = o.breed || 0, kant = A.kant;
    let diep = kant === 'voor' ? (o.diep || 0) : kant === 'zij' ? (o.diep || 0) * 0.6 : Math.min(2, (o.diep || 0) * 0.15);
    const hoog = o.hoog || 0;
    const L = [nl[0] - br - 1.2, nl[1] - 3.4 - hoog], R = [nr[0] + br + 1.2, nr[1] - 3.4 - hoog];
    if (kant === 'zij') {
      const v = [hl[0] + 0.6, hl[1] + diep - hoog * 0.5];
      return [hard(R), lerpP(R, v, 0.55), hard(v), lerpP(v, L, 0.5), hard(L)];
    }
    const m = [hl[0], hl[1] + diep - hoog * 0.3];
    if (o.v && kant === 'voor') return [hard(R), lerpP(R, m, 0.5), hard(m), lerpP(m, L, 0.5), hard(L)];
    return [hard(R), [lerp(R[0], m[0], 0.55), lerp(R[1], m[1], 0.85)], m, [lerp(L[0], m[0], 0.55), lerp(L[1], m[1], 0.85)], hard(L)];
  }
  // Volledige omtrek: links omlaag, zoom, rechts omhoog, hals terug.
  function omtrek(A, kanten, hals, zoomBol) {
    const L = kanten[-1], R = kanten[1];
    const zl = L[L.length - 1], zr = R[R.length - 1];
    const zm = [(zl[0] + zr[0]) / 2, (zl[1] + zr[1]) / 2 + (zoomBol == null ? 1.4 : zoomBol)];
    const top = hals[hals.length - 1];
    return [top].concat(L, [zm], R.slice().reverse(), hals.slice(0, -1));
  }

  /* ================================================================ mouwen en armen ==== */
  // Zelfde profiel als het lichaam van de tekenlijst (M3-04), zodat een mouw precies om de arm valt.
  function armProfiel(A, extra, van, tot) {
    const L = A.armL || 1.08 * A.lw * (A.fig === 'v' ? 0.95 : 1);
    const basis = A.kant === 'zij'
      ? [[0, 10, 9.6], [0.3, 7.8, 8.6], [0.7, 6.6, 7.2], [1, 5.8, 5.6], [1.25, 6.8, 6.2], [1.6, 5.6, 5.0], [2, 4.2, 4.4], [2.2, 4.2, 4.4]]
      : [[0, 10.6, 7.4], [0.3, 8.6, 8.2], [0.7, 7.1, 7.1], [1, 5.9, 5.6], [1.22, 7.1, 6.1], [1.55, 6.0, 5.1], [2, 4.5, 4.1], [2.2, 4.5, 4.1]];
    const opS = (s) => {
      for (let i = 0; i < basis.length - 1; i++) {
        const [s0, a0, b0] = basis[i], [s1, a1, b1] = basis[i + 1];
        if (s >= s0 && s <= s1) { const t = (s - s0) / (s1 - s0); return [s, lerp(a0, a1, t) * L + extra, lerp(b0, b1, t) * L + extra]; }
      }
      const e = basis[basis.length - 1]; return [s, e[1] * L + extra, e[2] * L + extra];
    };
    const uit = [opS(van)];
    for (const [s] of basis) if (s > van && s < tot) uit.push(opS(s));
    uit.push(opS(tot));
    return uit;
  }
  const keten = (a) => [a.sh, a.elb, a.pols];
  const laagVan = (A, laag, ver) => (ver && A.kant === 'zij' ? laag + '-ver' : laag);

  // o: { tot (0..2,06), ruim, T, laag, soort:'kort'|'lang'|'jas'|'kap', mat, boord (rib), manchet, strepen [kleur], stuk (patroon),
  //      plooien (1 = gewoon, 1,5 = ruim), elleboog (tonen voor een elleboogstuk), knoop }
  function mouw(V, A, a, o, h) {
    const sg = a.sg, J = keten(a), lod = V.lod, mid = lod >= 1, hoog = lod >= 2, T = o.T;
    const tot = o.tot, ruim = o.ruim, soort = o.soort;
    const prof = armProfiel(A, ruim, 0, tot);
    if (soort === 'kort' || soort === 'kap') { const e = prof[prof.length - 1]; e[1] += 1.2; e[2] += 1.2; }
    const z2 = h.buisZijden ? h.buisZijden(J, prof, sg) : buisZijden(h, J, prof, sg);
    const zij = A.kant === 'zij';
    const kapB = [a.sh[0] + sg * (soort === 'jas' ? 10 : 9.4) * (zij ? 0.9 : 1), a.sh[1] - 2.4 - (zij ? 1.5 : 0)];
    const kapM = [a.sh[0] + sg * (zij ? 0 : 3), a.sh[1] - (zij ? 9.5 : 6.6) - (soort === 'jas' ? 0.6 : 0)];
    const kapI = zij ? [a.sh[0] - sg * 9, a.sh[1] - 3] : [a.sh[0] - sg * 5, a.sh[1] - 5];
    const AA = z2.A, B = z2.B, eind = langs(h, J, tot);
    const zoom = [hard(AA[AA.length - 1]), [eind.x, eind.y + 1.2], hard(B[B.length - 1])];
    const pts = [kapM, kapB].concat(AA.slice(1, -1), zoom, B.slice(1, -1).reverse(), [kapI]);
    const d = h.glad(pts, true);
    const grens = zij ? 0.2 : 0.42;
    const binnenZicht = B.map((p, i) => [p, prof[i][0]]).slice(1, -1).filter(([, s]) => s > grens).map(([p]) => p).reverse();
    const lijnD = h.glad([kapM, kapB].concat(AA.slice(1, -1), zoom, binnenZicht), false) + (zij ? h.glad([binnenZicht[binnenZicht.length - 1] || kapI, kapI, kapM], false) : '');
    const inn = [];
    if (o.stuk) for (const x of patroon(h, o.stuk, T, d, lod, { zaad: sg + 3 })) inn.push(x);
    const el = langs(h, J, 1), pl = o.plooien || 1;
    if (tot > 1) {
      // plooien bij de elleboog: de stof stuwt op aan de binnenkant, trekt aan de buitenkant (één bij midden, meer bij hoog)
      inn.push(h.S(h.glad([[el.x - sg * 5.5 * pl, el.y - 4], [el.x - sg * 1, el.y - 1.2], [el.x + sg * 3.5, el.y - 3.4]]), T.d, 1.1, 0.7));
      if (mid) inn.push(h.S(h.glad([[el.x - sg * 4.6 * pl, el.y + 3], [el.x, el.y + 4.8], [el.x + sg * 3.6, el.y + 2.2]]), T.s, 1, 0.6));
      if (mid) inn.push(h.S(h.glad([[el.x - sg * 4.6, el.y + 1.2], [el.x - sg * 1.5, el.y + 0.4]]), T.h, 0.8, 0.45));
      if (hoog) {
        const b1 = langs(h, J, 0.55), o1 = langs(h, J, 1.55);
        inn.push(h.S(h.glad([[b1.x - sg * 4, b1.y + 2], [b1.x, b1.y], [b1.x + sg * 3, b1.y + 2.6]]), T.s, 0.8, 0.5));
        inn.push(h.S(h.glad([[o1.x - sg * 3, o1.y - 2], [o1.x + sg * 0.5, o1.y - 3.5], [o1.x + sg * 3.4, o1.y - 1.6]]), T.s, 0.8, 0.45));
        // naad aan de achterkant van de mouw
        const n0 = langs(h, J, 0.3), n1 = langs(h, J, tot - 0.05);
        inn.push(h.S(h.glad([[n0.x + sg * 4, n0.y], [el.x + sg * 2.8, el.y], [n1.x + sg * 2.2, n1.y]]), T.d, 0.55, 0.45));
      }
      // manchet of boord
      const mb = (h.buisZijden || ((J2, P2, s2) => buisZijden(h, J2, P2, s2)))(J, armProfiel(A, ruim, tot - (o.boord ? 0.16 : 0.12), tot - 0.11), sg);
      const m0 = langs(h, J, tot - (o.boord ? 0.16 : 0.12));
      inn.push(h.S(h.glad([mb.A[0], [m0.x, m0.y + 1], mb.B[0]]), T.d, o.boord ? 1.2 : 0.9, 0.7));
      if (o.boord && mid) {
        for (let i = 1; i < 5; i++) { const q = langs(h, J, tot - 0.15 + i * 0.03); inn.push(h.S(h.glad([[q.x - 3.5, q.y - 0.6], [q.x - 3.5, q.y + 1.6]]), T.s, 0.5, 0.5)); }
      }
      if (o.manchet && o.knoop && mid) { const q = langs(h, J, tot - 0.06); inn.push(h.F(h.ellips(q.x + sg * 2.4, q.y, 0.8, 0.8), o.knoop, 0.9)); }
    } else {
      const mb = (h.buisZijden || ((J2, P2, s2) => buisZijden(h, J2, P2, s2)))(J, armProfiel(A, ruim + 1.2, tot - 0.07, tot - 0.06), sg);
      inn.push(h.S(h.glad([mb.A[0], [eind.x, eind.y - 0.3], mb.B[0]]), T.d, o.boord ? 1.4 : 0.9, 0.55));
      inn.push(h.S(h.glad([[a.sh[0] + sg * 3, a.sh[1] + 8], [a.sh[0] + sg * 5, a.sh[1] + 14], [a.sh[0] + sg * 4, a.sh[1] + 20]]), T.s, 0.9, 0.5));
    }
    if (o.strepen && tot > 0.6) {
      // drie strepen langs de buitenkant van de mouw (trainingsjack)
      for (const [i, dv] of [[0, -1.6], [1, 0], [2, 1.6]]) {
        const pts2 = [];
        for (let s = 0.08; s <= tot - 0.12; s += 0.25) { const q = langs(h, J, s), pr = armProfiel(A, ruim, s, s + 0.01)[0]; pts2.push([q.x + sg * (pr[1] - 2.2 + dv * 0.9) * (zij ? 0.2 : 1), q.y]); }
        if (i === 1 || mid) inn.push(h.S(h.glad(pts2), o.strepen, 1.05, 0.95));
      }
    }
    if (o.elleboog && tot > 1) {
      const p = langs(h, J, 1.02);
      inn.push(h.F(h.ellips(p.x + sg * (zij ? -1 : 2.2), p.y, 3.6, 5.6), o.elleboog.b, 0.95), h.S(h.ellips(p.x + sg * (zij ? -1 : 2.2), p.y, 3.2, 5.2), o.elleboog.d, 0.45, 0.7, { dash: [0.8, 0.8] }));
    }
    if (o.quilt && mid) {   // doorgestikte banen (dons)
      for (let s2 = 0.5; s2 < tot - 0.15; s2 += 0.34) {
        const q = buisZijden(h, J, armProfiel(A, ruim, s2, s2 + 0.01), sg);
        inn.push(h.S(h.glad([q.A[0], lerpP(q.A[0], q.B[0], 0.5).map((v, i) => v + (i ? 1.2 : 0)), q.B[0]]), T.d, 0.9, 0.65));
        if (hoog) inn.push(h.S(h.glad([add(q.A[0], 0, -2.6), add(lerpP(q.A[0], q.B[0], 0.5), 0, -1.8), add(q.B[0], 0, -2.6)]), T.h, 1.2, 0.3));
      }
    }
    if (o.zak && tot > 1 && mid) {   // mouwzak (bomber, tactisch)
      const p = langs(h, J, 0.45);
      const zd = h.pad().M(p.x - 3.4, p.y - 3).L(p.x + 3.4, p.y - 3).L(p.x + 3.2, p.y + 4).L(p.x - 3.2, p.y + 4).Z().d;
      inn.push(h.F(zd, T.s, 0.5), h.S(zd, T.d, 0.6, 0.7));
      if (hoog) inn.push(h.S(h.pad().M(p.x - 2.6, p.y - 1.4).L(p.x + 2.6, p.y - 1.4).d, o.zak === true ? T.d : o.zak, 0.6, 0.8, { dash: [0.6, 0.6] }));
    }
    // licht op de bovenarm aan de lichtkant, glans op glanzende stof
    const ba = langs(h, J, 0.35);
    inn.push(h.F(h.ellips(ba.x - 3, ba.y, 3, 9), T.h, sg < 0 ? 0.35 : 0.2));
    if (T.gl && (o.mat === 'leer' || o.mat === 'zijde' || o.mat === 'nylon' || o.mat === 'glans' || o.mat === 'rubber' || o.mat === 'metaal')) {
      const g0 = langs(h, J, 0.18), g1 = langs(h, J, o.mat === 'leer' ? 0.55 : Math.min(tot - 0.1, 0.8));
      inn.push(h.S(h.glad([[g0.x - 2.6, g0.y], [g1.x - 3.4, g1.y]]), T.gl, o.mat === 'leer' ? 1.5 : 2.2, o.mat === 'leer' ? 0.6 : 0.35));
      if (tot > 1.2) { const g2 = langs(h, J, 1.25), g3 = langs(h, J, 1.6); inn.push(h.S(h.glad([[g2.x - 2.2, g2.y], [g3.x - 2.4, g3.y]]), T.gl, 1.1, o.mat === 'leer' ? 0.45 : 0.25)); }
    }
    const L = licht(o.mat, { sx: sg < 0 ? 4.4 : 3.6, sy: 1.2, hx: 0.8, hy: 0.8, rw: sg < 0 && !zij ? 0 : 1.3 });
    V.vorm(laagVan(A, o.laag, a.ver), d, T, { sx: L.sx, sy: L.sy, hx: L.hx, hy: L.hy, rw: L.rw, lijnD, in: inn });
  }
  // Langs en buisZijden zoals in de tekenlijst (die geeft ze niet in _hulp mee).
  function langs(h, J, s) {
    const n = J.length - 1, i = Math.min(n - 1, Math.max(0, Math.floor(s))), t = s - i;
    const a = J[i], b = J[i + 1];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const blend = (j, w) => { const p = J[j], q = J[j + 1]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; dx = dx * (1 - w) + (q[0] - p[0]) / l * w * Math.hypot(dx, dy); dy = dy * (1 - w) + (q[1] - p[1]) / l * w * Math.hypot(b[0] - a[0], b[1] - a[1]); };
    if (t < 0.25 && i > 0) blend(i - 1, (0.25 - t) * 1.6);
    else if (t > 0.75 && i < n - 1) blend(i + 1, (t - 0.75) * 1.6);
    const l = Math.hypot(dx, dy) || 1;
    return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, ux: dx / l, uy: dy / l };
  }
  function buisZijden(h, J, prof, zijde) {
    const A = [], B = [];
    for (const [s, wb, wi] of prof) {
      const p = langs(h, J, s), nx = -p.uy * zijde, ny = p.ux * zijde;
      A.push([p.x - nx * wb, p.y - ny * wb]);
      B.push([p.x + nx * wi, p.y + ny * wi]);
    }
    return { A, B };
  }

  /* ================================================================ huid onder kleding ==== */
  function huidArm(V, A, a, c, van) {
    const h = K.hulp(c), sk = c.huid, sg = a.sg, J = keten(a), mid = V.lod >= 1;
    const z2 = buisZijden(h, J, armProfiel(A, 0, van, 2.06), sg);
    const d = h.glad(z2.A.concat(z2.B.slice().reverse()), true);
    const lijnD = h.glad(z2.A, false) + h.glad(z2.B.slice().reverse(), false);
    const el = langs(h, J, 1.02), bo = langs(h, J, 1.3);
    V.vorm(laagVan(A, 'armen', a.ver), d, sk, { sx: 2.8, sy: 0.6, hx: 1, hy: 0.4, rw: sg > 0 ? 1.1 : 0, lijnD, deel: 'huid', in: [
      h.S(h.glad([[el.x - sg * 3.6, el.y - 1], [el.x - sg * 1, el.y + 1.4], [el.x + sg * 1.8, el.y + 0.4]]), sk.s, 0.8, mid ? 0.6 : 0),
      h.F(h.ellips(bo.x + sg * 2.2, bo.y, 2.2, 6), sk.h, 0.28),
    ] });
  }
  // Romp in huid van de nek tot een niveau (onder een hemd, een diepe hals of een kort topje).
  function huidRomp(V, A, c, tot) {
    const h = K.hulp(c), sk = c.huid, hoog = V.lod >= 2;
    const ei = NIV.indexOf(tot || 'heup');
    const L = [], R = [];
    for (let i = 0; i <= ei; i++) { L.push(A.romp[i].l); R.push(A.romp[i].r); }
    const nl = A.romp[0].l, nr = A.romp[0].r;
    const top = [[nr[0], nr[1] - 6], [nl[0], nl[1] - 6]];
    const pts = [hard(top[1])].concat(L.slice(0, -1), [hard(L[L.length - 1]), hard(R[R.length - 1])], R.slice(0, -1).reverse(), [hard(top[0])]);
    const d = h.glad(pts, true);
    const inn = [];
    if (A.kant !== 'zij') {
      const m = op(A, 1.6, 0), sl = op(A, 1.3, -0.55), sr = op(A, 1.3, 0.55);
      if (A.kant === 'voor') {
        // sleutelbeenderen en borstschaduw
        inn.push(h.S(h.glad([sl, [lerp(sl[0], m[0], 0.6), m[1] - 1.5], add(m, -1.5, 0)]), sk.s, 0.9, 0.55), h.S(h.glad([sr, [lerp(sr[0], m[0], 0.6), m[1] - 1.5], add(m, 1.5, 0)]), sk.s, 0.9, 0.55));
        const b = op(A, 4.6, 0);
        inn.push(h.F(h.ellips(b[0] + 3, b[1] + 2, (nr[0] - nl[0]) * 1.1, 4), sk.s, A.borst ? 0.45 : 0.25));
        if (ei >= 6) {
          // buik: zachte schaduw onder de borst, de flanken donkerder, middenlijn en navel
          inn.push(h.F(h.glad([op(A, 5.1, -0.85), op(A, 5.3, 0), op(A, 5.1, 0.85), op(A, 5.8, 0.6), op(A, 5.7, -0.6)], true), sk.s, 0.45));
          inn.push(h.F(h.glad([op(A, 5.2, 0.62), op(A, 5.2, 1.05), op(A, 7, 1.05), op(A, 7, 0.7)], true), sk.s, 0.5));
          inn.push(h.F(h.glad([op(A, 5.2, -0.7), op(A, 5.2, -1.05), op(A, 7, -1.05), op(A, 7, -0.8)], true), sk.s, 0.28));
          inn.push(h.F(h.ellips(...op(A, 6, -0.35), 5, 7), sk.h, 0.3));
          if (V.lod >= 1) inn.push(h.S(h.glad([op(A, 5.5, 0.02), op(A, 6.3, 0.03)]), sk.s, 0.8, 0.5));
          const nv = op(A, 6.6, 0.05); inn.push(h.F(h.ellips(nv[0], nv[1], 0.9, 1.5), sk.d, 0.7));
        }
      } else {
        const r = op(A, 3.2, 0);
        inn.push(h.S(h.glad([op(A, 2.5, 0), r, op(A, 5.5, 0)]), sk.s, 0.9, 0.5));
        inn.push(h.F(h.ellips(...op(A, 3.4, 0.45), 6, 8), sk.s, 0.3));
      }
    }
    V.vorm('romp', d, sk, { sx: 3.5, sy: 1, hx: 1.2, hy: 0.6, rw: 1, in: inn, deel: 'huid' });
  }
  // Blote benen van t (langs het been) tot de enkel, onder een rok, jurk of korte broek.
  function huidBeen(V, A, c, van) {
    const h = K.hulp(c), sk = c.huid, mid = V.lod >= 1;
    for (const sg of [-1, 1]) {
      const b = A.been[sg], J = [b.heup, b.knie, b.enkel];
      const P = [];
      for (const t of [van, (van + 1) / 2, 0.9, 1, 1.3, 1.75, 2.06].filter((t, i, a) => t >= van && a.indexOf(t) === i)) {
        const w = beenHalf(A, t), wi = w * (A.kant === 'zij' ? 1 : 0.92);
        P.push([t, w, wi]);
      }
      const z2 = buisZijden(h, J, P, A.kant === 'zij' ? -1 : sg);
      const d = h.glad(z2.A.concat(z2.B.slice().reverse()), true);
      const kn = beenOp(b, 1), kt = beenOp(b, 1.3);
      V.vorm(laagVan(A, 'benen', b.ver), d, sk, { sx: 3, sy: 0.6, hx: 1, hy: 0.4, rw: sg > 0 ? 1 : 0.4, deel: 'huid',
        lijnD: h.glad(z2.A, false) + h.glad(z2.B.slice().reverse(), false), in: [
          h.S(h.glad([[kn[0] - 3, kn[1] + 1], [kn[0], kn[1] + 2.4], [kn[0] + 3, kn[1] + 1]]), sk.s, 0.8, mid ? 0.6 : 0),
          h.F(h.ellips(kt[0] - sg * 1.5, kt[1], 2.4, 7), sk.h, 0.3),
        ] });
    }
  }

  /* ================================================================ kleine onderdelen ==== */
  function knoop(h, p, r, T, lod) {
    const uit = [h.F(h.ellips(p[0], p[1], r, r), T.d, 0.95)];
    if (lod >= 1) uit.push(h.F(h.ellips(p[0] - r * 0.3, p[1] - r * 0.3, r * 0.45, r * 0.45), T.h, 0.8));
    return uit;
  }
  function rits(h, pts, T, lod, metaal) {
    const d = h.glad(pts);
    const uit = [h.S(d, T.d, 1.4, 0.75)];
    if (lod >= 1) uit.push(h.S(d, metaal || '#b9bdc4', lod >= 2 ? 0.7 : 0.5, 0.9, lod >= 2 ? { dash: [0.7, 0.6] } : null));
    return uit;
  }
  // Heeft de persoon een jas met mouwen aan (dan hoeven blote armen niet getekend)?
  const ZONDER_MOUW = { bodywarmer: 1, tacvest: 1, hesje: 1 };
  function jasMetMouw(c) { return (c.stukken || []).some((s) => s.plek === 'jas' && !s.bedekt && !ZONDER_MOUW[s.snit]); }
  function stukOp(c, plek) { return (c.stukken || []).find((s) => s.plek === plek && !s.bedekt) || null; }
  // Ingestopt: nette bovenstukken in een nette broek, rok of jurk (06 §3.7 regel `ingestopt`).
  const NETTE_TOP = { overhemd: 1, blouse: 1, col: 1, polo: 1 };
  const NETTE_ONDER = { pantalon: 1, wijd: 1, 'rok-koker': 1, 'rok-plooi': 1, skinny: 1 };
  function ingestopt(c) {
    const b = stukOp(c, 'bovenlijf'), o = stukOp(c, 'broek');
    return !!(b && o && NETTE_TOP[b.snit] && NETTE_ONDER[o.snit] && b.id !== 'werkshirt');
  }

  const K = { hulp, mat, tonen, licht, patroon, op, niv, NIV, onder, beenHalf, beenOp, beenT, romp, halslijn, omtrek, armProfiel, keten,
    laagVan, mouw, langs, buisZijden, huidArm, huidRomp, huidBeen, knoop, rits, jasMetMouw, stukOp, ingestopt, lerp, lerpP, klem, add, hard,
    GLANZEND };
  Snit.kleding = K;

  /* ================================================================ de familie shirt ==== */
  const P_SHIRT = {
    tee: { mouw: 'kort', hals: { diep: 0.6 }, ruim: 1.8, zoom: 15, boord: 'rond' },
    hemd: { mouw: 'geen', hals: { diep: 9, breed: 1.5 }, ruim: 0.5, zoom: 14, armsgat: true, taille: 1 },
    overhemd: { mouw: 'lang', hals: { diep: 0, hoog: 1 }, ruim: 2.2, zoom: 16, kraag: 'punt', knopen: 6, manchet: true },
    polo: { mouw: 'kort', hals: { diep: 0, hoog: 0.5 }, ruim: 1.9, zoom: 15, kraag: 'polo', knopen: 2, boordMouw: true },
    tacshirt: { mouw: 'lang', hals: { diep: 0.5, hoog: 2 }, ruim: 1.2, zoom: 13, kraag: 'staand', ritsHals: true, mouwZak: true, taille: 1 },
    blouse: { mouw: 'lang', hals: { diep: 10, v: true }, ruim: 2.4, zoom: 15, manchet: true, plooien: 1.4 },
    croptop: { mouw: 'kap', hals: { diep: 3, breed: 0.6 }, ruim: 0.3, zoomNiv: 'onderborst', zoom: 3, taille: 1 },
  };

  function shirt(V, A, stuk, c) {
    const h = K.hulp(c), P = Object.assign({}, P_SHIRT[stuk.snit]);
    const lod = V.lod, mid = lod >= 1, hoog = lod >= 2, kant = A.kant, zij = kant === 'zij', voor = kant === 'voor';
    const m = mat(stuk), T = tonen(h, stuk.c.c, m);
    const C2 = stuk.c2 ? tonen(h, stuk.c2.c, m) : null;
    const strik = stuk.id === 'strikblouse';
    if (strik) { P.hals = { diep: 1.5 }; }
    if (stuk.id === 'voetbal') { P.hals = { diep: 5, v: true }; P.ruim = 2.2; }
    const tuck = ingestopt(c) && (stuk.snit === 'overhemd' || stuk.snit === 'blouse' || stuk.snit === 'polo');
    if (tuck) P.zoom = -2;
    const bloot = !jasMetMouw(c);

    /* huid die het stuk laat zien */
    if (P.armsgat || (P.hals.diep > 5 && !strik)) huidRomp(V, A, c, P.zoomNiv === 'onderborst' ? 'heup' : 'onderborst');
    else if (P.zoomNiv) huidRomp(V, A, c, 'heup');
    if (bloot && (P.mouw === 'kort' || P.mouw === 'geen' || P.mouw === 'kap')) {
      for (const sg of [-1, 1]) huidArm(V, A, A.arm[sg], c, P.mouw === 'geen' ? 0.02 : 0.35);
    }

    /* romp */
    const kanten = romp(A, { ruim: P.ruim, zoom: P.zoom, zoomNiv: P.zoomNiv, armsgat: P.armsgat, taille: P.taille });
    const hals = halslijn(A, P.hals);
    const pts = omtrek(A, kanten, hals, tuck ? 0.4 : 1.4);
    const d = h.glad(pts, true);
    const inn = patroon(h, stuk, T, d, lod);
    if (stuk.id === 'designer' && mid) inn.push(...barok(h, d, C2 ? C2.b : '#c9a54a', lod));
    if (stuk.id === 'werkshirt' && mid) inn.push(...reflectie(h, A, kanten, lod));
    plooienRomp(h, A, kanten, T, inn, lod, { tuck, ruim: P.ruim, glans: T.gl && (m === 'zijde') ? T.gl : null, borst: A.borst, plooien: P.plooien });
    // halsboord, knoopsluiting, zak, naden
    const hl = h.glad(hals, false);
    if (P.boord === 'rond' || stuk.snit === 'croptop' || stuk.snit === 'hemd' || stuk.id === 'voetbal') {
      const bc = stuk.id === 'voetbal' ? (h.L_van(stuk.c.c) > 0.6 ? '#1f2a44' : '#f2f0ea') : T.d;
      inn.push(h.S(hl, bc, stuk.id === 'voetbal' ? 3 : 2.6, stuk.id === 'voetbal' ? 0.95 : 0.4));
      if (mid) inn.push(h.S(h.verschuif(hl, 0, 1.5), T.h, 0.6, 0.35));
    } else inn.push(h.S(hl, T.d, 1.6, 0.4));
    if (P.armsgat && mid) for (const s of [-1, 1]) inn.push(h.S(h.glad(kanten[s].slice(0, 3)), T.d, 1.4, 0.4));
    if (stuk.snit === 'hemd' && hoog) {
      let rb = ''; const bb = h.omhulsel(d);
      for (let x = bb[0]; x < bb[2]; x += 1.6) rb += 'M' + h.r1(x) + ' ' + h.r1(bb[1]) + 'L' + h.r1(x) + ' ' + h.r1(bb[3]);
      inn.unshift(h.S(rb, T.s, 0.35, 0.35));
    }
    if (stuk.snit === 'polo' && hoog && kant !== 'zij') {   // piqué: fijne stipjes als gestippelde rijen (één pad)
      let pq = ''; const bb = h.omhulsel(d);
      for (let y = bb[1], r = 0; y < bb[3]; y += 1.8, r++) pq += 'M' + h.r1(bb[0] + (r % 2) * 0.9) + ' ' + h.r1(y) + 'L' + h.r1(bb[2]) + ' ' + h.r1(y);
      inn.unshift(h.S(pq, T.s, 0.5, 0.35, { dash: [0.3, 1.5] }));
    }
    if (P.knopen && kant !== 'achter') {
      const n = tuck ? Math.min(P.knopen, 5) : P.knopen, tEind = P.knopen > 3 ? 7.3 : 2.6;
      const u = zij ? 0.93 : 0;
      const top = zij ? A.hals : A.hals, lijnPts = [];
      for (let i = 0; i <= 6; i++) lijnPts.push(op(A, lerp(0.8, P.knopen > 3 ? 7.4 : 2.9, i / 6), u));
      lijnPts[0] = [top[0] + (zij ? 0 : 0), top[1] + 0.5];
      if (!zij) { inn.push(h.S(h.glad(lijnPts.map((p) => add(p, 1.6, 0))), T.d, 0.8, 0.6)); if (mid) inn.push(h.S(h.glad(lijnPts.map((p) => add(p, -1.6, 0))), T.s, 0.6, 0.45)); }
      if (mid) for (let i = 0; i < n; i++) { const p = op(A, lerp(1.4, tEind, i / Math.max(1, n - 1)), u); inn.push(...knoop(h, p, 0.75, P.kraag === 'polo' ? T : { d: '#e8e4da', h: '#ffffff' }, lod)); }
    }
    if (stuk.snit === 'overhemd' && kant === 'voor' && mid) {   // borstzak (werkshirt twee met klep)
      for (const s of stuk.id === 'werkshirt' ? [-1, 1] : [-1]) {
        const p = op(A, 3.7, s * 0.45), w = 5.2, hz = 6.4;
        const zd = h.pad().M(p[0] - w / 2, p[1]).L(p[0] + w / 2, p[1]).L(p[0] + w / 2, p[1] + hz - 1).L(p[0], p[1] + hz).L(p[0] - w / 2, p[1] + hz - 1).Z().d;
        inn.push(h.S(zd, T.d, 0.7, 0.6), h.F(h.pad().M(p[0] - w / 2, p[1]).L(p[0] + w / 2, p[1]).L(p[0] + w / 2, p[1] + 1).L(p[0] - w / 2, p[1] + 1).Z().d, T.s, 0.6));
        if (stuk.id === 'werkshirt') inn.push(h.F(h.pad().M(p[0] - w / 2 - 0.3, p[1] - 0.5).L(p[0] + w / 2 + 0.3, p[1] - 0.5).L(p[0] + w / 2 + 0.3, p[1] + 2.4).L(p[0], p[1] + 3).L(p[0] - w / 2 - 0.3, p[1] + 2.4).Z().d, T.s, 0.8));
      }
    }
    if (stuk.snit === 'overhemd' && kant === 'achter' && mid) {   // pas (yoke) en middenplooi op de rug
      inn.push(h.S(h.glad([op(A, 2.1, -0.95), op(A, 2.25, 0), op(A, 2.1, 0.95)]), T.d, 0.8, 0.55));
      inn.push(h.S(h.glad([op(A, 2.3, 0), op(A, 3.4, 0.02)]), T.s, 1, 0.5));
    }
    if (stuk.id === 'voetbal') inn.push(...rugnummer(h, A, T, lod));
    if (stuk.snit === 'tacshirt' && mid) {   // raglannaden en een donkerder romppaneel
      for (const s of [-1, 1]) inn.push(h.S(h.glad([op(A, 0.4, s * 0.9), op(A, 2.4, s * 0.86), op(A, 3.4, s * 0.98)]), T.d, 0.9, 0.6));
      if (kant === 'voor') inn.push(h.S(h.glad([A.hals, op(A, 2.6, 0)]), T.d, 1.2, 0.8), h.S(h.glad([add(A.hals, 0.6, 0), add(op(A, 2.6, 0), 0.6, 0)]), '#b9bdc4', 0.6, 0.8, { dash: [0.6, 0.6] }));
    }
    if (zij && mid) inn.push(h.S(h.glad([op(A, 3.2, -0.05), op(A, 5, -0.08), op(A, 7, -0.05), add(op(A, 7, -0.05), 0, Math.max(0, P.zoom) + 1)]), T.d, 0.7, 0.5));   // zijnaad
    const L = licht(m, { sx: 6.5, sy: 2.2, hx: 1.8, hy: 1.2, rw: 1.5 });
    V.vorm('bovenlijf', d, T, { sx: L.sx, sy: L.sy, hx: L.hx, hy: L.hy, rw: L.rw, in: inn });

    /* kraag en strik */
    if (P.kraag) kraag(V, A, h, T, P.kraag, lod);
    if (strik) strikje(V, A, h, T, lod);

    /* mouwen */
    if (P.mouw !== 'geen') {
      const tot = P.mouw === 'lang' ? 2.03 : P.mouw === 'kap' ? 0.3 : 0.55;
      for (const sg of [-1, 1]) {
        mouw(V, A, A.arm[sg], { tot, ruim: P.mouw === 'kap' ? 0.8 : P.mouw === 'lang' ? 1.7 + (P.plooien ? 0.6 : 0) : 1.7, T, laag: 'mouwen', soort: P.mouw === 'lang' ? 'lang' : 'kort',
          mat: m, boord: P.boordMouw || stuk.snit === 'polo', manchet: P.manchet, knoop: '#e8e4da', stuk, zak: P.mouwZak ? T.d : null, plooien: P.plooien }, h);
      }
    }
  }

  function plooienRomp(h, A, kanten, T, inn, lod, o) {
    const mid = lod >= 1, hoog = lod >= 2, kant = A.kant, gew = A.gew || 1;
    // oksels en de schaduw van de armen op de romp (rechts dieper: daar valt geen licht)
    if (kant !== 'zij') inn.push(h.F(h.ellips(...op(A, 4.1, -0.86), 4, 10), T.d, 0.35), h.F(h.ellips(...op(A, 4.1, 0.86), 4.5, 11), T.d, 0.5));
    if (kant === 'voor') {
      if (o.borst) {
        const l = op(A, 4.6, -0.82), r = op(A, 4.6, 0.82), m = op(A, 5.05, 0), b = o.borst;
        inn.push(h.F(h.glad([l, [lerp(l[0], m[0], 0.5), m[1] + 3 * b], m, [lerp(r[0], m[0], 0.5), m[1] + 3 * b], r, [lerp(r[0], m[0], 0.5), m[1] + 5.5 * b], [m[0], m[1] + 3], [lerp(l[0], m[0], 0.5), m[1] + 5.5 * b]], true), T.s, 0.42));
        inn.push(h.F(h.ellips(...op(A, 4.1, -0.38), 7, 4.5), T.h, 0.35));
      } else {
        inn.push(h.S(h.glad([op(A, 4.6, -0.7), op(A, 4.8, -0.25), op(A, 4.65, -0.03)]), T.s, 1, 0.4));
        inn.push(h.S(h.glad([op(A, 4.65, 0.03), op(A, 4.8, 0.25), op(A, 4.6, 0.7)]), T.s, 1, 0.5));
        inn.push(h.F(h.ellips(...op(A, 3.7, -0.4), 8, 5), T.h, 0.3));
      }
      // trekplooien van de hoge heup naar de borst (gewicht op één been), dieper bij ruime stof
      const hx = op(A, 6.4, gew * 0.86), pl = o.plooien || 1;
      inn.push(h.S(h.glad([hx, op(A, 5.8, gew * 0.55), op(A, 5.1, gew * 0.22)]), T.s, 1.3 * pl, 0.65));
      inn.push(h.S(h.glad([op(A, 6.9, gew * 0.9), op(A, 6.6, gew * 0.5), op(A, 6.4, gew * 0.15)]), T.s, 1.1, 0.55));
      if (mid) inn.push(h.S(h.glad([op(A, 6.2, gew * 0.78), op(A, 5.75, gew * 0.48), op(A, 5.35, gew * 0.25)]), T.h, 0.8, 0.35));
      // schaduw van hals en kin op de borst
      inn.push(h.F(h.ellips(A.hals[0] + 3, A.hals[1] + 3, 10, 3.4), T.s, 0.4));
      // slagschaduw van de armen op de zijkant
      inn.push(h.F(h.glad([op(A, 3.6, 0.75), op(A, 3.6, 1.1), op(A, 6.8, 1.12), op(A, 6.8, 0.86), op(A, 5, 0.74)], true), T.d, 0.32));
      inn.push(h.F(h.glad([op(A, 4, -0.8), op(A, 4, -1.1), op(A, 6.8, -1.1), op(A, 6.8, -0.92)], true), T.s, 0.35));
    } else if (kant === 'achter') {
      // schouderbladen, ruggengraat-plooi, plooien in de onderrug
      inn.push(h.F(h.ellips(...op(A, 3.3, -0.42), 7, 5), T.h, 0.32), h.F(h.ellips(...op(A, 3.4, 0.42), 7, 5), T.s, 0.3));
      inn.push(h.S(h.glad([op(A, 3.8, 0), op(A, 5.5, 0.02), op(A, 6.4, 0)]), T.s, 1, 0.45));
      inn.push(h.S(h.glad([op(A, 6.3, -0.8), op(A, 6.55, -0.35), op(A, 6.45, 0)]), T.s, 1, 0.5));
      inn.push(h.S(h.glad([op(A, 6.45, 0.05), op(A, 6.6, 0.45), op(A, 6.3, 0.85)]), T.s, 1, 0.55));
      inn.push(h.F(h.glad([op(A, 3.6, 0.75), op(A, 3.6, 1.1), op(A, 6.8, 1.12), op(A, 6.8, 0.86)], true), T.d, 0.3));
    } else {
      // zij: licht op de borst, schaduw op de rug onder het schouderblad en in de taille
      inn.push(h.F(h.ellips(...op(A, 3.8, 0.55), 6, 9), T.h, 0.3));
      inn.push(h.F(h.ellips(...op(A, 5.8, -0.5), 6, 10), T.s, 0.35));
      inn.push(h.S(h.glad([op(A, 6.2, -0.92), op(A, 6.5, -0.5), op(A, 6.3, -0.15)]), T.s, 1, 0.5));
      if (o.borst) inn.push(h.F(h.glad([op(A, 4.6, 0.55), op(A, 5.05, 0.98), op(A, 5.3, 0.6)], true), T.s, 0.45));
    }
    // zoom: zachte plooien; ingestopt: bloesplooien boven de band
    const zl = kanten[-1][kanten[-1].length - 1], zr = kanten[1][kanten[1].length - 1];
    if (o.tuck) {
      for (const f of [0.18, 0.4, 0.62, 0.84]) { const p = lerpP(zl, zr, f); inn.push(h.S(h.glad([[p[0] - 1, p[1] - 9], [p[0] + 0.6, p[1] - 4], [p[0], p[1]]]), T.s, 0.9, 0.5)); }
      inn.push(h.F(h.glad([add(zl, 0, -4), add(zr, 0, -4), zr, zl], true), T.s, 0.3));
    } else {
      const a = lerpP(zl, zr, 0.12), b = lerpP(zl, zr, 0.62);
      inn.push(h.S(h.glad([[a[0], a[1] - 2], [a[0] + 4, a[1] - 6], [a[0] + 9, a[1] - 1]]), T.s, 0.9, 0.5));
      inn.push(h.S(h.glad([[b[0], b[1] - 1], [b[0] + 4, b[1] - 7], [b[0] + 10, b[1] - 2]]), T.s, 0.9, 0.5));
      if (hoog) inn.push(h.S(h.glad([add(zl, 1, -1.6), add(lerpP(zl, zr, 0.5), 0, 0), add(zr, -1, -1.6)]), T.d, 0.6, 0.45));   // zoomnaad
    }
    if (o.glans) {   // zijde: lange zachte glansbanen
      inn.push(h.S(h.glad([op(A, 3.2, -0.55), op(A, 4.6, -0.48), op(A, 6.5, -0.6)]), o.glans, 2.4, 0.35));
      inn.push(h.S(h.glad([op(A, 4.6, 0.2), op(A, 6, 0.3)]), o.glans, 1.4, 0.3));
    }
  }

  // Kraag van een overhemd (punt), polo (plat gebreid) of staand (tactisch, trainingsjack).
  function kraag(V, A, h, T, soort, lod) {
    const kant = A.kant, mid = lod >= 1;
    const nl = A.romp[0].l, nr = A.romp[0].r;
    if (kant === 'voor') {
      for (const s of [-1, 1]) {
        const n = s < 0 ? nl : nr, x = (v) => A.hals[0] + s * v;
        const w = Math.abs(n[0] - A.hals[0]);
        let pts;
        if (soort === 'staand') pts = [hard([n[0] + s * 1.4, n[1] - 7]), [n[0] + s * 2.2, n[1] - 1], hard([x(1), A.hals[1] + 0.5]), hard([x(0.6), A.hals[1] - 4.5])];
        else pts = [hard([n[0] + s * 0.8, n[1] - 6.6]), [n[0] + s * 3.6, n[1] - 1], hard([x(w * 0.25 + (soort === 'polo' ? 2.5 : 4)), A.hals[1] + (soort === 'polo' ? 6 : 8.5)]), [x(0.8), A.hals[1] + 2.4], hard([x(0.2), A.hals[1] - 1]), [x(w * 0.5), n[1] - 2.4]];
        const kd = h.glad(pts, true);
        V.vorm('kraag', kd, T, { sx: 1.2, sy: 1, hx: 0.8, hy: 0.6, rw: s > 0 ? 0.8 : 0, lw: 1.2, in: [h.F(h.glad([pts[0], pts[1], add(pts[pts.length - 1], 0, 1.5)], true), T.d, 0.35)] });
      }
      if (soort !== 'staand' && mid) {   // schaduw in de hals tussen de kraagpunten
        V.vlak('kraag', h.glad([add(nl, 1, -5), add(A.hals, 0, -1), add(nr, -1, -5)], true), T.d, 0.25);
      }
    } else {
      const zij = kant === 'zij';
      const l = zij ? nl : nl, r = nr;
      const hoog = soort === 'staand' ? 6.5 : 5.2;
      const pts = zij
        ? [hard([l[0] - 1.6, l[1] - hoog - 1]), [lerp(l[0], r[0], 0.5), l[1] - hoog + 0.5], hard([r[0] + 0.6, r[1] - hoog + 1.5]), hard([A.hals[0] + 1.6, A.hals[1] + (soort === 'staand' ? -0.5 : 4)]), [lerp(l[0], A.hals[0], 0.5), A.hals[1] - 2], hard([l[0] - 2, l[1] + 1.5])]
        : [hard([l[0] - 1.8, l[1] - 1]), [lerp(l[0], r[0], 0.5), l[1] - hoog], hard([r[0] + 1.8, r[1] - 1]), [r[0] + 0.6, r[1] + 2.4], [lerp(l[0], r[0], 0.5), A.hals[1] + 2.8], [l[0] - 0.6, l[1] + 2.4]];
      const kd = h.glad(pts, true);
      V.vorm('kraag', kd, T, { sx: 1.5, sy: 1.2, hx: 0.8, hy: 0.6, rw: 0.8, lw: 1.2, in: mid ? [h.S(h.glad([add(pts[0], 0.6, 2), [lerp(l[0], r[0], 0.5), (zij ? l[1] - hoog + 2.5 : l[1] - hoog + 2.4)], add(pts[2], -0.6, 2)]), T.d, 0.6, 0.5)] : [] });
    }
  }
  function strikje(V, A, h, T, lod) {
    if (A.kant === 'achter') return;
    const p = A.kant === 'zij' ? add(A.hals, 1.5, 1) : add(A.hals, 0, 1.5);
    const lus = (s) => h.glad([p, [p[0] + s * 4, p[1] - 4], [p[0] + s * 7.5, p[1] - 1.5], [p[0] + s * 6.5, p[1] + 2.6], [p[0] + s * 2, p[1] + 1]], true);
    const sl = (s) => h.glad([add(p, s * 0.6, 1), [p[0] + s * 3, p[1] + 9], [p[0] + s * 5.6, p[1] + 15], [p[0] + s * 3.4, p[1] + 15.6], [p[0] + s * 1.6, p[1] + 9]], true);
    for (const s of A.kant === 'zij' ? [1] : [-1, 1]) {
      V.vorm('kraag', sl(s), T, { sx: 1, sy: 0.8, hx: 0.6, hy: 0.4, rw: 0.6, lw: 1 });
      V.vorm('kraag', lus(s), T, { sx: 1.4, sy: 1, hx: 0.7, hy: 0.5, rw: 0.7, lw: 1.1, in: lod >= 1 ? [h.S(h.glad([add(p, s * 2, 0), [p[0] + s * 5, p[1] - 1]]), T.s, 0.6, 0.6)] : [] });
    }
    V.vorm('kraag', h.ellips(p[0], p[1], 1.8, 2), T, { sx: 0.6, sy: 0.4, hx: 0.4, hy: 0.3, rw: 0, lw: 1 });
  }
  // Barokprint (Casa Bruno): krullen in goud.
  function barok(h, d, kleur, lod) {
    const bb = h.omhulsel(d), st = lod >= 2 ? 14 : 20;
    let s = '';
    for (let y = bb[1] + 4, r = 0; y < bb[3]; y += st, r++) {
      for (let x = bb[0] + (r % 2) * st / 2; x < bb[2]; x += st) {
        const q = st * 0.28;
        s += 'M' + h.r1(x - q) + ' ' + h.r1(y) + 'c' + h.r1(0) + ' ' + h.r1(-q) + ' ' + h.r1(q * 1.4) + ' ' + h.r1(-q) + ' ' + h.r1(q) + ' ' + h.r1(0)
          + 'c' + h.r1(-0.4 * q) + ' ' + h.r1(0.6 * q) + ' ' + h.r1(-0.9 * q) + ' ' + h.r1(0.2 * q) + ' ' + h.r1(-0.6 * q) + ' ' + h.r1(-0.3 * q)
          + 'M' + h.r1(x + q) + ' ' + h.r1(y) + 'c' + h.r1(0) + ' ' + h.r1(q) + ' ' + h.r1(-q * 1.4) + ' ' + h.r1(q) + ' ' + h.r1(-q) + ' ' + h.r1(0)
          + 'M' + h.r1(x) + ' ' + h.r1(y - q * 1.6) + 'l0 ' + h.r1(q * 3.2);
      }
    }
    // relatieve opdrachten mogen niet in een pad dat de tekenlijst verschuift: maak ze absoluut
    return [h.S(absoluut(s), kleur, 0.7, 0.85)];
  }
  // Zet een pad met m/l/c (relatief) om naar absolute M/L/C (de tekenlijst verschuift paden als x,y-paren).
  function absoluut(d) {
    let x = 0, y = 0, uit = '';
    const re = /([MmLlCcQq])([^MmLlCcQqZz]*)/g;
    let m;
    while ((m = re.exec(d))) {
      const op2 = m[1], g = (m[2].match(/-?\d*\.?\d+(?:e-?\d+)?/g) || []).map(Number);
      const rel = op2 === op2.toLowerCase(), O = op2.toUpperCase(), n = O === 'C' ? 6 : O === 'Q' ? 4 : 2;
      for (let i = 0; i + n <= g.length; i += n) {
        const p = g.slice(i, i + n);
        if (rel) for (let j = 0; j < n; j++) p[j] += j % 2 ? y : x;
        uit += O + p.map((v) => Math.round(v * 10) / 10).join(' ');
        x = p[n - 2]; y = p[n - 1];
      }
    }
    return uit;
  }
  K.absoluut = absoluut;
  // Reflectiestrepen (werkkleding): twee banden over de romp.
  function reflectie(h, A, kanten, lod) {
    const uit = [];
    for (const t of [4.7, 6.3]) {
      const a = op(A, t, -1.2), b = op(A, t, 1.2), w = 1.8;
      const d = h.pad().M(a[0], a[1] - w).L(b[0], b[1] - w).L(b[0], b[1] + w).L(a[0], a[1] + w).Z().d;
      uit.push(h.F(d, '#c9ccd0', 0.95));
      if (lod >= 2) uit.push(h.S(h.pad().M(a[0], a[1] - w * 0.4).L(b[0], b[1] - w * 0.4).d, '#ffffff', 0.5, 0.6));
    }
    return uit;
  }
  K.reflectie = reflectie;
  // Rugnummer 10 (voetbalshirt), in blokcijfers; voor een klein clubschild.
  function rugnummer(h, A, T, lod) {
    if (lod < 1) return [];
    const kl = h.L_van(T.b) > 0.6 ? '#1f2a44' : '#f2f0ea';
    if (A.kant === 'voor') { const p = op(A, 3.8, -0.42); return [h.F(h.glad([add(p, -2, -2.4), add(p, 2, -2.4), add(p, 2, 1), add(p, 0, 3), add(p, -2, 1)], true), kl, 0.9)]; }
    if (A.kant !== 'achter') return [];
    const m = op(A, 4.2, 0), hz = 15, b = 5.5, w = 2.1;
    const een = h.pad().M(m[0] - b - 3, m[1] - hz / 2 + 2).L(m[0] - b + w - 3, m[1] - hz / 2).L(m[0] - b + w - 3, m[1] + hz / 2).L(m[0] - b - 3, m[1] + hz / 2).Z().d;
    const nul = h.ellips(m[0] + 3.2, m[1], b * 0.62 - w / 2, hz / 2 - w / 2);
    return [h.F(een, kl, 0.95), h.S(nul, kl, w, 0.95)];
  }

  Object.assign(K, { plooienRomp, kraag, strikje, barok, rugnummer });
  Snit.zet('shirt', { snitten: Object.keys(P_SHIRT), teken: shirt, P: P_SHIRT });
  if (NODE) module.exports = { teken: shirt, P: P_SHIRT, K };
}(typeof globalThis !== 'undefined' ? globalThis : this));
