/* Persoon: houdingen (M3-04; ontwerp 06 v2 §2.1 "houdingen zijn hoektabellen per gewricht", STIJL.md §1).
 *
 * Eén skelet in drie dimensies, zodat elke houding vanzelf ook van opzij en van achteren klopt. Deze module rekent alleen
 * gewrichten uit; tekenen doet persoon-lijst.js. Geen DOM.
 *
 *   Houding.skelet(maten, {houding, fase, kant, gew}) → { j: {naam: [x, y, d]}, j3, romp(t), hoofd, ... }   (zie onder)
 *   Houding.NAMEN       de kiesbare houdingen: rust, zakken, armen, duim, recht, breed
 *   Houding.CYCLI       lopen en rennen: 8 beelden, fase 0..7 (of een breuk daartussen)
 *
 * Assen: X naar de eigen linkerhand van de persoon, Y omhoog, Z naar voren (de neus). Vloer Y = 0, midden X = 0. Eenheden
 * zijn die van de tekenlijst (1 = 5 mm). Aanzicht: 'voor' (kijkt naar je), 'zij' (kijkt naar rechts, je ziet zijn linkerkant),
 * 'achter'. Projectie: scherm-x = cx + X (voor), cx + Z (zij), cx − X (achter); scherm-y = vloer − Y; d = diepte naar de
 * kijker (groter = dichterbij), alleen voor de volgorde van ledematen.
 *
 * Kanten van ledematen heten 1 (eigen links, X+) en −1 (eigen rechts). In het vooraanzicht is 1 dus rechts op het scherm.
 *
 * Een houding is een tabel: bekken (verschuiving, kanteling, draaiing), romp (tegenkanteling, draai, buiging), hoofd
 * (kanteling, draai, kin), voeten als doelpunt op de vloer (benen rekenen we terug met twee botten), polsen als doelpunt of
 * als hoeken (hangende arm), en per hand een vorm: 'los', 'zak', 'riem', 'grijp', 'onder', 'vuist'. Een cyclus (lopen,
 * rennen) geeft per beeld hoeken in plaats van doelen; de voet die het laagst staat, komt op de vloer.
 */
(function (wortel) {
  'use strict';

  const NODE = typeof module === 'object' && module && module.exports;
  const RAD = Math.PI / 180;
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------------------------------------------------------------- kleine vectorhulp ---- */
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  // Draaiing als matrix (rijen). rol om Z (positief tilt de linkerkant omhoog), gier om Y (positief draait de neus naar
  // links), buig om X (positief buigt voorover).
  function mat(rol, gier, buig) {
    const r = rol * RAD, g = gier * RAD, b = buig * RAD;
    const cr = Math.cos(r), sr = Math.sin(r), cg = Math.cos(g), sg = Math.sin(g), cb = Math.cos(b), sb = Math.sin(b);
    // R = Ry(g) · Rz(r) · Rx(b)
    const Rz = [[cr, -sr, 0], [sr, cr, 0], [0, 0, 1]];
    const Rx = [[1, 0, 0], [0, cb, -sb], [0, sb, cb]];
    const Ry = [[cg, 0, sg], [0, 1, 0], [-sg, 0, cg]];
    return mm(Ry, mm(Rz, Rx));
  }
  function mm(A, B) {
    const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i][j] = A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j];
    return C;
  }
  const mv = (M, v) => [M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2], M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2], M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2]];
  // Richting uit twee hoeken: φ naar voren (vanaf recht omlaag), α naar buiten (zijde 1 of −1).
  function richting(phi, alfa, zijde) {
    const p = phi * RAD, a = alfa * RAD;
    return [zijde * Math.sin(a), -Math.cos(a) * Math.cos(p), Math.cos(a) * Math.sin(p)];
  }
  // Twee botten: van a naar doel, met de knie of elleboog naar `pool`.
  function tweeBotten(a, doel, l1, l2, pool) {
    let v = sub(doel, a); let d = len(v);
    const max = (l1 + l2) * 0.999, min = Math.abs(l1 - l2) + 0.01;
    if (d > max) { v = mul(norm(v), max); d = max; } else if (d < min) { v = mul(norm(v), min); d = min; }
    const u = mul(v, 1 / d);
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    let p = sub(pool, mul(u, dot(pool, u)));
    if (len(p) < 1e-6) p = [0, 0, 1];
    p = norm(p);
    const mid = add(add(a, mul(u, x)), mul(p, h));
    return { mid, eind: add(a, v) };
  }

  /* ---------------------------------------------------------------- houdingen ---- */
  // Hoeken in graden. `gew` is de standkant (1 of −1); waarden met `g` worden ermee vermenigvuldigd.
  // voet: [x vanaf het midden (naar buiten +), z naar voren, teen naar buiten in graden, hiel omhoog]
  // pols: {doel: [x naar buiten, y vanaf de schouder, z naar voren], pool: [x, y, z]} of {hang: [φ, α], el: buiging}
  const HOUDINGEN = {
    // Gewicht op één been: bekken 5 opzij en schuin, schouders tegen, hoofd iets gedraaid en de kin omhoog.
    rust: {
      bekken: { x: 6, rol: 6, gier: -6 }, romp: { rol: -9, gier: 10, buig: -2.5 }, hoofd: { rol: 3, gier: -7, knik: 4 },
      stand: { voet: [-1, -1, 12, 0] }, vrij: { voet: [33, 10, 30, 0], knie: 1.8 },
      arm: { stand: { hang: [-6, 13], el: 22, binnen: 20, hand: 'los' }, vrij: { hang: [8, 15], el: 30, binnen: 26, hand: 'los' } },
    },
    // Handen in de zakken: ellebogen iets naar achteren en opzij, schouders een tikje op.
    zakken: {
      bekken: { x: 4, rol: 4.2, gier: -6 }, romp: { rol: -6, gier: 10, buig: -3 }, hoofd: { rol: 2, gier: -10, knik: 5 },
      stand: { voet: [2, 0, 10, 0] }, vrij: { voet: [26, 10, 28, 0], knie: 1.5 },
      arm: { stand: { zak: true, hand: 'zak' }, vrij: { zak: true, hand: 'zak' } }, schouderOp: 2,
    },
    // Armen over elkaar, breed op twee benen, kin omhoog.
    armen: {
      bekken: { x: 1.8, rol: 1.6, gier: -4 }, romp: { rol: -2.4, gier: 7, buig: -4 }, hoofd: { rol: 2.5, gier: -9, knik: 6 },
      stand: { voet: [13, 0, 12, 0] }, vrij: { voet: [16, 3, 18, 0], knie: 0.4 },
      arm: { stand: { kruis: 'boven', hand: 'onder' }, vrij: { kruis: 'onder', hand: 'grijp' } },
    },
    // Duim achter de riem: ellebogen naar buiten, borst vooruit.
    duim: {
      bekken: { x: 4.4, rol: 4.5, gier: -4 }, romp: { rol: -6.5, gier: 8, buig: -4 }, hoofd: { rol: 3.5, gier: -6, knik: 5 },
      stand: { voet: [2, 0, 12, 0] }, vrij: { voet: [26, 9, 28, 0], knie: 1.5 },
      arm: { stand: { riem: true, hand: 'riem' }, vrij: { riem: true, hand: 'riem' } },
    },
    // Paspop van de winkel (stijlregel 8: alleen hier symmetrisch).
    recht: {
      bekken: { x: 0, rol: 0, gier: 0 }, romp: { rol: 0, gier: 0, buig: 0 }, hoofd: { rol: 0, gier: 0, knik: 0 },
      stand: { voet: [10, 0, 8, 0] }, vrij: { voet: [10, 0, 8, 0], knie: 0 },
      arm: { stand: { hang: [0, 7], el: 8, binnen: 8, hand: 'los' }, vrij: { hang: [0, 7], el: 8, binnen: 8, hand: 'los' } },
    },
    // Breed: beide benen dragen, voeten ver uit elkaar, armen los van het lijf.
    breed: {
      bekken: { x: 0, rol: 0.6, gier: -3 }, romp: { rol: -0.6, gier: 5, buig: -3 }, hoofd: { rol: 1.5, gier: -6, knik: 5 },
      stand: { voet: [21, 0, 16, 0] }, vrij: { voet: [21, 2, 18, 0], knie: 0.3 },
      arm: { stand: { hang: [4, 17], el: 24, binnen: 22, hand: 'vuist' }, vrij: { hang: [4, 17], el: 24, binnen: 22, hand: 'vuist' } },
    },
  };
  const NAMEN = Object.keys(HOUDINGEN);
  // Wat het model kent (lijf.houding: recht, los, breed) naar een houding hier.
  const VAN_MODEL = { los: 'rust', recht: 'recht', breed: 'breed', zakken: 'zakken', armen: 'armen', riem: 'duim' };

  // Cycli (advies 06-06 §3.2, bijgesteld): per beeld de dij (φ, + naar voren), de knie (buiging), de voet (+ teen omhoog),
  // de bovenarm (φ) en de elleboog (buiging). De andere kant loopt een halve cyclus achter. `zweef` tilt het lijf van de vloer.
  const CYCLI = {
    lopen: {
      dij: [24, 18, 4, -10, -16, -6, 14, 26], knie: [4, 14, 6, 4, 22, 58, 52, 14], voet: [16, 0, -2, -10, -24, -6, 4, 14],
      arm: [-20, -15, -3, 12, 20, 15, 3, -12], el: [12, 14, 18, 28, 32, 26, 18, 13],
      buig: 4, bekkenGier: 7, rompGier: -9, bekkenRol: 3, zweef: [0, 0, 0, 0, 0, 0, 0, 0],
    },
    rennen: {
      dij: [38, 20, -6, -26, -32, -6, 30, 48], knie: [24, 34, 18, 16, 50, 104, 112, 62], voet: [12, -6, -14, -36, -50, -10, 8, 16],
      arm: [-46, -34, -8, 18, 30, 20, 0, -28], el: [78, 84, 92, 96, 98, 94, 86, 80],
      buig: 12, bekkenGier: 9, rompGier: -13, bekkenRol: 4, zweef: [2, 0, 0, 3, 6, 4, 0, 1],
    },
  };
  const uitTabel = (tab, f) => { const n = tab.length, i = Math.floor(f) % n, t = f - Math.floor(f); return lerp(tab[(i + n) % n], tab[(i + 1) % n], t); };

  /* ---------------------------------------------------------------- het skelet ---- */
  // m: maten in eenheden (uit persoon-lijst): {yEn, yKn, yHeupG, yBekken, yS, yNek, yKin, yKruin, yE, yW, HW, SW, voet, hand, enkelH}
  function skelet(m, o) {
    o = o || {};
    const kant = o.kant || 'voor', gew = o.gew === -1 ? -1 : 1;
    const cyc = CYCLI[o.houding] ? CYCLI[o.houding] : null;
    const H = cyc ? null : (HOUDINGEN[o.houding] || HOUDINGEN[VAN_MODEL[o.houding]] || HOUDINGEN.rust);
    const f = cyc ? ((+o.fase || 0) % 8 + 8) % 8 : 0;
    // rustmaten
    const bY = m.yBekken, hipX = m.HW * 0.5, sX = m.SW - 9.5;
    const dij = m.yHeupG - m.yKn, scheen = m.yKn - m.yEn, boArm = m.yS - m.yE, onArm = m.yE - m.yW;
    const enkelH = m.yEn;
    // hoeken van bekken, romp en hoofd
    let Pb, Pr, Ph;
    if (cyc) {
      const s = Math.sin((f / 8) * 2 * Math.PI);
      Pb = { x: 0, rol: cyc.bekkenRol * Math.sin((f / 8) * 4 * Math.PI), gier: cyc.bekkenGier * s, buig: 0 };
      Pr = { rol: 0, gier: cyc.rompGier * s, buig: cyc.buig };
      Ph = { rol: 0, gier: -cyc.rompGier * s * 0.4 - cyc.bekkenGier * s * 0.6, knik: 2 - cyc.buig * 0.6 };
    } else {
      Pb = { x: H.bekken.x * gew, rol: H.bekken.rol * gew, gier: (H.bekken.gier || 0) * gew, buig: 0 };
      Pr = { rol: H.romp.rol * gew, gier: H.romp.gier * gew, buig: H.romp.buig };
      Ph = { rol: H.hoofd.rol * gew, gier: H.hoofd.gier * gew, knik: H.hoofd.knik };
    }
    const Rb = mat(Pb.rol, Pb.gier, Pb.buig);
    const Rr = mat(Pb.rol + Pr.rol, Pb.gier + Pr.gier, Pb.buig + Pr.buig);
    const Rh = mat(Pb.rol + Pr.rol + Ph.rol, Pb.gier + Pr.gier + Ph.gier, Pb.buig + Pr.buig - Ph.knik);
    let B = [Pb.x, bY, 0];
    // romp: draaiing per hoogte (0 = bekken, 1 = borst en hoger), zodat de zij buigt in plaats van knikt
    const tRomp = (y) => Math.max(0, Math.min(1, (y - (bY - 4)) / ((m.yS - 18) - (bY - 4))));
    const MATS = [];
    for (let i = 0; i <= 8; i++) { const t = i / 8; MATS.push(mat(Pb.rol + Pr.rol * t, Pb.gier + Pr.gier * t, Pb.buig + Pr.buig * t)); }
    const rompMat = (y) => { const t = tRomp(y) * 8, i = Math.min(7, Math.floor(t)), u = t - i; const A = MATS[i], C = MATS[i + 1]; return A.map((r, a) => r.map((v, b) => lerp(v, C[a][b], u))); };
    // punt van de romp in rust (x, y boven de vloer, z naar voren) naar de wereld
    const romp = (p) => add(B, mv(rompMat(p[1]), [p[0], p[1] - bY, p[2]]));

    const j3 = {};
    j3.bekken = B.slice();
    j3.nek = romp([0, m.yNek, 0]);
    j3.borst = romp([0, m.yS - 16, 6]);
    const schouderOp = H && H.schouderOp ? H.schouderOp : 0;
    for (const z of [1, -1]) {
      j3['heup' + z] = add(B, mv(Rb, [z * hipX, m.yHeupG - bY, 0]));
      j3['schouder' + z] = romp([z * sX, m.yS - 4 + schouderOp, -1]);
    }
    /* benen */
    const voetL = m.voet;
    const benen = {};
    for (const z of [1, -1]) {
      const heup = j3['heup' + z];
      let knie, enkel, teenRicht, hielOp = 0;
      if (cyc) {
        const fz = z === 1 ? f : f + 4;          // de linkerkant (naar de kijker in het zijaanzicht) loopt voorop
        const th = uitTabel(cyc.dij, fz), kn = uitTabel(cyc.knie, fz), vt = uitTabel(cyc.voet, fz);
        const d1 = mv(Rb, richting(th, 1.5, z));
        knie = add(heup, mul(d1, dij));
        const d2 = mv(Rb, richting(th - kn, 0.5, z));
        enkel = add(knie, mul(d2, scheen));
        const vh = (th - kn + 90 + vt) * RAD;          // voet haaks op het scheenbeen, plus de enkelhoek
        teenRicht = norm(mv(Rb, [z * 0.12, -Math.cos(vh), Math.sin(vh)]));
      } else {
        const def = (z === gew) ? H.stand : H.vrij;
        const [vx, vz, uit] = def.voet;
        const doel = [B[0] * 0.15 + z * vx, enkelH, vz];
        // knie naar voren en iets naar buiten; de vrije knie buigt duidelijker
        const pool = mv(Rb, [z * (0.25 + (def.knie || 0) * 0.15), 0, 1]);
        const r = tweeBotten(heup, doel, dij, scheen, pool);
        knie = r.mid; enkel = r.eind;
        // vrije been: knie iets verder naar voren door kortere reikwijdte
        if (z !== gew && def.knie) {
          const r2 = tweeBotten(heup, add(doel, [0, 2.4 * def.knie, 0]), dij, scheen, pool);
          knie = r2.mid; enkel = r2.eind; hielOp = 2.4 * def.knie;
        }
        const g = (uit * z) * RAD;
        teenRicht = [Math.sin(g), 0, Math.cos(g)];
      }
      benen[z] = { heup, knie, enkel, teenRicht, hielOp };
    }
    // voeten: hiel en teen (voor de vloer en het tekenen)
    const voetPunten = (b) => {
      const v = b.teenRicht, up = [0, 1, 0];
      const hiel = add(add(b.enkel, mul(v, -voetL * 0.22)), mul(up, -enkelH + 1));
      const bal = add(add(b.enkel, mul(v, voetL * 0.55)), mul(up, -enkelH + 1));
      const teen = add(add(b.enkel, mul(v, voetL * 0.78)), mul(up, -enkelH + 3));
      return { hiel, bal, teen };
    };
    // op de vloer: het laagste punt van beide voeten raakt de grond (lopen: vanzelf op en neer)
    let laagst = Infinity;
    for (const z of [1, -1]) { const vp = voetPunten(benen[z]); laagst = Math.min(laagst, vp.hiel[1], vp.bal[1]); }
    const dy = -laagst + (cyc ? uitTabel(cyc.zweef, f) : 0);
    const schuif = (p) => [p[0], p[1] + dy, p[2]];
    for (const nm of Object.keys(j3)) j3[nm] = schuif(j3[nm]);
    B = j3.bekken;
    for (const z of [1, -1]) {
      const b = benen[z];
      b.heup = schuif(b.heup); b.knie = schuif(b.knie); b.enkel = schuif(b.enkel);
      const vp = voetPunten(b);
      Object.assign(j3, { ['knie' + z]: b.knie, ['enkel' + z]: b.enkel, ['hiel' + z]: vp.hiel, ['bal' + z]: vp.bal, ['teen' + z]: vp.teen });
      j3['heup' + z] = b.heup;
    }
    const romp2 = romp;          // B is nu verschoven, dus romp() staat al op de vloer

    /* armen */
    const armen = {};
    for (const z of [1, -1]) {
      const sh = j3['schouder' + z];
      let elb, pols, handRicht, handVorm = 'los';
      if (cyc) {
        const fz = z === 1 ? f + 4 : f;          // arm tegen het been in
        const a = uitTabel(cyc.arm, fz), e = uitTabel(cyc.el, fz);
        const d1 = mv(Rr, richting(a, 7, z));
        elb = add(sh, mul(d1, boArm));
        const d2 = mv(Rr, richting(a + e, 4, z));
        pols = add(elb, mul(d2, onArm));
        handRicht = norm(mv(Rr, richting(a + e + 8, 2, z)));
        handVorm = e > 60 ? 'vuist' : 'los';
      } else {
        const def = (z === gew) ? H.arm.stand : H.arm.vrij;
        handVorm = def.hand;
        if (def.hang) {
          const d1 = mv(Rr, richting(def.hang[0], def.hang[1], z));
          elb = add(sh, mul(d1, boArm));
          const d2 = mv(Rr, richting(def.hang[0] + def.el * 0.45, def.hang[1] - def.binnen, z));
          pols = add(elb, mul(d2, onArm));
          handRicht = norm(mv(Rr, richting(def.hang[0] + def.el * 0.45 + 10, def.hang[1] - def.binnen - 10, z)));
        } else {
          let doel, pool;
          if (def.zak) {
            // pols net in de voorzak (de hand verdwijnt erin)
            doel = romp([z * (m.HW * 0.66), m.yHeupG - 2, 9]);
            pool = mv(Rr, [z * 1, -0.1, -0.75]);
          } else if (def.riem) {
            doel = romp([z * (m.HW * 0.5), bY + 9, 12]);
            pool = mv(Rr, [z * 1, 0, -0.45]);
          } else {
            // armen over elkaar: de pols bij de andere elleboog, de bovenste arm iets hoger en verder naar voren
            const boven = def.kruis === 'boven';
            doel = romp([-z * (sX - 10), m.yE + (boven ? 13 : 7), boven ? 22 : 16]);
            pool = mv(Rr, [z * 0.7, -1, -0.15]);
          }
          const r = tweeBotten(sh, doel, boArm, onArm, pool);
          elb = r.mid; pols = r.eind;
          handRicht = norm(sub(pols, elb));
          if (def.kruis) handRicht = norm(mv(Rr, [-z * 0.55, -0.45, -0.7]));
          if (def.riem) handRicht = norm(add(mv(Rr, [z * 0.15, -1, 0.25]), [0, 0, 0]));
          if (def.zak) handRicht = norm(mv(Rr, [z * 0.1, -1, 0.15]));
        }
      }
      armen[z] = { sh, elb, pols, handRicht, handVorm };
      Object.assign(j3, { ['elleboog' + z]: elb, ['pols' + z]: pols });
      j3['hand' + z] = add(pols, mul(handRicht, m.hand * 0.55));
    }

    /* hoofd */
    const nek = j3.nek;
    const hoofdMidden = add(nek, mv(Rh, [0, (m.yKruin + m.yKin) / 2 - m.yNek, 2]));
    j3.hoofd = hoofdMidden;
    j3.kin = add(nek, mv(Rh, [0, m.yKin - m.yNek, 8]));
    j3.kruin = add(nek, mv(Rh, [0, m.yKruin - m.yNek, 0]));

    /* projectie */
    const cx = m.cx, vloer = m.vloer;
    const proj = kant === 'zij' ? (p) => [cx + p[2], vloer - p[1], p[0]]
      : kant === 'achter' ? (p) => [cx - p[0], vloer - p[1], -p[2]]
        : (p) => [cx + p[0], vloer - p[1], p[2]];
    // schermcoördinaten in rust (zoals je de romp tekent) → wereld in rust
    const naarRust = kant === 'zij' ? (x, y) => [0, vloer - y, x - cx]
      : kant === 'achter' ? (x, y) => [cx - x, vloer - y, 0] : (x, y) => [x - cx, vloer - y, 0];
    const j = {};
    for (const nm of Object.keys(j3)) j[nm] = proj(j3[nm]);
    // hoeken op het scherm: kanteling van de schouders, het bekken en het hoofd (in graden, met de klok mee positief)
    const tekenRol = (R) => {
      const v = mv(R, [1, 0, 0]);
      const p = kant === 'zij' ? null : kant === 'achter' ? [v[0], v[1]] : [v[0], -v[1]];   // achter: de lokale x is de eigen rechterkant
      return p ? Math.atan2(p[1], p[0]) / RAD : 0;
    };
    const tekenBuig = (R) => { const v = mv(R, [0, 1, 0]); return Math.atan2(v[2], v[1]) / RAD; };
    const draaiG = Pb.gier + Pr.gier + Ph.gier;
    return {
      kant, gew, cyclus: !!cyc, fase: f, j, j3, proj,
      // romppunt in schermcoördinaten van de rust (voor, zij of achter) → scherm in houding
      warp: (x, y, z) => { const r = naarRust(x, y); if (z) { if (kant === 'zij') r[0] += z; else r[2] += kant === 'achter' ? -z : z; } return proj(romp2(r)); },
      armen, benen,
      rolSchouder: tekenRol(Rr), rolBekken: tekenRol(Rb), rolHoofd: tekenRol(Rh),
      buigRomp: tekenBuig(Rr), buigHoofd: tekenBuig(Rh), buigBekken: tekenBuig(Rb),
      // draai van het gezicht in eenheden (positief: naar rechts op het scherm in het vooraanzicht)
      draai: Math.sin(draaiG * RAD) * 11 * (kant === 'achter' ? -1 : 1),
      gierRomp: Pb.gier + Pr.gier, gierBekken: Pb.gier,
      dy,
    };
  }

  const uit = { skelet, HOUDINGEN, NAMEN, VAN_MODEL, CYCLI, richting, tweeBotten, mat, mv };
  if (NODE) module.exports = uit;
  else { const P = ((wortel.OW = wortel.OW || {}).Persoon = wortel.OW.Persoon || {}); P.houding = uit; }
}(typeof globalThis !== 'undefined' ? globalThis : this));
