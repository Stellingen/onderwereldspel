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
  const { mix, donker, glad, ellips, lijnPad, zachtVlak, zachtLijn, vorm, grondschaduw, tonen, vlak, lijn } = Man.k;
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
  // Nieuw (B1, 19 december), allemaal optioneel en 0 als ze ontbreken:
  //   heup      de heup zakt zoveel eenheden t.o.v. rust; met heup gezet blijft de vloer de vloer (geen voet naar de vloer
  //             trekken), zodat een sprong of de zweeffase van rennen echt loskomt
  //   zijw      gewicht opzij (eenheden, + = naar zijn links: van voren rechts op het scherm)
  //   bekken    kanteling van het bekken (graden, + = zijn linkerheup hoger)
  //   kantel    kanteling van de romp van voren (graden, + = met de klok mee op het scherm); het hoofd blijft recht
  //   draai     schouders draaien (eenheden; opzij: + = de nabije schouder naar voren), bdraai het bekken
  //   adem      0..1 (borst en schouders een paar eenheden op en breder)
  //   knipper   ogen dicht (één beeld)
  //   kopK      het hoofd een fractie kantelen of draaien van voren (graden)
  const sin = Math.sin, cos = Math.cos, TAU = Math.PI * 2;
  const pos = (v) => Math.max(0, v);
  function been(dij, knie, voet) { return { dij, knie, voet }; }
  function arm(a, el, hand, uit) { return { arm: a, el, hand: hand || 'los', uit: uit || 0 }; }
  const RUSTARM = arm(-2, 8, 'vuist');
  const RUST = { l: been(0, 0, 0), r: been(0, 0, 0), al: null, ar: null, buig: 0, op: 0, kop: 0 };

  /* ---------------------------------------------------------------- de tred (lopen, rennen, sluipen) ---- */
  // Opzij uitgerekend, met de voet als vast punt: elke voet staat een deel van de cyclus op de vloer (D) en schuift dan in een
  // rechte lijn naar achter, precies zo snel als de man vooruit gaat (TRED[...].pas per cyclus); hij landt op de hiel, rolt af,
  // staat plat en zet af op de bal. De heup volgt uit de benen (nooit een gestrekte knie die doorbuigt), de knie uit de
  // lengte van dij en scheen. Daarna terug naar hoeken (dij, knie, voet), zodat elk aanzicht en elke snit hetzelfde ziet.
  const LT0 = 180.1, LS0 = 156.2;              // dij en scheen (uit de rust-ankers van opzij)
  const HIEL = [20, 32], BAL = [-28, 32];      // t.o.v. de enkel, voet plat
  const ROT = (v, h) => [v[0] * cos(h) - v[1] * sin(h), v[0] * sin(h) + v[1] * cos(h)];
  // TRED: pas = afstand per cyclus (eenheden), D = deel op de vloer, zak = heup lager dan rust, wip = op en neer per pas,
  // til = voet omhoog in de zwaai, hiel/af = voethoek bij landen en afzetten (graden), arm/el = armzwaai, buig = voorover,
  // draai/bdraai/bekken/zijw = schouders, bekken en gewicht, duur = ms per cyclus (op 20 jaar)
  const TRED = {
    lopen: { pas: 420, D: 0.6, zak: 5, wip: 4, til: 16, hiel: 26, af: 34, arm: 15, arm0: -2, el: 22, el0: 10, buig: 3, draai: 5, bdraai: 4, bekken: 3.2, zijw: 3, duur: 1150 },
    rennen: { pas: 960, voor: -70, tilv: 0.45, D: 0.36, zak: 16, wip: 10, til: 80, hiel: 10, af: 34, arm: 30, arm0: -4, armA: 1.45, el: 15, el0: 76, buig: 13, draai: 8, bdraai: 6, bekken: 4, zijw: 2, duur: 680, hand: 'vuist', zweef: 22 },
    'sp-sluipen': { pas: 300, D: 0.68, zak: 44, wip: 4, til: 30, hiel: -6, af: 18, arm: 7, arm0: -18, el: 10, el0: 48, buig: 24, draai: 3, bdraai: 3, bekken: 2, zijw: 4, duur: 1700, tast: true, hand: 'vuist' },
  };
  // leeftijd: 0 bij 20 jaar, 1 bij 60. Ouder = kortere pas, minder til en zwaai, iets voorover, trager.
  const oudVan = (L) => Math.max(0, Math.min(1, (((L && L.jaar) || 30) - 20) / 40));
  function tredVan(naam, L) {
    const T = TRED[naam], o = oudVan(L);
    const k = 1 - 0.2 * o;
    return Object.assign({}, T, { pas: T.pas * k, til: T.til * (1 - 0.3 * o), arm: T.arm * (1 - 0.3 * o), el: T.el * (1 - 0.2 * o), wip: T.wip * (1 - 0.25 * o),
      hiel: T.hiel * (1 - 0.35 * o), af: T.af * (1 - 0.3 * o), buig: T.buig + 3 * o, zak: T.zak + 4 * o, duur: T.duur * (1 + 0.18 * o), bekken: T.bekken * (1 - 0.2 * o), zijw: T.zijw * (1 + 0.3 * o) });
  }
  // de enkel van één voet op eigen fase q (0 = hiel neer)
  function voetOp(q, T) {
    const D = T.D, S = T.pas * D;                // zo ver schuift de voet achteruit terwijl hij staat
    const gA = -S / 2 - (T.voor || 0), gB = S / 2 - (T.voor || 0);
    const enkel = (g, h) => {                     // voet op de vloer bij g, gekanteld om de hiel (h > 0) of de bal (h < 0)
      const P = h > 0 ? [g + HIEL[0], 750] : [g + BAL[0], 750], v = ROT(h > 0 ? HIEL : BAL, h);
      return [P[0] - v[0], P[1] - v[1]];
    };
    const hiel = T.hiel * RAD, af = -T.af * RAD;
    if (q < D) {
      const u = q / D, g = gA + (gB - gA) * u;
      let h;
      if (T.tast) h = u < 0.18 ? hiel * (1 - Man.tijd.uitloop(u / 0.18)) : u > 0.66 ? af * Man.tijd.aanzet((u - 0.66) / 0.34) : 0;
      else h = u < 0.16 ? hiel * (1 - Man.tijd.uitloop(u / 0.16)) : u > 0.56 ? af * Man.tijd.aanzet((u - 0.56) / 0.44) : 0;
      return { A: enkel(g, h), h, staat: true, u };
    }
    const s = (q - D) / (1 - D);
    const A0 = enkel(gB, af), A1 = enkel(gA, hiel);
    // zwaai: de voet gaat eerst omhoog (knie buigt), dan naar voren; de hoek gaat van afzetten naar landen
    const x = A0[0] + (A1[0] - A0[0]) * Man.tijd.aanUit(s);
    const til = T.til * Math.pow(sin(Math.PI * Math.pow(s, T.tilv || 0.75)), 1.2);
    const y = A0[1] + (A1[1] - A0[1]) * s - til;
    const h = af + (hiel - af) * Man.tijd.uitloop(Math.min(1, s * 1.6)) + (T.tast ? -10 * RAD * sin(Math.PI * s) : 4 * RAD * sin(Math.PI * s));
    return { A: [x, y], h, staat: false, s };
  }
  // knie uit heup en enkel (opzij, de knie naar voren = kleinere x)
  function knieUit(H, A, LT, LS) {
    const dx = A[0] - H[0], dy = A[1] - H[1];
    let d = Math.hypot(dx, dy); const max = LT + LS - 0.5;
    if (d > max) d = max;
    const a = Math.acos(Math.max(-1, Math.min(1, (LT * LT + d * d - LS * LS) / (2 * LT * d))));
    const r = Math.atan2(dy, dx);
    return [H[0] + LT * cos(r + a), H[1] + LT * sin(r + a)];
  }
  function tred(naam, f, L) {
    const T = tredVan(naam, L), p = (((f / 8) % 1) + 1) % 1;
    const H0 = [4, 382];
    const v = { l: voetOp(p, T), r: voetOp((p + 0.5) % 1, T) };
    // heup: zakt bij het landen en komt op over het standbeen; nooit verder dan de benen reiken
    // lopen en sluipen: de heup op vaste hoogte, de benen trekken hem omlaag als ze wijd staan (het passeren is het hoogst);
    // rennen: het laagst midden op het standbeen (veren), het hoogst midden in de zweeffase
    let hy = H0[1] + T.zak;
    if (!T.zweef) hy += T.wip * 0.5 * (1 + cos(2 * TAU * p));
    if (T.zweef) hy += T.wip * cos(2 * TAU * (p - T.D / 2)) - T.zweef * pos(-cos(2 * TAU * (p - T.D / 2)));
    for (const k of ['l', 'r']) {
      if (!v[k].staat) continue;
      const A = v[k].A, dx = A[0] - H0[0], max = LT0 + LS0 - 2;
      hy = Math.max(hy, A[1] - Math.sqrt(Math.max(0, max * max - dx * dx)));
    }
    const H = [H0[0], hy];
    const pose = { heup: hy - H0[1], buig: T.buig, kop: T.buig * 0.75 };
    for (const k of ['l', 'r']) {
      const A = v[k].A, K = knieUit(H, A, LT0, LS0);
      const dij = Math.atan2(-(K[0] - H[0]), K[1] - H[1]) / RAD;
      const scheen = Math.atan2(-(A[0] - K[0]), A[1] - K[1]) / RAD;
      pose[k] = been(dij, dij - scheen, v[k].h / RAD);
    }
    // armen: tegen het been in, een fractie later (de arm volgt de schouder), de elleboog buigt meer als hij naar voren gaat
    // en loopt daar nog iets later achteraan (de onderarm volgt de bovenarm)
    // (de fase van de arm volgt de stand van het been: helemaal voor bij het landen, helemaal achter bij het afzetten)
    const fi = (q) => (q < T.D ? 0.5 * q / T.D : 0.5 + 0.5 * (q - T.D) / (1 - T.D));
    for (const [k, q0] of [['l', p], ['r', (p + 0.5) % 1]]) {
      const z = -cos(TAU * (fi(q0) - 0.06));             // -1 = arm achter (zijn been aan die kant voor)
      const z2 = -cos(TAU * (fi(q0) - 0.13));
      pose['a' + k] = arm(T.arm0 + T.arm * (z > 0 ? z : z * (T.armA || 0.75)), T.el0 + T.el * pos(z2), T.hand || 'los');
    }
    // schouders tegen het bekken in; gewicht en bekken over het standbeen (l staat in de eerste helft)
    const w = sin(TAU * p + 0.35);
    pose.draai = -T.draai * cos(TAU * p);                 // nabije schouder naar voren als het nabije been achter staat
    pose.bdraai = T.bdraai * cos(TAU * p);
    pose.zijw = T.zijw * w;
    pose.bekken = T.bekken * w;
    pose.kantel = -T.bekken * 0.35 * w;
    return pose;
  }

  /* ---------------------------------------------------------------- stilstaan dat leeft ---- */
  // Fase 0..7 als lus van ±5 s: 0 rust, 1–3 in, 4 uitgeademd terug, 5 knipper, 6 gewicht op links, 7 terug half.
  // In de sprites en in Persoon.leven worden ze gemengd op tijd (Persoon.levenOp), dus dit zijn alleen de sleutels.
  const ADEM = {
    rust: {},
    in: { adem: 1 },
    knipper: { knipper: true },
    links: { zijw: 3, bekken: 1.6, kantel: -0.4, r: been(0, 5, 0), l: been(0, 0, 0), kopK: 0.6 },
    rechts: { zijw: -3, bekken: -1.6, kantel: 0.4, l: been(0, 5, 0), r: been(0, 0, 0), kopK: -0.6 },
  };

  /* ---------------------------------------------------------------- mengen en sleutelstanden ---- */
  const GETAL = ['buig', 'op', 'kop', 'val', 'heup', 'zijw', 'bekken', 'kantel', 'draai', 'bdraai', 'adem', 'kopK'];
  const VLAG = ['zak', 'armen', 'lucht', 'knipper'];
  function mengBeen(p, q, t) { p = p || RUST.l; q = q || RUST.l; return been(p.dij + (q.dij - p.dij) * t, p.knie + (q.knie - p.knie) * t, (p.voet || 0) + ((q.voet || 0) - (p.voet || 0)) * t); }
  function mengArm(p, q, t) {
    if (!p && !q) return null;
    p = p || RUSTARM; q = q || RUSTARM;
    const r = arm(p.arm + (q.arm - p.arm) * t, (p.el || 0) + ((q.el || 0) - (p.el || 0)) * t, t < 0.5 ? p.hand : q.hand, (p.uit || 0) + ((q.uit || 0) - (p.uit || 0)) * t);
    return r;
  }
  // Twee houdingen mengen (t = 0 → p, 1 → q). p en q: een houding (object) of [naam, fase].
  function meng(p, q, t, L) {
    p = standVan(p, L); q = standVan(q, L);
    const r = { l: mengBeen(p.l, q.l, t), r: mengBeen(p.r, q.r, t), al: mengArm(p.al, q.al, t), ar: mengArm(p.ar, q.ar, t) };
    for (const k of GETAL) { const a = p[k] || 0, b = q[k] || 0; if (a || b) r[k] = a + (b - a) * t; }
    if (p.heup == null && q.heup == null) delete r.heup;
    else if (p.heup == null || q.heup == null) { const a = p.heup == null ? 0 : p.heup, b = q.heup == null ? 0 : q.heup; r.heup = a + (b - a) * t; }
    for (const k of VLAG) { const v = t < 0.5 ? p[k] : q[k]; if (v) r[k] = v; }
    // armen in de zak of over elkaar: alleen als beide het zijn, anders de hoeken (die mengen wel)
    if (r.zak && !(p.zak && q.zak)) { delete r.zak; if (!p.zak) r.al = r.al || mengArm(p.al, RUSTARM, 1); }
    return r;
  }
  function standVan(x, L) {
    if (!x) return RUST;
    if (Array.isArray(x)) return houdingVan(x[0], x[1], L);
    if (typeof x === 'string') return houdingVan(x, 0, L);
    return x;
  }
  // Sleutelstanden: [{t: 0..1, h: houding|[naam, fase]|naam, in: verloop naar deze sleutel}] → de houding op t.
  // Verlopen: Man.tijd (aanzet, uitloop, aanUit, zacht, aanloop, doorloop, veer, lineair) of een eigen functie.
  function uitSleutels(sleutels, t, L) {
    const S = sleutels;
    if (!S.length) return RUST;
    if (t <= S[0].t) return standVan(S[0].h, L);
    for (let i = 1; i < S.length; i++) {
      if (t <= S[i].t) {
        const a = S[i - 1], b = S[i], u = (t - a.t) / ((b.t - a.t) || 1);
        const f = typeof b.in === 'function' ? b.in : Man.tijd[b.in || 'aanUit'] || Man.tijd.aanUit;
        return meng(a.h, b.h, f(u), L);
      }
    }
    return standVan(S[S.length - 1].h, L);
  }

  const HOUDING = {
    recht: () => RUST,
    rust: () => RUST,
    zakken: () => Object.assign({}, RUST, { zak: true }),
    armen: () => Object.assign({}, RUST, { armen: true }),
    lopen: (f, L) => tred('lopen', f, L),
    rennen: (f, L) => tred('rennen', f, L),
    'sp-sluipen': (f, L) => tred('sp-sluipen', f, L),
    // stilstaan dat leeft: fase 0..7 (zie ADEM)
    staan: (f) => [ADEM.rust, meng(ADEM.rust, ADEM.in, 0.5), ADEM.in, meng(ADEM.rust, ADEM.in, 0.5), ADEM.rust, ADEM.knipper, ADEM.links, ADEM.rechts][((f | 0) % 8 + 8) % 8],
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
  const CYCLUS = { lopen: 1, rennen: 1, 'sp-sluipen': 1 };
  const HOUDINGEN = Object.keys(HOUDING);
  // fase: cycli lopen, rennen en sp-sluipen 0..8 (ook tussenwaarden: 16 beelden = stappen van 0,5); staan 0..7; de rest
  // per beeld (0, 1, ...). Een beweging uit Man.beweging: beeld 0..n-1 (ook tussenwaarden).
  function houdingVan(naam, fase, L) {
    const f = HOUDING[naam] || HOUDING.recht;
    const v = fase || 0;
    return f(CYCLUS[naam] || BEWEGING[naam] ? v : Math.round(v) % 8, L);
  }

  /* ---------------------------------------------------------------- bewegingen uit sleutelstanden ---- */
  // Man.beweging(naam, {sleutels, n, lus, duur, kant, cel}) maakt van sleutelstanden een houding met n beelden (fase 0..n-1).
  // persoon-sprites.js maakt er een rij van (Persoon.beweging doet beide). Zie het overlegbestand, "B1".
  const BEWEGING = {};
  function beweging(naam, def) {
    if (!naam || !def || !Array.isArray(def.sleutels) || !def.sleutels.length) throw new Error('Man.beweging: naam en sleutels');
    const n = Math.max(1, def.n | 0 || 8), lus = !!def.lus;
    const S = def.sleutels.slice().sort((p, q) => p.t - q.t);
    BEWEGING[naam] = Object.assign({}, def, { naam, n, lus, sleutels: S });
    HOUDING[naam] = (f, L) => uitSleutels(S, lus ? (((f / n) % 1) + 1) % 1 : n > 1 ? Math.min(1, f / (n - 1)) : 1, L);
    if (!HOUDINGEN.includes(naam)) HOUDINGEN.push(naam);
    return BEWEGING[naam];
  }

  const len = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
  const draai = (p, om, h) => { const c = cos(h), s = sin(h), x = p[0] - om[0], y = p[1] - om[1]; return [om[0] + x * c - y * s, om[1] + x * s + y * c]; };

  // Affiene matrix [a, b, c, d, e, f] (zoals ctx.transform): x' = a x + c y + e, y' = b x + d y + f
  const mx = (M, p) => [M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5]];
  const mxMaal = (M, N) => [M[0] * N[0] + M[2] * N[1], M[1] * N[0] + M[3] * N[1], M[0] * N[2] + M[2] * N[3], M[1] * N[2] + M[3] * N[3], M[0] * N[4] + M[2] * N[5] + M[4], M[1] * N[4] + M[3] * N[5] + M[5]];
  const mxDraai = (om, h) => { const c = cos(h), s = sin(h); return [c, s, -s, c, om[0] - c * om[0] + s * om[1], om[1] - s * om[0] - c * om[1]]; };

  /* Ankers in een houding. a.rust = de rust-ankers; a.romp = { om, hoek, dy, m } (hoe de man de romp draait en verschuift;
   * m is de hele matrix, met ademen, kantelen en gewicht opzij: Man.inRomp(ctx, a) zet hem). `houding` mag ook een houding
   * zelf zijn (een object, bijvoorbeeld uit Man.houding.meng). */
  function ankers(trap, kant, houding, fase) {
    const L = typeof trap === 'object' ? trap : Man.LEEFTIJD[Math.max(0, Math.min(4, trap | 0))];
    const r = rustAnkers(L, kant);
    const h = houding && typeof houding === 'object' ? houding : houdingVan(houding || 'recht', fase, L);
    if (h === RUST && !houding) { r.rust = r; r.romp = { om: [0, 0], hoek: 0, dy: 0, m: [1, 0, 0, 1, 0, 0] }; r.handVorm = { l: 'vuist', r: 'vuist' }; r.voetHoek = { l: 0, r: 0 }; r.hand = paar(r.knokkel.l, r.knokkel.r, r.kant === 'zij'); return vingers(r); }
    const a = Object.assign({}, r);
    for (const k of ['schouder', 'elleboog', 'pols', 'knokkel', 'vinger', 'heup', 'knie', 'enkel', 'zool', 'teen', 'oksel']) a[k] = paar(r[k].l.slice(), r[k].r.slice(), r.kant === 'zij');
    a.rust = r;
    a.handVorm = { l: 'los', r: 'los' };
    a.voetHoek = { l: 0, r: 0 };
    a.houding = h;
    const zij = r.kant === 'zij', spieg = r.kant === 'achter' ? -1 : 1;
    const buig = (zij ? h.buig || 0 : 0) * RAD;
    const kantel = (zij ? 0 : h.kantel || 0) * RAD * spieg;
    const zijw = zij ? 0 : (h.zijw || 0) * spieg;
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
        // van voren: naar voren zwaaien verkort het been (perspectief); de knie buigt zichtbaar naar buiten; met gewicht opzij
        // schuift de knie half mee (de voet blijft staan)
        const t1 = B.dij * RAD, t2 = (B.dij - B.knie) * RAD;
        const K = [r.knie[k][0] + s * B.knie * 0.06 + zijw * 0.45, H[1] + (r.knie[k][1] - H[1]) * Math.max(0.35, cos(t1))];
        const A = [r.enkel[k][0] + s * B.knie * 0.02, K[1] + LS * Math.max(0.3, cos(t2))];
        a.knie[k] = K; a.enkel[k] = A;
        // de voet die afzet (hiel op) of landt (tenen op) staat van voren korter: de zool komt iets omhoog
        const vh = (B.voet || 0) * RAD;
        a.zool[k] = [r.zool[k][0], A[1] + 32 - Math.abs(sin(vh)) * 6]; a.teen[k] = [r.teen[k][0], A[1] + 30];
        a.voetHoek[k] = 0; a.voetKant = a.voetKant || {}; a.voetKant[k] = vh;
        laagste = Math.max(laagste, A[1] + 32);
      }
    }
    const dy = (h.heup != null ? h.heup : h.lucht ? 0 : 750 - laagste) - (h.op || 0);
    for (const k of ['l', 'r']) for (const n of ['heup', 'knie', 'enkel', 'zool', 'teen']) a[n][k] = [a[n][k][0], a[n][k][1] + dy];
    // het bekken: gewicht opzij en kantelen (de heup van het standbeen hoger); de benen blijven op hun voeten
    if (!zij) for (const k of ['l', 'r']) {
      const s = k === 'l' ? 1 : -1;
      a.heup[k] = [a.heup[k][0] + zijw, a.heup[k][1] - s * spieg * sin((h.bekken || 0) * RAD) * Math.abs(r.heup[k][0])];
    }
    // de romp: ademen (schaal om de taille), buigen (opzij) of kantelen (van voren, om het kruis), dan verschuiven
    const ad = h.adem || 0;
    let M = [1 + 0.008 * ad, 0, 0, 1 + 0.014 * ad, 0, -322 * 0.014 * ad];
    if (buig) M = mxMaal(mxDraai(om, -buig), M);
    if (kantel) M = mxMaal(mxDraai([0, 396], kantel), M);
    M = mxMaal([1, 0, 0, 1, zijw, dy], M);
    a.romp = { om, hoek: -buig, dy, kop: (h.kop || 0) * RAD, kopK: (h.kopK || 0) * RAD * spieg, kantel, m: M, knipper: !!h.knipper };
    const T = (p) => mx(M, p);
    for (const n of ['kruin', 'voorhoofd', 'neus', 'mond', 'kin', 'nek', 'borst', 'taille', 'kruis']) a[n] = T(r[n]);
    for (const n of ['oog', 'oor', 'nekZij', 'oksel']) a[n] = paar(T(r[n].l), T(r[n].r), zij);
    // armen
    const LU = len(r.schouder.l, r.elleboog.l), LF = len(r.elleboog.l, r.pols.l), LH = 32;
    for (const k of ['l', 'r']) {
      const s = k === 'l' ? 1 : -1, S = T(r.schouder[k].map((v, i) => (i === 1 ? v + (h.val || 0) : v)));
      // schouders draaien (opzij): de nabije schouder naar voren of achter, de verre andersom
      if (zij && h.draai) S[0] += (k === 'l' ? -1 : 1) * h.draai;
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

  /* ================================================================ beweging: hulp ==== */
  // De romp-matrix van deze houding in een context zetten (voor een snit die buiten de romp-fase iets op de romp tekent).
  function inRomp(ctx, a) {
    const R = a && a.romp;
    if (!R) return;
    if (R.m) { ctx.transform(R.m[0], R.m[1], R.m[2], R.m[3], R.m[4], R.m[5]); return; }
    ctx.translate(0, R.dy || 0);
    if (R.hoek) { ctx.translate(R.om[0], R.om[1]); ctx.rotate(R.hoek); ctx.translate(-R.om[0], -R.om[1]); }
  }
  // Knipperen: de oogleden dicht, in de huid van het gezicht, met een donkere wimperlijn. Getekend over het hoofd heen.
  function knipper(ctx, c, zij) {
    const T = Man.huidTonen ? Man.huidTonen(c) : c.huid;
    const lid = mix(T.b, T.s, 0.55), wimper = mix(T.d, '#0a0604', 0.5);
    if (zij) {
      const p = glad([[-32.6, 49.2, 1], [-29, 47.6], [-24.8, 48.6, 1], [-27.6, 52]], false, 1);
      vlak(ctx, p, lid);
      lijn(ctx, lijnPad([[-32.4, 50.4], [-29, 51.4], [-25.4, 50.4]]), wimper, 1.2, 0.9);
      return;
    }
    for (const s of [-1, 1]) {
      const ex = 16.4 * s, ey = 50 + (s < 0 ? 0.2 : 0);
      const X = (q) => [ex + q[0] * s, ey + q[1], q[2]];
      const open = glad([[-7.8, 0.7, 1], [-4.4, -2.1], [-0.4, -2.6], [3.6, -2.3], [7.6, -0.2, 1], [4.6, 2.6], [0.2, 3.2], [-4.4, 2.7]].map(X), false, 1);
      vlak(ctx, open, lid);
      zachtVlak(ctx, ellips(ex - 0.6 * s, ey - 0.6, 5, 1.6), T.l, 0.25, 1);
      lijn(ctx, lijnPad([[-7.2, 0.9], [-3.6, 2.2], [0.4, 2.5], [4.4, 1.8], [7.2, 0.2]].map(X)), wimper, 1.2, 0.9);
    }
  }
  // Stap per beeld in fase-eenheden (voor c.na): lopen in 16 beelden, rennen en sluipen in 12; een beweging per beeld.
  const STAP = { lopen: 0.5, rennen: 0.5, 'sp-sluipen': 0.5, staan: 1 };
  // Hoe lang een cyclus of beweging duurt (ms) op deze leeftijd, en hoe ver hij per cyclus komt (eenheden; 750 = de man).
  function duurVan(naam, L) {
    if (TRED[naam]) { const T = tredVan(naam, L || Man.LEEFTIJD[1]); return { duur: T.duur, pas: T.pas, beelden: Math.round(8 / STAP[naam]), lus: true }; }
    if (BEWEGING[naam]) { const B = BEWEGING[naam]; return { duur: B.duur || B.n * 60, pas: 0, beelden: B.n, lus: B.lus }; }
    if (naam === 'staan') return { duur: 6400, pas: 0, beelden: 8, lus: true };
    return null;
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
    // snelheid van de ankers voor wat meebeweegt (B1): c.na(anker, beelden) = waar dat anker `beelden` beelden geleden was,
    // min waar het nu is (eenheden; dus de richting waarin iets achterblijft); c.wind = hoeveel de vaart iets naar achter blaast
    c.na = null; c.wind = 0;
    const hn = typeof c.houding === 'string' ? c.houding : null;
    if (hn && (CYCLUS[hn] || BEWEGING[hn])) {
      const stap = STAP[hn] || 1, oud = {};
      c.na = (naam, d) => {
        const k = d || 1;
        const v = oud[k] || (oud[k] = ankers(c.L, kant, hn, (c.fase || 0) - k * stap));
        const p = naam.indexOf('.') > 0 ? v[naam.split('.')[0]][naam.split('.')[1]] : v[naam], q = naam.indexOf('.') > 0 ? a[naam.split('.')[0]][naam.split('.')[1]] : a[naam];
        return p && q ? [p[0] - q[0], p[1] - q[1]] : [0, 0];
      };
      if (TRED[hn]) { const T = tredVan(hn, c.L); c.wind = T.pas / T.duur * 14; }
    }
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
      inRomp(ctx, a);
      c.a = a.rust; teken(); c.a = a;
      ctx.restore();
    };
    // fase "achter": wat achter de nek en tussen de benen valt (`achter`/`eerst` van voren, `achterZij`/`eerst` van opzij)
    const achterNek = () => {
      for (const x of stukken) {
        const f = zij ? x.def.achterZij || x.def.eerst : kant === 'achter' ? null : x.def.achter || x.def.eerst;
        if (!f) continue;
        if (c.na && !x.def.volgt) {
          // de kap in de nek veert na: hij hangt een fractie achter het hoofd aan
          const o = c.na('nek', 1.5);
          ctx.save(); ctx.translate(Math.max(-4, Math.min(4, o[0] * 0.6 + (zij ? (c.wind || 0) * 0.15 : 0))), Math.max(-4, Math.min(4, o[1] * 0.7))); roep(x, f, x.def); ctx.restore();
        } else roep(x, f, x.def);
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
        const doe = () => { if (x.def.been) roep(x, x.def.been, s); else if (s > 0) roep(x, zij ? x.def.zij || x.def.voor : x.def.rug || x.def.voor, x.def); };
        // voorover gebogen (opzij): de band en het zitvlak van de broek gaan mee met de romp (scheef boven de heup), zodat er
        // geen broekband los achter de rug blijft hangen
        if (zij && a.romp.hoek && (x.stuk.plek === 'broek' || x.stuk.plek === 'riem')) {
          const yH = a.heup.l[1], tb = Math.tan(-a.romp.hoek);
          ctx.save(); ctx.beginPath(); ctx.rect(-600, yH - 0.5, 1200, 900); ctx.clip(); doe(); ctx.restore();
          ctx.save(); ctx.beginPath(); ctx.rect(-600, -200, 1200, yH + 200); ctx.clip(); ctx.transform(1, 0, tb, 1, -tb * yH, 0); doe(); ctx.restore();
        } else doe();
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
      // opzij knikt het hoofd (kop); van voren blijft het recht als de romp kantelt, op een fractie draaien na (kopK)
      // ademen: de romp zwelt een fractie, het hoofd niet; het komt alleen een haar mee omhoog met de nek
      const ad = (a.houding && a.houding.adem) || 0;
      if (ad) { const N = a.rust.nek; ctx.translate(N[0], N[1]); ctx.scale(1 / (1 + 0.008 * ad), 1 / (1 + 0.014 * ad)); ctx.translate(-N[0], -N[1] + 1.9 * ad); }
      const hk = zij ? R.kop || 0 : (R.kopK || 0) - (R.kantel || 0);
      if (hk) { const N = a.rust.nek; ctx.translate(N[0], N[1]); ctx.rotate(hk); ctx.translate(-N[0], -N[1]); }
      if (kant === 'zij') hoofdUitVoorraad(ctx, c, 'zij', Man.hoofdProfiel || Man.hoofdZij);
      else if (kant === 'achter') hoofdUitVoorraad(ctx, c, 'achter', Man.hoofdAchter || hoofdAchterNood);
      else hoofdUitVoorraad(ctx, c, 'voor', Man.hoofdVoor);
      if (R.knipper && kant !== 'achter') knipper(ctx, c, zij);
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
      for (const x of stukken) if (x.fase === 'romp') { const f = kant === 'zij' ? x.def.zij : kant === 'achter' ? x.def.rug || x.def.voor : x.def.voor; if (f) naloop(x, () => roep(x, f, x.def)); }
    };
    // Meebewegen (naveren): wat los hangt (jaspand, de onderkant van een hoodie, een tas, een ketting) loopt een fractie achter
    // de romp aan. De man doet dat voor elke snit die het niet zelf doet (def.volgt): het deel onder de taille wordt geschoven
    // en gerekt naar waar de romp een fractie eerder was (c.na), plus wind bij vaart (c.wind). Een ketting zwaait om de hals.
    const NA = { bovenlijf: 0.4, jas: 0.75, overjas: 1, tas: 0.9, nek: 1 };
    const naloop = (x, teken) => {
      const f = NA[x.stuk.plek];
      if (!f || x.def.volgt || (!c.na && !(zij && a.romp && a.romp.hoek) && !(a.romp && a.romp.dy > 12))) { teken(); return; }
      const o = c.na ? c.na('kruis', 1.5) : [0, 0], w = c.wind || 0;
      if (x.stuk.plek === 'nek') {
        if (!c.na) { teken(); return; }
        const N = a.rust.nek, hoek = Math.max(-0.22, Math.min(0.22, (zij ? (o[0] + w * 0.5) : o[0]) / 70));
        ctx.save(); ctx.translate(N[0], N[1] + 20); ctx.rotate(hoek); ctx.translate(-N[0], -(N[1] + 20)); teken(); ctx.restore();
        return;
      }
      const yS = a.rust.taille[1] - 6;
      const sh = Math.max(-0.16, Math.min(0.16, (o[0] + (zij ? w : 0)) * f / 190));
      // door de knieën: een lange jas plooit op (korter) in plaats van door de vloer te hangen
      const op = Math.min(0.32, Math.max(0, ((a.romp && a.romp.dy) || 0) - 12) / 380) * f;
      const sy = Math.max(-0.05, Math.min(0.05, o[1] * f / 260)) - op;
      // voorover gebogen (opzij) hangt wat onder de taille los weer naar beneden: terugdraaien om de taille
      const terug = zij && a.romp.hoek ? -a.romp.hoek * f * 0.8 : 0;
      if (Math.abs(sh) < 0.004 && Math.abs(sy) < 0.002 && !terug) { teken(); return; }   // (sy bevat ook het opplooien)
      ctx.save(); ctx.beginPath(); ctx.rect(-500, -200, 1000, yS + 201); ctx.clip(); teken(); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(-500, yS, 1000, 1200); ctx.clip();
      if (terug) { const px = a.rust.taille[0]; ctx.translate(px, yS); ctx.rotate(terug); ctx.translate(-px, -yS); }
      ctx.transform(1, 0, sh, 1 + sy, -sh * yS, -sy * yS); teken(); ctx.restore();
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

  Object.assign(Man, { lichaam, ankers, rustAnkers, hand, handVorm, handTonen, armHuid, HOUDINGEN, houdingVan, hoofdAchterNood, inRomp, beweging,
    houding: { meng, uitSleutels, van: houdingVan, stand: standVan, been, arm, RUST, RUSTARM, ADEM, TRED, tredVan, duur: duurVan, STAP, BEWEGING } });
  void tonen;
}(typeof globalThis !== 'undefined' ? globalThis : this));
