/* De man: het lichaam, de ankers, de houdingen en de volgorde van tekenen (PC5, 18 december).
 *
 * ANKERS (eenheden: hoofd 100, man 750, x = 0 midden, y = 0 kruin, y = 750 vloer). OW.Man.ankers(trap, kant, houding, fase)
 * geeft per naam [x, y]; paren hebben .l (zijn links: van voren rechts op het scherm, van opzij de nabije kant) en .r.
 * `b` geeft halve breedtes. In een houding liggen armen en benen waar de houding ze zet (wereld); `a.rust` zijn de ankers
 * in rust (daar tekent de romp tegen, in een assenstelsel dat de man voor je draait).
 *
 * Houdingen (opties.houding, met opties.fase 0..7 voor cycli): recht (standaard), zakken (handen in de zakken), lopen, rennen
 * (8 beelden), sp-sluipen, sp-bukken, sp-grijpen (2), sp-springen (2), sp-vallen (4), sp-juichen, sp-juichen2, sp-balen,
 * sp-balen2. Dezelfde namen als de sprites van het oude personage (persoon-sprites.js), zodat geen spel hoeft te veranderen.
 * Stand: stevig en recht, voeten op schouderbreedte, gewicht in het midden. In beweging: armen tegen de benen in, het
 * gewicht zakt op het standbeen, de voet die staat blijft op de vloer.
 */
(function (wortel) {
  'use strict';
  const Man = wortel.OW.Man;
  const { mix, donker, glad, ellips, lijnPad, zachtVlak, zachtLijn, vorm, grondschaduw, tonen } = Man.k;
  const RAD = Math.PI / 180;
  const VOET_VOOR = [1.28, 1.14];   // schoenen van voren: breder en hoger dan de snit ze tekent

  /* ================================================================ ankers in rust ==== */
  function rustAnkers(L, kant) {
    const sh = L.schouder, v = L.val;
    const paar = (x, y) => ({ l: [x, y], r: [-x, y] });
    const a = {
      kant: kant === 'zij' ? 'zij' : kant === 'achter' ? 'achter' : 'voor', L,
      kruin: [0, 0], voorhoofd: [0, 24], oog: paar(15, 49.5), oor: paar(38, 68), neus: [0, 70], mond: [0, 80.6], kin: [0, 101],
      nek: [0, 122 + v * 0.5], nekZij: paar(L.nek + 1, 108),
      schouder: paar(sh - 17, 140 + v), oksel: paar(L.borst - 3, 206), borst: [0, 196],
      // armen iets van het lijf (rugspieren), benen als twee zuilen, hielen op heupbreedte, tenen iets naar buiten
      elleboog: paar(L.taille + 28 + L.buik * 4, 296), pols: paar(L.heup + 14 + L.buik * 3, 398), knokkel: paar(L.heup + 15 + L.buik * 3, 430), vinger: paar(L.heup + 15 + L.buik * 3, 444),
      taille: [0, 322], heup: paar(L.heup * 0.6, 382), kruis: [0, 396],
      knie: paar(L.heup * 0.6 + 10, 562), enkel: paar(L.heup * 0.6 + 13, 718), zool: paar(L.heup * 0.6 + 17, 750), teen: paar(L.heup * 0.6 + 30, 748),
    };
    a.b = { nek: L.nek, schouder: sh, borst: L.borst, taille: L.taille, heup: L.heup, bovenarm: 18.5 + L.buik * 1.2, onderarm: 16, pols: 11, dij: 35 + L.buik * 2, kuit: 21, enkel: 12 };
    if (a.kant === 'zij') {
      // van opzij, hij kijkt naar links: x is de diepte (voor = kleiner). De verre kant (.r) ligt iets naar achter.
      // een paar is ook zelf een punt (de nabije kant), zodat [x, y] van opzij blijft werken
      const zp = (x, y, d) => { const p = [x, y]; p.l = [x, y]; p.r = [x + (d == null ? 5 : d), y]; return p; };
      Object.assign(a, {
        kruin: [4, 0], voorhoofd: [-30, 24], oog: zp(-29, 49.5, 0), oor: zp(10, 60, 0), neus: [-40, 66], mond: [-34, 80.6], kin: [-27, 100],
        nek: [2, 122], nekZij: zp(2, 108, 0), schouder: zp(6 + v * 0.6, 142 + v), borst: [-30 - L.buik * 2, 196], oksel: zp(6, 206),
        elleboog: zp(10, 300), pols: zp(0, 404), knokkel: zp(-2, 444), vinger: zp(-4, 466),
        taille: [-2, 322], heup: zp(4, 382, 6), kruis: [2, 396], knie: zp(-2, 562, 6), enkel: zp(6, 718, 6), zool: zp(-4, 750, 6), teen: zp(-34, 748, 6),
      });
    }
    return a;
  }

  /* ================================================================ houdingen ==== */
  // Per been: dij (graden van de loodlijn, + = naar voren), knie (buiging, ≥ 0), voet (stand van de voet t.o.v. de vloer, + = tenen op).
  // Per arm: arm (+ = naar voren), el (buiging, + = onderarm naar voren), uit (van voren: zijwaarts omhoog), hand (vorm).
  // Romp: buig (voorover), op (omhoog, eenheden), kop (hoofd, + = kin op), zak (handen in de zakken).
  const sin = Math.sin, cos = Math.cos, TAU = Math.PI * 2;
  const pos = (v) => Math.max(0, v);
  function been(dij, knie, voet) { return { dij, knie, voet }; }
  function arm(a, el, hand, uit) { return { arm: a, el, hand: hand || 'los', uit: uit || 0 }; }
  function gang(f, o) {
    const r = {};
    for (const [k, ps] of [['l', f / 8 * TAU], ['r', f / 8 * TAU + Math.PI]]) {
      const dij = o.dij * sin(ps) + (o.dij0 || 0);
      const knie = (o.knie0 || 6) + o.knie * Math.pow(pos(cos(ps + 0.55)), 1.3);
      r[k] = been(dij, knie, o.voet * sin(ps) - (o.af || 0) * pos(-sin(ps)) * pos(cos(ps)) * 2);
      // de arm aan dezelfde kant zwaait tegen het been in
      r['a' + k] = arm(-o.arm * sin(ps) + (o.arm0 || 0), (o.el0 || 12) + (o.el || 0) * pos(-sin(ps)), o.hand || 'los');
    }
    return { l: r.l, r: r.r, al: r.al, ar: r.ar, buig: o.buig || 0, op: (o.op || 0) * pos(-cos(2 * f / 8 * TAU)), kop: o.kop || 0 };
  }
  const RUST = { l: been(0, 0, 0), r: been(0, 0, 0), al: null, ar: null, buig: 0, op: 0, kop: 0 };
  const HOUDING = {
    recht: () => RUST,
    rust: () => RUST,
    zakken: () => Object.assign({}, RUST, { zak: true }),
    armen: () => Object.assign({}, RUST, { armen: true }),
    lopen: (f) => gang(f, { dij: 22, knie: 40, voet: 12, af: 8, arm: 20, el: 14, el0: 10, buig: 3, op: 0 }),
    rennen: (f) => gang(f, { dij: 42, dij0: 8, knie: 92, knie0: 14, voet: 10, af: 14, arm: 42, arm0: 4, el: 20, el0: 78, hand: 'vuist', buig: 12, op: 12 }),
    'sp-sluipen': (f) => gang(f, { dij: 14, dij0: 34, knie: 26, knie0: 56, voet: 6, arm: 8, arm0: 34, el0: 62, buig: 22, kop: 10 }),
    'sp-bukken': () => ({ l: been(96, 128, 6), r: been(70, 132, -8), al: arm(46, 62), ar: arm(30, 70), buig: 32, op: 0, kop: 18 }),
    'sp-grijpen': (f) => (f ? { l: been(26, 18, 2), r: been(-18, 12, -6), al: arm(70, 72, 'vuist'), ar: arm(-20, 40), buig: 12, op: 0, kop: 4 }
      : { l: been(30, 22, 4), r: been(-22, 14, -8), al: arm(84, 6, 'grijp'), ar: arm(-28, 34), buig: 12, op: 0, kop: 6 }),
    'sp-springen': (f) => (f ? { l: been(28, 46, -18), r: been(-14, 34, -26), al: arm(150, 22, 'vuist'), ar: arm(128, 30, 'vuist'), buig: 4, op: 34, lucht: true, kop: -4 }
      : { l: been(52, 84, 0), r: been(44, 88, -6), al: arm(-34, 40), ar: arm(-40, 36), buig: 16, op: 0, kop: 6 }),
    'sp-vallen': (f) => [
      { l: been(8, 10, 2), r: been(-36, 64, -20), al: arm(96, 26, 'grijp'), ar: arm(64, 34, 'grijp'), buig: 14 },
      { l: been(14, 18, 0), r: been(-44, 76, -24), al: arm(118, 18, 'grijp'), ar: arm(92, 22, 'grijp'), buig: 14 },
      { l: been(6, 14, -10), r: been(-30, 58, -18), al: arm(150, 12, 'grijp'), ar: arm(134, 16, 'grijp'), buig: 14 },
      { l: been(0, 8, -16), r: been(-10, 30, -20), al: arm(170, 8, 'grijp'), ar: arm(160, 10, 'grijp'), buig: 14 },
    ][Math.max(0, Math.min(3, f | 0))],
    'sp-juichen': () => ({ l: been(0, 4, 0), r: been(0, 4, 0), al: arm(10, 30, 'vuist', 140), ar: arm(10, 30, 'vuist', 140), buig: -4, op: 0, kop: 10 }),
    'sp-juichen2': () => ({ l: been(0, 2, 0), r: been(0, 2, 0), al: arm(6, 12, 'vuist', 162), ar: arm(6, 12, 'vuist', 162), buig: -6, op: 0, kop: 12 }),
    'sp-balen': () => ({ l: been(0, 4, 0), r: been(0, 4, 0), zak: true, buig: 8, op: 0, kop: -16, val: 4 }),
    'sp-balen2': () => ({ l: been(0, 6, 0), r: been(0, 6, 0), al: arm(55, -100, 'los', 135), ar: arm(55, -100, 'los', 135), buig: 6, op: 0, kop: -12 }),
  };
  HOUDING.duim = HOUDING.recht; HOUDING.breed = HOUDING.recht;
  const HOUDINGEN = Object.keys(HOUDING);
  function houdingVan(naam, fase) {
    const f = HOUDING[naam] || HOUDING.recht;
    return f(Math.round(fase || 0) % 8);
  }

  const len = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
  const draai = (p, om, h) => { const c = cos(h), s = sin(h), x = p[0] - om[0], y = p[1] - om[1]; return [om[0] + x * c - y * s, om[1] + x * s + y * c]; };

  /* Ankers in een houding. a.rust = de rust-ankers; a.romp = { om, hoek, dy } (hoe de man de romp draait en verschuift). */
  function ankers(trap, kant, houding, fase) {
    const L = typeof trap === 'object' ? trap : Man.LEEFTIJD[Math.max(0, Math.min(4, trap | 0))];
    const r = rustAnkers(L, kant);
    const h = houdingVan(houding || 'recht', fase);
    if (h === RUST && !houding) { r.rust = r; r.romp = { om: [0, 0], hoek: 0, dy: 0 }; r.handVorm = { l: 'vuist', r: 'vuist' }; r.voetHoek = { l: 0, r: 0 }; r.hand = paar(r.knokkel.l, r.knokkel.r, r.kant === 'zij'); return vingers(r); }
    const a = Object.assign({}, r);
    for (const k of ['schouder', 'elleboog', 'pols', 'knokkel', 'vinger', 'heup', 'knie', 'enkel', 'zool', 'teen', 'oksel']) a[k] = paar(r[k].l.slice(), r[k].r.slice(), r.kant === 'zij');
    a.rust = r;
    a.handVorm = { l: 'los', r: 'los' };
    a.voetHoek = { l: 0, r: 0 };
    const zij = r.kant === 'zij';
    const buig = (zij ? h.buig || 0 : 0) * RAD;
    const om = zij ? [4, 382] : [0, 382];
    // benen
    const LT = len(r.heup.l, r.knie.l), LS = len(r.knie.l, r.enkel.l);
    let laagste = -Infinity;
    for (const k of ['l', 'r']) {
      const B = h[k] || been(0, 0, 0), H = r.heup[k], s = k === 'l' ? 1 : -1;
      if (zij) {
        const t1 = B.dij * RAD, t2 = (B.dij - B.knie) * RAD;
        const K = [H[0] - LT * sin(t1), H[1] + LT * cos(t1)];
        const A = [K[0] - LS * sin(t2), K[1] + LS * cos(t2)];
        const vh = (B.voet || 0) * RAD;
        a.knie[k] = K; a.enkel[k] = A; a.voetHoek[k] = vh;
        const voet = (dx, dy) => [A[0] + (dx * cos(vh) - dy * sin(vh)), A[1] + (dx * sin(vh) + dy * cos(vh))];
        a.zool[k] = voet(-10, 32); a.teen[k] = voet(-40, 30);
        laagste = Math.max(laagste, voet(20, 32)[1], voet(-46, 32)[1]);
      } else {
        // van voren: naar voren zwaaien verkort het been (perspectief); de knie buigt zichtbaar naar buiten
        const t1 = B.dij * RAD, t2 = (B.dij - B.knie) * RAD;
        const K = [r.knie[k][0] + s * B.knie * 0.06, H[1] + (r.knie[k][1] - H[1]) * Math.max(0.35, cos(t1))];
        const A = [r.enkel[k][0] + s * B.knie * 0.02, K[1] + LS * Math.max(0.3, cos(t2))];
        a.knie[k] = K; a.enkel[k] = A;
        a.zool[k] = [r.zool[k][0], A[1] + 32]; a.teen[k] = [r.teen[k][0], A[1] + 30];
        laagste = Math.max(laagste, A[1] + 32);
      }
    }
    const dy = (h.lucht ? 0 : 750 - laagste) - (h.op || 0);
    for (const k of ['l', 'r']) for (const n of ['heup', 'knie', 'enkel', 'zool', 'teen']) a[n][k] = [a[n][k][0], a[n][k][1] + dy];
    a.romp = { om, hoek: -buig, dy, kop: (h.kop || 0) * RAD };
    const T = (p) => { const q = buig ? draai(p, om, -buig) : p; return [q[0], q[1] + dy]; };
    for (const n of ['kruin', 'voorhoofd', 'neus', 'mond', 'kin', 'nek', 'borst', 'taille', 'kruis']) a[n] = T(r[n]);
    for (const n of ['oog', 'oor', 'nekZij', 'oksel']) a[n] = paar(T(r[n].l), T(r[n].r), zij);
    // armen
    const LU = len(r.schouder.l, r.elleboog.l), LF = len(r.elleboog.l, r.pols.l), LH = 32;
    for (const k of ['l', 'r']) {
      const s = k === 'l' ? 1 : -1, S = T(r.schouder[k].map((v, i) => (i === 1 ? v + (h.val || 0) : v)));
      a.schouder[k] = S;
      const A = h['a' + k];
      if (h.armen) {
        // armen over elkaar: de onderarmen dwars voor de borst, de vuisten bij de andere elleboog; zijn linkerarm ligt boven
        if (zij) { a.elleboog[k] = T([k === 'l' ? 8 : 14, 286]); a.pols[k] = T([k === 'l' ? -44 - L.buik * 10 : -40 - L.buik * 10, k === 'l' ? 252 : 262]); }
        // van voren: zijn linkeronderarm ligt boven en zijn hand grijpt de rechterbovenarm; de rechteronderarm ligt lager en zijn
        // hand verdwijnt onder de linkerbovenarm
        else if (k === 'l') { a.elleboog[k] = T([L.borst + 12 + L.buik * 4, 280]); a.pols[k] = T([-(L.borst - 4), 246]); }
        else { a.elleboog[k] = T([-(L.borst + 12 + L.buik * 4), 300]); a.pols[k] = T([L.borst - 22, 290]); }
        a.handVorm[k] = k === 'l' ? 'houd' : 'zak';
      } else if (h.zak || !A) {
        if (h.zak) {
          // handen in de zakken: de pols bij de heup, de elleboog iets naar buiten en naar achter
          if (zij) { a.elleboog[k] = T([14, 296]); a.pols[k] = T([-2, 388]); }
          else { a.elleboog[k] = T([s * (L.taille + 24 + L.buik * 4), 292]); a.pols[k] = T([s * (L.heup + 2 + L.buik * 3), 392]); }
          a.handVorm[k] = 'zak';
        } else { a.elleboog[k] = T(r.elleboog[k]); a.pols[k] = T(r.pols[k]); a.handVorm[k] = 'vuist'; }
      } else if (zij) {
        const t1 = A.arm * RAD + buig, t2 = (A.arm + A.el) * RAD + buig;
        const E = [S[0] - LU * sin(t1), S[1] + LU * cos(t1)];
        a.elleboog[k] = E; a.pols[k] = [E[0] - LF * sin(t2), E[1] + LF * cos(t2)];
        a.handVorm[k] = A.hand;
      } else {
        // van voren: uit = zijwaarts omhoog (in het beeldvlak), arm = naar voren (verkort), el = de onderarm buigt naar binnen
        const a0 = Math.atan2(r.elleboog.l[0] - r.schouder.l[0], r.elleboog.l[1] - r.schouder.l[1]);
        const t1 = a0 + (A.uit || 0) * RAD;
        const kort = Math.max(0.3, Math.abs(cos(A.arm * RAD)));
        const E = [S[0] + s * LU * kort * sin(t1), S[1] + LU * kort * cos(t1) * (cos(A.arm * RAD) < 0 ? 1 : 1)];
        const t2 = t1 - (A.el || 0) * RAD * (A.uit ? 1 : 0.35);
        const kort2 = Math.max(0.35, Math.abs(cos((A.arm + (A.uit ? 0 : A.el)) * RAD)));
        a.elleboog[k] = E; a.pols[k] = [E[0] + s * LF * kort2 * sin(t2), E[1] + LF * kort2 * cos(t2)];
        a.handVorm[k] = A.hand;
      }
      const W = a.pols[k], E = a.elleboog[k], u = [(W[0] - E[0]) / (len(E, W) || 1), (W[1] - E[1]) / (len(E, W) || 1)];
      a.knokkel[k] = [W[0] + u[0] * LH, W[1] + u[1] * LH]; a.vinger[k] = [W[0] + u[0] * (LH + 14), W[1] + u[1] * (LH + 14)];
    }
    // van opzij: elk paar wijst ook zelf naar de nabije kant
    if (zij) for (const n of ['schouder', 'elleboog', 'pols', 'knokkel', 'vinger', 'heup', 'knie', 'enkel', 'zool', 'teen']) a[n] = paar(a[n].l, a[n].r, true);
    a.hand = paar(a.knokkel.l, a.knokkel.r, zij);
    return vingers(a);
  }
  function paar(l, r, zij) { if (!zij) return { l, r }; const p = [l[0], l[1]]; p.l = l; p.r = r; return p; }
  // Vingers (voor ringen, PC8): per hand { duim, wijs, midden, ring, pink } = [x, y, breedte, hoek] op het eerste kootje,
  // in het assenstelsel van de hand zoals hand() hem tekent. hoek = richting van de vinger (radialen, 0 = naar rechts).
  function vingers(a) {
    a.vingers = {};
    for (const k of ['l', 'r']) {
      const s = k === 'l' ? 1 : -1, W = a.pols[k], E = a.elleboog[k];
      const d = Math.hypot(W[0] - E[0], W[1] - E[1]) || 1, u = [(W[0] - E[0]) / d, (W[1] - E[1]) / d];
      const sx = a.kant === 'zij' ? 1 : s, px = [u[1] * sx, -u[0] * sx];
      const P = (x, y) => [W[0] + px[0] * x + u[0] * y, W[1] + px[1] * x + u[1] * y];
      const vuist = a.handVorm && (a.handVorm[k] === 'vuist' || a.handVorm[k] === 'houd');
      const y0 = (vuist ? 22 : 25) + 7, hoek = Math.atan2(u[1], u[0]);
      const f = (x, y, b) => { const q = P(x, y); return [q[0], q[1], b, hoek]; };
      a.vingers[k] = { pink: f(7.5, y0 - 1.5, 2.3), ring: f(2.6, y0, 2.6), midden: f(-2.4, y0, 2.7), wijs: f(-7.2, y0, 2.5), duim: f(-13, 22, 2.8) };
      if (a.handVorm && a.handVorm[k] === 'zak') a.vingers[k] = null;
    }
    return a;
  }

  /* ================================================================ de hand ==== */
  // Tonen van de handen: die van het gezicht (PC1), iets roder en donkerder.
  function handTonen(c) {
    const H0 = Man.huidTonen ? Man.huidTonen(c) : c.huid;
    let t = Object.assign({}, H0, { b: mix(H0.b, H0.s, 0.35), l: mix(H0.l, H0.s, 0.25), s: mix(H0.s, H0.d, 0.3), k: mix(H0.k || H0.d, '#000000', 0.2) });
    if (c.ver) t = Object.assign({}, t, { b: donker(t.b, 0.25), l: donker(t.l, 0.25), s: donker(t.s, 0.2) });
    return t;
  }
  /* Een hand in zijn eigen assenstelsel: oorsprong de pols, y langs de onderarm, x dwars (negatief = duimkant). Vormen:
   *   los   ontspannen, de vingers half gekruld, de duim langs de wijsvinger
   *   vuist dicht, knokkels voorop, de duim over de vingers
   *   grijp open, vingers gestrekt en iets gespreid (reiken, opvangen)
   *   houd  vuist om iets heen (een greep): de vingers dicht, een opening van 7 eenheden
   *   zak   in de zak: niets te zien */
  function handVorm(ctx, c, T, vormNaam, zij) {
    const v = vormNaam || 'los';
    if (v === 'zak') return;
    const K = (c.fijn || 1) >= 1.2;   // vingerlijnen alleen als ze lezen
    const pols = glad([[-8.5, -6], [8.5, -6], [9.5, 3], [-9.5, 3]], false, 1);
    vorm(ctx, pols, T, { kern: 0.7, rand: 0, lijn: 0.8 });
    if (v === 'grijp') {
      const palm = glad([[-10, 0], [10, 0], [12, 14], [12.5, 26], [-11, 27], [-11.5, 12]], false, 1);
      vorm(ctx, palm, T, { kern: 0.72, rand: 1.2, onder: 0.2 });
      // vier vingers, iets gespreid, met twee knikken
      const xs = [8.5, 3, -2.5, -7.5], ln = [14, 18, 19, 17];
      for (let i = 0; i < 4; i++) {
        const x = xs[i], sp = (i - 1.5) * 0.06, l = ln[i];
        const f = glad([[x - 2.6, 24], [x + 2.6, 24], [x + 2.4 + sp * l, 24 + l * 0.55], [x + 2 + sp * l * 2, 24 + l], [x - 2 + sp * l * 2, 24 + l + 1.5], [x - 2.6 + sp * l, 24 + l * 0.55]], false, 1);
        vorm(ctx, f, T, { kern: 0.7, rand: 0, lijn: 0.8, boven: 0.1 });
        if (K) zachtLijn(ctx, lijnPad([[x - 2 + sp * l * 0.5, 24 + l * 0.5], [x + 2 + sp * l * 0.5, 24 + l * 0.5]]), T.d, 0.35, 0.7, 0.4);
      }
      const duim = glad([[-10, 6], [-16, 12], [-21, 22], [-22, 28], [-18, 29], [-13, 20], [-8, 16]], false, 1);
      vorm(ctx, duim, T, { kern: 0.72, rand: 0, lijn: 0.9 });
      return;
    }
    const vuist = v === 'vuist' || v === 'houd';
    // middenhand: breed en zwaar, de knokkels als een rij bolletjes
    const lang = vuist ? 22 : 25;
    const palm = glad([[-10.5, -1], [10, -1], [12, 12], [12.5, lang], [9, lang + 6], [-9, lang + 7], [-12, lang], [-12, 10]], false, 1);
    vorm(ctx, palm, T, { kern: 0.72, rand: 1.2, onder: 0.25, binnen: (g) => {
      zachtVlak(g, ellips(-1, 0, 12, 4.5), T.d, 0.4, 2.6);                       // schaduw van de mouw
      zachtVlak(g, ellips(-2, 12, 6, 8), T.l, 0.2, 4);                           // rug van de hand
      if (K) for (const x of [-6, -1, 4]) zachtLijn(g, lijnPad([[x * 0.7, 5], [x, lang - 2]]), T.d, 0.18, 1.1, 1.2);   // pezen
    } });
    // vingers: van voren zie je ze gekruld (vier ronde leden); vuist: korter en strakker, knokkels voorop
    const xs = [7.5, 2.6, -2.4, -7.2], w = [2.6, 2.8, 2.8, 2.4];
    const fl = vuist ? 11 : zij ? 17 : 15;
    for (let i = 0; i < 4; i++) {
      const x = xs[i], y0 = lang + (vuist ? 2 : 3) - (i === 0 ? 1.5 : 0), l = fl - (i === 0 ? 3 : i === 3 ? 1 : 0);
      const krul = zij ? -l * 0.45 : 0;
      const f = glad([[x - w[i], y0 - 3], [x + w[i], y0 - 3], [x + w[i] + krul * 0.2, y0 + l * 0.6], [x + w[i] * 0.8 + krul, y0 + l], [x - w[i] * 0.8 + krul, y0 + l + 0.6], [x - w[i] + krul * 0.4, y0 + l * 0.6]], false, 1);
      vorm(ctx, f, T, { kern: 0.68, rand: 0, lijn: 0.8, boven: 0.12, onder: 0.35 });
      if (K) {
        zachtVlak(ctx, ellips(x - 0.6, y0 - 1, w[i] * 0.75, 2), T.l, vuist ? 0.4 : 0.25, 1.2);           // knokkel
        zachtLijn(ctx, lijnPad([[x - w[i] * 0.8 + krul * 0.4, y0 + l * 0.48], [x + w[i] * 0.8 + krul * 0.4, y0 + l * 0.52]]), T.d, 0.4, 0.7, 0.4);
      }
    }
    if (v === 'houd') zachtVlak(ctx, ellips(-1, lang + 8, 8, 3.2), T.d, 0.65, 1.4);
    // duim: langs de wijsvinger, de top tegen het middelste lid; vuist: dwars over de vingers
    const duim = vuist
      ? glad([[-11, 4], [-15, 12], [-13, 22], [-4, 27], [3, 26], [2, 22], [-6, 19], [-9, 12]], false, 1)
      : glad([[-11, 4], [-15.5, 13], [-15, 25], [-11, 33], [-7.5, 32], [-8.5, 22], [-8, 13]], false, 1);
    vorm(ctx, duim, T, { kern: 0.74, rand: 0, lijn: 1, boven: 0.15 });
    if (K) zachtVlak(ctx, vuist ? ellips(0, 24.5, 2.4, 1.6) : ellips(-10, 30, 1.8, 2.4), T.l, 0.45, 0.8);  // nagel
  }
  // Teken de hand aan zijn pols, langs de onderarm. s = ±1.
  function hand(ctx, c, s) {
    const a = c.a, k = s > 0 ? 'l' : 'r', W = a.pols[k], E = a.elleboog[k];
    const vormNaam = (a.handVorm && a.handVorm[k]) || 'los';
    if (vormNaam === 'zak') return;
    const d = Math.hypot(W[0] - E[0], W[1] - E[1]) || 1, u = [(W[0] - E[0]) / d, (W[1] - E[1]) / d];
    const zij = c.kant === 'zij';
    const sx = zij ? 1 : s;                  // van voren gespiegeld (de duim naar binnen), van opzij de duim naar voren
    const px = [u[1] * sx, -u[0] * sx];
    ctx.save();
    ctx.transform(px[0], px[1], u[0], u[1], W[0], W[1]);
    handVorm(ctx, c, handTonen(c), vormNaam, zij);
    ctx.restore();
    // tattoo op de rug van de hand (kenmerken van PC4: hand-l, hand-r), met de motieven van PC1
    const tat = tattooOp(c, s > 0 ? 'hand-l' : 'hand-r');
    if (tat && Man.tatoeage && !(zij && s < 0)) Man.tatoeage(ctx, c, Man.huidTonen ? Man.huidTonen(c) : c.huid, W[0] + u[0] * 14, W[1] + u[1] * 14, 0.42, Math.atan2(u[1], u[0]) - Math.PI / 2, tat.motief);
  }

  const tattooOp = (c, plek) => (c.spec.kenmerken || []).find((x) => x && x.soort === 'tattoo' && x.plek === plek) || null;
  // Blote arm (onder een korte mouw zichtbaar): een buis langs schouder, elleboog en pols in huidtonen.
  function armHuid(ctx, c, s) {
    const a = c.a, k = s > 0 ? 'l' : 'r', b = a.b, S = a.schouder[k], E = a.elleboog[k], W = a.pols[k];
    const T = handTonen(c);
    const d = Math.hypot(E[0] - S[0], E[1] - S[1]) || 1, u = [(E[0] - S[0]) / d, (E[1] - S[1]) / d];
    const wb = [b.bovenarm * 0.55, b.bovenarm + 1, b.bovenarm - 2, b.onderarm + 1, b.pols];
    const p = Man.kleding.buis([[S[0] - u[0] * 8, S[1] - u[1] * 8], [S[0] + u[0] * 22, S[1] + u[1] * 22], [(S[0] + E[0]) / 2, (S[1] + E[1]) / 2], E, W], wb, wb, { kopBegin: 3 });
    vorm(ctx, p, T, { kern: c.kant === 'zij' ? 0.7 : s > 0 ? 0.6 : 0.8, rand: 1, binnen: (g) => {
      // tattoo op de onderarm (onder een lange mouw valt hij weg)
      const tat = tattooOp(c, s > 0 ? 'onderarm-l' : 'onderarm-r');
      if (tat && Man.tatoeage && !(c.kant === 'zij' && s < 0)) Man.tatoeage(g, c, Man.huidTonen ? Man.huidTonen(c) : c.huid, (E[0] * 0.45 + W[0] * 0.55), (E[1] * 0.45 + W[1] * 0.55), 0.7, Math.atan2(W[1] - E[1], W[0] - E[0]) - Math.PI / 2, tat.motief);
    } });
  }

  /* ================================================================ hoofd van achteren ==== */
  // Tot PC1 een Man.hoofdAchter levert: de schedel in huid, de haarmassa erover, oren, de nek.
  function hoofdAchterNood(ctx, c) {
    const T = Man.huidTonen ? Man.huidTonen(c) : c.huid;
    const n = Man.hoofdOud ? Man.hoofdOud(c).nek : c.L.nek;
    vorm(ctx, glad([[-n, 70], [n, 70], [n + 3, 118], [n + 20, 140], [-n - 20, 140], [-n - 3, 118]], false, 1), T, { kern: 0.66, rand: 0.8 });
    for (const s of [-1, 1]) vorm(ctx, ellips(s * 38, 64, 6, 12, s * 0.12), T, { kern: 0.7, rand: 0, lijn: 0.8 });
    const kop = glad([[0, -1], [26, 4], [38, 24], [40, 52], [36, 80], [24, 98], [0, 104], [-24, 98], [-36, 80], [-40, 52], [-38, 24], [-26, 4]], false, 1);
    vorm(ctx, kop, T, { kern: 0.66, rand: 1 });
    const snit = (c.spec.haar && c.spec.haar.snit) || 'opgeschoren';
    if (snit === 'kaal') return;
    const H = c.haar, kort = snit === 'millimeter' || snit === 'opgeschoren';
    const onder = snit === 'krul' ? 92 : kort ? 78 : 88;
    const haar = glad([[0, -3], [27, 2], [40, 24], [42, 52], [38, onder - 8], [26, onder], [0, onder + 4], [-26, onder], [-38, onder - 8], [-42, 52], [-40, 24], [-27, 2]], false, 1);
    ctx.save(); if (kort) ctx.globalAlpha *= 0.85;
    vorm(ctx, haar, H, { kern: 0.7, rand: 1.2, lijn: kort ? 0 : 0.8, binnen: (g, t) => {
      if (snit === 'opgeschoren') zachtVlak(g, glad([[-44, 60], [44, 60], [44, 100], [-44, 100]], false, 1), T.b, 0.45, 4);
      zachtVlak(g, ellips(-10, 18, 16, 10), t.l, 0.3, 6);
    } });
    ctx.restore();
  }

  /* ================================================================ voorraad van hoofden ==== */
  // Het hoofd hangt niet af van de kleren: in de maker, Uitrusting en de kapper tekent de man vaak opnieuw met hetzelfde hoofd op
  // dezelfde plek. Het hoofd gaat dan als beeld uit een kleine voorraad (sleutel: uiterlijk, leeftijd, aanzicht, schaal en de
  // plaats op het apparaatpixelraster, ook het deel achter de komma), dus pixel voor pixel hetzelfde.
  const HOOFDEN = new Map(), HOOFD_KADER = [-80, -30, 160, 170], HOOFD_CTX = {};
  Man.hoofdCtx = HOOFD_CTX;
  function hoofdUitVoorraad(ctx, c, kant, teken) {
    const m = ctx.getTransform();
    if (typeof OffscreenCanvas !== 'function' || m.b || m.c || c.hoed || Man.geenVoorraad) { teken(ctx, c); return; }
    const K = HOOFD_KADER;
    // het beeld komt op hele apparaatpixels (ox, oy); de rest van de verschuiving zit in het beeld zelf
    const ox = Math.floor(m.e + K[0] * m.a) - 1, oy = Math.floor(m.f + K[1] * m.d) - 1, fx = m.e - ox, fy = m.f - oy;
    const sp = c.spec;
    const sl = [kant, sp.huid, sp.haar.snit, sp.haar.kleur, sp.baard, c.trap, JSON.stringify(sp.kenmerken || []), m.a.toFixed(4), m.d.toFixed(4), fx.toFixed(4), fy.toFixed(4)].join('|');
    let v = HOOFDEN.get(sl);
    if (!v) {
      const w = Math.ceil(K[2] * m.a) + 3, h = Math.ceil(K[3] * m.d) + 3;
      if (w * h > 1200 * 1200) { teken(ctx, c); return; }
      const d = new OffscreenCanvas(w, h), g = d.getContext('2d', HOOFD_CTX);
      g.setTransform(m.a, 0, 0, m.d, fx, fy);
      teken(g, c);
      v = { d };
      if (HOOFDEN.size >= 24) HOOFDEN.delete(HOOFDEN.keys().next().value);
      HOOFDEN.set(sl, v);
    } else { HOOFDEN.delete(sl); HOOFDEN.set(sl, v); }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(v.d, ox, oy);
    ctx.restore();
  }

  /* ================================================================ tekenen ==== */
  function stukkenVan(c) {
    const lijst = Array.isArray(c.spec.stukken) && c.spec.stukken.length ? c.spec.stukken : (Man.OUTFITS[c.spec.outfit] || Man.OUTFITS.straat);
    const uit = [];
    for (const st of lijst) {
      if (!st || st.bedekt) continue;
      const sv = Man.snitVan(st);
      if (sv) uit.push({ stuk: st, def: sv.def, laag: sv.def.laag, fase: Man.faseVan(st.plek), echt: sv.echt });
    }
    // nooit een gat: zonder broek, bovenlijf of schoenen de basiskleding (zwart T-shirt, marine spijkerbroek, zwarte sneakers)
    for (const [plek, id, snit, kleur] of [['broek', 'spijker', 'jeans', '#1f2a40'], ['schoenen', 'sneakers', 'sneaker', '#1c1c1f'], ['bovenlijf', 'tee', 'tee', '#1c1c1f']]) {
      if (uit.some((x) => x.stuk.plek === plek)) continue;
      if (plek === 'bovenlijf' && uit.some((x) => x.stuk.plek === 'jas' || x.stuk.plek === 'overjas')) continue;
      const st = { plek, id, snit, c: { id: 'basis', c: kleur } }, sv = Man.snitVan(st);
      if (sv) uit.push({ stuk: st, def: sv.def, laag: sv.def.laag, fase: Man.faseVan(plek), echt: sv.echt });
    }
    uit.sort((p, q) => p.laag - q.laag);
    return uit;
  }

  function lichaam(ctx, c) {
    const kant = c.kant === 'zij' ? 'zij' : c.kant === 'achter' ? 'achter' : 'voor';
    const a = ankers(c.L, kant, c.houding || (c.handen === 'zakken' ? 'zakken' : null), c.fase);
    const zij = kant === 'zij';
    c.a = a; c.b = a.b; c.kant = kant;
    c.handVorm = a.handVorm; c.mouwTot = { l: 0, r: 0 }; c.k = Man.k; c.ver = false;
    c.handen = a.handVorm.l === 'zak' ? 'zakken' : c.handen || 'langs';
    a.mouwEind = { l: a.pols.l[1] + 4, r: a.pols.r[1] + 4 };
    const stukken = stukkenVan(c);
    c.stukken = stukken.map((x) => x.stuk);
    c.heeft = (plek) => { const x = stukken.find((y) => y.stuk.plek === plek); return x ? x.stuk : null; };
    const hoofdStuk = stukken.find((x) => x.stuk.plek === 'hoofd' && x.def.hoed);
    c.hoed = hoofdStuk ? hoofdStuk.def.hoed : null;
    // een snit tekent in zijn eigen save/restore; een fout in één stuk laat de rest van de man staan
    const roep = (x, fn, ...arg) => {
      c.onder = stukken.filter((y) => y.laag < x.laag && y.fase === 'romp').map((y) => y.stuk);
      ctx.save();
      try { fn.call(x.def, ctx, c, x.stuk, ...arg); } catch (e) {
        if (Man.fouten) Man.fouten.push([x.def.naam, String(e.stack).split('\n').slice(0, 3).join(' | ')]);
        else if (typeof console !== 'undefined') console.warn('snit', x.def.naam, e);
      }
      ctx.restore();
    };
    const rompIn = (teken) => {
      // de romp (en het hoofd) in rust tekenen, in een assenstelsel dat buigt en zakt zoals de houding
      ctx.save();
      const R = a.romp;
      ctx.translate(0, R.dy);
      if (R.hoek) { ctx.translate(R.om[0], R.om[1]); ctx.rotate(R.hoek); ctx.translate(-R.om[0], -R.om[1]); }
      c.a = a.rust; teken(); c.a = a;
      ctx.restore();
    };
    // fase "achter": wat achter de nek en tussen de benen valt (`achter`/`eerst` van voren, `achterZij`/`eerst` van opzij)
    const achterNek = () => {
      for (const x of stukken) {
        const f = zij ? x.def.achterZij || x.def.eerst : kant === 'achter' ? null : x.def.achter || x.def.eerst;
        if (f) roep(x, f, x.def);
      }
    };
    const benen = (s) => {
      c.ver = zij && s < 0;
      for (const x of stukken) {
        if (x.fase !== 'been') continue;
        // van voren staan de voeten zwaar: de schoen iets groter om het anker van de zool (de snit hoeft het niet te weten)
        if (!zij && x.stuk.plek === 'schoenen' && x.def.been) {
          const Z = a.zool[s > 0 ? 'l' : 'r'];
          ctx.save(); ctx.translate(Z[0], Z[1]); ctx.scale(VOET_VOOR[0], VOET_VOOR[1]); ctx.translate(-Z[0], -Z[1]);
          roep(x, x.def.been, s); ctx.restore(); continue;
        }
        if (x.def.been) roep(x, x.def.been, s); else if (s > 0) roep(x, zij ? x.def.zij || x.def.voor : x.def.rug || x.def.voor, x.def);
      }
      c.ver = false;
    };
    // stukken die hun mouwen in de romp tekenen (geen `arm`): dan moet de blote arm eronder, vóór de romp
    const mouwInRomp = stukken.some((x) => x.fase === 'romp' && !x.def.arm && (x.stuk.plek === 'bovenlijf' || x.stuk.plek === 'jas' || x.stuk.plek === 'overjas'));
    const armen = (s, zonderHuid) => {
      c.ver = zij && s < 0;
      if (!zonderHuid) armHuid(ctx, c, s);
      for (const x of stukken) if (x.fase !== 'hand' && x.def.arm) roep(x, x.def.arm, s);
      hand(ctx, c, s);
      for (const x of stukken) if (x.fase === 'hand' && x.def.arm) roep(x, x.def.arm, s);
      c.ver = false;
    };
    const huidArmen = (lijst) => { for (const s of lijst) { c.ver = zij && s < 0; armHuid(ctx, c, s); } c.ver = false; };
    const hoofd = () => {
      const R = a.romp;
      ctx.save();
      if (R.kop) { const N = a.rust.nek; ctx.translate(N[0], N[1]); ctx.rotate(zij ? R.kop : 0); ctx.translate(-N[0], -N[1]); }
      if (kant === 'zij') hoofdUitVoorraad(ctx, c, 'zij', Man.hoofdProfiel || Man.hoofdZij);
      else if (kant === 'achter') hoofdUitVoorraad(ctx, c, 'achter', Man.hoofdAchter || hoofdAchterNood);
      else hoofdUitVoorraad(ctx, c, 'voor', Man.hoofdVoor);
      for (const x of stukken) if (x.fase === 'hoofd') { const f = kant === 'zij' ? x.def.zij : kant === 'achter' ? x.def.rug || x.def.voor : x.def.voor; if (f) roep(x, f, x.def); }
      ctx.restore();
    };
    const nek = () => {
      if (kant === 'zij') (Man.nekProfiel || Man.nekZij)(ctx, c);
      else if (kant === 'voor') Man.nekVoor(ctx, c, 150);
      // tattoo op de borst: net onder het sleutelbeen; wat het bovenlijf bedekt, valt weg (een open boord laat hem zien)
      const tat = kant === 'voor' && tattooOp(c, 'borst');
      if (tat && Man.tatoeage) { const T = Man.huidTonen ? Man.huidTonen(c) : c.huid; Man.tatoeage(ctx, c, T, -16, 140, 0.8, 0, tat.motief); }
    };
    const romp = () => {
      for (const x of stukken) if (x.fase === 'romp') { const f = kant === 'zij' ? x.def.zij : kant === 'achter' ? x.def.rug || x.def.voor : x.def.voor; if (f) roep(x, f, x.def); }
    };
    // pols- en ringstukken die alleen `voor`/`zij` hebben (geen `arm`): na de handen
    const handStukken = () => {
      for (const x of stukken) if (x.fase === 'hand' && !x.def.arm) { const f = zij ? x.def.zij : kant === 'achter' ? x.def.rug || x.def.voor : x.def.voor; if (f) roep(x, f, x.def); }
    };

    if (c.beeld === 'heel' && c.schaduw !== false) {
      if (zij) grondschaduw(ctx, -4, 750, 60); else grondschaduw(ctx, 0, 750, 78);
    }
    if (zij) {
      benen(-1);
      armen(-1);
      rompIn(achterNek);
      benen(1);
      if (mouwInRomp) huidArmen([1]);
      rompIn(() => { nek(); romp(); });
      armen(1, mouwInRomp);
      handStukken();
      rompIn(hoofd);
      return;
    }
    rompIn(achterNek);
    benen(-1); benen(1);
    if (mouwInRomp) huidArmen([-1, 1]);
    if (kant === 'achter') {
      rompIn(() => { hoofd(); romp(); });
      armen(-1, mouwInRomp); armen(1, mouwInRomp);
      handStukken();
      return;
    }
    rompIn(() => { nek(); romp(); });
    armen(-1, mouwInRomp); armen(1, mouwInRomp);
    handStukken();
    rompIn(hoofd);
  }

  Object.assign(Man, { lichaam, ankers, rustAnkers, hand, handVorm, handTonen, armHuid, HOUDINGEN, houdingVan, hoofdAchterNood });
  void tonen;
}(typeof globalThis !== 'undefined' ? globalThis : this));
